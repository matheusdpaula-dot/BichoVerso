// In-page bottom sheets / dialogs and toasts. Accessible: focus trap, Esc closes, aria-modal, focus restore.
// No window.alert/confirm/prompt anywhere (blocked in some hosts).
import { h, uid } from './dom.js';
import { icon } from './icons.js';

const stack = [];
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function overlayRoot() {
  let el = document.getElementById('overlays');
  if (!el) {
    el = h('div', { id: 'overlays' });
    document.body.append(el);
  }
  return el;
}

function setAppInert(on) {
  const app = document.getElementById('app');
  if (!app) return;
  if (on) app.setAttribute('inert', '');
  else app.removeAttribute('inert');
  // older layers become inert too, only the top one is interactive
  stack.forEach((s, i) => {
    if (i === stack.length - 1) s.layer.removeAttribute('inert');
    else s.layer.setAttribute('inert', '');
  });
}

/**
 * Open a bottom sheet.
 * @param {object} o
 * @param {string} o.title
 * @param {Node|Node[]} o.content
 * @param {Node[]} [o.actions]  footer buttons
 * @param {'auto'|'full'|'dialog'} [o.size]
 * @param {boolean} [o.dismissible=true]
 * @param {Function} [o.onClose]
 * @param {string} [o.className]
 * @param {Node} [o.headerExtra]  node placed before the title (e.g. icon)
 */
