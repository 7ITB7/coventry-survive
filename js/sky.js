// Sky dome: atmosphere table, sun/moon discs, stars, two cloud decks. Also feeds the reflection probe.
import * as THREE from '../lib/three.module.js';
import {LK,lookU} from './look.js';
import {createClouds} from './clouds.js';
const VS=`varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position*100.,1.); gl_Position=p.xyww; gl_Position.z*=.9999995; }`;
export const SKYFN=`uniform sampler2D uLut; uniform vec4 uAz; // xy = sun azimuth dir, z = how much the film's own blue counts, w = how far the sky is held back (env.js)
vec3 skyLut(vec3 d){ float l=length(d.xz); float c=l>1e-4?clamp(dot(d.xz/l,uAz.xy),-1.,1.):0.; float e=asin(clamp(d.y,0.,1.))/1.5707963; return texture2D(uLut,vec2((sqrt(acos(c)*.31830989)*63.+.5)/64.,(sqrt(e)*47.+.5)/48.)).rgb; }`;
/** the clouds of the new look: one round picture of a whole sky (middle = straight up, rim = horizon). Costs one look-up instead of a march.
 *  uDomR.z = 2: the living sky from clouds.js (red = sunlight that comes out of the cloud, green = light from the sky, blue = how high up, alpha = cover; xy = drift, w = closed grey lid).
 *  uDomR.z = 1: a ready-made picture for slow phones (red = light from the left, green = light from the right, blue = light from above, alpha = cover; xy = turn). */
const blank=new THREE.DataTexture(new Uint8Array(4),1,1); blank.needsUpdate=true;
export const clouds={uDome:{value:blank},uDomR:{value:new THREE.Vector4(1,0,0,0)},uKeyD:{value:null},uKeyE:{value:null}}; // uDomR: cos and sin of the drift, picture ready
let asked=false; export let domeStart=Math.random()*6.283; export const domeAt=a=>{domeStart=a;};
async function loadDome(ctx){ asked=true; try{ const o={premultiplyAlpha:'none',colorSpaceConversion:'none'}, r=await fetch((ctx.base||'')+'tex/sky_c.webp'); if(!r.ok)throw Error('sky_c '+r.status); let bm=await createImageBitmap(await r.blob(),o); if(ctx.quality<1){const q=await createImageBitmap(bm,{...o,resizeWidth:bm.width>>1,resizeHeight:bm.height>>1,resizeQuality:'medium'});bm.close();bm=q;}
  const t=new THREE.Texture(bm); t.flipY=false;t.premultiplyAlpha=false;t.colorSpace=THREE.NoColorSpace;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=2;t.onUpdate=()=>{bm.close?.();t.onUpdate=null;}; t.needsUpdate=true; if(!asked)return false; clouds.uDome.value=t; clouds.uDomR.value.z=1; return true; }catch(e){ console.warn('clouds',e); setTimeout(()=>{asked=false;},2e4); return false; } }
