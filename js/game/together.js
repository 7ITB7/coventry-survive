// Two players on the same side. versus.js shows the other player; this file adds what the two of them share: the dead, the people and the things of the story, waves to hold out against, and races.
// createMirror() -> MIR. It listens to the drawing layer, so whatever one phone draws (who stands where, doing what) can be shown on the other without knowing why.
// createTogether(L, V) -> X. V = what versus.js shares. One phone (me = 0, the one that made the room) decides about everybody who is not a player. The other one shows them and says who it hit.
//   messages: World (the town the story happens in), New (somebody or something is there now), Now (where they all are, many times a second), Gone, Call (a fire was lit, a marker changed color), Who (I do not know these),
//   Env (the box at the top, time, weather, what you can do), Rides, Base, Hit, Dead (your hit was the last one), Daze, Up (somebody helps you up), Do (press that button for me), Sub, Title, Toast, Say, Look,
//   Wave, Gates, Gate, Fin
import { isRae, raeName, kenName, kenLook, raeLook } from './duo.js';
import { RAE } from './story.js';
import { WEAPONS } from './data.js';
import { WILD } from './people_data.js';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), hyp = Math.hypot, R = Math.random, r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100, pick = a => a[R() * a.length | 0];
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), feet = m => m < 160 ? Math.max(20, Math.round(m * 3.281 / 20) * 20) + ' ft' : (m / 1609.34).toFixed(1) + ' mi';

// ------------------------------------------------------------------ the mirror
/** how far away things still matter to the other phone */
const FAR = { z: 120, p: 130, a: 120, v: 260, o: 300 };
export function createMirror() {
  let seq = 0; const all = new Map(), gone = []; // n -> { n, k, mk, x, y, z, h, an, r, ... }
  const add = (k, mk) => { const e = { n: ++seq, k, mk, known: 0, skip: 0, sent: '', at: 0 }; all.set(e.n, e); return e; }, cut = (e, fade) => { if (!e || !all.has(e.n)) return; all.delete(e.n); if (e.known) gone.push([e.n, fade ? 1 : 0]); };
  /** the dead, people and animals: o has spawn, set, remove, fade and maybe hold */
  function watch(o, k) {
    if (!o || o.mir) return o; const ids = o.mir = new Map(), sp = o.spawn, st = o.set, rm = o.remove, fd = o.fade, hd = o.hold, kk = o.kick;
    o.spawn = (...a) => { const id = sp.apply(o, a); if (id >= 0) { const old = ids.get(id); if (old) cut(old); ids.set(id, add(k, a)); } return id; };
    o.set = (id, x, y, z, h, an, r, q) => { const e = ids.get(id); if (e) { e.x = x; e.y = y; e.z = z; e.h = h; e.an = an; e.r = r; e.t = q?.t; e.aim = q?.aim; e.grab = q?.grab; e.gun = q?.gun; e.ride = q?.ride ? 1 : 0; } return st.call(o, id, x, y, z, h, an, r, q); };
    o.remove = id => { cut(ids.get(id)); ids.delete(id); return rm.call(o, id); }; if (fd) o.fade = id => { cut(ids.get(id), 1); ids.delete(id); return fd.call(o, id); };
    if (hd) o.hold = (id, w) => { const e = ids.get(id); if (e) e.w = w || null; return hd.call(o, id, w); }; if (kk) o.kick = id => { const e = ids.get(id); if (e) e.kick = 1; return kk.call(o, id); }; return o;
  }
  /** things that roll, float or fly: f makes one of them */
  const wheels = (f, kind) => (...a) => { const o = f(...a); if (!o) return o; const e = add('v', [kind, ...a]), st = o.set, dp = o.dispose; o.mir = e; o.set = q => { e.x = q.x; e.y = q.y; e.z = q.z; e.h = q.h; e.q = [q.pitch || 0, q.roll || 0, q.steer || 0, q.speed || 0, q.throttle ?? q.power ?? 0, q.fire ? 1 : 0]; return st.call(o, q); }; o.dispose = (...b) => { cut(e); return dp.apply(o, b); }; return o; };
  /** props: everything that is made with (a name, where), and can be switched on, recolored and taken away */
  const CALLS = ['setOn', 'setHP', 'setColor', 'setGrow', 'hit', 'open'], NOT = new Set(['flames', 'update', 'clear']);
  const props = P => new Proxy(P, { get(t, name) { const f = t[name]; if (typeof f !== 'function' || NOT.has(name)) return f; return (...a) => { const o = f.apply(t, a); if (!o || typeof o.dispose !== 'function') return o; let ok = true; try { ok = JSON.stringify(a).length < 900; } catch { ok = false; } if (!ok) return o; const q = a.find(v => v && typeof v === 'object' && v.x != null) || {}; const e = add('o', [name, ...a]); e.x = q.x; e.y = 0; e.z = q.z; e.c = {}; for (const c of CALLS) if (typeof o[c] === 'function') { const g = o[c]; o[c] = (...b) => { if (b.every(v => v == null || typeof v !== 'object' && typeof v !== 'function')) { const k = JSON.stringify(b); if (c === 'hit' || e.c[c] !== k) { e.c[c] = k; e.call = 1; (e.calls ||= {})[c] = b; } } return g.apply(o, b); }; } const dp = o.dispose; o.dispose = (...b) => { cut(e); return dp.apply(o, b); }; return o; }; } });
  return { all, gone, watch, wheels, props, skip(o, id) { const e = id != null ? o?.mir?.get?.(id) : o?.mir; if (e && !e.skip) { e.skip = 1; if (e.known) { e.known = 0; gone.push([e.n, 0]); } } }, unskip(o) { if (o?.mir) o.mir.skip = 0; }, forget() { gone.length = 0; for (const e of all.values()) { e.known = 0; e.sent = ''; } } };
}

