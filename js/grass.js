// grass.js - near-camera ground vegetation (lawn, meadow, wetland, forest floor, fallen leaves). Placement follows SPL cover classes, deterministic. See out/NOTES_tree-render.md
import { CLS, SEASONS, srgb } from './palette.js';
import { LK, GLK, vn } from './look.js';
import { eroU } from './erosion.js';
const AUTUMN = { 1: [.226, .188, .072], 2: [.186, .152, .060], 3: [.150, .142, .056], 4: [.205, .132, .044], 5: [.196, .108, .040], 6: [.152, .122, .050] }; // ferns and shrubs turn in the fall
const GREEN = { 0: [.096, .166, .050], 1: [.212, .200, .074], 2: [.146, .162, .058], 3: [.090, .165, .050], 4: [.088, .134, .044], 5: [.062, .100, .036], 6: [.082, .118, .042] }; // the new look, to go with GROUND in look.js
const REC = 12, CS = 8;                                 // instance floats, cell size (m)
//             lawn R, tall R, litter R, density
const QUAL = [[12, 24, 9, .4], [18, 34, 13, .65], [23, 46, 18, 1], [30, 58, 24, 1.25]];
// tint slots: 0 lawn 1 meadow 2 marsh 3 golf 4 fern 5 sapling 6 garden 7 litter
const TINT = {
  summer: [null, [.135, .150, .052], [.110, .128, .042], null, [.092, .135, .036], [.066, .100, .030], [.078, .115, .036], [.150, .102, .060]],
  fall: [null, null, null, null, [.250, .165, .055], [.200, .110, .034], [.140, .115, .042], [.235, .118, .046]],
  winter: [null, null, null, null, [.150, .100, .060], [.120, .095, .070], [.150, .115, .075], [.150, .105, .065]]
};
const VP = GLK + /* glsl */`
uniform sampler2D tEr; uniform vec4 uErU;
attribute vec4 iA, iB, iC; uniform vec3 uCamG, uTintG[8]; uniform float uTimeG, uSnowG, uWinG; uniform vec2 uWindG; uniform vec3 uRG;
varying vec4 vG; varying vec3 vCol, vNg; varying vec2 vFl;
void main() {
  float tl_=step(7.6,iB.z), cell=iB.z-8.*tl_, rnd=iB.w, flat_=step(6.5,cell); int ti=int(iC.z+.5);
  float R=iC.w<.5?uRG.x:iC.w<1.5?uRG.y:uRG.z; vec3 base=iA.xyz; float d=distance(base.xz,uCamG.xz);
  float e=R*(.5+.5*fract(rnd*17.3)); float s=1.-smoothstep(e*.82,e,d);
  // where rain has cut a gully (erosion.js) no leaves lie and little grows, and its sides are darker
  float eD=0.; vec2 eN=vec2(0.); if(uErU.w>.5&&covLook.y>.5&&uWinG<.5){ vec2 q=(base.xz-uErU.xy)*uErU.z; if(max(abs(q.x),abs(q.y))<.46){ vec4 er=textureLod(tEr,q+.5,1.); eD=er.b; eN=(er.rg-.5)*2.; s*=1.-(flat_>.5?1.:cell<1.5?.70:.85)*smoothstep(.10,.30,eD+(fract(rnd*5.71)-.5)*.16); } }
  float c=cos(iA.w), sn=sin(iA.w); vec3 p=position; vec3 transformed; float v=uv.y;
  if(flat_>.5){ vec2 q=vec2(p.x*c+p.z*sn,-p.x*sn+p.z*c)*iB.x*s; transformed=base+vec3(q.x,.012+.03*rnd+(iC.w>3.5||fract(iC.w)>.1?.055:0.)-(q.x*iC.x+q.y*iC.y),q.y); s*=1.-smoothstep(.2,.6,uSnowG); if(s<.01) transformed.y=-9e5; vNg=normalize(vec3(iC.x+eN.x*1.3,1.,iC.y+eN.y*1.3)); }
  else {
    float snowH=uSnowG*.12; float h=iB.y*s*(1.-uWinG*.15); if(cell<1.5||(cell>3.5&&cell<4.5)) h*=1.-smoothstep(.15,.7,uSnowG); if(cell>4.5&&cell<5.5) h*=1.-uWinG;
    if(h<.012) transformed=vec3(0.,-9e5,0.); else {
    vec3 q=vec3(p.x*c+p.z*sn,p.y,-p.x*sn+p.z*c); vec2 ln=vec2(normal.x*c+normal.z*sn,-normal.x*sn+normal.z*c)*normal.y*v*h; transformed=base+vec3(q.x*iB.x*mix(.6,1.,s),q.y*h-.01,q.z*iB.x*mix(.6,1.,s)); transformed.xz+=ln;
    transformed.y-=(q.x*iC.x+q.z*iC.y)*iB.x;
    float g=.5+.5*sin(uTimeG*.8+base.x*.16+base.z*.11); float w=(.25+.75*g+.25*sin(uTimeG*3.1+rnd*40.+base.x))*v*v*h; transformed.xz+=uWindG*w*.22; }
    vNg=normalize(vec3(iC.x,1.,iC.y)+(normal.x*vec3(c,0.,-sn)+normal.z*vec3(sn,0.,c))*(cell<1.5?.07:.22));
  }
  vec2 cuv=vec2(mod(cell,4.),floor(cell/4.)); float u=fract(rnd*9.7)>.5?uv.x:1.-uv.x;
  vG=vec4((cuv.x+mix(.004,.996,u))*.25, 1.-(cuv.y+1.-mix(.004,.996,v))*.5, v, flat_); vFl=vec2(rnd,iC.w>3.5?9.:iC.w>2.5?8.:tl_>.5?2.:cell);
  vec3 t=uTintG[ti]; { float lw=cell<1.5?.35:1.; vCol=t*mix(vec3(1.),(.86+.28*fract(rnd*5.3))*mix(vec3(.93,1.,1.05),vec3(1.10,1.0,.85),fract(rnd*3.1)),lw)*(1.-.20*smoothstep(.04,.50,eD)); }
`;
const FP = GLK + /* glsl */`
uniform sampler2D uGr; uniform float uFallG, uSnowG, uWinG, uA2CG; varying vec4 vG; varying vec3 vCol, vNg; varying vec2 vFl; float gLeaf;
`;
const RE = /* glsl */`
#include <lights_lambert_pars_fragment>
void RE_Direct_Gr( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
  float nl=saturate(dot(geometryNormal,directLight.direction)); float back=saturate(dot(-geometryViewDir,directLight.direction));
  reflectedLight.directDiffuse+=directLight.color*material.diffuseColor*(nl*.92+vec3(1.15,1.2,.6)*back*back*back*.6*gLeaf*(1.-vG.w))*RECIPROCAL_PI;
}
#undef RE_Direct
#define RE_Direct RE_Direct_Gr
`;
const hash = (a, b, c) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2246822519); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vnoise = (x, z, k) => { const i = Math.floor(x), j = Math.floor(z); let u = x - i, v = z - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return (hash(i, j, k) * (1 - u) + hash(i + 1, j, k) * u) * (1 - v) + (hash(i, j + 1, k) * (1 - u) + hash(i + 1, j + 1, k) * u) * v; };

