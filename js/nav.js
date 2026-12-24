// Road graph maths for travel: lookup, junction options, routing, smooth lane paths, explored streets.
// Works on the roads.json + roads.bin format described in SPEC.md. No three.js, no DOM.
export const F = { ONEWAY: 1, BRIDGE: 2, TOWN: 4, DRIVEWAY: 8, AISLE: 16, FOOT: 32, TUNNEL: 64 };
const TAU = Math.PI * 2;
export const wrap = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const CELL = 64, KEY = (i, j) => (i + 512) * 4096 + (j + 512);

export class Nav {
  /** json = roads.json; f = Float32Array of roads.bin, or any object with x,z,y,hwL,hwR arrays (a loaded RoadGraph) */
  constructor(json, f) {
    const P = f.x ? f.x.length : json.P || f.length / 5 | 0, q = k => f.subarray(k * P, (k + 1) * P);
    this.json = json; this.P = P; this.planned = new Set();
    if (f.x) { this.x = f.x; this.z = f.z; this.y = f.y; this.hwL = f.hwL; this.hwR = f.hwR; } else { this.x = q(0); this.z = q(1); this.y = q(2); this.hwL = q(3); this.hwR = q(4); }
    const S = json.segs, n = this.n = S.length;
    this.nm = new Int32Array(n); this.cl = new Uint8Array(n); this.a = new Int32Array(n); this.b = new Int32Array(n);
    this.p0 = new Int32Array(n); this.pn = new Int32Array(n); this.fl = new Uint16Array(n); this.rf = new Int32Array(n);
    this.len = new Float32Array(n); this.cum = new Float32Array(P);
    const N = json.nodes.length / 2 | 0, deg = new Int32Array(N + 1);
    for (let s = 0; s < n; s++) {
      const g = S[s];
      this.nm[s] = g[0]; this.cl[s] = g[1]; this.a[s] = g[2]; this.b[s] = g[3]; this.p0[s] = g[4]; this.pn[s] = g[5];
      this.fl[s] = g[8]; this.rf[s] = g[9] == null ? -1 : g[9];
      let d = 0; this.cum[g[4]] = 0;
      for (let k = g[4] + 1; k < g[4] + g[5]; k++) { d += Math.hypot(this.x[k] - this.x[k - 1], this.z[k] - this.z[k - 1]); this.cum[k] = d; }
      this.len[s] = d; deg[g[2]]++; deg[g[3]]++;
    }
    // adjacency: lane id = seg*2 + dir (dir 0 travels a→b, 1 travels b→a)
    const off = this.adjO = new Int32Array(N + 1); for (let i = 0, c = 0; i < N; i++) { off[i] = c; c += deg[i]; off[i + 1] = c; }
    const fill = new Int32Array(N); this.adj = new Int32Array(off[N]);
    for (let s = 0; s < n; s++) { const a = this.a[s], b = this.b[s]; this.adj[off[a] + fill[a]++] = s * 2; this.adj[off[b] + fill[b]++] = s * 2 + 1; }
    this.N = N; this.side = false; // side roads (driveways, car parks) only on request
    this._zone(); this._grid(); this._streets();
  }
  name(s) { return this.nm[s] >= 0 ? this.json.names[this.nm[s]] : ''; }
  ref(s) { return this.rf[s] >= 0 ? this.json.refs[this.rf[s]] : ''; }
  cls(s) { return this.json.cls[this.cl[s]]; }
  label(s) {
    const nm = this.name(s); if (nm) return nm; const f = this.fl[s];
    return f & F.FOOT ? 'Footpath' : f & F.DRIVEWAY ? 'Driveway' : f & F.AISLE ? 'Car park' : this.ref(s) || (this.cls(s) === 'track' ? 'Dirt track' : 'Side road');
  }
  isSide(s) { return !!(this.fl[s] & (F.DRIVEWAY | F.AISLE)) || (this.nm[s] < 0 && /service|track|unknown/.test(this.cls(s))); }
  /** a street that counts for "every street": public, in town */
  isStreet(s) { return !!(this.fl[s] & F.TOWN) && !(this.fl[s] & (F.DRIVEWAY | F.AISLE | F.FOOT)) && !this.isSide(s) && !/motorway/.test(this.cls(s)) && !(this.cls(s) === 'track' && this.nm[s] < 0); }
  open(s, side = this.side) { return this.ok[s] === 1 && !(this.fl[s] & F.FOOT) && (side || !this.isSide(s)); }

