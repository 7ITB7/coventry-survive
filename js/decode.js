// Tile decoding. Runs in a worker (source is turned into a blob worker by stream.js) or on the main thread as a fallback. No imports here.
export async function gunzip(buf){
  const b=new Uint8Array(buf,0,Math.min(2,buf.byteLength));
  if(!(b[0]===0x1f&&b[1]===0x8b)) return buf; // the host already decoded it
  const s=new Response(buf).body.pipeThrough(new DecompressionStream('gzip'));
  return await new Response(s).arrayBuffer();
}
export const N=257,NN=N*N,CH=128; // samples per edge; a chunk is 128 cells = 256 m
export function decodeHGT(u8,o){ // -> Float32 metres
  const out=new Float32Array(NN),v=new Int32Array(NN);
  for(let y=0,k=0;y<N;y++) for(let x=0;x<N;x++,k++){
    const u=u8[o+k]|(u8[o+NN+k]<<8),r=(u>>>1)^-(u&1);
    let p=0; if(x)p+=v[k-1]; if(y){p+=v[k-N]; if(x)p-=v[k-N-1];}
    let t=(p+r)&65535; if(t>60000)t-=65536; v[k]=t; out[k]=t/50;
  }
  return out;
}
export function sections(buf){
  const d=new DataView(buf),sec={}; if(d.getUint32(0,true)!==0x31545643) throw Error('bad tile');
  const n=d.getUint32(4,true); for(let i=0;i<n;i++){const o=8+12*i; let t='';for(let c=0;c<4;c++)t+=String.fromCharCode(d.getUint8(o+c)); sec[t.trim()]={buf,off:d.getUint32(o+4,true),len:d.getUint32(o+8,true)};}
  return sec;
}
/** class + tone interleaved for the splat texture. cls 512 x 512, tone 256 x 256 */
export function splat(cls,tone){ const ct=new Uint8Array(524288); for(let y=0,k=0;y<512;y++) for(let x=0;x<512;x++,k++){ct[k*2]=cls[k]; const tx=x*.5-.25,ty=y*.5-.25,x0=Math.max(0,Math.floor(tx)),y0=Math.max(0,Math.floor(ty)),x1=Math.min(255,x0+1),y1=Math.min(255,y0+1),fx=Math.max(0,tx-x0),fy=Math.max(0,ty-y0);
    ct[k*2+1]=(tone[y0*256+x0]*(1-fx)+tone[y0*256+x1]*fx)*(1-fy)+(tone[y1*256+x0]*(1-fx)+tone[y1*256+x1]*fx)*fy;}
  return ct; }
