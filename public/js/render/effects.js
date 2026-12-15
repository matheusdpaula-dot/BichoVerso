// Action animations for the stage. Each factory returns { dur, update(p, dt, t), end() } and draws into S.fx.
import { f, clamp, lerp } from './util.js';
import {
  foodIcon, dropIcon, heartIcon, starIcon, sparkleIcon, pillIcon, ballIcon, bubbleIcon, exclaimIcon, zIcon,
} from './icons.js';

const SVGNS = 'http://www.w3.org/2000/svg';

function el(layer, markup, x = 0, y = 0) {
  const g = document.createElementNS(SVGNS, 'g');
  g.innerHTML = markup;
  g.setAttribute('transform', `translate(${f(x)} ${f(y)})`);
  layer.appendChild(g);
  return g;
}
function place(g, x, y, s = 1, r = 0, o = 1) {
  g.setAttribute('transform', `translate(${f(x)} ${f(y)}) rotate(${f(r)}) scale(${f(Math.max(0.001, s))})`);
  g.setAttribute('opacity', f(clamp(o, 0, 1) * 100) / 100);
}
const ease = {
  out: (t) => 1 - (1 - t) ** 3,
  in: (t) => t * t * t,
  inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  back: (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2; },
};
const seg = (p, a, b) => clamp((p - a) / (b - a), 0, 1);

/** Simple particle system with gravity. */
function particles(layer, items) {
  const ps = items.map((it) => ({ age: 0, ...it, g: el(layer, it.m, it.x, it.y) }));
  return {
    step(dt) {
      for (const q of ps) {
        q.age += dt;
        q.vy += (q.grav != null ? q.grav : 600) * dt;
        q.x += q.vx * dt; q.y += q.vy * dt; q.r = (q.r || 0) + (q.vr || 0) * dt;
        const life = q.life || 1;
        const o = q.age < 0 ? 0 : clamp(1 - (q.age / life) ** 2, 0, 1);
        place(q.g, q.x, q.y, (q.s || 1) * (q.grow ? 1 + q.age * q.grow : 1), q.r, q.age < 0 ? 0 : o);
      }
    },
  };
}

const CONFETTI = ['#ff5d8f', '#ffd23f', '#4ad0ff', '#7aea6a', '#b07aff', '#ff8a3a'];

function sparkleBurst(S, x, y, n = 10, R = 70, color = '#fff4a0') {
  const items = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.random() * 0.4;
    const sp = R * (1.6 + Math.random());
    items.push({ m: sparkleIcon(color), x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60, grav: 120, s: 0.6 + Math.random() * 0.7, life: 0.9, vr: 180 });
  }
  return particles(S.fx, items);
}

/* ------------------------------------------------------------------ actions */

function feed(S, snack) {
  const P = S.pet();
  const kind = S.food;
  const sc = snack ? 1.25 : 1.7;
  const start = [S.W * 0.82, S.H * 0.18];
  const food = el(S.fx, `<g>${foodIcon(kind)}</g>${snack ? `<g transform="translate(12 -12) scale(.5)">${starIcon()}</g>` : ''}`, start[0], start[1]);
  const [mx, my] = P.mouth;
  let crumbs = null, hearts = null;
  let chewState = -1;
  return {
    dur: snack ? 1.7 : 2.2,
    update(p, dt) {
      const a = seg(p, 0, 0.32);
      if (a < 1) {
        const e = ease.inOut(a);
        const x = lerp(start[0], mx + 6, e), y = lerp(start[1], my - 4, e) - Math.sin(e * Math.PI) * 50;
        place(food, x, y, sc * (1 - e * 0.25), e * 360);
        S.setFace('happy');
      } else {
        const b = seg(p, 0.32, 0.72);
        const bites = Math.min(3, Math.floor(b * 4));
        place(food, mx + 6, my - 4, sc * 0.75 * (1 - bites / 3.2), 0, b < 1 ? 1 : 0);
        const cs = Math.floor(p * 14) % 2;
        if (b < 1 && cs !== chewState) { chewState = cs; S.setFace(cs ? 'eat' : 'joy'); }
        S.petFx.sy = 1 + Math.sin(p * 60) * 0.02 * (b < 1 ? 1 : 0);
        if (!crumbs && b > 0.05) {
          const items = [];
          for (let i = 0; i < 9; i++) items.push({ m: `<circle r="${f(2 + Math.random() * 2.5)}" fill="${['#c8553d', '#e8c27a', '#6cc04a', '#f2a93b'][i % 4]}"/>`, x: mx + 6, y: my, vx: (Math.random() - 0.3) * 160, vy: -100 - Math.random() * 120, life: 0.9, age: -Math.random() * 0.4 });
          crumbs = particles(S.fx, items);
        }
        if (b >= 1 && !hearts) {
          S.setFace('joy');
          S.petFx.sy = 1;
          hearts = particles(S.fx, [0, 1].map((i) => ({ m: heartIcon(), x: P.head[0] + (i ? 18 : -14), y: P.top - 4, vx: (i ? 20 : -20), vy: -80, grav: 0, s: 0.8, life: 0.8 })));
        }
      }
      if (crumbs) crumbs.step(dt);
      if (hearts) hearts.step(dt);
    },
    end() { S.setFace(null); S.petFx.sy = 1; },
  };
}

