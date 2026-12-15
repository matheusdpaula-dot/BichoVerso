// Species encyclopedia card (bottom sheet) with "Escolher este bicho".
import { GROUPS, HABITAT_LABELS, DIET_LABELS, FOOD_LABELS, SIZE_LABELS } from '../data/taxonomy.js';
import { DIET_FOOD, isAquatic } from '../data/plans.js';
import { h } from './dom.js';
import { icon } from './icons.js';
import { openSheet } from './sheet.js';
import { speciesArt, iucnBadge } from './art.js';

export function safeImageURL(url) {
  if (typeof url !== 'string' || !url) return null;
  try {
    const u = new URL(url, location.href);
    if (u.protocol === 'https:' || u.protocol === 'http:') return u.href;
    if (u.protocol === 'data:' && /^data:image\//i.test(url)) return url;
  } catch { /* invalid */ }
  return null;
}

/** <img> for an online photo that hides itself (or swaps to `fallback` markup) on error. */
export function photoImg(url, { alt = '', cls = '', fallbackHTML = '' } = {}) {
  const src = safeImageURL(url);
  if (!src) return null;
  const img = h('img', { class: cls, src, alt, loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer' });
  img.addEventListener('error', () => {
    if (fallbackHTML) {
      const div = h('div', { class: `${cls} art-swap`, html: fallbackHTML });
      img.replaceWith(div);
    } else img.remove();
  }, { once: true });
  return img;
}

function fact(iconName, label, value) {
  if (value == null || value === '') return null;
  return h('div', { class: 'fact' },
    icon(iconName, 'fact-ico'),
    h('div', { class: 'fact-text' }, h('span', { class: 'fact-label', text: label }), h('span', { class: 'fact-value', text: value })));
}

/**
 * @param {object} app
 * @param {object} sp species record
 * @param {{choose?: boolean, onChoose?: (sp)=>Promise|void}} opts
 */
export function openSpeciesSheet(app, sp, { choose = false, onChoose } = {}) {
  const group = GROUPS.find((g) => g.id === sp.cls);
  const foodKey = DIET_FOOD[sp.diet];
  const food = FOOD_LABELS?.[foodKey];
  const aquatic = isAquatic(sp);

  const hero = h('div', { class: 'detail-hero', dataset: { habitat: sp.habitat || '' } },
    h('div', { class: 'detail-art', html: speciesArt(sp, { size: 220 }) }));

  const chips = h('div', { class: 'detail-chips' },
    group ? h('span', { class: 'chip-static', text: group.label }) : null,
    iucnBadge(sp.status, { long: true }),
    sp.online ? h('span', { class: 'chip-static chip-online' }, icon('globe'), 'Online') : null,
    aquatic ? h('span', { class: 'chip-static chip-water', text: 'Aquático' }) : null,
  );

  const facts = h('div', { class: 'facts' },
    fact('map', 'Habitat', HABITAT_LABELS?.[sp.habitat] || null),
    fact('globe', 'Região', sp.region || null),
    fact('feed', 'Dieta', DIET_LABELS?.[sp.diet] || null),
    fact('hunger', 'Comida favorita', food?.meal || null),
    fact('paw', 'Tamanho', SIZE_LABELS?.[sp.size] || null),
    fact(sp.nocturnal ? 'moon' : 'sun', 'Hábitos', sp.nocturnal ? 'Noturno (dorme de dia)' : 'Diurno (dorme à noite)'),
    sp.lifespanDays ? fact('clock', 'Vida no jogo', `cerca de ${sp.lifespanDays} dias`) : null,
  );

  const curiosity = sp.fact
    ? h('div', { class: 'curiosity' }, icon('star', 'curiosity-ico'), h('div', null, h('strong', { text: 'Você sabia?' }), h('p', { text: sp.fact })))
    : null;

  let photoBlock = null;
  if (sp.photo) {
    const img = photoImg(sp.photo, { alt: `Foto de ${sp.name}`, cls: 'detail-photo' });
    if (img) {
      photoBlock = h('figure', { class: 'photo-block' },
        img,
        h('figcaption', null, icon('camera'), h('span', { text: sp.photoCredit ? `Foto real · ${sp.photoCredit}` : 'Foto real (iNaturalist)' })));
    }
  }

  const content = h('div', { class: 'species-detail' },
    hero,
    h('p', { class: 'sci sci-big', text: sp.sci || '' }),
    chips,
    curiosity,
    facts,
    photoBlock,
    sp.online ? h('p', { class: 'muted small', text: 'Dados e foto da comunidade iNaturalist. O desenho do bicho é gerado a partir da família dele.' }) : null,
  );

  const actions = [];
  let chooseBtn = null;
  if (choose) {
    chooseBtn = h('button', { class: 'btn btn-primary btn-block btn-lg', type: 'button' }, icon('egg'), h('span', { text: 'Escolher este bicho' }));
    actions.push(chooseBtn);
  }

  const sheet = openSheet({ title: sp.name, content, actions, className: 'sheet-species', size: 'auto' });

  if (chooseBtn) {
    chooseBtn.addEventListener('click', async () => {
      if (chooseBtn.disabled) return;
      chooseBtn.disabled = true;
      chooseBtn.classList.add('loading');
      const label = chooseBtn.querySelector('span:last-child');
      if (sp.online && label) label.textContent = 'Preparando o ovo…';
      try {
        const result = await onChoose?.(sp);
        if (result === false) {
          chooseBtn.disabled = false;
          chooseBtn.classList.remove('loading');
          if (label) label.textContent = 'Escolher este bicho';
          return;
        }
        sheet.close('chosen');
      } catch (err) {
        console.warn(err);
        chooseBtn.disabled = false;
        chooseBtn.classList.remove('loading');
        if (label) label.textContent = 'Escolher este bicho';
      }
    });
  }
  return sheet;
}
