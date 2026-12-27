// Every fact, later stage and thread is shown at the exact smallest progress that unlocks it, and every text on the screen
// is searched for terms that this reader cannot know yet. Prints ids only.
import { readFileSync } from 'node:fs';
const j = n => JSON.parse(readFileSync(new URL('../' + n, import.meta.url), 'utf8'));
const data = { works: j('data/world.json').works, facts: j('data/facts.json'), threads: j('data/threads.json') }, terms = j('docs/spoilers/terms.json');
const excused = new Set(j('docs/spoilers/excused.json').map(x => x.id)), ch = new Map(data.works.map(w => [w.id, w.chapters]));
const met = (p, g) => Object.entries(g).every(([w, c]) => { const q = p[w]; if (!q) return false; if (q.s === 'finished') return true; return c !== 'end' && ch.get(w).indexOf(q.ch) >= ch.get(w).indexOf(c); });
const least = g => Object.fromEntries(Object.entries(g).map(([w, c]) => [w, c === 'end' ? { s: 'finished' } : { s: 'reading', ch: c }]));
const join = (...gs) => { const o = {}; for (const g of gs) for (const [w, c] of Object.entries(g)) if (!(w in o) || c === 'end' || (o[w] !== 'end' && ch.get(w).indexOf(c) > ch.get(w).indexOf(o[w]))) o[w] = c; return o; };
const res = terms.map(t => ({ t, re: new RegExp(`(?<![\\p{L}])${t.term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}])`, t.case ? 'u' : 'iu') }));
export function minleak() {
  const hits = new Map(); let n = 0, checks = 0;
  const look = (id, g, texts) => { n++; const p = least(g), s = texts.filter(Boolean).join('\n'); for (const { t, re } of res) { if (excused.has(t.id) || t.gates.some(x => met(p, x))) continue; checks++; if (re.test(s)) hits.set(id, [...(hits.get(id) || []), t.id]); } };
  const F = new Map(data.facts.map(f => [f.id, f]));
  for (const f of data.facts) { look(f.id, f.gate, [f.title, f.hint, f.nudge, f.answer]); for (const r of f.revisions || []) look(r.id, join(f.gate, r.gate), [r.title, r.text, r.answer]); }
  for (const t of data.threads) look(t.id, join(t.gate, F.get(t.a).gate, F.get(t.b).gate), [t.title, t.hint, t.answer]);
  return { items: n, checks, hits };
}
if (process.argv[1]?.endsWith('minleak.mjs')) { const r = minleak(); for (const [i, t] of r.hits) console.log(i, t.join(' ')); console.log(`${r.items} texts at their smallest unlocking progress, ${r.checks} locked-term checks, ${r.hits.size} texts with a hit`); process.exitCode = r.hits.size ? 1 : 0; }
