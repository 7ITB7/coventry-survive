// Painted head and shoulder portraits for the talk and mission cards. The pictures are made by gp/port (r.sh, pack.py) and load only when somebody speaks.
import { isRae, raeName, kenName } from './duo.js';
import { RAE } from './story.js';
const WHO = { Juno: 'juno', Baxter: 'baxter', 'The director': 'baxter', 'Nana Fitz': 'nana', Dex: 'dex', 'Colonel Pike': 'pudge', Wren: 'wren', Theo: 'theo', Mags: 'mags', Gilly: 'gilly', 'The Captain': 'captain', Cookie: 'cookie', Ash: 'ash', Dutch: 'dutch', Sarge: 'sarge', Patch: 'patch', Moe: 'moe', Dot: 'dot',
  Danny: 'danny', 'Corporal Bix': 'bix', 'Colonel Ames': 'ames', Dottie: 'dottie', Grady: 'grady', Imani: 'imani', Augie: 'augie', Skeet: 'skeet', Rusk: 'rusk', Lark: 'lark',
  'Buzz Malloy': 'buzz', Pim: 'pim', 'Sunny Dawes': 'sunny', Odette: 'odette', Lorna: 'lorna', Vesper: 'vesper', 'Mrs. Penhallow': 'penny' };
const IDS = new Set(Object.values(WHO)), MOODS = new Set(['smirk', 'angry', 'worried']), dir = new URL('../../tex/game/', import.meta.url).href, made = new Map();
/** the picture of a person: id is 'rae', 'ken' or a giver's or neighbor's key, mood only matters for the first two. Null when there is none */
export function portrait(id, mood, set = '') { return id === 'rae' || id === 'ken' ? `${dir}f_${id}${set}${MOODS.has(mood) ? '_' + mood : ''}.webp` : IDS.has(id) ? `${dir}f_${id}.webp` : null; }
export const idOf = (name, g) => { const G = g?.G; if (G?.mate || isRae(G)) { const r = raeName(G); if (name === r || name === `${r} Calloway`) return 'rae'; if (isRae(G) && name === kenName(G)) return 'ken'; } return WHO[String(name || '').replace(/, on the radio$/, '')] || null; };
/** there are pictures of her with her hair up and down, each in the corset, the halter top and the wrap top. Hair color can follow, another cut, face or skin can not */
/** his picture shows him as he started: once his face, hair, beard, skin or shirt is changed there is none */
const his = l => !l || (l.head || 'ken') === 'ken' && (l.hair ?? 'ken') === 'ken' && !+l.beard && !l.skin && !l.hairColor && !l.topColor && (l.top || 'ken') === 'ken';
const own = l => !l || (l.head == null || l.head === 'rae' || l.head === 'rae2') && (l.skin == null || l.skin === RAE.skin) && (l.hair == null || l.hair === RAE.hair || l.hair === 'loose_rae'), SETS = { saloon_rae: ['', 'c'], halter_rae: ['d', 'b'], wrap_rae: ['e', 'f'] }, setOf = l => { const down = l?.hair === 'loose_rae' ? 1 : 0; return (SETS[l?.top] || [SETS.saloon_rae, SETS.halter_rae][down])[down]; };
export function moodOf(t) { t = String(t || ''); if (/sorry|afraid|scared|careful|please|hurt|bleed|alone|do not go|lost|dead\b.*\?|\.\.\.$|miss (him|her|them)|worr/i.test(t)) return 'worried'; if (/[A-Z]{4,}|!$|hate|lied|damn|shoot|hit |kill/.test(t)) return 'angry'; if (/\?$|silly|trick|pancake|funny|weird|love|laugh|good\.|nice|joke|you know\.|sort of/i.test(t)) return 'smirk'; return 'neutral'; }
const load = u => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = u; });
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
/** paint her hair in the color the player chose, once per color and mood */
async function dye(url, hex) {
  const k = url + hex; if (made.has(k)) return made.get(k);
  const [a, m] = await Promise.all([load(url), load(url.replace(/f_rae([b-f]?)(_\w+)?\.webp$/, 'f_rae$1_mask.webp'))]), c = document.createElement('canvas'), W = c.width = a.naturalWidth, H = c.height = a.naturalHeight, x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(m, 0, 0, W, H); const M = x.getImageData(0, 0, W, H).data; x.clearRect(0, 0, W, H); x.drawImage(a, 0, 0); const I = x.getImageData(0, 0, W, H), D = I.data, t = rgb(hex), L = (t[0] * .3 + t[1] * .59 + t[2] * .11) / 255, s = .62 + L * .9, tl = Math.max(.12, L);
  for (let i = 0; i < D.length; i += 4) { const w = M[i] / 255; if (w < .02) continue; const l = (D[i] * .3 + D[i + 1] * .59 + D[i + 2] * .11) / 255, v = Math.min(1, l * s / .42), hi = Math.max(0, l - .42) * .9; for (let q = 0; q < 3; q++) { const n = Math.min(255, t[q] / tl * Math.max(L, .16) * v * 1.25 + hi * 255); D[i + q] += (n - D[i + q]) * w; } }
  x.putImageData(I, 0, 0); const u = c.toDataURL('image/webp', .85); if (made.size > 7) made.delete(made.keys().next().value); made.set(k, u); return u;
}
/** shows the speaker above the card (beside it when the phone lies on its side). Never takes touches and never covers the card */
export default function createPortraits(g, card) {
  const img = document.createElement('img'); img.className = 'face'; img.alt = ''; img.hidden = true; img.draggable = false; card.before(img); let now = '', key = 0;
  function fit() { if (img.hidden) return; const r = card.getBoundingClientRect(), p = card.offsetParent?.getBoundingClientRect() || { left: 0, top: 0, right: innerWidth, bottom: innerHeight }, land = innerWidth > innerHeight, free = land ? r.left - p.left : r.top - p.top;
    if (land) { const h = Math.min(p.bottom - p.top - 40, 340, free * 1.1); img.style.cssText = `height:${h | 0}px;left:auto;right:${(p.right - r.left - 6) | 0}px;bottom:0`; img.classList.toggle('no', h < 150); return; }
    const h = Math.min(330, free * .62, (r.width - 66) / .8); img.style.cssText = `height:${h | 0}px;bottom:${(p.bottom - r.top - 2) | 0}px;left:${(r.left - p.left) | 0}px;right:auto`; img.classList.toggle('no', h < 130); }
  const off = () => { key++; now = ''; img.hidden = true; img.classList.remove('in'); };
  new MutationObserver(() => { if (card.hidden || !card.classList.contains('scene')) off(); }).observe(card, { attributes: true, attributeFilter: ['hidden', 'class', 'style'] }); addEventListener('resize', () => requestAnimationFrame(fit));
  return { get el() { return img; }, off, fit, async show(name, text) {
    const id = idOf(name, g), G = g.G, look = id === 'ken' ? G.me : isRae(G) ? G.rae?.look : G?.mate?.look; if (!id || id === 'rae' && !own(look) || id === 'ken' && !his(look)) return off();
    const k = ++key; if (now !== id) { now = ''; img.hidden = true; img.classList.remove('in'); } else fit(); let u = portrait(id, id === 'rae' || id === 'ken' ? moodOf(text) : '', id === 'rae' ? setOf(look) : ''); try { if (id === 'rae' && look?.hairColor && look.hairColor !== RAE.hairColor) u = await dye(u, look.hairColor); else await load(u); } catch { if (k === key) off(); return; }
    if (k !== key || card.hidden || !card.classList.contains('scene')) return; const same = now === id; now = id; img.src = u; if (!same) img.classList.remove('in'); img.hidden = false; fit(); if (!same) { void img.offsetWidth; img.classList.add('in'); }
  } };
}
