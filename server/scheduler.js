// Event queue computation (from core/sim.js predictEvents) and the push scheduler.
// Pure helpers are exported for tests; createScheduler() wires them to the store and the sender.

export const SEVERITY_RANK = { info: 0, warn: 1, danger: 2 };
export const ALWAYS_SEND = new Set(['died', 'graduated']); // sent even when stale (once)
export const STALE_MS = 30 * 60e3; // older due events are skipped silently
export const MAX_SENT_KEYS = 200;
export const MAX_QUEUE = 500;
export const BURST_LIMIT = 3; // more than this due at once -> one collapsed notification
export const PUSH_TTL_SEC = 6 * 3600;
const MAX_ATTEMPTS = 3;
const RETRY_DELAY_MS = 60e3;

// Fallback texts (pt-BR) in case an event comes without title/body.
const FALLBACK_TITLES = {
  hatched: '🐣 Nasceu!',
  grew: '🎉 Cresceu!',
  hungry: '🍽️ Com fome',
  starving: '⚠️ Morrendo de fome!',
  thirsty: '💧 Com sede',
  parched: '⚠️ Morrendo de sede!',
  bored: '🥱 Entediado',
  tired: '😴 Cansado',
  dirty: '🧼 Precisa de um banho',
  pooped: '💩 Fez cocô',
  fell_asleep: '🌙 Dormiu',
  woke_up: '☀️ Acordou',
  sick: '🤒 Ficou doente',
  critical: '🚨 Estado crítico!',
  recovered: '💚 Melhorou',
  died: '🕊️ Seu bicho partiu',
  graduated: '🌿 Voltou para a natureza',
};

export function eventKey(e) {
  return `${e.type}:${e.vAt ?? e.at}`;
}

function normSeverity(s) {
  return s === 'danger' || s === 'warn' ? s : 'info';
}

function clipText(v, fallback, max) {
  const s = typeof v === 'string' && v.trim() ? v.trim() : fallback;
  return s.length > max ? s.slice(0, max - 1) + '…' : s;
}

/**
 * Turn predictEvents() output into queue items (times converted to the server clock with skewMs).
 * Drops non-notify events, events already sent (by `${type}:${vAt}` key) and duplicates.
 */
export function buildQueue(events, { skewMs = 0, sentKeys = [], petName = '' } = {}) {
  if (!Array.isArray(events)) return [];
  const sent = new Set(sentKeys);
  const seen = new Set();
  const out = [];
  for (const e of events) {
    if (!e || typeof e !== 'object' || e.notify === false || typeof e.type !== 'string') continue;
    const at = Number(e.at);
    if (!Number.isFinite(at)) continue;
    const key = eventKey(e);
    if (sent.has(key) || seen.has(key)) continue;
    seen.add(key);
    const title = clipText(e.title, FALLBACK_TITLES[e.type] || 'BichoVerso', 120);
    const body = clipText(e.body, petName ? `${petName} precisa de você!` : 'Seu bicho precisa de você!', 300);
    out.push({
      key,
      type: e.type,
      severity: normSeverity(e.severity),
      title,
      body,
      at: at - skewMs, // server clock
      origAt: at, // client clock (shown as notification timestamp)
      vAt: e.vAt ?? null,
    });
  }
  out.sort((a, b) => a.at - b.at);
  return out.slice(0, MAX_QUEUE);
}

export function computeQueue({ sim, pet, species, now, skewMs = 0, horizonMs, sentKeys = [], logger = console }) {
  if (!sim || typeof sim.predictEvents !== 'function' || !pet || !species) return [];
  let events;
  try {
    events = sim.predictEvents(pet, species, now + skewMs, horizonMs);
  } catch (err) {
    logger.warn?.(`[sim] predictEvents falhou para ${pet.id || '?'}: ${err.message}`);
    return [];
  }
  return buildQueue(events, { skewMs, sentKeys, petName: typeof pet.name === 'string' ? pet.name : '' });
}

// ---------- quiet hours ----------

/** Accepts 22, 7.5, '22', '22:30' -> minutes since midnight, or null. */
export function parseHour(v) {
  if (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 24) return Math.round(v * 60) % 1440;
  if (typeof v === 'string') {
    const m = /^\s*(\d{1,2})(?::(\d{2}))?\s*$/.exec(v);
    if (m) {
      const h = Number(m[1]);
      const min = Number(m[2] || 0);
      if (h <= 24 && min < 60) return (h * 60 + min) % 1440;
    }
  }
  return null;
}

