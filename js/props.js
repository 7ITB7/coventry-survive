// Road-side furniture from the PRP tile section: utility poles and wires, transmission structures, street-name / stop / speed /
// route / warning / town-line signs, signals, mailboxes with house numbers, guard rails, lamps, hydrants, fences, gates, benches, parked cars.
// One BatchedMesh (all repeated objects, 3 LODs, one draw call) + per tile: "linear" mesh (rails, posts, fences), sign faces, wires.
// Heading a: 0 = north, +pi/2 = east; local model axes: -Z = forward (heading), +X = right.


const T = { paint: 0, wood: 1, galv: 2, glass: 3, rubber: 4, car: 5, lamp: 6, lit: 7, conc: 8, tail: 9, alloy: 10, dark: 11 }
const h1 = (n) => { n = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); n ^= n >>> 13; n = Math.imul(n, 0xc2b2ae35); n ^= n >>> 16; return (n >>> 0) / 4294967296 }
const hx = (h) => [(h >> 16) / 255, (h >> 8 & 255) / 255, (h & 255) / 255].map(c => c <= .04045 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4))
const C = { wood: hx(0x8a7866), wood2: hx(0x9b8d7c), galv: hx(0x9aa0a3), gal2: hx(0xb3b7b8), porc: hx(0x6b4a35), can: hx(0xa7acae), blk: hx(0x1c1d1f), wht: hx(0xe2e2dd), red: hx(0xa32018), grn: hx(0x2f4a36), ylw: hx(0xd9a514), conc: hx(0xb0aca2), rub: hx(0x232323), gls: hx(0x10161b), alloy: hx(0xb9bcc0), trim: hx(0x26282b), lens: hx(0xf4f1e2), hl: hx(0xc9d2d6), tail: hx(0x8c1512), amber: hx(0xd98a1a) }

// ------------------------------------------------------------------ geometry builder
class B {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.t = []; this.i = []; this.m = null }
  get nv() { return this.p.length / 3 }
  v(x, y, z, nx, ny, nz, u, v, c, t) { if (this.m) { const m = this.m; const X = m[0] * x + m[2] * z + m[3], Z = m[4] * x + m[6] * z + m[7], a = m[0] * nx + m[2] * nz, b = m[4] * nx + m[6] * nz; x = X; y += m[5]; z = Z; nx = a; nz = b } this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push(u, v); this.c.push(c[0], c[1], c[2]); this.t.push(t); return this.nv - 1 }
  /** place following primitives at (x,y,z) turned to heading a */
  at(x, y, z, a = 0) { const c = Math.cos(a), s = Math.sin(a); this.m = [c, 0, -s, x, s, y, c, z]; return this }     // local X -> (c,s), local Z -> (-s,c)
  q(a, b, c, d, col, t, us = 1, vs = 1) { // counter-clockwise quad
    const e = sub(b, a), f = sub(d, a), n = nrm(cross(e, f)), lu = len(e) * us, lv = len(f) * vs, k = this.v(...a, ...n, 0, 0, col, t); this.v(...b, ...n, lu, 0, col, t); this.v(...c, ...n, lu, lv, col, t); this.v(...d, ...n, 0, lv, col, t); this.i.push(k, k + 1, k + 2, k, k + 2, k + 3)
  }
  box(cx, cy, cz, sx, sy, sz, col, t, skip = '') {
    const x0 = cx - sx / 2, x1 = cx + sx / 2, y0 = cy - sy / 2, y1 = cy + sy / 2, z0 = cz - sz / 2, z1 = cz + sz / 2
    if (!skip.includes('f')) this.q([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], col, t); if (!skip.includes('b')) this.q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col, t)
    if (!skip.includes('l')) this.q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], col, t); if (!skip.includes('r')) this.q([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], col, t)
    if (!skip.includes('t')) this.q([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], col, t); if (!skip.includes('d')) this.q([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], col, t)
  }
  /** cylinder / cone between two points */
  tube(a, b, r0, r1, s, col, t, cap = 0) {
    const d = nrm(sub(b, a)), up = Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0], x = nrm(cross(up, d)), y = cross(d, x), L = len(sub(b, a)), k = this.nv, per = 2 * Math.PI * Math.max(r0, r1)
    for (let i = 0; i <= s; i++) { const w = i / s * 2 * Math.PI, c = Math.cos(w), q = Math.sin(w), n = [x[0] * c + y[0] * q, x[1] * c + y[1] * q, x[2] * c + y[2] * q]; this.v(a[0] + n[0] * r0, a[1] + n[1] * r0, a[2] + n[2] * r0, ...n, i / s * per, 0, col, t); this.v(b[0] + n[0] * r1, b[1] + n[1] * r1, b[2] + n[2] * r1, ...n, i / s * per, L, col, t) }
    for (let i = 0; i < s; i++) { const q = k + 2 * i; this.i.push(q, q + 2, q + 1, q + 1, q + 2, q + 3) }
    for (const [on, c, r, sg] of [[cap & 1, a, r0, -1], [cap & 2, b, r1, 1]]) if (on) { const o = this.v(...c, d[0] * sg, d[1] * sg, d[2] * sg, 0, 0, col, t); for (let i = 0; i <= s; i++) { const w = i / s * 2 * Math.PI, e = Math.cos(w) * r, q = Math.sin(w) * r; this.v(c[0] + x[0] * e + y[0] * q, c[1] + x[1] * e + y[1] * q, c[2] + x[2] * e + y[2] * q, d[0] * sg, d[1] * sg, d[2] * sg, e, q, col, t); if (i) sg > 0 ? this.i.push(o, o + i, o + i + 1) : this.i.push(o, o + i + 1, o + i) } }
  }
  lathe(cx, cz, prof, s, col, t) { for (let i = 0; i + 1 < prof.length; i++) if (prof[i][1] !== prof[i + 1][1]) this.tube([cx, prof[i][1], cz], [cx, prof[i + 1][1], cz], prof[i][0], prof[i + 1][0], s, col, t, i === prof.length - 2 ? 2 : 0) }
  arrays(THREE) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(this.n, v => Math.round(v * 127)), 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.u), 2)); g.setAttribute('color', new THREE.BufferAttribute(Uint8Array.from(this.c, v => Math.round(Math.sqrt(Math.min(1, v)) * 255)), 3, true)); g.setAttribute('aT', new THREE.BufferAttribute(Uint8Array.from(this.t), 1)); g.setIndex(this.nv < 65536 ? new THREE.BufferAttribute(new Uint16Array(this.i), 1) : new THREE.BufferAttribute(new Uint32Array(this.i), 1)); return g }
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = (a) => Math.hypot(a[0], a[1], a[2]), nrm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l] }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

