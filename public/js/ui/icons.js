// Inline SVG icon set (24×24, stroke = currentColor). Hand-drawn for BichoVerso — no emoji as icons.
import { h } from './dom.js';

const D = 'fill="currentColor" fill-opacity=".22" stroke="none"'; // duotone fill
const F = 'fill="currentColor" stroke="none"'; // solid fill

function gearPath(cx, cy, teeth, rOut, rIn) {
  const step = (Math.PI * 2) / teeth;
  const w1 = step * 0.17;
  const w2 = step * 0.27;
  const p = (r, a) => `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`;
  let d = '';
  for (let i = 0; i < teeth; i++) {
    const a = i * step - Math.PI / 2;
    d += `${i === 0 ? 'M' : `A${rIn} ${rIn} 0 0 1 `}${p(rIn, a - w2)}L${p(rOut, a - w1)}L${p(rOut, a + w1)}L${p(rIn, a + w2)}`;
  }
  return `${d}A${rIn} ${rIn} 0 0 1 ${p(rIn, -Math.PI / 2 - w2)}Z`;
}
const GEAR = gearPath(12, 12, 8, 9.6, 7.1);

const DROP = 'M12 3.2c3.4 4.1 6.2 7.5 6.2 11a6.2 6.2 0 0 1-12.4 0c0-3.5 2.8-6.9 6.2-11z';
const BOWL = 'M3.5 11.5h17a8.5 8 0 0 1-17 0z';
const HEART = 'M12 20s-7.5-4.5-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10C19.5 15.5 12 20 12 20z';
const MOON = 'M19.6 14.4A8.2 8.2 0 1 1 9.6 4.4a6.4 6.4 0 0 0 10 10z';
const SPARK = 'M10 3.5l1.7 4.8 4.8 1.7-4.8 1.7L10 16.5l-1.7-4.8L3.5 10l4.8-1.7z';
const EGG = 'M12 2.8c3.8 0 6.8 5.4 6.8 10.2a6.8 6.8 0 0 1-13.6 0C5.2 8.2 8.2 2.8 12 2.8z';
const APPLE = 'M12 7.6c-1.6-1-3.4-1.3-4.9-.6C4.6 8.1 4 11.4 5 14.4c1 3 3.2 5.6 5.2 5.6.8 0 1.2-.4 1.8-.4s1 .4 1.8.4c2 0 4.2-2.6 5.2-5.6 1-3 .4-6.3-2.1-7.4-1.5-.7-3.3-.4-4.9.6z';
const CROSS = 'M9.6 4.2h4.8v5.4h5.4v4.8h-5.4v5.4H9.6v-5.4H4.2V9.6h5.4z';
const BOLT = 'M13.4 2.8 5.6 13.3h5.6l-1 7.9 7.8-10.5h-5.6z';
const SPEAKER = 'M4 9.3h3.4L12 5.4v13.2l-4.6-3.9H4z';

