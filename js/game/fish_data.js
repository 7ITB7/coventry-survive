// Survive mode: what lives in the lake, what lies on the bottom of it, and what people wrote in bottles. Data only. Everybody in here is invented.
// FISH: n name, w [lightest, heaviest] pounds, len inches per cube root of a pound, p how common, on = [day, dusk and dawn, night], deep = metres from shore it likes [from, to],
// bait = how much it likes [bread, worms, finger], pull and run = how it fights, sta = seconds of strength, hook = seconds you have to react, jump = likes to leave the water,
// h t = height and thickness against its length, c = [back, side, belly, fins], pat = marking, wall = the record to beat [pounds, who], q = what the card says
export const FISH = {
  bluegill: { n: 'Bluegill', w: [.2, 1.4], len: 8.2, p: 26, on: [1, 1, .3], deep: [0, 16], bait: [1.2, 1.2, .3], pull: .34, run: .5, sta: 5, hook: 1.5, h: .42, t: .15, c: ['#3d5238', '#6f8a4e', '#d98a2e', '#4a5a3c'], pat: 'bars', wall: [1.1, 'Lou, age nine'], q: 'Small, proud, and mostly bones.' },
  perch: { n: 'Yellow perch', w: [.3, 2.2], len: 10.4, p: 24, on: [1, 1.1, .4], deep: [3, 40], bait: [1, 1.3, .5], pull: .38, run: .5, sta: 6, hook: 1.4, h: .27, t: .14, c: ['#4c5a2a', '#c9a636', '#efe3bd', '#d9682a'], pat: 'bars2', wall: [1.8, 'Deb, 1994'], q: 'Tastes better than it looks. It looks pretty good.' },
  crappie: { n: 'Calico bass', w: [.4, 3], len: 10.6, p: 16, on: [.8, 1.3, 1], deep: [4, 50], bait: [.7, 1.2, .6], pull: .40, run: .6, sta: 6, hook: 1.3, h: .38, t: .12, c: ['#39463a', '#a9b3a0', '#dfe2d6', '#59624f'], pat: 'spots', wall: [2.4, 'The other Deb'], q: 'Looks like somebody spilled ink on a dinner plate.' },
  bullhead: { n: 'Brown bullhead', w: [.5, 3.6], len: 10.2, p: 13, on: [.25, .8, 2.2], deep: [2, 45], bait: [.6, 1.5, 1.4], pull: .46, run: .4, sta: 8, hook: 1.6, h: .22, t: .20, c: ['#3a2d1e', '#6b5232', '#c9b98c', '#3c2f20'], pat: 'mud', whisk: 1, wall: [2.9, 'A man called Uncle'], q: 'It bites, it stings, it croaks at you. A complete personality.' },
  small: { n: 'Smallmouth bass', w: [.8, 6.6], len: 11.3, p: 15, on: [1, 1.5, .5], deep: [14, 90], bait: [.5, 1.2, .9], pull: .62, run: .9, sta: 10, hook: 1.15, jump: 1, h: .30, t: .16, c: ['#4d4526', '#8c7440', '#e2d8b8', '#6b5a34'], pat: 'bars', wall: [5.4, 'Father Cod'], q: 'Pound for pound the angriest thing in Connecticut.' },
  large: { n: 'Largemouth bass', w: [1, 10.4], len: 11.2, p: 15, on: [1, 1.5, .8], deep: [0, 30], bait: [.5, 1, 1.4], pull: .66, run: .8, sta: 11, hook: 1.15, jump: 1, h: .31, t: .18, c: ['#33492a', '#7c9150', '#ece6cc', '#4b5c33'], pat: 'line', wall: [8.2, 'Lou, on his worst day'], q: 'You could park a bike in that mouth.' },
  pickerel: { n: 'Chain pickerel', w: [1, 7.6], len: 14.8, p: 12, on: [1.2, 1.1, .4], deep: [0, 34], bait: [.4, .9, 1.3], pull: .64, run: 1.3, sta: 8, hook: .95, jump: 1, h: .17, t: .10, c: ['#3f5a2b', '#a3a043', '#efe9c8', '#7a8a3e'], pat: 'net', wall: [6.0, 'Nobody will admit it'], q: 'A set of teeth that learned how to swim.' },
  walleye: { n: 'Walleye', w: [1.2, 13], len: 13.0, p: 9, on: [.3, 1.8, 1.9], deep: [30, 400], bait: [.3, 1.3, 1.2], pull: .70, run: .8, sta: 13, hook: 1.1, h: .22, t: .15, c: ['#4a4a24', '#b39a3e', '#f0ead2', '#8f7a34'], pat: 'mud', glow: 1, wall: [9.6, 'Lou\'s ex-wife'], q: 'Those eyes work better in the dark than yours do.' },
  eel: { n: 'American eel', w: [.6, 5.2], len: 20, p: 6, on: [.1, .7, 2], deep: [4, 120], bait: [.2, 1.3, 1.8], pull: .55, run: 1, sta: 10, hook: 1.2, h: .062, t: .052, c: ['#2f3327', '#5a5b3a', '#d8d2ac', '#3a3d2c'], pat: 'mud', eel: 1, wall: [4.1, 'A nun'], q: 'It has tied itself in a knot. It has tied YOU in a knot.' },
  carp: { n: 'Grass carp', w: [8, 46], len: 11.0, p: 4, on: [1.1, 1, .6], deep: [6, 200], bait: [1.8, .7, .5], pull: .86, run: .5, sta: 24, hook: 1.4, h: .26, t: .19, c: ['#4d5140', '#8d9078', '#e6e2cf', '#5b5d4a'], pat: 'net', wall: [38, 'The town, on purpose'], q: 'The town bought these to eat the weeds. They ate the weeds. They kept going.' },
  three: { n: 'Three-eyed perch', w: [.8, 4], len: 10.4, p: 2.2, on: [.2, .8, 2.6], deep: [20, 400], bait: [.6, 1, 2], pull: .72, run: 1.2, sta: 12, hook: .95, jump: 1, h: .29, t: .15, c: ['#1f4a4a', '#5fd0b4', '#e6ffe9', '#37e0a8'], pat: 'bars2', third: 1, lit: 1, wall: [0, 'Nobody. Lou will not touch them'], q: 'It glows. It has one eye too many. It is looking at you with all of them.' }
};

