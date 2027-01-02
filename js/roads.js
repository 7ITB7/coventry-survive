import { GLK, LK } from './look.js'
import { SKYFN, DOMFN, clouds, skyU } from './sky.js'
// Road, driveway and path surfaces: one blended ribbon mesh per tile + one opaque "structure" mesh (bridges, curbs).
// All pavement detail (wheel paths, cracks, sealing, patches, paint, sand, leaves, ploughed snow) is computed in the fragment
// shader from (u = lateral metres, v = metres along the street, e = metres inside the pavement edge).
// Painter's algorithm inside the mesh (no depth write): bodies by importance, then mouths of side roads, then paint decals.
import { loadRoadGraph, F, wrap } from './roadgraph.js'

const RANK = { motorway: 8, trunk: 7, primary: 6, secondary: 5, tertiary: 4, unclassified: 3, residential: 3, living_street: 3, link: 3.5, service: 2, driveway: 1.5, parking_aisle: 1.3, track: 1.2, cycleway: .8, pedestrian: .6, footway: .5, sidewalk: .45, path: .4, steps: .3, crosswalk: .05 }
const K = { asph: 0, gravel: 1, dirt: 2, conc: 3, dust: 4, paint: 5, wood: 6, drive: 7 }
const h1 = (n) => { n = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); n ^= n >>> 13; n = Math.imul(n, 0xc2b2ae35); n ^= n >>> 16; return (n >>> 0) / 4294967296 }
const hs = (s) => { let h = 7; for (let i = 0; i < s.length; i++) h = Math.imul(h, 31) + s.charCodeAt(i) | 0; return h }
const clamp = (v, a, b) => v < a ? a : v > b ? b : v

