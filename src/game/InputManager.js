// Start anywhere: on touch devices the finger never needs to obscure the bow.
// Canvas capture keeps the drag active outside its original DOM bounds.
export class InputManager {
  #active = null;
  #listeners = new AbortController();

  constructor(surface, actions) {
    this.surface = surface;
    this.actions = actions;
    const options = { signal: this.#listeners.signal };
    surface.addEventListener('pointerdown', this.#down, options);
    surface.addEventListener('pointermove', this.#move, options);
    surface.addEventListener('pointerup', this.#up, options);
    surface.addEventListener('pointercancel', this.#abortPointer, options);
    surface.addEventListener('lostpointercapture', this.#abortPointer, options);
    surface.addEventListener('contextmenu', event => event.preventDefault(), options);
    window.addEventListener('keydown', event => {
      if (event.key === 'Escape') this.cancel();
      if (event.code === 'KeyR' && !event.repeat &&
        !event.altKey && !event.ctrlKey && !event.metaKey) actions.restart();
    }, options);
  }

  #down = event => {
    if (this.#active || !event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    if (!this.actions.begin()) return;
    this.#active = { id: event.pointerId, x: event.clientX, y: event.clientY };
    try { this.surface.setPointerCapture(event.pointerId); }
    catch { this.cancel(); }
  };

  #move = event => {
    const p = this.#active;
    if (p?.id !== event.pointerId) return;
    this.actions.aim(p.x - event.clientX, event.clientY - p.y);
  };

  #up = event => {
    if (event.pointerId !== this.#active?.id) return;
    this.#move(event);
    this.#release();
    this.actions.fire();
  };

  #abortPointer = event => {
    if (event.pointerId === this.#active?.id) this.cancel();
  };

  #release() {
    const id = this.#active.id;
    this.#active = null;
    if (this.surface.hasPointerCapture(id)) this.surface.releasePointerCapture(id);
  }

  cancel() {
    if (!this.#active) return;
    this.#release();
    this.actions.cancel();
  }

  destroy() {
    this.cancel();
    this.#listeners.abort();
  }
}
