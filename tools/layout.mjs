// Gives every fact a fixed spot on the map and every place a colour. Prints counts only.
// Positions are stored in the data, so nothing on screen shifts when another fact is locked or added.
import { readFileSync, writeFileSync } from 'node:fs';
const u = n => new URL('../data/' + n, import.meta.url);
const world = JSON.parse(readFileSync(u('world.json'))), facts = JSON.parse(readFileSync(u('facts.json')));
const redo = process.argv.includes('--redo');
const HUES = [205, 38, 280, 150, 340, 95];
world.places.forEach((p, i) => { p.hue ??= HUES[i % HUES.length]; });
const P = new Map(world.places.map(p => [p.id, p]));
const RINGS = [135, 225, 315], GAP = 98;
const all = redo ? [] : facts.filter(f => Number.isFinite(f.x));
let placed = 0;
for (const f of facts) {
  if (!redo && Number.isFinite(f.x)) continue;
  const p = P.get(f.place); let ok = false;
  const cross = Object.keys(f.gate).length > 1;
  let h = 0; for (const c of f.id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  for (const r of [...(cross ? [...RINGS].reverse() : RINGS), 405, 495]) {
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
