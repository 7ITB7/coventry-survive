// Survive mode: every parked car in town can be driven. The shapes are the ones that stand around anyway (../cars.js). This file gives them an engine,
// weight, tires that hold and let go, damage, lights, a horn, and seats for whoever comes along. The inside you look out of is in cabin.js.
// A car somebody has driven is an entry of G.rides: { k: 'car', c: kind, x, z, a, hp, fuel, pc: paint, ag: age 0..15, sd: seed, fl: 1 burnt 2 dented 4 no lettering,
// ft: flat tires as bits, ng: 1 no glass, at: [x, z] where it stood at first, own: 1 }. While it stands it is also in the car list of its tile, so feet, bullets and blasts find it.
// truck: 1 marks the pickup you came with (home.js): it is never taken away, and at zero its engine quits instead of burning.
import { KIND, carBox, carPaint } from '../cars.js';
import { WEAPONS } from './data.js';
import createCabin, { ahead } from './cabin.js';
const { sin, cos, abs, hypot: hyp, min, max, sign, round, random: R } = Math, TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = a => { a = (a + Math.PI) % TAU; return a < 0 ? a + Math.PI : a - Math.PI; };
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), r1 = v => round(v * 10) / 10, r2 = v => round(v * 100) / 100, r3 = v => round(v * 1000) / 1000, bits = n => (n & 1) + (n >> 1 & 1) + (n >> 2 & 1) + (n >> 3 & 1) + (n >> 4 & 1) + (n >> 5 & 1);

// n name, v top speed on a road (m/s), a pull, o share of that speed on grass, g how well it holds in a bend, s how far the front wheels turn, m weight against what it hits
// (a quad is 1), t engine note, y how fast it answers the wheel, p how easily the back steps out, siren, open = nothing between you and them
export const CARS = {
  mini: { n: 'mini', v: 31, a: 6.4, o: .42, g: 9.6, s: .62, m: 1.5, t: 1.02, y: 9 }, hatch: { n: 'hatchback', v: 28, a: 5.2, o: .42, g: 8.7, s: .62, m: 1.5, t: .98, y: 8.5 },
  compact: { n: 'compact car', v: 31, a: 5.6, o: .42, g: 8.8, s: .60, m: 1.8, t: .94, y: 8.2 }, cross: { n: 'crossover', v: 31, a: 5.4, o: .56, g: 8.3, s: .58, m: 2.1, t: .88, y: 7.4 },
  coupe: { n: 'sports car', v: 46, a: 10, o: .30, g: 11.2, s: .56, m: 1.7, t: 1.16, y: 10.5, p: .45 }, muscle: { n: 'muscle car', v: 42, a: 9.6, o: .34, g: 8.6, s: .56, m: 2.1, t: .62, y: 8, p: 1 },
  sedan: { n: 'sedan', v: 33, a: 5.8, o: .40, g: 8.5, s: .58, m: 2, t: .86, y: 7.6 }, taxi: { n: 'taxi', v: 33, a: 5.6, o: .40, g: 8.2, s: .60, m: 2, t: .84, y: 7.4 }, cruiser: { n: 'police car', v: 41, a: 8.2, o: .46, g: 9.8, s: .60, m: 2.3, t: .78, y: 8.6, p: .35, siren: 1 },
  wagon: { n: 'station wagon', v: 28, a: 4.6, o: .44, g: 7.5, s: .56, m: 2.1, t: .72, y: 6.4 }, hearse: { n: 'hearse', v: 29, a: 4.4, o: .36, g: 7.2, s: .52, m: 2.6, t: .70, y: 5.4 },
  suv: { n: 'SUV', v: 31, a: 5.6, o: .64, g: 7.7, s: .56, m: 2.6, t: .74, y: 6.4 }, four: { n: 'old 4x4', v: 25, a: 5.2, o: .84, g: 7.6, s: .60, m: 2.2, t: .70, y: 7 }, van7: { n: 'minivan', v: 28, a: 4.6, o: .42, g: 7.3, s: .56, m: 2.4, t: .84, y: 6 },
  crew: { n: 'pickup', v: 32, a: 5.8, o: .70, g: 7.8, s: .54, m: 3, t: .66, y: 6 }, oldpick: { n: 'old pickup', v: 25, a: 4.4, o: .66, g: 7, s: .54, m: 2.7, t: .60, y: 5.6 }, tow: { n: 'tow truck', v: 27, a: 4.4, o: .52, g: 7, s: .54, m: 3.8, t: .56, y: 5 },
  cargo: { n: 'cargo van', v: 27, a: 4.2, o: .42, g: 6.8, s: .54, m: 3.1, t: .70, y: 5 }, box: { n: 'box truck', v: 23, a: 3.4, o: .36, g: 6, s: .52, m: 4.2, t: .52, y: 4.2, big: 1 }, ambul: { n: 'ambulance', v: 32, a: 5, o: .40, g: 7, s: .54, m: 3.8, t: .66, y: 5, siren: 1 },
  camper: { n: 'camper van', v: 21, a: 3, o: .46, g: 6.4, s: .60, m: 2.3, t: .92, y: 5.4 }, fire: { n: 'fire engine', v: 27, a: 3.8, o: .40, g: 6.2, s: .56, m: 7, t: .42, y: 3.8, siren: 1, big: 1 }, tractor: { n: 'tractor', v: 10, a: 3.4, o: 1, g: 7.2, s: .80, m: 3.2, t: .36, y: 6, open: 1, big: 1 }
};
/** your own pickup has had some work done */
const OWN = { ...CARS.oldpick, v: 29, a: 5.4, o: .78, g: 7.6, m: 3, y: 6.2 };
const specs = r => r.truck ? OWN : CARS[r.c] || CARS.sedan;
export const carName = r => r.truck ? 'your pickup' : CARS[r.c]?.n || 'car';
/** how far the wheel in your hands is turned when the front wheels stand at st */
export const turned = st => sign(st) * (1 - Math.exp(-abs(st) * 9)) * 1.9;
const GRIP = { road: 1, gravel: .70, dirt: .68, grass: .62, wood: .55, mud: .42 }, BEDS = { crew: [1.35, 2.55, .82], oldpick: [1.26, 2.12, .78, .44, .42] }, BACK = /cargo|box|ambul|hearse/, POSTS = { pole: .2, hyd: .2, lamp: .16, signal: .18, tower: 2.6, hframe: .5 }, MINE = 14;

