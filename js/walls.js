// Dry-laid fieldstone walls. Positions, course, height and width come from the 2023 lidar bare-earth model (see out/NOTES_ground.md);
// the individual stones are generated. Near the camera: instanced boulders over a dark core. Further out: a lumpy textured strip. Nothing past ~350 m.
const FAR=350, PIECE=8;                       // m
const NEAR_Q=[16,26,42,60], DENS_Q=[.7,.85,1,1.1], MAX_Q=[2600,6500,13000,22000];
const rnd=s=>{ let t=(s+0x6D2B79F5)|0; t=Math.imul(t^(t>>>15),t|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; };
// smooth 1-D noise in [-1,1]
const n1=(x,s)=>{ const i=Math.floor(x),f=x-i,u=f*f*(3-2*f),a=rnd(i*7919+s*131),b=rnd((i+1)*7919+s*131); return (a+(b-a)*u)*2-1; };

export function decodeWAL(sec){
  const {buf,off,len}=sec; if(len<16) return null;
  const d=new DataView(buf,off,len),nL=d.getUint32(0,true),nP=d.getUint32(4,true),y0=d.getFloat32(8,true); if(!nL||!nP) return null;
  let o=16; const cnt=new Uint16Array(nL); for(let i=0;i<nL;i++,o+=2) cnt[i]=d.getUint16(o,true); o=(o+3)&~3;
  const x=new Float32Array(nP),z=new Float32Array(nP),y=new Float32Array(nP),h=new Float32Array(nP),w=new Float32Array(nP),k=512/65535;
  for(let i=0;i<nP;i++,o+=2) x[i]=d.getUint16(o,true)*k-256;
  for(let i=0;i<nP;i++,o+=2) z[i]=d.getUint16(o,true)*k-256;
  for(let i=0;i<nP;i++,o+=2) y[i]=d.getUint16(o,true)*.01+y0;
  for(let i=0;i<nP;i++) h[i]=d.getUint8(o++)*.02;
  for(let i=0;i<nP;i++) w[i]=d.getUint8(o++)*.02;
  return {nL,nP,cnt,x,y,z,h,w};
}

function rockGeo(THREE,seed,squash,det){
  // icosphere cut by a few random planes: reads as split fieldstone, not as a ball
  const g=new THREE.IcosahedronGeometry(1,det), p=g.attributes.position, n=p.count, v=new THREE.Vector3();
  const pl=[]; for(let i=0;i<9;i++){ const a=rnd(seed*97+i)*6.283,b=Math.acos(2*rnd(seed*89+i+50)-1); pl.push([Math.sin(b)*Math.cos(a),Math.cos(b),Math.sin(b)*Math.sin(a),.62+.26*rnd(seed*83+i+99)]); }
  pl.push([0,1,0,.66],[0,-1,0,.66]);
  const uv=new Float32Array(n*2);
  for(let i=0;i<n;i++){ v.fromBufferAttribute(p,i);
    for(const q of pl){ const d=v.x*q[0]+v.y*q[1]+v.z*q[2]-q[3]; if(d>0){ v.x-=q[0]*d*.92; v.y-=q[1]*d*.92; v.z-=q[2]*d*.92; } }
    const s=1+.05*Math.sin(v.x*7+seed)+.05*Math.sin(v.z*9+seed*2)+.03*Math.sin(v.y*13+seed*3); v.multiplyScalar(s);
    p.setXYZ(i,v.x,v.y*squash,v.z); }
  g.computeBoundingBox(); const b=g.boundingBox, c=b.getCenter(new THREE.Vector3()), s=b.getSize(new THREE.Vector3()); g.translate(-c.x,-c.y,-c.z); g.scale(1/s.x,1/s.y,1/s.z); // unit box
  // welded smooth normals blended with face normals = softly bevelled facets
  g.computeVertexNormals(); const fn=g.attributes.normal, map=new Map(), key=i=>Math.round(p.getX(i)*500)+'_'+Math.round(p.getY(i)*500)+'_'+Math.round(p.getZ(i)*500);
  for(let i=0;i<n;i++){ const k=key(i),e=map.get(k)||[0,0,0]; e[0]+=fn.getX(i);e[1]+=fn.getY(i);e[2]+=fn.getZ(i); map.set(k,e); }
  const out=new Float32Array(n*3);
  for(let i=0;i<n;i++){ const e=map.get(key(i)),l=Math.hypot(e[0],e[1],e[2])||1; v.set(e[0]/l*.68+fn.getX(i)*.32,e[1]/l*.68+fn.getY(i)*.32,e[2]/l*.68+fn.getZ(i)*.32).normalize(); out[i*3]=v.x;out[i*3+1]=v.y;out[i*3+2]=v.z;
    const ax=Math.abs(fn.getX(i)),ay=Math.abs(fn.getY(i)),az=Math.abs(fn.getZ(i)),X=p.getX(i),Y=p.getY(i),Z=p.getZ(i); if(ay>ax&&ay>az){uv[i*2]=X;uv[i*2+1]=Z;} else if(ax>az){uv[i*2]=Z;uv[i*2+1]=Y;} else {uv[i*2]=X;uv[i*2+1]=Y;} uv[i*2]*=.55; uv[i*2+1]*=.55; }
  // weld identical vertices to halve vertex work
  const idx=[],m2=new Map(),P=[],N=[],U=[]; for(let i=0;i<n;i++){ const k=key(i)+'|'+Math.round(out[i*3]*40)+'_'+Math.round(out[i*3+1]*40)+'_'+Math.round(out[i*3+2]*40)+'|'+Math.round(uv[i*2]*60)+'_'+Math.round(uv[i*2+1]*60); let j=m2.get(k); if(j===undefined){ j=P.length/3; m2.set(k,j); P.push(p.getX(i),p.getY(i),p.getZ(i)); N.push(out[i*3],out[i*3+1],out[i*3+2]); U.push(uv[i*2],uv[i*2+1]); } idx.push(j); }
  const r=new THREE.BufferGeometry(); r.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); r.setAttribute('normal',new THREE.Float32BufferAttribute(N,3)); r.setAttribute('uv',new THREE.Float32BufferAttribute(U,2)); r.setIndex(idx); return r;
}

