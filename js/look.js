// The look of the picture. 0 = Classic (drawn), 1 = New (film-like), 2 = New Light (the same light and colour with less detail, for older phones).
// LK is shared by reference with every material (see env.js): x = new look on, y = full detail, z = sun height factor, w = spare.
// Sky, light and colour change everywhere. Tall grass, dirt and house detail stay inside the zone: Brenda Lane for now.
export const LK = { x: 0, y: 0, z: 1, w: 0 };
export const LOOKS = [[0, 'Classic'], [1, 'New'], [2, 'New Light']];
export const lookU = { covLook: { value: LK } };
export const GLK = '#ifndef COV_LK\n#define COV_LK\nuniform vec4 covLook;\n#endif\n';
export function setLK(n) { LK.x = n ? 1 : 0; LK.y = n === 1 ? 1 : 0; LK.z = n ? .56 : 1; }
// centre line of Brenda Lane and the dirt footpaths beside it (world metres)
export const ROAD = [3045.6, -823.5, 3054.9, -828, 3066.8, -835.1, 3075.5, -843.3, 3081, -852.9, 3084.8, -867, 3085.4, -877, 3083.8, -891.3, 3081.2, -907.5, 3081.3, -918.5, 3085.4, -933.5, 3092.7, -946.8, 3101.4, -956.5, 3115.2, -970.2, 3131.2, -986.4, 3148.5, -1004, 3155.6, -1012.6];
const HW = 3.1, R0 = 78, R1 = 104;
const PATHS = [[3103, -960, 3101, -972, 3103, -985, 3107, -993], [3068, -834, 3078, -829, 3089, -820], [3090, -819, 3098, -832, 3107, -847], [3034, -911, 3050, -930, 3070, -944, 3091, -949], [3146, -1000, 3148, -986, 3152, -971]]; // worn by feet, made up
/** the walled yard the game starts in (see game/home.js): kept mown, with a few trodden lines */
export const YARD = [3062.5, -810.5, 3088, -836, 3119, -805, 3104.5, -790.5, 3096.5, -798.5, 3085.5, -787.5];
export const inYard = (x, z) => { if (x < 3062 || x > 3119.5 || z < -836.5 || z > -787) return false; let c = false; for (let i = 0, n = YARD.length, j = n - 2; i < n; j = i, i += 2) if ((YARD[i + 1] > z) !== (YARD[j + 1] > z) && x < (YARD[j] - YARD[i]) * (z - YARD[i + 1]) / (YARD[j + 1] - YARD[i + 1]) + YARD[i]) c = !c; return c; };
const TROD = [[3083, -823, 3078, -817, 3074.7, -814.6, 3071, -812], [3075, -814, 3076.5, -810.5, 3079, -811.5], [3087, -825, 3095, -825, 3099, -820, 3098, -812, 3093, -802]];
const seg = (P, x, z) => { let m = 1e12; for (let i = 0; i + 3 < P.length; i += 2) { const ax = P[i], az = P[i + 1], dx = P[i + 2] - ax, dz = P[i + 3] - az; let t = ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1); t = t < 0 ? 0 : t > 1 ? 1 : t; const ex = ax + dx * t - x, ez = az + dz * t - z, d = ex * ex + ez * ez; if (d < m) m = d; } return Math.sqrt(m); };
/** metres from the middle of the street */
export const road = (x, z) => x < 2930 || x > 3270 || z < -1130 || z > -705 ? 1e3 : seg(ROAD, x, z);
/** 1 inside the zone, 0 outside, soft edge */
export const zone = (x, z) => { const d = road(x, z); return d <= R0 ? 1 : d >= R1 ? 0 : 1 - (d - R0) / (R1 - R0); };
const hash = (a, b) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const vn = (x, z) => { const i = Math.floor(x), j = Math.floor(z); let u = x - i, v = z - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
/** the ground cover class the new look puts at a spot in the zone. c = the measured class (see palette.js) */
export function ground(c, x, z) {
  if (!(c === 0 || c === 1 || c === 2 || c === 11 || c === 14 || c === 15 || c === 12)) return c; const d = road(x, z); if (d > R1) return c; if (d > R0 && hash(x | 0, z | 0) < (d - R0) / (R1 - R0)) return c;
  const n = vn(x * .21, z * .21), m = vn(x * .055 + 9, z * .055), e = d - HW; if (inYard(x, z)) { for (const P of TROD) if (seg(P, x, z) < .5 + n * .7) return 6; return c === 2 ? 1 : c; } for (const P of PATHS) if (seg(P, x, z) < .62 + n * .5) return 6;
  if (e < .55 + n * 1.5) return n > .72 ? 5 : 6; // the worn shoulder
  if (c === 0 || c === 11 || c === 14) return e < 4 + m * 9 || m > .74 ? 2 : c; // rough grass creeps in under the trees beside the street
  if (n > .80 && m > .42) return 6; return m < .20 ? 1 : 2; }
/** true when a tile (centre cx, cz, 512 m) touches the zone */
export const near = t => t.cx + 256 > 3045 - R1 && t.cx - 256 < 3156 + R1 && t.cz + 256 > -1013 - R1 && t.cz - 256 < -823 + R1;
const baked = new Map();
/** the 512 x 512 cover classes of a tile as the new look sees them, or null when the tile lies outside the zone. at(i) reads the measured class. */
export function bake(t, at) {
  if (!near(t)) return null; const k = t.cx + '_' + t.cz; let a = baked.get(k); if (a) return a; a = new Uint8Array(262144); const x0 = t.cx - 256, z0 = t.cz - 256;
  for (let j = 0, i = 0; j < 512; j++) for (let q = 0; q < 512; q++, i++) { const c = at(i), x = x0 + q + .5, z = z0 + j + .5; a[i] = x < 2930 || x > 3270 || z < -1130 || z > -705 ? c : ground(c, x, z); } baked.set(k, a); return a;
}
/** shader helper for vertex programs: 0..1 inside the zone, 0 while the look is Classic. p = world x, z */
export const ZGL = GLK + `float covZone(vec2 p){ if(covLook.x<.5) return 0.; vec2 a=vec2(3050.,-826.),b=vec2(3084.,-905.),c=vec2(3155.,-1012.); vec2 q=p-a,r=b-a; float d=length(q-r*clamp(dot(q,r)/dot(r,r),0.,1.)); q=p-b; r=c-b; d=min(d,length(q-r*clamp(dot(q,r)/dot(r,r),0.,1.))); return 1.-smoothstep(76.,104.,d); }\n`;