export const ICONS = {
  feed: `<path ${D} d="${BOWL}"/><path d="${BOWL}"/><path d="M7.6 11.5c.4-2.3 2.2-3.9 4.4-3.9s4 1.6 4.4 3.9"/><path d="M12 7.6c0-1.5.7-2.7 2-3.4"/>`,
  water: `<path ${D} d="${DROP}"/><path d="${DROP}"/><path d="M9.3 14.4c.1 1.5 1 2.6 2.4 2.9"/>`,
  medicate: `<g transform="rotate(-45 12 12)"><path fill="currentColor" fill-opacity=".38" stroke="none" d="M3.5 12a4 4 0 0 1 4-4H12v8H7.5a4 4 0 0 1-4-4z"/><rect x="3.5" y="8" width="17" height="8" rx="4"/><path d="M12 8v8"/></g>`,
  play: `<circle ${D} cx="14" cy="10.4" r="6.8"/><circle cx="14" cy="10.4" r="6.8"/><path ${F} d="M14 7.1l.82 2.17 2.32.11-1.81 1.45.61 2.24L14 11.8l-1.94 1.27.61-2.24-1.81-1.45 2.32-.11z"/><path d="M2.8 8.4h3.3M2.2 11.9h3.8M3.6 15.4h2.9"/><ellipse fill="currentColor" fill-opacity=".35" stroke="none" cx="14" cy="20.7" rx="4.8" ry="1.2"/>`,
  clean: `<path ${D} d="${SPARK}"/><path d="${SPARK}"/><path d="M17.5 13.4l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z"/><path d="M17.2 3.6v2.6M15.9 4.9h2.6"/>`,
  sleep: `<path ${D} d="${MOON}"/><path d="${MOON}"/><path d="M15 3.8h3.4L15 7.4h3.4"/>`,
  wake: `<circle ${D} cx="12" cy="12" r="4.3"/><circle cx="12" cy="12" r="4.3"/><path d="M12 2.8v2.1M12 19.1v2.1M2.8 12h2.1M19.1 12h2.1M5.5 5.5l1.5 1.5M17 17l1.5 1.5M5.5 18.5 7 17M17 7l1.5-1.5"/>`,
  pet: `<path ${D} d="${HEART}"/><path d="${HEART}"/>`,
  heart: `<path ${D} d="${HEART}"/><path d="${HEART}"/>`,
  // stats
  hunger: `<path ${D} d="${APPLE}"/><path d="${APPLE}"/><path d="M12 7.6c0-1.8.6-3.1 1.8-4"/><path d="M13 5.6c1.2-1 2.8-1.2 4-.6-.7 1.3-2.4 1.9-4 .6z"/>`,
  thirst: `<path ${D} d="${DROP}"/><path d="${DROP}"/><path d="M9.3 14.4c.1 1.5 1 2.6 2.4 2.9"/>`,
  happiness: `<circle ${D} cx="12" cy="12" r="8.6"/><circle cx="12" cy="12" r="8.6"/><path d="M8.2 13.6c.9 1.7 2.2 2.6 3.8 2.6s2.9-.9 3.8-2.6"/><path ${F} d="M9.2 8.7a1.2 1.2 0 1 1 0 2.4 1.2 1.2 0 0 1 0-2.4zM14.8 8.7a1.2 1.2 0 1 1 0 2.4 1.2 1.2 0 0 1 0-2.4z"/>`,
  health: `<path ${D} d="${CROSS}"/><path d="${CROSS}"/>`,
  energy: `<path ${D} d="${BOLT}"/><path d="${BOLT}"/>`,
  hygiene: `<circle ${D} cx="9.4" cy="14" r="5.4"/><circle cx="9.4" cy="14" r="5.4"/><circle cx="17" cy="7.8" r="3"/><circle cx="18.3" cy="15.6" r="1.6"/><path d="M7 12.4a2.7 2.7 0 0 1 2.3-1.7"/>`,
  // ui
  gear: `<path ${D} d="${GEAR}"/><path d="${GEAR}"/><circle cx="12" cy="12" r="3"/>`,
  paw: `<g ${F}><ellipse cx="6.6" cy="10" rx="1.9" ry="2.4" transform="rotate(-18 6.6 10)"/><ellipse cx="10.4" cy="6.4" rx="1.9" ry="2.5"/><ellipse cx="14.8" cy="6.6" rx="1.9" ry="2.5"/><ellipse cx="18.2" cy="10.4" rx="1.8" ry="2.3" transform="rotate(18 18.2 10.4)"/><path d="M12.4 11.2c2.6 0 5.4 3.5 5.4 5.8 0 1.9-1.4 2.7-2.9 2.7-1 0-1.6-.5-2.5-.5s-1.5.5-2.5.5c-1.5 0-2.9-.8-2.9-2.7 0-2.3 2.8-5.8 5.4-5.8z"/></g>`,
  close: `<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>`,
  search: `<circle cx="10.5" cy="10.5" r="6"/><path d="m15.2 15.2 4.6 4.6"/>`,
  dice: `<rect ${D} x="4" y="4" width="16" height="16" rx="4.2"/><rect x="4" y="4" width="16" height="16" rx="4.2"/><g ${F}><circle cx="8.6" cy="8.6" r="1.35"/><circle cx="15.4" cy="8.6" r="1.35"/><circle cx="12" cy="12" r="1.35"/><circle cx="8.6" cy="15.4" r="1.35"/><circle cx="15.4" cy="15.4" r="1.35"/></g>`,
  globe: `<circle ${D} cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.3 2.4 3.5 5.2 3.5 8.5s-1.2 6.1-3.5 8.5c-2.3-2.4-3.5-5.2-3.5-8.5s1.2-6.1 3.5-8.5z"/>`,
  back: `<path d="M14.5 5.5 8 12l6.5 6.5"/>`,
  chevron: `<path d="M9.5 5.5 16 12l-6.5 6.5"/>`,
  bell: `<path ${D} d="M6.2 16.6V11a5.8 5.8 0 0 1 11.6 0v5.6l1.6 2H4.6z"/><path d="M6.2 16.6V11a5.8 5.8 0 0 1 11.6 0v5.6l1.6 2H4.6z"/><path d="M10 20.6a2.3 2.3 0 0 0 4 0"/>`,
  info: `<circle ${D} cx="12" cy="12" r="8.6"/><circle cx="12" cy="12" r="8.6"/><path d="M12 11v5.4"/><circle ${F} cx="12" cy="7.8" r="1.25"/>`,
  warn: `<path ${D} d="M12 3.8 21 19.6H3z"/><path d="M12 3.8 21 19.6H3z"/><path d="M12 9.8v4.6"/><circle ${F} cx="12" cy="17" r="1.2"/>`,
  danger: `<circle ${D} cx="12" cy="12" r="8.6"/><circle cx="12" cy="12" r="8.6"/><path d="M12 7.2v6"/><circle ${F} cx="12" cy="16.4" r="1.25"/>`,
  egg: `<path ${D} d="${EGG}"/><path d="${EGG}"/><path d="M8.6 11.6c.2-1.8 1-3.4 2.1-4.5"/>`,
  star: `<path ${D} d="${SPARK}" transform="translate(2 2)"/><path d="${SPARK}" transform="translate(2 2)"/>`,
  leaf: `<path ${D} d="M5 19c0-8 5-13.5 14-14 .2 8.6-5 14-14 14z"/><path d="M5 19c0-8 5-13.5 14-14 .2 8.6-5 14-14 14z"/><path d="M5 19c3-3.6 6-6.4 9.6-8.6"/>`,
  share: `<path d="M12 3.6v10.6M8.2 7.2 12 3.6l3.8 3.6"/><path d="M8.6 10.4H7A2 2 0 0 0 5 12.4v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-1.6"/>`,
  plusSquare: `<rect x="4" y="4" width="16" height="16" rx="4.2"/><path d="M12 8.4v7.2M8.4 12h7.2"/>`,
  soundOn: `<path ${D} d="${SPEAKER}"/><path d="${SPEAKER}"/><path d="M15.4 9.1a4.1 4.1 0 0 1 0 5.8M17.9 6.6a7.7 7.7 0 0 1 0 10.8"/>`,
  soundOff: `<path ${D} d="${SPEAKER}"/><path d="${SPEAKER}"/><path d="m15.6 9.6 4.8 4.8M20.4 9.6l-4.8 4.8"/>`,
  clock: `<circle ${D} cx="12" cy="12" r="8.6"/><circle cx="12" cy="12" r="8.6"/><path d="M12 7.4V12l3.1 2"/>`,
  check: `<path d="m5.2 12.6 4.4 4.4 9.2-9.6"/>`,
  book: `<path ${D} d="M4.5 5.6c2.6-1 5.2-1 7.5.5v13c-2.3-1.5-4.9-1.5-7.5-.5zM19.5 5.6c-2.6-1-5.2-1-7.5.5v13c2.3-1.5 4.9-1.5 7.5-.5z"/><path d="M4.5 5.6c2.6-1 5.2-1 7.5.5v13c-2.3-1.5-4.9-1.5-7.5-.5zM19.5 5.6c-2.6-1-5.2-1-7.5.5v13c2.3-1.5 4.9-1.5 7.5-.5z"/>`,
  restart: `<path d="M4.6 12a7.4 7.4 0 1 0 2.3-5.4"/><path d="M4.6 4.4v4.2h4.2"/>`,
  camera: `<rect x="3.5" y="6.6" width="17" height="13" rx="3"/><circle cx="12" cy="13.1" r="3.4"/><path d="M8.6 6.6 10 4.2h4l1.4 2.4"/>`,
  server: `<rect x="4" y="4.4" width="16" height="6.2" rx="2"/><rect x="4" y="13.4" width="16" height="6.2" rx="2"/><path d="M7.8 7.5h.01M7.8 16.5h.01" stroke-width="2.6"/>`,
  speed: `<path d="M4.4 16.8a8 8 0 1 1 15.2 0"/><path d="m12 13.2 3.6-4.1"/><circle ${F} cx="12" cy="13.3" r="1.5"/>`,
  moon: `<path ${D} d="${MOON}"/><path d="${MOON}"/>`,
  sun: `<circle ${D} cx="12" cy="12" r="4.3"/><circle cx="12" cy="12" r="4.3"/><path d="M12 2.8v2.1M12 19.1v2.1M2.8 12h2.1M19.1 12h2.1M5.5 5.5l1.5 1.5M17 17l1.5 1.5M5.5 18.5 7 17M17 7l1.5-1.5"/>`,
  map: `<path ${D} d="M3.8 6.4 9 4.4l6 2 5.2-2v13.2L15 19.6l-6-2-5.2 2z"/><path d="M3.8 6.4 9 4.4l6 2 5.2-2v13.2L15 19.6l-6-2-5.2 2zM9 4.4v13.2M15 6.4v13.2"/>`,
  ruler: `<rect x="2.8" y="8" width="18.4" height="8" rx="2" transform="rotate(-30 12 12)"/><path d="m8.2 9.4 1.2 2M11 7.8l1.2 2M13.8 6.2l1.2 2" transform="rotate(0)"/>`,
  shield: `<path ${D} d="M12 3.4 19 6v5.4c0 4.4-3 7.7-7 9.2-4-1.5-7-4.8-7-9.2V6z"/><path d="M12 3.4 19 6v5.4c0 4.4-3 7.7-7 9.2-4-1.5-7-4.8-7-9.2V6z"/>`,
};

