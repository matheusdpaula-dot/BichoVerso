// BichoVerso — app bootstrap, screen routing, main loop, persistence and push sync.
// Persistence adapter is swappable: set window.__BICHOVERSO_STORAGE_ADAPTER__ (an object with
// async get()/set(str), see core/storage.js) before this module runs, or call start({ storageAdapter }).
// Set window.__BICHOVERSO_NO_AUTOSTART__ = true to start manually.
import { createPet, tick, act, setTimeScale, getStatus, TIME_SCALES } from './core/sim.js';
import { eventText } from './core/messages.js';
import { createStorage } from './core/storage.js';
import { getSpecies } from './data/species.js';
import { DIET_FOOD } from './data/plans.js';
import { mountPicker } from './ui/picker.js';
import { mountNaming } from './ui/naming.js';
import { mountGame } from './ui/game.js';
import { mountFarewell } from './ui/farewell.js';
import { openSpeciesSheet } from './ui/detail.js';
import { openSettingsSheet } from './ui/settings.js';
import { openZooSheet } from './ui/zoo.js';
import { openAwaySheet } from './ui/away.js';
import { runMinigame } from './ui/minigame.js';
import { toast, closeAllSheets, dismissToasts, hasOpenSheet } from './ui/sheet.js';
import { openNotificationInvite, openAboutSheet } from './ui/invite.js';
import { createSound } from './ui/sound.js';
import { safe, withTimeout, randomSeed } from './ui/dom.js';

