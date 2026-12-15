// BichoVerso — core simulation. OWNED BY: A1 (core). See CONTRACTS.md §2.
//
// Pure & deterministic: no DOM, no Date.now(), no Math.random(). The same module runs in the browser
// and on the Node server (which predicts push notifications with predictEvents()).
//
// Time model
//   real ms (epoch)  --clock-->  virtual ms:  virtual = anchorVirtual + (real - anchorReal) * scale
//   The simulation advances on whole virtual minutes aligned to an absolute grid (multiples of 60 000 ms).
//   `simNow` is the last processed grid point; partial minutes are carried to the next tick.
//   Per-minute randomness = hash(seed, minuteIndex, salt), so tick(s, t2) === tick(tick(s, t1).state, t2).
//
// Field units (PetState): createdAt, endedAt, lastActionAt.* = real ms;
//   simNow, bornAt, hatchedAt, endedVAt, awakeUntil, napAt, poopQueue[], snackTimes[] = virtual ms.
//   Event.at = real ms (via the clock), Event.vAt = virtual ms. Events may carry an extra `data` object.

import { isAquatic } from '../data/plans.js';
import { eventText, actionText, needText, causeOfDeathText, durationText, ILLNESSES, AQUATIC_ILLNESSES } from './messages.js';

export const STAT_KEYS = ['hunger', 'thirst', 'happiness', 'health', 'energy', 'hygiene'];
export const TIME_SCALES = [1, 10, 60];
export const ACTIONS = ['feed', 'snack', 'water', 'medicate', 'play', 'clean', 'sleep', 'wake', 'pet'];
export const EVENT_TYPES = [
  'hatched', 'grew', 'hungry', 'starving', 'thirsty', 'parched', 'bored', 'tired', 'dirty', 'pooped',
  'fell_asleep', 'woke_up', 'sick', 'critical', 'recovered', 'died', 'graduated',
];

const MIN = 60000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

/** Tuning constants (rates are per virtual hour). Exported read-only for UI/tests. */
export const RULES = Object.freeze({
  hatchMs: MIN,
  hatchAwakeMs: 90 * MIN, // a newborn stays awake a while even if it hatches at night
  babyMs: 1 * DAY,
  childMs: 3 * DAY,
  elderFrac: 0.7,
  defaultLifespanDays: 21,
  // decay (awake, adult). hunger/thirst × species.metabolism
  hungerPerH: 6,
  thirstPerH: 8,
  happinessPerH: 4,
  energyPerH: 5,
  energyRecoverPerH: 12,
  hygienePerH: 1,
  hygienePerPoopH: 2,
  babyMul: 1.1,
  childMul: 1.05,
  elderEnergyMul: 1.1,
  sleepMul: 0.4,
  sickHappinessMul: 1.75,
  // health
  dmgHungerPerH: 1.1,
  dmgThirstPerH: 1.3,
  dmgSickPerH: 1.1,
  dmgDirtyPerH: 0.5,
  dmgSadPerH: 0.5,
  healPerH: 1,
  // sickness probability per hour
  sickBase: 0.002,
  sickPerPoop: 0.012,
  sickDirty: 0.02,
  sickStarving: 0.025,
  sickWeak: 0.03,
  // sleep
  exhaustedEnergy: 5,
  napWakeEnergy: 95,
  minNapMs: 60 * MIN,
  preWindowMin: 90,
  nightWakeHoldMs: 2 * HOUR,
  tiredWakeHoldMs: 45 * MIN,
  // poops
  maxPoops: 5,
  feedPoopChance: 0.65,
  snackPoopChance: 0.5,
  // actions
  feedHunger: 35,
  feedHappiness: 2,
  feedFullAbove: 90,
  fullPenalty: 2,
  snackHunger: 12,
  snackHappiness: 15,
  snackFullAbove: 95,
  snackWindowMs: 6 * HOUR,
  snackMaxInWindow: 3,
  snackHealthPenalty: 4,
  waterThirst: 40,
  waterRefuseAbove: 92,
  aquaticWaterHygiene: 10,
  medHealth: 15,
  medHappiness: 8,
  boostHealthBelow: 60,
  boostHealth: 5,
  playMinEnergy: 15,
  playHappiness: 20,
  playBonusHappiness: 15,
  playEnergy: 12,
  playHunger: 5,
  playThirst: 8,
  cleanHygiene: 60,
  petHappiness: 6,
  petCooldownMs: 30000,
  wakeNightPenalty: 10,
  // housekeeping
  logMax: 60,
  maxPredictMs: 40 * DAY,
});
const R = RULES;

const SEVERITY = {
  hatched: 'info', grew: 'info', hungry: 'warn', starving: 'danger', thirsty: 'warn', parched: 'danger',
  bored: 'warn', tired: 'info', dirty: 'warn', pooped: 'info', fell_asleep: 'info', woke_up: 'info',
  sick: 'danger', critical: 'danger', recovered: 'info', died: 'danger', graduated: 'info',
};

