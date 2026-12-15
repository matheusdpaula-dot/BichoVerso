// Tiny DOM helpers. Untrusted strings always go through textContent / attributes, never innerHTML.

/**
 * Create an element. attrs: class, text, html (TRUSTED markup only, e.g. our own SVG), style (object),
 * dataset (object), on* (listeners), booleans (true => empty attribute), others => setAttribute.
 */
export function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = String(v);
      else if (k === 'html') el.innerHTML = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k === 'dataset') Object.assign(el.dataset, v);
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (v === true) el.setAttribute(k, '');
      else el.setAttribute(k, String(v));
    }
  }
  append(el, children);
  return el;
}

function append(el, children) {
  for (const c of children) {
    if (c == null || c === false) continue;
    if (Array.isArray(c)) append(el, c);
    else el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

let uidCounter = 0;
export function uid(prefix = 'bv') {
  uidCounter += 1;
  return `${prefix}-${uidCounter}`;
}

export function prefersReducedMotion() {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

/** Escape a string for safe interpolation into HTML (only used where markup must be built as a string). */
export function escapeHTML(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

export function debounce(fn, ms) {
  let t = 0;
  const d = (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
  d.cancel = () => clearTimeout(t);
  return d;
}

export function randomSeed() {
  try {
    const a = new Uint32Array(1);
    crypto.getRandomValues(a);
    return a[0] >>> 0;
  } catch {
    return Math.floor(Math.random() * 0xffffffff) >>> 0;
  }
}

/** Run fn and return its value, or `fallback` if it throws. */
export function safe(fn, fallback) {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

/** Resolve a promise or give up after `ms` (resolves to `fallback`). */
export function withTimeout(promise, ms, fallback) {
  return new Promise((resolve) => {
    const t = setTimeout(() => resolve(fallback), ms);
    Promise.resolve(promise).then(
      (v) => { clearTimeout(t); resolve(v); },
      () => { clearTimeout(t); resolve(fallback); },
    );
  });
}

// Control chars, zero-width/bidi marks, line/paragraph separators, BOM and angle brackets.
const INVISIBLE_RE = new RegExp('[' + [
  [0x00, 0x1f], [0x7f, 0x9f], [0x200b, 0x200f], [0x2028, 0x202e], [0x2060, 0x206f], [0xfeff, 0xfeff],
].map(([a, b]) => `\\u${a.toString(16).padStart(4, '0')}-\\u${b.toString(16).padStart(4, '0')}`).join('') + '<>]', 'g');

/** Strip control/invisible chars, collapse spaces, limit to `max` user-perceived characters. */
export function sanitizeName(raw, max = 16) {
  let s = String(raw ?? '')
    .normalize('NFC')
    .replace(INVISIBLE_RE, '')
    .replace(/\s+/g, ' ')
    .trimStart();
  const chars = Array.from(s);
  if (chars.length > max) s = chars.slice(0, max).join('');
  return s;
}
