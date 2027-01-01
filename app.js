import { createGate, emptyState } from './gate.js';
import { match } from './matcher.js';
import { chronicle, where } from './chronicle.js';
import { createMap, OUTSIDE } from './map.js';
import { KEY, fits, load, pack, save, unpack } from './store.js';
import { find } from './find.js';

const $ = id => document.getElementById(id);
const h = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) { if (v == null || v === false) continue; if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v); } e.append(...kids.flat().filter(k => k != null && k !== false)); return e; };
const wide = () => matchMedia('(min-width: 900px)').matches;

const NOTHING = 'Nothing lit up. Kept on your map as a theory.';
const NO_LINK = 'No link between those two.';
const REVISIT = 'Your reading has moved on. Want a second look at your theories?';
const BAD_SAVE = 'That save could not be read. Nothing was changed.';
const outside = o => OUTSIDE[o.cls] && h('p', { class: 'outside' }, OUTSIDE[o.cls][0].toUpperCase() + OUTSIDE[o.cls].slice(1));

const gate = await (async () => {
  const [world, facts, threads, keys] = await Promise.all(['world', 'facts', 'threads', 'keys'].map(n => fetch(`data/${n}.json`).then(r => r.json()))).catch(e => { $('line').textContent = 'The map could not be loaded. Reload to try again.'; $('line').hidden = false; throw e; });
  return createGate({ ...world, facts, threads, keys });
})();

// ---------- the same progress on every device (sync.js) ----------
// The last change wins for each book, star, thread and theory. Only where two devices meet for the first time does the
// further chapter win. Where the map was left is this device's own business.
const chaptersOf = new Map(gate.view(emptyState()).works.map(w => [w.id, w.chapters]));
const reach = (id, p) => p.s === 'finished' ? Infinity : (chaptersOf.get(id) || []).indexOf(p.ch);
const { list, map: entries, object, value } = ProgressSync.shapes, part = (name, o) => entries({ ok: (v, id) => fits(name, id, v), ...o });
const progress = ProgressSync.start({ app: 'cosmere', version: 1, versionOf: () => JSON.parse(localStorage.getItem(KEY))?.v,
  keys: { [KEY]: object({
    progress: part('progress', { known: ['s', 'ch'], combine: (n, o, { first, id }) => { const w = id.split('>').pop(); return first && reach(w, o) > reach(w, n) ? o : n; } }),
    found: part('found', { time: f => f.t, known: ['how', 't', 'words', 'seen'], combine: (n, o) => n.seen || o.seen ? { ...n, seen: Math.max(n.seen || 0, o.seen || 0) } : n }),
    threads: part('threads', { time: t => t.t }),
    theories: list({ id: t => t.id, time: t => t.t || 0, ok: t => fits('theories', '', t) }),
    extras: value({ start: false }),
  }, { base: { v: 1 }, local: ['v', 'view'] }) },
  changed() {
    state = { ...load(), ...(state.view ? { view: state.view } : {}) }; view = gate.view(state); map.draw(view, state.theories); map.pick(card?.id ?? null); drawPanel();
    if (welcome && Object.keys(state.progress).length) { welcome = false; $('books').hidden = true; map.fit(0); } else if (!$('books').hidden && !document.querySelector('.ps-reset, .ps-paste')) drawBooks();
  } });
// What a tap took away is a delete. Anything else that goes missing is not.
function forget(was, next) {
  for (const p of ['progress', 'found', 'threads']) for (const id in was[p]) if (!Object.hasOwn(next[p], id)) progress.forget(KEY, `${p}>${id}`);
  for (const t of was.theories) if (!next.theories.some(x => x.id === t.id)) progress.forget(KEY, 'theories>' + t.id);
}
let welcome = false; // the first screen, shown because nothing was known yet

