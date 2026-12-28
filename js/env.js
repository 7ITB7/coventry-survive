// Lighting environment: global shader patches (haze, tone mapping, shadows), sun/moon/sky light, reflections, shadow cascades, time/season/weather.
import * as THREE from '../lib/three.module.js';
import {Atmos,sunDir} from './atmos.js';
import {SunLight} from './sunlight.js';
import {LK,lookU,GLK} from './look.js';
import {grade,setMood,stepMood,moodOf,GRADE} from './grade.js';
import {shadeU} from './clouds.js';
const {ShaderChunk:SC,UniformsLib,ShaderLib}=THREE;
// Uniform values shared BY REFERENCE with every material: plain objects survive UniformsUtils.clone() (it only clones three.js types).
const V=()=>({x:0,y:0,z:0,w:0});
lookU.covGrade={value:grade};
export const haze={covHzA:{value:V()},covHzB:{value:V()},covHzC:{value:V()},covHzS:{value:V()},covHzW:{value:V()},covHead:{value:V()},covHeadO:{value:V()},covB:{value:new Float32Array(48)},...shadeU,...lookU}; haze.covHeadO.value.y=-.55;
export function patchShaders(){
  // vFogW = from the eye to the point, vFogQ.w = how much sun comes through the clouds there. Their shadows are wide and soft, so asking once per corner is enough (clouds.js)
  SC.fog_pars_vertex='#ifdef USE_FOG\n varying vec4 vFogQ; uniform vec4 covB[12],covShU; uniform sampler2D covShT;\n#define vFogW vFogQ.xyz\n#endif';
  SC.fog_vertex='#ifdef USE_FOG\n vFogQ=vec4(mvPosition.xyz*mat3(viewMatrix),1.); if(covShU.w>0.) vFogQ.w=1.-covShU.w*(1.-textureLod(covShT,(vFogQ.xz+cameraPosition.xz-covShU.xy)*covShU.z+.5,0.).r);\n#endif';
  SC.fog_pars_fragment=GLK+`#ifdef USE_FOG
 varying vec4 vFogQ; uniform vec3 fogColor; uniform vec4 covHzA,covHzB,covHzC,covHzS,covMist,covHead,covHeadO;
#define vFogW vFogQ.xyz
#define vFogDepth length(vFogQ.xyz)
 #ifdef COV_BREAK
 uniform vec4 covB[12]; float covChar=0.;
 void covCut(){ if(covB[0].w<=0.) return; vec3 w=vFogW+cameraPosition; for(int i=0;i<12;i++){ vec4 b=covB[i]; if(b.w<=0.) return; vec3 d=w-b.xyz; float q=dot(d,d); if(q>b.w*b.w*4.) continue; q=sqrt(q)/b.w; float n=1.+.13*sin(w.x*7.3+w.y*3.1)*sin(w.y*8.1+w.z*2.7)+.09*sin(w.z*17.+w.y*13.)*sin(w.x*15.); if(q<n*.86) discard; covChar=max(covChar,smoothstep(1.9,.9,q*(2.-n))); } }
 #endif
 vec3 covHazeColor(vec3 v){ float l=length(v.xz); float s=l>1e-4?dot(v.xz/l,covHzS.xz):0.; return s>0.?mix(covHzA.rgb,covHzB.rgb,pow(s,covHzB.w)):mix(covHzA.rgb,covHzC.rgb,s*s); }
 // what is close by has no haze to speak of (less than half a step of colour), so most pixels leave here. covHzS.w = how much the air thins out up where the camera is
 vec3 covHaze(vec3 c){ float d=length(vFogW); if(covMist.x<=0.&&d*(3e-5+covHzA.w)<.0016) return c; float q=vFogW.y*covHzS.y,f=covHzS.w*(1.-q*(.5-q*(.166667-q*.0416667)));
  vec3 m=d*vec3(5.8e-6,13.5e-6,30e-6),e=exp(-d*covHzA.w*f)*(1.-m*(1.-.5*m)); vec3 hz=covHazeColor(vFogW); c=c*e+hz*(1.-e);
  if(covMist.x>0.){ float k=covMist.y,y0=cameraPosition.y-covMist.z,q2=vFogW.y*k,g=covMist.x*exp(-clamp(y0*k,-3.,60.))*(abs(q2)>1e-3?(1.-exp(-clamp(q2,-20.,60.)))/q2:1.); c=mix(hz*covMist.w,c,exp(-min(d*g,12.))); }
  return c; }
#endif`;
  SC.clipping_planes_fragment='#if defined(USE_FOG)&&defined(COV_BREAK)&&!defined(USE_BATCHING)\n covCut();\n#endif\n'+SC.clipping_planes_fragment; SC.color_fragment+='\n#if defined(USE_FOG)&&defined(COV_BREAK)&&!defined(USE_BATCHING)\n diffuseColor.rgb*=1.-.86*covChar;\n#endif';
  // drawn look for machines, houses and props: light falls in flat steps, sharp corners get a thin ink line
  SC.opaque_fragment=`#if defined(COV_CEL) && defined(STANDARD)
if(covLook.x<.5){ vec3 cW=vec3(.2126,.7152,.0722), cE=totalEmissiveRadiance, cL=max(outgoingLight-cE,vec3(0.)); float cA=max(dot(diffuseColor.rgb,cW),.012), cX=log2(max(dot(cL,cW)/cA,1e-4))*COV_CEL, cF=fract(cX), cQ=floor(cX)+smoothstep(.40,.60,cF)+.5-.5;
 cL*=mix(1.,exp2((cQ-cX)/COV_CEL),COV_CELK*(1.-covLook.x)); float cD=length(vViewPosition);
 #ifdef COV_INK
 float cI=smoothstep(COV_INK,COV_INK*2.4,length(fwidth(normalize(vNormal))))*(1.-smoothstep(9.,34.,cD)); cL*=1.-.78*cI*(1.-covLook.x);
 #endif
 outgoingLight=cL+cE; }
#endif
`+SC.opaque_fragment;
  // haze belongs in linear light, before tone mapping
  SC.tonemapping_fragment=`#if defined(USE_FOG) && !defined(COV_FOGGED)
#define COV_FOGGED
 gl_FragColor.rgb = covHaze( gl_FragColor.rgb );
#endif
`+SC.tonemapping_fragment;
  SC.fog_fragment=`#if defined(USE_FOG) && !defined(COV_FOGGED)
#define COV_FOGGED
 gl_FragColor.rgb = covHaze( gl_FragColor.rgb );
#endif`;
  // filmic curve: AgX base with a little more contrast and saturation, so colours stay natural and highlights roll off softly
  SC.tonemapping_pars_fragment=SC.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }',`vec3 CustomToneMapping( vec3 color ) {
  const mat3 I=mat3(vec3(0.856627153315983,0.137318972929847,0.11189821299995),vec3(0.0951212405381588,0.761241990602591,0.0767994186031903),vec3(0.0482516061458583,0.101439036467562,0.811302368396859));
  const mat3 O=mat3(vec3(1.1271005818144368,-0.1413297634984383,-0.14132976349843826),vec3(-0.11060664309660323,1.157823702216272,-0.11060664309660294),vec3(-0.016493938717834573,-0.016493938717834257,1.2519364065950405));
  if(covLook.x>.5){ covDone=true; return covFilm(color*(toneMappingExposure*(1.42-.546*covLook.w))); } // the new look: straight from the table in grade.js, ready for the screen
  color*=toneMappingExposure; color=LINEAR_SRGB_TO_LINEAR_REC2020*color; color=I*color; color=log2(max(color,1e-10)); color=clamp((color+12.47393)/16.5,0.,1.);
  color=agxDefaultContrastApprox(color); float l=dot(color,vec3(.2126,.7152,.0722)); color=pow(max(color,0.),vec3(1.09))*1.03; l=dot(color,vec3(.2126,.7152,.0722)); color=l+(color-l)*1.13;
  color=O*color; color=pow(max(vec3(0.),color),vec3(2.2)); color=clamp(LINEAR_REC2020_TO_LINEAR_SRGB*color,0.,1.);
  // the painted look: richer color, cool lifted shade, warm light
  l=dot(color,vec3(.2126,.7152,.0722)); color=max(l+(color-l)*1.20,0.); color+=vec3(.010,.013,.034)*(1.-smoothstep(0.,.20,l))*smoothstep(.0,.02,l); color*=mix(vec3(1.),vec3(1.07,1.02,.93),smoothstep(.22,.75,l)); return clamp(color,0.,1.); }`);
  if(!SC.tonemapping_pars_fragment.includes('1.09')) console.warn('tone map patch failed');
  SC.tonemapping_pars_fragment=GLK+'uniform highp sampler3D covGrade; bool covDone=false;\n'+GRADE+'\n'+SC.tonemapping_pars_fragment;
  SC.colorspace_fragment='#ifdef TONE_MAPPING\n if(!covDone)\n#endif\n'+SC.colorspace_fragment.trim();
  // diffuse sky light comes from the hemisphere light for every material; the environment map only adds reflections
  SC.lights_fragment_maps=SC.lights_fragment_maps.replace('iblIrradiance += getIBLIrradiance( geometryNormal );','');
  // headlights (driving) or a torch (walking) at night: one shared beam from the camera, for every lit material
  SC.lights_fragment_begin=SC.lights_fragment_begin.replace('IncidentLight directLight;',`IncidentLight directLight;
