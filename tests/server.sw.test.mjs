// BichoVerso service worker + push client checks — run with: node tests/server.sw.test.mjs (exit 1 on failure)
// 1) public/sw.js in a Node vm sandbox with stubbed self/clients/registration/caches/fetch:
//    install/activate, offline fetch strategies, push, notificationclick, pushsubscriptionchange.
// 2) Headless Chromium (Playwright) against our server: SW registration, PushManager presence,
//    js/push/client.js end to end (permission, subscribe with a stubbed PushManager, /api/subscribe, /api/sync,
//    /api/test, notifyLocal, disable), a CDP-delivered push shown by the real SW, and an offline reload.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SW_CODE = fs.readFileSync(path.join(ROOT, 'public', 'sw.js'), 'utf8');
const MOCK_SIM = path.join(ROOT, 'tests', 'mocks', 'server-sim.js');

let failed = 0;
let passed = 0;
async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    failed++;
    console.log(`  ✗ ${name}\n    ${String(err && err.stack ? err.stack : err).split('\n').join('\n    ')}`);
  }
}

// ------------------------------------------------------------------ vm sandbox
const SCOPE = 'https://example.test/app/';

function basic(res) {
  Object.defineProperty(res, 'type', { value: 'basic' });
  return res;
}

function createSwEnv() {
  const listeners = {};
  const shown = [];
  const opened = [];
  const posted = [];
  const fetchLog = [];
  const net = { online: true, files: new Map(), handlers: new Map() };
  const store = new Map();
  const urlOf = (r) => (typeof r === 'string' ? r : r.url);
  const strip = (u) => u.split('?')[0];

  async function fakeFetch(input, init) {
    const url = urlOf(input);
    fetchLog.push({ url, method: (init && init.method) || input.method || 'GET', body: init && init.body });
    if (!net.online) throw new TypeError('Failed to fetch');
    if (net.handlers.has(url)) return basic(net.handlers.get(url)(init));
    if (net.files.has(url)) return basic(new Response(net.files.get(url), { status: 200 }));
    return basic(new Response('not found', { status: 404 }));
  }

  function cacheObj(name) {
    if (!store.has(name)) store.set(name, new Map());
    const m = store.get(name);
    return {
      async add(req) {
        const res = await fakeFetch(req);
        if (!res.ok) throw new TypeError('Request failed');
        m.set(urlOf(req), res);
      },
      async put(req, res) {
        m.set(urlOf(req), res);
      },
      async match(req) {
        const r = m.get(urlOf(req));
        return r ? r.clone() : undefined;
      },
      async delete(req) {
        return m.delete(urlOf(req));
      },
    };
  }
  const caches = {
    open: async (name) => cacheObj(name),
    keys: async () => [...store.keys()],
    delete: async (name) => store.delete(name),
    match: async (req, opts = {}) => {
      const u = urlOf(req);
      for (const m of store.values()) {
        for (const [k, v] of m) if (k === u || (opts.ignoreSearch && strip(k) === strip(u))) return v.clone();
      }
      return undefined;
    },
  };

  const pushState = { subscribed: null };
  const registration = {
    scope: SCOPE,
    showNotification: async (title, options) => {
      shown.push({ title, options });
    },
    pushManager: {
      subscribe: async (opts) => {
        pushState.subscribed = opts;
        return { endpoint: 'https://push.example.test/new', toJSON: () => ({ endpoint: 'https://push.example.test/new', keys: { p256dh: 'x', auth: 'y' } }) };
      },
      getSubscription: async () => null,
    },
  };
  const clientList = [];
  const clients = {
    matchAll: async () => clientList,
    openWindow: async (url) => {
      opened.push(url);
      return null;
    },
    claim: async () => {},
  };
  const self = {
    registration,
    clients,
    location: new URL(SCOPE + 'sw.js'),
    addEventListener: (type, fn) => (listeners[type] ||= []).push(fn),
    skipWaiting: async () => {},
  };
  const context = vm.createContext({
    self,
    caches,
    clients,
    registration,
    fetch: fakeFetch,
    URL,
    Request,
    Response,
    Headers,
    atob,
    btoa,
    console,
    setTimeout,
    clearTimeout,
    Promise,
    Uint8Array,
    JSON,
    Date,
    Number,
    String,
    Math,
  });
  vm.runInContext(SW_CODE, context, { filename: 'public/sw.js' });

  async function dispatch(type, ev) {
    const waits = [];
    const event = {
      waitUntil: (p) => waits.push(Promise.resolve(p)),
      respondWith: (p) => {
        event.responded = Promise.resolve(p);
      },
      responded: null,
      ...ev,
    };
    for (const fn of listeners[type] || []) fn(event);
    const response = event.responded ? await event.responded : null;
    await Promise.all(waits);
    // background revalidations may add more waits
    await Promise.all(waits);
    return { event, response };
  }

  return { listeners, shown, opened, posted, fetchLog, net, store, caches, dispatch, clientList, pushState };
}

