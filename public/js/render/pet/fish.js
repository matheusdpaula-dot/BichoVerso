// Fish (generic, streamlined, shark, eel, ray, puffer, seahorse, angler) and marine mammals.
import { f, smooth, smoothOpen, ell, ellPts, tube, noBB, part, G, paint, mix, darken, lighten, face, profileFace, gloss, def, radial, linear, whiskers, mouth, eye } from './kit.js';
import { mHead, fuzzPts, tubePart, ringsAlong, tusks } from './mammal.js';
import { bez, lerp, rot, bbAdd } from '../util.js';

const CY = -95; // swimmers are drawn around this height

function finFill(ctx) {
  const c = ctx.c;
  const col = mix(c.body, c.accent, 0.45);
  return { id: def(ctx, (id) => radial(id, lighten(col, 0.3), col, darken(col, 0.25), { o0: 0.95, o2: 0.9 })), col, line: darken(col, 0.45) };
}

function fin(ctx, d, ff, rays = '') {
  return part(ctx, d, { fill: `url(#${ff.id})`, line: ff.line, sw: 1.8, inner: rays ? `<path d="${rays}" stroke="${ff.line}" stroke-width="1.1" fill="none" opacity=".45"/>` : undefined });
}

function raysFan(ox, oy, pts) {
  return pts.map((p) => `M${f(ox)} ${f(oy)}L${f(p[0])} ${f(p[1])}`).join('');
}

