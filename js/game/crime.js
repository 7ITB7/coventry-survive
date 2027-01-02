// Survive mode: anybody can die, and the rest of the town remembers. Who saw it, what it costs you, who comes for you, who stands by you.
// createCrime(L) -> crime. L = what life.js shares.
// G.crime = { heat: 0 to 5, dead: { key: day }, again: { key: how often }, rev: [{ n, at, c, f }], bury: [[name, day, yours]], loot: { fort: day }, sore: { giver: day } }
//   keys: n:dottie a neighbor, q:dutch somebody with a star, b:lake who runs a clan, t:lake its trader, g:lake2 a guard post, c:lake1 a resident
// Rae and the dogs only go down. Nobody can be hurt on the school grounds.
import { KEN_SAY, isRae, tell } from './duo.js';
import { ITEMS, WEAPONS, many } from './data.js';
import { FACTIONS } from './people_data.js';
import { HOOD } from './story.js';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, hyp = Math.hypot, R = Math.random, pick = a => a[R() * a.length | 0], dist = (a, b) => hyp(a.x - b.x, a.z - b.z), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), cap = s => s[0].toUpperCase() + s.slice(1);

const SAY = {
  hands: ['Easy. Easy! Take it.', 'All right. My hands are up. Look, both of them.', 'You do not have to do this.', 'I only came out for water.', 'Please. It is all beans anyway.'],
  handsNb: ['I made you COFFEE last week.', 'We share a FENCE.', 'Over what? Over WHAT?'], handsQ: ['Is this about the missions? We can talk about the missions.', 'I thought we had something professional here.'], handsT: ['It is a table! It is only a table with things on it!', 'The price is negotiable. The price was ALWAYS negotiable.'],
  brave: ['Not today.', 'Wrong door, friend.', 'I buried two men who tried that.'], warn: ['Point that somewhere else. I will not ask again.', 'Lower it. Slowly.', 'You are aiming at the wrong wall.'],
  run: ['I saw you! I SAW you!', 'Murder! Murder on the road!', 'He just shot somebody!', 'Somebody help! Anybody!'], poster: ['That is the face from the posters.', 'It is him. Walk. Do not run. RUN.', 'I never saw you. I never saw anything.'],
  rae: ['What are you DOING?', 'That was a person. That was just a person.', 'No. No. We are not those people.', 'I am not helping you with this one.'], raeHit: ['Hey! HEY! That was me!', 'Are you aiming at me? On purpose?', 'Put. It. Down.'],
  hunt: ['That is the one from the poster!', 'Alive or not alive, it pays the same.', 'Smile. They want a picture.', 'Nothing personal. I have a list.'], ally: ['We heard the shooting. Which ones are yours?', 'You came when I called. So here I am.', 'Go on. I have your back.'], rise: ['He is getting up. They always get up.', 'Aim for the head next time. It is kinder.']
};
const NEWS = [null, 'Somebody shot a person by the road today. If you saw it, call in. If you did it, please do not call in.', 'There are posters now. The drawing is bad, but the jacket is right.', 'Men on bikes came by and asked about you. I said nobody. They did not get the joke.', 'Everybody with a gun and an empty stomach is looking for the same person tonight.', 'They found a helicopter. For one man. I am almost jealous.'];
const LEVEL = ['', 'Somebody talked', 'There are posters', 'Riders are looking for you', 'Everybody is looking for you', 'They sent a helicopter'];
// what comes for you: on foot, on bikes, seconds until the next lot
const SQUAD = [null, { foot: 2, bike: 0, cd: 95 }, { foot: 3, bike: 0, cd: 80 }, { foot: 2, bike: 2, cd: 70 }, { foot: 3, bike: 3, cd: 60 }, { foot: 3, bike: 3, cd: 60, heli: 1 }];
const COATS = [{ fem: false, hair: 'cap', hairColor: '#2a2420', top: 'jacket', topColor: '#4a3b2c', bot: 'cargo', botColor: '#2b2d2a', extra: 'vest', extraColor: '#33291f' }, { fem: true, hair: 'pony', hairColor: '#5a3a24', top: 'jacket', topColor: '#3b3f3a', bot: 'cargo', botColor: '#26282a', extra: 'pack' }, { fem: false, hair: 'beanie', hairColor: '#7a2f22', top: 'flannel', topColor: '#5c3a2e', bot: 'jeans', extra: 'ban', extraColor: '#8e2f28' }, { fem: false, hair: 'short', hairColor: '#8b867e', skin: '#8d5c3c', top: 'hoodie', topColor: '#2f3436', bot: 'cargo', extra: 'vest', extraColor: '#1f2224' }];
const KIN = ['brother', 'cousin', 'oldest friend', 'nephew', 'sister', 'partner'], POCKET = [['cigs', 2], ['coin', 1], ['ring', 1], ['watch', 1], ['cards', 1], ['comic', 1], ['record', 1], ['bandage', 1], ['beans', 1], ['ammo9', 10], ['shells', 4], ['battery', 1], ['pills', 1], ['gas', 1]];
const WORTH = { coin: 2, cigs: 1, cards: 1, comic: 1, record: 1, whiskey: 1, camera: 2, watch: 3, ring: 4 };
// who takes over the lines of somebody who is dead. Nobody left: the line is dropped
const STAND = { Juno: ['juno', [['vesper', 'Vesper'], ['theo', 'Theo']]], 'Nana Fitz': ['nana', [['sarge', 'Sarge'], ['moe', 'Moe']]] };

