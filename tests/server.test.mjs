// BichoVerso server tests — run with: node tests/server.test.mjs   (exit code 1 on failure)
// Starts the app on random ports with an injected fake sendPush, a fake clock and temp DATA_DIRs.
// Uses tests/mocks/server-sim.js for deterministic scheduling tests and, when it exists, the real
// public/js/core/sim.js for an end-to-end scheduling check.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { createApp } = await import(pathToFileURL(path.join(ROOT, 'server', 'app.js')).href);
const sched = await import(pathToFileURL(path.join(ROOT, 'server', 'scheduler.js')).href);
const MOCK_SIM = path.join(ROOT, 'tests', 'mocks', 'server-sim.js');
const REAL_SIM = path.join(ROOT, 'public', 'js', 'core', 'sim.js');

const MIN = 60e3;
const HOUR = 60 * MIN;
const T0 = Date.UTC(2026, 11, 15, 12, 0, 0);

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

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'bv-server-test-'));
let tmpN = 0;
function tmpDir(name) {
  const d = path.join(tmpRoot, `${name}-${++tmpN}`);
  fs.mkdirSync(d, { recursive: true });
  return d;
}

const logs = [];
const logger = {
  info: (...a) => logs.push(['info', a.join(' ')]),
  warn: (...a) => logs.push(['warn', a.join(' ')]),
  error: (...a) => logs.push(['error', a.join(' ')]),
  log: (...a) => logs.push(['log', a.join(' ')]),
};

function b64url(buf) {
  return Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function makeSub(tag = crypto.randomBytes(6).toString('hex')) {
  const ecdh = crypto.createECDH('prime256v1');
  ecdh.generateKeys();
  return {
    endpoint: `https://push.example.test/send/${tag}`,
    expirationTime: null,
    keys: { p256dh: b64url(ecdh.getPublicKey()), auth: b64url(crypto.randomBytes(16)) },
  };
}

function fakePush() {
  const fp = {
    calls: [],
    fail: null, // (sub, payload) => statusCode | null
    sendPush: async (sub, payload, opts) => {
      const code = fp.fail ? fp.fail(sub, JSON.parse(payload)) : null;
      if (code) {
        const err = new Error(`fake push error ${code}`);
        err.statusCode = code;
        throw err;
      }
      fp.calls.push({ sub, payload: JSON.parse(payload), opts });
      return { statusCode: 201 };
    },
  };
  return fp;
}

function rawRequest(port, method, reqPath, { body, headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const data = body === undefined ? null : typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body);
    const req = http.request(
      { host: '127.0.0.1', port, method, path: reqPath, headers: { ...(data ? { 'Content-Length': Buffer.byteLength(data) } : {}), ...headers } },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const buf = Buffer.concat(chunks);
          let json = null;
          try {
            json = JSON.parse(buf.toString('utf8'));
          } catch {
            /* not json */
          }
          resolve({ status: res.statusCode, headers: res.headers, buf, text: buf.toString('utf8'), json });
        });
      },
    );
    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

async function startApp({ dataDir = tmpDir('data'), publicDir, simModule = MOCK_SIM, clock, push = fakePush(), env = {}, rateLimit = false } = {}) {
  const c = clock || { t: T0 };
  const app = await createApp({
    dataDir,
    publicDir,
    simModule,
    now: () => c.t,
    sendPush: push.sendPush,
    schedulerIntervalMs: 0,
    storeDebounceMs: 10,
    logger,
    env,
    ...(rateLimit ? {} : { rateLimit: false }),
  });
  const addr = await app.listen(0, '127.0.0.1');
  const port = addr.port;
  const api = (method, p, body, headers) => rawRequest(port, method, p, { body, headers });
  return { app, port, clock: c, push, api, dataDir };
}

function mockPet({ id = 'p1', name = 'Pipoca', hunger = 50, anchor = T0, testEvents, tzOffsetMin = -180 } = {}) {
  const pet = {
    v: 1,
    id,
    name,
    speciesId: 'capivara',
    alive: true,
    tzOffsetMin,
    clock: { scale: 1, anchorReal: anchor, anchorVirtual: anchor },
    simNow: anchor,
    stats: { hunger, thirst: 80, happiness: 80, health: 100, energy: 80, hygiene: 80 },
  };
  if (testEvents) pet.testEvents = testEvents;
  return pet;
}
const SPECIES = {
  id: 'capivara',
  name: 'Capivara',
  sci: 'Hydrochoerus hydrochaeris',
  cls: 'mammal',
  plan: 'quadruped',
  variant: 'rodent',
  colors: { body: '#8a5a34', belly: '#b07a4f', accent: '#5a3a20', eye: '#2a1a0a' },
  pattern: 'none',
  features: ['ears-round', 'tail-none'],
  size: 'large',
  diet: 'herbivore',
  habitat: 'wetland',
  region: 'América do Sul',
  nocturnal: false,
  metabolism: 1,
  lifespanDays: 21,
  status: 'LC',
  fact: 'É o maior roedor do mundo.',
};

