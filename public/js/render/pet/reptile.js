// Reptiles (lizard, chameleon, snake, turtle, tortoise, crocodile) and amphibians (frog, toad, salamander, axolotl).
import { f, smooth, smoothOpen, ell, ellPts, tube, noBB, part, G, paint, mix, darken, lighten, face, eye, brows, glasses, cheeks, mouth, gloss, def, radial, babyCurl } from './kit.js';
import { fuzzPts, tubePart, ringsAlong, tubePts } from './mammal.js';
import { bez, lerp, rot, bbAdd } from '../util.js';

/** Reptile head in 3/4: cranium + snout to the right, eyes on top. Returns { svg, mouth, top }. */
function reptHead(ctx, x, y, r, o = {}) {
  const c = ctx.c;
  const L = (o.snout != null ? o.snout : 0.7) * r;
  const H = o.snoutH || 0.5;
  const d = smooth([
    [x - r * 0.95, y + r * 0.05], [x - r * 0.6, y - r * 0.75], [x + r * 0.1, y - r * 0.9], [x + r * 0.55 + L * 0.35, y - r * 0.55 * H - r * 0.2],
    [x + r * 0.55 + L, y - r * 0.1], [x + r * 0.5 + L * 1.02, y + r * 0.25], [x + r * 0.3 + L * 0.6, y + r * 0.55], [x - r * 0.1, y + r * 0.75], [x - r * 0.75, y + r * 0.55],
  ]);
  let out = '';
  // eye bumps (crocodile style) drawn behind the head outline
  const e1 = [x + r * 0.02 + L * 0.05, y - r * 0.42], e2 = [x + r * 0.5 + L * 0.12, y - r * 0.45];
  if (o.bumps) for (const [ex, ey] of [e1, e2]) out += part(ctx, ell(ex, ey - r * 0.1, r * 0.34, r * 0.3), { fill: 'b' });
  const jaw = `<ellipse cx="${f(x + L * 0.4)}" cy="${f(y + r * 0.62)}" rx="${f(r * 0.9 + L * 0.5)}" ry="${f(r * 0.32)}" fill="url(#${ctx.u}be)"/>`;
  out += part(ctx, d, { fill: o.fill || 'b', pat: o.pat !== false, inner: jaw, shade: true });
  // nostrils
  out += `<ellipse cx="${f(x + r * 0.42 + L * 0.92)}" cy="${f(y - r * 0.12)}" rx="${f(r * 0.06)}" ry="${f(r * 0.04)}" fill="${c.line}"/>`;
  // mouth: long smile along the snout
  const mk = ctx.face.mouth;
  const mx0 = x - r * 0.15, my0 = y + r * 0.28, mx1 = x + r * 0.5 + L * 0.98, my1 = y + r * 0.2;
  const ln = c.eyeLine;
  if (mk === 'open' || mk === 'o' || mk === 'yawn' || mk === 'tongue') {
    const dep = mk === 'yawn' ? 0.55 : mk === 'o' ? 0.3 : 0.4;
    out += `<path d="M${f(mx0)} ${f(my0)}Q${f((mx0 + mx1) / 2)} ${f(my0 + r * 0.12)} ${f(mx1)} ${f(my1)}Q${f((mx0 + mx1) / 2 + r * 0.2)} ${f(my0 + r * dep * 1.3)} ${f(mx0)} ${f(my0)}Z" fill="#8a2f45" stroke="${ln}" stroke-width="1.6" stroke-linejoin="round"/>`;
    out += `<ellipse cx="${f((mx0 + mx1) / 2 + r * 0.1)}" cy="${f(my0 + r * dep * 0.6)}" rx="${f(r * 0.3)}" ry="${f(r * 0.1)}" fill="#ff8a9e"/>`;
  } else {
    const sag = mk === 'frown' || mk === 'wavy' ? -0.08 : mk === 'flat' ? 0.02 : 0.16;
    out += `<path d="M${f(mx0)} ${f(my0 - r * 0.05)}Q${f((mx0 + mx1) / 2)} ${f(my0 + r * sag)} ${f(mx1)} ${f(my1)}" fill="none" stroke="${ln}" stroke-width="${f(Math.max(1.4, r * 0.07))}" stroke-linecap="round"/>`;
    if (sag > 0.1) out += `<path d="M${f(mx0 - r * 0.06)} ${f(my0 - r * 0.12)}q${f(-r * 0.02)} ${f(r * 0.1)} ${f(r * 0.08)} ${f(r * 0.1)}" stroke="${ln}" stroke-width="1.4" fill="none" stroke-linecap="round"/>`;
  }
  if (o.teeth) {
    let t = '';
    for (let i = 1; i < 7; i++) {
      const tx = lerp(mx0, mx1, i / 7), ty = lerp(my0, my1, i / 7) + r * 0.08 * Math.sin((i / 7) * Math.PI) * 0.8;
      t += `M${f(tx - 2)} ${f(ty - 0.5)}l2 ${i % 2 ? 4 : -4}l2 ${i % 2 ? -4 : 4}`;
    }
    out += `<path d="${t}" fill="#fff" stroke="${ln}" stroke-width=".6" stroke-linejoin="round"/>`;
  }
  // tongue flick (snakes, lizards)
  if (o.tongue) {
    const tx = x + r * 0.5 + L * 1.02, ty = y + r * 0.22;
    out += G(ctx, 'flick', [tx, ty], [1, 0.5, 0], `<path d="M${f(tx)} ${f(ty)}l${f(r * 0.45)} ${f(r * 0.05)}l${f(r * 0.15)} ${f(-r * 0.12)}M${f(tx + r * 0.45)} ${f(ty + r * 0.05)}l${f(r * 0.15)} ${f(r * 0.12)}" stroke="#e2445c" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`);
  }
  // eyes
  const eR = r * (o.eyeK || 0.3) * ctx.K.eye;
  const eyesArr = [[e1[0], e1[1], eR * 0.88, -1], [e2[0], e2[1], eR, 1]];
  out += cheeks(ctx, [[x + r * 0.15 + L * 0.3, y + r * 0.15]], eR * 0.9);
  for (const [ex, ey, er, side] of eyesArr) out += eye(ctx, ex, ey, er, { side, slit: o.slit && ctx.face.eyes === 'open' });
  out += brows(ctx, eyesArr, ctx.face.brows || (ctx.K.elder ? 'elder' : null));
  if (ctx.K.elder && ctx.face.eyes !== 'closed') out += glasses(ctx, eyesArr);
  out += babyCurl(ctx, x - r * 0.1, y - r * 0.85, r * 0.3);
  return { svg: out, mouth: [lerp(mx0, mx1, 0.6), my0 + r * 0.1], top: y - r * (o.bumps ? 1.05 : 0.95) };
}