export default function createCrime(L) {
  const { ctx, g, men, person, drop0, T, S, block, trunk, sight, rep, addRep } = L, { THREE } = ctx, G = () => g.G, Q = () => L.quests, F = () => L.folk;
  const C = () => G().crime ||= { heat: 0, dead: {}, again: {}, rev: [], bury: [], loot: {}, sore: {} }, level = () => Math.min(5, Math.floor((G()?.crime?.heat || 0) + .001)), isDead = k => G()?.crime?.dead?.[k] != null;
  let calmT = 0, slow = 0, cd = 30, squad = [], bird = null, helped = false, sq = 0, revT = 20, aimOn = null, aimT = 0, saidAt = 0, clock = 0, raeN = 0, raeDay = 0;
  const hint = (k, t) => { const s = G().spk ||= {}; if (s[k]) return; s[k] = 1; g.later(.8, () => g.hud.toast(t)); }, talk = (who, t, gap = 2.6) => { if (clock - saidAt < gap) return; saidAt = clock; g.hud.sub(who, tell(G(), t)); };
  const nameOf = p => p.nb ? HOOD[p.nb].n : p.role === 'boss' ? 'the ' + p.name.toLowerCase() : p.name, alive = p => p.st !== 'dead' && men.includes(p), out = () => !g.inside && !g.dead && !g.moving;

  // ------------------------------------------------------------------ who your weapons may touch
  /** nobody is attacking you. Only then do your own people feel your bullets, so a wild shot in a fight never costs you a friend */
  const quiet = p => !g.zs.some(z => z.st !== 'dead' && !z.inn && (z.st === 'chase' || z.foe) && (hyp(z.x - S.x, z.z - S.z) < 26 || hyp(z.x - p.x, z.z - p.z) < 14)) && !men.some(q => q !== p && q.st !== 'dead' && L.hostile(q) && dist(q, S) < 45) && !L.air.foes.length;
  const own = p => p.mate || p.ally || p.danny || p.role === 'helper' || p.qf === 0 && !p.sentry && !p.qg;
  const may = (p, by) => { if (L.peace(p.x, p.z) && !(p.qf > 0)) return false; if (by && by !== 'me') return L.hostile(p); return !(p.out > 0) && !(p.mate && (p.st === 'down' || F().mate !== p)) && (!own(p) || quiet(p)); };
  const loud = () => (WEAPONS[g.eq]?.noise || 0) > 60;
  /** who can see this, apart from the one it happens to */
  const eyes = p => men.filter(q => q !== p && q.st !== 'dead' && !(q.out > 0) && !q.rd && !q.ally && !(q.qf > 0) && !L.hostile(q) && (dist(q, S) < 48 || dist(q, p) < 28) && (sight(q, S) || sight(q, p)));

  /** the first time you lay a hand on somebody who did nothing */
  function blow(p) {
    if (p.hk && !p.nb) p.nb = p.hk; if (p.pure != null) return; if (L.hostile(p)) { p.pure = p.fac && !FACTIONS[p.fac].peace && rep(p.fac) >= -25 && !(p.qf > 0) ? .5 : 0; return; } p.pure = 1; p.hands = 0; calmT = 0; const see = eyes(p); hint('forever', `Everybody in this town can die for good. Only ${G().mate?.in ? `${F().name} and the dogs get` : 'your dogs get'} back up.`);
    if (p.fac && p.role !== 'helper') { const pals = men.filter(q => q !== p && q.fac === p.fac && alive(q) && dist(q, p) < 75 && (see.includes(q) || loud() && dist(q, p) < 48)); if (pals.length) { p.known = 1; for (const q of pals) q.mad = 60; addRep(p.fac, -14); } }
    else if (!p.nb && p.role === 'civ' && p.wp && R() < .7) { p.brave = 1; p.mad = 45; }
    rae(p);
  }
  /** she has opinions about this */
  function rae(p) {
    const m = F().mate, d = G().mate; if (!m || !d?.in || m.st === 'down' || dist(m, S) > 40) return; if (raeDay !== G().day) { raeDay = G().day; raeN = 0; } g.later(.7, () => talk(F().name, pick((isRae(G()) ? KEN_SAY : SAY).rae), 0)); F().bond(-3);
  }
  function raeSaw() { const m = F().mate, d = G().mate; if (!m || !d?.in || m.st === 'down' || dist(m, S) > 40) return; F().bond(-5); if (++raeN < 4 || d.mode !== 'follow' || Q().busy()) return; raeN = 0; g.later(2.2, () => { talk(F().name, isRae(G()) ? KEN_SAY.home : 'I am going home. Do not follow me for a while.', 0); F().mode(G().base ? 'home' : 'stay'); }); }

  /** a crime. w = how far it raises the price on your head if somebody gets away to tell */
  function crime(p, w) {
    calmT = 0; let n = 0; const see = eyes(p); for (const q of see) { if (q.role === 'helper' || p.fac && q.fac === p.fac) { n++; continue; } if (q.wp && q.role === 'civ' && R() < .4) { q.brave = 1; q.mad = 45; q.pure ??= 0; n++; continue; } bolt(q, w); n++; } return n;
  }
  /** somebody runs off to tell the others */
  function bolt(q, w) { q.wit = Math.max(q.wit || 0, w); q.wt ??= 0; q.st = 'flee'; q.mad = 40; q.see = 40; q.hands = 0; talk(q.name, pick(SAY.run)); hint('witness', 'Somebody saw that, and is running to tell. Catch them, or there will be a price on your head.'); }
  function told(q) { const w = q.wit; q.wit = 0; q.told = 1; if (w) raise(w); }
  function raise(w) { const a = level(), c = C(); c.heat = Math.min(5.5, c.heat + w); calmT = 0; const b = level(); if (b > a) { g.snd.play('wave_start'); g.hud.title('Wanted', LEVEL[b], 1); g.later(7, () => Q().say([['Radio Nobody', NEWS[b]]])); cd = Math.min(cd, 22); if (b === 1) hint('wanted', 'Bounty hunters are coming. Lay low, sleep it off, collect a bounty yourself, or pay a clan boss who likes you.'); } g.hud.refresh(); g.save(true); }
  function cool(n) { const c = C(), a = level(); c.heat = Math.max(0, c.heat - n); if (a && !level()) { c.heat = 0; g.hud.toast('Nobody is looking for you any more.'); } }

  // ------------------------------------------------------------------ somebody is dead
  const keyOf = p => p.key || (p.nb ? 'n:' + p.nb : p.qg ? 'q:' + p.qg : null);
  function fallen(p, by, head) {
    const mine = by === 'me' || !!by?.dog || !!by?.mate, c = C(), k = keyOf(p), q = G(); if (k) { c.dead[k] = q.day; c.again[k] = (c.again[k] || 0) + 1; } if (p.bid) (q.gone ||= {})[p.bid] = 1e9; p.wit = 0; p.hands = 0;
    if (p.nb || p.qg || p.role === 'boss') { c.bury = [[p.nb ? HOOD[p.nb].n : p.role === 'boss' ? `${p.name}, ${FACTIONS[p.fac].n}` : p.name, q.day, mine ? 1 : 0], ...c.bury].slice(0, 14); }
    if (!head && !p.und && !p.tower && !g.inside && R() < .34) g.later(6 + R() * 5, () => rise(p));
    const cur = Q().cur; if (mine && p.qf === 0 && !p.qg && !p.ally && cur && !cur.over && cur.men.includes(p)) { Q().fail(p.name === 'Danny' ? 'You shot Danny. He got up again, but the rest of them had turned around' : `You killed ${p.name}. That was the one you were helping`); return; }
    if (p.role === 'boss') bossDead(p, mine); if (p.role === 'guard' && p.fort && L.war && q.war?.str[p.fac] != null) q.war.str[p.fac] = Math.max(4, q.war.str[p.fac] - 3);
    if (!mine) return; if (p.role === 'helper' && !p.ally && !p.site && !p.nb) { q.crew = Math.max(0, (q.crew || 0) - 1); if (eyes(p).some(e => e.role === 'helper')) { q.crew = 0; g.later(2, () => g.hud.toast('The people who lived with you took their bags and left.')); for (const e of [...men]) if (e.role === 'helper' && !e.ally && !e.site && !e.hk) { e.st = 'flee'; e.mad = 30; e.role = 'civ'; } } }
    if (!p.pure) return; p.loot = 1; if (p.pure < 1) { calmT = 0; addRep(p.fac, p.role === 'boss' ? -30 : -8); if (p.role === 'boss') { c.rev.push({ n: FACTIONS[p.fac].n, at: q.day + 1, c: 4, f: p.fac }); g.check(); } g.save(true); return; } const bully = p.nb && HOOD[p.nb].bully, w = bully ? .3 : p.qg || p.role === 'boss' ? 1.5 : p.nb || p.role === 'trader' ? 1.2 : p.fac && p.role === 'guard' ? .6 : 1, n = crime(p, w); raeSaw();
    if (p.fac && !FACTIONS[p.fac].peace) { if (n || p.known) { addRep(p.fac, p.role === 'boss' ? -45 : -20); if (p.fac !== 'kings') addRep('kings', 3, true); } else hint('unseen', 'Nobody saw that. They will find an empty post, and no name to put on it.'); }
    if (p.nb) { for (const [o] of F().nbs()) F().like(o, bully ? 8 : n ? -16 : -5); g.hud.toast(bully ? `${p.name} is gone. The street is quieter.` : n ? `You killed ${p.name}. The neighbors will hear about it.` : `${p.name} is dead, and nobody saw it. They will wonder.`); }
    else if (p.qg) { g.hud.toast(`${p.name} is dead. So are the missions that came with that star.`); g.hud.objective(true); } else if (!n && !p.fac) hint('alone', 'Nobody saw that.');
    if (!bully && (p.nb || p.qg || p.role === 'boss' || R() < .25)) c.rev.push({ n: p.role === 'boss' ? FACTIONS[p.fac].n : p.name, at: q.day + 1, c: p.role === 'boss' ? 4 : 2 + (R() * 2 | 0), f: p.role === 'boss' ? p.fac : 0 }); if (c.rev.length > 6) c.rev.shift(); g.check(); g.save(true);
  }
  /** the dead do not stay down in this town unless you make sure */
  function rise(p) { if (!men.includes(p) || p.st !== 'dead' || p.taken || g.inside || dist(p, S) > 90) return; const z = g.spawn(p.x, p.z, R() < .25 ? 'runner' : 'walker'); if (!z) return; drop0(p); z.st = 'hunt'; z.see = 14; z.tx = S.x; z.tz = S.z; g.say(z, 'z_idle'); if (F().near(26) && R() < .5) talk(F().name, pick(SAY.rise)); hint('rise', 'The dead get back up unless you hit the head.'); }
  function bossDead(p, mine) {
    const c = G().case, w = G().war, f = p.fac; if (w?.str[f] != null) w.str[f] = Math.max(4, w.str[f] - 15); if (c && !c.dirOut && c.dir === f) { c.dir = ['lake', 'farm', 'shelter'].find(k => k !== f && !isDead('b:' + k)) || 'shelter'; } if (w?.open && L.war) L.war.news(`${cap(FACTIONS[f].n)} buried their ${p.name.toLowerCase()} today. ${mine ? 'The new one has your description.' : 'There is already a new one.'}`);
    if (G().job?.fac === f) { G().job = null; g.hud.objective(true); }
  }
  /** who stands at a post in a fort today. null = nobody. The next one looks different */
  function post(k, seed) { const c = G().crime, d = c?.dead?.[k]; if (d == null) return { seed, n: 0 }; if (k[0] === 'c' || G().day <= d + (k[0] === 'g' ? 1 : 0)) return null; return { seed: (seed + c.again[k] * 7919) | 0, n: c.again[k] }; }

  // Danny is the one person this does not work on, and the story will tell you why
  function danny(p) {
    if (p.out > 0) return; const t = G().tale ||= {}; t.shot = (t.shot || 0) + 1; p.out = 7; p.hands = 0; g.say(p, 'die'); L.P.hitFlash?.(p.id); if (t.shot === 1) { F().bond(-15); if (F().near(40)) g.later(1, () => talk(F().name, 'DANNY!', 0)); } g.save(true);
  }
  function up(p) {
    if (!p.danny) return; const n = G().tale.shot, r = F().near(40);
    g.hud.scene(n > 1 ? [['Danny', pick(['That is twice now. I am keeping count.', 'I would like you to find another hobby.', 'Still here. Please stop checking.'])]] : r ? [['Danny', '...Ow.'], [F().name, isRae(G()) ? 'You SHOT him! You shot your own BROTHER!' : 'You SHOT him! You shot my BROTHER!'], [F().name, 'Danny. Danny, how are you... that went right through you.'], ['Danny', 'It must have missed.'], [F().name, 'I was standing right HERE, Danny.'], ['Danny', 'Then I got lucky. Can we please not do it again?']] : [['Danny', '...Ow.'], ['You', 'You were dead.'], ['Danny', tell(G(), 'I was tired. It is different. Do not tell my sister.')]], null, () => { });
  }
  /** Rae: she goes down, gets up, and does not forget */
  function hitRae(n) { const m = F().mate, d = G().mate; if (!m || !d) return; F().hurtMate(n * .7, 'me'); if (m.st === 'down') { F().bond(-12); g.later(3, () => g.hud.toast(`You did that. Help ${F().name} up.`)); } else { F().bond(-4); talk(F().name, pick((isRae(G()) ? KEN_SAY : SAY).raeHit), 1.4); } }

  // ------------------------------------------------------------------ a gun in the face
  const canAim = () => out() && g.aim && S.mode === 'walk' && !L.riding() && WEAPONS[g.eq].t === 'gun' && !L.peace(S.x, S.z) && !g.zs.some(z => z.st === 'chase' && !z.inn && hyp(z.x - S.x, z.z - S.z) < 24);
  function inFront() { let b = null, bs = 1; for (const p of men) { if (p.st === 'dead' || p.out > 0 || p.rd || p.sentry || p.und || own(p) || L.hostile(p) || p.nb && F().mood(p.nb) <= -45) continue; const d = dist(p, S); if (d > 12 || Math.abs((p.y ?? 0) - T.walker.y) > 2.4) continue; const a = Math.abs(wrap(Math.atan2(p.x - S.x, -(p.z - S.z)) - S.heading)); if (a > .07 + .32 / Math.max(1, d)) continue; const s = a + d * .02; if (s < bs && sight(p, S)) { bs = s; b = p; } } return b; }
  function threaten(p) {
    if (p.hands > 0) { p.hands = Math.max(p.hands, 3.5); return; } if (p.told2 || p.free > clock) return; const f = p.fac && FACTIONS[p.fac], armed = p.role === 'guard' || p.role === 'boss' || p.tower;
    if (armed) { if (!p.warned) { p.warned = clock; talk(p.name, pick(SAY.warn), 0); return; } if (clock - p.warned < 2.2) return; p.told2 = 1; p.pure ??= 0; for (const q of men) if (q.fac === p.fac && alive(q) && dist(q, p) < 60) q.mad = 45; addRep(p.fac, -10); return; }
    const brave = p.nerve ??= p.nb ? HOOD[p.nb].wp && (HOOD[p.nb].bully || p.nb === 'grady' || R() < .3) ? 1 : 0 : p.wp && R() < .35 ? 1 : 0; if (brave) { p.told2 = 1; p.brave = 1; p.pure ??= 0; p.mad = 60; talk(p.name, pick(SAY.brave), 0); return; }
    p.hands = 3.5; p.held = clock; p.wit = p.wit || 0; talk(p.name, pick(p.nb ? SAY.handsNb : p.qg ? SAY.handsQ : p.role === 'trader' ? SAY.handsT : SAY.hands), 0); hint('hands', 'Hands up. Walk over to take what they have, or let them go.'); if (f && !f.peace) for (const q of men) if (q !== p && q.fac === p.fac && /guard|boss/.test(q.role) && alive(q) && dist(q, p) < 50 && sight(q, p)) { q.mad = 45; }
  }
  /** the hands come down again */
  function slip(p) { p.hands = 0; if (!alive(p)) return; if (p.wit) { p.st = 'flee'; p.mad = 40; p.see = 40; return; } p.pure ??= 0; if (clock - p.held < 5.4) { p.st = 'flee'; p.mad = 10; p.see = 10; p.free = clock + 12; return; } bolt(p, .35); }
  function rob(p) {
    p.hands = 0; p.robbed = 1; p.free = clock + 12; calmT = 0; const got = [], put = (k, n) => { const m = g.add(k, n); if (m) got.push(m > 1 ? many(k, m) : ITEMS[k].n.toLowerCase()); }, n = p.role === 'trader' ? 5 : p.qg || p.nb ? 3 : 2 + (R() * 2 | 0), B = [...POCKET]; for (let i = 0; i < n && B.length; i++) put(...B.splice(R() * B.length | 0, 1)[0]);
    if (p.wp && R() < .5 && !G().wp.some(w => w.id === p.wp)) { got.push(g.addWeapon(p.wp).toLowerCase()); p.wp = null; L.P.hold(p.id, null); } g.snd.play('pickup'); g.hud.found(got, false, 'You took ');
    if (p.nb) { const h = G().hood[p.nb]; F().like(p.nb, -34); if (h) h.robbed = G().day; for (const [o] of F().nbs()) if (o !== p.nb) F().like(o, -5); } if (p.qg) C().sore[p.qg] = G().day + 1; if (p.fac && !FACTIONS[p.fac].peace) addRep(p.fac, p.role === 'trader' ? -30 : -15); crime(p, .4); bolt(p, .45); g.hud.refresh(); g.save();
  }
  function letGo(p) { const w = p.wit; p.free = clock + 12; p.hands = 0; p.wit = 0; p.st = 'flee'; p.mad = 14; p.see = 14; talk(p.name, w ? 'I saw nothing. I was never here. I do not even own a road.' : 'You are... all right. All right. I am going.', 0); }

  // ------------------------------------------------------------------ those who come for you, and those who come to help
  const spotAt = (d0, d1) => { for (let i = 0; i < 26; i++) { const a = i < 10 ? S.heading + Math.PI + (R() - .5) * 2.6 : R() * 6.28, d = d0 + R() * (d1 - d0), x = S.x + Math.sin(a) * d, z = S.z - Math.cos(a) * d; if (!ctx.exact(x, z) || block(x, z, .8) || trunk(x, z, .5) || T.wet(x, z) > 0 || L.peace(x, z) || L.inFort(x, z)) continue; return [x, z]; } return null; };
  const room = () => out() && !Q().busy() && !Q().dog && !L.peace(S.x, S.z) && !L.inFort(S.x, S.z) && S.mode !== 'fly' && !(L.riding()?.alt > 6) && !(G().wave > 0) && !g.hud.isOpen;
  const some = o => { for (const k in o) if (o[k] == null) delete o[k]; return o; };
  function gather(n, d0, d1, f) { const s = spotAt(d0, d1), o = []; if (!s) return o; for (let i = 0; i < n; i++) { const e = Q().around(s[0], s[1], 0, 5), p = f(e, i); if (p) o.push(p); } return o; }
  function hunters() {
    const q = SQUAD[level()], n0 = men.length, o = gather(q.foot, 52, 74, (e, i) => { return Q().foe(e.x, e.z, 'hunters', some({ hot: 1, hp: 70 + level() * 12, look: { ...pick(COATS) }, wp: level() < 2 ? pick(['pistol', 'revolver', 'rifle']) : null })); }); if (q.bike && (L.riding() || o.length < 2 || R() < .6)) { Q().pack(q.bike, 'hunters', 60); for (const p of men.slice(n0)) if (p.rd) { p.look0 = 1; o.push(p); } }
    if (q.heli && !L.air.foes.length) bird = L.air.foe('heli', 'black', 760); if (!o.length && !bird) return false; start(o); const p = o[0]; if (p) g.later(1.2, () => alive(p) && g.hud.sub(p.name, pick(SAY.hunt))); return true;
  }
  function start(o) { squad = o; sq = o.length; helped = false; for (const p of o) p.hunt = 1; }
  function revenge() {
    const c = C(), i = c.rev.findIndex(e => e.at <= G().day); if (i < 0) return false; const e = c.rev[i], L0 = gather(e.c, 46, 66, (s, j) => Q().foe(s.x, s.z, e.f || 'hunters', some({ hot: 1, hp: 85, wp: e.f ? undefined : pick(['shotgun', 'rifle', 'bat', 'machete', 'revolver', 'axe']), look: e.f ? undefined : { ...pick(COATS) }, n: e.f ? undefined : `${e.n}'s ${KIN[(j + e.at) % KIN.length]}` }))); if (!L0.length) return false;
    c.rev.splice(i, 1); start(L0); const p = L0[0]; g.later(1, () => alive(p) && g.hud.sub(p.name, e.f ? 'You buried one of ours. Now we are even, or we will be.' : `This is for ${e.n}.`)); g.save(true); return true;
  }
  /** friends who hear the shooting */
  function allies() {
    const N = F().nbs().filter(([k, h]) => h.m >= 45 && HOOD[k].wp && hyp(h.x - S.x, h.z - S.z) > 130 && !men.some(p => p.nb === k || p.hk === k)).map(([k]) => ({ k })), K = Object.keys(FACTIONS).filter(f => !FACTIONS[f].peace && !FACTIONS[f].hid && rep(f) >= 60).map(f => ({ f })), all = [...N, ...K]; if (!all.length) return; const e = pick(all), s = spotAt(26, 44); if (!s) return;
    for (let i = 0; i < (e.f ? 2 : 1); i++) { const c = e.k && HOOD[e.k], p = person(s[0] + i * 1.4, s[1], { role: 'helper', ally: 1, fol: 1, qz: 1, gfx: c ? 'civilian' : 'guard', look: c?.look, fac: e.f, hk: e.k, name: c ? c.n : FACTIONS[e.f].n, wp: c ? c.wp : pick(FACTIONS[e.f].guns), seed: e.k ? g.hash(e.k) : (R() * 1e9) | 0 }); if (p) { p.hp = 160; p.guest = 1; if (!i) g.later(1.5, () => alive(p) && g.hud.sub(p.name, pick(SAY.ally))); } }
  }
  const followers = () => men.filter(p => p.fol && p.ally && !p.guest && p.st !== 'dead').length;
  /** somebody you helped walks along for a while */
  function walkWith(p) { Object.assign(p, { role: 'helper', ally: 1, fol: 1, qz: 1, foe: null, path: null, st: 'idle' }); p.hp = 140; g.hud.toast(`${p.name} is with you. On foot, so do not ride off.`); }
  function sendOff(p, t) { p.fol = 0; p.ally = 0; p.role = 'civ'; p.qz = 0; p.guest = 0; p.home = { x: p.x, z: p.z }; const a = R() * 6.28; p.path = { x: p.x + Math.sin(a) * 160, z: p.z - Math.cos(a) * 160 }; if (t) g.hud.toast(t); }
  function chat(p) { g.hud.talk({ name: p.name, sub: p.guest ? 'Came to help' : 'Walking with you', text: pick(p.guest ? ['That was the last of them, I think.', 'You would do the same for me. You did, actually.'] : ['Lead on. I will watch the back.', 'It is better out here with somebody.', 'I had forgotten how to walk slowly.']), opts: [{ t: 'Thank you. You can go home', f: () => sendOff(p) }] }); }

  // ------------------------------------------------------------------ paying it off
  const purse = () => Object.entries(WORTH).reduce((a, [k, v]) => a + v * (G().bag[k] || 0), 0);
  function pay(n) { for (const [k, v] of Object.entries(WORTH).sort((a, b) => a[1] - b[1])) while (n > 0 && G().bag[k] > 0) { g.take({ [k]: 1 }); n -= v; } }
  function bossOpts(p, O) { const l = level(), n = l * 3; if (!l) return; O.push({ t: `Make the posters go away: ${n} worth of trade goods`, off: rep(p.fac) < -10 || purse() < n, note: rep(p.fac) < -10 ? 'They need to like you more first' : `You carry ${purse()} worth. Coins, watches, rings, cigarettes and so on`, f: () => { pay(n); C().heat = 0; g.snd.play('objective'); L.sayAs(p, 'Posters come off walls easier than they go up. You were never here.'); g.hud.refresh(); g.save(true); } }); }

  // ------------------------------------------------------------------ a fort with nobody left in it
  function emptyFort() { const f = L.inFort(S.x, S.z); if (!f || f.id === 'home' || !f.f || f.f.hid || f.f.peace || !f.men || men.some(p => p.fort === f.id && p.st !== 'dead' && /guard|boss/.test(p.role))) return null; const [l, w] = f.f.r, [x, z] = L.ring(f.f).M(l - 11, w - 4); return hyp(x - S.x, z - S.z) < 3.6 ? f : null; }
  function strip(f) { const c = C(), F0 = f.f, got = [], put = (k, n) => { const m = g.add(k, n); if (m) got.push(many(k, m)); }; c.loot[f.id] = G().day; const gun = F0.guns.find(k => !G().wp.some(w => w.id === k)); if (gun) got.push(g.addWeapon(gun).toLowerCase()); for (const [k, n] of [['ammo30', 18], ['ammo9', 30], ['shells', 12], ['kit', 1], ['molotov', 2], ['gas', 1]]) put(k, n); g.snd.play('pickup'); g.hud.found(got.slice(0, 6), got.length < 4, 'You cleaned them out: '); if (G().war?.str[f.id] != null) G().war.str[f.id] = Math.max(4, G().war.str[f.id] - 20); g.hud.refresh(); g.save(true); }

  function actions() {
    if (!out() || L.riding()) return []; const A = []; let b = null, bd = 2.7; for (const p of men) if (p.hands > 0 && p.st !== 'dead') { const d = dist(p, S); if (d < bd) { bd = d; b = p; } } if (b) { if (!b.robbed) A.push({ t: 'Take what they have', f: () => rob(b), main: 1 }); A.push({ t: b.wit ? 'Tell them to keep quiet' : 'Let them go', f: () => letGo(b) }); return A; }
    const f = emptyFort(); if (f) { const h = G().war?.open ? L.war.holds(f.id) : []; if (h.length) A.push({ t: 'Open the cold case', f: () => L.war.won(h[0], 'Nobody was left to say no'), main: 1 }); if (!(C().loot[f.id] + 3 > G().day)) A.push({ t: 'Take their supplies', f: () => strip(f), main: !h.length }); } return A;
  }

  // ------------------------------------------------------------------ running people over
  /** x, z = you, s, c = the way you are going, v = speed, r = half as wide as you are, len = how far ahead. Gives back how much speed is left */
  function ram(x, z, s, c, v, r, len, heavy) {
    if (G().vs) clock += .016; let k = 1; for (const p of [...men]) { if (p.st === 'dead' || p.tower || p.rd || p.out > 0 || p.ran > clock) continue; const dx = p.x - x, dz = p.z - z, u = dx * s + dz * c, w = dx * -c + dz * s; if (u < -.5 || u > 9 || Math.abs(w) > r + 1.2) continue; if (own(p) && !quiet(p)) continue;
      if (u > len) { if (v > 7 && !(p.jump > clock)) { p.jump = clock + 2.4; if (R() < (own(p) ? .8 : p.role === 'civ' ? .5 : .35)) { p.dod = .42; const q = Math.sign(w || R() - .5); p.dx = -c * q; p.dz = s * q; } } continue; } if (Math.abs(w) > r + (p.net ? .6 : .3) || v < 4) continue; if (own(p) && p.jump > clock && R() < .6) continue;
      p.ran = clock + .8; g.direct = 2; g.damage(p, (heavy ? 50 : 14) + v * (heavy ? 13 : 7), false, s, c, true); g.direct = 0; g.snd.play('hit_blunt'); g.shake(.4); g.buzz(30); k *= heavy ? .94 : .8; } return k;
  }

  // ------------------------------------------------------------------ the mark over somebody who is running to tell
  let bang = null; const signs = []; function sign(i) { if (signs[i]) return signs[i]; bang ||= (() => { const c = document.createElement('canvas'); c.width = 48; c.height = 96; const q = c.getContext('2d'); q.font = '900 92px system-ui, sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.lineWidth = 12; q.lineJoin = 'round'; q.strokeStyle = '#1c1208'; q.strokeText('!', 24, 50); q.fillStyle = '#ffc531'; q.fillText('!', 24, 50); return new THREE.CanvasTexture(c); })(); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: bang, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false })); s.renderOrder = 20; s.visible = false; ctx.scene.add(s); return signs[i] = s; }

  function step(dt) {
    clock += dt; const q = G(); if (!q) return; const W0 = men.filter(p => p.wit && p.st !== 'dead'); let i = 0; for (const p of W0) { if (g.inside || i > 3) break; const s = sign(i++), d = dist(p, S), k = .42 + d * .017; s.position.set(p.x, p.y + 2.3 + k * .4 + Math.sin(clock * 6) * .05, p.z); s.scale.set(k * .5, k, 1); s.visible = true; } for (; i < signs.length; i++) signs[i].visible = false;
    for (const p of W0) { p.wt = (p.wt || 0) + dt; if (p.hands > 0) p.wt = Math.min(p.wt, 8); if (dist(p, S) > 72 || p.wt > (g.inside ? 6 : 34)) told(p); }
    if (canAim()) { const b = inFront(); if (b && b === aimOn) { aimT += dt; if (aimT > .4) threaten(b); } else { aimOn = b; aimT = 0; } } else aimOn = null;
    if ((slow -= dt) > 0) return; const e = .3 - slow; slow = .3; const c = q.crime; g.hud.heat?.(level(), W0.length); if (!c) return; calmT += e; const near = squad.filter(alive);
    for (const p of near) { p.away = dist(p, S) > 165 ? (p.away || 0) + e : 0; if (p.away > 7 || p.away > 1 && g.inside) { if (p.rd) { p.rd.o.dispose(); p.rd = null; } drop0(p); } } if (sq && !squad.some(alive)) { sq = 0; squad = []; calmT = Math.max(calmT, 25); cool(.35); }
    if (bird && (bird.gone || !level())) { if (!bird.gone && L.air.foes.includes(bird)) { bird.gone = 1; bird.o.dispose(); L.air.foes.splice(L.air.foes.indexOf(bird), 1); } bird = null; }
    if (calmT > 45 && c.heat > 0 && !squad.length) cool(e / 120); if (c.heat < .05) c.heat = 0;
    for (const p of [...men]) { if (p.ally && p.st !== 'dead') { const d = dist(p, S); if (d > 120) { drop0(p); if (!p.guest) g.hud.toast(`${p.name} could not keep up, and went home.`); } else if (p.guest && !squad.length && clock > (p.bye ??= clock + 9)) { talk(p.name, pick(['Good. That is that. Shout if there are more.', 'I left soup on. You owe me a soup.', 'Quiet again. I will walk home, then.']), 0); sendOff(p); } } }
    if (level() > 1 && out() && !L.riding()) for (const p of men) if (p.role === 'civ' && !p.fac && !p.knew && !p.wit && p.st !== 'dead' && !L.hostile(p) && dist(p, S) < 15 && sight(p, S)) { p.knew = 1; if (R() < .55) { talk(p.name, pick(SAY.poster), 6); p.st = 'flee'; p.mad = 12; p.see = 12; } }
    if (!room()) return; if (squad.length) { if (!helped && squad.length && calmT > 0 && near.some(p => dist(p, S) < 50)) { helped = true; if (R() < .8) g.later(5, () => squad.some(alive) && allies()); } return; }
    if (level() && (cd -= e) <= 0) { cd = hunters() ? SQUAD[level()].cd : 6; return; } if (c.rev.length && (revT -= e) <= 0) { revT = 9; if (calmT > 25 && R() < .35 && !(q.base && hyp(q.base.x - S.x, q.base.z - S.z) < 45)) revenge(); }
  }
  /** you went down. Whoever was after you has what they came for */
  function died() { if (squad.some(alive)) { for (const p of squad) if (alive(p)) p.path = { x: p.x + 200, z: p.z }; const l = level(); if (l) { C().heat = Math.max(0, C().heat - 2.5); g.later(4, () => g.hud.toast('They took your picture, collected the money and left.')); } } }
  function day() { const c = G().crime; if (!c) return; if (c.heat) cool(1.2); for (const k in c.sore) if (c.sore[k] < G().day) delete c.sore[k]; }
  function clear() { squad = []; sq = 0; bird = null; aimOn = null; cd = 30; revT = 20; calmT = 0; for (const s of signs) s.visible = false; }
  function marks() { const O = []; for (const p of men) if (p.st !== 'dead') { if (p.wit) O.push({ x: p.x, z: p.z, t: 'Somebody who saw you', c: '#e08a00', small: 1, k: 'man' }); else if (p.hunt) O.push({ x: p.x, z: p.z, t: p.name, c: '#d1261c', small: 1, k: 'man', hot: 1 }); else if (p.ally) O.push({ x: p.x, z: p.z, t: p.name, c: '#3f9142', small: 1, k: 'man' }); } return O; }
  /** for the Town tab: [heading, text, mark] */
  function rows() { const c = G().crime, l = level(), O = []; if (!c) return O; if (l) O.push([`Bounty ${l} of 5`, `${LEVEL[l]}. Lay low, sleep, collect a bounty yourself, or pay a clan boss who likes you.`, 'Wanted']); else if (c.rev.length) O.push(['Somebody is grieving', 'And asking who did it.', '']); return O; }
  const graves = () => (G().crime?.bury || []).map(([n, d, m]) => [n, `Day ${d}`, m ? 'You' : 'The dead']);

  // ------------------------------------------------------------------ the story goes on without them
  const stand = w => { const s = STAND[w]; if (!s || !isDead('q:' + s[0])) return w; const o = s[1].find(([k]) => !isDead('q:' + k)); return o ? o[1] : null; };
  /** who says a line now. null = nobody, leave it out */
  function who(w) { if (!G()?.crime) return w; if (w === 'Radio Nobody') { const j = stand('Juno'); return j === 'Juno' ? w : j; } if (w === 'Colonel Ames' && isDead('b:militia')) return 'Major Hale'; return stand(w); }
  function cast(s, w) {
    if (!G()?.crime || typeof s !== 'string') return s; if (isDead('b:militia')) s = s.replace(/Colonel Ames/g, 'Major Hale').replace(/\bCOLONEL\b/g, 'MAJOR').replace(/\bColonel\b(?! Pike)/g, 'Major');
    if (isDead('q:nana')) { const o = stand('Nana Fitz'); s = s.replace('a woman of eighty-one with two shotguns', o === 'Sarge' ? 'an old soldier who counts his bullets out loud' : o === 'Moe' ? 'a derby champion with a borrowed shotgun' : 'nobody over sixty'); if (w === 'Nana Fitz') s = s.replace(/, dear\b/g, ''); }
    if (isDead('q:juno')) { const o = stand('Juno'); if (w === 'Juno' || w === 'Radio Nobody') s = s.replace('Radio Nobody here, on a car battery.', `${o} here. Juno left me her mast and one car battery.`).replace('This is Radio Nobody', 'This used to be Radio Nobody'); s = o ? s.replace(/\bJuno\b(?! left)/g, o) : s.replace('Juno, are you getting this?', 'I hope somebody is writing this down.').replace(/\bJuno\b/g, 'the radio'); } return s;
  }
  return { step, clear, day, school: () => hint('school', 'Nobody gets hurt on the school grounds.'), died, may, blow, fallen, danny, up, hitRae, slip, post, bossOpts, actions, ram, marks, rows, graves, cool, who, cast, isDead, walkWith, followers, chat, quiet, get level() { return level(); }, get squad() { return squad; }, raise, told, sore: k => (G()?.crime?.sore?.[k] || 0) >= (G()?.day || 0), get heat() { return G()?.crime?.heat || 0; }, _: { hunters, revenge, allies, crime, rob, threaten, bolt, rise } };
}
