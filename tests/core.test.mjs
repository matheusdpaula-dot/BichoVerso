// BichoVerso — core tests (sim.js, messages.js, storage.js). Run: node tests/core.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  STAT_KEYS, TIME_SCALES, RULES, createPet, tick, act, setTimeScale, predictEvents, getStatus,
  virtualToReal, realToVirtual, normalizePet,
} from '../public/js/core/sim.js';
import {
  eventText, actionText, statLabel, actionLabel, STAT_LABELS, ACTION_LABELS, speciesGender, speciesNoun,
} from '../public/js/core/messages.js';
import { createStorage, memoryAdapter, localStorageAdapter, defaultGameData } from '../public/js/core/storage.js';

const MIN = 60000;
const H = 60 * MIN;
const D = 24 * H;

// ---------------------------------------------------------------------------------------------
// tiny harness
let passed = 0;
const failures = [];
function check(cond, msg) {
  if (cond) passed++;
  else { failures.push(msg); console.error('  FAIL:', msg); }
}
function canon(x) {
  if (Array.isArray(x)) return `[${x.map(canon).join(',')}]`;
  if (x && typeof x === 'object') return `{${Object.keys(x).sort().map((k) => `${JSON.stringify(k)}:${canon(x[k])}`).join(',')}}`;
  return JSON.stringify(x);
}
function same(a, b, msg) {
  const ca = canon(a);
  const cb = canon(b);
  if (ca !== cb) {
    let i = 0;
    while (i < ca.length && ca[i] === cb[i]) i++;
    msg += ` — differs at ${i}: …${ca.slice(Math.max(0, i - 80), i + 80)}… vs …${cb.slice(Math.max(0, i - 80), i + 80)}…`;
  }
  check(ca === cb, msg);
}
async function section(name, fn) {
  const before = failures.length;
  const t = performance.now();
  try { await fn(); } catch (e) { failures.push(`${name}: threw ${e && e.stack}`); console.error(e); }
  const ms = (performance.now() - t).toFixed(0);
  console.log(`${failures.length === before ? 'ok  ' : 'FAIL'} ${name} (${ms} ms)`);
}
function prng(seed) { // test-only PRNG (mulberry32) for random split points
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const localHour = (vAt, tz) => ((((vAt / MIN + tz) % 1440) + 1440) % 1440) / 60;

// ---------------------------------------------------------------------------------------------
// inline species (schema of CONTRACTS §1)
const LION = {
  id: 'leao', name: 'Leão', sci: 'Panthera leo', cls: 'mammal', plan: 'quadruped', variant: 'feline',
  colors: { body: '#d9a441', belly: '#f3e2b8', accent: '#3a2a17', eye: '#c9a227' }, pattern: 'none',
  features: ['mane', 'tail-tuft'], size: 'large', diet: 'carnivore', habitat: 'savanna', region: 'África',
  nocturnal: false, metabolism: 1.1, lifespanDays: 21, status: 'VU', fact: 'Vive em grupos chamados alcateias.',
};
const JAGUAR = { ...LION, id: 'onca-pintada', name: 'Onça-pintada', sci: 'Panthera onca', habitat: 'rainforest', status: 'NT' };
const OWL = {
  id: 'coruja-buraqueira', name: 'Coruja-buraqueira', sci: 'Athene cunicularia', cls: 'bird', plan: 'bird', variant: 'owl',
  colors: { body: '#8a6a45', belly: '#e8d9b8', accent: '#4a3622', eye: '#f2c230' }, pattern: 'spots',
  features: ['big-eyes', 'beak-hooked'], size: 'small', diet: 'insectivore', habitat: 'grassland', region: 'Américas',
  nocturnal: true, metabolism: 1.0, lifespanDays: 21, status: 'LC', fact: 'Faz ninho em buracos no chão.',
};
const FISH = {
  id: 'peixe-palhaco', name: 'Peixe-palhaço', sci: 'Amphiprion ocellaris', cls: 'fish', plan: 'fish', variant: 'generic',
  colors: { body: '#f47a20', belly: '#ffffff', accent: '#111111', eye: '#222222' }, pattern: 'bands',
  features: ['dorsal-fin'], size: 'tiny', diet: 'omnivore', habitat: 'reef', region: 'Indo-Pacífico',
  nocturnal: false, metabolism: 1.2, lifespanDays: 14, status: 'LC', fact: 'Vive entre os tentáculos das anêmonas.',
};

const TZ = -180; // Brasília
const T0 = Date.UTC(2026, 0, 10, 15, 0, 0); // 12:00 local, minute-aligned
const newPet = (sp = LION, opts = {}) => createPet({ species: sp, name: 'Simba', now: T0, seed: 1234, tzOffsetMin: TZ, ...opts });

// A player who visits a few times a day and does the obvious things.
function visit(p, now, sp, sink) {
  const doAct = (a, o) => { const r = act(p, a, now, sp, o); p = r.state; sink.push(...r.events); return r.result; };
  const r = tick(p, now, sp);
  p = r.state;
  sink.push(...r.events);
  if (!p.alive || p.stage === 'egg') return p;
  if (p.asleep && p.sleepReason !== 'night') doAct('wake');
  let n = 0;
  while (p.sick && n++ < 3) doAct('medicate');
  if (p.poops > 0 || p.stats.hygiene < 60) doAct('clean');
  if (!p.asleep) {
    n = 0; while (p.stats.hunger < 75 && n++ < 3) doAct('feed');
    n = 0; while (p.stats.thirst < 75 && n++ < 3) doAct('water');
    n = 0; while (p.stats.happiness < 70 && p.stats.energy >= 20 && n++ < 2) doAct('play', { bonus: 0.6 });
  }
  doAct('pet');
  if (p.stats.health < 60 && !p.sick) doAct('medicate');
  return p;
}

// A pet with some history: fed (poops scheduled), snacks, then left alone.
function seasonedPet(seed, scale = 1, sp = LION) {
  let p = createPet({ species: sp, name: 'Simba', now: T0, seed, tzOffsetMin: TZ, timeScale: scale });
  let t = T0 + 2 * MIN / scale + 1;
  for (const a of ['feed', 'water', 'snack', 'snack', 'play', 'feed']) {
    p = act(p, a, t, sp, { bonus: 0.5 }).state;
    t += 1000;
  }
  return { p, t };
}

// ---------------------------------------------------------------------------------------------
await section('createPet shape & purity', () => {
  const p = newPet();
  for (const k of ['v', 'id', 'speciesId', 'name', 'seed', 'createdAt', 'clock', 'simNow', 'tzOffsetMin', 'bornAt', 'hatchedAt',
    'stage', 'stats', 'poops', 'sick', 'sickDosesLeft', 'illness', 'asleep', 'sleepReason', 'alive', 'endedAt', 'outcome',
    'causeOfDeath', 'flags', 'counters', 'lastActionAt', 'log']) check(k in p, `PetState has ${k}`);
  check(p.v === 1 && p.stage === 'egg' && p.alive === true && p.speciesId === 'leao', 'egg, alive, speciesId');
  check(STAT_KEYS.every((k) => p.stats[k] >= 0 && p.stats[k] <= 100), 'stats in range');
  check(p.simNow % MIN === 0 && p.clock.scale === 1 && p.tzOffsetMin === TZ, 'clock/simNow/tz');
  same(JSON.parse(JSON.stringify(p)), p, 'PetState is plain JSON');
  same(newPet(), p, 'createPet deterministic');
  check(createPet({ species: LION, name: 'X', now: T0 }).tzOffsetMin === 0, 'tzOffsetMin defaults to 0');
  check(TIME_SCALES.join() === '1,10,60', 'TIME_SCALES');
  const src = readFileSync(fileURLToPath(new URL('../public/js/core/sim.js', import.meta.url)), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  check(!/Math\.random|Date\.now|new Date|document\.|window\.|process\.|require\(/.test(src), 'sim.js uses no clock/RNG/DOM/Node APIs');
  const imports = [...src.matchAll(/from\s+'([^']+)'/g)].map((m) => m[1]);
  check(imports.every((i) => i === '../data/plans.js' || i === './messages.js'), 'sim.js imports only plans.js and messages.js');
  const frozen = JSON.stringify(p);
  tick(p, T0 + 3 * D, LION);
  act(p, 'pet', T0 + 5 * MIN, LION);
  check(JSON.stringify(p) === frozen, 'tick/act do not mutate input');
});

await section('hatch after 1 virtual minute', () => {
  const p = newPet();
  const a = tick(p, T0 + 59999, LION);
  check(a.state.stage === 'egg' && a.events.length === 0, 'still an egg at 59.999 s');
  const b = tick(p, T0 + MIN, LION);
  check(b.state.stage === 'baby' && b.events.length === 1 && b.events[0].type === 'hatched', 'hatched at +1 min');
  const ev = b.events[0];
  check(ev.at === T0 + MIN && ev.vAt === T0 + MIN && ev.severity === 'info' && typeof ev.notify === 'boolean', 'event at/vAt/severity');
  check(ev.title.includes('Simba') && ev.body.length > 10, 'hatched text uses name');
  check(b.state.hatchedAt === T0 + MIN && b.state.log.length === 1, 'hatchedAt + log');
  const p60 = createPet({ species: LION, name: 'Rapidinho', now: T0, seed: 9, timeScale: 60, tzOffsetMin: TZ });
  check(tick(p60, T0 + 999, LION).state.stage === 'egg' && tick(p60, T0 + 1000, LION).state.stage === 'baby', 'scale 60: hatches after 1 real second');
  const r = act(p, 'feed', T0 + 30000, LION);
  check(!r.result.ok && r.result.anim === 'refuse', 'egg refuses feed');
  const r2 = act(p, 'pet', T0 + 30000, LION);
  check(r2.result.ok && r2.result.anim === 'pet', 'egg accepts pet');
  check(getStatus(p, T0 + 1000, LION).mood === 'egg', 'mood egg');
});

await section('chunk-equivalence (random splits, scales 1/10/60)', () => {
  let typesSeen = new Set();
  for (const scale of [1, 10, 60]) {
    for (let seed = 1; seed <= 6; seed++) {
      const { p, t } = seasonedPet(seed * 7919, scale);
      const span = (3.5 * D) / scale; // several virtual days (sleep, poops, sickness, death…)
      const end = t + span;
      const ref = tick(p, end, LION);
      ref.events.forEach((e) => typesSeen.add(e.type));
      const rnd = prng(seed * 31 + scale);
      // 1) single random split
      const t1 = t + Math.floor(rnd() * span);
      const a = tick(p, t1, LION);
      const b = tick(a.state, end, LION);
      same(b.state, ref.state, `state equal after split (scale ${scale}, seed ${seed})`);
      same([...a.events, ...b.events], ref.events, `events equal after split (scale ${scale}, seed ${seed})`);
      // 2) many random chunks, with a JSON roundtrip in between (like a server sync)
      const cuts = Array.from({ length: 25 }, () => t + Math.floor(rnd() * span)).sort((x, y) => x - y);
      let s = p;
      const evs = [];
      for (const c of [...cuts, end]) {
        const r = tick(JSON.parse(JSON.stringify(s)), c, LION);
        s = r.state;
        evs.push(...r.events);
      }
      same(s, ref.state, `state equal after 25 chunks (scale ${scale}, seed ${seed})`);
      same(evs, ref.events, `events equal after 25 chunks (scale ${scale}, seed ${seed})`);
    }
  }
  // 3) dense 1-second ticks at scale 60 (like the UI loop) for 2 real minutes = 2 virtual hours
  const { p, t } = seasonedPet(42, 60);
  let s = p;
  const evs = [];
  for (let i = 1; i <= 120; i++) { const r = tick(s, t + i * 1000 + 137, LION); s = r.state; evs.push(...r.events); }
  const ref = tick(p, t + 120 * 1000 + 137, LION);
  same(s, ref.state, 'dense 1 s ticks: same state');
  same(evs, ref.events, 'dense 1 s ticks: same events');
  for (const ty of ['pooped', 'fell_asleep', 'woke_up', 'sick', 'hungry', 'thirsty', 'died', 'critical']) {
    check(typesSeen.has(ty), `chunk scenarios exercised '${ty}'`);
  }
  // partial minutes are carried
  const q = tick(newPet(), T0 + 10 * MIN + 59000, LION).state;
  check(q.simNow === T0 + 10 * MIN, 'simNow stays at last whole minute');
});

await section('predictEvents == events later produced by tick', () => {
  for (const scale of [1, 10, 60]) {
    for (let seed = 1; seed <= 5; seed++) {
      const sp = seed % 2 ? LION : OWL;
      const { p, t } = seasonedPet(seed * 104729, scale, sp);
      const now = t + (2 * H) / scale + 777;
      const horizon = 3 * D;
      const predicted = predictEvents(p, sp, now, horizon);
      const synced = tick(p, now, sp).state;
      const later = tick(synced, now + horizon, sp).events.filter((e) => e.notify);
      same(predicted, later, `prediction matches (scale ${scale}, seed ${seed}, ${sp.id})`);
      check(predicted.length > 0 && predicted.every((e) => e.notify && e.at >= now - 1000), 'predicted events are future notify events');
      check(predicted.every((e, i) => i === 0 || e.at >= predicted[i - 1].at), 'predicted events sorted by time');
      if (scale === 60) check(predicted[predicted.length - 1].type === 'died', 'prediction stops at death (scale 60)');
    }
  }
  // from a cared-for mid-life state
  let p = newPet(JAGUAR);
  const sink = [];
  for (const hh of [0.1, 3, 7, 10, 20, 24, 30, 34]) p = visit(p, T0 + hh * H, JAGUAR, sink);
  const now = T0 + 34 * H + 12345;
  same(predictEvents(p, JAGUAR, now, 2 * D), tick(tick(p, now, JAGUAR).state, now + 2 * D, JAGUAR).events.filter((e) => e.notify), 'prediction matches from cared-for state');
  const dead = tick(newPet(), T0 + 6 * D, LION).state;
  check(predictEvents(dead, LION, T0 + 6 * D).length === 0, 'no predictions for a dead pet');
  // cap: never more than RULES.maxPredictMs of virtual time
  check(RULES.maxPredictMs <= 40 * D, 'prediction cap ≤ 40 virtual days');
});

await section('setTimeScale continuity', () => {
  let p = newPet();
  p = tick(p, T0 + 5 * H, LION).state;
  const now = T0 + 5 * H + 30000;
  const vBefore = realToVirtual(p, now);
  const r = setTimeScale(p, 60, now, LION);
  const s = r.state;
  check(s.clock.scale === 60 && s.clock.anchorReal === now, 'clock rebased');
  check(Math.abs(realToVirtual(s, now) - vBefore) < 1e-6, 'virtual time continuous at the switch');
  check(Math.abs(realToVirtual(s, now + MIN) - (vBefore + H)) < 1e-6, '1 real minute = 1 virtual hour at 60×');
  check(Math.abs(virtualToReal(s, realToVirtual(s, now + 12345)) - (now + 12345)) < 1e-6, 'virtualToReal ∘ realToVirtual = id');
  check(s.simNow === p.simNow, 'simNow unchanged by rebase');
  // continuing after the switch: equals simulating the same virtual span at 1× from the original clock
  const a = tick(s, now + 10 * MIN, LION); // 10 virtual hours
  const ref = tick(p, now + 10 * H, LION); // same virtual end with the old clock
  same(a.state.stats, ref.state.stats, 'same stats for same virtual span across scales');
  same(a.events.map((e) => [e.type, e.vAt]), ref.events.map((e) => [e.type, e.vAt]), 'same events (vAt) across scales');
  check(a.events.every((e) => Math.abs(e.at - Math.round(virtualToReal(s, e.vAt))) <= 1), 'event.at uses the new clock');
  const back = setTimeScale(a.state, 1, now + 10 * MIN, LION).state;
  check(Math.abs(realToVirtual(back, now + 10 * MIN) - realToVirtual(a.state, now + 10 * MIN)) < 1e-6, 'switch back to 1× continuous');
  check(getStatus(back, now + 10 * MIN, LION).virtualNow === realToVirtual(back, now + 10 * MIN), 'getStatus.virtualNow');
});

await section('death under total neglect (1.5–2.5 virtual days)', () => {
  const days = [];
  for (let seed = 1; seed <= 12; seed++) {
    const p = createPet({ species: LION, name: 'Simba', now: T0, seed, tzOffsetMin: TZ });
    const r = tick(p, T0 + 10 * D, LION);
    const died = r.events.find((e) => e.type === 'died');
    check(!!died, `seed ${seed}: died`);
    if (!died) continue;
    days.push((died.vAt - T0) / D);
    check(r.state.alive === false && r.state.outcome === 'died' && typeof r.state.causeOfDeath === 'string' && r.state.causeOfDeath.length > 2, 'dead state fields');
    check(r.events.some((e) => e.type === 'critical' && e.vAt < died.vAt), 'critical warning before death');
    check(died.notify && died.severity === 'danger' && died.body.includes(r.state.causeOfDeath), 'died event notifies with cause');
    check(r.state.endedAt === died.at && r.state.simNow === Math.floor(realToVirtual(p, T0 + 10 * D) / MIN) * MIN, 'endedAt real, simNow jumps after death');
    check(['hungry', 'thirsty', 'starving', 'parched'].every((ty) => r.events.some((e) => e.type === ty)), 'need warnings fired');
  }
  days.sort((a, b) => a - b);
  console.log(`     neglect → death after ${days[0].toFixed(2)}–${days[days.length - 1].toFixed(2)} virtual days (median ${days[6].toFixed(2)})`);
  check(days[0] >= 1.3 && days[days.length - 1] <= 2.5, 'death time within ~1.5–2.5 days');
  check(days[6] >= 1.5 && days[6] <= 2.2, 'median death time 1.5–2.2 days');
  const dead = tick(newPet(), T0 + 10 * D, LION).state;
  for (const a of ['feed', 'snack', 'water', 'medicate', 'play', 'clean', 'sleep', 'wake', 'pet']) {
    const r = act(dead, a, T0 + 10 * D + 5, LION);
    check(!r.result.ok && r.result.anim === 'refuse', `dead pet refuses ${a}`);
  }
  check(getStatus(dead, T0 + 11 * D, LION).mood === 'dead', 'mood dead');
});

await section('survival with reasonable care → graduates', () => {
  for (const [sp, hours, seed] of [[LION, [7.5, 12, 18, 21.5], 1], [LION, [8, 13, 21], 77], [JAGUAR, [7, 12.5, 19, 21.5], 5], [OWL, [7.5, 17.5, 21, 23.5], 3]]) {
    let p = createPet({ species: sp, name: 'Simba', now: T0, seed, tzOffsetMin: TZ });
    const log = [];
    let minHealth = 100;
    for (let d = 0; d < 24 && p.alive; d++) {
      for (const h of hours) {
        const now = Date.UTC(2026, 0, 10 + d) + (h - TZ / 60) * H;
        if (now < T0 + 2 * MIN) continue;
        p = visit(p, now, sp, log);
        if (!p.alive) break;
        minHealth = Math.min(minHealth, p.stats.health);
      }
    }
    const grad = log.find((e) => e.type === 'graduated');
    check(p.outcome === 'graduated' && !p.alive && !!grad, `${sp.id} (${hours.length} visits/day) graduated (got ${p.outcome}, ${p.causeOfDeath})`);
    if (grad) {
      const ageDays = (grad.vAt - p.hatchedAt) / D;
      check(Math.abs(ageDays - sp.lifespanDays) < 0.01, `graduated at lifespanDays (${ageDays.toFixed(2)})`);
      check(/natureza|reserva/.test(grad.title) && grad.notify, 'graduation text');
    }
    const grew = log.filter((e) => e.type === 'grew').map((e) => e.data.stage);
    same(grew, ['child', 'adult', 'elder'], `${sp.id} grew through all stages`);
    const pushes = log.filter((e) => e.notify).length / sp.lifespanDays;
    check(pushes < 6, `${sp.id}: notifications not spammy (${pushes.toFixed(1)}/day)`);
    check(minHealth > 50, `${sp.id}: health stayed fine (${minHealth.toFixed(0)})`);
    check(p.counters.feed > 20 && p.counters.water > 20 && isFinite(p.lastActionAt.feed), 'counters & lastActionAt tracked');
  }
});

await section('sleep windows (diurnal 22–7, nocturnal 8–17)', () => {
  const lion = tick(newPet(LION), T0 + 3 * D, LION);
  const lionSleeps = lion.events.filter((e) => e.type === 'fell_asleep' && e.data.reason === 'night');
  const lionWakes = lion.events.filter((e) => e.type === 'woke_up' && e.data.reason === 'night');
  check(lionSleeps.length >= 2 && lionSleeps.every((e) => localHour(e.vAt, TZ) === 22), 'lion falls asleep at 22:00 local');
  check(lionWakes.length >= 1 && lionWakes.every((e) => localHour(e.vAt, TZ) === 7), 'lion wakes at 07:00 local');
  check(lionSleeps.every((e) => !e.notify), 'routine sleep does not notify');
  const owlR = tick(newPet(OWL), T0 + 3 * D, OWL);
  const owlSleeps = owlR.events.filter((e) => e.type === 'fell_asleep' && e.data.reason === 'night');
  const owlWakes = owlR.events.filter((e) => e.type === 'woke_up' && e.data.reason === 'night');
  check(owlSleeps.length >= 2 && owlSleeps.slice(1).every((e) => localHour(e.vAt, TZ) === 8), 'owl falls asleep at 08:00 local');
  check(owlWakes.length >= 1 && owlWakes.every((e) => localHour(e.vAt, TZ) === 17), 'owl wakes at 17:00 local');
  // created at 12:00 local → owl is in its sleep window, but newborns stay awake 90 min
  const firstOwlSleep = owlSleeps[0] || owlR.events.find((e) => e.type === 'fell_asleep');
  check(firstOwlSleep && firstOwlSleep.vAt === T0 + MIN + RULES.hatchAwakeMs, 'newborn stays awake 90 min after hatching');
  // status during the night
  const night = Date.UTC(2026, 0, 11, 5, 0, 0); // 02:00 local
  const s = tick(newPet(LION), night, LION).state;
  const st = getStatus(s, night, LION);
  check(st.asleep && st.mood === 'sleeping' && st.isNight && st.sleepWindow, 'lion asleep at 02:00 with isNight');
  const day = getStatus(tick(newPet(LION), T0 + D, LION).state, T0 + D, LION);
  check(!day.isNight && !day.asleep, 'noon is day');
  // decay is slower asleep
  const a = tick(newPet(LION), Date.UTC(2026, 0, 11, 1, 0, 0), LION).state; // 22:00 local
  const b = tick(a, Date.UTC(2026, 0, 11, 5, 0, 0), LION).state; // 02:00
  check(a.stats.hunger - b.stats.hunger < 4 * RULES.hungerPerH * 1.1 * 0.5, 'hunger decays slower asleep');
  check(b.stats.energy > a.stats.energy, 'energy recovers asleep');
  // manual sleep/wake
  let p = tick(newPet(LION), T0 + 3 * H, LION).state; // 15:00 local
  let r = act(p, 'sleep', T0 + 3 * H, LION);
  check(r.result.ok && r.state.asleep && r.state.sleepReason === 'manual', 'manual nap');
  check(!act(r.state, 'feed', T0 + 3 * H + 5000, LION).result.ok, 'napping pet refuses feed');
  r = act(r.state, 'wake', T0 + 3 * H + 10000, LION);
  check(r.result.ok && !r.state.asleep && !('happiness' in r.result.deltas), 'daytime wake without penalty');
  const nightState = tick(newPet(LION), night, LION).state;
  r = act(nightState, 'wake', night, LION);
  check(r.result.ok && r.result.deltas.happiness === -10, 'waking at night costs happiness');
  const later = tick(r.state, night + 90 * MIN, LION).state;
  check(!later.asleep, 'stays awake a while after being woken');
  check(tick(r.state, night + 2 * H + MIN, LION).state.asleep, 'falls asleep again later in the night');
});

await section('act() effects, refusals and deltas', () => {
  const base = tick(newPet(LION), T0 + 2 * H, LION).state; // awake 14:00 local
  const now = T0 + 2 * H + 5000;
  let r = act(base, 'feed', now, LION);
  check(r.result.ok && r.result.anim === 'feed' && r.result.deltas.hunger > 0 && r.result.message.includes('Simba'), 'feed ok');
  check(r.state.counters.feed === 1 && r.state.lastActionAt.feed === now, 'feed counter/lastActionAt');
  let s = r.state;
  s = act(s, 'feed', now + 1000, LION).state;
  r = act(s, 'feed', now + 2000, LION);
  check(!r.result.ok && r.result.anim === 'refuse' && r.result.deltas.happiness === -2 && /barriga cheia/.test(r.result.message), 'feed refused when full (small penalty)');
  r = act(base, 'water', now, LION);
  check(r.result.ok && r.result.deltas.thirst > 0, 'water ok');
  r = act(base, 'play', now, LION, { bonus: 1 });
  check(r.result.ok && r.result.deltas.energy === -12 && r.result.deltas.hunger === -5 && r.result.deltas.thirst === -8, 'play costs energy/hunger/thirst');
  const lowBonus = act(base, 'play', now, LION, { bonus: 0 }).state.stats.happiness;
  check(r.state.stats.happiness > lowBonus || r.state.stats.happiness === 100, 'play bonus increases happiness');
  const tired = JSON.parse(JSON.stringify(base));
  tired.stats.energy = 10;
  r = act(tired, 'play', now, LION);
  check(!r.result.ok && r.result.anim === 'refuse', 'play refused with low energy');
  r = act(base, 'medicate', now, LION);
  check(!r.result.ok && /não está doente/.test(r.result.message), 'medicate refused when healthy');
  const weak = JSON.parse(JSON.stringify(base));
  weak.stats.health = 50;
  r = act(weak, 'medicate', now, LION);
  check(r.result.ok && r.result.deltas.health === 5, 'medicate boost when health < 60');
  const sick = JSON.parse(JSON.stringify(base));
  Object.assign(sick, { sick: true, illness: 'resfriado', sickDosesLeft: 2 });
  sick.stats.health = 60;
  r = act(sick, 'medicate', now, LION);
  check(r.result.ok && r.state.sick && r.state.sickDosesLeft === 1 && r.result.deltas.happiness === -8 && /Falta mais 1/.test(r.result.message), 'first dose');
  r = act(r.state, 'medicate', now + 1000, LION);
  check(r.result.ok && !r.state.sick && r.state.illness === null && r.result.deltas.health === 15, 'second dose cures');
  check(r.events.some((e) => e.type === 'recovered' && e.at === now + 1000) && r.state.log.some((e) => e.type === 'recovered'), 'recovered event');
  check(getStatus(sick, now, LION).mood === 'sick', 'mood sick');
  const dirty = JSON.parse(JSON.stringify(base));
  dirty.poops = 3;
  dirty.stats.hygiene = 35;
  r = act(dirty, 'clean', now, LION);
  check(r.result.ok && r.state.poops === 0 && r.result.deltas.hygiene === 60, 'clean');
  check(!act(r.state, 'clean', now + 1000, LION).result.ok, 'clean refused when already clean');
  // snacks: more than 3 within 6 h hurts
  s = JSON.parse(JSON.stringify(base));
  s.stats.hunger = 20;
  for (let i = 0; i < 3; i++) { r = act(s, 'snack', now + i * 1000, LION); s = r.state; check(r.result.ok && !r.result.deltas.health, `snack ${i + 1} ok`); }
  r = act(s, 'snack', now + 4000, LION);
  check(r.result.ok && r.result.deltas.health === -4, '4th snack within 6 h costs health');
  // pet cooldown
  r = act(base, 'pet', now, LION);
  check(r.result.ok && r.result.deltas.happiness === 6, 'pet +6');
  const r2 = act(r.state, 'pet', now + 10000, LION);
  check(r2.result.ok && !r2.result.deltas.happiness, 'pet effective at most once per 30 s');
  const r3 = act(r2.state, 'pet', now + 31000, LION);
  check(r3.result.deltas.happiness === 6, 'pet effective again after 30 s');
  // asleep refuses feed/snack/water/play; accepts medicate/clean/wake/pet
  const night = Date.UTC(2026, 0, 11, 5, 0, 0);
  const sleeping = tick(newPet(LION), night, LION).state;
  for (const a of ['feed', 'snack', 'water', 'play']) {
    const x = act(sleeping, a, night, LION);
    check(!x.result.ok && x.result.anim === 'refuse' && /dormindo/.test(x.result.message), `asleep refuses ${a}`);
  }
  const sleepyDirty = JSON.parse(JSON.stringify(sleeping));
  sleepyDirty.poops = 2;
  check(act(sleepyDirty, 'clean', night, LION).result.ok, 'asleep accepts clean');
  check(act(sleeping, 'pet', night, LION).result.ok, 'asleep accepts pet');
  check(act({ ...sleeping, sick: true, illness: 'febre', sickDosesLeft: 1 }, 'medicate', night, LION).result.ok, 'asleep accepts medicate');
  check(act(sleeping, 'wake', night, LION).result.ok, 'asleep accepts wake');
  check(!act(sleeping, 'sleep', night, LION).result.ok, 'sleep refused when already asleep');
  check(!act(base, 'wake', now, LION).result.ok, 'wake refused when awake');
  check(!act(base, 'dance', now, LION).result.ok, 'unknown action refused');
  // act ticks first, then applies at `now`
  r = act(base, 'feed', T0 + 6 * H + 30000, LION);
  check(r.state.simNow === T0 + 6 * H && r.events.length > 0 && r.events.every((e) => e.at <= T0 + 6 * H + 30000), 'act ticks to now first');
});

await section('poops & sickness', () => {
  let total = 0;
  for (let seed = 1; seed <= 10; seed++) {
    let s = tick(createPet({ species: LION, name: 'X', now: T0, seed, tzOffsetMin: TZ }), T0 + 2 * MIN, LION).state;
    s.stats.hunger = 0;
    const t = T0 + 2 * MIN;
    for (const a of ['feed', 'feed', 'snack', 'snack']) s = act(s, a, t, LION).state;
    check(s.poopQueue.length >= 1 || seed > 1, 'meals schedule poops');
    const r = tick(s, t + 8 * H, LION);
    const poops = r.events.filter((e) => e.type === 'pooped');
    total += poops.length;
    check(poops.every((e) => e.vAt - t >= 55 * MIN && e.vAt - t <= 4 * H + MIN), 'poops come 1–4 h after meals');
    check(poops.every((e) => e.data.poops >= 2 || !e.notify), 'first poop never notifies');
  }
  check(total >= 15 && total <= 40, `meals produce poops (${total} for 40 meals)`);
  const { p, t } = seasonedPet(5, 1);
  const many = JSON.parse(JSON.stringify(p));
  many.poopQueue = [t + H, t + H + MIN, t + H + 2 * MIN, t + H + 3 * MIN, t + H + 4 * MIN];
  many.poops = 3;
  check(tick(many, t + 3 * H, LION).state.poops === 5, 'max 5 poops');
  let sickCount = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const s = createPet({ species: LION, name: 'X', now: T0, seed, tzOffsetMin: TZ });
    s.stage = 'adult'; s.hatchedAt = T0 - 5 * D; s.poops = 4; s.stats.hygiene = 20;
    const e = tick(s, T0 + 12 * H, LION).events.find((x) => x.type === 'sick');
    if (e) { sickCount++; check(e.severity === 'danger' && e.notify && /doente/.test(e.title), 'sick event'); }
  }
  check(sickCount >= 8, `dirty pets often get sick (${sickCount}/20)`);
});

await section('threshold events with hysteresis', () => {
  let s = tick(newPet(LION), T0 + 2 * H, LION).state;
  s = JSON.parse(JSON.stringify(s));
  s.stats.hunger = 31;
  let r = tick(s, T0 + 3 * H, LION);
  check(r.events.filter((e) => e.type === 'hungry').length === 1, 'hungry fires once when crossing 30');
  r = tick(r.state, T0 + 4 * H, LION);
  check(!r.events.some((e) => e.type === 'hungry'), 'no repeat while still hungry');
  let s2 = act(r.state, 'feed', T0 + 4 * H, LION).state; // → ~50
  s2 = tick(s2, T0 + 4 * H + MIN, LION).state; // re-armed on the next minute (≥ 45)
  check(!s2.flags.hungry, 'flag re-armed');
  s2 = JSON.parse(JSON.stringify(s2));
  s2.stats.hunger = 31;
  r = tick(s2, T0 + 5 * H, LION);
  check(r.events.some((e) => e.type === 'hungry'), 'hungry re-armed after recovering');
  const e = r.events.find((x) => x.type === 'hungry');
  check(e.severity === 'warn' && e.notify && e.title.includes('fome'), 'hungry event fields');
});

await section('getStatus: mood priority, ageText, needs, nextStageAt', () => {
  const base = tick(newPet(LION), T0 + 2 * H, LION).state;
  const now = T0 + 2 * H;
  const mk = (patch, stats) => { const x = JSON.parse(JSON.stringify(base)); Object.assign(x, patch); Object.assign(x.stats, stats); return x; };
  const all = { hunger: 80, thirst: 80, happiness: 80, health: 90, energy: 80, hygiene: 90 };
  check(getStatus(mk({}, all), now, LION).mood === 'happy', 'happy');
  check(getStatus(mk({}, { ...all, happiness: 50, hunger: 60, thirst: 60, energy: 60, hygiene: 60, health: 70 }), now, LION).mood === 'content', 'content');
  check(getStatus(mk({}, { ...all, hunger: 20, thirst: 25 }), now, LION).mood === 'hungry', 'hungry (lower)');
  check(getStatus(mk({}, { ...all, hunger: 25, thirst: 20 }), now, LION).mood === 'thirsty', 'thirsty (lower)');
  check(getStatus(mk({ sick: true, illness: 'gripe', sickDosesLeft: 1 }, { ...all, hunger: 10 }), now, LION).mood === 'sick', 'sick beats hungry');
  check(getStatus(mk({ sick: true, illness: 'gripe', sickDosesLeft: 1 }, { ...all, health: 20 }), now, LION).mood === 'critical', 'critical beats sick');
  check(getStatus(mk({ asleep: true, sleepReason: 'manual' }, { ...all, health: 20 }), now, LION).mood === 'sleeping', 'sleeping beats critical');
  check(getStatus(mk({ poops: 3 }, all), now, LION).mood === 'dirty', 'dirty');
  check(getStatus(mk({}, { ...all, energy: 10 }), now, LION).mood === 'tired', 'tired');
  check(getStatus(mk({}, { ...all, happiness: 20 }), now, LION).mood === 'bored', 'bored');
  check(getStatus(mk({ poops: 3 }, { ...all, hunger: 20 }), now, LION).mood === 'hungry', 'hungry beats dirty');
  const st = getStatus(mk({ poops: 1, sick: true, illness: 'gripe', sickDosesLeft: 1 }, { ...all, hunger: 8, thirst: 25 }), now, LION);
  check(st.needs[0].level === 'danger' && st.needs.some((n) => n.key === 'hunger' && n.level === 'danger' && n.text === 'Morrendo de fome'), 'needs: hunger danger');
  check(st.needs.some((n) => n.key === 'thirst' && n.level === 'warn' && n.text === 'Com sede'), 'needs: thirst warn');
  check(st.needs.some((n) => /Doente: gripe/.test(n.text)) && st.needs.some((n) => /Cocô/.test(n.text)), 'needs: sick + poop');
  // ageText
  const hatched = tick(newPet(LION), T0 + MIN, LION).state;
  const at = (ms) => getStatus(hatched, hatched.hatchedAt + ms, LION).ageText;
  check(at(45 * MIN) === '45 min', `ageText 45 min (${at(45 * MIN)})`);
  check(at(3 * H + 10 * MIN) === '3 h', `ageText 3 h (${at(3 * H + 10 * MIN)})`);
  check(at(D + 4 * H) === '1 dia e 4 h', `ageText 1 dia e 4 h (${at(D + 4 * H)})`);
  check(at(2 * D) === '2 dias', `ageText 2 dias (${at(2 * D)})`);
  check(at(12 * D + 5 * H) === '12 dias', `ageText 12 dias (${at(12 * D + 5 * H)})`);
  const s0 = getStatus(base, now, LION);
  check(s0.stage === 'baby' && s0.nextStageAt === base.hatchedAt + D && s0.alive, 'nextStageAt (baby → child) in real ms');
  const egg = newPet();
  check(getStatus(egg, T0, LION).nextStageAt === T0 + MIN && getStatus(egg, T0, LION).ageMs === 0, 'egg nextStageAt = hatch time');
  const fast = setTimeScale(base, 60, now, LION).state;
  check(Math.abs(getStatus(fast, now, LION).nextStageAt - (now + (base.hatchedAt + D - realToVirtual(base, now)) / 60)) <= 1, 'nextStageAt honours time scale');
  const grad = tick(base, T0 + 25 * D, { ...LION, lifespanDays: 21 }).state; // dies of neglect first
  check(getStatus(grad, T0 + 25 * D, LION).nextStageAt === null, 'no nextStageAt when not alive');
});

await section('messages: pt-BR texts, aquatic, gender, determinism', () => {
  check(STAT_LABELS.hunger === 'Fome' && STAT_LABELS.thirst === 'Sede' && STAT_LABELS.happiness === 'Alegria', 'STAT_LABELS');
  check(ACTION_LABELS.feed === 'Alimentar' && ACTION_LABELS.water === 'Dar água' && ACTION_LABELS.pet === 'Carinho', 'ACTION_LABELS');
  check(statLabel('thirst', FISH) === 'Água limpa' && statLabel('thirst', LION) === 'Sede' && statLabel('health', FISH) === 'Saúde', 'statLabel aquatic');
  check(actionLabel('water', FISH) === 'Trocar água' && actionLabel('water', LION) === 'Dar água' && actionLabel('play', FISH) === 'Brincar', 'actionLabel aquatic');
  check(speciesGender(JAGUAR) === 'f' && speciesGender(LION) === 'm' && speciesGender({ name: 'Beija-flor' }) === 'm'
    && speciesGender({ name: 'Capivara' }) === 'f' && speciesGender({ name: 'Tamanduá-bandeira' }) === 'm' && speciesGender({ name: 'Panda-gigante' }) === 'm', 'gender heuristic');
  check(speciesNoun(JAGUAR) === 'onça-pintada' && speciesNoun({ name: 'Panthera onca', sci: 'Panthera onca' }) === 'Panthera onca', 'speciesNoun');
  const pet = { name: 'Simba' };
  const types = ['hatched', 'grew', 'hungry', 'starving', 'thirsty', 'parched', 'bored', 'tired', 'dirty', 'pooped', 'fell_asleep',
    'woke_up', 'sick', 'critical', 'recovered', 'died', 'graduated'];
  for (const type of types) {
    for (const sp of [JAGUAR, OWL, FISH]) {
      const ev = { type, vAt: T0 + 7 * MIN, data: { stage: 'child', poops: 2, illness: 'virose', reason: 'night', ageMs: 3 * D, cause: 'fome' } };
      const t1 = eventText(ev, pet, sp);
      check(t1.title.length > 3 && t1.body.length > 8 && t1.title.length <= 60, `eventText ${type}/${sp.id}`);
      same(eventText(ev, pet, sp), t1, `eventText deterministic ${type}`);
    }
  }
  const hungry = (n) => eventText({ type: 'hungry', vAt: T0 + n * MIN }, pet, JAGUAR);
  check(hungry(0).title === '🍖 Simba está com fome', `hungry title (${hungry(0).title})`);
  const bodies = new Set(Array.from({ length: 12 }, (_, i) => hungry(i).body));
  check(bodies.size >= 2, 'wording varies with vAt');
  check([...bodies].some((b) => b.includes('Sua onça-pintada')) || [...bodies].some((b) => b.includes('carne')), 'uses species & food');
  const aq = eventText({ type: 'thirsty', vAt: T0 }, pet, FISH);
  check(/água/i.test(aq.title) && /trocar a água/i.test(aq.body) && !/sede/i.test(aq.title), `aquatic thirsty text (${aq.title} / ${aq.body})`);
  const aq2 = eventText({ type: 'parched', vAt: T0 }, pet, FISH);
  check(/aquário/i.test(aq2.title + aq2.body), 'aquatic parched text');
  // aquatic water action
  const fish = tick(newPet(FISH), T0 + 2 * H, FISH).state;
  fish.stats.hygiene = 70;
  const r = act(fish, 'water', T0 + 2 * H, FISH);
  check(r.result.ok && r.result.deltas.hygiene === 10 && /[Áá]gua trocada|[Aa]quário/.test(r.result.message), `aquatic water = trocar a água (${r.result.message})`);
  const fishSick = tick(createPet({ species: FISH, name: 'Nemo', now: T0, seed: 3, tzOffsetMin: TZ }), T0 + 4 * D, FISH);
  const died = fishSick.events.find((e) => e.type === 'died');
  check(!!died && !/sede/.test(fishSick.state.causeOfDeath), `aquatic cause of death (${fishSick.state.causeOfDeath})`);
  check(actionText('feed', 'ok', pet, LION, { n: 1 }).includes('Simba'), 'actionText');
});

await section('storage', async () => {
  const d = defaultGameData();
  check(d.v === 1 && /^d_[a-z0-9]{16}$/.test(d.deviceId) && d.pet === null && d.petSpecies === null && Array.isArray(d.collection)
    && d.seenEventAt === 0 && d.settings.sound === true && d.settings.timeScale === 1 && d.settings.serverUrl === ''
    && d.settings.notifications === false && d.settings.quietHours === null, 'defaultGameData shape');
  check(defaultGameData().deviceId !== d.deviceId, 'deviceId random');
  const mem = memoryAdapter();
  const st = createStorage(mem);
  const first = await st.load();
  const second = await st.load();
  check(first.deviceId === second.deviceId, 'deviceId created once (persisted on first load)');
  let pet = tick(newPet(JAGUAR), T0 + 5 * H, JAGUAR).state;
  pet = act(pet, 'feed', T0 + 5 * H, JAGUAR).state;
  const data = { ...first, pet, petSpecies: JAGUAR, collection: [{ speciesId: 'leao', speciesName: 'Leão', petName: 'Rex', outcome: 'graduated', ageDays: 21, endedAt: T0, petId: 'p_1' }], seenEventAt: T0, settings: { ...first.settings, timeScale: 60, serverUrl: 'https://x.example' } };
  await st.save(data);
  const loaded = await st.load();
  same(loaded, data, 'roundtrip with memoryAdapter');
  same(tick(loaded.pet, T0 + 2 * D, JAGUAR), tick(pet, T0 + 2 * D, JAGUAR), 'loaded pet simulates identically');
  // corrupt JSON
  const bad = createStorage(memoryAdapter('{"v":1, "pet": {oops'));
  const fallback = await bad.load();
  check(fallback.v === 1 && fallback.pet === null && /^d_/.test(fallback.deviceId), 'corrupt JSON → defaults');
  // wrong types / partial / old data
  const partial = await createStorage(memoryAdapter(JSON.stringify({ deviceId: 'd_keepme123', pet: { name: 'broken' }, settings: { timeScale: 7, sound: false }, collection: [null, { petName: 'Ok' }], extra: 1 }))).load();
  check(partial.deviceId === 'd_keepme123' && partial.pet === null && partial.settings.timeScale === 1 && partial.settings.sound === false
    && partial.settings.serverUrl === '' && partial.collection.length === 1 && partial.collection[0].petName === 'Ok' && partial.extra === 1, 'partial data migrated');
  const oldPet = JSON.parse(JSON.stringify(pet));
  delete oldPet.flags; delete oldPet.counters; delete oldPet.poopQueue; delete oldPet.log; oldPet.stats.hunger = 'x';
  const migrated = await createStorage(memoryAdapter(JSON.stringify({ deviceId: 'd_abcdef', pet: oldPet, petSpecies: JAGUAR }))).load();
  check(migrated.pet && migrated.pet.flags && migrated.pet.counters.feed === 0 && Array.isArray(migrated.pet.poopQueue) && Array.isArray(migrated.pet.log)
    && typeof migrated.pet.stats.hunger === 'number', 'old pet fields filled');
  check(!!tick(migrated.pet, T0 + D, JAGUAR).state, 'migrated pet ticks');
  check(normalizePet('nope') === null && normalizePet({}) === null, 'normalizePet rejects garbage');
  for (const raw of ['null', '[]', '42', '"str"', '']) {
    const x = await createStorage(memoryAdapter(raw)).load();
    check(x.v === 1 && x.settings && Array.isArray(x.collection), `garbage ${JSON.stringify(raw)} → defaults`);
  }
  // throwing adapter never throws
  const evil = { get: async () => { throw new Error('boom'); }, set: async () => { throw new Error('boom'); } };
  const se = createStorage(evil);
  const x = await se.load();
  await se.save(x);
  await se.save(undefined);
  check(x.v === 1, 'throwing adapter: load/save never throw');
  // localStorageAdapter without localStorage (Node) falls back to memory
  const lsStore = createStorage(localStorageAdapter('test:key'));
  const l1 = await lsStore.load();
  await lsStore.save({ ...l1, seenEventAt: 5 });
  check((await lsStore.load()).seenEventAt === 5, 'localStorageAdapter works without localStorage');
  // with a fake throwing localStorage
  globalThis.localStorage = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('quota'); } };
  const l2 = createStorage(localStorageAdapter('test:key2'));
  const y = await l2.load();
  await l2.save({ ...y, seenEventAt: 9 });
  check((await l2.load()).seenEventAt === 9, 'throwing localStorage handled');
  const map = new Map();
  globalThis.localStorage = { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, v) };
  const l3 = createStorage(localStorageAdapter('bv:test'));
  const z = await l3.load();
  await l3.save({ ...z, seenEventAt: 11 });
  check(JSON.parse(map.get('bv:test')).seenEventAt === 11, 'localStorageAdapter writes localStorage');
  delete globalThis.localStorage;
});

