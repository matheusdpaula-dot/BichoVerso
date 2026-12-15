// Primates (monkey, ape, lemur), hopper (kangaroo) and bat builders.
import { f, smooth, ell, ellPts, tube, noBB, part, G, paint, mix, darken, lighten, gloss } from './kit.js';
import { mHead, ear, tail, tubePart, fuzzPts, ringsAlong, mane } from './mammal.js';
import { bez, lerp, rot, bbAdd } from '../util.js';

const PV = {
  monkey: { bw: 26, bh: 32, r: 36, snout: 'monkey', ears: 'round', earS: 0.42, earAng: 1.5, arm: 11, tail: 'prehensile' },
  ape: { bw: 36, bh: 38, r: 37, snout: 'ape', ears: 'round', earS: 0.34, earAng: 1.5, arm: 15, tail: 'none' },
  lemur: { bw: 25, bh: 32, r: 33, snout: 'lemur', ears: 'pointy', earS: 0.5, earAng: 0.75, arm: 10, tail: 'ringed' },
};

export function primate(ctx) {
  const v = PV[ctx.variant] || PV.monkey;
  const F = ctx.F, K = ctx.K, c = ctx.c;
  const bw = v.bw * K.body * ctx.sz.chunk, bh = v.bh * K.body;
  const legH = 14 * K.leg;
  const cx = -4, cy = -(legH + bh * 0.95);
  let out = '';
  // ---- tail (behind)
  let tk = v.tail;
  if (F.has('tail-none')) tk = 'none';
  else if (F.has('tail-prehensile')) tk = 'prehensile';
  else if (F.has('tail-long') && tk === 'none') tk = 'long';
  if (ctx.pattern === 'rings' && tk !== 'none') tk = 'ringed';
  if (tk !== 'none') {
    const tx = cx - bw * 0.7, ty = cy + bh * 0.6;
    const s = Math.max(0.8, K.body);
    let pts;
    if (tk === 'prehensile') {
      pts = bez([tx, ty], [tx - 40 * s, ty + 10], [tx - 46 * s, ty - 50 * s], [tx - 22 * s, ty - 70 * s], 10);
      const e = pts[pts.length - 1];
      for (let i = 1; i <= 10; i++) { const a = Math.PI + i * 0.6, rr = (12 - i * 0.75) * s; pts.push([e[0] + 12 * s + Math.cos(a) * rr, e[1] + Math.sin(a) * rr]); }
    } else {
      pts = bez([tx, ty], [tx - 44 * s, ty + 4], [tx - 30 * s, ty - 60 * s], [tx - 52 * s, ty - 100 * s], 14);
    }
    const ringed = tk === 'ringed';
    const wf = (t) => (ringed ? 13 - t * 3 : 8 - t * 3) * s;
    const tp = tubePart(ctx, pts, wf, { fill: 'b', rings: ringed ? 9 : 0, ringColor: c.accent, ringFrac: 0.5 });
    out += G(ctx, 'wag', [tx, ty], [6, 0.7, 0], tp.svg);
  }
  // ---- legs (sitting: thighs + feet)
  for (const side of [-1, 1]) {
    const lx = cx + side * bw * 0.55;
    out += part(ctx, ell(lx + 6, -legH * 0.5 - 4, bw * 0.42, legH * 0.85 + 4), { fill: side < 0 ? 'bd' : 'b', pat: true });
    out += part(ctx, smooth(ellPts(lx + 12, -5, bw * 0.38, 6.5, 10)), { fill: v.snout === 'lemur' ? 'b' : 'be', line: c.bellyLine });
  }
  // ---- arms (back arm behind body)
  const shY = cy - bh * 0.55;
  const armW = v.arm * Math.max(0.8, K.body);
  const handFill = v.snout === 'lemur' ? 'bd' : 'be';
  const arm = (side, wave) => {
    const sx = cx + side * bw * 0.82, sy = shY;
    let pts;
    if (wave) pts = bez([sx, sy], [sx + side * 14, sy - 6], [sx + side * 22, sy - 26], [sx + side * 16, sy - 44], 6);
    else if (ctx.variant === 'ape') pts = bez([sx, sy], [sx + side * 14, sy + 20], [sx + side * 14, sy + 50], [sx + side * 10, -6], 6);
    else pts = bez([sx, sy], [sx + side * 10, sy + 16], [sx + side * 10, sy + 34], [sx + side * 2 + 6, sy + 48], 6);
    const e = pts[pts.length - 1];
    let s = part(ctx, tube(pts, [armW * 1.1, armW * 0.85]), { fill: side < 0 ? 'bd' : 'b', pat: true });
    s += part(ctx, ell(e[0], e[1] + (wave ? -2 : 2), armW * 0.62, armW * 0.55), { fill: handFill, line: c.bellyLine });
    return wave ? G(ctx, 'wag', [sx, sy], [10, 1.6, 0], s) : s;
  };
  out += arm(-1, false);
  // ---- body
  const bd = smooth([[cx, cy - bh], [cx + bw * 0.8, cy - bh * 0.72], [cx + bw * 1.02, cy + bh * 0.2], [cx + bw * 0.75, cy + bh * 0.9], [cx, cy + bh * 1.02], [cx - bw * 0.75, cy + bh * 0.9], [cx - bw * 1.02, cy + bh * 0.2], [cx - bw * 0.8, cy - bh * 0.72]]);
  out += part(ctx, F.has('fluffy') ? smooth(fuzzPts([[cx, cy - bh], [cx + bw * 0.8, cy - bh * 0.72], [cx + bw * 1.02, cy + bh * 0.2], [cx + bw * 0.75, cy + bh * 0.9], [cx, cy + bh * 1.02], [cx - bw * 0.75, cy + bh * 0.9], [cx - bw * 1.02, cy + bh * 0.2], [cx - bw * 0.8, cy - bh * 0.72]], 2.5, 2)) : bd, {
    fill: 'b', pat: true, shade: true,
    inner: `<ellipse cx="${f(cx + 2)}" cy="${f(cy + bh * 0.25)}" rx="${f(bw * 0.62)}" ry="${f(bh * 0.7)}" fill="url(#${ctx.u}be)"/>`,
  });
  const wave = ctx.mood === 'happy' || ctx.mood === 'graduated';
  out += arm(1, wave);
  // ---- head
  const r = v.r * K.head * ctx.sz.head;
  const hx = cx + 3, hy = cy - bh - r * 0.62 + (ctx.lie ? 8 : 0);
  if (F.has('mane')) out += mane(ctx, hx, hy, r * 0.95);
  if (ctx.variant === 'ape') {
    // brow ridge / crest bump
    out += part(ctx, smooth(ellPts(hx, hy - r * 0.55, r * 0.72, r * 0.5, 10)), { fill: 'b' });
  }
  const head = mHead(ctx, {
    x: hx, y: hy, r, turn: 0.06, snout: v.snout, ears: F.has('ears-tufted') ? 'tufted' : v.ears, earS: v.earS, earAng: v.earAng, earInner: 'be',
    faceFill: ctx.variant === 'ape' ? 'be' : undefined, pat: false,
  });
  out += head.svg;
  return { svg: out, anchors: { head: [hx, hy], headR: r, mouth: head.mouth, top: head.top, ground: 0 } };
}

