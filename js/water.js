// Lakes, ponds, rivers (per-tile sheets cut by the lidar shoreline) and streams (strips from world/water.json).
import * as THREE from '../lib/three.module.js';
import {SKYFN} from './sky.js';
export function createWater(ctx,env,far,noise){
  const u=ctx.u, uni={uLut:{value:env.lut},uAz:{value:new THREE.Vector4()},tNoise:{value:noise},tN:{value:null},uTime:u.uTime,uSunD:{value:new THREE.Vector3()},uSunE:{value:new THREE.Vector3()},uAmb:{value:new THREE.Vector3()},uSnow:u.uSnow,uWindA:{value:1},fT:{value:far?far.tT:null},uOv:{value:0},uIce:{value:0},uTree:{value:new THREE.Vector3()},uNight:u.uNight};
  // wave normal map, tileable, generated once
  { const S=256,h=new Float32Array(S*S),W=[]; let seed=7; const R=()=>(seed=(seed*16807)%2147483647)/2147483647; for(let i=0;i<46;i++){const f=3+Math.floor(R()*22),a=R()*6.283; const kx=Math.round(Math.cos(a)*f*(R()<.7?1:.6)),ky=Math.round(Math.sin(a)*f*.8); const k=Math.hypot(kx,ky)||1; W.push([kx,ky,R()*6.283,1/k**1.15]);}
    for(let y=0;y<S;y++)for(let x=0;x<S;x++){let v=0;for(const w of W){const s=Math.sin((x*w[0]+y*w[1])/S*6.28318+w[2]);v+=w[3]*(1-Math.abs(s))*1.3+w[3]*s*.5;}h[y*S+x]=v;}
    const d=new Uint8Array(S*S*4); for(let y=0;y<S;y++)for(let x=0;x<S;x++){const g=(a,b)=>h[((y+b)&255)*S+((x+a)&255)],nx=(g(-1,0)-g(1,0))*1.6,ny=(g(0,-1)-g(0,1))*1.6,o=(y*S+x)*4;d[o]=Math.max(0,Math.min(255,127.5+nx*110));d[o+1]=Math.max(0,Math.min(255,127.5+ny*110));d[o+2]=128;d[o+3]=255;}
    const t=new THREE.DataTexture(d,S,S,THREE.RGBAFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;uni.tN.value=t; }
  const mat=(stream)=>new THREE.ShaderMaterial({uniforms:uni,transparent:true,depthWrite:false,fog:true,defines:{...(stream?{STREAM:1}:{}),...(ctx.quality>0&&far?{REFL:ctx.quality>1?14:9}:{})},
   vertexShader:`attribute float aDep; varying float vDep; varying vec3 vW;
#include <common>
#include <fog_pars_vertex>
void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vDep=aDep; vec4 mvPosition=viewMatrix*w; gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`,fragmentShader:`precision highp float; varying float vDep; varying vec3 vW; ${SKYFN}
uniform sampler2D tNoise,tN; uniform highp sampler2D fT; uniform float uTime,uSnow,uOv,uIce,uNight,uWindA; uniform vec3 uSunD,uSunE,uAmb,uTree;
#include <common>
#include <fog_pars_fragment>
#include <dithering_pars_fragment>
float farTop(vec2 p){ return textureLod(fT,(p-vec2(-7680.,-7168.))/vec2(15360.,14336.),0.).r; }
void main(){ vec3 V=normalize(vFogW); float d=length(vFogW); vec2 p=vW.xz; float dep=vDep;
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
 gl_FragColor=vec4(c,a);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 #include <dithering_fragment>
}`});
  const mL=mat(false),mS=mat(true); mL.polygonOffset=true;
  env.listeners.push(E=>{uni.uAz.value.set(E.sunHoriz[0],E.sunHoriz[1],0,0);uni.uSunD.value.copy(u.uSun.value);const c=u.uSunCol.value,s=u.uSkyCol.value;uni.uSunE.value.set(c.r,c.g,c.b);uni.uAmb.value.set(s.r,s.g,s.b);uni.uOv.value=E.ov;uni.uIce.value=ctx.season==='winter'?1:0;uni.uWindA.value=E.weather==='mist'?.25:E.weather==='overcast'?1.25:.8; const q=ctx.season; uni.uTree.value.set(...(q==='fall'?[.17,.10,.045]:q==='winter'?[.12,.115,.11]:[.055,.075,.03])); });
  let streams=[];
  const grp=new THREE.Group(); ctx.scene.add(grp);
  return {mat:mL,uni,
    add(tile,w){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(w.pos,3));g.setAttribute('aDep',new THREE.BufferAttribute(w.dep,1));g.setIndex(new THREE.BufferAttribute(w.idx,1));g.computeBoundingSphere();const m=new THREE.Mesh(g,mL);m.renderOrder=1;m.name='water';tile.group.add(m);tile.water=m;},
    addStreams(tile){ // strips for named and unnamed brooks inside this tile
      if(!streams.length)return; const P=[],D=[],I=[],x0=tile.cx-256,x1=tile.cx+256,z0=tile.cz-256,z1=tile.cz+256; const list=buckets.get(tile.i+'_'+tile.j)||[];
      for(const [s,k] of list){const p=s.pts; if(tile.water&&ctx.cover((p[k*3]+p[k*3+3])/2,(p[k*3+1]+p[k*3+4])/2)===8)continue; const wq=q=>Math.max(.5,(s.ws&&s.ws[q])||s.w||1.2)/2; const pt=q=>{const a=Math.max(0,q-1)*3,b=Math.min(p.length/3-1,q+1)*3,dx=p[b]-p[a],dz=p[b+1]-p[a+1],l=Math.hypot(dx,dz)||1,X=p[q*3],Z=p[q*3+1]; let y=p[q*3+2]; const g=ctx.height(X,Z); if(g!=null) y=(y==null||Math.abs(y-g)>1.5)?g+.06:Math.max(y,g+.04); const w=wq(q),o=P.length/3; P.push(X-dz/l*w*1.25-tile.cx,y,Z+dx/l*w*1.25-tile.cz, X-tile.cx,y,Z-tile.cz, X+dz/l*w*1.25-tile.cx,y,Z-dx/l*w*1.25-tile.cz);D.push(0,.5,0);return o;}; const a=pt(k),b=pt(k+1); for(const q of [0,1])I.push(a+q,a+q+1,b+q,b+q,a+q+1,b+q+1);}
      if(!I.length)return; const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('aDep',new THREE.Float32BufferAttribute(D,1));g.setIndex(I);g.computeBoundingSphere();const m=new THREE.Mesh(g,mS);mS.side=THREE.DoubleSide;m.renderOrder=2;tile.group.add(m);tile.stream=m; },
    remove(tile){for(const k of['water','stream'])if(tile[k]){tile[k].geometry.dispose();tile[k]=null;}},
    setStreams(l){streams=l||[];buckets.clear();for(const s of streams){const p=s.pts;for(let k=0;k+5<p.length;k+=3){const x=(p[k]+p[k+3])/2,z=(p[k+1]+p[k+4])/2,b=Math.floor((x+7680)/512)+'_'+Math.floor((z+7168)/512);let a=buckets.get(b);if(!a)buckets.set(b,a=[]);a.push([s,k/3]);}}},
    setQuality(){for(const m of[mL,mS]){if(ctx.quality>0&&far)m.defines.REFL=ctx.quality>1?14:9;else delete m.defines.REFL;m.needsUpdate=true;}} };
}
const buckets=new Map();
