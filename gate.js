// The spoiler gate. The ONLY module that sees raw data. Everything the interface may know comes out of here.
// A locked fact, thread, place, name or revision is never returned, and nothing reveals that it exists.

export const emptyState = () => ({ v: 1, progress: {}, found: {}, threads: {}, theories: [], extras: false });

export function createGate(data) {
  const works = new Map(data.works.map(w => [w.id, w]));
  const facts = new Map(data.facts.map(f => [f.id, f]));
  const places = new Map(data.places.map(p => [p.id, p]));
  const subjects = new Map(data.subjects.map(s => [s.id, s]));
  const sections = new Map(data.sections.map(s => [s.id, s]));

  const position = (w, ch) => ch === 'end' ? w.chapters.length : w.chapters.indexOf(ch);
  function reached(state, workId) {
    const w = works.get(workId), p = state.progress[workId];
    if (!w || !p) return -1;
    if (p.s === 'finished') return w.chapters.length;
    if (p.s === 'reading') return w.chapters.indexOf(p.ch);
    return -1;
  }
  function met(state, gate) {
    const need = Object.entries(gate || {});
    if (!need.length) return false; // no gate means nobody has checked it: stay shut
    for (const [id, ch] of need) {
      const w = works.get(id);
      if (!w) return false;
      const at = position(w, ch);
      if (at < 0 || reached(state, id) < at) return false;
    }
    return true;
  }
  const allowed = (state, o) => (o.class === 'book' || state.extras === true) && met(state, o.gate);
  const openFact = (state, id) => { const f = facts.get(id); return f && allowed(state, f) ? f : null; };
  const isFound = (state, id) => Object.hasOwn(state.found, id);
  const nameOf = (state, o) => (o?.names || []).filter(n => met(state, n.gate)).at(-1)?.text ?? null;
  const spot = at => ({ work: at.work, title: works.get(at.work).title, ch: at.ch });
  const lastGate = gate => { const ids = Object.keys(gate).sort((a, b) => data.works.indexOf(works.get(a)) - data.works.indexOf(works.get(b))); return ids.map(id => spot({ work: id, ch: gate[id] })); };

  function glow(state, f) {
    return { id: f.id, x: f.x, y: f.y, hint: f.hint, at: spot(f.at), approx: !!f.approx,
      also: Object.keys(f.gate).filter(w => w !== f.at.work).map(w => works.get(w).title) };
  }
  function entry(state, f) {
    const s = subjects.get(f.subject), sec = sections.get(s.section), rec = state.found[f.id];
    const states = f.status ? [{ status: f.status, text: null, since: [spot(f.at)] }] : [];
    for (const r of f.revisions || []) if (met(state, r.gate)) states.push({ status: r.status, text: r.text, since: lastGate(r.gate) });
    return { id: f.id, x: f.x, y: f.y, place: f.place, kind: f.kind, title: f.title, answer: f.answer, hint: f.hint, at: spot(f.at),
      approx: !!f.approx, cls: f.class, states, how: rec.how, words: rec.words || null, t: rec.t,
      subject: { id: s.id, name: nameOf(state, s) }, section: { id: sec.id, order: sec.order, name: nameOf(state, sec) } };
  }
  const openThread = (state, t) => allowed(state, t) && [t.a, t.b].every(id => openFact(state, id) && isFound(state, id));

  function view(state) {
    const glows = [], found = [], lit = new Set();
    for (const f of data.facts) {
      if (!allowed(state, f)) continue;
      if (isFound(state, f.id)) { found.push(entry(state, f)); lit.add(f.place); } else glows.push(glow(state, f));
    }
    const threads = [], loose = [];
    for (const t of data.threads) {
      if (!openThread(state, t)) continue;
      if (Object.hasOwn(state.threads, t.id)) threads.push({ id: t.id, a: t.a, b: t.b, title: t.title, answer: t.answer, cls: t.class });
      else loose.push({ id: t.id, ends: [t.a, t.b], hint: t.hint });
    }
    return {
      works: data.works.map(w => ({ id: w.id, title: w.title, series: w.series, chapters: w.chapters.slice(),
        s: state.progress[w.id]?.s || 'none', ch: state.progress[w.id]?.ch ?? null })),
      places: data.places.filter(p => lit.has(p.id) && met(state, p.gate)).map(p => ({ id: p.id, kind: p.kind, x: p.x, y: p.y, hue: p.hue,
        name: nameOf(state, p), works: p.works.filter(w => reached(state, w) >= 0).map(w => works.get(w).title) })),
      glows, found, threads, loose,
    };
  }
  return {
    view,
    nudge(state, id) { return openFact(state, id)?.nudge ?? null; },
    // What the typing matcher may see: findable and found facts only.
    matchable(state) {
      return data.facts.filter(f => allowed(state, f)).map(f => ({ id: f.id, keys: data.keys[f.id] || [], about: [f.title, f.hint, f.nudge, f.answer], found: isFound(state, f.id) }));
    },
    // Each of these returns a new state, or null when there is nothing there the reader may know about.
    light(state, id, how, words, t = Date.now()) {
      if (!openFact(state, id) || isFound(state, id)) return null;
      const rec = { how, t }; if (words) rec.words = words;
      return { ...state, found: { ...state.found, [id]: rec } };
    },
    unlight(state, id) {
      if (!openFact(state, id) || !isFound(state, id)) return null;
      const found = { ...state.found }; delete found[id];
      const threads = { ...state.threads };
      for (const t of data.threads) if (t.a === id || t.b === id) delete threads[t.id];
      return { ...state, found, threads };
    },
    join(state, a, b, t = Date.now()) {
      const th = data.threads.find(x => ((x.a === a && x.b === b) || (x.a === b && x.b === a)) && openThread(state, x));
      return th ? { state: { ...state, threads: { ...state.threads, [th.id]: state.threads[th.id] || { t } } }, id: th.id } : null;
    },
  };
}
