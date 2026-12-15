// Mammal parts: heads (many snout types), ears, tails, legs, horns, antlers, manes, tusks.
import {
  f, smooth, smoothOpen, ell, ellPts, tube, noBB, part, stroke, G, face, whiskers, mouth, paint,
  clip, mix, darken, lighten, babyCurl, gloss, def, radial,
} from './kit.js';
import { bez, qbez, rot, lerp, clamp } from '../util.js';

/* ------------------------------------------------------------------ generic helpers */

/** Subdivide a closed polygon and push alternate points outward → fluffy/scalloped outline. */
export function fuzzPts(pts, amp, k = 2, cx = null, cy = null) {
  const n = pts.length;
  if (cx == null) { cx = 0; cy = 0; for (const p of pts) { cx += p[0] / n; cy += p[1] / n; } }
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    for (let j = 0; j < k; j++) {
      const t = j / k;
      const x = lerp(a[0], b[0], t), y = lerp(a[1], b[1], t);
      const dx = x - cx, dy = y - cy, L = Math.hypot(dx, dy) || 1;
      const m = (out.length % 2 ? -0.35 : 1) * amp;
      out.push([x + (dx / L) * m, y + (dy / L) * m]);
    }
  }
  return out;
}

/** Rings/bands across a tube centerline, clipped to the tube outline d. */
export function ringsAlong(ctx, d, pts, widthFn, count, color, frac = 0.45, t0 = 0.08, t1 = 0.98) {
  const n = pts.length;
  const at = (t) => {
    const x = t * (n - 1), i = Math.min(n - 2, Math.floor(x)), u = x - i;
    const p = [lerp(pts[i][0], pts[i + 1][0], u), lerp(pts[i][1], pts[i + 1][1], u)];
    const dx = pts[i + 1][0] - pts[i][0], dy = pts[i + 1][1] - pts[i][1], L = Math.hypot(dx, dy) || 1;
    return [p, [dx / L, dy / L]];
  };
  let s = '';
  for (let k = 0; k < count; k++) {
    const ta = lerp(t0, t1, k / count), tb = ta + ((t1 - t0) / count) * frac;
    const [pa, da] = at(ta), [pb, db] = at(Math.min(1, tb));
    const wa = widthFn(ta) * 0.8 + 3, wb = widthFn(Math.min(1, tb)) * 0.8 + 3;
    const q = [
      [pa[0] - da[1] * wa, pa[1] + da[0] * wa], [pb[0] - db[1] * wb, pb[1] + db[0] * wb],
      [pb[0] + db[1] * wb, pb[1] - db[0] * wb], [pa[0] + da[1] * wa, pa[1] - da[0] * wa],
    ];
    s += `<path d="M${q.map((p) => `${f(p[0])} ${f(p[1])}`).join('L')}Z" fill="${color}"/>`;
  }
  return `<g clip-path="url(#${clip(ctx, d)})">${s}</g>`;
}

/** Tube part with optional rings, drawn as a body part. */
export function tubePart(ctx, pts, w, o = {}) {
  const wf = typeof w === 'function' ? w : (t) => lerp(w[0], w[1], t);
  const d = tube(pts, wf, o);
  let inner = o.inner || '';
  if (o.rings) inner += ringsAlong(ctx, d, pts, wf, o.rings, o.ringColor || ctx.c.accent, o.ringFrac || 0.45);
  return { d, svg: part(ctx, d, { fill: o.fill || 'b', pat: o.pat, inner: inner || undefined, shade: !!inner, sw: o.sw, line: o.line }) };
}

/* ------------------------------------------------------------------ ears */

/**
 * Ear at base (x,y), size s, rotated by ang (radians, 0 = up), side ±1. kind: pointy|round|long|side|floppy|tufted|tiny|big
 */
export function ear(ctx, kind, x, y, s, ang, side, o = {}) {
  const w = s * (o.wk || 0.55), h = s;
  let d, inner = '', extra = '';
  const T = (pts) => pts.map(([px, py]) => rot([px * side, py], ang * side, [0, 0])).map(([px, py]) => [px + x, py + y]);
  const P = (pts) => smooth(T(pts));
  const innerFill = o.innerFill || 'pk';
  switch (kind) {
    case 'round': {
      d = smooth(T(ellPts(0, -h * 0.45, w * 1.05, h * 0.55, 12)));
      inner = smooth(T(ellPts(0, -h * 0.42, w * 0.62, h * 0.33, 10)));
      break;
    }
    case 'long': {
      d = P([[-w * 0.6, 0], [-w * 0.85, -h * 0.5], [-w * 0.5, -h * 0.95], [0, -h * 1.08], [w * 0.5, -h * 0.95], [w * 0.85, -h * 0.5], [w * 0.6, 0]]);
      inner = P([[-w * 0.28, -h * 0.1], [-w * 0.5, -h * 0.5], [-w * 0.3, -h * 0.88], [0, -h * 0.96], [w * 0.3, -h * 0.88], [w * 0.5, -h * 0.5], [w * 0.28, -h * 0.1]]);
      break;
    }
    case 'side': {
      d = P([[-w * 0.55, 0], [-w * 0.75, -h * 0.45], [-w * 0.2, -h * 0.95], [w * 0.25, -h * 0.9], [w * 0.7, -h * 0.4], [w * 0.5, 0]]);
      inner = P([[-w * 0.25, -h * 0.12], [-w * 0.42, -h * 0.45], [-w * 0.1, -h * 0.78], [w * 0.18, -h * 0.74], [w * 0.4, -h * 0.4], [w * 0.22, -h * 0.1]]);
      break;
    }
    case 'floppy': {
      d = P([[-w * 0.45, 0], [-w * 0.75, -h * 0.35], [-w * 0.55, -h * 0.85], [0, -h * 1.02], [w * 0.55, -h * 0.85], [w * 0.7, -h * 0.35], [w * 0.4, 0]]);
      inner = '';
      break;
    }
    case 'tiny': {
      d = smooth(T(ellPts(0, -h * 0.3, w * 0.7, h * 0.38, 10)));
      inner = smooth(T(ellPts(0, -h * 0.28, w * 0.38, h * 0.2, 8)));
      break;
    }
    case 'pointy':
    case 'tufted':
    default: {
      const tp = T([[-w, 0], [-w * 0.55, -h * 0.62], [0, -h], [w * 0.55, -h * 0.6], [w, 0]]);
      d = `M${f(tp[0][0])} ${f(tp[0][1])}Q${f(tp[1][0])} ${f(tp[1][1])} ${f(tp[2][0])} ${f(tp[2][1])}Q${f(tp[3][0])} ${f(tp[3][1])} ${f(tp[4][0])} ${f(tp[4][1])}Z`;
      const ti = T([[-w * 0.55, -h * 0.08], [-w * 0.32, -h * 0.55], [0, -h * 0.8], [w * 0.32, -h * 0.52], [w * 0.55, -h * 0.08]]);
      inner = `M${f(ti[0][0])} ${f(ti[0][1])}Q${f(ti[1][0])} ${f(ti[1][1])} ${f(ti[2][0])} ${f(ti[2][1])}Q${f(ti[3][0])} ${f(ti[3][1])} ${f(ti[4][0])} ${f(ti[4][1])}Z`;
      if (kind === 'tufted') {
        const tip = T([[0, -h], [0, -h * 1.45], [-w * 0.3, -h * 1.3], [w * 0.3, -h * 1.32]]);
        extra = `<path d="M${f(tip[0][0])} ${f(tip[0][1])}L${f(tip[1][0])} ${f(tip[1][1])}M${f(tip[0][0])} ${f(tip[0][1])}L${f(tip[2][0])} ${f(tip[2][1])}M${f(tip[0][0])} ${f(tip[0][1])}L${f(tip[3][0])} ${f(tip[3][1])}" stroke="${ctx.c.accentD}" stroke-width="${f(2 * ctx.lw)}" stroke-linecap="round"/>`;
      }
    }
  }
  let out = part(ctx, d, { fill: o.fill || 'b', pat: o.pat, line: o.line });
  if (inner) out += `<path d="${inner}" fill="${paint(ctx, innerFill)}" opacity=".9"/>`;
  out += extra;
  if (o.static) return out;
  return G(ctx, 'twitch', [x, y], [side * (o.amp || 10), 0.3, side > 0 ? 0 : 1.7], out);
}

