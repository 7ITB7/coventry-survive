// Survive mode: the partner, the neighbors and the story. Every person here is invented; none of them stands for anyone who lives in town.
export const MATE = { hp: 160, name: 'Rae', last: 'Calloway' };
export const LOOKS = {
  hair: [['updo2_rae', 'Loose updo'], ['loose_rae', 'Long and loose'], ['updo_rae', 'Pinned curls'], ['wavy_rae', 'Long and wavy'], ['braid_rae', 'Braid'], ['bob_rae', 'Bob'], ['pony', 'Ponytail'], ['long', 'Straight'], ['curl', 'Curls'], ['beanie', 'Beanie'], ['cap', 'Cap'], ['helmet', 'Helmet']],
  top: [['saloon_rae', 'Corset and ruffles'], ['halter_rae', 'Halter top'], ['wrap_rae', 'Wrap top and belt'], ['tank_rae', 'Tank top'], ['biker_rae', 'Biker jacket'], ['flannelf', 'Flannel'], ['hoodie', 'Hoodie'], ['sweaterf', 'Sweater'], ['jacket', 'Work jacket'], ['tee', 'T-shirt'], ['moto', 'Riding jersey']],
  bot: [['skirt_rae', 'Short skirt'], ['shorts_rae', 'Cut-off shorts'], ['field_rae', 'Field pants'], ['jeansf_rae', 'Fitted jeans'], ['jeans', 'Loose jeans'], ['cargo', 'Cargo pants'], ['slacks', 'Slacks']],
  shoe: [['stock', 'Boots and stockings'], ['boot', 'Boots'], ['sneaker', 'Sneakers']], extra: [['', 'Nothing'], ['pack', 'Pack'], ['vest', 'Vest'], ['ban', 'Bandana'], ['bib', 'Overalls']],
  skin: ['#f0c8ac', '#e3b092', '#d8a07e', '#c98d68', '#b07850', '#8d5c3c', '#6b432c', '#4a2c1b'],
  hairColor: ['#120d0a', '#2b1a12', '#4a2e1c', '#7a4a26', '#a8743c', '#d9b474', '#8a2f1c', '#c0c0c4', '#c2447c', '#2f6fae', '#3d8a5a', '#6a3f9a'],
  color: ['#1d1c1e', '#2b2d31', '#5c6066', '#d8d5cc', '#8e2f28', '#b5512a', '#c9962e', '#4a6b3a', '#2f6f73', '#2b5259', '#4a3a2e', '#33465e', '#3d5fa0', '#4a6a92', '#6b3f7a', '#b0577a', '#6a2433', '#a33a2c', '#7a4326', '#6f5334']
};
export const RAE = { hair: 'updo2_rae', top: 'saloon_rae', bot: 'skirt_rae', shoe: 'stock', extra: '', skin: '#e3b092', hairColor: '#4a2e1c', topColor: '#7a4326', botColor: '#6a2433' };
// how she used to start: saves that never touched it get her new outfit
export const RAE_OLD = [{ hair: 'wavy_rae', top: 'tank_rae', bot: 'jeansf_rae', shoe: 'boot', extra: '', skin: '#c98d68', hairColor: '#2b1a12', topColor: '#2b2d31', botColor: '#33465e' },
  { hair: 'updo_rae', top: 'wrap_rae', bot: 'field_rae', shoe: 'boot', extra: '', skin: '#e3b092', hairColor: '#4a2e1c', topColor: '#2b5259', botColor: '#4a3a2e' }];
