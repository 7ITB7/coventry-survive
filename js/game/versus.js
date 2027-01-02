// Two players against each other, each on their own phone, in the same town at the same time. Nothing here touches the saved story.
// lobby(app, card, o) draws the cards where a room is made or joined. createVersus(L) runs the match inside the game.
// Every phone moves only its own player and tells the other what it does. Whoever fires says whether it was a hit, whoever is hit loses the health.
//   messages: hello, welcome, no, load, ready, go [seconds, round], s (where I am, many times a second), h (you are hit), x (explosion), f (fire), t (something thrown), r (rocket),
//   b (things that broke), die, c (a crate was taken), again, bye
import { isRae, kenLook, raeLook } from './duo.js'; import { RAE } from './story.js';
import connect, { NETV, newCode, cleanCode, awake } from './net.js';
import { ITEMS, WEAPONS, many } from './data.js';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), hyp = Math.hypot, R = Math.random, r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), nameOk = s => String(s || '').replace(/[<>&"]/g, '').trim().slice(0, 12);
export const GOAL = 10, ARENAS = [{ id: 'main', n: 'Main Street', x: 2720, z: 915 }, { id: 'brenda', n: 'Brenda Lane', x: 3082, z: -880 }, { id: 'lake', n: 'The lake', x: 2300, z: 1075 }, { id: 'farm', n: 'The farms', x: 2670, z: 230 }, { id: 'mill', n: 'Mill Brook Park', x: 2845, z: 1085 }];
const KIT = { wp: ['ar15', 'shotgun', 'scoped', 'pistol', 'mp5', 'machete'], bag: { ammo556: 120, shells: 30, ammo30: 20, ammo9: 120, bandage: 2, molotov: 2, pipebomb: 2 } };
const CRATES = [[['!rpg', 1], ['rocket', 3]], [['!fifty', 1], ['ammo50', 8]], [['kit', 2], ['vest', 1], ['ammo556', 60]], [['!combat', 1], ['shells', 36], ['pipebomb', 3]]];
const LOOK2 = { top: 'jacket', topColor: '#2d5fa8', bot: 'cargo', botColor: '#2b2d31', hair: 'cap', hairColor: '#1f3f70' };

// ------------------------------------------------------------------ making and joining a room
/** o = { save, back(), code } */
export function lobby(app, card, o) {
  let link = null, off = false, arena = ARENAS[0].id; const $ = q => card.querySelector(q), store = (k, v) => { try { if (v == null) return localStorage.getItem('coventry3d.vs.' + k) || ''; localStorage.setItem('coventry3d.vs.' + k, v); } catch { return ''; } };
  let lock = null; const light = async () => { try { lock ||= await navigator.wakeLock?.request('screen'); } catch { /* not allowed: fine */ } }, end = () => { off = true; link?.close(); link = null; lock?.release?.().catch(() => { }); lock = null; }, frame = h => { card.innerHTML = `<h2>Play against a friend</h2>${h}`; };
  const myLook = () => isRae(o.save) ? { ...raeLook(o.save.rae?.look || RAE), rae: 1 } : kenLook(o.save?.me);
  const mine = () => ({ v: NETV, name: nameOk(store('name')), look: myLook() });
  const problem = t => { end(); off = false; frame(`<p>${esc(t)}</p><button class="sb main" data-v="menu">Go back</button>`); };

  function menu() {
    end(); off = false; if (o.code && !o.seen) { o.seen = 1; frame(`<p>Somebody is waiting for you in room ${esc(o.code)}. First to ${GOAL} wins. Your own game is not touched.</p><label class="nm">Your name<input data-n type="text" maxlength="12" autocomplete="off" value="${esc(store('name'))}" placeholder="Blue"></label><button class="sb main" data-v="join">Join</button><button class="sb" data-v="back">Not now</button>`); return; }
    frame(`<p class="ed">First to ${GOAL}</p><p>Two phones, the same town, at the same time. Your own game is not touched.</p>
      <label class="nm">Your name<input data-n type="text" maxlength="12" autocomplete="off" value="${esc(store('name'))}" placeholder="Red"></label>
      <h3>Where</h3><div class="chips">${ARENAS.map(a => `<button class="sb${a.id === arena ? ' main' : ''}" data-v="at" data-k="${a.id}" aria-pressed="${a.id === arena}">${a.n}</button>`).join('')}</div>
      <button class="sb main wide" data-v="make">Make a room</button><h3>Got a code?</h3><div class="join"><input data-c type="text" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${esc(o.code || '')}" placeholder="ABCD" aria-label="Room code"><button class="sb${o.code ? ' main' : ''}" data-v="join">Join</button></div><button class="sb" data-v="back">Back</button>`);
  }
  const keep = () => { const n = $('[data-n]'); if (n) store('name', nameOk(n.value)); };

  function make() {
    keep(); const code = newCode(), url = `${location.origin}${location.pathname}?room=${code}`; let pal = null, hey = null; frame('<p>Making a room.</p><div class="meter"><i style="width:30%"></i></div>'); light();
    link = connect(code, true, {
      open() { if (off) return; frame(`<p>Send this code to your friend. The match starts when they join.</p><p class="code">${code}</p><button class="sb main" data-v="share" data-k="${url}">Send the link</button><button class="sb" data-v="menu">Cancel</button><p class="cap wait">Waiting for your friend.</p>`); },
      msg(k, d, from) {
        if (k === 'hello' && pal) { if (from === pal) link?.call('welcome', hey); else link?.call('no', { to: from, t: 'That room is full.' }); return; } if (link?.sink) return link.sink(k, d, from); if (k !== 'hello' || off) return; if (d?.v !== NETV) return link.call('no', { to: from, t: 'One of you has an older version. Close the game on both phones, open it again and retry.' });
        pal = from; const a = ARENAS.find(q => q.id === arena), me = mine(), setup = { arena: a.id, seed: (R() * 1e9) | 0, turn: R() * 6.28, season: app.season, weather: app.weather, names: [me.name || 'Red', nameOk(d.name) || 'Blue'], looks: [me.look, d.look || null] }; if (setup.names[0] === setup.names[1]) setup.names[1] += ' 2'; link.pair(from); hey = { to: from, setup }; link.call('welcome', hey); begin(0, setup);
      }, down: t => { if (link?.sink) return link.sink('_down', t); if (!off) problem(t); }
    });
  }
  function join() {
    keep(); const code = cleanCode($('[data-c]') ? $('[data-c]').value : o.code); if (code.length < 4) { $('[data-c]')?.focus(); return; } o.code = code; o.seen = 1; frame(`<p>Looking for room ${code}.</p><div class="meter"><i style="width:40%"></i></div><button class="sb" data-v="menu">Cancel</button>`); let done = false, n = 0; const me = mine();
    link = connect(code, false, {
      open() { const knock = () => { if (off || done || !link) return; if (++n > 7) return problem(`Nobody is waiting in room ${code}. Check the letters, or ask for a new code.`); link.call('hello', me); setTimeout(knock, 1400); }; knock(); },
      msg(k, d, from) { if (link?.sink) return link.sink(k, d, from); if (off || done || d?.to !== link?.me) return; if (k === 'no') { done = true; return problem(d.t); } if (k === 'welcome') { done = true; link.pair(from); begin(1, d.setup); } },
      down: t => { if (link?.sink) return link.sink('_down', t); if (!off) problem(t); }
    });
  }
  async function begin(me, setup) {
    const l = link, q = []; l.sink = (k, d, f) => q.push([k, d, f]); frame(`<p>${esc(setup.names[1 - me])} is here. Loading ${esc(ARENAS.find(a => a.id === setup.arena)?.n || 'the town')}.</p><div class="meter"><i style="width:80%"></i></div>`);
    try { await app.game.startVersus({ link: l, me, setup, early: q, fp: o.save?.fp }); off = true; card.hidden = true; } catch (e) { console.error('versus', e); problem('The match could not start. Try again.'); }
  }
  card.onclick = null; const click = async e => {
    const b = e.target.closest('[data-v]'); if (!b) return; e.stopPropagation(); const k = b.dataset.v; if (k === 'make') make(); else if (k === 'join') join(); else if (k === 'menu') menu(); else if (k === 'at') { keep(); arena = b.dataset.k; menu(); } else if (k === 'back') { end(); card.removeEventListener('click', click, true); o.back(); }
    else if (k === 'share') { const u = b.dataset.k; try { if (navigator.share) await navigator.share({ title: 'Coventry', text: 'Come and get me.', url: u }); else { await navigator.clipboard.writeText(u); b.textContent = 'Link copied'; } } catch (x) { if (x?.name !== 'AbortError') { try { await navigator.clipboard.writeText(u); b.textContent = 'Link copied'; } catch { b.textContent = 'Just tell them the code'; } } } }
  };
  card.addEventListener('click', click, true); card.addEventListener('keydown', e => { if (e.target.matches?.('input')) { e.stopPropagation(); if (e.key === 'Enter') { e.target.blur(); if (e.target.matches('[data-c]')) join(); } } });
  awake(true); menu(); return { off() { end(); card.removeEventListener('click', click, true); } };
}

// ------------------------------------------------------------------ the match
export default function createVersus(L) {
  const { app, ctx, g, men, person, drop0, T, S, W, block, trunk } = L, { THREE } = ctx, G = () => g.G; let m = null; setTimeout(awake, 15000);
  const foe = () => m?.p, P = () => L.P, live = () => m?.state === 'play', arena = () => ARENAS.find(a => a.id === m.setup.arena) || ARENAS[0], score = () => [m.kills, m.deaths];

  /** where the two of you begin: on opposite sides, out of sight of each other */
  function spot(cx, cz, a, r = 72) { for (let i = 0; i < 40; i++) { const an = a + (i % 9 - 4) * .22, d = r + (i / 9 | 0) * 9 - (i % 2) * 14, x = cx + Math.sin(an) * d, z = cz - Math.cos(an) * d; if (!block(x, z, 1) && !trunk(x, z, .8) && T.wet(x, z) <= 0) return { x: r2(x), z: r2(z), h: r3(Math.atan2(cx - x, -(cz - z))) }; } const q = L.quests.around(cx, cz, 20, r); return { x: q.x, z: q.z, h: 0 }; }
  /** the game to start with: everything both phones have to agree on comes out of the setup */
  function fresh(o) {
    const s = o.setup, a = ARENAS.find(q => q.id === s.arena) || ARENAS[0], b = s.turn + (o.me ? Math.PI : 0), x = a.x + Math.sin(b) * 60, z = a.z - Math.cos(b) * 60;
    return { vs: 1, seed: s.seed, hours: 15.5, day: 1, kit: 1, food: 100, water: 100, hp: 100, x: r2(x), z: r2(z), h: r3(Math.atan2(a.x - x, -(a.z - z))), rides: [], got: {}, line: 1, pop: 6012, qs: { done: {}, at: {}, st: {}, fame: 0 }, ...(l => l?.rae ? { as: 'rae', rae: { look: l } } : { me: l || undefined })(o.me && same(s.looks) ? other(s.looks[o.me]) : s.looks[o.me]), fp: o.fp };
  }
  const same = l => !l[0] && !l[1] || JSON.stringify(l[0] || null) === JSON.stringify(l[1] || null), other = l => l?.rae ? { ...l, topColor: '#2257b0', botColor: '#1d1c1e', hairColor: '#d9b474' } : { ...LOOK2 }, lookOf = i => i && same(m.setup.looks) ? other(m.setup.looks[i]) : m.setup.looks[i] || null;
  function arm() { const q = G(); q.wp = KIT.wp.map(id => ({ id, dur: WEAPONS[id].dur || 0 })); q.bag = { ...KIT.bag }; q.mag = {}; for (const id of KIT.wp) if (WEAPONS[id].t === 'gun') q.mag[id] = WEAPONS[id].mag; q.gun = 'ar15'; q.melee = 'machete'; q.hp = q.sta = 100; delete q.vest; }

  /** the friend may already be talking while the town still loads */
  function join(o) { const q = o.early ||= []; o.link.sink = (k, d) => q.push([k, d]); o.link.send('load', 0); o.pulse = setInterval(() => o.link.send('load', 0), 2500); }
  /** the town around you is loaded */
  async function start(o) {
    clearInterval(o.pulse); m = { ...o, state: 'load', round: 0, blame: -1, byT: -99, clock: 0, kills: 0, deaths: 0, buf: [], late: null, shots: [], broke: [], inbox: [], out: 0, seen: 0, there: false, ready: false, ping: 0, quietT: 0, guard: 0, hurtT: 99, crates: [], tag: null, bike: null, foeRide: null, again: [false, false], lost: 0 };
    arm(); m.link.sink = (k, d) => m && m.inbox.push([k, d]); for (const e of o.early || []) m.inbox.push(e); const a = arena(), s = m.setup; const rnd = (n => () => ((n = Math.imul(n ^ n >>> 15, 2246822519) + 0x6D2B79F5 | 0), ((n ^ n >>> 13) >>> 0) / 4294967296))(s.seed | 0);
    // the same bikes and crates on both phones: only positions that come out the same everywhere, so no dice of our own
    const place = (d, an) => { for (let i = 0; i < 24; i++) { const b = an + i * .55, r = d + (i % 5) * 4, x = a.x + Math.sin(b) * r, z = a.z - Math.cos(b) * r; if (!block(x, z, 1.4) && !trunk(x, z, 1.2) && T.wet(x, z) <= 0) return { x: r2(x), z: r2(z) }; } return { x: a.x, z: a.z }; };
    G().rides = Array.from({ length: 6 }, (_, i) => { const q = place(44 + rnd() * 50, s.turn + i * 1.05 + .4); return { k: i % 3 ? 'dirt' : 'quad', l: ['red', 'green', 'blue', 'orange', 'yellow', 'black'][i], ...q, a: r2(rnd() * 6.28), hp: 100, fuel: 100, own: 0, vid: i }; });
    m.crates = CRATES.map((c, i) => ({ i, c, ...place(18 + rnd() * 34, s.turn + i * 1.571 + .8), t: 12 + i * 4, o: null })); const w = spot(a.x, a.z, s.turn + (m.me ? Math.PI : 0)); T.goto({ x: w.x, z: w.z, heading: w.h, snap: false, mode: 'walk' }); G().start = w; g.equip('ar15', true); m.link.send('ready', 0); m.ready = true; g.hud.toast(`Waiting for ${m.setup.names[1 - m.me]}.`);
  }
  const begin = s => { m.link.send('go', [s, m.round]); count(s); };
  const names = () => [m.setup.names[m.me], m.setup.names[1 - m.me]];
  function count(s) { m.state = 'count'; m.t = s; m.said = 0; m.guard = 2.5; g.hud.objective(true); }

  // ------------------------------------------------------------------ what this phone tells the other
  let last = 0; function tell(force) {
    const now = performance.now(), p = L.myPose(), still = !m.shots.length && !m.broke.length && S.speed < .2 && now - last < 330 && !force && p.an === m.an && Math.abs(wrap(S.heading - (m.sh || 0))) < .02 && Math.abs(S.pitch - (m.sp || 0)) < .02; if (!force && (now - last < (m.link.direct ? 48 : 82) || still)) return; last = now; m.an = p.an; m.sh = S.heading; m.sp = S.pitch;
    const q = G(), r = L.riding(), f = (g.dead ? 2 : 0) | (m.guard > 0 ? 4 : 0) | (g.moving ? 8 : 0) | (p.act ? 1 : 0), s = { t: now | 0, x: r2(W.x), z: r2(W.z), y: r2(r ? r.y : W.y - (p.dy || 0)), h: r3(wrap(S.heading)), p: r3(S.pitch), a: p.an, r: r2(p.rate || 0), b: r3(wrap(p.h)), w: g.eq, e: Math.round(q.hp), d: m.deaths, u: m.round, f };
    if (p.t != null) s.q = r2(p.t); if (p.grab != null) s.g = r2(p.grab); if (p.aim) s.i = r2(p.aim); if (m.shots.length) s.o = m.shots.splice(0, 12); if (g.inside) s.n = g.inside.id; if (r?.car) s.v = [r.r.vid ?? -1, 'car', L.drive.pack(r.r), r2(r.y + r.by), r3(r.h), r3(r.pit + r.bp), r3(r.rol + r.br), r2(r.st), r2(r.v), r.o.it.fl >> 3 & 7]; else if (r && !r.fly) s.v = [r.r.vid ?? -1, r.r.k, r.r.l, r2(r.y), r3(r.h), r3(r.pit), r3(r.rol), r2(r.st), r2(r.v)];
    m.link.send('s', s, true); if (m.broke.length) m.link.send('b', m.broke.splice(0, 40));
  }
  const send = (k, d) => { if (m && m.state !== 'load') m.link.send(k, d); };
  /** you fired: which way */
  function shot(f, id) { if (live() && m.shots.length < 12) m.shots.push([r3(f.x), r3(f.y), r3(f.z), id]); }
  /** something broke in your town, so it breaks in theirs */
  function broke(e) { if (m && !m.echo && m.state !== 'load' && m.broke.length < 200) m.broke.push(e); }
  /** your bullet, blade, boot or bike touched the other player. n = damage as the game counts it */
  function hit(p, n, head) {
    if (!live() || !g.direct || p.gd || p.dead) return; const w = WEAPONS[g.eq], gun = w.t === 'gun' && g.direct === 1; if (head) n = n / 1.6 / (gun ? w.head : 1) * (gun ? Math.min(w.head, w.scope ? 2.6 : 1.9) : 1.25); n = Math.round(clamp(n * (gun ? .42 : .5), 1, 200)); p.hit = .2; P().hitFlash(p.id); P().headPos(p.id, V); P().blood?.(V.x, V.y - .3, V.z, 0, 0); m.link.send('h', [n, head ? 1 : 0, g.eq]);
  }
  const V = new THREE.Vector3(), V2 = new THREE.Vector3();
  const boom = (x, y, z, r, d) => send('x', [r2(x), r2(y), r2(z), r, d]), fire = (x, y, z) => send('f', [r2(x), r2(y), r2(z)]), thrown = (id, x, y, z, a, b, c) => send('t', [id, r2(x), r2(y), r2(z), r2(a), r2(b), r2(c)]), rocket = (x, y, z, a, b, c) => send('r', [r2(x), r2(y), r2(z), r3(a), r3(b), r3(c)]);

  // ------------------------------------------------------------------ what comes in
  function take(k, d) {
    m.quietT = 0; if (k === 's') { const now = performance.now(), O = m.offs ||= []; O.push(now - d.t); if (O.length > 45) O.shift(); m.off = Math.min(...O); const l = m.buf[m.buf.length - 1]; if (l && d.t <= l.t) return; m.buf.push(d); if (m.buf.length > 40) m.buf.shift(); if (d.u === m.round && d.d > m.kills) { m.kills = d.d; g.hud.objective(true); if (m.kills >= GOAL && live()) over(); } if (d.o) for (const s of d.o) m.late = [...(m.late || []), [d.t, s]]; return; }
    if (k === 'ready') { m.there = true; if (m.me === 1) m.link.send('ready2', 0); else if (m.state === 'load') begin(3.2); else if (m.state !== 'over') m.link.send('go', [1, m.round]); } else if (k === 'ready2') { if (m.state === 'load') begin(3.2); }
    else if (k === 'go') { if (m.state !== 'load' && d[1] === m.round) return; const was = m.state; m.round = d[1]; m.kills = m.deaths = 0; m.again = [false, false]; if (was !== 'load') { g.hud.shut(); respawn(true); } count(d[0]); }
    else if (k === 'h') { if (!live() || g.dead || m.guard > 0) return; m.blame = m.clock + .1; g.hurt(d[0], m.p); }
    else if (k === 'x') { ghosts(); m.echo = 1; m.blame = m.clock + .5; g.boom(d[0], d[1], d[2], d[3], d[4]); m.echo = 0; } else if (k === 'f') { ghosts(); m.blame = m.clock + 9; g.burn(d[0], d[1], d[2]); } else if (k === 't') g.fly(d); else if (k === 'r') { g.rocket(...d, m.p); g.ghostRocket(); m.ping = 3; }
    else if (k === 'b') { m.echo = 1; for (const e of d) try { if (e[0] === 'P') { L.drive.place(e, m.foeRide); continue; } if (e[0] === 'c') m.blame = m.clock + 1.2; L.brk.echo(e); if (e[0] === 'h' && g.inside?.id === e[1]) { m.blame = m.clock + 1; g.shake(2.2); g.hurt(70); if (!g.dead) g.leave(); } } catch (x) { console.warn('echo', x); } m.echo = 0; }
    else if (k === 'die') { if (d[2] !== m.round) return; m.kills = Math.max(m.kills, d[0]); g.snd.play('objective'); g.hud.kill(); if (m.kills < GOAL) g.hud.title(d[1] ? `You got ${names()[1]}` : `${names()[1]} went down alone`, score().join(' to '), 1); g.hud.objective(true); if (m.kills >= GOAL) over(); }
    else if (k === 'c') { const c = m.crates[d]; if (c) empty(c); } else if (k === 'again') { if (m.state !== 'over') { if (!m.me) m.link.send('go', [1, m.round]); return; } if (m.again[1]) return; m.again[1] = true; if (m.again[0]) rematch(); else g.hud.toast(`${names()[1]} wants to go again.`); }
    else if (k === 'bye') gone(`${names()[1]} left the match.`); else if (k === '_down') { if (!m.link.direct) gone(d); }
  }
  const ghosts = () => g.dropGhosts();
  function gone(t) { if (m.state === 'gone') return; m.state = 'gone'; m.link.close(); g.hud.choice('Match over', `${t} It was ${score().join(' to ')}.`, [{ t: 'Leave', f: () => g.quitVs() }]); }
  function over() { if (m.state === 'over') return; m.state = 'over'; const won = m.kills >= GOAL, [, n] = names(); g.hold(false); g.snd.play(won ? 'objective' : 'die'); g.later(.9, () => m?.state === 'over' && g.hud.choice(won ? 'You won' : `${n} won`, `${score().join(' to ')}. ${won ? 'Tell everybody.' : 'Say it was the lag.'}`, [{ t: 'Play again', f: () => { m.again[0] = true; m.link.send('again', 0); if (m.again[1]) rematch(); else g.hud.toast(`Waiting for ${n}.`); } }, { t: 'Leave', f: () => g.quitVs() }])); }
  function rematch() { if (m.me) return; m.round++; m.kills = m.deaths = 0; m.again = [false, false]; g.hud.shut(); respawn(true); begin(3.2); }

  // ------------------------------------------------------------------ going down and getting back up
  /** you are out of health. Gives true: the game shows no card of its own */
  function died() { if (!m) return false; if (!live()) { G().hp = 1; return true; } m.deaths++; const by = m.clock - m.byT < 9; m.link.send('die', [m.deaths, by ? 1 : 0, m.round]); g.hud.title(by ? `${names()[1]} got you` : 'You did that yourself', score().join(' to '), 0); g.hud.objective(true); m.back = 3.4; tell(true); if (m.deaths >= GOAL) over(); return true; }
  async function respawn(first) {
    if (!m || m.rising) return; m.rising = true; m.back = 0; const a = arena(), p = m.p, away = p && !first ? Math.atan2(a.x - p.x, -(a.z - p.z)) + (R() - .5) * 1.4 : m.setup.turn + (m.me ? Math.PI : 0) + (first ? 0 : R() * 6.28), q = spot(a.x, a.z, away, 62 + R() * 26); const mm = m; await g.hud.fade(true); if (m !== mm) return; arm(); await g.revive(q); if (m !== mm) return; arm(); g.equip('ar15', true); m.guard = 2.5; m.hurtT = 99; m.byT = m.blame = -99; m.rising = false; g.hud.refresh(); tell(true); await g.hud.fade(false);
  }

  // ------------------------------------------------------------------ the other player on this phone
  function make(d) { const i = 1 - m.me, p = person(d.x, d.z, { role: 'raider', gfx: lookOf(i)?.rae ? 'partner' : 'you', look: lookOf(i), seed: 7, qf: 1, qz: 1, net: 1, said: 1, name: names()[1], wp: null }); if (!p) return null; p.held = undefined; p.hp = 100; m.p = p; return p; }
  function sample(t) { const B = m.buf; let i = B.length - 1; if (i < 0) return null; while (i > 0 && B[i].t > t) i--; const a = B[i], b = B[i + 1]; while (B.length > 3 && i-- > 1) B.shift(); if (!b) { const k = clamp((t - a.t) / 1000, 0, .22), o = B[B.length - 2]; if (!o || a.t - o.t > 400 || a.t === o.t) return { a, b: a, k: 0, x: a.x, z: a.z, y: a.y }; const v = 1000 / (a.t - o.t); return { a, b: a, k: 0, x: a.x + (a.x - o.x) * v * k, z: a.z + (a.z - o.z) * v * k, y: a.y }; } const k = clamp((t - a.t) / (b.t - a.t || 1), 0, 1), far = hyp(b.x - a.x, b.z - a.z) > 9; return { a, b, k, x: far ? b.x : a.x + (b.x - a.x) * k, z: far ? b.z : a.z + (b.z - a.z) * k, y: far ? b.y : a.y + (b.y - a.y) * k }; }
  const mix = (a, b, k) => a + wrap(b - a) * k, PO = { up: 1 };
  function show(dt) {
    const t = performance.now() - (m.off || 0) - (m.link.direct ? 75 : 125), q = sample(t); if (!q) return; const { a, b, k } = q; let p = m.p; if (p && !men.includes(p)) p = m.p = null; if (!p && !(p = make(a))) return; const c = k < .5 ? a : b, inn = c.n || null, room = !!inn && g.inside?.id === inn, hid = !!(c.f & 8 || (inn || g.inside) && !room || m.quietT > 4);
    const v = dt > 0 ? hyp(q.x - p.x, q.z - p.z) / dt : 0; p.x = q.x; p.z = q.z; p.y = q.y; p.h = mix(a.b, b.b, k); p.eye = mix(a.h, b.h, k); p.hp = c.e; p.inn = room; p.hid = hid; p.gd = !!(c.f & 4); p.dead = !!(c.f & 2); p.st = 'net'; if (p.hit > 0) p.hit -= dt; p.v = v;
    const wd = WEAPONS[c.w], wp = c.w === 'fists' || wd?.t === 'throw' ? null : wd?.as || c.w; if (p.held !== wp) { p.held = wp; P().hold(p.id, wp); } p.wp = c.w; const oy = hid || p.gd && Math.sin(m.clock * 30) > .3 ? -60 : 0, ride = !hid && c.v;
    if (ride) { const A = a.v || c.v, B = b.v || c.v, o = bike(c.v); if (o) { const s = i => A[i] + (B[i] - A[i]) * k, car = m.bike.car; if (car) { m.bike.spin = ((m.bike.spin || 0) + s(8) * dt / .33) % 6.283; o.set({ x: p.x, y: s(3), z: p.z, h: mix(A[4], B[4], k), pitch: s(5), roll: s(6), steer: -s(7), spin: m.bike.spin }); o.flags((c.v[9] | 0) << 3); hum(p, s(8), c.v[9]); } else o.set({ x: p.x, y: s(3), z: p.z, h: mix(A[4], B[4], k), pitch: s(5), roll: s(6), steer: s(7), speed: s(8), throttle: s(8) > 2 ? .6 : 0 }); if (!car) o.setLight?.(false); const act = c.f & 1; P().set(p.id, p.x, s(3) + oy, p.z, mix(A[4], B[4], k), 'ride', Math.abs(s(8)), { up: 1, ride: o.anchors(), aim: act ? c.p : 0, gun: act && wd?.t === 'gun' ? wrap(p.eye - mix(A[4], B[4], k)) : null }); p.h = mix(A[4], B[4], k); p.y = s(3) + .3; } }
    else { if (m.bike) unbike(); PO.t = c.q != null ? a.a === b.a && a.q != null && b.q != null && b.q >= a.q ? a.q + (b.q - a.q) * k : c.q : null; PO.grab = c.g; PO.aim = c.i ?? (c.f & 1 ? a.p + (b.p - a.p) * k : 0); P().set(p.id, p.x, p.y + oy, p.z, p.h, p.dead ? 'die' : p.hit > 0 && !(c.f & 1) ? 'hit' : c.a, c.r, PO); }
    rides(c.v ? c.v[0] : null, p, c.v); if (m.late) { m.late = m.late.filter(([s, f]) => { if (s > t + 30) return true; if (!hid) shoot(p, f); return false; }); if (!m.late.length) m.late = null; } steps(p, v, dt, hid); tag(p, hid);
  }
  function bike([, k, l]) {
    if (k === 'car') { const key = l[0] + l[7]; if (m.bike?.key === key) { const { o, r } = m.bike; if (l[6] && !r.ng || l[4] & 2 && !(r.fl & 2)) o.look(l[6], l[4] & 2); return o; } unbike(); const r = L.drive.unpack(l), o = L.drive.make(r); if (!o) return null; m.bike = { k, key, o, r, car: 1 }; return o; }
    if (m.bike && m.bike.k === k && m.bike.l === l) return m.bike.o; unbike(); if (!L.Q) return null; m.bike = { k, l, o: L.Q.spawn(k, { livery: l, dirt: .3 }) }; return m.bike.o; }
  const unbike = () => { m.bike?.o.dispose(); m.bike = null; hum(); };
  /** their engine, siren and tires, from over there */
  let humT = 0; function hum(p, v = 0, f = 0) { if (!p) { if (humT) { humT = 0; g.snd.loop('car2', false); g.snd.loop('siren2', false); } return; } const t = performance.now(); if (t - humT < 160) return; humT = t; const d = hyp(p.x - S.x, p.z - S.z), k = clamp(1 - d / 130, 0, 1) ** 2; g.snd.loop('car2', k > .01, k * .55, { rate: .7 + Math.abs(v) * .022 }); g.snd.loop('siren2', !!(f & 4) && k > .005, Math.min(.5, k * 1.4)); }
  /** a bike they took is gone from where it stood, and stands where they left it */
  function rides(id, p, v) { if (v?.[1] === 'car') m.at = [r2(p.x), r2(p.z), r2(p.h)]; if (id === m.foeRide) return; const of = i => G().rides.find(r => r.vid === i); if (v?.[1] === 'car') L.drive.theirs(v[2]); if (m.foeRide != null) { const r = of(m.foeRide); if (r) { r.far = 0; if (r.k === 'car') { if (m.at && !r.set) [r.x, r.z, r.a] = m.at; r.set = 0; } else { r.x = r2(p.x + 1); r.z = r2(p.z); r.a = r2(p.h); } r.fuel = Math.max(r.fuel, 60); r.hp = Math.max(r.hp, 60); } } m.foeRide = id; if (id != null) { const r = of(id); if (r) { r.far = 1; L.parked.get(r)?.dispose(); L.parked.delete(r); } } }
  /** they fired: flash, sound, and whatever the bullet breaks */
  function shoot(p, [x, y, z, id]) {
    const d = WEAPONS[id]; if (!d) return; P().kick?.(p.id); const still = /bow/.test(id); if (!still && !p.inn) { P().muzzle(p.id, V, V2); L.flash(V, .5); } g.say(p, d.snd || 'gun_' + id, 1); if (d.after) g.later(d.after[1], () => m?.p && g.say(m.p, d.after[0], .8)); if (d.noise > 30) m.ping = Math.max(m.ping, 2.6); if (d.rocket) return;
    V.set(p.x, p.y + 1.55, p.z); V2.set(x, y, z); const ex = S.x - p.x, ey = S.y - V.y, ez = S.z - p.z, u = ex * x + ey * y + ez * z, off = hyp(ex - x * u, ey - y * u, ez - z * u); if (u > 2 && u < d.range && off < 1.6) g.snd.play('swing_light', { rate: 2.2, vol: .45 }); if (!p.inn && !g.inside) { m.echo = 1; try { L.brk.shoot(V.clone(), [V2.clone()], d.range, d.dmg * (d.pellets ? d.pellets * .6 : 1), d, 1); } catch (e) { console.warn('their shot', e); } m.echo = 0; }
  }
  let stepT = 0; function steps(p, v, dt, hid) { if (hid || p.dead || m.bike || v < 1.2 || v > 12) return; if ((stepT -= dt * v) > 0) return; stepT = v > 3.4 ? 1.5 : .95; const d = hyp(p.x - S.x, p.z - S.z); if (d < 34) g.say(p, p.inn ? 'step_floor' : 'step_grass', v > 3.4 ? .9 : .45); }
  /** a name and a health bar over their head, only while you can really see them */
  function tag(p, hid) {
    let q = m.tag; if (!q) { const c = document.createElement('canvas'); c.width = 256; c.height = 72; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, fog: false, toneMapped: false })); s.renderOrder = 19; ctx.scene.add(s); q = m.tag = { c, s, k: '', t: 0, see: false }; }
    if ((q.t -= .016) <= 0) { q.t = .2; const d = hyp(p.x - S.x, p.z - S.z), e = ctx.camera.matrixWorld.elements, c = ctx.camera.position, dx = p.x - c.x, dy = p.y + 1.1 - c.y, dz = p.z - c.z, l = hyp(dx, dy, dz) || 1, u = -(e[8] * dx + e[9] * dy + e[10] * dz) / l; q.see = !hid && !p.dead && d < 90 && (d < 9 || p.hit > 0 || u > Math.cos(.035 + 1.3 / l)) && (p.inn || L.sight(p, S)); } q.s.visible = q.see; if (!q.see) return; const k = p.name + Math.round(p.hp / 4);
    if (k !== q.k) { q.k = k; const x = q.c.getContext('2d'); x.clearRect(0, 0, 256, 72); x.font = '800 34px Overpass, system-ui, sans-serif'; x.textAlign = 'center'; x.lineWidth = 7; x.lineJoin = 'round'; x.strokeStyle = 'rgba(12,14,15,.85)'; x.strokeText(p.name, 128, 34); x.fillStyle = '#fff'; x.fillText(p.name, 128, 34); x.fillStyle = 'rgba(12,14,15,.8)'; x.fillRect(58, 48, 140, 14); x.fillStyle = p.hp > 35 ? '#e2574c' : '#ffb13c'; x.fillRect(61, 51, 134 * clamp(p.hp / 100, 0, 1), 8); q.s.material.map.needsUpdate = true; }
    const d = hyp(p.x - ctx.camera.position.x, p.z - ctx.camera.position.z), w = .75 + d * .062; q.s.position.set(p.x, p.y + (m.bike ? m.bike.car ? m.bike.o.D[2] + .1 : 2.2 : 2.08) + w * .14, p.z); q.s.scale.set(w, w * .28, 1);
  }

  // ------------------------------------------------------------------ crates with something better in them
  function crates(dt) { for (const c of m.crates) { if (c.t > 0) { if ((c.t -= dt) <= 0) c.t = 0; else continue; } if (!c.o && !g.inside && ctx.exact(c.x, c.z) && live()) { const y = T.floor(c.x, c.z); c.o = [g.props.crates?.({ x: c.x, z: c.z, a: c.i }) || g.props.itemDrop('bag', { x: c.x, z: c.z }), g.props.beacon({ x: c.x, y, z: c.z, color: '#f2b81f', h: 26, r: .5 })]; } } }
  function empty(c) { c.t = 50; for (const o of c.o || []) o.dispose(); c.o = null; }
  function open(c) { empty(c); m.link.send('c', c.i); const L0 = []; for (const [k, n] of c.c) { if (k === 'vest') { G().vest = 100; L0.push('a vest, already on'); } else if (k[0] === '!') { const id = k.slice(1); if (!G().wp.some(w => w.id === id)) { G().wp.push({ id, dur: 0 }); G().mag[id] = WEAPONS[id].mag; L0.push(WEAPONS[id].n); g.equip(id); } } else { G().bag[k] = (G().bag[k] || 0) + n; L0.push(many(k, n)); } } g.snd.play('pickup_weapon'); g.hud.found(L0, false, 'You got '); g.hud.refresh(); }
  function actions() { if (!live() || g.dead) return []; for (const c of m.crates) if (c.o) { const v = hyp(c.x - S.x, c.z - S.z) > 9, b = c.o[1]; if (b?.group) b.group.visible = v; else if (b?.m) b.m.visible = v; } const c = m.crates.find(c => c.o && hyp(c.x - S.x, c.z - S.z) < 2.8); return c && !L.riding() ? [{ t: 'Open the crate', f: () => open(c), main: 1 }] : []; }

  // ------------------------------------------------------------------ every frame, even while a menu is open
  function tick(dt) {
    if (!m) return; m.clock += dt; m.quietT += dt; for (const [k, d] of m.inbox.splice(0)) { if (!m) return; take(k, d); } if (!m) return; if (m.state === 'gone') return;
    if (m.state === 'load') { if ((m.knock = (m.knock || 0) + dt) > 1.5) { m.knock = 0; m.link.send('ready', 0); } } else tell(); if (m.guard > 0) m.guard -= dt; m.hurtT += dt; m.ping -= dt; if ((m.pt = (m.pt || 0) + dt) > 16) { m.pt = 0; m.ping = Math.max(m.ping, 4); } if (m.state === 'over' && m.again[0] && (m.ask = (m.ask || 0) + dt) > 3) { m.ask = 0; m.link.send('again', 0); } show(dt); crates(dt);
    if (m.state === 'count') { m.t -= dt; const n = Math.ceil(m.t); if (n !== m.said && n > 0 && n < 4) { m.said = n; g.hud.big(String(n), .9); g.snd.play('ui_tap'); } if (m.t <= 0) { m.state = 'play'; g.hud.title('Go', `First to ${GOAL}`, 1); g.snd.play('wave_start'); m.guard = Math.max(m.guard, 1); m.ping = 8; } }
    if (m.back > 0 && m.state === 'play' && (m.back -= dt) <= 0) respawn(); if (m.hurtT > 6.5 && !g.dead && G().hp < 100) { G().hp = Math.min(100, G().hp + 11 * dt); }
    const q = m.state === 'load' ? m.quietT - 70 : m.quietT; if (q > 4 && !m.lost) { m.lost = 1; g.hud.toast(`Lost contact with ${names()[1]}. Waiting.`); } else if (q < 1) m.lost = 0; if (q > 28) gone(`${names()[1]} lost the connection.`);
  }
  /** the box at the top: [heading, small line], and where its arrow points */
  function text() { if (!m) return null; const [a, b] = names(), p = m.p, seen = p && (m.ping > 0 || hyp(p.x - S.x, p.z - S.z) > 170); return [`You ${m.kills}, ${b} ${m.deaths}`, m.state === 'load' ? `Waiting for ${b}` : m.state === 'count' ? 'Get ready' : m.lost ? `No signal from ${b}` : p?.dead ? 'Down. Coming back somewhere else' : seen ? 'That way' : 'Somewhere close. Listen for steps']; }
  const target = () => { const p = m?.p; return p && !p.dead && (m.ping > 0 || hyp(p.x - S.x, p.z - S.z) > 170) ? p : null; };
  function marks() { if (!m) return []; const O = m.crates.filter(c => c.o).map(c => ({ x: c.x, z: c.z, t: 'Crate', c: '#f2b81f', k: 'site', far: 1 })), p = target(); if (p) O.push({ x: p.x, z: p.z, t: p.name, c: '#d1261c', k: 'man', hot: 1, far: 1 }); return O; }
  function clear() { if (!m) return; const o = m; m = null; o.link.close(); o.bike?.o.dispose(); if (o.tag) { o.tag.s.removeFromParent(); o.tag.s.material.map.dispose(); o.tag.s.material.dispose(); } for (const c of o.crates) for (const q of c.o || []) q.dispose(); if (o.p && men.includes(o.p)) drop0(o.p); }
  return { fresh, join, start, tick, clear, hit, shot, broke, boom, fire, thrown, rocket, died, actions, text, target, marks, hurtYou: () => { if (!m) return; m.hurtT = 0; if (m.clock < m.blame || m.echo) m.byT = m.clock; }, get on() { return !!m; }, get live() { return live(); }, get foe() { return foe(); }, /** the car they are in, as something to run into */ get car() { const b = m?.bike, p = m?.p; return b?.car && p && !p.hid ? { x: p.x, z: p.z, a: p.h, y: p.y - .3, hl: b.o.D[0] / 2, hw: b.o.D[1] / 2, m: 3, fixed: 1 } : null; }, get m() { return m; }, /** nobody can shoot before the count is over */ get hold() { return !!m && !live(); } };
}
