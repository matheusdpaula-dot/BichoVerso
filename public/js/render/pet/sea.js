// Crustaceans (crab, lobster, shrimp), mollusks (snail, octopus, squid, bivalve), cnidarians (jellyfish, anemone),
// echinoderms (starfish, urchin) and worms (earthworm).
import { f, smooth, smoothOpen, ell, ellPts, tube, noBB, part, G, paint, mix, darken, lighten, face, eye, gloss, def, radial, linear, stroke, babyCurl } from './kit.js';
import { fuzzPts, tubePart, ringsAlong } from './mammal.js';
import { bez, lerp, rot, bbAdd, clamp } from '../util.js';

const CY = -95;

function stalkEye(ctx, x, y, tip, r) {
  const c = ctx.c;
  let s = `<path d="M${f(x)} ${f(y)}Q${f((x + tip[0]) / 2)} ${f((y + tip[1]) / 2 + 4)} ${f(tip[0])} ${f(tip[1])}" stroke="${c.line}" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M${f(x)} ${f(y)}Q${f((x + tip[0]) / 2)} ${f((y + tip[1]) / 2 + 4)} ${f(tip[0])} ${f(tip[1])}" stroke="${c.body}" stroke-width="4.4" fill="none" stroke-linecap="round"/>`;
  s += `<circle cx="${f(tip[0])}" cy="${f(tip[1])}" r="${f(r * 1.12)}" fill="#fff" stroke="${c.line}" stroke-width="1.6"/>`;
  s += eye(ctx, tip[0], tip[1], r, { side: tip[0] > x ? 1 : -1, lid: '#fff' });
  bbAdd(tip[0], tip[1] - r * 1.2);
  return s;
}

function claw(ctx, x, y, size, side, fill = 'b') {
  const s = size;
  const d1 = smooth([[x - s * 0.5, y + s * 0.1], [x - s * 0.55, y - s * 0.6], [x - s * 0.1, y - s * 1.05], [x + s * 0.35, y - s * 0.95], [x + s * 0.15, y - s * 0.45], [x + s * 0.45, y - s * 0.2], [x + s * 0.4, y + s * 0.3], [x, y + s * 0.45]]);
  const pinch = smooth([[x + s * 0.05, y - s * 0.35], [x + s * 0.6, y - s * 0.75], [x + s * 0.72, y - s * 0.5], [x + s * 0.3, y - s * 0.2]]);
  const t = (d) => (side < 0 ? `<g transform="translate(${f(2 * x)} 0) scale(-1 1)">${d}</g>` : d);
  return t(part(ctx, pinch, { fill }) + part(ctx, d1, { fill, shade: true }) + gloss(ctx, x - s * 0.25, y - s * 0.55, s * 0.15, s * 0.25, -20, 0.6));
}

export function crustacean(ctx) {
  switch (ctx.variant) {
    case 'lobster': return lobster(ctx);
    case 'shrimp': return shrimp(ctx);
    default: return crab(ctx);
  }
}

function crab(ctx) {
  const K = ctx.K, c = ctx.c;
  const s = K.body * ctx.sz.chunk;
  const W = 52 * s, H = 32 * s;
  const cx = 0, cy = -H - 18 * K.leg;
  let out = '';
  // legs (3 per side)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const x0 = cx + side * W * (0.55 + i * 0.12), y0 = cy + H * (0.2 + i * 0.15);
      const knee = [x0 + side * (24 - i * 2) * s, y0 - 10 * s + i * 4];
      const foot = [x0 + side * (34 + i * 2) * s, -2];
      out += G(ctx, 'wag', [x0, y0], [4, 1.5, i + (side > 0 ? 0 : 1)], part(ctx, tube([[x0, y0], knee, foot], [9 * s, 4 * s]), { fill: 'bd' }));
    }
  }
  // arms + claws raised
  for (const side of [-1, 1]) {
    const ax = cx + side * W * 0.6, ay = cy - H * 0.1;
    const cxw = cx + side * W * 1.05, cyw = cy - H * 1.1;
    const g = part(ctx, tube([[ax, ay], [ax + side * 18 * s, ay - 2], [cxw, cyw + 14 * s]], [11 * s, 9 * s]), { fill: 'b' }) + claw(ctx, cxw, cyw, 30 * s, side);
    out += G(ctx, 'wag', [ax, ay], [side * 6, 0.8, side > 0 ? 0 : 1.2], g);
  }
  // eye stalks
  const er = 11 * s * K.eye;
  const eyesSvg = stalkEye(ctx, cx - W * 0.28, cy - H * 0.7, [cx - W * 0.36, cy - H * 1.55], er) + stalkEye(ctx, cx + W * 0.28, cy - H * 0.7, [cx + W * 0.36, cy - H * 1.55], er);
  out += eyesSvg;
  // carapace
  const d = smooth([[cx - W, cy - H * 0.1], [cx - W * 0.7, cy - H * 0.9], [cx, cy - H * 1.05], [cx + W * 0.7, cy - H * 0.9], [cx + W, cy - H * 0.1], [cx + W * 0.6, cy + H * 0.75], [cx, cy + H * 0.9], [cx - W * 0.6, cy + H * 0.75]]);
  out += part(ctx, d, { fill: 'b', pat: true, shade: true, inner: `<ellipse cx="${cx}" cy="${f(cy + H * 0.8)}" rx="${f(W * 0.8)}" ry="${f(H * 0.4)}" fill="url(#${ctx.u}be)" opacity=".7"/>` });
  out += gloss(ctx, cx - W * 0.35, cy - H * 0.55, W * 0.28, H * 0.12, -10, 0.6);
  // face on the carapace (mouth + cheeks)
  const fc = face(ctx, { x: cx, y: cy, r: H, turn: 0, eyeR: 0.001, gap: W * 0.4, mouthY: H * 0.22, mouthW: H * 0.45, glasses: false });
  out += fc.svg.replace(/<g data-a="blink"[^]*?<\/g>/g, '');
  return { svg: out, anchors: { head: [cx, cy - H * 0.4], headR: H, mouth: fc.mouth, top: cy - H * 1.9, ground: 0 } };
}

