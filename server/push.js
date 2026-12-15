// VAPID keys + Web Push sending (web-push library).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const DEFAULT_SUBJECT = 'mailto:bichoverso@example.com';
const VAPID_FILE = 'vapid.json';

function b64url(buf) {
  return Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Same format as webpush.generateVAPIDKeys(): P-256 public key (65 bytes uncompressed) + 32-byte private key. */
export function generateVapidKeys() {
  const ecdh = crypto.createECDH('prime256v1');
  ecdh.generateKeys();
  let priv = ecdh.getPrivateKey();
  if (priv.length < 32) priv = Buffer.concat([Buffer.alloc(32 - priv.length), priv]);
  return { publicKey: b64url(ecdh.getPublicKey()), privateKey: b64url(priv) };
}

const P256_ORDER = BigInt('0xFFFFFFFF00000000FFFFFFFFFFFFFFFFBCE6FAADA7179E84F3B9CAC2FC632551');

/**
 * Deterministic VAPID key pair from a secret seed (e.g. a random value the host generates once, like
 * Render's `generateValue: true`). Same seed → same keys, so nothing has to be copied by hand.
 */
export function deriveVapidKeys(seed) {
  for (let i = 0; i < 100; i++) {
    const d = crypto.createHmac('sha256', String(seed)).update(`bichoverso-vapid-v1:${i}`).digest();
    const n = BigInt('0x' + d.toString('hex'));
    if (n === 0n || n >= P256_ORDER) continue;
    const ecdh = crypto.createECDH('prime256v1');
    ecdh.setPrivateKey(d);
    return { publicKey: b64url(ecdh.getPublicKey()), privateKey: b64url(d) };
  }
  throw new Error('não foi possível derivar chaves VAPID da semente');
}

function looksLikeKey(s, bytes) {
  if (typeof s !== 'string' || !/^[A-Za-z0-9_-]+={0,2}$/.test(s)) return false;
  return Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64').length === bytes;
}

/**
 * VAPID keys from env (VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY / VAPID_SUBJECT), else derived from VAPID_SEED,
 * else from DATA_DIR/vapid.json,
 * else generated once and persisted there (printed so the owner can copy them into the host's env settings).
 */
export function loadVapidKeys({ dataDir, env = process.env, logger = console } = {}) {
  const subject = (env.VAPID_SUBJECT || '').trim() || DEFAULT_SUBJECT;
  const envPub = (env.VAPID_PUBLIC_KEY || '').trim();
  const envPriv = (env.VAPID_PRIVATE_KEY || '').trim();
  if (envPub && envPriv) {
    if (!looksLikeKey(envPub, 65) || !looksLikeKey(envPriv, 32)) {
      logger.warn?.('[vapid] VAPID_PUBLIC_KEY/VAPID_PRIVATE_KEY parecem inválidas (esperado base64url, 65 e 32 bytes).');
    }
    return { publicKey: envPub, privateKey: envPriv, subject, source: 'env' };
  }
  if (envPub || envPriv) {
    logger.warn?.('[vapid] Só uma das variáveis VAPID_PUBLIC_KEY/VAPID_PRIVATE_KEY foi definida; ignorando as duas.');
  }
  const seed = (env.VAPID_SEED || '').trim();
  if (seed) {
    if (seed.length < 16) logger.warn?.('[vapid] VAPID_SEED é curta demais (use 16+ caracteres aleatórios).');
    else return { ...deriveVapidKeys(seed), subject, source: 'seed' };
  }

  const file = path.join(dataDir, VAPID_FILE);
  try {
    const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (looksLikeKey(saved.publicKey, 65) && looksLikeKey(saved.privateKey, 32)) {
      logger.warn?.(
        `[vapid] Usando chaves VAPID salvas em ${file}. Em hospedagens com disco temporário (ex.: Render grátis), ` +
          'defina VAPID_PUBLIC_KEY e VAPID_PRIVATE_KEY nas variáveis de ambiente, senão as notificações param após reiniciar.',
      );
      return { publicKey: saved.publicKey, privateKey: saved.privateKey, subject, source: 'file' };
    }
    logger.warn?.(`[vapid] ${file} inválido; gerando chaves novas.`);
  } catch (err) {
    if (err.code !== 'ENOENT') logger.warn?.(`[vapid] não foi possível ler ${file} (${err.message}); gerando chaves novas.`);
  }

  const keys = generateVapidKeys();
  try {
    fs.mkdirSync(dataDir, { recursive: true });
    const tmp = `${file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify({ ...keys, createdAt: new Date().toISOString() }, null, 2), { mode: 0o600 });
    fs.renameSync(tmp, file);
  } catch (err) {
    logger.warn?.(`[vapid] não foi possível salvar ${file}: ${err.message}`);
  }
  const line = '='.repeat(78);
  logger.warn?.(
    [
      line,
      '[vapid] Chaves VAPID NOVAS geradas (e salvas em ' + file + ').',
      'Copie estas duas linhas para as variáveis de ambiente do seu servidor (ex.: Render → Environment)',
      'para que as notificações continuem funcionando depois de reiniciar/atualizar o servidor:',
      '',
      `VAPID_PUBLIC_KEY=${keys.publicKey}`,
      `VAPID_PRIVATE_KEY=${keys.privateKey}`,
      '',
      'Se as chaves mudarem, cada aparelho precisa desativar e ativar as notificações de novo.',
      line,
    ].join('\n'),
  );
  return { ...keys, subject, source: 'generated' };
}

/**
 * Default sender using web-push (imported lazily so tests with an injected sender don't need node_modules).
 * Resolves with { statusCode }; rejects with an Error that carries .statusCode (e.g. 404/410 = subscription gone).
 */
export function createWebPushSender(vapid) {
  let webpushPromise = null;
  return async function sendPush(subscription, payload, options = {}) {
    if (!webpushPromise) {
      webpushPromise = import('web-push').then((m) => m.default || m);
    }
    const webpush = await webpushPromise;
    return webpush.sendNotification(subscription, payload, {
      TTL: options.TTL ?? 6 * 3600,
      urgency: options.urgency || 'normal',
      vapidDetails: { subject: vapid.subject, publicKey: vapid.publicKey, privateKey: vapid.privateKey },
      timeout: 15000,
    });
  };
}
