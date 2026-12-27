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
const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, done = [null, null]; let now = -1;
function bake(ov) {
  const out = new Uint8Array(N * N * N * 4), ax = new Float64Array(N), P = new Float32Array(2049), G = new Float32Array(4098), { max, min, pow } = Math;
  for (let i = 0; i <= 2048; i++) P[i] = pow(i / 1408, 2.2); for (let i = 0; i <= 4097; i++) { const v = i / 4096; G[i] = 255 * (v <= .0031308 ? v * 12.92 : 1.055 * pow(v, .41666) - .055); }
  const p22 = v => { if (v <= 0) return 0; v *= 1408; const i = min(2047, v | 0); return P[i] + (P[i + 1] - P[i]) * (v - i); }, enc = v => { v = min(1, max(0, v)) * 4096; const i = v | 0; return G[i] + (G[i + 1] - G[i]) * (v - i); };
  for (let i = 0; i < N; i++) { const y = i / (N - 1) * TOP, a = A * (1 - y), b = B - y * C, c = (Math.sqrt(b * b + 4 * a * y * D) - b) / (2 * a), x = min(1, max(0, (Math.log2(max(c, 1e-10)) + 12.47393) / 16.5)), x2 = x * x, x4 = x2 * x2;
    ax[i] = pow(max(0, 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + .4298 * x2 + .1191 * x - .00232), 1.09) * 1.03; }
  let o = 0; for (let k = 0; k < N; k++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    let r = ax[i], g = ax[j], b = ax[k], l = .2126 * r + .7152 * g + .0722 * b, u, v, w; r = l + (r - l) * 1.13; g = l + (g - l) * 1.13; b = l + (b - l) * 1.13;
    u = p22(1.1271005818 * r - .1106066431 * g - .0164939387 * b); v = p22(-.1413297635 * r + 1.1578237022 * g - .0164939387 * b); w = p22(-.1413297635 * r - .1106066431 * g + 1.2519364066 * b);
    r = min(1, max(0, 1.6605 * u - .5876 * v - .0728 * w)); g = min(1, max(0, -.1246 * u + 1.1329 * v - .0083 * w)); b = min(1, max(0, -.0182 * u - .1006 * v + 1.1187 * w));
    u = max(0, g - max(r, b)); r += .05 * u; g -= .06 * u; u = max(0, b - max(r, g)) * (1 - .72 * ov); g += .06 * u; b -= .03 * u; // deep greens, blue that is not purple
    l = .2126 * r + .7152 * g + .0722 * b; const m = ss(.02, .42, l), q = (1 - ss(0, .12, l)) * ss(0, .02, l);
    r = max(0, l + (r - l) * 1.1) * (.95 + .085 * m) + .002 * q; g = max(0, l + (g - l) * 1.1) + .0075 * q; b = max(0, l + (b - l) * 1.1) * (1.035 - .09 * m) + .0085 * q; // cool shade, warm light
    r += (r * r * (3 - 2 * r) - r) * .22; g += (g * g * (3 - 2 * g) - g) * .22; b += (b * b * (3 - 2 * b) - b) * .22;
    out[o++] = enc(r) + .5; out[o++] = enc(g) + .5; out[o++] = enc(b) + .5; out[o++] = 255; }
  return out;
}
/** ov: 1 under a grey sky */
export function setGrade(ov) { ov = ov > .5 ? 1 : 0; if (ov === now) return; now = ov; grade.image.data = done[ov] ||= bake(ov); grade.needsUpdate = true; }
setGrade(0);
