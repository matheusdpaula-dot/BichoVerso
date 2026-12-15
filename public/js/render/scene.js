// Habitat scenes: layered SVG backgrounds (day/night) built for a world of W x H units.
// Ambient motion is declared with data-a attributes and driven by the stage loop.
import { f, rng, mix, darken, lighten, smooth, noBB } from './util.js';

export const UNDERWATER = new Set(['ocean', 'reef', 'deepsea', 'river']);

const A = (kind, p, k, inner) => `<g data-a="${kind}" data-p="${f(p[0])},${f(p[1])}" data-k="${k.map((v) => f(v * 100) / 100).join(',')}">${inner}</g>`;

const SKY = {
  savanna: [['#7cc6f2', '#bfe6f5', '#ffe0a3'], ['#0b1638', '#2a2350', '#5a3a5a']],
  rainforest: [['#a8dcc0', '#cdebd0', '#e9f5d8'], ['#06141a', '#0c2420', '#133228']],
  forest: [['#86c8f4', '#bfe3fa', '#eaf7ff'], ['#0a1430', '#16244a', '#24365a']],
  desert: [['#6fbcea', '#b6dcf0', '#ffe4b8'], ['#0c1434', '#28244e', '#4a3256']],
  arctic: [['#9cd0f4', '#cce8fa', '#f0f8ff'], ['#040c22', '#0a1a3a', '#12305a']],
  wetland: [['#a8d8ec', '#d0ebf0', '#f2f4e2'], ['#0a1630', '#14284a', '#1e3a50']],
  mountain: [['#7cc0f2', '#b4dcf8', '#e8f4ff'], ['#08122c', '#141f44', '#20305a']],
  grassland: [['#82c8f6', '#bde4fb', '#eef9ff'], ['#0a1432', '#16244c', '#22385c']],
  farm: [['#8ccdf6', '#c3e6fa', '#f4fbff'], ['#0a1432', '#18264e', '#283a5e']],
  urban: [['#8cc8f0', '#c4e2f6', '#f8efe2'], ['#0a1030', '#1a1e48', '#3a2e58']],
  cave: [['#3a3240', '#4a4050', '#5a4e5a'], ['#141018', '#1c1820', '#241e28']],
};
const WATER = {
  ocean: [['#5cc8ee', '#2a8ccc', '#0c4a8a'], ['#1a4a7a', '#0e2e5a', '#061a3a']],
  reef: [['#6ee0ee', '#30aed0', '#1474a8'], ['#1c5a80', '#103c64', '#08243e']],
  deepsea: [['#0e3456', '#08203a', '#030a18'], ['#0a2440', '#061628', '#020610']],
  river: [['#86d4c4', '#4aa8a0', '#22706e'], ['#1e4a52', '#123438', '#0a2024']],
};

function grad(id, stops, vertical = true) {
  return `<linearGradient id="${id}" x1="0" y1="0" x2="${vertical ? 0 : 1}" y2="${vertical ? 1 : 0}">${stops.map((c, i) => `<stop offset="${f(i / (stops.length - 1))}" stop-color="${c}"/>`).join('')}</linearGradient>`;
}

function ridge(W, base, amp, R, n = 8, rough = 0.5) {
  const pts = [[-20, base + 400]];
  for (let i = 0; i <= n; i++) {
    const x = -20 + ((W + 40) * i) / n;
    pts.push([x, base - amp * (0.4 + R() * rough + Math.sin(i * 1.7 + R()) * 0.3)]);
  }
  pts.push([W + 20, base + 400]);
  return noBB(() => smooth(pts, 0.9));
}

function sunMoon(u, W, H, night, x = W * 0.8, y = H * 0.17) {
  if (night) {
    const r = 18;
    return `<circle cx="${f(x)}" cy="${f(y)}" r="${r * 3}" fill="url(#${u}glw)" opacity=".5"/>`
      + `<circle cx="${f(x)}" cy="${f(y)}" r="${r}" fill="#fff6d8"/><circle cx="${f(x + 8)}" cy="${f(y - 5)}" r="${r * 0.9}" fill="url(#${u}sky)" opacity="0"/>`
      + `<circle cx="${f(x - 6)}" cy="${f(y - 4)}" r="3.4" fill="#e8dcb8"/><circle cx="${f(x + 5)}" cy="${f(y + 6)}" r="2.4" fill="#e8dcb8"/><circle cx="${f(x + 7)}" cy="${f(y - 6)}" r="1.6" fill="#e8dcb8"/>`;
  }
  return A('glow', [x, y], [0.15, 0.25, 0], `<circle cx="${f(x)}" cy="${f(y)}" r="70" fill="url(#${u}sun)"/>`)
    + `<circle cx="${f(x)}" cy="${f(y)}" r="22" fill="#fff4b8"/><circle cx="${f(x)}" cy="${f(y)}" r="18" fill="#ffe27a"/>`;
}

function stars(W, H, R, n = 28, maxY = 0.55) {
  let s = '';
  for (let i = 0; i < n; i++) {
    const x = R() * W, y = R() * H * maxY, r = 0.6 + R() * 1.5;
    const star = R() < 0.25
      ? `<path d="M${f(x)} ${f(y - r * 2.6)}Q${f(x + r * 0.3)} ${f(y - r * 0.3)} ${f(x + r * 2.6)} ${f(y)}Q${f(x + r * 0.3)} ${f(y + r * 0.3)} ${f(x)} ${f(y + r * 2.6)}Q${f(x - r * 0.3)} ${f(y + r * 0.3)} ${f(x - r * 2.6)} ${f(y)}Q${f(x - r * 0.3)} ${f(y - r * 0.3)} ${f(x)} ${f(y - r * 2.6)}Z" fill="#fffbe8"/>`
      : `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="#fffbe8"/>`;
    s += A('twinkle', [x, y], [0.7, 0.3 + R() * 0.6, R()], star);
  }
  return s;
}

function cloud(x, y, s, col = '#ffffff', op = 0.95) {
  const blobs = [[0, 0, 22], [-24, 8, 15], [24, 7, 17], [-10, -10, 16], [12, -12, 18], [36, 12, 11], [-36, 13, 10]];
  let d = '';
  for (const [dx, dy, r] of blobs) d += `<circle cx="${f(x + dx * s)}" cy="${f(y + dy * s)}" r="${f(r * s)}"/>`;
  return `<g fill="${col}" opacity="${op}">${d}<ellipse cx="${f(x)}" cy="${f(y + 16 * s)}" rx="${f(48 * s)}" ry="${f(7 * s)}"/></g>`;
}

