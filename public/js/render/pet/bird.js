// Bird builder: songbird, raptor, owl, parrot, waterfowl, wader, penguin, ratite, gamebird, hummingbird, toucan, seabird.
import { f, smooth, smoothOpen, ell, ellPts, tube, noBB, part, G, paint, mix, darken, lighten, face, gloss, def, radial, linear, stroke, babyCurl } from './kit.js';
import { fuzzPts, tubePart } from './mammal.js';
import { bez, lerp, rot, luminance, hsl, bbAdd } from '../util.js';

const BV = {
  songbird: { rx: 34, ry: 29, tilt: -0.3, leg: 16, r: 31, beak: 'cone', tail: 'wedge', turn: 0.4 },
  raptor: { rx: 30, ry: 40, tilt: -1.15, leg: 16, r: 30, beak: 'hook', tail: 'short', turn: 0.38, pants: true, talons: true },
  owl: { rx: 37, ry: 42, tilt: -1.57, leg: 7, r: 38, beak: 'hookDown', tail: 'none', turn: 0.05, talons: true },
  parrot: { rx: 27, ry: 38, tilt: -1.2, leg: 12, r: 32, beak: 'parrot', tail: 'long', turn: 0.35, perch: true },
  waterfowl: { rx: 44, ry: 25, tilt: 0.05, leg: 9, r: 28, beak: 'flat', tail: 'up', turn: 0.4, webbed: true, neck: 14 },
  wader: { rx: 30, ry: 22, tilt: -0.1, leg: 62, r: 22, beak: 'dagger', tail: 'short', turn: 0.4, neck: 50 },
  penguin: { rx: 31, ry: 46, tilt: -1.57, leg: 3, r: 30, beak: 'short', tail: 'none', turn: 0.12, webbed: true },
  ratite: { rx: 42, ry: 32, tilt: -0.1, leg: 56, r: 22, beak: 'short', tail: 'fluff', turn: 0.35, neck: 52, fluffy: true },
  gamebird: { rx: 36, ry: 33, tilt: -0.25, leg: 18, r: 27, beak: 'cone', tail: 'arch', turn: 0.38, comb: true },
  hummingbird: { rx: 22, ry: 15, tilt: -0.75, leg: 0, r: 23, beak: 'needle', tail: 'fork', turn: 0.4 },
  toucan: { rx: 25, ry: 38, tilt: -1.25, leg: 12, r: 28, beak: 'toucan', tail: 'long', turn: 0.35, perch: true },
  seabird: { rx: 38, ry: 27, tilt: -0.18, leg: 13, r: 27, beak: 'gull', tail: 'short', turn: 0.4, webbed: true },
};

function eggPts(cx, cy, rx, ry, tilt, n = 16) {
  // egg: fuller at the front (+x before rotation)
  return ellPts(0, 0, rx, ry, n, (a) => 1 + 0.08 * Math.cos(a)).map(([x, y]) => {
    const [px, py] = rot([x, y], tilt);
    return [cx + px, cy + py];
  });
}

function mandibleOpen(ctx) {
  const m = ctx.face.mouth;
  return m === 'open' ? 0.32 : m === 'o' ? 0.24 : m === 'yawn' ? 0.42 : m === 'tongue' ? 0.26 : m === 'wavy' ? 0.08 : 0;
}

