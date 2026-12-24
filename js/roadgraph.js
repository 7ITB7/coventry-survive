// Road network of Coventry: loading, spatial index, topology, routing, "streets explored" bookkeeping. No DOM, no THREE.
//
//   import {loadRoadGraph} from './roadgraph.js'
//   const g = await loadRoadGraph(base)              // base = url prefix of the app root, reads world/roads.json + roads.bin
//
// World axes: x east, z south (z = -north), y elevation, metres. heading h: forward = (sin h, -cos h) in (x,z).
// "seg" = segment index, "s" = metres from the segment's first point (node A), "dir" = +1 (A to B) or -1 (B to A).
//
// g.nearest(x,z,r=40,opt)     -> hit | null    opt {drive:true (skip foot-only), public:true (skip driveways, aisles, foot), heading, seg (sticky preference)}
//                                hit {seg,k,t,s,x,z,y,d (distance to centreline),lat (signed offset, + = right of A->B),hx,hz (unit A->B),hwL,hwR}
//                                surface height across the road: g.surfY(hit) (crown and bank included)
//                                NOTE: the hit object is reused unless you pass your own as the 5th argument.
// g.pointAt(seg,s,out)        -> {x,z,y,hx,hz,hwL,hwR}
// g.streetAt(x,z,r=30)        -> 'Main Street' | null (nearest named public road)      g.label(seg) -> {name,ref,text}
// g.arms(node)                -> [{seg,dir,h (heading leaving the node)}]
// g.turns(seg,dir)            -> choices at the end of seg travelling in dir: [{seg,dir,h,turn (rad, + = right),name,kind:'straight|left|right|uturn'}] sorted left to right
// g.straightOn(seg,dir)       -> the turn a driver following the road would take, or null at a dead end
// g.nextCross(seg,s,dir,max)  -> {name,seg,node,x,z,dist,through} next public cross street ahead, following the road
// g.route({x,z},{x,z},opt)    -> {len,time,legs:[{seg,dir,s0,s1}],pts:Float32Array[x,z,...],steps:[{name,len,turn,x,z}]} | null   (driveways only at the two ends)
// g.intersection(a,b)         -> {x,z,node} | null, by street names
// g.street(name)              -> {name,segs,len,cx,cz,bbox}    g.streets -> [names of the public streets in Coventry]
// g.tileRuns(i,j)             -> Int32Array [seg,k0,k1, ...] point intervals k0..k1 whose midpoints lie in the tile
// g.visit(seg,s)              -> true if this ~25 m piece is new    g.visitedStats() -> {len,total,frac}   g.streetVisited(name) -> 0..1
// g.saveVisited() -> string / g.loadVisited(string) / g.resetVisited()     g.isVisited(seg,s)
// g.stats                     -> {publicLen,driveLen,pathLen,segs,nodes}

export const F = { ONEWAY: 1, BRIDGE: 2, TOWN: 4, DRIVEWAY: 8, AISLE: 16, FOOT: 32, TUNNEL: 64 }
const X0 = -7680, Z0 = -7168, W = 15360, H = 14336, TILE = 512, CELL = 32, NX = W / CELL, NZ = H / CELL, PIECE = 25
// typical speeds (m/s) used as routing weights
const SPEED = { motorway: 28, trunk: 22, primary: 18, secondary: 17, tertiary: 15, unclassified: 11, residential: 11, service: 5, driveway: 4, parking_aisle: 4, link: 12, track: 3, cycleway: 3, footway: 1.4, path: 1.3, pedestrian: 1.4 }
const FOOTNAMES = new Set(['footway', 'path', 'cycleway', 'pedestrian', 'steps', 'bridleway', 'sidewalk', 'crosswalk'])

export async function loadRoadGraph(base = '') {
  const [j, b] = await Promise.all([
    fetch(base + 'world/roads.json').then(r => { if (!r.ok) throw Error('roads.json ' + r.status); return r.json() }),
    fetch(base + 'world/roads.bin').then(r => { if (!r.ok) throw Error('roads.bin ' + r.status); return r.arrayBuffer() })])
  return new RoadGraph(j, b)
}