function glowDots(ctx, pts, r = 3) {
  if (!ctx.F.has('glow')) return '';
  const id = def(ctx, (i) => `<radialGradient id="${i}"><stop offset="0" stop-color="#fffbd0"/><stop offset=".35" stop-color="#9ff6ff" stop-opacity=".9"/><stop offset="1" stop-color="#5ae0ff" stop-opacity="0"/></radialGradient>`);
  return G(ctx, 'glow', [0, 0], [0.35, 0.7, 0], pts.map(([x, y]) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r * 2.4)}" fill="url(#${id})"/>`).join(''));
}

export function fish(ctx) {
  switch (ctx.variant) {
    case 'eel': return eel(ctx);
    case 'ray': return ray(ctx);
    case 'puffer': return puffer(ctx);
    case 'seahorse': return seahorse(ctx);
    case 'angler': return angler(ctx);
    default: return bodyFish(ctx);
  }
}

/* generic / streamlined / shark */
function bodyFish(ctx) {
  const v = ctx.variant;
  const K = ctx.K, c = ctx.c, F = ctx.F;
  const s = K.body * ctx.sz.chunk;
  const rx = (v === 'shark' ? 66 : v === 'streamlined' ? 60 : 48) * s;
  const ry = (v === 'shark' ? 27 : v === 'streamlined' ? 26 : 36) * s;
  const cx = 6, cy = CY;
  const ff = finFill(ctx);
  let out = '';
  // body outline
  const pts = v === 'generic'
    ? [[cx + rx, cy + ry * 0.05], [cx + rx * 0.72, cy - ry * 0.72], [cx + rx * 0.1, cy - ry], [cx - rx * 0.55, cy - ry * 0.62], [cx - rx * 0.95, cy - ry * 0.12], [cx - rx * 0.95, cy + ry * 0.12], [cx - rx * 0.55, cy + ry * 0.6], [cx + rx * 0.1, cy + ry * 0.95], [cx + rx * 0.72, cy + ry * 0.68]]
    : [[cx + rx * 1.02, cy + ry * 0.12], [cx + rx * 0.75, cy - ry * 0.62], [cx + rx * 0.15, cy - ry], [cx - rx * 0.5, cy - ry * 0.6], [cx - rx * 0.98, cy - ry * 0.1], [cx - rx * 0.98, cy + ry * 0.1], [cx - rx * 0.5, cy + ry * 0.55], [cx + rx * 0.15, cy + ry * 0.95], [cx + rx * 0.75, cy + ry * 0.7]];
  const bodyD = smooth(pts);
  const tailX = cx - rx * 0.92;
  // tail fin
  let tail;
  if (v === 'shark') {
    tail = smooth([[tailX + 6, cy - 4], [tailX - 18 * s, cy - 30 * s], [tailX - 34 * s, cy - 50 * s], [tailX - 28 * s, cy - 18 * s], [tailX - 22 * s, cy + 6 * s], [tailX - 26 * s, cy + 26 * s], [tailX - 8 * s, cy + 10 * s], [tailX + 6, cy + 5]], 0.9);
  } else if (v === 'streamlined') {
    tail = smooth([[tailX + 6, cy - 3], [tailX - 16 * s, cy - 20 * s], [tailX - 30 * s, cy - 38 * s], [tailX - 22 * s, cy - 12 * s], [tailX - 20 * s, cy], [tailX - 22 * s, cy + 12 * s], [tailX - 30 * s, cy + 38 * s], [tailX - 16 * s, cy + 20 * s], [tailX + 6, cy + 3]], 0.85);
  } else {
    const L = F.has('long-fins') ? 1.6 : 1;
    tail = smooth([[tailX + 8, cy - 4], [tailX - 18 * s * L, cy - 30 * s * L], [tailX - 30 * s * L, cy - 30 * s * L], [tailX - 20 * s * L, cy], [tailX - 30 * s * L, cy + 30 * s * L], [tailX - 18 * s * L, cy + 30 * s * L], [tailX + 8, cy + 4]]);
  }
  const tailRays = raysFan(tailX, cy, [[tailX - 26 * s, cy - 24 * s], [tailX - 22 * s, cy - 10 * s], [tailX - 22 * s, cy + 10 * s], [tailX - 26 * s, cy + 24 * s]]);
  out += G(ctx, 'wag', [tailX + 4, cy], [14, 1.6, 0], fin(ctx, tail, ff, v === 'shark' ? '' : tailRays));
  // dorsal fin
  let dorsal;
  if (v === 'shark' || F.has('dorsal-fin')) {
    dorsal = smooth([[cx - rx * 0.15, cy - ry * 0.85], [cx - rx * 0.05, cy - ry * 1.9], [cx + rx * 0.02, cy - ry * 1.95], [cx + rx * 0.22, cy - ry * 0.9]], 0.8);
  } else if (v === 'streamlined') {
    dorsal = smooth([[cx - rx * 0.25, cy - ry * 0.85], [cx - rx * 0.05, cy - ry * 1.55], [cx + rx * 0.15, cy - ry * 0.95]]);
  } else {
    const L = F.has('long-fins') ? 1.5 : 1;
    dorsal = smooth([[cx - rx * 0.62, cy - ry * 0.5], [cx - rx * 0.45, cy - ry * (1.3 + 0.3 * L)], [cx - rx * 0.05, cy - ry * (1.45 + 0.2 * L)], [cx + rx * 0.25, cy - ry * 0.9]]);
  }
  out += fin(ctx, dorsal, ff, v === 'shark' ? '' : raysFan(cx - rx * 0.1, cy - ry * 0.7, [[cx - rx * 0.45, cy - ry * 1.3], [cx - rx * 0.25, cy - ry * 1.45], [cx - rx * 0.05, cy - ry * 1.4]]));
  // pelvic / anal fins
  if (v !== 'shark') {
    out += fin(ctx, smooth([[cx - rx * 0.55, cy + ry * 0.5], [cx - rx * 0.62, cy + ry * 1.05], [cx - rx * 0.35, cy + ry * 0.95], [cx - rx * 0.25, cy + ry * 0.7]]), ff);
  } else {
    out += fin(ctx, smooth([[cx - rx * 0.5, cy + ry * 0.5], [cx - rx * 0.6, cy + ry * 0.95], [cx - rx * 0.4, cy + ry * 0.6]]), ff);
  }
  if (v === 'streamlined') {
    for (let i = 0; i < 4; i++) {
      const x = cx - rx * (0.55 + i * 0.1);
      out += `<path d="M${f(x)} ${f(cy - ry * (0.5 - i * 0.08))}l-4 -5l-2 5ZM${f(x)} ${f(cy + ry * (0.45 - i * 0.08))}l-4 5l-2 -5Z" fill="${mix(c.accent, '#f5d23a', 0.4)}" stroke="${ff.line}" stroke-width=".8"/>`;
    }
  }
  // body
  const bellyInner = `<ellipse cx="${f(cx + rx * 0.1)}" cy="${f(cy + ry * 0.75)}" rx="${f(rx * 0.95)}" ry="${f(ry * 0.62)}" fill="url(#${ctx.u}be)"/>`;
  out += part(ctx, bodyD, { fill: 'b', pat: true, inner: bellyInner + (v === 'shark' ? gillSlits(ctx, cx + rx * 0.45, cy, ry) : ''), shade: true });
  // gill arc + eye + mouth
  const ex = cx + rx * 0.58, ey = cy - ry * 0.22;
  if (v !== 'shark') out += `<path d="M${f(cx + rx * 0.38)} ${f(cy - ry * 0.55)}Q${f(cx + rx * 0.28)} ${f(cy)} ${f(cx + rx * 0.38)} ${f(cy + ry * 0.55)}" stroke="${c.line}" stroke-width="${f(1.8 * ctx.lw)}" fill="none" opacity=".55" stroke-linecap="round"/>`;
  // pectoral fin
  out += G(ctx, 'wag', [cx + rx * 0.3, cy + ry * 0.15], [18, 1.4, 0.3], fin(ctx, v === 'shark'
    ? smooth([[cx + rx * 0.35, cy + ry * 0.3], [cx + rx * 0.05, cy + ry * 1.2], [cx - rx * 0.05, cy + ry * 1.25], [cx + rx * 0.15, cy + ry * 0.35]], 0.8)
    : smooth([[cx + rx * 0.32, cy + ry * 0.1], [cx + rx * 0.05, cy + ry * 0.35], [cx + rx * 0.0, cy + ry * 0.6], [cx + rx * 0.2, cy + ry * 0.45], [cx + rx * 0.34, cy + ry * 0.28]]), ff));
  const eR = (v === 'shark' ? 0.36 : 0.3) * ry * (K.baby ? 1.1 : 1) + 2;
  const mx = cx + rx * (v === 'shark' ? 0.82 : 0.95), my = cy + ry * (v === 'shark' ? 0.4 : 0.22);
  out += profileFace(ctx, { x: ex, y: ey, eyeR: eR, mouth: [mx, my, ry * 0.26] });
  if (v === 'shark' && (ctx.face.mouth === 'open' || ctx.face.mouth === 'smile')) {
    for (let i = 0; i < 3; i++) out += `<path d="M${f(mx - ry * 0.22 - i * ry * 0.14)} ${f(my + 1 + i * 0.8)}l${f(ry * 0.05)} ${f(ry * 0.1)}l${f(ry * 0.05)} ${f(-ry * 0.1)}Z" fill="#fff" stroke="${c.eyeLine}" stroke-width=".6"/>`;
  }
  out += glowDots(ctx, [[cx - rx * 0.2, cy + ry * 0.3], [cx + rx * 0.1, cy + ry * 0.4], [cx - rx * 0.5, cy + ry * 0.2]]);
  return { svg: out, anchors: { head: [ex, ey], headR: ry * 0.8, mouth: [mx, my], top: cy - ry * 1.5, ground: 0, swim: true } };
}

function gillSlits(ctx, x, y, ry) {
  let d = '';
  for (let i = 0; i < 3; i++) d += `M${f(x - i * 6)} ${f(y - ry * 0.3)}q-3 ${f(ry * 0.3)} 0 ${f(ry * 0.6)}`;
  return `<path d="${d}" stroke="${ctx.c.line}" stroke-width="1.6" fill="none" opacity=".6" stroke-linecap="round"/>`;
}

function eel(ctx) {
  const K = ctx.K, c = ctx.c;
  const s = K.body;
  const pts = [];
  const n = 18;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    pts.push([-88 * s + t * 150 * s, CY + 10 + Math.sin(t * Math.PI * 2.1 + 0.6) * 20 * s * (0.4 + t * 0.6)]);
  }
  pts.reverse(); // head at the end → start at tail? keep head at right: reverse so pts[0] is the head
  const wf = (t) => (t < 0.12 ? 18 + t * 40 : 22 * (1 - t) + 4) * s;
  const ff = finFill(ctx);
  // dorsal ribbon fin
  const fpts = pts.map(([x, y], i) => [x, y - wf(i / n) * 0.42]);
  let out = '';
  out += part(ctx, tube(fpts.slice(2), (t) => (8 - t * 4) * s), { fill: `url(#${ff.id})`, line: ff.line, sw: 1.6 });
  const d = tube(pts, wf);
  out += part(ctx, d, { fill: 'b', pat: true, shade: true, inner: `<path d="${noBB(() => tube(pts.map(([x, y], i) => [x, y + wf(i / n) * 0.3]), (t) => wf(t) * 0.45))}" fill="url(#${ctx.u}be)"/>` });
  const [hx, hy] = pts[0];
  const ex = hx - 6 * s, ey = hy - 6 * s;
  out += profileFace(ctx, { x: ex, y: ey, eyeR: 8 * s + 2, mouth: [hx + 12 * s, hy + 5 * s, 8 * s] });
  // little pectoral
  out += fin(ctx, smooth([[hx - 14 * s, hy + 4], [hx - 22 * s, hy + 14 * s], [hx - 12 * s, hy + 10 * s]]), ff);
  return { svg: G(ctx, 'sway', [hx, hy], [4, 0.6, 0], out), anchors: { head: [ex, ey], headR: 16, mouth: [hx + 12 * s, hy + 5], top: CY - 40, ground: 0, swim: true } };
}

