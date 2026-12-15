// Insects (beetle, ladybug, butterfly, moth, bee, ant, dragonfly, mantis, grasshopper) and arachnids (spider, scorpion).
import { f, smooth, smoothOpen, ell, ellPts, tube, noBB, part, G, paint, mix, darken, lighten, face, eye, gloss, def, radial, linear, stroke } from './kit.js';
import { fuzzPts, tubePart, ringsAlong } from './mammal.js';
import { bez, lerp, rot, bbAdd, luminance } from '../util.js';

/** Thin jointed leg: from (x,y) via knee to foot (fx, fy). */
function bugLeg(ctx, pts, w = 3.2, col) {
  const c = ctx.c;
  const color = col || darken(mix(c.body, c.accent, 0.5), 0.35);
  const d = smoothOpen(pts, 0.6);
  return `<path d="${d}" fill="none" stroke="${darken(color, 0.4)}" stroke-width="${f(w + 2.2)}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${color}" stroke-width="${f(w)}" stroke-linecap="round" stroke-linejoin="round"/>`;
}

function antenna(ctx, x, y, tip, kind = 'knob', col) {
  const c = ctx.c;
  const color = col || darken(mix(c.body, c.accent, 0.5), 0.4);
  const mid = [(x + tip[0]) / 2 + (tip[0] > x ? -6 : 6), (y + tip[1]) / 2 - 4];
  let s = `<path d="M${f(x)} ${f(y)}Q${f(mid[0])} ${f(mid[1])} ${f(tip[0])} ${f(tip[1])}" stroke="${color}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
  bbAdd(tip[0], tip[1] - 6);
  if (kind === 'knob') s += `<circle cx="${f(tip[0])}" cy="${f(tip[1])}" r="4" fill="${color}"/><circle cx="${f(tip[0] - 1.2)}" cy="${f(tip[1] - 1.2)}" r="1.3" fill="#fff" opacity=".6"/>`;
  if (kind === 'club') s += `<ellipse cx="${f(tip[0])}" cy="${f(tip[1])}" rx="3" ry="5" fill="${color}" transform="rotate(${tip[0] > x ? 30 : -30} ${f(tip[0])} ${f(tip[1])})"/>`;
  if (kind === 'feather') {
    let fe = '';
    for (let i = 2; i <= 8; i++) {
      const t = i / 9;
      const p = [lerp(lerp(x, mid[0], t), lerp(mid[0], tip[0], t), t), lerp(lerp(y, mid[1], t), lerp(mid[1], tip[1], t), t)];
      const L = 7 * Math.sin(t * Math.PI) + 2;
      fe += `M${f(p[0] - L)} ${f(p[1] - L * 0.3)}L${f(p[0])} ${f(p[1])}L${f(p[0] + L)} ${f(p[1] - L * 0.3)}`;
    }
    s += `<path d="${fe}" stroke="${color}" stroke-width="1.4" fill="none" stroke-linecap="round"/>`;
  }
  return G(ctx, 'wag', [x, y], [6, 0.8, tip[0] > x ? 0 : 1.3], s);
}

/** Bug head: round head with big eyes and face. */
function bugHead(ctx, x, y, r, o = {}) {
  const c = ctx.c;
  let s = '';
  const ant = o.antennae || 'knob';
  if (ant !== 'none') {
    const L = o.antLen || 1;
    s += antenna(ctx, x - r * 0.35, y - r * 0.75, [x - r * 0.85 + (o.antDx || 0), y - r * 1.85 * L], ant);
    s += antenna(ctx, x + r * 0.35, y - r * 0.75, [x + r * 0.85 + (o.antDx || 0), y - r * 1.85 * L], ant);
  }
  s += part(ctx, smooth(ellPts(x, y, r, r * 0.94, 14)), { fill: o.fill || 'b', line: o.line, shade: true });
  const fc = face(ctx, { x, y, r, turn: o.turn != null ? o.turn : 0.15, eyeR: r * (o.eyeK || 0.3), gap: r * 0.42, eyeY: -r * 0.02, mouthY: r * 0.5, mouthW: r * 0.3 });
  s += fc.svg;
  return { svg: s, mouth: fc.mouth, top: y - r * (ant === 'none' ? 1 : 1.9 * (o.antLen || 1)) };
}

function wingGrad(ctx, col, op = 0.55) {
  return def(ctx, (id) => `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity="${op + 0.2}"/><stop offset=".5" stop-color="${col}" stop-opacity="${op}"/><stop offset="1" stop-color="${lighten(col, 0.4)}" stop-opacity="${op * 0.8}"/></linearGradient>`);
}

export function insect(ctx) {
  switch (ctx.variant) {
    case 'butterfly':
    case 'moth': return butterfly(ctx, ctx.variant === 'moth');
    case 'bee': return bee(ctx);
    case 'ant': return ant(ctx);
    case 'dragonfly': return dragonfly(ctx);
    case 'mantis': return mantis(ctx);
    case 'grasshopper': return grasshopper(ctx);
    case 'ladybug': return beetle(ctx, true);
    default: return beetle(ctx, false);
  }
}

function beetle(ctx, lady) {
  const K = ctx.K, c = ctx.c, F = ctx.F;
  const s = K.body * ctx.sz.chunk;
  const rx = 50 * s, ry = 38 * s;
  const cx = -10, cy = -ry - 12 * K.leg;
  const legCol = lady ? '#1e1a1e' : null;
  let out = '';
  // far legs
  for (const [x, ph] of [[cx - rx * 0.4, 0], [cx + rx * 0.05, 1], [cx + rx * 0.5, 2]]) out += bugLeg(ctx, [[x + 6, cy + ry * 0.4], [x + 14, cy + ry * 0.75], [x + 18, -3]], 3, legCol && '#3a343a');
  // shell
  const shell = smooth(ellPts(cx, cy, rx, ry, 16, (a) => (Math.sin(a) > 0 ? 0.82 + 0.18 * Math.cos(a) ** 2 : 1)));
  let inner = `<path d="M${f(cx + rx * 0.55)} ${f(cy - ry * 0.85)}Q${f(cx - rx * 0.1)} ${f(cy - ry * 0.4)} ${f(cx - rx * 0.95)} ${f(cy + ry * 0.05)}" stroke="${darken(lady ? c.body : c.body, 0.45)}" stroke-width="2.2" fill="none"/>`;
  if (lady && (ctx.pattern === 'none' || ctx.pattern === 'spots')) {
    for (const [px, py, r] of [[-0.45, -0.25, 0.16], [0.05, -0.55, 0.15], [0.15, 0.05, 0.17], [-0.65, 0.3, 0.13], [-0.2, 0.45, 0.14], [0.55, -0.15, 0.13]]) inner += `<circle cx="${f(cx + rx * px)}" cy="${f(cy + ry * py)}" r="${f(rx * r)}" fill="${luminance(c.accent) < 0.3 ? c.accent : '#1e1a1e'}"/>`;
  }
  out += part(ctx, shell, { fill: 'b', pat: !lady, inner, shade: true });
  out += gloss(ctx, cx - rx * 0.25, cy - ry * 0.55, rx * 0.4, ry * 0.15, -18, 0.75);
  // near legs
  for (const x of [cx - rx * 0.45, cx + rx * 0.0, cx + rx * 0.45]) out += bugLeg(ctx, [[x, cy + ry * 0.5], [x + 10, cy + ry * 0.85], [x + 8, -2]], 3.4, legCol);
  // head
  const r = 26 * K.head * ctx.sz.head;
  const hx = cx + rx * 0.9 + r * 0.25, hy = cy + ry * 0.05;
  if (F.has('pincers')) {
    for (const side of [-1, 1]) out += part(ctx, tube(bez([hx + r * 0.6, hy + side * r * 0.3], [hx + r * 1.4, hy + side * r * 0.5], [hx + r * 1.6, hy - r * 0.2 * side], [hx + r * 1.3, hy - side * r * 0.05], 6), [r * 0.26, r * 0.08]), { fill: 'ac', line: c.accentLine });
  }
  const head = bugHead(ctx, hx, hy, r, { fill: lady ? '#26222a' : 'ac', line: lady ? '#0e0c10' : c.accentLine, antennae: 'club', antLen: 0.8, turn: 0.3 });
  out += head.svg;
  if (lady) for (const side of [-1, 1]) out += `<circle cx="${f(hx + side * r * 0.62 + r * 0.05)}" cy="${f(hy - r * 0.55)}" r="${f(r * 0.14)}" fill="#fff"/>`;
  if (F.has('horns')) out += part(ctx, tube(bez([hx + r * 0.1, hy - r * 0.8], [hx + r * 0.3, hy - r * 1.4], [hx + r * 0.7, hy - r * 1.7], [hx + r * 0.9, hy - r * 1.5], 6), [r * 0.32, r * 0.08]), { fill: 'ac', line: c.accentLine });
  return { svg: out, anchors: { head: [hx, hy], headR: r, mouth: head.mouth, top: Math.min(head.top, cy - ry), ground: 0 } };
}

function butterfly(ctx, moth) {
  const K = ctx.K, c = ctx.c;
  const s = K.body;
  const cx = 0, cy = -100;
  let out = '';
  const wingA = def(ctx, (id) => radial(id, lighten(c.body, 0.35), c.body, darken(c.body, 0.2), { cx: 0.3, cy: 0.4, r: 0.9, fx: 0.25, fy: 0.35 }));
  const edge = moth ? darken(c.body, 0.4) : c.accent;
  const line = darken(c.accent, 0.3);
  for (const side of [-1, 1]) {
    const up = moth
      ? smooth([[cx + side * 4, cy - 6], [cx + side * 30 * s, cy - 50 * s], [cx + side * 86 * s, cy - 58 * s], [cx + side * 92 * s, cy - 40 * s], [cx + side * 70 * s, cy - 4 * s], [cx + side * 8, cy + 4]])
      : smooth([[cx + side * 4, cy - 6], [cx + side * 22 * s, cy - 60 * s], [cx + side * 62 * s, cy - 76 * s], [cx + side * 88 * s, cy - 58 * s], [cx + side * 80 * s, cy - 16 * s], [cx + side * 8, cy + 2]]);
    const lo = moth
      ? smooth([[cx + side * 6, cy], [cx + side * 56 * s, cy + 4 * s], [cx + side * 62 * s, cy + 30 * s], [cx + side * 30 * s, cy + 40 * s], [cx + side * 6, cy + 16]])
      : smooth([[cx + side * 6, cy], [cx + side * 58 * s, cy + 6 * s], [cx + side * 64 * s, cy + 38 * s], [cx + side * 40 * s, cy + 58 * s], [cx + side * 18 * s, cy + 52 * s], [cx + side * 6, cy + 20]]);
    // decorations
    let decoU = '', decoL = '';
    const P = ctx.pattern;
    if (moth) {
      decoU += `<path d="M${f(cx + side * 20 * s)} ${f(cy - 30 * s)}Q${f(cx + side * 50 * s)} ${f(cy - 34 * s)} ${f(cx + side * 80 * s)} ${f(cy - 36 * s)}" stroke="${edge}" stroke-width="3" fill="none" opacity=".5"/><circle cx="${f(cx + side * 56 * s)}" cy="${f(cy - 30 * s)}" r="${f(7 * s)}" fill="${c.accent}" stroke="${c.belly}" stroke-width="2"/>`;
      decoL += `<circle cx="${f(cx + side * 34 * s)}" cy="${f(cy + 20 * s)}" r="${f(5 * s)}" fill="${c.accent}" opacity=".7"/>`;
    } else {
      decoU += `<path d="${noBB(() => smooth([[cx + side * 30 * s, cy - 70 * s], [cx + side * 70 * s, cy - 82 * s], [cx + side * 100 * s, cy - 56 * s], [cx + side * 86 * s, cy - 10 * s], [cx + side * 72 * s, cy - 24 * s], [cx + side * 72 * s, cy - 56 * s], [cx + side * 50 * s, cy - 64 * s]]))}" fill="${edge}"/>`;
      for (const [px, py] of [[78, -50], [82, -36], [70, -62], [76, -22]]) decoU += `<circle cx="${f(cx + side * px * s)}" cy="${f(cy + py * s)}" r="${f(2.8 * s)}" fill="#fff"/>`;
      if (P === 'rings' || P === 'spots' || P === 'rosettes' || P === 'none') {
        decoL += `<circle cx="${f(cx + side * 40 * s)}" cy="${f(cy + 30 * s)}" r="${f(9 * s)}" fill="${edge}"/><circle cx="${f(cx + side * 40 * s)}" cy="${f(cy + 30 * s)}" r="${f(5.5 * s)}" fill="${c.belly}"/><circle cx="${f(cx + side * 40 * s)}" cy="${f(cy + 30 * s)}" r="${f(2.8 * s)}" fill="#1e1a22"/>`;
      }
      if (P === 'stripes' || P === 'bands') {
        decoU += `<path d="M${f(cx + side * 20 * s)} ${f(cy - 50 * s)}L${f(cx + side * 56 * s)} ${f(cy - 20 * s)}M${f(cx + side * 40 * s)} ${f(cy - 64 * s)}L${f(cx + side * 70 * s)} ${f(cy - 40 * s)}" stroke="${edge}" stroke-width="${f(6 * s)}" stroke-linecap="round"/>`;
      }
      decoL += `<path d="${noBB(() => smooth([[cx + side * 50 * s, cy + 50 * s], [cx + side * 66 * s, cy + 36 * s], [cx + side * 62 * s, cy + 56 * s]]))}" fill="${edge}" opacity=".8"/>`;
      decoU += `<path d="M${f(cx + side * 8)} ${f(cy - 4)}L${f(cx + side * 50 * s)} ${f(cy - 54 * s)}M${f(cx + side * 8)} ${f(cy - 2)}L${f(cx + side * 70 * s)} ${f(cy - 30 * s)}" stroke="${line}" stroke-width="1.2" opacity=".35"/>`;
    }
    const wings = part(ctx, lo, { fill: `url(#${wingA})`, line, pat: true, inner: decoL }) + part(ctx, up, { fill: `url(#${wingA})`, line, pat: true, inner: decoU });
    out += G(ctx, 'flapx', [cx, cy], [0.55, 1.6, 0], `<g>${wings}</g>`);
  }
  // body
  const bodyCol = moth ? 'be' : '#2e2a30';
  const bd = moth ? smooth(fuzzPts(ellPts(cx, cy + 16, 10 * s, 34 * s, 10), 2, 2)) : smooth(ellPts(cx, cy + 14, 7 * s, 34 * s, 10));
  let segs = '';
  for (let i = 0; i < 5; i++) segs += `M${f(cx - 8)} ${f(cy + 14 + i * 8)}q8 3 16 0`;
  out += part(ctx, bd, { fill: bodyCol, line: moth ? c.bellyLine : '#141016', inner: `<path d="${segs}" stroke="${moth ? c.bellyLine : '#4a4450'}" stroke-width="1.2" fill="none" opacity=".6"/>` });
  const r = 22 * K.head * ctx.sz.head;
  const head = bugHead(ctx, cx, cy - 20 - r * 0.5, r, { fill: moth ? 'be' : '#3a3440', line: moth ? c.bellyLine : '#141016', antennae: moth ? 'feather' : 'club', antLen: 1.1, turn: 0, eyeK: 0.32 });
  out += head.svg;
  return { svg: out, anchors: { head: [cx, cy - 20 - r * 0.5], headR: r, mouth: head.mouth, top: head.top, ground: 0 } };
}

