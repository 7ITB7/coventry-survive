// Landmark models for Coventry CT: churches, historic houses, monument, cemeteries, dams, farms, signs...
// All geometry is built procedurally; measured positions/sizes come from world/landmarks.json (models[]).
// One merged mesh per tile (texture array + vertex colours) + one sign mesh per tile + one water-foam mesh.
const LAY = { plain: 0, clap: 1, brick: 2, asph: 3, wood: 4, field: 5, gran: 6, board: 7, metal: 8, conc: 9, flute: 10, louv: 11, w66: 12, w1212: 13, w22: 14, w11: 15, arch: 16, door: 17, gdoor: 18, store: 19, sand: 20, pbrick: 21, foam: 22, shake: 23 };
const L = LAY, WHITE = '#ece9e0', GRAN = '#a9a8a4', ROOF = '#55565a';
const hyp = Math.hypot, PI = Math.PI, sin = Math.sin, cos = Math.cos;
let THREE_, colCache = new Map();
function lin(h) { let c = colCache.get(h); if (!c) { const k = new THREE_.Color(h); c = [k.r, k.g, k.b]; colCache.set(h, c); } return c; }
function rnd(s) { let a = (s * 2654435761) >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

class Kit {
  constructor() { this.p = []; this.n = []; this.t = []; this.c = []; this.l = []; this.i = []; this.m = [1, 0, 0, 0, 0]; this.st = []; }   // m: cos, sin, x, y, z
  push(x, y, z, ry = 0) { const m = this.m; this.st.push(m); const c = cos(ry), s = sin(ry); this.m = [m[0] * c - m[1] * s, m[1] * c + m[0] * s, m[2] + x * m[0] + z * m[1], m[3] + y, m[4] - x * m[1] + z * m[0]]; return this; }
  pop() { this.m = this.st.pop(); return this; }
  v(x, y, z, nx, ny, nz, u, w, c, l) { const m = this.m; this.p.push(m[2] + x * m[0] + z * m[1], m[3] + y, m[4] - x * m[1] + z * m[0]); this.n.push(nx * m[0] + nz * m[1], ny, -nx * m[1] + nz * m[0]); this.t.push(u, w); this.c.push(c[0], c[1], c[2]); this.l.push(l); return this.p.length / 3 - 1; }
  // polygon (convex), counter-clockwise from outside; planar uv in metres/2 unless uv given
  poly(P, col, lay = 0, uv = null, sc = .5, nn = null) {
    let c = lin(col); let [a, b, d] = P; let nx, ny, nz;
    if (nn) [nx, ny, nz] = nn; else { const ax = b[0] - a[0], ay = b[1] - a[1], az = b[2] - a[2], q = P[P.length - 1], bx = q[0] - a[0], by = q[1] - a[1], bz = q[2] - a[2]; nx = ay * bz - az * by; ny = az * bx - ax * bz; nz = ax * by - ay * bx; const k = hyp(nx, ny, nz) || 1; nx /= k; ny /= k; nz /= k; }
    if (ny < -.6) c = [c[0] * .8, c[1] * .86, c[2] * 1.06]; // ground bounce is very warm: keep porch ceilings and soffits neutral
    const h = hyp(nx, nz), tx = h > .01 ? nz / h : 1, tz = h > .01 ? -nx / h : 0; // horizontal tangent
    const o = P.map((q, i) => { let u, w; if (uv) { u = uv[i][0]; w = uv[i][1]; } else { u = (q[0] * tx + q[2] * tz) * sc; w = h > .3 ? (q[1] / Math.max(.3, h)) * sc : (-q[0] * tz + q[2] * tx) * sc; } return this.v(q[0], q[1], q[2], nx, ny, nz, u, w, c, lay); });
    for (let i = 1; i < o.length - 1; i++) this.i.push(o[0], o[i], o[i + 1]);
  }
  box(x0, x1, y0, y1, z0, z1, col, lay = 0, skip = '') {
    if (!skip.includes('f')) this.poly([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], col, lay);
    if (!skip.includes('b')) this.poly([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], col, lay);
    if (!skip.includes('r')) this.poly([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], col, lay);
    if (!skip.includes('l')) this.poly([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], col, lay);
    if (!skip.includes('t')) this.poly([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], col, lay);
    if (!skip.includes('d')) this.poly([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], col, lay);
  }
  cbox(x, y0, z, w, h, d, col, lay = 0, skip = 'd') { this.box(x - w / 2, x + w / 2, y0, y0 + h, z - d / 2, z + d / 2, col, lay, skip); }
  // cylinder/cone; flat=true gives faceted sides (octagon belfries)
  cyl(x, y0, y1, z, r0, r1, n, col, lay = 0, o = {}) {
    const c = lin(col), rot = o.rot || 0, rep = o.rep || Math.max(1, Math.round(PI * 2 * r0 / 2)), f = o.flat, sl = (r0 - r1) / (y1 - y0 || 1), vs = o.vs || (y1 - y0) / 2, tk = o.uv1;
    for (let i = 0; i < n; i++) {
      const a = rot + i / n * 2 * PI, b = rot + (i + 1) / n * 2 * PI, sa = sin(a), ca = cos(a), sb = sin(b), cb = cos(b), sm = sin((a + b) / 2), cm = cos((a + b) / 2);
      const k = 1 / hyp(1, sl), na = f ? [sm * k, sl * k, cm * k] : [sa * k, sl * k, ca * k], nb = f ? na : [sb * k, sl * k, cb * k], u0 = tk ? 0 : i / n * rep, u1 = tk ? 1 : (i + 1) / n * rep, v1 = tk ? 1 : vs;
      const A = this.v(x + r0 * sa, y0, z + r0 * ca, ...na, u0, 0, c, lay), B = this.v(x + r0 * sb, y0, z + r0 * cb, ...nb, u1, 0, c, lay), C = this.v(x + r1 * sb, y1, z + r1 * cb, ...nb, u1, v1, c, lay), D = this.v(x + r1 * sa, y1, z + r1 * ca, ...na, u0, v1, c, lay);
      this.i.push(A, B, C); if (r1 > 1e-3) this.i.push(A, C, D);
    }
    if (o.cap !== false && r1 > .01) { const P = []; for (let i = 0; i < n; i++) { const a = rot + i / n * 2 * PI; P.push([x + r1 * sin(a), y1, z + r1 * cos(a)]); } this.poly(P, col, o.capLay ?? 0); }
  }
  lathe(x, y, z, prof, n, col, lay = 0, o = {}) { for (let i = 0; i < prof.length - 1; i++) if (Math.abs(prof[i][1] - prof[i + 1][1]) > 1e-4) this.cyl(x, y + prof[i][1], y + prof[i + 1][1], z, prof[i][0], prof[i + 1][0], n, col, lay, { ...o, cap: i == prof.length - 2 }); else this.ring(x, y + prof[i][1], z, prof[i][0], prof[i + 1][0], n, col, o.rot || 0); }
  ring(x, y, z, r0, r1, n, col, rot = 0) { const up = r0 > r1; for (let i = 0; i < n; i++) { const a = rot + i / n * 2 * PI, b = rot + (i + 1) / n * 2 * PI, q = [[x + r0 * sin(a), y, z + r0 * cos(a)], [x + r0 * sin(b), y, z + r0 * cos(b)], [x + r1 * sin(b), y, z + r1 * cos(b)], [x + r1 * sin(a), y, z + r1 * cos(a)]]; this.poly(q, col, 0, null, .5, [0, up ? 1 : -1, 0]); } }
  // square frustum
  frus(x, y0, y1, z, w0, w1, col, lay = 0, cap = true) { const a = w0 / 2, b = w1 / 2, q = [[-1, 1], [1, 1], [1, -1], [-1, -1]]; for (let i = 0; i < 4; i++) { const s = q[i], t = q[(i + 1) % 4]; const P = [[x + s[0] * a, y0, z + s[1] * a], [x + t[0] * a, y0, z + t[1] * a], [x + t[0] * b, y1, z + t[1] * b]]; if (b > .001) P.push([x + s[0] * b, y1, z + s[1] * b]); this.poly(P, col, lay); } if (cap && b > .001) this.poly(q.map(s => [x + s[0] * b, y1, z + s[1] * b]), col, lay); }
  beam(a, b, t, col, lay = 0) { // square bar between two points
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = hyp(dx, dy, dz) || 1, h = hyp(dx, dz); let ux, uz; if (h > .01) { ux = -dz / h; uz = dx / h; } else { ux = 1; uz = 0; } const d = [dx / l, dy / l, dz / l], s = [ux * t / 2, 0, uz * t / 2], v = [(d[1] * s[2]), (d[2] * s[0] - d[0] * s[2]), (-d[1] * s[0])];
    const c = (p, i, j) => [p[0] + s[0] * i + v[0] * j, p[1] + s[1] * i + v[1] * j, p[2] + s[2] * i + v[2] * j], q = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let i = 0; i < 4; i++) { const m = q[i], n = q[(i + 1) % 4]; this.poly([c(a, ...m), c(b, ...m), c(b, ...n), c(a, ...n)], col, lay); }
  }
  slab(P, th, col, lay, edge) { // roof plane quad P (ccw from above), thickness th down
    this.poly(P, col, lay); const Q = P.map(p => [p[0], p[1] - th, p[2]]); this.poly([...Q].reverse(), edge, 0);
    for (let i = 0; i < P.length; i++) { const j = (i + 1) % P.length; this.poly([Q[i], Q[j], P[j], P[i]], edge, 0); }
  }
  // ---- roofs: centred at x=0,z=0, extents w (x) x d (z). ax='x' ridge along x
  gable(w, d, e, r, ax, o) {
    const ov = o.ov ?? .3, og = o.og ?? .2, th = o.th ?? .16, col = o.col || ROOF, lay = o.lay ?? L.asph, ed = o.edge || WHITE, X = ax == 'x', hw = (X ? w : d) / 2 + og, hd = (X ? d : w) / 2, sl = (r - e) / hd, ye = e - sl * ov + th, yr = r + th, hd2 = hd + ov, ro = o.ro || 0;
    const f = X ? (a, y, b) => [a, y, b] : (a, y, b) => [b, y, -a];
    this.slab([f(-hw, ye, hd2), f(hw, ye, hd2), f(hw, yr, ro), f(-hw, yr, ro)], th, col, lay, ed); this.slab([f(hw, ye, -hd2), f(-hw, ye, -hd2), f(-hw, yr, ro), f(hw, yr, ro)], th, col, lay, ed);
  }
  hip(w, d, e, r, o) { const ov = o.ov ?? .4, th = .16, col = o.col || ROOF, lay = o.lay ?? L.asph, ed = o.edge || WHITE, hw = w / 2 + ov, hd = d / 2 + ov, X = w >= d, rl = o.top ?? Math.max(0, X ? hw - hd : hd - hw), y0 = e + th, y1 = r + th, tw = o.tw ? o.tw / 2 : (X ? rl : 0), td = o.td ? o.td / 2 : (X ? 0 : rl), A = [[-hw, y0, hd], [hw, y0, hd], [hw, y0, -hd], [-hw, y0, -hd]], B = [[-tw, y1, td], [tw, y1, td], [tw, y1, -td], [-tw, y1, -td]];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, P = [A[i], A[j], B[j]]; if (hyp(B[i][0] - B[j][0], B[i][2] - B[j][2]) > .01) P.push(B[i]); this.poly(P, col, lay); }
    this.box(-hw, hw, e - .02, y0, -hd, hd, ed, 0, 't'); if (o.td) this.poly(B, col, lay); }
  // ---- house body; walls w x d, eave e, ridge r (heights above local 0). returns nothing
  body(w, d, e, r, ax, o) {
    const W = o.wall || [L.clap, WHITE], tr = o.trim || WHITE, x = w / 2, z = d / 2, f = o.found ?? .4, fc = o.fcol || GRAN, fl = o.flay ?? L.gran, dn = o.down ?? 1.2;
    if (f > -.5) this.box(-x + .04, x - .04, -dn, f, -z + .04, z - .04, fc, fl, 'td');
    this.box(-x, x, f, e, -z, z, W[1], W[0], 'td' + (o.skip || ''));
    if (ax && r > e) { const G = o.gwall || W; const ro = o.ro || 0; if (ax == 'x') { this.poly([[x, e, z], [x, e, -z], [x, r, ro]], G[1], G[0]); this.poly([[-x, e, -z], [-x, e, z], [-x, r, ro]], G[1], G[0]); } else { this.poly([[-x, e, z], [x, e, z], [0, r, z]], G[1], G[0]); this.poly([[x, e, -z], [-x, e, -z], [0, r, -z]], G[1], G[0]); } }
    if (o.corners !== false) { const cw = o.cw || .16; for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) this.box(Math.min(sx * (x + .03), sx * (x - cw)), Math.max(sx * (x + .03), sx * (x - cw)), f, e, Math.min(sz * (z + .03), sz * (z - cw)), Math.max(sz * (z + .03), sz * (z - cw)), tr, 0, 'td'); }
    if (o.frieze) { const h = o.frieze; this.box(-x - .05, x + .05, e - h, e, -z - .05, z + .05, tr, 0, 'd'); }
    if (o.sill !== false && W[0] == L.clap) this.box(-x - .03, x + .03, f - .02, f + .16, -z - .03, z + .03, tr, 0, 'd');
  }
  /** graffiti (js/graf.js): piece i with its middle at u, y of this wall, wd metres wide */
  spray(i, u, y, wd, a, b = a, off = .02) { const m = this.m; (this.gr ||= []).push([i, m[2] + u * m[0] + off * m[1], m[3] + y, m[4] - u * m[1] + off * m[0], Math.atan2(m[1], -m[0]), wd, i < 12 ? wd / 2 : wd, a, b, ((i * 7 + 3) % 5 - 2) * .02]); }
  face(s, w, d, fn) { const q = { f: [0, 0, d / 2, 0], b: [0, 0, -d / 2, PI], r: [w / 2, 0, 0, PI / 2], l: [-w / 2, 0, 0, -PI / 2] }[s]; this.push(...q); fn(this); this.pop(); return this; }
  // ---- a year without neighbors: boards, painted words, and where things can stand
  /** a plank nailed on: centre, length, width, turned by a, from z0 out by th */
  plank(u, v, len, wd, a, z0, th, col, lay = L.board) { const ca = cos(a), sa = sin(a), P = (x, y, z) => [u + x * ca - y * sa, v + x * sa + y * ca, z], h = len / 2, w = wd / 2, z1 = z0 + th, o = this.z() * 3, A = P(-h, -w, z1), B = P(h, -w, z1), C = P(h, w, z1), D = P(-h, w, z1), a0 = P(-h, -w, z0), b0 = P(h, -w, z0), c0 = P(h, w, z0), d0 = P(-h, w, z0), uv = [[o, 0], [o, len / 2], [o + wd / 2, len / 2], [o + wd / 2, 0]]; for (const q of [[A, B, C, D], [D, C, c0, d0], [a0, b0, B, A], [B, b0, c0, C], [a0, A, D, d0]]) this.poly(q, col, lay, uv); }
  /** letters painted on the wall, the boards or bricks show through. lines from the top, middle of the block at u, v */
  words(lines, u, v, size, col, lay, z = .03, th = .19) { const k = size / 6, W = c => S5[c]?.w ? S5[c].w * k : /[I!'.,1]/.test(c) ? 3 * k : c === ' ' ? 3.2 * k : 5.4 * k; lines.forEach((txt, j) => { let x = u - [...txt].reduce((a, c) => a + W(c), 0) / 2; const y = v + ((lines.length - 1) / 2 - j) * size / .72; for (const c of txt) { const t = size * th / 2; for (const s of S5[c] || []) for (let i = 0; i + 3 < s.length; i += 2) { const A = [x + s[i] * k, y + (s[i + 1] - 3) * k], B = [x + s[i + 2] * k, y + (s[i + 3] - 3) * k], dx = B[0] - A[0], dy = B[1] - A[1], m = hyp(dx, dy) || 1, p = [dx / m * t * .8, dy / m * t * .8], q = [-dy / m * t, dx / m * t]; this.poly([[A[0] - p[0] - q[0], A[1] - p[1] - q[1], z], [B[0] + p[0] - q[0], B[1] + p[1] - q[1], z], [B[0] + p[0] + q[0], B[1] + p[1] + q[1], z], [A[0] - p[0] + q[0], A[1] - p[1] + q[1], z]], col, lay); } x += W(c); } }); }
  /** an old painted advertisement on a bare wall */
  mural(lines, u, v, size, col, ink, lay) { const m = Math.max(...lines.map(t => t.length)), w = (m * size * .92 + .6) / 2, h = (lines.length * size / .72 + .35) / 2; this.poly([[u - w, v - h, .02], [u + w, v - h, .02], [u + w, v + h, .02], [u - w, v + h, .02]], col, lay); for (const [a, b, c, d] of [[-w + .1, -h + .1, w - .1, -h + .16], [-w + .1, h - .16, w - .1, h - .1], [-w + .1, -h + .16, -w + .16, h - .16], [w - .16, -h + .16, w - .1, h - .16]]) this.poly([[u + a, v + b, .028], [u + c, v + b, .028], [u + c, v + d, .028], [u + a, v + d, .028]], ink, lay); this.words(lines, u, v, size, ink, lay, .036); }
  /** room for something against this wall, u metres along, floor at y */
  spot(k, u, y, off, turn = 0) { const m = this.m; (this.spots ||= []).push([k, ...this.w(u, y, off), Math.atan2(m[1], -m[0]) + turn]); }
  // ---- openings on the current z=0 plane (outward +z); u centre, y sill
  win(u, y, w = .85, h = 1.4, lay = L.w66, o = {}) {
    const t = o.trim || WHITE, k = o.k ?? .11, pr = .045; if (k) this.box(u - w / 2 - k, u + w / 2 + k, y - k * .8, y + h + k, 0, pr, t, 0, 'bd');
    const ab = this.ab, zz = this.z, low = y < 2.3, sd = zz ? (zz() * 128 | 0) + (ab && zz() < (low ? .2 : .1) * ab ? 128 : 0) : 0; if (zz && lay !== L.louv) { if (ab && h > .8 && w < 2.4 && zz() < (low ? [0, .16, .52] : [0, .03, .12])[ab]) { const c = ['#8a7658', '#776a55', '#9a8a6c'][zz() * 3 | 0]; if (zz() < .25) { this.plank(u, y + h / 2, h + .3, w + .3, 1.571 + (zz() - .5) * .05, pr + .02, .02, '#a48a5e', 0); if (zz() < .6) { const T = [['NO'], ['HELP'], ['OUT'], ['GONE'], ['X']][zz() * 5 | 0]; this.words(T, u, y + h / 2, Math.min(.34, w / T[0].length * .9), ['#8f1f18', '#1b1c1e'][zz() * 2 | 0], 0, pr + .055, .15); } } else { const n = Math.max(2, Math.round(h / .32)); for (let i = 0; i < n; i++) if (n < 4 || zz() > .14) this.plank(u + (zz() - .5) * .1, y + h * (i + .5) / n, w + .26 + zz() * .2, .14 + zz() * .04, (zz() - .5) * .16, pr + .015 + (i & 1) * .006, .025, c); } } if (low && y > .45 && y < 1.7) this.spot('w', u, 0, .5); }
    if (k) this.box(u - w / 2 - k - .03, u + w / 2 + k + .03, y - k * .8 - .05, y - k * .3, 0, pr + .05, t, 0, 'bd'); if (o.cap) this.box(u - w / 2 - k - .06, u + w / 2 + k + .06, y + h + k, y + h + k + o.cap, 0, .12, t, 0, 'b');
    const z = pr + .006; this.poly([[u - w / 2, y, z], [u + w / 2, y, z], [u + w / 2, y + h, z], [u - w / 2, y + h, z]], o.sash || '#ffffff', lay === L.louv ? lay : lay + 32 * sd, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    if (o.shut) for (const s of [-1, 1]) { const c = u + s * (w / 2 + k + w * .26), hw = w * .25; this.box(c - hw, c + hw, y, y + h, 0, .05, o.shut, 0, 'bd'); this.poly([[c - hw + .04, y + .06, .056], [c + hw - .04, y + .06, .056], [c + hw - .04, y + h - .06, .056], [c - hw + .04, y + h - .06, .056]], o.shut, L.louv, [[0, 0], [1, 0], [1, h / 1.2], [0, h / 1.2]]); }
  }
  wins(us, y, w, h, lay, o) { for (const u of us) this.win(u, y, w, h, lay, o); }
  door(u, y, w, h, col, o = {}) { if (this.z && y < 1.6) for (const s of [-1, 1]) this.spot('d', u + s * (w / 2 + 1.25), 0, .5); const t = o.trim || WHITE, k = o.k ?? .16, T = o.tr || 0; this.box(u - w / 2 - k, u + w / 2 + k, y, y + h + T + k, 0, .06, t, 0, 'bd'); this.poly([[u - w / 2, y, .065], [u + w / 2, y, .065], [u + w / 2, y + h, .065], [u - w / 2, y + h, .065]], col, o.lay ?? L.door, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    if (T) this.poly([[u - w / 2, y + h + .05, .066], [u + w / 2, y + h + .05, .066], [u + w / 2, y + h + T, .066], [u - w / 2, y + h + T, .066]], '#ffffff', L.w1212, [[.02, .02], [.98, .02], [.98, .2], [.02, .2]]);
    if (o.cap) this.box(u - w / 2 - k - .1, u + w / 2 + k + .1, y + h + T + k, y + h + T + k + o.cap, 0, .2, t, 0, 'b'); if (o.step !== false) this.box(u - w / 2 - .35, u + w / 2 + .35, y - .9, y - .03, 0, .75, '#9d9b95', L.gran, 'bd'); }
  arch(u, y, w, h, o = {}) { // round-headed opening filled with lay
    const n = 10, r = w / 2, P = [[u - r, y, .05], [u + r, y, .05]], U = [[0, 0], [1, 0]], Q = [[u - r - .12, y, .035], [u + r + .12, y, .035]]; for (let i = 0; i <= n; i++) { const a = i / n * PI, c = cos(a), s = sin(a); P.push([u + r * c, y + h - r + r * s, .05]); U.push([.5 + .5 * c, (h - r + r * s) / h]); Q.push([u + (r + .12) * c, y + h - r + (r + .12) * s, .035]); }
    this.poly(Q, o.trim || WHITE, 0); this.poly(P, o.col || '#ffffff', (o.lay ?? L.arch) + (this.z && (o.lay ?? L.arch) === L.arch ? 32 * (this.z() * 128 | 0) : 0), U); if (o.key) this.box(u - .12, u + .12, y + h - .02, y + h + .32, 0, .09, o.trim || WHITE, 0, 'b'); if (o.sill !== false) this.box(u - r - .18, u + r + .18, y - .14, y, 0, .12, o.trim || WHITE, 0, 'b'); }
  tri(P, col, lay) { this.poly(P, col, lay); }
  ped(u, y, w, h, z0, z1, col, tymp, tl = 0) { // pediment (triangular prism) on the front
    const x = w / 2; this.poly([[u - x, y, z1 - .12], [u + x, y, z1 - .12], [u, y + h, z1 - .12]], tymp || col, tl); }
  chim(x, z, y0, y1, w, d, col = '#ffffff', lay = L.brick, o = {}) { this.box(x - w / 2, x + w / 2, y0, y1 - .22, z - d / 2, z + d / 2, col, lay, 'd'); this.box(x - w / 2 - .06, x + w / 2 + .06, y1 - .22, y1, z - d / 2 - .06, z + d / 2 + .06, col, lay); if (o.pot !== false) this.box(x - w * .3, x + w * .3, y1, y1 + .02, z - d * .3, z + d * .3, '#201c1a', 0, 'd'); }
  col(x, z, y0, y1, r, o = {}) { const c = o.c || WHITE, n = o.n || 14; this.cbox(x, y0, z, r * 2.7, .14, r * 2.7, c, 0); this.cyl(x, y0 + .14, y0 + .26, z, r * 1.25, r * 1.15, n, c, 0, { cap: false }); const cap = o.ionic ? .42 * r / .3 : .22; this.cyl(x, y0 + .26, y1 - cap, z, r, r * .84, n, c, o.plain ? 0 : L.flute, { rep: 2.5, cap: false }); if (o.ionic) { const h = cap, q = r * .52; for (const s of [-1, 1]) { this.st.length; this.volute(x + s * r * .98, y1 - h * .55, z, q, r * 2.0, c); } this.cbox(x, y1 - h * .5, z, r * 2.3, h * .3, r * 1.95, c, 0, ''); this.cbox(x, y1 - h * .2, z, r * 2.5, h * .2, r * 2.4, c, 0, ''); } else { this.cyl(x, y1 - .22, y1 - .1, z, r * .86, r * 1.15, n, c, 0, { cap: false }); this.cbox(x, y1 - .1, z, r * 2.5, .1, r * 2.5, c, 0, ''); } }
  volute(x, y, z, r, dep, c) { const n = 10, C = lin(c), a = z - dep / 2, b = z + dep / 2, F = [], B = []; for (let i = 0; i < n; i++) { const t = i / n * 2 * PI, u = (i + 1) / n * 2 * PI; this.poly([[x + r * cos(t), y + r * sin(t), b], [x + r * cos(t), y + r * sin(t), a], [x + r * cos(u), y + r * sin(u), a], [x + r * cos(u), y + r * sin(u), b]], c, 0); F.push([x + r * cos(t), y + r * sin(t), b]); B.unshift([x + r * cos(t), y + r * sin(t), a]); } this.poly(F, c, 0); this.poly(B, c, 0); }
  steps(x, z, w, n, y1, run = .3, rise = .17, col = '#a3a19b') { for (let i = 0; i < n; i++) this.box(x - w / 2, x + w / 2, y1 - (n) * rise - .5, y1 - i * rise, z, z + (i + 1) * run, col, L.gran, 'bd'); }
  rail(x0, z0, x1, z1, y, h, col, sp = .16, posts = 0) { const l = hyp(x1 - x0, z1 - z0), ux = (x1 - x0) / l, uz = (z1 - z0) / l; this.beam([x0, y + h, z0], [x1, y + h, z1], .08, col); this.beam([x0, y + .1, z0], [x1, y + .1, z1], .06, col); const n = Math.floor(l / sp); for (let i = 1; i < n; i++) { const t = i / n * l, a = x0 + ux * t, b = z0 + uz * t; this.poly([[a - ux * .022, y + .1, b - uz * .022], [a + ux * .022, y + .1, b + uz * .022], [a + ux * .022, y + h, b + uz * .022], [a - ux * .022, y + h, b - uz * .022]], col, 0); } if (posts) for (let i = 0; i <= posts; i++) this.cbox(x0 + ux * l * i / posts, y, z0 + uz * l * i / posts, .1, h + .06, .1, col, 0); }
  flagpole(x, z, y0, h, o = {}) { this.cyl(x, y0 - .2, y0 + h, z, .075, .04, 8, '#d9dadb', 0); this.cyl(x, y0 + h, y0 + h + .16, z, .09, .02, 8, '#c8a24a', 0); (this.flags ||= []).push([...this.w(x, y0 + h - .15, z), o.s || Math.max(1.5, h * .19), o.k || 0]); }
  w(x, y, z) { const m = this.m; return [m[2] + x * m[0] + z * m[1], m[3] + y, m[4] - x * m[1] + z * m[0]]; }
  sign(id, x, y, z, w, h, ry = 0) { const c = cos(ry), s = sin(ry), P = [[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]].map(([a, b]) => this.w(x + a * c, y + b, z - a * s)); (this.signs ||= []).push({ id, P, n: [s * this.m[0] + c * this.m[1], 0, -s * this.m[1] + c * this.m[0]] }); }
}

// ------------------------------------------------------------------ signs atlas
class Signs {
  constructor(T, W = 2048, H = 2048) { const k = LEAN ? .5 : 1; this.T = T; this.cv = typeof OffscreenCanvas != 'undefined' ? new OffscreenCanvas(W * k, H * k) : Object.assign(document.createElement('canvas'), { width: W * k, height: H * k }); this.g = this.cv.getContext('2d'); this.g.scale(k, k); this.W = W; this.H = H; this.x = 0; this.y = 0; this.rh = 0; this.m = new Map(); }
  add(id, s, asp = 3) { // s: {text, sub, col, bg, font, round}
    if (this.m.has(id)) return; const h = s.px || (asp < 1.6 ? 160 : 96), w = Math.min(640, Math.round(h * asp)); if (this.x + w > this.W) { this.x = 0; this.y += this.rh + 4; this.rh = 0; } if (this.y + h > this.H) { this.m.set(id, [0, 0, 4, 4]); return; }
    const g = this.g, x = this.x, y = this.y; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = s.bg || '#f1eee4'; g.fillRect(x, y, w, h); if (s.edge !== 0) { g.strokeStyle = s.edge || s.col || '#222'; g.lineWidth = h * .035; g.strokeRect(x + h * .05, y + h * .05, w - h * .1, h - h * .1); }
    const lines = String(s.text).split('\n'), sub = s.sub ? String(s.sub).split('\n') : [], n = lines.length + sub.length * .55, lh = h * .8 / Math.max(1.35, n), f = s.font == 'sans' ? 'Arial,Helvetica,sans-serif' : 'Georgia,"Times New Roman",serif'; g.fillStyle = s.col || '#222'; g.textAlign = 'center'; g.textBaseline = 'middle'; let cy = y + h / 2 - lh * (n - 1) / 2 - (sub.length ? lh * .08 : 0);
    const put = (t, z, b) => { let q = z; g.font = `${b ? 'bold ' : ''}${q}px ${f}`; const mw = g.measureText(t).width; if (mw > w * .86) { q *= w * .86 / mw; g.font = `${b ? 'bold ' : ''}${q}px ${f}`; } g.fillText(t, x + w / 2, cy); };
    for (const t of lines) { put(t, lh * .82, true); cy += lh; } cy -= lh * .2; for (const t of sub) { put(t, lh * .46, false); cy += lh * .55; } g.restore(); this.m.set(id, [x + 1, y + 1, w - 2, h - 2]); this.x += w + 4; this.rh = Math.max(this.rh, h);
  }
  flag(id, k) { const w = 190, h = 100; if (this.x + w > this.W) { this.x = 0; this.y += this.rh + 4; this.rh = 0; } const g = this.g, x = this.x, y = this.y; if (k == 0) { for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? '#e9e6e0' : '#a02a34'; g.fillRect(x, y + i * h / 13, w, h / 13 + 1); } g.fillStyle = '#2c3354'; g.fillRect(x, y, w * .4, h * 7 / 13); g.fillStyle = '#e9e6e0'; for (let r = 0; r < 9; r++) for (let c = 0; c < (r % 2 ? 5 : 6); c++) g.fillRect(x + 6 + (r % 2 ? 6 : 0) + c * 12, y + 4 + r * 5.4, 3.4, 3); } else { g.fillStyle = k == 1 ? '#b5302c' : k == 2 ? '#33507f' : '#e4d9a8'; g.fillRect(x, y, w, h); } this.m.set(id, [x + 1, y + 1, w - 2, h - 2]); this.x += w + 4; this.rh = Math.max(this.rh, h); }
  tex() { const t = new this.T.CanvasTexture(this.cv); t.colorSpace = this.T.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = this.T.LinearMipmapLinearFilter; this.t = t; return slim(t); }
  uv(id) { const r = this.m.get(id); return r ? [r[0] / this.W, 1 - (r[1] + r[3]) / this.H, (r[0] + r[2]) / this.W, 1 - r[1] / this.H] : [0, 0, 0, 0]; }
}
import { MODELS, setH } from './landmarks_models.js';
import { GLK } from './look.js';
import { COURSE } from './courses.js';
import { LEAN, SLIM, slim, town } from './lean.js';
import { SKYFN, DOMFN, clouds, skyU } from './sky.js';
import { ROOMS } from './rooms.js';
import { S5 } from './letters.js';
import { SIZE } from './yard.js';

// the new look: faint rain streaks, a little splash at the foot of the walls, sun on the roofs, rooms behind the windows
const WEAR = `if(covLook.x>.5&&uSnow<.5){ vec3 wn=normalize(vLn),c=diffuseColor.rgb; bool rf=abs(wn.y)>.30; vec2 tg=normalize(vec2(-wn.z,wn.x)+1e-5),q=rf?vLw.xz:vec2(dot(vLw.xz,tg),vLw.y); float gz=step(11.5,lmL)*step(lmL,19.5),lu=dot(c,vec3(.3,.6,.1));
 float s1=texture2D(uNz,rf?q*.31:vec2(q.x*.62,q.y*.040)).r,s2=texture2D(uNz,q*.105+.3).g;
 if(rf&&wn.y>0.) c*=1.+(s2-.5)*.40+(s1-.5)*.30;
 else { float dirt=clamp((s1-.47)*2.3+(s2-.5)*1.5+.05,0.,1.),low=smoothstep(.60,.02,vLg+(s1-.5)*.8)*step(-.4,vLg); c=mix(c,c*vec3(.72,.68,.60),dirt*.26*(1.-gz*.5)); c=mix(c,c*vec3(.56,.51,.43),low*.55);
  if(lmL>1.5&&lmL<2.5) c=mix(vec3(lu),c,.80)*(1.+(s2-.5)*.7); }
 if(gz>.5) c=mix(c,vec3(.24,.21,.16),.04+.10*s2);
 lmG=gz*(1.-step(16.5,lmL)*step(lmL,18.5))*(1.-smoothstep(.05,.16,dot(lmT.rgb,vec3(.33))));
 if(lmG>.01){ vec3 V=normalize(vViewPosition),n0=normalize((viewMatrix*vec4(wn,0.)).xyz),T0=vec3(wn.z,0.,-wn.x),Tv,Uv=(viewMatrix*vec4(0.,1.,0.,0.)).xyz; T0/=max(length(T0),1e-3); if(dot(V,n0)<0.){ n0=-n0; T0=-T0; } Tv=(viewMatrix*vec4(T0,0.)).xyz; float dm=length(vViewPosition),sd=lmSd;
  float pw=-(dSv.x*dU.x+dSv.y*dU.y)/max(dot(dU,dU),1e-12); vec3 room=vec3(.012,.012,.013); if(T0.x*vTg.x+T0.z*vTg.z<0.) pw=-pw; float ph=-(dYv.x*dV.x+dYv.y*dV.y)/max(dot(dV,dV),1e-12);
  if(dm<38.){ vec3 dr=vec3(-dot(V,Tv),-dot(V,Uv),max(dot(V,n0),.02)); float hf=(lmL>18.5?.35:.75)+vLm.y*abs(ph); vec3 rr=lmL>18.5?roomShop(vec3(dot(vLw.xz,T0.xz),hf,0.),dr,mod(floor(sd/16.),4.),sd):roomHome(vec3((vLm.x-.5)*pw,hf,0.),dr,abs(pw),sd); room=mix(room,rr*mix(1.2,.36,clamp(dot(vLn,uSun)*1.6,0.,1.)),smoothstep(38.,24.,dm)); }
  float hk=hh(sd+51.),ux=abs(vLm.x-.5),br=step(127.5,sd); if(lmL<18.5&&sd>.5){ if(hk<.26) room=mix(room,mix(vec3(.42,.40,.35),vec3(.24,.28,.33),step(.5,hh(sd+52.)))*(.72+.28*sin(vLm.x*61.)),step(.27+.05*sin(vLm.y*2.6+sd),ux)); else if(hk<.42) room=mix(room,vec3(.46,.41,.30)*(.9+.1*vLm.y),step(.34+.4*hh(sd+53.),vLm.y)); else if(hk<.54) room=mix(room,vec3(.40,.37,.31)*(.55+.45*step(.25,fract(vLm.y*26.))),step(.16+.3*hh(sd+54.),vLm.y)); }
  float d1=texture2D(uNz,q*vec2(.9,.11)+sd*.13).g,d2=texture2D(uNz,q*.31+sd*.07).r; if(br<.5) room=mix(room,vec3(.30,.27,.21),(smoothstep(.46,.74,d1*.55+d2*.45)*.08+smoothstep(.22,.0,min(.5-ux,vLm.y))*.07)*smoothstep(60.,30.,dm));
  else { vec2 e=vLm.xy-.5-(vec2(hh(sd+1.),hh(sd+2.))-.5)*.2; float an=atan(e.y,e.x)/6.2832+.5,e1=abs(fract(an*7.+hh(sd))*2.-1.),e2=abs(fract(an*17.+hh(sd+4.))*2.-1.),k=.27+.17*e1+.07*e2,r=length(e),op=1.-smoothstep(k-.008,k+.008,r); room+=smoothstep(.022,.0,abs(r-k-.012))*.2*(1.-op); lmO=op; }
  c=mix(c,room,lmG); }
 diffuseColor.rgb=max(c,vec3(0.)); }
`;

/** boards on the windows by kind of building: 1 some, 2 most. Schools stay as they are */
const MOOD = { firstchurch: 1, annex: 1, library: 1, libwing: 1, methodist: 2, wellwood: 1, tavern: 1, porchhouse: 2, bidwellhotel: 2, visitorcenter: 1, boynton: 1, kenyonmill: 2, homestead: 1, strongporter: 1, grange: 1, secondchurch: 1 };

export default async function create(ctx) {
  const T = ctx.THREE; THREE_ = T; const base = ctx.base || './', u = ctx.u || {};
  const data = ctx.landmarks || await (await fetch(base + 'world/landmarks.json')).json();
  // ---- texture array from the 4 x 6 atlas
  const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = base + town('tex/lmk_atlas.jpg'); });
  const S0 = LEAN ? 256 : 512, S = (ctx.quality ?? 2) < 1 || LEAN ? 256 : 512, N = 24, cv = document.createElement('canvas'); cv.width = S; cv.height = S; const g = cv.getContext('2d', { willReadFrequently: true }), buf = new Uint8Array(S * S * 4 * N);
  for (let i = 0; i < N; i++) { g.setTransform(1, 0, 0, -1, 0, S); g.drawImage(img, (i % 4) * S0, Math.floor(i / 4) * S0, S0, S0, 0, 0, S, S); buf.set(g.getImageData(0, 0, S, S).data, i * S * S * 4); }
  const arr = new T.DataArrayTexture(buf, S, S, N); arr.format = T.RGBAFormat; arr.colorSpace = T.SRGBColorSpace; arr.wrapS = arr.wrapT = T.RepeatWrapping; arr.minFilter = T.LinearMipmapLinearFilter; arr.magFilter = T.LinearFilter; arr.generateMipmaps = true; arr.anisotropy = 8; arr.needsUpdate = true; slim(arr); if (SLIM) img.src = 'data:,';
  const U = { uLmk: { value: arr }, uSnow: u.uSnow || { value: 0 }, uNight: u.uNight || { value: 0 }, uSkyCol: u.uSkyCol || { value: new T.Color('#9fb7d0') }, uTime: u.uTime || { value: 0 }, uNz: { value: ctx.noise || null }, uSun: u.uSun || { value: new T.Vector3(0, 1, 0) }, uGroundCol: u.uGroundCol || { value: new T.Color('#6b6252') } };
  const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }); mat.defines = { COV_BREAK: 1 };
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, clouds, skyU);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aL,aG;varying vec3 vLm;varying vec3 vLn;varying vec3 vLw;varying float vLg;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLm=vec3(uv,aL);vLn=normalize(mat3(modelMatrix)*normal);vLw=(modelMatrix*vec4(position,1.)).xyz;vLg=position.y-aG;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nprecision highp sampler2DArray;uniform sampler2DArray uLmk;uniform float uSnow,uNight;uniform vec3 uSkyCol,uSun,uGroundCol;varying vec3 vLm;varying vec3 vLn;varying vec3 vLw;varying float vLg;uniform sampler2D uNz;\n' + GLK + SKYFN + '\n' + DOMFN + '\nfloat hh(float n){return fract(sin(n*12.9898)*43758.547);}\n' + COURSE + ROOMS)
      .replace('#include <map_fragment>', 'float lmZ=floor(vLm.z+.5),lmL=mod(lmZ,32.),lmSd=floor(lmZ/32.),lmG=0.,lmO=0.;vec3 vTg=vec3(vLn.z,0.,-vLn.x);vTg/=max(length(vTg),1e-3);vec2 dU=vec2(dFdx(vLm.x),dFdy(vLm.x)),dV=vec2(dFdx(vLm.y),dFdy(vLm.y));float lSv=dot(vViewPosition,(viewMatrix*vec4(vTg,0.)).xyz),lYv=dot(vViewPosition,(viewMatrix*vec4(0.,1.,0.,0.)).xyz);vec2 dSv=vec2(dFdx(lSv),dFdy(lSv)),dYv=vec2(dFdx(lYv),dFdy(lYv));vec4 lmT=texture(uLmk,vec3(vLm.xy,lmL));vec2 lmF=fwidth(vLm.xy)*2.;float lmC=lmL==1.?0.:lmL==2.?3.:lmL==3.?10.:lmL==4.||lmL==23.?2.:-1.;hBp=vec2(0.);if(lmC>=0.){vec2 sz=lmC==0.?vec2(3.2,1.6):lmC==10.?vec2(2.29):vec2(2.032);lmT.rgb=courses(lmC,vLm.xy*2./sz,lmF/sz,lmC==3.?vec3(.345,.128,.088):vec3(lmC==0.?.90:lmC==10.?.74:.62),texture2D(uNz,vLm.xy*6.6/sz).g);}diffuseColor.rgb*=lmT.rgb;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif(lmC>=0.){vec3 tv=normalize((viewMatrix*vec4(vTg,0.)).xyz+1e-5);normal=normalize(normal+tv*hBp.x+cross(normal,tv)*hBp.y);}')
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + WEAR + 'float lmS=uSnow*smoothstep(.3,.62,vLn.y)*(1.-step(21.5,lmL)*step(lmL,22.5));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.84,.90),lmS*.94);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif(covLook.x>.5&&lmG>.01){ vec3 V=normalize(cameraPosition-vLw),n0=normalize(vLn); if(dot(V,n0)<0.) n0=-n0; n0=normalize(n0+vec3(hh(lmSd+7.)-.5,(hh(lmSd+8.)-.5)*.6,hh(lmSd+9.)-.5)*.035); float F=.13+.87*pow(1.-clamp(dot(V,n0),0.,1.),5.); vec3 R=reflect(-V,n0); float az=atan(R.z,R.x),tree=.13+.06*sin(az*7.+vLw.x*.05)+.035*sin(az*19.+vLw.z*.07),k=smoothstep(tree-.05,tree+.05,R.y); vec3 q=normalize(vec3(R.x,max(R.y,.01),R.z)),sky=skyNew(skyLut(q)*1.12,q,uNight); if(uDomR.z>.5){ vec4 d=domLit(textureLod(uDome,domUv(q),2.5),q,uKeyD,uKeyE,uSkyCol,sky); sky=mix(sky,d.rgb,d.a); } totalEmissiveRadiance+=mix(mix(uGroundCol*.30,uSkyCol*vec3(.046,.052,.034),smoothstep(-.12,.05,R.y)),sky,k)*F*lmG*(1.-lmO); totalEmissiveRadiance+=lmG*uNight*step(.8,hh(lmSd+3.))*vec3(1.,.66,.30)*(.05+diffuseColor.rgb*2.2); }\n else { lmG=step(11.5,lmL)*step(lmL,19.5)*(1.-step(16.5,lmL)*step(lmL,17.5))*(1.-smoothstep(.05,.16,dot(lmT.rgb,vec3(.33))));if(lmG>0.){vec3 lv=normalize(cameraPosition-vLw);float lf=pow(1.-abs(dot(lv,normalize(vLn))),3.);totalEmissiveRadiance+=lmG*uSkyCol*(.07+.6*lf)*(1.-.8*uNight);float lh=fract(sin(dot(floor(vLw/2.6),vec3(12.9,78.2,37.7)))*43758.5);totalEmissiveRadiance+=lmG*uNight*step(.45,lh)*vec3(1.,.66,.30)*(.35+.5*lh);} }');
  };
  mat.customProgramCacheKey = () => 'lmk5';
  // ---- signs
  const signs = new Signs(T); for (let k = 0; k < 4; k++) signs.flag('flag' + k, k); { const L = [], seen = new Map(); for (const m of data.models) if (m.sign) (Array.isArray(m.sign) ? m.sign : [m.sign]).forEach((s, i) => L.push([m.id + '#' + i, s, s.asp || 3])); L.sort((a, b) => (a[2] < 1.6 ? 0 : 1) - (b[2] < 1.6 ? 0 : 1)); for (const [id, s, asp] of L) { const k = JSON.stringify([s, asp]), o = seen.get(k); if (o) signs.m.set(id, signs.m.get(o)); else { signs.add(id, s, asp); seen.set(k, id); } } } MODELS._signs?.(signs);
  const stex = signs.tex(), smat = new T.MeshLambertMaterial({ map: stex, side: T.DoubleSide }), fmat = new T.MeshLambertMaterial({ map: stex, side: T.DoubleSide });
  fmat.onBeforeCompile = s => { s.uniforms.uTime = U.uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aW;uniform float uTime;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.z+=aW*.22*sin(uTime*3.1-aW*5.+position.x);transformed.y+=aW*(-.16+.06*sin(uTime*2.3-aW*4.));'); };
  fmat.customProgramCacheKey = () => 'lmkf';
  const wmat = new T.MeshLambertMaterial({ color: '#e8f0f2', transparent: true, depthWrite: false, side: T.DoubleSide });
  wmat.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vFu;attribute float aW;varying float vFa;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFu=uv;vFa=aW;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nprecision highp sampler2DArray;uniform sampler2DArray uLmk;uniform float uTime;varying vec2 vFu;varying float vFa;').replace('#include <map_fragment>', 'float f1=texture(uLmk,vec3(vFu+vec2(0.,uTime*.55),22.)).g,f2=texture(uLmk,vec3(vFu*vec2(1.7,.8)+vec2(.3,uTime*.83),22.)).g;diffuseColor.rgb*=mix(vec3(.30,.36,.36),vec3(1.),smoothstep(.25,.95,f1*f2*1.5));diffuseColor.a=vFa*smoothstep(.05,.6,f1*f2*1.5);'); };
  wmat.customProgramCacheKey = () => 'lmkw';
  const byTile = new Map(); for (const m of data.models) { const i = Math.floor((m.x + 7680) / 512), j = Math.floor((m.z + 7168) / 512), k = i + '_' + j; (byTile.get(k) || byTile.set(k, []).get(k)).push(m); }
  let q = ctx.quality ?? 2; const idle = ctx.idle || (() => new Promise(r => setTimeout(r, 0))); const live = new Set();
  function height(x, z, y) { const h = ctx.height ? ctx.height(x, z) : null; return h == null || !isFinite(h) ? y : h; }
  async function addTile(tile) {
    const list = byTile.get(tile.i + '_' + tile.j); if (!list) return; const st = tile.user.lmk = { ms: [], dead: false }; live.add(tile); const base0 = [], K = new Kit(); K.water = []; let t0 = performance.now();
    for (const m of list) {
      const fn = MODELS[m.k]; if (!fn) continue; if (m.q > q) continue; const gy = m.fix ? m.y : height(m.x, m.z, m.y ?? 0);
      K.m = [1, 0, 0, 0, 0]; K.st.length = 0; K.push(m.x - tile.cx, gy, m.z - tile.cz, m.f != null ? PI / 2 - m.f : (m.ry || 0));
      const hl = (x, z) => height(m.x + x * K0[0] + z * K0[1], m.z - x * K0[1] + z * K0[0], gy) - gy, K0 = K.m; setH(hl);
      const mood = MOOD[m.k]; K.z = K.ab = 0; if (mood) { let s = 7; for (const c of m.id) s = Math.imul(s ^ c.charCodeAt(0), 16777619); K.z = rnd(s >>> 0); K.ab = mood; }
      const v0 = K.p.length / 3; try { fn(K, m, { L, WHITE, ROOF, GRAN, rnd, q, sid: i => m.id + '#' + (i || 0), h: hl, hw: (x, z, y) => height(x, z, y ?? gy) - gy, cx: tile.cx, cz: tile.cz }); } catch (e) { console.warn('landmark', m.id, e); }
      for (let v = K.p.length / 3 - v0; v > 0; v--) base0.push(gy);
      if (performance.now() - t0 > 6) { await idle(); if (st.dead) return; t0 = performance.now(); }
    }
    const mk = (p, n, t, idx, ex, mt, sh, order) => { const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(p, 3)); G.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); G.setAttribute('uv', new T.Float32BufferAttribute(t, 2)); for (const k in ex) G.setAttribute(k, new T.Float32BufferAttribute(ex[k][0], ex[k][1])); G.setIndex(p.length / 3 > 65535 ? new T.Uint32BufferAttribute(idx, 1) : new T.Uint16BufferAttribute(idx, 1)); G.computeBoundingSphere(); const o = new T.Mesh(G, mt); o.castShadow = sh; o.receiveShadow = true; o.matrixAutoUpdate = false; if (order) o.renderOrder = order; tile.group.add(o); st.ms.push(o); return o; };
    if (K.gr && ctx.graf) st.graf = ctx.graf.add(K.gr, tile);
    if (K.i.length) mk(K.p, K.n, K.t, K.i, { color: [K.c, 3], aL: [K.l, 1], aG: [base0, 1] }, mat, true);
    if (K.signs) { const p = [], n = [], t = [], I = []; for (const s of K.signs) { const r = signs.uv(s.id), b = p.length / 3; s.P.forEach((v, i) => { p.push(...v); n.push(...s.n); t.push(i == 0 || i == 3 ? r[0] : r[2], i < 2 ? r[1] : r[3]); }); I.push(b, b + 1, b + 2, b, b + 2, b + 3); } mk(p, n, t, I, {}, smat, false); }
    if (K.flags) { const p = [], n = [], t = [], W = [], I = []; for (const [x, y, z, s, k] of K.flags) { const r = signs.uv('flag' + k); const M = 8, b = p.length / 3; for (let i = 0; i <= M; i++) for (const e of [0, 1]) { const a = i / M; p.push(x + a * s * 1.8, y - (1 - e) * s, z); n.push(0, .2, 1); t.push(r[0] + (r[2] - r[0]) * a, e ? r[3] : r[1]); W.push(a); if (i < M && !e) I.push(b + i * 2, b + i * 2 + 2, b + i * 2 + 3, b + i * 2, b + i * 2 + 3, b + i * 2 + 1); } } const o = mk(p, n, t, I, { aW: [W, 1] }, fmat, true); }
    if (K.water.length) { const p = [], n = [], t = [], W = [], I = []; for (const w of K.water) { const b = p.length / 3; w.P.forEach((v, i) => { p.push(...v); n.push(...(w.n || [0, 1, 0])); t.push(...w.uv[i]); W.push(w.a[i]); }); for (let i = 1; i < w.P.length - 1; i++) I.push(b, b + i, b + i + 1); } mk(p, n, t, I, { aW: [W, 1] }, wmat, false, 5); }
    st.tris = K.i.length / 3;
    if (K.spots) put(K.spots, tile, st);
  }
  /** benches, bags and sandbags beside the doors and under the windows of these buildings */
  async function put(spots, tile, st) {
    for (let i = 0; i < 60 && !(ctx.yard && ctx.app?.solid); i++) { await new Promise(r => setTimeout(r, 250)); if (st.dead) return; } if (!ctx.yard || st.dead) return; const O = [], R = rnd(tile.i * 97 + tile.j);
    for (const [k0, x, , z, a] of spots) { const r = R(), r2 = R(), r3 = R(); if (r > (k0 === 'd' ? .62 : .24)) continue; const T = k0 === 'd' ? ['sandbags', 'planter', 'can', 'bench', 'bags', 'planter', 'boxes', 'aBrain', 'news'] : ['bench', 'bags', 'crates', 'planter', 'bike', 'pallets', 'cases', 'barrel'], k = T[r2 * T.length | 0], S = SIZE[k], X = x + tile.cx, Z = z + tile.cz, g = ctx.height(X, Z); if (g == null) continue; const nx = sin(a), nz = -cos(a), tx = -nz, tz = nx; let ok = 1; const o = S[1] / 2 - .38, px = X + nx * o, pz = Z + nz * o;
      for (const e of [-1, 0, 1]) for (const f of [0, 1]) { const qx = px + tx * e * S[0] * .5 + nx * f * S[1] * .4, qz = pz + tz * e * S[0] * .5 + nz * f * S[1] * .4, h = ctx.height(qx, qz); if (h == null || Math.abs(h - g) > .22) ok = 0; if (f && ctx.app.solid(qx, qz, .05)) ok = 0; } const rd = ctx.roads?.nearest?.(px, pz, 8, { drive: true }, {}); if (!ok || rd && rd.d < Math.max(rd.hwL, rd.hwR) + .5 || O.some(q => hyp(q[1] - x, q[3] - z) < 1.9)) continue;
      O.push([k, +(px - tile.cx).toFixed(2), +g.toFixed(2), +(pz - tile.cz).toFixed(2), +(a + (r3 - .5) * .2).toFixed(3), { can: 0, news: '#1f3f7a', bike: '#8f2a24', barrel: '#3d5a3a' }[k] || 0]); }
    st.yard = ctx.yard.add(O, tile);
  }
  function removeTile(tile) { const s = tile.user.lmk; if (!s) return; s.dead = true; if (s.yard) ctx.yard?.remove(s.yard); if (s.graf) ctx.graf?.remove(s.graf); for (const o of s.ms) { tile.group.remove(o); o.geometry.dispose(); } live.delete(tile); tile.user.lmk = null; }
  return {
    addTile, removeTile, update() { }, setQuality(v) { q = v; }, setSeason() { },
    dispose() { for (const t of [...live]) removeTile(t); arr.dispose(); stex.dispose(); mat.dispose(); smat.dispose(); fmat.dispose(); wmat.dispose(); }, _live: live, data
  };
}
