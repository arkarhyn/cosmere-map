// Gives every fact a fixed spot on the map and every place a colour. Prints counts only.
// Positions are stored in the data, so nothing on screen shifts when another fact is locked or added.
import { mkdirSync, readFileSync, rmdirSync, writeFileSync } from 'node:fs';
// one writer at a time
const lock = new URL('../data/.lock', import.meta.url);
for (let i = 0; ; i++) { try { mkdirSync(lock); break; } catch { if (i > 200) { console.log('data is locked by another run'); process.exit(1); } await new Promise(r => setTimeout(r, 100)); } }
process.on('exit', () => { try { rmdirSync(lock); } catch {} });
const u = n => new URL('../data/' + n, import.meta.url);
const world = JSON.parse(readFileSync(u('world.json'))), facts = JSON.parse(readFileSync(u('facts.json')));
const redo = process.argv.includes('--redo');
const HUES = [205, 38, 280, 150, 340, 95];
world.places.forEach((p, i) => { p.hue ??= HUES[i % HUES.length]; });
// a new place gets a free spot in a widening spiral
world.places.forEach(p => { if (Number.isFinite(p.x)) return; for (let i = 1; ; i++) { const x = Math.round(900 * Math.sqrt(i) * Math.cos(i * 2.4)), y = Math.round(700 * Math.sqrt(i) * Math.sin(i * 2.4)); if (world.places.every(q => !Number.isFinite(q.x) || Math.hypot(q.x - x, q.y - y) > 1000)) { p.x = x; p.y = y; return; } } });
const P = new Map(world.places.map(p => [p.id, p]));
const RINGS = [135, 225, 315], GAP = 98;
const all = redo ? [] : facts.filter(f => Number.isFinite(f.x));
let placed = 0;
for (const f of facts) {
  if (!redo && Number.isFinite(f.x)) continue;
  const p = P.get(f.place); let ok = false;
  const cross = Object.keys(f.gate).length > 1;
  let h = 0; for (const c of f.id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  for (const r of [...(cross ? [...RINGS].reverse() : RINGS), ...Array.from({ length: 14 }, (_, i) => 405 + 90 * i)]) {
    for (let i = 0; i < 48 && !ok; i++) {
      const a = (h % 360) * Math.PI / 180 + i * 2.39996;
      const x = Math.round(p.x + r * Math.cos(a)), y = Math.round(p.y + r * Math.sin(a));
      if (all.every(o => Math.hypot(o.x - x, (o.y - y) * 1.25) >= GAP) && world.places.every(q => Math.hypot(q.x - x, q.y - y) >= 110)) { f.x = x; f.y = y; all.push(f); ok = true; placed++; }
    }
    if (ok) break;
  }
  if (!ok) { console.log(`FAIL ${f.id}: no free spot`); process.exitCode = 1; }
}
writeFileSync(u('world.json'), JSON.stringify(world, null, 1) + '\n'); writeFileSync(u('facts.json'), JSON.stringify(facts, null, 1) + '\n');
console.log(`placed ${placed} of ${facts.length} facts`);