function sprawlLeg(ctx, x, y, w, len, side, far) {
  // elbow out, foot on the ground with 3 toes
  const kx = x + side * len * 0.35, ky = y + len * 0.25;
  const fx = x + side * len * 0.45 + 4, fy = -3;
  let s = part(ctx, tube([[x, y], [kx, ky], [fx, fy]], [w, w * 0.75]), { fill: far ? 'bd' : 'b' });
  s += `<path d="M${f(fx - 3)} ${f(fy + 2)}l-3 2M${f(fx)} ${f(fy + 3)}l0 2.5M${f(fx + 3)} ${f(fy + 2)}l4 1.5" stroke="${ctx.c.line}" stroke-width="2.4" stroke-linecap="round"/>`;
  return s;
}

function dorsalSpikes(ctx, pts, wf, n, h, fill = 'ac') {
  let s = '';
  const N = pts.length;
  for (let k = 0; k < n; k++) {
    const t = 0.05 + (k / n) * 0.9;
    const i = Math.min(N - 2, Math.floor(t * (N - 1)));
    const p = pts[i], q = pts[i + 1];
    const dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy) || 1;
    const nx = dy / L, ny = -dx / L;
    const hw = wf(t) / 2;
    const hh = h * (1 - t * 0.6);
    const bx = p[0] + nx * (hw - 2), by = p[1] + ny * (hw - 2);
    s += `<path d="M${f(bx - (dx / L) * 4)} ${f(by - (dy / L) * 4)}L${f(bx + nx * hh)} ${f(by + ny * hh)}L${f(bx + (dx / L) * 4)} ${f(by + (dy / L) * 4)}Z" fill="${paint(ctx, fill)}" stroke="${ctx.c.accentLine}" stroke-width="1.2" stroke-linejoin="round"/>`;
  }
  return s;
}

export function reptile(ctx) {
  switch (ctx.variant) {
    case 'chameleon': return chameleon(ctx);
    case 'snake': return snake(ctx);
    case 'turtle':
    case 'tortoise': return turtle(ctx);
    case 'crocodile': return lizardLike(ctx, 'croc');
    default: return lizardLike(ctx, 'lizard');
  }
}

