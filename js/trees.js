// trees.js - woods, street and yard trees of Coventry (section TRE). See out/NOTES_tree-render.md
// near + mid: instanced real geometry (bark tubes + leaf boughs); far: lit camera-facing impostors; own shadow proxies.
import { lookU, GLK } from './look.js';
import { SLIM } from './lean.js';
const NV = 16, REC = 12;
const KIND_VARS = [[0, 1], [2, 3], [4, 5], [6, 7], [8, 9], [10], [11, 12], [13], [14]];
//            near  mid  shadow  budget(tris, main view)  far(m)
const QUAL = SLIM ? [[18, 60, 50, 260e3, 1500], [30, 95, 70, 520e3, 1700], [46, 140, 95, 950e3, 1700], [75, 230, 140, 1900e3, 2000]] : [[18, 70, 60, 300e3, 2400], [34, 125, 90, 700e3, 2400], [60, 200, 130, 1500e3, 2400], [85, 280, 175, 2600e3, 2400]];
const DISTK = [1, 1, 1, 1, 1, .75, .5, .75, 1];         // per kind: lod distance factor
const BMIN = [.14, .14, .16, .12, .03, .02, .1, .2, .1], BMAX = [.72, .74, .74, .8, .5, .1, .3, .5, .6];
const HMIN = .6;

