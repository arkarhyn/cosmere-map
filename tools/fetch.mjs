// Research fetcher. Obeys the source rules: never the three wikis/forums, never a page robots.txt closes to us or to
// AI crawlers, never a retry in disguise. Saves readable text under tmp/pages/ and prints only the file name and size.
// node tools/fetch.mjs <url> [...]
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const DENY = /(^|\.)(coppermind\.net|17thshard\.com|dragonsteelbooks\.com|dragonsteelnexus\.com|kurt-anderson\.com|khanlist\.com|audiobooks4soul\.com|csclub\.uwaterloo\.ca|grokipedia\.com|se7en\.ws|reddit\.com|redd\.it)$/i, UA = 'cosmere-map-research/1.0', BOTS = ['*', 'claudebot', 'claude-user', 'claude-web', 'claude-searchbot', 'anthropic-ai', 'cosmere-map-research'];
const dir = new URL('../tmp/pages/', import.meta.url); mkdirSync(dir, { recursive: true });
// a page that says its text was taken from the wiki is that wiki's text, so it is closed to us too
const COPY = /(summar(y|ies)|text|article|plot|content|this)[^.\n]{0,40}\b(comes?|is|are|taken|copied|borrowed|adapted)?\s*from:?\s+(the\s+)?coppermind|^[\s\S]{0,1500}\bfrom:? coppermind/i;
const sleep = ms => new Promise(r => setTimeout(r, ms));
export function robotsAllow(txt, path) {
  const groups = []; let cur = null, inAgents = false;
  for (const raw of txt.split(/\r?\n/)) { const l = raw.replace(/#.*/, '').trim(), m = l.match(/^([a-z-]+)\s*:\s*(.*)$/i); if (!m) continue; const k = m[1].toLowerCase(), v = m[2].trim();
    if (k === 'user-agent') { if (!inAgents) { cur = { agents: [], rules: [] }; groups.push(cur); } cur.agents.push(v.toLowerCase()); inAgents = true; } else { inAgents = false; if (cur && (k === 'allow' || k === 'disallow') && v) cur.rules.push({ ok: k === 'allow', v }); } }
  const hit = v => { const re = new RegExp('^' + v.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\\$$/, '$')); return re.test(path); };
  // strictest reading: every group that could apply to us must allow the path
  return groups.filter(g => g.agents.some(a => BOTS.includes(a))).every(g => { const r = g.rules.filter(r => hit(r.v)).sort((a, b) => b.v.length - a.v.length || b.ok - a.ok)[0]; return !r || r.ok; });
}
const get = async u => { const r = await fetch(u, { headers: { 'user-agent': UA, accept: 'text/html,application/json,text/plain,*/*' }, redirect: 'follow', signal: AbortSignal.timeout(25000) }); return { s: r.status, url: r.url, t: await r.text() }; };
const plain = h => h.replace(/<(script|style|noscript|svg|nav|footer)\b[\s\S]*?<\/\1>/gi, ' ').replace(/<(br|\/p|\/div|\/li|\/h\d|\/tr)[^>]*>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#0?39;|&#8217;|&rsquo;/g, "'").replace(/&quot;|&#822[01];/g, '"').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
async function one(u) {
  let url; try { url = new URL(u); } catch { return `REFUSED bad url`; }
  const denied = x => DENY.test(new URL(x).hostname); if (denied(u)) return `REFUSED ${url.hostname}: not an allowed source`;
  const f = new URL(createHash('sha1').update(u).digest('hex').slice(0, 12) + '.txt', dir); if (existsSync(f)) return `CACHED tmp/pages/${f.pathname.split('/').at(-1)}`;
  const rf = new URL('robots-' + url.hostname + '.txt', dir); if (!existsSync(rf)) { try { const r = await get(url.origin + '/robots.txt'); if (r.s >= 500 || r.s === 403 || r.s === 429) return `REFUSED ${url.hostname}: robots.txt answered ${r.s}`; writeFileSync(rf, r.s === 200 ? r.t : ''); } catch { return `FAILED ${url.hostname}: no answer`; } }
  if (!robotsAllow(readFileSync(rf, 'utf8'), url.pathname + url.search)) return `REFUSED ${url.hostname}: robots.txt`;
  try { const r = await get(u); if (denied(r.url)) return `REFUSED ${url.hostname}: redirects to a blocked site`; if (r.s !== 200) return `FAILED ${url.hostname}: ${r.s} (do not retry, use another source)`; const t = plain(r.t); if (COPY.test(t)) return `REFUSED ${url.hostname}: a copy of the wiki`; writeFileSync(f, `SOURCE ${r.url}\n${t}`); return `OK tmp/pages/${f.pathname.split('/').at(-1)} ${t.length} characters`; } catch { return `FAILED ${url.hostname}: no answer`; }
}
const urls = process.argv.slice(2); for (const [i, u] of urls.entries()) { if (i) await sleep(700); console.log(await one(u)); }