function water(S) {
  const P = S.pet();
  if (S.underwater) {
    // bubbles + clear-water sweep
    const items = [];
    for (let i = 0; i < 26; i++) items.push({ m: bubbleIcon(3 + Math.random() * 6), x: Math.random() * S.W, y: S.H + 10, vx: (Math.random() - 0.5) * 20, vy: -140 - Math.random() * 160, grav: -30, life: 2.2, age: -Math.random() * 0.8 });
    const bub = particles(S.fx, items);
    const sweepId = `${S.u}sw${Date.now() % 1e5}`;
    const sweep = el(S.fx, `<linearGradient id="${sweepId}" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#ffffff" stop-opacity="0"/><stop offset=".5" stop-color="#e8fbff" stop-opacity=".55"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></linearGradient><rect x="-80" y="-10" width="160" height="${f(S.H + 20)}" fill="url(#${sweepId})"/>`, -120, 0);
    let spk = null;
    return {
      dur: 2.3,
      update(p, dt) {
        bub.step(dt);
        const a = seg(p, 0.15, 0.8);
        place(sweep, lerp(-120, S.W + 120, ease.inOut(a)), 0, 1, 0, a > 0 && a < 1 ? 1 : 0);
        if (p > 0.55 && !spk) { spk = sparkleBurst(S, P.center[0], P.center[1], 8, 40, '#ffffff'); S.setFace('joy'); }
        if (spk) spk.step(dt);
      },
      end() { S.setFace(null); },
    };
  }
  // bowl on the ground in front of the mouth
  const bx = clamp(P.mouth[0] + 26, 40, S.W - 40), by = S.groundY + 2;
  const bowl = el(S.fx, '<ellipse cx="0" cy="2" rx="30" ry="6" fill="#000" opacity=".15"/>'
    + '<path d="M-28 -14Q-26 4 0 4Q26 4 28 -14Z" fill="#5a8ad8" stroke="#2a4a8a" stroke-width="2"/>'
    + '<ellipse cx="0" cy="-14" rx="28" ry="7" fill="#7ad0ff" stroke="#2a4a8a" stroke-width="2"/><ellipse cx="-8" cy="-15" rx="10" ry="2.4" fill="#fff" opacity=".6"/>'
    + '<path d="M-20 -6Q0 0 20 -6" stroke="#9ab8f0" stroke-width="2" fill="none" opacity=".7"/>', bx + 160, by);
  const drops = [];
  let dp = null;
  return {
    dur: 2.2,
    update(p, dt) {
      const a = seg(p, 0, 0.25);
      place(bowl, lerp(bx + 160, bx, ease.out(a)), by, 1, 0, p > 0.9 ? (1 - p) * 10 : 1);
      const lap = seg(p, 0.3, 0.85);
      if (lap > 0 && lap < 1) {
        S.petFx.rot = 6 + Math.sin(lap * Math.PI * 8) * 3;
        S.petFx.dy = 6;
        S.setFace('eat');
        if (!dp) {
          for (let i = 0; i < 10; i++) drops.push({ m: `<g transform="scale(.45)">${dropIcon()}</g>`, x: bx + (Math.random() - 0.5) * 30, y: by - 16, vx: (Math.random() - 0.5) * 120, vy: -150 - Math.random() * 120, life: 0.7, age: -Math.random() * 0.9 });
          dp = particles(S.fx, drops);
        }
      } else if (lap >= 1) {
        S.petFx.rot = 0; S.petFx.dy = 0; S.setFace('joy');
      }
      if (dp) dp.step(dt);
    },
    end() { S.petFx.rot = 0; S.petFx.dy = 0; S.setFace(null); },
  };
}

