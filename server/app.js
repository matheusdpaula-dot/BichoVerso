// BichoVerso server app: static files + push API + scheduler. No framework (node:http).
// createApp(options) is the test seam: inject sendPush / now / dataDir / publicDir / simModule.
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createStaticHandler } from './static.js';
import { createStore } from './store.js';
import { loadVapidKeys, createWebPushSender } from './push.js';
import { createScheduler, computeQueue } from './scheduler.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const VERSION = '1.0.0';

const BODY_LIMIT = 256 * 1024;
const FOREGROUND_MS = 90e3;
const DEFAULT_HORIZON_MS = 3 * 24 * 3600e3;
const MAX_DEVICES = 20000;
const TEST_MIN_INTERVAL_MS = 3000;
const INACTIVE_DEVICE_MS = 45 * 24 * 3600e3; // devices that never synced again in 45 days are forgotten
const PRUNE_INTERVAL_MS = 3600e3;

// Content-Security-Policy for the game pages (the dev page render-gallery.html uses an inline script and is exempt).
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https:",
  "connect-src 'self' https:",
  "worker-src 'self'",
  "manifest-src 'self'",
  "frame-ancestors 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ');

/** Token bucket per client IP for /api/* (anti-flood; generous because mobile carriers share IPs). */
export function createRateLimiter({ perMinute = 300, burst = perMinute, now = () => Date.now() } = {}) {
  const buckets = new Map();
  const refillPerMs = perMinute / 60000;
  return function take(key) {
    const t = now();
    let b = buckets.get(key);
    if (!b) {
      if (buckets.size >= 50000) {
        for (const [k, v] of buckets) if (t - v.t > 120e3) buckets.delete(k);
        if (buckets.size >= 50000) buckets.clear();
      }
      b = { tokens: burst, t };
      buckets.set(key, b);
    }
    b.tokens = Math.min(burst, b.tokens + (t - b.t) * refillPerMs);
    b.t = t;
    if (b.tokens < 1) return Math.ceil((1 - b.tokens) / refillPerMs / 1000) || 1; // seconds to wait
    b.tokens -= 1;
    return 0;
  };
}

/** Client IP: the right-most X-Forwarded-For entry is the one added by the host's own proxy (Render etc.). */
function clientIp(req) {
  const xff = String(req.headers['x-forwarded-for'] || '');
  const last = xff.split(',').map((x) => x.trim()).filter(Boolean).pop();
  return last || req.socket?.remoteAddress || 'unknown';
}

/** Public https origin of this deployment (for absolute og:image / og:url), or ''. */
function publicOrigin(env) {
  const raw = String(env.PUBLIC_URL || env.RENDER_EXTERNAL_URL || '').trim();
  if (!raw) return '';
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.origin + u.pathname.replace(/\/+$/, '') : '';
  } catch {
    return '';
  }
}
const DEVICE_ID_RE = /^[A-Za-z0-9_.:-]{3,128}$/;
const B64URL_RE = /^[A-Za-z0-9_-]+={0,2}$/;

class HttpError extends Error {
  constructor(status, message, extra) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

function b64urlBytes(s) {
  if (typeof s !== 'string' || !B64URL_RE.test(s) || s.length > 200) return -1;
  return Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64').length;
}

/** Returns a sanitized PushSubscription JSON or null. */
export function validateSubscription(sub) {
  if (!sub || typeof sub !== 'object') return null;
  const { endpoint, keys } = sub;
  if (typeof endpoint !== 'string' || endpoint.length > 2048) return null;
  let u;
  try {
    u = new URL(endpoint);
  } catch {
    return null;
  }
  if (u.protocol !== 'https:') return null;
  if (!keys || typeof keys !== 'object') return null;
  if (b64urlBytes(keys.p256dh) !== 65) return null;
  const authLen = b64urlBytes(keys.auth);
  if (authLen < 16 || authLen > 64) return null;
  const exp = sub.expirationTime;
  return {
    endpoint,
    expirationTime: typeof exp === 'number' && Number.isFinite(exp) ? exp : null,
    keys: { p256dh: keys.p256dh, auth: keys.auth },
  };
}

function isPlainObject(v) {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}

function validTimeZone(tz) {
  if (typeof tz !== 'string' || tz.length > 64 || !/^[A-Za-z0-9_+\-/]+$/.test(tz)) return null;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return tz;
  } catch {
    return null;
  }
}

