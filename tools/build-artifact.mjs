// Builds dist/artifact/: the game as a Claude artifact (no service worker / push; save kept in the
// artifact's per-user database through tools/artifact-adapter.js). Usage: node tools/build-artifact.mjs
import { cpSync, rmSync, readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'public');
const out = join(root, 'dist', 'artifact');

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(src, out, {
  recursive: true,
  filter: (p) => !/[\\/](sw\.js|render-gallery\.html|manifest\.webmanifest)$/.test(p),
});
copyFileSync(join(root, 'tools', 'artifact-adapter.js'), join(out, 'artifact-adapter.js'));

let html = readFileSync(join(out, 'index.html'), 'utf8');
const search =
  'BichoVerso é um bichinho virtual no estilo Tamagotchi: você escolhe entre mais de 500 espécies de animais, ' +
  'choca o ovo e cuida do filhote dando comida, água, remédio e brincadeiras. Gráficos vetoriais coloridos com ' +
  'cenários de cada habitat, dia e noite, e um relógio que continua correndo com o jogo fechado. Jogo de pet virtual.';
html = html.replace(/(<title>[^<]*<\/title>)/, `$1\n  <meta name="claude:search" content="${search}">`);
html = html.replace(/\s*<link rel="manifest"[^>]*>/, '');
html = html.replace(
  /(\s*)<script type="module" src="js\/main\.js"><\/script>/,
  '$1<script src="artifact-adapter.js"></script>$1<script type="module" src="js/main.js"></script>',
);
if (!html.includes('artifact-adapter.js') || !html.includes('claude:search')) throw new Error('index.html patch failed');
writeFileSync(join(out, 'index.html'), html);
console.log('artifact build ready at', out);
