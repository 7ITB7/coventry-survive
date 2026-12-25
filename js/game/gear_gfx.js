// Survival game: first-person weapons and arms (createView) and base-building props (createWorld).
// Meshes and textures are our own, baked by gw/bake (see out/game/NOTES_gear.md). Everything shares one patched MeshStandardMaterial.
import * as THREE from '../../lib/three.module.js';
import {haze} from '../env.js';
const HERE=new URL('../../tex/game/',import.meta.url).href;
// ---------- shared assets
const NL=16; let shared=null;
const gun=async u=>{const r=await fetch(HERE+u);if(!r.ok)throw Error(u+' '+r.status);let b=await r.arrayBuffer();if(new Uint8Array(b,0,2)[0]===31)b=await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();return b;};
const tick=()=>new Promise(r=>setTimeout(r,0));
function parse(buf){ const u8=new Uint8Array(buf),hl=new DataView(buf).getUint32(4,true),J=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,8,hl))),o=8+hl,out={};
  const d16=(at,n,st,f)=>{for(let c=0;c<st;c++){let p=0;for(let i=0;i<n;i++){const z=u8[at+i]|u8[at+n+i]<<8;p=(p+((z>>>1)^-(z&1)))&65535;f(i*st+c,p,c);}at+=2*n;}}, d8=(at,n,st,D,w)=>{for(let c=0;c<st;c++){let p=0;for(let i=0;i<n;i++){p=(p+u8[at++])&255;D[i*w+c]=p;}}};
  for(const k in J.meshes){const m=J.meshes[k],n=m.n,g=new THREE.BufferGeometry(); const P=new Float32Array(n*3),N=new Int8Array(n*4),U=new Float32Array(n*2),C=new Uint8Array(n*4),M=new Uint8Array(n*4),B=new Uint8Array(n*4),X=new Uint16Array(m.ni); d16(o+m.o[0],n,3,(i,v,c)=>{P[i]=m.mn[c]+v/m.q;}); d8(o+m.o[1],n,3,N,4); d16(o+m.o[2],n,2,(i,v)=>{U[i]=(v<<16>>16)/m.uq;}); d8(o+m.o[3],n,4,C,4);d8(o+m.o[4],n,4,M,4);d8(o+m.o[5],n,4,B,4); let hi=0;const q=o+m.o[6];for(let i=0;i<m.ni;i++){const d=u8[q+i]|u8[q+m.ni+i]<<8;X[i]=hi-d;if(d===0)hi++;}
    const A=(a,s,nm)=>new THREE.BufferAttribute(a,s,nm); g.setAttribute('position',A(P,3));g.setAttribute('normal',A(N,4,true));g.setAttribute('uv',A(U,2));g.setAttribute('aC',A(C,4,true));g.setAttribute('aM',A(M,4));g.setAttribute('aB',A(B,4)); g.setIndex(A(X,1));
    g.boundingBox=new THREE.Box3(new THREE.Vector3(...m.mn),new THREE.Vector3(...m.mx));g.boundingSphere=g.boundingBox.getBoundingSphere(new THREE.Sphere()); g.setDrawRange(m.rng[0][0],m.rng[0][1]); out[k]={g,rng:m.rng,meta:m.meta||{},n};} return out; }
async function layers(files,size,srgb,aniso){ // vertical strips -> one array texture; the last file fills alpha
  const im=await Promise.all(files.map(f=>fetch(HERE+f).then(r=>r.blob()).then(b=>createImageBitmap(b,{premultiplyAlpha:'none',colorSpaceConversion:'none'})))); const D=new Uint8Array(size*size*4*NL),c=document.createElement('canvas');c.width=c.height=size;const x=c.getContext('2d',{willReadFrequently:true});
  for(let l=0;l<NL;l++){ im.forEach((b,q)=>{const s=b.width;x.clearRect(0,0,size,size);x.drawImage(b,0,l*s,s,s,0,0,size,size);const p=x.getImageData(0,0,size,size).data,o=l*size*size*4;if(q===0)D.set(p,o);else for(let i=0;i<p.length;i+=4)D[o+i+3]=p[i];}); if(l%3===2)await tick(); } im.forEach(b=>b.close?.());
  const t=new THREE.DataArrayTexture(D,size,size,NL);t.format=THREE.RGBAFormat;t.type=THREE.UnsignedByteType;t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=aniso;t.needsUpdate=true;return t; }
const blank=v=>{const t=new THREE.DataArrayTexture(new Uint8Array(4*NL).map((_,i)=>v[i%4]),1,1,NL);t.needsUpdate=true;return t;};
/** the player's own arms: faded red shirt sleeves and lighter skin than the baked ones */
function dress(S){ const T=[150,52,50]; for(const k in S){ if(k!=='sleeve'&&!/^h_/.test(k))continue; const C=S[k].g.attributes.aC.array,M=S[k].g.attributes.aM.array,n=C.length/4; if(k==='sleeve'){ let a=0;for(let i=0;i<n;i++)a+=C[i*4+1];a/=n; for(let i=0;i<n;i++){const v=Math.min(1.5,C[i*4+1]/a);for(let c=0;c<3;c++)C[i*4+c]=Math.min(255,T[c]*v);for(let c=0;c<4;c++)if(M[i*4+c]===2){M[i*4+c]=15;break;}} } else for(let i=0;i<n;i++){let sk=false;for(let c=0;c<1;c++)if(M[i*4]%16===0)sk=true;if(sk)for(let c=0;c<3;c++)C[i*4+c]=Math.min(255,C[i*4+c]*[1.24,1.27,1.29][c]);} } return S; }
function assets(ctx){ if(shared)return shared; const A=shared={alb:{value:blank([188,188,188,128])},nrm:{value:blank([127,127,150,255])},view:null,world:null,err:null}; const q=ctx.quality??2,size=q<1?256:512,an=Math.min(ctx.renderer?.capabilities.getMaxAnisotropy()||1,q>1?8:4);
  A.pt=(async()=>{const a=await layers(['g_alb.webp','g_h.webp'],size,true,an);const n=await layers(['g_nrm.webp'],size,false,an);A.alb.value=a;A.nrm.value=n;})(); A.pv=gun('g_view.bin').then(b=>A.view=dress(parse(b))); A.pw=gun('g_world.bin').then(b=>A.world=parse(b)); for(const p of[A.pt,A.pv,A.pw])p.catch(e=>{A.err=e;console.error('gear assets',e);}); return A; }
// ---------- material
// wear colour (linear) + metalness, and roughness of the bare material under each layer's worn edges
const WC=[[.5,.3,.2,0,.6],[.30,.23,.17,0,.8],[.35,.3,.28,0,1],[.46,.34,.21,0,.62],[.40,.36,.31,0,.95],[.62,.62,.60,1,.26],[.42,.42,.42,1,.34],[.19,.095,.05,.25,.8],[.30,.25,.22,.7,.55],[.10,.10,.10,0,.6],[.36,.32,.27,0,.95],[.5,.46,.38,0,1],[.2,.17,.14,0,1],[.62,.50,.33,0,.8],[.55,.54,.52,1,.35],[.5,.5,.5,0,.5]];
const GL_COMMON=`uniform sampler2DArray uAlb,uNrm; varying vec4 vC; varying vec3 vM; varying float vWr,vL; varying vec2 vU; varying vec3 vTP,vTN; varying mat3 vO; vec3 gN; float gR,gMt,gW; bool gTri;
const vec4 WC[16]=vec4[16](${WC.map(w=>`vec4(${w.slice(0,4).map(v=>v.toFixed(3))})`).join()}); const float WR[16]=float[16](${WC.map(w=>w[4].toFixed(2)).join()});\n`;
export function gearMaterial(ctx,{view=false,U={},transparent=false}={}){ const A=assets(ctx); const m=new THREE.MeshStandardMaterial({color:0xffffff,roughness:1,metalness:1}); if(transparent){m.transparent=true;}
  const un=Object.assign({uAlb:A.alb,uNrm:A.nrm,uTint:{value:new THREE.Vector4(1,1,1,0)},uAdd:{value:new THREE.Vector3()},uSnowA:ctx.u?.uSnow||{value:0}},U); m.userData.un=un;
  m.onBeforeCompile=s=>{ Object.assign(s.uniforms,un);
    s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
attribute vec4 aC,aM,aB; varying vec4 vC; varying vec3 vM; varying float vWr,vL; varying vec2 vU; varying vec3 vTP,vTN; varying mat3 vO;
${view?'uniform mat4 uB[14]; uniform mat4 uVP; mat4 gB;':''}`)
    .replace('#include <beginnormal_vertex>',`vC=vec4(aC.rgb*aC.rgb,aC.a); float lq=aM.x; vL=mod(lq,16.)+(lq>=16.?16.:0.); vM=vec3(aM.y/127.,aM.z/255.,aM.w/255.*4.); vWr=aB.w/255.; vU=uv; vTP=position; vTN=normal;
${view?'gB=uB[int(aB.x+.5)]; if(aB.z>.5){float w=aB.z/255.; gB=gB*(1.-w)+uB[int(aB.y+.5)]*w;} vec3 objectNormal=normalize(mat3(gB)*normal); vO=normalMatrix*mat3(gB);':'vec3 objectNormal=normalize(vec3(normal)); vO=normalMatrix;'}`)
    .replace('#include <begin_vertex>',view?'vec3 transformed=(gB*vec4(position,1.)).xyz;':'#include <begin_vertex>');
    if(view)s.vertexShader=s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
gl_Position=uVP*mvPosition; gl_Position.z=gl_Position.z*.02-gl_Position.w*.98;`); // own field of view and a thin slice of depth right at the camera: never cuts into walls
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+GL_COMMON+`uniform vec4 uTint; uniform vec3 uAdd; uniform float uSnowA;${view?'uniform vec4 uFP; uniform vec3 uFC,uVF;':''}\n#define G_LAYER float(int(vL+.5)&15)`)
    .replace('#include <map_fragment>',`gTri=vL>15.5; int li=int(vL+.5)&15; vec4 tA,tN; float ly=float(li); vec3 tw=vec3(0.);
if(gTri){ tw=abs(normalize(vTN)); tw=pow(tw,vec3(4.)); tw/=tw.x+tw.y+tw.z; vec3 q=vTP/(li==0?.05:.09); vec4 a=texture(uAlb,vec3(q.zy,ly)),b=texture(uAlb,vec3(q.xz,ly)),c=texture(uAlb,vec3(q.xy,ly)); tA=a*tw.x+b*tw.y+c*tw.z; vec4 na=texture(uNrm,vec3(q.zy,ly)),nb=texture(uNrm,vec3(q.xz,ly)),nc=texture(uNrm,vec3(q.xy,ly)); tN=na*tw.x+nb*tw.y+nc*tw.z; na=na*2.-1.;nb=nb*2.-1.;nc=nc*2.-1.; gN=vO*(vec3(0.,na.y,na.x)*tw.x+vec3(nb.x,0.,nb.y)*tw.y+vec3(nc.xy,0.)*tw.z); }
else { tA=texture(uAlb,vec3(vU,ly)); tN=texture(uNrm,vec3(vU,ly)); gN=vec3(tN.xy*2.-1.,0.); }
gW=smoothstep(.60,.80,vWr*.72+tA.a*.45); vec4 wc=WC[li]; vec3 bc=vC.rgb*tA.rgb*2.; if(li==13||li==3||li==4||li==7)wc.rgb*=.5+tA.a*.9; gW*=step(.004,vWr); diffuseColor.rgb=mix(bc,wc.rgb,gW); gR=mix(clamp(tN.z*vM.x,.05,1.),WR[li]+(tA.a-.5)*.14,gW); gMt=mix(vM.y,wc.w,gW); diffuseColor.rgb*=uTint.rgb;
${view?'':'if(uSnowA>.01){float up=normalize(transpose(mat3(viewMatrix))*normalize(vNormal)).y; float sn=uSnowA*smoothstep(.55,.85,up+tA.a*.25-.12)*smoothstep(.25,.6,vC.a); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.82,.85,.9),sn); gR=mix(gR,.9,sn);gMt*=1.-sn;}'}`)
    .replace('#include <roughnessmap_fragment>','float roughnessFactor=gR;').replace('#include <metalnessmap_fragment>','float metalnessFactor=gMt;')
    .replace('#include <normal_fragment_maps>',`{ vec3 N0=normal; if(gTri) normal=normalize(N0+gN*.9); else { vec3 p=-vViewPosition,q0=dFdx(p),q1=dFdy(p); vec2 s0=dFdx(vU),s1=dFdy(vU); vec3 a=cross(q1,N0),b=cross(N0,q0); vec3 T=a*s0.x+b*s1.x,B=a*s0.y+b*s1.y; float dt=max(dot(T,T),dot(B,B)); float sc=dt==0.?0.:inversesqrt(dt); normal=normalize(T*(gN.x*sc)+B*(gN.y*sc)+N0*sqrt(max(.05,1.-dot(gN.xy,gN.xy)))); } }`)
    .replace('#include <emissivemap_fragment>',`totalEmissiveRadiance+=vC.rgb*vM.z*(1.-uTint.w)+uAdd;`)
    .replace('#include <lights_fragment_end>',`${view?`{ IncidentLight fl; vec3 fd=uFP.xyz-geometryPosition; float dd=dot(fd,fd); if(uFC.r+uFC.g>.001){ fl.visible=true; fl.direction=fd*inversesqrt(dd); fl.color=uFC/(uFP.w+dd); RE_Direct(fl,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);} irradiance+=uVF*(.35+.65*max(0.,dot(normal,normalize(vec3(-.25,.15,.95))))); }`:''}
#include <lights_fragment_end>`)
    .replace('#include <aomap_fragment>',`float gao=vC.a; reflectedLight.indirectDiffuse*=gao; reflectedLight.indirectSpecular*=gao*gao; reflectedLight.directDiffuse*=mix(1.,gao,.45); reflectedLight.directSpecular*=mix(1.,gao,.7);`); };
  m.customProgramCacheKey=()=>'gear'+(view?'V':'W'); return m; }