console.log('BichoVerso service worker tests');
console.log(' vm sandbox (public/sw.js):');

await test('sw: registers all handlers', async () => {
  const env = createSwEnv();
  for (const t of ['install', 'activate', 'fetch', 'push', 'notificationclick', 'pushsubscriptionchange']) {
    assert.ok(env.listeners[t] && env.listeners[t].length === 1, `missing ${t}`);
  }
});

await test('sw: install precaches available files individually, ignoring missing ones', async () => {
  const env = createSwEnv();
  env.net.files.set(SCOPE, '<!doctype html>root');
  env.net.files.set(SCOPE + 'index.html', '<!doctype html>index');
  env.net.files.set(SCOPE + 'css/app.css', 'body{}');
  await env.dispatch('install', {});
  const names = [...env.store.keys()];
  assert.equal(names.length, 1);
  assert.match(names[0], /^bichoverso-runtime-/);
  const cached = [...env.store.get(names[0]).keys()].sort();
  assert.deepEqual(cached, [SCOPE, SCOPE + 'css/app.css', SCOPE + 'index.html'].sort());
});

await test('sw: activate removes old runtime caches but keeps the push config', async () => {
  const env = createSwEnv();
  await env.caches.open('bichoverso-runtime-old');
  await env.caches.open('bichoverso-push-config');
  await env.dispatch('install', {});
  await env.dispatch('activate', {});
  const names = [...env.store.keys()];
  assert.ok(!names.includes('bichoverso-runtime-old'));
  assert.ok(names.includes('bichoverso-push-config'));
});

await test('sw: fetch strategies (network-first navigation, cache-first assets, API/POST/cross-origin untouched)', async () => {
  const env = createSwEnv();
  env.net.files.set(SCOPE + 'index.html', 'INDEX-1');
  env.net.files.set(SCOPE + 'js/main.js', 'MAIN-1');
  const nav = (url) => ({ url, method: 'GET', mode: 'navigate', headers: new Headers() });

  // navigation online -> network, cached under index.html
  let { response } = await env.dispatch('fetch', { request: nav(SCOPE + 'zoologico') });
  env.net.files.set(SCOPE + 'zoologico', 'INDEX-1');
  ({ response } = await env.dispatch('fetch', { request: nav(SCOPE + 'zoologico') }));
  assert.equal(await response.text(), 'INDEX-1');
  // asset: first network, then cache-first (stale-while-revalidate)
  ({ response } = await env.dispatch('fetch', { request: new Request(SCOPE + 'js/main.js') }));
  assert.equal(await response.text(), 'MAIN-1');
  env.net.files.set(SCOPE + 'js/main.js', 'MAIN-2');
  ({ response } = await env.dispatch('fetch', { request: new Request(SCOPE + 'js/main.js') }));
  assert.equal(await response.text(), 'MAIN-1', 'served from cache');
  ({ response } = await env.dispatch('fetch', { request: new Request(SCOPE + 'js/main.js') }));
  assert.equal(await response.text(), 'MAIN-2', 'revalidated in background');
  // offline
  env.net.online = false;
  ({ response } = await env.dispatch('fetch', { request: nav(SCOPE + 'qualquer/rota') }));
  assert.equal(await response.text(), 'INDEX-1', 'offline navigation falls back to cached index.html');
  ({ response } = await env.dispatch('fetch', { request: new Request(SCOPE + 'js/main.js') }));
  assert.equal(await response.text(), 'MAIN-2');
  // untouched requests
  for (const req of [
    new Request(SCOPE + 'api/health'),
    new Request('https://example.test/api/sync'),
    new Request(SCOPE + 'js/main.js', { method: 'POST', body: 'x' }),
    new Request('https://api.inaturalist.org/v1/taxa'),
    new Request(SCOPE + 'sw.js'),
  ]) {
    const r = await env.dispatch('fetch', { request: req });
    assert.equal(r.event.responded, null, `should not handle ${req.method} ${req.url}`);
  }
  env.net.online = true;
  // nothing from the API ended up in a cache
  for (const m of env.store.values()) for (const k of m.keys()) assert.ok(!k.includes('/api/'), k);
});

