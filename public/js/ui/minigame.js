// "Brincar" mini-game: a ball pops up around the stage; tap it as many times as you can in ~10 s.
import { h, prefersReducedMotion } from './dom.js';
import { icon } from './icons.js';

const DURATION = 10000;
const TARGET = 15; // taps for a full bonus

const BALL_SVG = `<svg viewBox="0 0 64 64" aria-hidden="true">
<defs><radialGradient id="mgb" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#fff"/><stop offset=".25" stop-color="#ffe08a"/><stop offset="1" stop-color="#ffb81f"/></radialGradient></defs>
<ellipse cx="32" cy="60" rx="16" ry="3" fill="rgba(0,0,0,.18)"/>
<circle cx="32" cy="30" r="26" fill="url(#mgb)" stroke="#1f2a44" stroke-width="3"/>
<path d="M8 25c10 6 38 6 48 0" fill="none" stroke="#ff6b5b" stroke-width="5" stroke-linecap="round"/>
<path d="M10 39c10 5 34 5 44 0" fill="none" stroke="#4aa8ff" stroke-width="5" stroke-linecap="round"/>
<ellipse cx="23" cy="16" rx="6" ry="3.5" fill="#fff" opacity=".8" transform="rotate(-25 23 16)"/>
</svg>`;

/**
 * @returns {Promise<{bonus:number, score:number, skipped:boolean} | null>} null = cancelled
 */
export function runMinigame(host, { sound, petName = 'seu bicho' } = {}) {
  return new Promise((resolve) => {
    const reduced = prefersReducedMotion();
    const layer = h('div', { class: 'minigame', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Brincadeira' });
    const prevFocus = document.activeElement;
    let finished = false;
    let timers = [];
    let raf = 0;

    function cleanup(result) {
      if (finished) return;
      finished = true;
      timers.forEach(clearTimeout);
      timers = [];
      cancelAnimationFrame(raf);
      document.removeEventListener('keydown', onKey, true);
      layer.classList.add('out');
      setTimeout(() => layer.remove(), 220);
      try { prevFocus?.focus?.({ preventScroll: true }); } catch { /* ignore */ }
      resolve(result);
    }
    function onKey(e) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cleanup(null); }
    }

    // ---------- intro
    const start = h('button', { class: 'btn btn-primary btn-lg', type: 'button', autofocus: true }, icon('play'), h('span', { text: 'Começar!' }));
    const quick = h('button', { class: 'btn btn-soft', type: 'button' }, h('span', { text: 'Brincar rápido' }));
    const cancel = h('button', { class: 'icon-btn mg-cancel', type: 'button', 'aria-label': 'Cancelar brincadeira' }, icon('close'));
    const intro = h('div', { class: 'mg-card' },
      cancel,
      h('div', { class: 'mg-ball-preview', html: BALL_SVG }),
      h('h2', { class: 'mg-title', text: 'Hora de brincar!' }),
      h('p', { class: 'mg-text' }, 'Toque na bolinha o máximo de vezes que conseguir em 10 segundos. Quanto mais toques, mais feliz ', h('strong', { text: petName }), ' fica!'),
      h('div', { class: 'mg-actions' }, quick, start));
    layer.append(intro);
    host.append(layer);
    document.addEventListener('keydown', onKey, true);
    requestAnimationFrame(() => {
      layer.classList.add('in');
      try { start.focus({ preventScroll: true }); } catch { /* ignore */ }
    });

    cancel.addEventListener('click', () => cleanup(null));
    quick.addEventListener('click', () => cleanup({ bonus: 0, score: 0, skipped: true }));
    start.addEventListener('click', () => { sound?.unlock?.(); begin(); });

    // ---------- game
    function begin() {
      intro.remove();
      let score = 0;
      const scoreEl = h('strong', { class: 'mg-score', text: '0' });
      const fill = h('div', { class: 'mg-timer-fill' });
      const hud = h('div', { class: 'mg-hud' },
        h('div', { class: 'mg-timer', 'aria-hidden': 'true' }, fill),
        h('div', { class: 'mg-score-wrap', 'aria-live': 'polite' }, scoreEl, h('span', { text: ' toques' })));
      const ball = h('button', { class: 'mg-ball', type: 'button', 'aria-label': 'Bolinha! Toque nela', html: BALL_SVG });
      const field = h('div', { class: 'mg-field' }, ball);
      layer.append(hud, field);
      layer.classList.add('playing');

      const t0 = performance.now();
      const tickTimer = () => {
        const p = Math.min(1, (performance.now() - t0) / DURATION);
        fill.style.transform = `scaleX(${1 - p})`;
        if (p < 1 && !finished) raf = requestAnimationFrame(tickTimer);
      };
      raf = requestAnimationFrame(tickTimer);

      let size = 76;
      function move() {
        const r = field.getBoundingClientRect();
        const w = Math.max(80, r.width);
        const hgt = Math.max(80, r.height);
        const x = 8 + Math.random() * Math.max(1, w - size - 16);
        const y = 8 + Math.random() * Math.max(1, hgt - size - 16);
        ball.style.width = `${size}px`;
        ball.style.height = `${size}px`;
        ball.style.transform = `translate(${x.toFixed(0)}px, ${y.toFixed(0)}px)`;
      }
      let autoMove = 0;
      const scheduleAuto = () => {
        clearTimeout(autoMove);
        autoMove = setTimeout(() => { if (!finished) { move(); scheduleAuto(); } }, 1250);
        timers.push(autoMove);
      };
      function hit(e) {
        e.preventDefault();
        if (finished) return;
        score += 1;
        scoreEl.textContent = String(score);
        sound?.play?.('pop');
        if (!reduced) {
          const r = ball.getBoundingClientRect();
          const fr = field.getBoundingClientRect();
          const pop = h('span', { class: 'mg-pop', text: '+1', style: { left: `${r.left - fr.left + r.width / 2}px`, top: `${r.top - fr.top}px` } });
          field.append(pop);
          setTimeout(() => pop.remove(), 650);
        }
        size = Math.max(52, size - 1.5);
        move();
        scheduleAuto();
      }
      ball.addEventListener('pointerdown', hit);
      ball.addEventListener('click', (e) => { if (e.detail === 0) hit(e); }); // keyboard activation
      requestAnimationFrame(() => { move(); try { ball.focus({ preventScroll: true }); } catch { /* ignore */ } });
      scheduleAuto();

      timers.push(setTimeout(() => {
        ball.disabled = true;
        ball.remove();
        const bonus = Math.max(0, Math.min(1, score / TARGET));
        const stars = bonus >= 0.85 ? 3 : bonus >= 0.45 ? 2 : score > 0 ? 1 : 0;
        const msg = stars === 3 ? 'Incrível!' : stars === 2 ? 'Muito bem!' : stars === 1 ? 'Boa!' : 'Ops, a bolinha fugiu!';
        const starRow = h('div', { class: 'mg-stars', 'aria-label': `${stars} de 3 estrelas` },
          [0, 1, 2].map((i) => h('span', { class: `mg-star ${i < stars ? 'on' : ''}` }, icon('star'))));
        const result = h('div', { class: 'mg-card mg-result' },
          starRow,
          h('h2', { class: 'mg-title', text: msg }),
          h('p', { class: 'mg-text', text: score === 1 ? 'Você acertou 1 vez.' : `Você acertou ${score} vezes.` }));
        layer.append(result);
        hud.classList.add('done');
        sound?.play?.(stars >= 2 ? 'celebrate' : 'play');
        timers.push(setTimeout(() => cleanup({ bonus, score, skipped: false }), 1300));
      }, DURATION));
    }
  });
}
