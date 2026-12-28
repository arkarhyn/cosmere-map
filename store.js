// Keeps the reader's progress on this device, and packs it up to move elsewhere.
import { emptyState } from './gate.js';
export const KEY = 'cosmere-map';
const obj = o => !!o && typeof o === 'object' && !Array.isArray(o), num = Number.isFinite, str = v => typeof v === 'string';
const every = (o, id, ok) => obj(o) && Object.entries(o).every(([k, v]) => id.test(k) && obj(v) && ok(v));
export function valid(s) {
  return obj(s) && s.v === 1 &&
    every(s.progress, /^w\d+$/, p => p.s === 'finished' || (p.s === 'reading' && str(p.ch))) &&
    every(s.found, /^f\d+$/, f => ['knew', 'nudge', 'shown', 'words'].includes(f.how) && num(f.t) && (f.words === undefined || str(f.words)) && (f.seen === undefined || num(f.seen))) &&
    every(s.threads, /^t\d+$/, t => num(t.t)) &&
    Array.isArray(s.theories) && s.theories.every(t => obj(t) && str(t.text) && str(t.id) && num(t.x) && num(t.y)) &&
    (s.extras === undefined || typeof s.extras === 'boolean') && (s.view === undefined || (obj(s.view) && num(s.view.x) && num(s.view.y) && s.view.k > 0));
}
// One entry of one part, for progress that arrives from another device.
export const fits = (part, id, v) => valid({ ...emptyState(), [part]: part === 'theories' ? [v] : { [id]: v } });
export function load() { try { const s = JSON.parse(localStorage.getItem(KEY)); return valid(s) ? { ...emptyState(), ...s } : emptyState(); } catch { return emptyState(); } }
export function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch { return false; } }
// Holds only ids and the reader's own words, never anything the map knows.
export const pack = s => JSON.stringify({ v: 1, progress: s.progress, found: s.found, threads: s.threads, theories: s.theories, extras: s.extras === true, ...(s.view ? { view: s.view } : {}) });
export function unpack(text) { try { const s = JSON.parse(String(text).trim()); return valid(s) ? { ...emptyState(), ...s } : null; } catch { return null; } }
