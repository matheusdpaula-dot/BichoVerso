// BichoVerso — pt-BR texts for simulation events, actions, stat labels and needs.
// OWNED BY: A1 (core). Pure ES module, no DOM, no randomness: variations are chosen
// deterministically from the event's virtual time so the server and the app agree.

import { isAquatic, DIET_FOOD } from '../data/plans.js';

export const STAT_LABELS = {
  hunger: 'Fome',
  thirst: 'Sede',
  happiness: 'Alegria',
  health: 'Saúde',
  energy: 'Energia',
  hygiene: 'Higiene',
};

export const ACTION_LABELS = {
  feed: 'Alimentar',
  snack: 'Petisco',
  water: 'Dar água',
  medicate: 'Remédio',
  play: 'Brincar',
  clean: 'Limpar',
  sleep: 'Dormir',
  wake: 'Acordar',
  pet: 'Carinho',
};

/** Stat label adapted to the species ("Água limpa" instead of "Sede" for aquatic animals). */
export function statLabel(key, species) {
  if (key === 'thirst' && isAquatic(species)) return 'Água limpa';
  return STAT_LABELS[key] || key;
}

/** Action button label adapted to the species ("Trocar água" for aquatic animals). */
export function actionLabel(action, species) {
  if (action === 'water' && isAquatic(species)) return 'Trocar água';
  return ACTION_LABELS[action] || action;
}

/** Illness names (stored in PetState.illness). `art` = indefinite article, `de` = contracted "de + article". */
export const ILLNESSES = [
  { name: 'resfriado', art: 'um', de: 'do' },
  { name: 'dor de barriga', art: 'uma', de: 'da' },
  { name: 'virose', art: 'uma', de: 'da' },
  { name: 'febre', art: 'uma', de: 'da' },
  { name: 'gripe', art: 'uma', de: 'da' },
  { name: 'verminose', art: 'uma', de: 'da' },
  { name: 'alergia', art: 'uma', de: 'da' },
  { name: 'indigestão', art: 'uma', de: 'da' },
];
export const AQUATIC_ILLNESSES = [
  { name: 'doença dos pontos brancos', art: 'a', de: 'da' },
  { name: 'infecção por fungos', art: 'uma', de: 'da' },
  { name: 'virose', art: 'uma', de: 'da' },
  { name: 'inflamação', art: 'uma', de: 'da' },
  { name: 'indigestão', art: 'uma', de: 'da' },
];
const ILLNESS_BY_NAME = new Map([...ILLNESSES, ...AQUATIC_ILLNESSES].map((i) => [i.name, i]));
function illnessInfo(name) {
  return ILLNESS_BY_NAME.get(name) || { name: name || 'doença', art: 'uma', de: 'da' };
}

/** Food per diet food key (keys = FOODS in plans.js). */
export const FOOD_TEXT = {
  meat: { meal: 'uma carne fresca', snack: 'um ossinho de petisco', emoji: '🍖' },
  fish: { meal: 'um peixe fresquinho', snack: 'um peixinho crocante', emoji: '🐟' },
  plants: { meal: 'folhas fresquinhas', snack: 'um broto docinho', emoji: '🌿' },
  seeds: { meal: 'um punhado de sementes', snack: 'um grão especial', emoji: '🌾' },
  fruit: { meal: 'uma fruta madura', snack: 'uma frutinha doce', emoji: '🍎' },
  insects: { meal: 'uns insetos crocantes', snack: 'uma larva suculenta', emoji: '🦗' },
  nectar: { meal: 'um pouco de néctar', snack: 'uma gota de mel', emoji: '🌺' },
  plankton: { meal: 'uma porção de plâncton', snack: 'um krill saboroso', emoji: '🦐' },
};
export function foodFor(species) {
  const key = (species && DIET_FOOD[species.diet]) || 'fruit';
  return FOOD_TEXT[key] || FOOD_TEXT.fruit;
}