// ------------------------------------------------------------------ the two of you
export default function createTogether(L, V) {
  const { app, ctx, g, men, beasts, T, S, W, block, trunk } = L, { THREE } = ctx, MIR = g.MIR, G = () => g.G, P = () => L.P, M = () => V.m, pal = () => V.m?.p, mode = () => V.m?.mode, V3 = () => new THREE.Vector3();
  const send = (k, d, loose) => { const m = M(); if (m) m.link.send(k, d, loose); }, boss = () => { const m = M(); return !!m && m.me === 0; }, guest = () => { const m = M(); return !!m && m.me === 1; }, story = () => mode() === 'story', other = () => V.names()[1];
  const she = i => M()?.setup.as[i] === 'rae', HIM = i => she(i) ? 'her' : 'him', HE = i => she(i) ? 'She' : 'He';
  const wraps = []; /** put something of ours in front of a function, and take it away again when the friend is gone */
  const before = (o, k, f) => { const was = o[k]; o[k] = function (...a) { const r = was.apply(this, a); try { f(...a); } catch (e) { console.warn('together ' + k, e); } return r; }; wraps.push(() => { o[k] = was; }); };

  // ------------------------------------------------------------------ the one who decides: tell the other phone what is there
  let nowT = 0, envT = 0, rideT = 0, envS = '', rideS = '', baseS = '', full = 0, asked = [], inQ = 0;
  const where = () => { const p = pal(), b = M().buf[M().buf.length - 1]; return p || b || S; };
  function out(dt) {
    const m = M(), c = where(), n = performance.now(); if (!c || m.state === 'load') return; const gap = m.link.direct ? 95 : 190; if (MIR.gone.length) send('Gone', MIR.gone.splice(0)); if (n - nowT < gap) return; nowT = n; const hold = mode() !== 'story';
    const zs = new Map(g.zs.map(z => [z.id, z])), ps = new Map(men.map(p => [p.id, p])), bs = new Map(beasts.map(b => [b.id, b])), near = [], defs = [], calls = [], re = n > full; if (re) full = n + 1600;
    for (const e of MIR.all.values()) {
      if (e.skip || e.x == null || hold && e.k !== 'z') continue; const d = hyp(e.x - c.x, e.z - c.z), lim = FAR[e.k]; if (d > lim + (e.known ? 30 : 0)) { if (e.known) { e.known = 0; e.sent = ''; send('Gone', [[e.n, 0]]); } continue; }
      if (!e.known) { if (defs.length > 9) continue; e.known = 1; e.sent = ''; const D = [e.n, e.k, e.mk, r2(e.x), r2(e.y || 0), r2(e.z), r2(e.h || 0), e.w ?? null]; if (e.k === 'o') D[7] = e.calls || 0; else if (e.k === 'z') { const z = zs.get(e.id ??= idOf(g.Z, e)); D[7] = z ? [z.kind, z.boss ? [z.name || z.n || '', z.max || z.hp] : 0] : 0; } else if (e.k === 'p') D[8] = ps.get(idOf(P(), e))?.name || ''; defs.push(D); e.call = 0; }
      if (e.k === 'o') { if (e.call) { e.call = 0; calls.push([e.n, e.calls]); if (e.calls.hit) delete e.calls.hit; } continue; } near.push([d, e]);
    }
    near.sort((a, b) => a[0] - b[0]); const E = []; for (const [d, e] of near) {
      let f = 0; if (e.k === 'z') { const z = zs.get(idOf(g.Z, e)); if (!z) continue; f = (z.st === 'dead' ? 1 : 0) | (z.inn ? 2 : 0) | (z.st === 'chase' || z.foe || z.wave || z.hunt ? 4 : 0) | (z.stag > .1 || z.down > .35 ? 8 : 0) | ((z.air || 0) > 1 ? 16 : 0); } else if (e.k === 'p') { const p = ps.get(idOf(P(), e)); f = (!p || p.st === 'dead' || p.out > 0 ? 1 : 0) | (p && p.st !== 'dead' && L.hostile(p) ? 4 : 0) | (e.ride ? 32 : 0) | (e.kick ? 64 : 0); e.kick = 0; } else if (e.k === 'a') { const b = bs.get(idOf(L.A, e)); f = (b?.st === 'dead' ? 1 : 0) | (b ? 4 : 0); }
      const A = [e.n, r2(e.x), r2(e.y), r2(e.z), r2(wrap(e.h || 0)), e.k === 'v' ? 0 : e.an, r1(e.k === 'v' ? e.q[3] : e.r ?? 1), f]; if (e.k === 'v') A.push(...e.q.map(r2)); else if (e.t != null || e.aim || e.grab != null || e.gun != null) A.push(e.t == null ? null : r2(e.t), r2(e.aim || 0), e.grab == null ? null : r2(e.grab), e.gun == null ? null : r2(e.gun)); const s = JSON.stringify(A); if (s === e.sent && !re) continue; if (d > 70 && !re && (e.at = (e.at || 0) + 1) % 2) continue; e.sent = s; E.push(A); if (E.length > 44) break;
    }
    if (defs.length) send('New', defs); if (calls.length) send('Call', calls); if (E.length) { send('Now', E.splice(0, 24), true); if (E.length) send('Now', E, true); }
  }
  const idOf = (o, e) => { if (e.id0 != null) return e.id0; for (const [id, q] of o?.mir || []) if (q === e) return e.id0 = id; return -1; };
  /** what the box at the top says, where it points, what there is to do from where the friend stands */
  function env(dt) {
    if (!story()) return; const m = M(); if ((envT -= dt) <= 0) {
      envT = .35; const o = g.hud.el.querySelector('.obj'), t = app.game.target(), b = L.bosses?.bar?.() || L.quests?.bar?.(), p = pal(), A = p && !p.dead && !p.hid && m.state === 'play' ? acts().map(a => [a.t, a.main ? 1 : 0, a.busy ? 1 : 0]) : [];
      const far = L.quests.cur?.at, wait = far && p && hyp(far.x - p.x, far.z - p.z) < 45 && hyp(far.x - S.x, far.z - S.z) > 118, E = { o: [o.querySelector('b').textContent, wait ? 'Wait for ' + V.names()[0] : o._s || ''], g: t ? [r1(t.x), r1(t.z)] : 0, b: b ? [b.f ?? null, b.l || '', b.t == null ? null : Math.round(b.t), b.boss ? 1 : 0] : 0, d: G().day, h: r2(G().hours), s: [app.season, app.weather], A, w: r2(L.quests.work2 || 0), k: g.hud.speaker ? 1 : 0, q: L.quests.cur && !L.quests.cur.soft ? 1 : 0 }, s = JSON.stringify(E); if (s !== envS) { envS = s; send('Env', E); }
    }
    if ((rideT -= dt) <= 0) { rideT = 1; rides(); const b = G().base ? JSON.stringify(G().base) : ''; if (b !== baseS) { baseS = b; if (m.state === 'play') send('Base', G().base || 0); } }
  }
  let vn = 0; function rides() {
    const q = G(), c = where(), my = L.riding()?.r, O = []; for (const r of q.rides || []) { if (r.k === 'heli' || r.k === 'balloon') continue; if (r.vid == null) r.vid = r.k === 'car' && r.at ? `c${r.at[0]},${r.at[1]}` : 'r' + (++vn) + (R() * 1e4 | 0); if (r === my || r.vid === M().foeRide || r.far || hyp(r.x - c.x, r.z - c.z) > 240) continue; O.push([r.vid, r.k, r.k === 'car' ? L.drive.pack(r) : r.l, r2(r.x), r2(r.z), r2(r.a), Math.round(r.hp), Math.round(r.fuel)]); if (O.length > 24) break; }
    const s = JSON.stringify(O); if (s !== rideS) { rideS = s; send('Rides', O); }
  }
  /** the buttons of the mission, as they would be if you stood where the friend stands */
  function acts() { return asPal(() => L.quests.palActs?.() || []) || []; }
  function asPal(f) { const p = pal(); if (!p) return null; const k = [S.x, S.z, S.y, S.heading, S.speed, W.x, W.z, W.y]; S.x = W.x = p.x; S.z = W.z = p.z; S.y = p.y + 1.6; W.y = p.y; S.heading = p.eye ?? p.h; S.speed = p.v || 0; try { return f(); } catch (e) { console.warn('as the friend', e); return null; } finally { [S.x, S.z, S.y, S.heading, S.speed, W.x, W.z, W.y] = k; } }
  /** a hit from over there on somebody over here */
  function theirHit([n, d, head, kx, kz, gun]) {
    const e = MIR.all.get(n), p = pal(); if (!e || !p) return; if (e.k === 'z') { const z = g.zs.find(z => z.id === idOf(g.Z, e)); if (!z || z.st === 'dead') return; g.damage(z, d, !!head, kx, kz, !!gun, p); if (z.st === 'dead') { M().kills++; send('Dead', 0); } }
    else if (e.k === 'p') { const q = men.find(q => q.id === idOf(P(), e)); if (!q || q.st === 'dead' || !L.hostile(q)) return; L.hurtMan(q, d, p, !!head); if (q.st === 'dead') { M().kills++; send('Dead', 0); } } else if (e.k === 'a') { const b = beasts.find(b => b.id === idOf(L.A, e)); if (b && b.st !== 'dead') L.hurtBeast?.(b, d, p); }
  }
  /** their bullet against the things of a mission, boats and whatever flies */
  function theirShot(o, f, d) { if (!boss() || !story() || g.inside) return; const n = d.dmg * (d.pellets ? d.pellets * .6 : 1); let b = null, bd = d.range; for (const t of L.quests.things) { if (t.st === 'dead') continue; const x = t.x - o.x, y = t.y + .7 - o.y, z = t.z - o.z, u = x * f.x + y * f.y + z * f.z; if (u > 0 && u < bd && hyp(x - f.x * u, y - f.y * u, z - f.z * u) < t.r + .25) { bd = u; b = t; } } if (b) return L.hurtMan(b, n, pal()); if (!L.air.shoot(o, f, d.range, n)) L.boats.shoot(o, f, d.range, n); }

  // ------------------------------------------------------------------ the one who watches: show what the other phone tells
  const puppets = new Map(), strange = new Map(); let env0 = null, acts0 = '';
  const A3 = { seat: V3(), gripL: V3(), gripR: V3(), pegL: V3(), pegR: V3() };
  function make([n, k, mk, x, y, z, h, w, name]) {
    drop(n); const e = { n, k, x, y, z, h, tx: x, ty: y, tz: z, th: h, vx: 0, vz: 0, an: 'idle', r: 0, f: 0, t: performance.now(), q: null }; strange.delete(n);
    if (k === 'z') { const id = g.Z.spawn(...mk); if (id < 0) return; const [kind, bo] = w || [mk[0]?.kind || 'walker', 0]; e.id = id; e.z0 = { net: 2, nid: n, id, kind, x, y, z, h, hp: 100, max: bo ? bo[1] : 100, name: bo ? bo[0] : undefined, boss: bo ? 1 : 0, st: 'wander', inn: false, down: 0, stag: 0, air: 0, vx: 0, vz: 0, hit: 0, atk: 0, see: 0, tx: x, tz: z, spd: 0, an: 'idle' }; }
    else if (k === 'p') { const id = P()?.spawn(...mk) ?? -1; if (id < 0) return; e.id = id; if (w) P().hold(id, w); e.w = w; e.o = { man: 1, net: 2, nid: n, id, x, y, z, h, hp: 100, st: 'idle', role: 'net', name: name || 'Somebody', qf: 0, qz: 1, said: 1, mad: 0, kind: 'man', inn: false }; men.push(e.o); }
    else if (k === 'a') { const id = L.A?.spawn(...mk) ?? -1; if (id < 0) return; e.id = id; const kind = mk[0]?.kind || mk[0]; if (WILD[kind]) { e.o = { wild: 1, net: 2, nid: n, k: kind, w: WILD[kind], id, ht: L.A.info(id)?.withers || .6, kind: 'wild', x, y, z, h, hp: 100, st: 'graze', inn: false, up: 0 }; beasts.push(e.o); } }
    else if (k === 'v') { const [kind, ...a] = mk; try { e.o3 = kind === 'boat' ? L.boats.build(...a) : kind === 'air' ? L.air.build(...a) : L.Q?.spawn(...a); } catch (x) { console.warn('their vehicle', x); } if (!e.o3) return; e.kind = kind; e.q = [0, 0, 0, 0, 0, 0]; e.q0 = [0, 0, 0, 0, 0, 0]; }
    else if (k === 'o') { const [name, ...a] = mk; try { e.o3 = g.props0[name]?.(...a); if (w) for (const c in w) e.o3?.[c]?.(...w[c]); } catch (x) { console.warn('their prop ' + name, x); } if (!e.o3) return; }
    puppets.set(n, e);
  }
  function drop(n, fade) { const e = puppets.get(n); if (!e) return; puppets.delete(n); const cut = (A, o) => { const i = A.indexOf(o); if (i >= 0) A.splice(i, 1); }; if (e.k === 'z') { cut(g.zs, e.z0); fade ? g.Z.fade(e.id) : g.Z.remove(e.id); } else if (e.k === 'p') { cut(men, e.o); fade ? P()?.fade(e.id) : P()?.remove(e.id); } else if (e.k === 'a') { if (e.o) cut(beasts, e.o); fade && L.A?.fade ? L.A.fade(e.id) : L.A?.remove(e.id); } else e.o3?.dispose(); }
  function now(E) {
    const t = performance.now(); for (const a of E) { const e = puppets.get(a[0]); if (!e) { const s = strange.get(a[0]) || { t, a: 0 }; strange.set(a[0], s); if (t - s.t > 1200 && t - s.a > 2500) { s.a = t; asked.push(a[0]); } continue; } const dt = Math.max(.05, (t - e.t) / 1000), far = hyp(a[1] - e.tx, a[3] - e.tz) > 9; e.vx = far || dt > 1.2 ? 0 : clamp((a[1] - e.tx) / dt, -36, 36); e.vz = far || dt > 1.2 ? 0 : clamp((a[3] - e.tz) / dt, -36, 36); if (far || Math.abs(a[2] - e.y) > 8) { e.x = a[1]; e.y = a[2]; e.z = a[3]; } e.t = t; e.tx = a[1]; e.ty = a[2]; e.tz = a[3]; e.th = a[4]; if (e.k !== 'v') e.an = a[5]; e.r = a[6]; e.f = a[7]; if (e.k === 'v') e.q = a.slice(8); else { e.pt = a[8]; e.aim = a[9]; e.grab = a[10]; e.gun = a[11]; } if (e.f & 64) { P()?.kick?.(e.id); } }
    if (asked.length) send('Who', asked.splice(0));
  }
  const vehicleAt = (x, z, r = 2.6) => { let b = null, bd = r; for (const e of puppets.values()) if (e.k === 'v' && e.o3) { const d = hyp(e.x - x, e.z - z); if (d < bd) { bd = d; b = e; } } return b; };
  const PO = {};
  /** every frame: everybody glides to where they were last seen, and a little further */
  function glide(dt) {
    const t = performance.now(), room = g.inside?.id || null, theirs = M()?.in || null; for (const pass of [0, 1]) for (const e of puppets.values()) {
      if (e.k === 'o' || (e.k === 'v') === !!pass) continue; const age = Math.min(.3, (t - e.t) / 1000), k = 1 - Math.exp(-(e.k === 'v' ? 16 : 11) * dt), gx = e.tx + e.vx * age, gz = e.tz + e.vz * age; e.x += (gx - e.x) * k; e.z += (gz - e.z) * k; e.y += (e.ty - e.y) * k; e.h += wrap(e.th - e.h) * k;
      if (e.k === 'v') { for (let i = 0; i < 6; i++) e.q0[i] += (e.q[i] - e.q0[i]) * k; const q = e.q0; e.o3.set({ x: e.x, y: e.y, z: e.z, h: e.h, pitch: q[0], roll: q[1], steer: q[2], speed: q[3], throttle: q[4], power: q[4], fire: e.q[5], row: q[3] ? 1 : 0 }); continue; }
      const o = e.z0 || e.o, inn = !!(e.f & 2), here = inn ? !!room && room === theirs : true, dead = !!(e.f & 1); if (o) { o.x = e.x; o.y = e.y; o.z = e.z; o.h = e.h; o.inn = inn && here; if (o.hit > 0) o.hit -= dt; }
      if (e.k === 'z') { const z = e.z0, i = g.zs.indexOf(z), on = here && e.y > -50; if (on && i < 0) g.zs.push(z); else if (!on && i >= 0) g.zs.splice(i, 1); z.st = dead ? 'dead' : e.f & 4 ? 'chase' : 'wander'; z.stag = e.f & 8 ? .5 : 0; z.air = e.f & 16 ? 2 : 0; g.Z.set(e.id, e.x, e.y - (here ? 0 : 60), e.z, e.h, dead ? 'die' : e.an, e.r); }
      else if (e.k === 'p') { o.st = dead ? 'dead' : 'net'; o.hot = !!(e.f & 4); PO.t = e.pt; PO.aim = e.aim || 0; PO.grab = e.grab; PO.gun = e.gun; PO.ride = null; if (e.f & 32) { const v = vehicleAt(e.x, e.z) || M()?.bike; const q = v?.o3 || v?.o; if (q?.anchors) PO.ride = q.anchors(); } P()?.set(e.id, e.x, e.y, e.z, e.h, e.an === 'ride' && !PO.ride ? 'idle' : e.an, e.r, PO); }
      else { if (o) o.st = dead ? 'dead' : 'graze'; L.A?.set(e.id, e.x, e.y, e.z, e.h, e.an, e.r); }
    }
  }
  /** you hit one of them: it flinches here at once, and the other phone does the rest */
  const B = V3(); function hitOut(z, n, head, kx = 0, kz = 0, gun = false) {
    const m = M(); if (!m || m.echo || m.state !== 'play' || z.st === 'dead' || !(n > 0)) return; const e = puppets.get(z.nid); if (!e) return; z.hit = .25; const Q = z.man ? P() : z.wild ? L.A : g.Z; Q.hitFlash?.(e.id); if (!z.wild && Q.headPos) { Q.headPos(e.id, B); Q.blood?.(B.x, B.y - (head ? 0 : .35), B.z, kx, kz); } send('Hit', [z.nid, r1(n), head ? 1 : 0, r2(kx), r2(kz), gun ? 1 : 0]);
  }

  // ------------------------------------------------------------------ riding along
  let seatOn = false; const SA = { seat: V3(), gripL: V3(), gripR: V3(), pegL: V3(), pegR: V3(), D: 5, U: 1, h: 0, v: 0, y: 0, lie: 0 };
  /** the free place in or on a vehicle, next to or behind whoever drives it */
  function seat(o, h, v) {
    if (!o) return null; SA.h = h; SA.v = Math.abs(v || 0); SA.lie = 0; SA.D = o.car ? 7.4 : o.k === 'heli' ? 11 : o.k === 'balloon' ? 13 : o.crew ? 6.6 : 4.9; SA.U = o.car ? 1.4 : o.k === 'heli' ? 2.2 : o.k === 'balloon' ? 3.4 : o.crew ? 1.05 : .85; const s = Math.sin(h), c = -Math.cos(h); if (o.car) { o.seat(1, SA); return SA; } if (o.crew?.[0] && L.boats.seatPose) { L.boats.seatPose(o, o.crew[0], SA); return SA; } const A = o.anchors?.(); if (!A) return null; for (const k of ['seat', 'gripL', 'gripR', 'pegL', 'pegR']) SA[k].copy(A[k]);
    if (o.k === 'heli') { for (const k of ['seat', 'gripL', 'gripR', 'pegL', 'pegR']) { SA[k].x -= -c * .62; SA[k].z -= s * .62; } return SA; } if (o.k === 'balloon') { SA.seat.x -= s * .1; SA.lie = 1; return SA; }
    const b = .44; SA.seat.x -= s * b; SA.seat.z -= c * b; SA.seat.y += .05; for (const [k, a] of [['gripL', -.17], ['gripR', .17]]) SA[k].set(A.seat.x - s * .04 - c * a, A.seat.y + .27, A.seat.z - c * .04 + s * a); for (const k of ['pegL', 'pegR']) { SA[k].x -= s * .34; SA[k].z -= c * .34; } return SA;
  }
  /** what the friend drives, seen from here */
  function theirRide() { const m = M(), p = pal(); if (!p || p.hid || p.dead) return null; const c = m.buf[m.buf.length - 1]; if (c?.v && m.bike) return { o: m.bike.o, h: p.h, v: c.v[8] || 0, n: c.v[1] === 'car' ? 'the car' : c.v[1] === 'quad' ? 'the quad' : 'the bike' }; if (c?.R) { const e = vehicleAt(p.x, p.z, 3.6); if (e) return { o: e.o3, h: e.h, v: e.q[3], n: e.kind === 'boat' ? 'the boat' : e.o3.k === 'heli' ? 'the helicopter' : 'the balloon' }; } return null; }
  function getOn() { if (L.riding()) return; seatOn = true; L.moves.reset?.(); T.hook.move = along; g.snd.play('car_door', { vol: .6 }); g.hud.refresh(); }
  function getOff(quiet) { if (!seatOn) return; seatOn = false; if (T.hook.move === along) T.hook.move = null; const p = pal() || S, q = L.quests.around(p.x, p.z, 1.3, 3.4); W.x = S.x = q.x; W.z = S.z = q.z; W.y = T.floor(q.x, q.z) ?? W.y; W.vx = W.vz = 0; S.speed = 0; L.meReset?.(); if (!quiet) g.hud.refresh(); }
  function along() { const r = theirRide(), m = M(); if (!r || g.dead) { m.noR = (m.noR || 0) + 1; if (m.noR > 20 || g.dead) getOff(); return true; } m.noR = 0; const a = seat(r.o, r.h, r.v); if (!a) { getOff(); return true; } if (m.rh != null && !T.dragging) { const d = wrap(r.h - m.rh); W.h = wrap(W.h + d); } m.rh = r.h; S.x = W.x = a.seat.x; S.z = W.z = a.seat.z; W.y = a.seat.y - (a.lie ? .95 : .62); S.y = W.y + 1.5; S.speed = Math.abs(r.v); S.baseHeading = W.h; S.basePitch = W.p; S.surface = 2; W.vx = W.vz = 0; return true; }

  // ------------------------------------------------------------------ down, and up again
  const BLEED = 28; let help = null;
  /** the story on this phone stops when you go down, unless the friend can still get to you. end = what would have happened otherwise */
  function save(end) { const p = pal(), m = M(); if (!boss() || !story() || m.state !== 'play' || !p || p.dead || p.hid || m.quietT > 3 || hyp(p.x - S.x, p.z - S.z) > 140) return false; help = { t: BLEED, end }; m.deaths++; g.hud.title('You are down', `${other()} can help you up`, 0); send('Title', [`${V.names()[0]} is down`, 'Get there and help ' + HIM(0) + ' up', 0]); return true; }
  function up() { const m = M(); if (!g.dead) return; help = null; m.back = 0; g.snd.play('bandage'); g.rise(); m.guard = 2.5; m.hurtT = 0; g.hud.title('Back on your feet', `Thanks to ${other()}`, 1); }
  function lift() { const p = pal(); if (!p?.dead) return; m0().kills0 = 0; send('Up', 0); g.snd.play('bandage'); g.hud.toast(`${other()} is back on ${she(1 - m0().me) ? 'her' : 'his'} feet.`); } const m0 = () => M();
  /** you are out of health where nobody keeps score */
  function died() { const m = M(); if (m.state !== 'play') { G().hp = 1; g.rise(); return true; } m.deaths++; getOff(true); m.back = BLEED; g.hud.title('You are down', `${other()} can help you up`, 0); g.hud.objective(true); return true; }
  async function back() { const m = M(); if (m.rising) return; m.rising = true; m.back = 0; const p = pal(), c = p && !p.hid ? p : S, q = L.quests.around(c.x, c.z, 5, 14); await g.hud.fade(true); if (M() !== m) return; await g.revive({ x: q.x, z: q.z, h: Math.atan2(c.x - q.x, -(c.z - q.z)) }); if (M() !== m) return; refill(); m.guard = 3; m.hurtT = 99; m.rising = false; g.hud.refresh(); await g.hud.fade(false); }
  /** enough in every gun to go on */
  function refill(all) { const q = G(); if (!q.vs) return; for (const [k, n] of Object.entries(V.KIT.bag)) if ((q.bag[k] || 0) < n * (all ? 1 : .5)) q.bag[k] = n; for (const w of q.wp) if (WEAPONS[w.id].t === 'gun' && !(q.mag[w.id] > 0)) q.mag[w.id] = WEAPONS[w.id].mag; else if (WEAPONS[w.id].dur) w.dur = WEAPONS[w.id].dur; g.hud.weapon(); }
  async function jump() { const p = pal(); if (!p || g.moving || g.dead) return; if (L.riding()) L.dismount(); getOff(true); if (g.inside) { await g.leave(); } await g.hud.fade(true); const q = L.quests.around(p.x, p.z, 3, 8); T.goto({ x: q.x, z: q.z, heading: Math.atan2(p.x - q.x, -(p.z - q.z)), snap: false, mode: 'walk' }); await app.ready(q.x, q.z, 160, 7000); await g.hud.fade(false); g.hud.refresh(); }
  async function follow() { const p = pal(), id = M().in; if (!id || g.moving) return; const q = id === 'lantern' ? L.LAB : g.near(p.x, p.z, 6); if (!q) return g.hud.toast('Find the door.'); if (L.riding()) L.dismount(); getOff(true); S.x = W.x; S.z = W.z; await g.enter(q); const I = g.inside?.I, f = pal(); if (I && f && hyp(f.x - S.x, f.z - S.z) < .8) for (let r = 1; r > .5; r -= .2) for (let i = 0; i < 8; i++) { const a = i * .785, x = S.x + Math.sin(a) * r, z = S.z - Math.cos(a) * r; if (!I.solid(x, z, .3) && !I.solid(S.x + Math.sin(a) * r / 2, S.z - Math.cos(a) * r / 2, .3)) { S.x = W.x = x; S.z = W.z = z; return; } } }

  function actions() {
    const m = M(), p = pal(), O = []; if (!m || m.mode === 'fight' || m.state !== 'play') return O; if (seatOn) { const r = theirRide(); return [{ t: `${r && Math.abs(r.v) > 6 ? 'Jump' : 'Get'} ${/bike|quad/.test(r?.n) ? 'off' : 'out'}`, f: () => { const v = r ? Math.abs(r.v) : 0; getOff(); if (v > 9) g.hurt(Math.min(30, (v - 8) * 2)); }, solo: 1 }]; } const d = p ? hyp(p.x - S.x, p.z - S.z) : 1e9;
    if (m.mode === 'race') { if (!L.riding() || Math.abs(L.riding().v) < 1 && race.i > 0) O.push({ t: 'Back to the last gate', f: reset, main: !L.riding() }); return O; }
    if (p && p.dead && d < 2.8) O.push({ t: `Help ${other()} up`, f: lift, main: 1 }); const r = d < 5 && !L.riding() ? theirRide() : null; if (r && Math.abs(r.v) < 7) O.push({ t: `Get on with ${other()}`.replace('Get on', /car|boat|helicopter|balloon/.test(r.n) ? 'Get in' : 'Get on'), f: getOn, main: 1 });
    if (guest() && story()) { for (const [i, a] of (env0?.A || []).entries()) O.push({ t: a[0], main: a[1], busy: a[2], f: () => send('Do', a[0]) }); } if (m.in && m.in !== g.inside?.id && story() && guest() && d < 60) O.push({ t: `Follow ${other()} inside`, f: follow }); if (p && d > 45 && !(m.in && d < 60)) O.push({ t: `Jump to ${other()}`, f: jump }); return O;
  }

  // ------------------------------------------------------------------ hold out together
  const hold = { w: 0, rest: 9, left: 0, todo: 0, t: 0, best: 0, st: 'rest' }; const bestKey = 'coventry3d.vs.best';
  const LEADS = [['walker'], ['walker', 'walker', 'crawler'], ['walker', 'walker', 'runner'], ['walker', 'runner', 'runner', 'crawler'], ['walker', 'runner', 'runner', 'brute']];
  function holdReset() { Object.assign(hold, { w: 0, rest: 9, left: 0, todo: 0, t: 0, st: 'rest' }); try { hold.best = +localStorage.getItem(bestKey) || 0; } catch { /* no storage */ } if (boss()) for (const z of [...g.zs]) g.zx.kill0(z); }
  const waveSay = () => send('Wave', [hold.w, hold.left, Math.ceil(hold.rest), hold.st]);
  function waves(dt) {
    const m = M(), p = pal(); if (!boss() || m.state !== 'play' || !p) return; const alive = g.zs.filter(z => z.st !== 'dead'); if (g.dead && p.dead) return lose();
    if (hold.st === 'rest') { const a = Math.ceil(hold.rest); hold.rest -= dt; if (Math.ceil(hold.rest) !== a) waveSay(); if (hold.rest > 0) return; hold.w++; hold.st = 'on'; hold.todo = Math.round(6 + hold.w * 3.5); hold.left = hold.todo; hold.t = 0; waveSay(); waveOn(); return; }
    const left = hold.todo + alive.length; if (left !== hold.left) { hold.left = left; waveSay(); } if (!left) { hold.st = 'rest'; hold.rest = 14; waveSay(); waveOff(); return; }
    for (const z of alive) { z.hunt = 1; if (z.st === 'wander' || !(z.see > 0)) { const q = !g.dead && (p.dead || hyp(S.x - z.x, S.z - z.z) < hyp(p.x - z.x, p.z - z.z)) ? S : p; z.st = 'hunt'; z.see = 30; z.tx = q.x; z.tz = q.z; } const e = Math.min(hyp(S.x - z.x, S.z - z.z), hyp(p.x - z.x, p.z - z.z)); if (e > 120) { g.zx.kill0(z); hold.todo++; } }
    if ((hold.t -= dt) > 0 || !hold.todo || alive.length >= Math.min([14, 18, 24, 28][ctx.quality] ?? 18, 8 + hold.w * 2)) return; hold.t = .35; const c = R() < .5 || p.dead ? S : p; for (let i = 0; i < 8; i++) { const a = R() * 6.28, d = 34 + R() * 26, x = c.x + Math.sin(a) * d, z = c.z - Math.cos(a) * d; if (!ctx.exact(x, z) || app.solid?.(x, z, .6) || T.wet(x, z) > .5 || hyp(x - S.x, z - S.z) < 24 || hyp(x - p.x, z - p.z) < 24) continue; const rare = hold.w > 3 && R() < .07 ? L.bosses?.rare?.() : null, K = LEADS[Math.min(LEADS.length - 1, hold.w - 1)], q = g.spawn(x, z, rare || (hold.w % 5 === 0 && hold.todo % 6 === 0 ? 'brute' : pick(K))); if (!q) break; q.hp *= 1 + hold.w * .04; q.hunt = 1; q.st = 'hunt'; q.see = 30; q.tx = c.x; q.tz = c.z; hold.todo--; break; }
  }
  function waveOn() { g.snd.play('wave_start'); g.hud.title(`Wave ${hold.w}`, hold.w % 5 ? 'Stay close to each other' : 'The big ones are coming', 1); g.hud.objective(true); }
  function waveOff() { g.snd.play('objective'); g.hud.title(`Wave ${hold.w} is over`, 'Ammunition is on us. Look for the crates', 1); refill(true); if (!g.dead) G().hp = Math.min(100, G().hp + 40); else back(); for (const c of M().crates) if (!c.o) c.t = Math.min(c.t, 2); if (hold.w > hold.best) { hold.best = hold.w; try { localStorage.setItem(bestKey, hold.best); } catch { /* no storage */ } } g.hud.objective(true); }
  function lose() { const m = M(); if (m.state === 'over') return; if (boss()) { hold.st = 'lost'; waveSay(); } m.state = 'over'; g.hold(false); g.snd.play('die'); const w = Math.max(0, hold.w - 1); V.ask(w ? `You held out for ${w} ${w > 1 ? 'waves' : 'wave'}` : 'They got you both', `Wave ${hold.w} was the one. ${hold.best > w ? `Your best is ${hold.best}.` : w ? 'Your best so far.' : 'Stay close to each other next time.'}`); }

  // ------------------------------------------------------------------ a race
  const race = { pts: [], i: 0, j: 0, t0: 0, fin: [null, null], mark: null, bike: null }; const clockNow = () => performance.now() / 1000;
  /** the one who made the room picks the way: gates along the roads */
  function course() { const a = V.arena(); let b = null; for (let i = 0; i < 10 && (!b || b.l < 1250); i++) { const k = R() * 6.28, d = R() * 190, p = L.quests.path(a.x + Math.sin(k) * d, a.z - Math.cos(k) * d, 1500); if (!p) continue; let l = 0; for (let j = 1; j < p.length; j++) l += hyp(p[j][0] - p[j - 1][0], p[j][1] - p[j - 1][1]); if (!b || l > b.l) b = { p, l }; } if (!b) return [[a.x, a.z], [a.x + 60, a.z]]; const O = [b.p[0], b.p[Math.min(3, b.p.length - 1)]]; let acc = 0; for (let j = 1; j < b.p.length; j++) { acc += hyp(b.p[j][0] - b.p[j - 1][0], b.p[j][1] - b.p[j - 1][1]); if (acc > 150) { O.push(b.p[j]); acc = 0; } } const e = b.p[b.p.length - 1], q = O[O.length - 1]; if (hyp(e[0] - q[0], e[1] - q[1]) > 60) O.push(e); return O.map(v => [r1(v[0]), r1(v[1])]); }
  async function line(pts) { const m = M(); Object.assign(race, { dir: Math.atan2(pts[1][0] - pts[0][0], -(pts[1][1] - pts[0][1])), start: pts[0], pts: pts.slice(2), i: 0, j: 0, t0: 0, fin: [null, null] }); beacon(); if (L.riding()) L.dismount(); for (const r of G().rides) { L.parked.get(r)?.dispose(); L.parked.delete(r); } const at = i => { const k = i ? 1.5 : -1.5; return { x: r2(race.start[0] + Math.cos(race.dir) * k), z: r2(race.start[1] + Math.sin(race.dir) * k) }; }; G().rides = [0, 1].map(i => ({ k: 'dirt', l: i ? 'blue' : 'red', ...at(i), a: r2(race.dir), hp: 100, fuel: 100, own: 0, vid: i })); const q = at(m.me); T.goto({ x: q.x, z: q.z, heading: race.dir, snap: false, mode: 'walk' }); await app.ready(q.x, q.z, 220, 9000); if (M() !== m) return; race.bike = G().rides[m.me]; race.want = 1; beacon(); }
  const gate = (i = race.i) => race.pts[Math.min(i, race.pts.length - 1)];
  function beacon() { race.mark?.dispose(); race.mark = null; if (mode() !== 'race' || !race.pts.length || race.i >= race.pts.length) return; const [x, z] = gate(); race.mark = g.props0.beacon({ x, y: T.floor(x, z) ?? S.y - 1.6, z, color: race.i === race.pts.length - 1 ? '#f2b81f' : '#c77dff', h: 60, r: 4 }); }
  function reset() { const m = M(), at = race.i ? race.pts[race.i - 1] : race.start, n = gate(); if (L.riding()) L.dismount(); const r = race.bike; L.parked.get(r)?.dispose(); L.parked.delete(r); Object.assign(r, { x: at[0], z: at[1], a: r2(Math.atan2(n[0] - at[0], -(n[1] - at[1]))), hp: 100, fuel: 100 }); T.goto({ x: at[0], z: at[1], heading: r.a, snap: false, mode: 'walk' }); race.want = 1; void m; }
  function racing(dt) {
    const m = M(), q = L.riding(); if (race.want && L.parked.has(race.bike) && !q) { race.want = 0; L.mount(race.bike); } if (q && m.state !== 'play') q.v = 0; if (m.state !== 'play' || !race.pts.length) return; if (!race.t0) race.t0 = clockNow(); if (race.fin[m.me] != null) { if (race.fin[1 - m.me] == null && clockNow() - race.t0 - race.fin[m.me] > 50) result(); return; }
    const n = gate(), d = hyp(n[0] - S.x, n[1] - S.z); if (race.i < race.pts.length - 1) { const k = gate(race.i + 1); if (d > 13 && hyp(k[0] - S.x, k[1] - S.z) < 9) race.i++; } if (d < 13) { race.i++; g.snd.play('pickup'); if (q) { q.r.hp = 100; q.r.fuel = 100; } if (race.i >= race.pts.length) { const t = r2(clockNow() - race.t0); race.fin[m.me] = t; send('Fin', [t, m.round]); g.hud.title('Finished', `${t.toFixed(1)} seconds`, 1); if (race.fin[1 - m.me] != null) result(); } else send('Gate', race.i); beacon(); g.hud.objective(true); }
    if (!race.mark && ctx.exact(...gate())) beacon();
  }
  function result() { const m = M(); if (m.state === 'over') return; m.state = 'over'; const a = race.fin[m.me], b = race.fin[1 - m.me], won = a != null && (b == null || a <= b); g.snd.play(won ? 'objective' : 'die'); g.later(.9, () => M() === m && V.ask(won ? 'You won' : `${other()} won`, a == null ? `${other()} was there first.` : b == null ? `${a.toFixed(1)} seconds. ${other()} is still out there somewhere.` : `${a.toFixed(1)} seconds against ${b.toFixed(1)}.`)); }
  const toGo = (i, x, z) => { let l = 0; for (let k = race.pts.length - 1; k > i; k--) l += hyp(race.pts[k][0] - race.pts[k - 1][0], race.pts[k][1] - race.pts[k - 1][1]); const q = gate(i); return l + hyp(q[0] - x, q[1] - z); };

  // ------------------------------------------------------------------ the story, for the one who was invited
  /** everything of this town that is not the same everywhere */
  function world() { const q = G(), c = JSON.parse(JSON.stringify({ seed: q.seed, day: q.day, hours: q.hours, base: q.base || null, broke: q.broke || [], flat: q.flat || [], worn: q.worn || {}, pane: q.pane || {}, blast: q.blast || [], wreck: q.wreck || {}, open: q.open || {}, x: r2(S.x), z: r2(S.z), h: r2(S.heading), cars: (q.rides || []).filter(r => r.k === 'car' && Array.isArray(r.at)).map(r => r.at) })); return c; }
  function fresh(w, o) { const q = { day: w.day, hours: w.hours, base: w.base, broke: w.broke, flat: w.flat, worn: w.worn, pane: w.pane, blast: w.blast, wreck: w.wreck, open: w.open, seed: w.seed, gonecars: w.cars, x: w.x, z: w.z, h: w.h }; void o; return q; }

  // ------------------------------------------------------------------ what comes in
  function take(k, d) {
    const m = M(); switch (k) {
      case 'New': for (const e of d) make(e); break; case 'Now': now(d); break; case 'Gone': for (const [n, f] of d) { drop(n, f); strange.delete(n); } break; case 'Call': for (const [n, c] of d) { const e = puppets.get(n); if (e?.o3) for (const q in c) try { e.o3[q]?.(...c[q]); } catch { /* not that important */ } } break;
      case 'Who': for (const n of d) { const e = MIR.all.get(n); if (e) e.known = 0; else send('Gone', [[n, 0]]); } break; case 'Hit': if (boss()) theirHit(d); break; case 'Dead': m.kills++; g.hud.kill(); break;
      case 'Daze': if (boss()) { const e = MIR.all.get(d[0]), z = e && g.zs.find(z => z.id === idOf(g.Z, e)); if (z && z.st !== 'dead') L.bosses?.[d[1]]?.(z, ...d.slice(2)); } break;
      case 'Up': up(); break; case 'Do': if (boss() && story()) asPal(() => { const a = (L.quests.palActs?.() || []).find(a => a.t === d); if (a) { L.quests.forPal?.(a.f); } }); break;
      case 'Env': { env0 = d; const q = G(); if (Math.abs((q.hours ?? 0) - d.h) > .03) { const jump2 = Math.abs(q.hours - d.h) > .4; q.hours = d.h; if (jump2 || (m.hT = (m.hT || 0) + 1) % 4 === 0) g.setHour(d.h); } q.day = d.d; if (d.s[1] !== app.weather) app.setWeather(d.s[1]); if (d.s[0] !== app.season) app.setSeason(d.s[0]); g.hud.objective(d.o[0] !== m.head); m.head = d.o[0]; const a = JSON.stringify(d.A); if (a !== acts0) { acts0 = a; g.hud.refresh(); } break; }
      case 'Rides': theirRides(d); break; case 'Base': { const q = G(), b = d || null, o = q.base; q.base = b; if (!b || !o || o.id !== b.id) g.unbase?.(); else g.rebase?.(o, b); break; }
      case 'Sub': g.hud.sub(d[0], d[1]); break; case 'Title': g.hud.title(d[0], d[1], d[2]); if (d[3]) { refill(); g.snd.play('objective'); } break; case 'Toast': g.hud.toast(d); break; case 'Say': { const [n, x, z, v] = d; g.say({ x, z, inn: !!g.inside }, n, v); break; }
      case 'Look': { m.setup.looks[1 - m.me] = d; const p = m.p; if (p && !p.mate) { L.drop0(p); m.p = null; } else if (p) { L.folk.relook(); } break; }
      case 'Wave': { const was = hold.st; [hold.w, hold.left, hold.rest, hold.st] = d; if (hold.st !== was) { if (hold.st === 'on') waveOn(); else if (hold.st === 'rest' && hold.w) waveOff(); else if (hold.st === 'lost') lose(); } break; }
      case 'Gates': line(d).catch(e => console.warn('race', e)); break; case 'Gate': race.j = d; break; case 'Fin': if (d[1] !== m.round) break; race.fin[1 - m.me] = d[0]; race.j = race.pts.length; if (race.fin[m.me] != null) result(); else { g.hud.title(`${other()} is there`, `${d[0].toFixed(1)} seconds. Keep going`, 0); g.later(40, () => M() === m && m.state === 'play' && race.fin[m.me] == null && race.fin[1 - m.me] === d[0] && result()); } break;
    }
  }
  /** what stands around and can be ridden */
  function theirRides(D) { const q = G(), m = M(), my = L.riding()?.r, ids = new Set(D.map(d => d[0])), away = r => { L.parked.get(r)?.dispose(); L.parked.delete(r); }; for (const r of [...q.rides]) if (r !== my && !ids.has(r.vid) && r.vid !== m.foeRide && r.vid !== m.mine) { away(r); q.rides.splice(q.rides.indexOf(r), 1); } for (const [vid, k, l, x, z, a, hp, fuel] of D) { let r = q.rides.find(r => r.vid === vid); if (r === my && r) continue; if (!r) { r = k === 'car' ? { ...L.drive.unpack(l), vid } : { k, l, vid, own: 0 }; q.rides.push(r); } if (r.x == null || hyp(r.x - x, r.z - z) > .4) { away(r); Object.assign(r, { x, z, a }); } r.hp = Math.max(40, hp); r.fuel = Math.max(40, fuel); r.far = 0; } }

  // ------------------------------------------------------------------ beginning and end
  /** the friend stands next to you now: from here on your words and titles reach both phones */
  function open() {
    const m = M(); env0 = null; envS = rideS = baseS = ''; acts0 = ''; help = null; seatOn = false; puppets.clear(); strange.clear(); MIR.forget(); if (mode() === 'hold') holdReset(); if (!boss() || !story()) return;
    const me = isRae(G()) ? raeName(G()) : kenName(G()), H = g.hud; before(H, 'sub', (w, t) => send('Sub', [w === 'You' ? me : w, t])); before(H, 'title', (n, s, b) => { if (!H._big && !g.dead) send('Title', [n, s || '', b ? 1 : 0, 1]); }); before(H, 'nextLine', () => { if (H.speaker && H.said) send('Sub', [H.speaker === 'You' ? me : H.speaker, H.said]); }); before(H, 'talk', q => send('Sub', [q.name, q.text])); before(H, 'toast', t => { if (inQ) send('Toast', t); }); before(g, 'say', (z, n, v) => { if (z && z !== pal() && !z.net && /^gun|bark|growl|z_scream|z_brute|honk/.test(n)) send('Say', [n, r1(z.x), r1(z.z), v ?? 1], true); });
  }
  function close() { for (const f of wraps.splice(0).reverse()) f(); getOff(true); for (const n of [...puppets.keys()]) drop(n); race.mark?.dispose(); race.mark = null; race.pts = []; env0 = null; MIR.forget(); const h = help; help = null; if (h) h.end(); }
  function tick(dt) {
    const m = M(); if (!m || m.mode === 'fight') return; const b = m.buf[m.buf.length - 1]; m.in = b?.n || null; if (boss()) { if (m.mode === 'story' || m.mode === 'hold') out(dt); env(dt); waves(dt); } else glide(dt); if (m.mode === 'race') racing(dt);
    if (help) { const p = pal(); help.t -= dt; if (!g.dead) help = null; else if (help.t <= 0 || !p || p.dead || m.quietT > 6) { const f = help.end; help = null; f(); } }
    if (guest() && story() && m.state === 'play') { const p = pal(), r = L.riding(); if (r) m.mine = r.r.vid; const d = p && !g.dead ? hyp(p.x - S.x, p.z - S.z) : 0; m.lostT = d > 330 && !seatOn ? (m.lostT || 0) + dt : 0; if (m.lostT > 4) { m.lostT = 0; g.hud.toast(`${other()} is somewhere else now. Off you go.`); jump(); } if ((m.am = (m.am || 0) + dt) > 20) { m.am = 0; const q = G(), w = WEAPONS[g.eq]; if (w.ammo && (q.bag[w.ammo] || 0) < w.mag) { refill(); g.hud.toast(`${other()} hands you ammunition.`); } } }
  }
  const place = i => `${i}${['st', 'nd'][i - 1]} place`;
  function text() {
    const m = M(), p = pal(), n = other(), d = p ? hyp(p.x - S.x, p.z - S.z) : 0; if (m.state === 'load') return [MODE(), `Waiting for ${n}`]; if (m.lost) return [m.mode === 'story' && env0 ? env0.o[0] : MODE(), `No signal from ${n}`]; if (g.dead && m.back > 0) return ['You are down', `${n} can help you up. ${Math.ceil(m.back)} seconds`]; if (p?.dead) return [`${n} is down`, `Get there and help ${HIM(1 - m.me)} up`];
    if (m.mode === 'story') return env0 ? [env0.o[0], env0.k ? `${n} is talking to somebody` : m.in && m.in !== g.inside?.id ? `${n} went inside` : env0.o[1]] : [`With ${n}`, '']; if (m.mode === 'hold') return hold.st === 'rest' ? [hold.w ? `Wave ${hold.w} is over` : 'Get ready', `The next wave comes in ${Math.max(0, Math.ceil(hold.rest))}`] : [`Wave ${hold.w}`, `${hold.left} left`];
    if (m.mode === 'race') { if (!race.pts.length) return ['Bike race', 'Going to the start']; const a = toGo(race.i, S.x, S.z), b = p ? toGo(Math.min(race.j, race.pts.length - 1), p.x, p.z) : 0, f = race.fin[m.me] != null; if (m.state !== 'play') return ['Bike race', 'Get ready']; return f ? ['Finished', `Waiting for ${n}`] : [`Gate ${Math.min(race.i + 1, race.pts.length)} of ${race.pts.length}, ${place(a <= b ? 1 : 2)}`, `${n} is ${feet(Math.abs(a - b))} ${a <= b ? 'behind' : 'ahead'}`]; } return [`Out with ${n}`, d > 60 ? `${HE(1 - m.me)} is ${feet(d)} away` : 'No rules. Take whatever has wheels'];
  }
  const MODE = () => V.MODES[mode()]?.n || '';
  function target() { const m = M(), p = pal(); if (p && (p.dead || g.dead)) return p; if (m.mode === 'race') return race.fin[m.me] == null && race.pts.length ? { x: gate()[0], z: gate()[1] } : null; if (m.mode === 'story') return env0?.g ? { x: env0.g[0], z: env0.g[1] } : p; if (m.mode === 'hold') return p && hyp(p.x - S.x, p.z - S.z) > 40 ? p : null; return p && hyp(p.x - S.x, p.z - S.z) > 60 ? p : null; }
  function marks() { const m = M(), p = pal(), O = []; if (p && !p.hid) O.push({ x: p.x, z: p.z, t: p.name, c: she(1 - m.me) ? '#c2467f' : '#2d6fc2', k: 'man', far: 1, hot: p.dead ? 1 : 0 }); if (m.mode === 'race') race.pts.forEach((q, i) => { if (i >= race.i) O.push({ x: q[0], z: q[1], t: i === race.pts.length - 1 ? 'Finish' : '', c: i === race.i ? '#e08a00' : '#8a5bb5', k: 'site', small: i === race.i ? 0 : 1, far: i === race.i ? 1 : 0 }); }); else if (m.mode === 'story' && env0?.g) O.push({ x: env0.g[0], z: env0.g[1], t: env0.o[0], c: '#e08a00', k: 'goal', far: 1 }); return O; }
  const bar = () => { const b = guest() && story() && env0?.b; return b ? { f: b[0], l: b[1], t: b[2], boss: b[3] } : null; };
  return {
    vehicle: vehicleAt, out, take, tick, text, target, marks, bar, actions, died, back, save, up, open, close, world, fresh, hitOut, theirShot, course, line, holdReset, refill, hold, race, seat, puppets, glide,
    /** what the friend is to the dead: somebody they can see and bite */
    pal(z) { const m = M(), p = pal(); return m && m.mode !== 'fight' && p && !p.dead && !p.hid && m.guard0 !== 1 && !!p.inn === !!z.inn && m.state === 'play' ? p : null; },
    hurtPal(p, n, by) { const m = M(); if (!m || m.state !== 'play' || p.dead || p.gd) return; p.hit = .2; P().hitFlash(p.id); const e = by && by !== 'me' ? [...(by.man ? P() : by.wild ? L.A : g.Z)?.mir || []].find(q => q[0] === by.id)?.[1] : null; send('h', [r1(n), 0, 0, e ? e.n : 0, by ? r1(by.x ?? p.x) : 0, by ? r1(by.z ?? p.z) : 0]); },
    attacker: d => { const e = puppets.get(d[3]); return e ? e.z0 || e.o : d[4] ? { x: d[4], z: d[5], man: 1, px: 1 } : null; }, quest: v => { inQ = v; }, get passing() { return seatOn; }, /** how far back the camera stays from what you ride along in */ get far() { return seatOn ? SA : null; }, get seatNow() { if (!seatOn) return null; const r = theirRide(); return r ? seat(r.o, r.h, r.v) : null; }, daze(z, k, ...a) { send('Daze', [z.nid, k, ...a.map(v => typeof v === 'number' ? r2(v) : v)]); }, /** for the one whose story it is: what the box at the top says while one of you is down */ get note() { const p = pal(); return help ? ['You are down', `${other()} can help you up. ${Math.ceil(help.t)} seconds`] : p?.dead ? [`${other()} is down`, `Get there and help ${HIM(1 - M().me)} up`] : null; }, get helping() { return help; }, get work() { return guest() && env0?.w || 0; }, get label() { return mode() === 'story' ? env0 ? `Day ${env0.d}` : '' : mode() === 'hold' ? hold.best ? `Best: wave ${hold.best}` : 'Hold out' : MODE(); }, get env() { return env0; }, kenLook, raeLook, RAE
  };
}
