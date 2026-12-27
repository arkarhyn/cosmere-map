// Headless browser checks at laptop and phone size. Prints ids, counts and times only.
// Screenshots in shots/ use The Way of Kings, Words of Radiance and Warbreaker as finished, nothing else.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { serve } from './serve.mjs';
import { launch, sleep } from './browser.mjs';
import { match } from '../matcher.js';
import { createGate, emptyState } from '../gate.js';
const root = new URL('..', import.meta.url), j = n => JSON.parse(readFileSync(new URL(n, root), 'utf8'));
const shots = new URL('shots/', root); mkdirSync(shots, { recursive: true }); mkdirSync(new URL('tmp/', root), { recursive: true });
const data = { ...j('data/world.json'), facts: j('data/facts.json'), threads: j('data/threads.json'), keys: j('data/keys.json') }, gate = createGate(data);
const file = n => new URL(n, shots).pathname.replace(/^\/(\w:)/, '$1');
let bad = 0; const say = (ok, what) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}`); };
const server = await serve(8191), base = 'http://localhost:8191/', br = await launch();
const done = ids => Object.fromEntries(ids.map(i => [i, { s: 'finished' }])), ALL = done(data.works.map(w => w.id));
const seed = async (p, s) => { await p.js(v => localStorage.setItem('cosmere-map', v), JSON.stringify({ ...emptyState(), ...s })); await p.reload(); };
const still = async p => { await sleep(750); };
const saved = p => p.js(() => JSON.parse(localStorage.getItem('cosmere-map')));
const small = p => p.js(() => [...document.querySelectorAll('button,input')].filter(e => e.getClientRects().length && (e.offsetWidth < 44 || e.offsetHeight < 44)).length); // layout size, so a press animation does not count
const overlaps = p => p.js(() => { const r = [...document.querySelectorAll('#map text:not(.off)')].map(t => t.getBoundingClientRect()); let n = 0; for (let i = 0; i < r.length; i++) for (let k = 0; k < i; k++) if (r[i].left < r[k].right - 1 && r[k].left < r[i].right - 1 && r[i].top < r[k].bottom - 1 && r[k].top < r[i].bottom - 1) n++; return { n, shown: r.length }; });

try {
  for (const [name, size] of [['laptop', { w: 1366, h: 768 }], ['phone', { w: 390, h: 844, touch: true }]]) {
    try {
      const p = await br.page(base, size); await p.open();
      say(await p.js(() => !document.querySelector('#books').hidden && !document.querySelector('.node')), `${name}: empty profile opens on the book tiles over a dark map`);
      let tiny = await small(p); await p.shot(file(`${name}-1-books.png`));
      await p.tap('[data-work="w03"] .book'); p.taps = 0;
      await p.tap('#open-map'); await still(p); await p.shot(file(`${name}-2-first-glow.png`));
      say(await p.js(() => !document.querySelector('#line').hidden && !!document.querySelector('.glow.picked')), `${name}: one glow picked out with a one-line instruction`);
      await p.tap('.glow.picked'); await still(p); tiny += await small(p); await p.shot(file(`${name}-3-hint.png`));
      const id = await p.js(() => document.querySelector('.glow.picked').dataset.id);
      await p.js(() => { window.t = { down: 0, burst: 0 }; addEventListener('click', () => { t.down ||= performance.now(); }, true); new MutationObserver(() => { if (document.querySelector('.burst') && !t.burst) requestAnimationFrame(() => { t.burst = performance.now(); const b = document.querySelector('.burst').getBoundingClientRect(), s = document.querySelector('.fact').getBoundingClientRect(); t.off = Math.hypot(b.x + b.width / 2 - s.x - s.width / 2, b.y + b.height / 2 - s.y - s.height / 2); }); }).observe(document.querySelector('#map'), { childList: true, subtree: true }); });
      await p.tap('[data-act="knew"]'); const taps = p.taps; await sleep(330); await p.shot(file(`${name}-4-flash.png`)); await still(p);
      const t = await p.js(() => ({ ms: Math.round(window.t.burst - window.t.down), off: Math.round(window.t.off) }));
      say(taps <= 3 && t.ms < 1000, `${name}: first fact lit in ${taps} taps, flash after ${t.ms} ms`);
      tiny += await small(p); await p.shot(file(`${name}-5-lit.png`));
      await p.tap('#toast button'); await sleep(100); say(!(await saved(p)).found[id], `${name}: undo puts it out again`);
      // hint, nudge, answer
      await p.tap('#btn-show'); await still(p); await p.tap('[data-act="nudge"]'); await still(p); await p.shot(file(`${name}-6-nudge.png`)); say(await p.js(() => !!document.querySelector('.nudge')), `${name}: nudge shows`); await p.tap('[data-act="answer"]'); await still(p);
      say(Object.values((await saved(p)).found)[0]?.how === 'shown', `${name}: hint, nudge, answer lights a fact`);
      // typing
      await seed(p, { progress: ALL }); await still(p);
      const cards = gate.matchable({ ...emptyState(), progress: ALL }); let typed = null;
      for (const f of data.facts) { const text = data.keys[f.id].slice(0, 3).map(k => k.any[0]).join(' and '), m = match(cards, text); if (m[0]?.id === f.id && m.length > 1) { typed = { id: f.id, text }; break; } }
      await p.type(typed.text); await still(p); await p.shot(file(`${name}-7-typed.png`)); tiny += await small(p);
      const leak = await p.js(ts => { const s = document.body.innerText; return ts.filter(x => s.includes(x)).length; }, data.facts.map(f => f.answer));
      await p.tap(`.offer[data-id="${typed.id}"]`); await still(p); const s1 = await saved(p);
      say(s1.found[typed.id]?.how === 'words' && leak === 0, `${name}: typed idea offered by hint, tapped, lit ${typed.id}`);
      // nothing matches
      const junk = 'purple tractors run the moon bank'; await p.type(junk); await still(p); await p.shot(file(`${name}-8-theory.png`)); await p.reload();
      say((await saved(p)).theories[0]?.text === junk && await p.js(() => document.querySelectorAll('.node.theory').length === 1), `${name}: unmatched idea kept as a theory pin, still there after reload`);
      // joining
      const th = data.threads[0], stranger = data.facts.find(f => f.id !== th.a && f.id !== th.b && !data.threads.some(x => [x.a, x.b].includes(f.id) && [x.a, x.b].includes(th.a)));
      const rec = { how: 'knew', t: 1, seen: 1 };
      for (const [other, want] of [[stranger.id, false], [th.b, true]]) {
        await seed(p, { progress: ALL, found: { [th.a]: rec, [other]: rec } }); if (await p.js(() => !document.querySelector('#chron').hidden)) await p.tap('#chron .x'); await p.tap('#z-fit'); await still(p);
        await p.tap(`.node[data-id="${th.a}"]`); await still(p); await p.tap('[data-act="join"]'); await still(p); if (want) await p.shot(file(`${name}-9-joining.png`)); await p.tap(`.node[data-id="${other}"]`); await sleep(500); if (want) await p.shot(file(`${name}-10-thread.png`)); await still(p);
        const got = Object.keys((await saved(p)).threads).length, text = await p.js(() => document.querySelector('#toast').hidden ? '' : document.querySelector('#toast span').textContent);
        say(want ? got === 1 : got === 0 && text === 'No link between those two.', `${name}: joining a ${want ? 'real' : 'unrelated'} pair`);
      }
      // status changes when a book is added, through the real book screen
      const rv = data.facts.find(f => f.revisions?.length && !('w02' in f.gate) && f.revisions.some(r => 'w02' in r.gate)), first = Object.keys(rv.gate);
      await seed(p, { progress: done(first), found: { [rv.id]: rec }, theories: [{ id: 'n1', text: 'a theory', x: 0, y: 0, t: 1 }] });
      const hist = () => p.js(() => ({ was: document.querySelectorAll('#chron .was').length, upd: document.querySelectorAll('#chron .upd').length })); const h0 = await hist();
      await p.tap('#btn-books'); await sleep(100); await p.tap('[data-work="w02"] .book'); await p.tap('#open-map'); await sleep(200); const h1 = await hist(), inv = await p.js(() => document.querySelector('#toast span')?.textContent.startsWith('Your reading has moved on'));
      if (await p.js(() => document.querySelector('#chron').hidden)) await p.tap('#btn-chron'); await still(p); await p.shot(file(`${name}-11-status.png`));
      say(h0.was === 0 && h1.was >= 1 && h1.upd === 1 && inv, `${name}: ${rv.id} status goes from ${h0.was} to ${h1.was} earlier states when a book is added; theories invited`);
      // stepper
      await p.tap('#btn-books'); await sleep(100); await p.tap('[data-work="w03"] .quiet'); await p.tap('[aria-label="Forward 10 chapters"]'); await sleep(100); tiny += await small(p); await p.shot(file(`${name}-12-stepper.png`)); say((await saved(p)).progress.w03?.s === 'reading', `${name}: chapter stepper`);
      // everything found
      const found = Object.fromEntries(data.facts.map(f => [f.id, { ...rec, seen: 9 }])), threads = Object.fromEntries(data.threads.map(x => [x.id, { t: 1 }]));
      await seed(p, { progress: ALL, found, threads }); if (await p.js(() => !document.querySelector('#chron').hidden)) { await p.shot(file(`${name}-13-chronicle.png`)); await p.tap('#chron .x'); } else { await p.tap('#btn-chron'); await still(p); await p.shot(file(`${name}-13-chronicle.png`)); await p.tap('#btn-chron'); }
      tiny += await small(p); await p.tap('#z-fit'); await still(p); await p.shot(file(`${name}-14-all.png`)); const o = [await overlaps(p)];
      const places = await p.js(() => document.querySelectorAll('.world:not(.off)').length);
      for (let i = 0; i < 2; i++) { await p.tap('#z-in'); await sleep(450); o.push(await overlaps(p)); }
      say(o.every(x => x.n === 0) && places === data.places.length, `${name}: 0 overlapping labels at 3 zooms (labels shown ${o.map(x => x.shown).join(', ')}), ${places} of ${data.places.length} places labelled`);
      const cam = () => p.js(() => document.querySelector('#map > g').getAttribute('transform')), c0 = await cam();
      await p.js(() => { window.fr = []; let l = performance.now(); const f = n => { fr.push(n - l); l = n; if (window.fr) requestAnimationFrame(f); }; requestAnimationFrame(f); });
      await p.drag(size.w / 2, size.h / 2, 130, 90, 120, 3000); const fr = (await p.js(() => window.fr.slice(2))).sort((a, b) => a - b); const q = f => fr[Math.floor(fr.length * f)].toFixed(0);
      say(q(0.5) < 32 && q(0.95) < 50, `${name}: 3 s pan, median frame ${q(0.5)} ms, 95th ${q(0.95)} ms`);
      if (size.touch) await p.pinch(195, 420, 40, 130); else await p.wheel(600, 400, -400); await sleep(200); say(await cam() !== c0, `${name}: ${size.touch ? 'pinch' : 'wheel'} zoom`);
      say(tiny === 0, `${name}: ${tiny} controls under 44 px`); say(p.errors.length === 0, `${name}: ${p.errors.length} page errors`); await p.close();
    } catch (e) { say(false, `${name}: stopped, ${e.message}`); }
  }
  // criterion 3: scan 12 profiles for terms the reader has not met
  const terms = j('docs/spoilers/terms.json'), excused = (() => { try { return new Set(j('docs/spoilers/excused.json').map(x => x.id)); } catch { return new Set(); } })();
  const rd = (w, ch) => ({ [w]: { s: 'reading', ch } }), mid = (w, f) => { const c = data.works.find(x => x.id === w).chapters; return c[Math.floor(c.length * f)]; };
  const profiles = [{}, done(['w01']), done(['w02']), done(['w03']), done(['w01', 'w02']), done(['w01', 'w03']), done(['w02', 'w03']), ALL, rd('w01', mid('w01', .3)), rd('w03', mid('w03', .5)), { ...done(['w01']), ...rd('w02', mid('w02', .5)) }, { ...done(['w03']), ...rd('w01', mid('w01', .75)) }];
  const p = await br.page(base, { w: 1366, h: 768 }); await p.open(); const hits = new Map(), counts = []; let used = 0;
  for (const [n, progress] of profiles.entries()) {
    const reach = w => { const x = progress[w], c = data.works.find(y => y.id === w)?.chapters; return !x || !c ? -1 : x.s === 'finished' ? 1e9 : c.indexOf(x.ch); };
    const okGate = g => Object.entries(g).every(([w, ch]) => { const c = data.works.find(y => y.id === w)?.chapters; return c && reach(w) >= (ch === 'end' ? 1e8 : c.indexOf(String(ch)) < 0 ? 1e8 : c.indexOf(String(ch))); });
    const st = { ...emptyState(), progress }, v = gate.view(st); let text = '';
    const grab = () => p.js(() => { const a = []; for (const e of document.querySelectorAll('*')) for (const x of e.attributes) if (!['d', 'style', 'transform', 'class'].includes(x.name)) a.push(x.value); return [document.title, location.href, document.body.innerText, [...document.querySelectorAll('svg text')].map(t => t.textContent).join('\n'), a.join('\n')].join('\n'); });
    await seed(p, st); if (await p.js(() => !document.querySelector('#books').hidden)) text += await grab();
    // every hint and nudge, then everything lit and joined, then the books screen and a locked probe
    for (const g of v.glows) { await p.js(id => { const n = document.querySelector(`.node[data-id="${id}"]`); n.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' })); document.querySelector('[data-act="nudge"]').click(); }, g.id); text += '\n[' + g.id + ' hint and nudge]\n' + await p.js(() => document.querySelector('#card').innerText); }
    const found = Object.fromEntries(v.glows.map(g => [g.id, { how: 'knew', t: 1 }])); await seed(p, { progress, found }); text += '\n[lit, not joined]\n' + await grab();
    const loose = gate.view({ ...st, found }).loose; await seed(p, { progress, found, threads: Object.fromEntries(loose.map(l => [l.id, { t: 1 }])) });
    for (const f of v.glows) { await p.js(id => document.querySelector(`.node[data-id="${id}"]`).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' })), f.id); }
    text += '\n[everything]\n' + await grab(); await p.js(() => document.querySelector('#btn-books').click()); text += '\n' + await grab() + '\n' + p.logs.join('\n');
    writeFileSync(new URL(`tmp/profile-${n}.txt`, root), JSON.stringify(progress) + '\n' + text);
    let c = 0; for (const t of terms) { if ((t.gates || [t.gate]).some(okGate)) continue; used++; const re = new RegExp(`(?<![\\p{L}])${t.term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}])`, t.case ? 'u' : 'iu'); if (re.test(text) && !excused.has(t.id)) { c++; if (!hits.has(t.id)) hits.set(t.id, []); hits.get(t.id).push(n); } }
    counts.push(c);
  }
  writeFileSync(new URL('tmp/term-hits.json', root), JSON.stringify([...hits].map(([id, p]) => ({ id, profiles: p })), null, 1));
  say(hits.size === 0, `scan: ${profiles.length} profiles, hits ${counts.join(' ')}, ${used} locked-term checks, ${excused.size} excused${hits.size ? ', ids ' + [...hits.keys()].join(' ') : ''}`);
} finally { await br.close(); server.close(); }
console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0);