function sanitizeSettings(s) {
  if (!isPlainObject(s)) return {};
  const out = {};
  if (isPlainObject(s.quietHours)) out.quietHours = { start: s.quietHours.start, end: s.quietHours.end };
  if (s.timeScale !== undefined && Number.isFinite(Number(s.timeScale))) out.timeScale = Number(s.timeScale);
  if (typeof s.notifications === 'boolean') out.notifications = s.notifications;
  return out;
}

let esmHookRegistered = false;
/**
 * public/ has no package.json, so its .js files are "typeless". Node ≥ 22.7 detects ES module syntax by itself;
 * older Node (20.x) would treat them as CommonJS. There we register a tiny loader hook that loads them as ESM.
 */
async function ensureEsmForPublic(dirs, env, logger) {
  if (esmHookRegistered) return;
  const [major, minor] = process.versions.node.split('.').map(Number);
  const detects = major > 22 || (major === 22 && minor >= 7);
  if (detects && env.BICHOVERSO_ESM_HOOK !== '1') return;
  esmHookRegistered = true;
  try {
    const { register } = await import('node:module');
    if (typeof register !== 'function') return;
    const prefixes = dirs.map((d) => pathToFileURL(path.resolve(d)).href + '/');
    const hooks =
      `const P = ${JSON.stringify(prefixes)};` +
      'export async function load(url, context, nextLoad) {' +
      "  if (P.some((p) => url.startsWith(p)) && /\\.js(\\?.*)?$/.test(url) && !url.includes('/node_modules/')) return nextLoad(url, { ...context, format: 'module' });" +
      '  return nextLoad(url, context);' +
      '}';
    register('data:text/javascript,' + encodeURIComponent(hooks));
  } catch (err) {
    logger.warn?.(`[sim] não foi possível registrar o carregador ESM (${err.message}); use Node 22 ou mais novo.`);
  }
}

function createSimLoader(modPath, logger, env = process.env, publicDir = null) {
  let mod = null;
  let pending = null;
  let lastFail = 0;
  let attempt = 0;
  let lastError = null;
  const abs = modPath.startsWith('file:') ? fileURLToPath(modPath) : path.resolve(modPath);
  async function get() {
    if (mod) return mod;
    if (pending) return pending;
    if (lastFail && Date.now() - lastFail < 15000) return null;
    const url = pathToFileURL(abs).href + (attempt ? `?retry=${attempt}` : '');
    attempt++;
    pending = ensureEsmForPublic([publicDir, path.dirname(abs)].filter(Boolean), env, logger)
      .then(() => import(url))
      .then((m) => {
        if (typeof m.predictEvents !== 'function') throw new Error('o módulo não exporta predictEvents()');
        mod = m;
        lastError = null;
        logger.info?.(`[sim] simulação carregada de ${abs}`);
        return m;
      })
      .catch((err) => {
        lastFail = Date.now();
        lastError = err.message;
        logger.error?.(
          `[sim] ERRO: não foi possível carregar a simulação (${abs}): ${err.message}\n` +
            '      As notificações agendadas ficam desligadas até public/js/core/sim.js existir e carregar sem erros ' +
            '(tento de novo automaticamente a cada sincronização).',
        );
        return null;
      })
      .finally(() => {
        pending = null;
      });
    return pending;
  }
  return {
    get,
    get loaded() {
      return !!mod;
    },
    get error() {
      return lastError;
    },
  };
}

