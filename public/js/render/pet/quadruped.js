// Quadruped builder (21 variants) + special shapes for sloth, armadillo, hedgehog.
import { f, smooth, ell, ellPts, tube, noBB, part, G, paint, mix, darken, lighten, gloss, stroke } from './kit.js';
import { mHead, ear, tail, leg, tuckedPaws, fuzzPts, tubePart, ringsAlong, tubePts } from './mammal.js';
import { bez, lerp } from '../util.js';

const V = {
  feline: { L: 46, H: 22, leg: 30, legW: 12, foot: 'paw', head: { r: 37, snout: 'cat', ears: 'pointy' }, tail: 'long' },
  canine: { L: 46, H: 21, leg: 33, legW: 12, foot: 'paw', head: { r: 35, snout: 'dog', ears: 'pointy', earS: 0.7 }, tail: 'bushy' },
  bovine: { L: 54, H: 28, leg: 30, legW: 15, foot: 'hoof', cloven: true, head: { r: 33, snout: 'long', ears: 'side', earS: 0.55, h: 0.95 }, tail: 'tuft', headUp: 0.15 },
  equine: { L: 50, H: 24, leg: 44, legW: 12, foot: 'hoof', neck: { len: 30, ang: -1.0, w: 30 }, head: { r: 29, snout: 'long', ears: 'pointy', earS: 0.6, h: 1 }, tail: 'hair', neckMane: true },
  deer: { L: 44, H: 21, leg: 46, legW: 9, foot: 'hoof', cloven: true, neck: { len: 26, ang: -1.1, w: 24 }, head: { r: 30, snout: 'deer', ears: 'side', earS: 0.75 }, tail: 'short' },
  pig: { L: 48, H: 29, leg: 18, legW: 12, foot: 'hoof', cloven: true, head: { r: 36, snout: 'pig', ears: 'pointy', earS: 0.55, earAng: 0.85 }, tail: 'curly' },
  rodent: { L: 36, H: 27, leg: 11, legW: 11, foot: 'paw', head: { r: 37, snout: 'rodent', ears: 'round', earS: 0.62 }, tail: 'thin', round: true },
  rabbit: { L: 36, H: 29, leg: 11, legW: 12, foot: 'paw', head: { r: 36, snout: 'rabbit', ears: 'long', earS: 0.62 }, tail: 'cotton', round: true },
  bear: { L: 52, H: 30, leg: 26, legW: 17, foot: 'claw', head: { r: 38, snout: 'bear', ears: 'round', earS: 0.5 }, tail: 'short' },
  elephant: { L: 56, H: 35, leg: 30, legW: 21, foot: 'pillar', head: { r: 40, snout: 'trunk', ears: 'big' }, tail: 'tuft' },
  giraffe: { L: 40, H: 21, leg: 66, legW: 9, foot: 'hoof', cloven: true, neck: { len: 78, ang: -1.28, w: 22 }, head: { r: 24, snout: 'long', ears: 'side', earS: 0.6, ossicones: true }, tail: 'tuft', neckMane: 'short' },
  rhino: { L: 56, H: 31, leg: 24, legW: 18, foot: 'pillar', head: { r: 33, snout: 'rhino', ears: 'pointy', earS: 0.45, horn: true }, tail: 'thin' },
  hippo: { L: 58, H: 33, leg: 18, legW: 19, foot: 'pillar', head: { r: 38, snout: 'hippo', ears: 'tiny', earS: 0.42, w: 1.08 }, tail: 'short' },
  anteater: { L: 50, H: 24, leg: 28, legW: 12, foot: 'claw', head: { r: 25, snout: 'tube', ears: 'tiny', earS: 0.5 }, tail: 'bushy', tailS: 1.15 },
  mustelid: { L: 56, H: 18, leg: 16, legW: 10, foot: 'paw', head: { r: 32, snout: 'dog', ears: 'round', earS: 0.42 }, tail: 'long', tailW: 11 },
  raccoon: { L: 44, H: 23, leg: 24, legW: 11, foot: 'paw', head: { r: 35, snout: 'raccoon', ears: 'pointy', earS: 0.6, mask: true }, tail: 'bushy', tailRings: 5 },
  camel: { L: 48, H: 24, leg: 54, legW: 10, foot: 'pillar', neck: { len: 46, ang: -0.55, w: 20, camel: true }, head: { r: 25, snout: 'camel', ears: 'tiny', earS: 0.6 }, tail: 'tuft', hump: 1 },
  marsupial: { L: 42, H: 25, leg: 22, legW: 11, foot: 'paw', head: { r: 35, snout: 'dog', ears: 'round', earS: 0.62 }, tail: 'thin' },
};