/** Beak at base point (bx,by), size r, kind. Returns { svg, tip }. */
export function beak(ctx, kind, bx, by, r) {
  const c = ctx.c;
  const open = mandibleOpen(ctx);
  const lnB = c.beakLine;
  const B = (d, fill = 'bk', line = lnB, sw = 1.8) => part(ctx, d, { fill, line, sw });
  let s = '', tip = [bx + r * 0.5, by];
  const lower = (d, ang) => `<g transform="rotate(${f(ang * 57.3)} ${f(bx)} ${f(by)})">${B(d, `#${darken(c.beak, 0.12).slice(1)}`)}</g>`;
  const mouthInside = (len, h) => (open > 0.05 ? `<path d="M${f(bx)} ${f(by - h * 0.2)}L${f(bx + len * 0.8)} ${f(by + len * open * 0.35)}L${f(bx)} ${f(by + h * 0.6)}Z" fill="#8a2f45"/>` : '');
  switch (kind) {
    case 'short':
    case 'cone': {
      const L = r * (kind === 'cone' ? 0.48 : 0.36), H = r * (kind === 'cone' ? 0.34 : 0.26);
      s += mouthInside(L, H);
      s += lower(`M${f(bx - 1)} ${f(by)}L${f(bx + L * 0.9)} ${f(by + 1)}Q${f(bx + L * 0.4)} ${f(by + H * 0.6)} ${f(bx - 1)} ${f(by + H * 0.55)}Z`, open);
      s += B(`M${f(bx - 2)} ${f(by - H * 0.62)}Q${f(bx + L * 0.5)} ${f(by - H * 0.55)} ${f(bx + L)} ${f(by + 1)}Q${f(bx + L * 0.4)} ${f(by + H * 0.08)} ${f(bx - 2)} ${f(by + H * 0.1)}Z`);
      s += gloss(ctx, bx + L * 0.25, by - H * 0.3, L * 0.25, H * 0.1, 8, 0.6);
      tip = [bx + L, by];
      break;
    }
    case 'hook':
    case 'parrot':
    case 'hookDown': {
      const big = kind === 'parrot';
      const L = r * (big ? 0.52 : kind === 'hookDown' ? 0.26 : 0.46), H = r * (big ? 0.55 : kind === 'hookDown' ? 0.3 : 0.38);
      if (kind === 'hookDown') {
        s += B(`M${f(bx - L * 0.6)} ${f(by - H * 0.4)}Q${f(bx)} ${f(by - H * 0.6)} ${f(bx + L * 0.6)} ${f(by - H * 0.4)}Q${f(bx + L * 0.5)} ${f(by + H * 0.5)} ${f(bx + L * 0.05)} ${f(by + H)}Q${f(bx - L * 0.1)} ${f(by + H * 0.4)} ${f(bx - L * 0.6)} ${f(by - H * 0.4)}Z`);
        s += gloss(ctx, bx - L * 0.15, by - H * 0.2, L * 0.18, H * 0.25, 0, 0.55);
        tip = [bx, by + H];
        break;
      }
      s += mouthInside(L, H);
      s += lower(`M${f(bx - 1)} ${f(by + H * 0.1)}Q${f(bx + L * 0.55)} ${f(by + H * 0.15)} ${f(bx + L * 0.6)} ${f(by + H * 0.42)}Q${f(bx + L * 0.2)} ${f(by + H * 0.75)} ${f(bx - 2)} ${f(by + H * 0.55)}Z`, open * 0.8);
      s += B(`M${f(bx - 3)} ${f(by - H * 0.62)}Q${f(bx + L * 0.75)} ${f(by - H * 0.85)} ${f(bx + L * 1.05)} ${f(by + H * 0.05)}Q${f(bx + L * 1.12)} ${f(by + H * 0.55)} ${f(bx + L * 0.78)} ${f(by + H * 0.7)}Q${f(bx + L * 0.82)} ${f(by + H * 0.2)} ${f(bx + L * 0.45)} ${f(by + H * 0.18)}Q${f(bx + L * 0.2)} ${f(by + H * 0.2)} ${f(bx - 3)} ${f(by + H * 0.22)}Z`);
      s += gloss(ctx, bx + L * 0.35, by - H * 0.38, L * 0.3, H * 0.12, 12, 0.6);
      if (big) s += `<path d="M${f(bx + L * 0.05)} ${f(by - H * 0.45)}Q${f(bx + L * 0.3)} ${f(by - H * 0.55)} ${f(bx + L * 0.42)} ${f(by - H * 0.35)}" stroke="${lighten(c.beak, 0.3)}" stroke-width="1.2" fill="none" opacity=".6"/>`;
      tip = [bx + L, by + H * 0.4];
      break;
    }
    case 'flat': {
      const L = r * 0.78, H = r * 0.3;
      s += mouthInside(L, H);
      s += lower(`M${f(bx - 2)} ${f(by + H * 0.05)}L${f(bx + L * 0.92)} ${f(by + H * 0.15)}Q${f(bx + L)} ${f(by + H * 0.55)} ${f(bx + L * 0.8)} ${f(by + H * 0.62)}L${f(bx - 2)} ${f(by + H * 0.55)}Z`, open * 0.7);
      s += B(`M${f(bx - 3)} ${f(by - H * 0.7)}Q${f(bx + L * 0.5)} ${f(by - H * 0.75)} ${f(bx + L * 0.95)} ${f(by - H * 0.35)}Q${f(bx + L * 1.08)} ${f(by + H * 0.1)} ${f(bx + L * 0.85)} ${f(by + H * 0.22)}L${f(bx - 3)} ${f(by + H * 0.2)}Z`);
      s += `<ellipse cx="${f(bx + L * 0.3)}" cy="${f(by - H * 0.38)}" rx="${f(r * 0.05)}" ry="${f(r * 0.03)}" fill="${c.beakD}"/>`;
      s += gloss(ctx, bx + L * 0.5, by - H * 0.42, L * 0.3, H * 0.13, 4, 0.55);
      tip = [bx + L, by];
      break;
    }
    case 'needle':
    case 'dagger':
    case 'long': {
      const L = r * (kind === 'needle' ? 1.55 : kind === 'dagger' ? 1.35 : 1.25), H = r * (kind === 'needle' ? 0.13 : 0.2);
      const down = kind === 'long' ? 0.22 : 0.04;
      s += B(`M${f(bx - 2)} ${f(by - H)}Q${f(bx + L * 0.5)} ${f(by - H * 0.5 + L * down * 0.3)} ${f(bx + L)} ${f(by + L * down)}Q${f(bx + L * 0.5)} ${f(by + H * 0.7 + L * down * 0.4)} ${f(bx - 2)} ${f(by + H)}Z`, 'bk', lnB, 1.5);
      if (open > 0.05) s += `<path d="M${f(bx)} ${f(by)}L${f(bx + L * 0.5)} ${f(by + L * down * 0.4)}" stroke="#8a2f45" stroke-width="1.4"/>`;
      tip = [bx + L, by + L * down];
      break;
    }
    case 'bent': {
      // flamingo: thick base, bends down, black tip
      const L = r * 1.0;
      const d = smooth([[bx - 2, by - r * 0.28], [bx + L * 0.55, by - r * 0.3], [bx + L * 0.9, by + r * 0.1], [bx + L * 0.85, by + r * 0.55], [bx + L * 0.72, by + r * 0.5], [bx + L * 0.6, by + r * 0.15], [bx + L * 0.3, by + r * 0.18], [bx - 2, by + r * 0.2]]);
      s += part(ctx, d, { fill: '#f6efe6', line: '#8a6a6a', sw: 1.6, inner: `<path d="M${f(bx + L * 0.55)} ${f(by - r * 0.4)}L${f(bx + L * 1.1)} ${f(by)}L${f(bx + L * 1.0)} ${f(by + r * 0.7)}L${f(bx + L * 0.5)} ${f(by + r * 0.4)}Z" fill="#2a2228"/>` });
      tip = [bx + L * 0.8, by + r * 0.55];
      break;
    }
    case 'toucan': {
      const L = r * 1.75, H = r * 0.62;
      const gid = def(ctx, (id) => linear(id, [[0, lighten(c.beak, 0.2)], [0.55, c.beak], [1, mix(c.beak, '#ffd23f', 0.5)]], { x1: 0, y1: 0, x2: 1, y2: 0.4 }));
      s += mouthInside(L * 0.5, H);
      s += lower(`M${f(bx - 2)} ${f(by + H * 0.05)}Q${f(bx + L * 0.6)} ${f(by + H * 0.25)} ${f(bx + L * 0.95)} ${f(by + H * 0.58)}Q${f(bx + L * 0.5)} ${f(by + H * 0.85)} ${f(bx - 2)} ${f(by + H * 0.7)}Z`, open * 0.4);
      const upper = `M${f(bx - 4)} ${f(by - H * 0.75)}Q${f(bx + L * 0.55)} ${f(by - H * 1.05)} ${f(bx + L)} ${f(by + H * 0.4)}Q${f(bx + L * 0.98)} ${f(by + H * 0.62)} ${f(bx + L * 0.9)} ${f(by + H * 0.55)}Q${f(bx + L * 0.55)} ${f(by + H * 0.08)} ${f(bx - 4)} ${f(by + H * 0.12)}Z`;
      s += part(ctx, upper, { fill: `url(#${gid})`, line: lnB, sw: 1.8, inner: `<ellipse cx="${f(bx + L)}" cy="${f(by + H * 0.4)}" rx="${f(L * 0.16)}" ry="${f(H * 0.4)}" fill="#1e1a1e"/><path d="M${f(bx + 2)} ${f(by - H)}V${f(by + H)}" stroke="#1e1a1e" stroke-width="${f(r * 0.1)}"/>` });
      s += gloss(ctx, bx + L * 0.35, by - H * 0.55, L * 0.25, H * 0.13, 10, 0.6);
      tip = [bx + L * 0.95, by + H * 0.5];
      break;
    }
    case 'gull': {
      const L = r * 0.62, H = r * 0.24;
      s += mouthInside(L, H);
      s += lower(`M${f(bx - 2)} ${f(by + H * 0.1)}L${f(bx + L * 0.85)} ${f(by + H * 0.2)}Q${f(bx + L * 0.9)} ${f(by + H * 0.75)} ${f(bx + L * 0.7)} ${f(by + H * 0.7)}L${f(bx - 2)} ${f(by + H * 0.6)}Z`, open * 0.7);
      s += B(`M${f(bx - 3)} ${f(by - H * 0.8)}Q${f(bx + L * 0.6)} ${f(by - H * 0.8)} ${f(bx + L)} ${f(by + H * 0.3)}Q${f(bx + L * 0.9)} ${f(by + H * 0.5)} ${f(bx + L * 0.75)} ${f(by + H * 0.25)}L${f(bx - 3)} ${f(by + H * 0.2)}Z`);
      s += `<circle cx="${f(bx + L * 0.72)}" cy="${f(by + H * 0.55)}" r="${f(r * 0.06)}" fill="#e2443a"/>`;
      tip = [bx + L, by + H * 0.3];
      break;
    }
    case 'puffin': {
      const L = r * 0.6, H = r * 0.62;
      const d = `M${f(bx - 3)} ${f(by - H * 0.6)}Q${f(bx + L * 0.7)} ${f(by - H * 0.5)} ${f(bx + L)} ${f(by + H * 0.05)}Q${f(bx + L * 0.7)} ${f(by + H * 0.65)} ${f(bx - 3)} ${f(by + H * 0.6)}Z`;
      s += part(ctx, d, { fill: '#f07a2a', line: '#8a3a12', sw: 1.6, inner: `<path d="M${f(bx - 3)} ${f(by - H)}H${f(bx + L * 0.3)}V${f(by + H)}H${f(bx - 3)}Z" fill="#5a6a8a"/><path d="M${f(bx + L * 0.32)} ${f(by - H)}V${f(by + H)}" stroke="#f6d24a" stroke-width="2"/><path d="M${f(bx)} ${f(by + 1)}L${f(bx + L)} ${f(by + 2)}" stroke="#8a3a12" stroke-width="1.2"/>` });
      tip = [bx + L, by];
      break;
    }
    case 'pouch': {
      const L = r * 1.5, H = r * 0.2;
      s += part(ctx, smooth([[bx - 2, by + H * 0.4], [bx + L * 0.4, by + r * 0.55], [bx + L * 0.85, by + r * 0.35], [bx + L, by + H * 0.5], [bx + L * 0.5, by + H * 0.6]]), { fill: mix(c.beak, '#ffb070', 0.4), line: lnB, sw: 1.6 });
      s += B(`M${f(bx - 3)} ${f(by - H)}Q${f(bx + L * 0.5)} ${f(by - H * 1.2)} ${f(bx + L)} ${f(by + H * 0.2)}Q${f(bx + L * 0.5)} ${f(by + H * 0.7)} ${f(bx - 3)} ${f(by + H * 0.8)}Z`);
      tip = [bx + L, by];
      break;
    }
    default:
      return beak(ctx, 'cone', bx, by, r);
  }
  if (tip) { bbAdd(tip[0] + 3, tip[1]); bbAdd(tip[0] + 3, tip[1] - r * 0.3); }
  return { svg: s, tip };
}