#if defined( USE_FOG ) && defined( RE_Direct )
 if( abs(covHead.w) > .01 ){ vec3 hp=(viewMatrix*vec4(covHeadO.xyz,0.)).xyz-geometryPosition; float hd=length(hp); hp/=hd; vec3 wd=-(vec4(hp,0.)*viewMatrix).xyz; float hl=max(length(covHead.xz),1e-3); vec2 bd=covHead.xz/hl; float al=dot(wd.xz,bd), sd=dot(wd.xz,vec2(-bd.y,bd.x)), el=wd.y-covHead.y;
  float bm=covHead.w>0.? smoothstep(.0,.35,al)*exp(-pow(sd/.42,2.))*smoothstep(.035,-.03,el)*exp(-pow(min(el+.05,0.)/.26,2.)) : smoothstep(.0,.2,al)*exp(-(sd*sd+el*el)/.055);
  if(bm>.002){ directLight.visible=true; directLight.direction=normalize(hp+(viewMatrix*vec4(0.,.32,0.,0.)).xyz); directLight.color=vec3(1.,.93,.80)*abs(covHead.w)*bm/(1.+hd*hd/260.); RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight ); } }
#endif`);
  SC.lights_fragment_begin=SC.lights_fragment_begin.replace('getSunLightInfo( sunLight, directLight );','getSunLightInfo( sunLight, directLight );\n#ifdef USE_FOG\n directLight.color *= vFogQ.w;\n#endif'); if(!SC.lights_fragment_begin.includes('vFogQ')) console.warn('cloud shadow patch failed');
  // a surface turned away from the sun is dark anyway, so its shadow is not looked up (COV_LIT: how far light wraps around it, for leaves and skin)
  SC.lights_fragment_begin='#ifndef COV_LIT\n#define COV_LIT 0.\n#endif\n'+SC.lights_fragment_begin.replace('( directLight.visible && receiveShadow ) ? getSunShadow(','( directLight.visible && receiveShadow && dot( geometryNormal, directLight.direction ) > COV_LIT ) ? getSunShadow(');
  // leaves and blades are busy enough that two looks into the shadow map do instead of five (COV_SH2: where)
  { const k='shadow = (\n\t\t\t\t\ttexture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 0, 5, phi )',t=i=>'texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( '+i+', 2, phi ) * radius, shadowCoord.z ) )'; if(!SC.shadowmap_pars_fragment.includes(k)) console.warn('shadow patch failed'); SC.shadowmap_pars_fragment=SC.shadowmap_pars_fragment.replace(k,'\n#ifdef COV_SH2\n if( COV_SH2 ) shadow = ( '+t(0)+' + '+t(1)+' ) * .5; else\n#endif\n'+k); }
  // shadow cascades are chosen by distance from the camera, not by depth
  SC.shadowmap_vertex=SC.shadowmap_vertex.replace('- mvPosition.z );','length( mvPosition.xyz ) );');
  // break up banding in skies and snow
  SC.dithering_fragment='#ifndef COV_NODITHER\n gl_FragColor.rgb += (fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;\n#endif';
  Object.assign(UniformsLib.fog,haze); for(const k in ShaderLib){const u=ShaderLib[k].uniforms; if(u&&u.fogColor) Object.assign(u,haze);}
  const p=THREE.ShaderMaterial.prototype; p.onBeforeCompile=function(s){ if(s.uniforms) for(const k in lookU) if(!s.uniforms[k]) s.uniforms[k]=lookU[k]; if(this.fog&&s.uniforms) for(const [k,v] of [['fogColor',new THREE.Color()],['fogNear',1],['fogFar',2]]) if(!s.uniforms[k]) s.uniforms[k]={value:v}; if(this.fog&&s.uniforms) for(const k in haze) if(!s.uniforms[k]) s.uniforms[k]=haze[k]; };
}
const lum=c=>.2126*c[0]+.7152*c[1]+.0722*c[2];
export const WEATHER={clear:{m:3.2,ov:0,cloud:.36,vis:1},hazy:{m:9,ov:.1,cloud:.34,vis:3.2},overcast:{m:5,ov:.95,cloud:1,vis:2.2},snow:{m:6,ov:.98,cloud:1,vis:26},mist:{m:4,ov:.12,cloud:.3,vis:1.8}};
export const DAY={summer:191,fall:288,winter:30};
const LW=64,LH=48;
export function createEnv(ctx){
  const {renderer,scene,u}=ctx, atm=new Atmos();
  const sun=new SunLight(0xffffff,1); sun.castShadow=true; sun.shadow.bias=-.0004; sun.shadow.normalBias=.045; sun.shadow.radius=1.1; scene.add(sun);
  const hemi=new THREE.HemisphereLight(0xffffff,0x888888,1); scene.add(hemi);
  scene.fog=new THREE.Fog(0xffffff,1,1e5);
  renderer.toneMapping=THREE.CustomToneMapping; renderer.toneMappingExposure=1.2; renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFShadowMap; renderer.shadowMap.autoUpdate=false;
  const lutF=new Float32Array(LW*LH*3),lutH=new Uint16Array(LW*LH*4); const lut=new THREE.DataTexture(lutH,LW,LH,THREE.RGBAFormat,THREE.HalfFloatType); lut.minFilter=lut.magFilter=THREE.LinearFilter; lut.wrapS=lut.wrapT=THREE.ClampToEdgeWrapping; lut.colorSpace=THREE.NoColorSpace; lut.generateMipmaps=false;
  const E={atm,sun,hemi,lut,haze,time:14.5,season:'summer',weather:'clear',sunDir:new THREE.Vector3(),moonDir:new THREE.Vector3(),mainIsSun:true,night:0,ov:0,cloud:.4,adapt:1,sunE:[0,0,0],moonE:[0,0,0],cloudE:[1,1,1],cloudD:new THREE.Vector3(0,1,0),shadowDist:150,dirty:true,envAge:1e9,snowfall:0,listeners:[]};
  const t=[0,0,0],r=[0,0,0],tmp=new THREE.Color();
  const B=[[-7.5,.105],[-5.5,.14],[-4,.21],[-3,.34],[-2,.52],[-1,.78],[-.4,.93],[0,1]];
  // the new look holds the sky back like a graded filter in front of a camera: with a low sun it would wash out to white while the ground is still well lit. [sun height, brightness, color]
  const SK=[[-.30,.60,1.15],[-.16,.42,1.16],[-.10,.30,1.25],[-.04,.27,1.42],[.0,.33,1.50],[.06,.48,1.42],[.16,.76,1.20],[.38,1,1.04]], held=(m,i)=>{ if(m<=SK[0][0])return SK[0][i]; for(let n=1;n<SK.length;n++) if(m<=SK[n][0]){const a=SK[n-1],b=SK[n],f=(m-a[0])/(b[0]-a[0]);return a[i]+(b[i]-a[i])*f;} return SK[SK.length-1][i]; };
  const curve=l=>{ if(l<=B[0][0])return B[0][1]; for(let i=1;i<B.length;i++) if(l<=B[i][0]){const a=B[i-1],b=B[i],f=(l-a[0])/(b[0]-a[0]);return a[1]+(b[1]-a[1])*f;} return 1; };
  E.compute=()=>{ E.dirty=false; const W=WEATHER[E.weather]||WEATHER.clear,day=DAY[E.season],dst=E.season!=='winter',snow=E.season==='winter';
    sunDir(day,E.time,dst,E.sunDir); sunDir((day+182)%365,E.time+12.6,dst,E.moonDir); if(LK.x&&E.sunDir.y>0){const v=E.sunDir,a=Math.asin(Math.min(1,v.y))*LK.z,h=Math.hypot(v.x,v.z)||1,c=Math.cos(a)/h;v.set(v.x*c,Math.sin(a),v.z*c);} const mus=E.sunDir.y,mum=E.moonDir.y;
    atm.setHaze(W.m*(LK.x?1.25:1),snow?.5:.16); E.ov=W.ov; LK.w=W.ov>.5?1:0; if(LK.x)setMood(moodOf(mus,E.time<12,E.weather,W.ov,snow)); E.cloud=W.cloud; E.snowfall=E.weather==='snow'?1:0;
    const sunVis=Math.min(1,Math.max(0,(mus+.018)/.03)); atm.trans(.2,Math.max(mus,.004),t); const Es=t.map((v,c)=>v*sunVis*(LK.x?[1.14,1.05,.92][c]:1));
    const mE=[.75e-6*.72,.75e-6*.86,.75e-6*1.2]; atm.trans(.2,Math.max(mum,.004),t); const mv=Math.min(1,Math.max(0,(mum+.02)/.06)); const Em=t.map((v,c)=>v*mE[c]*mv);
    // sky table for unit solar irradiance (sun + faint moon + night glow)
    const tw=.55*Math.min(1,Math.max(0,(.03-mus)/.10)); const up=[0,0,0]; for(let y=0;y<LH;y++){const el=(y/(LH-1))**2*Math.PI/2,mu=Math.sin(Math.max(el,.004)); const dO=Math.cos(el)*(2*y/((LH-1)**2)*Math.PI/2)*2*Math.PI/((LW-1)**2);
      for(let x=0;x<LW;x++){const az=(x/(LW-1))**2*Math.PI,o=(y*LW+x)*3,dOm=dO*2*x*(x===LW-1?.5:1); /* finer towards the sun, where the sky changes fast */ atm.radiance(mu,az,mus,r);
        if(mus<.0){ const a2=Math.PI-az; const q=E._q||(E._q=[0,0,0]); atm.radiance(mu,a2,Math.max(mum,.02),q); for(let c=0;c<3;c++) r[c]=Math.max(0,r[c])+q[c]*mE[c]*mv+[.30e-7,.36e-7,.52e-7][c]*(1+1.2*(1-mu)**4); }
        if(tw>0){const l=lum(r);r[0]+=(l*.90-r[0])*tw;r[1]+=(l*.985-r[1])*tw;r[2]+=(l*1.32-r[2])*tw;}
        for(let c=0;c<3;c++){lutF[o+c]=r[c]; up[c]+=r[c]*mu*dOm;} } }
    // clouds / overcast: replace by a grey dome that carries a share of the total light
    const sinS=Math.max(mus,.0),tot=[0,1,2].map(c=>up[c]+Es[c]*sinS+Em[c]*Math.max(mum,0)); const ov=E.ov,Lt=lum(tot);
    if(ov>0){ const g=[.965,.99,1.05].map(v=>v*Lt*.34/(Math.PI*.777)); for(let y=0;y<LH;y++){const mu=Math.sin((y/(LH-1))**2*Math.PI/2); for(let x=0;x<LW;x++) for(let c=0;c<3;c++){const o=(y*LW+x)*3+c; lutF[o]=lutF[o]*(1-ov)+ov*g[c]*(1+1.6*mu)/3*1.25;}} for(let c=0;c<3;c++) up[c]=up[c]*(1-ov)+ov*Lt*.34*[.965,.99,1.05][c]; }
    const cf=E.cloud<1?.045+.16*E.cloud:0; for(let c=0;c<3;c++) up[c]+=cf*lum(tot); // sunlit clouds brighten the shade
    const dim=(1-ov)**1.5; for(let c=0;c<3;c++){Es[c]*=dim;Em[c]*=dim;}
    E.mainIsSun=lum(Es)*Math.max(mus,.02)>lum(Em)*Math.max(mum,.02); const main=E.mainIsSun?Es:Em,md=E.mainIsSun?E.sunDir:E.moonDir;
    const wS=v=>.45*Math.max(v,0)+.35, Eh=lum(up)+lum(Es)*wS(mus)+lum(Em)*wS(mum); const lg=Math.log10(Math.max(Eh,1e-9)/.78); const S=curve(lg)*4.0*(snow?.78:1)/Math.max(Eh,1e-9)*(1+.0*ov); E.adapt=S;
    // for low sun keep the key light strong relative to the sky, as the eye and a camera would expose for it
    const k=S; E.sunE=Es.map(v=>v*k); E.moonE=Em.map(v=>v*k);
    const sg=LK.x?held(mus,1)*(1-ov*.46):1,ss=LK.x?1+(held(mus,2)-1)*(1-ov):1; E.held=sg; if(LK.x) for(let i=0;i<LW*LH*3;i+=3){const l=.2126*lutF[i]+.7152*lutF[i+1]+.0722*lutF[i+2]; for(let c=0;c<3;c++) lutF[i+c]=Math.max(0,l+(lutF[i+c]-l)*ss)*sg;}
    for(let i=0;i<LW*LH;i++){for(let c=0;c<3;c++) lutH[i*4+c]=THREE.DataUtils.toHalfFloat(Math.min(6e4,lutF[i*3+c]*k)); lutH[i*4+3]=15360;} lut.needsUpdate=true;
    // the clouds are up where the sun still shines after it has set down here: red light from below the horizon, then the moon
    { const by=mus>-.05,v=Math.min(1,Math.max(0,by?(mus+.05)/.045:(-.05-mus)/.05)); if(by)atm.trans(2.1,Math.max(mus,-.021),t); const hi=Math.min(1,Math.max(0,(mus-.10)/.35)); E.cloudE=[0,1,2].map(c=>(by?t[c]*([1.14,1.05,.92][c]*(1-hi)+[1.05,1.08,1.10][c]*hi):(lum(Em)*.6+Em[c]*.4)*[.86,.98,1.22][c])*v*k*(1-ov)*(.25+.75*sg)); E.cloudD.copy(by?E.sunDir:E.moonDir); if(E.cloudD.y<-.02)E.cloudD.y=-.02; E.cloudD.normalize(); }
    if(LK.x&&snow){const l=lum(main);for(let c=0;c<3;c++)main[c]=main[c]*.55+l*.45*[1.03,1,.95][c];} // snow throws the light around until most of its color is gone, or a low sun would turn it to sand
    const mI=Math.max(main[0],main[1],main[2],1e-12); sun.color.setRGB(main[0]/mI,main[1]/mI,main[2]/mI,THREE.LinearSRGBColorSpace); sun.intensity=mI*k; sun.position.copy(md); if(sun.position.y<.03)sun.position.y=.03; sun.position.normalize(); sun.visible=true;
    {const l=lum(up); for(let c=0;c<3;c++) up[c]=LK.x?(up[c]*.27+l*.73)*[1.02,1.05,1.05][c]:(up[c]*.72+l*.28)*[1.04,1.08,1.16][c];} // shade under real skies is greyer than a pure blue dome: trees, clouds and ground scatter back
    const mx=Math.max(...up); hemi.color.setRGB(up[0]/mx,up[1]/mx,up[2]/mx,THREE.LinearSRGBColorSpace); hemi.intensity=mx*k;
    const alb=snow?[.52,.54,.57]:E.season==='fall'?[.20,.16,.10]:[.155,.155,.09]; const mu0=Math.max(sun.position.y,0); const g=[0,1,2].map(c=>alb[c]*(up[c]+main[c]*mu0*.7)*k); hemi.groundColor.setRGB(g[0]/(mx*k),g[1]/(mx*k),g[2]/(mx*k),THREE.LinearSRGBColorSpace);
    u.uSun.value.copy(sun.position); u.uSunCol.value.setRGB(main[0]*k,main[1]*k,main[2]*k,THREE.LinearSRGBColorSpace); u.uSkyCol.value.setRGB(up[0]*k,up[1]*k,up[2]*k,THREE.LinearSRGBColorSpace); u.uGroundCol.value.setRGB(...g,THREE.LinearSRGBColorSpace);
    E.night=Math.min(1,Math.max(0,(-mus-.03)/.14)); u.uNight.value=Math.min(1,Math.max(0,(.06-mus)/.13));
    // haze colours: the table just above the horizon at 0, 90 and 180 degrees from the sun
    const at=(az,y)=>{const x=Math.round(Math.sqrt(az/Math.PI)*(LW-1)),o=(y*LW+x)*3;return [lutF[o]*k,lutF[o+1]*k,lutF[o+2]*k];}, y=8,a=at(Math.PI/2,y),b0=at(0,y),m45=at(Math.PI/4,y),c0=at(Math.PI,y);
    const f=(lum(m45)-lum(a))/Math.max(1e-9,lum(b0)-lum(a)); const p=Math.min(24,Math.max(1.2,Math.log(Math.max(1e-4,Math.min(.95,f)))/Math.log(.7071)));
    const mieB=(6.5e-6*(W.m/3.2))*W.vis*1.6; const set=(o,v,w)=>{o.x=v[0];o.y=v[1];o.z=v[2];o.w=w;};
    const pl=LK.x&&E.weather==='mist'?.55:0,pale=(v,m=1)=>{const p=pl*m,l=lum(v)*p;return v.map(q=>q*(1-p)+l);}; /* mist is white, whatever color the sun has, and only glows where the sun is */ set(haze.covHzA.value,pale(a),mieB);set(haze.covHzB.value,pale(b0.map(v=>v*Math.min(1,((pl?3:5)*lum(a)+.4)/lum(b0))),.62),p);set(haze.covHzC.value,pale(c0),0); const sd=E.sunDir,hh=Math.hypot(sd.x,sd.z)||1; set(haze.covHzS.value,[sd.x/hh,1/1100,sd.z/hh],haze.covHzS.value.w||1);
    const mist=E.weather==='mist'?LK.x?.0088:.0032:0; set(haze.covMist.value,[mist,LK.x?1/13:1/9,LK.x&&E.mistY!=null?E.mistY:163],1.3);
    {const q=at(Math.PI*.6,24);haze.covHzW.value.x=q[0];haze.covHzW.value.y=q[1];haze.covHzW.value.z=q[2];} scene.fog.color.setRGB(...a,THREE.LinearSRGBColorSpace); E.sunHoriz=[sd.x/hh,sd.z/hh]; E.envAge=1e9; renderer.shadowMap.needsUpdate=true; for(const f of E.listeners) f(E);
  };
  // reflections
  let pm=null,rt=null; const envScene=new THREE.Scene(); E.envScene=envScene;
  E.refreshEnv=()=>{ if(!envScene.children.length)return; pm=pm||new THREE.PMREMGenerator(renderer); const old=rt,tm=renderer.toneMapping; renderer.toneMapping=THREE.NoToneMapping; rt=pm.fromScene(envScene,0,.1,100,{size:128}); renderer.toneMapping=tm; scene.environment=rt.texture; scene.environmentIntensity=1; if(old)old.dispose(); E.envAge=0; };
  let sAge=0; E.update=(dt,cam,ground)=>{ stepMood(); { const y=ground+2; /* the mist lies on the land wherever you are, not only in the valley */ E.mistY=E.mistY==null||Math.abs(y-E.mistY)>25?y:E.mistY+(y-E.mistY)*(1-Math.exp(-dt*.35)); if(LK.x)haze.covMist.value.z=E.mistY; } haze.covHzS.value.w=Math.exp(-Math.max(0,cam.position.y-150)/1100); if(E.dirty){const n=performance.now();if(!E._c||n-E._c>110){E._c=n;E.compute();}} E.envAge+=dt; if(E.envAge>1e8||(E.wantEnv&&E.envAge>2)){E.wantEnv=false;E.refreshEnv();}
    const alt=Math.max(0,cam.position.y-ground),sh=sun.shadow; sh.near0=Math.max(E.near0||24,alt*1.6); sh.dist=Math.max(E.shadowDist*(LK.x&&!LK.y?.7:1),Math.min(900,alt*3.2)); sAge+=dt; if(sh.stale(cam)||sAge>(E.shadowEvery||.12)){renderer.shadowMap.needsUpdate=true;sAge=0;} };
  E.contextLost=()=>{pm=null;rt=null;scene.environment=null;E.envAge=1e9;};
  return E;
}
