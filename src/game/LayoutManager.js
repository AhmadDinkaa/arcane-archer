import { WORLD } from '../core/GameModel.js';
import { PRESENTATION } from '../config/presentation.js';

/**
 * World positions never change on rotation. Portrait crops the vacant right side
 * per chapter, leaves a taller sky and shifts the guidance below the stage.
 * Camera offsets are applied afterwards, never fed back into the model.
 */
export class LayoutManager {
  constructor(width, height, stage = 0) {
    this.set(width, height, stage);
  }

  set(width, height, stage) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.portrait = height >= width;
    const { portrait } = this;
    const visibleWidth = portrait ? ([890, 1072, 1040][stage] ?? WORLD.width) : WORLD.width;
    this.scale = Math.min(width / visibleWidth, height / (portrait ? 672 : WORLD.height));
    this.cameraX = portrait ? visibleWidth * 0.5 + 5 : WORLD.width / 2;
    // A little extra breathing room below the upper HUD in tall displays.
    this.cameraY = portrait ? 397 : WORLD.height / 2;
    this.drawLimit = Math.max(55, Math.min(
      this.scale * 208,
      width * (portrait ? 0.245 : 0.24),
      height * 0.41,
    ));
  }

  static resolution(width, height) {
    const cap = Math.sqrt(2_800_000 / (width * height));
    const density = navigator.hardwareConcurrency < 5 ? 1.25 : PRESENTATION.maxRenderResolution;
    return Math.min(window.devicePixelRatio || 1, density, cap);
  }
}
