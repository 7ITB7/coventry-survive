// Cel light for figures: a lit side and a shaded side with a firm edge, rim light, hair bands. Used by people, the dead and the animals.
// The host shader supplies: bool zSkin; uniform vec3 uSunW,uSunC; uniform float zDim; and, when asked for, zGun, zHair, zTint, zFace, uLea, zUv, zRest.
export function cel(THREE,{gun=0,hair=0,lea=0,soft=0,dim=1}={}){
  const LB=THREE.ShaderChunk.lights_fragment_begin.replaceAll('getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal )','getHemisphereLightIrradiance( hemisphereLights[ i ], celA )');
  const CELB='vec3 celA=normalize(normal*.55+(viewMatrix*vec4(0.,1.,0.,0.)).xyz*.65);\n'+LB;
  const CELP=THREE.ShaderChunk.lights_physical_pars_fragment+`
void RE_Direct_Cel(const in IncidentLight dl,const in vec3 gp,const in vec3 gn,const in vec3 gv,const in vec3 gc,const in PhysicalMaterial material,inout ReflectedLight rl){
  ${gun?'if(zTint.a>8.5){ RE_Direct_Physical(dl,gp,gn,gv,gc,material,rl); return; }':''}
  float nl=dot(gn,dl.direction),k=smoothstep(${soft?'-.08,.14':'-.015,.045'},nl-(zSkin?.02:.08)); rl.directDiffuse+=k*.80*dl.color*BRDF_Lambert(material.diffuseContribution); }
#undef RE_Direct
#define RE_Direct RE_Direct_Cel
`;
  const G=gun?'if(!zGun)':'';
  const CELO=`${G}{ vec3 V=normalize(vViewPosition),Ld=(viewMatrix*vec4(uSunW,0.)).xyz; float fz=1.-max(0.,dot(normal,V)),lum=dot(outgoingLight,vec3(.3,.6,.1))/max(.02,dot(diffuseColor.rgb,vec3(.3,.6,.1)));
    ${hair?'if(zHair){ vec3 H=normalize(V+(viewMatrix*vec4(0.,.95,0.,0.)).xyz); float jag=.045*sin(zUv.x*22.+zRest.x*160.)+.03*sin(zRest.x*310.); float hb=smoothstep(.952,.962,dot(normal,H)+jag*.35)*smoothstep(.45,.2,abs(zUv.y-.22)); outgoingLight+=(diffuseColor.rgb*1.3+.035)*lum*hb*.75; }':''}
    ${lea?'if(zTint.a<1.5&&zTint.a>.5&&(zFace.w==uLea.x||zFace.w==uLea.y)){ vec3 H=normalize(V+Ld); float g=pow(max(0.,dot(normal,H)),14.); outgoingLight+=vec3(.16,.165,.18)*lum*smoothstep(.50,.60,g)+vec3(.05)*lum*smoothstep(.20,.26,g); }':''}
    float rim=smoothstep(.66,.74,fz)*smoothstep(-.35,.25,dot(normal,Ld)); outgoingLight+=(diffuseColor.rgb*.75+.02)*lum*rim*(zSkin?.38:${soft?'.35':'.55'});
    outgoingLight+=diffuseColor.rgb*uSunC*(zSkin?vec3(.085,.062,.056):vec3(.044,.044,.052)); }
  ${dim?'outgoingLight*=zDim;':''}
#include <opaque_fragment>`;
  return {CELB,CELP,CELO};
}
