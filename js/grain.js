// Wood that has grain and metal that has seen some use, for everything that is put together from colored boxes and bars: docks, boats, the pier, camps.
// Every point knows where its part has its middle (aO), which way its board runs (aG.xyz) and what it is made of (aG.w: above 0 wood, below 0 metal, 0 paint; the size is a number of its own, so no two boards look the same).
import { GLK } from './look.js';
export const grainU = { uGn: { value: null } };
/** what a color looks like it is made of. Linear light */
export const stuff = (r, g, b) => { const a = g / (r + 1e-6), c = b / (r + 1e-6); if (a > .34 && a < .70 && c > .08 && c < .42) return 1; const hi = Math.max(r, g, b), lo = Math.min(r, g, b); return hi < .42 && hi > .012 && hi < lo * 1.42 + .004 ? -1 : 0; };
const PARS = GLK + `varying vec3 vGp,vGn; varying vec4 vGd; uniform sampler2D uGn; float gRo=0.,gBu=0.,gWe=0.;
vec3 grainOf(vec3 c,float dist,float wy){ float w=abs(vGd.w); if(covLook.x<.5) return c;
 vec3 N=normalize(vGn),G=normalize(vGd.xyz+vec3(0.,1e-5,0.)); float id=w*37.7,nf=smoothstep(26.,7.,dist);
 if(vGd.w>.08){ float s=dot(vGp,G),e=abs(dot(N,G)); vec3 T=cross(N,G);
  if(e<.8){ float t=dot(vGp,normalize(T+1e-6)), bend=texture2D(uGn,vec2(t*.42+id,s*.31+id*.7)).r-.5, big=texture2D(uGn,vec2(t*.8+id,s*.27-id)).g;
   float f1=texture2D(uGn,vec2((t+bend*.06)*4.2+id,s*.12+id*.3)).r,f2=texture2D(uGn,vec2((t+bend*.05)*11.+id*2.,s*.21+id*1.3)).g; float dk=smoothstep(.60,.36,f1*.60+f2*.40),cr=smoothstep(.56,.76,f2)*smoothstep(.47,.64,f1)*nf;
   vec3 gray=vec3(dot(c,vec3(.33,.5,.17)))*vec3(1.10,1.06,1.0); c=mix(c,gray,.42*smoothstep(.30,.62,big)*(.45+.55*max(N.y,0.)));
   c*=mix(1.14,.60,dk*(.35+.65*nf))*(.80+.42*big)*(1.-.70*cr); c*=vec3(1.+(f1-.5)*.14,1.,1.-(f1-.5)*.16); { float px=length(fwidth(vGp)); gBu=((1.-dk)*.0008-cr*.0024*smoothstep(.0075,.0018,px))*nf*smoothstep(.016,.004,px); } gRo=.10+.10*dk; }
  else { vec3 q=vGp-G*s; float r=length(q.xz+q.y)*1.+0.; vec3 o=q; float d=length(vec2(dot(o,normalize(cross(G,vec3(.3,.5,.8)))),dot(o,normalize(cross(G,cross(G,vec3(.3,.5,.8))))))*vec2(1.,1.35)); float ri=.5+.5*sin(d*190.+(texture2D(uGn,q.xz*3.+q.y+id).r-.5)*7.); c*=.62+.24*ri*nf+.10*(1.-nf); gRo=.12; } }
 else if(vGd.w<-.08){ vec2 q=abs(N.y)>.6?vGp.xz:abs(N.x)>.6?vGp.zy:vGp.xy; float a=texture2D(uGn,q*1.3+id).g,b=texture2D(uGn,vec2(q.x*9.+q.y*2.,q.y*.9)+id).r,k=texture2D(uGn,q*5.1-id).b; float ru=smoothstep(.62,.74,a*.7+k*.3); c=mix(c*(.84+.32*b),vec3(.165,.070,.032)*(.7+.7*k),ru*.62); gRo=mix((b-.5)*.30,.35,ru); gBu=(-ru*.0006+(k-.5)*.0003)*nf; }
 float wet=smoothstep(.34,.06,wy); if(wet>0.&&vGd.w>.08){ c*=mix(1.,.52,wet); gRo-=.42*wet; gWe=wet; }
 return c; }
`, BUMP = `if(gBu!=0.){ vec3 gx=dFdx(-vViewPosition),gy=dFdy(-vViewPosition),r1=cross(gy,normal),r2=cross(normal,gx); float dt=dot(gx,r1); vec3 sl=(dFdx(gBu)*r1+dFdy(gBu)*r2)/max(abs(dt),1e-9); sl*=min(1.,.42/(length(sl)+1e-5)); normal=normalize(normal-sign(dt)*sl); }\n`;
/** adds the grain to a material that draws points with aG (see merge in kit.js). water = height of the lake for wet feet, or null */
export function grain(m, water = null) {
  const old = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { old?.call(m, s, r); s.uniforms.uGn = grainU.uGn;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aG; attribute vec3 aO; varying vec3 vGp,vGn; varying vec4 vGd;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGp=position-aO; vGn=normal; vGd=aG;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + PARS).replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb=grainOf(diffuseColor.rgb,length(vViewPosition),' + (water == null ? '9.' : `vFogW.y+cameraPosition.y-${water.toFixed(2)}`) + ');')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+gRo,.12,1.);').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + BUMP); };
  const key = m.customProgramCacheKey.bind(m), k0 = 'grain3' + (water == null ? '' : 'w'); m.customProgramCacheKey = () => k0 + (old ? key() : ''); return m;
}