function medicate(S) {
  const P = S.pet();
  const start = [S.W * 0.85, S.H * 0.15];
  const pill = el(S.fx, pillIcon(), start[0], start[1]);
  let spk = null;
  return {
    dur: 2.3,
    update(p, dt) {
      const a = seg(p, 0, 0.28);
      if (a < 1) {
        const e = ease.inOut(a);
        place(pill, lerp(start[0], P.mouth[0] + 4, e), lerp(start[1], P.mouth[1], e) - Math.sin(e * Math.PI) * 40, 1.5, e * 540);
      } else place(pill, P.mouth[0], P.mouth[1], 0.001, 0, 0);
      const y = seg(p, 0.28, 0.6);
      if (y > 0 && y < 1) {
        S.setFace('yuck');
        S.petFx.dx = Math.sin(y * Math.PI * 10) * 4;
        S.petFx.sx = 1.04; S.petFx.sy = 0.95;
      } else if (y >= 1) {
        S.petFx.dx = 0; S.petFx.sx = 1; S.petFx.sy = 1;
        if (!spk) { spk = sparkleBurst(S, P.center[0], P.center[1], 12, 50, '#bfffd0'); S.setFace('joy'); }
      }
      if (spk) spk.step(dt);
    },
    end() { S.petFx.dx = 0; S.petFx.sx = 1; S.petFx.sy = 1; S.setFace(null); },
  };
}

function play(S) {
  const P = S.pet();
  const ball = el(S.fx, ballIcon(13), -40, S.groundY - 13);
  const floorY = S.underwater ? P.center[1] + 40 : S.groundY - 13;
  return {
    dur: 2.6,
    update(p) {
      const x = lerp(-40, S.W + 40, p);
      const bounces = 4;
      const ph = (p * bounces) % 1;
      const hgt = (1 - p * 0.5) * 110;
      const y = floorY - Math.sin(ph * Math.PI) * hgt;
      place(ball, x, y, 1, p * 900);
      // pet chases: follows the ball horizontally with lag, hopping
      const target = clamp(x - P.x, -S.W * 0.22, S.W * 0.22);
      S.petFx.dx = lerp(S.petFx.dx || 0, target * Math.sin(p * Math.PI), 0.08);
      S.petFx.dy = -Math.abs(Math.sin(p * Math.PI * 6)) * 14;
      S.petFx.flip = x < P.x + S.petFx.dx ? -1 : 1;
      S.setFace('joy');
    },
    end() { S.petFx.dx = 0; S.petFx.dy = 0; S.petFx.flip = 1; S.setFace(null); },
  };
}

function clean(S) {
  const P = S.pet();
  const items = [];
  const [cx, cy] = P.center;
  for (let i = 0; i < 22; i++) {
    const a = Math.random() * Math.PI * 2, r = Math.random();
    items.push({ x: cx + Math.cos(a) * P.w * 0.9 * r, y: cy + Math.sin(a) * P.h * 0.45 * r, s: 0.6 + Math.random() * 1.1, d: Math.random() * 0.35, g: el(S.fx, `<circle r="9" fill="#ffffff" fill-opacity=".85" stroke="#cfeaff" stroke-width="1.5"/><circle cx="-3" cy="-3" r="2.4" fill="#fff"/><circle r="9" fill="none" stroke="#b8e0ff" stroke-width=".8" opacity=".8"/>`, cx, cy) });
  }
  let spk = null;
  return {
    dur: 2.3,
    update(p, dt) {
      for (const b of items) {
        const a = seg(p, b.d * 0.6, 0.35 + b.d * 0.6);
        const pop = seg(p, 0.72 + b.d * 0.3, 0.8 + b.d * 0.3);
        place(b.g, b.x + Math.sin(p * 12 + b.d * 9) * 3, b.y - pop * 20, b.s * ease.back(a) * (1 + pop * 0.6), 0, 1 - pop);
      }
      S.petFx.rot = Math.sin(p * Math.PI * 10) * 4 * (p < 0.7 ? 1 : 0);
      S.setFace(p < 0.7 ? 'joy' : 'happy');
      S.poopsAlpha(1 - seg(p, 0.3, 0.7));
      if (p > 0.75 && !spk) spk = sparkleBurst(S, cx, cy, 12, 60, '#ffffff');
      if (spk) spk.step(dt);
    },
    end() { S.petFx.rot = 0; S.setFace(null); S.clearPoops(); },
  };
}