export const COMMON = /* glsl */`
uniform vec4 uVar[${NV}]; // H, R, crown base, kind
uniform vec3 uCam; uniform float uBare, uTimeT, uFallT, uSnowT, uShadeFar; uniform vec2 uWindT;
float h11(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
uniform vec4 covLook;
vec3 leafSummer(int k, float a){
  vec3 c = k==0?vec3(.054,.088,.026): k==1?vec3(.058,.098,.028): k==2?vec3(.082,.124,.036): k==3?vec3(.050,.080,.040):
           k==4?vec3(.036,.060,.027): k==5?vec3(.052,.074,.034): k==6?vec3(.066,.104,.032): vec3(.070,.108,.036);
  float b=h11(a*91.7+3.1), g=h11(a*37.3+7.7);
  c *= .80+.42*b; c*=mix(vec3(.90,1.0,1.06), vec3(1.16,1.02,.82), g);
  if(covLook.x>.5){ float l=dot(c,vec3(.3,.6,.1)); c=mix(vec3(l),c,.90)*vec3(.88,1.0,1.22); } // full summer green
  return c;
}
// two colours per tree: most leaves / the leaves that turn differently
void leafFall(int k, float a, out vec3 c1, out vec3 c2){
  float p=h11(a*53.9+1.7), b=.82+.36*h11(a*17.1+9.); 
  vec3 grn=vec3(.105,.115,.030);
  if(k==0){ if(p<.42){c1=vec3(.170,.078,.032);c2=vec3(.215,.115,.040);} else if(p<.68){c1=vec3(.150,.100,.036);c2=vec3(.105,.100,.032);} else if(p<.86){c1=vec3(.165,.042,.024);c2=vec3(.200,.085,.030);} else {c1=vec3(.215,.135,.036);c2=vec3(.140,.105,.034);} }
  else if(k==1){ if(p<.27){c1=vec3(.215,.056,.034);c2=vec3(.285,.110,.034);} else if(p<.52){c1=vec3(.300,.128,.034);c2=vec3(.290,.170,.040);} else if(p<.82){c1=vec3(.310,.205,.046);c2=vec3(.215,.175,.042);} else {c1=vec3(.145,.135,.034);c2=vec3(.290,.170,.032);} }
  else if(k==2){ c1=p<.75?vec3(.370,.250,.040):vec3(.250,.200,.044); c2=vec3(.210,.190,.044); }
  else if(k==6){ if(p<.3){c1=vec3(.155,.052,.038);c2=vec3(.170,.088,.038);} else if(p<.65){c1=vec3(.230,.150,.036);c2=vec3(.130,.120,.034);} else {c1=vec3(.120,.110,.034);c2=vec3(.160,.095,.036);} }
  else if(k==7){ c1=p<.5?vec3(.230,.095,.030):vec3(.230,.150,.036); c2=vec3(.130,.115,.034); }
  else { c1=leafSummer(k,a)*vec3(1.08,1.,.9); c2=k==3?vec3(.150,.110,.040):c1; b=1.; }
  c1*=b; c2*=b;
}
vec3 woodCol(int k){ return k==2?vec3(.36,.345,.315): k==3?vec3(.105,.090,.074): k==0?vec3(.135,.118,.098): k==8?vec3(.21,.20,.185): k==5?vec3(.16,.12,.09): vec3(.165,.148,.128); }
bool isDecid(int k){ return k<3||k==6||k==7; }
`;
const VPARS = COMMON + /* glsl */`
attribute vec4 aP, aA, aB, aN; attribute vec2 aU;
#ifndef BAKE
attribute vec4 iA, iB, iC;
#else
uniform vec4 iA, iB, iC;
#endif
varying vec4 vT;      // uv, isBark, ao
varying vec3 vNw; varying vec3 vL1, vL2, vWd; varying vec4 vX; // canopy occlusion, fade code, rnd, dist
vec3 tPos, tNor;
void treeVertex(){
  int vi=int(iC.w+.5); vec4 va=uVar[vi]; int kind=int(va.w+.5);
  vec3 P=aP.xyz*2.; float h=iB.x, r=iB.y, b=iB.z, hs=iB.w, bc=va.z;
  float y=P.y<0.?P.y: P.y<bc? P.y*b/bc : b+(P.y-bc)*(1.-b)/(1.-bc);
  // the trunk below the crown stretches with b; boughs that hang below the crown base keep their own droop
  if(P.y<bc){ float kc=min(b/bc,(1.-b)/(1.-bc)), y2=b-(bc-P.y)*kc; float w=abs(aB.w)>=.004?1.:(kind==2||kind==6?0.:smoothstep(.12,.3,length(P.xz))); y=mix(y,y2,w); }
  float hk=h/va.x, rk=r/va.y;
  vec3 L=vec3(P.x*r, y*h, P.z*r);
  float cy=cos(iA.w), sy=sin(iA.w);
  #define YAW(v) vec3((v).x*cy+(v).z*sy,(v).y,-(v).x*sy+(v).z*cy)
  vec3 anchor=YAW(L)+iA.xyz;
  float bark=abs(aB.w)<.004?1.:0.;
  vec3 A=YAW(aA.xyz); float al=aA.w*aA.w*3., bw=sign(aB.w)*aB.w*aB.w*3.;
  vec3 N=normalize(YAW(aN.xyz));
  vec3 off;
  if(bark>.5){
    off=A*al*clamp(sqrt(hk*rk),.3,1.7);
    float v=aU.y*16.; vT=vec4(aU.x, v, 1., aN.w);
    #ifdef NEARLOD
    if(P.y>.004) anchor.y+=0.;
    #endif
  } else {
    float k=clamp(pow(hk*rk,.42),.42,1.5);
    A=normalize(A); vec3 S=normalize(YAW(aB.xyz)); vec3 V=normalize(uCam-anchor);
    vec3 F=cross(A,V); float fl=length(F); F=fl>.05?F/fl:S; F*=dot(F,S)<0.?-1.:1.;
    S=normalize(mix(S,F,.55));
    off=(A*al+S*bw)*k;
    float cell=floor(aU.x*64.+.5); float twig=0.; if(uBare>.5&&isDecid(kind)){ cell = kind==2?12.:11.; twig=.3; if(fract(aU.y*57.7)>.36) k=0.; }
    vec2 c=vec2(bw>0.?1.:0., al>.001?1.:0.);
    if(fract(aU.y*7.)>.5) c.x=1.-c.x;
    c=mix(vec2(.004),vec2(.996),c);
    vec2 o; float s;
    if(cell<15.5){ s=.25; o=vec2(mod(cell,4.),floor(cell/4.)); }
    else { s=.125; cell-=16.; o=vec2(4.+mod(cell,4.),6.+floor(cell/4.)); }
    vT=vec4((o.x+c.x)*s, 1.-(o.y+1.-c.y)*s, twig, aN.w);
  }
  // wind
  float wl=min(length(uWindT),1.6);
  if(wl>.001){
    float ph=hs*40., fx=aP.w; float t=uTimeT;
    float g=.55+.45*sin(t*.37+anchor.x*.03+anchor.z*.02);
    float sw=(.35*g+.35*sin(t*(1.05+.5*hs)+ph)*g+.12*sin(t*2.3+ph*2.+fx*4.))*fx*fx*h*.022;
    off.xz+=uWindT*sw;
    if(bark<.5){ float q=aU.y*90.+ph; off+=vec3(sin(t*2.7+q),.7*sin(t*3.3+q*1.7),cos(t*2.9+q*1.3))*(.010+.03*g)*wl*al*.6; }
  }
  tPos=anchor+off; tNor=N; vNw=N;
  float rnd=bark>.5?.5:aU.y, dcam=distance(tPos,uCam);
  vec3 s1=leafSummer(kind,hs), f1,f2; leafFall(kind,hs,f1,f2);
  float ft=uFallT; if(!isDecid(kind)) ft*=.8;
  ft=clamp(ft*1.25-.25*fract(hs*7.13)+(rnd-.5)*.12*ft,0.,1.);
  float rb=.78+.44*fract(rnd*3.7);
  #if !defined(NEARLOD)
  rb=mix(1.,rb,.55);
  #endif
  vL1=mix(s1,f1,ft)*rb; vL2=mix(s1*vec3(1.22,1.10,.8),f2,ft)*rb;
  vWd=woodCol(kind);
  float top=iC.y*h; float occ=iC.x*smoothstep(0.,.8,(top-(tPos.y-iA.y))/max(top,1.));
  float fd=iC.z; // leaf boughs dissolve one by one between levels of detail, bark by dither
  if(bark<.5){ float q=fract(rnd*7.31+.13); if(fd>=0.? q>fd : q<-fd) tPos=vec3(0.,-9e5,0.); fd=1.; }
  vX.z=bark>.5?(kind==8?2.:0.):rnd; vX.w=dcam; vX.x=occ; vX.y=fd;
}
`;
const FPARS = GLK + /* glsl */`
uniform sampler2D uLeaf, uBarkT, uBarkN; uniform float uBare, uSnowT, uFallT, uShadeFar, uA2C; uniform vec3 uSunC;
varying vec4 vT; varying vec3 vNw, vL1, vL2, vWd; varying vec4 vX;
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
bool fadeOut(float f){ float n=ign(gl_FragCoord.xy); return f>=0.? n>=f : n<-f; } // f>=0 keep n<f ; f<0 keep n>=-f
float gLeaf, gAO, gOcc, gVar;
// bare twigs: true coverage through noise instead of a hard cut, so crowns stay see-through
bool twigOut(vec2 uv, float a){ vec2 p=uv*2048.; vec2 dx=dFdx(p), dy=dFdy(p); float l=.5*log2(max(dot(dx,dx),dot(dy,dy))+1e-6); float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233))+vX.z*61.7)*43758.547); return a<mix(.42/(1.+max(l,0.)*.4),.05+.85*n,clamp((l-1.1)*.6,0.,1.)); }
// the new look: thin twigs cover part of a pixel instead of being there or not. Up close they are cut out sharply; the grain only blends between the four steps of coverage
float twigCover(vec2 uv, float a){ vec2 p=uv*2048.; vec2 dx=dFdx(p), dy=dFdy(p); float l=.5*log2(max(dot(dx,dx),dot(dy,dy))+1e-6); float s=clamp((a-.40)/max(fwidth(a),.10)+.5,0.,1.); return mix(s,min(a*1.5,.80),clamp((l-.6)*.55,0.,1.))+(ign(gl_FragCoord.xy+vX.z*37.)-.5)*min(.24,a*1.6); }
float leafAlpha(vec2 uv, float a){ vec2 p=uv*2048.; vec2 dx=dFdx(p), dy=dFdy(p); float l=.5*log2(max(dot(dx,dx),dot(dy,dy))+1e-6); return a*(1.+max(l,0.)*.24); }
`;
// wrap + translucency on top of Lambert
const RE = /* glsl */`
#include <lights_lambert_pars_fragment>
void RE_Direct_Tree( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
  float nl=dot(geometryNormal,directLight.direction), gl=gLeaf*(1.-.9*covLook.x);
  float q0=saturate((nl+.42)/1.42), w=mix(mix(saturate(nl),smoothstep(.02,.22,nl)*.9,.6), .26*smoothstep(.10,.30,q0)+.62*smoothstep(.40,.56,q0)+.16*smoothstep(.72,.86,q0), gl); w=mix(w,q0*q0*1.04,gLeaf*covLook.x);
  float back=saturate(dot(-geometryViewDir,directLight.direction));
  vec3 tr=material.diffuseColor*vec3(1.35,1.42,.62)*(.30*saturate(.35-nl)+.95*back*back*back)*gLeaf*(1.-uSnowT*.6);
  float ao=mix(.42,1.,gAO);
  // the waxy skin of a leaf: it glances white where the sun, the leaf and the eye line up
  float sh=0.; if(covLook.y>.5&&nl>0.){ vec3 hv=directLight.direction+geometryViewDir; float hh=max(dot(hv,hv),1e-4), nh=max(dot(geometryNormal,hv),0.), q=1.-.955*nh*nh/hh, f=1.-sqrt(hh)*.5; sh=.0143/(q*q)*(.04+.96*f*f*f*f*f)*gLeaf*(.25+1.5*gVar*gVar)*(1.-.6*uSnowT); }
  reflectedLight.directDiffuse += directLight.color*((w*material.diffuseColor+tr*.75)*RECIPROCAL_PI+min(sh,.30)*.55)*ao*mix(1.,.24,gOcc*smoothstep(uShadeFar*.55,uShadeFar*.95,vX.w));
}
#undef RE_Direct
#define RE_Direct RE_Direct_Tree
`;
const AO = /* glsl */`
{ float o=gOcc; reflectedLight.indirectDiffuse *= mix(.55,1.08,gAO)*mix(1.,.62,o)*mix(vec3(1.),vec3(.94,1.05,.80),o*gLeaf*(1.-uBare));
  // light scattered through and between the leaves
  reflectedLight.indirectDiffuse += diffuseColor.rgb*uSunC*RECIPROCAL_PI*mix(vec3(.05),vec3(.105,.115,.065),gLeaf)*(.35+.65*gAO)*(1.-.45*o); }
`;
const SNOWF = /* glsl */`
vec3 snowMix(vec3 c, vec3 nw, float leaf, float v){
  if(uSnowT<.004) return c;
  float s=mix(smoothstep(.45,.8,nw.y+(v-.5)*.3), smoothstep(.30,1.05,nw.y+(v-.5)*1.1), leaf);
  return mix(c, vec3(.74,.77,.82), clamp(s*uSnowT*mix(.85,.40,leaf),0.,1.));
}
// the new look: snow lies on the upper side of a bough, thick on the raised needles, and the hollows stay dark green
vec3 snowBough(vec3 c, vec3 nw, float d){ if(uSnowT<.004) return c; float s=smoothstep(.70,1.30,nw.y*.72+d*.62); return mix(c,vec3(.70,.74,.81)*(.72+.40*d),s*uSnowT*.88); }
`;
function patchVertex(s) {
  return s.replace('#include <common>', '#include <common>\n' + VPARS)
    .replace('void main() {', 'void main() {\n treeVertex();')
    .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=tNor;')
    .replace('#include <begin_vertex>', 'vec3 transformed=tPos;');
}