/* ------------------------------------------------------------------ tails */

/** Tail from base (x,y) extending to the back (-x). kind: long|tuft|bushy|short|curly|cotton|hair|flat|prehensile|thin|ringed|none */
export function tail(ctx, kind, x, y, s = 1, o = {}) {
  const c = ctx.c;
  let svg = '';
  const rings = o.rings;
  const amp = o.amp != null ? o.amp : 9;
  const freq = o.freq || 1.1;
  switch (kind) {
    case 'none': return '';
    case 'short': {
      svg = part(ctx, smooth(ellPts(x - 6 * s, y - 3 * s, 9 * s, 6.5 * s, 10, null, -0.5)), { fill: o.fill || 'b' });
      break;
    }
    case 'cotton': {
      const pts = fuzzPts(ellPts(x - 6 * s, y - 2 * s, 11 * s, 10 * s, 8), 2.2 * s, 2);
      svg = part(ctx, smooth(pts), { fill: 'be', line: c.bellyLine });
      break;
    }
    case 'curly': {
      let d = `M${f(x)} ${f(y)}`;
      const pts = [];
      for (let i = 0; i <= 22; i++) {
        const a = i * 0.42, r = (10 - i * 0.32) * s;
        pts.push([x - 8 * s - Math.cos(a) * r * 0.9 + i * -0.3 * s, y - 6 * s - Math.sin(a) * r]);
      }
      d = smoothOpen([[x, y], ...pts]);
      svg = `<path d="${d}" fill="none" stroke="${c.line}" stroke-width="${f(6.4 * s * ctx.lw)}" stroke-linecap="round"/>`
        + `<path d="${d}" fill="none" stroke="${c.body}" stroke-width="${f(3.6 * s * ctx.lw)}" stroke-linecap="round"/>`;
      break;
    }
    case 'tuft':
    case 'thin': {
      const pts = bez([x, y], [x - 22 * s, y + 4 * s], [x - 30 * s, y + 22 * s], [x - 34 * s, y + 40 * s], 8);
      const { d, svg: tsvg } = tubePart(ctx, pts, [5 * s, 3 * s], { fill: kind === 'thin' && o.pinkish ? 'pk' : (o.fill || 'b') });
      svg = tsvg;
      if (kind === 'tuft') {
        const e = pts[pts.length - 1];
        const tp = fuzzPts(ellPts(e[0] - 1, e[1] + 6 * s, 6 * s, 9 * s, 8), 2 * s, 2);
        svg += part(ctx, smooth(tp), { fill: o.tuftFill || 'ac', line: c.accentLine });
      }
      break;
    }
    case 'bushy': {
      const up = o.up != null ? o.up : 1;
      const pts = bez([x + 4, y], [x - 30 * s, y + 6 * s], [x - 54 * s, y - 22 * s * up], [x - 42 * s, y - 62 * s * up], 12);
      const wf = (t) => (7 + 27 * Math.sin(Math.PI * Math.min(1, t * 0.88 + 0.06)) ** 0.7) * s;
      const d = tube(pts, wf);
      let inner = '';
      if (o.tip !== false) {
        const e = pts[pts.length - 1];
        const p2 = pts[pts.length - 4];
        inner += `<path d="${noBB(() => smooth(ellPts(e[0] + (p2[0] - e[0]) * 0.1, e[1] + (p2[1] - e[1]) * 0.1, 15 * s, 13 * s, 10)))}" fill="${o.tip || c.belly}"/>`;
      }
      if (rings) inner += ringsAlong(ctx, d, pts, wf, rings, c.accent, 0.42, 0.18, 0.92);
      // fur strands
      let fur = '';
      for (let i = 3; i < pts.length - 2; i += 2) {
        const p = pts[i], q = pts[i + 1];
        const dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy) || 1;
        const hw = wf(i / (pts.length - 1)) * 0.28;
        fur += `M${f(p[0] - (dy / L) * hw)} ${f(p[1] + (dx / L) * hw)}q${f(dx * 0.8)} ${f(dy * 0.8)} ${f(dx * 1.6 + (dy / L) * 3)} ${f(dy * 1.6 - (dx / L) * 3)}`;
      }
      inner += `<path d="${fur}" stroke="${c.line}" stroke-width="1" fill="none" opacity=".25" stroke-linecap="round"/>`;
      svg = part(ctx, d, { fill: o.fill || 'b', pat: !rings && o.pat, inner, shade: true });
      break;
    }
    case 'hair': {
      const col = o.hairFill || 'ac';
      let st = '';
      for (let i = 0; i < 3; i++) {
        const sp = (i - 1) * 7 * s;
        const pts = bez([x, y - 2], [x - 18 * s, y - 6 * s + sp * 0.2], [x - 30 * s + sp, y + 18 * s], [x - 26 * s + sp * 1.2, y + 44 * s + Math.abs(sp)], 8);
        st += part(ctx, tube(pts, (t) => (10 - t * 6) * s + Math.sin(t * Math.PI) * 6 * s), { fill: col, line: c.accentLine });
      }
      svg = st;
      break;
    }
    case 'flat': {
      const pts = [[x + 2, y], [x - 20 * s, y + 6 * s]];
      const d = smooth(ellPts(x - 30 * s, y + 10 * s, 22 * s, 10 * s, 12, null, 0.35));
      const hatch = [];
      for (let i = -3; i <= 3; i++) hatch.push(`M${f(x - 30 * s + i * 6 * s - 10)} ${f(y - 4 * s)}l${f(14 * s)} ${f(28 * s)}M${f(x - 30 * s + i * 6 * s + 10)} ${f(y - 4 * s)}l${f(-14 * s)} ${f(28 * s)}`);
      svg = part(ctx, tube(pts, [10 * s, 9 * s]), { fill: 'bd' }) + part(ctx, d, { fill: 'ac', line: c.accentLine, inner: `<path d="${hatch.join('')}" stroke="${c.accentD}" stroke-width="1" opacity=".6"/>` });
      break;
    }
    case 'prehensile': {
      const pts = [...bez([x, y], [x - 26 * s, y - 2 * s], [x - 40 * s, y + 18 * s], [x - 44 * s, y + 36 * s], 8)];
      const e = pts[pts.length - 1];
      for (let i = 1; i <= 12; i++) {
        const a = Math.PI + i * 0.45, r = (12 - i * 0.7) * s;
        pts.push([e[0] + 12 * s + Math.cos(a) * r, e[1] + Math.sin(a) * r * -1 + 0 * s]);
      }
      const { svg: tsvg } = tubePart(ctx, pts, (t) => (7 - t * 4) * s, { fill: o.fill || 'b', rings, ringColor: c.accent });
      svg = tsvg;
      break;
    }
    case 'ringed':
    case 'long':
    default: {
      const up = o.up != null ? o.up : 1;
      const pts = bez([x + 2, y], [x - 30 * s, y + 2 * s], [x - 44 * s, y - 18 * s * up], [x - 38 * s, y - 50 * s * up], 10);
      const wf = (t) => (o.w0 || 9) * s * (1 - t * 0.35);
      const { svg: tsvg } = tubePart(ctx, pts, wf, { fill: o.fill || 'b', pat: o.pat, rings: rings || (kind === 'ringed' ? 7 : 0), ringColor: c.accent });
      svg = tsvg;
      if (o.tipColor) {
        const e = pts[pts.length - 1];
        svg += `<circle cx="${f(e[0])}" cy="${f(e[1])}" r="${f(wf(1) * 0.55)}" fill="${o.tipColor}"/>`;
      }
    }
  }
  return G(ctx, 'wag', [x, y], [amp, freq, o.phase || 0], svg);
}

