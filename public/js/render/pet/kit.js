// BichoVerso renderer — art toolkit shared by every body-plan builder.
// Draw space for a pet: ground at y = 0, centered on x = 0, facing right (+x), roughly x∈[-100,100], y∈[-190,0].

import {
  f, esc, rng, lighten, darken, mix, desaturate, saturate, lineOf, luminance, hsl, fromHsl,
  smooth, smoothOpen, ell, ellPts, tube, noBB, clamp,
} from '../util.js';

export { f, esc, smooth, smoothOpen, ell, ellPts, tube, noBB, clamp, lighten, darken, mix };

/* ------------------------------------------------------------------ palette & gradients */

/** Build the derived palette from a (validated) base palette. */
export function makePalette(base, plan) {
  const { body, belly, accent, eye } = base;
  const bodyL = lighten(body, 0.3);
  const bodyD = darken(body, 0.24);
  const line = lineOf(body);
  // make sure the iris reads even when the given eye color is very dark
  const [eh, es, el] = hsl(eye);
  const iris = el < 0.28 ? fromHsl(eh, Math.max(es, 0.35), 0.36) : eye;
  const beakBase = base.beak || '#f2a93b';
  return {
    body, belly, accent, eye: iris, bodyL, bodyD, line,
    bellyL: lighten(belly, 0.3), bellyD: darken(belly, 0.16), bellyLine: lineOf(mix(belly, body, 0.4)),
    accentL: lighten(accent, 0.25), accentD: darken(accent, 0.25), accentLine: lineOf(accent),
    eyeLine: '#241a2b',
    pink: mix('#ff8fa6', body, 0.18),
    pinkD: '#e0607e',
    nose: luminance(body) > 0.5 ? darken(mix(body, '#3a2a2a', 0.75), 0.15) : '#2a1f24',
    beak: beakBase, beakD: darken(beakBase, 0.25), beakLine: lineOf(beakBase),
    leg: base.leg || '#e8a04a',
    white: '#fffaf2',
    ivory: '#f4ecd8',
    horn: base.horn || '#d9c7a0',
    plan,
  };
}

