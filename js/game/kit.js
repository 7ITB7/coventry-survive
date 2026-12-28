// Small models built from simple parts with colors in the points, glued into one drawing each. Used for boats, fish and fishing gear.
import { grain, stuff } from '../grain.js';
// kit(THREE) -> { merge, M4, box, cyl, lathe, ball, tube, loft, cap, paint, cloth, real }. merge takes [[geometry, color, matrix?], ...]
export default function kit(THREE) {
  const col = c => new THREE.Color(c), V = (a, b, c) => new THREE.Vector3(a, b, c), cel = { STANDARD: '', COV_CEL: '1.15', COV_CELK: '.85', COV_INK: '.30' };
  function merge(parts) {
    let nv = 0, ni = 0; for (const [g, , m] of parts) { if (m) g.applyMatrix4(m); nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
    const p = new Float32Array(nv * 3), n = new Float32Array(nv * 3), k = new Float32Array(nv * 3), gd = new Int8Array(nv * 4), go = new Float32Array(nv * 3), ix = new Uint32Array(ni), D = V(); let v = 0, i = 0, part = 0;
    for (const [g, c, m] of parts) {
      const q = g.attributes.position.count, vc = g.attributes.color, C = vc ? null : col(c), flip = m && m.determinant() < 0; p.set(g.attributes.position.array, v * 3); n.set(g.attributes.normal.array, v * 3);
      if (vc) k.set(vc.array, v * 3); else for (let j = 0; j < q; j++) { k[(v + j) * 3] = C.r; k[(v + j) * 3 + 1] = C.g; k[(v + j) * 3 + 2] = C.b; }
      // which way the board runs: along its longest side. What it is made of: see stuff() in grain.js
      { const a = g.parameters || {}, w = a.width || 0, h = a.height || 0, d = a.depth || 0; D.set(0, 0, 1); if (g.type === 'BoxGeometry') w >= h && w >= d ? D.set(1, 0, 0) : h > d && D.set(0, 1, 0); else if (g.type === 'CylinderGeometry') D.set(0, 1, 0); if (m) D.transformDirection(m); part++; let x = 0, y = 0, z = 0; for (let j = 0; j < q; j++) { x += p[(v + j) * 3]; y += p[(v + j) * 3 + 1]; z += p[(v + j) * 3 + 2]; } x /= q; y /= q; z /= q; for (let j = 0; j < q; j++) { go[(v + j) * 3] = x; go[(v + j) * 3 + 1] = y; go[(v + j) * 3 + 2] = z; } const r = 14 + Math.abs(Math.sin(part * 12.9898) * 43758.5453 % 1) * 112 | 0; for (let j = 0; j < q; j++) { const o = (v + j) * 3, t = stuff(k[o], k[o + 1], k[o + 2]); gd[(v + j) * 4] = D.x * 127; gd[(v + j) * 4 + 1] = D.y * 127; gd[(v + j) * 4 + 2] = D.z * 127; gd[(v + j) * 4 + 3] = t * r; } }
      const I = g.index?.array, N = I ? I.length : q; for (let j = 0; j < N; j += 3) { const a = I ? I[j] : j, b = I ? I[j + 1] : j + 1, d = I ? I[j + 2] : j + 2; ix[i++] = a + v; ix[i++] = (flip ? d : b) + v; ix[i++] = (flip ? b : d) + v; } v += q;
    }
    const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(p, 3)); o.setAttribute('normal', new THREE.BufferAttribute(n, 3)); o.setAttribute('color', new THREE.BufferAttribute(k, 3)); o.setAttribute('aG', new THREE.BufferAttribute(gd, 4, true)); o.setAttribute('aO', new THREE.BufferAttribute(go, 3)); o.setIndex(new THREE.BufferAttribute(ix, 1)); return o;
  }
  const M4 = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(sx, sy, sz));
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, n = 10) => new THREE.CylinderGeometry(a, b, h, n), ball = (r, a = 14, b = 10) => new THREE.SphereGeometry(r, a, b), lathe = (p, n = 18) => new THREE.LatheGeometry(p.map(q => new THREE.Vector2(q[0], q[1])), n);
  /** a round bar through these points; r = one thickness or one for every point */
  function tube(P, r, n = 6) { const pts = P.map(q => V(...q)), rows = [], up = V(0, 1, 0), t = V(), a = V(), b = V(); pts.forEach((q, i) => { t.subVectors(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize(); a.crossVectors(Math.abs(t.y) > .9 ? V(1, 0, 0) : up, t).normalize(); b.crossVectors(t, a); const w = Array.isArray(r) ? r[i] : r, row = []; for (let j = 0; j <= n; j++) { const e = j / n * 6.28319, c = Math.cos(e) * w, s = Math.sin(e) * w; row.push([q.x + a.x * c + b.x * s, q.y + a.y * c + b.y * s, q.z + a.z * c + b.z * s]); } rows.push(row); }); return loft(rows); }
  /** a skin over rows of points. colors(i, j) -> color of a point, flip = facing the other way, hard = sharp edges between the columns */
  function loft(rows, { colors, flip, hard } = {}) {
    const m = rows[0].length, P = [], C = [], X = []; const put = (i, j) => { P.push(...rows[i][j]); if (colors) { const c = col(colors(i, j)); C.push(c.r, c.g, c.b); } };
    if (hard) for (let j = 0; j < m - 1; j++) { const b = P.length / 3; for (let i = 0; i < rows.length; i++) { P.push(...rows[i][j], ...rows[i][j + 1]); if (colors) { const c = col(colors(i, j)); C.push(c.r, c.g, c.b, c.r, c.g, c.b); } } for (let i = 0; i < rows.length - 1; i++) { const a = b + i * 2; flip ? X.push(a, a + 2, a + 1, a + 1, a + 2, a + 3) : X.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    else { for (let i = 0; i < rows.length; i++) for (let j = 0; j < m; j++) put(i, j); for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j; flip ? X.push(a, a + m, a + 1, a + 1, a + m, a + m + 1) : X.push(a, a + 1, a + m, a + 1, a + m + 1, a + m); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); if (colors) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(C), 3)); g.setIndex(X); g.computeVertexNormals(); return g;
  }
  /** a flat piece closing a row of points */
  function cap(row, flip) { const n = row.length, c = [0, 0, 0], P = []; for (const q of row) for (let i = 0; i < 3; i++) c[i] += q[i] / n; P.push(...c); for (const q of row) P.push(...q); const X = []; for (let i = 0; i < n; i++) { const a = i + 1, b = (i + 1) % n + 1; flip ? X.push(0, b, a) : X.push(0, a, b); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setIndex(X); g.computeVertexNormals(); return g; }
  const paint = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .12, defines: { ...cel }, ...o }), cloth = (o = {}) => paint({ roughness: .85, metalness: 0, side: THREE.DoubleSide, ...o }), /** paint with real wood and metal in it */ real = (o, water) => grain(paint(o), water);
  return { merge, M4, box, cyl, lathe, ball, tube, loft, cap, paint, cloth, real, V, col };
}
