// BichoVerso — online species search over the public iNaturalist API (v1, CORS-enabled).
// OWNED BY: A2 (species). Pure ES module; the only browser API used is fetch (+ AbortController).
//
// searchOnline(query)  -> quick records built from /taxa/autocomplete (best guess from iconic taxon + name).
// resolveOnline(record) -> refines the record from the taxon's ancestors (/taxa/:id): plan/variant/features/
//                          diet/habitat/size/colors/status/fact. Never throws.
// Any species whose scientific name matches a built-in record reuses the built-in look and data.

import { PLANS, FEATURES, PATTERNS, SIZES, CLASSES, DIETS, HABITATS, IUCN } from './plans.js';
import { getSpeciesBySci } from './species.js';

const API = 'https://api.inaturalist.org/v1';
const SEARCH_TIMEOUT_MS = 10000;
const RESOLVE_TIMEOUT_MS = 8000;
const PING_TIMEOUT_MS = 4000;

export class OnlineUnavailableError extends Error {
  constructor(message = 'A busca online não está disponível agora.', options) {
    super(message, options);
    this.name = 'OnlineUnavailableError';
  }
}

// ---------------------------------------------------------------------------------------------------
// Sanitizing helpers (everything coming from the API is untrusted)

/** String only, tags/control chars removed, whitespace collapsed, trimmed, length-limited. */
function clean(v, max = 120) {
  if (typeof v !== 'string') return '';
  return v
    .replace(/<[^>]*>/g, '')
    .replace(/[<>\u0000-\u001f\u007f\u200b-\u200f\u2028\u2029\u202a-\u202e]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)
    .trim();
}

/** Only absolute https URLs survive. */
function httpsUrl(v) {
  const s = clean(v, 500);
  if (!s) return '';
  try {
    const u = new URL(s);
    return u.protocol === 'https:' ? u.href : '';
  } catch {
    return '';
  }
}

