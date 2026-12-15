// petSVG: static, script-free thumbnail markup with unique ids.
import { uid, esc, f } from './util.js';
import { buildPet } from './pet/index.js';
import { buildEgg } from './egg.js';
import { moodOverlay } from './moods.js';
import { DIET_FOOD } from '../data/plans.js';

const VB = { x: -110, y: -204, w: 220, h: 224 };
const STAGE_SCALE = { baby: 0.82, child: 0.92, adult: 1, elder: 1 };

/** Fit transform for a pet bbox into the thumbnail frame (ground at y = 0). */
export function fitFor(bbox, { maxW = 200, maxH = 190, maxScale = 1.3 } = {}) {
  const w = Math.max(20, bbox.x1 - bbox.x0);
  const h = Math.max(20, Math.max(bbox.y1, 0) - bbox.y0);
  const s = Math.min(maxScale, maxW / w, maxH / h);
  return { s, dx: -((bbox.x0 + bbox.x1) / 2) * s };
}

function shadow(u, rx, op = 1) {
  return `<ellipse cx="0" cy="2" rx="${f(rx)}" ry="${f(rx * 0.13)}" fill="url(#${u}gs0)" opacity="${op}"/>`;
}
function shadowDef(u) {
  return `<radialGradient id="${u}gs0"><stop offset="0" stop-color="#1a1030" stop-opacity=".34"/><stop offset=".7" stop-color="#1a1030" stop-opacity=".14"/><stop offset="1" stop-color="#1a1030" stop-opacity="0"/></radialGradient>`;
}

export function petSVG(species, { stage = 'adult', mood = 'happy', size = 160 } = {}) {
  const u = uid('t');
  const name = esc(species && species.name ? species.name : '');
  const px = Math.max(8, Math.min(2048, Number(size) || 160));
  const open = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${VB.x} ${VB.y} ${VB.w} ${VB.h}" width="${px}" height="${px}" role="img"${name ? ` aria-label="${name}"` : ''}>`;
  if (stage === 'egg' || mood === 'egg') {
    const E = buildEgg(species, { u });
    const s = 1.25;
    return `${open}<defs>${E.defs}${shadowDef(u)}</defs>${shadow(u, 80)}<g transform="scale(${s})">${E.back}${E.egg}${E.front}</g></svg>`;
  }
  const P = buildPet(species, { stage, mood, u });
  const float = P.motion === 'swim' || P.motion === 'fly';
  const calm = mood === 'happy' || mood === 'content';
  const st = STAGE_SCALE[stage] || 1;
  let s, dx, dy = 0;
  if (float) {
    const b = P.bbox, h = Math.max(20, b.yb - b.y0), w0 = Math.max(20, b.x1 - b.x0);
    s = Math.min(1.3, 196 / w0, (calm ? 176 : 150) / h) * st;
    dx = -((b.x0 + b.x1) / 2) * s;
    dy = -88 - ((b.y0 + b.yb) / 2) * s + (calm ? 0 : 14);
  } else {
    const fit = fitFor(P.bbox, { maxH: calm ? 190 : 160 });
    s = fit.s * st; dx = fit.dx * st;
    if (mood === 'dead') dy -= 12;
  }
  const k = 1 / s;
  const food = DIET_FOOD[P.sp.diet] || 'fruit';
  const ov = moodOverlay(mood, P.anchors, P.bbox, { k, u, food });
  const swim = float;
  const w = (P.bbox.x1 - P.bbox.x0) * s;
  const sh = shadow(u, Math.min(95, w * 0.42), swim || mood === 'dead' ? 0.45 : 1);
  return `${open}<defs>${P.defs}${shadowDef(u)}</defs>${sh}`
    + `<g transform="translate(${f(dx)} ${f(dy)}) scale(${f(s)})">${ov.under}<g${P.ghost ? ' opacity=".82"' : ''}>${P.svg}</g>${ov.over}</g></svg>`;
}
