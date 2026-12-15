// UI test mock of public/js/data/taxonomy.js (contract §3). Used only when the real file is missing.
export const GROUPS = [
  { id: 'mammal', label: 'Mamíferos' }, { id: 'bird', label: 'Aves' }, { id: 'reptile', label: 'Répteis' },
  { id: 'amphibian', label: 'Anfíbios' }, { id: 'fish', label: 'Peixes' }, { id: 'insect', label: 'Insetos' },
  { id: 'arachnid', label: 'Aracnídeos' }, { id: 'crustacean', label: 'Crustáceos' }, { id: 'mollusk', label: 'Moluscos' },
  { id: 'cnidarian', label: 'Cnidários' }, { id: 'echinoderm', label: 'Equinodermos' }, { id: 'annelid', label: 'Anelídeos' },
  { id: 'other', label: 'Outros' },
];
export const HABITAT_LABELS = {
  savanna: 'Savana', rainforest: 'Floresta tropical', forest: 'Floresta', desert: 'Deserto', arctic: 'Polar',
  ocean: 'Oceano', reef: 'Recife de coral', deepsea: 'Mar profundo', river: 'Rio', wetland: 'Pântano',
  mountain: 'Montanha', grassland: 'Campo', farm: 'Fazenda', cave: 'Caverna', urban: 'Cidade',
};
export const DIET_LABELS = {
  carnivore: 'Carnívoro', herbivore: 'Herbívoro', omnivore: 'Onívoro', insectivore: 'Insetívoro', piscivore: 'Come peixes',
  nectarivore: 'Bebe néctar', frugivore: 'Come frutas', granivore: 'Come sementes', filter: 'Filtrador',
};
export const FOOD_LABELS = {
  meat: { meal: 'Carne fresca', snack: 'Petisco de carne' }, fish: { meal: 'Peixe fresco', snack: 'Peixinho crocante' },
  plants: { meal: 'Folhas fresquinhas', snack: 'Broto docinho' }, seeds: { meal: 'Sementes', snack: 'Grão especial' },
  fruit: { meal: 'Fruta madura', snack: 'Frutinha doce' }, insects: { meal: 'Insetos crocantes', snack: 'Larva suculenta' },
  nectar: { meal: 'Néctar', snack: 'Gota de mel' }, plankton: { meal: 'Plâncton', snack: 'Krill' },
};
export const IUCN_LABELS = {
  LC: 'Pouco preocupante', NT: 'Quase ameaçada', VU: 'Vulnerável', EN: 'Em perigo', CR: 'Criticamente em perigo',
  EW: 'Extinta na natureza', DD: 'Dados insuficientes', NE: 'Não avaliada',
};
export const SIZE_LABELS = { tiny: 'Minúsculo', small: 'Pequeno', medium: 'Médio', large: 'Grande', huge: 'Enorme' };
