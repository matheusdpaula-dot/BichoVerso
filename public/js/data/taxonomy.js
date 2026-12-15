// BichoVerso — pt-BR labels for the species vocabulary defined in plans.js.
// OWNED BY: A2 (species). Pure ES module, no DOM.

/** Animal groups in display order; ids = CLASSES (plans.js). */
export const GROUPS = [
  { id: 'mammal', label: 'Mamíferos' },
  { id: 'bird', label: 'Aves' },
  { id: 'reptile', label: 'Répteis' },
  { id: 'amphibian', label: 'Anfíbios' },
  { id: 'fish', label: 'Peixes' },
  { id: 'insect', label: 'Insetos' },
  { id: 'arachnid', label: 'Aracnídeos' },
  { id: 'crustacean', label: 'Crustáceos' },
  { id: 'mollusk', label: 'Moluscos' },
  { id: 'cnidarian', label: 'Cnidários' },
  { id: 'echinoderm', label: 'Equinodermos' },
  { id: 'annelid', label: 'Anelídeos' },
  { id: 'other', label: 'Outros' },
];

/** Singular label per group (e.g. for "Grupo: Mamífero"). */
export const GROUP_SINGULAR = {
  mammal: 'Mamífero', bird: 'Ave', reptile: 'Réptil', amphibian: 'Anfíbio', fish: 'Peixe', insect: 'Inseto',
  arachnid: 'Aracnídeo', crustacean: 'Crustáceo', mollusk: 'Molusco', cnidarian: 'Cnidário',
  echinoderm: 'Equinodermo', annelid: 'Anelídeo', other: 'Outro',
};

export const HABITAT_LABELS = {
  savanna: 'Savana',
  rainforest: 'Floresta tropical',
  forest: 'Floresta',
  desert: 'Deserto',
  arctic: 'Polar',
  ocean: 'Oceano',
  reef: 'Recife de coral',
  deepsea: 'Mar profundo',
  river: 'Rio',
  wetland: 'Áreas alagadas',
  mountain: 'Montanha',
  grassland: 'Campo',
  farm: 'Fazenda',
  cave: 'Caverna',
  urban: 'Cidade',
};

export const DIET_LABELS = {
  carnivore: 'Carnívoro',
  herbivore: 'Herbívoro',
  omnivore: 'Onívoro',
  insectivore: 'Insetívoro',
  piscivore: 'Piscívoro (come peixes)',
  nectarivore: 'Nectarívoro (bebe néctar)',
  frugivore: 'Frugívoro (come frutas)',
  granivore: 'Granívoro (come sementes)',
  filter: 'Filtrador',
};

/** Food names per FOODS key (plans.js DIET_FOOD maps diet → food). */
export const FOOD_LABELS = {
  meat: { meal: 'Carne fresca', snack: 'Petisco de carne' },
  fish: { meal: 'Peixe fresco', snack: 'Peixinho crocante' },
  plants: { meal: 'Folhas fresquinhas', snack: 'Broto docinho' },
  seeds: { meal: 'Mistura de sementes', snack: 'Grão especial' },
  fruit: { meal: 'Fruta madura', snack: 'Frutinha doce' },
  insects: { meal: 'Insetos crocantes', snack: 'Larva suculenta' },
  nectar: { meal: 'Néctar fresquinho', snack: 'Gota de mel' },
  plankton: { meal: 'Plâncton', snack: 'Krill' },
};

export const IUCN_LABELS = {
  LC: 'Pouco preocupante',
  NT: 'Quase ameaçada',
  VU: 'Vulnerável',
  EN: 'Em perigo',
  CR: 'Criticamente em perigo',
  EW: 'Extinta na natureza',
  DD: 'Dados insuficientes',
  NE: 'Não avaliada',
};

/** Short IUCN descriptions for tooltips/encyclopedia. */
export const IUCN_DESCRIPTIONS = {
  LC: 'Espécie comum, sem risco imediato de extinção.',
  NT: 'Pode ficar ameaçada em breve se nada mudar.',
  VU: 'Corre alto risco de extinção na natureza.',
  EN: 'Corre risco muito alto de extinção na natureza.',
  CR: 'Corre risco extremamente alto de extinção.',
  EW: 'Só sobrevive em cativeiro ou fora de sua área natural.',
  DD: 'Ainda não há dados suficientes para avaliar.',
  NE: 'Ainda não foi avaliada (animais domésticos entram aqui).',
};

