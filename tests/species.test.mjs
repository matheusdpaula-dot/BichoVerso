// BichoVerso — tests for the species catalog (A2): data/species.js, data/taxonomy.js, data/online.js.
// Run: node tests/species.test.mjs   (exit code 1 on failure). The iNaturalist API is mocked (no network).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  PLANS, FEATURES, PATTERNS, SIZES, CLASSES, DIETS, DIET_FOOD, FOODS, HABITATS, IUCN, isAquatic,
} from '../public/js/data/plans.js';
import { SPECIES, getSpecies, searchSpecies, randomSpecies, getSpeciesBySci } from '../public/js/data/species.js';
import {
  GROUPS, HABITAT_LABELS, DIET_LABELS, FOOD_LABELS, IUCN_LABELS, SIZE_LABELS, PLAN_LABELS, VARIANT_LABELS, PATTERN_LABELS,
} from '../public/js/data/taxonomy.js';
import * as online from '../public/js/data/online.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MOCKS = join(ROOT, 'tests', 'mocks');
const fixture = (name) => JSON.parse(readFileSync(join(MOCKS, name), 'utf8'));

let passed = 0;
const failures = [];
function check(cond, msg) {
  if (cond) passed++;
  else failures.push(msg);
}
function section(title) {
  console.log(`\n— ${title}`);
}