const SALT = { sick: 11, illness: 12, doses: 13, poopChance: 21, poopDelay: 22, id: 31 };
const START_STATS = { hunger: 75, thirst: 75, happiness: 85, health: 100, energy: 90, hygiene: 100 };
const FLAG_KEYS = ['hungry', 'starving', 'thirsty', 'parched', 'bored', 'tired', 'dirty', 'critical'];

// ---------------------------------------------------------------------------------------------
// Hashing / small helpers

function mix32(h) {
  h ^= h >>> 16;
  h = Math.imul(h, 0x7feb352d);
  h ^= h >>> 15;
  h = Math.imul(h, 0x846ca68b);
  h ^= h >>> 16;
  return h >>> 0;
}

/** Deterministic uniform [0,1) from (seed, n, salt). n may be any non-negative integer. */
export function hashRandom(seed, n, salt) {
  const lo = n >>> 0;
  const hi = Math.floor(n / 4294967296) >>> 0;
  let h = mix32((seed ^ 0x9e3779b9) >>> 0);
  h = mix32((h ^ lo) >>> 0);
  h = mix32((h ^ hi ^ 0x85ebca6b) >>> 0);
  h = mix32((h ^ Math.imul(salt + 1, 0xcc9e2d51)) >>> 0);
  return h / 4294967296;
}

/** 32-bit hash of a string (for string seeds). */
export function hashString(str) {
  str = String(str);
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return mix32(h >>> 0);
}

const clamp = (x) => (x > 0 ? (x < 100 ? Math.round(x * 1e4) / 1e4 : 100) : 0);
const isNum = (x) => typeof x === 'number' && Number.isFinite(x);
const floorMin = (v) => Math.floor(v / MIN) * MIN;
const clone = (o) => JSON.parse(JSON.stringify(o));

// ---------------------------------------------------------------------------------------------
// Clock

/** Virtual (game-clock) ms for a real epoch ms. */
export function realToVirtual(state, realMs) {
  const c = state.clock;
  return c.anchorVirtual + (realMs - c.anchorReal) * c.scale;
}

/** Real epoch ms at which the game clock shows `virtualMs` (with the current clock). */
export function virtualToReal(state, virtualMs) {
  const c = state.clock;
  return c.anchorReal + (virtualMs - c.anchorVirtual) / c.scale;
}

function localMinuteOfDay(v, tzOffsetMin) {
  const m = Math.floor(v / MIN) + (tzOffsetMin | 0);
  return ((m % 1440) + 1440) % 1440;
}

function windowOf(nocturnal) {
  return nocturnal ? { start: 8 * 60, end: 17 * 60 } : { start: 22 * 60, end: 7 * 60 };
}

function inWindow(mod, nocturnal) {
  const w = windowOf(nocturnal);
  return w.start < w.end ? mod >= w.start && mod < w.end : mod >= w.start || mod < w.end;
}

/** Minutes until the next sleep window starts (0 = now inside/at start). */
function minutesToWindow(mod, nocturnal) {
  return (windowOf(nocturnal).start - mod + 1440) % 1440;
}

// ---------------------------------------------------------------------------------------------
// Species parameters

function params(species) {
  const sp = species || {};
  let L = Number(sp.lifespanDays);
  if (!Number.isFinite(L) || L <= 0) L = R.defaultLifespanDays;
  L = Math.min(60, Math.max(5, L));
  let met = Number(sp.metabolism);
  if (!Number.isFinite(met) || met <= 0) met = 1;
  met = Math.min(1.6, Math.max(0.5, met));
  const lifespanMs = Math.round(L * 1440) * MIN;
  const elderMs = Math.min(lifespanMs - MIN, Math.max(R.childMs + DAY, Math.round(L * R.elderFrac * 1440) * MIN));
  return { species: sp, nocturnal: !!sp.nocturnal, met, lifespanMs, elderMs, aquatic: isAquatic(sp) };
}

function stageFor(age, P) {
  if (age < R.babyMs) return 'baby';
  if (age < R.childMs) return 'child';
  if (age < P.elderMs) return 'adult';
  return 'elder';
}

// ---------------------------------------------------------------------------------------------
// State creation / normalization

function emptyMap(keys, val) {
  const o = {};
  for (const k of keys) o[k] = val;
  return o;
}

