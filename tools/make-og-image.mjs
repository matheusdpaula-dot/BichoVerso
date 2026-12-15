// Renders public/icons/og-image.png (1200×630), the picture shown when someone shares the game's link.
// Usage: node tools/make-og-image.mjs [path/to/fredoka-latin-700-normal.woff2]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const pub = path.join(root, 'public');
const fontFile = process.argv[2] && fs.existsSync(process.argv[2]) ? process.argv[2] : null;
const MIME = { '.js': 'text/javascript', '.html': 'text/html', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml' };

const page = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
${fontFile ? "@font-face{font-family:Fredoka;src:url(/__font.woff2) format('woff2');font-weight:700}" : ''}
html,body{margin:0;width:1200px;height:630px;overflow:hidden}
body{background:linear-gradient(#8fd3ff 0%,#c9ecff 46%,#9fdc7c 46.2%,#6cc25a 100%);font-family:Fredoka,ui-rounded,system-ui,sans-serif;position:relative}
.sun{position:absolute;right:120px;top:40px;width:120px;height:120px;border-radius:50%;background:radial-gradient(#fff6b0,#ffd23d 60%,#ffc83d);box-shadow:0 0 80px #ffe37a}
.cloud{position:absolute;background:#fff;border-radius:60px;height:46px;opacity:.95}
.title{position:absolute;left:0;right:0;top:46px;text-align:center;color:#1f2a44}
.title h1{margin:0;font-size:104px;line-height:1;letter-spacing:-1px;text-shadow:0 5px 0 #fff}
.title p{margin:14px 0 0;font-size:34px;font-weight:700;color:#24406a}
.row{position:absolute;left:20px;right:20px;bottom:34px;display:flex;justify-content:center;align-items:flex-end;gap:0}
.row div{width:178px;height:178px;margin:0 -4px}
.row div.big{width:236px;height:236px}
.row div svg{width:100%;height:100%;display:block}
.badge{position:absolute;left:50%;transform:translateX(-50%);top:236px;background:#ffc83d;color:#3d2a00;font-weight:700;font-size:30px;padding:8px 26px;border-radius:999px;box-shadow:0 5px 0 #d79f17}
</style></head><body>
<div class="sun"></div>
<div class="cloud" style="left:70px;top:70px;width:170px"></div><div class="cloud" style="left:120px;top:48px;width:90px;height:60px"></div>
<div class="cloud" style="left:860px;top:190px;width:150px"></div>
<div class="title"><h1>BichoVerso</h1><p>Choque, cuide e colecione seu bicho virtual</p></div>
<div class="badge">513 espécies de animais</div>
<div class="row" id="row"></div>
<script type="module">
import { petSVG } from '/js/render/index.js';
import { getSpecies } from '/js/data/species.js';
const ids = ['tucano-toco','capivara','onca-pintada','leao','axolote','pinguim-imperador'];
document.getElementById('row').innerHTML = ids.map((id, i) =>
  '<div class="' + (i === 2 || i === 3 ? 'big' : '') + '">' + petSVG(getSpecies(id), { stage: i % 2 ? 'baby' : 'child', mood: 'happy', size: 250 }) + '</div>').join('');
document.fonts.ready.then(() => { document.body.dataset.ready = '1'; });
</script></body></html>`;

const server = http.createServer((req, res) => {
  const p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/') { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end(page); }
  if (p === '/__font.woff2' && fontFile) { res.writeHead(200, { 'Content-Type': 'font/woff2' }); return res.end(fs.readFileSync(fontFile)); }
  const f = path.join(pub, p);
  if (!f.startsWith(pub) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
  res.end(fs.readFileSync(f));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch();
const tab = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
const errors = [];
tab.on('pageerror', (e) => errors.push(e.message));
await tab.goto(`http://127.0.0.1:${server.address().port}/`);
await tab.waitForSelector('body[data-ready="1"]');
await tab.waitForTimeout(300);
const out = path.join(pub, 'icons', 'og-image.png'); // converted to og-image.jpg (quality 86) afterwards
await tab.screenshot({ path: out, type: 'png' });
await browser.close();
server.close();
if (errors.length) { console.error(errors); process.exit(1); }
console.log('wrote', out, fs.statSync(out).size, 'bytes');