export default async function create(ctx) {
  const { THREE, u: U } = ctx
  const g = ctx.roads || (ctx.roads = await loadRoadGraph(ctx.base || ''))
  const G = new Geo(g); G.rail = ctx.world?.rail || await fetch((ctx.base || '') + 'world/rail.json').then(r => r.ok ? r.json() : null).catch(() => null)
  G.setBulbs(ctx.world?.bulbs || await fetch((ctx.base || '') + 'world/bulbs.json').then(r => r.ok ? r.json() : null).catch(() => null))
  G.setPave(ctx.world?.pave || await fetch((ctx.base || '') + 'world/pave.json').then(r => r.ok ? r.json() : null).catch(() => null))
  if (G.rail) G.rail = { ...G.rail, lines: joinLines(G.rail.lines) }
  await G.chains(ctx.idle)
  const mat = roadMaterial(ctx), smat = structMaterial(ctx)
  const live = new Map()
  const api = {
    graph: g, geo: G, material: mat,
    async addTile(tile) {
      const ex = ctx.exact, H = ctx.height, b = await G.build(tile, ex ? (x, z) => ex(x, z) ? H(x, z) : null : H, ctx)
      if (!b || tile.dead) return
      const o = { meshes: [] }
      if (b.n) {
        const geo = new THREE.BufferGeometry()
        geo.setAttribute('position', new THREE.BufferAttribute(b.pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(b.nor, 3, true))
        geo.setAttribute('aA', new THREE.BufferAttribute(b.aA, 4)); geo.setAttribute('aB', new THREE.BufferAttribute(b.aB, 4, true)); geo.setAttribute('aC', new THREE.BufferAttribute(b.aC, 4, true))
        // where the pavement runs on into a car park or apron there is no sandy shoulder
        const lot = new Uint8Array(b.n * 4), D8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [.7, .7], [-.7, .7], [.7, -.7], [-.7, -.7]]
        if (ctx.cover) for (let i = 0; i < b.n; i++) { const X = b.pos[i * 3] + tile.cx, Z = b.pos[i * 3 + 2] + tile.cz, r = Math.min(9, Math.max(0, b.aA[i * 4 + 2])) + 1.1; let k = 0; for (; k < 8; k++) { const c = ctx.cover(X + D8[k][0] * r, Z + D8[k][1] * r); if (c !== 4 && c !== 10 && c !== 13) break } if (k === 8) lot[i * 4] = 255 }
        geo.setAttribute('aD', new THREE.BufferAttribute(lot, 4, true))
        geo.setIndex(new THREE.BufferAttribute(b.idx, 1)); geo.computeBoundingSphere(); geo.boundingSphere.radius += 1
        const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; m.castShadow = false; m.renderOrder = -10; m.name = 'road'; m.matrixAutoUpdate = false; tile.group.add(m); o.meshes.push(m)
      }
      if (b.sn) {
        const geo = new THREE.BufferGeometry()
        geo.setAttribute('position', new THREE.BufferAttribute(b.spos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(b.snor, 3, true)); geo.setAttribute('color', new THREE.BufferAttribute(b.scol, 3, true))
        geo.computeBoundingSphere()
        const m = new THREE.Mesh(geo, smat); m.receiveShadow = m.castShadow = true; m.name = 'roadstruct'; m.matrixAutoUpdate = false; tile.group.add(m); o.meshes.push(m)
      }
      live.set(tile, o)
    },
    removeTile(tile) { const o = live.get(tile); if (!o) return; for (const m of o.meshes) { m.removeFromParent(); m.geometry.dispose() } live.delete(tile) },
    update() {},
    setQuality(q) { const l = q <= 0 ? 0 : q >= 2 ? 2 : 1; if (mat.defines.RQ !== l) { mat.defines.RQ = l; mat.needsUpdate = true } },
    setSeason() {},
    dispose() { for (const t of [...live.keys()]) api.removeTile(t); mat.dispose(); smat.dispose() }
  }
  api.setQuality(ctx.quality ?? 2)
  return api
}

// ---------------------------------------------------------------- geometry
export class Geo {
  constructor(g) {
    this.g = g; this.ni = new Array(g.nNode); this.pc = new Map()
    this.rank = Float32Array.from({ length: g.nSeg }, (_, i) => (RANK[g.cls[g.c[i]]] || 2))
    this.pub = Uint8Array.from({ length: g.nSeg }, (_, i) => g.isPublic(i) ? 2 : g.fl[i] & F.FOOT ? 0 : 1)      // 2 road, 1 driveway/aisle, 0 foot
    // smoothed half widths and centre offset (paint is centred on the pavement, not on the mapped line)
    const P = g.nPts, hw = this.hw = new Float32Array(P), off = this.off = new Float32Array(P)
    for (let i = 0; i < g.nSeg; i++) {
      const a = g.p0[i], e = a + g.pn[i]
      for (let k = a; k < e; k++) { let s = 0, o = 0, w = 0; for (let d = -3; d <= 3; d++) { const q = clamp(k + d, a, e - 1), c = 4 - Math.abs(d); s += c * (g.hwL[q] + g.hwR[q]) / 2; o += c * (g.hwR[q] - g.hwL[q]) / 2; w += c } hw[k] = clamp(s / w, .4, 14); off[k] = clamp(o / w, -3, 3) }
    }
  }
  kind(s) {
    const g = this.g, sf = g.surf[s], c = g.cls[g.c[s]]
    if (sf === 3 && c !== 'sidewalk' && g.fl[s] & F.BRIDGE) return K.wood
    if (g.fl[s] & F.FOOT) return sf === 0 || sf === 3 ? (c === 'footway' || c === 'pedestrian' || c === 'sidewalk' || c === 'steps' ? K.conc : K.drive) : c === 'cycleway' ? K.dust : K.dirt
    return sf === 1 ? K.gravel : sf === 2 ? K.dirt : g.isPublic(s) ? K.asph : K.drive
  }
  sh(s) { const p = this.pub[s], r = this.rank[s]; return p === 2 ? (r >= 4 ? 1.15 : .8) : p === 1 ? .4 : .3 }

  /** node topology: which two arms run through, which are side arms */
  node(n) {
    let I = this.ni[n]; if (I) return I
    const g = this.g, arms = g.arms(n); I = this.ni[n] = { arms, m: null, x: g.nodes[2 * n], z: g.nodes[2 * n + 1], t: null }
    let best = -1e9; const top = Math.max(...arms.map(a => this.pub[a.seg]))
    for (let i = 0; i < arms.length; i++) for (let j = i + 1; j < arms.length; j++) {
      const a = arms[i], b = arms[j]; if (this.pub[a.seg] !== top || this.pub[b.seg] !== top || a.seg === b.seg || arms.length > 2 && Math.min(this.rank[a.seg], this.rank[b.seg]) < .1) continue
      const bend = Math.abs(wrap(a.h - b.h + Math.PI)); if (bend > 2.2 && arms.length > 2) continue
      const sc = this.rank[a.seg] + this.rank[b.seg] - 1.3 * bend - (g.name[a.seg] !== g.name[b.seg] ? .7 : 0) - (g.surf[a.seg] !== g.surf[b.seg] ? .8 : 0)
      if (sc > best) { best = sc; I.m = [i, j]; I.bend = bend }
    }
    if (!I.m) { let bi = 0; arms.forEach((a, i) => { if (this.rank[a.seg] > this.rank[arms[bi].seg]) bi = i }); I.m = [bi]; I.bend = 0 }
    return I
  }
  armIdx(I, s, dir) { for (let i = 0; i < I.arms.length; i++) if (I.arms[i].seg === s && I.arms[i].dir === dir) return i; return -1 }
  /** centre point of the pavement at arc length s, going outward from the node */
  cpt(seg, dir, t, o = {}) {
    const g = this.g, L = g.len[seg], p = g.pointAt(seg, dir > 0 ? t : L - t, o), k = p.k, f = p.t
    p.w = this.hw[k] + (this.hw[k + 1] - this.hw[k]) * f; const c = this.off[k] + (this.off[k + 1] - this.off[k]) * f, B = g.bank
    p.bk = B ? B[k] + (B[k + 1] - B[k]) * f : 0; p.of = c; p.y += p.bk * c                    // bank as seen along A->B, height at the pavement centre
    p.x += -p.hz * c; p.z += p.hx * c; return p
  }
  /** shared joint of a through node: position, tangent (from arm m0 to arm m1) and rounded corner pieces */
  joint(n) {
    const I = this.node(n); if (I.t) return I.t
    const [i, j] = I.m, a = I.arms[i], b = I.arms[j], g = this.g
    const A = this.cpt(a.seg, a.dir, 0, {}), B = this.cpt(b.seg, b.dir, 0, {}), N = { x: (A.x + B.x) / 2, z: (A.z + B.z) / 2, y: (A.y + B.y) / 2 }, w = (A.w + B.w) / 2
    const la = g.len[a.seg], lb = g.len[b.seg], T = Math.min(la * .45, lb * .45, I.bend < .12 ? Math.min(3, la * .3) : clamp(w * Math.tan(Math.min(I.bend, 2.4) / 2) * 1.6 + 1.5, 2, 16))
    const pa = this.cpt(a.seg, a.dir, T, {}), pb = this.cpt(b.seg, b.dir, T, {})
    const ba = -pa.bk * a.dir, bb = pb.bk * b.dir                                               // bank along the direction arm m0 -> arm m1
    const q = (t) => { const s = 1 - t; return { x: s * s * pa.x + 2 * s * t * N.x + t * t * pb.x, z: s * s * pa.z + 2 * s * t * N.z + t * t * pb.z, y: s * s * pa.y + 2 * s * t * N.y + t * t * pb.y, w: (s * pa.w + t * pb.w) * .5 + w * .5, bk: s * ba + t * bb } }
    const m = q(.5); let tx = pb.x - pa.x, tz = pb.z - pa.z; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l
    const ns = I.bend < .12 ? 1 : Math.ceil(I.bend * 3) + 1, ha = [], hb = []
    for (let k = 0; k < ns; k++) { const t = k / ns * .5; ha.push(q(t)); hb.push(q(1 - t)) }          // from the outer end towards the joint
    return I.t = { x: m.x, z: m.z, y: m.y, w: m.w, bk: m.bk, tx, tz, T, half: { [i]: ha, [j]: hb } }
  }
  /** end description for seg at the end from which "dir" leaves */
  end(seg, dir) {
    const g = this.g, n = dir > 0 ? g.a[seg] : g.b[seg], I = this.node(n), i = this.armIdx(I, seg, dir)
    if (I.m.length === 2 && (I.m[0] === i || I.m[1] === i)) return { type: 'thru', n, I, i, j: this.joint(n) }
    if (I.m.length === 1 && I.m[0] === i) return { type: 'dead', n, I, i }
    return { type: 'side', n, I, i }
  }
  /** polyline of the main road around a node (for side roads to find its edge) */
  mainLine(n) {
    const I = this.node(n); if (I.ml) return I.ml
    const o = []; const arm = (q) => { const a = I.arms[q], r = [], L = Math.min(this.g.len[a.seg], 40); const st = I.m.length === 2 ? this.joint(n).T : 0; for (let t = st; t < L + 2.5; t += 2.5) r.push(this.cpt(a.seg, a.dir, Math.min(t, L), {})); return r }
    if (I.m.length === 2) { const J = this.joint(n), a = arm(I.m[0]).reverse(), b = arm(I.m[1]); o.push(...a, ...J.half[I.m[0]].slice(1), J, ...J.half[I.m[1]].slice(1).reverse(), ...b) } else o.push(...arm(I.m[0]))
    return I.ml = o.map(p => ({ x: p.x, z: p.z, w: p.w, y: p.y }))
  }
  near(ml, x, z) { let b = 1e9, r = null; for (let i = 0; i + 1 < ml.length; i++) { const A = ml[i], B = ml[i + 1], dx = B.x - A.x, dz = B.z - A.z, l = dx * dx + dz * dz; if (l < 1e-6) continue; const t = clamp(((x - A.x) * dx + (z - A.z) * dz) / l, 0, 1), px = A.x + dx * t, pz = A.z + dz * t, d = Math.hypot(x - px, z - pz); if (d < b) { b = d; r = { d, w: A.w + (B.w - A.w) * t, nx: (x - px) / (d || 1), nz: (z - pz) / (d || 1), y: A.y + (B.y - A.y) * t } } } return r }
  /** where a side road leaves the main pavement: arc length from the node of the point 0.6 m inside the main edge */
  mouth(seg, dir) {
    const key = seg * 2 + (dir > 0 ? 0 : 1), c = (this.mc ||= new Map()).get(key); if (c !== undefined) return c
    const g = this.g, n = dir > 0 ? g.a[seg] : g.b[seg], ml = this.mainLine(n), L = g.len[seg], p = {}, X = g.nodes[2 * n], Z = g.nodes[2 * n + 1], bb = (this.bulbs || []).find(b => Math.hypot(b.x - X, b.z - Z) < b.r + 4); let r = null
    for (let t = 0; t <= Math.min(L, 45); t += .25) {
      this.cpt(seg, dir, t, p); const q = this.near(ml, p.x, p.z); if (!q) break
      if (bb) { const dx = p.x - bb.x, dz = p.z - bb.z, d = Math.hypot(dx, dz); if (d < bb.r + 2) { if (d < bb.r - .5) continue; q.d = 99; q.nx = dx / d; q.nz = dz / d } }       // cul-de-sac circle
      const ft = this.pub[seg] === 0 && this.pub[this.node(n).arms[this.node(n).m[0]].seg]; if (ft ? q.d >= q.w - .06 : q.d >= q.w - .6 || q.d >= q.w * .75) { // direction of the side road there
        const c = Math.abs(p.hx * q.nx + p.hz * q.nz)
        r = { t, nx: q.nx, nz: q.nz, sin: clamp(c, ft ? .8 : .42, 1), w: p.w, inn: ft ? .06 : Math.min(.6, q.w * .25) }; break
      }
    }
    this.mc.set(key, r); return r
  }
  curbR(s) { const p = this.pub[s]; return p === 2 ? (this.rank[s] >= 4 ? 9 : 7) : p === 1 ? (this.g.fl[s] & F.AISLE ? 2.2 : 1.5) : .35 }

  /** assign continuous street coordinates and pavement age along through roads */
  async chains(idle) {
    const g = this.g, n = g.nSeg; this.v0 = new Float32Array(n); this.sg = new Int8Array(n); this.seed = new Uint8Array(n); this.age = new Uint8Array(n)
    let c = 0, t0 = now()
    for (let s = 0; s < n; s++) {
      if (this.sg[s]) continue; const sd = g.name[s] >= 0 ? hs(g.names[g.name[s]]) : s * 7 + 3
      const st = [[s, 1, 0]]; this.sg[s] = 1; c++
      let ch = 0
      for (const d0 of [1, -1]) { // walk both ways from s
        let q = s, d = d0
        for (let k = 0; k < 4000; k++) {
          const I = this.node(g.endNode(q, d)); if (I.m.length < 2) break
          const i = this.armIdx(I, q, -d); if (i !== I.m[0] && i !== I.m[1]) break
          const o = I.arms[i === I.m[0] ? I.m[1] : I.m[0]]; if (this.sg[o.seg] || g.name[o.seg] !== g.name[q] || g.surf[o.seg] !== g.surf[q]) break
          // street coordinate at the joint, as seen from q
          const vq = this.v0[q] + (this.sg[q] > 0 ? (d > 0 ? g.len[q] : 0) : (d > 0 ? -g.len[q] : 0))
          this.sg[o.seg] = this.sg[q] * d * o.dir; this.v0[o.seg] = o.dir > 0 ? vq : vq + (this.sg[o.seg] > 0 ? -g.len[o.seg] : g.len[o.seg])
          q = o.seg; d = o.dir; st.push([q]); ch++
        }
      }
      for (const [q] of st) {
        const major = this.rank[q] >= 4, r = h1(sd), r2 = h1(sd + 99); this.seed[q] = r * 255
        // pavement age 0 new .. 1 old: generated (hash of the street name), state routes are kept in better shape
        this.age[q] = 255 * (this.pub[q] === 2 ? (major ? .18 + .5 * r2 : .3 + .7 * r2) : r2)
      }
      if (idle && now() - t0 > 7) { await idle(); t0 = now() }
    }
  }

  /** centre path of a segment with its end treatments -> array of sections */
  path(seg) {
    let P = this.pc.get(seg); if (P) return P
    const g = this.g, L = g.len[seg], A = this.end(seg, 1), B = this.end(seg, -1), S = []
    let s0 = 0, s1 = L; const mA = A.type === 'side' ? this.mouth(seg, 1) : null, mB = B.type === 'side' ? this.mouth(seg, -1) : null
    if (A.type === 'side' && !mA || B.type === 'side' && !mB) { P = { S: [], A, B }; this.pc.set(seg, P); return P }       // lies inside the main pavement
    if (A.type === 'thru') s0 = A.j.T; if (mA) s0 = mA.t; if (B.type === 'thru') s1 = L - B.j.T; if (mB) s1 = L - mB.t
    if (s1 - s0 < .3) { if (A.type !== 'thru' && B.type !== 'thru') { P = { S: [], A, B }; this.pc.set(seg, P); return P } const m = clamp((s0 + s1) / 2, 0, L); s0 = Math.min(s0, m); s1 = Math.max(s1, m) }
    const at = (s) => { const p = this.cpt(seg, 1, clamp(s, 0, L), {}); return { x: p.x, z: p.z, y: p.y, w: p.w, bk: p.bk, s: clamp(s, 0, L), al: 1, tx: p.hx, tz: p.hz, k: p.k } }
    // extra stations
    const st = new Set(); const add = (s) => { if (s > s0 + .05 && s < s1 - .05) st.add(Math.round(s * 100) / 100) }
    for (let k = g.p0[seg]; k < g.p0[seg] + g.pn[seg]; k++) add(g.cum[k])
    // openings for side roads in our shoulder: [s, halfWidth, side]
    const open = []; for (const [E, d] of [[A, 1], [B, -1]]) if (E.type !== 'side') E.I.arms.forEach((a, q) => {
      if (E.I.m.includes(q)) return; const m = this.mouth(a.seg, a.dir); if (!m) return
      const w = m.w / m.sin + this.curbR(a.seg) * .75, t = this.cpt(seg, 1, d > 0 ? Math.min(3, L) : Math.max(L - 3, 0), {})
      const side = (-t.hz * m.nx + t.hx * m.nz) > 0 ? 1 : -1, c = d > 0 ? 0 : L; open.push({ c, w, side, pub: this.pub[a.seg], cross: this.pub[a.seg] === 2 && g.mark[a.seg] > 0 })
      add(c + d * (w + .3)); add(c + d * w); add(c + d * w * .5)
    })
    const rb = (E, d) => { if (E.type !== 'side') return; const r = this.curbR(seg), t0 = d > 0 ? s0 : s1, inn = (d > 0 ? mA : mB).inn; for (const q of [Math.min(.35, inn), inn + r * .03, inn + r * .1, inn + r * .22, inn + r * .42, inn + r * .7, inn + r]) add(t0 + d * q) }
    rb(A, 1); rb(B, -1)
    if (A.type === 'dead') for (const q of [.04, .15, .35, .65, 1]) add(q * Math.min(this.hw[g.p0[seg]], L * .4))
    if (B.type === 'dead') for (const q of [.04, .15, .35, .65, 1]) add(L - q * Math.min(this.hw[g.p0[seg] + g.pn[seg] - 1], L * .4))
    const fA = A.type === 'thru' ? (A.I.m[1] === A.i ? 1 : -1) : 1, fB = B.type === 'thru' ? (B.I.m[0] === B.i ? 1 : -1) : 1    // does A->B run along m0 -> m1?
    if (A.type === 'thru') { const h = A.j.half[A.i]; S.push({ ...A.j, bk: A.j.bk * fA, s: 0, J: 1 }); for (let q = h.length - 1; q > 0; q--) S.push({ ...h[q], bk: h[q].bk * fA, s: A.j.T * (1 - q / h.length) }) }
    S.push(at(s0)); let prev = s0; for (const s of [...st].sort((a, b) => a - b)) if (s - prev > .04) { S.push(at(s)); prev = s } S.push(at(s1))
    if (B.type === 'thru') { const h = B.j.half[B.i]; for (let q = 1; q < h.length; q++) S.push({ ...h[q], bk: h[q].bk * fB, s: L - B.j.T * (1 - q / h.length) }); S.push({ ...B.j, bk: B.j.bk * fB, s: L, J: 2 }) }
    // tangents, normals (right of travel), attributes
    const N = S.length
    for (let i = 0; i < N; i++) {
      const p = S[i], a = S[Math.max(0, i - 1)], b = S[Math.min(N - 1, i + 1)]; let tx = b.x - a.x, tz = b.z - a.z; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l
      if (p.J) { const f = p.J === 1 ? fA : fB; tx = p.tx * f; tz = p.tz * f }
      p.nx = -tz; p.nz = tx; p.tx = tx; p.tz = tz; p.gr = (b.y - a.y) / l; p.al = p.al ?? 1; p.wl = p.wr = p.w; p.oL = p.oR = 0; p.mk = 1; p.ei = 0; p.cap = 0
      p.arc = this.v0[seg] + this.sg[seg] * p.s
    }
    // junction openings
    for (const o of open) for (const p of S) { const d = Math.abs(p.s - o.c); if (d <= o.w + .02) { if (o.side > 0) p.oR = Math.max(p.oR, o.pub === 0 ? .6 : 1); else p.oL = Math.max(p.oL, o.pub === 0 ? .6 : 1); if (o.cross) p.mk = 0 } }
    // side mouths: skewed, flared sections
    const flare = (E, d, m) => {
      if (!m) return; const r = Math.min(this.curbR(seg), (s1 - s0) * .6), t0 = d > 0 ? s0 : s1, inn = m.inn
      for (const p of S) {
        const t = (p.s - t0) * d; if (t < 0 || t > inn + r + .01) continue
        const q = clamp((t - inn) / r, 0, 1), f = r * (1 - Math.sqrt(Math.max(0, 1 - (1 - q) * (1 - q)))), b = 1 - q, bl = b * b * (3 - 2 * b)
        // section direction: along the main edge at the mouth -> square to the side road
        let ax = -m.nz, az = m.nx; if (ax * p.nx + az * p.nz < 0) { ax = -ax; az = -az }
        const w = p.w * (1 + (1 / m.sin - 1) * bl); let nx = p.nx + (ax - p.nx) * bl, nz = p.nz + (az - p.nz) * bl; const l = Math.hypot(nx, nz) || 1
        p.nx = nx / l; p.nz = nz / l; p.wl = p.wr = w + f; p.mk = q > .95 ? 1 : 0
        if (t < inn - .02) { p.ei = 1; p.al = t < .3 && inn > .1 ? 0 : 1 }
        p.mouth = 1; p.bl = Math.max(p.bl || 0, bl)
      }
    }
    flare(A, 1, mA); flare(B, -1, mB)
    // dead ends: rounded for streets, nearly square for driveways
    const cap = (E, end) => { if (E.type !== 'dead') return; const R = Math.min(end ? S[N - 1].w : S[0].w, L * .4), sq = this.pub[seg] === 2 ? 2 : 5
      for (const p of S) { const t = (end ? L - p.s : p.s) / R; if (t < 1) { const f = Math.pow(1 - Math.pow(1 - t, sq), 1 / sq); p.wl = p.wr = p.w * Math.max(.02, f); p.capd = t * R; if (this.pub[seg] === 2) p.mk = 0 } } p0cap(E, end) }
    const p0cap = (E, end) => { const p = end ? S[N - 1] : S[0], d = this.sh(seg), f = end ? 1 : -1; const q = { ...p, x: p.x + p.tx * d * f, z: p.z + p.tz * d * f, out: 1 }; if (end) S.push(q); else S.unshift(q) }
    cap(A, 0); cap(B, 1)
    P = { S, A, B, open }; if (this.pc.size > 6000) this.pc.clear(); this.pc.set(seg, P); return P
  }

  async build(tile, height, ctx) {
    let t0 = now(); const idle = ctx?.idle, br = async () => { if (now() - t0 > 2) { await idle(); t0 = now() } }
    const g = this.g, runs = g.tileRuns(tile.i, tile.j), cx = tile.cx, cz = tile.cz, X0 = cx - 256, Z0 = cz - 256
    const out = new Buf(), st = new Struct(), hgt = height || (() => null)
    const segs = [...new Set([...runs].filter((_, i) => i % 3 === 0))]
    // sections can stick out of the interval's own tile near joints: also visit segments of touching nodes (cheap: they are filtered by midpoint)
    const seen = new Set(segs); for (const s of segs.slice()) for (const n of [g.a[s], g.b[s]]) for (let q = g.adj0[n]; q < g.adj0[n + 1]; q++) { const t = g.adj[q] >> 1; if (!seen.has(t)) { seen.add(t); segs.push(t) } }
    segs.sort((a, b) => this.rank[b] - this.rank[a])
    const mouths = []; if (this.rail) this.railway(X0, Z0, cx, cz, hgt, out, st)
    for (const s of segs) { if (g.fl[s] & F.TUNNEL || this.rank[s] < .1 || !this.pub[s] || this.noRib?.has(s)) continue; this.ribbon(s, X0, Z0, cx, cz, hgt, out, 0, mouths, st); if (idle) await br() }
    for (const b of this.bulbs || []) if (b.x >= X0 && b.x < X0 + 512 && b.z >= Z0 && b.z < Z0 + 512 && !b.pave) this.bulb(b, cx, cz, hgt, out)
    for (const a of this.pave || []) if (a.k === 0) this.area(a, X0, Z0, cx, cz, hgt, out)
    for (const s of mouths) { this.ribbon(s, X0, Z0, cx, cz, hgt, out, 1, null, null); if (idle) await br() }
    for (const a of this.pave || []) if (a.k !== 0) { this.area(a, X0, Z0, cx, cz, hgt, out); if (idle) await br() }
    const fm = []; for (const s of segs) if (!this.pub[s] && this.rank[s] >= .1 && !(g.fl[s] & F.TUNNEL)) { this.ribbon(s, X0, Z0, cx, cz, hgt, out, 0, fm, st); if (idle) await br() }
    for (const s of fm) this.ribbon(s, X0, Z0, cx, cz, hgt, out, 1, null, null)
    this.paint(tile, X0, Z0, cx, cz, hgt, out, segs)
    if (!out.n && !st.n) return null
    const r = out.done(); return Object.assign(r, st.done())
  }
  ribbon(s, X0, Z0, cx, cz, hgt, o, pass, mouths, st) {
    const g = this.g, { S } = this.path(s); if (S.length < 2) return
    const kind = this.kind(s), sh = this.sh(s), sg = this.sg[s] || 1, br = g.fl[s] & F.BRIDGE, mark = g.mark[s], seed = this.seed[s], age = this.age[s], curb = this.lip(s)
    let base = -1, any = false; o.crown = g.crowned(s) ? g.crown : 0; o.foot = this.pub[s] === 0
    for (let i = 0; i < S.length; i++) {
      const p = S[i], q = S[i + 1]; let own = false
      if (q) { const mx = (p.x + q.x) / 2, mz = (p.z + q.z) / 2; own = mx >= X0 && mx < X0 + 512 && mz >= Z0 && mz < Z0 + 512; if (own) { const m = !!(p.mouth && q.mouth); if (m && pass === 0) { any = true; own = false } else if (!m && pass === 1) own = false } }
      const prevOwn = base >= 0; if (!own && !prevOwn) continue
      const b = o.n / NV; this.section(o, p, kind, sh, sg, br, mark, seed, age, cx, cz, hgt, curb)
      if (prevOwn) o.strip(base, b)
      base = own ? b : -1
      if (own && st && pass === 0) { if (br) st.bridge(p, q, this.pub[s], cx, cz, hgt); else if (curb) st.curb(p, q, cx, cz) }
    }
    if (any) mouths.push(s)
  }
  lip(s) { return 0 }
  /** cul-de-sac circles measured in the lidar intensity (world/bulbs.json) */
  setBulbs(l) {
    this.bulbs = (l || []).map(([nx, nz, x, z, r]) => { const h = this.g.nearest(nx, nz, 6, { public: true }, {}); return h ? { x, z, r, s: h.seg, y: h.y } : null }).filter(Boolean); this.g.bulbs = this.bulbs
  }
  bulb(b, cx, cz, hgt, o) {
    const N = 36, s = b.s, k = this.kind(s), sh = this.sh(s), c0 = o.n, v = (x, z, e, y) => { const h = hgt(x, z); o.v(x - cx, h == null ? b.y : h + y, z - cz, 0, 1, 0, 2, z - b.z, e, 8, k, 0, this.seed[s], 1, 0, 0, 0, this.age[s]) }
    v(b.x, b.z, b.r, .04); const R = [[.35, .04], [.7, .04], [1, .035], [1 + .38 * sh / b.r, .02], [1 + sh / b.r, .012]]
    for (const [f, y] of R) for (let i = 0; i < N; i++) { const a = i / N * 6.28318; v(b.x + Math.cos(a) * b.r * f, b.z + Math.sin(a) * b.r * f, b.r * (1 - f), y) }
    for (let i = 0; i < N; i++) { const j = (i + 1) % N; o.tri(c0, c0 + 1 + j, c0 + 1 + i); for (let q = 0; q < 4; q++) { const A = c0 + 1 + q * N, B_ = A + N; o.tri(A + i, A + j, B_ + i); o.tri(B_ + i, A + j, B_ + j) } }
    while (o.n % NV) o.v(0, b.y, 0, 0, 1, 0, 0, 0, -9, 8, k, 0, 0, 0, 0, 0, 0, 0)
  }
  /** optional measured pavement outlines (world/pave.json, made by gb/mkpave.py): meshes that replace the listed driveway ribbons and turning circles */
  setPave(P) {
    if (!P?.areas) return; const g = this.g, near = (n, x, z) => Math.hypot(g.nodes[2 * n] - x, g.nodes[2 * n + 1] - z) < .6; this.noRib = new Set()
    for (const [ax, az, bx, bz] of P.skip || []) for (let s = 0; s < g.nSeg; s++) if (this.pub[s] === 1 && near(g.a[s], ax, az) && near(g.b[s], bx, bz)) this.noRib.add(s)
    for (const [x, z] of P.bulbs || []) { const b = (this.bulbs || []).find(b => Math.hypot(b.x - x, b.z - z) < b.r); if (b) b.pave = 1 }
    const [ox, oz, oy] = P.o; this.pave = P.areas.map(a => {
      const un = (d, f, c, C = Float32Array) => { const r = new C(d.length); let v = 0; for (let i = 0; i < d.length; i++) { v += d[i]; r[i] = c + v * f } return r }, mm = (r) => [Math.min(...r), Math.max(...r)]
      const x = un(a.x, .01, ox), z = un(a.z, .01, oz), y = un(a.y, .01, oy), e = un(a.e, .01, 0), al = un(a.al, 1 / 9, 0), [x0, x1] = mm(x), [z0, z1] = mm(z)
      const h = a.seed == null ? g.nearest((x0 + x1) / 2, (z0 + z1) / 2, 60, { public: true }, {}) : null
      return { k: a.k, w: a.w, seed: h ? this.seed?.[h.seg] ?? 128 : a.seed, age: h ? this.age?.[h.seg] ?? 128 : a.age, s: h?.seg, x, z, y, e, al, t: un(a.t, 1, 0, Uint32Array), x0, x1, z0, z1 }
    })
  }
  area(a, X0, Z0, cx, cz, hgt, o) {
    if (a.x1 < X0 || a.x0 >= X0 + 512 || a.z1 < Z0 || a.z0 >= Z0 + 512) return
    const id = new Int32Array(a.x.length).fill(-1), sd = a.s != null ? this.seed[a.s] : a.seed, ag = a.s != null ? this.age[a.s] : a.age
    const V = (i) => { if (id[i] >= 0) return id[i]; const x = a.x[i], z = a.z[i], e = a.e[i], H = (X, Z) => hgt(X, Z) ?? a.y[i], h = H(x, z); let nx = H(x - 1, z) - H(x + 1, z), nz = H(x, z - 1) - H(x, z + 1); const l = 1 / Math.hypot(nx, 2, nz); id[i] = o.n
      o.v(x - cx, h + (e >= 0 ? .04 : Math.max(.012, .035 + e * .05)), z - cz, nx * l, 2 * l, nz * l, 1e3, (x - z) * .707, e, a.w, a.k, 0, sd, a.al[i], 0, 0, 0, ag); return id[i] }
    for (let q = 0; q < a.t.length; q += 3) { const i = a.t[q], j = a.t[q + 1], k = a.t[q + 2], mx = (a.x[i] + a.x[j] + a.x[k]) / 3, mz = (a.z[i] + a.z[j] + a.z[k]) / 3; if (mx < X0 || mx >= X0 + 512 || mz < Z0 || mz >= Z0 + 512) continue; o.tri(V(i), V(j), V(k)) }
    while (o.n % NV) o.v(0, a.y[0], 0, 0, 1, 0, 0, 0, -9, 8, a.k, 0, 0, 0, 0, 0, 0, 0)
  }
  /** single-track railway from world/rail.json: ballast ribbon, ties, rails; flush at grade crossings */
  railway(X0, Z0, cx, cz, hgt, o, st) {
    const g = this.g, h = {}
    for (const L of this.rail.lines) {
      const n = L.length / 3; let base = -1, arc = 0, bb = false; for (let i = 0; i < n && !bb; i += 16) bb = Math.abs(L[i * 3] - cx) < 340 && Math.abs(L[i * 3 + 1] - cz) < 340; if (!bb) continue
      const S = []; for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1); let tx = L[b * 3] - L[a * 3], tz = L[b * 3 + 1] - L[a * 3 + 1]; const l = Math.hypot(tx, tz) || 1; S.push({ x: L[i * 3], z: L[i * 3 + 1], y: Math.max(L[i * 3 + 2] + .05, (hgt(L[i * 3], L[i * 3 + 1]) ?? -99) + .05), tx: tx / l, tz: tz / l, nx: -tz / l, nz: tx / l, gr: (L[b * 3 + 2] - L[a * 3 + 2]) / l, w: 1.75, wl: 1.75, wr: 1.75, bk: 0, al: 1, oL: 0, oR: 0, mk: 0, arc: arc }); arc += i < n - 1 ? Math.hypot(L[i * 3 + 3] - L[i * 3], L[i * 3 + 4] - L[i * 3 + 1]) : 0 }
      o.crown = 0; o.foot = false
      for (let i = 0; i + 1 < n; i++) {
        const p = S[i], q = S[i + 1], mx = (p.x + q.x) / 2, mz = (p.z + q.z) / 2, own = mx >= X0 && mx < X0 + 512 && mz >= Z0 && mz < Z0 + 512
        if (!own) { base = -1; continue } if (base < 0) { base = o.n / NV; this.section(o, p, K.gravel, .9, 1, 0, 0, 200, 128, cx, cz, hgt) } const b = o.n / NV; this.section(o, q, K.gravel, .9, 1, 0, 0, 200, 128, cx, cz, hgt); o.strip(base, b); base = b
        const len = Math.hypot(q.x - p.x, q.z - p.z), X = (x, z) => { const r = g.nearest(x, z, 9, { public: true }, h); return r && r.d < r.hwL + 1.1 ? r : null }, c0 = X(p.x, p.z), c1 = X(q.x, q.z), cm = X(mx, mz), lo = c0 || c1 || cm
        const dy = lo ? -.13 : 0
        for (const s of [-1, 1]) { const c = s * .7525; this.rprof ||= 0; st.sweep(p, q, [[c + .035, -.02 + dy], [c + .035, .16 + dy], [c - .035, .16 + dy], [c - .035, -.02 + dy]], cx, cz, [104, 84, 70]); st.sweep(p, q, [[c + .022, .164 + dy], [c - .022, .164 + dy]], cx, cz, [196, 196, 194]) }
        if (!lo) for (let t = .28; t < len; t += .56) { const f = t / len, x = p.x + (q.x - p.x) * f - cx, z = p.z + (q.z - p.z) * f - cz, y = p.y + (q.y - p.y) * f, a = 1.3, b2 = .115, nx = p.nx, nz = p.nz, ux = p.tx, uz = p.tz, V = (i, j, k) => [x + nx * a * i + ux * b2 * j, y + (k ? .035 : -.1), z + nz * a * i + uz * b2 * j], v = 20 * h1(t * 100 + i * 977 | 0), col = [92 + v, 82 + v, 72 + v]
          st.face(V(-1, 1, 1), V(-1, -1, 1), V(1, -1, 1), V(1, 1, 1), col); st.face(V(1, 1, 0), V(-1, 1, 0), V(-1, 1, 1), V(1, 1, 1), col); st.face(V(-1, -1, 0), V(1, -1, 0), V(1, -1, 1), V(-1, -1, 1), col) }
      }
    }
  }
  section(o, p, kind, sh, sg, br, mark, seed, age, cx, cz, hgt) {
    // 7 vertices: outer L, windrow L, edge L, centre, edge R, windrow R, outer R   (L = left of A->B)
    const wl = p.wl, wr = p.wr, ec = p.capd != null ? Math.min(p.capd, p.w) : Math.min(wl, wr)
    const cr = o.crown, lat = [-(wl + sh), -(wl + .38 * sh), -wl, 0, wr, wr + .38 * sh, wr + sh]
    for (let q = 0; q < 7; q++) {
      const a = lat[q], x = p.x + p.nx * a, z = p.z + p.nz * a, side = q < 3 ? -1 : q > 3 ? 1 : 0, rim = q === 0 || q === 6, mid = q === 1 || q === 5
      let y = p.y + p.bk * a - cr * Math.abs(a); const h = br ? null : hgt(x, z)
      if (h != null) { if (rim) y = h + .012; else if (mid) y = Math.max((y + h) / 2, h + .012); else { if (p.bl && Math.abs(h + .04 - y) < .5) y += (h + .04 - y) * p.bl; y = Math.max(y, h + .012) } } else if (rim) y -= .03
      let e = rim ? -sh : mid ? -.38 * sh : side ? 0 : ec, al = p.al
      if (p.ei) { e = side ? .5 : ec; if (rim || mid) al = 0 }
      if (p.out) { e = -sh; al = p.al; if (h != null) y = h + .012 }
      if (o.foot && h != null) { const f = .6; y = Math.max(y, h + .035, hgt(x + p.tx * f, z + p.tz * f) - p.gr * f + .03 || -99, hgt(x - p.tx * f, z - p.tz * f) + p.gr * f + .03 || -99, rim ? -99 : hgt(x + p.nx * .45, z + p.nz * .45) + .02 || -99, rim ? -99 : hgt(x - p.nx * .45, z - p.nz * .45) + .02 || -99) - (rim ? .03 : 0) }
      const op = side < 0 ? p.oL : side > 0 ? p.oR : 0; if (op && (rim || mid)) al *= 1 - op
      // crown: tilt the normal a little to each side
      const c = side * cr - p.bk; let nx = p.nx * c - p.tx * p.gr, nz = p.nz * c - p.tz * p.gr; const l = 1 / Math.hypot(nx, 1, nz)
      o.v(x - cx, y, z - cz, nx * l, l, nz * l, a * sg, p.arc, e, p.w, kind, mark, seed, al, p.mk, p.oL && sg > 0 || p.oR && sg < 0 ? 0 : 1, p.oR && sg > 0 || p.oL && sg < 0 ? 0 : 1, age)
    }
  }
  quad(o, x, z, ax, az, len, wid, cx, cz, hgt, y, type) {   // paint decal: centre, along-dir (ax,az) with length len; width across
    const b = o.n; const nx = -az, nz = ax
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const X = x + ax * len / 2 * i + nx * wid / 2 * j, Z = z + az * len / 2 * i + nz * wid / 2 * j; const h = hgt(X, Z); o.v(X - cx, Math.max(y, h == null ? -1e9 : h + .015), Z - cz, 0, 1, 0, wid / 2 * j, len / 2 * i, Math.min(len, wid), len, K.paint, type, 90, 1, 1, 1, 1, 128) }
    o.tri(b, b + 2, b + 1); o.tri(b, b + 3, b + 2)
  }
  paint(tile, X0, Z0, cx, cz, hgt, o, segs) {
    const g = this.g; let P = null
    const sec = tile.sec?.PRP; if (sec) { P = tile.user?.prp; if (!P) try { P = JSON.parse(new TextDecoder().decode(new Uint8Array(sec.buf, sec.off, sec.len))); tile.user && (tile.user.prp = P) } catch { P = null } }
    const signs = P?.signs || [], hit = {}
    // stop bars: at stop-controlled side roads
    for (const s of segs) for (const d of [1, -1]) {
      if (this.pub[s] !== 2 || g.surf[s]) continue
      const E = this.end(s, d); if (E.type !== 'side') continue; const m = this.mouth(s, d); if (!m || g.len[s] < 18) continue
      if (g.fl[s] & F.ONEWAY && d > 0) continue
      const ctl = signs.some(q => (q.t === 'stop' || q.t === 'signal') && Math.hypot(q.x + cx - E.I.x, q.z + cz - E.I.z) < 24)
      const minor = E.I.m.length === 2 && this.rank[E.I.arms[E.I.m[0]].seg] >= 4 && h1(s) < .75
      if (!(ctl || minor)) continue
      const t = m.t + m.inn + 1.6, p = this.cpt(s, d, t, {}); if (p.x < X0 || p.x >= X0 + 512 || p.z < Z0 || p.z >= Z0 + 512) continue
      // approaching traffic keeps right: right of the direction towards the node
      const tx = -p.hx * d, tz = -p.hz * d, w = p.w, nx = -tz, nz = tx; this.quad(o, p.x + nx * w * .5, p.z + nz * w * .5, tx, tz, .4, w - .35, cx, cz, hgt, p.y - .03, 0)
    }
    const ctype = (x, z) => { let b = 25, k = 1; for (const q of signs) if (q.t === 'crossing') { const d = Math.hypot(q.x + cx - x, q.z + cz - z); if (d < b) { b = d; k = q.txt?.[0] === 'no' ? 0 : /zebra|ladder|cont/.test(q.txt?.[0]) ? 1 : 2 } } return k }
    let nx = 0; for (const s of segs) if (this.rank[s] < .1) { // mapped crosswalks
      const p = this.cpt(s, 1, 0, {}), q = this.cpt(s, 1, g.len[s], {}), x = (p.x + q.x) / 2, z = (p.z + q.z) / 2; if (x < X0 || x >= X0 + 512 || z < Z0 || z >= Z0 + 512) continue
      const h = g.nearest(x, z, 12, { public: true }, {}); if (!h) continue; let ax = q.x - p.x, az = q.z - p.z; const l = Math.hypot(ax, az) || 1; ax /= l; az /= l
      const c = Math.abs(-h.hz * ax + h.hx * az); const ty = ctype(x, z); nx++; if (c < .5 || !ty) continue; this.quad(o, h.x - h.hz * (h.hwR - h.hwL) / 2, h.z + h.hx * (h.hwR - h.hwL) / 2, ax, az, (h.hwL + h.hwR - .4) / c, 2.5, cx, cz, hgt, h.y - .03, ty)
    }
    const dn = []; if (!nx) for (const q of signs) if (q.t === 'crossing' && ctype(q.x + cx, q.z + cz) && !dn.some(d => Math.hypot(d.x - q.x, d.z - q.z) < 14)) { dn.push(q); const h = g.nearest(q.x + cx, q.z + cz, 14, { public: true }, {}); if (h) this.quad(o, h.x, h.z, -h.hz, h.hx, h.hwL + h.hwR - .5, 2.6, cx, cz, hgt, h.y - .03, ctype(q.x + cx, q.z + cz)) }
  }
}
/** join polylines [x,z,y,...] whose ends nearly touch */
function joinLines(L) {
  L = L.map(l => { const o = []; for (let i = 0; i < l.length; i += 3) o.push([l[i], l[i + 1], l[i + 2]]); return o }); const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
  for (let again = true; again;) { again = false; for (let i = 0; i < L.length && !again; i++) for (let j = i + 1; j < L.length && !again; j++) for (const [ri, rj] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const a = ri ? [...L[i]].reverse() : L[i]; let b = rj ? [...L[j]].reverse() : L[j]; if (d(a[a.length - 1], b[0]) < 14) { if (d(a[a.length - 1], b[0]) < 1) b = b.slice(1); L.splice(j, 1); L[i] = [...a, ...b]; again = true; break } } }
  return L.map(l => { const o = [l[0]]; for (let i = 1; i < l.length; i++) for (let k = 1; k <= 3; k++) o.push(l[i - 1].map((v, q) => v + (l[i][q] - v) * k / 3)); return o.flat() })   // ~2.7 m stations so that the ballast follows the terrain
}
const now = () => performance.now()
const NV = 7, LIN = Uint8Array.from({ length: 256 }, (_, i) => Math.pow(i / 255, 2.2) * 255 + .5)
class Buf {
  constructor() { this.cap = 4096; this.n = 0; this.ni = 0; this.f = new Float32Array(this.cap * 3); this.no = new Int8Array(this.cap * 3); this.a = new Float32Array(this.cap * 4); this.b = new Uint8Array(this.cap * 4); this.c = new Uint8Array(this.cap * 4); this.i = new Uint32Array(this.cap * 6) }
  grow() { this.cap *= 2; const g = (o, k) => { const n = new o.constructor(this.cap * k); n.set(o); return n }; this.f = g(this.f, 3); this.no = g(this.no, 3); this.a = g(this.a, 4); this.b = g(this.b, 4); this.c = g(this.c, 4) }
  v(x, y, z, nx, ny, nz, u, v, e, w, kind, mark, seed, al, mk, ml, mr, age) {
    if (this.n === this.cap) this.grow(); const n = this.n++, k = n * 3, q = n * 4
    this.f[k] = x; this.f[k + 1] = y; this.f[k + 2] = z; this.no[k] = nx * 127; this.no[k + 1] = ny * 127; this.no[k + 2] = nz * 127
    this.a[q] = u; this.a[q + 1] = v; this.a[q + 2] = e; this.a[q + 3] = w; this.b[q] = kind * 16; this.b[q + 1] = mark * 64; this.b[q + 2] = seed; this.b[q + 3] = al * 255; this.c[q] = mk * 255; this.c[q + 1] = ml * 255; this.c[q + 2] = mr * 255; this.c[q + 3] = age
  }
  tri(a, b, c) { if (this.ni + 3 > this.i.length) { const n = new Uint32Array(this.i.length * 2); n.set(this.i); this.i = n } this.i[this.ni++] = a; this.i[this.ni++] = b; this.i[this.ni++] = c }
  strip(a, b) { a *= NV; b *= NV; for (let q = 0; q < NV - 1; q++) { this.tri(a + q, a + q + 1, b + q); this.tri(b + q, a + q + 1, b + q + 1) } }
  done() { const n = this.n; return { n, pos: this.f.slice(0, n * 3), nor: this.no.slice(0, n * 3), aA: this.a.slice(0, n * 4), aB: this.b.slice(0, n * 4), aC: this.c.slice(0, n * 4), idx: n < 65536 ? Uint16Array.from(this.i.subarray(0, this.ni)) : this.i.slice(0, this.ni) } }
}
class Struct {
  constructor() { this.p = []; this.q = []; this.c = []; this.n = 0 }
  face(a, b, c, d, col) { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2]; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l; for (const k of [a, b, c, a, c, d]) { this.p.push(k[0], k[1], k[2]); this.q.push(x * 127, y * 127, z * 127); this.c.push(LIN[col[0] | 0], LIN[col[1] | 0], LIN[col[2] | 0]); this.n++ } }
  /** prism between two sections: profile = [[lateral, dy], ...] drawn as an open strip (outward faces to the right of the profile direction) */
  sweep(p, q, prof, cx, cz, col) { for (let i = 0; i + 1 < prof.length; i++) { const f = (s, r) => [s.x + s.nx * r[0] - cx, s.y + r[1] + (s.bk || 0) * r[0], s.z + s.nz * r[0] - cz]; this.face(f(p, prof[i]), f(p, prof[i + 1]), f(q, prof[i + 1]), f(q, prof[i]), col) } }
  bridge(p, q, pub, cx, cz, hgt) {
    const w = Math.max(p.w, q.w), con = [168, 164, 154], dk = [120, 118, 112], wood = [118, 98, 76]
    if (pub === 2) {
      const a = w + .05, b = w + .42
      this.sweep(p, q, [[-b, -.24], [b, -.24]], cx, cz, dk)                                                       // deck top
      for (const s of [-1, 1]) { const pr = [[a, -.26], [a, .16], [a + .05, .2], [a + .05, .82], [b, .82], [b, -.75], [b - .4, -.75]].map(r => [r[0] * s, r[1]]); this.sweep(p, q, s > 0 ? pr : pr.reverse(), cx, cz, con) }
      this.sweep(p, q, [[b, -.7], [-b, -.7]], cx, cz, dk)
    } else {
      const b = w + .12; this.sweep(p, q, [[-b, -.03], [b, -.03]], cx, cz, wood)
      for (const s of [-1, 1]) for (const [y0, y1] of [[-.35, -.03], [.42, .52], [.95, 1.07]]) { const pr = [[b - .06, y0], [b - .06, y1], [b, y1], [b, y0], [b - .06, y0]].map(r => [r[0] * s, r[1]]); this.sweep(p, q, s > 0 ? pr : pr.reverse(), cx, cz, wood) }
      const L = Math.hypot(q.x - p.x, q.z - p.z), n = Math.max(1, Math.round(L / 1.8)); for (let i = 0; i < n; i++) for (const s of [-1, 1]) this.post(p, q, i / n, s * (b + .02), 1.1, .05, cx, cz, wood)
    }
  }
  post(p, q, t, lat, h, r, cx, cz, col) { const l = (a, b) => a + (b - a) * t, x = l(p.x, q.x) + p.nx * lat - cx, z = l(p.z, q.z) + p.nz * lat - cz, y = l(p.y, q.y) - .35; const c = [[-r, -r], [r, -r], [r, r], [-r, r]].map(([a, b]) => [x + a, z + b]); for (let i = 0; i < 4; i++) { const a = c[i], b = c[(i + 1) % 4]; this.face([b[0], y, b[1]], [a[0], y, a[1]], [a[0], y + h + .35, a[1]], [b[0], y + h + .35, b[1]], col) } }
  curb() {}
  done() { return { sn: this.n, spos: new Float32Array(this.p), snor: new Int8Array(this.q), scol: new Uint8Array(this.c) } }
}

