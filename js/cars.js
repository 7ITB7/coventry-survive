// Every car, van and truck that stands around town: body, see-through windows, seats, wheels, paint, rust and dust.
// The shapes are our own, modelled offline and packed into tex/cars.bin. Two draw calls for all of them: bodies, and the glass of the closest ones.
import { SKYFN, DOMFN, clouds, skyU } from './sky.js'
import { GLK, GMIST } from './look.js'
import { slimGeo } from './lean.js'

// material numbers in the mesh: 0 paint 1 second paint 2 glass 3 rubber and trim 4 chrome 5 gap 6 head lamp 7 tail lamp 8 amber 9 tire 10 alloy 11 steel wheel
// 12 cloth 13 plastic 14 plate 15 light bar 16 sheet metal 17 lettering 18 underneath 19 bed 20 wood 21 canvas
const ROUGH = [.13, .15, .05, .78, .16, .95, .10, .16, .16, .93, .34, .62, .96, .72, .55, .25, .46, .60, .97, .88, .90, .95]
const SHINE = [1, 1, 1, .10, 1, 0, .9, .75, .75, 0, .8, .22, 0, .10, .2, .5, .55, .3, 0, .12, 0, 0]
const F0 = [.085, .085, .10, .04, .62, 0, .16, .07, .07, .02, .42, .12, .0, .035, .04, .06, .05, .04, 0, .05, .02, .02]
const num = v => v.toFixed(3)

/** what stands around a car: sky, clouds, a line of trees, the ground */
export const CARENV = `vec3 carEnv(vec3 d,float lod){ float az=atan(d.z,d.x),tl=.11+.05*sin(az*5.+1.)+.035*sin(az*13.)+.02*sin(az*29.); vec3 sk; if(covLook.x>.5){ vec3 q=normalize(vec3(d.x,max(d.y,.01),d.z)); sk=skyNew(skyLut(q)*1.12,q,uNight); if(uDomR.z>.5){ vec4 c=domLit(textureLod(uDome,domUv(q),2.+lod),q,uKeyD,uKeyE,uSkyC,sk); sk=mix(sk,c.rgb,c.a); } } else sk=uSkyC*mix(.95,.55,smoothstep(.1,.9,d.y))*.42;
 vec3 tr=mix(uSkyC*vec3(.050,.056,.036),uGndC*.42,smoothstep(.02,-.10,d.y)); float w=.02+lod*.03; return mix(tr,sk,smoothstep(tl-w,tl+w,d.y)); }`