let state = load(), view = gate.view(state), joinFrom = null, card = null, toastTimer = 0, lastLit = null;
const map = createMap($('map'), { pick, camera: place, moved: c => { state = { ...state, view: c }; save(state); } });
map.inset = () => {
  const phone = !wide(), i = { l: 0, t: phone ? 66 : 60, r: 0, b: 76 + ($('sync-label').offsetHeight ? 48 : 0) };
  if (!$('chron').hidden && !phone) i.r = $('chron').offsetWidth;
  if (!$('card').hidden && (phone || !card?.id)) i.b = innerHeight - $('card').getBoundingClientRect().top + 6;
  return i;
};
const factOf = id => view.found.find(f => f.id === id), glowOf = id => view.glows.find(g => g.id === id);

function commit(next, redraw = true) { forget(state, next); state = next; if (!save(state)) toast('This browser is not letting the map save. Progress will be lost when you close it.'); view = gate.view(state); if (redraw) { map.draw(view, state.theories); map.pick(card?.id ?? null); drawPanel(); } }

// ---------- small messages ----------
function line(text) { $('line').hidden = !text; $('line').textContent = text || ''; }
function toast(text, action, run) {
  clearTimeout(toastTimer); const t = $('toast'); t.replaceChildren(h('span', {}, text), action && h('button', { onclick: () => { t.hidden = true; run(); } }, action)); t.hidden = false;
  toastTimer = setTimeout(() => { t.hidden = true; }, action ? 9000 : 5000);
}

// ---------- the card: beside its star on a laptop, a bottom sheet on a phone ----------
function show(next, ...kids) {
  $('toast').hidden = true; card = next; const c = $('card'); c.replaceChildren(h('button', { class: 'x', 'aria-label': 'Close', onclick: close }, '×'), ...kids.flat().filter(Boolean)); c.hidden = false; c.scrollTop = 0;
  if (!wide()) hideChronicle(); map.pick(next.id ?? null); place();
}
function close() { card = null; $('card').hidden = true; map.pick(null); if (joinFrom) stopJoin(); }
function place() {
  const c = $('card'); if (!card || c.hidden) return;
  const p = wide() && card.id ? map.screen(card.id) : null;
  c.classList.toggle('docked', !p); if (!p) { c.style.transform = ''; return; }
  const f = map.free(), w = c.offsetWidth, H = c.offsetHeight;
  let x = p.x + 40; if (x + w > f.x + f.w - 8) x = p.x - 40 - w; x = Math.max(8, Math.min(x, f.x + f.w - w - 8)); // beside the star, never on it
  c.style.transform = `translate(${Math.round(x)}px, ${Math.round(Math.max(f.y + 4, Math.min(p.y - H / 2, f.y + f.h - H - 8)))}px)`;
}
const look = o => { const p = o; map.focus(p.x, p.y, undefined, wide() ? 0.36 : 0.5); };
const spotLine = o => h('p', { class: 'where' }, where(o.at, o.approx), o.also?.length ? h('span', {}, ` · needs ${o.also.join(' and ')} too`) : null);

