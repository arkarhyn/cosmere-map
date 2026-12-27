// Finds which fact a typed or dictated idea is about. Sees only what gate.matchable() hands over.
import { COMMON } from './words.js';
const STOP = new Set(('a an the and or but of to in on at is are was were be been being it its this that these those there here he she they them his her their him i me my we our you your ' +
  'with for from by as so if then than not no do does did done have has had will would can could should may might just really very some any all about into out up down over ' +
  'what who when where why how which while because like think thing things something someone maybe guess know knew seems seem also too get got one kind sort guy').split(' '));
export const WEAK = 0.45; // what an everyday word is worth when it doubles as a name
// Is the phrase about these books at all? Asked once, of the best card: how much of what was said does it explain?
// Weights were fitted on the opened practice sets plus 400 off-topic lines (tests/phrases.offtopic.json), each set judged by a fit that had not seen it.
export const TOPIC = { base: -7.12, strong: 0.58, raw: 1.69, part: -1.12, rare: 1.92, covered: 3.8, ideas: 0.53, rareWords: 1.84, plainWords: 0.86, length: 0.83, bar: 0.2 };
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
const stems = new Set([...COMMON].map(stem)), everydayStem = w => COMMON.has(w) || stems.has(w);
const plain = w => COMMON.has(w) || COMMON.has(stem(w)) || STOP.has(w) || w.length < 3;
// Does this stretch of input look like a name at all, not like everyday talk that happens to sound like one?
// A long name heard as two or more words that together sound right is not everyday talk.
const weak = (g, words, m, long) => m >= 0.8 && long && g.n > 1 && !g.words.some(w => STOP.has(w)) ? false : m >= 0.95 ? words.every(plain) || g.words.every(w => STOP.has(w)) : words.every(plain) || g.words.every(plain) || (g.n > 1 && g.words.some(w => STOP.has(w)));
export function match(cards, input, max = 3) {
  const all = clean(input).split(' ').filter(Boolean), grams = [];
  for (let n = 1; n <= 4; n++) for (let i = 0; i + n <= all.length; i++) {
    const g = all.slice(i, i + n);
    if (n === 1 && STOP.has(g[0])) continue;
    grams.push({ n, at: i, s: g.join(''), words: g });
  }
  if (!grams.length) return [];
  const cache = new Map();
  const best = (alias, w) => {
    const words = clean(alias).split(' ').filter(Boolean), a = words.filter((x, i) => i || !/^(the|a|an)$/.test(x) || words.length === 1).join(''), key = w === 3 ? '3' + a : a;
    if (cache.has(key)) return cache.get(key);
    let m = 0, sure = false; const everyday = words.length < 3;
    for (const g of grams) {
      if (g.n > words.length + (w === 3 ? 2 : 0)) continue;
      const v = same(g.s, a, w === 3); if (!v || (w !== 3 && v < 0.95 && g.words.every(plain))) continue; // a real word is not a slip of another one
      const s = v > (a.length < 6 ? 0.8 : 0.7) && !((everyday || v < 0.95) && weak(g, words, v, a.length >= 9));
      m = Math.max(m, s || w !== 3 ? v : v >= 0.95 ? v * WEAK : v * WEAK * 0.6); sure ||= s;
      if (m === 1) break;
    }
    cache.set(key, { m, sure }); return { m, sure };
  };
  // a word that fits many of the visible facts says less about which one is meant
  const spread = new Map();
  for (const c of cards) for (const a of new Set(c.keys.flatMap(k => k.any.map(clean)))) spread.set(a, (spread.get(a) || 0) + 1);
  // Weak evidence: ordinary words shared with the entry itself, rarer words counting for more.
  const said = new Set(all.filter(w => w.length > 2 && !STOP.has(w)).map(stem)), inEntry = new Map(), seenIn = new Map();
  for (const c of cards) { const t = new Set(clean((c.about || []).join(' ')).split(' ').filter(w => w.length > 2 && !STOP.has(w)).map(stem)); inEntry.set(c.id, t); for (const w of t) seenIn.set(w, (seenIn.get(w) || 0) + 1); }
  // Rank: every idea and every shared word counts for more the fewer visible cards it fits.
  const rarity = n => Math.log(1 + cards.length / n), out = [];
  for (const c of cards) {
    let raw = 0, score = 0, strong = false, ideas = 0;
    for (const k of c.keys) {
      let top = 0, val = 0, sure = false;
      for (const a of k.any) { const { m, sure: s } = best(a, k.w); if (m > 0) { sure ||= s; top = Math.max(top, m); val = Math.max(val, m * rarity(spread.get(clean(a)))); } }
      raw += top * k.w; score += val * Math.sqrt(k.w); if (top) ideas++; if (k.w === 3 && sure) strong = true;
    }
    const shared = [...said].filter(w => inEntry.get(c.id).has(w));
    for (const w of shared) score += rarity(seenIn.get(w));
    if (score > 0) out.push({ id: c.id, found: c.found, score, c, raw, strong, ideas, shared });
  }
  if (!out.length) return [];
  out.sort((a, b) => b.score - a.score || (a.id < b.id ? -1 : 1));
  if (topic(out[0]) < TOPIC.bar) return [];
  return out.filter(o => o.score >= out[0].score * 0.4).slice(0, max).map(({ id, found, score }) => ({ id, found, score }));

  function topic({ c, score, raw, strong, ideas, shared }) {
    const heard = new Set(), entry = inEntry.get(c.id);
    for (const k of c.keys) for (const alias of k.any) {
      const words = clean(alias).split(' ').filter(Boolean), a = words.filter((x, i) => i || !/^(the|a|an)$/.test(x) || words.length === 1).join('');
      for (const g of grams) {
        if (g.n > words.length + (k.w === 3 ? 2 : 0)) continue;
        const v = same(g.s, a, k.w === 3);
        if (v && !(k.w !== 3 && v < 0.95 && g.words.every(plain))) for (let q = g.at; q < g.at + g.n; q++) heard.add(q);
      }
    }
    let length = 0, covered = 0, rare = 0, odd = 0;
    all.forEach((w, i) => { if (w.length < 3 || STOP.has(w)) return; length++; if (heard.has(i) || entry.has(stem(w))) { covered++; if (!plain(w)) rare++; } else if (!plain(w)) odd++; });
    // a bare name, or a few words that are all explained but for one everyday word
    if ((strong || raw >= 3) && (covered === length || (length < 5 && covered === length - 1 && !odd))) return 1;
    // a short phrase this card explains fully: four words or more, three with a name or a rare word, or three out of its own title
    const title = new Set(clean((c.about || [])[0] || '').split(' ').map(stem)), titled = all.every(w => w.length < 3 || STOP.has(w) || title.has(stem(w)));
    if (length >= 3 && score >= 8 && (titled || (covered === length && ideas >= 1 && (strong || rare || length >= 4)))) return 1;
    const plainWords = shared.filter(everydayStem).length, T = TOPIC;
    return T.base + (strong ? T.strong : 0) + T.raw * Math.min(raw, 9) / 3 + T.part * covered / Math.max(length, 3) + T.rare * Math.min(rare, 4) / 2 + T.covered * Math.min(covered, 6) / 3 +
      T.ideas * ideas / 3 + T.rareWords * (shared.length - plainWords) / 2 + T.plainWords * plainWords / 2 + T.length * Math.min(length, 12) / 6;
  }
}