function bee(ctx) {
  const K = ctx.K, c = ctx.c;
  const s = K.body * ctx.sz.chunk;
  const rx = 42 * s, ry = 34 * s;
  const cx = -8, cy = -100;
  let out = '';
  const wg = wingGrad(ctx, '#cfe9ff', 0.5);
  // back wing
  out += G(ctx, 'flap', [cx + 6, cy - ry * 0.7], [-28, 9, 0.5], `<path d="${smooth([[cx + 6, cy - ry * 0.7], [cx - 30 * s, cy - ry * 1.9], [cx - 6 * s, cy - ry * 2.1], [cx + 14, cy - ry * 0.9]])}" fill="url(#${wg})" stroke="#7aa8d0" stroke-width="1.6"/>`);
  // stinger
  out += `<path d="M${f(cx - rx * 0.95)} ${f(cy + 4)}l-14 4l14 6Z" fill="#3a3238" stroke="#1a1418" stroke-width="1.2" stroke-linejoin="round"/>`;
  // legs
  for (const x of [cx - rx * 0.3, cx + rx * 0.05, cx + rx * 0.4]) out += bugLeg(ctx, [[x, cy + ry * 0.7], [x + 4, cy + ry * 1.1], [x - 2, cy + ry * 1.4]], 3, '#3a3238');
  // fuzzy body with bands
  const pts = fuzzPts(ellPts(cx, cy, rx, ry, 14), 2.2, 2);
  const bd = smooth(pts);
  let bands = '';
  const bcol = luminance(c.accent) < 0.25 ? c.accent : '#2a2228';
  for (const bx of [-0.55, -0.1, 0.35]) bands += `<path d="M${f(cx + rx * bx - 7)} ${f(cy - ry * 1.2)}q-6 ${f(ry * 1.2)} 0 ${f(ry * 2.4)}h${f(15 * s)}q-6 ${f(-ry * 1.2)} 0 ${f(-ry * 2.4)}Z" fill="${bcol}"/>`;
  out += part(ctx, bd, { fill: 'b', inner: bands + `<ellipse cx="${f(cx)}" cy="${f(cy + ry * 0.8)}" rx="${f(rx)}" ry="${f(ry * 0.35)}" fill="url(#${ctx.u}be)" opacity=".6"/>`, shade: true });
  // front wing
  out += G(ctx, 'flap', [cx + 10, cy - ry * 0.75], [-32, 9, 0], `<path d="${smooth([[cx + 10, cy - ry * 0.75], [cx - 14 * s, cy - ry * 2.2], [cx + 18 * s, cy - ry * 2.3], [cx + 22, cy - ry * 0.9]])}" fill="url(#${wg})" stroke="#7aa8d0" stroke-width="1.6"/>`);
  const r = 28 * K.head * ctx.sz.head;
  const hx = cx + rx * 0.95 + r * 0.25, hy = cy - ry * 0.15;
  const head = bugHead(ctx, hx, hy, r, { fill: bcol === c.accent ? 'ac' : '#3a3238', line: '#1a1418', antennae: 'knob', antLen: 0.85, turn: 0.25 });
  out += head.svg;
  return { svg: out, anchors: { head: [hx, hy], headR: r, mouth: head.mouth, top: Math.min(head.top, cy - ry * 2.2), ground: 0 } };
}