function pick(kind, id) {
  if (joinFrom) { if (kind === 'fact' && id !== joinFrom) return finishJoin(id); if (!kind || id === joinFrom) return stopJoin(); return toast('Only lit stars can be joined.'); }
  if (!kind) return close();
  if (kind === 'glow') openGlow(id); else if (kind === 'fact') openFact(id); else openTheory(id);
}
function openGlow(id, nudged = false) {
  const g = glowOf(id); if (!g) return; line('');
  const nudge = nudged ? gate.nudge(state, id) : null;
  show({ id }, h('p', { class: 'tag' }, nudged ? 'A nudge' : 'Something is here'), outside(g), h('p', { class: 'hint' }, g.hint), nudge && h('p', { class: 'nudge' }, nudge), spotLine(g),
    h('div', { class: 'acts' }, h('button', { class: 'main', 'data-act': 'knew', onclick: () => light(id, nudged ? 'nudge' : 'knew') }, 'I know this one'),
      nudged ? h('button', { 'data-act': 'answer', onclick: () => light(id, 'shown') }, 'Tell me') : h('button', { 'data-act': 'nudge', onclick: () => openGlow(id, true) }, 'Nudge me'),
      !nudged && h('button', { class: 'quiet', 'data-act': 'answer', onclick: () => light(id, 'shown') }, 'Tell me')));
  look(g);
}
const HOW = { knew: 'You knew it', nudge: 'Found with a nudge', shown: 'Looked up', words: 'In your own words' };
function states(f) {
  if (!f.states.length) return null;
  return h('div', { class: 'states' }, f.states.slice(0, -1).map((s, i) => h('p', { class: 'was' }, h('s', {}, s.status), ` until ${f.states[i + 1].since.at(-1).title}`)),
    h('p', { class: 'now' }, h('b', {}, 'Now: '), f.states.at(-1).status), f.states.at(-1).text && h('p', {}, f.states.at(-1).text));
}
function openFact(id, fresh = false) {
  const f = factOf(id); if (!f) return; if (joinFrom && joinFrom !== id) return finishJoin(id);
  if (state.found[id].seen !== f.states.length) commit({ ...state, found: { ...state.found, [id]: { ...state.found[id], seen: f.states.length } } });
  const links = view.threads.filter(t => t.a === id || t.b === id), loose = view.loose.filter(t => t.ends.includes(id));
  show({ id }, h('p', { class: 'tag' }, fresh ? 'Lit' : HOW[f.how]), outside(f), h('h2', {}, f.title), f.words && h('p', { class: 'mine' }, `You said: “${f.words}”`), h('p', {}, f.answer), states(f), spotLine(f),
    links.map(t => h('button', { class: 'link', onclick: () => openThread(t.id) }, '⟷ ' + t.title + tagged(t))),
    loose.map(t => h('p', { class: 'loose' }, 'A loose thread' + tagged(t) + ': ' + t.hint)),
    h('div', { class: 'acts' }, view.found.length > 1 && h('button', { 'data-act': 'join', onclick: () => startJoin(id) }, 'Join to another star'),
      h('button', { 'data-act': 'next', onclick: () => showOne() }, 'Show me another'),
      h('button', { class: 'quiet', 'data-act': 'undo', onclick: () => unlight(id) }, 'Put it out')));
  look(f);
}
const tagged = o => OUTSIDE[o.cls] ? ` (${OUTSIDE[o.cls]})` : '';
function openThread(id) {
  const t = view.threads.find(x => x.id === id); if (!t) return; const a = factOf(t.a), b = factOf(t.b);
  show({ thread: id }, h('p', { class: 'tag' }, 'Thread'), outside(t), h('h2', {}, t.title), h('p', {}, t.answer),
    h('div', { class: 'acts' }, [a, b].map(f => h('button', { onclick: () => openFact(f.id) }, f.title))));
  const k = Math.min(1.2, Math.max(0.2, Math.min(map.free().w / (Math.abs(a.x - b.x) + 260), map.free().h / (Math.abs(a.y - b.y) + 220))));
  map.pick(id); map.focus((a.x + b.x) / 2, (a.y + b.y) / 2, k); map.ping([a.id, b.id]);
}

