// Small vector icons (centered at 0,0, about 24 units across). Flat fills + highlights, no ids needed.
import { f } from './util.js';

const OL = '#4a3226';

export function foodIcon(kind) {
  switch (kind) {
    case 'meat':
      return '<g>'
        + `<path d="M3 -3l8 -8" stroke="#f3ead8" stroke-width="5" stroke-linecap="round"/><circle cx="11" cy="-12" r="3.2" fill="#f3ead8" stroke="${OL}" stroke-width="1.2"/><circle cx="13" cy="-9" r="3.2" fill="#f3ead8" stroke="${OL}" stroke-width="1.2"/>`
        + `<path d="M-10 -2C-14 -12 -2 -16 4 -9C10 -3 4 9 -5 8C-11 7 -8 3 -10 -2Z" fill="#c8553d" stroke="${OL}" stroke-width="1.4"/>`
        + '<path d="M-7 -6C-6 -10 -1 -11 1 -8" stroke="#f08a6e" stroke-width="2.2" fill="none" stroke-linecap="round"/>'
        + '<path d="M-6 2C-3 4 0 3 2 1" stroke="#9e3a28" stroke-width="1.4" fill="none" stroke-linecap="round"/></g>';
    case 'fish':
      return '<g>'
        + `<path d="M-12 0C-8 -8 5 -8 9 0C5 8 -8 8 -12 0Z" fill="#7fb6d9" stroke="#2d5a7a" stroke-width="1.4"/>`
        + `<path d="M8 0L14 -6L14 6Z" fill="#5f9cc6" stroke="#2d5a7a" stroke-width="1.4" stroke-linejoin="round"/>`
        + '<path d="M-6 -4C-3 -6 2 -6 4 -4" stroke="#d6ecfa" stroke-width="2" fill="none" stroke-linecap="round"/>'
        + '<circle cx="-7" cy="-1" r="1.6" fill="#1e2a33"/><path d="M-2 -3Q0 0 -2 3" stroke="#2d5a7a" stroke-width="1" fill="none"/></g>';
    case 'plants':
      return '<g>'
        + '<path d="M0 10C-2 2 -1 -4 0 -8" stroke="#3d7a2a" stroke-width="2" fill="none"/>'
        + '<path d="M0 -2C-10 -2 -13 -10 -10 -13C-4 -12 -1 -8 0 -2Z" fill="#6cc04a" stroke="#2f6a22" stroke-width="1.3"/>'
        + '<path d="M0 0C9 -1 13 -8 11 -12C4 -11 1 -6 0 0Z" fill="#82d35a" stroke="#2f6a22" stroke-width="1.3"/>'
        + '<path d="M0 6C-9 7 -12 1 -11 -2C-5 -2 -1 2 0 6Z" fill="#5fb540" stroke="#2f6a22" stroke-width="1.3"/>'
        + '<path d="M0 4C8 5 11 0 10 -3C4 -3 1 1 0 4Z" fill="#74c94e" stroke="#2f6a22" stroke-width="1.3"/></g>';
    case 'seeds': {
      let s = '<g>';
      const pts = [[-7, 3, -30], [0, 5, 10], [7, 3, 40], [-4, -3, -10], [4, -3, 25], [0, -9, 0]];
      for (const [x, y, a] of pts) {
        s += `<g transform="translate(${x} ${y}) rotate(${a})"><ellipse rx="3.4" ry="5.2" fill="#e8c27a" stroke="#7a5a2a" stroke-width="1.1"/><path d="M0 -4V4" stroke="#7a5a2a" stroke-width=".9"/><ellipse cx="-1.2" cy="-2" rx="1" ry="1.6" fill="#fff6dd" opacity=".8"/></g>`;
      }
      return s + '</g>';
    }
    case 'fruit':
      return '<g>'
        + `<path d="M0 -7C-5 -11 -12 -8 -12 0C-12 8 -6 12 0 10C6 12 12 8 12 0C12 -8 5 -11 0 -7Z" fill="#e8463c" stroke="#7a1f1a" stroke-width="1.4"/>`
        + '<path d="M0 -7Q1 -11 3 -13" stroke="#6b4423" stroke-width="1.8" fill="none" stroke-linecap="round"/>'
        + '<path d="M2 -11C5 -15 10 -14 10 -11C7 -9 4 -9 2 -11Z" fill="#6cc04a" stroke="#2f6a22" stroke-width="1"/>'
        + '<ellipse cx="-6" cy="-3" rx="2.6" ry="3.6" fill="#fff" opacity=".55" transform="rotate(25 -6 -3)"/></g>';
    case 'insects':
      return '<g>'
        + '<path d="M-4 -4L-11 -12M4 -4L11 -12" stroke="#3a2a1a" stroke-width="1.3" stroke-linecap="round"/>'
        + '<path d="M-6 2L-12 6M6 2L12 6M-5 6L-10 11M5 6L10 11" stroke="#3a2a1a" stroke-width="1.4" stroke-linecap="round"/>'
        + `<ellipse cx="0" cy="4" rx="6.5" ry="8" fill="#7ab648" stroke="#2f5a1a" stroke-width="1.3"/>`
        + `<circle cx="0" cy="-5" r="4.6" fill="#8ccf55" stroke="#2f5a1a" stroke-width="1.3"/>`
        + '<circle cx="-1.8" cy="-5.6" r="1.3" fill="#1e1e1e"/><circle cx="1.8" cy="-5.6" r="1.3" fill="#1e1e1e"/>'
        + '<path d="M-5 2H5M-5.5 6H5.5" stroke="#2f5a1a" stroke-width="1" opacity=".6"/></g>';
    case 'nectar':
      return '<g>'
        + '<path d="M0 12V2" stroke="#3d7a2a" stroke-width="2"/>'
        + [0, 72, 144, 216, 288].map((a) => `<ellipse cx="0" cy="-7" rx="4.6" ry="6.5" fill="#ff7eb6" stroke="#a8336a" stroke-width="1.1" transform="rotate(${a} 0 -1)"/>`).join('')
        + '<circle cx="0" cy="-1" r="3.8" fill="#ffd23f" stroke="#a8761a" stroke-width="1"/>'
        + '<path d="M7 -12q2.5 4 0 5.5q-2.5 -1.5 0 -5.5Z" fill="#9fdcff" stroke="#4a9ad0" stroke-width=".9"/></g>';
    case 'plankton': {
      let s = '<g>';
      const pts = [[-6, -4, 3.2], [3, -7, 2.6], [7, 2, 3.4], [-2, 5, 2.8], [-9, 5, 2], [1, -1, 2], [9, -6, 1.6]];
      for (const [x, y, r] of pts) s += `<circle cx="${x}" cy="${y}" r="${r}" fill="#8fe0a8" stroke="#2f8a5a" stroke-width=".9" opacity=".95"/><circle cx="${x - r * 0.3}" cy="${y - r * 0.3}" r="${f(r * 0.3)}" fill="#fff" opacity=".8"/>`;
      s += '<path d="M-1 -12q3 2 5 0q2 -2 4 0" stroke="#e8875a" stroke-width="2" fill="none" stroke-linecap="round"/>';
      return s + '</g>';
    }
    default:
      return foodIcon('fruit');
  }
}