// ------------------------------------------------------------------ models (utility poles hang from their top at y = 0)
const POLE_H = 17
function pole(lod, phase3, trafo) {
  const b = new B(), s = [10, 5, 3][lod], w = T.wood
  b.tube([0, -POLE_H, 0], [0, 0, 0], .165, .105, s, C.wood, w, lod < 2 ? 2 : 0)
  if (lod === 2) { if (phase3) b.box(0, -.6, 0, 2.5, .12, .1, C.wood2, w); if (trafo) b.box(.0, -2.6, .42, .46, .9, .46, C.can, T.paint); return b }
  const ins = (x, y, z, h = .2) => { if (lod) b.box(x, y + h / 2, z, .08, h, .08, C.porc, T.paint); else b.lathe(x, z, [[.02, y - .08], [.045, y], [.06, y + .04], [.035, y + .07], [.055, y + .11], [.03, y + h]], 7, C.porc, T.paint) }
  if (phase3) {
    b.box(0, -.6, -.17, 2.45, .115, .09, C.wood2, w); ins(-1.08, -.53, -.17); ins(1.08, -.53, -.17); ins(.34, -.53, -.17)
    if (!lod) for (const k of [-1, 1]) b.tube([k * .72, -.62, -.2], [0, -1.12, -.12], .012, .012, 4, C.galv, T.galv)
  } else ins(0, .02, 0, .24)
  // neutral spool, comms clamp, ground wire moulding, tag
  b.box(0, -2.3, -.17, .07, .12, .1, C.porc, T.paint)
  if (!lod) { b.box(0, -3.9, -.17, .05, .16, .12, C.galv, T.galv); b.box(.15, -9, 0, .03, 9, .035, C.wood2, w); b.box(0, -8.6, -.15, .1, .15, .015, C.galv, T.galv); b.box(0, -4.3, -.16, .05, .1, .12, C.blk, T.rubber); if (!trafo) b.tube([-.1, -4.0, -.22], [-.1, -4.0, .5], .045, .045, 6, C.blk, T.rubber, 3) }
  if (trafo) {
    const z = .44, y = -3.0; if (lod) b.box(0, y + .42, z, .44, .84, .44, C.can, T.paint); else {
      b.lathe(0, z, [[.2, y], [.235, y + .03], [.235, y + .78], [.25, y + .8], [.25, y + .84], [.06, y + .92]], 14, C.can, T.paint); b.lathe(.08, z, [[.03, y + .88], [.05, y + .93], [.03, y + .98], [.05, y + 1.03], [.02, y + 1.16]], 7, C.porc, T.paint)
      for (const h of [.18, .66]) b.box(0, y + h, z - .28, .1, .06, .16, C.galv, T.galv); for (const k of [-1, 0, 1]) b.box(k * .1, y + .6, z + .245, .05, .06, .06, C.blk, T.rubber)
      b.tube([.08, y + 1.16, z], [.1, -.75, .15], .008, .008, 4, C.blk, T.rubber); b.lathe(.17, .16, [[.03, -1.35], [.045, -1.3], [.045, -.85], [.02, -.78]], 7, C.porc, T.paint)
    }
  }
  return b
}
function tower(lod) { // lattice steel tower, 30 m, foot at y=0 (scaled in height)
  const b = new B(), H = 30, w = (y) => y < 19 ? 3.6 - y / 19 * 2.7 : .9, lv = lod ? [0, 10, 19, 30] : [0, 5, 9.6, 13.4, 16.4, 19, 21.6, 24.2, 27, 30], th = lod ? .14 : .1
  const bar = (p, q, r = th) => b.tube(p, q, r, r, lod ? 3 : 4, C.gal2, T.galv)
  for (let i = 0; i + 1 < lv.length; i++) { const y0 = lv[i], y1 = lv[i + 1], a = w(y0), c = w(y1); for (const [sx, sz, tx, tz] of [[1, 1, -1, 1], [-1, 1, -1, -1], [-1, -1, 1, -1], [1, -1, 1, 1]]) { bar([sx * a, y0, sz * a], [sx * c, y1, sz * c], th * 1.25); if (!lod) { bar([sx * a, y0, sz * a], [tx * c, y1, tz * c], .05); bar([tx * a, y0, tz * a], [sx * c, y1, sz * c], .05) } bar([sx * c, y1, sz * c], [tx * c, y1, tz * c], .05) } }
  for (const s of [-1, 1]) { bar([s * .9, 23, 0], [s * 8.2, 24.2, 0]); bar([s * .9, 25.6, 0], [s * 8.2, 24.2, 0], .07); bar([s * .9, 29, 0], [s * 4.2, 30, 0]); if (!lod) { bar([s * .9, 23, -.8], [s * 8.2, 24.2, 0], .05); for (const x of [2.6, 4.4, 6.2]) bar([s * x, 23.25 + x * .1, 0], [s * (x + .9), 25.4 - x * .15, 0], .04) } }
  for (const x of [-8, 0, 8]) b.tube([x, 24.1, 0], [x, 22.7, 0], .09, .09, lod ? 3 : 7, C.porc, T.paint)
  return b
}
function hframe(lod) { // wood H-frame, 20 m, foot at 0
  const b = new B(), s = lod ? 4 : 8; for (const x of [-2.2, 2.2]) b.tube([x, 0, 0], [x, 20, 0], .22, .15, s, C.wood, T.wood, 2)
  b.box(0, 18, -.24, 10, .26, .16, C.wood2, T.wood); if (!lod) b.box(0, 18, .24, 10, .26, .16, C.wood2, T.wood); for (const k of [1, -1]) b.tube([-2.2 * k, 9.5, 0], [2.2 * k, 14.5, 0], .09, .09, lod ? 3 : 6, C.wood2, T.wood)
  for (const x of [-4.6, 0, 4.6]) b.tube([x, 17.9, 0], [x, 16.6, 0], .08, .08, lod ? 3 : 7, C.porc, T.paint); return b
}
function mailbox(lod, col, twin, post) {
  const b = new B(), W = .165, H = .13, L = .5, y = 1.05, s = lod ? 3 : 7, t = col === C.gal2 ? T.galv : T.paint, pw = post ? C.wht : C.wood2
  const bx = (x) => { // rounded top box, door to -Z (road)
    const z0 = -L / 2 - .1, z1 = z0 + L, pr = [[-W / 2, 0], [-W / 2, H]]; for (let i = 1; i < s; i++) { const a = Math.PI - i / s * Math.PI; pr.push([Math.cos(a) * W / 2, H + Math.sin(a) * W / 2]) } pr.push([W / 2, H], [W / 2, 0])
    for (let i = 0; i + 1 < pr.length; i++) { const a = pr[i], c = pr[i + 1]; b.q([x + a[0], y + a[1], z1], [x + c[0], y + c[1], z1], [x + c[0], y + c[1], z0], [x + a[0], y + a[1], z0], col, t) }
    for (const [z, sg] of [[z0, -1], [z1, 1]]) { const o = b.v(x, y + .1, z, 0, 0, sg, 0, 0, col, t); pr.forEach((r, i) => { b.v(x + r[0], y + r[1], z, 0, 0, sg, r[0], r[1], col, t); if (i) sg > 0 ? b.i.push(o, o + i + 1, o + i) : b.i.push(o, o + i, o + i + 1) }); const e = o + pr.length; sg > 0 ? b.i.push(o, o + 1, e) : b.i.push(o, e, o + 1) }
    if (!lod) { b.box(x, y + H + .05, z0 - .012, .045, .03, .025, C.galv, T.galv); b.box(x, y + .01, (z0 + z1) / 2, W + .012, .02, L, col, t, 't'); b.box(x + W / 2 + .008, y + .13, z0 + .2, .006, .03, .17, C.red, T.paint); b.box(x + W / 2 + .008, y + .13, z0 + .13, .006, .06, .05, C.red, T.paint) }
  }
  if (twin) { bx(-.12); bx(.12); b.box(0, y - .02, -.05, .5, .035, .4, pw, T.wood) } else { bx(0); b.box(0, y - .02, -.08, .14, .035, .46, pw, T.wood) }
  b.box(0, .35, .06, .09, 1.42, .09, pw, T.wood, 'd'); if (!lod) { b.box(0, y - .1, -.06, .07, .08, .42, pw, T.wood); if (post) b.box(0, 1.09, .06, .12, .04, .12, pw, T.wood) }
  return b
}
function hydrant(lod) { const b = new B(), s = lod ? 5 : 12, r = C.red; b.lathe(0, 0, [[.15, -.05], [.15, .05], [.1, .06], [.1, .5], [.14, .51], [.14, .56], [.11, .58], [.08, .68], [.03, .72], [.03, .77]], s, r, T.paint); for (const [x, z, k] of [[1, 0, .05], [-1, 0, .05], [0, -1, .075]]) b.tube([0, .4, 0], [x * .19, .4, z * .19], k, k, lod ? 4 : 8, r, T.paint, 2); return b }
function lampArm(lod) { // hangs on a utility pole at y=0, arm to the road (-Z)
  const b = new B(), a = [[0, 0, -.1], [0, .28, -.7], [0, .42, -1.5], [0, .42, -2.1]]; for (let i = 0; i < 3; i++) b.tube(a[i], a[i + 1], .028, .028, lod ? 3 : 6, C.galv, T.galv)
  b.box(0, .43, -2.35, .26, .075, .62, C.can, T.paint); b.q([-.1, .385, -2.62], [.1, .385, -2.62], [.1, .385, -2.18], [-.1, .385, -2.18], C.lens, T.lamp); if (!lod) b.box(0, .5, -2.15, .07, .07, .07, C.blk, T.paint); return b
}
function lampPost(lod) { const b = new B(), s = lod ? 5 : 10, k = C.blk; b.lathe(0, 0, [[.17, -.1], [.17, .25], [.1, .4], [.065, .6], [.05, 3.2], [.08, 3.25], [.11, 3.4]], s, k, T.paint); b.lathe(0, 0, [[.13, 3.4], [.19, 3.62], [.2, 3.78], [.15, 3.98]], s, C.lens, T.lamp); b.lathe(0, 0, [[.17, 3.98], [.08, 4.1], [.02, 4.25]], s, k, T.paint); return b }
function signal(lod, on) { // 3-section head hanging with its top at y=0, facing -Z
  const b = new B(), k = C.ylw; b.box(0, -.55, 0, .34, 1.05, .2, k, T.paint); b.box(0, -.55, .02, .46, 1.18, .02, C.blk, T.paint)
  const cl = [[1, .03, .015], [1, .42, .01], [.02, .85, .33]]; for (let i = 0; i < 3; i++) { const y = -.2 - i * .345, l = i === on; if (lod) b.box(0, y, -.1, .22, .22, .03, l ? cl[i] : C.trim, l ? T.lit : T.paint); else { b.tube([0, y, -.09], [0, y, -.115], .135, .125, 14, l ? cl[i] : cl[i].map(v => v * .08 + .01), l ? T.lit : T.paint, 2); const n = 10; for (let q = 0; q < n; q++) { const a0 = Math.PI * (q / n), a1 = Math.PI * ((q + 1) / n), P = (a, z) => [Math.cos(a) * .15, y + Math.sin(a) * .15, z]; b.q(P(a0, -.1), P(a0, -.3), P(a1, -.3), P(a1, -.1), C.blk, T.paint); b.q(P(a1, -.1), P(a1, -.3), P(a0, -.3), P(a0, -.1), C.blk, T.paint) } } }
  b.tube([0, 0, 0], [0, .5, 0], .025, .025, 5, C.galv, T.galv); return b
}
function pedestal() { const b = new B(); b.lathe(0, 0, [[.23, 0], [.2, .1], [.13, .12], [.11, 5.6]], 12, C.galv, T.galv); return b }

