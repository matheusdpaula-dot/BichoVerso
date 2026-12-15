/* BichoVerso service worker: offline app shell (runtime cache) + Web Push notifications.
 * Classic script (no imports) so it works on every browser that supports push, incl. iOS 16.4+ home-screen apps.
 * All URLs are resolved against self.registration.scope, so the app also works under a sub-path.
 * Bump VERSION to drop old caches after a release.
 */
'use strict';

const VERSION = 'bv-2026-12-15b';
const CACHE_PREFIX = 'bichoverso-runtime-';
const CACHE_NAME = CACHE_PREFIX + VERSION;
const CONFIG_CACHE = 'bichoverso-push-config'; // written by js/push/client.js: { apiBase, deviceId, vapidKey }
const CONFIG_KEY = '__bichoverso_push_config__';

function scopeUrl(rel) {
  return new URL(rel, self.registration.scope).href;
}

const PRECACHE = ['./', './index.html', './css/app.css', './js/main.js', './manifest.webmanifest', './icons/icon-192.png'];

// ---------------------------------------------------------------- lifecycle

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        // one by one, failures ignored: some files may not exist (yet)
        Promise.all(PRECACHE.map((p) => cache.add(new Request(scopeUrl(p), { cache: 'reload' })).catch(() => undefined))),
      )
      .catch(() => undefined)
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME).map((k) => caches.delete(k))))
      .catch(() => undefined)
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (data && data.type === 'SKIP_WAITING') self.skipWaiting();
});

// ---------------------------------------------------------------- fetch (offline)

function isApiRequest(url) {
  const scopePath = new URL(self.registration.scope).pathname;
  const rel = url.pathname.startsWith(scopePath) ? url.pathname.slice(scopePath.length) : url.pathname.replace(/^\//, '');
  return url.pathname.startsWith('/api/') || rel === 'api' || rel.startsWith('api/');
}

function isAppShellRequest(request, url) {
  if (request.mode === 'navigate') return true;
  const scopePath = new URL(self.registration.scope).pathname;
  return url.pathname === scopePath || url.pathname === scopePath + 'index.html';
}

function cacheable(response) {
  return response && response.ok && response.status === 200 && response.type === 'basic';
}

async function putInCache(request, response) {
  try {
    const cache = await caches.open(CACHE_NAME);
    await cache.put(request, response);
  } catch (e) {
    /* quota or opaque response: ignore */
  }
}

async function networkFirst(event) {
  const request = event.request;
  const indexUrl = scopeUrl('./index.html');
  try {
    const response = await fetch(request);
    if (cacheable(response)) {
      // SPA routes all render index.html: keep the latest copy under one key; other .html pages under their own URL
      const path = new URL(request.url).pathname;
      const isOtherPage = /\.html?$/i.test(path) && !/\/index\.html$/i.test(path);
      event.waitUntil(putInCache(isOtherPage ? request : indexUrl, response.clone()));
    }
    return response;
  } catch (err) {
    const cached =
      (await caches.match(request, { ignoreSearch: true })) ||
      (await caches.match(indexUrl)) ||
      (await caches.match(scopeUrl('./')));
    if (cached) return cached;
    return new Response(
      '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
        '<title>BichoVerso</title><body style="font-family:system-ui;text-align:center;padding:3em 1em">' +
        '<h1>🐾 Sem conexão</h1><p>Abra o BichoVerso uma vez com internet para jogar offline.</p></body>',
      { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } },
    );
  }
}

async function cacheFirst(event) {
  const request = event.request;
  const cached = await caches.match(request);
  const network = fetch(request)
    .then((response) => {
      if (cacheable(response)) return putInCache(request, response.clone()).then(() => response);
      return response;
    });
  if (cached) {
    // stale-while-revalidate: refresh in the background
    event.waitUntil(network.catch(() => undefined));
    return cached;
  }
  return network;
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  let url;
  try {
    url = new URL(request.url);
  } catch (e) {
    return;
  }
  if (url.origin !== self.location.origin) return; // cross-origin (photos, APIs): browser default
  if (isApiRequest(url)) return; // never cache the push API
  if (request.headers.has('range')) return;
  if (url.pathname.endsWith('/sw.js')) return;
  if (isAppShellRequest(request, url)) {
    event.respondWith(networkFirst(event));
  } else {
    event.respondWith(cacheFirst(event));
  }
});

// ---------------------------------------------------------------- push

const VIBRATE = {
  danger: [300, 120, 300, 120, 300],
  warn: [200, 100, 200],
  info: [120],
};