/** Create a new pet (an egg that hatches 1 virtual minute later). */
export function createPet({ species, name, now, seed, timeScale = 1, tzOffsetMin } = {}) {
  const t = isNum(now) ? Math.round(now) : 0;
  const sp = species || {};
  let sd;
  if (isNum(seed)) sd = seed >>> 0;
  else if (seed != null) sd = hashString(seed);
  else sd = hashString(`${sp.id || ''}|${name || ''}|${t}`);
  const scale = isNum(timeScale) && timeScale > 0 ? timeScale : 1;
  const tz = isNum(tzOffsetMin) ? Math.round(tzOffsetMin) : 0;
  const v = t; // virtual clock starts equal to real time
  const idNum = Math.floor(hashRandom(sd, Math.floor(t / 1000), SALT.id) * 2 ** 32);
  return {
    v: 1,
    id: `p_${t.toString(36)}${idNum.toString(36)}`,
    speciesId: sp.id || null,
    name: String(name || '').trim() || 'Bichinho',
    seed: sd,
    createdAt: t,
    clock: { scale, anchorReal: t, anchorVirtual: v },
    simNow: floorMin(v),
    tzOffsetMin: tz,
    bornAt: v,
    hatchedAt: null,
    stage: 'egg',
    stats: { ...START_STATS },
    poops: 0,
    sick: false,
    sickDosesLeft: 0,
    illness: null,
    asleep: false,
    sleepReason: null,
    alive: true,
    endedAt: null,
    endedVAt: null,
    outcome: null,
    causeOfDeath: null,
    flags: emptyMap(FLAG_KEYS, false),
    counters: emptyMap(ACTIONS, 0),
    lastActionAt: emptyMap(ACTIONS, null),
    log: [],
    poopQueue: [],
    snackTimes: [],
    awakeUntil: 0,
    napAt: null,
  };
}

/**
 * Validate & fill missing fields of a (possibly old/partial) PetState. Returns a new object,
 * or null when the input is unusable. Unknown fields are preserved.
 */
export function normalizePet(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const c = raw.clock;
  if (!c || !isNum(c.scale) || c.scale <= 0 || !isNum(c.anchorReal) || !isNum(c.anchorVirtual)) return null;
  if (!raw.stats || typeof raw.stats !== 'object') return null;
  const s = clone(raw);
  if (!isNum(s.simNow)) s.simNow = floorMin(realToVirtual(s, c.anchorReal));
  s.simNow = floorMin(s.simNow);
  s.v = 1;
  if (typeof s.id !== 'string' || !s.id) s.id = `p_${Math.abs(Math.round(s.simNow)).toString(36)}`;
  if (typeof s.speciesId !== 'string') s.speciesId = s.speciesId == null ? null : String(s.speciesId);
  s.name = String(s.name || '').trim() || 'Bichinho';
  s.seed = isNum(s.seed) ? s.seed >>> 0 : hashString(String(s.seed ?? s.id));
  if (!isNum(s.createdAt)) s.createdAt = c.anchorReal;
  s.tzOffsetMin = isNum(s.tzOffsetMin) ? Math.round(s.tzOffsetMin) : 0;
  if (!isNum(s.bornAt)) s.bornAt = s.simNow;
  if (!isNum(s.hatchedAt)) s.hatchedAt = null;
  if (!['egg', 'baby', 'child', 'adult', 'elder'].includes(s.stage)) s.stage = s.hatchedAt == null ? 'egg' : 'adult';
  if (s.stage !== 'egg' && s.hatchedAt == null) s.hatchedAt = s.bornAt;
  for (const k of STAT_KEYS) s.stats[k] = isNum(s.stats[k]) ? clamp(s.stats[k]) : START_STATS[k];
  s.poops = isNum(s.poops) ? Math.max(0, Math.min(R.maxPoops, Math.round(s.poops))) : 0;
  s.sick = !!s.sick;
  s.sickDosesLeft = s.sick ? Math.max(1, Math.round(isNum(s.sickDosesLeft) ? s.sickDosesLeft : 1)) : 0;
  s.illness = s.sick ? (typeof s.illness === 'string' && s.illness ? s.illness : 'virose') : null;
  s.asleep = !!s.asleep;
  s.sleepReason = s.asleep ? (['night', 'tired', 'manual'].includes(s.sleepReason) ? s.sleepReason : 'manual') : null;
  s.alive = s.alive !== false;
  if (!['died', 'graduated'].includes(s.outcome)) s.outcome = s.alive ? null : 'died';
  if (s.alive) s.outcome = null;
  if (!isNum(s.endedAt)) s.endedAt = null;
  if (!isNum(s.endedVAt)) s.endedVAt = s.alive ? null : s.simNow;
  if (typeof s.causeOfDeath !== 'string') s.causeOfDeath = null;
  const flags = s.flags && typeof s.flags === 'object' ? s.flags : {};
  s.flags = {};
  for (const k of FLAG_KEYS) s.flags[k] = !!flags[k];
  const counters = s.counters && typeof s.counters === 'object' ? s.counters : {};
  s.counters = {};
  for (const k of ACTIONS) s.counters[k] = isNum(counters[k]) ? counters[k] : 0;
  const last = s.lastActionAt && typeof s.lastActionAt === 'object' ? s.lastActionAt : {};
  s.lastActionAt = {};
  for (const k of ACTIONS) s.lastActionAt[k] = isNum(last[k]) ? last[k] : null;
  s.log = Array.isArray(s.log) ? s.log.filter((e) => e && typeof e === 'object' && typeof e.type === 'string').slice(-R.logMax) : [];
  s.poopQueue = Array.isArray(s.poopQueue) ? s.poopQueue.filter(isNum).sort((a, b) => a - b).slice(0, R.maxPoops) : [];
  s.snackTimes = Array.isArray(s.snackTimes) ? s.snackTimes.filter(isNum).slice(-10) : [];
  s.awakeUntil = isNum(s.awakeUntil) ? s.awakeUntil : 0;
  s.napAt = isNum(s.napAt) ? s.napAt : null;
  return s;
}