// ------------------------------------------------------------------ cars: lofted bodies from side profiles (x = metres from the front bumper)
const CAR = {
  sedan: { L: 4.8, W: 1.84, wh: [.93, 3.76], r: .335, base: .21, top: [[0, .60], [.06, .70], [.3, .80], [.9, .90], [1.42, .97], [2.2, 1.405], [2.7, 1.45], [3.2, 1.42], [4.08, 1.08], [4.65, 1.05], [4.78, .98], [4.8, .84]], belt: [[0, .56], [.3, .74], [1.3, .90], [2.5, .95], [4.0, 1.0], [4.7, .98], [4.8, .80]], w: [[0, .66], [.12, .82], [.5, .95], [1.2, 1], [3.6, 1], [4.4, .95], [4.7, .86], [4.8, .76]], ws: [1.42, 2.2], bw: [3.2, 4.08], sg: [1.62, 3.92], pil: [2.62, 2.72], rw: .73, doors: [1.52, 2.67, 3.62] },
  suv: { L: 4.72, W: 1.88, wh: [.90, 3.66], r: .365, base: .27, top: [[0, .72], [.05, .86], [.3, .98], [.8, 1.05], [1.28, 1.10], [1.95, 1.60], [2.4, 1.69], [3.6, 1.69], [4.15, 1.64], [4.5, 1.15], [4.66, 1.08], [4.72, .9]], belt: [[0, .68], [.3, .92], [1.2, 1.04], [2.5, 1.08], [4.2, 1.13], [4.6, 1.05], [4.72, .85]], w: [[0, .72], [.1, .86], [.45, .97], [1.1, 1], [3.7, 1], [4.4, .97], [4.66, .9], [4.72, .82]], ws: [1.28, 1.95], bw: [4.15, 4.5], sg: [1.5, 4.12], pil: [2.5, 2.62], pil2: [3.42, 3.52], rw: .78, doors: [1.4, 2.56, 3.45], rails: 1, clad: 1 },
  pickup: { L: 5.75, W: 1.98, wh: [1.02, 4.62], r: .40, base: .36, top: [[0, .84], [.05, 1.02], [.35, 1.10], [.9, 1.16], [1.5, 1.20], [2.12, 1.76], [2.6, 1.86], [3.55, 1.85], [3.78, 1.24], [3.82, 1.22], [5.68, 1.22], [5.75, 1.12]], belt: [[0, .8], [.35, 1.04], [1.4, 1.14], [2.6, 1.17], [3.8, 1.19], [5.7, 1.19], [5.75, 1.05]], w: [[0, .78], [.1, .9], [.45, .97], [1.1, 1], [5.4, 1], [5.7, .97], [5.75, .94]], ws: [1.5, 2.12], bw: [3.55, 3.78], sg: [1.72, 3.5], pil: [2.62, 2.74], rw: .78, doors: [1.62, 2.68, 3.62], bed: [3.86, 5.66], clad: 0 },
  hatch: { L: 4.25, W: 1.78, wh: [.84, 3.42], r: .32, base: .2, top: [[0, .62], [.06, .74], [.3, .85], [.8, .94], [1.15, 1.0], [1.95, 1.44], [2.4, 1.49], [3.3, 1.45], [3.75, 1.36], [4.1, 1.0], [4.22, .92], [4.25, .75]], belt: [[0, .58], [.3, .78], [1.1, .93], [2.4, .98], [3.8, 1.04], [4.15, .95], [4.25, .7]], w: [[0, .68], [.12, .84], [.45, .96], [1.1, 1], [3.3, 1], [4.0, .95], [4.2, .86], [4.25, .78]], ws: [1.15, 1.95], bw: [3.75, 4.1], sg: [1.36, 3.7], pil: [2.42, 2.52], rw: .74, doors: [1.3, 2.47, 3.36] }
}
const lerpT = (t, x) => { if (x <= t[0][0]) return t[0][1]; for (let i = 1; i < t.length; i++) if (x <= t[i][0]) { const a = t[i - 1], b = t[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]) } return t[t.length - 1][1] }
function car(k, lod) {
  const D = CAR[k], b = new B(), hw = D.W / 2, L = D.L, st = new Set(), zc = L / 2, ar = D.r + .055
  for (const t of [D.top, D.w]) for (const [x] of t) st.add(x); for (const x of [...D.ws, ...D.bw, ...D.sg]) st.add(x)
  if (lod < 2) for (const x of [D.pil, D.pil2]) if (x) x.forEach(v => st.add(v)); if (lod === 0) for (const x of [1.7, 1.95, 2.45]) st.add(x)
  if (lod < 2) for (const c of D.wh) for (const f of lod ? [-1, -.7, 0, .7, 1] : [-1.0, -.96, -.82, -.55, -.2, .2, .55, .82, .96, 1.0]) st.add(c + f * ar)
  let X = [...st].sort((a, b) => a - b); if (lod === 2) X = X.filter((x, i) => i % 2 === 0 || x === L || x === 0 || [...D.ws, ...D.bw].includes(x)); X = X.filter((x, i) => !i || x - X[i - 1] > .012)
  const ring = X.map(x => {
    const w = hw * lerpT(D.w, x), top = lerpT(D.top, x), be = Math.min(lerpT(D.belt, x), top - .015), cab = clamp01((top - be - .06) / .35); let yb = D.base + (x < .25 ? (.25 - x) * .35 : 0) + (x > L - .35 ? (x - L + .35) * .5 : 0)
    if (lod < 2) for (const c of D.wh) { const d = Math.abs(x - c); if (d <= ar + .001) yb = Math.max(yb, D.r - .02 + Math.sqrt(Math.max(0, ar * ar - d * d))) }
    const rw = w * (.90 + (D.rw - .90) * cab), e = top - .035 - .02 * cab, m = Math.min(be - .02, .62 * be + .08), z = x - zc, y1 = Math.min(Math.max(yb + .02, m * .72), be - .06), y2 = Math.min(Math.max(yb + .05, m), be - .03)
    return [[w * .95, yb], [w * .99, y1], [w, y2], [w * .965, be], [rw, e], [rw * .72, top - .006], [0, top + .012]].map(([a, y]) => [a, y, z])
  })
  // faces with creased normals; both sides
  const N = X.length, R = ring[0].length, F = []
  for (let i = 0; i + 1 < N; i++) for (let j = 0; j + 1 < R; j++) {
    const xm = (X[i] + X[i + 1]) / 2, gh = lerpT(D.top, xm) - lerpT(D.belt, xm) > .12; let t = T.car, c = [1, 1, 1]
    if (j === 3 && gh && xm > D.sg[0] && xm < D.sg[1] && !(lod < 2 && (xm > D.pil[0] && xm < D.pil[1] || D.pil2 && xm > D.pil2[0] && xm < D.pil2[1]))) { t = T.glass; c = C.gls }
    if (j >= 4 && (xm > D.ws[0] + .02 && xm < D.ws[1] - .02 || xm > D.bw[0] + .02 && xm < D.bw[1] - .02)) { t = T.glass; c = C.gls }
    if (D.bed && j >= 4 && xm > D.bed[0] && xm < D.bed[1]) { t = T.rubber; c = C.trim }
    if (D.clad && j === 0) { t = T.rubber; c = C.trim } if (j === 0 && !D.clad && lod < 2 && (xm < .2 || xm > L - .25)) { t = T.rubber; c = C.trim }
    const P = [ring[i][j], ring[i + 1][j], ring[i + 1][j + 1], ring[i][j + 1]], n = nrm(cross(sub(P[2], P[0]), sub(P[3], P[1]))); F.push({ i, j, P, n, t, c })
  }
  const at = {}; for (const f of F) for (const [a, d] of [[0, 0], [1, 0], [1, 1], [0, 1]]) (at[(f.i + a) + ',' + (f.j + d)] ||= []).push(f)
  for (const sgn of [1, -1]) for (const f of F) {
    const k0 = b.nv; [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(([a, d], q) => { let n = [0, 0, 0]; for (const g of at[(f.i + a) + ',' + (f.j + d)]) if (dot(g.n, f.n) > .72) n = [n[0] + g.n[0], n[1] + g.n[1], n[2] + g.n[2]]; if (f.j + d === R - 1) n[0] = 0; n = nrm(n); const p = f.P[q]; b.v(p[0] * sgn, p[1], p[2], n[0] * sgn, n[1], n[2], p[2], p[1], f.c, f.t) })
    sgn > 0 ? b.i.push(k0, k0 + 2, k0 + 1, k0, k0 + 3, k0 + 2) : b.i.push(k0, k0 + 1, k0 + 2, k0, k0 + 2, k0 + 3)
  }
  // nose and tail caps
  for (const [r, s] of [[ring[0], -1], [ring[N - 1], 1]]) for (let j = 0; j + 1 < R; j++) { const a = r[j], c = r[j + 1]; const A = [-a[0], a[1], a[2]], Cc = [-c[0], c[1], c[2]]; s < 0 ? b.q(a, A, Cc, c, j ? [1, 1, 1] : C.trim, j ? T.car : T.rubber) : b.q(A, a, c, Cc, j ? [1, 1, 1] : C.trim, j ? T.car : T.rubber) }
  const z0 = -zc, z1 = zc, yh = lerpT(D.top, .05), pk = k === 'pickup'
  // underside block (also hides the hollow wheel wells)
  b.box(0, D.base + .19, 0, D.W * .72, .28, L * .8, C.blk, T.dark, 't')
  const fz = (x, lat, y, w, h, ang, col, t, rear) => { // plate on nose or tail: centre lateral lat, height y
    const s = rear ? 1 : -1, z = (rear ? z1 : z0) + s * x, c = Math.cos(ang), n = Math.sin(ang); const P = (u, v) => [lat + u * c, y + v, z - s * Math.abs(u) * 0 - s * (lat > 0 ? u : -u) * n * (lat ? 1 : 0)]; s < 0 ? b.q(P(w / 2, -h / 2), P(-w / 2, -h / 2), P(-w / 2, h / 2), P(w / 2, h / 2), col, t) : b.q(P(-w / 2, -h / 2), P(w / 2, -h / 2), P(w / 2, h / 2), P(-w / 2, h / 2), col, t)
  }
  if (lod < 2) {
    const wy = yh - .13, lw = hw * .72
    fz(.012, 0, wy - .02, hw * (pk ? 1.05 : .85), pk ? .3 : .13, 0, C.blk, T.dark); fz(.01, 0, D.base + .16, hw * 1.1, .12, 0, C.blk, T.dark)
    // lamps wrap round the corners: nose / tail depth at a lateral position comes from the plan-view width table
    const inv = (r, rear) => { const t = rear ? [...D.w].reverse().map(q => [L - q[0], q[1]]) : D.w; for (let i = 1; i < t.length; i++) if (r <= t[i][1] + 1e-6) return r <= t[0][1] ? 0 : t[i - 1][0] + (t[i][0] - t[i - 1][0]) * (r - t[i - 1][1]) / (t[i][1] - t[i - 1][1] || 1); return .5 }
    const lamp = (rear, r0, r1, y0, y1, col, t) => { const n = 4, sg = rear ? 1 : -1, zz = r => (rear ? z1 : z0) - sg * (inv(r, rear) - .012); for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const a = r0 + (r1 - r0) * i / n, c = r0 + (r1 - r0) * (i + 1) / n, e = .008; const q = [[s * (a * hw + e), y0, zz(a)], [s * (c * hw + e), y0, zz(c)], [s * (c * hw + e), y1, zz(c)], [s * (a * hw + e), y1, zz(a)]]; s * sg > 0 ? b.q(q[0], q[1], q[2], q[3], col, t) : b.q(q[1], q[0], q[3], q[2], col, t) } }
    const nt = lerpT(D.top, 0), rt = lerpT(D.top, L); lamp(0, pk ? .60 : .46, .93, nt - (pk ? .24 : .15), nt - .03, C.hl, T.glass + 20)
    lamp(1, pk ? .80 : .5, .95, rt - (pk ? .42 : .19), rt - .04, C.tail, T.tail)
    if (!pk) fz(.006, 0, D.base + .1, hw * 1.0, .14, 0, C.trim, T.rubber, 1)
    for (const s of [-1, 1]) { const mx = D.ws[0] + .32, my = lerpT(D.belt, mx) + .08; b.box(s * (hw + .07), my, mx - zc, .19, .13, .1, [1, 1, 1], T.car); }
    for (const c of D.wh) for (const s of [-1, 1]) { // wheels
      const z = c - zc, xo = s * (hw - .015), xi = s * (hw - .24), n = lod ? 9 : 20, r = D.r; b.tube([xi, r - .02, z], [xo, r - .02, z], r, r, n, C.rub, T.rubber); const rr = r * .67
      b.tube([xo, r - .02, z], [xo + s * .006, r - .02, z], r, rr, n, C.rub, T.rubber); b.tube([xo + s * .006, r - .02, z], [xo - s * .05, r - .02, z], rr, rr * .96, n, C.alloy, T.alloy); b.tube([xo - s * .049, r - .02, z], [xo - s * .05, r - .02, z], rr, .001, n, C.trim, T.dark)
      if (!lod) for (let q = 0; q < 5; q++) { const a = q / 5 * 6.283 + .3, u = [Math.cos(a), Math.sin(a)], v = [-u[1], u[0]], P = (p, w, x) => [x, r - .02 + u[1] * p + v[1] * w, z + u[0] * p + v[0] * w]; const A = [P(.02, -.045, xo - s * .015), P(rr * .97, -.028, xo - s * .008), P(rr * .97, .028, xo - s * .008), P(.02, .045, xo - s * .015)]; s > 0 ? b.q(A[3], A[2], A[1], A[0], C.alloy, T.alloy) : b.q(A[0], A[1], A[2], A[3], C.alloy, T.alloy) }
    }
  }
  if (!lod) { // shut lines, handles, roof rails
    for (const x of D.doors) for (const s of [-1, 1]) { const w = hw * lerpT(D.w, x), y0 = D.base + .12, ym = .62 * lerpT(D.belt, x) + .08, y1 = lerpT(D.belt, x) - .01, z = x - zc, e = .004; for (const [a, c, wa, wb] of [[y0, ym, .985, 1], [ym, y1, 1, .965]]) { const P = [[s * (w * wa + e), a, z - .004], [s * (w * wa + e), a, z + .004], [s * (w * wb + e), c, z + .004], [s * (w * wb + e), c, z - .004]]; s > 0 ? b.q(P[1], P[0], P[3], P[2], C.blk, T.dark) : b.q(P[0], P[1], P[2], P[3], C.blk, T.dark) } }
    for (const x of D.doors.slice(1)) for (const s of [-1, 1]) b.box(s * hw * .992, lerpT(D.belt, x) - .1, x - zc - .16, .03, .03, .17, [1, 1, 1], T.car)
    if (D.rails) for (const s of [-1, 1]) b.box(s * hw * .72, 1.70, .5, .035, .035, 1.9, C.blk, T.paint)
  }
  return b
}
const clamp01 = (v) => v < 0 ? 0 : v > 1 ? 1 : v

