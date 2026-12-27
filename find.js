// Search over what the reader has lit. Works from gate.view() output only.
const plain = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
export function find(view, text) {
  const words = plain(text).split(' ').filter(Boolean); if (!words.length) return { facts: [], places: [] };
  const score = f => { const title = plain(f.title + ' ' + f.subject.name), all = title + ' ' + plain([f.section.name, f.answer, f.words, f.at.title, ...f.states.flatMap(s => [s.status, s.text])].join(' ')); return words.every(w => all.includes(w)) ? 1 + words.filter(w => title.includes(w)).length : 0; };
  return { facts: view.found.map(f => ({ f, s: score(f) })).filter(x => x.s).sort((a, b) => b.s - a.s || a.f.title.localeCompare(b.f.title)).map(x => x.f),
    places: view.places.filter(p => p.name && words.every(w => plain(p.name).includes(w))) };
}