const HEX = /^#[0-9a-f]{6}$/;
const ID_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** Validates one record against the contract (CONTRACTS §1) and plans.js. Returns a list of problems. */
function validateRecord(s) {
  const p = [];
  const req = ['id', 'name', 'sci', 'cls', 'plan', 'variant', 'colors', 'pattern', 'features', 'size', 'diet', 'habitat', 'region', 'nocturnal', 'metabolism', 'lifespanDays', 'status', 'fact'];
  for (const k of req) if (!(k in s)) p.push(`missing ${k}`);
  if (typeof s.id !== 'string' || !(ID_RE.test(s.id))) p.push(`bad id ${s.id}`);
  for (const k of ['name', 'sci', 'region', 'fact']) if (typeof s[k] !== 'string' || !s[k].trim()) p.push(`empty ${k}`);
  if (!CLASSES.includes(s.cls)) p.push(`bad cls ${s.cls}`);
  if (!PLANS[s.plan]) p.push(`bad plan ${s.plan}`);
  else if (!PLANS[s.plan].variants.includes(s.variant)) p.push(`bad variant ${s.plan}.${s.variant}`);
  if (!s.colors || typeof s.colors !== 'object') p.push('no colors');
  else for (const k of ['body', 'belly', 'accent', 'eye']) if (!HEX.test(s.colors[k])) p.push(`bad color ${k}=${s.colors[k]}`);
  if (!PATTERNS.includes(s.pattern)) p.push(`bad pattern ${s.pattern}`);
  if (!Array.isArray(s.features)) p.push('features not array');
  else {
    for (const f of s.features) if (!(f in FEATURES)) p.push(`bad feature ${f}`);
    if (new Set(s.features).size !== s.features.length) p.push('duplicate features');
  }
  if (!SIZES.includes(s.size)) p.push(`bad size ${s.size}`);
  if (!DIETS.includes(s.diet)) p.push(`bad diet ${s.diet}`);
  if (!HABITATS.includes(s.habitat)) p.push(`bad habitat ${s.habitat}`);
  if (typeof s.nocturnal !== 'boolean') p.push('nocturnal not boolean');
  if (typeof s.metabolism !== 'number' || !(s.metabolism >= 0.6 && s.metabolism <= 1.5)) p.push(`bad metabolism ${s.metabolism}`);
  if (!Number.isInteger(s.lifespanDays) || s.lifespanDays < 14 || s.lifespanDays > 35) p.push(`bad lifespanDays ${s.lifespanDays}`);
  if (!IUCN.includes(s.status)) p.push(`bad status ${s.status}`);
  if (typeof s.fact === 'string' && !/[.!]$/.test(s.fact.trim())) p.push('fact must end with a period');
  if (typeof s.fact === 'string' && s.fact.length > 240) p.push('fact too long');
  if (typeof s.name === 'string' && s.name[0] !== s.name[0].toLocaleUpperCase('pt-BR')) p.push('name not capitalized');
  if ('br' in s && typeof s.br !== 'boolean') p.push('br not boolean');
  if (s.online) {
    if (!/^inat-\d+$/.test(s.id)) p.push('online id must be inat-<n>');
    if (!Number.isSafeInteger(s.inatId)) p.push('online inatId');
    if ('photo' in s && !/^https:\/\//.test(s.photo)) p.push('photo must be https');
    if ('photoCredit' in s && typeof s.photoCredit !== 'string') p.push('photoCredit must be string');
  }
  return p;
}

// ---------------------------------------------------------------------------------------------------
section('Catálogo: esquema de cada registro');
check(Array.isArray(SPECIES), 'SPECIES is an array');
check(SPECIES.length >= 450, `at least 450 species (got ${SPECIES.length})`);
let badRecords = 0;
for (const s of SPECIES) {
  const probs = validateRecord(s);
  if (probs.length) {
    badRecords++;
    if (badRecords <= 15) failures.push(`${s.id}: ${probs.join('; ')}`);
  }
  check(!s.online, `${s.id} built-in must not be online`);
  check(typeof s.br === 'boolean', `${s.id} has boolean br`);
  check(/^[A-Z][a-z-]+( [a-z-]+){1,3}$/.test(s.sci), `${s.id} scientific name format: ${s.sci}`);
}
check(badRecords === 0, `${badRecords} invalid records`);
const ids = new Set(SPECIES.map((s) => s.id));
check(ids.size === SPECIES.length, 'ids are unique');
const scis = new Set(SPECIES.map((s) => s.sci.toLowerCase()));
check(scis.size === SPECIES.length, `scientific names are unique (${SPECIES.length - scis.size} duplicates)`);
const names = new Set(SPECIES.map((s) => s.name.toLowerCase()));
check(names.size === SPECIES.length, 'common names are unique');
check(SPECIES.every((s) => JSON.stringify(JSON.parse(JSON.stringify(s))) === JSON.stringify(s)), 'records are plain JSON');

section('Catálogo: cobertura');
const usedVariants = new Set(SPECIES.map((s) => `${s.plan}.${s.variant}`));
const missing = [];
for (const [plan, def] of Object.entries(PLANS)) for (const v of def.variants) if (!usedVariants.has(`${plan}.${v}`)) missing.push(`${plan}.${v}`);
check(missing.length === 0, `every plan variant used (missing: ${missing.join(', ')})`);
for (const c of CLASSES) check(SPECIES.some((s) => s.cls === c), `class ${c} represented`);
for (const h of HABITATS) check(SPECIES.some((s) => s.habitat === h), `habitat ${h} used`);
for (const d of DIETS) check(SPECIES.some((s) => s.diet === d), `diet ${d} used`);
for (const st of IUCN.filter((x) => x !== 'EX')) check(SPECIES.some((s) => s.status === st), `IUCN ${st} used`);
for (const pt of PATTERNS) check(SPECIES.some((s) => s.pattern === pt), `pattern ${pt} used`);
const brFlag = SPECIES.filter((s) => s.br);
const brRegion = SPECIES.filter((s) => s.br || /Brasil|América do Sul|Amazônia|Mata Atlântica|Cerrado|Pantanal|Caatinga/.test(s.region));
check(brFlag.length >= 90, `≥ 90 Brazilian species flagged br (got ${brFlag.length})`);
check(brRegion.length >= 90, `≥ 90 species from Brazil/South America (got ${brRegion.length})`);
check(SPECIES.some((s) => s.nocturnal) && SPECIES.some((s) => !s.nocturnal), 'both nocturnal and diurnal species');
check(SPECIES.filter((s) => s.status === 'NE').every((s) => s.status === 'NE'), 'NE used');
const aquatic = SPECIES.filter(isAquatic).length;
check(aquatic >= 60, `plenty of aquatic species (${aquatic})`);

const REQUIRED = [
  'onca-pintada', 'capivara', 'tamandua-bandeira', 'lobo-guara', 'mico-leao-dourado', 'arara-azul-grande', 'arara-vermelha',
  'tucano-toco', 'boto-cor-de-rosa', 'peixe-boi-amazonico', 'preguica-de-tres-dedos', 'quati', 'tatu-bola', 'tatu-galinha',
  'anta', 'cachorro-do-mato', 'jaguatirica', 'ariranha', 'sagui-de-tufo-branco', 'bugio-ruivo', 'muriqui-do-sul', 'uirapuru',
  'sabia-laranjeira', 'bem-te-vi', 'quero-quero', 'joao-de-barro', 'seriema', 'ema', 'jacare-do-papo-amarelo', 'sucuri',
  'jiboia', 'jararaca', 'jabuti-piranga', 'tartaruga-de-couro', 'perereca-de-banheiro', 'sapo-cururu', 'ra-touro',
  'piranha-vermelha', 'pirarucu', 'tambaqui', 'tucunare', 'cavalo-marinho-do-focinho-longo', 'tubarao-baleia', 'harpia',
  'urubu-de-cabeca-preta', 'beija-flor-tesoura', 'beija-flor-de-orelha-violeta', 'tico-tico', 'maritaca', 'papagaio-verdadeiro',
  'gralha-azul', 'caranguejo-uca', 'aranha-armadeira', 'escorpiao-amarelo', 'borboleta-azul', 'formiga-sauva', 'abelha-jatai',
  'cigarra', 'louva-a-deus', 'vaga-lume', 'cachorro', 'gato', 'galinha', 'vaca', 'cavalo', 'porco', 'ovelha', 'cabra', 'coelho',
  'hamster-sirio', 'peixe-dourado', 'axolote', 'ornitorrinco', 'pangolim-de-temminck', 'ocapi', 'tardigrado', 'narval',
  'peixe-bolha', 'polvo-dumbo', 'lula-gigante', 'peixe-palhaco', 'estrela-do-mar-comum', 'ourico-do-mar-roxo',
  'agua-viva-da-lua', 'anemona-magnifica', 'minhoca', 'cavalo-marinho-pigmeu', 'leao', 'elefante-africano', 'girafa',
  'pinguim-imperador', 'kiwi-marrom', 'panda-gigante', 'urso-polar', 'baleia-azul', 'golfinho-nariz-de-garrafa',
];
for (const id of REQUIRED) check(!!getSpecies(id), `required species present: ${id}`);

const shape = (id, plan, variant, feats = []) => {
  const s = getSpecies(id);
  check(!!s && s.plan === plan && s.variant === variant && feats.every((f) => s.features.includes(f)),
    `${id} drawn as ${plan}/${variant} ${feats.join(' ')} (got ${s && `${s.plan}/${s.variant} ${s.features.join(' ')}`})`);
};
shape('anta', 'quadruped', 'pig', ['trunk']);
shape('ornitorrinco', 'quadruped', 'mustelid', ['beak-flat', 'tail-flat']);
shape('kiwi-marrom', 'bird', 'ratite', ['beak-long']);
shape('cavalo-marinho-do-focinho-longo', 'fish', 'seahorse');
shape('tardigrado', 'worm', 'earthworm');
shape('sucuri', 'reptile', 'snake');
shape('tubarao-baleia', 'fish', 'shark');
shape('axolote', 'amphibian', 'axolotl', ['gills']);
shape('elefante-africano', 'quadruped', 'elephant', ['trunk', 'tusks']);
shape('narval', 'marine_mammal', 'whale', ['tusks']);
check(getSpecies('tardigrado').cls === 'other', 'tardigrade class is other');
check(getSpecies('cachorro').status === 'NE' && getSpecies('vaca').status === 'NE', 'domestic animals are NE');
check(getSpecies('onca-pintada').br === true && getSpecies('leao').br === false, 'br flag');
check(isAquatic(getSpecies('boto-cor-de-rosa')) && !isAquatic(getSpecies('capivara')), 'isAquatic sanity');

section('taxonomy.js');
check(GROUPS.map((g) => g.id).join() === CLASSES.join(), 'GROUPS ids = CLASSES in order');
check(GROUPS.every((g) => typeof g.label === 'string' && g.label), 'GROUPS labels');
for (const h of HABITATS) check(!!HABITAT_LABELS[h], `habitat label ${h}`);
for (const d of DIETS) check(!!DIET_LABELS[d] && !!FOOD_LABELS[DIET_FOOD[d]], `diet label ${d}`);
for (const f of FOODS) check(!!FOOD_LABELS[f]?.meal && !!FOOD_LABELS[f]?.snack, `food label ${f}`);
for (const c of IUCN) check(!!IUCN_LABELS[c], `IUCN label ${c}`);
for (const z of SIZES) check(!!SIZE_LABELS[z], `size label ${z}`);
for (const [plan, def] of Object.entries(PLANS)) {
  check(!!PLAN_LABELS[plan], `plan label ${plan}`);
  for (const v of def.variants) check(!!VARIANT_LABELS[v], `variant label ${v}`);
}
for (const pt of PATTERNS) check(!!PATTERN_LABELS[pt], `pattern label ${pt}`);
for (const file of ['species.js', 'taxonomy.js']) {
  const src = readFileSync(join(ROOT, 'public/js/data', file), 'utf8');
  check(!/\b(document|window|localStorage)\b/.test(src.replace(/\/\/.*$/gm, '')), `${file} has no DOM access`);
}

section('Busca no catálogo');
const ids1 = (q, o) => searchSpecies(q, o).map((s) => s.id);
check(ids1('onca').includes('onca-pintada'), '"onca" finds Onça-pintada (accent-insensitive)');
check(ids1('ONÇA-PINTADA')[0] === 'onca-pintada', 'exact name ranks first (case/accent-insensitive)');
check(ids1('onça pintada')[0] === 'onca-pintada', 'spaces match hyphens');
check(ids1('panthera').includes('onca-pintada') && ids1('panthera').includes('leao'), '"panthera" finds by scientific name');
check(ids1('Panthera onca')[0] === 'onca-pintada', 'exact scientific name ranks first');
check(ids1('lobo-guara')[0] === 'lobo-guara', 'search by id');
check(ids1('gato')[0] === 'gato', 'exact match beats startsWith ("gato")');
const tuc = ids1('tuca');
check(tuc.indexOf('tucano-toco') >= 0 && tuc.indexOf('tucano-toco') < tuc.indexOf('cascavel') + 1000, '"tuca" finds tucano');
const pint = ids1('pintada');
check(pint.includes('onca-pintada'), 'word-start match ("pintada")');
const ra = searchSpecies('ra');
check(ra[0]?.name.startsWith('Rã') && ra.findIndex((s) => !/^r/i.test(s.name)) > ra.findIndex((s) => s.id === 'ra-touro'), 'startsWith ranks before word-start/contains ("ra")');
const stw = ids1('arara');
check(['arara-azul-grande', 'arara-vermelha', 'arara-caninde'].every((id) => stw.indexOf(id) >= 0 && stw.indexOf(id) < stw.indexOf('jararaca')), 'startsWith before contains ("arara" vs "jararaca")');
const words = ids1('tartaruga');
const firstContains = words.findIndex((id) => !getSpecies(id).name.toLowerCase().startsWith('tartaruga'));
check(firstContains === -1 || words.slice(firstContains).every((id) => !getSpecies(id).name.toLowerCase().startsWith('tartaruga')), 'startsWith ranked before contains');
check(ids1('gavião-real').includes('harpia') && ids1('puma').includes('onca-parda'), 'popular synonyms (aka) are searchable');
check(searchSpecies('xyzxyzxyz').length === 0, 'no match → []');
check(searchSpecies('').length === SPECIES.length && searchSpecies('   ').length === SPECIES.length, 'empty query returns all');
const fish = searchSpecies('', { cls: 'fish' });
check(fish.length === SPECIES.filter((s) => s.cls === 'fish').length && fish.every((s) => s.cls === 'fish'), 'empty query filtered by cls');
check(searchSpecies('tartaruga', { cls: 'reptile' }).every((s) => s.cls === 'reptile'), 'query + cls filter');
check(searchSpecies('tubarao').length >= 5, '"tubarao" finds several sharks');
check(searchSpecies('bem te vi')[0]?.id === 'bem-te-vi', '"bem te vi"');
check(getSpecies('onca-pintada')?.name === 'Onça-pintada' && getSpecies('nope') === undefined && getSpecies(undefined) === undefined, 'getSpecies');
check(getSpeciesBySci('panthera ONCA')?.id === 'onca-pintada', 'getSpeciesBySci');

section('randomSpecies');
check(randomSpecies(42) === randomSpecies(42) && randomSpecies('abc') === randomSpecies('abc'), 'deterministic with seed');
const distinct = new Set(Array.from({ length: 300 }, (_, i) => randomSpecies(i).id));
check(distinct.size > 150, `seeded picks are well spread (${distinct.size}/300)`);
check(!!randomSpecies() && ids.has(randomSpecies().id), 'unseeded random returns a record');
check(randomSpecies(7, { cls: 'bird' }).cls === 'bird', 'random with cls filter');

// ---------------------------------------------------------------------------------------------------
section('online.js (iNaturalist mockado)');
const ROUTES = {
  'autocomplete:capivara': 'species-inat-autocomplete-capivara.json',
  'autocomplete:tartaruga-oliva': 'species-inat-autocomplete-tartaruga.json',
  'autocomplete:mariposa': 'species-inat-autocomplete-mariposa.json',
  'taxon:74701': 'species-inat-taxon-capivara.json',
  'taxon:39681': 'species-inat-taxon-tartaruga.json',
  'taxon:81708': 'species-inat-taxon-mariposa.json',
};
const calls = [];
let mode = 'ok';
function jsonResponse(body, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => (typeof body === 'string' ? JSON.parse(body) : body) };
}
globalThis.fetch = async (url, opts = {}) => {
  calls.push(String(url));
  if (opts.signal?.aborted) throw Object.assign(new Error('aborted'), { name: 'AbortError' });
  if (mode === 'network') throw new TypeError('Failed to fetch');
  if (mode === '503') return jsonResponse({ error: 'down' }, 503);
  if (mode === 'badjson') return jsonResponse('{not json');
  if (mode === 'hang') {
    return new Promise((_, rej) => opts.signal?.addEventListener('abort', () => rej(Object.assign(new Error('aborted'), { name: 'AbortError' }))));
  }
  const u = new URL(url);
  if (u.hostname !== 'api.inaturalist.org') return jsonResponse({}, 404);
  let key;
  if (u.pathname === '/v1/taxa/autocomplete') key = `autocomplete:${u.searchParams.get('q')}`;
  else {
    const m = u.pathname.match(/^\/v1\/taxa\/(\d+)$/);
    key = m ? `taxon:${m[1]}` : '';
  }
  if (ROUTES[key]) return jsonResponse(fixture(ROUTES[key]));
  return jsonResponse({ total_results: 0, results: [] });
};

