// BichoVerso UI end-to-end test (A4). Run: node tests/ui.e2e.mjs [--mock=render,species,...] [--headed]
// Serves public/ with a tiny static server; for any request whose real file does not exist it falls back to
// tests/mocks/ui-<path with / replaced by _> (e.g. /js/data/species.js -> tests/mocks/ui-js_data_species.js).
// --mock=<names> forces mocks for some modules even if the real file exists (render, species, taxonomy, online).
// Screenshots: tests/out/ui-*.png (deviceScaleFactor 1).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', 'public');
const MOCKS = path.join(HERE, 'mocks');
const OUT = path.join(HERE, 'out');
fs.mkdirSync(OUT, { recursive: true });
for (const f of fs.readdirSync(OUT)) if (/^ui-\d+-.*\.png$/.test(f)) fs.unlinkSync(path.join(OUT, f)); // stale screenshots

const args = process.argv.slice(2);
const forced = new Set((args.find((a) => a.startsWith('--mock=')) || '--mock=').slice(7).split(',').filter(Boolean));
const FORCE_MAP = {
  render: '/js/render/index.js',
  species: '/js/data/species.js',
  taxonomy: '/js/data/taxonomy.js',
  online: '/js/data/online.js',
};
const forcedPaths = new Set([...forced].map((k) => FORCE_MAP[k]).filter(Boolean));
const HEADED = args.includes('--headed');

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.txt': 'text/plain',
};
const usedMocks = new Set();
const servedReal = new Set();

function mockPathFor(urlPath) {
  return path.join(MOCKS, `ui-${urlPath.replace(/^\//, '').replace(/\//g, '_')}`);
}

