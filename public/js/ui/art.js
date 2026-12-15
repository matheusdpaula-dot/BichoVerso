// Safe wrappers around the renderer's static thumbnails + IUCN badge helper.
import { petSVG } from '../render/index.js';
import { IUCN_LABELS } from '../data/taxonomy.js';
import { h } from './dom.js';
import { iconSVG } from './icons.js';
import { IUCN_TONE } from './format.js';

const FALLBACK = `<div class="art-fallback">${iconSVG('paw', 48)}</div>`;

/** Static SVG markup for a species (renderer output is trusted markup). Never throws. */
export function speciesArt(species, { stage = 'adult', mood = 'happy', size = 160 } = {}) {
  if (!species) return FALLBACK;
  try {
    const svg = petSVG(species, { stage, mood, size });
    return typeof svg === 'string' && svg.length ? svg : FALLBACK;
  } catch (err) {
    console.warn('petSVG falhou para', species && species.id, err);
    return FALLBACK;
  }
}

export function iucnBadge(code, { long = false } = {}) {
  const c = String(code || 'NE').toUpperCase();
  const label = IUCN_LABELS?.[c] || 'Não avaliado';
  return h('span', {
    class: `iucn iucn-${IUCN_TONE[c] || 'dd'}${long ? ' iucn-long' : ''}`,
    title: label,
    'aria-label': `Status de conservação: ${label}`,
  }, long ? `${c} · ${label}` : c);
}
