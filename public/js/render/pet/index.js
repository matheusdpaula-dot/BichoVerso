// Pet assembly: normalizes a species record, derives palette for stage/mood, dispatches to the body-plan
// builder and returns markup + anchors (+ bbox) in pet space (ground y = 0, facing right).
import { PLANS, PATTERNS, FEATURES, isSwimmer, isFlyer } from '../../data/plans.js';
import { validHex, mix, desaturate, lighten, darken, hash, BB, bbReset, f } from '../util.js';
import { makePalette, baseDefs, patternDef } from './kit.js';
import { quadruped } from './quadruped.js';
import { primate, hopper, bat } from './primate.js';
import { bird } from './bird.js';
import { fish, marineMammal } from './fish.js';
import { reptile, amphibian } from './reptile.js';
import { insect, arachnid } from './bugs.js';
import { crustacean, mollusk, cnidarian, echinoderm, worm } from './sea.js';

const BUILDERS = {
  quadruped, primate, hopper, bat, bird, marine_mammal: marineMammal, fish, reptile, amphibian,
  insect, arachnid, crustacean, mollusk, cnidarian, echinoderm, worm,
};

const CLASS_PLAN = {
  mammal: ['quadruped', 'canine'], bird: ['bird', 'songbird'], reptile: ['reptile', 'lizard'], amphibian: ['amphibian', 'frog'],
  fish: ['fish', 'generic'], insect: ['insect', 'beetle'], arachnid: ['arachnid', 'spider'], crustacean: ['crustacean', 'crab'],
  mollusk: ['mollusk', 'snail'], cnidarian: ['cnidarian', 'jellyfish'], echinoderm: ['echinoderm', 'starfish'], annelid: ['worm', 'earthworm'],
};

const DEFAULT_COLORS = {
  body: '#c9a27c', belly: '#f4e6cf', accent: '#6b4a2f', eye: '#5a3a22',
};

export const MOODS = ['happy', 'content', 'hungry', 'thirsty', 'bored', 'sad', 'tired', 'dirty', 'sick', 'critical', 'sleeping', 'dead', 'graduated', 'egg'];

/** Make a safe, complete species-like object from arbitrary input. */
export function normalizeSpecies(sp) {
  const s = sp && typeof sp === 'object' ? sp : {};
  let plan = typeof s.plan === 'string' && PLANS[s.plan] ? s.plan : null;
  let variant = plan && PLANS[plan].variants.includes(s.variant) ? s.variant : null;
  if (!plan) {
    const cp = CLASS_PLAN[s.cls] || ['quadruped', 'canine'];
    plan = cp[0]; variant = cp[1];
  }
  if (!variant) variant = PLANS[plan].variants[0];
  const col = s.colors && typeof s.colors === 'object' ? s.colors : {};
  const colors = {
    body: validHex(col.body, DEFAULT_COLORS.body),
    belly: validHex(col.belly, null),
    accent: validHex(col.accent, null),
    eye: validHex(col.eye, DEFAULT_COLORS.eye),
  };
  if (!colors.belly) colors.belly = lighten(colors.body, 0.55);
  if (!colors.accent) colors.accent = darken(colors.body, 0.45);
  const features = Array.isArray(s.features) ? s.features.filter((x) => typeof x === 'string' && x in FEATURES) : [];
  const pattern = PATTERNS.includes(s.pattern) ? s.pattern : 'none';
  return {
    id: typeof s.id === 'string' ? s.id : String(s.name || 'bicho'),
    name: typeof s.name === 'string' ? s.name : '',
    cls: s.cls, plan, variant, colors, features, pattern,
    size: ['tiny', 'small', 'medium', 'large', 'huge'].includes(s.size) ? s.size : 'medium',
    habitat: typeof s.habitat === 'string' ? s.habitat : 'forest',
    diet: s.diet,
    nocturnal: !!s.nocturnal,
  };
}