// ------------------------------------------------------------------ fixtures for static tests
const fixtureParent = tmpDir('static');
const fixturePublic = path.join(fixtureParent, 'public');
const SECRET = 'TOP-SECRET-' + crypto.randomBytes(4).toString('hex');
fs.mkdirSync(path.join(fixturePublic, 'css'), { recursive: true });
fs.mkdirSync(path.join(fixturePublic, 'icons'), { recursive: true });
fs.mkdirSync(path.join(fixturePublic, 'js'), { recursive: true });
fs.writeFileSync(path.join(fixtureParent, 'secret.txt'), SECRET);
fs.writeFileSync(path.join(fixturePublic, '.env'), SECRET);
fs.writeFileSync(path.join(fixturePublic, 'index.html'), '<!doctype html><title>fixture-index</title>');
fs.copyFileSync(path.join(ROOT, 'public', 'sw.js'), path.join(fixturePublic, 'sw.js'));
const bigJs = 'export const data = [' + Array.from({ length: 400 }, (_, i) => `"item-${i}"`).join(',') + '];\n';
fs.writeFileSync(path.join(fixturePublic, 'js', 'app.js'), bigJs);
fs.writeFileSync(path.join(fixturePublic, 'manifest.webmanifest'), '{"name":"BichoVerso"}');
fs.writeFileSync(path.join(fixturePublic, 'icons', 'logo.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>');
fs.writeFileSync(
  path.join(fixturePublic, 'icons', 'icon-192.png'),
  Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010806000000', 'hex'),
);
fs.writeFileSync(path.join(fixturePublic, 'data.json'), '{"ok":true}');
fs.writeFileSync(path.join(fixturePublic, 'css', 'app.css'), 'body{margin:0}');

console.log('BichoVerso server tests');
console.log(`  real sim present: ${fs.existsSync(REAL_SIM) ? 'yes' : 'no (mock only)'}`);

// ------------------------------------------------------------------ static
{
  const s = await startApp({ publicDir: fixturePublic });
  const get = (p, headers) => rawRequest(s.port, 'GET', p, { headers });

  await test('static: index.html, MIME types and Cache-Control', async () => {
    let r = await get('/');
    assert.equal(r.status, 200);
    assert.match(r.headers['content-type'], /^text\/html/);
    assert.equal(r.headers['cache-control'], 'no-cache');
    assert.match(r.text, /fixture-index/);
    r = await get('/index.html');
    assert.equal(r.headers['cache-control'], 'no-cache');
    r = await get('/sw.js');
    assert.equal(r.status, 200);
    assert.match(r.headers['content-type'], /^text\/javascript/);
    assert.equal(r.headers['cache-control'], 'no-cache');
    r = await get('/manifest.webmanifest');
    assert.match(r.headers['content-type'], /^application\/manifest\+json/);
    assert.equal(r.headers['cache-control'], 'no-cache');
    const types = {
      '/js/app.js': /^text\/javascript/,
      '/icons/logo.svg': /^image\/svg\+xml/,
      '/icons/icon-192.png': /^image\/png/,
      '/data.json': /^application\/json/,
      '/css/app.css': /^text\/css/,
    };
    for (const [p, re] of Object.entries(types)) {
      r = await get(p);
      assert.equal(r.status, 200, p);
      assert.match(r.headers['content-type'], re, p);
    }
  });

  await test('static: gzip, ETag/304 and HEAD', async () => {
    let r = await get('/js/app.js', { 'Accept-Encoding': 'gzip, deflate' });
    assert.equal(r.headers['content-encoding'], 'gzip');
    assert.equal(zlib.gunzipSync(r.buf).toString('utf8'), bigJs);
    const etag = r.headers.etag;
    assert.ok(etag);
    r = await get('/js/app.js', { 'If-None-Match': etag });
    assert.equal(r.status, 304);
    r = await rawRequest(s.port, 'HEAD', '/js/app.js');
    assert.equal(r.status, 200);
    assert.equal(r.buf.length, 0);
    r = await get('/js/app.js');
    assert.equal(r.headers['content-encoding'], undefined);
    assert.equal(r.text, bigJs);
  });

  await test('static: path traversal and dotfiles are blocked', async () => {
    const attempts = [
      '/../secret.txt',
      '/%2e%2e/secret.txt',
      '/..%2fsecret.txt',
      '/%2e%2e%2fsecret.txt',
      '/css/../../secret.txt',
      '/css/%2e%2e/%2e%2e/secret.txt',
      '/..%5csecret.txt',
      '/%2e%2e%5csecret.txt',
      '/.env',
      '/%2eenv',
      '/%00/secret.txt',
      '/%E0%A4%A',
      '//secret.txt',
      '/....//secret.txt',
    ];
    for (const p of attempts) {
      const r = await get(p);
      assert.ok(!r.text.includes(SECRET), `leaked secret via ${p}`);
      if (p.includes('..') || p.includes('%2e%2e') || p.includes('.env') || p.includes('%2eenv') || p.includes('%00')) {
        assert.ok(r.status === 400 || r.status === 404, `${p} -> ${r.status}`);
      }
    }
  });

  await test('static: SPA fallback for routes, 404 for missing files, 405 for POST', async () => {
    let r = await get('/zoologico/123');
    assert.equal(r.status, 200);
    assert.match(r.text, /fixture-index/);
    r = await get('/js/nao-existe.js');
    assert.equal(r.status, 404);
    r = await rawRequest(s.port, 'POST', '/index.html', { body: 'x' });
    assert.equal(r.status, 405);
  });

  await s.app.close();
}

// ------------------------------------------------------------------ API basics
{
  const s = await startApp({ publicDir: fixturePublic });

  await test('api: health and VAPID public key', async () => {
    let r = await s.api('GET', '/api/health');
    assert.equal(r.status, 200);
    assert.equal(r.json.ok, true);
    assert.equal(r.headers['access-control-allow-origin'], '*');
    assert.equal(r.headers['cache-control'], 'no-store');
    r = await s.api('GET', '/api/vapid-public-key');
    assert.equal(r.status, 200);
    assert.match(r.json.publicKey, /^[A-Za-z0-9_-]{87}$/);
    assert.equal(r.json.publicKey, s.app.vapid.publicKey);
    assert.ok(fs.existsSync(path.join(s.dataDir, 'vapid.json')), 'generated keys persisted');
  });

  await test('api: CORS preflight', async () => {
    const r = await s.api('OPTIONS', '/api/sync', undefined, {
      Origin: 'https://claude.ai',
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'content-type',
    });
    assert.equal(r.status, 204);
    assert.equal(r.headers['access-control-allow-origin'], '*');
    assert.match(r.headers['access-control-allow-methods'], /POST/);
    assert.match(r.headers['access-control-allow-headers'], /Content-Type/i);
  });

  await test('api: validation, 404/405, invalid JSON and body limit', async () => {
    let r = await s.api('GET', '/api/nope');
    assert.equal(r.status, 404);
    assert.equal(r.json.ok, false);
    r = await s.api('GET', '/api/subscribe');
    assert.equal(r.status, 405);
    r = await s.api('POST', '/api/sync', '{not json', { 'Content-Type': 'application/json' });
    assert.equal(r.status, 400);
    r = await s.api('POST', '/api/sync', { deviceId: 'a b c', pet: null });
    assert.equal(r.status, 400);
    assert.match(r.json.error, /deviceId/);
    r = await s.api('POST', '/api/subscribe', { deviceId: 'd_ok', subscription: { endpoint: 'http://insecure.test/x', keys: {} } });
    assert.equal(r.status, 400);
    const sub = makeSub();
    r = await s.api('POST', '/api/subscribe', { deviceId: 'd_ok', subscription: { ...sub, keys: { ...sub.keys, p256dh: 'abc' } } });
    assert.equal(r.status, 400);
    r = await s.api('POST', '/api/sync', { deviceId: 'd_ok', pet: 'nope' });
    assert.equal(r.status, 400);
    const huge = JSON.stringify({ deviceId: 'd_ok', pet: { blob: 'x'.repeat(300 * 1024) } });
    r = await s.api('POST', '/api/sync', huge, { 'Content-Type': 'application/json' });
    assert.equal(r.status, 413);
    // text/plain bodies are accepted (client avoids CORS preflight)
    r = await s.api('POST', '/api/unsubscribe', JSON.stringify({ deviceId: 'd_ok' }), { 'Content-Type': 'text/plain;charset=UTF-8' });
    assert.equal(r.status, 200);
  });

  await s.app.close();
}

// ------------------------------------------------------------------ subscribe / sync / schedule / test / unsubscribe
{
  const s = await startApp({ publicDir: fixturePublic });
  const sub = makeSub('flow');
  const deviceId = 'd_flow01';
  const rate = 100 / (16 * HOUR); // mock: points per ms
  const hungryAt = T0 + Math.round(20 / rate); // 50 -> 30
  const starvingAt = T0 + Math.round(40 / rate); // 50 -> 10

  await test('flow: subscribe + sync schedules predicted events', async () => {
    let r = await s.api('POST', '/api/subscribe', { deviceId, subscription: sub });
    assert.equal(r.status, 200, r.text);
    assert.equal(r.json.ok, true);
    r = await s.api('POST', '/api/sync', {
      deviceId,
      pet: mockPet(),
      species: SPECIES,
      settings: { sound: true, quietHours: null },
      foreground: false,
      tz: 'America/Sao_Paulo',
      sentAt: T0,
    });
    assert.equal(r.status, 200, r.text);
    assert.equal(r.json.ok, true);
    assert.equal(r.json.subscribed, true);
    assert.equal(r.json.scheduled, 2);
    assert.equal(r.json.next.type, 'hungry');
    assert.ok(Math.abs(r.json.next.at - hungryAt) < 1000);
    assert.equal(r.json.vapidPublicKey, s.app.vapid.publicKey);
  });

  await test('flow: scheduler sends each event at the right (fake) time, once', async () => {
    s.clock.t = hungryAt - 60e3;
    assert.equal(await s.app.runScheduler(), 0);
    assert.equal(s.push.calls.length, 0);
    s.clock.t = hungryAt + 1000;
    assert.equal(await s.app.runScheduler(), 1);
    assert.equal(s.push.calls.length, 1);
    const c = s.push.calls[0];
    assert.equal(c.sub.endpoint, sub.endpoint);
    assert.deepEqual(
      { title: c.payload.title, tag: c.payload.tag, severity: c.payload.severity, url: c.payload.url, petId: c.payload.petId },
      { title: '🍽️ Com fome', tag: 'hungry', severity: 'warn', url: './', petId: 'p1' },
    );
    assert.match(c.payload.body, /Pipoca/);
    assert.equal(c.opts.TTL, 6 * 3600);
    assert.equal(c.opts.urgency, 'normal');
    assert.equal(await s.app.runScheduler(), 0, 'no duplicate');
    s.clock.t = starvingAt + 5000;
    assert.equal(await s.app.runScheduler(), 1);
    assert.equal(s.push.calls[1].payload.tag, 'starving');
    assert.equal(s.push.calls[1].opts.urgency, 'high');
  });

  await test('flow: re-sync does not re-queue events that were already sent', async () => {
    // client clock behind the server: the same predicted events come back; they must be deduped by type:vAt
    s.clock.t = T0 + 60e3;
    const r = await s.api('POST', '/api/sync', { deviceId, pet: mockPet(), species: SPECIES, foreground: false });
    assert.equal(r.json.scheduled, 0, JSON.stringify(s.app.store.get(deviceId).queue));
  });

  await test('flow: test push, rate limit and unsubscribe', async () => {
    const before = s.push.calls.length;
    let r = await s.api('POST', '/api/test', { deviceId });
    assert.equal(r.status, 200, r.text);
    assert.equal(s.push.calls.length, before + 1);
    const p = s.push.calls.at(-1);
    assert.equal(p.payload.title, '🔔 Teste do BichoVerso');
    assert.match(p.payload.body, /Pipoca/);
    r = await s.api('POST', '/api/test', { deviceId });
    assert.equal(r.status, 429);
    r = await s.api('POST', '/api/unsubscribe', { deviceId });
    assert.equal(r.json.removed, true);
    s.clock.t += 10e3;
    r = await s.api('POST', '/api/test', { deviceId });
    assert.equal(r.status, 404);
    assert.equal(r.json.resubscribe, true);
  });

  await test('flow: sync recreates an unknown device from the included subscription (self-heal)', async () => {
    let r = await s.api('POST', '/api/sync', { deviceId: 'd_heal1', pet: mockPet(), species: SPECIES, foreground: false });
    assert.equal(r.json.subscribed, false);
    assert.equal(r.json.resubscribe, true);
    assert.equal(s.app.store.get('d_heal1'), null);
    r = await s.api('POST', '/api/sync', {
      deviceId: 'd_heal1',
      pet: mockPet({ hunger: 90 }),
      species: SPECIES,
      foreground: false,
      subscription: makeSub('heal'),
    });
    assert.equal(r.json.subscribed, true);
    assert.equal(r.json.resubscribe, undefined);
    assert.ok(s.app.store.get('d_heal1').subscription);
  });

  await test('flow: the same endpoint belongs to one device only', async () => {
    const shared = makeSub('shared');
    await s.api('POST', '/api/subscribe', { deviceId: 'd_old01', subscription: shared });
    await s.api('POST', '/api/subscribe', { deviceId: 'd_new01', subscription: shared });
    assert.equal(s.app.store.get('d_old01'), null);
    assert.ok(s.app.store.get('d_new01'));
  });

  await test('flow: client clock skew is compensated', async () => {
    const skew = 10 * MIN; // client clock 10 min ahead of the server
    const dev = 'd_skew01';
    const at = T0 + HOUR + skew; // client-clock time of the event
    s.clock.t = T0;
    await s.api('POST', '/api/subscribe', { deviceId: dev, subscription: makeSub('skew') });
    const r = await s.api('POST', '/api/sync', {
      deviceId: dev,
      pet: mockPet({ testEvents: [{ type: 'bored', at }] }),
      species: SPECIES,
      foreground: false,
      sentAt: T0 + skew,
    });
    assert.equal(r.json.scheduled, 1);
    assert.equal(r.json.next.at, at, 'reported in client clock');
    assert.equal(s.app.store.get(dev).queue[0].at, T0 + HOUR, 'queued in server clock');
  });

  await s.app.close();
}

// ------------------------------------------------------------------ foreground, bursts, staleness, quiet hours, errors
{
  const s = await startApp({ publicDir: fixturePublic });
  async function setup(deviceId, testEvents, extra = {}) {
    await s.api('POST', '/api/subscribe', { deviceId, subscription: makeSub(deviceId) });
    const r = await s.api('POST', '/api/sync', {
      deviceId,
      pet: mockPet({ id: `pet-${deviceId}`, testEvents }),
      species: SPECIES,
      foreground: false,
      ...extra,
    });
    assert.equal(r.status, 200, r.text);
    return r.json;
  }
  const callsFor = (deviceId) => s.push.calls.filter((c) => c.sub.endpoint.endsWith(`/${deviceId}`));

  await test('foreground: pushes are held back while the app reports foreground (and not burst later)', async () => {
    s.clock.t = T0;
    const j = await setup('d_fg0001', [
      { type: 'hungry', at: T0 + 30e3, severity: 'warn' },
      { type: 'bored', at: T0 + 200e3 },
    ], { foreground: true });
    assert.equal(j.scheduled, 2);
    s.clock.t = T0 + 31e3;
    await s.app.runScheduler();
    assert.equal(callsFor('d_fg0001').length, 0, 'suppressed in foreground');
    s.clock.t = T0 + 201e3; // heartbeat (90 s) expired
    await s.app.runScheduler();
    const calls = callsFor('d_fg0001');
    assert.equal(calls.length, 1);
    assert.equal(calls[0].payload.tag, 'bored');
    s.clock.t = T0 + 400e3;
    await s.app.runScheduler();
    assert.equal(callsFor('d_fg0001').length, 1);
  });

  await test('foreground: a sync with foreground:false releases immediately', async () => {
    s.clock.t = T0;
    await setup('d_fg0002', [{ type: 'tired', at: T0 + 20e3 }], { foreground: true });
    assert.ok(s.app.store.get('d_fg0002').foregroundUntil > s.clock.t);
    await s.api('POST', '/api/sync', {
      deviceId: 'd_fg0002',
      pet: mockPet({ id: 'pet-d_fg0002', testEvents: [{ type: 'tired', at: T0 + 20e3 }] }),
      species: SPECIES,
      foreground: false,
    });
    assert.equal(s.app.store.get('d_fg0002').foregroundUntil, 0);
    s.clock.t = T0 + 21e3;
    await s.app.runScheduler();
    assert.equal(callsFor('d_fg0002').length, 1);
  });

  await test('burst: more than 3 due events collapse into the most severe + "e mais N novidades"', async () => {
    s.clock.t = T0;
    await setup('d_burst1', [
      { type: 'pooped', at: T0 + 60e3, severity: 'info', title: 'Cocô', body: 'Fez cocô.' },
      { type: 'hungry', at: T0 + 60e3, severity: 'warn' },
      { type: 'critical', at: T0 + 60e3, severity: 'danger', title: '🚨 Crítico', body: 'Pipoca está mal.' },
      { type: 'dirty', at: T0 + 60e3, severity: 'info' },
      { type: 'thirsty', at: T0 + 60e3, severity: 'warn' },
    ]);
    s.clock.t = T0 + 61e3;
    await s.app.runScheduler();
    const calls = callsFor('d_burst1');
    assert.equal(calls.length, 1);
    assert.equal(calls[0].payload.title, '🚨 Crítico');
    assert.match(calls[0].payload.body, /^Pipoca está mal\..*e mais 4 novidades/);
    assert.equal(calls[0].payload.count, 5);
    assert.equal(calls[0].opts.urgency, 'high');
    s.clock.t = T0 + 120e3;
    await s.app.runScheduler();
    assert.equal(callsFor('d_burst1').length, 1);
  });

  await test('burst: 3 due events are sent individually', async () => {
    s.clock.t = T0;
    await setup('d_burst2', [
      { type: 'hungry', at: T0 + 60e3, severity: 'warn' },
      { type: 'thirsty', at: T0 + 61e3, severity: 'warn' },
      { type: 'bored', at: T0 + 62e3 },
    ]);
    s.clock.t = T0 + 63e3;
    await s.app.runScheduler();
    assert.deepEqual(callsFor('d_burst2').map((c) => c.payload.tag), ['hungry', 'thirsty', 'bored']);
  });

  await test('stale: events older than 30 min are skipped, except died/graduated', async () => {
    s.clock.t = T0;
    await setup('d_stale1', [
      { type: 'hungry', at: T0 + 60e3, severity: 'warn' },
      { type: 'died', at: T0 + 120e3, severity: 'danger', title: '🕊️ Partiu' },
    ]);
    s.clock.t = T0 + 2 * HOUR;
    await s.app.runScheduler();
    assert.deepEqual(callsFor('d_stale1').map((c) => c.payload.tag), ['died']);
  });

  await test('quiet hours: non-danger events wait until the end, danger goes through', async () => {
    const t21 = Date.UTC(2026, 11, 15, 21, 0);
    const t23 = Date.UTC(2026, 11, 15, 23, 0);
    const t07 = Date.UTC(2026, 11, 16, 7, 0);
    s.clock.t = t21;
    await setup(
      'd_quiet1',
      [
        { type: 'fell_asleep', at: t23, severity: 'info' },
        { type: 'critical', at: t23 + 30 * MIN, severity: 'danger' },
      ],
      { settings: { quietHours: { start: 22, end: 7 } }, tz: 'UTC' },
    );
    s.clock.t = t23 + MIN;
    await s.app.runScheduler();
    assert.equal(callsFor('d_quiet1').length, 0, 'held');
    s.clock.t = t23 + 31 * MIN;
    await s.app.runScheduler();
    assert.deepEqual(callsFor('d_quiet1').map((c) => c.payload.tag), ['critical']);
    s.clock.t = t07 - MIN;
    await s.app.runScheduler();
    assert.equal(callsFor('d_quiet1').length, 1);
    s.clock.t = t07 + 30e3;
    await s.app.runScheduler();
    assert.deepEqual(callsFor('d_quiet1').map((c) => c.payload.tag), ['critical', 'fell_asleep']);
  });

  await test('quiet hours helpers: time zones and "HH:MM" strings', () => {
    const t = Date.UTC(2026, 11, 16, 2, 0); // 23:00 in São Paulo (UTC-3)
    assert.equal(sched.localMinutes(t, 'America/Sao_Paulo'), 23 * 60);
    assert.equal(sched.localMinutes(t, null, -180), 23 * 60);
    assert.equal(sched.quietRelease(t, { start: '22:30', end: '07:00' }, 'America/Sao_Paulo'), Date.UTC(2026, 11, 16, 10, 0));
    assert.equal(sched.quietRelease(t, { start: 8, end: 20 }, 'America/Sao_Paulo'), null);
    assert.equal(sched.quietRelease(t, { start: 8, end: 8 }, 'UTC'), null);
  });

  await test('push 410: subscription is removed and its endpoint refused until a new one is made', async () => {
    s.clock.t = T0;
    const sub = makeSub('gone01');
    await s.api('POST', '/api/subscribe', { deviceId: 'd_gone01', subscription: sub });
    await s.api('POST', '/api/sync', {
      deviceId: 'd_gone01',
      pet: mockPet({ testEvents: [{ type: 'hungry', at: T0 + 60e3 }, { type: 'bored', at: T0 + 2 * HOUR }] }),
      species: SPECIES,
      foreground: false,
    });
    s.push.fail = (sb) => (sb.endpoint === sub.endpoint ? 410 : null);
    s.clock.t = T0 + 61e3;
    await s.app.runScheduler();
    s.push.fail = null;
    const dev = s.app.store.get('d_gone01');
    assert.equal(dev.subscription, null);
    assert.equal(dev.queue.length, 0);
    let r = await s.api('POST', '/api/sync', {
      deviceId: 'd_gone01',
      pet: mockPet(),
      species: SPECIES,
      foreground: false,
      subscription: sub,
    });
    assert.equal(r.json.subscribed, false);
    assert.equal(r.json.resubscribe, true);
    r = await s.api('POST', '/api/subscribe', { deviceId: 'd_gone01', subscription: sub });
    assert.equal(r.status, 410);
    r = await s.api('POST', '/api/subscribe', { deviceId: 'd_gone01', subscription: makeSub('gone01-new') });
    assert.equal(r.status, 200);
    // /api/test with a 404 from the push service
    s.push.fail = () => 404;
    s.clock.t += 60e3;
    r = await s.api('POST', '/api/test', { deviceId: 'd_gone01' });
    s.push.fail = null;
    assert.equal(r.status, 410);
    assert.equal(r.json.resubscribe, true);
    assert.equal(s.app.store.get('d_gone01').subscription, null);
  });

  await test('push 5xx: transient failures are retried later', async () => {
    s.clock.t = T0;
    await setup('d_retry1', [{ type: 'thirsty', at: T0 + 60e3, severity: 'warn' }]);
    let fails = 1;
    s.push.fail = (sb) => (sb.endpoint.endsWith('/d_retry1') && fails-- > 0 ? 503 : null);
    s.clock.t = T0 + 61e3;
    await s.app.runScheduler();
    assert.equal(callsFor('d_retry1').length, 0);
    s.clock.t = T0 + 61e3 + 61e3;
    await s.app.runScheduler();
    s.push.fail = null;
    assert.deepEqual(callsFor('d_retry1').map((c) => c.payload.tag), ['thirsty']);
  });

  await s.app.close();
}

// ------------------------------------------------------------------ persistence
await test('persistence: devices, queue, sent keys and VAPID keys survive a restart', async () => {
  const dataDir = tmpDir('persist');
  const clock = { t: T0 };
  const a = await startApp({ dataDir, clock, publicDir: fixturePublic });
  await a.api('POST', '/api/subscribe', { deviceId: 'd_keep01', subscription: makeSub('keep') });
  await a.api('POST', '/api/sync', {
    deviceId: 'd_keep01',
    pet: mockPet({ testEvents: [{ type: 'hungry', at: T0 + 60e3 }, { type: 'sick', at: T0 + HOUR, severity: 'danger' }] }),
    species: SPECIES,
    foreground: false,
  });
  clock.t = T0 + 61e3;
  await a.app.runScheduler();
  assert.equal(a.push.calls.length, 1);
  const key = a.app.vapid.publicKey;
  await a.app.close();
  const saved = JSON.parse(fs.readFileSync(path.join(dataDir, 'store.json'), 'utf8'));
  assert.ok(saved.devices.d_keep01);

  const b = await startApp({ dataDir, clock, publicDir: fixturePublic });
  assert.equal(b.app.vapid.publicKey, key, 'same VAPID key');
  const dev = b.app.store.get('d_keep01');
  assert.ok(dev && dev.subscription);
  assert.equal(dev.queue.length, 1);
  assert.equal(dev.queue[0].type, 'sick');
  assert.ok(dev.sentKeys.length >= 1);
  clock.t = T0 + HOUR + 1000;
  await b.app.runScheduler();
  assert.deepEqual(b.push.calls.map((c) => c.payload.tag), ['sick']);
  await b.app.close();
});

await test('persistence: a corrupt store file is moved aside and the server starts empty', async () => {
  const dataDir = tmpDir('corrupt');
  fs.writeFileSync(path.join(dataDir, 'store.json'), '{"devices": {broken');
  const s = await startApp({ dataDir, publicDir: fixturePublic });
  assert.equal(s.app.store.size, 0);
  const r = await s.api('GET', '/api/health');
  assert.equal(r.json.ok, true);
  assert.ok(fs.readdirSync(dataDir).some((f) => f.startsWith('store.json.corrupt-')));
  await s.app.close();
});

await test('config: VAPID keys from env, SIM_MODULE env and default public dir', async () => {
  const keys = sched && (await import(pathToFileURL(path.join(ROOT, 'server', 'push.js')).href)).generateVapidKeys();
  const s = await startApp({
    simModule: undefined,
    env: { VAPID_PUBLIC_KEY: keys.publicKey, VAPID_PRIVATE_KEY: keys.privateKey, VAPID_SUBJECT: 'mailto:dono@example.org', SIM_MODULE: MOCK_SIM },
  });
  assert.equal(s.app.vapid.publicKey, keys.publicKey);
  assert.equal(s.app.vapid.subject, 'mailto:dono@example.org');
  assert.equal(s.app.vapid.source, 'env');
  assert.ok(!fs.existsSync(path.join(s.dataDir, 'vapid.json')));
  assert.equal(s.app.publicDir, path.join(ROOT, 'public'));
  await s.api('POST', '/api/subscribe', { deviceId: 'd_env001', subscription: makeSub() });
  const r = await s.api('POST', '/api/sync', {
    deviceId: 'd_env001',
    pet: mockPet({ testEvents: [{ type: 'grew', at: T0 + 5e3 }] }),
    species: SPECIES,
  });
  assert.equal(r.json.scheduled, 1, 'mock sim loaded through SIM_MODULE');
  await s.app.close();
});

await test('sim missing: sync still answers (with a warning) and nothing crashes', async () => {
  const s = await startApp({ simModule: path.join(tmpRoot, 'nao-existe', 'sim.js'), publicDir: fixturePublic });
  await s.api('POST', '/api/subscribe', { deviceId: 'd_nosim1', subscription: makeSub() });
  const r = await s.api('POST', '/api/sync', { deviceId: 'd_nosim1', pet: mockPet(), species: SPECIES });
  assert.equal(r.status, 200);
  assert.equal(r.json.ok, true);
  assert.equal(r.json.scheduled, 0);
  assert.ok(r.json.warning);
  assert.ok(logs.some(([lvl, msg]) => lvl === 'error' && /simulação/.test(msg)));
  await s.app.close();
});

// ------------------------------------------------------------------ real sim (end to end)
if (fs.existsSync(REAL_SIM)) {
  await test('real sim: a hungry pet produces pushes at the predicted times', async () => {
    const sim = await import(pathToFileURL(REAL_SIM).href);
    const created = sim.createPet({ species: SPECIES, name: 'Pipoca', now: T0, seed: 12345, timeScale: 1, tzOffsetMin: -180 });
    const pet0 = created && created.state ? created.state : created;
    const pet = sim.tick(pet0, T0 + 5 * MIN, SPECIES).state;
    const syncAt = T0 + 5 * MIN;
    const expected = sim.predictEvents(pet, SPECIES, syncAt, 3 * 24 * HOUR).filter((e) => e.notify);
    assert.ok(expected.length > 0, 'real predictEvents returned events');
    assert.ok(expected.some((e) => e.type === 'hungry' || e.type === 'thirsty'), `types: ${expected.map((e) => e.type)}`);

    const clock = { t: syncAt };
    const s = await startApp({ simModule: REAL_SIM, clock, publicDir: fixturePublic });
    await s.api('POST', '/api/subscribe', { deviceId: 'd_real01', subscription: makeSub('real') });
    const r = await s.api('POST', '/api/sync', {
      deviceId: 'd_real01',
      pet,
      species: SPECIES,
      settings: { quietHours: null },
      foreground: false,
      tz: 'America/Sao_Paulo',
      sentAt: syncAt,
    });
    assert.equal(r.status, 200, r.text);
    assert.ok(r.json.scheduled > 0);
    const first = expected[0];
    assert.equal(r.json.next.type, first.type);
    assert.equal(r.json.next.at, first.at);

    clock.t = first.at - 1000;
    await s.app.runScheduler();
    assert.equal(s.push.calls.length, 0, 'nothing before the first event');
    clock.t = first.at + 1000;
    await s.app.runScheduler();
    const sameTime = expected.filter((e) => e.at <= first.at + 1000);
    assert.ok(s.push.calls.length >= 1);
    const p = s.push.calls[0].payload;
    if (sameTime.length <= 3) {
      assert.equal(p.title, first.title);
      assert.equal(p.body, first.body);
      assert.equal(p.tag, first.type);
    }
    assert.equal(p.petId, pet.id);

    // walk the clock through the first 24 h: every predicted event is handled exactly once, in order
    const dayEnd = syncAt + 24 * HOUR;
    for (let t = first.at + 15e3; t <= dayEnd; t += 15e3) {
      clock.t = t;
      await s.app.runScheduler();
    }
    const tags = s.push.calls.map((c) => c.payload.tag);
    const expectedDay = expected.filter((e) => e.at <= dayEnd);
    assert.ok(tags.length >= 1 && tags.length <= expectedDay.length, `sent ${tags.length} of ${expectedDay.length}`);
    assert.equal(new Set(s.app.store.get('d_real01').sentKeys).size, s.app.store.get('d_real01').sentKeys.length);
    console.log(`    (real sim: ${expected.length} events in 3 days; ${tags.length} pushes in the first 24 h: ${tags.join(', ')})`);
    await s.app.close();
  });
} else {
  console.log('  - real sim test skipped (public/js/core/sim.js not found)');
}

// ------------------------------------------------------------------ public deployment hardening
await test('public: VAPID keys derived from VAPID_SEED are stable across restarts and valid for web-push', async () => {
  const seed = 'semente-de-teste-1234567890abcdef';
  const a = await startApp({ env: { VAPID_SEED: seed } });
  const b = await startApp({ env: { VAPID_SEED: seed } });
  assert.equal(a.app.vapid.source, 'seed');
  assert.equal(a.app.vapid.publicKey, b.app.vapid.publicKey);
  assert.ok(!fs.existsSync(path.join(a.dataDir, 'vapid.json')), 'nothing written to disk');
  const pk = await s_get(a.port, '/api/vapid-public-key');
  assert.equal(pk.json.publicKey, a.app.vapid.publicKey);
  try {
    const wp = (await import(pathToFileURL(path.join(ROOT, 'server', 'node_modules', 'web-push', 'src', 'index.js')).href)).default;
    const details = wp.generateRequestDetails(makeSub(), 'oi', {
      vapidDetails: { subject: 'mailto:a@example.org', publicKey: a.app.vapid.publicKey, privateKey: a.app.vapid.privateKey },
    });
    assert.match(String(details.headers.Authorization), /^vapid t=/);
  } catch (err) {
    if (err.code !== 'ERR_MODULE_NOT_FOUND') throw err;
  }
  await a.app.close();
  await b.app.close();
});

async function s_get(port, p, headers = {}) {
  return rawRequest(port, 'GET', p, { headers });
}

await test('public: /api is rate limited per client IP (right-most X-Forwarded-For)', async () => {
  const s = await startApp({ env: { RATE_LIMIT_PER_MIN: '5' }, rateLimit: true });
  const h1 = { 'X-Forwarded-For': '9.9.9.9, 1.1.1.1' };
  for (let i = 0; i < 5; i++) assert.equal((await s_get(s.port, '/api/health', h1)).status, 200);
  const blocked = await s_get(s.port, '/api/health', h1);
  assert.equal(blocked.status, 429);
  assert.ok(Number(blocked.headers['retry-after']) >= 1);
  assert.equal((await s_get(s.port, '/api/health', { 'X-Forwarded-For': '9.9.9.9, 2.2.2.2' })).status, 200, 'other IP has its own bucket');
  assert.equal((await s_get(s.port, '/index.html', h1)).status, 200, 'static files are not limited');
  s.clock.t += 60e3; // a minute later the bucket refilled
  assert.equal((await s_get(s.port, '/api/health', h1)).status, 200);
  await s.app.close();
});

await test('public: security headers, CSP on the game, absolute og:image/og:url from PUBLIC_URL', async () => {
  const s = await startApp({ env: { PUBLIC_URL: 'https://bicho.example.org/' } });
  const r = await s_get(s.port, '/', { 'X-Forwarded-Proto': 'https' });
  assert.equal(r.status, 200);
  assert.match(String(r.headers['content-security-policy']), /script-src 'self'/);
  assert.equal(r.headers['x-frame-options'], 'SAMEORIGIN');
  assert.equal(r.headers['x-content-type-options'], 'nosniff');
  assert.ok(r.headers['strict-transport-security']);
  const html = r.text;
  const og = html.match(/<meta\s+property="og:image"\s+content="([^"]*)"/);
  if (og) assert.ok(og[1].startsWith('https://bicho.example.org/'), og[1]);
  const gz = await s_get(s.port, '/', { 'Accept-Encoding': 'gzip' });
  assert.equal(zlib.gunzipSync(gz.buf).toString('utf8'), html, 'gzip variant has the same transformed html');
  const gal = await s_get(s.port, '/render-gallery.html');
  if (gal.status === 200) assert.equal(gal.headers['content-security-policy'], undefined, 'dev gallery exempt');
  const api = await s_get(s.port, '/api/health');
  assert.equal(api.headers['x-content-type-options'], 'nosniff');
  await s.app.close();
});