await section('performance', () => {
  // tick over 14 real days at scale 1 (fresh + seasoned pets)
  let t = performance.now();
  tick(newPet(LION), T0 + 14 * D, LION);
  const { p } = seasonedPet(3, 1);
  tick(p, T0 + 14 * D, LION);
  const tickMs = (performance.now() - t) / 2;
  check(tickMs < 150, `tick 14 days @1× < 150 ms (${tickMs.toFixed(1)} ms)`);
  // predictEvents at scale 60 with 3-day horizon (= 180 virtual days, capped)
  const fast = seasonedPet(4, 60).p;
  t = performance.now();
  predictEvents(fast, LION, T0 + 3000, 3 * D);
  const predMs = performance.now() - t;
  check(predMs < 150, `predictEvents @60× 3 days < 150 ms (${predMs.toFixed(1)} ms)`);
  // worst case: 40 virtual days of minute steps for a pet that never dies (artificially topped up)
  let s = tick(newPet(LION), T0 + 2 * MIN, LION).state;
  t = performance.now();
  let steps = 0;
  for (let d = 0; d < 20; d++) {
    s.stats = { hunger: 100, thirst: 100, happiness: 100, health: 100, energy: 100, hygiene: 100 };
    s.poops = 0; s.sick = false; s.illness = null; s.sickDosesLeft = 0;
    s = tick(s, T0 + 2 * MIN + (d + 1) * D, LION).state;
    steps += 1440;
  }
  const perDay = (performance.now() - t) / 20;
  console.log(`     ~${(perDay * 1000 / 1440).toFixed(2)} µs per simulated minute (${perDay.toFixed(1)} ms per virtual day)`);
  check(perDay * 40 < 400, '40 virtual days of stepping stays fast');
});

console.log(failures.length ? `\ncore: ${failures.length} FAILED, ${passed} passed` : `\ncore: ${passed} checks passed`);
process.exit(failures.length ? 1 : 0);
