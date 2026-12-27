// Town map drawn on canvas from our own vectors. create(travel, app, base) -> {el-less renderer used by ui.js}
import { clamp } from './nav.js';
import { ground, vivid } from './game/mapfx.js';
const DAY = { land: '#e9ede1', out: '#e0e2da', water: '#a9c7d6', shore: '#7ba3b6', major: '#ffffff', case: '#8d938e', minor: '#ffffff', side: '#f6f5ef', bld: '#c3beb2', ink: '#1b1d1e', green: '#0b5d47', line: '#f2b81f', foot: '#8a8f7d' }, GAME = { land: '#b9d883', out: '#b9cfca', water: '#4fb3d9', shore: '#1f7fa8', major: '#ffd15c', case: '#8a7a55', minor: '#fffaf0', side: '#fbf3df', bld: '#d9835c', ink: '#1b1d1e', green: '#0b5d47', line: '#e0322b', foot: '#7a8f4d' };
let COL = DAY;
const FONT = 'Overpass, "Roboto", system-ui, sans-serif';
export default function createMap(travel, app, base) {
  const nav = travel.nav, W = {}; let img = null, img2 = null, town = null, bld = null;
  // ---- geometry grouped in 1 km chunks per tier, as Path2D in metres
  const tier = s => nav.fl[s] & 32 ? 4 : nav.isSide(s) ? 3 : /motorway|trunk|primary|secondary/.test(nav.cls(s)) ? 0 : /tertiary/.test(nav.cls(s)) ? 1 : 2;
  // two levels of detail: full, and a simplified set for the whole-town view
  const tiers = [], coarse = []; for (let t = 0; t < 5; t++) { tiers.push(new Map()); coarse.push(new Map()); }
  for (let s = 0; s < nav.n; s++) {
    const t = tier(s), a = nav.p0[s], n = nav.pn[s], m = a + (n >> 1), key = Math.floor(nav.x[m] / 1024) + ',' + Math.floor(nav.z[m] / 1024); let c = tiers[t].get(key), q = null; if (!c) { c = { p: new Path2D(), x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 }; tiers[t].set(key, c); c.q = { p: new Path2D(), c }; coarse[t].set(key, c.q); } q = c.q.p;
    let lx = 0, lz = 0; for (let k = a; k < a + n; k++) { const x = nav.x[k], z = nav.z[k]; if (k === a) { c.p.moveTo(x, z); q.moveTo(x, z); lx = x; lz = z; } else { c.p.lineTo(x, z); if (k === a + n - 1 || Math.hypot(x - lx, z - lz) > 28) { q.lineTo(x, z); lx = x; lz = z; } } if (x < c.x0) c.x0 = x; if (x > c.x1) c.x1 = x; if (z < c.z0) c.z0 = z; if (z > c.z1) c.z1 = z; }
  }
  const thin = r => { const o = [r[0], r[1]]; for (let i = 2; i < r.length; i += 2) if (Math.hypot(r[i] - o[o.length - 2], r[i + 1] - o[o.length - 1]) > 18) o.push(r[i], r[i + 1]); return o.length > 6 ? o : r; };
  const ring = (p, r) => { for (let i = 0; i < r.length; i += 2) i ? p.lineTo(r[i], r[i + 1]) : p.moveTo(r[i], r[i + 1]); p.closePath(); };
  const waters = [], streams = [], lakes = [];
  for (const b of app.world?.water?.bodies || []) { const c = { p: new Path2D(), x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 }; b.rings.forEach(r => ring(c.p, r)); c.q = new Path2D(); b.rings.forEach(r => ring(c.q, thin(r))); waters.push(c); const r = b.rings[0]; let x = 0, z = 0; for (let i = 0; i < r.length; i += 2) { x += r[i]; z += r[i + 1]; c.x0 = Math.min(c.x0, r[i]); c.x1 = Math.max(c.x1, r[i]); c.z0 = Math.min(c.z0, r[i + 1]); c.z1 = Math.max(c.z1, r[i + 1]); } const x0 = c.x0, x1 = c.x1; if (b.name) lakes.push({ name: b.name, x: x / (r.length / 2), z: z / (r.length / 2), w: x1 - x0 }); }
  for (const s of app.world?.water?.streams || []) { const st = 3, c = { p: new Path2D(), x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 }; for (let i = 0; i < s.pts.length; i += st) { const x = s.pts[i], z = s.pts[i + 1]; i ? c.p.lineTo(x, z) : c.p.moveTo(x, z); c.x0 = Math.min(c.x0, x); c.x1 = Math.max(c.x1, x); c.z0 = Math.min(c.z0, z); c.z1 = Math.max(c.z1, z); } streams.push(c); }
  // ---- optional extras: shaded relief and woods picture, town line, building outlines
  let dirty = () => { };
  fetch(base + 'world/map.json').then(r => r.ok ? r.json() : null).then(j => { if (!j) return; town = new Path2D(); ring(town, thin(j.town)); W.town = j.town; W.img = j.img; if (j.img) { img = new Image(); img.onload = () => dirty(); img.src = base + 'world/' + j.img.file; } dirty(); if (j.bld) return fetch(base + 'world/' + j.bld).then(r => r.arrayBuffer()).then(b => { bld = unpack(b); dirty(); }); }).catch(() => { });
  function unpack(b) { // u32 n, then per building: u8 points, i16 x,z of first point (0.5 m), i8 deltas (0.5 m)
    const d = new DataView(b), M = new Map(); let o = 4; const n = d.getUint32(0, true); for (let i = 0; i < n; i++) { const k = d.getUint8(o); o++; let x = d.getInt16(o, true) / 2, z = d.getInt16(o + 2, true) / 2; o += 4; const key = Math.floor(x / 512) + ',' + Math.floor(z / 512); let c = M.get(key); if (!c) M.set(key, c = { p: new Path2D(), x0: x, x1: x, z0: z, z1: z }); c.x0 = Math.min(c.x0, x); c.x1 = Math.max(c.x1, x); c.z0 = Math.min(c.z0, z); c.z1 = Math.max(c.z1, z); c.p.moveTo(x, z); for (let j = 1; j < k; j++) { x += d.getInt8(o++) / 2; z += d.getInt8(o++) / 2; c.p.lineTo(x, z); } c.p.closePath(); } return M; }
  // ---- driven streets
  let seenPath = null, seenRev = -1; // chunked like the roads
  function seen() {
    if (seenRev === nav.rev) return seenPath; seenRev = nav.rev; const M = new Map(), o = {}; seenPath = M;
    for (let s = 0; s < nav.n; s++) { const a = nav.cell0[s], e = nav.cell0[s + 1]; if (a === e) continue; const n = e - a, L = nav.len[s]; nav.at(s, L / 2, o); const key = Math.floor(o.x / 1024) + ',' + Math.floor(o.z / 1024); let ch = M.get(key); if (!ch) M.set(key, ch = { p: new Path2D(), x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 }); const p = ch.p; for (const k of [nav.p0[s], nav.p0[s] + (nav.pn[s] >> 1), nav.p0[s] + nav.pn[s] - 1]) { ch.x0 = Math.min(ch.x0, nav.x[k] - 80); ch.x1 = Math.max(ch.x1, nav.x[k] + 80); ch.z0 = Math.min(ch.z0, nav.z[k] - 80); ch.z1 = Math.max(ch.z1, nav.z[k] + 80); } for (let c = 0; c < n;) { if (!nav.has(a + c)) { c++; continue; } let f = c; while (f < n && nav.has(a + f)) f++; const d0 = c / n * L, d1 = f / n * L; nav.at(s, d0, o); p.moveTo(o.x, o.z); for (let k = nav.idx(s, d0) + 1; k < nav.p0[s] + nav.pn[s] && nav.cum[k] < d1; k++) p.lineTo(nav.x[k], nav.z[k]); nav.at(s, d1, o); p.lineTo(o.x, o.z); c = f; } }
    return M;
  }
  // ---- street names: join the pieces of each street into long lines
  let chains = null;
  function build() {
    const by = new Map(); for (let s = 0; s < nav.n; s++) if (nav.nm[s] >= 0 && !(nav.fl[s] & 32)) { let l = by.get(nav.nm[s]); if (!l) by.set(nav.nm[s], l = []); l.push(s); }
    chains = []; for (const [nm, l] of by) { const left = new Set(l); while (left.size) { const s0 = left.values().next().value; left.delete(s0); const grow = lane => { const out = []; for (;;) { const e = nav.end(lane), h = nav.hIn(lane); let b = -1, bd = 1.1; for (let k = nav.adjO[e]; k < nav.adjO[e + 1]; k++) { const m = nav.adj[k]; if (!left.has(m >> 1)) continue; const d = Math.abs(Math.atan2(Math.sin(nav.hOut(m) - h), Math.cos(nav.hOut(m) - h))); if (d < bd) { bd = d; b = m; } } if (b < 0) return out; left.delete(b >> 1); out.push(b); lane = b; } };
        const f = grow(s0 * 2), r = grow(s0 * 2 + 1).reverse().map(q => q ^ 1), P = []; for (const q of [...r, s0 * 2, ...f]) { const s = q >> 1, n = nav.pn[s]; for (let k = 0; k < n; k++) { const i = q & 1 ? nav.p0[s] + n - 1 - k : nav.p0[s] + k; if (k || !P.length) P.push(nav.x[i], nav.z[i]); } }
        const cum = [0]; for (let i = 2; i < P.length; i += 2) cum.push(cum[cum.length - 1] + Math.hypot(P[i] - P[i - 2], P[i + 1] - P[i - 1])); chains.push({ name: nav.json.names[nm], P, cum, L: cum[cum.length - 1], t: tier(s0), ref: nav.ref(s0) }); } }
    chains.sort((a, b) => a.t - b.t || b.L - a.L);
  }
  const along = (c, d, o) => { let lo = 0, hi = c.cum.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; c.cum[m] <= d ? lo = m : hi = m; } const t = clamp((d - c.cum[lo]) / (c.cum[lo + 1] - c.cum[lo] || 1), 0, 1); o.x = c.P[2 * lo] + (c.P[2 * lo + 2] - c.P[2 * lo]) * t; o.z = c.P[2 * lo + 1] + (c.P[2 * lo + 3] - c.P[2 * lo + 1]) * t; return o; };
  const cache = new Map(), mc = document.createElement('canvas').getContext('2d');
  function labels(scale) { // placements for this zoom step, in world metres
    if (!chains) build(); const z = Math.round(Math.log2(scale) * 3), hit = cache.get(z); if (hit) return hit; const sc = 2 ** (z / 3), out = [], occ = new Map(), cs = 26 / sc, A = {}, B = {}, M = {};
    const px = sc < .12 ? 11 : sc < .5 ? 12 : 13, free = (x, z2, a, w) => { const cells = [], n = Math.max(1, Math.ceil(w / cs)); for (let i = 0; i <= n; i++) { const q = (i / n - .5) * w, k = Math.floor((x + Math.cos(a) * q) / cs) + ',' + Math.floor((z2 + Math.sin(a) * q) / cs); if (occ.has(k)) return false; cells.push(k); } cells.forEach(k => occ.set(k, 1)); return true; };
    for (const c of chains) {
      if (sc < .09 && c.t > 0 || sc < .16 && c.t > 1) continue; mc.font = `600 ${px}px ${FONT}`; const w = (mc.measureText(c.name).width + 8) / sc; if (c.L < w * (sc > .8 ? .8 : 1)) continue;
      const step = Math.max(w * 2.2, (c.t < 2 ? 420 : 330) / sc), cnt = Math.max(1, Math.floor(c.L / step));
      for (let i = 0; i < cnt; i++) { const mid = (i + .5) / cnt * c.L; for (const off of [0, .12, -.12, .25, -.25, .36, -.36]) { const d = clamp(mid + off * (c.L / cnt), w / 2, Math.max(w / 2, c.L - w / 2)); along(c, d - w / 2, A); along(c, d + w / 2, B); along(c, d, M); const ch = Math.hypot(B.x - A.x, B.z - A.z), sag = Math.hypot((A.x + B.x) / 2 - M.x, (A.z + B.z) / 2 - M.z) * sc; if (c.L >= w && (ch < w * .96 || sag > 4)) continue; let a = Math.atan2(B.z - A.z, B.x - A.x); if (a > Math.PI / 2) a -= Math.PI; if (a < -Math.PI / 2) a += Math.PI; const x = (A.x + B.x + 2 * M.x) / 4, z2 = (A.z + B.z + 2 * M.z) / 4; if (!free(x, z2, a, w)) continue; out.push({ x, z: z2, a, s: c.name, t: c.t, px }); break; } }
      if (c.ref && c.t === 0 && sc < 1.5) for (let d = c.L * .5; d < c.L; d += 700 / sc) { along(c, d, M); if (free(M.x, M.z, 0, 34 / sc)) { const q = c.ref.split('/')[0].trim(); out.push({ x: M.x, z: M.z, ref: q.replace(/^\D+/, ''), us: q.startsWith('US') }); } }
    }
    cache.set(z, out); return out;
  }
  // ---- numbers of the houses
  const addr = app.world?.addr, AN = addr?.n || 4, AG = new Map(); if (addr?.a) for (let i = 0; i < addr.a.length; i += AN) { const k = Math.floor(addr.a[i + 2] / 256) + ',' + Math.floor(addr.a[i + 3] / 256); let c = AG.get(k); if (!c) AG.set(k, c = []); c.push(i); }
  const vis = (c, v) => c.x1 > v.x0 && c.x0 < v.x1 && c.z1 > v.z0 && c.z0 < v.z1;

  /** draw into ctx (css px size w,h). view {x,z,s: px per metre, r: rotation}. opt {mini, sel:street name, route:lanes, places, you} */
  function draw(ctx, w, h, dpr, view, opt = {}) {
    COL = opt.game ? GAME : DAY; if (opt.game && !img2 && img?.width) img2 = vivid(img); const pic = opt.game ? img2 : img;
    const s = view.s, R = Math.hypot(w, h) / 2 / s, v = { x0: view.x - (view.r ? R : w / 2 / s), x1: view.x + (view.r ? R : w / 2 / s), z0: view.z - (view.r ? R : h / 2 / s), z1: view.z + (view.r ? R : h / 2 / s) };
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = COL.out; ctx.fillRect(0, 0, w, h); ctx.translate(w / 2, h / 2); if (view.r) ctx.rotate(view.r); ctx.scale(s, s); ctx.translate(-view.x, -view.z); ctx.lineJoin = ctx.lineCap = 'round'; const lw = p => p / s, low = s < .2;
    if (town && !img?.width) { ctx.fillStyle = COL.land; ctx.fill(town); } if (img?.width) { const b = W.img; ctx.imageSmoothingEnabled = true; ctx.drawImage(pic || img, b.x0, b.z0, b.w, b.h); }
    ctx.strokeStyle = COL.water; ctx.lineWidth = lw(clamp(s * 5, .8, 3)); if (s > .06) for (const c of streams) if (vis(c, v)) ctx.stroke(c.p); ctx.fillStyle = COL.water; ctx.strokeStyle = COL.shore; ctx.lineWidth = lw(.8); for (const c of waters) if (vis(c, v) && (c.x1 - c.x0 + c.z1 - c.z0) * s > 3) { const p = low ? c.q : c.p; ctx.fill(p, 'evenodd'); ctx.stroke(p); }
    if (bld && s > .3) { ctx.fillStyle = COL.bld; ctx.globalAlpha = clamp((s - .3) / .3, 0, 1); for (const c of bld.values()) if (vis(c, v)) ctx.fill(c.p); ctx.globalAlpha = 1; }
    if (opt.game?.length) ground(ctx, opt.game, lw); const line = (t, col, wd, dash) => { ctx.strokeStyle = col; ctx.lineWidth = lw(wd); if (dash) ctx.setLineDash(dash.map(lw)); for (const c of (low ? coarse : tiers)[t].values()) if (vis(low ? c.c : c, v)) ctx.stroke(c.p); ctx.setLineDash([]); };
    const mini = opt.mini, k = Math.max(0, s - .25), wM = Math.max(mini ? 4 : 2.6, s * 9.5, Math.min(5.5, s * 40)), wT = Math.max(mini ? 3.4 : 1.8, s * 7.5, Math.min(4.4, s * 28)), wR = Math.max(mini ? 3 : 1.1, s * 6.4, Math.min(3.6, s * 18));
    if (s > .35) line(4, COL.foot, 1.1, [3, 3]); if (s > (mini ? .28 : .4)) { line(3, COL.case, Math.max(1.4, s * 3.8 + .8)); line(3, COL.side, Math.max(.8, s * 3.8)); }
    if (s > .07) { line(2, COL.case, wR + 1.3); } line(1, COL.case, wT + 1.5); line(0, opt.game ? '#a8631a' : '#5f6864', wM + 1.7); if (s > .07) line(2, COL.minor, wR); else line(2, '#a7aca6', .9); line(1, COL.minor, wT); line(0, COL.major, wM);
    if (nav.seenM > 0 && !opt.game) { ctx.strokeStyle = COL.green; ctx.lineWidth = lw(Math.max(mini ? 2 : 2.2, Math.min(wR * .62, 7))); ctx.lineCap = 'butt'; for (const c of seen().values()) if (vis(c, v)) ctx.stroke(c.p); ctx.lineCap = 'round'; }
    if (opt.sel) { if (opt.sel !== W.sel) { W.sel = opt.sel; W.selP = new Path2D(); for (let q = 0; q < nav.n; q++) if (opt.sel.has(q)) for (let i = 0; i < nav.pn[q]; i++) { const j = nav.p0[q] + i; i ? W.selP.lineTo(nav.x[j], nav.z[j]) : W.selP.moveTo(nav.x[j], nav.z[j]); } } ctx.strokeStyle = COL.ink; ctx.lineWidth = lw(wR + 4); ctx.stroke(W.selP); ctx.strokeStyle = '#fff'; ctx.lineWidth = lw(wR); ctx.stroke(W.selP); }
    if (opt.route?.length) { const p = new Path2D(); let a = true; for (const l of opt.route) { const q = l >> 1, n = nav.pn[q]; for (let i = 0; i < n; i++) { const j = l & 1 ? nav.p0[q] + n - 1 - i : nav.p0[q] + i; a ? p.moveTo(nav.x[j], nav.z[j]) : p.lineTo(nav.x[j], nav.z[j]); a = false; } } ctx.strokeStyle = COL.ink; ctx.lineWidth = lw(mini ? 5 : 7); ctx.stroke(p); ctx.strokeStyle = COL.line; ctx.lineWidth = lw(mini ? 3 : 4.4); ctx.stroke(p); }
    if (town) { ctx.strokeStyle = '#fff'; ctx.lineWidth = lw(5); ctx.globalAlpha = .7; ctx.stroke(town); ctx.globalAlpha = 1; ctx.strokeStyle = COL.ink; ctx.lineWidth = lw(1.5); ctx.setLineDash([lw(10), lw(4), lw(2), lw(4)]); ctx.stroke(town); ctx.setLineDash([]); }
    // ---- screen-space marks
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); const cs = Math.cos(view.r || 0), sn = Math.sin(view.r || 0), X = (x, z) => w / 2 + ((x - view.x) * cs - (z - view.z) * sn) * s, Z = (x, z) => h / 2 + ((x - view.x) * sn + (z - view.z) * cs) * s;
    if (!mini) {
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
      const text = (t, x, y, col = COL.ink, halo = 'rgba(255,255,255,.92)', hw = 3) => { ctx.strokeStyle = halo; ctx.lineWidth = hw; ctx.strokeText(t, x, y); ctx.fillStyle = col; ctx.fillText(t, x, y); };
      for (const l of lakes) if (l.w * s > 90 && inV(l, v)) { ctx.font = `italic 600 ${clamp(l.w * s / 14, 11, 17)}px ${FONT}`; text(l.name, X(l.x, l.z), Z(l.x, l.z), '#0d4d6b', 'rgba(255,255,255,.55)', 2); }
      if (addr?.a && s > 2.2) { ctx.font = `600 11px ${FONT}`; for (let i = Math.floor(v.x0 / 256); i <= Math.floor(v.x1 / 256); i++) for (let j = Math.floor(v.z0 / 256); j <= Math.floor(v.z1 / 256); j++) for (const q of AG.get(i + ',' + j) || []) text(String(addr.a[q + 1]), X(addr.a[q + 2], addr.a[q + 3]), Z(addr.a[q + 2], addr.a[q + 3]), '#4d5250'); }
      for (const l of labels(s)) { if (!inV(l, v)) continue; const x = X(l.x, l.z), y = Z(l.x, l.z); if (l.ref) { ctx.font = `700 11px ${FONT}`; const b = ctx.measureText(l.ref).width + 9; ctx.fillStyle = '#fff'; ctx.strokeStyle = COL.ink; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.roundRect(x - b / 2, y - 8.5, b, 17, l.us ? 7 : 2.5); ctx.fill(); ctx.stroke(); ctx.fillStyle = COL.ink; ctx.fillText(l.ref, x, y + 1.5); } else { ctx.save(); ctx.translate(x, y); ctx.rotate(l.a); ctx.font = `600 ${l.px}px ${FONT}`; text(l.s, 0, 1.5); ctx.restore(); } }
      const occ = []; for (const p of opt.places || []) { if (!inV(p, v) || (!p.top && s < .2)) continue; const x = X(p.x, p.z), y = Z(p.x, p.z); if (opt.game && s < .3) continue; ctx.fillStyle = COL.ink; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; const e = s < .09 ? 3 : 4.5; ctx.beginPath(); ctx.rect(x - e, y - e, 2 * e, 2 * e); ctx.stroke(); ctx.fill(); if (p.top ? s < .09 : s < .45) continue; ctx.font = `700 12.5px ${FONT}`; const tw = ctx.measureText(p.name).width, bx = { x0: x + 9, x1: x + 13 + tw, y0: y - 9, y1: y + 9 }; if (occ.some(o => o.x0 < bx.x1 && o.x1 > bx.x0 && o.y0 < bx.y1 && o.y1 > bx.y0)) continue; occ.push(bx); ctx.textAlign = 'left'; text(p.name, x + 10, y + 1.5, COL.ink, 'rgba(255,255,255,.95)', 3.5); ctx.textAlign = 'center'; }
    }
    if (opt.you) arrow(ctx, X(opt.you.x, opt.you.z), Z(opt.you.x, opt.you.z), opt.you.h + (view.r || 0), 1.15);
  }
  // small map: a wider picture is drawn now and then and slid along in between, so it costs almost nothing per refresh
  const buf = document.createElement('canvas'), bx = buf.getContext('2d'), B = { x: 1e9, z: 0, s: 0, rev: -1, t: 0 };
  function mini(ctx, w, h, dpr, view, opt) {
    const now = performance.now(), W2 = w * 2.4, H2 = h * 2.4, off = Math.max(Math.abs(view.x - B.x), Math.abs(view.z - B.z)) * B.s;
    if (off > w * .62 || Math.abs(Math.log(view.s / (B.s || 1e-6))) > .18 || B.w !== w || B.h !== h || (now - B.t > 1500 && (B.rev !== nav.rev || opt.route || B.route)) || B.dirty || B.g !== opt.gkey) {
      Object.assign(B, { x: view.x, z: view.z, s: view.s, rev: nav.rev, t: now, w, h, dirty: false, route: !!opt.route, g: opt.gkey }); buf.width = W2 * dpr; buf.height = H2 * dpr; draw(bx, W2, H2, dpr, { x: view.x, z: view.z, s: view.s }, { mini: true, route: opt.route, game: opt.game });
    }
    const k = view.s / B.s; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = COL.out; ctx.fillRect(0, 0, w, h); ctx.drawImage(buf, w / 2 - (view.x - B.x) * view.s - W2 * k / 2, h / 2 - (view.z - B.z) * view.s - H2 * k / 2, W2 * k, H2 * k); opt.over?.(ctx, w, h, dpr, view); arrow(ctx, w / 2, h / 2, opt.you.h, .8);
  }
  // big map: slide and scale the last picture while a finger moves, redraw it properly a few times a second
  const buf2 = document.createElement('canvas'), b2 = buf2.getContext('2d'), C = { t: 0, s: 0, key: '' };
  /** returns true when another call is needed to sharpen the picture */
  function big(ctx, w, h, dpr, view, opt, fresh) {
    const now = performance.now(), key = [w, h, dpr, opt.gkey, opt.selKey, nav.rev, opt.route?.length || 0].join(), M = 1.24, W2 = w * M, H2 = h * M, same = C.s === view.s && C.x === view.x && C.z === view.z && C.key === key && !B.dirty2;
    if (!same && (fresh || !C.s || now - C.t > Math.max(110, C.cost * 4))) { buf2.width = Math.round(W2 * dpr); buf2.height = Math.round(H2 * dpr); draw(b2, W2, H2, dpr, view, { ...opt, you: null }); Object.assign(C, { x: view.x, z: view.z, s: view.s, key, t: now, cost: performance.now() - now }); B.dirty2 = false; }
    const k = view.s / C.s; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = COL.out; ctx.fillRect(0, 0, w, h); ctx.drawImage(buf2, w / 2 - (view.x - C.x) * view.s - W2 * k / 2, h / 2 - (view.z - C.z) * view.s - H2 * k / 2, W2 * k, H2 * k);
    opt.over?.(ctx, w, h, dpr, view, true); if (opt.you) arrow(ctx, w / 2 + (opt.you.x - view.x) * view.s, h / 2 + (opt.you.z - view.z) * view.s, opt.you.h, 1.15); return !(C.s === view.s && C.x === view.x && C.z === view.z && C.key === key);
  }
  function arrow(ctx, x, z, a, k2) { ctx.save(); ctx.translate(x, z); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(0, -13 * k2); ctx.lineTo(9.5 * k2, 10 * k2); ctx.lineTo(0, 5.5 * k2); ctx.lineTo(-9.5 * k2, 10 * k2); ctx.closePath(); ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.strokeStyle = '#fff'; ctx.stroke(); ctx.fillStyle = COL.ink; ctx.fill(); ctx.restore(); }
  const inV = (p, v) => p.x > v.x0 - 60 && p.x < v.x1 + 60 && p.z > v.z0 - 60 && p.z < v.z1 + 60;
  return { draw, mini, big, get town() { return W.town; }, onReady(f) { dirty = () => { B.dirty = B.dirty2 = true; f(); }; }, chainsReady: () => { cache.clear(); dirty(); } };
}
