// Keeps the reader's progress on this device.
import { emptyState } from './gate.js';
const KEY = 'cosmere-map';
const obj = o => o && typeof o === 'object' && !Array.isArray(o);
export function valid(s) {
  return obj(s) && s.v === 1 && obj(s.progress) && obj(s.found) && obj(s.threads) && Array.isArray(s.theories) &&
    s.theories.every(t => obj(t) && typeof t.text === 'string' && typeof t.id === 'string' && Number.isFinite(t.x) && Number.isFinite(t.y));
}
export function load() { try { const s = JSON.parse(localStorage.getItem(KEY)); return valid(s) ? s : emptyState(); } catch { return emptyState(); } }
export function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch { return false; } }
