// Draws random items for the outside reviewers and ties their verdicts to the exact text they saw.
// node tools/sample.mjs text                                  prints one fingerprint for all fact and thread text
// node tools/sample.mjs draw <name> <count> [skip-names,comma]   writes docs/reviews/<name>.sample.json (ids and fingerprints only)
import { createHash, randomInt } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
const u = n => new URL('../' + n, import.meta.url), j = n => JSON.parse(readFileSync(u(n), 'utf8'));
// the parts a reviewer judges
export const print = f => createHash('sha256').update(JSON.stringify([f.gate, f.at, f.title, f.hint, f.nudge, f.answer, f.status, f.class, (f.revisions || []).map(r => [r.gate, r.status, r.text])])).digest('hex').slice(0, 12);
export const whole = facts => createHash('sha256').update(facts.map(print).join()).digest('hex').slice(0, 12);
if (process.argv[1]?.endsWith('sample.mjs') && process.argv[2] === 'text') { console.log(whole([...j('data/facts.json'), ...j('data/threads.json')])); process.exit(0); }
if (process.argv[1]?.endsWith('sample.mjs')) {
  const [, , , name, n, skip = ''] = process.argv, out = `docs/reviews/${name}.sample.json`; if (existsSync(u(out)) && !process.argv.includes('--again')) { console.log('already drawn'); process.exit(1); }
  const facts = j('data/facts.json').filter(f => name !== 'writing' || +f.id.slice(1) > 30), left = [...facts], pick = []; while (pick.length < +n && left.length) pick.push(left.splice(randomInt(left.length), 1)[0]);
  writeFileSync(u(out), JSON.stringify({ drawn: new Date().toISOString().slice(0, 16), of: facts.length, items: pick.map(f => ({ id: f.id, print: print(f) })) }, null, 1) + '\n'); console.log(`${name}: ${pick.length} of ${facts.length} drawn`);
}