await test('public: the page default notification server (meant for GitHub Pages) is blanked by this server', async () => {
  const pub = tmpDir('pub');
  fs.writeFileSync(
    path.join(pub, 'index.html'),
    '<!DOCTYPE html><html><head><meta name="bichoverso-server" content="https://bichoverso.exemplo.workers.dev"></head><body>oi</body></html>',
  );
  const s = await startApp({ publicDir: pub });
  const r = await s_get(s.port, '/');
  assert.equal(r.status, 200);
  assert.match(r.text, /<meta name="bichoverso-server" content="">/);
  assert.doesNotMatch(r.text, /workers\.dev/);
  const real = fs.readFileSync(path.join(ROOT, "public", "index.html"), 'utf8');
  assert.match(real, /<meta name="bichoverso-server" content="[^"]*">/, 'public/index.html has the meta tag');
  await s.app.close();
});

await test('public: devices that stop playing for 45 days are pruned', async () => {
  const s = await startApp();
  await s.api('POST', '/api/subscribe', { deviceId: 'd_old001', subscription: makeSub() });
  s.clock.t += 10 * 24 * HOUR;
  await s.api('POST', '/api/subscribe', { deviceId: 'd_new001', subscription: makeSub() });
  s.clock.t += 40 * 24 * HOUR;
  assert.equal(s.app.pruneDevices(), 1);
  assert.equal(s.app.store.get('d_old001'), null);
  assert.ok(s.app.store.get('d_new001'));
  await s.app.close();
});

// ------------------------------------------------------------------ done
fs.rmSync(tmpRoot, { recursive: true, force: true });
console.log(`\n${passed} passed, ${failed} failed`);
if (failed) {
  const errs = logs.filter(([l]) => l === 'error').slice(-10);
  if (errs.length) console.log('last server errors:\n' + errs.map(([, m]) => '  ' + m).join('\n'));
}
process.exit(failed ? 1 : 0);
