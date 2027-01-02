// Request handler shared by the worker and the main-thread fallback.
import {Gen,LAYERS,footprints,parseHGT,makeEnv} from './houses_gen.js'
import {install} from './houses_dress.js'
import {installHome} from './homestead.js'
import {planOf} from './homeplan.js'
install(Gen);installHome(Gen)
const T=new Map(),G=new Gen(),dec=new TextDecoder()
function pack(B){const s=B.slice();let a=1e9,b=1e9,c=1e9,d=-1e9,e=-1e9,f=-1e9;for(let i=0;i<s.pos.length;i+=3){const x=s.pos[i],y=s.pos[i+1],z=s.pos[i+2];if(x<a)a=x;if(x>d)d=x;if(y<b)b=y;if(y>e)e=y;if(z<c)c=z;if(z>f)f=z}
 s.sphere=[(a+d)/2,(b+e)/2,(c+f)/2,Math.hypot(d-a,e-b,f-c)/2];return s}
const buffers=s=>[s.pos.buffer,s.nrm.buffer,s.uv.buffer,s.col.buffer,s.ext.buffer,s.idx.buffer]
/** returns [reply, transferList] */
export function handle(m){
 if(m.op=='tile'){const all=(JSON.parse(dec.decode(m.bld)).b||[]).map(planOf),b=all.filter(x=>x.p&&x.p.length&&!(m.over&&m.over[x.id]&&m.over[x.id].hide));const hgt=m.hgt?parseHGT(m.hgt):null
  T.set(m.key,{b,over:m.over,env:makeEnv(hgt,m.spl?new Uint8Array(m.spl):null)})
  const info=new Float32Array(b.length*4);b.forEach((x,i)=>{let r=0;for(const p of x.p)if(p.t!='poly')r=Math.max(r,Math.hypot(p.x-x.x,p.z-x.z)+Math.hypot(p.l,p.w)/2);else for(let k=0;k<p.pts.length;k+=2)r=Math.max(r,Math.hypot(p.pts[k]-x.x,p.pts[k+1]-x.z));info.set([x.x,x.y,x.z,r],i*4)})
  return[{key:m.key,info,ids:b.map(x=>x.id),foot:footprints(all.filter(x=>x.p&&x.p.length))},[info.buffer]]}
 const t=T.get(m.key);if(!t)return[{none:true},[]]
 if(m.op=='drop'){T.delete(m.key);return[{},[]]}
 if(m.op=='lod'){// whole tile merged, one index range per building
  G.B.reset();const n=t.b.length,ranges=new Uint32Array(n*2),anch={};for(let i=0;i<n;i++){t.env.b=t.b[i];const a=G.B.ni;safe(t.b[i],m.lod,t);if(m.lod==2&&t.over&&t.over[t.b[i].id]&&t.over[t.b[i].id].sign)anch[i]=G.S.anchor;ranges[i*2]=a;ranges[i*2+1]=G.B.ni-a}
  const s=pack(G.B);s.ranges=ranges;s.anch=anch;return[s,[...buffers(s),ranges.buffer]]}
 if(m.op=='one'){G.B.reset();t.env.b=t.b[m.i];safe(t.b[m.i],0,t);const s=pack(G.B);s.yard=G.Y||[];s.graf=G.A||[];s.info=m.dbg?{S:{yr:G.S.yr,wall:G.S.wall,col:G.S.col,w:G.S.w,ff:G.S.ff,nf:G.S.nf,sh:G.S.sh}}:null;return[s,buffers(s)]}
}
function safe(b,lod,t){const v=G.B.nv,i=G.B.ni;try{G.build(b,lod,t.env,t.over)}catch(e){G.B.nv=v;G.B.ni=i;console.warn('house',b.id,String(e.stack).slice(0,300))}}

/** builds the two texture arrays from the 6 atlas sheets: A = albedo rgb + roughness, B = normal xy, tint mask, glass mask */
const COLS=6
export async function textures(base,S,idle){const names=['a','nx','ny','r','t','g'],n=LAYERS.length
 const half=S<=256,N=half?256:512; // small arrays come from the half-size sheets, so the big ones are never unpacked
 const bm=await Promise.all(names.map(async k=>{const r=await fetch(`${base}tex/${half?'s/':''}house_${k}.webp`);if(!r.ok)throw Error('house_'+k);return createImageBitmap(await r.blob(),{colorSpaceConversion:'none',premultiplyAlpha:'none'})}))
 const A=new Uint8Array(S*S*4*n),B=new Uint8Array(S*S*4*n),cv=typeof OffscreenCanvas!='undefined'?new OffscreenCanvas(S,S):Object.assign(document.createElement('canvas'),{width:S,height:S}),g=cv.getContext('2d',{willReadFrequently:true})
 for(let l=0;l<n;l++){const sx=(l%COLS)*N,sy=(l/COLS|0)*N,o=S*S*4*l
  for(let k=0;k<6;k++){g.drawImage(bm[k],sx,sy,N,N,0,0,S,S);const d=new Uint32Array(g.getImageData(0,0,S,S).data.buffer),T=k==0||k==3?A:B,c=k==1?0:k==2?1:k==4?2:3
   for(let y=0;y<S;y++){let p=y*S,q=o+(S-1-y)*S*4;// row 0 of the array = bottom (v up)
    if(k==0)for(let x=0;x<S;x++,p++,q+=4){const v=d[p];T[q]=v;T[q+1]=v>>8;T[q+2]=v>>16}
    else for(let x=0;x<S;x++,p++,q+=4)T[q+c]=d[p]}}
  if(idle)await idle()}
 bm.forEach(b=>b.close());return{A,B}}