function sleep(S) {
  const P = S.pet();
  const moon = el(S.fx, '<circle r="16" fill="#fff6c8"/><circle cx="7" cy="-5" r="14" fill="#2a3a6a"/>', S.W * 0.82, S.H * 0.16);
  const zs = [0, 1, 2].map((i) => el(S.fx, zIcon(1.3 + i * 0.4), P.head[0], P.top));
  const d0 = S.dim;
  return {
    dur: 1.8,
    update(p) {
      S.setDim(lerp(d0, S.night ? 0.1 : 0.24, ease.inOut(seg(p, 0, 0.7))));
      place(moon, S.W * 0.82, S.H * 0.16 + (1 - ease.out(seg(p, 0, 0.5))) * 40, 1, 0, seg(p, 0, 0.3) * (1 - seg(p, 0.85, 1)));
      zs.forEach((z, i) => { const q = seg(p, 0.2 + i * 0.15, 0.8 + i * 0.07); place(z, P.head[0] + 20 + q * 30 + i * 8, P.top - q * 60, 1, 0, Math.sin(q * Math.PI)); });
      S.setFace('sleeping');
    },
    end() { S.setSleepDim(true); S.setFace(null); },
  };
}

function wake(S) {
  const P = S.pet();
  const rays = el(S.fx, Array.from({ length: 12 }, (_, i) => `<path d="M0 -40L5 -80L-5 -80Z" fill="#fff3a0" transform="rotate(${i * 30})"/>`).join('') + '<circle r="26" fill="#ffe27a" stroke="#fff4b8" stroke-width="5"/>', S.W * 0.82, S.H * 0.16);
  const d0 = S.dim;
  return {
    dur: 1.8,
    update(p) {
      S.setDim(lerp(d0, 0, ease.out(seg(p, 0, 0.6))));
      place(rays, S.W * 0.82, S.H * 0.16, 0.6 + ease.back(seg(p, 0, 0.4)) * 0.4, p * 60, (1 - seg(p, 0.75, 1)));
      const st = seg(p, 0.2, 0.7);
      S.petFx.sy = 1 + Math.sin(st * Math.PI) * 0.12;
      S.petFx.sx = 1 - Math.sin(st * Math.PI) * 0.05;
      S.setFace(p < 0.25 ? 'sleeping' : 'joy');
    },
    end() { S.petFx.sx = 1; S.petFx.sy = 1; S.setSleepDim(false); S.setFace(null); S.setDim(0); },
  };
}

function pet(S) {
  const P = S.pet();
  const items = [];
  for (let i = 0; i < 6; i++) items.push({ m: heartIcon(['#ff5d8f', '#ff7aa8', '#ff3a6a'][i % 3]), x: P.head[0] + (Math.random() - 0.5) * P.headR * 1.6, y: P.top + 10, vx: (Math.random() - 0.5) * 50, vy: -55 - Math.random() * 40, grav: 0, s: 0.9 + Math.random() * 0.7, life: 1.2, age: -i * 0.1, grow: 0.3 });
  const hp = particles(S.fx, items);
  return {
    dur: 1.7,
    update(p, dt) {
      hp.step(dt);
      S.petFx.sx = 1 + Math.sin(p * Math.PI * 6) * 0.04 * (1 - p);
      S.petFx.sy = 1 - Math.sin(p * Math.PI * 6) * 0.04 * (1 - p);
      S.setFace('joy');
    },
    end() { S.petFx.sx = 1; S.petFx.sy = 1; S.setFace(null); },
  };
}

function refuse(S) {
  const P = S.pet();
  const ex = el(S.fx, `<circle r="15" fill="#fff" stroke="#ff5a4a" stroke-width="2.4"/><g transform="scale(.8)">${exclaimIcon()}</g>`, P.head[0] + P.headR * 0.8, P.top - 10);
  return {
    dur: 1.4,
    update(p) {
      S.petFx.rot = Math.sin(p * Math.PI * 7) * 7 * (1 - p);
      S.petFx.dx = Math.sin(p * Math.PI * 7) * 5 * (1 - p);
      place(ex, P.head[0] + P.headR * 0.8, P.top - 14, ease.back(seg(p, 0, 0.25)), Math.sin(p * 20) * 6, 1 - seg(p, 0.8, 1));
      S.setFace('grumpy');
    },
    end() { S.petFx.rot = 0; S.petFx.dx = 0; S.setFace(null); },
  };
}