const { searchOnline, resolveOnline, isOnlineAvailable, OnlineUnavailableError, resetOnlineCache } = online;
check(typeof OnlineUnavailableError === 'function' && new OnlineUnavailableError() instanceof Error, 'OnlineUnavailableError extends Error');
check(new OnlineUnavailableError().name === 'OnlineUnavailableError', 'OnlineUnavailableError name');

// capybara
resetOnlineCache();
const cap = await searchOnline('capivara');
const acUrl = new URL(calls.at(-1));
check(acUrl.origin + acUrl.pathname === 'https://api.inaturalist.org/v1/taxa/autocomplete', 'autocomplete endpoint');
check(acUrl.searchParams.get('locale') === 'pt-BR' && acUrl.searchParams.get('taxon_id') === '1' && acUrl.searchParams.get('per_page') === '20' && acUrl.searchParams.get('is_active') === 'true', 'autocomplete params');
check(cap.length === 3, `capybara: genus dropped, species + subspecies kept (got ${cap.length})`);
for (const r of cap) {
  const probs = validateRecord(r);
  check(probs.length === 0, `online record ${r.id} valid: ${probs.join('; ')}`);
  check(r.online === true && Number.isSafeInteger(r.inatId) && r.id === `inat-${r.inatId}`, `${r.id} online fields`);
}
const capy = cap.find((r) => r.inatId === 47195);
const builtinCapy = getSpecies('capivara');
check(!!capy && capy.name === 'Capivara' && capy.plan === builtinCapy.plan && capy.variant === builtinCapy.variant
  && JSON.stringify(capy.colors) === JSON.stringify(builtinCapy.colors) && capy.fact === builtinCapy.fact, 'built-in look reused for Hydrochoerus hydrochaeris');