export class RoadGraph {
  constructor(j, buf) {
    this.names = j.names; this.cls = j.cls; this.refs = j.refs; this.json = j
    const n = this.nSeg = j.segs.length, P = this.nPts = j.P || buf.byteLength / 20 | 0
    const f = (k) => new Float32Array(buf, k * P * 4, P)
    this.x = f(0); this.z = f(1); this.y = f(2); this.hwL = f(3); this.hwR = f(4)
    const ex = (nm) => { const k = (j.arrays || []).indexOf(nm); return k > 0 ? f(k) : null }
    this.bank = ex('bank'); this.conf = ex('conf'); this.crown = j.crown || 0     // surface(d) = y + bank*d - crown*|d|, d metres right of A->B
    this.speed = j.speed && j.speed.length === n ? j.speed : null                   // posted mph, 0 unknown
    this.name = new Int32Array(n); this.c = new Uint8Array(n); this.a = new Int32Array(n); this.b = new Int32Array(n)
    this.p0 = new Int32Array(n); this.pn = new Int32Array(n); this.surf = new Uint8Array(n); this.mark = new Uint8Array(n)
    this.fl = new Uint8Array(n); this.ref = new Int32Array(n); this.len = new Float32Array(n)
    this.nodes = Float32Array.from(j.nodes); const nN = this.nNode = j.nodes.length / 2
    this.cum = new Float32Array(P)
    const { x, z, cum } = this
    j.segs.forEach((s, i) => {
      this.name[i] = s[0]; this.c[i] = s[1]; this.a[i] = s[2]; this.b[i] = s[3]; this.p0[i] = s[4]; this.pn[i] = s[5]
      this.surf[i] = s[6]; this.mark[i] = s[7]; this.fl[i] = s[8] | (FOOTNAMES.has(j.cls[s[1]]) ? F.FOOT : 0); this.ref[i] = s[9] ?? -1
      let d = 0; cum[s[4]] = 0
      for (let k = s[4] + 1; k < s[4] + s[5]; k++) cum[k] = d += Math.hypot(x[k] - x[k - 1], z[k] - z[k - 1])
      this.len[i] = d
    })
    this.pubF = Uint8Array.from({ length: n }, (_, i) => !(this.fl[i] & (F.DRIVEWAY | F.AISLE | F.FOOT)) && !['track', 'driveway', 'parking_aisle'].includes(j.cls[this.c[i]]) && !(j.cls[this.c[i]] === 'service' && this.name[i] < 0) ? 1 : 0)
    // node -> arms (CSR). entry = seg*2 + (0: leaves from its A end, 1: from its B end)
    const st = this.adj0 = new Int32Array(nN + 1)
    for (let i = 0; i < n; i++) { st[this.a[i] + 1]++; st[this.b[i] + 1]++ }
    for (let i = 0; i < nN; i++) st[i + 1] += st[i]
    const cur = st.slice(0, nN), ad = this.adj = new Int32Array(st[nN])
    for (let i = 0; i < n; i++) { ad[cur[this.a[i]]++] = i * 2; ad[cur[this.b[i]]++] = i * 2 + 1 }
    // interval grid (CSR); an interval k joins points k and k+1
    this.segOf = new Int32Array(P)
    const cnt = new Int32Array(NX * NZ + 1), each = (fn) => {
      for (let i = 0; i < n; i++) for (let k = this.p0[i], e = k + this.pn[i] - 1; k < e; k++) {
        const cx0 = cl((Math.min(x[k], x[k + 1]) - X0) / CELL | 0, NX), cx1 = cl((Math.max(x[k], x[k + 1]) - X0) / CELL | 0, NX)
        const cz0 = cl((Math.min(z[k], z[k + 1]) - Z0) / CELL | 0, NZ), cz1 = cl((Math.max(z[k], z[k + 1]) - Z0) / CELL | 0, NZ)
        for (let c = cz0; c <= cz1; c++) for (let d = cx0; d <= cx1; d++) fn(c * NX + d, k, i)
      }
    }
    each((c, k, i) => { cnt[c + 1]++; this.segOf[k] = i })
    for (let i = 0; i < NX * NZ; i++) cnt[i + 1] += cnt[i]
    this.g0 = cnt; const gc = cnt.slice(0, -1); this.gi = new Int32Array(cnt[NX * NZ]); each((c, k) => { this.gi[gc[c]++] = k })
    // streets
    this.byName = new Map(); let pub = 0, drv = 0, foot = 0
    for (let i = 0; i < n; i++) {
      if (this.isPublic(i)) { if (this.inTown(i)) pub += this.len[i] } else if (this.fl[i] & F.FOOT) foot += this.len[i]; else drv += this.len[i]
      if (this.name[i] < 0 || !this.isPublic(i)) continue
      const nm = this.names[this.name[i]]; let s = this.byName.get(nm)
      if (!s) this.byName.set(nm, s = { name: nm, segs: [], len: 0, town: false, bbox: [1e9, 1e9, -1e9, -1e9] })
      s.segs.push(i); s.len += this.len[i]; if (this.inTown(i)) s.town = true
      for (let k = this.p0[i], e = k + this.pn[i]; k < e; k++) { const q = s.bbox; q[0] = Math.min(q[0], x[k]); q[1] = Math.min(q[1], z[k]); q[2] = Math.max(q[2], x[k]); q[3] = Math.max(q[3], z[k]) }
    }
    for (const s of this.byName.values()) { const m = this.pointAt(s.segs[s.segs.length >> 1], this.len[s.segs[s.segs.length >> 1]] / 2, {}); s.cx = m.x; s.cz = m.z }
    this.streets = [...this.byName.values()].filter(s => s.town).map(s => s.name).sort()
    this.stats = { publicLen: pub, driveLen: drv, pathLen: foot, segs: n, nodes: nN }
    // visited pieces
    this.v0 = new Int32Array(n + 1); for (let i = 0; i < n; i++) this.v0[i + 1] = this.v0[i] + this.pieces(i)
    this.vis = new Uint8Array(this.v0[n]); this.visLen = 0
    this._hit = mkHit(); this._tiles = null
  }