export function dropIcon(color = '#5fb8f0') {
  return `<path d="M0 -11C4 -5 8 -1 8 3.5A8 8 0 0 1 -8 3.5C-8 -1 -4 -5 0 -11Z" fill="${color}" stroke="#2a6f9e" stroke-width="1.4"/>`
    + '<ellipse cx="-3" cy="2" rx="2" ry="3.4" fill="#fff" opacity=".7"/>';
}

export function heartIcon(color = '#ff5d8f') {
  return `<path d="M0 9C-7 4 -11 0 -11 -4.5C-11 -8.5 -8 -11 -5 -11C-2.6 -11 -1 -9.6 0 -7.6C1 -9.6 2.6 -11 5 -11C8 -11 11 -8.5 11 -4.5C11 0 7 4 0 9Z" fill="${color}" stroke="#a8204e" stroke-width="1.3"/>`
    + '<ellipse cx="-5" cy="-5.5" rx="2.6" ry="1.8" fill="#fff" opacity=".7" transform="rotate(-30 -5 -5.5)"/>';
}

export function brokenHeartIcon() {
  return `<path d="M0 9C-7 4 -11 0 -11 -4.5C-11 -8.5 -8 -11 -5 -11C-2.6 -11 -1 -9.6 0 -7.6L-2 -3L1 0L-1 4Z" fill="#e2445c" stroke="#8a1a2e" stroke-width="1.3" stroke-linejoin="round"/>`
    + `<path d="M1.5 -8.4C2.6 -10 3.8 -11 5.5 -11C8.5 -11 11.5 -8.5 11.5 -4.5C11.5 0 7.5 4 0.5 9L2 4L0 0L3 -3Z" fill="#e2445c" stroke="#8a1a2e" stroke-width="1.3" stroke-linejoin="round"/>`;
}