function ray(ctx) {
  const K = ctx.K, c = ctx.c;
  const s = K.body * ctx.sz.chunk;
  const cx = 0, cy = CY + 10;
  const W = 86 * s, H = 50 * s;
  let out = '';
  // tail with stinger
  const tp = bez([cx, cy + H * 0.5], [cx - 6, cy + H * 1.1], [cx + 10, cy + H * 1.5], [cx - 8, cy + H * 1.95], 8);
  out += G(ctx, 'wag', tp[0], [8, 0.8, 0], part(ctx, tube(tp, [9 * s, 2]), { fill: 'bd' }) + (ctx.F.has('stinger') || true ? `<path d="M${f(tp[5][0] - 5)} ${f(tp[5][1])}l-5 -6l8 2Z" fill="${c.accent}" stroke="${c.accentLine}" stroke-width="1"/>` : ''));
  // wings (two halves flap)
  for (const side of [-1, 1]) {
    const d = smooth([[cx, cy - H * 0.75], [cx + side * W * 0.45, cy - H * 0.55], [cx + side * W, cy - H * 0.05], [cx + side * W * 0.7, cy + H * 0.2], [cx + side * W * 0.3, cy + H * 0.45], [cx, cy + H * 0.55]], 0.95);
    out += G(ctx, 'flapy', [cx, cy], [0.18, 0.9, side > 0 ? 0 : 0], part(ctx, d, { fill: 'b', pat: true, shade: true, inner: `<ellipse cx="${f(cx + side * W * 0.35)}" cy="${f(cy + H * 0.15)}" rx="${f(W * 0.4)}" ry="${f(H * 0.3)}" fill="url(#${ctx.u}be)" opacity=".35"/>` }));
  }
  // center body bump
  out += part(ctx, smooth(ellPts(cx, cy - H * 0.05, W * 0.32, H * 0.6, 12)), { fill: 'b', pat: true, shade: true });
  const fc = face(ctx, { x: cx, y: cy - H * 0.15, r: H * 0.55, turn: 0, eyeR: H * 0.17, gap: H * 0.3, mouthY: H * 0.32, mouthW: H * 0.22 });
  out += fc.svg;
  return { svg: out, anchors: { head: [cx, cy - H * 0.15], headR: H * 0.5, mouth: fc.mouth, top: cy - H * 0.8, ground: 0, swim: true } };
}