await test('sw: push shows a notification with icon, badge, tag, renotify, vibrate, data.url, timestamp', async () => {
  const env = createSwEnv();
  const payload = { title: '⚠️ Morrendo de fome!', body: 'Pipoca está faminto!', tag: 'starving', severity: 'danger', url: './', petId: 'p1', at: 1797300000000 };
  await env.dispatch('push', { data: { json: () => payload, text: () => JSON.stringify(payload) } });
  assert.equal(env.shown.length, 1);
  const { title, options } = env.shown[0];
  assert.equal(title, payload.title);
  assert.equal(options.body, payload.body);
  assert.equal(options.icon, SCOPE + 'icons/icon-192.png');
  assert.equal(options.badge, SCOPE + 'icons/badge-72.png');
  assert.equal(options.tag, 'bichoverso-starving');
  assert.equal(options.renotify, true);
  assert.ok(Array.isArray(options.vibrate) && options.vibrate.length >= 3);
  assert.equal(options.timestamp, payload.at);
  assert.equal(options.data.url, SCOPE);
  assert.equal(options.data.petId, 'p1');
  // info push: no renotify; no data; non-JSON data
  await env.dispatch('push', { data: { json: () => ({ title: 'Oi', body: 'b', tag: 'pooped', severity: 'info' }) } });
  assert.equal(env.shown[1].options.renotify, false);
  await env.dispatch('push', { data: null });
  assert.equal(env.shown[2].title, 'BichoVerso');
  await env.dispatch('push', {
    data: {
      json: () => {
        throw new SyntaxError('x');
      },
      text: () => 'texto puro',
    },
  });
  assert.equal(env.shown[3].options.body, 'texto puro');
});

await test('sw: notificationclick focuses an open client or opens the app', async () => {
  const env = createSwEnv();
  let closed = 0;
  const notification = { close: () => closed++, data: { url: SCOPE } };
  await env.dispatch('notificationclick', { notification });
  assert.deepEqual(env.opened, [SCOPE]);
  let focused = 0;
  const messages = [];
  env.clientList.push({ url: SCOPE + 'index.html', focus: async function () { focused++; return this; }, postMessage: (m) => messages.push(m) });
  await env.dispatch('notificationclick', { notification });
  assert.equal(focused, 1);
  assert.equal(env.opened.length, 1, 'no new window when one is open');
  assert.equal(messages[0].type, 'bichoverso:notificationclick');
  assert.equal(closed, 2);
});

await test('sw: pushsubscriptionchange resubscribes and posts to the server from the stored config', async () => {
  const env = createSwEnv();
  const keys = crypto.createECDH('prime256v1');
  keys.generateKeys();
  const publicKey = keys.getPublicKey('base64url');
  const cfg = await env.caches.open('bichoverso-push-config');
  await cfg.put(SCOPE + '__bichoverso_push_config__', new Response(JSON.stringify({ apiBase: 'https://srv.test/', deviceId: 'd_sw0001', vapidKey: publicKey })));
  env.net.handlers.set('https://srv.test/api/vapid-public-key', () => new Response(JSON.stringify({ publicKey })));
  let posted = null;
  env.net.handlers.set('https://srv.test/api/subscribe', (init) => {
    posted = JSON.parse(init.body);
    return new Response('{"ok":true}');
  });
  await env.dispatch('pushsubscriptionchange', { oldSubscription: null, newSubscription: null });
  assert.ok(env.pushState.subscribed, 'pushManager.subscribe called');
  assert.equal(env.pushState.subscribed.userVisibleOnly, true);
  assert.equal(env.pushState.subscribed.applicationServerKey.length, 65);
  assert.equal(posted.deviceId, 'd_sw0001');
  assert.equal(posted.subscription.endpoint, 'https://push.example.test/new');
});

