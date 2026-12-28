// Rain has been at work on this land. A noise that knows which way the ground falls draws gullies down every slope: the big ones first, smaller ones run into them, and at the foot of the
// slope the washed-out dirt comes to rest. It is worked out on the graphics chip as a small map of the ground around the player (a quarter of a metre per dot) and only again after some
// steps, so the ground itself pays for one look-up. Only the picture changes: the height people walk on stays the measured one.
import * as THREE from '../lib/three.module.js';
import { LK } from './look.js';
const N = 129, STEP = 2, SPAN = (N - 1) * STEP; // heights: 2 m apart, 256 m across
class Shared extends THREE.DataTexture { clone() { return this; } }
/** tEr: rg = slope the water has cut, b = how deep, a = washed-out dirt. uErU: centre, 1 / width, on */
export const eroU = { tEr: { value: null }, uErU: { value: new THREE.Vector4(0, 0, 1 / SPAN, 0) } };
const FS = `precision highp float; precision highp sampler2D; out vec4 o; uniform sampler2D tH; uniform vec4 uC; // corner of the map (x, z), dots across, metres across
float h0(ivec2 i){ return texelFetch(tH,clamp(i,ivec2(0),ivec2(${N - 1})),0).r; }
/** height and slope, smooth between the measured points */
vec3 land(vec2 p){ p/=${STEP}.; vec2 i=floor(p),f=p-i; ivec2 b=ivec2(i); vec4 wx=vec4((1.-f.x)*(1.-f.x)*(1.-f.x),3.*f.x*f.x*f.x-6.*f.x*f.x+4.,-3.*f.x*f.x*f.x+3.*f.x*f.x+3.*f.x+1.,f.x*f.x*f.x)/6., wy=vec4((1.-f.y)*(1.-f.y)*(1.-f.y),3.*f.y*f.y*f.y-6.*f.y*f.y+4.,-3.*f.y*f.y*f.y+3.*f.y*f.y+3.*f.y+1.,f.y*f.y*f.y)/6.;
 vec4 dx=vec4(-.5*(1.-f.x)*(1.-f.x),1.5*f.x*f.x-2.*f.x,-1.5*f.x*f.x+f.x+.5,.5*f.x*f.x), dy=vec4(-.5*(1.-f.y)*(1.-f.y),1.5*f.y*f.y-2.*f.y,-1.5*f.y*f.y+f.y+.5,.5*f.y*f.y); vec3 r=vec3(0.);
 for(int j=0;j<4;j++){ vec4 q=vec4(h0(b+ivec2(-1,j-1)),h0(b+ivec2(0,j-1)),h0(b+ivec2(1,j-1)),h0(b+ivec2(2,j-1))); float a=dot(q,wx); r+=vec3(a*wy[j],dot(q,dx)*wy[j]*${1 / STEP},a*dy[j]*${1 / STEP}); } return r; }
vec2 hs(vec2 p){ uvec2 q=uvec2(ivec2(p)+30000); q=q*1664525u+1013904223u; q.x+=q.y*1664525u; q.y+=q.x*1664525u; q^=q>>16u; q.x+=q.y*1664525u; q.y+=q.x*1664525u; q^=q>>16u; return vec2(q&65535u)/65535.; }
/** stripes across the slope, cell by cell, so they split and meet like real gullies. x = height, yz = its slope */
vec3 rills(vec2 p,vec2 d){ vec2 i=floor(p),f=p-i; vec3 v=vec3(0.); float s=0.; for(int y=-1;y<=2;y++)for(int x=-1;x<=2;x++){ vec2 g=vec2(x,y),q=f-g+(hs(i+g)-.5)*.9; float r=dot(q,q),w=max(0.,1.-r*.34); w=w*w*w; if(w<=0.) continue; float a=dot(q,d); v+=vec3(cos(a),-sin(a)*d)*w; s+=w; } return v/max(s,1e-4); }
void main(){ vec2 m=gl_FragCoord.xy/uC.z*uC.w, W=uC.xy+m; vec3 L=land(m); vec2 g=L.yz; float s=length(g); vec2 D=g/max(s,1e-4); float k=smoothstep(.05,.24,s); // no water runs on level ground
 float h=0.,a=1.,b=1./5.2; vec2 dh=vec2(0.),dir=vec2(-D.y,D.x)*6.2831853*.78; float ws=0.;
 for(int n=0;n<4;n++){ vec2 e=dir+vec2(-dh.y,dh.x)*2.4; e*=min(1.,8./max(length(e),1e-3)); vec3 r=rills(W*b+float(n)*17.3,e); h+=r.x*a; dh+=r.yz*a*b*3.; ws+=a; a*=.52; b*=1.93; } h/=ws; dh/=ws;
 float dp=smoothstep(-.02,-.50,h)*k; vec2 n=dh*k*.36;
 // where the slope eases off below a steeper piece, the dirt comes to rest
 float e=6., up=land(m+D*e*1.5).x, dn=land(m-D*e*1.5).x, bend=(up+dn-2.*L.x)/(e*1.5)*.5; float fan=smoothstep(.010,.055,bend)*smoothstep(.02,.10,(up-L.x)/(e*1.5))*smoothstep(-.5,.45,-h+.15);
 o=vec4(clamp(n*.5+.5,0.,1.),dp,fan); }`;