function puffer(ctx) {
  const K = ctx.K, c = ctx.c;
  const R = 50 * K.body * ctx.sz.chunk;
  const cx = 0, cy = CY;
  const ff = finFill(ctx);
  let out = '';
  // tail
  out += G(ctx, 'wag', [cx - R * 0.9, cy], [16, 1.8, 0], fin(ctx, smooth([[cx - R * 0.85, cy - 4], [cx - R * 1.3, cy - R * 0.4], [cx - R * 1.35, cy + R * 0.4], [cx - R * 0.85, cy + 4]]), ff));
  // spikes
  let sp = '';
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2;
    const x0 = cx + Math.cos(a) * R * 0.92, y0 = cy + Math.sin(a) * R * 0.88;
    const x1 = cx + Math.cos(a) * R * 1.16, y1 = cy + Math.sin(a) * R * 1.12;
    const nx = -Math.sin(a) * 4, ny = Math.cos(a) * 4;
    sp += `M${f(x0 + nx)} ${f(y0 + ny)}L${f(x1)} ${f(y1)}L${f(x0 - nx)} ${f(y0 - ny)}`;
    bbAdd(x1, y1);
  }
  out += `<path d="${sp}" fill="${c.bellyD}" stroke="${c.line}" stroke-width="1.3" stroke-linejoin="round"/>`;
  out += part(ctx, smooth(ellPts(cx, cy, R, R * 0.94, 16)), { fill: 'b', pat: true, shade: true, inner: `<ellipse cx="${f(cx + R * 0.1)}" cy="${f(cy + R * 0.6)}" rx="${f(R * 0.85)}" ry="${f(R * 0.6)}" fill="url(#${ctx.u}be)"/>` });
  // dorsal & pectoral little fins
  out += fin(ctx, smooth([[cx - R * 0.25, cy - R * 0.9], [cx - R * 0.15, cy - R * 1.2], [cx + R * 0.1, cy - R * 0.95]]), ff);
  out += G(ctx, 'wag', [cx + R * 0.1, cy + R * 0.2], [22, 2.4, 0], fin(ctx, smooth([[cx + R * 0.12, cy + R * 0.1], [cx - R * 0.15, cy + R * 0.35], [cx + R * 0.05, cy + R * 0.42]]), ff));
  const fc = face(ctx, { x: cx + R * 0.3, y: cy - R * 0.08, r: R * 0.7, turn: 0.6, eyeR: R * 0.2, gap: R * 0.28, mouthY: R * 0.36, mouthW: R * 0.16, noMouth: true });
  out += fc.svg;
  const mx = cx + R * 0.92, my = cy + R * 0.18;
  out += `<ellipse cx="${f(mx)}" cy="${f(my)}" rx="${f(R * 0.09)}" ry="${f(ctx.face.mouth === 'open' || ctx.face.mouth === 'o' ? R * 0.11 : R * 0.07)}" fill="#c0506a" stroke="${c.eyeLine}" stroke-width="1.4"/>`;
  return { svg: out, anchors: { head: [cx + R * 0.3, cy - R * 0.1], headR: R * 0.7, mouth: [mx, my], top: cy - R * 1.15, ground: 0, swim: true } };
}