// lines by how well you know her: 0 new, 1 friends, 2 family
export const MATE_TALK = [
  ['I drove tow truck out of Willimantic. You learn fast who people are when their car is in a ditch.', 'I am not here to be saved. I just hate shouting alone.', 'I boxed for six years. Lost twice. Both times I talked too much first.', 'Keep left of me when it gets loud. I swing wide on that side.', 'Your dogs like me. That says more about them than me.'],
  ['Danny taught me to ride. I was nine and he let go of the seat without telling me. Best trick he ever pulled.', 'When this is over I want pancakes. The bad kind, from a place with sticky tables.', 'You check the corners before you check the shelves. I noticed that. Good.', 'I keep my gloves in my bag. The boxing ones. Silly, right?', 'That lake looks almost normal in the morning. I hate it a little.'],
  ['I have had partners who left me at a red light. You came back for me twice this week.', 'If I go down, take the bike and the good knife. And do not get dramatic about it.', 'I stopped counting days. I count the ones where nobody died. It is a better number.', 'You and me could run this whole town, you know. We sort of do.', 'I sleep fine here. That has not happened in a long time.']
];
export const BARKS = { fight: ['Behind you!', 'I have this one.', 'Come on, then!', 'Left side!', 'Not today.'], down: ['I need a hand here!'], up: ['I am good. I am good.'], kill: ['One less.', 'Next.', 'Stay down.'], ride: ['Try to keep up.', 'Now we are moving.'], in: ['I will watch the door.', 'Quick and quiet.'], load: ['Loading!'], low: ['You are bleeding. Patch it.'], night: ['They get faster when it is dark. Let us find walls.'] };

