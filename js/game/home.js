// Survive mode: the place you got ready before any of this started. A log wall around a yard on Brenda Lane, two gates, four lookouts and a gun locker.
// moveInto(G) puts it all into a game. createHome(L) draws the wall with the builder of the clan forts and keeps it in step with G.base.segs,
// so the dead can break it and you can mend it, add to it and stand on it like on any other base.
import { WEAPONS } from './data.js';
import { YARD, inYard } from '../look.js';
import { place, OUT, IN, LEFT } from '../homeplan.js';
import { COL } from './smash_gfx.js';
const hyp = Math.hypot, r2 = v => +v.toFixed(2);
export const HOUSE = 'd65ae958';
const GATES = [{ x: 3080.4, z: -828.4, w: 6 }, { x: 3095.8, z: -828.2, w: 3.2 }], EDGE = .42, NW = -.785, SE = 2.356;
const at = (k, u, w, a) => { const [x, z] = place(u, w); return [k, x, z, a]; }, [DX, DZ] = place(.4, 10.3);
export const DOOR = { x: DX, z: DZ, h: +IN.toFixed(2) };
/** the pickup waits in the garage with its nose out */
export const BAY = { x: place(-8.1, -4.3)[0], z: place(-8.1, -4.3)[1], a: +OUT.toFixed(3) };
/** trees that came down for the yard and for a clear view of the gate */
const FELLED = [[3083.4, -834.8, .2], [3079.7, -812.9, .08], [3082.3, -817.2, .08], [3092.7, -821.8, .07], [3069.3, -808.2, .09]];
/** the things in the yard that are only there to look at, stand on or hide behind */
const SCENE = [['watchtower', 3065.9, -810.6, -1.57], ['watchtower', 3088, -832.6, 0], ['watchtower', 3115.6, -805, 1.57], ['watchtower', 3087.6, -790.9, 3.14], ['floodlight', 3076.7, -822.5, NW], ['floodlight', 3098.6, -822.4, .785], ['firebarrel', 3084.9, -829.6, 0], ['crates', 3077.7, -822.6, .3],
  at('table', 8.3, 9, .4), ['watertank', 3093.5, -802.6, 0], ['solar', 3104.1, -810.6, 3.14], ['woodpile', 3091.9, -797.6, SE], ['woodpile', 3067.4, -806.6, .785], ['laundry', 3097.2, -806.2, .785]];
/** the things you use, the same ones you can build yourself */
const GEAR = [at('bed', -10.7, -6.6, OUT), at('workbench', -8.6, -8.25, OUT), at('stash', -5.9, -8.25, OUT), at('campfire', 8.8, 6.3, 0), at('barrel', 11.85, -2.6, OUT), at('barrel', 11.85, -3.5, OUT), ['planter', 3095.9, -820.5, .785], ['planter', 3097.6, -818.8, .785], ['spikes', 3064.1, -815.5, NW], ['spikes', 3067.6, -819, NW], ['spikes', 3071.1, -822.5, NW], ['spikes', 3084.6, -836, NW]];
const turn = a => +Math.atan2(Math.sin(a), Math.cos(a)).toFixed(2);
export const RIDES0 = [['quad', 'red', ...place(-4.5, 8.8), turn(LEFT - .3)], ['dirt', 'green', ...place(-4.4, 6.9), turn(LEFT - .2)]];
const GUNS = ['ar15', 'mp5', 'shotgun', 'scoped', 'rpg', 'pistol', 'crossbow'], AMMO = { ammo556: 180, ammo9: 150, shells: 40, ammo30: 40, rocket: 4, xbolt: 16, molotov: 3, pipebomb: 2, bandage: 3, water: 2, beans: 2 };
const SHELF = { ammo556: 240, ammo9: 200, shells: 60, ammo30: 60, rocket: 10, xbolt: 20, wood: 60, nails: 90, scrap: 24, parts: 6, cloth: 14, rope: 3, gas: 2, seeds: 4, beans: 6, water: 6, bandage: 5, pipebomb: 3 };