function radial(id, c0, c1, c2, { cx = 0.4, cy = 0.32, r = 0.75, fx = 0.32, fy = 0.24, mid = 0.55, o0 = 1, o2 = 1 } = {}) {
  return `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}" fx="${fx}" fy="${fy}">`
    + `<stop offset="0" stop-color="${c0}" stop-opacity="${o0}"/><stop offset="${mid}" stop-color="${c1}"/>`
    + `<stop offset="1" stop-color="${c2}" stop-opacity="${o2}"/></radialGradient>`;
}
function linear(id, stops, { x1 = 0, y1 = 0, x2 = 0, y2 = 1 } = {}) {
  return `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">`
    + stops.map(([o, c, op = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${op}"/>`).join('')
    + '</linearGradient>';
}
export { radial, linear };

/** Base gradient set every pet uses. */
export function baseDefs(ctx) {
  const { u, c } = ctx;
  return [
    radial(`${u}b`, c.bodyL, c.body, c.bodyD),
    radial(`${u}bd`, mix(c.body, c.bodyD, 0.3), darken(c.body, 0.14), darken(c.body, 0.36)),
    radial(`${u}be`, c.bellyL, c.belly, c.bellyD),
    radial(`${u}ac`, c.accentL, c.accent, c.accentD),
    radial(`${u}bk`, lighten(c.beak, 0.35), c.beak, c.beakD),
    radial(`${u}lg`, lighten(c.leg, 0.25), c.leg, darken(c.leg, 0.25)),
    radial(`${u}pk`, lighten(c.pink, 0.3), c.pink, c.pinkD),
    radial(`${u}hn`, lighten(c.horn, 0.45), c.horn, darken(c.horn, 0.3)),
    radial(`${u}iv`, '#ffffff', c.ivory, darken(c.ivory, 0.18)),
    radial(`${u}ns`, '#6b5a60', c.nose, '#120c10', { mid: 0.5 }),
    linear(`${u}ey`, [[0, darken(c.eye, 0.62)], [0.5, darken(c.eye, 0.1)], [1, lighten(c.eye, 0.45)]]),
    `<radialGradient id="${u}sh" cx=".38" cy=".3" r=".8" fx=".3" fy=".22"><stop offset="0" stop-color="#fff" stop-opacity=".32"/>`
      + '<stop offset=".42" stop-color="#fff" stop-opacity="0"/><stop offset=".72" stop-color="#000" stop-opacity="0"/>'
      + '<stop offset="1" stop-color="#000" stop-opacity=".26"/></radialGradient>',
    `<radialGradient id="${u}ck"><stop offset="0" stop-color="#ff6f91" stop-opacity=".62"/><stop offset="1" stop-color="#ff6f91" stop-opacity="0"/></radialGradient>`,
    linear(`${u}gl`, [[0, '#ffffff', 0.75], [1, '#ffffff', 0]]),
    radial(`${u}gs`, '#ffffff', mix(c.accent, '#ffffff', 0.55), mix(c.accent, '#cfe8ff', 0.4), { o0: 0.75, o2: 0.4, mid: 0.5 }),
  ];
}

/** Resolve a paint key: '#hex' | 'none' | gradient key. */
export function paint(ctx, k) {
  if (!k) return `url(#${ctx.u}b)`;
  if (k[0] === '#' || k === 'none' || k.startsWith('url(')) return k;
  return `url(#${ctx.u}${k})`;
}

/** Register a clip path in defs; returns its id. */
export function clip(ctx, d) {
  const id = `${ctx.u}c${ctx.n++}`;
  ctx.defs.push(`<clipPath id="${id}"><path d="${d}"/></clipPath>`);
  return id;
}

/** Register an arbitrary gradient (or other def) with a generated id; fn(id) -> markup. */
export function def(ctx, fn) {
  const id = `${ctx.u}d${ctx.n++}`;
  ctx.defs.push(fn(id));
  return id;
}

/**
 * Draw a body part: fill (gradient), optional pattern overlay, optional clipped inner content,
 * shading overlay and outline.
 */
export function part(ctx, d, o = {}) {
  const fill = paint(ctx, o.fill || 'b');
  const sw = f((o.sw != null ? o.sw : 2.2) * ctx.lw);
  const line = o.line || ctx.c.line;
  const pat = o.pat && ctx.patOn;
  const extra = o.attr || '';
  if (!pat && !o.inner && !o.shade) {
    return `<path d="${d}" fill="${fill}"${sw > 0 ? ` stroke="${line}" stroke-width="${sw}" stroke-linejoin="round"` : ''}${extra}/>`;
  }
  let s = `<g${extra}><path d="${d}" fill="${fill}"/>`;
  if (pat) s += `<path d="${d}" fill="url(#${ctx.u}pt)" opacity="${ctx.patOp}"/>`;
  if (o.inner) s += `<g clip-path="url(#${clip(ctx, d)})">${o.inner}</g>`;
  if (pat || o.shade) s += `<path d="${d}" fill="url(#${ctx.u}sh)"/>`;
  if (sw > 0) s += `<path d="${d}" fill="none" stroke="${line}" stroke-width="${sw}" stroke-linejoin="round"/>`;
  return s + '</g>';
}

/** Simple stroked path. */
export function stroke(ctx, d, color, w = 2, extra = '') {
  return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${f(w * ctx.lw)}" stroke-linecap="round" stroke-linejoin="round"${extra}/>`;
}

/**
 * Animated group. kind: wag | flap | flapx | flapy | twitch | blink | pulse | bob | sway | glow | flick
 * p = pivot [x, y]; k = [amplitude, frequency(Hz), phase].
 */
export function G(ctx, kind, p, k, inner) {
  if (!ctx.anim) return inner;
  return `<g data-a="${kind}" data-p="${f(p[0])},${f(p[1])}" data-k="${k.map((v) => f(v * 100) / 100).join(',')}">${inner}</g>`;
}

/* ------------------------------------------------------------------ eyes / face */

function lidPath(x, y, rx, ry, coverL, coverR) {
  const yl = y - ry + 2 * ry * coverL, yr = y - ry + 2 * ry * coverR;
  const xl = x - rx * Math.sqrt(Math.max(0, 1 - ((yl - y) / ry) ** 2));
  const xr = x + rx * Math.sqrt(Math.max(0, 1 - ((yr - y) / ry) ** 2));
  const large = (coverL + coverR) / 2 > 0.5 ? 1 : 0;
  const my = (yl + yr) / 2 + ry * 0.14;
  return {
    fill: `M${f(xl)} ${f(yl)}A${f(rx)} ${f(ry)} 0 ${large} 1 ${f(xr)} ${f(yr)}Q${f(x)} ${f(my)} ${f(xl)} ${f(yl)}Z`,
    edge: `M${f(xl - 0.6)} ${f(yl)}Q${f(x)} ${f(my)} ${f(xr + 0.6)} ${f(yr)}`,
  };
}

/**
 * One eye. side: -1 (viewer-left eye) or 1. o.state overrides ctx.face.eyes.
 * o.lid: eyelid color. o.ring: draw a light ring (for dark faces).
 */
export function eye(ctx, x, y, r, o = {}) {
  const st = o.state || ctx.face.eyes;
  const side = o.side || 1;
  const ln = ctx.c.eyeLine;
  const lw = Math.max(1.1, r * 0.17);
  const rx = r * 0.88, ry = r;
  const look = ctx.face.look || [0, 0];
  const closedW = f(Math.max(1.4, r * 0.24));
  switch (st) {
    case 'closed':
      return `<path d="M${f(x - rx)} ${f(y - ry * 0.05)}Q${f(x)} ${f(y + ry * 0.62)} ${f(x + rx)} ${f(y - ry * 0.05)}" fill="none" stroke="${ln}" stroke-width="${closedW}" stroke-linecap="round"/>`
        + (r > 5 ? `<path d="M${f(x + side * rx * 0.95)} ${f(y - ry * 0.05)}l${f(side * r * 0.28)} ${f(-r * 0.2)}" stroke="${ln}" stroke-width="${f(closedW * 0.7)}" stroke-linecap="round"/>` : '');
    case 'happy':
      return `<path d="M${f(x - rx)} ${f(y + ry * 0.3)}Q${f(x)} ${f(y - ry * 0.75)} ${f(x + rx)} ${f(y + ry * 0.3)}" fill="none" stroke="${ln}" stroke-width="${closedW}" stroke-linecap="round"/>`;
    case 'squeeze': {
      const s = -side;
      return `<path d="M${f(x - s * rx * 0.8)} ${f(y - ry * 0.55)}L${f(x + s * rx * 0.75)} ${f(y)}L${f(x - s * rx * 0.8)} ${f(y + ry * 0.55)}" fill="none" stroke="${ln}" stroke-width="${closedW}" stroke-linecap="round" stroke-linejoin="round"/>`;
    }
    case 'swirl': {
      let d = '';
      for (let i = 0; i <= 26; i++) {
        const a = i * 0.62 * side, rr = (i / 26) * r * 0.95;
        d += `${i ? 'L' : 'M'}${f(x + Math.cos(a) * rr)} ${f(y + Math.sin(a) * rr)}`;
      }
      return `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(rx)}" ry="${f(ry)}" fill="#fff" stroke="${ln}" stroke-width="${f(lw)}"/>`
        + `<path d="${d}" fill="none" stroke="#5a4a7a" stroke-width="${f(Math.max(1, r * 0.14))}" stroke-linecap="round"/>`;
    }
    case 'x':
      return `<path d="M${f(x - rx * 0.7)} ${f(y - ry * 0.6)}L${f(x + rx * 0.7)} ${f(y + ry * 0.6)}M${f(x + rx * 0.7)} ${f(y - ry * 0.6)}L${f(x - rx * 0.7)} ${f(y + ry * 0.6)}" stroke="${ln}" stroke-width="${closedW}" stroke-linecap="round"/>`;
    default: break;
  }
  // open-type eyes
  const worried = st === 'worried';
  const lx = look[0] * r * 0.22, ly = look[1] * r * 0.22;
  const pr = worried ? 0.36 : 0.52;
  let s = '';
  if (o.ring) s += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(rx + r * 0.22)}" ry="${f(ry + r * 0.22)}" fill="${o.ring}"/>`;
  s += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(rx)}" ry="${f(ry)}" fill="url(#${ctx.u}ey)" stroke="${ln}" stroke-width="${f(lw)}"/>`;
  if (o.slit) {
    s += `<ellipse cx="${f(x + lx)}" cy="${f(y + ly)}" rx="${f(rx * 0.2)}" ry="${f(ry * 0.78)}" fill="#160f1c"/>`;
  } else {
    s += `<ellipse cx="${f(x + lx)}" cy="${f(y + ly - r * 0.06)}" rx="${f(rx * pr)}" ry="${f(ry * (pr + 0.06))}" fill="#160f1c"/>`;
  }
  s += `<ellipse cx="${f(x - r * 0.3 + lx * 0.4)}" cy="${f(y - r * 0.36 + ly * 0.3)}" rx="${f(r * 0.32)}" ry="${f(r * 0.27)}" fill="#fff"/>`;
  s += `<circle cx="${f(x + r * 0.3 + lx * 0.3)}" cy="${f(y + r * 0.36)}" r="${f(r * 0.13)}" fill="#fff" opacity=".9"/>`;
  if (st === 'droopy' || st === 'half' || st === 'sad') {
    const lid = o.lid || ctx.c.body;
    const cov = st === 'half' ? 0.56 : 0.38;
    const tilt = st === 'sad' || st === 'droopy' ? 0.16 : 0;
    // outer side lower for sad eyes
    const cL = side < 0 ? cov + tilt : cov - tilt * 0.3;
    const cR = side < 0 ? cov - tilt * 0.3 : cov + tilt;
    const p = lidPath(x, y, rx + 0.4, ry + 0.4, cL, cR);
    s += `<path d="${p.fill}" fill="${lid}" stroke="${ln}" stroke-width="${f(lw)}" stroke-linejoin="round"/>`;
    s += `<path d="${p.edge}" fill="none" stroke="${ln}" stroke-width="${f(lw * 1.25)}" stroke-linecap="round"/>`;
  }
  return G(ctx, 'blink', [x, y], [1, 0, 0], s);
}

/** Brows above a pair of eyes. kind: sad | worried | angry | elder */
export function brows(ctx, eyesArr, kind) {
  if (!kind) return '';
  let s = '';
  const elder = kind === 'elder';
  for (const [x, y, r, side] of eyesArr) {
    const by = y - r * 1.45;
    let inner = 0, outer = 0; // vertical offsets
    if (kind === 'sad' || kind === 'worried') { inner = -r * 0.32; outer = r * 0.12; }
    if (kind === 'angry') { inner = r * 0.28; outer = -r * 0.18; }
    const xi = x - side * r * 0.75, xo = x + side * r * 0.85;
    const col = elder ? '#f4f1ea' : darken(ctx.c.line, 0.1);
    const w = elder ? r * 0.42 : r * 0.24;
    s += `<path d="M${f(xi)} ${f(by + inner)}Q${f(x)} ${f(by - r * 0.22 + (inner + outer) / 2)} ${f(xo)} ${f(by + outer)}" fill="none" stroke="${col}" stroke-width="${f(Math.max(1.2, w))}" stroke-linecap="round"${elder ? ` stroke-opacity=".95"` : ''}/>`;
    if (elder) s += `<path d="M${f(xi)} ${f(by + inner)}Q${f(x)} ${f(by - r * 0.22 + (inner + outer) / 2)} ${f(xo)} ${f(by + outer)}" fill="none" stroke="#b9b2a6" stroke-width="${f(Math.max(0.6, w * 0.25))}" stroke-linecap="round"/>`;
  }
  return s;
}

/** Tiny round glasses for elders. */
export function glasses(ctx, eyesArr) {
  if (eyesArr.length < 2) {
    const [x, y, r] = eyesArr[0];
    return `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r * 1.32)}" fill="#dff3ff" fill-opacity=".18" stroke="#6b4f2a" stroke-width="${f(Math.max(1, r * 0.16))}"/>`
      + `<path d="M${f(x - r * 1.3)} ${f(y - r * 0.2)}l${f(-r * 1.2)} ${f(-r * 0.25)}" stroke="#6b4f2a" stroke-width="${f(Math.max(1, r * 0.14))}" stroke-linecap="round"/>`;
  }
  const [a, b] = eyesArr;
  const w = f(Math.max(1, a[2] * 0.15));
  let s = '';
  for (const [x, y, r] of eyesArr.slice(0, 2)) {
    s += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r * 1.3)}" fill="#dff3ff" fill-opacity=".2" stroke="#6b4f2a" stroke-width="${w}"/>`;
    s += `<path d="M${f(x - r * 0.75)} ${f(y - r * 0.6)}a${f(r * 0.9)} ${f(r * 0.9)} 0 0 1 ${f(r * 0.6)} ${f(-r * 0.35)}" stroke="#fff" stroke-opacity=".7" stroke-width="${w}" fill="none" stroke-linecap="round"/>`;
  }
  const lx = a[0] < b[0] ? a : b, rx = a[0] < b[0] ? b : a;
  s += `<path d="M${f(lx[0] + lx[2] * 1.3)} ${f(lx[1])}Q${f((lx[0] + rx[0]) / 2)} ${f(lx[1] - lx[2] * 0.5)} ${f(rx[0] - rx[2] * 1.3)} ${f(rx[1])}" fill="none" stroke="#6b4f2a" stroke-width="${w}"/>`;
  return s;
}