function ant(ctx) {
  const K = ctx.K, c = ctx.c;
  const s = K.body * ctx.sz.chunk;
  const cy = -34 * K.leg - 14;
  let out = '';
  const gx = -48 * s, tx = -6 * s;
  // far legs
  for (const [x, k] of [[tx - 6, -1], [tx + 2, 0], [tx + 8, 1]]) out += bugLeg(ctx, [[x + 4, cy + 6], [x + 10 + k * 10, cy - 8], [x + 16 + k * 18, -3]], 2.6);
  // gaster
  out += part(ctx, smooth(ellPts(gx, cy - 4, 32 * s, 24 * s, 14, null, -0.25)), { fill: 'b', pat: true, shade: true });
  // waist + thorax
  out += part(ctx, smooth(ellPts(tx, cy - 2, 16 * s, 10 * s, 10, null, -0.3)), { fill: 'b', shade: true });
  for (const [x, k] of [[tx - 8, -1], [tx, 0], [tx + 6, 1]]) out += bugLeg(ctx, [[x, cy + 4], [x + k * 12 - 4, cy - 12], [x + k * 20 - 6, -2]], 3);
  const r = 30 * K.head * ctx.sz.head;
  const hx = tx + 22 * s + r * 0.6, hy = cy - 20;
  for (const side of [-1, 1]) out += `<path d="M${f(hx + r * 0.6)} ${f(hy + r * 0.55)}q${f(r * 0.3)} ${f(side * 4)} ${f(r * 0.35)} ${f(r * 0.2)}" stroke="${c.line}" stroke-width="3.4" fill="none" stroke-linecap="round"/>`;
  const head = bugHead(ctx, hx, hy, r, { antennae: 'knob', antLen: 0.9, turn: 0.3 });
  out += head.svg;
  return { svg: out, anchors: { head: [hx, hy], headR: r, mouth: head.mouth, top: head.top, ground: 0 } };
}

