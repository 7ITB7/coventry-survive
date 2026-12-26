// On wheels: the way along the roads to whatever you are after, as a line on the small map, on the screen in the dash and on the big map.
// It only shows the way. Nobody turns the wheel for you. createRoute(app) -> { step(x, z, heading, target or null), draw(canvas context, w, h, dpr, view, x, z, big) }
const hyp = Math.hypot, NEAR = 30, OFF = 38;

export default function createRoute(app) {
  const nav = app.travel.nav; let P = null, at = 0, off = 0, goal = null, next = 0, last = 0;
  /** points from here to there, along streets */
  function find(x, z, h, to) {
    const a = nav.nearest(x, z, 200), b = nav.nearest(to.x, to.z, 500) || nav.nearest(to.x, to.z, 2000); if (!a || !b) return null;
    const r = nav.route({ s: a.s, d: a.d, dir: Math.cos(h - a.h) >= 0 ? 0 : 1 }, { s: b.s, d: b.d }); if (!r) return null; const O = [[a.x, a.z]], end = r.lanes.length - 1;
    r.lanes.forEach((l, i) => { const s = l >> 1, p = nav.p0[s], n = nav.pn[s], back = l & 1; for (let k = 0; k < n; k++) { const j = back ? p + n - 1 - k : p + k, d = nav.cum[j]; if (!i && (back ? d > a.d : d < a.d) || i === end && (back ? d < b.d : d > b.d)) continue; O.push([nav.x[j], nav.z[j]]); } });
    O.push([b.x, b.z]); return O;
  }
  const seg = (x, z, p, q) => { const dx = q[0] - p[0], dz = q[1] - p[1], l = dx * dx + dz * dz || 1, t = Math.min(1, Math.max(0, ((x - p[0]) * dx + (z - p[1]) * dz) / l)); return hyp(x - p[0] - dx * t, z - p[1] - dz * t); };
  function step(x, z, h, to) {
    const now = performance.now(); if (!to) { P = goal = null; next = 0; return; } if (now - last < 200) return; last = now;
    if (P) { let b = 1e9, bi = at; for (let i = at; i < P.length - 1 && i < at + 80; i++) { const d = seg(x, z, P[i], P[i + 1]); if (d < b - .5) { b = d; bi = i; } else if (b < 20 && i > bi + 14) break; } at = bi; off = b > OFF ? off + 1 : 0; }
    if (goal && hyp(goal.x - to.x, goal.z - to.z) < NEAR && off < 4 && (P || hyp(to.x - x, to.z - z) < NEAR * 1.5) || now < next) return;
    goal = { x: to.x, z: to.z }; at = off = 0; P = hyp(to.x - x, to.z - z) < NEAR ? null : find(x, z, h, to); next = now + (P ? 1800 : 5000);
  }
  function draw(c, w, h, dpr, v, x, z, big) {
    if (!P) return; const X = q => w / 2 + (q - v.x) * v.s, Y = q => h / 2 + (q - v.z) * v.s; c.save(); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.lineJoin = c.lineCap = 'round';
    c.beginPath(); c.moveTo(X(x), Y(z)); for (let i = at + 1; i < P.length; i++) { const a = X(P[i][0]), b = Y(P[i][1]); c.lineTo(a, b); if (!big && (a < -w || b < -h || a > 2 * w || b > 2 * h)) break; }
    c.strokeStyle = '#fff'; c.lineWidth = big ? 9 : 7; c.stroke(); c.strokeStyle = '#1c62d8'; c.lineWidth = big ? 5 : 4; c.stroke();
    const e = P[P.length - 1]; if (hyp(e[0] - goal.x, e[1] - goal.z) * v.s > 10) { c.setLineDash([1, 8]); c.beginPath(); c.moveTo(X(e[0]), Y(e[1])); c.lineTo(X(goal.x), Y(goal.z)); c.stroke(); } c.restore();
  }
  return { step, draw, get points() { return P; }, get at() { return at; } };
}