const HABITAT_HOME = {
  savanna: 'na savana', rainforest: 'na floresta tropical', forest: 'na floresta', desert: 'no deserto',
  arctic: 'no gelo do Ártico', ocean: 'no oceano', reef: 'no recife de coral', deepsea: 'nas profundezas do mar',
  river: 'no rio', wetland: 'nas áreas alagadas', mountain: 'nas montanhas', grassland: 'nos campos abertos',
  farm: 'num santuário cheio de espaço', cave: 'nas cavernas', urban: 'pelos parques da cidade',
};

// ---------------------------------------------------------------------------------------------
// Grammar helpers (pet names are proper nouns: texts avoid adjectives that need gender agreement)

const FEM_WORDS = new Set(['lebre', 'serpente', 'ave', 'perdiz', 'codorniz', 'cascavel', 'sucuri', 'rã', 'jaçanã', 'tênia', 'mãe', 'hidra', 'larva', 'lombriga']);
const MASC_WORDS = new Set(['panda', 'gorila', 'coala', 'puma', 'impala', 'dia', 'mapinguari', 'boa-constritora']);
const MASC_COMPOUND = /^(beija|pica|louva|bem|guarda|tira|quebra|bate|cata|papa|lava|chupa|come|mata|rasga|serra|espanta|pega|limpa|joão|maria)-/;

/** Grammatical gender of the species common name: 'f' or 'm' (heuristic; species.gender overrides). */
export function speciesGender(species) {
  if (species && (species.gender === 'f' || species.gender === 'm')) return species.gender;
  const n = String((species && species.name) || '').toLowerCase().trim();
  if (!n) return 'm';
  if (MASC_COMPOUND.test(n)) return 'm';
  const first = n.split(/[\s-]+/)[0];
  if (FEM_WORDS.has(first)) return 'f';
  if (MASC_WORDS.has(first)) return 'm';
  if (first.endsWith('a') || first.endsWith('ã') || first.endsWith('ção')) return 'f';
  return 'm';
}

/** Species name ready to be used mid-sentence ("onça-pintada"; scientific names keep capitals). */
export function speciesNoun(species) {
  const name = String((species && species.name) || '').trim();
  if (!name) return 'bichinho';
  if (species.sci && name === species.sci) return name;
  if (/[\s-][A-ZÀ-Ý]/.test(name)) return name;
  return name.charAt(0).toLowerCase() + name.slice(1);
}

function cap(str) {
  return str ? str.charAt(0).toUpperCase() + str.slice(1) : str;
}

function strHash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Deterministic choice among variants (no Math.random). */
function pick(list, n, salt) {
  if (list.length === 1) return list[0];
  let h = Math.imul((Math.floor(n) | 0) ^ strHash(salt), 0x9e3779b1);
  h ^= h >>> 15;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  return list[(h >>> 0) % list.length];
}

function ctxOf(pet, species) {
  const g = speciesGender(species);
  const f = g === 'f';
  return {
    name: (pet && String(pet.name || '').trim()) || 'Seu bichinho',
    sp: speciesNoun(species),
    seu: f ? 'sua' : 'seu',
    Seu: f ? 'Sua' : 'Seu',
    um: f ? 'uma' : 'um',
    aq: isAquatic(species),
    food: foodFor(species),
    species: species || {},
    pet: pet || {},
  };
}

/** Short human text for a virtual duration ("3 h", "1 dia e 4 h", "12 dias"). */
export function durationText(ms) {
  const totalMin = Math.max(0, Math.floor(ms / 60000));
  if (totalMin < 60) return `${totalMin} min`;
  const totalH = Math.floor(totalMin / 60);
  if (totalH < 24) return `${totalH} h`;
  const d = Math.floor(totalH / 24);
  const h = totalH % 24;
  const dTxt = d === 1 ? '1 dia' : `${d} dias`;
  if (d >= 10 || h === 0) return dTxt;
  return `${dTxt} e ${h} h`;
}