function dragonfly(ctx) {
  const K = ctx.K, c = ctx.c;
  const s = K.body;
  const cx = 10, cy = -104;
  let out = '';
  const wg = wingGrad(ctx, mix(c.accent, '#cfe9ff', 0.5), 0.45);
  const wing = (ang, len, ph) => {
    const p = [cx - 6, cy - 6];
    const tip = [p[0] + Math.cos(ang) * len, p[1] + Math.sin(ang) * len];
    const nrm = [-Math.sin(ang) * 11 * s, Math.cos(ang) * 11 * s];
    const d = smooth([p, [lerp(p[0], tip[0], 0.5) + nrm[0], lerp(p[1], tip[1], 0.5) + nrm[1]], tip, [lerp(p[0], tip[0], 0.6) - nrm[0] * 0.6, lerp(p[1], tip[1], 0.6) - nrm[1] * 0.6]]);
    let veins = `M${f(p[0])} ${f(p[1])}L${f(tip[0])} ${f(tip[1])}`;
    return G(ctx, 'flap', p, [14, 7, ph], `<path d="${d}" fill="url(#${wg})" stroke="${darken(c.accent, 0.2)}" stroke-width="1.4"/><path d="${veins}" stroke="${darken(c.accent, 0.2)}" stroke-width="1" opacity=".5"/>`);
  };
  out += wing(-2.3, 72 * s, 0.3) + wing(-0.8, 72 * s, 0.6);
  // abdomen
  const ap = bez([cx - 10, cy + 2], [cx - 40, cy + 4], [cx - 70, cy + 10], [cx - 96 * s, cy + 18], 10);
  const ad = tube(ap, [11 * s, 5 * s]);
  out += part(ctx, ad, { fill: 'b', shade: true, inner: ringsAlong(ctx, ad, ap, (t) => 11 - t * 6, 8, c.accent, 0.25) });
  out += part(ctx, smooth(ellPts(cx, cy, 16 * s, 13 * s, 10)), { fill: 'b', shade: true });
  out += wing(-2.7, 66 * s, 0) + wing(-0.4, 66 * s, 0.9);
  for (const k of [0, 1]) out += bugLeg(ctx, [[cx + k * 6, cy + 10], [cx + 6 + k * 6, cy + 20], [cx + k * 4, cy + 28]], 2.2);
  const r = 26 * K.head * ctx.sz.head;
  const hx = cx + 16 * s + r * 0.6, hy = cy - 4;
  const head = bugHead(ctx, hx, hy, r, { antennae: 'none', eyeK: 0.42, turn: 0.2 });
  out += head.svg;
  return { svg: out, anchors: { head: [hx, hy], headR: r, mouth: head.mouth, top: Math.min(head.top, cy - 72 * s), ground: 0 } };
}