export {assets as gearAssets,parse as __parse};
// ---------- first-person view model
const V3=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),M4=()=>new THREE.Matrix4(),Q4=()=>new THREE.Quaternion(); const cl=(v,a=0,b=1)=>v<a?a:v>b?b:v, sst=(a,b,x)=>{const t=cl((x-a)/(b-a));return t*t*(3-2*t);};
const _x=V3(),_y=V3(),_z=V3(),_a=V3(),_b=V3(),_c=V3(),_m=M4(),_n=M4(),_q=Q4();
/** orientation from "where the handle points" (u) and "where the edge or muzzle points" (e) */
function orient(q,u,e){ _y.set(u[0],u[1],u[2]).normalize(); _z.set(-e[0],-e[1],-e[2]); _z.addScaledVector(_y,-_z.dot(_y)); if(_z.lengthSq()<1e-6)_z.set(0,0,1); _z.normalize(); _x.crossVectors(_y,_z); _m.makeBasis(_x,_y,_z); return q.setFromRotationMatrix(_m); }
const K=(p,u,e)=>{const q=orient(Q4(),u,e);return new Float32Array([p[0],p[1],p[2],q.x,q.y,q.z,q.w]);};
/** gun pose: position, pitch, yaw, roll (rad) */
const KG=(p,pitch=0,yaw=0,roll=0)=>{const q=Q4().setFromEuler(new THREE.Euler(pitch,yaw,roll,'YXZ'));return new Float32Array([p[0],p[1],p[2],q.x,q.y,q.z,q.w]);};
/** smooth path through keys [t,key] (time-aware Catmull-Rom) */
function path(out,T,t){ const n=T.length; if(t<=T[0][0]){out.set(T[0][1]);return;} if(t>=T[n-1][0]){out.set(T[n-1][1]);return;} let i=0;while(t>=T[i+1][0])i++; const k1=T[i],k2=T[i+1],k0=T[i-1]||k1,k3=T[i+2]||k2,h=k2[0]-k1[0],s=(t-k1[0])/h,s2=s*s,s3=s2*s; const h00=2*s3-3*s2+1,h10=s3-2*s2+s,h01=1-h00,h11=s3-s2; const A=k1[1],B=k2[1],P=k0[1],N=k3[1]; let sg=1; { let d=0;for(let j=3;j<7;j++)d+=A[j]*B[j]; if(d<0)sg=-1; } let sp=1,sn=1; {let d=0,e=0;for(let j=3;j<7;j++){d+=A[j]*P[j];e+=B[j]*N[j];} if(d<0)sp=-1;if(e<0)sn=-1;}
  for(let j=0;j<7;j++){ const r=j>2,b=r?B[j]*sg:B[j],p=r?P[j]*sp:P[j],nn=r?N[j]*sn*sg:N[j]; const m1=k0===k1?0:(b-p)/(k2[0]-k0[0])*h, m2=k3===k2?0:(nn-A[j])/(k3[0]-k1[0])*h; out[j]=h00*A[j]+h10*m1+h01*b+h11*m2; } let l=Math.hypot(out[3],out[4],out[5],out[6])||1; for(let j=3;j<7;j++)out[j]/=l; }
const lerpK=(o,a,b,t)=>{ let d=0;for(let j=3;j<7;j++)d+=a[j]*b[j]; const s=d<0?-1:1; for(let j=0;j<3;j++)o[j]=a[j]+(b[j]-a[j])*t; for(let j=3;j<7;j++)o[j]=a[j]+(b[j]*s-a[j])*t; const l=Math.hypot(o[3],o[4],o[5],o[6])||1;for(let j=3;j<7;j++)o[j]/=l; return o; };
const track=(T,t)=>{ if(t<=T[0][0])return T[0][1]; for(let i=0;i+1<T.length;i++)if(t<T[i+1][0]){const s=sst(T[i][0],T[i+1][0],t);return T[i][1]+(T[i+1][1]-T[i][1])*s;} return T[T.length-1][1]; };
// rest / run / aim poses in view space (x right, y up, -z forward), tuned for the square screen; portrait() pulls them in for a tall narrow one
const one={rest:K([.150,-.140,-.42],[-.30,.86,-.42],[-.25,-.30,-.92]),run:K([.17,-.225,-.35],[-.62,.70,.10],[-.55,-.35,-.75])};
const D={ // light/heavy/thrust: [duration s, hit time s]
  fists:{rest:K([.118,-.135,-.42],[-.80,.58,.10],[-.22,.42,-.88]),run:K([.15,-.225,-.33],[-.45,.88,.1],[-.1,-.2,-1]),light:[.38,.13],heavy:[.62,.26],thrust:[.38,.13],kind:'fist'},
  knife:{...one,light:[.40,.15],heavy:[.62,.27],thrust:[.46,.17]},
  hammer:{...one,rest:K([.150,-.155,-.42],[-.24,.90,-.36],[-.20,-.30,-.93]),light:[.48,.19],heavy:[.76,.35],thrust:[.50,.20]},
  crowbar:{...one,rest:K([.160,-.165,-.44],[-.40,.80,-.45],[-.25,-.35,-.90]),light:[.54,.22],heavy:[.84,.40],thrust:[.56,.22]},
  machete:{...one,rest:K([.168,-.155,-.45],[-.30,.74,-.60],[-.22,-.45,-.86]),light:[.50,.19],heavy:[.78,.35],thrust:[.54,.21]},
  bat:{two:1,rest:K([.150,-.155,-.45],[-.13,.84,-.53],[-.45,-.25,-.85]),run:K([.15,-.235,-.36],[-.70,.66,.05],[-.5,-.4,-.75]),light:[.60,.25],heavy:[.92,.44],thrust:[.60,.24]},
  axe:{two:1,rest:K([.178,-.130,-.47],[-.25,.86,-.45],[-.42,-.38,-.82]),run:K([.16,-.20,-.36],[-.74,.66,.08],[-.5,-.45,-.7]),light:[.70,.30],heavy:[1.05,.50],thrust:[.66,.27]},
  spear:{two:1,rest:K([.165,-.140,-.46],[-.200,.18,-.96],[0,-1,-.2]),run:K([.17,-.21,-.38],[-.50,.72,-.48],[-.1,-.6,-.8]),light:[.52,.20],heavy:[.86,.38],thrust:[.52,.20]},
  bow:{rest:K([.165,-.150,-.54],[-.42,.90,-.12],[-.10,-.06,-1]),run:K([.15,-.215,-.40],[-.92,.38,-.05],[-.2,-.4,-.9]),aim:K([.085,-.075,-.54],[-.34,.94,0],[-.055,.045,-1]),light:[.5,.2],heavy:[.5,.2],thrust:[.5,.2],gun:1},
  pistol:{gun:1,rest:KG([.105,-.150,-.45],.030,.055,-.02),run:KG([.12,-.205,-.37],.50,.35,.10),aim:KG([0,-.0868,-.40],0,0,0),light:[.45,.17],heavy:[.6,.25],thrust:[.45,.17],kick:[.030,.16],cyc:.11},
  shotgun:{gun:1,rest:KG([.115,-.165,-.330],.045,.085,-.05),run:KG([.12,-.205,-.30],.28,.78,.12),aim:KG([0,-.0880,-.36],0,0,0),light:[.55,.22],heavy:[.7,.3],thrust:[.55,.22],kick:[.075,.20],cyc:.78},
  rifle:{gun:1,rest:KG([.115,-.165,-.330],.045,.085,-.05),run:KG([.12,-.205,-.30],.28,.78,.12),aim:KG([0,-.0905,-.35],0,0,0),light:[.55,.22],heavy:[.7,.3],thrust:[.55,.22],kick:[.060,.17],cyc:1.15},
  torch:{...one,rest:K([.155,-.140,-.42],[-.13,.10,-1],[-.05,-1,-.1]),run:K([.17,-.21,-.37],[-.35,.05,-.95],[-.1,-1,0]),light:[.42,.16],heavy:[.62,.28],thrust:[.42,.16]},
  food:{rest:K([.105,-.160,-.44],[-.10,.97,.20],[-.35,.1,-.95]),run:K([.15,-.24,-.38],[-.10,.98,.10],[-.3,0,-1]),use:2.2,light:[.4,.15],heavy:[.4,.15],thrust:[.4,.15]},
  bandage:{rest:K([.095,-.135,-.44],[-.25,.95,.05],[-.6,-.1,-.8]),run:K([.15,-.24,-.38],[-.2,.98,.10],[-.3,0,-1]),use:2.6,light:[.4,.15],heavy:[.4,.15],thrust:[.4,.15]} };
