// Light you can see in the air. Two things in one small file:
// 1. beams between the trees, when the sun is low or mist hangs over the ground: a handful of panes of air, one behind the other. Each one asks the shadow map which part of it the sun reaches.
// 2. the glare around the sun. It asks the shadow map and the clouds whether the sun can be seen from here at all, so it flickers when you walk past trees.
import { DOMFN, clouds, skyU } from './sky.js';
import { shadeU } from './clouds.js';
import { LK } from './look.js';
const SHADOW = `uniform highp sampler2DShadow uSh; uniform mat4 uM[2]; uniform vec4 uC; uniform sampler2D covShT; uniform vec4 covShU;
float inSun(vec3 w,float d){ if(d>uC.y) return 1.; vec4 s=(d<uC.x*.86?uM[0]:uM[1])*vec4(w,1.); s.xyz/=s.w; return textureLod(uSh,vec3(s.xy,s.z-.0006),0.); }
float underCloud(vec3 w){ return covShU.w<=0.?1.:textureLod(covShT,(w.xz-covShU.xy)*covShU.z+.5,0.).r; }
`;
export function createShafts(ctx, env) {
  const { THREE, u } = ctx, S = { uSh: { value: null }, uM: { value: [new THREE.Matrix4(), new THREE.Matrix4()] }, uC: { value: new THREE.Vector4(24, 150, 0, 0) }, ...shadeU }, sun = u.uSun;
  const U = { ...S, uT: { value: new THREE.Vector4() }, uSun: sun, uE: { value: new THREE.Vector3() }, uB: { value: new THREE.Vector3() }, uD: { value: new THREE.Vector4() }, uLk: { value: -1e9 }, uTime: u.uTime, uNz: { value: ctx.noise || null } };
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor, uniforms: U,
    vertexShader: `uniform vec4 uT; attribute vec3 aZ; varying vec3 vW; varying vec4 vZ; ${SHADOW}
void main(){ vec3 v=vec3(position.xy*uT.xy*aZ.z,-aZ.z); vW=(vec4(v,0.)*viewMatrix).xyz; vZ=vec4(aZ,underCloud(cameraPosition)); gl_Position=projectionMatrix*vec4(v,1.); }`,
    fragmentShader: `precision highp float; varying vec3 vW; varying vec4 vZ; uniform vec3 uSun,uB; uniform vec4 uD; uniform float uTime,uLk; uniform sampler2D uNz; ${SHADOW}
float hg(float c,float g){ return .0795775*(1.-g*g)/pow(1.+g*g-2.*g*c,1.5); }
void main(){ float j=fract(52.9829189*fract(dot(gl_FragCoord.xy+vZ.z*vec2(17.31,31.77),vec2(.06711056,.00583715)))), k=mix(vZ.x,vZ.y,j)/vZ.z; vec3 r=vW*k,w=cameraPosition+r; float d=length(r), y=w.y-uD.z; if(w.y<uLk) discard; // behind the surface of the lake
 float t=uD.x*exp(-clamp(y*uD.y,-1.2,30.)); t*=.55+.9*texture2D(uNz,w.xz*.021+vec2(uTime*.006,w.y*.03)).r; if(t<2e-5) discard; float l=inSun(w,d); if(l<=0.) discard;
 float c=dot(r/d,uSun), ph=.72*hg(c,.55)+.024; vec3 q=uB*(l*vZ.w*ph*t*(vZ.y-vZ.x)*(d/vZ.z/k)*exp(-d*uD.x*.8)); gl_FragColor=vec4(1.-exp(-q*uD.w),1.); }` });
  let mesh = null, n = 0; function build() { const N = [0, 0, 10, 14][ctx.quality] || 0; if (N === n) return; n = N; mesh?.geometry.dispose(); mesh?.removeFromParent(); mesh = null; if (!N) return; const g = new THREE.BufferGeometry(), P = [], Z = [], I = [], a = 1.5, b = 78, z = i => a * (b / a) ** (i / N); for (let i = N - 1; i >= 0; i--) { const o = P.length / 3; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(x, y, 0); Z.push(z(i), z(i + 1), Math.sqrt(z(i) * z(i + 1))); } I.push(o, o + 1, o + 2, o, o + 2, o + 3); } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aZ', new THREE.Float32BufferAttribute(Z, 3)); g.setIndex(I); mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 960; mesh.name = 'beams'; mesh.visible = false; ctx.scene.add(mesh); }
  // the glare
  const G = { ...S, ...clouds, uAz: skyU.uAz, uSun: sun, uE: U.uB, uT: U.uT, uG: { value: 0 } };
  const gm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, fog: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor, uniforms: G,
    vertexShader: `uniform vec4 uT; uniform vec3 uSun; uniform float uG; varying vec2 vP; varying float vA; ${SHADOW}uniform vec4 uAz; ${DOMFN}
void main(){ vP=position.xy; vec3 v=(viewMatrix*vec4(uSun,0.)).xyz; float s=0.; vec3 a=normalize(cross(uSun,vec3(0.,1.,.01))),b=cross(a,uSun); for(int i=0;i<9;i++){ float t=float(i)*2.4,r=sqrt(float(i)/9.)*.34; s+=inSun(cameraPosition+a*cos(t)*r+b*sin(t)*r+uSun*.4,1.); } s/=9.;
 float c=uDomR.z>1.5?textureLod(uDome,domUv(uSun),1.5).a:0.; vA=uG*s*(1.-.92*smoothstep(.15,.85,c))*smoothstep(-.02,.03,uSun.y); if(v.z>-.05||vA<.004){ gl_Position=vec4(2.,2.,2.,1.); return; } vec4 p=projectionMatrix*vec4(v,1.); gl_Position=vec4(p.xy/p.w+position.xy*vec2(uT.y/uT.x,1.)*uT.z,0.,1.); }`,
    fragmentShader: `precision highp float; varying vec2 vP; varying float vA; uniform vec3 uE;
void main(){ float r=length(vP); if(r>1.) discard; float a=atan(vP.y,vP.x), f=1.-r; f*=f; float s=pow(abs(cos(a*3.+.4)),46.)*.5+pow(abs(cos(a*2.+1.1)),80.)*.35; vec3 c=normalize(uE+1e-4)*1.7; vec3 q=c*(exp(-r*17.)*1.1+exp(-r*4.6)*.30*f+s*exp(-r*7.)*.34*f); gl_FragColor=vec4(1.-exp(-q*vA),1.); }` });
  const glare = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), gm); glare.frustumCulled = false; glare.renderOrder = 970; glare.name = 'glare'; glare.visible = false; ctx.scene.add(glare);
  return { get mesh() { return mesh; }, glare, U, k: 1,
    update(inside) { const on = LK.x > 0 && LK.y > 0 && !inside, y = sun.value.y, sh = env.sun.shadow, map = sh.map?.depthTexture; build(); if (!on || !map || !env.mainIsSun) { if (mesh) mesh.visible = false; glare.visible = false; return; }
      S.uSh.value = map; for (let i = 0; i < 2; i++) S.uM.value[i].copy(sh._matrices[i]); S.uC.value.set(sh._cascadeData[0].y, sh._cascadeData[1].y, 0, 0); const c = ctx.camera, t = Math.tan(c.fov * Math.PI / 360); U.uT.value.set(t * c.aspect, t, .62 / t * .62, 0); const s = u.uSunCol.value; U.uE.value.set(s.r, s.g, s.b); const g = .3 * s.r + .59 * s.g + .11 * s.b; U.uB.value.set(s.r * .42 + g * .62, s.g * .42 + g * .58, s.b * .42 + g * .50); // dust in the air is paler than the sun itself
      const mist = env.weather === 'mist', low = Math.min(1, Math.max(0, (.46 - y) / .34)), up = Math.min(1, Math.max(0, (y - .004) / .03)), am = env.time < 11 ? 1 : .72, k = (mist ? .0024 : .0040 * low * am) * up * (1 - env.ov * (mist ? 0 : 1)) * this.k;
      if (mesh) { mesh.visible = k > 1.5e-4; const g = (ctx.height(c.position.x, c.position.z) ?? c.position.y - 1.6); U.uD.value.set(k, mist ? .06 : .045, g, 1.5); const p = c.position; U.uLk.value = p.x > 0 && p.x < 2460 && p.z > -830 && p.z < 1380 && p.y > 155.9 ? 155.95 : -1e9; }
      G.uG.value = (1 - env.ov) * (mist ? .34 : .9) * Math.min(1, U.uE.value.length() * .5); glare.visible = G.uG.value > .02; } };
}
