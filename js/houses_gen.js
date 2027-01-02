// House generator: pure functions, no three.js, runs in a worker or on the main thread.
// Real: outline, parts, roof shape/heights, chimneys, dormers, porches/decks, front direction (BLD data).
// Generated from the `sty` seed: siding, colours, window and door layout, trim, roof material.
export const LAYERS='clap clapold shake brick stone concrete stucco barn batten ribmetal asphalt tab3 seam flatroof deck trim granite w66 w1212 w22 w11 wcase wpic wslide wrib store door6 door9 door4lite storm gar1 gar2 gar3 barndoor shutter inter'.split(' ')
export const L={};LAYERS.forEach((n,i)=>L[n]=i)
// metres covered by one texture repeat (openings: 0..1 over the unit)
const SZ={clap:[3.2,1.6],clapold:[3.2,1.6],shake:[2.032,2.032],brick:[2.032,2.032],stone:[2.4,2.4],concrete:[3,2.4],stucco:[2.4,2.4],barn:[2.6,4.8],batten:[2.44,4],ribmetal:[1.829,4],asphalt:[2.29,2.29],tab3:[2.44,2.032],seam:[1.625,4],flatroof:[4,4],deck:[1.12,4],trim:[.6,2.4],granite:[1.2,1.2]}
const MEAN={clap:.892,clapold:.85,shake:.731,brick:[.529,.387,.332],stone:[.472,.453,.419],concrete:[.626,.621,.596],stucco:.881,barn:.708,batten:.88,ribmetal:.87,asphalt:.524,tab3:.516,seam:.793,flatroof:[.61,.605,.594],deck:[.649,.636,.612],trim:.931,granite:[.613,.606,.592],wrib:.708,store:.868,barndoor:.821,shutter:.888}
export const SU=LAYERS.map(n=>SZ[n]?1/SZ[n][0]:1),SV=LAYERS.map(n=>SZ[n]?1/SZ[n][1]:1)
export const TSCALE=2.4           // tint byte 255 = 2.4 x the texture value (sRGB)
export const F_NOSNOW=1,F_GRIME=2,F_ROOF=4,F_LAMP=8,F_WARMOFF=16,F_SHOP=64,F_BROKEN=32 // the last one is set by the game when a pane is shot out
const hex=h=>[parseInt(h.slice(1,3),16)/255,parseInt(h.slice(3,5),16)/255,parseInt(h.slice(5,7),16)/255]
/** tint bytes so that layer `n` averages to colour h */
export function tint(n,h,k=1){const c=typeof h=='string'?hex(h):h,m=MEAN[n]??.925,o=[0,0,0];for(let i=0;i<3;i++)o[i]=Math.max(0,Math.min(255,Math.round(c[i]*k/(m[i]??m)/TSCALE*255)));return o}
function rnd(seed){let a=(seed|0)^0x9e3779b9;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const pick=(r,a)=>{let s=0;for(const x of a)s+=x[1];let q=r()*s;for(const x of a){q-=x[1];if(q<=0)return x[0]}return a[a.length-1][0]}
const clamp=(x,a,b)=>x<a?a:x>b?b:x

// ---------------------------------------------------------------- mesh buffers
export class Buf{
 constructor(nv=4096){this.nv=0;this.ni=0;this.alloc(nv);this.idx=new Uint32Array(nv*2)}
 alloc(c){const g=(T,n,o)=>{const a=new T(c*n);if(o)a.set(o);return a};this.cap=c;this.pos=g(Float32Array,3,this.pos);this.nrm=g(Int8Array,4,this.nrm);this.uv=g(Float32Array,2,this.uv);this.col=g(Uint8Array,4,this.col);this.ext=g(Uint8Array,4,this.ext)}
 reset(){this.nv=this.ni=0}
 v(x,y,z,nx,ny,nz,lift,u,v,c,ao,lay,fl,seed){let i=this.nv;if(i>=this.cap)this.alloc(this.cap*2);const p=i*3,q=i*4
  this.pos[p]=x;this.pos[p+1]=y;this.pos[p+2]=z;this.nrm[q]=Math.round(nx*127);this.nrm[q+1]=Math.round(ny*127);this.nrm[q+2]=Math.round(nz*127);this.nrm[q+3]=lift
  this.uv[i*2]=u;this.uv[i*2+1]=v;this.col[q]=c[0];this.col[q+1]=c[1];this.col[q+2]=c[2];this.col[q+3]=ao*255;this.ext[q]=lay;this.ext[q+1]=fl;this.ext[q+2]=seed;this.ext[q+3]=0;return this.nv++}
 tri(a,b,c){if(this.ni+3>this.idx.length){const n=new Uint32Array(this.idx.length*2);n.set(this.idx);this.idx=n}this.idx[this.ni++]=a;this.idx[this.ni++]=b;this.idx[this.ni++]=c}
 slice(){const n=this.nv;return{pos:this.pos.slice(0,n*3),nrm:this.nrm.slice(0,n*4),uv:this.uv.slice(0,n*2),col:this.col.slice(0,n*4),ext:this.ext.slice(0,n*4),idx:n<65536?Uint16Array.from(this.idx.subarray(0,this.ni)):this.idx.slice(0,this.ni)}}
}

// ---------------------------------------------------------------- palettes (final average colours)
const WALLS=[['#e6e4dc',20],['#dedbd1',9],['#e9e6da',8],['#d8d0ba',6],['#d3c69e',4],['#d9cfa9',3],['#beb296',6],['#b3a78c',4],['#c9c0aa',6],['#a7a7a2',6],['#8d9191',5],['#b9bab6',5],['#8d9681',4],['#a2a892',3],['#74868f',4],['#8996a0',3],['#566875',2],['#6c3831',2.4],['#6d5745',3],['#56604f',2],['#4d5052',2]]
const CEDAR=[['#8b7257',3],['#8a867c',5],['#7c7469',3],['#75614a',2],['#99917f',2]]
const VSIDE=[['#7b6d5a',4],['#8f8878',4],['#6d5745',3],['#7e8a80',2],['#a59c88',2],['#5a5346',2]]
const BARNC=[['#67322b',5],['#743f35',2.5],['#8a857b',5],['#d9d6cc',3],['#74614c',4],['#5a5650',1.5]]
const ROOFC=[['#4a4b4d',6],['#5b5b5a',5],['#574f49',4],['#3e3f41',4],['#646058',3],['#55594f',1],['#6e6e6c',2]]
const SHUT=[['#1f2221',7],['#22362b',4],['#4d1f22',3],['#232e41',4],['#3a4a52',1],['#4a382c',1]]
const DOORC=[['#662a27',4],['#1f2220',3],['#263a2d',2],['#24324a',3],['#e2dfd6',5],['#5d3f28',3],['#8c7440',.6],['#4e6a70',.8]]
const MODERN=new Set(['ranch','raised','splitlevel','contemporary','cape','colonial','garrison','modern'])

const WIN={w66:[.86,1.38],w1212:[.90,1.42],w22:[.82,1.58],w11:[.88,1.38],wcase:[1.72,1.25],wpic:[1.25,1.35],wslide:[1.84,2.03],wrib:[2.4,1.6]}
const OVW={'6over6':'w66','12over12':'w1212','2over2':'w22','1over1':'w11',store:'store',arch:'w22','9over6':'w66','4over4':'w22','9over9':'w1212',casement:'wcase'}
const OVM={clapboard:'clap',vinyl:'clap',shingle:'shake',brick:'brick',stone:'stone',stucco:'stucco',metal:'ribmetal',board:'batten'}

// ================================================================ roof height field of a part
function mkPart(p){const q={...p,ca:Math.cos(p.a||0),sa:Math.sin(p.a||0)};q.ro=q.ro||0;if(q.t=='hip'){let h=q.hr||[q.w/2,q.w/2];const s=h[0]+h[1];if(s>q.l)h=[h[0]*q.l/s,h[1]*q.l/s];q.hr=h}
 if(q.t=='gambrel'){const g=q.gb||[.6,q.e+.65*(q.r-q.e)];q.gf=g[0];q.gz=g[1]}
 if(q.t=='poly'){let a=1e9,b=-1e9,c=1e9,d=-1e9;for(let i=0;i<q.pts.length;i+=2){a=Math.min(a,q.pts[i]);b=Math.max(b,q.pts[i]);c=Math.min(c,q.pts[i+1]);d=Math.max(d,q.pts[i+1])}q.bb=[a,c,b,d]}
 return q}
function inPoly(P,x,z){let c=false;for(let i=0,n=P.length,j=n-2;i<n;j=i,i+=2)if((P[i+1]>z)!=(P[j+1]>z)&&x<(P[j]-P[i])*(z-P[i+1])/(P[j+1]-P[i+1])+P[i])c=!c;return c}
/** roof surface at part-local s (along), t (across) */
export function roofST(q,s,t){const hw=q.w/2,d=q.r-q.e
 if(q.t=='gable'){const k=q.ro*q.w;return t<k?q.e+d*(t+hw)/(k+hw||1):q.e+d*(hw-t)/(hw-k||1)}
 if(q.t=='shed'){const f=(t+hw)/q.w;return q.e+d*(q.ro<0?1-f:f)}
 if(q.t=='hip'){let f=1-Math.abs(t)/hw;if(q.hr[0]>.01)f=Math.min(f,(s+q.l/2)/q.hr[0]);if(q.hr[1]>.01)f=Math.min(f,(q.l/2-s)/q.hr[1]);return q.e+d*f}
 if(q.t=='gambrel'){const b=q.gf*hw,a=Math.abs(t);return a>b?q.e+(q.gz-q.e)*(hw-a)/(hw-b):q.gz+(q.r-q.gz)*(b-a)/b}
 return q.r}
/** top of the solid at tile-local x,z; -Infinity outside. m = shrink margin */
export function roofAt(q,x,z,m=0){if(q.t=='poly'){return x<q.bb[0]||x>q.bb[2]||z<q.bb[1]||z>q.bb[3]||!inPoly(q.pts,x,z)?-Infinity:q.r}
 const dx=x-q.x,dz=z-q.z,s=dx*q.ca+dz*q.sa,t=-dx*q.sa+dz*q.ca;if(Math.abs(s)>q.l/2-m||Math.abs(t)>q.w/2-m)return -Infinity
 return roofST(q,s,t)}

/** same, but only inside the walls (slack k is subtracted from the wall inset) */
function wallAt(q,x,z,k){if(q.t=='poly')return roofAt(q,x,z);const I=q.ins;if(!I)return roofAt(q,x,z,.1);const dx=x-q.x,dz=z-q.z,s=dx*q.ca+dz*q.sa,t=-dx*q.sa+dz*q.ca
 if(t>q.w/2-I[0]+k||t<I[1]-q.w/2-k||s>q.l/2-I[2]+k||s<I[3]-q.l/2-k)return -Infinity;return roofST(q,clamp(s,-q.l/2,q.l/2),clamp(t,-q.w/2,q.w/2))}
// ================================================================ the builder
export class Gen{
 constructor(){this.B=new Buf(60000)}
 /** env: {ground(x,z)->elev (tile local xz), cover(x,z)->SPL class or -1} ; origin = tile centre, y absolute */
 build(b,lod,env,over){const o=over&&over[b.id]
  if(b.plan)return this.homestead(b,lod,env) // the one house with a plan of its own
  if(o&&o.hide)return false
  if(o&&(o.win=='store'||o.fac)&&(b.c=='house'||b.c=='other'||b.c=='barn'||b.c=='garage'))b=b._c||(b._c={...b,c:'commercial'})
  const fac=this.facInit(b,o)
  this.lod=lod;this.b=b;this.env=env;this.o=o||null
  this.P=b._P?b._P.map(p=>({...p})):(fac?this.facParts(b,fac):b.p).map(mkPart);this.r=rnd((b.sty|0)*7919+13)
  this.po=(b.po||[]).map(p=>({...p,ca:Math.cos(p.a||0),sa:Math.sin(p.a||0)}))
  this.spec();this.S.fac=fac;this.mood&&this.mood(lod);if(!b._P){this.sift();b._P=this.P.map(p=>({...p}))}this.prep();this.levels();this.front();if(fac)this.facPlace()
  for(let i=0;i<this.P.length;i++)this.part(this.P[i],i)
  for(const c of b.ch||[])this.chimney(c)
  for(const t of b.tw||[])this.tower(t)
  for(const d of b.dr||[])this.dormer(d)
  if(lod<2){for(const p of this.po)this.porch(p);for(const s of b.sp||[])this.solar(s)}
  if(lod<1){this.extras();this.yard&&this.yard()}
  return true}
 solid(x,z,skip,m=.12,op=true){let h=-Infinity;for(const q of this.P)if(q!==skip&&!q.pent&&(op||!q.op)){const v=roofAt(q,x,z,m);if(v>h&&!(q.base&&q.base>this.b.y1+2.2))h=v}return h}
 /** does body o hide the wall at u? Flush walls: exactly one of the two is kept (lower index wins ties). Returns an elevation */
 hides(q,F,o,u){const p=this.fpt(F,u,.04),v=wallAt(o,p[0],p[1],.1);if(v<-1e8)return v;const top=F.top?F.top(clamp(u,0,F.len)):roofST(q,clamp(F.s0+(F.k==0?u:F.k==1?-u:0),-q.l/2,q.l/2),clamp(F.t0+(F.k==2?-u:F.k==3?u:0),-q.w/2,q.w/2))-.07,d=v-.07-top;if(o.t=='poly'||wallAt(o,p[0],p[1],-.12)>-1e8)return d>=-.05?Math.max(v,top+.1):v;return(o.ix<q.ix?d>=0:d>.12)?Math.max(v,top+.1):Math.min(v,top-.2)}
 /** stretches [a,b] of a wall that run inside a neighbour's walls */
 covers(q,F){this.covAt(q,F,0);const out=[];for(const o of F.nb){if(o.t=='poly'){continue}const I=o.ins,k=.08,p=this.fpt(F,0,.04),dx=p[0]-o.x,dz=p[1]-o.z,s=dx*o.ca+dz*o.sa,t=-dx*o.sa+dz*o.ca,ds=F.tx*o.ca+F.tz*o.sa,dt=-F.tx*o.sa+F.tz*o.ca;let a=-1e3,b=1e3;for(const[p0,d,lo,hi]of[[s,ds,I[3]-o.l/2-k,o.l/2-I[2]+k],[t,dt,I[1]-o.w/2-k,o.w/2-I[0]+k]]){if(Math.abs(d)<1e-6){if(p0<lo||p0>hi)a=1e4;continue}let u=(lo-p0)/d,v=(hi-p0)/d;if(u>v)[u,v]=[v,u];a=Math.max(a,u);b=Math.min(b,v)}
   a+=.11;b-=.11;if(b-a>.05&&b>0&&a<F.len)out.push({a,b,o})}return out}
 /** highest neighbour body right in front of a wall at u (a taller body whose wall is flush counts too) */
 covAt(q,F,u){let N=F.nb;if(!N){N=F.nb=[];const cx=F.x+F.tx*F.len/2,cz=F.z+F.tz*F.len/2;for(const o of this.P){if(o===q||o.pent||o.op||o.up_)continue;const r=o.t=='poly'?1e3:Math.hypot(o.l,o.w)/2+.6;if(Math.hypot(o.x-cx,o.z-cz)<r+F.len/2)N.push(o)}}
  if(!N.length)return -Infinity;const p=this.fpt(F,u,.42),o=this.fpt(F,u,.08);let h=Math.max(this.solidW(p[0],p[1],q,.02,N),this.solidW(o[0],o[1],q,.02,N));const top=F.top?F.top(clamp(u,0,F.len)):null;if(top!=null)for(const n of N){const v=this.hides(q,F,n,u);if(v>=top)h=Math.max(h,v)}return h}
 solidW(x,z,skip,k,L=this.P){let h=-Infinity;for(const q of L)if(q!==skip&&!q.pent&&!q.op&&!q.up_){const v=wallAt(q,x,z,k);if(v>h)h=v}return h}
 // ------------------------------------------------------------ style
 spec(){const b=this.b,r=this.r,o=this.o,c=b.c,S=this.S={};let yr=b.yr||''
  const main=this.main=this.P.reduce((m,q)=>{const k=q.t=='poly'?1e3:(q.l*q.w)*Math.max(1,(q.e-b.y1));return k>m[0]?[k,q]:m},[-1,null])[1]
  S.res=c=='house'||c=='mobile'||c=='apartment'||c=='other'||!c
  const oldCh=(b.ch||[]).length>0
  if(yr=='antique')yr='colonial',S.old=true
  if(yr=='saltbox'){yr='colonial';S.old=oldCh&&r()<.6}
  S.old=S.old||yr=='farmhouse'||yr=='victorian'||yr=='greek'||yr=='antique'||(yr=='colonial'&&oldCh&&r()<.4)||(yr=='cape'&&oldCh&&r()<.2)
  S.yr=yr
  // walls
  const q=r();let mat='clap',col
  if(c=='barn'){mat='barn';col=pick(r,BARNC);if(r()<.18){mat='clap';col='#d9d6cc'}}
  else if(c=='shed'){mat=pick(r,[['batten',5],['clap',4],['barn',2],['ribmetal',.6]]);col=mat=='batten'?pick(r,[...VSIDE,['#b3ab98',3],['#d6d2c6',3],['#67322b',2]]):mat=='barn'?pick(r,BARNC):pick(r,WALLS)}
  else if(c=='industrial'){mat=pick(r,[['ribmetal',8],['stucco',1],['brick',1]]);col=mat=='brick'?'#7d5145':pick(r,[['#c9c5b8',4],['#b5b7b5',3],['#8f979b',2],['#d9d7cf',3],['#8c8270',1]])}
  else if(c=='school'){mat='brick';col=pick(r,[['#825749',4],['#7a5246',2],['#9a7660',2]])}
  else if(c=='commercial'){mat=pick(r,[['clap',5],['brick',4],['stucco',2]]);col=mat=='brick'?pick(r,[['#825749',4],['#8d6350',2]]):mat=='stucco'?pick(r,[['#cfc6b2',3],['#d9d5c9',2],['#b9ab90',2]]):pick(r,WALLS)}
  else if(c=='civic'){mat=pick(r,[['clap',4],['brick',5]]);col=mat=='brick'?'#825749':pick(r,[['#e6e4dc',5],['#d8d0ba',2]])}
  else if(c=='church'){mat='clap';col='#e9e7df'}
  else if(c=='mobile'){mat=pick(r,[['clap',3],['ribmetal',2]]);col=pick(r,[['#ddd9cd',4],['#cfc6b2',3],['#c3c6c2',2],['#b9c0b6',1]])}
  else if(c=='greenhouse'){mat='clap';col='#dfe2e0'}
  else if(yr=='contemporary'){mat=pick(r,[['batten',6],['shake',2],['clap',3]]);col=mat=='clap'?pick(r,WALLS):pick(r,mat=='shake'?CEDAR:VSIDE)}
  else if(q<(yr=='cottage'?.3:.10)){mat='shake';col=r()<.7?pick(r,CEDAR):pick(r,WALLS)}
  else if(q<.125&&!S.old){mat='brick';col=pick(r,[['#825749',4],['#8f6956',2]])}
  else if(S.old&&q>.955){mat='clapold';col=pick(r,[['#dedbd1',4],['#beb296',1]])}
  else{mat='clap';col=S.old?pick(r,[['#e6e4dc',12],['#dedbd1',5],['#d3c69e',4],['#6c3831',2.5],['#74868f',1.5],['#8d9681',1.5],['#beb296',2],['#a7a7a2',2]]):pick(r,WALLS)}
  if(o&&o.wall){if(o.wall.mat)mat=OVM[o.wall.mat]||mat;if(o.wall.col)col=o.wall.col}
  const fade=.965+.06*r();
  S.wall=mat;S.col=col;S.wc=tint(mat,col,fade);S.wl=L[mat]
  // rear/side bodies share the material (vinyl reclad) - brick fronts get clapboard elsewhere sometimes
  const lum=hex(col).reduce((a,x)=>a+x,0)/3
  S.trim=(o&&o.trim)||(c=='barn'?(r()<.5?'#d9d6cc':col):c=='shed'?(r()<.6?'#dedbd2':col):mat=='shake'&&r()<.4?'#cfc9bb':yr=='contemporary'&&r()<.55?pick(r,[['#5a4a3b',2],['#3b3835',1],['#cfc9bb',1]]):c=='industrial'?pick(r,[['#e0ddd4',2],['#5a6266',2],['#6a4038',1]]):lum>.8&&r()<.12?'#5d666a':'#e8e6df')
  S.tc=tint('trim',S.trim);S.lum=lum
  // roof
  let rm=c=='barn'?pick(r,[['asphalt',4],['tab3',3],['seam',5]]):c=='industrial'?'seam':c=='mobile'?pick(r,[['asphalt',2],['seam',1]]):c=='shed'?pick(r,[['asphalt',4],['tab3',4],['seam',1]]):c=='canopy'?'ribmetal':pick(r,[['asphalt',S.old?6:7],['tab3',2.6],['seam',S.old?1:.35]])
  let rc=rm=='seam'?pick(r,c=='industrial'?[['#b9bbb9',3],['#a9aaa6',2],['#6f7a7d',1]]:c=='barn'?[['#a3a6a5',5],['#7c6a5c',2],['#5d6a62',1],['#7a3a30',1]]:[['#55595b',4],['#7d8486',2],['#4d5f55',1.5],['#6e3a33',1]]):pick(r,ROOFC)
  if(o&&o.roof)rc=o.roof
  S.rl=L[rm];S.rm=rm;S.rc=tint(rm,rc,rm=='seam'?1:.86);S.frc=tint('flatroof',pick(r,[['#8b8a86',3],['#55565a',2],['#b5b3ac',1]]))
  // windows
  let w=o&&OVW[o.win]||(S.old?pick(r,[['w66',6],['w1212',yr=='colonial'||yr=='cape'||yr=='saltbox'?5:0],['w22',yr=='victorian'||yr=='farmhouse'||yr=='greek'?6:1],['w11',2]]):yr=='contemporary'?pick(r,[['wcase',3],['w11',2]]):yr=='cottage'?pick(r,[['w11',5],['w66',2],['w22',1]]):yr=='colonial'||yr=='garrison'||yr=='cape'?pick(r,[['w66',7],['w11',3],['w1212',.6]]):pick(r,[['w11',6],['w66',4]]))
  if(w=='store')w='w11'
  S.w=w;S.ww=WIN[w][0];S.wh=WIN[w][1]
  const lk=c=='school'||c=='industrial'
  S.sash=tint(w,S.old&&r()<.08?'#3a4238':yr=='contemporary'&&lum<.55&&r()<.5?'#4a4038':'#ebeae4');S.rib=tint('wrib','#a9acab')
  S.shut=o&&o.shutters!==undefined?o.shutters:(S.res&&w!='wcase'&&yr!='contemporary'&&mat!='batten'&&r()<(S.old?.5:.58)?(lum<.42?pick(r,[['#e2dfd6',3],['#1f2221',2]]):pick(r,SHUT)):null)
  S.sc=S.shut&&tint('shutter',S.shut)
  S.door=(o&&o.door)||pick(r,DOORC);S.dc=tint('door6',S.door);S.dl=pick(r,[[L.door6,5],[L.door9,2.4],[L.door4lite,2],[L.storm,1.6]])
  S.gl=pick(r,[[L.gar1,6],[L.gar3,2.2],[L.gar2,2]]);S.gc=tint('gar1',r()<.72?'#e4e2da':lum<.35?'#c9c3b4':col)
  S.fl=(S.old&&r()<.8)||c=='barn'?L.stone:L.concrete;S.fc=S.fl==L.stone?tint('stone','#7c776d'):tint('concrete',pick(r,[['#a3a098',3],['#96938b',2],['#b3b0a7',1]]))
  S.bc=tint('brick',mat=='brick'?col:pick(r,[['#7f5548',4],['#74493d',2],['#8d6957',2]]))
  S.gut=S.res&&r()<(S.old?.35:.72);S.dkc=tint('deck',pick(r,[['#8c8377',4],['#7a6c5b',3],['#9c9285',2],['#6b5a48',1]]))
  S.stone=r()<.5;S.lf=pick(r,[[null,5],['brick',3],['stone',1.6]])
  S.rail=r()<.5?S.tc:tint('trim','#25272a')
  S.ih=c=='shed'?.12:c=='industrial'||c=='school'?.05:c=='barn'?.16:.28;S.ir=c=='shed'?.08:S.old?.12:c=='industrial'||c=='school'?.05:.2
  S.k0=r();S.k1=r();S.k2=r();S.k3=r();S.k4=r()
 }
 seed(){return this.r()*256|0}
 /** the fitted parts overlap a lot: drop those that add nothing to the envelope, turn shallow strips along a wall into a pent roof */
 sift(){const m=this.main,b=this.b;if(m.t=='poly'||this.P.length<2)return
  for(const q of this.P.slice().sort((x,y)=>x.l*x.w-y.l*y.w)){if(q===m||q.t=='poly'||q.op||this.P.length<2)continue;let ex=-9;const oth=this.P.filter(o=>o!==q&&!o.op&&!(o.base&&o.base>b.y1+2.2));
   for(let i=-4;i<=4&&ex<.24;i++)for(let j=-4;j<=4;j++){const s=i/4*q.l/2,t=j/4*q.w/2,p=this.rp(q,s,t,0);let h=-Infinity;for(const o of oth){const v=o.t=='poly'?roofAt(o,p[0],p[2],0):roofAt(o,p[0],p[2],-.3);if(v>h)h=v}ex=Math.max(ex,roofST(q,s,t)-h);if(ex>=.24)break}
   if(ex<.24){this.P=this.P.filter(o=>o!==q);continue}
   let o=[0,0,0,0];for(const[s,t]of[[1,1],[1,-1],[-1,1],[-1,-1]]){const p=this.rp(q,s*q.l/2,t*q.w/2,0),dx=p[0]-m.x,dz=p[2]-m.z,S=dx*m.ca+dz*m.sa,T=-dx*m.sa+dz*m.ca;o=[Math.max(o[0],T-m.w/2),Math.max(o[1],-T-m.w/2),Math.max(o[2],S-m.l/2),Math.max(o[3],-S-m.l/2)]}
   const mx=Math.max(...o),n=o.filter(x=>x>.3).length;if(n==1&&mx<1.05&&q.r<m.e-.7&&this.S.res){const k=o.indexOf(mx),L=k<2?Math.abs(q.ca*m.ca+q.sa*m.sa)*q.l+Math.abs(q.ca*m.sa-q.sa*m.ca)*q.w:0;if(L>3.4&&q.e>b.y1+1.9)q.pent=true}}}
 /** wall insets, floating parts, and which wall carries the front door */
 prep(){const S=this.S,b=this.b;this.P.forEach((q,i)=>q.ix=i);for(const q of this.P){if(q.t=='poly')continue;const small=Math.min(q.l,q.w),fl=q.t=='flat'&&!S.res&&b.c!='shed'&&b.c!='garage'&&b.c!='barn',ih=q.ih=fl?.04:Math.min(S.ih,small*.08),ir=q.ir=fl?.04:Math.min(S.ir,small*.08);q.ins=[ih,ih,ir,ir];q.up_=q.base&&q.base>this.env.ground(q.x,q.z)+2}
  for(const q of this.P){if(q.t=='poly'||q.op||q.up_)continue;for(let k=0;k<4;k++){let n=0,m=0;for(const f of[-.42,-.2,0,.2,.42])for(const o of[.12,.36]){const p=k<2?this.rp(q,f*q.l,(q.w/2+o)*(k?-1:1),0):this.rp(q,(q.l/2+o)*(k==2?1:-1),f*q.w,0);if(this.solid(p[0],p[2],q,0,false)>b.y1+1.2)o<.2?n++:m++}
   const need=k<2?2:1;if(n>=need)q.ins[k]=0;else if(m>=need)q.ins[k]=-.28}}}
 front(){const S=this.S;let best=[2.4,null];for(const q of this.P){if(q.t=='poly'||q.op||q.up_||q.pent)continue;for(let k=0;k<4;k++){const F=this.side(q,k);if(F.nx*this.fx+F.nz*this.fz<.72)continue;let run=0,mx=0;const n=Math.max(3,Math.ceil(F.len/.5));for(let i=0;i<n;i++){const u=F.len*(i+.5)/n;if(this.covAt(q,F,u)<S.ff+.6){run+=F.len/n;mx=Math.max(mx,run)}else run=0}
    const reach=(q.x+F.nx*0)*this.fx+q.z*this.fz;let v=mx*(q===this.main?1.5:1)*(q.g||this.b.gd&&Math.cos(this.b.gd[2]-Math.atan2(F.nz,F.nx))>.8&&q.g?.35:1)+Math.min(0,(q.e-this.b.y1-2.2)*6);if(v>best[0])best=[v,q,k]}}
  S.fq=best[1];S.fk=best[2]}
 // ------------------------------------------------------------ storeys
 levels(){const S=this.S,b=this.b,m=this.main,g=this.env.ground
  let gf=0;const nx=Math.cos(b.f||0),nz=Math.sin(b.f||0);this.fx=nx;this.fz=nz
  const reach=m.t=='poly'?4:(Math.abs(nx*m.ca+nz*m.sa)*m.l+Math.abs(-nx*m.sa+nz*m.ca)*m.w)/2
  const cx=m.t=='poly'?(m.bb[0]+m.bb[2])/2:m.x,cz=m.t=='poly'?(m.bb[1]+m.bb[3])/2:m.z
  gf=g(cx+nx*(reach+.4),cz+nz*(reach+.4));this.gf=gf
  const gmean=(b.y+b.y1)/2,hi=Math.min(b.y1,gf+1.2)
  const slope=m.t=='gable'||m.t=='hip'?(m.r-m.e)/(m.w/2):m.t=='gambrel'?(m.gz-m.e)/(m.w/2*(1-m.gf)):0
  const top=m.t=='flat'||m.t=='poly'?m.r-.15:m.e+Math.min(slope,1.6)*S.ih-.06;S.top=top
  const H=top-gf,c=b.c;let sh=2.62,ff,nf
  if(c=='barn'||c=='shed'||c=='garage'||c=='canopy'||c=='greenhouse'||c=='industrial'){ff=gf+(c=='shed'?.18:.08);nf=1;sh=Math.max(2,top-ff)}
  else if(c=='school'||c=='commercial'||c=='civic'){sh=c=='school'?3.7:3.4;ff=Math.max(gf,hi-.5)+.12;nf=clamp(Math.round((top-ff)/sh),1,4);if(c=='commercial'&&this.o&&this.o.win=='store'&&top-ff<7.6)nf=1;sh=(top-ff)/nf}
  else if(S.yr=='raised'||(S.yr=='splitlevel'&&this.P.length==1)){nf=2;S.split=true;ff=clamp(top-2.52,gf+.9,gf+2.1);sh=top-ff}
  else if(c=='house'&&!S.old&&H>3.65&&H<4.75&&(b.s||1)<2){nf=2;S.split=true;ff=clamp(top-2.52,gf+.9,gf+2.1);sh=top-ff}
  else{nf=clamp(Math.round((H-.35)/2.66),1,3);if(b.s&&b.s<=1.5&&nf>1&&H<4.4)nf=1
   ff=Math.max(gf+.2,Math.min(hi+.18,gf+.9));sh=(top-ff)/nf
   if(sh>2.95){const x=Math.min((sh-2.75)*nf,S.old?.5:.8);ff+=x;sh=(top-ff)/nf}
   if(sh<2.3){ff=Math.max(gf+.08,top-2.3*nf);sh=(top-ff)/nf}}
  S.ff=ff;S.nf=nf;S.sh=sh}
 // ------------------------------------------------------------ primitives
 /** quad a,b,c,d counter-clockwise seen from outside, uv given in repeats */
 q4(l,c,n,p,uv,ao,fl=0,lift=0,seed=0){const B=this.B,f=ao.length?1:0,i=B.v(p[0],p[1],p[2],n[0],n[1],n[2],lift,uv[0],uv[1],c,f?ao[0]:ao,l,fl,seed)
  B.v(p[3],p[4],p[5],n[0],n[1],n[2],lift,uv[2],uv[3],c,f?ao[1]:ao,l,fl,seed);B.v(p[6],p[7],p[8],n[0],n[1],n[2],lift,uv[4],uv[5],c,f?ao[2]:ao,l,fl,seed);B.v(p[9],p[10],p[11],n[0],n[1],n[2],lift,uv[6],uv[7],c,f?ao[3]:ao,l,fl,seed)
  B.tri(i,i+1,i+2);B.tri(i,i+2,i+3)}
 /** frame quad: rectangle on a wall frame at outward offset w. F={x,z,tx,tz,nx,nz} */
 fq(F,u0,v0,u1,v1,w,l,c,ao=1,fl=0,lift=0,seed=0,unit=false,flip=false){const x0=F.x+F.tx*u0+F.nx*w,z0=F.z+F.tz*u0+F.nz*w,x1=F.x+F.tx*u1+F.nx*w,z1=F.z+F.tz*u1+F.nz*w
  const su=SU[l],sv=SV[l],y0=v0-this.b.y,y1=v1-this.b.y;let uv=unit?[0,0,1,0,1,1,0,1]:[u0*su,y0*sv,u1*su,y0*sv,u1*su,y1*sv,u0*su,y1*sv];if(flip)uv=[1,0,0,0,0,1,1,1]
  this.q4(l,c,[F.nx,0,F.nz],[x0,v0,z0,x1,v0,z1,x1,v1,z1,x0,v1,z0],uv,ao,fl,lift,seed)
  if(unit&&this.lod<1&&l>=L.w66&&l<=L.storm){const B=this.B,ff=F.ff??v0-.75,sh=F.sh||2.7,y=v0<ff-.35?v0-1.2:ff+Math.floor((v0-ff+.35)/sh)*sh;for(let i=B.nv-4;i<B.nv;i++)B.ext[i*4+3]=clamp(Math.round((B.pos[i*3+1]-y)*16)+1,1,255)}} // glass knows how high above the floor it is
 /** box on a frame. faces: string of f(ront) l r t b k(back) */
 bx(F,u0,v0,w0,u1,v1,w1,l,c,faces='flrtb',ao=1,fl=0){const P=(u,v,w)=>[F.x+F.tx*u+F.nx*w,v,F.z+F.tz*u+F.nz*w],su=SU[l],sv=SV[l],B=this.b.y
  const Q=(n,a,b,c2,d,uv,k)=>this.q4(l,c,n,[...a,...b,...c2,...d],uv,typeof k=='number'?k:k,fl)
  const ab=ao.length?ao:[ao,ao],lo=ab[0],hi=ab[1],vs=[lo,lo,hi,hi],n=[F.nx,0,F.nz],t=[F.tx,0,F.tz]
  const U=(a,b,c2,d)=>[a*su,c2*sv,b*su,c2*sv,b*su,d*sv,a*su,d*sv]
  for(const f of faces){
   if(f=='f')Q(n,P(u0,v0,w1),P(u1,v0,w1),P(u1,v1,w1),P(u0,v1,w1),U(u0,u1,v0-B,v1-B),vs)
   else if(f=='k')Q([-n[0],0,-n[2]],P(u1,v0,w0),P(u0,v0,w0),P(u0,v1,w0),P(u1,v1,w0),U(u0,u1,v0-B,v1-B),vs)
   else if(f=='l')Q([-t[0],0,-t[2]],P(u0,v0,w0),P(u0,v0,w1),P(u0,v1,w1),P(u0,v1,w0),U(w0,w1,v0-B,v1-B),vs)
   else if(f=='r')Q(t,P(u1,v0,w1),P(u1,v0,w0),P(u1,v1,w0),P(u1,v1,w1),U(w0,w1,v0-B,v1-B),vs)
   else if(f=='t')Q([0,1,0],P(u0,v1,w1),P(u1,v1,w1),P(u1,v1,w0),P(u0,v1,w0),l==L.deck?U(w0,w1,u0,u1).map((_,i,a)=>[w1*su,u0*sv,w1*su,u1*sv,w0*su,u1*sv,w0*su,u0*sv][i]):U(u0,u1,w0,w1),hi)
   else if(f=='b')Q([0,-1,0],P(u0,v0,w0),P(u1,v0,w0),P(u1,v0,w1),P(u0,v0,w1),U(u0,u1,w0,w1),lo*.55)}}
 /** frame of a rectangular part side: 0 +across, 1 -across, 2 +along, 3 -along; inset walls */
 side(q,k,ih,ir){const I=q.ins||[ih,ih,ir,ir],a1=q.l/2-I[2],a0=I[3]-q.l/2,c1=q.w/2-I[0],c0=I[1]-q.w/2,ca=q.ca,sa=q.sa;let nx,nz,s,t,len
  if(k==0){nx=-sa;nz=ca;s=a0;t=c1;len=a1-a0}else if(k==1){nx=sa;nz=-ca;s=a1;t=c0;len=a1-a0}
  else if(k==2){nx=ca;nz=sa;s=a1;t=c1;len=c1-c0}else{nx=-ca;nz=-sa;s=a0;t=c0;len=c1-c0}
  return{x:q.x+ca*s-sa*t,z:q.z+sa*s+ca*t,nx,nz,tx:nz,tz:-nx,len,k,s0:s,t0:t}}
 fpt(F,u,w){return[F.x+F.tx*u+F.nx*w,F.z+F.tz*u+F.nz*w]}

 // ------------------------------------------------------------ one part
 part(q,i){const S=this.S,b=this.b,c=b.c;if(S.fac)this.facSet(q)
  if(q.t=='poly')return this.polyPart(q)
  const ih=q.ih,ir=q.ir
  if(q.op&&q!==this.main)return this.openPart(q)
  if(c=='canopy'||q.up_&&this.solid(q.x,q.z,q,0)<q.base-2){this.roof(q);return this.posts(q)}
  this.roof(q);if(q.pent)return
  const g=q.garage=this.isGarage(q)
  // wall sides
  const Fs=[];for(let k=0;k<4;k++){const F=this.side(q,k,ih,ir);F.q=q;F.dot=F.nx*this.fx+F.nz*this.fz;Fs.push(F)
   F.top=u=>{const s=F.s0+(k==0?u:k==1?-u:0),t=F.t0+(k==2?-u:k==3?u:0);return roofST(q,clamp(s,-q.l/2,q.l/2),clamp(t,-q.w/2,q.w/2))-.07}
   F.g=u=>{const p=this.fpt(F,u,.25);return this.env.ground(p[0],p[1])}
   // breakpoints of the wall top
   const br=[0,F.len];if(k>1){if(q.t=='gable')br.push(k==2?q.w/2-q.ins[0]-q.ro*q.w:q.ro*q.w+q.w/2-q.ins[1]);else if(q.t=='gambrel')for(const m of[-q.gf*q.w/2,0,q.gf*q.w/2])br.push(k==2?q.w/2-q.ins[0]-m:m+q.w/2-q.ins[1]);else if(q.t=='hip'&&(q.hr[k==2?1:0]<ir+.01))br.push(F.len/2)}
   if(k<2&&q.t=='hip')for(const h of[q.hr[k==0?0:1],F.len-q.hr[k==0?1:0]])if(h>.05&&h<F.len-.05&&Math.abs(q.w/2-ih)<.0)br.push(h)
   F.br=br;F.occ=[]}
  // parts lower than the main: own floor
  const eave=q.t=='flat'?q.r-.2:Math.min(Fs[0].top(1),Fs[1].top(1));q.eave=eave
  let ff=S.ff,nf,sh;const gq=this.env.ground(q.x,q.z)
  if(q===this.main){nf=S.nf;sh=S.sh}
  else{let n=Math.max(1,Math.round((eave-ff)/S.sh));if(c=='commercial'&&S.nf==1&&this.o&&eave-ff<7.6)n=1;if(eave-ff<1.85){ff=Math.min(ff,eave-2.1);n=1}nf=n;sh=(eave-ff)/n;if(sh>3.1&&S.res)sh=2.7}
  if(g&&!g.under){const G=Fs[g.k];ff=Math.max(G.g(G.len*.25),G.g(G.len*.75),G.g(G.len*.5))+.06;const f2=S.ff+S.sh;if(eave-ff>4.6){nf=2;sh=2.65;q.up=Math.max(ff+2.7,Math.min(f2,eave-2.35))}else{nf=1;sh=eave-ff}}
  if(q.up_){ff=q.base;nf=1;sh=eave-ff}
  q.ff=ff;q.nf=nf;q.sh=sh
  for(const F of Fs)this.wall(q,F,Fs)
  if(this.lod<2&&c=='barn'&&q===this.main&&q.l>10&&S.k3<.4&&(q.t=='gable'||q.t=='gambrel'))this.cupola(q)
 }
 isGarage(q){const S=this.S,b=this.b,c=b.c;if(c!='garage'&&!(c=='house'||c=='apartment'||!c))return null
  const area=q.l*q.w,main=q===this.main;const modern=!S.old
  if(b.gd){}else if(c=='garage'){if(!main&&area<22)return null}
  else{if(S.garDone)return null;if(main){if(!(S.split||S.yr=='splitlevel'||(S.yr=='ranch'||S.yr=='cape')&&b.y1-b.y>1.6))return null}else if(area<26||area>100||Math.min(q.l,q.w)<4.4)return null}
  let best=null;const gd=b.gd
  if(gd){let bp=null;for(const p of this.P)if(p.t!='poly'&&!p.pent){let d=0;const dx=gd[0]-p.x,dz=gd[1]-p.z,s=Math.abs(dx*p.ca+dz*p.sa)-p.l/2,t=Math.abs(-dx*p.sa+dz*p.ca)-p.w/2;d=Math.max(s,t,0)+Math.min(Math.abs(s),Math.abs(t))*.5-(p.g?2:0);if(!bp||d<bp[0])bp=[d,p]}
   if(!bp||bp[1]!==q)return null;for(let k=0;k<4;k++){const F=this.side(q,k,S.ih,S.ir),d=F.nx*Math.cos(gd[2])+F.nz*Math.sin(gd[2]);if(!best||d>best.sc)best={k,sc:d}}
   if(best.sc<.8)return null;S.garDone=true;best.n=gd[3];best.under=main&&c!='garage';return best}
  if(c!='garage')return null
  for(let k=0;k<4;k++){const F=this.side(q,k,S.ih,S.ir);if(F.len<3)continue
   let hid=0,pav=0,n=0,kn=0;for(let i=0;i<5;i++){const u=F.len*(i+.5)/5,o=this.fpt(F,u,.7);if(this.solid(o[0],o[1],q)>b.y1+1)hid++
    for(const w of[2,4,6.5]){const p=this.fpt(F,u,w),cc=this.env.cover(p[0],p[1]);if(cc>=0)kn++;if(cc==4||cc==5||cc==10)pav++;n++}}
   if(hid>1&&(F.len<5.6||hid>2))continue
   let sc=pav/n*3;const d=F.nx*this.fx+F.nz*this.fz
   if(!kn)sc=(c=='garage'?1:modern?.9:.1)+(d>.7?.5:0)+S.k1*(k%2)*.4
   else sc+=d>.7?.18:d<-.7?-.35:0
   if(c=='garage')sc+=.6+(k>1?.12:0)
   if(main&&c!='garage'){const m=this.fpt(F,F.len*.5,.6),drop=S.ff-this.env.ground(m[0],m[1]);if(drop<2.05)continue;if(k<2)sc-=.3}
   sc-=hid*.2;if(!best||sc>best.sc)best={k,sc}}
  if(!best||best.sc<(c=='garage'?.3:.95))return null
  if(c!='garage')S.garDone=true
  best.under=main&&c!='garage';return best}

 // ------------------------------------------------------------ roof
 rp(q,s,t,y){return[q.x+q.ca*s-q.sa*t,y,q.z+q.sa*s+q.ca*t]}
 /** plane polygon (3-4 pts [s,t,y]) counter-clockwise from above */
 plane(q,pts,l,c,fl=F_ROOF,ao=1){const P=pts.map(p=>this.rp(q,p[0],p[1],p[2]));const a=P[0],b=P[1],d=P[P.length-1]
  let ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=d[0]-a[0],vy=d[1]-a[1],vz=d[2]-a[2],nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,m=Math.hypot(nx,ny,nz)||1;nx/=m;ny/=m;nz/=m
  // T = Y x N, B = N x T
  let tx=nz,tz=-nx,k=Math.hypot(tx,tz);if(k<.02){tx=q.ca;tz=q.sa}else{tx/=k;tz/=k}
  const Bx=ny*tz,By=nz*tx-nx*tz,Bz=-ny*tx,su=SU[l],sv=SV[l],B=this.B,o=q.uo||(q.uo=((this.b.sty|0)%97)*.173);let i0=B.nv
  for(const p of P)B.v(p[0],p[1],p[2],nx,ny,nz,0,(p[0]*tx+p[2]*tz)*su+o,(p[0]*Bx+(p[1]-this.b.y)*By+p[2]*Bz)*sv+o,c,ao,l,fl,0)
  for(let i=2;i<P.length;i++)B.tri(i0,i0+i-1,i0+i)
  if((q.op||this.b.c=='canopy'&&q.t!='flat')&&fl==F_ROOF&&this.lod<2){const j=B.nv,D=L.trim,tc=this.S.tc;for(const p of P)B.v(p[0],p[1]-.13,p[2],-nx,-ny,-nz,0,(p[0]*tx+p[2]*tz)*.6,(p[0]*Bx+p[2]*Bz)*.4,tc,.5,D,F_NOSNOW,0);for(let i=2;i<P.length;i++)B.tri(j,j+i,j+i-1)}
  return[nx,ny,nz]}
 /** outer edge from A to B ([s,t,y], outward side on the right-hand ccw rule): fascia + soffit */
 edge(q,A,B,ins,d=.17,rake=false){if(this.lod>1)return;const S=this.S,a=this.rp(q,...A),b=this.rp(q,...B);let tx=b[0]-a[0],tz=b[2]-a[2],m=Math.hypot(tx,tz)||1;tx/=m;tz/=m
  // outward normal: with ccw order (seen from above, y up) outward = T x Y
  const ox=-tz,oz=tx;const len=m,c=S.tc,l=L.trim
  this.q4(l,c,[ox,0,oz],[a[0],a[1]-d,a[2],b[0],b[1]-d,b[2],b[0],b[1],b[2],a[0],a[1],a[2]],[0,0,.29,0,.29,len*.4,0,len*.4],1,F_NOSNOW)
  if(this.lod<1&&ins>.01){const i=ins+.02;this.q4(l,c,[0,-1,0],[a[0]-ox*i,a[1]-d,a[2]-oz*i,b[0]-ox*i,b[1]-d,b[2]-oz*i,b[0],b[1]-d,b[2],a[0],a[1]-d,a[2]],[0,0,0,len*.4,.5,len*.4,.5,0],[.42,.42,.6,.6],F_NOSNOW)}}
 roof(q){const S=this.S,hl=q.l/2,hw=q.w/2,l=q.t=='flat'?L.flatroof:S.rl,c=q.t=='flat'?S.frc:S.rc,e=q.e,r=q.r;let s0=-hl,s1=hl
  const flatish=(r-e)/(q.w/2)<.12&&q.t!='flat';const rl=flatish&&S.res?L.flatroof:l,rc=rl==l?c:S.frc
  // gable-like ends: extend into a taller neighbour, or butt
  q.ab=[false,false]
  if(q.t=='gable'||q.t=='gambrel'||q.t=='shed'||q.t=='hip')for(const g of[0,1]){if(q.t=='hip'&&q.hr[g]>.05)continue;const sg=g?1:-1,tr=q.t=='gable'?q.ro*q.w:0,at=s=>{const p=this.rp(q,s,tr,0);return this.solid(p[0],p[2],q,0)},yr=q.t=='shed'?(r+e)/2:r
   const h0=at(sg*(hl+.2));if(h0>e+.1){q.ab[g]=true;if(h0<yr-.03){let k=.2;while(k<7&&at(sg*(hl+k))<yr-.02&&at(sg*(hl+k))>-1e8)k+=.2;if(k<7&&at(sg*(hl+k))>-1e8){if(g)s1=hl+k;else s0=-hl-k}else if(g)s1=hl+.05;else s0=-hl-.05}else if(g)s1=hl+.3;else s0=-hl-.3}}
  if(this.P.length>1&&(q.t=='gable'||q.t=='shed'))for(const g of[0,1]){if(q.ab[g])continue;const sg=g?1:-1;let n=0,m=0;for(const f of[-.42,-.2,.05,.25,.42]){const t=f*q.w,p=this.rp(q,sg*(hl-.1),t,0);m++;if(this.solid(p[0],p[2],q,0,false)>roofST(q,0,t)+.12)n++}if(n==m){q.ab[g]=true;if(g)s1=hl-q.ir-.04;else s0=-hl+q.ir+.04}}
  const E=(a,b,rake)=>{if(rake&&this.P.length>1&&a[0]==b[0]&&this.lod<2){// rake: only the stretches that stay outside other bodies
    const n=Math.max(2,Math.ceil(Math.abs(a[1]-b[1])/.5)),sg=Math.sign(a[0])||1,at=i=>[a[0],a[1]+(b[1]-a[1])*i/n,a[2]+(b[2]-a[2])*i/n];let st=null;for(let i=0;i<=n;i++){const p=at(clamp(i,.1,n-.1)),w=this.rp(q,p[0]-sg*.1,p[1],0),z=this.rp(q,p[0]+sg*.1,p[1],0),f=this.solid(w[0],w[2],q,0)<p[2]+.12&&this.solid(z[0],z[2],q,0)<p[2]-.2;if(f&&st==null)st=i;if((!f||i==n)&&st!=null){if(i>st)this.edge(q,at(st),at(i),q.ir,.17,true);st=null}}return}
   if(rake||a[2]!=b[2]||this.P.length<2&&!q.nt)return this.edge(q,a,b,rake?q.ir:q.ih,.17,rake);for(const[u,v]of this.runs(q,a,b))this.edge(q,u,v,q.ih,.17)}
  if(q.t=='gable'){const k=q.ro*q.w
   for(const sd of[1,-1])for(const[a,b,ct]of this.cuts(q,s0,s1,sd,e)){const t=sd*(hw-ct),y=ct?roofST(q,0,t):e;this.plane(q,sd>0?[[a,t,y],[b,t,y],[b,k,r],[a,k,r]]:[[b,t,y],[a,t,y],[a,k,r],[b,k,r]],rl,rc)}
   E([s0,hw,e],[s1,hw,e]);E([s1,-hw,e],[s0,-hw,e]);if(!q.ab[1]){E([s1,hw,e],[s1,k,r],1);E([s1,k,r],[s1,-hw,e],1)}if(!q.ab[0]){E([s0,-hw,e],[s0,k,r],1);E([s0,k,r],[s0,hw,e],1)}
   if(this.lod<1)this.ridge(q,[s0,k,r],[s1,k,r],rl,rc,(r-e)/(hw-Math.abs(k)))}
  else if(q.t=='shed'){const y0=q.ro<0?r:e,y1=q.ro<0?e:r
   {const sd=q.ro<0?1:-1;for(const[a,b,ct]of this.cuts(q,s0,s1,sd,e)){const t=sd*(hw-ct),y=ct?roofST(q,0,t):e;this.plane(q,sd>0?[[a,-hw,y0],[a,t,y],[b,t,y],[b,-hw,y0]]:[[a,t,y],[a,hw,y1],[b,hw,y1],[b,t,y]],rl,rc)}}
   E([s0,hw,y1],[s1,hw,y1]);E([s1,-hw,y0],[s0,-hw,y0]);if(!q.ab[1])E([s1,hw,y1],[s1,-hw,y0],1);if(!q.ab[0])E([s0,-hw,y0],[s0,hw,y1],1)}
  else if(q.t=='hip'){const a=s0+q.hr[0],b=s1-q.hr[1]
   this.plane(q,b-a>.05?[[s0,hw,e],[s1,hw,e],[b,0,r],[a,0,r]]:[[s0,hw,e],[s1,hw,e],[(a+b)/2,0,r]],rl,rc)
   this.plane(q,b-a>.05?[[s1,-hw,e],[s0,-hw,e],[a,0,r],[b,0,r]]:[[s1,-hw,e],[s0,-hw,e],[(a+b)/2,0,r]],rl,rc)
   E([s0,hw,e],[s1,hw,e]);E([s1,-hw,e],[s0,-hw,e])
   if(q.hr[0]>.05){this.plane(q,[[s0,-hw,e],[s0,hw,e],[a,0,r]],rl,rc);E([s0,-hw,e],[s0,hw,e])}else if(!q.ab[0]){E([s0,-hw,e],[s0,0,r],1);E([s0,0,r],[s0,hw,e],1)}
   if(q.hr[1]>.05){this.plane(q,[[s1,hw,e],[s1,-hw,e],[b,0,r]],rl,rc);E([s1,hw,e],[s1,-hw,e])}else if(!q.ab[1]){E([s1,hw,e],[s1,0,r],1);E([s1,0,r],[s1,-hw,e],1)}
   if(this.lod<1&&b-a>.3)this.ridge(q,[a,0,r],[b,0,r],rl,rc,(r-e)/hw)}
  else if(q.t=='gambrel'){const f=q.gf*hw,z=q.gz
   this.plane(q,[[s0,hw,e],[s1,hw,e],[s1,f,z],[s0,f,z]],rl,rc);this.plane(q,[[s0,f,z],[s1,f,z],[s1,0,r],[s0,0,r]],rl,rc);this.plane(q,[[s1,-f,z],[s0,-f,z],[s0,0,r],[s1,0,r]],rl,rc);this.plane(q,[[s1,-hw,e],[s0,-hw,e],[s0,-f,z],[s1,-f,z]],rl,rc)
   E([s0,hw,e],[s1,hw,e]);E([s1,-hw,e],[s0,-hw,e]);const T=[[-hw,e],[-f,z],[0,r],[f,z],[hw,e]];for(let i=0;i<4;i++){if(!q.ab[0])E([s0,...T[i]],[s0,...T[i+1]],1);if(!q.ab[1])E([s1,...T[i+1]],[s1,...T[i]],1)}
   if(this.lod<1)this.ridge(q,[s0,0,r],[s1,0,r],rl,rc,(r-z)/f)}
  else{// flat: parapet for commercial, thin slab for residential
   const com=!S.res&&this.b.c!='shed'&&this.b.c!='garage'&&this.b.c!='barn',cn=this.b.c=='canopy',d=com?S.fd||.32:cn?.55:.22,y=com?r-.28:r
   this.plane(q,[[s0,hw,y],[s1,hw,y],[s1,-hw,y],[s0,-hw,y]],l,c)
   const C=[[s0,hw],[s1,hw],[s1,-hw],[s0,-hw]];for(let i=0;i<4;i++)for(const[A,B]of S.fac&&this.P.length>1?this.runs({t:'flat',ca:q.ca,sa:q.sa,x:q.x,z:q.z,self:q},[...C[i],r],[...C[(i+1)%4],r]).map(e=>e.map(v=>v.slice(0,2))):[[C[i],C[(i+1)%4]]]){this.edge(q,[...A,r],[...B,r],com?0:cn?3:q.ih,d)
    if(com&&this.lod<2){// coping + inner parapet face
     const a=this.rp(q,...A,r),b=this.rp(q,...B,r);let tx=b[0]-a[0],tz=b[2]-a[2],m=Math.hypot(tx,tz);tx/=m;tz/=m;const ox=-tz*.28,oz=tx*.28
     this.q4(L.trim,S.tc,[0,1,0],[a[0],r,a[2],b[0],r,b[2],b[0]-ox-tx*.28,r,b[2]-oz-tz*.28,a[0]-ox+tx*.28,r,a[2]-oz+tz*.28],[0,0,1,0,1,.1,0,.1],1)
     this.q4(L.flatroof,S.frc,[-ox/.28,0,-oz/.28],[b[0]-ox,y,b[2]-oz,a[0]-ox,y,a[2]-oz,a[0]-ox,r,a[2]-oz,b[0]-ox,r,b[2]-oz],[0,0,1,0,1,.1,0,.1],.7)}}
   if(cn){const a=this.rp(q,s0,hw,0),f=y-d;this.q4(L.ribmetal,tint('ribmetal','#d6d6d2'),[0,-1,0],[...this.rp(q,s0,-hw,f),...this.rp(q,s1,-hw,f),...this.rp(q,s1,hw,f),...this.rp(q,s0,hw,f)],[0,0,q.l*.5,0,q.l*.5,q.w*.25,0,q.w*.25],.55)}
   if(com&&this.lod<2&&q.l*q.w>140&&!(S.fac&&S.fac.noac))this.rooftop(q,y)}
  // gutters
  if(this.lod<1&&S.gut&&(!S.gu||q.t=='gambrel')&&(q.t=='gable'||q.t=='hip'||q.t=='gambrel'||q.t=='shed'))for(const sd of q.t=='shed'?[q.ro<0?1:-1]:[1,-1]){const A=sd>0?[s0,hw,e]:[s1,-hw,e],Z=sd>0?[s1,hw,e]:[s0,-hw,e]
    for(const[u,v]of this.runs(q,A,Z)){const F={x:0,z:0,nx:-q.sa*sd,nz:q.ca*sd},o=this.rp(q,u[0],u[1],0),ln=Math.abs(v[0]-u[0]);F.tx=F.nz;F.tz=-F.nx;F.x=o[0];F.z=o[2];if(ln<.8)continue;this.bx(F,0,e-.135,0,ln,e-.015,.11,L.trim,S.tc,'flrtb',1,0)
     for(const en of[.18,ln-.18]){const p=this.fpt(F,en,-.05),w=-q.ih;let ok=true;for(const[a,c]of[[0,.3],[en<1?-.35:.35,-q.ih+.1],[0,-q.ih+.08]]){const z=this.fpt(F,en+a,c);if(this.solid(z[0],z[1],q,0)>-1e8)ok=false}if(!ok||ln<3&&en<1)continue;const gy=this.env.ground(p[0],p[1]);if(e-gy>9||e-gy<1.5)continue;this.bx(F,en-.035,gy+.12,w,en+.035,e-.42,w+.05,L.trim,S.tc,'flr')
      const a=this.fpt(F,en-.035,w+.05),b2=this.fpt(F,en+.035,w+.05),c1=this.fpt(F,en+.035,.05),d1=this.fpt(F,en-.035,.05);this.q4(L.trim,S.tc,[F.nx*.7,-.7,F.nz*.7],[a[0],e-.42,a[1],b2[0],e-.42,b2[1],c1[0],e-.13,c1[1],d1[0],e-.13,d1[1]],[0,0,.1,0,.1,.2,0,.2],.8)
      this.bx(F,en-.035,gy+.05,w,en+.035,gy+.13,w+.35,L.trim,S.tc,'flrt')}}}
 }
 /** splits an eave plane along s: [from,to,cut]; cut > 0 where a taller neighbour stands over the eave */
 cuts(q,s0,s1,sd,e){if(this.P.length<2)return[[s0,s1,0]];const n=Math.max(2,Math.ceil((s1-s0)/.5)),hw=q.w/2,out=[];let c0=null,st=0;const at=i=>s0+(s1-s0)*i/n;for(let i=0;i<n;i++){const s=at(i+.5),p=this.rp(q,s,sd*(hw-.12),0),c=this.solid(p[0],p[2],q,0,false)>e+.22;if(c0==null)c0=c;else if(c!=c0){out.push([at(st),at(i),c0?q.ih+.05:0]);st=i;c0=c}}out.push([at(st),s1,c0?q.ih+.05:0]);return out}
 /** pieces of the eave a->b that no neighbouring roof runs over */
 runs(q,a,b){if(q.nt&&q.t!='shed'&&a[1]==b[1]&&a[1]*q.nt>0||q.nh&&q.t=='shed'&&a[1]==b[1]&&a[1]*q.ro>0)return[];const L=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(2,Math.ceil(L/.4)),ox=(b[1]-a[1])/L*-1,ds=(b[0]-a[0])/L,dt=(b[1]-a[1])/L,out=[];let st=null;const at=i=>[a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n,a[2]]
  // outward in (s,t): rotate the direction by +90 degrees (s->t)
  for(let i=0;i<=n;i++){const p=at(clamp(i,.05,n-.05)),w=this.rp(q,p[0]-dt*.14,p[1]+ds*.14,0),v=this.rp(q,p[0]+dt*.16,p[1]-ds*.16,0),f=(q.self||this.solid(w[0],w[2],q,0)<a[2]-.45)&&this.solid(v[0],v[2],q.self||q,0)<a[2]-(q.self?.12:.40);if(f&&st==null)st=i;if((!f||i==n)&&st!=null){if(i>st)out.push([at(st),at(i)]);st=null}}return out}
 ridge(q,A,B,l,c,sl){const w=.15,y=.022,n=[];for(const sg of[1,-1]){const a=[A[0],A[1],A[2]+y],b=[B[0],B[1],B[2]+y],d=[B[0],B[1]+w*sg,B[2]+y-w*Math.min(sl,1.7)],e=[A[0],A[1]+w*sg,A[2]+y-w*Math.min(sl,1.7)];
   const P=(sg>0?[e,d,b,a]:[d,e,a,b]);this.plane(q,P,l,c,F_ROOF)}}
 rooftop(q,y){const S=this.S,n=Math.min(5,1+(q.l*q.w/220|0));for(let i=0;i<n;i++){const s=(S.k1*7.3+i*.37)%1-.5,t=(S.k2*5.1+i*.61)%1-.5,F={x:0,z:0,nx:-q.sa,nz:q.ca};F.tx=F.nz;F.tz=-F.nx;const p=this.rp(q,s*q.l*.7,t*q.w*.6,0);F.x=p[0];F.z=p[2];const w=1.1+((i*.37+S.k3)%1),h=.7+((i*.53+S.k4)%1)*.6;this.bx(F,-w/2,y,-.6,w/2,y+h,.6,L.trim,tint('trim','#a9aba8'),'flrtk',[.8,1])}}
 /** roofed but open: porch, carport, breezeway */
 openPart(q){const S=this.S,b=this.b;q.ih=q.ir=0;q.ins=null;this.roof(q);if(this.lod>1)return;const g=this.env.ground(q.x,q.z),low=q.e,car=q.g||(low-g<3.6&&S.ff-g>1.6)||b.c=='garage'||b.c=='barn',fy=clamp(S.ff-.08,g+.1,Math.max(g+.12,low-2.0)),floor=!car&&S.res
  for(let k=0;k<4;k++){const F=this.side(q,k,0,0),n=Math.max(1,Math.round(F.len/2.6)),s=.065;let run=0;for(let i=0;i<=n;i++){const u=clamp(F.len*i/n,.16,F.len-.16),o=this.fpt(F,u,.35);if(this.solid(o[0],o[1],q,0)>low-1){continue}const p=this.fpt(F,u,-.2),h0=this.solid(p[0],p[1],q,0,false);if(h0>low-1)continue;const t=roofAt(q,p[0],p[1],0);if(k>1&&(i==0||i==n))continue;const y0=floor?fy:this.env.ground(p[0],p[1])-.2;run++
     this.bx(F,u-s,y0,-.2-s,u+s,t-.1,-.2+s,L.trim,S.tc,this.lod?'flr':'flrk',[.9,.7]);if(this.lod<1){this.bx(F,u-s-.03,y0,-.23-s,u+s+.03,y0+.14,-.17+s,L.trim,S.tc,'flrkt')}}
   if(run>1&&k<2)this.bx(F,.05,roofST(q,0,(k?-1:1)*(q.w/2-.2))-.42,-.29,F.len-.05,roofST(q,0,(k?-1:1)*(q.w/2-.2))-.14,-.11,L.trim,S.tc,this.lod?'f':'fkb',.75)
   if(floor&&this.lod<2){const o=this.fpt(F,F.len/2,.4);if(this.solid(o[0],o[1],q,0,false)<fy){this.bx(F,0,fy-.24,-.2,F.len,fy,-.14,L.trim,S.tc,'f',.85);const gy=this.env.ground(o[0],o[1]);if(fy-gy>.3)this.fq(F,.05,gy-.3,F.len-.05,fy-.24,-.2,L.shutter,tint('shutter','#8f8b82'),.45);if(k<2&&F.dot!==0&&run>1&&fy-gy>.12&&!q.stp){q.stp=1;this.stair(F,F.len/2,fy,fy-gy,1.35,S.tc,fy-gy>.7)}}}}
  if(floor)this.plane(q,[[-q.l/2,q.w/2-.14,fy],[q.l/2,q.w/2-.14,fy],[q.l/2,-q.w/2+.14,fy],[-q.l/2,-q.w/2+.14,fy]],L.deck,tint('deck',S.old?'#7d8287':'#8c8377'),F_NOSNOW,.6)
  else if(b.c=='house')this.plane(q,[[-q.l/2,q.w/2,g+.04],[q.l/2,q.w/2,g+.04],[q.l/2,-q.w/2,g+.04],[-q.l/2,-q.w/2,g+.04]],L.concrete,tint('concrete','#9a978e'),F_NOSNOW,.6)}
 /** steeple from a lidar tower point [x,z,top,width,base] */
 tower([x,z,top,w,base]){const S=this.S,m=this.main,W=clamp(w||2.6,1.6,4.2)/2,H=top-base;if(H<1.5)return;const F={x,z,nx:-(m.sa||0),nz:m.ca??1};F.tx=F.nz;F.tz=-F.nx;const y1=base+H*.42;this.bx(F,-W,base-3,-W,W,y1,W,S.wl,S.wc,'flrk',[.85,1]);if(this.lod<2){this.bx(F,-W-.12,y1-.05,-W-.12,W+.12,y1+.16,W+.12,L.trim,S.tc,'flrktb');for(const n of[[F.nx,F.nz],[-F.nx,-F.nz],[F.tx,F.tz],[-F.tx,-F.tz]]){const G={x,z,nx:n[0],nz:n[1],tx:n[1],tz:-n[0]};if(H>5)this.fq(G,-W*.5,y1-Math.min(2.2,H*.26),W*.5,y1-.35,W+.02,L.shutter,S.tc,.8,F_NOSNOW,2,0,true)}}
  const V=W*.86;for(const n of[[F.nx,F.nz],[-F.nx,-F.nz],[F.tx,F.tz],[-F.tx,-F.tz]]){const G={x,z,nx:n[0],nz:n[1],tx:n[1],tz:-n[0]},a=this.fpt(G,-V,V),b=this.fpt(G,V,V),h=top-y1-.1,k=Math.hypot(h,V);this.q4(S.rl,S.rc,[n[0]*h/k,V/k,n[1]*h/k],[a[0],y1+.1,a[1],b[0],y1+.1,b[1],x,top,z,x,top,z],[0,0,V,0,V/2,h/2.3,V/2,h/2.3],1,F_ROOF)}}
 posts(q){const S=this.S,F=this.side(q,0,Math.min(.9,q.w*.2),Math.min(1.2,q.l*.12)),wd=q.w-2*Math.min(.9,q.w*.2),n=Math.max(2,Math.round(F.len/6)+1);if(this.lod>1)return
  for(let i=0;i<n;i++)for(const w of[0,-wd]){const u=F.len*i/(n-1),p=this.fpt(F,u,w),g=this.env.ground(p[0],p[1]),s=q.l>9?.16:.07;this.bx(F,u-s,g-.2,w-s,u+s,(q.t=='flat'?q.r-.4:q.e+.1),w+s,L.trim,S.tc,'flrk',[.75,1])}}

 // ------------------------------------------------------------ walls
 wall(q,F,Fs){const S=this.S,b=this.b,lod=this.lod,len=F.len,c=b.c,nv0=this.B.nv;F.ff=q.ff;F.sh=q.sh;if(len<.3)return
  const gm=F.g(len/2),g0=F.g(.1),g1=F.g(len-.1),gmax=Math.max(gm,g0,g1),gmin=Math.min(gm,g0,g1)
  F.role=F.dot>.72?'front':F.dot<-.72?'back':'side'
  if(F.k===S.fk&&q===S.fq||F.role=='front'&&!S.anchor){const p=this.fpt(F,len/2,0);S.anchor=[p[0],p[1],F.nx,F.nz,len,q.ff+(S.st&&FAC[S.st]&&(S.st=='bays'||S.st=='mbays')?1.5:0),F.k>1?Math.max(q.eave,q.ff+3.6):F.top(len/2),this.env.ground(...this.fpt(F,len/2,5))]}
  // visible part of the wall: which stretches are covered by neighbours
  const cvs=u=>{const o=this.fpt(F,u,.24);return this.solidW(o[0],o[1],q,0)},iv=this.covers(q,F),cvw=u=>{let h=-Infinity;for(const c of iv)if(u>c.a&&u<c.b)h=Math.max(h,this.hides(q,F,c.o,u));return h},cov=F.cov=u=>this.covAt(q,F,u)
  // sill of siding
  let sill=q.ff-.22;const lowDrop=q.ff-gm;let level0=null
  if(q.up_)sill=q.base-.35
  else if(q.garage&&!q.garage.under){sill=q.ff+.12}
  else if(c=='barn')sill=Math.max(q.ff+.2,gmax+.15)
  else if(c=='shed')sill=q.ff-.12
  else if(c=='industrial'||c=='school'||c=='commercial')sill=q.ff+(c=='industrial'?.0:-.02)
  else if(S.split&&(q===this.main||lowDrop>1.2)){level0=q.ff-2.62;sill=Math.max(gmax+.18,level0+.1)}
  else if(lowDrop>2.0){level0=q.ff-2.62;sill=Math.max(gmax+.15,level0-.1)}
  if(q.garage&&q.garage.under&&q.garage.k==F.k)F.under=true
  F.sill=sill;F.level0=level0;F.gmin=gmin
  // materials: raised ranch lower front
  let ml=S.wl,mc=S.wc,lower=null;if(S.split&&S.lf&&F.role=='front'&&level0!=null)lower=[S.lf,q.ff-.18];F.low=!!lower
  // -- columns
  const br=F.br.slice(),av=[];if(lod<1)for(const o of F.nb||[])if(o!==q&&o.t!='poly')for(const[s,t]of[[1,1],[1,-1],[-1,1],[-1,-1]]){const p=this.rp(o,s*(o.l/2-S.ir),t*(o.w/2-S.ih),0),dx=p[0]-F.x,dz=p[2]-F.z,u=dx*F.tx+dz*F.tz,w=dx*F.nx+dz*F.nz;if(u>.3&&u<len-.3&&Math.abs(w)<Math.max(o.l,o.w)){const a=cov(u-.25)>-1e8,d=cov(u+.25)>-1e8;if(a!=d){br.push(u);av.push(u);if(lod<1)br.push(a?u+.6:u-.6)}}}
  for(const c of iv){br.push(c.a,c.b);const a=Math.max(0,c.a),b=Math.min(len,c.b),f=u=>{const o=this.fpt(F,u,.04);return wallAt(c.o,o[0],o[1],.1)-.07-F.top(u)};let u0=a+.01,f0=f(u0);for(let i=1;i<=10;i++){const u1=a+(b-a-.02)*i/10+.01,f1=f(u1);if(f0*f1<0&&f0>-1e8&&f1>-1e8)br.push(u0+(u1-u0)*f0/(f0-f1));u0=u1;f0=f1}}
  if(lod<1){if(cov(-.25)>sill){av.push(0);br.push(.6)}if(cov(len+.25)>sill){av.push(len);br.push(len-.6)}
   const sl=Math.abs(g1-g0)+Math.abs(2*gm-g0-g1);if(sl>.15)for(let u=2.5;u<len-1;u+=2.5)br.push(u)}
  else if(lod==1&&Math.abs(2*gm-g0-g1)>.3)br.push(len/2)
  if(S.fac&&q.t!='poly'&&this.P.some(o=>o.t=='poly')){cov(0);if((F.nb||[]).some(o=>o.t=='poly')){let w=null;for(let u=.05;u<len;u+=.25){const c=cvs(u)>sill+.6;if(w!=null&&c!=w)br.push(u-.125);w=c}}}
  br.sort((a,d)=>a-d);const cu=[0];for(const u of br)if(u>cu[cu.length-1]+.02&&u<=len)cu.push(u);cu[cu.length-1]=len
  const aoc=u=>{let k=1;for(const a of av)k=Math.min(k,.58+.42*clamp(Math.abs(u-a)/.6,0,1));return k}
  const ea=q.t=='flat'?1:F.k<2||q.t=='hip'?.55:.72,nx=[F.nx,0,F.nz]
  const strip=(l,col,ua,ub,ya,yb,Aa,Ab,w,fl)=>{// ya,yb arrays of levels
   const pa=this.fpt(F,ua,w),pb=this.fpt(F,ub,w),su=SU[l],sv=SV[l],B=this.B,b0=b.y,uo=F.k*1.37,b0i=B.nv
   for(let i=0;i<ya.length;i++){B.v(pa[0],ya[i],pa[1],F.nx,0,F.nz,0,ua*su+uo,(ya[i]-b0)*sv,col,Aa[i],l,fl,0);B.v(pb[0],yb[i],pb[1],F.nx,0,F.nz,0,ub*su+uo,(yb[i]-b0)*sv,col,Ab[i],l,fl,0)}
   for(let i=0;i<ya.length-1;i++){const a=b0i+i*2;if(ya[i+1]-ya[i]<.002&&yb[i+1]-yb[i]<.002)continue;B.tri(a,a+1,a+3);B.tri(a,a+3,a+2)}}
  for(let i=0;i<cu.length-1;i++){const ua=cu[i],ub=cu[i+1],um=(ua+ub)/2,ta=F.top(ua),tb=F.top(ub),cv=cvw(um);if(cv>=Math.max(ta,tb)-.05)continue
   const ka=lod<1?aoc(ua):1,kb=lod<1?aoc(ub):1,ga=F.g(ua),gb=F.g(ub),c2=cvs(um),hid=c2>sill+.6
   if(c2>sill+.9&&Math.max(ta,tb)-c2<.5){if(c2<Math.min(ta,tb))strip(S.rl,S.rc,ua,ub,[c2-.5,ta],[c2-.5,tb],[.8,.9],[.8,.9],0,F_NOSNOW);continue}
   if(!q.up_){const fa=Math.min(ga,sill),fb=Math.min(gb,sill);
    if(lod<1)strip(S.fl,S.fc,ua,ub,[fa-.4,Math.min(ga+.35,sill),sill],[fb-.4,Math.min(gb+.35,sill),sill],[.45*ka,.85*ka,.8*ka],[.45*kb,.85*kb,.8*kb],-.025,F_GRIME)
    else if(lod==1||sill-gmin>.9)strip(S.fl,S.fc,ua,ub,[fa-.4,sill],[fb-.4,sill],[.6,.9],[.6,.9],-.02,F_GRIME)}
   const ya0=Math.min(sill,ta-.02),yb0=Math.min(sill,tb-.02)
   if(lower){const y=Math.min(lower[1],ta,tb),l=L[lower[0]];strip(l,lower[0]=='brick'?S.bc:tint('stone','#85806f'),ua,ub,[sill,y],[sill,y],[.85*ka,.8*ka],[.85*kb,.8*kb],0,F_GRIME)
    strip(ml,mc,ua,ub,[y,y+.5,ta-.5,ta],[y,y+.5,tb-.5,tb],[ka,ka,ka,ea*ka],[kb,kb,kb,ea*kb],.0,F_GRIME)}
   else if(lod<1){const ma=Math.max(ya0,ta-.55),mb=Math.max(yb0,tb-.55),na=Math.min(ya0+.5,ma),nb=Math.min(yb0+.5,mb);strip(ml,mc,ua,ub,[ya0,na,ma,ta],[yb0,nb,mb,tb],[.88*ka,ka,ka,ea*ka],[.88*kb,kb,kb,ea*kb],0,F_GRIME)}
   else strip(ml,mc,ua,ub,[ya0,ta],[yb0,tb],[1,.9],[1,.9],0,F_GRIME)}
  if(lod<1)this.trimWall(q,F,cov)
  if(lod<2){this.openings(q,F,Fs);if(lod<1&&this.dress)this.dress(q,F);if(this.climb)this.climb(q,F,nv0)}
  else this.farOpenings(q,F)}
 trimWall(q,F,cov){const S=this.S,len=F.len,c=this.b.c,t=L.trim;if(S.wall=='brick'||S.wall=='stone'||c=='industrial'||c=='school'||S.wall=='stucco'||S.wall=='ribmetal')return
  const cb=S.wall=='batten'||S.wall=='shake'&&S.k1<.5||c=='shed'?.09:.115,sill=F.sill
  // corner boards: only at free corners
  for(const e of[0,1]){const u=e?len:0,o=e?.3:-.3;const p=this.fpt(F,u+o,-.3),p2=this.fpt(F,u-o*.5,q.ih+.12);if(this.solid(p[0],p[1],q,0)>sill+1||this.solid(p2[0],p2[1],q,0)>sill+1)continue
   const y1=F.top(clamp(u-(e?cb:-cb)*(F.k>1?0:1),0,len))-.03;this.bx(F,e?len-cb:-.022,sill-.02,0,e?len+.022:cb,y1,.022,t,S.tc,e?'flr':'flr',[.9,.6])}
  // free stretches for the horizontal boards
  const seg=[];let a=null;const N=Math.max(4,Math.ceil(len/.5));for(let i=0;i<=N;i++){const u=len*i/N,f=cov(clamp(u,.05,len-.05))<F.top(u)-.35;if(f&&a==null)a=u;if((!f||i==N)&&a!=null){if(u-a>.4)seg.push([a,u]);a=null}}
  if(F.k<2&&q.t!='flat')for(const[u0,u1]of seg){const y=F.top(len/2)-Math.max(0,.17+.04-(q.ih*Math.min(1.5,(q.r-q.e)/(q.w/2)))),h=S.old?.24:.16;const yt=(q.t=='shed'&&(F.k?-1:1)!=(q.ro<0?1:-1)?F.top(len/2)+.1:q.e)-.17;this.bx(F,u0,yt-h,0,u1,yt+.02,.026,t,S.tc,'fb',.62);if(S.old)this.bx(F,u0,yt-.05,0,u1,yt+.02,.07,t,S.tc,'fb',.7)}
  // sill board
  if(!F.low&&c!='barn'&&c!='shed'&&this.S.wall!='batten'&&(S.old||S.k4<.4))for(const[u0,u1]of seg)if(cov((u0+u1)/2)<sill)this.bx(F,u0,sill-.03,0,u1,sill+.13,.024,t,S.tc,'ftb',.85)
  // rake frieze on gable ends
  if(F.k>1&&(q.t=='gable'||q.t=='gambrel'||q.t=='shed')&&!q.ab[F.k==2?1:0]){const B=F.br.slice().sort((x,y)=>x-y),h=S.old?.2:.13;for(let i=0;i<B.length-1;i++){const u0=B[i],u1=B[i+1];if(u1-u0<.05)continue;const y0=F.top(u0)-.08,y1=F.top(u1)-.08;const a=this.fpt(F,u0,.024),b=this.fpt(F,u1,.024);this.q4(t,S.tc,[F.nx,0,F.nz],[a[0],y0-h,a[1],b[0],y1-h,b[1],b[0],y1,b[1],a[0],y0,a[1]],[0,0,0,(u1-u0)*.4,.3,(u1-u0)*.4,.3,0],.72)}
   // eave return ends (boxed soffit side view)
   if(q.t=='gable'&&q.ih>.15)for(const e of[0,1]){const u=e?len:0,sg=e?1:-1,w=q.ir;const ye=q.e;{const z=this.fpt(F,u+sg*(q.ih+.12),-.1);if(this.solid(z[0],z[1],q,0)>ye-.4)continue}const p=(uu,y)=>{const z=this.fpt(F,uu,w-.012);return[z[0],y,z[1]]};const o=u+sg*q.ih,i2=u-sg*(S.old?.35:.02),sl=(F.top(clamp(i2,0,len))+.07);const P=e?[p(i2,ye-.17),p(o,ye-.17),p(o,ye),p(i2,sl)]:[p(o,ye-.17),p(i2,ye-.17),p(i2,sl),p(o,ye)];this.q4(t,S.tc,[F.nx,0,F.nz],P.flat(),[0,0,.5,0,.5,.1,0,.1],.8);if(S.old){// Greek-revival style return underside
      this.bx(F,Math.min(o,i2),ye-.19,0,Math.max(o,i2),ye-.17,w,t,S.tc,'fb',.7)}}}}
 farOpenings(q,F){const S=this.S;if(S.st)return this.facWall(q,F);if(!S.res&&this.b.c!='commercial'&&this.b.c!='school'&&this.b.c!='civic')return;if(F.len<4||q.garage&&F.k!=q.garage.k)return
  // far blocks: one dark quad per window pair keeps the facade from going blank
  const n=Math.max(1,Math.round(F.len/2.8));for(let f=0;f<q.nf;f++)for(let i=0;i<n;i++){const u=F.len*(i+.5)/n,y=q.ff+f*q.sh+.75;if(y+1.3>F.top(u)-.1||F.cov(u)>y)continue;this.fq(F,u-.42,y,u+.42,y+1.3,.02,L.w11,S.sash,1,F_NOSNOW,3,(i*37+f*91+F.k*13)&255,true)}}

 // ------------------------------------------------------------ openings
 fits(F,u0,v0,u1,v1,gr=.12){const o=F.occ;if(u0<.12||u1>F.len-.12)return false;for(const x of o)if(u0<x[1]&&u1>x[0]&&v0<x[3]&&v1>x[2])return false
  for(const u of[u0-.12,(u0+u1)/2,u1+.12]){if(v1+.1>F.top(clamp(u,0,F.len)))return false;if(F.cov(u)>v0-.12)return false;if(gr!=null&&F.g(u)>v0-gr)return false}return true}
 occ(F,u0,v0,u1,v1){F.occ.push([u0,u1,v0,v1])}
 /** window centred at u with sill v0. returns true when placed */
 win(F,u,v0,k,w,h,opt={}){const S=this.S,sh=opt.shut&&S.sc&&w<1.25,sw=sh?Math.min(.4,w*.45):0,m=.12+(opt.tight?0:.04);const lay=L[k]
  if(!this.fits(F,u-w/2-m,v0-.08,u+w/2+m,v0+h+.13,opt.gr))return false
  F.nw=(F.nw||0)+1;this.occ(F,u-w/2-m-sw,v0-.1,u+w/2+m+sw,v0+h+.16)
  const c=opt.c||(lay==L.wrib?S.rib:S.sash),sd=opt.seed??this.seed(),tc=opt.tc||S.tc,lod=this.lod,br=S.wall=='brick'||S.wall=='stone'||S.wall=='stucco'||opt.br
  if(lod>0){if(!opt.bare)this.fq(F,u-w/2-.1,v0-.07,u+w/2+.1,v0+h+.12,.02,L.trim,tc,.95,F_NOSNOW,2)
   if(this.bw&&this.bw(F,u,v0))this.fq(F,u-w/2-.08,v0-.04,u+w/2+.08,v0+h+.04,.05,L.deck,tint('deck',S.pc),.9,F_NOSNOW,4);else this.fq(F,u-w/2,v0,u+w/2,v0+h,.03,lay,c,1,F_NOSNOW,4,sd,true)
   if(sh)for(const s of[-1,1])this.fq(F,u+s*(w/2+.1+sw/2)-sw/2,v0-.03,u+s*(w/2+.1+sw/2)+sw/2,v0+h+.05,.02,L.shutter,S.sc,1,F_NOSNOW,3,0,true);return true}
  this.fq(F,u-w/2,v0,u+w/2,v0+h,.010,lay,c,[1,1,.78,.78],F_NOSNOW|(this.whole&&!this.whole(v0)?F_BROKEN:0),1,sd,true)
  if(!opt.bare&&br){const t=L.trim,a=.05,d=.03,bk=S.wall=='brick',lt=bk?tint('granite',S.k1<.55?'#b3ada0':'#8d6a58'):tint('granite','#a9a59b');this.bx(F,u-w/2-a,v0-.01,0,u-w/2,v0+h,d,t,tc,'flr');this.bx(F,u+w/2,v0-.01,0,u+w/2+a,v0+h,d,t,tc,'flr');this.bx(F,u-w/2-a,v0+h,0,u+w/2+a,v0+h+a,d,t,tc,'flrtb',.9)
   this.bx(F,u-w/2-a-.13,v0+h+a,0,u+w/2+a+.13,v0+h+a+(opt.tight?.12:.19),.026,L.granite,lt,'flrtb',[.82,1]);this.bx(F,u-w/2-a-.07,v0-.10,0,u+w/2+a+.07,v0-.005,.105,L.granite,lt,'flrtb',[.8,1])}
  else if(!opt.bare){const t=L.trim,a=.10,d=.046;this.bx(F,u-w/2-a-.004,v0-.01,0,u-w/2-a+.022,v0+h+.02,d+.016,t,tc,'flr');this.bx(F,u+w/2+a-.022,v0-.01,0,u+w/2+a+.004,v0+h+.02,d+.016,t,tc,'flr');this.bx(F,u-w/2-a,v0-.01,0,u-w/2,v0+h,d,t,tc,'flr');this.bx(F,u+w/2,v0-.01,0,u+w/2+a,v0+h,d,t,tc,'flr')
   this.bx(F,u-w/2-a-.012,v0+h,0,u+w/2+a+.012,v0+h+.115,d+.014,t,tc,'flrtb',.92);this.bx(F,u-w/2-a-.035,v0+h+.115,0,u+w/2+a+.035,v0+h+(S.old||opt.cap?.15:.137),S.old||opt.cap?.095:.075,t,tc,'flrtb')
   this.bx(F,u-w/2-a-.035,v0-.05,0,u+w/2+a+.035,v0-.008,.105,t,tc,'flrtb');this.bx(F,u-w/2-a,v0-.125,0,u+w/2+a,v0-.05,.03,t,tc,'flrb',[.7,.8])}
  if(sh)for(const s of[-1,1]){const x=u+s*(w/2+.1+sw/2);if(this.shutX&&this.shutX(F,x,v0-.04,sw,h+.10))continue;this.bx(F,x-sw/2,v0-.04,0,x+sw/2,v0+h+.06,.03,L.trim,S.sc.map(v=>v*.95),'lrtb',.9);this.fq(F,x-sw/2,v0-.04,x+sw/2,v0+h+.06,.031,L.shutter,S.sc,1,F_NOSNOW,1,0,true)}
  if(this.winX)this.winX(F,u,v0,w,h)
  return true}
 pku(q,F){const b=F.k==2?q.w/2-q.ins[0]:q.w/2-q.ins[1];return q.t=='gable'?(F.k==2?b-q.ro*q.w:b+q.ro*q.w):b}
 vent(F,u,v,w,h){const S=this.S;if(!this.fits(F,u-w/2-.05,v-.05,u+w/2+.05,v+h+.05))return;const c=S.lum<.45&&S.k2<.5?S.wc:S.tc;if(this.lod<1)this.bx(F,u-w/2-.06,v-.06,0,u+w/2+.06,v+h+.06,.025,L.trim,c,'flrtb');this.fq(F,u-w/2,v,u+w/2,v+h,.03,L.shutter,c,.8,F_NOSNOW,2,0,true)}
 /** entry door with surround and steps. fy = floor */
 door(F,u,fy,o={}){const S=this.S,lod=this.lod,w=o.w||.93,h=2.05,t=L.trim,lay=o.l??S.dl,c=o.c||S.dc,sl=o.side||0,tot=w+sl*2*.38
  if(!this.fits(F,u-tot/2-.2,fy,u+tot/2+.2,fy+h+.25,null))return false
  this.occ(F,u-tot/2-.24,fy-.1,u+tot/2+.24,fy+h+.45);const T=S.tc,fl=S.k3<.5
  if(lod>0){this.fq(F,u-tot/2-.13,fy-.02,u+tot/2+.13,fy+h+.16,.02,t,T,.95,F_NOSNOW,2);this.fq(F,u-w/2,fy,u+w/2,fy+h,.03,lay,c,1,F_NOSNOW,4,o.seed||0,true,fl)
   if(sl)for(const s of[-1,1])this.fq(F,u+s*(w/2+.2)-.13,fy+.5,u+s*(w/2+.2)+.13,fy+h-.1,.03,L.wpic,S.sash,1,F_NOSNOW,4,90,true)}
  else{this.fq(F,u-w/2,fy,u+w/2,fy+h,.012,lay,c,[1,1,.75,.75],F_NOSNOW,1,this.seed(),true,fl)
   if(sl)for(const s of[-1,1]){const x=u+s*(w/2+.21);this.bx(F,x-.2,fy,0,x+.2,fy+h,.008,t,T,'f');this.fq(F,x-.14,fy+.5,x+.14,fy+h-.04,.012,L.wpic,S.sash,.95,F_NOSNOW,1,77,true);this.bx(F,u+s*(w/2+.03)-.03,fy,0,u+s*(w/2+.03)+.03,fy+h,.04,t,T,'flr')}
   const e=tot/2,style=o.style||'plain',pw=style=='plain'?.10:.17,d=style=='plain'?.036:.075
   for(const s of[-1,1]){const a=s<0?-e-pw:e;this.bx(F,u+a,fy-.02,0,u+a+pw,fy+h+.02,d,t,T,'flr');if(style!='plain'){this.bx(F,u+a-.02,fy-.02,0,u+a+pw+.02,fy+.2,d+.02,t,T,'flrt');this.bx(F,u+a-.02,fy+h-.1,0,u+a+pw+.02,fy+h+.02,d+.02,t,T,'flrtb')}}
   if(style=='plain')this.bx(F,u-e-pw-.01,fy+h,0,u+e+pw+.01,fy+h+.13,d+.015,t,T,'flrtb')
   else{const y=fy+h+.02,W=e+pw+.03;this.bx(F,u-W,y,0,u+W,y+.24,d+.01,t,T,'flrb');this.bx(F,u-W-.05,y+.24,0,u+W+.05,y+.31,d+.09,t,T,'flrtb')
    if(style=='pediment'){const y2=y+.31,H=W*.42,p=(uu,v,ww)=>{const z=this.fpt(F,uu,ww);return[z[0],v,z[1]]},n=[F.nx,0,F.nz],d2=d+.03;this.q4(t,T,n,[...p(u-W,y2,d2),...p(u+W,y2,d2),...p(u,y2+H,d2),...p(u,y2+H,d2)],[0,0,1,0,.5,.3,.5,.3],.9)
     for(const s of[-1,1]){const a=[u+s*(W+.06),y2-.01],b=[u,y2+H+.05],A=s>0?a:b,B=s>0?b:a,m=[-(B[1]-A[1]),B[0]-A[0]],k=-Math.hypot(...m);const nn=[F.tx*m[0]/k,m[1]/k,F.tz*m[0]/k];this.q4(t,T,nn,[...p(A[0],A[1],d+.1),...p(B[0],B[1],d+.1),...p(B[0],B[1],0),...p(A[0],A[1],0)],[0,0,1,0,1,.1,0,.1],1);this.q4(t,T,n,[...p(B[0],B[1]-.07,d+.1),...p(A[0],A[1]-.07,d+.1),...p(A[0],A[1],d+.1),...p(B[0],B[1],d+.1)],[0,0,1,0,1,.03,0,.03],1)}}}
   if(!o.nolamp){const x=u+(fl?-1:1)*(e+pw+.22),y=fy+1.72;this.bx(F,x-.05,y,.03,x+.05,y+.2,.13,L.trim,tint('trim','#2a2a28'),'flrtb',1,F_LAMP);this.bx(F,x-.06,y+.2,.02,x+.06,y+.23,.14,L.trim,tint('trim','#1d1d1c'),'flrtb')}}
  if(lod<1&&this.doorX)this.doorX(F,u,fy,w,h)
  if(!o.nosteps)this.steps(F,u,fy-.04,Math.max(tot+.5,1.5),o)
  return true}
 steps(F,u,y,w,o={}){const S=this.S,p=this.fpt(F,u,1.9),g=this.env.ground(p[0],p[1]),rise=y-g;const D=o.D??(S.old?.75:1.15);if(rise<.06||rise>3.2)return;const n=Math.max(0,Math.ceil(rise/.19)-1),mat=o.wood?'deck':S.old?'granite':S.k4<.45?'concrete':S.k4<.75?'brick':'granite',l=L[mat],c=mat=='deck'?S.dkc:mat=='brick'?S.bc:mat=='concrete'?tint('concrete','#a7a49b'):tint('granite','#9b9890'),gg=g-.45,h=rise/(n+1)
  const top=mat=='brick'?[L.granite,tint('granite','#8f8c84')]:[l,c]
  this.bx(F,u-w/2,gg,0,u+w/2,y-.05,D,l,c,'flr',[.6,1]);this.bx(F,u-w/2-.02,y-.05,0,u+w/2+.02,y,D+.02,top[0],top[1],'flrt',1)
  const sw=Math.min(w,1.5);for(let i=1;i<=n;i++){const yy=y-h*i;this.bx(F,u-sw/2,gg,D,u+sw/2,yy,D+.29*i,l,c,this.lod?'flrt':'flrt',[.65,1])}
  if(this.lod<1&&(rise>.65||(S.k2<.25&&rise>.3))&&!o.norail){const D2=D+.29*n,c2=S.rail,t=L.trim,H=.9;for(const s of[-1,1]){const x=u+s*(sw/2-.05);this.rod(F,x,y+H,.04,x,y+H,D-.05,.022,c2);this.rod(F,x,y+H,D-.05,x,g+H,D2+.05,.022,c2);this.rod(F,x,y,D-.05,x,y+H,D-.05,.022,c2);this.rod(F,x,g-.1,D2+.05,x,g+H,D2+.05,.022,c2)
    const m=Math.max(2,Math.round(D2/.14));for(let i=1;i<m;i++){const ww=D2*i/m,yb=ww<D?y:y-(y-g)*(ww-D)/(D2-D+.05),yt=yb+H;this.bx(F,x-.008,yb,ww-.008,x+.008,yt,ww+.008,t,c2,'flr')}}}}
 rod(F,u0,v0,w0,u1,v1,w1,r,c){// square bar between two points in frame coordinates (either vertical, or lying in a u=const / w=const plane)
  const t=L.trim;if(Math.abs(u0-u1)+Math.abs(w0-w1)<.01)return this.bx(F,u0-r,Math.min(v0,v1),w0-r,u0+r,Math.max(v0,v1),w0+r,t,c,'flrk')
  const P=(u,v,w)=>{const z=this.fpt(F,u,w);return[z[0],v,z[1]]},du=u1-u0,dw=w1-w0,m=Math.hypot(du,dw),pu=dw/m*r,pw=-du/m*r,A=(a,b)=>P(u0+pu*a,v0+r*b,w0+pw*a),B=(a,b)=>P(u1+pu*a,v1+r*b,w1+pw*a)
  const N=(a,b)=>{const x=F.tx*pu/r*a+F.nx*pw/r*a,z=F.tz*pu/r*a+F.nz*pw/r*a;return[x,b,z]},uv=[0,0,.1,0,.1,m*.4,0,m*.4]
  this.q4(t,c,N(1,0),[...A(1,-1),...A(1,1),...B(1,1),...B(1,-1)],uv,1);this.q4(t,c,N(-1,0),[...A(-1,1),...A(-1,-1),...B(-1,-1),...B(-1,1)],uv,1);this.q4(t,c,[0,1,0],[...A(1,1),...A(-1,1),...B(-1,1),...B(1,1)],uv,1);this.q4(t,c,[0,-1,0],[...A(-1,-1),...A(1,-1),...B(1,-1),...B(-1,-1)],uv,.6)}
 garageDoors(q,F){const S=this.S,len=F.len,fy=F.under?Math.max(F.g(len*.3),F.g(len*.7))+.05:q.ff,room=(F.under?q.ff-.35:q.eave)-fy,free=[];let a=null
  const N=Math.ceil(len/.25);for(let i=0;i<=N;i++){const u=len*i/N,f=F.cov(clamp(u,.1,len-.1))<fy+.5;if(f&&a==null)a=u;if((!f||i==N)&&a!=null){free.push([a,u]);a=null}}
  free.sort((x,y)=>y[1]-y[0]-x[1]+x[0]);if(!free.length)return;const[f0,f1]=free[0],W=f1-f0;const h=clamp(room-.35,1.95,this.b.c=='garage'&&room>3.4?2.6:2.14);if(W<2.7)return
  let ds=[];const sg=2.6;const n=Math.floor((W-.3)/3.0),gn=q.garage&&q.garage.n
  if(gn){const gd=this.b.gd,u=(gd[0]-F.x)*F.tx+(gd[1]-F.z)*F.tz;let m=Math.min(gn,Math.max(1,Math.floor((W-.1)/2.85)));const p=Math.min(3.05,(W-.2)/m),half=m*p/2,c0=clamp(u,f0+half+.08,Math.max(f0+half+.08,f1-half-.08));if(m==2&&S.k0<.42)ds=[[c0,4.88]];else for(let i=0;i<m;i++)ds.push([c0+(i-(m-1)/2)*p,sg]);if(F.under)for(const d of ds)if(Math.abs(F.g(d[0]-1.3)-F.g(d[0]+1.3))>1.1)return}
  else  if(F.under){const lowL=F.g(f0+1.8)<F.g(f1-1.8);ds=W>7.5&&Math.abs(F.g(f0+1.8)-F.g(f0+4.8))<.5?[[1.75,sg],[4.85,sg]]:[[1.8,sg]];ds=ds.map(d=>[lowL?f0+d[0]:f1-d[0],sg]);}
  else if(W<5.3)ds=[[(f0+f1)/2,sg]]
  else if(W<8.6)ds=S.k0<.45?[[(f0+f1)/2,4.88]]:[[f0+W*.27,sg],[f0+W*.73,sg]]
  else{const m=Math.min(4,n);for(let i=0;i<m;i++)ds.push([f0+W*(i+.5)/m,sg])}
  let y=fy;if(F.under){y=-1e9;for(const[u]of ds)y=Math.max(y,(F.g(u-1)+F.g(u+1))/2+.05);if(this.b.gd)y=clamp(this.b.gd[4]+.05,y-.7,y+.1)}
  for(const[u,w]of ds)this.gdoor(F,u,y,w,Math.min(h,(F.under?q.ff-.3:1e9)-y))}
 gdoor(F,u,fy,w,h,lay=this.S.gl,c=this.S.gc){const S=this.S,lod=this.lod;if(!this.fits(F,u-w/2-.12,fy-.02,u+w/2+.12,fy+h+.1,null))return false;this.occ(F,u-w/2-.25,fy-.1,u+w/2+.25,fy+h+.3)
  const wide=w>3.6,un=wide?2:1;if(lod>0)this.fq(F,u-w/2-.12,fy-.05,u+w/2+.12,fy+h+.12,.02,L.trim,S.tc,1,F_NOSNOW,2)
  for(let i=0;i<un;i++){const a=u-w/2+w*i/un,b=a+w/un;this.fq(F,a,fy,b,fy+h,lod?.03:.008,lay,c,[.92,.92,.7,.7],F_NOSNOW,lod?4:2,this.seed(),true)}
  if(lod<1){(F.sheets||=[]).push([u,fy,w,h,.022]);const t=L.trim,T=S.tc;this.bx(F,u-w/2-.14,fy-.05,0,u-w/2,fy+h,.05,t,T,'flr');this.bx(F,u+w/2,fy-.05,0,u+w/2+.14,fy+h,.05,t,T,'flr');this.bx(F,u-w/2-.15,fy+h,0,u+w/2+.15,fy+h+.17,.06,t,T,'flrtb')
   this.bx(F,u-w/2-.05,fy-.35,0,u+w/2+.05,fy-.01,.32,L.concrete,tint('concrete','#9d9a92'),'flrt',[.7,.9])}
  return true}

 openings(q,F,Fs){const S=this.S,b=this.b,c=b.c,len=F.len,main=q===this.main,lod=this.lod
  // attached porch/deck roofs block a band
  for(const p of this.po){const dx=p.x-F.x,dz=p.z-F.z,u=dx*F.tx+dz*F.tz,w=dx*F.nx+dz*F.nz;const e=(Math.abs(p.ca*F.tx+p.sa*F.tz)*p.l+Math.abs(-p.sa*F.tx+p.ca*F.tz)*p.w)/2,d=(Math.abs(p.ca*F.nx+p.sa*F.nz)*p.l+Math.abs(-p.sa*F.nx+p.ca*F.nz)*p.w)/2
   if(w<-.5||w-d>1.2||u+e<0||u-e>len)continue;(F.po=F.po||[]).push({p,u0:u-e,u1:u+e});if(p.k=='deck')this.occ(F,u-e,p.y-.4,u+e,p.y-.01);else this.occ(F,u-e,p.y-.45,u+e,p.y+.18)}
  for(const o of this.P)if((o.pent||o.op)&&o!==q){const p=this.fpt(F,len/2,.15);let u0=1e9,u1=-1e9;for(let i=0;i<=16;i++){const u=len*i/16,p=this.fpt(F,u,q.ih+.05),v=roofAt(o,p[0],p[1],0);if(v>-1e8){u0=Math.min(u0,u);u1=Math.max(u1,u);o.top=v}}if(u1>=u0)this.occ(F,u0-.4,o.e-.3,u1+.4,Math.max(o.top||0,Math.min(o.r,o.e+.9))+.12)}
  if(q.garage&&q.garage.k==F.k){if(q.garage.under)F.under=true;this.garageDoors(q,F)}
  if(c=='canopy')return
  if(c=='greenhouse')return this.glassWall(q,F)
  if(c=='barn')return this.barnWall(q,F)
  if(c=='shed')return this.shedWall(q,F)
  if(c=='industrial')return this.indWall(q,F)
  if(S.st)return this.facWall(q,F)
  if(c=='school'||c=='commercial'||c=='civic'&&S.wall=='brick')return this.comWall(q,F)
  if(c=='church')return this.churchWall(q,F)
  if(q.garage&&!q.garage.under){return this.garageSide(q,F)}
  if(c=='garage')return this.garageSide(q,F)
  if(q.up_)return this.upWin(q,F)
  const ff=q.ff,hd=Math.min(2.06,q.sh-(S.old?.26:.32))
  const small=len<3.2
  if(c=='apartment'||(b.p.length&&S.res&&q.nf>=3&&len>14))return this.gridWall(q,F,q.ff,q.nf,q.sh,3.1)
  if(q===S.fq&&F.k===S.fk)this.frontWall(q,F,hd)
  else if((F.role=='back'||F.role=='front'&&len>9)&&len>4)this.backWall(q,F,hd)
  else this.sideWall(q,F,hd)
  if(!F.nw&&F.cov(len/2)>ff+.8)this.upWin(q,F)
  this.lowerLevel(q,F);this.attic(q,F)}
 /** windows of a body that rises out of another roof (dormers and the like) */
 upWin(q,F){const S=this.S,len=F.len,n=Math.max(1,Math.round(len/2.2)),T=u=>F.top(clamp(u,0,len));if(len<.95||S.b_c)return;for(let i=0;i<n;i++){const u=len*(i+.5)/n,lo=Math.max(F.cov(u),F.cov(clamp(u-.4,0,len)),F.cov(clamp(u+.4,0,len)),q.ff);const w=Math.min(S.ww,len-.42),h=Math.min(1.3,Math.min(T(u-w/2-.1),T(u+w/2+.1))-lo-.46);if(h>.42)this.win(F,u,lo+.28,h<.6?'wslide':S.w=='wcase'?'w11':S.w,w,h,{shut:false,tight:true,gr:null})}}
 /** longest stretch of a wall not covered at elevation y: [start,length] */
 free(F,y){const N=Math.max(4,Math.ceil(F.len/.4));let a=null,b=[0,0];for(let i=0;i<=N;i++){const u=F.len*i/N,f=F.cov(clamp(u,.05,F.len-.05))<y;if(f&&a==null)a=u;if((!f||i==N)&&a!=null){if(u-a>b[1])b=[a,u-a];a=null}}return b}
 fl(q,i){return i==0?q.ff:q.ff+q.sh*i}
 std(F,u,floor,hd,o={}){const S=this.S,sc=o.sc||1,w=S.ww*(o.ws||1),h=Math.min(S.wh*sc,hd-.55);return this.win(F,u,floor+hd-h,S.w,w,h,{shut:true,...o})}
 frontWall(q,F,hd){const S=this.S,[A0,len]=this.free(F,q.ff+.6),nf=q.nf,ff=q.ff,yr=S.yr;S.frontDone=true
  const gable=F.k>1&&(q.t=='gable'||q.t=='gambrel'),mir=S.k0<.5,U=u=>A0+(mir?len-u:u);if(len<2)return
  const po=(F.po||[]).find(p=>p.p.k!='deck'&&p.p.y>ff+1.7);const st=po?'plain':S.old?(S.k1<.5?'pediment':S.k1<.8?'entab':'plain'):yr=='colonial'||yr=='garrison'?(S.k1<.4?'pediment':S.k1<.62?'entab':'plain'):S.k1<.12?'pediment':'plain'
  const side=(yr=='colonial'||yr=='garrison'||yr=='cape'||S.old)&&S.k2<.35&&len>8?1:0,D={style:st,side,nosteps:!!po}
  const portico=!po&&!S.old&&st=='plain'&&S.k3<.22
  if(S.split&&!gable||S.split){// split entry: door between the levels
   const g=F.g(A0+len/2),fy=Math.max(g+.22,Math.min(ff-1.2,g+.5)),u=U(len*.46);this.door(F,u,fy,{style:'plain',side:S.k2<.6?1:0});
   const L1=[[.1,0],[.27,0],[.72,1]];for(const[f,big]of len>10?L1:[[.18,0],[.76,1]]){if(big&&S.k1<.75)this.win(F,U(len*f),ff+hd-1.32,'wcase',2.1,1.32,{});else this.std(F,U(len*f),ff,hd,{sc:.92})}
   if(len>11)this.std(F,U(len*.92),ff,hd,{sc:.92});return}
  if(gable&&len<9.5&&nf>=1){// gable front, side-hall plan
   const n=len>7?3:2;for(let f=0;f<nf;f++)for(let i=0;i<n;i++){const u=U(len*(i+.5)/n);if(f==0&&i==0)this.door(F,u,ff,D);else this.std(F,u,this.fl(q,f),hd)}return}
  if(yr=='contemporary'){const a=S.k1;this.door(F,U(len*.42),ff,{style:'plain',side:1});for(let f=0;f<nf;f++){const y=this.fl(q,f);this.win(F,U(len*(.18+.04*a)),y+hd-1.7,'wcase',2.3,1.7,{});this.win(F,U(len*.68),y+hd-1.25,'wcase',1.72,1.25,{});this.win(F,U(len*.88),y+hd-.8,'wpic',.8,.8,{})}return}
  if((yr=='ranch'||yr=='splitlevel'||(nf==1&&len>12.5&&yr!='cape'&&yr!='colonial'&&!S.old)||this.b.c=='mobile')&&nf==1){
   const m=this.b.c=='mobile';this.door(F,U(len*(m?.4:.47)),ff,{...D,style:'plain'});if(portico)this.portico(F,U(len*.47),ff)
   if(m){for(const f of[.1,.24,.58,.75,.91])this.std(F,U(len*f),ff,hd,{sc:.78,shut:S.k2<.4});return}
   if(S.k2<.7)this.win(F,U(len*.655),ff+hd-1.42,'wcase',Math.min(2.5,len*.17),1.42,{});else{this.std(F,U(len*.62),ff,hd);this.std(F,U(len*.72),ff,hd)}
   for(const f of len>13?[.07,.2,.33]:[.11,.3])this.std(F,U(len*f),ff,hd,{sc:.85});if(len>14)this.std(F,U(len*.88),ff,hd,{sc:.85});return}
  // centre-hall / cape: symmetric bays
  let n=len>=9.4?(nf==1&&len>15?Math.min(9,2*Math.round(len/5.6)+1):5):len>=7.2?(S.k4<.6?3:5):len>=5?3:2;if(len>15&&nf>1)n=7;if(len>9.4&&!S.old&&nf>1&&S.k4<.25)n=4
  const bay=Math.min(len/n,n==3?3.2:2.75),c0=A0+len/2
  for(let f=0;f<nf;f++)for(let i=f?-4:0;i<n+(f?4:0);i++){const j=i-(n-1)/2,u=c0+j*bay;if(f==0&&(n==4?i==(mir?1:2):n==2?i==0:j==0)){this.door(F,u,ff,D)&&portico&&this.portico(F,u,ff);continue}
   if(n==4&&i==(mir?1:2)&&S.k3<.3)continue;this.std(F,u,this.fl(q,f),hd,{tight:n>=5,sc:f?.95:1})}
  }
 portico(F,u,ff){const S=this.S,w=2.1,d=1.25,y=ff+2.42,t=L.trim,rise=.62;if(this.lod>1)return
  const q={x:0,z:0,l:d+.2,w,t:'gable',ro:0,e:y,r:y+rise,ab:[true,false],uo:.3,ih:.16,ir:.14};const p=this.fpt(F,u,(d+.2)/2-.02);q.x=p[0];q.z=p[1];q.a=Math.atan2(F.nz,F.nx);q.ca=F.nx;q.sa=F.nz
  const hl=q.l/2,hw=w/2;this.plane(q,[[-hl,hw,y],[hl,hw,y],[hl,0,y+rise],[-hl,0,y+rise]],S.rl,S.rc);this.plane(q,[[hl,-hw,y],[-hl,-hw,y],[-hl,0,y+rise],[hl,0,y+rise]],S.rl,S.rc)
  this.edge(q,[-hl,hw,y],[hl,hw,y],.0,.14);this.edge(q,[hl,-hw,y],[-hl,-hw,y],.0,.14);this.edge(q,[hl,hw,y],[hl,0,y+rise],.12,.14);this.edge(q,[hl,0,y+rise],[hl,-hw,y],.12,.14)
  this.bx(F,u-w/2+.12,y-.14,0,u+w/2-.12,y+.04,d,t,S.tc,'flrb',.8);const a=this.fpt(F,u-w/2+.12,d-.0),b=this.fpt(F,u+w/2-.12,d-.0),m=this.fpt(F,u,d-.0);this.q4(t,S.tc,[F.nx,0,F.nz],[a[0],y+.03,a[1],b[0],y+.03,b[1],m[0],y+rise-.05,m[1],m[0],y+rise-.05,m[1]],[0,0,1,0,.5,.3,.5,.3],.8)
  for(const s of[-1,1])this.bx(F,u+s*(w/2-.25)-.07,ff-.05,d-.24,u+s*(w/2-.25)+.07,y-.12,d-.1,t,S.tc,'flrk',[.85,.7])}
 sideWall(q,F,hd){const S=this.S;for(let f=0;f<q.nf;f++){const[A0,len]=this.free(F,this.fl(q,f)+.6);if(len<1.5)continue;const n=len<3.4?1:len<6?(S.k2<.6?2:1):len<10.5?2:len<14?3:Math.round(len/3.6);for(let i=0;i<n;i++){let u=A0+(n==2?len*(i?.76:.24):len*(i+.5)/n);const small=!S.old&&this.r()<.18;if(!S.old&&this.r()<.12)continue;this.std(F,u,this.fl(q,f),hd,{sc:small?.65:1,ws:small?.8:1,shut:S.k0<.6})}}
  const len=F.len;if(q===this.main&&!S.sideDoor&&!S.split&&len>6&&S.k4<.5&&q.ff-F.g(len/2)<1.1&&F.cov(len/2)<q.ff){S.sideDoor=true;this.door(F,len*.5,q.ff,{l:L.door9,style:'plain',D:1})}}
 backWall(q,F,hd){const S=this.S,[A0,len]=this.free(F,q.ff+.6),dk=(F.po||[])[0],deck=dk&&dk.p.k=='deck'?dk:null;let ud=deck?clamp((deck.u0+deck.u1)/2,A0+1.4,A0+len-1.4):A0+len*(.3+.4*S.k1)
  if(len>4&&F.role=='back'&&(!S.backDone||deck&&S.backDone<2)&&q.ff-F.g(ud)<(deck?9:1.6)){S.backDone=deck?2:1;const old=S.old&&S.k2<.6;if(old||S.k3<.25)this.door(F,ud,q.ff,{l:L.door9,style:'plain',c:S.gc,nosteps:!!dk,wood:true,D:1.2});else if(this.fits(F,ud-1.1,q.ff,ud+1.1,q.ff+2.2,null)){this.occ(F,ud-1.15,q.ff-.1,ud+1.15,q.ff+2.2);if(this.lod<1){this.fq(F,ud-.92,q.ff+.02,ud+.92,q.ff+2.05,.012,L.wslide,S.sash,[1,1,.8,.8],F_NOSNOW,1,this.seed(),true);const T=S.tc,t=L.trim;this.bx(F,ud-1.02,q.ff,0,ud-.92,q.ff+2.05,.036,t,T,'flr');this.bx(F,ud+.92,q.ff,0,ud+1.02,q.ff+2.05,.036,t,T,'flr');this.bx(F,ud-1.03,q.ff+2.05,0,ud+1.03,q.ff+2.17,.05,t,T,'flrtb')}else this.fq(F,ud-.98,q.ff,ud+.98,q.ff+2.1,.03,L.wslide,S.sash,1,F_NOSNOW,3,0,true)
    if(!dk)this.steps(F,ud,q.ff-.04,2.3,{wood:true,D:1.5})}}
  const n=Math.max(2,Math.round(F.len/(2.7+S.k0*.9)));for(let f=0;f<q.nf;f++)for(let i=0;i<n;i++){const k=this.r();if(k<.13)continue;const sm=k>.8;this.std(F,F.len*(i+.5)/n,this.fl(q,f),hd,{sc:sm?.68:.95,ws:sm?.9:1,shut:S.old&&S.k0<.4})}}
 lowerLevel(q,F){const S=this.S,len=F.len;if(F.level0==null)return;const y0=F.level0,n=Math.max(1,Math.round(len/3.4));const drop=q.ff-F.g(len/2)
  if(!F.under&&F.role!='front'&&drop>2.25&&!S.walk&&len>5){S.walk=true;const u=len*.5;if(this.fits(F,u-1.05,F.g(u)+.05,u+1.05,F.g(u)+2.15,null)){const g=Math.max(F.g(u-.9),F.g(u+.9))+.08;this.occ(F,u-1.1,g-.1,u+1.1,g+2.2);this.fq(F,u-.92,g,u+.92,Math.min(g+2.03,q.ff-.25),.02,L.wslide,S.sash,1,F_NOSNOW,2,this.seed(),true)
   if(this.lod<1){this.bx(F,u-1.02,g,0,u-.92,g+2.05,.036,L.trim,S.tc,'flr');this.bx(F,u+.92,g,0,u+1.02,g+2.05,.036,L.trim,S.tc,'flr');this.bx(F,u-1.02,g+2.03,0,u+1.02,g+2.13,.05,L.trim,S.tc,'flrtb')}}}
  for(let i=0;i<n;i++){const u=len*(i+.5)/n,g=Math.max(F.g(u-.6),F.g(u+.6)),v1=q.ff-.52,h=Math.min(1.25,v1-g-.35);if(h<.45)continue;this.win(F,u,v1-h,h<.8?'wslide':'w11',h<.8?.95:.88,h,{gr:.1})}}
 attic(q,F){const S=this.S,len=F.len;if(F.k<2||q.t=='flat'||q.t=='shed'||q.t=='hip')return;const y=q.eave,pk=F.top(this.pku(q,F)),gh=pk-y,u=this.pku(q,F);const af=q.ff+q.nf*q.sh+.15
  if(gh<.9)return;const cape=q.nf==1&&gh>2.5
  if(cape||gh>2.9){const h=Math.min(S.wh*.9,pk-af-1.35),w=S.ww*.9;if(h>.7){const y=af+.55,A=(x,sh)=>this.win(F,x,y,S.w,w,h,{shut:sh});let ok=false;
    if(len>6.6&&S.k2<.55){ok=A(u-.95,false);if(ok)ok=A(u+.95,false)}else ok=A(u,S.k0<.6);if(!ok)ok=A(u,false);if(ok&&gh<4)return}}
  if(gh>1.9&&S.old)this.win(F,u,pk-1.72,S.w,.6,.78,{});else if(S.k4<.7||!S.res)this.vent(F,u,pk-Math.min(.95,gh*.55),.4,Math.min(.55,gh*.33))
  else if(gh>1.9)this.win(F,u,pk-1.6,S.w,.62,.8,{})}
 garageSide(q,F){const S=this.S,len=F.len;const hd=2.05,front=q.garage&&q.garage.k==F.k
  if(!front){if(len>4.5&&!q.sd&&S.k2<.6&&F.dot>-.2){if(this.door(F,len*(S.k1<.5?.2:.8),q.ff,{l:L.door6,style:'plain',c:S.gc,nolamp:true}))q.sd=true}
   const n=len>8?2:1;for(let i=0;i<n;i++)if(this.r()<.8)this.std(F,len*(n==1?.5:i?.72:.28),q.ff,hd,{sc:.8,shut:false})}
  if(q.nf>1&&!q.garage?.under){const n=Math.max(1,Math.round(len/3.2));for(let i=0;i<n;i++)this.std(F,len*(i+.5)/n,q.up??q.ff+q.sh,Math.min(2.05,q.eave-(q.up??q.ff+q.sh)-.25),{sc:.9})}
  else if(front&&F.k>1||q.garage)this.atticG(q,F)}
 atticG(q,F){const S=this.S;if(F.k<2||q.t!='gable'&&q.t!='gambrel')return;const u=this.pku(q,F),pk=F.top(u),gh=pk-q.eave;if(gh>2.5)this.win(F,u,q.eave+.35,S.w,S.ww*.9,Math.min(1.2,gh-1.4),{shut:S.k0<.5});else if(gh>1.1)this.vent(F,u,pk-.95,.42,.5)}
 barnWall(q,F){const S=this.S,len=F.len,front=F.role=='front',g=Math.max(F.g(len*.4),F.g(len*.6)),bc=S.k1<.35?tint('barndoor',S.trim):tint('barndoor',S.col,.95),t=L.trim
  const big=(front&&len>4)||(!S.bd&&F.k>1&&len>6&&F.cov(len/2)<g);if(big&&q===this.main){S.bd=true;const w=Math.min(3.6,len*.45),h=Math.min(3.3,q.eave-g-.35),u=len*(F.k>1?.5:.38);if(h>1.9&&this.fits(F,u-w/2-.1,g+.03,u+w/2+.1,g+h,null)){this.occ(F,u-w/2-.4,g-.1,u+w/2+.9,g+h+.3);const m=w>2.4?2:1;for(let i=0;i<m;i++){const a=u-w/2+w*i/m;this.fq(F,a+.01,g+.05,a+w/m-.01,g+h,this.lod?.03:.07,L.barndoor,bc,[.85,.85,.8,.8],F_NOSNOW,this.lod?3:1,0,true)}
    if(this.lod<1){this.bx(F,u-w/2-.0,g+.05,0,u+w/2,g+h,.068,L.barn,S.wc,'lrt');this.bx(F,u-w/2-.35,g+h,0,u+w/2+.85,g+h+.16,.13,t,S.tc,'flrtb')}}
   if(F.k>1){const pk=F.top(this.pku(q,F)),y=q.eave-.1;if(pk-y>2.4)this.fq2(F,len/2,y+.2,1.3,1.6,L.barndoor,bc)}}
  const n=Math.max(1,Math.round(len/3.4));for(let i=0;i<n;i++)if(this.r()<.62)this.win(F,len*(i+.5)/n,q.ff+1.15,'w66',.68,.82,{shut:false,tight:true})
  if(!big&&F.k>1){const pk=F.top(this.pku(q,F));if(pk-q.eave>1.8)this.win(F,len/2,q.eave+.35,'w66',.68,.82,{shut:false})}
  if(q!==this.main&&front&&len>2.5)this.door(F,len*.5,q.ff+.1,{l:L.door6,style:'plain',c:bc,nolamp:true})}
 fq2(F,u,v,w,h,l,c){if(!this.fits(F,u-w/2-.05,v-.05,u+w/2+.05,v+h+.05))return;this.occ(F,u-w/2-.1,v-.1,u+w/2+.1,v+h+.1);if(this.lod<1)this.bx(F,u-w/2-.08,v-.08,0,u+w/2+.08,v+h+.08,.03,L.trim,this.S.tc,'flrtb');this.fq(F,u-w/2,v,u+w/2,v+h,.035,l,c,1,F_NOSNOW,2,0,true)}
 shedWall(q,F){const S=this.S,len=F.len,h=Math.min(1.95,q.eave-q.ff-.12);if(q!==this.main)return
  if(F.role=='front'&&len>1.5&&h>1.4){const dbl=len>2.3,w=dbl?1.6:.85,u=len*(len>3.4?.36:.5),c=S.k1<.5?tint('barndoor',S.trim):tint('barndoor',S.col);if(this.fits(F,u-w/2-.05,q.ff,u+w/2+.05,q.ff+h,null)){this.occ(F,u-w/2-.1,q.ff-.1,u+w/2+.1,q.ff+h+.1);for(let i=0;i<(dbl?2:1);i++){const a=u-w/2+i*.8;this.fq(F,a,q.ff,a+(dbl?.79:w),q.ff+h,.012,L.barndoor,c,1,F_NOSNOW,2,0,true)}
     if(this.lod<1){this.bx(F,u-w/2-.08,q.ff-.03,0,u-w/2,q.ff+h,.03,L.trim,S.tc,'flr');this.bx(F,u+w/2,q.ff-.03,0,u+w/2+.08,q.ff+h,.03,L.trim,S.tc,'flr');this.bx(F,u-w/2-.09,q.ff+h,0,u+w/2+.09,q.ff+h+.09,.035,L.trim,S.tc,'flrtb')
      const p=this.fpt(F,u,1.2),g=this.env.ground(p[0],p[1]);if(q.ff-g>.08){const a=this.fpt(F,u-w/2,.02),b=this.fpt(F,u+w/2,.02),d=this.fpt(F,u-w/2,1.1),e=this.fpt(F,u+w/2,1.1);this.q4(L.deck,S.dkc,[0,1,0],[d[0],g+.02,d[1],e[0],g+.02,e[1],b[0],q.ff-.02,b[1],a[0],q.ff-.02,a[1]],[0,0,1.4,0,1.4,.3,0,.3],.9)}}}
   if(len>3.4)this.win(F,len*.78,q.ff+.95,'w66',.6,.75,{shut:true,tight:true})}
  else if(len>2.2&&S.k2+F.k*.1<.6)this.win(F,len/2,q.ff+.95,'w66',.6,.75,{shut:false,tight:true})}
 indWall(q,F){const S=this.S,len=F.len;if(S.wall!='ribmetal'&&S.wall!='stucco'&&(this.o||S.k0<.5)){if(F.role=='front'&&!S.frontDone){S.frontDone=true;this.gdoor(F,len*.3,q.ff,2.8,2.6,L.gar3,tint('gar1','#c9c6bd'));this.door(F,len*.62,q.ff,{l:L.door9,style:'plain'})}const nf=clamp(Math.round((q.eave-q.ff)/3.1),1,4),n=Math.max(1,Math.round(len/2.9));for(let f=0;f<nf;f++)for(let i=0;i<n;i++)this.std(F,len*(i+.5)/n,q.ff+f*(q.eave-q.ff)/nf,2.45,{shut:false});this.attic(q,F);return}if(F.role=='front'||F.role=='side'&&S.k1<.3){const n=Math.max(1,Math.min(5,Math.floor(len/6.5)));const h=Math.min(3.7,q.eave-q.ff-.6);for(let i=0;i<n;i++){const u=len*(i+.5)/n;if(h>2.2&&(i+S.k2*4|0)%3!=1)this.gdoor(F,u,q.ff,3.4,h,L.gar3,tint('gar1',S.k3<.5?'#d9d7cf':'#a9aba8'));else{this.door(F,u-1,q.ff,{l:L.door6,style:'plain',c:tint('door6','#7d8486')});this.win(F,u+1,q.ff+.95,'wslide',1.5,1.1,{})}}}
  else{const n=Math.floor(len/7);for(let i=0;i<n;i++)if(this.r()<.5)this.win(F,len*(i+.5)/n,Math.min(q.ff+1.1,q.eave-1.5),'wslide',1.4,.9,{})}}
 gridWall(q,F,ff,nf,sh,sp){const S=this.S,len=F.len,n=Math.max(1,Math.round(len/sp));if(F.role=='front'&&!S.frontDone){S.frontDone=true;const m=Math.max(1,Math.round(len/14));for(let i=0;i<m;i++)this.door(F,len*(i+.5)/m,ff,{style:'pediment'})}
  for(let f=0;f<nf;f++)for(let i=0;i<n;i++)this.std(F,len*(i+.5)/n,ff+f*sh,Math.min(2.06,sh-.3),{shut:F.role=='front'});this.attic(q,F)}
 comWall(q,F){const S=this.S,c=this.b.c,len=F.len;if(len<2)return;const flat=q.t=='flat',sh=q.sh
  if(c=='school'){const u0=2.44;for(let f=0;f<q.nf;f++){const y=this.fl(q,f)+.95,h=Math.min(1.75,sh-1.5);if(f==0&&F.role=='front'&&q===this.main&&!S.frontDone){S.frontDone=true;const u=len*.5;for(const s of[-.95,.95])this.storeFront(F,u+s*1.55,q.ff,3.0,2.6);this.canopyOver(F,u,q.ff+2.75,7,2.2)}
     const n=Math.floor((len-1.6)/u0),a=(len-n*u0)/2;if(n<1){this.win(F,len/2,y,'wrib',1.2,h,{bare:false,br:true});continue}for(let i=0;i<n;i++){if(i%5==4)continue;this.win(F,a+(i+.5)*u0,y,'wrib',u0-.32,h,{br:true,tight:true})}}return}
  // commercial / civic
  if(F.role=='front'&&c=='commercial'&&(q===S.fq&&F.k===S.fk||len>3.4&&(this.o&&this.o.win=='store'||S.k0<.4)&&F.cov(len/2)<q.ff+1)){const first=!S.frontDone;S.frontDone=true;const n=Math.max(1,Math.floor((len-.8)/3.3)),bay=Math.min(3.6,(len-.6)/n),a=(len-n*bay)/2,di=(S.k1*n)|0;for(let i=0;i<n;i++){const u=a+(i+.5)*bay;if(i==di)this.door(F,u,q.ff,{l:L.storm,c:tint('door6','#8d9191'),w:.95,side:1,style:'plain'})||this.storeFront(F,u,q.ff,3,2.6);else this.storeFront(F,u,q.ff,Math.min(3,bay-.4),Math.min(2.6,sh-.55))}
   if(S.k2<.6&&sh>3&&first)this.canopyOver(F,len/2,q.ff+Math.min(2.85,sh-.4),len-1,1.0)
   for(let f=1;f<q.nf;f++){const m=Math.max(2,Math.round(len/2.8));for(let i=0;i<m;i++)this.std(F,len*(i+.5)/m,this.fl(q,f),2.2,{shut:false})}}
  else{if(F.role=='front'&&!S.frontDone){S.frontDone=true;this.door(F,len/2,q.ff,{style:'pediment',side:1})}
   if(F.role=='back'&&this.door(F,len*.3,q.ff,{l:L.door6,c:tint('door6','#8a8a84'),style:'plain'})&&len>9)this.gdoor(F,len*.7,q.ff,2.6,2.4,L.gar3,S.gc)
   const m=Math.max(1,Math.round(len/3.4));for(let f=0;f<q.nf;f++)for(let i=0;i<m;i++)if(c=='civic'||f>0||this.r()<.45)this.std(F,len*(i+.5)/m,this.fl(q,f),Math.min(2.2,sh-.4),{shut:c=='civic'&&S.wall!='brick'})}
  this.attic(q,F)}
 storeFront(F,u,fy,w,h){const S=this.S,c=tint('store',S.k0<.5?'#3a3c3e':'#8d8f90');if(!this.fits(F,u-w/2-.05,fy,u+w/2+.05,fy+h+.1,null))return false;this.occ(F,u-w/2-.1,fy-.1,u+w/2+.1,fy+h+.15);if(this.lod<1)this.bx(F,u-w/2-.07,fy-.03,0,u+w/2+.07,fy+h+.07,.03,L.trim,c,'flrtb');this.fq(F,u-w/2,fy,u+w/2,fy+h,.034,L.store,c,[1,1,.8,.8],F_NOSNOW|F_SHOP,2,(this.seed()&192)|(S.k3<.5?3:11)|((S.k4*4|0)&3)<<4,true);if(this.lod<1&&this.shut)this.shut(F,u-w/2,fy+.1,u+w/2,fy+h);return true}
 canopyOver(F,u,y,w,d){const S=this.S;this.bx(F,u-w/2,y,0,u+w/2,y+.28,d,L.trim,S.tc,'flrtb',[.75,1])}
 churchWall(q,F){const S=this.S,len=F.len,h0=Math.min(2.7,q.eave-q.ff-1.3);if(F.role=='front'&&!S.frontDone){S.frontDone=true;this.door(F,len/2,q.ff,{w:1.7,style:'pediment'})}
  const n=Math.max(1,Math.round(len/3.3));for(let i=0;i<n;i++){const u=len*(i+.5)/n,h=F.k>1?Math.min(3.4,F.top(u)-q.ff-1.5):h0;if(h>.8)this.win(F,u,q.ff+.9,'w1212',1.05,h,{shut:false,cap:true})}this.attic(q,F)}
 glassWall(q,F){const n=Math.max(1,Math.round(F.len/1.2));for(let i=0;i<n;i++){const a=F.len*i/n;this.fq(F,a,F.sill+.3,a+F.len/n,Math.min(F.top(a+.01),F.top(a+F.len/n-.01)),.02,L.wpic,this.S.sash,1,F_NOSNOW,2,i*7&255,true)}}

 // ------------------------------------------------------------ chimneys, dormers, porches
 chimney([x,z,top,w]){const S=this.S,b=this.b;const m=this.main,W=clamp(w||.7,.45,1.5),D=clamp(W*.72,.42,1.1);const c=m.t=='poly'?[1,0]:[m.ca,m.sa],F={nx:-c[1],nz:c[0]};F.tx=F.nz;F.tz=-F.nx
  let rh=-Infinity;for(const q of this.P)rh=Math.max(rh,roofAt(q,x,z,0));let lo=rh>-1e8?rh:null
  // sits at the wall line -> exterior stack down to the ground
  let ext=lo==null;for(const q of this.P){if(q.t=='poly')continue;const s=(x-q.x)*q.ca+(z-q.z)*q.sa,t=-(x-q.x)*q.sa+(z-q.z)*q.ca;if(q===m&&Math.abs(Math.abs(s)-q.l/2)<W*.6+.15&&Math.abs(t)<q.w/2){ext=true;const sg=Math.sign(s),k=q.l/2-(q.ir||.2)+D/2-.04;x=q.x+q.ca*k*sg-q.sa*t;z=q.z+q.sa*k*sg+q.ca*t;F.nx=q.ca*sg;F.nz=q.sa*sg;F.tx=F.nz;F.tz=-F.nx}}
  F.x=x;F.z=z;if(this.solid(x,z,null,0)>-1e8&&ext)ext=false
  const y0=ext?this.env.ground(x,z)-.4:lo-.9;if(top<y0+.5)top=y0+1.5;if(ext&&rh>-1e8)top=Math.max(top,rh+.5)
  const st=S.stone&&S.old&&S.k0<.3,l=st?L.stone:L.brick,col=st?tint('stone','#7c776d'):S.bc,h=ext?top-y0:0
  if(this.lod>1){this.bx(F,-W/2,y0,-D/2,W/2,top,D/2,l,col,'flrtk',1);return}
  if(ext&&h>5&&W>.6){const ys=Math.min(top-1.6,S.top-.3),e=.28;this.bx(F,-W/2-e,y0,-D/2,W/2+e,ys-.4,D/2,l,col,'flrk',[.7,1]);const p=(u,v,w)=>{const q=this.fpt(F,u,w);return[q[0],v,q[1]]};for(const s of[-1,1]){const a=s*(W/2+e),b2=s*W/2,n=[F.tx*s*.8,.6,F.tz*s*.8];const Q=s>0?[p(a,ys-.4,D/2),p(a,ys-.4,-D/2),p(b2,ys,-D/2),p(b2,ys,D/2)]:[p(a,ys-.4,-D/2),p(a,ys-.4,D/2),p(b2,ys,D/2),p(b2,ys,-D/2)];this.q4(l,col,n,Q.flat(),[0,0,.3,0,.3,.2,0,.2],1);const T=s>0?[p(b2,ys-.4,D/2),p(a,ys-.4,D/2),p(b2,ys,D/2),p(b2,ys,D/2)]:[p(a,ys-.4,D/2),p(b2,ys-.4,D/2),p(b2,ys,D/2),p(b2,ys,D/2)];this.q4(l,col,[F.nx,0,F.nz],T.flat(),[0,0,.14,0,.14,.2,.14,.2],1)}
   this.bx(F,-W/2,ys-.45,-D/2,W/2,top,D/2,l,col,'flrk')}
  else this.bx(F,-W/2,y0,-D/2,W/2,top,D/2,l,col,'flrk',[ext?.7:.8,1])
  if(this.lod<1){this.bx(F,-W/2-.035,top-.22,-D/2-.035,W/2+.035,top-.08,D/2+.035,l,col,'flrktb');const g=tint('concrete','#8f8c84');this.bx(F,-W/2-.05,top-.08,-D/2-.05,W/2+.05,top,D/2+.05,L.concrete,g,'flrktb');const n=W>.85?2:1;for(let i=0;i<n;i++){const u=n>1?(i-.5)*W*.45:0;this.bx(F,u-.11,top,-.11,u+.11,top+.2,.11,L.stucco,tint('stucco','#9c6a50'),'flrkt',[.9,1])}
   if(lo!=null&&!ext)this.bx(F,-W/2-.012,lo-.5,-D/2-.012,W/2+.012,lo+.16,D/2+.012,L.trim,tint('trim','#6d6f70'),'flrk')}
  else this.bx(F,-W/2,top-.1,-D/2,W/2,top,D/2,l,col,'t')}
 dormer(d){const S=this.S,lod=this.lod;const sh=d.t=='shed'||d.t=='flat',a=sh?d.a-Math.PI/2:d.a;const q=mkPart({x:d.x,z:d.z,a,l:sh?d.w:d.d,w:sh?d.d:d.w,t:d.t=='hip'?'gable':d.t=='flat'?'shed':d.t,e:d.e,r:Math.max(d.r,d.e+.02),ro:sh?-.5:0});q.ih=sh?.12:.13;q.ir=sh?.13:.14;q.ab=[false,false]
  // the back end always dies into the main roof: extend it
  const nx=Math.cos(d.a),nz=Math.sin(d.a),fx=d.x+nx*(d.d/2),fz=d.z+nz*(d.d/2);let rf=-Infinity;for(const p of this.P)rf=Math.max(rf,roofAt(p,fx-nx*.15,fz-nz*.15,0));if(rf<-1e8)rf=d.e-1.6;const base=Math.min(rf-.25,d.e-.7)
  let k=0;const at=k=>{let h=-Infinity;for(const p of this.P)h=Math.max(h,roofAt(p,d.x-nx*(d.d/2+k),d.z-nz*(d.d/2+k),0));return h};let pv=-1e9;while(k<4){const v=at(k);if(v>=d.r-.06||v<pv-.004)break;pv=v;k+=.2}
  if(!sh){q.l+=k;q.x-=nx*k/2;q.z-=nz*k/2}
  const hl=q.l/2,hw=q.w/2,e=q.e,r=q.r;const E=(A,B,i)=>this.edge(q,A,B,i,.13)
  if(!sh){this.plane(q,[[-hl,hw,e],[hl,hw,e],[hl,0,r],[-hl,0,r]],S.rl,S.rc);this.plane(q,[[hl,-hw,e],[-hl,-hw,e],[-hl,0,r],[hl,0,r]],S.rl,S.rc);E([-hl,hw,e],[hl,hw,e],q.ih);E([hl,-hw,e],[-hl,-hw,e],q.ih);E([hl,hw,e],[hl,0,r],q.ir);E([hl,0,r],[hl,-hw,e],q.ir)}
  else{this.plane(q,[[-hl,-hw,r],[-hl,hw,e],[hl,hw,e],[hl,-hw,r]],S.rl,S.rc);E([-hl,hw,e],[hl,hw,e],q.ih);E([hl,hw,e],[hl,-hw,r],q.ir);E([-hl,-hw,r],[-hl,hw,e],q.ir)}
  const front=sh?0:2;for(const kk of sh?[0,2,3]:[2,0,1]){const F=this.side(q,kk,q.ih,q.ir);F.top=u=>{const s=F.s0+(kk==0?u:kk==1?-u:0),t=F.t0+(kk==2?-u:kk==3?u:0);return roofST(q,s,t)-.05};F.cov=()=>-Infinity;F.g=()=>-1e9;F.occ=[]
   const us=!sh&&kk==2?[0,F.len/2,F.len]:[0,F.len];for(let i=0;i<us.length-1;i++){const u0=us[i],u1=us[i+1],p=this.fpt(F,u0,0),p1=this.fpt(F,u1,0),su=SU[S.wl],sv=SV[S.wl],y0=base-this.b.y,t0=F.top(u0),t1=F.top(u1);this.q4(S.wl,S.wc,[F.nx,0,F.nz],[p[0],base,p[1],p1[0],base,p1[1],p1[0],t1,p1[1],p[0],t0,p[1]],[u0*su,y0*sv,u1*su,y0*sv,u1*su,(t1-this.b.y)*sv,u0*su,(t0-this.b.y)*sv],[.75,.75,.65,.65],F_GRIME)}
   if(kk==front&&lod<2){if(lod<1&&S.wall!='brick')for(const u of[[-.02,.09],[F.len-.09,F.len+.02]])this.bx(F,u[0],base,0,u[1],F.top(clamp(u[0],0,F.len))-.02,.02,L.trim,S.tc,'flr',.85)
    const hh=Math.min(1.25,e-rf-.28);if(hh>.45){const n=Math.max(1,Math.round(F.len/2.1)),w=Math.min(S.ww,F.len-.45);for(let i=0;i<n;i++)this.win(F,F.len*(i+.5)/n,e-.2-hh,S.w=='wcase'?'w11':S.w,w,hh,{shut:false,tight:true,gr:null})}
    else if(!sh&&r-rf>1.6)this.win(F,F.len/2,rf+.3,S.w=='wcase'?'w11':S.w,.7,Math.min(1.25,r-rf-1.12),{shut:false,tight:true,gr:null});
    else if(F.len>3){const n=Math.round(F.len/2.4);for(let i=0;i<n;i++)this.win(F,F.len*(i+.5)/n,e-.14-Math.max(.35,hh),'wslide',.9,Math.max(.35,hh),{shut:false,tight:true,gr:null})}}}}
 porch(p){const S=this.S,lod=this.lod,b=this.b,t=L.trim,g=(x,z)=>this.env.ground(x,z);const q=mkPart({...p,t:'flat',e:p.y,r:p.y,ab:[0,0],ih:0,ir:0});q.ih=q.ir=0
  const hl=p.l/2,hw=p.w/2,Fs=[0,1,2,3].map(k=>this.side(q,k,0,0)),open=Fs.map(F=>{let h=0;for(const f of[.2,.5,.8]){const o=this.fpt(F,F.len*f,.55);if(this.solid(o[0],o[1],null,0)>p.y-.6)h++}return h<2})
  const deckSlab=(y,l,c)=>{this.plane(q,[[-hl,hw,y],[hl,hw,y],[hl,-hw,y],[-hl,-hw,y]],l,c,0,.95);for(let k=0;k<4;k++)if(open[k])this.bx(Fs[k],0,y-.24,-.04,Fs[k].len,y,.0,L.trim,tint('trim','#9a8f80'),'fb',.9)}
  const railing=(y,k,col,gap)=>{const F=Fs[k],len=F.len;let segs=[[0,len]];if(gap)segs=[[0,gap[0]],[gap[1],len]];for(const[a,c]of segs){if(c-a<.35)continue;if(lod>0){continue}
    this.bx(F,a,y+.86,-.09,c,y+.92,-.0,t,col,'ftkb');this.bx(F,a,y+.09,-.065,c,y+.14,-.025,t,col,'ftk');const n=Math.max(1,Math.round((c-a)/.135));for(let i=1;i<n;i++){const u=a+(c-a)*i/n;this.bx(F,u-.016,y+.14,-.061,u+.016,y+.86,-.029,t,col,'flrk')}
    const m=Math.max(1,Math.ceil((c-a)/2.2));for(let i=0;i<=m;i++){const u=clamp(a+(c-a)*i/m,.05,len-.05);this.bx(F,u-.045,y-.2,-.1,u+.045,y+1.0,-.01,t,col,'flrkt')}}}
  const dw=S.k0<.55?tint('trim','#8f8474'):S.tc
  if(p.k=='deck'){const y=p.y;deckSlab(y,L.deck,S.dkc);let gap=-1;const gs=Fs.map(F=>{const o=this.fpt(F,F.len/2,.8);return y-g(o[0],o[1])});let bk=-1;for(let k=0;k<4;k++)if(open[k]&&Fs[k].len>1.6&&(bk<0||gs[k]<gs[bk]))bk=k
   const high=y-Math.min(g(p.x,p.z),b.y1)>.45
   for(let k=0;k<4;k++){if(!open[k])continue;const F=Fs[k],n=Math.max(1,Math.ceil(F.len/2.6));if(lod<2)for(let i=0;i<=n;i++){const u=clamp(F.len*i/n,.08,F.len-.08),o=this.fpt(F,u,-.08);this.bx(F,u-.06,g(o[0],o[1])-.3,-.14,u+.06,y-.05,-.02,t,tint('trim','#85796a'),lod?'fl':'flrk',[.7,.7])}
    const gp=k==bk&&gs[k]<2.9&&gs[k]>.12?[F.len*.5-.55,F.len*.5+.55]:null;if(high)railing(y,k,dw,gp);if(gp)this.stair(F,F.len*.5,y,gs[k],1.05,dw,high)}
   return}
  // roofed: porch or carport
  const lo=p.e??p.y-.25,hi=p.y,fl=S.rl,fy=clamp(S.ff-.08,g(p.x,p.z)+.1,Math.max(g(p.x,p.z)+.12,lo-2.0))
  this.plane(q,[[-hl,-hw,hi],[-hl,hw,lo],[hl,hw,lo],[hl,-hw,hi]],(hi-lo)/p.w<.1?L.flatroof:fl,(hi-lo)/p.w<.1?S.frc:S.rc)
  const Y=[[-hl,hw,lo],[hl,hw,lo],[hl,-hw,hi],[-hl,-hw,hi]];for(let i=0;i<4;i++){const k=[0,2,1,3][i];if(open[k])this.edge(q,Y[i],Y[(i+1)%4],.0,.2)}
  if(lod<1){const c=(s,tt,y)=>this.rp(q,s,tt,y-.2);this.q4(t,S.tc,[0,-1,0],[...c(-hl,-hw,hi),...c(hl,-hw,hi),...c(hl,hw,lo),...c(-hl,hw,lo)],[0,0,3,0,3,1,0,1],[.4,.4,.65,.65],F_NOSNOW)}
  const isP=p.k=='porch',F=Fs[0];if(isP){this.plane(q,[[-hl,hw-.15,fy],[hl,hw-.15,fy],[hl,-hw,fy],[-hl,-hw,fy]],L.deck,tint('deck',S.old?'#7d8287':'#8c8377'),F_NOSNOW,.6)
   for(const k of[0,2,3])if(open[k]){const f=Fs[k];this.bx(f,0,fy-.22,-.17,f.len,fy,-.15,t,S.tc,'f',.8);if(lod<1){const m=this.fpt(f,f.len/2,0);const gy=g(m[0],m[1]);if(fy-gy>.4)this.fq(f,0,gy-.2,f.len,fy-.22,-.2,L.shutter,tint('shutter','#8f8b82'),.45)}}}
  const n=Math.max(1,Math.round(F.len/2.5)),s=isP?(S.old?.075:.06):.07;for(let i=0;i<=n;i++){const u=clamp(F.len*i/n,.12,F.len-.12),o=this.fpt(F,u,-.22),y0=isP?fy:g(o[0],o[1])-.2;this.bx(F,u-s,y0,-.22-s,u+s,lo-.16,-.22+s,t,S.tc,lod?'flr':'flrk',[.9,.7]);if(lod<1&&isP){this.bx(F,u-s-.03,y0,-.25-s,u+s+.03,y0+.12,-.19+s,t,S.tc,'flrkt');this.bx(F,u-s-.03,lo-.26,-.25-s,u+s+.03,lo-.18,-.19+s,t,S.tc,'flrkb')}}
  this.bx(F,0,lo-.36,-.3,F.len,lo-.18,-.14,t,S.tc,lod?'f':'fkb',.75)
  if(isP){const o=this.fpt(F,F.len/2,.9),dr=fy-g(o[0],o[1]),hr=dr>.55||S.k3<.4;const gp=[F.len/2-.7,F.len/2+.7];if(hr)railing(fy,0,S.tc,gp);if(hr)for(const k of[2,3])if(open[k])railing(fy,k,S.tc);if(dr>.1)this.stair(F,F.len/2,fy,dr,1.35,S.tc,dr>.8)}}
 stair(F,u,y,rise,w,col,rail){const n=Math.max(1,Math.ceil(rise/.19)),h=rise/n;for(let i=1;i<n+0;i++){const yy=y-h*i;this.bx(F,u-w/2,this.lod?yy-.2:yy-.045,.26*(i-1),u+w/2,yy,.26*i+.02,L.deck,this.S.dkc,this.lod?'ft':'ftlrb',.9)}
  if(this.lod<1){const D=.26*(n-1)+.05;for(const s of[-1,1]){const x=u+s*(w/2+.02);const p=(v,ww)=>{const z=this.fpt(F,x,ww);return[z[0],v,z[1]]};const g=y-rise-.1,Q=s>0?[p(g,D),p(g-.0,D-.3),p(y-.02,0),p(y-.02,.12)]:[p(g,D-.3),p(g,D),p(y-.02,.12),p(y-.02,0)];this.q4(L.trim,col,[F.tx*s,0,F.tz*s],Q.flat(),[0,0,.3,0,.3,1,0,1],.8)
    if(rail&&n>2){this.rod(F,x,y+.9,.0,x,y-rise+.9,D,.03,col);this.rod(F,x,y-rise-.1,D,x,y-rise+1,D,.045,col)}}}}
 solar(s){const q=mkPart({...s,t:'flat',e:0,r:0});if(q.l==null)return;let par=null,h=-1e9;for(const p of this.P){const v=roofAt(p,q.x,q.z,0);if(v>h){h=v;par=p}}if(!par||h<-1e8)return;const hl=q.l/2,hw=q.w/2,Y=(a,c)=>{const p=this.rp(q,a,c,0);const v=roofAt(par,p[0],p[2],-1);return(v>-1e8?v:h)+.12};const a=[-hl,hw],b=[hl,hw],c=[hl,-hw],d=[-hl,-hw];this.plane(q,[[...a,Y(...a)],[...b,Y(...b)],[...c,Y(...c)],[...d,Y(...d)]],L.seam,tint('seam','#1a2130'),0)}
 cupola(q){const S=this.S,F=this.side(q,0,0,0),s=.55,y=q.r-.35;const p=this.rp(q,0,0,0);const G={...F,x:p[0],z:p[2]};this.bx(G,-s,y,-s,s,q.r+.95,s,S.wl,S.wc,'flrk',[.8,.7]);for(const k of[0,1,2,3]){const n=[[G.nx,G.nz],[-G.nx,-G.nz],[G.tx,G.tz],[-G.tx,-G.tz]][k],H={nx:n[0],nz:n[1],tx:n[1],tz:-n[0],x:p[0],z:p[2]};this.fq(H,-.32,q.r+.2,.32,q.r+.85,s+.02,L.shutter,S.tc,.85,F_NOSNOW,2,0,true)}
  const h={...mkPart({x:p[0],z:p[2],a:q.a,l:1.5,w:1.5,t:'hip',e:q.r+.93,r:q.r+1.55,ro:0}),ih:.18,ir:.18,ab:[false,false]};this.roof(h);if(this.lod<1)this.bx(G,-.02,q.r+1.5,-.02,.02,q.r+2.3,.02,L.trim,tint('trim','#33352f'),'flrk')}
 // small things that make a wall believable: meter, vent pipes, bulkhead, foundation vents
 extras(){const S=this.S,b=this.b,q=this.main;if(q.t=='poly'||!(b.c=='house'||!b.c||b.c=='mobile'))return
  let k=S.k2<.5?2:3;if(Math.abs(this.fx*q.ca+this.fz*q.sa)>.6)k-=2;const F=this.side(q,k,q.ih||.2,q.ir||.2),u=F.len*(S.k1<.5?.12:.88),p=this.fpt(F,u,.4);const g=this.env.ground(p[0],p[1]),gc=tint('trim','#8b8f90');const p0=this.fpt(F,u,.08);if(this.solid(p[0],p[1],null,0)<-1e8&&this.solid(p0[0],p0[1],q,0)<-1e8&&!q.op&&!(q===S.fq&&k===S.fk)){this.bx(F,u-.12,g+1.35,0,u+.12,g+1.75,.1,L.trim,gc,'flrtb');this.bx(F,u-.02,g+1.75,0,u+.02,Math.min(q.e-.1,g+4.6),.045,L.trim,gc,'flr');this.bx(F,u-.02,g-.1,0,u+.02,g+1.35,.045,L.trim,gc,'flr')}
  if(q.t=='gable'||q.t=='hip'){const sd=this.fx*-q.sa+this.fz*q.ca>0?-1:1;for(const f of S.k3<.5?[.25]:[.2,-.3]){const s=f*q.l,t=sd*q.w*.2,o=this.rp(q,s,t,0),y=Math.max(roofST(q,s,t),this.solid(o[0],o[2],q,0)),G={...F,x:o[0],z:o[2]};this.bx(G,-.045,y-.1,-.045,.045,y+.42,.045,L.trim,tint('trim','#c9c8c4'),'flrkt')}}
  if(b.c=='house'&&!S.walk&&!S.split){// bulkhead on the back or a side
   for(const kk of[0,1,2,3]){const G=this.side(q,kk,q.ih,q.ir),d=G.nx*this.fx+G.nz*this.fz;if(d>.3)continue;const uu=G.len*.14+.9,o=this.fpt(G,uu,1.2),gg=this.env.ground(o[0],o[1]);if(S.ff-gg>.28&&S.ff-gg<1.5&&this.solid(o[0],o[1],null,0)<-1e8&&!this.po.some(p=>Math.hypot(p.x-o[0],p.z-o[1])<Math.max(p.l,p.w)/2+1.2)){
     const h=Math.min(.95,S.ff-gg+.25),c=S.k0<.5?tint('trim','#673630'):tint('trim','#5d6466'),P=(a,v,w)=>{const z=this.fpt(G,a,w);return[z[0],v,z[1]]},w=.72,y0=gg-.3,y1=gg+.16,yt=gg+h,D=1.5;const n=[G.nx*.5,.86,G.nz*.5]
     for(const s of[0,1]){const a=uu-w+s*w,b2=a+w-.01;this.q4(L.trim,c,n,[...P(a,y1,D),...P(b2,y1,D),...P(b2,yt,.02),...P(a,yt,.02)],[0,0,1,0,1,1,0,1],1)}
     for(const s of[-1,1]){const a=uu+s*w;const Q=s>0?[P(a,y0,D),P(a,y0,0),P(a,yt,.02),P(a,y1,D)]:[P(a,y0,0),P(a,y0,D),P(a,y1,D),P(a,yt,.02)];this.q4(L.concrete,S.fc,[G.tx*s,0,G.tz*s],Q.flat(),[0,0,.5,0,.5,.3,0,.3],.8)}this.q4(L.concrete,S.fc,[G.nx,0,G.nz],[...P(uu-w,y0,D),...P(uu+w,y0,D),...P(uu+w,y1,D),...P(uu-w,y1,D)],[0,0,.5,0,.5,.2,0,.2],.8);break}}}}
 polyPart(q){const S=this.S,P=q.pts,n=P.length/2;let area=0;for(let i=0,j=n-1;i<n;j=i++)area+=P[j*2]*P[i*2+1]-P[i*2]*P[j*2+1]
  // want outward normals; order so that x,z area > 0 (clockwise seen from above in x-right z-down)
  const o=[];for(let i=0;i<n;i++)o.push(area>0?i:n-1-i);const pt=i=>[P[o[(i+n)%n]*2],P[o[(i+n)%n]*2+1]];const com=!S.res&&this.b.c!='shed',y=com?q.r-.3:q.r
  q.ih=q.ir=0;q.eave=q.r-.3;q.ff=S.ff;q.sh=S.sh;q.nf=S.nf;q.ca=1;q.sa=0;q.t='poly'
  const Fs=[];for(let i=0;i<n;i++){const a=pt(i),b=pt(i+1);const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);if(len<.05)continue
   // edge a->b clockwise on screen: outward = (dz,-dx); right-hand direction seen from outside must be (nz,-nx)
   const nx=dz/len,nz=-dx/len;const F={x:b[0],z:b[1],nx,nz,tx:nz,tz:-nx,len,k:9,ei:100+i,q};F.dot=nx*this.fx+nz*this.fz;F.top=()=>q.r-(com?.02:.1);F.g=u=>{const p=this.fpt(F,u,.25);return this.env.ground(p[0],p[1])};F.br=[0,len];F.occ=[];Fs.push(F)}
  q.t='flat';for(const F of Fs)this.wallPoly(q,F,Fs);q.t='poly'
  // cap by ear clipping
  const V=[];for(let i=0;i<n;i++)V.push(pt(i));const idx=ears(V),B=this.B,b0=B.nv;for(const v of V)B.v(v[0],y,v[1],0,1,0,0,v[0]/4,-v[1]/4,S.frc,1,L.flatroof,F_ROOF,0);for(const t of idx)B.tri(b0+t[0],b0+t[1],b0+t[2])
  if(this.lod<2)for(const F of Fs){for(const[u0,u1]of S.fac?this.polyRuns(q,F):[[0,F.len]])this.bx(F,u0,q.r-(S.fac&&S.fd||.3),-.25,u1,q.r,.03,L.trim,S.tc,com?'ftkb':'ftb',1)}}
 wallPoly(q,F,Fs){const h=q.ih;this.wall(q,F,Fs)}
}
/** ear clipping; V = [[x,z]...] ; returns triples facing +Y */
// ================================================================ facades of schools, town buildings and shops
// over[id].fac = 'style' | {st:[[dx,dz,'style'],...] nearest seed wins, ft:[features], drop:[part idx], add:[poly parts]} ; positions are world offsets from the building centre.
// Heights in a style: >= 0 from the floor, < 0 from the wall top.
const FAC={
 chs56:{wall:['brick','#8f6354'],fd:.52,tc:'#2b2e33',roof:'#3f4246',fr:'#4a4d50',sill:'#8f8a80',win:{n:3,pw:1.12,gap:2.3,y:.92,h:1.62}},
 chs70:{wall:['brick','#8b6052'],fd:.42,tc:'#2b2e33',roof:'#3f4246',fr:'#4a4d50',sill:'#b7a98c',win:{n:1,pw:.62,gap:5.6,y:.35,h:2.5}},
 chs02:{wall:['brick','#8d6455'],fd:.3,tc:'#c6b795',roof:'#3f4246',fr:'#9b9f9f',sill:'#c6b795',win:{n:5,pw:1.18,gap:1.5,y:.95,h:1.55},bands:[[0,.32,'#bfb08f','concrete',.03],[.72,.9,'#c6b795','concrete',.035],[-1.42,-.28,'#c9bb9b','stucco',.09]]},
 chs02b:{wall:['brick','#8d6455'],fd:.42,tc:'#2f3237',roof:'#3f4246',fr:'#8d9293',sill:'#c6b795',win:{n:2,pw:1.15,gap:3.1,y:.9,h:1.6},bands:[[0,.3,'#bfb08f','concrete',.03]]},
 chsgym:{wall:['brick','#8a5e50'],fd:.4,tc:'#2f3237',roof:'#43464a',joint:7.4,bands:[[0,.3,'#a59a84','concrete',.02],[-1.5,-1.2,'#b9a483','concrete',.02]]},
 chsmech:{wall:['brick','#8a5e50'],fd:.4,tc:'#2f3237',roof:'#43464a',joint:7.4,louv:1},
 hale68:{wall:['brick','#c8b995'],fd:.46,tc:'#26282b',roof:'#33363a',fr:'#5a5550',sill:'#a99d82',win:{n:4,pw:1.12,gap:2.5,y:1.0,h:1.5},bands:[[0,.25,'#8f8672','concrete',.02]]},
 halegym:{wall:['brick','#c8b995'],fd:.42,tc:'#26282b',roof:'#33363a',joint:6.2},
 school:{wall:['brick','#8a5746'],fd:.4,tc:'#d5cfc0',roof:'#55585b',fr:'#8f9494',sill:'#b9b2a2',win:{n:4,pw:1.12,gap:2.0,y:.95,h:1.55},bands:[[0,.28,'#a59d8c','concrete',.02]]},
 schoolgym:{wall:['brick','#8a5746'],fd:.4,tc:'#d5cfc0',roof:'#55585b',joint:6.5,bands:[[0,.28,'#a59d8c','concrete',.02],[-1.35,-1.1,'#b9b2a2','concrete',.02]]},
 hall:{std:3.3,rows:9,bands:[[0,.3,'#a8a296','granite',.03]]},
 plain:{rows:9,std:3.6},
 bays:{joint:0,sparse:1,bands:[[0,.95,'#9a948a','concrete',.05]]},
 mbays:{joint:0,sparse:1,bands:[[0,1.05,'#8a5746','brick',.06]]},
 shop:{shop:1},
 box:{joint:6.8,bands:[[0,.35,'#9a948a','concrete',.03],[-1.3,-.32,'#cdc8b9','stucco',.06]]},
 corner:{bands:[[-2.35,-.32,'#cdc8b9','stucco',.5],[-2.52,-2.3,'#8b8175','trim',.62],[-.45,-.02,'#8b8175','trim',.8]]},
 metal:{joint:0,sparse:1}}
