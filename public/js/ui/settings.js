// "Ajustes": notifications (+ iOS how-to), test push, time speed, sound, server URL, encyclopedia, restart.
import { TIME_SCALES } from '../core/sim.js';
import { h, uid, safe } from './dom.js';
import { icon } from './icons.js';
import { openSheet, confirmDialog, toast } from './sheet.js';

function switchControl(labelId, checked) {
  const b = h('button', { class: 'switch', type: 'button', role: 'switch', 'aria-checked': String(!!checked), 'aria-labelledby': labelId },
    h('span', { class: 'switch-knob', 'aria-hidden': 'true' }));
  return b;
}
function setSwitch(b, on) { b.setAttribute('aria-checked', String(!!on)); }

/** Illustrated how-to for iPhone/iPad: Share → Add to Home Screen → open from icon → enable. */
export function iosHowTo() {
  const step = (n, ico, title, text, mock) => h('li', { class: 'howto-step' },
    h('span', { class: 'howto-num', text: String(n) }),
    h('div', { class: 'howto-mock' }, mock),
    h('div', { class: 'howto-text' }, h('strong', null, title), h('span', { text })));
  const safariBar = h('div', { class: 'mock-bar' }, h('span', { class: 'mock-dot' }), h('span', { class: 'mock-share' }, icon('share')), h('span', { class: 'mock-dot' }));
  const menu = h('div', { class: 'mock-menu' }, h('span', { class: 'mock-row' }), h('span', { class: 'mock-row mock-row-hl' }, icon('plusSquare'), h('span', { text: 'Tela de Início' })), h('span', { class: 'mock-row' }));
  const home = h('div', { class: 'mock-home' }, h('span', { class: 'mock-app' }), h('span', { class: 'mock-app mock-app-bv' }, icon('egg')), h('span', { class: 'mock-app' }));
  return h('div', { class: 'howto', role: 'note' },
    h('p', { class: 'howto-lead' }, icon('info'), h('span', { text: 'No iPhone, as notificações só funcionam com o BichoVerso instalado na Tela de Início:' })),
    h('ol', { class: 'howto-steps' },
      step(1, 'share', 'Toque em Compartilhar', 'o quadrado com a setinha, na barra do Safari.', safariBar),
      step(2, 'plusSquare', 'Adicionar à Tela de Início', 'role a lista e toque nessa opção.', menu),
      step(3, 'egg', 'Abra pelo ícone', 'e ative as notificações aqui nos Ajustes.', home)));
}

