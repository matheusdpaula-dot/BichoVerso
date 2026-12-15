// Web Push for Cloudflare Workers, with WebCrypto only (no Node APIs, no npm packages).
//  - VAPID (RFC 8292): ES256 JWT signed with the server's P-256 key.
//  - Payload encryption (RFC 8291 + RFC 8188, "aes128gcm"): ECDH P-256 + HKDF-SHA-256 + AES-128-GCM.
// Also runs in Node ≥ 20 (globalThis.crypto), which is how tests/worker.test.mjs checks it.

const enc = new TextEncoder();

export function b64urlEncode(bytes) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let s = '';
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function b64urlDecode(str) {
  const s = String(str).replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '');
  const bin = atob(s + '='.repeat((4 - (s.length % 4)) % 4));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function concat(...parts) {
  const len = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(len);
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

/** New VAPID key pair: { publicKey: base64url of the 65-byte point, privateJwk }. */
export async function generateVapidKeys() {
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const raw = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
  const jwk = await crypto.subtle.exportKey('jwk', pair.privateKey);
  return { publicKey: b64urlEncode(raw), privateJwk: { kty: 'EC', crv: 'P-256', x: jwk.x, y: jwk.y, d: jwk.d } };
}

const signingKeys = new Map();
async function signingKey(privateJwk) {
  let k = signingKeys.get(privateJwk.d);
  if (!k) {
    k = await crypto.subtle.importKey('jwk', { ...privateJwk, ext: true }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
    signingKeys.set(privateJwk.d, k);
  }
  return k;
}

/** "vapid t=<jwt>, k=<public key>" for a push endpoint. */
export async function vapidAuthorization(endpoint, { publicKey, privateJwk, subject }, nowMs = Date.now()) {
  const aud = new URL(endpoint).origin;
  const header = b64urlEncode(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const claims = b64urlEncode(enc.encode(JSON.stringify({ aud, exp: Math.floor(nowMs / 1000) + 12 * 3600, sub: subject })));
  const unsigned = `${header}.${claims}`;
  // WebCrypto ECDSA signatures are already r||s (64 bytes), exactly what JWS ES256 wants.
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, await signingKey(privateJwk), enc.encode(unsigned)));
  return `vapid t=${unsigned}.${b64urlEncode(sig)}, k=${publicKey}`;
}

async function hkdf(salt, ikm, info, bytes) {
  const key = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, bytes * 8));
}

/**
 * Encrypt `payload` (string or bytes) for a browser subscription ({ keys: { p256dh, auth } }).
 * Returns the aes128gcm body (one record). `testing` lets tests pin the salt / ephemeral key.
 */
export async function encryptPayload(subscription, payload, testing = {}) {
  const uaPublic = b64urlDecode(subscription.keys.p256dh);
  const authSecret = b64urlDecode(subscription.keys.auth);
  if (uaPublic.length !== 65 || uaPublic[0] !== 4) throw new Error('p256dh inválida');
  const plain = typeof payload === 'string' ? enc.encode(payload) : new Uint8Array(payload);
  if (plain.length > 3993) throw new Error('payload grande demais para push');

  const uaKey = await crypto.subtle.importKey('raw', uaPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const asPair = testing.asKeyPair || (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']));
  const asPublic = new Uint8Array(await crypto.subtle.exportKey('raw', asPair.publicKey));
  const ecdhSecret = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, asPair.privateKey, 256));

  const keyInfo = concat(enc.encode('WebPush: info\0'), uaPublic, asPublic);
  const ikm = await hkdf(authSecret, ecdhSecret, keyInfo, 32);
  const salt = testing.salt || crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);

  const aesKey = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const record = concat(plain, new Uint8Array([2])); // 0x02 = last (and only) record, no padding
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce, tagLength: 128 }, aesKey, record));

  const rs = 4096;
  const header = new Uint8Array(16 + 4 + 1 + asPublic.length);
  header.set(salt, 0);
  new DataView(header.buffer).setUint32(16, rs, false);
  header[20] = asPublic.length;
  header.set(asPublic, 21);
  return concat(header, cipher);
}

/**
 * Send one push. Resolves { statusCode } on 2xx; rejects with err.statusCode / err.body otherwise
 * (same shape as the web-push npm library, so the scheduler logic is shared with the Node server).
 */
export async function sendPush(subscription, payload, { TTL = 6 * 3600, urgency = 'normal' } = {}, vapid, fetchImpl = fetch) {
  const body = await encryptPayload(subscription, payload);
  let res;
  try {
    res = await fetchImpl(subscription.endpoint, {
      method: 'POST',
      headers: {
        Authorization: await vapidAuthorization(subscription.endpoint, vapid),
        TTL: String(Math.max(0, Math.round(TTL))),
        Urgency: urgency,
        'Content-Encoding': 'aes128gcm',
        'Content-Type': 'application/octet-stream',
      },
      body,
    });
  } catch (err) {
    const e = new Error(`falha de rede ao enviar push: ${err.message || err}`);
    e.code = 'network';
    throw e;
  }
  if (res.status >= 200 && res.status < 300) return { statusCode: res.status };
  const text = await res.text().catch(() => '');
  const e = new Error(`serviço de push respondeu ${res.status}`);
  e.statusCode = res.status;
  e.body = text.slice(0, 300);
  throw e;
}