// ---------------------------------------------------------------------------------------------
// Simulation step

function makeEvent(s, P, type, vAt, data, notify) {
  const ev = {
    type,
    at: Math.round(virtualToReal(s, vAt)),
    vAt,
    severity: SEVERITY[type] || 'info',
    notify: !!notify,
    title: '',
    body: '',
    data: data || {},
  };
  const txt = eventText(ev, s, P.species);
  ev.title = txt.title;
  ev.body = txt.body;
  return ev;
}

function finish(s, P, out, t, outcome, extra) {
  const ageMs = s.hatchedAt == null ? 0 : t - s.hatchedAt;
  s.alive = false;
  s.outcome = outcome;
  s.endedVAt = t;
  s.endedAt = Math.round(virtualToReal(s, t));
  s.asleep = false;
  s.sleepReason = null;
  out.push(makeEvent(s, P, outcome, t, { ageMs, stage: s.stage, ...extra }, true));
}

function fallAsleep(s, P, out, t, reason) {
  s.asleep = true;
  s.sleepReason = reason;
  s.napAt = t;
  out.push(makeEvent(s, P, 'fell_asleep', t, { reason }, false));
}

function wakeUp(s, P, out, t, reason) {
  s.asleep = false;
  s.sleepReason = null;
  s.napAt = null;
  out.push(makeEvent(s, P, 'woke_up', t, { reason }, reason === 'night'));
}

