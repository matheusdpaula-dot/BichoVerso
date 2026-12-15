// BichoVerso — push client: service worker registration, Web Push subscription, server sync, local notifications.
// Contract: CONTRACTS.md §6. Exported functions never throw; failures come back as { ok:false, error|message } in pt-BR.
//
// How the UI should use it:
//   - registerServiceWorker() once at startup (also gives offline play).
//   - enableNotifications({ serverUrl, deviceId }) ONLY from a click/tap handler (user gesture): it calls
//     Notification.requestPermission() as its very first await, which iOS/Safari require inside the gesture.
//   - syncWithServer({...}) on app open, after every action, every ~60 s while visible (foreground:true),
//     and once with foreground:false when the page is hidden (visibilitychange). Cheap no-op when push is off.
//   - notifyLocal({title, body, tag}) for in-app events (e.g. while the app is open in the background).
//   - serverUrl: '' = the same server that serves the app; otherwise e.g. 'https://meu-bicho.onrender.com'.

const STATE_KEY = 'bichoverso:push';
const CONFIG_CACHE = 'bichoverso-push-config'; // read by sw.js on pushsubscriptionchange
const CONFIG_KEY = '__bichoverso_push_config__';
const SYNC_TIMEOUT_MS = 8000;
const REQUEST_TIMEOUT_MS = 10000;
const HEAL_INTERVAL_MS = 10 * 60e3;

const MSG = {
  ios: 'No iPhone, primeiro toque em Compartilhar → Adicionar à Tela de Início e abra o BichoVerso pelo ícone.',
  iosOld:
    'Para receber notificações no iPhone/iPad é preciso o iOS 16.4 ou mais novo. Atualize em Ajustes → Geral → Atualização de Software.',
  insecure:
    'As notificações só funcionam em conexão segura (endereço começando com https:// ou localhost). Abra o BichoVerso pelo endereço https do servidor.',
  embedded:
    'Nesta janela incorporada o navegador não permite notificações. Abra o BichoVerso direto no navegador, pelo endereço do servidor.',
  artifact:
    'Esta é a versão de teste aberta dentro do Claude: o relógio do bicho continua correndo com o jogo fechado, mas avisos no celular só funcionam na versão instalada pelo seu servidor (veja docs/DEPLOY.md).',
  file:
    'Esta versão do BichoVerso funciona sem servidor: o relógio do bicho continua correndo com o jogo fechado, mas os avisos no celular só funcionam na versão com o servidor de notificações (veja o guia de publicação).',
  noSw: 'Este navegador não permite service workers (talvez esteja em modo anônimo), então não dá para avisar com o app fechado.',
  noPush:
    'Este navegador não recebe notificações push. Tente o Chrome, Edge, Firefox ou Safari atualizados (no iPhone, pelo ícone na Tela de Início).',
  noNotification: 'Este navegador não suporta notificações.',
  denied:
    'As notificações estão bloqueadas para o BichoVerso. Libere nas configurações do navegador (no iPhone: Ajustes → Notificações → BichoVerso) e tente de novo.',
  dismissed: 'Você não permitiu as notificações. Toque em ativar de novo e escolha “Permitir”.',
  pushOn: 'Pronto! 🔔 Você vai receber avisos do seu bicho mesmo com o app fechado.',
  notEnabled: 'As notificações push não estão ativadas neste aparelho.',
};

// ---------------------------------------------------------------- small helpers

function appRoot() {
  try {
    const u = new URL('../../', import.meta.url);
    if (u.protocol === 'http:' || u.protocol === 'https:') return u;
  } catch (e) {
    /* non-hierarchical module URL (blob:, data:) */
  }
  try {
    return new URL('./', window.location.href);
  } catch (e) {
    return null;
  }
}

function assetUrl(rel) {
  const root = appRoot();
  try {
    return root ? new URL(rel, root).href : rel;
  } catch (e) {
    return rel;
  }
}

function storage() {
  try {
    return window.localStorage || null;
  } catch (e) {
    return null;
  }
}

function readState() {
  try {
    const raw = storage()?.getItem(STATE_KEY);
    const st = raw ? JSON.parse(raw) : null;
    return st && typeof st === 'object' ? st : null;
  } catch (e) {
    return null;
  }
}