const fmtCache = new Map();
export function localMinutes(now, tz, tzOffsetMin) {
  if (tz) {
    try {
      let fmt = fmtCache.get(tz);
      if (!fmt) {
        fmt = new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', minute: 'numeric', hourCycle: 'h23' });
        if (fmtCache.size > 500) fmtCache.clear();
        fmtCache.set(tz, fmt);
      }
      const parts = fmt.formatToParts(new Date(now));
      const h = Number(parts.find((p) => p.type === 'hour')?.value);
      const m = Number(parts.find((p) => p.type === 'minute')?.value);
      if (Number.isFinite(h) && Number.isFinite(m)) return ((h % 24) * 60 + m) % 1440;
    } catch {
      /* invalid tz -> fall through */
    }
  }
  const off = Number.isFinite(tzOffsetMin) ? tzOffsetMin : 0;
  const mins = Math.floor(now / 60000) + off;
  return ((mins % 1440) + 1440) % 1440;
}

/** When `now` is inside quiet hours returns the real ms when they end, else null. */
export function quietRelease(now, quietHours, tz, tzOffsetMin) {
  if (!quietHours || typeof quietHours !== 'object') return null;
  const start = parseHour(quietHours.start);
  const end = parseHour(quietHours.end);
  if (start === null || end === null || start === end) return null;
  const m = localMinutes(now, tz, tzOffsetMin);
  const inside = start < end ? m >= start && m < end : m >= start || m < end;
  if (!inside) return null;
  const delta = (end - m + 1440) % 1440 || 1440;
  return now - (now % 60000) + delta * 60000;
}

// ---------- notifications ----------

export function pickMostSevere(items) {
  let best = items[0];
  for (const it of items) {
    const r = SEVERITY_RANK[it.severity] - SEVERITY_RANK[best.severity];
    const always = Number(ALWAYS_SEND.has(it.type)) - Number(ALWAYS_SEND.has(best.type));
    if (r > 0 || (r === 0 && always > 0) || (r === 0 && always === 0 && it.at >= best.at)) best = it;
  }
  return best;
}

export function buildPayload(item, petId, extraCount = 0) {
  const body = extraCount > 0 ? `${item.body} — e mais ${extraCount} ${extraCount === 1 ? 'novidade' : 'novidades'}.` : item.body;
  return {
    title: item.title,
    body,
    tag: item.type,
    severity: item.severity,
    url: './',
    petId: petId || null,
    at: item.origAt ?? item.at,
    count: extraCount + 1,
  };
}

function pushOptions(severity, ttl = PUSH_TTL_SEC) {
  return { TTL: ttl, urgency: severity === 'danger' ? 'high' : 'normal' };
}

/**
 * Decide what to do with a device's due items at time `now`. Mutates dev.queue / dev.sentKeys.
 * Returns { send: [item], collapsed: boolean, skipped, suppressed, held }.
 */
export function takeDue(dev, now) {
  const result = { send: [], skipped: 0, suppressed: 0, held: 0 };
  if (!Array.isArray(dev.queue) || dev.queue.length === 0) return result;
  const due = [];
  const keep = [];
  for (const it of dev.queue) {
    if ((it.holdUntil ?? it.at) <= now) due.push(it);
    else keep.push(it);
  }
  if (due.length === 0) return result;
  const sent = new Set(dev.sentKeys);
  const markSent = (key) => {
    if (sent.has(key)) return;
    sent.add(key);
    dev.sentKeys.push(key);
  };
  const foreground = dev.foregroundUntil > now;
  const release = quietRelease(now, dev.settings?.quietHours, dev.tz, dev.pet?.tzOffsetMin);
  due.sort((a, b) => (a.holdUntil ?? a.at) - (b.holdUntil ?? b.at));
  for (const it of due) {
    if (sent.has(it.key)) continue;
    const dueAt = it.holdUntil ?? it.at;
    if (now - dueAt > STALE_MS && !ALWAYS_SEND.has(it.type)) {
      markSent(it.key);
      result.skipped++;
      continue;
    }
    if (foreground) {
      // the open app shows it itself; keep it marked so it doesn't burst out later
      markSent(it.key);
      result.suppressed++;
      continue;
    }
    if (release && it.severity !== 'danger') {
      it.holdUntil = release;
      keep.push(it);
      result.held++;
      continue;
    }
    markSent(it.key);
    result.send.push(it);
  }
  keep.sort((a, b) => (a.holdUntil ?? a.at) - (b.holdUntil ?? b.at));
  dev.queue = keep;
  if (dev.sentKeys.length > MAX_SENT_KEYS) dev.sentKeys = dev.sentKeys.slice(-MAX_SENT_KEYS);
  return result;
}