// ---------- lighting ----------
function light(id, how, words) {
  const next = gate.light(state, id, how, words); if (!next) return;
  const first = !view.found.length; lastLit = id; commit(next);
  if (first && wide()) openTab('chronicle'); else if ($('chron').hidden) $('btn-chron').classList.add('new');
  openFact(id, true);
  const f = factOf(id); map.burst(f.x, f.y);
  const near = view.glows.map(g => ({ id: g.id, d: Math.hypot(g.x - f.x, g.y - f.y) })).sort((a, b) => a.d - b.d).slice(0, 3); setTimeout(() => map.ping(near.map(n => n.id)), 900);
  if (tab === 'chronicle') flashEntry(id); toast('Lit.', 'Undo', () => unlight(id));
}
function unlight(id) { const next = gate.unlight(state, id); if (!next) return; close(); commit(next); toast('Put out. It is back to a glow.'); }
let shown = null;
function showOne() {
  if (!view.glows.length) { line(''); return toast(view.found.length ? 'Everything you can find right now is lit.' : 'Tell the map what you have read.', 'Books', openBooks); }
  const from = factOf(lastLit); let list = [...view.glows];
  if (from) list.sort((a, b) => Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y));
  const i = list.findIndex(g => g.id === shown), g = list[(i + 1) % list.length]; shown = g.id; openGlow(g.id);
}

// ---------- typing ----------
$('say').addEventListener('submit', e => { e.preventDefault(); const text = $('say-text').value.trim(); if (!text) return; $('say-text').blur(); say(text); });
function say(text) {
  if (joinFrom) stopJoin(); line('');
  const hits = match(gate.matchable(state), text);
  if (!hits.length) { $('say-text').value = ''; const t = keepTheory(text); openTheory(t.id, true); return; }
  show({}, h('p', { class: 'tag' }, `“${text}”`), h('h2', {}, hits.length > 1 ? 'Is it one of these?' : 'Is it this?'),
    hits.map(x => { const o = x.found ? factOf(x.id) : glowOf(x.id); return h('button', { class: 'offer', 'data-id': x.id, onclick: () => { $('say-text').value = ''; x.found ? openFact(x.id) : light(x.id, 'words', text); } },
      h('span', {}, x.found ? 'Already lit: ' + o.title : o.hint), h('small', {}, where(o.at, o.approx) + tagged(o))); }),
    h('button', { class: 'offer none', 'data-act': 'theory', onclick: () => { $('say-text').value = ''; openTheory(keepTheory(text).id, true); } }, 'None of these. Keep it as a theory.'));
  map.fit(); map.ping(hits.map(x => x.id));
}
function keepTheory(text) {
  const c = map.centre(), t = { id: 'n' + Date.now().toString(36), text, x: c.x, y: c.y, t: Date.now() }, taken = [...view.glows, ...view.found, ...state.theories];
  for (let i = 1; i < 90 && taken.some(o => Math.hypot(o.x - t.x, o.y - t.y) < 74); i++) { t.x = Math.round(c.x + 26 * Math.sqrt(i) * Math.cos(i * 2.4)); t.y = Math.round(c.y + 26 * Math.sqrt(i) * Math.sin(i * 2.4)); }
  commit({ ...state, theories: [...state.theories, t] }); return t;
}
function openTheory(id, fresh = false) {
  const t = state.theories.find(x => x.id === id); if (!t) return;
  show({ id }, h('p', { class: 'tag' }, 'Your theory'), h('p', { class: 'mine big' }, t.text), fresh && h('p', {}, NOTHING),
    h('div', { class: 'acts' }, h('button', { onclick: () => say2(t) }, 'Try it again'), h('button', { class: 'quiet', onclick: () => { const keep = state; close(); commit({ ...state, theories: state.theories.filter(x => x.id !== id) }); toast('Theory taken down.', 'Undo', () => commit({ ...state, theories: [...keep.theories, ...state.theories.filter(x => !keep.theories.some(k => k.id === x.id))] })); } }, 'Take it down')));
  look(t);
}
function say2(t) { const hits = match(gate.matchable(state), t.text); if (!hits.length) return toast('Nothing lit up. It stays as a theory.'); say(t.text); }

