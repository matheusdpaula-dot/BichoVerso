// Mood overlays (thought bubbles, Zzz, rain cloud, stink lines, halo, sparkles...) in pet space.
import { f } from './util.js';
import {
  foodIcon, dropIcon, heartIcon, brokenHeartIcon, sparkleIcon, zIcon, batteryIcon, thermometerIcon, sweatIcon,
  thoughtBubble, flyIcon,
} from './icons.js';

const A = (anim, kind, p, k, inner) => (anim
  ? `<g data-a="${kind}" data-p="${f(p[0])},${f(p[1])}" data-k="${k.join(',')}">${inner}</g>` : inner);

/**
 * @param mood
 * @param an anchors { head:[x,y], headR, mouth:[x,y], top }
 * @param bb bbox of the pet (pet space)
 * @param o { k: size multiplier (1/fitScale), anim, u (id prefix), food, swim }
 * @returns {{under:string, over:string}}
 */
export function moodOverlay(mood, an, bb, o = {}) {
  const k = o.k || 1;
  const anim = !!o.anim;
  const [hx, hy] = an.head;
  const hr = an.headR || 30;
  const top = Math.min(an.top, hy - hr);
  let under = '', over = '';
  // bubble position: upper right of the head, kept inside the pet's horizontal extent + margin
  const bx = Math.min(hx + hr * 0.6 + 26 * k, bb.x1 + 6 * k);
  const by = top - 14 * k;
  const bubble = (content) => A(anim, 'bob', [bx, by], [3 * k, 0.5, 0], `<g transform="translate(${f(bx)} ${f(by)}) scale(${f(k)})">${thoughtBubble(content, 19, [-0.9, 0.85])}</g>`);
  switch (mood) {
    case 'hungry':
      over += bubble(`<g transform="scale(.95)">${foodIcon(o.food || 'fruit')}</g>`);
      break;
    case 'thirsty':
      over += bubble(`<g transform="scale(.95)">${dropIcon()}</g>`);
      break;
    case 'bored':
      over += bubble('<circle cx="-8" cy="1" r="2.6" fill="#8a90a8"/><circle cx="0" cy="1" r="2.6" fill="#8a90a8"/><circle cx="8" cy="1" r="2.6" fill="#8a90a8"/>');
      break;
    case 'sad': {
      const cx = hx, cy = top - 22 * k;
      let cloud = '';
      for (const [x, y, r] of [[0, 0, 12], [-12, 4, 9], [12, 4, 9.5], [-5, -7, 9], [6, -6, 8.5]]) cloud += `<circle cx="${x}" cy="${y}" r="${r}" fill="#9aa6bb"/>`;
      cloud += '<ellipse cx="-4" cy="-6" rx="6" ry="3" fill="#c8d0dd" opacity=".8"/>';
      let drops = '';
      for (const [x, ph] of [[-9, 0], [0, 0.33], [9, 0.66]]) {
        drops += A(anim, 'rain', [x, 14], [22, 1.2, ph], `<path d="M${x} 13q2.4 4 0 6q-2.4 -2 0 -6Z" fill="#6fb6ec"/>`);
      }
      over += A(anim, 'bob', [cx, cy], [2 * k, 0.4, 0], `<g transform="translate(${f(cx)} ${f(cy)}) scale(${f(k)})">${drops}${cloud}</g>`);
      break;
    }
    case 'tired':
      over += bubble('<g transform="scale(.9)">' + batteryIcon() + '</g>');
      break;
    case 'dirty': {
      // dirt smudges on the body + stink lines + a fly
      const w = bb.x1 - bb.x0, h = -bb.y0;
      const spots = [[0.3, 0.55, 7], [0.62, 0.42, 5.5], [0.45, 0.75, 6], [0.75, 0.68, 4.5]];
      for (const [px, py, r] of spots) {
        const x = bb.x0 + w * px, y = -h * (1 - py) * 0.9 - 4;
        over += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(r * k)}" ry="${f(r * 0.7 * k)}" fill="#7a5a3a" opacity=".55"/><circle cx="${f(x + r * 0.9 * k)}" cy="${f(y - r * 0.5 * k)}" r="${f(1.6 * k)}" fill="#7a5a3a" opacity=".5"/>`;
      }
      for (const [dx, ph] of [[-0.25, 0], [0.05, 0.4], [0.35, 0.8]]) {
        const x = (bb.x0 + bb.x1) / 2 + w * dx, y = bb.y0 - 2 * k;
        over += A(anim, 'stink', [x, y], [4 * k, 0.8, ph], `<path d="M${f(x)} ${f(y)}q${f(-5 * k)} ${f(-6 * k)} 0 ${f(-12 * k)}q${f(5 * k)} ${f(-6 * k)} 0 ${f(-12 * k)}" fill="none" stroke="#8bbf4a" stroke-width="${f(2.6 * k)}" stroke-linecap="round" opacity=".85"/>`);
      }
      const fx = bb.x1 - 10 * k, fy = bb.y0 + 8 * k;
      over += A(anim, 'orbit', [fx - 12 * k, fy], [12 * k, 1.4, 0], `<g transform="translate(${f(fx)} ${f(fy)}) scale(${f(k * 1.1)})">${flyIcon()}</g>`);
      break;
    }
    case 'sick': {
      const [mx, my] = an.mouth || [hx, hy + hr * 0.5];
      over += `<g transform="translate(${f(mx + 6 * k)} ${f(my + 2 * k)}) scale(${f(k * 0.85)})">${thermometerIcon()}</g>`;
      const sx = hx - hr * 0.95, sy = hy - hr * 0.5;
      over += A(anim, 'bob', [sx, sy], [2 * k, 0.9, 0], `<g transform="translate(${f(sx)} ${f(sy)}) scale(${f(k * 1.1)})">${sweatIcon()}</g>`);
      break;
    }
    case 'critical': {
      const id = `${o.u}rg`;
      const cx = (bb.x0 + bb.x1) / 2, cy = bb.y0 / 2, rx = (bb.x1 - bb.x0) * 0.62, ry = -bb.y0 * 0.62;
      over += `<radialGradient id="${id}"><stop offset=".5" stop-color="#ff2a3a" stop-opacity="0"/><stop offset="1" stop-color="#ff2a3a" stop-opacity=".55"/></radialGradient>`;
      over += A(anim, 'glow', [cx, cy], [0.5, 1.1, 0], `<ellipse cx="${f(cx)}" cy="${f(cy)}" rx="${f(rx)}" ry="${f(ry)}" fill="url(#${id})" opacity=".8"/>`);
      const bx2 = hx, by2 = top - 16 * k;
      over += A(anim, 'beat', [bx2, by2], [0.12, 1.2, 0], `<g transform="translate(${f(bx2)} ${f(by2)}) scale(${f(k)})">${brokenHeartIcon()}</g>`);
      break;
    }
    case 'sleeping': {
      const zx = hx + hr * 0.55, zy = top + 4 * k;
      for (const [i, s] of [[0, 0.7], [1, 0.95], [2, 1.2]]) {
        const x = zx + i * 10 * k, y = zy - i * 14 * k;
        over += A(anim, 'zzz', [x, y], [10 * k, 0.35, i / 3], `<g transform="translate(${f(x)} ${f(y)}) scale(${f(k)})">${zIcon(s)}</g>`);
      }
      break;
    }
    case 'dead': {
      const cx = hx, cy = top - 10 * k;
      over += A(anim, 'bob', [cx, cy], [2.5 * k, 0.6, 0.3], `<ellipse cx="${f(cx)}" cy="${f(cy)}" rx="${f(18 * k)}" ry="${f(5.5 * k)}" fill="none" stroke="#ffe58a" stroke-width="${f(4.6 * k)}"/><ellipse cx="${f(cx)}" cy="${f(cy)}" rx="${f(18 * k)}" ry="${f(5.5 * k)}" fill="none" stroke="#fff6c8" stroke-width="${f(1.6 * k)}"/>`);
      for (const [dx, dy, s, ph] of [[-0.55, 0.3, 0.6, 0], [0.6, 0.15, 0.5, 0.5], [0.4, 0.7, 0.4, 0.25]]) {
        const x = (bb.x0 + bb.x1) / 2 + (bb.x1 - bb.x0) * dx, y = bb.y0 * (1 - dy);
        over += A(anim, 'twinkle', [x, y], [1, 0.8, ph], `<g transform="translate(${f(x)} ${f(y)}) scale(${f(s * k)})">${sparkleIcon('#ffffff')}</g>`);
      }
      break;
    }
    case 'graduated': {
      const id = `${o.u}hg`;
      const cx = (bb.x0 + bb.x1) / 2, cy = bb.y0 * 0.48;
      under += `<radialGradient id="${id}"><stop offset="0" stop-color="#fff3a8" stop-opacity=".95"/><stop offset=".55" stop-color="#ffb3d1" stop-opacity=".5"/><stop offset="1" stop-color="#ffb3d1" stop-opacity="0"/></radialGradient>`;
      under += A(anim, 'glow', [cx, cy], [0.25, 0.6, 0], `<ellipse cx="${f(cx)}" cy="${f(cy)}" rx="${f((bb.x1 - bb.x0) * 0.72)}" ry="${f(-bb.y0 * 0.72)}" fill="url(#${id})"/>`);
      const hx2 = hx + hr * 0.2, hy2 = top - 16 * k;
      over += A(anim, 'beat', [hx2, hy2], [0.1, 1, 0], `<g transform="translate(${f(hx2)} ${f(hy2)}) scale(${f(k * 1.05)})">${heartIcon()}</g>`);
      const sp = [[-0.62, 0.2, 0.9, 0], [0.62, 0.3, 0.8, 0.3], [-0.4, 0.75, 0.6, 0.6], [0.5, 0.8, 0.7, 0.15], [0.05, -0.05, 0.5, 0.45]];
      for (const [dx, dy, s, ph] of sp) {
        const x = cx + (bb.x1 - bb.x0) * dx, y = bb.y0 * (1 - dy);
        over += A(anim, 'twinkle', [x, y], [1, 0.7, ph], `<g transform="translate(${f(x)} ${f(y)}) scale(${f(s * k)})">${sparkleIcon('#fff4a0')}</g>`);
      }
      break;
    }
    default:
      break;
  }
  return { under, over };
}
