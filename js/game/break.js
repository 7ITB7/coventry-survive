// Survive mode: the holes that blasts leave in walls and forts. One short list of points is all that is kept; the shaders cut walls around the nearest ones.
// Everything else that breaks is in smash.js, and this hands its functions on. G.blast = [[x, y, z, r, day], ...], newest last
import { haze } from '../env.js';
import createSmash from './smash.js';
import { COL } from './smash_gfx.js';
const hyp = Math.hypot, KEEP = 40, NEAR = 12;
export default function createBreak(L) {
  const { app, ctx, g, T, S } = L, { THREE } = ctx, G = () => g.G, B = haze.covB.value, shown = new Map(), list = () => (G().blast ||= []);
  const std = (c, o) => new THREE.MeshStandardMaterial({ color: c, roughness: .95, ...o }), soot = std('#0d0b0a', { side: THREE.BackSide }), brick = std('#6d5a4c'), chunk = new THREE.DodecahedronGeometry(.22, 0), ball = new THREE.SphereGeometry(1, 14, 10);
  const solidB = (x, z, r = .1) => !!app.solid?.(x, z, r); let hits = 0;
  /** which way is indoors from here */
  function inward(x, z) { let sx = 0, sz = 0; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; for (const d of [.8, 1.8]) if (solidB(x + Math.sin(a) * d, z - Math.cos(a) * d)) { sx += Math.sin(a); sz -= Math.cos(a); } } const l = hyp(sx, sz); return l > .4 ? [sx / l, sz / l] : null; }
  const holeAt = (x, z) => { for (const b of list()) if (hyp(b[0] - x, b[2] - z) < b[3] * .8) return true; return false; };
  function upload() { const L2 = list().map(b => [b, hyp(b[0] - S.x, b[2] - S.z)]).filter(b => b[1] < 420).sort((a, b) => a[1] - b[1]).slice(0, NEAR); for (let i = 0; i < NEAR; i++) { const b = L2[i]?.[0]; if (b) B.set([b[0], b[1], b[2], b[3]], i * 4); else B[i * 4 + 3] = 0; } }
  /** make the lasting parts of one hole: the dark room behind it and rubble at its foot */
  function dress(b) {
    if (shown.has(b) || !ctx.exact(b[0], b[2])) return; const O = [], gy = T.floor(b[0], b[2]) ?? b[1]; const add = m => { m.castShadow = false; ctx.scene.add(m); O.push({ dispose: () => m.removeFromParent() }); return m; };
    const n = inward(b[0], b[2]); if (n) { const m = add(new THREE.Mesh(ball, soot)); m.scale.setScalar(b[3] * 1.18); m.position.set(b[0] + n[0] * b[3] * .95, b[1], b[2] + n[1] * b[3] * .95); const N = 7, im = add(new THREE.InstancedMesh(chunk, brick, N)), M = new THREE.Matrix4(), E = new THREE.Euler(), Qn = new THREE.Quaternion(); for (let i = 0; i < N; i++) { const h = (i * 2.399 + b[0]) % 6.283, d = .5 + (i % 4) * .5; const s = .6 + (i * .37 % 1) * 1.3; const x = b[0] - n[0] * 1.1 + Math.sin(h) * d, z = b[2] - n[1] * 1.1 + Math.cos(h) * d; M.compose(new THREE.Vector3(x, (T.floor(x, z) ?? gy) + .08, z), Qn.setFromEuler(E.set(h, h * 2, i)), new THREE.Vector3(s, s * .6, s)); im.setMatrixAt(i, M); } }
    shown.set(b, O);
  }
  function undress(b) { for (const o of shown.get(b) || []) o.dispose(); shown.delete(b); }
  function hole(x, y, z, r) { const q = list(), old = q.find(b => hyp(b[0] - x, b[1] - y, b[2] - z) < 1.6); if (old) { undress(old); old[3] = +Math.min(3.6, old[3] + r * .36).toFixed(2); old[4] = G().day; } else q.push([+x.toFixed(1), +y.toFixed(1), +z.toFixed(1), +r.toFixed(2), G().day]); while (q.length > KEEP) { undress(q[0]); q.shift(); } upload(); }
  /** a building came down: its holes go with it */
  function forget(f) { const q = list(); for (let i = q.length - 1; i >= 0; i--) if (f(q[i][0], q[i][2])) { undress(q[i]); q.splice(i, 1); } upload(); }
  const sm = createSmash(L, { hole, forget, blasts: list }), fx = sm.fx;
  /** something went off at this point. pow 1 = pipe bomb, 1.6 = rocket */
  function boom(x, y, z, pow = 1, R = 7) {
    if (L.peace(x, z)) return 0; const fort = L.fortNear?.(x, z, 2), wall = !fort && solidB(x, z, 1.5), school = wall && /school/.test(g.near(x, z, 3)?.b.c || ''), n = wall && inward(x, z); if (fort) { hits++; if (fort !== 'lantern' && L.addRep) L.addRep(fort, -8); }
    if ((wall || fort) && !school) { hole(x, y, z, 1.25 * pow); fx.spray(x, y, z, fort ? 16 : 14, 1, COL.wood, { s: 1.4, v: 6, up: 5, dir: n && [-n[0], -n[1]], spread: 4 }); fx.spray(x, y, z, 10, 0, fort ? COL.dark : COL.brick, { s: 1.3, v: 6, up: 5, dir: n && [-n[0], -n[1]], spread: 4 }); fx.dust(x, y, z, 2 * pow, 8); if (wall && pow > 1.3) g.burn2?.(x, y, z); }
    return sm.blast(x, y, z, pow, R) || wall || fort ? 1 : 0;
  }
  let slow = 0;
  function step(dt) { if ((slow -= dt) <= 0) { slow = .5; upload(); const q = list(); for (const b of q) { const d = hyp(b[0] - S.x, b[2] - S.z); if (d < 130) dress(b); else if (d > 170 && shown.has(b)) undress(b); } for (const b of [...shown.keys()]) if (!q.includes(b)) undress(b); } sm.step(dt); }
  function clear() { for (const b of [...shown.keys()]) undress(b); B.fill(0); sm.clear(); }
  /** clans patch their walls after three days, and grown over places are forgotten */
  function day() { const q = list(), d = G().day; for (let i = q.length - 1; i >= 0; i--) if (L.fortNear?.(q[i][0], q[i][2], 3) && d - q[i][4] >= 3) { undress(q[i]); q.splice(i, 1); } }
  return { ...sm, boom, holeAt, step, clear, day, list, get cars() { return sm.cars; }, get count() { return sm.count; }, get hits() { return hits; } };
}