/* ------------------------------------------------------------------ kangaroo */
export function hopper(ctx) {
  const F = ctx.F, K = ctx.K, c = ctx.c;
  const s = K.body * ctx.sz.chunk;
  let out = '';
  const bx = -8, by = -62 * K.body - 8 * K.leg;
  // tail (thick, touching the ground behind)
  if (!F.has('tail-none')) {
    const pts = bez([bx - 16 * s, by + 24 * s], [bx - 40 * s, by + 46 * s], [bx - 62 * s, -10], [bx - 92 * s, -4], 10);
    out += G(ctx, 'wag', pts[0], [3, 0.6, 0], tubePart(ctx, pts, [26 * s, 7 * s], { fill: 'b', pat: true }).svg);
  }
  // far leg
  out += part(ctx, smooth(ellPts(bx - 2 * s, by + 34 * s, 22 * s, 28 * s, 10, null, -0.4)), { fill: 'bd' });
  out += part(ctx, smooth([[bx - 4 * s, -12], [bx + 46 * s, -9], [bx + 50 * s, -3], [bx - 6 * s, -2]]), { fill: 'bd' });
  // body: leaning upright oval
  const bd = smooth(ellPts(bx, by, 30 * s, 44 * s, 14, (a) => 1 + 0.08 * Math.sin(a), -0.25));
  out += part(ctx, bd, { fill: 'b', pat: true, shade: true, inner: `<ellipse cx="${f(bx + 12 * s)}" cy="${f(by + 8 * s)}" rx="${f(17 * s)}" ry="${f(34 * s)}" fill="url(#${ctx.u}be)" transform="rotate(-14 ${f(bx + 12 * s)} ${f(by + 8 * s)})"/>` });
  // pouch
  if (F.has('pouch')) {
    out += `<path d="M${f(bx + 2 * s)} ${f(by + 20 * s)}Q${f(bx + 18 * s)} ${f(by + 30 * s)} ${f(bx + 28 * s)} ${f(by + 14 * s)}" stroke="${c.bellyLine}" stroke-width="${f(2 * ctx.lw)}" fill="none" stroke-linecap="round"/>`;
    if (ctx.stage === 'adult' || ctx.stage === 'elder') {
      const jx = bx + 17 * s, jy = by + 14 * s;
      out += `<g>${part(ctx, ell(jx, jy, 9 * s, 8 * s), { fill: 'b' })}<ellipse cx="${f(jx - 3 * s)}" cy="${f(jy - 1)}" rx="1.6" ry="2" fill="#1a1010"/><ellipse cx="${f(jx + 3.5 * s)}" cy="${f(jy - 1)}" rx="1.6" ry="2" fill="#1a1010"/><ellipse cx="${f(jx + 0.5)}" cy="${f(jy + 3 * s)}" rx="1.8" ry="1.2" fill="#3a2a2a"/>`
        + part(ctx, ell(jx - 6 * s, jy - 8 * s, 2.6 * s, 5 * s), { fill: 'b', sw: 1.2 }) + part(ctx, ell(jx + 5 * s, jy - 8.5 * s, 2.6 * s, 5 * s), { fill: 'b', sw: 1.2 }) + '</g>';
      out += `<path d="M${f(bx + 4 * s)} ${f(by + 20 * s)}Q${f(bx + 18 * s)} ${f(by + 32 * s)} ${f(bx + 28 * s)} ${f(by + 15 * s)}L${f(bx + 28 * s)} ${f(by + 26 * s)}Q${f(bx + 16 * s)} ${f(by + 40 * s)} ${f(bx + 4 * s)} ${f(by + 28 * s)}Z" fill="${paint(ctx, 'be')}"/>`;
    }
  }
  // near leg: big thigh + long foot
  out += part(ctx, smooth([[bx + 2 * s, -14], [bx + 52 * s, -10], [bx + 56 * s, -3], [bx + 50 * s, 0], [bx, 0], [bx - 8 * s, -6]]), { fill: 'b' });
  out += part(ctx, smooth(ellPts(bx + 6 * s, by + 38 * s, 22 * s, 30 * s, 12, null, -0.5)), { fill: 'b', pat: true, shade: true });
  // arms
  for (const [side, fill] of [[-1, 'bd'], [1, 'b']]) {
    const sx = bx + 18 * s + side * 3, sy = by - 18 * s;
    const pts = bez([sx, sy], [sx + 12 * s, sy + 8 * s], [sx + 18 * s, sy + 16 * s], [sx + 20 * s, sy + 24 * s], 5);
    out += part(ctx, tube(pts, [9 * s, 7 * s]), { fill });
    out += part(ctx, ell(pts[5][0] + 1, pts[5][1] + 2, 4.5 * s, 3.8 * s), { fill: 'be', line: c.bellyLine, sw: 1.4 });
  }
  // head
  const r = 30 * K.head * ctx.sz.head;
  const hx = bx + 22 * s, hy = by - 44 * s - r * 0.35;
  const head = mHead(ctx, { x: hx, y: hy, r, turn: 0.28, snout: 'deer', ears: F.has('ears-round') ? 'round' : 'long', earS: 0.48, earAng: 0.3, h: 0.95 });
  out += head.svg;
  return { svg: out, anchors: { head: [hx, hy], headR: r, mouth: head.mouth, top: head.top, ground: 0 } };
}