const PAINT = [[.80, .80, .78, 22], [.012, .012, .014, 18], [.10, .105, .11, 17], [.42, .43, .44, 13], [.03, .055, .13, 9], [.20, .012, .014, 8], [.05, .07, .055, 4], [.10, .13, .17, 4], [.18, .15, .11, 3], [.27, .03, .01, 2]]
const SG = { grn: [0, .20, .10], red: [.31, .008, .014], wht: [.72, .72, .70], blk: [.012, .012, .012], ylw: [.78, .42, .01], alu: [.40, .41, .42], brn: [.12, .06, .03], fyg: [.55, .72, .02] }

// ================================================================== module
export default async function create(ctx) {
  const { THREE, u: U } = ctx
  rail.g = ctx.roads?.nearest ? ctx.roads : null
  const atlas = await fetch((ctx.base || '') + 'tex/prop_signs.json').then(r => r.json())
  const tex = { d: ctx.tex('tex/prop_detail.jpg', { repeat: true, aniso: 4 }), s: ctx.tex('tex/prop_signs.webp', { aniso: 8 }) }
  const mat = propMaterial(ctx, tex), smat = signMaterial(ctx, tex), wmat = wireMaterial(ctx), gmat = glowMaterial(ctx)

  // ---- batched repeated objects
  const def = {}, geos = []
  const reg = (name, lods, dist, extra) => { def[name] = { ids: lods.map(b => { geos.push(b.arrays(THREE)); return geos.length - 1 }), dist, ...extra } }
  const L3 = (f) => [f(0), f(1), f(2)], L2 = (f) => [f(0), f(1)]
  for (const p of [0, 1]) for (const t of [0, 1]) reg('pole' + p + t, L3(l => pole(l, p, t)), [80, 260, 1400])
  reg('tower', L2(tower), [260, 1600]); reg('hframe', L2(hframe), [160, 1300])
  const MB = [[C.blk, 0, 0], [C.blk, 0, 1], [C.wht, 0, 1], [C.gal2, 0, 0], [C.grn, 0, 0], [C.blk, 1, 0], [hx(0x5b4a3c), 0, 0]]; MB.forEach((m, i) => reg('mail' + i, L2(l => mailbox(l, m[0], m[1], m[2])), [45, 260]))
  reg('hyd', L2(hydrant), [30, 160]); reg('arm', L2(lampArm), [60, 350]); reg('post', L2(lampPost), [50, 350])
  for (const k of [0, 1, 2, 3]) reg('sig' + k, L2(l => signal(l, k)), [60, 500]); reg('sigpole', [pedestal()], [450])
  for (const k of Object.keys(CAR)) reg('car_' + k, L3(l => car(k, l)), [42, 130, 600], { car: 1 })
  let nv = 0, ni = 0; for (const g of geos) { nv += g.attributes.position.count; ni += g.index.count }
  const MAXI = 9000, bm = new THREE.BatchedMesh(MAXI, nv, ni, mat); bm.name = 'props'; bm.sortObjects = false; bm.perObjectFrustumCulled = true; bm.frustumCulled = false; bm.castShadow = bm.receiveShadow = true
  const gid = geos.map(g => bm.addGeometry(g)); geos.length = 0
  const tris = {}; { const c = new THREE.Color(1, 1, 1), id = bm.addInstance(gid[0]); bm.setColorAt(id, c); bm.deleteInstance(id) }
  ctx.scene.add(bm)
  const items = new Set(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), P = new THREE.Vector3(), S = new THREE.Vector3(), col = new THREE.Color()
  let qs = 1, last = { x: 1e9, z: 0, t: 0 }, dirty = true, clock = 0
  const live = new Map()
  /** put an instance; a = heading, tilt optional */
  const put = (list, name, x, y, z, a, o = {}) => {
    if (bm.instanceCount >= MAXI - 2) return null
    const d = def[name], id = bm.addInstance(gid[d.ids[d.ids.length - 1]]); E.set(o.tx || 0, -a, o.tz || 0); Q.setFromEuler(E); M.compose(P.set(x, y, z), Q, S.set(o.sx || 1, o.sy || 1, o.sz || 1)); bm.setMatrixAt(id, M); col.setRGB(...(o.col || [1, 1, 1])); bm.setColorAt(id, col); bm.setVisibleAt(id, false)
    const it = { id, d, x, z, l: -2, far: o.far || 1, sig: o.sig, list }; list.push(it); items.add(it); return it
  }
  const nearRank = (x, z, r = 25) => { const g = ctx.roads; if (!g?.nearest) return null; const h = g.nearest(x, z, r, { public: true }, nearRank.o ||= {}); return h ? { h, cls: g.cls[g.c[h.seg]] } : null }
  const MAJ = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary'])

  function parse(tile) { if (tile.user.prp) return tile.user.prp; const s = tile.sec?.PRP; if (!s) return null; try { return tile.user.prp = JSON.parse(new TextDecoder().decode(new Uint8Array(s.buf, s.off, s.len))) } catch (e) { console.warn('PRP', tile.i, tile.j, e.message); return null } }

  const blank = (m, r) => { if (!m || !r || r[1] <= r[0]) return; const ix = m.geometry.index; if (!ix.cb) { ix.cb = 1; ix.onUploadCallback = function () { this.clearUpdateRanges() } } ix.array.fill(0, r[0], r[1]); ix.addUpdateRange(r[0], r[1] - r[0]); ix.needsUpdate = true }

  const api = {
    batch: bm, items,
    async addTile(tile) {
      const D = parse(tile); if (!D) { live.set(tile, { list: [], meshes: [], far: [], br: [], wr: [], ok: true }); return } const { cx, cz } = tile, list = [], o = { list, meshes: [], far: [], br: [], wr: [], ok: false }; live.set(tile, o)
      const lin = new B(), sf = new Signs(atlas), w = new Wires(), glow = []
      // everything that can be broken, with the slices of the merged meshes that belong to it
      const at0 = () => [lin.i.length, sf.i.length, w.i.length], thing = (k, x, z, y, a, h, m, it, e) => { const b = { k, x: x + cx, z: z + cz, y, a, h, it: (it || []).filter(Boolean), ...e }; if (m) { b.l = [m[0], lin.i.length]; b.s = [m[1], sf.i.length]; b.w = [m[2], w.i.length] } o.br.push(b); return b }
      const seg = (k, h) => (i0, p, q) => thing(k, (p[0] + q[0]) / 2, (p[2] + q[2]) / 2, (p[1] + q[1]) / 2, Math.atan2(q[0] - p[0], -(q[2] - p[2])), h, [i0, sf.i.length, w.i.length], null, { x0: p[0] + cx, z0: p[2] + cz, x1: q[0] + cx, z1: q[2] + cz })
       const hgt = (x, z, y) => (ctx.exact && !ctx.exact(x + cx, z + cz) ? null : ctx.height?.(x + cx, z + cz)) ?? y
      // poles
      let hyds = null; const ph = [], conn = new Map(), key = (x, z) => Math.round(x * 2) + ',' + Math.round(z * 2)
      for (const q of D.wires || []) if (q[6] === 0) for (const [x, z, X, Z] of [[q[0], q[1], q[3], q[4]], [q[3], q[4], q[0], q[1]]]) { const k = key(x, z), l = Math.hypot(X - x, Z - z) || 1, c = conn.get(k) || [0, 0, 0, (X - x) / l, (Z - z) / l]; c[0] += (X - x) / l; c[1] += (Z - z) / l; c[2]++; conn.set(k, c) }
      const is3 = (x, z) => { const r = nearRank(x + cx, z + cz); return r ? MAJ.has(r.cls) && r.cls !== 'tertiary' || r.cls === 'tertiary' && h1(ctx.roads.name[r.h.seg] * 31 + 7) < .5 : false }
      for (const q of D.poles || []) {
        const [x, z, y, h, ty, a] = q, r = h1(Math.round(x * 7) ^ Math.round(z * 13) << 8 ^ tile.i << 16)
        if (ty === 1) { thing('tower', x, z, y - .3, a, h, null, [put(list, 'tower', x + cx, y - .3, z + cz, a, { sy: h / 30, sx: Math.min(1.15, h / 28), sz: Math.min(1.15, h / 28) })], { key: key(x, z) }); continue }
        if (ty === 2) { thing('hframe', x, z, y - .3, a, h, null, [put(list, 'hframe', x + cx, y - .3, z + cz, a, { sy: h / 20 })], { key: key(x, z) }); continue }
        const p3 = is3(x, z) ? 1 : 0, tr = r < .2 ? 1 : 0; const c = conn.get(key(x, z)), pull = c ? Math.hypot(c[0], c[1]) : 0, lean = .006 + .010 * h1(r * 1e6 | 0)
        const m0 = at0(), pit = put(list, 'pole' + p3 + tr, x + cx, y + h, z + cz, a, { tx: (r - .5) * 2 * lean, tz: (h1(r * 7e5 | 0) - .5) * 2 * lean })
        if (c && pull > .45 && pull < 1.8 && c[2] < 4) { // guy wire opposite to the pull of the conductors
          const dx = -c[0] / pull, dz = -c[1] / pull, k = h * .42, X = x + dx * k, Z = z + dz * k, rd = nearRank(X + cx, Z + cz, 12)
          if (!rd || rd.h.d > Math.max(rd.h.hwL, rd.h.hwR) + .8) { const Y = hgt(X, Z, y); w.span(x, y + h - .9, z, X, Y, Z, 0, .006, 1); lin.at(0, 0, 0); const f = 2.1 / Math.hypot(k, y + h - .9 - Y); lin.tube([X, Y, Z], [X + (x - X) * f, Y + (y + h - .9 - Y) * f, Z + (z - Z) * f], .028, .028, 5, C.ylw, T.paint) }
        }
        thing('pole', x, z, y, a, h, m0, [pit], { key: key(x, z), tr })
        // the village has hydrants beside some of the Main Street poles
        if (c && x + cx > 2450 && x + cx < 3480 && z + cz > 660 && z + cz < 1200 && h1(r * 9e5 | 0) < .42 && MAJ.has(nearRank(x + cx, z + cz)?.cls)) { const X = x + c[3] * 1.9, Z = z + c[4] * 1.9; if (Math.abs(hgt(X + 1, Z, y) - hgt(X - 1, Z, y)) + Math.abs(hgt(X, Z + 1, y) - hgt(X, Z - 1, y)) < .55) (hyds ||= []).push([X, Z, hgt(X, Z, y)]) }
      }
      // wires
      for (const [x1, z1, y1, x2, z2, y2, k] of D.wires || []) {
        const L = Math.hypot(x2 - x1, z2 - z1); if (L < 1) continue; const wi = w.i.length; const sag = k === 4 ? L * L / 5200 : k === 5 ? L * L / 7000 : k === 3 ? L * .025 : k === 2 ? L * L / 2100 + .1 : L * L / 2700
        const nx = -(z2 - z1) / L, nz = (x2 - x1) / L
        if (k === 0) { const a = is3(x1, z1), b = is3(x2, z2); if (a || b) { for (const s of [-1.08, .34, 1.08]) { const A = a ? s : 0, B_ = b ? s : 0; w.span(x1 + nx * A, y1 + (a ? .03 : .55), z1 + nz * A, x2 + nx * B_, y2 + (b ? .03 : .55), z2 + nz * B_, sag, .0065) } } else w.span(x1, y1 + .55, z1, x2, y2 + .55, z2, sag, .0065) }
        else if (k === 2) { const s = .17; w.span(x1, y1, z1, x2, y2, z2, sag, .024); w.span(x1, y1 - .32, z1, x2, y2 - .32, z2, sag * 1.12, .017) }
        else w.span(x1, y1, z1, x2, y2, z2, sag, k === 4 ? .016 : k === 5 ? .007 : k === 3 ? .013 : .009)
        o.wr.push([key(x1, z1), key(x2, z2), wi, w.i.length])
      }
      if (ctx.idle) await ctx.idle(); if (!live.has(tile)) return
      // signs
      for (const s of D.signs || []) { const m = at0(), n0 = list.length; sign(s, lin, sf, list, cx, cz, hgt, w); if (lin.i.length > m[0] || list.length > n0) thing(s.t === 'signal' ? 'signal' : 'sign', s.x, s.z, hgt(s.x, s.z, s.y), s.a, s.t === 'signal' ? 6 : 2.9, m, list.slice(n0)) }
      // mailboxes
      const offBulb = (q) => { for (const b of ctx.roads?.bulbs || []) { if (b.pave) continue; const dx = q[0] + cx - b.x, dz = q[1] + cz - b.z, d = Math.hypot(dx, dz) || 1; if (d < b.r + .7) { q = q.slice(); q[0] = b.x + dx / d * (b.r + .8) - cx; q[1] = b.z + dz / d * (b.r + .8) - cz; q[2] = hgt(q[0], q[1], q[2]); q[3] = Math.atan2(-dx, dz); return q } } return q }
      ;(D.mail || []).map(offBulb).forEach(([x, z, y, a, num]) => {
        const r = h1(Math.round(x * 50) ^ Math.round(z * 50) << 10), v = r < .34 ? 0 : r < .5 ? 1 : r < .62 ? 2 : r < .74 ? 3 : r < .82 ? 4 : r < .86 ? 5 : 6, da = (h1(r * 1e7 | 0) - .5) * .16
        const m0 = at0(), mit = put(list, 'mail' + v, x + cx, y, z + cz, a + da, { tz: (h1(r * 3e7 | 0) - .5) * .06 }), done = () => { thing('mail', x, z, y, a + da, 1.35, m0, [mit]) }; if (!num) return done()
        const n = String(num).toUpperCase().replace(/[^0-9A-HJ-]/g, '').slice(0, 5), dark = v === 2 || v === 3, W = .036 * n.length, bw = v === 5 ? .12 + .088 : .088
        for (const sd of [-1, 1]) for (let i = 0; i < n.length; i++) { const f = -.10 + sd * (i - (n.length - 1) / 2) * .037; sf.face('g' + n[i], x, y + 1.05 + .075, z, a + da, sd * bw, f, a + da + sd * Math.PI / 2, dark ? SG.blk : [.8, .8, .78], dark ? [.62, .62, .6] : [.018, .018, .02], .036, .058) }
        done()
      })
      for (const [x, z, y] of [...D.hyd || [], ...hyds || []]) thing('hyd', x, z, y, 0, .8, null, [put(list, 'hyd', x + cx, y, z + cz, 0)])
      for (const [x, z, y, a, k] of D.lamps || []) { thing(k ? 'lamp' : 'arm', x, z, y, a, k ? 4.3 : 8.4, null, [k ? put(list, 'post', x + cx, y, z + cz, a) : put(list, 'arm', x + cx, y + 7.9, z + cz, a)], { glow: glow.length / 4 }); const d = k ? .3 : 2.4; glow.push(x + Math.sin(a) * d, y, z - Math.cos(a) * d, k ? 6 : 11) }
      for (const c of D.cars || []) {
        const [x, z, y, a, L] = c, r = h1(Math.round(x * 20) ^ Math.round(z * 20) << 12 ^ tile.j << 5), r2 = h1(r * 1e8 | 0); const k = c[5] && CAR[c[5]] ? c[5] : L > 5.35 ? 'pickup' : L > 4.9 ? (r < .45 ? 'pickup' : r < .8 ? 'suv' : 'sedan') : L > 4.4 ? (r < .55 ? 'suv' : 'sedan') : r < .5 ? 'hatch' : 'suv'
        let s = r2 * 100, pc = PAINT[0]; for (const p of PAINT) { if ((s -= p[3]) < 0) { pc = p; break } } const ca = Math.cos(a), sa = Math.sin(a), hf = (f, r) => hgt(x + sa * f + ca * r, z - ca * f + sa * r, y), tl = (t) => Math.atan(Math.max(-.2, Math.min(.2, t || 0))), cy = (hf(1.4, 0) + hf(-1.4, 0)) / 2 + .015, sc = Math.min(1.06, Math.max(.92, (L || CAR[k].L) / CAR[k].L)); const cit = put(list, 'car_' + k, x + cx, cy, z + cz, a, { tx: tl((hf(1.4, 0) - hf(-1.4, 0)) / 2.8), tz: tl((hf(0, .8) - hf(0, -.8)) / 1.6), sz: sc, sx: .5 + sc * .5, sy: .6 + sc * .4, col: pc.slice(0, 3) }); (tile.user.cars ||= []).push({ x: x + cx, y: cy, z: z + cz, a, k, it: cit, col: pc })
      }
      tile.user.barr = { rail: D.rail || [], fence: D.fence || [] } // moves.js vaults these
      for (const r of D.rail || []) rail(lin, r, tile, hgt, seg('rail', .8))
      for (const f of D.fence || []) fence(lin, f, hgt, seg('fence', 1.5))
      for (const [x, z, y, a, W] of D.gate || []) { const m0 = at0(); lin.at(x, y, z, a); const h = W / 2 + .3; for (const s of [-1, 1]) lin.tube([s * h, -.2, 0], [s * h, 1.25, 0], .07, .07, 7, C.grn, T.paint, 2); for (const Y of [.5, 1.05]) lin.tube([-h, Y, 0], [h, Y, 0], .035, .035, 6, C.ylw, T.paint); const gx = Math.cos(a) * h, gz = Math.sin(a) * h; thing('gate', x, z, y, a + Math.PI / 2, 1.2, m0, null, { x0: x + cx - gx, z0: z + cz - gz, x1: x + cx + gx, z1: z + cz + gz }) }
      for (const [x, z, y, a] of D.bench || []) { const m0 = at0(); lin.at(x, y, z, a); for (const k of [-.14, 0, .14]) lin.box(0, .45, k, 1.6, .035, .11, C.wood2, T.wood); for (const k of [.62, .8]) lin.box(0, k, .24, 1.6, .11, .03, C.wood2, T.wood); for (const s of [-.65, .65]) { lin.box(s, .22, 0, .06, .44, .38, C.blk, T.paint); lin.box(s, .62, .26, .06, .5, .03, C.blk, T.paint) } thing('bench', x, z, y, a, .9, m0) }
      lin.m = null
      if (ctx.idle) await ctx.idle(); if (!live.has(tile)) return
      const add = (geo, m, range, sh) => { geo.computeBoundingSphere(); const k = new THREE.Mesh(geo, m); k.matrixAutoUpdate = false; k.castShadow = !!sh; k.receiveShadow = !!sh; tile.group.add(k); o.meshes.push(k); const b = geo.boundingSphere; o.far.push({ k, x: cx + b.center.x, z: cz + b.center.z, r: b.radius, range }); return k }
      if (lin.nv) { o.lin = add(lin.arrays(THREE), mat, 520, 1); o.lin.name = 'roadside' }
      if (sf.n) { const k = add(sf.done(THREE), smat, 420, 0); k.receiveShadow = true; k.name = 'signs'; o.sf = k }
      if (w.n) { const k = add(w.done(THREE), wmat, 900, 0); k.renderOrder = 4; k.name = 'wires'; o.wm = k }
      if (glow.length) { const k = add(glowGeo(THREE, glow, hgt), gmat, 700, 0); k.renderOrder = -5; k.name = 'lamplight'; o.glow = k }
      dirty = true; o.ok = true
    },
    removeTile(tile) { const o = live.get(tile); if (!o) return; live.delete(tile); for (const it of o.list) { bm.deleteInstance(it.id); items.delete(it) } for (const m of o.meshes) { m.removeFromParent(); m.geometry.dispose() } tile.user.cars = tile.user.barr = null },
    // ---- for Survive: single objects out of the crowd. things(tile) lists them once the tile is complete
    things: tile => { const o = live.get(tile); return o?.ok ? o.br : null },
    /** leave out the parts of b that sit in merged meshes; items too unless keep is set */
    hide(tile, b, keep) { const o = live.get(tile); if (!o) return; blank(o.lin, b.l); blank(o.sf, b.s); blank(o.wm, b.w); if (!keep) for (const it of b.it) api.drop(it) },
    drop(it) { if (it.dead) return; it.dead = 1; bm.setVisibleAt(it.id, false) },
    /** the merged parts of b as loose meshes that share the tile's buffers */
    piece(tile, b) { const o = live.get(tile), L = []; if (!o) return L; for (const [m, r] of [[o.lin, b.l], [o.sf, b.s]]) if (m && r && r[1] > r[0]) { const G = new THREE.BufferGeometry(); for (const k in m.geometry.attributes) G.setAttribute(k, m.geometry.attributes[k]); G.setIndex(new THREE.BufferAttribute(m.geometry.index.array.slice(r[0], r[1]), 1)); const k = new THREE.Mesh(G, m.material); k.frustumCulled = false; k.matrixAutoUpdate = false; k.castShadow = m === o.lin; k.receiveShadow = true; k.free = () => { k.removeFromParent(); G.attributes = {}; G.dispose() }; L.push(k) } return L },
    /** cut every wire that hangs on the pole at key */
    /** a burnt-out shell of the same car: a color no paint has tells the shader */
    char(it) { bm.setColorAt(it.id, col.setRGB(2, 0, 0)) },
    cutWires(tile, key) { const o = live.get(tile); let n = 0; if (o) for (const r of o.wr) if ((r[0] === key || r[1] === key) && !r[4]) { r[4] = 1; n++; blank(o.wm, [r[2], r[3]]) } return n },
    lampOff(tile, i) { const o = live.get(tile); if (o?.glow) blank(o.glow, [i * 216, i * 216 + 216]) },
    matrix: (it, m) => bm.getMatrixAt(it.id, m), pose: (it, m) => { if (it.id != null) bm.setMatrixAt(it.id, m) },
    dark(it) { if (it.sig != null) { it.sig = null; it.d = def.sig3; it.l = -2; it.sgl = -1; dirty = true } },
    async restore(tile) { if (!live.has(tile)) return; api.removeTile(tile); await api.addTile(tile) },
    update(dt, cam) {
      clock += dt; const ph = clock % 44, sg = ph < 18 ? 2 : ph < 21.5 ? 1 : 0, sg2 = ph < 22 ? 0 : ph < 40 ? 2 : ph < 43 ? 1 : 0; const bl = clock % 1.1 < .55 ? 1 : 3; if (sg !== last.sg || sg2 !== last.sg2 || bl !== last.bl && api.blink) { last.bl = bl; last.sg = sg; last.sg2 = sg2; dirty = true }
      if (!dirty && clock - last.t < .2) return; if (!dirty && Math.abs(cam.x - last.x) + Math.abs(cam.z - last.z) < 2.5) return
      last.x = cam.x; last.z = cam.z; last.t = clock; dirty = false
      for (const it of items) {
        if (it.dead) continue
        const d = Math.hypot(it.x - cam.x, it.z - cam.z), D = it.d.dist, n = D.length; let l = -1
        for (let k = 0; k < n; k++) if (d < D[k] * qs * it.far * (it.l === k ? 1.08 : 1)) { l = k; break }
        const sgi = it.sig == null ? -1 : it.sig === 2 ? bl : it.sig ? sg2 : sg
        if (l === it.l && sgi === it.sgl) continue; if ((l < 0) !== (it.l < 0)) bm.setVisibleAt(it.id, l >= 0)
        if (l >= 0) bm.setGeometryIdAt(it.id, gid[(sgi >= 0 ? def['sig' + sgi] : it.d).ids[l]]); it.l = l; it.sgl = sgi
      }
      const nt = (U.uNight?.value || 0) > .03; for (const o of live.values()) for (const f of o.far) f.k.visible = (f.k !== o.glow || nt) && Math.hypot(f.x - cam.x, f.z - cam.z) - f.r < f.range * qs
    },
    setQuality(q) { qs = [.5, .75, 1, 1.35][q] ?? 1; dirty = true },
    setSeason() {},
    dispose() { for (const t of [...live.keys()]) api.removeTile(t); bm.removeFromParent(); bm.dispose(); for (const m of [mat, smat, wmat, gmat]) m.dispose() }
  }

  function sign(s, lin, sf, list, cx, cz, hgt, w) {
    const { x, z, a } = s, y = hgt(x, z, s.y), t = s.txt || [], r = h1(Math.round(x * 30) ^ Math.round(z * 30) << 9), a2 = a + (r - .5) * .10
    const post = (h, k = 0) => { lin.at(x, y, z, a2); if (k) lin.tube([0, -.2, 0], [0, h, 0], .03, .03, 8, k === 2 ? C.grn : C.galv, k === 2 ? T.paint : T.galv, 2); else { lin.box(0, h / 2 - .1, .018, .052, h + .2, .008, C.galv, T.galv); for (const e of [-1, 1]) lin.box(e * .026, h / 2 - .1, .034, .006, h + .2, .036, C.galv, T.galv) } }
    const flat = (k, h, fg, bg, dx = 0, scale = 1) => { const c = atlas.c[k]; if (!c) return 0; sf.face(k, x, y + h, z, a2, dx, .012, a2, fg, bg, c[4] * scale, c[5] * scale); sf.face(k, x, y + h, z, a2, dx, .002, a2 + Math.PI, SG.alu, SG.alu, c[4] * scale, c[5] * scale); return c[5] * scale }
    if (s.t === 'stop') { post(2.75); flat('stop', 2.42, SG.wht, SG.red) }
    else if (s.t === 'street') {
      const h = 2.95; post(h, 1); const bl = (name, dir, Y) => { const k = 'n:' + name, c = atlas.c[k] || atlas.c.blank; for (const e of [0, Math.PI]) sf.face(atlas.c[k] ? k : 'blank', x, y + Y, z, dir + Math.PI / 2 + e, 0, .006, dir + Math.PI / 2 + e, SG.wht, SG.grn, atlas.c[k] ? c[4] : .7, atlas.c[k] ? c[5] : .2) }
      bl(t[0], a, h + .13); if (t[1]) bl(t[1], s.b ?? a + Math.PI / 2, h + .38); lin.box(0, h + .12, 0, .008, .26, .008, C.galv, T.galv)
    }
    else if (s.t === 'speed') { post(2.75); flat('s' + t[0], 2.3, SG.blk, SG.wht) }
    else if (s.t === 'route') { post(2.95); const n = String(t[0]).replace(/\s/g, ''), us = t[1] === 'US'; flat((us ? 'us' : 'ct') + n, 2.25, us ? SG.blk : SG.blk, SG.wht); if (t[2]) flat('d' + t[2], 2.72, SG.blk, SG.wht) }
    else if (s.t === 'warn') { post(2.9); flat(t[1] === 'L' ? 'curveL' : 'curveR', 2.35, SG.blk, SG.ylw) }
    else if (s.t === 'crossing') { if (t[0] !== 'no' && (t[0] !== 'plain' || r < .35)) { post(2.9); flat('ped', 2.35, SG.blk, SG.fyg, 0, .9) } }
    else if (s.t === 'town') { const k = 't:' + t[0]; if (atlas.c[k]) { lin.at(x, y, z, a2); for (const e of [-.42, .42]) lin.box(e, 1.15, .03, .07, 2.6, .07, C.wood2, T.wood); flat(k, 2.15, SG.wht, SG.grn) } }
    else if (s.t === 'signal') {
      const bk = t[0] === 'blinker'; if (bk) api.blink = true
      put(list, 'sigpole', x + cx, y, z + cz, a); const wd = (s.w || 4) + 1.2, sig = Math.abs(Math.cos(a)) > .7 ? 1 : 0
      lin.at(x, y, z, a); lin.tube([0, 5.5, 0], [wd, 6.05, 0], .075, .045, 8, C.galv, T.galv, 2)     // arm reaches over the approach lane (local +X is towards the centre when facing the traffic)
      for (const f of bk ? [.95] : [.45, .92]) { const c = Math.cos(a), q = Math.sin(a), l = wd * f; put(list, 'sig0', x + cx + c * l, y + 5.42 + .5 * f, z + cz + q * l, a, { sig: bk ? 2 : sig }) }
    }
  }
  api.setQuality(ctx.quality ?? 2)
  return api
}

