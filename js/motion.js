// Motion blur, like the open shutter of a film camera: what rushes past smears along the way it moves, what you hold and what you sit in stays sharp.
// The finished picture is copied once and drawn over itself, smeared. How far a spot moves depends on how far away it is, and the depth of the picture is still there to ask:
// one pane far away for everything, one at 24 m and one at 9 m that only touch what stands in front of them, and at the end the hands (or the whole car) are put back sharp.
// It costs nothing while nothing moves fast: then the picture is not touched at all.
import * as THREE from '../lib/three.module.js';
import { LK } from './look.js';
const OPEN = 1 / 48; // seconds the shutter is open: what a film camera does
export function createMotion(ctx, app) {
  const R = ctx.renderer, scene = new THREE.Scene(), cam0 = new THREE.Camera(); scene.matrixWorldAutoUpdate = false; let tex = null, w = 0, h = 0, last = null, has = false, bad = false, k = 0;
  const U = { t: { value: null }, uT: { value: new THREE.Vector4() }, uR: { value: new THREE.Vector3() }, uM: { value: new THREE.Vector3() }, uG: { value: new THREE.Vector4() }, uD: { value: new THREE.Vector3() }, uP: { value: new THREE.Vector2() }, uS: { value: new THREE.Vector2(1, 1) }, uPx: { value: new THREE.Vector2(1, 1) }, uMVP: { value: new THREE.Matrix4() } };
  const VS = `in vec3 position; uniform vec3 uD; uniform vec2 uP; out vec2 v; void main(){ v=position.xy; float d=uD.z; gl_Position=vec4(position.xy*d,uP.x*-d+uP.y,d); }`;
  // s = where on the picture (1 = one metre to the side at one metre distance). It turns by uR and moves by uM while the shutter is open
  const FS = `precision highp float; in vec2 v; out vec4 o; uniform sampler2D t; uniform vec4 uT,uG; uniform vec3 uR,uM,uD; uniform vec2 uS;
void main(){ vec2 s=v*uT.xy; vec3 r=vec3(s,-1.); float g=dot(uG.xyz,r), D=g<-1e-3?uG.w/-g:1e4; D=clamp(D,uD.x,uD.y); vec3 a=-cross(uR,r)-uM/D; vec2 m=(a.xy+s*a.z)/uT.xy*.5*uS.x; float l=length(m*uT.zw); vec2 c=v*.5+.5;
 if(l<1.2){ o=vec4(texture(t,c).rgb,1.); return; } m*=min(1.,uT.w*.055/l); float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5; vec3 q=vec3(0.); for(int i=0;i<TAPS;i++){ vec3 e=texture(t,clamp(c+m*((float(i)+.5+j)/float(TAPS)-.5),.001,.999)).rgb; q+=e*e; } o=vec4(sqrt(q/float(TAPS)),1.); }`;
  const mk = o => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: FS, uniforms: { ...U, uD: { value: new THREE.Vector3() } }, defines: { TAPS: 9 }, depthWrite: false, toneMapped: false, ...o });
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const pane = (o, near, far, at, n) => { const m = mk(o); m.uniforms.uD.value.set(near, far, at); const q = new THREE.Mesh(geo, m); q.frustumCulled = false; q.renderOrder = n; scene.add(q); return q; };
  const all = pane({ depthTest: false }, 14, 1e4, 60, 1), mid = pane({ depthFunc: THREE.GreaterDepth }, 5, 24, 24, 2), near = pane({ depthFunc: THREE.GreaterDepth }, 2.2, 9, 9, 3);
  // what stays sharp: everything in front of .45 m (hands and gun), and a box around the car, the boat or your own back
  const KEEP = 'precision highp float; out vec4 o; uniform sampler2D t; uniform vec2 uPx; void main(){ o=vec4(texelFetch(t,ivec2(gl_FragCoord.xy),0).rgb,1.); }';
  const hands = new THREE.Mesh(geo, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: KEEP, uniforms: { ...U, uD: { value: new THREE.Vector3(0, 0, .45) } }, depthFunc: THREE.GreaterDepth, depthWrite: false, toneMapped: false })); hands.frustumCulled = false; hands.renderOrder = 4; scene.add(hands);
  const box = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: 'in vec3 position; uniform mat4 uMVP; void main(){ gl_Position=uMVP*vec4(position,1.); }', fragmentShader: KEEP, uniforms: U, side: THREE.BackSide, depthFunc: THREE.GreaterDepth, depthWrite: false, toneMapped: false })); box.frustumCulled = false; box.renderOrder = 5; scene.add(box);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), P = new THREE.Vector3(), SC = new THREE.Vector3(), E = new THREE.Euler(0, 0, 0, 'YXZ'), qp = new THREE.Quaternion(), pp = new THREE.Vector3(), turn = new THREE.Vector3(), go = new THREE.Vector3(), up = new THREE.Vector3();
  /** what the player sits in or is: middle, half sizes, heading */
  function own() { const g = app.game, S = app.travel?.state; if (!g?.active || !S) return null; const l = g.life, q = typeof l?.riding === 'function' ? l.riding() : l?.riding, W = app.travel.walker; if (q) { const b = q.boat, c = q.car; return { x: W.x, y: W.y + (b ? .8 : .85), z: W.z, h: q.h ?? S.heading, a: b ? 1.25 : c ? 1.12 : .62, b: b ? 1.5 : c ? 1.15 : 1.25, c: b ? 3.1 : c ? 2.75 : 1.35 }; } if (l?.fp?.()) return null; return { x: W.x, y: W.y + .95, z: W.z, h: 0, a: .55, b: 1.02, c: .55 }; }
  const O = { on: true, k: 0, force: 0, turn, go };
  O.lost = () => { tex?.dispose(); tex = null; has = false; };
  /** called right after the picture is drawn */
  O.draw = dt => { const c = ctx.camera; c.matrixWorld.decompose(P, Q, SC); const ok = has && dt > 0 && O.on && !bad && LK.x > 0 && ctx.quality > 0 && !app.game?.inside && !app.game?.zoomed?.();
    if (ok) { Q2.copy(qp).invert().multiply(Q); if (Q2.w < 0) Q2.set(-Q2.x, -Q2.y, -Q2.z, -Q2.w); const s = Math.hypot(Q2.x, Q2.y, Q2.z), a = 2 * Math.atan2(s, Q2.w); SC.set(Q2.x, Q2.y, Q2.z).multiplyScalar(s > 1e-7 ? a / s / dt : 0); const m = pp.sub(P).negate().divideScalar(dt); if (a > .7 || m.length() > 75) { turn.set(0, 0, 0); go.set(0, 0, 0); k = 0; } else { const f = 1 - Math.exp(-dt * 26); turn.lerp(SC, f); go.lerp(m, f); } } else if (!O.force) { turn.set(0, 0, 0); go.set(0, 0, 0); k = 0; }
    qp.copy(Q); pp.copy(P); has = true; if (!ok && !O.force) { O.k = 0; return; }
    // a slow walk and a steady hand leave no trace
    const v = go.length(), t = turn.length(), want = Math.max(Math.min(1, Math.max(0, (v - 5.5) / 6)), Math.min(1, Math.max(0, (t - .9) / 2))); k = O.force || k + (want - k) * (1 - Math.exp(-dt * 14)); O.k = k; if (k < .06) return;
    try { const cv = R.domElement, W = cv.width, H = cv.height; if (!tex || W !== w || H !== h) { tex?.dispose(); tex = new THREE.FramebufferTexture(W, H); tex.format = THREE.RGBFormat; tex.internalFormat = 'RGB8'; tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.colorSpace = THREE.NoColorSpace; tex.generateMipmaps = false; w = W; h = H; U.t.value = tex; }
      R.setRenderTarget(null); R.copyFramebufferToTexture(tex); const pm = c.projectionMatrix.elements, ty = 1 / pm[5], tx = 1 / pm[0]; U.uT.value.set(tx, ty, W, H); U.uP.value.set(pm[10], pm[14]); U.uS.value.set(k, 0); Q2.copy(Q).invert(); U.uR.value.copy(turn).multiplyScalar(OPEN * .47); /* turning is what you aim with: less */ U.uM.value.copy(go).applyQuaternion(Q2).multiplyScalar(OPEN);
      // the ground as a plane: its tilt from the land ahead, its distance from the height of the eye
      const gy = ctx.height(P.x, P.z) ?? P.y - 1.6, l = Math.hypot(go.x, go.z), dx = l > .5 ? go.x / l : 0, dz = l > .5 ? go.z / l : 0, r = 9, a = (ctx.height(P.x + dx * r, P.z + dz * r) ?? gy) - gy; up.set(-dx * a / r, 1, -dz * a / r).normalize().applyQuaternion(Q2); U.uG.value.set(up.x, up.y, up.z, Math.max(.5, P.y - gy));
      const b = own(); box.visible = !!b; if (b) { M.compose(SC.set(b.x, b.y, b.z), Q2.setFromEuler(E.set(0, -b.h, 0)), up.set(b.a, b.b, b.c)); U.uMVP.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse).multiply(M); }
      const ac = R.autoClear, ar = R.info.autoReset; R.autoClear = false; R.info.autoReset = false; R.render(scene, cam0); R.autoClear = ac; R.info.autoReset = ar; } catch (e) { bad = true; console.warn('motion blur', e); } };
  return O;
}