function mantis(ctx) {
  const K = ctx.K, c = ctx.c;
  const s = K.body;
  let out = '';
  const base = [-10, -46 * K.leg];
  // walking legs (far)
  out += bugLeg(ctx, [[base[0] + 4, base[1]], [base[0] + 30, base[1] - 20], [base[0] + 40, -2]], 3);
  out += bugLeg(ctx, [[base[0] - 6, base[1] + 2], [base[0] - 30, base[1] - 14], [base[0] - 44, -2]], 3);
  // abdomen (leaf-like) going back-down
  const ap = bez(base, [base[0] - 30, base[1] + 4], [base[0] - 60, base[1] + 6], [base[0] - 84 * s, base[1] + 20], 8);
  const ad = tube(ap, (t) => (14 + 14 * Math.sin(t * Math.PI * 0.9)) * s);
  let seg = '';
  for (let i = 2; i < 8; i++) seg += `M${f(ap[i][0])} ${f(ap[i][1] - 12)}q-3 12 0 24`;
  out += part(ctx, ad, { fill: 'b', shade: true, pat: true, inner: `<path d="${seg}" stroke="${c.line}" stroke-width="1" opacity=".3" fill="none"/>` });
  // folded wings
  out += part(ctx, tube(bez([base[0], base[1] - 6], [base[0] - 30, base[1] - 6], [base[0] - 60, base[1] - 2], [base[0] - 78 * s, base[1] + 8], 6), [16 * s, 6 * s]), { fill: mix(c.body, c.belly, 0.4), line: c.line, sw: 1.4 });
  // thorax upright
  const tp = bez(base, [base[0] + 8, base[1] - 24], [base[0] + 14, base[1] - 48], [base[0] + 18, base[1] - 70 * s], 6);
  out += part(ctx, tube(tp, [14 * s, 10 * s]), { fill: 'b', shade: true });
  out += bugLeg(ctx, [[base[0], base[1] + 2], [base[0] + 20, base[1] - 10], [base[0] + 26, -2]], 3.2);
  out += bugLeg(ctx, [[base[0] - 4, base[1] + 4], [base[0] - 20, base[1] - 4], [base[0] - 30, -2]], 3.2);
  // raptorial forelegs folded (praying)
  const sh = tp[3];
  for (const k of [0, 1]) {
    const col = k ? 'b' : 'bd';
    out += part(ctx, tube([[sh[0], sh[1]], [sh[0] + 22 * s, sh[1] + 12], [sh[0] + 26 * s, sh[1] - 4]], [9 * s, 8 * s]), { fill: col });
    out += part(ctx, tube([[sh[0] + 26 * s, sh[1] - 4], [sh[0] + 20 * s, sh[1] - 20], [sh[0] + 14 * s, sh[1] - 26]], [8 * s, 5 * s]), { fill: col });
  }
  // triangular head
  const r = 28 * K.head * ctx.sz.head;
  const e = tp[tp.length - 1];
  const hx = e[0] + 6, hy = e[1] - r * 0.6;
  for (const side of [-1, 1]) out += antenna(ctx, hx + side * r * 0.3, hy - r * 0.6, [hx + side * r * 1.1 - r * 0.2, hy - r * 2], 'none');
  out += part(ctx, smooth([[hx - r * 1.05, hy - r * 0.45], [hx, hy - r * 0.8], [hx + r * 1.05, hy - r * 0.45], [hx + r * 0.25, hy + r * 0.75], [hx - r * 0.25, hy + r * 0.75]]), { fill: 'b', shade: true });
  const fc = face(ctx, { x: hx, y: hy, r, turn: 0, eyeR: r * 0.32, gap: r * 0.6, eyeY: -r * 0.3, mouthY: r * 0.42, mouthW: r * 0.26 });
  out += fc.svg;
  return { svg: out, anchors: { head: [hx, hy], headR: r, mouth: fc.mouth, top: hy - r * 2, ground: 0 } };
}