export const SIZE_LABELS = {
  tiny: 'Minúsculo',
  small: 'Pequeno',
  medium: 'Médio',
  large: 'Grande',
  huge: 'Enorme',
};

/** Body plans and variants in pt-BR (handy for the encyclopedia / debugging). */
export const PLAN_LABELS = {
  quadruped: 'Quadrúpede',
  primate: 'Primata',
  hopper: 'Saltador',
  bat: 'Morcego',
  bird: 'Ave',
  marine_mammal: 'Mamífero marinho',
  fish: 'Peixe',
  reptile: 'Réptil',
  amphibian: 'Anfíbio',
  insect: 'Inseto',
  arachnid: 'Aracnídeo',
  crustacean: 'Crustáceo',
  mollusk: 'Molusco',
  cnidarian: 'Cnidário',
  echinoderm: 'Equinodermo',
  worm: 'Verme',
};

export const VARIANT_LABELS = {
  feline: 'Felino', canine: 'Canino', bovine: 'Bovino', equine: 'Equino', deer: 'Cervo', pig: 'Suíno',
  rodent: 'Roedor', rabbit: 'Coelho', bear: 'Urso', elephant: 'Elefante', giraffe: 'Girafa', rhino: 'Rinoceronte',
  hippo: 'Hipopótamo', anteater: 'Tamanduá', sloth: 'Preguiça', armadillo: 'Tatu', hedgehog: 'Ouriço',
  mustelid: 'Mustelídeo', raccoon: 'Procionídeo', camel: 'Camelídeo', marsupial: 'Marsupial',
  monkey: 'Macaco', ape: 'Grande primata', lemur: 'Lêmure', kangaroo: 'Canguru', bat: 'Morcego',
  songbird: 'Passarinho', raptor: 'Ave de rapina', owl: 'Coruja', parrot: 'Papagaio', waterfowl: 'Ave aquática',
  wader: 'Pernalta', penguin: 'Pinguim', ratite: 'Ave corredora', gamebird: 'Galiforme', hummingbird: 'Beija-flor',
  toucan: 'Tucano', seabird: 'Ave marinha',
  whale: 'Baleia', dolphin: 'Golfinho', seal: 'Foca', walrus: 'Morsa', manatee: 'Peixe-boi',
  generic: 'Peixe', streamlined: 'Peixe veloz', shark: 'Tubarão', eel: 'Enguia', ray: 'Raia', puffer: 'Baiacu',
  seahorse: 'Cavalo-marinho', angler: 'Peixe-diabo',
  lizard: 'Lagarto', chameleon: 'Camaleão', snake: 'Serpente', turtle: 'Tartaruga', tortoise: 'Jabuti',
  crocodile: 'Crocodiliano',
  frog: 'Rã/perereca', toad: 'Sapo', salamander: 'Salamandra', axolotl: 'Axolote',
  beetle: 'Besouro', ladybug: 'Joaninha', butterfly: 'Borboleta', moth: 'Mariposa', bee: 'Abelha', ant: 'Formiga',
  dragonfly: 'Libélula', mantis: 'Louva-a-deus', grasshopper: 'Gafanhoto',
  spider: 'Aranha', scorpion: 'Escorpião', crab: 'Caranguejo', lobster: 'Lagosta', shrimp: 'Camarão',
  snail: 'Caracol', octopus: 'Polvo', squid: 'Lula', bivalve: 'Bivalve', jellyfish: 'Água-viva',
  anemone: 'Anêmona', starfish: 'Estrela-do-mar', urchin: 'Ouriço-do-mar', earthworm: 'Minhoca',
};

/** Pattern names in pt-BR. */
export const PATTERN_LABELS = {
  none: 'Liso', spots: 'Pintas', stripes: 'Listras', rosettes: 'Rosetas', patches: 'Manchas', bands: 'Faixas',
  speckles: 'Pintinhas', scales: 'Escamas', rings: 'Anéis', gradient: 'Degradê',
};
