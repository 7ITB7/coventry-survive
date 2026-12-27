// Blood on the ground: a pool that spreads under a body, and spots where a shot went through. One mesh and one draw call for all of it;
// the oldest spot makes room for a new one, and every spot dries and is gone after a while. Only in the new look.
import {LK} from '../look.js';
const N=64,LIFE=110;
export function createGore(ctx){
  const {THREE}=ctx,g=new THREE.InstancedBufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,0,-1,-1,0,1,1,0,1,1,0,-1]),3)); g.setAttribute('normal',new THREE.BufferAttribute(new Float32Array([0,1,0,0,1,0,0,1,0,0,1,0]),3)); g.setIndex([0,1,2,0,2,3]);
  const at=n=>{const a=new THREE.InstancedBufferAttribute(new Float32Array(N*n),n);a.setUsage(THREE.DynamicDrawUsage);return a;},A=at(4),B=at(4),C=at(2); g.setAttribute('gA',A);g.setAttribute('gB',B);g.setAttribute('gC',C); g.instanceCount=N; g.boundingSphere=new THREE.Sphere(new THREE.Vector3(),1e6);
  const un={gT:{value:0},uNz:{value:ctx.noise||null}}; let clock=0,next=0,live=0; const O={x:0,z:0},born=new Float32Array(N).fill(-1e9);
  const m=new THREE.MeshStandardMaterial({roughness:.2,metalness:0,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-3});
  m.onBeforeCompile=s=>{ Object.assign(s.uniforms,un);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 gA,gB; attribute vec2 gC; varying vec2 gP; flat varying vec4 gV; uniform float gT;').replace('#include <begin_vertex>','float ge=cos(gB.w),gs=sin(gB.w); gP=position.xz*gA.w; vec2 gq=vec2(gP.x*ge-gP.y*gs,gP.x*gs+gP.y*ge); vec3 transformed=gA.xyz+vec3(gq.x,gq.x*gC.x+gq.y*gC.y+.018,gq.y); gV=vec4(gB.x,max(gT-gB.y,0.),gB.z,gA.w); if(gT<gB.y||gT-gB.y>'+LIFE.toFixed(1)+') transformed=vec3(0.,-9e4,0.);');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 gP; flat varying vec4 gV; uniform sampler2D uNz; float gD=0.;').replace('#include <map_fragment>',`
  float gr=length(gP)/gV.w,gn=texture2D(uNz,gP*.23+gV.x).r*.62+texture2D(uNz,gP*.71+gV.x*1.7).g*.38,gR,gk;
  if(gV.z>0.){ gR=(1.-exp(-gV.y/gV.z))*(.68+.95*(gn-.5)); gk=(gR-gr)*gV.w; } // a pool that runs out over a few seconds
  else { float f=texture2D(uNz,gP*2.3+gV.x*3.1).b; gk=((f-.5)*1.5+(gn-.5)*.9+.34-gr*.85)*gV.w*.55; } // spots
  float gm=smoothstep(.0,.012,gk); if(gm<.01) discard; float gt=smoothstep(.0,gV.z>0.?.075:.03,gk); gD=smoothstep(18.,75.,gV.y);
  diffuseColor.rgb=mix(mix(vec3(.105,.0085,.0070),vec3(.030,.0024,.0022),gt),mix(vec3(.070,.0160,.0105),vec3(.026,.0070,.0052),gt),gD)*(.62+.42*gn); diffuseColor.a=gm*mix(.80,.97,gt)*(1.-smoothstep(${(LIFE-14).toFixed(1)},${LIFE.toFixed(1)},gV.y));`)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(.34,.80,gD);')
      .replace('#include <lights_fragment_end>','#include <lights_fragment_end>\n reflectedLight.indirectSpecular*=mix(.16,.05,gD); reflectedLight.directSpecular*=.55;'); };
  m.customProgramCacheKey=()=>'gore2'; const mesh=new THREE.Mesh(g,m); mesh.name='gore'; mesh.frustumCulled=false; mesh.receiveShadow=true; mesh.renderOrder=-9; ctx.scene.add(mesh);
  for(let i=0;i<N;i++){A.array[i*4+1]=-9e4;B.array[i*4+1]=-1e9;}
  function put(x,y,z,r,spread,sx,sz,wait){ if(!LK.x||y==null||y!==y)return; if(!live||Math.hypot(x-O.x,z-O.z)>600){ O.x=Math.round(x);O.z=Math.round(z); mesh.position.set(O.x,0,O.z); born.fill(-1e9); B.array.fill(-1e9); }
    const i=next=(next+1)%N; A.array.set([x-O.x,y,z-O.z,r],i*4); B.array.set([Math.random()*9,clock+wait,spread,Math.random()*6.283],i*4); C.array.set([sx,sz],i*2); born[i]=clock+wait; live=LIFE+1; A.needsUpdate=B.needsUpdate=C.needsUpdate=true; }
  return { mesh,
    /** a pool under a body; r = half its width in metres when it has run out */
    pool:(x,y,z,r=.7,sx=0,sz=0)=>put(x,y,z,r,2.6,sx,sz,.35),
    /** the same for a figure that has just gone down: z has x, y, z, its head hp, its size and the slope it lies on. Not on water */
    under(z,k=1){ const I=ctx.app?.game?.inside,h=I?z.y:ctx.height?.(z.x,z.z); if(h==null||Math.abs(h-z.y)>.55)return; const a=.62,c=v=>Math.max(-.8,Math.min(.8,v||0)); put(z.x+(z.hp[0]-z.x)*a,z.y+(z.hp[0]-z.x)*a*c(z.sx)+(z.hp[2]-z.z)*a*c(z.sz),z.z+(z.hp[2]-z.z)*a,(.80+.42*Math.random())*(z.scale||1)*k,3.4,c(z.sx),c(z.sz),.35); },
    /** spots on the ground behind whoever was hit, thrown along (dx,dz) */
    spots(x,y,z,dx,dz,sx=0,sz=0){ const n=1+(Math.random()<.6?1:0); for(let i=0;i<n;i++){ const d=.25+Math.random()*1.25,q=(Math.random()-.5)*.7; const ox=dx*d-dz*q,oz=dz*d+dx*q; put(x+ox,y+ox*sx+oz*sz,z+oz,.13+Math.random()*.22,0,sx,sz,.16+d*.10); } },
    update(dt){ clock+=dt; un.gT.value=clock; if(live>0)live-=dt; mesh.visible=!!LK.x&&(live>0||clock<4); if(clock>4000&&live<=0){clock=0;born.fill(-1e9);B.array.fill(-1e9);B.needsUpdate=true;} },
    clear(){ born.fill(-1e9); B.array.fill(-1e9); B.needsUpdate=true; live=0; }, dispose(){ mesh.removeFromParent(); g.dispose(); m.dispose(); } };
}
