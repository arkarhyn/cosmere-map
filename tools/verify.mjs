// Runs every check for the done file (docs/goals/cosmere-map.md) and prints one line per criterion.
// Prints ids, counts and times only. Exits 0 only when all 16 pass. Details: tmp/verify.log
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { run } from './uibot.mjs';
import { print, whole } from './sample.mjs';
const root = new URL('..', import.meta.url), cwd = fileURLToPath(root), j = n => JSON.parse(readFileSync(new URL(n, root), 'utf8')); mkdirSync(new URL('tmp/', root), { recursive: true });
const node = (...a) => { const r = spawnSync(process.execPath, a, { cwd, encoding: 'utf8', maxBuffer: 1e8 }); return { ok: r.status === 0, out: r.stdout + r.stderr }; };
const R = Object.fromEntries(Array.from({ length: 16 }, (_, i) => [i + 1, []])), add = (n, ok, what) => R[n].push({ ok: !!ok, what }); let log = '';
const facts = j('data/facts.json'), threads = j('data/threads.json'), F = new Map(facts.map(f => [f.id, f]));

// tests (2, 4, 5, 8)
const t = node('--test', '--test-reporter=tap', 'tests/gate.test.mjs', 'tests/matcher.test.mjs'); log += t.out;
for (const n of [2, 4, 5, 8]) { const l = [...t.out.matchAll(new RegExp(`^(not ok|ok) \\d+ - (c${n}: .*)$`, 'gm'))]; add(n, l.length && l.every(m => m[1] === 'ok'), n === 2 ? `${l.filter(m => m[1] === 'ok').length}/${l.length} tests, ${(l[0]?.[2].match(/over (\d+) progress states/) || [])[1]} states, ${l.filter(m => /broken gate is caught/.test(m[2]) && m[1] === 'ok').length} broken gates caught` : `${l.filter(m => m[1] === 'ok').length}/${l.length} tests${n === 4 ? ', ' + ((t.out.match(/(\d+ locked probes, \d+ nonsense probes)/) || [])[1] || 'no probes') : ''}`); }
add(2, !/^not ok/m.test(t.out), 'whole test run clean');

// data checker (10, 11, 16)
const d = node('tools/check-data.mjs'); log += d.out; const grab = r => (d.out.match(r) || [])[1];
add(10, d.ok, `${grab(/book facts (\d+)/)} facts, ${threads.filter(x => x.class === 'book').length} threads (${grab(/\((\d+) join different/)} across series), ${grab(/chapter named: (\d+)/)} with a named chapter, ${grab(/^works (\d+)/m)} works, tour ${grab(/tour (\d+ mapped, \d+ unidentified)/)}${d.ok ? '' : ', ' + grab(/(\d+) problems/) + ' problems'}`);
add(11, d.ok && facts.every(f => f.sources?.length && f.second?.ok), `${facts.filter(f => f.second?.ok && f.sources?.length).length}/${facts.length} facts sourced with a second record`);
const norm = h => { let s = h.toLowerCase(); for (const w of j('data/world.json').works) s = s.replaceAll(w.title.toLowerCase(), ''); return s.replace(/chapter\s+\S+|interlude\s+\S+/g, '').replace(/[^a-z ]/g, '').replace(/\s+/g, ' ').trim(); };
const same = facts.length - new Set(facts.map(f => norm(f.hint))).size, longest = Math.max(...facts.map(f => f.answer.trim().split(/\s+/).length)); add(16, d.ok && same === 0 && longest <= 80, `${same} repeated hints, longest entry ${longest} words`);