const IMPORTANT = new Set(['hatched', 'grew', 'died', 'graduated']);
const GOOD_EVENTS = new Set(['hatched', 'grew', 'recovered', 'graduated', 'woke_up']);
const SAVE_THROTTLE = 5000;
const HEARTBEAT = 60000;
// Default notification server for static hosting (GitHub Pages): <meta name="bichoverso-server" content="https://...">.
// Empty = the same server that serves the app (Node server / Render). Settings → Avançado can override it.
const DEFAULT_SERVER = (() => {
  try {
    const v = (document.querySelector('meta[name="bichoverso-server"]')?.content || '').trim();
    const ok = /^https:\/\/[^\s"'<>]+$/i.test(v) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/?$/i.test(v); // http only for local tests
    return ok ? v.replace(/\/+$/, '') : '';
  } catch {
    return '';
  }
})();
const HIDDEN_TICK = 30000;
const SEV_KIND = { info: 'info', warn: 'warn', danger: 'danger' };

export const app = {
  data: null,
  species: null,
  storage: null,
  push: null,
  pushMode: 'none',
  syncOk: null,
  syncWarned: false,
  screen: null,
  screenName: '',
  busy: false,
  playing: false,
  status: null,
  sound: null,
  awayOpen: false,
};

let lastSave = 0;
let saveTimer = 0;
let lastHeartbeat = 0;
let lastHiddenTick = 0;
let loopTimer = 0;
let endingTimer = 0;
let lastEggToast = 0;
let onlinePromise = null;
let started = false;

// ------------------------------------------------------------------ data helpers
function normalizeData(raw) {
  const d = raw && typeof raw === 'object' ? raw : {};
  d.v = d.v || 1;
  if (!d.deviceId) d.deviceId = `d_${randomSeed().toString(36)}${randomSeed().toString(36)}`;
  if (!d.pet || typeof d.pet !== 'object') d.pet = null;
  if (!d.petSpecies || typeof d.petSpecies !== 'object') d.petSpecies = null;
  if (!Array.isArray(d.collection)) d.collection = [];
  d.seenEventAt = Number(d.seenEventAt) || 0;
  d.settings = { sound: true, timeScale: 1, serverUrl: '', notifications: false, quietHours: null, ...(d.settings || {}) };
  const scales = Array.isArray(TIME_SCALES) ? TIME_SCALES : [1, 10, 60];
  if (!scales.includes(Number(d.settings.timeScale))) d.settings.timeScale = 1;
  if (d.pet?.clock?.scale && scales.includes(Number(d.pet.clock.scale))) d.settings.timeScale = Number(d.pet.clock.scale);
  return d;
}

function save(force = false) {
  const d = app.data;
  if (!d || !app.storage) return;
  const now = Date.now();
  clearTimeout(saveTimer);
  if (force || now - lastSave >= SAVE_THROTTLE) {
    lastSave = now;
    try {
      const p = app.storage.save(d);
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch (err) {
      console.warn('save falhou', err);
    }
  } else {
    saveTimer = setTimeout(() => save(true), SAVE_THROTTLE - (now - lastSave));
  }
}
app.save = save;

app.currentStatus = () => {
  const pet = app.data?.pet;
  if (!pet) return null;
  try {
    app.status = getStatus(pet, Date.now(), app.species);
  } catch (err) {
    console.warn('getStatus falhou', err);
  }
  return app.status;
};

app.refresh = () => {
  if (!app.screen?.update || !app.data?.pet) return;
  const st = app.currentStatus();
  if (!st) return;
  try {
    app.screen.update(st);
  } catch (err) {
    console.warn('update falhou', err);
  }
};

app.eventTexts = (ev) => {
  let title = ev.title;
  let body = ev.body;
  if (!title) {
    const t = safe(() => eventText(ev, app.data.pet, app.species), null);
    if (t) {
      title = t.title;
      body = body || t.body;
    }
  }
  return { title: title || 'Novidade', body: body || '' };
};

// ------------------------------------------------------------------ screens
function showScreen(name, arg) {
  try { app.screen?.destroy?.(); } catch (err) { console.warn(err); }
  app.screen = null;
  clearTimeout(endingTimer);
  const root = document.getElementById('app');
  root.replaceChildren();
  root.dataset.screen = name;
  app.screenName = name;
  const habitat = name === 'naming' ? arg?.habitat : app.species?.habitat;
  document.documentElement.dataset.habitat = name === 'picker' ? '' : habitat || '';
  try {
    if (name === 'picker') app.screen = mountPicker(root, app);
    else if (name === 'naming') app.screen = mountNaming(root, app, arg);
    else if (name === 'game') app.screen = mountGame(root, app);
    else if (name === 'farewell') {
      recordCollection();
      app.screen = mountFarewell(root, app);
    }
  } catch (err) {
    console.error('Falha ao montar a tela', name, err);
    showFatal('Ops! Algo deu errado ao abrir esta tela.');
  }
  root.scrollTop = 0;
}

function showFatal(msg) {
  const root = document.getElementById('app');
  if (!root) return;
  root.replaceChildren();
  const box = document.createElement('div');
  box.className = 'fatal';
  const p = document.createElement('p');
  p.textContent = msg;
  const b = document.createElement('button');
  b.className = 'btn btn-primary';
  b.type = 'button';
  b.textContent = 'Recarregar';
  b.addEventListener('click', () => location.reload());
  box.append(p, b);
  root.append(box);
}

function route() {
  const d = app.data;
  if (d.pet) {
    app.species = d.petSpecies || safe(() => getSpecies(d.pet.speciesId), null) || null;
    if (!app.species) {
      d.pet = null;
      d.petSpecies = null;
    } else if (!d.petSpecies) d.petSpecies = app.species;
  }
  if (!d.pet) showScreen('picker');
  else if (d.pet.alive === false) showScreen('farewell');
  else showScreen('game');
}

function recordCollection() {
  const d = app.data;
  const p = d.pet;
  if (!p || p.alive !== false || !app.species) return;
  if (d.collection.some((c) => c.petId === p.id)) return;
  const st = safe(() => getStatus(p, p.endedAt || Date.now(), app.species), null);
  const ageDays = st?.ageMs != null ? Math.round((st.ageMs / 864e5) * 10) / 10 : null;
  const entry = {
    speciesId: p.speciesId || app.species.id,
    speciesName: app.species.name,
    petName: p.name,
    outcome: p.outcome || 'died',
    ageDays,
    endedAt: p.endedAt || Date.now(),
    petId: p.id,
  };
  if (app.species.online) {
    const s = app.species;
    entry.speciesSnapshot = { id: s.id, name: s.name, sci: s.sci, cls: s.cls, plan: s.plan, variant: s.variant, colors: s.colors, pattern: s.pattern, features: s.features, size: s.size, diet: s.diet, habitat: s.habitat, online: true };
  }
  d.collection.push(entry);
  save(true);
}

// ------------------------------------------------------------------ events
function handleEvents(events, mode) {
  if (!events || !events.length) return;
  const d = app.data;
  let ended = false;
  for (const ev of events) {
    if (!ev) continue;
    if (ev.type === 'died' || ev.type === 'graduated') ended = true;
    if (mode === 'live') {
      if (ev.type === 'hatched') {
        Promise.resolve(safe(() => app.screen?.onHatched?.())).catch((e) => console.warn(e));
        scheduleInvite(5000);
      }
      else if (ev.type === 'grew') Promise.resolve(safe(() => app.screen?.onGrew?.(app.currentStatus()?.stage))).catch((e) => console.warn(e));
      if (ev.notify || IMPORTANT.has(ev.type)) {
        const t = app.eventTexts(ev);
        const kind = GOOD_EVENTS.has(ev.type) ? 'good' : SEV_KIND[ev.severity] || 'info';
        toast(t.body, { title: t.title, kind });
        if (ev.severity === 'warn' || ev.severity === 'danger') app.sound?.play('alert');
      }
      d.seenEventAt = Math.max(Number(d.seenEventAt) || 0, Number(ev.at) || 0);
    } else if (mode === 'hidden' && ev.notify) {
      notifyHidden(ev);
    }
  }
  if (ended) {
    save(true);
    sync();
    if (mode === 'live') {
      clearTimeout(endingTimer);
      endingTimer = setTimeout(() => {
        if (app.data.pet && app.data.pet.alive === false && app.screenName !== 'farewell') {
          closeAllSheets();
          showScreen('farewell');
        }
      }, 1800);
    } else if (app.screenName !== 'farewell') showScreen('farewell');
  }
}

function notifyHidden(ev) {
  const d = app.data;
  if (!app.push || !d.settings.notifications) return;
  if (app.pushMode === 'push' && app.syncOk !== false) return; // the server delivers these
  const t = app.eventTexts(ev);
  try {
    const p = app.push.notifyLocal({ title: t.title, body: t.body, tag: `bichoverso-${ev.type}` });
    if (p && typeof p.catch === 'function') p.catch(() => {});
  } catch { /* optional */ }
}

function collectUnseen(extra = []) {
  const d = app.data;
  const pet = d.pet;
  if (!pet) return [];
  const seen = Number(d.seenEventAt) || 0;
  const map = new Map();
  for (const ev of [...(Array.isArray(pet.log) ? pet.log : []), ...extra]) {
    if (!ev || !(Number(ev.at) > seen)) continue;
    if (!(ev.notify || IMPORTANT.has(ev.type))) continue;
    map.set(`${ev.type}:${ev.at}`, ev);
  }
  return [...map.values()].sort((a, b) => a.at - b.at);
}

function tickToNow() {
  const d = app.data;
  if (!d.pet || d.pet.alive === false || !app.species) return [];
  try {
    const r = tick(d.pet, Date.now(), app.species);
    d.pet = r.state;
    return r.events || [];
  } catch (err) {
    console.warn('tick falhou', err);
    return [];
  }
}

/** Advance to now and show "Enquanto você estava fora…" for unseen events. */
function catchUp({ initial = false } = {}) {
  const d = app.data;
  if (initial) {
    if (d.pet) {
      app.species = d.petSpecies || safe(() => getSpecies(d.pet.speciesId), null) || null;
    }
  }
  const events = tickToNow();
  if (initial) route();
  else if (d.pet && d.pet.alive === false && app.screenName !== 'farewell') showScreen('farewell');
  if (!d.pet) return;
  if (initial) scheduleInvite(8000);
  const unseen = collectUnseen(events);
  if (unseen.length && !app.awayOpen) {
    app.awayOpen = true;
    d.seenEventAt = Math.max(Number(d.seenEventAt) || 0, unseen[unseen.length - 1].at);
    openAwaySheet(app, unseen, () => { app.awayOpen = false; });
  }
  app.refresh();
  save(true);
}

// ------------------------------------------------------------------ notification invite (once)
let inviteTimer = 0;
function scheduleInvite(ms) {
  clearTimeout(inviteTimer);
  inviteTimer = setTimeout(maybeInviteNotifications, ms);
}

function maybeInviteNotifications() {
  const d = app.data;
  if (!app.push || !d || d.settings.notifications || d.settings.notifAsked) return;
  if (!d.pet || d.pet.alive === false || d.pet.stage === 'egg' || app.screenName !== 'game') return;
  if (document.visibilityState === 'hidden' || hasOpenSheet() || app.busy) {
    scheduleInvite(6000);
    return;
  }
  const sup = safe(() => app.push.pushSupport(), null);
  if (!sup || sup.artifact) return;
  const iosNeedsInstall = !!(sup.ios && !sup.standalone);
  if (!sup.canPush && !iosNeedsInstall) return;
  if (safe(() => app.push.notificationPermission(), 'unsupported') === 'denied') return;
  d.settings.notifAsked = true;
  save(true);
  openNotificationInvite(app, { name: d.pet.name, iosNeedsInstall });
}

app.openAbout = () => openAboutSheet();

// ------------------------------------------------------------------ main loop
function loop() {
  const d = app.data;
  if (!d || !d.pet || d.pet.alive === false || !app.species) return;
  const now = Date.now();
  const hidden = document.visibilityState === 'hidden';
  if (hidden) {
    if (now - lastHiddenTick < HIDDEN_TICK) return;
    lastHiddenTick = now;
  }
  const prev = d.pet;
  let r;
  try {
    r = tick(prev, now, app.species);
  } catch (err) {
    console.warn('tick falhou', err);
    return;
  }
  d.pet = r.state;
  const events = r.events || [];
  const changed = events.length > 0 || r.state !== prev && (r.state.simNow !== prev.simNow);
  if (events.length) handleEvents(events, hidden ? 'hidden' : 'live');
  if (changed) save();
  if (!hidden) {
    app.refresh();
    if (now - lastHeartbeat >= HEARTBEAT) sync(true);
  }
}

// ------------------------------------------------------------------ actions
app.doAction = async (action, opts = {}) => {
  const d = app.data;
  if (app.busy || !d.pet || d.pet.alive === false) return;
  app.busy = true;
  app.screen?.setBusy?.(true);
  app.sound?.unlock();
  try {
    const r = act(d.pet, action, Date.now(), app.species, opts);
    d.pet = r.state;
    const res = r.result || {};
    const ok = res.ok !== false;
    const anim = res.anim || (ok ? action : 'refuse');
    const food = action === 'feed' || action === 'snack' ? DIET_FOOD[app.species.diet] : undefined;
    app.sound?.play(ok ? anim : 'refuse');
    if (res.message) toast(res.message, { kind: ok ? 'good' : 'warn', icon: ok ? (action === 'snack' ? 'heart' : actionIcon(action)) : 'info', group: 'action' });
    handleEvents(r.events, 'live');
    app.refresh();
    save(true);
    sync(true);
    if (app.screen?.playAction && d.pet.alive !== false) await app.screen.playAction(anim, food ? { food } : {});
  } catch (err) {
    console.warn('ação falhou', action, err);
    toast('Ops! Não deu certo agora. Tente de novo.', { kind: 'warn' });
  } finally {
    app.busy = false;
    app.screen?.setBusy?.(false);
    app.refresh();
  }
};

function actionIcon(a) {
  return { feed: 'feed', water: 'water', medicate: 'medicate', play: 'play', clean: 'clean', sleep: 'sleep', wake: 'wake', pet: 'heart' }[a] || 'check';
}

app.startPlay = async () => {
  const d = app.data;
  if (app.busy || app.playing || !d.pet || d.pet.alive === false) return;
  const st = app.currentStatus();
  if (st?.asleep || d.pet.asleep || !app.screen?.stageWrap) {
    app.doAction('play');
    return;
  }
  app.playing = true;
  app.screen.setBusy(true);
  dismissToasts();
  let res = null;
  try {
    res = await runMinigame(app.screen.stageWrap, { sound: app.sound, petName: d.pet.name });
  } catch (err) {
    console.warn(err);
    res = { bonus: 0 };
  } finally {
    app.playing = false;
    app.screen?.setBusy?.(false);
  }
  if (!res) return;
  await app.doAction('play', { bonus: Math.max(0, Math.min(1, Number(res.bonus) || 0)) });
};

app.onPetTap = () => {
  const d = app.data;
  if (!d.pet || d.pet.alive === false || app.busy || app.playing) return;
  if (app.status?.stage === 'egg') {
    const now = Date.now();
    if (now - lastEggToast > 4000) {
      lastEggToast = now;
      toast('Psiu… o ovo está quase chocando!', { kind: 'info', icon: 'egg' });
    }
    return;
  }
  app.doAction('pet');
};

// ------------------------------------------------------------------ flow
app.loadOnline = () => {
  if (!onlinePromise) {
    onlinePromise = import('./data/online.js').catch((err) => {
      onlinePromise = null;
      throw err;
    });
  }
  return onlinePromise;
};

app.chooseSpecies = async (sp) => {
  let rec = sp;
  if (sp && sp.online) {
    try {
      const mod = await app.loadOnline();
      rec = (await withTimeout(mod.resolveOnline(sp), 9000, sp)) || sp;
    } catch {
      rec = sp;
    }
  }
  closeAllSheets();
  showScreen('naming', rec);
  return true;
};

app.backToPicker = () => showScreen('picker');

app.createNewPet = (species, name) => {
  const d = app.data;
  const now = Date.now();
  let pet;
  try {
    pet = createPet({
      species,
      name,
      now,
      seed: randomSeed(),
      timeScale: Number(d.settings.timeScale) || 1,
      tzOffsetMin: -new Date().getTimezoneOffset(),
    });
  } catch (err) {
    console.error('createPet falhou', err);
    toast('Não consegui chocar o ovo. Tente de novo.', { kind: 'danger' });
    showScreen('naming', species);
    return;
  }
  d.pet = pet;
  d.petSpecies = species;
  app.species = species;
  d.seenEventAt = now;
  showScreen('game');
  save(true);
  sync(true);
};

app.newPetAfterEnd = () => {
  const d = app.data;
  recordCollection();
  d.pet = null;
  d.petSpecies = null;
  app.species = null;
  closeAllSheets();
  showScreen('picker');
  save(true);
  sync(true);
};

app.restart = () => {
  const d = app.data;
  d.pet = null;
  d.petSpecies = null;
  app.species = null;
  closeAllSheets();
  showScreen('picker');
  save(true);
  sync(true);
  toast('Tudo pronto para um novo começo!', { kind: 'good', icon: 'egg' });
};

app.openSettings = () => openSettingsSheet(app);
app.openZoo = () => openZooSheet(app);
app.openEncyclopedia = () => {
  if (app.species) openSpeciesSheet(app, app.species, { choose: false });
};

// ------------------------------------------------------------------ settings
app.setTimeScale = (scale) => {
  const d = app.data;
  const sc = Number(scale) || 1;
  d.settings.timeScale = sc;
  if (d.pet && d.pet.alive !== false && app.species) {
    try {
      const r = setTimeScale(d.pet, sc, Date.now(), app.species);
      d.pet = r.state;
      handleEvents(r.events, 'live');
    } catch (err) {
      console.warn('setTimeScale falhou', err);
    }
  }
  save(true);
  sync(true);
  app.refresh();
  toast(sc === 1 ? 'Tempo real ativado.' : `Tempo ${sc}× mais rápido (modo de teste).`, { kind: 'info', icon: 'speed', group: 'settings' });
};

app.setSound = (on) => {
  app.data.settings.sound = !!on;
  save(true);
  if (on) {
    app.sound.unlock();
    app.sound.play('tap');
  }
};

/** The notification server in use: the one typed in Settings, else the page's default, else this same site. */
function serverUrl() {
  return app.data?.settings?.serverUrl || DEFAULT_SERVER;
}
app.defaultServerUrl = DEFAULT_SERVER;

app.setServerUrl = (url) => {
  app.data.settings.serverUrl = url || '';
  app.syncOk = null;
  app.syncWarned = false;
  save(true);
  sync(true);
};

app.notifStatus = () => {
  const d = app.data;
  if (!app.push) return { text: 'Notificações indisponíveis nesta versão do app (sem service worker).', tone: 'warn' };
  const sup = safe(() => app.push.pushSupport(), {}) || {};
  const perm = safe(() => app.push.notificationPermission(), 'unsupported');
  if (d.settings.notifications) {
    if (app.pushMode === 'push') {
      return app.syncOk === false
        ? { text: 'Ativadas, mas não consegui falar com o servidor agora. Vou tentar de novo.', tone: 'warn' }
        : { text: 'Ativadas: você recebe avisos mesmo com o app fechado.', tone: 'good' };
    }
    return { text: 'Ativadas só enquanto o app estiver aberto (sem servidor de push).', tone: 'info' };
  }
  if (!sup.canPush && sup.reason) return { text: sup.reason, tone: perm === 'denied' ? 'warn' : 'info' };
  if (perm === 'denied') return { text: 'As notificações estão bloqueadas no navegador. Libere nas configurações do site e tente de novo.', tone: 'warn' };
  return { text: 'Desativadas. Ative para saber quando seu bicho precisar de você.', tone: 'info' };
};

app.setNotifications = async (on) => {
  const d = app.data;
  const push = app.push;
  if (!push) {
    toast('Notificações não estão disponíveis aqui.', { kind: 'warn', icon: 'bell' });
    return false;
  }
  const opts = { serverUrl: serverUrl(), deviceId: d.deviceId };
  if (on) {
    let r;
    try {
      r = await push.enableNotifications(opts);
    } catch (err) {
      r = { ok: false, mode: 'none', message: '' };
    }
    if (r && r.ok && r.mode && r.mode !== 'none') {
      d.settings.notifications = true;
      d.settings.notifyMode = r.mode;
      app.pushMode = r.mode;
      app.syncOk = null;
      app.syncWarned = false;
      save(true);
      toast(r.message || 'Notificações ativadas!', { kind: r.mode === 'push' ? 'good' : 'info', icon: 'bell', group: 'settings', full: true });
      if (r.mode === 'push') sync(true);
      return true;
    }
    const sup = safe(() => push.pushSupport(), {}) || {};
    toast(r?.message || sup.reason || 'Não deu para ativar as notificações agora.', { kind: 'warn', icon: 'bell', group: 'settings', full: true });
    return false;
  }
  try {
    await push.disableNotifications(opts);
  } catch { /* ignore */ }
  d.settings.notifications = false;
  d.settings.notifyMode = 'none';
  app.pushMode = 'none';
  save(true);
  toast('Notificações desativadas.', { kind: 'info', icon: 'bell', group: 'settings' });
  return true;
};

app.sendTest = async () => {
  const d = app.data;
  if (!app.push) return;
  try {
    if (app.pushMode !== 'push') {
      const ok = await app.push.notifyLocal({ title: '🐾 Teste do BichoVerso', body: 'Se você está vendo isto, as notificações funcionam!', tag: 'bichoverso-test' });
      toast(ok ? 'Notificação de teste enviada!' : 'Não consegui mostrar a notificação de teste.', { kind: ok ? 'good' : 'warn', icon: 'bell' });
      return;
    }
    const r = await app.push.sendTestPush({ serverUrl: serverUrl(), deviceId: d.deviceId });
    if (r && r.ok) toast('Pronto! A notificação de teste deve chegar em instantes.', { kind: 'good', icon: 'bell' });
    else toast(`Não deu certo: ${(r && r.error) || 'servidor indisponível'}.`, { kind: 'warn', icon: 'bell', full: true });
  } catch {
    toast('Não consegui enviar a notificação de teste agora.', { kind: 'warn', icon: 'bell' });
  }
};

// ------------------------------------------------------------------ push
async function sync(foreground = document.visibilityState !== 'hidden') {
  const d = app.data;
  if (!app.push || !d?.settings?.notifications || app.pushMode !== 'push') return;
  lastHeartbeat = Date.now();
  try {
    const r = await app.push.syncWithServer({
      serverUrl: serverUrl(),
      deviceId: d.deviceId,
      pet: d.pet,
      species: app.species,
      settings: d.settings,
      foreground,
    });
    const ok = !!(r && r.ok);
    if (!ok && !app.syncWarned) {
      app.syncWarned = true;
      toast('Não consegui falar com o servidor de notificações. Vou tentar de novo daqui a pouco.', { kind: 'warn', icon: 'bell' });
    }
    if (ok) app.syncWarned = false;
    app.syncOk = ok;
  } catch {
    app.syncOk = false;
  }
}
app.sync = sync;

async function loadPush() {
  let mod;
  try {
    mod = await import('./push/client.js');
  } catch {
    app.push = null;
    return;
  }
  app.push = mod;
  try {
    await mod.registerServiceWorker();
  } catch { /* never fatal */ }
  const d = app.data;
  if (d.settings.notifications) {
    const perm = safe(() => mod.notificationPermission(), 'unsupported');
    if (perm === 'granted') {
      const sup = safe(() => mod.pushSupport(), {}) || {};
      app.pushMode = d.settings.notifyMode === 'local' || !sup.canPush ? 'local' : 'push';
      sync(document.visibilityState !== 'hidden');
    } else {
      d.settings.notifications = false;
      app.pushMode = 'none';
      save(true);
    }
  }
}

// ------------------------------------------------------------------ boot
function enableFonts() {
  const link = document.getElementById('font-css');
  if (link && link.media !== 'all') link.media = 'all';
}

function installListeners() {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      save(true);
      sync(false);
    } else {
      catchUp();
      sync(true);
    }
  });
  window.addEventListener('pagehide', () => save(true));
  window.addEventListener('pageshow', (e) => { if (e.persisted) catchUp(); });
  const unlock = () => app.sound?.unlock();
  document.addEventListener('pointerdown', unlock, { passive: true });
  document.addEventListener('keydown', unlock, { passive: true });
}

export async function start(options = {}) {
  if (started) return app;
  started = true;
  const adapter = options.storageAdapter || (typeof window !== 'undefined' ? window.__BICHOVERSO_STORAGE_ADAPTER__ : null);
  app.storage = adapter ? createStorage(adapter) : createStorage();
  let raw = null;
  try {
    raw = await app.storage.load();
  } catch (err) {
    console.warn('load falhou', err);
  }
  app.data = normalizeData(raw);
  app.sound = createSound(() => app.data.settings.sound !== false);
  enableFonts();
  installListeners();
  catchUp({ initial: true });
  loopTimer = setInterval(loop, 1000);
  loadPush();
  document.documentElement.classList.add('app-ready');
  return app;
}

if (typeof window !== 'undefined') {
  window.__BICHOVERSO__ = app;
  if (!window.__BICHOVERSO_NO_AUTOSTART__) {
    start().catch((err) => {
      console.error(err);
      showFatal('Não foi possível iniciar o BichoVerso. Tente recarregar a página.');
    });
  }
}