/** the wall line as pieces of about three meters, outside to the left of their direction, with the gates in it */
export function pieces() {
  const n = YARD.length / 2, O = []; for (let i = 0; i < n; i++) {
    const ax = YARD[i * 2], az = YARD[i * 2 + 1], j = (i + 1) % n, bx = YARD[j * 2], bz = YARD[j * 2 + 1], L = hyp(bx - ax, bz - az), dx = (bx - ax) / L, dz = (bz - az) / L, at = t => [r2(ax + dx * t), r2(az + dz * t)], C = [];
    GATES.forEach((g, k) => { const t = (g.x - ax) * dx + (g.z - az) * dz, d = Math.abs((g.x - ax) * dz - (g.z - az) * dx); if (t > 0 && t < L && d < 1.5) C.push([t - g.w / 2 - EDGE, t + g.w / 2 + EDGE, k]); }); C.sort((p, q) => p[0] - q[0]); let s = 0; const run = (u, v) => { const m = Math.max(1, Math.round((v - u) / 3)); for (let q = 0; q < m; q++) { const [x0, z0] = at(u + (v - u) * q / m), [x1, z1] = at(u + (v - u) * (q + 1) / m); O.push({ x0, z0, x1, z1, hp: 100, f: 1 }); } };
    for (const [u, v, k] of C) { if (u - s > .25) run(s, u); const [x0, z0] = at(u), [x1, z1] = at(v); O.push({ x0, z0, x1, z1, hp: 100, f: 1, gate: 1, g: k }); s = v; } if (L - s > .25) run(s, L); } return O;
}
/** the rocket launcher came later: a game that already has the starting guns gets it once, with rockets in the bag and more in the locker. True = it was added now */
export function launcher(G) {
  if (G.vs || G.tube || !G.kit) return false; G.tube = 1; const had = G.wp.some(w => w.id === 'rpg'); if (!had) G.wp.push({ id: 'rpg', dur: 0 }); if (!G.mag.rpg) G.mag.rpg = WEAPONS.rpg.mag; G.bag.rocket = (G.bag.rocket || 0) + AMMO.rocket; (G.stash ||= {}).rocket = (G.stash.rocket || 0) + SHELF.rocket; return !had;
}
/** the pickup you came with: one of your rides, but it can not be lost. Whatever hits it, parts bring it back */
export const pickup = (x, z, a, hp = 100, fuel = 34) => ({ k: 'car', c: 'oldpick', truck: 1, own: 1, x: r2(x), z: r2(z), a: r2(a), hp: Math.round(hp), fuel: Math.round(fuel), pc: [.10, .20, .20], ag: 11, sd: .37, fl: 0, ft: 0, ng: 0, at: [Math.round(x), Math.round(z)] });
/** older games kept it in a place of its own */
export function ownPickup(G) { const t = G.truck; delete G.truck; if (t && typeof t.x === 'number' && !G.vs && !G.rides.some(r => r.truck)) G.rides.push(pickup(t.x, t.z, t.a || 0, t.hp ?? 100, t.fuel ?? 34)); }
// where some of it stood before the garage was open: under a roof in front of the house
const WAS = [['bed', 3075.8, -808.6], ['workbench', 3077.6, -810.3], ['stash', 3079.3, -811.3], ['campfire', 3074.7, -814.6], ['barrel', 3074.9, -806.2], ['barrel', 3074.2, -805.4]];
/** in an older game those things move into the garage and to the side of the house. What you built yourself stays where you put it */
export function tidy(G) { const b = G.base; if (!b?.home || b.v) return; b.v = 1; b.door = { ...DOOR }; const N = GEAR.filter(g => /bed|workbench|stash|campfire|barrel/.test(g[0])); WAS.forEach(([k, x, z], i) => { const it = b.items.find(q => q.k === k && hyp(q.x - x, q.z - z) < .2); if (it) Object.assign(it, { x: N[i][1], z: N[i][2], a: N[i][3] }); }); }
/** the locker and the yard, for a game that has no base yet. day = when the garden was planted */
export function moveInto(G) {
  G.kit = 1; G.base = { id: HOUSE, home: 1, v: 1, name: 'your base', x: 3086, z: -810, y: 184, segs: pieces(), items: GEAR.map(([k, x, z, a]) => ({ k, x, z, a, day: k === 'planter' ? G.day - 1 : G.day })), door: { ...DOOR } };
  // whoever or whatever stands where the wall goes up steps aside
  const under = p => p && typeof p.x === 'number' && [[0, 0], [1.8, 0], [-1.8, 0], [0, 1.8], [0, -1.8]].some(([a, b]) => inYard(p.x + a, p.z + b)); if (under(G)) { G.x = DOOR.x; G.z = DOOR.z; G.h = DOOR.h; } if (under(G.start)) G.start = { ...DOOR }; let k = 0; for (const r of G.rides || []) if (r.air == null && under(r)) { if (r.k === 'car') { Object.assign(r, { x: 3067, z: -833.2, a: .97 }); continue; } const [, , x, z, a] = RIDES0[k++ % 2]; Object.assign(r, { x: x + (k > 2 ? 1.8 * (k - 2) : 0), z, a }); }
  const put = (o, L) => { for (const k in L) o[k] = (o[k] || 0) + L[k]; }; put(G.stash ||= {}, SHELF);
  for (const id of GUNS) { if (!G.wp.some(w => w.id === id)) G.wp.push({ id, dur: 0 }); G.mag[id] = WEAPONS[id].mag; } if (!G.wp.some(w => w.id === 'machete')) G.wp.push({ id: 'machete', dur: WEAPONS.machete.dur }); put(G.bag, AMMO);
  G.tube = 1; const best = (a, id) => !a || WEAPONS[a].rank < WEAPONS[id].rank ? id : a; G.gun = best(G.gun, 'ar15'); G.melee = best(G.melee, 'machete'); if (G.eq === 'fists') G.eq = G.gun;
}

