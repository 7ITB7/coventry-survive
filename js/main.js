// Coventry CT: engine entry. Creates `app` (window.__app); see out/NOTES_engine.md.
import * as THREE from '../lib/three.module.js';
import {patchShaders,createEnv,WEATHER,haze} from './env.js';
import {createSky} from './sky.js';
import {createShafts} from './shafts.js';
import {createMotion} from './motion.js';
import touchGuard from './touch.js';
touchGuard();
import {createTerrain,sampleH} from './terrain.js';
import {createFar} from './far.js';
import {createWater} from './water.js';
import {makeDecoder,fetchBuf,createStream} from './stream.js';
import {LAYERS} from './palette.js';
import {gunzip} from './decode.js';
import {LK,setLK} from './look.js';
import {grain,grainU} from './grain.js';
import {LEAN,LIGHT,SLIM,slim,town} from './lean.js';
import {own,step,watch} from './trace.js';
const Q=new URLSearchParams(location.search),num=k=>Q.has(k)&&Q.get(k)!==''&&isFinite(+Q.get(k))?+Q.get(k):null;
const base=new URL('../',import.meta.url).href;
const $=i=>document.getElementById(i),canvas=$('gl'),load=$('load');
const say=(p,m)=>{ if(p!=null)$('loadbar').style.transform=`scaleX(${Math.max(.02,Math.min(1,p))})`; if(m)$('loadmsg').textContent=m; };
const fail=(m,btn)=>{ load.className='err'; say(null,m); if(btn&&!load.querySelector('button')){const b=document.createElement('button');b.textContent='Try again';b.onclick=()=>location.reload();load.firstElementChild.append(b);} };
const ls={},on=(e,f)=>{(ls[e]=ls[e]||[]).push(f);return()=>{ls[e]=ls[e].filter(x=>x!==f);};},emit=(e,d)=>{for(const f of ls[e]||[])try{f(d);}catch(x){console.error('on '+e,x);}};
const only=Q.get('only')?.split(','),want=n=>!only||only.includes(n);
const START={x:3010,z:1010,heading:-1.24};
const DPR=[1,1.35,1.75,2],SHM=[1024,1024,1536,2048],SHD=[90,120,150,190],SHN=[20,22,24,26];
const EYE=[[0,.3],[9,.25],[20,.25],[36,.2]];
main().catch(e=>{console.error(e);fail('Something went wrong while starting. Check your connection and try again.',true);});