const STAGE_K = {
  baby: { head: 1.3, eye: 1.3, body: 0.74, leg: 0.6, baby: true },
  child: { head: 1.14, eye: 1.14, body: 0.87, leg: 0.8, child: true },
  adult: { head: 1, eye: 1, body: 1, leg: 1 },
  elder: { head: 1, eye: 0.96, body: 1, leg: 0.95, elder: true },
};
const SIZE_K = {
  tiny: { head: 1.08, chunk: 0.92 }, small: { head: 1.04, chunk: 0.96 }, medium: { head: 1, chunk: 1 },
  large: { head: 0.97, chunk: 1.06 }, huge: { head: 0.94, chunk: 1.12 },
};

/** Face state for a mood (+ temporary action moods: yuck, joy, grumpy, eat). */
export function faceFor(mood) {
  switch (mood) {
    case 'happy': return { eyes: 'open', mouth: 'open', blush: 0.9 };
    case 'content': return { eyes: 'open', mouth: 'smile', blush: 0.5 };
    case 'hungry': return { eyes: 'open', mouth: 'o', look: [0.5, -0.8], drool: true, brows: 'worried', blush: 0 };
    case 'thirsty': return { eyes: 'open', mouth: 'tongue', look: [0.4, -0.7], brows: 'worried', blush: 0 };
    case 'bored': return { eyes: 'droopy', mouth: 'flat', look: [-0.5, 0.3], blush: 0 };
    case 'sad': return { eyes: 'sad', mouth: 'frown', brows: 'sad', look: [0, 0.5], blush: 0 };
    case 'tired': return { eyes: 'half', mouth: 'yawn', blush: 0 };
    case 'dirty': return { eyes: 'droopy', mouth: 'wavy', brows: 'worried', blush: 0 };
    case 'sick': return { eyes: 'swirl', mouth: 'wavy', brows: 'sad', blush: 0 };
    case 'critical': return { eyes: 'worried', mouth: 'frown', brows: 'worried', blush: 0 };
    case 'sleeping': return { eyes: 'closed', mouth: 'smile', blush: 0.35 };
    case 'dead': return { eyes: 'closed', mouth: 'smile', blush: 0.2 };
    case 'graduated': return { eyes: 'happy', mouth: 'open', blush: 1 };
    case 'yuck': return { eyes: 'squeeze', mouth: 'wavy', blush: 0 };
    case 'joy': return { eyes: 'happy', mouth: 'open', blush: 1 };
    case 'grumpy': return { eyes: 'open', mouth: 'frown', brows: 'angry', blush: 0 };
    case 'eat': return { eyes: 'happy', mouth: 'o', blush: 0.7 };
    default: return { eyes: 'open', mouth: 'smile', blush: 0.5 };
  }
}

/** Motion kind for the stage idle loop. */
export function motionOf(sp) {
  if (sp.plan === 'cnidarian' && sp.variant === 'anemone') return 'sessile';
  if (sp.plan === 'mollusk' && sp.variant === 'bivalve') return 'sessile';
  if (sp.plan === 'quadruped' && sp.variant === 'sloth') return 'hang';
  if (isSwimmer(sp)) return 'swim';
  if (isFlyer(sp)) return 'fly';
  if (sp.plan === 'echinoderm') return 'sessile';
  return 'ground';
}

/** Beak & leg default colors per bird variant. */
const BIRD_BEAK = {
  songbird: '#f2a33a', raptor: '#f5c23b', owl: '#c8b28a', parrot: '#3b3434', waterfowl: '#f39a2b', wader: '#3a3232',
  penguin: '#2b2a30', ratite: '#e7b28f', gamebird: '#f2c14e', hummingbird: '#2a2a2e', toucan: null, seabird: '#f4c430',
};
const BIRD_LEG = {
  songbird: '#d98a52', raptor: '#f2c23b', owl: '#b8a27a', parrot: '#8a7a74', waterfowl: '#f39a2b', wader: '#d76b84',
  penguin: '#f08a3c', ratite: '#d9a58a', gamebird: '#e8b04a', hummingbird: '#3a3236', toucan: '#6a8ac0', seabird: '#f2b25a',
};

/**
 * Build the pet. Returns { svg, defs, anchors, bbox, motion, sp, ghost }.
 * opts: { stage, mood, anim, u, faceOverride }
 */
