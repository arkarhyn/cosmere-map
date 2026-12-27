// Finds which fact a typed or dictated idea is about. Sees only what gate.matchable() hands over.
const STOP = new Set(('a an the and or but of to in on at is are was were be been being it its this that these those there here he she they them his her their him i me my we our you your ' +
  'with for from by as so if then than not no do does did done have has had will would can could should may might just really very some any all about into out up down over ' +
  'what who when where why how which while because like think thing things something someone maybe guess know knew seems seem also too get got one kind sort guy').split(' '));
export const NEED = { keys: 1.5, shared: 2, many: 3 };
const clean = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’]s\b/g, '').replace(/['’-]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const stem = w => w.length > 4 ? w.replace(/(ings?|edly|ed|ies|es|s|ly)$/, '') || w : w.length === 4 ? w.replace(/([^s])s$/, '$1') : w;
export function sound(w) {
  let s = w.replace(/^kn/, 'n').replace(/^wr/, 'r').replace(/ph/g, 'f').replace(/[sc]h/g, '0').replace(/th/g, 't').replace(/gh/g, 'g').replace(/ck/g, 'k')
    .replace(/c(?=[eiy])/g, 's').replace(/[cq]/g, 'k').replace(/x/g, 'ks').replace(/z/g, 's').replace(/g(?=[eiy])/g, 'j').replace(/d(?=$)/g, 't').replace(/v/g, 'f');
  s = s[0] + s.slice(1).replace(/[aeiouywh]/g, '');
  return s.replace(/^[aeiouy]/, 'a').replace(/(.)\1+/g, '$1');
}
export function distance(a, b) {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] !== b[j - 1]));
    prev = row;
  }
  return prev[b.length];
}
// How well does one stretch of input (n words, joined) say this alias (joined)? 0..1
function same(input, alias, name) {
  if (input === alias) return 1;
  if (stem(input) === stem(alias) && stem(alias).length > 2) return 0.95;
  const L = Math.max(input.length, alias.length);
  if (alias.length < 4 || input.length < 3) return 0;
  const d = distance(input, alias);
  if (alias.length >= 5 && d === 1) return 0.85;
  if (!name) return 0; // ordinary words get one slip; names get the full sound-alike treatment
  if (alias.length >= 8 && d <= 2) return 0.85;
  const sa = sound(input), sb = sound(alias);
  if (sa === sb && d / L <= 0.5) return sb.length >= 3 ? 0.8 : 0.72;
  if (sb.length >= 4 && distance(sa, sb) <= 1 && d / L <= 0.45) return alias.length >= 8 ? 0.72 : 0.7;
  return 0;
}
export function match(cards, input, max = 3) {
  const all = clean(input).split(' ').filter(Boolean), grams = [];
  for (let n = 1; n <= 4; n++) for (let i = 0; i + n <= all.length; i++) {
    const g = all.slice(i, i + n);
    if (n === 1 && STOP.has(g[0])) continue;
    grams.push({ n, s: g.join('') });
  }
  if (!grams.length) return [];
  const cache = new Map();
  const best = (alias, w) => {
    const words = clean(alias).split(' ').filter(Boolean), a = words.join(''), key = w === 3 ? '3' + a : a;
    if (cache.has(key)) return cache.get(key);
    let m = 0;
    for (const g of grams) {
      if (g.n > words.length + (w === 3 ? 2 : 0)) continue;
      m = Math.max(m, same(g.s, a, w === 3));
      if (m === 1) break;
    }
    cache.set(key, m); return m;
  };
  // a word that fits many of the visible facts says less about which one is meant
  const spread = new Map();
  for (const c of cards) for (const a of new Set(c.keys.flatMap(k => k.any.map(clean)))) spread.set(a, (spread.get(a) || 0) + 1);
  // Weak evidence: ordinary words shared with the entry itself, rarer words counting for more.
  const said = new Set(all.filter(w => w.length > 2 && !STOP.has(w)).map(stem)), inEntry = new Map(), seenIn = new Map();
  for (const c of cards) { const t = new Set(clean((c.about || []).join(' ')).split(' ').filter(w => w.length > 2 && !STOP.has(w)).map(stem)); inEntry.set(c.id, t); for (const w of t) seenIn.set(w, (seenIn.get(w) || 0) + 1); }
  const out = [];
  for (const c of cards) {
    let raw = 0, score = 0, strong = false;
    for (const k of c.keys) {
      let top = 0, val = 0;
      for (const a of k.any) { const m = best(a, k.w); if (m > 0) { top = Math.max(top, m); val = Math.max(val, m * k.w / Math.sqrt(spread.get(clean(a)))); } }
      raw += top * k.w; score += val; if (k.w === 3 && top > 0.7) strong = true; // the loosest sound-alike needs a second idea beside it
    }
    let shared = 0, extra = 0;
    for (const w of said) if (inEntry.get(c.id).has(w)) { shared++; extra += 1 / Math.sqrt(seenIn.get(w)); }
    if (strong || raw >= 3 || (raw >= NEED.keys && shared >= NEED.shared) || (raw > 0 && shared >= NEED.many)) out.push({ id: c.id, found: c.found, score: score + extra * 0.8 });
  }
  out.sort((a, b) => b.score - a.score || (a.id < b.id ? -1 : 1));
  return out.filter(o => o.score >= out[0].score * 0.45).slice(0, max);
}