/* lizard / crocodile / salamander / axolotl share a long low body */
function lizardLike(ctx, kind) {
  const K = ctx.K, c = ctx.c, F = ctx.F;
  const croc = kind === 'croc', sal = kind === 'salamander', axo = kind === 'axolotl';
  const s = K.body * ctx.sz.chunk;
  const rx = (croc ? 52 : axo ? 36 : 42) * s, ry = (croc ? 19 : axo ? 18 : 16) * s;
  const legLen = ctx.lie || axo ? 0 : (croc ? 14 : 13) * K.leg;
  const cx = -10, cy = axo ? -96 : -(legLen + ry * 0.9);
  let out = '';
  // tail
  const tailPts = bez([cx - rx * 0.7, cy + ry * 0.05], [cx - rx * 1.25, cy + ry * 0.2], [cx - rx * 1.6, cy + (axo ? 0 : ry * 0.9)], [cx - rx * 2.0, cy + (axo ? -6 : ry * 1.0)], 10);
  const twf = (t) => ry * (croc ? 1.6 : axo ? 1.5 : 1.3) * (1 - t * 0.88);
  let tailSvg = '';
  if (axo) {
    // fin ridge
    tailSvg += part(ctx, tube(tailPts.map(([x, y]) => [x, y]), (t) => twf(t) * 1.7 + 4), { fill: mix(c.body, '#ffffff', 0.3), line: c.line, sw: 1.4 });
  }
  const td = tube(tailPts, twf);
  tailSvg += part(ctx, td, { fill: 'b', pat: true, shade: true, inner: ctx.pattern === 'rings' || ctx.pattern === 'bands' ? ringsAlong(ctx, td, tailPts, twf, 6, c.accent, 0.4) : undefined });
  if (croc || F.has('spikes') || F.has('crest')) tailSvg += dorsalSpikes(ctx, tailPts, twf, croc ? 7 : 6, croc ? 8 : 10);
  out += G(ctx, 'wag', [cx - rx * 0.7, cy], [axo ? 10 : 6, axo ? 1.2 : 0.7, 0], tailSvg);
  // far legs
  if (!axo || true) {
    if (legLen > 0) {
      out += sprawlLeg(ctx, cx + rx * 0.5 + 5, cy + ry * 0.4, 9 * s, legLen + 10, 1, true);
      out += sprawlLeg(ctx, cx - rx * 0.5 + 5, cy + ry * 0.4, 10 * s, legLen + 10, 1, true);
    }
  }
  // body
  const pts = [[cx - rx, cy + ry * 0.1], [cx - rx * 0.6, cy - ry * 0.95], [cx + rx * 0.3, cy - ry * 1.02], [cx + rx * 0.95, cy - ry * 0.5], [cx + rx * 1.0, cy + ry * 0.4], [cx + rx * 0.3, cy + ry * 1.0], [cx - rx * 0.6, cy + ry * 0.85]];
  let bodyInner = `<ellipse cx="${f(cx)}" cy="${f(cy + ry * 0.85)}" rx="${f(rx * 1.05)}" ry="${f(ry * 0.5)}" fill="url(#${ctx.u}be)"/>`;
  if (croc) {
    let sc = '';
    for (let i = -3; i <= 3; i++) for (let j = 0; j < 2; j++) sc += `<rect x="${f(cx + i * rx * 0.26 - 5)}" y="${f(cy - ry * 0.85 + j * 9)}" width="9" height="7" rx="2.5" fill="${c.accent}" opacity=".35"/>`;
    bodyInner += sc;
  }
  out += part(ctx, smooth(pts), { fill: 'b', pat: true, inner: bodyInner, shade: true });
  if (croc || F.has('spikes') || F.has('crest')) {
    const back = bez([cx - rx * 0.75, cy - ry * 0.75], [cx - rx * 0.2, cy - ry * 1.05], [cx + rx * 0.3, cy - ry * 1.05], [cx + rx * 0.8, cy - ry * 0.65], 8);
    out += dorsalSpikes(ctx, back, () => 0, croc ? 8 : 9, croc ? 7 : 11);
  }
  // near legs
  if (legLen > 0) {
    out += sprawlLeg(ctx, cx - rx * 0.5, cy + ry * 0.5, 11 * s, legLen + 10, -0.2, false);
    out += sprawlLeg(ctx, cx + rx * 0.55, cy + ry * 0.5, 10 * s, legLen + 10, 0.3, false);
  } else if (axo) {
    for (const [x, a] of [[cx - rx * 0.45, 0.4], [cx + rx * 0.55, 0.5]]) out += G(ctx, 'wag', [x, cy + ry * 0.6], [14, 1.2, a], part(ctx, tube([[x, cy + ry * 0.6], [x + 5, cy + ry * 1.2], [x + 9, cy + ry * 1.5]], [8, 6]), { fill: 'b' }));
  }
  // frill behind head
  const r = (croc ? 26 : axo ? 32 : sal ? 27 : 26) * K.head * ctx.sz.head;
  const hx = cx + rx * 0.95 + r * 0.25, hy = cy - ry * 0.25 - r * 0.2 + (ctx.lie ? 6 : 0);
  if (F.has('frill')) {
    const fr = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const rr = r * (i % 2 ? 1.35 : 1.6);
      fr.push([hx - r * 0.25 + Math.cos(a) * rr, hy + Math.sin(a) * rr]);
    }
    let ribs = '';
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; ribs += `M${f(hx - r * 0.25)} ${f(hy)}l${f(Math.cos(a) * r * 1.4)} ${f(Math.sin(a) * r * 1.4)}`; }
    out += part(ctx, smooth(fr), { fill: 'ac', line: c.accentLine, inner: `<path d="${ribs}" stroke="${c.accentD}" stroke-width="1.6" opacity=".5"/>` });
  }
  // axolotl gills
  if (axo || F.has('gills')) {
    const gc = mix(c.accent, '#ff5d8f', axo ? 0.3 : 0);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const a = -0.9 + i * 0.55;
        const bx = hx - r * 0.45, by = hy - r * 0.1 + side * 0;
        const tip = [bx - Math.cos(a) * r * 1.0 * (side < 0 ? 0.85 : 1), by + Math.sin(a) * r * 0.95 - r * 0.15];
        const pts2 = [[bx, by], [(bx + tip[0]) / 2, (by + tip[1]) / 2 - 3], tip];
        const fr = [];
        for (let k = 0; k <= 6; k++) {
          const p = [lerp(bx, tip[0], k / 6), lerp(by, tip[1], k / 6)];
          fr.push(`M${f(p[0])} ${f(p[1])}l${f(-3 - k * 0.3)} ${f(-4)}M${f(p[0])} ${f(p[1])}l${f(-4)} ${f(3 + k * 0.2)}`);
        }
        const g = part(ctx, tube(pts2, [r * 0.22, r * 0.12]), { fill: gc, line: darken(gc, 0.4), sw: 1.4 }) + `<path d="${fr.join('')}" stroke="${gc}" stroke-width="2.2" stroke-linecap="round"/>`;
        out += G(ctx, 'wag', [bx, by], [8, 0.9, i * 0.7 + (side > 0 ? 0 : 1.3)], side < 0 ? `<g opacity=".85">${g}</g>` : g);
      }
    }
  }
  const head = reptHead(ctx, hx, hy, r, {
    snout: croc ? 1.7 : axo ? 0.25 : sal ? 0.35 : 0.75, snoutH: croc ? 0.35 : 0.6, bumps: croc, teeth: croc, eyeK: croc ? 0.32 : axo ? 0.22 : 0.3,
    tongue: kind === 'lizard' && (ctx.mood === 'happy' || ctx.mood === 'content'), slit: croc,
  });
  out += head.svg;
  if (F.has('beard') && !croc) out += part(ctx, smooth(ellPts(hx + r * 0.3, hy + r * 0.85, r * 0.45, r * 0.25, 8)), { fill: 'ac', line: c.accentLine, sw: 1.4 });
  return { svg: out, anchors: { head: [hx + r * 0.3, hy], headR: r, mouth: head.mouth, top: head.top, ground: 0, swim: axo } };
}