const LODS=5; // strides 1,2,4,8,16 (2..32 m)
export async function decodeTile(raw,look){
  const buf=await gunzip(raw),sec=sections(buf),u8=new Uint8Array(buf);
  const H=decodeHGT(u8,sec.HGT.off);
  let cls=null,tone=null;
  if(sec.SPL&&sec.SPL.len>=262144){cls=u8.slice(sec.SPL.off,sec.SPL.off+262144); tone=sec.SPL.len>=262144+65536?u8.slice(sec.SPL.off+262144,sec.SPL.off+262144+65536):null;}
  if(!cls) cls=new Uint8Array(262144).fill(1); if(!tone) tone=new Uint8Array(65536).fill(128);
  // --- water: lower the bed below the hydro-flattened surface, build a surface grid
  const wv=new Uint8Array(NN); let anyW=false;
  for(let y=0,k=0;y<N;y++) for(let x=0;x<N;x++,k++){
    const cx=Math.min(511,x*2),cy=Math.min(511,y*2),ax=Math.max(0,x*2-1),ay=Math.max(0,y*2-1);
    const c=(cls[cy*512+cx]===8)+(cls[cy*512+ax]===8)+(cls[ay*512+cx]===8)+(cls[ay*512+ax]===8);
    if(c>=2){wv[k]=1;anyW=true;}
  }
  const R=new Float32Array(NN+6*N); R.set(H); let water=null;
  if(anyW){
    const D=new Float32Array(NN); // distance to shore (m), chamfer; tile borders count as open water
    for(let k=0;k<NN;k++) D[k]=wv[k]?1e3:0;
    for(let y=0;y<N;y++) for(let x=0;x<N;x++){const k=y*N+x; if(!D[k])continue; let d=D[k]; if(x)d=Math.min(d,D[k-1]+2); if(y){d=Math.min(d,D[k-N]+2);if(x)d=Math.min(d,D[k-N-1]+2.83);if(x<N-1)d=Math.min(d,D[k-N+1]+2.83);} D[k]=d;}
    for(let y=N-1;y>=0;y--) for(let x=N-1;x>=0;x--){const k=y*N+x; if(!D[k])continue; let d=D[k]; if(x<N-1)d=Math.min(d,D[k+1]+2); if(y<N-1){d=Math.min(d,D[k+N]+2);if(x)d=Math.min(d,D[k+N-1]+2.83);if(x<N-1)d=Math.min(d,D[k+N+1]+2.83);} D[k]=d;}
    for(let k=0;k<NN;k++) if(wv[k]) R[k]=H[k]-Math.min(4,0.10+D[k]*0.11);
    // surface level spread outward so the sheet dips under the bank
    const L=new Float32Array(NN).fill(NaN); for(let k=0;k<NN;k++) if(wv[k]) L[k]=H[k];
    for(let it=0;it<3;it++){ const S=L.slice(); for(let y=0;y<N;y++) for(let x=0;x<N;x++){const k=y*N+x; if(S[k]===S[k])continue; let s=0,n=0;
      for(let b=-1;b<=1;b++) for(let a=-1;a<=1;a++){const xx=x+a,yy=y+b; if(xx<0||yy<0||xx>=N||yy>=N)continue; const v=S[yy*N+xx]; if(v===v){s+=v;n++;}} if(n)L[k]=s/n;}}
    const pos=[],dep=[],idx=[],map=new Int32Array(NN).fill(-1),st=2;
    const vert=(x,y)=>{const k=y*N+x; if(map[k]<0){map[k]=pos.length/3; pos.push(x*2-256,L[k],y*2-256); dep.push(L[k]-R[k]);} return map[k];};
    for(let y=0;y<N-1;y+=st) for(let x=0;x<N-1;x+=st){
      let w=0,ok=true; for(let b=0;b<=st;b++) for(let a=0;a<=st;a++) w+=wv[(y+b)*N+x+a];
      if(!w)continue; for(const [a,b] of [[0,0],[st,0],[0,st],[st,st]]) if(!(L[(y+b)*N+x+a]===L[(y+b)*N+x+a])) ok=false; if(!ok)continue;
      const a=vert(x,y),b=vert(x+st,y),c=vert(x,y+st),d=vert(x+st,y+st); idx.push(a,c,b,b,c,d);
    }
    if(idx.length) water={pos:new Float32Array(pos),dep:new Float32Array(dep),idx:new Uint16Array(idx)};
  }
  // --- normals, matched across tiles through EDG
  const nor=new Int8Array((NN+6*N)*4); let e=null; if(sec.EDG&&sec.EDG.len>=N*8) e=new Int16Array(buf,sec.EDG.off,N*4);
  for(let y=0,k=0;y<N;y++) for(let x=0;x<N;x++,k++){
    const h=R[k];
    const w=x?R[k-1]:(e?h+e[2*N+y]/50:2*h-R[k+1]), E=x<N-1?R[k+1]:(e?h+e[3*N+y]/50:2*h-R[k-1]);
    const n=y?R[k-N]:(e?h+e[x]/50:2*h-R[k+N]), s=y<N-1?R[k+N]:(e?h+e[N+x]/50:2*h-R[k-N]);
    let nx=(w-E)/4,nz=(n-s)/4; const l=127/Math.hypot(nx,1,nz); nor[k*4]=Math.round(nx*l);nor[k*4+1]=Math.round(l);nor[k*4+2]=Math.round(nz*l);
  }
  // --- skirt vertices: rows 0,128,256 then cols 0,128,256
  let q=NN; for(const y of [0,CH,2*CH]) for(let x=0;x<N;x++,q++) cp(y*N+x); for(const x of [0,CH,2*CH]) for(let y=0;y<N;y++,q++) cp(y*N+x);
  function cp(k){R[q]=R[k];nor[q*4]=nor[k*4];nor[q*4+1]=nor[k*4+1];nor[q*4+2]=nor[k*4+2];}
  // --- per chunk bounds and LOD errors
  const info=new Float32Array(4*(2+LODS));
  for(let c=0;c<4;c++){const x0=(c&1)*CH,y0=(c>>1)*CH; let mn=1e9,mx=-1e9;
    for(let y=y0;y<=y0+CH;y++) for(let x=x0;x<=x0+CH;x++){const h=R[y*N+x]; if(h<mn)mn=h; if(h>mx)mx=h;}
    const o=c*(2+LODS); info[o]=mn;info[o+1]=mx;
    for(let l=1;l<LODS;l++){const s=1<<l; let er=0,m=0,se=0; for(let y=y0;y<y0+CH;y+=s) for(let x=x0;x<x0+CH;x+=s){const a=R[y*N+x],b=R[y*N+x+s],cc=R[(y+s)*N+x],d=R[(y+s)*N+x+s];
      for(let yy=0;yy<s;yy+=(s>4?2:1)) for(let xx=0;xx<s;xx+=(s>4?2:1)){const u=xx/s,v=yy/s; const p=u+v<=1?a+(b-a)*u+(cc-a)*v:d+(cc-d)*(1-u)+(b-d)*(1-v); const D=Math.abs(p-R[(y+yy)*N+x+xx]); if(D>er)er=D; se+=D*D;m++;}}
      info[o+2+l]=Math.max(er*.35,Math.sqrt(se/m)*2.2);}
  }
  // --- canopy shade map (2 m) from the trees: sun blocking beyond the shadow map, ambient under trees
  const shade=new Uint8Array(65536);
  if(sec.TRE&&sec.TRE.len>264) try{
    const o=sec.TRE.off,n=new DataView(buf).getUint32(o,true); let p=o+4+65*4; const X=new Uint16Array(buf,p,n);p+=n*2;const Z=new Uint16Array(buf,p,n);p+=n*2; const HH=u8.subarray(p,p+n);p+=n;const RR=u8.subarray(p,p+n);p+=n;const K=u8.subarray(p,p+n);
    const A=new Float32Array(65536);
    for(let t=0;t<n;t++){ if(K[t]===8||HH[t]<12) continue; const r=RR[t]*.1/2,cx=X[t]/256,cz=Z[t]/256,m=K[t]>=3&&K[t]<=5?1.1:.85; if(r<.4)continue;
      const x0=Math.max(0,Math.floor(cx-r-.5)),x1=Math.min(255,Math.ceil(cx+r)),z0=Math.max(0,Math.floor(cz-r-.5)),z1=Math.min(255,Math.ceil(cz+r));
      for(let z=z0;z<=z1;z++) for(let x=x0;x<=x1;x++){const d=Math.hypot(x+.5-cx,z+.5-cz)/r; if(d<1.15) A[z*256+x]+=m*Math.min(1,(1.15-d)*2.2);}}
    for(let k=0;k<65536;k++) shade[k]=Math.round(255*(1-Math.exp(-1.5*A[k])));
  }catch(x){}
  else if(cls) for(let y=0;y<256;y++) for(let x=0;x<256;x++){const c=cls[y*1024+x*2]; shade[y*256+x]=c===0?190:c===11?215:0;}
  const ct=splat(cls,tone);
  const nc=look?overgrow(cls,look[0],look[1]):null;
  return {buf,nc,sec:Object.fromEntries(Object.entries(sec).map(([k,s])=>[k,[s.off,s.len]])),H,R,nor,info,water,ct,shade};
}
// ------------------------------------------------------------------ the ground of the new look
// Nobody has mown since spring. overgrow() turns the measured cover of a tile into that: tall grass, dirt along the pavement, trails, reeds at the water.
// Brenda Lane is drawn by hand, the rest of town follows rules. Runs in the worker with the tile, so driving stays smooth.
// centre line of Brenda Lane and the dirt footpaths beside it (world metres)
export const ROAD = [3045.6, -823.5, 3054.9, -828, 3066.8, -835.1, 3075.5, -843.3, 3081, -852.9, 3084.8, -867, 3085.4, -877, 3083.8, -891.3, 3081.2, -907.5, 3081.3, -918.5, 3085.4, -933.5, 3092.7, -946.8, 3101.4, -956.5, 3115.2, -970.2, 3131.2, -986.4, 3148.5, -1004, 3155.6, -1012.6];
const HW = 3.1, R0 = 78, R1 = 104;
const PATHS = [[3103, -960, 3101, -972, 3103, -985, 3107, -993], [3068, -834, 3078, -829, 3089, -820], [3090, -819, 3098, -832, 3107, -847], [3034, -911, 3050, -930, 3070, -944, 3091, -949], [3146, -1000, 3148, -986, 3152, -971]]; // worn by feet, made up
/** the walled yard the game starts in (see game/home.js): kept mown, with a few trodden lines */
export const YARD = [3062.5, -810.5, 3088, -836, 3119, -805, 3104.5, -790.5, 3096.5, -798.5, 3085.5, -787.5];
export const inYard = (x, z) => { if (x < 3062 || x > 3119.5 || z < -836.5 || z > -787) return false; let c = false; for (let i = 0, n = YARD.length, j = n - 2; i < n; j = i, i += 2) if ((YARD[i + 1] > z) !== (YARD[j + 1] > z) && x < (YARD[j] - YARD[i]) * (z - YARD[i + 1]) / (YARD[j + 1] - YARD[i + 1]) + YARD[i]) c = !c; return c; };
const TROD = [[3083, -823, 3078, -817, 3074.7, -814.6, 3071, -812], [3075, -814, 3076.5, -810.5, 3079, -811.5], [3087, -825, 3095, -825, 3099, -820, 3098, -812, 3093, -802]];
const seg = (P, x, z) => { let m = 1e12; for (let i = 0; i + 3 < P.length; i += 2) { const ax = P[i], az = P[i + 1], dx = P[i + 2] - ax, dz = P[i + 3] - az; let t = ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1); t = t < 0 ? 0 : t > 1 ? 1 : t; const ex = ax + dx * t - x, ez = az + dz * t - z, d = ex * ex + ez * ez; if (d < m) m = d; } return Math.sqrt(m); };
/** metres from the middle of the street */
export const road = (x, z) => x < 2930 || x > 3270 || z < -1130 || z > -705 ? 1e3 : seg(ROAD, x, z);
const hsh = (a, b) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const vn = (x, z) => { const i = Math.floor(x), j = Math.floor(z); let u = x - i, v = z - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return (hsh(i, j) * (1 - u) + hsh(i + 1, j) * u) * (1 - v) + (hsh(i, j + 1) * (1 - u) + hsh(i + 1, j + 1) * u) * v; };
/** Brenda Lane. c = the measured class (see palette.js), d = metres from the middle of the street */
function brenda(c, x, z, d) {
  const n = vn(x * .21, z * .21), m = vn(x * .055 + 9, z * .055), e = d - HW; if (inYard(x, z)) { for (const P of TROD) if (seg(P, x, z) < .5 + n * .7) return 6; return c === 2 ? 1 : c; } for (const P of PATHS) if (seg(P, x, z) < .62 + n * .5) return 6;
  if (e < .55 + n * 1.5) return n > .72 ? 5 : 6; // the worn shoulder
  if (c === 0 || c === 11 || c === 14) return e < 4 + m * 9 || m > .74 ? 2 : c; // rough grass creeps in under the trees beside the street
  if (n > .80 && m > .42) return 6; return m < .20 ? 1 : 2; }
