// One-time invitation to turn on phone notifications (shown after the egg hatches), and the
// "Sobre e privacidade" sheet. New players rarely open Ajustes, so we ask once, at a happy moment.
import { h } from './dom.js';
import { icon } from './icons.js';
import { openSheet } from './sheet.js';
import { iosHowTo } from './settings.js';

/**
 * @param {object} app  main app object (app.setNotifications must be called from the tap itself)
 * @param {{ name: string, iosNeedsInstall: boolean }} o
 */
export function openNotificationInvite(app, { name, iosNeedsInstall }) {
  const lead = h('p', { class: 'invite-lead' });
  lead.textContent = `Eu te aviso no celular quando ${name} estiver com fome, com sede, doente ou quiser brincar — mesmo com o jogo fechado.`;
  const art = h('div', { class: 'invite-art', 'aria-hidden': 'true' }, icon('bell', 'invite-bell', 44));

  if (iosNeedsInstall) {
    const ok = h('button', { class: 'btn btn-primary btn-block', type: 'button' }, h('span', { text: 'Entendi' }));
    const sheet = openSheet({
      title: 'Quer receber avisos?',
      className: 'sheet-invite',
      content: h('div', { class: 'invite' }, art, lead, iosHowTo()),
      actions: [ok],
    });
    ok.addEventListener('click', () => sheet.close('ok'));
    return sheet;
  }

  const yes = h('button', { class: 'btn btn-primary btn-block', type: 'button', autofocus: '' }, icon('bell'), h('span', { text: 'Ativar avisos' }));
  const later = h('button', { class: 'btn btn-ghost btn-block', type: 'button' }, h('span', { text: 'Agora não' }));
  const note = h('p', { class: 'setting-hint block', text: 'Dá para mudar quando quiser em Ajustes.' });
  const sheet = openSheet({
    title: 'Quer receber avisos?',
    className: 'sheet-invite',
    content: h('div', { class: 'invite' }, art, lead, note),
    actions: [yes, later],
  });
  yes.addEventListener('click', () => {
    yes.disabled = true;
    // Called synchronously inside the tap: iOS/Safari only show the permission prompt from a user gesture.
    const p = app.setNotifications(true);
    Promise.resolve(p).finally(() => sheet.close('enabled'));
  });
  later.addEventListener('click', () => sheet.close('later'));
  return sheet;
}

export function openAboutSheet() {
  const p = (text) => h('p', { text });
  const content = h('div', { class: 'about-sheet' },
    h('h3', { class: 'settings-group', text: 'O jogo' }),
    p('BichoVerso é um bichinho virtual: escolha um animal, choque o ovo e cuide dele com comida, água, remédio e brincadeiras. O tempo do jogo continua passando mesmo com o app fechado.'),
    h('h3', { class: 'settings-group', text: 'Seus dados' }),
    p(window.__BICHOVERSO_ARTIFACT__ === true
      ? 'Nesta versão de teste aberta dentro do Claude, seu bicho, seu Zoológico e seus ajustes ficam guardados na sua conta do Claude, visíveis só para você.'
      : 'Seu bicho, seu Zoológico e seus ajustes ficam guardados só neste aparelho, no navegador. Não pedimos nome, e-mail, senha nem login.'),
    p('Se você ativar os avisos, o servidor do jogo guarda apenas o necessário para avisar na hora certa: o estado do seu bicho (nome e espécie inclusos) e o endereço de notificação que o navegador cria para este aparelho. Desativar os avisos apaga essas informações do servidor, e aparelhos sem uso por 45 dias são apagados automaticamente.'),
    p('Apagar os dados do site no navegador (ou desinstalar o app) apaga o seu bicho para sempre.'),
    h('h3', { class: 'settings-group', text: 'Créditos' }),
    p('Desenhos dos animais gerados pelo próprio jogo. A busca online de espécies usa a base pública do iNaturalist; as fotos mostradas lá pertencem aos seus autores, com os créditos indicados em cada ficha.'));
  return openSheet({ title: 'Sobre e privacidade', content, size: 'full', className: 'sheet-about', headerExtra: h('span', { class: 'sheet-head-ico' }, icon('info')) });
}