function seahorse(ctx) {
  const K = ctx.K, c = ctx.c;
  const s = K.body;
  const ff = finFill(ctx);
  let out = '';
  // spine centerline from head down to the tail curl
  const hx = 14, hy = CY - 58 * s;
  const spine = [...bez([hx - 8, hy + 10], [hx - 28 * s, hy + 40 * s], [hx - 6 * s, hy + 80 * s], [hx - 16 * s, hy + 112 * s], 10)];
  const e = spine[spine.length - 1];
  for (let i = 1; i <= 11; i++) {
    const a = Math.PI - i * 0.62, rr = (14 - i * 0.85) * s;
    spine.push([e[0] + 14 * s + Math.cos(a) * rr, e[1] + Math.sin(a) * rr]);
  }
  const wf = (t) => (t < 0.35 ? 22 + t * 30 : 32 * (1 - t) + 4) * s;
  // dorsal fin (flutters)
  const dp = spine[5];
  out += G(ctx, 'flapx', [dp[0] - 10, dp[1]], [0.3, 3, 0], fin(ctx, smooth([[dp[0] - 12, dp[1] - 12], [dp[0] - 28 * s, dp[1] - 4], [dp[0] - 26 * s, dp[1] + 14], [dp[0] - 12, dp[1] + 12]]), ff, raysFan(dp[0] - 10, dp[1], [[dp[0] - 26, dp[1] - 4], [dp[0] - 26, dp[1] + 6]])));
  const d = tube(spine, wf);
  let ridges = '';
  for (let i = 2; i < spine.length - 2; i++) {
    const p = spine[i], q = spine[i + 1];
    const dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy) || 1;
    const hw = wf(i / (spine.length - 1)) / 2;
    ridges += `M${f(p[0] - (dy / L) * hw)} ${f(p[1] + (dx / L) * hw)}L${f(p[0] + (dy / L) * hw)} ${f(p[1] - (dx / L) * hw)}`;
  }
  out += part(ctx, d, { fill: 'b', pat: true, shade: true, inner: `<path d="${noBB(() => tube(spine.slice(0, 11).map(([x, y]) => [x + 9 * s, y]), (t) => wf(t * 0.5) * 0.5))}" fill="url(#${ctx.u}be)"/><path d="${ridges}" stroke="${c.line}" stroke-width="1.2" opacity=".35"/>` });
  // head + snout
  const snout = tube([[hx + 8, hy + 4], [hx + 26 * s, hy + 8 * s], [hx + 38 * s, hy + 10 * s]], [14 * s, 9 * s]);
  out += part(ctx, snout, { fill: 'b' });
  out += part(ctx, smooth(ellPts(hx, hy, 20 * s * K.head, 17 * s * K.head, 12)), { fill: 'b', pat: true, shade: true });
  // coronet
  out += part(ctx, smooth([[hx - 10, hy - 12], [hx - 8, hy - 26 * s], [hx - 2, hy - 20 * s], [hx + 2, hy - 28 * s], [hx + 6, hy - 18 * s], [hx + 8, hy - 12]]), { fill: 'ac', line: c.accentLine, sw: 1.4 });
  const ex = hx + 4, ey = hy - 2;
  out += profileFace(ctx, { x: ex, y: ey, eyeR: 9 * s * K.head + 1.5, mouth: [hx + 38 * s, hy + 12 * s, 4] });
  return { svg: out, anchors: { head: [hx, hy], headR: 20, mouth: [hx + 38 * s, hy + 10], top: hy - 28, ground: 0, swim: true } };
}