// the walled places of the clans: x, z, angle, half length, half width. Somebody still cuts the grass in there
const KEPT = [[2342, 1110, .1, 19, 16], [2662, 126, .35, 23, 18], [314, -774, 0, 21, 17], [2193, -470, 0, 25, 19], [-74, 294, .2, 20, 16], [3718, 854, -.15, 23, 17], [2158, 1778, .4, 20, 16], [1170, -790, .1, 23, 18]].map(k => [...k, Math.cos(k[2]), Math.sin(k[2])]);
const kept = (F, x, z) => { for (const [a, b, , l, w, c, s] of F) { const p = x - a, q = z - b; if (p > 34 || p < -34 || q > 34 || q < -34) continue; if (Math.abs(p * c + q * s) < l + 1 && Math.abs(q * c - p * s) < w + 1) return true; } return false; };
/** metres to the closest cell of a kind, two sweeps */
function far2(cls, is) { const D = new Float32Array(262144); for (let k = 0; k < 262144; k++) D[k] = is[cls[k] & 15] ? 0 : 60;
  for (let y = 0, k = 0; y < 512; y++) for (let x = 0; x < 512; x++, k++) { let d = D[k]; if (!d) continue; if (x) d = Math.min(d, D[k - 1] + 1); if (y) { d = Math.min(d, D[k - 512] + 1); if (x) d = Math.min(d, D[k - 513] + 1.414); if (x < 511) d = Math.min(d, D[k - 511] + 1.414); } D[k] = d; }
  for (let y = 511, k = 262143; y >= 0; y--) for (let x = 511; x >= 0; x--, k--) { let d = D[k]; if (!d) continue; if (x < 511) d = Math.min(d, D[k + 1] + 1); if (y < 511) { d = Math.min(d, D[k + 512] + 1); if (x < 511) d = Math.min(d, D[k + 513] + 1.414); if (x) d = Math.min(d, D[k + 511] + 1.414); } D[k] = d; } return D; }
