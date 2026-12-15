// BichoVerso notification server for Cloudflare Workers (free plan, no credit card).
//
// Same HTTP API as server/app.js (the Node server), so the game and its service worker need no changes:
//   GET  /api/health · GET /api/vapid-public-key · POST /api/subscribe · /api/unsubscribe · /api/sync · /api/test
//
// Storage and timing use Durable Objects (SQLite-backed, available on the free plan):
//   - Device   (one per player device): subscription + pet snapshot + queue of upcoming events. Its alarm
//                fires at the exact time of the next event, sends the push and schedules the next one.
//   - Endpoint (one per push subscription): which device owns it (a reinstalled game reuses the endpoint).
//   - Keys     (just one): the VAPID key pair, created automatically on first use and kept forever.
// The event times come from the very same simulation the game runs (public/js/core/sim.js).
import { DurableObject } from 'cloudflare:workers';
import * as sim from '../public/js/core/sim.js';
import { computeQueue, takeDue, buildPayload, pickMostSevere, isGoneError, BURST_LIMIT, PUSH_TTL_SEC } from '../server/scheduler.js';
import { generateVapidKeys, sendPush } from './webpush.js';

const VERSION = '1.0.0-cf';

const DAY = 86400e3;
const BODY_LIMIT = 256 * 1024;
const FOREGROUND_MS = 90e3;
const HORIZON_MS = 3 * DAY;
const TEST_MIN_INTERVAL_MS = 3000;
const MAX_ATTEMPTS = 3;
const RETRY_DELAY_MS = 60e3;
const IDLE_NO_SUB_MS = 2 * DAY; // a device without a subscription is forgotten after 2 days
const IDLE_MAX_MS = 30 * DAY; // any device that stopped syncing is forgotten after 30 days
const ENDPOINT_TTL_MS = 60 * DAY;
const MAX_DEAD = 5;

const DEVICE_ID_RE = /^[A-Za-z0-9_.:-]{3,128}$/;
const B64URL_RE = /^[A-Za-z0-9_-]+={0,2}$/;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
};

class HttpError extends Error {
  constructor(status, message, extra) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

function json(status, data, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...extra },
  });
}

const isPlainObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

function b64urlBytes(s) {
  if (typeof s !== 'string' || !B64URL_RE.test(s) || s.length > 200) return -1;
  const n = s.replace(/=+$/, '').length;
  return n % 4 === 1 ? -1 : Math.floor((n * 3) / 4);
}

/** Sanitized PushSubscription JSON, or null (same rules as server/app.js). */
function validateSubscription(sub, { allowHttp = false } = {}) {
  if (!isPlainObject(sub)) return null;
  const { endpoint, keys } = sub;
  if (typeof endpoint !== 'string' || endpoint.length > 2048) return null;
  let u;
  try {
    u = new URL(endpoint);
  } catch {
    return null;
  }
  if (u.protocol !== 'https:' && !(allowHttp && u.protocol === 'http:')) return null;
  if (!isPlainObject(keys)) return null;
  if (b64urlBytes(keys.p256dh) !== 65) return null;
  const authLen = b64urlBytes(keys.auth);
  if (authLen < 16 || authLen > 64) return null;
  const exp = sub.expirationTime;
  return { endpoint, expirationTime: typeof exp === 'number' && Number.isFinite(exp) ? exp : null, keys: { p256dh: keys.p256dh, auth: keys.auth } };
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

function requireDeviceId(body) {
  const id = body.deviceId;
  if (typeof id !== 'string' || !DEVICE_ID_RE.test(id)) throw new HttpError(400, 'deviceId inválido (3–128 caracteres: letras, números, _ - . :).');
  return id;
}

async function readJsonBody(request) {
  const declared = Number(request.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > BODY_LIMIT) throw new HttpError(413, 'Dados grandes demais (limite de 256 KB).');
  const text = await request.text();
  if (text.length > BODY_LIMIT) throw new HttpError(413, 'Dados grandes demais (limite de 256 KB).');
  if (!text.trim()) return {};
  try {
    const data = JSON.parse(text);
    if (!isPlainObject(data)) throw new Error('not an object');
    return data;
  } catch {
    throw new HttpError(400, 'JSON inválido.');
  }
}

let vapidCache = null;
async function getVapid(env) {
  if (!vapidCache) {
    const k = await env.KEYS.get(env.KEYS.idFromName('vapid-v1')).getKeys();
    vapidCache = { publicKey: k.publicKey, privateJwk: k.privateJwk, subject: env.VAPID_SUBJECT || 'https://github.com/' };
  }
  return vapidCache;
}

const deviceStub = (env, deviceId) => env.DEVICES.get(env.DEVICES.idFromName(deviceId));

async function endpointName(endpoint) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(endpoint)));
  return 'ep:' + [...h].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** An endpoint belongs to one device only: the previous owner (e.g. before a reinstall) is forgotten. */
