// Buildings layer. Notes: out/NOTES_house-render.md. See houses_gen.js for the geometry generator (runs in houses_worker.js).
import {ZGL,GLK,lookU} from './look.js'
import {SKYFN,DOMFN,clouds,skyU} from './sky.js'
import {IVY} from './ivy.js'
import {ROOMS} from './rooms.js'
import {createYard} from './yard.js'
import {createGarden} from './garden.js'
import {streetThings} from './street.js'
import {LAYERS,L,TSCALE,F_NOSNOW,F_GRIME,F_ROOF,F_LAMP,F_BROKEN,F_SHOP,footprints} from './houses_gen.js'
const mkArr=(ctx,d,S,srgb)=>{const {THREE}=ctx,t=new THREE.DataArrayTexture(d,S,S,LAYERS.length);t.format=THREE.RGBAFormat;t.type=THREE.UnsignedByteType;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=Math.min(ctx.quality>1?8:4,ctx.renderer.capabilities.getMaxAnisotropy());if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.needsUpdate=true;return t}

function material(ctx,tA,tB){const {THREE,u}=ctx,m=new THREE.MeshStandardMaterial({color:0xffffff,roughness:1,metalness:0});m.name='houses';m.defines={...m.defines,COV_BREAK:1,COV_CEL:'1.3',COV_CELK:'.45'}
 m.onBeforeCompile=s=>{Object.assign(s.uniforms,{hA:{value:tA},hB:{value:tB},uSnow:u.uSnow,uNight:u.uNight,uSkyCol:u.uSkyCol,uGroundCol:u.uGroundCol,uSun:u.uSun,uSunCol:u.uSunCol,uNz:{value:ctx.noise||null},...clouds,...skyU})
  s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
${ZGL}varying float vZn;
attribute float aLift; attribute vec4 aCol; attribute vec4 aExt;
varying vec2 hUv; varying vec4 hCol; flat varying vec4 hExt; varying vec3 hT; varying vec3 hWN; varying vec3 hWP; varying float hAg;`)
  .replace('#include <begin_vertex>',`#include <begin_vertex>
{ vec3 wp0=(modelMatrix*vec4(position,1.)).xyz; float d2=dot(wp0-cameraPosition,wp0-cameraPosition); transformed+=normal*aLift*min(d2*1.5e-6,.12);
  vec3 wn=normalize(normal); hWN=wn; vec3 T=vec3(wn.z,0.,-wn.x); float tl=dot(T,T); T=tl<.0004?vec3(1.,0.,0.):T/sqrt(tl); hT=normalize((viewMatrix*vec4(T,0.)).xyz);
  hUv=uv; hCol=vec4(pow(aCol.rgb*${TSCALE.toFixed(2)},vec3(2.2)),aCol.a); hExt=aExt; hAg=(aExt.w-1.)/16.; hWP=wp0; vZn=covZone(wp0.xz); }`)
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
precision highp sampler2DArray;
${GLK}${SKYFN}
${DOMFN}
varying float vZn; varying float hAg;
uniform sampler2DArray hA,hB; uniform sampler2D uNz; uniform float uSnow,uNight; uniform vec3 uSkyCol,uGroundCol,uSun,uSunCol;
varying vec2 hUv; varying vec4 hCol; flat varying vec4 hExt; varying vec3 hT; varying vec3 hWN; varying vec3 hWP;
float hh(float n){return fract(sin(n*12.9898)*43758.547);}
float hSnow,hGlass,hRough,hIv=0.; vec3 hGlow; vec4 hBt; vec2 hTl=vec2(0.);
${IVY}${ROOMS}`)
  .replace('#include <map_fragment>',`
{ float hSv=dot(vViewPosition,hT); vec2 hDu=vec2(dFdx(hUv.x),dFdy(hUv.x)),hDs=vec2(dFdx(hSv),dFdy(hSv)); float lay=hExt.x; int fl=int(hExt.y+.5); vec4 a=texture(hA,vec3(hUv,lay)); hBt=texture(hB,vec3(hUv,lay)); hRough=a.a; hGlass=hBt.a; hGlow=vec3(0.); float sd=hExt.z;
  vec3 c=a.rgb*mix(vec3(1.),hCol.rgb,hBt.b);
  bool kept=(fl&128)!=0; // somebody looks after this one: no peeling, no dirt
  if((fl&${F_GRIME|F_ROOF})!=0||kept){ // slow, large-scale unevenness so repeats never read as a pattern
    vec2 q=(fl&${F_ROOF})!=0?hWP.xz:vec2(hWP.x+hWP.z,hWP.y); float n1=texture(hA,vec3(q*.047,${L.stucco}.)).r, n2=texture(hA,vec3(q.yx*.013+.37,${L.concrete}.)).r;
    float g=(n1-.75)*1.1+(n2-.34)*1.3; c*=1.+clamp(g,-.16,.14)*((fl&${F_ROOF})!=0?1.:.6); }
  if(hGlass>.004){ // rooms, blinds and curtains behind the pane, shifted by parallax
    vec3 V=normalize(vViewPosition), n0=normalize(vNormal), B=cross(n0,hT); vec3 vt=vec3(dot(V,hT),dot(V,B),max(dot(V,n0),.18));
    vec2 cell=vec2(mod(sd,4.),floor(mod(sd,16.)/4.)); vec2 p=clamp(hUv-vt.xy/vt.z*.10,.03,.97);
    vec3 room=texture(hA,vec3((cell+p)/4.,${L.inter}.)).rgb; float w=texture(hB,vec3((cell+p)/4.,${L.inter}.)).b;
    vec2 pd=clamp(hUv-vt.xy/vt.z*.35,.03,.97); if(w>.9) room=texture(hA,vec3((cell+pd)/4.,${L.inter}.)).rgb;
    float deep=0.; float pw=-dot(hDs,hDu)/max(dot(hDu,hDu),1e-12); // metres of wall per pane
    float dm=length(vViewPosition); if(hAg>-.05&&w>.9&&dm<38.&&dot(room,vec3(.3,.6,.1))<.115){ vec3 dr=vec3(-vt.xy,max(dot(V,n0),.02)); deep=smoothstep(38.,24.,dm); vec2 tw=normalize(vec2(hWN.z,-hWN.x)+1e-6); vec3 rr=(fl&${F_SHOP})!=0?roomShop(vec3(dot(hWP.xz,tw),hAg,0.),dr,mod(floor(sd/16.),4.),sd):roomHome(vec3((hUv.x-.5)*pw,hAg,0.),dr,abs(pw),sd); room=mix(room,rr*mix(1.65,.50,clamp(dot(hWN,uSun)*1.6,0.,1.)),deep); }
    c=mix(c,room*.72*(.4+.6*hBt.a),hGlass);
    if(covLook.x>.5&&dm<60.&&(fl&${F_BROKEN})==0){ vec2 q=vec2(dot(hWP.xz,vec2(hWN.z,-hWN.x)),hWP.y); float d1=texture2D(uNz,q*vec2(.9,.11)+sd*.13).g,d2=texture2D(uNz,q*.31+sd*.07).r,df=smoothstep(.46,.74,d1*.55+d2*.45)*.15+smoothstep(.22,.0,min(min(hUv.x,1.-hUv.x)*1.6,hUv.y))*.13; c=mix(c,vec3(.30,.27,.21),df*hGlass*smoothstep(60.,30.,dm)); } // a year of dust and rain on the pane
    float lit=step(hh(sd+3.),mix(.42,.20,covLook.x))*smoothstep(.25,.6,uNight); vec3 warm=mix(vec3(1.,.62,.30),vec3(1.,.80,.56),hh(sd+9.));
    hGlow=warm*lit*(.10+room*1.9)*hGlass*(.55+.9*hh(sd+5.));
    if((fl&${F_BROKEN})!=0){ // shot out: teeth of glass round a dark room, and no shine in the hole
      vec2 q=hUv-.5-(vec2(hh(sd+1.),hh(sd+2.))-.5)*.16; float an=atan(q.y,q.x)/6.2832+.5, e1=abs(fract(an*7.+hh(sd))*2.-1.), e2=abs(fract(an*17.+hh(sd+4.))*2.-1.), k=.33+.17*e1+.07*e2, r=length(q*vec2(1.,.94)); float open=1.-smoothstep(k-.008,k+.008,r), rim=smoothstep(.022,.0,abs(r-k-.012));
      c=mix(c+rim*.22,c*0.+room*mix(vec3(.13,.12,.11),vec3(.95),deep),open*step(.3,hGlass)); hGlow*=1.-.7*open; hGlass*=1.-open; } }
  if(vZn>.01&&covLook.y<.5&&(fl&${F_ROOF})!=0&&!kept){ float l=dot(c,vec3(.3,.6,.1)); c=mix(c,l*(hh(dot(hCol.rgb,vec3(17.3,41.7,9.1)))>.42?vec3(1.62,.93,.62):vec3(1.12,1.0,.86))*1.12,.86*vZn); }
  if(vZn>.01&&covLook.y>.5&&hGlass<.5&&!kept){ // the new look: weather on the boards, sun-baked roofs, and windows that sit back in the wall
    bool roof=(fl&${F_ROOF})!=0; float hk=hh(dot(hCol.rgb,vec3(17.3,41.7,9.1))); vec2 q=roof?hWP.xz:vec2(hWP.x+hWP.z,hWP.y); float s1=texture(hA,vec3(vec2(q.x*.42,q.y*.036),${L.stucco}.)).r, s2=texture(hA,vec3(q*.115+.2,${L.concrete}.)).r; float k=vZn;
    if(roof){ float l=dot(c,vec3(.3,.6,.1)); c=mix(c,l*(hk>.42?vec3(1.62,.93,.62):vec3(1.12,1.0,.86))*1.12,.86*k); c*=1.+k*(clamp((s2-.34)*2.2,-.30,.24)+(s1-.75)*.8); }
    else if((fl&${F_GRIME})!=0){ vec2 tg=normalize(vec2(-hWN.z,hWN.x)+1e-5); q=vec2(dot(hWP.xz,tg),hWP.y); float z1=texture2D(uNz,vec2(q.x*.62,q.y*.040)+hk).r,z2=texture2D(uNz,q*.105+hk*7.).g,z3=texture2D(uNz,q*.83).b,lu=dot(c,vec3(.3,.6,.1)),ao=smoothstep(.95,.50,hCol.a);
     float dirt=clamp((z1-.47)*2.2+(z2-.5)*1.4+.04+ao*.5,0.,1.); c=mix(c,c*vec3(.62,.54,.43),dirt*.62*k);
     if((lay<=${L.shake}.||lay==${L.barn}.||lay==${L.batten}.)&&lu>.12){ float pe=smoothstep(0.,.035,z2*.50+z3*.34+z1*.16+ao*.03-mix(.655,.560,hk)); c=mix(c,vec3(.200,.168,.135)*(.55+.9*a.r)*(.8+.5*z3),pe*.86*k); } }
    hRough=mix(hRough,min(1.,hRough*1.1),k); }
  if(vZn>.01&&covLook.y>.5&&hAg>-.05&&lay<${L.w66}.&&(fl&${F_ROOF})==0){ // splashed dirt at the foot of the wall, moss in the corners, and ivy
    vec2 tg=normalize(vec2(-hWN.z,hWN.x)+1e-5),q=vec2(dot(hWP.xz,tg),hAg); float hs=fract(hExt.z*.137), b1=texture2D(uNz,q*vec2(.31,.9)+hs).g; float ft=smoothstep(.85,.02,hAg+(b1-.5)*.9)*vZn; c=mix(c,c*vec3(.42,.36,.26)+vec3(.012,.012,.004),ft*.78);
    if(hExt.z>.5&&uSnow<.7){ float sh; vec4 iv=ivy(q,hExt.z/255.*vZn,hs*3.+hWN.x*1.7,sh,hTl); c=mix(c*(1.-sh),iv.rgb,iv.a); hIv=iv.a; hRough=mix(hRough,.72,iv.a); } }
  if(vZn>.01&&lay>=${L.w66}.&&lay<=${L.wrib}.){ float dt=1.-hUv.y; c*=mix(1.,mix(.42,1.,smoothstep(.015,.17,dt))*mix(.72,1.,smoothstep(.0,.10,min(hUv.x,1.-hUv.x))),hGlass*vZn); }
  if((fl&${F_LAMP})!=0) hGlow=vec3(1.,.70,.38)*2.2*smoothstep(.25,.6,uNight);
  float up=hWN.y; hSnow=(fl&${F_NOSNOW})!=0?0.:uSnow*smoothstep(.30,.62,up+(a.r-.5)*.25)*(1.-hGlass);
  if(lay==${L.seam}.||lay==${L.ribmetal}.) hSnow*=smoothstep(.55,.8,up);
  c=mix(c,vec3(.83,.86,.90)*(.93+.14*a.r),hSnow*(.90+.10*smoothstep(.2,.7,a.g))); diffuseColor.rgb=c; }`)
  .replace('#include <roughnessmap_fragment>',`float roughnessFactor=mix(hRough,.92,hSnow);`)
  .replace('#include <normal_fragment_maps>',`
{ vec2 n2=(hBt.rg*255./127.5-1.)*(1.-.85*hSnow)*(1.+.75*vZn); if(hGlass>.5){ float s=hExt.z; n2+=(vec2(hh(s),hh(s+1.))-.5)*.022+vec2(sin(hUv.y*9.+s),cos(hUv.x*8.+s))*.004; }
  n2=mix(n2,hTl,hIv); vec3 b=cross(normal,hT); normal=normalize(hT*n2.x+b*n2.y+normal*sqrt(max(.05,1.-dot(n2,n2)))); }`)
  .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
if(hGlass>.004){ vec3 V=normalize(vViewPosition); float nv=clamp(dot(normal,V),0.,1.); vec3 R=inverseTransformDirection(reflect(-V,normal),viewMatrix); float F=.13+.87*pow(1.-nv,5.);
  float az=atan(R.z,R.x); float tree=.13+.06*sin(az*7.+hWP.x*.05)+.035*sin(az*19.+hWP.z*.07)+.02*sin(az*47.); float k=smoothstep(tree-.05,tree+.05,R.y);
  vec3 sky=uSkyCol*.318*mix(1.45,.85,smoothstep(0.,.7,R.y)), low=mix(uGroundCol*.30,uSkyCol*.05,smoothstep(-.12,.05,R.y));
  if(covLook.x>.5){ vec3 q=normalize(vec3(R.x,max(R.y,.01),R.z)); sky=skyNew(skyLut(q)*1.12,q,uNight); if(uDomR.z>.5){ vec4 d=domLit(textureLod(uDome,domUv(q),2.5),q,uKeyD,uKeyE,uSkyCol,sky); sky=mix(sky,d.rgb,d.a); } low=mix(uGroundCol*.30,uSkyCol*vec3(.046,.052,.034),smoothstep(-.12,.05,R.y)); }
  totalEmissiveRadiance+=mix(low,sky,k)*F*hGlass*(1.-hSnow); }
totalEmissiveRadiance+=hGlow;`)
  .replace('#include <aomap_fragment>',`reflectedLight.indirectDiffuse*=hCol.a; reflectedLight.directDiffuse*=mix(1.,hCol.a,.35); reflectedLight.indirectSpecular*=hCol.a*(1.-hGlass);`)}
 m.customProgramCacheKey=()=>'houses-v5';return m}

const R0=[45,75,105,140],R1=[220,400,620,900]
export {footprints}
/** building footprints of a loaded tile for collision tests (tile-local metres): [{id,poly:[x,z,..],y0,y1}] */
export function collide(tile){const u=tile.user&&tile.user.houses;return u&&u.foot||[]}
const hit=(P,x,z,r)=>{let c=false,m=1e9;for(let i=0,n=P.length,j=n-2;i<n;j=i,i+=2){const ax=P[j],az=P[j+1],bx=P[i],bz=P[i+1];if((bz>z)!=(az>z)&&x<(ax-bx)*(z-bz)/(az-bz)+bx)c=!c;const dx=bx-ax,dz=bz-az,k=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));m=Math.min(m,(ax+dx*k-x)**2+(az+dz*k-z)**2)}return c||m<r*r}

export default async function create(ctx){
 const {THREE}=ctx,tiles=new Map();let q=ctx.quality??2
 // ---- worker or fallback
 let post,wk=null,seq=0;const wait=new Map()
 const fallback=async()=>{const {handle}=await import('./houses_core.js');post=async(m)=>{await(ctx.idle?ctx.idle():new Promise(r=>setTimeout(r)));return handle(m)[0]}}
 try{wk=new Worker(new URL('./houses_worker.js',import.meta.url),{type:'module'});await new Promise((ok,no)=>{const t=setTimeout(()=>no('timeout'),15000);wk.onmessage=()=>{clearTimeout(t);ok()};wk.onerror=e=>{clearTimeout(t);no(e.message||'worker')}})
  wk.onmessage=e=>{const f=wait.get(e.data.id);wait.delete(e.data.id);if(e.data.r.err)console.warn(e.data.r.err);f&&f(e.data.r)};wk.onerror=e=>console.warn('houses worker',e.message)
  post=(m,tr)=>new Promise(r=>{m.id=++seq;wait.set(m.id,r);wk.postMessage(m,tr||[])})}
 catch(e){console.warn('houses: no worker, using main thread',String(e));wk&&wk.terminate();wk=null;await fallback()}
 const TS=q<1?256:512,abs=new URL(ctx.base||'./',location.href).href;let tx=wk?await post({op:'tex',base:abs,size:TS}):null;if(!tx||!tx.A)tx=await(await import('./houses_core.js')).textures(abs,TS,ctx.idle)
 const tA=mkArr(ctx,tx.A,TS,true),tB=mkArr(ctx,tx.B,TS,false),mat=material(ctx,tA,tB);tx=null
 let over=null;try{const w=ctx.landmarks||(ctx.world&&ctx.world.landmarks)||await(await fetch((ctx.base||'')+'world/landmarks.json')).json();over=w.over||null}catch{}
 const geo=r=>{const g=new THREE.BufferGeometry(),A=(a,n,z)=>new THREE.BufferAttribute(a,n,z)
  g.setAttribute('position',A(r.pos,3));const nb=new THREE.InterleavedBuffer(r.nrm,4);g.setAttribute('normal',new THREE.InterleavedBufferAttribute(nb,3,0,true));g.setAttribute('aLift',new THREE.InterleavedBufferAttribute(nb,1,3,false))
  g.setAttribute('uv',A(r.uv,2));g.setAttribute('aCol',A(r.col,4,true));g.setAttribute('aExt',A(r.ext,4,false));g.setIndex(A(r.idx,1));const s=r.sphere;g.boundingSphere=new THREE.Sphere(new THREE.Vector3(s[0],s[1],s[2]),s[3]+.5);return g}
 const mesh=(g,t,shadow)=>{const m=new THREE.Mesh(g,mat);m.castShadow=shadow;m.receiveShadow=true;m.matrixAutoUpdate=false;m.updateMatrix();t.tile.group.add(m);return m}
 const yard=ctx.yard=createYard(ctx),garden=createGarden(ctx),drop=m=>{if(!m)return;m.parent&&m.parent.remove(m);m.geometry.dispose();if(m.yard){yard.remove(m.yard);m.yard=null}}
 // merged tile mesh whose buildings can be switched off individually (degenerate index ranges)
 const setVis=(L,i,on)=>{if(!L||L.vis[i]==on)return;L.vis[i]=on;const a=L.ranges[i*2],n=L.ranges[i*2+1];if(!n)return;const ix=L.mesh.geometry.index;if(on)ix.array.set(L.src.subarray(a,a+n),a);else ix.array.fill(0,a,a+n);ix.addUpdateRange(a,n);ix.needsUpdate=true;L.count+=on?n:-n;L.mesh.visible=L.count>0}
 const merged=(r,t,sh)=>{const g=geo(r);g.index.onUploadCallback=function(){this.clearUpdateRanges()};return{mesh:mesh(g,t,sh),src:r.idx.slice(),ranges:r.ranges,vis:new Uint8Array(r.ranges.length/2).fill(1),count:r.idx.length}}
 let inflight=0,clock=0,last=new THREE.Vector3(1e9,0,0);const flat=new Set() // ids of buildings that came down (Survive)
 const cp=(s,on=true)=>s&&on?s.buf.slice(s.off,s.off+s.len):null
 async function addTile(tile){const S=tile.sec;if(!S.BLD||tile.user.houses)return;const t={tile,key:tile.i+'_'+tile.j,l0:new Map(),l1:null,l2:null,dead:false,busy1:false};tile.user.houses=t;tiles.set(t.key,t)
  const bld=cp(S.BLD),hgt=cp(S.HGT),spl=S.SPL?S.SPL.buf.slice(S.SPL.off,S.SPL.off+262144):null
  const r=await post({op:'tile',key:t.key,bld,hgt,spl,over},[bld,hgt,spl].filter(Boolean));if(t.dead||!r.info)return
  t.info=r.info;t.ids=r.ids;t.foot=flat.size?r.foot.filter(f=>!flat.has(f.id)):r.foot;t.foot0=r.foot;for(const f of r.foot){let a=1e9,b=1e9,c=-1e9,d=-1e9;for(let i=0;i<f.poly.length;i+=2){a=Math.min(a,f.poly[i]);c=Math.max(c,f.poly[i]);b=Math.min(b,f.poly[i+1]);d=Math.max(d,f.poly[i+1])}f.bb=[a,b,c,d]}t.street=yard.add(streetThings(ctx,tile),tile);t.n=r.ids.length;if(!t.n)return;const m=await post({op:'lod',key:t.key,lod:2});if(t.dead||!m.pos)return;if(ctx.idle)await ctx.idle();if(t.dead)return;t.l2=merged(m,t,false);signs(t,m.anch);last.x=1e9
  if(ctx.camera){const c=ctx.camera.position,d=Math.max(Math.abs(c.x-tile.cx)-256,Math.abs(c.z-tile.cz)-256);if(d<R1[q])await want1(t);await near(t,c,true)}}
 async function want1(t){if(t.l1||t.busy1)return;t.busy1=true;const m=await post({op:'lod',key:t.key,lod:1});if(!t.dead&&m.pos){t.l1=merged(m,t,true);for(let i=0;i<t.n;i++)setVis(t.l1,i,0);last.x=1e9}t.busy1=false}
 async function want0(t,i){t.l0.set(i,null);inflight++;const m=await post({op:'one',key:t.key,i});inflight--;if(t.dead||!t.l0.has(i)){return}if(!m.pos||!m.idx.length){t.l0.set(i,0);return}const h=mesh(geo(m),t,true);if(m.yard&&m.yard.length)h.yard=yard.add(m.yard,t.tile);t.l0.set(i,h);last.x=1e9}
 function dist(t,i,c){const a=t.info,dx=t.tile.cx+a[i*4]-c.x,dz=t.tile.cz+a[i*4+2]-c.z,dy=(a[i*4+1]+3-c.y);return Math.max(0,Math.sqrt(dx*dx+dz*dz+dy*dy)-a[i*4+3]*.8)}
 async function near(t,c){const W=[];for(let i=0;i<t.n;i++){const d=dist(t,i,c);if(d<R0[q]&&!t.l0.has(i)&&!flat.has(t.ids[i]))W.push([d,i])}W.sort((a,b)=>a[0]-b[0]);await Promise.all(W.slice(0,8).map(w=>want0(t,w[1])))}
 function scan(c){const r0=R0[q],r1=R1[q];let best=null,bd=1e9
  for(const t of tiles.values()){if(!t.l2)continue;const dt=Math.hypot(Math.max(0,Math.abs(c.x-t.tile.cx)-256),Math.max(0,Math.abs(c.z-t.tile.cz)-256))
   if(dt<r1+60)want1(t);else if(t.l1&&dt>r1+260){drop(t.l1.mesh);t.l1=null;for(let i=0;i<t.n;i++)setVis(t.l2,i,1)}
   if(dt>r1+60&&!t.l0.size)continue
   for(let i=0;i<t.n;i++){if(flat.size&&flat.has(t.ids[i])){setVis(t.l1,i,0);setVis(t.l2,i,0);const h=t.l0.get(i);if(h)drop(h);t.l0.set(i,0);continue}const d=dist(t,i,c),h=t.l0.get(i);let near=false
    if(d<r0){if(h===undefined){if(d<bd){bd=d;best=[t,i]}}}else if(h!==undefined&&d>r0*1.18+6){if(h)drop(h);t.l0.delete(i)}
    const m=t.l0.get(i);near=!!m
    const one=t.l1&&d<r1;setVis(t.l1,i,!near&&one?1:0);setVis(t.l2,i,!near&&!one?1:0)}
   if(t.signs)t.signs.visible=dt<250}
  if(best&&inflight<3)want0(best[0],best[1]);return best}
 // ---- facade signs from landmark overrides (generated lettering)
 function signs(t,anch){const K=Object.keys(anch||{});if(!K.length||typeof document=='undefined')return;const S=[];for(const i of K)for(const g of [].concat(over[t.ids[i]].sign))S.push([anch[i],g])
  const W=1024,rh=160,cv=Object.assign(document.createElement('canvas'),{width:W,height:Math.min(4096,rh*S.length)}),c=cv.getContext('2d'),P=[],Nn=[],U=[],I=[];const boxes=[]
  S.forEach(([a,g],k)=>{if(!a||(k+1)*rh>cv.height)return;const y=k*rh,sub=g.sub?.34:0;c.fillStyle=g.bg||'#f2efe6';c.fillRect(0,y,W,rh);c.strokeStyle=g.col||'#222';c.globalAlpha=.7;c.lineWidth=5;c.strokeRect(9,y+9,W-18,rh-18);c.globalAlpha=1;c.fillStyle=g.col||'#222';c.textAlign='center';c.textBaseline='middle'
   const fit=(txt,px,yy)=>{let s=px;c.font=`600 ${s}px Georgia,'Noto Serif',serif`;const w=c.measureText(txt).width;if(w>W-70)s*=(W-70)/w;c.font=`600 ${s}px Georgia,'Noto Serif',serif`;c.fillText(txt,W/2,yy)};fit(g.text||'',sub?82:104,y+rh*(sub?.38:.53));if(sub)fit(g.sub,42,y+rh*.76)
   const post=g.where=='post',w=post?1.9:Math.min(a[4]*.55,4.6),h=w*rh/W*1.0,d=post?5:.09,x=a[0]+a[2]*d+(post?a[3]*Math.min(5,a[4]*.4):0),z=a[1]+a[3]*d-(post?a[2]*Math.min(5,a[4]*.4):0),y0=post?a[7]+1.25:Math.min(a[6]-h-.12,Math.max(a[5]+2.85,Math.min(a[6]-h-.5,a[5]+3.6))),tx=a[3],tz=-a[2],b=P.length/3
   for(const sd of post?[1,-1]:[1]){const b=P.length/3;for(const[u,v]of[[-1,0],[1,0],[1,1],[-1,1]]){P.push(x+tx*u*w/2*sd+a[2]*sd*.04,y0+v*h,z+tz*u*w/2*sd+a[3]*sd*.04);Nn.push(a[2]*sd,0,a[3]*sd);U.push((u+1)/2,1-(y+rh*(1-v))/cv.height)}I.push(b,b+1,b+2,b,b+2,b+3)}
   if(post)for(const s of[-1,1])boxes.push([x+tx*s*(w/2+.06),z+tz*s*(w/2+.06),a[7]-.3,y0+h+.12])})
  if(boxes.length){const u0=2/W,v0=1-2/cv.height;for(const[x,z,y0,y1]of boxes)for(const[nx,nz]of[[1,0],[-1,0],[0,1],[0,-1]]){const b=P.length/3,r=.055;for(const[u,v]of[[-1,0],[1,0],[1,1],[-1,1]]){P.push(x+nx*r+nz*u*r,v?y1:y0,z+nz*r-nx*u*r);Nn.push(nx,0,nz);U.push(u0,v0)}I.push(b,b+1,b+2,b,b+2,b+3)}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(Nn,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setIndex(I);const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=8
  const m=new THREE.Mesh(g,new THREE.MeshLambertMaterial({map:tex}));m.castShadow=true;m.receiveShadow=true;t.signs=m;t.tile.group.add(m)}
 function solid(x,z,r=.3){for(const t of tiles.values()){const lx=x-t.tile.cx,lz=z-t.tile.cz;if(!t.foot||Math.abs(lx)>300||Math.abs(lz)>300)continue;for(const f of t.foot){const b=f.bb;if(lx<b[0]-r||lx>b[2]+r||lz<b[1]-r||lz>b[3]+r)continue;if(hit(f.poly,lx,lz,r))return true}}return false}
 if(ctx.app&&!ctx.app.solid)ctx.app.solid=solid
 /** take building id down; hands over its close-up mesh, if there is one, for whoever wants to show the fall */
 function level(id){flat.add(id);let o=null;for(const t of tiles.values()){const i=t.ids?t.ids.indexOf(id):-1;if(i<0)continue;const m=t.l0.get(i)||null;t.l0.set(i,0);setVis(t.l1,i,0);setVis(t.l2,i,0);t.foot=t.foot.filter(f=>f.id!==id);o={tile:t.tile,i,mesh:m,foot:t.foot0.filter(f=>f.id===id)}}last.x=1e9;return o}
 let pend=false
 return{addTile,
  removeTile(tile){const t=tile.user.houses;if(!t)return;t.dead=true;tiles.delete(t.key);if(t.street)yard.remove(t.street);for(const m of t.l0.values())if(m)drop(m);t.l0.clear();drop(t.l1&&t.l1.mesh);drop(t.l2&&t.l2.mesh);t.l1=t.l2=null;if(t.signs){t.signs.material.map.dispose();t.signs.material.dispose();drop(t.signs)}tile.user.houses=null;post({op:'drop',key:t.key})},
  yard,garden,update(dt,c){yard.update(dt||0,c);garden.update(c);garden.hide(flat.has(garden.id));clock+=dt||0;const mv=Math.abs(c.x-last.x)+Math.abs(c.z-last.z)+Math.abs(c.y-last.y);if(mv<1.5&&!pend)return;if(clock<.05&&mv<1e6)return;clock=0;last.copy(c);pend=!!scan(c)},
  setQuality(v){q=v;last.x=1e9;yard.setQuality(v)},setSeason(){},
  stats(){let a=0,b=0,d=0,n=0;for(const t of tiles.values()){for(const m of t.l0.values())if(m){a+=m.geometry.index.count/3;n++}if(t.l1)b+=t.l1.count/3;if(t.l2)d+=t.l2.count/3}return{lod0:a,near:n,lod1:b,lod2:d,tiles:tiles.size,inflight,worker:!!wk}},
  collide,solid,material:mat,tiles,flat,level,async restore(tile){const t=tile.user.houses;if(!t)return;this.removeTile(tile);await addTile(tile)},dispose(){wk&&wk.terminate();tA.dispose();tB.dispose();mat.dispose();yard.dispose();garden.dispose()}}}
