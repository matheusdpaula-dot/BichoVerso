// BichoVerso — shared vocabulary between the species catalog (data/) and the renderer (render/).
// OWNED BY: integrator. Agents must NOT edit this file; if you need a new value, tell the integrator in your final report.
// Pure ES module, no DOM: imported by browser and by Node (server/tests).

/** Body plans and their variants. Every species record must use one plan + one variant from here. */
export const PLANS = {
  quadruped: {
    label: 'Quadrúpede',
    variants: [
      'feline', 'canine', 'bovine', 'equine', 'deer', 'pig', 'rodent', 'rabbit', 'bear',
      'elephant', 'giraffe', 'rhino', 'hippo', 'anteater', 'sloth', 'armadillo', 'hedgehog',
      'mustelid', 'raccoon', 'camel', 'marsupial',
    ],
  },
  primate: { label: 'Primata', variants: ['monkey', 'ape', 'lemur'] },
  hopper: { label: 'Saltador', variants: ['kangaroo'] },
  bat: { label: 'Morcego', variants: ['bat'] },
  bird: {
    label: 'Ave',
    variants: [
      'songbird', 'raptor', 'owl', 'parrot', 'waterfowl', 'wader', 'penguin', 'ratite',
      'gamebird', 'hummingbird', 'toucan', 'seabird',
    ],
  },
  marine_mammal: { label: 'Mamífero marinho', variants: ['whale', 'dolphin', 'seal', 'walrus', 'manatee'] },
  fish: { label: 'Peixe', variants: ['generic', 'streamlined', 'shark', 'eel', 'ray', 'puffer', 'seahorse', 'angler'] },
  reptile: { label: 'Réptil', variants: ['lizard', 'chameleon', 'snake', 'turtle', 'tortoise', 'crocodile'] },
  amphibian: { label: 'Anfíbio', variants: ['frog', 'toad', 'salamander', 'axolotl'] },
  insect: {
    label: 'Inseto',
    variants: ['beetle', 'ladybug', 'butterfly', 'moth', 'bee', 'ant', 'dragonfly', 'mantis', 'grasshopper'],
  },
  arachnid: { label: 'Aracnídeo', variants: ['spider', 'scorpion'] },
  crustacean: { label: 'Crustáceo', variants: ['crab', 'lobster', 'shrimp'] },
  mollusk: { label: 'Molusco', variants: ['snail', 'octopus', 'squid', 'bivalve'] },
  cnidarian: { label: 'Cnidário', variants: ['jellyfish', 'anemone'] },
  echinoderm: { label: 'Equinoderma', variants: ['starfish', 'urchin'] },
  worm: { label: 'Verme', variants: ['earthworm'] },
};

/**
 * Optional decorations. The renderer draws each one where it makes sense for the plan
 * and silently ignores the rest. Species may list any subset.
 */
export const FEATURES = {
  // head
  mane: 'Juba (leão, cavalo)',
  horns: 'Chifres curvos (boi, cabra, antílope)',
  antlers: 'Galhada ramificada (cervo, alce)',
  'horn-nose': 'Chifre no focinho (rinoceronte)',
  tusks: 'Presas (elefante, javali, morsa, narval*)',
  trunk: 'Tromba (elefante, anta)',
  whiskers: 'Bigodes',
  mask: 'Máscara facial escura (guaxinim, panda, texugo)',
  beard: 'Barbicha (bode)',
  crest: 'Crista/topete (cacatua, iguana, galo, poupa)',
  wattle: 'Barbela (galo, peru)',
  'big-eyes': 'Olhos enormes (társio, lêmure, coruja)',
  fangs: 'Dentes/presas à mostra',
  gills: 'Brânquias externas (axolote)',
  antennae: 'Antenas (insetos, crustáceos, lesmas)',
  frill: 'Gola em volta do pescoço (lagarto-de-gola)',
  // ears
  'ears-long': 'Orelhas longas (coelho, lebre, feneco)',
  'ears-round': 'Orelhas redondas (urso, rato, panda)',
  'ears-pointy': 'Orelhas pontudas (raposa, gato, lince)',
  'ears-tufted': 'Orelhas com tufo (lince, caracal, esquilo)',
  'ears-none': 'Sem orelhas visíveis',
  // body
  'long-neck': 'Pescoço longo',
  hump: 'Corcova (camelo, zebu, baleia-jubarte)',
  spikes: 'Espinhos/cristas dorsais (iguana, crocodilo)',
  quills: 'Espinhos pelo corpo (porco-espinho, ouriço)',
  shell: 'Casco ou concha (tartaruga, tatu, caracol)',
  pouch: 'Bolsa marsupial',
  fluffy: 'Pelagem/penugem muito felpuda',
  'long-legs': 'Pernas muito longas',
  'webbed-feet': 'Pés com membranas',
  claws: 'Garras grandes',
  pincers: 'Pinças (caranguejo, escorpião)',
  stinger: 'Ferrão (abelha, escorpião, arraia)',
  glow: 'Bioluminescência (vagalume, peixe-diabo, água-viva)',
  'tentacles-long': 'Tentáculos longos',
  // tail
  'tail-long': 'Cauda longa',
  'tail-short': 'Cauda curta',
  'tail-bushy': 'Cauda peluda (raposa, esquilo)',
  'tail-tuft': 'Tufo na ponta da cauda (leão, boi)',
  'tail-fan': 'Cauda em leque (pavão, peru)',
  'tail-prehensile': 'Cauda preênsil enrolada (macaco-aranha, camaleão)',
  'tail-flat': 'Cauda achatada (castor, ornitorrinco)',
  'tail-none': 'Sem cauda',
  // fins
  'dorsal-fin': 'Nadadeira dorsal destacada',
  'long-fins': 'Nadadeiras longas/véu (peixe-beta, jubarte)',
  // beak (birds, platypus, turtles)
  'beak-hooked': 'Bico curvo (águia, papagaio)',
  'beak-long': 'Bico longo e fino (beija-flor, garça, kiwi)',
  'beak-big': 'Bico enorme (tucano, calau, pelicano)',
  'beak-flat': 'Bico achatado (pato, ornitorrinco)',
  'beak-short': 'Bico curto (pardal, pinguim)',
};