function earFromFeatures(ctx, v, variant) {
  const F = ctx.F;
  let ears = v.head.ears, earS = v.head.earS || 0.62;
  if (F.has('ears-none')) ears = 'none';
  else if (F.has('ears-long')) {
    if (variant === 'canine' || variant === 'feline') {
      if (variant === 'canine' && (ctx.habitat === 'farm' || ctx.habitat === 'urban') && !F.has('ears-pointy')) { ears = 'floppy'; earS = 0.72; } else { ears = 'pointy'; earS = 1.0; }
    } else if (variant === 'bovine' || variant === 'deer') { ears = 'side'; earS *= 1.3; } else { ears = 'long'; earS = Math.max(earS, 0.55); }
  } else if (F.has('ears-tufted')) { ears = 'tufted'; } else if (F.has('ears-pointy')) { ears = v.head.ears === 'side' ? 'side' : 'pointy'; } else if (F.has('ears-round')) { ears = v.head.ears === 'side' ? 'side' : 'round'; }
  return { ears, earS };
}

function tailFromFeatures(ctx, v) {
  const F = ctx.F;
  if (F.has('tail-none')) return 'none';
  if (F.has('tail-prehensile')) return 'prehensile';
  if (F.has('tail-flat')) return 'flat';
  if (F.has('tail-bushy')) return 'bushy';
  if (F.has('tail-tuft')) return 'tuft';
  if (F.has('tail-short')) return v.tail === 'cotton' ? 'cotton' : v.tail === 'curly' ? 'curly' : 'short';
  if (F.has('tail-long')) return v.tail === 'thin' || v.tail === 'hair' || v.tail === 'bushy' || v.tail === 'tuft' ? v.tail : 'long';
  return v.tail;
}