export function createErosion(ctx) {
  const R = ctx.renderer, H = new Float32Array(N * N), tH = new THREE.DataTexture(H, N, N, THREE.RedFormat, THREE.FloatType); tH.minFilter = tH.magFilter = THREE.NearestFilter; tH.generateMipmaps = false; tH.unpackAlignment = 1;
  const U = { tH: { value: tH }, uC: { value: new THREE.Vector4() } }, mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: 'in vec3 position; void main(){ gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: FS, uniforms: U, depthTest: false, depthWrite: false, toneMapped: false });
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const mesh = new THREE.Mesh(geo, mat), scene = new THREE.Scene(), cam = new THREE.Camera(); mesh.frustumCulled = false; scene.add(mesh); scene.matrixWorldAutoUpdate = false;
  let rt = [], cur = 0, cx = 1e9, cz = 1e9, row = -1, nx = 0, nz = 0, size = 0, bad = false; const ROWS = 8, O = {};
  function free() { for (const t of rt) t.dispose(); rt = []; size = 0; cx = 1e9; row = -1; eroU.uErU.value.w = 0; eroU.tEr.value = null; }
  function setup() { const n = ctx.quality > 2 ? 1536 : ctx.quality > 1 ? 1024 : 768; if (n === size) return; free(); size = n; rt = [0, 1].map(() => { const t = new THREE.WebGLRenderTarget(n, n, { depthBuffer: false, type: THREE.UnsignedByteType, format: THREE.RGBAFormat, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: 4 }); t.texture.colorSpace = THREE.NoColorSpace; t.scissorTest = true; return t; }); }
  /** the measured heights around (x, z). false = some of the land is not loaded yet */
  function measure(x, z) { let k = 0; const x0 = x - SPAN / 2, z0 = z - SPAN / 2; for (let j = 0; j < N; j++) { const Z = z0 + j * STEP; for (let i = 0; i < N; i++) { const X = x0 + i * STEP, t = ctx.app.stream?.tileAt(X, Z), h = t && t.H ? t.H[Math.min(256, Math.max(0, Math.round((Z - t.cz + 256) / 2))) * 257 + Math.min(256, Math.max(0, Math.round((X - t.cx + 256) / 2)))] : ctx.height(X, Z); if (h == null) return false; H[k++] = h; } } tH.needsUpdate = true; U.uC.value.set(x0, z0, size, SPAN); return true; }
  function strip(n) { const t = rt[1 - cur], h = size / ROWS, o = R.getRenderTarget(), ac = R.autoClear, ar = R.info.autoReset; R.info.autoReset = false; R.autoClear = false; t.viewport.set(0, 0, size, size); t.scissor.set(0, row * h, size, h * n); row += n; t.texture.generateMipmaps = row >= ROWS; R.setRenderTarget(t); R.render(scene, cam); R.setRenderTarget(o); R.autoClear = ac; R.info.autoReset = ar;
    if (row >= ROWS) { cur = 1 - cur; row = -1; cx = nx; cz = nz; eroU.tEr.value = rt[cur].texture; eroU.uErU.value.set(cx, cz, 1 / SPAN, 1); } }
  O.update = () => { const on = LK.x > 0 && LK.y > 0 && ctx.quality > 0 && !bad && ctx.season !== 'winter'; if (!on) { if (rt.length) free(); return; } try { setup(); const p = ctx.camera.position, X = Math.round(p.x / 16) * 16, Z = Math.round(p.z / 16) * 16; if (row >= 0) return strip(ctx.loading ? ROWS : 1); if (Math.hypot(p.x - cx, p.z - cz) < 26 || ctx.app?.stream?.progress && !ctx.exact(p.x, p.z)) return; if (O.t > performance.now()) return; nx = X; nz = Z; O.t = performance.now() + 250; if (measure(X, Z)) { row = 0; if (cx > 1e8) strip(ROWS); } } catch (e) { bad = true; console.warn('erosion', e); R.setRenderTarget(null); free(); } };
  O.lost = () => { cx = 1e9; row = -1; eroU.uErU.value.w = 0; tH.needsUpdate = true; }; O.reset = () => { cx = 1e9; row = -1; };
  return O;
}
