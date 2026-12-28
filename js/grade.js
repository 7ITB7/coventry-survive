// The film colour of the new look as a table. Every pixel of every surface goes through this step, the ones that get covered up again too, so it has to be cheap:
// the whole curve (AgX, contrast, deep greens, cool shade, warm light, sRGB) is worked out once for a cube of 48 x 48 x 48 colours and each pixel looks its colour up.
// s(c) = c(Ac+B) / (c(Ac+C)+D) only spreads the light over the cube the way the curve does. bake() undoes it exactly, so the colours stay what they were.
import { Data3DTexture, RGBAFormat, UnsignedByteType, LinearFilter, ClampToEdgeWrapping, NoColorSpace } from '../lib/three.module.js';
const N = 48, A = 5.38391, B = 1.12269, C = 2.74616, D = .09407, MAX = 16.29175, TOP = MAX * (A * MAX + B) / (MAX * (A * MAX + C) + D);
/** one table for all materials: three.js would give every material a copy of its own */
class Grade extends Data3DTexture { clone() { return this; } }
export const grade = new Grade(new Uint8Array(N * N * N * 4), N, N, N);
grade.format = RGBAFormat; grade.type = UnsignedByteType; grade.minFilter = grade.magFilter = LinearFilter; grade.wrapS = grade.wrapT = grade.wrapR = ClampToEdgeWrapping; grade.generateMipmaps = false; grade.colorSpace = NoColorSpace;
const f = v => v.toFixed(8);
/** GLSL: linear light in, finished screen colour out */
export const GRADE = `vec3 covFilm(vec3 c){ c=max(mat3(.5448121,.1404193,.0888171,.3737974,.7541078,.1788598,.0813810,.1053967,.7323154)*c,0.); vec3 a=c*${f(A)}; return textureLod(covGrade,c*(a+${f(B)})/(c*(a+${f(C)})+${f(D)})*${f((N - 1) / N / TOP)}+${f(.5 / N)},0.).rgb; }`;
const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
/** the mood of the picture: [color, contrast, lift of the blacks, shade r g b, light r g b, grey sky]. A film gets its colors in the lab, scene by scene; here the hour and the weather do it */
export const MOODS = {
  day: [1.10, .22, 0, .950, 1, 1.035, 1.035, 1, .945, 0], dawn: [1.04, .16, .006, .950, .985, 1.095, 1.085, .990, .915, 0], gold: [1.17, .24, 0, .940, 1, 1.050, 1.095, 1.005, .855, 0], dusk: [1.10, .22, .003, .915, .975, 1.110, 1.075, .975, .950, 0],
  night: [.86, .26, 0, .880, .965, 1.120, .985, 1, 1.030, 0], grey: [.90, .26, 0, .955, 1, 1.035, 1.000, 1.002, .985, 1], mist: [.92, .15, .012, .975, 1.005, 1.010, 1.020, 1, .960, 0]
};
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
/** sun = height of the sun (sine), am = before noon, snow = winter: white has to stay white */
export function moodOf(sun, am, weather, ov, snow) {
  let m; const lo = am ? MOODS.dawn : MOODS.gold; if (sun > .12) m = mix(lo, MOODS.day, ss(.12, .42, sun)); else if (sun > .0) m = lo; else if (sun > -.10) m = mix(MOODS.dusk, lo, ss(-.07, 0, sun)); else m = mix(MOODS.night, MOODS.dusk, ss(-.24, -.10, sun));
  if (snow) m = mix(m, MOODS.day, .6 * ss(-.05, .05, sun));  if (weather === 'mist') m = mix(m, MOODS.mist, .65 * ss(-.1, .05, sun)); if (ov > .5) m = mix(m, MOODS.grey, ss(-.12, .06, sun)); m = [...m]; m[9] = ov > .5 ? 1 : 0; return m;
}
let now = null, job = null;
/** works the table out for a mood. Returns a function that does n of the 48 slices and says true when all are done */
function lab([sat, con, lift, sr, sg, sb, lr, lg, lb, ov], out) {
  const ax = new Float64Array(N), P = new Float32Array(2049), G = new Float32Array(4098), { max, min, pow } = Math;
  for (let i = 0; i <= 2048; i++) P[i] = pow(i / 1408, 2.2); for (let i = 0; i <= 4097; i++) { const v = i / 4096; G[i] = 255 * (v <= .0031308 ? v * 12.92 : 1.055 * pow(v, .41666) - .055); }
  const p22 = v => { if (v <= 0) return 0; v *= 1408; const i = min(2047, v | 0); return P[i] + (P[i + 1] - P[i]) * (v - i); }, enc = v => { v = min(1, max(0, v)) * 4096; const i = v | 0; return G[i] + (G[i + 1] - G[i]) * (v - i); };
  for (let i = 0; i < N; i++) { const y = i / (N - 1) * TOP, a = A * (1 - y), b = B - y * C, c = (Math.sqrt(b * b + 4 * a * y * D) - b) / (2 * a), x = min(1, max(0, (Math.log2(max(c, 1e-10)) + 12.47393) / 16.5)), x2 = x * x, x4 = x2 * x2;
    ax[i] = pow(max(0, 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + .4298 * x2 + .1191 * x - .00232), 1.09) * 1.03; }
  let o = 0, at = 0; return n => { for (const to = Math.min(N, at + n); at < to; at++) { const k = at; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    let r = ax[i], g = ax[j], b = ax[k], l = .2126 * r + .7152 * g + .0722 * b, u, v, w; r = l + (r - l) * 1.13; g = l + (g - l) * 1.13; b = l + (b - l) * 1.13;
    u = p22(1.1271005818 * r - .1106066431 * g - .0164939387 * b); v = p22(-.1413297635 * r + 1.1578237022 * g - .0164939387 * b); w = p22(-.1413297635 * r - .1106066431 * g + 1.2519364066 * b);
    r = min(1, max(0, 1.6605 * u - .5876 * v - .0728 * w)); g = min(1, max(0, -.1246 * u + 1.1329 * v - .0083 * w)); b = min(1, max(0, -.0182 * u - .1006 * v + 1.1187 * w));
    u = max(0, g - max(r, b)); r += .05 * u; g -= .06 * u; u = max(0, b - max(r, g)) * (1 - .72 * ov); g += .06 * u; b -= .03 * u; // deep greens, blue that is not purple
    l = .2126 * r + .7152 * g + .0722 * b; const m = ss(.02, .42, l), q = (1 - ss(0, .12, l)) * ss(0, .02, l);
    r = max(0, l + (r - l) * sat) * (sr + (lr - sr) * m) + .002 * q + lift; g = max(0, l + (g - l) * sat) * (sg + (lg - sg) * m) + .0075 * q + lift; b = max(0, l + (b - l) * sat) * (sb + (lb - sb) * m) + .0085 * q + lift * 1.15; // cool shade, warm light
    r = min(1, r); g = min(1, g); b = min(1, b); r += (r * r * (3 - 2 * r) - r) * con; g += (g * g * (3 - 2 * g) - g) * con; b += (b * b * (3 - 2 * b) - b) * con;
    out[o++] = enc(r) + .5; out[o++] = enc(g) + .5; out[o++] = enc(b) + .5; out[o++] = 255; } } return at >= N; };
}
const same = (a, b, e) => a && a.every((v, i) => Math.abs(v - b[i]) < e);
/** the picture should look like this from now on. A small change is developed in the background, a big one at once */
export function setMood(m) { if (same(job ? job.m : now, m, .0035)) return; const big = !now || !same(now, m, .05); job = { m, d: new Uint8Array(N * N * N * 4) }; job.run = lab(m, job.d); if (big) stepMood(N); }
/** once a frame: a few slices of the new table, and at the end the whole table changes at once */
export function stepMood(n = 3) { if (!job || !job.run(n)) return; now = job.m; grade.image.data = job.d; grade.needsUpdate = true; job = null; }
setMood(MOODS.day);