export function quadruped(ctx) {
  const variant = ctx.variant;
  if (variant === 'sloth') return sloth(ctx);
  if (variant === 'armadillo') return armadillo(ctx);
  if (variant === 'hedgehog') return hedgehog(ctx);
  const v = V[variant] || V.canine;
  const F = ctx.F, K = ctx.K, c = ctx.c;
  const ch = ctx.sz.chunk;
  const L = v.L * K.body * (F.has('fluffy') && variant === 'bovine' ? 1.04 : 1);
  const H = v.H * K.body * ch;
  let legLen = v.leg * K.leg * (F.has('long-legs') ? 1.3 : 1);
  const legW = v.legW * Math.max(0.8, K.body) * ch * (K.baby ? 1.08 : 1);
  const lie = ctx.lie;
  const bx = -6;
  const by = lie ? -H * 0.92 : -(legLen + H * 0.88);
  const { ears, earS } = earFromFeatures(ctx, v, variant);
  const tailKind = tailFromFeatures(ctx, v);
  const foot = F.has('claws') && v.foot === 'paw' ? 'claw' : v.foot;
  let out = '';
  // ---------- body shape
  const r0 = v.round ? 0.12 : 0;
  const bodyPts = [
    [bx - L, by - H * 0.05], [bx - L * 0.86, by - H * (0.78 + r0)], [bx - L * 0.3, by - H * 1.0], [bx + L * 0.4, by - H * (0.98 + r0)],
    [bx + L * 0.92, by - H * 0.5], [bx + L * 1.0, by + H * 0.25], [bx + L * 0.62, by + H * 0.95], [bx, by + H * 1.02], [bx - L * 0.72, by + H * 0.85],
  ];
  const fluffyBody = F.has('fluffy') && (variant === 'bovine' || variant === 'camel' || variant === 'marsupial' || variant === 'rodent');
  const bodyD = smooth(fluffyBody ? fuzzPts(bodyPts, 3.2, 3) : bodyPts);
  // ---------- tail (behind)
  const tailX = bx - L * 0.92, tailY = by - H * 0.45;
  if (tailKind !== 'none' && !lie) {
    out += tail(ctx, tailKind, tailX, tailY, (v.tailS || 1) * Math.max(0.75, K.body), {
      rings: v.tailRings || (ctx.pattern === 'rings' ? 6 : 0), w0: v.tailW, pat: true,
      tip: variant === 'canine' ? c.belly : variant === 'anteater' ? false : undefined,
      up: tailKind === 'bushy' && variant === 'anteater' ? 0.2 : (variant === 'canine' ? 0.55 : 1), tuftFill: 'ac',
      pinkish: variant === 'rodent' || variant === 'marsupial',
      amp: variant === 'canine' ? 14 : 9, freq: variant === 'canine' ? 2.2 : 1,
    });
  } else if (tailKind !== 'none' && lie) {
    const pts = bez([tailX, tailY + H * 0.5], [tailX - 18, -4], [tailX + 10, -2], [tailX + 34, -4], 8);
    out += tubePart(ctx, pts, [9 * K.body, 6 * K.body], { fill: tailKind === 'thin' ? 'pk' : 'b' }).svg;
  }
  // ---------- hump(s) behind the body outline
  const humps = variant === 'camel' ? (F.has('hump') ? 2 : (F.has('long-neck') ? 0 : 1)) : (F.has('hump') ? 1 : 0);
  if (humps) {
    const hx = variant === 'camel' ? [bx - L * 0.05] : [bx + L * 0.45];
    if (humps === 2) { hx[0] = bx - L * 0.35; hx.push(bx + L * 0.25); }
    for (const x of hx) out += part(ctx, smooth(ellPts(x, by - H * 0.95, L * (humps === 2 ? 0.3 : 0.42), H * 0.75, 12, (a) => (Math.sin(a) > 0 ? 0.7 : 1))), { fill: 'b', pat: true });
  }
  // ---------- far legs
  const fX = bx + L * 0.55, bX = bx - L * 0.55;
  const legTop = by + H * 0.3;
  if (!lie) {
    out += leg(ctx, fX + 8, legTop, legW * 0.94, foot, true, { ground: -3, cloven: v.cloven });
    out += leg(ctx, bX + 8, legTop, legW * 0.94, foot, true, { ground: -3, cloven: v.cloven, thigh: 1.35 });
  }
  // ---------- body
  const bellyInner = `<ellipse cx="${f(bx + L * 0.1)}" cy="${f(by + H * 0.92)}" rx="${f(L * 0.78)}" ry="${f(H * 0.55)}" fill="url(#${ctx.u}be)"/>`;
  out += part(ctx, bodyD, { fill: 'b', pat: true, inner: bellyInner, shade: true });
  if (F.has('pouch') && !lie) out += `<path d="M${f(bx - L * 0.1)} ${f(by + H * 0.35)}Q${f(bx + L * 0.25)} ${f(by + H * 1.05)} ${f(bx + L * 0.55)} ${f(by + H * 0.35)}" fill="none" stroke="${c.bellyLine}" stroke-width="${f(1.8 * ctx.lw)}" stroke-linecap="round"/>`;
  if (F.has('quills') || F.has('spikes')) out += backSpikes(ctx, bx, by, L, H, F.has('quills'));
  // ---------- near legs
  if (!lie) {
    out += leg(ctx, bX, legTop, legW, foot, false, { cloven: v.cloven, thigh: 1.4, pat: true });
    out += leg(ctx, fX, legTop, legW, foot, false, { cloven: v.cloven, pat: true });
  } else {
    out += tuckedPaws(ctx, [bx + L * 0.55, bx + L * 0.85], legW, v.foot === 'hoof' ? 'hoof' : 'paw');
  }
  // ---------- neck & head
  let hd = v.head;
  if (variant === 'rodent' && (ctx.sp.size === 'large' || ctx.sp.size === 'huge' || (ctx.sp.size === 'medium' && F.has('tail-none')))) hd = { r: 33, snout: 'long', ears: 'tiny', earS: 0.5, h: 0.95, muzzle: 'bd' };
  if (variant === 'marsupial' && F.has('ears-round') && (F.has('tail-none') || F.has('fluffy'))) hd = { r: 37, snout: 'koala', ears: 'round', earS: 0.78, earInner: 'be', fluffyEars: true };
  let r = hd.r * K.head * ctx.sz.head;
  let hx, hy;
  if (v.neck && !lie) {
    const n = v.neck;
    const nLen = n.len * (F.has('long-neck') ? 1.35 : 1) * (K.baby ? 0.7 : K.child ? 0.85 : 1);
    const base = [bx + L * 0.68, by - H * 0.45];
    let end;
    let pts;
    if (n.camel) {
      end = [base[0] + nLen * 0.95, base[1] - nLen * 0.55];
      pts = bez(base, [base[0] + nLen * 0.55, base[1] + nLen * 0.15], [base[0] + nLen * 0.75, base[1] - nLen * 0.05], end, 8);
    } else {
      end = [base[0] + Math.cos(n.ang) * nLen, base[1] + Math.sin(n.ang) * nLen];
      pts = bez(base, [lerp(base[0], end[0], 0.35), lerp(base[1], end[1], 0.3)], [lerp(base[0], end[0], 0.7), lerp(base[1], end[1], 0.72)], end, 8);
    }
    const nw = n.w * Math.max(0.8, K.body) * ch;
    const wf = (t) => nw * (1.25 - t * 0.45);
    if (v.neckMane && !(v.neckMane === 'short' && !F.has('mane'))) out += neckMane(ctx, pts, wf, v.neckMane === 'short');
    const nd = tube(pts, wf, { capEnd: false });
    out += part(ctx, nd, { fill: 'b', pat: true, inner: `<path d="${noBB(() => tube(pts.map(([x, y]) => [x + nw * 0.32, y + nw * 0.12]), (t) => wf(t) * 0.45, { capEnd: false }))}" fill="url(#${ctx.u}be)" opacity=".9"/>`, shade: true });
    hx = end[0] + r * 0.2; hy = end[1] - r * 0.25;
  } else {
    hx = bx + L * 0.85; hy = by - H * 0.5 - r * 0.62 + (v.headUp || 0) * r;
    if (lie) { hx = bx + L * 0.92; hy = -r * 0.98 - (v.neck ? 8 : 0); }
    if (variant === 'hippo' || variant === 'rhino') { hx += r * 0.25; hy += r * 0.35; }
    if (variant === 'mustelid') { hx += r * 0.1; }
  }
  const forelock = variant === 'equine' && (F.has('mane') || v.neckMane) ? forelockSvg(ctx, hx, hy, r) : '';
  const head = mHead(ctx, {
    x: hx, y: hy, r, w: hd.w || 1, h: hd.h || 1, turn: hd.turn != null ? hd.turn : 0.22, snout: F.has('beak-flat') ? 'bill' : (F.has('trunk') && variant !== 'elephant' ? 'trunk' : hd.snout),
    ears: hd.ears === 'tiny' || hd.snout === 'koala' ? hd.ears : ears, earS: hd.snout === 'koala' || hd.ears === 'tiny' ? hd.earS : earS, earAng: hd.earAng, mane: F.has('mane') && variant === 'feline',
    ossicones: hd.ossicones, mask: hd.mask, horn: hd.horn, hornsKind: F.has('horns') ? (F.has('beard') ? 'goat' : variant === 'deer' ? 'straight' : 'curved') : null,
    forelock, cheekFluff: F.has('mane') && ['canine', 'bovine', 'pig', 'bear', 'rodent', 'mustelid', 'raccoon', 'marsupial'].includes(variant),
    muzzleFill: hd.muzzle || (variant === 'equine' && ctx.c.belly === ctx.c.body ? 'bd' : undefined), earInner: hd.earInner,
    noseDark: variant !== 'feline',
  });
  out += head.svg;
  return {
    svg: out,
    anchors: { head: [hx, hy], headR: r, mouth: head.mouth, top: head.top, ground: 0 },
  };
}