// ---------- joining ----------
function startJoin(id) { const f = factOf(id); $('card').hidden = true; card = null; joinFrom = id; if (!wide()) hideChronicle(); map.pick(id); map.join(id); map.fit(); line(`Tap the star you think connects to “${f.title}”.`); }
function stopJoin() { joinFrom = null; map.join(null); line(''); }
function finishJoin(id) {
  const from = joinFrom, r = gate.join(state, from, id); stopJoin();
  if (!r) return toast(NO_LINK, 'Try another', () => startJoin(from));
  commit(r.state); if (wide()) openTab('chronicle'); else $('btn-chron').classList.add('new');
  map.drawThread(r.id); openThread(r.id); const f = factOf(id), g = factOf(from); map.burst(f.x, f.y); map.burst(g.x, g.y); flashEntry(id);
}

// ---------- the side panel: chronicle, reread, find, save ----------
const TABS = [['chronicle', 'Chronicle'], ['reread', 'Reread'], ['find', 'Find'], ['save', 'Save']];
let tab = 'chronicle', rereadBook = null, query = '';
function drawPanel() {
  const c = $('chron'); if (c.hidden) return; const top = c.scrollTop, typing = document.activeElement?.id === 'find-text';
  c.replaceChildren(h('header', {}, h('div', { class: 'tabs', role: 'tablist' }, TABS.map(([id, name]) => h('button', { role: 'tab', 'data-tab': id, 'aria-selected': String(id === tab), onclick: () => openTab(id) }, name))), h('button', { class: 'x', 'aria-label': 'Close panel', onclick: hideChronicle }, '×')),
    ...{ chronicle: drawChronicle, reread: drawReread, find: drawFind, save: drawSave }[tab]());
  c.scrollTop = top; if (typing) $('find-text')?.focus();
}
function openTab(id) { tab = id; showChronicle(); $('chron').scrollTop = 0; if (id === 'find') $('find-text').focus(); }
function drawChronicle() {
  const secs = chronicle(view);
  return [!secs.length && !state.theories.length ? h('p', { class: 'dim' }, 'What you light on the map is written down here.') : '',
    ...secs.map(s => h('section', {}, h('h2', {}, s.name), s.entries.map(e => h('article', {}, h('h3', {}, e.name),
      e.facts.map(f => h('div', { class: 'note', 'data-id': f.id }, outside(f),
        h('button', { class: 'go', onclick: () => openFact(f.id) }, f.title, state.found[f.id].seen < (f.before.length + (f.now ? 1 : 0)) && h('span', { class: 'upd' }, 'Updated')),
        f.now && h('p', { class: 'now' }, h('b', {}, 'Now: '), f.now.status), f.before.map(b => h('p', { class: 'was' }, h('s', {}, b.status), ` until ${b.until}`)),
        h('p', {}, f.text), f.now?.text && h('p', {}, f.now.text), f.words && h('p', { class: 'mine' }, `You said: “${f.words}”`),
        f.links.map(t => h('button', { class: 'link', onclick: () => openThread(t.id) }, '⟷ ' + t.title + tagged(t))), h('p', { class: 'where' }, where(f.at, f.approx)))))))),
    state.theories.length ? h('section', { id: 'theories' }, h('h2', {}, 'Your theories'), theoryList()) : ''];
}
const theoryList = () => state.theories.map(t => h('button', { class: 'theory', onclick: () => openTheory(t.id) }, t.text));
function drawReread() {
  const books = view.works.filter(w => w.s !== 'none'), book = books.find(w => w.id === rereadBook);
  if (!books.length) return [h('p', { class: 'dim' }, 'Tell the map what you have read, then pick a book to go through again.'), h('button', { onclick: openBooks }, 'Books')];
  if (!book) return [h('p', { class: 'dim' }, 'Which book are you going through again?'), ...books.map(w => h('button', { class: 'offer', 'data-reread': w.id, onclick: () => { rereadBook = w.id; drawPanel(); $('chron').scrollTop = 0; } }, w.title))];
  const list = gate.reread(state, book.id);
  return [h('div', { class: 'row' }, h('h2', {}, book.title), h('button', { class: 'quiet', onclick: () => { rereadBook = null; drawPanel(); } }, 'Other book')), h('p', { class: 'dim' }, 'In the order the book reaches them. Listen out for each one.'),
    !list.length ? h('p', {}, 'Nothing to look for here yet.') : '',
    ...list.map(f => h('button', { class: 'stop' + (f.found ? ' lit' : ''), 'data-id': f.id, onclick: () => f.found ? openFact(f.id) : openGlow(f.id) },
      h('small', {}, where({ title: '', ch: f.at.ch }, f.approx).slice(2) + (f.found ? ' · Lit' : '') + tagged(f)), f.later && h('small', { class: 'later' }, 'Now you can see it · ' + f.also.join(', ')), h('span', {}, f.found ? f.title : f.hint)))];
}
function drawFind() {
  const out = h('div', { id: 'find-out' }), fill = () => { const r = find(view, query); out.replaceChildren(...(!query.trim() ? [h('p', { class: 'dim' }, 'Looks through everything you have lit.')] : r.facts.length + r.places.length === 0 ? [h('p', {}, 'Nothing you have lit matches that.')] : [
    ...r.places.map(p => h('button', { class: 'offer', onclick: () => { if (!wide()) hideChronicle(); map.focus(p.x, p.y, 0.7); } }, p.name, h('small', {}, 'Place'))),
    ...r.facts.map(f => h('button', { class: 'offer', 'data-id': f.id, onclick: () => openFact(f.id) }, f.title, h('small', {}, where(f.at, f.approx) + tagged(f))))])); };
  fill(); return [h('input', { id: 'find-text', type: 'search', 'aria-label': 'Find something you have lit', placeholder: 'Find something you have lit', value: query, autocomplete: 'off', oninput: e => { query = e.target.value; fill(); } }), out];
}
function drawSave() {
  const code = pack(state), say = h('p', { id: 'save-say', role: 'status' }), box = h('textarea', { id: 'load-text', rows: 4, 'aria-label': 'Paste a save here', placeholder: 'Paste a save here' });
  const bring = text => { const next = unpack(text); if (!next) { say.textContent = BAD_SAVE; return; } const old = state, was = progress.copy(); state = next; close(); commit(next); progress.replaced(was); if (next.view) map.cam = next.view; else map.fit(); toast('Save loaded.', 'Undo', () => { const now = progress.copy(); state = old; commit(old); progress.replaced(now); if (old.view) map.cam = old.view; }); };
  return [h('p', {}, progress.connected ? 'Your map is on your own PC and on every device you connected. A copy here is an extra one.' : 'Your map is kept on this device only. Take a copy to keep it safe or to move it to another one.'),
    h('div', { class: 'acts' }, h('button', { id: 'save-copy', onclick: async () => { try { await navigator.clipboard.writeText(code); say.textContent = 'Copied. Paste it on the other device.'; } catch { $('save-code').select(); say.textContent = 'Select the text below and copy it.'; } } }, 'Copy it'),
      h('button', { id: 'save-file', onclick: () => { const u = URL.createObjectURL(new Blob([code], { type: 'application/json' })), a = h('a', { href: u, download: 'cosmere-map-save.json' }); a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); } }, 'Save as a file')),
    h('textarea', { id: 'save-code', readonly: true, rows: 3, 'aria-label': 'Your save' }, code), h('h2', { class: 'gap' }, 'Bring one in'), h('p', { class: 'dim' }, progress.connected ? 'It replaces your map on every connected device. A backup is kept on your PC first, and you can undo right after.' : 'It replaces what is on this device. You can undo right after.'), box,
    h('div', { class: 'acts' }, h('button', { id: 'load-go', onclick: () => bring(box.value) }, 'Load it'), h('label', { class: 'button' }, 'Load a file', h('input', { id: 'load-file', type: 'file', accept: '.json,application/json,text/plain', onchange: async e => { const f = e.target.files[0]; if (f) bring(await f.text()); } }))), say];
}
function showChronicle() { $('chron').hidden = false; drawPanel(); $('btn-chron').setAttribute('aria-expanded', 'true'); $('btn-chron').classList.remove('new'); document.body.classList.add('open'); if (!wide()) { $('card').hidden = true; card = null; map.pick(null); } place(); }
function hideChronicle() { $('chron').hidden = true; $('btn-chron').setAttribute('aria-expanded', 'false'); document.body.classList.remove('open'); place(); }
function flashEntry(id) { const n = $('chron').querySelector(`[data-id="${id}"]`); if (!n) return; n.classList.add('flash'); if (!$('chron').hidden) $('chron').scrollTo({ top: n.offsetTop - 90, behavior: 'smooth' }); setTimeout(() => n.classList.remove('flash'), 2600); }

