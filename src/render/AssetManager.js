import { Assets, Texture } from 'pixi.js';

const ART = ['forest', 'forest-portrait', 'canopy', 'archer', 'enemy', 'boss', 'ledge', 'pillar'];

export class AssetManager {
  #urls = [];
  #generated = [];
  textures = {};

  async load(onProgress) {
    let count = 0;
    await Promise.all(ART.map(async name => {
      const url = import.meta.env.BASE_URL + 'art/' + name + '.webp';
      const texture = await Assets.load(url);
      this.#urls.push(url);
      this.textures[name === 'forest-portrait' ? 'portrait' : name] = texture;
      onProgress(++count / ART.length);
    }));
    this.textures.glow = this.#gradient(128, [
      [0, 1], [0.12, 0.8], [0.25, 0.38], [0.55, 0.105], [1, 0],
    ]);
    this.textures.softDisc = this.#gradient(64, [[0, 1], [0.52, 1], [0.8, 0.55], [1, 0]]);
    return this.textures;
  }

  #gradient(size, stops) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const c = canvas.getContext('2d');
    const r = size / 2;
    const gradient = c.createRadialGradient(r, r, 0, r, r, r);
    for (const [at, a] of stops) gradient.addColorStop(at, 'rgba(255,255,255,' + a + ')');
    c.fillStyle = gradient;
    c.fillRect(0, 0, size, size);
    const texture = Texture.from(canvas);
    this.#generated.push(texture);
    return texture;
  }

  destroy() {
    for (const texture of this.#generated) texture.destroy(true);
    this.#generated.length = 0;
    for (const url of this.#urls) Assets.unload(url).catch(() => {});
    this.#urls.length = 0;
  }
}
