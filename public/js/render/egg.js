// Species-colored, patterned egg on a little nest (or sand for aquatic species). Pet space, ground y = 0.
import { f, mix, lighten, darken, hash, validHex, lineOf } from './util.js';
import { patternDef, radial } from './pet/kit.js';
import { normalizeSpecies } from './pet/index.js';
import { isAquatic } from '../data/plans.js';

export const EGG_H = 62; // half height
export const EGG_W = 46; // half width

export function eggPath(cx = 0, cy = -EGG_H - 10, W = EGG_W, H = EGG_H) {
  const pts = [];
  const n = 24;
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    pts.push([cx + W * Math.cos(t) * (1 + 0.1 * Math.sin(t)), cy + H * Math.sin(t)]);
  }
  // closed Catmull-Rom (inline to avoid bbox tracking side effects)
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d + 'Z';
}

/** Crack polyline across the egg at height y (pet space), for crack level 1..3. */
export function crackPath(level, cy = -EGG_H - 10) {
  const y = cy - 6;
  const zig = [[-EGG_W * 1.05, y + 4], [-30, y - 6], [-20, y + 5], [-10, y - 7], [0, y + 4], [10, y - 6], [20, y + 6], [30, y - 5], [EGG_W * 1.05, y + 3]];
  const n = level >= 3 ? zig.length : level === 2 ? 6 : 4;
  const start = level >= 3 ? 0 : 2;
  const pts = zig.slice(start, start + n);
  return pts.map((p, i) => `${i ? 'L' : 'M'}${f(p[0])} ${f(p[1])}`).join('');
}

/** Egg top half (above the crack) and bottom half as separate paths for the hatch animation. */
export function eggHalves(cy = -EGG_H - 10) {
  const full = crackPath(3, cy);
  const y = cy - 6;
  const topD = `${full}L${f(EGG_W * 1.2)} ${f(y - 80)}L${f(-EGG_W * 1.2)} ${f(y - 80)}Z`;
  const botD = `${full}L${f(EGG_W * 1.2)} ${f(y + 90)}L${f(-EGG_W * 1.2)} ${f(y + 90)}Z`;
  return { topD, botD };
}

/**
 * @returns {{ defs, back, egg, front, anchors }}  back = nest behind egg, front = nest rim in front.
 * opts: { u, crack: 0..3, anim }
 */
export function buildEgg(species, opts = {}) {
  const sp = normalizeSpecies(species);
  const u = opts.u;
  const body = mix(sp.colors.body, '#ffffff', 0.42);
  const accent = sp.colors.accent;
  const pattern = sp.pattern === 'none' || sp.pattern === 'gradient' || sp.pattern === 'scales' ? 'speckles' : sp.pattern;
  const pctx = {
    u: `${u}e`, c: { accent: mix(accent, body, 0.12), body }, pattern, seed: sp.id, seedN: hash(sp.id) % 1000, patRot: 0,
    patScale: pattern === 'stripes' ? 1.3 : 1.15,
  };
  const pid = `${u}ept`;
  const defs = radial(`${u}eg`, '#ffffff', body, darken(body, 0.22), { cx: 0.38, cy: 0.3, r: 0.8, fx: 0.3, fy: 0.22, mid: 0.45 })
    + patternDef(pctx)
    + `<radialGradient id="${u}es" cx=".38" cy=".3" r=".8" fx=".3" fy=".22"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".4" stop-color="#fff" stop-opacity="0"/><stop offset=".75" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></radialGradient>`
    + `<linearGradient id="${u}nest" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9a55a"/><stop offset="1" stop-color="#8a5a2a"/></linearGradient>`;
  const line = lineOf(body);
  const d = eggPath();
  const crack = opts.crack || 0;
  let egg = `<path d="${d}" fill="url(#${u}eg)"/>`
    + `<path d="${d}" fill="url(#${pid})" opacity=".85"/>`
    + `<path d="${d}" fill="url(#${u}es)"/>`
    + `<path d="${d}" fill="none" stroke="${line}" stroke-width="2.4"/>`
    + `<ellipse cx="-18" cy="-112" rx="10" ry="16" fill="#fff" opacity=".55" transform="rotate(25 -18 -112)"/>`
    + '<circle cx="-6" cy="-128" r="3.4" fill="#fff" opacity=".7"/>';
  if (crack) egg += `<path d="${crackPath(crack)}" fill="none" stroke="${darken(line, 0.2)}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>`;
  const aquatic = isAquatic(sp);
  let back = '', front = '';
  if (aquatic) {
    back = '<ellipse cx="0" cy="-4" rx="62" ry="12" fill="#e8d4a0" stroke="#b89a5a" stroke-width="2"/>';
    front = '<path d="M-58 -2Q-30 6 0 4Q30 6 58 -2Q40 10 0 10Q-40 10 -58 -2Z" fill="#d9c08a"/>'
      + '<circle cx="-40" cy="-6" r="5" fill="#f4f0e8" stroke="#b8a888" stroke-width="1.2"/><path d="M36 -4q6 -10 12 0Z" fill="#ff9a8a" stroke="#c0605a" stroke-width="1.2"/>';
  } else {
    let straws = '';
    for (let i = 0; i < 16; i++) {
      const x = -60 + i * 8, y = -10 + (i % 3) * 3;
      straws += `M${x} ${y}q10 -${4 + (i % 4)} 20 ${(i % 2) ? 2 : -2}`;
    }
    back = `<ellipse cx="0" cy="-12" rx="64" ry="16" fill="url(#${u}nest)" stroke="#6a4420" stroke-width="2"/><path d="${straws}" stroke="#f0c47a" stroke-width="1.6" fill="none" opacity=".8"/>`;
    let fs = '';
    for (let i = 0; i < 12; i++) fs += `M${-62 + i * 11} ${-6 + (i % 2) * 4}q8 6 18 ${i % 2 ? -4 : 2}`;
    front = `<path d="M-66 -10Q-40 8 0 8Q40 8 66 -10Q60 6 0 12Q-60 6 -66 -10Z" fill="url(#${u}nest)" stroke="#6a4420" stroke-width="2"/><path d="${fs}" stroke="#ffd690" stroke-width="1.5" fill="none" opacity=".75"/>`;
  }
  return {
    defs, back, egg, front, line,
    anchors: { head: [0, -EGG_H - 10], headR: EGG_W, mouth: [0, -40], top: -EGG_H * 2 - 10 },
    bbox: { x0: -66, x1: 66, y0: -EGG_H * 2 - 12, y1: 0 },
  };
}