export function openSettingsSheet(app) {
  const s = app.data.settings;

  // ---------- notifications
  const notifLabelId = uid('lbl');
  const notifSwitch = switchControl(notifLabelId, s.notifications);
  const notifStatus = h('p', { class: 'setting-status' });
  const testBtn = h('button', { class: 'btn btn-soft btn-sm', type: 'button' }, icon('bell'), h('span', { text: 'Enviar notificação de teste' }));
  const howtoSlot = h('div');

  function renderNotif() {
    const st = app.notifStatus();
    notifStatus.textContent = st.text;
    notifStatus.dataset.tone = st.tone || 'info';
    setSwitch(notifSwitch, app.data.settings.notifications);
    testBtn.hidden = !app.data.settings.notifications;
    const sup = app.push ? safe(() => app.push.pushSupport(), null) : null;
    howtoSlot.replaceChildren();
    if (sup && sup.ios && !sup.standalone && !sup.artifact) howtoSlot.append(iosHowTo());
  }
  notifSwitch.addEventListener('click', async () => {
    if (notifSwitch.disabled) return;
    notifSwitch.disabled = true;
    notifSwitch.classList.add('busy');
    const want = !app.data.settings.notifications;
    try {
      await app.setNotifications(want);
    } finally {
      notifSwitch.disabled = false;
      notifSwitch.classList.remove('busy');
      renderNotif();
    }
  });
  testBtn.addEventListener('click', async () => {
    testBtn.disabled = true;
    try { await app.sendTest(); } finally { testBtn.disabled = false; }
  });

  const notifSection = h('section', { class: 'setting-card' },
    h('div', { class: 'setting-row' },
      h('span', { class: 'setting-ico tone-sun' }, icon('bell')),
      h('div', { class: 'setting-text' }, h('strong', { id: notifLabelId, text: 'Notificações no celular' }), h('span', { class: 'setting-hint', text: 'Avisos quando seu bicho precisar de você, mesmo com o app fechado.' })),
      notifSwitch),
    notifStatus,
    howtoSlot,
    h('div', { class: 'setting-actions' }, testBtn));

  // ---------- time scale
  const scales = Array.isArray(TIME_SCALES) && TIME_SCALES.length ? TIME_SCALES : [1, 10, 60];
  const seg = h('div', { class: 'segmented', role: 'group', 'aria-label': 'Velocidade do tempo' });
  const segBtns = scales.map((sc) => {
    const b = h('button', { class: 'seg-btn', type: 'button', 'aria-pressed': String((s.timeScale || 1) === sc), dataset: { scale: String(sc) } }, `${sc}×`);
    b.addEventListener('click', () => {
      if (Number(app.data.settings.timeScale || 1) === sc) return;
      app.setTimeScale(sc);
      segBtns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      scaleHint.textContent = scaleText(sc);
    });
    seg.append(b);
    return b;
  });
  function scaleText(sc) {
    if (sc === 1) return 'Tempo real: 1 minuto aqui é 1 minuto no jogo. É o jeito normal de jogar.';
    if (sc === 60) return 'No 60×, 1 minuto real vale 1 hora no jogo — ótimo para testar as notificações. Seu bicho vai precisar de você bem mais rápido!';
    return `No ${sc}×, 1 minuto real vale ${sc} minutos no jogo.`;
  }
  const scaleHint = h('p', { class: 'setting-hint block', text: scaleText(Number(s.timeScale || 1)) });
  const timeSection = h('section', { class: 'setting-card' },
    h('div', { class: 'setting-row' },
      h('span', { class: 'setting-ico tone-sky' }, icon('speed')),
      h('div', { class: 'setting-text' }, h('strong', { text: 'Velocidade do tempo (modo de teste)' }))),
    seg, scaleHint);

  // ---------- sound
  const soundLabelId = uid('lbl');
  const soundSwitch = switchControl(soundLabelId, s.sound !== false);
  soundSwitch.addEventListener('click', () => {
    const on = !(app.data.settings.sound !== false);
    app.setSound(on);
    setSwitch(soundSwitch, on);
    soundIco.replaceChildren(icon(on ? 'soundOn' : 'soundOff'));
  });
  const soundIco = h('span', { class: 'setting-ico tone-leaf' }, icon(s.sound !== false ? 'soundOn' : 'soundOff'));
  const soundSection = h('section', { class: 'setting-card' },
    h('div', { class: 'setting-row' }, soundIco,
      h('div', { class: 'setting-text' }, h('strong', { id: soundLabelId, text: 'Sons' }), h('span', { class: 'setting-hint', text: 'Bipezinhos fofos nos cuidados.' })),
      soundSwitch));

  // ---------- pet
  const encBtn = h('button', { class: 'list-btn', type: 'button' }, icon('book'), h('span', { text: 'Ver enciclopédia do bicho' }), icon('chevron', 'list-chev'));
  const zooBtn = h('button', { class: 'list-btn', type: 'button' }, icon('paw'), h('span', { text: 'Abrir o Zoológico' }), icon('chevron', 'list-chev'));
  encBtn.addEventListener('click', () => app.openEncyclopedia());
  zooBtn.addEventListener('click', () => app.openZoo());
  const aboutBtn = h('button', { class: 'list-btn', type: 'button' }, icon('info'), h('span', { text: 'Sobre e privacidade' }), icon('chevron', 'list-chev'));
  aboutBtn.addEventListener('click', () => app.openAbout?.());
  const petSection = h('section', { class: 'setting-card list-card' }, app.species ? encBtn : null, zooBtn, aboutBtn);

  // ---------- advanced
  const urlId = uid('url');
  const urlInput = h('input', { id: urlId, class: 'text-input', type: 'url', inputmode: 'url', placeholder: app.defaultServerUrl ? 'Vazio = servidor padrão do jogo' : 'Vazio = mesmo endereço do app', value: s.serverUrl || '', autocomplete: 'off', spellcheck: 'false', autocapitalize: 'off' });
  const saveUrl = () => {
    const v = urlInput.value.trim().replace(/\/+$/, '');
    if (v && !/^https?:\/\/[^\s]+$/i.test(v)) {
      toast('Endereço inválido. Use algo como https://meu-servidor.com', { kind: 'warn', group: 'settings' });
      return;
    }
    if (v !== (app.data.settings.serverUrl || '')) {
      app.setServerUrl(v);
      toast(v ? 'Servidor salvo.' : app.defaultServerUrl ? 'Usando o servidor padrão do jogo.' : 'Usando o mesmo endereço do app.', { kind: 'good', group: 'settings' });
    }
  };
  urlInput.addEventListener('change', saveUrl);
  urlInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); urlInput.blur(); } });
  const adv = h('details', { class: 'setting-card advanced' },
    h('summary', null, icon('server'), h('span', { text: 'Avançado' }), icon('chevron', 'summary-chev')),
    h('label', { class: 'field-label', for: urlId, text: 'Servidor de notificações' }),
    urlInput,
    h('p', { class: 'setting-hint block', text: 'Só mude se o servidor de push estiver em outro endereço.' }));

  // ---------- danger
  const restartBtn = h('button', { class: 'btn btn-danger-soft btn-block', type: 'button' }, icon('restart'), h('span', { text: 'Recomeçar' }));
  restartBtn.addEventListener('click', async () => {
    const yes = await confirmDialog({
      title: 'Recomeçar do zero?',
      message: app.data.pet
        ? `${app.data.pet.name} será solto(a) e você vai escolher um novo bicho. Seu Zoológico continua guardado.`
        : 'Você vai voltar para a escolha de bicho. Seu Zoológico continua guardado.',
      confirmText: 'Recomeçar',
      cancelText: 'Cancelar',
      danger: true,
    });
    if (yes) {
      sheet.close('restart');
      app.restart();
    }
  });

  const content = h('div', { class: 'settings' },
    h('h3', { class: 'settings-group', text: 'Notificações' }), notifSection,
    h('h3', { class: 'settings-group', text: 'Jogo' }), timeSection, soundSection, petSection,
    adv,
    h('div', { class: 'danger-zone' }, restartBtn),
    h('p', { class: 'about', text: 'BichoVerso · feito com carinho para quem ama bichos' }));

  const sheet = openSheet({ title: 'Ajustes', content, size: 'full', className: 'sheet-settings', headerExtra: h('span', { class: 'sheet-head-ico' }, icon('gear')) });
  renderNotif();
  return sheet;
}