function grasshopper(ctx) {
  const K = ctx.K, c = ctx.c;
  const s = K.body * ctx.sz.chunk;
  const cy = -40 * K.leg - 6;
  let out = '';
  // far legs
  out += bugLeg(ctx, [[0, cy + 6], [8, cy + 18], [6, -2]], 2.6);
  // body
  const bp = bez([30 * s, cy - 6], [0, cy - 2], [-40 * s, cy + 2], [-74 * s, cy + 8], 8);
  const bd = tube(bp, (t) => (26 - t * 12) * s);
  let seg = '';
  for (let i = 3; i < 9; i++) seg += `M${f(bp[i][0])} ${f(bp[i][1] - 10)}q-3 10 0 20`;
  out += part(ctx, bd, { fill: 'b', pat: true, shade: true, inner: `<path d="${seg}" stroke="${c.line}" stroke-width="1" opacity=".3" fill="none"/>` });
  // folded wing
  out += part(ctx, tube(bez([20 * s, cy - 16], [-10, cy - 20], [-40, cy - 14], [-80 * s, cy - 4], 6), [12 * s, 5 * s]), { fill: mix(c.body, c.accent, 0.4), line: c.line, sw: 1.4 });
  // big jumping hind leg: thigh up-back, shin down
  const hip = [-22 * s, cy + 2];
  const knee = [-58 * s, cy - 34 * s];
  out += part(ctx, tube([hip, [(hip[0] + knee[0]) / 2, (hip[1] + knee[1]) / 2 - 4], knee], [18 * s, 8 * s]), { fill: 'b', shade: true, pat: true });
  out += bugLeg(ctx, [knee, [knee[0] - 6, knee[1] + 20], [-66 * s, -2]], 3.4);
  // front legs
  for (const x of [14, 26]) out += bugLeg(ctx, [[x * s, cy + 6], [x * s + 8, cy + 18], [x * s + 4, -2]], 3);
  const r = 30 * K.head * ctx.sz.head;
  const hx = 36 * s + r * 0.6, hy = cy - 16;
  const head = bugHead(ctx, hx, hy, r, { antennae: 'none', turn: 0.3 });
  out += antenna(ctx, hx - r * 0.1, hy - r * 0.8, [hx - r * 1.2, hy - r * 2.6], 'none') + antenna(ctx, hx + r * 0.3, hy - r * 0.8, [hx + r * 0.2, hy - r * 2.8], 'none');
  out += head.svg;
  return { svg: out, anchors: { head: [hx, hy], headR: r, mouth: head.mouth, top: hy - r * 2.6, ground: 0 } };
}