const ALIAS={flashlight:'torch',build:'hammer',hands:'fists',none:null}; const MESH={}; 
// swings as paths of the right hand; "0" = the rest pose
const S1={ // one-handed: slash right to left, back-hand, overhead, stab
  a:[[0,0],[.26,K([.205,-.080,-.40],[.30,.94,.10],[-.62,.20,-.75])],[.44,K([.140,-.070,-.48],[.14,.66,-.74],[-.90,-.05,-.42])],[.55,K([-.02,-.105,-.52],[-.42,.24,-.88],[-.86,-.40,.30])],[.68,K([-.15,-.190,-.44],[-.88,-.02,-.46],[-.25,-.62,.74])],[1,0]],
  b:[[0,0],[.28,K([-.055,-.105,-.42],[-.66,.70,-.20],[.55,.25,-.80])],[.45,K([-.02,-.085,-.48],[-.50,.42,-.76],[.84,-.05,-.54])],[.55,K([.105,-.105,-.52],[.18,.24,-.95],[.95,-.25,.16])],[.69,K([.235,-.17,-.45],[.80,.18,-.55],[.35,-.35,.86])],[1,0]],
  heavy:[[0,0],[.20,K([.135,-.060,-.40],[-.02,.99,.05],[-.05,.10,-.99])],[.36,K([.120,.020,-.36],[.08,.80,.58],[0,.58,-.80])],[.45,K([.085,.005,-.49],[-.06,.74,-.66],[-.05,-.66,-.74])],[.53,K([.050,-.125,-.53],[-.13,.36,-.92],[-.02,-.92,-.36])],[.66,K([.035,-.215,-.47],[-.22,.10,-.97],[-.1,-.97,-.1])],[1,0]],
  thrust:[[0,0],[.26,K([.170,-.150,-.33],[-.16,.38,-.91],[0,-.91,-.38])],[.42,K([.09,-.115,-.54],[-.13,.16,-.98],[0,-1,-.1])],[.52,K([.065,-.105,-.61],[-.13,.14,-.98],[0,-1,-.1])],[1,0]] };
const S2={ // two-handed
  a:[[0,0],[.29,K([.190,-.095,-.38],[.36,.92,.05],[-.55,.20,-.80])],[.45,K([.140,-.085,-.46],[.30,.50,-.81],[-.85,.05,-.52])],[.55,K([-.01,-.125,-.50],[-.30,.14,-.94],[-.94,-.18,.28])],[.68,K([-.13,-.185,-.41],[-.90,.08,-.42],[-.25,-.35,.90])],[1,0]],
  b:[[0,0],[.30,K([-.035,-.110,-.40],[-.72,.66,-.15],[.45,.20,-.87])],[.46,K([-.02,-.105,-.45],[-.60,.30,-.74],[.78,-.02,-.62])],[.55,K([.10,-.125,-.50],[.12,.14,-.98],[.97,-.20,.10])],[.69,K([.200,-.17,-.42],[.80,.20,-.55],[.42,-.25,.87])],[1,0]],
  heavy:[[0,0],[.20,K([.105,-.055,-.40],[-.02,.99,.08],[-.05,.10,-.99])],[.37,K([.085,.025,-.35],[.06,.76,.64],[0,.64,-.76])],[.455,K([.06,.015,-.45],[-.04,.80,-.60],[0,-.60,-.80])],[.53,K([.050,-.125,-.50],[-.14,.42,-.90],[0,-.90,-.42])],[.66,K([.040,-.205,-.44],[-.24,.20,-.95],[-.1,-.95,-.2])],[1,0]],
  thrust:[[0,0],[.28,K([.165,-.155,-.34],[-.18,.34,-.92],[0,-.92,-.34])],[.44,K([.10,-.13,-.52],[-.16,.16,-.98],[0,-1,-.1])],[.54,K([.085,-.125,-.57],[-.16,.14,-.98],[0,-1,-.1])],[1,0]] };
const SP={thrust:[[0,0],[.28,K([.185,-.155,-.32],[-.17,.14,-.97],[0,-1,-.1])],[.42,K([.115,-.120,-.60],[-.12,.07,-.99],[0,-1,-.05])],[.50,K([.095,-.112,-.68],[-.115,.065,-.99],[0,-1,-.05])],[1,0]],
  heavy:[[0,0],[.34,K([.175,-.055,-.32],[-.20,-.02,-.97],[0,-1,.05])],[.46,K([.09,-.060,-.62],[-.10,-.10,-.98],[0,-1,.1])],[.55,K([.075,-.080,-.72],[-.09,-.12,-.98],[0,-1,.1])],[1,0]]};
const KNEE={jab:[[0,0],[.24,K([.140,-.150,-.36],[-.80,.58,.12],[-.15,.4,-.9])],[.42,K([.045,-.085,-.60],[-.96,.26,-.05],[-.05,.05,-1])],[.50,K([.040,-.082,-.63],[-.97,.20,-.05],[-.05,0,-1])],[1,0]],
  hook:[[0,0],[.34,K([.185,-.165,-.36],[-.55,.82,.05],[-.5,.1,-.85])],[.46,K([.13,-.10,-.54],[-.75,.62,-.2],[-.85,.15,-.5])],[.54,K([-.02,-.055,-.60],[-.80,.55,-.25],[-.95,.2,.1])],[.68,K([-.09,-.08,-.50],[-.7,.65,-.2],[-.8,.2,.5])],[1,0]]};
