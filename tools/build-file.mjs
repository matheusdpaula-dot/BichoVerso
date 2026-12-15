// Builds dist/BichoVerso.html: the whole game in ONE file (JS bundled + CSS + fonts + icons inlined) that can be
// sent by WhatsApp/e-mail and opened in a browser without a server. No push notifications in this version (they
// need the server); the pet clock still runs while closed (timestamps) and the save stays in the browser.
// Usage: cd tools && npm install && cd .. && node tools/build-file.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');
const pub = path.join(root, 'public');
const require = createRequire(path.join(here, 'package.json'));
const esbuild = require('esbuild');

const b64 = (file) => fs.readFileSync(file).toString('base64');

// 1. JS: bundle main.js and everything it imports (dynamic imports included) into one classic script.
const result = await esbuild.build({
  entryPoints: [path.join(pub, 'js', 'main.js')],
  bundle: true,
  format: 'iife',
  minify: true,
  target: ['es2020', 'safari14'],
  charset: 'utf8',
  write: false,
  logLevel: 'error',
  define: { 'import.meta.url': '"https://bichoverso.invalid/js/push/client.js"' },
});
let js = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');

// 2. CSS + Fredoka font (OFL) inlined, so it looks right offline.
const fontDir = path.join(path.dirname(require.resolve('@fontsource/fredoka/package.json')), 'files');
const fonts = [400, 500, 600, 700]
  .map((w) => `@font-face{font-family:'Fredoka';font-style:normal;font-weight:${w};font-display:swap;src:url(data:font/woff2;base64,${b64(path.join(fontDir, `fredoka-latin-${w}-normal.woff2`))}) format('woff2')}`)
  .join('\n');
const css = fs.readFileSync(path.join(pub, 'css', 'app.css'), 'utf8').replace(/<\/style/gi, '<\\/style');

// 3. HTML
let html = fs.readFileSync(path.join(pub, 'index.html'), 'utf8');
const drop = [
  /\s*<link rel="manifest"[^>]*>/,
  /\s*<link rel="preconnect"[^>]*>/g,
  /\s*<link id="font-css"[^>]*>/,
  /\s*<link rel="modulepreload"[^>]*>/,
  /\s*<meta property="og:[^>]*>/g,
  /\s*<meta name="twitter:[^>]*>/g,
];
for (const re of drop) html = html.replace(re, '');
const favicon = `data:image/svg+xml;base64,${b64(path.join(pub, 'icons', 'favicon.svg'))}`;
const png192 = `data:image/png;base64,${b64(path.join(pub, 'icons', 'icon-192.png'))}`;
const touch = `data:image/png;base64,${b64(path.join(pub, 'icons', 'apple-touch-icon.png'))}`;
html = html
  .replace(/href="icons\/favicon\.svg"/, `href="${favicon}"`)
  .replace(/href="icons\/icon-192\.png"/, `href="${png192}"`)
  .replace(/href="icons\/apple-touch-icon\.png"/, `href="${touch}"`)
  .replace(/\s*<link rel="stylesheet" href="css\/app\.css">/, () => `\n  <style>\n${fonts}\n${css}\n  </style>`)
  .replace(
    /<noscript>[\s\S]*?<\/noscript>/,
    '<noscript><style>#app,.splash{display:none!important}</style><div style="position:fixed;inset:0;z-index:999;overflow:auto;background:#fff8e8;color:#1f2a44;padding:40px 22px;font:17px/1.5 system-ui,sans-serif;text-align:center">' +
      '<p><strong>Para jogar o BichoVerso, abra este arquivo num navegador.</strong></p>' +
      '<p>No Android: toque no arquivo e escolha abrir com o <strong>Chrome</strong>.<br>No computador: abra com o Chrome, Edge, Firefox ou Safari.</p>' +
      '<p>A pré-visualização do WhatsApp e do iPhone não roda jogos.</p></div></noscript>',
  )
  .replace(
    /\s*<script type="module" src="js\/main\.js"><\/script>/,
    () => `\n  <script>window.__BICHOVERSO_FILE__ = true;</script>\n  <script>\n${js}\n  </script>`,
  );
for (const must of ['__BICHOVERSO_FILE__', '<style>', 'font-family:\'Fredoka\'']) {
  if (!html.includes(must)) throw new Error(`build-file: missing ${must}`);
}
if (/src="js\/|href="css\/|href="icons\//.test(html)) throw new Error('build-file: a relative asset reference is left');

const outDir = path.join(root, 'dist');
fs.mkdirSync(outDir, { recursive: true });
const out = path.join(outDir, 'BichoVerso.html');
fs.writeFileSync(out, html);
console.log(`wrote ${out} (${(fs.statSync(out).size / 1024).toFixed(0)} KB)`);
// Same page named index.html, ready to upload to GitHub Pages (or any static host) → a link that works on iPhone.
const pagesDir = path.join(outDir, 'github-pages');
fs.mkdirSync(pagesDir, { recursive: true });
fs.writeFileSync(path.join(pagesDir, 'index.html'), html);
console.log(`wrote ${path.join(pagesDir, 'index.html')}`);
