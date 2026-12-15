// Device store: in-memory map persisted to a JSON file in DATA_DIR.
// Writes are debounced and atomic (write tmp + rename). A corrupt file is moved aside and ignored.
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';

const FILE_NAME = 'store.json';
const MAX_DEAD_ENDPOINTS = 500;

export function createStore({ dataDir, debounceMs = 1000, logger = console } = {}) {
  const file = path.join(dataDir, FILE_NAME);
  /** @type {Map<string, object>} */
  const devices = new Map();
  /** endpoints that the push service reported as gone (404/410) */
  let deadEndpoints = [];
  let timer = null;
  let dirty = false;

  function load() {
    try {
      fs.mkdirSync(dataDir, { recursive: true });
    } catch (err) {
      logger.warn?.(`[store] não foi possível criar ${dataDir}: ${err.message}`);
    }
    let raw;
    try {
      raw = fs.readFileSync(file, 'utf8');
    } catch (err) {
      if (err.code !== 'ENOENT') logger.warn?.(`[store] não foi possível ler ${file}: ${err.message}`);
      return;
    }
    try {
      const data = JSON.parse(raw);
      if (!data || typeof data !== 'object' || typeof data.devices !== 'object' || data.devices === null) {
        throw new Error('formato inesperado');
      }
      for (const [id, dev] of Object.entries(data.devices)) {
        if (dev && typeof dev === 'object') devices.set(id, normalizeDevice(id, dev));
      }
      if (Array.isArray(data.deadEndpoints)) {
        deadEndpoints = data.deadEndpoints.filter((e) => typeof e === 'string').slice(-MAX_DEAD_ENDPOINTS);
      }
      logger.info?.(`[store] ${devices.size} dispositivo(s) carregado(s) de ${file}`);
    } catch (err) {
      const aside = `${file}.corrupt-${Date.now()}`;
      logger.warn?.(`[store] arquivo corrompido (${err.message}); movendo para ${aside} e começando vazio`);
      try {
        fs.renameSync(file, aside);
      } catch {
        /* ignore */
      }
      devices.clear();
    }
  }

  function normalizeDevice(id, dev) {
    return {
      deviceId: id,
      subscription: dev.subscription || null,
      pet: dev.pet || null,
      species: dev.species || null,
      settings: dev.settings || {},
      tz: typeof dev.tz === 'string' ? dev.tz : null,
      skewMs: Number.isFinite(dev.skewMs) ? dev.skewMs : 0,
      foregroundUntil: Number.isFinite(dev.foregroundUntil) ? dev.foregroundUntil : 0,
      queue: Array.isArray(dev.queue) ? dev.queue : [],
      sentKeys: Array.isArray(dev.sentKeys) ? dev.sentKeys : [],
      lastSyncAt: dev.lastSyncAt || 0,
      lastPushAt: dev.lastPushAt || 0,
      lastTestAt: dev.lastTestAt || 0,
      failures: dev.failures || 0,
      lastError: dev.lastError || null,
      createdAt: dev.createdAt || 0,
      updatedAt: dev.updatedAt || 0,
    };
  }

  function snapshot() {
    return JSON.stringify({ v: 1, savedAt: Date.now(), devices: Object.fromEntries(devices), deadEndpoints });
  }

  // Serialized write chain: at most one write running and one queued (coalesced).
  let chain = Promise.resolve();
  let queued = false;
  function writeNow() {
    if (queued) return chain;
    queued = true;
    chain = chain.then(async () => {
      queued = false;
      dirty = false;
      const body = snapshot();
      const tmp = `${file}.${process.pid}.tmp`;
      try {
        await fsp.mkdir(dataDir, { recursive: true });
        await fsp.writeFile(tmp, body, 'utf8');
        await fsp.rename(tmp, file);
      } catch (err) {
        dirty = true;
        logger.warn?.(`[store] falha ao salvar ${file}: ${err.message}`);
      }
    });
    return chain;
  }

  function scheduleSave() {
    dirty = true;
    if (timer) return;
    timer = setTimeout(() => {
      timer = null;
      writeNow();
    }, debounceMs);
    timer.unref?.();
  }

  async function flush() {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    if (dirty) await writeNow();
    await chain;
  }

  function get(id) {
    return devices.get(id) || null;
  }

  function upsert(id, now) {
    let dev = devices.get(id);
    if (!dev) {
      dev = normalizeDevice(id, { createdAt: now });
      devices.set(id, dev);
    }
    dev.updatedAt = now;
    return dev;
  }

  function remove(id) {
    const had = devices.delete(id);
    if (had) scheduleSave();
    return had;
  }

  function markDeadEndpoint(endpoint) {
    if (!endpoint || deadEndpoints.includes(endpoint)) return;
    deadEndpoints.push(endpoint);
    if (deadEndpoints.length > MAX_DEAD_ENDPOINTS) deadEndpoints = deadEndpoints.slice(-MAX_DEAD_ENDPOINTS);
    scheduleSave();
  }

  function isDeadEndpoint(endpoint) {
    return !!endpoint && deadEndpoints.includes(endpoint);
  }

  load();

  return {
    file,
    devices,
    get,
    upsert,
    remove,
    markDeadEndpoint,
    isDeadEndpoint,
    save: scheduleSave,
    flush,
    get size() {
      return devices.size;
    },
  };
}