function lobster(ctx) {
  const K = ctx.K, c = ctx.c;
  const s = K.body * ctx.sz.chunk;
  const cx = 0, cy = -62 * K.leg - 30;
  let out = '';
  // tail (segmented, curling down to the ground) with fan
  const tp = bez([cx, cy + 22 * s], [cx + 2, cy + 50 * s], [cx - 4, cy + 70 * s], [cx - 2, -18], 6);
  for (let i = tp.length - 1; i >= 1; i--) {
    const p = tp[i];
    out += part(ctx, ell(p[0], p[1], (22 - i * 1.6) * s, 8 * s), { fill: 'b', shade: true });
  }
  const e = tp[tp.length - 1];
  out += part(ctx, smooth([[e[0], e[1] + 2], [e[0] - 22 * s, e[1] + 14], [e[0] - 8 * s, e[1] + 18], [e[0], e[1] + 14], [e[0] + 8 * s, e[1] + 18], [e[0] + 22 * s, e[1] + 14]]), { fill: 'ac', line: c.accentLine });
  // walking legs
  for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
    const y0 = cy + 10 + i * 8;
    out += part(ctx, tube([[cx + side * 18 * s, y0], [cx + side * 36 * s, y0 + 10], [cx + side * 44 * s, y0 + 30 + i * 6]], [6 * s, 3 * s]), { fill: 'bd' });
  }
  // antennae
  for (const side of [-1, 1]) {
    const a = bez([cx + side * 8, cy - 30 * s], [cx + side * 30, cy - 90 * s], [cx + side * 70, cy - 100 * s], [cx + side * 88 * s, cy - 70 * s], 8);
    out += G(ctx, 'wag', a[0], [5, 0.6, side > 0 ? 0 : 1], `<path d="${smoothOpen(a)}" stroke="${c.line}" stroke-width="4" fill="none" stroke-linecap="round"/><path d="${smoothOpen(a)}" stroke="${c.body}" stroke-width="2" fill="none" stroke-linecap="round"/>`);
  }
  // big claws
  for (const side of [-1, 1]) {
    const ax = cx + side * 20 * s, ay = cy - 6;
    const cxw = cx + side * 60 * s, cyw = cy - 30 * s;
    out += G(ctx, 'wag', [ax, ay], [side * 6, 0.7, side > 0 ? 0 : 1], part(ctx, tube([[ax, ay], [ax + side * 26 * s, ay + 14], [cxw, cyw + 18 * s]], [12 * s, 10 * s]), { fill: 'b' }) + claw(ctx, cxw, cyw, 34 * s, side));
  }
  // carapace/head
  const r = 34 * K.head * ctx.sz.head;
  out += part(ctx, smooth(ellPts(cx, cy, r * 0.95, r * 1.05, 14, (a) => 1 + 0.08 * Math.sin(a))), { fill: 'b', pat: true, shade: true });
  out += part(ctx, smooth([[cx - 6, cy - r * 0.9], [cx, cy - r * 1.4], [cx + 6, cy - r * 0.9]]), { fill: 'b' });
  const fc = face(ctx, { x: cx, y: cy - r * 0.05, r, turn: 0, eyeR: r * 0.28, gap: r * 0.38, mouthY: r * 0.45, mouthW: r * 0.3 });
  out += fc.svg;
  return { svg: out, anchors: { head: [cx, cy], headR: r, mouth: fc.mouth, top: cy - 100 * s, ground: 0 } };
}