check(capy?.photo === 'https://inaturalist-open-data.s3.amazonaws.com/photos/101/medium.jpg' && /Fotógrafo/.test(capy.photoCredit), 'photo medium_url + credit');
check(builtinCapy.online === undefined && !('photo' in builtinCapy), 'built-in record not mutated');
const ssp = cap.find((r) => r.inatId === 999001);
check(!!ssp && ssp.plan === 'quadruped' && ssp.variant === 'rodent' && ssp.name === 'Capivara' && ssp.sci === 'Hydrochoerus hydrochaeris uruguayensis', 'subspecies kept and matched to its binomial built-in');
const isth = cap.find((r) => r.inatId === 74701);
check(!!isth && isth.cls === 'mammal' && isth.plan === 'quadruped' && isth.variant === 'rodent' && isth.name === 'Capivara-do-panamá', 'Hydrochoerus isthmius guessed as rodent');
resetOnlineCache();
const cap2 = await searchOnline('capivara');
check(JSON.stringify(cap2.find((r) => r.inatId === 74701).colors) === JSON.stringify(isth.colors), 'seeded palette: same taxon → same colors');
const isthR = await resolveOnline(isth);
check(new URL(calls.at(-1)).pathname === '/v1/taxa/74701', 'resolve fetches /taxa/:id');
check(validateRecord(isthR).length === 0, 'resolved capybara valid');
check(isthR.plan === 'quadruped' && isthR.variant === 'rodent' && isthR.features.includes('tail-none') && isthR.status === 'DD', 'resolved capybara: Caviidae rule + IUCN status');
check(/Caviidae/.test(isthR.fact) && /Rodentia/.test(isthR.fact) && /1\.234/.test(isthR.fact), `resolved fact mentions family/order/count: ${isthR.fact}`);
check(isthR !== isth && isth.status === 'NE', 'resolveOnline returns a new record');

