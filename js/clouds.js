// Real clouds for the new look. A model of a cloud layer (a cube of noise, made once on the graphics chip) is marched through ray by ray, with light that finds its own way
// through the cloud, into a round picture of the whole sky (middle = straight up, rim = horizon, see domUv in sky.js). Only one small piece per frame, so a full sky takes a second or two
// and costs next to nothing. The finished picture drifts with the wind until the next one is ready; sky, lake, windows, cars and puddles all look at it.
// The same model also says where the shadows of the clouds lie on the ground.
import { SLIM } from './lean.js';
import * as THREE from '../lib/three.module.js';
const HEAD = `precision highp float; precision highp int; precision highp sampler3D; out vec4 oC;\n`, VS = 'in vec3 position; void main(){ gl_Position=vec4(position.xy,0.,1.); }';
/** the noise: r = big lumps, g = small lumps. Repeats in every direction */
const NOISE = HEAD + `uniform vec2 uN; // size, slice
uvec3 pcg(uvec3 v){ v=v*1664525u+1013904223u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; v^=v>>16u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; return v; }
vec3 rnd(ivec3 p,int n,uint s){ ivec3 q=(p+n)%n; return vec3(pcg(uvec3(q)+uvec3(s,s*7u+3u,s*13u+11u))>>8u)*(1./16777215.); }
float wor(vec3 p,int n,uint s){ p*=float(n); vec3 b=floor(p),f=p-b; ivec3 i=ivec3(b); float m=9.; for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec3 r=vec3(x,y,z)+rnd(i+ivec3(x,y,z),n,s)-f; m=min(m,dot(r,r)); } return 1.-min(sqrt(m),1.); }
float gr(ivec3 i,vec3 g,vec3 f,int n,uint s){ return dot(rnd(i+ivec3(g),n,s)*2.-1.,f-g); }
float per(vec3 p,int n,uint s){ p*=float(n); vec3 b=floor(p),f=p-b,u=f*f*f*(f*(f*6.-15.)+10.); ivec3 i=ivec3(b); vec2 e=vec2(0.,1.);
 return mix(mix(mix(gr(i,e.xxx,f,n,s),gr(i,e.yxx,f,n,s),u.x),mix(gr(i,e.xyx,f,n,s),gr(i,e.yyx,f,n,s),u.x),u.y),mix(mix(gr(i,e.xxy,f,n,s),gr(i,e.yxy,f,n,s),u.x),mix(gr(i,e.xyy,f,n,s),gr(i,e.yyy,f,n,s),u.x),u.y),u.z); }
void main(){ vec3 p=vec3(gl_FragCoord.xy,uN.y+.5)/uN.x; float q=per(p,4,1u)*.62+per(p,8,2u)*.30+per(p,16,3u)*.15,w=wor(p,4,4u)*.60+wor(p,8,5u)*.27+wor(p,16,6u)*.13;
 float a=clamp(q*1.05+.5,0.,1.); a=w+a*(1.-w); oC=vec4(clamp((a-.30)/.66,0.,1.),wor(p,7,7u)*.58+wor(p,14,8u)*.28+wor(p,28,9u)*.14,0.,1.); }`;