function clouds(W, H, R, night, n = 3) {
  let s = '';
  for (let i = 0; i < n; i++) {
    const x = W * (0.12 + (i / n) * 0.8 + R() * 0.1), y = H * (0.08 + R() * 0.16);
    s += A('driftx', [x, y], [18 + R() * 20, 0.02 + R() * 0.02, R() * 6], cloud(x, y, 0.6 + R() * 0.5, night ? '#5a6a9a' : '#ffffff', night ? 0.35 : 0.92));
  }
  return s;
}

/* ------------------------------------------------------------------ props */
function acacia(x, y, s, night) {
  const tr = night ? '#2a2030' : '#6a4a2c', can = night ? '#1e2a24' : '#5f7a2e', can2 = night ? '#26342a' : '#7a9a3a';
  return `<path d="M${f(x - 4 * s)} ${f(y)}L${f(x - 2 * s)} ${f(y - 40 * s)}L${f(x - 22 * s)} ${f(y - 66 * s)}L${f(x - 18 * s)} ${f(y - 68 * s)}L${f(x + 1 * s)} ${f(y - 46 * s)}L${f(x + 18 * s)} ${f(y - 70 * s)}L${f(x + 22 * s)} ${f(y - 68 * s)}L${f(x + 5 * s)} ${f(y - 40 * s)}L${f(x + 5 * s)} ${f(y)}Z" fill="${tr}"/>`
    + `<ellipse cx="${f(x)}" cy="${f(y - 72 * s)}" rx="${f(56 * s)}" ry="${f(12 * s)}" fill="${can}"/><ellipse cx="${f(x - 6 * s)}" cy="${f(y - 78 * s)}" rx="${f(40 * s)}" ry="${f(8 * s)}" fill="${can2}"/>`;
}
function pine(x, y, s, col, snow = false) {
  let d = `<rect x="${f(x - 3 * s)}" y="${f(y - 14 * s)}" width="${f(6 * s)}" height="${f(14 * s)}" fill="${darken(col, 0.5)}"/>`;
  for (let i = 0; i < 3; i++) {
    const w = (26 - i * 6) * s, yy = y - 10 * s - i * 18 * s;
    d += `<path d="M${f(x - w)} ${f(yy)}L${f(x)} ${f(yy - 30 * s)}L${f(x + w)} ${f(yy)}Z" fill="${i % 2 ? lighten(col, 0.08) : col}"/>`;
    if (snow) d += `<path d="M${f(x - w * 0.45)} ${f(yy - 15 * s)}L${f(x)} ${f(yy - 30 * s)}L${f(x + w * 0.45)} ${f(yy - 15 * s)}Q${f(x)} ${f(yy - 20 * s)} ${f(x - w * 0.45)} ${f(yy - 15 * s)}Z" fill="#f4faff"/>`;
  }
  return d;
}
function roundTree(x, y, s, col, trunk = '#6a4a2c') {
  return `<path d="M${f(x - 5 * s)} ${f(y)}Q${f(x - 3 * s)} ${f(y - 30 * s)} ${f(x - 6 * s)} ${f(y - 44 * s)}L${f(x + 6 * s)} ${f(y - 44 * s)}Q${f(x + 3 * s)} ${f(y - 30 * s)} ${f(x + 5 * s)} ${f(y)}Z" fill="${trunk}"/>`
    + `<circle cx="${f(x)}" cy="${f(y - 60 * s)}" r="${f(30 * s)}" fill="${col}"/><circle cx="${f(x - 22 * s)}" cy="${f(y - 46 * s)}" r="${f(20 * s)}" fill="${col}"/><circle cx="${f(x + 22 * s)}" cy="${f(y - 48 * s)}" r="${f(22 * s)}" fill="${col}"/>`
    + `<circle cx="${f(x - 8 * s)}" cy="${f(y - 70 * s)}" r="${f(14 * s)}" fill="${lighten(col, 0.18)}" opacity=".8"/>`;
}
function cactus(x, y, s, col) {
  const L = darken(col, 0.35);
  return `<g stroke="${L}" stroke-width="2"><path d="M${f(x - 9 * s)} ${f(y)}V${f(y - 70 * s)}a${f(9 * s)} ${f(9 * s)} 0 0 1 ${f(18 * s)} 0V${f(y)}Z" fill="${col}"/>`
    + `<path d="M${f(x - 9 * s)} ${f(y - 30 * s)}H${f(x - 22 * s)}a${f(6 * s)} ${f(6 * s)} 0 0 1 ${f(-6 * s)} ${f(-6 * s)}V${f(y - 52 * s)}a${f(6 * s)} ${f(6 * s)} 0 0 1 ${f(12 * s)} 0V${f(y - 40 * s)}H${f(x - 9 * s)}Z" fill="${col}"/>`
    + `<path d="M${f(x + 9 * s)} ${f(y - 40 * s)}H${f(x + 20 * s)}a${f(6 * s)} ${f(6 * s)} 0 0 0 ${f(6 * s)} ${f(-6 * s)}V${f(y - 60 * s)}a${f(6 * s)} ${f(6 * s)} 0 0 0 ${f(-12 * s)} 0V${f(y - 50 * s)}H${f(x + 9 * s)}Z" fill="${col}"/></g>`
    + `<path d="M${f(x - 3 * s)} ${f(y - 4)}V${f(y - 68 * s)}M${f(x + 3 * s)} ${f(y - 4)}V${f(y - 68 * s)}" stroke="${lighten(col, 0.25)}" stroke-width="1.4" opacity=".6"/>`
    + `<circle cx="${f(x)}" cy="${f(y - 79 * s)}" r="${f(4 * s)}" fill="#ff7aa8"/>`;
}
function rock(x, y, s, col) {
  return `<path d="M${f(x - 20 * s)} ${f(y)}Q${f(x - 22 * s)} ${f(y - 14 * s)} ${f(x - 8 * s)} ${f(y - 18 * s)}Q${f(x + 4 * s)} ${f(y - 26 * s)} ${f(x + 16 * s)} ${f(y - 14 * s)}Q${f(x + 24 * s)} ${f(y - 6 * s)} ${f(x + 22 * s)} ${f(y)}Z" fill="${col}" stroke="${darken(col, 0.3)}" stroke-width="1.6"/>`
    + `<path d="M${f(x - 10 * s)} ${f(y - 14 * s)}Q${f(x - 2 * s)} ${f(y - 20 * s)} ${f(x + 6 * s)} ${f(y - 17 * s)}" stroke="${lighten(col, 0.3)}" stroke-width="2" fill="none" stroke-linecap="round"/>`;
}
function grassTuft(x, y, s, col, sway = true) {
  const d = `M${f(x - 8 * s)} ${f(y)}Q${f(x - 9 * s)} ${f(y - 12 * s)} ${f(x - 14 * s)} ${f(y - 20 * s)}Q${f(x - 4 * s)} ${f(y - 12 * s)} ${f(x - 2 * s)} ${f(y)}Q${f(x - 1 * s)} ${f(y - 16 * s)} ${f(x + 1 * s)} ${f(y - 26 * s)}Q${f(x + 4 * s)} ${f(y - 14 * s)} ${f(x + 3 * s)} ${f(y)}Q${f(x + 6 * s)} ${f(y - 10 * s)} ${f(x + 13 * s)} ${f(y - 18 * s)}Q${f(x + 10 * s)} ${f(y - 8 * s)} ${f(x + 9 * s)} ${f(y)}Z`;
  const t = `<path d="${d}" fill="${col}"/>`;
  return sway ? A('wag', [x, y], [4, 0.35, x * 0.013], t) : t;
}
function flower(x, y, s, col) {
  return `<path d="M${f(x)} ${f(y)}V${f(y - 14 * s)}" stroke="#4a8a3a" stroke-width="1.6"/>`
    + [0, 72, 144, 216, 288].map((a) => `<ellipse cx="${f(x)}" cy="${f(y - 17.5 * s)}" rx="${f(2.4 * s)}" ry="${f(3.6 * s)}" fill="${col}" transform="rotate(${a} ${f(x)} ${f(y - 14 * s)})"/>`).join('')
    + `<circle cx="${f(x)}" cy="${f(y - 14 * s)}" r="${f(2 * s)}" fill="#ffd23f"/>`;
}
function bigLeaf(x, y, s, ang, col) {
  const vein = darken(col, 0.25);
  return `<g transform="translate(${f(x)} ${f(y)}) rotate(${ang}) scale(${f(s)})"><path d="M0 0Q30 -40 90 -30Q60 10 0 0Z" fill="${col}" stroke="${darken(col, 0.3)}" stroke-width="1.5"/><path d="M0 0Q45 -18 88 -29M30 -12l8 -12M50 -18l10 -10M30 -12l10 6M50 -18l10 8" stroke="${vein}" stroke-width="1.4" fill="none"/></g>`;
}
function seaweed(x, y, h, col, R) {
  const pts = [];
  for (let i = 0; i <= 6; i++) pts.push([x + Math.sin(i * 1.1 + R() * 3) * 6, y - (i * h) / 6]);
  let d = '';
  const w = 7;
  const L = pts.map(([px, py], i) => [px - w * (1 - i / 7), py]);
  const Rr = pts.map(([px, py], i) => [px + w * (1 - i / 7), py]).reverse();
  d = noBB(() => smooth([...L, [pts[6][0], pts[6][1] - 6], ...Rr], 0.9));
  return A('wag', [x, y], [7, 0.3 + R() * 0.2, R() * 6], `<path d="${d}" fill="${col}" stroke="${darken(col, 0.3)}" stroke-width="1.2"/>`);
}
function coral(x, y, s, col, kind) {
  const L = darken(col, 0.3);
  if (kind === 0) {
    // branching
    let d = '';
    const br = (bx, by, a, len, depth) => {
      const ex = bx + Math.sin(a) * len, ey = by - Math.cos(a) * len;
      d += `M${f(bx)} ${f(by)}L${f(ex)} ${f(ey)}`;
      if (depth > 0) { br(ex, ey, a - 0.45, len * 0.72, depth - 1); br(ex, ey, a + 0.4, len * 0.7, depth - 1); }
    };
    br(x, y, 0, 26 * s, 3);
    return `<path d="${d}" stroke="${L}" stroke-width="${f(9 * s)}" stroke-linecap="round" fill="none"/><path d="${d}" stroke="${col}" stroke-width="${f(6.5 * s)}" stroke-linecap="round" fill="none"/>`;
  }
  if (kind === 1) {
    // brain coral dome
    let g = '';
    for (let i = 0; i < 5; i++) g += `M${f(x - 26 * s + i * 2)} ${f(y - 6 - i * 5 * s)}q${f(13 * s)} ${f(-6 * s)} ${f(26 * s)} 0t${f(26 * s - i * 4)} 0`;
    return `<path d="M${f(x - 34 * s)} ${f(y)}Q${f(x - 34 * s)} ${f(y - 34 * s)} ${f(x)} ${f(y - 34 * s)}Q${f(x + 34 * s)} ${f(y - 34 * s)} ${f(x + 34 * s)} ${f(y)}Z" fill="${col}" stroke="${L}" stroke-width="1.6"/><path d="${g}" stroke="${L}" stroke-width="1.6" fill="none" opacity=".6"/>`;
  }
  // fan coral
  let d = '';
  for (let i = 0; i < 9; i++) { const a = -1.1 + i * 0.27; d += `M${f(x)} ${f(y)}Q${f(x + Math.sin(a) * 20 * s)} ${f(y - 30 * s)} ${f(x + Math.sin(a) * 40 * s)} ${f(y - Math.cos(a) * 52 * s)}`; }
  return `<path d="M${f(x - 42 * s)} ${f(y - 26 * s)}Q${f(x)} ${f(y - 80 * s)} ${f(x + 42 * s)} ${f(y - 26 * s)}L${f(x)} ${f(y)}Z" fill="${col}" opacity=".55"/><path d="${d}" stroke="${L}" stroke-width="2.2" fill="none" stroke-linecap="round"/>`;
}
function reed(x, y, h, col, cattail = true) {
  const t = `<path d="M${f(x)} ${f(y)}Q${f(x + 3)} ${f(y - h * 0.5)} ${f(x + 1)} ${f(y - h)}" stroke="${col}" stroke-width="3" fill="none" stroke-linecap="round"/>`
    + `<path d="M${f(x)} ${f(y)}Q${f(x - 10)} ${f(y - h * 0.4)} ${f(x - 16)} ${f(y - h * 0.7)}Q${f(x - 6)} ${f(y - h * 0.45)} ${f(x + 2)} ${f(y)}Z" fill="${lighten(col, 0.1)}"/>`
    + (cattail ? `<rect x="${f(x - 3)}" y="${f(y - h - 4)}" width="7" height="20" rx="3.5" fill="#7a4a2a"/>` : '');
  return A('wag', [x, y], [3, 0.3, x * 0.02], t);
}

