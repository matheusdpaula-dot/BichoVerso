// Main screen: stage (hero), top bar, mood/needs line, six gauges, action bar, egg countdown.
import { createStage } from '../render/index.js';
import { STAT_KEYS } from '../core/sim.js';
import { statLabel, actionLabel } from '../core/messages.js';
import { FOOD_LABELS } from '../data/taxonomy.js';
import { DIET_FOOD, isAquatic } from '../data/plans.js';
import { h, safe, withTimeout, prefersReducedMotion } from './dom.js';
import { icon } from './icons.js';
import { openSheet } from './sheet.js';
import { speciesArt } from './art.js';
import { confetti } from './fx.js';
import { countdown, durationShort, STAGE_LABELS, NEXT_STAGE_TEXT, MOOD_TEXT, MOOD_ICON, MOOD_TONE } from './format.js';

const ACTIONS = [
  { id: 'feed', icon: 'feed', label: 'Alimentar', tone: 'sun', needs: ['hunger'] },
  { id: 'water', icon: 'water', label: 'Água', tone: 'sky', needs: ['thirst'] },
  { id: 'medicate', icon: 'medicate', label: 'Remédio', tone: 'coral', needs: ['health'] },
  { id: 'play', icon: 'play', label: 'Brincar', tone: 'leaf', needs: ['happiness'] },
  { id: 'clean', icon: 'clean', label: 'Limpar', tone: 'teal', needs: ['hygiene'] },
  { id: 'sleep', icon: 'sleep', label: 'Dormir', tone: 'night', needs: ['energy'] },
];

const STAT_ICON = { hunger: 'hunger', thirst: 'thirst', happiness: 'happiness', health: 'health', energy: 'energy', hygiene: 'hygiene' };
const ANIM_TIMEOUT = 7000;

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const STOPS = [[0, hexToRgb('#ff5a4a')], [32, hexToRgb('#ffad1f')], [68, hexToRgb('#3fb67a')], [100, hexToRgb('#34c47c')]];
export function gaugeColor(v) {
  const x = Math.max(0, Math.min(100, v));
  for (let i = 1; i < STOPS.length; i++) {
    const [b, cb] = STOPS[i];
    const [a, ca] = STOPS[i - 1];
    if (x <= b) {
      const t = (x - a) / (b - a || 1);
      const c = ca.map((v0, k) => Math.round(v0 + (cb[k] - v0) * t));
      return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
    }
  }
  return 'rgb(52, 196, 124)';
}

/** Minimal stand-in when the renderer is unavailable: static picture, tappable, tiny bounce on actions. */
function fallbackStage(container, opts) {
  let tapCb = null;
  const st = { species: opts.species, stage: opts.stage, mood: opts.mood };
  const art = () => container.querySelector('.stage-fallback');
  const draw = () => {
    container.innerHTML = `<div class="stage-fallback">${speciesArt(st.species, { stage: st.stage, mood: st.mood, size: 240 })}</div>`;
  };
  draw();
  container.addEventListener('click', () => tapCb && tapCb());
  return {
    setSpecies(sp) { st.species = sp; draw(); },
    setStage(v) { if (v !== st.stage) { st.stage = v; draw(); } },
    setMood(v) { if (v !== st.mood) { st.mood = v; draw(); } },
    setNight() {}, setHabitat() {}, setPoops() {},
    playAction() {
      const el = art();
      if (el && !prefersReducedMotion()) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
      return new Promise((r) => setTimeout(r, 450));
    },
    onTap(cb) { tapCb = cb; },
    resize() {},
    destroy() { container.replaceChildren(); },
  };
}

/** Create a renderer stage, falling back to a static picture if the renderer throws. */
export function makeStage(container, opts) {
  try {
    const st = createStage(container, opts);
    if (st && typeof st.playAction === 'function') return st;
  } catch (err) {
    console.warn('createStage falhou', err);
  }
  return fallbackStage(container, opts);
}