const FT={
 // glazed screen with doors: w,h, v sill, n columns, r rows, d pairs of doors, fr frame colour, can [depth,y,width+] canopy
 glz(F,u,q,f){const S=this.S,w=f.w,dg=f.d&&f.v==null?q.ff-Math.max(F.g(clamp(u-w/2,0,F.len)),F.g(clamp(u+w/2,0,F.len)))-.05:0,dr=dg>.4&&dg<3.2?dg:0,h=(f.h||2.7)+dr,v=q.ff+(f.v||0)-dr,n=f.n||Math.max(1,Math.round(w/1.2)),r=f.r||(h>2.9?2:1),c=f.fr||'#6f7476',cw=w/n,dn=(f.d||0)*2,d0=(f.at??((n-dn)/2))|0,dh=2.13,l=this.lod
  if(f.can)this.canopyBox(F,u,q.ff+f.can[1],w+(f.can[2]??1.2),f.can[0],f.can[3]||.32,f.can[4]||S.tcx,f.can[5]);this.hole(F,u-w/2,v,u+w/2,v+h,v<q.ff+.1)
  this.frame(F,u-w/2,v,u+w/2,v+h,c);const rh=[];if(dn){rh.push([v,v+dh],[v+dh,v+h])}else for(let i=0;i<r;i++)rh.push([v+h*i/r,v+h*(i+1)/r])
  if(l>1){this.pane(F,u-w/2,v,u+w/2,v+h,'wrib',c);return}
  for(let i=0;i<n;i++)for(let j=0;j<rh.length;j++){const a=u-w/2+cw*i,[y0,y1]=rh[j];if(y1-y0<.12)continue;if(dn&&j==0&&i>=d0&&i<d0+dn)this.leaf(F,a,y0,a+cw,y1,f.dc||c,f.dt||'glass',(i-d0)&1);else if(dn&&j==0&&f.pan)this.fq(F,a,y0,a+cw,y1,l?.03:.012,L.trim,tint('trim',f.pan),1,F_NOSNOW,l?4:1);else this.pane(F,a,y0,a+cw,y1,'wpic',c)}
  if(l<1){for(let i=0;i<=n;i++)this.bx(F,u-w/2+cw*i-.03,v,0,u-w/2+cw*i+.03,v+h,.06,L.trim,tint('trim',c),'flr',.95);if(rh.length>1)this.bx(F,u-w/2,rh[0][1]-.03,0,u+w/2,rh[0][1]+.03,.055,L.trim,tint('trim',c),'ftb',.95)}
  if(f.mat&&l<1)this.bx(F,u-w/2-.3,q.ff-dr-.5,0,u+w/2+.3,q.ff-dr-.02,f.mat,L.concrete,tint('concrete','#b3ab98'),'flrt',[.7,1])},
 // dark metal panels with a clerestory strip above
 pan(F,u,q,f){const w=f.w,v0=q.ff+(f.v||.0),v1=q.ff+f.h,c1=f.cl||[2.3,2.85],c=f.col||'#33404c',l=this.lod;this.hole(F,u-w/2,v0,u+w/2,Math.max(v1,q.ff+c1[1]),true)
  if(l<1)this.bx(F,u-w/2,v0,0,u+w/2,v1,.05,L.ribmetal,tint('ribmetal',c),'flrt',[.85,1]);else this.fq(F,u-w/2,v0,u+w/2,v1,.02,L.ribmetal,tint('ribmetal',c),1,F_NOSNOW,2)
  if(f.cl!==0){const n=Math.max(1,Math.round(w/1.5));this.frame(F,u-w/2,q.ff+c1[0],u+w/2,q.ff+c1[1],'#3a3d41');if(l>1)this.pane(F,u-w/2,q.ff+c1[0],u+w/2,q.ff+c1[1],'wrib','#3a3d41');else for(let i=0;i<n;i++)this.pane(F,u-w/2+w*i/n,q.ff+c1[0],u-w/2+w*(i+1)/n,q.ff+c1[1],'wpic','#3a3d41')}
  if(l<1)for(let i=1;i<w/1.5;i++)this.bx(F,u-w/2+i*1.5-.025,v0,.05,u-w/2+i*1.5+.025,v1,.085,L.trim,tint('trim',f.bat||'#28333d'),'flr',.9)},
 // overhead doors: n, w, h, col, row of lights
 bay(F,u,q,f){const n=f.n||1,w=f.w||3.66,h=f.h||3.66,sp=f.sp||w+.9,c=f.col||'#d9d6cd',l=this.lod;const g=Math.max(F.g(clamp(u-n*sp/2,0,F.len)),F.g(clamp(u+n*sp/2,0,F.len)),F.g(clamp(u,0,F.len)))+.03
  for(let i=0;i<n;i++){const x=u+(i-(n-1)/2)*sp;if(F.cov(clamp(x-w/2+.1,0,F.len))>g+1||F.cov(clamp(x+w/2-.1,0,F.len))>g+1||x-w/2<.05||x+w/2>F.len-.05)continue;const v1=Math.min(g+h,F.top(clamp(x,0,F.len))-.25),H=v1-g;this.hole(F,x-w/2,g,x+w/2,v1,true)
   if(l<1){this.bx(F,x-w/2-.14,g-.1,0,x-w/2,v1+.14,.07,L.trim,tint('trim',f.tr||'#c9c4b6'),'flr');this.bx(F,x+w/2,g-.1,0,x+w/2+.14,v1+.14,.07,L.trim,tint('trim',f.tr||'#c9c4b6'),'flr');this.bx(F,x-w/2,v1,0,x+w/2,v1+.14,.07,L.trim,tint('trim',f.tr||'#c9c4b6'),'flrtb')}
   else this.fq(F,x-w/2-.12,g,x+w/2+.12,v1+.12,.02,L.trim,tint('trim',f.tr||'#c9c4b6'),1,F_NOSNOW,2)
   const s=5,sh=H/s,li=f.li??2;for(let k=0;k<s;k++){const a=g+k*sh,b=a+sh,gl=f.full?k>0&&k<s:k==li;const lf=l?3:0,ww=l?.03:.012;if(!gl||l>1)this.fq(F,x-w/2,a,x+w/2,b,ww,L.trim,tint('trim',c),[.95,.95,.85,.85],F_NOSNOW,lf);else{const m=Math.round(w/.92);for(let j=0;j<m;j++)this.pane(F,x-w/2+w*j/m,a,x-w/2+w*(j+1)/m,b,'wpic',c)}
    if(l<1&&k)this.bx(F,x-w/2,a-.012,0,x+w/2,a+.012,.02,L.trim,tint('trim','#6d6a64'),'f',.7)}
   if(l<1){for(const e of[-1,1]){const p=x+e*(w/2+.3);if(p>.1&&p<F.len-.1)this.bx(F,p-.07,g-.2,.35,p+.07,g+1.0,.49,L.trim,tint('trim','#c9a227'),'flrtk',[.8,1])}
    this.bx(F,x-.12,v1+.32,.02,x+.12,v1+.42,.34,L.trim,tint('trim','#2c2e30'),'flrtb');this.bx(F,x-.09,v1+.29,.08,x+.09,v1+.32,.3,L.trim,tint('trim','#fff3d8'),'fb',1,F_LAMP);if(f.apron!==0)this.bx(F,x-w/2-.1,g-.5,0,x+w/2+.1,g-.02,.7,L.concrete,tint('concrete','#a9a69d'),'flrt',[.7,1])}}},
 door(F,u,q,f){const n=f.n||1,w=f.w||.95*n,h=2.13,c=f.col||'#6d7274',g=f.gr?F.g(u)+.06:q.ff;this.hole(F,u-w/2-.08,g,u+w/2+.08,g+h+.08,true);this.frame(F,u-w/2,g,u+w/2,g+h,f.fr||c);for(let i=0;i<n;i++)this.leaf(F,u-w/2+w*i/n,g,u-w/2+w*(i+1)/n,g+h,c,f.dt||'flush',i&1)
  if(f.can)this.canopyBox(F,u,g+f.can[1],w+(f.can[2]??.9),f.can[0],f.can[3]||.16,f.can[4]||this.S.tcx);if(this.lod<1){this.bx(F,u-.12,g+h+.22,0,u+.12,g+h+.36,.16,L.trim,tint('trim','#d8d8d2'),'flrtb',1,F_LAMP);if(!f.nost)this.steps(F,u,g-.02,w+.7,{D:1.3,norail:true})}},
 win(F,u,q,f){this.group(F,u,q.ff+(f.v??1),f.n||3,f.pw||1.15,f.h||1.5,f.fr||'#4a4d50',f.sc||'#b3aa98',f.lay)},
 blank(F,u,q,f){this.hole(F,u-f.w/2,q.ff-.2,u+f.w/2,q.ff+(f.h||9),false)},
 band(F,u,q,f){this.fbox(F,u-f.w/2,q.ff+f.v,u+f.w/2,q.ff+f.v+f.h,f.p||.06,f.lay||'trim',f.col||'#d5cfc0')},
 awn(F,u,q,f){const w=f.w,y=q.ff+(f.v||2.75),d=f.dp||1.1,h=f.h||.75,c=tint('trim',f.col||'#5a3036'),P=(a,v,o)=>{const p=this.fpt(F,a,o);return[p[0],v,p[1]]},a=u-w/2,b=u+w/2,k=Math.hypot(d,h),n=[F.nx*h/k,d/k,F.nz*h/k]
  const st=this.lod<1&&f.str?Math.max(2,Math.round(w/.4)):1,c2=tint('trim',f.str||'#e6e2d6');for(let i=0;i<st;i++){const p=a+w*i/st,r=a+w*(i+1)/st;this.q4(L.trim,i&1?c2:c,n,[...P(p,y,d),...P(r,y,d),...P(r,y+h,.03),...P(p,y+h,.03)],[0,0,1,0,1,.6,0,.6],1);this.q4(L.trim,i&1?c2:c,[F.nx,0,F.nz],[...P(p,y-.22,d),...P(r,y-.22,d),...P(r,y,d),...P(p,y,d)],[0,0,1,0,1,.1,0,.1],.95)}
  for(const s of[0,1]){const x=s?b:a,A=P(x,y,d),B=P(x,y,.0),C=P(x,y+h,.0),t=s?1:-1,Q=s?[...A,...B,...C,...C]:[...B,...A,...C,...C];this.q4(L.trim,c,[F.tx*t,0,F.tz*t],Q,[0,0,1,0,.5,1,.5,1],.85)}}}