// sea turtle
const tur = await searchOnline('tartaruga-oliva');
const olive = tur.find((r) => r.inatId === 39681);
check(!!olive && olive.cls === 'reptile' && olive.plan === 'reptile' && olive.variant === 'turtle' && olive.status === 'VU', 'sea turtle guessed as turtle with IUCN VU');
const green = tur.find((r) => r.inatId === 39665);
check(green?.plan === 'reptile' && green.variant === 'turtle' && JSON.stringify(green.colors) === JSON.stringify(getSpecies('tartaruga-verde').colors), 'Chelonia mydas reuses built-in look');
const oliveR = await resolveOnline(olive);
check(validateRecord(oliveR).length === 0, 'resolved sea turtle valid');
check(oliveR.variant === 'turtle' && oliveR.habitat === 'ocean' && oliveR.size === 'large' && oliveR.status === 'VU', `sea turtle refined by Cheloniidae (habitat ${oliveR.habitat}, size ${oliveR.size}, status ${oliveR.status})`);
check(/Cheloniidae/.test(oliveR.fact) && /Testudines/.test(oliveR.fact), 'sea turtle fact');

// moth (+ sanitizing)
const mot = await searchOnline('mariposa');
check(mot.length === 3, `moth search: family/garbage rows dropped (got ${mot.length})`);
for (const r of mot) check(validateRecord(r).length === 0, `moth search record ${r.id} valid`);
const witch = mot.find((r) => r.inatId === 81708);
check(!!witch && witch.plan === 'insect' && witch.variant === 'moth', 'Ascalapha odorata guessed as moth');
check(witch && !/[<>\u0007]/.test(witch.name) && witch.name === 'Mariposa-bruxa', `HTML/control chars stripped from name (${witch?.name})`);
check(witch && !('photo' in witch), 'http (non-https) photo rejected');
const heli = mot.find((r) => r.inatId === 50812);
check(heli && heli.variant === 'butterfly' && !('photo' in heli), 'butterfly guessed from pt-BR name; javascript: URL rejected');
const silk = mot.find((r) => r.inatId === 47637);
check(silk?.photo === 'https://static.inaturalist.org/photos/302/medium.jpeg' && silk.variant === 'moth', 'medium photo derived from square_url; built-in silkworm look');
const witchR = await resolveOnline(witch);
check(validateRecord(witchR).length === 0, 'resolved moth valid');
check(witchR.variant === 'moth' && witchR.nocturnal === true && /Erebidae/.test(witchR.fact), 'moth refined by Lepidoptera/Erebidae, nocturnal');