// ---------------------------------------------------------------------------------------------
// Events

const STAGE_TEXT = {
  child: ['Virou uma criança curiosa e cheia de energia. Agora quer explorar tudo!', 'Já não é mais um bebê: chegou a fase de explorar e aprender.'],
  adult: ['Chegou à fase adulta, com muita saúde graças aos seus cuidados.', 'A fase adulta chegou! Todo esse carinho valeu a pena.'],
  elder: ['Entrou na melhor idade: mais calma, mais sabedoria e muitas histórias para contar.', 'Agora vive a fase mais sábia da vida. Capriche nos cuidados!'],
};

const EVENT_TEXT = {
  hatched: (c, ev) => ({
    title: `🐣 ${c.name} nasceu!`,
    body: pick([
      `${cap(c.um)} ${c.sp} saiu do ovo e já está olhando para você. Dê as boas-vindas com carinho e comida!`,
      `A casca quebrou e ${c.um} ${c.sp} chegou ao mundo. Que tal começar com ${c.food.meal}?`,
    ], ev.vAt / 60000, 'hatched'),
  }),
  grew: (c, ev) => {
    const st = (ev.data && ev.data.stage) || 'adult';
    const list = STAGE_TEXT[st] || STAGE_TEXT.adult;
    return { title: `🌱 ${c.name} cresceu!`, body: pick(list, ev.vAt / 60000, 'grew') };
  },
  hungry: (c, ev) => ({
    title: `${c.food.emoji} ${c.name} está com fome`,
    body: pick([
      `${c.Seu} ${c.sp} não come há horas. Que tal ${c.food.meal}?`,
      `A barriga de ${c.name} está roncando. Hora de servir ${c.food.meal}!`,
      `${c.name} está procurando comida por todo canto. ${cap(c.food.meal)} cairia muito bem agora.`,
    ], ev.vAt / 60000, 'hungry'),
  }),
  starving: (c, ev) => ({
    title: `⚠️ ${c.name} está morrendo de fome!`,
    body: pick([
      `A barriga está vazia e a saúde já vai começar a cair. Alimente ${c.seu} ${c.sp} agora!`,
      `Faz tempo demais sem comer. Corra e ofereça ${c.food.meal} para ${c.name}!`,
    ], ev.vAt / 60000, 'starving'),
  }),
  thirsty: (c, ev) => (c.aq
    ? {
      title: `💧 A água de ${c.name} está suja`,
      body: pick([
        `A água do aquário está ficando turva. Hora de trocar a água!`,
        `${c.Seu} ${c.sp} está nadando numa água meio suja. Que tal trocar a água?`,
      ], ev.vAt / 60000, 'thirsty-aq'),
    }
    : {
      title: `💧 ${c.name} está com sede`,
      body: pick([
        `${c.Seu} ${c.sp} está com a boca seca. Um pouco de água fresca cairia muito bem!`,
        `Já faz um tempo desde o último gole. Hora de encher o pote de água!`,
        `${c.name} está procurando água por todo lado. Que tal dar um pouco?`,
      ], ev.vAt / 60000, 'thirsty'),
    }),
  parched: (c, ev) => (c.aq
    ? {
      title: `🚱 Água do aquário muito suja!`,
      body: `${c.name} mal consegue respirar nessa água. Troque a água agora, antes que a saúde piore!`,
    }
    : {
      title: `🚱 ${c.name} precisa de água urgente!`,
      body: pick([
        `Sem água a saúde cai rápido. Dê água para ${c.seu} ${c.sp} agora!`,
        `${c.name} está quase desidratando. Corra e encha o pote de água!`,
      ], ev.vAt / 60000, 'parched'),
    }),
  bored: (c, ev) => ({
    title: `🎾 ${c.name} quer brincar`,
    body: pick([
      `Faz tempo que ninguém brinca. Um pouco de diversão e carinho vão animar ${c.seu} ${c.sp}.`,
      `${c.name} está triste e sem nada para fazer. Que tal uma partida rápida?`,
    ], ev.vAt / 60000, 'bored'),
  }),
  tired: (c) => ({
    title: `😪 ${c.name} está com sono`,
    body: `A energia está acabando. Que tal colocar ${c.name} para tirar uma soneca?`,
  }),
  dirty: (c, ev) => {
    const poops = (ev.data && ev.data.poops) || 0;
    return {
      title: `🧼 ${c.name} precisa de uma limpeza`,
      body: poops >= 3
        ? `Tem cocô acumulado por todo lado (${poops}). Limpe antes que vire doença!`
        : (c.aq ? `O aquário está sujo e a higiene está baixa. Sujeira demais pode deixar ${c.name} doente.`
          : `A higiene está baixa. Sujeira demais pode deixar ${c.name} doente.`),
    };
  },
  pooped: (c, ev) => {
    const n = (ev.data && ev.data.poops) || 1;
    return {
      title: `💩 ${c.name} fez cocô`,
      body: n <= 1 ? 'Nada de mais, mas não esqueça de limpar.' : `Já são ${n} cocôs por aí. Uma limpeza viria bem!`,
    };
  },
  fell_asleep: (c, ev) => {
    const r = ev.data && ev.data.reason;
    if (r === 'tired') return { title: `😴 ${c.name} apagou de cansaço`, body: 'Ficou sem energia e caiu no sono. Deixe descansar um pouco.' };
    if (r === 'manual') return { title: `😴 ${c.name} foi dormir`, body: 'Uma soneca para recarregar as energias.' };
    return {
      title: `😴 ${c.name} dormiu`,
      body: c.species.nocturnal ? 'O dia chegou e é hora de descansar até o fim da tarde.' : 'Boa noite! Hora de descansar até amanhã.',
    };
  },
  woke_up: (c, ev) => {
    const r = ev.data && ev.data.reason;
    if (r === 'night') {
      return c.species.nocturnal
        ? { title: `🌙 ${c.name} acordou!`, body: pick([`O sol está se pondo e é hora de agir. Que tal ${c.food.meal}?`, 'A noite vai começar! Hora de comer, beber e brincar.'], ev.vAt / 60000, 'wake-n') }
        : { title: `☀️ ${c.name} acordou!`, body: pick([`Bom dia! Depois de uma noite de sono, nada como ${c.food.meal} no café da manhã.`, c.aq ? 'Bom dia! Hora de comer, conferir a água do aquário e brincar um pouco.' : 'Bom dia! Hora de comer, beber água e brincar um pouco.'], ev.vAt / 60000, 'wake-d') };
    }
    return { title: `☀️ ${c.name} acordou`, body: 'Descansou bem e está com a energia renovada.' };
  },
  sick: (c, ev) => {
    const ill = illnessInfo((ev.data && ev.data.illness) || c.pet.illness);
    return {
      title: `🤒 ${c.name} está doente`,
      body: pick([
        `Parece ${ill.art} ${ill.name}. Dê remédio o quanto antes!`,
        `${c.Seu} ${c.sp} pegou ${ill.art} ${ill.name}. Um remédio vai ajudar a sarar.`,
      ], ev.vAt / 60000, 'sick'),
    };
  },
  critical: (c) => ({
    title: `🚨 ${c.name} está em estado crítico!`,
    body: `A saúde está muito baixa. Cuide agora: comida, ${c.aq ? 'água limpa' : 'água'}, remédio e carinho.`,
  }),
  recovered: (c, ev) => {
    const ill = illnessInfo(ev.data && ev.data.illness);
    return { title: `💚 ${c.name} se recuperou!`, body: `Adeus, ${ill.name}! O remédio fez efeito e a saúde está voltando.` };
  },
  died: (c, ev) => {
    const cause = (ev.data && ev.data.cause) || c.pet.causeOfDeath || 'falta de cuidados';
    const age = ev.data && ev.data.ageMs != null ? ` Viveu ${durationText(ev.data.ageMs)}.` : '';
    return {
      title: `🕊️ ${c.name} partiu`,
      body: `${c.name} não resistiu. Causa: ${cause}.${age} Você pode chocar um novo ovo quando quiser.`,
    };
  },
  graduated: (c, ev) => {
    const days = ev.data && ev.data.ageMs != null ? Math.round(ev.data.ageMs / 86400000) : null;
    const home = HABITAT_HOME[c.species.habitat] || 'na natureza';
    const reserve = c.species.habitat === 'farm' || c.species.habitat === 'urban';
    return {
      title: reserve ? `🌿 ${c.name} foi para a reserva!` : `🌿 ${c.name} voltou para a natureza!`,
      body: `${days ? `Depois de ${days} dias de cuidados, ` : ''}chegou a hora de viver livre ${home}. Obrigado por cuidar tão bem! 💚`,
    };
  },
};

