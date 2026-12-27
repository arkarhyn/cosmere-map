// Spoiler gate, criteria 2, 4 and 5. Expected answers are worked out here, separately from gate.js.
// Prints ids and counts only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createGate, emptyState } from '../gate.js';
import { match } from '../matcher.js';
import { chronicle } from '../chronicle.js';
const j = n => JSON.parse(readFileSync(new URL('../data/' + n, import.meta.url), 'utf8'));
const data = { ...j('world.json'), facts: j('facts.json'), threads: j('threads.json'), keys: j('keys.json') };
let seed = 20261227; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;

// Independent model: turn every progress into a set of "work:position" marks the reader has passed.
const marks = progress => { const s = new Set(); for (const w of data.works) { const p = progress[w.id]; if (!p) continue; for (const c of w.chapters) { s.add(w.id + ':' + c); if (p.s === 'reading' && c === p.ch) break; } if (p.s === 'finished') s.add(w.id + ':end'); } return s; };
const may = (m, g) => Object.keys(g).length > 0 && Object.keys(g).every(w => m.has(w + ':' + g[w]));
// Fixed labels are checked against closed lists; every other string must be on the list of what this reader may know.
const FIELDS = new Set('extras works places glows found threads loose id title series chapters s ch kind x y hue name hint at work approx also place system answer cls states status text since how words t subject section order a b ends keys w any about entries facts now before until links to later early'.split(' '));
const LABELS = { kind: ['world', 'realm', 'region', 'shard', 'person', 'magic', 'place', 'open'], cls: ['book', 'author', 'theory'], how: ['knew', 'nudge', 'shown', 'words'], s: ['none', 'reading', 'finished'] };
const strings = o => { const out = new Set(); (function walk(v, k) { if (typeof v === 'string') { if (LABELS[k]) assert.ok(LABELS[k].includes(v), 'unknown label in ' + k); else out.add(v); } else if (Array.isArray(v)) v.forEach(x => walk(x)); else if (v && typeof v === 'object') for (const [a, b] of Object.entries(v)) { assert.ok(FIELDS.has(a), 'unexpected field name'); if (a === 'early') assert.strictEqual(b, data.works.find(w => w.id === v.id)?.early === true, 'early must be the fixed flag of the book, whatever the reader has read'); walk(b, a); } })(o); return out; };
const by = l => new Map(l.map(o => [o.id, o])), F = by(data.facts), P = by(data.places), S = by(data.subjects), C = by(data.sections), Y = by(data.systems || []);
// who owns a piece of text, for naming the culprit by id
const owner = new Map(); const own = (id, xs) => xs.forEach(x => x && !owner.has(x) && owner.set(x, id));
for (const f of data.facts) { own(f.id, [f.id, f.title, f.hint, f.nudge, f.answer, f.status, ...(data.keys[f.id] || []).flatMap(k => k.any)]); for (const r of f.revisions || []) own(r.id, [r.id, r.status, r.text]); }
for (const x of data.threads) own(x.id, [x.id, x.title, x.hint, x.answer]);
for (const o of [...data.places, ...data.subjects, ...data.sections, ...(data.systems || [])]) own(o.id, [o.id, ...o.names.map(n => n.text)]);

function states() {
  const list = []; const add = p => list.push(p);
  add({});
  for (const w of data.works) { add({ [w.id]: { s: 'finished' } }); for (const c of w.chapters) { add({ [w.id]: { s: 'reading', ch: c } }); const all = Object.fromEntries(data.works.map(x => [x.id, { s: 'finished' }])); add({ ...all, [w.id]: { s: 'reading', ch: c } }); } }
  const boundary = list.length;
  for (let i = 0; i < 1200; i++) { const p = {}; for (const w of data.works) { const r = rnd(); if (r < 0.3) continue; p[w.id] = r < 0.6 ? { s: 'finished' } : { s: 'reading', ch: w.chapters[Math.floor(rnd() * w.chapters.length)] }; } add(p); }
  return { list, boundary };
}
const { list: STATES, boundary } = states();
const everything = { found: Object.fromEntries(data.facts.map(f => [f.id, { how: 'knew', t: 1 }])), threads: Object.fromEntries(data.threads.map(t => [t.id, { t: 1 }])) };

