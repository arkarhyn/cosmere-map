// Data checker. Prints ids, field names and counts only, never values.
import { readFileSync } from 'node:fs';
const dir = new URL('../data/', import.meta.url);
const load = n => { try { return JSON.parse(readFileSync(new URL(n, dir), 'utf8')); } catch (e) { console.log(`FAIL ${n}: missing or not valid JSON`); process.exit(1); } };
const strict = !process.argv.includes('--draft'); // --draft: second-agent records not required yet
const world = load('world.json'), facts = load('facts.json'), threads = load('threads.json'), keys = load('keys.json');
const bad = [];
const err = (id, what) => bad.push(`${id}: ${what}`);
const words = s => String(s || '').trim().split(/\s+/).filter(Boolean).length;
const byId = (l, name) => { const m = new Map(); for (const o of l) { if (m.has(o.id)) err(o.id, `duplicate id in ${name}`); m.set(o.id, o); } return m; };
const works = byId(world.works, 'works'), places = byId(world.places, 'places'), sections = byId(world.sections, 'sections'),
  subjects = byId(world.subjects, 'subjects'), F = byId(facts, 'facts');
byId(threads, 'threads');
const pos = (w, ch) => ch === 'end' ? Infinity : works.get(w).chapters.indexOf(ch);
function gateOk(id, g, f = 'gate') {
  if (!g || !Object.keys(g).length) { err(id, `${f} missing`); return false; }
  for (const [w, ch] of Object.entries(g)) {
    if (!works.has(w)) { err(id, `${f} has unknown work`); return false; }
    if (ch !== 'end' && pos(w, ch) < 0) { err(id, `${f} has unknown position for ${w}`); return false; }
  }
  return true;
}
// a covers b: anyone who meets a also meets b
const covers = (a, b) => Object.entries(b).every(([w, ch]) => w in a && pos(w, a[w]) >= pos(w, ch));
const text = (id, o, k, max) => { if (!o[k] || !String(o[k]).trim()) err(id, `${k} missing`); else { if (words(o[k]) > max) err(id, `${k} too long (${words(o[k])} words, max ${max})`); if (/[\u2013\u2014]/.test(o[k])) err(id, `${k} has a long dash`); } };
const sourced = (id, o) => {
  if (!['book', 'author', 'theory'].includes(o.class)) err(id, 'class missing');
  if (!o.sources?.length) err(id, 'no source');
  for (const s of o.sources || []) { if (!/^https?:\/\//.test(s.url || '')) err(id, 'source url bad'); if (!['fetched', 'search'].includes(s.via)) err(id, 'source via bad'); }
  if (strict && !(o.second?.ok && o.second.claim && o.second.gate)) err(id, 'no agreeing second record');
};
for (const w of world.works) { if (!w.title || !w.series || !w.chapters?.length) err(w.id, 'work incomplete'); if (new Set(w.chapters).size !== w.chapters.length) err(w.id, 'chapter repeated'); }
for (const o of [...world.places, ...world.sections, ...world.subjects]) {
  if (!o.names?.length) err(o.id, 'names missing');
  for (const n of o.names || []) { gateOk(o.id, n.gate, 'name gate'); if (!n.text) err(o.id, 'name text missing'); }
}
for (const p of world.places) { gateOk(p.id, p.gate); if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) err(p.id, 'no position'); }
for (const s of world.subjects) if (!sections.has(s.section)) err(s.id, 'unknown section');
const hints = new Map(), rev = new Set(); let revs = 0;
const norm = h => { let s = h.toLowerCase(); for (const w of world.works) s = s.replaceAll(w.title.toLowerCase(), ''); return s.replace(/chapter\s+\S+|interlude\s+\S+/g, '').replace(/[^a-z ]/g, '').replace(/\s+/g, ' ').trim(); };
for (const f of facts) {
  if (!/^f\d{4}$/.test(f.id)) err(f.id, 'id form');
  const g = gateOk(f.id, f.gate);
  if (!places.has(f.place)) err(f.id, 'unknown place'); else if (g && !covers(f.gate, places.get(f.place).gate)) err(f.id, 'place gate is later than fact gate');
  if (!subjects.has(f.subject)) err(f.id, 'unknown subject');
  if (!['shard', 'person', 'magic', 'place', 'open'].includes(f.kind)) err(f.id, 'kind');
  text(f.id, f, 'title', 7); text(f.id, f, 'hint', 25); text(f.id, f, 'nudge', 35); text(f.id, f, 'answer', 80);
  if (!f.at || !works.has(f.at.work) || !(f.at.ch === 'end' || pos(f.at.work, f.at.ch) >= 0)) err(f.id, 'at'); 
  else if (g && !(f.at.work in f.gate && pos(f.at.work, f.gate[f.at.work]) >= pos(f.at.work, f.at.ch))) err(f.id, 'gate is earlier than the place it points to');
  if (g && Object.values(f.gate).some(c => c !== 'end') && !f.sources?.some(s => s.names_chapter)) err(f.id, 'chapter gate without a source naming the chapter');
  if (g && f.at?.ch === 'end' && !f.approx) err(f.id, 'end of work but not marked approx');
  if (f.status && words(f.status) > 8) err(f.id, 'status too long');
  for (const r of f.revisions || []) { revs++; if (rev.has(r.id)) err(r.id, 'duplicate id'); rev.add(r.id); if (gateOk(r.id, r.gate) && g && (!covers(r.gate, f.gate) || covers(f.gate, r.gate))) err(r.id, 'gate not later than its fact'); text(r.id, r, 'status', 8); text(r.id, r, 'text', 60); }
  if (f.revisions?.length && !f.status) err(f.id, 'revised but no first status');
  sourced(f.id, f);
  const h = norm(f.hint || ''); if (hints.has(h)) err(f.id, `same hint as ${hints.get(h)}`); hints.set(h, f.id);
  const k = keys[f.id]; if (!k || k.length < 3 || k.length > 7) err(f.id, 'needs 3 to 7 key groups'); else for (const x of k) if (![1, 2, 3].includes(x.w) || !x.any?.length) err(f.id, 'key group bad');
}
const pairs = new Set();
for (const t of threads) {
  if (!/^t\d{4}$/.test(t.id)) err(t.id, 'id form');
  if (!F.has(t.a) || !F.has(t.b) || t.a === t.b) { err(t.id, 'ends'); continue; }
  const p = [t.a, t.b].sort().join(); if (pairs.has(p)) err(t.id, 'pair repeated'); pairs.add(p);
  if (gateOk(t.id, t.gate) && !(covers(t.gate, F.get(t.a).gate) && covers(t.gate, F.get(t.b).gate))) err(t.id, 'gate does not cover both facts');
  text(t.id, t, 'title', 8); text(t.id, t, 'hint', 25); text(t.id, t, 'answer', 70); sourced(t.id, t);
}
for (const k of Object.keys(keys)) if (!F.has(k)) err(k, 'keys for unknown fact');
const cross = threads.filter(t => { const s = f => works.get(F.get(f)?.at?.work)?.series; return s(t.a) !== s(t.b); }).length;
for (const b of bad) console.log('FAIL ' + b);
console.log(`works ${works.size}, places ${places.size}, facts ${facts.length}, revisions ${revs}, threads ${threads.length} (${cross} join different series)`);
for (const w of world.works) console.log(`  ${w.id} ${w.title}: ${facts.filter(f => f.at?.work === w.id).length} facts`);
console.log(`chapter named: ${facts.filter(f => f.at?.ch !== 'end').length}, needs more than one work: ${facts.filter(f => Object.keys(f.gate || {}).length > 1).length}`);
console.log(bad.length ? `${bad.length} problems` : 'data OK'); process.exit(bad.length ? 1 : 0);
