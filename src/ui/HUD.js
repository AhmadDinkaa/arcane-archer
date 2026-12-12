import { gsap } from 'gsap';
import { icons } from './icons.js';
import { CTA } from '../config/presentation.js';
import { LEVELS, WORLD } from '../core/GameModel.js';

const mark = import.meta.env.BASE_URL + 'mark.svg';
const hint = [
  ['Drag back & release', 'Aim for the glowing crystal'],
  ['Find your angle', 'Arc over the stone pillar'],
  ['Break the ward', 'Hit the crystal for double damage'],
];

const nodes = `
  <div class="shade"></div>
  <header class="top">
    <div class="brand"><img src="${mark}" alt=""><h1>Arcane<br>Archer</h1></div>
    <div id="chapter">
      <div class="chapter-text"><span id="stage-index"></span><h2 id="stage-name"></h2></div>
      <div id="steps" aria-hidden="true">${LEVELS.map(() => icons.gem).join('')}</div>
    </div>
    <div class="tools">
      <button id="restart" class="round" type="button" aria-label="Restart game" title="Restart (R)">${icons.restart}</button>
      <button id="sound" class="round" type="button" aria-label="Mute sound"></button>
    </div>
  </header>
  <div id="inventory">
    <span class="ammo-icon">${icons.arrow}</span>
    <div class="ammo-block"><strong id="ammo-count"></strong><span>Arrows</span></div>
    <div id="ammo-ticks" aria-hidden="true">${'<i></i>'.repeat(WORLD.arrows)}</div>
  </div>
  <div id="instruction">
    <div class="gesture" aria-hidden="true">
      <svg viewBox="0 0 74 48" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M58 12 7 34" stroke-dasharray="2 5" stroke-linecap="round"/>
        <path d="m11 24-7 12 14 2" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="58" cy="12" r="7" opacity=".75"/>
      </svg>
      <i>${icons.hand}</i>
    </div>
    <div><b id="hint"></b><p id="detail"></p></div>
  </div>
  <div id="power" hidden>
    <span>Power</span><div><i></i></div><b>0%</b>
  </div>
  <div id="announcer" aria-live="polite" aria-atomic="true"></div>
  <div id="perfect" hidden>${icons.separator}<strong>Perfect Shot</strong><span>Double damage</span></div>
  <div id="bridge" hidden><span></span><strong></strong>${icons.separator}</div>
  <div id="end" hidden>
    <section role="dialog" aria-labelledby="result" aria-modal="true">
      <div class="crest"><img src="${mark}" alt=""></div>
      <span id="end-caption"></span>
      <h2 id="result"></h2>
      <div class="stats"><div><b id="shots"></b>Shots</div><div><b id="hits"></b>Hits</div><div><b id="crits"></b>Perfect</div></div>
      <button type="button" id="replay">${icons.restart} Play again</button>
      <a id="cta" hidden target="_blank" rel="noopener noreferrer"></a>
    </section>
  </div>
`;

function validURL(value) {
  try { return new URL(value).protocol === 'https:'; }
  catch { return false; }
}

export class HUD {
  #animations = new Map();

  constructor(game, actions) {
    this.game = game;
    this.root = game.querySelector('#overlay');
    this.root.innerHTML = nodes;
    const el = id => this.root.querySelector('#' + id);
    this.find = el;
    this.top = this.root.querySelector('.top');
    this.inventory = el('inventory');
    this.powerBar = el('power').querySelector('i');
    this.percent = el('power').querySelector('b');
    this.hand = this.root.querySelector('.gesture i');
    this.ticks = [...el('ammo-ticks').children];
    el('restart').onclick = actions.restart;
    el('sound').onclick = actions.toggle;
    el('replay').onclick = actions.restart;
    if (CTA.label.trim() && validURL(CTA.url)) {
      const link = el('cta');
      link.textContent = CTA.label;
      link.href = CTA.url;
      link.hidden = false;
    }
  }