export default function createHome(L) {
  const { ctx, g, T, S } = L, G = () => g.G; let o = null, last = [], wob = null, slow = 0;
  const base = () => { const b = G()?.base; return b?.home ? b : null; };
  function build(F) {
    const b = base(); o = F.build({ id: 'home', poly: [...YARD], gates: GATES, walls: b.segs.filter(e => !e.gate).map(e => [e.x0, e.z0, e.x1, e.z1]), style: 'timber', tint: '#2f6b4a', emblem: 1, towers: 0, props: SCENE.map(([k, x, z, a]) => ({ k, x, z, a })) });
    let n = 0; last = b.segs.map(e => ({ e, i: e.gate ? -1 - e.g : n++, hp: -1 })); L.forts.set('home', { o, id: 'home', f: { style: 'timber', peace: 1, n: 'Your base', x: b.x, z: b.z }, men: true, gate: GATES[0] }); sync();
  }
  function drop() { if (!o) return; o.dispose(); o = null; last = []; wob = null; L.forts.delete('home'); }
  /** walls and gates look the way their health is */
  function sync() { if (!o) return; for (const q of last) if (q.hp !== q.e.hp) { if (q.hp > 0 && !(q.e.hp > 0)) splinters(q.e); q.hp = q.e.hp; q.i < 0 ? o.setGateHP(-1 - q.i, q.hp / 100) : o.setBay(q.i, q.hp / 100); } }
  function splinters(e) { const x = (e.x0 + e.x1) / 2, z = (e.z0 + e.z1) / 2, y = T.floor(x, z) ?? 0, fx = L.brk?.fx; if (!fx || hyp(x - S.x, z - S.z) > 90) return; for (const k of [.2, .5, .8]) fx.spray(e.x0 + (e.x1 - e.x0) * k, y + 1.4, e.z0 + (e.z1 - e.z0) * k, 6, 1, COL.wood, { s: 2.1, v: 3.6, up: 3, spread: 3, t: 20 }); fx.dust(x, y + .8, z, 1.5, 6); }
  /** a blow against this piece of the wall */
  function hit(e) { const q = last.find(q => q.e === e); if (!q || q.i < 0) return; wob = { i: q.i, t: .35, hp: e.hp / 100 }; }
  function blast(x, z, R, dmg) { const b = base(); if (!b || !o || hyp(x - b.x, z - b.z) > 60) return; let n = 0; for (const e of b.segs) { if (!(e.hp > 0)) continue; const dx = e.x1 - e.x0, dz = e.z1 - e.z0, k = Math.min(1, Math.max(0, ((x - e.x0) * dx + (z - e.z0) * dz) / (dx * dx + dz * dz || 1))), d = hyp(x - e.x0 - dx * k, z - e.z0 - dz * k); if (d < R * .5) { e.hp = Math.max(0, e.hp - dmg * .55 * (1 - d / (R * .5))); if (!e.hp) n++; } } if (n) g.hud.toast(n > 1 ? `The blast took ${n} pieces of your wall.` : 'The blast took a piece of your wall.'); sync(); }
  function step(dt) {
    if (wob && o) { wob.t -= dt; o.setBay(wob.i, wob.hp, wob.t > 0 ? Math.sin(wob.t * 55) * wob.t * .12 : 0); if (wob.t <= 0) wob = null; }
    if ((slow -= dt) > 0) return; slow = .3; const F = L.F, b = base(); if (!b || !F) return drop(); const d = hyp(b.x - S.x, b.z - S.z); if (o && last[0]?.e !== b.segs[0]) drop(); if (!o) { if (d < 330 && ctx.exact(b.x, b.z) && ctx.exact(YARD[2], YARD[3]) && ctx.exact(YARD[4], YARD[5]) && !g.inside) build(F); return; } if (d > 430) return drop(); sync();
    const ride = L.riding(), far = ride?.car ? 26 : ride ? 17 : 6.5; for (const q of last) if (q.i < 0 && q.e.hp > 0) { const p = GATES[-1 - q.i], e = hyp(p.x - S.x, p.z - S.z); let z = false; if (e >= 3.5) for (const k of g.zs) if (k.st !== 'dead' && hyp(k.x - p.x, k.z - p.z) < 6) { z = true; break; } o.setGate(-1 - q.i, e < far && !z); }
  }
  return { step, sync, hit, blast, clear: drop, felled: () => base() ? FELLED : [], get on() { return !!o; }, inside: (x, z) => !!base() && inYard(x, z) };
}
