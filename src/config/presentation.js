// Only presentation and input live here. Game units and balance are in core/.
export const PRESENTATION = Object.freeze({
  maxRenderResolution: 1.75,
  maxFrameSeconds: 0.1,
  shotZoom: 1.4,
  maxParticles: 200,
  maxDust: 64,
  perfectDuration: 1.25,
  normalDuration: 0.54,
  transitionDuration: 1.15,
});

// Game-over action is absent unless a valid HTTPS destination is supplied.
export const CTA = Object.freeze({ label: 'Explore', url: '' });