/** Coat/skin pattern; drawn with colors.accent. */
export const PATTERNS = ['none', 'spots', 'stripes', 'rosettes', 'patches', 'bands', 'speckles', 'scales', 'rings', 'gradient'];

export const SIZES = ['tiny', 'small', 'medium', 'large', 'huge'];

export const CLASSES = [
  'mammal', 'bird', 'reptile', 'amphibian', 'fish', 'insect', 'arachnid', 'crustacean',
  'mollusk', 'cnidarian', 'echinoderm', 'annelid', 'other',
];

export const DIETS = ['carnivore', 'herbivore', 'omnivore', 'insectivore', 'piscivore', 'nectarivore', 'frugivore', 'granivore', 'filter'];

/** Food item drawn by the renderer / named by the UI for each diet. */
export const DIET_FOOD = {
  carnivore: 'meat',
  herbivore: 'plants',
  omnivore: 'fruit',
  insectivore: 'insects',
  piscivore: 'fish',
  nectarivore: 'nectar',
  frugivore: 'fruit',
  granivore: 'seeds',
  filter: 'plankton',
};
export const FOODS = ['meat', 'fish', 'plants', 'seeds', 'fruit', 'insects', 'nectar', 'plankton'];

export const HABITATS = [
  'savanna', 'rainforest', 'forest', 'desert', 'arctic', 'ocean', 'reef', 'deepsea', 'river',
  'wetland', 'mountain', 'grassland', 'farm', 'cave', 'urban',
];

export const IUCN = ['LC', 'NT', 'VU', 'EN', 'CR', 'EW', 'DD', 'NE'];

export const STAGES = ['egg', 'baby', 'child', 'adult', 'elder'];

const WATER_HABITATS = new Set(['ocean', 'reef', 'deepsea', 'river']);
const SWIMMER_PLANS = new Set(['fish', 'marine_mammal', 'cnidarian']);

/** True when the animal lives fully in water (drawn underwater; "dar água" becomes "trocar a água"). */
export function isAquatic(species) {
  if (!species) return false;
  if (SWIMMER_PLANS.has(species.plan)) return true;
  if (species.plan === 'mollusk' && (species.variant === 'octopus' || species.variant === 'squid' || species.variant === 'bivalve')) return true;
  if (species.plan === 'echinoderm') return true;
  if (species.plan === 'crustacean' && WATER_HABITATS.has(species.habitat)) return true;
  if (species.plan === 'amphibian' && species.variant === 'axolotl') return true;
  return false;
}

/** True when the animal should float/swim in the scene instead of standing on the ground. */
export function isSwimmer(species) {
  if (!species) return false;
  if (SWIMMER_PLANS.has(species.plan)) return species.variant !== 'seal' && species.variant !== 'walrus' ? true : WATER_HABITATS.has(species.habitat);
  if (species.plan === 'mollusk') return species.variant === 'octopus' || species.variant === 'squid';
  if (species.plan === 'amphibian') return species.variant === 'axolotl';
  return false;
}

/** True when the animal flies (drawn hovering when idle). */
export function isFlyer(species) {
  if (!species) return false;
  if (species.plan === 'bat') return true;
  if (species.plan === 'bird') return species.variant === 'hummingbird';
  if (species.plan === 'insect') return ['butterfly', 'moth', 'bee', 'dragonfly'].includes(species.variant);
  return false;
}
