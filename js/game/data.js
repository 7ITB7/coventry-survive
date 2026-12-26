// Survive mode: items, weapons, loot, recipes, build list and the story steps. Plain data, no engine code.
/** "3 fire bottles", "2 jars of honey", "4 wood" */
const MASS = new Set(['jerky', 'squash', 'meat', 'steak', 'peanut', 'cereal', 'syrup', 'jam', 'corn', 'stew', 'dogfood', 'soup', 'grilled', 'water', 'coffee', 'juice', 'whiskey', 'tape', 'wood', 'scrap', 'cloth', 'rope', 'powder', 'leather']);
export const many = (k, n) => { const s = ITEMS[k].n.toLowerCase(); return `${n} ${n === 1 || MASS.has(k) || /s$/.test(s) && !/ of /.test(s) ? s : / of /.test(s) ? s.replace(' of', 's of') : s + (/ch$/.test(s) ? 'es' : 's')}`; };
export const ITEMS = {
  beans: { n: 'Canned beans', k: 'food', w: 1, food: 34 }, soup: { n: 'Canned soup', k: 'food', w: 1, food: 26, water: 10 }, bar: { n: 'Granola bar', k: 'food', w: .3, food: 14 }, jerky: { n: 'Jerky', k: 'food', w: .3, food: 18, water: -4 }, apple: { n: 'Apple', k: 'food', w: .3, food: 10, water: 8 }, squash: { n: 'Garden squash', k: 'food', w: .8, food: 24, water: 6 },
  meat: { n: 'Raw meat', k: 'food', w: .7, food: 9, water: -3 }, steak: { n: 'Cooked meat', k: 'food', w: .6, food: 48 },
  peanut: { n: 'Peanut butter', k: 'food', w: .7, food: 42, water: -5 }, chips: { n: 'Bag of chips', k: 'food', w: .2, food: 12, water: -5 }, cereal: { n: 'Dry cereal', k: 'food', w: .5, food: 22 }, tuna: { n: 'Can of tuna', k: 'food', w: .4, food: 24 }, candy: { n: 'Candy bar', k: 'food', w: .1, food: 9, sta: 25 }, honey: { n: 'Jar of honey', k: 'food', w: .6, food: 28, hp: 8 }, syrup: { n: 'Maple syrup', k: 'food', w: .8, food: 26, sta: 30 }, jam: { n: 'Homemade jam', k: 'food', w: .5, food: 20, water: 4 }, corn: { n: 'Sweet corn', k: 'food', w: .4, food: 14, water: 5 }, stew: { n: 'Hunter stew', k: 'food', w: .8, food: 62, water: 18, hp: 12 }, mre: { n: 'Army ration', k: 'food', w: .7, food: 60 },
  dogfood: { n: 'Dog food', k: 'food', w: 1, dogs: 60 },
  fish: { n: 'Fish fillet', k: 'food', w: .5, food: 11, hp: -4 }, grilled: { n: 'Grilled fish', k: 'food', w: .4, food: 38, hp: 6 }, worms: { n: 'Worms', k: 'bait', w: .02 }, finger: { n: 'Finger', k: 'bait', w: .05 },
  water: { n: 'Bottled water', k: 'drink', w: .8, water: 38 }, soda: { n: 'Can of soda', k: 'drink', w: .5, water: 22, food: 5 }, rain: { n: 'Jar of rainwater', k: 'drink', w: .8, water: 30 }, coffee: { n: 'Cold coffee', k: 'drink', w: .4, water: 14, pep: 60 }, energy: { n: 'Energy drink', k: 'drink', w: .4, water: 16, pep: 110 }, juice: { n: 'Apple cider', k: 'drink', w: .8, water: 30, food: 8 }, whiskey: { n: 'Whiskey', k: 'drink', w: .7, water: -6, hp: 16 },
  bandage: { n: 'Bandage', k: 'med', w: .2, hp: 32 }, kit: { n: 'First aid kit', k: 'med', w: 1, hp: 75 }, pills: { n: 'Painkillers', k: 'med', w: .1, hp: 14 }, vitamins: { n: 'Vitamins', k: 'med', w: .1, hp: 6, vita: 1 }, adrenaline: { n: 'Adrenaline shot', k: 'med', w: .1, hp: 45, sta: 100, pep: 45 },
  vest: { n: 'Armored vest', k: 'gear', w: 3 }, boots: { n: 'Trail boots', k: 'gear', w: 1 }, pack: { n: 'Hiking pack', k: 'gear', w: .5 }, tape: { n: 'Duct tape', k: 'gear', w: .3 },
  molotov: { n: 'Fire bottle', k: 'throw', w: .7 }, pipebomb: { n: 'Pipe bomb', k: 'throw', w: .8 }, horn: { n: 'Air horn', k: 'throw', w: .3 },
  wood: { n: 'Wood', k: 'mat', w: .8 }, nails: { n: 'Nails', k: 'mat', w: .05 }, scrap: { n: 'Scrap metal', k: 'mat', w: .6 }, cloth: { n: 'Cloth', k: 'mat', w: .15 }, parts: { n: 'Machine parts', k: 'mat', w: .5 }, seeds: { n: 'Seed packet', k: 'mat', w: .05 }, rope: { n: 'Rope', k: 'mat', w: .5 }, bottle: { n: 'Empty bottle', k: 'mat', w: .3 }, powder: { n: 'Gunpowder', k: 'mat', w: .2 }, leather: { n: 'Leather', k: 'mat', w: .4 }, battery: { n: 'Batteries', k: 'mat', w: .1 }, plate: { n: 'Steel plate', k: 'mat', w: 1.5 },
  watch: { n: 'Gold watch', k: 'trade', w: .1 }, ring: { n: 'Diamond ring', k: 'trade', w: .02 }, cigs: { n: 'Cigarettes', k: 'trade', w: .05 }, comic: { n: 'Old comic book', k: 'trade', w: .1 }, camera: { n: 'Film camera', k: 'trade', w: .5 }, record: { n: 'Vinyl record', k: 'trade', w: .3 }, coin: { n: 'Silver coin', k: 'trade', w: .02 }, cards: { n: 'Deck of cards', k: 'trade', w: .1 },
  gas: { n: 'Gas can', k: 'fuel', w: 3 },
  ammo9: { n: 'Pistol rounds', k: 'ammo', w: .02 }, shells: { n: 'Shotgun shells', k: 'ammo', w: .05 }, ammo30: { n: 'Rifle rounds', k: 'ammo', w: .04 }, arrow: { n: 'Arrows', k: 'ammo', w: .05 }, ammo556: { n: 'Carbine rounds', k: 'ammo', w: .03 }, ammo50: { n: 'Heavy rounds', k: 'ammo', w: .12 }, rocket: { n: 'Rockets', k: 'ammo', w: 2 }, ball: { n: 'Musket balls', k: 'ammo', w: .05 }, xbolt: { n: 'Crossbow bolts', k: 'ammo', w: .06 },
  radio: { n: 'Emergency radio', k: 'quest', w: 3 }, antibiotics: { n: 'Antibiotics', k: 'quest', w: .2 }, generator: { n: 'Generator', k: 'quest', w: 9 }
};
// dmg per hit, reach m, arc rad, sta stamina, noise m, dur uses
export const WEAPONS = {
  fists: { n: 'Bare hands', t: 'melee', dmg: 11, reach: 1.55, arc: .5, sta: 5, noise: 6, rank: 0 },
  hammer: { n: 'Hammer', t: 'melee', dmg: 30, reach: 1.65, arc: .5, sta: 7, noise: 9, dur: 90, rank: 2 },
  knife: { n: 'Kitchen knife', t: 'melee', dmg: 27, reach: 1.55, arc: .42, sta: 5, noise: 5, dur: 60, rank: 1, blade: 1 },
  crowbar: { n: 'Crowbar', t: 'melee', dmg: 40, reach: 1.9, arc: .6, sta: 9, noise: 10, dur: 190, rank: 5 },
  bat: { n: 'Baseball bat', t: 'melee', dmg: 42, reach: 2.05, arc: .75, sta: 10, noise: 11, dur: 100, rank: 4 },
  spear: { n: 'Spear', t: 'melee', dmg: 40, reach: 2.75, arc: .3, sta: 9, noise: 6, dur: 60, rank: 3, blade: 1 },
  machete: { n: 'Machete', t: 'melee', dmg: 52, reach: 1.95, arc: .7, sta: 8, noise: 7, dur: 130, rank: 6, blade: 1 },
  axe: { n: 'Wood axe', t: 'melee', dmg: 74, reach: 2.05, arc: .55, sta: 14, noise: 11, dur: 130, rank: 7, blade: 1 },
  pan: { n: 'Cast iron pan', t: 'melee', dmg: 33, reach: 1.6, arc: .6, sta: 7, noise: 14, dur: 240, rank: 2.5 },
  wrench: { n: 'Pipe wrench', t: 'melee', dmg: 38, reach: 1.7, arc: .5, sta: 8, noise: 10, dur: 200, rank: 3.5 },
  club: { n: 'Golf club', t: 'melee', dmg: 36, reach: 2.2, arc: .7, sta: 8, noise: 9, dur: 45, rank: 3.2 },
  hatchet: { n: 'Hatchet', t: 'melee', dmg: 47, reach: 1.7, arc: .5, sta: 8, noise: 8, dur: 120, rank: 5.5, blade: 1 },
  shovel: { n: 'Shovel', t: 'melee', dmg: 50, reach: 2.3, arc: .7, sta: 11, noise: 11, dur: 130, rank: 5.6 },
  fork: { n: 'Pitchfork', t: 'melee', dmg: 56, reach: 2.7, arc: .34, sta: 10, noise: 8, dur: 90, rank: 6.2, blade: 1 },
  spikebat: { n: 'Spiked bat', t: 'melee', dmg: 64, reach: 2.05, arc: .75, sta: 11, noise: 11, dur: 90, rank: 6.6, blade: 1 },
  sabre: { n: 'Militia saber', t: 'melee', dmg: 60, reach: 2.2, arc: .8, sta: 8, noise: 7, dur: 150, rank: 6.8, blade: 1 },
  sledge: { n: 'Sledgehammer', t: 'melee', dmg: 118, reach: 2.15, arc: .65, sta: 21, noise: 14, dur: 220, rank: 8 },
  // kick = camera, me = what one hit does to you from other people's hands, foe = to anyone else, cd = their pause, good = how close they come
  bow: { n: 'Hunting bow', t: 'gun', dmg: 78, head: 2.2, range: 55, spread: .012, noise: 8, ammo: 'arrow', mag: 1, rank: 1, kick: .006, snd: 'bow_shot', me: 12, foe: 60, cd: 2.4, good: 22 },
  pistol: { n: 'Pistol', t: 'gun', dmg: 42, head: 2.8, range: 60, spread: .016, noise: 85, ammo: 'ammo9', mag: 12, rank: 2, kick: .022, me: 8, foe: 34, cd: 1.1, good: 24 },
  quiet: { n: 'Silenced pistol', t: 'gun', dmg: 38, head: 3.4, range: 50, spread: .013, noise: 15, ammo: 'ammo9', mag: 12, rank: 2.4, kick: .015, me: 8, foe: 32, cd: 1.1, good: 22 },
  revolver: { n: 'Revolver', t: 'gun', dmg: 82, head: 2.8, range: 70, spread: .012, noise: 115, ammo: 'ammo9', mag: 6, rank: 2.8, kick: .04, me: 12, foe: 60, cd: 1.5, good: 24 },
  sawed: { n: 'Sawed-off shotgun', t: 'gun', dmg: 25, pellets: 12, head: 1.4, range: 15, spread: .13, noise: 140, ammo: 'shells', mag: 2, rank: 2.9, kick: .075, me: 22, foe: 110, cd: 2.4, good: 8, near: 1 },
  shotgun: { n: 'Shotgun', t: 'gun', dmg: 24, pellets: 8, head: 1.5, range: 24, spread: .07, noise: 130, ammo: 'shells', mag: 6, rank: 3, kick: .055, after: ['pump', .24], me: 20, foe: 90, cd: 1.9, good: 13, near: 1 },
  smg: { n: 'Submachine gun', t: 'gun', dmg: 25, head: 2.2, range: 45, spread: .03, noise: 95, ammo: 'ammo9', mag: 30, rank: 3.6, auto: 1, kick: .008, me: 6, foe: 26, cd: .3, good: 18 },
  crossbow: { n: 'Crossbow', t: 'gun', dmg: 128, head: 2.4, range: 65, spread: .006, noise: 9, ammo: 'xbolt', mag: 1, rank: 3.7, kick: .012, snd: 'xbow_shot', me: 15, foe: 90, cd: 3, good: 24 },
  musket: { n: 'Militia musket', t: 'gun', dmg: 290, head: 2, range: 90, spread: .016, noise: 190, ammo: 'ball', mag: 1, rank: 3.8, kick: .07, me: 26, foe: 160, cd: 5, good: 26 },
  rifle: { n: 'Hunting rifle', t: 'gun', dmg: 130, head: 3, range: 160, spread: .004, noise: 170, ammo: 'ammo30', mag: 5, rank: 4, kick: .04, after: ['bolt', .2], me: 15, foe: 75, cd: 1.9, good: 26, zoom: 2.6 },
  scoped: { n: 'Scoped rifle', t: 'gun', dmg: 155, head: 3.4, range: 320, spread: .0014, noise: 170, ammo: 'ammo30', mag: 5, rank: 4.5, kick: .045, after: ['bolt', .2], me: 17, foe: 95, cd: 2.3, good: 40, zoom: 5, scope: 1 },
  carbine: { n: 'Carbine', t: 'gun', dmg: 46, head: 2.5, range: 120, spread: .012, noise: 150, ammo: 'ammo556', mag: 30, rank: 5, auto: 1, kick: .011, me: 8, foe: 40, cd: .34, good: 26, zoom: 1.8 },
  mp5: { n: 'MP5', t: 'gun', dmg: 31, head: 2.5, range: 60, spread: .019, noise: 90, ammo: 'ammo9', mag: 30, rank: 3.65, auto: 1, kick: .006, me: 6, foe: 30, cd: .26, good: 20 },
  combat: { n: 'Combat shotgun', t: 'gun', dmg: 21, pellets: 8, head: 1.5, range: 22, spread: .08, noise: 140, ammo: 'shells', mag: 12, rank: 3.75, auto: 1, kick: .034, me: 18, foe: 86, cd: .9, good: 12, near: 1 },
  dmr: { n: 'Marksman rifle', t: 'gun', dmg: 98, head: 3.2, range: 240, spread: .0022, noise: 160, ammo: 'ammo30', mag: 15, rank: 4.6, kick: .026, me: 14, foe: 74, cd: 1.1, good: 36, zoom: 4, scope: 1 },
  fifty: { n: 'Long Tom .50', t: 'gun', dmg: 420, head: 3, range: 420, spread: .0012, noise: 230, ammo: 'ammo50', mag: 5, rank: 4.8, kick: .085, after: ['bolt', .3], heavy: 1, me: 34, foe: 220, cd: 3.4, good: 46, zoom: 7, scope: 1, smash: 260 },
  ar15: { n: 'AR-15', t: 'gun', dmg: 54, head: 2.8, range: 140, spread: .009, noise: 150, ammo: 'ammo556', mag: 30, rank: 5.2, auto: 1, kick: .012, me: 9, foe: 46, cd: .32, good: 28, zoom: 2 },
  rpg: { n: 'Rocket launcher', t: 'gun', dmg: 600, head: 1, range: 200, spread: .004, noise: 240, ammo: 'rocket', mag: 1, rank: 7, kick: .05, heavy: 1, rocket: 1, me: 40, foe: 200, cd: 6, good: 40, zoom: 1.6 },
  mg: { n: 'Machine gun', t: 'gun', dmg: 52, head: 2, range: 120, spread: .024, noise: 190, ammo: 'ammo556', mag: 100, rank: 6, auto: 1, kick: .014, heavy: 1, me: 8, foe: 44, cd: .2, good: 30 },
  // taken from the big ones
  signpost: { n: 'Mile Marker sign', t: 'melee', as: 'sledge', dmg: 138, reach: 2.75, arc: 1, sta: 17, noise: 16, dur: 999, keep: 1, rank: 9 },
  baton: { n: 'Shock baton', t: 'melee', as: 'wrench', dmg: 46, reach: 1.9, arc: .6, sta: 7, noise: 8, dur: 999, keep: 1, rank: 6.7, stun: 1.5 },
  sixpack: { n: 'Boiler\'s six-barrel', t: 'gun', as: 'mg', dmg: 50, head: 1.8, range: 110, spread: .03, noise: 210, ammo: 'ammo556', mag: 200, rank: 6.5, auto: 1, kick: .01, heavy: 1, snd: 'gun_mg', me: 8, foe: 44, cd: .15, good: 30 },
  molotov: { n: 'Fire bottle', t: 'throw', rank: 0, blast: 'fire' }, pipebomb: { n: 'Pipe bomb', t: 'throw', rank: 0, blast: 'bang' }, horn: { n: 'Air horn', t: 'throw', rank: 0, blast: 'lure' }
};
// [what, weight, min, max]. '!x' = weapon x
const food = [['beans', 5, 1, 2], ['soup', 4, 1, 2], ['bar', 4, 1, 2], ['jerky', 2, 1, 1], ['water', 6, 1, 2], ['soda', 4, 1, 2], ['tuna', 3, 1, 2], ['cereal', 2, 1, 1], ['peanut', 2, 1, 1], ['chips', 3, 1, 2], ['juice', 2, 1, 1]];
export const LOOT = {
  fridge: [...food, ['apple', 5, 1, 3], ['corn', 3, 1, 3], ['jam', 2, 1, 1], ['coffee', 2, 1, 1], ['syrup', 1.4, 1, 1], ['', 5]], cabinet: [['!knife', 4], ['!pan', 2.6], ['beans', 5, 1, 2], ['soup', 5, 1, 2], ['bar', 4, 1, 3], ['water', 3, 1, 1], ['honey', 1.6, 1, 1], ['peanut', 2, 1, 1], ['syrup', 1.6, 1, 1], ['whiskey', 1.5, 1, 1], ['bottle', 3, 1, 2], ['', 3]], pantry: [...food, ['apple', 2, 1, 2], ['honey', 2, 1, 1], ['jam', 3, 1, 2], ['dogfood', 3, 1, 2], ['coffee', 2, 1, 2]],
  medicine: [['bandage', 7, 1, 2], ['pills', 5, 1, 2], ['vitamins', 4, 1, 1], ['kit', 2, 1, 1], ['cloth', 2, 1, 1], ['adrenaline', .8, 1, 1], ['', 3]],
  wardrobe: [['cloth', 7, 1, 3], ['!bat', 3], ['!club', 1.8], ['shells', 2, 2, 6], ['leather', 2.4, 1, 2], ['boots', 1.4, 1, 1], ['!shotgun', 1.1], ['!mp5', .22], ['!combat', .2], ['!bow', .9], ['!crossbow', .5], ['!musket', .35], ['!sabre', .35], ['!sawed', .4], ['vest', .7, 1, 1], ['camera', 1, 1, 1], ['', 4]],
  dresser: [['cloth', 7, 1, 2], ['ammo9', 3, 4, 10], ['ammo556', .8, 8, 16], ['pills', 1, 1, 1], ['watch', 1.4, 1, 1], ['ring', .9, 1, 1], ['cigs', 1.5, 1, 1], ['!revolver', .5], ['', 5]], nightstand: [['!pistol', 1.3], ['!revolver', .7], ['ammo9', 4, 5, 12], ['pills', 3, 1, 1], ['bar', 2, 1, 1], ['battery', 2, 1, 2], ['ring', .8, 1, 1], ['cigs', 1.5, 1, 1], ['', 5]],
  desk: [['parts', 2, 1, 1], ['nails', 3, 3, 8], ['pills', 2, 1, 1], ['ammo9', 1.5, 3, 8], ['bar', 2, 1, 1], ['battery', 3, 1, 2], ['coin', 1.4, 1, 3], ['cards', 1.4, 1, 1], ['candy', 2, 1, 2], ['tape', 1.4, 1, 1], ['', 5]], bookshelf: [['cloth', 1, 1, 1], ['seeds', 2, 1, 1], ['comic', 2.4, 1, 1], ['record', 2, 1, 1], ['whiskey', 1, 1, 1], ['coin', 1, 1, 2], ['', 5]], couch: [['cloth', 5, 1, 2], ['bar', 2, 1, 1], ['soda', 2, 1, 1], ['chips', 2, 1, 1], ['coin', 2, 1, 1], ['battery', 1.5, 1, 1], ['cards', 1, 1, 1], ['', 4]],
  toolbox: [['nails', 8, 6, 16], ['!hammer', 4], ['scrap', 5, 1, 3], ['parts', 4, 1, 2], ['!crowbar', 2.4], ['!wrench', 2.6], ['tape', 3, 1, 1], ['battery', 2, 1, 2]], workbench: [['nails', 7, 5, 14], ['wood', 6, 2, 5], ['!hammer', 3], ['!hatchet', 1.4], ['parts', 4, 1, 2], ['scrap', 5, 1, 3], ['!machete', 1.2], ['arrow', 1.5, 3, 6], ['xbolt', 1, 3, 5], ['powder', 2, 1, 2], ['tape', 2.4, 1, 1], ['rope', 2, 1, 1]],
  shelf: [['wood', 7, 2, 5], ['nails', 5, 4, 12], ['scrap', 4, 1, 3], ['cloth', 2, 1, 2], ['gas', 1.8, 1, 1], ['rope', 2.4, 1, 1], ['bottle', 2, 1, 2], ['plate', 1, 1, 1], ['ammo30', 1.2, 2, 6], ['!axe', 1.6], ['!crowbar', 1.2], ['!shovel', 1.6], ['!fork', .8], ['!sledge', .7], ['!hatchet', 1.1], ['!club', .6], ['seeds', 1.4, 1, 2], ['', 1]],
  store: [...food, ['bandage', 2, 1, 2], ['cloth', 2, 1, 2], ['nails', 2, 5, 12], ['seeds', 1, 1, 2], ['energy', 3, 1, 2], ['candy', 3, 1, 3], ['dogfood', 2, 1, 2], ['battery', 2, 1, 2], ['tape', 1.5, 1, 1], ['', 4]], counter: [['soda', 4, 1, 2], ['bar', 4, 1, 3], ['jerky', 4, 1, 2], ['pills', 2, 1, 1], ['!bat', 1], ['energy', 3, 1, 2], ['candy', 3, 1, 3], ['cigs', 3, 1, 2], ['horn', .9, 1, 1], ['!sawed', .35], ['', 3]],
  feed: [['seeds', 5, 1, 3], ['wood', 4, 2, 4], ['cloth', 3, 1, 2], ['apple', 3, 1, 3], ['corn', 3, 1, 3], ['dogfood', 3, 1, 2], ['rope', 3, 1, 1], ['!fork', 1.6], ['!shovel', 1.2], ['', 3]], locker: [['cloth', 5, 1, 2], ['bandage', 3, 1, 1], ['parts', 2, 1, 1], ['bar', 3, 1, 1], ['boots', 1, 1, 1], ['vest', .7, 1, 1], ['comic', 1, 1, 1], ['!axe', .8], ['!club', .8], ['horn', .8, 1, 1], ['', 4]], bin: [['bottle', 2, 1, 1], ['', 1]]
};
// what the emergency crews and the big forts left behind
export const RARE = { fire: ['carbine', 'ammo556'], north: ['scoped', 'ammo30'] };
// attic extras by building class: hunting gear turns up in houses and barns, never in schools or churches
export const NO_GUNS = /school|church/;
export const RECIPES = [
  { id: 'steak', n: 'Cooked meat', need: { meat: 1 }, get: { steak: 1 }, fire: 1 }, { id: 'grilled', n: 'Grilled fish', need: { fish: 1 }, get: { grilled: 1 }, fire: 1 }, { id: 'rod', n: 'Fishing rod', need: { wood: 2, cloth: 1, nails: 2 }, get: {}, once: 'rod' },
  { id: 'bandage', n: 'Bandage', need: { cloth: 2 }, get: { bandage: 1 } }, { id: 'nails', n: 'Nails', need: { scrap: 1 }, get: { nails: 6 } }, { id: 'arrow', n: 'Arrows', need: { wood: 1, scrap: 1 }, get: { arrow: 5 } },
  { id: 'spear', n: 'Spear', need: { wood: 2, scrap: 1, cloth: 1 }, weapon: 'spear' }, { id: 'axe', n: 'Wood axe', need: { wood: 2, scrap: 4 }, weapon: 'axe', bench: 1 }, { id: 'machete', n: 'Machete', need: { scrap: 5, cloth: 1 }, weapon: 'machete', bench: 1 },
  { id: 'stew', n: 'Hunter stew', need: { meat: 2, corn: 1, water: 1 }, get: { stew: 2 }, fire: 1 }, { id: 'spikebat', n: 'Spiked bat', need: { nails: 12, wood: 3, tape: 1 }, weapon: 'spikebat' },
  { id: 'molotov', n: 'Fire bottles', need: { bottle: 2, cloth: 1, whiskey: 1 }, get: { molotov: 2 } }, { id: 'molotov2', n: 'Fire bottles, with gas', need: { bottle: 4, cloth: 2, gas: 1 }, get: { molotov: 4 } }, { id: 'pipebomb', n: 'Pipe bomb', need: { powder: 2, scrap: 2, tape: 1 }, get: { pipebomb: 1 }, bench: 1 },
  { id: 'powder', n: 'Gunpowder', need: { shells: 4 }, get: { powder: 1 } }, { id: 'ball', n: 'Musket balls', need: { powder: 1, scrap: 1 }, get: { ball: 6 } }, { id: 'xbolt', n: 'Crossbow bolts', need: { wood: 1, scrap: 1 }, get: { xbolt: 5 } },
  { id: 'shells', n: 'Shotgun shells', need: { scrap: 2, parts: 1 }, get: { shells: 6 }, bench: 1 }, { id: 'ammo9', n: 'Pistol rounds', need: { scrap: 2, parts: 1 }, get: { ammo9: 12 }, bench: 1 }, { id: 'ammo30', n: 'Rifle rounds', need: { scrap: 2, powder: 1 }, get: { ammo30: 8 }, bench: 1 }, { id: 'ammo556', n: 'Carbine rounds', need: { scrap: 3, powder: 1 }, get: { ammo556: 25 }, bench: 1 },
  { id: 'sawed', n: 'Sawed-off shotgun', need: { parts: 4, scrap: 4, wood: 2, tape: 1 }, weapon: 'sawed', bench: 1 }, { id: 'crossbow', n: 'Crossbow', need: { wood: 4, parts: 3, rope: 2 }, weapon: 'crossbow', bench: 1 }, { id: 'quiet', n: 'Silenced pistol', need: { parts: 4, scrap: 3, tape: 2 }, weapon: 'quiet', bench: 1 },
  { id: 'vest', n: 'Armored vest', need: { plate: 2, leather: 2, rope: 1 }, get: { vest: 1 }, bench: 1 }, { id: 'vest2', n: 'Armored vest, from scrap', need: { scrap: 10, cloth: 5, tape: 2 }, get: { vest: 1 }, bench: 1 }, { id: 'kit', n: 'First aid kit', need: { bandage: 2, pills: 1, cloth: 1 }, get: { kit: 1 } }
];
export const BUILD = [
  { id: 'fence', n: 'Wall section', d: 'Fills the outlined gap you are facing around your base', need: { wood: 2, nails: 3 } },
  { id: 'spikes', n: 'Spikes', d: 'Hurts anything that walks into them', need: { wood: 3, nails: 2 }, r: 1 },
  { id: 'stash', n: 'Storage crate', d: 'Leave supplies here. You keep them if you die', need: { wood: 4, nails: 4 }, r: .6, one: 1 },
  { id: 'bed', n: 'Bed', d: 'Sleep to heal, and wake up here if you die', need: { wood: 3, cloth: 4 }, r: .8, one: 1 },
  { id: 'workbench', n: 'Workbench', d: 'Make better weapons and ammunition', need: { wood: 5, nails: 6, scrap: 2 }, r: .8, one: 1 },
  { id: 'barrel', n: 'Rain barrel', d: 'Two jars of water every day', need: { wood: 2, scrap: 2 }, r: .45 },
  { id: 'planter', n: 'Garden bed', d: 'Plant seeds, pick squash two days later', need: { wood: 4, nails: 4, seeds: 1 }, r: .8 },
  { id: 'campfire', n: 'Campfire', d: 'Warmth and light. Heals you slowly nearby', need: { wood: 3 }, r: .7 },
  { id: 'lamp', n: 'Work light', d: 'Lights the yard at night. Needs a generator', need: { scrap: 3, parts: 2 }, r: .5 },
  { id: 'generator', n: 'Generator', d: 'Powers the radio and the lights', need: { generator: 1, gas: 1 }, r: .5, one: 1 },
  { id: 'radio', n: 'Radio mast', d: 'Call for help', need: { radio: 1, scrap: 3, parts: 2 }, r: .8, one: 1 }
];
export const PLACES = {
  gas: { x: 2520, z: 697, id: '7ce94eed', n: 'the gas station on Main Street' }, fire: { x: 1943, z: -293, id: '897fa8e1', n: 'the fire station at 1755 Main Street' }, pharmacy: { x: 1628, z: 1937, id: 'b00be82a', n: 'the corner store on South Street' }, north: { x: 1094, z: 1538, id: '43c4cfb5', n: 'the South Street fire station' }, lake: { x: 2288, z: 1126, n: 'the lake beach at Patriots Park' }
};
/** steps of the first version, so an old saved game finds its place */
export const OLD = ['arm', 'base', 'wall', 'gas', 'radio', 'meds', 'gen', 'mast', 'call', 'hold', 'out', 'free'];
export const OLD2 = ['arm', 'rae', 'base', 'wall', 'hood', 'gas', 'radio', 'meds', 'dose', 'danny', 'gen', 'mast', 'call', 'hold', 'out', 'free'];
// q = a mission from quest_data.js that has to be done. p = a fixed place, spot = a place picked for this game (G.spot), item = what to bring home
export const STEPS = [
  { id: 'arm', t: 'Find a weapon', s: 'Go into a nearby building and search it' },
  { id: 'rae', t: 'Somebody is shouting', s: 'See who it is', spot: 1 },
  { id: 'base', t: 'Claim a base', s: 'Stand by any building and tap Make this my base' },
  { id: 'wall', t: 'Put up 4 wall sections', s: 'Garages, sheds and barns have wood and nails' },
  { id: 'hood', t: 'Meet a neighbor', s: 'A few people nearby are still holding on', spot: 1 },
  { id: 'gas', t: 'Get gas', s: 'Take your pickup to the gas station on Main Street', p: 'gas', item: 'gas', n: 2 },
  { id: 'radio', t: 'Get the emergency radio', s: 'It is in the fire station at 1755 Main Street', p: 'fire', item: 'radio' },
  { id: 'meds', t: 'Get antibiotics', s: 'Try the pharmacy shelf at the corner store on South Street, across the lake', p: 'pharmacy', item: 'antibiotics' },
  { id: 'dose', t: 'Deliver the antibiotics', s: 'Talk to whoever runs the place', spot: 1 },
  { id: 'danny', t: 'Find Danny', s: 'He is at the Kings camp', spot: 1 },
  { id: 'truck', t: 'Stop the courier', s: 'Danny knows which road they use', q: 'truck', spot: 1 },
  { id: 'relay', t: 'Crack the Lantern relay', s: 'Danny can pull the staff files out of it', q: 'relay', spot: 1 },
  { id: 'spy', t: 'Get into the Kings\' fort', s: 'Rae is waiting nearby with a jacket', q: 'spy', spot: 1 },
  { id: 'samples', t: 'Get 3 samples of the cure', s: 'Steal, trade or fight. The Clans tab has your options' },
  { id: 'mask', t: 'Find the 3 scientists', s: 'Three of your neighbors are lying. The Case tab has your clues' },
  { id: 'bite', t: 'Meet Rae on the road', s: 'She says someone has been following her', q: 'bite', spot: 1 },
  { id: 'herd', t: 'Bring down the gate', s: 'Station Nine is in the woods off Lewis Hill Road. You need an army', q: 'herd', spot: 1 },
  { id: 'lab', t: 'Go into Station Nine', s: 'Finish this where it started', q: 'lab', spot: 1 },
  { id: 'gen', t: 'Get a generator', s: 'You have what the world needs. Now call the boat. The South Street fire station kept a spare', p: 'north', item: 'generator' },
  { id: 'mast', t: 'Build the generator and the radio mast', s: 'Both go inside your walls at the base' },
  { id: 'call', t: 'Call for help', s: 'Use the radio at your base after dark' },
  { id: 'hold', t: 'Hold out until dawn', s: 'The call was loud. Everything heard it' },
  { id: 'out', t: 'Meet the boat', s: 'It lands at the Patriots Park beach', p: 'lake' },
  // the second chapter. A saved game that had finished the first one stands on 'free' and starts here
  { id: 'free', t: 'A voice on the old channel', s: 'Somebody is answering the lab radio. Meet Rae at the marker', q: 'a2_air', spot: 1 },
  { id: 'a2cream', t: 'Get a look at the wall', s: 'Rae has a plan and an ice cream chime', q: 'a2_cream', spot: 1 },
  { id: 'a2wall', t: 'Knock on the wall', s: 'The voice is inside it. Go after dark', q: 'a2_wall', spot: 1 },
  { id: 'a2order', t: 'Find out who signed for the wall', s: 'The building crew left an office at the tank yard', q: 'a2_order', spot: 1 },
  { id: 'a2two', t: 'Find the first patient', s: 'The files point at the lake pumps', q: 'a2_two', spot: 1 },
  { id: 'a2seat', t: 'A birthday', s: 'Mill Brook Park, early. Bring an appetite', q: 'a2_seat', spot: 1 },
  { id: 'a2table', t: 'Sit down with the clans', s: 'Colonel Ames called everybody to the green', q: 'a2_table', spot: 1 },
  { id: 'a2dark', t: 'Get the lights back on', s: 'The substation is dead, and something is in it', q: 'a2_dark', spot: 1 },
  { id: 'a2falls', t: 'Stop item one', s: 'There are charges on the old dam at the falls. Go by air', q: 'a2_falls', spot: 1 },
  { id: 'a2turn', t: 'See the Colonel', s: 'At Hale\'s Militia, without an appointment', q: 'a2_turn', spot: 1 },
  { id: 'a2fires', t: 'Call everybody', s: 'Three fires, one night', q: 'a2_fires', spot: 1 },
  { id: 'a2line', t: 'Break the Line', s: 'The gatehouse on Main Street, before dawn', q: 'a2_line', spot: 1 },
  { id: 'free2', t: 'The town is yours', s: 'Side quests, clans and streets to take back' }
];