/* ------------------------------------------------------------------ arachnids */
export function arachnid(ctx) {
  return ctx.variant === 'scorpion' ? scorpion(ctx) : spider(ctx);
}

function spider(ctx) {
  const K = ctx.K, c = ctx.c, F = ctx.F;
  const s = K.body * ctx.sz.chunk;
  const fuzzy = F.has('fluffy') || ctx.sp.size === 'medium' || ctx.sp.size === 'large';
  const cx = 0, cy = -62 * K.leg - 10;
  let out = '';
  const legCol = mix(c.body, c.accent, 0.3);
  // abdomen behind/top
  const ab = fuzzy ? smooth(fuzzPts(ellPts(cx, cy - 30 * s, 42 * s, 34 * s, 14), 2.6, 2)) : smooth(ellPts(cx, cy - 30 * s, 42 * s, 34 * s, 14));
  out += part(ctx, ab, { fill: 'b', pat: true, shade: true });
  // 8 legs
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const a = -0.5 + i * 0.42;
      const x0 = cx + side * 14 * s, y0 = cy + 6 + i * 3;
      const knee = [x0 + side * (40 + i * 4) * s, y0 - (36 - i * 10) * s];
      const foot = [x0 + side * (60 + i * 6) * s - side * i * 6, -2];
      out += G(ctx, 'wag', [x0, y0], [3, 1.2, i * 0.8 + (side > 0 ? 0 : 1.5)], bugLeg(ctx, [[x0, y0], knee, foot], fuzzy ? 6 : 4.4, legCol));
    }
  }
  // cephalothorax / face
  const r = 30 * K.head * ctx.sz.head;
  const hx = cx, hy = cy + 6;
  out += part(ctx, fuzzy ? smooth(fuzzPts(ellPts(hx, hy, r, r * 0.92, 12), 1.8, 2)) : smooth(ellPts(hx, hy, r, r * 0.92, 12)), { fill: 'b', shade: true });
  // small extra eyes
  for (const side of [-1, 1]) for (const k of [0, 1]) out += `<circle cx="${f(hx + side * r * (0.22 + k * 0.3))}" cy="${f(hy - r * 0.62 + k * 0.08 * r)}" r="${f(r * 0.08)}" fill="#1a1420"/><circle cx="${f(hx + side * r * (0.22 + k * 0.3) - 1)}" cy="${f(hy - r * 0.64 + k * 0.08 * r)}" r="${f(r * 0.03)}" fill="#fff"/>`;
  const fc = face(ctx, { x: hx, y: hy, r, turn: 0, eyeR: r * 0.27, gap: r * 0.36, eyeY: -r * 0.08, mouthY: r * 0.42, mouthW: r * 0.28 });
  out += fc.svg;
  for (const side of [-1, 1]) out += `<path d="M${f(hx + side * r * 0.22)} ${f(hy + r * 0.62)}q${f(side * r * 0.08)} ${f(r * 0.18)} ${f(-side * r * 0.04)} ${f(r * 0.28)}" stroke="${darken(c.body, 0.5)}" stroke-width="3.4" fill="none" stroke-linecap="round"/>`;
  return { svg: out, anchors: { head: [hx, hy], headR: r, mouth: fc.mouth, top: cy - 64 * s, ground: 0 } };
}