// Returns ids that were wrongly given out or wrongly withheld.
const BOOKS = data.works.flatMap(w => [w.id, w.title, w.series, ...w.chapters, 'end']);
function audit(make, list = STATES) {
  const gate = make(data), wrong = new Set();
  list.forEach((progress, n) => { for (const mode of ['none', 'half', 'all']) {
    const m = marks(progress), extras = (n + mode.length) % 2 === 0, pick = o => mode === 'all' ? o : mode === 'none' ? {} : Object.fromEntries(Object.entries(o).filter(() => rnd() < 0.5));
    const st = { ...emptyState(), extras, progress, found: pick(everything.found), threads: pick(everything.threads) };
    const v = gate.view(st), cards = gate.matchable(st), lists = data.works.map(w => gate.reread(st, w.id)), nudges = new Map(data.facts.map(f => [f.id, gate.nudge(st, f.id)]));
    const ok = o => (o.class === 'book' || extras) && may(m, o.gate), got = id => Object.hasOwn(st.found, id);
    const page = new Set(BOOKS), typing = new Set(), spots = new Set(), add = (s, ...xs) => xs.forEach(x => x && s.add(x)), named = o => { add(page, o.id); o.names.filter(q => may(m, q.gate)).forEach(q => page.add(q.text)); };
    const glows = new Set(), found = new Set(), threads = new Set(), loose = new Set();
    for (const f of data.facts) { if (!ok(f)) { if (nudges.get(f.id) !== null || gate.light({ ...st, found: {} }, f.id, 'knew') !== null || gate.unlight(st, f.id) !== null) wrong.add(f.id); continue; }
      spots.add(f.x + ',' + f.y); add(page, f.id, f.hint); add(typing, f.id, f.title, f.hint, f.nudge, f.answer, ...(data.keys[f.id] || []).flatMap(k => k.any)); if (nudges.get(f.id) !== f.nudge) wrong.add(f.id);
      if (!got(f.id)) { glows.add(f.id); continue; }
      found.add(f.id); add(page, f.title, f.answer, f.status); (f.revisions || []).filter(r => may(m, r.gate)).forEach(r => add(page, r.status, r.text));
      const p = P.get(f.place), s = S.get(f.subject); named(p); named(s); named(C.get(s.section)); spots.add(p.x + ',' + p.y); if (p.system) { const y = Y.get(p.system); if (y.names.some(q => may(m, q.gate))) named(y); } }
    for (const x of data.threads) { if (!(ok(x) && found.has(x.a) && found.has(x.b))) { if (gate.join(st, x.a, x.b) !== null) wrong.add(x.id); continue; } add(page, x.id); if (Object.hasOwn(st.threads, x.id)) { threads.add(x.id); add(page, x.title, x.answer); } else { loose.add(x.id); add(page, x.hint); } }
    for (const s of strings([v, chronicle(v), lists])) if (!page.has(s)) wrong.add(owner.get(s) || 'unowned-text');
    for (const s of strings(cards)) if (!typing.has(s)) wrong.add(owner.get(s) || 'unowned-text');
    const same = (a, b) => { const x = new Set(a.map(o => o.id)); for (const i of b) if (!x.has(i)) wrong.add(i); for (const i of x) if (!b.has(i)) wrong.add(i); };
    same(v.glows, glows); same(v.found, found); same(v.threads, threads); same(v.loose, loose); same(cards, new Set([...glows, ...found])); same(lists.flat(), new Set([...glows, ...found]));
    for (const o of [...v.glows, ...v.found, ...v.places, ...lists.flat()]) if (!spots.has(o.x + ',' + o.y)) wrong.add(o.id);
  } });
  return [...wrong].sort();
}

test(`c2: nothing locked comes out, over ${STATES.length} progress states (${boundary} single-work and chapter boundaries) x 3`, () => {
  const wrong = audit(createGate); assert.equal(wrong.length, 0, `${wrong.length} ids wrong: ${wrong.join(' ')}`);
});

const src = readFileSync(new URL('../gate.js', import.meta.url), 'utf8');
const BREAKS = {
  'chapter gate one too early': ['reached(state, id) < at', 'reached(state, id) < at - 1'],
  'any work is enough': ["if (at < 0 || reached(state, id) < at) return false;\n    }\n    return true;", "if (at >= 0 && reached(state, id) >= at) return true;\n    }\n    return false;"],
  'revisions not gated': ['if (met(state, r.gate)) states.push', 'states.push'],
  'side door in reread': ['f.at.work === workId && allowed(state, f)', 'f.at.work === workId'],
  'author-said shown while switched off': ["(o.class === 'book' || state.extras === true) && ", ''],
  'threads not gated': ['allowed(state, t) && [t.a, t.b].every(id => openFact(state, id) && isFound(state, id))', '[t.a, t.b].every(id => isFound(state, id))'],
  'names not gated': ['.filter(n => met(state, n.gate))', ''],
};
for (const [name, [from, to]] of Object.entries(BREAKS)) test(`c2: broken gate is caught (${name})`, async () => {
  assert.ok(src.includes(from), 'mutation target missing'); const m = await import('data:text/javascript;base64,' + Buffer.from(src.replace(from, to)).toString('base64'));
  const wrong = audit(m.createGate, STATES.filter((_, i) => i < boundary && i % 3 === 0)); assert.ok(wrong.length > 0, 'broken gate went unnoticed'); console.log(`  caught: ${wrong.length} ids`);
});