const PAVED = [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0], WETC = [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0], GROWS = [1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 1, 1];
/** vn(x * f + ox, z * f + oz) for one tile, with every lattice point hashed only once */
const vnT = (x0, z0, f, ox, oz) => { const i0 = Math.floor(x0 * f + ox) - 1, j0 = Math.floor(z0 * f + oz) - 1, w = Math.ceil(516 * f) + 4, G = new Float64Array(w * w); for (let b = 0, k = 0; b < w; b++) for (let a = 0; a < w; a++, k++) G[k] = hsh(i0 + a, j0 + b);
  return (x, z) => { x = x * f + ox - i0; z = z * f + oz - j0; const i = x | 0, j = z | 0, k = j * w + i; let u = x - i, v = z - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return (G[k] * (1 - u) + G[k + 1] * u) * (1 - v) + (G[k + w] * (1 - u) + G[k + w + 1] * u) * v; }; };
/** the 512 x 512 cover classes of the tile with centre cx, cz as the new look sees them */
export function overgrow(cls, cx, cz) {
  const a = new Uint8Array(262144), x0 = cx - 256, z0 = cz - 256, P = far2(cls, PAVED), W = far2(cls, WETC), own = cx + 256 > 2930 && cx - 256 < 3270 && cz + 256 > -1130 && cz - 256 < -705;
  const N1 = vnT(x0, z0, .21, 0, 0), N2 = vnT(x0, z0, .055, 9, 0), N3 = vnT(x0, z0, .019, 3.7, 8.1), forts = KEPT.filter(f => Math.abs(f[0] - cx) < 292 && Math.abs(f[1] - cz) < 292), walled = forts.length > 0;
  for (let j = 0, k = 0; j < 512; j++) for (let q = 0; q < 512; q++, k++) {
    const c = cls[k] & 15; a[k] = c; if (!GROWS[c]) continue; const x = x0 + q + .5, z = z0 + j + .5;
    if (own && x > 2930 && x < 3270 && z > -1130 && z < -705) { const d = road(x, z); if (d < R0 || d < R1 && hsh(x | 0, z | 0) > (d - R0) / (R1 - R0)) { a[k] = brenda(c, x, z, d); continue; } }
    const e = P[k], w = W[k], n = N1(x, z), m = N2(x, z), wood = c === 0 || c === 11 || c === 14;
    if (w < 1.1 + m * 3.4 && n > .30) { a[k] = 9; continue; } // reeds where the grass meets the water
    if (walled && kept(forts, x, z)) { a[k] = e < .7 ? 6 : wood || c === 15 ? c : 1; continue; }
    if (e < .40 + n * 1.35) { a[k] = n > .74 ? 5 : 6; continue; } // the worn shoulder
    if (wood) { if (e < 2.5 + m * 9 || m > .82 && c !== 11) a[k] = 2; continue; } // rough grass creeps in under the trees
    if (c === 15) { a[k] = n > .5 ? 14 : 2; continue; }
    const t = N3(x, z) - .5; if (t < .022 && t > -.022) { const gx = N3(x + 1, z) - .5 - t, gz = N3(x, z + 1) - .5 - t; if (Math.abs(t) < Math.hypot(gx, gz) * (.34 + n * .62)) { a[k] = 6; continue; } } // trails: the dead like to walk in line
    a[k] = n > .84 && m > .46 ? 6 : m < .20 ? 1 : 2; }
  return a;
}
/** ground texture sheets -> RGBA (albedo+height) and RG normal arrays */
export async function decodeTex(albBuf,hBuf,S,n){
  const px=async b=>{const im=await createImageBitmap(new Blob([b]),{premultiplyAlpha:'none',colorSpaceConversion:'none'}); const c=new OffscreenCanvas(S,S*n),g=c.getContext('2d',{willReadFrequently:true}); g.drawImage(im,0,0,S,S*n); return g.getImageData(0,0,S,S*n).data;};
  const a=await px(albBuf),h=await px(hBuf),alb=new Uint8Array(a.buffer.slice(0)),nrm=new Uint8Array(S*S*n*2),M=S-1;
  for(let l=0;l<n;l++){const o=l*S*S; for(let y=0;y<S;y++) for(let x=0;x<S;x++){const k=o+y*S+x; alb[k*4+3]=h[k*4];
    const g=(xx,yy)=>h[(o+(yy&M)*S+(xx&M))*4];
    const dx=(g(x-1,y)-g(x+1,y))*2+g(x-1,y-1)-g(x+1,y-1)+g(x-1,y+1)-g(x+1,y+1),dy=(g(x,y-1)-g(x,y+1))*2+g(x-1,y-1)-g(x-1,y+1)+g(x+1,y-1)-g(x+1,y+1);
    const nx=dx*.012,ny=dy*.012,i=1/Math.hypot(nx,ny,1); nrm[k*2]=127.5+nx*i*127.5;nrm[k*2+1]=127.5+ny*i*127.5;}}
  return {alb,nrm};
}
export async function decodeFar(raw){
  const buf=await gunzip(raw),d=new DataView(buf),w=d.getUint32(4,true),h=d.getUint32(8,true),n=w*h,u8=new Uint8Array(buf),sc=(d.getUint32(12,true)>>>16)||50;
  const H=new Float32Array(n),v=new Int32Array(n),o=16;
  for(let y=0,k=0;y<h;y++) for(let x=0;x<w;x++,k++){const u=u8[o+k]|(u8[o+n+k]<<8),r=(u>>>1)^-(u&1);let p=0;if(x)p+=v[k-1];if(y){p+=v[k-w];if(x)p-=v[k-w-1];}let t=(p+r)&65535;if(t>60000)t-=65536;v[k]=t;H[k]=t/sc;}
  const can=u8.slice(o+2*n,o+3*n),cov=u8.slice(o+3*n,o+4*n),con=u8.slice(o+4*n,o+5*n);
  const nor=new Int8Array(n*4); for(let y=0,k=0;y<h;y++) for(let x=0;x<w;x++,k++){const a=x?k-1:k,b=x<w-1?k+1:k,c=y?k-w:k,e=y<h-1?k+w:k; const nx=(H[a]-H[b])/32,nz=(H[c]-H[e])/32,l=127/Math.hypot(nx,1,nz);nor[k*4]=nx*l;nor[k*4+1]=l;nor[k*4+2]=nz*l;}
  return {w,h,H,can,cov,con,nor};
}
