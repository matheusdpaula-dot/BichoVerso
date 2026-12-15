// BichoVerso — async persistence with pluggable adapters. OWNED BY: A1 (core). See CONTRACTS.md §2.
// load() and save() never throw. localStorage is only touched inside localStorageAdapter (guarded).

import { normalizePet, TIME_SCALES } from './sim.js';

const DEFAULT_KEY = 'bichoverso:v1';

function randomId(len = 16) {
  const alphabet = '0123456789abcdefghijklmnopqrstuvwxyz';
  let out = '';
  try {
    const c = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
    if (c && typeof c.getRandomValues === 'function') {
      const buf = new Uint8Array(len);
      c.getRandomValues(buf);
      for (let i = 0; i < len; i++) out += alphabet[buf[i] % 36];
      return out;
    }
  } catch (e) {
    /* fall through */
  }
  for (let i = 0; i < len; i++) out += alphabet[Math.floor(Math.random() * 36)];
  return out;
}

function defaultSettings() {
  return { sound: true, timeScale: 1, serverUrl: '', notifications: false, quietHours: null };
}

/** Fresh game data with a new random deviceId. */
export function defaultGameData() {
  return {
    v: 1,
    deviceId: `d_${randomId(16)}`,
    pet: null,
    petSpecies: null,
    collection: [],
    seenEventAt: 0,
    settings: defaultSettings(),
  };
}

/** In-memory adapter (tests, private mode, artifacts without storage). */
export function memoryAdapter(initial = null) {
  let value = initial == null ? null : String(initial);
  return {
    async get() { return value; },
    async set(str) { value = str == null ? null : String(str); },
  };
}

/** localStorage adapter; silently falls back to memory when localStorage is missing or throws. */
export function localStorageAdapter(key = DEFAULT_KEY) {
  let mem = null;
  const ls = () => {
    try {
      const s = typeof globalThis !== 'undefined' ? globalThis.localStorage : undefined;
      return s && typeof s.getItem === 'function' ? s : null;
    } catch (e) {
      return null;
    }
  };
  return {
    async get() {
      try {
        const s = ls();
        if (s) {
          const v = s.getItem(key);
          if (v != null) return v;
        }
      } catch (e) {
        /* ignore */
      }
      return mem;
    },
    async set(str) {
      mem = str == null ? null : String(str);
      try {
        const s = ls();
        if (s) s.setItem(key, mem);
      } catch (e) {
        /* quota / private mode: keep the in-memory copy */
      }
    },
  };
}

const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const isNum = (x) => typeof x === 'number' && Number.isFinite(x);

function normalizeSettings(raw) {
  const d = defaultSettings();
  if (!isObj(raw)) return d;
  const out = { ...raw, ...d };
  out.sound = typeof raw.sound === 'boolean' ? raw.sound : d.sound;
  out.timeScale = TIME_SCALES.includes(raw.timeScale) ? raw.timeScale : d.timeScale;
  out.serverUrl = typeof raw.serverUrl === 'string' ? raw.serverUrl.trim() : d.serverUrl;
  out.notifications = typeof raw.notifications === 'boolean' ? raw.notifications : d.notifications;
  const q = raw.quietHours;
  out.quietHours = isObj(q) && (isNum(q.start) || typeof q.start === 'string') && (isNum(q.end) || typeof q.end === 'string')
    ? { ...q }
    : null;
  return out;
}

function normalizeCollectionItem(it) {
  if (!isObj(it)) return null;
  const outcome = it.outcome === 'graduated' || it.outcome === 'died' ? it.outcome : null;
  return {
    ...it,
    speciesId: typeof it.speciesId === 'string' ? it.speciesId : String(it.speciesId ?? ''),
    speciesName: typeof it.speciesName === 'string' ? it.speciesName : '',
    petName: typeof it.petName === 'string' ? it.petName : '',
    outcome,
    ageDays: isNum(it.ageDays) ? it.ageDays : 0,
    endedAt: isNum(it.endedAt) ? it.endedAt : 0,
    petId: typeof it.petId === 'string' ? it.petId : '',
  };
}

/** Validate / migrate any parsed value into a complete GameData object (never throws). */
export function normalizeGameData(raw) {
  const d = defaultGameData();
  if (!isObj(raw)) return d;
  const out = { ...raw };
  out.v = 1;
  out.deviceId = typeof raw.deviceId === 'string' && /^d_[A-Za-z0-9_-]{4,64}$/.test(raw.deviceId) ? raw.deviceId : d.deviceId;
  let pet = null;
  try {
    pet = normalizePet(raw.pet);
  } catch (e) {
    pet = null;
  }
  out.pet = pet;
  out.petSpecies = isObj(raw.petSpecies) && typeof raw.petSpecies.id === 'string' ? raw.petSpecies : null;
  if (!pet) out.petSpecies = null;
  out.collection = Array.isArray(raw.collection) ? raw.collection.map(normalizeCollectionItem).filter(Boolean) : [];
  out.seenEventAt = isNum(raw.seenEventAt) ? raw.seenEventAt : 0;
  out.settings = normalizeSettings(raw.settings);
  return out;
}

/** Storage facade. load() returns defaults when empty/corrupt; save() never throws. */
export function createStorage(adapter = localStorageAdapter(DEFAULT_KEY)) {
  const ad = adapter || memoryAdapter();
  async function write(data) {
    try {
      await ad.set(JSON.stringify(data));
    } catch (e) {
      /* never throw */
    }
  }
  return {
    async load() {
      let str = null;
      try {
        str = await ad.get();
      } catch (e) {
        str = null;
      }
      let parsed = null;
      if (typeof str === 'string' && str) {
        try {
          parsed = JSON.parse(str);
        } catch (e) {
          parsed = null;
        }
      }
      const data = normalizeGameData(parsed);
      // Persist fresh defaults right away so the deviceId is created only once.
      if (!isObj(parsed) || parsed.deviceId !== data.deviceId) await write(data);
      return data;
    },
    async save(data) {
      let clean;
      try {
        clean = normalizeGameData(isObj(data) ? JSON.parse(JSON.stringify(data)) : data);
      } catch (e) {
        return;
      }
      await write(clean);
    },
  };
}
