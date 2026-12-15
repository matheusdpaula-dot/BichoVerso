// UI test mock of public/js/render/index.js (contract §4): simple blob creature + scene. Only for UI tests.
let uidN = 0;
const SKY = { savanna: '#ffe6a8', rainforest: '#bfe8c8', ocean: '#7cc6f0', reef: '#86e0dc', river: '#a8dcf0', arctic: '#e6f4ff', desert: '#ffe0b0' };
const GROUND = { savanna: '#d9b45a', rainforest: '#3f9a5a', ocean: '#2f7fb8', reef: '#e8d8a0', river: '#5aa0c0', arctic: '#ffffff', desert: '#e8b870' };

export function petSVG(species, { stage = 'adult', mood = 'happy', size = 160 } = {}) {
  const id = `m${++uidN}`;
  const c = (species && species.colors) || { body: '#ccc', belly: '#eee', accent: '#555', eye: '#222' };
  if (stage === 'egg') {
    return `<svg viewBox="0 0 200 200" width="${size}" height="${size}" aria-hidden="true"><defs><radialGradient id="${id}" cx="40%" cy="35%"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="${c.belly}"/></radialGradient></defs>
      <ellipse cx="100" cy="176" rx="46" ry="8" fill="rgba(0,0,0,.15)"/><path d="M100 30c34 0 58 52 58 92a58 58 0 0 1-116 0c0-40 24-92 58-92z" fill="url(#${id})" stroke="${c.accent}" stroke-width="4"/>
      <circle cx="80" cy="110" r="9" fill="${c.body}"/><circle cx="118" cy="140" r="12" fill="${c.body}"/><circle cx="122" cy="88" r="6" fill="${c.body}"/></svg>`;
  }
  const s = { baby: 0.7, child: 0.82, adult: 0.95, elder: 0.95 }[stage] || 0.95;
  const eyes = mood === 'sleeping' || mood === 'dead'
    ? `<path d="M76 92q8 6 16 0M108 92q8 6 16 0" stroke="#222" stroke-width="4" fill="none" stroke-linecap="round"/>`
    : `<circle cx="84" cy="90" r="8" fill="${c.eye}"/><circle cx="116" cy="90" r="8" fill="${c.eye}"/><circle cx="86" cy="87" r="3" fill="#fff"/><circle cx="118" cy="87" r="3" fill="#fff"/>`;
  const mouth = ['happy', 'content'].includes(mood) ? 'M88 112q12 10 24 0' : 'M88 116q12 -8 24 0';
  return `<svg viewBox="0 0 200 200" width="${size}" height="${size}" aria-hidden="true"><defs><radialGradient id="${id}" cx="40%" cy="30%"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".4" stop-color="${c.body}"/><stop offset="1" stop-color="${c.accent}"/></radialGradient></defs>
    <ellipse cx="100" cy="178" rx="${50 * s}" ry="8" fill="rgba(0,0,0,.15)"/>
    <g transform="translate(100 110) scale(${s}) translate(-100 -110)">
      <circle cx="62" cy="52" r="16" fill="${c.body}"/><circle cx="138" cy="52" r="16" fill="${c.body}"/>
      <ellipse cx="100" cy="110" rx="66" ry="62" fill="url(#${id})"/><ellipse cx="100" cy="132" rx="38" ry="30" fill="${c.belly}"/>
      ${eyes}<path d="${mouth}" stroke="#222" stroke-width="4" fill="none" stroke-linecap="round"/>
    </g></svg>`;
}

export function createStage(container, opts) {
  const st = { ...opts };
  let tapCb = null;
  const root = document.createElement('div');
  root.className = 'mock-stage';
  root.style.cssText = 'position:absolute;inset:0;overflow:hidden;';
  const scene = document.createElement('div');
  scene.style.cssText = 'position:absolute;inset:0;';
  const pet = document.createElement('div');
  pet.style.cssText = 'position:absolute;left:50%;bottom:18%;width:46%;max-width:240px;aspect-ratio:1;transform:translateX(-50%);transition:transform .3s;cursor:pointer;';
  pet.addEventListener('click', () => tapCb && tapCb());
  const fx = document.createElement('div');
  fx.style.cssText = 'position:absolute;left:0;right:0;top:40%;text-align:center;font:700 22px sans-serif;color:#fff;text-shadow:0 2px 0 #0005;pointer-events:none;';
  root.append(scene, pet, fx);
  container.append(root);
  function draw() {
    const sky = st.night ? '#1b2850' : SKY[st.habitat] || '#bfe6ff';
    const ground = GROUND[st.habitat] || '#7cc46a';
    let poops = '';
    for (let i = 0; i < (st.poops || 0); i++) poops += `<span style="position:absolute;bottom:12%;left:${12 + i * 9}%;width:22px;height:18px;border-radius:50% 50% 40% 40%;background:#7a4a22"></span>`;
    scene.innerHTML = `<div style="position:absolute;inset:0;background:linear-gradient(${sky},${sky} 62%,${ground} 62%)"></div>${poops}`;
    pet.innerHTML = petSVG(st.species, { stage: st.stage, mood: st.mood, size: 240 });
    const svg = pet.querySelector('svg');
    if (svg) { svg.style.width = '100%'; svg.style.height = '100%'; }
  }
  draw();
  return {
    setSpecies(s) { st.species = s; draw(); },
    setStage(s) { st.stage = s; draw(); },
    setMood(m) { st.mood = m; draw(); },
    setNight(n) { st.night = !!n; draw(); },
    setHabitat(h) { st.habitat = h; draw(); },
    setPoops(n) { st.poops = n; draw(); },
    playAction(anim, { food } = {}) {
      fx.textContent = `${anim}${food ? ` (${food})` : ''}`;
      pet.style.transform = 'translateX(-50%) scale(1.08)';
      return new Promise((r) => setTimeout(() => { fx.textContent = ''; pet.style.transform = 'translateX(-50%)'; r(); }, 500));
    },
    onTap(cb) { tapCb = cb; },
    resize() {},
    destroy() { root.remove(); },
  };
}