function scorpion(ctx) {
  const K = ctx.K, c = ctx.c;
  const s = K.body * ctx.sz.chunk;
  const cy = -24 * K.leg - 10;
  let out = '';
  // tail curling up over the back
  const tp = bez([-36 * s, cy], [-80 * s, cy - 10], [-76 * s, cy - 86 * s], [-20 * s, cy - 96 * s], 9);
  const td = tube(tp, (t) => (18 - t * 8) * s);
  out += G(ctx, 'wag', tp[0], [4, 0.7, 0], part(ctx, td, { fill: 'b', shade: true, inner: ringsAlong(ctx, td, tp, () => 18, 6, darken(c.body, 0.2), 0.15) })
    + part(ctx, smooth([[tp[9][0] - 4, tp[9][1] - 6], [tp[9][0] + 14 * s, tp[9][1] - 4], [tp[9][0] + 22 * s, tp[9][1] + 10 * s], [tp[9][0] + 10 * s, tp[9][1] + 6], [tp[9][0] - 2, tp[9][1] + 8]]), { fill: 'ac', line: c.accentLine }));
  // legs
  for (let i = 0; i < 4; i++) {
    const x = -24 * s + i * 13 * s;
    out += bugLeg(ctx, [[x + 4, cy + 4], [x - 6, cy + 14], [x - 12, -2]], 3);
    out += bugLeg(ctx, [[x, cy + 6], [x + 10, cy + 16], [x + 6, -2]], 3.2);
  }
  // body segments
  out += part(ctx, smooth(ellPts(-8 * s, cy, 40 * s, 17 * s, 14)), { fill: 'b', shade: true, pat: true, inner: `<path d="M${f(-30 * s)} ${f(cy - 16)}v32M${f(-18 * s)} ${f(cy - 17)}v34M${f(-6 * s)} ${f(cy - 17)}v34" stroke="${darken(c.body, 0.3)}" stroke-width="1.4" opacity=".5"/>` });
  // pincers
  for (const [side, fill] of [[-1, 'bd'], [1, 'b']]) {
    const sx = 22 * s, sy = cy + side * 4;
    const arm = [[sx, sy], [sx + 22 * s, sy + 12 + side * 4], [sx + 42 * s, sy - 4 + side * 4]];
    out += part(ctx, tube(arm, [9 * s, 7 * s]), { fill });
    const px = sx + 52 * s, py = sy - 8 + side * 6;
    out += G(ctx, 'wag', [px - 8, py], [8, 0.9, side > 0 ? 0 : 1], part(ctx, smooth([[px - 12 * s, py - 4], [px + 4 * s, py - 16 * s], [px + 18 * s, py - 12 * s], [px + 6 * s, py - 4], [px + 16 * s, py + 4], [px + 2 * s, py + 10 * s], [px - 12 * s, py + 6]]), { fill: 'ac', line: c.accentLine }));
  }
  const r = 26 * K.head * ctx.sz.head;
  const hx = 34 * s, hy = cy - 12;
  out += part(ctx, smooth(ellPts(hx, hy, r, r * 0.85, 12)), { fill: 'b', shade: true });
  const fc = face(ctx, { x: hx, y: hy, r, turn: 0.25, eyeR: r * 0.28, gap: r * 0.4, mouthY: r * 0.42, mouthW: r * 0.28 });
  out += fc.svg;
  return { svg: out, anchors: { head: [hx, hy], headR: r, mouth: fc.mouth, top: cy - 100 * s, ground: 0 } };
}
