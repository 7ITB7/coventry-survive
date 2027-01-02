// Near terrain: 2 m lidar mesh per tile (4 chunks of 256 m, 5 index LODs with skirts) and the ground-cover splat material.
import * as THREE from '../lib/three.module.js';
import {CLS,SEASONS,srgb} from './palette.js';
import {LK,GROUND} from './look.js';
import {splat} from './decode.js';
import {eroU,createErosion} from './erosion.js';
const N=257,NN=N*N,CH=128,LODS=5,SK=NN; export const VERTS=NN+6*N;
let sharedPos=null; const sharedIdx=[];
function shared(){ if(sharedPos)return; const p=new Float32Array(VERTS*3); let q=0; const put=(x,y,s)=>{p[q++]=x*2-256;p[q++]=s;p[q++]=y*2-256;};
  for(let y=0;y<N;y++)for(let x=0;x<N;x++)put(x,y,0); for(const y of[0,CH,2*CH])for(let x=0;x<N;x++)put(x,y,1); for(const x of[0,CH,2*CH])for(let y=0;y<N;y++)put(x,y,1);
  sharedPos=new THREE.BufferAttribute(p,3);
  for(let c=0;c<4;c++){const x0=(c&1)*CH,y0=(c>>1)*CH,L=[]; for(let l=0;l<LODS;l++){const s=1<<l,n=CH/s,a=new Uint32Array(n*n*6+n*4*6); let k=0;
      for(let y=0;y<n;y++)for(let x=0;x<n;x++){const v=(y0+y*s)*N+x0+x*s,b=v+s,d=v+s*N,e=d+s; a[k++]=v;a[k++]=d;a[k++]=b;a[k++]=b;a[k++]=d;a[k++]=e;}
      const row=y=>SK+(y/CH)*N,col=x=>SK+3*N+(x/CH)*N;
      for(let i=0;i<n;i++){ const x=x0+i*s,y=y0+i*s; const q=(t0,t1,s0,s1)=>{a[k++]=t0;a[k++]=t1;a[k++]=s0;a[k++]=t1;a[k++]=s1;a[k++]=s0;};
        q(y0*N+x+s,y0*N+x,row(y0)+x+s,row(y0)+x); q((y0+CH)*N+x,(y0+CH)*N+x+s,row(y0+CH)+x,row(y0+CH)+x+s); q(y*N+x0,(y+s)*N+x0,col(x0)+y,col(x0)+y+s); q((y+s)*N+x0+CH,y*N+x0+CH,col(x0+CH)+y+s,col(x0+CH)+y); }
      L.push(new THREE.BufferAttribute(a,1)); } sharedIdx.push(L);} }
