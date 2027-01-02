// Whole-town backdrop from far.bin (16 m): terrain with forest canopy, drawn as instanced 1 km patches in 3 LODs. Loaded near tiles are cut out exactly.
import * as THREE from '../lib/three.module.js';
import {CLS,SEASONS,CANOPY,srgb} from './palette.js';
import {LK,GROUND} from './look.js';
import {slim} from './lean.js';
const X0=-7680,Z0=-7168,RS=16,PC=32; // patch = 32 cells of 16 m = 512 m
export function createFar(ctx,env,F,noise,cells){
  const {w,h}=F,n=w*h,a=new Uint8Array(n*4),b=new Uint8Array(n*4);
  for(let i=0;i<n;i++){const v=Math.max(0,Math.min(65535,Math.round(F.H[i]*100))); a[i*4]=v>>8;a[i*4+1]=v&255;a[i*4+2]=F.can[i];a[i*4+3]=F.cov[i]; b[i*4]=F.nor[i*4]+128;b[i*4+1]=F.nor[i*4+2]+128;b[i*4+2]=F.con[i];b[i*4+3]=0;}
  const T=(d)=>{const t=new THREE.DataTexture(d,w,h,THREE.RGBAFormat);t.minFilter=t.magFilter=THREE.NearestFilter;t.needsUpdate=true;return slim(t);}; const tA=T(a),tB=T(b);
  const tp=new Uint16Array(n); for(let i=0;i<n;i++)tp[i]=THREE.DataUtils.toHalfFloat(F.H[i]+F.can[i]*.2); const tT=new THREE.DataTexture(tp,w,h,THREE.RedFormat,THREE.HalfFloatType); tT.minFilter=tT.magFilter=THREE.LinearFilter; tT.unpackAlignment=2; tT.needsUpdate=true;
  const mask=new Uint8Array(30*28),tM=new THREE.DataTexture(mask,30,28,THREE.RedFormat);tM.minFilter=tM.magFilter=THREE.NearestFilter;tM.unpackAlignment=1;tM.needsUpdate=true;
  // height for physics / fallback: bilinear between sample centres
  const height=(x,z)=>{let fx=(x-X0)/RS-.5,fz=(z-Z0)/RS-.5; fx=Math.max(0,Math.min(w-1.001,fx));fz=Math.max(0,Math.min(h-1.001,fz)); const x0=fx|0,z0=fz|0;fx-=x0;fz-=z0;const k=z0*w+x0,H=F.H;return (H[k]*(1-fx)+H[k+1]*fx)*(1-fz)+(H[k+w]*(1-fx)+H[k+w+1]*fx)*fz;};
  const uni={fA:{value:tA},fB:{value:tB},fM:{value:tM},tNoise:{value:noise},tCell:{value:cells},uTint:{value:CLS.map(()=>new THREE.Vector3())},uDec:{value:[new THREE.Vector3(),new THREE.Vector3()]},uCon:{value:new THREE.Vector3()},uSnow:ctx.u.uSnow,uFall:ctx.u.uFall,uWint:{value:0},uSat:{value:noise},uSatK:{value:new THREE.Vector4(1,1,1,0)}};
  const setSeason=s=>{const k=4+SEASONS.indexOf(s);CLS.forEach((c,i)=>uni.uTint.value[i].set(...srgb(LK.x&&s!=='winter'&&i!==8&&GROUND[i]||c[k])));const C=CANOPY[LK.x&&s==='summer'?'green':s];uni.uDec.value[0].set(...srgb(C.d[0]));uni.uDec.value[1].set(...srgb(C.d[1]));uni.uCon.value.set(...srgb(C.c));uni.uWint.value=s==='winter'?1:0;}; setSeason(ctx.season);
  const mat=new THREE.MeshLambertMaterial(); mat.customProgramCacheKey=()=>'covfar'; mat.shadowSide=THREE.FrontSide;
  mat.onBeforeCompile=s=>{Object.assign(s.uniforms,uni);
    s.vertexShader=`uniform highp sampler2D fA,fB,fM; uniform vec3 uTint[16]; attribute vec3 aP; varying vec3 vCol; varying vec4 vF; varying vec2 vXZ;
float mk(vec2 p){ ivec2 t=ivec2(floor((p-vec2(${X0}.,${Z0}.))/512.)); if(t.x<0||t.y<0||t.x>29||t.y>27) return 0.; return texelFetch(fM,t,0).r; }
`+s.vertexShader.replace('#include <beginnormal_vertex>',`ivec2 id=clamp(ivec2(aP.xy+position.xz*aP.z+.5),ivec2(0),ivec2(${w-1},${h-1})); vec4 A=texelFetch(fA,id,0),B=texelFetch(fB,id,0);
 vec2 wxz=vec2(${X0}.,${Z0}.)+(vec2(id)+.5)*16.; vXZ=wxz; float hh=(A.r*255.*256.+A.g*255.)*.01, can=A.b*255.*.2; int cl=int(A.a*255.+.5); if(cl>15)cl=1;
 float open=1.-max(max(mk(wxz+vec2(20.,20.)),mk(wxz+vec2(-20.,20.))),max(mk(wxz+vec2(20.,-20.)),mk(wxz+vec2(-20.,-20.))));
 float dc=length(vec3(wxz.x,hh,wxz.y)-cameraPosition); float near=smoothstep(90.,330.,dc); float lift=can*.86*open*near;
 vCol=uTint[cl]; vF=vec4(smoothstep(3.,9.,can)*float(cl!=8),B.b,float(cl==8),open);
 vec3 objectNormal=normalize(vec3((B.r*255.-128.)/127.,.0,(B.g*255.-128.)/127.)); { vec2 q=vec2(B.r*255.-128.,B.g*255.-128.)/127.; objectNormal=vec3(q.x,sqrt(max(.05,1.-dot(q,q))),q.y); }`)
      .replace('#include <begin_vertex>',`vec3 transformed=vec3(wxz.x,hh+lift-(1.-open)*.6-position.y*(12.+aP.z*10.),wxz.y);`);
    s.fragmentShader=`uniform highp sampler2D fM; uniform vec4 covHzW; uniform sampler2D tNoise,uSat,tCell; uniform vec4 uSatK; uniform vec3 uDec[2],uCon; uniform float uSnow,uFall,uWint; varying vec3 vCol; varying vec4 vF; varying vec2 vXZ; vec3 gB; float gCrown;
`+s.fragmentShader.replace('#include <color_fragment>',`{ ivec2 t=ivec2(floor((vXZ-vec2(${X0}.,${Z0}.))/512.)); if(t.x>=0&&t.y>=0&&t.x<30&&t.y<28&&texelFetch(fM,t,0).r>.5) discard;
 vec4 n1=texture2D(tNoise,vXZ/38.),n2=texture2D(tNoise,vXZ/410.),n3=texture2D(tNoise,vXZ/2300.); float f=vF.x; vec3 vCl=vCol; float con=smoothstep(.35,.65,vF.y+(n1.r-.5)*1.1+(n2.g-.5)*.5);
 vec3 dec=mix(uDec[0],uDec[1],smoothstep(.35,.65,n1.g*.5+n2.r*.5)); dec=mix(dec,dec*vec3(1.25,.74,.62),uFall*smoothstep(.55,.72,n1.b*.4+n2.g*.6)*.45); vec3 can=mix(dec,uCon,con)*(.66+.68*n1.r); vec2 cu=vXZ/330.+n2.rg*.05; float cg=texture2D(tCell,cu).g, cx=texture2D(tCell,cu+vec2(.0045,0.)).g, cy=texture2D(tCell,cu+vec2(0.,.0045)).g; can*=.52+.96*cg; 
 if(uSatK.w>0.){ vec3 st=texture2D(uSat,vec2((vXZ.x+7680.)/15360.,1.-(vXZ.y+7168.)/14336.)).rgb; vec3 rel=st/uSatK.rgb; rel=mix(vec3(dot(rel,vec3(.33))),rel,.85); can*=mix(vec3(1.),clamp(rel,.35,2.2),.8*uSatK.w); vCl=mix(vCol,st*1.55,.55*uSatK.w); }
 if(uWint>.5) can=mix(can,vec3(.60,.63,.68),uSnow*mix(.42,.22,con)*smoothstep(.35,.6,n1.g));
 vec3 grd=vCl*(1.+(n2.r-.5)*.4+(n3.r-.5)*.3); grd=mix(grd,vec3(.80,.825,.86),uSnow*.93); gCrown=f; diffuseColor.rgb=mix(grd,can,f); gB=(vec3(n1.r-.5,n1.g-.5,0.)*.6+vec3(cg-cx,cg-cy,0.)*1.9)*f*mix(1.,.5,uWint); }`)
     .replace('#include <normal_fragment_maps>','normal=normalize(normal+(viewMatrix*vec4(gB.x*1.6,0.,gB.y*1.6,0.)).xyz);')
     .replace('#include <opaque_fragment>',`{ float wat=smoothstep(.45,.55,vF.z); if(wat>0.){ vec3 v=normalize(vFogW); float fr=(.02+.98*pow(1.-clamp(-v.y,0.,1.),5.))*(1.-.34*covLook.x); vec3 r=vec3(v.x,abs(v.y),v.z); vec3 sky=mix(covHazeColor(r),covHzW.rgb,smoothstep(.0,.30,r.y)); vec3 wc=mix(vec3(.024,.036,.024)*(covHzW.g*2.6),sky,clamp(fr*.66+.012,0.,1.)); wc=mix(wc,outgoingLight,uSnow*.9); outgoingLight=mix(outgoingLight,wc,wat);} }
#include <opaque_fragment>`); };
  // crowns: one round, lit billboard per tree-sized cell of forest in the unloaded tiles up to 2-3 km, so the backdrop has a real tree line
  const cmat=new THREE.MeshLambertMaterial(); cmat.customProgramCacheKey=()=>'covcrown';
  cmat.onBeforeCompile=sh=>{ mat.onBeforeCompile(sh); sh.uniforms.uCrD=uCrD;
    let v=sh.vertexShader; const a=v.indexOf('ivec2 id=clamp('),b=v.indexOf('#include <morph',a); v=v.slice(0,a)+`vec2 g=position.xy; vec4 r4=fract(sin(vec4(dot(g+aP.xy,vec2(127.1,311.7)),dot(g+aP.xy,vec2(269.5,183.3)),dot(g+aP.xy,vec2(113.5,271.9)),dot(g+aP.xy,vec2(419.2,371.9))))*43758.5453);
 vec2 wxz=vec2(${X0}.,${Z0}.)+aP.xy*16.+(g+.5+(r4.xy-.5)*.9)*${(512/38).toFixed(5)}; vec2 pf=(wxz-vec2(${X0}.,${Z0}.))/16.-.5; ivec2 i0=clamp(ivec2(floor(pf)),ivec2(0),ivec2(${w-2},${h-2})); vec2 f2=fract(pf); ivec2 id=clamp(ivec2(floor(pf+.5)),ivec2(0),ivec2(${w-1},${h-1}));
 vec4 A=texelFetch(fA,id,0),B=texelFetch(fB,id,0),h0=texelFetch(fA,i0,0),h1=texelFetch(fA,i0+ivec2(1,0),0),h2=texelFetch(fA,i0+ivec2(0,1),0),h3=texelFetch(fA,i0+ivec2(1,1),0);
 vec4 hs=(vec4(h0.r,h1.r,h2.r,h3.r)*65280.+vec4(h0.g,h1.g,h2.g,h3.g)*255.)*.01; float hh=mix(mix(hs.x,hs.y,f2.x),mix(hs.z,hs.w,f2.x),f2.y),can=A.b*51.; int cl=int(A.a*255.+.5);
 vec3 toC=cameraPosition-vec3(wxz.x,hh+can,wxz.y); float dc=length(toC); toC/=dc; float R=(5.2+3.6*r4.z)*mix(.75,1.,smoothstep(8.,18.,can)); float on=step(6.,can)*float(cl!=8&&cl!=4)*(1.-mk(wxz))*step(r4.w,smoothstep(4.,13.,can)*1.1)*(1.-smoothstep(uCrD.x*.82,uCrD.x,dc)); float nr=smoothstep(90.,330.,dc); on*=smoothstep(.55,.95,nr); R*=on;
 float cone=step(.55,B.b+(r4.w-.5)*.5); vec3 rt=normalize(vec3(toC.z,0.,-toC.x)+1e-5),up=cross(toC,rt); vec2 qd=vec2(position.z*2.-1.,normal.x*2.-1.); vQ=vec4(qd,cone,r4.w); vXZ=wxz; vCol=uTint[0]; vF=vec4(1.,B.b,0.,1.); vec3 cC=vec3(wxz.x,hh+can*(.90+.34*(r4.z-.4))*nr-R*.55,wxz.y); vec3 crownP=cC+(rt*qd.x*mix(1.,.62,cone)+up*qd.y*mix(1.,1.35,cone))*R; vRt=rt;vUp=up;vTo=toC;
 vec3 objectNormal=vec3(0.,1.,0.);
`+v.slice(b); v=v.replace(/vec3 transformed=vec3\(wxz[^;]*;/,'vec3 transformed=crownP;').replace('void main() {','varying vec4 vQ; varying vec3 vRt,vUp,vTo; uniform vec2 uCrD;\nvoid main() {'); sh.vertexShader=v;
    let q=sh.fragmentShader; const c0=q.indexOf('{ ivec2 t=ivec2('),c1=q.indexOf('discard;',c0)+8; q=q.slice(0,c0)+`{ float rr=length(vQ.xy); float shape=vQ.z>.5?abs(vQ.x)*1.15+(vQ.y+1.)*.46:rr; vec2 nq=vQ.xy*.16+vQ.ww*vec2(3.7,9.1); float ed=texture2D(tCell,nq*1.1).g; if(shape+(ed-.45)*.62>.86) discard; if(uWint>.5&&vF.y<.5&&texture2D(tCell,nq*2.3).g<.40) discard; gQ=ed;`+q.slice(c1); q=q.replace('void main() {','varying vec4 vQ; varying vec3 vRt,vUp,vTo; float gQ;\nvoid main() {').replace(/can\*=\.52\+\.96\*cg;/,'can*=(.60+.72*gQ)*(.86+.28*vQ.w)*(.74+.26*smoothstep(-.9,.5,vQ.y));').replace(/normal=normalize\(normal\+[^;]*;/,'{ vec3 wn=vRt*vQ.x+vUp*vQ.y+vTo*sqrt(max(.08,1.-dot(vQ.xy,vQ.xy))); wn=normalize(wn+vec3(0.,.35,0.)); normal=normalize((viewMatrix*vec4(wn,0.)).xyz); }'); sh.fragmentShader=q; };
  const uCrD={value:new THREE.Vector2(2200,0)}; let crowns=null; { const n=38,P=[],N=[],I=[]; for(let y=0;y<n;y++)for(let x=0;x<n;x++){const k=P.length/3; for(const [a,b] of [[0,0],[1,0],[1,1],[0,1]]){P.push(x,y,a);N.push(b,0,0);} I.push(k,k+1,k+2,k,k+2,k+3);} const g=new THREE.InstancedBufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3)); g.setIndex(I); const at=new THREE.InstancedBufferAttribute(new Float32Array(120*3),3); at.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aP',at); g.instanceCount=0; const m=new THREE.Mesh(g,cmat); m.frustumCulled=false; m.renderOrder=35; m.name='crowns'; ctx.scene.add(m); crowns={g,at,m,n:0}; }
  // shared patch geometry with skirt
  const mkGeo=()=>{const P=[],I=[],m=PC+1; for(let y=0;y<m;y++)for(let x=0;x<m;x++)P.push(x,0,y); for(let y=0;y<PC;y++)for(let x=0;x<PC;x++){const k=y*m+x;I.push(k,k+m,k+1,k+1,k+m,k+m+1);}
    const sk=(x,y)=>{P.push(x,1,y);return P.length/3-1;}; const e=[]; for(let i=0;i<m;i++)e.push([i,0]);for(let i=1;i<m;i++)e.push([PC,i]);for(let i=PC-1;i>=0;i--)e.push([i,PC]);for(let i=PC-1;i>=0;i--)e.push([0,i]); let pv=null; for(const [x,y] of e){const c=[y*m+x,sk(x,y)]; if(pv)I.push(c[0],c[1],pv[0],pv[0],c[1],pv[1]); pv=c;}
    const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);return g;};
  // LOD0: 512 m patches @16 m, LOD1: 1024 m @32 m, LOD2: 2048 m @64 m, on a quadtree over the raster
  const L=[]; for(let l=0;l<3;l++){const g=mkGeo(),max=[160,120,80][l],at=new THREE.InstancedBufferAttribute(new Float32Array(max*3),3); at.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aP',at); g.instanceCount=0; const m=new THREE.Mesh(g,mat);m.frustumCulled=false;m.renderOrder=40+l;m.receiveShadow=false;m.name='far'+l;ctx.scene.add(m);L.push({g,at,max,m});}
  // min/max per 512 m block for culling
  const bw=Math.ceil(w/PC),bh=Math.ceil(h/PC),mm=[new Float32Array(bw*bh*2)]; for(let y=0;y<bh;y++)for(let x=0;x<bw;x++){let lo=1e9,hi=-1e9;for(let j=0;j<=PC;j++)for(let i=0;i<=PC;i++){const k=Math.min(h-1,y*PC+j)*w+Math.min(w-1,x*PC+i),v=F.H[k];if(v<lo)lo=v;const u=v+F.can[k]*.2;if(u>hi)hi=u;} mm[0][(y*bw+x)*2]=lo;mm[0][(y*bw+x)*2+1]=hi;}
  const fr=new THREE.Frustum(),pm=new THREE.Matrix4(),box=new THREE.Box3(),cnt=[0,0,0]; let maskAll=0;
  const visit=(l,bx,by,cam)=>{ const s=1<<l; if(bx>=bw||by>=bh)return; let lo=1e9,hi=-1e9,un=false; for(let j=by;j<Math.min(bh,by+s);j++)for(let i=bx;i<Math.min(bw,bx+s);i++){const k=(j*bw+i)*2;lo=Math.min(lo,mm[0][k]);hi=Math.max(hi,mm[0][k+1]); if(!mask[j*30+i])un=true;} if(!un)return;
    const x=X0+bx*512,z=Z0+by*512,S=512*s; box.min.set(x-20,lo-20,z-20);box.max.set(x+S+20,hi+5,z+S+20); if(!fr.intersectsBox(box))return; const p=cam.position,dx=Math.max(x-p.x,0,p.x-x-S),dz=Math.max(z-p.z,0,p.z-z-S),d=Math.hypot(dx,dz,Math.max(0,p.y-hi)*.7);
    if(l>0&&d<[0,Math.max(2300*lodK,uCrD.value.x+100),5200*lodK][l]){ const q=s>>1; visit(l-1,bx,by,cam);visit(l-1,bx+q,by,cam);visit(l-1,bx,by+q,cam);visit(l-1,bx+q,by+q,cam); return; }
    if(l===0&&d<uCrD.value.x&&crowns.n<120&&!mask[by*30+bx]){const a=crowns.at.array,k=crowns.n++*3;a[k]=bx*PC;a[k+1]=by*PC;a[k+2]=d;} const o=L[l]; if(cnt[l]>=o.max)return; const a=o.at.array,k=cnt[l]++*3;a[k]=bx*PC;a[k+1]=by*PC;a[k+2]=s; };
  let lodK=1;
  // land beyond the data: low hills to the horizon
  { const rng=(i)=>{const s=Math.sin(i*127.1)*43758.5453;return s-Math.floor(s);}; const ring=[0,700,1800,4000,9000,22000],P=[],I=[],per=[]; const W=w*RS,HH=h*RS,st=512; for(let x=0;x<W;x+=st)per.push([X0+x,Z0,0,-1]);for(let z=0;z<HH;z+=st)per.push([X0+W,Z0+z,1,0]);for(let x=W;x>0;x-=st)per.push([X0+x,Z0+HH,0,1]);for(let z=HH;z>0;z-=st)per.push([X0,Z0+z,-1,0]);
    const cx=X0+W/2,cz=Z0+HH/2,m=per.length; ring.forEach((r,ri)=>per.forEach((p,i)=>{const L=Math.hypot(p[0]-cx,p[1]-cz),k=(L+r)/L,x=cx+(p[0]-cx)*k,z=cz+(p[1]-cz)*k;const e=height(p[0],p[1])+8; const nh=150+90*Math.sin(x*.0009+1.3)*Math.cos(z*.0011)+50*Math.sin(x*.0023+z*.0017)+(ri>3?-20:0); const t=Math.min(1,r/3000); P.push(x,ri?e*(1-t)+nh*t:e-9,z);}));
    for(let r=0;r<ring.length-1;r++)for(let i=0;i<m;i++){const a=r*m+i,b=r*m+(i+1)%m,c=a+m,d=b+m;I.push(a,b,c,b,d,c);} const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals(); const m2=new THREE.MeshLambertMaterial();const me=new THREE.Mesh(g,m2);me.renderOrder=60;me.frustumCulled=false;ctx.scene.add(me);
    L.apron=me; const c=()=>{const d=uni.uDec.value[0],k=uni.uCon.value,s=ctx.u.uSnow.value*.25;m2.color.setRGB((d.x*.7+k.x*.3)*(1-s)+s*.6,(d.y*.7+k.y*.3)*(1-s)+s*.62,(d.z*.7+k.z*.3)*(1-s)+s*.66,THREE.LinearSRGBColorSpace);}; c(); L.apronColor=c; }
  // real colours from the Sentinel-2 mosaics (8 m), fetched late because they only refine the distance
  let satOn=false; const S={sat(){ if(!satOn)return; const s=ctx.season; if(s==='winter'){uni.uSatK.value.w=0;return;} const t=ctx.tex(s==='fall'?'world/tint_fall.jpg':'world/tint.jpg',{srgb:true,aniso:2}); const M=s==='fall'?[[.1007,.0854,.0316]]:[[.0641,.0846,.0363]]; const go=()=>{if(ctx.season!==s)return;uni.uSat.value=t;uni.uSatK.value.set(...M[0],1);ctx.app?.wake?.();}; if(t.image&&t.image.width)go();else{const k=setInterval(()=>{if(t.image&&t.image.width){clearInterval(k);go();}},200);} }};
  return {loadSat(){satOn=true;S.sat();},height,uni,mask,tA,tT,data:F,
    setLoaded(i,j,v){mask[j*30+i]=v?255:0;tM.needsUpdate=true;},
    update(cam){ pm.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);fr.setFromProjectionMatrix(pm); cnt.fill(0); crowns.n=0; uCrD.value.x=[0,1700,2300,3000][ctx.quality]; lodK=[.6,.8,1,1.3][ctx.quality]; for(let y=0;y<bh;y+=4)for(let x=0;x<bw;x+=4)visit(2,x,y,cam); L.forEach((o,l)=>{o.g.instanceCount=cnt[l];o.m.visible=cnt[l]>0;o.at.needsUpdate=true;o.at.clearUpdateRanges();o.at.addUpdateRange(0,cnt[l]*3);}); crowns.g.instanceCount=crowns.n; crowns.m.visible=crowns.n>0; crowns.at.needsUpdate=true; },
    setSeason(s){setSeason(s);L.apronColor();S.sat();}, refresh(){L.apronColor();}, stats:()=>[...cnt,crowns.n] };
}