export function mountGame(root, app) {
  const sp = app.species;
  const pet0 = app.data.pet;
  const st0 = app.currentStatus();
  const aquatic = isAquatic(sp);

  const el = h('div', { class: 'screen screen-game', dataset: { habitat: sp.habitat || '' } });

  // ---------- stage + top bar
  const stageEl = h('div', { class: 'stage', role: 'img', 'aria-label': `${pet0.name}, ${sp.name}. Toque para fazer carinho.` });
  const nameEl = h('span', { class: 'pet-name', text: pet0.name });
  const subEl = h('span', { class: 'pet-sub' });
  const namePill = h('button', { class: 'name-pill', type: 'button', 'aria-label': `Ver enciclopédia: ${sp.name}` },
    h('span', { class: 'name-pill-text' }, nameEl, subEl), icon('book', 'name-pill-ico'));
  const speedChip = h('span', { class: 'speed-chip', hidden: true }, icon('speed'), h('span', { class: 'speed-text' }));
  const zooBtn = h('button', { class: 'icon-btn icon-btn-glass', type: 'button', 'aria-label': 'Zoológico', title: 'Zoológico' }, icon('paw'));
  const setBtn = h('button', { class: 'icon-btn icon-btn-glass', type: 'button', 'aria-label': 'Ajustes', title: 'Ajustes' }, icon('gear'));
  namePill.addEventListener('click', () => app.openEncyclopedia());
  zooBtn.addEventListener('click', () => app.openZoo());
  setBtn.addEventListener('click', () => app.openSettings());
  const topbar = h('div', { class: 'topbar' }, namePill, speedChip, h('div', { class: 'spacer' }), zooBtn, setBtn);
  const stageWrap = h('div', { class: 'stage-wrap' }, stageEl, topbar);

  // ---------- mood line
  const moodIco = h('span', { class: 'mood-ico' });
  const moodText = h('span', { class: 'mood-text' });
  const needsEl = h('div', { class: 'needs' });
  const moodLine = h('div', { class: 'mood-line', 'aria-live': 'polite' }, moodIco, moodText, needsEl);

  // ---------- gauges
  const gaugeEls = {};
  const gauges = h('div', { class: 'gauges' });
  for (const key of STAT_KEYS) {
    const label = safe(() => statLabel(key, sp), key) || key;
    const fill = h('div', { class: 'gauge-fill' });
    const val = h('span', { class: 'gauge-val' });
    const g = h('div', { class: 'gauge', role: 'meter', 'aria-label': label, 'aria-valuemin': '0', 'aria-valuemax': '100', dataset: { key } },
      h('span', { class: `gauge-ico gi-${key}` }, icon(STAT_ICON[key] || 'info')),
      h('div', { class: 'gauge-main' },
        h('div', { class: 'gauge-top' }, h('span', { class: 'gauge-label', text: label }), val),
        h('div', { class: 'gauge-track' }, fill)));
    gaugeEls[key] = { g, fill, val, last: -1 };
    gauges.append(g);
  }

  // ---------- egg card
  const ringFg = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  const eggCount = h('strong', { class: 'egg-count', text: '…' });
  const eggCard = h('div', { class: 'egg-card', hidden: true },
    h('div', { class: 'egg-ring', html: '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="28" class="ring-bg"/></svg>' }),
    h('div', { class: 'egg-info' },
      h('h2', { class: 'egg-title', text: 'Chocando…' }),
      h('p', { class: 'egg-line' }, 'Vai chocar em ', eggCount),
      h('p', { class: 'egg-tip', text: 'Fique por perto: o filhote vai querer te conhecer!' })));
  const ringSvg = eggCard.querySelector('svg');
  ringFg.setAttribute('cx', '32'); ringFg.setAttribute('cy', '32'); ringFg.setAttribute('r', '28');
  ringFg.setAttribute('class', 'ring-fg');
  ringFg.setAttribute('pathLength', '100');
  ringSvg.append(ringFg);
  eggCard.querySelector('.egg-ring').append(icon('egg', 'egg-ring-ico'));

  const milestone = h('p', { class: 'milestone', hidden: true }, icon('clock'), h('span', { class: 'milestone-text' }));
  const panel = h('div', { class: 'panel' }, moodLine, eggCard, gauges, milestone);

  // ---------- action bar
  const btns = {};
  const bar = h('nav', { class: 'actionbar', 'aria-label': 'Cuidados' });
  for (const a of ACTIONS) {
    let label = a.label;
    if (a.id === 'water' && aquatic) label = 'Trocar água';
    const full = safe(() => actionLabel(a.id, sp), label) || label;
    const lab = h('span', { class: 'action-label', text: label });
    const badge = h('span', { class: 'action-badge', hidden: true });
    const ico = h('span', { class: 'action-ico' }, icon(a.icon));
    const b = h('button', { class: `action action-${a.tone}`, type: 'button', 'aria-label': full, title: full, dataset: { action: a.id } }, ico, lab, badge);
    btns[a.id] = { b, lab, badge, ico, def: a };
    bar.append(b);
  }
  bar.addEventListener('click', (e) => {
    const b = e.target.closest('.action');
    if (!b || b.disabled) return;
    const id = b.dataset.action;
    app.sound?.unlock();
    if (id === 'feed') openFoodChooser();
    else if (id === 'play') app.startPlay();
    else if (id === 'sleep') app.doAction(app.data.pet?.asleep ? 'wake' : 'sleep');
    else app.doAction(id);
  });

  el.append(stageWrap, panel, bar);
  root.append(el);

  // ---------- renderer
  const stage = makeStage(stageEl, {
    species: sp, stage: st0.stage, habitat: sp.habitat, night: !!st0.isNight, poops: pet0.poops || 0, mood: st0.mood,
  });
  safe(() => stage.onTap(() => app.onPetTap()));

  const last = { stage: st0.stage, mood: st0.mood, night: !!st0.isNight, poops: pet0.poops || 0 };
  let locked = false; // renderer posture updates deferred while a scripted animation plays
  let busy = false;
  let lastStatus = st0;

  function call(fn) {
    try { fn(); } catch (err) { console.warn('stage:', err); }
  }

  async function play(anim, opts) {
    locked = true;
    try {
      await withTimeout(stage.playAction(anim, opts || {}), ANIM_TIMEOUT);
    } finally {
      locked = false;
      last.mood = null; // force re-apply
      last.stage = null;
    }
  }

  function openFoodChooser() {
    const foodKey = DIET_FOOD[sp.diet];
    const labels = (FOOD_LABELS && FOOD_LABELS[foodKey]) || { meal: 'Refeição', snack: 'Petisco' };
    const mk = (action, kind, name, desc, ic, tone) => {
      const b = h('button', { class: `food-option food-${tone}`, type: 'button' },
        h('span', { class: 'food-ico' }, icon(ic)),
        h('span', { class: 'food-text' }, h('span', { class: 'food-kind', text: kind }), h('strong', { class: 'food-name', text: name }), h('span', { class: 'food-desc', text: desc })));
      b.addEventListener('click', () => { sheet.close('chosen'); app.doAction(action); });
      return b;
    };
    const meal = mk('feed', 'Refeição', labels.meal || 'Refeição', 'Enche bem a barriga.', 'feed', 'sun');
    const snack = mk('snack', 'Petisco', labels.snack || 'Petisco', 'Uma delícia que alegra, mas enche pouco.', 'heart', 'coral');
    meal.setAttribute('autofocus', '');
    const sheet = openSheet({ title: `O que ${app.data.pet.name} vai comer?`, content: h('div', { class: 'food-options' }, meal, snack), className: 'sheet-food' });
  }

  function syncButtons(st) {
    const pet = app.data.pet;
    const disabledAll = busy || !pet || !pet.alive || st.stage === 'egg';
    for (const [id, x] of Object.entries(btns)) x.b.disabled = disabledAll;
    // sleep / wake toggle
    const s = btns.sleep;
    const asleep = !!pet?.asleep;
    const want = asleep ? 'wake' : 'sleep';
    if (s.b.dataset.mode !== want) {
      s.b.dataset.mode = want;
      s.lab.textContent = asleep ? 'Acordar' : 'Dormir';
      const full = safe(() => actionLabel(want, sp), s.lab.textContent) || s.lab.textContent;
      s.b.setAttribute('aria-label', full);
      s.b.title = full;
      s.ico.replaceChildren(icon(asleep ? 'wake' : 'sleep'));
    }
    // attention badges from needs
    const needKeys = new Map((st.needs || []).map((n) => [n.key, n.level]));
    for (const x of Object.values(btns)) {
      let level = null;
      for (const k of x.def.needs) if (needKeys.has(k)) level = needKeys.get(k) === 'danger' ? 'danger' : (level || 'warn');
      let text = '!';
      if (x.def.id === 'clean' && pet?.poops > 0) { level = level || 'warn'; text = String(Math.min(9, pet.poops)); }
      if (x.def.id === 'medicate' && pet?.sick) { level = 'danger'; }
      if (x.def.id === 'sleep' && asleep) level = null;
      x.badge.hidden = !level || st.stage === 'egg';
      x.badge.className = `action-badge ${level ? `badge-${level}` : ''}`;
      x.badge.textContent = text;
    }
  }

  function update(st) {
    lastStatus = st;
    const pet = app.data.pet;
    if (!pet) return;
    nameEl.textContent = pet.name;
    subEl.textContent = st.stage === 'egg' ? `Ovo de ${sp.name}` : `${STAGE_LABELS[st.stage] || ''} · ${st.ageText || ''}`;
    const scale = pet.clock?.scale || 1;
    speedChip.hidden = scale === 1;
    if (scale !== 1) speedChip.querySelector('.speed-text').textContent = `${scale}×`;

    // renderer state
    if (!locked) {
      if (st.stage !== last.stage) { call(() => stage.setStage(st.stage)); last.stage = st.stage; }
      if (st.mood !== last.mood) { call(() => stage.setMood(st.mood)); last.mood = st.mood; }
    }
    if (!!st.isNight !== last.night) { last.night = !!st.isNight; call(() => stage.setNight(last.night)); el.classList.toggle('is-night', last.night); }
    const poops = pet.poops || 0;
    if (poops !== last.poops) { last.poops = poops; call(() => stage.setPoops(poops)); }

    // egg vs gauges
    const isEgg = st.stage === 'egg';
    eggCard.hidden = !isEgg;
    gauges.hidden = isEgg;
    moodLine.hidden = isEgg;
    const next = NEXT_STAGE_TEXT[st.stage];
    const until = st.nextStageAt ? st.nextStageAt - Date.now() : 0;
    milestone.hidden = isEgg || !next || until <= 0;
    if (!milestone.hidden) milestone.lastChild.textContent = `${next} em ${durationShort(until)}`;
    if (isEgg) {
      const now = Date.now();
      const start = pet.createdAt || pet.bornAt || now;
      const end = st.nextStageAt || now;
      const left = end - now;
      eggCount.textContent = left > 0 ? countdown(left) : 'instantes…';
      const pct = end > start ? Math.max(0, Math.min(100, ((now - start) / (end - start)) * 100)) : 100;
      ringFg.style.strokeDasharray = `${pct.toFixed(1)} 100`;
    } else {
      for (const key of STAT_KEYS) {
        const ge = gaugeEls[key];
        const v = Math.round(Math.max(0, Math.min(100, Number(pet.stats?.[key]) || 0)));
        if (v === ge.last) continue;
        ge.last = v;
        ge.fill.style.width = `${v}%`;
        ge.fill.style.backgroundColor = gaugeColor(v);
        ge.val.textContent = String(v);
        ge.g.setAttribute('aria-valuenow', String(v));
        ge.g.classList.toggle('low', v < 25);
      }
    }

    // mood line
    const mood = st.mood || 'content';
    if (moodLine.dataset.mood !== mood) {
      moodLine.dataset.mood = mood;
      moodLine.dataset.tone = MOOD_TONE[mood] || 'calm';
      moodIco.replaceChildren(icon(MOOD_ICON[mood] || 'heart'));
      moodText.textContent = MOOD_TEXT[mood] || '';
    }
    const needs = (st.needs || []).slice(0, 3);
    const sig = needs.map((n) => `${n.key}:${n.level}:${n.text}`).join('|') + (isEgg ? 'egg' : '');
    if (needsEl.dataset.sig !== sig) {
      needsEl.dataset.sig = sig;
      needsEl.replaceChildren(...needs.map((n) => h('span', { class: `need need-${n.level}`, text: n.text })));
      if (!needs.length && !isEgg && mood !== 'sleeping') needsEl.append(h('span', { class: 'need need-ok' }, icon('check'), 'Tudo em ordem'));
    }
    syncButtons(st);
  }

  async function onHatched() {
    busy = true;
    syncButtons(lastStatus);
    app.sound?.play('hatch');
    await play('hatch');
    app.refresh();
    confetti(stageWrap);
    app.sound?.play('celebrate');
    await play('celebrate');
    busy = false;
    app.refresh();
  }

  async function onGrew(newStage) {
    if (newStage) { call(() => stage.setStage(newStage)); last.stage = newStage; }
    app.sound?.play('grow');
    confetti(stageWrap, { count: 24 });
    await play('grow');
    app.refresh();
  }

  function onResize() { call(() => stage.resize()); }
  window.addEventListener('resize', onResize);

  update(st0);

  return {
    el,
    stageWrap,
    stage,
    update,
    playAction: play,
    onHatched,
    onGrew,
    setBusy(b) { busy = !!b; syncButtons(lastStatus); },
    isLocked: () => locked,
    destroy() {
      window.removeEventListener('resize', onResize);
      call(() => stage.destroy());
      el.remove();
    },
  };
}
