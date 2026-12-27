// Turns what the reader has found into chronicle sections. Works from gate.view() output only.
export function where(at, approx) {
  const c = at.ch;
  const s = c === 'end' ? (approx ? 'somewhere in the book (place approximate)' : 'somewhere in the book') : /^\d+$/.test(c) ? `Chapter ${c}` : /^\d+-\d+$/.test(c) ? `Part ${c.split('-')[0]}, Chapter ${c.split('-')[1]}` : /^I-/.test(c) ? `Interlude ${c}` : c[0].toUpperCase() + c.slice(1);
  return `${at.title}, ${approx && c !== 'end' ? 'around ' : ''}${s}`;
}
export function chronicle(view) {
  const secs = new Map();
  for (const f of view.found) {
    if (!secs.has(f.section.id)) secs.set(f.section.id, { id: f.section.id, order: f.section.order, name: f.section.name || 'Notes', entries: new Map() });
    const e = secs.get(f.section.id).entries;
    if (!e.has(f.subject.id)) e.set(f.subject.id, { id: f.subject.id, name: f.subject.name || f.title, facts: [] });
    const now = f.states.at(-1) || null;
    e.get(f.subject.id).facts.push({ id: f.id, title: f.title, text: f.answer, words: f.words, how: f.how, at: f.at, approx: f.approx, cls: f.cls,
      now, before: f.states.slice(0, -1).map((s, i) => ({ status: s.status, until: f.states[i + 1].since.at(-1).title })),
      links: view.threads.filter(t => t.a === f.id || t.b === f.id).map(t => ({ id: t.id, title: t.title, answer: t.answer, to: t.a === f.id ? t.b : t.a })) });
  }
  return [...secs.values()].sort((a, b) => a.order - b.order).map(s => ({ ...s, entries: [...s.entries.values()] }));
}
