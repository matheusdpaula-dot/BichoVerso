// "Dar um nome": egg preview + name input (max 16, sanitized) + suggestions.
import { h, sanitizeName, randomSeed } from './dom.js';
import { icon } from './icons.js';
import { speciesArt } from './art.js';

const NAMES = [
  'Pipoca', 'Paçoca', 'Bolinha', 'Biscoito', 'Fubá', 'Cacau', 'Mel', 'Pingo', 'Bidu', 'Tapioca', 'Quindim',
  'Brigadeiro', 'Cuscuz', 'Jujuba', 'Pitoco', 'Nino', 'Lua', 'Sol', 'Tico', 'Juju', 'Amora', 'Caju', 'Pitanga',
  'Jabuticaba', 'Cocada', 'Pudim', 'Feijão', 'Farofa', 'Chiclete', 'Bombom', 'Pirulito', 'Tutu', 'Luluzinha',
  'Floquinho', 'Faísca', 'Trovão', 'Estrela', 'Cometa', 'Pérola', 'Açaí', 'Guaraná', 'Mandioca', 'Pamonha',
  'Canjica', 'Bolota', 'Fofura', 'Rabisco', 'Xodó', 'Dengo', 'Chico', 'Zeca', 'Lili', 'Nina', 'Bento', 'Tom',
  'Maní', 'Iara', 'Jaci', 'Guará', 'Tupã', 'Boto', 'Sereno', 'Brisa', 'Garoa', 'Ventania', 'Pimenta', 'Canela',
  'Cravo', 'Manjericão', 'Algodão', 'Nuvem', 'Batuque', 'Samba', 'Forró', 'Frevo', 'Gingado', 'Moleque',
];

function pickNames(n, avoid = new Set()) {
  const out = [];
  let guard = 0;
  while (out.length < n && guard++ < 200) {
    const name = NAMES[randomSeed() % NAMES.length];
    if (!out.includes(name) && !avoid.has(name)) out.push(name);
  }
  return out;
}

export function mountNaming(root, app, species) {
  const el = h('div', { class: 'screen screen-naming', dataset: { habitat: species.habitat || '' } });
  const back = h('button', { class: 'btn btn-ghost btn-sm naming-back', type: 'button' }, icon('back'), h('span', { text: 'Trocar de bicho' }));
  back.addEventListener('click', () => app.backToPicker());

  const art = h('div', { class: 'naming-art', html: speciesArt(species, { stage: 'egg', mood: 'egg', size: 200 }) });
  const preview = h('div', { class: 'naming-preview', html: speciesArt(species, { stage: 'baby', mood: 'happy', size: 72 }), title: `Um filhote de ${species.name}` });

  const inputId = 'pet-name-input';
  const input = h('input', {
    id: inputId, class: 'name-input', type: 'text', maxlength: '16', autocomplete: 'off', autocapitalize: 'words',
    spellcheck: 'false', enterkeyhint: 'done', placeholder: 'Ex.: Pipoca', 'aria-describedby': 'name-hint',
  });
  const counter = h('span', { class: 'name-counter', 'aria-hidden': 'true', text: '0/16' });
  const hint = h('p', { id: 'name-hint', class: 'name-hint', text: 'Até 16 letras. Você pode mudar de ideia agora, depois o nome fica.' });
  const sugWrap = h('div', { class: 'suggestions', role: 'group', 'aria-label': 'Sugestões de nome' });
  const sugBtn = h('button', { class: 'btn btn-soft btn-sm', type: 'button' }, icon('dice'), h('span', { text: 'Sugerir nomes' }));
  const confirm = h('button', { class: 'btn btn-primary btn-lg btn-block', type: 'button', disabled: true }, icon('egg'), h('span', { text: 'Chocar o ovo!' }));

  function setName(v) {
    input.value = sanitizeName(v);
    onInput();
  }
  function onInput() {
    const clean = sanitizeName(input.value);
    if (clean !== input.value) {
      const pos = input.selectionStart;
      input.value = clean;
      try { input.setSelectionRange(Math.min(pos, clean.length), Math.min(pos, clean.length)); } catch { /* ignore */ }
    }
    const len = Array.from(clean.trim()).length;
    counter.textContent = `${Array.from(clean).length}/16`;
    confirm.disabled = len === 0;
  }
  function renderSuggestions() {
    sugWrap.replaceChildren(...pickNames(4).map((n) => {
      const b = h('button', { class: 'chip chip-name', type: 'button', text: n });
      b.addEventListener('click', () => { app.sound?.play('tap'); setName(n); input.focus(); });
      return b;
    }));
  }
  input.addEventListener('input', onInput);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !confirm.disabled) { e.preventDefault(); confirm.click(); }
  });
  sugBtn.addEventListener('click', () => { app.sound?.play('tap'); renderSuggestions(); });
  confirm.addEventListener('click', () => {
    const name = sanitizeName(input.value).trim();
    if (!name) return;
    confirm.disabled = true;
    app.createNewPet(species, name);
  });

  el.append(
    h('div', { class: 'naming-top' }, back),
    h('div', { class: 'naming-stage' }, h('div', { class: 'naming-glow' }), art, preview),
    h('div', { class: 'card naming-card' },
      h('h1', { class: 'naming-title', text: 'Dê um nome ao seu bicho' }),
      h('p', { class: 'naming-sub' }, 'Um ovo de ', h('strong', { text: species.name }), ' está prontinho para chocar.'),
      h('label', { class: 'sr-only', for: inputId, text: 'Nome do bicho' }),
      h('div', { class: 'name-field' }, input, counter),
      hint,
      h('div', { class: 'suggest-row' }, sugBtn),
      sugWrap,
      confirm),
  );
  root.append(el);
  renderSuggestions();
  // on touch screens don't pop the keyboard over the egg right away
  const finePointer = (() => { try { return window.matchMedia('(pointer: fine)').matches; } catch { return false; } })();
  if (finePointer) setTimeout(() => { try { input.focus({ preventScroll: true }); } catch { /* ignore */ } }, 60);

  return { el, destroy() { el.remove(); } };
}