/** Blush cheeks. */
export function cheeks(ctx, pts, r) {
  const a = ctx.face.blush;
  if (!a) return '';
  return pts.map(([x, y]) => `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(r)}" ry="${f(r * 0.62)}" fill="url(#${ctx.u}ck)" opacity="${a}"/>`).join('');
}

/**
 * Mouth at (x, y), width w. kind from ctx.face.mouth unless o.kind.
 * style: 'cat' adds the ω nose-mouth junction; o.teeth: buck teeth (rodents).
 */
export function mouth(ctx, x, y, w, o = {}) {
  const k = o.kind || ctx.face.mouth;
  const ln = o.line || ctx.c.eyeLine;
  const lw = f(Math.max(1.1, w * 0.11) * (o.lw || 1));
  const cat = o.cat;
  const S = (d) => `<path d="${d}" fill="none" stroke="${ln}" stroke-width="${lw}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const hw = w / 2;
  let s = '';
  const catTop = () => S(`M${f(x - hw)} ${f(y - w * 0.05)}Q${f(x - hw * 0.5)} ${f(y + w * 0.32)} ${f(x)} ${f(y)}Q${f(x + hw * 0.5)} ${f(y + w * 0.32)} ${f(x + hw)} ${f(y - w * 0.05)}`)
    + S(`M${f(x)} ${f(y - w * 0.3)}L${f(x)} ${f(y)}`);
  const openD = (depth, wid = 1) => `M${f(x - hw * wid)} ${f(y)}Q${f(x)} ${f(y + w * depth * 1.25)} ${f(x + hw * wid)} ${f(y)}Q${f(x)} ${f(y + w * 0.08)} ${f(x - hw * wid)} ${f(y)}Z`;
  const tongue = (dy, s2 = 1) => `<path d="M${f(x - hw * 0.42 * s2)} ${f(y + dy)}Q${f(x)} ${f(y + dy - w * 0.22)} ${f(x + hw * 0.42 * s2)} ${f(y + dy)}Q${f(x + hw * 0.4 * s2)} ${f(y + dy + w * 0.3 * s2)} ${f(x)} ${f(y + dy + w * 0.3 * s2)}Q${f(x - hw * 0.4 * s2)} ${f(y + dy + w * 0.3 * s2)} ${f(x - hw * 0.42 * s2)} ${f(y + dy)}Z" fill="#ff8a9e"/>`;
  switch (k) {
    case 'open': {
      if (cat) {
        s += `<path d="M${f(x - hw * 0.62)} ${f(y + w * 0.12)}Q${f(x)} ${f(y + w * 0.95)} ${f(x + hw * 0.62)} ${f(y + w * 0.12)}Z" fill="#8a2f45" stroke="${ln}" stroke-width="${lw}" stroke-linejoin="round"/>`;
        s += tongue(w * 0.42, 0.75);
        s += catTop();
      } else {
        s += `<path d="${openD(0.6)}" fill="#8a2f45" stroke="${ln}" stroke-width="${lw}" stroke-linejoin="round"/>`;
        s += tongue(w * 0.38);
      }
      break;
    }
    case 'smile':
      s += cat ? catTop() : S(`M${f(x - hw)} ${f(y)}Q${f(x)} ${f(y + w * 0.55)} ${f(x + hw)} ${f(y)}`);
      break;
    case 'o':
      if (cat) s += S(`M${f(x)} ${f(y - w * 0.3)}L${f(x)} ${f(y)}`);
      s += `<ellipse cx="${f(x)}" cy="${f(y + w * 0.22)}" rx="${f(w * 0.22)}" ry="${f(w * 0.27)}" fill="#8a2f45" stroke="${ln}" stroke-width="${lw}"/>`;
      break;
    case 'yawn':
      if (cat) s += S(`M${f(x)} ${f(y - w * 0.3)}L${f(x)} ${f(y - w * 0.05)}`);
      s += `<ellipse cx="${f(x)}" cy="${f(y + w * 0.32)}" rx="${f(w * 0.3)}" ry="${f(w * 0.42)}" fill="#8a2f45" stroke="${ln}" stroke-width="${lw}"/>`;
      s += `<ellipse cx="${f(x)}" cy="${f(y + w * 0.52)}" rx="${f(w * 0.18)}" ry="${f(w * 0.14)}" fill="#ff8a9e"/>`;
      break;
    case 'tongue':
      s += cat ? catTop() : S(`M${f(x - hw)} ${f(y)}Q${f(x)} ${f(y + w * 0.45)} ${f(x + hw)} ${f(y)}`);
      s += `<path d="M${f(x - hw * 0.32)} ${f(y + w * 0.1)}L${f(x - hw * 0.3)} ${f(y + w * 0.5)}Q${f(x)} ${f(y + w * 0.82)} ${f(x + hw * 0.3)} ${f(y + w * 0.5)}L${f(x + hw * 0.32)} ${f(y + w * 0.1)}Z" fill="#ff7f98" stroke="${ln}" stroke-width="${f(lw * 0.8)}" stroke-linejoin="round"/>`;
      s += S(`M${f(x)} ${f(y + w * 0.2)}L${f(x)} ${f(y + w * 0.45)}`).replace(ln, '#d9536f');
      break;
    case 'flat':
      if (cat) s += S(`M${f(x)} ${f(y - w * 0.3)}L${f(x)} ${f(y)}`);
      s += S(`M${f(x - hw * 0.6)} ${f(y + w * 0.08)}L${f(x + hw * 0.6)} ${f(y + w * 0.08)}`);
      break;
    case 'frown':
      if (cat) s += S(`M${f(x)} ${f(y - w * 0.3)}L${f(x)} ${f(y)}`);
      s += S(`M${f(x - hw * 0.7)} ${f(y + w * 0.28)}Q${f(x)} ${f(y - w * 0.12)} ${f(x + hw * 0.7)} ${f(y + w * 0.28)}`);
      break;
    case 'wavy': {
      if (cat) s += S(`M${f(x)} ${f(y - w * 0.3)}L${f(x)} ${f(y)}`);
      let d = `M${f(x - hw * 0.8)} ${f(y + w * 0.15)}`;
      for (let i = 1; i <= 4; i++) d += `Q${f(x - hw * 0.8 + (i - 0.5) * hw * 0.4)} ${f(y + w * (i % 2 ? -0.02 : 0.32))} ${f(x - hw * 0.8 + i * hw * 0.4)} ${f(y + w * 0.15)}`;
      s += S(d);
      break;
    }
    case 'none':
    default:
      break;
  }
  if (o.teeth && k !== 'yawn' && k !== 'o') {
    const ty = y + (k === 'open' ? w * 0.06 : w * 0.12);
    s += `<path d="M${f(x - w * 0.2)} ${f(ty)}h${f(w * 0.4)}v${f(w * 0.3)}q0 ${f(w * 0.06)} ${f(-w * 0.06)} ${f(w * 0.06)}h${f(-w * 0.28)}q${f(-w * 0.06)} 0 ${f(-w * 0.06)} ${f(-w * 0.06)}Z" fill="#fff" stroke="${ln}" stroke-width="${f(lw * 0.7)}"/><path d="M${f(x)} ${f(ty)}v${f(w * 0.34)}" stroke="${ln}" stroke-width="${f(lw * 0.5)}"/>`;
  }
  if (ctx.face.drool && (k === 'o' || k === 'open' || k === 'tongue')) {
    s += `<path d="M${f(x + hw * 0.55)} ${f(y + w * 0.2)}q${f(-w * 0.08)} ${f(w * 0.3)} 0 ${f(w * 0.36)}q${f(w * 0.08)} ${f(-w * 0.06)} 0 ${f(-w * 0.36)}Z" fill="#9fdcff" stroke="#5aa8d8" stroke-width="${f(lw * 0.5)}"/>`;
  }
  return s;
}

/**
 * Standard frontal/3-4 face: two eyes, brows, glasses, cheeks, mouth.
 * o: { x, y, r (head radius), turn, eyeR, gap, eyeY, mouthY, mouthW, cat, teeth, lid, noMouth, ring }
 * Returns { svg, eyes:[[x,y,r,side]], mouth:[x,y] }
 */
export function face(ctx, o) {
  const r = o.r;
  const turn = o.turn != null ? o.turn : 0.2;
  const fx = o.x + turn * r * 0.32;
  const eR = (o.eyeR || r * 0.24) * ctx.K.eye;
  const gap = (o.gap || r * 0.4) * (ctx.K.baby ? 0.95 : 1);
  const ey = o.y + (o.eyeY != null ? o.eyeY : r * 0.02);
  const eyesArr = [
    [fx - gap * (1 - turn * 0.18), ey, eR * (1 - turn * 0.12), -1],
    [fx + gap * (1 + turn * 0.08), ey, eR, 1],
  ];
  let s = '';
  const my = o.y + (o.mouthY != null ? o.mouthY : r * 0.5);
  const mx = fx + (o.mouthDx || 0);
  s += cheeks(ctx, [[eyesArr[0][0] - eR * 0.25, ey + eR * 1.35], [eyesArr[1][0] + eR * 0.25, ey + eR * 1.35]], eR * 0.95);
  for (const [x, y, er, side] of eyesArr) s += eye(ctx, x, y, er, { side, lid: o.lid, ring: o.ring, slit: o.slit });
  s += brows(ctx, eyesArr, ctx.face.brows || (ctx.K.elder ? 'elder' : null));
  if (ctx.K.elder && o.glasses !== false && ctx.face.eyes !== 'closed') s += glasses(ctx, eyesArr);
  if (!o.noMouth) s += mouth(ctx, mx, my, o.mouthW || r * 0.36, { cat: o.cat, teeth: o.teeth, line: o.mouthLine });
  return { svg: s, eyes: eyesArr, mouth: [mx, my] };
}

/** Side-profile face (fish, cetaceans): one eye + mouth near the snout tip. */
export function profileFace(ctx, o) {
  const eR = o.eyeR * ctx.K.eye;
  let s = '';
  s += cheeks(ctx, [[o.x + eR * 0.4, o.y + eR * 1.5]], eR * 0.9);
  s += eye(ctx, o.x, o.y, eR, { side: 1, lid: o.lid, ring: o.ring });
  s += brows(ctx, [[o.x, o.y, eR, 1]], ctx.face.brows || (ctx.K.elder ? 'elder' : null));
  if (ctx.K.elder && ctx.face.eyes !== 'closed') s += glasses(ctx, [[o.x, o.y, eR, 1]]);
  if (o.mouth) {
    const [mx, my, w] = o.mouth;
    const k = ctx.face.mouth;
    const ln = ctx.c.eyeLine;
    const lw = f(Math.max(1.2, w * 0.13));
    if (k === 'open' || k === 'o' || k === 'yawn' || k === 'tongue') {
      const dep = k === 'yawn' ? 0.55 : k === 'o' ? 0.3 : 0.4;
      s += `<path d="M${f(mx - w)} ${f(my - w * 0.05)}Q${f(mx - w * 0.3)} ${f(my + w * dep * 1.6)} ${f(mx + w * 0.05)} ${f(my + w * 0.05)}Z" fill="#8a2f45" stroke="${ln}" stroke-width="${lw}" stroke-linejoin="round"/>`;
      if (ctx.face.drool) s += `<path d="M${f(mx - w * 0.5)} ${f(my + w * 0.5)}q${f(-w * 0.15)} ${f(w * 0.4)} 0 ${f(w * 0.45)}q${f(w * 0.15)} ${f(-w * 0.05)} 0 ${f(-w * 0.45)}Z" fill="#9fdcff"/>`;
    } else if (k === 'frown' || k === 'wavy') {
      s += `<path d="M${f(mx - w)} ${f(my + w * 0.3)}Q${f(mx - w * 0.5)} ${f(my - w * 0.15)} ${f(mx)} ${f(my + w * 0.15)}" fill="none" stroke="${ln}" stroke-width="${lw}" stroke-linecap="round"/>`;
    } else if (k === 'flat') {
      s += `<path d="M${f(mx - w)} ${f(my + w * 0.15)}L${f(mx)} ${f(my + w * 0.1)}" fill="none" stroke="${ln}" stroke-width="${lw}" stroke-linecap="round"/>`;
    } else if (k !== 'none') {
      s += `<path d="M${f(mx - w)} ${f(my - w * 0.1)}Q${f(mx - w * 0.45)} ${f(my + w * 0.55)} ${f(mx + w * 0.05)} ${f(my)}" fill="none" stroke="${ln}" stroke-width="${lw}" stroke-linecap="round"/>`;
    }
  }
  return s;
}

/* ------------------------------------------------------------------ patterns */

function blobPts(cx, cy, r, R, n = 7, squash = 1) {
  return ellPts(cx, cy, r, r * squash, n, () => 0.72 + R() * 0.5, R() * 6);
}

/** Pattern definition (<pattern> or gradient) for ctx.pattern, drawn in accent. */
export function patternDef(ctx) {
  const { u, c } = ctx;
  const R = rng(ctx.seed + ':pat');
  const id = `${u}pt`;
  const A = c.accent;
  const rotA = ctx.patRot || 0;
  const sc = ctx.patScale || 1;
  const tr = `patternTransform="rotate(${rotA}) scale(${sc})"`;
  const P = (w, h, inner) => `<pattern id="${id}" patternUnits="userSpaceOnUse" width="${w}" height="${h}" ${tr}>${inner}</pattern>`;
  const blobs = (w, h, nx, ny, r0, r1, squash = 1, fill = A) => {
    let s = '';
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < ny; j++) {
        const cx = ((i + 0.5 + (j % 2) * 0.5) / nx) * w + (R() - 0.5) * (w / nx) * 0.35;
        const cy = ((j + 0.5) / ny) * h + (R() - 0.5) * (h / ny) * 0.35;
        const r = r0 + R() * (r1 - r0);
        // wrap duplicates so blobs crossing tile edges stay continuous
        for (const dx of [-w, 0, w]) {
          for (const dy of [-h, 0, h]) {
            const x = cx + dx, y = cy + dy;
            if (x + r * 1.3 < 0 || x - r * 1.3 > w || y + r * 1.3 < 0 || y - r * 1.3 > h) continue;
            s += `<path d="${noBB(() => smooth(blobPts(x, y, r, rng(i * 31 + j * 7 + ctx.seedN), 7, squash)))}" fill="${fill}"/>`;
          }
        }
      }
    }
    return s;
  };
  switch (ctx.pattern) {
    case 'spots':
      return P(46, 40, blobs(46, 40, 2, 2, 3.6, 5.6));
    case 'speckles':
      return P(24, 22, blobs(24, 22, 3, 2, 1.1, 1.9));
    case 'patches':
      return P(64, 58, blobs(64, 58, 2, 2, 10, 14, 0.9));
    case 'rosettes': {
      let s = '';
      const w = 52, h = 46;
      const centers = [[13, 12], [39, 12], [26, 35], [0, 35], [52, 35]];
      const dark = darken(mix(c.body, A, 0.25), 0.12);
      centers.forEach(([x, y], k) => {
        const rr = 6.4 + R() * 1.4;
        s += `<circle cx="${x}" cy="${y}" r="${f(rr * 0.75)}" fill="${dark}" opacity=".55"/>`;
        const n = 5;
        for (let i = 0; i < n; i++) {
          if (R() < 0.12) continue;
          const a = (i / n) * Math.PI * 2 + k;
          const bx = x + Math.cos(a) * rr, by = y + Math.sin(a) * rr;
          s += `<path d="${noBB(() => smooth(blobPts(bx, by, 2.4 + R() * 0.8, R, 6, 0.8)))}" fill="${A}"/>`;
        }
      });
      return P(w, h, s);
    }
    case 'stripes': {
      const w = 22, h = 90;
      let s = '';
      for (const ox of [0, w]) {
        const pts = [];
        for (let i = 0; i <= 6; i++) pts.push([ox + Math.sin(i * 1.1 + 0.5) * 2.2, -6 + i * 13]);
        s += `<path d="${noBB(() => tube(pts, (t) => 7.5 * Math.sin(Math.PI * clamp(t * 1.02, 0, 1)) + 1.2))}" fill="${A}"/>`;
      }
      const pts2 = [];
      for (let i = 0; i <= 4; i++) pts2.push([11 + Math.sin(i * 1.4) * 1.8, 50 + i * 12]);
      s += `<path d="${noBB(() => tube(pts2, (t) => 5 * Math.sin(Math.PI * t) + 0.8))}" fill="${A}"/>`;
      const pts3 = [];
      for (let i = 0; i <= 3; i++) pts3.push([11 + Math.sin(i * 1.4) * 1.5, -4 + i * 10]);
      s += `<path d="${noBB(() => tube(pts3, (t) => 4 * Math.sin(Math.PI * t) + 0.6))}" fill="${A}"/>`;
      return P(w, h, s);
    }
    case 'bands':
      return P(34, 34, `<path d="M0 0h12q2 17 0 34h-12z" fill="${A}"/><path d="M34 0v34q-2-17 0-34z" fill="${A}"/>`);
    case 'rings':
      return P(20, 20, `<rect x="0" y="0" width="7" height="20" rx="1" fill="${A}"/>`);
    case 'scales': {
      const w = 11, h = 9;
      const sc2 = `<g fill="none" stroke="${A}" stroke-width="1.3" stroke-opacity=".75">`
        + `<path d="M0 9Q2.75 3.5 5.5 9Q8.25 3.5 11 9"/><path d="M-5.5 4.5Q-2.75 -1 0 4.5Q2.75 -1 5.5 4.5Q8.25 -1 11 4.5Q13.75 -1 16.5 4.5"/></g>`;
      return P(w, h, sc2);
    }
    case 'gradient':
      return `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${A}" stop-opacity=".95"/><stop offset=".55" stop-color="${A}" stop-opacity=".35"/><stop offset="1" stop-color="${A}" stop-opacity="0"/></linearGradient>`;
    default:
      return '';
  }
}

