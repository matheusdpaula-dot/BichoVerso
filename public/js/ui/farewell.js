// "Despedida": gentle end-of-life / graduation screen with care summary.
import { isAquatic } from '../data/plans.js';
import { h, safe } from './dom.js';
import { icon } from './icons.js';
import { confetti } from './fx.js';
import { makeStage } from './game.js';

const CAUSES = {
  starving: 'de fome', hunger: 'de fome', fome: 'de fome',
  parched: 'de sede', thirst: 'de sede', sede: 'de sede',
  sick: 'por uma doença', illness: 'por uma doença', disease: 'por uma doença', doenca: 'por uma doença',
  dirty: 'por falta de higiene', sad: 'de tristeza e solidão',
  neglect: 'por falta de cuidados', health: 'por falta de cuidados',
};

export function mountFarewell(root, app) {
  const pet = app.data.pet;
  const sp = app.species;
  const grad = pet.outcome === 'graduated';
  const st = app.currentStatus();
  const c = pet.counters || {};
  const n = (k) => Number(c[k]) || 0;

  const el = h('div', { class: `screen screen-farewell ${grad ? 'is-grad' : 'is-star'}`, dataset: { habitat: sp.habitat || '' } });
  const stageEl = h('div', { class: 'stage', role: 'img', 'aria-label': grad ? `${pet.name} voltando para a natureza` : `${pet.name} virou estrelinha` });
  const stageWrap = h('div', { class: 'stage-wrap farewell-stage' }, stageEl);

  const title = grad ? `${pet.name} voltou para a natureza!` : `${pet.name} virou estrelinha`;
  const cause = !grad && typeof pet.causeOfDeath === 'string' ? CAUSES[pet.causeOfDeath.toLowerCase()] : null;
  const text = grad
    ? `Você cuidou tão bem que ${pet.name} cresceu forte e saudável e partiu para viver livre. Que orgulho!`
    : `${cause ? `${pet.name} partiu ${cause}. ` : ''}A vida de um bichinho às vezes é curta, mas todo o carinho que você deu fica para sempre.`;

  const item = (ico, label, value) => h('div', { class: 'sum-item' }, icon(ico, 'sum-ico'), h('strong', { text: String(value) }), h('span', { text: label }));
  const ageLine = h('p', { class: 'age-line' }, icon('clock'), h('span', null, 'Viveu ', h('strong', { text: st?.ageText || '—' }), ' com você'));
  const summary = h('div', { class: 'summary' },
    item('feed', 'refeições', n('feed') + n('snack')),
    item('water', isAquatic(sp) ? 'trocas de água' : 'potes de água', n('water')),
    item('medicate', 'remédios', n('medicate')),
    item('clean', 'limpezas', n('clean')),
    item('play', 'brincadeiras', n('play')),
    item('heart', 'carinhos', n('pet')));

  const newBtn = h('button', { class: 'btn btn-primary btn-lg btn-block', type: 'button' }, icon('egg'), h('span', { text: 'Criar novo bicho' }));
  const zooBtn = h('button', { class: 'btn btn-soft btn-block', type: 'button' }, icon('paw'), h('span', { text: 'Ver Zoológico' }));
  newBtn.addEventListener('click', () => app.newPetAfterEnd());
  zooBtn.addEventListener('click', () => app.openZoo());

  const card = h('div', { class: 'card farewell-card' },
    h('span', { class: `farewell-badge ${grad ? 'badge-grad' : 'badge-star'}` }, icon(grad ? 'leaf' : 'star'), h('span', { text: grad ? 'Missão cumprida' : 'Com saudade' })),
    h('h1', { class: 'farewell-title', text: title }),
    h('p', { class: 'farewell-text', text }),
    h('p', { class: 'farewell-species' }, h('span', { text: sp.name }), sp.sci ? h('em', { text: ` · ${sp.sci}` }) : null),
    ageLine,
    summary,
    h('p', { class: 'farewell-note', text: `${sp.name} agora faz parte do seu Zoológico.` }),
    h('div', { class: 'farewell-actions' }, newBtn, zooBtn));

  el.append(stageWrap, h('div', { class: 'farewell-body' }, card));
  root.append(el);

  const stage = makeStage(stageEl, {
    species: sp, stage: pet.stage || 'adult', habitat: sp.habitat, night: !grad, poops: 0, mood: grad ? 'graduated' : 'dead',
  });
  let alive = true;
  setTimeout(() => {
    if (!alive) return;
    if (grad) {
      confetti(stageWrap);
      app.sound?.play('celebrate');
      safe(() => Promise.resolve(stage.playAction('celebrate')).catch(() => {}));
    } else app.sound?.play('sad');
  }, 400);
  const onResize = () => safe(() => stage.resize());
  window.addEventListener('resize', onResize);

  return {
    el,
    destroy() {
      alive = false;
      window.removeEventListener('resize', onResize);
      safe(() => stage.destroy());
      el.remove();
    },
  };
}