function birdLeg(ctx, x, yTop, len, o = {}) {
  const c = ctx.c;
  const col = o.far ? darken(c.leg, 0.18) : c.leg;
  const line = darken(c.leg, 0.45);
  const w = Math.max(3.2, (o.w || 4.2));
  let s = '';
  if (len > 2) s += `<path d="M${f(x)} ${f(yTop)}L${f(x + (o.bend || 0))} ${f(-2)}" stroke="${line}" stroke-width="${f(w + 2.4)}" stroke-linecap="round"/><path d="M${f(x)} ${f(yTop)}L${f(x + (o.bend || 0))} ${f(-2)}" stroke="${col}" stroke-width="${f(w)}" stroke-linecap="round"/>`;
  const fx = x + (o.bend || 0);
  if (o.webbed) {
    s += `<path d="M${f(fx - 4)} ${f(-2)}L${f(fx + 14)} ${f(-4)}L${f(fx + 16)} ${f(1)}L${f(fx + 8)} ${f(-0.5)}L${f(fx + 6)} ${f(2)}L${f(fx - 2)} ${f(1.5)}Z" fill="${col}" stroke="${line}" stroke-width="1.6" stroke-linejoin="round"/>`;
  } else {
    s += `<path d="M${f(fx)} ${f(-2)}l12 1M${f(fx)} ${f(-2)}l8 3.5M${f(fx)} ${f(-2)}l-7 1.5" stroke="${line}" stroke-width="${f(w * 0.9 + 1.8)}" stroke-linecap="round" fill="none"/>`;
    s += `<path d="M${f(fx)} ${f(-2)}l12 1M${f(fx)} ${f(-2)}l8 3.5M${f(fx)} ${f(-2)}l-7 1.5" stroke="${col}" stroke-width="${f(w * 0.9)}" stroke-linecap="round" fill="none"/>`;
    if (o.talons) s += `<path d="M${f(fx + 12)} ${f(-1)}l2.5 2.5M${f(fx + 8)} ${f(1.5)}l2 2.5M${f(fx - 7)} ${f(-0.5)}l-2 2.5" stroke="#2a2420" stroke-width="1.6" stroke-linecap="round"/>`;
  }
  return s;
}