  // streets that leave town are drivable for a few hundred metres past the line, then we turn back
  _zone() {
    const lim = 420, D = new Float32Array(this.N).fill(1e9), q = []; this.ok = new Uint8Array(this.n);
    for (let s = 0; s < this.n; s++) if (this.fl[s] & F.TOWN) { this.ok[s] = 1; D[this.a[s]] = D[this.b[s]] = 0; }
    for (let i = 0; i < this.N; i++) if (D[i] === 0) q.push(i);
    if (!q.length) { this.ok.fill(1); return; }
    while (q.length) {
      const i = q.shift();
      for (let k = this.adjO[i]; k < this.adjO[i + 1]; k++) {
        const l = this.adj[k], s = l >> 1, e = l & 1 ? this.a[s] : this.b[s], d = D[i] + this.len[s];
        if (d <= lim) { this.ok[s] = 1; if (d < D[e]) { D[e] = d; q.push(e); } }
      }
    }
  }
  _grid() {
    const g = this.grid = new Map();
    for (let s = 0; s < this.n; s++) {
      let last = -1;
      for (let k = this.p0[s]; k < this.p0[s] + this.pn[s] - 1; k++) {
        const i0 = Math.floor(Math.min(this.x[k], this.x[k + 1]) / CELL), i1 = Math.floor(Math.max(this.x[k], this.x[k + 1]) / CELL);
        const j0 = Math.floor(Math.min(this.z[k], this.z[k + 1]) / CELL), j1 = Math.floor(Math.max(this.z[k], this.z[k + 1]) / CELL);
        for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
          const key = KEY(i, j); let c = g.get(key); if (!c) g.set(key, c = []);
          if (key !== last || c[c.length - 1] !== s) { if (c[c.length - 1] !== s) c.push(s); last = key; }
        }
      }
    }
  }
  /** closest point on the network. filter(seg)→bool. returns {s,d,x,z,dist,h} (h = heading of a→b there) */
  nearest(x, z, maxR = 400, filter = s => this.open(s)) {
    let best = null, bd = maxR * maxR; const seen = new Set(), ci = Math.floor(x / CELL), cj = Math.floor(z / CELL);
    for (let r = 0; r <= Math.ceil(maxR / CELL); r++) {
      if (best && Math.sqrt(bd) < (r - 1) * CELL) break;
      for (let i = ci - r; i <= ci + r; i++) for (let j = cj - r; j <= cj + r; j++) {
        if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r) continue;
        const c = this.grid.get(KEY(i, j)); if (!c) continue;
        for (const s of c) {
          if (seen.has(s)) continue; seen.add(s); if (!filter(s)) continue;
          for (let k = this.p0[s], e = k + this.pn[s] - 1; k < e; k++) {
            const ax = this.x[k], az = this.z[k], dx = this.x[k + 1] - ax, dz = this.z[k + 1] - az, L = dx * dx + dz * dz;
            const t = L > 0 ? clamp(((x - ax) * dx + (z - az) * dz) / L, 0, 1) : 0, px = ax + dx * t, pz = az + dz * t, d = (x - px) ** 2 + (z - pz) ** 2;
            if (d < bd) { bd = d; best = best || {}; best.s = s; best.d = this.cum[k] + Math.sqrt(L) * t; best.x = px; best.z = pz; best.k = k; best.t = t; best.h = Math.atan2(dx, -dz); }
          }
        }
      }
    }
    if (best) { best.dist = Math.sqrt(bd); const k = best.k, t = best.t; best.y = this.y[k] + (this.y[k + 1] - this.y[k]) * t; best.hw = (this.hwL[k] + this.hwR[k]) / 2; best.right = Math.sin(wrap(Math.atan2(x - best.x, -(z - best.z)) - best.h)) > 0; }
    return best;
  }
  idx(s, d) { let lo = this.p0[s], hi = lo + this.pn[s] - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (this.cum[m] <= d) lo = m; else hi = m; } return lo; }
  at(s, d, o = {}) {
    const k = this.idx(s, d), L = this.cum[k + 1] - this.cum[k], t = L > 0 ? clamp((d - this.cum[k]) / L, 0, 1) : 0;
    o.x = this.x[k] + (this.x[k + 1] - this.x[k]) * t; o.z = this.z[k] + (this.z[k + 1] - this.z[k]) * t; o.y = this.y[k] + (this.y[k + 1] - this.y[k]) * t;
    o.h = Math.atan2(this.x[k + 1] - this.x[k], -(this.z[k + 1] - this.z[k])); return o;
  }
  end(l) { return l & 1 ? this.a[l >> 1] : this.b[l >> 1]; }
  /** heading when leaving a lane's start / reaching its end, measured over ~12 m */
  hOut(l) { const s = l >> 1, r = Math.min(12, this.len[s]), p = this.at(s, l & 1 ? this.len[s] : 0, {}), q = this.at(s, l & 1 ? this.len[s] - r : r, {}); return Math.atan2(q.x - p.x, -(q.z - p.z)); }
  hIn(l) { return wrap(this.hOut(l ^ 1) + Math.PI); }
  /** legal onward lanes at the end of lane l, sorted left→right: [{l,turn,score}] */
  options(l, side = this.side) {
    const s = l >> 1, n = this.end(l), h = this.hIn(l), o = [], here = side || this.isSide(s);
    for (let k = this.adjO[n]; k < this.adjO[n + 1]; k++) {
      const m = this.adj[k], t = m >> 1; if (t === s && m === (l ^ 1)) continue;
      if (!this.open(t, here) || ((m & 1) && (this.fl[t] & F.ONEWAY))) continue;
      const turn = wrap(this.hOut(m) - h); let sc = Math.abs(turn) * 57.3;
      if (this.nm[t] >= 0 && this.nm[t] === this.nm[s]) sc -= 70; else if (this.rf[t] >= 0 && this.rf[t] === this.rf[s]) sc -= 60;
      if (this.isSide(t) && !this.isSide(s)) sc += 80; if (!this.isSide(t) && this.isSide(s)) sc -= 40;
      if (this.cl[t] === this.cl[s]) sc -= 8; if (Math.abs(turn) > 2.7) sc += 120;
      o.push({ l: m, turn, score: sc });
    }
    return o.sort((a, b) => a.turn - b.turn);
  }
  best(o) { let b = null; for (const q of o) if (!b || q.score < b.score) b = q; return b; }

  /** cheapest lane route. from:{s,d,dir}; goal(l)→cost to finish on lane l (or Infinity); returns {lanes,cost} */
  search(from, goal, side = this.side) {
    const n2 = this.n * 2, C = this._C || (this._C = new Float64Array(n2)), Pv = this._P || (this._P = new Int32Array(n2)); C.fill(Infinity); Pv.fill(-1);
    const heap = []; const push = (c, l) => { let i = heap.length; heap.push([c, l]); while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= c) break; heap[i] = heap[p]; i = p; } heap[i] = [c, l]; };
    const pop = () => { const r = heap[0], x = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= x[0]) break; heap[i] = heap[c]; i = c; } heap[i] = x; } return r; };
    // C[l] = cost at the START of lane l; starting lanes get a negative head start for the part already driven
    const L0 = from.s * 2 + from.dir, dd = from.dir ? this.len[from.s] - from.d : from.d;
    C[L0] = -dd; push(-dd, L0);
    if (!from.noTurn && !(this.fl[from.s] & F.ONEWAY)) { C[L0 ^ 1] = -(this.len[from.s] - dd) + 60; push(C[L0 ^ 1], L0 ^ 1); }
    let bl = -1, bc = Infinity;
    while (heap.length) {
      const [c, l] = pop(); if (c > C[l]) continue; if (c >= bc) break;
      const g = goal(l, c, l === L0 ? dd : l === (L0 ^ 1) ? this.len[from.s] - dd : -1); if (c + g < bc) { bc = c + g; bl = l; }
      const o = this.options(l, side), cc = c + this.len[l >> 1];
      if (!o.length) o.push({ l: l ^ 1, turn: 1.5 });
      for (const q of o) { const t = q.l >> 1, w = cc + Math.abs(q.turn) * 9 + (this.cls(t) === 'residential' ? this.len[t] * .06 : 0); if (w < C[q.l] - 1e-3) { C[q.l] = w; Pv[q.l] = l; push(w, q.l); } }
    }
    if (bl < 0) return null; const lanes = [bl]; let guard = 0; while (Pv[bl] >= 0 && guard++ < 5000) { bl = Pv[bl]; lanes.push(bl); if (bl === L0) break; }
    return { lanes: lanes.reverse(), cost: bc };
  }
  /** route from {s,d,dir} to {s,d} */
  route(from, to) {
    const g = (l, c, done) => {
      if (l >> 1 !== to.s) return Infinity; const g = l & 1 ? this.len[to.s] - to.d : to.d; return done >= 0 && g < done + 3 ? Infinity : g;
    };
    const r = this.search(from, g) || this.search(from, g, true); // private links only when there is no other way in
    if (!r) return null; const l = r.lanes[r.lanes.length - 1]; r.stop = l & 1 ? this.len[to.s] - to.d : to.d; return r;
  }
  /** nearest lane with unexplored street on it */
  frontier(from) { const g = (l, c, done) => done < 0 && this.street[l >> 1] && !this.planned.has(l >> 1) && this.unseen(l >> 1) > .12 ? 0 : Infinity; return this.search(from, g) || this.search(from, g, true); }

  /** measured cul-de-sac circles [[nodeX,nodeZ,centreX,centreZ,radius]]: dead ends there are driven round, keeping right */
  setBulbs(list) {
    this.bulb = new Map(); for (const [nx, nz, x, z, r] of list || []) { const n = this.nearest(nx, nz, 8); if (!n || r < 7) continue; const a = Math.hypot(this.json.nodes[2 * this.a[n.s]] - nx, this.json.nodes[2 * this.a[n.s] + 1] - nz), b = Math.hypot(this.json.nodes[2 * this.b[n.s]] - nx, this.json.nodes[2 * this.b[n.s] + 1] - nz); this.bulb.set(a < b ? this.a[n.s] : this.b[n.s], { x, z, r }); }
  }
  // explored cells of about 40 m
  _streets() {
    this.cell0 = new Int32Array(this.n + 1); let c = 0, m = 0; this.street = new Uint8Array(this.n);
    for (let s = 0; s < this.n; s++) { this.cell0[s] = c; if (this.isStreet(s)) { this.street[s] = 1; c += Math.max(1, Math.round(this.len[s] / 40)); m += this.len[s]; } }
    this.cell0[this.n] = c; this.total = m; this.seen = new Uint8Array(Math.ceil(c / 8)); this.seenM = 0; this.hash = this.n + '.' + c + '.' + Math.round(m); this.rev = 0;
  }
  mark(s, d) {
    if (!this.street[s]) return false; const a = this.cell0[s], n = this.cell0[s + 1] - a, c = a + clamp(Math.floor(d / this.len[s] * n), 0, n - 1), b = 1 << (c & 7);
    if (this.seen[c >> 3] & b) return false; this.seen[c >> 3] |= b; this.seenM += this.len[s] / n; this.rev++; return true;
  }
  has(c) { return this.seen[c >> 3] >> (c & 7) & 1; }
  unseen(s) { const a = this.cell0[s], e = this.cell0[s + 1]; if (a === e) return 0; let u = 0; for (let c = a; c < e; c++) u += 1 - this.has(c); return u / (e - a); }
  save() { let t = ''; for (const b of this.seen) t += String.fromCharCode(b); return btoa(t); }
  load(str) { try { const t = atob(str); if (t.length !== this.seen.length) return false; for (let i = 0; i < t.length; i++) this.seen[i] = t.charCodeAt(i); this._sum(); return true; } catch { return false; } }
  clearSeen() { this.seen.fill(0); this._sum(); }
  _sum() { let m = 0; for (let s = 0; s < this.n; s++) if (this.street[s]) m += (1 - this.unseen(s)) * this.len[s]; this.seenM = m; this.rev++; }

  /** Smooth right-lane path through a list of lanes, sampled every 0.5 m.
   *  stop: metres along the last lane to halt at; ut {i,d}: U-turn from lane i to its reverse, d metres along it.
   *  returns {n, x,z,y,h,v, leg (index into lanes), d (distance along the lane), cut[] (path index where the turn at the end of lane k begins)} */
  path(lanes, stop = -1, ut = null) {
    const X = [], Z = [], Y = [], G = [], D = [], cutS = []; const n = lanes.length, trimA = new Float32Array(n), trimB = new Float32Array(n);
    for (let i = 0; i + 1 < n; i++) {
      const A = lanes[i], B = lanes[i + 1], la = this.len[A >> 1], lb = this.len[B >> 1];
      if (B === (A ^ 1)) { const bb = !(ut && ut.i === i) && this.bulb?.get(this.end(A)); trimB[i] = ut && ut.i === i ? clamp(la - ut.d, .3, la - .3) : bb && la > bb.r * 2.4 ? bb.r * 1.9 : Math.min(4, la * .3); trimA[i + 1] = trimB[i]; continue; }
      const th = Math.abs(wrap(this.hOut(B) - this.hIn(A))), r = clamp(7 * Math.tan(Math.min(th, 2.4) / 2) + 3, 4, 14);
      trimB[i] = Math.min(r, la * .45); trimA[i + 1] = Math.min(r, lb * .45);
    }
    const push = (x, z, y, g, d) => { const k = X.length; if (k && Math.hypot(X[k - 1] - x, Z[k - 1] - z) < .05) return; X.push(x); Z.push(z); Y.push(y); G.push(g); D.push(d); };
    const lane = (l, d, o) => { // point in the right-hand lane, d along travel direction
      const s = l >> 1, dir = l & 1, L = this.len[s], q = dir ? L - d : d, k = this.idx(s, q), p0 = this.p0[s], pe = p0 + this.pn[s] - 1; this.at(s, q, o);
      const k0 = Math.max(p0, k - 1), k1 = Math.min(pe, k + 2); let h = Math.atan2(this.x[k1] - this.x[k0], -(this.z[k1] - this.z[k0])), w = 0, c = 0;
      const W = dir ? this.hwL : this.hwR; for (let i = Math.max(p0, k - 3); i <= Math.min(pe, k + 3); i++) { w += W[i]; c++; } w /= c || 1;
      let of = Math.min(w * .5, 1.8, Math.max(0, w - 1.35)); if (this.fl[s] & F.ONEWAY) of *= .2;
      if (dir) h += Math.PI; o.x += Math.cos(h) * of; o.z += Math.sin(h) * of; o.h = h; o.of = of; return o;
    };
    const o = {}, e = {}, a = {};
    for (let i = 0; i < n; i++) {
      const l = lanes[i], s = l >> 1, L = this.len[s], d0 = trimA[i], d1 = L - trimB[i], p0 = this.p0[s];
      if (i) { // connector from e (end of previous) to start of this lane
        lane(l, d0, a); const back = l === (lanes[i - 1] ^ 1), ds = Math.hypot(a.x - e.x, a.z - e.z), hL = back ? 5 : ds * .39, prevL = this.len[lanes[i - 1] >> 1];
        const bb = back && !(ut && ut.i === i - 1) && this.bulb?.get(this.end(lanes[i - 1]));
        if (bb && prevL > bb.r * 2.4) { const R = bb.r - 3.2, fx = Math.sin(e.h), fz = -Math.cos(e.h), M = 26; for (let k = 0; k <= M; k++) { const t = -.62 + k / M * (Math.PI + 1.24), f = Math.sin(t) * R, q = Math.cos(t) * R; push(bb.x + fx * f - fz * q, bb.z + fz * f + fx * q, a.y, k < M / 2 ? i - 1 : i, k < M / 2 ? prevL - trimB[i - 1] * (1 - 2 * k / M) : d0 * (2 * k / M - 1)); } lane(l, d0, o); push(o.x, o.z, o.y, i, d0); }
        else { const x1 = e.x + Math.sin(e.h) * hL, z1 = e.z - Math.cos(e.h) * hL, x2 = a.x - Math.sin(a.h) * hL, z2 = a.z + Math.cos(a.h) * hL, m = back ? 16 : Math.max(4, Math.ceil(ds / 1.2));
        for (let k = 1; k < m; k++) { const t = k / m, u = 1 - t, b0 = u * u * u, b1 = 3 * u * u * t, b2 = 3 * u * t * t, b3 = t * t * t; push(b0 * e.x + b1 * x1 + b2 * x2 + b3 * a.x, b0 * e.z + b1 * z1 + b2 * z2 + b3 * a.z, e.y + (a.y - e.y) * t, t < .5 ? i - 1 : i, t < .5 ? prevL - trimB[i - 1] * (1 - 2 * t) : d0 * (2 * t - 1)); } }
      }
      lane(l, d0, o); push(o.x, o.z, o.y, i, d0);
      const cnt = this.pn[s]; for (let k = 0; k < cnt; k++) { const c = this.cum[l & 1 ? p0 + cnt - 1 - k : p0 + k], d = l & 1 ? L - c : c; if (d > d0 + .3 && d < d1 - .3) { lane(l, d, o); push(o.x, o.z, o.y, i, d); } }
      lane(l, d1, e); push(e.x, e.z, e.y, i, d1); cutS.push(X.length - 1);
    }
    // resample 0.5 m
    const m = X.length, cum = new Float32Array(m); for (let k = 1; k < m; k++) cum[k] = cum[k - 1] + Math.hypot(X[k] - X[k - 1], Z[k] - Z[k - 1]);
    const N = Math.max(2, Math.floor(cum[m - 1] / .5) + 1), rx = new Float32Array(N), rz = new Float32Array(N), ry = new Float32Array(N), leg = new Uint16Array(N), d = new Float32Array(N);
    for (let i = 0, k = 0; i < N; i++) { const s = i * .5; while (k < m - 2 && cum[k + 1] < s) k++; const w = cum[k + 1] - cum[k], t = w > 0 ? clamp((s - cum[k]) / w, 0, 1) : 0; rx[i] = X[k] + (X[k + 1] - X[k]) * t; rz[i] = Z[k] + (Z[k + 1] - Z[k]) * t; ry[i] = Y[k] + (Y[k + 1] - Y[k]) * t; leg[i] = G[t < .5 ? k : k + 1]; d[i] = G[k] === G[k + 1] ? D[k] + (D[k + 1] - D[k]) * t : D[t < .5 ? k : k + 1]; }
    const cut = cutS.map(k => Math.floor(cum[k] / .5));
    // smooth: gaussian over ±3 m
    const K = 6, wt = []; let ws = 0; for (let i = -K; i <= K; i++) { const w = Math.exp(-((i * .5) ** 2) / (2 * 1.5 * 1.5)); wt.push(w); ws += w; }
    const sm = src => { const r = new Float32Array(N); for (let i = 0; i < N; i++) { const q = Math.min(K, i, N - 1 - i); if (q < K) { let s = 0, w = 0; for (let j = -q; j <= q; j++) { s += src[i + j] * wt[j + K]; w += wt[j + K]; } r[i] = s / w; } else { let s = 0; for (let j = -K; j <= K; j++) s += src[i + j] * wt[j + K]; r[i] = s / ws; } } return r; };
    const x = sm(rx), z = sm(rz), y = sm(ry), h = new Float32Array(N), v = new Float32Array(N);
    let ph = 0; for (let i = 0; i < N; i++) { const p = Math.max(0, i - 2), q = Math.min(N - 1, i + 2), dx = x[q] - x[p], dz = z[q] - z[p]; let a = dx * dx + dz * dz > 1e-6 ? Math.atan2(dx, -dz) : ph; if (i) a = ph + wrap(a - ph); h[i] = ph = a; } // unwrapped
    for (let i = 0; i < N; i++) { const p = Math.max(0, i - 4), q = Math.min(N - 1, i + 4), k = Math.abs(h[q] - h[p]) / ((q - p) * .5 || 1); v[i] = clamp(Math.sqrt(2.6 / Math.max(k, 1e-4)), 1.7, 40); }
    let endI = N - 1; if (stop >= 0) { for (let i = N - 1; i >= 0; i--) if (leg[i] === n - 1 && d[i] <= stop) { endI = i; break; } for (let i = endI; i < N; i++) v[i] = 0; } else v[N - 1] = 0;
    for (let i = N - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * 2.4 * .5));
    return { n: N, x, z, y, h, v, leg, d, cut, stopI: stop >= 0 ? endI : -1, lanes };
  }
}