export const skyU={uLut:{value:null},uAz:{value:new THREE.Vector4()}}; // the sky table, for puddles
export const DOMFN=`uniform sampler2D uDome; uniform vec4 uDomR; uniform vec3 uKeyD,uKeyE;
vec2 domAt(vec3 d){ float e=asin(clamp(d.y,0.,1.))/1.5707963,r=(1.55-sqrt(.2025+2.2*e))/1.1; return normalize(d.xz+1e-5)*r; }
vec3 domMove(vec3 d,vec2 o){ d.y=max(d.y,0.); return normalize(vec3(d.x+o.x*d.y,d.y,d.z+o.y*d.y)); }
vec2 domUv(vec3 d){ if(uDomR.z>1.5) return domAt(domMove(d,uDomR.xy))*.5+.5; vec2 v=domAt(d); return vec2(v.x*uDomR.x-v.y*uDomR.y,v.x*uDomR.y+v.y*uDomR.x)*.5+.5; }
vec4 domReal(vec4 q,vec3 d,vec3 E,vec3 A,vec3 hz,float lid){ float s=q.r*q.r*2.,air=exp(-.052/max(d.y+.012,.016)); vec3 c=lid>.5?hz*(1.+1.6*d.y)*(.14+.92*s+.22*s*s)*mix(vec3(.90,.98,1.07),vec3(1.05,1.01,.95),smoothstep(.25,1.1,s)):(E*s+(A*uAz.w*mix(.92,1.26,q.b)*vec3(.92,1.,1.13)+E*(1.-q.b)*vec3(.066,.062,.050))*q.g)*.31831; return vec4(mix(hz,c,air),q.a*smoothstep(.001,.028,d.y)); }
vec4 domLit(vec4 q,vec3 d,vec3 S,vec3 E,vec3 A,vec3 hz){ if(uDomR.z>1.5) return domReal(q,d,E,A,hz,uDomR.w); q.rgb*=q.rgb; vec2 v=normalize(d.xz+1e-5),s=normalize(S.xz+1e-5); float sn=dot(vec2(-v.y,v.x),s),cs=dot(v,s),fr=.5*(q.r+q.g),wv=clamp(S.y,0.,1.),wh=sqrt(1.-wv*wv);
 float lit=q.b*wv*.9+wh*(abs(sn)*(sn>0.?q.g:q.r)+(cs<0.?-cs*fr*1.25:cs*(fr*.45+(1.-q.a)*.7))); vec3 c=(E*vec3(.80,.96,1.20)*1.42*lit+A*vec3(.70,1.03,1.22)*(.30+.70*q.b))*.31831;
 float k=smoothstep(0.,.22,d.y); return vec4(mix(hz,c,k*.93+.05),q.a*smoothstep(.004,.05,d.y)); }
// deep blue air overhead, pale at the horizon. With a low sun the colors of the real air take over
vec3 skyNew(vec3 col,vec3 d,float nt){ float L=max(dot(col,vec3(.2126,.7152,.0722)),0.),e=smoothstep(.0,.42,d.y); return mix(col,L*mix(vec3(1.0,1.06,1.06),vec3(.52,1.0,1.84),e)*mix(1.,1.16,e),uAz.z*(1.-nt)); }`;
const FS=`precision highp float; varying vec3 vD; ${SKYFN}
${DOMFN}
uniform sampler2D uNoise,uCloud;
#ifndef COV_LK
#define COV_LK
uniform vec4 covLook;
#endif
 uniform vec3 uSunD,uSunE,uMoonD,uMoonE,uAmb,uGnd; uniform vec4 uCl; /* cover, overcast, time, night */ uniform float uEnv; uniform vec4 uMist; uniform sampler2D uDom2; uniform vec4 uDomQ; uniform vec3 uKeyF; uniform vec2 uObs;
#include <common>
#include <dithering_pars_fragment>
vec2 gX,gY; float cR(vec2 p){ return textureGrad(uCloud,p,gX,gY).r; }
/** the living sky: the picture of the moment, and while a newer one comes in, a bit of both */
vec4 cloudNew(vec3 d,vec3 hz){ vec2 f=d.xz/(max(d.y,0.)+.10)*1.7+uObs; float n=uEnv>.5?0.:(texture2D(uCloud,f*.21).g-.53)*.55+(texture2D(uCloud,f*.57+.3).g-.53)*(covLook.y>.5?.55:.2);
 vec4 q=texture2D(uDome,domAt(domMove(d,uDomR.xy))*.5+.5); q.a=clamp(q.a+n*2.*q.a*(1.-q.a),0.,1.); q.a=mix(q.a,smoothstep(.02,.94,q.a),.7); q.r*=1.+n*.16; vec4 a=domReal(q,d,uKeyE,uAmb,hz,uDomR.w); if(uDomQ.z>.995||uEnv>.5) return a;
 q=texture2D(uDom2,domAt(domMove(d,uDomQ.xy))*.5+.5); q.a=clamp(q.a+n*2.*q.a*(1.-q.a),0.,1.); q.a=mix(q.a,smoothstep(.02,.94,q.a),.7); q.r*=1.+n*.16; vec4 b=domReal(q,d,uKeyF,uAmb,hz,uDomQ.w); float w=mix(b.a,a.a,uDomQ.z); return vec4(mix(b.rgb*b.a,a.rgb*a.a,uDomQ.z)/max(w,1e-4),w); }
void main(){ vec3 d=normalize(vD); vec3 h=vec3(d.x,max(d.y,0.),d.z); vec3 col=skyLut(normalize(h)); if(covLook.x<.5){ float L=dot(col,vec3(.2126,.7152,.0722)); col=mix(vec3(L),col,1.22)*mix(vec3(1.22),vec3(.92,1.10,1.30),smoothstep(.02,.45,d.y)*(1.-uCl.w)); }
 if(covLook.x>.5) col=skyNew(col*(1.12+.10*uCl.w),d,max(uCl.w,uCl.y*.9));
 vec2 dUv=domUv(vec3(d.x,max(d.y,.003),d.z));
 float sd=dot(d,uSunD); vec3 T=uSunE;
 float above=smoothstep(-.012,.004,d.y);
 vec3 disc=T*(smoothstep(.99998,.999992,sd)*900.+pow(max(sd,0.),2600.)*3.+pow(max(sd,0.),380.)*.35+pow(max(sd,0.),40.)*.035)*(1.-uEnv*.9);
 float md=dot(d,uMoonD); if(uCl.w>0.){ vec2 q=(d-uMoonD*md).xz*180.; float m=smoothstep(.999965,.99998,md); float mt=texture2D(uNoise,q*.12+.3).r; disc+=m*vec3(.92,.9,.84)*(.55+.6*smoothstep(.35,.7,mt))*uCl.w*1.1+uMoonE*(pow(max(md,0.),900.)*1.5+pow(max(md,0.),60.)*.12);
  if(uEnv<.5){ vec3 s=d*330.; vec3 ip=floor(s); vec3 r=fract(sin(vec3(dot(ip,vec3(127.1,311.7,74.7)),dot(ip,vec3(269.5,183.3,246.1)),dot(ip,vec3(113.5,271.9,124.6))))*43758.5453); float br=pow(r.x,260.)*2.6+step(.996,r.y)*.10; vec3 c=ip+.5+(r-.5)*.6; float g=exp(-dot(s-c,s-c)*14.); col+=vec3(.9,.95,1.1)*br*g*uCl.w*smoothstep(.02,.3,d.y)*.6; } }
 float cov=uCl.x; float occ=0.;
 if(d.y>.004){ // cumulus deck: a short march through a slab, so clouds get flat grey bases, lit flanks and depth
  float k=1./(d.y+.035); vec2 w=vec2(uCl.z*.00042,uCl.z*.00017); vec2 sh=uSunD.xz/(.42+uSunD.y)*.030; gX=dFdx(d.xz*k)*.105; gY=dFdy(d.xz*k)*.105; float T=1.,sum=0.; vec3 acc=vec3(0.);
  if(covLook.x>.5&&uDomR.z>1.5){ vec4 c=cloudNew(d,skyNew(skyLut(normalize(vec3(d.x,.015,d.z)))*1.12,vec3(0.,.015,0.),max(uCl.w,uCl.y*.9))); col=mix(col,c.rgb,c.a); occ=c.a; }
  else if(covLook.x>.5){ if(uCl.y<.5&&cov>.01&&uDomR.z>.5){ vec4 q=texture2D(uDome,dUv); // heaps of cloud from the ready-made sky picture, lit for the sun of the moment
   float n=texture2D(uCloud,dUv*4.6+.2).g-.53; if(covLook.y>.5&&uEnv<.5){ n=n*.62+(texture2D(uCloud,dUv*11.3).g-.53)*.5; } q.a=smoothstep(.10,.86,q.a+n*3.2*q.a*(1.-q.a)); q.rgb*=1.+n*.20;
   vec4 c=domLit(q,d,uKeyD,uKeyE,uAmb,skyNew(skyLut(normalize(vec3(d.x,.015,d.z))),vec3(0.,.015,0.),uCl.w)); col=mix(col,c.rgb,c.a); occ=c.a; } }
  else if(uCl.y<.5&&cov>.01){ float thr=1.-cov; vec2 dt=vec2(textureGrad(uCloud,d.xz*k*.33+w*2.2,gX*3.14,gY*3.14).g-.5);
   vec3 E=uSunE*.31831,A=uAmb*.31831; float ph=.85+1.5*pow(max(sd,0.),10.)*.8; 
   for(int i=0;i<CSTEPS;i++){ float hh=float(i)/float(CSTEPS-1); vec2 p=d.xz*k*(1.+.085*hh)*.105+w+dt*.008; float n=cR(p); float q=n+dt.x*.075*(.5+hh)-thr-hh*hh*.20; float den=smoothstep(.0,.07,q);
    if(den>.003){ float occS=smoothstep(-.02,.20,cR(p+sh*(1.-hh*.6))-thr-.12*hh); float lit=mix(1.12,.60,smoothstep(.30,.62,occS*(1.-hh*.45))); vec3 c=mix(vec3(dot(E,vec3(.333))),E,.35)*ph*lit*1.02+A*mix(.95,1.10,hh)*vec3(.94,1.,1.14); float a=1.-exp(-den*den*(3.-2.*den)*10./float(CSTEPS)); acc+=T*a*c; sum+=T*a; T*=1.-a; if(T<.04)break; } }
   if(sum>.001){ vec3 hz=skyLut(normalize(vec3(d.x,.015,d.z))); acc/=sum; float air=smoothstep(.0,.30,d.y); acc=mix(hz,acc,air*.95+.03); float al=(1.-T)*smoothstep(.004,.06,d.y); col=mix(col,acc,al); occ=al; } }
  // thin high cirrus
  vec2 q=d.xz/(d.y+.14); float ci=texture2D(uCloud,vec2(q.x*.10+q.y*.035,q.y*.115-q.x*.03)+uCl.z*.00006+.21,1.5).b; col=mix(col,uSunE*.29+uAmb*.27,ci*.05*(1.-.55*covLook.x)*(1.-occ)*(1.-uCl.y)*smoothstep(.03,.35,d.y));
  if(uDomR.z>1.5&&covLook.x>.5&&uCl.y>.5) occ=1.;
  else if(uCl.y>.5&&covLook.x>.5){ vec2 o=d.xz/(d.y+.17),w=vec2(uCl.z*.0012,uCl.z*.0005); vec2 g1=dFdx(o),g2=dFdy(o); float a=textureGrad(uCloud,o*.055+w,g1*.055,g2*.055).r,b=textureGrad(uCloud,o*.150+w*1.6+.31,g1*.15,g2*.15).g,c=textureGrad(uCloud,o*.39+w*2.4+.7,g1*.39,g2*.39).g,s=textureGrad(uCloud,o*.055+w+uSunD.xz*.016,g1*.055,g2*.055).r;
   float h=a*.60+b*.46+c*.18-.10,t=smoothstep(.22,.92,h),el=smoothstep(.015,.26,d.y); vec3 k=mix(vec3(1.34,1.33,1.30),vec3(.50,.54,.60),t)*(1.+clamp((a-s)*1.5,-.22,.30)); k*=1.+.35*pow(max(sd,0.),6.)*(1.-t); col*=mix(vec3(1.),k,el*uCl.y); occ=1.; }
  else if(uCl.y>.5){ vec2 o=d.xz/(d.y+.16); float n=texture2D(uNoise,o*.05+uCl.z*.0004).r*.6+texture2D(uNoise,o*.17+uCl.z*.0009).r*.4; col*=mix(1.,.72+.6*n,smoothstep(.02,.35,d.y)*uCl.y); occ=1.; } }
 col+=disc*above*(1.-occ*.985)*(1.-uCl.y);
 if(uMist.x>0.&&covLook.x>.5){ vec3 hz=skyLut(normalize(vec3(d.x,.02,d.z))); float lo=max(uMist.x*exp(-clamp((cameraPosition.y-uMist.z)*uMist.y,-3.,60.))/uMist.y,.0),tr=exp(-(lo*2.4+.30)/max(d.y+.02,.02)); hz=mix(hz,vec3(dot(hz,vec3(.3,.6,.1))),.55)*1.22+uSunE*.10*pow(max(sd,0.),9.); col=mix(hz,col,uEnv>.5?tr*.5:tr); }
 if(d.y<0.){ vec3 g=uEnv>.5?uGnd:col; col=mix(col,g,smoothstep(0.,-.12,d.y)); }
 gl_FragColor=vec4(col,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 #include <dithering_fragment>
}`;
/** how much of the film's own blue goes into the sky: a good part of it at noon, little when the sun is low and the real colors are the show */
export const blueOf=E=>{ const k=Math.min(1,Math.max(0,(E.sunDir.y-.05)/.42)); return .30+.36*k*k*(3-2*k); };
export function createSky(ctx,env,noise,cloud){
  const real=createClouds(ctx,env);
  ctx.renderer.domElement.addEventListener('webglcontextrestored',()=>{asked=false;clouds.uDome.value=blank;clouds.uDomR.value.z=0;real.lost();}); // the picture is let go once it is on the graphics chip
  skyU.uLut.value=env.lut; const u={...skyU,uNoise:{value:noise},uCloud:{value:cloud},uSunD:{value:new THREE.Vector3()},uSunE:{value:new THREE.Vector3()},uMoonD:{value:new THREE.Vector3()},uMoonE:{value:new THREE.Vector3()},uAmb:{value:new THREE.Vector3()},uGnd:{value:new THREE.Vector3()},uCl:{value:new THREE.Vector4()},uEnv:{value:0},uMist:{value:new THREE.Vector4()},...lookU,...clouds,uDom2:{value:blank},uDomQ:{value:new THREE.Vector4(0,0,1,0)},uKeyF:{value:new THREE.Vector3()},uObs:{value:new THREE.Vector2()}}; clouds.uKeyD.value=ctx.u.uSun.value; clouds.uKeyE.value=new THREE.Vector3();
  const mk=e=>new THREE.ShaderMaterial({vertexShader:VS,fragmentShader:FS,uniforms:{...u,uEnv:{value:e}},side:THREE.BackSide,depthWrite:false,depthTest:!e,defines:{CSTEPS:e?2:ctx.quality>1?5:4},fog:false,toneMapped:!e});
  const geo=new THREE.IcosahedronGeometry(1,3),dome=new THREE.Mesh(geo,mk(0)); dome.frustumCulled=false; dome.renderOrder=900; dome.name='sky'; ctx.scene.add(dome); const d2=new THREE.Mesh(geo,mk(1)); d2.frustumCulled=false; env.envScene.add(d2);
  const cp=(v,a)=>v.set(a[0],a[1],a[2]);
  const f=E=>{if(E.haze)u.uMist.value.copy(E.haze.covMist.value); if(clouds.uDomR.value.z<1.5){const kc=ctx.u.uSunCol.value;clouds.uKeyE.value.set(kc.r,kc.g,kc.b);} u.uAz.value.set(E.sunHoriz[0],E.sunHoriz[1],blueOf(E),E.held??1); u.uSunD.value.copy(E.sunDir);cp(u.uSunE.value,E.sunE);u.uMoonD.value.copy(E.moonDir);cp(u.uMoonE.value,E.moonE); const a=ctx.u.uSkyCol.value,g=ctx.u.uGroundCol.value; u.uAmb.value.set(a.r,a.g,a.b);u.uGnd.value.set(g.r/Math.PI,g.g/Math.PI,g.b/Math.PI); u.uCl.value.set(E.cloud,E.ov>.5?1:E.ov,ctx.u.uTime.value,E.night);};
  env.listeners.push(f);
  real.out=u; const old=()=>{clouds.uDome.value=blank;u.uDom2.value=blank;clouds.uDomR.value.set(1,0,0,0);asked=false;env.dirty=true;};
  return {mesh:dome,uniforms:u,real,update(dt=0,busy=false){ const t=ctx.u.uTime.value;u.uCl.value.z=t; if(env.haze)u.uMist.value.z=env.haze.covMist.value.z; const on=LK.x>0&&LK.y>0&&ctx.quality>0&&!real.bad; if(real.on&&!on){real.free();old();} real.on=on; if(!LK.x)return;
    if(on){ const r=real.ready; real.update(dt,busy); if(real.ready&&!r){env.wantEnv=true;env.envAge=1e9;ctx.wake?.();} return; }
    if(!asked)loadDome(ctx).then(ok=>{if(ok){env.wantEnv=true;ctx.wake?.();}}); const a=domeStart+t*.0011;clouds.uDomR.value.x=Math.cos(a);clouds.uDomR.value.y=Math.sin(a);}};
}