async function claimEndpoint(env, deviceId, endpoint) {
  try {
    const ep = env.ENDPOINTS.get(env.ENDPOINTS.idFromName(await endpointName(endpoint)));
    const prev = await ep.claim(deviceId);
    if (prev && prev !== deviceId) await deviceStub(env, prev).release(endpoint);
  } catch (err) {
    console.warn('[endpoint] claim falhou:', err && err.message);
  }
}

// ------------------------------------------------------------------------------------------- Worker

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });

    if (path === '/' && (request.method === 'GET' || request.method === 'HEAD')) return homePage(env);
    if (path !== '/api' && !path.startsWith('/api/')) return json(404, { ok: false, error: 'Rota não encontrada.' });

    const allowHttp = env.ALLOW_HTTP_ENDPOINTS === '1';
    const key = `${request.method === 'HEAD' ? 'GET' : request.method} ${path}`;
    try {
      switch (key) {
        case 'GET /api/health': {
          const vapid = await getVapid(env);
          return json(200, { ok: true, name: 'bichoverso', version: VERSION, runtime: 'cloudflare', time: Date.now(), sim: 'ok', vapid: vapid.publicKey ? 'auto' : 'faltando' });
        }
        case 'GET /api/vapid-public-key':
          return json(200, { publicKey: (await getVapid(env)).publicKey });

        case 'POST /api/subscribe': {
          const body = await readJsonBody(request);
          const deviceId = requireDeviceId(body);
          const sub = validateSubscription(body.subscription, { allowHttp });
          if (!sub) throw new HttpError(400, 'Inscrição de push inválida.');
          const r = await deviceStub(env, deviceId).subscribe(deviceId, sub);
          if (r.status) return json(r.status, r.data);
          if (r.endpointChanged) ctx.waitUntil(claimEndpoint(env, deviceId, sub.endpoint));
          return json(200, r.data);
        }
        case 'POST /api/unsubscribe': {
          const body = await readJsonBody(request);
          const deviceId = requireDeviceId(body);
          const removed = await deviceStub(env, deviceId).remove();
          return json(200, { ok: true, removed });
        }
        case 'POST /api/sync': {
          const body = await readJsonBody(request);
          const deviceId = requireDeviceId(body);
          if (body.pet != null && !isPlainObject(body.pet)) throw new HttpError(400, 'pet inválido.');
          if (body.species != null && !isPlainObject(body.species)) throw new HttpError(400, 'species inválido.');
          const input = {
            subscription: body.subscription ? validateSubscription(body.subscription, { allowHttp }) : null,
            pet: body.pet || null,
            species: body.species || null,
            settings: sanitizeSettings(body.settings),
            tz: validTimeZone(body.tz),
            sentAt: Number(body.sentAt),
            foreground: body.foreground === true,
          };
          const [r, vapid] = await Promise.all([deviceStub(env, deviceId).sync(deviceId, input), getVapid(env)]);
          if (r.endpointChanged && input.subscription) ctx.waitUntil(claimEndpoint(env, deviceId, input.subscription.endpoint));
          return json(200, { ...r.data, vapidPublicKey: vapid.publicKey });
        }
        case 'POST /api/test': {
          const body = await readJsonBody(request);
          const deviceId = requireDeviceId(body);
          const r = await deviceStub(env, deviceId).test();
          return json(r.status, r.data);
        }
        default: {
          const known = ['/api/health', '/api/vapid-public-key', '/api/subscribe', '/api/unsubscribe', '/api/sync', '/api/test'].includes(path);
          return json(known ? 405 : 404, { ok: false, error: known ? 'Método não permitido.' : 'Rota não encontrada.' });
        }
      }
    } catch (err) {
      if (err instanceof HttpError) return json(err.status, { ok: false, error: err.message, ...(err.extra || {}) });
      console.error(`[api] ${key}:`, err && (err.stack || err));
      return json(500, { ok: false, error: 'Erro interno do servidor.' });
    }
  },
};