function posInt(v) {
  const n = typeof v === 'string' && /^\d+$/.test(v) ? Number(v) : v;
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

function capitalize(s) {
  return s ? s.charAt(0).toLocaleUpperCase('pt-BR') + s.slice(1) : s;
}

function fmtInt(n) {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function hash32(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  return (h ^ (h >>> 16)) >>> 0;
}

function norm(s) {
  return String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

// ---------------------------------------------------------------------------------------------------
// Networking

function abortError(signal) {
  const r = signal && signal.reason;
  if (r instanceof Error && r.name === 'AbortError') return r;
  const e = new Error('Busca cancelada.');
  e.name = 'AbortError';
  return e;
}

/** Fetch JSON with timeout; user abort rethrows AbortError, everything else becomes OnlineUnavailableError. */
async function getJSON(url, { signal, timeout = SEARCH_TIMEOUT_MS } = {}) {
  if (typeof fetch !== 'function') throw new OnlineUnavailableError('Este aparelho não consegue acessar a internet.');
  if (signal && signal.aborted) throw abortError(signal);
  const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
  let timedOut = false;
  const onAbort = () => ctrl && ctrl.abort();
  if (signal && ctrl) signal.addEventListener('abort', onAbort, { once: true });
  const timer = setTimeout(() => {
    timedOut = true;
    if (ctrl) ctrl.abort();
  }, timeout);
  try {
    const res = await fetch(url, ctrl ? { signal: ctrl.signal } : undefined);
    if (!res || !res.ok) {
      const status = res && res.status;
      throw new OnlineUnavailableError(
        status === 429 ? 'Muitas buscas seguidas. Espere um pouquinho e tente de novo.' : `A enciclopédia online respondeu com erro${status ? ` (${status})` : ''}.`,
      );
    }
    let data;
    try {
      data = await res.json();
    } catch (err) {
      throw new OnlineUnavailableError('A enciclopédia online enviou uma resposta inválida.', { cause: err });
    }
    if (!data || typeof data !== 'object') throw new OnlineUnavailableError('A enciclopédia online enviou uma resposta inválida.');
    return data;
  } catch (err) {
    if (signal && signal.aborted) throw abortError(signal);
    if (err instanceof OnlineUnavailableError) throw err;
    throw new OnlineUnavailableError(
      timedOut ? 'A enciclopédia online demorou demais para responder.' : 'Não foi possível acessar a enciclopédia online (sem internet ou bloqueada).',
      { cause: err },
    );
  } finally {
    clearTimeout(timer);
    if (signal && ctrl) signal.removeEventListener('abort', onAbort);
  }
}

// ---------------------------------------------------------------------------------------------------
// Classification tables

const PLAN_CODES = {
  Q: 'quadruped', P: 'primate', H: 'hopper', B: 'bat', A: 'bird', M: 'marine_mammal', F: 'fish', R: 'reptile',
  N: 'amphibian', I: 'insect', S: 'arachnid', C: 'crustacean', L: 'mollusk', J: 'cnidarian', E: 'echinoderm', W: 'worm',
};
const PLAN_CLASS = {
  quadruped: 'mammal', primate: 'mammal', hopper: 'mammal', bat: 'mammal', marine_mammal: 'mammal', bird: 'bird',
  fish: 'fish', reptile: 'reptile', amphibian: 'amphibian', insect: 'insect', arachnid: 'arachnid',
  crustacean: 'crustacean', mollusk: 'mollusk', cnidarian: 'cnidarian', echinoderm: 'echinoderm', worm: 'annelid',
};
const SIZE_CODES = { t: 'tiny', s: 'small', m: 'medium', l: 'large', h: 'huge' };
const DIET_CODES = {
  carn: 'carnivore', herb: 'herbivore', omni: 'omnivore', inse: 'insectivore', pisc: 'piscivore',
  nect: 'nectarivore', frug: 'frugivore', gran: 'granivore', filt: 'filter',
};

// Per-variant defaults: size diet habitat | features | nocturnal(n)
const VARIANT_DEFAULTS = parseTable(`
feline: m carn forest | whiskers ears-pointy tail-long
canine: m carn forest | ears-pointy tail-bushy
bovine: l herb grassland | horns tail-tuft
equine: l herb grassland | mane tail-long
deer: l herb forest | antlers tail-short
pig: m omni forest | ears-pointy tail-short
rodent: s herb forest | ears-round whiskers tail-long
rabbit: s herb grassland | ears-long tail-short
bear: l omni forest | ears-round claws tail-short
elephant: h herb savanna | trunk tusks ears-round
giraffe: h herb savanna | long-neck long-legs horns
rhino: h herb savanna | horn-nose ears-pointy tail-short
hippo: h herb river | ears-round tail-short
anteater: m inse savanna | claws tail-bushy
sloth: m herb rainforest | claws tail-short
armadillo: s inse grassland | shell claws tail-long
hedgehog: t inse forest | quills ears-round | n
mustelid: s carn forest | whiskers tail-long
raccoon: m omni forest | mask tail-long ears-round | n
camel: l herb desert | hump long-neck long-legs
marsupial: s omni forest | pouch tail-long ears-round | n
monkey: s frug rainforest | tail-long
ape: l frug rainforest | tail-none
lemur: s frug forest | big-eyes tail-long
kangaroo: l herb grassland | ears-long tail-long pouch
bat: t inse forest | ears-pointy | n
songbird: t inse forest | beak-short
raptor: m carn forest | beak-hooked claws
owl: s carn forest | big-eyes | n
parrot: s frug rainforest | beak-hooked tail-long
waterfowl: m omni wetland | beak-flat webbed-feet
wader: m pisc wetland | long-legs beak-long
penguin: m pisc ocean | beak-short
ratite: l omni grassland | long-neck long-legs
gamebird: m gran forest | crest
hummingbird: t nect rainforest | beak-long
toucan: m frug rainforest | beak-big
seabird: m pisc ocean | webbed-feet
whale: h filt ocean |
dolphin: l pisc ocean | dorsal-fin
seal: l pisc ocean | whiskers
walrus: h carn arctic | tusks whiskers
manatee: h herb river | whiskers tail-flat
generic: s omni ocean |
streamlined: m pisc ocean | dorsal-fin
shark: l carn ocean | dorsal-fin
eel: m carn ocean | tail-long
ray: l carn ocean | tail-long
puffer: s omni reef |
seahorse: t carn reef | tail-prehensile
angler: s carn deepsea | glow fangs
lizard: s inse forest | tail-long
chameleon: s inse forest | tail-prehensile
snake: m carn forest | tail-long
turtle: m omni river | shell webbed-feet
tortoise: m herb grassland | shell
crocodile: l carn river | spikes tail-long
frog: t inse rainforest |
toad: s inse forest | tail-none | n
salamander: s inse forest | tail-long | n
axolotl: s carn river | gills tail-long
beetle: t herb forest | antennae
ladybug: t inse grassland | antennae
butterfly: t nect forest | antennae
moth: t nect forest | antennae fluffy | n
bee: t nect grassland | antennae
ant: t omni forest | antennae
dragonfly: t inse wetland |
mantis: s inse grassland | antennae
grasshopper: t herb grassland | antennae long-legs
spider: t inse forest | fangs
scorpion: s inse desert | pincers stinger tail-long | n
crab: s omni ocean | pincers
lobster: m omni ocean | pincers antennae
shrimp: t omni ocean | antennae
snail: t herb forest | shell antennae
octopus: m carn reef | tentacles-long
squid: m carn ocean | tentacles-long
bivalve: s filt ocean | shell
jellyfish: s carn ocean | tentacles-long
anemone: s carn reef | tentacles-long
starfish: s carn reef |
urchin: s herb reef | quills
earthworm: s herb forest |
`);

function parseTable(text) {
  const out = {};
  for (const line of text.split('\n')) {
    const m = line.match(/^\s*([a-z_-]+):\s*(\S+)\s+(\S+)\s+(\S+)\s*\|([^|]*)(?:\|\s*(n))?/);
    if (!m) continue;
    out[m[1]] = {
      size: SIZE_CODES[m[2]] || m[2],
      diet: DIET_CODES[m[3]] || m[3],
      habitat: m[4],
      features: m[5].trim() ? m[5].trim().split(/\s+/) : [],
      nocturnal: m[6] === 'n',
    };
  }
  return out;
}

/**
 * Taxon-name rules, applied from the most general ancestor to the taxon itself (later = more specific wins).
 * Line: `Name[,Name…] > tokens`. Tokens: P.variant (plan), s:<size> d:<diet> h:<habitat> f:<a,b> (features, replace)
 * +f:<a,b> (features, add) n:0|1 (nocturnal) c:<cls> (class override) fw (freshwater fish → river).
 */
const RULES = parseRules(`
Animalia > W.earthworm c:other
Mammalia > Q.rodent
Rodentia > Q.rodent
Sciuridae > Q.rodent d:gran f:ears-tufted,tail-bushy n:0
Castoridae > Q.rodent h:river f:tail-flat,webbed-feet,ears-round
Erethizontidae,Hystricidae > Q.rodent f:quills,tail-short n:1
Caviidae,Hydrochoeridae > Q.rodent f:ears-round,tail-none d:herb
Chinchillidae > Q.rodent f:fluffy,ears-round,tail-bushy h:mountain
Dasyproctidae,Cuniculidae > Q.rodent f:ears-round,tail-none
Muridae,Cricetidae,Heteromyidae > Q.rodent s:t d:gran n:1
Dipodidae > H.kangaroo s:t f:ears-long,tail-long,tail-tuft n:1
Lagomorpha,Leporidae > Q.rabbit
Ochotonidae > Q.rabbit s:t f:ears-round,tail-none h:mountain
Carnivora > Q.canine
Felidae > Q.feline
Panthera,Acinonyx,Puma > Q.feline s:l
Canidae > Q.canine
Hyaenidae > Q.canine f:ears-round,mane,tail-bushy n:1
Ursidae > Q.bear s:l
Ailuridae > Q.raccoon f:ears-pointy,tail-bushy,mask d:herb h:mountain
Procyonidae > Q.raccoon
Mustelidae,Mephitidae,Herpestidae,Viverridae,Eupleridae > Q.mustelid
Lutrinae > Q.mustelid d:pisc h:river f:whiskers,webbed-feet,tail-long
Pinnipedia,Phocidae > M.seal
Otariidae > M.seal f:whiskers,ears-round
Odobenidae > M.walrus
Proboscidea,Elephantidae > Q.elephant
Sirenia,Trichechidae,Dugongidae > M.manatee
Perissodactyla,Equidae > Q.equine
Tapiridae > Q.pig s:l h:rainforest f:trunk,ears-round,tail-short
Rhinocerotidae > Q.rhino
Artiodactyla > Q.deer
Bovidae > Q.bovine
Cervidae,Moschidae,Tragulidae,Antilocapridae > Q.deer
Giraffidae > Q.giraffe
Suidae,Tayassuidae > Q.pig f:tusks,ears-pointy,tail-short
Hippopotamidae > Q.hippo
Camelidae > Q.camel
Cetacea,Mysticeti,Balaenopteridae,Balaenidae,Eschrichtiidae > M.whale
Odontoceti,Delphinidae,Phocoenidae,Iniidae,Pontoporiidae,Platanistidae,Lipotidae > M.dolphin
Physeteridae,Kogiidae,Ziphiidae > M.whale d:carn h:deepsea
Monodontidae > M.whale d:pisc h:arctic
Primates > P.monkey
Hominidae,Hylobatidae > P.ape
Strepsirrhini,Lemuriformes,Lemuridae,Indriidae,Daubentoniidae,Cheirogaleidae,Lepilemuridae > P.lemur h:forest
Lorisidae,Galagidae,Tarsiidae,Lorisiformes > P.lemur n:1 f:big-eyes
Aotidae > P.monkey n:1 f:big-eyes,tail-long
Chiroptera > B.bat
Pteropodidae > B.bat s:m d:frug f:ears-pointy,claws
Phyllostomidae > B.bat d:frug
Pilosa,Vermilingua,Myrmecophagidae,Cyclopedidae > Q.anteater
Folivora,Bradypodidae,Choloepodidae,Megalonychidae > Q.sloth
Cingulata,Dasypodidae,Chlamyphoridae > Q.armadillo
Pholidota,Manidae > Q.armadillo f:claws,tail-long p:scales
Eulipotyphla,Soricidae,Talpidae > Q.rodent s:t d:inse
Erinaceidae > Q.hedgehog
Tubulidentata,Orycteropodidae > Q.anteater s:l f:ears-long,claws,tail-long n:1
Hyracoidea,Macroscelidea,Scandentia > Q.rodent
Didelphimorphia,Didelphidae,Paucituberculata,Microbiotheria,Peramelemorphia,Dasyuromorphia,Diprotodontia > Q.marsupial
Dasyuridae,Thylacinidae > Q.marsupial d:carn
Macropodidae,Potoroidae,Macropodiformes > H.kangaroo
Phascolarctidae,Vombatidae > Q.bear s:m d:herb f:ears-round,tail-none,pouch
Monotremata,Tachyglossidae > Q.hedgehog f:quills,beak-long
Ornithorhynchidae > Q.mustelid d:carn h:river f:beak-flat,tail-flat,webbed-feet n:1
Aves > A.songbird
Passeriformes > A.songbird
Corvidae > A.songbird s:m d:omni
Columbiformes > A.songbird s:s d:gran
Accipitriformes,Falconiformes,Cathartiformes,Accipitridae,Falconidae,Cathartidae,Pandionidae > A.raptor
Sagittariidae > A.raptor f:crest,long-legs,beak-hooked h:savanna
Strigiformes > A.owl
Psittaciformes > A.parrot
Cacatuidae > A.parrot f:crest,beak-hooked
Anseriformes > A.waterfowl
Anatidae > A.waterfowl
Podicipediformes,Gaviiformes > A.waterfowl d:pisc
Ciconiiformes,Pelecaniformes,Phoenicopteriformes,Gruiformes,Ardeidae,Threskiornithidae,Ciconiidae,Gruidae,Rallidae,Cariamiformes,Eurypygiformes > A.wader
Phoenicopteridae > A.wader d:filt f:long-neck,long-legs,beak-hooked
Pelecanidae > A.seabird f:beak-big,webbed-feet
Sphenisciformes,Spheniscidae > A.penguin
Struthioniformes,Rheiformes,Casuariiformes,Apterygiformes,Palaeognathae > A.ratite
Apterygidae > A.ratite s:s d:inse f:beak-long,fluffy n:1
Tinamiformes > A.gamebird
Galliformes,Otidiformes > A.gamebird
Phasianidae > A.gamebird f:crest,wattle
Trochilidae > A.hummingbird
Ramphastidae,Bucerotidae,Bucorvidae,Bucerotiformes > A.toucan
Upupidae > A.songbird f:crest,beak-long
Piciformes,Picidae > A.songbird f:beak-long
Charadriiformes,Laridae,Sternidae,Alcidae,Stercorariidae > A.seabird
Charadriidae,Scolopacidae,Recurvirostridae,Jacanidae,Haematopodidae,Burhinidae > A.wader
Procellariiformes,Suliformes,Diomedeidae,Procellariidae,Sulidae,Fregatidae,Phalacrocoracidae,Phaethontiformes > A.seabird
Caprimulgiformes,Nyctibiidae,Caprimulgidae,Steatornithidae > A.songbird n:1 d:inse
Alcedinidae,Cerylidae > A.songbird d:pisc h:river f:beak-long
Reptilia > R.lizard
Squamata > R.lizard
Serpentes,Amphisbaenia > R.snake
Chamaeleonidae > R.chameleon
Iguanidae > R.lizard f:spikes,crest,tail-long d:herb
Gekkonidae,Diplodactylidae,Eublepharidae,Phyllodactylidae,Sphaerodactylidae > R.lizard f:big-eyes,tail-long n:1
Varanidae > R.lizard s:l d:carn f:claws,tail-long
Testudines > R.turtle
Testudinidae > R.tortoise
Cheloniidae,Dermochelyidae > R.turtle s:l h:ocean
Crocodylia,Alligatoridae,Crocodylidae,Gavialidae > R.crocodile
Rhynchocephalia,Sphenodontidae > R.lizard f:spikes,tail-long n:1
Amphibia > N.frog
Anura > N.frog
Bufonidae > N.toad
Dendrobatidae > N.frog n:0
Hylidae > N.frog f:big-eyes n:1
Caudata,Urodela > N.salamander
Proteidae,Sirenidae > N.salamander f:gills,tail-long h:river
Gymnophiona > W.earthworm c:amphibian d:inse
Actinopterygii > F.generic
Teleostei > F.generic
Elasmobranchii,Selachimorpha,Holocephali,Chimaeriformes > F.shark
Batoidea,Batomorphi,Rajiformes,Myliobatiformes,Torpediniformes,Rhinopristiformes > F.ray
Potamotrygonidae > F.ray h:river f:stinger,tail-long
Mobulidae > F.ray s:h d:filt
Rhincodontidae,Cetorhinidae,Megachasmidae > F.shark s:h d:filt
Anguilliformes,Synbranchiformes,Gymnotiformes > F.eel
Muraenidae > F.eel h:reef f:fangs
Gymnotiformes > F.eel fw
Tetraodontiformes > F.puffer
Molidae > F.puffer s:h h:ocean d:carn
Syngnathidae,Syngnathiformes > F.seahorse
Lophiiformes,Stomiiformes > F.angler
Myctophiformes > F.generic h:deepsea f:glow
Scombridae,Xiphiidae,Istiophoridae,Sphyraenidae,Carangidae,Coryphaenidae,Belonidae,Scombriformes > F.streamlined
Salmonidae,Salmoniformes > F.streamlined d:pisc fw
Clupeiformes,Clupeidae,Engraulidae > F.streamlined s:t d:filt
Acipenseriformes > F.shark fw
Cichlidae,Characiformes,Characidae,Serrasalmidae,Cypriniformes,Cyprinidae,Siluriformes,Cyprinodontiformes,Osteoglossiformes,Arapaimidae,Gobiiformes,Anabantiformes,Osphronemidae,Esociformes,Lepisosteiformes,Polypteriformes,Percidae,Centrarchidae > F.generic fw
Siluriformes > F.generic f:whiskers fw
Pomacentridae,Acanthuridae,Chaetodontidae,Pomacanthidae,Labridae,Scaridae,Serranidae,Lutjanidae,Haemulidae,Gobiidae,Blenniidae,Callionymidae,Apogonidae,Zanclidae > F.generic h:reef
Scorpaenidae,Scorpaeniformes > F.generic h:reef f:spikes,long-fins
Pleuronectiformes,Gadiformes > F.generic h:ocean d:carn
Coelacanthiformes,Latimeriidae > F.generic s:l h:deepsea d:carn
Dipnoi,Ceratodontiformes,Lepidosireniformes > F.eel fw d:carn
Petromyzontiformes,Myxiniformes > F.eel d:carn
Insecta > I.beetle
Coleoptera > I.beetle
Coccinellidae > I.ladybug
Lampyridae > I.beetle d:inse +f:glow n:1
Scarabaeidae,Lucanidae,Cerambycidae > I.beetle s:s
Lepidoptera > I.moth
Papilionoidea,Papilionidae,Nymphalidae,Pieridae,Lycaenidae,Riodinidae,Hesperiidae > I.butterfly n:0
Sphingidae > I.moth f:antennae,beak-long
Hymenoptera > I.bee
Formicidae > I.ant
Vespidae,Crabronidae > I.bee d:carn f:antennae,stinger
Apidae,Megachilidae,Halictidae,Andrenidae,Colletidae > I.bee f:antennae,fluffy
Odonata,Anisoptera,Zygoptera,Ephemeroptera,Neuroptera > I.dragonfly
Mantodea > I.mantis
Phasmida,Phasmatodea > I.mantis d:herb n:1
Orthoptera > I.grasshopper
Gryllidae,Tettigoniidae > I.grasshopper d:omni n:1
Blattodea > I.beetle d:omni n:1
Termitoidae,Isoptera > I.ant d:herb n:0
Hemiptera > I.beetle d:herb
Cicadidae > I.bee d:herb f:antennae
Diptera > I.bee d:omni f:antennae
Trichoptera > I.moth
Dermaptera,Siphonaptera,Phthiraptera,Psocodea,Zygentoma,Archaeognatha > I.beetle d:omni
Arachnida > S.spider
Araneae > S.spider
Theraphosidae > S.spider s:m f:fluffy,fangs n:1
Salticidae > S.spider f:big-eyes,fluffy
Scorpiones > S.scorpion
Opiliones,Acari,Ixodida,Trombidiformes,Sarcoptiformes,Solifugae,Amblypygi,Pseudoscorpiones > S.spider
Thelyphonida,Uropygi > S.scorpion f:pincers,tail-long
Xiphosura,Merostomata,Limulidae > C.crab c:other d:carn f:shell,tail-long
Myriapoda,Chilopoda,Diplopoda,Symphyla,Pauropoda > W.earthworm c:other f:antennae h:forest
Chilopoda > W.earthworm c:other d:carn f:antennae,fangs n:1
Crustacea,Pancrustacea > C.shrimp
Malacostraca,Decapoda,Caridea,Dendrobranchiata,Euphausiacea,Amphipoda,Copepoda,Branchiopoda,Ostracoda,Mysida > C.shrimp
Euphausiacea > C.shrimp d:filt f:antennae,glow
Stomatopoda > C.shrimp s:s d:carn
Brachyura,Anomura,Paguroidea,Majoidea > C.crab
Astacidea,Achelata,Nephropidae,Palinuridae,Scyllaridae,Astacoidea,Parastacoidea,Cambaridae,Astacidae,Parastacidae > C.lobster
Cambaridae,Astacidae,Parastacidae > C.lobster h:river
Gecarcinidae,Coenobitidae > C.crab h:forest
Isopoda > C.shrimp f:antennae
Oniscidea > C.shrimp h:forest d:herb
Thecostraca,Cirripedia > L.bivalve c:crustacean d:filt
Mollusca > L.snail
Gastropoda > L.snail
Nudibranchia,Aplysiida,Pteropoda > L.snail h:reef f:antennae
Ampullariidae > L.snail h:river
Cephalopoda > L.octopus
Octopoda,Octopodiformes > L.octopus
Decapodiformes,Teuthida,Oegopsida,Myopsida,Sepiida,Sepiolida,Spirulida,Idiosepida > L.squid
Vampyromorpha,Vampyromorphida > L.squid h:deepsea d:filt f:tentacles-long,glow
Nautilida,Nautilidae > L.squid h:deepsea f:shell,tentacles-long
Bivalvia > L.bivalve
Polyplacophora,Scaphopoda,Monoplacophora > L.snail h:ocean
Cnidaria,Medusozoa > J.jellyfish
Scyphozoa,Cubozoa,Hydrozoa,Staurozoa,Siphonophorae > J.jellyfish
Anthozoa,Hexacorallia,Octocorallia,Actiniaria,Scleractinia,Zoantharia,Ceriantharia,Alcyonacea,Corallimorpharia > J.anemone
Scleractinia,Octocorallia,Alcyonacea > J.anemone d:filt
Ctenophora > J.jellyfish c:other d:carn f:glow
Echinodermata > E.starfish
Asteroidea,Ophiuroidea,Crinoidea > E.starfish
Echinoidea > E.urchin
Clypeasteroida,Scutelliformes > E.urchin f: d:filt h:ocean
Holothuroidea > E.urchin f: d:filt
Annelida > W.earthworm
Clitellata,Oligochaeta,Crassiclitellata > W.earthworm
Hirudinea > W.earthworm d:carn h:wetland
Polychaeta,Errantia,Sedentaria > W.earthworm h:reef d:filt
Platyhelminthes,Nematoda,Nemertea,Rotifera,Onychophora,Chaetognatha,Acanthocephala,Nematomorpha,Sipuncula > W.earthworm c:other
Tardigrada > W.earthworm c:other s:t f:claws
Porifera > J.anemone c:other d:filt f:
Tunicata,Ascidiacea > J.anemone c:other d:filt f:
Cephalochordata,Leptocardii > F.eel c:other d:filt
Bryozoa,Brachiopoda,Phoronida > L.bivalve c:other d:filt
Ambystoma mexicanum,Ambystoma andersoni,Ambystoma dumerilii > N.axolotl
`);

function parseRules(text) {
  const map = new Map();
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const i = line.indexOf('>');
    if (i < 0) continue;
    const names = line.slice(0, i).split(',').map((s) => s.trim()).filter(Boolean);
    const rule = {};
    for (const tok of line.slice(i + 1).trim().split(/\s+/)) {
      if (/^[A-Z]\.[a-z]+$/.test(tok)) {
        rule.plan = PLAN_CODES[tok[0]];
        rule.variant = tok.slice(2);
      } else if (tok === 'fw') rule.habitat = 'river';
      else if (tok.startsWith('+f:')) rule.addFeatures = tok.slice(3).split(',').filter(Boolean);
      else {
        const [k, v = ''] = tok.split(':');
        if (k === 's') rule.size = SIZE_CODES[v] || v;
        else if (k === 'd') rule.diet = DIET_CODES[v] || v;
        else if (k === 'h') rule.habitat = v;
        else if (k === 'f') rule.features = v ? v.split(',') : [];
        else if (k === 'n') rule.nocturnal = v === '1';
        else if (k === 'c') rule.cls = v;
        else if (k === 'p') rule.pattern = v;
      }
    }
    for (const n of names) {
      const key = n.toLowerCase();
      map.set(key, { ...(map.get(key) || {}), ...rule });
    }
  }
  return map;
}

/** iconic_taxon_name → starting rule (before ancestors are known). */
const ICONIC = {
  mammalia: 'Mammalia', aves: 'Aves', reptilia: 'Reptilia', amphibia: 'Amphibia', actinopterygii: 'Actinopterygii',
  insecta: 'Insecta', arachnida: 'Arachnida', mollusca: 'Mollusca', animalia: 'Animalia',
};
/** Well-known iNaturalist taxon ids of iconic groups (found in ancestor_ids of search results). */
const ANCESTOR_IDS = {
  3: 'Aves', 20978: 'Amphibia', 26036: 'Reptilia', 40151: 'Mammalia', 47178: 'Actinopterygii', 47158: 'Insecta',
  47119: 'Arachnida', 47115: 'Mollusca', 47273: 'Elasmobranchii',
};

/**
 * pt-BR common-name keywords (head noun = first word(s) of the name) → plan.variant.
 * Used only for the quick guess in searchOnline, and only when compatible with the iconic class.
 */
const NAME_HINTS = [
  ['peixe boi', 'M.manatee'], ['lobo marinho', 'M.seal'], ['leao marinho', 'M.seal'], ['elefante marinho', 'M.seal'],
  ['cavalo marinho', 'F.seahorse'], ['dragao marinho', 'F.seahorse'], ['estrela do mar', 'E.starfish'],
  ['ourico do mar', 'E.urchin'], ['bolacha do mar', 'E.urchin'], ['pepino do mar', 'E.urchin'], ['agua viva', 'J.jellyfish'],
  ['caravela', 'J.jellyfish'], ['medusa', 'J.jellyfish'], ['anemona', 'J.anemone'], ['coral', 'J.anemone'],
  ['beija flor', 'A.hummingbird'], ['colibri', 'A.hummingbird'], ['louva a deus', 'I.mantis'], ['bicho pau', 'I.mantis'],
  ['tubarao', 'F.shark'], ['cacao', 'F.shark'], ['raia', 'F.ray'], ['arraia', 'F.ray'], ['manta', 'F.ray'],
  ['moreia', 'F.eel'], ['enguia', 'F.eel'], ['baiacu', 'F.puffer'], ['atum', 'F.streamlined'], ['peixe espada', 'F.streamlined'],
  ['baleia', 'M.whale'], ['cachalote', 'M.whale'], ['golfinho', 'M.dolphin'], ['boto', 'M.dolphin'], ['toninha', 'M.dolphin'],
  ['orca', 'M.dolphin'], ['foca', 'M.seal'], ['morsa', 'M.walrus'], ['morcego', 'B.bat'], ['raposa voadora', 'B.bat'],
  ['macaco', 'P.monkey'], ['mico', 'P.monkey'], ['sagui', 'P.monkey'], ['bugio', 'P.monkey'], ['guariba', 'P.monkey'],
  ['babuino', 'P.monkey'], ['gorila', 'P.ape'], ['chimpanze', 'P.ape'], ['orangotango', 'P.ape'], ['gibao', 'P.ape'],
  ['lemure', 'P.lemur'], ['loris', 'P.lemur'], ['canguru', 'H.kangaroo'], ['ualabi', 'H.kangaroo'], ['gamba', 'Q.marsupial'],
  ['cuica', 'Q.marsupial'], ['esquilo', 'Q.rodent'], ['rato', 'Q.rodent'], ['ratazana', 'Q.rodent'], ['camundongo', 'Q.rodent'],
  ['preá', 'Q.rodent'], ['prea', 'Q.rodent'], ['cutia', 'Q.rodent'], ['paca', 'Q.rodent'], ['capivara', 'Q.rodent'],
  ['coelho', 'Q.rabbit'], ['lebre', 'Q.rabbit'], ['tapiti', 'Q.rabbit'], ['urso', 'Q.bear'], ['raposa', 'Q.canine'],
  ['lobo', 'Q.canine'], ['cachorro', 'Q.canine'], ['chacal', 'Q.canine'], ['hiena', 'Q.canine'], ['gato', 'Q.feline'],
  ['onca', 'Q.feline'], ['leao', 'Q.feline'], ['tigre', 'Q.feline'], ['lince', 'Q.feline'], ['leopardo', 'Q.feline'],
  ['jaguatirica', 'Q.feline'], ['veado', 'Q.deer'], ['cervo', 'Q.deer'], ['gazela', 'Q.deer'], ['antilope', 'Q.bovine'],
  ['boi', 'Q.bovine'], ['bufalo', 'Q.bovine'], ['bisao', 'Q.bovine'], ['cabra', 'Q.bovine'], ['carneiro', 'Q.bovine'],
  ['cavalo', 'Q.equine'], ['zebra', 'Q.equine'], ['javali', 'Q.pig'], ['porco', 'Q.pig'], ['queixada', 'Q.pig'],
  ['cateto', 'Q.pig'], ['anta', 'Q.pig'], ['tatu', 'Q.armadillo'], ['pangolim', 'Q.armadillo'], ['tamandua', 'Q.anteater'],
  ['preguica', 'Q.sloth'], ['ourico', 'Q.hedgehog'], ['lontra', 'Q.mustelid'], ['ariranha', 'Q.mustelid'],
  ['doninha', 'Q.mustelid'], ['furao', 'Q.mustelid'], ['texugo', 'Q.mustelid'], ['quati', 'Q.raccoon'], ['guaxinim', 'Q.raccoon'],
  ['camelo', 'Q.camel'], ['lhama', 'Q.camel'], ['elefante', 'Q.elephant'], ['girafa', 'Q.giraffe'], ['rinoceronte', 'Q.rhino'],
  ['hipopotamo', 'Q.hippo'], ['coruja', 'A.owl'], ['corujinha', 'A.owl'], ['mocho', 'A.owl'], ['cabure', 'A.owl'],
  ['gaviao', 'A.raptor'], ['aguia', 'A.raptor'], ['falcao', 'A.raptor'], ['urubu', 'A.raptor'], ['carcara', 'A.raptor'],
  ['condor', 'A.raptor'], ['papagaio', 'A.parrot'], ['arara', 'A.parrot'], ['ararinha', 'A.parrot'], ['periquito', 'A.parrot'],
  ['maritaca', 'A.parrot'], ['maitaca', 'A.parrot'], ['jandaia', 'A.parrot'], ['tuim', 'A.parrot'], ['cacatua', 'A.parrot'],
  ['pato', 'A.waterfowl'], ['marreca', 'A.waterfowl'], ['ganso', 'A.waterfowl'], ['cisne', 'A.waterfowl'],
  ['garca', 'A.wader'], ['soco', 'A.wader'], ['flamingo', 'A.wader'], ['cegonha', 'A.wader'], ['colhereiro', 'A.wader'],
  ['maguari', 'A.wader'], ['ibis', 'A.wader'], ['macarico', 'A.wader'], ['batuira', 'A.wader'], ['saracura', 'A.wader'],
  ['pinguim', 'A.penguin'], ['ema', 'A.ratite'], ['avestruz', 'A.ratite'], ['kiwi', 'A.ratite'], ['casuar', 'A.ratite'],
  ['galinha', 'A.gamebird'], ['faisao', 'A.gamebird'], ['perdiz', 'A.gamebird'], ['codorna', 'A.gamebird'], ['jacu', 'A.gamebird'],
  ['mutum', 'A.gamebird'], ['peru', 'A.gamebird'], ['pavao', 'A.gamebird'], ['inhambu', 'A.gamebird'], ['tucano', 'A.toucan'],
  ['aracari', 'A.toucan'], ['calau', 'A.toucan'], ['gaivota', 'A.seabird'], ['albatroz', 'A.seabird'], ['atoba', 'A.seabird'],
  ['trinta reis', 'A.seabird'], ['petrel', 'A.seabird'], ['pelicano', 'A.seabird'], ['fragata', 'A.seabird'], ['bigua', 'A.seabird'],
  ['cobra', 'R.snake'], ['serpente', 'R.snake'], ['jararaca', 'R.snake'], ['cascavel', 'R.snake'], ['jiboia', 'R.snake'],
  ['sucuri', 'R.snake'], ['piton', 'R.snake'], ['vibora', 'R.snake'], ['naja', 'R.snake'], ['surucucu', 'R.snake'],
  ['camaleao', 'R.chameleon'], ['tartaruga', 'R.turtle'], ['cagado', 'R.turtle'], ['jabuti', 'R.tortoise'],
  ['jacare', 'R.crocodile'], ['crocodilo', 'R.crocodile'], ['aligator', 'R.crocodile'], ['lagarto', 'R.lizard'],
  ['lagartixa', 'R.lizard'], ['iguana', 'R.lizard'], ['sapo', 'N.toad'], ['ra', 'N.frog'], ['perereca', 'N.frog'],
  ['salamandra', 'N.salamander'], ['tritao', 'N.salamander'], ['axolote', 'N.axolotl'], ['besouro', 'I.beetle'],
  ['escaravelho', 'I.beetle'], ['barata', 'I.beetle'], ['vaga lume', 'I.beetle'], ['vagalume', 'I.beetle'], ['joaninha', 'I.ladybug'],
  ['borboleta', 'I.butterfly'], ['mariposa', 'I.moth'], ['traca', 'I.moth'], ['abelha', 'I.bee'], ['vespa', 'I.bee'],
  ['marimbondo', 'I.bee'], ['mamangava', 'I.bee'], ['mamangaba', 'I.bee'], ['mosca', 'I.bee'], ['mosquito', 'I.bee'],
  ['cigarra', 'I.bee'], ['formiga', 'I.ant'], ['cupim', 'I.ant'], ['libelula', 'I.dragonfly'], ['lavadeira', 'I.dragonfly'],
  ['gafanhoto', 'I.grasshopper'], ['grilo', 'I.grasshopper'], ['esperanca', 'I.grasshopper'], ['aranha', 'S.spider'],
  ['tarantula', 'S.spider'], ['caranguejeira', 'S.spider'], ['carrapato', 'S.spider'], ['escorpiao', 'S.scorpion'],
  ['caranguejo', 'C.crab'], ['siri', 'C.crab'], ['guaiamum', 'C.crab'], ['uca', 'C.crab'], ['lagosta', 'C.lobster'],
  ['lagostim', 'C.lobster'], ['camarao', 'C.shrimp'], ['krill', 'C.shrimp'], ['caracol', 'L.snail'], ['caramujo', 'L.snail'],
  ['lesma', 'L.snail'], ['polvo', 'L.octopus'], ['lula', 'L.squid'], ['choco', 'L.squid'], ['ostra', 'L.bivalve'],
  ['mexilhao', 'L.bivalve'], ['marisco', 'L.bivalve'], ['vieira', 'L.bivalve'], ['berbigao', 'L.bivalve'],
  ['minhoca', 'W.earthworm'], ['minhocucu', 'W.earthworm'], ['sanguessuga', 'W.earthworm'],
].map(([k, pv]) => [norm(k), PLAN_CODES[pv[0]], pv.slice(2)]);

/** Which classes a name hint may override, per iconic group. */
const ICONIC_PLANS = {
  Mammalia: ['quadruped', 'primate', 'hopper', 'bat', 'marine_mammal'],
  Aves: ['bird'],
  Reptilia: ['reptile'],
  Amphibia: ['amphibian'],
  Actinopterygii: ['fish'],
  Insecta: ['insect'],
  Arachnida: ['arachnid'],
  Mollusca: ['mollusk'],
  Elasmobranchii: ['fish'],
};

/** Rules this broad don't block the pt-BR name hint. */
const GENERAL_TAXA = new Set(['animalia', 'mammalia', 'aves', 'reptilia', 'amphibia', 'actinopterygii', 'teleostei', 'insecta', 'arachnida', 'mollusca', 'elasmobranchii']);

function nameHint(commonName) {
  const n = norm(commonName);
  if (!n) return null;
  let best = null;
  for (const [kw, plan, variant] of NAME_HINTS) {
    if ((n === kw || n.startsWith(kw + ' ')) && (!best || kw.length > best.kw.length)) best = { kw, plan, variant };
  }
  return best;
}

// ---------------------------------------------------------------------------------------------------
// Seeded palettes per look group: "body belly accent eye pattern"

const PALETTES = parsePalettes({
  mammal: '8a6a4a d8c4a8 4a3424 2a1a10 none|9a9690 e0dcd4 4a4642 1a1a1a none|b07a42 ecd8b8 5a3a1e 2a1a10 none|6a5a4c a8988a 2e2620 1a1a1a stripes|c8a070 f0e4cc 7a5a3a 2a1a10 spots|5a4a40 8a7a6a 2a2420 1a1a1a patches',
  feline: 'd8a860 f4e8cc 2a1e10 c8a030 spots|c89a6a f0e4d0 3a2a1a d8b040 rosettes|a8a094 e0dcd4 3a3430 b8c040 stripes|e0b070 f8f0dc 2a1a10 c8a030 none',
  primate: '6a5444 a89480 2a2018 4a2a10 none|a88a6a d8c8b0 4a3a2a 4a2a10 none|3a3028 6a5a4a d8b8a0 4a2a10 none|c87a3a f0c890 5a3010 3a2010 none',
  bat: '5a4a3e 8a7a6a 2a2018 1a1a1a none|7a6050 a89078 3a2a20 1a1a1a none|3a302a 6a5a4a c8702a 2a1a10 none',
  marine: '5a6a7a c8d0d8 2a3a4a 1a1a1a gradient|7a7a80 d8d8dc 3a3a40 1a1a1a none|4a4a50 9a9aa0 e8e8e8 1a1a1a speckles|8a7a68 b8a898 4a3a30 1a1a1a none',
  bird: '7a6a58 e8dcc8 3a2e24 2a1a10 none|4a7ac8 e8e8e0 1e3a6a 1a1a1a none|c8402a f0d8c8 2a1a1a 1a1a1a none|f0c828 f8e8a0 3a3a2a 1a1a1a none|3a9a5a d8e8c8 1e4a2a 1a1a1a none|8a8a90 e8e8ec 2a2a30 e8a020 bands',
  parrot: '3aa040 6ac050 e8302a f0e8d8 none|2a6ad8 f2c21e 1e3a8a f0e8d8 none|d8281e f0d020 2a7ad0 f0e8d8 none|5ac040 f0d040 3a6ad8 1a1a1a none',
  hummingbird: '2a8a6a 3aa080 1f3a8f 111111 gradient|3a7ab0 e8e8e4 8a3ad0 111111 gradient|5aa050 e8e0d0 e83a5a 111111 none',
  raptor: '6a4a2a d8c8a8 3a2a1a e8b020 bands|5a5a60 f0f0ec 1e1e22 e8b020 none|8a6a48 e8dcc0 4a3424 c88a20 speckles|2a2a2e 3a3a40 e8e8e4 e8a020 none',
  seabird: 'f4f4f0 f8f8f4 3a3a40 2a1a10 none|5a5a60 f0f0ec 1e1e22 2a1a10 none|2a2a30 f8f8f4 f0b020 1a1a1a none',
  reptile: '5a7a3a c8c898 2a3a1a c8a030 scales|8a7a5a d8c8a8 3a3024 c8a030 bands|4a9a3a 8ac860 2a5a2a e8c030 none|a8886a e0d0b0 5a4028 c8a030 speckles',
  snake: '6a6a3a c8c098 2a2a1a c8a030 patches|a8906a e0d0a8 4a3020 c8a030 bands|3a7a3a 8ac870 1e3a1e e8c030 none|d82a1e f0e8c0 1a1a1a 1a1a1a rings|5a5040 a89880 2a241c c8a030 spots',
  turtle: '5a5a48 c8c0a0 3a3a2e 2a1a10 patches|6a7a4a c8c098 3a3a24 2a1a10 none|4a3a2a 8a7a58 e8b030 1a1a1a patches',
  amphibian: '5aa03a d8e0b8 2a5a1a c8a030 none|8a7048 d8c8a0 4a3420 c8a030 speckles|2a5ad8 3a7ae8 1a1a2a 1a1a1a spots|f8c020 fce070 1a1a1a 1a1a1a patches|5a6a3a c8c8a0 2a3020 c8a030 spots|e83a2a f05a3a 1a1a1a 1a1a1a none',
  fish: '8a9aa8 e8ecf0 3a4a5a 1a1a1a gradient|c8a040 f0e0a0 5a4a1a 1a1a1a scales|6a7a5a c8c8a8 2a3a2a c8a030 spots|5a6a8a d8dce4 2a3a5a 1a1a1a stripes|a8a8a0 f0f0ec 4a4a48 1a1a1a none',
  reef: 'f07a1a f8a040 f8f8f4 1a1a1a stripes|2a5ad8 3a6ae8 f0d020 1a1a1a patches|f8e030 fcf080 1a1a1a 1a1a1a stripes|e83a8a f0a0c0 3a2a6a 1a1a1a gradient|3ab0a0 8ae0d0 f08a1a 1a1a1a spots',
  shark: '7a8490 f0f0ec 4a5460 1a1a1a gradient|8a8a7a e8e4d8 4a4a3a 1a1a1a none|6a7480 e8ecf0 3a4450 1a1a1a spots',
  deepsea: '2a2a3a 3a3a4a 6ad8f0 e8e8e8 none|5a1a2a 7a2a3a f0a020 e8e8e8 none|e8a8a8 f0c8c4 c88080 1a1a1a none',
  insect: '3a2a1a 6a4a2a 1a1a1a 1a1a1a none|2a6a3a 4a9a4a 1a3a1a 1a1a1a none|8a5a2a c88a40 2a1a10 1a1a1a bands|1a1a1e 2a2a30 3a6ad8 1a1a1a none|c83a1a e86a3a 1a1a1a 1a1a1a spots|5ab83a 8ad060 2a6a1a 1a1a1a none',
  butterfly: 'f08a1a f0a040 1a1a1a 1a1a1a bands|2a8af0 6a4a2a 1a1a1a 1a1a1a gradient|f8e030 fcf080 1a1a1a 1a1a1a spots|e8ecf0 f4f4f4 3a2a1a 1a1a1a spots|d82a2a 1a1a1a f4f4f0 1a1a1a stripes',
  moth: 'a8907a d8c8b0 5a4a3a 1a1a1a speckles|8a7a68 c8b8a0 4a3a2a 1a1a1a bands|a8e0a0 d0f0c8 c8a040 1a1a1a spots|c8602a e8b080 3a2010 1a1a1a bands',
  bee: 'e8a830 f0c860 2a1a10 1a1a1a stripes|1a1a1a f8d020 f4f4f0 1a1a1a stripes|3a8a5a 5ab07a 1a2a1a 1a1a1a none|5a5a68 8a8a98 2a2a30 c82a1a none',
  arachnid: '3a2e24 6a5a48 1a1410 1a1a1a none|7a5a3a a8886a 2a1e14 1a1a1a spots|1a1a1a 2a2a2a d82a1a 1a1a1a spots|e8c040 f0d870 6a4a1a 1a1a1a bands',
  crustacean: 'd84a2a f08a5a 8a2a1a 1a1a1a none|3a5a8a c8a070 8a3a6a 1a1a1a none|e8702a f0a060 f4f0e8 1a1a1a spots|5a5a3a 8a8a60 e8a030 1a1a1a bands',
  mollusk: 'a8804a d8c0a0 5a3a1a 1a1a1a bands|c86a4a e8a080 8a3a2a e8c030 speckles|e88aa0 f0b0c0 a85a7a 1a1a1a none|8a8a80 e8e4dc 5a5a50 1a1a1a bands',
  cnidarian: 'e8e0f0 f4f0f8 c8a0e0 1a1a1a none|8a6ae8 b8a8f0 3a8ae8 1a1a1a gradient|e86aa0 f0a0c0 f8e0a0 1a1a1a none|d8602a e8904a a8301a 1a1a1a none',
  echinoderm: 'e86a2a f08a4a c84a1a 1a1a1a speckles|8a3a9a a85ab8 5a1a6a 1a1a1a none|d82a3a e85a5a 8a1a1a 1a1a1a none|e8a030 f0c060 a86010 1a1a1a patches',
  worm: 'c87a6a e0a090 a85a4a 1a1a1a rings|8a6a4a b89a7a 5a4030 1a1a1a bands|e8c8a0 f4e0c8 c89a70 1a1a1a none',
});

function parsePalettes(obj) {
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    out[k] = v.split('|').map((e) => {
      const [body, belly, accent, eye, pattern] = e.trim().split(/\s+/);
      return { colors: { body: '#' + body, belly: '#' + belly, accent: '#' + accent, eye: '#' + eye }, pattern };
    });
  }
  return out;
}

function paletteGroup(plan, variant, habitat) {
  switch (plan) {
    case 'quadruped': return variant === 'feline' ? 'feline' : 'mammal';
    case 'primate': return 'primate';
    case 'hopper': return 'mammal';
    case 'bat': return 'bat';
    case 'marine_mammal': return 'marine';
    case 'bird':
      if (variant === 'parrot' || variant === 'toucan') return 'parrot';
      if (variant === 'hummingbird') return 'hummingbird';
      if (variant === 'raptor' || variant === 'owl') return 'raptor';
      if (variant === 'seabird' || variant === 'penguin') return 'seabird';
      return 'bird';
    case 'reptile': return variant === 'snake' ? 'snake' : variant === 'turtle' || variant === 'tortoise' ? 'turtle' : 'reptile';
    case 'amphibian': return 'amphibian';
    case 'fish':
      if (variant === 'shark' || variant === 'ray') return 'shark';
      if (variant === 'angler' || habitat === 'deepsea') return 'deepsea';
      if (habitat === 'reef' || variant === 'puffer' || variant === 'seahorse') return 'reef';
      return 'fish';
    case 'insect':
      if (variant === 'butterfly') return 'butterfly';
      if (variant === 'moth') return 'moth';
      if (variant === 'bee') return 'bee';
      return 'insect';
    case 'arachnid': return 'arachnid';
    case 'crustacean': return 'crustacean';
    case 'mollusk': return 'mollusk';
    case 'cnidarian': return 'cnidarian';
    case 'echinoderm': return 'echinoderm';
    default: return 'worm';
  }
}

// ---------------------------------------------------------------------------------------------------
// Record building

const VALID_FEATURES = new Set(Object.keys(FEATURES));
const ALL_VARIANTS = new Set(Object.values(PLANS).flatMap((p) => p.variants));

function lifespanFor(size, plan, variant) {
  let base = { tiny: 16, small: 19, medium: 22, large: 26, huge: 30 }[size] || 22;
  if (variant === 'tortoise' || variant === 'turtle' || variant === 'parrot' || variant === 'elephant' || variant === 'whale') base += 5;
  if (plan === 'insect') base = Math.min(base, 17);
  return Math.max(14, Math.min(35, base));
}

function metabolismFor(size, plan, variant) {
  let m = { tiny: 1.4, small: 1.2, medium: 1.0, large: 0.85, huge: 0.7 }[size] || 1;
  if (variant === 'hummingbird') m = 1.5;
  if (variant === 'tortoise' || variant === 'sloth' || plan === 'cnidarian') m = Math.min(m, 0.7);
  return Math.round(Math.max(0.6, Math.min(1.5, m)) * 100) / 100;
}

/** Walks the lineage (general → specific) and returns the merged classification. */
export function classifyLineage(names, { iconic, commonName, seed = 0 } = {}) {
  const st = { plan: null, variant: null, cls: null, size: null, diet: null, habitat: null, features: null, addFeatures: [], nocturnal: null, pattern: null, iconicKey: null };
  const apply = (rule) => {
    if (!rule) return;
    if (rule.plan && PLANS[rule.plan] && PLANS[rule.plan].variants.includes(rule.variant)) {
      // a new body plan resets the lineage-specific hints set by more general taxa
      if (rule.plan !== st.plan || rule.variant !== st.variant) {
        st.size = st.diet = st.features = st.nocturnal = st.pattern = null;
        if (!rule.habitat) st.habitat = st.habitat === 'river' && rule.plan === 'fish' ? 'river' : null;
        st.addFeatures = [];
      }
      st.plan = rule.plan;
      st.variant = rule.variant;
      st.cls = rule.cls || null;
    } else if (rule.cls) st.cls = rule.cls;
    if (rule.size) st.size = rule.size;
    if (rule.diet) st.diet = rule.diet;
    if (rule.habitat) st.habitat = rule.habitat;
    if (rule.features) st.features = rule.features;
    if (rule.addFeatures) st.addFeatures = [...st.addFeatures, ...rule.addFeatures];
    if (rule.nocturnal != null) st.nocturnal = rule.nocturnal;
    if (rule.pattern) st.pattern = rule.pattern;
  };
  const iconicName = ICONIC[String(iconic || '').toLowerCase()];
  if (iconicName) {
    apply(RULES.get('animalia'));
    apply(RULES.get(iconicName.toLowerCase()));
    st.iconicKey = iconicName;
  }
  let specific = false;
  for (const n of names) {
    const key = String(n).toLowerCase();
    const r = RULES.get(key);
    if (r) {
      apply(r);
      if (ICONIC_PLANS[n]) st.iconicKey = n;
      if (!GENERAL_TAXA.has(key)) specific = true;
    }
  }
  if (!st.plan) apply(RULES.get('animalia'));
  // pt-BR name hint (only for quick guesses: when the lineage gave nothing beyond the iconic group)
  if (commonName && !specific) {
    const hint = nameHint(commonName);
    const allowed = st.iconicKey ? ICONIC_PLANS[st.iconicKey] : null;
    if (hint && (!allowed || allowed.includes(hint.plan)) && (hint.plan !== st.plan || hint.variant !== st.variant)) {
      apply({ plan: hint.plan, variant: hint.variant });
    }
  }
  const plan = st.plan;
  const variant = st.variant;
  const def = VARIANT_DEFAULTS[variant] || VARIANT_DEFAULTS.earthworm;
  const habitat = st.habitat || def.habitat;
  const size = st.size || def.size;
  const group = paletteGroup(plan, variant, habitat);
  const pal = PALETTES[group] || PALETTES.worm;
  const pick = pal[seed % pal.length];
  const features = [...new Set([...(st.features || def.features), ...st.addFeatures])].filter((f) => VALID_FEATURES.has(f));
  return {
    cls: st.cls || PLAN_CLASS[plan] || 'other',
    plan,
    variant,
    colors: { ...pick.colors },
    pattern: st.pattern || pick.pattern,
    features,
    size,
    diet: st.diet || def.diet,
    habitat,
    nocturnal: st.nocturnal != null ? st.nocturnal : def.nocturnal,
    metabolism: metabolismFor(size, plan, variant),
    lifespanDays: lifespanFor(size, plan, variant),
  };
}

const IUCN_NUM = { 10: 'LC', 20: 'NT', 30: 'VU', 40: 'EN', 50: 'CR', 60: 'EW' };

function iucnFrom(taxon) {
  const tryOne = (cs) => {
    if (!cs || typeof cs !== 'object') return null;
    const auth = clean(cs.authority, 60).toLowerCase();
    if (auth && !auth.includes('iucn')) return null;
    const code = clean(cs.status, 4).toUpperCase();
    if (IUCN.includes(code)) return code;
    const byNum = IUCN_NUM[posInt(cs.iucn)];
    return byNum || null;
  };
  const direct = taxon.conservation_status && !taxon.conservation_status.place ? tryOne(taxon.conservation_status) : null;
  if (direct) return direct;
  if (Array.isArray(taxon.conservation_statuses)) {
    for (const cs of taxon.conservation_statuses.slice(0, 30)) {
      if (cs && typeof cs === 'object' && !cs.place) {
        const c = tryOne(cs);
        if (c) return c;
      }
    }
  }
  return null;
}

function photoOf(taxon) {
  const p = taxon && typeof taxon.default_photo === 'object' && taxon.default_photo ? taxon.default_photo : null;
  if (!p) return { photo: '', photoCredit: '' };
  let photo = httpsUrl(p.medium_url);
  if (!photo) {
    const sq = httpsUrl(p.square_url) || httpsUrl(p.url);
    photo = sq ? sq.replace(/\/(square|thumb|small)\.(jpe?g|png|gif|webp)(\?|$)/i, '/medium.$2$3') : '';
  }
  return { photo, photoCredit: photo ? clean(p.attribution, 200) : '' };
}

function factFor({ family, order, observations }) {
  const n = posInt(observations);
  const reg = n ? `já foi registrada ${fmtInt(n)} ${n === 1 ? 'vez' : 'vezes'} por naturalistas no iNaturalist` : '';
  if (family && reg) return `Esta espécie pertence à família ${family}${order ? ` (ordem ${order})` : ''} e ${reg}.`;
  if (family) return `Esta espécie pertence à família ${family}${order ? ` (ordem ${order})` : ''}, segundo o iNaturalist.`;
  if (reg) return `Esta espécie ${reg}.`;
  return 'Esta espécie foi encontrada na enciclopédia online do iNaturalist, mantida por naturalistas do mundo todo.';
}

/** Finds a built-in record for a scientific name (or its binomial, for subspecies). */
function builtinFor(sci) {
  if (!sci) return undefined;
  return getSpeciesBySci(sci) || getSpeciesBySci(sci.split(' ').slice(0, 2).join(' '));
}

/** Makes sure every field is a valid contract value (defensive; never trusts upstream). */
function finalize(rec) {
  if (!PLANS[rec.plan] || !PLANS[rec.plan].variants.includes(rec.variant)) {
    rec.plan = 'worm';
    rec.variant = 'earthworm';
  }
  if (!CLASSES.includes(rec.cls)) rec.cls = PLAN_CLASS[rec.plan] || 'other';
  if (!PATTERNS.includes(rec.pattern)) rec.pattern = 'none';
  if (!SIZES.includes(rec.size)) rec.size = 'medium';
  if (!DIETS.includes(rec.diet)) rec.diet = 'omnivore';
  if (!HABITATS.includes(rec.habitat)) rec.habitat = 'forest';
  if (!IUCN.includes(rec.status)) rec.status = 'NE';
  for (const k of ['body', 'belly', 'accent', 'eye']) {
    if (!/^#[0-9a-f]{6}$/.test(rec.colors[k])) rec.colors[k] = '#808080';
  }
  rec.features = rec.features.filter((f) => VALID_FEATURES.has(f));
  rec.metabolism = Math.max(0.6, Math.min(1.5, Number(rec.metabolism) || 1));
  rec.lifespanDays = Math.max(14, Math.min(35, Math.round(Number(rec.lifespanDays) || 22)));
  rec.nocturnal = !!rec.nocturnal;
  if (!rec.region) rec.region = 'Região não informada';
  if (!rec.fact) rec.fact = factFor({});
  return rec;
}

/**
 * Maps one iNaturalist taxon object to a species record (null when unusable).
 * `lineage` = ancestor names (general → specific) when known (resolveOnline).
 */
export function taxonToRecord(taxon, { lineage = null, family = '', order = '' } = {}) {
  if (!taxon || typeof taxon !== 'object') return null;
  const inatId = posInt(taxon.id);
  if (!inatId) return null;
  const rank = clean(taxon.rank, 20).toLowerCase();
  if (rank !== 'species' && rank !== 'subspecies') return null;
  const sci = clean(taxon.name, 100);
  if (!sci || !/^[A-Z][a-z-]+( [a-z-]+){1,3}$/.test(sci.replace(/ (subsp|ssp|var)\. /, ' '))) return null;
  const common = capitalize(clean(taxon.preferred_common_name, 80));
  const { photo, photoCredit } = photoOf(taxon);
  const builtin = builtinFor(sci);
  const status = iucnFrom(taxon);

  let rec;
  if (builtin) {
    // Same animal as a curated built-in species: reuse its look and data.
    rec = {
      ...builtin,
      colors: { ...builtin.colors },
      features: [...builtin.features],
      name: common || builtin.name,
      sci,
      builtinId: builtin.id,
    };
    if (status) rec.status = status;
  } else {
    const names = [];
    if (Array.isArray(lineage)) names.push(...lineage);
    else if (Array.isArray(taxon.ancestor_ids)) {
      for (const id of taxon.ancestor_ids.slice(0, 60)) if (ANCESTOR_IDS[id]) names.push(ANCESTOR_IDS[id]);
    }
    const genus = sci.split(' ')[0];
    const binomial = sci.split(' ').slice(0, 2).join(' ');
    names.push(genus, binomial);
    const look = classifyLineage(names, { iconic: clean(taxon.iconic_taxon_name, 40), commonName: common, seed: hash32(`inat:${inatId}`) });
    rec = {
      name: common || sci,
      sci,
      ...look,
      region: 'Região não informada',
      status: status || 'NE',
      fact: factFor({ family, order, observations: taxon.observations_count }),
    };
  }
  rec.id = `inat-${inatId}`;
  rec.online = true;
  rec.inatId = inatId;
  rec.br = !!(builtin && builtin.br);
  if (photo) {
    rec.photo = photo;
    rec.photoCredit = photoCredit;
  } else {
    delete rec.photo;
    delete rec.photoCredit;
  }
  return finalize(rec);
}

// ---------------------------------------------------------------------------------------------------
// Public API

const searchCache = new Map(); // key -> records (max 40 entries)
const resolveCache = new Map(); // inatId -> record

function cloneRec(r) {
  return { ...r, colors: { ...r.colors }, features: [...r.features] };
}

/**
 * Searches all animal species on iNaturalist. Resolves to [] for queries shorter than 2 characters.
 * Throws OnlineUnavailableError when offline/blocked/failing; rethrows AbortError when `signal` aborts.
 */
export async function searchOnline(query, { signal, locale = 'pt-BR' } = {}) {
  const q = clean(String(query ?? ''), 80);
  if (q.length < 2) return [];
  const loc = /^[a-zA-Z]{2,3}(-[a-zA-Z0-9]{2,8})?$/.test(locale) ? locale : 'pt-BR';
  const key = `${loc}|${norm(q)}`;
  if (searchCache.has(key)) return searchCache.get(key).map(cloneRec);
  const url = `${API}/taxa/autocomplete?q=${encodeURIComponent(q)}&locale=${encodeURIComponent(loc)}&per_page=20&is_active=true&taxon_id=1`;
  let data;
  try {
    data = await getJSON(url, { signal, timeout: SEARCH_TIMEOUT_MS });
  } catch (err) {
    if (err instanceof OnlineUnavailableError) setAvailability(false);
    throw err;
  }
  setAvailability(true);
  const results = Array.isArray(data.results) ? data.results.slice(0, 50) : [];
  const out = [];
  const seen = new Set();
  for (const t of results) {
    let rec = null;
    try {
      rec = taxonToRecord(t);
    } catch {
      rec = null;
    }
    if (rec && !seen.has(rec.id)) {
      seen.add(rec.id);
      out.push(rec);
    }
  }
  searchCache.set(key, out);
  if (searchCache.size > 40) searchCache.delete(searchCache.keys().next().value);
  return out.map(cloneRec);
}

/**
 * Refines an online record using the taxon's full lineage. Never throws: on any failure returns the input.
 */
export async function resolveOnline(record, { signal } = {}) {
  try {
    if (!record || typeof record !== 'object' || !record.online) return record;
    const inatId = posInt(record.inatId);
    if (!inatId) return record;
    if (resolveCache.has(inatId)) return cloneRec(resolveCache.get(inatId));
    const data = await getJSON(`${API}/taxa/${inatId}?locale=pt-BR`, { signal, timeout: RESOLVE_TIMEOUT_MS });
    const t = Array.isArray(data.results) ? data.results[0] : null;
    if (!t || typeof t !== 'object' || posInt(t.id) !== inatId) return record;
    const ancestors = Array.isArray(t.ancestors) ? t.ancestors.slice(0, 60).filter((a) => a && typeof a === 'object') : [];
    const lineage = ancestors.map((a) => clean(a.name, 80)).filter(Boolean);
    const rankOf = (r) => clean((ancestors.find((a) => clean(a.rank, 20) === r) || {}).name, 60);
    const family = rankOf('family');
    const order = rankOf('order');
    // the search result may lack fields (e.g. a stored record); merge with what we know
    const merged = {
      ...t,
      preferred_common_name: clean(t.preferred_common_name, 80) || record.name,
      default_photo: t.default_photo || (record.photo ? { medium_url: record.photo, attribution: record.photoCredit } : null),
    };
    if (!lineage.length) return record;
    const rec = taxonToRecord(merged, { lineage, family, order });
    if (!rec) return record;
    resolveCache.set(inatId, rec);
    if (resolveCache.size > 100) resolveCache.delete(resolveCache.keys().next().value);
    setAvailability(true);
    return cloneRec(rec);
  } catch {
    return record;
  }
}

let availability = null; // { ok, at }
let pending = null;

function setAvailability(ok) {
  availability = { ok, at: Date.now() };
}

/** Quick connectivity check (≈4 s timeout). true is cached for the session; false is re-checked after 30 s. */
export function isOnlineAvailable() {
  if (availability && (availability.ok || Date.now() - availability.at < 30000)) return Promise.resolve(availability.ok);
  if (pending) return pending;
  if (typeof fetch !== 'function') return Promise.resolve(false);
  if (typeof navigator !== 'undefined' && navigator && navigator.onLine === false) {
    setAvailability(false);
    return Promise.resolve(false);
  }
  pending = getJSON(`${API}/taxa/autocomplete?q=onca&per_page=1&taxon_id=1`, { timeout: PING_TIMEOUT_MS })
    .then((d) => Array.isArray(d.results))
    .catch(() => false)
    .then((ok) => {
      setAvailability(ok);
      pending = null;
      return ok;
    });
  return pending;
}

/** Clears caches (tests / settings screen). */
export function resetOnlineCache() {
  availability = null;
  pending = null;
  searchCache.clear();
  resolveCache.clear();
}

// Internal consistency guard: every rule/default must point at real plan variants (cheap, runs once).
for (const v of Object.keys(VARIANT_DEFAULTS)) if (!ALL_VARIANTS.has(v)) throw new Error(`online.js: unknown variant ${v}`);