function writeState(st) {
  try {
    const ls = storage();
    if (!ls) return;
    if (st) ls.setItem(STATE_KEY, JSON.stringify(st));
    else ls.removeItem(STATE_KEY);
  } catch (e) {
    /* storage full / blocked */
  }
}

async function writeSwConfig(cfg) {
  try {
    if (typeof caches === 'undefined') return;
    const root = appRoot();
    if (!root) return;
    const cache = await caches.open(CONFIG_CACHE);
    const key = new URL(CONFIG_KEY, root).href;
    if (cfg) {
      await cache.put(key, new Response(JSON.stringify(cfg), { headers: { 'Content-Type': 'application/json' } }));
    } else {
      await cache.delete(key);
    }
  } catch (e) {
    /* optional */
  }
}

function timeZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || null;
  } catch (e) {
    return null;
  }
}

function errText(err) {
  if (!err) return 'erro desconhecido';
  return err.message || err.name || String(err);
}

/** '' -> app root on this origin; 'meu.onrender.com' -> 'https://meu.onrender.com/'. Always ends with '/'. */
function apiBase(serverUrl) {
  let s = typeof serverUrl === 'string' ? serverUrl.trim() : '';
  if (!s) {
    const root = appRoot();
    return root ? root.href : '/';
  }
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) {
    const local = /^(localhost|127\.|\[::1\]|0\.0\.0\.0|192\.168\.|10\.)/i.test(s);
    s = (local ? 'http://' : 'https://') + s;
  }
  return s.replace(/\/+$/, '') + '/';
}

function networkError(err, url) {
  if (err && err.name === 'AbortError') return 'O servidor demorou demais para responder (talvez esteja “acordando”; tente de novo em 1 minuto).';
  try {
    if (window.location.protocol === 'https:' && new URL(url).protocol === 'http:') {
      return 'O endereço do servidor precisa começar com https://.';
    }
  } catch (e) {
    /* ignore */
  }
  return 'Não consegui conectar ao servidor de notificações. Confira o endereço do servidor e a internet.';
}

