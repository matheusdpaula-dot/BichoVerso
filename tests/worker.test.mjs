// Tests for the Cloudflare Workers notification server (worker/).
//   node tests/worker.test.mjs
// Part 1 always runs: Web Push encryption + VAPID signature, checked against the web-push / http_ece libraries
//         (needs `npm ci` in server/).
// Part 2 runs the real Worker locally in workerd (Cloudflare's runtime) through wrangler (needs `npm install`
//         in tools/), with a fake push service that decrypts what it receives. Skipped when wrangler is missing.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import http from 'node:http';
import nodeCrypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { encryptPayload, generateVapidKeys, vapidAuthorization, sendPush, b64urlEncode, b64urlDecode } from '../worker/webpush.js';
import * as sim from '../public/js/core/sim.js';
import { getSpecies } from '../public/js/data/species.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const requireServer = createRequire(path.join(ROOT, 'server', 'package.json'));
const ece = requireServer('http_ece');

let passed = 0;
let failed = 0;
function check(name, ok, info = '') {
  if (ok) passed++;
  else failed++;
  console.log(`${ok ? '  ok ' : 'FAIL '} ${name}${!ok && info ? ` — ${info}` : ''}`);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function browserKeys() {
  const ecdh = nodeCrypto.createECDH('prime256v1');
  ecdh.generateKeys();
  const auth = nodeCrypto.randomBytes(16);
  return { ecdh, auth, keys: { p256dh: b64urlEncode(ecdh.getPublicKey()), auth: b64urlEncode(auth) } };
}
const decrypt = (body, b) => ece.decrypt(Buffer.from(body), { version: 'aes128gcm', privateKey: b.ecdh, authSecret: b.auth }).toString('utf8');

function verifyJwt(authorization, expectedKey) {
  const m = /^vapid t=([^,]+), k=(.+)$/.exec(authorization || '');
  if (!m) return { ok: false };
  const [h, c, s] = m[1].split('.');
  const raw = Buffer.from(b64urlDecode(m[2]));
  const pub = nodeCrypto.createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: b64urlEncode(raw.subarray(1, 33)), y: b64urlEncode(raw.subarray(33)) }, format: 'jwk' });
  const ok = nodeCrypto.verify('sha256', Buffer.from(`${h}.${c}`), { key: pub, dsaEncoding: 'ieee-p1363' }, Buffer.from(b64urlDecode(s)));
  return { ok: ok && (!expectedKey || m[2] === expectedKey), claims: JSON.parse(Buffer.from(b64urlDecode(c)).toString()), key: m[2] };
}

// ------------------------------------------------------------------ part 1: crypto
console.log('\n# Web Push (WebCrypto) — worker/webpush.js');
{
  const b = browserKeys();
  const sub = { endpoint: 'https://push.example.com/x', keys: b.keys };
  for (const msg of ['{"title":"🐣 Nasceu!","body":"Olá, mundo"}', 'a'.repeat(3900)]) {
    const body = await encryptPayload(sub, msg);
    check(`aes128gcm decifra com http_ece (${msg.length} bytes)`, decrypt(body, b) === msg);
  }
  const salt = new Uint8Array(16).fill(7);
  const asKeyPair = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const a1 = await encryptPayload(sub, 'igual', { salt, asKeyPair });
  const a2 = await encryptPayload(sub, 'igual', { salt, asKeyPair });
  check('mesma chave e sal → mesmo resultado (determinístico)', Buffer.compare(Buffer.from(a1), Buffer.from(a2)) === 0);
  check('cabeçalho: sal, rs=4096, keyid de 65 bytes', Buffer.from(a1.subarray(0, 16)).equals(Buffer.from(salt)) && new DataView(a1.buffer).getUint32(16) === 4096 && a1[20] === 65);
  let threw = false;
  try {
    await encryptPayload(sub, 'x'.repeat(4000));
  } catch {
    threw = true;
  }
  check('payload grande demais é recusado', threw);

  const v = await generateVapidKeys();
  check('chave pública VAPID tem 65 bytes', b64urlDecode(v.publicKey).length === 65 && b64urlDecode(v.publicKey)[0] === 4);
  const auth = await vapidAuthorization('https://web.push.apple.com/abc/def', { ...v, subject: 'https://example.com/jogo/' });
  const j = verifyJwt(auth, v.publicKey);
  check('JWT VAPID com assinatura ES256 válida', j.ok);
  check('JWT: aud = origem do endpoint, sub, exp ≤ 24 h', j.claims.aud === 'https://web.push.apple.com' && j.claims.sub === 'https://example.com/jogo/' && j.claims.exp - Date.now() / 1000 <= 86400 && j.claims.exp > Date.now() / 1000);
  const webpush = requireServer('web-push');
  const ref = webpush.getVapidHeaders('https://web.push.apple.com', 'https://example.com/jogo/', v.publicKey, b64urlEncode(b64urlDecode(v.privateJwk.d)), 'aes128gcm');
  const jr = verifyJwt(ref.Authorization, v.publicKey);
  check('a mesma chave assina igual à biblioteca web-push (mesma chave pública)', jr.ok && jr.key === j.key);

  // sendPush status handling with a fake fetch
  const mk = (status) => async () => new Response('x', { status });
  const okRes = await sendPush(sub, 'oi', {}, { ...v, subject: 'https://e.com/' }, mk(201));
  check('sendPush: 201 → ok', okRes.statusCode === 201);
  for (const st of [410, 404, 403, 429, 500]) {
    let code = null;
    try {
      await sendPush(sub, 'oi', {}, { ...v, subject: 'https://e.com/' }, mk(st));
    } catch (e) {
      code = e.statusCode;
    }
    check(`sendPush: ${st} → erro com statusCode ${st}`, code === st);
  }
  let net = null;
  try {
    await sendPush(sub, 'oi', {}, { ...v, subject: 'https://e.com/' }, async () => {
      throw new Error('offline');
    });
  } catch (e) {
    net = e;
  }
  check('sendPush: falha de rede → erro sem statusCode (tentar de novo)', net && !net.statusCode && net.code === 'network');
}