export function buildPet(species, opts = {}) {
  const sp = normalizeSpecies(species);
  const stage = STAGE_K[opts.stage] ? opts.stage : 'adult';
  const mood = opts.mood || 'happy';
  const u = opts.u;
  const K = { ...STAGE_K[stage] };
  if (sp.features.includes('big-eyes')) K.eye *= 1.25;
  // ----- palette
  let { body, belly, accent, eye } = sp.colors;
  const ghost = mood === 'dead';
  if (stage === 'baby') { body = mix(body, '#ffffff', 0.16); belly = mix(belly, '#ffffff', 0.14); accent = mix(accent, '#ffffff', 0.08); }
  if (stage === 'elder') { body = lighten(desaturate(body, 0.3), 0.05); belly = desaturate(belly, 0.2); accent = desaturate(accent, 0.3); }
  if (mood === 'sick') { body = mix(body, '#a6d36a', 0.3); belly = mix(belly, '#c9e89a', 0.25); }
  if (mood === 'critical') { body = mix(desaturate(body, 0.4), '#ffffff', 0.38); belly = mix(belly, '#ffffff', 0.3); accent = mix(accent, '#ffffff', 0.3); }
  if (ghost) { body = mix(body, '#eef4ff', 0.82); belly = '#ffffff'; accent = mix(accent, '#dfe8ff', 0.7); eye = '#8aa0d8'; }
  let beak = BIRD_BEAK[sp.variant] || (sp.plan === 'reptile' ? '#c9b48a' : '#f2a93b');
  if (sp.plan === 'bird' && sp.variant === 'toucan') beak = accent;
  if (sp.plan === 'bird' && sp.features.includes('beak-big') && sp.variant !== 'toucan' && sp.variant !== 'seabird') beak = mix(accent, '#f2c14e', 0.3);
  const leg = sp.plan === 'bird' ? (sp.variant === 'wader' && hueish(body) ? body : BIRD_LEG[sp.variant] || '#e8a04a') : '#e8a04a';
  const c = makePalette({ body, belly, accent, eye, beak: ghost ? '#e9eefc' : beak, leg: ghost ? '#e9eefc' : leg }, sp.plan);
  if (ghost) c.line = '#9aa8d0';
  const ctx = {
    u, c, sp, F: new Set(sp.features), plan: sp.plan, variant: sp.variant, habitat: sp.habitat,
    pattern: ghost ? 'none' : sp.pattern, patOn: !ghost && sp.pattern !== 'none', patOp: 0.92, patRot: 0, patScale: 1,
    stage, mood, K, sz: SIZE_K[sp.size], lw: 1, anim: !!opts.anim,
    face: { ...faceFor(opts.faceOverride || mood) },
    lie: mood === 'sleeping' && !opts.faceOverride,
    ghost, defs: [], n: 0,
    seed: sp.id, seedN: hash(sp.id) % 1000,
  };
  if (K.baby && ctx.face.blush < 0.5) ctx.face.blush = Math.max(ctx.face.blush, 0.4);
  bbReset();
  const builder = BUILDERS[sp.plan] || quadruped;
  let res;
  try {
    res = builder(ctx);
  } catch (err) {
    // never break the UI because of one odd record: draw a simple fallback creature
    console.warn('[render] builder failed', sp.plan, sp.variant, err);
    bbReset();
    ctx.defs = []; ctx.n = 0;
    res = quadruped({ ...ctx, plan: 'quadruped', variant: 'canine', F: new Set() });
  }
  const bbox = { x0: BB.x0, y0: BB.y0, x1: BB.x1, y1: Math.max(BB.y1, 0), yb: BB.y1 };
  if (!Number.isFinite(bbox.x0)) { bbox.x0 = -90; bbox.x1 = 90; bbox.y0 = -170; bbox.y1 = 0; bbox.yb = 0; }
  const pat = ctx.patOn ? patternDef(ctx) : '';
  const defs = baseDefs(ctx).join('') + pat + ctx.defs.join('');
  return {
    svg: res.svg, defs, anchors: res.anchors, bbox, sp, ghost, stage, mood,
    motion: motionOf(sp), ctx,
  };
}

function hueish(hex) {
  // pink/red-ish bodies (flamingo, spoonbill) use body color for legs
  const r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
  return r > 180 && r > g + 40 && b > g - 10;
}

export { f };