export function bird(ctx) {
  const variant = ctx.variant;
  const v = { ...(BV[variant] || BV.songbird) };
  const F = ctx.F, K = ctx.K, c = ctx.c;
  const pink = variant === 'wader' && isPinkish(c.body);
  if (variant === 'ratite' && F.has('beak-long')) Object.assign(v, { leg: 14, neck: 0, rx: 36, ry: 30, beak: 'long', r: 26, tail: 'none' }); // kiwi
  if (F.has('long-neck') && !v.neck) v.neck = 30;
  if (F.has('long-neck') && variant === 'waterfowl') v.neck = 44;
  if (F.has('long-legs')) v.leg *= 1.4;
  const s = K.body * ctx.sz.chunk;
  const rx = v.rx * s, ry = v.ry * s;
  const legLen = ctx.lie ? 0 : v.leg * K.leg;
  // body center: lowest point of the rotated egg sits at legLen
  const extentY = Math.abs(Math.sin(v.tilt)) * rx + Math.abs(Math.cos(v.tilt)) * ry;
  const cx = -6, cy = -(legLen + extentY * 0.92) - (variant === 'hummingbird' ? 40 : 0) - (v.perch && !ctx.lie ? 6 : 0);
  let out = '';
  const wingCol = mix(c.body, c.accent, variant === 'penguin' ? 0 : 0.35);
  const wingId = def(ctx, (id) => radial(id, lighten(wingCol, 0.25), wingCol, darken(wingCol, 0.25)));
  // ---------- perch
  if (v.perch && !ctx.lie) {
    out += `<path d="M-70 -9Q0 -13 70 -9L70 0Q0 2 -70 0Z" fill="#8a5a34" stroke="#4a2e18" stroke-width="2"/><path d="M40 -10q8 -12 20 -10q-6 8 -20 10Z" fill="#6fae4a" stroke="#3c6e2a" stroke-width="1.4"/>`;
    smooth([[-70, -12], [70, -12], [70, 0], [-70, 0]]);
  }
  // ---------- tail (behind body)
  const back = rot([-rx * 0.92, 0], v.tilt);
  const tx = cx + back[0], ty = cy + back[1];
  const tailKind = F.has('tail-fan') ? 'fan' : v.tail;
  out += birdTail(ctx, tailKind, tx, ty, s, v, wingCol);
  // ---------- legs
  if (legLen > 0) {
    const ly = cy + extentY * 0.6;
    const lx = cx + (variant === 'penguin' || variant === 'owl' ? 0 : rx * 0.05);
    const opt = { webbed: v.webbed || F.has('webbed-feet'), talons: v.talons, w: variant === 'ratite' ? 7 : variant === 'wader' ? 3.6 : 4.2 };
    out += birdLeg(ctx, lx + 8, ly, legLen, { ...opt, far: true });
    out += birdLeg(ctx, lx - 6, ly, legLen, opt);
  } else if (variant === 'penguin' || variant === 'owl' || ctx.lie) {
    // feet peeking (lying or very short legs)
    if (!(variant === 'hummingbird' && !ctx.lie)) {
      for (const dx of [-12, 10]) out += `<path d="M${f(cx + dx - 6)} -2q8 -6 16 0q-8 3 -16 0Z" fill="${c.leg}" stroke="${darken(c.leg, 0.45)}" stroke-width="1.5"/>`;
    }
  }
  if (v.pants && legLen > 0) {
    for (const dx of [8, -6]) out += part(ctx, smooth(fuzzPts(ellPts(cx + dx, cy + extentY * 0.62, 10 * s, 13 * s, 8), 1.6, 2)), { fill: 'be', line: c.bellyLine, sw: 1.6 });
  }
  // ---------- neck (long-necked birds)
  const front = rot([rx * 0.7, -ry * 0.55], v.tilt);
  let nx = cx + front[0], ny = cy + front[1];
  let r = v.r * K.head * ctx.sz.head;
  let hx, hy;
  let neckSvg = '';
  if (v.neck) {
    const nl = v.neck * (K.baby ? 0.6 : K.child ? 0.8 : 1);
    const end = [nx + nl * 0.28, ny - nl];
    const pts = bez([nx - 4, ny + 6], [nx + nl * 0.45, ny - nl * 0.2], [nx - nl * 0.2, ny - nl * 0.65], end, 10);
    const nw = (variant === 'ratite' ? 13 : variant === 'waterfowl' ? 18 : 11) * Math.max(0.85, s);
    const neckFill = variant === 'ratite' ? def(ctx, (id) => radial(id, lighten(c.belly, 0.2), c.belly, darken(c.belly, 0.2))) : null;
    neckSvg = part(ctx, tube(pts, [nw * 1.5, nw]), { fill: neckFill ? `url(#${neckFill})` : 'b', line: neckFill ? c.bellyLine : undefined, pat: !neckFill });
    hx = end[0] + r * 0.15; hy = end[1] - r * 0.3;
  } else {
    hx = nx + r * 0.25; hy = ny - r * 0.35;
    if (variant === 'owl' || variant === 'penguin') { hx = cx + 2; hy = cy - ry * 0.62; }
    if (variant === 'hummingbird') { hx = nx + r * 0.3; hy = ny - r * 0.2; }
    if (variant === 'parrot' || variant === 'toucan') { hx = nx + r * 0.1; hy = ny - r * 0.25; }
  }
  if (ctx.lie && variant !== 'owl' && variant !== 'penguin') { hy += r * 0.25; hx -= r * 0.1; }
  // ---------- body
  let pts = eggPts(cx, cy, rx, ry, v.tilt);
  if (v.fluffy || F.has('fluffy') || K.baby) pts = fuzzPts(pts, v.fluffy ? 4 : 2.2, v.fluffy ? 2 : 2);
  const bodyD = smooth(pts);
  const bc = rot([rx * 0.25, ry * 0.45], v.tilt);
  let bellyInner;
  if (variant === 'penguin') {
    bellyInner = `<path d="${noBB(() => smooth(ellPts(cx + rx * 0.22, cy + ry * 0.1, rx * 0.78, ry * 0.95, 14)))}" fill="url(#${ctx.u}be)"/>`;
  } else if (variant === 'owl') {
    bellyInner = `<ellipse cx="${f(cx)}" cy="${f(cy + ry * 0.25)}" rx="${f(rx * 0.68)}" ry="${f(ry * 0.72)}" fill="url(#${ctx.u}be)"/>` + owlChevrons(ctx, cx, cy + ry * 0.25, rx, ry);
  } else {
    bellyInner = `<ellipse cx="${f(cx + bc[0])}" cy="${f(cy + bc[1])}" rx="${f(rx * 0.72)}" ry="${f(ry * 0.62)}" fill="url(#${ctx.u}be)" transform="rotate(${f(v.tilt * 57.3)} ${f(cx + bc[0])} ${f(cy + bc[1])})"/>`;
  }
  out += neckSvg && variant !== 'waterfowl' ? '' : '';
  out += part(ctx, bodyD, { fill: 'b', pat: true, inner: bellyInner, shade: true });
  if (neckSvg) out += neckSvg;
  // ---------- wing
  out += birdWing(ctx, variant, cx, cy, rx, ry, v.tilt, wingId, wingCol);
  // ---------- head
  out += birdHead(ctx, v, variant, hx, hy, r, pink);
  // ---------- baby curl
  return { svg: out, anchors: { head: [hx, hy], headR: r, mouth: ctx._beakTip || [hx + r, hy], top: Math.min(hy - r * 1.1, ctx._headTop || 0), ground: 0 } };
}