function neckMane(ctx, pts, wf, short) {
  const c = ctx.c;
  const spikes = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
    const nx = dy / L, ny = -dx / L; // left normal (toward back/up of neck)
    const hw = wf(i / (n - 1)) / 2;
    const len = short ? 4 : 10 + (i % 2) * 4;
    spikes.push([pts[i][0] + nx * (hw - 2), pts[i][1] + ny * (hw - 2)]);
    spikes.push([pts[i][0] + nx * (hw + len) - dx / L * 4, pts[i][1] + ny * (hw + len) - dy / L * 4]);
  }
  const base = [];
  for (let i = n - 1; i >= 0; i--) base.push([pts[i][0], pts[i][1]]);
  const d = smooth([...spikes.filter((_, i) => true), ...base], 0.9);
  return part(ctx, d, { fill: 'ac', line: c.accentLine });
}

function forelockSvg(ctx, x, y, r) {
  const d = smooth([[x - r * 0.35, y - r * 0.85], [x - r * 0.05, y - r * 1.12], [x + r * 0.32, y - r * 0.9], [x + r * 0.2, y - r * 0.55], [x + r * 0.05, y - r * 0.42], [x - r * 0.1, y - r * 0.62]]);
  return part(ctx, d, { fill: 'ac', line: ctx.c.accentLine, sw: 1.6 });
}