function shrimp(ctx) {
  const K = ctx.K, c = ctx.c;
  const s = K.body;
  const cx = 0, cy = CY;
  let out = '';
  // C-shaped body: head right-top, tail curling down-left
  const pts = [];
  for (let i = 0; i <= 12; i++) {
    const a = -0.35 + (i / 12) * Math.PI * 1.15;
    pts.push([cx + Math.cos(a) * 42 * s, cy + Math.sin(a) * 36 * s - 6]);
  }
  // pts[0] at right-top (head), go clockwise to bottom-left (tail)
  const wf = (t) => (34 - t * 22) * s;
  // swimmerets
  for (let i = 2; i < 9; i++) {
    const p = pts[i];
    const dir = [p[0] - cx, p[1] - cy + 6], L = Math.hypot(...dir);
    out += G(ctx, 'wag', p, [10, 3, i * 0.5], `<path d="M${f(p[0])} ${f(p[1])}l${f((dir[0] / L) * 18)} ${f((dir[1] / L) * 18)}" stroke="${darken(c.body, 0.2)}" stroke-width="3" stroke-linecap="round"/>`);
  }
  const d = tube(pts, wf);
  let segs = '';
  for (let i = 3; i < 12; i++) {
    const p = pts[i], q = pts[i + 1];
    const dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy) || 1, hw = wf(i / 12) / 2;
    segs += `M${f(p[0] - (dy / L) * hw)} ${f(p[1] + (dx / L) * hw)}L${f(p[0] + (dy / L) * hw)} ${f(p[1] - (dx / L) * hw)}`;
  }
  const tl = pts[12];
  out += part(ctx, smooth([[tl[0] + 6, tl[1] - 4], [tl[0] - 18 * s, tl[1] - 8], [tl[0] - 24 * s, tl[1] + 6], [tl[0] - 14 * s, tl[1] + 16], [tl[0] + 4, tl[1] + 8]]), { fill: 'ac', line: c.accentLine });
  out += part(ctx, d, { fill: 'b', pat: true, shade: true, inner: `<path d="${segs}" stroke="${c.line}" stroke-width="1.4" opacity=".4"/>` });
  // antennae
  const hp = pts[0];
  for (const k of [0, 1]) {
    const a = bez([hp[0] + 10, hp[1] - 10], [hp[0] + 40, hp[1] - 60 + k * 10], [hp[0] - 20, hp[1] - 80], [hp[0] - 60 * s - k * 10, hp[1] - 66 + k * 14], 8);
    out += G(ctx, 'wag', a[0], [6, 0.7, k], `<path d="${smoothOpen(a)}" stroke="${c.line}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`);
  }
  const r = 26 * K.head;
  const hx = hp[0] + 4, hy = hp[1] - 4;
  out += part(ctx, smooth([[hx - r * 0.8, hy - r * 0.5], [hx + r * 0.4, hy - r * 0.95], [hx + r * 1.5, hy - r * 0.75], [hx + r * 0.6, hy - r * 0.45], [hx + r * 0.9, hy + r * 0.3], [hx - r * 0.2, hy + r * 0.85], [hx - r, hy + r * 0.3]]), { fill: 'b', shade: true });
  const fc = face(ctx, { x: hx, y: hy, r, turn: 0.3, eyeR: r * 0.3, gap: r * 0.36, mouthY: r * 0.45, mouthW: r * 0.28 });
  out += fc.svg;
  return { svg: out, anchors: { head: [hx, hy], headR: r, mouth: fc.mouth, top: hy - 70, ground: 0, swim: true } };
}

/* ------------------------------------------------------------------ mollusks */
export function mollusk(ctx) {
  switch (ctx.variant) {
    case 'octopus': return octopus(ctx);
    case 'squid': return squid(ctx);
    case 'bivalve': return bivalve(ctx);
    default: return snail(ctx);
  }
}

function snail(ctx) {
  const K = ctx.K, c = ctx.c;
  const s = K.body * ctx.sz.chunk;
  let out = '';
  // foot / body
  const fd = smooth([[-70 * s, -2], [-60 * s, -16 * s], [10 * s, -22 * s], [40 * s, -30 * s], [56 * s, -64 * s], [74 * s, -78 * s], [92 * s, -62 * s], [88 * s, -28 * s], [70 * s, -4], [0, 1]]);
  out += part(ctx, fd, { fill: 'be', line: c.bellyLine, shade: true, inner: `<path d="M${f(-60 * s)} -6H${f(60 * s)}" stroke="#fff" stroke-width="3" opacity=".35"/>` });
  // shell spiral
  const shellCol = c.accent;
  const sid = def(ctx, (id) => radial(id, lighten(c.body, 0.3), c.body, darken(c.body, 0.3)));
  const scx = -10 * s, scy = -60 * s, R = 52 * s;
  out += part(ctx, smooth(ellPts(scx, scy, R, R * 0.95, 16)), { fill: `url(#${sid})`, line: c.line, pat: true, shade: true });
  let sp = '';
  for (let i = 0; i <= 40; i++) {
    const a = i * 0.32, rr = R * 0.9 * (1 - i / 44);
    sp += `${i ? 'L' : 'M'}${f(scx + Math.cos(a + 2.6) * rr + (i / 40) * 6)} ${f(scy + Math.sin(a + 2.6) * rr * 0.95)}`;
  }
  out += `<path d="${sp}" fill="none" stroke="${shellCol}" stroke-width="${f(7 * s)}" stroke-linecap="round" stroke-linejoin="round" opacity=".85"/><path d="${sp}" fill="none" stroke="${lighten(shellCol, 0.4)}" stroke-width="${f(2 * s)}" stroke-linecap="round" opacity=".6"/>`;
  out += gloss(ctx, scx - R * 0.4, scy - R * 0.5, R * 0.3, R * 0.13, -35, 0.7);
  // eye stalks + face on the head
  const hx = 76 * s, hy = -60 * s;
  const er = 9 * s * K.eye;
  out += stalkEyeSnail(ctx, hx - 4, hy - 14, [hx - 14 * s, hy - 52 * s], er) + stalkEyeSnail(ctx, hx + 8, hy - 14, [hx + 16 * s, hy - 54 * s], er);
  const fc = face(ctx, { x: hx, y: hy, r: 18 * s, turn: 0.2, eyeR: 0.001, mouthY: 10 * s, mouthW: 9 * s, glasses: false });
  out += fc.svg.replace(/<g data-a="blink"[^]*?<\/g>/g, '');
  return { svg: out, anchors: { head: [hx, hy - 20], headR: 22, mouth: fc.mouth, top: hy - 64 * s, ground: 0 } };
}

