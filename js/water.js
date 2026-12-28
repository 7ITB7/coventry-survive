// Lakes, ponds, rivers (per-tile sheets cut by the lidar shoreline) and streams (strips from world/water.json).
import * as THREE from '../lib/three.module.js';
import {SKYFN,DOMFN,clouds,blueOf} from './sky.js';
import {GLK,LK} from './look.js';
import {waves,waveU,WAVEFN,LAKE} from './waves.js';
/** how deep the lake is around the player, drawn from above: 3 * sqrt */
const DEPFN=`
#define LAKE_Y ${LAKE.toFixed(1)}
uniform sampler2D tDep; uniform vec3 uDp; float lakeDep(vec2 p){ float r=textureLod(tDep,(p-uDp.xy)*uDp.z+.5,0.).r; return r*r*9.; }
`;
export function createWater(ctx,env,far,noise){
  const u=ctx.u, uni={uLut:{value:env.lut},uAz:{value:new THREE.Vector4()},tNoise:{value:noise},tN:{value:null},uTime:u.uTime,uSunD:{value:new THREE.Vector3()},uSunE:{value:new THREE.Vector3()},uAmb:{value:new THREE.Vector3()},uSnow:u.uSnow,uWindA:{value:1},fT:{value:far?far.tT:null},uOv:{value:0},uIce:{value:0},uTree:{value:new THREE.Vector3()},uNight:u.uNight,...clouds,...waveU,uPt:{value:new THREE.Vector4(0,0,80,0)},uPc:{value:new THREE.Vector2()},tDep:{value:null},uDp:{value:new THREE.Vector3(0,0,1/176)}};
  // wave normal map, tileable, generated once
  { const S=256,h=new Float32Array(S*S),h2=new Float32Array(S*S),W=[]; let seed=7; const R=()=>(seed=(seed*16807)%2147483647)/2147483647; for(let i=0;i<46;i++){const f=3+Math.floor(R()*22),a=R()*6.283; const kx=Math.round(Math.cos(a)*f*(R()<.7?1:.6)),ky=Math.round(Math.sin(a)*f*.8); const k=Math.hypot(kx,ky)||1; W.push([kx,ky,R()*6.283,1/k**1.15]);}
    for(let y=0;y<S;y++)for(let x=0;x<S;x++){let v=0,v2=0;for(const w of W){const s=Math.sin((x*w[0]+y*w[1])/S*6.28318+w[2]);v+=w[3]*(1-Math.abs(s))*1.3+w[3]*s*.5;v2+=w[3]*(s+.22*s*s);}h[y*S+x]=v;h2[y*S+x]=v2;}
    const d=new Uint8Array(S*S*4); for(let y=0;y<S;y++)for(let x=0;x<S;x++){const g=(a,b,H=h)=>H[((y+b)&255)*S+((x+a)&255)],nx=(g(-1,0)-g(1,0))*1.6,ny=(g(0,-1)-g(0,1))*1.6,mx=(g(-1,0,h2)-g(1,0,h2))*1.6,my=(g(0,-1,h2)-g(0,1,h2))*1.6,c8=q=>Math.max(0,Math.min(255,127.5+q*110)),o=(y*S+x)*4;d[o]=Math.max(0,Math.min(255,127.5+nx*110));d[o+1]=Math.max(0,Math.min(255,127.5+ny*110));d[o+2]=c8(mx);d[o+3]=c8(my);}
    const t=new THREE.DataTexture(d,S,S,THREE.RGBAFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;uni.tN.value=t; }
  /** kind: 0 the sheets of lakes and rivers, 1 a brook, 2 the piece of the lake around the player, with real waves */
  const mat=(kind)=>new THREE.ShaderMaterial({uniforms:uni,transparent:true,depthWrite:false,fog:true,defines:{...(kind===1?{STREAM:1}:kind===2?{PATCH:1}:{}),...(ctx.quality>0&&far?{REFL:ctx.quality>1?14:9}:{})},
   vertexShader:`varying float vDep; varying vec3 vW;
#ifdef PATCH
varying vec2 vP0; uniform vec2 uPc; ${DEPFN}${WAVEFN}
#else
attribute float aDep;
#endif
#include <common>
#include <fog_pars_vertex>
void main(){
#ifdef PATCH
 vec2 p=uPc+position.xz; vP0=p; vDep=lakeDep(p); vec3 o=waveMove(p,vDep,length(vec3(p.x,LAKE_Y,p.y)-cameraPosition)); vec4 w=vec4(p.x+o.x,LAKE_Y+o.y,p.y+o.z,1.);
#else
 vec4 w=modelMatrix*vec4(position,1.); vDep=aDep;
#endif
 vW=w.xyz; vec4 mvPosition=viewMatrix*w; gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`,fragmentShader:`precision highp float; varying float vDep; varying vec3 vW; ${SKYFN}
${GLK}${DOMFN}${WAVEFN}
#ifdef PATCH
varying vec2 vP0; ${DEPFN}
#endif
uniform vec4 uPt; uniform sampler2D tNoise,tN; uniform highp sampler2D fT; uniform float uTime,uSnow,uOv,uIce,uNight,uWindA; uniform vec3 uSunD,uSunE,uAmb,uTree;
#include <common>
#include <fog_pars_fragment>
#include <dithering_pars_fragment>
float farTop(vec2 p){ return textureLod(fT,(p-vec2(-7680.,-7168.))/vec2(15360.,14336.),0.).r; }
/* the lake of the new look: small waves that mirror the real sky, its clouds and the far trees; clear at the edge, dark teal where it is deep */
#ifndef STREAM
vec4 lakeNew(vec3 V,float d,vec2 p,float dep){
 vec4 gs=texture2D(tNoise,p/540.+vec2(uTime*.0031,uTime*.0017)); float wind=uWindA*mix(.42,1.30,smoothstep(.36,.68,gs.r))*mix(.30,1.,smoothstep(.1,2.4,dep)), nr=1./(1.+d*.035);
 vec2 a1=texture2D(tN,p/14.3+vec2(uTime*.017,uTime*.011)).ba-.5, a2=texture2D(tN,p.yx/5.3+vec2(-uTime*.026,uTime*.019)).ab-.5, a3=texture2D(tN,vec2(p.x*.8+p.y*.6,p.y*.8-p.x*.6)/1.55+vec2(uTime*.057,-uTime*.041)).ba-.5;
 float big=step(1e-4,uWt.y); vec2 n=a1*mix(.75,.30,big)+a2*.90+a3*.80*nr; float ns=.36*wind; vec2 fp=fwidth(p); vec3 sl=waveSlope(p,dep,max(fp.x,fp.y)); vec3 N=normalize(vec3(n.x*ns-sl.x,1.,n.y*ns-sl.y)); float ndv=clamp(dot(-V,N),0.,1.), rough=(ns+uWt.y*.09)*(.35+.65*smoothstep(0.,240.,d));
 vec3 R=reflect(V,N); { float m=mix(.004,.26*rough,big); R.y=mix(abs(R.y)+rough*.05,sqrt(R.y*R.y+m*m),big)+.004; } R=normalize(R); float F=.02+.98*pow(1.-ndv,5.)/(1.+rough*4.5);
 float nt=max(uNight,uOv*.9); vec3 hz=skyNew(skyLut(normalize(vec3(R.x,.015,R.z))),vec3(0.,.015,0.),nt), sky=skyNew(skyLut(R)*1.12,R,nt);
 if(uOv<.5&&uDomR.z>.5){ vec4 c=domLit(textureLod(uDome,domUv(R),2.+rough*9.),R,uKeyD,uKeyE,uAmb,hz); sky=mix(sky,c.rgb,c.a*.94); }
 if(covMist.x>0.){ vec3 hm=mix(hz,vec3(dot(hz,vec3(.3,.6,.1))),.55)*1.22+uSunE*.10*pow(max(dot(R,uSunD),0.),9.); sky=mix(hm,sky,exp(-(covMist.x/covMist.y*2.4+.30)/max(R.y+.02,.02))); } // the sky in the mirror is behind the mist too
 float block=0.; vec3 tree=uTree*(uAmb*.42+uSunE*.15)*.31831;
 #ifdef REFL
 { float l=max(length(R.xz),1e-3); vec2 rd=R.xz/l; float tl=R.y/l,t=11.,ww=.012+rough*.11+min(fwidth(tl)*.55,.20); for(int i=0;i<REFL;i++){ float h=farTop(p+rd*t)-vW.y,y=tl*t,sf=.8+t*ww; block=max(block,smoothstep(y-sf,y+sf,h)*smoothstep(.5,2.5,h)); if(block>.98||y>70.)break; t*=REFL>10?1.42:1.68; }
   vec2 q=p+rd*t; float v1=textureLod(tNoise,q/210.,1.).g,v2=textureLod(tNoise,q/61.+R.y*2.,2.).r; tree=mix(tree*vec3(.62,1.18,.72),tree*vec3(1.35,1.02,.70),smoothstep(.42,.62,v1))*(.45+1.1*v2); tree=mix(tree,covHazeColor(vec3(rd.x,.02,rd.y))*mix(1.,covMist.w,step(1e-6,covMist.x)),1.-exp(-t*(3e-5+covHzA.w+covMist.x*1.15))); }
 #else
 block=smoothstep(.10,.04,R.y);
 #endif
 vec3 refl=mix(sky,tree,smoothstep(.12,.86,block)), E=uAmb+uSunE*max(uSunD.y,0.);
 // light that comes back out of the water: brown-green over the shallows, teal where it is deep, a little more in the sunny side of a wave
 float tr=exp(-max(dep,0.)*1.55); vec3 body=mix(vec3(.050,.052,.030),vec3(.0075,.026,.028),smoothstep(.1,2.6,dep))*E*.31831*(1.+2.2*clamp(dot(n*ns-sl.xy,uSunD.xz)*2.,-.25,.5));
 body+=vec3(.004,.034,.029)*(uSunE*(.35+max(uSunD.y,0.)))*.31831*smoothstep(-.02,.20,sl.z)*pow(clamp(dot(V,uSunD)*.5+.5,0.,1.),3.)*(1.-tr)*2.2; // the sun shines through a crest
 // the sun on the waves: a glittering path
 vec3 H=normalize(uSunD-V); vec2 ds=H.xz/max(H.y,.06)-n*ns*1.25+sl.xy; float far=smoothstep(14.,300.,d), g=exp(-dot(ds,ds)/mix(.0016,.020,far)), tw=texture2D(tNoise,p*.83+uTime*.19).b*texture2D(tNoise,p.yx*.57-uTime*.16).b; g*=mix(smoothstep(.20,.46,tw)*3.2,.42+smoothstep(.22,.40,tw)*.6,far);
 vec3 gl=uSunE*g*mix(1.5,.55,far)*(.06+.94*pow(1.-clamp(dot(-V,H),0.,1.),4.))*(1.-smoothstep(.3,.7,block)*.93);
 // thin broken foam where small waves run up the shore
 float lap=.045+.035*sin(uTime*.9+gs.g*26.+dot(p,vec2(.21,.17))), fm=texture2D(tNoise,p/1.7+uTime*.015).r*.6+texture2D(tNoise,p/.62-uTime*.02).g*.4, fo=smoothstep(lap+.05,lap,dep)*smoothstep(.46,.60,fm);
 if(big>.5){ float ph=dep*20.+uTime*1.55+gs.g*9.+dot(p,vec2(.13,-.09)); float ln=smoothstep(.62,.98,sin(ph))*smoothstep(.50,.16,dep)*smoothstep(.0,.05,dep); fo=max(fo,ln*smoothstep(.36,.62,fm)*.9); float cr=smoothstep(.66,1.18,sl.z/(uWt.y*.165+1e-4)+(gs.r-.5)*.55)*smoothstep(1.0,1.42,uWt.y); if(cr>0.){ float t=fm*.62+texture2D(tNoise,vec2(p.x*.8-p.y*.6,p.x*.6+p.y*.8)/vec2(.95,.38)+uTime*.02).g*.38; fo=max(fo,smoothstep(0.,.10,t-mix(.66,.47,cr))*(.35+.65*cr)*.9); } }
 float a=1.-tr*(1.-F)*.97; vec3 c=(body*(1.-tr)*(1.-F)+refl*F+gl)/max(a,.02); c=mix(c,(uAmb*.8+uSunE*.5)*.31831,fo*.7); a=max(a,fo*.75); return vec4(c,a*smoothstep(0.,.035,dep)); }
#endif
void main(){ vec3 V=normalize(vFogW); float d=length(vFogW); vec2 p=vW.xz; float dep=vDep;
 #ifdef PATCH
 p=vP0; vec2 q0=abs(p-uPt.xy); if(max(q0.x,q0.y)>uPt.z+.02) discard; dep=lakeDep(p); if(dep<=.0005) discard;
 #elif !defined(STREAM)
 if(uPt.w>.5&&abs(vW.y-155.9)<.35){ vec2 q0=abs(p-uPt.xy); if(max(q0.x,q0.y)<uPt.z) discard; }
 #endif
 #ifndef STREAM
 if(covLook.x>.5&&uIce<.01) gl_FragColor=lakeNew(V,d,p,dep); else
 #endif
 {
 float open=smoothstep(.15,2.2,dep); vec4 n3=texture2D(tNoise,p/190.+uTime*.0012), gust=texture2D(tNoise,p/620.+vec2(uTime*.004,uTime*.0021));
 #ifdef STREAM
 float amp=.55; vec2 fl=vec2(uTime*.16,uTime*.05);
 vec2 n=(texture2D(tN,p/2.1+fl).rg-.5)+(texture2D(tN,p.yx/3.7-fl*.7).rg-.5);
 #else
 float amp=mix(.18,1.,open)*mix(.35,1.25,smoothstep(.35,.7,gust.r))*uWindA;
 vec2 n=(texture2D(tN,p/7.3+vec2(uTime*.021,uTime*.013)).rg-.5)*.9+(texture2D(tN,p.yx/17.+vec2(-uTime*.016,uTime*.011)).rg-.5)*1.1+(texture2D(tN,p/2.3+vec2(uTime*.05,-uTime*.03)).rg-.5)*.6*smoothstep(90.,10.,d);
 #endif
 float graz=clamp(-V.y,0.,1.); // average slope shrinks with distance: facets hide each other at grazing angles
 float ns=amp*.34; vec3 N=normalize(vec3(n.x*ns,1.,n.y*ns)); vec3 R=reflect(V,N); R.y=abs(R.y)+.004; R=normalize(R);
 float rough=ns*mix(.55,1.,smoothstep(0.,300.,d)); R.y+=rough*.10*(1.-R.y);R=normalize(R);
 float ndv=clamp(dot(-V,N),0.,1.); float F=.02+.98*pow(1.-ndv,5.); F*=mix(1.,.72,smoothstep(.0,.25,ns*3.)*(1.-smoothstep(.0,.2,graz)));
 vec3 sky=skyLut(R);
 #ifndef STREAM
 { vec2 q=R.xz/(R.y+.10); float c=texture2D(tNoise,q*.068).r*.62+texture2D(tNoise,q*.24).r*.35; sky=mix(sky,uSunE*.2+uAmb*.26,smoothstep(.55,.85,c)*.45*(1.-uOv)*smoothstep(.02,.3,R.y)); }
 #endif
 float block=0.; vec3 tree=uTree*(uAmb*.5+uSunE*.16)*.31831;
 #ifdef REFL
 { vec2 rd=R.xz/max(length(R.xz),1e-3); float tl=R.y/max(length(R.xz),1e-3); float t=14.; for(int i=0;i<REFL;i++){ float h=farTop(p+rd*t)-vW.y; float y=tl*t; block=max(block,smoothstep(y-.8-t*.012,y+.8+t*.012,h)*step(1.5,h)); if(block>.98||y>70.)break; t*=1.42; } 
   vec3 hz=covHazeColor(vec3(rd.x,.02,rd.y)); tree*=.55+.9*textureLod(tNoise,vec2(dot(p+rd*t,vec2(-rd.y,rd.x))/60.,R.y*3.),2.5).r; tree=mix(tree,hz,1.-exp(-t*(3e-5+covHzA.w))); }
 #else
 block=smoothstep(.10,.04,R.y);
 #endif
 #ifdef STREAM
 block=max(block,.72); 
 #endif
 block=smoothstep(.30,.62,block); tree*=vec3(.95,1.25,1.05); vec3 refl=mix(sky,tree,block);
 // body colour: tea-stained New England water over a brown bed
 vec3 E=uAmb+uSunE*max(uSunD.y,0.)*(1.-.0); float k=1.-exp(-max(dep,0.)*1.15); vec3 bodyDeep=vec3(.0105,.0175,.0140)*.75, bed=vec3(.085,.066,.036); bodyDeep=vec3(.010,.060,.082); bed=vec3(.115,.120,.066); vec3 body=mix(bed*exp(-max(dep,0.)*vec3(1.1,.55,.60)),bodyDeep,k)*E*.31831;
 // sun glitter
 vec3 Hh=normalize(uSunD-V); float s=max(dot(N,Hh),0.); float gl=pow(s,mix(1500.,260.,smoothstep(20.,400.,d)))*mix(7.,1.7,smoothstep(20.,400.,d)); float gn=texture2D(tNoise,p*.9+uTime*.21).b*texture2D(tNoise,p.yx*.63-uTime*.17).b; gl*=mix(1.,smoothstep(.2,.55,gn)*2.4,.8); float FH=.02+.98*pow(1.-max(dot(-V,Hh),0.),5.);
 F=mix(F,.05+.62*smoothstep(.10,.34,F),.6); gl=mix(gl,1.9*smoothstep(.35,.9,gl),.75); vec3 c=mix(body,refl,F)+uSunE*gl*(FH+.03)*(1.-block*.9);
 #ifndef STREAM
 { // drawn ripples: short bright strokes that slide with the wind, and a soft line where the water meets the shore
  vec2 wq=p+(textureLod(tNoise,p/97.+uTime*.0013,3.).rg-.5)*15.; float wl=max(1.6,log2(1.+d/14.)), w3=textureLod(tNoise,p/131.+uTime*.0011,1.).b;
  vec2 q1=vec2(wq.x*.83+wq.y*.55,wq.y*.83-wq.x*.55)/vec2(33.,6.1)+uTime*vec2(.003,.012), q2=vec2(wq.x*.97+wq.y*.24,wq.y*.97-wq.x*.24)/vec2(51.,8.3)-uTime*vec2(.002,.009);
  float w1=textureLod(tNoise,q1,wl).r-textureLod(tNoise,q1,5.).r, w2=textureLod(tNoise,q2,wl).g-textureLod(tNoise,q2,5.).g, wv=max(w1,w2)+.10*(w3-.5);
  float sk=smoothstep(.078,.105,wv)*(1.-smoothstep(26.,120.,d))*smoothstep(.05,.5,dep); c*=1.+.16*(w3-.5)+.35*clamp(wv,-.12,.10)*(1.-smoothstep(10.,60.,d)); c+=(uAmb*.55+uSunE*.35)*.31831*sk*.22*vec3(.86,1.,1.05);
  float sh=smoothstep(.16,.10,dep+.10*sin(uTime*.7+n3.r*14.)*n3.g)*smoothstep(.02,.05,dep); c=mix(c,(uAmb+uSunE*.6)*.31831*.8,sh*.55); }
 #endif
 float a=smoothstep(.0,.16,dep); a=mix(a,1.,F*a*.5); a*=mix(.62,1.,k); 
 #ifdef STREAM
 a=.86*smoothstep(0.,.35,dep);
 float foam=smoothstep(.60,.78,texture2D(tNoise,p/1.7+fl).r*.6+texture2D(tNoise,p/.7+fl*2.).g*.4); c=mix(c,(uAmb*.5+uSunE*.3)*.31831,foam*.25);
 #endif
 if(uIce>.01){ float cov=smoothstep(.30,.42,n3.r*.5+texture2D(tNoise,p/41.).g*.5+.12); vec3 sn=vec3(.78,.81,.85)*(.9+.2*texture2D(tNoise,p/9.).r)*(uAmb+uSunE*max(uSunD.y,0.))*.31831; vec3 ice=mix(vec3(.16,.19,.20)*(uAmb+uSunE*max(uSunD.y,0.))*.31831,skyLut(normalize(vec3(R.x,abs(V.y)+.01,R.z))),clamp(F*.8+.04,0.,1.)); 
  #ifdef STREAM
  c=mix(c,sn,smoothstep(.45,.6,n3.g+.1)*.6);
  #else
  c=mix(ice,sn,cov); a=smoothstep(-.02,.05,dep);
  #endif
 }
 gl_FragColor=vec4(c,a); }
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 #include <dithering_fragment>
}`});
  const mL=mat(0),mS=mat(1),mP=mat(2); mL.polygonOffset=true;
  env.listeners.push(E=>{uni.uAz.value.set(E.sunHoriz[0],E.sunHoriz[1],blueOf(E),E.held??1);uni.uSunD.value.copy(u.uSun.value);const c=u.uSunCol.value,s=u.uSkyCol.value;uni.uSunE.value.set(c.r,c.g,c.b);uni.uAmb.value.set(s.r,s.g,s.b);uni.uOv.value=E.ov;uni.uIce.value=ctx.season==='winter'?1:0;uni.uWindA.value=E.weather==='mist'?.25:E.weather==='overcast'?1.25:.8; blow=E.weather==='mist'?.30:E.weather==='overcast'?1.45:E.weather==='hazy'?.75:1; const q=ctx.season; uni.uTree.value.set(...(q==='fall'?[.17,.10,.045]:q==='winter'?[.12,.115,.11]:[.055,.075,.03])); });
  let streams=[],blow=1,wind=0;
  // --- the piece around the player: a round net, fine in front of the feet and wide far out, over a small map of how deep the lake is
  const sheets=new Set(); let net=null,map=null,cx=1e9,cz=1e9,stale=true; const R0=80,WID=176;
  function makeNet(){ const S=ctx.quality>2?192:144,P=[0,0,0],I=[],rs=[]; for(let r=.45;r<R0*1.44;r=Math.max(r*1.052,r+.12))rs.push(r); rs.push(R0*1.46); for(const r of rs)for(let i=0;i<S;i++){const a=i/S*6.2831853;P.push(Math.sin(a)*r,0,-Math.cos(a)*r);} for(let i=0;i<S;i++)I.push(0,1+(i+1)%S,1+i); for(let j=0;j<rs.length-1;j++)for(let i=0;i<S;i++){const a=1+j*S+i,b=1+j*S+(i+1)%S;I.push(a,b,a+S,b,b+S,a+S);}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I); net=new THREE.Mesh(g,mP);mP.side=THREE.DoubleSide;net.frustumCulled=false;net.renderOrder=1;net.name='waves';net.visible=false;ctx.scene.add(net);
    const n=ctx.quality>2?1024:512; map=new THREE.WebGLRenderTarget(n,n,{depthBuffer:false,type:THREE.UnsignedByteType,format:THREE.RGBAFormat,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,generateMipmaps:false}); map.texture.colorSpace=THREE.NoColorSpace; uni.tDep.value=map.texture; }
  const mD=new THREE.RawShaderMaterial({glslVersion:THREE.GLSL3,uniforms:{uDp:uni.uDp},side:THREE.DoubleSide,depthTest:false,depthWrite:false,toneMapped:false,vertexShader:`precision highp float; in vec3 position; in float aDep; uniform mat4 modelMatrix; uniform vec3 uDp; out float d; out float y; void main(){ vec4 w=modelMatrix*vec4(position,1.); d=aDep; y=w.y; gl_Position=vec4((w.xz-uDp.xy)*uDp.z*2.,0.,1.); }`,fragmentShader:`precision highp float; in float d; in float y; out vec4 o; void main(){ if(abs(y-155.9)>.35) discard; o=vec4(sqrt(clamp(d,0.,9.)/9.),0.,0.,1.); }`}),cam0=new THREE.Camera(),col=new THREE.Color();
  function chart(){ stale=false; uni.uDp.value.set(cx,cz,1/WID); const R=ctx.renderer,o=R.getRenderTarget(),ac=R.autoClear,al=R.getClearAlpha(),ar=R.info.autoReset; R.getClearColor(col); R.info.autoReset=false; R.setRenderTarget(map); R.setClearColor(0,0); R.autoClear=false; R.clear(true,false,false); let n=0;
    for(const m of sheets){ const b=m.geometry.boundingSphere,x=m.matrixWorld.elements[12]+b.center.x,z=m.matrixWorld.elements[14]+b.center.z; if(Math.hypot(x-cx,z-cz)>b.radius+WID*.71)continue; const q=m.material,f=m.frustumCulled,v=m.visible,l=m.layers.mask; m.material=mD;m.frustumCulled=false;m.visible=true;m.layers.mask=1; R.render(m,cam0); m.material=q;m.frustumCulled=f;m.visible=v;m.layers.mask=l; n++; }
    R.setRenderTarget(o); R.setClearColor(col,al); R.autoClear=ac; R.info.autoReset=ar; return n; }
  /** once a frame, after the camera has its place */
  function step(dt,c){ const ice=ctx.season==='winter',on=LK.x>0&&LK.y>0&&ctx.quality>0&&!ice; wind+=((on?blow:0)-wind)*(1-Math.exp(-Math.min(dt,.1)*(on?.6:20))); if(on&&wind<.01)wind=blow; waves.step(u.uTime.value,on?wind:0);
    const p=c.position; waves.rock(p); const near=on&&p.x>-60&&p.x<2520&&p.z>-890&&p.z<1440&&p.y<LAKE+34; if(!near){ if(net)net.visible=false; uni.uPt.value.w=0; return; } if(!net)makeNet();
    const X=Math.round(p.x/8)*8,Z=Math.round(p.z/8)*8; if(X!==cx||Z!==cz||stale){cx=X;cz=Z;near0=chart();} uni.uPt.value.set(cx,cz,R0,near0?1:0); uni.uPc.value.set(p.x,p.z); net.visible=!!near0; }
  let near0=0; ctx.renderer.domElement.addEventListener('webglcontextrestored',()=>{stale=true;});
  const grp=new THREE.Group(); ctx.scene.add(grp);
  return {mat:mL,uni,
    add(tile,w){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(w.pos,3));g.setAttribute('aDep',new THREE.BufferAttribute(w.dep,1));g.setIndex(new THREE.BufferAttribute(w.idx,1));g.computeBoundingSphere();const m=new THREE.Mesh(g,mL);m.renderOrder=1;m.name='water';tile.group.add(m);tile.water=m;m.updateWorldMatrix(true,false);sheets.add(m);stale=true;},
    addStreams(tile){ // strips for named and unnamed brooks inside this tile
      if(!streams.length)return; const P=[],D=[],I=[],x0=tile.cx-256,x1=tile.cx+256,z0=tile.cz-256,z1=tile.cz+256; const list=buckets.get(tile.i+'_'+tile.j)||[];
      for(const [s,k] of list){const p=s.pts; if(tile.water&&ctx.cover((p[k*3]+p[k*3+3])/2,(p[k*3+1]+p[k*3+4])/2)===8)continue; const wq=q=>Math.max(.5,(s.ws&&s.ws[q])||s.w||1.2)/2; const pt=q=>{const a=Math.max(0,q-1)*3,b=Math.min(p.length/3-1,q+1)*3,dx=p[b]-p[a],dz=p[b+1]-p[a+1],l=Math.hypot(dx,dz)||1,X=p[q*3],Z=p[q*3+1]; let y=p[q*3+2]; const g=ctx.height(X,Z); if(g!=null) y=(y==null||Math.abs(y-g)>1.5)?g+.06:Math.max(y,g+.04); const w=wq(q),o=P.length/3; P.push(X-dz/l*w*1.25-tile.cx,y,Z+dx/l*w*1.25-tile.cz, X-tile.cx,y,Z-tile.cz, X+dz/l*w*1.25-tile.cx,y,Z-dx/l*w*1.25-tile.cz);D.push(0,.5,0);return o;}; const a=pt(k),b=pt(k+1); for(const q of [0,1])I.push(a+q,a+q+1,b+q,b+q,a+q+1,b+q+1);}
      if(!I.length)return; const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('aDep',new THREE.Float32BufferAttribute(D,1));g.setIndex(I);g.computeBoundingSphere();const m=new THREE.Mesh(g,mS);mS.side=THREE.DoubleSide;m.renderOrder=2;tile.group.add(m);tile.stream=m; },
    step,get net(){return net;},
    remove(tile){if(tile.water){sheets.delete(tile.water);stale=true;}for(const k of['water','stream'])if(tile[k]){tile[k].geometry.dispose();tile[k]=null;}},
    setStreams(l){streams=l||[];buckets.clear();for(const s of streams){const p=s.pts;for(let k=0;k+5<p.length;k+=3){const x=(p[k]+p[k+3])/2,z=(p[k+1]+p[k+4])/2,b=Math.floor((x+7680)/512)+'_'+Math.floor((z+7168)/512);let a=buckets.get(b);if(!a)buckets.set(b,a=[]);a.push([s,k/3]);}}},
    setQuality(){if(net){net.removeFromParent();net.geometry.dispose();map.dispose();net=null;uni.uPt.value.w=0;stale=true;} for(const m of[mL,mS,mP]){if(ctx.quality>0&&far)m.defines.REFL=ctx.quality>1?14:9;else delete m.defines.REFL;m.needsUpdate=true;}} };
}
const buckets=new Map();