// ------------------------------------------------------------------ guard rail (W-beam on steel posts) and fences
const WB = [[0, .155], [.045, .13], [.075, .075], [.03, .02], [.02, 0], [.03, -.02], [.075, -.075], [.045, -.13], [0, -.155]]
const cutUp = (P, m) => { const O = [P[0]]; for (let i = 1; i < P.length; i++) { const a = P[i - 1], c = P[i], k = Math.max(1, Math.round(Math.hypot(c[0] - a[0], c[2] - a[2]) / m)); for (let j = 1; j <= k; j++) O.push([a[0] + (c[0] - a[0]) * j / k, a[1] + (c[1] - a[1]) * j / k, a[2] + (c[2] - a[2]) * j / k]) } return O }
function rail(b, r, tile, hgt, done) {
  b.m = null; let n = r.length / 3; if (n < 2) return
  // side facing the road: decided from the road graph is costly here, so the beam is modelled on both faces of the post line
  let P = []; for (let i = 0; i < n; i++) { const x = r[i * 3], z = r[i * 3 + 1]; P.push([x, hgt(x, z, r[i * 3 + 2]), z]) } P = cutUp(P, 7.6); n = P.length
  let side = 1; { const m = n >> 1, g = rail.g; if (g) { const h = g.nearest(P[m][0] + tile.cx, P[m][2] + tile.cz, 14, { public: true }, {}); if (h) { const d = sub(P[Math.min(m + 1, n - 1)], P[Math.max(m - 1, 0)]); side = (-d[2] * (h.x - tile.cx - P[m][0]) + d[0] * (h.z - tile.cz - P[m][2])) > 0 ? 1 : -1 } } }
  const N = P.map((p, i) => { const d = nrm(sub(P[Math.min(i + 1, n - 1)], P[Math.max(i - 1, 0)])), l = Math.hypot(d[0], d[2]) || 1; return [-d[2] / l * side, d[0] / l * side] }); let acc = 0, kp = 0
  for (let i = 0; i < n; i++) {
    const p = P[i], o = N[i], k = b.nv, end = i === 0 || i === n - 1, dr = end ? -.22 : 0, fl = end ? -.25 : 0
    for (let j = 0; j < WB.length; j++) { const a = WB[Math.max(0, j - 1)], c = WB[Math.min(WB.length - 1, j + 1)]; let dy = c[1] - a[1], dx = c[0] - a[0]; const l = Math.hypot(dx, dy), nx = -dy / l, ny = dx / l; b.v(p[0] + o[0] * (WB[j][0] + .13 + fl), p[1] + .58 + dr + WB[j][1], p[2] + o[1] * (WB[j][0] + .13 + fl), o[0] * nx, ny, o[1] * nx, acc, WB[j][1] * 2, C.gal2, T.galv) }
    if (i) { const i0 = b.i.length; for (let j = 0; j + 1 < WB.length; j++) { const A = kp + j, Bq = k + j; side > 0 ? b.i.push(A, A + 1, Bq, Bq, A + 1, Bq + 1) : b.i.push(A, Bq, A + 1, Bq, Bq + 1, A + 1) }
      const q = P[i - 1], L = Math.hypot(p[0] - q[0], p[2] - q[2]), m = Math.max(1, Math.round(L / 1.9)); acc += L
      // plain back of the beam
      const f = (s, oo, y) => [s[0] + oo[0] * .125, s[1] + y, s[2] + oo[1] * .125]; const e0 = i === 1 ? -.22 : 0, e1 = i === n - 1 ? -.22 : 0, o0 = N[i - 1]; const Q = [f(q, o0, .43 + e0), f(p, o, .43 + e1), f(p, o, .73 + e1), f(q, o0, .73 + e0)]; side < 0 ? b.q(Q[1], Q[0], Q[3], Q[2], C.galv, T.galv) : b.q(Q[0], Q[1], Q[2], Q[3], C.galv, T.galv)
      for (let c = 0; c < m; c++) { const t = (c + .5) / m, x = q[0] + (p[0] - q[0]) * t, y = q[1] + (p[1] - q[1]) * t, z = q[2] + (p[2] - q[2]) * t, h = Math.atan2(p[0] - q[0], -(p[2] - q[2])); b.at(x, y, z, h); b.box(0, .28, 0, .10, .96, .14, C.wood2, T.wood, 'd'); b.m = null } done?.(i0, P[i - 1], p) }
    kp = k
  }
}
function fence(b, f, hgt, done) { // chain link
  let n = f.length / 3, P = []; for (let i = 0; i < n; i++) P.push([f[i * 3], hgt(f[i * 3], f[i * 3 + 1], f[i * 3 + 2]), f[i * 3 + 1]]); b.m = null; P = cutUp(P, 5.6); n = P.length
  for (let i = 0; i + 1 < n; i++) { const i0 = b.i.length, a = P[i], c = P[i + 1], L = Math.hypot(c[0] - a[0], c[2] - a[2]), m = Math.max(1, Math.round(L / 2.8)); for (const y of [.08, 1.5]) b.tube([a[0], a[1] + y, a[2]], [c[0], c[1] + y, c[2]], .02, .02, 4, C.galv, T.galv); for (let k = 0; k < m; k++) { const t = k / m, x = a[0] + (c[0] - a[0]) * t, y = a[1] + (c[1] - a[1]) * t, z = a[2] + (c[2] - a[2]) * t; b.tube([x, y - .1, z], [x, y + 1.55, z], .028, .028, 5, C.galv, T.galv) }
    const q = [[a[0], a[1] + .08, a[2]], [c[0], c[1] + .08, c[2]], [c[0], c[1] + 1.5, c[2]], [a[0], a[1] + 1.5, a[2]]]; b.q(q[0], q[1], q[2], q[3], C.galv, 12); b.q(q[1], q[0], q[3], q[2], C.galv, 12); done?.(i0, a, c) }
}

