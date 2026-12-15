# BichoVerso — contratos entre as partes (leia inteiro antes de codar)

BichoVerso is a Tamagotchi-like virtual pet PWA in **Brazilian Portuguese (pt-BR)**. The player picks any animal
species, hatches it from an egg and cares for it: **feed, water, medicate, play** (plus clean, sleep, pet).
The game clock keeps running while the app is closed (timestamp-based deterministic simulation) and a small
Node server sends **Web Push notifications** to the phone whenever something happens to the pet.

Everything is **vanilla JS ES modules, no build step, no frameworks**, so the same files run from static hosting,
from our Node server, and as a Claude artifact. All in-game text is pt-BR. Code comments/identifiers in English.

```
bichoverso/
  CONTRACTS.md                 (integrator)
  public/                      ← static web root (served by server/ or any static host)
    index.html                 (A4 UI)
    manifest.webmanifest       (A4 UI)
    sw.js                      (A5 push)   service worker: app-shell cache + push + notificationclick
    icons/                     (A4 UI)     icon-192.png, icon-512.png, icon-maskable-512.png, apple-touch-icon.png, badge-72.png
    css/app.css                (A4 UI)
    render-gallery.html        (A3 render) visual QA page: every plan/variant/stage/mood
    js/
      main.js                  (A4 UI)     app bootstrap + main loop
      ui/*.js                  (A4 UI)
      core/sim.js              (A1 core)   pure deterministic simulation
      core/messages.js         (A1 core)   pt-BR texts for events/actions
      core/storage.js          (A1 core)   async persistence with pluggable adapter
      data/plans.js            (integrator — DO NOT EDIT) shared vocabulary: PLANS, FEATURES, PATTERNS, HABITATS, DIET_FOOD, isAquatic()...
      data/species.js          (A2 species) built-in catalog
      data/taxonomy.js         (A2 species) pt-BR labels for groups, habitats, diets, foods, IUCN
      data/online.js           (A2 species) online search (iNaturalist API) → species records
      render/*.js              (A3 render)  HD vector graphics
      push/client.js           (A5 push)    SW registration, push subscription, server sync, local notifications
  server/                      (A5 push)   Node server: static files + push API + scheduler
  tests/                       each agent writes its own test file(s) here, prefixed: core.*, species.*, render.*, ui.*, server.*
  Dockerfile, render.yaml, .dockerignore, docs/DEPLOY.md   (A5 push)
```

**File ownership is strict.** Only create/edit files you own. Never create placeholder/stub versions of another
agent's files inside `public/`, `server/` or the repo root (other agents are writing them in parallel). If you
need a mock to test, put it under `tests/mocks/<your-prefix>-*.js` or your scratchpad.
Node 22 is available. Chromium + Playwright are preinstalled (`require('playwright')`, `chromium.launch()`),
do NOT run `playwright install`. npm registry is reachable. The internet in general is NOT reachable from
this container (no iNaturalist, no Google Fonts) — code defensively for those.
No `package.json` at the repo root; `tests/*.mjs` scripts must run with plain `node tests/<file>.mjs`
(the server has its own `server/package.json`).

---------------------------------------------------------------------------------------------------

## 1. Species record (A2 produces, everyone consumes)

```js
{
  id: 'onca-pintada',            // unique kebab-case ascii
  name: 'Onça-pintada',          // pt-BR common name
  sci: 'Panthera onca',          // scientific name
  cls: 'mammal',                 // one of CLASSES (plans.js)
  plan: 'quadruped',             // key of PLANS
  variant: 'feline',             // one of PLANS[plan].variants
  colors: { body: '#d9a441', belly: '#f3e2b8', accent: '#3a2a17', eye: '#c9a227' }, // all '#rrggbb'
  pattern: 'rosettes',           // one of PATTERNS (drawn in colors.accent)
  features: ['whiskers', 'ears-round', 'tail-long'], // subset of FEATURES keys
  size: 'large',                 // one of SIZES
  diet: 'carnivore',             // one of DIETS  → food via DIET_FOOD
  habitat: 'rainforest',         // one of HABITATS → scene background
  region: 'Américas',            // short pt-BR text
  nocturnal: false,              // sleeps by day when true
  metabolism: 1.1,               // 0.6..1.5 multiplies hunger/thirst decay
  lifespanDays: 21,              // 14..35 game days until it "returns to nature" (graduates)
  status: 'NT',                  // IUCN code (IUCN list in plans.js)
  fact: 'Tem a mordida mais forte entre os felinos das Américas.', // pt-BR curiosity, 1 sentence
  // only for online (iNaturalist) records:
  online: true, inatId: 41970, photo: 'https://…/medium.jpg', photoCredit: '(c) …'
}
```

## 2. Core simulation — `public/js/core/sim.js` (A1)

Pure functions, no DOM, no `Date.now()` inside (time is always passed in as `now` = real epoch ms).
Same module is imported by the browser and by the Node server, so it must be 100% deterministic:
**`tick(s, t2)` must equal `tick(tick(s, t1), t2)`** for any t1 ≤ t2 (step on absolute whole virtual minutes; random
numbers come from a hash of `(seed, minuteIndex, salt)`, never from sequential RNG consumption or Math.random).