export default async function create(ctx){
  const {THREE}=ctx, base=ctx.base||'', T=(f,srgb)=>{ const t=ctx.tex(base+'tex/'+f,{srgb,repeat:true,aniso:4}); return t; };
  const [tFace,tNor,tRock]=await Promise.all([T('walls_face.jpg',true),T('walls_n.jpg',false),T('walls_rock.jpg',true)]);
  const u=ctx.u||{}, uSnow=u.uSnow||{value:0}, uNear={value:NEAR_Q[ctx.quality??2]}, uCam={value:new THREE.Vector3()};
  // snow on up-facing stone, darker damp foot, per-stone texture shift
  const patch=(m,inst)=>{ m.defines={...m.defines,COV_BREAK:1}; m.onBeforeCompile=s=>{ s.uniforms.uSnow=uSnow; s.uniforms.uWNear=uNear; s.uniforms.uWCam=uCam;
      s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWN;varying vec3 vWP;uniform vec3 uWCam;uniform float uWNear;')
        .replace('#include <uv_vertex>','#include <uv_vertex>'+(inst?'\n{vec3 o=instanceMatrix[3].xyz; vMapUv+=fract(o.xz*vec2(.713,.391)+o.y);}':''))
        .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\n'+(inst?'vWN=normalize(mat3(instanceMatrix)*(objectNormal/vec3(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz),dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz))));':'vWN=objectNormal;'))
        .replace('#include <begin_vertex>','#include <begin_vertex>\n'+(inst?'vWP=(instanceMatrix*vec4(transformed,1.)).xyz;':'vWP=(modelMatrix*vec4(transformed,1.)).xyz;\n{float d=distance(vWP.xz,uWCam.xz); float k=1.-smoothstep(uWNear*.8,uWNear*.97,d); vec3 inw=vec3(color.g,0.,color.b)*2.-vec3(1.,0.,1.); transformed-=vec3(inw.x,0.,inw.z)*k*.16; transformed.y-=k*color.a*.13;}'));
      s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vWN;varying vec3 vWP;uniform float uSnow;uniform vec3 uWCam;uniform float uWNear;\nfloat wh(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}\nfloat wn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(wh(i),wh(i+vec2(1,0)),f.x),mix(wh(i+vec2(0,1)),wh(i+vec2(1,1)),f.x),f.y);}')
        .replace('#include <color_fragment>',(inst?'#include <color_fragment>':'diffuseColor.rgb*=mix(.62,1.,vColor.r);\n{float d=distance(vWP.xz,uWCam.xz); diffuseColor.rgb*=mix(.45,1.,smoothstep(uWNear*.72,uWNear*.97,d));}')
          +'\n{float n=wn(vWP.xz*5.)*.6+wn(vWP.xz*19.)*.4; float s=uSnow*smoothstep(.28,.72,normalize(vWN).y+(n-.5)*.5); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.88,.92),clamp(s*1.15,0.,1.));}');
    }; m.customProgramCacheKey=()=>'wall'+(inst?1:0); return m; };
  const matS=patch(new THREE.MeshStandardMaterial({map:tFace,normalMap:tNor,roughness:.95,metalness:0,vertexColors:true}),false); matS.normalScale.set(1.1,1.1); matS.color.setRGB(2.25,2.18,2.05);
  const matR=patch(new THREE.MeshStandardMaterial({map:tRock,roughness:.95,metalness:0}),true); matR.color.setRGB(1.05,1,.92);
  const NH=1500, geos=[rockGeo(THREE,3,.8,1),rockGeo(THREE,11,.7,1),rockGeo(THREE,3,.8,2),rockGeo(THREE,11,.7,2)]; // 0,1 light; 2,3 close-up
  let q=ctx.quality??2; const root=new THREE.Group(); root.name='walls'; ctx.scene.add(root);
  const inst=geos.map((g,i)=>{ const M=i<2?MAX_Q[3]/2:NH,m=new THREE.InstancedMesh(g,matR,M); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(M*3),3); m.instanceColor.setUsage(THREE.DynamicDrawUsage); m.count=0; m.frustumCulled=false; m.receiveShadow=true; m.castShadow=q>=2; root.add(m); return m; });
  const tiles=new Set(), last=new THREE.Vector3(1e9,0,0); let dirty=true;

  // ---- strip: 7-point cross-section every ~1.3 m with lumps
  const CS=[[-1,0,1],[-.86,.52,.55],[-.62,.93,.2],[0,1.04,0],[.62,.93,.2],[.86,.52,.55],[1,0,1]];
  function strip(t){ // t.pc : resampled samples
    const S=t.smp, n=S.length; if(!n) return null; let nv=0,ni=0; for(const l of t.lines){ nv+=(l.n)*7+2; ni+=(l.n-1)*36+0; }
    const P=new Float32Array(nv*3),N=new Float32Array(nv*3),U=new Float32Array(nv*2),C=new Uint8Array(nv*4),I=nv>65535?new Uint32Array(ni+t.lines.length*30):new Uint16Array(ni+t.lines.length*30); let v=0,ii=0;
    for(const l of t.lines){ const v0=v; for(let a=0;a<l.n;a++){ const s=S[l.o+a], end=a===0||a===l.n-1; let c=0,g=(s.d/4)%1e3; const e=end?.35:1;
        for(let k=0;k<7;k++){ const lx=n1(s.d*1.7+k*5.1,s.id)*.09,ly=n1(s.d*2.3+k*3.7,s.id+5)*.10; const off=CS[k][0]*s.w*.5*(end?.6:1)+(k===0||k===6?0:lx*s.w), hy=CS[k][1]*s.h*e*(k===0||k===6?0:1+ly)-(k===0||k===6?.18:0);
          P[v*3]=s.x+s.nx*off; P[v*3+1]=s.y+hy; P[v*3+2]=s.z+s.nz*off; if(k) c+=Math.hypot((CS[k][0]-CS[k-1][0])*s.w*.5,(CS[k][1]-CS[k-1][1])*s.h); U[v*2]=g; U[v*2+1]=(k<3||k>3?c:c)/2+(s.id%7)*.13;
          C[v*4]=k===0||k===6?0:k===1||k===5?190:255; const io=k<3?-1:k>3?1:0; C[v*4+1]=127+127*(io*s.nx); C[v*4+2]=127+127*(io*s.nz); C[v*4+3]=k>=2&&k<=4?255:0; v++; } }
      for(let a=0;a<l.n-1;a++) for(let k=0;k<6;k++){ const A=v0+a*7+k,B=A+7; I[ii++]=A;I[ii++]=A+1;I[ii++]=B;I[ii++]=B;I[ii++]=A+1;I[ii++]=B+1; }
      for(const [b,f] of [[v0,1],[v0+(l.n-1)*7,0]]) for(let k=1;k<6;k++){ I[ii++]=b; if(f){I[ii++]=b+k+1;I[ii++]=b+k;} else {I[ii++]=b+k;I[ii++]=b+k+1;} } }
    const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(P.subarray(0,v*3),3)); g.setAttribute('uv',new THREE.BufferAttribute(U.subarray(0,v*2),2)); g.setAttribute('color',new THREE.BufferAttribute(C.subarray(0,v*4),4,true)); g.setIndex(new THREE.BufferAttribute(I.subarray(0,ii),1)); g.computeVertexNormals(); g.computeBoundingSphere(); return g; }

  // ---- stones of one 8 m piece: Float32 rows of 17 (matrix 16 -> we keep 12 + colour 3 + geometry id)
  const m4=new THREE.Matrix4(),qt=new THREE.Quaternion(),eu=new THREE.Euler(),po=new THREE.Vector3(),sc=new THREE.Vector3();
  function stones(t,p){ const out=[]; const S=t.smp; let r=p.seed; const R=()=>rnd(r++);
    const put=(s,s2,f,off,y,lx,ly,lz,yaw,tl)=>{ const x=s.x+(s2.x-s.x)*f,z=s.z+(s2.z-s.z)*f,gy=s.y+(s2.y-s.y)*f; eu.set((R()-.5)*tl,yaw+(R()-.5)*.35,(R()-.5)*tl); qt.setFromEuler(eu); po.set(t.cx+x+s.nx*off,gy+y,t.cz+z+s.nz*off); sc.set(lx,ly,lz); m4.compose(po,qt,sc);
      const e=m4.elements; for(let i=0;i<16;i++) out.push(e[i]); const g=.98+.62*R(), w=(R()-.3)*.14, dk=y<.12?.82:1; out.push(g*(1+w)*dk,g*dk,g*(1-w)*dk,(R()*2)|0); };
    for(let a=p.a;a<p.b;a++){ const s=S[a],s2=S[a+1], L=Math.hypot(s2.x-s.x,s2.z-s.z), yaw=Math.atan2(-(s2.z-s.z),s2.x-s.x), h=(s.h+s2.h)/2,w=(s.w+s2.w)/2;
      // faces, course by course
      let y=0; const lean=.17; while(y<h-.10){ const ch=.13+.17*R()*(1.15-y/h*.4); for(const sd of [-1,1]){ let x=-R()*.2; while(x<L){ const len=.2+.5*R()*R()+.12*R(); const dep=.26+.2*R(); const f=(x+len/2)/L; if(f<1.02) put(s,s2,Math.min(1,f),sd*(w*.5-dep*.36-lean*w*(y/h)*.55+(R()-.5)*.07),y+ch*.46+(R()-.5)*.11,len*1.12,ch*(1.05+.65*R()),dep,yaw,.42); x+=len*.96; } } y+=ch*.93; }
      // capstones and tumbled ones at the foot
      let x=R()*.15; while(x<L){ const len=.3+.38*R(), wd=Math.min(w*.78,.42+.38*R()), hh=.13+.12*R(); put(s,s2,Math.min(1,(x+len/2)/L),(R()-.5)*w*.22,h-hh*.32,len*1.1,hh*1.3,wd,yaw+(R()-.5)*.5,.3); if(w-wd>.42) put(s,s2,Math.min(1,(x+len/2)/L),(R()<.5?-1:1)*w*.3,h-hh*.55,.3+.1*R(),hh*1.2,.3,yaw,.4); x+=len*.97; }
      if(R()<.42*L/1.3){ const sd=R()<.5?-1:1,sz=.16+.2*R(); put(s,s2,R(),sd*(w*.5+.1+.28*R()),sz*.16,sz*1.3,sz*.7,sz,R()*6,.5); }
    }
    return new Float32Array(out); }

  async function addTile(tile){ if(!tile.sec.WAL) return; const W=decodeWAL(tile.sec.WAL); if(!W) return; const {cx,cz}=tile;
    const t={cx,cz,smp:[],lines:[],pcs:[],mesh:null,tile}; let o=0; const hAt=(x,z,y)=>{ const v=ctx.height&&ctx.height(cx+x,cz+z); return v==null||v!==v||Math.abs(v-y)>2.5?y:v; };
    for(let l=0;l<W.nL;l++){ if(l%12===11&&ctx.idle){ await ctx.idle(); if(tile.dead) return; } const n=W.cnt[l], o0=t.smp.length, id=(tile.i*4001+tile.j*977+l*13)|0; let d=0;
      for(let a=0;a<n-1;a++){ const i=o+a,k=i+1,dx=W.x[k]-W.x[i],dz=W.z[k]-W.z[i],L=Math.hypot(dx,dz); if(L<.02) continue; const m=Math.max(1,Math.round(L/1.3)); const nx=-dz/L,nz=dx/L;
        for(let b=0;b<m+(a===n-2?1:0);b++){ const f=b/m,x=W.x[i]+dx*f,z=W.z[i]+dz*f,y=W.y[i]+(W.y[k]-W.y[i])*f, un=n1((d+L*f)*.35,id)*.10;
          t.smp.push({x,z,y:hAt(x,z,y),h:(W.h[i]+(W.h[k]-W.h[i])*f)*(1+un),w:W.w[i]+(W.w[k]-W.w[i])*f,nx,nz,d:d+L*f,id}); } d+=L; }
      const c=t.smp.length-o0; o+=n; if(c<2){ t.smp.length=o0; continue; }
      for(let a=1;a<c-1;a++){ const A=t.smp[o0+a-1],B=t.smp[o0+a+1],l2=Math.hypot(B.x-A.x,B.z-A.z)||1,s=t.smp[o0+a]; s.nx=-(B.z-A.z)/l2; s.nz=(B.x-A.x)/l2; }
      t.lines.push({o:o0,n:c}); const st=Math.round(PIECE/1.3); for(let a=0;a<c-1;a+=st){ const b=Math.min(c-1,a+st),m=t.smp[o0+((a+b)>>1)]; t.pcs.push({a:o0+a,b:o0+b,x:cx+m.x,z:cz+m.z,y:m.y,seed:(id*31+a*1009)|0,data:null}); } }
    if(ctx.idle) await ctx.idle(); if(tile.dead) return;
    const g=strip(t); if(!g) return; const mesh=new THREE.Mesh(g,matS); mesh.receiveShadow=true; mesh.castShadow=q>=3; mesh.name='wall'; tile.group.add(mesh); t.mesh=mesh; tile.user.walls=t; tiles.add(t); dirty=true; }
  function removeTile(tile){ const t=tile.user.walls; if(!t) return; tiles.delete(t); tile.group.remove(t.mesh); t.mesh.geometry.dispose(); tile.user.walls=null; dirty=true; }

  /** knock a gap into every wall within r of x, z; returns how many samples fell */
  function breach(x,z,r){ let n=0; for(const t of tiles){ if(Math.abs(x-t.cx)>258+r||Math.abs(z-t.cz)>258+r||!t.mesh) continue; const P=t.mesh.geometry.attributes.position; let hit=0;
      for(let i=0;i<t.smp.length;i++){ const s=t.smp[i],d=Math.hypot(t.cx+s.x-x,t.cz+s.z-z); if(d>r||s.h<.2) continue; hit++; s.h=.05+.1*rnd(i*13+7); for(let k=0;k<7;k++) P.array[(i*7+k)*3+1]=s.y+(k===0||k===6?-.1:s.h*(.4+.6*rnd(i*31+k))); }
      if(hit){ n+=hit; P.needsUpdate=true; for(const p of t.pcs) if(Math.hypot(p.x-x,p.z-z)<r+PIECE) p.data=null; dirty=true; t.tile.user.mv=null; } } return n; }
  let job=null; // chunked rebuild
  const near=[]; function start(cam){ near.length=0; const R=NEAR_Q[q],R2=(R+PIECE)*(R+PIECE); for(const t of tiles){ if(Math.abs(cam.x-t.cx)>256+R+PIECE||Math.abs(cam.z-t.cz)>256+R+PIECE) continue; for(const p of t.pcs){ const dx=p.x-cam.x,dz=p.z-cam.z,d=dx*dx+dz*dz; if(d<R2){ p.t=t;p.d2=d; near.push(p); } else if(p.data&&d>R2*4) p.data=null; } } near.sort((a,b)=>a.d2-b.d2); job={i:0}; last.copy(cam); dirty=false; }
  function step(ms){ const t0=performance.now(); while(job.i<near.length){ const p=near[job.i]; if(!p.data) p.data=stones(p.t,p); job.i++; if(performance.now()-t0>ms) return; }
    const n=[0,0,0,0],cap=MAX_Q[q]>>1,keep=DENS_Q[q],hq=q>=1?[0,8,11,15][q]:-1; for(const p of near){ const D=p.data, hi=p.d2<hq*hq?2:0; for(let k=0;k<D.length;k+=20){ if(keep<1&&((k*7)%100)/100>keep) continue; let g=D[k+19]+hi; if(g>1&&n[g]>=NH) g-=2; if(n[g]>=(g>1?NH:cap)) continue; const m=inst[g]; const at=n[g]++; const A=m.instanceMatrix.array,C=m.instanceColor.array; for(let i=0;i<16;i++) A[at*16+i]=D[k+i]; C[at*3]=D[k+16];C[at*3+1]=D[k+17];C[at*3+2]=D[k+18]; } }
    inst.forEach((m,i)=>{ m.count=n[i]; m.visible=n[i]>0; m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0,n[i]*16); m.instanceMatrix.needsUpdate=true; m.instanceColor.clearUpdateRanges(); m.instanceColor.addUpdateRange(0,n[i]*3); m.instanceColor.needsUpdate=true; });
    const R=NEAR_Q[q]; uNear.value=near.length&&near.reduce((s,p)=>s+(p.data.length/20),0)*Math.min(1,keep)>MAX_Q[q]*.98? Math.min(R,Math.sqrt(near[Math.floor(near.length*.8)].d2)):R; uCam.value.copy(last); job=null; }

  return { addTile, removeTile, breach, async restore(tile){ if(!tile.user.walls) return; removeTile(tile); await addTile(tile); },
    update(dt,cam){ for(const t of tiles){ const dx=Math.max(0,Math.abs(cam.x-t.cx)-256),dz=Math.max(0,Math.abs(cam.z-t.cz)-256); t.mesh.visible=dx*dx+dz*dz<FAR*FAR; }
      if(job) step(2.5); else if(tiles.size&&(dirty||Math.hypot(cam.x-last.x,cam.z-last.z)>NEAR_Q[q]*.13)){ start(cam); step(2.5); } },
    setQuality(v){ if(v===q) return; q=v; inst.forEach(m=>m.castShadow=q>=2); for(const t of tiles) t.mesh.castShadow=q>=3; dirty=true; job=null; },
    setSeason(){}, stats:()=>({tiles:tiles.size,near:near.length,inst:inst.map(m=>m.count)}),
    dispose(){ for(const t of [...tiles]) removeTile(t.tile); ctx.scene.remove(root); geos.forEach(g=>g.dispose()); matS.dispose(); matR.dispose(); } };
}