function backSpikes(ctx, bx, by, L, H, quills) {
  let s = '';
  const n = quills ? 9 : 6;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const x = bx - L * 0.8 + t * L * 1.4;
    const yy = by - H * (0.92 + Math.sin(t * Math.PI) * 0.12);
    const a = -0.5 + t * 0.4;
    const len = quills ? 22 : 10;
    s += `<path d="M${f(x - 5)} ${f(yy + 4)}L${f(x + Math.sin(a) * len)} ${f(yy - Math.cos(a) * len)}L${f(x + 5)} ${f(yy + 4)}Z" fill="${quills ? mix(ctx.c.accent, '#ffffff', 0.15) : ctx.c.accent}" stroke="${ctx.c.accentLine}" stroke-width="${f(1.3 * ctx.lw)}" stroke-linejoin="round"/>`;
  }
  return s;
}

/* ------------------------------------------------------------------ sloth: hanging from a branch */
function sloth(ctx) {
  const K = ctx.K, c = ctx.c;
  const r = 34 * K.head * ctx.sz.head;
  const bw = 34 * K.body, bh = 40 * K.body;
  const branchY = -172;
  let out = '';
  // branch
  const brD = smooth([[-96, branchY - 6], [0, branchY - 9], [96, branchY - 5], [96, branchY + 7], [0, branchY + 9], [-96, branchY + 6]]);
  out += `<path d="${brD}" fill="#8a5a34" stroke="#4a2e18" stroke-width="2.2"/>`
    + `<path d="M-70 ${branchY - 2}q14 3 28 0M10 ${branchY + 2}q16 -3 30 0" stroke="#5e3a20" stroke-width="1.4" fill="none" opacity=".7"/>`
    + `<path d="M60 ${branchY - 6}q6 -14 18 -16q-4 10 -18 16Z" fill="#6fae4a" stroke="#3c6e2a" stroke-width="1.4"/>`;
  const cx = 0, cy = ctx.lie ? -80 : -96;
  // arms up to the branch
  for (const side of [-1, 1]) {
    const sx = cx + side * bw * 0.6, sy = cy - bh * 0.55;
    const hx = cx + side * bw * 1.25, hy = branchY + 2;
    out += tubePart(ctx, [[sx, sy], [sx + side * 8, (sy + hy) / 2], [hx, hy + 4]], [15, 11], { fill: side < 0 ? 'bd' : 'b' }).svg;
    for (let i = 0; i < 3; i++) out += `<path d="M${f(hx - 5 + i * 5)} ${f(hy - 1)}q2 -8 7 -9" stroke="#f1e8d4" stroke-width="2" fill="none" stroke-linecap="round"/>`;
  }
  // legs hanging/gripping
  for (const side of [-1, 1]) {
    const sx = cx + side * bw * 0.55, sy = cy + bh * 0.62;
    out += tubePart(ctx, [[sx, sy - 6], [sx + side * 14, sy + 8], [sx + side * 22, sy + 2]], [15, 11], { fill: 'bd' }).svg;
  }
  // body
  const bd = smooth(fuzzPts(ellPts(cx, cy, bw, bh, 12), 2.4, 2));
  out += part(ctx, bd, { fill: 'b', pat: true, inner: `<ellipse cx="${cx}" cy="${f(cy + bh * 0.2)}" rx="${f(bw * 0.6)}" ry="${f(bh * 0.65)}" fill="url(#${ctx.u}be)" opacity=".8"/>`, shade: true });
  // head (frontal, eye stripes)
  const hx = cx + 6, hy = cy - bh * 0.85;
  const maskColor = c.accent;
  const faceMask = `<path d="${noBB(() => smooth(ellPts(hx, hy + r * 0.08, r * 0.78, r * 0.62, 12)))}" fill="${c.belly}"/>`
    + [-1, 1].map((s) => `<path d="${noBB(() => smooth([[hx + s * r * 0.08, hy - r * 0.08], [hx + s * r * 0.5, hy - r * 0.18], [hx + s * r * 0.82, hy + r * 0.08], [hx + s * r * 0.62, hy + r * 0.22], [hx + s * r * 0.2, hy + r * 0.12]]))}" fill="${maskColor}"/>`).join('');
  const head = mHead(ctx, { x: hx, y: hy, r, turn: 0.05, snout: 'bear', ears: 'none', faceMask, muzzleFill: 'be', whiskers: false });
  out += head.svg;
  return { svg: out, anchors: { head: [hx, hy], headR: r, mouth: head.mouth, top: branchY - 10, ground: 0, hang: true } };
}