// ---------- books ----------
const label = ch => where({ title: '', ch }).slice(2);
let before = '';
function openBooks() { close(); line(''); before = JSON.stringify(state.progress); drawBooks(); $('books').hidden = false; }
function setWork(id, p) { welcome = false; const progress = { ...state.progress }; if (p) progress[id] = p; else delete progress[id]; commit({ ...state, progress }, false); drawBooks(id); }
function drawBooks(focusId) {
  const b = $('books'), series = [...new Set(view.works.map(w => w.series))], top = b.scrollTop; let sure = false;
  b.replaceChildren(h('div', { class: 'sheet' }, h('h1', {}, 'Which of these have you read?'), h('p', { class: 'dim' }, 'The map only ever shows what these books have already told you.'),
    ...series.map(s => { const list = view.works.filter(w => w.series === s); return h('section', {}, h('div', { class: 'row' }, h('h2', {}, s), h('button', { 'data-all': s, onclick: () => { commit({ ...state, progress: { ...state.progress, ...Object.fromEntries(list.map(w => [w.id, { s: 'finished' }])) } }, false); drawBooks(); } }, 'All finished')),
      h('div', { class: 'tiles' }, list.map(w => { const i = w.chapters.indexOf(w.ch); const step = d => setWork(w.id, { s: 'reading', ch: w.chapters[Math.min(w.chapters.length - 1, Math.max(0, i + d))] });
        return h('div', { class: 'tile ' + w.s, 'data-work': w.id }, h('button', { class: 'book', 'aria-pressed': String(w.s === 'finished'), onclick: () => setWork(w.id, w.s === 'finished' ? null : { s: 'finished' }) }, h('b', {}, w.title), h('span', {}, w.s === 'finished' ? '✓ Finished' : w.s === 'reading' ? 'Reading' : 'Tap if finished'), w.early && h('small', { class: 'early' }, 'Early days: a new book, so few of its facts are tied to a chapter yet. The rest wait until you finish it.')),
          w.s !== 'none' && w.series !== 'Other novels' && w.series !== 'Other short works' && list.slice(0, list.indexOf(w)).some(x => x.s === 'none') && h('button', { class: 'quiet', 'data-act': 'before', onclick: () => { commit({ ...state, progress: { ...Object.fromEntries(list.slice(0, list.indexOf(w)).filter(x => x.s === 'none').map(x => [x.id, { s: 'finished' }])), ...state.progress } }, false); drawBooks(w.id); } }, 'I read the ones before it too'),
          w.s === 'reading' ? h('div', { class: 'step' }, h('button', { 'aria-label': 'Back 10 chapters', onclick: () => step(-10) }, '−10'), h('button', { 'aria-label': 'Back one chapter', onclick: () => step(-1) }, '−'), h('span', {}, h('small', {}, 'Read through '), label(w.ch)), h('button', { 'aria-label': 'Forward one chapter', onclick: () => step(1) }, '+'), h('button', { 'aria-label': 'Forward 10 chapters', onclick: () => step(10) }, '+10'), h('button', { class: 'quiet', onclick: () => setWork(w.id, null) }, 'Not started'))
            : w.s === 'finished' ? h('button', { class: 'quiet', 'data-act': 'reread', onclick: () => { rereadBook = w.id; closeBooks(); openTab('reread'); } }, 'Reread it with the map') : w.chapters.length > 2 && h('button', { class: 'quiet', onclick: () => setWork(w.id, { s: 'reading', ch: w.chapters[0] }) }, 'I am partway through')); }))); }),
    h('section', { id: 'extras' }, h('h2', {}, 'Outside the books'), h('p', {}, 'The author has said more in interviews, and readers have theories. None of that is in the books, and theories can be wrong. If you turn this on, those items are labelled, and they still wait for your reading.'),
      h('button', { 'aria-pressed': String(state.extras === true), 'data-act': 'extras', onclick: () => { commit({ ...state, extras: !state.extras }, false); drawBooks(); } }, state.extras ? 'On. Tap to hide them' : 'Off. Tap to show them')),
    h('div', { class: 'foot' }, h('button', { class: 'main', id: 'open-map', onclick: closeBooks }, 'Open the map'),
      h('button', { class: 'quiet', onclick: e => { if (progress.connected) { progress.resetControl($('sync-reset'), { lost: 'your whole map' }); $('sync-reset').scrollIntoView({ block: 'end' }); return; } if (!sure) { sure = true; e.target.textContent = 'Really erase everything? Tap again.'; return; } localStorage.removeItem('cosmere-map'); location.reload(); } }, 'Start over'), h('span', { 'data-progress-label': true }), h('div', { id: 'sync-connect' })), h('div', { id: 'sync-reset' })));
  progress.connectControl($('sync-connect')); progress.paint();
  b.scrollTop = top; if (focusId) b.querySelector(`[data-work="${focusId}"] .book`)?.focus({ preventScroll: true });
}
function closeBooks() {
  $('books').hidden = true; commit(state); const changed = before !== JSON.stringify(state.progress);
  if (changed && view.glows.length && !view.found.length && !state.theories.length) { const g = [...view.glows].sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y))[0]; map.focus(g.x, g.y, 0.9); map.pick(g.id); map.ping([g.id]); line('Something you have read is glowing. Tap it.'); return; }
  if (changed && !view.glows.length && !view.found.length && view.works.some(w => w.s !== 'none')) line('Nothing glows for these alone. Add the other books you have read.');
  map.fit(); if (changed && state.theories.length) show({ revisit: true }, h('p', { class: 'tag' }, 'Your theories'), h('h2', {}, REVISIT), theoryList());
}