function readJsonBody(req, limit = BODY_LIMIT) {
  return new Promise((resolve, reject) => {
    const declared = Number(req.headers['content-length']);
    let size = 0;
    let tooLarge = Number.isFinite(declared) && declared > limit;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) tooLarge = true;
      if (tooLarge) {
        if (size > 16 * limit) req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (tooLarge) return reject(new HttpError(413, 'Dados grandes demais (limite de 256 KB).'));
      const text = Buffer.concat(chunks).toString('utf8');
      if (!text.trim()) return resolve({});
      try {
        const data = JSON.parse(text);
        if (!isPlainObject(data)) throw new Error('not an object');
        resolve(data);
      } catch {
        reject(new HttpError(400, 'JSON inválido.'));
      }
    });
    req.on('error', (err) => reject(new HttpError(400, err.message)));
  });
}

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
};

function sendJson(res, status, data, extraHeaders = {}) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    ...CORS_HEADERS,
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(body),
    'X-Content-Type-Options': 'nosniff',
    ...extraHeaders,
  });
  res.end(body);
}

export async function createApp(options = {}) {
  const env = options.env || process.env;
  const logger = options.logger || console;
  const publicDir = path.resolve(options.publicDir || path.join(__dirname, '..', 'public'));
  const dataDir = path.resolve(options.dataDir || (env.DATA_DIR ? env.DATA_DIR : path.join(__dirname, 'data')));
  const simModule = options.simModule || env.SIM_MODULE || path.join(publicDir, 'js', 'core', 'sim.js');
  const now = options.now || (() => Date.now());
  const horizonMs = options.horizonMs || DEFAULT_HORIZON_MS;
  const schedulerIntervalMs = options.schedulerIntervalMs ?? 15000;

  const vapid = options.vapid || loadVapidKeys({ dataDir, env, logger });
  const store = createStore({ dataDir, debounceMs: options.storeDebounceMs ?? 1000, logger });
  const sendPush = options.sendPush || createWebPushSender(vapid);
  const sim = createSimLoader(simModule, logger, env, publicDir);
  const scheduler = createScheduler({ store, sendPush, now, logger });
  const origin = publicOrigin(env);
  const htmlTransform = (html) => {
    // this server is the notification server: ignore a default meant for static hosting (GitHub Pages)
    let out = html.replace(/(<meta\s+name="bichoverso-server"\s+content=")[^"]*"/g, '$1"');
    if (origin) {
      out = out.replace(/(<meta\s+property="og:(?:image|url)"\s+content=")([^"]*)"/g, (m, head, rel) => {
        if (/^https?:/i.test(rel)) return m;
        return `${head}${new URL(rel || './', origin + '/').href}"`;
      });
    }
    return out;
  };
  const handleStatic = createStaticHandler({ root: publicDir, logger, htmlTransform });
  const useCsp = options.csp !== false && env.CSP !== '0';
  const rateLimit =
    options.rateLimit === false
      ? () => 0
      : createRateLimiter({ perMinute: Number(env.RATE_LIMIT_PER_MIN) || 300, now });
  const startedAt = Date.now();
  sim.get(); // warm up: logs a clear error early if sim.js is missing

  function requireDeviceId(body) {
    const id = body.deviceId;
    if (typeof id !== 'string' || !DEVICE_ID_RE.test(id)) {
      throw new HttpError(400, 'deviceId inválido (3–128 caracteres: letras, números, _ - . :).');
    }
    return id;
  }

  /** Make sure an endpoint belongs to only one device (e.g. the game was restarted with a new deviceId). */
  function claimEndpoint(deviceId, endpoint) {
    for (const [id, dev] of store.devices) {
      if (id !== deviceId && dev.subscription && dev.subscription.endpoint === endpoint) store.remove(id);
    }
  }

  function ensureCapacity(deviceId) {
    if (!store.get(deviceId) && store.size >= MAX_DEVICES) {
      throw new HttpError(503, 'Servidor cheio no momento. Tente mais tarde.');
    }
  }

  async function recompute(dev, t) {
    const mod = await sim.get();
    if (!mod) return false;
    dev.queue = computeQueue({
      sim: mod,
      pet: dev.pet,
      species: dev.species,
      now: t,
      skewMs: dev.skewMs || 0,
      horizonMs,
      sentKeys: dev.sentKeys,
      logger,
    });
    return true;
  }

  function nextInfo(dev) {
    const n = dev.queue && dev.queue[0];
    return n ? { type: n.type, at: n.origAt ?? n.at, title: n.title } : null;
  }

  // ---------------- API ----------------
  const routes = {
    'GET /api/health': async () => {
      let subscribed = 0;
      let queued = 0;
      for (const d of store.devices.values()) {
        if (d.subscription) subscribed++;
        queued += d.queue?.length || 0;
      }
      return [
        200,
        {
          ok: true,
          name: 'bichoverso',
          version: VERSION,
          time: now(),
          uptimeSec: Math.round((Date.now() - startedAt) / 1000),
          devices: store.size,
          subscribed,
          queued,
          sim: sim.loaded ? 'ok' : 'indisponível',
          vapid: vapid.source || 'custom',
        },
      ];
    },

    'GET /api/vapid-public-key': async () => [200, { publicKey: vapid.publicKey }],

    'POST /api/subscribe': async (body) => {
      const deviceId = requireDeviceId(body);
      const sub = validateSubscription(body.subscription);
      if (!sub) throw new HttpError(400, 'Inscrição de push inválida.');
      if (store.isDeadEndpoint(sub.endpoint)) {
        throw new HttpError(410, 'Esta inscrição de push expirou. Gere uma nova.', { resubscribe: true });
      }
      ensureCapacity(deviceId);
      const t = now();
      claimEndpoint(deviceId, sub.endpoint);
      const dev = store.upsert(deviceId, t);
      dev.subscription = sub;
      dev.failures = 0;
      dev.lastError = null;
      if (dev.pet && dev.species) await recompute(dev, t);
      store.save();
      return [200, { ok: true, subscribed: true, scheduled: dev.queue.length, next: nextInfo(dev) }];
    },

    'POST /api/unsubscribe': async (body) => {
      const deviceId = requireDeviceId(body);
      const removed = store.remove(deviceId);
      return [200, { ok: true, removed }];
    },

    'POST /api/sync': async (body) => {
      const deviceId = requireDeviceId(body);
      const t = now();
      if (body.pet != null && !isPlainObject(body.pet)) throw new HttpError(400, 'pet inválido.');
      if (body.species != null && !isPlainObject(body.species)) throw new HttpError(400, 'species inválido.');
      let sub = body.subscription ? validateSubscription(body.subscription) : null;
      let resubscribe = false;
      if (sub && store.isDeadEndpoint(sub.endpoint)) {
        sub = null;
        resubscribe = true;
      }
      let dev = store.get(deviceId);
      if (!dev && !sub) {
        // unknown device (e.g. server disk was wiped) and no subscription to recreate it from
        return [200, { ok: true, subscribed: false, resubscribe: true, scheduled: 0, next: null, vapidPublicKey: vapid.publicKey }];
      }
      if (!dev) ensureCapacity(deviceId);
      dev = store.upsert(deviceId, t);
      if (sub && (!dev.subscription || dev.subscription.endpoint !== sub.endpoint)) {
        claimEndpoint(deviceId, sub.endpoint);
        dev.subscription = sub;
        dev.failures = 0;
        dev.lastError = null;
      } else if (sub) {
        dev.subscription = sub;
      }
      dev.pet = body.pet || null;
      dev.species = body.species || null;
      dev.settings = sanitizeSettings(body.settings);
      const tz = validTimeZone(body.tz);
      if (tz) dev.tz = tz;
      const sentAt = Number(body.sentAt);
      const skew = Number.isFinite(sentAt) ? sentAt - t : 0;
      // client clocks can be off; only trust plausible skews (network delay makes small skews noisy)
      dev.skewMs = Math.abs(skew) > 5000 && Math.abs(skew) < 86400e3 ? skew : 0;
      dev.foregroundUntil = body.foreground === true ? t + FOREGROUND_MS : 0;
      dev.lastSyncAt = t;
      const ok = await recompute(dev, t);
      store.save();
      if (dev.lastError === 'vapid-mismatch') resubscribe = true;
      const out = {
        ok: true,
        subscribed: !!dev.subscription,
        scheduled: dev.queue.length,
        next: nextInfo(dev),
        foreground: body.foreground === true,
        vapidPublicKey: vapid.publicKey,
      };
      if (!dev.subscription) resubscribe = true;
      if (resubscribe) out.resubscribe = true;
      if (!ok) out.warning = 'Simulação indisponível no servidor; notificações agendadas desligadas por enquanto.';
      return [200, out];
    },

    'POST /api/test': async (body) => {
      const deviceId = requireDeviceId(body);
      const dev = store.get(deviceId);
      if (!dev || !dev.subscription) {
        throw new HttpError(404, 'Este aparelho não está inscrito nas notificações. Desative e ative as notificações de novo.', {
          resubscribe: true,
        });
      }
      const t = now();
      if (dev.lastTestAt && t - dev.lastTestAt < TEST_MIN_INTERVAL_MS && t >= dev.lastTestAt) {
        throw new HttpError(429, 'Calma! Espere alguns segundos antes de enviar outro teste.');
      }
      dev.lastTestAt = t;
      const name = typeof dev.pet?.name === 'string' && dev.pet.name.trim() ? dev.pet.name.trim().slice(0, 40) : '';
      const payload = {
        title: '🔔 Teste do BichoVerso',
        body: name
          ? `Tudo certo! É assim que você vai saber das novidades de ${name}.`
          : 'Tudo certo! As notificações estão funcionando.',
        tag: 'test',
        severity: 'info',
        url: './',
        petId: dev.pet?.id || null,
        at: t + (dev.skewMs || 0),
        count: 1,
      };
      const r = await scheduler.deliver(dev, payload, { TTL: 600, urgency: 'high' });
      if (r.ok) return [200, { ok: true }];
      if (r.gone) {
        throw new HttpError(410, 'A inscrição expirou. Desative e ative as notificações de novo.', { resubscribe: true });
      }
      if (r.statusCode === 401 || r.statusCode === 403) {
        throw new HttpError(502, 'As chaves do servidor mudaram. Desative e ative as notificações de novo.', { resubscribe: true });
      }
      throw new HttpError(502, `O serviço de notificações recusou o envio${r.statusCode ? ` (código ${r.statusCode})` : ''}. Tente de novo mais tarde.`);
    },
  };

  async function handleApi(req, res, pathname) {
    if (req.method === 'OPTIONS') {
      const headers = { ...CORS_HEADERS };
      if (req.headers['access-control-request-private-network']) headers['Access-Control-Allow-Private-Network'] = 'true';
      res.writeHead(204, headers);
      res.end();
      return;
    }
    const key = `${req.method === 'HEAD' ? 'GET' : req.method} ${pathname.replace(/\/+$/, '')}`;
    const route = routes[key];
    if (!route) {
      const known = Object.keys(routes).some((k) => k.split(' ')[1] === pathname.replace(/\/+$/, ''));
      if (known) {
        req.resume();
        return sendJson(res, 405, { ok: false, error: 'Método não permitido.' });
      }
      req.resume();
      return sendJson(res, 404, { ok: false, error: 'Rota não encontrada.' });
    }
    try {
      const body = req.method === 'POST' ? await readJsonBody(req) : {};
      const [status, data] = await route(body);
      sendJson(res, status, data);
    } catch (err) {
      if (err instanceof HttpError) {
        const headers = err.status === 413 ? { Connection: 'close' } : {};
        sendJson(res, err.status, { ok: false, error: err.message, ...(err.extra || {}) }, headers);
      } else {
        logger.error?.(`[api] ${req.method} ${pathname}:`, err);
        sendJson(res, 500, { ok: false, error: 'Erro interno do servidor.' });
      }
    }
  }

  async function onRequest(req, res) {
    try {
      const rawUrl = req.url || '/';
      const pathname = rawUrl.split('?')[0].split('#')[0];
      if (!pathname.startsWith('/')) {
        res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Requisição inválida');
        return;
      }
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
      res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
      if (String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https') {
        res.setHeader('Strict-Transport-Security', 'max-age=15552000');
      }
      if (pathname === '/api' || pathname.startsWith('/api/')) {
        if (req.method !== 'OPTIONS') {
          const wait = rateLimit(clientIp(req));
          if (wait) {
            req.resume();
            return sendJson(res, 429, { ok: false, error: 'Muitas requisições. Espere um pouquinho e tente de novo.' }, { 'Retry-After': String(wait) });
          }
        }
        await handleApi(req, res, pathname);
      } else {
        if (useCsp && !/render-gallery\.html$/.test(pathname)) {
          res.setHeader('Content-Security-Policy', CSP);
          res.setHeader('X-Frame-Options', 'SAMEORIGIN');
        }
        await handleStatic(req, res, pathname);
      }
    } catch (err) {
      logger.error?.('[http] erro inesperado:', err);
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Erro interno');
      } else {
        res.destroy();
      }
    }
  }

  const server = http.createServer(onRequest);
  server.requestTimeout = 30000;
  server.headersTimeout = 20000;
  server.keepAliveTimeout = 5000;

  /** Forget devices that have not synced for INACTIVE_DEVICE_MS (players who stopped playing). */
  function pruneDevices(t = now()) {
    let removed = 0;
    for (const [id, dev] of store.devices) {
      const last = Math.max(dev.lastSyncAt || 0, dev.updatedAt || 0, dev.createdAt || 0);
      if (t - last > INACTIVE_DEVICE_MS) {
        store.remove(id);
        removed++;
      }
    }
    if (removed) logger.info?.(`[store] ${removed} aparelho(s) inativo(s) removido(s)`);
    return removed;
  }

  let interval = null;
  let pruneTimer = null;
  function startScheduler() {
    if (schedulerIntervalMs > 0 && !interval) {
      interval = setInterval(() => {
        scheduler.run().catch((err) => logger.error?.('[scheduler]', err));
      }, schedulerIntervalMs);
      pruneDevices();
      pruneTimer = setInterval(() => pruneDevices(), PRUNE_INTERVAL_MS);
      pruneTimer.unref?.();
    }
  }

  return {
    server,
    store,
    vapid,
    scheduler,
    sim,
    publicDir,
    dataDir,
    /** Run one scheduler pass now (tests drive time via the injected `now`). */
    runScheduler: () => scheduler.run(),
    pruneDevices,
    listen(port = 8080, host = '0.0.0.0') {
      return new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(port, host, () => {
          server.off('error', reject);
          startScheduler();
          resolve(server.address());
        });
      });
    },
    async close() {
      if (interval) clearInterval(interval);
      if (pruneTimer) clearInterval(pruneTimer);
      interval = null;
      pruneTimer = null;
      await new Promise((resolve) => {
        server.close(() => resolve());
        server.closeIdleConnections?.();
        setTimeout(() => {
          server.closeAllConnections?.();
          resolve();
        }, 3000).unref();
      });
      if (scheduler.running) await scheduler.running.catch(() => {});
      await store.flush();
    },
  };
}