function chameleon(ctx) {
  const K = ctx.K, c = ctx.c;
  const s = K.body * ctx.sz.chunk;
  const branchY = -26;
  let out = '';
  // branch
  out += `<path d="M-95 ${branchY - 5}Q0 ${branchY - 9} 95 ${branchY - 4}L95 ${branchY + 6}Q0 ${branchY + 8} -95 ${branchY + 5}Z" fill="#8a5a34" stroke="#4a2e18" stroke-width="2"/><path d="M-70 ${branchY - 6}q-6 -12 -18 -14q4 10 18 14ZM62 ${branchY - 6}q8 -14 22 -14q-6 10 -22 14Z" fill="#6fae4a" stroke="#3c6e2a" stroke-width="1.4"/>`;
  bbAdd(-95, branchY - 20); bbAdd(95, branchY + 8);
  const rx = 40 * s, ry = 30 * s;
  const cx = -8, cy = branchY - 18 - ry * 0.9;
  // tail spiral hanging below the branch
  const tp = [...bez([cx - rx * 0.8, cy + ry * 0.2], [cx - rx * 1.3, cy + ry * 0.6], [cx - rx * 1.25, cy + ry * 1.6], [cx - rx * 0.9, branchY + 22], 8)];
  const e = tp[tp.length - 1];
  for (let i = 1; i <= 12; i++) { const a = Math.PI - i * 0.55, rr = (13 - i * 0.85) * s; tp.push([e[0] + 13 * s + Math.cos(a) * rr, e[1] + Math.sin(a) * rr * -1]); }
  out += G(ctx, 'wag', tp[0], [4, 0.5, 0], tubePart(ctx, tp, (t) => (16 - t * 12) * s, { fill: 'b', pat: true }).svg);
  // far legs gripping
  for (const x of [cx + rx * 0.5 + 6, cx - rx * 0.45 + 6]) out += part(ctx, tube([[x, cy + ry * 0.5], [x + 6, cy + ry * 0.9], [x + 2, branchY - 4]], [10 * s, 8 * s]), { fill: 'bd' });
  // body: tall, with dorsal ridge
  const pts = [[cx - rx, cy + ry * 0.2], [cx - rx * 0.7, cy - ry * 0.85], [cx - rx * 0.1, cy - ry * 1.12], [cx + rx * 0.6, cy - ry * 0.9], [cx + rx * 1.0, cy - ry * 0.2], [cx + rx * 0.7, cy + ry * 0.8], [cx, cy + ry * 1.0], [cx - rx * 0.7, cy + ry * 0.8]];
  let ridge = '';
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    const x = lerp(cx - rx * 0.7, cx + rx * 0.6, t), y = cy - ry * (0.85 + Math.sin(t * Math.PI) * 0.27);
    ridge += `<circle cx="${f(x)}" cy="${f(y)}" r="3.4" fill="${c.accent}" stroke="${c.accentLine}" stroke-width="1"/>`;
  }
  out += ridge;
  let stripes = '';
  for (let i = 0; i < 4; i++) stripes += `<path d="M${f(cx - rx * 0.5 + i * rx * 0.38)} ${f(cy - ry)}q-6 ${f(ry)} 2 ${f(ry * 2)}" stroke="${c.accent}" stroke-width="5" fill="none" opacity=".35"/>`;
  out += part(ctx, smooth(pts), { fill: 'b', pat: true, shade: true, inner: stripes + `<ellipse cx="${f(cx + rx * 0.1)}" cy="${f(cy + ry * 0.85)}" rx="${f(rx)}" ry="${f(ry * 0.35)}" fill="url(#${ctx.u}be)"/>` });
  // near legs
  for (const [x, k] of [[cx - rx * 0.45, 1], [cx + rx * 0.5, 1]]) {
    out += part(ctx, tube([[x, cy + ry * 0.55], [x + 8, cy + ry * 0.95], [x + 4, branchY - 4]], [11 * s, 8 * s]), { fill: 'b' });
    out += `<path d="M${f(x)} ${f(branchY - 4)}q4 8 10 4M${f(x + 8)} ${f(branchY - 4)}q-2 8 -8 6" stroke="${c.line}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
  }
  // head with casque & turret eye
  const r = 27 * K.head * ctx.sz.head;
  const hx = cx + rx * 1.0 + r * 0.2, hy = cy - ry * 0.1;
  out += part(ctx, smooth([[hx - r * 0.9, hy - r * 0.3], [hx - r * 0.55, hy - r * 1.45], [hx + r * 0.2, hy - r * 0.75], [hx - r * 0.2, hy - r * 0.4]]), { fill: 'ac', line: c.accentLine });
  const head = reptHead(ctx, hx, hy, r, { snout: 0.45, eyeK: 0.0001, tongue: ctx.mood === 'happy' });
  out += head.svg;
  // turret eye (cone + eye)
  const ex = hx + r * 0.18, ey = hy - r * 0.25;
  out += part(ctx, smooth(ellPts(ex, ey, r * 0.48, r * 0.46, 12)), { fill: 'b', shade: true });
  out += `<path d="${noBB(() => smooth(ellPts(ex + r * 0.05, ey, r * 0.38, r * 0.36, 12, (a) => 1 + 0.08 * Math.sin(a * 6))))}" fill="none" stroke="${c.line}" stroke-width="1" opacity=".4"/>`;
  out += eye(ctx, ex + r * 0.08, ey, r * 0.27 * K.eye, { side: 1 });
  out += brows(ctx, [[ex + r * 0.08, ey, r * 0.27, 1]], ctx.face.brows || (ctx.K.elder ? 'elder' : null));
  return { svg: out, anchors: { head: [hx, hy], headR: r, mouth: head.mouth, top: hy - r * 1.45, ground: 0 } };
}

function snake(ctx) {
  const K = ctx.K, c = ctx.c;
  const s = K.body * ctx.sz.chunk;
  const W = 22 * s;
  // coil: two stacked loops on the ground, then neck rising
  const pts = [];
  const cx = -10, cy = -W * 0.8;
  // bottom loop (back to front), tail tip starting at the left
  pts.push([cx - 70 * s, cy + 4]);
  for (let i = 0; i <= 20; i++) {
    const a = Math.PI * 1.0 + (i / 20) * Math.PI * 2.0;
    pts.push([cx + Math.cos(a) * 52 * s, cy - 6 + Math.sin(a) * 14 * s - (i / 20) * 18 * s]);
  }
  // upper loop smaller
  for (let i = 1; i <= 12; i++) {
    const a = Math.PI * 1.0 + (i / 12) * Math.PI * 1.25;
    pts.push([cx + Math.cos(a) * 38 * s, cy - 30 * s + Math.sin(a) * 11 * s - (i / 12) * 10 * s]);
  }
  // neck rising
  const last = pts[pts.length - 1];
  const neck = bez(last, [last[0] + 10 * s, last[1] - 30 * s], [last[0] + 40 * s, last[1] - 30 * s], [last[0] + 30 * s, last[1] - 66 * s], 8).slice(1);
  pts.push(...neck);
  const n = pts.length;
  const wf = (t) => W * (t < 0.1 ? 0.25 + t * 7.5 : t > 0.9 ? 1 : 1) * (0.85 + t * 0.2);
  // draw in two parts so the upper coil overlaps the lower
  const split = 22;
  const p1 = pts.slice(0, split + 1), p2 = pts.slice(split);
  const w1 = (t) => wf((t * split) / (n - 1));
  const w2 = (t) => wf((split + t * (n - 1 - split)) / (n - 1));
  const bands = ctx.pattern === 'bands' || ctx.pattern === 'rings' || ctx.pattern === 'stripes';
  const d1 = tube(p1, w1);
  const d2 = tube(p2, w2, { capStart: false });
  const bellyLine = (pp, ww) => `<path d="${noBB(() => tube(pp.map(([x, y]) => [x, y + 4]), (t) => ww(t) * 0.38, { capStart: false }))}" fill="url(#${ctx.u}be)" opacity=".85"/>`;
  let out = '';
  out += part(ctx, d1, { fill: 'b', pat: !bands, shade: true, inner: bellyLine(p1, w1) + (bands ? ringsAlong(ctx, d1, p1, w1, 10, c.accent, 0.45, 0.05, 0.98) : '') });
  out += part(ctx, d2, { fill: 'b', pat: !bands, shade: true, inner: bellyLine(p2, w2) + (bands ? ringsAlong(ctx, d2, p2, w2, 8, c.accent, 0.45, 0.02, 0.8) : '') });
  const e = pts[n - 1];
  const r = 26 * K.head * ctx.sz.head;
  const hx = e[0] + 2, hy = e[1] - r * 0.3;
  const head = reptHead(ctx, hx, hy, r, { snout: 0.55, snoutH: 0.6, eyeK: 0.34, tongue: ctx.mood !== 'sleeping' && ctx.mood !== 'dead', slit: false });
  out += head.svg;
  return { svg: out, anchors: { head: [hx + r * 0.2, hy], headR: r, mouth: head.mouth, top: head.top, ground: 0 } };
}

function turtle(ctx) {
  const K = ctx.K, c = ctx.c, F = ctx.F;
  const tort = ctx.variant === 'tortoise';
  const sea = !tort && (ctx.habitat === 'ocean' || ctx.habitat === 'reef' || F.has('webbed-feet') || F.has('long-fins'));
  const s = K.body * ctx.sz.chunk;
  const rx = (tort ? 52 : 56) * s, ry = (tort ? 44 : 30) * s;
  const legLen = ctx.lie ? 2 : (tort ? 16 : 10) * K.leg;
  const cx = -8, cy = -(legLen + 8);
  let out = '';
  const shellCol = mix(c.accent, c.body, 0.35);
  const shellId = def(ctx, (id) => radial(id, lighten(shellCol, 0.3), shellCol, darken(shellCol, 0.3)));
  // tail
  out += part(ctx, tube([[cx - rx * 0.8, cy - 4], [cx - rx * 1.0, cy], [cx - rx * 1.12, cy + 3]], [10 * s, 3]), { fill: 'b' });
  // legs (far first)
  const legs = sea
    ? [[cx + rx * 0.5, true, 'f'], [cx - rx * 0.55, true, 'r'], [cx - rx * 0.55, false, 'r'], [cx + rx * 0.5, false, 'f']]
    : [[cx + rx * 0.5 + 6, true], [cx - rx * 0.5 + 6, true], [cx - rx * 0.5, false], [cx + rx * 0.5, false]];
  for (const [x, far, kind] of legs) {
    if (sea) {
      const front = kind === 'f';
      const d = front
        ? smooth([[x - 6, cy - 4], [x + 18 * s, cy + 8], [x + 30 * s, cy + 22 * s], [x + 22 * s, cy + 24 * s], [x - 4, cy + 10]])
        : smooth([[x + 4, cy - 2], [x - 16 * s, cy + 10], [x - 24 * s, cy + 16 * s], [x - 12 * s, cy + 18 * s], [x + 6, cy + 8]]);
      out += G(ctx, 'wag', [x, cy], [front ? 12 : 8, 0.8, far ? 1 : 0], part(ctx, d, { fill: far ? 'bd' : 'b' }));
    } else {
      const w = (tort ? 17 : 13) * s;
      out += part(ctx, tube([[x, cy - 6], [x + 2, (cy - 2) / 2], [x + 3, -w * 0.3]], [w, w * 0.95]), { fill: far ? 'bd' : 'b' });
      if (!far) for (let i = 0; i < 3; i++) out += `<ellipse cx="${f(x - w * 0.3 + i * w * 0.32 + 3)}" cy="-2" rx="2" ry="1.6" fill="${c.ivory}"/>`;
    }
  }
  // neck + head
  const r = (tort ? 24 : 25) * K.head * ctx.sz.head;
  const nb = [cx + rx * 0.75, cy - ry * 0.15];
  const hx = cx + rx * 1.0 + r * 0.5, hy = cy - ry * (tort ? 0.55 : 0.5) - r * 0.2 + (ctx.lie ? r * 0.6 : 0);
  out += part(ctx, tube([nb, [hx - r * 0.6, hy + r * 0.3], [hx - r * 0.2, hy + r * 0.1]], [r * 0.95, r * 0.8]), { fill: 'b', inner: tort ? `<path d="M${f(nb[0] + 6)} ${f(nb[1] - 6)}q4 6 0 12M${f(nb[0] + 14)} ${f(nb[1] - 10)}q4 6 0 12" stroke="${c.line}" stroke-width="1.2" fill="none" opacity=".4"/>` : '' });
  const head = reptHead(ctx, hx, hy, r, { snout: 0.32, snoutH: 0.8, eyeK: 0.32 });
  // shell (dome) + plastron rim
  const top = tort ? 1.0 : 0.9;
  const shellD = smooth([[cx - rx, cy + 2], [cx - rx * 0.9, cy - ry * 0.55], [cx - rx * 0.45, cy - ry * top], [cx + rx * 0.2, cy - ry * top * 1.02], [cx + rx * 0.75, cy - ry * 0.65], [cx + rx, cy + 2], [cx, cy + 8]]);
  let scutes = '';
  const rows = tort ? [[-0.55, -0.55], [0, -0.68], [0.55, -0.5], [-0.3, -0.18], [0.3, -0.2]] : [[-0.5, -0.45], [0, -0.58], [0.5, -0.42], [-0.25, -0.12], [0.3, -0.12]];
  for (const [px, py] of rows) {
    const x = cx + rx * px, y = cy + ry * py;
    const hs = rx * 0.2;
    let hex = '';
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + Math.PI / 6; hex += `${i ? 'L' : 'M'}${f(x + Math.cos(a) * hs)} ${f(y + Math.sin(a) * hs * (tort ? 0.85 : 0.65))}`; }
    scutes += `<path d="${hex}Z" fill="${lighten(shellCol, 0.12)}" stroke="${darken(shellCol, 0.35)}" stroke-width="1.8" stroke-linejoin="round"/>`;
    if (tort) scutes += `<path d="${noBB(() => smooth(ellPts(x, y, hs * 0.55, hs * 0.42, 6)))}" fill="none" stroke="${darken(shellCol, 0.25)}" stroke-width="1" opacity=".6"/>`;
  }
  out += part(ctx, shellD, { fill: `url(#${shellId})`, line: darken(shellCol, 0.5), inner: scutes, shade: true });
  out += `<path d="M${f(cx - rx * 1.02)} ${f(cy + 1)}Q${f(cx)} ${f(cy + 12)} ${f(cx + rx * 1.02)} ${f(cy + 1)}" stroke="${darken(shellCol, 0.5)}" stroke-width="${f(5 * s)}" fill="none" stroke-linecap="round"/><path d="M${f(cx - rx * 1.0)} ${f(cy + 1)}Q${f(cx)} ${f(cy + 11)} ${f(cx + rx * 1.0)} ${f(cy + 1)}" stroke="${c.belly}" stroke-width="${f(2.6 * s)}" fill="none" stroke-linecap="round"/>`;
  out += gloss(ctx, cx - rx * 0.3, cy - ry * 0.75, rx * 0.3, ry * 0.12, -12, 0.45);
  out += head.svg;
  return { svg: out, anchors: { head: [hx + r * 0.2, hy], headR: r, mouth: head.mouth, top: Math.min(head.top, cy - ry), ground: 0 } };
}

/* ------------------------------------------------------------------ amphibians */
export function amphibian(ctx) {
  switch (ctx.variant) {
    case 'salamander': return lizardLike(ctx, 'salamander');
    case 'axolotl': return lizardLike(ctx, 'axolotl');
    default: return frog(ctx, ctx.variant === 'toad');
  }
}

function frog(ctx, toad) {
  const K = ctx.K, c = ctx.c;
  const s = K.body * ctx.sz.chunk;
  const W = (toad ? 52 : 46) * s, Hh = (toad ? 40 : 42) * s;
  const cx = -2, base = -4;
  let out = '';
  // back legs folded at the sides
  for (const side of [-1, 1]) {
    const tx = cx + side * W * 0.82, ty = base - Hh * 0.38;
    out += part(ctx, smooth(ellPts(tx, ty, W * 0.42, Hh * 0.42, 12, null, side * 0.5)), { fill: side < 0 ? 'bd' : 'b', pat: true });
    const fx = cx + side * W * 1.02;
    out += webFoot(ctx, fx, base, side, 1.1 * s, side < 0);
  }
  // body (pear)
  const bd = smooth([[cx - W * 0.8, base - Hh * 0.2], [cx - W * 0.75, base - Hh * 0.95], [cx - W * 0.4, base - Hh * 1.55], [cx, base - Hh * 1.62], [cx + W * 0.4, base - Hh * 1.55], [cx + W * 0.75, base - Hh * 0.95], [cx + W * 0.8, base - Hh * 0.2], [cx + W * 0.4, base + 2], [cx - W * 0.4, base + 2]]);
  let warts = '';
  if (toad || ctx.F.has('spikes')) {
    for (let i = 0; i < 14; i++) {
      const a = (i * 2.4) % (Math.PI * 2);
      const rr = 0.35 + ((i * 37) % 10) / 18;
      warts += `<circle cx="${f(cx + Math.cos(a) * W * rr * 0.8)}" cy="${f(base - Hh * 0.9 + Math.sin(a) * Hh * rr * 0.55)}" r="${f(2.2 + (i % 3))}" fill="${c.accent}" opacity=".45"/>`;
    }
  }
  out += part(ctx, bd, { fill: 'b', pat: true, shade: true, inner: `<ellipse cx="${f(cx)}" cy="${f(base - Hh * 0.35)}" rx="${f(W * 0.55)}" ry="${f(Hh * 0.55)}" fill="url(#${ctx.u}be)"/>` + warts });
  // eye bulges
  const eyY = base - Hh * 1.5;
  const eyes = [];
  for (const side of [-1, 1]) {
    const ex = cx + side * W * 0.45;
    out += part(ctx, ell(ex, eyY, W * 0.3, W * 0.28), { fill: 'b', shade: true });
    eyes.push([ex, eyY, W * 0.21 * K.eye, side]);
  }
  out += cheeks(ctx, [[cx - W * 0.5, base - Hh * 1.05], [cx + W * 0.5, base - Hh * 1.05]], W * 0.18);
  for (const [ex, ey, er, side] of eyes) out += eye(ctx, ex, ey, er, { side, lid: c.body });
  out += brows(ctx, eyes, ctx.face.brows || (ctx.K.elder ? 'elder' : null));
  if (ctx.K.elder && ctx.face.eyes !== 'closed') out += glasses(ctx, eyes);
  // wide mouth
  const my = base - Hh * 1.12;
  const mk = ctx.face.mouth;
  if (mk === 'open' || mk === 'o' || mk === 'yawn' || mk === 'tongue') {
    out += `<path d="M${f(cx - W * 0.5)} ${f(my)}Q${f(cx)} ${f(my + Hh * (mk === 'o' ? 0.25 : 0.45))} ${f(cx + W * 0.5)} ${f(my)}Q${f(cx)} ${f(my + Hh * 0.08)} ${f(cx - W * 0.5)} ${f(my)}Z" fill="#8a2f45" stroke="${c.eyeLine}" stroke-width="1.8" stroke-linejoin="round"/><ellipse cx="${f(cx)}" cy="${f(my + Hh * 0.22)}" rx="${f(W * 0.18)}" ry="${f(Hh * 0.07)}" fill="#ff8a9e"/>`;
  } else {
    out += mouth(ctx, cx, my - 2, W * 1.0, { lw: 0.7 });
  }
  out += `<circle cx="${f(cx - W * 0.1)}" cy="${f(base - Hh * 1.3)}" r="1.4" fill="${c.line}"/><circle cx="${f(cx + W * 0.1)}" cy="${f(base - Hh * 1.3)}" r="1.4" fill="${c.line}"/>`;
  // front legs
  for (const side of [-1, 1]) {
    const x = cx + side * W * 0.45;
    out += part(ctx, tube([[x, base - Hh * 0.75], [x + side * 3, base - Hh * 0.35], [x + side * 4, base - 6]], [11 * s, 9 * s]), { fill: 'b' });
    out += webFoot(ctx, x + side * 4, base, side, 0.8 * s, false);
  }
  out += babyCurl(ctx, cx, base - Hh * 1.6, Hh * 0.3);
  return { svg: out, anchors: { head: [cx, base - Hh * 1.2], headR: W * 0.7, mouth: [cx, my], top: eyY - W * 0.3, ground: 0 } };
}

function webFoot(ctx, x, y, side, k, far) {
  const c = ctx.c;
  let s = '';
  const toes = [[-0.9, 0], [0, 0.15], [0.9, 0]];
  let d = `M${f(x)} ${f(y - 6 * k)}`;
  for (const [dx] of toes) d += `L${f(x + side * 6 * k + dx * 8 * k)} ${f(y)}`;
  d += 'Z';
  s += `<path d="${d}" fill="${paint(ctx, far ? 'bd' : 'b')}" stroke="${c.line}" stroke-width="1.6" stroke-linejoin="round"/>`;
  for (const [dx] of toes) s += `<circle cx="${f(x + side * 6 * k + dx * 8 * k)}" cy="${f(y - 1)}" r="${f(2.6 * k)}" fill="${paint(ctx, far ? 'bd' : 'b')}" stroke="${c.line}" stroke-width="1.2"/>`;
  return s;
}