function hatch(S) {
  S.showEgg(0);
  const P = S.pet();
  let crack = 0, burst = false, pieces = null, spk = null;
  return {
    dur: 2.8,
    update(p, dt) {
      if (p < 0.45) {
        const w = seg(p, 0, 0.45);
        S.petFx.rot = Math.sin(p * 60) * (3 + w * 9);
        const c = Math.min(3, 1 + Math.floor(w * 3));
        if (c !== crack) { crack = c; S.showEgg(c); }
      } else if (!burst) {
        burst = true;
        S.petFx.rot = 0;
        S.flash(1);
        const items = [];
        const [cx, cy] = P.center;
        for (let i = 0; i < 9; i++) {
          const a = -Math.PI / 2 + (i - 4) * 0.35;
          items.push({ m: `<path d="M-10 -6L8 -9L12 4L-2 9L-12 3Z" fill="${S.eggColor}" stroke="${S.eggLine}" stroke-width="1.6"/>`, x: cx, y: cy, vx: Math.cos(a) * (180 + Math.random() * 120), vy: Math.sin(a) * (220 + Math.random() * 120), life: 1.2, vr: (Math.random() - 0.5) * 720, s: 1.2 + Math.random() * 0.6 });
        }
        pieces = particles(S.fx, items);
        S.hatchPet();
        S.petFx.sx = 0.3; S.petFx.sy = 0.3;
        spk = sparkleBurst(S, cx, cy, 14, 80);
      } else {
        S.flash(1 - seg(p, 0.45, 0.65));
        const q = seg(p, 0.45, 0.75);
        const s = q < 1 ? 0.3 + ease.back(q) * 0.7 : 1;
        S.petFx.sx = s; S.petFx.sy = s;
        S.setFace('joy');
      }
      if (pieces) pieces.step(dt);
      if (spk) spk.step(dt);
    },
    end() { S.flash(0); S.petFx.rot = 0; S.petFx.sx = 1; S.petFx.sy = 1; S.setFace(null); if (!burst) S.hatchPet(); },
  };
}

function grow(S) {
  const P = S.pet();
  const gid = `${S.u}gr${Date.now() % 1e5}`;
  const glow = el(S.fx, `<radialGradient id="${gid}"><stop offset="0" stop-color="#fffbe0" stop-opacity=".95"/><stop offset=".5" stop-color="#ffe680" stop-opacity=".5"/><stop offset="1" stop-color="#ffe680" stop-opacity="0"/></radialGradient><ellipse rx="${f(P.w * 1.3)}" ry="${f(P.h * 0.8)}" fill="url(#${gid})"/>`, P.center[0], P.center[1]);
  const items = [];
  for (let i = 0; i < 14; i++) items.push({ m: sparkleIcon('#fff4a0'), x: P.center[0] + (Math.random() - 0.5) * P.w * 2, y: P.center[1] + P.h * 0.4, vx: 0, vy: -60 - Math.random() * 80, grav: 0, life: 1.4, age: -Math.random() * 1, s: 0.5 + Math.random() * 0.5 });
  const sp = particles(S.fx, items);
  let swapped = false;
  return {
    dur: 2.4,
    update(p, dt) {
      sp.step(dt);
      const g = Math.sin(seg(p, 0, 1) * Math.PI);
      place(glow, P.center[0], P.center[1], 0.6 + g * 0.6, 0, g);
      if (p > 0.45 && !swapped) { swapped = true; S.flash(0.9); S.rebuild(); }
      if (p > 0.45) S.flash(Math.max(0, 0.9 - seg(p, 0.45, 0.65) * 0.9));
      const b = seg(p, 0.45, 0.8);
      const s = 1 + Math.sin(b * Math.PI) * 0.12;
      S.petFx.sx = s; S.petFx.sy = s;
      S.setFace('joy');
    },
    end() { S.flash(0); S.petFx.sx = 1; S.petFx.sy = 1; S.setFace(null); if (!swapped) S.rebuild(); },
  };
}

function celebrate(S) {
  const items = [];
  for (let i = 0; i < 60; i++) {
    const col = CONFETTI[i % CONFETTI.length];
    const shape = i % 3 ? `<rect x="-4" y="-2.5" width="8" height="5" rx="1" fill="${col}"/>` : `<circle r="3.4" fill="${col}"/>`;
    items.push({ m: shape, x: Math.random() * S.W, y: -20 - Math.random() * 80, vx: (Math.random() - 0.5) * 60, vy: 40 + Math.random() * 80, grav: 120, vr: (Math.random() - 0.5) * 600, life: 2.6, age: -Math.random() * 0.6, s: 1.4 + Math.random() * 0.6 });
  }
  const conf = particles(S.fxTop, items);
  return {
    dur: 2.6,
    update(p, dt) {
      conf.step(dt);
      S.petFx.dy = -Math.abs(Math.sin(p * Math.PI * 4)) * 18 * (1 - p);
      S.setFace('joy');
    },
    end() { S.petFx.dy = 0; S.setFace(null); },
  };
}

export const ACTIONS = {
  feed: (S) => feed(S, false),
  snack: (S) => feed(S, true),
  water, medicate, play, clean, sleep, wake, pet, refuse, hatch, grow, celebrate,
};
