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
// Fixed labels are checked against closed lists; every other string is checked as content.
const FIELDS = new Set('works places glows found threads loose id title series chapters s ch kind x y hue name hint at work approx also place answer cls states status text since how words t subject section order a b ends keys w any about entries facts now before until links to'.split(' '));
const LABELS = { kind: ['world', 'realm', 'region', 'shard', 'person', 'magic', 'place', 'open'], cls: ['book'], how: ['knew', 'nudge', 'shown', 'words'], s: ['none', 'reading', 'finished'] };
const strings = o => { const out = new Set(); (function walk(v, k) { if (typeof v === 'string') { if (LABELS[k]) assert.ok(LABELS[k].includes(v), 'unknown label in ' + k); else out.add(v); } else if (Array.isArray(v)) v.forEach(x => walk(x)); else if (v && typeof v === 'object') for (const [a, b] of Object.entries(v)) { assert.ok(FIELDS.has(a), 'unexpected field name'); walk(b, a); } })(o); return out; };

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
function audit(make, list = STATES) {
  const gate = make(data), wrong = new Set();
  for (const progress of list) for (const mode of ['none', 'half', 'all']) {
    const m = marks(progress), pick = o => mode === 'all' ? o : mode === 'none' ? {} : Object.fromEntries(Object.entries(o).filter(() => rnd() < 0.5));
    const st = { ...emptyState(), progress, found: pick(everything.found), threads: pick(everything.threads) };
    const v = gate.view(st), cards = gate.matchable(st), seen = strings([v, chronicle(v)]), given = strings(cards);
    const factOk = f => f.class === 'book' && may(m, f.gate);
    // what is openly known, so that a text shared with a locked item is not counted as a leak
    const legit = new Set(), legitCards = new Set(); // the matcher may read findable entries, the page may not
    for (const w of data.works) { legit.add(w.id); legit.add(w.title); legit.add(w.series); w.chapters.forEach(c => legit.add(c)); }
    for (const f of data.facts) if (factOk(f)) {
      [f.title, f.hint, f.nudge, f.answer].forEach(x => legitCards.add(x));
      const got = Object.hasOwn(st.found, f.id); [f.id, f.hint].forEach(x => legit.add(x)); (data.keys[f.id] || []).forEach(k => k.any.forEach(a => legit.add(a)));
      if (got) { [f.title, f.answer, f.status, f.place].forEach(x => legit.add(x)); (f.revisions || []).filter(r => may(m, r.gate)).forEach(r => { legit.add(r.status); legit.add(r.text); });
        for (const o of [data.places.find(p => p.id === f.place), data.subjects.find(s => s.id === f.subject), data.sections.find(s => s.id === data.subjects.find(q => q.id === f.subject).section)]) { legit.add(o.id); o.names.filter(n => may(m, n.gate)).forEach(n => legit.add(n.text)); } }
      const shownGlow = v.glows.some(g => g.id === f.id), shownFound = v.found.some(g => g.id === f.id);
      if (shownGlow === got || shownFound !== got) wrong.add(f.id);
    }
    const known = id => { const f = data.facts.find(x => x.id === id); return factOk(f) && Object.hasOwn(st.found, id); };
    for (const t of data.threads) if (t.class === 'book' && may(m, t.gate) && known(t.a) && known(t.b)) { legit.add(t.id); if (Object.hasOwn(st.threads, t.id)) { legit.add(t.title); legit.add(t.answer); if (!v.threads.some(x => x.id === t.id)) wrong.add(t.id); } else { legit.add(t.hint); if (!v.loose.some(x => x.id === t.id)) wrong.add(t.id); } }
    const forbid = (id, xs) => { for (const x of xs) if (x && ((!legit.has(x) && seen.has(x)) || (!legit.has(x) && !legitCards.has(x) && given.has(x)))) wrong.add(id); };
    for (const f of data.facts) { forbid(f.id, [f.id, f.title, f.hint, f.nudge, f.answer, f.status, ...(data.keys[f.id] || []).flatMap(k => k.any)]); for (const r of f.revisions || []) forbid(r.id, [r.id, r.status, r.text]); }
    for (const t of data.threads) forbid(t.id, [t.id, t.title, t.hint, t.answer]);
    for (const o of [...data.places, ...data.subjects, ...data.sections]) forbid(o.id, [o.id, ...o.names.map(n => n.text)]);
    // positions: every coordinate returned must belong to something allowed
    const spots = new Set([...data.facts.filter(factOk).map(f => f.x + ',' + f.y), ...data.places.filter(p => legit.has(p.id)).map(p => p.x + ',' + p.y)]);
    for (const o of [...v.glows, ...v.found, ...v.places]) if (!spots.has(o.x + ',' + o.y)) wrong.add(o.id);
    // side doors
    for (const f of data.facts) if (!factOk(f)) { if (gate.nudge(st, f.id) !== null || gate.light({ ...st, found: {} }, f.id, 'knew') !== null || gate.unlight(st, f.id) !== null) wrong.add(f.id); }
    for (const t of data.threads) if (!legit.has(t.id) && gate.join(st, t.a, t.b) !== null) wrong.add(t.id);
  }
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
  'threads not gated': ['allowed(state, t) && [t.a, t.b].every(id => openFact(state, id) && isFound(state, id))', '[t.a, t.b].every(id => isFound(state, id))'],
  'names not gated': ['.filter(n => met(state, n.gate))', ''],
};
for (const [name, [from, to]] of Object.entries(BREAKS)) test(`c2: broken gate is caught (${name})`, async () => {
  assert.ok(src.includes(from), 'mutation target missing'); const m = await import('data:text/javascript;base64,' + Buffer.from(src.replace(from, to)).toString('base64'));
  const wrong = audit(m.createGate, STATES.filter((_, i) => i < boundary)); assert.ok(wrong.length > 0, 'broken gate went unnoticed'); console.log(`  caught: ${wrong.length} ids`);
});