export function isGoneError(err) {
  return err && (err.statusCode === 404 || err.statusCode === 410);
}

function isTransientError(err) {
  const c = err && err.statusCode;
  return !c || c === 429 || c >= 500;
}

export function createScheduler({ store, sendPush, now = () => Date.now(), logger = console, onSent } = {}) {
  let running = null;
  let lastGc = 0;

  function dropSubscription(dev, reason) {
    if (dev.subscription) store.markDeadEndpoint(dev.subscription.endpoint);
    logger.info?.(`[push] inscrição removida (${reason}) para ${dev.deviceId}`);
    dev.subscription = null;
    dev.queue = [];
    dev.lastError = reason;
    store.save();
  }

  async function deliver(dev, payload, options) {
    const sub = dev.subscription;
    if (!sub) return { ok: false, gone: true };
    try {
      const res = await sendPush(sub, JSON.stringify(payload), options);
      dev.lastPushAt = now();
      dev.failures = 0;
      dev.lastError = null;
      onSent?.(dev, payload, res);
      return { ok: true, statusCode: res?.statusCode };
    } catch (err) {
      if (isGoneError(err)) {
        // subscription replaced meanwhile? only drop it if it is still the one we used
        if (dev.subscription && dev.subscription.endpoint === sub.endpoint) dropSubscription(dev, `push ${err.statusCode}`);
        return { ok: false, gone: true, statusCode: err.statusCode };
      }
      dev.failures = (dev.failures || 0) + 1;
      dev.lastError = err.statusCode === 401 || err.statusCode === 403 ? 'vapid-mismatch' : `push ${err.statusCode || err.code || 'erro'}`;
      logger.warn?.(`[push] falha ao enviar para ${dev.deviceId}: ${err.statusCode || ''} ${err.body || err.message || err}`);
      store.save();
      return { ok: false, transient: isTransientError(err), statusCode: err.statusCode, error: err };
    }
  }

  async function processDevice(dev, t) {
    if (!dev.subscription || !dev.queue?.length) return 0;
    const { send } = takeDue(dev, t);
    if (send.length === 0) return 0;
    store.save();
    const petId = dev.pet?.id || null;
    if (send.length > BURST_LIMIT) {
      const top = pickMostSevere(send);
      await deliver(dev, buildPayload(top, petId, send.length - 1), pushOptions(top.severity));
      return 1;
    }
    let count = 0;
    for (const it of send) {
      const r = await deliver(dev, buildPayload(it, petId), pushOptions(it.severity));
      if (r.ok) count++;
      else if (r.gone) break;
      else if (r.transient && (it.attempts || 0) + 1 < MAX_ATTEMPTS && dev.subscription) {
        // retry later: un-mark and re-queue
        it.attempts = (it.attempts || 0) + 1;
        it.holdUntil = now() + RETRY_DELAY_MS;
        dev.sentKeys = dev.sentKeys.filter((k) => k !== it.key);
        if (!dev.queue.some((q) => q.key === it.key)) dev.queue.push(it);
      }
    }
    return count;
  }

  function gc(t) {
    if (t - lastGc < 3600e3) return;
    lastGc = t;
    for (const [id, dev] of store.devices) {
      const last = Math.max(dev.lastSyncAt || 0, dev.updatedAt || 0, dev.createdAt || 0);
      const idle = t - last;
      if ((!dev.subscription && idle > 2 * 86400e3) || idle > 30 * 86400e3) store.remove(id);
    }
  }

  async function runOnce() {
    const t = now();
    let sent = 0;
    for (const dev of [...store.devices.values()]) {
      try {
        sent += await processDevice(dev, t);
      } catch (err) {
        logger.warn?.(`[scheduler] erro no dispositivo ${dev.deviceId}: ${err.stack || err}`);
      }
    }
    gc(t);
    return sent;
  }

  /** Runs one scheduler pass (never two at once). Resolves with the number of notifications sent. */
  function run() {
    if (running) return running;
    running = runOnce().finally(() => {
      running = null;
    });
    return running;
  }

  return { run, deliver, processDevice, dropSubscription, get running() { return running; } };
}