/* ------------------------------------------------------------------ small shared decorations */

/** Floating crest / tuft of feathers or hair. */
export function tuft(ctx, x, y, s, n = 3, fill = 'b', ang = 0) {
  let out = '';
  for (let i = 0; i < n; i++) {
    const a = ang + (i - (n - 1) / 2) * 0.42;
    const tip = [x + Math.sin(a) * s, y - Math.cos(a) * s];
    const ctrl = [x + Math.sin(a + 0.5) * s * 0.6, y - Math.cos(a + 0.5) * s * 0.6];
    out += `<path d="M${f(x - s * 0.18)} ${f(y)}Q${f(ctrl[0])} ${f(ctrl[1])} ${f(tip[0])} ${f(tip[1])}Q${f(x + s * 0.05)} ${f(y - s * 0.4)} ${f(x + s * 0.18)} ${f(y)}Z" fill="${paint(ctx, fill)}" stroke="${ctx.c.line}" stroke-width="${f(1.6 * ctx.lw)}" stroke-linejoin="round"/>`;
  }
  return out;
}

/** Whiskers from a muzzle point. */
export function whiskers(ctx, x, y, w, color) {
  const col = color || (ctx.K.elder ? '#ffffff' : mix(ctx.c.line, '#ffffff', 0.35));
  let s = '';
  for (const side of [-1, 1]) {
    for (let i = -1; i <= 1; i++) {
      const x0 = x + side * w * 0.35, y0 = y + i * w * 0.12;
      s += `<path d="M${f(x0)} ${f(y0)}Q${f(x0 + side * w * 0.5)} ${f(y0 + i * w * 0.1 - w * 0.05)} ${f(x0 + side * w * 1.05)} ${f(y0 + i * w * 0.24)}" fill="none" stroke="${col}" stroke-width="${f(0.9 * ctx.lw)}" stroke-linecap="round" opacity=".85"/>`;
    }
  }
  return s;
}