// ---------------------------------------------------------------- materials
function structMaterial(ctx) {
  const m = new ctx.THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92, metalness: 0, side: ctx.THREE.DoubleSide }), tG = { value: ctx.tex('tex/road_grav.jpg', { repeat: true, aniso: 4 }) }
  m.onBeforeCompile = (s) => {
    s.uniforms.uSnow = ctx.u.uSnow; s.uniforms.tG = tG
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRp; varying vec3 vRn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRp=position; vRn=normal;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRp; varying vec3 vRn; uniform float uSnow; uniform sampler2D tG;').replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 an=abs(vRn); vec2 q=an.y>.7?vRp.xz:(an.x>an.z?vRp.zy:vRp.xy); float n=texture2D(tG,q*.5).r, m=texture2D(tG,q*.041).r; diffuseColor.rgb*=vec3(.62+.5*n)*(.75+.5*m);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.82,.85,.9),uSnow*smoothstep(.5,.8,vRn.y+n*.2)); }`)
  }
  return m
}

function roadMaterial(ctx) {
  const { THREE, u: U } = ctx, m = new THREE.MeshStandardMaterial({ roughness: .9, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 })
  m.defines = { ...m.defines, RQ: 2 }
  const zero = { value: 0 }, T = {
    tA: { value: ctx.tex('tex/road_asph.jpg', { repeat: true, aniso: 8 }) }, tG: { get value() { return ctx.tex(LK.x ? 'tex/road_grav_n.webp' : 'tex/road_grav.jpg', { repeat: true, aniso: 4 }) } },
    tM: { value: ctx.tex('tex/road_macro.jpg', { repeat: true, aniso: 8 }) }, tL: { get value() { return ctx.tex(LK.x ? 'tex/road_leaf_n.webp' : 'tex/road_leaf.webp', { repeat: true, aniso: 4, srgb: true }) } } }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, T, {
      uEnv: { get value() { return ctx.scene?.environment ? 0 : .32 } }, uSnow: U.uSnow || zero, uFall: U.uFall || zero, uWet: U.uWet || zero, uSkyC: U.uSkyCol || { value: new THREE.Color(.5, .6, .7) }, uNt: U.uNight || zero, ...clouds, ...skyU
    })
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 aA,aB,aC,aD; varying float vLot; varying vec4 vA,vB,vC; varying vec3 vW; uniform float uSnow;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vLot=aD.x; vA=aA; vB=vec4(floor(aB.x*255./16.+.5),floor(aB.y*255./64.+.5),aB.z,aB.w); vC=aC; vW=position;
      { float k=vB.x; float bank=(k<.5||k>6.5||k==1.)&&aA.z<-.05&&aB.w>.5?1.:0.; float o=sin(aA.y*.9+aB.z*40.)*.5+sin(aA.y*.37)*.5; transformed.y+=uSnow*bank*(aA.w>2.4?.17+.07*o:.07+.04*o)*step(-.62,aA.z); }`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG_HEAD)
      .replace('#include <map_fragment>', FRAG_MAIN)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rRough;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      normal=normalize(normal+(viewMatrix*vec4(rN.x,0.,rN.y,0.)).xyz);`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      if(covLook.x>.5) reflectedLight.indirectDiffuse*=vec3(1.05,1.,.91); // what stands around a road throws warm light back at it
      { float f=pow(1.-saturate(dot(normal,normalize(vViewPosition))),5.); reflectedLight.indirectSpecular+=uSkyC*(.02+.6*f)*rWet*uEnv;
        if(rPud>.01){ vec3 vv=normalize(vViewPosition),pn=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz),R=inverseTransformDirection(reflect(-vv,pn),viewMatrix); R.y=abs(R.y)+.01; R=normalize(R); vec3 sk=skyNew(skyLut(R)*1.12,R,uNt); if(uDomR.z>.5){ vec4 cl=domLit(textureLod(uDome,domUv(R),1.),R,uKeyD,uKeyE,uSkyC,sk); sk=mix(sk,cl.rgb,cl.a); } sk=mix(uSkyC*vec3(.075,.080,.062),sk,smoothstep(.10,.42,R.y+(hsP(vW.xz)-.5)*.10)); // walls and trees stand in the low part of the mirror
          float fr=.03+.97*pow(1.-saturate(dot(pn,vv)),5.); reflectedLight.directDiffuse*=1.-.80*rPud; reflectedLight.indirectDiffuse*=1.-.70*rPud; reflectedLight.directSpecular*=1.-.7*rPud; reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,sk*fr*1.15,rPud); } }`)
  }
  return m
}
const FRAG_HEAD = GLK + SKYFN + DOMFN + `
float rPud=0.; uniform float uNt; float hsP(vec2 p){ return .5+.25*sin(p.x*.9+p.y*.4)+.25*sin(p.y*1.3-p.x*.7); }
varying float vLot; varying vec4 vA,vB,vC; varying vec3 vW; uniform sampler2D tA,tG,tM,tL; uniform float uSnow,uFall,uWet; uniform vec3 uSkyC; uniform float uEnv;
float rRough=.9, rWet=0.; vec2 rN=vec2(0.);
float sq(float x){ return x*x; }
float h11(float n){ return fract(sin(n*12.9898)*43758.5453); }
// box-filtered line of half width h centred at 0
float ln(float d,float h,float px){ return clamp((h-abs(d))/px+.5,0.,1.)*min(1.,2.*h/px); }
`
const FRAG_MAIN = `
{
  float kind=floor(vB.x+.5), mark=floor(vB.y+.5), seed=floor(vB.z*255.+.5)/255., al=vB.w, age=vC.w;
  float u=vA.x, v=vA.y, e=vA.z, hw=vA.w, dist=length(vViewPosition);
  vec2 p=vW.xz;
  float pu=max(length(vec2(dFdx(u),dFdy(u))),1e-4), pv=max(length(vec2(dFdx(v),dFdy(v))),1e-4);
  vec3 ta=texture2D(tA,p*(171./512.)).rgb, tg=texture2D(tG,p*.75).rgb;
  vec4 lf=texture2D(tL,p*(256./512.)+.37);
  vec3 mw=texture2D(tM,p*(43./512.)).rgb;                      // world space: continuous through junctions
  float big=texture2D(tM,p*(7./512.)+.31).b, mid=mw.b;         // 73 m and 12 m mottling
  vec3 col; float a=1.; vec2 nn=(ta.gb-.5)*2.;
  float la=ta.r*2., lg=tg.r*2.;                                // ~1 on average
  float n1=(mid-.5)*2.6, n2=(big-.5)*2.6;
  float sand=0., leaf=0., gr=0.;
  bool asph=kind<.5||kind>6.5;
  if(kind>4.5&&kind<5.5){                                     // paint decals
    float cov=clamp((min(vA.z,1e3)),0.,1.);
    float bars=mark>1.5? ln(abs(u)-(vA.z*.5-.16),.15,pu) : mark>.5? ln(abs(fract(v/1.22)-.5)*1.22-.61,.305,pv) : 1.;
    float worn=smoothstep(.15,.75,la*.5+n1*.22+.25);
    col=vec3(.52,.52,.50)*(.75+.25*la); a=bars*mix(.35,.92,worn); rRough=.65; nn*=.5;
    a*=1.-.7*uSnow*smoothstep(-.3,.6,n1);
  } else {
    // ---------------- pavement body
    if(asph){
      bool drv=kind>6.5;
      float ag=clamp(age+n2*.12,0.,1.);
      // pavement patches (utility cuts) every ~45 m on older streets
      float pc=floor(v/45.+seed*9.), ph=h11(pc+seed*77.); float pat=0., pe=0.;
      if(!drv&&ph<.32*age+.05){ vec2 q=vec2(v-(pc-seed*9.+.3+.4*h11(pc+3.))*45., u-(h11(pc+5.)>.5?1.:-1.)*hw*.52); vec2 r=vec2(1.+4.*h11(pc+7.)*h11(pc+8.),hw*(.3+.22*h11(pc+9.))); vec2 d=abs(q)-r; float sd=max(d.x,d.y)+n1*.03; pat=smoothstep(.03,-.03,sd); pe=ln(sd,.035,max(pu,pv)); }
      ag=mix(ag,ag*.35,pat);
      float g=mix(.052,.175,pow(ag,.8)); if(drv) g=seed<.3?mix(.045,.07,age):mix(.09,.19,age);
      col=g*mix(vec3(.96,1.,1.02),vec3(1.,1.,.94),ag);
      col*=1.+.13*n1+.16*n2;
      col*=mix(1.,la,.42+.38*ag);
      // wheel paths and oil strip
      float lc=hw*.5, t=abs(abs(u)-lc); float wp=exp(-sq((t-.82)/.3)), oil=exp(-sq(t/.32)); float tr=drv?.35:smoothstep(2.2,3.2,hw);
      col*=1.+tr*(wp*mix(-.10,.10,ag)-oil*.13*(.7+.6*mid)); nn*=1.-.45*wp*tr;
      rRough=.93-.10*wp*tr;
      // cracks: random (world), centre joint, thermal cracks across; sealed with tar on many streets
      float seal=step(.45,fract(seed*7.3))*(drv?.4:1.), ck=smoothstep(.25,.8,ag+.25*n2)*(1.-pat);
      float cr=mw.r*ck*(1.-.5*seal), ts=mw.g*seal*smoothstep(.2,.55,ag+.3*n2)*(1.-pat);
      #if RQ>0
      if(!drv){
        float cj=ln(u-.06*n1-.12,.008+.012*ag,pu)*smoothstep(-.2,.6,n2+ag-.2);
        float tc=floor(v/19.+seed*5.), tv=v-(tc-seed*5.+.2+.6*h11(tc+seed*31.))*19.+n1*.5+.12*sin(u*2.1+tc); float on=step(h11(tc+2.),ag*1.1);
        cr=max(cr,(cj+on*ln(tv,.006+.01*ag,pv))*(1.-seal)); ts=max(ts,seal*(ln(u-.06*n1-.12,.035,pu)*.8*smoothstep(-.3,.5,n2)+on*ln(tv,.035+.02*mid,pv)));
      }
      #endif
      cr=max(cr,pe*.5); ts=max(ts,pe*.8*seal);
      col*=1.-.72*clamp(cr,0.,1.); ts=clamp(ts*1.2,0.,1.); col=mix(col,vec3(.028,.028,.030)*(.8+.3*la),ts*.88); rRough=mix(rRough,.55,ts); nn*=1.-.7*ts;
      // paint
      float wear=smoothstep(.1,.8,la*.45+.42-.55*ag*.6+n1*.18), line=0., yl=0.;
      if(mark>.5&&mark<2.5) yl=(ln(u-.1,.05,pu)+ln(u+.1,.05,pu))*vC.x;
      if(mark>1.5){ float eo=max(.28,hw-3.55), ed=(abs(u)-(hw-eo)); line=ln(ed,.05,pu)*(u<0.?vC.y:vC.z)*vC.x; if(eo<.45) line*=smoothstep(.1,.2,e); }
      col=mix(col,vec3(.50,.30,.035)*(.8+.2*la),clamp(yl,0.,1.)*wear*.92); col=mix(col,vec3(.50,.50,.48)*(.8+.2*la),line*wear*.85); rRough=mix(rRough,.7,max(yl,line)*.6);
      // sand and grit collect at the edges and along the centre of quiet streets
      sand=smoothstep(.75,-.05,e+.28*n1+.15*(lg-1.))*.62*(drv?.6:1.);
      gr=smoothstep(.022,-.022,e+.07*n1+.16*(lg-1.)*smoothstep(1.2,.2,pu*40.)); { float eb=e+.07*n1; col*=1.-.38*smoothstep(.16,.02,eb)*step(0.,eb)*smoothstep(.95,.70,lg); }            // ragged edge: pavement gives way to the gravel shoulder
      leaf=smoothstep(.9,-.25,e+.45*n1)*(.12+.88*uFall)+uFall*.18*smoothstep(.1,.9,n1+n2);
    } else if(kind<1.5){                                       // crushed stone / gravel
      nn=(tg.gb-.5)*2.4; vec3 b=mix(vec3(.24,.225,.20),vec3(.21,.175,.135),fract(seed*5.7)); col=b*mix(1.,lg,.75)*(1.+.14*n1+.12*n2);
      float t=abs(abs(u)-.78); float wp=exp(-sq(t/.34)); col*=1.+.10*wp; nn*=1.-.35*wp; rRough=.95;
      float gm=smoothstep(.55,.05,abs(u)+.35*n1+.25*(lg-1.))*step(hw,2.3)*smoothstep(.35,.8,fract(seed*3.1)+.3*n2); // grass strip between the tracks
      a=1.-.85*gm; leaf=smoothstep(.7,-.1,e+.4*n1)*(.12+.88*uFall)+gm*.4*uFall;
      a*=smoothstep(-.12,.16,e+.16*n1+.10*(lg-1.)); 
    } else if(kind<2.5){                                       // dirt track, woodland path
      nn=(tg.gb-.5)*1.4; col=vec3(.135,.098,.066)*mix(1.,lg,.45)*(1.+.22*n1+.15*n2); rRough=.97;
      float t=abs(abs(u)-.75); float wp=hw>1.05?exp(-sq(t/.36)):1.; col*=.9+.2*wp; if(hw>1.05) a=mix(.35+.5*smoothstep(-.4,.5,n1),1.,wp);
      a*=smoothstep(-.12,hw>1.05?.22:.34,e+.2*n1+.12*(lg-1.)); leaf=(.35+.4*n1)*(.35+.65*uFall)+smoothstep(.4,0.,e)*.5;
    } else if(kind<3.5){                                       // concrete walk
      nn*=.35; col=vec3(.36,.35,.325)*mix(1.,la,.18)*(1.+.12*n1+.08*n2); float j=ln(fract(v/1.52)*1.52-.76,.008,pv); col*=1.-.55*j; col*=1.-.25*mw.r; rRough=.88; sand=smoothstep(.12,0.,e)*.3; a=smoothstep(-.015,.015,e);
      leaf=.10*uFall;
    } else if(kind<4.5){                                       // stone dust trail
      nn=(tg.gb-.5)*.7; col=vec3(.255,.23,.19)*mix(1.,la,.25)*mix(1.,lg,.12)*(1.+.13*n1+.12*n2); float t=abs(abs(u)-.7); col*=1.+.07*exp(-sq(t/.3)); rRough=.95;
      a=smoothstep(-.12,.22,e+.18*n1+.1*(lg-1.)); leaf=smoothstep(.8,-.1,e+.4*n1)*(.2+.8*uFall)+.15*uFall;
    } else {                                                   // boardwalk
      float b=v/.145, id=floor(b); col=vec3(.21,.18,.145)*(.8+.4*h11(id))*(1.+.1*n1)*mix(1.,la,.2); col*=1.-.75*ln(fract(b)*.145-.0725+.07,.006,pv); nn*=.3; rRough=.85; a=step(0.,e);
    }
    // ---------------- shoulder: sand, gravel, then thinning into the verge
    vec3 sc=mix(vec3(.212,.190,.158),vec3(.165,.143,.113),mid)*mix(1.,lg,.8)*(1.+.15*n2);
    float lot=asph?smoothstep(.15,.7,vLot*2.):0.; sand*=1.-lot; gr*=1.-lot; leaf*=1.-.7*lot;
    if(asph){
      col=mix(col,sc*1.12,sand); nn=mix(nn,(tg.gb-.5)*2.2,max(gr,sand*.5)); col=mix(col,sc,gr); rRough=mix(rRough,.96,gr);
      float w=hw>2.4?1.:.36; a=smoothstep(-w,-w*.22,e+.30*w*n1+.26*w*(lg-1.)); a=mix(a,smoothstep(-.5,.1,e+.1*n1),lot); }
    // ---------------- the new look: blown sand along the edges of the pavement, and puddles
    if(covLook.x>.5&&uSnow<.002){ col*=vec3(.96,1.0,1.05);
      if(asph){ float gg=texture2D(tM,p*(19./512.)+.17).b, tr=exp(-sq((abs(abs(u)-hw*.5)-.35)/.55)); float wd=smoothstep(3.3,4.4,hw)*(1.-smoothstep(.15,.7,vLot*2.)); float du=-.30*wd-.34+.62*(gg-.5)*2.+.40*n1+.35*n2-.30*tr+(.95+.30*wd)*smoothstep(.42,-.06,e+.20*n1+.10*(lg-1.)); du=smoothstep(.12,1.05,du)*.72;
        vec3 dc=mix(vec3(.246,.214,.170),vec3(.180,.152,.117),mid)*mix(1.,lg,.62)*(1.+.12*n1); col=mix(col,dc,du*.93); nn=mix(nn,(tg.gb-.5)*2.6,du); rRough=mix(rRough,.97,du);
        float wq=max(uWet,covLook.w*.80); if(covLook.y>.5&&wq>.05&&dist<70.&&uSnow<.002){ float pw=textureLod(tM,p*(13./512.)+.61,3.).b*.62+textureLod(tM,p*(7./512.)+.31,3.).b*.38, pd=smoothstep(.664,.682,pw+.018*(wq-.80)+.005*(ta.r-.5))*smoothstep(-.05,.35,e)*(1.-du*.85)*smoothstep(70.,45.,dist); float rim=smoothstep(.612,.672,pw)*smoothstep(-.05,.35,e); col*=1.-mix(.13,.38,min(wq*1.25,1.))*rim*(1.-du*.6); rPud=pd; nn*=1.-pd; rRough=mix(rRough,.12,pd); } } }
    // ---------------- leaf litter
    float ld=clamp(leaf,0.,1.)*(1.-uSnow); float lv=covLook.x>.5?clamp((lf.a-.3)/.7,0.,1.):fract(lf.r*7.+mid*3.); if(covLook.x>.5) lf.a=smoothstep(.10,.28,lf.a); float lk=lf.a*smoothstep(1.02-ld*1.02,1.12-ld*.72,lv*.55+.45*texture2D(tM,p*(97./512.)).b+.12);
    vec3 lc2=mix(lf.rgb*vec3(.62,.62,.66),lf.rgb*vec3(1.,.88,.74),uFall); col=mix(col,lc2,lk); a=max(a,lk*smoothstep(-1.,-.55,e)*step(.01,ld)); nn*=1.-.6*lk;
    // ---------------- water
    float wet=uWet; 
    // ---------------- winter: ploughed, salted, banks at the edge
    if(uSnow>.002){
      float s=uSnow, ns=n1*.5+n2*.25+(lg-1.)*.18; bool road=asph&&kind<.5;
      float edge=smoothstep(road?.32:.45,road?-.02:0.,e+.30*ns);
      float cover= road? edge : kind>6.5||kind<1.5&&hw>1.2 ? max(edge,.30+.55*smoothstep(-.6,.5,ns)) : kind>2.5&&kind<3.5? max(edge,smoothstep(.1,.7,ns)*.8) : 1.;
      if(road){ float lc=hw*.5, t=abs(abs(u)-lc), wp=exp(-sq((t-.82)/.42)); float mid0=exp(-sq(u/.35)); cover=max(cover,smoothstep(.75,1.15,(1.-wp)*.55+mid0*.35+ns*.55)*.55*smoothstep(4.2,2.8,hw)); 
        col=mix(col,vec3(.42,.43,.44),s*(.16+.16*(1.-wp)+.10*ns)); wet=max(wet,s*(.30+.35*wp*smoothstep(-.4,.5,n2))); }
      vec3 snow=vec3(.80,.83,.88)*(.93+.07*lg)*(1.-.10*n1); float dirt=road?smoothstep(-.55,.15,e)*.42*(.6+.6*mid):.05; snow=mix(snow,vec3(.36,.33,.30),dirt);
      cover*=s; col=mix(col,snow,cover); nn=mix(nn,(tg.gb-.5)*.8+vec2(n1,n2)*.12,cover); rRough=mix(rRough,.75,cover); wet*=1.-cover;
      a=max(a,cover*smoothstep(road?-1.1:-.4,road?-.6:-.2,e+.25*ns)*step(e,.6)); a=mix(a,max(a,cover),step(0.,e));
    }
    wet*=1.-.8*gr; col*=1.-.42*wet; rWet=wet; rRough=mix(rRough,.30+.25*ta.r,wet); nn*=1.-.65*wet;
  }
  rN=nn*.32*smoothstep(60.,8.,dist);
  diffuseColor=vec4(col,a*al);
  if(diffuseColor.a<.004) discard;
}
`