/* ------------------------------------------------------------------ bat */
export function bat(ctx) {
  const K = ctx.K, c = ctx.c, F = ctx.F;
  const s = K.body;
  const membrane = mix(c.accent, c.body, 0.25);
  const memId = `${ctx.u}mem`;
  ctx.defs.push(`<linearGradient id="${memId}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${lighten(membrane, 0.15)}"/><stop offset="1" stop-color="${darken(membrane, 0.25)}"/></linearGradient>`);
  const r = 34 * K.head * ctx.sz.head;
  const sleeping = ctx.lie;
  let out = '';
  const cx = 0, cy = sleeping ? -96 : -92;
  const bw = 22 * s, bh = 28 * s;
  if (!sleeping) {
    // wings
    for (const side of [-1, 1]) {
      const sx = cx + side * bw * 0.6, sy = cy - bh * 0.35;
      const span = 86 * Math.max(0.75, s);
      const tips = [
        [sx + side * span * 0.55, sy - 40 * s], [sx + side * span, sy - 12 * s], [sx + side * span * 0.95, sy + 26 * s], [sx + side * span * 0.6, sy + 38 * s], [sx + side * 8, sy + 40 * s],
      ];
      let d = `M${f(sx)} ${f(sy - 6)}L${f(tips[0][0])} ${f(tips[0][1])}Q${f(sx + side * span * 0.85)} ${f(sy - 34 * s)} ${f(tips[1][0])} ${f(tips[1][1])}`;
      for (let i = 1; i < tips.length - 1; i++) {
        const a = tips[i], b = tips[i + 1];
        const mx = (a[0] + b[0]) / 2 - side * 6 * s, my = (a[1] + b[1]) / 2 - 10 * s;
        d += `Q${f(mx)} ${f(my)} ${f(b[0])} ${f(b[1])}`;
      }
      d += `Q${f(sx + side * 2)} ${f(sy + 30 * s)} ${f(sx)} ${f(sy + 22 * s)}Z`;
      let bones = '';
      for (let i = 0; i < tips.length - 1; i++) bones += `M${f(sx + side * 4)} ${f(sy - 2)}L${f(tips[i][0])} ${f(tips[i][1])}`;
      const wing = `<path d="${d}" fill="url(#${memId})" stroke="${darken(membrane, 0.45)}" stroke-width="${f(2 * ctx.lw)}" stroke-linejoin="round"/>`
        + `<path d="${bones}" stroke="${darken(membrane, 0.35)}" stroke-width="${f(1.6 * ctx.lw)}" fill="none" stroke-linecap="round" opacity=".8"/>`
        + `<path d="M${f(tips[0][0])} ${f(tips[0][1])}l${f(side * 3)} ${f(-5)}" stroke="${darken(membrane, 0.45)}" stroke-width="2" stroke-linecap="round"/>`;
      out += G(ctx, 'flap', [sx, sy], [side * 22, 2.2, 0], wing);
      for (const t of tips) bbAdd(t[0], t[1]);
    }
    // feet
    for (const side of [-1, 1]) out += part(ctx, ell(cx + side * 8 * s, cy + bh * 0.98, 4 * s, 5 * s), { fill: 'bd', sw: 1.4 });
  } else {
    // branch at the top (drawn later), body wrapped in wings
  }
  // body
  let bd = smooth(fuzzPts(ellPts(cx, cy, bw, bh, 10), 1.8, 2));
  if (sleeping) bd = smooth(ellPts(cx, cy + 4, bw * 1.25, bh * 1.2, 12, (a) => 1 + 0.08 * Math.sin(a)));
  out += part(ctx, bd, { fill: sleeping ? `url(#${memId})` : 'b', pat: !sleeping, shade: true, inner: sleeping ? '' : `<ellipse cx="${cx}" cy="${f(cy + bh * 0.3)}" rx="${f(bw * 0.6)}" ry="${f(bh * 0.6)}" fill="url(#${ctx.u}be)"/>`, line: sleeping ? darken(membrane, 0.45) : undefined });
  if (sleeping) out += `<path d="M${f(cx - bw * 0.2)} ${f(cy - bh * 0.6)}Q${f(cx - bw * 0.1)} ${f(cy + bh * 0.6)} ${f(cx - bw * 0.35)} ${f(cy + bh * 1.2)}M${f(cx + bw * 0.25)} ${f(cy - bh * 0.6)}Q${f(cx + bw * 0.15)} ${f(cy + bh * 0.6)} ${f(cx + bw * 0.4)} ${f(cy + bh * 1.2)}" stroke="${darken(membrane, 0.4)}" stroke-width="1.6" fill="none"/>`;
  // head
  const hx = cx, hy = sleeping ? cy - bh * 1.05 - r * 0.45 : cy - bh * 0.85 - r * 0.6;
  const head = mHead(ctx, { x: hx, y: hy, r, turn: 0, snout: 'cat', ears: 'pointy', earS: F.has('ears-long') ? 1.05 : 0.85, earAng: 0.5, noseColor: c.nose, whiskers: false, pat: false });
  out += head.svg;
  // tiny fangs
  const [mx, my] = head.mouth;
  if (ctx.face.mouth === 'open' || ctx.face.mouth === 'smile') {
    for (const side of [-1, 1]) out += `<path d="M${f(mx + side * r * 0.12 - 2)} ${f(my + 1)}l2 ${f(r * 0.12)}l2 ${f(-r * 0.12)}Z" fill="#fff" stroke="${c.eyeLine}" stroke-width=".7"/>`;
  }
  if (sleeping) {
    // flip upside down hanging from a branch
    const pivotY = -100;
    const flipped = `<g transform="rotate(180 0 ${pivotY})">${out}${[-1, 1].map((sd) => `<path d="M${f(sd * 8)} ${f(cy + bh * 1.2)}l${f(sd * 2)} 10" stroke="${c.line}" stroke-width="3" stroke-linecap="round"/>`).join('')}</g>`;
    const branchY = 2 * pivotY - (cy + bh * 1.2 + 12);
    const branch = `<path d="M-90 ${f(branchY - 5)}Q0 ${f(branchY - 9)} 90 ${f(branchY - 4)}L90 ${f(branchY + 6)}Q0 ${f(branchY + 8)} -90 ${f(branchY + 5)}Z" fill="#8a5a34" stroke="#4a2e18" stroke-width="2"/>`;
    smooth([[-90, branchY - 8], [90, branchY - 8], [0, 2 * pivotY - (hy - r)]]);
    const ay = 2 * pivotY - hy;
    return { svg: branch + flipped, anchors: { head: [0, ay], headR: r, mouth: [0, ay - r * 0.4], top: ay - r, ground: 0, hang: true } };
  }
  return { svg: out, anchors: { head: [hx, hy], headR: r, mouth: head.mouth, top: head.top, ground: 0 } };
}
