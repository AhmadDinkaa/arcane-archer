import { Sprite, BLEND_MODES, Graphics } from 'pixi.js';

export function sprite(parent, texture, x = 0, y = 0, ax = 0.5, ay = 0.5) {
  const image = new Sprite(texture);
  image.anchor.set(ax, ay);
  image.position.set(x, y);
  parent.addChild(image);
  return image;
}

export function halo(parent, texture, x, y, span, tint, alpha) {
  const image = sprite(parent, texture, x, y);
  image.width = image.height = span;
  image.tint = tint;
  image.alpha = alpha;
  image.blendMode = BLEND_MODES.ADD;
  return image;
}

export function graphics(parent) {
  const g = new Graphics();
  parent.addChild(g);
  return g;
}

export function gem(g, x, y, rx, ry, fill, alpha = 1) {
  g.beginFill(fill, alpha).drawPolygon([x - rx, y, x, y - ry, x + rx, y, x, y + ry]).endFill();
}

export function clamp(t) {
  return Math.min(1, Math.max(0, t));
}

export function smooth(t) {
  const value = clamp(t);
  return value * value * (3 - 2 * value);
}