export default function createDrive(L) {
  const { app, ctx, g, men, T, S, W, block } = L, { THREE } = ctx, G = () => g.G, F = () => app.layers?.props?.fleet, V = () => new THREE.Vector3(), M4 = () => new THREE.Matrix4();
  const E = new THREE.Euler(0, 0, 0, 'YXZ'), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), P = V(), ONE = new THREE.Vector3(1, 1, 1), P0 = V(), loose = [], hot = new Map(); let clock = 0, slow = 0, cab = null, eyeOn = false;
  const right = h => [cos(h), sin(h)], riding = () => { const q = L.riding(); return q?.car ? q : null; }, snd = (n, x, z, o) => g.snd.play(n, { dist: hyp(x - S.x, z - S.z), ...o });

  // ------------------------------------------------------------------ the thing itself: one car out of the crowd, moved by hand
  function make(r) {
    const fl = F(); if (!fl) return null; const D = KIND[r.c] || KIND.sedan, it = fl.add({ k: r.c, x: r.x, y: 0, z: r.z, a: r.a, c: r.pc, age: .5, seed: .5, flat: r.ft, fl: r.fl, ng: r.ng }); it.al = r.ag; it.sd = max(1 / 64, r.sd || 0);
    const body = M4(), under = M4(), an = { seat: V(), gripL: V(), gripR: V(), pegL: V(), pegR: V(), rc: 0 };
    const o = {
      car: 1, k: r.c, D, it, r, y: 0, rec: null, tile: null,
      /** a point of the car in the world: x right, y up, z back, from the middle of the car on the ground */
      at: (x, y, z, v) => v.set(x, y, z).applyMatrix4(body), m: body,
      /** p, w = how the ground tilts it, bp, br, by = what the springs add to the body */
      set(q) { o.y = q.y; it.x = q.x; it.z = q.z; under.compose(P.set(q.x, q.y + .015, q.z), Q.setFromEuler(E.set(q.pitch || 0, -q.h, q.roll || 0)), ONE); body.compose(P.set(q.x, q.y + .015 + (q.by || 0), q.z), Q.setFromEuler(E.set((q.pitch || 0) + (q.bp || 0), -q.h, (q.roll || 0) + (q.br || 0))), ONE); it.mw = under; it.st = q.steer || 0; it.sp = q.spin || 0; fl.pose(it, body); return o; },
      setHP(v) { if (v < .6 && !it.ng) { r.ng = 1; fl.hurt(it, v < .35); } if (v < .35) r.fl |= 2; r.fl |= it.fl & 7; return o; }, setLight(on) { o.lit = on; return o; }, setOn() { return o; }, hit() { },
      flags: v => fl.flags(it, v), look(ng, dent) { if (ng) r.ng = 1; const b = fl.hurt(it, dent); r.fl |= it.fl & 7; return b; },
      get inner() { return fl.meta(r.c)?.inner || { dash: -1, y: .95, sx: .4, seats: [[-.1, .47, [-.4, .4]]] }; },
      /** where somebody sits, holds the wheel and has their feet. i = 0 the driver, 1 the seat next to them */
      seat(i, A = an) { const n = o.inner, [z, y, X] = n.seats[0], x = i ? (X.length > 1 ? n.sx : .42) : -n.sx, t = turned(it.st), c = cos(t) * .16, s = sin(t) * .16; o.at(x, min(y + .12, D[2] - (r.fl & 2 ? 1.10 : .985)), z + .06, A.seat); if (i) { o.at(x - .16, y + .32, z - .34, A.gripL); o.at(x + .16, y + .32, z - .34, A.gripR); } else { o.at(x - c, n.y - .02 + s, n.dash + .23, A.gripL); o.at(x + c, n.y - .02 - s, n.dash + .23, A.gripR); } const py = max(.16, y - .16); o.at(x - .11, py, n.dash + (i ? .16 : .04), A.pegL); o.at(x + .11, py, n.dash + (i ? .16 : .04), A.pegR); A.rc = D[2] < 1.6 ? 19 : 9; return A; },
      anchors: () => o.seat(0), dispose() { off(o); fl.remove(it); }
    }; return o;
  }
  /** standing still it is one of the parked cars again */
  function on(r, o) { const t = app.stream.tileAt(r.x, r.z); if (!t?.user || !t.group || o.rec && o.tile === t && t.user.cars?.includes(o.rec)) return; off(o); const c = o.rec = carBox({ x: r.x, y: o.y + .015, z: r.z, a: r.a, k: r.c, it: o.it, col: r.pc, ride: r, dead: r.fl & 1, low: r.fl & 1 }); (t.user.cars ||= []).push(c); t.user.mv = null; o.tile = t; }
  function off(o) { const c = o.rec; if (!c) return; const A = o.tile?.user?.cars, i = A ? A.indexOf(c) : -1; if (i >= 0) { A.splice(i, 1); o.tile.user.mv = null; } o.rec = null; }
  /** the ground under four wheels: height of the middle, pitch, roll */
  const lie = [0, 0, 0]; function ground(x, z, h, D, y0) { const s = sin(h), c = -cos(h), l = D[0] * .29, w = D[1] * .42, H = (u, v) => T.floor(x + s * u - c * v, z + c * u + s * v) ?? y0, a = H(l, w), b = H(l, -w), d = H(-l, w), e = H(-l, -w); lie[0] = (a + b + d + e) / 4; lie[1] = Math.atan2((a + b - d - e) / 2, l * 2); lie[2] = Math.atan2((a + d - b - e) / 2, w * 2); return lie; }
  /** put down where the entry says */
  function park(r, o) { const [y, p, w] = ground(r.x, r.z, r.a, o.D, T.floor(r.x, r.z) ?? 0); o.set({ x: r.x, y: y - (r.fl & 1 ? .13 : 0), z: r.z, h: r.a, pitch: clamp(p, -.4, .4), roll: clamp(w, -.4, .4), steer: r.st || 0 }); o.flags(0); if (!loose.some(q => q.r === r)) on(r, o); }
  function spawn(r) { const o = make(r); return o; }

  // ------------------------------------------------------------------ getting in
  const gapTo = (c, x, z) => { const s = sin(c.a), k = -cos(c.a), dx = x - c.x, dz = z - c.z; return hyp(max(0, abs(dx * s + dz * k) - c.hl), max(0, abs(dz * s - dx * k) - c.hw)); };
  /** the car you could get into from where you stand */
  function near(m = 1.3) { if (L.riding() || g.inside || !L.brk || S.mode !== 'walk') return null; let b = null, bd = m; for (const c of L.brk.carsNear(S.x, S.z, 7)) { if (c.sl || !c.it || abs(W.y - c.y) > 1) continue; const d = gapTo(c, S.x, S.z); if (d < bd) { bd = d; b = c; } } if (b && L.fp()) ahead(ctx, app, b.k, F()); return b; }
  const from = c => c.was || [c.x, c.z], idOf = c => c.ride?.at || from(c).map(r1);
  const dice = c => { const [x, z] = idOf(c); return g.hash(`car ${x} ${z}`) >>> 0; };
  /** how much is in the tank: always the same for the same car */
  const fuelOf = c => c.ride ? c.ride.fuel : G().vs ? 60 + dice(c) % 40 : dice(c) % 13 === 5 ? 0 : 14 + dice(c) % 66, condOf = c => c.ride?.truck ? c.ride.hp : clamp(round((L.brk.carLeft(c) || 1) * (100 - c.it.al * 2)), 15, 100);
  function adopt(c) {
    if (c.ride) { if (!G().vs) c.ride.own = 1; return c.ride; } const it = c.it, q = G(), at = from(c).map(r1), r = { k: 'car', c: c.k, x: r2(c.x), z: r2(c.z), a: r3(c.a), hp: condOf(c), fuel: fuelOf(c), pc: it.c.slice(0, 3).map(r3), ag: it.al, sd: it.sd, fl: it.fl & 7, ft: q.vs ? 0 : it.flat, ng: it.ng ? 1 : 0, st: it.st ? r2(it.st) : 0, at, own: 1 };
    if (q.vs || L.versus?.on) r.vid = `c${at[0]},${at[1]}`; L.brk.moved(c, at); (q.rides ||= []).push(r); trim(r); return r;
  }
  /** a town full of cars you left behind would slow everything down: the ones farthest away go first */
  function trim(keep) { const q = G(), A = q.rides.filter(r => r.k === 'car' && !r.truck && r !== keep && r !== L.riding()?.r), n = A.length - MINE; if (n <= 0) return; A.sort((a, b) => (b.fl & 1) - (a.fl & 1) || hyp(b.x - S.x, b.z - S.z) - hyp(a.x - S.x, a.z - S.z)); for (const r of A.slice(0, n)) { if (hyp(r.x - S.x, r.z - S.z) < 90) continue; L.parked.get(r)?.dispose(); L.parked.delete(r); q.rides.splice(q.rides.indexOf(r), 1); } }
  /** somebody came in a car and leaves it here: it stands there like any other, and you can take it */
  function bring(k, x, z, a) { if (!KIND[k]) k = 'crew'; const r = { k: 'car', c: k, x: r2(x), z: r2(z), a: r3(a), hp: 85, fuel: 25 + R() * 50 | 0, pc: carPaint(k, R()).slice(0, 3).map(r3), ag: 6 + R() * 5 | 0, sd: r3(R()), fl: 0, ft: 0, ng: 0, at: [r1(x), r1(z)], own: 0 }; (G().rides ||= []).push(r); trim(r); settle(r); return r; }
  function enter(c) {
    if (condOf(c) <= 0) return c.dead ? 0 : g.hud.toast(DEAD); if (fuelOf(c) <= 0) return g.hud.toast('The tank is empty. Find a gas can.'); if (c.dead) return; const r = adopt(c); let o = L.parked.get(r); if (!o) { o = make(r); if (!o) return; park(r, o); L.parked.set(r, o); } if (c.ride && L.brk.carLeft(c)) r.hp = clamp(round(L.brk.carLeft(c) * 100), 1, 100); snd('car_door', r.x, r.z); L.mount(r);
  }
  function offers(c) {
    const r = c.ride, own = r?.truck, n = own ? 'your pickup' : 'the ' + (CARS[c.k]?.n || 'car'), f = round(fuelOf(c)), flat = bits(r ? r.ft : G().vs ? 0 : c.it.flat), mend = { t: own ? 'Repair your pickup, 3 parts' : flat ? 'Fix the tires, 2 parts' : 'Repair, 2 parts', f: () => fix(c) }; if (own && r.hp <= 0) return [{ ...mend, main: 1 }];
    const O = [{ t: f > 0 ? `Drive ${n}, ${f}% gas` : G().bag.gas ? `Fill up ${n}` : `${n[0].toUpperCase() + n.slice(1)} is out of gas`, off: f <= 0 && !G().bag.gas, f: () => f > 0 ? enter(c) : fill(c), main: 1 }]; if (G().vs) return O;
    if (f > 0 && f < 60 && G().bag.gas) O.push({ t: 'Add gas', f: () => fill(c) }); if (flat || condOf(c) < (own ? 55 : 45)) O.push(mend); return O;
  }
  function fill(c) { if (!(G().bag.gas > 0)) return g.hud.toast('You need a gas can.'); if (fuelOf(c) > 95) return g.hud.toast('The tank is full.'); const r = adopt(c); settle(r); g.take({ gas: 1 }); r.fuel = min(100, r.fuel + 55); g.snd.play('water'); g.hud.toast(`Tank at ${round(r.fuel)}%.`); g.hud.refresh(); }
  function fix(c) {
    const own = c.ride?.truck, n = own ? 3 : 2; if (!g.has({ parts: n })) return g.hud.toast(`You need ${n} machine parts.`); const r = adopt(c); g.take({ parts: n }); r.hp = 100; r.ft = 0;
    if (own) { r.fl = r.ng = 0; L.parked.get(r)?.dispose(); L.parked.delete(r); } /* yours comes out of it with new glass and without a dent */ const o = settle(r); if (o) { o.it.flat = 0; L.brk.carSet(o.rec, 1); park(r, o); } g.snd.play('craft'); g.hud.toast(own ? 'Good as old.' : 'It runs, and it rolls.'); g.hud.refresh();
  }
  /** an entry that stands close by has a car to look at */
  function settle(r) { let o = L.parked.get(r); if (!o) { o = make(r); if (!o) return null; L.parked.set(r, o); park(r, o); } return o; }

  function board(q) {
    const { r, o } = q, D = KIND[r.c] || KIND.sedan, C = specs(r), wm = F()?.meta(r.c)?.wm || [], zf = wm.length ? -min(...wm.map(w => w[2])) : D[0] * .3, zb = wm.length ? max(...wm.map(w => w[2])) : D[0] * .3; off(o); const at = loose.findIndex(p => p.r === r); if (at >= 0) loose.splice(at, 1);
    Object.assign(q, { car: r.c, C, D, x: r.x, z: r.z, vx: 0, vz: 0, w: 0, hl: D[0] / 2, hw: D[1] / 2, L: zf + zb, b: zb, rad: F()?.meta(r.c)?.r || .33, by: 0, byv: 0, bp: 0, bpv: 0, br: 0, brv: 0, spin: 0, ax: 0, sf: 'road', gear: 0, on: 0, crank: 1.12, tries: !G().vs && !r.truck && r.ag > 9 && R() < .4 ? 1 : 0, hist: 0, free: 0, slip: 0, sm: 0, ns: 0, pane: 70, look: 0 });
    Object.defineProperty(q, 'v', { configurable: true, enumerable: true, get: () => q.vx * sin(q.h) - q.vz * cos(q.h), set: v => { const s = sin(q.h), c = -cos(q.h), l = q.vx * -c + q.vz * s; q.vx = s * v - c * l; q.vz = c * v + s * l; } });
    const [y, p, w] = ground(q.x, q.z, q.h, D, q.y); q.y = y; q.pit = p; q.rol = w; q.st = -(r.st || 0); o.set({ x: q.x, y, z: q.z, h: q.h, pitch: p, roll: w, steer: r.st || 0, spin: 0 }); L.moves.reset?.(); W.p = L.fp() ? p - .05 : -.14;
    if (!(G().spk ||= {}).drive) { G().spk.drive = 1; g.later(1.6, () => g.hud.toast('Stick up is gas, down is brake and reverse. Drift is the hand brake.')); } else if (bits(r.ft)) g.hud.toast('A tire is flat. It drives, but it does not like it.');
  }
  /** you let go of the wheel. A car that still rolls goes on without you */
  function leave(q) { const { r, o } = q; g.snd.loop('car', false); g.snd.loop('road', false); g.snd.loop('skid', false); g.snd.loop('flat', false); if (!r.siren) g.snd.loop('siren', false); cabOff(); r.hp = round(r.hp); r.st = r2(-q.st); q.siren = 0; q.gone = 1; if (hyp(q.vx, q.vz) > 1.6 || q.burn > 0) loose.push(q); void o; seats(q); }
  /** where you stand when you get out: the driver's side first */
  function exits(q) { const a = q.hw + .5, b = q.hl + .6; return [[-a, .2], [a, .2], [-a - .5, .2], [a + .5, .2], [-a, 1.4], [a, 1.4], [0, -b], [0, b]]; }

  // ------------------------------------------------------------------ driving
  function move(dt, [jx, jy]) {
    const q = L.riding(); if (!q) return false; const k = T.input.keys; if (g.halt || g.dead) jx = jy = 0; else { if (k.has('ArrowLeft')) jx = -1; if (k.has('ArrowRight')) jx = 1; } { const d = hyp(W.x - q.x, W.z - q.z); if (d > .02) { q.x = W.x; q.z = W.z; q.vx *= .2; q.vz *= .2; if (d > 4) { q.vx = q.vz = q.w = 0; q.h = W.h; } } }
    q.hb = !g.halt && L.moves.brake; const h0 = q.h, p0 = q.pit + q.bp; run(q, dt, jx, jy, true); if (L.riding() !== q) return true; const fp = L.fp(), av = abs(q.v), pit = q.pit + q.bp;
    // looking: from the seat the view turns with the car. From behind it swings in after a moment
    if (fp) { W.h = wrap(W.h + wrap(q.h - h0)); W.p += pit - p0; } q.free = T.dragging ? fp ? 1.1 : 1.4 : q.free - dt; q.back = q.v < -1.5 ? (q.back || 0) + dt : 0;
    if (q.free <= 0 && (av > .5 || q.w * q.w > .01)) { const want = fp ? q.h + q.st * .16 : q.h, m = clamp(av * .5, .8, 3.4) * dt; T.look.ty += clamp(wrap(want - W.h - T.look.ty), -m, m); W.p = damp(W.p, fp ? pit - .055 : -.17 + pit * .5, fp ? 3 : 1.8, dt); }
    S.x = W.x = q.x; S.z = W.z = q.z; W.y = q.y; S.y = q.y + (fp && cab ? cab.eye[1] : 1.45); S.speed = av; S.baseHeading = W.h; S.basePitch = W.p; S.surface = q.sf === 'road' ? 0 : 2; W.vx = W.vz = 0; return true;
  }

  const solidAt = (x, z) => block(x, z, .13);
  /** away from the wall at this point */
  function out(px, pz, x, z) { let nx = 0, nz = 0; for (let i = 0; i < 8; i++) { const a = i * .7854, dx = sin(a), dz = cos(a); if (!solidAt(px + dx * .36, pz + dz * .36)) { nx += dx; nz += dz; } } let l = hyp(nx, nz); if (l < .5) { nx = x - px; nz = z - pz; l = hyp(nx, nz) || 1; } N[0] = nx / l; N[1] = nz / l; }
  const N = [0, 0], PT = [[1, 1], [1, -1], [1.02, 0], [-1, 1], [-1, -1], [-1.02, 0], [.42, 1.04], [.42, -1.04], [-.42, 1.04], [-.42, -1.04]];
  /** the car touches something at px, pz. n points away from it, k = how much of the blow stays with you. Gives how hard it was */
  function hit(q, px, pz, nx, nz, k = 1, grip = .3) { const dx = px - q.x, dz = pz - q.z, vn = (q.vx - q.w * dz) * nx + (q.vz + q.w * dx) * nz; if (vn >= 0) return 0; const a = dx * nz - dz * nx, I = q.L * q.L * .42, J = -1.16 * vn / (1 + a * a / I) * k; q.vx += J * nx; q.vz += J * nz; q.w += clamp(a * J / I, -2.2, 2.2); const tx = -nz, tz = nx, vt = q.vx * tx + q.vz * tz, f = clamp(vt, -J * grip, J * grip); q.vx -= f * tx; q.vz -= f * tz; return -vn * k; }

  function run(q, dt, jx, jy, mine) {
    const { C, r, D } = q, sf = q.sf = mine ? L.surf() : q.sf, snow = ctx.season === 'winter' ? .6 : 1, nf = bits(r.ft), offr = sf !== 'road', grip = C.g * GRIP[sf] * snow * (1 - .07 * nf), go = q.on && r.fuel > 0 && r.hp > 0, wade = T.wet(q.x, q.z);
    const top = C.v * (sf === 'road' ? 1 : sf === 'gravel' || sf === 'dirt' ? .5 + .5 * C.o : sf === 'wood' ? C.o * .8 : sf === 'mud' ? C.o * .6 : C.o) * (1 - min(.5, .14 * nf)) * (r.hp < 30 ? .72 : 1) * (wade > .25 ? .5 : 1), rev = min(7.5, C.v * .4);
    if (mine && !q.on && !(q.burn > 0) && r.fuel > 0 && r.hp > 0 && (q.crank -= dt) <= 0) { if (q.tries-- > 0) { q.crank = 1.9; g.snd.play('engine_crank'); g.later(.55, () => riding() === q && g.snd.play('engine_start', { rate: .96 })); if (R() < .6) g.hud.toast('Come on. Come on.'); } else { q.on = 1; if (r.ag > 11) for (let i = 0; i < 4; i++) { q.o.at(.4, .35, q.hl, P0); L.brk.fx.smoke(P0.x, P0.y, P0.z, .7, { t: 1.8 }); } } }
    // what is around, once per frame
    const sp0 = hyp(q.vx, q.vz), still = sp0 < .02 && abs(jy) < .06 && abs(q.w) < .01, rocks = [], others = [];
    if (!still) { const rr = q.hl + 1 + sp0 * dt; for (const t of L.brk.treesNear(q.x, q.z, rr)) if (t.h >= 3 && t.k !== 6) rocks.push(t.x, t.z, t.r); for (const b of L.brk.near(q.x, q.z, rr)) if (POSTS[b.k]) rocks.push(b.x, b.z, POSTS[b.k]); for (const c of L.brk.carsNear(q.x, q.z, q.hl + 5.2 + sp0 * dt)) if (c !== q.o.rec) others.push(c); const nc = L.versus?.on && L.versus.car; if (nc && hyp(nc.x - q.x, nc.z - q.z) < 12) others.push(nc); if (mine && sp0 > 1.6) bump(q, sp0); }
    let hard = 0, hx = 0, hz = 0, thrE = 0; const n = clamp(Math.ceil((sp0 * dt + .02) / .4), 1, 14), e = dt / n;
    for (let i = 0; i < n; i++) {
      const s = sin(q.h), c = -cos(q.h); let vf = q.vx * s + q.vz * c, vl = q.vx * -c + q.vz * s; const av = abs(vf), air = q.air > .12;
      // the wheel in your hands: less lock the faster you go
      const lim = min(C.s, Math.atan((q.hb ? 2.7 : 1.4) * grip * q.L / max(av, 3) ** 2)), pull = nf ? ((r.ft & 2 ? 1 : 0) - (r.ft & 1 ? 1 : 0)) * .035 : 0; q.st = damp(q.st, sign(jx) * abs(jx) ** 1.35 * lim + pull, C.y * .95, e);
      if (!air) {
        let ax; const eng = go && !(q.hb && av < 1); if (jy > .06 && vf > -.4) { ax = eng ? C.a * jy * max(0, 1 - vf / (top * max(.35, jy))) * (.55 + .45 * min(1, GRIP[sf] * snow + .2)) : 0; thrE = eng ? jy : 0; } else if (jy > .06) ax = 11 * jy * GRIP[sf]; else if (jy < -.1 && vf > .4) { ax = -11.5 * -jy * min(1, GRIP[sf] * snow + .12); q.brk = .12; } else if (jy < -.1) { ax = eng ? 4.6 * jy * max(0, 1 + vf / (rev * max(.4, -jy))) : 0; thrE = eng ? -jy * .6 : 0; } else ax = -sign(vf) * min(av / e, .8 + av * .05 + (offr ? 1.1 : 0));
        if (q.hb) { ax -= sign(vf) * min(av / e, 3.6 * GRIP[sf]); } if (vf > top) ax = min(ax, -(vf - top) * 1.5 - .5); if (wade > .3) ax -= vf * 1.4; ax -= sin(q.pit) * 5.6; if (still && abs(q.pit) < .22) ax = 0; if (!q.on && !mine) ax -= sign(vf) * min(av / e, 1.1);
        const nv = vf + ax * e; vf = jy > -.1 && jy < .06 && sign(nv) !== sign(vf) && abs(q.pit) < .2 ? 0 : nv; q.ax = damp(q.ax, ax, 10, e);
        // turning: what the front wheels ask for, as far as the tires hold. The back axle follows, unless the hand brake or too much gas breaks it loose
        const want = vf * Math.tan(q.st) / q.L, cap = grip * (q.hb ? 1.7 : 1.05) / max(abs(vf), 2.2); q.w = damp(q.w, clamp(want, -cap, cap), q.hb ? 4.5 : C.y * .8, e);
        const spin = (C.p || 0) * (thrE > .85 && vf < 17 ? thrE : 0), hold = grip * (q.hb ? .40 : 1.25 - .55 * spin), sl = vl - q.w * q.b / (1 + av * .07); vl -= clamp(sl * min(1, 13 * e), -hold * e, hold * e); q.slip = Math.atan2(sl, max(2.5, abs(vf)));
        q.vx = s * vf - c * vl; q.vz = c * vf + s * vl;
      } else q.w *= Math.exp(-.6 * e);
      q.h = wrap(q.h + q.w * e); q.spin = (q.spin + (q.hb && !air ? .15 : 1) * vf * e / q.rad) % TAU; if (still) break;
      // step by step into whatever is there
      const nx = q.x + q.vx * e, nz = q.z + q.vz * e, S1 = sin(q.h), C1 = -cos(q.h); let any = 0; const lx = q.hl - .10, wx = q.hw - .09;
      for (const [u0, v0] of PT) { const u = u0 * lx, v = v0 * wx, px = nx + S1 * u - C1 * v, pz = nz + C1 * u + S1 * v; let b = solidAt(px, pz); if (!b && u0 !== 0 && abs(v0) <= 1 && (g.fence(q.x, q.z, px, pz) || L.moves.rampWall(px - S1 * sign(u0) * .6, pz - C1 * sign(u0) * .6, px, pz))) { b = 1; N[0] = -S1 * sign(u0); N[1] = -C1 * sign(u0); } else if (b) out(px, pz, nx, nz); if (!b) continue; const f = hit(q, px, pz, N[0], N[1]); any = 1; if (f > hard) { hard = f; hx = px; hz = pz; } q.x += N[0] * .012; q.z += N[1] * .012; }
      for (let j = 0; j < rocks.length; j += 3) { const dx = rocks[j] - nx, dz = rocks[j + 1] - nz, rr = rocks[j + 2], u = dx * S1 + dz * C1, v = dx * -C1 + dz * S1, cu = clamp(u, -q.hl, q.hl), cv = clamp(v, -q.hw, q.hw); let du = cu - u, dv = cv - v, d = hyp(du, dv); if (d >= rr) continue; if (d < 1e-3) { if (q.hl - abs(u) < q.hw - abs(v)) { du = -sign(u); dv = 0; } else { du = 0; dv = -sign(v); } d = 1; } du /= d; dv /= d; const ax = S1 * du - C1 * dv, az = C1 * du + S1 * dv, px = nx + S1 * cu - C1 * cv, pz = nz + C1 * cu + S1 * cv, f = hit(q, px, pz, ax, az); any = 1; q.x += ax * .02; q.z += az * .02; if (f > hard) { hard = f; hx = px; hz = pz; } }
      for (const o of others) { if (o.dead && !o.it || abs((o.y ?? q.y) - q.y) > 1.8) continue; const f = boxes(q, nx, nz, S1, C1, o, e); if (f) { any = 1; if (f > hard) { hard = f; hx = o.px; hz = o.pz; } } }
      if (wade <= 1.15 && T.wet(nx + S1 * q.hl * .6 * sign(vf || 1), nz + C1 * q.hl * .6 * sign(vf || 1)) > 1.15) { const f = Math.exp(-9 * e); q.vx *= f; q.vz *= f; any = abs(vf) > .6 ? 0 : 1; if (any) q.vx = q.vz = 0; }
      if (any) { q.x += q.vx * e * .9; q.z += q.vz * e * .9; } else { q.x = nx; q.z = nz; }
    }
    // wedged into something that was not there a moment ago (a house that loaded late): back to where there was room
    if (mine && (q.chk = (q.chk || 0) - dt) <= 0) { q.chk = .5; const s = sin(q.h), c = -cos(q.h); let k = solidAt(q.x, q.z) ? 3 : 0; for (const [u, v] of PT) if (solidAt(q.x + s * u * (q.hl - .25) - c * v * (q.hw - .22), q.z + c * u * (q.hl - .25) + s * v * (q.hw - .22))) k++; if (!k) { q.ok2 = q.ok1; q.ok1 = [q.x, q.z, q.h]; q.jam = 0; } else if (k > 2 && (q.jam = (q.jam || 0) + 1) > 4 && q.ok2) { [q.x, q.z, q.h] = q.ok2; q.vx = q.vz = q.w = q.jam = 0; } }
    // up and down
    const [gy, tp, tr] = ground(q.x, q.z, q.h, D, q.y), av = abs(q.v); if (q.air) { q.vy -= 9.8 * dt; q.y += q.vy * dt; q.air = max(.01, q.y - gy); if (q.y <= gy) { const f = -q.vy; q.y = gy; q.air = 0; q.byv -= min(2.2, f * .30); if (f > 3.4) { g.snd.play('hit_metal', { vol: .5, rate: .6 }); if (mine) { g.shake(min(1.2, f * .09)); g.buzz(30); } L.brk.fx.dust(q.x, gy + .1, q.z, 1.2, 4); if (f > 8) hurt(q, (f - 7) * 3.2, q.x, q.z, mine); } q.vy = 0; } }
    else { const vg = clamp((gy - q.y) / max(dt, .008), -11, 9); if (av > 8 && gy < q.y - .03 && vg < q.vy - 9.8 * dt * 1.7 && q.vy > .9) { q.air = .01; q.vy -= 9.8 * dt; q.y += q.vy * dt; } else { q.vy = damp(q.vy, vg, 13, dt); q.y = abs(gy - q.y) > 2.5 ? gy : damp(q.y, gy, 24, dt); if (q.y < gy - .08) q.y = gy - .08; } }
    q.pit = damp(q.pit, q.air ? clamp(q.vy * .03, -.25, .2) : clamp(tp, -.6, .6), q.air ? 2 : 13, dt); q.rol = damp(q.rol, q.air ? 0 : clamp(tr, -.5, .5), q.air ? 1 : 13, dt);
    // the body on its springs: nose up under gas, down under the brakes, out of the bend, and a little of every bump
    { const soft = C.g > 9 ? .65 : C.m > 3.5 ? 1.25 : 1, lat = clamp(q.w * q.v, -11, 11), sh = abs(q.v) * (offr ? .010 : .0016) + (nf ? .02 : 0), ph = q.dist = (q.dist || 0) + av * dt; const f = (x, v, to, k, c) => v + ((to - x) * k - v * c) * dt; const d2 = min(dt, .034); void d2; q.bpv = f(q.bp, q.bpv, clamp(q.ax, -12, 9) * .0052 * soft, 90, 9); q.bp = clamp(q.bp + q.bpv * dt, -.1, .1); q.brv = f(q.br, q.brv, -lat * .0068 * soft, 80, 8); q.br = clamp(q.br + q.brv * dt, -.12, .12); q.byv = f(q.by, q.byv, (sin(ph * 2.3) + sin(ph * 5.1 + 1)) * min(.018, sh * .12), 120, 10); q.by = clamp(q.by + q.byv * dt, -.14, .08); if (q.on && av < 1) q.br += sin(clock * 61) * .0006; }
    // damage from whatever it was
    q.scr -= dt; if (hard > 2.6) { const f = min(hard, 34); hurt(q, (f - 2.4) ** 1.24 * 1.75 / (C.m > 5 ? 2.2 : C.m > 2.9 ? 1.35 : 1), hx, hz, mine, f); } else if (hard > .7 && !(q.scr > 0)) { q.scr = .3; g.snd.play('hit_metal', { vol: .3, rate: .8, dist: mine ? 0 : hyp(q.x - S.x, q.z - S.z) }); L.brk.fx.sparks(hx, q.y + .5, hz, 3, L.brk.fx.colors.EMBER, 2.4); }
    people(q, dt, mine); sweep(q, dt); r.fuel = max(0, r.fuel - (av / (C.m > 3 ? 190 : 300) + (q.on ? .004 : 0)) * dt); if (!r.fuel && !q.dry) { q.dry = 1; q.on = 0; if (mine) g.hud.toast('Out of gas.'); } if (r.hp <= 0 && !(q.burn > 0)) r.truck ? quit(q, mine) : ignite(q, mine);
    show(q, dt, mine, thrE, top, n); if (q.burn > 0) flames(q, dt, mine);
  }
  /** two boxes: my corners in the other car, and its corners in mine */
  function boxes(q, nx, nz, s, c, o, e) {
    const so = sin(o.a), co = -cos(o.a), M = q.C.m, m = o.fixed ? 60 : L.brk.heft(o) * 2, k = m / (M + m); let best = 0; const touch = (px, pz, ax, az) => { const f = hit(q, px, pz, ax, az, k, .15); q.x += ax * .012; q.z += az * .012; if (f > best) { best = f; o.px = px; o.pz = pz; o.nx = ax; o.nz = az; } return f; };
    for (const [u0, v0] of [[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0]]) { const px = nx + s * u0 * q.hl - c * v0 * q.hw, pz = nz + c * u0 * q.hl + s * v0 * q.hw, dx = px - o.x, dz = pz - o.z, u = dx * so + dz * co, v = dx * -co + dz * so, iu = o.hl - abs(u), iv = o.hw - abs(v); if (iu <= 0 || iv <= 0) continue; iu < iv ? touch(px, pz, so * sign(u), co * sign(u)) : touch(px, pz, -co * sign(v), so * sign(v)); }
    for (const [u0, v0] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const px = o.x + so * u0 * o.hl - co * v0 * o.hw, pz = o.z + co * u0 * o.hl + so * v0 * o.hw, dx = px - nx, dz = pz - nz, u = dx * s + dz * c, v = dx * -c + dz * s, iu = q.hl - abs(u), iv = q.hw - abs(v); if (iu <= 0 || iv <= 0) continue; iu < iv ? touch(px, pz, -s * sign(u), -c * sign(u)) : touch(px, pz, c * sign(v), -s * sign(v)); }
    if (best && !o.fixed && o.it && !o.dead) { const J = best * M / m * 1.1; if (best > 1.5 || !o.sl) L.brk.shove(o, -o.nx * J * L.brk.heft(o), -o.nz * J * L.brk.heft(o)); if (best > 3) L.brk.hurtCar(o, (best - 2) * M * 3.4); } return best;
  }
  /** mailboxes, signs, fences, bins, thin trees: the bumper takes them with it */
  function bump(q, sp) { const v = q.v, d = sign(v) || 1, s = sin(q.h) * d, c = -cos(q.h) * d, k = L.brk.ram(q.x + s * (q.hl - .9), q.z + c * (q.hl - .9), q.h, v, q.hw, q.C.m, 1); if (k < 1) { q.vx *= k; q.vz *= k; if (k < .85) hurt(q, sp * (1 - k) * 1.6, q.x + s * q.hl, q.z + c * q.hl, true, 3); } }

  // ------------------------------------------------------------------ what it does to others, and they to it
  function people(q, dt, mine) {
    const v = q.v, av = abs(v), d = sign(v) || 1, s = sin(q.h), c = -cos(q.h), C = q.C; q.th = (q.th || 0) - dt; if (av < 1.2) return; const lim = q.hl + .35 + av * dt, wd = q.hw + .24;
    for (const z of g.zs) { if (z.st === 'dead' || z.inn || (z.air || 0) > 2) continue; const dx = z.x - q.x, dz = z.z - q.z, u = (dx * s + dz * c) * d, w = dx * -c + dz * s; if (u < -q.hl || u > lim || abs(w) > wd) continue; const big = z.kind === 'brute' || z.boss; if (av < 3.2) { const k = (wd - abs(w)) * (sign(w) || 1); z.x += -c * k * .5; z.z += s * k * .5; continue; } if (z.runT > clock) continue; z.runT = clock + .5; const side = sign(w || R() - .5) * .5; g.damage(z, (30 + av * 11) * (C.m > 3 ? 1.6 : 1), false, (s * d - c * side) * 1.7, (c * d + s * side) * 1.7, true); const f = big ? .72 : clamp(1 - .16 / C.m, .8, .99); q.vx *= f; q.vz *= f; q.r.hp = max(0, q.r.hp - (big ? 9 : .7) / max(1, C.m * .5)); q.byv += .25; if (mine) { q.o.setHP(q.r.hp / 100); g.shake(big ? .6 : .28); g.buzz(big ? 50 : 22); cab?.splat(w / q.hw); } snd('hit_blunt', q.x, q.z, { rate: .85 }); }
    for (const b of L.beasts) { if (b.st === 'dead' || (b.up || 0) > 1) continue; const dx = b.x - q.x, dz = b.z - q.z, u = (dx * s + dz * c) * d, w = dx * -c + dz * s; if (av < 4 || u < 0 || u > lim || abs(w) > wd) continue; const k = b.w?.hp || 40; g.damage(b, 20 + av * 9, false, s * d, c * d, true); q.vx *= clamp(1 - k / 900 / C.m, .8, 1); q.vz *= clamp(1 - k / 900 / C.m, .8, 1); if (b.st === 'dead') b.meat = b.w?.meat || 0; q.r.hp = max(0, q.r.hp - k * .05); if (mine) { q.o.setHP(q.r.hp / 100); g.shake(.5); cab?.splat(w / q.hw); } snd('hit_blunt', q.x, q.z); }
    if (av > 4 && !q.air) { const k = L.crime.ram(q.x, q.z, s * d, c * d, av, q.hw, q.hl + .3 + av * dt, 1); q.vx *= k; q.vz *= k; }
  }
  /** nobody stands in the middle of your car: whoever was hit flies off to the side or goes under it, whoever is still up gets shoved out of the way */
  function sweep(q, dt) {
    const s = sin(q.h), c = -cos(q.h), hl = q.hl + .12, hw = q.hw + .10; for (const A of [g.zs, men, L.beasts]) for (const z of A) {
      if (z.inn || z.rd || z.net || z.mate || z.thing || (z.air || 0) > 2) continue; const dx = z.x - q.x, dz = z.z - q.z, u = dx * s + dz * c, w = dx * -c + dz * s; if (abs(u) > hl || abs(w) > hw || !z.under && abs((z.y ?? q.y) - q.y) > 1.8) { if (z.under) { z.under = 0; z.y = T.floor(z.x, z.z) ?? q.y; } continue; }
      if (z.st === 'dead') { if (z.off == null) z.off = abs(w) > q.hw * .34 ? sign(w) : 0; if (z.off) { const m = clamp(z.off * (hw + .3) - w, -13 * dt, 13 * dt); z.x -= c * m; z.z += s * m; } else { z.under = 1; z.y = q.y - 1.8; } }
      else { const du = hl + .04 - abs(u), dw = hw + .04 - abs(w); if (du < dw) { z.x += s * sign(u) * du; z.z += c * sign(u) * du; } else { z.x -= c * sign(w) * dw; z.z += s * sign(w) * dw; } }
    }
  }
  /** n points of damage to the car. f = how hard the blow was, 0 when it was no blow */
  function hurt(q, n, x, z, mine, f = 0) {
    const r = q.r; if (!(n > 0) || q.burn > 0 && !f) return; r.hp = max(0, r.hp - n); const o = q.o, d = mine ? 0 : hyp(q.x - S.x, q.z - S.z);
    if (f > 2.6) { g.snd.play(f > 6.5 ? 'crash' : 'hit_metal', { vol: clamp(f / 14, .35, 1), dist: d, rate: q.C.big ? .8 : 1 }); L.brk.fx.sparks(x, q.y + .55, z, 5 + f | 0, L.brk.fx.colors.EMBER, 3 + f * .2); g.noise(x, z, 30 + f * 4); if (mine) { g.shake(clamp(f * .075, .2, 1.5)); g.buzz(clamp(f * 7, 25, 130) | 0); } q.bpv += clamp(f * .03, 0, .5); if (f > 7) { const c = r.pc; L.brk.fx.spray(x, q.y + .6, z, 6 + f * .5 | 0, 2, [new THREE.Color().setRGB(c[0], c[1], c[2]), '#6b7174', '#8b9194'], { s: .7, v: 4, up: 3 }); } }
    if (f > 9 && !(r.fl & 2) || r.hp < 35 && !(r.fl & 2)) o.look(0, 1); if ((f > 12 || r.hp < 45) && !r.ng) smashGlass(q, d); o.setHP(r.hp / 100); if (mine) { cab?.crack(clamp(1 - r.hp / 100, 0, 1), f); if (f > 9.5) { const h = (f - 9) * 2.5 * (q.C.m > 3 ? .7 : 1); g.hurt(h); } g.hud.vitals(); }
  }
  function smashGlass(q, d = 0) { if (q.r.ng) return; q.r.ng = 1; q.o.look(1, 0); g.snd.play('glass', { dist: d }); L.brk.fx.spray(q.x, q.y + q.D[2] * .8, q.z, 16, 2, ['#cfe3e6', '#a9c4c8', '#e9f3f4'], { s: .55, v: 3.4, up: 2.4, spread: 5 }); }
  /** something went off near it */
  function blast(x, y, z, pow, R0) { const A = riding() ? [riding(), ...loose] : loose; for (const q of [...A]) { if (abs(q.y - y) > 5) continue; const s = sin(q.h), c = -cos(q.h), dx = q.x - x, dz = q.z - z, d = hyp(max(0, abs(dx * s + dz * c) - q.hl), max(0, abs(dx * -c + dz * s) - q.hw)), r = R0 * .85; if (d > r) continue; const k = (1 - d / r) * pow, l = hyp(dx, dz) || 1, m = 1 / max(1, q.C.m * .5); q.vx += dx / l * 7 * k * m; q.vz += dz / l * 7 * k * m; q.w += (R() - .5) * 2.4 * k * m; q.byv += 1.2 * k * m; hurt(q, 78 * k * (q.C.m > 3 ? .7 : 1), x, z, q === riding(), k > .5 ? 11 : 3); if (k > .45) smashGlass(q); } }
  /** claws, teeth and bullets against the car you sit in: what is left of it for you */
  function shield(d, z) { const q = riding(); if (!q || !z) return q && !z ? d * .7 : d; if (q.C.open) return d * .85; const r = q.r, man = !!z.man; if (!man && (q.pn = (q.pn || 0)) < clock) { q.pn = clock + .25; g.snd.play('hit_metal', { vol: .5, rate: .7 + R() * .2 }); q.brv += (R() - .5) * .3; g.shake(.12); } hurt(q, d * (man ? .3 : .16), q.x, q.z, true); if (!r.ng) { q.pane -= d * (man ? 1.6 : 1); if (man && R() < .3) cab?.crack(1 - r.hp / 100, 6); if (q.pane <= 0) { smashGlass(q); g.hud.toast('The windows are gone. Drive.'); } return man ? d * .45 : 0; } return d * (man ? .6 : .5); }
  /** is this spot inside the car you drive, or one that still rolls */
  function solid(x, z, rr) { const t = (q, x, z) => { const s = sin(q.h), c = -cos(q.h), dx = x - q.x, dz = z - q.z; return abs(dx * s + dz * c) < q.hl + rr * .6 && abs(dx * -c + dz * s) < q.hw + rr * .6; }, q = riding(); return !!q && t(q, x, z) || loose.some(q => t(q, x, z)); }
  /** how far somebody at x, z is from your door handle. 99 when you are not in a car */
  function gap(x, z) { const q = riding(); if (!q) return 99; const s = sin(q.h), c = -cos(q.h), dx = x - q.x, dz = z - q.z; return hyp(max(0, abs(dx * s + dz * c) - q.hl), max(0, abs(dx * -c + dz * s) - q.hw)); }

  // ------------------------------------------------------------------ smoke, fire and the end of it
  const DEAD = 'The engine is dead. Repair it with 3 machine parts.';
  /** your own pickup does not burn: the engine quits, and it rolls to a stop */
  function quit(q, mine) { if (q.quit) return; q.quit = 1; q.on = 0; q.o.at(0, q.D[3], -q.hl * .6, P0); for (let i = 0; i < 7; i++) L.brk.fx.smoke(P0.x, P0.y + i * .1, P0.z, 1.3, { t: 3 }); if (mine) { g.snd.loop('car', false); g.snd.play('hit_metal', { rate: .5 }); g.hud.toast(DEAD); g.hud.refresh(); } }
  function ignite(q, mine) { q.on = 0; q.burn = 5.2; q.r.hp = 0; if (mine) { g.hud.toast('The engine is on fire. Get out!'); g.snd.loop('car', false); } g.snd.loop('fire', true, .6); snd('whoosh', q.x, q.z); }
  function flames(q, dt, mine) { q.burn -= dt; q.o.at(0, q.D[3] * .92, -q.hl * .62, P0); if ((q.ft = (q.ft || 0) - dt) <= 0) { q.ft = .06; const k = 1.35 - q.burn / 6; L.brk.fx.flame(P0.x, P0.y - .1, P0.z, .5 + k * .5, .8 + k * .5); if (R() < .4) L.brk.fx.smoke(P0.x, P0.y + .7, P0.z, .9 + k); } if (q.burn > 0) return; q.burn = 0; q.done = 1; const { r, o } = q; if (mine && L.riding() === q) { q.vx *= .3; q.vz *= .3; L.dismount(); g.hurt(26); } const i = loose.indexOf(q); if (i >= 0) { loose.splice(i, 1); r.x = r2(q.x); r.z = r2(q.z); r.a = r3(q.h); } tellAt(r); burnt(r, o); }
  /** it goes up, and only the shell is left */
  function burnt(r, o) { off(o); on(r, o); g.snd.loop('fire', g.fires.length > 0, .6); if (o.rec) L.brk.killCar(o.rec); else { r.fl |= 3; r.ng = 1; r.hp = 0; } }
  const burning = r => loose.some(q => q.r === r && q.burn > 0);

  // ------------------------------------------------------------------ how it looks and sounds
  const NM = ctx.quality > 0 ? 260 : 90; let marks = null, mi = 0;
  function mark(x, y, z, h, len, w) {
    if (!marks) { const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), born = new THREE.InstancedBufferAttribute(new Float32Array(NM).fill(-99), 1); geo.setAttribute('aT', born); marks = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -7, uniforms: { uT: { value: 0 } }, vertexShader: 'attribute float aT; uniform float uT; varying vec2 v; varying float k; void main(){ v=position.xz*2.; k=(1.-smoothstep(22.,40.,uT-aT)); gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 v; varying float k; void main(){ float e=1.-smoothstep(.55,1.,abs(v.x)); gl_FragColor=vec4(.012,.011,.010,.62*k*e); }' }), NM); marks.frustumCulled = false; marks.renderOrder = -8; marks.name = 'tiremarks'; marks.born = born; for (let i = 0; i < NM; i++) marks.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0)); ctx.scene.add(marks); }
    const i = mi++ % NM; marks.setMatrixAt(i, new THREE.Matrix4().compose(P.set(x, y + .02, z), Q.setFromEuler(E.set(0, -h, 0)), new THREE.Vector3(w, 1, len))); marks.instanceMatrix.needsUpdate = true; marks.born.array[i] = clock; marks.born.needsUpdate = true;
  }
  const LT = [.17, .33, .53, .77, 1.08];
  function show(q, dt, mine, th, top) {
    const { C, r, o } = q, av = abs(q.v), fp = mine && L.fp(), night = ctx.u.uNight.value > .32; q.brk -= dt;
    o.set({ x: q.x, y: q.y, z: q.z, h: q.h, pitch: q.pit, roll: q.rol, bp: q.bp, br: q.br, by: q.by, steer: -q.st, spin: q.spin }); o.flags((night && q.on ? 8 : 0) | (q.brk > 0 || q.hb && av > .5 ? 16 : 0) | (q.siren ? 32 : 0) | (fp && cab?.ready ? 64 : 0));
    // rubber on the road, dust off it
    const sl = abs(q.slip), skid = !q.air && av > 3 && (sl > .11 || q.hb && av > 5) ? clamp(sl * 3.2 + (q.hb ? .25 : 0), .2, 1) : 0; q.skid = skid; if (skid && q.sf === 'road') { const K = q.mk ||= [null, null]; for (let i = 0; i < 2; i++) { o.at((i ? 1 : -1) * (q.hw - .16), 0, q.b, P0); const m = K[i], dx = m ? P0.x - m[0] : 0, dz = m ? P0.z - m[1] : 0, l = hyp(dx, dz); if (m && l < .4) continue; if (m && l < 4) { const x = (P0.x + m[0]) / 2, z = (P0.z + m[1]) / 2; mark(x, T.floor(x, z) ?? q.y, z, Math.atan2(dx, -dz), l + .06, .2); } K[i] = [P0.x, P0.z]; } } else q.mk = null;
    if ((q.sm -= dt) <= 0) { q.sm = .07; const fx = L.brk.fx; if (skid > .35 && q.sf === 'road') { o.at((R() < .5 ? -1 : 1) * (q.hw - .2), .1, q.b, P0); fx.puff(P0.x, P0.y + .1, P0.z, { c: [.62, .62, .62], vx: -q.vx * .05, vz: -q.vz * .05, vy: .5, r0: .3, r1: 1.5, t: 1.1, a: .4 * skid }); } else if (q.sf !== 'road' && av > 4 && R() < av / 22) { o.at((R() < .5 ? -1 : 1) * (q.hw - .2), .1, q.b + .3, P0); fx.dust(P0.x, P0.y, P0.z, .7, 1); } if (r.hp < 32 && R() < .7 - r.hp * .012 && !(q.burn > 0)) { o.at(0, q.D[3], -q.hl * .6, P0); fx.smoke(P0.x, P0.y, P0.z, .7 + (32 - r.hp) * .02, { vx: q.vx * .5, vz: q.vz * .5 }); } if (T.wet(q.x, q.z) > .2 && av > 2) { o.at((R() < .5 ? -1 : 1) * q.hw, .1, -q.hl * .5, P0); fx.splash(P0.x, P0.y, P0.z, clamp(av * .08, .3, 1.4)); } }
    if (!mine) return; q.hist += dt; if (q.hist > .09) {
      q.hist = 0; const f = av / C.v; let i = 0; while (i < 4 && f > LT[i]) i++; if (i !== q.gear) { q.gear = i; q.shift = .16; } q.shift = (q.shift || 0) - .09; const lo = i ? LT[i - 1] : 0, u = clamp((f - lo) / (LT[i] - lo), 0, 1); q.rpm = damp(q.rpm || 0, q.on ? q.v < -.5 ? .3 + av * .07 : max(av < 1.2 ? th * .55 : 0, .22 + .68 * u) - (q.shift > 0 ? .16 : 0) : 0, 12, .09);
      g.snd.loop('car', !!q.on, .30 + th * .34 + q.rpm * .12, { rate: C.t * (.62 + q.rpm * .98 + th * .08) }); g.snd.loop('road', av > 3, clamp((av / 34) ** 1.3, 0, 1) * (r.ng ? 1.3 : .9), { rate: .8 + av * .012 }); g.snd.loop('skid', skid > .25 && q.sf === 'road', skid * .5, { rate: .86 + min(.3, av * .012) }); g.snd.loop('flat', bits(r.ft) > 0 && av > 1.5, .6, { rate: clamp(av / 7, .4, 3) });
    }
    q.ns += dt; if (q.ns > .6) { q.ns = 0; if (q.on) g.noise(q.x, q.z, (q.siren ? 95 : 26) + av * 2.4 + skid * 20); }
  }

  /** the round button: horn, or the siren where there is one */
  function horn(on) { const q = riding(); if (!q || !on) return; if (q.C.siren) { q.siren = q.siren ? 0 : 1; g.snd.loop('siren', !!q.siren, .55, { rate: q.C.big ? .82 : 1 }); if (q.siren) { g.noise(q.x, q.z, 110); if (!(G().spk ||= {}).siren) { G().spk.siren = 1; g.hud.toast('Every zombie in town knows where you are now.'); } } g.hud.refresh(); return; } honk(q); }
  function honk(q) { g.snd.play(q.C.big ? 'truck_horn' : 'car_horn', { rate: .94 + (q.r.at?.[0] | 0) % 7 * .02 }); g.noise(q.x, q.z, 85); q.hk = .7; }

  // ------------------------------------------------------------------ the eye behind the wheel
  function cabOff() { cab?.dispose(); cab = null; eyeOn = false; }
  /** the camera sits where your head is */
  function eye(cam) { const q = riding(); if (!q) return null; if (cab?.k !== q.car) { cabOff(); cab = createCabin(ctx, app, q.car, q.r, F()); cab.crack(1 - q.r.hp / 100, 0); } eyeOn = true; const e = cab.eye, back = .10 * clamp((.95 - ctx.camera.aspect) / .45, 0, 1); q.o.at(e[0], e[1], e[2] + back, P0); cam.x = P0.x; cam.y = P0.y; cam.z = P0.z; return cam; }
  /** after everything has moved: the head leans with the car, the dash shows what is going on */
  function late(dt) {
    const q = riding(); if (!q) { if (cab) cabOff(); return; } const fp = L.fp() && S.mode === 'walk'; if (!fp || !eyeOn) { if (cab) cab.group.visible = false; return; } if (!cab) return; const c = ctx.camera, pit = q.pit + q.bp, rol = q.rol + q.br;
    Q.setFromEuler(E.set(pit, -q.h, rol)); Q2.setFromEuler(E.set(c.rotation.x - pit, c.rotation.y + q.h, 0)); c.quaternion.copy(Q.multiply(Q2)); c.updateMatrixWorld();
    cab.group.visible = true; cab.set(dt, { m: q.o.m, steer: q.st, v: abs(q.v), rpm: q.rpm || 0, on: q.on, fuel: q.r.fuel, hp: q.r.hp, night: ctx.u.uNight.value, lit: q.on && ctx.u.uNight.value > .32, ng: q.r.ng, ax: q.ax, lat: q.w * q.v, siren: q.siren, brake: q.brk > 0, horn: q.hk > 0 }); q.hk -= dt;
  }
  /** you shoot out of your own car: through the glass. Five holes and it falls out */
  function fired(d) { const q = riding(); if (!q || !cab?.ready || !eyeOn || q.r.ng) return; const c = ctx.camera.position, M = q.o.m.elements, dx = c.x - M[12], dy = c.y - M[13], dz = c.z - M[14], p = [dx * M[0] + dy * M[1] + dz * M[2], dx * M[4] + dy * M[5] + dz * M[6], dx * M[8] + dy * M[9] + dz * M[10]], v = [d.x * M[0] + d.y * M[1] + d.z * M[2], d.x * M[4] + d.y * M[5] + d.z * M[6], d.x * M[8] + d.y * M[9] + d.z * M[10]]; if (cab.hole(p, v)) { g.snd.play('glass', { vol: .35, rate: 1.5 }); if ((q.holes = (q.holes || 0) + 1) >= 5) smashGlass(q); } }
  const grips = () => riding() && cab && eyeOn ? cab.grips() : null;

  // ------------------------------------------------------------------ who comes along
  const SA = { seat: V(), gripL: V(), gripR: V(), pegL: V(), pegR: V(), rc: 0 };
  function spots(q) {
    if (q.beds) return q.beds; const n = q.o.inner, k = q.car, O = [], low = q.D[2] < 1.62; if (BEDS[k]) { const [a, b, y, x = .38, e = .34] = BEDS[k]; O.push([-x, y, a, 0], [x, y, a, 0], [-e, y, b, .25], [e, y, b, -.25]); } else if (BACK.test(k)) O.push([-.4, .62, .5, 0], [.4, .62, .5, 0], [-.4, .62, 1.4, 0], [.4, .62, 1.4, 0]); else { for (const [z, y, X] of n.seats.slice(1)) for (const x of X.length > 1 ? X : [-.42, .42]) O.push([x, y + .15, z - .06, x * -.3, low]); const a = n.seats[1]; if (a && O.length < 4) O.push([0, a[1] + .15, a[0] - .1, 0, low]); if (a && O.length < 4 && /suv|wagon|cross|van7|fire/.test(k)) O.push([0, a[1] + .18, a[0] + .75, .5, 1]); if (O.length < 4) { const [z, y] = n.seats[0]; O.push([.02, y + .16, z + .16, .1, low]); } }
    return q.beds = O;
  }
  /** a dog in the car. false = it has to run */
  function dog(d, dt, i) { const q = riding(); if (!q) return false; const p = spots(q)[i]; if (!p) return false; if (!d.ab) { if (hyp(d.x - q.x, d.z - q.z) > 14 || abs(q.v) > 3 && clock - (q.t0 ||= clock) > 3) return false; d.ab = 1; } q.o.at(p[0], p[1], p[2], P0); d.x = P0.x; d.y = P0.y; d.z = P0.z; d.h = q.h + p[3] + sin(clock * .5 + i * 2) * .22; d.foe = null; d.still = 0; d.car = 1; L.A.set(d.id, d.x, d.y - (BACK.test(q.car) ? 0 : .02), d.z, d.h, p[4] || abs(q.v) > 17 && BEDS[q.car] ? 'lie' : 'sit', 1); return true; }
  /** your partner next to you: looks around, and shoots at what comes close */
  function mate(m, dt, d) {
    const q = riding(); if (!q) return false; if (q.C.open) return false; if (m.car !== q) { if (hyp(m.x - q.x, m.z - q.z) > 16 || abs(q.v) > 4 && clock - (q.t0 ||= clock) > 3) return false; m.car = q; } m.inn = false; m.st = 'follow'; q.o.seat(1, SA); m.x = SA.seat.x; m.z = SA.seat.z; m.y = q.y; m.th -= dt; m.cool -= dt; m.shoot -= dt; if (m.load > 0) m.load -= dt; m.h = q.h; const w = WEAPONS[d.gun] || WEAPONS.revolver;
    if (m.th <= 0) { m.th = .35; let b = null, bd = min(26, w.good + 4); for (const z of g.foes()) { if (z.st === 'dead' || z.inn) continue; const e = hyp(z.x - m.x, z.z - m.z); if (e < bd && (z.st === 'chase' || z.man || e < 7)) { bd = e; b = z; } } m.foe = b; } const f = m.foe && m.foe.st !== 'dead' && g.foeAlive(m.foe) ? m.foe : m.foe = null; let gun = null, aim = 0;
    if (f) { const e = hyp(f.x - m.x, f.z - m.z) || .01; gun = wrap(Math.atan2(f.x - m.x, -(f.z - m.z)) - q.h); aim = Math.atan2((f.y ?? m.y) + 1 - m.y - 1.1, e); if (m.cool <= 0 && m.load <= 0) { m.cool = w.cd * (1 + R() * .6); m.wp = d.gun; m.rd = 1; L.shootAt(m, f, e); m.rd = null; if (--m.mag <= 0) { m.mag = min(30, w.mag); m.load = 2.2; } } }
    L.P.hold(m.id, f ? d.gun : null); L.P.set(m.id, q.x, q.y, q.z, q.h, 'ride', 0, { ride: SA, aim, gun }); return true;
  }
  /** everybody out: next to their own doors */
  function seats(q) { const [rx, rz] = right(q.h), s = sin(q.h), c = -cos(q.h), put = (p, a, b) => { for (const k of [1, 1.5, 2.1]) { const x = q.x + rx * a * k * (q.hw + .6) + s * b, z = q.z + rz * a * k * (q.hw + .6) + c * b; if (!block(x, z, .35)) { p.x = x; p.z = z; p.y = T.floor(x, z) ?? p.y; return; } } p.x = q.x - s * (q.hl + 1); p.z = q.z - c * (q.hl + 1); p.y = T.floor(p.x, p.z) ?? p.y; }; L.dogs.forEach((d, i) => { if (d.ab) { d.ab = d.car = 0; put(d, i & 1 ? 1 : -1, -1.2 - (i >> 1) * .7); d.foe = null; } }); const m = L.folk?.mate; if (m?.car) { m.car = null; m.foe = null; put(m, 1, .1); m.stuck = 0; L.folk.rearm?.(); } }

  // ------------------------------------------------------------------ every frame
  function step(dt) {
    clock += dt; if (marks) marks.material.uniforms.uT.value = clock; for (let i = loose.length - 1; i >= 0; i--) { const q = loose[i], r = q.r; if (!L.parked.has(r)) { loose.splice(i, 1); continue; } q.hb = 0; run(q, dt, 0, 0, false); if (loose[i] !== q) continue; r.x = r2(q.x); r.z = r2(q.z); r.a = r3(q.h); r.hp = round(r.hp); if (hyp(q.vx, q.vz) < .3 && !q.air && !(q.burn > 0)) { loose.splice(i, 1); park(r, q.o); tellAt(r); } }
    if ((slow -= dt) > 0) return; slow = .3; for (const [r, o] of L.parked) if (o.car) { const c = o.rec; if (c && !c.sl && c.it === o.it && (abs(c.x - r.x) > .02 || abs(c.z - r.z) > .02)) { r.x = r2(c.x); r.z = r2(c.z); r.a = r3(c.a); o.y = c.y; } if (!loose.some(q => q.r === r) && !c?.sl) on(r, o); if (c?.dead && !(r.fl & 1)) { r.fl |= 3; r.ng = 1; r.hp = 0; r.fuel = 0; r.own = 0; } }
  }
  function clear() { loose.length = 0; cabOff(); for (const n of ['car', 'road', 'skid', 'siren', 'flat']) g.snd.loop(n, false); }

  // ------------------------------------------------------------------ two players: the car they are in, on this phone
  const pack = r => [r.c, r.pc, r.ag, r3(r.sd), r.fl, r.ft, r.ng, r.at || (r.tid ||= ['t', R() * 1e6 | 0])], unpack = l => ({ k: 'car', c: KIND[l[0]] ? l[0] : 'sedan', pc: l[1], ag: l[2], sd: l[3], fl: l[4], ft: l[5], ng: l[6], at: typeof l[7][0] === 'number' ? l[7] : undefined, tid: typeof l[7][0] === 'number' ? undefined : l[7], x: 0, z: 0, a: 0, hp: 80, fuel: 80, own: 0, vid: `c${l[7][0]},${l[7][1]}` });
  /** they got into a car that still stands here: take it out of the street */
  function theirs(l) { const id = `c${l[7][0]},${l[7][1]}`, q = G(); let r = q.rides.find(r => r.vid === id || r.tid && r.tid[1] === l[7][1] || r.at && r.at[0] === l[7][0] && r.at[1] === l[7][1]); if (r) return r; r = unpack(l); q.rides.push(r); const c = r.at && L.brk.carsNear(l[7][0], l[7][1], 1.5).find(c => !c.ride); if (c) L.brk.moved(c, l[7]); return r; }

  const tellAt = r => { if (L.versus?.on && r.vid != null) L.versus.broke(['P', r.vid, r.x, r.z, r.a, r.fl, r.ng, r.ft]); };
  function place([, id, x, z, a, fl, ng, ft], now) { const r = G().rides.find(r => r.vid === id); if (!r || r === L.riding()?.r) return; Object.assign(r, { x, z, a, fl, ng, ft, set: now === id ? 1 : 0 }); const o = L.parked.get(r); if (o) { if (ng || fl & 2) o.look(ng, fl & 2); park(r, o); } }
  const D2 = r => KIND[r.c] || KIND.sedan;
  return { CARS, make, spawn, park, near, offers, enter, adopt, settle, board, leave, exits, move, eye, late, grips, mate, dog, shield, solid, gap, horn, step, clear, hurt, fired, burning, burnt, blast, pack, unpack, theirs, place, tellAt, off, on, name: carName, size: D2, get cab() { return cab; }, get loose() { return loose; }, lamp() { const q = riding(); if (!q) return null; q.o.at(0, .68, -q.hl - .12, P0); return { x: P0.x, y: P0.y, z: P0.z, h: q.h + q.st * .35, p: q.pit + q.bp - .05, wide: 1 }; }, /** camera from behind: how far, how high */ chase: () => { const q = riding(); return [q.hl + 4 + abs(q.v) * .06, q.D[2] * .75 - .95]; }, marks: q => { const A = (q.rides || []).filter(r => r.k === 'car' && r.own && !(r.fl & 1)); return [...A.filter(r => r.truck), ...A.filter(r => !r.truck).slice(-4)]; }, /** is there a car of yours within m that runs */ mine: m => (G().rides || []).some(r => r.k === 'car' && r.own && r.hp > 0 && r.fuel > 4 && !(r.fl & 1) && hyp(r.x - S.x, r.z - S.z) < m), fill, bring };
}