function isPinkish(hex) {
  const [h, s, l] = hsl(hex);
  return (h > 0.88 || h < 0.04) && s > 0.35 && l > 0.55;
}

function owlChevrons(ctx, cx, cy, rx, ry) {
  let s = '';
  for (let j = 0; j < 3; j++) {
    for (let i = -1; i <= 1; i++) {
      const x = cx + i * rx * 0.32 + (j % 2) * rx * 0.16, y = cy - ry * 0.25 + j * ry * 0.3;
      s += `M${f(x - 4)} ${f(y)}l4 3.5l4 -3.5`;
    }
  }
  return `<path d="${s}" stroke="${ctx.c.accent}" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity=".7"/>`;
}

function birdWing(ctx, variant, cx, cy, rx, ry, tilt, wingId, wingCol) {
  const c = ctx.c;
  const line = darken(wingCol, 0.45);
  if (variant === 'penguin') {
    // flippers
    let s = '';
    for (const side of [-1, 1]) {
      const sx = cx + side * rx * 0.85, sy = cy - ry * 0.25;
      const pts = bez([sx, sy], [sx + side * 10, sy + 14], [sx + side * 16, sy + 30], [sx + side * 14, sy + 42], 6);
      const w = part(ctx, tube(pts, [13, 5]), { fill: 'b' });
      s += G(ctx, 'wag', [sx, sy], [side * 10, 1.2, 0], w);
    }
    return s;
  }
  if (variant === 'owl') {
    let s = '';
    for (const side of [-1, 1]) {
      const sx = cx + side * rx * 0.78, sy = cy - ry * 0.2;
      const d = smooth([[sx, sy - 6], [sx + side * 12, sy + 6], [sx + side * 12, sy + 34], [sx + side * 4, sy + 50], [sx - side * 6, sy + 30], [sx - side * 6, sy + 4]]);
      s += G(ctx, 'wag', [sx, sy], [side * 6, 0.8, 0], part(ctx, d, { fill: `url(#${wingId})`, line, inner: `<path d="M${f(sx + side * 6)} ${f(sy + 20)}l${f(side * 4)} 8M${f(sx)} ${f(sy + 26)}l${f(side * 3)} 10" stroke="${line}" stroke-width="1.4" opacity=".6"/>` }));
    }
    return s;
  }
  if (variant === 'hummingbird') {
    let s = '';
    for (const [side, ph] of [[-1, 0.5], [1, 0]]) {
      const sx = cx + rx * 0.05, sy = cy - ry * 0.5;
      const d = smooth([[sx - 4, sy + 4], [sx - 18 + side * 6, sy - 26], [sx - 30 + side * 10, sy - 48], [sx - 20 + side * 10, sy - 52], [sx + 2, sy - 20], [sx + 6, sy]]);
      s += G(ctx, 'flap', [sx, sy], [side * 30, 9, ph], `<path d="${d}" fill="${mix(wingCol, '#ffffff', 0.35)}" fill-opacity=".7" stroke="${line}" stroke-width="1.6"/>`);
    }
    return s;
  }
  // folded wing on the side: teardrop toward the back
  const p0 = rot([rx * 0.35, -ry * 0.35], tilt), p1 = rot([-rx * 1.0, ry * 0.05], tilt), p2 = rot([-rx * 0.2, ry * 0.55], tilt);
  const A = [cx + p0[0], cy + p0[1]], B = [cx + p1[0], cy + p1[1]], C = [cx + p2[0], cy + p2[1]];
  const mid = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
  const up = rot([0, -ry * 0.22], tilt);
  const d = smooth([A, [mid[0] + up[0], mid[1] + up[1]], B, [lerp(B[0], C[0], 0.5), lerp(B[1], C[1], 0.5) + 4], C, [lerp(C[0], A[0], 0.5), lerp(C[1], A[1], 0.5) + 3]]);
  let feathers = '';
  for (let i = 0; i < 3; i++) {
    const t = 0.25 + i * 0.2;
    const q = [lerp(B[0], C[0], t), lerp(B[1], C[1], t)];
    const q2 = [lerp(q[0], A[0], 0.45), lerp(q[1], A[1], 0.45)];
    feathers += `M${f(q[0])} ${f(q[1])}Q${f((q[0] + q2[0]) / 2)} ${f((q[1] + q2[1]) / 2 - 3)} ${f(q2[0])} ${f(q2[1])}`;
  }
  const tipCol = variant === 'seabird' ? '#2a2a30' : c.accent;
  const wing = part(ctx, d, {
    fill: `url(#${wingId})`, line,
    inner: `<path d="${feathers}" stroke="${line}" stroke-width="1.5" fill="none" opacity=".55" stroke-linecap="round"/><ellipse cx="${f(B[0] + 4)}" cy="${f(B[1] + 2)}" rx="12" ry="9" fill="${tipCol}" opacity="${variant === 'seabird' ? 0.9 : 0.35}"/>`,
  });
  return G(ctx, 'wag', A, [-6, 0.9, 0], wing);
}

