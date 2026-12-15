// createStage: live, animated scene + pet driven by a single requestAnimationFrame loop.
import { uid, f, clamp, mix, rng } from './util.js';
import { buildPet, normalizeSpecies } from './pet/index.js';
import { buildEgg, EGG_H } from './egg.js';
import { moodOverlay } from './moods.js';
import { buildScene } from './scene.js';
import { poopIcon } from './icons.js';
import { ACTIONS } from './effects.js';
import { DIET_FOOD, FOODS, STAGES } from '../data/plans.js';

const NS = 'http://www.w3.org/2000/svg';
const WORLD_H = 400;
const STAGE_SCALE = { egg: 1, baby: 0.66, child: 0.82, adult: 1, elder: 0.97 };
const MAX_POOPS = 5;
const TAU = Math.PI * 2;

function svgEl(tag, attrs = {}, parent = null) {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
}

function reducedMotion() {
  try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch { return false; }
}

/** Parse data-a groups once per render. */
function collectAnims(root) {
  const list = [];
  root.querySelectorAll('[data-a]').forEach((el) => {
    const p = (el.getAttribute('data-p') || '0,0').split(',').map(Number);
    const k = (el.getAttribute('data-k') || '0,0,0').split(',').map(Number);
    list.push({ el, kind: el.getAttribute('data-a'), px: p[0] || 0, py: p[1] || 0, a: k[0] || 0, fr: k[1] || 0, ph: k[2] || 0, last: '' });
  });
  return list;
}

const about = (px, py, inner) => `translate(${f(px)} ${f(py)}) ${inner} translate(${f(-px)} ${f(-py)})`;

/** Transform (and opacity) for one animated group at time t. Returns [transform, opacity|null]. */
function animFrame(A, t, blink) {
  const { kind, px, py, a, fr, ph } = A;
  const w = TAU * fr * t + ph;
  switch (kind) {
    case 'blink': return [blink < 1 ? about(px, py, `scale(1 ${f(Math.max(0.08, blink) * 100) / 100})`) : '', null];
    case 'wag':
    case 'sway':
    case 'flap': return [`rotate(${f(a * Math.sin(w))} ${f(px)} ${f(py)})`, null];
    case 'flapx': return [about(px, py, `scale(${(1 - a * (0.5 + 0.5 * Math.sin(w))).toFixed(3)} 1)`), null];
    case 'flapy': return [about(px, py, `scale(1 ${(1 - a * (0.5 + 0.5 * Math.sin(w))).toFixed(3)})`), null];
    case 'twitch': {
      const c = ((fr * t + ph / TAU) % 1 + 1) % 1;
      const r = c < 0.09 ? Math.sin((c / 0.09) * Math.PI) * a : 0;
      return [r ? `rotate(${f(r)} ${f(px)} ${f(py)})` : '', null];
    }
    case 'pulse': return [about(px, py, `scale(${(1 + a * Math.sin(w)).toFixed(3)})`), null];
    case 'beat': {
      const c = ((fr * t + ph) % 1 + 1) % 1;
      const b = Math.max(0, Math.sin(Math.min(1, c / 0.18) * Math.PI)) + 0.6 * Math.max(0, Math.sin(clamp((c - 0.22) / 0.16, 0, 1) * Math.PI));
      return [about(px, py, `scale(${(1 + a * b).toFixed(3)})`), null];
    }
    case 'glow': return ['', (1 - a * (0.5 + 0.5 * Math.sin(w))).toFixed(2)];
    case 'flick': {
      const c = ((fr * t + ph) % 1 + 1) % 1;
      const on = c < 0.16;
      return [on ? about(px, py, `scale(${(0.4 + 0.6 * Math.sin((c / 0.16) * Math.PI)).toFixed(2)} 1)`) : '', on ? '1' : '0'];
    }
    case 'bob': return [`translate(0 ${f(a * Math.sin(w))})`, null];
    case 'driftx': return [`translate(${f(a * Math.sin(w))} 0)`, null];
    case 'rain': {
      const c = ((fr * t + ph) % 1 + 1) % 1;
      return [`translate(0 ${f(c * a)})`, (1 - c * c).toFixed(2)];
    }
    case 'stink': {
      const c = ((fr * t + ph) % 1 + 1) % 1;
      return [`translate(${f(Math.sin(c * TAU) * a)} ${f(-c * a * 2.4)})`, Math.sin(c * Math.PI).toFixed(2)];
    }
    case 'orbit': return [`translate(${f(a * (Math.cos(w) - 1))} ${f(a * 0.6 * Math.sin(w * 1.3))})`, null];
    case 'zzz': {
      const c = ((fr * t + ph) % 1 + 1) % 1;
      return [`translate(${f(Math.sin(c * TAU) * a * 0.4)} ${f(-c * a * 2.2)})`, Math.sin(c * Math.PI).toFixed(2)];
    }
    case 'twinkle': {
      const s = 0.55 + 0.45 * Math.sin(TAU * fr * t + ph * TAU);
      return [about(px, py, `scale(${s.toFixed(3)}) rotate(${f(s * 25)})`), (0.35 + 0.65 * s).toFixed(2)];
    }
    case 'fall': {
      // a = scene height, fr = speed (units/s), ph = phase (0..1)
      const H = a || WORLD_H;
      const ny = (((py + fr * t + ph * H) % (H + 20)) + H + 20) % (H + 20) - 10;
      return [`translate(${f(Math.sin(t * 0.7 + ph * 9) * 8)} ${f(ny - py)})`, null];
    }
    case 'rise': {
      // a = travel range, fr = speed, ph = phase
      const c = (((fr * t) / Math.max(1, a) + ph) % 1 + 1) % 1;
      return [`translate(${f(Math.sin(c * 14 + ph * 9) * 5)} ${f(-c * a)})`, (c < 0.1 ? c / 0.1 : 1 - Math.max(0, c - 0.75) / 0.25).toFixed(2)];
    }
    case 'firefly': return [`translate(${f(a * Math.sin(w))} ${f(a * 0.6 * Math.sin(w * 1.37 + 1))})`, (0.45 + 0.55 * Math.max(0, Math.sin(w * 2.3))).toFixed(2)];
    default: return ['', null];
  }
}