/** pt-BR title/body for a sim event. `pet` = PetState (for name), `species` = species record. */
export function eventText(event, pet, species) {
  const fn = EVENT_TEXT[event && event.type];
  const c = ctxOf(pet, species);
  if (!fn) return { title: c.name, body: '' };
  return fn(c, event);
}

// ---------------------------------------------------------------------------------------------
// Actions

const ACTION_TEXT = {
  feed: {
    ok: (c, d) => pick([`${c.name} comeu ${c.food.meal} com vontade! 😋`, `Nhac! ${c.name} adorou ${c.food.meal}.`, `${c.name} limpou o prato. Que fome!`], d.n, 'feed'),
    full: (c) => `${c.name} está de barriga cheia e recusou a comida.`,
  },
  snack: {
    ok: (c, d) => pick([`${c.name} adorou ${c.food.snack}! 🤤`, `Que delícia! ${c.name} pulou de alegria com ${c.food.snack}.`], d.n, 'snack'),
    tooMany: (c) => `${c.name} comeu o petisco, mas petisco demais faz mal à saúde!`,
    full: (c) => `Não cabe nem mais um petisco na barriga de ${c.name}.`,
  },
  water: {
    ok: (c, d) => (c.aq
      ? pick([`Água trocada! ${c.name} está nadando na água limpinha. 💧`, `Aquário de água nova! ${c.name} adorou.`], d.n, 'water-aq')
      : pick([`${c.name} bebeu água fresquinha. 💧`, `Glub, glub! ${c.name} matou a sede.`], d.n, 'water')),
    notThirsty: (c) => `${c.name} não está com sede agora.`,
    cleanAlready: () => 'A água do aquário já está limpinha.',
  },
  medicate: {
    cured: (c, d) => `${c.name} tomou o remédio e se recuperou ${illnessInfo(d.illness).de} ${illnessInfo(d.illness).name}! 💚`,
    dose: (c, d) => `${c.name} tomou uma dose do remédio. ${d.left === 1 ? 'Falta mais 1 dose.' : `Faltam mais ${d.left} doses.`}`,
    boost: (c) => `Uma dose de vitaminas para ${c.name} ganhar força. 💊`,
    notSick: (c) => `${c.name} não está doente. Remédio só quando precisar!`,
  },
  play: {
    ok: (c, d) => (d.bonus >= 0.7
      ? `Que partida! ${c.name} amou brincar com você! 🎉`
      : pick([`${c.name} se divertiu muito! 🎾`, `Que brincadeira boa! ${c.name} está radiante.`], d.n, 'play')),
    tired: (c) => `${c.name} está sem energia para brincar. Que tal uma soneca?`,
  },
  clean: {
    ok: (c) => (c.aq ? `Aquário limpinho! ${c.name} agradece. ✨` : `Tudo limpinho! ${c.name} agradece. ✨`),
    already: () => 'Já está tudo limpinho!',
  },
  sleep: {
    ok: (c, d) => (d.night ? `${c.name} foi dormir. Bons sonhos! 😴` : `${c.name} foi tirar uma soneca. 😴`),
    already: (c) => `${c.name} já está dormindo.`,
  },
  wake: {
    ok: (c) => `${c.name} acordou e está de olhos abertos. ☀️`,
    night: (c) => `${c.name} acordou no meio do descanso e não gostou nada disso. 😤`,
    already: (c) => `${c.name} já está de olhos abertos!`,
  },
  pet: {
    ok: (c, d) => pick([`${c.name} adorou o carinho! 💕`, `${c.name} fechou os olhinhos de felicidade. 💕`, `Que fofura! ${c.name} quer mais carinho.`], d.n, 'pet'),
    cooldown: (c) => `${c.name} está curtindo o carinho. 💕`,
    sleeping: (c) => `${c.name} sorriu dormindo. 💤💕`,
    egg: () => 'Você fez carinho no ovo. Algo se mexeu lá dentro! 🥚',
  },
};