function homePage(env) {
  const game = typeof env.GAME_URL === 'string' && /^https:\/\//.test(env.GAME_URL) ? env.GAME_URL : '';
  const link = game ? `<p><a href="${game.replace(/"/g, '&quot;')}">Abrir o jogo</a></p>` : '';
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>BichoVerso · servidor de avisos</title><style>body{font:18px/1.5 system-ui,sans-serif;margin:0;display:grid;place-items:center;min-height:100vh;background:#fff8ec;color:#1f2a44;text-align:center}main{padding:24px;max-width:28em}h1{font-size:1.4em}a{color:#1f2a44;font-weight:700}</style></head>
<body><main><h1>✅ O servidor de avisos do BichoVerso está funcionando</h1><p>Este endereço só manda as notificações do jogo. Não precisa abrir ele no celular.</p>${link}</main></body></html>`;
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
}

// ------------------------------------------------------------------------------------- Durable Objects

function newDevice(deviceId, t) {
  return {
    deviceId,
    createdAt: t,
    updatedAt: t,
    lastSyncAt: 0,
    subscription: null,
    pet: null,
    species: null,
    settings: {},
    tz: null,
    skewMs: 0,
    foregroundUntil: 0,
    queue: [],
    sentKeys: [],
    failures: 0,
    lastError: null,
    lastPushAt: 0,
    lastTestAt: 0,
    dead: [],
  };
}

function nextInfo(dev) {
  const n = dev.queue && dev.queue[0];
  return n ? { type: n.type, at: n.origAt ?? n.at, title: n.title } : null;
}

function pushOptions(severity) {
  return { TTL: PUSH_TTL_SEC, urgency: severity === 'danger' ? 'high' : 'normal' };
}

function isTransientError(err) {
  const c = err && err.statusCode;
  return !c || c === 429 || c >= 500;
}

export class Device extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.dev = null;
    ctx.blockConcurrencyWhile(async () => {
      this.dev = (await ctx.storage.get('dev')) || null;
    });
  }

  async persist() {
    const dev = this.dev;
    if (!dev) return;
    await this.ctx.storage.put('dev', dev);
    const last = Math.max(dev.lastSyncAt || 0, dev.updatedAt || 0, dev.createdAt || 0);
    let at = last + (dev.subscription ? IDLE_MAX_MS : IDLE_NO_SUB_MS) + 60e3; // clean-up time
    if (dev.subscription) for (const it of dev.queue) at = Math.min(at, it.holdUntil ?? it.at);
    await this.ctx.storage.setAlarm(Math.max(at, Date.now() + 1000));
  }

  async wipe() {
    this.dev = null;
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
  }

  recompute(t) {
    const dev = this.dev;
    if (!dev.pet || !dev.species) {
      dev.queue = [];
      return;
    }
    dev.queue = computeQueue({ sim, pet: dev.pet, species: dev.species, now: t, skewMs: dev.skewMs || 0, horizonMs: HORIZON_MS, sentKeys: dev.sentKeys, logger: console });
  }

  isDead(endpoint) {
    return !!(this.dev && Array.isArray(this.dev.dead) && this.dev.dead.includes(endpoint));
  }

  /** POST /api/subscribe */
  async subscribe(deviceId, sub) {
    const t = Date.now();
    if (this.isDead(sub.endpoint)) {
      return { status: 410, data: { ok: false, error: 'Esta inscrição de push expirou. Gere uma nova.', resubscribe: true } };
    }
    const prevEndpoint = this.dev?.subscription?.endpoint || null;
    const dev = (this.dev ||= newDevice(deviceId, t));
    dev.updatedAt = t;
    dev.subscription = sub;
    dev.failures = 0;
    dev.lastError = null;
    this.recompute(t);
    await this.persist();
    return { data: { ok: true, subscribed: true, scheduled: dev.queue.length, next: nextInfo(dev) }, endpointChanged: prevEndpoint !== sub.endpoint };
  }

  /** POST /api/sync (input already validated by the Worker). */
  async sync(deviceId, input) {
    const t = Date.now();
    let sub = input.subscription;
    let resubscribe = false;
    if (sub && this.isDead(sub.endpoint)) {
      sub = null;
      resubscribe = true;
    }
    if (!this.dev && !sub) {
      return { data: { ok: true, subscribed: false, resubscribe: true, scheduled: 0, next: null } };
    }
    const prevEndpoint = this.dev?.subscription?.endpoint || null;
    const dev = (this.dev ||= newDevice(deviceId, t));
    dev.updatedAt = t;
    if (sub && prevEndpoint !== sub.endpoint) {
      dev.subscription = sub;
      dev.failures = 0;
      dev.lastError = null;
    } else if (sub) {
      dev.subscription = sub;
    }
    dev.pet = input.pet;
    dev.species = input.species;
    dev.settings = input.settings || {};
    if (input.tz) dev.tz = input.tz;
    const skew = Number.isFinite(input.sentAt) ? input.sentAt - t : 0;
    dev.skewMs = Math.abs(skew) > 5000 && Math.abs(skew) < DAY ? skew : 0;
    dev.foregroundUntil = input.foreground ? t + FOREGROUND_MS : 0;
    dev.lastSyncAt = t;
    this.recompute(t);
    await this.persist();
    if (dev.lastError === 'vapid-mismatch') resubscribe = true;
    if (!dev.subscription) resubscribe = true;
    const data = { ok: true, subscribed: !!dev.subscription, scheduled: dev.queue.length, next: nextInfo(dev), foreground: !!input.foreground };
    if (resubscribe) data.resubscribe = true;
    return { data, endpointChanged: !!(sub && prevEndpoint !== sub.endpoint) };
  }

  /** POST /api/unsubscribe */
  async remove() {
    const had = !!this.dev;
    await this.wipe();
    return had;
  }

  /** Another device took over this push endpoint (game reinstalled with a new deviceId). */
  async release(endpoint) {
    if (this.dev?.subscription?.endpoint === endpoint) await this.wipe();
  }

  /** POST /api/test */
  async test() {
    const dev = this.dev;
    if (!dev || !dev.subscription) {
      return { status: 404, data: { ok: false, error: 'Este aparelho não está inscrito nas notificações. Desative e ative as notificações de novo.', resubscribe: true } };
    }
    const t = Date.now();
    if (dev.lastTestAt && t - dev.lastTestAt < TEST_MIN_INTERVAL_MS && t >= dev.lastTestAt) {
      return { status: 429, data: { ok: false, error: 'Calma! Espere alguns segundos antes de enviar outro teste.' } };
    }
    dev.lastTestAt = t;
    const name = typeof dev.pet?.name === 'string' && dev.pet.name.trim() ? dev.pet.name.trim().slice(0, 40) : '';
    const payload = {
      title: '🔔 Teste do BichoVerso',
      body: name ? `Tudo certo! É assim que você vai saber das novidades de ${name}.` : 'Tudo certo! As notificações estão funcionando.',
      tag: 'test',
      severity: 'info',
      url: './',
      petId: dev.pet?.id || null,
      at: t + (dev.skewMs || 0),
      count: 1,
    };
    const r = await this.deliver(payload, { TTL: 600, urgency: 'high' });
    await this.persist();
    if (r.ok) return { status: 200, data: { ok: true } };
    if (r.gone) return { status: 410, data: { ok: false, error: 'A inscrição expirou. Desative e ative as notificações de novo.', resubscribe: true } };
    if (r.statusCode === 401 || r.statusCode === 403) {
      return { status: 502, data: { ok: false, error: 'As chaves do servidor mudaram. Desative e ative as notificações de novo.', resubscribe: true } };
    }
    return { status: 502, data: { ok: false, error: `O serviço de notificações recusou o envio${r.statusCode ? ` (código ${r.statusCode})` : ''}. Tente de novo mais tarde.` } };
  }

  dropSubscription(reason) {
    const dev = this.dev;
    if (dev.subscription) {
      dev.dead = [...(dev.dead || []).filter((e) => e !== dev.subscription.endpoint), dev.subscription.endpoint].slice(-MAX_DEAD);
    }
    console.log(`[push] inscrição removida (${reason}) para ${dev.deviceId}`);
    dev.subscription = null;
    dev.queue = [];
    dev.lastError = reason;
  }

  async deliver(payload, options) {
    const dev = this.dev;
    const sub = dev && dev.subscription;
    if (!sub) return { ok: false, gone: true };
    try {
      const res = await sendPush(sub, JSON.stringify(payload), options, await getVapid(this.env));
      dev.lastPushAt = Date.now();
      dev.failures = 0;
      dev.lastError = null;
      return { ok: true, statusCode: res.statusCode };
    } catch (err) {
      if (isGoneError(err)) {
        if (this.dev?.subscription && this.dev.subscription.endpoint === sub.endpoint) this.dropSubscription(`push ${err.statusCode}`);
        return { ok: false, gone: true, statusCode: err.statusCode };
      }
      dev.failures = (dev.failures || 0) + 1;
      dev.lastError = err.statusCode === 401 || err.statusCode === 403 ? 'vapid-mismatch' : `push ${err.statusCode || err.code || 'erro'}`;
      console.warn(`[push] falha ao enviar para ${dev.deviceId}: ${err.statusCode || ''} ${err.body || err.message || err}`);
      return { ok: false, transient: isTransientError(err), statusCode: err.statusCode };
    }
  }

  /** Fires at the time of the next event (or at clean-up time). */
  async alarm() {
    const dev = this.dev;
    if (!dev) return;
    const t = Date.now();
    const idle = t - Math.max(dev.lastSyncAt || 0, dev.updatedAt || 0, dev.createdAt || 0);
    if ((!dev.subscription && idle > IDLE_NO_SUB_MS) || idle > IDLE_MAX_MS) {
      await this.wipe();
      return;
    }
    try {
      if (dev.subscription && dev.queue.length) {
        const { send } = takeDue(dev, t);
        const petId = dev.pet?.id || null;
        if (send.length > BURST_LIMIT) {
          const top = pickMostSevere(send);
          await this.deliver(buildPayload(top, petId, send.length - 1), pushOptions(top.severity));
        } else {
          for (const it of send) {
            const r = await this.deliver(buildPayload(it, petId), pushOptions(it.severity));
            if (r.gone) break;
            if (!r.ok && r.transient && (it.attempts || 0) + 1 < MAX_ATTEMPTS && this.dev?.subscription) {
              it.attempts = (it.attempts || 0) + 1;
              it.holdUntil = Date.now() + RETRY_DELAY_MS;
              dev.sentKeys = dev.sentKeys.filter((k) => k !== it.key);
              if (!dev.queue.some((q) => q.key === it.key)) dev.queue.push(it);
            }
          }
        }
      }
    } catch (err) {
      console.error('[alarm]', err && (err.stack || err));
    }
    if (this.dev) await this.persist();
  }
}

export class Endpoint extends DurableObject {
  async claim(deviceId) {
    const prev = (await this.ctx.storage.get('owner')) || null;
    if (prev !== deviceId) await this.ctx.storage.put('owner', deviceId);
    await this.ctx.storage.setAlarm(Date.now() + ENDPOINT_TTL_MS);
    return prev;
  }

  async alarm() {
    await this.ctx.storage.deleteAll();
  }
}

export class Keys extends DurableObject {
  async getKeys() {
    const have = await this.ctx.storage.get('vapid');
    if (have) return have;
    return this.ctx.blockConcurrencyWhile(async () => {
      let k = await this.ctx.storage.get('vapid');
      if (!k) {
        k = await generateVapidKeys();
        await this.ctx.storage.put('vapid', k);
      }
      return k;
    });
  }
}
