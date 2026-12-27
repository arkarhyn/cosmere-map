// Scores the typing matcher on phrases written by someone who never saw the keys. Prints ids and counts only.
// node tools/phrases.mjs practice | extra | heldout
// --freeze records what the matcher looks like before the held-out phrases are opened; --frozen checks nothing has changed since.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { createGate, emptyState } from '../gate.js';
import { match } from '../matcher.js';
const j = n => JSON.parse(readFileSync(new URL('../' + n, import.meta.url), 'utf8')), set = process.argv[2] || 'practice';
const data = { ...j('data/world.json'), facts: j('data/facts.json'), threads: j('data/threads.json'), keys: j('data/keys.json') };
const cards = createGate(data).matchable({ ...emptyState(), progress: Object.fromEntries(data.works.map(w => [w.id, { s: 'finished' }])) });
const at = new URL('../docs/reviews/matcher.freeze.json', import.meta.url), sha = s => createHash('sha256').update(s).digest('hex').slice(0, 16);
const now = () => { const ids = j('tests/phrases.heldout.json').on.map(x => x.id); return { code: sha(['matcher.js', 'words.js'].map(n => readFileSync(new URL('../' + n, import.meta.url), 'utf8').replace(/\r/g, '')).join()), keys: Object.fromEntries(ids.filter(i => data.keys[i]).map(i => [i, sha(JSON.stringify(data.keys[i]))])), phrases: sha(readFileSync(new URL('../tests/phrases.heldout.json', import.meta.url), 'utf8').replace(/\r/g, '')) }; };
if (set === '--freeze') { writeFileSync(at, JSON.stringify({ frozen: new Date().toISOString().slice(0, 16), ...now() }, null, 1) + '\n'); console.log('frozen'); process.exit(0); }
if (set === '--frozen') { const a = JSON.parse(readFileSync(at, 'utf8')), b = now(), moved = Object.keys(b.keys).filter(i => a.keys[i] !== b.keys[i]).length, ok = a.code === b.code && a.phrases === b.phrases && !moved; console.log(ok ? `matcher, phrases and keys unchanged since the freeze (${a.frozen})` : `changed since the freeze: ${a.code !== b.code ? 'matcher ' : ''}${a.phrases !== b.phrases ? 'phrases ' : ''}${moved ? moved + ' keys' : ''}`); process.exit(ok ? 0 : 1); }
const p = j(`tests/phrases.${set}.json`), miss = [], none = []; let top1 = 0;
for (const { id, text } of p.on) { const m = match(cards, text).map(x => x.id); if (m[0] === id) top1++; if (!m.includes(id)) (m.length ? miss : none).push(id); }
// an off-topic line is a string or { id, text }; anything else would quietly match nothing and look like a pass
const words = t => { const x = typeof t === 'string' ? t : t?.text; if (typeof x !== 'string' || !x.trim()) throw new Error('a phrase without text in ' + set); return x; };
p.on.forEach(words);
const off = p.off.map((t, i) => match(cards, words(t)).length ? i : -1).filter(i => i >= 0);
console.log(`${set}: in top 3 ${p.on.length - miss.length - none.length}/${p.on.length}, first ${top1}, wrong offers ${miss.join(' ') || '-'}, nothing offered ${none.join(' ') || '-'}; off-topic matched ${off.length}/${p.off.length} (${off.join(' ')})`);
