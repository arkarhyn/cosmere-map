// Data checker. Prints ids, field names and counts only, never values.
import { readFileSync } from 'node:fs';
const dir = new URL('../data/', import.meta.url);
const load = n => { try { return JSON.parse(readFileSync(new URL(n, dir), 'utf8')); } catch (e) { console.log(`FAIL ${n}: missing or not valid JSON`); process.exit(1); } };
// --draft: second-agent records and the final counts are not required yet
const strict = !process.argv.includes('--draft');
const world = load('world.json'), facts = load('facts.json'), threads = load('threads.json'), keys = load('keys.json');
const bad = [];
const err = (id, what) => bad.push(`${id}: ${what}`);
const words = s => String(s || '').trim().split(/\s+/).filter(Boolean).length;
const byId = (l, name) => { const m = new Map(); for (const o of l) { if (m.has(o.id)) err(o.id, `duplicate id in ${name}`); m.set(o.id, o); } return m; };
const works = byId(world.works, 'works'), places = byId(world.places, 'places'), sections = byId(world.sections, 'sections'),
  subjects = byId(world.subjects, 'subjects'), F = byId(facts, 'facts');
byId(threads, 'threads');
const order = world.works.map(w => w.id);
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
  if (strict && o.second && !/^https?:\/\//.test(o.second.url || '')) err(id, 'second record without its own source'); else if (strict && o.second && !o.second.only && o.sources.some(s => s.url === o.second.url)) err(id, 'second record reuses the same source');
};
for (const w of world.works) { if (!w.title || !w.series || !w.chapters?.length) err(w.id, 'work incomplete'); if (new Set(w.chapters).size !== w.chapters.length) err(w.id, 'chapter repeated'); }
const systems = byId(world.systems || [], 'systems');
for (const p of world.places) if (p.system && !systems.has(p.system)) err(p.id, 'unknown system');
for (const o of [...world.places, ...world.sections, ...world.subjects, ...(world.systems || [])]) {
  if (!o.names?.length) err(o.id, 'names missing');
  for (const n of o.names || []) { gateOk(o.id, n.gate, 'name gate'); if (!n.text) err(o.id, 'name text missing'); }
}
for (const p of world.places) { [p.gate].flat().forEach(g => gateOk(p.id, g)); if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) err(p.id, 'no position'); if (!facts.some(f => f.place === p.id)) err(p.id, 'no fact here, so the map never shows it'); }
for (const s of world.subjects) if (!sections.has(s.section)) err(s.id, 'unknown section');
// the Guided Tour list is a source that names chapters
const toured = new Set(); try { for (const m of JSON.parse(readFileSync(new URL('../docs/spoilers/tour-map.json', import.meta.url), 'utf8'))) if (m.fact && !m.not_canon) toured.add(m.fact); } catch {}
const hints = new Map(), rev = new Set(); let revs = 0;
const norm = h => { let s = h.toLowerCase(); for (const w of world.works) s = s.replaceAll(w.title.toLowerCase(), ''); return s.replace(/chapter\s+\S+|interlude\s+\S+/g, '').replace(/[^a-z ]/g, '').replace(/\s+/g, ' ').trim(); };
for (const f of facts) {
  if (!/^f\d{4}$/.test(f.id)) err(f.id, 'id form');
  const g = gateOk(f.id, f.gate);
  if (!places.has(f.place)) err(f.id, 'unknown place'); else if (g && ![places.get(f.place).gate].flat().some(g => covers(f.gate, g))) err(f.id, 'place gate is later than fact gate');
  if (!subjects.has(f.subject)) err(f.id, 'unknown subject');
  else if (g && strict) for (const [o, what] of [[subjects.get(f.subject), 'subject'], [sections.get(subjects.get(f.subject).section), 'section']]) if (o && !o.names.some(n => covers(f.gate, n.gate))) err(f.id, `its ${what} has no name yet at its gate`);
  if (!['shard', 'person', 'magic', 'place', 'open'].includes(f.kind)) err(f.id, 'kind');
  text(f.id, f, 'title', 7); text(f.id, f, 'hint', 25); text(f.id, f, 'nudge', 35); text(f.id, f, 'answer', 80);
  if (!f.at || !works.has(f.at.work) || !(f.at.ch === 'end' || pos(f.at.work, f.at.ch) >= 0)) err(f.id, 'at'); 
  else if (g && !(f.at.work in f.gate && pos(f.at.work, f.gate[f.at.work]) >= pos(f.at.work, f.at.ch))) err(f.id, 'gate is earlier than the place it points to');
  if (g && Object.values(f.gate).some(c => c !== 'end') && !f.sources?.some(s => s.names_chapter) && !toured.has(f.id)) err(f.id, 'chapter gate without a source naming the chapter');
  if (g && f.at?.ch === 'end' && !f.approx) err(f.id, 'end of work but not marked approx');
  if (f.status && words(f.status) > 8) err(f.id, 'status too long');
  for (const r of f.revisions || []) { revs++; if (rev.has(r.id)) err(r.id, 'duplicate id'); rev.add(r.id); if (gateOk(r.id, r.gate) && g && (!covers(r.gate, f.gate) || covers(f.gate, r.gate))) err(r.id, 'gate not later than its fact'); text(r.id, r, 'status', 8); text(r.id, r, 'text', 60); sourced(r.id, { class: f.class, ...r }); if (Object.values(r.gate || {}).some(c => c !== 'end') && !r.sources?.some(s => s.names_chapter)) err(r.id, 'chapter gate without a source naming the chapter'); }
  if (f.revisions?.length && !f.status) err(f.id, 'revised but no first status');
  // the app shows the last stage met as the present one, so stages must stand in reading order
  const rank = g => Object.entries(g || {}).filter(([w]) => works.has(w)).map(([w, ch]) => [order.indexOf(w), pos(w, ch)]).sort((a, b) => b[0] - a[0] || b[1] - a[1])[0] || [0, 0];
  (f.revisions || []).forEach((r, i, l) => { if (!i) return; const [a, b] = [rank(l[i - 1].gate), rank(r.gate)]; if (b[0] < a[0] || (b[0] === a[0] && b[1] < a[1])) err(r.id, 'stage out of reading order'); });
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
const cross = threads.filter(t => t.class === 'book').filter(t => { const s = f => works.get(F.get(f)?.at?.work)?.series; return s(t.a) !== s(t.b); }).length;
const n = w => facts.filter(f => f.at?.work === w.id && f.class === 'book').length, book = facts.filter(f => f.class === 'book'), named = book.filter(f => f.at?.ch !== 'end').length;
const stormlight = new Set(world.works.filter(w => w.series === 'The Stormlight Archive').map(w => w.id));
const later = book.filter(f => f.at?.work === 'w01' && Object.keys(f.gate).length > 1 && Object.keys(f.gate).every(w => stormlight.has(w))).length;
// Guided Tour: every line of the list that names a place in a book must be mapped
let tour = { mapped: 0, unidentified: 0, other: 0, total: 0 };
try {
  const list = readFileSync(new URL('../docs/goals/cosmere-map.tour.md', import.meta.url), 'utf8').split(/\r?\n/), map = JSON.parse(readFileSync(new URL('../docs/spoilers/tour-map.json', import.meta.url), 'utf8'));
  list.forEach((l, i) => { if (!/\b(chapter|interlude|epilogue|prologue|prelude)\b/i.test(l) || l.length > 140) return; tour.total++; const m = map.find(x => x.line === i + 1); if (!m) return err('tour line ' + (i + 1), 'not mapped');
    if (m.not_canon) { if (!m.note) err('tour line ' + (i + 1), 'marked not canon without a reason'); tour.other++; return; } if (m.unidentified) { tour.unidentified++; return; }
    const f = F.get(m.fact); if (!f) return err('tour line ' + (i + 1), 'maps to no fact'); if (strict && f.class !== 'book') err('tour line ' + (i + 1), `${f.id} is ${f.class}, switched off by default: the line needs a book fact or not_canon with a reason`); if (f.at.work !== m.work || pos(m.work, f.at.ch) < pos(m.work, m.from) || pos(m.work, f.at.ch) > pos(m.work, m.to ?? m.from)) return err('tour line ' + (i + 1), `${f.id} points to another chapter`); tour.mapped++; });
  if (tour.unidentified > 10) err('tour', 'too many unidentified');
} catch (e) { if (strict) err('tour-map', 'missing or not valid'); }
if (strict) {
  const log = readFileSync(new URL('../docs/goals/cosmere-map.md', import.meta.url), 'utf8').split('## Decision log')[1] || '';
  const listed = JSON.parse(readFileSync(new URL('../docs/works-checked.json', import.meta.url), 'utf8'));
  for (const w of listed.works) { if (!world.works.some(x => x.title === w.title)) err(w.title, 'published work missing from data'); if (new Set((w.sources || []).map(s => new URL(s.url).host.replace(/^www\./, ''))).size < 2) err(w.title, 'needs two sources'); }
  for (const w of world.works) { if (!listed.works.some(x => x.title === w.title)) err(w.id, 'work not in the checked list'); const min = ['novel', 'graphic'].includes(w.kind) ? 8 : 2; if (n(w) < min && !log.includes(`Fewer facts: ${w.title}`)) err(w.id, `only ${n(w)} facts, needs ${min}`); }
  if (book.length < 250) err('total', 'under 250 facts'); if (threads.filter(t => t.class === 'book').length < 80) err('total', 'under 80 threads'); if (named < 80) err('total', 'under 80 facts with a named chapter'); if (later < 12) err('w01', 'under 12 details gated on later works');
}
if (strict && cross < 60) err('total', 'under 60 threads across series');
for (const b of bad) console.log('FAIL ' + b);
console.log(`works ${works.size}, places ${places.size}, facts ${facts.length}, revisions ${revs}, threads ${threads.length} (${cross} join different series)`);
for (const w of world.works) console.log(`  ${w.id} ${w.title}: ${facts.filter(f => f.at?.work === w.id).length} facts`);
console.log(`book facts ${book.length}, author-said ${facts.filter(f => f.class === 'author').length}, fan theory ${facts.filter(f => f.class === 'theory').length}; Way of Kings details gated on later Stormlight books: ${later}; tour ${tour.mapped} mapped, ${tour.unidentified} unidentified, ${tour.other} not canon, of ${tour.total}`);
console.log(`chapter named: ${named}, needs more than one work: ${facts.filter(f => Object.keys(f.gate || {}).length > 1).length}`);
console.log(bad.length ? `${bad.length} problems` : 'data OK'); process.exit(bad.length ? 1 : 0);