/** Outline points of a tube (without smoothing), used for fuzzy shapes. */
export function tubePts(pts, wf) {
  const n = pts.length, L = [], R = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
    const hw = wf(i / (n - 1)) / 2;
    L.push([pts[i][0] - (dy / len) * hw, pts[i][1] + (dx / len) * hw]);
    R.push([pts[i][0] + (dy / len) * hw, pts[i][1] - (dx / len) * hw]);
  }
  const e = pts[n - 1], p = pts[n - 2];
  const dx = e[0] - p[0], dy = e[1] - p[1], len = Math.hypot(dx, dy) || 1;
  const hw = wf(1) / 2;
  return [...L, [e[0] + (dx / len) * hw, e[1] + (dy / len) * hw], ...R.reverse()];
}

/* ------------------------------------------------------------------ legs */

/** Leg from body (x, yTop) down to the ground (y = 0). foot: paw|hoof|pillar|claw|bare */
export function leg(ctx, x, yTop, w, foot = 'paw', far = false, o = {}) {
  const fill = far ? 'bd' : (o.fill || 'b');
  const bend = o.bend || 0;
  const g = o.ground != null ? o.ground : 0;
  const footH = foot === 'hoof' ? w * 0.55 : 0;
  const pts = [[x, yTop], [x + bend * 0.6, lerp(yTop, g, 0.55)], [x + bend, g - footH - w * 0.25]];
  let s = '';
  const d = tube(pts, [w * (o.thigh || 1.15), w * 0.92], { capEnd: foot !== 'paw' && foot !== 'claw' });
  s += part(ctx, d, { fill, pat: o.pat && !far });
  const fx = x + bend;
  if (foot === 'paw' || foot === 'claw') {
    s += part(ctx, ell(fx + w * 0.18, g - w * 0.36, w * 0.66, w * 0.4), { fill });
    if (!far) {
      s += `<path d="M${f(fx + w * 0.05)} ${f(g - w * 0.12)}v${f(-w * 0.28)}M${f(fx + w * 0.42)} ${f(g - w * 0.14)}v${f(-w * 0.26)}" stroke="${ctx.c.line}" stroke-width="${f(1.1 * ctx.lw)}" stroke-linecap="round" opacity=".7"/>`;
    }
    if (foot === 'claw') {
      for (let i = 0; i < 3; i++) s += `<path d="M${f(fx + w * (0.1 + i * 0.3))} ${f(g - w * 0.2)}q${f(w * 0.3)} ${f(w * 0.05)} ${f(w * 0.4)} ${f(w * 0.25)}" stroke="#f3eee2" stroke-width="${f(1.6 * ctx.lw)}" fill="none" stroke-linecap="round"/>`;
    }
  } else if (foot === 'hoof') {
    const hc = o.hoof || '#4a3b35';
    s += `<path d="M${f(fx - w * 0.5)} ${f(g - footH - w * 0.05)}L${f(fx + w * 0.5)} ${f(g - footH - w * 0.05)}L${f(fx + w * 0.62)} ${f(g)}L${f(fx - w * 0.6)} ${f(g)}Z" fill="${far ? darken(hc, 0.2) : hc}" stroke="${darken(hc, 0.4)}" stroke-width="${f(1.6 * ctx.lw)}" stroke-linejoin="round"/>`;
    if (o.cloven) s += `<path d="M${f(fx)} ${f(g - footH * 0.8)}V${f(g)}" stroke="${darken(hc, 0.5)}" stroke-width="${f(1.2 * ctx.lw)}"/>`;
  } else if (foot === 'pillar') {
    if (!far) for (let i = 0; i < 3; i++) s += `<ellipse cx="${f(fx - w * 0.3 + i * w * 0.3 + w * 0.1)}" cy="${f(g - w * 0.16)}" rx="${f(w * 0.13)}" ry="${f(w * 0.1)}" fill="${ctx.c.ivory}" stroke="${ctx.c.line}" stroke-width=".8"/>`;
  }
  return s;
}