export function starIcon(color = '#ffd84a', r = 10) {
  let d = '';
  for (let i = 0; i < 8; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 4;
    const rr = i % 2 ? r * 0.3 : r;
    d += `${i ? 'L' : 'M'}${f(Math.cos(a) * rr)} ${f(Math.sin(a) * rr)}`;
  }
  return `<path d="${d}Z" fill="${color}" stroke="#fff" stroke-width=".8" stroke-opacity=".8"/>`;
}

export function sparkleIcon(color = '#fff6b0') {
  return `<path d="M0 -10Q1.2 -1.2 10 0Q1.2 1.2 0 10Q-1.2 1.2 -10 0Q-1.2 -1.2 0 -10Z" fill="${color}"/>`;
}

export function pillIcon() {
  return '<g transform="rotate(-35)">'
    + '<path d="M-11 0A5.5 5.5 0 0 1 -5.5 -5.5H0V5.5H-5.5A5.5 5.5 0 0 1 -11 0Z" fill="#ff6b7d" stroke="#8a2a3a" stroke-width="1.3"/>'
    + '<path d="M0 -5.5H5.5A5.5 5.5 0 0 1 5.5 5.5H0Z" fill="#fdfdfd" stroke="#8a2a3a" stroke-width="1.3"/>'
    + '<path d="M-8 -2.5Q-6 -4 -3 -4" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".8"/></g>';
}

export function syringeIcon() {
  return '<g transform="rotate(-40)">'
    + '<rect x="-10" y="-4" width="16" height="8" rx="1.5" fill="#e8f6ff" stroke="#3a6a8a" stroke-width="1.3"/>'
    + '<rect x="-9" y="-2.6" width="9" height="5.2" fill="#7fd36a"/>'
    + '<path d="M6 0H13" stroke="#8a9aa8" stroke-width="1.4"/><path d="M-10 -6V6M-10 0H-15M-15 -4V4" stroke="#3a6a8a" stroke-width="1.6" stroke-linecap="round"/></g>';
}

export function ballIcon(r = 11) {
  return `<circle r="${r}" fill="#ff6b5a" stroke="#8a2a20" stroke-width="1.5"/>`
    + `<path d="M${-r} 0Q0 ${r * 0.55} ${r} 0" stroke="#fff" stroke-width="${f(r * 0.32)}" fill="none"/>`
    + `<path d="M${f(-r * 0.2)} ${-r}Q${f(r * 0.45)} 0 ${f(-r * 0.2)} ${r}" stroke="#ffd84a" stroke-width="${f(r * 0.28)}" fill="none"/>`
    + `<circle r="${r}" fill="none" stroke="#8a2a20" stroke-width="1.5"/>`
    + `<ellipse cx="${f(-r * 0.4)}" cy="${f(-r * 0.45)}" rx="${f(r * 0.28)}" ry="${f(r * 0.18)}" fill="#fff" opacity=".7" transform="rotate(-35 ${f(-r * 0.4)} ${f(-r * 0.45)})"/>`;
}

export function bubbleIcon(r = 6) {
  return `<circle r="${r}" fill="#dff4ff" fill-opacity=".35" stroke="#ffffff" stroke-opacity=".9" stroke-width="1.2"/>`
    + `<ellipse cx="${f(-r * 0.35)}" cy="${f(-r * 0.4)}" rx="${f(r * 0.32)}" ry="${f(r * 0.2)}" fill="#fff" opacity=".9" transform="rotate(-35 ${f(-r * 0.35)} ${f(-r * 0.4)})"/>`;
}

export function poopIcon(s = 1) {
  return `<g transform="scale(${s})">`
    + '<ellipse cx="0" cy="0" rx="13" ry="3.4" fill="#000" opacity=".18"/>'
    + '<path d="M-12 -2C-13 -7 -8 -9 -6 -8C-7 -13 -1 -15 1 -12C1 -17 7 -18 7 -13C11 -13 12 -9 10 -7C14 -6 14 -1 11 -1Z" fill="#9a6a44" stroke="#4e321c" stroke-width="1.4" stroke-linejoin="round"/>'
    + '<path d="M-6 -8Q0 -5 6 -8M1 -12Q4 -11 7 -13" stroke="#4e321c" stroke-width="1.1" fill="none" stroke-linecap="round"/>'
    + '<ellipse cx="-4" cy="-10" rx="2.2" ry="1.3" fill="#fff" opacity=".45"/>'
    + '<circle cx="-3.5" cy="-5" r="1.1" fill="#1e140c"/><circle cx="2.5" cy="-5.4" r="1.1" fill="#1e140c"/>'
    + '<path d="M-2 -3Q-0.5 -1.6 1 -3" stroke="#1e140c" stroke-width=".9" fill="none" stroke-linecap="round"/></g>';
}