/** the cloud layer. Lengths in km, the observer stands at height 0 */
const FIELD = `uniform sampler3D uV; uniform vec4 uO,uC; uniform vec3 uS; // uO: where the observer is over the field (x, z), slow change, seed. uC: cover, height of the tops, thickness, 1 = closed layer
const float RE=6360.;
float sat(float x){ return clamp(x,0.,1.); }
/** how strong the heap of cloud over this spot is: 0..1, below 0 outside of it, the further the lower */
float heap(vec2 q){ float a=textureLod(uV,vec3(q/9.6,uO.z*.05+.27),0.).r,b=textureLod(uV,vec3(q/37.+.31,.71),0.).r, x=(a*.72+b*.50-1.10+uC.x*.62)/.32; return x>0.?smoothstep(0.,1.,x):x*1.5; }
/** the shape of the cloud without its fine edges: above 0 inside, below 0 outside, and then it also tells how far a ray can go without missing one. n = the lumps there */
float shape(vec3 p,float h,float fine,out float n){ n=.5;
 if(uC.w>.5){ n=textureLod(uV,vec3(p.x*.8,uO.z*.3,p.z)/13.,0.).r; float l=textureLod(uV,vec3(p.x,p.y*.7-uO.z,p.z)/3.3,0.).r,e=textureLod(uV,vec3(p.x+uO.z*.2,p.y,p.z)/1.3,0.).g; return h-.03-.62*(1.-l)*(.4+1.1*n)-.20*(e-.5)*fine; } // a grey lid with a lumpy underside, thinner here and there
 float c=heap(p.xz)*1.10-pow(h,.80)*1.22; if(c<-.62) return c+.20; n=textureLod(uV,vec3(p.x,p.y*1.1-uO.z,p.z)/2.7,0.).r; return c+(n-.50)*1.15*(.35+.65*sat(h*4.)); }
/** how thick the cloud is at a spot where the shape is s */
float flesh(vec3 p,float h,float s,float n,float fine){ if(uC.w>.5) return sat(s*3.6)*smoothstep(1.,.72,h)*(.10+1.30*sat(n*1.9-.62));
 s*=smoothstep(0.,.05,h-.075*sat(.95-n)); if(s<=0.) return 0.;
 if(fine>0.){ vec3 w=vec3(p.x+uO.z*.2,p.y,p.z); float e=textureLod(uV,w/1.05,0.).g; if(fine>.8) e=mix(e,textureLod(uV,w/.31,0.).g,.30*sat(fine*5.-4.)); e=mix(.52,mix(1.-e,e,sat(h*7.)),fine); s-=(1.-e)*.46*(1.-sat(s*1.3)); }
 s=sat(s*3.4); return mix(s*s*(3.-2.*s),s,fine); } // far away the edge of a cloud is thinner than a dot of the picture: softer there
float dens(vec3 p,float h,float fine){ if(h<=0.||h>=1.) return 0.; float n,s=shape(p,h,fine,n); return s>0.?flesh(p,h,s,n,fine):0.; }
`;
const MARCH = HEAD + FIELD + `uniform vec4 uP; // picture size, steps, sharpness
float hg(float c,float g){ float g2=g*g; return .0795775*(1.-g2)/pow(max(1.+g2-2.*g*c,1e-3),1.5); }
float shell(float s,float h){ return -RE*s+sqrt(RE*RE*s*s+2.*RE*h+h*h); }
void main(){ vec2 v=gl_FragCoord.xy/uP.x*2.-1.; float r=length(v); oC=vec4(.62,.8,.5,0.); if(r>1.004) return; float q=1.55-1.1*min(r,.9995),el=(q*q-.2025)/2.2*1.5707963; vec2 a=r>1e-5?v/r:vec2(1.,0.); vec3 d=vec3(a.x*cos(el),sin(el),a.y*cos(el));
 float H0=uC.w>.5?.95:1.10, H1=H0+uC.y, t0=shell(d.y,H0), t1=min(shell(d.y,H1),t0+22.); if(t0>70.) return;
 float cs=dot(d,uS), big=(t1-t0)/uP.y, j0=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), t=t0+big*(j0-.5)*.5, T=1., L=0., A=0., Hm=0., W=0.;
 // brightness of the scattered light: three orders, each softer and going deeper
 vec3 ph=vec3(mix(hg(cs,.78),hg(cs,-.18),.52),mix(hg(cs,.45),hg(cs,-.10),.5),.0795775)*vec3(1.,.72,.70)*6.2831853*.78;
 oC.r=sqrt(sat((ph.x+ph.y+ph.z)*.30)); // where there is no cloud: the color of its lit edge, so that the picture blends without a dark rim
 for(int i=0;i<150;i++){ if(t>t1||T<.012) break; vec3 p=d*t; float y=sqrt(dot(p.xz,p.xz)+(RE+p.y)*(RE+p.y))-RE,h=clamp((y-H0)/uC.y,0.,1.); p.y=y; p.xz+=uO.xy; float fine=clamp(1.42-t*.062,.12,1.),ds=max(big*.17,.020+t*.0022),n,s0=shape(p,h,fine,n);
  if(s0<=0.){ t+=clamp(-s0*.36,ds,big); continue; } // clear air: as far as no cloud can be missed
  float k=flesh(p,h,s0,n,fine); if(k<=0.){ t+=ds; continue; }
  // light from the sun through the cloud
  float od=0.,l=.045; vec3 g=p,up=uC.w>.5?normalize(uS*vec3(.6,1.,.6)+vec3(0.,.8,0.)):uS; float gh=h; for(int j=0;j<5;j++){ g+=up*l; gh+=up.y*l/uC.y; od+=dens(g,gh,j<2?fine:0.)*l; l*=1.75; }
  float e=uC.z*k*ds, tr=exp(-e), s=uC.w>.5?2./(1.+.20*od*uC.z):dot(ph,exp(-od*uC.z*vec3(1.,.32,.062)));
  if(uC.w<.5) s*=mix(1.,1.-exp(-(k*uC.z*.16+od*uC.z*2.)),.42*sat(.5-cs*.7)); // edges seen with the sun behind you are a little darker
  float w=T*(1.-tr); L+=w*s; A+=w*mix(.55,1.,sat(h*1.15))*(.78+.44*n)*(.55+.45*exp(-k*2.))*(.72+.28*exp(-od*uC.z*.05));  Hm+=w*h; W+=w; T*=tr; t+=ds; }
 if(W<1e-4) return; oC=vec4(sqrt(sat(L/W*.5)),sat(A/W),sat(Hm/W),1.-T); }`;