/* ------------------------------------------------------------------ main */

/**
 * @returns {{ defs, back, front, groundY, underwater, swimY, tint }}
 */
export function buildScene(habitat, { W, H, night, u }) {
  const hb = SKY[habitat] || WATER[habitat] ? habitat : 'forest';
  const R = rng(`scene:${hb}`);
  const uw = UNDERWATER.has(hb);
  const N = night ? 1 : 0;
  let defs = '', back = '', front = '';
  defs += `<radialGradient id="${u}sun"><stop offset="0" stop-color="#fff3b0" stop-opacity=".9"/><stop offset=".35" stop-color="#ffe680" stop-opacity=".35"/><stop offset="1" stop-color="#ffe680" stop-opacity="0"/></radialGradient>`;
  defs += `<radialGradient id="${u}glw"><stop offset="0" stop-color="#fff6d0" stop-opacity=".6"/><stop offset="1" stop-color="#fff6d0" stop-opacity="0"/></radialGradient>`;
  const groundY = H * (uw ? 0.9 : 0.84);
  if (uw) {
    const wc = WATER[hb][N];
    defs += grad(`${u}sky`, wc);
    back += `<rect x="-5" y="-5" width="${f(W + 10)}" height="${f(H + 10)}" fill="url(#${u}sky)"/>`;
    // surface shimmer + light rays
    if (hb !== 'deepsea') {
      defs += `<linearGradient id="${u}ray" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity="${night ? 0.16 : 0.42}"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></linearGradient>`;
      for (let i = 0; i < 5; i++) {
        const x = W * (0.1 + i * 0.22 + R() * 0.06), w = 26 + R() * 30;
        back += A('glow', [x, 0], [0.35, 0.12 + R() * 0.1, R() * 6], `<path d="M${f(x - w / 2)} -2L${f(x + w / 2)} -2L${f(x + w * 1.4 + 40)} ${f(H * 0.85)}L${f(x + 10)} ${f(H * 0.85)}Z" fill="url(#${u}ray)"/>`);
      }
      let wav = '';
      for (let x = -20; x < W + 40; x += 40) wav += `M${f(x)} 10q10 -6 20 0t20 0`;
      back += A('driftx', [0, 0], [10, 0.1, 0], `<path d="${wav}" stroke="#ffffff" stroke-opacity="${night ? 0.15 : 0.45}" stroke-width="3" fill="none"/>`);
      if (night) back += `<circle cx="${f(W * 0.75)}" cy="-10" r="60" fill="url(#${u}glw)" opacity=".5"/>`;
    }
    // distant silhouettes
    const far = hb === 'deepsea' ? '#06121e' : hb === 'river' ? mix(wc[2], '#1e3a2a', 0.4) : mix(wc[2], '#0a2a4a', 0.4);
    back += `<path d="${ridge(W, H * 0.8, H * 0.12, R, 7)}" fill="${far}" opacity=".55"/>`;
    // floor
    const sand = hb === 'deepsea' ? ['#1e2430', '#0e121a'] : hb === 'river' ? ['#8a8a6a', '#5a5a44'] : ['#f0dca8', '#d4b878'];
    defs += grad(`${u}gnd`, night ? sand.map((c) => darken(c, 0.45)) : sand);
    back += `<path d="M-10 ${f(groundY)}Q${f(W * 0.25)} ${f(groundY - 10)} ${f(W * 0.5)} ${f(groundY - 2)}T${f(W + 10)} ${f(groundY - 6)}V${f(H + 10)}H-10Z" fill="url(#${u}gnd)"/>`;
    // floor details
    if (hb === 'river') {
      for (let i = 0; i < 14; i++) { const x = R() * W, y = groundY + 6 + R() * (H - groundY - 6); back += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(6 + R() * 10)}" ry="${f(4 + R() * 4)}" fill="${mix('#9a9a8a', ['#c8a878', '#7a8a8a', '#a8a090'][i % 3], 0.5)}" opacity="${night ? 0.5 : 0.95}"/>`; }
    } else if (hb !== 'deepsea') {
      for (let i = 0; i < 18; i++) back += `<circle cx="${f(R() * W)}" cy="${f(groundY + 4 + R() * (H - groundY))}" r="${f(1 + R() * 1.6)}" fill="#b89a60" opacity=".5"/>`;
    }
    // plants & props at the sides
    const sideX = (i) => (i % 2 ? W - (W * 0.04 + R() * W * 0.22) : W * 0.04 + R() * W * 0.22);
    if (hb === 'reef') {
      const cols = ['#ff7a8a', '#ffb03a', '#c86ae8', '#ff6ac0', '#5ad0a0'];
      for (let i = 0; i < 6; i++) back += coral(sideX(i), groundY + 2, 0.8 + R() * 0.5, night ? darken(cols[i % 5], 0.4) : cols[i % 5], i % 3);
      for (let i = 0; i < 4; i++) back += seaweed(sideX(i + 1), groundY + 4, 50 + R() * 40, night ? '#1e5a3a' : '#3aa060', R);
    } else if (hb === 'ocean') {
      for (let i = 0; i < 3; i++) back += rock(sideX(i), groundY + 6, 1 + R(), night ? '#2a3a4a' : '#7a8a9a');
      for (let i = 0; i < 6; i++) back += seaweed(sideX(i), groundY + 4, 60 + R() * 60, night ? '#1a4a3a' : '#2a8a5a', R);
    } else if (hb === 'river') {
      for (let i = 0; i < 6; i++) back += seaweed(sideX(i), groundY + 4, 70 + R() * 70, night ? '#1e4a2a' : '#4a9a3a', R);
      for (let i = 0; i < 2; i++) back += rock(sideX(i), groundY + 8, 1.2 + R(), night ? '#3a4040' : '#8a8a80');
    } else {
      // deepsea: tube worms + glowing dots
      for (let i = 0; i < 3; i++) back += rock(sideX(i), groundY + 6, 1.4 + R(), '#141a24');
      for (let i = 0; i < 5; i++) {
        const x = sideX(i);
        back += `<path d="M${f(x)} ${f(groundY)}V${f(groundY - 30 - R() * 30)}" stroke="#d8d0c8" stroke-width="5" stroke-linecap="round" opacity=".7"/><circle cx="${f(x)}" cy="${f(groundY - 40)}" r="5" fill="#e83a5a" opacity=".8"/>`;
      }
    }
    // marine snow / glowing particles
    const nP = hb === 'deepsea' ? 26 : 10;
    for (let i = 0; i < nP; i++) {
      const x = R() * W, y = R() * H;
      const glow = hb === 'deepsea';
      back += A('fall', [x, y], [H, 4 + R() * 6, R()], `<circle cx="${f(x)}" cy="${f(y)}" r="${f(glow ? 1.4 + R() * 1.6 : 1 + R())}" fill="${glow ? (i % 3 ? '#7af0ff' : '#c8ff8a') : '#ffffff'}" opacity="${glow ? 0.8 : 0.5}"/>`);
    }
    // rising bubbles (front)
    for (let i = 0; i < 9; i++) {
      const x = i % 2 ? W * (0.04 + R() * 0.25) : W * (0.7 + R() * 0.26), r = 2 + R() * 5;
      front += A('rise', [x, groundY], [groundY + 20, 18 + R() * 22, R()], `<circle cx="${f(x)}" cy="${f(groundY)}" r="${f(r)}" fill="#dff6ff" fill-opacity=".25" stroke="#ffffff" stroke-opacity=".8" stroke-width="1.2"/><circle cx="${f(x - r * 0.35)}" cy="${f(groundY - r * 0.35)}" r="${f(r * 0.3)}" fill="#fff" opacity=".85"/>`);
    }
    if (hb === 'reef' && !night) {
      // tiny school of background fish
      let fsh = '';
      for (let i = 0; i < 5; i++) { const x = W * 0.12 + i * 14, y = H * 0.22 + (i % 2) * 10; fsh += `<path d="M${x} ${y}q8 -6 14 0q-6 6 -14 0Zl-5 -4v8Z" fill="#ffd23f" opacity=".7"/>`; }
      back += A('driftx', [W * 0.2, H * 0.22], [40, 0.05, 0], fsh);
    }
    const tint = night ? (hb === 'deepsea' ? 0.12 : 0.22) : hb === 'deepsea' ? 0.06 : 0;
    return { defs, back, front, groundY, underwater: true, swimY: H * 0.48, tint, tintColor: '#06102a' };
  }
  // ------------------------------ land scenes
  const sc = SKY[hb][N];
  defs += grad(`${u}sky`, sc);
  back += `<rect x="-5" y="-5" width="${f(W + 10)}" height="${f(H + 10)}" fill="url(#${u}sky)"/>`;
  if (hb !== 'cave') {
    if (night) back += stars(W, H, R, Math.round(W / 14));
    if (night && hb === 'arctic') {
      defs += `<linearGradient id="${u}aur" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5affb0" stop-opacity="0"/><stop offset=".5" stop-color="#5affb0" stop-opacity=".45"/><stop offset="1" stop-color="#8a5aff" stop-opacity="0"/></linearGradient>`;
      for (let i = 0; i < 3; i++) back += A('glow', [0, 0], [0.4, 0.08 + i * 0.03, i], `<path d="M-10 ${f(H * (0.1 + i * 0.06))}Q${f(W * 0.3)} ${f(H * (0.02 + i * 0.05))} ${f(W * 0.55)} ${f(H * (0.14 + i * 0.04))}T${f(W + 10)} ${f(H * (0.08 + i * 0.05))}L${f(W + 10)} ${f(H * (0.26 + i * 0.05))}Q${f(W * 0.6)} ${f(H * (0.3 + i * 0.03))} ${f(W * 0.3)} ${f(H * (0.22 + i * 0.05))}T-10 ${f(H * (0.28 + i * 0.04))}Z" fill="url(#${u}aur)"/>`);
    }
    if (hb !== 'rainforest') back += sunMoon(u, W, H, night, W * (hb === 'urban' ? 0.2 : 0.8), H * 0.17);
    if (!night || hb !== 'desert') back += clouds(W, H, R, night, hb === 'desert' ? 1 : 3);
  }
  const dk = (c, k = 0.45) => (night ? mix(darken(c, k), '#1a2050', 0.25) : c);
  const horizon = H * 0.62;
  let gnd = ['#8ac858', '#5e9a3a'];
  switch (hb) {
    case 'savanna': {
      back += `<path d="M${f(W * 0.05)} ${f(horizon)}L${f(W * 0.22)} ${f(horizon - H * 0.2)}L${f(W * 0.27)} ${f(horizon - H * 0.21)}L${f(W * 0.46)} ${f(horizon)}Z" fill="${dk('#b6a2c8')}" opacity=".8"/><path d="M${f(W * 0.2)} ${f(horizon - H * 0.17)}L${f(W * 0.22)} ${f(horizon - H * 0.2)}L${f(W * 0.27)} ${f(horizon - H * 0.21)}L${f(W * 0.3)} ${f(horizon - H * 0.17)}Q${f(W * 0.25)} ${f(horizon - H * 0.15)} ${f(W * 0.2)} ${f(horizon - H * 0.17)}Z" fill="${dk('#ffffff')}" opacity=".9"/>`;
      back += `<path d="${ridge(W, horizon + 6, 14, R, 6)}" fill="${dk('#d8b064')}"/>`;
      back += acacia(W * 0.82, horizon + 10, 0.9, night) + acacia(W * 0.1, horizon + 14, 0.6, night);
      gnd = ['#e8c46a', '#c8963c'];
      break;
    }
    case 'rainforest': {
      for (const [k, col] of [[0, '#1e5a3e'], [1, '#26704a'], [2, '#2f8452']]) back += `<path d="${ridge(W, H * (0.38 + k * 0.1), H * 0.14, R, 10, 0.9)}" fill="${dk(col)}"/>`;
      for (let i = 0; i < 5; i++) { const x = W * (0.05 + i * 0.23); back += `<rect x="${f(x)}" y="0" width="${f(10 + R() * 8)}" height="${f(H * 0.75)}" fill="${dk('#4a3a2a')}" opacity=".55"/>`; }
      defs += `<linearGradient id="${u}mist" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity="0"/><stop offset=".5" stop-color="#ffffff" stop-opacity="${night ? 0.12 : 0.38}"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></linearGradient>`;
      back += A('driftx', [0, 0], [20, 0.03, 0], `<rect x="-40" y="${f(H * 0.5)}" width="${f(W + 80)}" height="${f(H * 0.18)}" fill="url(#${u}mist)"/>`);
      gnd = ['#4a7a34', '#2e5222'];
      // canopy & vines at the top
      for (let i = 0; i < 8; i++) back += bigLeaf(W * (i / 7), -10 + R() * 10, 0.6 + R() * 0.4, 60 + R() * 60, dk(i % 2 ? '#2a7a40' : '#3a9a50'));
      for (let i = 0; i < 4; i++) { const x = W * (0.1 + i * 0.27 + R() * 0.05), L = H * (0.25 + R() * 0.25); back += A('wag', [x, 0], [3, 0.25, i], `<path d="M${f(x)} 0Q${f(x + 10)} ${f(L * 0.5)} ${f(x - 4)} ${f(L)}" stroke="${dk('#3a7a2a')}" stroke-width="3" fill="none"/><ellipse cx="${f(x - 4)}" cy="${f(L)}" rx="6" ry="3.4" fill="${dk('#5aaa4a')}"/>`); }
      break;
    }
    case 'forest': {
      back += `<path d="${ridge(W, horizon - 10, H * 0.1, R, 6)}" fill="${dk('#8ab8a0')}"/>`;
      for (let i = 0; i < 9; i++) back += pine(W * (i / 8) + (R() - 0.5) * 20, horizon + 4, 0.8 + R() * 0.5, dk('#3e7a52'));
      back += roundTree(W * 0.08, horizon + 30, 1.1, dk('#4a9a4a')) + roundTree(W * 0.92, horizon + 26, 1.2, dk('#3f8a42'));
      gnd = ['#88c45a', '#5a9a38'];
      break;
    }
    case 'desert': {
      back += `<path d="M${f(W * 0.6)} ${f(horizon)}V${f(horizon - H * 0.12)}H${f(W * 0.66)}V${f(horizon - H * 0.16)}H${f(W * 0.84)}V${f(horizon - H * 0.1)}H${f(W * 0.9)}V${f(horizon)}Z" fill="${dk('#d8865a')}"/>`;
      back += `<path d="${ridge(W, horizon + 8, 22, R, 5)}" fill="${dk('#f0c27c')}"/>`;
      back += cactus(W * 0.86, horizon + 34, 0.9, dk('#4aa05a')) + cactus(W * 0.12, horizon + 24, 0.6, dk('#3e9050'));
      gnd = ['#f4d08a', '#dcaa62'];
      break;
    }
    case 'arctic': {
      back += `<path d="M${f(W * 0.05)} ${f(horizon + 4)}L${f(W * 0.16)} ${f(horizon - H * 0.16)}L${f(W * 0.24)} ${f(horizon - H * 0.1)}L${f(W * 0.32)} ${f(horizon + 4)}Z" fill="${dk('#e4f2ff', 0.3)}" stroke="${dk('#a8c8e8', 0.3)}" stroke-width="2"/><path d="M${f(W * 0.16)} ${f(horizon - H * 0.16)}L${f(W * 0.2)} ${f(horizon + 4)}L${f(W * 0.32)} ${f(horizon + 4)}L${f(W * 0.24)} ${f(horizon - H * 0.1)}Z" fill="${dk('#b8d8f4', 0.3)}"/>`;
      back += `<path d="M${f(W * 0.7)} ${f(horizon + 4)}L${f(W * 0.78)} ${f(horizon - H * 0.09)}L${f(W * 0.9)} ${f(horizon - H * 0.07)}L${f(W * 0.96)} ${f(horizon + 4)}Z" fill="${dk('#eaf6ff', 0.3)}" stroke="${dk('#a8c8e8', 0.3)}" stroke-width="2"/>`;
      back += `<rect x="-5" y="${f(horizon + 2)}" width="${f(W + 10)}" height="${f(H * 0.06)}" fill="${dk('#5a9ad0', 0.3)}"/>`;
      gnd = ['#f6fbff', '#d2e4f2'];
      break;
    }
    case 'wetland': {
      back += `<path d="${ridge(W, horizon - 4, H * 0.06, R, 6)}" fill="${dk('#7aa880')}"/>`;
      back += roundTree(W * 0.9, horizon + 6, 0.8, dk('#5a9a5a'));
      back += `<ellipse cx="${f(W * 0.5)}" cy="${f(horizon + H * 0.08)}" rx="${f(W * 0.6)}" ry="${f(H * 0.07)}" fill="${dk('#6ab0c8', 0.35)}"/>`;
      for (let i = 0; i < 4; i++) back += `<ellipse cx="${f(W * (0.2 + i * 0.2))}" cy="${f(horizon + H * 0.08 + (i % 2) * 6)}" rx="12" ry="4" fill="${dk('#4a9a4a')}"/>`;
      gnd = ['#8ab45a', '#5e8a3a'];
      break;
    }
    case 'mountain': {
      back += `<path d="M${f(-W * 0.1)} ${f(horizon)}L${f(W * 0.25)} ${f(horizon - H * 0.34)}L${f(W * 0.55)} ${f(horizon)}Z" fill="${dk('#8a9ab4')}"/><path d="M${f(W * 0.3)} ${f(horizon)}L${f(W * 0.68)} ${f(horizon - H * 0.42)}L${f(W * 1.1)} ${f(horizon)}Z" fill="${dk('#7a8aa8')}"/>`;
      back += `<path d="M${f(W * 0.18)} ${f(horizon - H * 0.26)}L${f(W * 0.25)} ${f(horizon - H * 0.34)}L${f(W * 0.32)} ${f(horizon - H * 0.26)}L${f(W * 0.28)} ${f(horizon - H * 0.27)}L${f(W * 0.25)} ${f(horizon - H * 0.24)}L${f(W * 0.22)} ${f(horizon - H * 0.27)}Z" fill="${dk('#ffffff', 0.25)}"/><path d="M${f(W * 0.6)} ${f(horizon - H * 0.33)}L${f(W * 0.68)} ${f(horizon - H * 0.42)}L${f(W * 0.76)} ${f(horizon - H * 0.33)}L${f(W * 0.72)} ${f(horizon - H * 0.34)}L${f(W * 0.68)} ${f(horizon - H * 0.31)}L${f(W * 0.64)} ${f(horizon - H * 0.34)}Z" fill="${dk('#ffffff', 0.25)}"/>`;
      for (let i = 0; i < 6; i++) back += pine(W * (i < 3 ? 0.02 + i * 0.08 : 0.74 + (i - 3) * 0.09), horizon + 20, 0.7 + R() * 0.3, dk('#2e6a4a'), true);
      gnd = ['#a8b470', '#7a8a50'];
      break;
    }
    case 'grassland': {
      back += `<path d="${ridge(W, horizon - 6, H * 0.08, R, 5)}" fill="${dk('#a8d878')}"/><path d="${ridge(W, horizon + 12, H * 0.06, R, 4)}" fill="${dk('#8cc860')}"/>`;
      back += roundTree(W * 0.85, horizon + 12, 0.75, dk('#4a9a3e'));
      gnd = ['#9ad060', '#6aa840'];
      break;
    }
    case 'farm': {
      back += `<path d="${ridge(W, horizon - 4, H * 0.06, R, 5)}" fill="${dk('#a8d878')}"/>`;
      const bx = W * 0.1, by = horizon + 18, bs = Math.min(1.1, W / 500 + 0.5);
      back += `<g transform="translate(${f(bx)} ${f(by)}) scale(${f(bs)})"><path d="M0 0V-60L40 -90L80 -60V0Z" fill="${dk('#c83a2a')}" stroke="${dk('#6a1a10')}" stroke-width="2"/><path d="M-6 -58L40 -96L86 -58" stroke="${dk('#f4f0e8')}" stroke-width="7" fill="none" stroke-linejoin="round"/><rect x="24" y="-40" width="32" height="40" fill="${dk('#8a2418')}" stroke="${dk('#f4f0e8')}" stroke-width="3"/><path d="M24 -40L56 0M56 -40L24 0" stroke="${dk('#f4f0e8')}" stroke-width="3"/><rect x="32" y="-70" width="16" height="14" fill="${night ? '#ffd86a' : '#f4f0e8'}"/></g>`;
      back += `<g transform="translate(${f(W * 0.8)} ${f(horizon + 30)})"><ellipse cx="0" cy="0" rx="26" ry="18" fill="${dk('#e8c050')}" stroke="${dk('#a8802a')}" stroke-width="2"/><path d="M-20 -6h40M-22 2h44M-18 10h36" stroke="${dk('#c8a03a')}" stroke-width="1.6"/></g>`;
      gnd = ['#8cc85a', '#64a03c'];
      break;
    }
    case 'urban': {
      let sky = '';
      for (let i = 0; i < 10; i++) {
        const w = W * (0.07 + R() * 0.06), h = H * (0.12 + R() * 0.2), x = (i / 10) * W + R() * 10;
        sky += `<rect x="${f(x)}" y="${f(horizon - h)}" width="${f(w)}" height="${f(h + 4)}" fill="${night ? '#1e2440' : '#a8b4c8'}"/>`;
        for (let k = 0; k < 6; k++) if (R() < 0.6) sky += `<rect x="${f(x + 4 + (k % 2) * w * 0.45)}" y="${f(horizon - h + 6 + Math.floor(k / 2) * 12)}" width="${f(w * 0.3)}" height="6" fill="${night ? (R() < 0.7 ? '#ffd86a' : '#3a4060') : '#d8e4f0'}"/>`;
      }
      back += sky;
      back += roundTree(W * 0.12, horizon + 40, 0.9, dk('#4a9a4a')) + roundTree(W * 0.9, horizon + 36, 0.8, dk('#3f8a42'));
      // lamp post
      const lx = W * 0.78, ly = H * 0.86;
      if (night) back += `<circle cx="${f(lx)}" cy="${f(ly - 96)}" r="50" fill="url(#${u}glw)"/>`;
      back += `<rect x="${f(lx - 2.5)}" y="${f(ly - 92)}" width="5" height="92" fill="#3a4050"/><path d="M${f(lx - 10)} ${f(ly - 92)}h20l-4 -12h-12Z" fill="#3a4050"/><circle cx="${f(lx)}" cy="${f(ly - 96)}" r="6" fill="${night ? '#fff2a8' : '#dfe8f0'}"/>`;
      // bench
      const bx = W * 0.2;
      back += `<g fill="${dk('#a8683a')}" stroke="${dk('#5a3418')}" stroke-width="1.5"><rect x="${f(bx)}" y="${f(ly - 30)}" width="54" height="6" rx="2"/><rect x="${f(bx)}" y="${f(ly - 20)}" width="54" height="6" rx="2"/></g><path d="M${f(bx + 6)} ${f(ly - 14)}v14M${f(bx + 48)} ${f(ly - 14)}v14" stroke="#3a4050" stroke-width="3"/>`;
      gnd = ['#8cc860', '#62a03e'];
      break;
    }
    case 'cave': {
      let st = '';
      for (let i = 0; i < 9; i++) { const x = (i / 8) * W, h = 30 + R() * 60, w = 14 + R() * 14; st += `<path d="M${f(x - w)} -4L${f(x)} ${f(h)}L${f(x + w)} -4Z" fill="${dk('#4a3e48', 0.2)}"/>`; }
      back += `<path d="${ridge(W, H * 0.55, H * 0.2, R, 6, 0.9)}" fill="${dk('#2e2630', 0.2)}"/>` + st;
      if (!night) back += `<ellipse cx="${f(W * 0.85)}" cy="${f(H * 0.3)}" rx="${f(W * 0.12)}" ry="${f(H * 0.16)}" fill="#cfe8ff" opacity=".35"/>`;
      const cols = ['#8a6aff', '#4ae0d0', '#ff6ac8'];
      for (let i = 0; i < 4; i++) {
        const x = i % 2 ? W * (0.82 + R() * 0.12) : W * (0.04 + R() * 0.14), y = H * 0.86;
        const col = cols[i % 3];
        back += A('glow', [x, y], [0.35, 0.3 + R() * 0.3, R() * 6], `<circle cx="${f(x)}" cy="${f(y - 14)}" r="30" fill="url(#${u}glw)" opacity=".6"/>`) + `<path d="M${f(x - 8)} ${f(y)}L${f(x - 4)} ${f(y - 28)}L${f(x + 2)} ${f(y - 34)}L${f(x + 6)} ${f(y - 24)}L${f(x + 8)} ${f(y)}Z" fill="${col}" stroke="${darken(col, 0.4)}" stroke-width="1.4"/><path d="M${f(x + 6)} ${f(y)}L${f(x + 12)} ${f(y - 16)}L${f(x + 16)} ${f(y)}Z" fill="${lighten(col, 0.2)}"/>`;
      }
      gnd = ['#5a4e58', '#3a3038'];
      break;
    }
    default: break;
  }
  // ground
  defs += grad(`${u}gnd`, gnd.map((c) => dk(c, 0.5)));
  back += `<path d="M-10 ${f(horizon + 20)}Q${f(W * 0.3)} ${f(horizon + 6)} ${f(W * 0.55)} ${f(horizon + 16)}T${f(W + 10)} ${f(horizon + 10)}V${f(H + 10)}H-10Z" fill="url(#${u}gnd)"/>`;
  // ground detail & foreground framing
  const tuftCol = dk(hb === 'savanna' ? '#d8a43a' : hb === 'desert' ? '#c8a050' : hb === 'arctic' ? '#ffffff' : hb === 'cave' ? '#4a3e48' : '#5aa040');
  if (hb !== 'arctic' && hb !== 'cave' && hb !== 'desert') {
    for (let i = 0; i < Math.round(W / 40); i++) back += grassTuft(R() * W, horizon + 30 + R() * (H - horizon - 30), 0.6 + R() * 0.5, tuftCol, false);
  }
  if (hb === 'grassland' || hb === 'forest' || hb === 'farm' || hb === 'urban' || hb === 'mountain') {
    const cols = ['#ff7aa8', '#ffd23f', '#ffffff', '#b07aff'];
    for (let i = 0; i < Math.round(W / 50); i++) { const x = R() * W; if (Math.abs(x - W / 2) < W * 0.16) continue; back += flower(x, horizon + 40 + R() * (H - horizon - 50), 0.9, dk(cols[i % 4], 0.3)); }
  }
  if (hb === 'desert' || hb === 'mountain' || hb === 'cave') for (let i = 0; i < 4; i++) back += rock(i % 2 ? W * (0.85 + R() * 0.1) : W * (0.03 + R() * 0.1), H * (0.88 + R() * 0.08), 0.8 + R() * 0.6, dk(hb === 'desert' ? '#c8946a' : '#8a8a90'));
  if (hb === 'forest') back += `<circle cx="${f(W * 0.16)}" cy="${f(H * 0.92)}" r="0" />` + mushroom(W * 0.16, H * 0.93, night) + mushroom(W * 0.86, H * 0.9, night);
  if (hb === 'farm') {
    let fence = '';
    const fy = horizon + 36;
    for (let x = W * 0.35; x < W + 20; x += 34) fence += `<rect x="${f(x)}" y="${f(fy - 34)}" width="7" height="40" rx="2" fill="${dk('#e8d8b8')}" stroke="${dk('#8a6a4a')}" stroke-width="1.4"/>`;
    back += `<rect x="${f(W * 0.34)}" y="${f(fy - 26)}" width="${f(W)}" height="6" fill="${dk('#e8d8b8')}" stroke="${dk('#8a6a4a')}" stroke-width="1.2"/><rect x="${f(W * 0.34)}" y="${f(fy - 12)}" width="${f(W)}" height="6" fill="${dk('#e8d8b8')}" stroke="${dk('#8a6a4a')}" stroke-width="1.2"/>` + fence;
  }
  if (hb === 'wetland') for (let i = 0; i < 6; i++) front += reed(i % 2 ? W * (0.86 + R() * 0.12) : W * (0.02 + R() * 0.12), H + 4, 80 + R() * 50, dk('#4a8a3a'));
  if (hb === 'rainforest') {
    front += bigLeaf(-10, H * 0.98, 1.3, -40, dk('#2e8a48')) + bigLeaf(W + 10, H * 0.98, 1.3, -140, dk('#2a7a40')) + bigLeaf(-6, H * 0.8, 0.9, -15, dk('#3a9a52'));
  }
  if (hb === 'savanna' || hb === 'grassland' || hb === 'farm') {
    for (let i = 0; i < 5; i++) front += grassTuft(i % 2 ? W * (0.88 + R() * 0.12) : W * (0.0 + R() * 0.12), H + 2, 1.3 + R() * 0.6, dk(hb === 'savanna' ? '#e0b04a' : '#6ab84a'));
  }
  if (hb === 'arctic') for (let i = 0; i < 26; i++) { const x = R() * W, y = R() * H; front += A('fall', [x, y], [H, 10 + R() * 14, R()], `<circle cx="${f(x)}" cy="${f(y)}" r="${f(1.4 + R() * 2)}" fill="#ffffff" opacity=".9"/>`); }
  if (night && (hb === 'forest' || hb === 'rainforest' || hb === 'wetland' || hb === 'grassland' || hb === 'farm')) {
    for (let i = 0; i < 7; i++) { const x = R() * W, y = H * (0.45 + R() * 0.4); front += A('firefly', [x, y], [18 + R() * 20, 0.2 + R() * 0.2, R() * 6], `<circle cx="${f(x)}" cy="${f(y)}" r="7" fill="url(#${u}ff)"/><circle cx="${f(x)}" cy="${f(y)}" r="1.6" fill="#fffbc0"/>`); }
    defs += `<radialGradient id="${u}ff"><stop offset="0" stop-color="#eaff8a" stop-opacity=".9"/><stop offset="1" stop-color="#eaff8a" stop-opacity="0"/></radialGradient>`;
  }
  const tint = night ? (hb === 'cave' ? 0.18 : 0.22) : hb === 'cave' ? 0.08 : 0;
  return { defs, back, front, groundY, underwater: false, swimY: H * 0.5, tint, tintColor: '#0a1238' };
}

function mushroom(x, y, night) {
  const cap = night ? '#7a2a3a' : '#e8463c';
  return `<rect x="${f(x - 3)}" y="${f(y - 12)}" width="6" height="12" rx="2" fill="${night ? '#8a8478' : '#f4ead8'}"/><path d="M${f(x - 12)} ${f(y - 10)}Q${f(x)} ${f(y - 28)} ${f(x + 12)} ${f(y - 10)}Z" fill="${cap}"/><circle cx="${f(x - 4)}" cy="${f(y - 17)}" r="2" fill="#fff"/><circle cx="${f(x + 4)}" cy="${f(y - 14)}" r="1.6" fill="#fff"/>`;
}