// reviewers' saved tallies: verdict per sampled id, still about the text that is in the data now
function tally(file, size) { try { const s = j(`docs/reviews/${file}.sample.json`), r = j(`docs/reviews/${file}.json`), by = new Map(r.items.map(i => [i.id, i])); const missing = s.items.filter(i => !by.has(i.id)).length, stale = s.items.filter(i => (by.get(i.id)?.ok || by.get(i.id)?.claim === true) && (!F.has(i.id) || print(F.get(i.id)) !== i.print)).length; return { ok: s.items.length >= size && !missing && !stale, n: s.items.length, r, items: r.items, missing, stale }; } catch { return { ok: false, n: 0, r: {}, items: [], missing: 0, stale: 0, gone: true }; } }
const say = x => x.gone ? 'no tally' : `${x.n} sampled${x.missing ? `, ${x.missing} without verdict` : ''}${x.stale ? `, ${x.stale} changed since` : ''}`;
{ const x = tally('coverage', 40), bad = x.items.filter(i => !i.ok).length; add(10, x.ok && bad <= 2, `reviewer: ${say(x)}, ${bad} rejected (max 2)`); }
{ const x = tally('claims', 30), wrong = x.items.filter(i => i.claim !== true).length, early = x.items.filter(i => i.too_early !== false).length; add(11, x.ok && wrong <= 1 && early === 0, `re-check: ${say(x)}, ${wrong} wrong or unconfirmed claims (max 1), ${early} gates too early or unconfirmed (max 0)`); }
{ const x = tally('writing', 40), bad = x.items.filter(i => !i.ok).length; add(16, x.ok && bad <= 3, `reviewer: ${say(x)}, ${bad} failed (max 3)`); }
{ const r = (await import('./minleak.mjs')).minleak(); add(3, r.items > 300 && r.checks > 1e5 && r.hits.size === 0, `${r.items} texts at the smallest progress that unlocks them, ${r.checks} locked-term checks, ${r.hits.size} hits${r.hits.size ? ': ' + [...r.hits.keys()].slice(0, 20).join(' ') : ''}`); }
try { const x = j('docs/reviews/leaks.json'); const h = whole([...facts, ...threads]); add(3, x.profiles.length >= 3 && x.profiles.every(p => p.leaks === 0) && x.data === h, `paraphrase reader: ${x.profiles.length} profiles, ${x.profiles.reduce((a, p) => a + p.leaks, 0)} leaks${x.data === h ? '' : ', but the text has changed since'}`); const e = j('docs/spoilers/excused.json'); add(3, e.every(i => i.reason && i.by === 'checker'), `${e.length} excused terms, each confirmed by the checking agent`); } catch { add(3, false, 'no paraphrase tally'); }

// typing (6)
for (const set of ['practice', 'heldout']) { const r = node('tools/phrases.mjs', set); log += r.out; const m = r.out.match(/in top 3 (\d+)\/(\d+).*off-topic matched (\d+)\/(\d+)/); add(6, m && (set === 'practice' || (+m[1] >= 80 && +m[2] >= 100 && +m[3] === 0 && +m[4] >= 30)), m ? `${set}: ${m[1]}/${m[2]} in top 3, ${m[3]}/${m[4]} off-topic matched` : `${set}: no score`); }
{ const r = node('tools/phrases.mjs', '--frozen'); add(6, r.ok, r.out.trim()); }

// browser (1, 3 to 9, 12 to 15)
const ui = await run(); for (const [n, l] of Object.entries(ui)) for (const x of l) add(n, x.ok, x.what);

const NAMES = ['First run', 'Gate module', 'Nothing locked on the page', 'Typing cannot fish', 'No hint of what is hidden', 'Own words', 'Threads', 'Chronicle over time', 'Real map', 'Coverage', 'Sources and gates', 'Outside-the-books layer', 'Book in progress', 'Reread', 'Nothing lost', 'Writing'];
const BRIEF = { 1: /taps|one glow|undo/, 3: null, 5: /screens|tests/, 7: /draws|neutral/, 8: /tests|lists|identical|walked/, 9: /fit-all: \d|2x: \d|pan at/, 15: /reload|device|refused|stopped|Update|manifest/ };
console.log(''); let good = 0; for (let n = 1; n <= 16; n++) { const l = R[n], ok = l.length > 0 && l.every(x => x.ok); if (ok) good++; const show = ok ? l.filter(x => !BRIEF[n] || BRIEF[n].test(x.what)) : l.filter(x => !x.ok); console.log(`${ok ? 'PASS' : 'FAIL'} ${String(n).padStart(2)} ${NAMES[n - 1]}: ${show.map(x => x.what).join('; ')}`); log += `\n${n} ${ok}\n` + l.map(x => `  ${x.ok} ${x.what}`).join('\n'); }
writeFileSync(new URL('tmp/verify.log', root), log); console.log(`\n${good} of 16 PASS`); process.exit(good === 16 ? 0 : 1);