// ------------------------------------------------------------------ Playwright
console.log(' headless Chromium (Playwright):');
let chromium = null;
try {
  chromium = createRequire(import.meta.url)('playwright').chromium;
} catch (err) {
  console.log(`  - skipped: playwright not available (${err.message})`);
}

if (chromium) {
  const { createApp } = await import(pathToFileURL(path.join(ROOT, 'server', 'app.js')).href);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bv-sw-test-'));
  const pub = path.join(tmp, 'public');
  fs.mkdirSync(path.join(pub, 'js', 'push'), { recursive: true });
  fs.copyFileSync(path.join(ROOT, 'public', 'sw.js'), path.join(pub, 'sw.js'));
  fs.copyFileSync(path.join(ROOT, 'public', 'js', 'push', 'client.js'), path.join(pub, 'js', 'push', 'client.js'));
  fs.copyFileSync(path.join(ROOT, 'tests', 'server.sw-page.html'), path.join(pub, 'sw-page.html'));
  const calls = [];
  const quiet = { info() {}, warn() {}, error: (...a) => console.log('    [server error]', ...a), log() {} };
  const app = await createApp({
    publicDir: pub,
    dataDir: path.join(tmp, 'data'),
    simModule: MOCK_SIM,
    schedulerIntervalMs: 0,
    storeDebounceMs: 10,
    logger: quiet,
    env: {},
    csp: false, // the test page uses an inline script; the real game has none
    sendPush: async (sub, payload, opts) => {
      calls.push({ sub, payload: JSON.parse(payload), opts });
      return { statusCode: 201 };
    },
  });
  const { port } = await app.listen(0, '127.0.0.1');
  const origin = `http://127.0.0.1:${port}`;
  // Persistent profile: Chromium has no Push API in incognito (default Playwright contexts are incognito-like).
  const context = await chromium.launchPersistentContext(path.join(tmp, 'profile'), {});
  await context.grantPermissions(['notifications'], { origin });
  // Headless Chromium quirk: Notification.permission stays 'denied' and showNotification() refuses even after the
  // permission is granted. Emulate a granted browser in the page and record notifications instead of showing them.
  await context.addInitScript(() => {
    try {
      Object.defineProperty(Notification, 'permission', { configurable: true, get: () => 'granted' });
    } catch (e) {
      /* ignore */
    }
    window.__shown = [];
    ServiceWorkerRegistration.prototype.showNotification = async function (title, opts = {}) {
      window.__shown.push({ title, body: opts.body, tag: opts.tag, icon: opts.icon, badge: opts.badge });
    };
  });
  const page = context.pages()[0] || (await context.newPage());
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error') pageErrors.push(m.text());
  });

  try {
    await test('browser: sw.js registers and activates, PushManager present, no errors', async () => {
      await page.goto(`${origin}/sw-page.html`);
      await page.waitForFunction(() => window.__swCheck, null, { timeout: 15000 });
      const r = await page.evaluate(() => window.__swCheck);
      assert.deepEqual(r.errors, []);
      assert.equal(r.registered, true);
      assert.equal(r.scope, `${origin}/`);
      assert.equal(r.active, true);
      assert.equal(r.pushManager, true);
      assert.equal(r.support.secure, true);
      assert.equal(r.support.sw, true);
      assert.equal(r.support.push, true);
      assert.equal(r.support.ios, false);
      assert.equal(r.permission, 'granted');
      assert.equal(r.support.canPush, true, r.support.reason);
      assert.deepEqual(pageErrors, []);
    });

    await test('browser: enableNotifications with the real (unreachable) push service degrades gracefully', async () => {
      const r = await page.evaluate(() => window.__client.enableNotifications({ serverUrl: '', deviceId: 'd_browser0' }));
      assert.equal(typeof r.message, 'string');
      assert.ok(r.mode === 'push' || r.mode === 'local', JSON.stringify(r));
      assert.equal(r.ok, true);
      console.log(`    (headless push service: mode=${r.mode})`);
      if (r.mode === 'local') {
        const s = await page.evaluate(() => window.__client.syncWithServer({ serverUrl: '', deviceId: 'd_browser0', pet: null, species: null, settings: {}, foreground: true }));
        assert.equal(s.ok, false);
        assert.equal(s.skipped, true);
      }
    });

    const sub = (() => {
      const e = crypto.createECDH('prime256v1');
      e.generateKeys();
      return {
        endpoint: 'https://push.example.test/send/browser1',
        expirationTime: null,
        keys: { p256dh: e.getPublicKey('base64url'), auth: crypto.randomBytes(16).toString('base64url') },
      };
    })();

    await test('browser: client.js end to end with a stubbed PushManager (subscribe → sync → test → local → disable)', async () => {
      await page.evaluate((sub) => {
        let current = null;
        const make = () => ({
          endpoint: sub.endpoint,
          expirationTime: null,
          options: { applicationServerKey: null },
          toJSON: () => sub,
          unsubscribe: async () => {
            current = null;
            return true;
          },
        });
        PushManager.prototype.getSubscription = async function () {
          return current;
        };
        PushManager.prototype.subscribe = async function (opts) {
          const k = opts.applicationServerKey;
          window.__subscribeOpts = { userVisibleOnly: opts.userVisibleOnly, keyLen: k.byteLength ?? k.length };
          current = make();
          return current;
        };
      }, sub);
      const deviceId = 'd_browser1';
      const en = await page.evaluate((id) => window.__client.enableNotifications({ serverUrl: '', deviceId: id }), deviceId);
      assert.deepEqual({ ok: en.ok, mode: en.mode }, { ok: true, mode: 'push' }, en.message);
      const opts = await page.evaluate(() => window.__subscribeOpts);
      assert.deepEqual(opts, { userVisibleOnly: true, keyLen: 65 });
      assert.equal(app.store.get(deviceId).subscription.endpoint, sub.endpoint);
      const cfg = await page.evaluate(async () => {
        const c = await caches.open('bichoverso-push-config');
        const r = await c.match(new URL('__bichoverso_push_config__', location.href).href);
        return r ? r.json() : null;
      });
      assert.equal(cfg.deviceId, deviceId);
      assert.equal(cfg.apiBase, `${origin}/`);

      const now = Date.now();
      const pet = {
        id: 'pet-b1',
        name: 'Pipoca',
        alive: true,
        tzOffsetMin: -180,
        clock: { scale: 1, anchorReal: now, anchorVirtual: now },
        stats: { hunger: 90 },
        testEvents: [{ type: 'hungry', at: now + 60e3, severity: 'warn' }],
      };
      const sy = await page.evaluate(
        (a) => window.__client.syncWithServer({ serverUrl: '', deviceId: a.deviceId, pet: a.pet, species: { id: 'capivara', metabolism: 1 }, settings: { sound: true }, foreground: true }),
        { deviceId, pet },
      );
      assert.equal(sy.ok, true, sy.error);
      assert.equal(sy.scheduled, 1);
      const dev = app.store.get(deviceId);
      assert.ok(dev.foregroundUntil > Date.now());
      assert.equal(typeof dev.tz, 'string');
      assert.equal(dev.pet.name, 'Pipoca');

      const skipped = await page.evaluate(() => window.__client.syncWithServer({ serverUrl: '', deviceId: 'd_other', pet: null, foreground: false }));
      assert.equal(skipped.skipped, true);

      const t = await page.evaluate((id) => window.__client.sendTestPush({ serverUrl: '', deviceId: id }), deviceId);
      assert.equal(t.ok, true, t.error);
      assert.equal(calls.at(-1).payload.title, '🔔 Teste do BichoVerso');
      assert.equal(calls.at(-1).sub.endpoint, sub.endpoint);

      const shown = await page.evaluate(() => window.__client.notifyLocal({ title: 'Teste local', body: 'oi', tag: 'local-test' }));
      assert.equal(shown, true);
      const rec = await page.evaluate(() => window.__shown.at(-1));
      assert.deepEqual(rec, { title: 'Teste local', body: 'oi', tag: 'bichoverso-local-test', icon: `${origin}/icons/icon-192.png`, badge: `${origin}/icons/badge-72.png` });

      const bad = await page.evaluate(() => window.__client.syncWithServer({ serverUrl: 'http://127.0.0.1:1', deviceId: 'd_browser1', pet: null, foreground: false }));
      assert.equal(bad.ok, false);
      assert.equal(typeof bad.error, 'string');

      const dis = await page.evaluate((id) => window.__client.disableNotifications({ serverUrl: '', deviceId: id }), deviceId);
      assert.equal(dis.ok, true);
      assert.equal(app.store.get(deviceId), null);
      assert.equal(await page.evaluate(() => localStorage.getItem('bichoverso:push')), null);
    });

    await test('browser: a push delivered via DevTools runs the real service worker push handler', async () => {
      const cdp = await context.newCDPSession(page);
      const regs = [];
      const swErrors = [];
      cdp.on('ServiceWorker.workerRegistrationUpdated', (e) => regs.push(...e.registrations));
      cdp.on('ServiceWorker.workerErrorReported', (e) => swErrors.push(e.errorMessage));
      await cdp.send('ServiceWorker.enable');
      for (let i = 0; i < 50 && !regs.some((r) => r.scopeURL === `${origin}/`); i++) await new Promise((r) => setTimeout(r, 100));
      const reg = regs.find((r) => r.scopeURL === `${origin}/`);
      assert.ok(reg, 'registration visible over CDP');
      await page.evaluate(() => {
        window.__swMessages = [];
        navigator.serviceWorker.addEventListener('message', (e) => window.__swMessages.push(e.data));
      });
      const payload = { title: '💧 Com sede', body: 'Pipoca quer água.', tag: 'thirsty', severity: 'warn', url: './', petId: 'pet-b1', at: Date.now() };
      await cdp.send('ServiceWorker.deliverPushMessage', { origin, registrationId: reg.registrationId, data: JSON.stringify(payload) });
      let msg = null;
      for (let i = 0; i < 50 && !msg; i++) {
        await new Promise((r) => setTimeout(r, 100));
        msg = await page.evaluate(() => (window.__swMessages || []).find((m) => m && m.type === 'bichoverso:push') || null);
      }
      assert.ok(msg, 'push handler ran and broadcast to the page');
      assert.deepEqual(msg.payload, payload);
      // Headful/real Chrome would also list it here; headless refuses showNotification, so this is informative only.
      const listed = await page.evaluate(async () => {
        const r = await navigator.serviceWorker.ready;
        try {
          return (await r.getNotifications({ tag: 'bichoverso-thirsty' })).length;
        } catch (e) {
          return -1;
        }
      });
      console.log(`    (notifications listed after push: ${listed}; headless Chromium cannot display notifications)`);
      assert.deepEqual(swErrors, []);
      await cdp.detach();
    });

    await test('browser: the page reloads offline from the service worker cache', async () => {
      await page.reload(); // now controlled: page + client.js go through the SW and get cached
      await page.waitForFunction(() => window.__swCheck, null, { timeout: 15000 });
      assert.ok(await page.evaluate(() => !!navigator.serviceWorker.controller));
      await context.setOffline(true);
      try {
        await page.reload();
        await page.waitForFunction(() => window.__swCheck, null, { timeout: 15000 });
        const r = await page.evaluate(() => window.__swCheck);
        assert.equal(r.registered, true);
        assert.deepEqual(r.errors, []);
      } finally {
        await context.setOffline(false);
      }
      const apiCached = await page.evaluate(async () => {
        const names = await caches.keys();
        for (const n of names) {
          const c = await caches.open(n);
          for (const req of await c.keys()) if (new URL(req.url).pathname.startsWith('/api/')) return req.url;
        }
        return null;
      });
      assert.equal(apiCached, null, 'API responses must never be cached');
    });

    await test('browser: no page errors overall', async () => {
      const relevant = pageErrors.filter((e) => !/Failed to load resource|ERR_INTERNET_DISCONNECTED|net::ERR/.test(e));
      assert.deepEqual(relevant, []);
    });
  } finally {
    await context.close();
    await app.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