export function openSheet(o) {
  const prevFocus = document.activeElement;
  dismissToasts(); // stale toasts would cover the sheet header
  const titleId = uid('sheet-title');
  const dismissible = o.dismissible !== false;
  const size = o.size || 'auto';
  const closeBtn = dismissible
    ? h('button', { class: 'icon-btn sheet-close', type: 'button', 'aria-label': 'Fechar' }, icon('close'))
    : null;
  const body = h('div', { class: 'sheet-body' }, o.content);
  const footer = o.actions && o.actions.length ? h('div', { class: 'sheet-footer' }, o.actions) : null;
  const panel = h(
    'section',
    {
      class: `sheet sheet-${size} ${o.className || ''}`.trim(),
      role: size === 'dialog' ? 'alertdialog' : 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': titleId,
      tabindex: '-1',
    },
    size !== 'dialog' ? h('div', { class: 'sheet-grabber', 'aria-hidden': 'true' }) : null,
    h('header', { class: 'sheet-header' }, o.headerExtra || null, h('h2', { id: titleId, class: 'sheet-title', text: o.title || '' }), closeBtn),
    body,
    footer,
  );
  const backdrop = h('div', { class: 'sheet-backdrop', 'aria-hidden': 'true' });
  const layer = h('div', { class: `sheet-layer layer-${size}` }, backdrop, panel);
  overlayRoot().append(layer);

  let closed = false;
  const entry = { layer, close };

  function onKey(e) {
    if (stack[stack.length - 1] !== entry) return;
    if (e.key === 'Escape' && dismissible) {
      e.preventDefault();
      e.stopPropagation();
      close();
    } else if (e.key === 'Tab') {
      const items = [...panel.querySelectorAll(FOCUSABLE)].filter((n) => n.offsetParent !== null || n === document.activeElement);
      if (!items.length) {
        e.preventDefault();
        panel.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === panel)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  }

  function close(reason) {
    if (closed) return;
    closed = true;
    document.removeEventListener('keydown', onKey, true);
    const i = stack.indexOf(entry);
    if (i >= 0) stack.splice(i, 1);
    layer.classList.remove('open');
    layer.classList.add('closing');
    const done = () => layer.remove();
    setTimeout(done, 260);
    setAppInert(stack.length > 0);
    if (stack.length) {
      const top = stack[stack.length - 1].layer.querySelector('.sheet');
      top?.focus?.({ preventScroll: true });
    }
    if (prevFocus && document.contains(prevFocus) && typeof prevFocus.focus === 'function') {
      try { prevFocus.focus({ preventScroll: true }); } catch { /* ignore */ }
    }
    try { o.onClose?.(reason); } catch (err) { console.warn(err); }
  }

  if (dismissible) {
    backdrop.addEventListener('click', () => close('backdrop'));
    closeBtn.addEventListener('click', () => close('button'));
  }
  document.addEventListener('keydown', onKey, true);
  stack.push(entry);
  setAppInert(true);

  requestAnimationFrame(() => {
    layer.classList.add('open');
    const auto = panel.querySelector('[autofocus]');
    const target = auto || panel;
    try { target.focus({ preventScroll: true }); } catch { /* ignore */ }
  });

  return { close, panel, body, layer, get closed() { return closed; } };
}

export function closeAllSheets() {
  [...stack].reverse().forEach((s) => s.close('all'));
}

export function hasOpenSheet() {
  return stack.length > 0;
}

/** In-page confirm dialog. Resolves true/false. */
export function confirmDialog({ title, message, confirmText = 'Confirmar', cancelText = 'Cancelar', danger = false }) {
  return new Promise((resolve) => {
    let result = false;
    const cancel = h('button', { class: 'btn btn-ghost', type: 'button', text: cancelText });
    const ok = h('button', { class: `btn ${danger ? 'btn-danger' : 'btn-primary'}`, type: 'button', text: confirmText, autofocus: true });
    const sheet = openSheet({
      title,
      size: 'dialog',
      content: h('p', { class: 'dialog-text', text: message }),
      actions: [cancel, ok],
      onClose: () => resolve(result),
    });
    cancel.addEventListener('click', () => sheet.close('cancel'));
    ok.addEventListener('click', () => {
      result = true;
      sheet.close('ok');
    });
  });
}

// ---------------------------------------------------------------- toasts
const TOAST_ICON = { info: 'info', good: 'check', warn: 'warn', danger: 'danger' };
const MAX_TOASTS = 2;

function toastRoot() {
  let el = document.getElementById('toasts');
  if (!el) {
    el = h('div', { id: 'toasts', class: 'toasts', role: 'status', 'aria-live': 'polite' });
    document.body.append(el);
  }
  return el;
}

function removeToast(el) {
  if (!el || el.classList.contains('out')) return;
  clearTimeout(el._t);
  el.classList.remove('in');
  el.classList.add('out');
  setTimeout(() => el.remove(), 260);
}

/** Remove every visible toast (e.g. when a sheet or the mini-game opens). */
export function dismissToasts() {
  const root = document.getElementById('toasts');
  if (root) [...root.children].forEach(removeToast);
}

/**
 * Show a toast.
 * @param {string} message
 * @param {{kind?:'info'|'good'|'warn'|'danger', title?:string, icon?:string, duration?:number, group?:string}} [opts]
 *   group: a newer toast of the same group replaces the older one (e.g. 'action').
 */
export function toast(message, opts = {}) {
  if (!message && !opts.title) return null;
  const root = toastRoot();
  const kind = opts.kind || 'info';
  if (opts.group) [...root.children].filter((c) => c.dataset.group === opts.group).forEach(removeToast);
  const el = h(
    'div',
    { class: `toast toast-${kind}${opts.full ? ' toast-full' : ''}`, dataset: opts.group ? { group: opts.group } : null },
    icon(opts.icon || TOAST_ICON[kind] || 'info', 'toast-ico'),
    h('div', { class: 'toast-text' },
      opts.title ? h('strong', { class: 'toast-title', text: opts.title }) : null,
      message ? h('span', { class: 'toast-msg', text: message }) : null),
  );
  root.append(el);
  const live = [...root.children].filter((c) => !c.classList.contains('out'));
  live.slice(0, Math.max(0, live.length - MAX_TOASTS)).forEach(removeToast);
  requestAnimationFrame(() => el.classList.add('in'));
  const ms = opts.duration || Math.min(opts.full ? 8000 : 4800, 2200 + (String(message || '').length + String(opts.title || '').length) * 22);
  el._t = setTimeout(() => removeToast(el), ms);
  el.addEventListener('click', () => removeToast(el));
  return el;
}