/** Glossy highlight streak (top-left of a shape). */
export function gloss(ctx, cx, cy, rx, ry, rotDeg = -25, op = 0.55) {
  return `<ellipse cx="${f(cx)}" cy="${f(cy)}" rx="${f(rx)}" ry="${f(ry)}" fill="url(#${ctx.u}gl)" opacity="${op}" transform="rotate(${rotDeg} ${f(cx)} ${f(cy)})"/>`;
}

/** Baby hair curl on top of a head. */
export function babyCurl(ctx, x, y, s) {
  if (!ctx.K.baby) return '';
  return `<path d="M${f(x - s * 0.2)} ${f(y + s * 0.15)}C${f(x - s * 0.3)} ${f(y - s * 0.9)} ${f(x + s * 0.9)} ${f(y - s * 0.8)} ${f(x + s * 0.45)} ${f(y - s * 0.2)}C${f(x + s * 0.25)} ${f(y + s * 0.05)} ${f(x + s * 0.05)} ${f(y - s * 0.25)} ${f(x + s * 0.25)} ${f(y - s * 0.4)}" fill="none" stroke="${ctx.c.line}" stroke-width="${f(1.8 * ctx.lw)}" stroke-linecap="round"/>`;
}

export { rng, desaturate, saturate, luminance, lineOf };
