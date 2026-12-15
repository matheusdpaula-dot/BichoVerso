// Renderer visual QA: serves public/ with a tiny static server, opens render-gallery.html in Chromium (Playwright),
// fails on any console error / page error, plays every stage action and saves screenshots to tests/out/render-*.png.
// Run: node tests/render.snap.mjs
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', 'public');
const OUT = path.join(HERE, 'out');
fs.mkdirSync(OUT, { recursive: true });

function loadPlaywright() {
  const require = createRequire(import.meta.url);
  const tries = ['playwright', '/usr/local/lib/node_modules_global/playwright', '/opt/node22/lib/node_modules/playwright', '/usr/lib/node_modules/playwright', '/usr/local/lib/node_modules/playwright'];
  for (const t of tries) {
    try { return require(t); } catch { /* next */ }
  }
  console.error('render.snap: Playwright not found (tried global module paths). Skipping.');
  process.exit(2);
}
const { chromium } = loadPlaywright();

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
function serve() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      let p;
      try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400); res.end(); return; }
      let file = path.normalize(path.join(ROOT, p));
      if (!file.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
      if (file.endsWith(path.sep)) file = path.join(file, 'index.html');
      fs.readFile(file, (err, data) => {
        if (err) { res.writeHead(404, { 'content-type': 'text/plain' }); res.end('not found'); return; }
        res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
        res.end(data);
      });
    });
    srv.listen(0, '127.0.0.1', () => resolve(srv));
  });
}