function birdTail(ctx, kind, tx, ty, s, v, wingCol) {
  const c = ctx.c;
  const line = darken(wingCol, 0.45);
  const tailFill = def(ctx, (id) => radial(id, lighten(wingCol, 0.2), wingCol, darken(wingCol, 0.3)));
  let out = '';
  switch (kind) {
    case 'none':
      return '';
    case 'fan': {
      // peacock / turkey: big fan of feathers behind the body
      const R = 74 * s;
      const n = 11;
      const peacock = ctx.pattern === 'rings' || ctx.pattern === 'spots' || ctx.pattern === 'none';
      for (let i = 0; i < n; i++) {
        const a = -Math.PI * 0.95 + (i / (n - 1)) * Math.PI * 0.95;
        const ex = tx + 18 + Math.cos(a) * R, ey = ty + 6 + Math.sin(a) * R;
        const fd = tube([[tx + 10, ty + 6], [lerp(tx + 10, ex, 0.5), lerp(ty + 6, ey, 0.5)], [ex, ey]], [6 * s, 20 * s]);
        out += part(ctx, fd, { fill: `url(#${tailFill})`, line, sw: 1.4 });
        if (peacock) {
          out += `<ellipse cx="${f(ex)}" cy="${f(ey)}" rx="${f(7.5 * s)}" ry="${f(8.5 * s)}" fill="${c.accent}"/><ellipse cx="${f(ex)}" cy="${f(ey + 1)}" rx="${f(4.6 * s)}" ry="${f(5.4 * s)}" fill="#2a6ad0"/><ellipse cx="${f(ex)}" cy="${f(ey + 1.5)}" rx="${f(2.4 * s)}" ry="${f(3 * s)}" fill="#1a1a3a"/>`;
        } else {
          out += `<path d="M${f(lerp(tx + 10, ex, 0.75) - 5)} ${f(lerp(ty + 6, ey, 0.75))}h10" stroke="${c.accent}" stroke-width="3"/><path d="M${f(ex - 6)} ${f(ey)}h12" stroke="#f4f0e8" stroke-width="3" stroke-linecap="round"/>`;
        }
      }
      return G(ctx, 'wag', [tx + 10, ty + 6], [2, 0.5, 0], out);
    }
    case 'long': {
      for (const [dx, len, w] of [[-4, 70, 9], [4, 62, 8], [0, 78, 10]]) {
        const pts = bez([tx + 6, ty], [tx - 6 + dx, ty + len * 0.35 * s], [tx - 14 + dx, ty + len * 0.7 * s], [tx - 20 + dx * 2, ty + len * s], 6);
        out += part(ctx, tube(pts, [w * s, 3 * s]), { fill: `url(#${tailFill})`, line, sw: 1.5 });
      }
      break;
    }
    case 'up': {
      const d = smooth([[tx + 10, ty + 6], [tx - 8, ty - 2], [tx - 16, ty - 18], [tx - 6, ty - 14], [tx + 12, ty - 6]]);
      out += part(ctx, d, { fill: `url(#${tailFill})`, line });
      break;
    }
    case 'arch': {
      // rooster sickle feathers
      for (const [i, col] of [[0, c.accent], [1, wingCol], [2, c.accent]]) {
        const pts = bez([tx + 10, ty + 4], [tx - 10 - i * 4, ty - 40 + i * 8], [tx - 40 - i * 6, ty - 30 + i * 10], [tx - 38 - i * 6, ty + 10 + i * 6], 8);
        out += part(ctx, tube(pts, [11 * s, 4 * s]), { fill: col, line: darken(col, 0.45), sw: 1.4 });
      }
      break;
    }
    case 'fork': {
      for (const a of [-0.35, 0.25]) {
        const e = [tx - 22 * Math.cos(a) * s, ty + 20 * Math.sin(a + 0.9) * s];
        out += part(ctx, tube([[tx + 4, ty], [(tx + e[0]) / 2, (ty + e[1]) / 2], e], [8 * s, 3 * s]), { fill: `url(#${tailFill})`, line, sw: 1.4 });
      }
      break;
    }
    case 'fluff': {
      const d = smooth(fuzzPts(ellPts(tx - 6, ty - 8, 16 * s, 16 * s, 8), 3.5, 2));
      out += part(ctx, d, { fill: c.accent === c.body ? 'bd' : `url(#${tailFill})`, line });
      break;
    }
    case 'short': {
      const d = smooth([[tx + 8, ty - 7], [tx - 22 * s, ty - 4], [tx - 26 * s, ty + 6], [tx - 18 * s, ty + 10], [tx + 8, ty + 8]]);
      out += part(ctx, d, { fill: `url(#${tailFill})`, line });
      break;
    }
    case 'wedge':
    default: {
      const d = smooth([[tx + 10, ty - 6], [tx - 18 * s, ty - 20 * s], [tx - 30 * s, ty - 22 * s], [tx - 26 * s, ty - 10 * s], [tx + 8, ty + 8]]);
      out += part(ctx, d, { fill: `url(#${tailFill})`, line, inner: `<path d="M${f(tx - 4)} ${f(ty - 4)}L${f(tx - 26 * s)} ${f(ty - 17 * s)}" stroke="${line}" stroke-width="1.2" opacity=".5"/>` });
    }
  }
  return G(ctx, 'wag', [tx + 6, ty], [5, 1.3, 0], out);
}