async function main(){
  const gl=canvas.getContext('webgl2',{antialias:true,alpha:false,depth:true,stencil:false,powerPreference:'high-performance',preserveDrawingBuffer:Q.has('freeze')});
  if(!gl){fail('This browser cannot draw 3D (WebGL 2 is missing or switched off). Try a current version of Chrome.');return;}
  patchShaders();
  const renderer=new THREE.WebGLRenderer({canvas,context:gl,antialias:true}); renderer.info.autoReset=true;
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(62,1,.25,42000); camera.rotation.order='YXZ';
  const dbg=gl.getExtension('WEBGL_debug_renderer_info'),gpu=dbg?String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)):''; const mobile=matchMedia('(pointer:coarse)').matches;
  const autoQ=LIGHT>1?0:/swiftshader|llvmpipe/i.test(gpu)||(mobile&&/apple/i.test(gpu))?1:/adreno[^0-9]*(8\d\d|7[4-9]\d)|apple|mali-g(7[1-9]|9)|immortalis|xclipse/i.test(gpu)?2:mobile?1:2;
  let qMode=num('q')??'auto'; const season=['summer','fall','winter'].includes(Q.get('season'))?Q.get('season'):'summer';
  const uv=v=>({value:v}), u={uTime:uv(0),uSun:uv(new THREE.Vector3(0,1,0)),uSunCol:uv(new THREE.Color()),uSkyCol:uv(new THREE.Color()),uGroundCol:uv(new THREE.Color()),uSnow:uv(season==='winter'?1:0),uFall:uv(season==='fall'?1:0),uWind:uv(new THREE.Vector2(1,.3)),uNight:uv(0)};
  // --- time slicing: await ctx.idle() continues at once while the frame's budget lasts, else in a later frame
  const waiters=[]; let sliceEnd=performance.now()+50; const mc=new MessageChannel(); mc.port1.onmessage=()=>pump(); const pump=()=>{ if(waiters.length&&performance.now()<sliceEnd){waiters.shift()();mc.port2.postMessage(0);} };
  const idle=()=>performance.now()<sliceEnd&&!waiters.length?Promise.resolve():new Promise(r=>waiters.push(r));
  const texCache=new Map(),tl=new THREE.TextureLoader(); const aMax=renderer.capabilities.getMaxAnisotropy();
  const ctx={THREE,renderer,scene,camera,quality:qMode==='auto'?autoQ:qMode,season,u,base,loading:true,idle,mobile,
    height:(x,z)=>{const t=stream&&stream.tileAt(x,z); if(t&&t.H)return sampleH(t.H,x-t.cx+256,z-t.cz+256); return far?far.height(x,z):null;},
    /** true when (x,z) lies on a fully decoded near tile (exact heights) */
    exact:(x,z)=>{const t=stream&&stream.tileAt(x,z);return !!(t&&t.H);},
    /** ground cover class 0..15 at a world position, or -1 */
    cover:(x,z)=>{const t=stream&&stream.tileAt(x,z); if(!t||!t.cls)return -1; const a=Math.min(511,Math.max(0,Math.floor(x-t.cx+256))),b=Math.min(511,Math.max(0,Math.floor(z-t.cz+256))); return t.cls[(b*512+a)*2];},
    tex(url,{srgb=false,repeat=false,aniso=1}={}){ const full=/^(https?:|blob:|data:)/.test(url)?url:base+town(url.replace(/^\.?\//,'')),k=full+srgb+repeat+aniso; let t=texCache.get(k); if(!t){ t=tl.load(full,undefined,undefined,()=>console.warn('texture missing',url)); t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace; if(repeat)t.wrapS=t.wrapT=THREE.RepeatWrapping; t.anisotropy=Math.min(aMax,aniso); texCache.set(k,t); if(SLIM){slim(t);t.addEventListener('dispose',()=>{if(texCache.get(k)===t)texCache.delete(k);});} } return t; } };
  // everyone starts with the new look. A choice made in Settings since then (lv 2) is kept, and so is Light
  let look=1; try{const s=(JSON.parse(localStorage.getItem('coventry3d.v1'))||{}).set; look=num('look')??(s&&(s.lv===2||s.look===2)?s.look:1);}catch{} look=[0,1,2].includes(+look)?+look:1; setLK(look);
  let stream=null,far=null,terrain=null,water=null,sky=null,beams=null,blur=null,reground=null; const modules=[],failed={};
  const env=createEnv(ctx); env.season=season; env.time=num('t')??(season==='winter'?14:15.6); env.weather=WEATHER[Q.get('weather')]?Q.get('weather'):'clear';
  const app={ctx,env,base,THREE,on,emit,world:{},roads:null,travel:null,ui:null,start:START,weathers:Object.keys(WEATHER),hours:env.time,season,weather:env.weather,modules,layers:{},params:Q,
    height:(x,z)=>ctx.height(x,z), solid:null, line:null,
    setTime(h){h=((+h%24)+24)%24;env.time=h;app.hours=h;env.dirty=true;env.wantEnv=true;emit('time',h);wake();},
    setSeason(s){ if(!['summer','fall','winter'].includes(s))return; ctx.season=app.season=env.season=s;u.uSnow.value=s==='winter'?1:0;u.uFall.value=s==='fall'?1:0; if(env.weather==='snow'&&s!=='winter'){env.weather=app.weather='overcast';} env.dirty=true;env.wantEnv=true; terrain?.setSeason(s);far?.setSeason(s); for(const o of modules)try{o.m.setSeason?.(s);}catch(e){console.error(o.name,e);} emit('season',s);wake(); },
    setWeather(w){ if(!WEATHER[w])return; if(w==='snow'&&ctx.season!=='winter')app.setSeason('winter'); env.weather=app.weather=w;env.dirty=true;env.wantEnv=true;emit('weather',w);wake(); },
    setQuality(q){ qMode=q==='auto'||q==null?'auto':Math.max(0,Math.min(3,+q|0)); applyQ(qMode==='auto'?autoQ:qMode); emit('quality',ctx.quality);wake(); },
    get quality(){return qMode;},
    /** 0 Classic, 1 New, 2 New Light */
    get look(){return look;}, /** resolution the picture is really drawn at, 0..1: it drops by itself when a phone cannot keep up */ get sharp(){return scale;}, get fps(){return 1000/ema;}, setLook(n){ n=+n|0; if(n===look||n<0||n>2)return; look=n; setLK(n); env.dirty=true; env.wantEnv=true; terrain?.setLook(); reground?.(); far?.setSeason(ctx.season); for(const o of modules)try{o.api?.setLook?.(n);}catch(e){console.error(o.name,e);} emit('look',n); wake(); },
    /** resolves when the full tiles around (x,z) are built (or after maxMs) */
    ready(x,z,r=260,maxMs=20000){const t0=performance.now(),p={x,z};return new Promise(y=>{const f=()=>{if(!stream||stream.progress(p,r)>=1||performance.now()-t0>maxMs)y();else setTimeout(f,60);};f();});},
    isReady(){return !stream||stream.progress(camera.position,260)>=1;},
    stats:()=>({fps:+(1000/ema).toFixed(1),dpr:+(DPR[ctx.quality]*scale).toFixed(2),calls:renderer.info.render.calls,tris:renderer.info.render.triangles,geo:renderer.info.memory.geometries,tex:renderer.info.memory.textures,prog:renderer.info.programs.length,tiles:stream?stream.live.size:0,q:ctx.quality,far:far?.stats(),mb:stream?+(stream.stats.bytes/1e6).toFixed(1):0,mod:Object.fromEntries(modules.map(o=>[o.name,o.nt?+(o.ms/o.nt).toFixed(0):0])),failed,gpu}),
    get stream(){return stream;},get far(){return far;},get water(){return water;},get terrain(){return terrain;},get sky(){return sky;},get beams(){return beams;},get blur(){return blur;}, wake:()=>wake(), 
    /** test helper: fixed camera {x,z,h,p,up,t,season,weather}; resolves when the surroundings are built and drawn */
    async view(o){ app.camLock=o.x==null?app.camLock:o; if(o.t!=null)app.setTime(o.t);if(o.season)app.setSeason(o.season);if(o.weather)app.setWeather(o.weather); const c=app.camLock; ctx.loading=true; wake(); await new Promise(r=>setTimeout(r,300)); await app.ready(c.x,c.z,o.r||330,o.max||300000); ctx.loading=false; env.wantEnv=true;env.envAge=1e9; app.renderOnce();app.renderOnce(); if(Q.has('freeze'))frozen=true; return app.stats(); },
    renderOnce(){camera.updateMatrixWorld();frame(0,true);} };
  ctx.app=app; window.__app=app; watch(()=>({p:app.game?.active?1:0,q:ctx.quality,l:LIGHT,m:stream?stream.live.size:0}));
  // --- size and resolution
  var running=false,last=0,frozen=false,frames=0; function wake(){ if(frozen){frozen=false;running=true;last=performance.now();requestAnimationFrame(tick);} }
  let W=0,H=0,scale=1,ema=16,slow=0,fast=0; const cap=Math.min(window.devicePixelRatio||1,9);
  const setSize=()=>{W=Math.max(1,canvas.clientWidth||innerWidth);H=Math.max(1,canvas.clientHeight||innerHeight);renderer.setPixelRatio(Math.min(cap,DPR[ctx.quality])*scale);renderer.setSize(W,H,false);camera.aspect=W/H; const f=camera.userData.fov||(W/H<.75?70:62); camera.fov=f;camera.updateProjectionMatrix();emit('resize',{W,H});};
  function applyQ(q){ ctx.quality=q; const sh=env.sun.shadow; if(sh.mapSize.x!==SHM[q]){sh.mapSize.set(SHM[q],SHM[q]); if(sh.map){sh.map.depthTexture?.dispose();sh.map.dispose();sh.map=null;}} env.shadowDist=SHD[q];env.near0=SHN[q];env.shadowEvery=[.5,.25,.12,.06][q]; renderer.shadowMap.needsUpdate=true; scale=1; setSize(); stream?.setQuality(q);terrain?.setQuality(q);water?.setQuality(q); for(const o of modules)try{o.m.setQuality?.(q);}catch(e){console.error(o.name,e);} }
  applyQ(ctx.quality); new ResizeObserver(()=>{setSize();wake();}).observe(canvas);
  // --- stage 1: sky + backdrop (small files first)
  say(.04,'Loading the sky and the hills');
  const J=(f,opt)=>fetch(base+f).then(r=>{if(!r.ok)throw Error(f+' '+r.status);return r.json();}).catch(e=>{if(!opt)throw e;console.warn('missing',f);return null;});
  const img=async f=>{const t=await tl.loadAsync(base+f);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.anisotropy=4;t.colorSpace=THREE.NoColorSpace;return t;};
  const decoder=await makeDecoder(base); const wantFar=want('far')||!only;
  const pIndex=J('world/index.json'), pFar=wantFar||true?fetchBuf(base+'world/far.bin').then(b=>decoder.far(b)).catch(e=>{console.warn('far',e);return null;}):null, pNoise=img('tex/noise.webp'), pCloud=img('tex/cloud.webp'), sheetOf=n=>Promise.all([fetchBuf(base+`tex/ground_alb${n?'_n':''}.webp`),fetchBuf(base+`tex/ground_h${n?'_n':''}.webp`),J(`tex/ground${n?'_n':''}.json`)]).then(async([a,h,mean])=>({...await decoder.tex(a,h,LEAN?256:512,LAYERS.length),mean}));
  let sheet=LK.x; const pTex=sheetOf(sheet); // the ground: painted for the classic look, real leaves, blades and stones for the new one
  const pRoads=(async()=>{const m=await import('./roadgraph.js'); try{ const [j,b]=await Promise.all([J('world/roads.json'),fetchBuf(base+'world/roadsz.bin',{tries:2}).then(gunzip)]); const d=new DataView(b),P=d.getUint32(4,true),n=d.getUint32(8,true),B=new Uint8Array(b),f=new Float32Array(P*n); if(d.getUint32(0,true)!==0x315a4452||(j.P&&j.P!==P))throw Error('stale'); for(let c=0;c<n;c++){const s=d.getFloat32(12+4*c,true),o=12+4*n+c*P*4;let v=0;for(let i=0;i<P;i++){const u=(B[o+i]|B[o+P+i]<<8|B[o+2*P+i]<<16|B[o+3*P+i]<<24)>>>0;v+=(u>>>1)^-(u&1);f[c*P+i]=v/s;}} return new m.RoadGraph(j,f.buffer); }catch(e){console.warn('roadsz',String(e));return m.loadRoadGraph(base);}})().catch(e=>{console.warn('roads',String(e));return null;});
  const pWorld=Promise.all(['places','addr','water','landmarks'].map(k=>J('world/'+k+'.json',true).then(d=>{app.world[k]=d;})));
  const NAMES=['roads','trees','grass','houses','walls','landmarks','props'];
  const pMods=Promise.all(NAMES.map(n=>want(n)?import('./'+n+'.js').then(m=>[n,m]).catch(e=>{failed[n]=String(e).slice(0,200);console.warn('module '+n+': '+String(e).slice(0,200));return null;}):null));
  const noise=await pNoise; const cloud=await pCloud; ctx.noise=noise; grainU.uGn.value=noise; sky=createSky(ctx,env,noise,cloud); beams=createShafts(ctx,env); blur=createMotion(ctx,app); env.dirty=true;
  const F=await pFar; if(F){far=createFar(ctx,env,F,noise,cloud);}
  // intro view while the streets load: from the air, turning slowly
  running=true;last=performance.now();
  let cam0={x:num('x')??START.x,z:num('z')??START.z,h:num('h')??START.heading,p:num('p')??0,up:num('up')??1.6}, intro=!Q.has('freeze');
  const free=freeLook(); ctx.loading=true;
  
  load.classList.add('live'); requestAnimationFrame(tick);
  const index=await pIndex; app.world.index=index; say(.22,'Loading the ground'); const tx=await pTex;
  const arr=(d,ch,srgb)=>{const t=new THREE.DataArrayTexture(d,LEAN?256:512,LEAN?256:512,LAYERS.length);t.format=ch===4?THREE.RGBAFormat:THREE.RGFormat;t.type=THREE.UnsignedByteType;t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.unpackAlignment=1;t.anisotropy=Math.min(aMax,ctx.quality>1?8:4);t.needsUpdate=true;return slim(t);};
  terrain=createTerrain(ctx,env,{alb:arr(tx.alb,4,true),nrm:arr(tx.nrm,2,false),noise,mean:tx.mean}); ctx.ground=terrain;
  reground=async()=>{ const n=LK.x; if(n===sheet)return; sheet=n; try{ const t=await sheetOf(n); if(sheet!==n)return; const u=terrain.uniforms,o=[u.tAlb.value,u.tNrm.value]; u.tAlb.value=arr(t.alb,4,true); u.tNrm.value=arr(t.nrm,2,false); t.mean.forEach((m,i)=>u.uMean.value[i].set(...m)); for(const q of o)q.dispose(); wake(); }catch(e){sheet=1-n;console.warn('ground',e);} };
  /** the ground of the new look for a tile that was loaded without it */
  ctx.grow=async t=>{ const s=t.sec&&t.sec.SPL; if(t.nc||t.growing||!s||s.len<262144)return; t.growing=1; try{const r=await decoder.grow(new Uint8Array(s.buf,s.off,262144).slice(),t.cx,t.cz); if(t.gone)return; t.nc=r.nc; if(LK.x){terrain.grown(t);app.layers.grass?.retile?.(t);} }catch(e){console.warn('grow',e);} t.growing=0; };
  say(.3,'Loading streets'); [app.roads]=await Promise.all([pRoads,pWorld]); ctx.roads=app.roads; ctx.world=app.world; ctx.landmarks=app.world.landmarks||undefined;
  if(want('water')){try{water=createWater(ctx,env,far,noise);water.setStreams(app.world.water?.streams);}catch(e){console.error('water',e);}} if(water)env.dirty=true;
  if(app.world.water&&water)modules.push({name:'docks',m:docks(ctx,app.world.water)});
  import('./game/line.js').then(m=>{app.line=m.default(app,ctx);const put=()=>{const s=app.solid;if(!s)return setTimeout(put,400);if(!s.line){app.solid=(x,z,r)=>m.blocked(x,z,r)||s(x,z,r);app.solid.line=1;}};put();}).catch(e=>console.warn('line',e));
  say(.36,'Loading trees and houses'); for(const r of await pMods){ if(!r)continue; const [n,m]=r; try{const n0=scene.children.length,o=await m.default(ctx); for(let k=n0;k<scene.children.length;k++)scene.children[k].userData.mod??=n; if(o)modules.push({name:n,m:{addTile(){},removeTile(){},...pick(o)},api:o}); app.layers[n]=o; if(typeof o?.solid==='function'&&!app.solid)app.solid=(x,z,r)=>o.solid(x,z,r);}catch(e){failed[n]=String(e).slice(0,200);console.error('module '+n+' failed: '+(e&&e.stack||e));} }
  if(want('water')&&water)modules.push({name:'streams',m:{addTile:t=>water.addStreams(t),removeTile(){}}});
  stream=createStream(ctx,{index,terrain,far:far||{setLoaded(){}},water,decoder,modules,emit}); 
  // --- travel + ui
  if(want('travel'))try{const m=await import('./travel.js');app.travel=m.default(app);if(app.travel?.start&&!only)app.travel.start();else if(app.travel?.start)app.travel.start();if(app.travel)free.off();}catch(e){failed.travel=String(e).slice(0,200);app.travel=null;console.warn('travel: '+(e&&e.stack||e));}
  if(!app.travel)free.place(cam0);
  if(want('ui')&&!Q.has('noui')&&app.travel)try{const m=await import('./ui.js');app.ui=await m.default(app);}catch(e){failed.ui=String(e).slice(0,200);console.warn('ui: '+(e&&e.stack||e));}
  const target=()=>app.travel?.state?{x:app.travel.state.x,z:app.travel.state.z}:cam0;
  const NEAR=Q.has('freeze')?(num('r')??330):330, t0=performance.now(); for(;;){ const p=stream.progress(target(),NEAR); say(.4+.6*p,p<.5?'Building the neighborhood':'Almost there'); if(p>=1||performance.now()-t0>(Q.has('freeze')?6e5:75000))break; await new Promise(r=>setTimeout(r,80)); }
  if(Q.has('freeze')&&Q.get('full')==='1') while(stream.progress(target())<1) await new Promise(r=>setTimeout(r,100));
  intro=false; frames=0; ctx.loading=false; env.wantEnv=true; await new Promise(r=>{const f=()=>frames>=(Q.has('freeze')?3:2)?r():setTimeout(f,30);f();});
  load.classList.add('done'); setTimeout(()=>load.remove(),Q.has('freeze')?0:900); window.__ready=true; app.loaded=true; step('the town was ready'); emit('ready'); far?.loadSat(); if(Q.has('freeze'))frozen=true;

  // --- frame loop
  function tick(now){ if(!running)return; if(frozen){running=false;return;} requestAnimationFrame(tick); let ms=now-last; if(ms<12.5&&!Q.has('freeze'))return; last=now; frame(Math.min(.1,Math.max(0,ms/1000)),false,ms); }
  function frame(dt,force,ms=16){ frames++; if(!Q.has('freeze'))u.uTime.value+=dt; else u.uTime.value=20;
    if(intro&&!app.loaded){ const a=(num('h')??START.heading)+performance.now()*1.2e-5,g=(far?far.height(cam0.x,cam0.z):180); camera.position.set(cam0.x-Math.sin(a)*900,g+330,cam0.z+Math.cos(a)*900); camera.rotation.set(-.24,-a,0,'YXZ'); if(app.travel)try{const c=[camera.position.x,camera.position.y,camera.position.z,camera.quaternion.x,camera.quaternion.y,camera.quaternion.z,camera.quaternion.w];app.travel.update(0);camera.position.set(c[0],c[1],c[2]);camera.quaternion.set(c[3],c[4],c[5],c[6]);}catch{} if(stream)stream.update(0,target_()); }
    else { if(app.camLock){const c=app.camLock,g=ctx.height(c.x,c.z)??180;camera.position.set(c.x,g+(c.up??1.6),c.z);camera.rotation.set(c.p||0,-(c.h||0),0,'YXZ');} else if(app.travel)try{app.travel.update(dt);}catch(e){if(!app.travel.err)console.error('travel',e);app.travel.err=1;} else free.update(dt); if(stream)stream.update(dt,camera.position); }
    const g=ctx.height(camera.position.x,camera.position.z)??0,alt=Math.max(0,camera.position.y-g),nr=app.game?.life?.drive?.cab?.group.visible?.08:alt<4?.22:Math.min(6,.22+(alt-4)*.05); /* in a car the roof is a hand away */ if(Math.abs(nr-camera.near)>.05*camera.near){camera.near=nr;camera.updateProjectionMatrix();}
    camera.updateMatrixWorld(); head(alt); eye(dt,alt,force); env.update(dt,camera,g); sky?.update(dt,ema>19); const fov=camera.fov*Math.PI/180; terrain?.update(camera,H/fov); far?.update(camera);
    for(const o of modules)if(o.m.update)try{const n=scene.children.length;o.m.update(dt,camera.position);for(let k=n;k<scene.children.length;k++)scene.children[k].userData.mod??=o.name;}catch(e){o.ue=(o.ue||0)+1;if(o.ue<4)console.error('update '+o.name+': '+(e&&e.stack||e));}
    if(app.line)app.line.update(dt,camera.position.x,camera.position.z);
    if(app.ui?.update)try{app.ui.update(dt);}catch(e){if(!app.uiErr)console.error('ui',e);app.uiErr=1;}
    if(app.game?.showing)try{app.game.fit(dt);}catch(e){app.game.fitting(null);}
    if(app.game?.active)try{app.game.update(dt);}catch(e){app.gameErr=(app.gameErr||0)+1;if(app.gameErr<6)console.error('game: '+(e&&e.stack||e));}
    snow&&snow.update(dt);
    beams?.update(!!app.game?.inside); water?.step(dt,camera);
    if(!(Q.has('freeze')&&ctx.loading)){ draw(); blur?.draw(force?0:dt); } emit('frame',dt);
    if(ms>0)ema+=(Math.min(ms,1200)-ema)*.06; if(!force&&app.loaded&&!Q.has('freeze'))adapt(ms);
    sliceEnd=performance.now()+(ctx.loading?45:Math.max(4.5,Math.min(80,ema*.28))); pump(); }
  // a module whose material breaks the renderer is found, hidden and switched off, so the rest keeps running
  function draw(){ try{renderer.render(scene,camera);return;}catch(e){ console.error('render: '+(e&&e.stack||e)); renderer.setRenderTarget(null);
      const names=[...new Set(modules.map(o=>o.name))]; for(const n of names){ const hid=[]; scene.traverse(q=>{if(q.userData.mod===n&&q.visible){q.visible=false;hid.push(q);}}); let ok=true; try{renderer.shadowMap.needsUpdate=true;renderer.render(scene,camera);}catch{ok=false;renderer.setRenderTarget(null);} if(ok){console.error('module '+n+' switched off');failed[n]='render: '+String(e).slice(0,160);for(let i=modules.length-1;i>=0;i--)if(modules[i].name===n)modules.splice(i,1);return;} for(const q of hid)q.visible=true; } } }
  // headlights while driving, a torch while walking, once it is dark
  function head(alt){ const h=haze.covHead.value,ho=haze.covHeadO.value,gl=app.game?.active&&app.game.lamp?.(),t=app.travel?.state,n=u.uNight.value; let k=0; if(n>.35&&alt<6){const m=t?.mode||'drive',e=camera.matrixWorld.elements; ho.x=ho.z=0;ho.y=-.55; if(gl&&!app.camLock){const c=camera.position;ho.x=gl.x-c.x;ho.y=gl.y-c.y;ho.z=gl.z-c.z;h.x=Math.sin(gl.h)*Math.cos(gl.p);h.z=-Math.cos(gl.h)*Math.cos(gl.p);h.y=gl.wide?gl.p:Math.sin(gl.p);k=gl.wide?5.5:-3.4;}else if(m==='drive'&&t&&!app.camLock){const a=t.baseHeading??t.heading??0;h.x=Math.sin(a);h.z=-Math.cos(a);h.y=t.basePitch||0;k=5.5;}else if(m!=='fly'||app.camLock){h.x=-e[8];h.y=-e[9];h.z=-e[10];k=m==='walk'?-3.2:5.5; if(k>0)h.y=0;} k*=Math.min(1,(n-.35)/.35);} h.w=app.lights===false?0:k; }
  // the eye adapts: under a closed canopy the picture opens up to about one stop, slowly
  function eye(dt,alt,force){ let s=0; if(terrain&&stream&&alt<14){ const m=camera.matrixWorld.elements,l=Math.hypot(m[8],m[10])||1,fx=-m[8]/l,fz=-m[10]/l,p=camera.position; for(const [d,w] of EYE){const x=p.x+fx*d,z=p.z+fz*d;s+=w*terrain.shadeAt(stream.tileAt(x,z),x,z);} } if(ctx.season==='winter')s*=.25; const day=1-u.uNight.value,t=1+Math.max(0,s-.25)/.75*1.15*day*(env.ov>.5?.6:1); const e=renderer.toneMappingExposure; renderer.toneMappingExposure=force?t:e+(t-e)*(1-Math.exp(-dt*1.1)); }
  function target_(){return app.travel?.state?app.travel.state:cam0;}
  function adapt(ms){ if(num('q')!=null||ms>250)return; if(ms>21.5)slow++;else if(ms<18.2)fast++; if(slow+fast<70)return; const s=slow/(slow+fast); slow=fast=0;
    if(s>.45){ if(scale>.62){scale=Math.max(.6,scale*.88);setSize();} else if(qMode==='auto'&&ctx.quality>0){applyQ(ctx.quality-1);scale=.8;setSize();emit('quality',ctx.quality);} app.tight=performance.now(); }
    else if(s<.04&&scale<1&&performance.now()-(app.tight||0)>9000){scale=Math.min(1,scale*1.07);setSize();} }
  // --- falling snow (winter weather)
  var snow=(()=>{ const n=6000,P=new Float32Array(n*3);for(let i=0;i<n*3;i++)P[i]=Math.random(); const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3)); const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,fog:true,uniforms:{uTime:u.uTime,uC:{value:new THREE.Color()},uPx:{value:1}},vertexShader:`uniform float uTime,uPx; varying float vA; #include <fog_pars_vertex>
void main(){ vec3 B=vec3(34.,22.,34.); vec3 p=position*B; p.y-=uTime*(.9+position.x*.7); p.x+=uTime*.6+sin(uTime*.9+position.z*40.)*.35; p.z+=cos(uTime*.7+position.x*37.)*.3; p=mod(p-cameraPosition,B)-B*.5+cameraPosition; vec4 mvPosition=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mvPosition; float d=-mvPosition.z; gl_PointSize=clamp(uPx*.026/d,1.6,11.); vA=smoothstep(.3,1.2,d)*smoothstep(17.,9.,d)*clamp(uPx*.026/d,.35,1.);
#include <fog_vertex>
}`.replace('; #include','; \n#include'),fragmentShader:`uniform vec3 uC; varying float vA;
#include <common>
#include <fog_pars_fragment>
void main(){ vec2 q=gl_PointCoord-.5; float a=smoothstep(.25,.05,dot(q,q))*vA; gl_FragColor=vec4(uC,a*.85);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`}); const o=new THREE.Points(g,m);o.frustumCulled=false;o.renderOrder=20;o.visible=false;scene.add(o); return {update(){o.visible=!!env.snowfall;if(o.visible){const s=u.uSkyCol.value;m.uniforms.uC.value.setRGB(s.r*.42,s.g*.42,s.b*.43,THREE.LinearSRGBColorSpace);m.uniforms.uPx.value=H*renderer.getPixelRatio()/(2*Math.tan(camera.fov*Math.PI/360));}}}; })();
  // --- visibility, context loss
  document.addEventListener('visibilitychange',()=>{ if(document.hidden){running=false;emit('pause');}else{emit('resume');if(!frozen){running=true;last=performance.now();requestAnimationFrame(tick);}} });
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();running=false;stream?.pause(true);try{if(app.game?.active)app.game.save?.();}catch{} emit('contextlost');});
  canvas.addEventListener('webglcontextrestored',()=>{if(SLIM){ if(LEAN)own('the graphics chip let go'); try{if(app.game?.active&&!app.game.G?.vs)sessionStorage.setItem('coventry3d.back','1');}catch{} location.reload();return;} setTimeout(()=>{try{env.contextLost();app.blur?.lost();app.terrain?.rain?.lost();}catch{} env.dirty=true;const sh=env.sun.shadow;sh.map=null;stream?.clear();stream?.pause(false);running=true;last=performance.now();requestAnimationFrame(tick);emit('contextrestored');},50);});

  // --- fallback camera until travel.js exists: drag to look, WASD/arrows or two fingers to move
  function freeLook(){ let y=0,p=0,x=0,z=0,up=1.6,act=true; const K={},pt=new Map(); let lp=0;
    const dn=e=>{pt.set(e.pointerId,[e.clientX,e.clientY]);},mv=e=>{const o=pt.get(e.pointerId);if(!o||!act)return;const dx=e.clientX-o[0],dy=e.clientY-o[1];o[0]=e.clientX;o[1]=e.clientY;if(pt.size>1){x+=Math.sin(y)*-dy*.1+Math.cos(y)*-dx*.05;z+=-Math.cos(y)*-dy*.1+Math.sin(y)*-dx*.05;}else{y-=dx*.004;p=Math.max(-1.5,Math.min(1.5,p+dy*.004));}wake();},upf=e=>pt.delete(e.pointerId);
    canvas.addEventListener('pointerdown',dn);addEventListener('pointermove',mv);addEventListener('pointerup',upf);addEventListener('pointercancel',upf); const kd=e=>{K[e.code]=e.type==='keydown';};addEventListener('keydown',kd);addEventListener('keyup',kd);
    return {off(){act=false;removeEventListener('pointermove',mv);removeEventListener('keydown',kd);},place(c){x=c.x;z=c.z;y=c.h;p=c.p;up=c.up;},update(dt){const f=(K.KeyW||K.ArrowUp?1:0)-(K.KeyS||K.ArrowDown?1:0),s=(K.KeyD||K.ArrowRight?1:0)-(K.KeyA||K.ArrowLeft?1:0),v=(K.ShiftLeft?40:8)*dt;x+=(Math.sin(y)*f+Math.cos(y)*s)*v;z+=(-Math.cos(y)*f+Math.sin(y)*s)*v;if(K.KeyE)up+=v;if(K.KeyQ)up=Math.max(1,up-v);const g=ctx.height(x,z)??180;camera.position.set(x,g+up,z);camera.rotation.set(p,-y,0,'YXZ');}}; }
}
const pick=o=>{const r={};for(const k of['addTile','removeTile','update','setQuality','setSeason'])if(typeof o[k]==='function')r[k]=o[k].bind(o);return r;};
// wooden docks and small boats from water.json: [{x,z,a,l,w,y}]; docksGuess = plausible seasonal docks, not in winter
function docks(ctx,wj){ const {THREE}=ctx, mat=grain(new THREE.MeshLambertMaterial({vertexColors:true}),155.9); let run=[0,0,0,0],mid=[0,0,0]; const by=new Map(),put=(L,k)=>{for(const d of L||[]){if(!(d.l>0))continue;const b=Math.floor((d.x+7680)/512)+'_'+Math.floor((d.z+7168)/512);let a=by.get(b);if(!a)by.set(b,a=[]);a.push([d,k]);}}; put(wj.docks,0);put(wj.docksGuess,1);put(wj.boats,2); const live=new Set();
  const vis=()=>{for(const t of live)if(t.user.dock2)t.user.dock2.visible=ctx.season!=='winter';};
  return {addTile(t){const L=by.get(t.i+'_'+t.j);if(!L)return; for(const grp of [0,1]){ const P=[],N=[],C=[],A0=[],A1=[]; let col=[.25,.23,.2];
    const quad=(a,b,c,d,n)=>{for(const v of[a,b,c,a,c,d]){P.push(v[0]-t.cx,v[1],v[2]-t.cz);N.push(...n);C.push(...col);A0.push(...run);A1.push(mid[0]-t.cx,mid[1],mid[2]-t.cz);}};
    const box=(cx,cy,cz,dx,dz,l,w,h)=>{const nx=-dz,nz=dx; { const r=14+Math.abs(Math.sin(cx*12.9898+cz*78.233+cy)*43758.5453%1)*112|0; mid=[cx,cy,cz]; run=h>l&&h>w?[0,127,0,r]:w>l?[nx*127|0,0,nz*127|0,r]:[dx*127|0,0,dz*127|0,r]; } const c=(a,b,s)=>[cx+dx*a*l/2+nx*b*w/2,cy+s*h/2,cz+dz*a*l/2+nz*b*w/2];const A=c(-1,-1,1),B=c(1,-1,1),Q=c(1,1,1),D=c(-1,1,1),a=c(-1,-1,-1),b=c(1,-1,-1),q=c(1,1,-1),d=c(-1,1,-1);quad(A,D,Q,B,[0,1,0]);quad(a,A,B,b,[-nx,0,-nz]);quad(q,Q,D,d,[nx,0,nz]);quad(b,B,Q,q,[dx,0,dz]);quad(d,D,A,a,[-dx,0,-dz]);};
    for(const [d,k] of L){ if((k===1)!==(grp===1))continue; const dx=Math.cos(d.a),dz=Math.sin(d.a),{x,z,l,w}=d; let y=d.y; const r=Math.abs(Math.sin(x*12.9+z*78.2)*43758.5)%1;
      if(k===2){ run=[0,0,0,0]; const base=y-Math.min(1.1,d.h||.8),h=Math.min(1,Math.max(.45,(d.h||.8)*.7)),n=9,L0=[],L1=[],cc=[[.62,.62,.6],[.35,.38,.4],[.16,.2,.26],[.45,.42,.36]][r*4|0]; const at=(u,side,k2)=>{const hw=w/2*Math.pow(Math.sin(Math.PI*Math.min(1,.5+.5*(1-u)*1.02)),.6)*(k2?1:.72);return [x+dx*(u-.5)*l*(k2?1:.93)-dz*side*hw,base+(k2?h+u*u*.22:0.02),z+dz*(u-.5)*l*(k2?1:.93)+dx*side*hw];};
        for(const s of[-1,1])for(let i=0;i<n;i++){const u=i/n,v=(i+1)/n;col=cc;const nn=[-dz*s,.25,dx*s],a=at(u,s,0),b=at(v,s,0),c=at(v,s,1),e=at(u,s,1); s>0?quad(a,b,c,e,nn):quad(b,a,e,c,nn);} for(let i=0;i<n;i++){const u=i/n,v=(i+1)/n;col=[.3,.29,.27];const f=q=>[q[0],q[1]-h*.45,q[2]];quad(f(at(u,-1,1)),f(at(u,1,1)),f(at(v,1,1)),f(at(v,-1,1)),[0,1,0]);} col=cc;box(x-dx*l*.49,base+h/2,z-dz*l*.49,dx,dz,.08,w*.9,h);continue; }
      const g=.75+r*.45; const n=Math.max(1,Math.round(l/.155)); if(l<45)for(let q=0;q<n;q++){const s=(q+.5)/n*l-l/2,v=g*(.85+.3*(Math.abs(Math.sin(q*91.7+x)*4375.5)%1));col=[.24*v,.215*v,.18*v];box(x+dx*s,y,z+dz*s,dx,dz,l/n*.93,w,.04);}
      col=[.15*g,.13*g,.105*g];for(const s of[-1,1]){box(x-dz*s*(w/2-.05),y-.1,z+dx*s*(w/2-.05),dx,dz,l,.05,.16);const m=Math.max(1,Math.ceil(l/2.8));for(let q=0;q<=m;q++){const e=q/m*(l-.2)-l/2+.1;box(x-dz*s*w/2+dx*e,y-.55,z+dx*s*w/2+dz*e,dx,dz,.11,.11,1.7);}} }
    if(!P.length)continue;const ge=new THREE.BufferGeometry();ge.setAttribute('position',new THREE.Float32BufferAttribute(P,3));ge.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));ge.setAttribute('color',new THREE.Float32BufferAttribute(C,3));ge.setAttribute('aG',new THREE.BufferAttribute(new Int8Array(A0),4,true));ge.setAttribute('aO',new THREE.Float32BufferAttribute(A1,3));ge.computeBoundingSphere();const m=new THREE.Mesh(ge,mat);m.castShadow=m.receiveShadow=true;t.user['dock'+(grp+1)]=m;t.group.add(m);} live.add(t);vis();},
   removeTile(t){live.delete(t);t.user.dock1?.geometry.dispose();t.user.dock2?.geometry.dispose();},setSeason(){vis();}}; }