/** Advance exactly one virtual minute: [simNow, simNow + 1 min). */
function stepMinute(s, P, out) {
  const t = s.simNow + MIN;
  s.simNow = t;

  if (s.stage === 'egg') {
    if (t >= s.bornAt + R.hatchMs) {
      s.stage = 'baby';
      s.hatchedAt = t;
      s.awakeUntil = t + R.hatchAwakeMs;
      out.push(makeEvent(s, P, 'hatched', t, { stage: 'baby' }, true));
    }
    return;
  }

  const age = t - s.hatchedAt;
  if (age >= P.lifespanMs) {
    finish(s, P, out, t, 'graduated', {});
    return;
  }
  const stage = stageFor(age, P);
  if (stage !== s.stage) {
    s.stage = stage;
    out.push(makeEvent(s, P, 'grew', t, { stage }, true));
  }

  const st = s.stats;
  const f = s.flags;

  // --- sleep / wake transitions
  const mod = localMinuteOfDay(t, s.tzOffsetMin);
  const inWin = inWindow(mod, P.nocturnal);
  if (s.asleep) {
    if (inWin) {
      if (s.sleepReason !== 'night') s.sleepReason = 'night';
    } else if (s.sleepReason === 'night') {
      wakeUp(s, P, out, t, 'night');
    } else if (
      st.energy >= R.napWakeEnergy
      && minutesToWindow(mod, P.nocturnal) > R.preWindowMin
      && (s.sleepReason !== 'manual' || s.napAt == null || t - s.napAt >= R.minNapMs)
    ) {
      wakeUp(s, P, out, t, s.sleepReason);
    }
  } else if (t >= s.awakeUntil) {
    if (inWin) fallAsleep(s, P, out, t, 'night');
    else if (st.energy <= R.exhaustedEnergy) fallAsleep(s, P, out, t, 'tired');
  }
  const asleep = s.asleep;

  // --- decay
  const stageMul = stage === 'baby' ? R.babyMul : stage === 'child' ? R.childMul : 1;
  const k = (stageMul * (asleep ? R.sleepMul : 1)) / 60;
  st.hunger = clamp(st.hunger - R.hungerPerH * P.met * k);
  st.thirst = clamp(st.thirst - R.thirstPerH * P.met * k);
  st.happiness = clamp(st.happiness - R.happinessPerH * k * (s.sick ? R.sickHappinessMul : 1));
  st.energy = asleep
    ? clamp(st.energy + R.energyRecoverPerH / 60)
    : clamp(st.energy - (R.energyPerH * (stage === 'elder' ? R.elderEnergyMul : 1)) / 60);
  st.hygiene = clamp(st.hygiene - (R.hygienePerH + R.hygienePerPoopH * s.poops) / 60);

  // --- poops (scheduled by meals)
  if (s.poopQueue.length && s.poopQueue[0] <= t) {
    s.poopQueue.shift();
    if (s.poops < R.maxPoops) {
      s.poops += 1;
      out.push(makeEvent(s, P, 'pooped', t, { poops: s.poops }, s.poops >= 2 && !asleep));
    }
  }

  // --- sickness
  const m = t / MIN;
  if (!s.sick) {
    let p = R.sickBase + R.sickPerPoop * s.poops;
    if (st.hygiene < 30) p += R.sickDirty;
    if (st.hunger < 15) p += R.sickStarving;
    if (st.thirst < 15) p += R.sickStarving;
    if (st.health < 40) p += R.sickWeak;
    if (hashRandom(s.seed, m, SALT.sick) < p / 60) {
      const list = P.aquatic ? AQUATIC_ILLNESSES : ILLNESSES;
      const ill = list[Math.floor(hashRandom(s.seed, m, SALT.illness) * list.length)];
      s.sick = true;
      s.illness = ill.name;
      s.sickDosesLeft = hashRandom(s.seed, m, SALT.doses) < 0.55 ? 1 : 2;
      out.push(makeEvent(s, P, 'sick', t, { illness: ill.name }, true));
    }
  }

  // --- health
  let dmg = 0;
  let worst = 0;
  let cause = null;
  if (st.thirst <= 0) { dmg += R.dmgThirstPerH; worst = R.dmgThirstPerH; cause = 'thirst'; }
  if (st.hunger <= 0) { dmg += R.dmgHungerPerH; if (R.dmgHungerPerH > worst) { worst = R.dmgHungerPerH; cause = 'hunger'; } }
  if (s.sick) { dmg += R.dmgSickPerH; if (R.dmgSickPerH > worst) { worst = R.dmgSickPerH; cause = 'sick'; } }
  if (st.hygiene < 15) { dmg += R.dmgDirtyPerH; if (R.dmgDirtyPerH > worst) { worst = R.dmgDirtyPerH; cause = 'dirty'; } }
  if (st.happiness <= 0) { dmg += R.dmgSadPerH; if (R.dmgSadPerH > worst) { worst = R.dmgSadPerH; cause = 'sad'; } }
  if (dmg > 0) {
    st.health = clamp(st.health - dmg / 60);
  } else if (!s.sick && st.hunger > 50 && st.thirst > 50 && st.happiness > 50 && st.hygiene > 50) {
    st.health = clamp(st.health + R.healPerH / 60);
  }
  if (st.health <= 0) {
    s.causeOfDeath = causeOfDeathText(cause, P.species, s.illness);
    finish(s, P, out, t, 'died', { cause: s.causeOfDeath });
    return;
  }

  // --- threshold events with hysteresis (re-arm first, then fire).
  // Warn-level needs only fire while awake (they fire on waking if still unmet); dangers fire anytime.
  if (f.hungry && st.hunger >= 45) f.hungry = false;
  if (f.starving && st.hunger >= 25) f.starving = false;
  if (f.thirsty && st.thirst >= 45) f.thirsty = false;
  if (f.parched && st.thirst >= 25) f.parched = false;
  if (f.bored && st.happiness >= 40) f.bored = false;
  if (f.tired && st.energy >= 30) f.tired = false;
  if (f.dirty && st.hygiene >= 45 && s.poops < 3) f.dirty = false;
  if (f.critical && st.health >= 40) f.critical = false;

  if (!f.starving && st.hunger <= 10) {
    f.starving = true; f.hungry = true;
    out.push(makeEvent(s, P, 'starving', t, {}, true));
  } else if (!f.hungry && st.hunger <= 30 && !asleep) {
    f.hungry = true;
    out.push(makeEvent(s, P, 'hungry', t, {}, true));
  }
  if (!f.parched && st.thirst <= 10) {
    f.parched = true; f.thirsty = true;
    out.push(makeEvent(s, P, 'parched', t, {}, true));
  } else if (!f.thirsty && st.thirst <= 30 && !asleep) {
    f.thirsty = true;
    out.push(makeEvent(s, P, 'thirsty', t, {}, true));
  }
  if (!f.bored && st.happiness <= 25 && !asleep) {
    f.bored = true;
    out.push(makeEvent(s, P, 'bored', t, {}, true));
  }
  if (!f.tired && st.energy <= 15 && !asleep) {
    f.tired = true;
    out.push(makeEvent(s, P, 'tired', t, {}, false));
  }
  if (!f.dirty && (st.hygiene <= 30 || s.poops >= 3) && !asleep) {
    f.dirty = true;
    out.push(makeEvent(s, P, 'dirty', t, { poops: s.poops }, true));
  }
  if (!f.critical && st.health <= 25) {
    f.critical = true;
    out.push(makeEvent(s, P, 'critical', t, {}, true));
  }

  // --- one push per moment: info-level notifications yield to warn/danger ones of the same minute
  // (the morning "acordou" or a "pooped" are redundant next to "com fome" / "precisa de limpeza").
  let strong = false;
  for (let i = out.length - 1; i >= 0 && out[i].vAt === t; i--) {
    if (out[i].notify && out[i].severity !== 'info') { strong = true; break; }
  }
  if (strong) {
    for (let i = out.length - 1; i >= 0 && out[i].vAt === t; i--) {
      if (out[i].severity === 'info') out[i].notify = false;
    }
  }
}