/** what comes up instead of a fish. give = [[item, how many]], f = something happens */
export const JUNK = [
  { k: 'boot', n: 'An old boot', q: 'Left foot. It is always the left foot.', give: [['cloth', 1]], p: 10 },
  { k: 'plate', n: 'A license plate', q: 'Connecticut. It says LAKE BUM.', give: [['scrap', 2]], p: 8 },
  { k: 'phone', n: 'A phone', q: 'Forty-one missed calls. All of them from Mom.', give: [['parts', 1]], p: 7 },
  { k: 'chair', n: 'A lawn chair', q: 'Still warm. Best not to think about it.', give: [['scrap', 1], ['cloth', 1]], p: 6 },
  { k: 'soup', n: 'A can of soup', q: 'The label is gone. That is part of the adventure.', give: [['soup', 1]], p: 9 },
  { k: 'tackle', n: 'Somebody\'s tackle box', q: 'His name is on the lid. So are his teeth marks.', give: [['worms', 8], ['parts', 1]], p: 7 },
  { k: 'ammo', n: 'An ammunition box', q: 'The army lost this. The army lost a lot of things.', give: [['ammo9', 24], ['shells', 8]], p: 6 },
  { k: 'ring', n: 'A diamond ring', q: 'Somebody said no, and then somebody threw very hard.', give: [['ring', 1]], p: 3 },
  { k: 'bottle', n: 'A bottle with a letter in it', q: '', f: 'bottle', p: 11 },
  { k: 'bomb', n: 'Something that ticks', q: 'It is ticking faster now.', f: 'bomb', p: 5 },
  { k: 'hand', n: 'Another fishing rod', q: 'There is still a hand on it. The hand is still attached.', give: [['finger', 3]], f: 'hand', p: 5 }
];

/** the letters, in the order they are found */
export const BOTTLES = [
  'Day 3. Paddled to the island to think things over. The canoe thought things over too, and left without me. Nell.',
  'Day 9. The dead cannot swim. They walk along the bottom. At night they come up, look around, and go home. We have an understanding.',
  'Day 14. I have named the goose. I am fairly sure the goose has named me.',
  'Day 22. I have a stove, a lamp and eleven books. If you find this, I need coffee, and I need book twelve.',
  'Day 30. Somebody rows past at night, without a light. Eight of them. They never stop. Last night they waved.',
  'Day 41. If you have a boat, come to the island. It is not for me. It is for what I found.'
];

/** the ones you did not want to catch */
export const CAUGHT = ['Gary', 'a man in a wetsuit', 'your old dentist', 'somebody\'s uncle', 'a lifeguard', 'the swim team captain', 'a bridesmaid', 'a very wet mailman', 'half of a wedding party'];

/** what your partner says about it: small, big, junk, dead, lost, record */
export const FISHTALK = {
  small: ['That is not a fish. That is bait with ambition.', 'Aw. It has your eyes.', 'Put it back before its mother sees.'],
  big: ['Okay. OKAY. That is dinner and breakfast.', 'I take back what I said about this hobby.', 'Hold it further from your face. It is thinking about your face.'],
  junk: ['Beautiful. We should have it mounted.', 'And they say the lake is empty.', 'I had one just like that.'],
  dead: ['PUT IT BACK. PUT IT BACK.', 'You are supposed to throw the big ones back!', 'That is the wrong kind of bite!'],
  lost: ['It was this big. I saw it. I will back you up.', 'You let him go. I choose to believe you let him go.'],
  record: ['Lou is going to cry. I want to be there when he cries.', 'That goes on the wall. Everybody goes quiet and looks at the wall.']
};

/** good water: [name, x, z, radius, what is there more often, text] */
export const HOLES = [
  ['The Shallows', 690, -640, 46, ['perch', 'bluegill'], 'Beginners learn here. So do the fish'],
  ['Lily Corner', 1500, 760, 60, ['large', 'pickerel'], 'Weeds, shade and big mouths'],
  ['The Drop-Off', 560, -330, 60, ['walleye', 'small'], 'The bottom stops being there'],
  ['Party Rock', 640, 330, 58, ['small', 'crappie'], 'There is still music in the rock, people say'],
  ['The Quiet End', 2090, 1030, 60, ['large', 'eel'], 'Nobody talks here. Not even the frogs'],
  ['Ferry Grave', 1700, 930, 70, ['walleye', 'three', 'carp'], 'Eight people went down here']
];