// likes = gifts that win them over, start = what they think of you at first, ask = favors, sell = [give, get]
export const HOOD = {
  dottie: { n: 'Dottie', d: 'Makes jam, keeps a shotgun by the stove', g: 'She', start: 22, wp: 'shotgun', likes: ['coffee', 'apple', 'record'], look: { fem: true, hair: 'bob_rae', hairColor: '#b9b7b2', top: 'sweaterf', topColor: '#7a4452', bot: 'slacks' }, gift: ['jam', 2],
    lines: { bad: ['I knew it. You have the look of trouble.'], ok: ['Wipe your boots. End of the world is no excuse.', 'I put up forty jars last fall. People laughed. Who is laughing now?', 'If you hear the shotgun, it is only me saying good night to somebody.'], good: ['There you are. Sit. Eat something.', 'You remind me of my late husband. He was stubborn and he fixed things.'] },
    ask: [{ k: 'bring', i: 'apple', n: 6, t: 'Bring Dottie 6 apples' }, { k: 'clear', n: 5, t: 'Clear 5 zombies near Dottie' }, { k: 'bring', i: 'bottle', n: 4, t: 'Bring Dottie 4 empty bottles' }], sell: [[['apple', 4], ['jam', 2]], [['cloth', 3], ['honey', 1]], [['coffee', 1], ['shells', 6]]] },
  grady: { n: 'Grady', d: 'Wants everyone off his land', g: 'He', start: -18, wp: 'rifle', likes: ['whiskey', 'cigs', 'cards'], look: { fem: false, top: 'flannel', topColor: '#5c6470', bot: 'jeans', hair: 'cap', hairColor: '#4a4a48' }, gift: ['ammo30', 8],
    lines: { bad: ['That is far enough.', 'You have ten seconds to remember where you live.'], ok: ['You again. Fine. Talk.', 'I do not need friends. I need people to walk around my yard, not through it.'], good: ['I had you wrong. Do not make me say it twice.', 'If they come for your place, I can see your roof from mine. I am a good shot.'] },
    ask: [{ k: 'clear', n: 8, t: 'Clear 8 zombies off Grady\'s land' }, { k: 'bring', i: 'whiskey', n: 2, t: 'Bring Grady 2 whiskey' }, { k: 'bring', i: 'nails', n: 25, t: 'Bring Grady 25 nails' }], sell: [[['whiskey', 1], ['ammo30', 10]], [['cigs', 2], ['powder', 2]], [['meat', 4], ['!scoped', 1]]] },
  imani: { n: 'Imani', d: 'A nurse who never stopped working', g: 'She', start: 30, wp: null, likes: ['pills', 'coffee', 'vitamins'], look: { fem: true, hair: 'curl', hairColor: '#181310', skin: '#6b432c', top: 'hoodie', topColor: '#2f6f73', bot: 'cargo' }, gift: ['kit', 1],
    lines: { bad: ['I patch up everyone. Even you. But I do not have to like it.'], ok: ['Let me see that hand. No, the other one.', 'Clean water first, then food, then heroics. In that order.'], good: ['Sit down before you fall down. I have you.', 'You bring people home alive. Do you know how rare that is?'] },
    ask: [{ k: 'bring', i: 'pills', n: 4, t: 'Bring Imani 4 painkillers' }, { k: 'bring', i: 'cloth', n: 8, t: 'Bring Imani 8 cloth' }, { k: 'take', to: 'dottie', t: 'Take medicine to Dottie' }], sell: [[['cloth', 5], ['bandage', 4]], [['pills', 2], ['kit', 1]], [['vitamins', 2], ['adrenaline', 1]]], heal: 1 },
  augie: { n: 'Augie', d: 'Builds loud things in his garage', g: 'He', start: 12, wp: 'pistol', likes: ['parts', 'battery', 'comic'], look: { fem: false, hair: 'beanie', hairColor: '#7a3020', top: 'jacket', topColor: '#4b5a40', bot: 'cargo' }, gift: ['pipebomb', 1],
    lines: { bad: ['Do not touch anything. Especially that.'], ok: ['Stand there. A little left. Good, now if it goes off I can say I warned you.', 'I still have both eyebrows. That is what I call a good month.'], good: ['For you I turned the safety on. That is love.', 'I named one after you. It is the loud one.'] },
    ask: [{ k: 'bring', i: 'battery', n: 5, t: 'Bring Augie 5 batteries' }, { k: 'bring', i: 'powder', n: 3, t: 'Bring Augie 3 gunpowder' }, { k: 'bring', i: 'tape', n: 2, t: 'Bring Augie 2 rolls of duct tape' }], sell: [[['parts', 2], ['pipebomb', 1]], [['bottle', 3], ['molotov', 2]], [['battery', 3], ['horn', 1]], [['plate', 2], ['vest', 1]]] },
  skeet: { n: 'Skeet', d: 'Smiles a lot. Count your spoons', g: 'He', start: 2, wp: 'smg', likes: ['cigs', 'watch', 'energy'], look: { fem: false, hair: 'short', hairColor: '#b08d58', top: 'hoodie', topColor: '#7a3a3a', bot: 'jeans' }, gift: ['ammo9', 20], thief: 1,
    lines: { bad: ['You are making a mistake, friend.'], ok: ['Friend! Neighbor! What is yours is mine, as they say.', 'I did not take it. And if I did, I took it to keep it safe.'], good: ['All right. You are off the list. Do not tell anyone there is a list.', 'I heard the Kings talking about your place. They will come from the road side.'] },
    ask: [{ k: 'bring', i: 'cigs', n: 3, t: 'Bring Skeet 3 cigarettes' }, { k: 'take', to: 'augie', t: 'Take a heavy bag to Augie' }], sell: [[['cigs', 2], ['ammo9', 18]], [['watch', 1], ['!quiet', 1]], [['ring', 1], ['ammo556', 40]]] },
  rusk: { n: 'Rusk', d: 'Takes a toll from everyone on his road', g: 'He', start: -34, wp: 'sawed', likes: ['jerky', 'whiskey', 'ring'], look: { fem: false, hair: null, top: 'moto', topColor: '#1d1c1e', bot: 'jeans', extra: 'ban' }, gift: ['shells', 12], bully: 1,
    lines: { bad: ['My road. My toll.', 'You walk like somebody who has things.'], ok: ['We have an understanding. Do not test it.'], good: ['You hit harder than you look. I respect that.', 'Anybody gives you trouble, tell them you know me. Then hit them.'] },
    ask: [{ k: 'clear', n: 10, t: 'Clear 10 zombies near Rusk' }], sell: [[['jerky', 3], ['shells', 8]], [['ring', 1], ['!mg', 1]]] },
  lark: { n: 'Lark', d: 'Grows food in every bucket there is', g: 'They', start: 24, wp: 'fork', likes: ['seeds', 'honey', 'record'], look: { fem: true, hair: 'braid_rae', hairColor: '#7a4a26', top: 'flannelf', topColor: '#5b7a58', bot: 'jeans', extra: 'bib' }, gift: ['corn', 5],
    lines: { bad: ['Plants I trust. You I am still deciding.'], ok: ['Tomatoes do not know the world ended. I find that helpful.', 'If you find seeds, any seeds, I will make it worth the walk.'], good: ['I saved you the good squash.', 'You should plant something. It makes tomorrow feel real.'] },
    ask: [{ k: 'bring', i: 'seeds', n: 5, t: 'Bring Lark 5 seed packets' }, { k: 'bring', i: 'wood', n: 12, t: 'Bring Lark 12 wood' }, { k: 'take', to: 'imani', t: 'Take herbs to Imani' }], sell: [[['seeds', 2], ['corn', 6]], [['wood', 5], ['squash', 3]], [['bottle', 2], ['syrup', 1]]] }
};
export const FAR = 'Survivor';
/** what the lab did to the end of the story */
export const ENDLAB = {
  expose: 'Every radio in town knows the names now. Nobody in Coventry will ever say "we did not know" again.',
  cure: 'The recipe for the cure is nailed to the door of the town hall, the church and the dog park. Anybody can make it. That was the idea.',
  burn: 'There is a black circle in the woods off Lewis Hill Road where Station Nine was. Nothing grows there yet. Lark says to give it a year.'
};
// your own character: male, and everything about him is yours to choose. The first entry of each is how he starts
export const MYLOOKS = {
  head: [['ken', 'Yours'], ['m1', 'Square'], ['m2', 'Round'], ['m3', 'Older']], beard: [['0', 'Clean'], ['1', 'Stubble'], ['2', 'Short beard'], ['4', 'Full beard'], ['5', 'Mustache'], ['6', 'Goatee']],
  hair: [['ken', 'Yours'], ['short', 'Short'], ['curl', 'Curls'], ['', 'Shaved'], ['cap', 'Cap'], ['beanie', 'Beanie'], ['helmet', 'Helmet']],
  girth: [['-0.004', 'Slim'], ['0', 'Average'], ['0.008', 'Broad'], ['0.018', 'Heavy']], scale: [['0.97', 'Shorter'], ['1.012', 'Average'], ['1.055', 'Tall']],
  top: [['ken', 'Yours'], ['tee', 'T-shirt'], ['flannel', 'Flannel'], ['hoodie', 'Hoodie'], ['jacket', 'Work jacket'], ['moto', 'Riding jersey']], bot: [['jeans', 'Jeans'], ['cargo', 'Cargo pants'], ['slacks', 'Slacks']], shoe: [['boot', 'Boots'], ['sneaker', 'Sneakers']],
  extra: [['pack', 'Pack'], ['', 'Nothing'], ['vest', 'Vest'], ['ban', 'Bandana'], ['bib', 'Overalls']]
};
export const MATEFACE = { head: [['rae2', 'Her own'], ['f1', 'Soft'], ['f2', 'Sharp']], girth: [['-0.005', 'Slim'], ['0', 'Athletic'], ['0.007', 'Strong'], ['0.014', 'Broad']], scale: [['0.915', 'Shorter'], ['0.955', 'Average'], ['0.99', 'Tall']] };
// scenes: [who, line] ... then choices. who: rae is your partner under the name you gave her
export const SCENES = {
  meet: [['rae', 'Took you long enough! Grab a side and swing!']],
  met: [['rae', 'That was the last one. Nice arm.'], ['rae', '{name} Calloway. I drove a tow truck out of Willimantic, back when there were roads worth towing on.'], ['rae', 'I am looking for my brother, Danny. He fixes radios. Last I heard he was headed for Coventry, so here I am.'], ['rae', 'I ride, I hit hard, and I do not whine. You need somebody to watch your back. What do you say?']],
  hood: [['rae', 'See that? Smoke from a chimney. People live like nothing happened if you let them.'], ['rae', 'Some of them will trade. Some will shoot. Let us find out which before they find out about us.']],
  radio: [['Radio', '...anyone in Coventry, this is Lantern. A boat crosses the lake at dawn when it is called. Stay off Route 31...'], ['rae', 'Play that again. Play it again!'], ['rae', 'That is Danny. That is my brother\'s voice.'], ['rae', 'He said Route 31. The Turnpike Kings have it now. Either he is hiding from them, or he is with them.'], ['rae', 'We need a stronger set to answer him. But first, there are sick kids at the School Shelter, and the pharmacy still has antibiotics. One thing at a time.']],
  meds: [['Note on the shelf', 'If you can read this, the Kings have not burned the place yet. They hold me for the radio. Whoever brings the captain medicine can name a price. D.C.'], ['rae', 'D.C. Danny Calloway. He is their prisoner.'], ['rae', 'One box. The shelter kids need it, and the Kings would trade him for it. I hate this.'], ['rae', 'I am not going to tell you what to do. You found it. You decide.']],
  kids: [['Shelter lead', 'Is that what I think it is? You have no idea. Eleven of them have the fever.'], ['Shelter lead', 'You asked about a radio man. One of our people saw him. The Kings keep him at a camp in the woods, not at the fort. Four guards.'], ['rae', 'Four guards. All right.'], ['rae', 'You did the right thing. I want you to know I know that. Now help me do the other right thing.']],
  deal: [['Road captain', 'Well, look at that. Medicine. And here I thought nobody in this town knew how to do business.'], ['Road captain', 'The radio man is at our camp in the woods. Tell my two boys there I sent you. If they argue, that is between you and them.'], ['rae', 'He is lying about something. He smiled with only half of it.'], ['rae', 'The kids at the shelter... we will find them something else. We have to.']],
  danny: [['Danny', '{name}? No. No, no. You were supposed to be in Willimantic. You were supposed to be safe.'], ['rae', 'You were supposed to call.'], ['Danny', 'The Kings made me run the Lantern station. People heard my voice, came down 31 to find the boat, and the Kings were waiting on the road. I knew. I read the words anyway.'], ['Danny', 'The boat is real. That part was always real. I can tell you the hour and the channel.'], ['rae', '...I need a minute. You talk to him. You decide what happens to him, because I cannot.']],
  home: [['rae', 'He sleeps at our place. He fixes what he broke. If he lies once, I will drag him to the lake myself.'], ['Danny', 'I can cut the noise on your radio. When you call the boat, fewer of them will hear it.']],
  walk: [['Danny', 'That is fair. More than fair. There is a case under the tarp. The Kings will not miss it until morning.'], ['rae', 'Let him go. ...Do not say anything for a while, all right? Just walk next to me.']],
  call: [['rae', 'You hear that? They are answering. A boat, at first light.'], ['rae', 'Everything out there heard it too. Check your walls. I will take the left side.']],
  dawn: [['rae', 'Is that... the sun. Would you look at that ugly, beautiful thing.'], ['rae', 'We held. Come on, partner. Let us go see about a boat.']],
  boat: [['Boat pilot', 'I have six seats and I leave in ten minutes. Who is coming?'], ['rae', 'We could go. Right now. No more walls, no more cans of beans.'], ['rae', 'Or we fill those seats with people who cannot fight, and we stay and hold this town. Your call, partner. I am with you either way.']]
};
import { ENDS2 } from './act2.js';
export const ENDS = {
  ...ENDS2,
  go: ['You took the boat', 'Coventry gets small behind you. {name} sits on the rail with her boots over the water and does not look back. Halfway across she says, "Bet you five dollars we turn around by spring."'],
  stay: ['You stayed', 'Six people you barely know wave from the water. {name} waves until they are gone, then wipes her face and says it is the wind. Then she checks her weapon. "All right," she says. "Our town."']
};
