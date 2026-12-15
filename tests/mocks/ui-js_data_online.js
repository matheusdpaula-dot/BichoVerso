// UI test mock of public/js/data/online.js. "lobo" returns two fake online records; anything else = offline error.
export class OnlineUnavailableError extends Error {
  constructor(msg = 'offline') { super(msg); this.name = 'OnlineUnavailableError'; }
}
const PHOTO = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#7a8f5a"/><circle cx="200" cy="170" r="80" fill="#8a5a2b"/><circle cx="170" cy="150" r="10" fill="#111"/><circle cx="230" cy="150" r="10" fill="#111"/></svg>');
const RECS = [
  { id: 'inat-42048', name: 'Lobo-cinzento', sci: 'Canis lupus', cls: 'mammal', plan: 'quadruped', variant: 'canine',
    colors: { body: '#8a8f99', belly: '#d9dbe0', accent: '#4a4f59', eye: '#d9a82b' }, pattern: 'none', features: ['ears-pointy', 'tail-bushy'],
    size: 'large', diet: 'carnivore', habitat: 'forest', region: 'Hemisfério Norte', nocturnal: false, metabolism: 1.1, lifespanDays: 24,
    status: 'LC', fact: 'Vive em alcateias com hierarquia bem definida.', online: true, inatId: 42048, photo: PHOTO, photoCredit: '(c) Fulano, CC BY' },
  { id: 'inat-41936', name: 'Lobo-marinho <b>teste</b>', sci: 'Arctocephalus australis', cls: 'mammal', plan: 'marine_mammal', variant: 'seal',
    colors: { body: '#6b5848', belly: '#a89280', accent: '#3d3128', eye: '#222222' }, pattern: 'none', features: ['whiskers'],
    size: 'large', diet: 'piscivore', habitat: 'ocean', region: 'América do Sul', nocturnal: false, metabolism: 1.0, lifespanDays: 22,
    status: 'LC', fact: 'Descansa em costões rochosos do litoral sul.', online: true, inatId: 41936 },
];
export async function searchOnline(query, { signal } = {}) {
  await new Promise((res, rej) => {
    const t = setTimeout(res, 300);
    signal?.addEventListener('abort', () => { clearTimeout(t); rej(Object.assign(new Error('aborted'), { name: 'AbortError' })); });
  });
  if (/lobo/i.test(query)) return RECS.map((r) => ({ ...r }));
  throw new OnlineUnavailableError();
}
export async function resolveOnline(record) { return { ...record }; }
export async function isOnlineAvailable() { return false; }
