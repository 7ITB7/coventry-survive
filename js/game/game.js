// Survive mode. create(app) -> game. Loaded on demand from the interface; free travel is untouched while it is off.
import { ITEMS, WEAPONS, LOOT, NO_GUNS, RECIPES, BUILD, PLACES, STEPS } from './data.js';
import createHud from './hud.js';
import createLife from './life.js';
const SWING = { fists: .5, knife: .5, hammer: .58, crowbar: .62, machete: .6, torch: .55, bat: .72, axe: .85, spear: .65 };
const KEY = 'coventry3d.survive', DAY = 24, HOUR = 46; // real seconds per game hour
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = a => { a = (a + Math.PI) % (2 * Math.PI); return a < 0 ? a + Math.PI : a - Math.PI; }, hyp = Math.hypot;
const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const rng = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const polyDist = (P, x, z) => { let c = false, m = 1e9; for (let i = 0, n = P.length, j = n - 2; i < n; j = i, i += 2) { const ax = P[j], az = P[j + 1], bx = P[i], bz = P[i + 1]; if ((bz > z) !== (az > z) && x < (ax - bx) * (z - bz) / (az - bz) + bx) c = !c; const dx = bx - ax, dz = bz - az, k = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1); m = Math.min(m, hyp(ax + dx * k - x, az + dz * k - z)); } return c ? 0 : m; };
const side = (ax, az, bx, bz, px, pz) => (bx - ax) * (pz - az) - (bz - az) * (px - ax);
const cross = (a, b, c, d) => side(...a, ...b, ...c) * side(...a, ...b, ...d) < 0 && side(...c, ...d, ...a) * side(...c, ...d, ...b) < 0;

