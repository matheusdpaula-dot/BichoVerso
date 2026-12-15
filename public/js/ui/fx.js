// Lightweight celebration effects (CSS-driven). Skipped with prefers-reduced-motion.
import { h, prefersReducedMotion } from './dom.js';

const COLORS = ['#ffc83d', '#ff6b5b', '#3fb67a', '#4aa8ff', '#ff9ec4', '#ffffff'];

export function confetti(host, { count = 42 } = {}) {
  if (!host || prefersReducedMotion()) return;
  const layer = h('div', { class: 'confetti', 'aria-hidden': 'true' });
  for (let i = 0; i < count; i++) {
    const piece = h('i', {
      style: {
        left: `${Math.random() * 100}%`,
        background: COLORS[i % COLORS.length],
        animationDelay: `${Math.random() * 0.35}s`,
        animationDuration: `${1.6 + Math.random() * 1.1}s`,
        transform: `rotate(${Math.random() * 360}deg)`,
      },
    });
    piece.style.setProperty('--dx', `${(Math.random() - 0.5) * 120}px`);
    piece.style.setProperty('--rot', `${(Math.random() - 0.5) * 900}deg`);
    if (i % 3 === 0) piece.classList.add('round');
    layer.append(piece);
  }
  host.append(layer);
  setTimeout(() => layer.remove(), 3200);
}
