// The house in the middle of your base has a plan of its own (drawn by homestead.js). Here is only where it stands and what of it is solid, for everybody who
// reads the building data. u = to the right when you stand in front of it, w = toward you from the front of the upper floor, heights above sea level.
export const HOME = 'd65ae958', TILE = [3328, -768];
export const X0 = -245.37, Z0 = -45.47, NX = -.7208, NZ = -.6931, TX = NZ, TZ = -NX;
/** a place in its tile, and in the world */
export const spot = (u, w) => [X0 + TX * u + NX * w, Z0 + TZ * u + NZ * w], place = (u, w) => { const p = spot(u, w); return [+(p[0] + TILE[0]).toFixed(2), +(p[1] + TILE[1]).toFixed(2)]; };
/** headings: OUT = looking at the street, IN = at the house, LEFT and RIGHT along the front as you see it */
export const OUT = Math.atan2(NX, -NZ), IN = OUT + Math.PI, RIGHT = Math.atan2(TX, -TZ), LEFT = RIGHT + Math.PI;
// levels, and the walls: main block U = 4.3 to each side, garage to the left of it, wing to the right
export const V = { over: 186.34, low: 184.55, eave: 189.04, ridge: 191.46, floor: 185.1, wingE: 187.62, wingR: 190.2, garE: 186.27, garR: 188.4, door: 185.38 };
export const U = 4.3, W0 = -.2, W1 = -.78, BACK = -8.98, GL = -11.49, GF = -.8, GB = -8.95, D0 = -10.88, D1 = -6, WR = 11.22, WC = 7.02, WD = -1.28, WF = -.9, WB = -14.3, RISE = [5.1, 6.62];
const box = (u0, u1, w0, w1) => [spot(u0, w0), spot(u1, w0), spot(u1, w1), spot(u0, w1)].flat();
/** the steps up to the front door: [front edge, height] from the top down */
export const STEPS = [[-.42, .0], [-.12, -.17], [.18, -.34], [.48, -.51], [.78, -.68]];
/** the survey took two of the hydrangeas for small trees: they are planted by garden.js instead */
export function prune(t) {
  const s = t.sec?.TRE; if (t.cx !== TILE[0] || t.cz !== TILE[1] || !s?.len) return; const d = new DataView(s.buf, s.off, s.len), n = d.getUint32(0, true), o = 264, X = i => d.getUint16(o + i * 2, true) / 65535 * 512 - 256, Z = i => d.getUint16(o + n * 2 + i * 2, true) / 65535 * 512 - 256;
  for (const [u, w] of [[-2.5, 2.8], [2.4, 1.7]]) { const p = spot(u, w); for (let i = 0; i < n; i++) if (Math.hypot(X(i) - p[0], Z(i) - p[1]) < 1) { d.setUint8(o + n * 4 + i, 0); d.setUint8(o + n * 5 + i, 0); } }
}
/** the building data with the plan put in. Only this one house is changed */
export function planOf(b) {
  if (b.id !== HOME || b.plan) return b; const p = b.p.map(q => ({ ...q })), a = Math.atan2(TZ, TX); Object.assign(p[0], { e: V.eave, r: V.ridge }); Object.assign(p[1], { e: V.wingE, r: V.wingR }); Object.assign(p[2], { r: V.garR });
  const c = .2, foot = [box(-U, U, W1, BACK), box(U, WC, WD, WB), box(WC, WR, WF, WB), box(GL, GL + c, GF, GB), box(GL, -U, GB + c, GB), box(GL, D0, GF, GF - c), box(D1, -U, GF, GF - c)];
  const po = STEPS.map(([w, v]) => { const m = spot((RISE[0] + RISE[1]) / 2, (WD + w) / 2); return { k: 'deck', x: m[0], z: m[1], a, l: RISE[1] - RISE[0], w: w - WD, y: V.floor - .04 + v }; });
  return Object.assign(b, { plan: 1, p, foot, po });
}