// ------------------------------------------------------------------ part 2: the real Worker in workerd
const wranglerBin = path.join(ROOT, 'tools', 'node_modules', '.bin', process.platform === 'win32' ? 'wrangler.cmd' : 'wrangler');
if (!fs.existsSync(wranglerBin)) {
  console.log('\n# Worker local: PULADO (rode `npm install` em tools/ para instalar o wrangler)');
} else {
  console.log('\n# Worker local (workerd via wrangler dev)');
  // fake push service
  const received = [];
  const pushSrv = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const status = req.url.includes('/gone') ? 410 : 201;
      received.push({ url: req.url, headers: req.headers, body: Buffer.concat(chunks), status, at: Date.now() });
      res.writeHead(status);
      res.end();
    });
  });
  await new Promise((r) => pushSrv.listen(0, '127.0.0.1', r));
  const pushBase = `http://127.0.0.1:${pushSrv.address().port}`;

  const persist = fs.mkdtempSync(path.join(os.tmpdir(), 'bv-worker-'));
  const port = 8800 + Math.floor(Math.random() * 500);
  let logs = '';
  const startWorker = () =>
    new Promise((resolve, reject) => {
      const p = spawn(wranglerBin, ['dev', '--port', String(port), '--ip', '127.0.0.1', '--persist-to', persist, '--var', 'ALLOW_HTTP_ENDPOINTS:1', '--show-interactive-dev-session=false'], {
        cwd: ROOT,
        env: { ...process.env, WRANGLER_SEND_METRICS: 'false', WRANGLER_HIDE_BANNER: 'true', CI: '1', NO_COLOR: '1' },
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      const timer = setTimeout(() => reject(new Error('wrangler dev não iniciou em 90 s\n' + logs)), 90000);
      const onData = (d) => {
        logs += d.toString();
        if (/Ready on/i.test(logs)) {
          clearTimeout(timer);
          resolve(p);
        }
      };
      p.stdout.on('data', onData);
      p.stderr.on('data', onData);
      p.on('exit', (code) => {
        clearTimeout(timer);
        reject(new Error(`wrangler dev saiu (${code})\n${logs}`));
      });
    });
  const stopWorker = async (p) => {
    p.removeAllListeners('exit');
    p.kill('SIGTERM');
    await new Promise((r) => (p.exitCode !== null ? r() : p.once('exit', r)));
  };

  const base = `http://127.0.0.1:${port}`;
  const api = async (method, p, body, headers = {}) => {
    const res = await fetch(base + p, {
      method,
      headers: body !== undefined ? { 'Content-Type': 'text/plain;charset=UTF-8', ...headers } : headers,
      body: body !== undefined ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined,
    });
    const text = await res.text();
    let data = null;
    try {
      data = JSON.parse(text);
    } catch {
      /* html */
    }
    return { status: res.status, data, text, headers: res.headers };
  };
  const waitFor = async (pred, ms) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      const r = pred();
      if (r) return r;
      await sleep(200);
    }
    return null;
  };

  let worker = await startWorker();
  try {
    const home = await api('GET', '/');
    check('GET / mostra a página "servidor funcionando"', home.status === 200 && /funcionando/.test(home.text));
    const health = await api('GET', '/api/health');
    check('GET /api/health', health.status === 200 && health.data.ok && health.data.runtime === 'cloudflare');
    const k1 = await api('GET', '/api/vapid-public-key');
    const vapidKey = k1.data && k1.data.publicKey;
    check('chave VAPID criada sozinha (65 bytes)', !!vapidKey && b64urlDecode(vapidKey).length === 65);
    const k2 = await api('GET', '/api/vapid-public-key');
    check('a chave VAPID não muda entre pedidos', k2.data.publicKey === vapidKey);
    const pre = await fetch(base + '/api/sync', { method: 'OPTIONS', headers: { Origin: 'https://matheusdpaula-dot.github.io', 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type' } });
    check('CORS: preflight 204 liberado para o GitHub Pages', pre.status === 204 && pre.headers.get('access-control-allow-origin') === '*' && /content-type/i.test(pre.headers.get('access-control-allow-headers') || ''));
    const cors = await api('GET', '/api/health', undefined, { Origin: 'https://matheusdpaula-dot.github.io' });
    check('CORS: respostas têm Access-Control-Allow-Origin', cors.headers.get('access-control-allow-origin') === '*');
    check('rota desconhecida → 404', (await api('GET', '/api/nada')).status === 404);
    check('método errado → 405', (await api('GET', '/api/sync')).status === 405);
    check('JSON inválido → 400', (await api('POST', '/api/sync', '{oops')).status === 400);
    check('deviceId inválido → 400', (await api('POST', '/api/sync', { deviceId: 'a b' })).status === 400);
    const big = await api('POST', '/api/sync', { deviceId: 'dev-big', pad: 'x'.repeat(300 * 1024) });
    check('corpo grande demais → 413', big.status === 413);

    const unknown = await api('POST', '/api/sync', { deviceId: 'dev-desconhecido' });
    check('sync de aparelho desconhecido sem inscrição → resubscribe', unknown.status === 200 && unknown.data.resubscribe === true && unknown.data.subscribed === false);
    const badSub = await api('POST', '/api/subscribe', { deviceId: 'dev-1', subscription: { endpoint: 'https://x', keys: { p256dh: 'abc', auth: 'abc' } } });
    check('inscrição inválida → 400', badSub.status === 400);

    // subscribe + test push
    const b1 = browserKeys();
    const sub1 = { endpoint: `${pushBase}/push/dev-1`, expirationTime: null, keys: b1.keys };
    const s1 = await api('POST', '/api/subscribe', { deviceId: 'dev-1', subscription: sub1 });
    check('POST /api/subscribe', s1.status === 200 && s1.data.subscribed === true);
    const t1 = await api('POST', '/api/test', { deviceId: 'dev-1' });
    check('POST /api/test → 200', t1.status === 200 && t1.data.ok, JSON.stringify(t1.data));
    const got1 = received.find((r) => r.url === '/push/dev-1');
    check('o serviço de push recebeu a notificação de teste', !!got1);
    if (got1) {
      const payload = JSON.parse(decrypt(got1.body, b1));
      check('notificação de teste decifrada: título e tag', payload.title === '🔔 Teste do BichoVerso' && payload.tag === 'test');
      check('cabeçalhos: aes128gcm, TTL 600, Urgency high', got1.headers['content-encoding'] === 'aes128gcm' && got1.headers.ttl === '600' && got1.headers.urgency === 'high');
      const j = verifyJwt(got1.headers.authorization, vapidKey);
      check('assinatura VAPID confere com a chave pública divulgada', j.ok && j.claims.aud === pushBase && /^https:\/\//.test(j.claims.sub));
    }
    const t1b = await api('POST', '/api/test', { deviceId: 'dev-1' });
    check('teste repetido em seguida → 429', t1b.status === 429);

    // real pet: the egg hatches a few seconds from now -> the Durable Object alarm sends the push by itself
    const sp = getSpecies('capivara');
    const now0 = Date.now();
    const probe = sim.createPet({ species: sp, name: 'Teste', now: now0, seed: 7 });
    const hatchIn = sim.predictEvents(probe, sp, now0, 86400e3).find((e) => e.type === 'hatched').at - now0;
    // the sim works in whole virtual minutes: pick a creation time whose predicted hatch (always on a whole minute) is 5–70 s from now
    const hatchingSoon = (name, seed) => {
      for (let off = -60000; off <= 60000; off += 2000) {
        const t = Date.now();
        const p = sim.createPet({ species: sp, name, now: t - hatchIn + off, seed });
        const h = sim.predictEvents(p, sp, t, 86400e3).find((e) => e.type === 'hatched');
        if (h && h.at - t >= 5000 && h.at - t <= 70000) return p;
      }
      throw new Error('não achei um ovo que choque em 5–70 s');
    };
    const pet = hatchingSoon('Teste', 7);
    const sync1 = await api('POST', '/api/sync', { deviceId: 'dev-1', subscription: sub1, pet, species: sp, settings: { notifications: true }, tz: 'America/Sao_Paulo', sentAt: Date.now(), foreground: false });
    check('sync com bicho de verdade agenda eventos', sync1.status === 200 && sync1.data.scheduled > 0 && sync1.data.next?.type === 'hatched', JSON.stringify(sync1.data));
    check('sync devolve a chave VAPID atual', sync1.data.vapidPublicKey === vapidKey);
    const hatched = await waitFor(() => received.find((r) => r.url === '/push/dev-1' && JSON.parse(decrypt(r.body, b1)).tag === 'hatched'), 90000);
    check('o alarme do Durable Object mandou "nasceu" na hora certa, sozinho', !!hatched);
    if (hatched) {
      const p = JSON.parse(decrypt(hatched.body, b1));
      const late = hatched.at - sync1.data.next.at;
      check(`aviso com texto do jogo ("${p.title}"), ${(late / 1000).toFixed(1)} s depois do horário previsto`, /nasceu/i.test(p.title) && late > -1500 && late < 5000);
    }
    const sync1b = await api('POST', '/api/sync', { deviceId: 'dev-1', subscription: sub1, pet, species: sp, sentAt: Date.now(), foreground: false });
    check('evento já enviado não volta para a fila', sync1b.data.next?.type !== 'hatched');

    // app open (foreground): due events are not pushed
    const b2 = browserKeys();
    const sub2 = { endpoint: `${pushBase}/push/dev-2`, keys: b2.keys };
    const pet2 = hatchingSoon('Aberto', 9);
    const s2 = await api('POST', '/api/sync', { deviceId: 'dev-2', subscription: sub2, pet: pet2, species: sp, sentAt: Date.now(), foreground: true });
    check('sync com o app aberto', s2.status === 200 && s2.data.foreground === true && s2.data.scheduled > 0);
    await sleep(Math.max(0, s2.data.next.at - Date.now()) + 4000);
    check('com o app aberto o aviso não é enviado (o jogo mostra ele na tela)', !received.some((r) => r.url === '/push/dev-2'));

    // expired subscription (410): dropped, client asked to resubscribe
    const b3 = browserKeys();
    const sub3 = { endpoint: `${pushBase}/push/gone/dev-3`, keys: b3.keys };
    await api('POST', '/api/subscribe', { deviceId: 'dev-3', subscription: sub3 });
    const t3 = await api('POST', '/api/test', { deviceId: 'dev-3' });
    check('inscrição expirada (410) → resposta pede nova inscrição', t3.status === 410 && t3.data.resubscribe === true);
    const s3 = await api('POST', '/api/sync', { deviceId: 'dev-3', subscription: sub3, sentAt: Date.now() });
    check('a inscrição morta não é aceita de volta', s3.data.subscribed === false && s3.data.resubscribe === true);
    const r3 = await api('POST', '/api/subscribe', { deviceId: 'dev-3', subscription: sub3 });
    check('subscribe com a inscrição morta → 410', r3.status === 410);

    // same endpoint claimed by a new deviceId (game reinstalled): the old device is forgotten
    await api('POST', '/api/subscribe', { deviceId: 'dev-novo', subscription: sub1 });
    const old = await waitFor(async () => null, 1500);
    void old;
    const tOld = await api('POST', '/api/test', { deviceId: 'dev-1' });
    check('endpoint reaproveitado: o aparelho antigo é esquecido', tOld.status === 404, JSON.stringify(tOld.data));

    // unsubscribe
    const u = await api('POST', '/api/unsubscribe', { deviceId: 'dev-novo' });
    check('POST /api/unsubscribe', u.status === 200 && u.data.removed === true);
    check('depois de sair, o teste diz que não está inscrito', (await api('POST', '/api/test', { deviceId: 'dev-novo' })).status === 404);

    // data survives a restart (Durable Object storage)
    await api('POST', '/api/subscribe', { deviceId: 'dev-4', subscription: { endpoint: `${pushBase}/push/dev-4`, keys: browserKeys().keys } });
    await stopWorker(worker);
    logs = '';
    worker = await startWorker();
    const k3 = await api('GET', '/api/vapid-public-key');
    check('depois de reiniciar: mesma chave VAPID', k3.data.publicKey === vapidKey);
    const t4 = await api('POST', '/api/test', { deviceId: 'dev-4' });
    check('depois de reiniciar: o aparelho continua inscrito', t4.status === 200);
    check('nenhum erro no log do Worker', !/\b(Uncaught|Error:|TypeError|ReferenceError)\b/.test(logs), logs.split('\n').filter((l) => /error/i.test(l)).slice(0, 5).join(' | '));
  } catch (err) {
    check('execução do teste do Worker', false, err.stack || String(err));
  } finally {
    await stopWorker(worker).catch(() => {});
    pushSrv.close();
    fs.rmSync(persist, { recursive: true, force: true });
  }
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