$('map').look = map.at; // for the checks in tools/
$('btn-books').onclick = openBooks; $('btn-show').onclick = showOne;
$('btn-chron').onclick = () => $('chron').hidden ? openTab('chronicle') : hideChronicle();
$('z-in').onclick = () => map.zoom(1.5); $('z-out').onclick = () => map.zoom(1 / 1.5); $('z-fit').onclick = () => map.fit();
addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (!$('books').hidden) closeBooks(); else if (joinFrom) stopJoin(); else close(); });
addEventListener('resize', () => { if (state.view) map.cam = state.view; place(); });

map.draw(view, state.theories);
if (!Object.keys(state.progress).length) { map.fit(0); openBooks(); welcome = true; } else { if (wide() && view.found.length) showChronicle(); if (state.view) map.cam = state.view; else map.fit(0); }
document.documentElement.dataset.ready = '1';

// ---------- offline copy and updates ----------
if ('serviceWorker' in navigator) {
  const had = !!navigator.serviceWorker.controller; let going = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && going) location.reload(); });
  const ready = w => { const b = $('update'); b.hidden = false; b.querySelector('button').onclick = () => { going = true; w.postMessage('go'); }; };
  navigator.serviceWorker.register('sw.js').then(reg => {
    if (reg.waiting && had) ready(reg.waiting);
    reg.addEventListener('updatefound', () => { const w = reg.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) ready(w); }); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  }).catch(() => {});
}