/** Folded legs for lying posture: little paw nubs under the body. */
export function tuckedPaws(ctx, xs, w, foot = 'paw') {
  let s = '';
  for (const x of xs) {
    const fill = foot === 'hoof' ? 'bd' : 'b';
    s += part(ctx, ell(x, -w * 0.38, w * 0.85, w * 0.42), { fill });
    if (foot === 'hoof') s += `<path d="M${f(x + w * 0.45)} ${f(-w * 0.7)}q${f(w * 0.45)} ${f(w * 0.2)} ${f(w * 0.4)} ${f(w * 0.62)}" stroke="#4a3b35" stroke-width="${f(w * 0.3)}" fill="none" stroke-linecap="round"/>`;
  }
  return s;
}

/* ------------------------------------------------------------------ head adornments */

export function horns(ctx, x, y, r, kind = 'curved') {
  let s = '';
  for (const side of [-1, 1]) {
    const bx = x + side * r * 0.55, by = y - r * 0.72;
    let pts;
    if (kind === 'goat') pts = bez([bx, by], [bx + side * r * 0.05, by - r * 0.6], [bx + side * r * 0.5, by - r * 0.75], [bx + side * r * 0.62, by - r * 0.35], 8);
    else if (kind === 'straight') pts = bez([bx, by], [bx + side * r * 0.08, by - r * 0.3], [bx + side * r * 0.14, by - r * 0.6], [bx + side * r * 0.12, by - r * 0.95], 6);
    else pts = bez([bx, by], [bx + side * r * 0.45, by - r * 0.05], [bx + side * r * 0.75, by - r * 0.25], [bx + side * r * 0.62, by - r * 0.68], 8);
    const d = tube(pts, [r * 0.24, r * 0.06]);
    let ridges = '';
    for (let i = 2; i < 6; i++) {
      const p = pts[i];
      ridges += `M${f(p[0] - r * 0.08)} ${f(p[1] - r * 0.03)}l${f(r * 0.16)} ${f(r * 0.04)}`;
    }
    s += part(ctx, d, { fill: 'hn', line: darken(ctx.c.horn, 0.5), inner: `<path d="${ridges}" stroke="${darken(ctx.c.horn, 0.3)}" stroke-width="1" opacity=".6"/>` });
  }
  return s;
}

export function antlers(ctx, x, y, r) {
  let s = '';
  const col = mix(ctx.c.horn, '#8a6a46', 0.5);
  for (const side of [-1, 1]) {
    const bx = x + side * r * 0.42, by = y - r * 0.78;
    const main = bez([bx, by], [bx + side * r * 0.2, by - r * 0.5], [bx + side * r * 0.75, by - r * 0.7], [bx + side * r * 0.95, by - r * 1.25], 8);
    let d = tube(main, [r * 0.16, r * 0.08]);
    s += part(ctx, d, { fill: col, line: darken(col, 0.45), sw: 1.6 });
    for (const [i, len, a] of [[3, 0.42, -0.2], [5, 0.38, 0.5], [7, 0.3, -0.1]]) {
      const p = main[i];
      const tip = [p[0] + side * Math.sin(a) * r * len, p[1] - Math.cos(a) * r * len];
      d = tube([p, [(p[0] + tip[0]) / 2 + side * r * 0.02, (p[1] + tip[1]) / 2], tip], [r * 0.11, r * 0.06]);
      s += part(ctx, d, { fill: col, line: darken(col, 0.45), sw: 1.4 });
    }
  }
  return s;
}

export function ossicones(ctx, x, y, r) {
  let s = '';
  for (const side of [-1, 1]) {
    const bx = x + side * r * 0.3, by = y - r * 0.82;
    s += part(ctx, tube([[bx, by + 4], [bx + side * r * 0.04, by - r * 0.25], [bx + side * r * 0.06, by - r * 0.42]], [r * 0.16, r * 0.13]), { fill: 'b', sw: 1.6 });
    s += part(ctx, ell(bx + side * r * 0.06, by - r * 0.46, r * 0.12, r * 0.11), { fill: 'ac', line: ctx.c.accentLine, sw: 1.4 });
  }
  return s;
}

export function tusks(ctx, x, y, r, len = 1, spread = 0.35) {
  let s = '';
  for (const side of [-1, 1]) {
    const bx = x + side * r * spread, by = y;
    const pts = bez([bx, by], [bx + side * r * 0.05, by + r * 0.35 * len], [bx + side * r * 0.1 + r * 0.15, by + r * 0.6 * len], [bx + side * r * 0.02 + r * 0.4 * len, by + r * 0.62 * len], 6);
    s += part(ctx, tube(pts, [r * 0.15, r * 0.05]), { fill: 'iv', line: '#a89a80', sw: 1.4 });
  }
  return s;
}

/** Lion-style mane: scalloped ring behind the head. */
export function mane(ctx, x, y, r, o = {}) {
  const n = 18;
  const pts = [];
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2;
    const rr = r * (i % 2 ? 1.28 : 1.52) * (o.k || 1) * (1 + (Math.sin(a) > 0 ? 0.06 : 0));
    pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr * 1.02 + r * 0.08]);
  }
  const fill = o.fill || 'ac';
  const d = smooth(pts);
  const inner = noBB(() => smooth(ellPts(x, y + r * 0.08, r * 1.22, r * 1.2, 18, (a) => 1 + 0.06 * Math.sin(a * 9))));
  return part(ctx, d, { fill, line: ctx.c.accentLine })
    + `<path d="${inner}" fill="${darken(o.color || ctx.c.accent, 0.12)}" opacity=".45"/>`;
}

/* ------------------------------------------------------------------ the mammal head */

/**
 * Mammal head with face. o: { x, y, r, w, h, turn, snout, ears, earS, earAng, mane, hornsKind, extra features via ctx.F }
 * Returns { svg, top, mouth:[x,y], head:[x,y,r] }
 */