Object.assign(Gen.prototype,{
 fseed(){return this.r()*256|0},
 facInit(b,o){const f=o&&o.fac||(o&&o.win=='store'?'shop':b.c=='school'?'school':null);return f?typeof f=='string'?{st:f}:f:null},
 polyRuns(q,F){const N=Math.max(2,Math.ceil(F.len/.4)),R=[];let a=null;for(let i=0;i<=N;i++){const u=F.len*i/N,p=this.fpt(F,clamp(u,.05,F.len-.05),.16),f=this.solid(p[0],p[1],q,0)<q.r-.12;if(f&&a==null)a=u;if((!f||i==N)&&a!=null){if(u>a)R.push([a,u]);a=null}}return R},
 facParts(b,fc){let p=b.p;if(fc.drop)p=fc.drop=='all'?[]:p.filter((_,i)=>!fc.drop.includes(i));if(fc.add)p=p.concat(fc.add.map(a=>a.pts?{x:0,z:0,a:0,l:0,w:0,t:'poly',e:a.r,r:a.r,pts:a.pts.map((v,i)=>v+(i&1?b.z:b.x))}:{x:b.x+a.x,z:b.z+a.z,a:a.a,l:a.l,w:a.w,t:a.t||'flat',e:a.e??a.r,r:a.r}));return p},
 facStyle(q){const fc=this.S.fac;if(!fc)return null;if(q.fs)return q.fs;let n=fc.st;if(Array.isArray(n)){let x=q.x,z=q.z;if(q.t=='poly'){x=(q.bb[0]+q.bb[2])/2;z=(q.bb[1]+q.bb[3])/2}let bd=1e9,m=null;for(const s of n){const d=Math.hypot(this.b.x+s[0]-x,this.b.z+s[1]-z);if(d<bd){bd=d;m=s[2]}}n=m}return q.fs=FAC[n]||FAC.plain},
 facSet(q){const S=this.S,st=this.facStyle(q);if(!st)return;S.st=st;if(!S.o0)S.o0=[S.wall,S.wc,S.wl,S.tc,S.frc,S.fl,S.fc,S.trim];else[S.wall,S.wc,S.wl,S.tc,S.frc,S.fl,S.fc,S.trim]=S.o0
  if(st.wall){S.wall=st.wall[0];S.wl=L[S.wall];S.wc=tint(S.wall,st.wall[1])}if(st.tc){S.trim=st.tc;S.tc=tint('trim',st.tc)}if(st.roof)S.frc=tint('flatroof',st.roof);S.tcx=st.cc||S.trim;S.fd=st.fd;S.fl=L.concrete;S.fc=tint('concrete','#8f8b81')},
 /** each feature goes to the nearest parallel wall */
 facPlace(){const S=this.S,fc=S.fac;if(!fc||!fc.ft)return;const W=[];for(const q of this.P){if(q.op||q.up_||q.pent)continue;if(q.t=='poly'){for(const F of this.polyEdges(q))W.push([q,F])}else for(let k=0;k<4;k++)W.push([q,this.side(q,k)])}
  S.ft=[];for(const f of fc.ft){const x=this.b.x+f.x,z=this.b.z+f.z,nx=Math.cos(f.a),nz=Math.sin(f.a);let b=null;for(const[q,F]of W){if(F.nx*nx+F.nz*nz<.93)continue;const u=(x-F.x)*F.tx+(z-F.z)*F.tz,w=Math.abs((x-F.x)*F.nx+(z-F.z)*F.nz);if(w>(f.tol||2.2)||u<.2||u>F.len-.2)continue;const c=this.covAt(q,F,u)>S.ff+1.4?6:0,d=w+c;if(!b||d<b[0])b=[d,q,F.ei??F.k,u]}if(b)S.ft.push({f,q:b[1],k:b[2],u:b[3]})}},
 polyEdges(q){const P=q.pts,n=P.length/2;let A=0;for(let i=0,j=n-1;i<n;j=i++)A+=P[j*2]*P[i*2+1]-P[i*2]*P[j*2+1];const o=[];for(let i=0;i<n;i++)o.push(A>0?i:n-1-i);const pt=i=>[P[o[(i+n)%n]*2],P[o[(i+n)%n]*2+1]],R=[];for(let i=0;i<n;i++){const a=pt(i),b=pt(i+1),dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);if(len<.05)continue;const nx=dz/len,nz=-dx/len;R.push({x:b[0],z:b[1],nx,nz,tx:nz,tz:-nx,len,k:9,ei:100+i,q})}return R},
 hole(F,u0,v0,u1,v1,full){F.occ.push([u0-.12,u1+.12,v0-.1,v1+.1]);if(full)(F.gap=F.gap||[]).push([u0-.12,u1+.12,v0,v1])},
 /** what is behind store glass: 4 bits picture (mostly none, some shades and blinds), 2 bits kind of store, 2 bits chance */
 shopSeed(){const S=this.S,r=this.fseed(),k=S.st&&S.st.shop?(S.k4*4|0)&3:2;return(r<168?3:r<200?11:r<222?7:r<238?15:14)|k<<4|(r&3)<<6},
 pane(F,u0,v0,u1,v1,lay,c){const l=this.lod;this.fq(F,u0,v0,u1,v1,l?.03:.012,L[lay],typeof c=='string'?tint(lay,c):c,l?1:[1,1,.8,.8],F_NOSNOW|(l<1&&this.whole&&(u1-u0)*(v1-v0)>.3&&!this.whole(v0)?F_BROKEN:0)|F_SHOP,l?4:1,this.shopSeed(),true)},
 frame(F,u0,v0,u1,v1,c,a=.07){const t=L.trim,k=tint('trim',c);if(this.lod>0){if(this.lod<2)this.fq(F,u0-a,v0-a*.5,u1+a,v1+a,.02,t,k,.95,F_NOSNOW,2);return}this.bx(F,u0-a,v0,0,u0,v1,.05,t,k,'flr');this.bx(F,u1,v0,0,u1+a,v1,.05,t,k,'flr');this.bx(F,u0-a,v1,0,u1+a,v1+a,.055,t,k,'flrtb',.95)},
 leaf(F,u0,v0,u1,v1,c,ty,m){const l=this.lod,w=u1-u0,z=l?.03:.014,lf=l?4:1;if(ty=='glass'){this.pane(F,u0,v0,u1,v1,'wpic',c);if(l<1){this.bx(F,u0+.03,v0,.0,u1-.03,v0+.22,.035,L.trim,tint('trim',c),'ft',.9);this.bx(F,u0+.08,v0+1.0,.03,u1-.08,v0+1.05,.09,L.trim,tint('trim','#c4c7c8'),'ftb')}return}
  this.fq(F,u0+.015,v0,u1-.015,v1,z,L.trim,tint('trim',c),[1,1,.88,.88],F_NOSNOW,lf);if(l>1)return;const x=m?u0+w*.18:u1-w*.18-.17;if(ty!='solid'){if(l<1)this.bx(F,x-.03,v0+1.12,0,x+.2,v0+1.78,.022,L.trim,tint('trim','#4c5052'),'flrtb');this.fq(F,x,v0+1.15,x+.17,v0+1.75,z+.012,L.wpic,tint('wpic','#4c5052'),1,F_NOSNOW,lf+1,this.fseed(),true)}
  if(l<1){const h=m?u0+.09:u1-.09;this.bx(F,h-.02,v0+.9,.014,h+.02,v0+1.2,.075,L.trim,tint('trim','#b9bcbd'),'flrtb');this.bx(F,u0,v0,.0,u1,v0+.2,.02,L.trim,tint('trim','#8d9092'),'ft',.9)}},
 fbox(F,u0,v0,u1,v1,w,lay,col){const c=tint(lay,col);if(this.lod<1)this.bx(F,u0,v0,0,u1,v1,w,L[lay],c,w>.05?'flrtb':'ft',[.95,1]);else this.fq(F,u0,v0,u1,v1,Math.min(.03,w),L[lay],c,1,0,this.lod>1?3:2)},
 canopyBox(F,u,y,w,d,h,col,post){const t=L.trim,c=tint('trim',col||'#2b2e33');this.bx(F,u-w/2,y,0,u+w/2,y+h,d,t,c,'flrtb',[.75,1]);if(this.lod<1){this.bx(F,u-w/2-.03,y+h-.06,0,u+w/2+.03,y+h+.03,d+.04,t,tint('trim','#5b5f62'),'flrt');for(const s of w>4?[-.3,0,.3]:[0])this.bx(F,u+s*w-.14,y-.02,d*.45,u+s*w+.14,y+.0,d*.45+.28,t,tint('trim','#fff6e0'),'b',1,F_LAMP)}
  if(post&&this.lod<2)for(let i=0;i<post;i++){const x=u-w/2+.25+(w-.5)*i/(post-1),p=this.fpt(F,x,d-.25),g=this.env.ground(p[0],p[1]);this.bx(F,x-.09,g-.3,d-.34,x+.09,y,d-.16,t,tint('trim','#7f8486'),'flrk',[.7,.8])}},
 /** free stretches of a wall at elevation y, minus the gaps that reach y */
 runsAt(F,y,y1){const N=Math.max(4,Math.ceil(F.len/.5)),R=[];let a=null;for(let i=0;i<=N;i++){const u=F.len*i/N,c=clamp(u,.06,F.len-.06),f=F.cov(c)<y+.05&&F.top(c)>y1-.02;if(f&&a==null)a=u;if((!f||i==N)&&a!=null){if(u-a>.3)R.push([a,u]);a=null}}
  let o=R;for(const g of F.gap||[]){if(g[3]<=y+.02||g[2]>=y1-.02)continue;const n=[];for(const[p,q]of o){if(g[1]<=p||g[0]>=q){n.push([p,q]);continue}if(g[0]-p>.12)n.push([p,g[0]]);if(q-g[1]>.12)n.push([g[1],q])}o=n}return o},
 group(F,u,v,n,pw,h,fr,sc,lay){const w=n*pw;if(!this.fits(F,u-w/2-.1,v-.1,u+w/2+.1,v+h+.12))return false;F.nw=(F.nw||0)+1;this.occ(F,u-w/2-.15,v-.15,u+w/2+.15,v+h+.15);const l=this.lod;this.frame(F,u-w/2,v,u+w/2,v+h,fr,.06)
  if(l<1){for(let i=0;i<n;i++){const a=u-w/2+pw*i;if(h>1.25){this.pane(F,a,v+h*.3,a+pw,v+h,'wpic',fr);this.pane(F,a,v,a+pw,v+h*.3,'wpic',fr)}else this.pane(F,a,v,a+pw,v+h,'wpic',fr);if(i)this.bx(F,a-.025,v,0,a+.025,v+h,.04,L.trim,tint('trim',fr),'flr')}
   this.bx(F,u-w/2-.12,v-.13,0,u+w/2+.12,v,.1,L.concrete,tint('concrete',sc),'flrtb')}
  else if(l<2){const m=Math.max(1,Math.round(n/2));for(let i=0;i<m;i++)this.pane(F,u-w/2+w*i/m,v,u-w/2+w*(i+1)/m,v+h,n>1?'wslide':'wpic',fr);this.fq(F,u-w/2-.1,v-.13,u+w/2+.1,v,.03,L.concrete,tint('concrete',sc),1,F_NOSNOW,3)}
  else this.pane(F,u-w/2,v,u+w/2,v+h,n>2?'wrib':n>1?'wslide':'wpic',fr);return true},
 facWall(q,F){const S=this.S,st=S.st,len=F.len,l=this.lod,b=this.b,top=F.top(len/2),hd=q.t!='flat';if(len<.9)return
  if(!S.fac.ft&&!st.shop&&!S.frontDone&&q===S.fq&&F.k===S.fk&&len>4){S.frontDone=true;FT.glz.call(this,F,len/2,q,{w:Math.min(6,len-1.4),d:2,h:2.65,can:[2.4,2.75,1.6,.3],mat:2.4})}
  for(const p of S.ft||[])if(p.q===q&&p.k==(F.ei??F.k)){const fn=FT[p.f.k];fn&&fn.call(this,F,p.u,q,p.f)}
  for(const[a,c,col,lay,w]of st.bands||[]){const v0=a<0?top+a:q.ff+a,v1=c<0?top+c:q.ff+c;if(v1-v0<.05||v1>top||a>=0&&c>=0&&l>1&&c<.5)continue;const y0=a==0?Math.min(F.gmin,q.ff)-.05:v0;for(const[u0,u1]of this.runsAt(F,Math.max(v0,q.ff),v1))this.fbox(F,u0-(u0<.02&&w>.05?w:0),y0,u1+(u1>len-.02&&w>.05?w:0),v1,w,lay,col)}
  if(st.shop&&this.shopWall(q,F))return
  const W=st.win,room=top-(st.fd||.2)-q.ff
  if(W&&len>W.pw+.8){const rows=Math.max(1,Math.min(st.rows||1,q.nf)),h=Math.min(W.h,room-W.y-.3);if(h>.5)for(let r=0;r<rows;r++){const v=q.ff+r*q.sh+W.y;for(const[a,c]of this.freeRuns(F,v-.12,v+h+.12)){const L0=c-a;if(L0<W.pw+.7)continue;let n=W.n,g=W.gap;if(L0<n*W.pw+1.2)n=Math.max(1,Math.floor((L0-.9)/W.pw));const B=n*W.pw+g,m=Math.max(1,Math.floor((L0-.6+g*.4)/B)),x0=a+(L0-m*B)/2;for(let i=0;i<m;i++)this.group(F,x0+(i+.5)*B,v,n,W.pw,h,st.fr,st.sill)}}}
  if(st.std){for(let f=0;f<Math.min(q.nf,st.rows||1);f++)for(const[a,c]of this.freeRuns(F,this.fl(q,f)+.8,this.fl(q,f)+2.1)){const m=Math.max(1,Math.round((c-a)/st.std));if(c-a>1.6)for(let i=0;i<m;i++)this.std(F,a+(c-a)*(i+.5)/m,this.fl(q,f),Math.min(2.2,q.sh-.35),{shut:false})}}
  if(st.sparse){for(const[a,c]of this.freeRuns(F,q.ff+1.1,q.ff+2.3))if(c-a>2.4){const m=Math.min(4,Math.floor((c-a)/4.5)+1);for(let i=0;i<m;i++)this.group(F,a+(c-a)*(i+.5)/m,q.ff+1.15,2,.8,1.1,'#5a5e60','#aaa496')}}
  if(st.louv&&l<2&&len>5)for(let i=0;i<2;i++){const u=len*(.3+i*.4);if(this.fits(F,u-.7,q.ff+1.4,u+.7,q.ff+2.6)){this.frame(F,u-.7,q.ff+1.4,u+.7,q.ff+2.6,'#4a4d50');this.fq(F,u-.7,q.ff+1.4,u+.7,q.ff+2.6,l?.03:.012,L.shutter,tint('shutter','#5d6163'),.9,F_NOSNOW,l?3:1,0,true)}}
  if(st.joint&&l<1)for(let u=st.joint*.7;u<len-1;u+=st.joint){const c=F.cov(u);if(c<top-1)this.bx(F,u-.012,Math.max(q.ff,c),0,u+.012,top-(st.fd||.3),.006,L.trim,tint('trim','#4a3a34'),'f',.8)}
  if(l<1&&len>9&&q.t=='flat'&&!st.shop&&F.k!=9){const u=len-.7,c=F.cov(u);if(c<q.ff+.3&&this.fits(F,u-.12,q.ff+.3,u+.12,q.ff+2)){this.bx(F,u-.055,F.g(u)+.1,0,u+.055,top-(st.fd||.3),.09,L.trim,tint('trim','#6f6a62'),'flr',[.85,1])}}
  if(hd)this.attic(q,F)},
 /** stretches with no opening between v0 and v1 */
 freeRuns(F,v0,v1){const N=Math.max(4,Math.ceil(F.len/.25)),R=[];let a=null;for(let i=0;i<=N;i++){const u=clamp(F.len*i/N,.05,F.len-.05);let f=F.cov(u)<v0&&F.top(u)>v1+.1&&F.g(u)<v0-.1;if(f)for(const o of F.occ)if(u>o[0]&&u<o[1]&&v0<o[3]&&v1>o[2]){f=false;break}if(f&&a==null)a=u;if((!f||i==N)&&a!=null){if(u-a>.5)R.push([a,u]);a=null}}return R},
 /** shop fronts: glazing between piers over a low wall, glass doors, sign board, back doors */
 shopWall(q,F){const S=this.S,o=this.o||{},sp=o.shop||{},l=this.lod,top=F.top(F.len/2),br=S.wall=='brick',fr=sp.fr||(S.k0<.5?'#3a3c3e':'#a4a7a8');const isF=(q===S.fq&&F.k===S.fk)||F.role=='front'&&F.len>4;const eave=Math.min(top,F.k>1&&q.t!='flat'?q.eave+.2:top)
  if(isF||sp.wrap&&F.role=='side'&&q===S.fq){const hh=Math.min(2.75,Math.max(eave-q.ff-.75,Math.min(2.1,eave-q.ff-.3)));if(hh<1.7)return false;let did=0
   for(const[a,c]of this.freeRuns(F,q.ff+.3,q.ff+hh)){const L0=c-a;if(L0<2.2)continue;const n=Math.max(1,Math.round((L0-.6)/(sp.bay||3.3))),bay=(L0-.5)/n,pw=.42,every=Math.max(2,Math.round((sp.door||11)/bay)),off=n>2?(S.k1*Math.min(n,every))|0:0;let k=0
    for(let i=0;i<n;i++){const u=a+.25+(i+.5)*bay,w=bay-pw,dr=isF&&(n==1||i%every==off);if(dr){FT.glz.call(this,F,u,q,{w,h:hh,n:Math.max(2,Math.round(w/.98)),d:w>2.6||w<2.1?1:1,fr,at:w>2.6?Math.round(w/.98)-2:0,mat:1.5});k++}
     else{const v=sp.knee??.5;this.hole(F,u-w/2,q.ff+v,u+w/2,q.ff+hh,false);this.frame(F,u-w/2,q.ff+v,u+w/2,q.ff+hh,fr);const m=Math.max(1,Math.round(w/1.5));if(l>1)this.pane(F,u-w/2,q.ff+v,u+w/2,q.ff+hh,m>1?'wslide':'wpic',fr);else for(let j=0;j<m;j++)this.pane(F,u-w/2+w*j/m,q.ff+v,u-w/2+w*(j+1)/m,q.ff+hh,'wpic',fr)
      if(l<1){this.bx(F,u-w/2-.08,q.ff+v-.09,0,u+w/2+.08,q.ff+v,.09,br?L.granite:L.trim,br?tint('granite','#a9a59b'):S.tc,'flrtb')}if(sp.kneec)this.fbox(F,a+.25+i*bay,q.ff-.1,a+.25+(i+1)*bay,q.ff+v-.09,.035,'brick',sp.kneec);if(l<1&&this.shut)this.shut(F,u-w/2,q.ff+v,u+w/2,q.ff+hh)}
     if(l<1&&i&&!br)this.bx(F,u-bay/2-pw/2+.03,q.ff,0,u-bay/2+pw/2-.03,q.ff+hh+.1,.05,L.trim,S.tc,'flr',[.9,1])}
    did+=L0
    const y0=q.ff+hh+.12,y1=Math.min(y0+(sp.sb||.82),eave-.12);if(y1-y0>.35){this.fbox(F,a+.05,y0,c-.05,y1,.11,'trim',sp.sbc||'#d9d3c4');if(l<1){this.bx(F,a,y1,0,c,y1+.09,.2,L.trim,S.tc,'flrtb');this.bx(F,a,y0-.05,0,c,y0+.03,.14,L.trim,S.tc,'flrtb')}}
    if(sp.awn)FT.awn.call(this,F,(a+c)/2,q,{w:L0-.3,v:hh-.15,dp:1.15,h:.55,col:sp.awn,str:sp.str})}
   if(did){S.frontDone=true;return true}return false}
  if(F.role=='back'){const g=F.len;for(const[a,c]of this.freeRuns(F,q.ff+.1,q.ff+2.2)){let u=a+1.2;for(let i=0;u<c-1&&i<6;i++,u+=Math.max(5,(c-a)/5))FT.door.call(this,F,u,q,{col:'#77746b',dt:'solid',nost:true});if(c-a>9&&!S.dock){S.dock=1;FT.bay.call(this,F,c-2.6,q,{n:1,w:2.7,h:2.7,col:'#b9b6ab',li:9,apron:0})}}return true}
  for(const[a,c]of this.freeRuns(F,q.ff+.9,q.ff+2.2))if(c-a>3)this.group(F,a+Math.min(3,(c-a)/2),q.ff+1,2,1,1.2,fr,'#a9a59b');return true}})
