// The spoiler gate. The ONLY module that sees raw data. Everything the interface may know comes out of here.
// A locked fact, thread, place, name or revision is never returned, and nothing reveals that it exists.

export const emptyState = () => ({ v: 1, progress: {}, found: {}, threads: {}, theories: [], extras: false });

export function createGate(data) {
  const works = new Map(data.works.map(w => [w.id, w]));
  const facts = new Map(data.facts.map(f => [f.id, f]));
  const places = new Map(data.places.map(p => [p.id, p]));
  const subjects = new Map(data.subjects.map(s => [s.id, s]));
  const sections = new Map(data.sections.map(s => [s.id, s]));
  const systems = new Map((data.systems || []).map(s => [s.id, s]));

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
  // A star system is known only once its name is; until then its worlds stand alone.
  const systemOf = (state, p) => { const s = systems.get(p.system), name = nameOf(state, s); return name ? { id: s.id, name } : null; };
  // Books beyond the one it points to: another series, or later in the same one. Earlier books of the same series go without saying.
  const order = new Map(data.works.map((w, i) => [w.id, i]));
  const beyond = f => Object.keys(f.gate).filter(w => w !== f.at.work && (works.get(w).series !== works.get(f.at.work).series || order.get(w) > order.get(f.at.work))).sort((a, b) => order.get(a) - order.get(b));
  const spot = at => ({ work: at.work, title: works.get(at.work).title, ch: at.ch });
  const lastGate = gate => { const ids = Object.keys(gate).sort((a, b) => data.works.indexOf(works.get(a)) - data.works.indexOf(works.get(b))); return ids.map(id => spot({ work: id, ch: gate[id] })); };

  function glow(state, f) {
    return { id: f.id, x: f.x, y: f.y, hint: f.hint, at: spot(f.at), approx: !!f.approx, cls: f.class,
      also: beyond(f).map(w => works.get(w).title) };
  }
  function entry(state, f) {
    const s = subjects.get(f.subject), sec = sections.get(s.section), rec = state.found[f.id];
    // a lone first status stays unshown: only entries that change have one, so showing it would say that something is still to come
    const states = f.status ? [{ status: f.status, text: null, since: [spot(f.at)] }] : [];
    for (const r of f.revisions || []) if (met(state, r.gate)) states.push({ status: r.status, text: r.text, since: lastGate(r.gate) });
    return { id: f.id, x: f.x, y: f.y, place: f.place, kind: f.kind, title: f.title, answer: f.answer, hint: f.hint, at: spot(f.at),
      approx: !!f.approx, cls: f.class, states: states.length > 1 ? states : [], how: rec.how, words: rec.words || null, t: rec.t,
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
      else loose.push({ id: t.id, ends: [t.a, t.b], hint: t.hint, cls: t.class });
    }
    return {
      extras: state.extras === true,
      works: data.works.map(w => ({ id: w.id, title: w.title, series: w.series, early: w.early === true, chapters: w.chapters.slice(),
        s: state.progress[w.id]?.s || 'none', ch: state.progress[w.id]?.ch ?? null })),
      places: data.places.filter(p => lit.has(p.id) && [p.gate].flat().some(g => met(state, g))).map(p => ({ id: p.id, kind: p.kind, x: p.x, y: p.y, hue: p.hue,
        name: nameOf(state, p), system: systemOf(state, p), works: data.works.filter(w => found.some(f => f.place === p.id && f.at.work === w.id)).map(w => w.title) })),
      glows, found, threads, loose,
    };
  }
  return {
    view,
    nudge(state, id) { return openFact(state, id)?.nudge ?? null; },
    // One book's facts in the order its pages reach them. `later` marks details that only make sense because of other finished books.
    reread(state, workId) {
      const w = works.get(workId); if (!w || reached(state, workId) < 0) return [];
      return data.facts.filter(f => f.at.work === workId && allowed(state, f)).sort((a, b) => position(w, a.at.ch) - position(w, b.at.ch) || (a.id < b.id ? -1 : 1))
        .map(f => ({ ...glow(state, f), found: isFound(state, f.id), title: isFound(state, f.id) ? f.title : null, later: beyond(f).length > 0 }));
    },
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