/** Advance the (mutable, normalized) state to the virtual grid point `target`. */
function advance(s, P, target, out) {
  while (s.alive && s.simNow < target) stepMinute(s, P, out);
  if (!s.alive && target > s.simNow) s.simNow = target;
}

function appendLog(s, events) {
  if (!events.length) return;
  const log = s.log.concat(events);
  s.log = log.length > R.logMax ? log.slice(log.length - R.logMax) : log;
}

function prepare(state) {
  const s = normalizePet(state);
  if (!s) throw new TypeError('BichoVerso sim: invalid pet state');
  return s;
}

// ---------------------------------------------------------------------------------------------
// Public API

/** Advance the simulation to real time `now`. Returns a new state and the events that happened. */
export function tick(state, now, species) {
  const s = prepare(state);
  const events = [];
  if (!isNum(now)) return { state: s, events };
  const P = params(species);
  advance(s, P, floorMin(realToVirtual(s, now)), events);
  appendLog(s, events);
  return { state: s, events };
}

/** Change the game speed. Ticks to `now` first, then rebases the clock (virtual time stays continuous). */
export function setTimeScale(state, scale, now, species) {
  const { state: s, events } = tick(state, now, species);
  if (!isNum(scale) || scale <= 0 || !isNum(now)) return { state: s, events };
  const v = realToVirtual(s, now);
  s.clock = { scale, anchorReal: now, anchorVirtual: v };
  return { state: s, events };
}

/**
 * Events with notify:true that will happen between `now` and `now + horizonMs` if nobody interacts.
 * Exactly the events tick() would produce for the same span (same code path). Work is capped at
 * death/graduation and at RULES.maxPredictMs of virtual time.
 */
export function predictEvents(state, species, now, horizonMs = 3 * DAY) {
  const s = prepare(state);
  if (!isNum(now)) return [];
  const P = params(species);
  advance(s, P, floorMin(realToVirtual(s, now)), []);
  const h = isNum(horizonMs) && horizonMs > 0 ? horizonMs : 0;
  const end = Math.min(floorMin(realToVirtual(s, now + h)), s.simNow + R.maxPredictMs);
  const out = [];
  advance(s, P, end, out);
  return out.filter((e) => e.notify);
}

function result(ok, anim, message) {
  return { ok, message, anim, deltas: {} };
}

function sortedInsert(arr, x) {
  let i = arr.length;
  while (i > 0 && arr[i - 1] > x) i--;
  arr.splice(i, 0, x);
}

