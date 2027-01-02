// iPhones and iPads close a page that takes too much memory: it starts over, and Survive never opens. There the game uses half-size copies of its big pictures
// (tex/game/s, made by halving each sheet) and loads them one after another. ?lean=1 turns it on anywhere, ?lean=0 off.
const ua = navigator.userAgent, q = new URLSearchParams(location.search).get('lean');
export const LEAN = q != null ? q !== '0' : /iPhone|iPad|iPod/.test(ua) || /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
/** the file to fetch for a picture, and whether it is already the small one */
export const small = f => LEAN ? 's/' + f : f;
let line = Promise.resolve();
/** one at a time where memory is short, so the unpacked pictures never pile up */
export const turn = f => { if (!LEAN) return f(); const p = line.then(f, f); line = p.catch(() => { }); return p; };
