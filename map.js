// Draws the map and handles pan, zoom and taps. Gets gate.view() output only.
const NS = 'http://www.w3.org/2000/svg';
const el = (n, a = {}, kids = []) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); e.append(...kids); return e; };
const SHAPE = {
  shard: 'M0-11 8 0 0 11-8 0z', magic: 'M0-13 3-3 13 0 3 3 0 13-3 3-13 0-3-3z', place: 'M-9-5 0-11 9-5 9 5 0 11-9 5z',
  person: 'M-8 0a8 8 0 1 0 16 0a8 8 0 1 0-16 0z', open: 'M-9 0a9 9 0 1 0 18 0a9 9 0 1 0-18 0zM-4 0a4 4 0 1 1 8 0a4 4 0 1 1-8 0z',
};
const KMIN = 0.05, KMAX = 3.2, RINGS = [135, 225, 315], APART = 46, FAR = 0.3; // no two targets closer than APART pixels
// Splits a name into short lines of about the same length.
export function lines(text, max) { const n = Math.ceil(text.length / max); if (n < 2) return [text]; const out = [], words = text.split(' '), want = text.length / n; let cur = ''; for (const w of words) { if (cur && out.length < n - 1 && (cur + ' ' + w).length > want + w.length / 2) { out.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w; } return [...out, cur]; }

export const OUTSIDE = { author: 'author said, outside the books', theory: 'fan theory' };
export function createMap(svg, on) {
  const root = el('g'), dust = el('g', { class: 'dust' }), pools = el('g'), worlds = el('g'), threads = el('g'), dots = el('g', { class: 'dots' }), groups = el('g'), nodes = el('g'), names = el('g'), fx = el('g');
  const defs = el('defs');
  svg.append(defs, el('defs', {}, [el('radialGradient', { id: 'flash' }, [[0, 0.95], [0.4, 0.45], [1, 0]].map(([o, a]) => el('stop', { offset: o, 'stop-color': '#fff0c4', 'stop-opacity': a })))]), root); root.append(dust, pools, threads, dots, worlds, groups, nodes, names, fx);
  // decorative dust: fixed, unrelated to the data
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const [op, r] of [[0.5, 1.1], [0.28, 1.6], [0.7, 0.8]]) { let d = ''; for (let i = 0; i < 900; i++) { const x = rnd() * 5600 - 2800, y = rnd() * 7400 - 3700; d += `M${x.toFixed(0)} ${y.toFixed(0)}h.01`; } dust.append(el('path', { d, 'stroke-width': r * 2, opacity: op })); }

  let cam = { x: 0, y: 0, k: 0.6 }, items = [], labels = [], anim = 0, picked = null, joining = null, inset = () => ({ l: 0, t: 0, r: 0, b: 0 });
  const size = () => ({ w: svg.clientWidth, h: svg.clientHeight });
  const free = () => { const { w, h } = size(), i = inset(); return { x: i.l, y: i.t, w: Math.max(80, w - i.l - i.r), h: Math.max(80, h - i.t - i.b) }; };
  function paint(scale = true) {
    root.setAttribute('transform', `translate(${cam.x} ${cam.y}) scale(${cam.k})`);
    if (scale) { gather(); for (const i of items) if (!i.hid) i.g.setAttribute('transform', `translate(${i.x} ${i.y}) scale(${1 / cam.k})`); declutter(); }
    on.camera?.();
  }
  function fly(to, ms = 520) {
    cancelAnimationFrame(anim);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) ms = 0;
    const from = { ...cam }, t0 = performance.now();
    const step = t => { const p = ms ? Math.min(1, (t - t0) / ms) : 1, e = 1 - (1 - p) ** 3;
      cam = { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, k: from.k + (to.k - from.k) * e }; paint(from.k !== to.k || p === 1); if (p < 1) anim = requestAnimationFrame(step); else on.moved?.(cam); };
    if (ms) anim = requestAnimationFrame(step); else step(t0);
  }
  const clampK = k => Math.min(KMAX, Math.max(KMIN, k));
  function zoomAt(sx, sy, f, ms) { const k = clampK(cam.k * f), r = k / cam.k, to = { k, x: sx - (sx - cam.x) * r, y: sy - (sy - cam.y) * r }; if (ms) fly(to, ms); else { cancelAnimationFrame(anim); cam = to; paint(); on.moved?.(cam); } }
  function focus(x, y, k = Math.max(cam.k, 0.85), fx0 = 0.5) { const f = free(); fly({ k, x: f.x + f.w * fx0 - x * k, y: f.y + f.h * 0.5 - y * k }); }
  const bounds = pts => { const xs = pts.map(p => p.x), ys = pts.map(p => p.y); return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }; };
  // Stars that would sit under one fingertip are drawn as a single numbered cluster until you zoom in.
  // Which ones only depends on the zoom and on what is already visible.
  let packs = [], packed = '';
  function gather() {
    const D = APART / cam.k, grid = new Map(), cell = (x, y) => Math.floor(x / D) + ',' + Math.floor(y / D), all = []; packs = [];
    for (const i of items) { if (i.kind === 'place') continue; const cx = Math.floor(i.x / D), cy = Math.floor(i.y / D); let home = null, near = D;
      for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const s of grid.get((cx + a) + ',' + (cy + b)) || []) { const d = Math.hypot(s.x - i.x, s.y - i.y); if (d < near) { near = d; home = s; } }
      if (home) home.list.push(i); else { const s = { x: i.x, y: i.y, list: [i] }, c = cell(i.x, i.y); if (!grid.has(c)) grid.set(c, []); grid.get(c).push(s); all.push(s); } }
    for (const s of all) { const many = s.list.length > 1; for (const i of s.list) if (i.hid !== many) { i.hid = many; i.g.classList.toggle('packed', many); } if (many) packs.push(s); }
    const now = packs.map(s => s.list[0].id + ':' + s.list.length).join();
    if (now !== packed) { packed = now; groups.replaceChildren(...packs.map(s => { const n = s.list.length, g = el('g', { class: 'node pack' + (s.list.some(i => i.kind === 'glow') ? ' lively' : ''), role: 'button', tabindex: 0, 'aria-label': `${n} stars close together. Zoom in.` }, [el('circle', { r: 23, class: 'hit' }), el('circle', { r: 17, class: 'halo' }), el('circle', { r: 13, class: 'coin' }), el('text', { class: 'n', 'text-anchor': 'middle', y: 4.5 }, [String(n)])]); g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(s); } }); return g; })); }
    packs.forEach((s, i) => groups.children[i].setAttribute('transform', `translate(${s.x} ${s.y}) scale(${1 / cam.k})`));
  }
  function open(s) { const f = free(), b = bounds(s.list), k = clampK(Math.max(cam.k * 1.7, Math.min(1.1, (f.w - 140) / (b.x1 - b.x0 + 1), (f.h - 140) / (b.y1 - b.y0 + 1)))); fly({ k, x: f.x + f.w / 2 - (b.x0 + b.x1) / 2 * k, y: f.y + f.h / 2 - (b.y0 + b.y1) / 2 * k }); }
  function fit(ms = 520) {
    const pts = items.filter(i => i.kind !== 'theory' || items.length < 2);
    const f = free(); if (!pts.length) return fly({ k: 0.6, x: f.x + f.w / 2, y: f.y + f.h / 2 }, ms);
    const { x0, x1, y0, y1 } = bounds(pts), k = clampK(Math.min((f.w - 96) / (x1 - x0 + 1), (f.h - 84) / (y1 - y0 + 1), f.w / (x1 - x0 + 180), f.h / (y1 - y0 + 160), 1.4)); // room at the edge for names
    fly({ k, x: f.x + f.w / 2 - (x0 + x1) / 2 * k, y: f.y + f.h / 2 - (y0 + y1) / 2 * k }, ms);
  }
  // Labels keep one size on screen. Where two would collide, the less important one steps aside until you zoom in.
  function declutter() {
    const { w: W, h: H } = size(), k = cam.k, far = k < FAR, taken = [], stars = []; svg.classList.toggle('far', far); // zoomed right out, places use a small name and drop their book line
    const seen = (x, y) => { const sx = x * k + cam.x, sy = y * k + cam.y; return sx > -160 && sx < W + 160 && sy > -120 && sy < H + 120; };
    for (const i of items) if (i.kind !== 'place' && !i.hid && seen(i.x, i.y)) stars.push({ id: i.id, x: i.x * k - 11, y: i.y * k - 11, w: 22, h: 22 });
    for (const s of packs) if (seen(s.x, s.y)) stars.push({ id: '#', x: s.x * k - 15, y: s.y * k - 15, w: 30, h: 30 });
    const hits = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h, clear = (box, id) => !taken.some(t => hits(t, box)) && !(id !== undefined && stars.some(t => t.id !== id && hits(t, box)));
    for (const l of labels) {
      const sx = l.x * k, sy = l.y * k, box = dy => ({ x: sx - l.w / 2 - 4, y: sy + dy - l.up, w: l.w + 8, h: l.h }); let dy = null;
      const hide = l.item ? l.item.hid || l.id === picked : l.far !== far; // an open card carries its star's title
      if (!hide && seen(l.x, l.y)) {
        const left = sx - l.w / 2 + cam.x, on = sx + cam.x > 0 && sx + cam.x < W;
        if (!(l.item && on && (left < 2 || left + l.w > W - 2))) { dy = l.offsets.find(o => clear(box(o), l.item ? l.id : null)) ?? null; if (dy === null && !l.item) dy = l.offsets.find(o => clear(box(o))) ?? null; } // a place would rather cover a star than go unnamed
      }
      if (dy !== null) { taken.push(box(dy)); if (l.dy !== dy) { l.dy = dy; l.t.setAttribute('y', dy); } }
      l.t.classList.toggle('off', dy === null);
    }
  }
  function label(x, y, rows, cls, gap, up, offsets, rank, g, extra = {}) {
    const t = el('text', { class: cls, 'text-anchor': 'middle' }); rows.forEach((s, i) => t.append(el('tspan', { x: 0, ...(i ? { dy: s.gap || gap } : {}), ...(s.cls ? { class: s.cls } : {}) }, [s.text ?? s])));
    g.append(t); labels.push({ x, y, t, w: Math.max(...[...t.children].map(c => c.getComputedTextLength())) + 4, h: up + 5 + (rows.length - 1) * gap, up, offsets: typeof offsets === 'function' ? offsets((rows.length - 1) * gap) : offsets, rank, ...extra });
  }
  function draw(view, theories) {
    for (const g of [defs, pools, worlds, threads, dots, groups, nodes, names]) g.replaceChildren(); items = []; labels = []; packed = '';
    const hue = new Map(view.places.map(p => [p.id, p.hue])), at = new Map();
    for (const p of view.places) {
      defs.append(el('radialGradient', { id: 'g' + p.id }, [el('stop', { offset: 0, 'stop-color': `hsl(${p.hue} 70% 60%)`, 'stop-opacity': 0.34 }), el('stop', { offset: 0.55, 'stop-color': `hsl(${p.hue} 70% 45%)`, 'stop-opacity': 0.1 }), el('stop', { offset: 1, 'stop-color': `hsl(${p.hue} 70% 40%)`, 'stop-opacity': 0 })]),
        el('radialGradient', { id: 'd' + p.id, cx: 0.35, cy: 0.3 }, [el('stop', { offset: 0, 'stop-color': `hsl(${p.hue} 65% 72%)` }), el('stop', { offset: 1, 'stop-color': `hsl(${p.hue} 55% 22%)` })]));
      const g = el('g', { transform: `translate(${p.x} ${p.y})`, class: 'place' });
      g.append(el('circle', { r: 260, fill: `url(#g${p.id})` }));
      for (const r of RINGS) g.append(el('circle', { r, class: 'ring', stroke: `hsl(${p.hue} 45% 55%)` }));
      g.append(p.kind === 'world' ? el('circle', { r: 44, fill: `url(#d${p.id})` }) : el('path', { d: 'M-52 0Q0-46 52 0Q0 46-52 0z', fill: `url(#d${p.id})`, opacity: 0.75 }));
      worlds.append(g);
      const lg = el('g', { class: 'plabel' }); names.append(lg); items.push({ kind: 'place', id: p.id, x: p.x, y: p.y, g: lg });
      const name = p.name || 'Unnamed place', books = p.works.length > 2 ? [...p.works.slice(0, 2), `${p.works.length - 2} more`] : p.works, sub = [p.system?.name, books.join(' · ')].filter(Boolean).map(text => ({ text, cls: 'sub', gap: 16 }));
      label(p.x, p.y, [...lines(name, 22), ...sub], 'world', 19, 15, h => [5, 68, -58 - h, 92, -84 - h], 9, lg, { far: false });
      label(p.x, p.y, lines(name, 13), 'world small', 14, 12, h => [5, ...[14, 20, 26, 32, 38, 44, 50, 58, 66].flatMap(d => [d + 4, -d - h]), 5], 9, lg, { far: true });
    }
    for (const f of view.found) at.set(f.id, f);
    const crowd = new Map(); for (const f of view.found) crowd.set(f.place, (crowd.get(f.place) || 0) + 1);
    svg.classList.toggle('woven', view.threads.length > 12); // many threads: only the picked star's stay bright
    for (const f of view.found) pools.append(el('circle', { cx: f.x, cy: f.y, r: 150, fill: `url(#g${f.place})`, class: 'pool', opacity: Math.min(0.8, 2.6 / Math.sqrt(crowd.get(f.place))).toFixed(2) }));
    for (const t of view.threads) {
      const a = at.get(t.a), b = at.get(t.b), mx = (a.x + b.x) / 2 - (b.y - a.y) * 0.13, my = (a.y + b.y) / 2 + (b.x - a.x) * 0.13;
      threads.append(el('path', { d: `M${a.x} ${a.y}Q${mx} ${my} ${b.x} ${b.y}`, class: 'thread', 'data-t': t.id, 'data-a': t.a, 'data-b': t.b }));
    }
    const tagOf = f => OUTSIDE[f.cls] ? `, ${OUTSIDE[f.cls]}` : '';
    const node = (o, cls, name, kids) => {
      const kind = cls.split(' ')[0], g = el('g', { class: `node ${cls}`, role: 'button', tabindex: 0, 'aria-label': name, 'data-id': o.id }, [el('circle', { r: 23, class: 'hit' }), ...kids]);
      g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); on.pick(kind, o.id); } });
      nodes.append(g); const item = { kind, id: o.id, x: o.x, y: o.y, g, hid: false }; items.push(item); return item;
    };
    const sky = (l, cls) => l.length && dots.append(el('path', { class: cls, d: l.map(o => `M${o.x} ${o.y}h.01`).join('') })); sky(view.glows, 'dim'); sky(view.found, 'lit');
    for (const f of view.glows) node(f, 'glow' + (f.cls === 'book' ? '' : ' extra'), 'Something to find' + tagOf(f), [el('circle', { r: 17, class: 'halo' }), el('circle', { r: 4.5, class: 'core' })]);
    for (const f of view.found) {
      const item = node(f, 'fact' + (f.cls === 'book' ? '' : ' extra'), f.title + tagOf(f), [el('path', { d: SHAPE[f.kind] || SHAPE.person, class: 'star', 'fill-rule': 'evenodd', style: `--h:${hue.get(f.place) ?? 45}` })]);
      label(f.x, f.y, [...lines(f.title, 22), ...(OUTSIDE[f.cls] ? [{ text: OUTSIDE[f.cls], cls: 'sub' }] : [])], 'fact', 15, 12, h => [29, -19 - h], 3 + f.t / 1e13, item.g, { id: f.id, item });
    }
    for (const t of theories) node(t, 'theory', 'Your theory: ' + t.text, [el('path', { d: 'M-1 12V-12H11L7-6.500 11-1H1V12z', class: 'flag' })]);
    labels.sort((a, b) => b.rank - a.rank); mark(); paint();
  }
  function mark() { for (const i of items) { i.g.classList.toggle('picked', i.id === picked && i.kind !== 'place'); i.g.classList.toggle('joining', i.id === joining); } svg.classList.toggle('join', !!joining); for (const t of threads.children) t.classList.toggle('hot', t.dataset.a === picked || t.dataset.b === picked || t.dataset.t === picked); }
  function burst(x, y) {
    const g = el('g', { transform: `translate(${x} ${y})`, class: 'burst' }, [el('circle', { r: 150, class: 'flash' }), el('circle', { r: 60, class: 'wave' }), el('circle', { r: 110, class: 'wave w2' })]);
    fx.append(g); setTimeout(() => g.remove(), 1500);
  }
  function ping(ids) { for (const i of items) if (ids.includes(i.id)) { i.g.classList.remove('ping'); void i.g.getBoundingClientRect(); i.g.classList.add('ping'); setTimeout(() => i.g.classList.remove('ping'), 2600); } }
  function drawThread(id) { const p = threads.querySelector(`[data-t="${id}"]`); if (!p) return; const n = p.getTotalLength(); p.style.setProperty('--n', n); p.classList.add('fresh'); setTimeout(() => p.classList.remove('fresh'), 1800); }

  // pointers: one drags, two pinch, a still one taps
  const pts = new Map(); let start = null, moved = false;
  const local = e => { const r = svg.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  svg.addEventListener('pointerdown', e => { if (e.button) return; cancelAnimationFrame(anim); svg.setPointerCapture(e.pointerId); pts.set(e.pointerId, local(e)); if (pts.size === 1) { start = local(e); moved = false; } else moved = true; });
  svg.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return;
    const was = pts.get(e.pointerId), now = local(e);
    if (pts.size === 1) {
      if (!moved && Math.hypot(now.x - start.x, now.y - start.y) < 7) return;
      moved = true; cam = { ...cam, x: cam.x + now.x - was.x, y: cam.y + now.y - was.y }; pts.set(e.pointerId, now); paint(false);
    } else if (pts.size === 2) {
      const o = [...pts].find(([id]) => id !== e.pointerId)[1], d0 = Math.hypot(was.x - o.x, was.y - o.y) || 1, d1 = Math.hypot(now.x - o.x, now.y - o.y);
      const k = clampK(cam.k * d1 / d0), r = k / cam.k, m0 = { x: (was.x + o.x) / 2, y: (was.y + o.y) / 2 }, m1 = { x: (now.x + o.x) / 2, y: (now.y + o.y) / 2 };
      cam = { k, x: m1.x - (m0.x - cam.x) * r, y: m1.y - (m0.y - cam.y) * r }; pts.set(e.pointerId, now); paint();
    }
  });
  const up = e => { if (!pts.delete(e.pointerId)) return; if (!pts.size) { if (moved) { declutter(); on.moved?.(cam); } else if (e.type === 'pointerup') tap(local(e)); } };
  svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
  svg.addEventListener('wheel', e => { e.preventDefault(); const p = local(e); zoomAt(p.x, p.y, Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016))); }, { passive: false });
  function tap(p) {
    const near = [...items.filter(i => i.kind !== 'place' && !i.hid), ...packs].map(i => ({ i, d: Math.hypot(i.x * cam.k + cam.x - p.x, i.y * cam.k + cam.y - p.y) })).sort((a, b) => a.d - b.d);
    if (!near.length || near[0].d > 28) return on.pick(null);
    if (near[0].i.list) return open(near[0].i);
    on.pick(near[0].i.kind, near[0].i.id);
  }
  return {
    draw, fit, focus, burst, ping, drawThread, zoom: f => { const a = free(); zoomAt(a.x + a.w / 2, a.y + a.h / 2, f, 220); },
    pick(id) { picked = id; mark(); declutter(); }, join(id) { joining = id; mark(); },
    screen: id => { const i = items.find(o => o.id === id); return i && { x: i.x * cam.k + cam.x, y: i.y * cam.k + cam.y }; },
    at: (x, y, k) => { const f = free(); cancelAnimationFrame(anim); cam = { k, x: f.x + f.w / 2 - x * k, y: f.y + f.h / 2 - y * k }; paint(); }, centre: () => { const f = free(); return { x: Math.round((f.x + f.w / 2 - cam.x) / cam.k), y: Math.round((f.y + f.h / 2 - cam.y) / cam.k) }; },
    get cam() { return cam; }, set cam(c) { cam = { ...c }; paint(); }, set inset(f) { inset = f; }, free,
  };
}
