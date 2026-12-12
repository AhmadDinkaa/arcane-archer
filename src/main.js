import { Application } from 'pixi.js';
import { Game } from './game/Game.js';
import { AssetManager } from './render/AssetManager.js';
import { LayoutManager } from './game/LayoutManager.js';
import './ui/theme.css';

const shell = document.querySelector('#game');
const loader = document.querySelector('#loader');
const assets = new AssetManager();
let game;
let app;
let disposed = false;

async function boot() {
  app = new Application({
    width: shell.clientWidth,
    height: shell.clientHeight,
    resolution: LayoutManager.resolution(shell.clientWidth, shell.clientHeight),
    backgroundColor: 0x0b1532,
    autoDensity: true,
    antialias: navigator.hardwareConcurrency >= 5,
  });
  shell.querySelector('#scene').appendChild(app.view);
  app.view.setAttribute('aria-label', 'Drag left and down, then release. R restarts the game.');
  const art = await assets.load(f => { loader.querySelector('i').style.transform = 'scaleX(' + f + ')'; });
  if (disposed) return;
  game = new Game(app, art, shell);
  loader.hidden = true;
}

boot().catch(err => {
  console.error('Arcane Archer startup failed:', err);
  loader.querySelector('p').textContent = 'Unable to start. Check WebGL and reload.';
  const retry = loader.querySelector('button');
  retry.hidden = false;
  retry.onclick = () => location.reload();
});

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    disposed = true;
    if (game) game.destroy();
    else app?.destroy(true, { children: true });
    assets.destroy();
    loader.hidden = false;
  });
}
