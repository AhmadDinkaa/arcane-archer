import { Howl, Howler } from 'howler';
import sprites from './sprites.json';

const SOUND_KEY = 'arcane-archer:muted';
const BED = 0.19;
const DUCKED = BED * 0.25;
const base = import.meta.env.BASE_URL + 'audio/';

// All sound is local. Howler owns decoding, voice reuse and the Web Audio
// unlock fallback; no application timers or global Howler mute/unload calls.
export class AudioManager {
  #music;
  #fx;
  #tension;
  #muted = false;
  #unlocked = false;
  #paused = false;
  #destroyed = false;
  #ending = false;
  #drawSound = null;
  #hum = null;
  #power = -1;

  constructor() {
    try {
      this.#muted = localStorage.getItem(SOUND_KEY) === '1';
    } catch { /* Storage is optional inside embedded games. */ }
    this.#fx = new Howl({ src: [base + 'spells.mp3'], sprite: sprites, volume: 0.58 });
    this.#tension = new Howl({ src: [base + 'tension.wav'], loop: true, volume: 0.035 });
    this.#music = new Howl({
      src: [base + 'glade.mp3'], loop: true, volume: BED,
      onload: () => this.#startMusic(),
      onunlock: () => this.#startMusic(),
    });
  }

  get muted() { return this.#muted; }

  get #enabled() {
    return this.#unlocked && !this.#destroyed && !this.#muted && !this.#paused;
  }

  // Call directly from a trusted input event, not from a later animation.
  unlock() {
    if (this.#destroyed) return;
    this.#unlocked = true;
    if (this.#enabled && Howler.ctx && Howler.ctx.state !== 'running') {
      Howler.ctx.resume().catch(() => { /* Retry on the next gesture. */ });
    }
    this.#startMusic();
  }

  #startMusic() {
    if (!this.#enabled || this.#music.state() !== 'loaded' || this.#music.playing()) return;
    this.#music.volume(this.#ending ? DUCKED : BED);
    this.#music.play();
  }

  play(name) {
    if (this.#destroyed || !Object.prototype.hasOwnProperty.call(sprites, name)) return;
    if (name === 'release') this.cancelDraw();
    if (name === 'win' || name === 'lose') {
      this.#ending = true;
      if (this.#music.playing()) this.#music.fade(this.#music.volume(), DUCKED, 420);
    }
    // Don't enqueue a stale effect if a user acts before the file decodes.
    if (this.#enabled && this.#fx.state() === 'loaded') return this.#fx.play(name);
  }

  startDraw() {
    this.cancelDraw();
    if (!this.#enabled) return;
    this.#drawSound = this.play('draw');
    if (this.#tension.state() === 'loaded') {
      this.#hum = this.#tension.play();
      this.setPower(0);
    }
  }

  setPower(power) {
    if (this.#hum == null || !Number.isFinite(power)) return;
    const step = Math.round(64 * Math.max(0, Math.min(power, 1)));
    if (this.#power === step) return;
    this.#power = step;
    const unit = step / 64;
    this.#tension.rate(0.7 + 0.62 * unit, this.#hum);
    this.#tension.volume(0.035 + 0.16 * unit * unit, this.#hum);
  }

  cancelDraw() {
    if (this.#hum != null) this.#tension.stop(this.#hum);
    if (this.#drawSound != null) this.#fx.stop(this.#drawSound);
    this.#hum = this.#drawSound = null;
    this.#power = -1;
  }

  toggleMute() {
    if (this.#destroyed) return this.#muted;
    this.#muted = !this.#muted;
    try {
      localStorage.setItem(SOUND_KEY, this.#muted ? '1' : '0');
    } catch { /* Session-only if the host blocks localStorage. */ }
    if (this.#muted) this.#silence();
    else this.unlock();
    return this.#muted;
  }

  #silence() {
    this.cancelDraw();
    if (this.#fx.state() === 'loaded') this.#fx.stop();
    if (this.#music.playing()) this.#music.pause();
  }

  pause() {
    if (this.#paused || this.#destroyed) return;
    this.#paused = true;
    this.#silence();
  }

  resume() {
    this.#paused = false;
    this.#startMusic();
  }

  reset() {
    if (this.#destroyed) return;
    this.cancelDraw();
    if (this.#fx.state() === 'loaded') this.#fx.stop();
    if (this.#ending && this.#music.playing()) {
      this.#music.fade(this.#music.volume(), BED, 380);
    }
    this.#ending = false;
  }

  destroy() {
    if (this.#destroyed) return;
    this.#destroyed = true;
    this.#silence();
    this.#music.unload();
    this.#tension.unload();
    this.#fx.unload();
  }
}
