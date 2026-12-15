// Tiny synthesized blips with WebAudio. No audio files. Only starts after a user gesture.

const SEQUENCES = {
  // [freq, duration, {type, slideTo, gain, delay}]
  feed: [[523, 0.08], [659, 0.08], [784, 0.13]],
  snack: [[784, 0.07], [988, 0.12]],
  water: [[880, 0.09, { slideTo: 520, type: 'sine' }], [740, 0.09, { slideTo: 440 }], [620, 0.12, { slideTo: 380 }]],
  medicate: [[440, 0.1, { type: 'triangle' }], [554, 0.1, { type: 'triangle' }], [659, 0.18, { type: 'triangle' }]],
  play: [[523, 0.07], [659, 0.07], [784, 0.07], [1046, 0.14]],
  clean: [[1400, 0.05, { type: 'triangle', gain: 0.08 }], [1700, 0.05, { type: 'triangle', gain: 0.08 }], [1300, 0.05, { type: 'triangle', gain: 0.08 }], [1900, 0.08, { type: 'triangle', gain: 0.08 }]],
  sleep: [[660, 0.16, { slideTo: 440 }], [440, 0.26, { slideTo: 330 }]],
  wake: [[392, 0.1], [523, 0.1], [659, 0.18]],
  pet: [[620, 0.07, { slideTo: 760 }], [760, 0.11, { slideTo: 900 }]],
  refuse: [[220, 0.12, { type: 'square', gain: 0.06 }], [196, 0.18, { type: 'square', gain: 0.06 }]],
  hatch: [[523, 0.09], [659, 0.09], [784, 0.09], [1046, 0.12], [784, 0.08], [1046, 0.24]],
  grow: [[392, 0.08], [523, 0.08], [659, 0.08], [784, 0.2]],
  celebrate: [[659, 0.09], [784, 0.09], [988, 0.09], [1318, 0.26]],
  tap: [[1200, 0.03, { type: 'triangle', gain: 0.06 }]],
  pop: [[700, 0.05, { slideTo: 1200, gain: 0.12 }]],
  alert: [[880, 0.08], [660, 0.12]],
  sad: [[440, 0.2, { slideTo: 392 }], [349, 0.36, { slideTo: 330 }]],
};

export function createSound(isEnabled) {
  let ctx = null;
  let master = null;
  let unlocked = false;

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.7;
      master.connect(ctx.destination);
    } catch {
      ctx = null;
    }
    return ctx;
  }

  /** Call from a user gesture handler. */
  function unlock() {
    unlocked = true;
    if (!isEnabled()) return;
    const c = ensure();
    if (c && c.state === 'suspended') c.resume().catch(() => {});
  }

  function tone(c, t0, freq, dur, o = {}) {
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (o.slideTo) osc.frequency.exponentialRampToValueAtTime(o.slideTo, t0 + dur);
    const peak = o.gain ?? 0.16;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  function play(name) {
    if (!unlocked || !isEnabled()) return;
    const seq = SEQUENCES[name];
    if (!seq) return;
    const c = ensure();
    if (!c) return;
    try {
      if (c.state === 'suspended') c.resume().catch(() => {});
      let t = c.currentTime + 0.01;
      for (const [f, d, o] of seq) {
        tone(c, t, f, d, o);
        t += d * 0.92;
      }
    } catch {
      /* audio is optional */
    }
  }

  return { play, unlock };
}