export function zIcon(s = 1, color = '#ffffff') {
  return `<path d="M${-5 * s} ${-5 * s}H${5 * s}L${-5 * s} ${5 * s}H${5 * s}" fill="none" stroke="#4a5a9a" stroke-width="${f(4.4 * s)}" stroke-linecap="round" stroke-linejoin="round"/>`
    + `<path d="M${-5 * s} ${-5 * s}H${5 * s}L${-5 * s} ${5 * s}H${5 * s}" fill="none" stroke="${color}" stroke-width="${f(2.2 * s)}" stroke-linecap="round" stroke-linejoin="round"/>`;
}

export function batteryIcon() {
  return '<rect x="-10" y="-6" width="18" height="12" rx="2.5" fill="#fff" stroke="#5a5a6a" stroke-width="1.6"/>'
    + '<rect x="8.5" y="-2.5" width="3" height="5" rx="1" fill="#5a5a6a"/>'
    + '<rect x="-8" y="-4" width="4" height="8" rx="1" fill="#ff5a4a"/>';
}

export function thermometerIcon() {
  return '<g transform="rotate(35)"><rect x="-2.6" y="-14" width="5.2" height="20" rx="2.6" fill="#fff" stroke="#6a6a7a" stroke-width="1.2"/>'
    + '<circle cx="0" cy="8" r="4.4" fill="#ff4a4a" stroke="#6a6a7a" stroke-width="1.2"/><rect x="-1.2" y="-6" width="2.4" height="12" fill="#ff4a4a"/></g>';
}

export function sweatIcon() {
  return '<path d="M0 -7C3 -3 5 0 5 3A5 5 0 0 1 -5 3C-5 0 -3 -3 0 -7Z" fill="#a8dcff" stroke="#4a8ac0" stroke-width="1.1"/>'
    + '<ellipse cx="-1.6" cy="2" rx="1.2" ry="2" fill="#fff" opacity=".8"/>';
}

export function exclaimIcon(color = '#ff5a4a') {
  return `<path d="M-3 -13H3L1.8 3H-1.8Z" fill="${color}" stroke="#7a1a10" stroke-width="1.2" stroke-linejoin="round"/><circle cx="0" cy="8.5" r="3" fill="${color}" stroke="#7a1a10" stroke-width="1.2"/>`;
}

export function noteIcon(color = '#7a5af0') {
  return `<path d="M-2 6V-9L8 -11V3" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round"/><ellipse cx="-5" cy="6" rx="3.6" ry="2.8" fill="${color}"/><ellipse cx="5" cy="3" rx="3.6" ry="2.8" fill="${color}"/>`;
}

export function flyIcon() {
  return '<ellipse cx="-2.5" cy="-3" rx="3" ry="2" fill="#dff" fill-opacity=".8" stroke="#888" stroke-width=".6"/><ellipse cx="2.5" cy="-3" rx="3" ry="2" fill="#dff" fill-opacity=".8" stroke="#888" stroke-width=".6"/><ellipse cx="0" cy="0" rx="3" ry="2.2" fill="#3a3a3a"/>';
}

/** Puffy thought bubble (cloud) with leading dots toward (tx,ty) relative; content centered at 0,0. */
export function thoughtBubble(content, r = 18, tail = [-1, 1]) {
  const blobs = [[0, 0, r], [-r * 0.75, r * 0.15, r * 0.65], [r * 0.75, r * 0.12, r * 0.68], [-r * 0.35, -r * 0.55, r * 0.6], [r * 0.4, -r * 0.55, r * 0.62]];
  let s = '';
  for (const [x, y, rr] of blobs) s += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(rr + 1.6)}" fill="#8aa0c0"/>`;
  for (const [x, y, rr] of blobs) s += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(rr)}" fill="#ffffff"/>`;
  s += `<circle cx="${f(tail[0] * r * 0.95)}" cy="${f(tail[1] * r * 0.95)}" r="${f(r * 0.22)}" fill="#fff" stroke="#8aa0c0" stroke-width="1.4"/>`;
  s += `<circle cx="${f(tail[0] * r * 1.35)}" cy="${f(tail[1] * r * 1.4)}" r="${f(r * 0.13)}" fill="#fff" stroke="#8aa0c0" stroke-width="1.2"/>`;
  return s + content;
}