/* ------------------------------------------------------------------ armadillo: banded shell */
function armadillo(ctx) {
  const K = ctx.K, c = ctx.c;
  const L = 52 * K.body, H = 30 * K.body * ctx.sz.chunk;
  const legLen = ctx.lie ? 0 : 14 * K.leg;
  const bx = -4, by = -(legLen + H * 0.7);
  let out = '';
  // tail
  const tp = bez([bx - L * 0.9, by + H * 0.3], [bx - L * 1.3, by + H * 0.5], [bx - L * 1.5, by + H * 0.7], [bx - L * 1.7, -6], 8);
  out += G(ctx, 'wag', tp[0], [6, 0.8, 0], tubePart(ctx, tp, [14, 4], { fill: 'ac', line: c.accentLine, rings: 5, ringColor: c.accentD }).svg);
  // legs
  if (!ctx.lie) for (const [x, far] of [[bx + L * 0.5 + 6, true], [bx - L * 0.5 + 6, true], [bx - L * 0.5, false], [bx + L * 0.5, false]]) out += leg(ctx, x, by + H * 0.2, 11, 'claw', far, { ground: far ? -3 : 0, fill: 'be' });
  // shell
  const sd = smooth([[bx - L, by + H * 0.55], [bx - L * 0.95, by - H * 0.4], [bx - L * 0.5, by - H * 1.05], [bx + L * 0.2, by - H * 1.12], [bx + L * 0.8, by - H * 0.6], [bx + L, by + H * 0.55]]);
  let bands = '';
  for (let i = -3; i <= 3; i++) {
    const x = bx + i * L * 0.2;
    bands += `<path d="M${f(x - 4)} ${f(by + H * 0.7)}Q${f(x + 2)} ${f(by - H * 0.2)} ${f(x + 2 + i * 2)} ${f(by - H * 1.3)}" stroke="${c.accentD}" stroke-width="2.4" fill="none" opacity=".7"/>`;
    for (let j = 0; j < 4; j++) bands += `<circle cx="${f(x - 1 + j * 0.8 - 6)}" cy="${f(by + H * 0.4 - j * H * 0.38)}" r="1.6" fill="${c.accentL}" opacity=".7"/>`;
  }
  out += part(ctx, sd, { fill: 'ac', line: c.accentLine, inner: bands, shade: true });
  out += `<path d="M${f(bx - L)} ${f(by + H * 0.55)}L${f(bx + L)} ${f(by + H * 0.55)}" stroke="${c.accentLine}" stroke-width="2.4" stroke-linecap="round"/>`;
  // head
  const r = 26 * K.head * ctx.sz.head;
  const hx = bx + L * 0.95 + r * 0.2, hy = by + H * 0.1 - r * 0.2;
  // helmet cap
  const head = mHead(ctx, { x: hx, y: hy, r, turn: 0.3, snout: 'dog', ears: 'long', earS: 0.45, earFill: 'be', fill: 'be', pat: false, muzzleFill: 'be' });
  out += head.svg;
  out += part(ctx, smooth([[hx - r * 0.75, hy - r * 0.55], [hx, hy - r * 1.0], [hx + r * 0.65, hy - r * 0.6], [hx + r * 0.2, hy - r * 0.45], [hx - r * 0.4, hy - r * 0.42]]), { fill: 'ac', line: c.accentLine, sw: 1.6 });
  return { svg: out, anchors: { head: [hx, hy], headR: r, mouth: head.mouth, top: Math.min(head.top, by - H * 1.12), ground: 0 } };
}