const problems = [];
const shots = [];
const srv = await serve();
const base = `http://127.0.0.1:${srv.address().port}`;
const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const url = (m.location() && m.location().url) || '';
    // the optional real catalog (js/data/species.js) may not exist yet: its 404 is expected
    if (/Failed to load resource/.test(m.text()) && /species\.js/.test(url)) return;
    problems.push(`console.error: ${m.text()} ${url}`);
  });
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('requestfailed', (r) => { if (!/species\.js/.test(r.url())) problems.push(`requestfailed: ${r.url()}`); });

  await page.goto(`${base}/render-gallery.html`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__gallery && window.__gallery.live, null, { timeout: 15000 });
  await page.evaluate(() => window.__gallery.ready);
  await page.waitForTimeout(700);

  // sanity checks on the static API
  const checks = await page.evaluate(async () => {
    const { petSVG } = await import('./js/render/index.js');
    const out = [];
    const evil = { id: 'x"><script>alert(1)</script>', name: '<img src=x onerror=alert(1)>', plan: 'nope', colors: { body: 'red;fill:url(javascript:1)', eye: '#12345' } };
    const s = petSVG(evil, { size: 64 });
    const doc = new DOMParser().parseFromString(s, 'image/svg+xml');
    const bad = doc.querySelector('parsererror, script, img, foreignObject')
      || [...doc.querySelectorAll('*')].some((n) => [...n.attributes].some((at) => /^on/i.test(at.name) || /javascript:/i.test(at.value)));
    if (bad || /<script|<img/i.test(s)) out.push('petSVG did not escape/validate hostile species data');
    const a = petSVG(window.__gallery.species[0]), b = petSVG(window.__gallery.species[0]);
    const ids = (x) => [...x.matchAll(/id="([^"]+)"/g)].map((m) => m[1]);
    if (ids(a).some((id) => ids(b).includes(id))) out.push('petSVG ids are not unique across calls');
    if (/<animate|<script|@keyframes/.test(a)) out.push('petSVG must be static');
    let n = 0;
    const t0 = performance.now();
    for (const sp of window.__gallery.species) for (const m of ['happy', 'sick', 'sleeping']) { petSVG(sp, { mood: m }); n += 1; }
    const ms = (performance.now() - t0) / n;
    if (ms > 25) out.push(`petSVG too slow: ${ms.toFixed(1)} ms/call`);
    return { problems: out, msPerCall: ms };
  });
  problems.push(...checks.problems);
  console.log(`petSVG: ${checks.msPerCall.toFixed(2)} ms/call`);

  // full-page gallery + sections
  const sec = async (sel, name) => {
    const el = await page.$(sel);
    if (!el) { problems.push(`missing section ${sel}`); return; }
    const file = path.join(OUT, `render-${name}.png`);
    await el.screenshot({ path: file });
    shots.push(file);
  };
  await sec('#variants', 'variants');
  await sec('#stages', 'stages');
  await sec('#moods', 'moods');
  await sec('#scenes', 'scenes');
  const realCount = await page.evaluate(() => window.__gallery.real);
  if (realCount) await sec('#real', 'real');

  // live stage: every action, on land and underwater, day and night (3 pages in parallel)
  const ACTIONS = await page.evaluate(() => window.__gallery.ACTIONS);
  const runs = [
    { sp: 'cachorro', habitat: 'urban', night: false, stage: 'adult' },
    { sp: 'palhaco', habitat: 'reef', night: true, stage: 'child' },
    { sp: 'beija', habitat: 'rainforest', night: false, stage: 'adult' },
  ];
  async function runActions(pg, run) {
    await pg.evaluate(({ sp, habitat, night, stage }) => {
      const g = window.__gallery;
      g.live.setSpecies(g.byId(sp)); g.live.setHabitat(habitat); g.live.setNight(night); g.live.setStage(stage); g.live.setMood('happy'); g.live.setPoops(3);
    }, run);
    await pg.waitForTimeout(250);
    for (const anim of ACTIONS) {
      const res = await pg.evaluate(async (a) => {
        const g = window.__gallery;
        if (a === 'hatch') { g.live.setStage('egg'); g.live.setMood('egg'); }
        if (a === 'clean') g.live.setPoops(3);
        const t0 = performance.now();
        const p = g.live.playAction(a);
        if (!(p instanceof Promise)) return { err: 'playAction did not return a Promise' };
        await p;
        return { ms: performance.now() - t0 };
      }, anim).catch((e) => ({ err: String(e) }));
      if (res.err) problems.push(`${run.sp} ${anim}: ${res.err}`);
      else if (res.ms < 900 || res.ms > 3500) problems.push(`${run.sp} ${anim}: duration ${Math.round(res.ms)} ms outside 0.9–3.5 s`);
      await pg.evaluate(() => { const g = window.__gallery; g.live.setStage('adult'); g.live.setMood('happy'); });
    }
    const file = path.join(OUT, `render-live-${run.sp}.png`);
    await (await pg.$('#liveBox')).screenshot({ path: file });
    shots.push(file);
  }
  async function captureRun(pg, run) {
    // same sequence as runActions but screenshots mid-animation (separate pass so timing checks stay clean)
    await pg.evaluate(({ sp, habitat, night, stage }) => {
      const g = window.__gallery;
      g.live.setSpecies(g.byId(sp)); g.live.setHabitat(habitat); g.live.setNight(night); g.live.setStage(stage); g.live.setMood('happy'); g.live.setPoops(3);
    }, run);
    for (const anim of ['feed', 'water', 'medicate', 'play', 'clean', 'sleep', 'pet', 'refuse', 'hatch', 'grow', 'celebrate']) {
      const at = anim === 'hatch' ? 1500 : anim === 'grow' ? 1150 : anim === 'sleep' ? 1300 : 800;
      await pg.evaluate((a) => {
        const g = window.__gallery;
        if (a === 'hatch') { g.live.setStage('egg'); g.live.setMood('egg'); }
        if (a === 'clean') g.live.setPoops(3);
        if (a === 'grow') g.live.setStage('child');
        window.__p = g.live.playAction(a);
      }, anim);
      await pg.waitForTimeout(at);
      const file = path.join(OUT, `render-action-${anim}.png`);
      await (await pg.$('#liveBox')).screenshot({ path: file });
      shots.push(file);
      await pg.evaluate(() => window.__p);
      await pg.evaluate(() => { const g = window.__gallery; g.live.setStage('adult'); g.live.setMood('happy'); });
    }
  }
  const extraPages = [];
  const openPage = async () => {
    const pg = await ctx.newPage();
    pg.on('console', (m) => {
      if (m.type() !== 'error') return;
      const url = (m.location() && m.location().url) || '';
      if (/Failed to load resource/.test(m.text()) && /species\.js/.test(url)) return;
      problems.push(`console.error: ${m.text()} ${url}`);
    });
    pg.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
    await pg.goto(`${base}/render-gallery.html`, { waitUntil: 'load' });
    await pg.waitForFunction(() => window.__gallery && window.__gallery.live, null, { timeout: 15000 });
    await pg.evaluate(() => window.__gallery.sceneStages.forEach((st) => st.destroy())); // keep only the live stage busy
    extraPages.push(pg);
    return pg;
  };
  const [p2, p3, p4] = await Promise.all([openPage(), openPage(), openPage()]);
  await Promise.all([runActions(p2, runs[0]), runActions(p3, runs[1]), runActions(p4, runs[2])]);
  for (const pg of extraPages) await pg.close();
  await page.evaluate(() => { window.__gallery.sceneStages.forEach((st) => st.destroy()); document.querySelector('#liveBox').scrollIntoView(); });
  await captureRun(page, runs[0]);

  // live stage: every mood (static frames) + every habitat day/night with a matching pet
  await page.evaluate(() => { const g = window.__gallery; g.live.setSpecies(g.byId('leao')); g.live.setHabitat('savanna'); g.live.setNight(false); g.live.setPoops(2); });
  for (const mood of ['hungry', 'sleeping', 'dead', 'sick']) {
    await page.evaluate((m) => window.__gallery.live.setMood(m), mood);
    await page.waitForTimeout(500);
    const file = path.join(OUT, `render-live-mood-${mood}.png`);
    await (await page.$('#liveBox')).screenshot({ path: file });
    shots.push(file);
  }

  // destroy() must remove DOM, and tapping must reach onTap (with prefers-reduced-motion on)
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const life = await page.evaluate(async () => {
    const { createStage } = await import('./js/render/index.js');
    const box = document.createElement('div');
    box.style.cssText = 'width:320px;height:240px;position:fixed;left:0;top:0;';
    document.body.appendChild(box);
    const g = window.__gallery;
    const st = createStage(box, { species: g.byId('coelho'), stage: 'baby', habitat: 'grassland', night: false, poops: 0, mood: 'happy' });
    let tapped = 0;
    st.onTap(() => { tapped += 1; });
    await new Promise((r) => setTimeout(r, 200));
    const hit = box.querySelector('[data-pet]');
    hit && hit.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    st.resize();
    await st.playAction('feed');
    const p = st.playAction('celebrate');
    st.destroy();
    await p;
    const left = box.childElementCount;
    box.remove();
    return { tapped, left };
  });
  if (life.tapped !== 1) problems.push(`onTap fired ${life.tapped} times (expected 1)`);
  if (life.left !== 0) problems.push('destroy() left DOM behind');

  // narrow phone-like viewport snapshot of the live stage
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setViewportSize({ width: 390, height: 800 });
  await page.evaluate(() => { const g = window.__gallery; g.live.setMood('happy'); g.live.setPoops(1); document.querySelector('#liveBox').scrollIntoView(); });
  await page.waitForTimeout(500);
  const phone = path.join(OUT, 'render-live-phone.png');
  await (await page.$('#liveBox')).screenshot({ path: phone });
  shots.push(phone);
  await ctx.close();
} catch (err) {
  problems.push(`test crashed: ${err && err.stack ? err.stack : err}`);
} finally {
  await browser.close();
  srv.close();
}

for (const s of shots) console.log('screenshot', path.relative(path.resolve(HERE, '..'), s));
if (problems.length) {
  console.error(`\nrender.snap: ${problems.length} problem(s):\n - ${problems.join('\n - ')}`);
  process.exit(1);
}
console.log('\nrender.snap: OK');
