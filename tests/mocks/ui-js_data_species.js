// UI test mock of public/js/data/species.js (contract §1/§3): 452 records built from 33 bases × name suffixes.
const B = (id, name, sci, cls, plan, variant, body, belly, accent, eye, pattern, features, size, diet, habitat, region, status, fact, extra = {}) => ({
  id, name, sci, cls, plan, variant, colors: { body, belly, accent, eye }, pattern, features, size, diet, habitat, region,
  nocturnal: false, metabolism: 1, lifespanDays: 21, status, fact, ...extra,
});

const BASES = [
  B('onca-pintada', 'Onça-pintada', 'Panthera onca', 'mammal', 'quadruped', 'feline', '#d9a441', '#f3e2b8', '#3a2a17', '#c9a227', 'rosettes', ['whiskers', 'ears-round', 'tail-long'], 'large', 'carnivore', 'rainforest', 'Américas', 'NT', 'Tem a mordida mais forte entre os felinos das Américas.'),
  B('lobo-guara', 'Lobo-guará', 'Chrysocyon brachyurus', 'mammal', 'quadruped', 'canine', '#c8622a', '#f0c9a0', '#2a1a10', '#d8a030', 'none', ['ears-pointy', 'long-legs', 'tail-bushy'], 'medium', 'omnivore', 'savanna', 'Cerrado', 'NT', 'Adora comer lobeira, a “fruta-do-lobo”.'),
  B('capivara', 'Capivara', 'Hydrochoerus hydrochaeris', 'mammal', 'quadruped', 'rodent', '#9b6b43', '#c69a6d', '#5a3b22', '#2a1a10', 'none', ['ears-round', 'tail-none'], 'medium', 'herbivore', 'wetland', 'América do Sul', 'LC', 'É o maior roedor do mundo.'),
  B('tamandua-bandeira', 'Tamanduá-bandeira', 'Myrmecophaga tridactyla', 'mammal', 'quadruped', 'anteater', '#6f6152', '#d8cdb8', '#1f1a15', '#1a1a1a', 'bands', ['tail-bushy', 'claws'], 'large', 'insectivore', 'savanna', 'América do Sul', 'VU', 'Come até 30 mil formigas por dia.'),
  B('bicho-preguica', 'Bicho-preguiça', 'Bradypus variegatus', 'mammal', 'quadruped', 'sloth', '#a08b6f', '#d6c6a8', '#4a3b2a', '#1a1a1a', 'none', ['claws', 'mask'], 'medium', 'herbivore', 'rainforest', 'América do Sul', 'LC', 'Desce da árvore só uma vez por semana.'),
  B('tucano-toco', 'Tucano-toco', 'Ramphastos toco', 'bird', 'bird', 'toucan', '#1d1d1d', '#ffffff', '#ff8c1a', '#3a7bd5', 'none', ['beak-big'], 'medium', 'frugivore', 'rainforest', 'América do Sul', 'LC', 'O bico enorme ajuda a controlar a temperatura do corpo.'),
  B('arara-azul', 'Arara-azul-grande', 'Anodorhynchus hyacinthinus', 'bird', 'bird', 'parrot', '#2747b8', '#3d63d9', '#ffd23f', '#1a1a1a', 'none', ['beak-hooked', 'tail-long'], 'medium', 'granivore', 'wetland', 'Pantanal', 'VU', 'Quebra cocos duríssimos com o bico.'),
  B('beija-flor', 'Beija-flor-tesoura', 'Eupetomena macroura', 'bird', 'bird', 'hummingbird', '#2f8f6b', '#5fc7a0', '#1f3f8f', '#111111', 'gradient', ['beak-long', 'tail-long'], 'tiny', 'nectarivore', 'forest', 'Brasil', 'LC', 'Bate as asas mais de 50 vezes por segundo.'),
  B('coruja-buraqueira', 'Coruja-buraqueira', 'Athene cunicularia', 'bird', 'bird', 'owl', '#8a6a46', '#e8dcc0', '#4a3622', '#f2c12e', 'speckles', ['big-eyes'], 'small', 'insectivore', 'grassland', 'Américas', 'LC', 'Mora em buracos no chão.', { nocturnal: true }),
  B('pinguim-de-magalhaes', 'Pinguim-de-magalhães', 'Spheniscus magellanicus', 'bird', 'bird', 'penguin', '#1f2430', '#f4f4f4', '#ffffff', '#1a1a1a', 'bands', ['beak-short', 'webbed-feet'], 'small', 'piscivore', 'arctic', 'Patagônia', 'NT', 'Às vezes aparece nas praias do sul do Brasil.'),
  B('boto-cor-de-rosa', 'Boto-cor-de-rosa', 'Inia geoffrensis', 'mammal', 'marine_mammal', 'dolphin', '#f0a3b5', '#f8d3dc', '#c46b80', '#2a1a1a', 'none', ['beak-long'], 'large', 'piscivore', 'river', 'Amazônia', 'EN', 'É o maior golfinho de rio do mundo.'),
  B('baleia-jubarte', 'Baleia-jubarte', 'Megaptera novaeangliae', 'mammal', 'marine_mammal', 'whale', '#34465e', '#dfe6ee', '#1a2433', '#111111', 'none', ['long-fins', 'hump'], 'huge', 'filter', 'ocean', 'Oceanos', 'LC', 'Canta músicas que podem durar horas.'),
  B('tubarao-baleia', 'Tubarão-baleia', 'Rhincodon typus', 'fish', 'fish', 'shark', '#4b6584', '#e8eef5', '#e8eef5', '#111111', 'spots', ['dorsal-fin'], 'huge', 'filter', 'ocean', 'Mares tropicais', 'EN', 'É o maior peixe do mundo.'),
  B('peixe-palhaco', 'Peixe-palhaço', 'Amphiprion ocellaris', 'fish', 'fish', 'generic', '#ff7a1a', '#ffb366', '#ffffff', '#111111', 'stripes', [], 'tiny', 'omnivore', 'reef', 'Indo-Pacífico', 'LC', 'Vive protegido entre os tentáculos das anêmonas.'),
  B('cavalo-marinho', 'Cavalo-marinho', 'Hippocampus reidi', 'fish', 'fish', 'seahorse', '#f2b134', '#f8d98a', '#b97a10', '#111111', 'speckles', ['tail-prehensile'], 'tiny', 'carnivore', 'reef', 'Atlântico', 'NT', 'Quem carrega os ovos é o papai.'),
  B('jabuti-piranga', 'Jabuti-piranga', 'Chelonoidis carbonarius', 'reptile', 'reptile', 'tortoise', '#3b3226', '#d6a33a', '#e0582a', '#111111', 'patches', ['shell'], 'medium', 'herbivore', 'forest', 'América do Sul', 'LC', 'Pode viver mais de 80 anos.'),
  B('jacare-de-papo-amarelo', 'Jacaré-de-papo-amarelo', 'Caiman latirostris', 'reptile', 'reptile', 'crocodile', '#5b6b3a', '#e8d27a', '#2f3a1c', '#d8b030', 'bands', ['spikes', 'tail-long'], 'large', 'carnivore', 'wetland', 'América do Sul', 'LC', 'O papo fica amarelinho na época de reprodução.'),
  B('jiboia', 'Jiboia', 'Boa constrictor', 'reptile', 'reptile', 'snake', '#a08a5a', '#e0d4b0', '#5a3a22', '#c08a20', 'patches', [], 'large', 'carnivore', 'rainforest', 'Américas', 'LC', 'Não tem veneno: abraça a presa.'),
  B('camaleao-pantera', 'Camaleão-pantera', 'Furcifer pardalis', 'reptile', 'reptile', 'chameleon', '#3fb67a', '#a8e0b0', '#ff6b5b', '#ffc83d', 'stripes', ['tail-prehensile', 'crest'], 'small', 'insectivore', 'rainforest', 'Madagascar', 'LC', 'Muda de cor conforme o humor.'),
  B('sapo-cururu', 'Sapo-cururu', 'Rhinella marina', 'amphibian', 'amphibian', 'toad', '#8a7a4a', '#d8c890', '#4a3a1a', '#c8a020', 'speckles', [], 'small', 'insectivore', 'wetland', 'Américas', 'LC', 'Canta alto nas noites de chuva.', { nocturnal: true }),
  B('axolote', 'Axolote', 'Ambystoma mexicanum', 'amphibian', 'amphibian', 'axolotl', '#f7b6c2', '#fbd8de', '#e0607a', '#222222', 'none', ['gills'], 'small', 'carnivore', 'river', 'México', 'CR', 'Consegue regenerar patas inteiras.'),
  B('perereca-de-olhos-vermelhos', 'Perereca-de-olhos-vermelhos', 'Agalychnis callidryas', 'amphibian', 'amphibian', 'frog', '#3fbf5a', '#f2f2c8', '#2a5fbf', '#e8241a', 'none', ['big-eyes'], 'tiny', 'insectivore', 'rainforest', 'América Central', 'LC', 'Assusta predadores abrindo os olhos vermelhos.', { nocturnal: true }),
  B('borboleta-azul', 'Borboleta-azul', 'Morpho helenor', 'insect', 'insect', 'butterfly', '#2a7bff', '#7ab8ff', '#111a33', '#111111', 'gradient', ['antennae'], 'tiny', 'nectarivore', 'rainforest', 'América do Sul', 'LC', 'O azul vem da estrutura das escamas, não de pigmento.'),
  B('joaninha', 'Joaninha-de-sete-pintas', 'Coccinella septempunctata', 'insect', 'insect', 'ladybug', '#e8241a', '#1a1a1a', '#111111', '#111111', 'spots', ['antennae'], 'tiny', 'insectivore', 'grassland', 'Mundo todo', 'LC', 'Come centenas de pulgões por semana.'),
  B('abelha-jatai', 'Abelha-jataí', 'Tetragonisca angustula', 'insect', 'insect', 'bee', '#e8b830', '#f5d878', '#3a2a10', '#111111', 'stripes', ['antennae'], 'tiny', 'nectarivore', 'forest', 'Brasil', 'LC', 'É uma abelha sem ferrão.'),
  B('caranguejo-uca', 'Caranguejo-uçá', 'Ucides cordatus', 'crustacean', 'crustacean', 'crab', '#4a6a8a', '#d8a050', '#2a3a4a', '#111111', 'none', ['pincers'], 'small', 'omnivore', 'wetland', 'Manguezais', 'LC', 'Vive em tocas no manguezal.'),
  B('polvo-comum', 'Polvo-comum', 'Octopus vulgaris', 'mollusk', 'mollusk', 'octopus', '#d0603a', '#f0a080', '#8a3a1a', '#f2c12e', 'speckles', ['tentacles-long'], 'medium', 'carnivore', 'reef', 'Oceanos', 'LC', 'Tem três corações e sangue azul.'),
  B('agua-viva-da-lua', 'Água-viva-da-lua', 'Aurelia aurita', 'cnidarian', 'cnidarian', 'jellyfish', '#c8d8ff', '#e8f0ff', '#8aa0e0', '#5a6ab0', 'none', ['tentacles-long', 'glow'], 'small', 'filter', 'ocean', 'Oceanos', 'LC', 'Não tem cérebro nem coração.'),
  B('estrela-do-mar', 'Estrela-do-mar', 'Asterias rubens', 'echinoderm', 'echinoderm', 'starfish', '#f07a2a', '#f8b070', '#b84a10', '#111111', 'speckles', [], 'small', 'carnivore', 'reef', 'Atlântico', 'LC', 'Se perder um braço, cresce outro.'),
  B('minhoca', 'Minhoca', 'Lumbricus terrestris', 'annelid', 'worm', 'earthworm', '#d88a8a', '#f0b0b0', '#a05050', '#111111', 'rings', [], 'tiny', 'herbivore', 'farm', 'Mundo todo', 'LC', 'Deixa a terra fofinha e fértil.'),
  B('tarantula', 'Tarântula-goliath', 'Theraphosa blondi', 'arachnid', 'arachnid', 'spider', '#5a3a22', '#8a6a4a', '#d8a070', '#111111', 'none', ['fangs'], 'small', 'insectivore', 'rainforest', 'Amazônia', 'LC', 'É uma das maiores aranhas do mundo.', { nocturnal: true }),
  B('elefante-africano', 'Elefante-africano', 'Loxodonta africana', 'mammal', 'quadruped', 'elephant', '#8a8f99', '#a8adb5', '#5a5f69', '#2a1a10', 'none', ['trunk', 'tusks', 'ears-round'], 'huge', 'herbivore', 'savanna', 'África', 'EN', 'Reconhece amigos depois de muitos anos.'),
  B('panda-gigante', 'Panda-gigante', 'Ailuropoda melanoleuca', 'mammal', 'quadruped', 'bear', '#f4f4f4', '#ffffff', '#1a1a1a', '#1a1a1a', 'patches', ['ears-round', 'mask'], 'large', 'herbivore', 'forest', 'China', 'VU', 'Passa até 14 horas por dia comendo bambu.'),
];

