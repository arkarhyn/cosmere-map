// Draws the map and handles pan, zoom and taps. Gets gate.view() output only.
const NS = 'http://www.w3.org/2000/svg';
const el = (n, a = {}, kids = []) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); e.append(...kids); return e; };
const SHAPE = {
  shard: 'M0-11 8 0 0 11-8 0z', magic: 'M0-13 3-3 13 0 3 3 0 13-3 3-13 0-3-3z', place: 'M-9-5 0-11 9-5 9 5 0 11-9 5z',
  person: 'M-8 0a8 8 0 1 0 16 0a8 8 0 1 0-16 0z', open: 'M-9 0a9 9 0 1 0 18 0a9 9 0 1 0-18 0zM-4 0a4 4 0 1 1 8 0a4 4 0 1 1-8 0z',
};
const KMIN = 0.12, KMAX = 3.2, RINGS = [135, 225, 315];

export function createMap(svg, on) {
  const root = el('g'), dust = el('g', { class: 'dust' }), pools = el('g'), worlds = el('g'), lines = el('g'), nodes = el('g'), fx = el('g');
  const defs = el('defs');
  svg.append(defs, el('defs', {}, [el('radialGradient', { id: 'flash' }, [[0, 0.95], [0.4, 0.45], [1, 0]].map(([o, a]) => el('stop', { offset: o, 'stop-color': '#fff0c4', 'stop-opacity': a })))]), root); root.append(dust, pools, worlds, lines, nodes, fx);
  // decorative dust: fixed, unrelated to the data
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const [op, r] of [[0.5, 1.1], [0.28, 1.6], [0.7, 0.8]]) { let d = ''; for (let i = 0; i < 260; i++) { const x = rnd() * 4200 - 1650, y = rnd() * 3200 - 1550; d += `M${x.toFixed(0)} ${y.toFixed(0)}h.01`; } dust.append(el('path', { d, 'stroke-width': r * 2, opacity: op })); }

  let cam = { x: 0, y: 0, k: 0.6 }, items = [], labels = [], anim = 0, picked = null, joining = null, inset = () => ({ l: 0, t: 0, r: 0, b: 0 });
  const size = () => ({ w: svg.clientWidth, h: svg.clientHeight });
  const free = () => { const { w, h } = size(), i = inset(); return { x: i.l, y: i.t, w: Math.max(80, w - i.l - i.r), h: Math.max(80, h - i.t - i.b) }; };
  function paint(scale = true) {
    root.setAttribute('transform', `translate(${cam.x} ${cam.y}) scale(${cam.k})`);
    if (scale) { for (const i of items) i.g.setAttribute('transform', `translate(${i.x} ${i.y}) scale(${1 / cam.k})`); declutter(); }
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
  function fit(ms = 520) {
    const pts = items.filter(i => i.kind !== 'theory' || items.length < 2);
    const f = free(); if (!pts.length) return fly({ k: 0.6, x: f.x + f.w / 2, y: f.y + f.h / 2 }, ms);
    const xs = pts.map(p => p.x), ys = pts.map(p => p.y), x0 = Math.min(...xs) - 90, x1 = Math.max(...xs) + 90, y0 = Math.min(...ys) - 80, y1 = Math.max(...ys) + 80;
    const k = clampK(Math.min(f.w / (x1 - x0), f.h / (y1 - y0), 1.4));
    fly({ k, x: f.x + f.w / 2 - (x0 + x1) / 2 * k, y: f.y + f.h / 2 - (y0 + y1) / 2 * k }, ms);
  }
  // Labels keep one size on screen. Where two would collide, the less important one steps aside until you zoom in.
  function declutter() {
    const { w: W } = size(), stars = items.filter(i => i.kind !== 'place').map(i => ({ id: i.id, x: i.x * cam.k - 11, y: i.y * cam.k - 11, w: 22, h: 22 })), taken = [];
    const hits = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
    const far = cam.k < 0.5; svg.classList.toggle('far', far); // zoomed right out, places drop their book line
    for (const l of labels) { l.w = far ? l.w1 : l.w2; l.h = l.sub && !far ? 34 : 18; }
    for (const l of labels.sort((a, b) => b.rank() - a.rank())) {
      const sx = l.x * cam.k, sy = l.y * cam.k; let ok = false;
      if (l.id && l.id === picked) { l.t.classList.add('off'); continue; } // its card is open and carries the title
      const left = sx - l.w / 2 + cam.x, onScreen = sx + cam.x > 0 && sx + cam.x < W; if (l.id && onScreen && (left < 2 || left + l.w > W - 2)) { l.t.classList.add('off'); continue; }
      for (const dy of l.offsets) { const box = { x: sx - l.w / 2 - 4, y: sy + dy - 13, w: l.w + 8, h: l.h }; if (!taken.some(t => hits(t, box)) && !stars.some(t => t.id !== l.id && hits(t, box))) { taken.push(box); l.t.setAttribute('y', dy); ok = true; break; } }
      if (!ok && !l.id) { l.t.setAttribute('y', l.offsets[0]); taken.push({ x: sx - l.w / 2 - 4, y: sy + l.offsets[0] - 13, w: l.w + 8, h: l.h }); ok = true; } // places are always named
      l.t.classList.toggle('off', !ok);
    }
  }
  function label(x, y, text, cls, offsets, rank, g, sub, id) {
    const t = el('text', { class: cls, 'text-anchor': 'middle' }); t.append(el('tspan', { x: 0 }, [text])); if (sub) t.append(el('tspan', { x: 0, dy: 16, class: 'sub' }, [sub]));
    g.append(t); labels.push({ x, y, t, id, sub: !!sub, w1: t.firstChild.getComputedTextLength() + 4, w2: Math.max(...[...t.children].map(c => c.getComputedTextLength())) + 4, offsets, rank });
  }
  function draw(view, theories) {
    for (const g of [defs, pools, worlds, lines, nodes]) g.replaceChildren(); items = []; labels = [];
    const hue = new Map(view.places.map(p => [p.id, p.hue])), at = new Map();
    for (const p of view.places) {
      defs.append(el('radialGradient', { id: 'g' + p.id }, [el('stop', { offset: 0, 'stop-color': `hsl(${p.hue} 70% 60%)`, 'stop-opacity': 0.34 }), el('stop', { offset: 0.55, 'stop-color': `hsl(${p.hue} 70% 45%)`, 'stop-opacity': 0.1 }), el('stop', { offset: 1, 'stop-color': `hsl(${p.hue} 70% 40%)`, 'stop-opacity': 0 })]),
        el('radialGradient', { id: 'd' + p.id, cx: 0.35, cy: 0.3 }, [el('stop', { offset: 0, 'stop-color': `hsl(${p.hue} 65% 72%)` }), el('stop', { offset: 1, 'stop-color': `hsl(${p.hue} 55% 22%)` })]));
      const g = el('g', { transform: `translate(${p.x} ${p.y})`, class: 'place' });
      g.append(el('circle', { r: 260, fill: `url(#g${p.id})` }));
      for (const r of RINGS) g.append(el('circle', { r, class: 'ring', stroke: `hsl(${p.hue} 45% 55%)` }));
      g.append(p.kind === 'world' ? el('circle', { r: 44, fill: `url(#d${p.id})` }) : el('path', { d: 'M-52 0Q0-46 52 0Q0 46-52 0z', fill: `url(#d${p.id})`, opacity: 0.75 }));
      worlds.append(g);
      const lg = el('g', { class: 'plabel' }); worlds.append(lg); items.push({ kind: 'place', id: p.id, x: p.x, y: p.y, g: lg });
      label(p.x, p.y, p.name || 'Unnamed place', 'world', [5, 66, -62, 92, -90], () => 9, lg, p.works.join(' · '));
    }
    for (const f of view.found) at.set(f.id, f);
    for (const f of view.found) pools.append(el('circle', { cx: f.x, cy: f.y, r: 150, fill: `url(#g${f.place})`, class: 'pool' }));
    for (const t of view.threads) {
      const a = at.get(t.a), b = at.get(t.b), mx = (a.x + b.x) / 2 - (b.y - a.y) * 0.13, my = (a.y + b.y) / 2 + (b.x - a.x) * 0.13;
      lines.append(el('path', { d: `M${a.x} ${a.y}Q${mx} ${my} ${b.x} ${b.y}`, class: 'thread', 'data-t': t.id }));
    }
    const node = (o, kind, name, kids) => {
      const g = el('g', { class: `node ${kind}`, role: 'button', tabindex: 0, 'aria-label': name, 'data-id': o.id }, [el('circle', { r: 23, class: 'hit' }), ...kids]);
      g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); on.pick(kind, o.id); } });
      nodes.append(g); items.push({ kind, id: o.id, x: o.x, y: o.y, g }); return g;
    };
    for (const f of view.glows) node(f, 'glow', 'Something to find', [el('circle', { r: 17, class: 'halo' }), el('circle', { r: 4.5, class: 'core' })]);
    for (const f of view.found) {
      const g = node(f, 'fact', f.title, [el('path', { d: SHAPE[f.kind] || SHAPE.person, class: 'star', 'fill-rule': 'evenodd', style: `--h:${hue.get(f.place) ?? 45}` })]);
      label(f.x, f.y, f.title, 'fact', [29, -19], () => 3 + f.t / 1e13, g, null, f.id);
    }
    for (const t of theories) node(t, 'theory', 'Your theory: ' + t.text, [el('path', { d: 'M-1 12V-12H11L7-6.500 11-1H1V12z', class: 'flag' })]);
    mark(); paint();
  }
  function mark() { for (const i of items) { i.g.classList.toggle('picked', i.id === picked); i.g.classList.toggle('joining', i.id === joining); } svg.classList.toggle('join', !!joining); }
  function burst(x, y) {
    const g = el('g', { transform: `translate(${x} ${y})`, class: 'burst' }, [el('circle', { r: 150, class: 'flash' }), el('circle', { r: 60, class: 'wave' }), el('circle', { r: 110, class: 'wave w2' })]);
    fx.append(g); setTimeout(() => g.remove(), 1500);
  }
  function ping(ids) { for (const i of items) if (ids.includes(i.id)) { i.g.classList.remove('ping'); void i.g.getBoundingClientRect(); i.g.classList.add('ping'); setTimeout(() => i.g.classList.remove('ping'), 2600); } }
  function drawThread(id) { const p = lines.querySelector(`[data-t="${id}"]`); if (!p) return; const n = p.getTotalLength(); p.style.setProperty('--n', n); p.classList.add('fresh'); setTimeout(() => p.classList.remove('fresh'), 1800); }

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
    const near = items.filter(i => i.kind !== 'place').map(i => ({ i, d: Math.hypot(i.x * cam.k + cam.x - p.x, i.y * cam.k + cam.y - p.y) })).sort((a, b) => a.d - b.d);
    if (!near.length || near[0].d > 28) return on.pick(null);
    if (near[1] && near[1].d - near[0].d < 7 && cam.k < 1.2) return zoomAt(p.x, p.y, 1.9, 350); // too close to call: go in
    on.pick(near[0].i.kind, near[0].i.id);
  }
  return {
    draw, fit, focus, burst, ping, drawThread, zoom: f => { const a = free(); zoomAt(a.x + a.w / 2, a.y + a.h / 2, f, 220); },
    pick(id) { picked = id; mark(); declutter(); }, join(id) { joining = id; mark(); },
    screen: id => { const i = items.find(o => o.id === id); return i && { x: i.x * cam.k + cam.x, y: i.y * cam.k + cam.y }; },
    centre: () => { const f = free(); return { x: Math.round((f.x + f.w / 2 - cam.x) / cam.k), y: Math.round((f.y + f.h / 2 - cam.y) / cam.k) }; },
    get cam() { return cam; }, set cam(c) { cam = { ...c }; paint(); }, set inset(f) { inset = f; }, free,
  };
}