Stats are 0..100, **higher is better**: `hunger` (100 = full), `thirst`, `happiness`, `health`, `energy`, `hygiene`.

```js
export const STAT_KEYS = ['hunger','thirst','happiness','health','energy','hygiene'];
export const TIME_SCALES = [1, 10, 60];          // 1 = real time; 10/60 = test modes

export function createPet({ species, name, now, seed, timeScale = 1, tzOffsetMin }) -> PetState
export function tick(state, now, species) -> { state, events }            // advance simulation to `now`
export function act(state, action, now, species, opts = {}) -> { state, events, result }
//   action: 'feed' | 'snack' | 'water' | 'medicate' | 'play' | 'clean' | 'sleep' | 'wake' | 'pet'
//   act() first ticks to `now` itself. result = { ok, message, anim, deltas:{stat:+n…} }
//   anim (for the renderer): 'feed'|'snack'|'water'|'medicate'|'play'|'clean'|'sleep'|'wake'|'pet'|'refuse'
//   opts.bonus (0..1) for 'play' = mini-game score, increases happiness gain.
export function setTimeScale(state, scale, now, species) -> { state, events }  // ticks to now, then rebases clock
export function predictEvents(state, species, now, horizonMs = 3*24*3600e3) -> Event[]  // future events with notify:true, assuming no interaction
export function getStatus(state, now, species) -> {
  mood,        // 'egg'|'happy'|'content'|'hungry'|'thirsty'|'bored'|'tired'|'dirty'|'sick'|'critical'|'sleeping'|'dead'|'graduated'
  stage,       // 'egg'|'baby'|'child'|'adult'|'elder'
  ageMs, ageText,          // virtual age, ageText pt-BR e.g. '2 dias e 3 h'
  isNight, asleep, alive,
  needs: [ { key:'hunger', level:'warn'|'danger', text:'Com fome' } ],
  virtualNow,              // ms of the (possibly scaled) game clock
  nextStageAt,             // real ms when it will grow next (or null)
}
export function virtualToReal(state, virtualMs) / realToVirtual(state, realMs)
```

`PetState` (plain JSON, serializable):
```js
{ v:1, id, speciesId, name, seed, createdAt,
  clock: { scale: 1, anchorReal, anchorVirtual },   // virtual = anchorVirtual + (real-anchorReal)*scale
  simNow,                                            // virtual ms processed so far (whole-minute aligned)
  tzOffsetMin,                                       // minutes EAST of UTC (Brasília = -180); used for day/night
  bornAt, hatchedAt, stage,
  stats: { hunger, thirst, happiness, health, energy, hygiene },
  poops, sick, sickDosesLeft, illness, asleep, sleepReason ('night'|'tired'|'manual'|null),
  alive, endedAt, outcome ('died'|'graduated'|null), causeOfDeath,
  flags: {…hysteresis…}, counters: { feed, snack, water, medicate, play, clean, pet },
  lastActionAt: { feed:…, … }, log: [ Event… ] /* last 60 */ }
```

`Event`: `{ type, at /*real ms*/, vAt /*virtual ms*/, severity:'info'|'warn'|'danger', notify:boolean, title, body }`
(title/body are pt-BR, produced by `core/messages.js`). Event types:
`hatched, grew, hungry, starving, thirsty, parched, bored, tired, dirty, pooped, fell_asleep, woke_up, sick, critical, recovered, died, graduated`.
Threshold events use hysteresis (fire once when crossing down, re-arm after recovering ~15 points).

Rules of thumb (tune for fun): egg hatches 1 virtual minute after creation; stages baby <1 day, child <3 days,
adult < 70% lifespan, elder after; graduation ("voltou para a natureza") at lifespanDays. Hunger empties in ~16 h,
thirst ~12 h (×metabolism), happiness ~24 h, poops every few hours after eating, sickness chance grows with poops/
low hygiene/starving, health only drops when needs are neglected, death after roughly 1.5–2 days of total neglect.
Sleeps at night (22h–7h local; nocturnal species ~8h–17h), decay slower while asleep; wakes automatically.
Aquatic species (`isAquatic` from plans.js): 'water' means "trocar a água" — messages must adapt.

`core/messages.js`: `eventText(event, pet, species) -> {title, body}`, `actionText(...)`, `STAT_LABELS` (aquatic-aware
helper `statLabel(key, species)`), `ACTION_LABELS` / `actionLabel(action, species)`. Titles short, can start with one emoji.

`core/storage.js`:
```js
export function createStorage(adapter = localStorageAdapter('bichoverso:v1')) -> {
  load(): Promise<GameData>,      // returns defaults when empty/corrupt; never throws
  save(data): Promise<void>       // never throws
}
export function localStorageAdapter(key) / memoryAdapter() -> { get(): Promise<string|null>, set(str): Promise<void> }
export function defaultGameData() -> GameData
GameData = {
  v: 1,
  deviceId: 'd_…' (random, created once),
  pet: PetState | null,
  petSpecies: SpeciesRecord | null,   // snapshot of the species of the current pet (needed for online species)
  collection: [ { speciesId, speciesName, petName, outcome, ageDays, endedAt, petId } ],
  seenEventAt: 0,                    // real ms of the last event the player already saw
  settings: { sound: true, timeScale: 1, serverUrl: '', notifications: false, quietHours: null }
}
```

