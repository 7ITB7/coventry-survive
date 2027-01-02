// iPhones and iPads close a page that takes too much memory: it starts over, and Survive never opens. There the game uses half-size copies of its big pictures
// (tex/game/s, made by halving each sheet) and loads them one after another. ?lean=1 turns it on anywhere, ?lean=0 off.
import { CUT } from './trace.js';
const ua = navigator.userAgent, q = new URLSearchParams(location.search).get('lean');
const ios = /iPhone|iPad|iPod/.test(ua) || /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
/** 0 everything, 1 small pictures, 2 also the plainest drawing, 3 also no sound. A phone that closed the game goes one up each time */
export const LIGHT = q != null ? +q || 0 : Math.min(3, (ios ? 1 : 0) + CUT);
export const LEAN = LIGHT > 0;
/** what every phone does without: second copies of pictures, and sharper dogs, zombies, guns, clouds and ground color than anybody sees. ?lean=0 brings it back to compare */
export const SLIM = q !== '0';
/** the file to fetch for a picture, and whether it is already the small one */
export const small = f => LEAN ? 's/' + f : f;
/** the same for what is small everywhere */
export const half = f => SLIM ? 's/' + f : f;
let line = Promise.resolve();
/** one at a time where memory is short, so the unpacked pictures never pile up */
export const turn = f => { if (!LEAN) return f(); const p = line.then(f, f); line = p.catch(() => { }); return p; };
// half-size copies of the town's own pictures (tex/s)
const TOWN = new Set(['trees_far_s.webp', 'trees_far_w.webp', 'trees_farn_s.webp', 'trees_farn_w.webp', 'trees_leaf.webp', 'trees_bark.webp', 'trees_grass.webp', 'trees_grass_n.webp', 'prop_signs.webp', 'road_macro.jpg', 'road_leaf.webp', 'road_leaf_n.webp', 'road_grav.jpg', 'road_grav_n.webp', 'lmk_atlas.jpg', 'graf.webp']);
const FARAWAY = /^tex\/trees_farn?_/, TINT = /^world\/(tint(_fall)?\.jpg)$/;
/** the same for a path like tex/trees_leaf.webp */
export const town = p => SLIM && TINT.test(p) ? p.replace(TINT, 'world/s/$1') : LEAN && FARAWAY.test(p) ? 'tex/s/' + p.slice(4) : LEAN && /^tex\/[^/]+$/.test(p) && TOWN.has(p.slice(4)) ? 'tex/s/' + p.slice(4) : p;
/** once a picture is on the graphics chip its copy in the page's own memory is let go. It cannot be sent again after that: load it anew */
export function slim(t) {
  if (!SLIM || !t || t.slim) return t; t.slim = true; const was = t.onUpdate;
  t.onUpdate = x => { was?.(x); t.onUpdate = null; const i = t.image; if (!i) return; const size = { width: i.width, height: i.height, depth: i.depth, data: null }; if (i.close) i.close(); else if (i instanceof HTMLImageElement) { i.onload = i.onerror = null; i.removeAttribute('src'); } else if (i.getContext) i.width = i.height = 1; t.source.data = size; }; return t;
}
/** the same for the corners of a model that never changes */
export function slimGeo(g) { if (!SLIM || !g) return g; if (!g.boundingSphere) g.computeBoundingSphere(); const off = function () { this.array = new this.array.constructor(0); }; for (const a of [...Object.values(g.attributes), g.index]) if (a && a.onUpload && !a.isInterleavedBufferAttribute) a.onUpload(off); return g; }
/** send it to the graphics chip right away instead of when it is first seen, so its copy goes now */
export function push(renderer, ...L) { if (SLIM) for (const t of L) if (t?.slim) try { renderer.initTexture(t); } catch (e) { console.warn('push', e); } return L[0]; }