/** Player action at real time `now` (ticks to `now` first). */
export function act(state, action, now, species, opts = {}) {
  const { state: s, events } = tick(state, now, species);
  const P = params(species);
  const sp = P.species;
  const st = s.stats;
  const before = { ...st };
  const v = isNum(now) ? Math.max(realToVirtual(s, now), s.simNow) : s.simNow;
  const vMin = Math.floor(v / MIN);
  const variation = vMin + (s.counters[action] || 0);
  const txt = (outcome, data) => actionText(action, outcome, s, sp, { n: variation, ...data });
  const actionEvents = [];
  let res;

  if (!ACTIONS.includes(action)) {
    res = result(false, 'refuse', actionText(action, 'unknown', s, sp));
  } else if (!s.alive) {
    res = result(false, 'refuse', actionText(action, s.outcome === 'graduated' ? 'graduated' : 'dead', s, sp));
  } else if (s.stage === 'egg') {
    if (action === 'pet') res = result(true, 'pet', txt('egg'));
    else res = result(false, 'refuse', actionText(action, 'egg', s, sp));
  } else if (s.asleep && (action === 'feed' || action === 'snack' || action === 'water' || action === 'play')) {
    res = result(false, 'refuse', actionText(action, 'asleep', s, sp));
  } else {
    const mod = localMinuteOfDay(v, s.tzOffsetMin);
    const inWin = inWindow(mod, P.nocturnal);
    switch (action) {
      case 'feed': {
        if (st.hunger > R.feedFullAbove) {
          st.happiness = clamp(st.happiness - R.fullPenalty);
          res = result(false, 'refuse', txt('full'));
          break;
        }
        st.hunger = clamp(st.hunger + R.feedHunger);
        st.happiness = clamp(st.happiness + R.feedHappiness);
        schedulePoop(s, vMin, v, R.feedPoopChance, 2 * HOUR, 2 * HOUR, 1);
        res = result(true, 'feed', txt('ok'));
        break;
      }
      case 'snack': {
        if (st.hunger > R.snackFullAbove) {
          res = result(false, 'refuse', txt('full'));
          break;
        }
        st.hunger = clamp(st.hunger + R.snackHunger);
        st.happiness = clamp(st.happiness + R.snackHappiness);
        s.snackTimes = s.snackTimes.filter((x) => v - x < R.snackWindowMs);
        s.snackTimes.push(v);
        schedulePoop(s, vMin, v, R.snackPoopChance, 1 * HOUR, 2 * HOUR, 2);
        if (s.snackTimes.length > R.snackMaxInWindow) {
          st.health = Math.max(Math.min(st.health, 1), clamp(st.health - R.snackHealthPenalty));
          res = result(true, 'snack', txt('tooMany'));
        } else {
          res = result(true, 'snack', txt('ok'));
        }
        break;
      }
      case 'water': {
        if (P.aquatic) {
          if (st.thirst > R.waterRefuseAbove && st.hygiene > 90) { res = result(false, 'refuse', txt('cleanAlready')); break; }
          st.thirst = clamp(st.thirst + R.waterThirst);
          st.hygiene = clamp(st.hygiene + R.aquaticWaterHygiene);
        } else {
          if (st.thirst > R.waterRefuseAbove) { res = result(false, 'refuse', txt('notThirsty')); break; }
          st.thirst = clamp(st.thirst + R.waterThirst);
        }
        res = result(true, 'water', txt('ok'));
        break;
      }
      case 'medicate': {
        if (s.sick) {
          s.sickDosesLeft = Math.max(0, s.sickDosesLeft - 1);
          st.happiness = clamp(st.happiness - R.medHappiness);
          const illness = s.illness;
          if (s.sickDosesLeft <= 0) {
            s.sick = false;
            s.illness = null;
            s.sickDosesLeft = 0;
            st.health = clamp(st.health + R.medHealth);
            res = result(true, 'medicate', txt('cured', { illness }));
            actionEvents.push(makeEvent(s, P, 'recovered', v, { illness }, false));
          } else {
            res = result(true, 'medicate', txt('dose', { illness, left: s.sickDosesLeft }));
          }
        } else if (st.health < R.boostHealthBelow) {
          st.health = clamp(st.health + R.boostHealth);
          st.happiness = clamp(st.happiness - R.medHappiness / 2);
          res = result(true, 'medicate', txt('boost'));
        } else {
          res = result(false, 'refuse', txt('notSick'));
        }
        break;
      }
      case 'play': {
        if (st.energy < R.playMinEnergy) { res = result(false, 'refuse', txt('tired')); break; }
        let bonus = Number(opts && opts.bonus);
        if (!Number.isFinite(bonus)) bonus = 0;
        bonus = Math.min(1, Math.max(0, bonus));
        st.happiness = clamp(st.happiness + R.playHappiness + R.playBonusHappiness * bonus);
        st.energy = clamp(st.energy - R.playEnergy);
        st.hunger = clamp(st.hunger - R.playHunger);
        st.thirst = clamp(st.thirst - R.playThirst);
        res = result(true, 'play', txt('ok', { bonus }));
        break;
      }
      case 'clean': {
        if (s.poops === 0 && st.hygiene >= 90) { res = result(false, 'refuse', txt('already')); break; }
        s.poops = 0;
        st.hygiene = clamp(st.hygiene + R.cleanHygiene);
        res = result(true, 'clean', txt('ok'));
        break;
      }
      case 'sleep': {
        if (s.asleep) { res = result(false, 'refuse', txt('already')); break; }
        s.asleep = true;
        s.sleepReason = inWin ? 'night' : 'manual';
        s.napAt = v;
        s.awakeUntil = 0;
        res = result(true, 'sleep', txt('ok', { night: inWin }));
        break;
      }
      case 'wake': {
        if (!s.asleep) { res = result(false, 'refuse', txt('already')); break; }
        const wasTired = s.sleepReason === 'tired';
        s.asleep = false;
        s.sleepReason = null;
        s.napAt = null;
        if (inWin) {
          st.happiness = clamp(st.happiness - R.wakeNightPenalty);
          s.awakeUntil = v + R.nightWakeHoldMs;
          res = result(true, 'wake', txt('night'));
        } else {
          s.awakeUntil = wasTired ? v + R.tiredWakeHoldMs : v;
          res = result(true, 'wake', txt('ok'));
        }
        break;
      }
      case 'pet': {
        const last = s.lastActionAt.pet;
        if (isNum(last) && isNum(now) && now - last < R.petCooldownMs && now >= last) {
          res = result(true, 'pet', txt('cooldown'));
          res.effective = false;
          break;
        }
        st.happiness = clamp(st.happiness + R.petHappiness);
        res = result(true, 'pet', txt(s.asleep ? 'sleeping' : 'ok'));
        break;
      }
      default:
        res = result(false, 'refuse', actionText(action, 'unknown', s, sp));
    }
  }

  if (res.ok && res.effective !== false && ACTIONS.includes(action)) {
    s.counters[action] += 1;
    if (isNum(now)) s.lastActionAt[action] = now;
  }
  delete res.effective;
  for (const k of STAT_KEYS) {
    const d = Math.round(st[k] - before[k]);
    if (d) res.deltas[k] = d;
  }
  if (actionEvents.length) {
    for (const e of actionEvents) e.at = isNum(now) ? Math.round(now) : e.at;
    appendLog(s, actionEvents);
    events.push(...actionEvents);
  }
  return { state: s, events, result: res };
}