const BUTT=[[0,0],[.28,KG([.16,-.13,-.28],.35,.55,-.30)],[.44,KG([.02,-.10,-.42],.25,1.05,-.55)],[.54,KG([-.03,-.12,-.44],.10,1.15,-.6)],[1,0]];
const NB=14, SEQ={};
export function createView(ctx,opt={}){
  const A=assets(ctx),scene=ctx.scene,U={uB:{value:Array.from({length:NB},M4)},uVP:{value:M4()},uFP:{value:new THREE.Vector4(0,0,-1,.02)},uFC:{value:V3()},uVF:{value:V3()}}; const mat=gearMaterial(ctx,{view:true,U});
  const group=new THREE.Group();group.name='viewmodel';group.matrixAutoUpdate=group.matrixWorldAutoUpdate=false; const empty=new THREE.BufferGeometry(); const mesh=new THREE.Mesh(empty,mat); mesh.frustumCulled=false;mesh.renderOrder=-5;mesh.receiveShadow=true;mesh.castShadow=false;mesh.visible=false;mesh.matrixAutoUpdate=mesh.matrixWorldAutoUpdate=false; group.add(mesh); scene.add(group);
  const toCam=function(r,s,cam){this.matrixWorld.copy(cam.matrixWorld);}; mesh.onBeforeRender=toCam;
  // --- muzzle flash and smoke: one small transparent mesh
  const NP=9,fg=new THREE.BufferGeometry(); {const p=new Float32Array(NP*12),ix=[];for(let i=0;i<NP;i++){for(let c=0;c<4;c++)p.set([c&1?1:-1,c&2?1:-1,i],(i*4+c)*3);ix.push(i*4,i*4+1,i*4+3,i*4,i*4+3,i*4+2);}fg.setAttribute('position',new THREE.BufferAttribute(p,3));fg.setIndex(ix);}
  const fu={uVP:U.uVP,uP:{value:V3()},uDir:{value:V3(0,0,-1)},uT:{value:9},uS:{value:1},uR:{value:0},uL:{value:V3(1,1,1)}}; const fm=new THREE.ShaderMaterial({transparent:true,depthWrite:false,fog:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,uniforms:fu,
    vertexShader:`uniform mat4 uVP; uniform vec3 uP,uDir; uniform float uT,uS,uR; varying vec2 v; varying float vI,vA; float h(float n){return fract(sin(n*91.7+uR*37.3)*4375.5);} void main(){ float i=position.z; v=position.xy; vI=i; vec3 c=uP; vec2 q=position.xy; vec3 p; if(i<.5){ float s=.105*uS*(.8+.4*h(1.)); float a=uR*6.; q=mat2(cos(a),sin(a),-sin(a),cos(a))*q; p=c+uDir*.02+vec3(q*s,0.); vA=step(uT,.055); }
 else if(i<2.5){ vec3 sd=i<1.5?normalize(cross(uDir,vec3(0.,1.,.01))):vec3(0.,1.,0.); float l=.17*uS*(.75+.5*h(i)); p=c+uDir*(q.x*.5+.5)*l+sd*q.y*.034*uS; vA=step(uT,.055); }
 else { float t=max(0.,uT-.02),k=h(i+3.),g=1.-exp(-t*3.2); float s=(.022+.115*g*(.6+k*.7))*uS; float a=k*6.+t*(k-.5)*2.; q=mat2(cos(a),sin(a),-sin(a),cos(a))*q; p=c+uDir*g*(.05+.30*k)*uS+vec3((h(i)-.5)*.10,(h(i+7.)-.3)*.10,0.)*g*uS+vec3(.03,.10,0.)*t*t; p+=vec3(q*s,0.); vA=.30*exp(-t*4.2)*smoothstep(0.,.03,t); }
 gl_Position=uVP*vec4(p,1.); gl_Position.z=gl_Position.z*.02-gl_Position.w*.98; }`,
    fragmentShader:`uniform vec3 uL; uniform float uR; varying vec2 v; varying float vI,vA;
#include <common>
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
#define H(q) fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453)
 return mix(mix(H(i),H(i+vec2(1.,0.)),f.x),mix(H(i+vec2(0.,1.)),H(i+1.),f.x),f.y);}
void main(){ if(vA<=.001)discard; vec4 o; if(vI<.5){ float r=length(v),a=atan(v.y,v.x); float st=.16+.95*pow(n(vec2(a*2.6+uR*31.,uR*17.)),2.6)+.30*pow(n(vec2(a*6.5+uR*11.,3.)),3.); float m=smoothstep(st,st*.10,r); m*=m; vec3 c=mix(vec3(1.,.34,.06),vec3(1.,.86,.58),smoothstep(.50,.0,r)); o=vec4(c*m*(1.6+5.*smoothstep(.35,.0,r)),m*.2); }
 else if(vI<2.5){ float x=v.x*.5+.5; float w=mix(.35,.95,smoothstep(0.,.35,x))*smoothstep(1.,.45,x); w*=.75+.5*n(vec2(x*7.+uR*9.,vI)); float m=smoothstep(w,w*.1,abs(v.y)); vec3 c=mix(vec3(1.,.90,.68),vec3(1.,.36,.06),smoothstep(.05,.8,x+abs(v.y)*.5)); o=vec4(c*m*6.,m*.15); }
 else { float r=length(v); float m=smoothstep(1.,.05,r+(n(v*2.3+vI*7.)-.5)*.9)*vA; o=vec4(uL,m); }

 gl_FragColor=vec4(o.rgb,o.a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
 if(vI>2.5)gl_FragColor.rgb*=o.a; }`});
  const fx=new THREE.Mesh(fg,fm);fx.frustumCulled=false;fx.renderOrder=30;fx.visible=false;fx.matrixAutoUpdate=fx.matrixWorldAutoUpdate=false;group.add(fx);
  // the flash lights the street through the engine's own torch beam, so no light is added and no shader is rebuilt
  let flash=0; const hd=haze.covHead.value,keep={x:0,y:0,z:0,w:0},pb=scene.onBeforeRender,pa=scene.onAfterRender; let lit=false; scene.onBeforeRender=function(r,s,cam,t){pb.call(this,r,s,cam,t);lit=false;if(flash>.03&&group.visible){keep.x=hd.x;keep.y=hd.y;keep.z=hd.z;keep.w=hd.w;const e=cam.matrixWorld.elements;hd.x=-e[8];hd.y=-e[9];hd.z=-e[10];hd.w=-(Math.abs(hd.w)+flash*(ctx.u?.uNight.value>.2?9:3));lit=true;}}; scene.onAfterRender=function(r,s,cam,t){if(lit){hd.x=keep.x;hd.y=keep.y;hd.z=keep.z;hd.w=keep.w;lit=false;}pa.call(this,r,s,cam,t);};
  // --- one merged geometry per weapon: weapon + both hands + sleeves
  const cache=new Map(); function assemble(id){ let c=cache.get(id); if(c)return c; const S=A.view,w=S['w_'+id],d=D[id],meta=w.meta,I=M4(); const list=[]; if(w.n)list.push([w,I,-1]); const RM=meta.RM?M4().fromArray(meta.RM):M4(),hr=S['h_'+meta.hand]; const wrT=h=>M4().makeTranslation(h.meta.wr[0],h.meta.wr[1],h.meta.wr[2]-.012);
    list.push([hr,RM,0],[S.sleeve,M4().multiplyMatrices(RM,wrT(hr)),0]); const bind=(M,h)=>{const o=V3(...h.meta.wr).applyMatrix4(M),x=V3(1,0,0).transformDirection(M),z=V3(0,0,1).transformDirection(M);const F=M4().makeBasis(x,V3().crossVectors(z,x),z).setPosition(o);return{o,x,inv:F.invert()};}; const R=bind(RM,hr); let L=null; let lm=null;
    if(id==='bandage'||id==='food'){ lm=M4().makeScale(-1,1,1); const h=S.h_fist; list.push([h,lm,2],[S.sleeve,M4().multiplyMatrices(lm,wrT(h)),2]); if(id==='bandage')list.push([S.wrapband,M4().multiplyMatrices(lm,wrT(h)),2]); L=bind(lm,h);} else if(meta.LM){ lm=M4().fromArray(meta.LM); const h=S['h_'+meta.left.hand]; list.push([h,lm,2],[S.sleeve,M4().multiplyMatrices(lm,wrT(h)),2]); L=bind(lm,h); }
    if(S.casing&&(id==='pistol'||id==='rifle'||id==='shotgun'))list.push([S.casing,M4().makeScale(...(id==='shotgun'?[1.7,1.55,1.7]:id==='rifle'?[1,1.7,1]:[1,1,1])),9]);
    let nv=0,ni=0;for(const [m] of list){nv+=m.n;ni+=m.rng[0][1];} const P=new Float32Array(nv*3),N=new Int8Array(nv*4),UV=new Float32Array(nv*2),C=new Uint8Array(nv*4),Mm=new Uint8Array(nv*4),B=new Uint8Array(nv*4),X=new Uint16Array(ni); let o=0,q=0; const nm=new THREE.Matrix3();
    for(const [m,T,bo] of list){ const g=m.g,p=g.attributes.position.array,n=g.attributes.normal.array,b=g.attributes.aB.array,ix=g.index.array,mir=T.determinant()<0; nm.getNormalMatrix(T); for(let i=0;i<m.n;i++){ _a.fromArray(p,i*3).applyMatrix4(T).toArray(P,(o+i)*3); _a.set(n[i*4],n[i*4+1],n[i*4+2]).applyMatrix3(nm).normalize(); N[(o+i)*4]=_a.x*127;N[(o+i)*4+1]=_a.y*127;N[(o+i)*4+2]=_a.z*127; const j=(o+i)*4; if(bo<0){B[j]=b[i*4];B[j+1]=b[i*4+1];}else if(bo===9){B[j]=B[j+1]=11;}else{B[j]=b[i*4]+bo;B[j+1]=(b[i*4+1]||b[i*4])+bo;} B[j+2]=b[i*4+2];B[j+3]=b[i*4+3]; }
      UV.set(g.attributes.uv.array,o*2);C.set(g.attributes.aC.array,o*4);Mm.set(g.attributes.aM.array,o*4); const k=m.rng[0][1]; for(let i=0;i<k;i+=3){X[q+i]=ix[i]+o;X[q+i+1]=ix[i+(mir?2:1)]+o;X[q+i+2]=ix[i+(mir?1:2)]+o;} o+=m.n;q+=k; }
    const G=new THREE.BufferGeometry(); G.setAttribute('position',new THREE.BufferAttribute(P,3));G.setAttribute('normal',new THREE.BufferAttribute(N,4,true));G.setAttribute('uv',new THREE.BufferAttribute(UV,2));G.setAttribute('aC',new THREE.BufferAttribute(C,4,true));G.setAttribute('aM',new THREE.BufferAttribute(Mm,4));G.setAttribute('aB',new THREE.BufferAttribute(B,4));G.setIndex(new THREE.BufferAttribute(X,1)); G.boundingSphere=new THREE.Sphere(V3(),1e3);
    c={id,G,R,L,meta,d,tris:ni/3,verts:nv}; cache.set(id,c); return c; }
  // --- state
  let cur=null,want=null,id=null,raise=0,swapT=0; const B=U.uB.value,pose=new Float32Array(7),tmpK=new Float32Array(7),tmpK2=new Float32Array(7),lpose=new Float32Array(7); let act=null,actT=0,alt=0,time=0,ph=0,run=0,aim=0,spd=0,draw=0,loaded=true,sinceShot=9; let lagX=0,lagY=0,lvx=0,lvy=0,kz=0,kzv=0,kr=0,krv=0,krx=0,krxv=0; const pq=Q4();let first=true,portrait=0; let blockT=0;
  const root=M4(),Mw=M4(),off=M4(),offR=M4(),offL=M4(),mz=V3(),ej={t:9,p:V3(),v:V3(),r:0}; const eul=new THREE.Euler();
  const compose=(M,k)=>{_q.set(k[3],k[4],k[5],k[6]);_a.set(k[0],k[1],k[2]);return M.compose(_a,_q,_b.set(1,1,1));};
  const fit=k=>{ // portrait: closer to the middle, lower and further away
    if(portrait>0){const g=cl(1-aim);k[0]*=1-.40*portrait*g;k[1]-=.030*portrait*g;k[2]-=.045*portrait*g;} };
  const SR=V3(.20,-.24,.16),SL=V3(-.15,-.35,.12); const el=V3(),fd=V3(),wri=V3(),pole=V3();
  /** forearm bone: wrist fixed to the hand, elbow found by two-bone reach towards the shoulder */
  function forearm(out,hand,bind,left,lift=0){ wri.copy(bind.o).applyMatrix4(hand); const S=left?SL:SR; fd.subVectors(S,wri); const d=fd.length(),u=.29,l=.27; fd.divideScalar(d||1); const dd=cl(d,.06,u+l-.005); const a=(l*l-u*u+dd*dd)/(2*dd),h=Math.sqrt(Math.max(0,l*l-a*a)); pole.set(left?-.55:.55,-.85+lift,.15); pole.addScaledVector(fd,-pole.dot(fd)).normalize(); el.copy(wri).addScaledVector(fd,a).addScaledVector(pole,h); _z.subVectors(el,wri).normalize(); _x.copy(bind.x).transformDirection(hand); _x.addScaledVector(_z,-_x.dot(_z)).normalize(); _y.crossVectors(_z,_x); out.makeBasis(_x,_y,_z).setPosition(wri).multiply(bind.inv); }
  const start=(name,dur,data={})=>{act={name,dur,...data};actT=0;return dur;};
  function apply(nid){ id=nid; if(!nid||!A.view||!A.view['w_'+nid]){cur=null;mesh.visible=false;return;} cur=assemble(nid); mesh.geometry=cur.G; mesh.visible=true; for(let i=0;i<NB;i++)B[i].identity(); act=null;loaded=true;draw=0;ej.t=9;sinceShot=9; }
  const swingKeys=(kind)=>{ const d=cur.d; if(id==='fists'){ if(kind==='heavy')return KNEE.hook; return KNEE.jab; } if(d.gun)return BUTT; if(id==='spear')return SP[kind==='heavy'?'heavy':'thrust']; const T=d.two?S2:S1; if(kind==='heavy')return T.heavy;if(kind==='thrust')return T.thrust; return (alt++&1)?T.b:T.a; };
  const api={ group,ready:Promise.all([A.pt,A.pv]).then(()=>true,()=>false),get id(){return want;},get visible(){return group.visible;},set visible(v){group.visible=v;},ids:Object.keys(D),timings:D,
    /** weapon id or null; lowers the old one, raises the new one (about 0.4 s); {instant:true} skips that */
    set(n,o={}){ if(n in ALIAS)n=ALIAS[n]; if(n&&!D[n]){console.warn('unknown gear',n);n='fists';} if(n===want&&!o.instant)return .0; want=n; if(o.instant){swapT=0;raise=1;apply(n);pend=!A.view;return 0;} swapT=.001;pend=false; return .42; },
    /** kind: 'light' | 'heavy' | 'thrust' -> {dur,hit}; also usable as a number (dur) */
    swing(kind='light'){ if(!cur&&!D[want])return{dur:0,hit:0}; const d=D[want],t=d[kind]||d.light; if(cur)start('swing',t[0],{kind,keys:swingKeys(kind),hand:id==='fists'&&kind!=='heavy'?(alt++&1):0,hitAt:t[1]/t[0],key0:0}); return{dur:t[0],hit:t[1],valueOf(){return t[0];}}; },
    /** fires: recoil, flash, slide / pump / bolt; returns the time until the next shot is possible */
    shoot(){ const d=D[want];if(!d)return 0; if(want==='bow'){ if(!cur)return .9; start('bowshot',.95,{from:draw}); loaded=false; return .95; } if(!d.kick)return 0; if(cur){ kzv+=d.kick[0]*34*(1-aim*.25);krxv+=d.kick[1]*30*(1-aim*.35);krv+=(Math.random()-.5)*d.kick[1]*16; sinceShot=0; fu.uT.value=0;fu.uR.value=Math.random();fu.uS.value=want==='shotgun'?1.45:want==='rifle'?1.15:.85; flash=1; start('shot',d.cyc); } return d.cyc; },
    /** n = rounds to load (shotgun and rifle load one by one) -> seconds */
    reload(n){ if(want==='pistol')return start('magswap',1.55); if(want==='shotgun')return start('shells',.45+.50*(n=cl(n||4,1,8))+.55,{n}); if(want==='rifle')return start('rounds',.85+.48*(n=cl(n||4,1,5)),{n}); if(want==='bow'){loaded=true;return start('nock',.6);} return 0; },
    dry(){ sinceShot=9; if(cur&&cur.d.gun&&want!=='bow'){start('dry',.16);kzv+=.10;} return .16; },
    /** eating, bandaging, hammering a nail: plays the use animation -> seconds */
    use(){ if(want==='food')return start('eat',2.2); if(want==='bandage')return start('wrap',2.6); if(want==='hammer')return start('build',.62,{keys:S1.heavy}); return 0; },
    /** 0..1, how far the bow is drawn */
    get draw(){return draw;}, get busy(){return !!act;}, get loaded(){return loaded;},
    /** world position of the muzzle (or arrow tip) as seen on screen; dir (optional) gets the view direction */
    muzzle(out=V3(),dir){ const c=ctx.camera; out.copy(mz); const k=U.uVP.value.elements,pr=c.projectionMatrix.elements; out.x*=k[0]/pr[0];out.y*=k[5]/pr[5]; out.applyMatrix4(c.matrixWorld); if(dir)c.getWorldDirection(dir); return out; },
    stats:()=>({verts:cur?.verts||0,tris:cur?.tris||0,calls:(mesh.visible?1:0)+(fx.visible?1:0)}),
    update(dt,s={}){ dt=Math.min(.05,dt||0); time+=dt; const cam=ctx.camera; if(pend&&A.view){pend=false;apply(want);}
      // projection: own field of view, wider on a narrow screen
      const asp=cam.aspect; portrait=cl((.95-asp)/.45); const tv=Math.tan((55+portrait*15)*Math.PI/360),nr=.02,fr=12,e=U.uVP.value.elements; e.fill(0);e[0]=1/(tv*asp);e[5]=1/tv;e[10]=-(fr+nr)/(fr-nr);e[11]=-1;e[14]=-2*fr*nr/(fr-nr);
      // change of weapon
      if(swapT>0){ if(id&&raise>0&&swapT<1){raise=Math.max(0,raise-dt/.15);if(raise<=0)swapT=1;} else { if(swapT<2){if(want&&!A.view){return;}apply(want);raise=0;swapT=2;} raise=Math.min(1,raise+dt/.27);if(raise>=1)swapT=0; } } if(!cur){fx.visible=false;return;}
      const d=cur.d,sp=s.speed||0; spd+=(sp-spd)*(1-Math.exp(-dt*7)); const runW=(typeof s.run==='number'?s.run:s.run?1:0)*(act?0:1)*cl(sp/2.5); run+=(runW-run)*(1-Math.exp(-dt*(runW>run?7:11))); const aw=(typeof s.aim==='number'?s.aim:s.aim?1:0); const canAim=d.aim&&(!act||/shot|dry|bowshot|nock/.test(act.name)); aim+=((canAim?aw:0)-aim)*(1-Math.exp(-dt*13));
      // look lag from the camera itself
      _q.copy(cam.quaternion); if(first){pq.copy(_q);first=false;} { _a.set(0,0,-1).applyQuaternion(_q); pq.invert(); _a.applyQuaternion(pq); const yx=cl(Math.atan2(_a.x,-_a.z),-.3,.3),py=cl(Math.asin(cl(_a.y,-1,1)),-.3,.3); pq.copy(_q); const k=dt>0?1:0; lagX+=yx*k*.55;lagY+=py*k*.55; lagX=cl(lagX,-.11,.11);lagY=cl(lagY,-.09,.09); const f=Math.exp(-dt*9); lagX*=f;lagY*=f; }
      // steps
      if(s.bob!==undefined&&isFinite(s.bob))ph=s.bob*Math.PI*2; else ph+=dt*Math.PI*(spd<.2?0:1.35+spd*.42)*1.0; const wk=cl(spd/1.6)*(1-aim*.75),A1=.0065*wk*(1+run*2.0); const bx=Math.sin(ph)*A1*1.15,by=-Math.abs(Math.cos(ph))*A1*1.25+A1*.6,br=Math.sin(ph)*.012*wk*(1+run*1.6);
      const iw=(1-wk*.6)*(1-aim*.72),ix=Math.sin(time*.83)*.0022*iw+Math.sin(time*1.9+1)*.0007*iw,iy=Math.sin(time*1.52)*.0030*iw,ir=Math.sin(time*.71+2)*.009*iw;
      // recoil springs
      const sub=dt>.02?3:1,h=dt/sub; for(let i=0;i<sub;i++){ kzv+=(-kz*260-kzv*22)*h;kz+=kzv*h; krxv+=(-krx*190-krxv*18)*h;krx+=krxv*h; krv+=(-kr*170-krv*17)*h;kr+=krv*h; } sinceShot+=dt; flash=Math.max(0,flash-dt*15);
      // base pose
      lerpK(pose,d.rest,d.run,run); if(d.aim)lerpK(pose,pose,d.aim,sst(0,1,aim)); let T=0; offR.identity();offL.identity(); for(let i=5;i<NB;i++)B[i].identity(); let useAlt=0;
      const mv=(b,x,y,z)=>B[b].makeTranslation(x,y,z); if(d.kick||id==='bow'){ if(id==='shotgun'||id==='rifle')mv(6,0,-9,0); }
      if(act){ actT+=dt; T=cl(actT/act.dur); const a=act,t=actT; const n=a.name;
        if(n==='swing'){ const ks=a.keys; if(a.hand===1){useAlt=1;} else { SEQ.k=ks; runKeys(tmpK,ks,T,a.hitAt,ks===BUTT?.5:.5); pose.set(tmpK); } }
        else if(n==='build'){ runKeys(tmpK,a.keys,T,.5); lerpK(pose,pose,tmpK,.72); }
        else if(n==='shot'){ if(id==='pistol'){ const b=t<.022?t/.022:t<.045?1:1-cl((t-.045)/.05); mv(5,0,0,.036*b); if(t>=.02&&ej.t>5)eject(); }
          else if(id==='shotgun'){ const b=track([[0,0],[.24,0],[.36,1],[.44,1],[.58,0]],t); mv(5,0,0,.092*b);mv(10,0,0,.045*b);offL.makeTranslation(0,0,.092*b); const w=track([[0,0],[.18,0],[.34,1],[.50,.8],[.76,0]],t); tilt(pose,w*.05,w*.05,-w*.20,-.012*w,-.012*w,.02*w); if(t>.34&&ej.t>5&&t<.5)eject(); }
          else if(id==='rifle')bolt(t-.20,pose); }
        else if(n==='dry'){ mv(7,0,0,.004*Math.sin(T*Math.PI)); }
        else if(n==='magswap'){ const w=track([[0,0],[.22,1],[1.12,1],[1.38,0]],t); tilt(pose,w*.34,w*.30,-w*.50,-.035*w,.055*w,.035*w); const out=track([[.16,0],[.34,1]],t),inn=track([[.62,1],[.90,.16],[.96,.16],[1.02,0]],t),m=t<.5?out:inn; const md=t<.5?.40*out*out:.17*inn; _a.set(0,-.96,.28); mv(6,_a.x*md,_a.y*md,_a.z*md); const lh=track([[0,0],[.24,1],[1.06,1],[1.32,0]],t); const g=t<.5?track([[.10,0],[.45,1]],t):track([[.55,1],[.90,.16],[.96,.16],[1.02,0]],t); offL.makeTranslation(-.012*lh,-.055*lh-.17*g*lh,.010*lh+.055*g*lh); offL.multiply(_n.makeRotationZ(-.25*lh)); if(t>1.0&&t<1.08){krxv+=dt*3;} mv(5,0,0,.036*track([[0,1],[1.14,1],[1.18,0]],t)*(a.open===false?0:1)); }
        else if(n==='shells'){ const w=track([[0,0],[.25,1],[a.dur-.62,1],[a.dur-.30,0]],t); tilt(pose,w*.10,w*.20,-w*.62,-.02*w,.050*w,-.01*w); const k=(t-.30)/.50,i=Math.floor(k),f=k-i; if(k>=0&&i<a.n){ const L=cur.meta.load; const g=track([[0,1],[.42,.22],[.55,.10],[.78,-.12],[1,1]],f); const lx=-.10*Math.max(0,g),ly=-.155*Math.max(0,g),lz=Math.max(0,g)*.06; if(f<.80)mv(6,L[0]+lx,L[1]+ly-.012+Math.min(0,g)*-.06,L[2]+lz+Math.min(0,g)*.35); _a.set(L[0]+lx+.012,L[1]+ly-.030,L[2]+lz-.012); handTo(offL,_a,.95); if(f>.45&&f<.62)kzv+=dt*.8; } else { const e2=k<0?sst(0,.30,t):1-sst(a.dur-.62,a.dur-.36,t); const L=cur.meta.load; _a.set(L[0]-.088,L[1]-.185,L[2]+.05); handTo(offL,_a,e2*.95); }
          const pt=t-(a.dur-.50); const b=track([[0,0],[.12,1],[.18,1],[.32,0]],pt); if(pt>0){mv(5,0,0,.092*b);mv(10,0,0,.045*b);offL.premultiply(_n.makeTranslation(0,0,.092*b));} }
        else if(n==='rounds'){ const w=track([[0,0],[.25,1],[a.dur-.45,1],[a.dur-.05,0]],t); tilt(pose,w*.16,w*.14,-w*.34,-.02*w,.045*w,.0); boltPose(track([[.10,0],[.22,1],[a.dur-.38,1],[a.dur-.24,0]],t),track([[.22,0],[.36,1],[a.dur-.52,1],[a.dur-.38,0]],t),track([[0,0],[.12,1],[.36,1],[.48,0],[a.dur-.72,0],[a.dur-.56,1],[a.dur-.22,1],[a.dur-.08,0]],t)); const k=(t-.42)/.48,i=Math.floor(k),f=k-i,L=cur.meta.load; if(k>=0&&i<a.n){const g=track([[0,1],[.45,.12],[.60,0],[.72,0],[1,1]],f); const ax=-.09*g,ay=.03*Math.sin(g*2.6)-.13*g*g,az=.05*g; if(f<.74)mv(6,L[0]+ax,L[1]+ay-.012*sst(.5,.7,f),L[2]+az); _a.set(L[0]+ax-.008,L[1]+ay+.012,L[2]+az-.01); handTo(offL,_a,.9,1);} else {const e2=k<0?sst(.05,.42,t):1-sst(a.dur-.5,a.dur-.15,t);_a.set(L[0]-.098,L[1]-.12,L[2]+.05);handTo(offL,_a,e2*.9,1);} }
        else if(n==='eat'){ const c=(t%.72)/.72,g=sst(.0,.10,T)*(1-sst(.92,1,T)),up=track([[0,0],[.42,1],[.66,1],[1,0]],c)*(t<2.12?1:0); tilt(pose,up*.72,0,up*.10,-.050*g-.012*up,.035*g+.062*up,.04*g+.105*up); }
        else if(n==='wrap'){ const g=sst(0,.14,T)*(1-sst(.88,1,T)); const a0=t*5.6; a.g=g; pose[0]+=(-.045+Math.cos(a0)*.030-pose[0]*.0)*g; pose[1]+=(.075+Math.sin(a0)*.052)*g; pose[2]+=(-.02+Math.sin(a0*.5)*.02)*g; tilt(pose,0,0,Math.sin(a0)*.35*g,0,0,0); }
        else if(n==='bowshot'){ draw=a.from*Math.max(0,1-t/.035); if(t<.30)B[12].identity(); B[8].makeTranslation(0,0,0); a.vib=Math.sin(t*150)*Math.exp(-t*16)*.012; if(t>.42)loaded=true; }
        if(actT>=act.dur){ if(act.name==='bowshot')loaded=true; act=null; } }
      fit(pose); compose(Mw,pose);
      // everything rides on the root: sway, bob, lag, recoil, raise
      const low=1-sst(0,1,raise); eul.set(lagY*-.9+krx*(1-aim*.45)-low*.55+ir*.5,lagX*.9+kr*.35+br*.35,lagX*-.65+kr*.5-low*.25+ir*.6+br*.5,'YXZ'); root.makeRotationFromEuler(eul); root.setPosition(bx+ix+lagX*-.17+low*.05,by+iy+lagY*-.15-low*.24+krx*.02,kz*1.0+low*.04); 
      // weapon turns about its grip, not about the eye
      _n.makeTranslation(-pose[0],-pose[1],-pose[2]); off.makeTranslation(pose[0],pose[1],pose[2]); root.multiply(_n); off.multiply(root); B[0].multiplyMatrices(off,Mw); if(low>0||1){ B[0].elements[12]+=0; }
      B[1].multiplyMatrices(B[0],offR); forearm(B[2],B[1],cur.R,false);
      if(id==='fists'||id==='food'||id==='bandage'){ // free left hand: own path
        if(id==='fists'){ mirror(tmpK,pose0(d)); if(act&&useAlt){runKeys(tmpK2,act.keys,T,act.hitAt);mirror(tmpK,tmpK2);} tmpK[1]-=.012; tmpK[2]-=.02; if(act&&!useAlt)tmpK[2]+=.03*Math.sin(T*Math.PI); }
        else if(id==='bandage'){ const g=act?.g||0; tmpK.set(LFA.hold); lerpK(tmpK,LFA.low,LFA.hold,.55+.45*g); }
        else { tmpK.set(LFA.off); }
        fit(tmpK); if(id==='food'&&portrait)tmpK[1]-=.1; compose(Mw,tmpK); _n.makeTranslation(-tmpK[0],-tmpK[1],-tmpK[2]); off.makeTranslation(tmpK[0],tmpK[1],tmpK[2]); off.multiply(_m.copy(root).multiply(_n.makeTranslation(pose[0]-tmpK[0],pose[1]-tmpK[1],pose[2]-tmpK[2]))); B[3].multiplyMatrices(off,Mw); if(cur.L)forearm(B[4],B[3],cur.L,true); }
      else if(cur.L&&id!=='bow'){ B[3].multiplyMatrices(B[0],offL); forearm(B[4],B[3],cur.L,true); }
      if(id==='bow'){ // draw: the left hand pulls string and arrow back; limbs bend
        const tgt=act&&/bowshot|nock/.test(act.name)?0:aim*(loaded?1:0); if(!(act&&act.name==='bowshot'&&actT<.05))draw+=(tgt-draw)*(1-Math.exp(-dt*(tgt>draw?5.5:9))); const v=act?.vib||0,dz=.40*draw+v; const nk=act?.name==='bowshot'?track([[.0,0],[.10,1],[.36,1],[.62,0]],actT/ .95*.95):act?.name==='nock'?track([[0,1],[.45,0]],actT):0; const N=cur.meta.nock; B[5].makeTranslation(-.004*draw,-.004*draw,dz); B[8].makeTranslation(0,-.020*draw,.105*draw+v*.5);B[9].makeTranslation(0,.020*draw,.105*draw+v*.5); const vis=act?.name==='bowshot'&&actT<.34?0:1; if(vis)B[6].makeTranslation(-.004*draw,-.004*draw-.12*nk,dz+.26*nk);else B[6].makeTranslation(0,-9,0); offL.makeTranslation(-.004*draw-.05*nk,-.16*nk,dz+.24*nk+.004); if(act?.name==='bowshot'&&actT<.1)offL.setPosition(-.03*actT*10,-.02*actT*10,.40*act.from+.03); 
        for(const b of[5,6,8,9])B[b].premultiply(B[0]); B[3].multiplyMatrices(B[0],offL); forearm(B[4],B[3],cur.L,true,.35); }
      else for(const b of[5,6,7,10])B[b].premultiply(B[0]);
      // spent case
      if(ej.t<1.2){ ej.t+=dt; ej.v.y-=9.8*dt*.55; ej.p.addScaledVector(ej.v,dt); eul.set(ej.t*17+ej.r,ej.t*9,ej.t*6); B[11].makeRotationFromEuler(eul).setPosition(ej.p); } else { ej.t=9; B[11].makeTranslation(0,-9,0); }
      // muzzle, flash, light
      const mu=cur.meta.muzzle; if(mu)mz.set(mu[0],mu[1],mu[2]);else if(id==='bow')mz.set(0,.011,-.66);else mz.set(0,.3,0); mz.applyMatrix4(B[0]); fu.uT.value+=dt; fx.visible=!!mu&&fu.uT.value<1.3; if(fx.visible){ fu.uP.value.copy(mz); _a.set(0,0,-1).transformDirection(B[0]); fu.uDir.value.copy(_a); const S=ctx.u?.uSkyCol.value,Sn=ctx.u?.uSunCol.value; if(S)fu.uL.value.set(S.r*.25+Sn.r*.12,S.g*.25+Sn.g*.12,S.b*.25+Sn.b*.12); }
      const fl=flash; U.uFP.value.set(mz.x,mz.y+.03,mz.z*.8,.012); U.uFC.value.set(1.,.72,.40).multiplyScalar(fl*fl*.42); const tr=Math.abs(hd.w)/3.2*(id==='torch'?1.25:1); U.uVF.value.set(1,.93,.82).multiplyScalar(cl(tr,0,1.6)*.75+(ctx.u?.uNight.value||0)*.06+(opt.fill||0)); },
    dispose(){ scene.remove(group);scene.onBeforeRender=pb;scene.onAfterRender=pa;for(const c of cache.values())c.G.dispose();mat.dispose();fm.dispose();fg.dispose(); } };
  let pend=false; const LFA={hold:K([-.075,-.115,-.44],[.80,.12,-.58],[.60,.25,-.75]),low:K([-.10,-.23,-.42],[.80,.12,-.58],[.60,.25,-.75]),off:K([-.16,-.30,-.40],[.3,.9,-.1],[.1,0,-1])};
  const pose0=d=>{lerpK(tmpK2,d.rest,d.run,run);return tmpK2;}; const mirror=(o,k)=>{o[0]=-k[0];o[1]=k[1];o[2]=k[2];o[3]=k[3];o[4]=-k[4];o[5]=-k[5];o[6]=k[6];};
  /** path with the hit frame placed at the wanted moment: keys are written so that contact is at 0.5 */
  const kbuf=[]; function runKeys(out,ks,T,hit){ const t=T<hit?T/hit*.5:.5+(T-hit)/(1-hit)*.5; const rest=pose0(cur.d); while(kbuf.length<ks.length)kbuf.push([0,null]); kbuf.length=ks.length; for(let i=0;i<ks.length;i++){kbuf[i][0]=ks[i][0];kbuf[i][1]=ks[i][1]===0?restC(rest):ks[i][1];} path(out,kbuf,t); }
  const rc=new Float32Array(7); const restC=r=>{rc.set(r);return rc;};
  function tilt(k,rx,ry,rz,x,y,z){ _q.set(k[3],k[4],k[5],k[6]); eul.set(rx,ry,rz,'YXZ'); const q=_tq.setFromEuler(eul); q.multiply(_q); k[3]=q.x;k[4]=q.y;k[5]=q.z;k[6]=q.w;k[0]+=x;k[1]+=y;k[2]+=z; } const _tq=Q4();
  /** left hand leaves the fore-end: moves so that its finger tips are at p (weapon space) */
  function handTo(M,p,w,top){ const L=cur.meta.left.m; const px=p.x-(L[0]+.0),py=p.y-(L[1]-(top?-.045:.0)),pz=p.z-(L[2]-.0); M.makeTranslation(px*w,py*w,pz*w); }
  // rifle bolt: k1 lift (0..1), k2 pull (0..1), k3 right hand on the knob (0..1)
  function boltPose(k1,k2,k3){ B[5].makeTranslation(0,.066,.0).multiply(_n.makeRotationZ(k1*1.05)).multiply(_n.makeTranslation(0,-.066,.082*k2)); const an=k1*1.05,x=.0465,y=.0245-.066,c=Math.cos(an),s=Math.sin(an),kx=x*c-y*s,ky=.066+x*s+y*c; offR.makeTranslation((kx-.008)*k3,(ky-.012)*k3,(-.012+.082*k2)*k3).multiply(_n.makeRotationZ(-.25*k3)); }
  function bolt(t,k){ const w=track([[0,0],[.18,1],[.72,1],[.94,0]],t); if(w>0)tilt(k,.05*w,.06*w,-.16*w,-.012*w,.008*w,0); boltPose(track([[.16,0],[.28,1],[.58,1],[.68,0]],t),track([[.28,0],[.40,1],[.46,1],[.58,0]],t),track([[.0,0],[.16,1],[.70,1],[.86,0]],t)); if(t>.38&&t<.5&&ej.t>5)eject(); }
  function eject(){ const e=cur.meta.eject;ej.t=0;ej.p.set(e[0],e[1],e[2]).applyMatrix4(B[0]);ej.v.set(.85+Math.random()*.3,1.05+Math.random()*.25,.25+Math.random()*.2);ej.r=Math.random()*6; }
  return api;
}
// ---------- base building, truck, loot, markers
const FX_FRAG=`#include <common>
float hs(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);} float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1.,0.)),f.x),mix(hs(i+vec2(0.,1.)),hs(i+1.),f.x),f.y);} float fb(vec2 p){return ns(p)*.55+ns(p*2.1+3.)*.3+ns(p*4.3+7.)*.15;}\n`;
/** quads facing the camera (kind: 0 flame, 1 halo, 2 ember); inst=[x,y,z,w,h,kind] */
function fxMesh(ctx,inst,U){ const n=inst.length,g=new THREE.BufferGeometry(),P=new Float32Array(n*12),Q=new Float32Array(n*16),K=new Float32Array(n*8),ix=[]; inst.forEach((q,i)=>{for(let c=0;c<4;c++){P.set([q[0],q[1],q[2]],(i*4+c)*3);Q.set([(c&1?.5:-.5),(c&2?1:0),q[3],q[4]],(i*4+c)*4);K.set([q[5],i],(i*4+c)*2);}ix.push(i*4,i*4+1,i*4+3,i*4,i*4+3,i*4+2);}); g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('aQ',new THREE.BufferAttribute(Q,4));g.setAttribute('aK',new THREE.BufferAttribute(K,2));g.setIndex(ix); g.computeBoundingSphere();g.boundingSphere.radius+=2.2;
  const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,fog:false,side:THREE.DoubleSide,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,uniforms:{uT:U.t,uOn:{value:1},uCol:{value:new THREE.Color(U.col||'#ffb060')},uN:ctx.u?.uNight||{value:0}},
    vertexShader:`attribute vec4 aQ; attribute vec2 aK; uniform float uT; varying vec2 v; varying vec2 k; void main(){ v=aQ.xy; k=aK; vec3 p=position; float hh=aQ.w,ww=aQ.z; if(aK.x>1.5&&aK.x<2.5){ float s=fract(uT*(.32+.2*fract(aK.y*.37))+aK.y*.618); p.y+=s*1.35; p.x+=sin(s*7.+aK.y*2.)*.13*s+.05*sin(uT*2.+aK.y); p.z+=cos(s*6.+aK.y*3.)*.13*s; ww*=1.-s*.7; hh*=1.-s*.7; }
 vec4 w=modelMatrix*vec4(p,1.); vec3 up=vec3(0.,1.,0.); vec3 to=cameraPosition-w.xyz; vec3 rt; if(aK.x>2.5){ gl_Position=projectionMatrix*viewMatrix*(w+vec4(aQ.x*ww,0.,(aQ.y-.5)*hh,0.)); return; } if(aK.x<.5){ rt=normalize(vec3(to.z,0.,-to.x)); } else { rt=normalize(vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0])); up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]); w.xyz-=up*hh*.5; w.xyz+=normalize(to)*.12; }
 w.xyz+=rt*aQ.x*ww+up*aQ.y*hh; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader:FX_FRAG+`uniform float uT,uOn,uN; uniform vec3 uCol; varying vec2 v,k; void main(){ vec4 o=vec4(0.); if(k.x<.5){ float y=v.y,x=v.x*2.; float s=k.y*13.7; float sw=(ns(vec2(y*1.6-uT*1.3,s))-.5)*.75*y; float n=fb(vec2(x*2.1+s,y*2.6-uT*2.4)); float n2=ns(vec2(x*5.+s,y*6.-uT*4.4)); float w=mix(.62,.05,pow(y,.75))*(.70+.75*n); float d=1.-abs(x-sw)/max(w,.02); float m=smoothstep(0.,.55,d)*smoothstep(1.,.45,y+n2*.28)*smoothstep(0.,.05,y); float c=clamp(d*1.1+(1.-y)*.55-n*.35,0.,1.); vec3 col=mix(vec3(.95,.16,.02),vec3(1.,.50,.08),smoothstep(.15,.6,c)); col=mix(col,vec3(1.,.86,.46),smoothstep(.6,1.,c)); o=vec4(col*m*(.55+.75*c),m*.25); }
 else if(k.x<1.5||k.x>2.5){ float r=length(vec2(v.x*2.,v.y*2.-1.)); float f=.88+.12*ns(vec2(uT*7.,k.y)); float m=pow(max(0.,1.-r),k.x>2.5?3.8:2.8)*f; o=vec4(uCol*m*mix(.010,k.x>2.5?.42:.13,uN),0.); } else { float r=length(vec2(v.x*2.,v.y*2.-1.)); o=vec4(vec3(1.,.45,.10)*smoothstep(1.,.2,r)*2.2,0.); }
 gl_FragColor=vec4(o.rgb,o.a)*uOn;
#include <tonemapping_fragment>
#include <colorspace_fragment>
 }`}); const me=new THREE.Mesh(g,m); me.renderOrder=12; me.castShadow=false; return me; }
const hash=(x,z)=>{const s=Math.sin(x*12.9898+z*78.233)*43758.5453;return s-Math.floor(s);};
export function createWorld(ctx,{add=true}={}){
  const A=assets(ctx),live=new Set(),time={value:0},Umat=gearMaterial(ctx),mats=[Umat]; const variant=(f)=>{const m=gearMaterial(ctx,f.o||{});f.set(m.userData.un,m);mats.push(m);return m;}; let mOff,mOk,mBad,mLoot;
  const off=()=>mOff||(mOff=variant({set:u=>{u.uTint.value.set(1,1,1,.985);}})),okM=()=>mOk||(mOk=variant({o:{transparent:true},set:(u,m)=>{u.uTint.value.set(.5,.8,.55,0);u.uAdd.value.set(.02,.16,.05);m.opacity=.55;}})),badM=()=>mBad||(mBad=variant({o:{transparent:true},set:(u,m)=>{u.uTint.value.set(.9,.35,.3,0);u.uAdd.value.set(.22,.02,.01);m.opacity=.55;}})),loot=()=>mLoot||(mLoot=variant({set(){}}));
  const glassM=new THREE.MeshStandardMaterial({color:0x0c1211,roughness:.06,metalness:0,transparent:true,opacity:.42,side:THREE.DoubleSide,depthWrite:false}); mats.push(glassM);
  const byState=new Map(); const geo=(name,s=0)=>{ let a=byState.get(name); const M=A.world[name]; if(!a){a=M.rng.map((r,i)=>{if(i===0)return M.g;const g=new THREE.BufferGeometry();for(const k in M.g.attributes)g.setAttribute(k,M.g.attributes[k]);g.setIndex(M.g.index);g.boundingBox=M.g.boundingBox;g.boundingSphere=M.g.boundingSphere;g.setDrawRange(r[0],r[1]);return g;});byState.set(name,a);} return a[Math.min(s,a.length-1)]; };
  const dirty=()=>{ctx.renderer.shadowMap.needsUpdate=true;};
  const stOf=h=>h>.66?0:h>.33?1:2;
  /** common shell: group, build when the meshes are there, hp states, shake, ghost, dispose */
  function shell(build,opt={}){ const g=new THREE.Group(),o={object3D:g,meshes:[],hp:1,state:0,ready:false,_k:0,_sx:0,_sz:0}; let dead=false,ghost=null; g.name='prop'; if(add&&opt.add!==false)ctx.scene.add(g);
    const applyMat=()=>{for(const m of o.meshes)if(m.userData.gear)m.material=ghost===null?(o.matOf?o.matOf():Umat):ghost?okM():badM();};
    o.mesh=(gg,gear=true,mat)=>{const m=new THREE.Mesh(gg,mat||Umat);m.userData.gear=gear;m.castShadow=gear;m.receiveShadow=gear;g.add(m);o.meshes.push(m);return m;}; o.setHP=v=>{ v=cl(+v||0); if(v<o.hp-1e-4)o.hit(); o.hp=v; const s=stOf(v); if(s!==o.state){o.state=s;if(o.ready){o.onState?.(s);dirty();}} return o; }; o.hit=(k=1)=>{o._k=Math.min(1.5,o._k+k);return o;}; o.setGhost=v=>{ghost=v===null||v===undefined?null:v==='ok'||v===true;for(const m of o.meshes)if(m.userData.gear)m.castShadow=ghost===null;applyMat();return o;}; o.refresh=applyMat;
    o.dispose=()=>{dead=true;live.delete(o);g.removeFromParent();for(const m of o.meshes){if(m.userData.own)m.geometry.dispose();if(m.userData.ownMat)m.material.dispose();}o.meshes.length=0;dirty();}; const go=()=>{if(dead)return;build(o);o.ready=true;o.onState?.(o.state);applyMat();dirty();}; if(A.world)go();else A.pw.then(go,()=>{}); live.add(o); return o; }
  const place=(g,p,car)=>{ const x=p.x||0,z=p.z||0,y=p.y??ctx.height?.(x,z)??0; g.position.set(x,y,z); g.rotation.set(0,car?-(p.a||0):Math.PI-(p.a||0),0); };
  const simple=(name,p={},ex)=>{ const o=shell(s=>{const m=s.mesh(geo(name,s.state));s.onState=st=>{m.geometry=geo(name,st);};ex?.(s,m);},p); place(o.object3D,p); return o; };
  // merges bays into one mesh, bent to the ground
  function fenceGeo(L,seed,gy){ const B=[A.world.fence0,A.world.fence1,A.world.fence2],P0=A.world.fencepost,n=Math.max(1,Math.round(L/2.4)),sx=L/(n*2.4),list=[]; let last=-1; for(let i=0;i<n;i++){let k=Math.floor(hash(seed+i*3.7,i*1.9+seed)*3)%3;if(k===last)k=(k+1)%3;last=k;list.push([B[k],i*2.4*sx,sx]);} list.push([P0,L,1]);
    let nv=0,ni=0;for(const [m] of list){nv+=m.n;for(let s=0;s<3;s++)ni+=m.rng[Math.min(s,m.rng.length-1)][1];} const g=new THREE.BufferGeometry(),pos=new Float32Array(nv*3),IX=new (nv>65535?Uint32Array:Uint16Array)(ni),R=[[0,0],[0,0],[0,0]]; const AT={normal:[Int8Array,4,true],uv:[Float32Array,2,false],aC:[Uint8Array,4,true],aM:[Uint8Array,4,false],aB:[Uint8Array,4,false]},D={};for(const k in AT)D[k]=new AT[k][0](nv*AT[k][1]); let o=0; const offs=[]; for(const [m,x,s] of list){offs.push(o);const p=m.g.attributes.position.array;for(let i=0;i<m.n;i++){const X=x+p[i*3]*s;pos[(o+i)*3]=X;pos[(o+i)*3+1]=p[i*3+1]+gy(X,p[i*3+2]);pos[(o+i)*3+2]=p[i*3+2];}for(const k in AT)D[k].set(m.g.attributes[k].array,o*AT[k][1]);o+=m.n;}
    let q=0;for(let s=0;s<3;s++){R[s][0]=q;list.forEach(([m],i)=>{const r=m.rng[Math.min(s,m.rng.length-1)],ix=m.g.index.array;for(let j=0;j<r[1];j++)IX[q++]=ix[r[0]+j]+offs[i];});R[s][1]=q-R[s][0];} g.setAttribute('position',new THREE.BufferAttribute(pos,3));for(const k in AT)g.setAttribute(k,new THREE.BufferAttribute(D[k],AT[k][1],AT[k][2]));g.setIndex(new THREE.BufferAttribute(IX,1));g.computeBoundingSphere(); return{g,R}; }
  const W={ ready:Promise.all([A.pt,A.pw]).then(()=>true,()=>false), material:Umat, live,
    /** {x0,z0,x1,z1,y0,y1,kind:'plank'|'gate',flip}; the planked (outer) face looks to the left of the direction 0 -> 1 */
    fence(p){ let {x0,z0,x1,z1}=p; let y0=p.y0??ctx.height?.(x0,z0)??0,y1=p.y1??ctx.height?.(x1,z1)??0; if(p.flip){[x0,x1]=[x1,x0];[z0,z1]=[z1,z0];[y0,y1]=[y1,y0];} const L=Math.max(.6,Math.hypot(x1-x0,z1-z0)),dx=(x1-x0)/L,dz=(z1-z0)/L,ry=Math.atan2(-dz,dx);
      if(p.kind==='gate'){ const o=shell(s=>{const a=s.mesh(geo('gateposts')),k=L/2.4;a.scale.x=k;const l=s.mesh(geo('gateleaf',s.state));l.scale.x=k;l.position.set(.10*k,.02,0);s.leaf=l;s.onState=st=>{l.geometry=geo('gateleaf',st);};},p); let want=0; o.angle=0; o.open=v=>{want=v===undefined?(want?0:1):v?1:0;o.isOpen=!!want;return o;}; o.isOpen=false; o.tick=dt=>{ if(!o.leaf)return; const t=want*1.75; if(Math.abs(t-o.angle)>.002){o.angle+=(t-o.angle)*(1-Math.exp(-dt*5.5));o.leaf.rotation.y=o.angle;dirty();} }; o.object3D.position.set(x0,Math.min(y0,y1)+Math.abs(y1-y0)*.35,z0); o.object3D.rotation.y=ry; o.length=L; o.normal=[dz,-dx]; o.base=o.object3D.position.clone(); return o; }
      const o=shell(s=>{ const n=Math.max(1,Math.round(L/1.2)),H=[]; const hh=(X,Z)=>{ const t=cl(X/L),lin=y0+(y1-y0)*t; if(!ctx.height)return lin-y0; const i=Math.min(n-1,Math.floor(t*n)),f=t*n-i; const at=k=>H[k]??(H[k]=(()=>{const u=k/n,b=y0+(y1-y0)*u,g=ctx.height(x0+dx*L*u,z0+dz*L*u);return k===0||k===n||g==null?b:cl(g,b-.6,b+.6);})()); return at(i)*(1-f)+at(i+1)*f-y0; }; const {g,R}=fenceGeo(L,hash(x0+x1,z0+z1)*50,hh); const m=s.mesh(g);m.userData.own=true; s.onState=st=>g.setDrawRange(R[st][0],R[st][1]); },p); o.object3D.position.set(x0,y0,z0);o.object3D.rotation.y=ry;o.length=L;o.normal=[dz,-dx];o.base=o.object3D.position.clone(); return o; },
    spikes:p=>simple('spikes',p), bed:p=>simple('bed',p), stash:p=>simple('stash',p), workbench:p=>simple('workbench',p), barrel:p=>simple('barrel',p),
    planter(p){ let g=0; const o=simple('planter',p,s=>{const q=s.mesh(geo('plants'));s.plants=q;s.setGrow?.(g);}); o.setGrow=v=>{g=cl(+v||0);if(o.plants){const s=g<.34?0:g<.75?1:2,k=g<.34?.45+g/.34*.75:g<.75?.62+(g-.34)/.41*.55:.72+(g-.75)/.25*.28;o.plants.geometry=geo('plants',s);o.plants.visible=g>.02;o.plants.scale.set(1,k,1);o.plants.position.y=.275*(1-k);dirty();}return o;}; o.setGrow(g); return o; },
    /** {x,y,z,a,light}; setOn(bool) */
    campfire(p={}){ let on=p.on!==false; const o=simple('campfire',p,s=>{const f=fxMesh(ctx,[[0,.03,0,.62,.92,0],[-.10,.03,.06,.46,.66,0],[.11,.03,-.05,.44,.60,0],[0,.92,0,2.1,2.0,1],[0,.07,0,4.6,4.6,3],...Array.from({length:9},()=>[0,.25,0,.016,.016,2])],{t:time,col:'#ff8a3a'});f.userData.own=f.userData.ownMat=true;s.object3D.add(f);s.meshes.push(f);s.fire=f;f.visible=on;if(p.light){s.light=new THREE.PointLight('#ff9a4a',on?6:0,11,1.8);s.light.position.y=.75;s.object3D.add(s.light);}}); o.matOf=()=>on?Umat:off(); if(!on)o.refresh(); o.setOn=v=>{on=!!v;if(o.fire)o.fire.visible=on;o.refresh();return o;}; o.tick=()=>{if(o.light)o.light.intensity=on?(5.4+1.4*Math.sin(time.value*11)*Math.sin(time.value*7.3)+.8*Math.sin(time.value*23)):0;}; return o; },
    generator(p){ let on=!!p?.on; const o=simple('generator',p); o.matOf=()=>on?Umat:off(); if(!on)o.refresh(); o.setOn=v=>{on=!!v;o.refresh();return o;}; o.tick=()=>{const m=o.meshes[0];if(m)m.position.set(on?Math.sin(time.value*151)*.0012:0,on?Math.sin(time.value*173)*.0016:0,0);}; return o; },
    radio(p){ let on=!!p?.on; const o=simple('radio',p); o.matOf=()=>on?Umat:off(); if(!on)o.refresh(); o.setOn=v=>{on=!!v;o.refresh();return o;}; return o; },
    lamp(p={}){ let on=p.on!==false; const o=simple('lamp',p,s=>{const h=A.world.lamp.meta.heads;const f=fxMesh(ctx,h.map(q=>[q[0],q[1],q[2],1.5,1.5,1]).concat(h.map(q=>[q[0],q[1],q[2]+.02,.5,.42,1])),{t:time,col:'#ffe2ae'});f.userData.own=f.userData.ownMat=true;s.object3D.add(f);s.meshes.push(f);s.glow=f;f.visible=on;if(p.light){s.light=new THREE.SpotLight('#ffe6bd',on?26:0,22,.85,.6,1.7);s.light.position.set(0,1.85,.1);s.light.target.position.set(0,.2,5);s.object3D.add(s.light,s.light.target);}}); o.matOf=()=>on?Umat:off(); if(!on)o.refresh(); o.setOn=v=>{on=!!v;if(o.glow)o.glow.visible=on;if(o.light)o.light.intensity=on?26:0;o.refresh();return o;}; return o; },
    /** boards over a window: x,y,z = middle of the sill on the wall, a = heading the wall faces, w and h = window size */
    boards(p){ const o=simple('boards',p); o.object3D.scale.set((p.w||1)/1.0,p.h||1,1); return o; },
    /** pickup truck; a = driving direction; set({hp}) 0..1 */
    car(p={}){ const o=shell(s=>{const m=s.mesh(geo('car',s.state)),g=s.mesh(geo('car_glass',s.state),false,glassM);g.renderOrder=8;s.onState=st=>{m.geometry=geo('car',st);g.geometry=geo('car_glass',st);};},p); place(o.object3D,p,true); const G=o.object3D,h=ctx.height; if(h&&p.y===undefined){const s=Math.sin(p.a||0),c=-Math.cos(p.a||0),f=h(G.position.x+s*1.7,G.position.z+c*1.7),b=h(G.position.x-s*1.52,G.position.z-c*1.52),l=h(G.position.x+c*.8,G.position.z-s*.8),r=h(G.position.x-c*.8,G.position.z+s*.8); if(f!=null&&b!=null&&l!=null&&r!=null){G.position.y=(f*1.52+b*1.7)/3.22;G.rotation.order='YXZ';G.rotation.x=Math.atan2(f-b,3.22);G.rotation.z=Math.atan2(r-l,1.6);}} o.set=q=>{if(q.hp!==undefined)o.setHP(q.hp);return o;}; return o; },
    /** kind: bag food meds ammo fuel wood parts weapon */
    itemDrop(kind,p={}){ const k='drop_'+({ammunition:'ammo',medicine:'meds',med:'meds',scrap:'parts',gun:'weapon'}[kind]||kind); const o=shell(s=>{s.mesh(geo(A.world[k]?k:'drop_bag'));},p); o.kind=kind; place(o.object3D,p); if(p.a===undefined)o.object3D.rotation.y=hash(p.x||0,p.z||0)*6.28; o.matOf=()=>loot(); o.refresh(); return o; },
    /** soft vertical shaft: {x,y,z,color,h,r}; setColor, setVisible */
    beacon(p={}){ const h=p.h||26,r=p.r||.55; const g=new THREE.CylinderGeometry(r*1.25,r,h,28,1,true).translate(0,h/2,0); const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,fog:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,uniforms:{uT:time,uC:{value:new THREE.Color(p.color||'#ffc457')},uH:{value:h}},vertexShader:`varying vec3 n,w; varying float y; void main(){ y=position.y; n=normalize(mat3(modelMatrix)*normal); vec4 q=modelMatrix*vec4(position,1.); w=cameraPosition-q.xyz; gl_Position=projectionMatrix*viewMatrix*q; }`,
      fragmentShader:FX_FRAG+`uniform float uT,uH; uniform vec3 uC; varying vec3 n,w; varying float y; void main(){ vec2 a=normalize(n.xz),b=normalize(w.xz); float f=abs(dot(a,b)); float t=y/uH; float core=pow(f,3.6); float v=pow(1.-t,1.7)*smoothstep(0.,.02,t+.012); float s=.82+.18*sin(y*1.1-uT*2.2); float base=exp(-y*1.3)*.9; float near=smoothstep(.4,2.6,length(w)); float k=(core*v*s*.17+core*base*.30)*near; gl_FragColor=vec4(uC*k*1.15,k*.45);
#include <tonemapping_fragment>
#include <colorspace_fragment>
 }`}); const o={object3D:new THREE.Mesh(g,m),setColor(c){m.uniforms.uC.value.set(c);return o;},setVisible(v){o.object3D.visible=!!v;return o;},dispose(){o.object3D.removeFromParent();g.dispose();m.dispose();}}; o.object3D.renderOrder=14; if(add)ctx.scene.add(o.object3D); o.object3D.position.set(p.x||0,p.y??ctx.height?.(p.x||0,p.z||0)??0,p.z||0); return o; },
    /** shakes, gate swing, flicker, loot pulse */
    update(dt){ time.value+=dt; if(mLoot){const k=.5+.5*Math.sin(time.value*3.2);mLoot.userData.un.uAdd.value.set(.075,.060,.025).multiplyScalar(k*k*.8+.1);} for(const o of live){ o.tick?.(dt); if(o._k>0&&o.base){ o._k=Math.max(0,o._k-dt*2.6); const s=Math.sin(o._k*34)*o._k*o._k*.035; o.object3D.position.set(o.base.x+o.normal[0]*s,o.base.y,o.base.z+o.normal[1]*s); } else if(o._k>0)o._k=0; } },
    stats(){let c=0,t=0;for(const o of live)for(const m of o.meshes){c++;t+=(m.geometry.drawRange.count===Infinity?m.geometry.index.count:m.geometry.drawRange.count)/3;}return{objects:live.size,calls:c,tris:t};},
    dispose(){ for(const o of [...live])o.dispose(); for(const m of mats)m.dispose(); } };
  return W;
}