async function gunzip(b) { const u = new Uint8Array(b, 0, 2); return u[0] === 31 && u[1] === 139 ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b; }

export default async function create(ctx) {
  const { THREE } = ctx, B = (ctx.base || '') + 'tex/';
  const [meta, bin] = await Promise.all([fetch(B + 'trees_model.json').then(r => r.json()), fetch(B + 'trees_model.bin').then(r => r.arrayBuffer()).then(gunzip)]);
  const M = meta.v, F = meta.far;
  const tex = (f, o) => { const t = ctx.tex ? ctx.tex('tex/' + f, o) : new THREE.TextureLoader().load(B + f); if (!ctx.tex) { t.colorSpace = o.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; if (o.repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = o.aniso || 1; } return t; };
  const attrs = ctx.renderer.getContext().getContextAttributes(), a2c = !!(ctx.msaa || (ctx.msaa === undefined && attrs && attrs.antialias));
  const u = {
    uVar: { value: M.map(m => new THREE.Vector4(m.H, m.R, m.bc, m.kind)) }, uCam: { value: new THREE.Vector3() }, uCamT: { value: new THREE.Vector3() },
    uTimeT: ctx.u.uTime, uFallT: ctx.u.uFall, uSnowT: ctx.u.uSnow, uWindT: ctx.u.uWind, uBare: { value: 0 }, uShadeFar: { value: 100 }, uA2C: { value: a2c ? 1 : 0 }, uSunC: ctx.u.uSunCol, ...lookU,
    uLeaf: { value: tex('trees_leaf.webp', { srgb: false, aniso: 4 }) }, uBarkT: { value: tex('trees_bark.webp', { srgb: true, repeat: true, aniso: 4 }) }, uBarkN: { value: tex('trees_barkn.webp', { srgb: false, repeat: true, aniso: 2 }) },
    uFarA: { value: null }, uFarN: { value: null }, uMid: { value: 140 }, uFarEnd: { value: 1500 },
    uLo: { value: F.v.map(f => new THREE.Vector4(f.lo[0] / F.w, f.lo[1] / F.h, f.lo[2] / F.w, f.lo[3] / F.h)) }, uHi: { value: F.v.map(f => new THREE.Vector4(f.hi[0] / F.w, f.hi[1] / F.h, f.hi[2] / F.w, f.hi[3] / F.h)) },
    uEx: { value: F.v.map((f, i) => new THREE.Vector4(f.ex, f.y0, f.y1, DISTK[M[i].kind])) },
  };
  // ---------------------------------------------------------------- near / mid / shadow materials
  const SH2 = near => '#define COV_LIT -9.\n#define COV_SH2 (covLook.x>.5&&uSnowT<.3' + (near ? '&&vT.z<.5' : '') + ')\n' + (near ? '#define NEARLOD\n' : ''); // light comes through leaves; shadows on them may be coarse
  function geoMat(near, u1 = u) {
    const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }); m.alphaToCoverage = a2c;
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u1);
      s.vertexShader = (near ? '#define NEARLOD\n' : '') + patchVertex(s.vertexShader);
      s.fragmentShader = SH2(near) + s.fragmentShader
        .replace('#include <common>', '#include <common>\n' + FPARS + SNOWF)
        .replace('#include <lights_lambert_pars_fragment>', RE)
        .replace('#include <map_fragment>', /* glsl */`
  if(fadeOut(vX.y)) discard;
  vec3 col; gOcc=vX.x; gAO=vT.w; vec3 nwP=normalize(vNw);
  if(vT.z>.5){
    vec3 bk=texture2D(uBarkT,vT.xy).rgb; gLeaf=0.; gVar=.5; col=bk;
    if(vX.z>1.5) col=mix(vec3(dot(bk,vec3(.33))),bk,.3)*1.35;
    #ifdef NEARLOD
    vec3 bn=texture2D(uBarkN,vT.xy).xyz*2.-1.; vec3 tg=normalize(cross(vec3(0.,1.,0.),nwP)+vec3(1e-4)); vec3 bt=cross(nwP,tg);
    nwP=normalize(nwP*bn.z+(tg*bn.x+bt*bn.y)*1.1);
    #endif
    col=snowMix(col,normalize(vNw),0.,bk.g*3.);
  } else {
    vec4 t=texture2D(uLeaf,vT.xy); float a=leafAlpha(vT.xy,t.a);
    a*=smoothstep(.5,1.1,vX.w); bool twig=vT.z>.15;
    if(twig){ if(covLook.x>.5&&uA2C>.5){ a=twigCover(vT.xy,t.a); if(a<.10) discard; diffuseColor.a=a; } else if(twigOut(vT.xy,t.a)) discard; }
    else if(uA2C>.5){ a=clamp((a-.45)/max(fwidth(a),.06)+.5,0.,1.); if(a<.03) discard; diffuseColor.a=a; } else if(a<.45) discard;
    float d=t.r*t.r*4.; gLeaf=1.-t.b; gVar=t.g;
    vec3 lf=mix(vL1,vL2,smoothstep(.45,.95,t.g))*mix(vec3(.90,.97,1.05),vec3(1.12,1.04,.86),t.g);
    d=mix(d,.34+.34*smoothstep(.20,.34,d)+.42*smoothstep(.52,.70,d),.72*(1.-covLook.x));
    col=mix(lf*mix(vec3(1.16,1.26,.98),vec3(1.10,1.16,1.0),covLook.x)*(.20+1.06*d), vec3(.115,.098,.082)*(.4+.75*d), t.b);
    if(twig) col=covLook.x>.5?mix(vec3(dot(vWd,vec3(.33))),vWd,.55)*vec3(.62,.60,.62)*(.50+.7*d):vWd*.72*(.45+.7*d);
    col=twig?mix(col,vec3(.74,.77,.82),uSnowT*.16*smoothstep(.2,.8,nwP.y)):covLook.x>.5?snowBough(col,nwP,d):snowMix(col,nwP,1.,fract(t.g*3.+d));
  }
  diffuseColor.rgb*=col;`)
        .replace('#include <normal_fragment_begin>', 'float faceDirection=1.; vec3 normal=normalize((viewMatrix*vec4(nwP,0.)).xyz); vec3 nonPerturbedNormal=normal;')
        .replace('#include <aomap_fragment>', AO);
    };
    m.customProgramCacheKey = () => 'trees' + near + a2c; return m;
  }
  const matNear = geoMat(true), matMid = geoMat(false);
  const matDepth = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide, depthPacking: THREE.RGBADepthPacking });
  matDepth.onBeforeCompile = s => {
    Object.assign(s.uniforms, u); s.vertexShader = patchVertex(s.vertexShader);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FPARS)
      .replace('#include <map_fragment>', 'if(vT.z<.5){ float a=texture2D(uLeaf,vT.xy).a; if(vT.z>.15?twigOut(vT.xy,a*.8):leafAlpha(vT.xy,a)<mix(.40,.66,covLook.x)) discard; }');
  };
  matDepth.customProgramCacheKey = () => 'treesDepth';
  // ---------------------------------------------------------------- far impostors
  const matFar = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }); matFar.alphaToCoverage = a2c;
  matFar.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + COMMON + /* glsl */`
uniform vec4 uLo[${NV}], uHi[${NV}], uEx[${NV}]; uniform float uMid, uFarEnd; uniform vec3 uCamT;
attribute vec4 iP, iQ, iR; attribute float aV;
varying vec4 vUv2; varying vec3 vL1, vL2, vWd, vRt, vUpv, vTo; varying vec4 vX; varying vec3 vK;`)
      .replace('void main() {', /* glsl */`void main() {
  int vi=int(iQ.w*255.+.5); vec4 va=uVar[vi], ex=uEx[vi]; int kind=int(va.w+.5);
  vec3 base=vec3(iP.x*512.-256., iP.y*655.35-50., iP.z*512.-256.); float hs=iP.w;
  float h=iQ.x*51., r=iQ.y*25.5, b=iQ.z; vec3 wb=(modelMatrix*vec4(base,1.)).xyz; vec3 dv=uCamT-wb; float dh=length(vec3(dv.x,max(0.,dv.y-h),dv.z));
  float M=uMid*ex.w, g=1.-smoothstep(M*.86,M,dh), e=smoothstep(uFarEnd*.85,uFarEnd,dh); 
  vec3 transformed=base, tN=vec3(0.,1.,0.);
  vX=vec4(0.); vUv2=vec4(0.); vK=vec3(0.); vRt=vec3(1.,0.,0.); vUpv=vec3(0.,1.,0.); vTo=vec3(0.,0.,1.); vL1=vL2=vWd=vec3(0.);
  if(g>.996||e>.996||h<dh*.0016){ transformed=vec3(0.,-9e5,0.); }
  else {
    float yaw=hs*6.2831853; vec3 tc=vec3(0.,h*.5,0.); vec3 d=normalize(dv-tc); float el=asin(clamp(d.y,-1.,1.));
    float hi=step(.38+.24*fract(hs*13.7), el);
    vec3 rt=normalize(vec3(dv.z,0.,-dv.x)); float az=(atan(dv.x,dv.z)-yaw)/6.2831853; az=fract(az);
    vec3 up=vec3(0.,1.,0.); vec4 R0; float n; float sx=position.x;
    float py;
    if(hi<.5){
      R0=uLo[vi]; n=8.; float yy, v; float bc=va.z;
      if(aV<.5){ yy=ex.y; v=0.; } else if(aV<1.5){ yy=b; v=(bc-ex.y)/(ex.z-ex.y); } else { yy=b+(ex.z-bc)*(1.-b)/(1.-bc); v=1.; }
      transformed=base+rt*(sx*ex.x*r)+up*(yy*h); py=yy*h; vUv2.zw=vec2(v,0.);
    } else {
      R0=uHi[vi]; n=4.; up=normalize(cross(d,rt)); float E=.5*(h*.7071+2.*r*ex.x*.7071)*1.03; float v=aV*.5;
      transformed=base+tc+rt*(sx*ex.x*r)+up*(E*(v*2.-1.)); py=h*.5+E*(v*2.-1.)*.7; vUv2.zw=vec2(v,0.);
    }
    float f=az*n, i0=floor(f), w=f-i0; float i1=i0+1.>=n?0.:i0+1.; if(i0>=n) i0=0.;
    float tw=R0.z/n, uu=mix(.004,.996,sx*.5+.5);
    vUv2=vec4(R0.x+(i0+uu)*tw, 1.-(R0.y+R0.w*(1.-vUv2.z)), R0.x+(i1+uu)*tw, smoothstep(.22,.78,w));
    vRt=rt; vUpv=up; vTo=normalize(cross(rt,up));
    vec3 s1=leafSummer(kind,hs), f1,f2; leafFall(kind,hs,f1,f2);
    float ft=uFallT; if(!isDecid(kind)) ft*=.8; ft=clamp(ft*1.25-.25*fract(hs*7.13),0.,1.);
    vL1=mix(s1,f1,ft); vL2=mix(s1*vec3(1.22,1.10,.8),f2,ft); vWd=woodCol(kind);
    float S=mix(iR.x, max(iR.x*.3,iR.z), uBare); float top=iR.y*2.*h;
    vX=vec4(S*smoothstep(0.,.8,(top-py)/max(top,1.)), g>.004?-g:(e>.004?1.-e:1.), 0., dh); vK=vec3(isDecid(kind)?1.:0.,hs,py/h);
  }`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=tN;').replace('#include <begin_vertex>', '');
    s.fragmentShader = '#define COV_LIT -9.\n' + s.fragmentShader.replace('#include <common>', '#include <common>\n' + FPARS.replace(/varying vec4 vT;.*vX;/s, 'varying vec4 vUv2; varying vec3 vL1, vL2, vWd, vRt, vUpv, vTo; varying vec4 vX; varying vec3 vK;') + 'uniform sampler2D uFarA, uFarN;\n' + SNOWF)
      .replace('#include <lights_lambert_pars_fragment>', RE)
      .replace('#include <map_fragment>', /* glsl */`
  if(fadeOut(vX.y)) discard;
  vec2 q0=vUv2.xy, q1=vUv2.zy; float w=vUv2.w;
  vec4 t0=texture2D(uFarA,q0), t1=texture2D(uFarA,q1);
  w=clamp(w*(t1.a+.12)/mix(t0.a+.12,t1.a+.12,w),0.,1.);
  vec4 t=mix(t0,t1,w); float a=mix(t0.a,t1.a,vUv2.w);
  { vec2 p=q0*2048.; vec2 dx=dFdx(p), dy=dFdy(p); float l=.5*log2(max(dot(dx,dx),dot(dy,dy))+1e-6); a*=1.+max(l,0.)*.16; }
  float bareT=uBare*vK.x; float nz=bareT>.5?fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233))+vK.y*61.7)*43758.547):ign(gl_FragCoord.xy+17.);
  if(uA2C>.5){ a=bareT>.5?mix(t0.a,t1.a,vUv2.w):clamp((a-.42)/max(fwidth(a),.12)+.5,0.,1.); if(a<.03) discard; diffuseColor.a=a; }
  else if(bareT>.5?t.a<.04+.9*nz:a<.30+.24*nz) discard;
  vec3 nt=mix(texture2D(uFarN,q0).xyz,texture2D(uFarN,q1).xyz,w); vec2 nn=nt.xy*2.-1.; float nzz=sqrt(max(.04,1.-dot(nn,nn)));
  vec3 nwP=normalize(vRt*nn.x+vUpv*nn.y+vTo*nzz);
  float d=t.r*t.r*4.; gLeaf=1.-t.b; gAO=nt.z; gOcc=vX.x; gVar=t.g;
  vec3 lf=mix(vL1,vL2,smoothstep(.45,.95,t.g))*mix(vec3(.90,.97,1.05),vec3(1.12,1.04,.86),t.g);
  vec3 col=mix(lf*(.12+1.10*d), vWd*(.3+.8*d), t.b);
  if(bareT>.5) col=vWd*.68*(.42+.7*d);
  col=bareT>.5?mix(col,vec3(.74,.77,.82),uSnowT*.13*smoothstep(.1,.7,nwP.y)):snowMix(col,nwP,gLeaf>.5?1.:.3,fract(t.g*5.+d*3.));
  diffuseColor.rgb*=col;`)
      .replace('#include <normal_fragment_begin>', 'float faceDirection=1.; vec3 normal=normalize((viewMatrix*vec4(nwP,0.)).xyz); vec3 nonPerturbedNormal=normal;')
      .replace('#include <aomap_fragment>', 'reflectedLight.directDiffuse*=.86;\n' + AO);
  };
  matFar.customProgramCacheKey = () => 'treesFar' + a2c;
  // ---------------------------------------------------------------- geometry pools
  const root = new THREE.Group(); root.name = 'trees'; ctx.scene.add(root);
  function pool(v, lod, mat, shadow) {
    const L = M[v].lods[lod], g = new THREE.InstancedBufferGeometry(), n = L.nv;
    const mk = (T, o, k, norm) => new THREE.BufferAttribute(new T(bin, L.v[o], n * k), k, norm);
    const P = mk(Int16Array, 0, 4, true); g.setAttribute('position', P); g.setAttribute('aP', P);
    g.setAttribute('aA', mk(Int8Array, 1, 4, true)); g.setAttribute('aB', mk(Int8Array, 2, 4, true)); const N = mk(Int8Array, 3, 4, true); g.setAttribute('normal', N); g.setAttribute('aN', N);
    g.setAttribute('aU', mk(Uint16Array, 4, 2, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(bin, L.i, L.ni), 1));
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.receiveShadow = !shadow; m.castShadow = shadow; m.visible = false; m.matrixAutoUpdate = true;
    const p = { g, m, n: 0, cap: 0, a: null, ib: null, tri: L.ni / 3, v };
    grow(p, 32);
    if (shadow) { m.customDepthMaterial = matDepth; m.onBeforeRender = () => { g.instanceCount = 0; }; m.onBeforeShadow = (r, o, c, sc) => { const w = sc.right - sc.left; g.instanceCount = w < 90 ? p.n0 : p.n; }; }
    root.add(m); return p;
  }
  function grow(p, cap) {
    const a = new Float32Array(cap * REC); if (p.a) a.set(p.a); if (p.ib) { p.g.dispose(); }
    p.a = a; p.cap = cap; p.ib = new THREE.InstancedInterleavedBuffer(a, REC, 1); p.ib.setUsage(THREE.DynamicDrawUsage); delete p.g._maxInstanceCount;
    p.g.setAttribute('iA', new THREE.InterleavedBufferAttribute(p.ib, 4, 0)); p.g.setAttribute('iB', new THREE.InterleavedBufferAttribute(p.ib, 4, 4)); p.g.setAttribute('iC', new THREE.InterleavedBufferAttribute(p.ib, 4, 8));
  }
  const near = M.map((_, v) => pool(v, 0, matNear, false)), mid = M.map((_, v) => pool(v, 1, matMid, false)), shad = M.map((_, v) => pool(v, 2, matMid, true));
  const all = [...near, ...mid, ...shad];
  // far quad: 3 rows x 2
  const qPos = new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0, -1, 2, 0, 1, 2, 0]), 3), qV = new THREE.BufferAttribute(new Float32Array([0, 0, 1, 1, 2, 2]), 1), qI = new THREE.BufferAttribute(new Uint16Array([0, 1, 2, 2, 1, 3, 2, 3, 4, 4, 3, 5]), 1);
  // ---------------------------------------------------------------- tiles
  const tiles = new Map(); let Q = QUAL[ctx.quality ?? 2], qi = ctx.quality ?? 2, scale = 1, season = ctx.season || 'summer';
  const farCache = {};
  function farTex(s) { const w = s === 'winter' ? 'w' : 's'; if (!farCache[w]) farCache[w] = [tex(`trees_far_${w}.webp`, { srgb: false, aniso: 2 }), tex(`trees_farn_${w}.webp`, { srgb: false, aniso: 1 })]; const o = farCache[w === 'w' ? 's' : 'w']; if (o) for (const t of o) t.dispose(); /* GPU copy only, the image stays */ if (SLIM) farCache[w === 'w' ? 's' : 'w'] = null; /* it is gone here, and loaded again when it is needed */ u.uFarA.value = farCache[w][0]; u.uFarN.value = farCache[w][1]; u.uBare.value = w === 'w' ? 1 : 0; }
  farTex(season);

  const idle = () => ctx.idle ? ctx.idle() : Promise.resolve();
  async function addTile(tile) {
    const S = tile.sec && tile.sec.TRE; if (!S || !S.len) return;
    const T = { tile, dead: false, ready: false }; tiles.set(tile, T);
    const dv = new DataView(S.buf, S.off, S.len), n = dv.getUint32(0, true); if (!n) return;
    const cell = new Uint32Array(65); for (let i = 0; i < 65; i++) cell[i] = dv.getUint32(4 + i * 4, true);
    const bytes = new Uint8Array(S.buf, S.off, S.len); let o = 264;
    const u16 = c => { const a = new Uint16Array(c); new Uint8Array(a.buffer).set(bytes.subarray(o, o + c * 2)); o += c * 2; return a; }, u8 = c => { const a = bytes.subarray(o, o + c); o += c; return a; };
    const X = u16(n), Z = u16(n), Hh = u8(n), Rr = u8(n), K = u8(n), Bc = u8(n);
    // canopy closure on an 8 m grid (24 m window), all trees and evergreens only
    const G = 66, ca = new Float32Array(G * G), ch = new Float32Array(G * G), ce = new Float32Array(G * G);
    for (let i = 0; i < n; i++) { const h = Hh[i] * .2; if (h < 5) continue; const r = Rr[i] * .1, a = 3.14 * r * r, c = ((Z[i] >> 10) + 1) * G + (X[i] >> 10) + 1; ca[c] += a; ch[c] += a * h; if (K[i] === 3 || K[i] === 4) ce[c] += a; }
    // tile edge: mirror so the border does not look open
    for (let i = 1; i < 65; i++) for (const a of [ca, ch, ce]) { a[i] = a[G + i]; a[65 * G + i] = a[64 * G + i]; a[i * G] = a[i * G + 1]; a[i * G + 65] = a[i * G + 64]; }
    await idle(); if (T.dead) return;
    // branches are kept clear of the pavement (the lidar is leaf-off and its crown base is only an estimate)
    const spl = tile.sec.SPL && tile.sec.SPL.len >= 262144 ? new Uint8Array(tile.sec.SPL.buf, tile.sec.SPL.off, 262144) : null;
    const paved = (a, b) => a >= 0 && b >= 0 && a < 512 && b < 512 && spl[(b | 0) * 512 + (a | 0)] === 4;
    const roadDist = (a, b, r) => { if (!spl) return 99; if (paved(a, b)) return 0; for (let f = .34; f < 1.2; f += .24) for (let k = 0; k < 8; k++) if (paved(a + Math.cos(k * .7854) * (r * f + .3), b + Math.sin(k * .7854) * (r * f + .3))) return r * f; return 99; };
    // order: 4 quadrants, then cells
    const P = new Uint16Array(n * 4), Qa = new Uint8Array(n * 8), cs = new Uint32Array(64), cn = new Uint32Array(64), qs = [0, 0, 0, 0, 0]; let w = 0;
    T.needY = false; let y0 = 1e9, y1 = -1e9; const cTop = new Float32Array(64), cBot = new Float32Array(64); let cnt = 0;
    for (let q = 0; q < 4; q++) {
      qs[q] = w;
      for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
        const ci = ((q >> 1) * 4 + r) * 8 + (q & 1) * 4 + c; cs[ci] = w; let lo = 1e9, hi = -1e9;
        for (let i = cell[ci]; i < cell[ci + 1]; i++) {
          const h = Hh[i] ? Math.max(HMIN, Hh[i] * .2) : .01; let rr = Math.max(.3, Rr[i] * .1), bb = Bc[i] / 255, bx = 0; let k = K[i] > 8 ? 0 : K[i];
          const lx = X[i] / 65535 * 512 - 256, lz = Z[i] / 65535 * 512 - 256; let y = ctx.height ? ctx.height(tile.cx + lx, tile.cz + lz) : 0; if (y == null || y !== y) { y = 0; T.needY = true; }
          const gi = ((Z[i] >> 10) + 1) * G + (X[i] >> 10) + 1; let sa = 0, sh = 0, se = 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const j = gi + a * G + b; sa += ca[j]; sh += ch[j]; se += ce[j]; }
          const rd = roadDist(lx + 256, lz + 256, rr); if (rd < 90) { if (h > 7.2) { bb = Math.max(bb, (4.9 + (rd < 1 ? .6 : 0)) / h); bx = .72; } else rr = Math.max(.4, Math.min(rr, rd * .85)); }
          const own = h >= 5 ? 3.14 * rr * rr : 0, cover = Math.min(1, Math.max(0, (sa - own) / 576 * 1.15 - .12)), hc = sa > 1 ? sh / sa : h;
          let hsh = Math.sin(X[i] * 12.9898 + Z[i] * 78.233 + tile.i * 3.7 + tile.j * 9.1) * 43758.5453; hsh -= Math.floor(hsh); const h2 = (hsh * 97.13) % 1;
          const vs = KIND_VARS[k]; let vi = vs[vs.length > 1 && h2 > .5 ? 1 : 0]; if (k === 2) vi = rr > 3.6 ? (h2 < .5 ? 2 : 3) : h < 10 ? (h2 < .84 ? 15 : 4) : h2 < .30 ? 4 : h2 < .5 ? 5 : h2 < .8 ? 2 : 3; if (k === 4) vi = h2 < (cover > .45 ? .88 : .3) ? 8 : 9;
          P[w * 4] = X[i]; P[w * 4 + 1] = Math.round((y - .06 + 50) * 100); P[w * 4 + 2] = Z[i]; P[w * 4 + 3] = hsh * 65535;
          const o8 = w * 8, bmin = BMIN[k], bmax = BMAX[k]; Qa[o8] = Math.min(255, h * 5); Qa[o8 + 1] = Math.min(255, rr * 10); Qa[o8 + 2] = Math.min(Math.max(bmax, bx), Math.max(bmin, bb)) * 255; Qa[o8 + 3] = vi;
          Qa[o8 + 4] = cover * 255; Qa[o8 + 5] = Math.min(255, Math.max(.6, hc / h) * 127); Qa[o8 + 6] = Math.min(1, Math.max(0, se / 576 * 1.2 - .12)) * 255;
          if (y < lo) lo = y; if (y + h > hi) hi = y + h; w++;
        }
        cn[ci] = w - cs[ci]; cTop[ci] = hi; cBot[ci] = lo; if (cn[ci]) { y0 = Math.min(y0, lo); y1 = Math.max(y1, hi); }
        if ((cnt += cn[ci]) > 2500) { cnt = 0; await idle(); if (T.dead) return; }
      }
    }
    qs[4] = w; Object.assign(T, { P, Qa, cs, cn, cTop, cBot, n: w, qs, y0, y1 });
    const ib = new THREE.InstancedInterleavedBuffer(P, 4, 1), ib2 = new THREE.InstancedInterleavedBuffer(Qa, 8, 1); T.ib = ib; T.ib2 = ib2; T.far = [];
    for (let q = 0; q < 5; q++) {
      const a = q < 4 ? qs[q] : 0, m = (q < 4 ? qs[q + 1] : w) - a; if (!m) { T.far.push(null); continue; }
      const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', qPos); g.setAttribute('aV', qV); g.setIndex(qI);
      g.setAttribute('iP', new THREE.InterleavedBufferAttribute(ib, 4, a * 4, true)); g.setAttribute('iQ', new THREE.InterleavedBufferAttribute(ib2, 4, a * 8, true)); g.setAttribute('iR', new THREE.InterleavedBufferAttribute(ib2, 4, a * 8 + 4, true)); g.instanceCount = m;
      g.boundingSphere = q < 4 ? new THREE.Sphere(new THREE.Vector3((q & 1) * 256 - 128, (y0 + y1) / 2, (q >> 1) * 256 - 128), Math.hypot(182, (y1 - y0) / 2) + 6) : new THREE.Sphere(new THREE.Vector3(0, (y0 + y1) / 2, 0), Math.hypot(363, (y1 - y0) / 2) + 6);
      const me = new THREE.Mesh(g, matFar); me.receiveShadow = false; me.castShadow = false; me.visible = q === 4; me.matrixAutoUpdate = false; me.updateMatrix(); tile.group.add(me); T.far.push(me);
    }
    T.ready = true; dirty = true;
  }
  function removeTile(tile) {
    const T = tiles.get(tile); if (!T) return; T.dead = true; tiles.delete(tile); dirty = true;
    if (T.far) for (const m of T.far) if (m) { tile.group.remove(m); m.geometry.deleteAttribute('position'); m.geometry.deleteAttribute('aV'); m.geometry.index = null; m.geometry.dispose(); }
  }
  function refreshY(T) { // terrain arrived after the trees
    let miss = false; const { P, Qa, n, tile } = T; let y0 = 1e9, y1 = -1e9;
    for (let c = 0; c < 64; c++) { let lo = 1e9, hi = -1e9; for (let i = T.cs[c], e = i + T.cn[c]; i < e; i++) { let y = ctx.height(tile.cx + P[i * 4] / 65535 * 512 - 256, tile.cz + P[i * 4 + 2] / 65535 * 512 - 256); if (y == null || y !== y) { miss = true; y = 0; } P[i * 4 + 1] = Math.round((y + 49.94) * 100); const t = y + Qa[i * 8] * .2; if (y < lo) lo = y; if (t > hi) hi = t; } T.cTop[c] = hi; T.cBot[c] = lo; if (lo < y0) y0 = lo; if (hi > y1) y1 = hi; }
    T.ib.needsUpdate = true; T.needY = miss; T.y0 = y0; T.y1 = y1; for (const m of T.far) if (m) m.geometry.boundingSphere.center.y = (y0 + y1) / 2; dirty = true;
  }
  // ---------------------------------------------------------------- per frame selection
  const pl = new Float32Array(24), mat4 = new THREE.Matrix4(), last = new Float32Array(20), fr = new THREE.Frustum(); let dirty = true, frame = 0; const origin = new THREE.Vector3();
  const stats = { near: 0, mid: 0, shadow: 0, tris: 0, shadowTris: 0, farTris: 0, scale: 1 };
  function put(p, T, i, x, y, z, fade, sh) {
    if (p.n >= p.cap) grow(p, p.cap * 2); const a = p.a, o = p.n++ * REC, q = i * 8, Qa = T.Qa;
    a[o] = x - origin.x; a[o + 1] = y; a[o + 2] = z - origin.z; a[o + 3] = T.P[i * 4 + 3] / 65535 * 6.2831853;
    a[o + 4] = Qa[q] * .2; a[o + 5] = Qa[q + 1] * .1; a[o + 6] = Qa[q + 2] / 255; a[o + 7] = T.P[i * 4 + 3] / 65535;
    a[o + 8] = sh; a[o + 9] = Qa[q + 5] / 127.5; a[o + 10] = fade; a[o + 11] = Qa[q + 3];
  }
  const ss = (a, b, x) => { x = (x - a) / (b - a); x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
  function update(dt, cp) {
    const cam = ctx.camera; frame++; cam.updateMatrixWorld(); const e = cam.matrixWorld.elements, px = e[12], py = e[13], pz = e[14];
    u.uCamT.value.set(px, py, pz);
    if (frame % 30 === 0) for (const T of tiles.values()) if (T.ready && T.needY) { refreshY(T); break; }
    // anything changed?
    let moved = dirty; const sun = ctx.u.uSun.value; for (let i = 0; i < 16; i++) if (Math.abs(e[i] - last[i]) > 1e-4) { moved = true; last[i] = e[i]; } if (cam.projectionMatrix.elements[0] !== last[16]) { last[16] = cam.projectionMatrix.elements[0]; moved = true; } if (Math.abs(sun.x + sun.z - last[17]) > .01) { last[17] = sun.x + sun.z; moved = true; }
    if (!moved) return; dirty = false;
    origin.set(Math.round(px / 64) * 64, 0, Math.round(pz / 64) * 64); root.position.copy(origin); u.uCam.value.set(px - origin.x, py, pz - origin.z);
    mat4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); fr.setFromProjectionMatrix(mat4); for (let i = 0; i < 6; i++) { const p = fr.planes[i]; pl[i * 4] = p.normal.x; pl[i * 4 + 1] = p.normal.y; pl[i * 4 + 2] = p.normal.z; pl[i * 4 + 3] = p.constant; }
    const inside = (x, y, z, r) => { for (let i = 0; i < 20; i += 4) if (pl[i] * x + pl[i + 1] * y + pl[i + 2] * z + pl[i + 3] < -r) return false; return true; };
    const gy = ctx.height ? ctx.height(px, pz) : null, alt = gy == null ? 0 : Math.max(0, py - gy); u.uShadeFar.value = Q[2];
    const N0 = Q[0] * scale, M0 = Q[1] * scale, SR = Math.max(Q[2], Math.min(230, alt * 1.6)), R0 = Math.max(M0, SR); u.uMid.value = M0; u.uFarEnd.value = Q[4];
    for (const p of all) p.n = p.n0 = 0;
    // shadow direction on the ground
    const sy = Math.max(.12, sun.y), sl = Math.min(4.5, Math.hypot(sun.x, sun.z) / sy), sh = Math.hypot(sun.x, sun.z) || 1, sdx = -sun.x / sh, sdz = -sun.z / sh, sunUp = sun.y > .02, bare = u.uBare.value > .5;
    let ft = 0;
    for (const T of tiles.values()) {
      if (!T.ready) continue; const t = T.tile, dx = Math.max(0, Math.abs(px - t.cx) - 256), dz = Math.max(0, Math.abs(pz - t.cz) - 256), td = Math.hypot(dx, dz);
      const split = td < 420; for (let q = 0; q < 4; q++) if (T.far[q]) T.far[q].visible = split && farVis; if (T.far[4]) T.far[4].visible = !split && farVis && td < Q[4];
      if (td < Q[4] && inside(t.cx, (T.y0 + T.y1) / 2, t.cz, 363)) ft += T.n * 4;
      if (td > R0) continue;
      for (let c = 0; c < 64; c++) {
        const m = T.cn[c]; if (!m) continue; const cx = t.cx - 224 + (c & 7) * 64, cz = t.cz - 224 + (c >> 3) * 64; const ex = Math.max(0, Math.abs(px - cx) - 32), ez = Math.max(0, Math.abs(pz - cz) - 32), cd = Math.hypot(ex, ez); if (cd > R0) continue;
        const cy = (T.cTop[c] + T.cBot[c]) / 2, cr = Math.hypot(46, (T.cTop[c] - T.cBot[c]) / 2) + 6, cin = inside(cx, cy, cz, cr); const doSh = sunUp && cd < SR && inside(cx + sdx * 25, cy - 5, cz + sdz * 25, cr + 45); if (!cin && !doSh) continue;
        const P = T.P, Qa = T.Qa;
        for (let i = T.cs[c], ie = i + m; i < ie; i++) {
          if (!Qa[i * 8]) continue; const x = t.cx - 256 + P[i * 4] / 65535 * 512, z = t.cz - 256 + P[i * 4 + 2] / 65535 * 512, y = P[i * 4 + 1] * .01 - 50, h = Qa[i * 8] * .2, d = Math.hypot(x - px, z - pz, Math.max(0, py - y - h)), r = Qa[i * 8 + 1] * .1, v = Qa[i * 8 + 3], k = M[v].kind;
          const dk = DISTK[k], Md = M0 * dk, Nd = N0 * dk, rad = Math.hypot(h * .5, r) * 1.15 + 1; let S = Qa[i * 8 + 4] / 255; if (bare) S = Math.max(S * .3, Qa[i * 8 + 6] / 255);
          if (cin && d < Md && inside(x, y + h * .5, z, rad)) {
            const g = 1 - ss(Md * .86, Md, d), f = 1 - ss(Nd * .82, Nd, d);
            if (f > .004) put(near[v], T, i, x, y, z, f, S);
            if (f < .996 && g > .004) put(mid[v], T, i, x, y, z, f > .004 ? -f : g, S);
          }
          if (doSh && d < SR * dk && h > 1) { const len = Math.min(h * sl, 70); if (inside(x + sdx * len * .5, y + h * .4, z + sdz * len * .5, rad + len * .5)) {
              const p = shad[v]; put(p, T, i, x, y, z, 1, 0);
              if (Math.hypot(x + sdx * Math.min(len, d) - px, z + sdz * Math.min(len, d) - pz) < 34 + r + len * .25) { const a = p.a, A = p.n0++ * REC, Z = (p.n - 1) * REC; if (A !== Z) for (let k = 0; k < REC; k++) { const t = a[A + k]; a[A + k] = a[Z + k]; a[Z + k] = t; } }
            } }
        }
      }
    }
    let tris = 0, st = 0; stats.near = stats.mid = stats.shadow = 0;
    for (const p of all) { p.m.visible = p.n > 0; p.g.instanceCount = p.n; if (p.n) { p.ib.clearUpdateRanges(); p.ib.addUpdateRange(0, p.n * REC); p.ib.needsUpdate = true; if (p.m.castShadow) { st += p.n * p.tri; stats.shadow += p.n; } else tris += p.n * p.tri; } }
    for (const p of near) stats.near += p.n; for (const p of mid) stats.mid += p.n;
    stats.tris = tris; stats.shadowTris = st; stats.farTris = ft; stats.scale = scale;
    // keep the tree geometry inside the budget of this quality level
    const bud = Q[3], tot = tris + ft; if (tot > bud) { scale = Math.max(.35, scale * Math.max(.9, Math.sqrt(bud / tot))); dirty = true; } else if (scale < 1 && tot < bud * .8) { scale = Math.min(1, scale * 1.01); dirty = true; }
  }
  let farVis = true;
  return {
    addTile, removeTile, update, stats, uniforms: u, materials: { near: matNear, mid: matMid, far: matFar, depth: matDepth },
    setQuality(q) { qi = q; Q = QUAL[Math.max(0, Math.min(3, q | 0))]; scale = 1; dirty = true; },
    setSeason(s) { season = s; farTex(s); dirty = true; },
    setVisible(o) { if ('far' in o) farVis = o.far; if ('geo' in o) root.visible = o.geo; dirty = true; },
    invalidate() { for (const T of tiles.values()) T.needY = true; dirty = true; },
    ready: tile => !!tiles.get(tile)?.ready,
    /** take the tree at world x, z out of the picture; returns what it was */
    cut(tile, x, z, r = .8) {
      const T = tiles.get(tile); if (!T?.ready) return null; const { P, Qa } = T, lx = x - tile.cx + 256, lz = z - tile.cz + 256; let b = -1, bd = r * r;
      for (let j = Math.max(0, lz - r >> 6); j <= Math.min(7, lz + r >> 6); j++) for (let a = Math.max(0, lx - r >> 6); a <= Math.min(7, lx + r >> 6); a++) { const c = j * 8 + a; for (let i = T.cs[c], e = i + T.cn[c]; i < e; i++) { const dx = P[i * 4] / 65535 * 512 - lx, dz = P[i * 4 + 2] / 65535 * 512 - lz, d = dx * dx + dz * dz; if (d < bd && Qa[i * 8]) { bd = d; b = i; } } }
      if (b < 0) return null; const q = b * 8, o = { v: Qa[q + 3], h: Qa[q] * .2, r: Qa[q + 1] * .1, b: Qa[q + 2] / 255, y: P[b * 4 + 1] * .01 - 50, x: tile.cx - 256 + P[b * 4] / 65535 * 512, z: tile.cz - 256 + P[b * 4 + 2] / 65535 * 512, s: P[b * 4 + 3] / 65535, top: Qa[q + 5] / 127.5, sh: Qa[q + 4] / 255 };
      (T.gone ||= []).push([b, Qa[q], Qa[q + 1]]); Qa[q] = Qa[q + 1] = 0; T.ib2.needsUpdate = true; dirty = true; return o;
    },
    regrow(tile) { const T = tiles.get(tile); if (!T?.gone) return; for (const [i, h, r] of T.gone) { T.Qa[i * 8] = h; T.Qa[i * 8 + 1] = r; } T.gone = null; T.ib2.needsUpdate = true; dirty = true; },
    /** the same tree as a mesh of its own. Call set(tilt matrix about its foot) while it falls */
    model(o) {
      const g = new THREE.InstancedBufferGeometry(), src = near[o.v]; for (const k in src.g.attributes) if (!/^i[ABC]$/.test(k)) g.setAttribute(k, src.g.attributes[k]); g.setIndex(src.g.index); const f = (n, a) => g.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(a), 4));
      f('iA', [0, 0, 0, o.s * 6.2831853]); f('iB', [o.h, o.r, o.b, o.s]); f('iC', [0, o.top, 1, o.v]); g.instanceCount = 1; const uf = { ...u, uCam: { value: new THREE.Vector3() } }, mt = geoMat(true, uf), m = new THREE.Mesh(g, mt), foot = new THREE.Matrix4(), inv = new THREE.Matrix4(); m.frustumCulled = false; m.receiveShadow = true; m.castShadow = true; m.customDepthMaterial = matDepth; m.matrixAutoUpdate = false; root.add(m);
      m.onBeforeRender = (r, s, c) => { uf.uCam.value.setFromMatrixPosition(c.matrixWorld).applyMatrix4(inv.copy(m.matrixWorld).invert()); }; // leaves turn to the camera in the tree's own frame
      return { mesh: m, set(t, x = o.x, y = o.y, z = o.z) { m.matrix.copy(foot.makeTranslation(x - origin.x, y, z - origin.z)).multiply(t); m.matrixWorldNeedsUpdate = true; }, dispose() { root.remove(m); mt.dispose(); const { iA, iB, iC } = g.attributes; g.attributes = { iA, iB, iC }; g.index = null; g.dispose(); } };
    },
    dispose() { ctx.scene.remove(root); for (const t of [...tiles.keys()]) removeTile(t); for (const p of all) p.g.dispose(); for (const m of [matNear, matMid, matFar, matDepth]) m.dispose(); }
  };
}
export { VPARS, FPARS, NV };