const withoutLocked = progress => { const m = marks(progress), facts = data.facts.filter(f => may(m, f.gate)), ids = new Set(facts.map(f => f.id));
  return { ...data, facts: facts.map(f => ({ ...f, revisions: (f.revisions || []).filter(r => may(m, r.gate)) })), threads: data.threads.filter(t => ids.has(t.a) && ids.has(t.b) && may(m, t.gate)), keys: Object.fromEntries(Object.entries(data.keys).filter(([k]) => ids.has(k))),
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
    for (const s of [st, half]) { assert.ok(JSON.stringify([full.view(s), chronicle(full.view(s)), full.matchable(s)]) === JSON.stringify([cut.view(s), chronicle(cut.view(s)), cut.matchable(s)]), `progress state ${n} differs`); n++; }
  }
  console.log(`  ${n} comparisons`);
});
test('c8: an entry changes status between books and keeps its history', () => {
  let changed = 0;
  for (const f of data.facts.filter(f => f.revisions?.length)) {
    const g = createGate(data), found = { [f.id]: { how: 'knew', t: 1 } }, get = progress => { const v = g.view({ ...emptyState(), progress, found }); return chronicle(v)[0]?.entries[0].facts[0]; };
    const early = get(Object.fromEntries(Object.entries(f.gate).map(([w, ch]) => [w, ch === 'end' ? { s: 'finished' } : { s: 'reading', ch }])));
    const late = get(Object.fromEntries(data.works.map(w => [w.id, { s: 'finished' }])));
    assert.ok(early && early.before.length === 0 && early.now, f.id); assert.ok(late.before.length === f.revisions.length, f.id); assert.ok(late.now.status !== early.now.status, f.id); changed++;
  }
  assert.ok(changed >= 1); console.log(`  ${changed} entries change status`);
});
test('undo and joining', () => {
  const g = createGate(data), progress = Object.fromEntries(data.works.map(w => [w.id, { s: 'finished' }])); let ok = 0, no = 0;
  const st = { ...emptyState(), progress, found: everything.found };
  for (const a of data.facts) for (const b of data.facts) if (a.id < b.id) { const real = data.threads.some(t => [t.a, t.b].sort().join() === a.id + ',' + b.id), r = g.join(st, b.id, a.id); assert.equal(!!r, real, `${a.id} ${b.id}`); real ? ok++ : no++; }
  const t = data.threads[0], joined = g.join(st, t.a, t.b).state, back = g.unlight(joined, t.a); assert.ok(!back.found[t.a] && !back.threads[t.id] && joined.found[t.a]);
  assert.equal(g.light(emptyState(), data.facts[0].id, 'knew'), null); console.log(`  ${ok} joins, ${no} neutral`);
});
