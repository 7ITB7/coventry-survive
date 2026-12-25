// Survive mode: items, weapons, loot, recipes, build list and the story steps. Plain data, no engine code.
export const ITEMS = {
  beans: { n: 'Canned beans', k: 'food', w: 1, food: 34 }, soup: { n: 'Canned soup', k: 'food', w: 1, food: 26, water: 10 }, bar: { n: 'Granola bar', k: 'food', w: .3, food: 14 }, jerky: { n: 'Jerky', k: 'food', w: .3, food: 18, water: -4 }, apple: { n: 'Apple', k: 'food', w: .3, food: 10, water: 8 }, squash: { n: 'Garden squash', k: 'food', w: .8, food: 24, water: 6 },
  meat: { n: 'Raw meat', k: 'food', w: .7, food: 9, water: -3 }, steak: { n: 'Cooked meat', k: 'food', w: .6, food: 48 },
  water: { n: 'Bottled water', k: 'drink', w: .8, water: 38 }, soda: { n: 'Can of soda', k: 'drink', w: .5, water: 22, food: 5 }, rain: { n: 'Jar of rainwater', k: 'drink', w: .8, water: 30 },
  bandage: { n: 'Bandage', k: 'med', w: .2, hp: 32 }, kit: { n: 'First aid kit', k: 'med', w: 1, hp: 75 }, pills: { n: 'Painkillers', k: 'med', w: .1, hp: 14 },
  wood: { n: 'Wood', k: 'mat', w: .8 }, nails: { n: 'Nails', k: 'mat', w: .05 }, scrap: { n: 'Scrap metal', k: 'mat', w: .6 }, cloth: { n: 'Cloth', k: 'mat', w: .15 }, parts: { n: 'Machine parts', k: 'mat', w: .5 }, seeds: { n: 'Seed packet', k: 'mat', w: .05 },
  gas: { n: 'Gas can', k: 'fuel', w: 3 },
  ammo9: { n: 'Pistol rounds', k: 'ammo', w: .02 }, shells: { n: 'Shotgun shells', k: 'ammo', w: .05 }, ammo30: { n: 'Rifle rounds', k: 'ammo', w: .04 }, arrow: { n: 'Arrows', k: 'ammo', w: .05 },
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
  bow: { n: 'Hunting bow', t: 'gun', dmg: 78, head: 2.2, range: 55, spread: .012, noise: 8, ammo: 'arrow', mag: 1, rank: 1 },
  pistol: { n: 'Pistol', t: 'gun', dmg: 42, head: 2.8, range: 60, spread: .016, noise: 85, ammo: 'ammo9', mag: 12, rank: 2 },
  shotgun: { n: 'Shotgun', t: 'gun', dmg: 24, pellets: 8, head: 1.5, range: 24, spread: .07, noise: 130, ammo: 'shells', mag: 6, rank: 3 },
  rifle: { n: 'Hunting rifle', t: 'gun', dmg: 130, head: 3, range: 160, spread: .004, noise: 170, ammo: 'ammo30', mag: 5, rank: 4 }
};
// [what, weight, min, max]. '!x' = weapon x
const food = [['beans', 5, 1, 2], ['soup', 4, 1, 2], ['bar', 4, 1, 2], ['jerky', 2, 1, 1], ['water', 6, 1, 2], ['soda', 4, 1, 2]];
export const LOOT = {
  fridge: [...food, ['apple', 5, 1, 3], ['', 5]], cabinet: [['!knife', 4], ['beans', 5, 1, 2], ['soup', 5, 1, 2], ['bar', 4, 1, 3], ['water', 3, 1, 1], ['', 3]], pantry: [...food, ['apple', 2, 1, 2]],
  medicine: [['bandage', 7, 1, 2], ['pills', 5, 1, 2], ['kit', 2, 1, 1], ['cloth', 2, 1, 1], ['', 3]],
  wardrobe: [['cloth', 7, 1, 3], ['!bat', 3], ['shells', 2, 2, 6], ['!shotgun', 1.1], ['!bow', .9], ['', 4]], dresser: [['cloth', 7, 1, 2], ['ammo9', 3, 4, 10], ['pills', 1, 1, 1], ['', 5]], nightstand: [['!pistol', 1.4], ['ammo9', 4, 5, 12], ['pills', 3, 1, 1], ['bar', 2, 1, 1], ['', 5]],
  desk: [['parts', 2, 1, 1], ['nails', 3, 3, 8], ['pills', 2, 1, 1], ['ammo9', 1.5, 3, 8], ['bar', 2, 1, 1], ['', 5]], bookshelf: [['cloth', 1, 1, 1], ['seeds', 2, 1, 1], ['', 6]], couch: [['cloth', 5, 1, 2], ['bar', 2, 1, 1], ['soda', 2, 1, 1], ['', 4]],
  toolbox: [['nails', 8, 6, 16], ['!hammer', 4], ['scrap', 5, 1, 3], ['parts', 4, 1, 2], ['!crowbar', 2.4]], workbench: [['nails', 7, 5, 14], ['wood', 6, 2, 5], ['!hammer', 3], ['parts', 4, 1, 2], ['scrap', 5, 1, 3], ['!machete', 1.2], ['arrow', 1.5, 3, 6]],
  shelf: [['wood', 7, 2, 5], ['nails', 5, 4, 12], ['scrap', 4, 1, 3], ['cloth', 2, 1, 2], ['gas', 1.8, 1, 1], ['!axe', 1.6], ['!crowbar', 1.2], ['seeds', 1.4, 1, 2], ['', 1]],
  store: [...food, ['bandage', 2, 1, 2], ['cloth', 2, 1, 2], ['nails', 2, 5, 12], ['seeds', 1, 1, 2], ['', 4]], counter: [['soda', 4, 1, 2], ['bar', 4, 1, 3], ['jerky', 4, 1, 2], ['pills', 2, 1, 1], ['!bat', 1], ['', 3]],
  feed: [['seeds', 5, 1, 3], ['wood', 4, 2, 4], ['cloth', 3, 1, 2], ['apple', 3, 1, 3], ['', 3]], locker: [['cloth', 5, 1, 2], ['bandage', 3, 1, 1], ['parts', 2, 1, 1], ['bar', 3, 1, 1], ['!axe', .8], ['', 4]], bin: [['', 1]]
};
// attic extras by building class: hunting gear turns up in houses and barns, never in schools or churches
export const NO_GUNS = /school|church/;
export const RECIPES = [
  { id: 'steak', n: 'Cooked meat', need: { meat: 1 }, get: { steak: 1 }, fire: 1 },
  { id: 'bandage', n: 'Bandage', need: { cloth: 2 }, get: { bandage: 1 } }, { id: 'nails', n: 'Nails', need: { scrap: 1 }, get: { nails: 6 } }, { id: 'arrow', n: 'Arrows', need: { wood: 1, scrap: 1 }, get: { arrow: 5 } },
  { id: 'spear', n: 'Spear', need: { wood: 2, scrap: 1, cloth: 1 }, weapon: 'spear' }, { id: 'axe', n: 'Wood axe', need: { wood: 2, scrap: 4 }, weapon: 'axe', bench: 1 }, { id: 'machete', n: 'Machete', need: { scrap: 5, cloth: 1 }, weapon: 'machete', bench: 1 },
  { id: 'shells', n: 'Shotgun shells', need: { scrap: 2, parts: 1 }, get: { shells: 6 }, bench: 1 }, { id: 'ammo9', n: 'Pistol rounds', need: { scrap: 2, parts: 1 }, get: { ammo9: 12 }, bench: 1 }, { id: 'kit', n: 'First aid kit', need: { bandage: 2, pills: 1, cloth: 1 }, get: { kit: 1 } }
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
  gas: { x: 2520, z: 697, id: '7ce94eed', n: 'the gas station on Main Street' }, fire: { x: 1943, z: -293, id: '897fa8e1', n: 'the fire station at 1755 Main Street' }, pharmacy: { x: -2730, z: -2315, id: '10c9a68b', n: 'the pharmacy at 3514 Main Street' }, north: { x: -2492, z: -2001, id: 'bdace9e1', n: 'the North Coventry fire station' }, lake: { x: 2288, z: 1126, n: 'the lake beach at Patriots Park' }
};
export const STEPS = [
  { id: 'arm', t: 'Find a weapon', s: 'Go into a nearby building and search it' },
  { id: 'base', t: 'Claim a base', s: 'Stand by any building and tap Make this my base' },
  { id: 'wall', t: 'Put up 4 wall sections', s: 'Garages, sheds and barns have wood and nails' },
  { id: 'gas', t: 'Get gas', s: 'Take the truck to the gas station on Main Street', p: 'gas', item: 'gas', n: 2 },
  { id: 'radio', t: 'Get the emergency radio', s: 'It is in the fire station at 1755 Main Street', p: 'fire', item: 'radio' },
  { id: 'meds', t: 'Get antibiotics', s: 'Try the pharmacy across town, at 3514 Main Street', p: 'pharmacy', item: 'antibiotics' },
  { id: 'gen', t: 'Get a generator', s: 'The North Coventry fire station kept a spare', p: 'north', item: 'generator' },
  { id: 'mast', t: 'Build the generator and the radio mast', s: 'Both go inside your walls at the base' },
  { id: 'call', t: 'Call for help', s: 'Use the radio at your base after dark' },
  { id: 'hold', t: 'Hold out until dawn', s: 'The call was loud. Everything heard it' },
  { id: 'out', t: 'Meet the boat', s: 'It lands at the Patriots Park beach', p: 'lake' },
  { id: 'free', t: 'You made it out', s: 'The town is still yours. Survive as long as you like' }
];