function stalkEyeSnail(ctx, x, y, tip, r) {
  const c = ctx.c;
  return G(ctx, 'wag', [x, y], [6, 0.5, x * 0.1], `<path d="M${f(x)} ${f(y)}L${f(tip[0])} ${f(tip[1])}" stroke="${c.bellyLine}" stroke-width="8" stroke-linecap="round"/><path d="M${f(x)} ${f(y)}L${f(tip[0])} ${f(tip[1])}" stroke="${c.belly}" stroke-width="5.4" stroke-linecap="round"/>` + eye(ctx, tip[0], tip[1], r, { side: 1, lid: c.belly }));
}

function arm(ctx, base, ang, len, w0, curl, ph, suckers = true) {
  const c = ctx.c;
  const pts = [];
  const n = 12;
  let a = ang, x = base[0], y = base[1];
  const step = len / n;
  for (let i = 0; i <= n; i++) {
    pts.push([x, y]);
    a += curl * (i / n) * 0.45;
    x += Math.cos(a) * step; y += Math.sin(a) * step;
  }
  const wf = (t) => w0 * (1 - t * 0.8);
  const d = tube(pts, wf);
  let sk = '';
  if (suckers) for (let i = 3; i < n; i += 2) sk += `<circle cx="${f(pts[i][0] + Math.cos(ang + Math.PI / 2) * wf(i / n) * 0.18)}" cy="${f(pts[i][1] + 2)}" r="${f(wf(i / n) * 0.18)}" fill="${c.bellyL}" stroke="${c.bellyLine}" stroke-width=".8"/>`;
  return G(ctx, 'wag', base, [9, 0.6, ph], part(ctx, d, { fill: 'b', pat: true }) + sk);
}

