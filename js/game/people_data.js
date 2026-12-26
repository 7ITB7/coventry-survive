// Survive mode, the living: rides, dogs, factions, jobs, trades. Plain data. Factions, survivors and their stories are invented.
export const RIDES = {
  quad: { n: 'Quad', road: 20, off: 14, acc: 7.5, L: 1.32, steer: .6, grip: 7.6, r: .72, sips: 210 },
  dirt: { n: 'Dirt bike', road: 27, off: 17, acc: 10, L: 1.42, steer: .66, grip: 8.6, r: .5, sips: 170 },
  car: { n: 'Car', road: 30, off: 13, acc: 5, L: 2.8, steer: .6, grip: 8, r: 1, sips: 300 }, // the numbers of each kind are in drive.js
  row: { n: 'Rowboat', water: 1 }, motor: { n: 'Motorboat', water: 1 }, jet: { n: 'Jet ski', water: 1 }, swan: { n: 'Swan boat', water: 1 }, // the numbers are in boats.js
  heli: { n: 'Helicopter', road: 46, off: 46, acc: 9, L: 3, steer: .6, grip: 8, r: 1.6, sips: 520 }, balloon: { n: 'Hot air balloon', road: 9, off: 9, acc: 2, L: 3, steer: .4, grip: 4, r: 1, sips: 900 }
};
export const LIVERY = ['red', 'green', 'blue', 'orange', 'yellow', 'black', 'white', 'tan'];
export const DOGS = {
  otis: { n: 'Otis', hp: 180, dmg: 48, spd: 8, bold: 15, d: 'The strongest bite. Knocks zombies flat', slot: [-1.5, 1.5] },
  orson: { n: 'Orson', hp: 125, dmg: 27, spd: 11, bold: 19, d: 'The fastest. Draws zombies away from you', slot: [1.7, 1.2] },
  boomer: { n: 'Boomer', hp: 125, dmg: 27, spd: 9.5, bold: 14, d: 'The nose. Marks animals and strangers on your map', slot: [1.5, 2.9] },
  charlie: { n: 'Charlie', hp: 95, dmg: 17, spd: 8, bold: 7, d: 'The lookout. Barks early, and digs up small finds', slot: [-1.4, 3] }
};
// p = middle of the fort, r = half length and half width, h = heading of the main gate
export const FACTIONS = {
  lake: { n: 'Lakeside Watch', x: 2342, z: 1110, r: [19, 16], a: .1, style: 'timber', tint: '#2f6f9f', emblem: 0, rep: 5, guns: ['rifle', 'carbine', 'pistol'], d: 'Boat people. Strict at the gate, fair in a trade', boss: 'Harbor master' },
  farm: { n: 'Homestead Growers', x: 2662, z: 126, r: [23, 18], a: .35, style: 'sandbag', tint: '#4d7a3a', emblem: 1, rep: 20, guns: ['shotgun', 'rifle', 'revolver'], d: 'They kept planting. They feed whoever helps', boss: 'Field boss' },
  kings: { n: 'Turnpike Kings', x: 314, z: -774, r: [21, 17], a: 0, style: 'scrap', tint: '#b5432a', emblem: 2, rep: -45, guns: ['smg', 'sawed', 'pistol', 'shotgun', 'revolver'], d: 'They take what comes down Route 31. Keep away or go armed', boss: 'Road captain' },
  shelter: { n: 'The School Shelter', x: 2193, z: -470, r: [25, 19], a: 0, style: 'container', tint: '#d6d2c4', emblem: 0, rep: 30, guns: [], peace: 1, d: 'Open to everyone. No fighting on the school grounds', boss: 'Shelter lead' },
  quiet: { n: 'The Quiet', x: -74, z: 294, r: [20, 16], a: .2, style: 'timber', tint: '#8f8a7c', emblem: 1, rep: -30, guns: ['crossbow', 'machete', 'bow', 'sabre'], d: 'They think the dead are at peace, and that you are the loud ones', boss: 'Mother Superior' },
  scrap: { n: 'Scrapyard Union', x: 3718, z: 854, r: [23, 17], a: -.15, style: 'scrap', tint: '#c9781f', emblem: 2, rep: -8, guns: ['shotgun', 'sawed', 'rifle', 'wrench'], d: 'Anything with bolts in it is theirs. Everything has bolts in it', boss: 'Yard boss' },
  riders: { n: 'Rail Riders', x: 2158, z: 1778, r: [20, 16], a: .4, style: 'sandbag', tint: '#c2a21c', emblem: 0, rep: -5, guns: ['smg', 'revolver', 'pistol', 'carbine'], d: 'They came in on the rail line and took the ball fields. They sleep in their boots', boss: 'Conductor' },
  militia: { n: 'Hale\'s Militia', x: 1170, z: -790, r: [23, 18], a: .1, style: 'timber', tint: '#5a4a86', emblem: 1, rep: 0, guns: ['rifle', 'musket', 'scoped', 'carbine'], d: 'Drums at dawn, rules for everything, and very good shots', boss: 'Colonel Ames' },
  lantern: { n: 'Station Nine', x: 2220, z: -1346, r: [26, 22], a: 0, style: 'container', tint: '#3a4a4e', emblem: 2, rep: -100, guns: ['carbine', 'smg', 'quiet'], d: 'Where it began', boss: 'The director', hid: 1 }
};
export const FIRST = ['Marlow', 'Tess', 'Dale', 'Rowan', 'June', 'Cole', 'Ivy', 'Wes', 'Nora', 'Hank', 'Lena', 'Otto', 'Pearl', 'Reid', 'Sadie', 'Gus', 'Mae', 'Vern', 'Cleo', 'Boyd', 'Faye', 'Nash', 'Willa', 'Roy'];
export const TALK = {
  civ: ['You are the first calm face I have seen all day.', 'Stay off the road after dark. They hear engines.', 'We board the windows at eight and keep quiet.', 'I still check on the neighbors. The ones who answer.', 'The woods are quieter than Main Street, if you can stand it.', 'Those are good dogs. Keep them close.'],
  guard: ['Keep your hands where I can see them.', 'Quiet shift. I like quiet.', 'We lost two wall sections last night. Fixed now.', 'Trader is inside. Be polite.'],
  shelter: ['Eat something. There is soup in the tent.', 'No fighting here. That is the only rule.', 'People sleep in the school. We keep it calm out here.']
};
// what a trader may offer: [give, n, get, n]
export const TRADES = [
  [['scrap', 5], ['ammo9', 14]], [['cloth', 4], ['bandage', 3]], [['beans', 2], ['shells', 6]], [['wood', 6], ['nails', 16]], [['parts', 2], ['gas', 1]], [['meat', 3], ['ammo30', 6]], [['soup', 2], ['kit', 1]], [['ammo9', 10], ['beans', 3]],
  [['parts', 3], ['!rifle', 1]], [['scrap', 9], ['!machete', 1]], [['steak', 3], ['!bow', 1]], [['nails', 20], ['parts', 2]], [['soda', 3], ['arrow', 8]], [['shells', 6], ['water', 4]], [['seeds', 2], ['apple', 6]], [['kit', 2], ['!shotgun', 1]],
  [['watch', 1], ['!carbine', 1]], [['ring', 1], ['ammo556', 60]], [['coin', 4], ['ammo30', 12]], [['whiskey', 2], ['!revolver', 1]], [['camera', 1], ['!crossbow', 1]], [['record', 2], ['kit', 2]], [['cigs', 3], ['gas', 1]], [['comic', 2], ['pipebomb', 2]],
  [['cards', 1], ['coffee', 2]], [['leather', 3], ['vest', 1]], [['plate', 2], ['!smg', 1]], [['honey', 2], ['molotov', 3]], [['coin', 2], ['xbolt', 10]], [['ring', 2], ['!scoped', 1]], [['parts', 4], ['!sledge', 1]], [['jam', 3], ['!spikebat', 1]],
  [['watch', 2], ['!ar15', 1]], [['ring', 1], ['!mp5', 1]], [['coin', 5], ['!combat', 1]], [['camera', 2], ['!dmr', 1]], [['ring', 3], ['!fifty', 1]], [['watch', 1], ['ammo50', 6]], [['pipebomb', 3], ['rocket', 1]], [['ring', 1], ['rocket', 2]]
];
export const JOBS = [
  { k: 'clear', t: n => `Clear ${n} zombies near the walls`, n: [6, 12], rep: 14 },
  { k: 'bring', i: 'wood', t: n => `Bring ${n} wood`, n: [10, 18], rep: 12 }, { k: 'bring', i: 'scrap', t: n => `Bring ${n} scrap metal`, n: [6, 12], rep: 12 }, { k: 'bring', i: 'bandage', t: n => `Bring ${n} bandages`, n: [3, 5], rep: 14 },
  { k: 'bring', i: 'meat', t: n => `Hunt and bring ${n} raw meat`, n: [3, 6], rep: 14 }, { k: 'raid', t: () => 'Drive off the Turnpike Kings camp', n: [3, 5], rep: 24 }, { k: 'fetch', t: () => 'Bring back the lost supply crate', n: [1, 1], rep: 18 }
];
export const REWARD = [['ammo9', 24], ['shells', 10], ['ammo30', 10], ['arrow', 12], ['kit', 2], ['gas', 2], ['parts', 4], ['beans', 5], ['ammo556', 30], ['pipebomb', 2], ['molotov', 3], ['mre', 2], ['vest', 1], ['xbolt', 10]];
// chance weights, herd size, how near they let you come (m), speeds, meat, when: d day, n night, any
export const WILD = {
  deer: { n: 'deer', w: 5, herd: 3, shy: 30, walk: 1, run: 11, hp: 70, meat: 3, on: [0, 2, 3, 11, 14] }, buck: { n: 'buck', w: 2, herd: 1, shy: 34, walk: 1, run: 11, hp: 85, meat: 4, on: [0, 2, 3, 11, 14] },
  turkey: { n: 'turkey', w: 4, herd: 4, shy: 20, walk: .8, run: 6, hp: 26, meat: 1, on: [0, 1, 2, 3], day: 1 }, goose: { n: 'goose', w: 3, herd: 4, shy: 12, walk: .6, run: 4, hp: 24, meat: 1, on: [1, 2, 9, 12], fly: 1, wet: 1 },
  coyote: { n: 'coyote', w: 2, herd: 2, shy: 18, walk: 1.4, run: 10, hp: 55, meat: 1, on: [0, 2, 11, 14], dusk: 1 }, fox: { n: 'fox', w: 2, herd: 1, shy: 22, walk: 1.2, run: 9, hp: 35, meat: 1, on: [0, 1, 2, 11, 14] },
  raccoon: { n: 'raccoon', w: 2, herd: 1, shy: 10, walk: .8, run: 5, hp: 35, meat: 1, on: [0, 1, 4, 11], dusk: 1 }, bear: { n: 'black bear', w: 1, herd: 1, shy: 0, walk: 1.1, run: 8, hp: 320, meat: 7, on: [0, 11, 14], fierce: 1, dmg: 26 }
};
