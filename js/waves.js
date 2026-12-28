// The waves of the lake. One small set of rolling waves (Gerstner: water moves in circles, so crests are sharper than troughs) that the picture and the game both use:
// the same sum here in JavaScript for boats, bobbers and swimmers, and as GLSL for the surface of the water. The new look only; ice and the classic lake stay flat.
import { LK } from './look.js';
export const LAKE = 155.9;
/** [length in m, height in m, turned away from the wind] */
const SET = [[8.9, .074, .12], [6.0, .068, -.42], [4.2, .049, .58], [2.85, .031, -.86], [1.9, .017, 1.15]], N = SET.length, G = 9.81, STEEP = .85;
const W = SET.map(([l, a, t]) => { const k = 6.2831853 / l, b = Math.atan2(.3, 1) + t; return [Math.cos(b) * k, Math.sin(b) * k, a, Math.sqrt(G * k)]; });
/** uWv: one wave each (direction * k, height, speed). uWt: time, strength (0 = flat), spare, spare */
export const waveU = { uWv: { value: new Float32Array(W.flat()) }, uWt: { value: { x: 0, y: 0, z: 0, w: 0 } } };
/** slow swells in strength that wander with the wind */
const gust = (x, z, t) => .78 + .22 * Math.sin(x * .021 + z * .013 - t * .19) + .16 * Math.sin(x * -.011 + z * .027 - t * .13 + 1.7);
const sm = (a, b, x) => { x = x < a ? 0 : x > b ? 1 : (x - a) / (b - a); return x * x * (3 - 2 * x); };
export const WAVEFN = `uniform vec4 uWv[${N}]; uniform vec4 uWt;
float waveGust(vec2 p){ return uWt.y*(.78+.22*sin(p.x*.021+p.y*.013-uWt.x*.19)+.16*sin(p.x*-.011+p.y*.027-uWt.x*.13+1.7)); }
/** how far a point of the flat lake is moved. dep = depth in m (no waves on the last half metre), r = distance to the eye, which decides how short a wave the mesh can still show */
vec3 waveMove(vec2 p,float dep,float r){ if(uWt.y<=0.) return vec3(0.); float g=waveGust(p)*smoothstep(.10,1.5,dep)*smoothstep(74.,50.,r); vec3 o=vec3(0.); if(g<=0.) return o;
 for(int i=0;i<${N};i++){ vec4 w=uWv[i]; float k=length(w.xy),f=dot(w.xy,p)-w.w*uWt.x,a=w.z*g*smoothstep(1.35,.7,r*.052*k); o.y+=a*cos(f); o.xz-=w.xy/k*(a*${STEEP}*sin(f)); } return o; }
/** slope of the surface (xy) and height above the middle (z), foot = size of a pixel on the water */
vec3 waveSlope(vec2 p,float dep,float foot){ if(uWt.y<=0.||foot>3.7) return vec3(0.); float g=waveGust(p)*smoothstep(.10,1.5,dep); vec3 o=vec3(0.); float j=1.;
 for(int i=0;i<${N};i++){ vec4 w=uWv[i]; float k=length(w.xy),s=foot*k*.159; if(s>.42) break; float f=dot(w.xy,p)-w.w*uWt.x,a=w.z*g*(1.-smoothstep(.16,.42,s)); o.xy-=w.xy*(a*sin(f)); o.z+=a*cos(f); j-=${STEEP}*a*k*cos(f); } o.xy/=max(j,.35); return o; }
`;
const afloat = new Map();
export const waves = {
  /** called once a frame. v = strength of the wind on the water, 0 = flat */
  step(t, v) { const q = waveU.uWt.value; q.x = t % 7200; q.y = LK.x && LK.y ? v : 0; },
  /** things that lie on the lake by themselves: buoys, logs. lift = how far their middle is above the water */
  float(m, lift = 0, tilt = .8) { afloat.set(m, { lift, tilt, h: m.rotation.y, q: null }); return m; },
  rock(cam) { if (!afloat.size) return; for (const [m, o] of afloat) { if (!m.parent) { if ((o.q = (o.q || 0) + 1) > 600) afloat.delete(m); continue; } o.q = 0; const p = m.position; if (Math.abs(p.x - cam.x) > 120 || Math.abs(p.z - cam.z) > 120) continue; if (!this.on) { p.y = LAKE + o.lift; continue; } const w = this.ride(p.x, p.z, 0, 1.2, 1.2, 4); p.y = LAKE + o.lift + w.y; m.rotation.x = w.pitch * o.tilt; m.rotation.z = -w.roll * o.tilt; } },
  get on() { return waveU.uWt.value.y > 0; },
  /** height of the surface over the middle at a spot of the lake, dep = depth there */
  y(x, z, dep = 9) { const q = waveU.uWt.value; if (q.y <= 0) return 0; const t = q.x, d = sm(.10, 1.5, dep); if (d <= 0) return 0; let a = x, b = z, h = 0; for (let n = 0; n < 3; n++) { const g = q.y * d * gust(a, b, t); let ox = 0, oz = 0; h = 0; for (const w of W) { const k = Math.hypot(w[0], w[1]), f = w[0] * a + w[1] * b - w[3] * t, m = w[2] * g; h += m * Math.cos(f); const s = m * STEEP * Math.sin(f) / k; ox -= w[0] * s; oz -= w[1] * s; } a = x - ox; b = z - oz; } return h; },
  /** height and tilt for something that floats: heading h, half length l, half width w. Long hulls even out short waves. pitch > 0 = nose up, roll > 0 = leans to the right */
  ride(x, z, h, l, w, dep) { const s = Math.sin(h), c = -Math.cos(h), f = this.y(x + s * l * .75, z + c * l * .75, dep), b = this.y(x - s * l * .75, z - c * l * .75, dep), r = this.y(x - c * w * .8, z + s * w * .8, dep), o = this.y(x + c * w * .8, z - s * w * .8, dep), m = this.y(x, z, dep); return { y: (f + b + r + o + m * 2) / 6, pitch: Math.atan2(f - b, l * 1.5), roll: Math.atan2(o - r, w * 1.6) }; }
};