const COMMON_TEXT = {
  asleep: (c) => `${c.name} está dormindo. Acorde primeiro ou espere um pouco.`,
  dead: (c) => `${c.name} não está mais aqui. 🕊️`,
  graduated: (c) => `${c.name} já voltou para a natureza. 🌿`,
  egg: (c) => `Ainda é um ovo! Espere ${c.name} nascer.`,
  unknown: () => 'Ação desconhecida.',
};

/**
 * pt-BR sentence describing the outcome of an action.
 * outcome: 'ok' or a refusal/variant key ('full', 'asleep', 'dead', 'egg', 'tooMany', 'tired', 'cured', 'dose', ...).
 * data: { n (variation seed), illness, left, bonus, night }.
 */
export function actionText(action, outcome, pet, species, data = {}) {
  const c = ctxOf(pet, species);
  const d = { n: 0, ...data };
  const group = ACTION_TEXT[action];
  const fn = (group && group[outcome]) || COMMON_TEXT[outcome] || (group && group.ok) || COMMON_TEXT.unknown;
  return fn(c, d);
}

// ---------------------------------------------------------------------------------------------
// Needs (getStatus) and death causes

/** Short label for a need badge. key: stat key or 'poop'/'sick'; level: 'warn'|'danger'. */
export function needText(key, level, species, extra = {}) {
  const aq = isAquatic(species);
  const danger = level === 'danger';
  switch (key) {
    case 'hunger': return danger ? 'Morrendo de fome' : 'Com fome';
    case 'thirst': return aq ? (danger ? 'Água muito suja' : 'Água suja') : (danger ? 'Desidratando' : 'Com sede');
    case 'happiness': return danger ? 'Muito triste' : 'Quer brincar';
    case 'health': return danger ? 'Saúde crítica' : 'Saúde fraca';
    case 'energy': return danger ? 'Sem energia' : 'Com sono';
    case 'hygiene': return danger ? 'Muita sujeira' : 'Precisa de limpeza';
    case 'poop': return extra.poops > 1 ? `${extra.poops} cocôs para limpar` : 'Cocô para limpar';
    case 'sick': return extra.illness ? `Doente: ${extra.illness}` : 'Doente';
    default: return STAT_LABELS[key] || key;
  }
}

/** PetState.causeOfDeath text from the main damage source. */
export function causeOfDeathText(cause, species, illness) {
  switch (cause) {
    case 'hunger': return 'fome';
    case 'thirst': return isAquatic(species) ? 'água do aquário suja demais' : 'sede';
    case 'sick': return `doença (${illness || 'virose'}) sem tratamento`;
    case 'dirty': return 'falta de higiene';
    case 'sad': return 'tristeza e solidão';
    default: return 'falta de cuidados';
  }
}
