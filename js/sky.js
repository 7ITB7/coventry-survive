// Sky dome: atmosphere table, sun/moon discs, stars, two cloud decks. Also feeds the reflection probe.
import * as THREE from '../lib/three.module.js';
import {lookU} from './look.js';
const VS=`varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position*100.,1.); gl_Position=p.xyww; gl_Position.z*=.9999995; }`;
export const SKYFN=`uniform sampler2D uLut; uniform vec4 uAz; // xy = sun azimuth dir
vec3 skyLut(vec3 d){ float l=length(d.xz); float c=l>1e-4?clamp(dot(d.xz/l,uAz.xy),-1.,1.):0.; float e=asin(clamp(d.y,0.,1.))/1.5707963; return texture2D(uLut,vec2((acos(c)/3.14159265*63.+.5)/64.,(sqrt(e)*47.+.5)/48.)).rgb; }`;
const FS=`precision highp float; varying vec3 vD; ${SKYFN}
uniform sampler2D uNoise,uCloud;
#ifndef COV_LK
#define COV_LK
uniform vec4 covLook;
#endif
 uniform vec3 uSunD,uSunE,uMoonD,uMoonE,uAmb,uGnd; uniform vec4 uCl; /* cover, overcast, time, night */ uniform float uEnv;
#include <common>
#include <dithering_pars_fragment>
vec2 gX,gY; float cR(vec2 p){ return textureGrad(uCloud,p,gX,gY).r; }
void main(){ vec3 d=normalize(vD); vec3 h=vec3(d.x,max(d.y,0.),d.z); vec3 col=skyLut(normalize(h)); { float L=dot(col,vec3(.2126,.7152,.0722)); col=mix(vec3(L),col,1.22)*mix(vec3(1.22),vec3(.92,1.10,1.30),smoothstep(.02,.45,d.y)*(1.-uCl.w)); }
 if(covLook.x>.5){ float L=dot(col,vec3(.2126,.7152,.0722)), dy=1.-uCl.w; float e=smoothstep(.0,.42,d.y); vec3 tq=max(L,.0)*mix(vec3(1.0,1.10,1.02),vec3(.36,1.20,1.32),e)*mix(1.,1.16,e); col=mix(col,tq,.86*dy); }
 float sd=dot(d,uSunD); vec3 T=uSunE;
 float above=smoothstep(-.012,.004,d.y);
 vec3 disc=T*(smoothstep(.99998,.999992,sd)*900.+pow(max(sd,0.),2600.)*3.+pow(max(sd,0.),380.)*.35+pow(max(sd,0.),40.)*.035)*(1.-uEnv*.9);
 float md=dot(d,uMoonD); if(uCl.w>0.){ vec2 q=(d-uMoonD*md).xz*180.; float m=smoothstep(.999965,.99998,md); float mt=texture2D(uNoise,q*.12+.3).r; disc+=m*vec3(.92,.9,.84)*(.55+.6*smoothstep(.35,.7,mt))*uCl.w*1.1+uMoonE*(pow(max(md,0.),900.)*1.5+pow(max(md,0.),60.)*.12);
  if(uEnv<.5){ vec3 s=d*330.; vec3 ip=floor(s); vec3 r=fract(sin(vec3(dot(ip,vec3(127.1,311.7,74.7)),dot(ip,vec3(269.5,183.3,246.1)),dot(ip,vec3(113.5,271.9,124.6))))*43758.5453); float br=pow(r.x,260.)*2.6+step(.996,r.y)*.10; vec3 c=ip+.5+(r-.5)*.6; float g=exp(-dot(s-c,s-c)*14.); col+=vec3(.9,.95,1.1)*br*g*uCl.w*smoothstep(.02,.3,d.y)*.6; } }
 float cov=uCl.x; float occ=0.;
 if(d.y>.004){ // cumulus deck: a short march through a slab, so clouds get flat grey bases, lit flanks and depth
  float k=1./(d.y+.035); vec2 w=vec2(uCl.z*.00042,uCl.z*.00017); vec2 sh=uSunD.xz/(.42+uSunD.y)*.030; gX=dFdx(d.xz*k)*.105; gY=dFdy(d.xz*k)*.105; float T=1.,sum=0.; vec3 acc=vec3(0.);
  if(covLook.x>.5){ if(uCl.y<.5&&cov>.01){ // big soft heaps of cloud: a slab with a flat base, eaten into by finer puffs
   float thr=.625-cov*.30; k=1./(d.y+.11); gX=dFdx(d.xz*k)*.105; gY=dFdy(d.xz*k)*.105; vec3 E=uSunE*.31831,A=uAmb*.31831; float ph=1.+1.3*pow(max(sd,0.),6.); int NS=covLook.y>.5?7:3;
   for(int i=0;i<7;i++){ if(i>=NS) break; float hh=float(i)/float(NS-1); vec2 p=d.xz*k*(1.+.16*hh)*.105+w*.6+.13; float n=cR(p); float pf=textureGrad(uCloud,p*2.3+w,gX*2.3,gY*2.3).g; float body=smoothstep(-.015,.075,n-thr); float q=n+(pf-.62)*(.13+.10*hh)*body; if(covLook.y>.5) q+=(textureGrad(uCloud,p*6.1-w,gX*6.1,gY*6.1).g-.55)*.055*body; q-=thr+hh*hh*.24;
    float den=smoothstep(.0,.085,q); if(den>.003){ float occS=smoothstep(-.04,.30,cR(p+sh*1.1*(1.-hh*.5))-thr-.18*hh); float lit=mix(1.02,.40,occS*(1.-hh*.5))*mix(.80,1.06,hh); vec3 c=E*vec3(.96,.98,.97)*ph*lit+A*mix(.50,.86,hh)*vec3(.84,1.02,1.12); float a=1.-exp(-den*9./float(NS)); acc+=T*a*c; sum+=T*a; T*=1.-a; if(T<.04) break; } }
   if(sum>.001){ vec3 hz=skyLut(normalize(vec3(d.x,.015,d.z))); acc/=sum; acc=mix(hz*vec3(1.04,1.05,.98),acc,smoothstep(.0,.20,d.y)*.95+.05); float al=(1.-T)*smoothstep(.004,.05,d.y); col=mix(col,acc,al); occ=al; } } }
  else if(uCl.y<.5&&cov>.01){ float thr=1.-cov; vec2 dt=vec2(textureGrad(uCloud,d.xz*k*.33+w*2.2,gX*3.14,gY*3.14).g-.5);
   vec3 E=uSunE*.31831,A=uAmb*.31831; float ph=.85+1.5*pow(max(sd,0.),10.)*.8; 
   for(int i=0;i<CSTEPS;i++){ float hh=float(i)/float(CSTEPS-1); vec2 p=d.xz*k*(1.+.085*hh)*.105+w+dt*.008; float n=cR(p); float q=n+dt.x*.075*(.5+hh)-thr-hh*hh*.20; float den=smoothstep(.0,.07,q);
    if(den>.003){ float occS=smoothstep(-.02,.20,cR(p+sh*(1.-hh*.6))-thr-.12*hh); float lit=mix(1.12,.60,smoothstep(.30,.62,occS*(1.-hh*.45))); vec3 c=mix(vec3(dot(E,vec3(.333))),E,.35)*ph*lit*1.02+A*mix(.95,1.10,hh)*vec3(.94,1.,1.14); float a=1.-exp(-den*den*(3.-2.*den)*10./float(CSTEPS)); acc+=T*a*c; sum+=T*a; T*=1.-a; if(T<.04)break; } }
   if(sum>.001){ vec3 hz=skyLut(normalize(vec3(d.x,.015,d.z))); acc/=sum; float air=smoothstep(.0,.30,d.y); acc=mix(hz,acc,air*.95+.03); float al=(1.-T)*smoothstep(.004,.06,d.y); col=mix(col,acc,al); occ=al; } }
  // thin high cirrus
  vec2 q=d.xz/(d.y+.14); float ci=texture2D(uCloud,vec2(q.x*.10+q.y*.035,q.y*.115-q.x*.03)+uCl.z*.00006+.21,1.5).b; col=mix(col,uSunE*.29+uAmb*.27,ci*.05*(1.-.55*covLook.x)*(1.-occ)*(1.-uCl.y)*smoothstep(.03,.35,d.y));
  if(uCl.y>.5){ vec2 o=d.xz/(d.y+.16); float n=texture2D(uNoise,o*.05+uCl.z*.0004).r*.6+texture2D(uNoise,o*.17+uCl.z*.0009).r*.4; col*=mix(1.,.72+.6*n,smoothstep(.02,.35,d.y)*uCl.y); occ=1.; } }
 col+=disc*above*(1.-occ*.985)*(1.-uCl.y);
 if(d.y<0.){ vec3 g=uEnv>.5?uGnd:col; col=mix(col,g,smoothstep(0.,-.12,d.y)); }
 gl_FragColor=vec4(col,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 #include <dithering_fragment>
}`;
export function createSky(ctx,env,noise,cloud){
  const u={uLut:{value:env.lut},uAz:{value:new THREE.Vector4()},uNoise:{value:noise},uCloud:{value:cloud},uSunD:{value:new THREE.Vector3()},uSunE:{value:new THREE.Vector3()},uMoonD:{value:new THREE.Vector3()},uMoonE:{value:new THREE.Vector3()},uAmb:{value:new THREE.Vector3()},uGnd:{value:new THREE.Vector3()},uCl:{value:new THREE.Vector4()},uEnv:{value:0},...lookU};
  const mk=e=>new THREE.ShaderMaterial({vertexShader:VS,fragmentShader:FS,uniforms:{...u,uEnv:{value:e}},side:THREE.BackSide,depthWrite:false,depthTest:!e,defines:{CSTEPS:e?2:ctx.quality>1?5:4},fog:false,toneMapped:!e});
  const geo=new THREE.IcosahedronGeometry(1,3),dome=new THREE.Mesh(geo,mk(0)); dome.frustumCulled=false; dome.renderOrder=900; dome.name='sky'; ctx.scene.add(dome); const d2=new THREE.Mesh(geo,mk(1)); d2.frustumCulled=false; env.envScene.add(d2);
  const cp=(v,a)=>v.set(a[0],a[1],a[2]);
  const f=E=>{u.uAz.value.set(E.sunHoriz[0],E.sunHoriz[1],0,0); u.uSunD.value.copy(E.sunDir);cp(u.uSunE.value,E.sunE);u.uMoonD.value.copy(E.moonDir);cp(u.uMoonE.value,E.moonE); const a=ctx.u.uSkyCol.value,g=ctx.u.uGroundCol.value; u.uAmb.value.set(a.r,a.g,a.b);u.uGnd.value.set(g.r/Math.PI,g.g/Math.PI,g.b/Math.PI); u.uCl.value.set(E.cloud,E.ov>.5?1:E.ov,ctx.u.uTime.value,E.night);};
  env.listeners.push(f);
  return {mesh:dome,uniforms:u,update(){u.uCl.value.z=ctx.u.uTime.value;}};
}