/** where the windshield of the car you drive begins: everything behind it is left out while you look out of it. The numbers come with the cabin (cabin.js) */
export const CUT = { a: { value: null }, b: { value: null } }
/** glass: the see-through windows of the closest cars. Otherwise the body */
export function carMaterial(ctx, { glass = false, inst = null, two = null } = {}) {
  const { THREE, u: U } = ctx, z = { value: 0 }; CUT.a.value ||= new THREE.Vector4(); CUT.b.value ||= new THREE.Vector4(); const m = new THREE.MeshStandardMaterial({ roughness: .5, metalness: 0 }); m.defines = { ...m.defines, ...(glass ? { CAR_GLASS: 1 } : { COV_BREAK: 1, COV_CEL: '1.15', COV_CELK: '.55', COV_INK: '.42' }) }
  if (glass) { m.transparent = true; m.depthWrite = false; m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.side = THREE.DoubleSide }
  // roads are see-through ribbons pulled towards the camera (drawn first, order -10): cars come after them, or the road would cover the tires
  else { m.transparent = true; m.blending = THREE.NoBlending; m.depthWrite = true }
  m.userData.inst = inst
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uNz: { value: ctx.noise || null }, uSnow: U.uSnow || z, uNight: U.uNight || z, uSkyC: U.uSkyCol || { value: new THREE.Color(.6, .7, .8) }, uGndC: U.uGroundCol || { value: new THREE.Color(.2, .2, .15) }, uTime: U.uTime || z, uTwo: { value: two || new THREE.Vector4() }, uCut: CUT.a, uCut2: CUT.b, uInst: { value: inst || new THREE.Vector4(1, 1, 1, 0) }, ...clouds, ...skyU })
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 aA,aC; uniform vec4 uInst; varying vec3 vP,vLn,vCc; varying vec4 vA,vI; varying float vPl;
float ch(vec3 q){ return fract(sin(dot(q,vec3(127.1,311.7,74.7)))*43758.5453); } float cn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(ch(i),ch(i+vec3(1,0,0)),f.x),mix(ch(i+vec3(0,1,0)),ch(i+vec3(1,1,0)),f.x),f.y),mix(mix(ch(i+vec3(0,0,1)),ch(i+vec3(1,0,1)),f.x),mix(ch(i+vec3(0,1,1)),ch(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
      .replace('#include <begin_vertex>', `vec3 transformed=position; vP=position; vLn=normal; vA=vec4(aA.xy/255.,aA.zw); vPl=aA.y/255.-.5; vCc=aC.rgb*aC.rgb;
#ifdef USE_BATCHING_COLOR
 vI=getBatchingColor(getIndirectIndex(gl_DrawID));
#else
 vI=uInst;
#endif
 { float fg=floor(vI.a/16.); if(mod(fg,8.)>3.5&&abs(aA.z-17.)<.5) transformed=vec3(0.); if(mod(fg,4.)>1.5){ float sd=fract(vI.a)*17.,k=mod(fg,2.)>.5?.8:1.; vec3 q=position*2.3+sd; vec3 d=vec3(cn(q),cn(q+9.),cn(q+17.))-.5; float w=smoothstep(.12,.5,position.y); transformed+=d*.17*w*k; transformed-=normal*.10*w*smoothstep(.58,.80,cn(position*1.4+sd*3.))*k; } }`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
${GLK}${SKYFN}
${DOMFN}
varying vec3 vP,vLn,vCc; varying vec4 vA,vI; uniform sampler2D uNz; uniform float uSnow,uNight,uTime; uniform vec3 uSkyC,uGndC; uniform vec4 uTwo,uCut,uCut2;
const float RGH[22]=float[22](${ROUGH.map(num)}),SHN[22]=float[22](${SHINE.map(num)}),FZ[22]=float[22](${F0.map(num)});
float ch1(float n){ return fract(sin(n*12.9898)*43758.5453); } varying float vPl;
const int GLY[20]=int[20](31599,11415,29671,29647,23497,31183,31215,29257,31727,31689,31725,27566,31015,27502,31143,31140,31087,23533,23469,23213);
int cM; float cR=.5,cS=0.,cF=.04,cSn=0.,cA=1.; vec3 cE=vec3(0.),cT=vec3(1.);
${CARENV}`)
      .replace('#include <color_fragment>', `
 { cM=int(vA.z+.5); float ag=mod(floor(vI.a),16.)/15.,sd=floor(fract(vI.a)*64.+.5)/64.,fg=floor(vI.a/16.); bool burnt=mod(fg,2.)>.5,lit=mod(fg,16.)>7.5,brk=mod(fg,32.)>15.5,srn=mod(fg,64.)>31.5;
  if(mod(fg,128.)>63.5){ float zc=uCut.x+uCut.y*(vP.y-uCut2.x)+uCut.z*pow(min(abs(vP.x)*uCut.w,1.35),uCut2.y); if(vP.z>zc-.01&&vP.z<uCut2.z) discard; } // you sit in this one: the cabin has its own inside
  vec3 ln=normalize(vLn),al=abs(ln),wn=normalize(transpose(mat3(viewMatrix))*normalize(vNormal)); vec2 q=al.y>.6?vP.xz:al.x>al.z?vP.zy:vP.xy; q+=sd*7.;
  float n1=texture2D(uNz,q*.23).r,n2=texture2D(uNz,q*.9).g,n3=texture2D(uNz,q*3.7).b; vec3 c=vCc; cR=RGH[cM]; cS=SHN[cM]; cF=FZ[cM]; float cover=0.;
  if(cM==0) c=vI.rgb; else if(cM==1&&uTwo.w>.5&&vCc.g>.5) c=uTwo.rgb; bool pt=cM<2||cM==16;
  if(pt){ // paint: old coats go dull and chalky from above, rust eats the edges, arches and sills
   float up=smoothstep(.25,.95,wn.y),fd=ag*ag*(.30+.70*up)*smoothstep(.25,.75,n1*.7+n2*.3); float lu=dot(c,vec3(.3,.6,.1)); c=mix(c,vec3(lu)*1.1+.035,fd*.55); cR=mix(cR,.72,fd); cS*=1.-.75*fd;
   float r0=vA.y*(.35+.65*ag)+(ag-.62)*.55, rk=smoothstep(.60,.66,r0*.62+(n2*.55+n1*.30+n3*.15)*.62-.10+.0)*step(.18,ag); vec3 rc=mix(vec3(.085,.035,.018),vec3(.235,.095,.034),n3*.7+n1*.3)*(.7+.6*n2); float hl=smoothstep(.565,.60,r0*.62+(n2*.55+n1*.30+n3*.15)*.62-.10)*step(.18,ag); c=mix(c,c*.55+vec3(.05,.03,.02),hl*.6); c=mix(c,rc,rk); cR=mix(cR,.95,rk); cS*=1.-rk; cover=rk; }
  else if(cM==4){ float rk=smoothstep(.62,.70,(n2*.6+n3*.4)*.7+ag*.34); c=mix(c,vec3(.17,.075,.035),rk*.85); cT=c; cS*=1.-rk; cR=mix(cR+ag*.12,.9,rk); }
  else if(cM==6){ float fl=abs(fract(vP.x*34.)-.5)*2.,hr=smoothstep(.06,.02,abs(fract(vP.y*23.+.3)-.5)); c=mix(vec3(.11,.118,.128),vec3(.52,.55,.58),pow(fl,1.6))*(1.-.45*hr); c=mix(c,vec3(.36,.31,.19),ag*.45); if(lit) cE=vec3(1.,.90,.70)*(1.3+2.4*uNight); } else if(cM==5){ c=mix(vec3(.004),vI.rgb*.055,.5); }
  else if(cM==7||cM==8){ vec2 g=vP.xy*62.; c*=.55+.45*step(.5,fract(g.x))*step(.5,fract(g.y))+.35*n3; if(cM==7) cE=c*(brk?3.4:lit?.55+.5*uNight:0.); }
  else if(cM==10||cM==11){ c*=.82+.3*n3; float bd=smoothstep(.35,.75,n2+ag*.2)*.55; c=mix(c,vec3(.085,.062,.045),bd); cS*=1.-bd; cT=vec3(.9); if(cM==11){ float rk=smoothstep(.60,.70,n2*.6+n3*.3+ag*.30); c=mix(c,vec3(.13,.060,.030),rk); cS*=1.-rk; } }
  else if(cM==14){ vec2 g=vec2((vP.z<0.?-vP.x:vP.x)+.1225,vP.y-(vCc.r>2.?0.:floor(vP.y*100.)*0.)); float u=g.x/.035,ci=floor(u); vec2 w=vec2(fract(u)*4.,(vPl+.27)*9.6); if(ci>=0.&&ci<7.&&w.x<3.&&w.y>=0.&&w.y<5.){ int gl=GLY[int(ch1(ci*7.7+sd*91.)*20.)%(ci<2.?10:10)+(ci<2.?10:0)]; int bt=int(w.x)+3*(4-int(w.y)); if(((gl>>(14-bt))&1)==1) c=vec3(.022,.050,.150); } c=mix(c,vec3(.10,.22,.45),smoothstep(.40,.47,vPl)*.6); }
  else if(cM==15){ float sd2=vP.x<0.?0.:.5,ft=fract(uTime*1.55+sd2); cE=c*(srn?(ft<.42&&fract(ft*7.1)<.62?7.:.12):.05+.10*uNight); }
  else if(cM==2){ c=vec3(.010,.017,.015); } else if(cM==12||cM==13){ c*=(.72+.5*n3)*mix(.16,1.,smoothstep(.42,1.,vP.y)); } else if(cM==9){ c*=.75+.4*n2; float rr=length(vP.yz),an=atan(vP.y,vP.z)/6.2832+.5; // ribs, raised letters and tread
   if(al.x>.5){ c*=.80+.35*smoothstep(.2,.8,abs(fract(rr*82.)*2.-1.)); float ci=floor(an*64.),lb=(rr-.243)/.026; if(lb>0.&&lb<1.&&mod(ci,32.)<19.&&mod(ci,32.)!=8.&&mod(ci,32.)!=13.){ vec2 w=vec2(fract(an*64.)*4.,lb*5.); if(w.x<3.){ int gl=GLY[int(ch1(mod(ci,32.)*3.7)*20.)%10+10]; int bt=int(w.x)+3*(4-int(w.y)); if(((gl>>(14-bt))&1)==1) c=c*1.9+.018; } } }
   else { float gv=smoothstep(.16,.05,abs(fract(vP.x*21.+.5)-.5)),sp=smoothstep(.17,.09,abs(fract(an*46.+sign(vP.x)*abs(vP.x)*6.)-.5))*step(.035,abs(vP.x)); c*=1.-.72*max(gv,sp); } float bd=smoothstep(.45,.8,n1)*.35; c=mix(c,vec3(.12,.095,.07),bd); } else if(cM==19){ c*=.7+.6*n2; c=mix(c,vec3(.20,.17,.13),smoothstep(.45,.75,n1)*.5); } else if(cM==20){ c*=.55+.8*texture2D(uNz,q*vec2(.5,7.)).r; } else if(cM==21) c*=.8+.35*n2;
  // months of dust on top, mud thrown up from below, streaks where rain ran down
  if(cM==0) c*=mix(.22,1.,smoothstep(.40,.80,vA.x)); float dirt=(.30+.70*ag); { float t=smoothstep(.15,1.,wn.y+(n1-.5)*.7)*.62*dirt,lo=smoothstep(.62,.10,vP.y+(n2-.5)*.35)*.80*dirt,st=smoothstep(.60,.92,texture2D(uNz,vec2(q.x*2.7+n1*.05,q.y*.11)).r*.62+n1*.38)*(1.-abs(wn.y))*.17*dirt; float d=clamp(max(max(t,lo),st)*(.55+.75*n2),0.,.92); if(cM==5||cM==12||cM==13) d*=.12; if(cM==9||cM==18) d*=.26; if(cM==14) d*=.5; vec3 dc=mix(vec3(.225,.180,.128),vec3(.160,.124,.088),n1);
   #ifdef CAR_GLASS
   d=d*.55+.05; if(cM==6)d*=.5; cA=d;
   #endif
   if(cM==0) dc*=mix(.22,1.,smoothstep(.40,.80,vA.x)); c=mix(c,dc,d); cR=mix(cR,.95,d); cS*=1.-d*.92; }
  if(uSnow>.01){ float sn=uSnow*smoothstep(.40,.72,wn.y+.3*(n2-.5)); if(cM==12||cM==13)sn=0.; c=mix(c,vec3(.80,.83,.88),sn); cS*=1.-sn; cR=mix(cR,.85,sn); cSn=sn; }
  if(burnt){ cS=0.; cE=vec3(0.); cR=.97; c=cM==2?vec3(.006):mix(vec3(.020,.018,.017),vec3(.165,.070,.030),.85*smoothstep(.40,.72,n1+.3*(n2-.5)))*(.45+1.1*n2)*(cM==9?.4:cM==5||cM==18||cM==12||cM==13?.30:1.); }
  diffuseColor.rgb=c; cS*=mix(.25,1.,vA.x); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(cR,.05,1.);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance+=cE;')
      .replace('#include <aomap_fragment>', `{ float ao=vA.x; reflectedLight.indirectDiffuse*=ao; reflectedLight.directDiffuse*=mix(1.,ao,.30); reflectedLight.directSpecular*=mix(1.,ao,.6)*mix(.25,1.,cS); reflectedLight.indirectSpecular=vec3(0.);
  if(cS>.004){ vec3 vv=normalize(vViewPosition); float nv=saturate(dot(normal,vv)); if(cM<2){ float fk=.65+.35*ch1(floor(fract(vI.a)*64.)*1.3); reflectedLight.directDiffuse*=mix(mix(.58,1.16,nv),1.,step(fk,.80)); reflectedLight.indirectDiffuse*=mix(mix(.62,1.12,nv),1.,step(fk,.80)); } float f=cF+(1.-cF)*pow(1.-nv,5.)*(1.-cR*.6); vec3 R=inverseTransformDirection(reflect(-vv,normal),viewMatrix); vec3 e=carEnv(normalize(R),cR*5.); reflectedLight.indirectSpecular=e*f*cS*(cM==4||cM==10?diffuseColor.rgb*1.5:vec3(1.));
   #ifdef CAR_GLASS
   cA=clamp(cA+f*cS+(cM==6?.02:.30),0.,1.);
   #endif
  } if(cM==4||cM==10) { reflectedLight.directDiffuse*=.45; reflectedLight.indirectDiffuse*=.45; }
  #ifdef CAR_GLASS
  reflectedLight.directDiffuse*=cA; reflectedLight.indirectDiffuse*=cA;
  #endif
 }`)
    if (glass) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.a=cA;')
  }
  m.customProgramCacheKey = () => 'car2' + (glass ? 'g' : ''); return m
}

/** Uint8Array of a packed file -> { name: { geo: { P, N, C, A, I }, ... } , meta } */
export function unpackCars(buf) {
  const u8 = new Uint8Array(buf), hl = new DataView(buf).getUint32(4, true), J = JSON.parse(new TextDecoder().decode(u8.subarray(8, 8 + hl))); let at = 8 + hl; const out = {}
  const d16 = (n, st, f) => { for (let c = 0; c < st; c++) { let p = 0; for (let i = 0; i < n; i++) { const z = u8[at + i] | u8[at + n + i] << 8; p = p + ((z >>> 1) ^ -(z & 1)) & 65535; f(i * st + c, p, c) } at += 2 * n } }, d8 = (n, st, D) => { for (let c = 0; c < st; c++) { let p = 0; for (let i = 0; i < n; i++) { p = p + u8[at++] & 255; D[i * 4 + c] = p } } }
  for (const m of J.meshes) { const n = m.n, P = new Float32Array(n * 3), N = new Int8Array(n * 4), C = new Uint8Array(n * 4), A = new Uint8Array(n * 4), I = n < 65536 ? new Uint16Array(m.i) : new Uint32Array(m.i); d16(n, 3, (i, v, c) => { P[i] = m.mn[c] + v / m.q }); d8(n, 3, N); d8(n, 3, C); d8(n, 3, A); let hi = 0; for (let i = 0; i < m.i; i++) { const d = u8[at + i] | u8[at + m.i + i] << 8; I[i] = hi - d; if (d === 0) hi++ } at += 2 * m.i; out[m.k] = { P, N, C, A, I } }
  return { mesh: out, cars: J.cars, wheels: J.wheels }
}
export function toGeometry(THREE, g) { const b = new THREE.BufferGeometry(), a = (d, n, k) => new THREE.BufferAttribute(d, n, k); b.setAttribute('position', a(g.P, 3)); b.setAttribute('normal', a(g.N, 4, true)); b.setAttribute('aC', a(g.C, 4, true)); b.setAttribute('aA', a(g.A, 4)); b.setIndex(a(g.I, 1)); return b }

// ================================================================== the cars in town
/** length, width, height of the roof and of the hood, and where the roof starts and ends (metres ahead of the middle). Known before the models arrive */
export const KIND = { ambul: [6.1, 2.02, 2.66, 2.02, -3.05, .51], box: [6.9, 2.02, 3.02, 2.02, -3.45, .89], camper: [4.45, 1.74, 1.93, .55, -2.1, 2.05], cargo: [5.72, 2.02, 2.06, 1.17, -2.75, 1.57], compact: [4.62, 1.8, 1.44, .93, -1.34, .73], coupe: [4.46, 1.88, 1.23, .83, -1.25, .42], crew: [5.9, 2.03, 1.9, 1.12, -.89, 1.18], cross: [4.64, 1.87, 1.64, 1.04, -1.97, .85], cruiser: [5.26, 1.95, 1.42, .92, -1.27, .83], fire: [8.3, 2.42, 2.3, .72, -4.1, 4.05], four: [3.95, 1.62, 1.78, 1.15, -1.81, .65], hatch: [3.92, 1.66, 1.39, .89, -1.63, .6], hearse: [6.05, 1.95, 1.54, .92, -2.73, 1.22], mini: [4.06, 1.75, 1.48, .94, -1.74, .6], muscle: [4.92, 1.92, 1.3, .9, -1.25, .5], oldpick: [5.3, 1.98, 1.73, 1.07, -.29, .96], sedan: [5.26, 1.95, 1.42, .92, -1.27, .83], suv: [4.98, 1.98, 1.83, 1.1, -2.3, .85], taxi: [5.26, 1.95, 1.42, .92, -1.27, .83], tow: [6.45, 2.03, 1.88, 1.12, .32, 1.46], tractor: [3.7, 1.94, 2.38, 1.34, -1.2, .25], van7: [5.12, 1.99, 1.72, 1.02, -2.38, 1.05], wagon: [5.05, 1.88, 1.43, .92, -2.27, .85] }
// how often each kind stands in a gap of that length: [longest, ...kind, weight]
const MIX = [[4.42, 'mini', 34, 'hatch', 26, 'four', 14, 'compact', 16, 'cross', 10], [4.95, 'compact', 24, 'cross', 27, 'sedan', 8, 'suv', 8, 'four', 5, 'muscle', 5, 'coupe', 4, 'camper', 3, 'mini', 8, 'wagon', 5, 'van7', 3], [5.4, 'suv', 17, 'van7', 14, 'crew', 17, 'oldpick', 13, 'sedan', 12, 'wagon', 8, 'cross', 7, 'muscle', 6, 'cargo', 3, 'compact', 3], [99, 'crew', 38, 'oldpick', 24, 'cargo', 14, 'suv', 9, 'sedan', 6, 'van7', 5, 'box', 2, 'tow', 2]]
// paint as linear light: [r, g, b, weight]
const COMMON = [[.74, .74, .72, 17], [.014, .014, .016, 13], [.085, .09, .095, 14], [.40, .41, .42, 14], [.022, .045, .13, 9], [.20, .012, .014, 9], [.035, .06, .045, 5], [.07, .12, .19, 6], [.21, .17, .12, 5], [.30, .035, .010, 2], [.055, .035, .022, 3], [.30, .27, .20, 3], [.012, .045, .075, 3]]
const PAINTS = { old: [[.10, .20, .20, 4], [.24, .055, .035, 4], [.10, .16, .075, 3], [.30, .26, .16, 3], [.055, .11, .22, 3], [.34, .32, .27, 3], [.32, .15, .035, 2]], loud: [[.42, .012, .010, 5], [.38, .12, .006, 4], [.46, .30, .012, 3], [.012, .012, .014, 4], [.05, .20, .035, 2], [.02, .07, .34, 3], [.52, .52, .50, 2]], van: [[.70, .70, .68, 8], [.40, .41, .42, 2], [.022, .045, .13, 1], [.24, .22, .17, 1]], camper: [[.045, .22, .19, 3], [.42, .15, .03, 2], [.26, .045, .03, 2], [.10, .20, .32, 2], [.36, .28, .06, 1]], cruiser: [[.014, .016, .024, 1]], taxi: [[.52, .25, .012, 1]], fire: [[.30, .012, .010, 1]], hearse: [[.008, .008, .009, 1]], tow: [[.012, .05, .15, 2], [.36, .035, .012, 2], [.46, .26, .012, 1]], tractor: [[.05, .17, .035, 3], [.30, .022, .014, 2], [.025, .07, .20, 1]] }
const LIST = { oldpick: 'old', wagon: 'old', hatch: 'old', four: 'old', muscle: 'loud', coupe: 'loud', cargo: 'van', box: 'van', ambul: 'van' }
const pick = (L, r) => { let n = 0; for (const p of L) n += p[3]; r *= n; for (const p of L) if ((r -= p[3]) < 0) return p; return L[0] }
export const carKind = (L, r) => { const m = MIX.find(m => L <= m[0]) || MIX[3]; let n = 0; for (let i = 2; i < m.length; i += 2) n += m[i]; r *= n; for (let i = 1; i < m.length; i += 2) if ((r -= m[i + 1]) < 0) return m[i]; return m[1] }
export const carPaint = (k, r) => pick(PAINTS[LIST[k] || k] || COMMON, r)

// the ones with a story, by hand: x, z, heading, kind, { fl: 1 burnt 2 dented, flat, age, ng: no glass }
export const SPECIAL = [
  [1951, -308, 1.57, 'fire', { age: .3, flat: 0 }], [1084, 1534, .7, 'fire', { age: .5, flat: 2 }], [2188, -12, 0, 'cruiser', { age: .3, flat: 0 }], [2218, -10, -.68, 'cruiser', { age: .4, fl: 2, ng: 1 }], [2095, -327, 1.57, 'cruiser', { age: .35 }],
  [2810, 934.5, -1.36, 'ambul', { age: .3, flat: 0, ng: 0 }], [2783, 925.5, -1.05, 'cruiser', { age: .4, fl: 2, flat: 1, ng: 1 }], [2864, 988, .35, 'ambul', { age: .5, flat: 4 }], [2502, 799, 1.88, 'ambul', { age: .6, fl: 2, ng: 1 }], [2775, 916, -1.23, 'taxi', { age: .3, flat: 0 }],
  [3016, 1047, .7, 'hearse', { age: .15, flat: 0, ng: 0 }], [2533, 695, -.37, 'tow', { age: .5, flat: 0 }], [114, -754, 1, 'tow', { age: .7 }], [2932.5, 990, -1.42, 'box', { age: .45, flat: 8 }], [2953, 761, 3.6, 'box', { age: .4, flat: 0 }], [1629, 1952, 2.32, 'box', { age: .6 }],
  [702, -745, .7, 'camper', { age: .35, flat: 0, ng: 0 }], [2291, 1164, .7, 'camper', { age: .5, flat: 0, ng: 0 }], [2225, 1287, 1.57, 'camper', { age: .75 }], [2292, 245, 1.57, 'tractor', { age: .5, flat: 0 }], [2276, 229, .7, 'tractor', { age: .8, flat: 0 }], [416, -1270, .7, 'tractor', { age: .6, flat: 0 }], [442, -1252, 1.57, 'tractor', { age: .3, flat: 0 }],
  // left on the shoulder on the way out of town
  [2904, 981, -1.38, 'compact', { fl: 3 }], [174.4, -840.8, .22, 'sedan', { fl: 3 }], [780.5, -828.4, -1.56, 'cargo', { fl: 2, ng: 1, age: .6 }], [-82.9, 1076, -.21, 'wagon', { age: .9 }], [2070.4, -241.7, -.54, 'suv', { fl: 2, ng: 1, flat: 1 }], [1780.5, -467.1, -1.07, 'van7', { age: .6, flat: 1 }],
  [1196.4, 1581.6, 2.34, 'oldpick', { fl: 3 }], [1598.7, 1949.7, 2.29, 'muscle', { age: .5 }], [765.9, 1338.2, .37, 'cross', { fl: 2, ng: 1 }], [3813.6, 1296.9, -1.12, 'camper', { age: .95, fl: 2, ng: 1, flat: 15 }], [2173.3, 1636.4, -.86, 'compact', { fl: 3 }], [2422.9, 1364, .18, 'four', { age: .6 }],
  [2500.1, 903, .2, 'sedan', { fl: 3 }], [3454, 1141.4, -1.27, 'taxi', { age: .55, flat: 4 }], [2481.5, 514.6, -.26, 'crew', { fl: 2, ng: 1, flat: 2 }], [3496.5, 536.7, .32, 'hatch', { age: .9 }], [279.2, 1205.1, 1.99, 'suv', { fl: 3 }], [1456, -671.8, .71, 'cruiser', { fl: 3 }], [2925.4, 637.8, 1.17, 'van7', { fl: 3 }]
]
/** the shape a car has for feet, bullets and bumpers */
export const carBox = c => { const D = KIND[c.k]; c.hl = D[0] / 2; c.hw = D[1] / 2; c.hi = D[2]; c.lo = D[3]; c.f0 = D[4]; c.f1 = D[5]; return c }

// ------------------------------------------------------------------ the same workshop also made the helicopter and the boats: single objects, not part of the fleet
const LOOSE = new Set(['heli', 'rotor', 'tailrotor', 'jet', 'motor', 'outboard']), MODEL = {}, WAIT = [], SKIN = new Map()
/** a helicopter, boat or part of one: a group that fills itself as soon as the models are there. c = paint as linear light */
export function ride(ctx, name, c, { age = .22, seed = .3, far = 1, two = null } = {}) {
  const { THREE } = ctx, o = new THREE.Group(), key = [...c, ...two || []].map(v => v.toFixed(3)).join() + age + seed; let S = SKIN.get(key); if (!S) { const inst = new THREE.Vector4(c[0], c[1], c[2], Math.round(age * 15) + Math.floor(seed * 63) / 64); SKIN.set(key, S = [carMaterial(ctx, { inst, two: two && new THREE.Vector4(...two, 1) }), carMaterial(ctx, { inst, glass: true })]) }
  const fill = () => { const G = MODEL[name]; if (!G) return; const l = new THREE.LOD(); [0, 1, 2].forEach((k, i) => { if (!G[k]) return; const m = new THREE.Mesh(G[k], S[0]); m.castShadow = m.receiveShadow = true; m.renderOrder = -5; if (!k && G.g) { const w = new THREE.Mesh(G.g, S[1]); w.renderOrder = 7; m.add(w); o.pane = w } l.addLevel(m, [0, 24, 80][i] * far) }); o.add(l) }
  MODEL.on ? fill() : WAIT.push(fill); return o
}

const FAR = [15, 42, 115, 640] // up to where each level of detail is used, times the quality
export function createFleet(ctx) {
  const { THREE } = ctx, items = new Set(), M = new THREE.Matrix4(), N = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), P = new THREE.Vector3(), S = new THREE.Vector3(), V4 = new THREE.Vector4()
  let body = null, glass = null, B = {}, G = {}, W = {}, qs = 1, shade = 0, dirty = true, last = { x: 1e9, z: 0, t: 0 }, clock = 0, gone = false, META = null; const PANE = {}
  const gunzip = async b => { const u = new Uint8Array(b, 0, 2); return u[0] === 31 && u[1] === 139 ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b }
  const ready = fetch((ctx.base || '') + 'tex/cars.bin').then(r => { if (!r.ok) throw Error('cars ' + r.status); return r.arrayBuffer() }).then(gunzip).then(b => { if (!gone) build(unpackCars(b)) }).catch(e => console.warn('cars', e))
  function build(U) {
    META = U.cars; for (const n in U.mesh) if (n.endsWith('_g') && U.mesh[n].I.length) PANE[n.slice(0, -2)] = { raw: U.mesh[n] }
    const near = [], solid = []; for (const n in U.mesh) { const [k, l] = n.split('_'); if (LOOSE.has(k)) { if (l[0] !== 'w' && l !== '3' && U.mesh[n].I.length) (MODEL[k] ||= {})[l] = toGeometry(THREE, U.mesh[n]); continue } (l === 'g' ? near : solid).push(n) } MODEL.on = 1; for (const f of WAIT.splice(0)) f()
    const make = (names, mat, max) => { const g = names.map(n => [n, U.mesh[n].I.length ? toGeometry(THREE, U.mesh[n]) : null]).filter(x => x[1]); let nv = 0, ni = 0; for (const [, q] of g) { nv += q.attributes.position.count; ni += q.index.count } const bm = new THREE.BatchedMesh(max, nv, ni, mat); bm.sortObjects = false; bm.frustumCulled = false; const o = {}; for (const [n, q] of g) o[n] = bm.addGeometry(q); { V4.set(1, 1, 1, 0); const id = bm.addInstance(o[g[0][0]]); bm.setColorAt(id, V4); bm.deleteInstance(id) } ctx.scene.add(bm); return [bm, o] }
    ;[body, B] = make(solid, carMaterial(ctx), 1500); body.name = 'cars'; body.castShadow = body.receiveShadow = true;slimGeo(body.geometry);[glass, G] = make(near, carMaterial(ctx, { glass: true }), 120); glass.name = 'carglass'; slimGeo(glass.geometry); glass.receiveShadow = true; glass.renderOrder = 3; body.renderOrder = -5; ctx.scene.add(blobs)
    for (const k in U.cars) if (KIND[k]) W[k] = U.cars[k].wm.map(w => new THREE.Matrix4().compose(P.set(w[0] - Math.sign(w[0]) * .03, w[1], w[2]), Q.setFromAxisAngle(S.set(0, 1, 0), w[3]), new THREE.Vector3(w[6] || 1, w[5] || 1, w[5] || 1))); dirty = true
  }
  const color = it => V4.set(it.c[0], it.c[1], it.c[2], it.al + 16 * it.fl + it.sd)
  const wheelM = (it, i, o) => { o.copy(W[it.k][i]); if (it.flat >> i & 1) { o.elements[13] -= .045; o.scale(S.set(1.1, .93, 1)) } if (it.st && i < 2) o.multiply(N.makeRotationY(it.st)); if (it.sp) o.multiply(N.makeRotationX(W[it.k][i].elements[0] < 0 ? it.sp : -it.sp)); return o.premultiply(it.mw || it.m) }
  // the soft dark patch every car sits on
  const NB = 160, blobs = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, vertexShader: GMIST + 'varying vec2 v; void main(){ v=position.xz; vClr=covClear((modelMatrix*instanceMatrix*vec4(position,1.)).xyz-cameraPosition); gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: 'varying float vClr; varying vec2 v; void main(){ vec2 e=max(abs(v)-vec2(.31,.38),0.)/vec2(.19,.12); float k=clamp(1.-length(e),0.,1.); gl_FragColor=vec4(0.,0.,0.,vClr*.72*k*k*(3.-2.*k)); }' }), NB); blobs.count = 0; blobs.frustumCulled = false; blobs.renderOrder = -8; blobs.name = 'carshade'
  const shadows = () => { shade = 0; let n = 0; for (const it of items) if ((it.l === 0 || it.l === 1) && n < NB) blobs.setMatrixAt(n++, M.makeScale(KIND[it.k][1] * 1.5, 1, KIND[it.k][0] * 1.26).setPosition(0, it.fl & 1 ? .15 : .02, 0).premultiply(it.m)); blobs.count = n; blobs.instanceMatrix.needsUpdate = true }
  const place = it => { if (it.b >= 0) body.setMatrixAt(it.b, it.m); if (it.w) it.w.forEach((id, i) => body.setMatrixAt(id, it.fl & 64 ? M.makeScale(0, 0, 0) : wheelM(it, i, M))); /* from the seat nobody sees their own wheels, they would only stick into the footwell */ if (it.g >= 0) glass.setMatrixAt(it.g, it.m); shade = 1 }
  const paint = it => { color(it); if (it.b >= 0) body.setColorAt(it.b, V4); if (it.g >= 0) glass.setColorAt(it.g, V4); if (it.w) { V4.w -= 16 * (it.fl & 64); for (const id of it.w) body.setColorAt(id, V4) } }
  const inst = (bm, g, max) => bm.instanceCount < max ? bm.addInstance(g) : -1
  function level(it, l) { // which pieces of this car are drawn
    const w = l === 0 || l === 1, was = it.l; it.l = l; if (l < 0) { if (it.b >= 0) body.deleteInstance(it.b); it.b = -1 } else { const g = B[it.k + '_' + l]; if (it.b < 0) it.b = inst(body, g, 1490); else body.setGeometryIdAt(it.b, g) }
    if (!w && it.w) { for (const id of it.w) body.deleteInstance(id); it.w = null } else if (w) { const g = B[it.k + '_w' + l]; if (!it.w) { if (body.instanceCount < 1480) it.w = W[it.k].map(() => body.addInstance(g)) } else for (const id of it.w) body.setGeometryIdAt(id, g) }
    const gl = l === 0 && !it.ng && !(it.fl & 64) && G[it.k + '_g'] !== undefined; if (!gl && it.g >= 0) { glass.deleteInstance(it.g); it.g = -1 } else if (gl && it.g < 0) it.g = inst(glass, G[it.k + '_g'], 118); shade = 1; if (l >= 0) { place(it); paint(it) }
  }
  const api = {
    items, ready, get batch() { return body },
    /** o: k kind, x y z a heading, tx tz tilt, c paint, age 0..1, flat tires as bits, st steering, fl 1 burnt 2 dented 4 no lettering */
    add(o) { const m = new THREE.Matrix4().compose(P.set(o.x, o.y, o.z), Q.setFromEuler(E.set(o.tx || 0, -o.a, o.tz || 0)), S.set(1, 1, 1)); const it = { car: 1, k: o.k, x: o.x, z: o.z, m, c: o.c, al: Math.round((o.age ?? .5) * 15), fl: o.fl || 0, sd: Math.floor((o.seed ?? .5) * 63) / 64, flat: o.flat || 0, st: o.st || 0, ng: o.ng || 0, l: -1, b: -1, w: null, g: -1 }; items.add(it); dirty = true; return it },
    remove(it) { if (body && it.l >= 0) level(it, -1); items.delete(it) },
    pose(it, m) { it.m.copy(m); if (body) place(it) }, matrix: (it, m) => m.copy(it.m),
    /** what somebody at the wheel changes: 8 lights 16 brakes 32 siren 64 seen from the inside */
    flags(it, v) { v = it.fl & 7 | v; if (v === it.fl) return; const cab = (v ^ it.fl) & 64; it.fl = v; if (body && it.l >= 0) cab ? level(it, it.l) : paint(it) },
    /** seats, wheels and dash of a kind, once the models are here */
    meta: k => META?.[k], length: k => KIND[k]?.[0], glassOf: k => PANE[k] ? (PANE[k].geo ||= toGeometry(THREE, PANE[k].raw)) : null,
    drop(it) { it.dead = 1; if (body && it.l >= 0) level(it, -1) },
    /** a burnt-out shell */
    char(it) { it.fl |= 3; it.ng = 1; if (body && it.l >= 0) level(it, it.l) },
    /** hit hard: panels pushed in, windows gone */
    hurt(it, dent) { const f = it.fl, n = it.ng; if (dent) it.fl |= 2; it.ng = 1; if (body && it.l >= 0 && (f !== it.fl || n !== it.ng)) level(it, it.l); return !n },
    update(dt, cam) { clock += dt; if (shade) shadows(); if (!body || !dirty && (clock - last.t < .15 || Math.abs(cam.x - last.x) + Math.abs(cam.z - last.z) < .8)) return; last.x = cam.x; last.z = cam.z; last.t = clock; dirty = false
      for (const it of items) { if (it.dead) continue; const d = Math.hypot(it.x - cam.x, it.z - cam.z); let l = -1; for (let k = 0; k < 4; k++) if (d < FAR[k] * qs * (it.l === k ? 1.1 : 1)) { l = k; break } if (l !== it.l) level(it, l) } if (shade) shadows() },
    setQuality(q) { qs = [.55, .8, 1, 1.3][q] ?? 1; dirty = true },
    dispose() { gone = true; for (const b of [body, glass, blobs]) if (b) { b.removeFromParent(); b.material.dispose(); b.dispose() } }
  }
  api.setQuality(ctx.quality ?? 2); return api
}
