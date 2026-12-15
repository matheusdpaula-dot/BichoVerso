// Test-only mock of public/js/core/sim.js (predictEvents only), used by tests/server*.test.mjs
// via the server's simModule option / SIM_MODULE env. Deterministic and tiny.
//  - pet.testEvents: explicit events [{type, at, vAt?, severity?, title?, body?}] (returned when at in (now, now+horizon])
//  - otherwise: hunger decays linearly (100 -> 0 in 16 virtual hours / metabolism) from pet.stats.hunger at pet.clock.anchorReal;
//    emits 'hungry' (warn) when crossing 30 and 'starving' (danger) when crossing 10.
const HOUR = 3600e3;

export function virtualToReal(pet, v) {
  const c = pet.clock || { scale: 1, anchorReal: 0, anchorVirtual: 0 };
  return c.anchorReal + (v - c.anchorVirtual) / (c.scale || 1);
}

export function predictEvents(pet, species, now, horizonMs = 3 * 24 * HOUR) {
  if (!pet || pet.alive === false) return [];
  const end = now + horizonMs;
  if (Array.isArray(pet.testEvents)) {
    return pet.testEvents
      .filter((e) => e.at > now && e.at <= end)
      .map((e) => ({
        type: e.type,
        at: e.at,
        vAt: e.vAt ?? e.at,
        severity: e.severity || 'info',
        notify: e.notify ?? true,
        title: e.title ?? `T:${e.type}`,
        body: e.body ?? `B:${e.type}`,
      }));
  }
  const c = pet.clock || { scale: 1, anchorReal: now, anchorVirtual: now };
  const rate = (100 / (16 * HOUR)) * ((species && species.metabolism) || 1); // points per virtual ms
  const h0 = pet.stats?.hunger ?? 100;
  const out = [];
  for (const [type, threshold, severity] of [
    ['hungry', 30, 'warn'],
    ['starving', 10, 'danger'],
  ]) {
    if (h0 <= threshold) continue;
    const vAt = Math.round(c.anchorVirtual + (h0 - threshold) / rate);
    const at = virtualToReal(pet, vAt);
    if (at > now && at <= end) {
      out.push({
        type,
        at,
        vAt,
        severity,
        notify: true,
        title: type === 'hungry' ? '🍽️ Com fome' : '⚠️ Morrendo de fome!',
        body: `${pet.name || 'Seu bicho'} ${type === 'hungry' ? 'está com fome.' : 'está faminto!'}`,
      });
    }
  }
  return out.sort((a, b) => a.at - b.at);
}