  /** a street the public drives on (named service roads included) */
  isPublic(i) { return this.pubF[i] === 1 }
  inTown(i) { return !!(this.fl[i] & F.TOWN) }
  isDrive(i) { return !(this.fl[i] & F.FOOT) }
  label(i) { const name = this.name[i] >= 0 ? this.names[this.name[i]] : null, ref = this.ref[i] >= 0 ? this.refs[this.ref[i]] : null; return { name, ref, text: name || ref || (this.fl[i] & F.DRIVEWAY ? 'Driveway' : this.fl[i] & F.AISLE ? 'Parking lot' : this.fl[i] & F.FOOT ? 'Trail' : 'Unnamed road') } }

  nearest(X, Z, r = 40, opt, out = this._hit) {
    const { x, z, gi, g0, segOf } = this, c0 = Math.max(0, (X - r - X0) / CELL | 0), c1 = Math.min(NX - 1, (X + r - X0) / CELL | 0), d0 = Math.max(0, (Z - r - Z0) / CELL | 0), d1 = Math.min(NZ - 1, (Z + r - Z0) / CELL | 0)
    let best = r * r, bk = -1, bt = 0; const pub = opt?.public, drv = opt?.drive, hd = opt?.heading, st = opt?.seg
    const fx = hd != null ? Math.sin(hd) : 0, fz = hd != null ? -Math.cos(hd) : 0
    for (let c = d0; c <= d1; c++) for (let d = c0; d <= c1; d++) for (let q = g0[c * NX + d], e = g0[c * NX + d + 1]; q < e; q++) {
      const k = gi[q], s = segOf[k]
      if (pub && !this.isPublic(s) || drv && this.fl[s] & F.FOOT) continue
      const ax = x[k], az = z[k], dx = x[k + 1] - ax, dz = z[k + 1] - az, l2 = dx * dx + dz * dz || 1e-9
      let t = ((X - ax) * dx + (Z - az) * dz) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t
      const ex = ax + dx * t - X, ez = az + dz * t - Z; let dd = ex * ex + ez * ez
      if (hd != null) { const c = Math.abs(dx * fx + dz * fz) / Math.sqrt(l2); dd = dd + (1 - c) * 36 }   // prefer the road we point along
      if (st === s) dd *= .5
      if (dd < best) { best = dd; bk = k; bt = t }
    }
    if (bk < 0) return null
    return this._fill(out, segOf[bk], bk, bt, X, Z)
  }
  _fill(o, seg, k, t, X, Z) {
    const { x, z, y, hwL, hwR, cum } = this, dx = x[k + 1] - x[k], dz = z[k + 1] - z[k], l = Math.hypot(dx, dz) || 1e-6
    o.seg = seg; o.k = k; o.t = t; o.s = cum[k] + l * t; o.x = x[k] + dx * t; o.z = z[k] + dz * t; o.y = y[k] + (y[k + 1] - y[k]) * t
    o.hx = dx / l; o.hz = dz / l; o.hwL = hwL[k] + (hwL[k + 1] - hwL[k]) * t; o.hwR = hwR[k] + (hwR[k + 1] - hwR[k]) * t
    if (X != null) { const ex = X - o.x, ez = Z - o.z; o.d = Math.hypot(ex, ez); o.lat = -ex * o.hz + ez * o.hx }
    return o
  }
  pointAt(seg, s, out = {}) {
    const { cum } = this; let lo = this.p0[seg], hi = lo + this.pn[seg] - 2; s = s < 0 ? 0 : s > this.len[seg] ? this.len[seg] : s
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (cum[m] <= s) lo = m; else hi = m - 1 }
    const l = cum[lo + 1] - cum[lo] || 1e-6; return this._fill(out, seg, lo, Math.min(1, (s - cum[lo]) / l))
  }
  /** pavement elevation at a hit's lateral offset (or at offset d, metres right of A->B) */
  surfY(h, d = h.lat) { const k = h.k, b = this.bank ? this.bank[k] + (this.bank[k + 1] - this.bank[k]) * h.t : 0, w = d > 0 ? h.hwR : h.hwL, q = Math.max(-w, Math.min(w, d)); return h.y + b * q - (this.crowned(h.seg) ? this.crown * Math.abs(q) : 0) }
  crowned(i) { return this.crown > 0 && (this.c[i] <= (this.json.maxCrownCls ?? 99) || this.cls[this.c[i]] === 'link') }
  streetAt(X, Z, r = 30) { const h = this.nearest(X, Z, r, { public: true }, this._h2 ||= mkHit()); return h && this.name[h.seg] >= 0 ? this.names[this.name[h.seg]] : null }

  arms(node) { const o = []; for (let q = this.adj0[node]; q < this.adj0[node + 1]; q++) { const s = this.adj[q] >> 1, dir = this.adj[q] & 1 ? -1 : 1; o.push({ seg: s, dir, h: this.headingOut(s, dir) }) } return o }
  /** heading when leaving the node at the start of travel in dir, measured over ~8 m */
  headingOut(s, dir) { const L = this.len[s], m = Math.min(8, L), a = this.pointAt(s, dir > 0 ? 0 : L, this._pa ||= {}), b = this.pointAt(s, dir > 0 ? m : L - m, this._pb ||= {}); return Math.atan2(b.x - a.x, -(b.z - a.z)) }
  endNode(s, dir) { return dir > 0 ? this.b[s] : this.a[s] }
  turns(s, dir, opt) {
    const hin = wrap(this.headingOut(s, -dir) + Math.PI), o = []
    for (const m of this.arms(this.endNode(s, dir))) {
      if (m.seg === s && m.dir === -dir) continue
      if (!opt?.foot && this.fl[m.seg] & F.FOOT && !(this.fl[s] & F.FOOT)) continue
      if (opt?.public && !this.isPublic(m.seg)) continue
      m.turn = wrap(m.h - hin); m.name = this.label(m.seg).text; const a = Math.abs(m.turn)
      m.kind = a < .52 ? 'straight' : a > 2.8 ? 'uturn' : m.turn < 0 ? 'left' : 'right'; o.push(m)
    }
    return o.sort((p, q) => p.turn - q.turn)
  }
  straightOn(s, dir) {
    let b = null, bs = 1e9
    for (const t of this.turns(s, dir)) {
      let c = Math.abs(t.turn); if (this.isPublic(s) && !this.isPublic(t.seg)) c += 3
      if (this.name[t.seg] !== this.name[s]) c += .7; if (this.c[t.seg] !== this.c[s]) c += .25
      if (t.dir < 0 && this.fl[t.seg] & F.ONEWAY) c += 2
      if (c < bs) { bs = c; b = t }
    }
    return b
  }
  nextCross(s, at, dir, max = 1500) {
    let d = dir > 0 ? this.len[s] - at : at
    for (let g = 0; g < 200 && d < max; g++) {
      const n = this.endNode(s, dir), on = this.straightOn(s, dir)
      for (const t of this.turns(s, dir, { public: true })) if (this.name[t.seg] >= 0 && this.name[t.seg] !== this.name[s])
        return { name: this.names[this.name[t.seg]], seg: t.seg, node: n, x: this.nodes[2 * n], z: this.nodes[2 * n + 1], dist: d, through: !!on && t.seg !== on.seg }
      if (!on || !this.isPublic(on.seg)) return null
      s = on.seg; dir = on.dir; d += this.len[s]
    }
    return null
  }

  /** fastest path; driveways, aisles and foot paths are only used in the pieces touching the two ends (opt.walk: everything allowed) */
  route(A, B, opt = {}) {
    const w = opt.walk, fo = w ? undefined : { drive: true }
    const a = this.nearest(A.x, A.z, 400, fo, mkHit()), b = this.nearest(B.x, B.z, 400, fo, mkHit()); if (!a || !b) return null
    if (a.seg === b.seg) return this._mkRoute([{ seg: a.seg, dir: b.s >= a.s ? 1 : -1, s0: a.s, s1: b.s }], Math.abs(a.s - b.s) / this.spd(a.seg, w))
    const N = this.nNode, g = new Float32Array(N).fill(Infinity), from = new Int32Array(N).fill(-1), done = new Uint8Array(N), hp = new Heap(), nd = this.nodes, vmax = w ? 1.5 : 23
    const hx = B.x, hz = B.z, hh = (n) => Math.hypot(nd[2 * n] - hx, nd[2 * n + 1] - hz) / vmax
    // "end zones": private ways connected to the start / goal
    const zone = new Set(); if (!w) for (const h of [a, b]) this._zone(h.seg, zone)
    const push = (n, c, f) => { if (c < g[n]) { g[n] = c; from[n] = f; hp.push(n, c + hh(n)) } }
    const va = this.spd(a.seg, w), one = this.fl[a.seg] & F.ONEWAY && !w
    push(this.b[a.seg], (this.len[a.seg] - a.s) / va, a.seg * 2); if (!one) push(this.a[a.seg], a.s / va, a.seg * 2 + 1)
    const vb = this.spd(b.seg, w), gA = b.s / vb, gB = this.fl[b.seg] & F.ONEWAY && !w ? Infinity : (this.len[b.seg] - b.s) / vb
    let best = Infinity, bn = -1
    while (hp.n) {
      const n = hp.pop(); if (done[n]) continue; done[n] = 1; if (g[n] + 0 >= best) break
      if (n === this.a[b.seg] && g[n] + gA < best) { best = g[n] + gA; bn = n } if (n === this.b[b.seg] && g[n] + gB < best) { best = g[n] + gB; bn = n }
      for (let q = this.adj0[n]; q < this.adj0[n + 1]; q++) {
        const e = this.adj[q], s = e >> 1, rev = e & 1, m = rev ? this.a[s] : this.b[s]
        if (done[m]) continue
        if (!w) { if (this.fl[s] & F.FOOT || rev && this.fl[s] & F.ONEWAY || !this.isPublic(s) && !zone.has(s)) continue }
        push(m, g[n] + this.len[s] / this.spd(s, w) + (w ? 0 : 1.2), e)
      }
    }
    if (bn < 0) return null
    const legs = []; let n = bn
    legs.push(bn === this.a[b.seg] ? { seg: b.seg, dir: 1, s0: 0, s1: b.s } : { seg: b.seg, dir: -1, s0: this.len[b.seg], s1: b.s })
    for (let gd = 0; gd < 1e5; gd++) {
      const e = from[n], s = e >> 1, rev = e & 1; n = rev ? this.b[s] : this.a[s]
      if (s === a.seg && (from[n] < 0 || g[n] >= g[rev ? this.a[s] : this.b[s]])) { legs.push({ seg: s, dir: rev ? -1 : 1, s0: a.s, s1: rev ? 0 : this.len[s] }); break }
      legs.push({ seg: s, dir: rev ? -1 : 1, s0: rev ? this.len[s] : 0, s1: rev ? 0 : this.len[s] })
    }
    return this._mkRoute(legs.reverse(), best)
  }
  spd(s, walk) { return walk ? 1.4 : SPEED[this.cls[this.c[s]]] || 8 }
  _zone(s, set) { if (this.isPublic(s) || set.has(s) || set.size > 400) return; set.add(s); for (const n of [this.a[s], this.b[s]]) for (let q = this.adj0[n]; q < this.adj0[n + 1]; q++) { const t = this.adj[q] >> 1; if (this.isDrive(t)) this._zone(t, set) } }
  _mkRoute(legs, time) {
    const pts = [], steps = []; let len = 0, p = {}
    for (const l of legs) {
      const d = Math.abs(l.s1 - l.s0), nm = this.label(l.seg).text; this.pointAt(l.seg, l.s0, p)
      const last = steps[steps.length - 1]
      if (last && last.name === nm) last.len += d; else { const h = wrap(this._hd(l, true)), t = last ? wrap(h - last._h) : 0; steps.push({ name: nm, len: d, turn: t, x: p.x, z: p.z }) }
      steps[steps.length - 1]._h = this._hd(l, false); pts.push(p.x, p.z); len += d
      const k0 = this.p0[l.seg], k1 = k0 + this.pn[l.seg]
      if (l.dir > 0) { for (let k = k0; k < k1; k++) if (this.cum[k] > l.s0 && this.cum[k] < l.s1) pts.push(this.x[k], this.z[k]) } else for (let k = k1 - 1; k >= k0; k--) if (this.cum[k] < l.s0 && this.cum[k] > l.s1) pts.push(this.x[k], this.z[k])
    }
    const e = legs[legs.length - 1]; this.pointAt(e.seg, e.s1, p); pts.push(p.x, p.z)
    return { len, time, legs, pts: Float32Array.from(pts), steps }
  }
  _hd(l, start) { const p = this.pointAt(l.seg, start ? l.s0 : l.s1, {}); return Math.atan2(p.hx * l.dir, -p.hz * l.dir) }

  street(name) { return this.byName.get(name) || null }
  intersection(a, b) {
    const A = this.byName.get(a), B = this.byName.get(b); if (!A || !B) return null
    const s = new Set(); for (const i of A.segs) { s.add(this.a[i]); s.add(this.b[i]) }
    for (const i of B.segs) for (const n of [this.a[i], this.b[i]]) if (s.has(n)) return { node: n, x: this.nodes[2 * n], z: this.nodes[2 * n + 1] }
    return null
  }

  tileRuns(i, j) {
    if (!this._tiles) {
      const m = this._tiles = new Map(), { x, z } = this
      for (let s = 0; s < this.nSeg; s++) {
        let pk = -1, k0 = 0; const e = this.p0[s] + this.pn[s] - 1
        for (let k = this.p0[s]; k <= e; k++) {
          const key = k < e ? Math.floor(((x[k] + x[k + 1]) / 2 - X0) / TILE) + 30 * Math.floor(((z[k] + z[k + 1]) / 2 - Z0) / TILE) : -2
          if (key !== pk) { if (pk >= 0) { let l = m.get(pk); if (!l) m.set(pk, l = []); l.push(s, k0, k) } pk = key; k0 = k }
        }
      }
      for (const [k, l] of m) m.set(k, Int32Array.from(l))
    }
    return this._tiles.get(i + 30 * j) || new Int32Array(0)
  }

  pieces(i) { return Math.max(1, Math.round(this.len[i] / PIECE)) }
  _piece(seg, s) { const n = this.pieces(seg); return this.v0[seg] + Math.min(n - 1, Math.max(0, s / (this.len[seg] || 1) * n | 0)) }
  isVisited(seg, s) { return !!this.vis[this._piece(seg, s)] }
  visit(seg, s) { const p = this._piece(seg, s); if (this.vis[p]) return false; this.vis[p] = 1; if (this.isPublic(seg) && this.inTown(seg)) this.visLen += this.len[seg] / this.pieces(seg); return true }
  visitedStats() { return { len: this.visLen, total: this.stats.publicLen, frac: this.visLen / this.stats.publicLen } }
  segVisited(i) { let c = 0; for (let p = this.v0[i]; p < this.v0[i + 1]; p++) c += this.vis[p]; return c / (this.v0[i + 1] - this.v0[i]) }
  streetVisited(name) { const s = this.byName.get(name); if (!s) return 0; let a = 0; for (const i of s.segs) a += this.segVisited(i) * this.len[i]; return a / s.len }
  saveVisited() { // key = piece count (so a rebuilt graph is recognised), then run lengths in base 36
    const o = []; let v = 0, r = 0; for (let i = 0; i < this.vis.length; i++) { if (this.vis[i] !== v) { o.push(r.toString(36)); v ^= 1; r = 0 } r++ } o.push(r.toString(36)); return this.vis.length + ':' + o.join('.')
  }
  loadVisited(t) {
    if (!t) return false; const [n, b] = t.split(':'); if (+n !== this.vis.length || !b) return false
    let i = 0, v = 0; for (const q of b.split('.')) { const e = i + parseInt(q, 36); if (v) this.vis.fill(1, i, e); i = e; v ^= 1 }
    this.visLen = 0; for (let s = 0; s < this.nSeg; s++) if (this.isPublic(s) && this.inTown(s)) this.visLen += this.segVisited(s) * this.len[s]; return true
  }
  resetVisited() { this.vis.fill(0); this.visLen = 0 }
}
export const wrap = (a) => { a = (a + Math.PI) % (2 * Math.PI); return (a < 0 ? a + 2 * Math.PI : a) - Math.PI }
const cl = (v, n) => v < 0 ? 0 : v >= n ? n - 1 : v
const mkHit = () => ({ seg: -1, k: 0, t: 0, s: 0, x: 0, z: 0, y: 0, d: 0, lat: 0, hx: 0, hz: 0, hwL: 0, hwR: 0 })
class Heap { constructor() { this.k = []; this.v = []; this.n = 0 }
  push(k, v) { let i = this.n++; while (i) { const p = (i - 1) >> 1; if (this.v[p] <= v) break; this.k[i] = this.k[p]; this.v[i] = this.v[p]; i = p } this.k[i] = k; this.v[i] = v }
  pop() { const r = this.k[0], n = --this.n, k = this.k[n], v = this.v[n]; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && this.v[c + 1] < this.v[c]) c++; if (this.v[c] >= v) break; this.k[i] = this.k[c]; this.v[i] = this.v[c]; i = c } this.k[i] = k; this.v[i] = v; return r } }