const withoutLocked = progress => { const m = marks(progress), facts = data.facts.filter(f => may(m, f.gate)), ids = new Set(facts.map(f => f.id));
  return { ...data, facts: facts.map(f => ({ ...f, revisions: (f.revisions || []).filter(r => may(m, r.gate)) })).map(f => f.revisions.length ? f : { ...f, status: undefined }), threads: data.threads.filter(t => ids.has(t.a) && ids.has(t.b) && may(m, t.gate)), keys: Object.fromEntries(Object.entries(data.keys).filter(([k]) => ids.has(k))),
    places: data.places.filter(p => facts.some(f => f.place === p.id)).map(p => ({ ...p, names: p.names.filter(n => may(m, n.gate)) })) }; };
test('c4: typing about locked facts gives the same answer as if they did not exist', () => {
  let locked = 0, junk = 0;
  for (const progress of [{ w01: { s: 'finished' } }, { w03: { s: 'finished' } }, { w01: { s: 'reading', ch: '20' } }, { w01: { s: 'finished' }, w02: { s: 'finished' } }]) {
    const m = marks(progress), st = { ...emptyState(), progress }, a = createGate(data).matchable(st), b = createGate(withoutLocked(progress)).matchable(st);
    for (const f of data.facts.filter(f => !may(m, f.gate))) for (const probe of [f.title, f.answer, data.keys[f.id].map(k => k.any[0]).join(' ')]) { assert.ok(JSON.stringify(match(a, probe)) === JSON.stringify(match(b, probe)), `${f.id} changes the answer`); locked++; }
    for (const p of ['blue tractor', 'what time is dinner', 'asdf qwer', 'football on sunday', 'my laptop battery', 'garden tomatoes', 'zzzz', '12345', 'train to the airport', 'chicken soup recipe']) { assert.deepEqual(match(a, p), match(b, p)); junk++; }
  }
  assert.ok(locked >= 40); console.log(`  ${locked} locked probes, ${junk} nonsense probes`);
});
test('c5: view, chronicle and matcher input are identical when locked items are deleted', () => {
  let n = 0;
  for (const progress of STATES.filter((_, i) => i % 9 === 0)) {
    const m = marks(progress), st = { ...emptyState(), progress, ...everything }, half = { ...st, found: Object.fromEntries(Object.entries(st.found).filter((_, i) => i % 2)), threads: {} };
    const full = createGate(data), cut = createGate(withoutLocked(progress));
    for (const s of [st, half]) { assert.ok(JSON.stringify([full.view(s), chronicle(full.view(s)), full.matchable(s), data.works.map(w => full.reread(s, w.id))]) === JSON.stringify([cut.view(s), chronicle(cut.view(s)), cut.matchable(s), data.works.map(w => cut.reread(s, w.id))]), `progress state ${n} differs`); n++; }
  }
  console.log(`  ${n} comparisons`);
});
test('c8: an entry changes status between books and keeps its history', () => {
  let changed = 0;
  for (const f of data.facts.filter(f => f.revisions?.length)) {
    const g = createGate(data), found = { [f.id]: { how: 'knew', t: 1 } }, get = progress => { const v = g.view({ ...emptyState(), progress, found }); return chronicle(v)[0]?.entries[0].facts[0]; };
    const early = get(Object.fromEntries(Object.entries(f.gate).map(([w, ch]) => [w, ch === 'end' ? { s: 'finished' } : { s: 'reading', ch }])));
    const late = get(Object.fromEntries(data.works.map(w => [w.id, { s: 'finished' }])));
    assert.ok(early && early.before.length === 0 && early.now === null, f.id); assert.ok(late.before.length === f.revisions.length, f.id); assert.equal(late.before[0].status, f.status); assert.ok(late.now.status !== f.status, f.id); changed++;
  }
  assert.ok(changed >= 1); console.log(`  ${changed} entries change status`);
});
test('undo and joining', () => {
  const g = createGate(data), progress = Object.fromEntries(data.works.map(w => [w.id, { s: 'finished' }])); let ok = 0, no = 0;
  const st = { ...emptyState(), progress, found: everything.found };
  const outside = x => (x.class || 'book') !== 'book', byId = new Map(data.facts.map(f => [f.id, f])), pairs = new Map(data.threads.map(t => [[t.a, t.b].sort().join(), t]));
  // off: nothing from outside the books joins, and the reply is the neutral one; on: every thread joins
  for (const extras of [false, true]) for (const a of data.facts) for (const b of data.facts) if (a.id < b.id) { const t = pairs.get(a.id + ',' + b.id), real = !!t && (extras || ![t, byId.get(t.a), byId.get(t.b)].some(outside)), r = g.join({ ...st, extras }, b.id, a.id); assert.equal(!!r, real, `${a.id} ${b.id} ${extras}`); real ? ok++ : no++; }
  const t = data.threads[0], joined = g.join(st, t.a, t.b).state, back = g.unlight(joined, t.a); assert.ok(!back.found[t.a] && !back.threads[t.id] && joined.found[t.a]);
  assert.equal(g.light(emptyState(), data.facts[0].id, 'knew'), null); console.log(`  ${ok} joins, ${no} neutral`);
});