## 3. Species catalog — `public/js/data/*.js` (A2)

```js
// species.js
export const SPECIES = [ …records… ];            // ≥ 400 records, every major animal group, strong Brazilian fauna
export function getSpecies(id) -> record | undefined
export function searchSpecies(query, { cls } = {}) -> record[]   // accent-insensitive, matches name/sci/id
export function randomSpecies(seed?) -> record
// taxonomy.js
export const GROUPS   = [ { id:'mammal', label:'Mamíferos' }, … ]   // in display order, ids = CLASSES
export const HABITAT_LABELS = { savanna:'Savana', … }
export const DIET_LABELS = { carnivore:'Carnívoro', … }
export const FOOD_LABELS = { meat: { meal:'Carne fresca', snack:'Petisco de carne' }, … }  // keys = FOODS
export const IUCN_LABELS = { LC:'Pouco preocupante', … }
export const SIZE_LABELS = { … }
// online.js — any of the ~1.5 million described animal species, via the public iNaturalist API (CORS)
export async function searchOnline(query, { signal, locale='pt-BR' } = {}) -> record[]   // throws OnlineUnavailableError when offline/blocked
export async function resolveOnline(record) -> record   // fetch ancestors to refine plan/variant/colors; never throws (falls back to input)
export function isOnlineAvailable() -> Promise<boolean>
```

## 4. Renderer — `public/js/render/*.js` (A3)

HD vector graphics (SVG with gradients, soft shadows, highlights; crisp on retina at any size), smooth 60fps
procedural animation (requestAnimationFrame; respects `prefers-reduced-motion`). No external images.

```js
// render/index.js  (the only module the UI imports)
export function petSVG(species, { stage='adult', mood='happy', size=160 } = {}) -> string
    // static thumbnail markup (unique gradient ids per call). Used for the 400+ species picker grid & collection.
export function createStage(container, { species, stage, habitat, night=false, poops=0, mood='happy' }) -> Stage
Stage = {
  setSpecies(species), setStage(stage), setMood(mood), setNight(bool), setHabitat(habitat), setPoops(n),
  playAction(anim, { food } = {}) -> Promise<void>,   // anim from act().result.anim, plus 'hatch' | 'grow' | 'celebrate'
  onTap(cb),                                           // cb() when the player taps the pet (UI uses it for 'pet')
  resize(), destroy()
}
```
`createStage` fills `container` (100% width/height) with the habitat scene (sky/day-night, terrain, props,
underwater for aquatic) + the pet + floor poops + effects (hearts, crumbs, drops, bubbles, Zzz, sickness swirl,
sparkles, ball for play, soap foam for clean, pill for medicate). Moods change posture/face (sleeping eyes
closed + Zzz, sick greenish with swirl, sad droopy, dead = ghost/halo or tombstone, egg/hatch).

## 5. UI / app — `public/index.html`, `css/`, `js/main.js`, `js/ui/*` (A4)

Single-page mobile-first PWA: species picker (search, group filters, lazy thumbnails, "random", online search),
naming, egg hatching, main screen (stage fills ~55% of the screen, stat gauges, action bar: Alimentar, Água,
Remédio, Brincar + Limpar, Dormir/Acordar), simple play mini-game, "Enquanto você estava fora…" summary, toasts,
encyclopedia card, collection ("Zoológico" of past pets), settings (notifications, server URL, test-speed 1×/10×/60×,
sound, restart). Main loop: `tick` every second while visible; persist with `core/storage.js`; call
`push/client.js` for notifications.

## 6. Push — `public/sw.js`, `public/js/push/client.js`, `server/` (A5)

```js
// push/client.js
export async function registerServiceWorker() -> ServiceWorkerRegistration | null   // never throws
export function pushSupport() -> { sw, push, notification, standalone, ios, canPush, reason }  // reason pt-BR
export async function enableNotifications({ serverUrl, deviceId }) -> { ok, mode:'push'|'local'|'none', message }
export async function disableNotifications({ serverUrl, deviceId })
export async function syncWithServer({ serverUrl, deviceId, pet, species, settings, foreground }) -> { ok, error? }
export async function sendTestPush({ serverUrl, deviceId }) -> { ok, error? }
export async function notifyLocal({ title, body, tag }) -> boolean
export function notificationPermission() -> 'granted'|'denied'|'default'|'unsupported'
```
Server (Node 22 + `web-push`, no framework): serves `public/` and `POST /api/subscribe`, `POST /api/sync`,
`POST /api/unsubscribe`, `POST /api/test`, `GET /api/vapid-public-key`, `GET /api/health`. On every sync it runs
`predictEvents()` from `public/js/core/sim.js` (imported directly) and schedules pushes; while the app reports
`foreground:true` (heartbeat ≤ 90 s) pushes are held back (the app shows them itself). `serverUrl: ''` means same origin.
