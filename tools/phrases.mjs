// Scores the typing matcher on phrases written by someone who never saw the keys. Prints ids and counts only.
// node tools/phrases.mjs practice | heldout
import { readFileSync } from 'node:fs';
import { createGate, emptyState } from '../gate.js';
import { match } from '../matcher.js';
const j = n => JSON.parse(readFileSync(new URL('../' + n, import.meta.url), 'utf8')), set = process.argv[2] || 'practice';
const data = { ...j('data/world.json'), facts: j('data/facts.json'), threads: j('data/threads.json'), keys: j('data/keys.json') };
const cards = createGate(data).matchable({ ...emptyState(), progress: Object.fromEntries(data.works.map(w => [w.id, { s: 'finished' }])) });
const p = j(`tests/phrases.${set}.json`), miss = [], none = []; let top1 = 0;
for (const { id, text } of p.on) { const m = match(cards, text).map(x => x.id); if (m[0] === id) top1++; if (!m.includes(id)) (m.length ? miss : none).push(id); }
const off = p.off.map((t, i) => match(cards, t).length ? i : -1).filter(i => i >= 0);
console.log(`${set}: in top 3 ${p.on.length - miss.length - none.length}/${p.on.length}, first ${top1}, wrong offers ${miss.join(' ') || '-'}, nothing offered ${none.join(' ') || '-'}; off-topic matched ${off.length}/${p.off.length} (${off.join(' ')})`);