function parsePush(event) {
  if (!event.data) return {};
  try {
    const d = event.data.json();
    return d && typeof d === 'object' ? d : { body: String(d) };
  } catch (e) {
    try {
      return { body: event.data.text() };
    } catch (e2) {
      return {};
    }
  }
}

async function broadcast(message) {
  try {
    const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of list) {
      try {
        c.postMessage(message);
      } catch (e) {
        /* ignore */
      }
    }
  } catch (e) {
    /* ignore */
  }
}

self.addEventListener('push', (event) => {
  const data = parsePush(event);
  const severity = data.severity === 'danger' || data.severity === 'warn' ? data.severity : 'info';
  const title = typeof data.title === 'string' && data.title ? data.title : 'BichoVerso';
  // same tag style as the app's local notifications ('bichoverso-<type>'), so one replaces the other
  const rawTag = typeof data.tag === 'string' && data.tag ? data.tag : '';
  const tag = !rawTag ? 'bichoverso' : rawTag.startsWith('bichoverso') ? rawTag : 'bichoverso-' + rawTag;
  const options = {
    body: typeof data.body === 'string' && data.body ? data.body : 'Seu bicho precisa de você! 🐾',
    icon: scopeUrl('icons/icon-192.png'),
    badge: scopeUrl('icons/badge-72.png'),
    tag,
    renotify: severity === 'danger',
    vibrate: VIBRATE[severity],
    timestamp: Number.isFinite(data.at) ? data.at : Date.now(),
    lang: 'pt-BR',
    data: {
      url: scopeUrl(typeof data.url === 'string' && data.url ? data.url : './'),
      type: data.tag || null,
      severity,
      petId: data.petId || null,
      at: data.at || Date.now(),
    },
  };
  // A notification MUST be shown for every push (iOS revokes the subscription otherwise).
  // Open app windows are also told about it (even if showing failed, e.g. permission revoked).
  event.waitUntil(
    self.registration
      .showNotification(title, options)
      .catch(() => self.registration.showNotification(title, { body: options.body, icon: options.icon, tag, data: options.data }))
      .catch(() => undefined)
      .then(() => broadcast({ type: 'bichoverso:push', payload: data })),
  );
});

self.addEventListener('notificationclick', (event) => {
  const notification = event.notification;
  notification.close();
  const data = notification.data || {};
  const target = data.url || scopeUrl('./');
  event.waitUntil(
    (async () => {
      const scope = self.registration.scope;
      let list = [];
      try {
        list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      } catch (e) {
        list = [];
      }
      for (const client of list) {
        if (client.url && client.url.startsWith(scope) && 'focus' in client) {
          try {
            const focused = await client.focus();
            (focused || client).postMessage({ type: 'bichoverso:notificationclick', payload: data });
            return;
          } catch (e) {
            /* fall through to openWindow */
          }
        }
      }
      if (self.clients.openWindow) {
        try {
          await self.clients.openWindow(target);
        } catch (e) {
          /* ignore */
        }
      }
    })(),
  );
});

// ---------------------------------------------------------------- subscription renewal

async function readConfig() {
  try {
    const cache = await caches.open(CONFIG_CACHE);
    const res = await cache.match(scopeUrl(CONFIG_KEY));
    return res ? await res.json() : null;
  } catch (e) {
    return null;
  }
}

function urlBase64ToUint8Array(base64) {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

async function postJson(url, body) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
    body: JSON.stringify(body),
  });
  return res.ok;
}

self.addEventListener('pushsubscriptionchange', (event) => {
  event.waitUntil(
    (async () => {
      const config = await readConfig();
      if (!config || !config.deviceId || !config.apiBase) return; // the app re-syncs on next open
      let sub = event.newSubscription || null;
      if (!sub) {
        let key = event.oldSubscription && event.oldSubscription.options && event.oldSubscription.options.applicationServerKey;
        if (!key) {
          try {
            const res = await fetch(config.apiBase + 'api/vapid-public-key');
            const json = await res.json();
            if (json && json.publicKey) key = urlBase64ToUint8Array(json.publicKey);
          } catch (e) {
            /* offline */
          }
        }
        if (!key && config.vapidKey) key = urlBase64ToUint8Array(config.vapidKey);
        if (!key) return;
        try {
          sub = await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
        } catch (e) {
          return;
        }
      }
      try {
        await postJson(config.apiBase + 'api/subscribe', {
          deviceId: config.deviceId,
          subscription: sub.toJSON ? sub.toJSON() : sub,
        });
      } catch (e) {
        /* the app re-sends the subscription on next sync */
      }
    })(),
  );
});