/**
 * Create a live stage inside `container` (fills it 100% x 100%).
 * opts: { species, stage, habitat, night, poops, mood }
 */
export function createStage(container, opts = {}) {
  if (!container || typeof container.appendChild !== 'function') throw new Error('createStage: container element required');
  const u = uid('s');
  const st = {
    species: opts.species || {},
    stage: STAGES.includes(opts.stage) ? opts.stage : 'adult',
    habitat: opts.habitat || (opts.species && opts.species.habitat) || 'forest',
    night: !!opts.night,
    poops: clamp(Math.round(Number(opts.poops) || 0), 0, MAX_POOPS),
    mood: opts.mood || 'happy',
  };
  if (st.stage === 'egg') st.mood = opts.mood && opts.mood !== 'egg' ? opts.mood : 'egg';

  // ------------------------------------------------------------------ DOM
  const root = document.createElement('div');
  root.className = 'bv-stage';
  root.style.cssText = 'position:relative;width:100%;height:100%;overflow:hidden;touch-action:manipulation;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none;';
  const svg = svgEl('svg', { xmlns: NS, preserveAspectRatio: 'xMidYMid slice', role: 'img', focusable: 'false' });
  svg.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;';
  const L = {};
  for (const name of ['sceneDefs', 'back', 'poops', 'shadow', 'pet', 'front', 'tint', 'dim', 'fx', 'flash']) L[name] = svgEl('g', { 'data-layer': name }, svg);
  root.appendChild(svg);
  container.appendChild(root);

  // pet group hierarchy: pet > move > scale > (breath > body) + overlay + hit
  const gMove = svgEl('g', {}, L.pet);
  const gScale = svgEl('g', {}, gMove);
  const gBreath = svgEl('g', {}, gScale);
  const gBody = svgEl('g', {}, gBreath);
  const gOver = svgEl('g', { 'pointer-events': 'none' }, gScale);
  const hit = svgEl('rect', { fill: '#fff', 'fill-opacity': '0', 'data-pet': '1' }, gScale);
  hit.style.cursor = 'pointer';
  const shadowEl = svgEl('ellipse', { fill: `url(#${u}sh)` }, L.shadow);
  const tintRect = svgEl('rect', { x: -10, y: -10, 'pointer-events': 'none', opacity: 0 }, L.tint);
  const dimRect = svgEl('rect', { x: -10, y: -10, fill: '#0a0c2a', 'pointer-events': 'none', opacity: 0 }, L.dim);
  const flashRect = svgEl('rect', { x: -10, y: -10, fill: '#ffffff', 'pointer-events': 'none', opacity: 0 }, L.flash);
  L.poops.setAttribute('pointer-events', 'none');
  L.fx.setAttribute('pointer-events', 'none');

  // ------------------------------------------------------------------ state
  let W = WORLD_H, H = WORLD_H;
  let scene = null;
  let sceneN = 0;
  let P = null; // current pet geometry
  let face = null; // temporary face override (actions)
  let eggCrack = -1; // >=0 => force egg drawing with crack level (hatch)
  let cache = new Map();
  let anims = [];
  let animsDirty = true;
  let raf = 0;
  let running = false;
  let destroyed = false;
  let t0 = performance.now();
  let lastNow = t0;
  const reduce = reducedMotion();
  const tapCbs = new Set();
  const queue = [];
  let current = null;
  let pendingStage = null;
  let pendingTimer = 0;
  let sleepOverride = null;
  let dim = 0;
  let overlayAlpha = 1;
  // blink & idle state
  let blinkAt = 1.5, blinkT = -1, blinkDouble = false;
  let hopAt = 2.5, hopT = -1;
  let wobbleAt = 1.2, wobbleT = -1;
  const petFx = { dx: 0, dy: 0, rot: 0, sx: 1, sy: 1, flip: 1 };
  const R = rng(`${u}idle`);

  // ------------------------------------------------------------------ geometry & rendering
  function measure() {
    const r = root.getBoundingClientRect();
    const cw = r.width || container.clientWidth || 0, ch = r.height || container.clientHeight || 0;
    const aspect = cw > 0 && ch > 0 ? cw / ch : 1;
    return { W: Math.round(clamp(WORLD_H * aspect, 240, 1200)), H: WORLD_H };
  }

  function renderScene() {
    sceneN += 1;
    const su = `${u}c${sceneN}`;
    scene = buildScene(st.habitat, { W, H, night: st.night, u: su });
    L.sceneDefs.innerHTML = `<defs>${scene.defs}<radialGradient id="${u}sh"><stop offset="0" stop-color="#140c28" stop-opacity=".38"/><stop offset=".65" stop-color="#140c28" stop-opacity=".16"/><stop offset="1" stop-color="#140c28" stop-opacity="0"/></radialGradient></defs>`;
    L.back.innerHTML = scene.back;
    L.front.innerHTML = scene.front;
    L.front.setAttribute('pointer-events', 'none');
    for (const r of [tintRect, dimRect, flashRect]) { r.setAttribute('width', W + 20); r.setAttribute('height', H + 20); }
    tintRect.setAttribute('fill', scene.tintColor);
    tintRect.setAttribute('opacity', scene.tint);
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    animsDirty = true;
  }

  const isEgg = () => eggCrack >= 0 || st.stage === 'egg';

  function petKey() { return `${face || ''}|${isEgg() ? `egg${Math.max(0, eggCrack)}` : ''}`; }

  /** Build (or fetch cached) pet markup for current species/stage/mood/face. */
  function petBuild() {
    const key = petKey();
    if (cache.has(key)) return cache.get(key);
    let out;
    if (isEgg()) {
      const E = buildEgg(st.species, { u: `${u}e`, crack: Math.max(0, eggCrack) });
      out = { svg: `<defs>${E.defs}</defs>${E.back}${E.egg}${E.front}`, anchors: E.anchors, bbox: { ...E.bbox, yb: 0 }, egg: true, line: E.line, motion: 'ground', ghost: false, over: '', under: '' };
    } else {
      const mood = st.mood === 'egg' ? 'happy' : st.mood;
      const B = buildPet(st.species, { stage: st.stage, mood, anim: true, u: `${u}p`, faceOverride: face || undefined });
      out = { svg: `<defs>${B.defs}</defs>${B.svg}`, anchors: B.anchors, bbox: B.bbox, motion: B.motion, ghost: B.ghost, sp: B.sp, mood };
    }
    cache.set(key, out);
    return out;
  }

  /** Reference fit for the current species & stage (independent of mood so scale doesn't jump). */
  let refFit = null;
  function computeFit() {
    if (isEgg()) {
      const s = (H * 0.36) / (EGG_H * 2 + 12);
      refFit = { s, bbox: { x0: -66, x1: 66, y0: -EGG_H * 2 - 12, y1: 0, yb: 0 }, motion: 'ground' };
      return;
    }
    const B = buildPet(st.species, { stage: st.stage, mood: 'content', u: `${u}r` });
    const b = B.bbox;
    const w = Math.max(30, b.x1 - b.x0), h = Math.max(30, Math.max(b.yb, b.y1) - b.y0);
    const fl = B.motion === 'swim' || B.motion === 'fly';
    let s = Math.min(1.7, (H * (fl ? 0.44 : 0.5)) / h, Math.min(W * (fl ? 0.56 : 0.62), H * 0.95) / w);
    s *= STAGE_SCALE[st.stage] || 1;
    refFit = { s, bbox: b, motion: B.motion };
  }

  function layout() {
    const build = petBuild();
    const s = refFit.s;
    const b = refFit.bbox;
    let motion = build.motion || 'ground';
    const mood = st.mood;
    if (motion === 'fly' && mood === 'sleeping' && !(normalizeSpecies(st.species).plan === 'bat')) motion = 'ground';
    if (mood === 'dead') motion = 'ghost';
    const float = motion === 'swim' || motion === 'fly' || motion === 'ghost';
    const cx = W / 2 - ((b.x0 + b.x1) / 2) * s;
    let cy = scene.groundY;
    if (float) {
      const midY = motion === 'ghost' ? H * 0.46 : scene.swimY;
      cy = midY - ((b.y0 + b.yb) / 2) * s;
      // keep it above the floor
      cy = Math.min(cy, scene.groundY - (b.yb > 0 ? b.yb : 0) * s - 6);
    }
    const bb = build.bbox;
    P = {
      x: cx, y: cy, s, motion, float, build,
      bboxW: (b.x1 - b.x0) * s, bboxH: (Math.max(b.yb, b.y1) - b.y0) * s,
      pivotY: ((bb.y0 + Math.max(bb.yb, 0)) / 2),
    };
    hit.setAttribute('x', f(bb.x0 - 8));
    hit.setAttribute('y', f(bb.y0 - 8));
    hit.setAttribute('width', f(bb.x1 - bb.x0 + 16));
    hit.setAttribute('height', f(Math.max(bb.yb, bb.y1) - bb.y0 + 12));
  }

  function renderPet() {
    const build = petBuild();
    gBody.innerHTML = build.svg;
    gBody.setAttribute('opacity', build.ghost ? '.82' : '1');
    layout();
    // mood overlays
    if (build.egg) {
      gOver.innerHTML = '';
    } else {
      const food = DIET_FOOD[normalizeSpecies(st.species).diet] || 'fruit';
      const ov = moodOverlay(build.mood, build.anchors, build.bbox, { k: 1.5 / P.s, anim: true, u: `${u}o`, food });
      gOver.innerHTML = ov.over;
      // "under" overlays (glows) go behind the body
      const prev = gBreath.querySelector('[data-under]');
      if (prev) prev.remove();
      if (ov.under) {
        const g = svgEl('g', { 'data-under': '1' });
        g.innerHTML = ov.under;
        gBreath.insertBefore(g, gBody);
      }
    }
    animsDirty = true;
  }

  function invalidate(fit = true) {
    cache = new Map();
    if (fit) computeFit();
    renderPet();
  }

  function renderPoops(alpha = 1) {
    let out = '';
    const n = clamp(st.poops, 0, MAX_POOPS);
    if (n > 0 && scene) {
      const half = (P ? P.bboxW : 160) / 2;
      const leftEnd = W / 2 - half * 1.02, rightStart = W / 2 + half * 1.02;
      const gy = scene.groundY;
      const slots = [];
      const roomL = leftEnd - W * 0.05, roomR = W * 0.95 - rightStart;
      const pr = rng(`${u}poop`);
      for (let i = 0; i < MAX_POOPS; i++) {
        const side = i % 2 ? 1 : -1;
        const room = side > 0 ? roomR : roomL;
        let x, y;
        if (room > 34 * (Math.floor(i / 2) + 1)) {
          const k = Math.floor(i / 2);
          x = side > 0 ? rightStart + room * (0.25 + k * 0.32) : leftEnd - room * (0.25 + k * 0.32);
          y = gy + 8 + ((i * 7) % 3) * 6;
        } else {
          x = W * (0.12 + i * 0.19);
          y = gy + (H - gy) * 0.55;
        }
        x = clamp(x + (pr() - 0.5) * 10, 18, W - 18);
        slots.push([x, Math.min(H - 8, y)]);
      }
      for (let i = 0; i < n; i++) {
        const [x, y] = slots[i];
        const s = 1.35;
        let stink = '';
        for (const [dx, ph] of [[-5, 0], [5, 0.5]]) {
          stink += `<g data-a="stink" data-p="${f(x + dx)},${f(y - 24)}" data-k="3,0.7,${ph + i * 0.13}"><path d="M${f(x + dx)} ${f(y - 24)}q-4 -5 0 -10q4 -5 0 -10" fill="none" stroke="#9ac060" stroke-width="2.2" stroke-linecap="round" opacity=".8"/></g>`;
        }
        out += `<g transform="translate(${f(x)} ${f(y)})">${poopIcon(s)}</g>${stink}`;
      }
    }
    L.poops.innerHTML = out;
    L.poops.setAttribute('opacity', alpha);
    animsDirty = true;
  }

  function fullRender() {
    const m = measure();
    W = m.W; H = m.H;
    renderScene();
    computeFit();
    renderPet();
    renderPoops();
  }

  // ------------------------------------------------------------------ frame
  function petWorld() {
    // world-space anchors (no idle motion), for effects
    const A = P.build.anchors, b = P.build.bbox, s = P.s;
    const X = (x) => P.x + x * s, Y = (y) => P.y + y * s;
    const head = A.head || [0, b.y0 * 0.6];
    return {
      x: X((b.x0 + b.x1) / 2), y: P.y,
      head: [X(head[0]), Y(head[1])], headR: (A.headR || 30) * s,
      mouth: [X((A.mouth || head)[0]), Y((A.mouth || head)[1])],
      top: Y(Math.min(A.top != null ? A.top : b.y0, b.y0)),
      center: [X((b.x0 + b.x1) / 2), Y((b.y0 + Math.max(0, b.yb)) / 2)],
      w: (b.x1 - b.x0) * s, h: (Math.max(b.yb, b.y1) - b.y0) * s,
    };
  }

  function idleMotion(t, dt) {
    const m = { dx: 0, dy: 0, rot: 0, sx: 1, sy: 1, bx: 1, by: 1 };
    if (reduce) return m;
    const mood = st.mood;
    const sleeping = mood === 'sleeping';
    // breathing
    const bf = sleeping ? 0.22 : 0.38, ba = sleeping ? 0.03 : 0.018;
    const br = Math.sin(TAU * bf * t);
    m.by = 1 + ba * br; m.bx = 1 - ba * 0.4 * br;
    if (isEgg()) {
      m.by = 1; m.bx = 1;
      if (wobbleT < 0 && t > wobbleAt) { wobbleT = 0; }
      if (wobbleT >= 0) {
        wobbleT += dt;
        const p = wobbleT / 0.9;
        m.rot = Math.sin(p * Math.PI * 4) * 6 * (1 - p);
        if (p >= 1) { wobbleT = -1; wobbleAt = t + 2.2 + R() * 2.5; }
      }
      return m;
    }
    switch (P.motion) {
      case 'swim':
        m.dx = Math.sin(TAU * 0.06 * t) * W * 0.05;
        m.dy = Math.sin(TAU * 0.22 * t) * (sleeping ? 4 : 9);
        m.rot = Math.cos(TAU * 0.22 * t) * 2.5;
        break;
      case 'fly':
        m.dx = Math.sin(TAU * 0.09 * t) * W * 0.04;
        m.dy = Math.sin(TAU * 0.55 * t) * 7;
        m.rot = Math.sin(TAU * 0.09 * t + 1) * 3;
        break;
      case 'ghost':
        m.dy = Math.sin(TAU * 0.25 * t) * 8;
        m.rot = Math.sin(TAU * 0.12 * t) * 3;
        break;
      case 'ground': {
        const lively = mood === 'happy' || mood === 'graduated' || mood === 'content';
        if (lively) {
          if (hopT < 0 && t > hopAt) hopT = 0;
          if (hopT >= 0) {
            hopT += dt;
            const hops = mood === 'content' ? 1 : 2;
            const D = 0.42;
            const k = Math.floor(hopT / D), p = (hopT % D) / D;
            if (k >= hops) { hopT = -1; hopAt = t + 3 + R() * 4; }
            else {
              const hh = 16 * (P.s < 0.8 ? 0.8 : 1);
              m.dy = -Math.sin(p * Math.PI) * hh;
              const sq = p < 0.15 ? (1 - p / 0.15) : p > 0.85 ? (p - 0.85) / 0.15 : 0;
              m.sy = 1 + (p > 0.15 && p < 0.85 ? 0.05 : -0.08 * sq);
              m.sx = 1 + (p > 0.15 && p < 0.85 ? -0.03 : 0.06 * sq);
            }
          }
          m.dx = Math.sin(TAU * 0.05 * t) * 6;
        } else if (mood === 'sick') {
          m.rot = Math.sin(TAU * 0.4 * t) * 1.6;
        } else if (mood === 'critical') {
          m.dx = Math.sin(TAU * 7 * t) * 0.7;
        }
        break;
      }
      default: break;
    }
    return m;
  }

  function frame(now) {
    raf = 0;
    if (destroyed) return;
    const t = (now - t0) / 1000;
    const dt = clamp((now - lastNow) / 1000, 0, 0.1);
    lastNow = now;
    // actions
    if (current) {
      current.el += dt;
      const p = clamp(current.el / current.fx.dur, 0, 1);
      try { current.fx.update(p, dt, t); } catch (err) { console.warn('[render] action', err); current.el = current.fx.dur; }
      if (p >= 1) finishCurrent();
    }
    // overlay fade while an action plays
    const oaT = current ? 0 : 1;
    overlayAlpha += (oaT - overlayAlpha) * Math.min(1, dt * 8);
    gOver.setAttribute('opacity', overlayAlpha.toFixed(2));
    const under = gBreath.querySelector('[data-under]');
    if (under) under.setAttribute('opacity', overlayAlpha.toFixed(2));
    // dim
    if (!current || !current.ownsDim) {
      const target = (sleepOverride != null ? sleepOverride : st.mood === 'sleeping') ? (st.night ? 0.1 : 0.24) : 0;
      dim += (target - dim) * Math.min(1, dt * 3);
    }
    dimRect.setAttribute('opacity', dim.toFixed(3));
    // blink
    let blink = 1;
    if (blinkT < 0 && t > blinkAt) { blinkT = 0; blinkDouble = R() < 0.25; }
    if (blinkT >= 0) {
      blinkT += dt;
      const D = 0.17;
      const total = blinkDouble ? D * 2.3 : D;
      const q = blinkT % (D * 1.3);
      blink = q < D ? 1 - Math.sin((q / D) * Math.PI) * 0.92 : 1;
      if (blinkT >= total) { blinkT = -1; blinkAt = t + 2.2 + R() * 3.6; }
    }
    // pet transform
    const m = idleMotion(t, dt);
    const dx = m.dx + petFx.dx, dy = m.dy + petFx.dy, rot = m.rot + petFx.rot;
    const sx = m.sx * petFx.sx, sy = m.sy * petFx.sy;
    const pivot = P.pivotY * P.s;
    gMove.setAttribute('transform', `translate(${f(P.x + dx)} ${f(P.y + dy)}) rotate(${f(rot)} 0 ${f(pivot)}) scale(${(sx * petFx.flip).toFixed(3)} ${sy.toFixed(3)})`);
    gScale.setAttribute('transform', `scale(${P.s.toFixed(4)})`);
    const by = P.float ? P.pivotY : 0;
    gBreath.setAttribute('transform', m.bx === 1 && m.by === 1 ? '' : `translate(0 ${f(by)}) scale(${m.bx.toFixed(4)} ${m.by.toFixed(4)}) translate(0 ${f(-by)})`);
    // shadow
    const lift = Math.max(0, -(dy)) + (P.float ? Math.max(0, scene.groundY - (P.y + P.build.bbox.yb * P.s)) : 0);
    const sw = Math.min(W * 0.4, P.bboxW * 0.44) * Math.abs(sx) * (1 - Math.min(0.5, lift / 400));
    shadowEl.setAttribute('cx', f(P.x + dx + ((P.build.bbox.x0 + P.build.bbox.x1) / 2) * P.s));
    shadowEl.setAttribute('cy', f(scene.groundY + 3));
    shadowEl.setAttribute('rx', f(Math.max(8, sw)));
    shadowEl.setAttribute('ry', f(Math.max(3, sw * 0.14)));
    shadowEl.setAttribute('opacity', (P.float ? 0.5 : 1) * (1 - Math.min(0.6, lift / 300)) * (P.build.ghost ? 0.5 : 1));
    // data-a groups
    if (animsDirty) { anims = collectAnims(svg); animsDirty = false; }
    for (let i = 0; i < anims.length; i++) {
      const A = anims[i];
      if (reduce && A.kind !== 'blink') continue;
      const [tr, op] = animFrame(A, t, blink);
      if (tr !== A.last) { if (tr) A.el.setAttribute('transform', tr); else A.el.removeAttribute('transform'); A.last = tr; }
      if (op != null && op !== A.lastOp) { A.el.setAttribute('opacity', op); A.lastOp = op; }
    }
    schedule();
  }

  function schedule() {
    if (destroyed || raf) return;
    if (typeof document !== 'undefined' && document.hidden) { running = false; return; }
    running = true;
    raf = requestAnimationFrame(frame);
  }

  function onVisibility() {
    if (!document.hidden) { lastNow = performance.now(); schedule(); }
  }
  document.addEventListener('visibilitychange', onVisibility);

  // ------------------------------------------------------------------ actions
  const S = {
    u,
    get W() { return W; },
    get H() { return H; },
    get groundY() { return scene.groundY; },
    get underwater() { return scene.underwater; },
    get dim() { return dim; },
    get night() { return st.night; },
    fx: L.fx,
    fxTop: L.fx,
    food: 'fruit',
    petFx,
    eggColor: '#f4efe4',
    eggLine: '#8a7a6a',
    pet: () => petWorld(),
    setFace(name) {
      const nf = name || (sleepOverride === true ? 'sleeping' : null);
      if (nf === face) return;
      face = nf;
      renderPet();
    },
    setDim(v) { dim = clamp(v, 0, 1); },
    setSleepDim(on) { sleepOverride = !!on; },
    poopsAlpha(a) { L.poops.setAttribute('opacity', clamp(a, 0, 1).toFixed(2)); },
    clearPoops() { st.poops = 0; renderPoops(); },
    showEgg(c) {
      if (eggCrack === c) return;
      const wasEgg = isEgg();
      eggCrack = c;
      if (!wasEgg) { computeFit(); }
      renderPet();
    },
    hatchPet() {
      eggCrack = -1;
      if (st.stage === 'egg') st.stage = 'baby';
      if (st.mood === 'egg') st.mood = 'happy';
      cache = new Map();
      computeFit();
      renderPet();
      renderPoops();
    },
    flash(v) { flashRect.setAttribute('opacity', clamp(v, 0, 1).toFixed(2)); },
    rebuild() {
      if (pendingStage) { st.stage = pendingStage; pendingStage = null; clearTimeout(pendingTimer); }
      invalidate(true);
      renderPoops();
    },
  };

  function startNext() {
    if (current || !queue.length || destroyed) return;
    const job = queue.shift();
    const make = ACTIONS[job.anim];
    if (!make) { job.resolve(); startNext(); return; }
    const sp = normalizeSpecies(st.species);
    S.food = FOODS.includes(job.food) ? job.food : DIET_FOOD[sp.diet] || 'fruit';
    if (job.anim === 'grow' && pendingStage) clearTimeout(pendingTimer);
    if (job.anim === 'hatch') { const E = buildEgg(st.species, { u: `${u}x` }); S.eggLine = E.line; S.eggColor = mix(sp.colors.body, '#ffffff', 0.42); }
    let fx;
    try { fx = make(S); } catch (err) { console.warn('[render] action failed', job.anim, err); job.resolve(); startNext(); return; }
    current = { fx, el: 0, job, ownsDim: job.anim === 'sleep' || job.anim === 'wake' };
    // safety net: resolve even if frames stop (hidden tab) or something stalls
    current.timer = setTimeout(() => { if (current && current.job === job) finishCurrent(); }, fx.dur * 1000 + 600);
    schedule();
  }

  function finishCurrent() {
    const c = current;
    if (!c) return;
    current = null;
    clearTimeout(c.timer);
    try { c.fx.end(); } catch (err) { console.warn('[render] action end', err); }
    L.fx.innerHTML = '';
    if (c.job.anim !== 'clean') S.poopsAlpha(1);
    c.job.resolve();
    startNext();
  }

  // ------------------------------------------------------------------ public API
  function onClick(e) {
    const tgt = e.target;
    if (!tgt || !tgt.closest || !tgt.closest('[data-pet]')) return;
    for (const cb of tapCbs) { try { cb(e); } catch (err) { console.warn('[render] onTap', err); } }
  }
  svg.addEventListener('click', onClick);

  let ro = null;
  if (typeof ResizeObserver !== 'undefined') {
    ro = new ResizeObserver(() => api.resize());
    ro.observe(root);
  }

  const api = {
    setSpecies(species) {
      st.species = species || {};
      if (!opts.habitat && species && species.habitat && species.habitat !== st.habitat) { st.habitat = species.habitat; renderScene(); }
      invalidate(true);
      renderPoops();
    },
    setStage(stage) {
      if (!STAGES.includes(stage)) return;
      if (stage === st.stage && !pendingStage) return;
      const growing = st.stage !== 'egg' && stage !== 'egg';
      if (growing && !(current && current.job.anim === 'grow')) {
        // defer one tick so a following playAction('grow') can reveal it at its peak
        pendingStage = stage;
        clearTimeout(pendingTimer);
        pendingTimer = setTimeout(() => {
          if (!pendingStage || destroyed) return;
          if (current && current.job.anim === 'grow') return;
          if (queue.some((j) => j.anim === 'grow')) return;
          st.stage = pendingStage; pendingStage = null; invalidate(true); renderPoops();
        }, 0);
        return;
      }
      if (growing) { pendingStage = stage; return; }
      pendingStage = null;
      st.stage = stage;
      if (stage === 'egg') st.mood = 'egg';
      else if (st.mood === 'egg') st.mood = 'happy';
      eggCrack = -1;
      invalidate(true);
      renderPoops();
    },
    setMood(mood) {
      if (typeof mood !== 'string') return;
      if (mood === st.mood) {
        // re-applying the same mood ends any sleep/wake override left by an action
        if (sleepOverride != null) { sleepOverride = null; if (!current) { face = null; renderPet(); } }
        return;
      }
      sleepOverride = null;
      if (!current) face = null;
      if (st.stage === 'egg' && mood !== 'egg' && mood !== 'dead') { st.mood = mood; return; }
      st.mood = mood;
      cache = new Map();
      renderPet();
    },
    setNight(night) {
      if (!!night === st.night) return;
      st.night = !!night;
      renderScene();
    },
    setHabitat(habitat) {
      if (!habitat || habitat === st.habitat) return;
      st.habitat = habitat;
      renderScene();
      layout();
      renderPoops();
    },
    setPoops(n) {
      const v = clamp(Math.round(Number(n) || 0), 0, MAX_POOPS);
      if (v === st.poops) return;
      st.poops = v;
      renderPoops();
    },
    playAction(anim, { food } = {}) {
      if (destroyed) return Promise.resolve();
      return new Promise((resolve) => {
        if (queue.length >= 3) { const old = queue.shift(); old.resolve(); }
        queue.push({ anim, food, resolve });
        startNext();
      });
    },
    onTap(cb) {
      if (typeof cb !== 'function') return () => {};
      tapCbs.add(cb);
      return () => tapCbs.delete(cb);
    },
    resize() {
      if (destroyed) return;
      const m = measure();
      if (Math.abs(m.W - W) < 2) return;
      W = m.W; H = m.H;
      renderScene();
      computeFit();
      renderPet();
      renderPoops();
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      clearTimeout(pendingTimer);
      if (current) { clearTimeout(current.timer); const r = current.job.resolve; current = null; r(); }
      while (queue.length) queue.shift().resolve();
      document.removeEventListener('visibilitychange', onVisibility);
      svg.removeEventListener('click', onClick);
      if (ro) ro.disconnect();
      tapCbs.clear();
      root.remove();
    },
  };

  fullRender();
  schedule();
  return api;
}