function schedulePoop(s, vMin, v, chance, minDelay, spread, salt) {
  const n = vMin * 16 + ((s.counters.feed + s.counters.snack * 3 + salt) & 15);
  if (hashRandom(s.seed, n, SALT.poopChance) >= chance) return;
  const due = floorMin(v + minDelay + hashRandom(s.seed, n, SALT.poopDelay) * spread);
  if (s.poopQueue.length >= R.maxPoops) return;
  sortedInsert(s.poopQueue, due);
}

function avgStats(st) {
  let sum = 0;
  for (const k of STAT_KEYS) sum += st[k];
  return sum / STAT_KEYS.length;
}

/** Derived, display-oriented status (does not advance the simulation). */
export function getStatus(state, now, species) {
  const s = state;
  const P = params(species);
  const st = s.stats;
  const vNow = isNum(now) ? realToVirtual(s, now) : s.simNow;
  const alive = s.alive !== false;
  const stage = s.stage;
  const refV = alive ? Math.max(vNow, s.simNow) : (isNum(s.endedVAt) ? s.endedVAt : s.simNow);
  const ageMs = s.hatchedAt == null ? 0 : Math.max(0, refV - s.hatchedAt);
  const mod = localMinuteOfDay(vNow, s.tzOffsetMin);
  const isNight = mod >= 19 * 60 || mod < 6 * 60;
  const sleepWindow = inWindow(mod, P.nocturnal);
  const asleep = alive && !!s.asleep;

  const needs = [];
  if (alive && stage !== 'egg') {
    const add = (key, level, extra) => needs.push({ key, level, text: needText(key, level, species, extra) });
    if (s.sick) needs.push({ key: 'health', level: 'danger', text: needText('sick', 'danger', species, { illness: s.illness }) });
    else if (st.health <= 25) add('health', 'danger');
    else if (st.health <= 40) add('health', 'warn');
    if (st.hunger <= 10) add('hunger', 'danger'); else if (st.hunger <= 30) add('hunger', 'warn');
    if (st.thirst <= 10) add('thirst', 'danger'); else if (st.thirst <= 30) add('thirst', 'warn');
    if (st.happiness <= 10) add('happiness', 'danger'); else if (st.happiness <= 25) add('happiness', 'warn');
    if (!asleep) { if (st.energy <= 5) add('energy', 'danger'); else if (st.energy <= 15) add('energy', 'warn'); }
    if (st.hygiene <= 15) add('hygiene', 'danger'); else if (st.hygiene <= 30) add('hygiene', 'warn');
    if (s.poops > 0) needs.push({ key: 'hygiene', level: s.poops >= 3 ? 'danger' : 'warn', text: needText('poop', 'warn', species, { poops: s.poops }) });
    needs.sort((a, b) => (a.level === b.level ? 0 : a.level === 'danger' ? -1 : 1));
  }

  let mood;
  if (!alive) mood = s.outcome === 'graduated' ? 'graduated' : 'dead';
  else if (stage === 'egg') mood = 'egg';
  else if (asleep) mood = 'sleeping';
  else if (st.health <= 25) mood = 'critical';
  else if (s.sick) mood = 'sick';
  else if (Math.min(st.hunger, st.thirst) <= 30) mood = st.hunger <= st.thirst ? 'hungry' : 'thirsty';
  else if (st.hygiene <= 30 || s.poops >= 3) mood = 'dirty';
  else if (st.energy <= 15) mood = 'tired';
  else if (st.happiness <= 25) mood = 'bored';
  else if (avgStats(st) >= 70) mood = 'happy';
  else mood = 'content';

  let nextStageAt = null;
  if (alive) {
    let nextV = null;
    if (stage === 'egg') nextV = Math.ceil((s.bornAt + R.hatchMs) / MIN) * MIN;
    else if (s.hatchedAt != null) {
      if (stage === 'baby') nextV = s.hatchedAt + R.babyMs;
      else if (stage === 'child') nextV = s.hatchedAt + R.childMs;
      else if (stage === 'adult') nextV = s.hatchedAt + P.elderMs;
    }
    if (nextV != null) nextStageAt = Math.round(virtualToReal(s, nextV));
  }

  const stats = {};
  for (const k of STAT_KEYS) stats[k] = Math.round(st[k]);

  return {
    mood,
    stage,
    ageMs,
    ageText: durationText(ageMs),
    isNight,
    asleep,
    alive,
    needs,
    virtualNow: vNow,
    nextStageAt,
    // extras (not in the contract, handy for the UI)
    sleepWindow,
    sleepReason: asleep ? s.sleepReason : null,
    sick: !!s.sick,
    illness: s.illness || null,
    poops: s.poops || 0,
    stats,
    graduatesAt: alive && s.hatchedAt != null ? Math.round(virtualToReal(s, s.hatchedAt + P.lifespanMs)) : null,
    lifespanDays: P.lifespanMs / DAY,
  };
}
