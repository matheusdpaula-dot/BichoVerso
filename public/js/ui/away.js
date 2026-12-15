// "Enquanto você estava fora…" summary sheet.
import { h } from './dom.js';
import { icon } from './icons.js';
import { openSheet } from './sheet.js';
import { relTime, SEVERITY_ICON } from './format.js';

const TYPE_ICON = {
  hatched: 'egg', grew: 'star', hungry: 'hunger', starving: 'hunger', thirsty: 'thirst', parched: 'thirst',
  bored: 'play', tired: 'energy', dirty: 'hygiene', pooped: 'clean', fell_asleep: 'moon', woke_up: 'sun',
  sick: 'health', critical: 'danger', recovered: 'heart', died: 'star', graduated: 'leaf',
};

/**
 * @param {object} app
 * @param {Array<{type,at,severity,title,body}>} events  oldest → newest
 * @param {Function} onClose
 */
export function openAwaySheet(app, events, onClose) {
  const now = Date.now();
  const list = h('ol', { class: 'away-list' });
  const items = [...events].sort((a, b) => b.at - a.at); // newest first
  for (const ev of items.slice(0, 30)) {
    const sev = ev.severity || 'info';
    const t = app.eventTexts(ev);
    list.append(h('li', { class: `away-item sev-${sev}` },
      h('span', { class: 'away-ico' }, icon(TYPE_ICON[ev.type] || SEVERITY_ICON[sev] || 'info')),
      h('div', { class: 'away-text' },
        h('div', { class: 'away-row' }, h('strong', { class: 'away-title', text: t.title }), h('time', { class: 'away-time', datetime: new Date(ev.at).toISOString(), text: relTime(ev.at, now) })),
        t.body ? h('p', { class: 'away-body', text: t.body }) : null)));
  }
  const dangerCount = items.filter((e) => e.severity === 'danger').length;
  const pet = app.data.pet;
  const intro = h('p', { class: 'away-intro' },
    dangerCount
      ? `${pet?.name || 'Seu bicho'} passou por alguns apertos. Dá uma olhada:`
      : `Veja o que aconteceu com ${pet?.name || 'seu bicho'}:`);
  const alive = pet?.alive !== false;
  const ok = h('button', { class: 'btn btn-primary btn-block btn-lg', type: 'button', autofocus: true }, icon(alive ? 'heart' : 'check'), h('span', { text: alive ? 'Vamos cuidar!' : 'Entendi' }));
  const sheet = openSheet({
    title: 'Enquanto você estava fora…',
    content: h('div', { class: 'away' }, intro, list),
    actions: [ok],
    className: 'sheet-away',
    onClose,
  });
  ok.addEventListener('click', () => sheet.close('ok'));
  return sheet;
}
