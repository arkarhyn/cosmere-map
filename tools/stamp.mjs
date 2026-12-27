// Writes the file list and a version made from their contents into sw.js. Run before a release.
// node tools/stamp.mjs          write      node tools/stamp.mjs --check   only compare
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
const u = n => new URL('../' + n, import.meta.url);
export const FILES = ['index.html', 'styles.css', 'app.js', 'gate.js', 'matcher.js', 'chronicle.js', 'map.js', 'store.js', 'find.js', 'manifest.webmanifest', 'data/world.json', 'data/facts.json', 'data/threads.json', 'data/keys.json', 'icons/icon.svg', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png'];
export function stamped() { const h = createHash('sha256'); for (const f of FILES) { const b = readFileSync(u(f)); h.update(f).update(/\.png$/.test(f) ? b : b.toString('utf8').replace(/\r\n/g, '\n')); } const v = h.digest('hex').slice(0, 10), old = readFileSync(u('sw.js'), 'utf8'); return { v, old, next: old.replace(/const VERSION = .*\n/, () => `const VERSION = '${v}', FILES = ${JSON.stringify(FILES)};\n`) }; }
if (process.argv[1]?.endsWith('stamp.mjs')) { const s = stamped(), same = s.old === s.next; if (process.argv.includes('--check')) { console.log(same ? 'stamp current' : 'stamp out of date'); process.exit(same ? 0 : 1); } writeFileSync(u('sw.js'), s.next); console.log('version ' + s.v); }