function octopus(ctx) {
  const K = ctx.K, c = ctx.c;
  const s = K.body * ctx.sz.chunk;
  const cx = 0, cy = CY - 18;
  let out = '';
  const R = 44 * s * K.head;
  // 8 arms: 4 behind (darker), 4 in front
  const back = [[-0.3, -2.4], [0.25, 2.2], [-0.12, -1.6], [0.08, 1.6]];
  for (let i = 0; i < 4; i++) out += `<g opacity=".92">${arm(ctx, [cx + (i - 1.5) * 16 * s, cy + R * 0.55], Math.PI / 2 + back[i][0] * 2.4, 64 * s, 16 * s, back[i][1], i * 0.7, false)}</g>`.replace(/url\(#([a-z0-9]+)b\)/, 'url(#$1bd)');
  const front = [[-1.2, -2.6], [-0.45, -1.8], [0.45, 1.8], [1.2, 2.6]];
  for (let i = 0; i < 4; i++) out += arm(ctx, [cx + front[i][0] * 18 * s, cy + R * 0.6], Math.PI / 2 + front[i][0] * 0.45, 60 * s, 18 * s, front[i][1], i * 0.9 + 0.4);
  // mantle (head)
  const md = smooth([[cx - R * 0.95, cy + R * 0.35], [cx - R * 1.0, cy - R * 0.45], [cx - R * 0.6, cy - R * 1.2], [cx, cy - R * 1.38], [cx + R * 0.6, cy - R * 1.2], [cx + R * 1.0, cy - R * 0.45], [cx + R * 0.95, cy + R * 0.35], [cx + R * 0.5, cy + R * 0.75], [cx - R * 0.5, cy + R * 0.75]]);
  out += part(ctx, md, { fill: 'b', pat: true, shade: true });
  out += gloss(ctx, cx - R * 0.4, cy - R * 0.85, R * 0.32, R * 0.14, -30, 0.65);
  const fc = face(ctx, { x: cx, y: cy, r: R, turn: 0, eyeR: R * 0.27, gap: R * 0.42, eyeY: R * 0.02, mouthY: R * 0.45, mouthW: R * 0.3 });
  out += fc.svg + babyCurl(ctx, cx, cy - R * 1.35, R * 0.3);
  return { svg: out, anchors: { head: [cx, cy], headR: R, mouth: fc.mouth, top: cy - R * 1.4, ground: 0, swim: true } };
}

function squid(ctx) {
  const K = ctx.K, c = ctx.c;
  const s = K.body * ctx.sz.chunk;
  const cx = 0, cy = CY - 10;
  let out = '';
  const W = 30 * s, H = 62 * s;
  // arms below
  for (let i = 0; i < 6; i++) out += arm(ctx, [cx + (i - 2.5) * 8 * s, cy + H * 0.45], Math.PI / 2 + (i - 2.5) * 0.18, 40 * s, 10 * s, (i - 2.5) * 0.6, i * 0.6, false);
  for (const side of [-1, 1]) {
    const p = bez([cx + side * 6, cy + H * 0.45], [cx + side * 20, cy + H * 1.2], [cx + side * 4, cy + H * 1.4], [cx + side * 26 * s, cy + H * 1.6], 8);
    out += G(ctx, 'wag', p[0], [6, 0.5, side], part(ctx, tube(p, [6, 4]), { fill: 'b' }) + part(ctx, ell(p[8][0], p[8][1], 7 * s, 10 * s), { fill: 'b' }));
  }
  // fins on top
  out += G(ctx, 'flapx', [cx, cy - H * 0.7], [0.2, 1.2, 0], part(ctx, smooth([[cx, cy - H * 1.05], [cx - W * 1.5, cy - H * 0.55], [cx - W * 0.6, cy - H * 0.35], [cx, cy - H * 0.45], [cx + W * 0.6, cy - H * 0.35], [cx + W * 1.5, cy - H * 0.55]]), { fill: 'ac', line: c.accentLine }));
  // mantle
  out += part(ctx, smooth([[cx, cy - H * 1.1], [cx + W * 0.85, cy - H * 0.4], [cx + W * 1.0, cy + H * 0.25], [cx + W * 0.6, cy + H * 0.5], [cx - W * 0.6, cy + H * 0.5], [cx - W * 1.0, cy + H * 0.25], [cx - W * 0.85, cy - H * 0.4]]), { fill: 'b', pat: true, shade: true });
  const fc = face(ctx, { x: cx, y: cy + H * 0.15, r: W * 1.1, turn: 0, eyeR: W * 0.34, gap: W * 0.5, mouthY: W * 0.5, mouthW: W * 0.32 });
  out += fc.svg;
  return { svg: out, anchors: { head: [cx, cy + H * 0.1], headR: W, mouth: fc.mouth, top: cy - H * 1.1, ground: 0, swim: true } };
}

function bivalve(ctx) {
  const K = ctx.K, c = ctx.c;
  const s = K.body * ctx.sz.chunk;
  const cx = 0, cy = -46 * s;
  const W = 66 * s, H = 50 * s;
  const open = ctx.face.mouth === 'open' || ctx.face.mouth === 'o' || ctx.face.mouth === 'yawn' ? 0.42 : ctx.lie ? 0.08 : 0.3;
  let out = '';
  const ridges = (top) => {
    let r = '';
    for (let i = -4; i <= 4; i++) r += `M${f(cx)} ${f(top ? cy + 6 : cy + 10)}L${f(cx + i * W * 0.22)} ${f(top ? cy - H : cy + H * 0.6)}`;
    return `<path d="${r}" stroke="${darken(c.body, 0.25)}" stroke-width="2" opacity=".5"/>`;
  };
  // bottom shell
  const bot = smooth([[cx - W, cy - 2], [cx - W * 0.8, cy + H * 0.35], [cx, cy + H * 0.62], [cx + W * 0.8, cy + H * 0.35], [cx + W, cy - 2]]);
  out += part(ctx, bot, { fill: 'b', pat: true, shade: true, inner: ridges(false) });
  // inside (pearl + soft body)
  out += `<path d="M${f(cx - W * 0.92)} ${f(cy)}Q${f(cx)} ${f(cy + H * 0.25)} ${f(cx + W * 0.92)} ${f(cy)}Q${f(cx)} ${f(cy - H * open * 1.4)} ${f(cx - W * 0.92)} ${f(cy)}Z" fill="#5a2a3a"/>`;
  out += part(ctx, ell(cx, cy - H * 0.05, W * 0.55, H * Math.max(0.12, open * 0.55)), { fill: 'be', line: c.bellyLine });
  if (open > 0.25) out += `<circle cx="${f(cx + W * 0.42)}" cy="${f(cy - 2)}" r="${f(8 * s)}" fill="url(#${ctx.u}iv)" stroke="#c8c0d0" stroke-width="1"/><circle cx="${f(cx + W * 0.42 - 2.5)}" cy="${f(cy - 5)}" r="2.4" fill="#fff"/>`;
  const fc = face(ctx, { x: cx, y: cy - H * 0.08, r: H * 0.55, turn: 0, eyeR: H * 0.15 * (open > 0.2 ? 1 : 0.8), gap: H * 0.32, eyeY: -H * 0.02, mouthY: H * 0.12, mouthW: H * 0.14 });
  out += fc.svg;
  // top shell rotated open (hinge at back)
  const top = smooth([[cx - W, cy], [cx - W * 0.85, cy - H * 0.6], [cx - W * 0.3, cy - H], [cx, cy - H * 1.05], [cx + W * 0.3, cy - H], [cx + W * 0.85, cy - H * 0.6], [cx + W, cy]]);
  out += `<g transform="translate(0 ${f(-H * open * 0.9)}) rotate(${f(-open * 18)} ${f(cx - W)} ${f(cy)})">${part(ctx, top, { fill: 'b', pat: true, shade: true, inner: ridges(true) })}${gloss(ctx, cx - W * 0.4, cy - H * 0.65, W * 0.25, H * 0.12, -25, 0.6)}</g>`;
  bbAdd(cx, cy - H * 1.05 - H * open);
  return { svg: out, anchors: { head: [cx, cy - H * 0.1], headR: H * 0.6, mouth: fc.mouth, top: cy - H * (1.1 + open), ground: 0 } };
}

/* ------------------------------------------------------------------ cnidarians */
export function cnidarian(ctx) {
  return ctx.variant === 'anemone' ? anemone(ctx) : jellyfish(ctx);
}

function jellyfish(ctx) {
  const K = ctx.K, c = ctx.c;
  const s = K.body * ctx.sz.chunk;
  const cx = 0, cy = CY - 30;
  const W = 54 * s, H = 44 * s;
  const glow = ctx.F.has('glow');
  const bid = def(ctx, (id) => `<radialGradient id="${id}" cx=".4" cy=".3" r=".8" fx=".35" fy=".25"><stop offset="0" stop-color="${lighten(c.body, 0.5)}" stop-opacity=".95"/><stop offset=".6" stop-color="${c.body}" stop-opacity=".82"/><stop offset="1" stop-color="${darken(c.body, 0.2)}" stop-opacity=".75"/></radialGradient>`);
  let out = '';
  if (glow) {
    const gid = def(ctx, (id) => `<radialGradient id="${id}"><stop offset="0" stop-color="${lighten(c.body, 0.4)}" stop-opacity=".6"/><stop offset="1" stop-color="${c.body}" stop-opacity="0"/></radialGradient>`);
    out += G(ctx, 'glow', [cx, cy], [0.35, 0.6, 0], `<ellipse cx="${cx}" cy="${f(cy + 10)}" rx="${f(W * 1.6)}" ry="${f(H * 2.4)}" fill="url(#${gid})"/>`);
  }
  // long tentacles
  const long = ctx.F.has('tentacles-long') ? 1.5 : 1;
  for (let i = 0; i < 7; i++) {
    const x0 = cx + (i - 3) * W * 0.26;
    const pts = [];
    for (let k = 0; k <= 10; k++) pts.push([x0 + Math.sin(k * 0.9 + i) * 6 * s, cy + H * 0.1 + k * 9 * s * long]);
    out += G(ctx, 'wag', [x0, cy + H * 0.1], [5, 0.6, i * 0.7], `<path d="${smoothOpen(pts)}" stroke="${mix(c.accent, c.body, 0.3)}" stroke-width="${f(3.2 * s)}" fill="none" stroke-linecap="round" opacity=".85"/>`);
  }
  // oral arms (frilly)
  for (const side of [-1, 1]) {
    const pts = [];
    for (let k = 0; k <= 8; k++) pts.push([cx + side * (8 + Math.sin(k * 1.2) * 6) * s, cy + H * 0.15 + k * 8 * s]);
    out += G(ctx, 'wag', [cx, cy + H * 0.2], [4, 0.5, side], part(ctx, smooth(fuzzPts(pts.concat(pts.slice().reverse().map(([x, y]) => [x + side * 10 * s, y])), 2, 1)), { fill: `url(#${bid})`, line: darken(c.body, 0.3), sw: 1.4 }));
  }
  // bell with frilly rim
  const rim = [];
  for (let i = 0; i <= 12; i++) rim.push([cx + W - (i / 12) * 2 * W, cy + H * 0.2 + (i % 2 ? 6 : 0) * s]);
  const bell = smooth([[cx - W, cy + H * 0.15], [cx - W * 0.95, cy - H * 0.55], [cx - W * 0.5, cy - H], [cx, cy - H * 1.08], [cx + W * 0.5, cy - H], [cx + W * 0.95, cy - H * 0.55], [cx + W, cy + H * 0.15], ...rim.slice(1, -1)]);
  out += G(ctx, 'pulse', [cx, cy], [0.05, 0.9, 0], part(ctx, bell, { fill: `url(#${bid})`, line: darken(c.body, 0.35), inner: `<path d="M${f(cx - W * 0.7)} ${f(cy - H * 0.1)}Q${f(cx)} ${f(cy - H * 0.35)} ${f(cx + W * 0.7)} ${f(cy - H * 0.1)}" stroke="${c.accent}" stroke-width="3" fill="none" opacity=".45"/>` + (ctx.patOn ? `<path d="${bell}" fill="url(#${ctx.u}pt)" opacity=".5"/>` : '') }) + gloss(ctx, cx - W * 0.45, cy - H * 0.7, W * 0.3, H * 0.15, -30, 0.8));
  const fc = face(ctx, { x: cx, y: cy - H * 0.35, r: H * 0.8, turn: 0, eyeR: H * 0.2, gap: H * 0.4, mouthY: H * 0.32, mouthW: H * 0.22 });
  out += fc.svg + babyCurl(ctx, cx, cy - H * 1.05, H * 0.3);
  return { svg: out, anchors: { head: [cx, cy - H * 0.35], headR: H, mouth: fc.mouth, top: cy - H * 1.1, ground: 0, swim: true } };
}

function anemone(ctx) {
  const K = ctx.K, c = ctx.c;
  const s = K.body * ctx.sz.chunk;
  const cx = 0, base = -2;
  const W = 40 * s, H = 64 * s;
  let out = '';
  // tentacles crown (back row then front row)
  const tent = (i, n, row) => {
    const a = -Math.PI + (i / (n - 1)) * Math.PI;
    const x0 = cx + Math.cos(a) * W * 0.9, y0 = base - H + Math.sin(a) * 8 * s;
    const tip = [x0 + Math.cos(a) * 40 * s * (row ? 0.8 : 1), y0 + Math.sin(a) * 46 * s - 10 * s];
    const pts = bez([x0, y0], [lerp(x0, tip[0], 0.3) + 6, lerp(y0, tip[1], 0.4)], [lerp(x0, tip[0], 0.7) - 6, lerp(y0, tip[1], 0.7)], tip, 6);
    const col = row ? 'ac' : mix(c.accent, '#ffffff', 0.25);
    return G(ctx, 'wag', [x0, y0], [10, 0.5, i * 0.6 + row], part(ctx, tube(pts, [9 * s, 6 * s]), { fill: col, line: c.accentLine, sw: 1.6 }) + `<circle cx="${f(tip[0])}" cy="${f(tip[1])}" r="${f(4 * s)}" fill="${lighten(c.accent, 0.5)}"/>`);
  };
  for (let i = 0; i < 9; i++) out += tent(i, 9, 0);
  // column
  const col = smooth([[cx - W * 0.85, base], [cx - W * 0.7, base - H * 0.5], [cx - W, base - H], [cx + W, base - H], [cx + W * 0.7, base - H * 0.5], [cx + W * 0.85, base]]);
  let stripes = '';
  for (let i = -2; i <= 2; i++) stripes += `M${f(cx + i * W * 0.32)} ${f(base)}L${f(cx + i * W * 0.4)} ${f(base - H)}`;
  out += part(ctx, col, { fill: 'b', pat: true, shade: true, inner: `<path d="${stripes}" stroke="${c.bellyL}" stroke-width="3" opacity=".35"/>` });
  out += part(ctx, ell(cx, base - H, W, 9 * s), { fill: 'be', line: c.bellyLine });
  for (let i = 0; i < 7; i++) out += tent(i, 7, 1);
  const fc = face(ctx, { x: cx, y: base - H * 0.5, r: W, turn: 0, eyeR: W * 0.24, gap: W * 0.4, mouthY: W * 0.4, mouthW: W * 0.3 });
  out += fc.svg;
  return { svg: out, anchors: { head: [cx, base - H * 0.5], headR: W, mouth: fc.mouth, top: base - H - 56 * s, ground: 0 } };
}

/* ------------------------------------------------------------------ echinoderms */
export function echinoderm(ctx) {
  return ctx.variant === 'urchin' ? urchin(ctx) : starfish(ctx);
}

function starfish(ctx) {
  const K = ctx.K, c = ctx.c;
  const s = K.body * ctx.sz.chunk;
  const cx = 0, cy = -78 * s;
  const R = 78 * s, r0 = 30 * s;
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
    const rr = i % 2 ? r0 : R;
    pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * (i % 2 ? 1 : 1)]);
  }
  // round the arm tips: add side points near each tip
  const rounded = [];
  for (let i = 0; i < 10; i++) {
    if (i % 2 === 0) {
      const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
      rounded.push([cx + Math.cos(a - 0.12) * R * 0.92, cy + Math.sin(a - 0.12) * R * 0.92]);
      rounded.push(pts[i]);
      rounded.push([cx + Math.cos(a + 0.12) * R * 0.92, cy + Math.sin(a + 0.12) * R * 0.92]);
    } else rounded.push(pts[i]);
  }
  const d = smooth(rounded, 0.8);
  let dots = '';
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i / 5) * Math.PI * 2;
    for (let k = 1; k <= 3; k++) dots += `<circle cx="${f(cx + Math.cos(a) * (r0 + k * 14 * s))}" cy="${f(cy + Math.sin(a) * (r0 + k * 14 * s))}" r="${f((4 - k * 0.6) * s)}" fill="${c.accentL}" stroke="${c.accent}" stroke-width="1"/>`;
  }
  let out = part(ctx, d, { fill: 'b', pat: true, shade: true, inner: dots });
  const fc = face(ctx, { x: cx, y: cy + 4, r: r0 * 1.2, turn: 0, eyeR: r0 * 0.36, gap: r0 * 0.5, mouthY: r0 * 0.55, mouthW: r0 * 0.4 });
  out += fc.svg;
  return { svg: G(ctx, 'sway', [cx, -2], [3, 0.4, 0], out), anchors: { head: [cx, cy], headR: r0 * 1.2, mouth: fc.mouth, top: cy - R, ground: 0 } };
}