function ears(V){const n=V.length,I=[];let A=0;for(let i=0,j=n-1;i<n;j=i++)A+=V[j][0]*V[i][1]-V[i][0]*V[j][1];for(let i=0;i<n;i++)I.push(A>0?n-1-i:i);const out=[];let g=0
 const cr=(a,b,c)=>(V[b][0]-V[a][0])*(V[c][1]-V[a][1])-(V[b][1]-V[a][1])*(V[c][0]-V[a][0])
 while(I.length>3&&g++<2000){let ok=false;for(let i=0;i<I.length;i++){const a=I[(i+I.length-1)%I.length],b=I[i],c=I[(i+1)%I.length];if(cr(a,b,c)>=0)continue;let inn=false;for(const p of I){if(p==a||p==b||p==c)continue;if(cr(a,b,p)<0&&cr(b,c,p)<0&&cr(c,a,p)<0){inn=true;break}}if(inn)continue;out.push([a,b,c]);I.splice(i,1);ok=true;break}if(!ok)break}
 if(I.length>=3)for(let i=2;i<I.length;i++)out.push([I[0],I[i-1],I[i]]);return out}

// ================================================================ tile environment from sections
export function parseHGT(buf,off=0){const n=66049,b=new Uint8Array(buf,off,n*2),v=new Int32Array(n),o=new Float32Array(n);for(let y=0,i=0;y<257;y++)for(let x=0;x<257;x++,i++){const z=b[i]|b[i+n]<<8;let r=(z>>>1)^-(z&1);const a=x?v[i-1]:0,c=y?v[i-257]:0,d=x&&y?v[i-258]:0;let q=r+a+c-d;q=((q+32768)&65535)-32768;if(!x&&!y&&q<0)q+=65536;v[i]=q;o[i]=q*.02}return o}
export function makeEnv(hgt,spl){const cover=spl?(x,z)=>{const c=x+256|0,r=z+256|0;return c<0||r<0||c>511||r>511?-1:spl[r*512+c]}:()=>-1
 const E={cover,hgt,b:null,ground(x,z){if(!hgt){const b=E.b;return b?(b.y+b.y1)/2:0}let u=clamp((x+256)/2,0,255.999),v=clamp((z+256)/2,0,255.999);const i=u|0,j=v|0;u-=i;v-=j;const k=j*257+i;return(hgt[k]*(1-u)+hgt[k+1]*u)*(1-v)+(hgt[k+257]*(1-u)+hgt[k+258]*u)*v}};return E}
/** collision footprints of a tile's buildings, tile-local: [{id,poly:[x,z,...],y0,y1}] with walls inset from the eaves */
export function footprints(list){const o=[];for(const b of list){if(b.c=='canopy')continue;if(b.foot){for(const poly of b.foot)o.push({id:b.id,poly,y0:b.y-1,y1:Math.max(...b.p.map(p=>p.r))});continue}const k=b.c=='shed'?.12:.28;for(const p of b.p){if(p.op||p.base&&p.base>b.y1+2)continue;let poly;if(p.t=='poly')poly=p.pts.slice();else{const c=Math.cos(p.a),s=Math.sin(p.a),l=p.l/2-k*.7,w=p.w/2-k;poly=[];for(const[a,t]of[[-l,-w],[l,-w],[l,w],[-l,w]])poly.push(p.x+c*a-s*t,p.z+s*a+c*t)}o.push({id:b.id,poly,y0:b.y-1,y1:p.r})}}return o}