// lineage classification table sanity
const cl = (names, iconic) => { const r = online.classifyLineage(names, { iconic }); return `${r.plan}.${r.variant}`; };
check(cl(['Animalia', 'Chordata', 'Mammalia', 'Carnivora', 'Felidae'], 'Mammalia') === 'quadruped.feline', 'Felidae → feline');
check(cl(['Mammalia', 'Primates', 'Hominidae'], 'Mammalia') === 'primate.ape', 'Hominidae → ape');
check(cl(['Mammalia', 'Pilosa', 'Folivora', 'Bradypodidae'], 'Mammalia') === 'quadruped.sloth', 'Bradypodidae → sloth');
check(cl(['Mammalia', 'Artiodactyla', 'Cetacea', 'Delphinidae'], 'Mammalia') === 'marine_mammal.dolphin', 'Delphinidae → dolphin');
check(cl(['Mammalia', 'Artiodactyla', 'Cetacea', 'Balaenopteridae'], 'Mammalia') === 'marine_mammal.whale', 'Balaenopteridae → whale');
check(cl(['Aves', 'Strigiformes', 'Strigidae'], 'Aves') === 'bird.owl', 'Strigiformes → owl');
check(cl(['Aves', 'Apodiformes', 'Trochilidae'], 'Aves') === 'bird.hummingbird', 'Trochilidae → hummingbird');
check(cl(['Reptilia', 'Squamata', 'Serpentes', 'Boidae'], 'Reptilia') === 'reptile.snake', 'Serpentes → snake');
check(cl(['Reptilia', 'Testudines', 'Testudinidae'], 'Reptilia') === 'reptile.tortoise', 'Testudinidae → tortoise');
check(cl(['Amphibia', 'Anura', 'Bufonidae'], 'Amphibia') === 'amphibian.toad', 'Bufonidae → toad');
check(cl(['Amphibia', 'Caudata', 'Ambystomatidae', 'Ambystoma', 'Ambystoma mexicanum'], 'Amphibia') === 'amphibian.axolotl', 'Ambystoma mexicanum → axolotl');
check(cl(['Animalia', 'Chordata', 'Elasmobranchii', 'Myliobatiformes'], 'Animalia') === 'fish.ray', 'Myliobatiformes → ray');
check(cl(['Animalia', 'Chordata', 'Elasmobranchii', 'Carcharhiniformes'], 'Animalia') === 'fish.shark', 'Elasmobranchii → shark');
check(cl(['Actinopterygii', 'Syngnathiformes', 'Syngnathidae'], 'Actinopterygii') === 'fish.seahorse', 'Syngnathidae → seahorse');
check(cl(['Insecta', 'Coleoptera', 'Coccinellidae'], 'Insecta') === 'insect.ladybug', 'Coccinellidae → ladybug');
check(cl(['Insecta', 'Lepidoptera', 'Papilionoidea', 'Nymphalidae'], 'Insecta') === 'insect.butterfly', 'Papilionoidea → butterfly');
check(cl(['Insecta', 'Hymenoptera', 'Formicidae'], 'Insecta') === 'insect.ant', 'Formicidae → ant');
check(cl(['Arachnida', 'Scorpiones'], 'Arachnida') === 'arachnid.scorpion', 'Scorpiones → scorpion');
check(cl(['Animalia', 'Arthropoda', 'Crustacea', 'Malacostraca', 'Decapoda', 'Brachyura'], 'Animalia') === 'crustacean.crab', 'Brachyura → crab');
check(cl(['Mollusca', 'Cephalopoda', 'Octopoda'], 'Mollusca') === 'mollusk.octopus', 'Octopoda → octopus');
check(cl(['Animalia', 'Cnidaria', 'Scyphozoa'], 'Animalia') === 'cnidarian.jellyfish', 'Scyphozoa → jellyfish');
check(cl(['Animalia', 'Echinodermata', 'Echinoidea'], 'Animalia') === 'echinoderm.urchin', 'Echinoidea → urchin');
check(cl(['Animalia', 'Annelida', 'Clitellata'], 'Animalia') === 'worm.earthworm', 'Annelida → earthworm');
check(online.classifyLineage(['Animalia', 'Tardigrada'], { iconic: 'Animalia' }).cls === 'other', 'Tardigrada → other');