function birdHead(ctx, v, variant, hx, hy, r, pink) {
  const F = ctx.F, c = ctx.c;
  let out = '';
  // crest behind head
  const crestOn = F.has('crest') || (variant === 'gamebird' && v.comb && false);
  if (crestOn && variant !== 'gamebird') {
    for (let i = 0; i < 4; i++) {
      const a = -0.9 + i * 0.32;
      const bx = hx - r * 0.1, by = hy - r * 0.75;
      const tip = [bx + Math.sin(a) * r * 1.05 - r * 0.25, by - Math.cos(a) * r * 1.0];
      out += part(ctx, tube([[bx, by + 4], [(bx + tip[0]) / 2 - 3, (by + tip[1]) / 2], tip], [r * 0.22, r * 0.05]), { fill: variant === 'penguin' ? '#f5d23a' : 'ac', line: c.accentLine, sw: 1.4 });
    }
    ctx._headTop = hy - r * 1.9;
  }
  if (F.has('ears-tufted') || (variant === 'owl' && F.has('ears-pointy'))) {
    for (const side of [-1, 1]) {
      const bx = hx + side * r * 0.62, by = hy - r * 0.62;
      out += part(ctx, smooth([[bx - side * r * 0.2, by + 4], [bx + side * r * 0.12, by - r * 0.55], [bx + side * r * 0.26, by - r * 0.6], [bx + side * r * 0.22, by + 2]]), { fill: 'b' });
    }
    ctx._headTop = hy - r * 1.3;
  }
  // head shape
  const headFill = variant === 'ratite' && v.neck ? 'be' : 'b';
  let hd;
  if (variant === 'owl') hd = smooth(ellPts(hx, hy, r * 1.08, r * 0.9, 14, (a) => 1 + 0.05 * Math.cos(2 * a)));
  else if (variant === 'penguin') hd = smooth(ellPts(hx, hy, r * 0.98, r * 0.95, 14));
  else hd = smooth(ellPts(hx, hy, r, r * 0.96, 14, (a) => 1 + 0.04 * Math.cos(a)));
  let inner = '';
  const turn = v.turn;
  const fx = hx + turn * r * 0.32;
  if (variant === 'owl') {
    for (const side of [-1, 1]) inner += `<circle cx="${f(fx + side * r * 0.42)}" cy="${f(hy + r * 0.05)}" r="${f(r * 0.5)}" fill="url(#${ctx.u}be)"/>`;
    inner += `<path d="M${f(fx)} ${f(hy - r * 0.55)}L${f(fx)} ${f(hy - r * 0.1)}" stroke="${c.bellyLine}" stroke-width="1.4" opacity=".5"/>`;
  } else if (variant === 'penguin') {
    inner += `<path d="${noBB(() => smooth([[fx - r * 0.85, hy + r * 0.05], [fx - r * 0.42, hy - r * 0.55], [fx, hy - r * 0.15], [fx + r * 0.42, hy - r * 0.55], [fx + r * 0.85, hy + r * 0.05], [fx + r * 0.6, hy + r * 0.9], [fx - r * 0.6, hy + r * 0.9]]))}" fill="url(#${ctx.u}be)"/>`;
  } else if (variant === 'toucan' || variant === 'parrot' || variant === 'raptor') {
    inner += `<ellipse cx="${f(fx + r * 0.25)}" cy="${f(hy + r * 0.65)}" rx="${f(r * 0.75)}" ry="${f(r * 0.55)}" fill="url(#${ctx.u}be)"/>`;
  } else if (variant === 'seabird' || variant === 'waterfowl' || variant === 'songbird' || variant === 'gamebird' || variant === 'hummingbird') {
    inner += `<ellipse cx="${f(fx + r * 0.3)}" cy="${f(hy + r * 0.85)}" rx="${f(r * 0.7)}" ry="${f(r * 0.5)}" fill="url(#${ctx.u}be)"/>`;
  }
  out += part(ctx, hd, { fill: headFill, line: headFill === 'be' ? c.bellyLine : undefined, pat: variant !== 'owl' && headFill === 'b', inner, shade: true });
  // eye patches
  if (variant === 'parrot' || variant === 'toucan') {
    const pc = variant === 'toucan' ? '#7ab8e8' : '#fbf6ee';
    out += `<ellipse cx="${f(fx + r * 0.33)}" cy="${f(hy - r * 0.02)}" rx="${f(r * 0.34)}" ry="${f(r * 0.32)}" fill="${pc}" stroke="${darken(pc, 0.3)}" stroke-width="1"/>`;
  }
  // beak
  let kind = v.beak;
  if (F.has('beak-hooked') && !['parrot', 'hookDown'].includes(kind)) kind = variant === 'owl' ? 'hookDown' : 'hook';
  if (F.has('beak-long') && !['needle', 'dagger'].includes(kind)) kind = variant === 'wader' || variant === 'seabird' ? 'dagger' : 'long';
  if (F.has('beak-flat')) kind = 'flat';
  if (F.has('beak-short')) kind = variant === 'owl' ? 'hookDown' : 'short';
  if (F.has('beak-big') && variant !== 'toucan') kind = variant === 'seabird' ? (luminance(c.body) < 0.15 ? 'puffin' : 'pouch') : variant === 'parrot' ? 'parrot' : 'toucan';
  if (pink) kind = 'bent';
  let bx, by;
  if (kind === 'hookDown') { bx = fx; by = hy + r * 0.12; } else if (variant === 'penguin') { bx = fx + r * 0.55; by = hy + r * 0.2; } else { bx = hx + r * (0.62 + turn * 0.3); by = hy + r * 0.18; }
  const bk = beak(ctx, kind, bx, by, r);
  ctx._beakTip = bk.tip;
  // face (no mouth)
  const eyeR = variant === 'owl' ? r * 0.33 : r * (variant === 'hummingbird' ? 0.25 : 0.24);
  const gap = variant === 'owl' ? r * 0.42 : r * 0.36;
  const fc = face(ctx, { x: hx, y: hy, r, turn, eyeR, gap, eyeY: variant === 'owl' ? r * 0.05 : -r * 0.08, noMouth: true, ring: variant === 'owl' ? c.accent : undefined });
  out += fc.svg;
  out += bk.svg;
  // comb & wattle (gamebird or features)
  if ((variant === 'gamebird' && !F.has('tail-fan')) || F.has('wattle')) {
    if (variant === 'gamebird' || F.has('crest')) {
      const cxp = hx + r * 0.05, cyp = hy - r * 0.85;
      out += part(ctx, smooth([[cxp - r * 0.45, cyp + r * 0.2], [cxp - r * 0.4, cyp - r * 0.25], [cxp - r * 0.2, cyp - r * 0.05], [cxp - r * 0.05, cyp - r * 0.45], [cxp + r * 0.12, cyp - r * 0.08], [cxp + r * 0.32, cyp - r * 0.36], [cxp + r * 0.45, cyp + r * 0.2]]), { fill: '#e8383a', line: '#8a1a1a', sw: 1.6 });
      ctx._headTop = cyp - r * 0.5;
    }
    out += part(ctx, smooth(ellPts(bx + r * 0.08, by + r * 0.42, r * 0.12, r * 0.22, 8)), { fill: '#e8383a', line: '#8a1a1a', sw: 1.4 });
  } else if (variant === 'gamebird' && F.has('tail-fan') && !F.has('crest')) {
    // peacock crown
    for (let i = -1; i <= 1; i++) {
      const x0 = hx + i * r * 0.18, y0 = hy - r * 0.9;
      out += `<path d="M${f(x0)} ${f(y0)}L${f(x0 + i * r * 0.15)} ${f(y0 - r * 0.45)}" stroke="${c.line}" stroke-width="1.4"/><circle cx="${f(x0 + i * r * 0.15)}" cy="${f(y0 - r * 0.5)}" r="${f(r * 0.08)}" fill="${c.body}" stroke="${c.line}"/>`;
    }
    ctx._headTop = hy - r * 1.5;
  }
  out += babyCurl(ctx, hx, hy - r * 0.92, r * 0.35);
  return out;
}