function urchin(ctx) {
  const K = ctx.K, c = ctx.c;
  const s = K.body * ctx.sz.chunk;
  const R = 44 * s;
  const cx = 0, cy = -R - 4;
  let out = '';
  let sp = '';
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * Math.PI * 2 + (i % 2) * 0.08;
    const L = R * (i % 2 ? 1.75 : 1.55);
    if (Math.sin(a) > 0.6) continue;
    const x1 = cx + Math.cos(a) * L, y1 = cy + Math.sin(a) * L;
    sp += `M${f(cx + Math.cos(a) * R * 0.8)} ${f(cy + Math.sin(a) * R * 0.8)}L${f(x1)} ${f(y1)}`;
    bbAdd(x1, y1);
  }
  out += G(ctx, 'pulse', [cx, cy], [0.03, 0.6, 0], `<path d="${sp}" stroke="${c.accentLine}" stroke-width="5" stroke-linecap="round"/><path d="${sp}" stroke="${c.accent}" stroke-width="3" stroke-linecap="round"/>`);
  out += part(ctx, smooth(ellPts(cx, cy, R, R * 0.92, 16)), { fill: 'b', pat: true, shade: true });
  const fc = face(ctx, { x: cx, y: cy + 2, r: R * 0.8, turn: 0, eyeR: R * 0.24, gap: R * 0.36, mouthY: R * 0.4, mouthW: R * 0.28 });
  out += fc.svg;
  return { svg: out, anchors: { head: [cx, cy], headR: R * 0.8, mouth: fc.mouth, top: cy - R * 1.7, ground: 0 } };
}

