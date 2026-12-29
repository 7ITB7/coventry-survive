import {GMIST} from '../look.js';
// Painted cel light for figures: a lit side and a shaded side with a soft turn between them, gentle gradients inside each, a warm edge towards the sun
// and a cool one away from it, skin that glows a little at the turn, hair bands and a sheen on cloth. Used by people, the dead and the animals.
// Skin, fur and cloth mirror nothing, so reflections are only worked out where the condition refl holds (metal, eyes), and the shadow only where the light can reach.
// live: skin with blood under it takes shade softer and cooler than cloth does; zOc = how open the place is to the sky.
// The host shader supplies: bool zSkin; uniform vec3 uSunW,uSunC; uniform float zDim; and, when asked for, zGun, zHair, zTint, zFace, uLea, zUv, zRest.
export function cel(THREE,{gun=0,hair=0,lea=0,soft=0,dim=1,glo=0,wet=0,refl='',live=0,key=0}={}){
  const LB=THREE.ShaderChunk.lights_fragment_begin.replaceAll('getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal )','getHemisphereLightIrradiance( hemisphereLights[ i ], celA )*celH'+(live?'*(zSkin&&covLook.x>.5?mix(vec3(1.14,1.17,1.22),vec3(1.36,1.51,1.67),smoothstep(.05,.26,dot(diffuseColor.rgb,vec3(.3,.6,.1))))*(zOc*mix(.80,1.16,smoothstep(-.8,.9,dot(normal,celS)))):vec3(1.))':''))
    .replace('#ifdef STANDARD','#if '+(refl?'1\n if('+refl+'){':'0')).replace('IncidentLight directLight;',(refl?'#if 1\n }\n#endif\n':'')+'IncidentLight directLight;');
  const CELM=refl?`#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
 if(${refl}) radiance+=getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
#endif`:'', CELE=THREE.ShaderChunk.lights_fragment_end.replace('RE_IndirectSpecular( radiance',refl?`if(${refl}) RE_IndirectSpecular( radiance`:'if(false) RE_IndirectSpecular( radiance');
  const CELB='#define COV_LIT -.25\nvec3 celU=(viewMatrix*vec4(0.,1.,0.,0.)).xyz,celA=covLook.x>.5?normal:normalize(normal*.75+celU*.55); vec3 celS=(viewMatrix*vec4(normalize(vec3(uSunW.x,.001,uSunW.z)),0.)).xyz; float celH=covLook.x>.5?mix(.36,1.02,smoothstep(-.80,.85,dot(normal,celU)))*(.80+.42*smoothstep(-.9,1.,dot(normal,celS))):1.;\n'+LB;
  const CELP=THREE.ShaderChunk.lights_physical_pars_fragment+`
float zh1(float n){ return fract(sin(n*127.1)*43758.5453); } float zvn(float x){ float i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(zh1(i),zh1(i+1.),f); }
void RE_Direct_Cel(const in IncidentLight dl,const in vec3 gp,const in vec3 gn,const in vec3 gv,const in vec3 gc,const in PhysicalMaterial material,inout ReflectedLight rl){
  ${gun?'if(zTint.a>8.5){ RE_Direct_Physical(dl,gp,gn,gv,gc,material,rl); return; }':''}
  if(covLook.x>.5){ // the new look: light sinks a little into skin and comes out red at the turn, cloth is plain and matt
    float nlr=dot(gn,dl.direction); vec3 H=normalize(dl.direction+gv); float nh=saturate(dot(gn,H)),fr=pow(1.-saturate(dot(gv,H)),5.);
    if(zSkin){ vec3 w=smoothstep(vec3(-.24,-.13,-.10),vec3(1.02,1.0,1.0),vec3(nlr)); rl.directDiffuse+=w*.80*dl.color*BRDF_Lambert(material.diffuseContribution); ${wet?'rl.directSpecular+=dl.color*saturate(nlr*1.5)*zWet*(.05+.8*fr)*pow(nh,60.)*1.8;':''} rl.directSpecular+=dl.color*saturate(nlr*1.5)*(.030+.97*fr)*(pow(nh,22.)*.40+pow(nh,95.)*.75)*.5${glo?'*(zGl*zGl*4.)':''}; ${glo?'if(zGl>.93) rl.directSpecular+=dl.color*saturate(nlr*2.)*pow(nh,420.)*.9;':''} return; }
    float w=saturate((nlr+.08)/1.08); rl.directDiffuse+=w*dl.color*BRDF_Lambert(material.diffuseContribution); rl.directSpecular+=dl.color*w*(.020+.4*fr)*pow(nh,9.)*.22; ${wet?'rl.directSpecular+=dl.color*w*zWet*(.05+.8*fr)*pow(nh,48.)*1.6;':''} ${glo?'if(zFace.w>ZM2){ if(zGl>.86){ rl.directSpecular+=material.diffuseContribution*dl.color*w*(pow(nh,26.)*1.3+pow(nh,140.)*2.6); } else rl.directSpecular+=dl.color*w*(.032+.5*fr)*pow(nh,mix(6.,70.,smoothstep(.35,.8,zGl)))*smoothstep(.30,.72,zGl)*.85; }':''} return; }
  float nl=dot(gn,dl.direction)-(zSkin?.0:.05),k=smoothstep(${soft?'-.10,.18':'-.03,.13'},nl); k*=.74+.26*smoothstep(.05,.95,nl);
  vec3 w=zSkin?mix(vec3(1.13,.85,.75),vec3(1.),smoothstep(.02,.34,nl)):mix(vec3(1.06,.95,.90),vec3(1.),smoothstep(.05,.30,nl)); rl.directDiffuse+=(k*.86)*w*dl.color*BRDF_Lambert(material.diffuseContribution); }
#undef RE_Direct
#define RE_Direct RE_Direct_Cel
`;
  const G=gun?'if(!zGun)':'';
  const CELO=`${G}{ vec3 V=normalize(vViewPosition),Ld=(viewMatrix*vec4(uSunW,0.)).xyz,Up=(viewMatrix*vec4(0.,1.,0.,0.)).xyz; float nv=max(0.,dot(normal,V)),fz=1.-nv,lum=dot(outgoingLight,vec3(.3,.6,.1))/max(.02,dot(diffuseColor.rgb,vec3(.3,.6,.1))),sd=dot(normal,Ld),up=dot(normal,Up);
    if(covLook.x>.5){ ${hair?`if(zHair){ // strands: two shifted glints along the lock, one pale, one in the colour of the hair
        vec3 p1=dFdx(vViewPosition),p2=dFdy(vViewPosition); vec2 u1=dFdx(zUv),u2=dFdy(zUv); vec3 Tn=p2*u1.x-p1*u2.x; float tl=length(Tn); Tn=tl>1e-12?Tn/tl:Up; Tn=Tn-normal*dot(Tn,normal); Tn/=max(length(Tn),1e-4);
        float fk=1.-smoothstep(.35,1.1,fwidth(zUv.x*1500.)), fk2=1.-smoothstep(.35,1.1,fwidth(zUv.x*430.)), sa=mix(.5,zvn(zUv.x*1500.+zUv.y*9.),fk), sb=mix(.5,zvn(zUv.x*430.+7.3),fk2), st=sa*.5+sb*.5; ${glo?'bool card=zFace.w>ZM2; if(card){ Tn=zHT; st=zHid; sa=fract(zHid*5.3); }':'const bool card=false;'}
        vec3 Hh=normalize(V+normalize(Ld*.75+Up*.45)); float h1=dot(normalize(Tn+normal*(-.12+(st-.5)*.42)),Hh), h2=dot(normalize(Tn+normal*(.16+(st-.5)*.42)),Hh), s1=sqrt(max(0.,1.-h1*h1)), s2=sqrt(max(0.,1.-h2*h2)), vis=smoothstep(-.25,.45,dot(normal,Hh));
        outgoingLight*=card?.86+.28*sa:mix(1.,.50+1.0*st,.85); outgoingLight+=lum*vis*(vec3(.050,.046,.040)*pow(s1,110.)*1.0+(diffuseColor.rgb*2.0+.008)*pow(s2,20.)*.62)*(.55+.9*sa); outgoingLight+=diffuseColor.rgb*lum*pow(fz,2.5)*.35; }
      else`:''} ${glo?'if(zFace.w>ZM2&&!zSkin&&zGl>.86){ vec3 rf=reflect(-V,normal); float ru=dot(rf,Up); outgoingLight=outgoingLight*.45+diffuseColor.rgb*lum*mix(vec3(.35,.30,.26),vec3(1.7,1.75,1.8),smoothstep(-.25,.55,ru+.35*dot(rf,Ld)))*.75; } else ':''}if(zSkin){ outgoingLight+=diffuseColor.rgb*lum*pow(fz,3.6)*vec3(.24,.16,.12);${live?' /* the sky mirrors faintly in living skin */ float f2=fz*fz; outgoingLight+=hemisphereLights[0].skyColor*(RECIPROCAL_PI*zOc*(.009+.026*f2*f2)*smoothstep(-.10,.90,dot(reflect(-V,normal),Up)));':''} } else outgoingLight+=diffuseColor.rgb*lum*pow(fz,3.)*.20;
      outgoingLight+=(diffuseColor.rgb*.6+.018)*lum*smoothstep(.62,.96,fz)*smoothstep(-.30,.40,sd)*vec3(1.2,1.,.78)*.42; outgoingLight+=diffuseColor.rgb*uSunC*(zSkin?vec3(.020,.014,.012):vec3(.011,.011,.013))*(.6+.4*dot(normal,Up));${key?' /* the lamp of the talk camera: up beside it, so that a face in the shade has a light and a dark side */ if(uKeyC.g>0.){ vec3 kd=normalize(uKeyD),kh=normalize(kd+V); float kn=dot(normal,kd),ks=max(0.,dot(normal,kh)); outgoingLight+=diffuseColor.rgb*uKeyC*(zSkin?smoothstep(vec3(-.42,-.30,-.26),vec3(1.05,1.,1.),vec3(kn)):vec3(saturate((kn+.2)/1.2))); if(zSkin) outgoingLight+=uKeyC*(pow(ks,18.)*.030+pow(ks,70.)*.055*(.4+zGl)); }':''} }
    else { vec3 hf=normalize(V+Ld*.8+Up*.35); float nh=max(0.,dot(normal,hf));
    ${hair?`if(zHair){ float st=sin(zUv.x*330.+zRest.y*14.)*.6+sin(zUv.x*610.+1.7)*.4; float hb=dot(normal,normalize(V+Up*.95))+.010*st; outgoingLight+=(diffuseColor.rgb*1.5+.035)*lum*(smoothstep(.86,.985,hb)*.38+smoothstep(.955,.985,hb)*.34)+vec3(.010,.011,.015)*lum;
      outgoingLight*=mix(vec3(.84,.82,.92),vec3(1.05,1.02,.98),smoothstep(-.5,.7,sd*.6+up*.5)); }
    else`:''} if(zSkin){ outgoingLight+=vec3(.05,.045,.04)*lum*smoothstep(.90,1.,nh); }
    else { outgoingLight+=(diffuseColor.rgb*.55+.012)*lum*(pow(nh,9.)*.42+pow(fz,3.)*.30); outgoingLight*=mix(vec3(.86,.90,1.03),vec3(1.),smoothstep(-.7,.4,sd+up*.4)); }
    ${lea?'if(zTint.a<1.5&&zTint.a>.5&&(zFace.w==uLea.x||zFace.w==uLea.y)){ float g=pow(nh,18.); outgoingLight+=vec3(.15,.155,.17)*lum*smoothstep(.30,.85,g)+vec3(.045)*lum*smoothstep(.10,.40,g); }':''}
    float e=smoothstep(.58,.86,fz),s=smoothstep(-.25,.45,sd); outgoingLight+=(diffuseColor.rgb*.85+.03)*lum*e*(s*vec3(1.25,1.02,.74)*(zSkin?.70:${soft?'.35':'1.0'})+(1.-s)*vec3(.62,.86,1.25)*${soft?'.08':'.26'});
    outgoingLight+=diffuseColor.rgb*uSunC*(zSkin?vec3(.078,.062,.060):vec3(.044,.045,.056)); } }
  ${dim?'outgoingLight*=zDim;':''}
#include <opaque_fragment>`;
  return {CELB,CELP,CELO,CELM,CELE};
}
/** the shade a figure throws on the ground right where it stands: a wide soft one, and a dark one under each foot (attributes c = where the feet are, d = how firmly they stand) */
export const FOOTV=GMIST+'attribute vec4 a,b,c; attribute vec2 d; varying vec3 v; varying vec2 vl,vd; varying vec4 vc; void main(){ vec2 p=position.xz*b.xy; vl=p; vc=c; vd=d; float e=cos(b.z),s=sin(b.z); vec3 q=a.xyz+vec3(p.x*e-p.y*s,0.,p.x*s+p.y*e); q.y+=.025+(q.x-a.x)*floor(b.w)/1000.+(q.z-a.z)*(fract(b.w)*2.-1.)*2.; v=vec3(position.xz,a.w); vClr=covClear((modelMatrix*vec4(q,1.)).xyz-cameraPosition); gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.); }';
export const FOOTF='varying float vClr; varying vec3 v; varying vec2 vl,vd; varying vec4 vc; void main(){ float r=dot(v.xy,v.xy),w=v.z*pow(max(0.,1.-r),1.6); vec2 e=(vl-vc.xy)/vec2(.088,.170),f=(vl-vc.zw)/vec2(.088,.170); float k=max(vd.x*exp(-dot(e,e)*1.25),vd.y*exp(-dot(f,f)*1.25))*smoothstep(1.,.72,max(abs(v.x),abs(v.y))); gl_FragColor=vec4(0.,0.,0.,vClr*(1.-(1.-w)*(1.-k))); }';
/** puts the feet of figure z, whose pose is z.P, into those attributes and gives back how far the shade has to reach forward and back. R, L = first channel of each leg */
export function footing(z,n,c,d,R,L,k){ const p=z.P,s=z.scale,a=c.array,f=d.array,i=n*4,on=l=>k*Math.max(0,1-Math.max(0,p[l+1])/.15); a[i]=(.112+p[R])*s; a[i+1]=(p[R+2]-.045)*s; a[i+2]=-(.112+p[L])*s; a[i+3]=(p[L+2]-.045)*s; f[n*2]=on(R); f[n*2+1]=on(L); return k>0?Math.max(Math.abs(a[i+1]),Math.abs(a[i+3]))+.24:0; }
/** how far the feet of near figures are pulled towards the eye: a little more than the depth offset of the roads (two pixels of the ground seen from here) */
export function footBias(ctx){ const c=ctx.camera,p=c.position,h=Math.min(3,Math.max(.5,p.y-(ctx.height?.(p.x,p.z)??p.y-1.6))); return 12*c.near/(c.projectionMatrix.elements[5]*Math.max(200,ctx.renderer.domElement.height)*h); }
