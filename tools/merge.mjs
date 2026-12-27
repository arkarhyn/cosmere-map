// Merges an agent's draft into data/, or applies a second agent's records. Prints ids and counts only.
// node tools/merge.mjs draft <batch>      docs/spoilers/drafts/<batch>.json
// node tools/merge.mjs check <batch>      docs/spoilers/checks/<batch>.json: [{ id, ok, claim, gate, url, set?: {...}, drop?: true }]
import { mkdirSync, readFileSync, rmdirSync, writeFileSync } from 'node:fs';
// one writer at a time
const lock = new URL('../data/.lock', import.meta.url);
for (let i = 0; ; i++) { try { mkdirSync(lock); break; } catch { if (i > 200) { console.log('data is locked by another run'); process.exit(1); } await new Promise(r => setTimeout(r, 100)); } }
process.on('exit', () => { try { rmdirSync(lock); } catch {} });
const u = n => new URL('../' + n, import.meta.url), j = n => JSON.parse(readFileSync(u(n), 'utf8'));
const world = j('data/world.json'), facts = j('data/facts.json'), threads = j('data/threads.json'), keys = j('data/keys.json'), [mode, batch] = process.argv.slice(2);
world.systems ??= []; let added = 0, changed = 0, dropped = 0; const odd = [];
const put = (list, o) => { const i = list.findIndex(x => x.id === o.id); if (i < 0) { list.push(o); added++; } else { list[i] = { ...list[i], ...o }; changed++; } };
const all = id => facts.find(f => f.id === id) || threads.find(t => t.id === id) || facts.flatMap(f => f.revisions || []).find(r => r.id === id) || [...world.systems, ...world.places, ...world.subjects, ...world.sections, ...world.works].find(o => o.id === id);
if (mode === 'draft') {
  const d = j(`docs/spoilers/drafts/${batch}.json`);
  for (const k of ['works', 'systems', 'places', 'sections', 'subjects']) for (const o of d[k] || []) put(world[k], o);
  for (const f of d.facts || []) { const { x, y, second, ...rest } = f; put(facts, rest); }
  for (const t of d.threads || []) { const { second, ...rest } = t; put(threads, rest); }
  Object.assign(keys, d.keys || {});
  if (d.tour) { const tm = j('docs/spoilers/tour-map.json'); for (const [line, fact] of Object.entries(d.tour)) { const m = tm.find(x => x.line === +line); if (!m) odd.push('line' + line); else if (fact === null) m.unidentified = true; else { m.fact = fact; delete m.unidentified; } } writeFileSync(u('docs/spoilers/tour-map.json'), JSON.stringify(tm, null, 1) + '\n'); }
  for (const [id, revs] of Object.entries(d.addRevisions || {})) { const f = facts.find(x => x.id === id); if (!f) { odd.push(id); continue; } f.revisions = [...(f.revisions || []).filter(r => !revs.some(n => n.id === r.id)), ...revs]; changed++; }
  for (const [id, names] of Object.entries(d.addNames || {})) { const o = all(id); if (!o?.names) { odd.push(id); continue; } for (const n of names) if (!o.names.some(x => x.text === n.text && JSON.stringify(x.gate) === JSON.stringify(n.gate))) o.names.push(n); changed++; }
} else if (mode === 'check') {
  for (const c of j(`docs/spoilers/checks/${batch}.json`)) {
    const o = all(c.id); if (!o) { odd.push(c.id); continue; }
    if (c.drop) { for (const l of [facts, threads]) { const i = l.indexOf(o); if (i >= 0) l.splice(i, 1); } for (const f of facts) f.revisions = f.revisions?.filter(r => r !== o); delete keys[c.id]; for (let i = threads.length - 1; i >= 0; i--) if ([threads[i].a, threads[i].b].includes(c.id)) threads.splice(i, 1); dropped++; continue; }
    const { keys: k, ...set } = c.set || {}; Object.assign(o, set); if (k) keys[c.id] = k;
    if (c.keep) { changed++; continue; } // an edit by a later reviewer: the second-agent record stands
    o.second = { ok: c.ok === true, claim: c.claim === true, gate: c.gate === true, url: c.url, ...(c.only ? { only: true } : {}) }; changed++;
  }
} else { console.log('draft or check?'); process.exit(1); }
for (const [n, o] of [['world', world], ['facts', facts], ['threads', threads], ['keys', keys]]) writeFileSync(u(`data/${n}.json`), JSON.stringify(o, null, 1) + '\n');
console.log(`${mode} ${batch}: added ${added}, changed ${changed}, dropped ${dropped}${odd.length ? ', unknown ids ' + odd.join(' ') : ''}; now ${facts.length} facts, ${threads.length} threads`);