/** fetch JSON with timeout. Never throws: { ok, status, data, error }. Body sent as text/plain (no CORS preflight). */
async function request(url, { method = 'GET', body, timeoutMs = REQUEST_TIMEOUT_MS, keepalive = false } = {}) {
  let ctrl = null;
  let timer = null;
  try {
    ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    if (ctrl) timer = setTimeout(() => ctrl.abort(), timeoutMs);
    const init = { method, cache: 'no-store', credentials: 'omit', mode: 'cors' };
    if (ctrl) init.signal = ctrl.signal;
    if (body !== undefined) {
      init.body = JSON.stringify(body);
      init.headers = { 'Content-Type': 'text/plain;charset=UTF-8' };
      if (keepalive && init.body.length < 60000) init.keepalive = true;
    }
    const res = await fetch(url, init);
    let data = null;
    try {
      data = await res.json();
    } catch (e) {
      data = null;
    }
    return { ok: res.ok && !(data && data.ok === false), status: res.status, data };
  } catch (err) {
    return { ok: false, status: 0, data: null, error: networkError(err, url) };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** ' (text)' without a trailing period inside, or '' */
function paren(text) {
  const t = typeof text === 'string' ? text.trim().replace(/[.\s]+$/, '') : '';
  return t ? ` (${t})` : '';
}

function responseError(res) {
  return (res.data && typeof res.data.error === 'string' && res.data.error) || res.error || `O servidor respondeu com erro ${res.status}.`;
}

function urlBase64ToUint8Array(base64) {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function sameKey(sub, keyBytes) {
  try {
    const k = sub && sub.options && sub.options.applicationServerKey;
    if (!k) return true; // unknown: assume same (stored vapidKey is checked separately)
    const a = new Uint8Array(k);
    if (a.length !== keyBytes.length) return false;
    for (let i = 0; i < a.length; i++) if (a[i] !== keyBytes[i]) return false;
    return true;
  } catch (e) {
    return true;
  }
}

function swAvailable() {
  try {
    return typeof navigator !== 'undefined' && 'serviceWorker' in navigator && !!navigator.serviceWorker;
  } catch (e) {
    return false; // sandboxed frames may throw SecurityError
  }
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

// ---------------------------------------------------------------- service worker

let regPromise = null;

/** Registers public/sw.js (scope = app root). Returns the registration or null. Never throws. */
export async function registerServiceWorker() {
  try {
    if (!swAvailable() || (typeof window !== 'undefined' && window.isSecureContext === false)) return null;
    if (typeof window !== 'undefined' && (window.__BICHOVERSO_ARTIFACT__ === true || window.__BICHOVERSO_FILE__ === true)) return null; // artifact / single-file builds: no SW
    if (!regPromise) {
      const root = appRoot();
      if (!root) return null;
      regPromise = navigator.serviceWorker
        .register(new URL('sw.js', root).href, { scope: root.href, updateViaCache: 'none' })
        .catch((err) => {
          regPromise = null;
          try {
            console.warn('[push] não foi possível registrar o service worker:', err);
          } catch (e) {
            /* ignore */
          }
          return null;
        });
    }
    return await regPromise;
  } catch (e) {
    regPromise = null;
    return null;
  }
}

/** Registration with an active worker (needed by pushManager.subscribe / showNotification). */
async function activeRegistration(timeoutMs = 10000) {
  const reg = await registerServiceWorker();
  if (!reg) return null;
  if (reg.active) return reg;
  try {
    const ready = await Promise.race([navigator.serviceWorker.ready, sleep(timeoutMs).then(() => null)]);
    return ready || reg;
  } catch (e) {
    return reg;
  }
}

/** Existing registration without registering again (null when none). */
async function existingRegistration() {
  try {
    if (!swAvailable()) return null;
    if (regPromise) {
      const r = await regPromise;
      if (r) return r;
    }
    const root = appRoot();
    return (await navigator.serviceWorker.getRegistration(root ? root.href : undefined)) || null;
  } catch (e) {
    return null;
  }
}

// ---------------------------------------------------------------- capability

export function notificationPermission() {
  try {
    return typeof Notification !== 'undefined' && Notification.permission ? Notification.permission : 'unsupported';
  } catch (e) {
    return 'unsupported';
  }
}

/** { sw, push, notification, standalone, ios, canPush, reason, secure, embedded, permission } — reason in pt-BR ('' when ok). */
export function pushSupport() {
  const out = {
    sw: false,
    push: false,
    notification: false,
    standalone: false,
    ios: false,
    canPush: false,
    reason: '',
    secure: false,
    embedded: false,
    permission: 'unsupported',
  };
  try {
    const nav = typeof navigator !== 'undefined' ? navigator : {};
    const ua = String(nav.userAgent || '');
    out.ios =
      /iPhone|iPad|iPod/i.test(ua) || ((/Macintosh/i.test(ua) || nav.platform === 'MacIntel') && (nav.maxTouchPoints || 0) > 1);
    try {
      const mm = (q) => typeof window.matchMedia === 'function' && window.matchMedia(q).matches;
      out.standalone =
        mm('(display-mode: standalone)') || mm('(display-mode: fullscreen)') || mm('(display-mode: minimal-ui)') || nav.standalone === true;
    } catch (e) {
      out.standalone = nav.standalone === true;
    }
    out.secure = typeof window !== 'undefined' && window.isSecureContext === true;
    try {
      out.embedded = window.self !== window.top;
    } catch (e) {
      out.embedded = true;
    }
    out.sw = swAvailable();
    try {
      out.push = typeof window !== 'undefined' && 'PushManager' in window;
    } catch (e) {
      out.push = false;
    }
    try {
      out.notification = typeof window !== 'undefined' && 'Notification' in window;
    } catch (e) {
      out.notification = false;
    }
    out.permission = notificationPermission();

    try {
      out.file = typeof window !== 'undefined' && window.__BICHOVERSO_FILE__ === true;
      out.artifact = out.file || (typeof window !== 'undefined' && window.__BICHOVERSO_ARTIFACT__ === true);
    } catch (e) {
      out.artifact = false;
    }

    if (out.artifact) out.reason = out.file ? MSG.file : MSG.artifact;
    else if (!out.secure) out.reason = MSG.insecure;
    else if (out.ios && !out.standalone) out.reason = MSG.ios;
    else if (out.embedded && (!out.sw || !out.notification)) out.reason = MSG.embedded;
    else if (out.ios && !out.push) out.reason = MSG.iosOld;
    else if (!out.sw) out.reason = MSG.noSw;
    else if (!out.push) out.reason = MSG.noPush;
    else if (!out.notification) out.reason = MSG.noNotification;
    else if (out.permission === 'denied') out.reason = MSG.denied;
    out.canPush = !out.reason;
  } catch (e) {
    out.canPush = false;
    out.reason = out.reason || MSG.noPush;
  }
  return out;
}

// ---------------------------------------------------------------- subscribe / unsubscribe

function requestPermission() {
  return new Promise((resolve) => {
    try {
      let settled = false;
      const done = (r) => {
        if (!settled) {
          settled = true;
          resolve(r || notificationPermission());
        }
      };
      const p = Notification.requestPermission(done); // callback form for old Safari
      if (p && typeof p.then === 'function') p.then(done, () => done(notificationPermission()));
    } catch (e) {
      resolve(notificationPermission());
    }
  });
}

async function subscribePush(reg, vapidKey, { forceNew = false } = {}) {
  const keyBytes = urlBase64ToUint8Array(vapidKey);
  let sub = await reg.pushManager.getSubscription();
  if (sub && (forceNew || !sameKey(sub, keyBytes))) {
    try {
      await sub.unsubscribe();
    } catch (e) {
      /* ignore */
    }
    sub = null;
  }
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes });
  return sub;
}

function subJson(sub) {
  try {
    return typeof sub.toJSON === 'function' ? sub.toJSON() : JSON.parse(JSON.stringify(sub));
  } catch (e) {
    return null;
  }
}

async function remember(deviceId, base, vapidKey, sub) {
  writeState({ deviceId, apiBase: base, vapidKey, endpoint: sub && sub.endpoint, at: Date.now() });
  await writeSwConfig({ deviceId, apiBase: base, vapidKey });
}

/**
 * Ask permission, subscribe to Web Push and register this device on the server.
 * MUST be called directly from a user gesture (click/tap handler) — required by iOS/Safari.
 * Returns { ok, mode: 'push' | 'local' | 'none', message } (message in pt-BR, show it to the player).
 *   push  = notifications even with the app closed;
 *   local = permission granted but no server push (only while the app is open) — message explains why;
 *   none  = not possible / not allowed.
 */
export async function enableNotifications({ serverUrl = '', deviceId } = {}) {
  try {
    const support = pushSupport();
    if (support.artifact) return { ok: false, mode: 'none', message: support.file ? MSG.file : MSG.artifact };
    if (!support.secure) return { ok: false, mode: 'none', message: MSG.insecure };
    if (support.ios && !support.standalone) return { ok: false, mode: 'none', message: MSG.ios };
    if (support.embedded && !support.sw) return { ok: false, mode: 'none', message: MSG.embedded };
    if (!support.notification) return { ok: false, mode: 'none', message: support.reason || MSG.noNotification };

    // The permission prompt must be the FIRST await (keeps the user activation alive on Safari).
    const perm = notificationPermission() === 'granted' ? 'granted' : await requestPermission();
    if (perm !== 'granted') {
      return { ok: false, mode: 'none', message: perm === 'denied' ? MSG.denied : MSG.dismissed };
    }

    const localOnly = (why) => ({
      ok: true,
      mode: 'local',
      message: `Notificações ativadas só com o BichoVerso aberto: ${why}`,
    });
    if (!support.sw) return localOnly(MSG.noSw);
    if (!support.push) return localOnly(support.ios ? MSG.iosOld : MSG.noPush);
    if (typeof deviceId !== 'string' || !deviceId) return localOnly('identificador do aparelho ausente.');

    const reg = await activeRegistration();
    if (!reg || !reg.pushManager) return localOnly('o service worker não pôde ser registrado.');

    const base = apiBase(serverUrl);
    const keyRes = await request(base + 'api/vapid-public-key');
    const vapidKey = keyRes.ok && keyRes.data && typeof keyRes.data.publicKey === 'string' ? keyRes.data.publicKey : null;
    if (!vapidKey) {
      return {
        ok: true,
        mode: 'local',
        message:
          'Não consegui falar com o servidor de notificações' +
          paren(keyRes.error || (keyRes.status ? `erro ${keyRes.status}` : '')) +
          '. Por enquanto os avisos só aparecem com o BichoVerso aberto. Confira o endereço do servidor nos Ajustes e tente de novo.',
      };
    }

    const prev = readState();
    let sub;
    try {
      sub = await subscribePush(reg, vapidKey, { forceNew: !!(prev && prev.vapidKey && prev.vapidKey !== vapidKey) });
    } catch (err) {
      return localOnly(`o navegador não conseguiu criar a inscrição de push${paren(errText(err))}.`);
    }

    let res = await request(base + 'api/subscribe', { method: 'POST', body: { deviceId, subscription: subJson(sub) } });
    if (!res.ok && res.data && res.data.resubscribe) {
      try {
        sub = await subscribePush(reg, vapidKey, { forceNew: true });
        res = await request(base + 'api/subscribe', { method: 'POST', body: { deviceId, subscription: subJson(sub) } });
      } catch (err) {
        /* fall through */
      }
    }
    if (!res.ok) return localOnly(`o servidor não aceitou a inscrição${paren(responseError(res))}.`);

    await remember(deviceId, base, vapidKey, sub);
    return { ok: true, mode: 'push', message: MSG.pushOn };
  } catch (err) {
    return { ok: false, mode: 'none', message: `Não foi possível ativar as notificações: ${errText(err)}` };
  }
}

/** Stop push for this device (server + browser). Returns { ok, message }. Never throws. */
export async function disableNotifications({ serverUrl = '', deviceId } = {}) {
  try {
    const prev = readState();
    writeState(null);
    await writeSwConfig(null);
    const id = deviceId || (prev && prev.deviceId);
    let serverOk = false;
    if (id) {
      const base = apiBase(serverUrl);
      const res = await request(base + 'api/unsubscribe', { method: 'POST', body: { deviceId: id } });
      serverOk = res.ok;
      if (prev && prev.apiBase && prev.apiBase !== base) {
        await request(prev.apiBase + 'api/unsubscribe', { method: 'POST', body: { deviceId: id } });
      }
    }
    try {
      const reg = await existingRegistration();
      const sub = reg && reg.pushManager ? await reg.pushManager.getSubscription() : null;
      if (sub) await sub.unsubscribe();
    } catch (e) {
      /* ignore */
    }
    return { ok: true, server: serverOk, message: 'Notificações desativadas.' };
  } catch (err) {
    return { ok: false, message: `Não foi possível desativar tudo: ${errText(err)}` };
  }
}

let lastHealAt = 0;

/** Re-create the subscription silently (permission already granted) when the server lost it or keys changed. */
async function heal(reg, base, deviceId, serverKey, { forceNew = false } = {}) {
  if (!reg || !reg.pushManager || notificationPermission() !== 'granted') return false;
  if (Date.now() - lastHealAt < HEAL_INTERVAL_MS) return false;
  lastHealAt = Date.now();
  try {
    let key = serverKey;
    if (!key) {
      const r = await request(base + 'api/vapid-public-key');
      key = r.ok && r.data ? r.data.publicKey : null;
    }
    if (!key) return false;
    const sub = await subscribePush(reg, key, { forceNew });
    const res = await request(base + 'api/subscribe', { method: 'POST', body: { deviceId, subscription: subJson(sub) } });
    if (!res.ok) return false;
    await remember(deviceId, base, key, sub);
    return true;
  } catch (e) {
    return false;
  }
}

/**
 * Send the current game state so the server can schedule pushes. Only does something when push was enabled
 * on this device (otherwise { ok:false, skipped:true }). foreground:true while the app is visible (the server
 * then holds pushes back for 90 s); send foreground:false when the page is hidden.
 * Returns { ok, scheduled?, next?, error? }.
 */
export async function syncWithServer({ serverUrl = '', deviceId, pet, species, settings, foreground } = {}) {
  try {
    const st = readState();
    if (!st || !deviceId || st.deviceId !== deviceId) return { ok: false, skipped: true, error: MSG.notEnabled };
    const base = apiBase(serverUrl);
    const reg = await existingRegistration();
    let subscription = null;
    try {
      const sub = reg && reg.pushManager ? await reg.pushManager.getSubscription() : null;
      if (sub) subscription = subJson(sub);
    } catch (e) {
      /* ignore */
    }
    const body = {
      deviceId,
      pet: pet || null,
      species: species || null,
      settings: settings || {},
      foreground: !!foreground,
      tz: timeZone(),
      sentAt: Date.now(),
      subscription,
    };
    const res = await request(base + 'api/sync', { method: 'POST', body, timeoutMs: SYNC_TIMEOUT_MS, keepalive: !foreground });
    if (!res.ok) return { ok: false, error: responseError(res) };
    const data = res.data || {};

    const keyChanged = !!(data.vapidPublicKey && st.vapidKey && data.vapidPublicKey !== st.vapidKey);
    if (data.resubscribe || keyChanged || !subscription) {
      // dead endpoint / server lost us / VAPID keys changed: try to fix it without bothering the player
      await heal(reg, base, deviceId, data.vapidPublicKey, { forceNew: keyChanged || (!!data.resubscribe && !!subscription) });
    } else if (st.apiBase !== base) {
      await remember(deviceId, base, st.vapidKey, subscription);
    }
    return { ok: true, scheduled: data.scheduled || 0, next: data.next || null, subscribed: data.subscribed !== false };
  } catch (err) {
    return { ok: false, error: `Falha ao sincronizar: ${errText(err)}` };
  }
}

/** Ask the server for an immediate "🔔 Teste do BichoVerso" push. Returns { ok, error? }. */
export async function sendTestPush({ serverUrl = '', deviceId } = {}) {
  try {
    if (!deviceId) return { ok: false, error: MSG.notEnabled };
    const base = apiBase(serverUrl);
    let res = await request(base + 'api/test', { method: 'POST', body: { deviceId } });
    if (!res.ok && res.data && res.data.resubscribe && readState()) {
      lastHealAt = 0;
      const healed = await heal(await activeRegistration(), base, deviceId, null, { forceNew: res.status === 410 || res.status === 502 });
      if (healed) res = await request(base + 'api/test', { method: 'POST', body: { deviceId } });
    }
    return res.ok ? { ok: true } : { ok: false, error: responseError(res) };
  } catch (err) {
    return { ok: false, error: `Falha ao enviar o teste: ${errText(err)}` };
  }
}

/** Show a notification right now (app open). Returns true when shown. Never throws. */
export async function notifyLocal({ title, body, tag } = {}) {
  try {
    if (notificationPermission() !== 'granted') return false;
    const t = typeof title === 'string' && title ? title : 'BichoVerso';
    const opts = {
      body: typeof body === 'string' ? body : '',
      tag: typeof tag === 'string' && tag ? (tag.startsWith('bichoverso') ? tag : `bichoverso-${tag}`) : 'bichoverso',
      icon: assetUrl('icons/icon-192.png'),
      badge: assetUrl('icons/badge-72.png'),
      lang: 'pt-BR',
      data: { url: assetUrl('./') },
    };
    let reg = await existingRegistration();
    if (reg && !reg.active && swAvailable()) {
      try {
        reg = (await Promise.race([navigator.serviceWorker.ready, sleep(2000).then(() => null)])) || reg;
      } catch (e) {
        /* ignore */
      }
    }
    if (reg && reg.active && typeof reg.showNotification === 'function') {
      try {
        await reg.showNotification(t, opts);
        return true;
      } catch (e) {
        /* fall back */
      }
    }
    try {
      const n = new Notification(t, { body: opts.body, tag: opts.tag, icon: opts.icon, lang: 'pt-BR' });
      n.onclick = () => {
        try {
          window.focus();
          n.close();
        } catch (e) {
          /* ignore */
        }
      };
      return true;
    } catch (e) {
      return false; // e.g. Android Chrome only allows SW notifications
    }
  } catch (e) {
    return false;
  }
}
