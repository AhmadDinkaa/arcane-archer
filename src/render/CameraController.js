import { PRESENTATION } from '../config/presentation.js';
import { smooth, clamp } from './primitives.js';

export class CameraController {
  constructor() { this.reset(); }

  reset() {
    this.shake = this.duration = this.zoom = 0;
    this.focus = null;
  }

  approach(point, amount) {
    this.focus = point;
    this.zoom = smooth(amount);
  }

  hit(event) {
    this.shake = this.duration = event.perfect ? 0.42 : 0.18;
    this.intensity = event.perfect ? 11 : 3;
  }

  recover(phase) {
    this.zoom = 1 - smooth((phase - 0.16) / 0.76);
  }

  apply(container, layout, dt, t) {
    this.shake = Math.max(0, this.shake - dt);
    const amount = this.zoom;
    const z = 1 + amount * (PRESENTATION.shotZoom - 1);
    const { width, height, cameraX, cameraY, scale, portrait } = layout;
    let centerX = cameraX, centerY = cameraY;
    if (this.focus) {
      // Shift the target towards the centre without hiding the point of impact.
      centerX += (this.focus.x - cameraX) * amount * (portrait ? 0.74 : 0.63);
      centerY += (this.focus.y - cameraY) * amount * 0.8;
    }
    const kick = this.shake ? this.intensity * clamp(this.shake / this.duration) * Math.min(1, scale) : 0;
    container.position.set(width / 2 + Math.sin(t * 151) * kick, height / 2 + Math.cos(t * 182) * kick);
    container.pivot.set(centerX, centerY);
    container.scale.set(z * scale);
  }
}