const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  let p = decodeURIComponent(u.pathname);
  if (p.startsWith('/api/')) {
    res.writeHead(404, { 'content-type': 'application/json' });
    res.end('{"ok":false,"error":"no server in UI test"}');
    return;
  }
  if (p.endsWith('/')) p += 'index.html';
  const real = path.join(ROOT, p);
  if (!real.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
  let file = null;
  if (!forcedPaths.has(p) && fs.existsSync(real) && fs.statSync(real).isFile()) { file = real; if (p.startsWith('/js/')) servedReal.add(p); }
  else {
    const m = mockPathFor(p);
    if (fs.existsSync(m)) { file = m; usedMocks.add(p); }
  }
  if (!file) { res.writeHead(404, { 'content-type': 'text/plain' }); res.end('not found'); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}/`;

// ------------------------------------------------------------------ harness
const problems = [];
const notes = [];
let step = 0;
function log(msg) { console.log(`  · ${msg}`); }
function check(cond, msg) {
  if (cond) log(`ok  ${msg}`);
  else { problems.push(msg); console.log(`  ✗ FAIL ${msg}`); }
}
function note(msg) { notes.push(msg); console.log(`  ! ${msg}`); }

const CLOCK_INIT = `(() => {
  const realNow = Date.now.bind(Date);
  let off = Number(sessionStorage.getItem('__clockOffset') || 0);
  window.__setClockOffset = (ms) => { off = ms; sessionStorage.setItem('__clockOffset', String(ms)); };
  window.__getClockOffset = () => off;
  Date.now = () => realNow() + off;
})();`;

const browser = await chromium.launch({ headless: !HEADED });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 1,
  isMobile: true,
  hasTouch: true,
  locale: 'pt-BR',
  timezoneId: 'America/Sao_Paulo',
  permissions: ['notifications'],
  serviceWorkers: 'allow',
});
await context.addInitScript(CLOCK_INIT);
await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort());

const consoleErrors = [];
function watch(page, label) {
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const loc = msg.location()?.url || '';
    if (loc && !loc.startsWith(BASE)) return; // blocked external resources (fonts, iNaturalist)
    if (/Failed to load resource/.test(msg.text()) && /fonts\.g|inaturalist/.test(loc)) return;
    if (/Failed to load resource/.test(msg.text()) && /\/api\//.test(loc)) return; // no push server in the UI test (expected 404)
    consoleErrors.push(`[${label}] console.error: ${msg.text()} ${loc}`);
  });
  page.on('pageerror', (err) => consoleErrors.push(`[${label}] pageerror: ${err.message}\n${err.stack || ''}`));
}

const page = await context.newPage();
watch(page, 'main');

async function shot(name, p = page) {
  step += 1;
  await p.waitForTimeout(250);
  const file = path.join(OUT, `ui-${String(step).padStart(2, '0')}-${name}.png`);
  await p.screenshot({ path: file });
  log(`screenshot ${path.relative(path.resolve(HERE, '..'), file)}`);
}
const app = (p = page) => p.evaluate(() => {
  const a = window.__BICHOVERSO__;
  return { screen: a.screenName, busy: a.busy, playing: a.playing, pet: a.data.pet, settings: a.data.settings, collection: a.data.collection, seenEventAt: a.data.seenEventAt, status: a.status };
});
const idle = (p = page) => p.waitForFunction(() => { const a = window.__BICHOVERSO__; return a && !a.busy && !a.playing; }, null, { timeout: 15000 });
const closeTopSheet = async (p = page) => { await p.keyboard.press('Escape'); await p.waitForTimeout(350); };
const advanceClock = (ms, p = page) => p.evaluate((d) => window.__setClockOffset(window.__getClockOffset() + d), ms);
const advanceClockAfterReload = (ms, p = page) => p.evaluate((d) => sessionStorage.setItem('__clockOffset', String(Number(sessionStorage.getItem('__clockOffset') || 0) + d)), ms);
const toastTexts = (p = page) => p.$$eval('.toast', (els) => els.map((e) => e.textContent.trim()));

async function doAction(id, p = page) {
  await idle(p);
  const btn = p.locator(`.action[data-action="${id}"]`);
  await btn.waitFor({ state: 'visible' });
  await p.waitForFunction((a) => !document.querySelector(`.action[data-action="${a}"]`).disabled, id, { timeout: 10000 });
  await btn.click();
}

async function pickSpecies(query, p = page) {
  await p.waitForSelector('.screen-picker');
  await p.fill('.search-input', query);
  await p.waitForTimeout(300);
  await p.locator('.species-grid:not(.online-grid) .species-card').first().click();
  await p.waitForSelector('.sheet-species');
  await p.locator('.sheet-species .btn-primary').click();
  await p.waitForSelector('.screen-naming');
}

async function nameAndHatch(name, p = page) {
  await p.fill('.name-input', name);
  await p.click('.naming-card .btn-primary');
  await p.waitForSelector('.screen-game');
}

try {
  console.log(`BichoVerso UI e2e — ${BASE}${forced.size ? ` (forced mocks: ${[...forced].join(', ')})` : ''}`);

  // ---------------------------------------------------------------- 1. picker
  console.log('1. Escolha seu bicho');
  await page.goto(BASE);
  await page.waitForSelector('.screen-picker .species-card');
  const total = await page.evaluate(() => import('./js/data/species.js').then((m) => m.SPECIES.length));
  const sub = await page.textContent('.picker-sub');
  check(sub.includes(`${total} espécies`), `header shows "${total} espécies"`);
  // re-render synchronously and count what is in the DOM in the same task: only the first chunk
  const firstChunk = await page.evaluate(() => { document.querySelector('.chip[data-cls=""]').click(); return document.querySelectorAll('.species-grid .card-li').length; });
  await page.waitForTimeout(800);
  const allCards = await page.$$eval('.species-grid .card-li', (l) => l.length);
  check(firstChunk <= 72 && allCards === total, `grid rendered in chunks (${firstChunk} first, ${allCards} total)`);
  const drawn = await page.$$eval('.card-thumb[data-drawn] svg, .card-thumb[data-drawn] .art-fallback', (l) => l.length);
  check(drawn > 0 && drawn < total, `thumbnails are lazy (${drawn}/${total} drawn initially)`);
  await shot('picker');
  // scroll to bottom: more thumbnails drawn
  const t0 = Date.now();
  await page.evaluate(() => { const s = document.querySelector('.screen-picker'); s.scrollTop = s.scrollHeight; });
  await page.waitForTimeout(500);
  const drawn2 = await page.$$eval('.card-thumb[data-drawn]', (l) => l.length);
  check(drawn2 > drawn, `scrolling draws more thumbnails (${drawn2}) in ${Date.now() - t0} ms`);
  await page.evaluate(() => { document.querySelector('.screen-picker').scrollTop = 0; });

  // chips
  await page.click('.chip[data-cls="bird"]');
  await page.waitForTimeout(400);
  const birdInfo = await page.textContent('.results-info');
  check(/Aves/.test(birdInfo), `group chip filters (${birdInfo})`);
  await page.click('.chip[data-cls=""]');
  await page.waitForTimeout(200);

  // search (accent-insensitive)
  await page.fill('.search-input', 'tamandua');
  await page.waitForTimeout(400);
  const names = await page.$$eval('.species-grid .card-name', (els) => els.slice(0, 5).map((e) => e.textContent));
  check(names.some((n) => /Tamanduá/.test(n)), `accent-insensitive search finds Tamanduá (${names.slice(0, 2).join(', ')})`);
  await shot('search');

  // online search
  await page.click('.online-cta');
  await page.waitForSelector('.online-panel:not([hidden])');
  await page.waitForFunction(() => { const s = document.querySelector('.online-status'); return s && /is-(error|empty|hint)|encontrad/.test(s.className + s.textContent); }, null, { timeout: 15000 });
  const offlineMsg = await page.textContent('.online-status');
  check(offlineMsg.length > 10, `online search gives a friendly message offline: "${offlineMsg.slice(0, 70)}…"`);
  await shot('online-offline');
  await page.fill('.search-input', 'lobo');
  await page.waitForTimeout(1200);
  const onlineCards = await page.$$eval('.online-grid .species-card', (l) => l.length);
  if (onlineCards) {
    check(true, `online results shown (${onlineCards})`);
    const injected = await page.$$eval('.online-grid b', (l) => l.length);
    check(injected === 0, 'untrusted online names are rendered as text, not HTML');
    await shot('online-results');
    await page.locator('.online-grid .species-card').first().click();
    await page.waitForSelector('.sheet-species');
    await page.waitForTimeout(300);
    check(await page.locator('.sheet-species .detail-photo').count() > 0, 'online detail sheet shows the photo + credit');
    await shot('online-detail');
    await closeTopSheet();
  } else note('online search unavailable here (expected without internet): only the friendly message was checked');
  await page.click('.online-head .btn');
  await page.waitForSelector('.online-panel', { state: 'hidden' });

  // random
  await page.fill('.search-input', '');
  await page.click('.btn-random');
  await page.waitForSelector('.sheet-species');
  check(true, 'Sortear opens a species card');
  await closeTopSheet();

  // ---------------------------------------------------------------- 2. detail + naming
  console.log('2. Detalhe e nome');
  await page.fill('.search-input', 'capivara');
  await page.waitForTimeout(300);
  await page.locator('.species-grid .species-card').first().click();
  await page.waitForSelector('.sheet-species');
  await page.waitForTimeout(350);
  const factCount = await page.$$eval('.sheet-species .fact', (l) => l.length);
  check(factCount >= 5, `detail sheet lists facts (${factCount})`);
  await shot('detail');
  // Esc closes and focus management
  await closeTopSheet();
  check(await page.locator('.sheet-species').count() === 0, 'Esc closes the sheet');
  await page.locator('.species-grid .species-card').first().click();
  await page.waitForSelector('.sheet-species');
  await page.locator('.sheet-species .btn-primary').click();
  await page.waitForSelector('.screen-naming');
  await page.click('.suggest-row .btn');
  await page.locator('.suggestions .chip').first().click();
  const suggested = await page.inputValue('.name-input');
  check(suggested.length > 0, `name suggestion fills the input (${suggested})`);
  await page.fill('.name-input', '');
  await page.type('.name-input', 'Pi<po>ca\u200b do Brasil Grande');
  const typed = await page.inputValue('.name-input');
  check(!/[<>\u200b]/.test(typed) && Array.from(typed).length <= 16, `name sanitized + max 16 ("${typed}")`);
  await page.fill('.name-input', 'Pipoca');
  await shot('naming');
  await page.click('.naming-card .btn-primary');
  await page.waitForSelector('.screen-game');

  // ---------------------------------------------------------------- 3. egg + hatch
  console.log('3. Ovo');
  await page.waitForSelector('.egg-card:not([hidden])');
  const count = await page.textContent('.egg-count');
  check(/\d:\d\d/.test(count), `egg countdown visible (${count})`);
  const st0 = await app();
  check(st0.pet && st0.pet.stage === 'egg' && st0.pet.name === 'Pipoca', 'pet created as egg with the chosen name');
  check(await page.locator('.action[data-action="feed"]').isDisabled(), 'actions disabled while egg');
  await shot('egg');
  await advanceClock(130000); // hatch = 1 game minute, rounded up to the next whole minute
  await page.waitForSelector('.gauges:not([hidden])', { timeout: 10000 });
  await page.waitForTimeout(600);
  const tHatch = await toastTexts();
  check(tHatch.length > 0, `hatch toast shown (${tHatch[0]?.slice(0, 50)})`);
  await shot('hatched');
  await idle();

  // ---------------------------------------------------------------- 4. actions
  console.log('4. Cuidados');
  await doAction('feed');
  await page.waitForSelector('.sheet-food');
  const foodNames = await page.$$eval('.food-name', (l) => l.map((e) => e.textContent));
  check(foodNames.length === 2, `food chooser with meal + snack (${foodNames.join(' / ')})`);
  await shot('food');
  await page.locator('.food-option').first().click();
  await page.waitForTimeout(200);
  await idle();
  const fed = await app();
  check(fed.pet.counters.feed === 1 || (await toastTexts()).length > 0, `feed acted (counter=${fed.pet.counters.feed})`);
  await doAction('feed');
  await page.waitForSelector('.sheet-food');
  await page.locator('.food-option').nth(1).click();
  await idle();
  for (const a of ['water', 'medicate', 'clean']) {
    await doAction(a);
    await page.waitForTimeout(150);
    await idle();
  }
  await shot('after-actions');
  // pet (tap)
  const petBefore = (await app()).pet.counters.pet;
  const box = await page.locator('.stage').boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.62);
  await page.waitForTimeout(400);
  await idle();
  const petAfter = (await app()).pet.counters.pet;
  if (petAfter > petBefore) check(true, 'tapping the pet = carinho');
  else note('tap on the stage did not trigger "pet" (renderer hit area / fallback stage)');
  // sleep / wake
  await doAction('sleep');
  await idle();
  const lab = await page.textContent('.action[data-action="sleep"] .action-label');
  log(`sleep button now: ${lab}`);
  if (lab === 'Acordar') {
    await doAction('sleep');
    await idle();
    check((await page.textContent('.action[data-action="sleep"] .action-label')) === 'Dormir', 'Dormir/Acordar toggles');
  } else note('sleep was refused by the sim (pet not tired) — toggle not exercised');
  const counters = (await app()).pet.counters;
  log(`counters: ${JSON.stringify(counters)}`);

  // ---------------------------------------------------------------- 5. mini-game
  console.log('5. Brincar');
  await doAction('play');
  await page.waitForSelector('.minigame .mg-card');
  await shot('minigame-intro');
  await page.click('.mg-actions .btn-primary');
  await page.waitForSelector('.mg-ball');
  for (let i = 0; i < 7; i++) {
    await page.locator('.mg-ball').click({ timeout: 3000 }).catch(() => {});
  }
  const score = Number(await page.textContent('.mg-score'));
  check(score >= 5, `mini-game counts taps (${score})`);
  await shot('minigame');
  await page.waitForSelector('.minigame', { state: 'detached', timeout: 16000 });
  await idle();
  check((await app()).pet.counters.play >= 1, 'play action applied after the mini-game');
  await doAction('play');
  await page.waitForSelector('.minigame .mg-card');
  await page.click('.mg-actions .btn-soft');
  await idle();
  check((await app()).pet.counters.play >= 2, '"Brincar rápido" skips the mini-game');

  // ---------------------------------------------------------------- 6. settings
  console.log('6. Ajustes');
  await page.click('.topbar .icon-btn[aria-label="Ajustes"]');
  await page.waitForSelector('.sheet-settings');
  await page.waitForTimeout(350);
  await shot('settings');
  const soundSwitch = page.locator('.sheet-settings .switch').nth(1);
  await soundSwitch.click();
  check((await app()).settings.sound === false, 'sound toggle off');
  await soundSwitch.click();
  check((await app()).settings.sound === true, 'sound toggle on');
  await page.click('.seg-btn[data-scale="60"]');
  await page.waitForTimeout(300);
  const s60 = await app();
  check(s60.settings.timeScale === 60 && s60.pet.clock.scale === 60, 'time scale 60× applied to settings + pet clock');
  // notifications
  await page.locator('.sheet-settings .switch').first().click();
  await page.waitForFunction(() => !document.querySelector('.sheet-settings .switch').disabled, null, { timeout: 20000 });
  await page.waitForTimeout(300);
  const notifStatus = await page.textContent('.setting-status');
  log(`notifications status: ${notifStatus}`);
  const ns = await app();
  if (ns.settings.notifications) {
    check(true, 'notifications enabled (mode without push server)');
    await page.click('.setting-actions .btn');
    await page.waitForTimeout(800);
    log(`test notification toast: ${(await toastTexts()).slice(-1)[0]}`);
  } else note(`notifications not enabled here: ${notifStatus}`);
  await shot('settings-notifications');
  await page.click('.advanced summary');
  await page.fill('.advanced .text-input', 'ftp://errado');
  await page.locator('.advanced .text-input').blur();
  await page.waitForTimeout(200);
  check((await app()).settings.serverUrl === '', 'invalid server URL rejected');
  await page.fill('.advanced .text-input', 'https://exemplo.com/');
  await page.locator('.advanced .text-input').blur();
  await page.waitForTimeout(200);
  check((await app()).settings.serverUrl === 'https://exemplo.com', 'server URL saved (trailing slash trimmed)');
  await page.fill('.advanced .text-input', '');
  await page.locator('.advanced .text-input').blur();
  // encyclopedia
  await page.click('.list-btn >> nth=0');
  await page.waitForSelector('.sheet-species');
  await page.waitForTimeout(300);
  check(await page.locator('.sheet-species .btn-primary').count() === 0, 'encyclopedia opened without the choose button');
  await shot('encyclopedia');
  await closeTopSheet();
  await closeTopSheet();
  check(await page.locator('.sheet-layer').count() === 0, 'all sheets closed');

  // zoo (empty)
  await page.click('.topbar .icon-btn[aria-label="Zoológico"]');
  await page.waitForSelector('.sheet-zoo');
  await page.waitForTimeout(300);
  await shot('zoo-empty');
  await closeTopSheet();

  // ---------------------------------------------------------------- 7. away summary
  console.log('7. Enquanto você estava fora…');
  await advanceClockAfterReload(14 * 60e3); // 14 real minutes at 60× = 14 game hours
  await page.reload();
  await page.waitForSelector('.screen-game');
  const awaySheet = await page.waitForSelector('.sheet-away', { timeout: 6000 }).catch(() => null);
  check(!!awaySheet, '"Enquanto você estava fora…" sheet after time away');
  if (awaySheet) {
    await page.waitForTimeout(350);
    const items = await page.$$eval('.away-item', (l) => l.map((e) => e.textContent.trim().slice(0, 60)));
    log(`away items: ${items.length} — ${items.slice(0, 3).join(' | ')}`);
    await shot('away');
    await page.click('.sheet-away .btn-primary');
    await page.waitForTimeout(350);
  }
  await shot('game-after-away');
  // dark mode
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.waitForTimeout(300);
  await shot('game-dark');
  await page.emulateMedia({ colorScheme: 'light' });

  // ---------------------------------------------------------------- 8. farewell
  console.log('8. Despedida');
  await advanceClockAfterReload(4 * 3600e3); // 4 real hours at 60× = 10 game days of neglect
  await page.reload();
  await page.waitForSelector('.screen-farewell', { timeout: 10000 });
  await page.waitForTimeout(500);
  if (await page.locator('.sheet-away').count()) {
    await shot('farewell-away');
    await page.click('.sheet-away .btn-primary');
    await page.waitForTimeout(350);
  }
  const fw = await app();
  check(fw.pet.alive === false && fw.collection.length === 1, `pet ended (${fw.pet.outcome}) and was added to the collection`);
  await shot('farewell');
  await page.click('.farewell-actions .btn-soft');
  await page.waitForSelector('.sheet-zoo');
  await page.waitForTimeout(300);
  check(await page.locator('.zoo-card').count() === 1, 'zoo lists the past pet');
  await shot('zoo');
  await closeTopSheet();
  await page.click('.farewell-actions .btn-primary');
  await page.waitForSelector('.screen-picker');

  // graduated variant: craft a graduated pet in storage
  await pickSpecies('tucano');
  await nameAndHatch('Bico');
  await page.evaluate(() => {
    const raw = JSON.parse(localStorage.getItem('bichoverso:v1'));
    raw.pet.alive = false; raw.pet.outcome = 'graduated'; raw.pet.stage = 'elder'; raw.pet.endedAt = Date.now(); raw.pet.hatchedAt = raw.pet.bornAt;
    raw.pet.counters = { feed: 40, snack: 12, water: 50, medicate: 2, play: 30, clean: 22, pet: 80 };
    localStorage.setItem('bichoverso:v1', JSON.stringify(raw));
    window.__BICHOVERSO__.storage = { save: async () => {}, load: async () => raw }; // keep this tab from overwriting
  });
  await page.reload();
  await page.waitForSelector('.screen-farewell.is-grad', { timeout: 8000 });
  await page.waitForTimeout(900);
  await shot('farewell-graduated');
  await page.click('.farewell-actions .btn-primary');
  await page.waitForSelector('.screen-picker');
  check((await app()).collection.length === 2, 'graduated pet added to the zoo');

  // ---------------------------------------------------------------- 9. aquatic + restart
  console.log('9. Aquático e recomeçar');
  await pickSpecies('peixe-palha');
  await nameAndHatch('Nemo');
  await advanceClock(130000);
  await page.waitForSelector('.gauges:not([hidden])', { timeout: 10000 });
  await idle();
  const waterLabel = await page.textContent('.action[data-action="water"] .action-label');
  const thirstLabel = await page.textContent('.gauge[data-key="thirst"] .gauge-label');
  check(/Trocar/.test(waterLabel), `aquatic water button label ("${waterLabel}" / gauge "${thirstLabel}")`);
  await doAction('water');
  await idle();
  await shot('aquatic');
  await page.click('.topbar .icon-btn[aria-label="Ajustes"]');
  await page.waitForSelector('.sheet-settings');
  await page.click('.danger-zone .btn');
  await page.waitForSelector('.sheet-dialog');
  await page.waitForTimeout(300);
  await shot('confirm-restart');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  check(await page.locator('.sheet-dialog').count() === 0 && (await app()).pet, 'Esc cancels the confirm dialog');
  await page.click('.danger-zone .btn');
  await page.waitForSelector('.sheet-dialog');
  await page.click('.sheet-dialog .btn-danger');
  await page.waitForSelector('.screen-picker');
  check((await app()).pet === null, 'Recomeçar returns to the picker');

  // naming back button
  await pickSpecies('onça');
  await page.click('.naming-back');
  await page.waitForSelector('.screen-picker');
  check(true, '"Trocar de bicho" returns to the picker');

  // ---------------------------------------------------------------- 10. other viewports
  console.log('10. Outros tamanhos');
  const wide = await context.newPage();
  watch(wide, 'desktop');
  await wide.setViewportSize({ width: 1280, height: 800 });
  await wide.goto(BASE);
  await wide.waitForSelector('.screen-picker .species-card');
  await shot('desktop', wide);
  await wide.close();

  const iosCtx = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: 'pt-BR',
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1',
  });
  await iosCtx.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => route.abort());
  const ios = await iosCtx.newPage();
  watch(ios, 'ios');
  await ios.goto(BASE);
  await ios.waitForSelector('.screen-picker .species-card');
  await ios.click('.picker-top .icon-btn[aria-label="Ajustes"]');
  await ios.waitForSelector('.sheet-settings');
  await ios.waitForFunction(() => window.__BICHOVERSO__.push, null, { timeout: 5000 }).catch(() => {});
  await ios.keyboard.press('Escape');
  await ios.waitForTimeout(300);
  await ios.click('.picker-top .icon-btn[aria-label="Ajustes"]');
  const howto = await ios.waitForSelector('.howto', { timeout: 5000 }).catch(() => null);
  check(!!howto, 'iPhone Safari (not installed) shows the "Adicionar à Tela de Início" how-to');
  await ios.waitForTimeout(350);
  await shot('ios-howto', ios);
  await iosCtx.close();

  const small = await context.newPage();
  watch(small, 'small');
  await small.setViewportSize({ width: 360, height: 640 });
  await small.goto(BASE);
  await pickSpecies('elefante', small);
  await nameAndHatch('Dumbo', small);
  await small.evaluate(() => window.__setClockOffset(window.__getClockOffset() + 130000));
  await small.waitForSelector('.gauges:not([hidden])', { timeout: 10000 });
  await small.waitForTimeout(2500);
  await shot('small-phone', small);
  await small.close();
} catch (err) {
  problems.push(`exception: ${err.message}`);
  console.error(err);
  try { await shot('error'); } catch { /* ignore */ }
} finally {
  await browser.close();
  server.close();
}

console.log('\nModules served from mocks:', usedMocks.size ? [...usedMocks].join(', ') : '(none)');
console.log('Real modules served:', [...servedReal].filter((p) => !p.startsWith('/js/ui/')).join(', '));
if (notes.length) console.log(`Notes:\n - ${notes.join('\n - ')}`);
if (consoleErrors.length) {
  console.log(`Console errors (${consoleErrors.length}):\n - ${consoleErrors.join('\n - ')}`);
  problems.push(`${consoleErrors.length} console error(s)`);
}
if (problems.length) {
  console.log(`\nFAILED (${problems.length}):\n - ${problems.join('\n - ')}`);
  process.exit(1);
}
console.log('\nALL UI CHECKS PASSED');