/** elevation on the rendered 2 m triangles; hx,hz metres inside the tile */
export function sampleH(H,lx,lz){ let fx=lx*.5,fz=lz*.5; let x=fx|0,z=fz|0; if(x<0)x=0;else if(x>255)x=255; if(z<0)z=0;else if(z>255)z=255; fx-=x;fz-=z; const k=z*N+x,a=H[k],b=H[k+1],c=H[k+N],d=H[k+N+1]; return fx+fz<=1?a+(b-a)*fx+(c-a)*fz:d+(c-d)*(1-fx)+(b-d)*(1-fz); }
const num=v=>Number.isInteger(v)?v+'.0':''+v;
export function createTerrain(ctx,env,tex){
  shared(); const {u}=ctx, uni={tAlb:{value:tex.alb},tNrm:{value:tex.nrm},tNoise:{value:tex.noise},uCls:{value:CLS.map(c=>new THREE.Vector4(c[1],1/c[2],c[3],0))},uTint:{value:CLS.map(()=>new THREE.Vector3())},uMean:{value:tex.mean.map(m=>new THREE.Vector3(...m))},
    uShD:{value:new THREE.Vector2(100,150)},uSnow:u.uSnow,uFall:u.uFall,uSunK:u.uSun,uSunC:u.uSunCol,uWint:{value:0},uDet:{value:1},...eroU}; const rain=createErosion(ctx);
  const setSeason=s=>{const k=4+SEASONS.indexOf(s); CLS.forEach((c,i)=>uni.uTint.value[i].set(...srgb(LK.x&&s!=='winter'&&GROUND[i]||c[k]))); uni.uWint.value=s==='winter'?1:0;}; setSeason(ctx.season);
  const mats=new Set();
  function material(t){ const m=new THREE.MeshLambertMaterial({side:THREE.DoubleSide}); m.defines={COV_TERRAIN:1}; m.customProgramCacheKey=()=>'covterrain'+(ctx.quality>0?1:0);
    const own={tCls:{value:t.tCls},tFar:{value:t.tFar},uOrg:{value:new THREE.Vector2(t.cx-256,t.cz-256)}}; const lq=ctx.quality>0;
    m.onBeforeCompile=s=>{ Object.assign(s.uniforms,uni,own);
      s.vertexShader='attribute float aH; varying vec2 vLoc; varying vec3 vWN;\n'+s.vertexShader.replace('#include <begin_vertex>','vec3 transformed=vec3(position.x,aH-position.y*5.,position.z); vLoc=position.xz+256.; vWN=normal;')
        .replace('#include <fog_vertex>','#include <fog_vertex>\n{ float w=gl_Position.w,b=.015+w*.0011; if(w>1.) gl_Position.z=(projectionMatrix[2][2]*(-w-b)+projectionMatrix[3][2])*(w/(w+b)); }');
      s.fragmentShader=`precision highp sampler2DArray;
uniform sampler2DArray tAlb,tNrm; uniform sampler2D tNoise,tCls,tFar; uniform vec4 uCls[16]; uniform vec3 uTint[16],uMean[14]; uniform vec2 uShD,uOrg; uniform float uSnow,uFall,uWint,uDet; uniform vec3 uSunK,uSunC; varying vec2 vLoc; varying vec3 vWN; uniform sampler2D tEr; uniform vec4 uErU;
float gShade,gAO,gSnow,gRg=.9,gSp=0.,gEr=0.; vec2 gN;
float hrd(float r){ float c=floor(r*255.+.5); return c==4.||c==10.||c==13.?1.:0.; }
vec4 lay(float l,vec2 uv,vec2 dx,vec2 dy){ return textureGrad(tAlb,vec3(uv,l),dx,dy); }
// one cover class: detail at its own scale plus a rotated, larger copy that hides the repeat. rgb relative to the layer mean, a = height
vec4 cover(int c,vec2 P,vec2 dx,vec2 dy,float ix,out vec2 n){ vec4 k=uCls[c]; float s=k.y; vec4 a,b; vec2 Q=vec2(P.y,-P.x); float s2=s*.25; vec3 m=uMean[int(k.x)];
 if(covLook.x>.5){ // real leaves, blades and stones: the tile is cut up and shifted from patch to patch so that nobody sees it repeat, and the large copy is only a soft change of tone
  float i=floor(ix),w=smoothstep(.42,.58,ix-i); vec2 oa=fract(sin(vec2(3.,7.)*(i+1.))*43.7),ob=fract(sin(vec2(3.,7.)*(i+2.))*43.7); if(c==3){ oa.y=0.;ob.y=0.; } vec2 U=P*s,o=oa; vec4 a2;
  if(w<.999) a=lay(k.x,U+oa,dx*s,dy*s); if(w>.001){ a2=lay(k.x,U+ob,dx*s,dy*s); if(w<.999){ w=smoothstep(.40,.60,w+(a2.a-a.a)*.35); a=mix(a,a2,w); } else a=a2; if(w>.5) o=ob; }
  b=textureLod(tAlb,vec3(Q*s2+.37,k.x),max(5.,log2(max(length(dx),length(dy))*s2*512.+1e-6))); vec3 r=a.rgb/m*mix(vec3(1.),b.rgb/m,.55); r=mix(vec3(dot(r,vec3(.3,.6,.1))),r,.74);
  #ifdef COV_NRM
  n=(textureGrad(tNrm,vec3(U+o,k.x),dx*s,dy*s).rg*2.-1.)*k.z*.85;
  #else
  n=vec2(0.);
  #endif
  return vec4(r*uTint[c],a.a); }
 a=lay(k.x,P*s,dx*s,dy*s); b=lay(k.x,Q*s2+.37,vec2(dx.y,-dx.x)*s2,vec2(dy.y,-dy.x)*s2); vec3 r=a.rgb/m*mix(vec3(1.),b.rgb/m,.55); r=mix(vec3(dot(r,vec3(.3,.6,.1))),r,.62);
 #ifdef COV_NRM
 n=(textureGrad(tNrm,vec3(P*s,k.x),dx*s,dy*s).rg*2.-1.)*k.z; { vec2 q=(textureGrad(tNrm,vec3(Q*s2+.37,k.x),vec2(dx.y,-dx.x)*s2,vec2(dy.y,-dy.x)*s2).rg*2.-1.)*k.z*.6; n+=vec2(-q.y,q.x); }
 #else
 n=vec2(0.);
 #endif
 return vec4(r*uTint[c],a.a*.7+b.a*.3); }
`+(lq?'#define COV_NRM\n':'')+s.fragmentShader.replace('#include <color_fragment>',`
 { vec2 P=vLoc, W=P+uOrg; vec3 wn=normalize(vWN); vec2 fw=fwidth(P); float foot=max(fw.x,fw.y); float dist=length(vViewPosition);
 vec4 n1=texture2D(tNoise,P/8.), n2=texture2D(tNoise,P/64.), n3=texture2D(tNoise,P.yx/256.+.3);
 vec4 far=texture2D(tFar,P/512.); gShade=far.a; vec3 cfar=far.rgb*far.rgb; float macro=1.+(n2.r-.5)*.38+(n3.g-.5)*.34;
 float hue=(n3.r-.5)*.55+(n2.g-.5)*.4;
 float wfar=smoothstep(.6,1.7,foot*1.25+dist*.0008); vec3 col=cfar; gN=vec2(0.); float hgt=.5; int A=1; float road=0.;
 vec4 er=vec4(.5,.5,0.,0.); float ek=0.; if(uErU.w>.5&&covLook.y>.5){ vec2 q=(W-uErU.xy)*uErU.z; float e=max(abs(q.x),abs(q.y)); if(e<.5){ er=texture2D(tEr,q+.5); ek=1.-smoothstep(.36,.49,e); if(dist<30.){ vec3 vw=normalize(vFogW); vec2 o=vw.xz/max(-vw.y,.34)*(er.b*.30*ek*smoothstep(30.,14.,dist)); P+=o; W+=o; vec4 e2=texture2D(tEr,(W-uErU.xy)*uErU.z+.5); er=mix(er,e2,.8); } } }
 if(wfar<.999){
  vec2 p=clamp(P-.5,vec2(0.),vec2(510.999)); float hd; { ivec2 i0=ivec2(floor(p)); vec2 g=fract(p); vec4 h=vec4(hrd(texelFetch(tCls,i0,0).r),hrd(texelFetch(tCls,i0+ivec2(1,0),0).r),hrd(texelFetch(tCls,i0+ivec2(0,1),0).r),hrd(texelFetch(tCls,i0+ivec2(1,1),0).r)); hd=mix(mix(h.x,h.y,g.x),mix(h.z,h.w,g.x),g.y); } // where people paved, the edge is a clean line; everywhere else it wanders
  p=P-.5+((n1.rg-.5)*.95+(n2.gr-.5)*.7)*mix(1.,.10,smoothstep(0.,.22,hd)); p=clamp(p,vec2(0.),vec2(510.999)); ivec2 ip=ivec2(floor(p)); vec2 f=fract(p);
  vec2 t00=texelFetch(tCls,ip,0).rg,t10=texelFetch(tCls,ip+ivec2(1,0),0).rg,t01=texelFetch(tCls,ip+ivec2(0,1),0).rg,t11=texelFetch(tCls,ip+ivec2(1,1),0).rg;
  vec4 w=vec4((1.-f.x)*(1.-f.y),f.x*(1.-f.y),(1.-f.x)*f.y,f.x*f.y); vec4 c=floor(vec4(t00.r,t10.r,t01.r,t11.r)*255.+.5); float tone=dot(w,vec4(t00.g,t10.g,t01.g,t11.g));
  vec4 s=vec4(dot(w,vec4(equal(c,c.xxxx))),dot(w,vec4(equal(c,c.yyyy))),dot(w,vec4(equal(c,c.zzzz))),dot(w,vec4(equal(c,c.wwww))));
  float ca=c.x,wa=s.x; if(s.y>wa){ca=c.y;wa=s.y;} if(s.z>wa){ca=c.z;wa=s.z;} if(s.w>wa){ca=c.w;wa=s.w;}
  float cb=ca,wb=0.; if(c.x!=ca&&s.x>wb){cb=c.x;wb=s.x;} if(c.y!=ca&&s.y>wb){cb=c.y;wb=s.y;} if(c.z!=ca&&s.z>wb){cb=c.z;wb=s.z;} if(c.w!=ca&&s.w>wb){cb=c.w;wb=s.w;}
  vec2 T=P; vec3 an=abs(wn); if(an.y<.72){ T=an.x>an.z?vec2(P.y,vFogW.y+cameraPosition.y):vec2(P.x,vFogW.y+cameraPosition.y); }
  vec2 dx=dFdx(T),dy=dFdy(T); { float m=max(dot(dx,dx),dot(dy,dy)); if(m>4.){dx=dFdx(P);dy=dFdy(P);} }
  vec2 na=vec2(0.),nb=vec2(0.); float ix=covLook.x>.5?textureLod(tNoise,P/41.+.13,2.5).g*11.:0.; A=int(ca); vec4 a=cover(A,T,dx,dy,ix,na); road=float(A==4||A==10)*1.; float mixb=0.; vec4 b=a;
  if(wb>.02){ int Bc=int(cb); b=cover(Bc,T,dx,dy,ix,nb); bool hard=(A==4||Bc==4||A==10||Bc==10||A==13||Bc==13); float k=hard?.085:.30; float x=(wb+b.a*k*1.4)-(wa+a.a*k*1.4); mixb=smoothstep(-k,k,x); if(hard){ float ed=1.-abs(mixb*2.-1.); a.rgb*=1.-.42*ed; b.rgb*=1.-.42*ed; } /* the turf stands a little above the pavement */ road=mix(road,float(Bc==4||Bc==10),mixb); }
  float tn=1.+(tone-.502)*(road>.5?.9:1.15); vec3 near=mix(a.rgb,b.rgb,mixb)*tn; hgt=mix(a.a,b.a,mixb); gN=mix(na,nb,mixb);
  bool green=(A==1||A==2||A==12||A==9||A==3);
  if(green){ near*=vec3(1.+hue*.26,1.+hue*.05,1.-hue*.22); // drier and lusher patches
   #ifndef COV_LOW
   if(A==1){ float clov=smoothstep(.60,.70,n2.b*.5+n1.g*.5); near=mix(near,near*vec3(.80,1.02,.74),clov*.7); }
   #endif
  }
  if(uFall>.01&&A!=4||(A==4&&uFall>.01&&road>.5)){ float cv=(A==1||A==12)?gShade*1.15+(n2.r-.5)*.8:(A==4||A==5||A==10)?gShade*.55+(n2.r-.5)*.7-.12:(A==0?.25+(n2.r-.5)*.6:-1.); vec4 lf=lay(12.,T*.39,dx*.39,dy*.39); float m=smoothstep(.0,.16,lf.a-(1.-clamp(cv*uFall,0.,1.)*.96))*step(.02,cv*uFall); near=mix(near,lf.rgb*.72,m); }
  if(ek>0.){ bool wood=A==0||A==11; float c=(wood||A==11||A==15)?1.:(A==6||A==14)?1.1:(A==2||A==5||A==3||A==9||A==7)?.85:(A==1||A==12)?.75:0.; c*=ek*(1.-mixb*.5); if(c>.01){ float ch=(wood?smoothstep(.05,.40,er.b):smoothstep(.10,.72,er.b))*c, fa=er.a*c, sh=wood?0.:clamp(1.-abs(er.b-.16)*7.,0.,1.)*c; // bare soil and small stones in the gully, a crumbling edge, and below the slope a thin fan of washed-out dirt
    if(ch>.06||fa>.16||sh>.05){ vec2 q=P*(1./1.9); vec4 so=lay(6.,q,dx*(1./1.9),dy*(1./1.9)); float gv=lay(5.,q*.83+.41,dx*(.83/1.9),dy*(.83/1.9)).a, lo=(so.a-.5)*.30+(a.a-.5)*.34; vec3 dirt=vec3(.290,.214,.140)*(.74+.22*so.a+.26*gv)*(.84+.32*n2.g); dirt=mix(dirt,vec3(.330,.310,.275)*(.50+.80*gv),smoothstep(.46,.62,gv)*.80*smoothstep(.25,.60,ch)); float m=smoothstep(.20,.48,ch-lo*.55); near=mix(near,dirt*mix(1.12,.74,smoothstep(.18,.62,er.b)),m); near=mix(near,vec3(.250,.185,.120)*(.55+.75*so.a),sh*.55*smoothstep(-.05,.10,lo+.06)); near=mix(near,vec3(.300,.226,.150)*(.58+.70*so.a),smoothstep(.34,.72,fa-lo+(n1.g-.5)*.35)*.62*(1.-m)); gRg=mix(gRg,.50,m*smoothstep(.5,.95,ch)); gN*=1.-.4*m; }
    gN+=(er.rg-.5)*2.*c*1.5; gEr=ch; } }
  float lake=0.; if(covLook.x>.5&&A==6&&uWint<.5){ float wy=vFogW.y+cameraPosition.y; lake=smoothstep(159.3,158.3,wy)*step(40.,W.x)*step(W.x,2420.)*step(-790.,W.y)*step(W.y,1340.);
   if(lake>.01){ float g2=texture2D(tNoise,P*1.9).b,g3=texture2D(tNoise,P/3.1).g; vec3 sd=vec3(.520,.425,.290)*(.93+.14*n1.r)*(.92+.16*g2)*(1.-.06*smoothstep(.45,.75,g3)); sd*=1.-.45*smoothstep(.80,.88,g2)*smoothstep(18.,6.,dist);
    float wet=smoothstep(.40,.06,wy-155.90+(n1.g-.5)*.26); sd*=mix(vec3(1.),vec3(.44,.45,.46),wet); near=mix(near,sd,lake*(1.-mixb*.6)); gN=mix(gN,(vec2(g3,n1.b)-.5)*.55*(1.-wet),lake); gRg=mix(gRg,.30,lake*wet); gSp=max(gSp,lake*wet*.8); } }
  if(covLook.x>.5&&A==4&&uWint<.5){ float q1=texture2D(tNoise,P/19.+.4).g,q2=covLook.y>.5?texture2D(tNoise,P/5.3).r:.5,du=smoothstep(.56,.95,q1*.42+q2*.22+mixb*.40); // sand along the edge of parking lots and driveways, oil further in
   if(covLook.y>.5) near*=(.88+.24*q2)*(1.-.10*smoothstep(.56,.78,texture2D(tNoise,P/9.+.7).b)); near=mix(near,vec3(.225,.198,.160)*(.72+.56*a.a),du*.34); gN=mix(gN,gN*1.8,du); }
  { float g=dot(near,vec3(.3,.6,.1)); gRg=min(gRg,road>.5?.78:(A==0||A==11)?.58+.25*(1.-hgt):(A==1||A==2||A==12)?.62:.80); gSp=max(gSp,(1.-wfar)*(road>.5?.55:.30+.70*smoothstep(.35,.75,hgt))); }
  near*=mix(1.,macro,road>.5?.35:.8); col=mix(near,cfar*macro,wfar); gN*=1.-wfar;
 } else col=cfar*macro*vec3(1.+hue*.12,1.,1.-hue*.1);
 // snow
 gSnow=0.; if(uSnow>.001){ float con=float(A==11); float sl=smoothstep(.45,.75,wn.y+(n1.r-.5)*.25); float amt=uSnow*sl*(1.-con*.35*step(.5,n2.r+n1.g*.4-.1)); if(A==0) amt*=.93;
  if(road>.01){ float pl=road*(A==10?.75:1.); float dust=smoothstep(.62,.8,n1.r*.45+n2.r*.55)*.5; amt=mix(amt,dust*uSnow,pl); col*=mix(1.,.80,pl); }
  else if(A==13) amt*=.8;
  float x=smoothstep(hgt*.42,hgt*.42+.16,amt*1.02-.42*(1.-amt)); gSnow=x; vec4 sn=lay(13.,P*.18,dFdx(P)*.18,dFdy(P)*.18); vec3 sc=vec3(.80,.825,.86)*mix(1.,sn.a*.5+.75,.7)*(1.+(n2.r-.5)*.08); col=mix(col,sc,x); gN*=1.-x*.75; gN+=x*(n1.gb-.5)*.18*(1.-wfar); }
 float canAO=mix(1.,.62,gShade*(1.-.55*uWint)); gAO=canAO*mix(1.,.62+.38*smoothstep(.1,.6,hgt),1.-wfar)*(1.-.15*gEr);
 diffuseColor.rgb=max(col,vec3(0.)); }
`).replace('#include <normal_fragment_maps>','{ vec3 wn=normalize(vWN); wn=normalize(wn+vec3(gN.x,0.,gN.y)*uDet); normal=normalize((viewMatrix*vec4(wn,0.)).xyz); }')
      .replace('#include <aomap_fragment>',`{ float d=length(vViewPosition); float k=smoothstep(uShD.x,uShD.y,d); reflectedLight.directDiffuse*=1.-k*gShade*(.86-.50*uWint); reflectedLight.indirectDiffuse*=gAO;
  // sun flecks that reach the ground through gaps in the crowns
  float sh=gShade*(1.-uWint*.7); if(sh>.35&&d<120.){ vec2 q=vLoc+uSunK.xz*3.; float a=texture2D(tNoise,q/7.1).g*.55+texture2D(tNoise,q.yx/2.9+.2).r*.45; float fl=smoothstep(.555,.66,a+(1.-sh)*.10)*smoothstep(120.,60.,d)*(1.-k); reflectedLight.directDiffuse+=diffuseColor.rgb*.31831*uSunC*max(dot(normalize(vWN),uSunK),0.)*fl*.55*(1.-.72*covLook.x); }
  // leaves, wet dirt and stones shine a little towards a low sun
  if(covLook.y>.5&&gSp>.01){ vec3 V=normalize(vViewPosition),hv=V+directLight.direction; float hh=max(dot(hv,hv),1e-4),nh=max(dot(normal,hv),0.),a2=gRg*gRg*gRg*gRg,q=nh*nh/hh*(a2-1.)+1.,f=1.-sqrt(hh)*.5,F=.04+.96*f*f*f*f*f; reflectedLight.directDiffuse+=directLight.color*min(a2/(3.1416*q*q),6.)*F*.30*saturate(dot(normal,directLight.direction)*2.)*gSp*(1.-gSnow); }
  // light scattered through grass and snow softens the terminator
  #ifdef COV_NRM
  #endif
 }`); };
    mats.add(m); return m; }
  // far colour + shade texture (256x256 with mips): mean colours of the four 1 m cells, times tone
  function farTex(t,arr){ const ct=t.ct,sh=t.shade,T=uni.uTint.value,k=arr||new Uint8Array(262144),bay=LK.x&&!uni.uWint.value&&t.H&&t.cx>-216&&t.cx<2676&&t.cz>-1046&&t.cz<1596; const L=CLS.map((c,i)=>[T[i].x,T[i].y,T[i].z]);
    for(let y=0,o=0;y<256;y++)for(let x=0;x<256;x++,o+=4){let r=0,g=0,b=0; for(let q=0;q<4;q++){const p=((y*2+(q>>1))*512+x*2+(q&1))*2,c=L[ct[p]&15],n=1+(ct[p+1]/255-.502)*(ct[p]===4?.9:1.15); r+=c[0]*n;g+=c[1]*n;b+=c[2]*n;} if(bay&&ct[(y*1024+x*2)*2]===6&&t.H[y*257+x]<158.8){r=1.92;g=1.57;b=1.07;} k[o]=Math.sqrt(r*.25)*255;k[o+1]=Math.sqrt(g*.25)*255;k[o+2]=Math.sqrt(b*.25)*255;k[o+3]=sh[y*256+x];} return k; }
  /** the new look has its own ground (tile.nc, see groom in decode.js): written into the class map, so it costs nothing while playing. true = something changed */
  function dress(tile){ const t=tile.ter; if(!t||!t.ct)return false; const on=LK.x>0&&!!tile.nc; if(on===!!t.on)return false; t.on=on; const ct=t.ct,n=tile.nc; if(on){for(let i=0;i<262144;i++)if(ct[i*2]!==n[i]){ct[i*2]=n[i];ct[i*2+1]=128;}} else{const s=tile.sec&&tile.sec.SPL; if(!s||s.len<262144)return false; const u8=new Uint8Array(s.buf); ct.set(splat(u8.subarray(s.off,s.off+262144),s.len>=327680?u8.subarray(s.off+262144,s.off+327680):new Uint8Array(65536).fill(128)));} if(t.tCls)t.tCls.needsUpdate=true; return true; }
  const drop=(g)=>{g.deleteAttribute('position');g.setIndex(null);g.dispose();};
  const tiles=new Set();
  return {uniforms:uni,tiles,material,
    add(tile,d){ const t=tile.ter={H:d.H,ct:d.ct,shade:d.shade,info:d.info,cx:tile.cx,cz:tile.cz,ch:[],lod:[-1,-1,-1,-1]}; dress(tile);
      const tc=t.tCls=new THREE.DataTexture(d.ct,512,512,THREE.RGFormat,THREE.UnsignedByteType); tc.minFilter=tc.magFilter=THREE.NearestFilter;tc.unpackAlignment=1;tc.needsUpdate=true;
      const tf=t.tFar=new THREE.DataTexture(farTex(t),256,256,THREE.RGBAFormat); tf.minFilter=THREE.LinearMipmapLinearFilter;tf.magFilter=THREE.LinearFilter;tf.generateMipmaps=true;tf.anisotropy=ctx.quality>1?4:2;tf.needsUpdate=true;
      const aH=new THREE.BufferAttribute(d.R,1),nr=new THREE.BufferAttribute(d.nor,4,true); const m=t.mat=material(t); aH.onUpload(function(){this.array=null;}); nr.onUpload(function(){this.array=null;});
      for(let c=0;c<4;c++){ const g=new THREE.BufferGeometry(); g.setAttribute('position',sharedPos);g.setAttribute('aH',aH);g.setAttribute('normal',nr); const o=c*(2+LODS),mn=d.info[o],mx=d.info[o+1]; const cx=(c&1)*256-128,cz=(c>>1)*256-128; g.boundingSphere=new THREE.Sphere(new THREE.Vector3(cx,(mn+mx)/2,cz),Math.hypot(181.1,(mx-mn)/2+3)); g.boundingBox=new THREE.Box3(new THREE.Vector3(cx-128,mn-5,cz-128),new THREE.Vector3(cx+128,mx,cz+128));
        g.setIndex(sharedIdx[c][3]); t.lod[c]=3; const me=new THREE.Mesh(g,m); me.receiveShadow=true; me.castShadow=false; me.matrixAutoUpdate=false; me.name='terrain'; me.userData.ccx=tile.cx+cx;me.userData.ccz=tile.cz+cz;me.userData.my=(mn+mx)/2; me.renderOrder=20; t.ch.push(me); tile.group.add(me); }
      tiles.add(tile); if(LK.x&&!tile.nc)ctx.grow?.(tile); },
    /** the ground of the new look has just arrived for a tile */
    grown(tile){ const t=tile.ter; if(t&&dress(tile)){farTex(t,t.tFar.image.data);t.tFar.needsUpdate=true;} },
    setLook(){ setSeason(ctx.season); for(const tile of tiles){const t=tile.ter;if(LK.x&&!tile.nc)ctx.grow?.(tile);dress(tile);farTex(t,t.tFar.image.data);t.tFar.needsUpdate=true;} },
    /** crown cover 0..1 at a world position (2 m cells), 0 where nothing is loaded */
    shadeAt(tile,x,z){ const t=tile&&tile.ter; if(!t)return 0; const a=Math.max(0,Math.min(255,(x-t.cx+256)>>1)),b=Math.max(0,Math.min(255,(z-t.cz+256)>>1)); return t.shade[b*256+a]/255; },
    remove(tile){ const t=tile.ter; if(!t)return; for(let c=0;c<4;c++){drop(t.ch[c].geometry);} mats.delete(t.mat); t.mat.dispose();t.tCls.dispose();t.tFar.dispose(); tile.ter=null; tiles.delete(tile); },
    rain,
    update(cam,pxPerRad){ rain.update(); const p=cam.position,q=ctx.quality,tol=[3.2,2.2,1.5,1.1][q]; uni.uShD.value.set(env.sun.shadow.dist*.8,env.sun.shadow.dist);
      for(const tile of tiles){const t=tile.ter; for(let c=0;c<4;c++){const m=t.ch[c],ud=m.userData; const dx=Math.max(0,Math.abs(p.x-ud.ccx)-128),dz=Math.max(0,Math.abs(p.z-ud.ccz)-128),dy=Math.max(0,p.y-ud.my-20),d=Math.max(1,Math.hypot(dx,dz,dy)); let l=0; const o=c*(2+LODS)+2; const px=pxPerRad/d; for(let k=LODS-1;k>0;k--) if(t.info[o+k]*px<tol&&d>(1<<k)*22){l=k;break;} if(l!==t.lod[c]){t.lod[c]=l;m.geometry.setIndex(sharedIdx[c][l]);} } } },
    setSeason(s){ setSeason(s); for(const tile of tiles){const t=tile.ter; farTex(t,t.tFar.image.data); t.tFar.needsUpdate=true;} },
    setQuality(){ for(const tile of tiles) tile.ter.mat.needsUpdate=true; }
  };
}
