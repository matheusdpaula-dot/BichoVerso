// "Escolha seu bicho": catalog grid (chunked + lazy thumbnails), search, group chips, random, online search.
import { SPECIES, searchSpecies, randomSpecies } from '../data/species.js';
import { GROUPS } from '../data/taxonomy.js';
import { h, debounce, randomSeed } from './dom.js';
import { icon, logoSVG } from './icons.js';
import { speciesArt, iucnBadge } from './art.js';
import { openSpeciesSheet, photoImg } from './detail.js';

const FIRST_CHUNK = 36;
const CHUNK = 72;
const OFFLINE_MSG = 'Não consegui acessar a enciclopédia online agora (sem internet ou bloqueada aqui). Sem problema: todas as espécies do catálogo funcionam offline!';

export function mountPicker(root, app) {
  const state = { q: '', cls: null, online: false, token: 0 };
  const cardCache = new Map();
  const byId = new Map(SPECIES.map((s) => [s.id, s]));
  let collator;
  try { collator = new Intl.Collator('pt-BR', { sensitivity: 'base' }); } catch { collator = { compare: (a, b) => String(a).localeCompare(String(b)) }; }
  const allSorted = [...SPECIES].sort((a, b) => collator.compare(a.name, b.name));
  const counts = {};
  for (const s of SPECIES) counts[s.cls] = (counts[s.cls] || 0) + 1;

  const el = h('div', { class: 'screen screen-picker' });

  // ---------- header
  const zooBtn = h('button', { class: 'icon-btn icon-btn-soft', type: 'button', 'aria-label': 'Zoológico (sua coleção)', title: 'Zoológico' }, icon('paw'));
  const setBtn = h('button', { class: 'icon-btn icon-btn-soft', type: 'button', 'aria-label': 'Ajustes', title: 'Ajustes' }, icon('gear'));
  zooBtn.addEventListener('click', () => app.openZoo());
  setBtn.addEventListener('click', () => app.openSettings());
  const top = h('div', { class: 'picker-top' },
    h('div', { class: 'brand' }, h('span', { class: 'brand-mark', html: logoSVG(34) }), h('span', { class: 'brand-name', text: 'BichoVerso' })),
    h('div', { class: 'spacer' }), zooBtn, setBtn);

  const title = h('h1', { class: 'picker-title', text: 'Escolha seu bicho' });
  const sub = h('p', { class: 'picker-sub' }, h('strong', { class: 'count-pill', text: `${SPECIES.length} espécies` }), ' para chocar, cuidar e colecionar');

  const input = h('input', {
    class: 'search-input', type: 'search', placeholder: 'Buscar bicho…', 'aria-label': 'Buscar espécie',
    autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'search', maxlength: '60',
  });
  const clearBtn = h('button', { class: 'search-clear', type: 'button', 'aria-label': 'Limpar busca', hidden: true }, icon('close'));
  const searchBox = h('div', { class: 'search' }, icon('search', 'search-ico'), input, clearBtn);
  const randomBtn = h('button', { class: 'btn btn-sun btn-random', type: 'button', title: 'Sortear um bicho' }, icon('dice'), h('span', { text: 'Sortear' }));

  const chipsRow = h('div', { class: 'chips', role: 'group', 'aria-label': 'Filtrar por grupo' });
  const chipButtons = [];
  const addChip = (id, label, count) => {
    const b = h('button', { class: 'chip', type: 'button', 'aria-pressed': String(state.cls === id), dataset: { cls: id || '' } },
      h('span', { text: label }), h('span', { class: 'chip-count', text: String(count) }));
    b.addEventListener('click', () => {
      state.cls = id;
      chipButtons.forEach((c) => c.setAttribute('aria-pressed', String(c === b)));
      b.scrollIntoView?.({ block: 'nearest', inline: 'center', behavior: 'smooth' });
      renderGrid();
      el.scrollTo?.({ top: 0 });
    });
    chipButtons.push(b);
    chipsRow.append(b);
  };
  addChip(null, 'Todos', SPECIES.length);
  for (const g of GROUPS) if (counts[g.id]) addChip(g.id, g.label, counts[g.id]);

  const sticky = h('div', { class: 'picker-sticky' }, h('div', { class: 'search-row' }, searchBox, randomBtn), chipsRow);
  const head = h('header', { class: 'picker-head' }, top, title, sub);

  // ---------- results
  const info = h('p', { class: 'results-info', 'aria-live': 'polite' });
  const grid = h('ul', { class: 'species-grid', role: 'list' });
  const ctaText = h('span', { class: 'online-cta-title' });
  const onlineCta = h('button', { class: 'online-cta', type: 'button' },
    h('span', { class: 'online-cta-ico' }, icon('globe')),
    h('span', { class: 'online-cta-text' }, ctaText, h('span', { class: 'online-cta-sub', text: 'Mais de 1 milhão de espécies · online (iNaturalist)' })),
    icon('chevron', 'online-cta-arrow'));

  const onlineBack = h('button', { class: 'btn btn-ghost btn-sm', type: 'button' }, icon('back'), h('span', { text: 'Catálogo' }));
  const onlineStatus = h('div', { class: 'online-status', 'aria-live': 'polite' });
  const onlineGrid = h('ul', { class: 'species-grid online-grid', role: 'list' });
  const onlinePanel = h('section', { class: 'online-panel', hidden: true, 'aria-label': 'Busca online' },
    h('div', { class: 'online-head' }, onlineBack, h('h2', { class: 'online-title' }, icon('globe'), h('span', { text: 'Espécies do mundo todo' }))),
    onlineStatus, onlineGrid);

  const body = h('div', { class: 'picker-body' }, info, grid, onlineCta, onlinePanel);
  el.append(head, sticky, body);
  root.append(el);

  // ---------- lazy thumbnails
  const io = 'IntersectionObserver' in window
    ? new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        drawThumb(e.target);
        io.unobserve(e.target);
      }
    }, { root: el, rootMargin: '500px 0px' })
    : null;

  function drawThumb(thumb) {
    if (thumb.dataset.drawn) return;
    const sp = byId.get(thumb.dataset.id);
    if (!sp) return;
    thumb.dataset.drawn = '1';
    thumb.innerHTML = speciesArt(sp, { size: 104 });
  }

  function cardFor(sp) {
    let li = cardCache.get(sp.id);
    if (li) return li;
    const thumb = h('div', { class: 'card-thumb', dataset: { id: sp.id, habitat: sp.habitat || '' } });
    const btn = h('button', { class: 'species-card', type: 'button', dataset: { id: sp.id }, 'aria-label': `${sp.name}, ${sp.sci}` },
      thumb,
      iucnBadge(sp.status),
      h('span', { class: 'card-name', text: sp.name }),
      h('span', { class: 'card-sci', text: sp.sci }));
    li = h('li', { class: 'card-li' }, btn);
    cardCache.set(sp.id, li);
    if (io) io.observe(thumb);
    else drawThumb(thumb);
    return li;
  }

  grid.addEventListener('click', (e) => {
    const btn = e.target.closest('.species-card');
    if (!btn) return;
    const sp = byId.get(btn.dataset.id);
    if (sp) openDetail(sp);
  });

  function openDetail(sp) {
    app.sound?.play('tap');
    openSpeciesSheet(app, sp, { choose: true, onChoose: (s) => app.chooseSpecies(s) });
  }

  function currentList() {
    const q = state.q.trim();
    if (!q) return state.cls ? allSorted.filter((s) => s.cls === state.cls) : allSorted;
    try {
      const res = searchSpecies(q, state.cls ? { cls: state.cls } : {});
      return Array.isArray(res) ? res : [];
    } catch (err) {
      console.warn(err);
      return [];
    }
  }

  function renderGrid() {
    const list = currentList();
    const my = ++state.token;
    grid.replaceChildren();
    const q = state.q.trim();
    if (!list.length) {
      info.textContent = q ? `Nenhum bicho com “${q}” no catálogo. Que tal procurar no mundo todo?` : 'Nenhum bicho neste grupo.';
    } else if (q) {
      info.textContent = list.length === 1 ? `1 bicho encontrado para “${q}”` : `${list.length} bichos encontrados para “${q}”`;
    } else {
      const g = GROUPS.find((x) => x.id === state.cls);
      info.textContent = g ? `${g.label}: ${list.length} espécies` : `Todas as ${list.length} espécies, de A a Z`;
    }
    ctaText.textContent = q.length >= 2 ? `Buscar “${q}” entre todas as espécies do mundo (online)` : 'Buscar entre todas as espécies do mundo (online)';
    onlineCta.classList.toggle('highlight', !list.length);
    let i = 0;
    const step = () => {
      if (my !== state.token) return;
      const frag = document.createDocumentFragment();
      const end = Math.min(list.length, i + (i === 0 ? FIRST_CHUNK : CHUNK));
      for (; i < end; i++) frag.append(cardFor(list[i]));
      grid.append(frag);
      if (i < list.length) requestAnimationFrame(step);
    };
    step();
  }

  // ---------- online search
  let onlineCtrl = null;
  function setOnlineStatus(kind, text) {
    onlineStatus.replaceChildren();
    onlineStatus.className = `online-status ${kind ? `is-${kind}` : ''}`;
    if (!text) return;
    if (kind === 'loading') onlineStatus.append(h('span', { class: 'spinner', 'aria-hidden': 'true' }));
    else if (kind === 'error') onlineStatus.append(icon('globe', 'status-ico'));
    else if (kind === 'hint' || kind === 'empty') onlineStatus.append(icon('search', 'status-ico'));
    onlineStatus.append(h('span', { text }));
  }

  async function runOnline() {
    const q = state.q.trim();
    onlineCtrl?.abort();
    onlineGrid.replaceChildren();
    if (q.length < 3) {
      setOnlineStatus('hint', 'Digite pelo menos 3 letras do nome de qualquer animal — em português ou o nome científico.');
      return;
    }
    const ctrl = new AbortController();
    onlineCtrl = ctrl;
    setOnlineStatus('loading', `Procurando “${q}” no mundo todo…`);
    let mod;
    try {
      mod = await app.loadOnline();
    } catch {
      if (!ctrl.signal.aborted) setOnlineStatus('error', OFFLINE_MSG);
      return;
    }
    try {
      const list = await mod.searchOnline(q, { signal: ctrl.signal, locale: 'pt-BR' });
      if (ctrl.signal.aborted) return;
      const recs = (Array.isArray(list) ? list : []).filter((r) => r && r.id && r.name);
      if (!recs.length) {
        setOnlineStatus('empty', `Nada encontrado para “${q}”. Tente outro nome ou o nome científico.`);
        return;
      }
      setOnlineStatus('', recs.length === 1 ? '1 espécie encontrada' : `${recs.length} espécies encontradas`);
      const frag = document.createDocumentFragment();
      for (const r of recs) frag.append(onlineCard(r));
      onlineGrid.append(frag);
    } catch (err) {
      if (ctrl.signal.aborted || err?.name === 'AbortError') return;
      setOnlineStatus('error', OFFLINE_MSG);
    }
  }
  const runOnlineDebounced = debounce(runOnline, 450);

  function onlineCard(rec) {
    const thumb = h('div', { class: 'card-thumb', dataset: { habitat: rec.habitat || '' } });
    const img = rec.photo ? photoImg(rec.photo, { alt: '', cls: 'card-photo', fallbackHTML: speciesArt(rec, { size: 104 }) }) : null;
    if (img) thumb.append(img);
    else thumb.innerHTML = speciesArt(rec, { size: 104 });
    const btn = h('button', { class: 'species-card', type: 'button', 'aria-label': `${rec.name}, ${rec.sci || ''}` },
      thumb,
      h('span', { class: 'iucn iucn-online', title: 'Encontrado online' }, icon('globe')),
      h('span', { class: 'card-name', text: rec.name }),
      h('span', { class: 'card-sci', text: rec.sci || '' }));
    btn.addEventListener('click', () => openDetail(rec));
    return h('li', { class: 'card-li' }, btn);
  }

  function enterOnline() {
    state.online = true;
    el.classList.add('is-online');
    grid.hidden = true;
    info.hidden = true;
    onlineCta.hidden = true;
    chipsRow.hidden = true;
    onlinePanel.hidden = false;
    input.placeholder = 'Qualquer animal do mundo…';
    el.scrollTo?.({ top: 0 });
    runOnline();
    try { input.focus({ preventScroll: true }); } catch { /* ignore */ }
  }

  function exitOnline() {
    onlineCtrl?.abort();
    runOnlineDebounced.cancel();
    state.online = false;
    el.classList.remove('is-online');
    grid.hidden = false;
    info.hidden = false;
    onlineCta.hidden = false;
    chipsRow.hidden = false;
    onlinePanel.hidden = true;
    input.placeholder = 'Buscar bicho…';
    renderGrid();
  }

  // ---------- events
  const renderDebounced = debounce(renderGrid, 120);
  input.addEventListener('input', () => {
    state.q = input.value;
    clearBtn.hidden = !input.value;
    if (state.online) runOnlineDebounced();
    else renderDebounced();
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (state.online) { runOnlineDebounced.cancel(); runOnline(); } else { renderDebounced.cancel(); renderGrid(); }
      input.blur();
    }
  });
  clearBtn.addEventListener('click', () => {
    input.value = '';
    state.q = '';
    clearBtn.hidden = true;
    if (state.online) runOnline();
    else renderGrid();
    input.focus();
  });
  randomBtn.addEventListener('click', () => {
    const pool = state.cls ? allSorted.filter((s) => s.cls === state.cls) : null;
    let sp = null;
    if (pool && pool.length) sp = pool[randomSeed() % pool.length];
    else {
      try { sp = randomSpecies(randomSeed()); } catch { sp = null; }
      if (!sp) sp = allSorted[randomSeed() % allSorted.length];
    }
    if (sp) openDetail(sp);
  });
  onlineCta.addEventListener('click', enterOnline);
  onlineBack.addEventListener('click', exitOnline);

  renderGrid();

  return {
    el,
    destroy() {
      state.token++;
      io?.disconnect();
      onlineCtrl?.abort();
      renderDebounced.cancel();
      runOnlineDebounced.cancel();
      el.remove();
    },
  };
}