/* ------------------------------------------------------------------ hedgehog: ball of quills */
function hedgehog(ctx) {
  const K = ctx.K, c = ctx.c;
  const R = 46 * K.body * ctx.sz.chunk;
  const cx = -8, cy = -R * 0.82 - (ctx.lie ? 0 : 6 * K.leg);
  let out = '';
  // feet
  if (!ctx.lie) for (const [x, far] of [[cx + R * 0.45 + 5, true], [cx - R * 0.4 + 5, true], [cx - R * 0.4, false], [cx + R * 0.45, false]]) out += part(ctx, ell(x, -5, 8, 5.5), { fill: far ? '#c99a7a' : '#e3b597', line: '#8a5a44' });
  // quill coat
  const n = 26;
  const pts = [];
  for (let i = 0; i < n * 2; i++) {
    const a = Math.PI * 0.62 + (i / (n * 2)) * Math.PI * 1.75;
    const rr = R * (i % 2 ? 1.0 : 1.3);
    pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.9]);
  }
  pts.push([cx + R * 0.6, cy + R * 0.7]);
  const qd = `M${pts.map((p) => `${f(p[0])} ${f(p[1])}`).join('L')}Z`;
  let lines = '';
  for (let i = 0; i < 30; i++) {
    const a = Math.PI * 0.75 + (i / 30) * Math.PI * 1.45;
    const r1 = R * (0.4 + (i % 3) * 0.12), r2 = r1 + R * 0.38;
    lines += `M${f(cx + Math.cos(a) * r1)} ${f(cy + Math.sin(a) * r1 * 0.9)}L${f(cx + Math.cos(a + 0.12) * r2)} ${f(cy + Math.sin(a + 0.12) * r2 * 0.9)}`;
  }
  out += part(ctx, qd, { fill: 'ac', line: c.accentLine, inner: `<path d="${lines}" stroke="${lighten(c.accent, 0.45)}" stroke-width="1.6" stroke-linecap="round" opacity=".55"/>`, shade: true });
  // face/body (belly colored)
  const r = 30 * K.head * ctx.sz.head;
  const hx = cx + R * 0.62, hy = cy + R * 0.18;
  const head = mHead(ctx, { x: hx, y: hy, r, turn: 0.35, snout: 'raccoon', ears: 'round', earS: 0.38, fill: 'be', pat: false, muzzleFill: 'be' });
  out += head.svg;
  return { svg: out, anchors: { head: [hx, hy], headR: r, mouth: head.mouth, top: cy - R * 1.2, ground: 0 } };
}