/** SVG markup for an icon (trusted, static). */
export function iconSVG(name, size = 24) {
  const body = ICONS[name] || ICONS.info;
  return `<svg class="ico-svg" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
}

/** <span class="ico"> wrapping the icon. */
export function icon(name, cls = '', size = 24) {
  return h('span', { class: `ico ${cls}`.trim(), 'aria-hidden': 'true', html: iconSVG(name, size) });
}

/** The BichoVerso logo mark (egg with leaf + paw), inline. */
export function logoSVG(size = 32) {
  return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true" focusable="false">
  <path d="M33 10c4-6 12-7 17-4-3 6-10 9-17 4z" fill="#3fb67a"/><path d="M31 11c-3-5-9-6-13-3 3 5 8 7 13 3z" fill="#5ccf8e"/>
  <path d="M32 9c10 0 19 14 19 27a19 19 0 0 1-38 0C13 23 22 9 32 9z" fill="#fff6e0" stroke="#1f2a44" stroke-width="3"/>
  <g fill="#ff8a5b"><ellipse cx="24.5" cy="34" rx="2.8" ry="3.4"/><ellipse cx="29.5" cy="29.5" rx="2.8" ry="3.4"/><ellipse cx="35.5" cy="29.5" rx="2.8" ry="3.4"/><ellipse cx="40.5" cy="34" rx="2.8" ry="3.4"/><path d="M32 35.5c4 0 8 4.6 8 7.8 0 2.6-2 3.7-4 3.7-1.5 0-2.4-.7-4-.7s-2.5.7-4 .7c-2 0-4-1.1-4-3.7 0-3.2 4-7.8 8-7.8z"/></g>
</svg>`;
}