// ------------------------------------------------------------------ sign faces
class Signs {
  constructor(at) { this.at = at; this.p = []; this.n_ = []; this.u = []; this.f = []; this.b = []; this.i = []; this.n = 0 }
  /** plate k: anchored at (x,y,z); moved by (dx right, dz forward) in the frame of heading a; facing heading "face" */
  face(k, x, y, z, a, dx, df, face, fg, bg, w, h) {
    const c = this.at.c[k]; if (!c) return; const W = this.at.W, H = this.at.H, ca = Math.cos(a), sa = Math.sin(a), X = x + ca * dx + sa * df, Z = z + sa * dx - ca * df
    const rx = -Math.cos(face), rz = -Math.sin(face), n = this.n   // reader's right as seen from the front
    for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const o = (i - .5) * w; this.p.push(X + rx * o, y + (j - .5) * h, Z + rz * o); this.n_.push(Math.sin(face) * 127, 0, -Math.cos(face) * 127); this.u.push((c[0] + i * c[2]) / W, 1 - (c[1] + (1 - j) * c[3]) / H); this.f.push(...fg.map(v => Math.sqrt(v) * 255), bg ? (fg === SG.alu ? 200 : 255) : 0); this.b.push(...(bg || fg).map(v => Math.sqrt(v) * 255)); this.n++ }
    this.i.push(n, n + 1, n + 2, n, n + 2, n + 3)
  }
  done(T3) { const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('normal', new T3.BufferAttribute(new Int8Array(this.n_), 3, true)); g.setAttribute('uv', new T3.BufferAttribute(new Float32Array(this.u), 2)); g.setAttribute('aF', new T3.BufferAttribute(new Uint8Array(this.f), 4, true)); g.setAttribute('aG', new T3.BufferAttribute(new Uint8Array(this.b), 3, true)); g.setIndex(this.n < 65536 ? new T3.BufferAttribute(new Uint16Array(this.i), 1) : new T3.BufferAttribute(new Uint32Array(this.i), 1)); return g }
}
// ------------------------------------------------------------------ wires: camera-facing ribbons at least a pixel wide, faded by coverage
class Wires {
  constructor() { this.p = []; this.d = []; this.i = []; this.n = 0 }
  span(x1, y1, z1, x2, y2, z2, sag, r, straight) {
    const L = Math.hypot(x2 - x1, z2 - z1), s = straight ? 1 : Math.max(4, Math.min(18, Math.ceil(L / 5))), dx = (x2 - x1) / s, dz = (z2 - z1) / s
    for (let i = 0; i <= s; i++) { const t = i / s, y = y1 + (y2 - y1) * t - 4 * sag * t * (1 - t), dy = (y2 - y1) / s - 4 * sag * (1 - 2 * t) / s, l = Math.hypot(dx, dy, dz) || 1; for (const e of [-r, r]) { this.p.push(x1 + dx * i, y, z1 + dz * i); this.d.push(dx / l, dy / l, dz / l, e) } if (i) { const k = this.n; this.i.push(k - 2, k - 1, k, k, k - 1, k + 1) } this.n += 2 }
  }
  done(T3) { const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('aD', new T3.BufferAttribute(new Float32Array(this.d), 4)); g.setIndex(this.n < 65536 ? new T3.BufferAttribute(new Uint16Array(this.i), 1) : new T3.BufferAttribute(new Uint32Array(this.i), 1)); return g }
}
function wireMaterial(ctx) {
  const { THREE, u: U } = ctx, z = { value: 0 }
  const m = new THREE.ShaderMaterial({ fog: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uRes: { value: new THREE.Vector2(900, 900) } }]),
    vertexShader: `attribute vec4 aD; uniform vec2 uRes; varying float vA; 
      #include <common>
      #include <fog_pars_vertex>
      void main(){ vec3 transformed=position; vec4 mvPosition=modelViewMatrix*vec4(position,1.); vec3 d=normalize((modelViewMatrix*vec4(aD.xyz,0.)).xyz);
        vec3 s=cross(d,normalize(mvPosition.xyz)); float l=length(s); s=l>1e-4?s/l:vec3(0.);
        float px=max(-mvPosition.z,.1)*2./(projectionMatrix[1][1]*uRes.y), w=abs(aD.w), wd=max(w,px*.62); vA=min(1.,w/wd*1.15); mvPosition.xyz+=s*sign(aD.w)*wd; gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform vec3 uSkyC; uniform float uSnow; varying float vA;
      #include <common>
      #include <fog_pars_fragment>
      void main(){ gl_FragColor=vec4(uSkyC*mix(.012,.05,uSnow),vA);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }` })
  m.uniforms.uSkyC = U.uSkyCol || { value: new THREE.Color(.6, .7, .8) }; m.uniforms.uSnow = U.uSnow || z
  const v = new THREE.Vector2(); m.onBeforeRender = (r) => { r.getCurrentViewport ? 0 : 0; r.getDrawingBufferSize(v); m.uniforms.uRes.value.copy(v) }
  return m
}
function glowGeo(T3, l, hgt) { const p = [], u = [], ix = []; for (let i = 0; i < l.length; i += 4) { const [x, y, z, r] = [l[i], l[i + 1], l[i + 2], l[i + 3]], N = 6, k = p.length / 3; for (let a = 0; a <= N; a++) for (let b = 0; b <= N; b++) { const X = x + (a / N * 2 - 1) * r, Z = z + (b / N * 2 - 1) * r; p.push(X, (hgt(X, Z, y) ?? y) + .1, Z); u.push(a / N * 2 - 1, b / N * 2 - 1); if (a < N && b < N) { const q = k + a * (N + 1) + b; ix.push(q, q + 1, q + N + 1, q + 1, q + N + 2, q + N + 1) } } } const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('uv', new T3.BufferAttribute(new Float32Array(u), 2)); g.setIndex(ix); return g }
function glowMaterial(ctx) {
  const { THREE, u: U } = ctx; return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -12, blending: THREE.AdditiveBlending, uniforms: { uNight: U.uNight || { value: 0 } },
    vertexShader: `varying vec2 vU; varying float vD; void main(){ vU=uv; vec4 p=modelViewMatrix*vec4(position,1.); vD=-p.z; gl_Position=projectionMatrix*p; }`,
    fragmentShader: `varying vec2 vU; varying float vD; uniform float uNight; void main(){ float r=length(vU); float a=pow(max(0.,1.-r),1.7); gl_FragColor=vec4(vec3(1.,.83,.60)*a*.115*uNight*exp(-vD*.004),1.); }` })
}

