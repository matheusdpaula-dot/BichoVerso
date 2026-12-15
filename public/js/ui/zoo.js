// "Zoológico": collection of past pets + progress toward collecting every species.
import { SPECIES, getSpecies } from '../data/species.js';
import { h } from './dom.js';
import { icon } from './icons.js';
import { openSheet } from './sheet.js';
import { speciesArt } from './art.js';
import { OUTCOME_LABELS, formatDate } from './format.js';

export function openZooSheet(app) {
  const col = Array.isArray(app.data.collection) ? app.data.collection : [];
  const catalogIds = new Set(SPECIES.map((s) => s.id));
  const collected = new Set(col.map((c) => c.speciesId).filter((id) => catalogIds.has(id)));
  const onlineSpecies = new Set(col.map((c) => c.speciesId).filter((id) => !catalogIds.has(id)));
  const total = SPECIES.length;
  const pct = total ? (collected.size / total) * 100 : 0;
  const graduated = col.filter((c) => c.outcome === 'graduated').length;

  const progress = h('div', { class: 'zoo-progress card' },
    h('div', { class: 'zoo-progress-top' },
      h('span', { class: 'zoo-progress-ico' }, icon('paw')),
      h('div', null,
        h('strong', { class: 'zoo-progress-num', text: `${collected.size} de ${total} espécies` }),
        h('span', { class: 'zoo-progress-sub', text: onlineSpecies.size ? `+ ${onlineSpecies.size} ${onlineSpecies.size === 1 ? 'espécie' : 'espécies'} do mundo todo` : 'Colecione todas criando um bicho de cada espécie!' }))),
    h('div', { class: 'progress', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(total), 'aria-valuenow': String(collected.size), 'aria-label': 'Progresso da coleção' },
      h('div', { class: 'progress-fill', style: { width: `${Math.max(pct, collected.size ? 1.5 : 0).toFixed(2)}%` } })),
    col.length ? h('p', { class: 'zoo-stats' },
      h('span', null, icon('leaf'), ` ${graduated} ${graduated === 1 ? 'voltou' : 'voltaram'} para a natureza`),
      h('span', null, icon('star'), ` ${col.length - graduated} ${col.length - graduated === 1 ? 'virou estrelinha' : 'viraram estrelinhas'}`)) : null);

  let content;
  if (!col.length) {
    content = h('div', { class: 'zoo' }, progress,
      h('div', { class: 'empty' },
        h('div', { class: 'empty-ico' }, icon('paw')),
        h('h3', { text: 'Seu zoológico ainda está vazio' }),
        h('p', { text: 'Cada bicho que você criar vem morar aqui quando a jornada dele terminar. Cuide bem e ele volta para a natureza!' })));
  } else {
    const grid = h('ul', { class: 'zoo-grid', role: 'list' });
    const items = [...col].sort((a, b) => (b.endedAt || 0) - (a.endedAt || 0));
    for (const c of items) {
      const sp = getSpecies(c.speciesId) || c.speciesSnapshot || null;
      const grad = c.outcome === 'graduated';
      grid.append(h('li', { class: `zoo-card ${grad ? 'is-grad' : 'is-star'}` },
        h('div', { class: 'zoo-thumb', dataset: { habitat: sp?.habitat || '' }, html: speciesArt(sp, { stage: 'adult', mood: grad ? 'happy' : 'sleeping', size: 96 }) }),
        h('span', { class: `zoo-badge ${grad ? 'badge-grad' : 'badge-star'}`, title: OUTCOME_LABELS[c.outcome] || '' }, icon(grad ? 'leaf' : 'star')),
        h('strong', { class: 'zoo-name', text: c.petName || 'Sem nome' }),
        h('span', { class: 'zoo-species', text: c.speciesName || sp?.name || '' }),
        h('span', { class: 'zoo-meta', text: `${OUTCOME_LABELS[c.outcome] || ''}${c.ageDays != null ? ` · ${String(c.ageDays).replace('.', ',')} ${Number(c.ageDays) === 1 ? 'dia' : 'dias'}` : ''}` }),
        c.endedAt ? h('span', { class: 'zoo-date', text: formatDate(c.endedAt) }) : null));
    }
    content = h('div', { class: 'zoo' }, progress, grid);
  }
  return openSheet({ title: 'Zoológico', content, size: 'full', className: 'sheet-zoo', headerExtra: h('span', { class: 'sheet-head-ico' }, icon('paw')) });
}
