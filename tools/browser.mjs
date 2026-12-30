// Minimal headless Chrome driver over the DevTools protocol. No packages. Uses its own throwaway profile.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const EXE = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => p && existsSync(p));
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export async function launch() {
  const dir = mkdtempSync(join(tmpdir(), 'cosmere-')); 
  // --do-not-de-elevate: from an elevated session the browser otherwise restarts itself, and kill() misses the real one
  const proc = spawn(EXE, ['--headless=new', '--do-not-de-elevate', '--remote-debugging-port=0', `--user-data-dir=${dir}`, '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
  // The started process may hand over to another one and exit, so read the port from the profile folder.
  let url = ''; for (let i = 0; i < 200 && !url; i++) { await sleep(50); try { const [port, path] = readFileSync(join(dir, 'DevToolsActivePort'), 'utf8').trim().split('\n'); if (path) url = `ws://127.0.0.1:${port}${path}`; } catch {} }
  if (!url) { proc.kill(); throw new Error('browser did not start'); }
  const ws = new WebSocket(url); await new Promise(r => ws.addEventListener('open', r)); let n = 0; const wait = new Map(), hear = [];
  ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id) { const w = wait.get(m.id); wait.delete(m.id); m.error ? w.no(new Error(m.error.message)) : w.ok(m.result); } else hear.forEach(f => f(m)); });
  const send = (method, params = {}, sessionId) => new Promise((ok, no) => { wait.set(++n, { ok, no }); ws.send(JSON.stringify({ id: n, method, params, sessionId })); });
  return {
    async page(base, { w, h, touch = false }) {
      const { browserContextId } = await send('Target.createBrowserContext'), { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId }), { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
      const cmd = (m, p) => send(m, p, sessionId), errors = [], logs = [];
      hear.push(m => { if (m.sessionId !== sessionId) return; if (m.method === 'Runtime.exceptionThrown') errors.push(String(m.params.exceptionDetails?.exception?.description || 'exception').split('\n')[0]); if (m.method === 'Runtime.consoleAPICalled') { logs.push(m.params.args.map(a => a.value ?? a.description).join(' ')); if (m.params.type === 'error') errors.push('console error'); } if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errors.push('log error'); });
      await cmd('Page.enable'); await cmd('Runtime.enable'); await cmd('Log.enable');
      await cmd('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: touch ? 2 : 1, mobile: touch }); if (touch) await cmd('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
      const js = async (f, ...a) => { const r = await cmd('Runtime.evaluate', { expression: `(${f})(...${JSON.stringify(a)})`, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error('page script failed: ' + (r.exceptionDetails.exception?.className || '')); return r.result.value; };
      const until = async (f, ...a) => { for (let i = 0; i < 100; i++) { if (await js(f, ...a).catch(() => false)) return true; await sleep(50); } throw new Error('waited too long for: ' + String(f).slice(0, 90)); };
      const at = async (x, y) => { if (touch) { await cmd('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await cmd('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); } else for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await cmd('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: 1 }); };
      const p = { js, until, at, errors, logs, taps: 0,
        async open() { await cmd('Page.navigate', { url: base }); await sleep(150); await until(() => document.documentElement.dataset.ready === '1'); },
        async reload() { await js(() => { delete document.documentElement.dataset.ready; }); await cmd('Page.reload'); await sleep(150); await until(() => document.documentElement.dataset.ready === '1'); },
        // a real tap at the middle of the element; fails if something else covers it
        async tap(sel) { await until(s => { const e = document.querySelector(s); if (!e) return false; e.scrollIntoViewIfNeeded?.(); return true; }, sel);
          const c = await js(s => { const e = document.querySelector(s), r = (e.querySelector('.hit') || e).getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, top = document.elementFromPoint(x, y); return { x, y, ok: e.contains(top) || !!(e.closest('svg') && top?.closest('svg')) }; }, sel);
          if (!c.ok) throw new Error('covered or off screen: ' + sel); p.taps++; await at(c.x, c.y); },
        async type(text) { await p.tap('#say-text'); await cmd('Input.insertText', { text }); await cmd('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' }); await cmd('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 }); },
        async drag(x, y, dx, dy, steps, ms) { const ev = (t, a, b) => touch ? cmd('Input.dispatchTouchEvent', { type: { d: 'touchStart', m: 'touchMove', u: 'touchEnd' }[t], touchPoints: t === 'u' ? [] : [{ x: a, y: b }] }) : cmd('Input.dispatchMouseEvent', { type: { d: 'mousePressed', m: 'mouseMoved', u: 'mouseReleased' }[t], x: a, y: b, button: 'left', buttons: 1, clickCount: 1 }); await ev('d', x, y); for (let i = 1; i <= steps; i++) { await ev('m', x + dx * Math.sin(i / steps * 6.28), y + dy * Math.sin(i / steps * 6.28)); await sleep(ms / steps); } await ev('u', x, y); },
        async pinch(x, y, a, b) { await cmd('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x - a, y, id: 1 }, { x: x + a, y, id: 2 }] }); for (let i = 1; i <= 8; i++) { const d = a + (b - a) * i / 8; await cmd('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x - d, y, id: 1 }, { x: x + d, y, id: 2 }] }); } await cmd('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); },
        async wheel(x, y, deltaY) { await cmd('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY }); },
        async shot(file) { const { data } = await cmd('Page.captureScreenshot', { format: 'png' }); writeFileSync(file, Buffer.from(data, 'base64')); },
        close: () => send('Target.closeTarget', { targetId }) };
      return p;
    },
    async close() { await send('Browser.close').catch(() => {}); await sleep(400); try { rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); } catch {} },
  };
}