// ------------------------------------------------------------------ materials
function signMaterial(ctx, tex) {
  const { THREE, u: U } = ctx, m = new THREE.MeshStandardMaterial({ roughness: .78, metalness: 0 }), z = { value: 0 }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tS: { value: tex.s }, tD: { value: tex.d }, uNight: U.uNight || z, uSnow: U.uSnow || z })
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aF; attribute vec3 aG; varying vec4 vF; varying vec3 vG; varying vec2 vS;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvF=vec4(aF.rgb*aF.rgb,aF.a); vG=aG*aG; vS=uv;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vF; varying vec3 vG; varying vec2 vS; uniform sampler2D tS,tD; uniform float uNight,uSnow;')
      .replace('#include <map_fragment>', `
      vec2 sd=texture2D(tS,vS,-.6).rg; vec2 px=max(fwidth(vS)*vec2(textureSize(tS,0)),vec2(1e-4)); float w=clamp(max(px.x,px.y)*.075,.02,.42);  // field: 8 px over 0..1
      float lg=smoothstep(.5-w,.5+w,sd.r), shp=smoothstep(.5-w,.5+w,sd.g); if(vF.a<.5) shp=lg; if(shp<.4) discard;
      float gr=texture2D(tD,vS*7.).g; diffuseColor.rgb=mix(vG,vF.rgb,lg)*(.80+.4*gr);`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*uNight*.35*step(.9,vF.a)*smoothstep(75.,8.,length(vViewPosition));')
  }
  return m
}
function propMaterial(ctx, tex) {
  const { THREE, u: U } = ctx, m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7, metalness: 0 }), z = { value: 0 }; m.defines = { ...m.defines, COV_BREAK: 1, COV_CEL: '1.15', COV_CELK: '.8', COV_INK: '.34' }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tD: { value: tex.d }, uNight: U.uNight || z, uSnow: U.uSnow || z, uEnv: { get value() { return ctx.scene?.environment ? 0 : .32 } }, uSkyC: U.uSkyCol || { value: new THREE.Color(.6, .7, .8) }, uGndC: U.uGroundCol || { value: new THREE.Color(.2, .2, .15) } })
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aT; varying float vT; varying vec2 vP; varying vec3 vI; varying float vH;')
      .replace('#include <color_vertex>', `
      vColor=vec4(color.rgb*color.rgb,1.);
      vT=aT; vP=uv; vI=vec3(1.); vH=position.y;
      #ifdef USE_BATCHING_COLOR
        vI=getBatchingColor(getIndirectIndex(gl_DrawID)).rgb;
      #endif`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vT; varying vec2 vP; varying vec3 vI; varying float vH; uniform sampler2D tD; uniform float uNight,uSnow; uniform vec3 uSkyC,uGndC; uniform float uEnv; float pR=.7,pF=0.,pS=1.; vec3 pE=vec3(0.);')
      .replace('#include <color_fragment>', `
      { float t=floor(vT+.5); vec3 c=vColor.rgb; bool hl=t>20.; if(hl) t-=20.;
        if(t<.5){ float g=texture2D(tD,vP*.9).g; c*=.78+.44*g; pR=.55; }
        else if(t<1.5){ vec3 d=texture2D(tD,vP*vec2(2.2,.42)).rgb; c*=.35+1.18*d.r; c*=.8+.4*texture2D(tD,vP*vec2(.7,.09)).g; pR=.95; }
        else if(t<2.5){ float g=texture2D(tD,vP*1.6).g; c*=.6+.8*g; pR=.42; pF=.25; }
        else if(t<3.5){ pR=.08; pF=1.; if(hl){ pE=vec3(.0); pF=.7; } }
        else if(t<4.5){ pR=.88; }
        else if(t<5.5){ c=vI; float g=texture2D(tD,vP*.8).g; float dirt=smoothstep(.75,.1,vH)*.35*g; c=mix(c,vec3(.20,.17,.13),dirt); pR=mix(.32,.7,dirt); pF=.65*(1.-dirt); }
        else if(t<6.5){ pE=vec3(1.,.86,.64)*uNight*1.7; pR=.3; }
        else if(t<7.5){ pE=c*1.15; c*=.3; }
        else if(t<8.5){ c*=.7+.6*texture2D(tD,vP*2.).b; pR=.9; }
        else if(t<9.5){ pR=.15; pF=.5; pE=c*.12; }
        else if(t<10.5){ pR=.35; pF=.5; }
        else if(t<11.5){ c*=.4; pR=.95; }
        else { vec2 q=vec2(vP.x+vP.y,vP.x-vP.y)*14.; vec2 e=abs(fract(q)-.5); float w=max(fwidth(q.x),fwidth(q.y)); float k=max(smoothstep(.44-w,.47,e.x),smoothstep(.44-w,.47,e.y)); if(w<.45){ if(k<.5) discard; } else if(fract(dot(floor(gl_FragCoord.xy),vec2(.5,.25)))>.22) discard; pR=.5; }
        if(vI.r>1.5){ pS=.12; float n1=texture2D(tD,vP*.55).g, n2=texture2D(tD,vP*2.3+.3).g; pF=0.; pE=vec3(0.); pR=.96;
          if(t>2.5&&t<3.5) c=vec3(.007); else c=mix(vec3(.020,.018,.017),vec3(.17,.072,.031),.8*smoothstep(.42,.74,n1+.3*(n2-.5)))*(.5+1.*n2)*(t>3.5&&t<4.5?.5:1.); }
        diffuseColor.rgb=c; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=pR;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 upV=(viewMatrix*vec4(0.,1.,0.,0.)).xyz; float up=dot(normal,upV); float sn=uSnow*smoothstep(.45,.75,up+.25*(texture2D(tD,vP*2.).g-.5)); if(vT<5.5||vT>7.5) { diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.83,.88),sn); pF*=1.-sn; roughnessFactor=mix(roughnessFactor,.8,sn); } }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance+=pE;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      reflectedLight.directSpecular*=pS; reflectedLight.indirectSpecular*=pS;
      if(pF*uEnv>.001){ vec3 V=normalize(vViewPosition); float f=pow(1.-saturate(dot(normal,V)),5.); vec3 R=reflect(-V,normal); float ry=dot(R,(viewMatrix*vec4(0.,1.,0.,0.)).xyz); vec3 env=mix(uGndC*.25,uSkyC,smoothstep(-.12,.10,ry))*mix(1.,.62,smoothstep(.1,.9,ry)); reflectedLight.indirectSpecular+=env*(.045+.75*f)*pF*uEnv; }`)
  }
  return m
}



