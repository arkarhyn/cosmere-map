// Gives every place and every fact a fixed spot on the map. Prints counts only.
// Positions are stored in the data, so nothing on screen shifts when another fact is locked or added.
// node tools/layout.mjs          places only what has no spot yet
// node tools/layout.mjs --redo   lays the whole map out again (before a release only: it moves what readers have seen)
import { mkdirSync, readFileSync, rmdirSync, writeFileSync } from 'node:fs';
const lock = new URL('../data/.lock', import.meta.url);
for (let i = 0; ; i++) { try { mkdirSync(lock); break; } catch { if (i > 200) { console.log('data is locked by another run'); process.exit(1); } await new Promise(r => setTimeout(r, 100)); } }
process.on('exit', () => { try { rmdirSync(lock); } catch {} });
const u = n => new URL('../data/' + n, import.meta.url);
const world = JSON.parse(readFileSync(u('world.json'))), facts = JSON.parse(readFileSync(u('facts.json'))), redo = process.argv.includes('--redo');
const HUES = [205, 38, 280, 150, 340, 95, 18, 245, 175, 310, 60, 225], GAP = 100, SQUASH = 1.2; // stars sit closer up and down than side to side
world.places.forEach((p, i) => { if (redo || p.hue == null) p.hue = HUES[i % HUES.length]; });
if (redo) { for (const p of world.places) delete p.x; for (const f of facts) delete f.x; }
const count = id => facts.filter(f => f.place === id).length, reach = p => Math.max(170, Math.sqrt(count(p.id) * 4300) + 90);
// Places: boxes wide enough for a name when the whole map is on a phone, the fullest first, star systems kept together.
const HALF = { x: 520, y: 260 }, WIDE = 1950, boxes = world.places.filter(p => Number.isFinite(p.x)).map(p => ({ p, x: p.x, y: p.y, hx: Math.max(HALF.x, reach(p)), hy: Math.max(HALF.y, reach(p)) }));
let newPlaces = 0;
for (const p of [...world.places].filter(p => !Number.isFinite(p.x)).sort((a, b) => count(b.id) - count(a.id))) {
  const hx = Math.max(HALF.x, reach(p)), hy = Math.max(HALF.y, reach(p)), kin = boxes.filter(b => b.p.system && b.p.system === p.system); let best = null;
  const lim = Math.max(WIDE, hx);
  for (let y = -4200; y <= 4200; y += 40) for (let x = -lim + hx; x <= lim - hx; x += 40) {
    if (boxes.some(b => Math.abs(b.x - x) < b.hx + hx && Math.abs(b.y - y) < b.hy + hy)) continue;
    const cost = Math.hypot(x / 1.2, y) + (kin.length ? 3 * Math.min(...kin.map(b => Math.hypot(b.x - x, b.y - y))) : 0); if (!best || cost < best.cost) best = { cost, x, y };
  }
  p.x = Math.round(best.x); p.y = Math.round(best.y); boxes.push({ p, x: p.x, y: p.y, hx, hy }); newPlaces++;
}
// Facts: a loose spiral out from their world. What fewer books unlock sits closer in, so an early map still looks gathered.
const P = new Map(world.places.map(p => [p.id, p])), order = f => Object.keys(f.gate).length, all = facts.filter(f => Number.isFinite(f.x));
const hash = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
let placed = 0;
for (const f of [...facts].sort((a, b) => order(a) - order(b) || (a.id < b.id ? -1 : 1))) {
  if (Number.isFinite(f.x)) continue; const p = P.get(f.place); let ok = false;
  for (let r = 135; r < 2400 && !ok; r += 12) for (let i = 0; i < 24 && !ok; i++) {
    const a = (hash(f.id + 'x') % 360) * Math.PI / 180 + i * 2.39996, x = Math.round(p.x + r * Math.cos(a)), y = Math.round(p.y + r * Math.sin(a) / 1.05);
    if (all.every(o => Math.hypot(o.x - x, (o.y - y) * SQUASH) >= GAP) && world.places.every(q => Math.hypot((q.x - x) / 1.3, q.y - y) >= 105)) { f.x = x; f.y = y; all.push(f); placed++; ok = true; }
  }
  if (!ok) { console.log(`FAIL ${f.id}: no free spot`); process.exitCode = 1; }
}
writeFileSync(u('world.json'), JSON.stringify(world, null, 1) + '\n'); writeFileSync(u('facts.json'), JSON.stringify(facts, null, 1) + '\n');
const xs = all.map(f => f.x), ys = all.map(f => f.y);
console.log(`placed ${newPlaces} places and ${placed} of ${facts.length} facts; map ${Math.max(...xs) - Math.min(...xs)} by ${Math.max(...ys) - Math.min(...ys)}`);