const SUFFIXES = ['', ' do Norte', ' do Sul', ' da Mata', ' do Cerrado', ' Dourado', ' Anão', ' Gigante', ' Real', ' Comum', ' Pintado', ' Listrado', ' Escuro', ' Claro'];
const slug = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.max(0, Math.min(255, Math.round(v * f))));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

const list = [];
for (let si = 0; si < SUFFIXES.length; si++) {
  for (const b of BASES) {
    if (list.length >= 452) break;
    const suf = SUFFIXES[si];
    const f = 1 + ((si % 5) - 2) * 0.06;
    list.push({
      ...b,
      id: suf ? `${b.id}-${slug(suf)}` : b.id,
      name: `${b.name}${suf}`,
      sci: suf ? `${b.sci} ${slug(suf).replace(/-/g, '')}` : b.sci,
      colors: suf ? { body: shade(b.colors.body, f), belly: shade(b.colors.belly, f), accent: b.colors.accent, eye: b.colors.eye } : b.colors,
      metabolism: 0.8 + (si % 5) * 0.1,
      lifespanDays: 14 + ((si * 3) % 21),
    });
  }
}
export const SPECIES = list;
const BY_ID = new Map(SPECIES.map((s) => [s.id, s]));
const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function getSpecies(id) { return BY_ID.get(id); }
export function searchSpecies(query, { cls } = {}) {
  const q = norm(query).trim();
  const pool = cls ? SPECIES.filter((s) => s.cls === cls) : SPECIES;
  if (!q) return pool.slice();
  const starts = [];
  const contains = [];
  for (const s of pool) {
    const n = norm(s.name);
    if (n.startsWith(q)) starts.push(s);
    else if (n.includes(q) || norm(s.sci).includes(q) || s.id.includes(q)) contains.push(s);
  }
  return [...starts, ...contains];
}
export function randomSpecies(seed) {
  const n = Number.isFinite(seed) ? Math.abs(Math.floor(seed)) : Math.floor(Math.random() * 1e9);
  return SPECIES[n % SPECIES.length];
}