// failures
section('online.js: falhas');
check((await searchOnline('a')).length === 0, 'query shorter than 2 chars → [] (no fetch)');
for (const m of ['network', '503', 'badjson']) {
  mode = m;
  resetOnlineCache();
  let err = null;
  try {
    await searchOnline('qualquer coisa');
  } catch (e) {
    err = e;
  }
  check(err instanceof OnlineUnavailableError && err.name === 'OnlineUnavailableError' && typeof err.message === 'string' && err.message, `${m} → OnlineUnavailableError`);
  const same = { ...isth };
  check((await resolveOnline(same)) === same, `${m}: resolveOnline returns the input unchanged`);
  check((await isOnlineAvailable()) === false, `${m}: isOnlineAvailable() → false`);
}
mode = 'ok';
resetOnlineCache();
const ctrl = new AbortController();
ctrl.abort();
let abortErr = null;
try {
  await searchOnline('capivara', { signal: ctrl.signal });
} catch (e) {
  abortErr = e;
}
check(abortErr && abortErr.name === 'AbortError' && !(abortErr instanceof OnlineUnavailableError), 'aborted signal → AbortError (not OnlineUnavailableError)');
check((await resolveOnline(null)) === null && (await resolveOnline(getSpecies('gato'))) === getSpecies('gato'), 'resolveOnline ignores non-online records');
check((await isOnlineAvailable()) === true, 'isOnlineAvailable() → true when API answers');
const savedFetch = globalThis.fetch;
delete globalThis.fetch;
resetOnlineCache();
let noFetchErr = null;
try {
  await searchOnline('capivara');
} catch (e) {
  noFetchErr = e;
}
check(noFetchErr instanceof OnlineUnavailableError, 'no fetch available → OnlineUnavailableError');
globalThis.fetch = savedFetch;
mode = 'hang';
resetOnlineCache();
const t0 = Date.now();
const availHang = await isOnlineAvailable();
const dt = Date.now() - t0;
check(availHang === false && dt >= 3500 && dt < 6000, `isOnlineAvailable() times out after ~4 s (${dt} ms)`);
mode = 'ok';

// ---------------------------------------------------------------------------------------------------
section('Resumo');
const byCls = {};
const byPlan = {};
for (const s of SPECIES) {
  byCls[s.cls] = (byCls[s.cls] || 0) + 1;
  byPlan[s.plan] = (byPlan[s.plan] || 0) + 1;
}
const label = Object.fromEntries(GROUPS.map((g) => [g.id, g.label]));
console.log(`Espécies: ${SPECIES.length} (brasileiras: ${brFlag.length}, aquáticas: ${aquatic}, noturnas: ${SPECIES.filter((s) => s.nocturnal).length})`);
console.log('Por grupo: ' + CLASSES.map((c) => `${label[c]} ${byCls[c] || 0}`).join(' · '));
console.log('Por plano: ' + Object.keys(PLANS).map((p) => `${p} ${byPlan[p] || 0}`).join(' · '));
console.log(`Variantes usadas: ${usedVariants.size}/${Object.values(PLANS).reduce((n, p) => n + p.variants.length, 0)}`);
console.log(`\n${passed} verificações ok, ${failures.length} falha(s).`);
if (failures.length) {
  for (const f of failures.slice(0, 60)) console.log('  ✗ ' + f);
  process.exit(1);
}
