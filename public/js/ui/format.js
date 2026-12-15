// pt-BR formatting helpers + shared label maps for the UI.

export function relTime(at, now = Date.now()) {
  const d = Math.max(0, now - at);
  const min = Math.floor(d / 60000);
  if (min < 1) return 'agora há pouco';
  if (min < 60) return `há ${min} min`;
  const hours = Math.floor(d / 3600000);
  if (hours < 24) return `há ${hours} h`;
  const days = Math.floor(d / 86400000);
  return days === 1 ? 'há 1 dia' : `há ${days} dias`;
}

/** "0:45", "12:03", "1 h 05 min" */
export function countdown(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  if (s >= 3600) {
    const hh = Math.floor(s / 3600);
    const mm = Math.floor((s % 3600) / 60);
    return `${hh} h ${String(mm).padStart(2, '0')} min`;
  }
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return `${mm}:${String(ss).padStart(2, '0')}`;
}

/** Short human duration: "45 min", "3 h", "2 h 10 min", "4 dias". */
export function durationShort(ms) {
  const min = Math.max(1, Math.round(ms / 60000));
  if (min < 60) return `${min} min`;
  const hours = Math.floor(min / 60);
  if (hours < 24) {
    const rest = min % 60;
    return hours < 6 && rest ? `${hours} h ${rest} min` : `${hours} h`;
  }
  const days = Math.round(hours / 24);
  return days === 1 ? '1 dia' : `${days} dias`;
}

export const NEXT_STAGE_TEXT = { baby: 'Vira jovem', child: 'Vira adulto', adult: 'Fica idoso' };

export function plural(n, one, many) {
  return `${n} ${n === 1 ? one : many}`;
}

export function formatDate(ms) {
  try {
    return new Date(ms).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
  } catch {
    return '';
  }
}

export const STAGE_LABELS = {
  egg: 'Ovo',
  baby: 'Filhote',
  child: 'Jovem',
  adult: 'Adulto',
  elder: 'Idoso',
};

export const MOOD_TEXT = {
  egg: 'Chocando…',
  happy: 'Feliz da vida!',
  content: 'Tranquilo e satisfeito',
  hungry: 'Com fome',
  thirsty: 'Com sede',
  bored: 'Entediado, quer brincar',
  tired: 'Cansado',
  dirty: 'Precisando de um banho',
  sick: 'Doentinho',
  critical: 'Precisa de ajuda urgente!',
  sleeping: 'Dormindo… zzz',
  dead: 'Virou estrelinha',
  graduated: 'Voltou para a natureza',
};

export const MOOD_ICON = {
  egg: 'egg',
  happy: 'heart',
  content: 'happiness',
  hungry: 'hunger',
  thirsty: 'thirst',
  bored: 'play',
  tired: 'energy',
  dirty: 'hygiene',
  sick: 'health',
  critical: 'danger',
  sleeping: 'moon',
  dead: 'star',
  graduated: 'leaf',
};

export const MOOD_TONE = {
  happy: 'good', content: 'good', sleeping: 'calm', egg: 'calm',
  hungry: 'warn', thirsty: 'warn', bored: 'warn', tired: 'warn', dirty: 'warn',
  sick: 'danger', critical: 'danger', dead: 'calm', graduated: 'good',
};

export const IUCN_TONE = { LC: 'lc', NT: 'nt', VU: 'vu', EN: 'en', CR: 'cr', EW: 'ew', EX: 'ew', DD: 'dd', NE: 'dd' };

export const OUTCOME_LABELS = {
  graduated: 'Voltou para a natureza',
  died: 'Virou estrelinha',
};

export const SEVERITY_ICON = { info: 'info', warn: 'warn', danger: 'danger' };
