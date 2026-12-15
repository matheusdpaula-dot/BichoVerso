// Generates the BichoVerso app icons (cute egg with leaf sprout + paw print) from inline SVG via Playwright.
// Run: node tests/ui.make-icons.mjs   → public/icons/{icon-192,icon-512,icon-maskable-512,apple-touch-icon,badge-72}.png + favicon.svg
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(HERE, '..', 'public', 'icons');
fs.mkdirSync(OUT, { recursive: true });

const DEFS = `
  <linearGradient id="bg" x1="0" y1="0" x2="0.3" y2="1"><stop offset="0" stop-color="#ffdc66"/><stop offset="1" stop-color="#ffb01f"/></linearGradient>
  <radialGradient id="egg" cx="36%" cy="28%" r="85%"><stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#fff7e6"/><stop offset="1" stop-color="#f1dcb2"/></radialGradient>
  <radialGradient id="glow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fff" stop-opacity=".6"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
  <linearGradient id="leafA" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5fd393"/><stop offset="1" stop-color="#2fa468"/></linearGradient>
  <linearGradient id="leafB" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fe0a8"/><stop offset="1" stop-color="#3fb67a"/></linearGradient>`;

const EGG = 'M256 112c74 0 134 108 134 196a134 134 0 0 1-268 0c0-88 60-196 134-196z';
const PAW = `
    <ellipse cx="197" cy="298" rx="21" ry="26" transform="rotate(-20 197 298)"/>
    <ellipse cx="235" cy="261" rx="21" ry="27" transform="rotate(-6 235 261)"/>
    <ellipse cx="279" cy="261" rx="21" ry="27" transform="rotate(6 279 261)"/>
    <ellipse cx="317" cy="298" rx="21" ry="26" transform="rotate(20 317 298)"/>
    <path d="M257 300c33 0 64 39 64 64 0 22-16 32-33 32-13 0-19-6-31-6s-18 6-31 6c-17 0-33-10-33-32 0-25 31-64 64-64z"/>`;
const LEAVES = `
    <path d="M262 122c18-50 78-74 124-52-18 52-78 76-124 52z" fill="url(#leafA)"/>
    <path d="M250 126c-24-42-80-54-114-28 24 42 76 56 114 28z" fill="url(#leafB)"/>
    <path d="M256 132c0-20 4-38 14-52" stroke="#278a56" stroke-width="10" stroke-linecap="round" fill="none"/>`;
const SPARK = (x, y, s) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0-20l5 15 15 5-15 5-5 15-5-15-15-5 15-5z" fill="#fff" opacity=".9"/>`;

/** Artwork (leaves + egg + paw), drawn in a 512 box. */
function art() {
  return `
  <circle cx="256" cy="268" r="200" fill="url(#glow)"/>
  ${SPARK(108, 150, 1.3)}${SPARK(410, 196, 0.9)}${SPARK(402, 404, 1.1)}${SPARK(116, 392, 0.7)}
  <ellipse cx="256" cy="448" rx="112" ry="18" fill="#b86f00" opacity=".28"/>
  ${LEAVES}
  <path d="${EGG}" fill="url(#egg)" stroke="#1f2a44" stroke-width="14" stroke-linejoin="round"/>
  <path d="M184 214c10-30 28-56 50-70" stroke="#fff" stroke-width="16" stroke-linecap="round" fill="none"/>
  <g fill="#ff7657">${PAW}</g>
  <ellipse cx="170" cy="352" rx="18" ry="10" fill="#ffb3a1" opacity=".55"/>
  <ellipse cx="344" cy="352" rx="18" ry="10" fill="#ffb3a1" opacity=".55"/>`;
}

function svgAny() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs>${DEFS}</defs>
  <rect width="512" height="512" rx="116" fill="url(#bg)"/>${art()}</svg>`;
}
function svgFull(scale = 1) {
  const t = scale === 1 ? '' : ` transform="translate(256 262) scale(${scale}) translate(-256 -262)"`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs>${DEFS}</defs>
  <rect width="512" height="512" fill="url(#bg)"/><g${t}>${art()}</g></svg>`;
}
function svgBadge() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs>
  <mask id="m"><rect width="512" height="512" fill="#fff"/><g fill="#000">${PAW}</g></mask></defs>
  <g fill="#fff">
    <path d="M262 122c18-50 78-74 124-52-18 52-78 76-124 52z"/>
    <path d="M250 126c-24-42-80-54-114-28 24 42 76 56 114 28z"/>
    <path d="${EGG}" mask="url(#m)" transform="translate(256 300) scale(1.08) translate(-256 -300)"/>
  </g></svg>`;
}
function svgFavicon() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs>${DEFS}</defs>
  <rect width="512" height="512" rx="116" fill="url(#bg)"/>
  <ellipse cx="256" cy="448" rx="112" ry="18" fill="#b86f00" opacity=".28"/>
  ${LEAVES}
  <path d="${EGG}" fill="url(#egg)" stroke="#1f2a44" stroke-width="18" stroke-linejoin="round"/>
  <g fill="#ff7657">${PAW}</g></svg>`;
}

const jobs = [
  { file: 'icon-192.png', size: 192, svg: svgAny(), transparent: true },
  { file: 'icon-512.png', size: 512, svg: svgAny(), transparent: true },
  { file: 'icon-maskable-512.png', size: 512, svg: svgFull(0.78), transparent: false },
  { file: 'apple-touch-icon.png', size: 180, svg: svgFull(0.92), transparent: false },
  { file: 'badge-72.png', size: 72, svg: svgBadge(), transparent: true },
];

fs.writeFileSync(path.join(OUT, 'favicon.svg'), `${svgFavicon().replace(/\n\s*/g, '\n')}\n`);
const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });
for (const j of jobs) {
  await page.setViewportSize({ width: j.size, height: j.size });
  const sized = j.svg.replace('<svg ', `<svg width="${j.size}" height="${j.size}" `);
  await page.setContent(`<!doctype html><html><head><style>html,body{margin:0;background:${j.transparent ? 'transparent' : '#ffb01f'}}svg{display:block}</style></head><body>${sized}</body></html>`);
  await page.screenshot({ path: path.join(OUT, j.file), omitBackground: j.transparent, clip: { x: 0, y: 0, width: j.size, height: j.size } });
  console.log(`wrote public/icons/${j.file}`);
}
// preview sheet for visual QA
await page.setViewportSize({ width: 900, height: 300 });
await page.setContent(`<!doctype html><html><body style="margin:0;display:flex;gap:24px;align-items:center;padding:24px;background:#2b3550">
  ${jobs.map((j) => `<img src="data:image/png;base64,${fs.readFileSync(path.join(OUT, j.file)).toString('base64')}" style="width:${Math.min(j.size, 200)}px;${j.file.includes('maskable') ? 'border-radius:50%' : ''}">`).join('')}
  </body></html>`);
fs.mkdirSync(path.join(HERE, 'out'), { recursive: true });
await page.screenshot({ path: path.join(HERE, 'out', 'ui-icons-preview.png') });
console.log('wrote public/icons/favicon.svg and tests/out/ui-icons-preview.png');
await browser.close();
