// Survive mode: which of the four dogs come along. Orson and Charlie always do. Otis and Boomer join when somebody turns them on in Settings (js/ui.js).
// While one is off another dog stands in for him in the jobs and in what people say, so no story stops for it.
const STAND = { otis: 'orson', boomer: 'charlie' }, NAME = { Otis: 'otis', Boomer: 'boomer' }, SAY = { orson: 'Orson', charlie: 'Charlie' }, N = ['no', 'one', 'two', 'three', 'four'];
let on = {};
export const setPack = o => { on = { otis: !!o?.otis, boomer: !!o?.boomer }; };
/** is this dog in the game? */
export const has = k => !(k in STAND) || !!on[k];
/** who does this dog's work right now */
export const stand = k => has(k) ? k : STAND[k];
export const packSize = () => 2 + !!on.otis + !!on.boomer, sizeWord = () => N[packSize()];
/** any line on its way to the screen: names of dogs that are not here, and how many there are */
export function words(t) {
  if (typeof t !== 'string' || packSize() === 4) return t;
  if (/Otis|Boomer/.test(t)) t = t.replace(/\b(Otis|Boomer)\b/g, n => has(NAME[n]) ? n : SAY[STAND[NAME[n]]]);
  if (/[Ff]our/.test(t)) { const n = sizeWord(), C = n[0].toUpperCase() + n.slice(1); t = t.replace(/\bfour dogs\b/g, n + ' dogs').replace('Number of dogs. Four? FOUR?', `Number of dogs. ${C}? Only ${n.toUpperCase()}?`).replace('All four at once. Water', `${n === 'two' ? 'Both' : 'All three'} at once. Water`).replace('They had a list. All four names.', 'They had a list. Every name.'); }
  return t;
}
