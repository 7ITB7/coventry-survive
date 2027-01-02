// What the game was doing when the phone closed the page. Kept on this phone only and sent nowhere. A page that is left in the ordinary way
// clears its line; one that is still there on the next start means the phone cut it off. Then the next start is lighter, and the Survive card says where it stopped.
const LIVE = 'coventry3d.live', KEPT = 'coventry3d.light', get = (s, k) => { try { return JSON.parse(s.getItem(k)); } catch { return null; } }, put = (s, k, v) => { try { v ? s.setItem(k, JSON.stringify(v)) : s.removeItem(k); } catch { /* no storage */ } };
const id = get(sessionStorage, LIVE) || Math.random().toString(36).slice(2, 8); const old = get(localStorage, LIVE), kept = get(localStorage, KEPT) || { n: 0 };
/** the last time it was cut off: { w: what was tapped last, a: seconds since that tap, s: seconds since the page opened, p: playing, why } */
export let last = kept.last || null;
if (old && !old.h && (old.id === id || !get(sessionStorage, LIVE) && Date.now() - old.t < 25000)) { last = { ...old, a: Math.max(0, Math.round((old.t - old.c) / 1000)), s: Math.round((old.t - old.o) / 1000) }; delete last.id; kept.n = Math.min(3, kept.n + 1); kept.last = last; put(localStorage, KEPT, kept); }
/** how often this phone has cut the game off, 0 to 3 */
export const CUT = kept.n;
put(sessionStorage, LIVE, id); const now = { id, o: Date.now(), c: Date.now(), t: Date.now(), w: 'loading the town', p: 0, h: document.hidden ? 1 : 0 }; let gone = false, more = null;
const save = () => { if (gone) return; now.t = Date.now(); if (more) try { Object.assign(now, more()); } catch { /* not ready yet */ } put(localStorage, LIVE, now); };
/** something new has started */
export function step(w) { now.w = String(w).replace(/\s+/g, ' ').trim().slice(0, 32); now.c = Date.now(); save(); }
/** what else to keep with every beat */
export const watch = f => { more = f; };
/** the page is about to start over by itself */
export function own(why) { gone = true; put(localStorage, LIVE, null); kept.n = Math.min(3, kept.n + 1); kept.last = { ...now, why, a: Math.round((Date.now() - now.c) / 1000), s: Math.round((Date.now() - now.o) / 1000) }; put(localStorage, KEPT, kept); }
/** one line for the Survive card, or nothing */
export const note = () => !last ? '' : `It closed by itself ${last.p ? 'while you were playing' : 'before you were playing'}. Last thing: ${last.w}, ${last.a} seconds before. ${last.s} seconds in all.${last.why ? ` Cause: ${last.why}.` : ''} (${[last.q, last.l, last.m].filter(v => v != null).join(', ')})`;
save(); setInterval(save, 1500); addEventListener('pagehide', () => { if (!gone) put(localStorage, LIVE, null); gone = true; }); addEventListener('pageshow', () => { gone = false; save(); });
document.addEventListener('visibilitychange', () => { now.h = document.hidden ? 1 : 0; save(); });
addEventListener('click', e => { const b = e.target?.closest?.('button,[data-g],[data-a],a'); if (b) step(b.getAttribute('aria-label') || b.textContent || b.dataset.g || b.dataset.a || 'a button'); }, true);