/** how much sun gets through to the ground: one flat picture of the land around, 14 km wide */
const SHADE = HEAD + FIELD + `uniform vec4 uP; // picture size, width in km, lowest sun
void main(){ vec2 g=(gl_FragCoord.xy/uP.x-.5)*uP.y; vec3 s=normalize(vec3(uS.x,max(uS.y,uP.z),uS.z)); float H0=1.10,t0=H0/s.y,dt=uC.y/s.y/9.,od=0.; for(int i=0;i<9;i++){ vec3 p=s*(t0+dt*(float(i)+.5)); p.xz+=g+uO.xy; od+=dens(p,(p.y-H0)/uC.y,0.)*dt; } oC=vec4(exp(-od*uC.z*.16),0.,0.,1.); }`;
/** what every lit surface needs to know about the cloud shadows: the picture, where it lies (offset, 1/width) and how dark they are */
const shade = new THREE.WebGLRenderTarget(384, 384, { depthBuffer: false, type: THREE.UnsignedByteType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
{ const t = shade.texture; t.colorSpace = THREE.NoColorSpace; t.isRenderTargetTexture = false; t.clone = function () { return this; }; } // three.js would leave it out of the materials otherwise
export const shadeU = { covShT: { value: shade.texture }, covShU: { value: { x: 0, y: 0, z: 0, w: 0 } } };
const WIND = [.0158, .0051], MID = 1.7, WIDE = 14, FREE = { clear: [.375, 2.0, 40, .72], hazy: [.40, 1.3, 30, .5], mist: [.36, 1.2, 30, .4] };
/** size of the round picture, steps along a ray, pieces per side, size of the noise, by quality 1..3 */
const LEVEL = SLIM ? [null, [768, 30, 8, 96], [1024, 34, 10, 96], [1536, 36, 12, 128]] : [null, [1024, 30, 10, 96], [1536, 34, 12, 128], [2048, 36, 14, 128]];
export function createClouds(ctx, env) {
  const R = ctx.renderer, geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const cam = new THREE.Camera(), scene = new THREE.Scene(), mesh = new THREE.Mesh(geo); mesh.frustumCulled = false; scene.add(mesh); scene.matrixWorldAutoUpdate = false;
  const mk = (fs, u) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false });
  const U = { uV: { value: null }, uO: { value: new THREE.Vector4() }, uC: { value: new THREE.Vector4(.5, 2.2, 42, 0) }, uS: { value: new THREE.Vector3(0, 1, 0) }, uP: { value: new THREE.Vector4() } }, SU = { ...U, uO: { value: new THREE.Vector4() }, uS: { value: new THREE.Vector3(0, 1, 0) }, uP: { value: new THREE.Vector4(384, WIDE, .20, 0) } }, NU = { uN: { value: new THREE.Vector2() } };
  const nm = mk(NOISE, NU), mm = mk(MARCH, U), sm = mk(SHADE, SU), seed = [Math.random() * 60, Math.random() * 60, Math.random() * 9]; const O = { on: false, ready: false, seed, sun: 1, U };
  let V = null, slice = 0, lv = null, pics = [], now = null, old = null, wip = null, k = 0, list = [], key = '', fade = 1, bad = false, rush = false, t0 = 0;
  const draw = (rt, m, layer = 0) => { const o = R.getRenderTarget(), ac = R.autoClear, ar = R.info.autoReset; R.info.autoReset = false; R.autoClear = false; mesh.material = m; R.setRenderTarget(rt, layer); R.render(scene, cam); R.setRenderTarget(o); R.autoClear = ac; R.info.autoReset = ar; };
  const target = (n, mips, o = {}) => { const t = new THREE.WebGLRenderTarget(n, n, { depthBuffer: false, type: THREE.UnsignedByteType, format: THREE.RGBAFormat, minFilter: mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: mips, ...o }); t.texture.colorSpace = THREE.NoColorSpace; return t; };
  function setup() { const L = LEVEL[Math.max(1, Math.min(3, ctx.quality))]; if (L === lv) return; free(); lv = L; const [n, st, m, v] = L; U.uP.value.set(n, st, 0, 0); list = []; for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const a = Math.min(Math.abs(i - m / 2), Math.abs(i + 1 - m / 2)), b = Math.min(Math.abs(j - m / 2), Math.abs(j + 1 - m / 2)); if (Math.hypot(a, b) < m / 2) list.push([i / m * n | 0, j / m * n | 0, Math.ceil(n / m), Math.ceil(n / m)]); }
    pics = [0, 1, 2].map(() => { const rt = target(n, true); rt.scissorTest = true; return { rt, o: [0, 0], E: new THREE.Vector3(), D: new THREE.Vector3(), ov: 0 }; }); V = new THREE.WebGL3DRenderTarget(v, v, v, { depthBuffer: false, format: THREE.RGFormat, type: THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }); const t = V.texture; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; U.uV.value = SU.uV.value = t; NU.uN.value.x = v; slice = 0; }
  function free() { for (const p of pics) p.rt.dispose(); V?.dispose(); pics = []; V = now = old = wip = lv = null; O.ready = false; shadeU.covShU.value.w = 0; }
  const time = () => ctx.u.uTime.value, at = (t, o) => { const c = ctx.camera.position; o[0] = c.x / 1000 - WIND[0] * t + seed[0]; o[1] = c.z / 1000 - WIND[1] * t + seed[1]; return o; };
  const W = [0, 0], X = [0, 0]; let shO = [0, 0];
  /** starts a new picture for the light, the weather and the place of this moment */
  function begin() { wip = pics.find(p => p !== now && p !== old); k = 0; t0 = time(); at(t0, wip.o); const w = env.weather, F = FREE[w], h = env.time, noon = Math.exp(-(((h - 14.5) / 5.5) ** 2)); wip.ov = F ? 0 : 1; U.uC.value.set(F ? F[0] + (noon - .5) * .10 : 1, F ? F[1] * (.72 + .36 * noon) : 1.1, F ? F[2] : 34, wip.ov); U.uO.value.set(wip.o[0], wip.o[1], seed[2] + t0 * .0011, 0); wip.D.copy(env.cloudD); U.uS.value.copy(wip.D); wip.E.set(...env.cloudE); key = w + ctx.season; O.dark = F ? F[3] : 0; }
  function piece() { const r = wip.rt, [x, y, w, h] = list[k++], end = k >= list.length; r.viewport.set(0, 0, r.width, r.height); r.scissor.set(x, y, w, h); r.texture.generateMipmaps = end; draw(r, mm); if (!end) return false; old = now; now = wip; wip = null; fade = old && old.ov === now.ov ? 0 : 1; ground(); return true; }
  /** the shadows on the ground, for the sun that lights it */
  function ground() { SU.uC.value = U.uC.value; const s = ctx.u.uSun.value; SU.uS.value.set(s.x, s.y, s.z); at(time(), X); SU.uO.value.set(X[0], X[1], U.uO.value.z, 0); draw(shade, sm); shO = [X[0], X[1]]; O.ready = true; }
  /** all of it at once: for a jump in time or place behind a dark screen, and for pictures */
  O.finish = () => { if (!O.on || bad) return; const c = ctx.camera.position; lx = c.x; lz = c.z; setup(); while (slice < V.depth) { NU.uN.value.y = slice; draw(V, nm, slice++); } wip = null; old = null; now = null; begin(); while (!piece()); fade = 1; O.show(0); };
  O.lost = () => { slice = 0; now = old = wip = null; O.ready = false; shadeU.covShU.value.w = 0; };
  O.free = free;
  O.show = dt => { const u = O.out, n = now; if (!n) { u.uDomR.value.z = 0; return; } fade = Math.min(1, fade + dt / .9); at(time(), W); u.uDome.value = n.rt.texture; u.uDomR.value.set((W[0] - n.o[0]) / MID, (W[1] - n.o[1]) / MID, 2, n.ov); u.uObs?.value.set(W[0] % 100, W[1] % 100); u.uKeyE.value.copy(n.E); if (u.uDom2) { const p = old && fade < 1 ? old : n; u.uDom2.value = p.rt.texture; u.uDomQ.value.set((W[0] - p.o[0]) / MID, (W[1] - p.o[1]) / MID, fade, p.ov); u.uKeyF.value.copy(p.E); }
    const q = shadeU.covShU.value, c = ctx.camera.position, y = ctx.u.uSun.value.y; q.x = c.x + (shO[0] - W[0]) * 1000; q.y = c.z + (shO[1] - W[1]) * 1000; q.z = 1 / (WIDE * 1000); q.w = (O.dark || 0) * Math.min(1, Math.max(0, (y - .09) / .26)) * (1 - ctx.u.uNight.value * .4); };
  let lx = null, lz = 0; /** somebody who is suddenly somewhere else keeps the sky he had: the field of clouds moves along */
  const jump = () => { const c = ctx.camera.position; if (lx !== null && Math.hypot(c.x - lx, c.z - lz) > 70) { seed[0] -= (c.x - lx) / 1000; seed[1] -= (c.z - lz) / 1000; } lx = c.x; lz = c.z; };
  O.update = (dt, busy) => { jump(); if (!O.on || bad) return; try { setup(); const D = V.depth; if (slice < D) { for (let n = ctx.loading ? 12 : 6; n > 0 && slice < D; n--) { NU.uN.value.y = slice; draw(V, nm, slice++); } return; }
      if (key !== env.weather + ctx.season || now && !rush && now.D.dot(env.cloudD) < .985) { rush = !!now; begin(); } else if (!wip) { if (now && time() - t0 < (lv === LEVEL[1] ? 2.8 : 2.1)) { O.show(dt); return; } begin(); } // the weather or the hour jumps: hurry
      for (let n = !now ? 6 : rush ? 6 : busy ? 1 : 2; n > 0 && wip; n--) if (piece()) rush = false; O.show(dt); } catch (e) { bad = true; O.bad = true; console.warn('clouds', e); R.setRenderTarget(null); free(); } };
  return O;
}