/* ------------------------------------------------------------------ worm */
export function worm(ctx) {
  const K = ctx.K, c = ctx.c;
  const s = K.body * ctx.sz.chunk;
  // arch from the ground: tail on the left, head raised on the right
  const pts = bez([-90 * s, -10], [-50 * s, -12], [-50 * s, -90 * s], [0, -80 * s], 10).concat(bez([0, -80 * s], [40 * s, -72 * s], [36 * s, -40 * s], [52 * s, -40 * s], 6).slice(1));
  const n = pts.length;
  const wf = (t) => (t < 0.1 ? 14 + t * 80 : 22) * s;
  const d = tube(pts, wf);
  let out = part(ctx, d, { fill: 'b', shade: true, inner: ringsAlong(ctx, d, pts, wf, 14, darken(c.body, 0.12), 0.12) + `<path d="${noBB(() => tube(pts.slice(9, 13), [26 * s, 26 * s]))}" fill="${lighten(c.body, 0.25)}" opacity=".9"/>` });
  const e = pts[n - 1];
  const r = 26 * K.head * s;
  const hx = e[0] + 8 * s, hy = e[1] - 6;
  out += part(ctx, smooth(ellPts(hx, hy, r, r * 0.95, 12)), { fill: 'b', shade: true });
  const fc = face(ctx, { x: hx, y: hy, r, turn: 0.2, eyeR: r * 0.3, gap: r * 0.4, mouthY: r * 0.45, mouthW: r * 0.32 });
  out += fc.svg + babyCurl(ctx, hx, hy - r * 0.9, r * 0.35);
  // a little dirt mound where the tail goes in
  out += `<path d="M${f(-110 * s)} 0Q${f(-90 * s)} -16 ${f(-70 * s)} 0Z" fill="#8a5a34" stroke="#5a3a20" stroke-width="1.6"/><circle cx="${f(-96 * s)}" cy="-6" r="2" fill="#5a3a20"/>`;
  return { svg: G(ctx, 'sway', [0, 0], [2, 0.5, 0], out), anchors: { head: [hx, hy], headR: r, mouth: fc.mouth, top: Math.min(hy - r, -90 * s), ground: 0 } };
}