export default async function create(ctx) {
  const { THREE } = ctx, attrs = ctx.renderer.getContext().getContextAttributes(), a2c = !!(ctx.msaa || (ctx.msaa === undefined && attrs && attrs.antialias));
  let q = ctx.quality ?? 2, Q = QUAL[q], season = ctx.season || 'summer';
  const u = {
    uCamG: { value: new THREE.Vector3() }, uTintG: { value: [...Array(8)].map(() => new THREE.Vector3()) }, uTimeG: ctx.u.uTime, uSnowG: ctx.u.uSnow, uFallG: ctx.u.uFall, uWindG: ctx.u.uWind, uWinG: { value: 0 },
    uRG: { value: new THREE.Vector3() }, uA2CG: { value: a2c ? 1 : 0 }, uGr: { value: null }, ...eroU
  };
  function applySeason(s) { season = s; u.uGr.value = ctx.tex(LK.x ? 'tex/trees_grass_n.webp' : 'tex/trees_grass.webp', { srgb: false, aniso: 4 }); const k = 4 + SEASONS.indexOf(s); u.uWinG.value = s === 'winter' ? 1 : 0; const T = TINT[s], map = [1, 2, 9, 12]; for (let i = 0; i < 8; i++) { const c = LK.x && s === 'fall' && AUTUMN[i] || LK.x && s !== 'winter' && GREEN[i] || T[i] || srgb(CLS[map[i]][k]).map((v, n) => T[i] || s === 'winter' ? v : v * [.82, .98, .84][n]); u.uTintG.value[i].set(...c); } }
  applySeason(season);
  const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }); mat.alphaToCoverage = a2c;
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VP.slice(0, VP.indexOf('void main() {'))).replace('void main() {', VP.slice(VP.indexOf('void main() {')))
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=vNg;').replace('#include <begin_vertex>', '');
    s.fragmentShader = '#define COV_LIT -9.\n#define COV_SH2 (covLook.x>.5)\n' + s.fragmentShader.replace('#include <common>', '#include <common>\n' + FP).replace('#include <lights_lambert_pars_fragment>', RE)
      .replace('#include <map_fragment>', /* glsl */`
  vec2 gdx=dFdx(vG.xy), gdy=dFdy(vG.xy); vec4 t; { vec2 px=vec2(4.,2.); vec2 g=vG.xy*px, f=fract(g); float in_=min(.3,.0025+max(length(gdx*vec2(2048.,1024.)),length(gdy*vec2(2048.,1024.)))/512.);
    t=textureGrad(uGr,(floor(g)+clamp(f,vec2(.002),vec2(1.-min(in_,.06),1.-in_)))/px,gdx,gdy); } vec3 pq=vec3(0.); float a=t.a*(vFl.y>7.5?step(.58,t.g):1.); float lwn=step(vFl.y,1.5)*(1.-step(.5,vG.w)),bld=1.,flo=0.; vec3 lbl=vec3(1.); if(lwn>.5){ float c=(fract(vG.x*4.)-.004)/.992*11.,k=fract(c)*2.-1.,x=c*8.,i=floor(x),r=fract(sin(i*12.99+floor(vFl.x*97.)*7.7)*43758.5),r2=fract(r*17.3),v=vG.z,H=(.40+.60*r)*(1.-.68*k*k),f=x-i-.5-(r2-.5)*.95*v*v,w=mix(.25,.44,smoothstep(.12,.50,length(vec2(gdx.x,gdy.x))*355.))*sqrt(max(0.,1.-v/H)); a=v<H?.42+(w-abs(f))*2.2:0.; bld=(.86+.24*r2)*(f>0.?1.07:.93); lbl=mix(vec3(1.),vec3(1.22,1.04,.72),step(.86,r2)); float fh=fract(r2*61.7+vFl.x*13.); if(fh>.988&&uWinG<.5){ vec2 q=vec2(fract(x)-.5,(v-.88)*6.5); float rd=length(q); float st=step(abs(q.x),.10)*step(v,.86); if(rd<.46||st>.5){ a=1.; flo=rd<.46?(fh>.995?2.:1.):0.; } } } if(vFl.y>8.5){ vec2 m=fract(vG.xy*vec2(4.,2.))-.5; float k=fract(vFl.x*13.7); vec2 hs=k<.42?vec2(.30,.42):k<.66?vec2(.47,.34):k<.86?vec2(.42,.33):vec2(.36,.27); m+=(vec2(sin(m.y*19.+vFl.x*9.),sin(m.x*17.+vFl.x*31.)))*(k>.86?.05:.008); vec2 dd=hs-abs(m); float tn=.5+.5*sin(m.x*23.+vFl.x*50.)*sin(m.y*19.+vFl.x*70.); dd-=vec2(.05,.07)*tn*step(.35,fract(vFl.x*5.3)); dd=min(dd,vec2(dd.x,dd.y)+.0); float cf=.62-abs(m.x*sign(sin(vFl.x*90.))+m.y*sign(cos(vFl.x*77.))); a=clamp(min(min(dd.x,dd.y),cf+.12*fract(vFl.x*3.7))*60.+.42,0.,1.); pq=vec3(1.,m); } { vec2 p=vG.xy*vec2(2048.,1024.); vec2 dx=dFdx(p),dy=dFdy(p); float l=.5*log2(max(dot(dx,dx),dot(dy,dy))+1e-6); float fn=covLook.x*step(3.5,vFl.y)*step(vFl.y,5.5); a*=1.+max(l,0.)*.28*(1.-lwn)*(1.-fn*.7); a-=fn*.10*smoothstep(1.,3.,l); }
  if(uA2CG>.5){ a=clamp((a-.42)/max(fwidth(a),.08)+.5,0.,1.); if(a<.03) discard; diffuseColor.a=a; } else if(a<.42) discard;
  float d=t.r*t.r*4.; gLeaf=1.-t.b*.6; vec3 col;
  if(pq.x>.5){ // paper, a newspaper, a flat box, a rag
    vec2 m=pq.yz; float k=fract(vFl.x*13.7); col=k<.42?vec3(.40,.375,.315):k<.66?vec3(.30,.285,.25):k<.86?vec3(.215,.150,.088):vec3(.095,.112,.125); col*=1.-.30*smoothstep(.10,.0,abs(m.x*.6+m.y*.8-.09))*step(.4,fract(vFl.x*8.1)); col=mix(col,vec3(.16,.13,.10),.45*smoothstep(.35,.75,t.r)); float tx=0.;
    if(k<.42) tx=step(.30,fract(m.y*21.))*step(abs(m.x),.23)*step(abs(m.y),.36)*step(.16,fract(sin(floor(m.y*21.)*7.1+vFl.x*40.)*43.7)-abs(m.x)*.5); else if(k<.66) tx=step(.34,fract(m.y*26.))*step(.10,fract(m.x*5.+.05))*step(abs(m.y),.40)*(1.-step(.10,m.y)*step(m.y,.34)*step(m.x,-.02)*.0); else if(k<.86) tx=1.5*(1.-smoothstep(.0,.012,abs(abs(m.x)-.21)));
    col*=1.-.42*tx*smoothstep(.02,.004,max(length(gdx),length(gdy))*4.); col*=.82+.30*fract(vFl.x*31.)+.25*(t.g-.5); gLeaf=.2;
  } else if(vG.w>.5){ // leaf litter: every leaf its own colour
    vec3 sm=mix(mix(vec3(.080,.055,.034),vec3(.170,.120,.072),t.g),mix(vec3(.078,.052,.033),vec3(.215,.150,.090),t.g*t.g),covLook.x);
    float lg=vFl.y>7.5?fract(t.g*7.3+vFl.x):t.g; vec3 fa=lg<.22?vec3(.225,.060,.036):lg<.45?vec3(.330,.135,.030):lg<.68?vec3(.360,.235,.050):lg<.86?vec3(.190,.105,.050):vec3(.140,.120,.040);
    float fresh=uFallG*step(.35,fract(vFl.x*7.9)); if(vFl.y>7.5) fresh=uFallG; col=mix(sm,mix(sm,fa,.85),fresh)*(.25+.8*d); gLeaf=.4;
  } else {
    vec3 dry=mix(vec3(.190,.150,.082),vec3(.235,.180,.100),max(uFallG,uWinG)); float dr=clamp(max(smoothstep(.25,.9,t.b),uWinG*.8)+uFallG*.25*step(1.5,vFl.y),0.,1.);
    vec3 g=vCol*mix(vec3(.86,.96,1.04),vec3(1.16,1.05,.86),t.g); if(vFl.y<1.5) dr*=mix(.28,1.,uWinG); col=mix(g,dry,dr)*(vFl.y<1.5?mix(.96,1.12,covLook.x)*bld*lbl:vec3(mix(.16,.22,covLook.x)+mix(.66,.80,covLook.x)*d));
    col*=mix(vFl.y<1.5?.80:.42,vFl.y<1.5?1.20:1.10,smoothstep(0.,vFl.y<1.5?.7:.55,vG.z)); // darker at the base
    if(covLook.x>.5&&vFl.y>3.5&&vFl.y<5.5) col*=mix(.42,1.20,smoothstep(.03,.52,length(vec2(fract(vG.x*4.)-.5,vG.z*.85)))); // deep shade in the heart of a fern or a shrub
    if(flo>.5) col=flo>1.5?vec3(.58,.58,.52):vec3(.66,.47,.030); // clover and dandelions
    col=mix(col,vec3(.74,.77,.82),uSnowG*.35*smoothstep(.4,.9,t.g)*step(1.5,vFl.y));
  }
  diffuseColor.rgb*=col;`)
      .replace('#include <normal_fragment_begin>', 'float faceDirection=1.; vec3 normal=normalize((viewMatrix*vec4(vNg,0.)).xyz); vec3 nonPerturbedNormal=normal;');
  };
  mat.customProgramCacheKey = () => 'covgrass' + a2c;
  // geometry: three leaning cards, and one flat quad
  function cards() {
    const p = [], n = [], uv = [], ix = [];
    for (let k = 0; k < 3; k++) {
      const a = k * Math.PI / 3 + .2, cx = Math.cos(a), cz = Math.sin(a), nx = -cz, nz = cx, o = (k - 1) * .16, l = [-.42, .10, .50][k], b = p.length / 3;
      for (const [s, t] of [[-.5, 0], [.5, 0], [-.5, 1], [.5, 1]]) { p.push(cx * s + nx * o, t, cz * s + nz * o); n.push(nx, l, nz); uv.push(s + .5, t); }
      ix.push(b, b + 1, b + 2, b + 2, b + 1, b + 3);
    }
    return { p, n, uv, ix };
  }
  // low grass: many short cards scattered over the patch, so no straight rows show
  function turf() {
    const p = [], n = [], uv = [], ix = [], R = i => hash(i, 77, 5);
    for (let k = 0; k < 11; k++) {
      const a = R(k) * 6.283, cx = Math.cos(a), cz = Math.sin(a), nx = -cz, nz = cx, w = .070 + .045 * R(k + 20), ox = (k % 3 - 1) * .34 + (R(k + 40) - .5) * .3, oz = ((k / 3 | 0) - 1) * .34 + (R(k + 60) - .5) * .3, l = (R(k + 100) - .35) * .8, t1 = .75 + .3 * R(k + 120), b = p.length / 3;
      for (const [s, t] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) { const f = w * (t ? 1.7 : .85); p.push(ox + cx * s * f, t * t1, oz + cz * s * f); n.push(nx, l, nz); uv.push((k + .5 + s * .499) / 11, t); }
      ix.push(b, b + 1, b + 2, b + 2, b + 1, b + 3);
    }
    return { p, n, uv, ix };
  }
  const root = new THREE.Group(); root.name = 'grass'; ctx.scene.add(root);
  function pool(G) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(G.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(G.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(G.uv, 2)); g.setIndex(G.ix);
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.receiveShadow = true; m.castShadow = false; m.visible = false; root.add(m); const P = { g, m, a: null, cap: 0, n: 0, tri: G.ix.length / 3 }; grow(P, 2048); return P;
  }
  function grow(P, cap) { const a = new Float32Array(cap * REC); if (P.a) { a.set(P.a); P.g.dispose(); } P.a = a; P.cap = cap; P.ib = new THREE.InstancedInterleavedBuffer(a, REC, 1); P.ib.setUsage(THREE.DynamicDrawUsage); delete P.g._maxInstanceCount;['iA', 'iB', 'iC'].forEach((k, i) => P.g.setAttribute(k, new THREE.InterleavedBufferAttribute(P.ib, 4, i * 4))); }
  const up = pool(cards()), lawn = pool(turf()), flat = pool({ p: [-.5, 0, -.5, .5, 0, -.5, -.5, 0, .5, .5, 0, .5], n: [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], uv: [0, 0, 1, 0, 0, 1, 1, 1], ix: [0, 2, 1, 1, 2, 3] });

  const tiles = new Map(), cells = new Map(); let dirty = true;
  const key = (i, j) => i + '_' + j;
  function clsAt(x, z) { const i = Math.floor((x + 7680) / 512), j = Math.floor((z + 7168) / 512), T = tiles.get(key(i, j)); if (!T) return 255; return (LK.x && T.t.nc || T.c)[Math.min(511, Math.floor(z + 7168 - j * 512)) * 512 + Math.min(511, Math.floor(x + 7680 - i * 512))]; }
  const HARD = c => c === 4 || c === 10 || c === 13 || c === 8 || c === 5;
  const tmp = new Float32Array(REC * 4096);
  /** plants of one 8 m cell: Float32 records, uprights first. x,z relative to the cell corner */
  function gen(ci, cj) {
    const X0 = ci * CS, Z0 = cj * CS; let nu = 0; const fl = [], tl = []; let any = false;
    const dens = Q[3];
    const add = (x, z, w, h, cell, rnd, tint, rad, isFlat) => {
      const y = ctx.height(X0 + x, Z0 + z); if (y == null || y !== y) return; const hx = ctx.height(X0 + x + .7, Z0 + z), hz = ctx.height(X0 + x, Z0 + z + .7);
      const gx = hx == null ? 0 : (y - hx) / .7, gz = hz == null ? 0 : (y - hz) / .7; const r = [x, y, z, rnd * 40.7 % 6.2831, w, h, cell, rnd, Math.max(-1, Math.min(1, gx)), Math.max(-1, Math.min(1, gz)), tint, rad];
      if (isFlat) fl.push(r); else if (cell > 1.5) tl.push(r); else if (nu < 4096) { tmp.set(r, nu++ * REC); }
    };
    const N = Math.round(CS / .36 * Math.sqrt(dens)), st = CS / N;
    for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) {
      const k = (ci * 131 + a) | 0, l = (cj * 137 + b) | 0, r1 = hash(k, l, 1 + ci), r2 = hash(k, l, 2 + cj), r3 = hash(k, l, 3 + ci), r4 = hash(k, l, 4 + cj), x = (a + r1) * st, z = (b + r2) * st, wx = X0 + x, wz = Z0 + z, c = clsAt(wx, wz);
      if (c === 255) continue; any = true; if (LK.x && (c === 4 || c === 10) && season !== 'winter') { // paper on the pavement, a tuft where it ends
        const g = vn(wx * .11, wz * .11); if (LK.y > .5 && r3 < (g > .58 ? .011 : .002)) { add(x, z, .16 + .13 * r4, 0, 7, r4, 7, 4, true); continue; }
        if (r3 < .05 && (!HARD(clsAt(wx + 1.1, wz)) || !HARD(clsAt(wx - 1.1, wz)) || !HARD(clsAt(wx, wz + 1.1)) || !HARD(clsAt(wx, wz - 1.1)))) add(x, z, .16 + .20 * r4, .09 + .10 * r4 * r4, 2, r4, 0, 0); continue; }
      if (HARD(c) || c === 6 || c === 7) continue;
      const e = .42; if (HARD(clsAt(wx + e, wz)) || HARD(clsAt(wx - e, wz)) || HARD(clsAt(wx, wz + e)) || HARD(clsAt(wx, wz - e))) continue;
      const verge = (c === 1 || c === 0 || c === 2 || c === 14) && (clsAt(wx + 1.7, wz) === 4 || clsAt(wx - 1.7, wz) === 4 || clsAt(wx, wz + 1.7) === 4 || clsAt(wx, wz - 1.7) === 4);
      const nz = vnoise(wx * .13, wz * .13, 11), n2 = vnoise(wx * .45, wz * .45, 12);
      if (c === 1 || c === 12) { const golf = c === 12, wd = vnoise(wx * .075, wz * .075, 21), wild = Math.max(0, Math.min(1, (wd - .30) / .42)), lg = (.075 + .060 * r3 + .045 * n2) * (1 + 1.45 * wild); // nobody has mowed since spring: short where it was dry, knee-high in places
        if (!golf) { const wall = clsAt(wx + 1.15, wz) === 13 || clsAt(wx - 1.15, wz) === 13 || clsAt(wx, wz + 1.15) === 13 || clsAt(wx, wz - 1.15) === 13; if (wall && r2 < .46) add(x, z, .40 + .30 * r4, .26 + .52 * r4 * r4, r4 < .26 ? 3 : r4 < .6 ? 9 : 2, r4, r2 < .2 ? 1 : 0, 1); else if (r2 > .994 - .17 * wild * wild * (n2 > .42 ? 1 : .2)) add(x, z, .30 + .22 * r4, .24 + .34 * r4, r4 < .3 ? 9 : r4 > .93 ? 3 : 2, r4, r3 < .28 ? 1 : 0, r4 > .8 ? 1 : 0); else if (verge && r2 > .84) add(x, z, .30 + .2 * r4, .20 + .26 * r4, 2, r4, 1, 1); }
        add(x, z, .5 + .22 * r4, (golf ? .035 : verge ? lg * 1.25 : lg), r3 * 7.7 % 1 < .22 + .3 * (n2 > .6) && !golf ? 1 : 0, r4, golf ? 3 : 0, 0); if (r3 < .13 && !golf) add(x, z, .8, 0, 7, r2, 7, 3, true); }
      else if (c === 2 && LK.x) { // a field: tall grass in clumps with short grass between
        const full = LK.y > .5, cl = vn(wx * .55, wz * .55), hh = .30 + .42 * nz + .22 * cl, k1 = full ? .60 : .34; if (cl < .16) { if (r3 < .2) add(x, z, .34, .12 + .1 * r4, 2, r4, 0, 1); }
        else if (r3 < k1) add(x, z, .62 + .34 * r4, hh * (.72 + .5 * r4), r4 < .22 ? 9 : 8, r4, r2 < .72 ? 1 : 0, 1);
        else if (r3 < k1 + (full ? .16 : .09)) add(x, z, .62 + .3 * r4, hh * (1.15 + .55 * r4), nz > .5 && r4 < .4 ? 3 : 2, r4, 1, 1);
        else if (r3 < k1 + .24) add(x, z, .42, .15 + .13 * r4, 2, r4, 0, 0); }
      else if (c === 2) { if (r3 < .34) add(x, z, .75 + .3 * r4, (verge ? .35 : .5) + .45 * nz + .22 * r4, nz > .55 && r4 < .35 ? 3 : 2, r4, 1, 1); else add(x, z, .55, .16 + .2 * r4, 0, r4, 1, 0); }
      else if (c === 3) { if (r3 < .3) add(x, z, .5, .12 + .12 * r4, 0, r4, 1, 0); }
      else if (c === 9) { if (r3 < .46) add(x, z, .8 + .3 * r4, nz > .5 ? 1.15 + .6 * r4 : .6 + .5 * r4, nz > .5 ? 6 : 2, r4, 2, 1); else if (r3 < .75) add(x, z, .6, .3 + .3 * r4, 0, r4, 2, 0); }
      else if (c === 14) { if (r3 < .20) add(x, z, .8, .5 + .5 * r4, r4 < .45 ? 3 : 2, r4, 1, 1); else if (r3 < .26) add(x, z, .8 + .6 * r4, .7 + .8 * r4, 5, r4, 5, 1); else if (r3 < .55) add(x, z, .55, .2 + .2 * r4, 0, r4, 1, 0); }
      else if (c === 15) { if (r3 < .16) add(x, z, .5 + .2 * r4, .3 + .35 * r4, r4 < .5 ? 5 : 3, r4, 6, 1); }
      else if (c === 0 || c === 11) {
        const con = c === 11;
        if (r3 < (con ? .08 : .34)) add(x, z, .75 + .5 * r4, 0, 7, r4, 7, 2, true);
        if (nz > (con ? .74 : .62) && r3 > .80) add(x, z, .75 + .35 * r4, .36 + .28 * r4, 4, r4, 4, 1);
        else if (r3 > (con ? .996 : .985)) add(x, z, .8 + .7 * r4, .5 + 1.0 * r4, 5, r4, 5, 1);
        else if (verge && r3 > .45) add(x, z, .6, .16 + .22 * r4, 0, r4, 1, 0);
        else if (!con && r3 > .955 && n2 > .5) add(x, z, .5, .15 + .15 * r4, 0, r4, 1, 0);
      }
    }
    const nl = nu, nt = tl.length; nu += nt; const m = fl.length, D = new Float32Array((nu + m) * REC); D.set(tmp.subarray(0, nl * REC)); for (let i = 0; i < nt; i++) D.set(tl[i], (nl + i) * REC); for (let i = 0; i < m; i++) D.set(fl[i], (nu + i) * REC);
    let y0 = 1e9, y1 = -1e9; for (let i = 0; i < nu + m; i++) { const y = D[i * REC + 1]; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    return { D, nl, nu, nf: m, y: nu + m ? (y0 + y1) / 2 : 0, r: nu + m ? (y1 - y0) / 2 + 7 : 7, any, use: 0 };
  }
  const fr = new THREE.Frustum(), M4 = new THREE.Matrix4(), S = new THREE.Sphere(), last = { x: 1e9, z: 0, y: 0, fx: 0, fz: 0, fy: 0 }, dir = new THREE.Vector3(); let tick = 0;
  const stats = { up: 0, flat: 0, tris: 0, cells: 0 };
  function update(dt, cp) {
    const cam = ctx.camera, p = cam.position; tick++; { const k = LK.x && !LK.y ? .72 : 1; u.uRG.value.set(Q[0] * k, Q[1] * k, Q[2] * k); } cam.getWorldDirection(dir);
    const g0 = ctx.height(p.x, p.z), alt = g0 == null ? 0 : p.y - g0; root.visible = alt < 40 && tiles.size > 0; if (!root.visible) return;
    if (!dirty && Math.hypot(p.x - last.x, p.z - last.z) < 1.5 && dir.x * last.fx + dir.y * last.fy + dir.z * last.fz > .992) { u.uCamG.value.set(p.x - root.position.x, p.y, p.z - root.position.z); return; }
    dirty = false; last.x = p.x; last.z = p.z; last.fx = dir.x; last.fy = dir.y; last.fz = dir.z;
    const ox = Math.round(p.x / 32) * 32, oz = Math.round(p.z / 32) * 32; root.position.set(ox, 0, oz); u.uCamG.value.set(p.x - ox, p.y, p.z - oz);
    cam.updateMatrixWorld(); M4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); fr.setFromProjectionMatrix(M4);
    const R = Math.max(Q[0], Q[1]) * (LK.x && !LK.y ? .72 : 1), c0 = Math.floor((p.x - R) / CS), c1 = Math.floor((p.x + R) / CS), d0 = Math.floor((p.z - R) / CS), d1 = Math.floor((p.z + R) / CS); up.n = lawn.n = flat.n = 0; let made = 0; const budget = ctx.loading || cells.size < 4 ? 999 : 5; stats.cells = 0;
    for (let ring = 0; ring <= Math.ceil(R / CS); ring++) for (let j = d0; j <= d1; j++) for (let i = c0; i <= c1; i++) {
      const pi = Math.floor(p.x / CS), pj = Math.floor(p.z / CS); if (Math.max(Math.abs(i - pi), Math.abs(j - pj)) !== ring) continue;
      const mx = (i + .5) * CS, mz = (j + .5) * CS, d = Math.hypot(mx - p.x, mz - p.z) - 5.7; if (d > R) continue;
      const k = i * 65536 + j; let C = cells.get(k); S.center.set(mx, C ? C.y : (g0 ?? p.y), mz); S.radius = (C ? C.r : 9) + 3; if (ring > 1 && !fr.intersectsSphere(S)) continue;
      if (!C) { if (made >= budget) { dirty = true; continue; } C = gen(i, j); made++; if (!C.any) continue; cells.set(k, C); if (cells.size > 420) { let ok = null, ot = 1e9; for (const [kk, c] of cells) if (c.use < ot) { ot = c.use; ok = kk; } cells.delete(ok); } }
      C.use = tick; stats.cells++; const D = C.D, dx = i * CS - ox, dz = j * CS - oz;
      const n = C.nu, far = d > Q[0]; let a, o;
      for (let g = 0; g < 2; g++) { const P = g ? up : lawn, q0 = g ? C.nl : 0, q1 = g ? n : C.nl; while (P.n + q1 - q0 > P.cap) grow(P, P.cap * 2); a = P.a; o = P.n * REC; for (let q = q0; q < q1; q++) { const s = q * REC; if (far && D[s + 11] < .5) continue; for (let e = 0; e < REC; e++) a[o + e] = D[s + e]; a[o] += dx; a[o + 2] += dz; o += REC; } P.n = o / REC; }
      if (d < Q[2] && !(u.uWinG.value && ctx.u.uSnow.value > .5)) { const f = C.nf; while (flat.n + f > flat.cap) grow(flat, flat.cap * 2); a = flat.a; o = flat.n * REC; for (let q = 0; q < f; q++) { const s = (n + q) * REC; if (D[s + 11] === 3 && season !== 'fall') continue; for (let e = 0; e < REC; e++) a[o + e] = D[s + e]; a[o] += dx; a[o + 2] += dz; o += REC; } flat.n = o / REC; }
    }
    for (const P of [up, lawn, flat]) { P.m.visible = P.n > 0; P.g.instanceCount = P.n; if (P.n) { P.ib.clearUpdateRanges(); P.ib.addUpdateRange(0, P.n * REC); P.ib.needsUpdate = true; } }
    stats.up = up.n; stats.lawn = lawn.n; stats.flat = flat.n; stats.tris = up.n * up.tri + lawn.n * lawn.tri + flat.n * flat.tri;
  }
  return {
    addTile(t) { const s = t.sec && t.sec.SPL; if (!s || s.len < 262144) return; const T = { c: new Uint8Array(s.buf, s.off, 262144), t }; tiles.set(key(t.i, t.j), T); drop(t.i, t.j, 1); dirty = true; },
    removeTile(t) { tiles.delete(key(t.i, t.j)); drop(t.i, t.j, 1); dirty = true; },
    /** the ground cover of a tile has changed */
    retile(t) { drop(t.i, t.j, 1); dirty = true; },
    update, stats, material: mat,
    setQuality(v) { q = Math.max(0, Math.min(3, v | 0)); const dn = QUAL[q][3] !== Q[3]; Q = QUAL[q]; if (dn) cells.clear(); dirty = true; },
    setSeason(s) { applySeason(s); dirty = true; },
    invalidate() { cells.clear(); dirty = true; },
    setLook() { applySeason(season); cells.clear(); dirty = true; },
    dispose() { ctx.scene.remove(root); for (const P of [up, lawn, flat]) P.g.dispose(); mat.dispose(); cells.clear(); tiles.clear(); }
  };
  function drop(i, j, m) { const a = (-7680 + 512 * i) / CS - m, b = (-7168 + 512 * j) / CS - m, n = 512 / CS + 2 * m; for (const k of [...cells.keys()]) { const cj = ((k % 65536) + 65536 + 32768) % 65536 - 32768, ci = (k - cj) / 65536; if (ci >= a && ci < a + n && cj >= b && cj < b + n) cells.delete(k); } }
}