export function mHead(ctx, o) {
  const { c } = ctx;
  const F = ctx.F;
  const r = o.r;
  const x = o.x, y = o.y;
  const w = o.w || 1, h = o.h || 1;
  const turn = o.turn != null ? o.turn : 0.22;
  const fx = x + turn * r * 0.32;
  const snout = o.snout || 'cat';
  const longHead = snout === 'long' || snout === 'deer' || snout === 'camel';
  let back = '', front = '', top = y - r * h;
  // --- ears
  const earKind = o.ears || 'pointy';
  const earS = r * (o.earS || 0.62);
  const earAng = o.earAng != null ? o.earAng : ({ pointy: 0.55, tufted: 0.5, round: 0.72, long: 0.2, side: 1.25, floppy: 2.5, tiny: 0.8, big: 1.4 })[earKind] || 0.6;
  if (earKind !== 'none' && earKind !== 'big') {
    for (const side of [-1, 1]) {
      const a = earAng * (earKind === 'floppy' ? 0.42 : 1);
      const ex = x + side * r * w * Math.sin(a) * 0.86 + turn * r * 0.12;
      const ey = y - r * h * Math.cos(a) * 0.86 + (earKind === 'side' ? r * 0.05 : 0);
      const eAng = earKind === 'floppy' ? 2.75 : earAng;
      const el = ear(ctx, earKind, ex, ey, earS * (earKind === 'long' ? 1.6 : earKind === 'floppy' ? 1.25 : 1) * (side < 0 ? 1 - turn * 0.12 : 1), eAng, side, { fill: o.earFill || (earKind === 'floppy' ? 'ac' : undefined), line: earKind === 'floppy' ? c.accentLine : undefined, pat: false, innerFill: o.earInner, wk: earKind === 'floppy' ? 0.5 : undefined, amp: earKind === 'floppy' ? 5 : undefined });
      if (earKind === 'floppy') front += el; else back += el;
      if (earKind === 'long') top = Math.min(top, ey - earS * 1.7);
      else if (earKind !== 'floppy') top = Math.min(top, ey - earS);
    }
  }
  if (earKind === 'big') {
    for (const side of [-1, 1]) {
      const ex = x + side * r * 0.82 + turn * r * 0.1, ey = y - r * 0.1;
      const pts = ellPts(ex + side * r * 0.42, ey + r * 0.12, r * 0.72, r * 0.9, 12, (a) => 1 + 0.08 * Math.cos(a * 3));
      const d = smooth(pts);
      const inner = noBB(() => smooth(ellPts(ex + side * r * 0.44, ey + r * 0.14, r * 0.5, r * 0.66, 10)));
      back += G(ctx, 'wag', [ex, ey], [side * 6, 0.7, side > 0 ? 0 : 1], part(ctx, d, { fill: side < 0 ? 'bd' : 'b' }) + `<path d="${inner}" fill="${paint(ctx, 'pk')}" opacity=".55"/>`);
    }
    top = Math.min(top, y - r * 1.05);
  }
  // --- mane
  if (o.mane) back = mane(ctx, x, y, r * w) + back;
  // --- head shape
  let d;
  if (longHead) {
    const tx = turn * r * 0.28;
    const mL = snout === 'deer' ? 0.85 : snout === 'camel' ? 1.05 : 1.0;
    d = smooth([
      [x, y - r * h], [x + r * 0.78 * w, y - r * 0.72 * h], [x + r * 0.95 * w, y - r * 0.05], [x + r * 0.62 * w + tx, y + r * 0.7 * mL],
      [x + tx + r * 0.4, y + r * 1.15 * mL], [x + tx, y + r * 1.25 * mL], [x + tx - r * 0.4, y + r * 1.15 * mL], [x - r * 0.62 * w + tx, y + r * 0.7 * mL],
      [x - r * 0.95 * w, y - r * 0.05], [x - r * 0.78 * w, y - r * 0.72 * h],
    ]);
  } else if (snout === 'hippo') {
    d = smooth(ellPts(x, y, r * w * 1.05, r * h * 0.9, 14, (a) => 1 + 0.06 * Math.sin(a)));
  } else {
    d = smooth(ellPts(x, y, r * w, r * h * 0.95, 14, (a) => 1 + 0.045 * Math.sin(a) + (o.chubby || 0) * Math.max(0, Math.sin(a)) ** 2));
  }
  let headInner = '';
  if (o.mask || F.has('mask')) {
    const my = y + r * 0.02;
    headInner += `<path d="${noBB(() => smooth([[fx - r * 1.05, my - r * 0.12], [fx - r * 0.5, my - r * 0.36], [fx, my - r * 0.12], [fx + r * 0.5, my - r * 0.36], [fx + r * 1.05, my - r * 0.12], [fx + r * 0.62, my + r * 0.3], [fx, my + r * 0.12], [fx - r * 0.62, my + r * 0.3]]))}" fill="${o.maskColor || c.accent}" opacity=".92"/>`;
  }
  if (o.faceMask) headInner += o.faceMask;
  if (o.blaze) headInner += `<path d="${noBB(() => smooth([[fx - r * 0.1, y - r * 0.95], [fx + r * 0.1, y - r * 0.95], [fx + r * 0.16, y + r * 0.4], [fx - r * 0.16, y + r * 0.4]]))}" fill="${c.belly}" opacity=".9"/>`;
  const headPart = part(ctx, d, { fill: o.fill || 'b', pat: o.pat !== false, inner: headInner || undefined, shade: !!headInner });
  // --- cheeks fluff
  let fluff = '';
  if (F.has('fluffy') || o.cheekFluff) {
    for (const side of [-1, 1]) {
      const cx = x + side * r * w * 0.92, cy = y + r * 0.3;
      const pts = [];
      for (let i = 0; i < 3; i++) pts.push([cx + side * r * (0.12 + (i % 2) * 0.18), cy - r * 0.3 + i * r * 0.28]);
      fluff += `<path d="M${f(cx - side * r * 0.1)} ${f(cy - r * 0.42)}L${f(pts[0][0])} ${f(pts[0][1])}L${f(cx)} ${f(cy - r * 0.12)}L${f(pts[1][0])} ${f(pts[1][1])}L${f(cx)} ${f(cy + r * 0.14)}L${f(pts[2][0])} ${f(pts[2][1])}L${f(cx - side * r * 0.15)} ${f(cy + r * 0.3)}Z" fill="${paint(ctx, o.fluffFill || 'b')}" stroke="${c.line}" stroke-width="${f(1.6 * ctx.lw)}" stroke-linejoin="round"/>`;
    }
  }
  // --- snout & face
  let snoutSvg = '', faceSvg = '', mouthPt = [fx, y + r * 0.5];
  const F0 = { x, y, r, turn };
  const nose = (nx, ny, nw, col) => `<path d="M${f(nx - nw)} ${f(ny - nw * 0.35)}Q${f(nx)} ${f(ny - nw * 0.62)} ${f(nx + nw)} ${f(ny - nw * 0.35)}Q${f(nx + nw * 0.9)} ${f(ny + nw * 0.35)} ${f(nx)} ${f(ny + nw * 0.55)}Q${f(nx - nw * 0.9)} ${f(ny + nw * 0.35)} ${f(nx - nw)} ${f(ny - nw * 0.35)}Z" fill="${col || `url(#${ctx.u}ns)`}"/>`
    + `<ellipse cx="${f(nx - nw * 0.3)}" cy="${f(ny - nw * 0.2)}" rx="${f(nw * 0.3)}" ry="${f(nw * 0.16)}" fill="#fff" opacity=".55"/>`;
  const sx = fx + turn * r * 0.12;
  switch (snout) {
    case 'cat':
    case 'rodent':
    case 'rabbit': {
      const my = y + r * 0.4;
      for (const side of [-1, 1]) snoutSvg += part(ctx, ell(sx + side * r * 0.14, my + r * 0.04, r * 0.18, r * 0.14), { fill: 'be', sw: 0 });
      snoutSvg += noBB(() => `<path d="${smooth(ellPts(sx, my + r * 0.05, r * 0.33, r * 0.19, 10))}" fill="none" stroke="${c.bellyLine}" stroke-width="${f(1 * ctx.lw)}" opacity=".25"/>`);
      const nCol = snout === 'cat' && o.noseDark !== true ? `url(#${ctx.u}pk)` : snout === 'cat' ? null : `url(#${ctx.u}pk)`;
      snoutSvg += nose(sx, my - r * 0.08, r * (snout === 'rodent' ? 0.085 : 0.1), o.noseColor || nCol);
      const fc = face(ctx, { ...F0, mouthY: r * 0.41, mouthW: r * 0.3, cat: true, teeth: snout !== 'cat', eyeY: r * 0.0 });
      faceSvg = fc.svg; mouthPt = fc.mouth;
      if (o.whiskers !== false && (F.has('whiskers') || snout !== 'rabbit')) faceSvg += whiskers(ctx, sx, my + r * 0.05, r * 0.6);
      break;
    }
    case 'dog':
    case 'bear':
    case 'seal':
    case 'raccoon': {
      const mw = snout === 'bear' ? 0.36 : snout === 'raccoon' ? 0.3 : snout === 'seal' ? 0.34 : 0.38;
      const mh = snout === 'bear' ? 0.27 : snout === 'raccoon' ? 0.22 : 0.27;
      const my = y + r * (snout === 'raccoon' ? 0.42 : 0.44);
      snoutSvg += part(ctx, smooth(ellPts(sx + r * 0.04, my, r * mw, r * mh, 12, (a) => 1 + 0.08 * Math.sin(a))), { fill: o.muzzleFill || 'be', line: c.bellyLine, sw: 1.6 });
      snoutSvg += nose(sx + r * 0.04, my - r * mh * 0.45, r * (snout === 'raccoon' ? 0.1 : 0.13), o.noseColor);
      const fc = face(ctx, { ...F0, mouthY: r * (snout === 'raccoon' ? 0.48 : 0.5), mouthW: r * 0.3, cat: true, mouthDx: r * 0.04 });
      faceSvg = fc.svg; mouthPt = fc.mouth;
      if (F.has('whiskers') || snout === 'seal') faceSvg += whiskers(ctx, sx + r * 0.04, my + r * 0.05, r * 0.7);
      break;
    }
    case 'pig': {
      const my = y + r * 0.38;
      snoutSvg += part(ctx, ell(sx + r * 0.05, my, r * 0.3, r * 0.21), { fill: 'pk', line: c.pinkD, sw: 1.8 });
      snoutSvg += `<ellipse cx="${f(sx + r * 0.05 - r * 0.11)}" cy="${f(my)}" rx="${f(r * 0.05)}" ry="${f(r * 0.085)}" fill="${c.pinkD}"/><ellipse cx="${f(sx + r * 0.05 + r * 0.11)}" cy="${f(my)}" rx="${f(r * 0.05)}" ry="${f(r * 0.085)}" fill="${c.pinkD}"/>`;
      snoutSvg += gloss(ctx, sx - r * 0.05, my - r * 0.1, r * 0.12, r * 0.05, -10, 0.6);
      const fc = face(ctx, { ...F0, eyeY: -r * 0.08, mouthY: r * 0.68, mouthW: r * 0.3 });
      faceSvg = fc.svg; mouthPt = fc.mouth;
      break;
    }
    case 'long':
    case 'deer':
    case 'camel': {
      const tx = turn * r * 0.28;
      const mL = snout === 'deer' ? 0.85 : snout === 'camel' ? 1.05 : 1.0;
      const mx = x + tx, my = y + r * 0.88 * mL;
      if (snout === 'deer') {
        snoutSvg += part(ctx, ell(mx, my + r * 0.1, r * 0.42, r * 0.3), { fill: 'be', line: c.bellyLine, sw: 1.4 });
        snoutSvg += nose(mx, my - r * 0.02, r * 0.16, o.noseColor);
      } else {
        snoutSvg += part(ctx, smooth(ellPts(mx, my + r * 0.05, r * 0.62, r * 0.4, 12, (a) => 1 + 0.06 * Math.sin(a))), { fill: o.muzzleFill || 'be', line: c.bellyLine, sw: 1.8 });
        const nc = o.nostril || darken(o.muzzleColor || c.belly, 0.45);
        snoutSvg += `<ellipse cx="${f(mx - r * 0.26)}" cy="${f(my - r * 0.04)}" rx="${f(r * 0.08)}" ry="${f(r * 0.11)}" fill="${nc}" transform="rotate(-20 ${f(mx - r * 0.26)} ${f(my - r * 0.04)})"/><ellipse cx="${f(mx + r * 0.26)}" cy="${f(my - r * 0.04)}" rx="${f(r * 0.08)}" ry="${f(r * 0.11)}" fill="${nc}" transform="rotate(20 ${f(mx + r * 0.26)} ${f(my - r * 0.04)})"/>`;
        snoutSvg += gloss(ctx, mx - r * 0.2, my - r * 0.22, r * 0.22, r * 0.07, -8, 0.45);
      }
      const fc = face(ctx, { ...F0, eyeY: -r * 0.12, gap: r * 0.44, mouthY: r * (snout === 'deer' ? 1.08 : 1.12) * mL, mouthW: r * 0.34, mouthDx: tx - turn * r * 0.32 });
      faceSvg = fc.svg; mouthPt = fc.mouth;
      if (snout === 'camel') faceSvg += `<path d="M${f(mx)} ${f(my + r * 0.2)}v${f(r * 0.22)}" stroke="${c.bellyLine}" stroke-width="${f(1.4 * ctx.lw)}" stroke-linecap="round"/>`;
      break;
    }
    case 'trunk': {
      const bx = sx, by = y + r * 0.2;
      const curl = ctx.face.mouth === 'open' ? -1 : 1;
      const tl = o.trunkLen || 1;
      const pts = bez([bx, by], [bx + r * 0.1, by + r * 0.8 * tl], [bx - r * 0.1, by + r * 1.35 * tl], [bx + r * 0.42 * curl, by + r * (curl > 0 ? 1.5 : 1.0) * tl], 12);
      const wf = (t) => r * (0.56 - t * 0.3) * (tl < 1 ? 0.8 : 1);
      const d = tube(pts, wf);
      let lines = '';
      for (let i = 3; i < 12; i++) {
        const p = pts[i], q = pts[i + 1] || p;
        const dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy) || 1;
        const hw = wf(i / 12) * 0.42;
        lines += `M${f(p[0] - (dy / L) * hw)} ${f(p[1] + (dx / L) * hw)}L${f(p[0] + (dy / L) * hw)} ${f(p[1] - (dx / L) * hw)}`;
      }
      const fc = face(ctx, { ...F0, eyeY: -r * 0.12, gap: r * 0.42, mouthY: r * 0.58, mouthW: r * 0.24, mouthDx: r * 0.36 });
      faceSvg = fc.svg; mouthPt = [pts[pts.length - 1][0], pts[pts.length - 1][1]];
      if (F.has('tusks')) snoutSvg += tusks(ctx, bx, y + r * 0.42, r, 1.05, 0.32);
      snoutSvg += part(ctx, d, { fill: o.fill || 'b', inner: `<path d="${lines}" stroke="${c.line}" stroke-width="1" opacity=".35"/>` });
      break;
    }
    case 'tube': {
      const pts = bez([sx + r * 0.1, y + r * 0.2], [sx + r * 0.6, y + r * 0.35], [sx + r * 1.1, y + r * 0.7], [sx + r * 1.5, y + r * 1.15], 8);
      snoutSvg += part(ctx, tube(pts, [r * 0.5, r * 0.16]), { fill: o.fill || 'b' });
      const e = pts[pts.length - 1];
      snoutSvg += `<ellipse cx="${f(e[0] + 1)}" cy="${f(e[1] + 2)}" rx="${f(r * 0.1)}" ry="${f(r * 0.08)}" fill="${c.nose}"/>`;
      const fc = face(ctx, { ...F0, eyeR: r * 0.2, eyeY: -r * 0.1, noMouth: true });
      faceSvg = fc.svg + mouth(ctx, e[0] - r * 0.1, e[1] + r * 0.1, r * 0.16);
      mouthPt = e;
      break;
    }
    case 'hippo': {
      const my = y + r * 0.42;
      const mx = sx + r * 0.05;
      snoutSvg += part(ctx, smooth(ellPts(mx, my, r * 0.82, r * 0.5, 14, (a) => 1 + 0.07 * Math.sin(a * 2))), { fill: o.muzzleFill || 'be', line: c.bellyLine });
      for (const side of [-1, 1]) snoutSvg += `<ellipse cx="${f(mx + side * r * 0.3)}" cy="${f(my - r * 0.24)}" rx="${f(r * 0.09)}" ry="${f(r * 0.06)}" fill="${darken(c.belly, 0.5)}"/>`;
      const fc = face(ctx, { ...F0, eyeR: r * 0.2, eyeY: -r * 0.42, gap: r * 0.42, mouthY: r * 0.6, mouthW: r * 0.6 });
      faceSvg = fc.svg; mouthPt = fc.mouth;
      if (ctx.face.mouth === 'open' || F.has('tusks')) {
        for (const side of [-1, 1]) faceSvg += `<path d="M${f(mx + side * r * 0.22)} ${f(my + r * 0.18)}l${f(-side * r * 0.03)} ${f(-r * 0.12)}l${f(side * r * 0.08)} ${f(r * 0.02)}Z" fill="#fff" stroke="${c.eyeLine}" stroke-width=".8"/>`;
      }
      for (const side of [-1, 1]) back = part(ctx, ell(x + side * r * 0.45 + turn * r * 0.1, y - r * 0.75, r * 0.14, r * 0.12), { fill: 'b' }) + back;
      break;
    }
    case 'rhino': {
      const mx = sx + r * 0.42, my = y + r * 0.4;
      snoutSvg += part(ctx, smooth(ellPts(mx, my, r * 0.66, r * 0.46, 12, (a) => 1 + 0.1 * Math.cos(a) - 0.06 * Math.sin(a))), { fill: o.fill || 'b' });
      snoutSvg += `<ellipse cx="${f(mx + r * 0.22)}" cy="${f(my + r * 0.12)}" rx="${f(r * 0.06)}" ry="${f(r * 0.09)}" fill="${c.line}"/><ellipse cx="${f(mx + r * 0.46)}" cy="${f(my + r * 0.08)}" rx="${f(r * 0.05)}" ry="${f(r * 0.08)}" fill="${c.line}"/>`;
      if (F.has('horn-nose') || o.horn) {
        const h2 = bez([mx - r * 0.3, my - r * 0.38], [mx - r * 0.28, my - r * 0.6], [mx - r * 0.2, my - r * 0.75], [mx - r * 0.1, my - r * 0.85], 5);
        snoutSvg += part(ctx, tube(h2, [r * 0.3, r * 0.04]), { fill: 'hn', line: darken(c.horn, 0.5), sw: 1.6 });
        const h1 = bez([mx + r * 0.2, my - r * 0.3], [mx + r * 0.2, my - r * 0.75], [mx + r * 0.32, my - r * 1.0], [mx + r * 0.5, my - r * 1.18], 6);
        snoutSvg += part(ctx, tube(h1, [r * 0.42, r * 0.04]), { fill: 'hn', line: darken(c.horn, 0.5) });
      }
      const fc = face(ctx, { ...F0, eyeR: r * 0.19, eyeY: -r * 0.22, gap: r * 0.42, noMouth: true });
      faceSvg = fc.svg + mouth(ctx, mx + r * 0.25, my + r * 0.3, r * 0.3);
      mouthPt = [mx + r * 0.25, my + r * 0.3];
      break;
    }
    case 'koala': {
      const nx = sx + r * 0.02, ny = y + r * 0.3;
      snoutSvg += `<path d="${smooth(ellPts(nx, ny, r * 0.19, r * 0.27, 12, (a) => 1 + 0.12 * Math.sin(a)))}" fill="url(#${ctx.u}ns)" stroke="#120c10" stroke-width="1.4"/>`;
      snoutSvg += gloss(ctx, nx - r * 0.06, ny - r * 0.12, r * 0.07, r * 0.1, -15, 0.6);
      const fc = face(ctx, { ...F0, eyeY: -r * 0.08, gap: r * 0.44, mouthY: r * 0.68, mouthW: r * 0.26 });
      faceSvg = fc.svg; mouthPt = fc.mouth;
      break;
    }
    case 'monkey':
    case 'ape': {
      const my = y + r * 0.38;
      const ape = snout === 'ape';
      const fm = smooth([
        [fx - r * 0.72, y - r * 0.1], [fx - r * 0.42, y - r * 0.5], [fx, y - r * 0.3], [fx + r * 0.42, y - r * 0.5], [fx + r * 0.72, y - r * 0.1],
        [fx + r * 0.6, y + r * 0.5], [fx + r * 0.3, y + r * 0.8], [fx, y + r * 0.85], [fx - r * 0.3, y + r * 0.8], [fx - r * 0.6, y + r * 0.5],
      ]);
      snoutSvg += part(ctx, fm, { fill: o.faceFill || 'be', line: c.bellyLine, sw: 1.6 });
      snoutSvg += part(ctx, ell(fx, my + r * 0.12, r * (ape ? 0.42 : 0.34), r * (ape ? 0.3 : 0.26)), { fill: o.muzzleFill || 'be', line: c.bellyLine, sw: 1.4 });
      snoutSvg += `<ellipse cx="${f(fx - r * 0.07)}" cy="${f(my + (ape ? 0 : r * 0.03))}" rx="${f(r * (ape ? 0.07 : 0.035))}" ry="${f(r * 0.045)}" fill="${darken(c.belly, 0.55)}"/><ellipse cx="${f(fx + r * 0.07)}" cy="${f(my + (ape ? 0 : r * 0.03))}" rx="${f(r * (ape ? 0.07 : 0.035))}" ry="${f(r * 0.045)}" fill="${darken(c.belly, 0.55)}"/>`;
      if (ape) snoutSvg += `<path d="M${f(fx - r * 0.22)} ${f(my - r * 0.1)}Q${f(fx)} ${f(my - r * 0.22)} ${f(fx + r * 0.22)} ${f(my - r * 0.1)}" fill="none" stroke="${darken(c.belly, 0.4)}" stroke-width="${f(1.4 * ctx.lw)}" stroke-linecap="round"/>`;
      const fc = face(ctx, { x, y, r, turn: 0, eyeY: -r * 0.1, gap: r * 0.3, eyeR: r * 0.21, mouthY: r * 0.6, mouthW: r * 0.32 });
      faceSvg = fc.svg; mouthPt = fc.mouth;
      break;
    }
    case 'lemur': {
      const pts = bez([fx - r * 0.1, y + r * 0.1], [fx + r * 0.25, y + r * 0.35], [fx + r * 0.45, y + r * 0.55], [fx + r * 0.62, y + r * 0.62], 6);
      snoutSvg += part(ctx, tube(pts, [r * 0.62, r * 0.26]), { fill: o.muzzleFill || 'be', line: c.bellyLine });
      const e = pts[pts.length - 1];
      snoutSvg += nose(e[0] + r * 0.02, e[1] - r * 0.04, r * 0.1);
      const fc = face(ctx, { ...F0, eyeR: r * 0.3, eyeY: -r * 0.1, gap: r * 0.4, ring: c.accent, noMouth: true });
      faceSvg = fc.svg + mouth(ctx, e[0] - r * 0.12, e[1] + r * 0.12, r * 0.22);
      mouthPt = [e[0] - r * 0.1, e[1] + r * 0.12];
      break;
    }
    case 'bill': {
      const bx = sx + r * 0.1, by = y + r * 0.42;
      const d = smooth([[bx - r * 0.38, by - r * 0.14], [bx + r * 0.3, by - r * 0.2], [bx + r * 0.72, by - r * 0.02], [bx + r * 0.66, by + r * 0.24], [bx + r * 0.05, by + r * 0.3], [bx - r * 0.4, by + r * 0.14]]);
      snoutSvg += part(ctx, d, { fill: '#5d4e48', line: '#2e2420' }) + `<ellipse cx="${f(bx + r * 0.3)}" cy="${f(by - r * 0.06)}" rx="${f(r * 0.04)}" ry="${f(r * 0.025)}" fill="#2e2420"/><ellipse cx="${f(bx + r * 0.45)}" cy="${f(by - r * 0.04)}" rx="${f(r * 0.04)}" ry="${f(r * 0.025)}" fill="#2e2420"/>`;
      const fc = face(ctx, { ...F0, eyeY: -r * 0.15, noMouth: true });
      faceSvg = fc.svg; mouthPt = [bx + r * 0.3, by + r * 0.2];
      break;
    }
    case 'flat':
    default: {
      const fc = face(ctx, { ...F0, mouthY: r * 0.45, noMouth: o.noMouthFace, eyeY: o.eyeY });
      faceSvg = fc.svg; mouthPt = fc.mouth;
    }
  }
  // --- adornments on top
  let adorn = '';
  if (o.hornsKind || F.has('horns')) adorn += horns(ctx, x, y, r, o.hornsKind || 'curved');
  if (F.has('antlers')) { adorn += antlers(ctx, x, y, r); top = Math.min(top, y - r * 2); }
  if (o.ossicones) adorn += ossicones(ctx, x, y, r);
  if (F.has('tusks') && snout !== 'trunk' && snout !== 'hippo') adorn += tusks(ctx, mouthPt[0], mouthPt[1] - r * 0.05, r * 0.8, 0.8, 0.3);
  if (F.has('beard')) adorn += part(ctx, smooth([[mouthPt[0] - r * 0.14, mouthPt[1] + r * 0.12], [mouthPt[0] + r * 0.14, mouthPt[1] + r * 0.12], [mouthPt[0] + r * 0.03, mouthPt[1] + r * 0.6], [mouthPt[0] - r * 0.04, mouthPt[1] + r * 0.6]]), { fill: 'ac', line: c.accentLine, sw: 1.4 });
  if (o.forelock) adorn += o.forelock;
  if (F.has('crest') && !o.noCrest) adorn += tuftPath(ctx, x + turn * r * 0.2, y - r * h * 0.92, r * 0.55);
  adorn += babyCurl(ctx, x + turn * r * 0.2, y - r * h * 0.92, r * 0.35);
  const svg = back + headPart + fluff + snoutSvg + faceSvg + front + adorn;
  return { svg, top: Math.min(top, y - r * h), mouth: mouthPt, head: [x, y, r] };
}

function tuftPath(ctx, x, y, s) {
  let out = '';
  for (let i = 0; i < 3; i++) {
    const a = (i - 1) * 0.45;
    const tip = [x + Math.sin(a) * s, y - Math.cos(a) * s];
    out += `<path d="M${f(x - s * 0.2)} ${f(y + s * 0.2)}Q${f(x + Math.sin(a + 0.6) * s * 0.6)} ${f(y - Math.cos(a + 0.6) * s * 0.6)} ${f(tip[0])} ${f(tip[1])}Q${f(x + s * 0.1)} ${f(y - s * 0.3)} ${f(x + s * 0.2)} ${f(y + s * 0.2)}Z" fill="${paint(ctx, 'ac')}" stroke="${ctx.c.accentLine}" stroke-width="${f(1.4 * ctx.lw)}" stroke-linejoin="round"/>`;
  }
  return out;
}

export { tuftPath };
