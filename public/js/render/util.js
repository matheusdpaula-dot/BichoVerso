// BichoVerso renderer — shared utilities: colors, geometry, escaping, ids, deterministic RNG.
// Pure functions, no DOM.

/* ------------------------------------------------------------------ numbers / ids */

/** Round to 1 decimal for compact SVG markup. */
export const f = (x) => Math.round(x * 10) / 10;

let idCounter = 0;
/** Unique id prefix per pet/stage instance (gradients, clips, patterns). */
export function uid(tag = 'p') {
  idCounter = (idCounter + 1) % 1e9;
  return `bv${tag}${idCounter.toString(36)}`;
}

/** Escape text for SVG/HTML text nodes and attributes. */
export function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (ch) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

/** String hash → uint32 (FNV-1a). */
export function hash(str) {
  let h = 2166136261 >>> 0;
  const s = String(str || '');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/** Deterministic RNG (mulberry32). */
export function rng(seed) {
  let a = (typeof seed === 'number' ? seed : hash(seed)) >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;

/* ------------------------------------------------------------------ colors */

const HEX = /^#[0-9a-f]{6}$/i;
export function validHex(c, fallback = '#999999') {
  return typeof c === 'string' && HEX.test(c) ? c.toLowerCase() : fallback;
}

function hexToRgb(h) {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgbToHex(r, g, b) {
  const c = (v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`;
}
function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (mx + mn) / 2;
  if (mx !== mn) {
    const d = mx - mn;
    s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    if (mx === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (mx === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h /= 6;
  }
  return [h, s, l];
}
function hslToRgb(h, s, l) {
  if (s === 0) return [l * 255, l * 255, l * 255];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const t = (x) => {
    if (x < 0) x += 1;
    if (x > 1) x -= 1;
    if (x < 1 / 6) return p + (q - p) * 6 * x;
    if (x < 1 / 2) return q;
    if (x < 2 / 3) return p + (q - p) * (2 / 3 - x) * 6;
    return p;
  };
  return [t(h + 1 / 3) * 255, t(h) * 255, t(h - 1 / 3) * 255];
}
export function hsl(hex) { return rgbToHsl(...hexToRgb(hex)); }
export function fromHsl(h, s, l) { return rgbToHex(...hslToRgb(((h % 1) + 1) % 1, clamp(s, 0, 1), clamp(l, 0, 1))); }

/** Raise lightness toward white by k (0..1). */
export function lighten(hex, k) {
  const [h, s, l] = hsl(hex);
  return fromHsl(h, s, l + (1 - l) * k);
}
/** Lower lightness toward black by k (0..1). */
export function darken(hex, k) {
  const [h, s, l] = hsl(hex);
  return fromHsl(h, s, l * (1 - k));
}
export function saturate(hex, k) {
  const [h, s, l] = hsl(hex);
  return fromHsl(h, k >= 0 ? s + (1 - s) * k : s * (1 + k), l);
}
export function desaturate(hex, k) { return saturate(hex, -k); }
export function mix(a, b, t) {
  const A = hexToRgb(a), B = hexToRgb(b);
  return rgbToHex(lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t));
}
export function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** Outline color derived from a fill: darker, a bit more saturated, never pure black. */
export function lineOf(hex) {
  const [h, s, l] = hsl(hex);
  return fromHsl(h, Math.min(1, s * 1.1 + 0.05), Math.max(0.08, l * 0.5 - 0.04));
}

/* ------------------------------------------------------------------ geometry (path builders) */

/** Bounding box tracker (module level; builds are synchronous). */
export const BB = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity, on: true };
export function bbReset() { BB.x0 = BB.y0 = Infinity; BB.x1 = BB.y1 = -Infinity; BB.on = true; }
export function bbAdd(x, y) {
  if (!BB.on) return;
  if (x < BB.x0) BB.x0 = x;
  if (x > BB.x1) BB.x1 = x;
  if (y < BB.y0) BB.y0 = y;
  if (y > BB.y1) BB.y1 = y;
}
/** Run fn without tracking bbox (decorations that may stick out). */
export function noBB(fn) {
  const o = BB.on; BB.on = false;
  try { return fn(); } finally { BB.on = o; }
}

/** Closed Catmull-Rom spline through points → cubic Bézier path. */
export function smooth(pts, tension = 1) {
  const n = pts.length;
  if (n < 3) return '';
  for (const p of pts) bbAdd(p[0], p[1]);
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  const k = tension / 6;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    d += `C${f(p1[0] + (p2[0] - p0[0]) * k)} ${f(p1[1] + (p2[1] - p0[1]) * k)} ${f(p2[0] - (p3[0] - p1[0]) * k)} ${f(p2[1] - (p3[1] - p1[1]) * k)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d + 'Z';
}

/** Open Catmull-Rom spline through points (for strokes). */
export function smoothOpen(pts, tension = 1) {
  const n = pts.length;
  if (n < 2) return '';
  for (const p of pts) bbAdd(p[0], p[1]);
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  const k = tension / 6;
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n - 1, i + 2)];
    d += `C${f(p1[0] + (p2[0] - p0[0]) * k)} ${f(p1[1] + (p2[1] - p0[1]) * k)} ${f(p2[0] - (p3[0] - p1[0]) * k)} ${f(p2[1] - (p3[1] - p1[1]) * k)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d;
}

/** Ellipse as path data. */
export function ell(cx, cy, rx, ry = rx) {
  bbAdd(cx - rx, cy - ry); bbAdd(cx + rx, cy + ry);
  return `M${f(cx - rx)} ${f(cy)}a${f(rx)} ${f(ry)} 0 1 0 ${f(2 * rx)} 0a${f(rx)} ${f(ry)} 0 1 0 ${f(-2 * rx)} 0Z`;
}

/** Points on a closed ellipse with optional radial modulation fn(angle)->multiplier. Angle 0 = right, CW (screen). */
export function ellPts(cx, cy, rx, ry, n = 12, mod = null, rot = 0) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rot;
    const m = mod ? mod(a) : 1;
    out.push([cx + Math.cos(a) * rx * m, cy + Math.sin(a) * ry * m]);
  }
  return out;
}

/** Sample a cubic Bézier into n+1 points. */
export function bez(p0, p1, p2, p3, n = 8) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    out.push([
      u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
      u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
    ]);
  }
  return out;
}
/** Sample a quadratic Bézier. */
export function qbez(p0, p1, p2, n = 8) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    out.push([u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]]);
  }
  return out;
}

/**
 * Tapered tube along a centerline → closed smooth outline.
 * w: [startWidth, endWidth] or function(t)->width. Round tip at the end; start cap optional.
 */
export function tube(pts, w, { capStart = true, capEnd = true } = {}) {
  const n = pts.length;
  const width = typeof w === 'function' ? w : (t) => lerp(w[0], w[1], t);
  const L = [], R = [];
  const dirAt = (i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    return [dx / len, dy / len];
  };
  for (let i = 0; i < n; i++) {
    const [dx, dy] = dirAt(i);
    const hw = width(i / (n - 1)) / 2;
    L.push([pts[i][0] - dy * hw, pts[i][1] + dx * hw]);
    R.push([pts[i][0] + dy * hw, pts[i][1] - dx * hw]);
  }
  const out = [...L];
  if (capEnd) {
    const [dx, dy] = dirAt(n - 1);
    const hw = width(1) / 2;
    const e = pts[n - 1];
    out.push([e[0] + dx * hw * 0.95 - dy * hw * 0.55, e[1] + dy * hw * 0.95 + dx * hw * 0.55]);
    out.push([e[0] + dx * hw * 0.95 + dy * hw * 0.55, e[1] + dy * hw * 0.95 - dx * hw * 0.55]);
  }
  for (let i = n - 1; i >= 0; i--) out.push(R[i]);
  if (capStart) {
    const [dx, dy] = dirAt(0);
    const hw = width(0) / 2;
    const s = pts[0];
    out.push([s[0] - dx * hw * 0.9, s[1] - dy * hw * 0.9]);
  }
  return smooth(out);
}

/** Rotate point around origin. */
export function rot(p, ang, o = [0, 0]) {
  const c = Math.cos(ang), s = Math.sin(ang);
  const x = p[0] - o[0], y = p[1] - o[1];
  return [o[0] + x * c - y * s, o[1] + x * s + y * c];
}

/** Star / spiky polygon (closed, sharp). */
export function spiky(cx, cy, r0, r1, n, rotA = -Math.PI / 2) {
  let d = '';
  for (let i = 0; i < n * 2; i++) {
    const a = rotA + (i / (n * 2)) * Math.PI * 2;
    const r = i % 2 ? r0 : r1;
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    bbAdd(x, y);
    d += `${i ? 'L' : 'M'}${f(x)} ${f(y)}`;
  }
  return d + 'Z';
}

/** Polyline path (open). */
export function poly(pts, close = false) {
  let d = '';
  pts.forEach((p, i) => { d += `${i ? 'L' : 'M'}${f(p[0])} ${f(p[1])}`; });
  return close ? d + 'Z' : d;
}