  // GSAP interpolates values, but the Pixi game clock advances the tweens.
  // A slow software renderer or hidden tab cannot let the title run ahead
  // of the shockwave. Disposing an animation also removes its timeline slot.
  #animate(target, from, to) {
    const { delay = 0, ...options } = to;
    const animation = gsap.fromTo(target, from, { ...options, paused: true });
    this.#animations.set(animation, -delay);
    return animation;
  }

  update(dt) {
    for (const [tween, t] of this.#animations) {
      const next = t + dt;
      this.#animations.set(tween, next);
      if (next < 0) continue;
      tween.totalTime(next, true);
      if (tween.repeat() !== -1 && next >= tween.totalDuration()) {
        tween.kill();
        this.#animations.delete(tween);
      }
    }
  }

  setSound(muted) {
    const button = this.find('sound');
    button.innerHTML = muted ? icons.muted : icons.sound;
    const label = muted ? 'Enable sound' : 'Mute sound';
    button.setAttribute('aria-label', label);
    button.title = label;
  }

  stage(model) {
    const { stage, level } = model;
    this.find('stage-index').textContent = 'Stage ' + (stage + 1) + ' / ' + LEVELS.length;
    this.find('stage-name').textContent = level.name;
    [...this.find('steps').children].forEach((item, i) => {
      item.classList.toggle('lit', i <= stage);
      item.classList.toggle('active', i === stage);
    });
    this.#animate(this.find('chapter'), { opacity: 0, y: -8 },
      { opacity: 1, y: 0, duration: 0.6, ease: 'power2.out' });
    const stageHint = hint[stage] ?? hint[0];
    this.find('hint').textContent = stageHint[0];
    this.find('detail').textContent = stageHint[1];
    this.hand.parentNode.hidden = stage !== 0;
    this.showHint(true);
    this.refresh(model);
    this.find('announcer').textContent = level.name + '. ' + stageHint.join('. ');
  }

  refresh(model) {
    this.game.dataset.stage = String(model.stage + 1);
    this.game.dataset.state = model.state;
    this.find('ammo-count').textContent = model.arrows;
    this.inventory.classList.toggle('low', model.arrows < 3);
    this.ticks.forEach((tick, i) => tick.classList.toggle('empty', i >= model.arrows));
  }

  spend(model) {
    this.refresh(model);
    this.#animate(this.find('ammo-count'), { scale: 1.23 }, { scale: 1, duration: 0.28 });
  }

  showHint(active) {
    this.find('instruction').hidden = !active;
    if (!active && this.guide) {
      this.guide.kill();
      this.#animations.delete(this.guide);
      this.guide = null;
    }
    if (active && !this.hand.parentNode.hidden && !this.guide) {
      this.guide = this.#animate(this.hand, { x: 0, y: 0, opacity: 0 }, {
        x: -35, y: 15, opacity: 1, duration: 1.15, ease: 'power2.inOut',
        repeat: -1, repeatDelay: 0.3,
      });
    }
  }

  power(value) {
    this.find('power').hidden = value == null;
    if (value == null) return;
    this.powerBar.style.transform = 'scaleX(' + value + ')';
    this.percent.textContent = Math.round(value * 100) + '%';
  }

  perfect() {
    const el = this.find('perfect');
    el.hidden = false;
    this.#animate(el, { opacity: 0, scale: 0.74, y: 12 },
      { opacity: 1, y: 0, scale: 1, duration: 0.32, ease: 'back.out(1.75)' });
    this.#animate(el, { opacity: 1 }, { opacity: 0, duration: 0.33, delay: 0.76, immediateRender: false });
  }

  transition(stage) {
    const el = this.find('bridge');
    el.hidden = false;
    el.querySelector('span').textContent = 'Stage ' + (stage + 1);
    el.querySelector('strong').textContent = LEVELS[stage].name;
    this.#animate(el, { opacity: 0, scale: 0.96 }, { opacity: 1, scale: 1, duration: 0.35 });
    this.#animate(el, { opacity: 1 }, { opacity: 0, duration: 0.3, delay: 0.78, immediateRender: false });
  }

  finish(model) {
    const { state, shots, hits, perfects } = model;
    this.top.hidden = this.inventory.hidden = true;
    this.find('end-caption').textContent = state === 'won' ? 'The forest is free' : 'Out of arrows';
    this.find('result').textContent = state === 'won' ? 'Victory' : 'Defeat';
    this.find('shots').textContent = shots;
    this.find('hits').textContent = hits;
    this.find('crits').textContent = perfects;
    const end = this.find('end');
    end.hidden = false;
    this.#animate(end, { opacity: 0 }, { opacity: 1, duration: 0.45 });
    this.#animate(end.firstElementChild, { opacity: 0, y: 18, scale: 0.9 },
      { opacity: 1, y: 0, scale: 1, duration: 0.68, ease: 'back.out(1.35)' });
    this.find('replay').focus({ preventScroll: true });
  }

  reset() {
    for (const tween of this.#animations.keys()) tween.kill();
    this.#animations.clear();
    this.guide = null;
    for (const id of ['perfect', 'bridge', 'end', 'power']) this.find(id).hidden = true;
    this.top.hidden = this.inventory.hidden = false;
    this.find('ammo-count').style.transform = '';
  }

  destroy() {
    this.reset();
    this.root.replaceChildren();
  }
}