export default async function create(app, progress = () => { }) {
  const { ctx } = app, { THREE } = ctx, T = app.travel, S = T.state, root = document.getElementById('ui');
  progress(.1); const [zm, gm, im, sm] = await Promise.all([import('./zombies_gfx.js'), import('./gear_gfx.js'), import('./interior.js'), import('./sound.js')]);
  progress(.3); const Z = await zm.default(ctx, { max: 36 }); ctx.scene.add(Z.group); progress(.65);
  const view = gm.createView(ctx), props = gm.createWorld(ctx), ints = im.default(ctx), snd = sm.default(app); await view.ready; progress(.9); view.visible = false;
  let G = null, active = false, paused = false, inside = null, store = null, storeRef = null;
  const V = new THREE.Vector3(), V2 = new THREE.Vector3(), F = new THREE.Vector3();
  const now = { t: 0, slow: 0, spawn: 0, save: 0, clock: 0, step: 0 }, timers = [];
  const later = (s, f) => timers.push({ t: s, f });

  // ------------------------------------------------------------------ save
  const fresh = (o = {}) => ({ v: 1, seed: (Math.random() * 1e9) | 0, day: 1, hours: 9, hp: 100, sta: 100, food: 78, water: 72, bag: { bar: 1, water: 1, bandage: 1 }, stash: {}, wp: [], melee: null, gun: null, eq: 'fists', mag: {}, opened: {}, base: null, truck: null, step: 0, kills: 0, wave: 0, dead: 0, ...o });
  const readLocal = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
  /** The page keeps the game with the player's Claude account when it can, and always in this browser. */
  async function openStore() {
    if (store || !window.claude?.use) return; try { const lim = new Promise(r => setTimeout(() => r(null), 9000)); const [db, user] = await Promise.race([Promise.all([window.claude.use('db'), window.claude.use('user')]), lim]) || []; if (!db || !user) return; const id = await user.id(); if (!id) return; storeRef = db.doc('data/users/' + id + '/survive'); store = db; } catch (e) { console.warn('save store', String(e).slice(0, 120)); }
  }
  let lastRemote = 0, writing = false; const newer = (a, b) => !a ? b : !b ? a : (a.at || 0) >= (b.at || 0) ? a : b;
  async function loadSave() { let a = readLocal(); if (a?.v !== 1) a = null; await openStore(); if (storeRef) try { const s = await Promise.race([storeRef.get(), new Promise(r => setTimeout(() => r(null), 7000))]); const d = s?.exists ? JSON.parse(s.data().json) : null; a = newer(a, d?.v === 1 ? d : null); } catch { /* keep the local one */ } return a; }
  function save(force) {
    if (!G) return; now.save = 0; if (!inside) { G.x = S.x; G.z = S.z; G.h = S.heading; } G.at = Date.now(); const j = JSON.stringify(G); try { localStorage.setItem(KEY, j); } catch { /* storage may be blocked */ }
    if (storeRef && !writing && (force || Date.now() - lastRemote > 25000)) { writing = true; lastRemote = Date.now(); Promise.resolve(storeRef.set({ json: j })).catch(() => { }).finally(() => writing = false); }
  }

  // ------------------------------------------------------------------ what the living half (life.js) sees of the game
  let life = null, swingRate = 1, working = 0; const LK = k => life ? life[k] : null, riding = () => life?.riding || null;
  const link = { get G() { return G; }, get zs() { return zs; }, get inside() { return inside; }, get dead() { return dead; }, get aim() { return aim; }, get eq() { return G.eq; }, get holding() { return holding; }, hold: v => holding = v, get reloading() { return reloading > 0; }, get swinging() { return swinging; }, get swingRate() { return swingRate; }, get working() { return working; }, get halt() { return halted; }, get hud() { return hud; }, snd, props, hash, night: () => night(), recs: t => recs(t),
    foes: () => life ? [...zs, ...life.hostiles(), ...life.beasts.filter(b => b.st === 'angry')] : zs, foeAlive: q => zs.includes(q) || life.men.includes(q) || life.beasts.includes(q), damage: (...a) => damage(...a), hurt: (...a) => hurt(...a), say: (...a) => say(...a), noise: (...a) => noise(...a), later, buzz: n => buzz(n), shake: v => shake = Math.max(shake, v), fence: (a, b, c, d, me) => !!fenceAt(a, b, c, d, me !== false),
    has: n => has(n), take: n => take(n), add: (k, n) => add(k, n), addWeapon: i => addWeapon(i), setAim: v => setAim(v), cancelPlace: () => placing && cancelPlace(), save: f => save(f), spawn: (...a) => spawn(...a), setWay: w => game.setWay(w), where: f => { const dx = f.x - S.x, dz = f.z - S.z, m = hyp(dx, dz) / 1609, D = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'][Math.round(((Math.atan2(dx, -dz) + 6.2832) % 6.2832) / .7854) % 8]; return m < .15 ? 'right here' : `${m.toFixed(1)} miles ${D} of here`; } };
  let halted = false;

  // ------------------------------------------------------------------ bag
  const cap = () => 50 + (G.pack || 0), weight = () => Object.entries(G.bag).reduce((a, [k, n]) => a + ITEMS[k].w * n, 0) + G.wp.length * 1.5;
  const has = need => Object.entries(need).every(([k, n]) => (G.bag[k] || 0) + (nearBase() ? G.stash[k] || 0 : 0) >= n);
  function add(k, n) { const room = ITEMS[k].k === 'quest' ? n : Math.floor((cap() - weight()) / ITEMS[k].w + 1e-6), m = clamp(n, 0, Math.max(0, room)); if (m) G.bag[k] = (G.bag[k] || 0) + m; return m; }
  function take(need) { for (let [k, n] of Object.entries(need)) for (const b of [G.bag, G.stash]) { const m = Math.min(n, b[k] || 0); if (m) { b[k] -= m; if (!b[k]) delete b[k]; n -= m; } } }
  const nearBase = () => G.base && !inside && hyp(S.x - G.base.x, S.z - G.base.z) < 26 || inside && G.base?.id === inside.id;
  const wname = w => WEAPONS[w.id].n, best = t => G.wp.filter(w => WEAPONS[w.id].t === t).sort((a, b) => WEAPONS[b.id].rank - WEAPONS[a.id].rank)[0];
  function addWeapon(id) {
    const d = WEAPONS[id], old = G.wp.find(w => w.id === id); if (old) { if (d.t === 'gun') { add(d.ammo, d.mag); return `${d.n} rounds`; } old.dur = d.dur; return `${d.n} (kept the better one)`; }
    G.wp.push({ id, dur: d.dur || 0 }); if (d.t === 'gun') { G.mag[id] = Math.ceil(d.mag / 2); if (!G.gun || WEAPONS[G.gun].rank < d.rank) G.gun = id; } else if (!G.melee || WEAPONS[G.melee].rank < d.rank) { const on = G.eq === G.melee || G.eq === 'fists'; G.melee = id; if (on) equip(id); } if (G.eq === 'fists') equip(id);
    snd.play('pickup_weapon'); if (STEPS[G.step].id === 'arm') advance(); return d.n;
  }
  function equip(id, quiet) { if (!id) id = 'fists'; setAim(false); G.eq = id; view.set(id); if (!quiet) snd.play('ui_tap', { vol: .6 }); hud.weapon(); }
  function swap() { const a = G.melee || 'fists', b = G.gun; equip(G.eq === b || !b ? a : b); }
  function use(k) {
    const d = ITEMS[k]; if (!(G.bag[k] > 0) || busy()) return; if (d.k === 'food' || d.k === 'drink') { G.food = clamp(G.food + (d.food || 0), 0, 100); G.water = clamp(G.water + (d.water || 0), 0, 100); snd.play(d.k === 'drink' ? 'drink' : 'eat'); } else if (d.k === 'med') { if (G.hp >= 99) { hud.toast('You are not hurt.'); return; } G.hp = Math.min(100, G.hp + d.hp); snd.play('bandage'); }
    else if (k === 'gas') { const nr = life?.nearRide(4); if (nr) { nr.fuel = Math.min(100, nr.fuel + 60); snd.play('water'); hud.toast('Tank at ' + Math.round(nr.fuel) + '%.'); if (!--G.bag[k]) delete G.bag[k]; hud.bagDirty(); return; } if (!truckNear(6)) { hud.toast('Stand by a quad, dirt bike or truck to fill it.'); return; } G.truck.fuel = Math.min(100, G.truck.fuel + 45); snd.play('water'); hud.toast('The truck has more gas.'); } else return;
    if (!--G.bag[k]) delete G.bag[k]; hud.vitals(); hud.bagDirty();
  }
  function drop(k, all) { const n = all ? G.bag[k] : 1; if (!n) return; if (nearBase() && baseHas('stash')) { G.stash[k] = (G.stash[k] || 0) + n; } G.bag[k] -= n; if (G.bag[k] <= 0) delete G.bag[k]; hud.bagDirty(); }
  function unstash(k) { const n = add(k, G.stash[k] || 0); G.stash[k] -= n; if (!G.stash[k]) delete G.stash[k]; if (!n) hud.toast('Your bag is full.'); hud.bagDirty(); }
  const byFire = () => !!G.base && !inside && G.base.items.some(i => i.k === 'campfire' && hyp(i.x - S.x, i.z - S.z) < 6);
  function craft(r) { if (r.fire && !byFire()) return; if (!has(r.need) || (r.bench && !(nearBase() && baseHas('workbench')))) return; take(r.need); snd.play('craft'); if (r.weapon) addWeapon(r.weapon); else for (const [k, n] of Object.entries(r.get)) add(k, n); hud.bagDirty(); }

  // ------------------------------------------------------------------ buildings
  const recs = tile => { if (tile.user.grec) return tile.user.grec; const m = new Map(), s = tile.sec?.BLD; if (s) try { for (const b of JSON.parse(new TextDecoder().decode(new Uint8Array(s.buf, s.off, s.len).slice()).replace(/[\0\s]+$/, '')).b) m.set(b.id, b); } catch (e) { console.warn('bld', String(e)); } return tile.user.grec = m; };
  const placeNames = new Map((app.world?.landmarks?.places || []).filter(p => p.b).map(p => [p.b, p.name])), CLS = { house: 'the house', garage: 'the garage', shed: 'the shed', barn: 'the barn', commercial: 'the store', industrial: 'the workshop', church: 'the church', school: 'the school', civic: 'the building', greenhouse: 'the greenhouse', mobile: 'the trailer', apartment: 'the apartments' };
  const title = s => s && s.replace(/\w\S*/g, w => w[0].toUpperCase() + w.slice(1).toLowerCase());
  const bname = b => placeNames.get(b.id) || (b.st && CLS[b.c] ? `${CLS[b.c]} on ${title(b.st)}` : CLS[b.c] || 'the building');
  function nearBuilding(x, z, max = 2.6) { let r = null, bd = max; app.stream.each(t => { const lx = x - t.cx, lz = z - t.cz; if (Math.abs(lx) > 290 || Math.abs(lz) > 290) return; for (const f of t.user.houses?.foot || []) { const b = f.bb; if (lx < b[0] - max || lx > b[2] + max || lz < b[1] - max || lz > b[3] + max) continue; const d = polyDist(f.poly, lx, lz); if (d < bd) { const q = recs(t).get(f.id); if (!q || q.c === 'canopy') continue; bd = d; r = { b: q, tile: t, foot: f, d }; } } }); return r; }
  let moving = false;
  async function enter(q) {
    if (moving) return; moving = true; setAim(false); snd.play('door_open'); await hud.fade(true); const seen = new Set((G.opened[q.b.id] || []).map(i => q.b.id + ':' + i));
    let I = null; try { I = await ints.build(q.b, q.tile, { seed: G.seed ^ hash(q.b.id), looted: seen }); } catch (e) { console.error('inside', e); } if (!I) { hud.toast('The door will not open.'); await hud.fade(false); moving = false; return; }
    inside = { id: q.b.id, b: q.b, tile: q.tile, I, from: { x: S.x, z: S.z, h: S.heading }, siege: 0, looks: 0 }; T.hook.inside = true; T.hook.solid = I.solid; T.hook.floor = I.floor; T.goto({ x: I.entry.x, z: I.entry.z, heading: I.entry.h, snap: false, mode: 'walk' });
    const r = rng(G.seed ^ hash(q.b.id + 'z')), been = seen.size > 0 || G.base?.id === q.b.id || G.opened[q.b.id]; if (!been) { const p = G.step < 1 ? 0 : clamp(.32 + G.day * .06, 0, .75); for (const s of I.spawnPoints) if (zs.filter(z => z.inn).length < 3 && r() < p) { const z = spawn(s.x, s.z, r() < .2 && G.day > 2 ? 'runner' : 'walker'); if (z) { z.inn = true; z.h = r() * 6; z.st = 'idle'; } } G.opened[q.b.id] = []; }
    dim(); snd.play('door_close', { delay: .3 }); await hud.fade(false); moving = false; hud.refresh();
  }
  async function leave() {
    if (!inside || moving) return; moving = true; snd.play('door_open'); await hud.fade(true); const q = inside; for (const z of [...zs]) if (z.inn) kill0(z); inside = null; T.hook.inside = false; T.hook.solid = solidOut; T.hook.floor = null; q.I.dispose();
    T.goto({ x: q.from.x, z: q.from.z, heading: wrap(q.from.h + Math.PI), snap: false, mode: 'walk' }); dim(); await hud.fade(false); moving = false; hud.refresh();
  }
  function dim() { const k = inside ? clamp(1.05 - inside.I.dark * .8, .25, 1) : 1; life?.setDim(k); Z.group.traverse(o => { if (o.isMesh && o.material?.isMeshStandardMaterial) o.material.color.setScalar(k); }); view.group.traverse(o => { if (o.material?.isMeshStandardMaterial) o.material.color.setScalar(k); }); }

  // ------------------------------------------------------------------ searching
  let search = null; const kindOf = s => (/store|stock/i.test(s.label) && s.kind === 'shelf') ? 'store' : LOOT[s.kind] ? s.kind : 'bin';
  function startSearch(s) { search = { s, t: 0, d: 1.9, x: S.x, z: S.z }; snd.play('search'); noise(S.x, S.z, 5); }
  function finishSearch() {
    const s = search.s, I = inside.I, id = inside.id, n = +s.id.split(':')[1]; search = null; I.setOpened(s.id); const op = G.opened[id] || (G.opened[id] = []); op.push(n); const r = rng(G.seed ^ hash(s.id)), out = []; let full = false;
    const st = STEPS[G.step], pl = st.p && PLACES[st.p]; if (pl && st.item && pl.id === id && st.item !== 'gas') { add(st.item, 1); out.push(ITEMS[st.item].n); snd.play('objective'); }
    if (pl && st.item === 'gas' && pl.id === id && (G.bag.gas || 0) < 2) { add('gas', 1); out.push('Gas can'); }
    let tab = LOOT[kindOf(s)]; if (NO_GUNS.test(inside.b.c)) tab = tab.filter(e => !(e[0][0] === '!' && WEAPONS[e[0].slice(1)].t === 'gun') && ITEMS[e[0]]?.k !== 'ammo');
    if (st.id === 'arm' && op.length >= 2 && !G.wp.length) out.push(addWeapon(/garage|shed|barn/.test(inside.b.c) ? 'hammer' : op.length % 2 ? 'knife' : 'bat'));
    const rolls = 1 + (r() < .55) + (r() < .2), sum = tab.reduce((a, e) => a + e[1], 0); const got = new Set();
    for (let i = 0; i < rolls; i++) { let u = r() * sum, e = tab[0]; for (const q of tab) { if ((u -= q[1]) <= 0) { e = q; break; } } if (!e[0] || got.has(e[0])) continue; got.add(e[0]); if (e[0][0] === '!') { out.push(addWeapon(e[0].slice(1))); continue; } const want = e[2] + Math.floor(r() * (e[3] - e[2] + 1)), m = add(e[0], want); if (m) out.push(m > 1 ? `${m} ${ITEMS[e[0]].n.toLowerCase()}` : ITEMS[e[0]].n); if (m < want) full = true; }
    if (out.length) snd.play('pickup'); hud.found(out, full); if (!G.pack && op.length > 1 && r() < .05) { G.pack = 25; hud.toast('Found a hiking pack. You can carry more.'); } check(); hud.vitals(); save();
  }

  // ------------------------------------------------------------------ zombies
  const zs = []; let corpses = 0; const HP = { walker: 88, runner: 62, crawler: 55, brute: 240 }, DMG = { walker: 9, runner: 11, crawler: 8, brute: 22 };
  const night = () => G.hours >= 20 || G.hours < 5.6, dark = () => ctx.u.uNight.value;
  const capZ = () => [14, 20, 26, 32][ctx.quality] || 20;
  function spawn(x, z, kind) { const id = Z.spawn({ seed: (Math.random() * 1e9) | 0, kind }); if (id < 0) return null; const y = inside ? inside.I.floor(x, z) : app.height(x, z); if (y == null) { Z.remove(id); return null; } const q = { id, kind, x, z, y, h: Math.random() * 6.28, hp: HP[kind] * (1 + G.day * .03), st: 'wander', tx: x, tz: z, t: Math.random() * 3, see: 0, hit: 0, atk: 0, bend: 0, bt: 0, spd: kind === 'runner' ? 3.7 + Math.random() * .8 : kind === 'brute' ? 1.5 : kind === 'crawler' ? .55 : 1.05 + Math.random() * .65, an: 'idle', rate: 1, vx: 0, vz: 0, inn: false, think: Math.random() * .4, groan: 2 + Math.random() * 9 }; zs.push(q); return q; }
  function kill0(z) { const i = zs.indexOf(z); if (i >= 0) zs.splice(i, 1); Z.remove(z.id); }
  const pickKind = () => { const r = Math.random(), d = G.day; return r < .06 ? 'crawler' : r < .06 + Math.min(.28, (d - 1) * .05 + (night() ? .06 : 0)) ? 'runner' : d > 3 && r > .955 ? 'brute' : 'walker'; };
  function density() { let n = 0; app.stream.each(t => { const lx = S.x - t.cx, lz = S.z - t.cz; if (Math.abs(lx) > 400 || Math.abs(lz) > 400) return; for (const f of t.user.houses?.foot || []) { const a = (f.bb[0] + f.bb[2]) / 2 - lx, b = (f.bb[1] + f.bb[3]) / 2 - lz; if (a * a + b * b < 14400) n++; } }); return n; }
  let dens = 4;
  function spawning(dt) {
    now.spawn -= dt; if (now.spawn > 0 || inside && zs.length > 10) return; now.spawn = .8; const drv = S.mode === 'drive', out = zs.filter(z => !z.inn && z.st !== 'dead'), wave = G.wave > 0, fast = drv || (riding() && Math.abs(riding().v) > 5); if (Math.random() < .2) dens = density();
    const grace = G.step < 1 ? .35 : G.step < 3 ? .6 : 1, want = Math.min(capZ(), Math.round((3 + Math.min(13, dens * .55)) * (night() ? 1.6 : 1) * grace * (1 + (G.day - 1) * .06) * (fast ? .8 : 1))) + (wave ? 8 : 0);
    if (out.length < Math.min(capZ(), want)) {
      for (let k = 0; k < 6; k++) { const wv = wave && G.base, cx = wv ? G.base.x : S.x, cz = wv ? G.base.z : S.z, a = fast && S.speed > 4 ? S.heading + (Math.random() - .5) * 1.1 : Math.random() * 6.283, d = fast ? 90 + Math.random() * 70 : wv ? 42 + Math.random() * 25 : 48 + Math.random() * 45, x = cx + Math.sin(a) * d, z = cz - Math.cos(a) * d, rel = Math.abs(wrap(Math.atan2(x - S.x, -(z - S.z)) - S.heading)), dp = hyp(x - S.x, z - S.z);
        if (dp < 32 || (!fast && rel < .75 && dp < 70 && dark() < .5) || !ctx.exact(x, z) || app.solid?.(x, z, .6) || T.wet(x, z) > .5 || life?.fortSolid(x, z, 1) || life?.peace(x, z) && Math.random() < .7 || inYard(x, z)) continue; const q = spawn(x, z, pickKind()); if (!q) break; if (wv) { q.wave = 1; q.tx = cx; q.tz = cz; q.st = 'hunt'; q.see = 30; G.wave--; } break; }
    }
    else if (wave && G.base) { const q = out.find(z => !z.wave && z.st === 'wander'); if (q) { q.wave = 1; G.wave--; } }
    for (const z of [...zs]) if (!z.inn && z.st !== 'dead' && hyp(z.x - S.x, z.z - S.z) > (z.wave ? 170 : 135)) kill0(z);
  }
  const inYard = (x, z) => { if (life) for (const f of life.forts.values()) if (f.o.inside(x, z)) return true; return false; };
  /** everything within r metres hears it and comes to look */
  function noise(x, z, r) { if (inside) r *= .6; else life?.scare(x, z, r); for (const q of zs) { if (q.st === 'dead' || !!q.inn !== !!inside && r < 20) continue; const d = hyp(q.x - x, q.z - z); if (d < r && q.st !== 'chase') { const e = d * .12; q.tx = x + (Math.random() - .5) * e; q.tz = z + (Math.random() - .5) * e; q.st = 'hunt'; q.see = 9 + r * .06; } } }
  const clear = (x0, z0, x1, z1) => { const f = inside ? inside.I.solid : app.solid; if (!f) return true; const d = hyp(x1 - x0, z1 - z0), n = Math.min(14, Math.ceil(d / 1.1)); for (let i = 1; i < n; i++) if (f(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n, .05)) return false; return true; };
  const goal = { x: 0, z: 0 };
  function think(z) {
    const same = !!z.inn === !!inside, dx = S.x - z.x, dz = S.z - z.z, d = hyp(dx, dz); let sees = false;
    if (same && S.mode !== 'fly') { const inFront = Math.cos(z.h) * -dz + Math.sin(z.h) * dx > d * .25, dk = dark(), far = S.mode === 'drive' ? 45 : (inFront ? 26 : 9) * (1 - dk * .35) + (dk > .4 && !inside ? 6 : 0); sees = d < 3 || d < far && clear(z.x, z.z, S.x, S.z); }
    if (sees) { if (z.st !== 'chase') { z.st = 'chase'; if (Math.random() < .7) say(z, 'z_alert'); for (const q of zs) if (q !== z && q.st === 'wander' && hyp(q.x - z.x, q.z - z.z) < 9) { q.st = 'hunt'; q.tx = S.x; q.tz = S.z; q.see = 6; } } z.see = 7; z.tx = S.x; z.tz = S.z; }
    else if (z.st === 'chase' && !z.inn && inside) { z.tx = inside.from.x; z.tz = inside.from.z; }
    z.foe = null; if (life) { const q = life.prey(z, sees ? Math.min(d * .9, 9) : 9); if (q) { z.foe = q; if (z.st === 'wander') z.st = 'hunt'; z.see = Math.max(z.see, 3); if (!sees) { z.tx = q.x; z.tz = q.z; } } }
    if (z.wave && z.st !== 'chase' && !z.foe) { z.st = 'hunt'; z.see = 20; const a = inside && inside.id === G.base?.id ? inside.from : hyp(S.x - G.base?.x, S.z - G.base?.z) < 60 ? S : G.base || S; z.tx = a.x; z.tz = a.z; }
  }
  const say = (z, n, v = 1) => { const dx = z.x - S.x, dz = z.z - S.z, d = hyp(dx, dz); snd.play(n, { dist: d, pan: clamp(Math.sin(Math.atan2(dx, -dz) - S.heading) * Math.min(1, d / 3), -1, 1), vol: v * (!!z.inn !== !!inside ? .35 : 1) }); };
  /** is this spot within the walls of the building we are in? */
  const within = (x, z, m = 0) => { const p = inside.I.toLocal(x, z); return p[0] > -m && p[1] > -m && p[0] < inside.I.W + m && p[1] < inside.I.D + m; };
  function stepZ(z, dt) {
    if (inside && !z.inn && !moving && z.st !== 'dead' && within(z.x, z.z, .1)) { // the rooms can reach a little past the house you see from the street: whoever stands there is in the room with you
      if (inside.I.solid(z.x, z.z, .25)) { z.x = inside.I.entry.x; z.z = inside.I.entry.z; } z.inn = true; z.y = inside.I.floor(z.x, z.z); z.wall = null; z.st = 'chase'; z.see = 6; }
    if (z.st === 'dead') { z.t -= dt; if (z.t <= 0) { Z.fade(z.id); zs.splice(zs.indexOf(z), 1); } else Z.set(z.id, z.x, z.y, z.z, z.h, 'die', 1); return; }
    z.think -= dt; if (z.think <= 0) { z.think = .3 + Math.random() * .25; think(z); } z.see -= dt; z.t -= dt; z.groan -= dt; if (z.groan < 0) { z.groan = 6 + Math.random() * 12; if (hyp(z.x - S.x, z.z - S.z) < 45) say(z, z.kind === 'brute' ? 'z_brute' : 'z_idle', .8); }
    const f = z.inn ? inside?.I.solid : solidZ; let sp = 0, an = 'idle', rate = 1;
    if (z.hit > 0) { z.hit -= dt; an = 'hit'; z.x += z.vx * dt; z.z += z.vz * dt; if (f?.(z.x, z.z, .3)) { z.x -= z.vx * dt; z.z -= z.vz * dt; } z.vx *= .9; z.vz *= .9; }
    else {
      if (z.see <= 0 && z.st !== 'wander') { z.st = 'wander'; z.t = 0; } if (z.st === 'wander') { if (z.t <= 0) { z.t = 5 + Math.random() * 9; const a = Math.random() * 6.28, d = Math.random() < .4 ? 0 : 3 + Math.random() * 9; z.tx = z.x + Math.sin(a) * d; z.tz = z.z - Math.cos(a) * d; } }
      goal.x = z.tx; goal.z = z.tz; const same = !!z.inn === !!inside; if (z.st === 'chase' && same && z.see > 5.5) { goal.x = S.x; goal.z = S.z; } const fo = z.foe && z.foe.st !== 'dead' && z.foe.st !== 'down' ? z.foe : null; if (fo) { goal.x = fo.x; goal.z = fo.z; } let dx = goal.x - z.x, dz = goal.z - z.z; const d = hyp(dx, dz), dp = fo ? hyp(fo.x - z.x, fo.z - z.z) : same ? hyp(S.x - z.x, S.z - z.z) : 99, slowly = fo || S.mode !== 'drive' && !(riding() && Math.abs(riding().v) > 4.5), reach = z.kind === 'brute' ? 1.45 : 1.15;
      if (z.atk > 0) { z.atk -= dt; an = 'attack'; rate = z.kind === 'runner' ? 1.25 : 1; if (z.land > 0 && (z.land -= dt) <= 0) { if (z.wall) hitWall(z.wall, z); else if (fo) { if (dp < reach + .6) life.bite(fo, DMG[z.kind] * (.8 + Math.random() * .4), z); } else if (slowly && dp < reach + .5 && !dead) hurt(DMG[z.kind] * (.8 + Math.random() * .4), z); } if (z.atk <= 0) z.wall = null; else if (!z.wall) { const h = Math.atan2((fo || S).x - z.x, -((fo || S).z - z.z)); z.h += clamp(wrap(h - z.h), -4 * dt, 4 * dt); } if (z.wall) an = 'climb'; }
      else if (dp < reach && (fo || z.st === 'chase' && slowly && !dead)) { z.atk = 1.15 / (z.kind === 'runner' ? 1.25 : 1); z.land = .46 / (z.kind === 'runner' ? 1.25 : 1); say(z, 'z_attack'); }
      else if (d > .5) {
        const hunting = z.st !== 'wander'; sp = hunting ? z.spd * (night() ? 1.18 : 1) : Math.min(.55, z.spd * .5); if (z.inn) sp = Math.min(sp, 2.1); let want = Math.atan2(dx, -dz) + z.bend; if (z.bt > 0 && (z.bt -= dt) <= 0) z.bend = 0;
        z.h += clamp(wrap(want - z.h), -3.4 * dt, 3.4 * dt); const c = Math.sin(z.h) * sp * dt, e = -Math.cos(z.h) * sp * dt, look = .55; let nx = z.x + c, nz = z.z + e;
        const w = !z.inn && fenceAt(z.x, z.z, z.x + Math.sin(z.h) * .7, z.z - Math.cos(z.h) * .7); if (w && hunting) { z.wall = w; z.atk = 1; z.land = .4; sp = 0; } else if (w) { z.h += 2.2; z.t = 0; sp = 0; }
        else if (f && f(z.x + Math.sin(z.h) * look, z.z - Math.cos(z.h) * look, .32)) { const b = z.bend || (Math.random() < .5 ? -1 : 1) * .6; let ok = false; for (const a of [b, b * 2, -b * 1.5, b * 3.2, -b * 3]) { const hh = Math.atan2(dx, -dz) + a; if (!f(z.x + Math.sin(hh) * look, z.z - Math.cos(hh) * look, .32)) { z.bend = a; z.bt = .9 + Math.random(); ok = true; break; } } if (!ok) { z.bend = Math.PI; z.bt = .8; } if (f(nx, nz, .28)) { nx = z.x; nz = z.z; } }
        for (const q of zs) { if (q === z || q.st === 'dead' || q.inn !== z.inn) continue; const ax = nx - q.x, az = nz - q.z, dd = ax * ax + az * az; if (dd < .5 && dd > 1e-4) { const k = (.707 - Math.sqrt(dd)) / Math.sqrt(dd) * .25; const px = nx + ax * k, pz = nz + az * k; if (!f || !f(px, pz, .28)) { nx = px; nz = pz; } } }
        if (sp) { z.x = nx; z.z = nz; an = sp > 2.4 ? 'run' : 'walk'; rate = sp; }
      }
      if (inside && !z.inn && (z.st === 'chase' || z.wave) && hyp(z.x - inside.from.x, z.z - inside.from.z) < 3) { inside.near = (inside.near || 0) + 1; an = z.atk > 0 ? an : 'climb'; }
    }
    const y = z.inn && inside ? inside.I.floor(z.x, z.z) : inside ? app.height(z.x, z.z) : T.floor(z.x, z.z); if (y != null) z.y = Math.abs(y - z.y) > 2 ? y : z.y + (y - z.y) * Math.min(1, dt * 12); if (z.an !== an) z.an = an; Z.set(z.id, z.x, z.y, z.z, z.h, an, rate);
  }
  function damage(z, dmg, head, kx, kz, gun, by) {
    if (z.st === 'dead') return; if (z.man || z.wild) { life.hit(z, dmg * (head ? 1.6 : 1), by || 'me'); return; } z.hp -= dmg; const k = z.kind === 'brute' ? .3 : 1; z.vx = kx * (gun ? 2.2 : 2.8) * k; z.vz = kz * (gun ? 2.2 : 2.8) * k; Z.hitFlash(z.id); Z.headPos(z.id, V2); Z.blood(V2.x, V2.y - (head ? 0 : .35), V2.z, kx, kz); z.see = 9; if (by) { if (!z.foe && !by.tower) z.foe = by; if (z.st === 'wander') z.st = 'hunt'; } else if (z.st !== 'chase') { z.st = 'chase'; z.tx = S.x; z.tz = S.z; }
    if (z.hp <= 0) { z.st = 'dead'; z.t = 11; z.atk = 0; if (!by || by.dog) G.kills++; say(z, 'z_die'); life?.jobKill(z); const D = zs.filter(q => q.st === 'dead'); if (D.length > 9) D.sort((a, b) => a.t - b.t)[0].t = 0; if (!by) hud.kill(); if (z.wave && !G.wave && !zs.some(q => q.wave && q.st !== 'dead')) hud.toast('That was the last of them. For now.'); }
    else { if (z.kind !== 'brute' || Math.random() < .3) { z.hit = .5; z.atk = 0; z.wall = null; } if (Math.random() < .6) say(z, 'z_hurt'); }
  }

  // ------------------------------------------------------------------ player
  let aim = false, swinging = 0, reloading = 0, holding = false, dead = false, hurtT = 0, shake = 0, kick = 0, bobT = 0; const busy = () => reloading > 0 || swinging > 0;
  function hurt(d, z) { if (dead || !active) return; G.hp -= d; hurtT = 1; shake = .5; snd.play('hurt'); search = null; hud.hurt(z ? wrap(Math.atan2(z.x - S.x, -(z.z - S.z)) - S.heading) : null); hud.vitals(); if (G.hp <= 0) die(); }
  function die() { if (riding()) life.dismount(); dead = true; holding = false; setAim(false); G.hp = 0; G.dead++; snd.play('die'); view.visible = false; later(life?.fp() === false ? 2.6 : 1.6, () => hud.dead()); }
  async function respawn() {
    await hud.fade(true); if (inside) { inside.I.dispose(); inside = null; T.hook.inside = false; T.hook.solid = solidOut; T.hook.floor = null; } for (const z of [...zs]) kill0(z); life?.meReset(); for (const d of life?.dogs || []) if (d.st === 'down') d.t = 0; for (const k of Object.keys(G.bag)) if (ITEMS[k].k !== 'quest') { G.bag[k] = Math.floor(G.bag[k] / 2); if (!G.bag[k]) delete G.bag[k]; } G.wave = 0; if (STEPS[G.step].id === 'hold') G.step--; G.hp = 70; G.sta = 100; G.food = Math.max(G.food, 45); G.water = Math.max(G.water, 45); if (G.hours > 5.6) G.day++; G.hours = 7; setClock(true);
    const b = G.base && baseHas('bed') ? G.base : null, p = b ? b.door : G.start; T.goto({ x: p.x, z: p.z, heading: p.h || 0, snap: false, mode: 'walk' }); dead = false; await app.ready(p.x, p.z, 200, 12000); dim(); equip(G.eq, true); await hud.fade(false); hud.refresh(); save(true);
  }
  function attack() {
    if (!active || paused || dead || busy() || S.mode !== 'walk' || hud.placing || riding()) return; if (life?.peace(S.x, S.z) && !inside && !zs.some(z => z.st !== 'dead' && hyp(z.x - S.x, z.z - S.z) < 40)) { hud.toast('No weapons on the school grounds.'); return; } const d = WEAPONS[G.eq]; search = null;
    if (d.t === 'gun') { if (!(G.mag[G.eq] > 0)) { if (G.bag[d.ammo] > 0) return reload(); view.dry(); snd.play('dry'); swinging = .3; hud.toast('Out of ammunition.'); return; } if (G.eq === 'bow' && !aim) { setAim(true); later(.55, () => { attack(); later(.35, () => setAim(false)); }); return; }
      assist(d.range, aim ? .1 : .2, aim ? .6 : .7); later(.07, () => shot(d)); swinging = .3; return; }
    assist(d.reach + 1.6, .6, .55); const tired = G.sta < d.sta, heavy = !tired && ++combo % 3 === 0, w = view.swing(heavy ? 'heavy' : 'light'); swinging = w.dur * (tired ? 1.35 : 1); swingRate = (SWING[G.eq] || .55) / Math.max(.2, swinging); G.sta = Math.max(0, G.sta - d.sta); snd.play('swing_' + (d.blade ? 'blade' : G.eq === 'fists' ? 'fist' : d.dmg > 45 ? 'heavy' : 'light')); noise(S.x, S.z, d.noise); later(w.hit, () => strike(d, heavy ? 1.55 : tired ? .6 : 1));
  }
  let combo = 0, recoil = 0;
  /** thumbs are clumsy: pull the view a little towards the figure nearest the middle */
  function assist(range, wide, k) { let b = null, bs = wide; for (const z of marksmen()) { if (z.st === 'dead' || !!z.inn !== !!inside) continue; const dx = z.x - S.x, dz = z.z - S.z, d = hyp(dx, dz); if (d > range) continue; const a = wrap(Math.atan2(dx, -dz) - S.heading), s = Math.abs(a) + d * .0006; if (s < bs) { bs = s; b = { z, a, d }; } } if (!b) return; if (life && !life.fp() && WEAPONS[G.eq].t === 'gun') { const c = ctx.camera.position; b.a = wrap(Math.atan2(b.z.x - c.x, -(b.z.z - c.z)) - S.heading); b.d = hyp(b.z.x - c.x, b.z.z - c.z); k = Math.max(k, .85); } T.look.ty += b.a * k; if (WEAPONS[G.eq].t === 'gun') { headOf(b.z, V2); if (b.z.wild) V2.y = b.z.y + (b.z.ht || .6) * .62 + .12; const p = Math.atan2(V2.y - .12 - ctx.camera.position.y, b.d); T.look.tp += (p - S.pitch) * k * .8; } }
  const marksmen = () => life ? [...zs, ...life.targets().filter(q => !(q.man && !life.hostile(q)))] : zs, headOf = (z, v) => z.man || z.wild ? life.head(z, v) : Z.headPos(z.id, v);
  function strike(d, k) {
    if (dead) return; const h = S.heading; let n = 0, L = marksmen().filter(z => z.st !== 'dead' && !!z.inn === !!inside).map(z => ({ z, d: hyp(z.x - S.x, z.z - S.z), a: hyp(z.x - S.x, z.z - S.z) < .6 ? 0 : Math.abs(wrap(Math.atan2(z.x - S.x, -(z.z - S.z)) - h)) })).filter(q => q.d < d.reach + .35 && q.a < d.arc + (q.d < 1 ? .5 : .12)).sort((a, b) => a.d - b.d); const most = d.arc > .6 ? 3 : 1;
    for (const q of L.slice(0, most)) { const head = S.pitch > -.12 || Math.random() < .3, s = q.d || 1; damage(q.z, d.dmg * k * (n ? .6 : 1) * (.85 + Math.random() * .3) * (head ? 1.15 : 1), head, (q.z.x - S.x) / s, (q.z.z - S.z) / s); n++; }
    if (n) { snd.play(d.blade ? 'hit_blade' : G.eq === 'fists' ? 'hit_fist' : 'hit_blunt'); shake = Math.max(shake, .15); buzz(18); const w = G.wp.find(w => w.id === G.eq); if (w && d.dur && --w.dur <= 0) { G.wp.splice(G.wp.indexOf(w), 1); hud.toast(`Your ${d.n.toLowerCase()} broke.`); snd.play('hit_wood'); G.melee = best('melee')?.id || null; equip(G.melee); } hud.weapon(); }
  }
  const buzz = ms => { try { navigator.vibrate?.(ms); } catch { /* not allowed here */ } };
  function fire(d) {
    const e = ctx.camera.matrixWorld.elements; buzz(25); const hits = new Map(); for (let i = 0; i < (d.pellets || 1); i++) { F.set(-e[8], -e[9], -e[10]); const sp = d.spread * (aim ? .5 : 1.4); F.x += (Math.random() - .5) * 2 * sp; F.y += (Math.random() - .5) * 2 * sp; F.z += (Math.random() - .5) * 2 * sp; F.normalize(); const q = ray(F, d.range); if (q) { const c = hits.get(q.z) || { d: 0, head: false }; c.d += d.dmg * (q.head ? d.head : 1) * (d.pellets ? clamp(1.25 - q.d / d.range, .3, 1) : 1); c.head ||= q.head; hits.set(q.z, c); } }
    for (const [z, c] of hits) { const s = hyp(z.x - S.x, z.z - S.z) || 1; damage(z, c.d, c.head, (z.x - S.x) / s, (z.z - S.z) / s, true); say(z, 'hit_blunt', .6); hud.mark(c.head); }
  }
  function ray(f, range) { // nearest figure the line of fire passes, with a little help for thumbs
    const p = ctx.camera.position; let b = null, bd = range; const behind = (S.x - p.x) * f.x + (S.z - p.z) * f.z; for (const z of life ? [...zs, ...life.targets()] : zs) { if (z.st === 'dead' || !!z.inn !== !!inside) continue; const dx = z.x - p.x, dz = z.z - p.z, t = (dx * f.x + dz * f.z) / (f.x * f.x + f.z * f.z || 1); if (t < Math.max(.2, behind + .1) || t > bd) continue; const off = hyp(p.x + f.x * t - z.x, p.z + f.z * t - z.z), calm = z.man && !life.hostile(z), help = calm ? 0 : .1 + Math.min(.4, t * .012) + (z.wild ? z.w.big || .25 : 0), y = p.y + f.y * t; headOf(z, V2); const top = Math.max(V2.y, z.wild ? z.y + (z.ht || .6) : 0) + .16; if (off > .3 + help || y > top + help || y < z.y - .1) continue; const head = y > V2.y - .17 && (!z.wild || hyp(p.x + f.x * t - V2.x, p.z + f.z * t - V2.z) < .3) && off < .2 + help * .7; b = { z, d: t, head }; bd = t; } if (b && !clear(p.x, p.z, b.z.x, b.z.z)) return null; return b;
  }
  function shot(d) { if (dead || !(G.mag[G.eq] > 0)) return; swinging = view.shoot() || .3; G.mag[G.eq]--; life?.shot(G.eq); snd.play(G.eq === 'bow' ? 'bow_shot' : 'gun_' + G.eq); if (G.eq === 'shotgun') snd.play('pump', { delay: .24 }); if (G.eq === 'rifle') snd.play('bolt', { delay: .2 }); kick = G.eq === 'shotgun' ? .055 : G.eq === 'rifle' ? .04 : G.eq === 'bow' ? .006 : .022; fire(d); noise(S.x, S.z, d.noise); if (d.noise > 60) now.spawn = Math.min(now.spawn, .2); hud.weapon(); if (!G.mag[G.eq] && G.bag[d.ammo] > 0) later(swinging, () => reload()); }
  function reload() { const d = WEAPONS[G.eq]; if (d.t !== 'gun' || busy() || dead) return; const m = G.mag[G.eq] || 0, n = Math.min(d.mag - m, G.bag[d.ammo] || 0); if (n <= 0) { if (m < d.mag) hud.toast('No more ' + ITEMS[d.ammo].n.toLowerCase() + '.'); return; } const id = G.eq; aim = false; reloading = view.reload(n) || (id === 'bow' ? .6 : 1); if (id === 'pistol') snd.play('reload_pistol'); else if (id === 'shotgun') { for (let i = 0; i < n; i++) snd.play('reload_shell', { delay: .3 + .5 * i }); snd.play('pump', { delay: Math.max(0, reloading - .5) }); } else if (id === 'rifle') for (let i = 0; i < n; i++) snd.play('reload_rifle', { delay: .42 + .48 * i }); later(reloading, () => { if (dead || G.eq !== id) return; const k = Math.min(n, G.bag[d.ammo] || 0); G.mag[id] = m + k; G.bag[d.ammo] -= k; if (!G.bag[d.ammo]) delete G.bag[d.ammo]; hud.weapon(); }); hud.weapon(); }
  function setAim(v) { if (WEAPONS[G.eq].t !== 'gun') v = false; if (v === aim) return; aim = v; if (v && G.eq === 'bow') snd.play('bow_draw'); hud.aim(v); }
  const zoom = () => !aim || dead || moving || S.mode !== 'walk' || riding() ? 1 : life && !life.fp() ? (G.eq === 'rifle' ? 1.7 : 1.25) : G.eq === 'rifle' ? 2.6 : 1.45; // asked every frame, so no zoom can be left behind

  // ------------------------------------------------------------------ base
  const live = new Map(); // built things that exist in the scene now
  const baseHas = k => !!G.base?.items.some(i => i.k === k);
  function claim(q) {
    const { b, tile } = q, pts = tile.user.houses.foot.filter(f => f.id === b.id).flatMap(f => [...f.poly]), P = b.p.filter(p => p.l > 1.5); let a = P[0]?.a || 0, c = Math.cos(a), s = Math.sin(a), u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; const cx = tile.cx + b.x, cz = tile.cz + b.z;
    for (let i = 0; i < pts.length; i += 2) { const x = pts[i] + tile.cx - cx, z = pts[i + 1] + tile.cz - cz, u = x * c + z * s, v = -x * s + z * c; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); } const m = 3.2; u0 -= m; v0 -= m; u1 += m; v1 += m; const W = (u, v) => [cx + u * c - v * s, cz + u * s + v * c], C = [W(u0, v0), W(u1, v0), W(u1, v1), W(u0, v1)], segs = [];
    for (let k = 0; k < 4; k++) { const [x0, z0] = C[k], [x1, z1] = C[(k + 1) % 4], L = hyp(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 3.1)); for (let i = 0; i < n; i++) segs.push({ x0: +(x0 + (x1 - x0) * i / n).toFixed(2), z0: +(z0 + (z1 - z0) * i / n).toFixed(2), x1: +(x0 + (x1 - x0) * (i + 1) / n).toFixed(2), z1: +(z0 + (z1 - z0) * (i + 1) / n).toFixed(2), hp: 0 }); }
    let g = 0, gd = 1e9; segs.forEach((e, i) => { const d = hyp((e.x0 + e.x1) / 2 - S.x, (e.z0 + e.z1) / 2 - S.z); if (d < gd) { gd = d; g = i; } }); segs[g].gate = 1; const old = G.base; for (const k of [...live.keys()]) if (k !== 'truck') unlive(k);
    G.base = { id: b.id, name: bname(b), x: +cx.toFixed(1), z: +cz.toFixed(1), y: b.y, segs, items: [], door: { x: S.x, z: S.z, h: S.heading } }; if (old) { let back = 0; for (const e of old.segs) if (e.hp > 0) back += 1; add('wood', back); } snd.play('objective'); hud.toast(`${G.base.name[0].toUpperCase() + G.base.name.slice(1)} is your base.`); if (STEPS[G.step].id === 'base') advance(); hud.refresh(); save(true);
  }
  const mid = e => [(e.x0 + e.x1) / 2, (e.z0 + e.z1) / 2];
  function facing() { if (!G.base) return -1; const fx = Math.sin(S.heading), fz = -Math.cos(S.heading); let b = -1, bd = 7.5; G.base.segs.forEach((e, i) => { if (e.hp > 0) return; const [x, z] = mid(e), d = hyp(x - S.x, z - S.z), dot = ((x - S.x) * fx + (z - S.z) * fz) / (d || 1), s = d + (1 - dot) * 3; if (dot > .2 && s < bd) { bd = s; b = i; } }); return b; }
  function fenceAt(x0, z0, x1, z1, me) { const B = G.base; if (!B || hyp(x0 - B.x, z0 - B.z) > 60) return null; for (const e of B.segs) if (e.hp > 0 && !(me && e.gate) && cross([x0, z0], [x1, z1], [e.x0, e.z0], [e.x1, e.z1])) return e; return null; }
  function hitWall(e, z) { if (!(e.hp > 0)) return; e.hp -= (z.kind === 'brute' ? 26 : 7) * (.8 + Math.random() * .4); const i = G.base.segs.indexOf(e), o = live.get('s' + i)?.o; say(z, e.hp > 0 ? 'fence_hit' : 'fence_break', .9); if (e.hp <= 0) { e.hp = 0; unlive('s' + i); hud.toast(e.gate ? 'The gate is down.' : 'A wall section broke.'); hud.refresh(); } else { o?.setHP?.(e.hp / 100); o?.hit?.(); } }
  function solidOut(x, z, r) { if (app.solid?.(x, z, r) || life && (life.fortSolid(x, z, r) || life.trunk(x, z, r * .6))) return true; const px = T.walker.x, pz = T.walker.z; if (fenceAt(px, pz, x + (x - px) * 2, z + (z - pz) * 2, true)) return true; return things(x, z, r); }
  function things(x, z, r) { const t = G.truck; if (t && S.mode !== 'drive') { const dx = x - t.x, dz = z - t.z; if (Math.abs(dx) < 4 && Math.abs(dz) < 4) { const c = Math.sin(t.a), s = -Math.cos(t.a), u = dx * c + dz * s, v = -dx * s + dz * c; if (Math.abs(u) < 2.6 + r && Math.abs(v) < .95 + r) return true; } } if (G.base) for (const i of G.base.items) { const d = BUILD.find(q => q.id === i.k); if (i.k !== 'spikes' && hyp(x - i.x, z - i.z) < d.r * .75 + r) return true; } return false; }
  const solidZ = (x, z, r) => app.solid?.(x, z, r) || life?.fortSolid(x, z, r) || things(x, z, r);
  let ghost = null, placing = null;
  function startPlace(d) { cancelPlace(); if (!G.base) return hud.toast('Claim a base first.'); if (d.one && baseHas(d.id)) return hud.toast('You already have one.'); placing = d; hud.placing = d; hud.refresh(); view.set('hammer'); }
  function cancelPlace() { ghost?.dispose(); ghost = null; if (placing) equip(G.eq, true); placing = null; hud.placing = null; hud.refresh(); }
  function ghostStep() {
    if (!placing || inside) return; if (placing.id === 'fence') { const i = facing(); if (ghost?.i !== i) { ghost?.dispose(); ghost = null; if (i >= 0) { const e = G.base.segs[i]; const o = props.fence({ ...seg(e), kind: e.gate ? 'gate' : 'plank' }); o.setGhost('ok'); ghost = Object.assign(o, { i }); } } hud.canPlace(i >= 0 && has(placing.need), i < 0 ? 'Face a gap in the wall line' : has(placing.need) ? '' : 'Not enough supplies'); return; }
    const d = 1.6 + placing.r, x = S.x + Math.sin(S.heading) * d, z = S.z - Math.cos(S.heading) * d; if (!ghost) { ghost = props[placing.id === 'fence' ? 'stash' : placing.id]({ x, z, a: S.heading + Math.PI }); } const y = app.height(x, z) ?? S.y - 1.66; ghost.object3D.position.set(x, y, z); ghost.object3D.rotation.y = -(S.heading + Math.PI); const near = hyp(x - G.base.x, z - G.base.z) < 24, free = !app.solid?.(x, z, placing.r * .8) && !things(x, z, placing.r * .6), ok = near && free && has(placing.need); ghost.setGhost(ok ? 'ok' : 'bad'); ghost.at = { x, z, a: S.heading + Math.PI }; hud.canPlace(ok, !near ? 'Too far from your base' : !free ? 'Something is in the way' : has(placing.need) ? '' : 'Not enough supplies');
  }
  const seg = e => ({ x0: e.x1, z0: e.z1, x1: e.x0, z1: e.z0 }); // planked side outward
  function place() { working = .8;
    if (!placing || !ghost || !has(placing.need)) return; const d = placing; if (d.id === 'fence') { const e = G.base.segs[ghost.i]; if (!e) return; take(d.need); e.hp = 100; ghost.dispose(); ghost = null; } else { const a = ghost.at; if (!a || app.solid?.(a.x, a.z, d.r * .8) || things(a.x, a.z, d.r * .6) || hyp(a.x - G.base.x, a.z - G.base.z) > 24) return; take(d.need); G.base.items.push({ k: d.id, x: +a.x.toFixed(2), z: +a.z.toFixed(2), a: +a.a.toFixed(2), day: G.day }); ghost.dispose(); ghost = null; }
    view.use?.(); snd.play('hammer'); noise(S.x, S.z, 26); syncLive(); check(); if (d.one || !has(d.need)) cancelPlace(); hud.refresh(); save();
  }
  function repair() { let n = 0; for (const [i, e] of G.base.segs.entries()) if (e.hp > 0 && e.hp < 96 && hyp(mid(e)[0] - S.x, mid(e)[1] - S.z) < 4.5 && has({ wood: 1, nails: 1 })) { take({ wood: 1, nails: 1 }); e.hp = 100; live.get('s' + i)?.o.setHP?.(1); n++; } if (n) { snd.play('hammer'); view.use?.(); noise(S.x, S.z, 22); } hud.refresh(); }
  function unlive(k) { const q = live.get(k); if (q) { q.o.dispose(); live.delete(k); } }
  function syncLive() { // create what is near and on exact ground, drop what is far
    const want = (k, x, z, f, R = 260) => { const d = hyp(x - S.x, z - S.z), on = d < R && ctx.exact(x, z); if (on && !live.has(k)) { const o = f(); if (o) live.set(k, { o }); } else if (live.has(k) && (d > R + 60 || !ctx.exact(x, z))) unlive(k); };
    if (G.base) { G.base.segs.forEach((e, i) => { if (e.hp > 0) want('s' + i, ...mid(e), () => { const o = props.fence({ ...seg(e), kind: e.gate ? 'gate' : 'plank' }); o.setHP?.(e.hp / 100); return o; }, 170); else unlive('s' + i); }); G.base.items.forEach((it, i) => want('i' + i, it.x, it.z, () => { const o = props[it.k]({ x: it.x, z: it.z, a: it.a }); if (it.k === 'planter') o.setGrow?.(clamp((G.day - it.day) / 2, .1, 1)); if (/campfire|generator|radio|lamp/.test(it.k)) o.setOn?.(it.k === 'campfire' || baseHas('generator')); return o; }, 170)); }
    const t = G.truck; if (t && S.mode !== 'drive') want('truck', t.x, t.z, () => { const o = props.car({ x: t.x, z: t.z, a: t.a }); o.set?.({ hp: t.hp / 100 }); return o; }, 320); else unlive('truck');
    const st = STEPS[G.step], p = st.p && PLACES[st.p]; if (p && hyp(p.x - S.x, p.z - S.z) < 300 && !inside && ctx.exact(p.x, p.z)) { if (!live.has('mark')) live.set('mark', { o: props.beacon({ x: p.x, y: app.height(p.x, p.z), z: p.z, color: '#f2b81f', h: 60, r: 1.1 }) }); } else unlive('mark');
  }
  function useItem(it) {
    if (it.k === 'bed') { if (G.wave > 0 || zs.some(z => z.st !== 'dead' && hyp(z.x - S.x, z.z - S.z) < 30)) return hud.toast('Not while they are this close.'); return sleep(); }
    if (it.k === 'barrel') { if (it.got === G.day) return hud.toast('Empty until tomorrow.'); it.got = G.day; add('rain', 2); snd.play('water'); hud.found(['2 jars of rainwater']); }
    if (it.k === 'planter') { if (G.day - it.day < 2) return hud.toast('Not ripe yet.'); it.day = G.day; const n = add('squash', 3); snd.play('plant'); hud.found([`${n} squash`]); live.get('i' + G.base.items.indexOf(it))?.o.setGrow?.(.1); }
    if (it.k === 'stash' || it.k === 'workbench') hud.open(it.k === 'stash' ? 'stash' : 'craft'); if (it.k === 'radio') { if (!baseHas('generator')) return hud.toast('It needs a generator.'); if (STEPS[G.step].id !== 'call') return hud.toast('Only static.'); if (!night()) return hud.toast('Nobody answers by day. Try after 8 pm.'); snd.play('radio'); advance(); G.wave = 16 + G.day * 3; G.hours = Math.max(G.hours, 21.5) % 24; snd.play('wave_start'); hud.toast('A boat will come at dawn. They heard you too.'); }
  }
  async function sleep() { paused = true; await hud.fade(true); const h = G.hours + 7; G.hp = Math.min(100, G.hp + 45); G.sta = 100; G.food = Math.max(5, G.food - 14); G.water = Math.max(5, G.water - 18); if (h >= 24) newDay(); G.hours = h % 24; setClock(true); for (const z of [...zs]) kill0(z); await new Promise(r => setTimeout(r, 700)); paused = false; await hud.fade(false); hud.toast(`Day ${G.day}. You slept seven hours.`); hud.vitals(); save(true); }

  // ------------------------------------------------------------------ truck
  const truckNear = (r = 3.6) => G.truck && S.mode === 'walk' && !inside && hyp(S.x - G.truck.x, S.z - G.truck.z) < r;
  let rig = null; function poseRig() { if (!rig) return; const o = rig.object3D, y = app.height(S.x, S.z); o.rotation.order = 'YXZ'; o.position.set(S.x, y ?? S.y - 1.42, S.z); o.rotation.set((S.basePitch || 0) * 1.3, -(S.baseHeading || 0), 0); }
  function drive() { if (!truckNear(5)) return; if (G.truck.fuel <= 0) return hud.toast('The tank is empty. Find a gas can.'); if (G.truck.hp <= 0) return hud.toast('The engine is dead. Repair it with 3 machine parts.'); cancelPlace(); snd.play('engine_start'); const h = G.truck.a; unlive('truck'); rig = props.car({ x: G.truck.x, z: G.truck.z, a: h }); rig.set?.({ hp: G.truck.hp / 100 }); T.setMode('drive', { cut: true }); T.goto({ x: G.truck.x, z: G.truck.z, heading: h, mode: 'drive', face: false }); snd.loop('engine', true, .5); hud.refresh(); }
  function park() { if (S.mode !== 'drive') return; rig?.dispose(); rig = null; T.go(false); const a = S.baseHeading ?? S.heading; const x = S.x, z = S.z; T.cancel(); T.setMode('walk', { cut: true }); G.truck.x = +x.toFixed(2); G.truck.z = +z.toFixed(2); G.truck.a = +a.toFixed(3); for (const o of [1.9, -1.9, 2.6, -2.6]) { const px = x + Math.cos(a) * o, pz = z + Math.sin(a) * o; if (!app.solid?.(px, pz, .4)) { T.goto({ x: px, z: pz, heading: a, snap: false, mode: 'walk' }); break; } } snd.loop('engine', false); equip(G.eq, true); syncLive(); hud.refresh(); save(); }
  function fix() { if (!has({ parts: 3 })) return hud.toast('You need 3 machine parts.'); take({ parts: 3 }); G.truck.hp = 100; live.get('truck')?.o.set?.({ hp: 1 }); snd.play('craft'); hud.refresh(); }
  function driving(dt) { poseRig(); const t = G.truck, v = S.speed; t.fuel = Math.max(0, t.fuel - v * dt / 135); if (t.fuel <= 0 && S.going) { T.go(false); hud.toast('Out of gas.'); } if (v > 1) { now.step += dt; if (now.step > .7) { now.step = 0; noise(S.x, S.z, 30 + v * 2.6); } } if (v < 2.5) return; const fx = Math.sin(S.baseHeading), fz = -Math.cos(S.baseHeading); for (const z of zs) { if (z.st === 'dead') continue; const dx = z.x - S.x, dz = z.z - S.z, u = dx * fx + dz * fz, w = Math.abs(dx * -fz + dz * fx); if (u > -.6 && u < 2.6 + v * dt && w < 1.25) { damage(z, 60 + v * 14, false, fx * 1.6, fz * 1.6, true); t.hp = Math.max(0, t.hp - (z.kind === 'brute' ? 14 : 2.2)); snd.play('hit_metal'); shake = .5; buzz(30); if (t.hp <= 0) { T.go(false); hud.toast('The truck is wrecked. Repair it with 3 machine parts.'); } } } }

  // ------------------------------------------------------------------ story
  function advance() { G.step = Math.min(STEPS.length - 1, G.step + 1); snd.play('objective'); unlive('mark'); hud.objective(true); save(true); setTimeout(check, 50); }
  function check() { const s = STEPS[G.step]; if (!s) return; const n = G.base?.segs.filter(e => e.hp > 0).length || 0; if (s.id === 'arm' && G.wp.length || s.id === 'base' && G.base || s.id === 'wall' && n >= 4 || s.item && (G.bag[s.item] || 0) + (G.stash[s.item] || 0) >= (s.n || 1) || s.id === 'gen' && baseHas('generator') || s.id === 'radio' && baseHas('radio') || s.id === 'mast' && baseHas('generator') && baseHas('radio')) advance(); }
  function newDay() { G.day++; if (G.base) for (const [i, it] of G.base.items.entries()) if (it.k === 'planter') live.get('i' + i)?.o.setGrow?.(clamp((G.day - it.day) / 2, .1, 1)); }
  let envT = 0;
  function setClock(hard) { app.env.time = G.hours; app.hours = G.hours; app.env.dirty = true; if (hard || (envT += 1) > 9) { envT = 0; app.env.wantEnv = true; } app.emit('time', G.hours); }
  function clock(dt) {
    const h0 = G.hours; G.hours += dt / HOUR; now.clock += dt; if (G.hours >= 24) { G.hours -= 24; newDay(); } if (now.clock > 2.5) { now.clock = 0; setClock(); }
    if (h0 < 20 && G.hours >= 20) { snd.play('dusk'); hud.toast('It is getting dark. They move faster at night.'); } if (h0 < 22.5 && G.hours >= 22.5 && G.base && G.step > 2 && !G.wave && hyp(S.x - G.base.x, S.z - G.base.z) < 130) { G.wave = Math.min(34, 3 + G.day * 3); snd.play('wave_start'); hud.toast('They are coming for your base.'); }
    if (h0 < 5.7 && G.hours >= 5.7) { snd.play('dawn'); G.wave = 0; for (const z of zs) z.wave = 0; if (STEPS[G.step].id === 'hold') advance(); hud.toast(`Day ${G.day}. You made it through the night.`); save(true); }
  }
  function body(dt) {
    const mv = S.mode === 'walk' && !riding() ? S.speed : 0, run = mv > 3.2; G.food = Math.max(0, G.food - dt * (run ? .075 : .045)); G.water = Math.max(0, G.water - dt * (run ? .11 : .062)); if (run) G.sta = Math.max(0, G.sta - dt * 8.5); else if (swinging <= 0) G.sta = Math.min(100, G.sta + dt * (G.water > 10 ? 15 : 7)); if (G.food <= 0) G.hp -= dt * .35; if (G.water <= 0) G.hp -= dt * .55; if (G.food > 45 && G.water > 45 && G.hp < 100) G.hp += dt * .16;
    if (G.base && !inside) for (const it of G.base.items) if (it.k === 'campfire' && hyp(it.x - S.x, it.z - S.z) < 4 && G.hp < 100) G.hp += dt * .9; if (G.hp <= 0 && !dead) die(); if (mv > .4) { now.step += dt; if (now.step > .45) { now.step = 0; noise(S.x, S.z, run ? 13 : 3.2); } }
    if (G.base) for (const it of G.base.items) if (it.k === 'spikes') for (const z of zs) if (z.st !== 'dead' && !z.inn && hyp(z.x - it.x, z.z - it.z) < 1.2 && !(z.sp > now.t)) { z.sp = now.t + 1.1; damage(z, 34, false, 0, 0); }
  }
  let winded = false; T.hook.speed = null; const pace = (run, jx, jy) => { if (paused || dead || hud.isOpen) return 0; const m = hyp(jx, jy); if (G.sta < 1) winded = true; else if (G.sta > 22) winded = false; return (run || m > .93) && !aim && !winded && !placing && weight() < cap() * 1.02 ? 5 : aim ? 1.3 : 2.4; };

  // ------------------------------------------------------------------ what the action button offers
  function actions() {
    if (dead || paused || moving) return []; const A = []; if (S.mode === 'drive') { A.push({ t: 'Get out', f: park }); return A; }
    if (placing) { A.push({ t: 'Build it', f: place, main: 1, off: !hud.ok }, { t: 'Cancel', f: cancelPlace }); return A; }
    if (inside) { const I = inside.I; let b = null, bd = 1.7; for (const s of I.spots) { if (s.opened) continue; const dx = s.x - S.x, dz = s.z - S.z, d = hyp(dx, dz), f = d < .5 ? 1 : (dx * Math.sin(S.heading) - dz * Math.cos(S.heading)) / d, k = d + (1 - f) * .5; if (k < bd) { bd = k; b = s; } } if (search) A.push({ t: 'Searching', busy: 1, f: () => search = null }); else if (b) A.push({ t: 'Search ' + b.label.toLowerCase(), f: () => startSearch(b), main: 1 }); if (hyp(I.exit.x - S.x, I.exit.z - S.z) < 1.9) A.push({ t: 'Go outside', f: leave }); return A; }
    const LA = life?.actions() || []; if (riding()) return LA; A.push(...LA); const t = !LA.length && truckNear(); if (t) { A.push({ t: `Drive the truck, ${Math.round(G.truck.fuel)}% gas`, f: drive, main: 1 }); if (G.bag.gas && G.truck.fuel < 70) A.push({ t: 'Add gas', f: () => use('gas') }); if (G.truck.hp < 50) A.push({ t: 'Repair, 3 parts', f: fix }); }
    if (G.base) { for (const it of G.base.items) if (/bed|barrel|planter|stash|workbench|radio/.test(it.k) && hyp(it.x - S.x, it.z - S.z) < 2.3) { A.push({ t: { bed: 'Sleep', barrel: 'Fill jars', planter: 'Pick squash', stash: 'Open storage', workbench: 'Use workbench', radio: 'Use the radio' }[it.k], f: () => useItem(it), main: 1 }); break; } if (G.base.segs.some(e => e.hp > 0 && e.hp < 96 && hyp(mid(e)[0] - S.x, mid(e)[1] - S.z) < 4.5) && has({ wood: 1, nails: 1 })) A.push({ t: 'Repair wall', f: repair }); }
    if (near) { A.push({ t: 'Go inside ' + bname(near.b), f: () => enter(near), main: !t && !LA.length }); if (G.base?.id !== near.b.id && G.step > 0 && (STEPS[G.step].id === 'base' || !G.base)) A.push({ t: 'Make this my base', f: () => claim(near) }); }
    if (STEPS[G.step].id === 'out' && hyp(PLACES.lake.x - S.x, PLACES.lake.z - S.z) < 28) A.unshift({ t: 'Board the boat', f: win, main: 1 }); return A.slice(0, 4);
  }
  let near = null; function win() { advance(); hud.won(); }

  // ------------------------------------------------------------------ frame
  function update(dt) {
    if (!active) return; dt = Math.min(dt, .1); now.t += dt; const halt = paused || hud.isOpen || app.ui?.mapOpen || document.querySelector('.panel:not(.off)'); halted = !!halt; if (working > 0) working -= dt; const fpv = !life || life.fp(); if (!dead) view.visible = fpv && S.mode === 'walk' && !riding();
    if (!halt) {
      for (let i = timers.length - 1; i >= 0; i--) if ((timers[i].t -= dt) <= 0) { const f = timers.splice(i, 1)[0].f; f(); } if (swinging > 0) swinging -= dt; if (reloading > 0) { reloading -= dt; if (reloading <= 0) hud.weapon(); }
      if (!dead) { clock(dt); body(dt); if (S.mode === 'drive') driving(dt); if (holding && !busy() && G.eq !== 'bow') attack(); }
      if (!moving && !dead) { if (S.mode === 'fly') T.setMode('walk', { force: true }); else if (inside && S.mode === 'walk' && !within(S.x, S.z)) T.goto({ x: inside.I.entry.x, z: inside.I.entry.z, heading: inside.I.entry.h, snap: false, mode: 'walk' }); }
      if (inside) inside.near = 0; if (!moving) spawning(dt); for (let i = zs.length - 1; i >= 0; i--) if (zs[i]) stepZ(zs[i], dt);
      if (inside && !moving) { const home = inside.id === G.base?.id, hold = home ? 40 : 11; if (inside.near) inside.siege += dt * (1 + inside.near * .25); else inside.siege = Math.max(0, inside.siege - dt * .5); if (inside.near && (inside.bang = (inside.bang || 0) - dt) < 0) { inside.bang = .8 + Math.random() * .7; snd.play('fence_hit', { vol: .7, dist: hyp(inside.I.exit.x - S.x, inside.I.exit.z - S.z) }); } if (inside.siege > hold) { const z = zs.find(q => !q.inn && q.st !== 'dead' && hyp(q.x - inside.from.x, q.z - inside.from.z) < 4); if (z) { z.inn = true; z.x = inside.I.entry.x; z.z = inside.I.entry.z; z.y = inside.I.floor(z.x, z.z); z.st = 'chase'; z.see = 9; z.atk = 0; z.wall = null; snd.play('door_open'); if (!inside.said) { inside.said = 1; hud.toast('They are inside.'); } } inside.siege = hold - 5; } }
      if (search) { if (hyp(S.x - search.x, S.z - search.z) > .7) search = null; else { search.t += dt; hud.progress(search.t / search.d); if (search.t >= search.d) finishSearch(); } } if (!search) hud.progress(0);
      if (G.base && !inside) for (const [i, e] of G.base.segs.entries()) if (e.gate && e.hp > 0) live.get('s' + i)?.o.open?.(hyp(mid(e)[0] - S.x, mid(e)[1] - S.z) < 2.6);
    } else for (const z of zs) Z.set(z.id, z.x, z.y, z.z, z.h, z.st === 'dead' ? 'die' : 'idle', 1);
    // camera kick and shake on top of the walk
    const c = ctx.camera; if (kick > .0005) { const k = kick * .5; T.look.tp += k; kick -= k; recoil += k; } else if (recoil > .0003) { const r = recoil * (1 - Math.exp(-7 * dt)); T.look.tp -= r * .92; recoil -= r; } if (shake > .01) { shake *= Math.exp(-6 * dt); c.rotation.x += (Math.random() - .5) * .03 * shake; c.rotation.z = (Math.random() - .5) * .05 * shake; c.updateMatrixWorld(); } else c.rotation.z = 0; if (dead && life && !life.fp()) hud.deadT = 1; else if (dead) { c.position.y -= Math.min(1.1, (hud.deadT = (hud.deadT || 0) + dt) * 1.1); c.rotation.z = Math.min(.7, hud.deadT * .7); c.updateMatrixWorld(); } else hud.deadT = 0;
    const want = inside ? .12 : c.near; if (inside && Math.abs(c.near - want) > .001) { c.near = want; c.updateProjectionMatrix(); }
    life?.update(dt, halt); Z.update(halt ? 0 : dt, c.position); props.update(dt); view.update(dt, { speed: S.speed, run: S.speed > 3.2, aim });
    now.slow += dt; if (now.slow > .16) { now.slow = 0; if (!inside && S.mode === 'walk' && !riding()) near = nearBuilding(S.x, S.z); ghostStep(); if (!inside) syncLive(); let dg = 0; for (const z of zs) if (z.st === 'chase' || z.wave) dg = Math.max(dg, clamp(1.15 - hyp(z.x - S.x, z.z - S.z) / 40, 0, 1)); snd.update(.16, { night: dark(), danger: dg, mode: inside ? 'indoor' : 'outdoor', hp: G.hp / 100 }); hud.tick(actions()); }
    now.save += dt; if (now.save > 12 && !dead && !moving) save();
  }

  // ------------------------------------------------------------------ start and stop
  async function start(opt) {
    await hud.fade(true); snd.enable(); G = opt.save || fresh(); if (!opt.save) { const p = opt.at || { x: S.x, z: S.z }; T.goto({ x: p.x, z: p.z, heading: p.h, mode: 'drive', face: false }); const hd = S.heading, x = S.x, z = S.z; G.truck = { x: +x.toFixed(2), z: +z.toFixed(2), a: +hd.toFixed(3), hp: 100, fuel: 34 }; const sx = x - Math.sin(hd) * 5 + Math.cos(hd) * 1.2, sz = z + Math.cos(hd) * 5 + Math.sin(hd) * 1.2; G.start = { x: sx, z: sz, h: hd }; G.x = sx; G.z = sz; G.h = hd; G.rides = [['quad', 'red', 3.1, 2.6], ['dirt', 'green', 6.2, 3.1]].map(([k, l, b, o]) => ({ k, l, own: 1, hp: 100, fuel: 70, a: +hd.toFixed(2), x: +(x - Math.sin(hd) * b + Math.cos(hd) * o).toFixed(2), z: +(z + Math.cos(hd) * b + Math.sin(hd) * o).toFixed(2) })); }
    if (!G.rides) G.rides = [['quad', 'red', 2.6], ['dirt', 'green', -2.6]].map(([k, l, o]) => ({ k, l, own: 1, hp: 100, fuel: 70, a: G.h || 0, x: G.x + Math.cos(G.h || 0) * o, z: G.z + Math.sin(G.h || 0) * o })); G.pop ??= 6012; near = null; life?.clear();
    for (const k of [...live.keys()]) unlive(k); for (const z of [...zs]) kill0(z); active = true; paused = false; dead = false; T.cancel(); T.hook.solid = solidOut; T.hook.zoom = zoom; T.hook.speed = pace; T.hook.floor = null; T.hook.cam = life ? life.camera : null; T.hook.move = null; T.goto({ x: G.x, z: G.z, heading: G.h || 0, snap: false, mode: 'walk' }); game.active = true; root.classList.add('survive'); G.hours ??= 9; app.env.time = G.hours; app.setTime(G.hours); hud.show(true); equip(G.eq, true); await app.ready(G.x, G.z, 260, 25000); dens = density(); syncLive(); const lim = (p, ms) => Promise.race([p, new Promise(r => setTimeout(r, ms))]); if (life) { await lim(life.late, 9000); life.update(.01, false); } try { await lim(ctx.renderer.compileAsync(ctx.scene, ctx.camera), 7000); } catch { /* shaders then compile on first sight */ } await hud.fade(false); hud.refresh(); hud.objective(true); save(true);
  }
  async function stop() { save(true); await hud.fade(true); if (riding()) life.dismount(); if (S.mode === 'drive') park(); if (inside) { inside.I.dispose(); inside = null; } cancelPlace(); life?.clear(); T.hook.cam = T.hook.move = T.hook.zoom = null; T.look.tz = 1; setAim(false); active = false; game.active = false; for (const z of [...zs]) kill0(z); for (const k of [...live.keys()]) unlive(k); T.hook.solid = T.hook.speed = T.hook.floor = null; T.hook.inside = false; view.visible = false; Z.update(0, ctx.camera.position); snd.loop('engine', false); snd.update(.2, { night: 0, danger: 0, mode: 'outdoor', hp: 1, far: false }); root.classList.remove('survive'); hud.show(false); T.setMode('drive', { force: true }); await hud.fade(false); }
  const marks = () => { if (!active) return null; const L = [], s = STEPS[G.step], p = s.p && PLACES[s.p]; if (G.truck && S.mode !== 'drive') L.push({ x: G.truck.x, z: G.truck.z, t: 'Truck', c: '#1b1d1e' }); if (G.base) L.push({ x: G.base.x, z: G.base.z, t: 'Base', c: '#0b5d47' }); if (p) L.push({ x: p.x, z: p.z, t: s.t, c: '#b3261e' }); if (life) L.unshift(...life.marks().map(m => ({ far: 1, ...m }))); if (way) L.push({ ...way, c: '#8a5a00' }); return L; };
  let way = null;
  const game = { active: false, start, stop, update, loadSave, save, putSave(o) { localStorage.setItem(KEY, JSON.stringify(o)); if (storeRef) Promise.resolve(storeRef.set({ json: JSON.stringify(o) })).catch(() => { }); }, marks, setWay(t) { way = t && { x: t.x, z: t.z, t: t.name || 'Marker' }; hud.objective(); }, get way() { return way; }, get G() { return G; }, get inside() { return inside; }, get zombies() { return zs; }, get dead() { return dead; }, get aim() { return aim; }, get reloading() { return reloading > 0; }, set paused(v) { paused = v; }, S, T, view, Z, props, snd, live, attack, hold: v => holding = v, reload, setAim, swap, equip, use, drop, unstash, craft, startPlace, cancelPlace, place, claim, enter, leave, has, take, add, addWeapon, weight, cap, nearBase, baseHas, night, respawn, spawn, damage, drive, park, advance, check, hurt, nearBuilding, bname, sleep, noise, actions, get life() { return life; }, byFire, lamp() { if (!G || S.mode === 'drive' || !life || life.fp()) return null; const r = life.riding; return r ? { x: S.x + Math.sin(r.h) * .6, y: r.y + .95, z: S.z - Math.cos(r.h) * .6, h: r.h + r.st * .6, p: r.pit * .6, wide: 1 } : { x: S.x + Math.sin(S.heading) * .4, y: S.y - .3, z: S.z - Math.cos(S.heading) * .4, h: S.heading, p: S.pitch, wide: 0 }; }, target: () => { const s = STEPS[G.step], j = G.job; if (way) return way; if (j) { const f = life?.FACTIONS[j.fac]; return j.done >= j.n && f ? f : { x: j.x, z: j.z }; } if (s.p) return PLACES[s.p]; if (/wall|mast|call|hold/.test(s.id) && G.base) return G.base; return null; } };
  const hud = createHud(app, game); try { life = await createLife(app, link, f => progress(.9 + f * .1)); app.on?.('quality', q => life.setQuality(q)); } catch (e) { console.error('life', e); } progress(1); return game;
}
