// Painted cel light for figures: a lit side and a shaded side with a soft turn between them, gentle gradients inside each, a warm edge towards the sun
// and a cool one away from it, skin that glows a little at the turn, hair bands and a sheen on cloth. Used by people, the dead and the animals.
// The host shader supplies: bool zSkin; uniform vec3 uSunW,uSunC; uniform float zDim; and, when asked for, zGun, zHair, zTint, zFace, uLea, zUv, zRest.
export function cel(THREE,{gun=0,hair=0,lea=0,soft=0,dim=1}={}){
  const LB=THREE.ShaderChunk.lights_fragment_begin.replaceAll('getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal )','getHemisphereLightIrradiance( hemisphereLights[ i ], celA )');
  const CELB='vec3 celA=normalize(normal*.75+(viewMatrix*vec4(0.,1.,0.,0.)).xyz*.55);\n'+LB;
  const CELP=THREE.ShaderChunk.lights_physical_pars_fragment+`
void RE_Direct_Cel(const in IncidentLight dl,const in vec3 gp,const in vec3 gn,const in vec3 gv,const in vec3 gc,const in PhysicalMaterial material,inout ReflectedLight rl){
  ${gun?'if(zTint.a>8.5){ RE_Direct_Physical(dl,gp,gn,gv,gc,material,rl); return; }':''}
  float nl=dot(gn,dl.direction)-(zSkin?.0:.05),k=smoothstep(${soft?'-.10,.18':'-.03,.13'},nl); k*=.74+.26*smoothstep(.05,.95,nl);
  vec3 w=zSkin?mix(vec3(1.13,.85,.75),vec3(1.),smoothstep(.02,.34,nl)):mix(vec3(1.06,.95,.90),vec3(1.),smoothstep(.05,.30,nl)); rl.directDiffuse+=(k*.86)*w*dl.color*BRDF_Lambert(material.diffuseContribution); }
#undef RE_Direct
#define RE_Direct RE_Direct_Cel
`;
  const G=gun?'if(!zGun)':'';
  const CELO=`${G}{ vec3 V=normalize(vViewPosition),Ld=(viewMatrix*vec4(uSunW,0.)).xyz,Up=(viewMatrix*vec4(0.,1.,0.,0.)).xyz; float nv=max(0.,dot(normal,V)),fz=1.-nv,lum=dot(outgoingLight,vec3(.3,.6,.1))/max(.02,dot(diffuseColor.rgb,vec3(.3,.6,.1))),sd=dot(normal,Ld),up=dot(normal,Up);
    vec3 hf=normalize(V+Ld*.8+Up*.35); float nh=max(0.,dot(normal,hf));
    ${hair?`if(zHair){ float st=sin(zUv.x*330.+zRest.y*14.)*.6+sin(zUv.x*610.+1.7)*.4; float hb=dot(normal,normalize(V+Up*.95))+.010*st; outgoingLight+=(diffuseColor.rgb*1.5+.035)*lum*(smoothstep(.86,.985,hb)*.38+smoothstep(.955,.985,hb)*.34)+vec3(.010,.011,.015)*lum;
      outgoingLight*=mix(vec3(.84,.82,.92),vec3(1.05,1.02,.98),smoothstep(-.5,.7,sd*.6+up*.5)); }
    else`:''} if(zSkin){ outgoingLight+=vec3(.05,.045,.04)*lum*smoothstep(.90,1.,nh); }
    else { outgoingLight+=(diffuseColor.rgb*.55+.012)*lum*(pow(nh,9.)*.42+pow(fz,3.)*.30); outgoingLight*=mix(vec3(.86,.90,1.03),vec3(1.),smoothstep(-.7,.4,sd+up*.4)); }
    ${lea?'if(zTint.a<1.5&&zTint.a>.5&&(zFace.w==uLea.x||zFace.w==uLea.y)){ float g=pow(nh,18.); outgoingLight+=vec3(.15,.155,.17)*lum*smoothstep(.30,.85,g)+vec3(.045)*lum*smoothstep(.10,.40,g); }':''}
    float e=smoothstep(.58,.86,fz),s=smoothstep(-.25,.45,sd); outgoingLight+=(diffuseColor.rgb*.85+.03)*lum*e*(s*vec3(1.25,1.02,.74)*(zSkin?.70:${soft?'.35':'1.0'})+(1.-s)*vec3(.62,.86,1.25)*${soft?'.08':'.26'});
    outgoingLight+=diffuseColor.rgb*uSunC*(zSkin?vec3(.078,.062,.060):vec3(.044,.045,.056)); }
  ${dim?'outgoingLight*=zDim;':''}
#include <opaque_fragment>`;
  return {CELB,CELP,CELO};
}
