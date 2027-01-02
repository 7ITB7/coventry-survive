// Travel: drive (rail-guided in the right-hand lane), walk, fly, routes, tours, explored streets, saved position.
// default export create(app) -> travel. See out/NOTES_travel-ui.md for the API.
import { Nav, F, wrap, clamp } from './nav.js';
const MPH = 0.44704, EYE = 1.42, WALK_EYE = 1.66, LS = 'coventry3d.v1', D2R = Math.PI / 180;
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const ease = t => t * t * (3 - 2 * t);

export function readStore() { try { return JSON.parse(localStorage.getItem(LS)) || {}; } catch { return {}; } }
export function writeStore(patch) { try { localStorage.setItem(LS, JSON.stringify(Object.assign(readStore(), patch))); } catch { /* storage may be blocked in a sandboxed frame */ } }

import { inside as inLine, pull as pullIn } from './game/line.js';
export default function create(app) {
  const cam = app.ctx.camera, g = app.roads, el = app.ctx.renderer?.domElement || document.getElementById('gl');
  const nav = g instanceof Nav ? g : new Nav(g.json || g, g.x ? g : g.bin);
  const H = (x, z) => { const h = app.height ? app.height(x, z) : app.ctx.height(x, z); return h == null || h !== h ? null : h; };
  nav.setBulbs(app.world?.bulbs); if (!app.world?.bulbs && typeof fetch === 'function' && app.ctx.base) fetch(app.ctx.base + 'world/bulbs.json').then(r => r.ok ? r.json() : null).then(b => b && nav.setBulbs(b)).catch(() => { });
  const ls = {}, on = (e, f) => { (ls[e] ||= []).push(f); return () => { ls[e] = ls[e].filter(q => q !== f); }; };
  const emit = (e, d) => { for (const f of ls[e] || []) f(d); app.emit?.('travel:' + e, d); };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const store = readStore(); if (store.hash === nav.hash && store.seen) nav.load(store.seen);

  const state = { mode: 'drive', x: 0, y: 0, z: 0, heading: 0, pitch: 0, speed: 0, seg: -1, street: '', ref: '', cross: null, choices: null, going: false, plan: null, eta: 0, surface: 0, altitude: 0, onRoad: false, moving: false };
  const look = { yaw: 0, pitch: 0, ty: 0, tp: 0, held: 0, zoom: 1, tz: 1, gaze: null, sx: 1, sy: 1 }; // offsets from the direction of travel
  const inp = { jx: 0, jy: 0, up: 0, run: false, keys: new Set(), hold: false };
  let target = clamp(store.mph || 30, 4, 60) * MPH, blend = null, tick = 0, saveT = 0, fov = 0, lastSaved = 0;

  // ---------------------------------------------------------------- drive
  const D = { lanes: [], path: null, s: 0, v: 0, ox: 0, oz: 0, ut: null, y: 0, yaw: 0, pitch: 0, opts: [] };
  const trail = new Map(); // how often each stretch was driven lately
  let plan = null; // {kind:'route'|'tour'|'explore', lanes, k, to, stop, name}
  const laneNow = () => D.path ? D.lanes[D.path.leg[Math.min(D.path.n - 1, Math.round(D.s * 2))]] : D.lanes[0];
  const legNow = () => D.path ? D.path.leg[Math.min(D.path.n - 1, Math.round(D.s * 2))] : 0;
  const dNow = () => D.path.d[Math.min(D.path.n - 1, Math.round(D.s * 2))];
  const fromLane = l => ({ s: l >> 1, dir: l & 1, d: l & 1 ? nav.len[l >> 1] : 0, noTurn: true });

  function planNext(l) { // onward lane wanted by the active plan; undefined = no opinion, -1 = stop on this lane
    if (!plan) return undefined;
    if (plan.kind === 'explore') {
      nav.planned = new Set(D.lanes.map(q => q >> 1));
      if (plan.q?.length) { const i = plan.q.indexOf(l); if (i >= 0 && i + 1 < plan.q.length) { plan.end = undefined; return plan.q[i + 1]; } }
      plan.q = null;
      const o = nav.options(l).filter(q => nav.street[q.l >> 1] && !nav.planned.has(q.l >> 1) && nav.unseen(q.l >> 1) > .12), b = nav.best(o); if (b) { plan.end = undefined; return b.l; }
      const f = nav.frontier(fromLane(l)); if (f && f.lanes.length > 1) { plan.q = f.lanes; plan.end = undefined; return f.lanes[1]; }
      if (plan.end === undefined) plan.end = l; return undefined; // nothing new beyond this lane
    }
    let i = plan.lanes.indexOf(l, 0);
    if (i < 0) { const r = nav.route(fromLane(l), plan.to); if (!r) { setPlan(null); emit('notice', 'No road leads there from here.'); return undefined; } plan.lanes = r.lanes; plan.stop = r.stop; i = 0; }
    return i === plan.lanes.length - 1 ? -1 : plan.lanes[i + 1];
  }
  function extend() {
    const need = 220 + D.v * 12; let total = -D.s, guard = 0; for (const l of D.lanes) total += nav.len[l >> 1]; if (D.ut) total -= 2 * (nav.len[D.lanes[D.ut.i] >> 1] - D.ut.d);
    let stop = -1;
    for (;;) {
      const l = D.lanes[D.lanes.length - 1], p = planNext(l); if (p === -1) { stop = plan.stop; break; }
      if (total > need || guard++ > 60) break;
      let nx = p; if (nx === undefined) { const o = nav.options(l); for (const q of o) { const s = q.l >> 1; let k = trail.get(s) || 0; for (const m of D.lanes) if (m >> 1 === s) k++; q.score += Math.min(180, 60 * Math.max(0, k - 1)) - (nav.unseen(s) > .5 ? 30 : 0); } const b = nav.best(o); nx = b ? b.l : l ^ 1; } // carry straight on; where the street ends, lean to one not seen yet; never shuttle on the same stretch for long
      D.lanes.push(nx); total += nav.len[nx >> 1];
    }
    return stop;
  }
  function rebuild(place) { // recompute the lane path, keeping the car where it is
    const old = D.path, i = old ? Math.round(D.s * 2) : 0, c0 = old && pose(), px = old ? c0.x : 0, pz = old ? c0.z : 0, ph = old ? old.h[Math.min(i, old.n - 1)] : 0;
    if (old && !place) { // drop legs well behind us
      let k = legNow(), back = dNow(), keep = k; while (keep > 0 && back < 45) { keep--; back += nav.len[D.lanes[keep] >> 1]; }
      if (keep > 0) { D.lanes.splice(0, keep); if (D.ut) { D.ut.i -= keep; if (D.ut.i < 0) D.ut = null; } D.s = back; }
    }
    const stop = extend(); D.path = nav.path(D.lanes, stop, D.ut); const p = D.path;
    if (place) { let b = 0; for (let k = 0; k < p.n && p.leg[k] === 0; k++) if (p.d[k] <= place.d) b = k; D.s = b / 2; }
    else if (old) { let bi = 0, bc = 1e9; for (let k = 0; k < p.n; k++) { const c = (p.x[k] - px) ** 2 + (p.z[k] - pz) ** 2 + (1 - Math.cos(p.h[k] - ph)) * 60 + (p.leg[k] > 2 ? 9 : 0); if (c < bc) { bc = c; bi = k; } } let near = 1e9; for (let k = Math.max(0, bi - 4), b = bi; k <= Math.min(p.n - 1, b + 4); k++) { const c = (p.x[k] - px) ** 2 + (p.z[k] - pz) ** 2; if (c < near) { near = c; bi = k; } } const m = clamp(bi, 1, p.n - 2), ex = p.x[m + 1] - p.x[m - 1], ez = p.z[m + 1] - p.z[m - 1]; D.s = m / 2 + clamp(((px - p.x[m]) * ex + (pz - p.z[m]) * ez) / (Math.hypot(ex, ez) || 1), -.5, .5); }
    if (old) { const q = pose(); D.ox += px - q.x; D.oz += pz - q.z; if (Math.hypot(D.ox, D.oz) > 6) D.ox = D.oz = 0; }
    D.opts = D.lanes.map(l => nav.options(l)); D.stamp = legNow(); D.last = D.s;
  }
  function placeDrive(s, d, dir) { D.lanes = [s * 2 + dir]; D.path = null; D.ut = null; D.v = 0; D.s = 0; D.ox = D.oz = 0; rebuild({ d: dir ? nav.len[s] - d : d }); const p = pose(); D.y = p.y; D.yaw = p.h; D.pitch = p.g; state.choices = null; }
  function pose() { const p = D.path, f = clamp(D.s * 2, 0, p.n - 1.001), i = f | 0, t = f - i, q = (A, k = i, u = t) => A[k] + (A[Math.min(k + 1, p.n - 1)] - A[k]) * u;
    const a = Math.min(p.n - 1, i + 8), b = Math.max(0, i - 8); return { x: q(p.x), z: q(p.z), y: q(p.y), h: q(p.h), g: Math.atan2(p.y[a] - p.y[b], (a - b) / 2 || 1) }; }
  function uturn() {
    if (state.mode !== 'drive' || !D.path) return; const l = laneNow(), s = l >> 1; if (nav.fl[s] & F.ONEWAY) { emit('notice', 'One-way street, no turning here.'); return; }
    if (D.ut && legNow() <= D.ut.i) return; const d = clamp(dNow() + Math.max(2, D.v * D.v / 6), 1, nav.len[s] - .5), k = legNow(); D.lanes.length = k + 1; D.lanes.push(l ^ 1); D.ut = { i: k, d }; if (plan) plan.q = null;
    rebuild(); if (!state.going) { D.turning = true; } emit('uturn');
  }
  function choose(l) { // take onward lane l at the next decision
    const c = state.choices; if (!c || !c.options.some(o => o.l === l)) return false; const k = c.leg - (c.dropped || 0);
    D.lanes.length = k + 1; D.lanes.push(l); if (D.ut && D.ut.i >= k + 1) D.ut = null; if (plan?.kind === 'explore') plan.q = null;
    rebuild(); findChoices(); emit('chosen', l); return true;
  }
  function findChoices() {
    const p = D.path, k0 = legNow(); let ch = null, cross = null;
    for (let k = k0; k < D.lanes.length; k++) {
      const o = D.opts[k], dist = p.cut[k] / 2 - D.s, nm = nav.label(D.lanes[k] >> 1);
      if (dist <= .5 && k === k0) continue; if (dist > 900) break;
      if (!cross) { if (D.ut && D.ut.i === k) { /* turning round first */ } else if (!o.length) cross = { name: '', dead: nav.fl[D.lanes[k] >> 1] & F.TOWN ? 'Dead end' : 'Turning back, past the town line', dist: dist + 4 }; else { const q = o.find(q => nav.nm[q.l >> 1] >= 0 && nav.label(q.l >> 1) !== nm); if (q) cross = { name: nav.label(q.l >> 1), dist: dist + 5 }; } }
      if (!ch && o.length > 1 && !(D.ut && D.ut.i === k)) { ch = { leg: k, dist, node: nav.end(D.lanes[k]), options: o, taken: D.lanes[k + 1] ?? -1 }; }
      if (ch && cross) break;
    }
    state.cross = cross; const near = ch && ch.dist < Math.max(70, D.v * 8);
    state.choices = near ? ch : null;
  }
  function updateDrive(dt) {
    const p = D.path; if (!p) return; const i = Math.min(p.n - 1, Math.round(D.s * 2));
    const key = inp.keys, wantGo = state.going || inp.hold || key.has('KeyW') || key.has('ArrowUp'), brake = key.has('KeyS') || key.has('ArrowDown');
    if (brake && state.going) go(false);
    const lim = p.v[Math.min(p.n - 1, i + 1)], turning = D.turning && D.ut; let vt = wantGo && !brake ? Math.min(target, Math.max(lim, .5)) : turning ? Math.min(3, lim) : 0;
    if (p.stopI >= 0 && i >= p.stopI) { vt = 0; D.v = Math.min(D.v, .4); if (plan) arrive(); }
    const a = clamp((vt - D.v) * 1.6, vt < .1 ? -4.8 : -3.6, 2.3); D.v = Math.max(0, D.v + a * dt); if (D.v > lim + .6) D.v = Math.max(lim, D.v - 6 * dt); if (vt === 0 && D.v < .06) D.v = 0;
    D.s = Math.min(D.s + D.v * dt, (p.n - 1) / 2);
    const leg = legNow(); if (leg !== D.stamp) { const s = D.lanes[leg] >> 1; trail.set(s, (trail.get(s) || 0) + 1); if (trail.size > 160) for (const [k, n] of trail) { if (n > 1) trail.set(k, n - 1); else trail.delete(k); } } if (turning && leg > D.ut.i && p.d[Math.min(p.n - 1, Math.round(D.s * 2))] > nav.len[D.lanes[leg] >> 1] - D.ut.d + 3) D.turning = false;
    if (leg !== D.stamp || ((p.n - 1) / 2 - D.s < 90 && p.stopI < 0 && D.s > D.last + 25)) rebuild();
    if (plan?.kind === 'explore' && plan.end !== undefined) { const k = D.lanes.lastIndexOf(plan.end); if (k < 0 || legNow() > k || (legNow() === k && nav.unseen(plan.end >> 1) < .2)) { plan.end = undefined; hop(); } }
    const q = pose(), A = D.path, j = clamp(Math.round((D.s + 1.5 + D.v * .28) * 2), 0, A.n - 1);
    D.y = Math.abs(D.y - q.y) > 3 ? q.y : damp(D.y, q.y, 9, dt); { const m = 1.4 * dt; D.yaw += clamp(wrap(A.h[j] - D.yaw) * (1 - Math.exp(-7 * dt)), -m, m); } D.pitch = damp(D.pitch, clamp(q.g, -.2, .2) * .7, 3.5, dt);
    { const e = Math.exp(-2.2 * dt); D.ox *= e; D.oz *= e; q.x += D.ox; q.z += D.oz; } state.x = q.x; state.z = q.z; let y = D.y + EYE; const gy = H(q.x, q.z); if (gy != null) y = Math.max(y, gy + .95); state.y = y; state.speed = D.v;
    const l = laneNow(), s = l >> 1, d = dNow(); state.seg = s; state.surface = nav.json.segs[s][6]; nav.mark(s, l & 1 ? nav.len[s] - d : d); state.onRoad = true;
    state.street = nav.label(s); state.ref = nav.ref(s); state.baseHeading = D.yaw; state.basePitch = D.pitch; findChoices();
    if (plan && plan.kind !== 'explore' && A.stopI >= 0) state.eta = A.stopI / 2 - D.s; else if (plan?.lanes) { let m = -d, k = plan.lanes.indexOf(l); if (k >= 0) { for (; k < plan.lanes.length - 1; k++) m += nav.len[plan.lanes[k] >> 1]; state.eta = m + plan.stop; } }
  }
  function go(v) { const was = state.going; if (state.mode !== 'drive') return; state.going = v; look.gaze = null; if (v) look.tz = 1; if (was !== v) emit('go', v); }

  // ---------------------------------------------------------------- plans
  function setPlan(p) { plan = p; state.plan = p && { kind: p.kind, name: p.name, stops: p.stops?.length, at: p.at }; state.eta = 0; nav.planned = new Set(); emit('plan', state.plan); }
  const here = () => ({ s: laneNow() >> 1, dir: laneNow() & 1, d: laneNow() & 1 ? nav.len[laneNow() >> 1] - dNow() : dNow() });
  function startLanes(r) { // begin following r.lanes from where the car is
    const l = laneNow(), k = legNow(); D.lanes.length = k + 1; D.ut = null; if (r.lanes[0] === (l ^ 1)) { D.ut = { i: k, d: clamp(dNow() + 3, 1, nav.len[l >> 1] - .5) }; D.lanes.push(l ^ 1); } rebuild();
  }
  /** resolve {x,z,street} to a spot on the road facing it */
  function frontage(t) {
    const want = norm(t.street || ''), q = t.front || t; let n = null;
    if (want) n = nav.nearest(q.x, q.z, 320, s => nav.open(s) && norm(nav.name(s)) === want);
    if (!n) n = nav.nearest(q.x, q.z, 900) || nav.nearest(q.x, q.z, 4000); if (!n) return null; if (t.front) { n.right = Math.sin(wrap(Math.atan2(t.x - n.x, -(t.z - n.z)) - n.h)) > 0; n.dist = Math.hypot(t.x - n.x, t.z - n.z); }
    return { s: n.s, d: n.d, dir: n.right || n.dist < 3 ? 0 : 1, look: n.dist > 7 && t.face !== false ? { x: t.x, z: t.z } : null, x: n.x, z: n.z, h: n.h };
  }
  function driveTo(t) {
    if (state.mode !== 'drive') setMode('drive'); const f = frontage(t); if (!f) { emit('notice', 'No road found near there.'); return false; }
    const r = nav.route(here(), { s: f.s, d: f.d }); if (!r) { emit('notice', 'No road leads there from here. Use Go here instead.'); return false; }
    setPlan({ kind: t.kind || 'route', name: t.name || 'there', lanes: r.lanes, stop: r.stop, to: { s: f.s, d: f.d }, look: f.look, t, stops: t.stops, at: t.at, cost: r.cost }); startLanes(r); go(true); return true;
  }
  function arrive() {
    const p = plan; go(false); if (p.look) look.gaze = p.look; emit('arrive', { name: p.name, target: p.t });
    if (p.kind === 'tour' && p.at + 1 < p.stops.length) { setPlan({ ...p, kind: 'pause', until: 6.5 }); plan.lanes = null; D.pathStop = true; } else { setPlan(null); }
    if (!plan || plan.kind === 'pause') { plan = plan && Object.assign(plan, {}); const q = plan; plan = null; rebuild(); plan = q; }
  }
  function tour(places) {
    const L = places.filter(p => { const n = nav.nearest(p.x, p.z, 200); return !!n; }).slice(); if (!L.length) { emit('notice', 'No places to visit yet.'); return; }
    const out = []; let x = state.x, z = state.z; while (L.length) { let b = 0, bd = 1e12; L.forEach((p, i) => { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; b = i; } }); const p = L.splice(b, 1)[0]; out.push(p); x = p.x; z = p.z; }
    tourLeg(out, 0);
  }
  function tourLeg(stops, at) { for (; at < stops.length; at++) if (driveTo({ ...stops[at], kind: 'tour', stops, at })) return; setPlan(null); emit('notice', 'That was the last stop.'); }
  function explore() {
    if (state.mode !== 'drive') setMode('drive'); if (nav.seenM / nav.total > .999) { emit('notice', 'You have already driven every street.'); return; }
    setPlan({ kind: 'explore', name: 'Every street' }); const f = nav.unseen(laneNow() >> 1) > .3 ? null : nav.frontier(here());
    if (f && f.lanes.length > 1) { plan.q = f.lanes; startLanes(f); } else { D.lanes.length = legNow() + 1; D.ut = null; rebuild(); } go(true);
  }
  function hop() { // nothing unexplored is connected: jump to the nearest remaining street
    let b = -1, bd = 1e12, o = {}; for (let s = 0; s < nav.n; s++) if (nav.street[s] && nav.ok[s] && nav.unseen(s) > .12) { nav.at(s, nav.len[s] / 2, o); const d = (o.x - state.x) ** 2 + (o.z - state.z) ** 2; if (d < bd) { bd = d; b = s; } }
    if (b < 0) { go(false); setPlan(null); emit('notice', 'You have driven every street in town.'); emit('complete'); return; }
    nav.at(b, 2, o); emit('teleport', { x: o.x, z: o.z, name: nav.label(b), then: () => { placeDrive(b, 1, 0); setPlan({ kind: 'explore', name: 'Every street' }); go(true); } });
  }
  function cancel() { if (plan) { setPlan(null); if (state.mode === 'drive') { D.lanes.length = legNow() + 1; if (D.ut && D.ut.i >= legNow()) D.ut = null; rebuild(); } } }
  function skip() { const t = plan?.t; if (!t) return; const st = plan.stops, at = plan.at; emit('teleport', { x: t.x, z: t.z, name: t.name, then: () => { goto({ ...t, snap: true }); if (st) { setPlan({ kind: 'pause', stops: st, at, until: 6.5, name: t.name, t }); emit('arrive', { name: t.name, target: t }); } } }); }

  // ---------------------------------------------------------------- walk and fly
  const W = { x: 0, z: 0, y: 0, vx: 0, vz: 0, h: 0, p: 0, bob: 0 }, Y = { alt: 60, talt: 60 };
  const water = (app.world?.water?.bodies || []).filter(b => b.rings?.[0]?.length > 5).map(b => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; const r = b.rings[0]; for (let i = 0; i < r.length; i += 2) { x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); z0 = Math.min(z0, r[i + 1]); z1 = Math.max(z1, r[i + 1]); } return { b, x0, x1, z0, z1 }; });
  const inRing = (r, x, z) => { let c = false; for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2) if ((r[i + 1] > z) !== (r[j + 1] > z) && x < (r[j] - r[i]) * (z - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
  const edge = (r, x, z) => { let m = 1e12; for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2) { const dx = r[i] - r[j], dz = r[i + 1] - r[j + 1], L = dx * dx + dz * dz, t = L ? clamp(((x - r[j]) * dx + (z - r[j + 1]) * dz) / L, 0, 1) : 0; m = Math.min(m, (r[j] + dx * t - x) ** 2 + (r[j + 1] + dz * t - z) ** 2); } return Math.sqrt(m); };
  const x2in = (w, x, z) => x > w.x0 && x < w.x1 && z > w.z0 && z < w.z1 && inRing(w.b.rings[0], x, z);
  /** metres from shore when in a lake or pond (0 on land) */
  function wet(x, z) { for (const w of water) if (x > w.x0 && x < w.x1 && z > w.z0 && z < w.z1 && inRing(w.b.rings[0], x, z) && !w.b.rings.slice(1).some(r => inRing(r, x, z))) return w.b.rings.reduce((m, r) => Math.min(m, edge(r, x, z)), 1e9); return 0; }
  function shoreDist(x, z, max = 160) { let m = max; for (const w of water) if (x > w.x0 - m && x < w.x1 + m && z > w.z0 - m && z < w.z1 + m) m = Math.min(m, edge(w.b.rings[0], x, z)); return m; }
  const docks = [...(app.world?.water?.docks || []), ...(app.world?.water?.docksGuess || []).map(d => ({ ...d, guess: 1 }))].filter(d => d.pts?.length >= 4 || d.l).map(d => d.pts ? d : { ...d, pts: [d.x - Math.cos(d.a) * d.l / 2, d.z - Math.sin(d.a) * d.l / 2, d.x + Math.cos(d.a) * d.l / 2, d.z + Math.sin(d.a) * d.l / 2] });
  const dockG = new Map(), layDock = d => { let a = 1e9, b = 1e9, c = -1e9, e = -1e9; const st = d.pts.length % 3 === 0 && d.y == null ? 3 : 2, m = (d.w || 2) / 2 + .3; for (let i = 0; i < d.pts.length; i += st) { a = Math.min(a, d.pts[i] - m); c = Math.max(c, d.pts[i] + m); b = Math.min(b, d.pts[i + 1] - m); e = Math.max(e, d.pts[i + 1] + m); } for (let i = a >> 5; i <= c >> 5; i++) for (let j = b >> 5; j <= e >> 5; j++) { const k = i * 4096 + j; dockG.has(k) ? dockG.get(k).push(d) : dockG.set(k, [d]); } }; docks.forEach(layDock);
  /** boards that only the game has: {x, z, l, w, a, y}, on() = are they there right now */
  const addDock = d => layDock({ ...d, pts: [d.x - Math.cos(d.a) * d.l / 2, d.z - Math.sin(d.a) * d.l / 2, d.x + Math.cos(d.a) * d.l / 2, d.z + Math.sin(d.a) * d.l / 2], own: 1 });
  function onDock(x, z) { const near = dockG.get((x >> 5) * 4096 + (z >> 5)); if (near) for (const d of near) { if (d.guess && app.season === 'winter' || d.on && !d.on()) continue; const p = d.pts, st = p.length % 3 === 0 && d.y == null ? 3 : 2; for (let i = 0; i + st + 1 < p.length; i += st) { const dx = p[i + st] - p[i], dz = p[i + st + 1] - p[i + 1], L = dx * dx + dz * dz, u = L ? ((x - p[i]) * dx + (z - p[i + 1]) * dz) / L : 0, t = clamp(u, 0, 1), over = (u - t) * Math.sqrt(L); if (over < -.25 && !i || over > .25 && i + 2 * st + 1 >= p.length) continue; if (Math.hypot(p[i] + dx * t - x, p[i + 1] + dz * t - z) < (d.w || 2) / 2 + .2) return d.y ?? null; } } return null; }
  const hook = { solid: null, floor: null, speed: null, move: null, cam: null, zoom: null }; // Survive mode: walls, floors and pace of its own
  const solid = (x, z) => hook.solid ? hook.solid(x, z, .35) : app.solid ? app.solid(x, z, .35) : false;
  let roadHit = null;
  function floor(x, z) { const hy = hook.floor && hook.floor(x, z); if (hy != null) return hy; const rm = hook.ramp && hook.ramp(x, z); if (rm != null) return rm; let y = H(x, z); const dk = docks.length ? onDock(x, z) : null; if (dk != null) return dk; if (roadHit) { const r = Math.hypot(roadHit.x - x, roadHit.z - z) - roadHit.hw; if (r < 3) { const g = y ?? -1e9, up = roadHit.y - g; if (up > 0) y = up > .8 ? roadHit.y : g + up * clamp((2.2 - r) / 2, 0, 1); } } return y ?? W.y; } // bridges carry you; beside an ordinary road you stand on the ground
  function canStand(x, z) { if (solid(x, z)) return false; if (hook.inside) return true; if (!(hook.swim && hook.swim()) && wet(x, z) > 2.2 && (!docks.length || onDock(x, z) == null)) return false; return true; }
  function axes() { const k = inp.keys; let jx = inp.jx, jy = inp.jy; if (k.has('KeyD')) jx += 1; if (k.has('KeyA')) jx -= 1; if (k.has('KeyW') || k.has('ArrowUp')) jy += 1; if (k.has('KeyS') || k.has('ArrowDown')) jy -= 1; const m = Math.hypot(jx, jy); if (m > 1) { jx /= m; jy /= m; } return [jx, jy]; }
  let good = null; // the last place in the game where a person can stand
  function unstick() {
    if (!hook.solid) return; if (canStand(W.x, W.z)) { if (!good) good = {}; good.x = W.x; good.z = W.z; good.k = hook.solid; return; }
    if (good && good.k === hook.solid && Math.hypot(good.x - W.x, good.z - W.z) < 5 && canStand(good.x, good.z)) { W.x = good.x; W.z = good.z; W.vx = W.vz = 0; return; }
    for (let r = .3; r < 7; r += .3) for (let i = 0; i < 16; i++) { const x = W.x + Math.sin(i * .3927) * r, z = W.z + Math.cos(i * .3927) * r; if (canStand(x, z)) { W.x = x; W.z = z; W.vx = W.vz = 0; return; } }
  }
  function updateWalk(dt) {
    if (hook.move && hook.move(dt, axes())) { if (roadHit && nav.street[roadHit.s] && roadHit.dist < roadHit.hw + 4) nav.mark(roadHit.s, roadHit.d); return; }
    if (hook.walk && hook.walk(dt, axes())) { if (roadHit && nav.street[roadHit.s] && roadHit.dist < roadHit.hw + 4) nav.mark(roadHit.s, roadHit.d); return; }
    unstick(); const k = inp.keys; if (hook.walk && !hook.inside) { /* moves.js has turned already */ } else if (k.has('ArrowLeft')) W.h -= 1.7 * dt; if (k.has('ArrowRight') && !(hook.walk && !hook.inside)) W.h += 1.7 * dt;
    const [jx, jy] = axes(), run = inp.run || k.has('ShiftLeft') || k.has('ShiftRight'), sp = hook.speed ? hook.speed(run, jx, jy) : run ? 6 : 2.1, w0 = docks.length && onDock(W.x, W.z) != null || roadHit && roadHit.dist < roadHit.hw + .3 ? 0 : wet(W.x, W.z), sl = w0 > 0 ? .45 : 1, s = Math.sin(W.h), c = Math.cos(W.h);
    W.vx = damp(W.vx, (s * jy + c * jx) * sp * sl, 9, dt); W.vz = damp(W.vz, (-c * jy + s * jx) * sp * sl, 9, dt);
    const mv = Math.hypot(W.vx, W.vz), steps = Math.max(1, Math.ceil(mv * dt / .25)), whole = dt; dt /= steps; let nx = W.x, nz = W.z; for (let i = 0; i < steps; i++) { /* small steps: at a run one slow frame is longer than a wall is thick */
    nx = W.x + W.vx * dt; nz = W.z + W.vz * dt;
    if (mv > .03 && canStand(W.x, W.z)) { if (!canStand(nx, nz)) { if (canStand(nx, W.z)) nz = W.z; else if (canStand(W.x, nz)) nx = W.x; else { // slide along slanted walls
        let ok = false; for (const a of [.5, -.5, 1, -1, 1.35, -1.35]) { const vx = W.vx * Math.cos(a) - W.vz * Math.sin(a), vz = W.vx * Math.sin(a) + W.vz * Math.cos(a), q = Math.cos(a) * dt; if (canStand(W.x + vx * q, W.z + vz * q)) { nx = W.x + vx * q; nz = W.z + vz * q; ok = true; break; } } if (!ok) { nx = W.x; nz = W.z; W.vx = W.vz = 0; } } } }
    const y0 = floor(W.x, W.z), y1 = floor(nx, nz), run2 = Math.hypot(nx - W.x, nz - W.z); if (run2 > 1e-4 && (y1 - y0) / run2 > 1.8) { nx = W.x; nz = W.z; }
    W.x = nx; W.z = nz; const fy = floor(nx, nz); W.y = Math.abs(fy - W.y) > 4 ? fy : damp(W.y, fy, 11, dt); W.y = Math.max(W.y, fy - .35); }
    dt = whole;
    W.bob += Math.min(6, mv) * dt * (run ? 2.3 : 3.6); const b = reduced.matches ? 0 : Math.sin(W.bob) * .014 * Math.min(1, mv / 2);
    state.x = nx; state.z = nz; state.y = W.y + WALK_EYE + b - (hook.dip || 0) - (w0 > 0 ? Math.min(.35, w0 * .2) : 0); state.speed = mv; state.wading = w0 > 0; state.baseHeading = W.h; state.basePitch = W.p; state.step = W.bob;
    if (roadHit && nav.street[roadHit.s] && roadHit.dist < roadHit.hw + 4) nav.mark(roadHit.s, roadHit.d); state.surface = roadHit && roadHit.dist < roadHit.hw + .3 ? 0 : 2;
  }
  function updateFly(dt) {
    const k = inp.keys, [jx, jy] = axes(); if (k.has('ArrowLeft')) W.h -= 1.2 * dt; if (k.has('ArrowRight')) W.h += 1.2 * dt; const e = (k.has('KeyE') || k.has('PageUp') ? 1 : 0) - (k.has('KeyQ') || k.has('PageDown') ? 1 : 0) + inp.up; if (e) Y.talt = clamp(Y.talt * Math.exp(e * 1.1 * dt) + e * 2 * dt, 3, 700);
    const sp = clamp(8 + Y.alt * .55, 8, 130) * (k.has('ShiftLeft') || inp.run ? 2 : 1), s = Math.sin(W.h), c = Math.cos(W.h); W.vx = damp(W.vx, (s * jy + c * jx) * sp, 3.2, dt); W.vz = damp(W.vz, (-c * jy + s * jx) * sp, 3.2, dt);
    W.x = clamp(W.x + W.vx * dt, -7600, 7600); W.z = clamp(W.z + W.vz * dt, -7100, 7100); const gy = H(W.x, W.z) ?? W.y; W.y = damp(W.y, gy, 1.8, dt); Y.alt = damp(Y.alt, Y.talt, 3, dt);
    state.x = W.x; state.z = W.z; state.y = Math.max(W.y + Y.alt, gy + 2.5); state.altitude = state.y - gy; state.speed = Math.hypot(W.vx, W.vz); state.baseHeading = W.h; state.basePitch = W.p;
  }
  function setMode(m, opt = {}) {
    if (m === state.mode && !opt.force) return; const from = state.mode, h = D.yaw + 0;
    const pre = { x: cam.position.x, y: cam.position.y, z: cam.position.z, h: heading(), p: cam.rotation.x }; const hd = pre.h;
    go(false); if (plan) setPlan(null); state.going = false; state.choices = null; state.cross = null; inp.jx = inp.jy = inp.up = 0; look.gaze = null; look.tz = 1;
    if (m === 'drive') { const n = nav.nearest(state.x, state.z, 6000); if (!n) return; state.mode = m; placeDrive(n.s, n.d, Math.cos(n.h - hd) >= 0 || (nav.fl[n.s] & F.ONEWAY) ? 0 : 1); look.yaw = look.ty = look.pitch = look.tp = 0; state.x = n.x; state.z = n.z; }
    else {
      W.x = state.x; W.z = state.z; W.h = hd; W.vx = W.vz = 0; look.yaw = look.ty = look.pitch = look.tp = 0; W.p = clamp(pre.p, -1.2, 1);
      if (m === 'walk') { W.p = clamp(W.p, -.25, .3); state.mode = m; probe(); if (from === 'drive') { const r = D.path && nav.at(state.seg, 0, {}), a = D.yaw, o = 1.1; if (r) { W.x += Math.cos(a) * o; W.z += Math.sin(a) * o; } } if (!canStand(W.x, W.z)) { const n = nav.nearest(W.x, W.z, 4000); if (n) { W.x = n.x; W.z = n.z; } } state.x = W.x; state.z = W.z; probe(); W.y = floor(W.x, W.z); }
      else { state.mode = 'fly'; W.y = H(W.x, W.z) ?? state.y - 2; Y.alt = Math.max(3, state.y - W.y); Y.talt = opt.alt || Math.max(Y.alt, 55); if (from !== 'fly') { W.p = pre.p; look.tp = opt.pitch ?? -.34; } }
    }
    const far = Math.hypot(pre.x - state.x, pre.z - state.z); if (!opt.cut && far < 700 && m !== 'fly') blend = { ...pre, t: 0, d: reduced.matches ? .01 : clamp(.7 + far / 300 + Math.abs(pre.y - state.y) / 160, .7, 2) }; else blend = null;
    emit('mode', state.mode); tick = 9;
  }

  // ---------------------------------------------------------------- place anywhere
  const norm = s => s.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\b(road|rd)\b/g, 'rd').replace(/\b(street|st)\b/g, 'st').replace(/\b(drive|dr)\b/g, 'dr').replace(/\b(lane|ln)\b/g, 'ln').replace(/\b(avenue|ave|av)\b/g, 'ave').replace(/\b(trail|trl|tr)\b/g, 'trl').replace(/\b(turnpike|tpke|tnpk)\b/g, 'tpke').replace(/\b(extension|ext|extn)\b/g, 'ext').replace(/\b(circle|cir)\b/g, 'cir').replace(/\b(court|ct)\b/g, 'ct').replace(/\s+/g, ' ').trim();
  /** {x,z,heading?,snap?,street?,name?,mode?} — instant; the UI covers it with a fade */
  function goto(t) {
    if (t && isFinite(t.x) && isFinite(t.z) && !inLine(t.x, t.z, 2.5)) { const q = pullIn(t.x, t.z, 6); t = { ...t, x: q.x, z: q.z }; }
    blend = null; if (plan) setPlan(null); state.going = false; look.gaze = null; look.yaw = look.ty = look.pitch = look.tp = 0; look.zoom = look.tz = 1; if (t.mode && t.mode !== state.mode) state.mode = t.mode;
    if (state.mode === 'drive' && t.snap !== false) { const f = frontage(t); if (!f) return false; if (t.heading != null) f.dir = Math.cos(t.heading - f.h) >= 0 ? 0 : 1; if (nav.fl[f.s] & F.ONEWAY) f.dir = 0; placeDrive(f.s, f.d, f.dir); if (f.look && t.heading == null) { look.gaze = f.look; look.snap = true; } }
    else { if (t.snap === false && t.up != null) state.mode = 'fly'; else if (state.mode === 'drive') state.mode = 'walk';
      W.x = t.x; W.z = t.z; W.vx = W.vz = 0; W.h = t.heading ?? W.h; W.p = t.pitch ?? 0; let lk = null;
      if (state.mode === 'walk' && t.snap !== false) { const f = frontage(t); if (f) { const r = nav.nearest(f.x, f.z, 5, q => q === f.s), hw = r ? r.hw : 2, a = f.h + (f.dir ? -1 : 1) * Math.PI / 2; W.x = f.x + Math.sin(a) * hw; W.z = f.z - Math.cos(a) * hw; lk = f.look; if (!lk && t.heading == null) W.h = f.h; } } else if (state.mode === 'fly' && t.up == null) { W.z += Math.cos(W.h) * Y.talt * 1.4; W.x -= Math.sin(W.h) * Y.talt * 1.4; W.p = -.55; }
      if (lk) W.h = Math.atan2(lk.x - W.x, -(lk.z - W.z)); state.x = W.x; state.z = W.z; probe(); W.y = state.mode === 'walk' ? floor(W.x, W.z) : H(W.x, W.z) ?? W.y; if (t.up != null) Y.alt = Y.talt = Math.max(.5, t.up); }
    if (state.mode !== 'drive') state.choices = state.cross = null; // the junction signs belong to the pickup: on foot they go away
    tick = 9; update(0); emit('mode', state.mode); emit('goto', t); return true;
  }
  function probe() { // slow lookups: street under foot, next to the shore
    if (state.mode === 'drive') return; const n = nav.nearest(state.x, state.z, state.mode === 'fly' ? 220 : 120, s => !(nav.fl[s] & F.FOOT) || state.mode === 'walk'); roadHit = state.mode === 'walk' ? n : null;
    const q = n && (nav.nm[n.s] >= 0 ? n : nav.nearest(state.x, state.z, 120, s => nav.nm[s] >= 0)) || n; state.seg = n ? n.s : -1; state.onRoad = !!n && n.dist < n.hw + 1; state.street = q ? nav.label(q.s) : ''; state.ref = q ? nav.ref(q.s) : ''; state.cross = null; state.roadDist = q ? q.dist : 1e9; if (state.mode === 'walk' && !(n && n.dist < n.hw)) { const w = water.find(w => w.b.name && x2in(w, state.x, state.z)); if (w) { state.street = w.b.name; state.ref = ''; } } // out on the water the sign names the lake
  }
  const heading = () => wrap((state.baseHeading || 0) + look.yaw);

  // ---------------------------------------------------------------- frame
  function update(dt) {
    dt = Math.min(dt || 0, .1); const m = state.mode; tick += dt;
    if (plan?.kind === 'pause') { plan.until -= dt; if (plan.until <= 0) { const p = plan; plan = null; tourLeg(p.stops, p.at + 1); } }
    if (m === 'drive') updateDrive(dt); else { if (tick > .2) { probe(); tick = 0; } m === 'walk' ? updateWalk(dt) : updateFly(dt); }
    // look
    if (m === 'drive') {
      if (look.gaze) { const a = wrap(Math.atan2(look.gaze.x - state.x, -(look.gaze.z - state.z)) - D.yaw); look.ty = clamp(a, -2.6, 2.6); look.tp = .03; if (look.snap) { look.yaw = look.ty; look.snap = false; } }
      else if (!drag.n && D.v > 1) { look.held -= dt; if (look.held <= 0) { look.ty -= clamp(look.ty - damp(look.ty, 0, 1.6, dt), -1.2 * dt, 1.2 * dt); look.tp = damp(look.tp, 0, 1.6, dt); } }
      const k = look.gaze ? 2.2 : 16; { const s = damp(look.yaw, look.ty, k, dt) - look.yaw, m = look.gaze ? 1.3 * dt : 9; look.yaw += clamp(s, -m, m); } look.pitch = damp(look.pitch, look.tp, k, dt);
    } else { // look offsets flow into the body direction
      const k = 1 - Math.exp(-16 * dt), y = look.ty * k; W.h += y; look.ty -= y; const p = look.tp * (m === 'fly' && Math.abs(look.tp) > .2 && !drag.n ? 1 - Math.exp(-2.5 * dt) : k); W.p = clamp(W.p + p, -1.45, 1.2); look.tp -= p; look.yaw = look.pitch = 0; state.baseHeading = W.h; state.basePitch = W.p;
    }
    let x = state.x, y = state.y, z = state.z, h = state.baseHeading + look.yaw, p = clamp((state.basePitch || 0) + look.pitch, -1.45, 1.3);
    if (blend) { blend.t += dt / blend.d; if (blend.t >= 1) blend = null; else { const e = ease(blend.t), b = blend; x = b.x + (x - b.x) * e; z = b.z + (z - b.z) * e; y = b.y + (y - b.y) * e; h = b.h + wrap(h - b.h) * e; p = b.p + (p - b.p) * e; const gy = H(x, z); if (gy != null) y = Math.max(y, gy + 1.2); } }
    if (m !== 'drive' && !hook.inside && !inLine(W.x, W.z, .9)) { const q = pullIn(W.x, W.z, 1); W.x = state.x = q.x; W.z = state.z = q.z; W.vx *= .4; W.vz *= .4; hook.edge?.(); }
    state.heading = wrap(h); state.pitch = p; state.moving = state.speed > .15; if (hook.cam && !blend && m !== 'fly') { const q = hook.cam(dt, x, y, z, h, p); if (q) { x = q.x; y = q.y; z = q.z; } } cam.position.set(x, y, z); cam.rotation.order = 'YXZ'; cam.rotation.set(p, -h, 0);
    if (hook.zoom) look.tz = hook.zoom(); else if (look.tz > 1 && state.moving && !drag.n) { if ((look.zt = (look.zt || 0) + dt) > 2.5) look.tz = 1; } else look.zt = 0; // a zoom never outstays its use
    look.zoom = damp(look.zoom, look.tz, 10, dt); const A = cam.aspect || 1, wide = hook.wide ? hook.wide() : 0, hf = (74 + wide) * D2R; let vf = 2 * Math.atan(Math.tan(hf / 2) / A) / D2R; vf = clamp(vf, 48, 68 + wide * .4) + (reduced.matches || m === 'fly' ? 0 : clamp(state.speed - 9, 0, 18) * .28); vf = 2 * Math.atan(Math.tan(vf * D2R / 2) / look.zoom) / D2R;
    if (Math.abs(vf - fov) > .02 || Math.abs(vf - cam.fov) > .02) { fov = cam.fov = vf; cam.updateProjectionMatrix(); } cam.updateMatrixWorld?.();
    saveT += dt; if (saveT > 4) save(); for (const f of frameFns) f(dt);
  }
  const frameFns = [];
  function save(force) { saveT = 0; if (nosave || (!force && lastSaved === nav.rev && !state.moving && saved)) return; saved = true; lastSaved = nav.rev; writeStore({ hash: nav.hash, seen: nav.save(), mph: Math.round(target / MPH), pos: { m: state.mode, x: +state.x.toFixed(1), z: +state.z.toFixed(1), h: +state.heading.toFixed(2), a: Math.round(Y.talt) } }); } let saved = false, nosave = false;
  addEventListener('pagehide', () => save(true)); document.addEventListener('visibilitychange', () => { if (document.hidden) { save(true); inp.keys.clear(); inp.hold = false; } });

  // ---------------------------------------------------------------- input on the picture
  const drag = { n: 0, p: new Map(), pinch: 0 };
  if (el) {
    el.style.touchAction = 'none';
    el.addEventListener('pointerdown', e => { if (e.button > 0) return; try { el.setPointerCapture(e.pointerId); } catch { /* synthetic pointers */ } if (e.isPrimary && e.pointerType === 'touch') drag.p.clear(); drag.p.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now() }); drag.n = drag.p.size; drag.pinch = 0; look.gaze = null; emit('touch'); });
    el.addEventListener('pointermove', e => {
      const q = drag.p.get(e.pointerId); if (!q) return; const dx = e.clientX - q.x, dy = e.clientY - q.y; q.x = e.clientX; q.y = e.clientY;
      if (hook.zoom) { let last; for (last of drag.p.keys()); if (last !== e.pointerId) return; } // in the game two thumbs are two thumbs, not a pinch: the newest one looks around
      else if (drag.n === 2) { const [a, b] = [...drag.p.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (drag.pinch) { const r = d / drag.pinch; if (state.mode === 'fly') Y.talt = clamp(Y.talt / r, 3, 700); else look.tz = clamp(look.tz * r, 1, 3.5); } drag.pinch = d; return; }
      if (drag.n > 2 && !hook.zoom) return; const k = 1.25 * (cam.fov * D2R) / (el.clientHeight || innerHeight); // the scene follows the finger
      look.ty -= dx * k * look.sx; look.tp += dy * k * look.sy; if (state.mode === 'drive') { look.ty = clamp(look.ty, -2.9, 2.9); look.tp = clamp(look.tp, -1.1, 1.1); } look.held = 2.2;
    });
    const up = e => { const q = drag.p.get(e.pointerId); if (!q) return; drag.p.delete(e.pointerId); drag.n = drag.p.size; drag.pinch = 0; const dx = q.x - q.x0, dy = q.y - q.y0, dt = performance.now() - q.t;
      if (state.choices && e.type === 'pointerup' && dt < 260 && Math.abs(dx) > 55 && Math.abs(dy) < 45) { look.ty += dx * look.sx * 1.25 * (cam.fov * D2R) / (el.clientHeight || innerHeight); flick(dx > 0 ? 1 : -1); } else if (e.type === 'pointerup' && dt < 260 && Math.hypot(dx, dy) < 8) emit('tap', { x: e.clientX, y: e.clientY }); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); addEventListener('covrelease', () => { drag.p.clear(); drag.n = drag.pinch = 0; if (look.tz < 1.15) look.tz = 1; });
    el.addEventListener('wheel', e => { e.preventDefault(); const r = Math.exp(-e.deltaY * .0012); if (state.mode === 'fly') Y.talt = clamp(Y.talt / r, 3, 700); else if (!hook.zoom) look.tz = clamp(look.tz * r, 1, 3.5); }, { passive: false });
  }
  /** swipe or arrow key at a junction: move the choice one step left or right of the current one */
  function flick(dir) { const c = state.choices; if (!c) return false; const i = c.options.findIndex(o => o.l === c.taken), j = clamp((i < 0 ? 0 : i) + dir, 0, c.options.length - 1); if (c.options[j].l !== c.taken) choose(c.options[j].l); return true; }
  addEventListener('keydown', e => { if (e.target?.matches?.('input,select,textarea') || e.metaKey || e.ctrlKey || e.altKey) return; const drive = state.mode === 'drive';
    if (e.code === 'Space') { if (e.target?.closest?.('button')) return; e.preventDefault(); if (drive && !e.repeat) go(!state.going); return; }
    if (drive && !e.repeat && (e.code === 'ArrowLeft' || e.code === 'KeyA')) flick(-1); if (drive && !e.repeat && (e.code === 'ArrowRight' || e.code === 'KeyD')) flick(1); if (drive && e.code === 'KeyU' && !e.repeat) uturn();
    if (/^(Key[WASDQE]|Arrow|Shift|Page)/.test(e.code)) { inp.keys.add(e.code); if (/Arrow|Page/.test(e.code)) e.preventDefault(); } });
  addEventListener('keyup', e => inp.keys.delete(e.code)); addEventListener('blur', () => { inp.keys.clear(); inp.hold = false; });

  // ---------------------------------------------------------------- starting position
  const q = new URLSearchParams(location.search), num = k => q.has(k) && q.get(k) !== '' && isFinite(+q.get(k)) ? +q.get(k) : null;
  function start() {
    if (num('x') != null && num('z') != null) { nosave = q.has('freeze') || q.has('noui'); if (num('up') != null || q.has('freeze')) return goto({ x: num('x'), z: num('z'), heading: num('h') ?? 0, pitch: num('p') ?? 0, up: num('up') ?? 1.6, snap: false }); return goto({ x: num('x'), z: num('z'), heading: num('h') ?? undefined, mode: q.get('mode') || 'drive', snap: q.get('mode') !== 'walk' }); }
    const s = store.pos; if (s && isFinite(s.x) && isFinite(s.z)) { if (s.a) Y.alt = Y.talt = clamp(s.a, 3, 700); if (s.m === 'fly') { goto({ x: s.x, z: s.z, heading: s.h, pitch: -.3, up: Y.talt, snap: false }); return true; } if (goto({ x: s.x, z: s.z, heading: s.h, mode: s.m || 'drive', snap: s.m !== 'walk', face: false })) return true; }
    return goto({ ...(app.start || START), mode: 'drive' });
  }
  const START = { x: 1000, z: 900, heading: 0 };

  const travel = {
    nav, state, look, input: inp, hook, walker: W, floor, canStand, axes, get roadHit() { return roadHit; }, get dragging() { return drag.n; }, drv: D, on, onFrame: f => frameFns.push(f), update, setMode, goto, go, toggle: () => go(!state.going), uturn, choose, flick, driveTo, skip, cancel, tour, explore, start, save, norm, frontage, shoreDist, wet, addDock, D,
    get plan() { return plan; }, get resumed() { return !!store.pos; }, get mph() { return target / MPH; }, set mph(v) { target = clamp(v, 3, 60) * MPH; }, get altitude() { return Y.talt; }, set altitude(v) { Y.talt = clamp(v, 3, 700); },
    /** lanes ahead on the active route, for the map */
    routeLanes() { if (!plan?.lanes) return null; const i = plan.lanes.indexOf(laneNow()); return i < 0 ? plan.lanes : plan.lanes.slice(i); },
    set sideRoads(v) { nav.side = !!v; if (state.mode === 'drive' && D.path) rebuild(); }, get sideRoads() { return nav.side; },
    resetExplored() { nav.clearSeen(); save(true); }
  };
  start(); return travel;
}
