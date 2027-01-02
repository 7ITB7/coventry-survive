// Tile streaming: fetch -> worker decode -> terrain -> layer modules, in small slices, nearest and ahead first.
import {LK} from './look.js';
import {prune} from './homeplan.js';
export async function makeDecoder(base){ // blob worker built from decode.js; falls back to the main thread
  const M=await import('./decode.js'); let src=null; try{src=await (await fetch(base+'js/decode.js')).text();}catch{}
  const main={tile:(b,l)=>M.decodeTile(b,l),grow:async(c,x,z)=>({nc:M.groom(c,x,z)}),tex:(a,h,S,n)=>M.decodeTex(a,h,S,n),far:b=>M.decodeFar(b),sections:M.sections};
  if(!src) return main;
  const code=src.replace(/^export /gm,'')+`\nself.onmessage=async e=>{const {id,op,a}=e.data;try{const r=await({tile:decodeTile,tex:decodeTex,far:decodeFar,grow:(c,x,z)=>({nc:groom(c,x,z)})}[op])(...a);const t=[];const f=o=>{for(const k in o){const v=o[k];if(v instanceof ArrayBuffer)t.push(v);else if(ArrayBuffer.isView(v))t.push(v.buffer);else if(v&&typeof v==='object'&&k!=='sec')f(v);}};f(r);self.postMessage({id,r},[...new Set(t)]);}catch(x){self.postMessage({id,err:String(x&&x.stack||x)});}};`;
  const mk=()=>{ const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'})); const w=new Worker(url),jobs=new Map(); let id=0,dead=false; w.onmessage=e=>{const j=jobs.get(e.data.id);jobs.delete(e.data.id);e.data.err?j[1](Error(e.data.err)):j[0](e.data.r);}; w.onerror=e=>{dead=true;for(const j of jobs.values())j[1](Error('worker '+(e.message||'failed')));jobs.clear();}; return {n:()=>jobs.size,dead:()=>dead,run:(op,a,tr)=>new Promise((y,n)=>{if(dead)return n(Error('worker dead'));jobs.set(++id,[y,n]);w.postMessage({id,op,a},tr);})}; };
  let ws=[]; try{ws=[mk(),mk()];}catch(e){console.warn('no worker',e);return main;}
  const run=async(op,a)=>{const w=ws.filter(x=>!x.dead()).sort((p,q)=>p.n()-q.n())[0]; if(!w)return main[op](...a); const copy=a.map(x=>x); try{return await w.run(op,copy,[]);}catch(e){ if(/worker/.test(String(e)))return main[op](...a); throw e; }};
  return {tile:(b,l)=>run('tile',[b,l]),grow:(...a)=>run('grow',a),tex:(...a)=>run('tex',a),far:b=>run('far',[b]),sections:M.sections};
}
export async function fetchBuf(url,{tries=4,signal,onProgress}={}){ let e; for(let k=0;k<tries;k++){ try{const r=await fetch(url,{signal}); if(!r.ok){ if(r.status===404||r.status===410)throw Object.assign(Error('404 '+url),{fatal:true}); throw Error(r.status+' '+url);} 
    if(onProgress&&r.body){const L=+r.headers.get('content-length')||0,rd=r.body.getReader(),ch=[];let n=0;for(;;){const {done,value}=await rd.read();if(done)break;ch.push(value);n+=value.length;onProgress(n,L);}const o=new Uint8Array(n);let p=0;for(const c of ch){o.set(c,p);p+=c.length;}return o.buffer;}
    return await r.arrayBuffer(); }catch(x){e=x; if(x.fatal||x.name==='AbortError')throw x; await new Promise(r=>setTimeout(r,400*2**k+Math.random()*300));} } throw e; }
const RAD=[650,850,1100,1400];
export function createStream(ctx,{index,terrain,far,water,decoder,modules,emit}){
  const {THREE,scene,base}=ctx, have=new Map(index.tiles.map(([i,j])=>[i+'_'+j,{i,j}])), live=new Map(); let busy=0,prev={x:0,z:0},vel={x:0,z:0},paused=false,radius=RAD[ctx.quality],building=false; const queue=[],focus={x:0,z:0};
  const dist=(i,j,x,z)=>{const cx=-7680+512*(i+.5),cz=-7168+512*(j+.5);return Math.hypot(Math.max(0,Math.abs(x-cx)-256),Math.max(0,Math.abs(z-cz)-256));};
  // released copies hold 2x2 tiles per file (index.blocks); the last few files stay in memory (compressed) for the neighbours
  const blk=new Map(); const tileBuf=async(i,j,k,signal)=>{ if(!index.blocks)return fetchBuf(`${base}world/t/${k}.bin?v=${index.v}`,{signal}); const b=(i>>1)+'_'+(j>>1); let p=blk.get(b); if(p)blk.delete(b); else p=fetchBuf(`${base}world/b/${b}.bin?v=${index.v}`); blk.set(b,p); if(blk.size>20)blk.delete(blk.keys().next().value); let a; try{a=await p;}catch(e){blk.delete(b);throw e;} const d=new DataView(a),n=d.getUint32(4,true); for(let q=0;q<n;q++){const o=8+12*q; if(d.getUint16(o,true)===i&&d.getUint16(o+2,true)===j){const s=d.getUint32(o+4,true);return a.slice(s,s+d.getUint32(o+8,true));}} throw Error('tile not in block '+k); };
  const S={live,index,radius:()=>radius,setRadius(r){radius=r;},stats:{loaded:0,bytes:0,fail:0},
    tileAt(x,z){return live.get(Math.floor((x+7680)/512)+'_'+Math.floor((z+7168)/512));},
    exists:(i,j)=>have.has(i+'_'+j),
    /** share of wanted tiles that are ready, near ones only when r is given */
    progress(p,r=radius){let n=0,k=0;for(const {i,j} of have.values()){if(dist(i,j,p.x,p.z)>r)continue;n++;const t=live.get(i+'_'+j);if(t&&(t.state==='ready'||t.state==='failed'))k++;else if(t&&t.frac)k+=t.frac;}return n?k/n:1;},
    update(dt,p){ if(paused)return; focus.x=p.x;focus.z=p.z; if(dt>0){const k=Math.min(1,dt*2);vel.x+=((p.x-prev.x)/dt-vel.x)*k;vel.z+=((p.z-prev.z)/dt-vel.z)*k;const s=Math.hypot(vel.x,vel.z);if(s>90){vel.x*=90/s;vel.z*=90/s;}} prev.x=p.x;prev.z=p.z;
      for(const t of live.values()){const d=dist(t.i,t.j,p.x,p.z); if(d>radius+300)drop(t); else if(d<40&&!t.shown&&!ctx.loading&&t.state==='build'&&t.ter)show(t);} // ground first where the traveller stands
      if(busy<4&&queue.length<5){ let best=null,bd=1e9; const ax=p.x+vel.x*7,az=p.z+vel.z*7; for(const e of have.values()){const k=e.i+'_'+e.j;if(live.has(k)||(e.retry&&e.retry>performance.now()))continue;const d0=dist(e.i,e.j,p.x,p.z);if(d0>radius)continue;const d=d0*.6+dist(e.i,e.j,ax,az)*.4+Math.hypot(p.x-(-7680+512*(e.i+.5)),p.z-(-7168+512*(e.j+.5)))*.05;if(d<bd){bd=d;best=e;}} if(best)load(best); }
      if(!building&&queue.length){building=true;build().finally(()=>building=false);} },
    clear(){for(const t of [...live.values()])drop(t);},
    pause(v){paused=v;}, each(f){for(const t of live.values())if(t.state==='ready')f(t);} };
  function load(e){ const {i,j}=e,k=i+'_'+j,t={i,j,cx:-7680+512*(i+.5),cz:-7168+512*(j+.5),group:null,sec:null,user:{},state:'load',ab:new AbortController(),frac:0}; live.set(k,t); busy++;
    (async()=>{ const raw=await tileBuf(i,j,k,t.ab.signal); S.stats.bytes+=raw.byteLength; const d=await decoder.tile(raw,LK.x?[t.cx,t.cz]:null); if(t.gone)return; t.nc=d.nc; t.frac=.4; t.d=d; queue.push(t); })()
     .catch(x=>{ if(t.gone)return; console.warn('tile',k,String(x).slice(0,160)); S.stats.fail++; live.delete(k); e.fails=(e.fails||0)+1; e.retry=performance.now()+Math.min(60000,3000*2**e.fails); }).finally(()=>{busy--;}); }
  async function build(){ const p=focus; queue.sort((a,b)=>dist(a.i,a.j,p.x,p.z)-dist(b.i,b.j,p.x,p.z)); const t=queue.shift(); if(t.gone)return; await ctx.idle(); if(t.gone)return; t.state='build';
    const d=t.d; t.d=null; t.sec={}; for(const k in d.sec)t.sec[k]={buf:d.buf,off:d.sec[k][0],len:d.sec[k][1]}; t.H=d.H; t.cls=null; prune(t);
    const g=t.group=new THREE.Group(); g.position.set(t.cx,0,t.cz); g.visible=false; g.name='tile'+t.i+'_'+t.j; scene.add(g); g.updateMatrixWorld(true);
    try{terrain.add(t,d);}catch(e){console.error('terrain',e);} t.cls=t.ter?t.ter.ct:null; try{ if(d.water&&water)water.add(t,d.water);}catch(e){console.error('water',e);} t.frac=.55;
        let m=0; for(const o of [...modules]){ if(t.gone)break; await ctx.idle(); if(t.gone)break; const t0=performance.now(),n0=g.children.length,s0=scene.children.length; try{ await Promise.race([Promise.resolve(o.m.addTile(t)),new Promise((_,n)=>setTimeout(()=>n(Error('timeout')),90000))]); (t.mods=t.mods||[]).push(o); }catch(e){ o.err=(o.err||0)+1; if(o.err<6)console.error('module '+o.name+' tile '+t.i+'_'+t.j+': '+(e&&e.stack||e)); (t.mods=t.mods||[]).push(o); } for(let k=n0;k<g.children.length;k++)g.children[k].userData.mod??=o.name; o.ms=(o.ms||0)+performance.now()-t0; o.nt=(o.nt||0)+1; t.frac=.55+.45*++m/modules.length; if(!t.gone&&(t.shown||o.name==='trees')){ g.updateMatrixWorld(true); if(!t.shown)show(t); } /* the woods do not wait for the houses, which take far longer to build */ }
    if(t.gone){free(t);return;} g.updateMatrixWorld(true); if(!t.shown)show(t); t.state='ready'; S.stats.loaded++; emit('tile',t); }
  function show(t){t.shown=true;t.group.visible=true;far.setLoaded(t.i,t.j,1);ctx.renderer.shadowMap.needsUpdate=true;}
  function drop(t){ const k=t.i+'_'+t.j; if(t.gone)return; t.gone=true; live.delete(k); t.ab.abort(); far.setLoaded(t.i,t.j,0); if(t.state==='ready')free(t); else if(t.group)t.group.visible=false; emit('untile',t); }
  function free(t){ for(const o of t.mods||[]) try{o.m.removeTile(t);}catch(e){console.error('remove '+o.name,e);} try{water&&water.remove(t);}catch{} try{terrain.remove(t);}catch(e){console.error(e);} if(t.group){scene.remove(t.group);t.group.clear();} t.sec=null;t.user={};t.H=null; }
  S.setQuality=q=>{radius=RAD[q];}; return S;
}