function angler(ctx) {
  const K = ctx.K, c = ctx.c;
  const R = 46 * K.body * ctx.sz.chunk;
  const cx = -6, cy = CY + 6;
  const ff = finFill(ctx);
  let out = '';
  out += G(ctx, 'wag', [cx - R * 0.9, cy], [14, 1.4, 0], fin(ctx, smooth([[cx - R * 0.85, cy - 5], [cx - R * 1.4, cy - R * 0.5], [cx - R * 1.3, cy + R * 0.45], [cx - R * 0.85, cy + 5]]), ff));
  // lure
  const lp = bez([cx + R * 0.15, cy - R * 0.85], [cx + R * 0.4, cy - R * 1.7], [cx + R * 1.2, cy - R * 1.6], [cx + R * 1.25, cy - R * 0.95], 8);
  out += `<path d="${smoothOpen(lp)}" stroke="${c.line}" stroke-width="5" fill="none" stroke-linecap="round"/><path d="${smoothOpen(lp)}" stroke="${c.body}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
  const L = lp[lp.length - 1];
  const gid = def(ctx, (i) => `<radialGradient id="${i}"><stop offset="0" stop-color="#ffffe0"/><stop offset=".3" stop-color="#fff38a" stop-opacity=".95"/><stop offset="1" stop-color="#ffd84a" stop-opacity="0"/></radialGradient>`);
  out += G(ctx, 'glow', L, [0.35, 1.1, 0], `<circle cx="${f(L[0])}" cy="${f(L[1] + 6)}" r="${f(R * 0.5)}" fill="url(#${gid})"/>`);
  out += `<circle cx="${f(L[0])}" cy="${f(L[1] + 6)}" r="${f(R * 0.14)}" fill="#fff6a8" stroke="#c8a830" stroke-width="1.4"/>`;
  // body
  out += part(ctx, smooth(ellPts(cx, cy, R * 1.05, R * 0.9, 16, (a) => 1 + 0.08 * Math.cos(a))), { fill: 'b', pat: true, shade: true, inner: `<ellipse cx="${f(cx)}" cy="${f(cy + R * 0.6)}" rx="${f(R * 0.9)}" ry="${f(R * 0.45)}" fill="url(#${ctx.u}be)" opacity=".7"/>` });
  // big mouth with teeth
  const mx = cx + R * 0.95, my = cy + R * 0.18;
  const open = ctx.face.mouth === 'open' || ctx.face.mouth === 'o' || ctx.face.mouth === 'yawn' ? 1 : 0.55;
  const md = `M${f(mx - R * 0.75)} ${f(my - R * 0.08)}Q${f(mx - R * 0.2)} ${f(my - R * 0.18)} ${f(mx + R * 0.08)} ${f(my - R * 0.22)}Q${f(mx)} ${f(my + R * 0.55 * open)} ${f(mx - R * 0.75)} ${f(my - R * 0.08)}Z`;
  let teeth = '';
  for (let i = 0; i < 5; i++) {
    const tx = mx - R * 0.62 + i * R * 0.15;
    teeth += `M${f(tx)} ${f(my - R * 0.15 + i * -0.01 * R)}l${f(R * 0.04)} ${f(R * 0.13)}l${f(R * 0.04)} ${f(-R * 0.13)}Z`;
    teeth += `M${f(tx + R * 0.05)} ${f(my + R * 0.18 * open)}l${f(R * 0.04)} ${f(-R * 0.11)}l${f(R * 0.04)} ${f(R * 0.11)}Z`;
  }
  out += `<path d="${md}" fill="#5a1a2a" stroke="${c.eyeLine}" stroke-width="2" stroke-linejoin="round"/><path d="${teeth}" fill="#fffaf0" stroke="${c.eyeLine}" stroke-width=".7"/>`;
  out += fin(ctx, smooth([[cx, cy + R * 0.2], [cx - R * 0.25, cy + R * 0.55], [cx + R * 0.05, cy + R * 0.5]]), ff);
  const ex = cx + R * 0.45, ey = cy - R * 0.35;
  out += profileFace(ctx, { x: ex, y: ey, eyeR: R * 0.2 });
  out += glowDots(ctx, [[cx - R * 0.4, cy + R * 0.1], [cx - R * 0.1, cy + R * 0.45]], 2.4);
  return { svg: out, anchors: { head: [ex, ey], headR: R * 0.6, mouth: [mx - R * 0.3, my], top: cy - R * 1.7, ground: 0, swim: true } };
}

/* ------------------------------------------------------------------ marine mammals */
export function marineMammal(ctx) {
  const v = ctx.variant;
  if (v === 'seal' || v === 'walrus' || v === 'manatee') return pinniped(ctx);
  return cetacean(ctx);
}

function cetacean(ctx) {
  const whale = ctx.variant === 'whale';
  const K = ctx.K, c = ctx.c, F = ctx.F;
  const s = K.body * ctx.sz.chunk;
  const rx = (whale ? 74 : 62) * s, ry = (whale ? 36 : 25) * s;
  const cx = 8, cy = CY + 4;
  let out = '';
  // tail stock + flukes
  const stock = bez([cx - rx * 0.6, cy], [cx - rx * 0.95, cy - ry * 0.05], [cx - rx * 1.2, cy - ry * 0.25], [cx - rx * 1.32, cy - ry * 0.45], 8);
  const e = stock[stock.length - 1];
  const fl = smooth([[e[0] + 6, e[1] + 4], [e[0] - 4, e[1] - ry * 0.65], [e[0] - 22 * s, e[1] - ry * 0.95], [e[0] - 10 * s, e[1] - ry * 0.25], [e[0] - 26 * s, e[1] + ry * 0.3], [e[0] - 4, e[1] + ry * 0.25]], 0.9);
  out += G(ctx, 'wag', [cx - rx * 0.6, cy], [8, 0.9, 0], part(ctx, tube(stock, [ry * 1.15, ry * 0.36], { capEnd: false }), { fill: 'b', pat: true }) + part(ctx, fl, { fill: 'b', shade: true }));
  // dorsal fin
  if (!whale || F.has('dorsal-fin')) {
    const tall = F.has('dorsal-fin') && whale ? 1.8 : 1;
    out += part(ctx, smooth([[cx - rx * 0.15, cy - ry * 0.85], [cx - rx * 0.25, cy - ry * (1.5 * tall)], [cx - rx * 0.3, cy - ry * (1.55 * tall)], [cx + rx * 0.12, cy - ry * 0.85]], 0.85), { fill: 'bd' });
  } else if (F.has('hump')) {
    out += part(ctx, smooth(ellPts(cx - rx * 0.3, cy - ry * 0.85, rx * 0.12, ry * 0.25, 8)), { fill: 'bd' });
  }
  // body
  const pts = whale
    ? [[cx + rx * 1.0, cy - ry * 0.05], [cx + rx * 0.85, cy - ry * 0.8], [cx + rx * 0.3, cy - ry * 1.02], [cx - rx * 0.4, cy - ry * 0.8], [cx - rx * 0.8, cy - ry * 0.3], [cx - rx * 0.8, cy + ry * 0.2], [cx - rx * 0.3, cy + ry * 0.8], [cx + rx * 0.4, cy + ry * 1.0], [cx + rx * 0.9, cy + ry * 0.6]]
    : [[cx + rx * 1.18, cy + ry * 0.2], [cx + rx * 0.95, cy - ry * 0.05], [cx + rx * 0.75, cy - ry * 0.75], [cx + rx * 0.2, cy - ry * 1.0], [cx - rx * 0.5, cy - ry * 0.7], [cx - rx * 0.8, cy - ry * 0.2], [cx - rx * 0.8, cy + ry * 0.2], [cx - rx * 0.4, cy + ry * 0.7], [cx + rx * 0.4, cy + ry * 0.95], [cx + rx * 0.95, cy + ry * 0.5]];
  let inner = `<ellipse cx="${f(cx + rx * 0.2)}" cy="${f(cy + ry * 0.85)}" rx="${f(rx * 0.95)}" ry="${f(ry * 0.6)}" fill="url(#${ctx.u}be)"/>`;
  if (whale) {
    let g = '';
    for (let i = 0; i < 5; i++) g += `M${f(cx + rx * 0.9 - i * 2)} ${f(cy + ry * (0.35 + i * 0.1))}Q${f(cx + rx * 0.2)} ${f(cy + ry * (0.5 + i * 0.12))} ${f(cx - rx * 0.3)} ${f(cy + ry * (0.45 + i * 0.07))}`;
    inner += `<path d="${g}" stroke="${c.bellyLine}" stroke-width="1.3" fill="none" opacity=".45"/>`;
  }
  out += part(ctx, smooth(pts), { fill: 'b', pat: true, inner, shade: true });
  // orca-like eye patch when belly is light and body dark
  if (F.has('dorsal-fin') && whale) out += `<ellipse cx="${f(cx + rx * 0.5)}" cy="${f(cy - ry * 0.35)}" rx="${f(rx * 0.13)}" ry="${f(ry * 0.16)}" fill="${c.belly}" transform="rotate(-10 ${f(cx + rx * 0.5)} ${f(cy - ry * 0.35)})"/>`;
  // flipper
  const longF = F.has('long-fins') ? 1.9 : 1;
  out += G(ctx, 'wag', [cx + rx * 0.35, cy + ry * 0.45], [14, 0.9, 0.4], part(ctx, smooth([[cx + rx * 0.42, cy + ry * 0.4], [cx + rx * 0.2, cy + ry * (0.9 + 0.5 * longF)], [cx + rx * 0.08, cy + ry * (0.95 + 0.5 * longF)], [cx + rx * 0.22, cy + ry * 0.45]], 0.85), { fill: longF > 1 ? 'be' : 'bd' }));
  // tusk (narwhal)
  if (F.has('tusks')) {
    const tb = [cx + rx * 0.95, cy - ry * 0.2];
    let spiral = '';
    for (let i = 1; i < 9; i++) spiral += `M${f(tb[0] + i * 6)} ${f(tb[1] - i * 2.6 - 2.4)}l2 4.4`;
    out += part(ctx, tube([tb, [tb[0] + 30, tb[1] - 13], [tb[0] + 58, tb[1] - 26]], [6, 1.5]), { fill: 'iv', line: '#a89a80', sw: 1.4, inner: `<path d="${spiral}" stroke="#b8aa90" stroke-width="1"/>` });
  }
  // blowhole spout when happy
  if ((ctx.face.mouth === 'open' || ctx.mood === 'graduated') && whale) {
    const bx = cx + rx * 0.45, by = cy - ry * 1.0;
    out += G(ctx, 'pulse', [bx, by], [0.08, 1.2, 0], `<path d="M${f(bx)} ${f(by)}C${f(bx - 2)} ${f(by - 14)} ${f(bx - 18)} ${f(by - 18)} ${f(bx - 22)} ${f(by - 10)}M${f(bx)} ${f(by)}C${f(bx + 2)} ${f(by - 14)} ${f(bx + 18)} ${f(by - 18)} ${f(bx + 22)} ${f(by - 10)}" stroke="#9fdcff" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="${f(bx - 23)}" cy="${f(by - 6)}" r="3" fill="#9fdcff"/><circle cx="${f(bx + 23)}" cy="${f(by - 6)}" r="3" fill="#9fdcff"/>`);
  }
  // face
  const ex = cx + rx * (whale ? 0.62 : 0.6), ey = cy - ry * (whale ? 0.05 : 0.15);
  const mx = cx + rx * (whale ? 0.98 : 1.15), my = cy + ry * (whale ? 0.3 : 0.25);
  out += profileFace(ctx, { x: ex, y: ey, eyeR: (whale ? 0.28 : 0.34) * ry + 2, mouth: [mx, my, ry * (whale ? 0.5 : 0.36)] });
  if (whale) out += `<path d="M${f(mx - ry * 0.45)} ${f(my + 2)}Q${f(cx + rx * 0.45)} ${f(my + ry * 0.12)} ${f(cx + rx * 0.4)} ${f(my - ry * 0.05)}" stroke="${c.line}" stroke-width="1.6" fill="none" opacity=".6" stroke-linecap="round"/>`;
  return { svg: out, anchors: { head: [ex, ey], headR: ry * 0.8, mouth: [mx, my], top: cy - ry * 1.4, ground: 0, swim: true } };
}

function pinniped(ctx) {
  const v = ctx.variant;
  const K = ctx.K, c = ctx.c, F = ctx.F;
  const s = K.body * ctx.sz.chunk;
  const swim = ctx.sp && (ctx.habitat === 'ocean' || ctx.habitat === 'reef' || ctx.habitat === 'deepsea' || ctx.habitat === 'river');
  const manatee = v === 'manatee';
  const walrus = v === 'walrus';
  const swimmer = manatee || swim;
  const base = swimmer ? CY + 20 : 0;
  const rx = (walrus ? 62 : manatee ? 64 : 52) * s, ry = (walrus ? 36 : manatee ? 30 : 28) * s;
  const cx = -10, cy = swimmer ? base : -ry * 0.95;
  let out = '';
  // rear flippers / tail
  if (manatee) {
    out += G(ctx, 'wag', [cx - rx * 0.8, cy], [10, 0.7, 0], part(ctx, smooth(ellPts(cx - rx * 1.15, cy + 4, ry * 0.85, ry * 0.75, 12)), { fill: 'b', shade: true }));
  } else {
    for (const [a, fill] of [[-0.5, 'bd'], [0.3, 'b']]) {
      const bx = cx - rx * 0.85, by = cy + ry * 0.35;
      const tip1 = rot([-30 * s, -8 * s], a), tip2 = rot([-34 * s, 10 * s], a);
      out += G(ctx, 'wag', [bx, by], [6, 0.8, a], part(ctx, smooth([[bx + 6, by - 6], [bx + tip1[0], by + tip1[1]], [bx + (tip1[0] + tip2[0]) / 2 + 4, by + (tip1[1] + tip2[1]) / 2], [bx + tip2[0], by + tip2[1]], [bx + 6, by + 6]]), { fill }));
    }
  }
  // body: torpedo, front raised
  const pts = [[cx + rx * 0.7, cy - ry * 0.95], [cx + rx * 0.1, cy - ry * 0.9], [cx - rx * 0.6, cy - ry * 0.55], [cx - rx * 0.95, cy + ry * 0.1], [cx - rx * 0.7, cy + ry * 0.75], [cx, cy + ry * 1.0], [cx + rx * 0.7, cy + ry * 0.85], [cx + rx * 1.0, cy + ry * 0.1]];
  out += part(ctx, smooth(pts), { fill: 'b', pat: true, shade: true, inner: `<ellipse cx="${f(cx + rx * 0.3)}" cy="${f(cy + ry * 0.8)}" rx="${f(rx * 0.8)}" ry="${f(ry * 0.45)}" fill="url(#${ctx.u}be)"/>` });
  if (walrus) {
    let wr = '';
    for (let i = 0; i < 6; i++) wr += `M${f(cx - rx * 0.4 + i * 14)} ${f(cy - ry * 0.6)}q-3 8 0 16`;
    out += `<path d="${wr}" stroke="${c.line}" stroke-width="1.2" fill="none" opacity=".25"/>`;
  }
  // front flipper
  const fx = cx + rx * 0.45, fy = cy + ry * 0.35;
  out += G(ctx, 'wag', [fx, fy], [12, 1, 0.5], part(ctx, smooth([[fx + 6, fy - 6], [fx + 4, fy + ry * 0.7], [fx - 8 * s, fy + ry * 0.9], [fx - 10 * s, fy + ry * 0.55], [fx - 6, fy - 4]]), { fill: 'bd' }));
  // head
  const r = (walrus ? 34 : manatee ? 32 : 34) * K.head * ctx.sz.head;
  const hx = cx + rx * 0.8, hy = cy - ry * 0.75 - r * 0.25;
  let headSvg = '';
  if (walrus || manatee) {
    const head = mHead(ctx, { x: hx, y: hy, r, turn: 0.25, snout: 'flat', ears: 'none', noMouthFace: true, pat: false });
    // replace with custom muzzle: draw head shape via mHead('flat') then pads on top
    headSvg += head.svg;
    const mx = hx + r * 0.12, my = hy + r * 0.5;
    for (const side of [-1, 1]) headSvg += part(ctx, smooth(ellPts(mx + side * r * 0.26, my, r * 0.32, r * 0.26, 10)), { fill: manatee ? 'b' : 'be', line: manatee ? c.line : c.bellyLine, sw: 1.6 });
    let dots = '';
    for (const side of [-1, 1]) for (let i = 0; i < 6; i++) dots += `<circle cx="${f(mx + side * r * (0.12 + (i % 3) * 0.12))}" cy="${f(my - r * 0.06 + Math.floor(i / 3) * r * 0.13)}" r="1" fill="${c.line}" opacity=".6"/>`;
    headSvg += dots;
    headSvg += `<ellipse cx="${f(mx)}" cy="${f(my - r * 0.24)}" rx="${f(r * 0.1)}" ry="${f(r * 0.07)}" fill="${c.nose}"/>`;
    if (walrus || F.has('tusks')) headSvg = headSvg + tusks(ctx, mx, my + r * 0.12, r, 1.15, 0.2);
    headSvg += mouth(ctx, mx, my + r * 0.25, r * 0.2);
    headSvg += whiskers(ctx, mx, my, r * 0.8);
  } else {
    const head = mHead(ctx, { x: hx, y: hy, r, turn: 0.22, snout: 'seal', ears: 'none', pat: true });
    headSvg += head.svg;
  }
  out += headSvg;
  return { svg: out, anchors: { head: [hx, hy], headR: r, mouth: [hx + r * 0.12, hy + r * 0.6], top: hy - r, ground: 0, swim: swimmer } };
}
