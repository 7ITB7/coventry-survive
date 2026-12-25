// Survive mode: what the map shows on top of the town. Clan ground, places worth holding, missions, people, things that move.
const P = s => new Path2D(s), TAU = 6.2832, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
// 24 x 24 glyphs, filled white
const GLYPH = {
  fort: P('M4 21V8h3v3h3V8h4v3h3V8h3v13h-6v-5h-4v5zM11 7V2l6 2-5 2v1z'), flag: P('M6 3h2v18H6zM9 4h10l-3 4 3 4H9z'), star: P('M12 2.500l2.900 6.200 6.600.8-4.900 4.600 1.300 6.700L12 17.500l-5.900 3.300 1.300-6.700L2.500 9.500l6.600-.8z'),
  ride: P('M5.500 12a4 4 0 1 0 .01 0zM18.500 12a4 4 0 1 0 .01 0zM8 7h4l2 3h3l1.500 2H12l-3-2-3 2zM14 5h4v2h-3z'), home: P('M12 3 2.500 11H5v9h5v-6h4v6h5v-9h2.500z'), man: P('M12 3a4 4 0 1 0 .01 0zM5 21c0-6 3-9 7-9s7 3 7 9z'), paw: P('M12 12c-3 0-6 3.500-5.500 6.500.4 2 3 2 5.500 2s5.100 0 5.500-2C18 15.500 15 12 12 12zM6 8a2 2.600 0 1 0 .01 0zM18 8a2 2.600 0 1 0 .01 0zM9.500 4a2 2.600 0 1 0 .01 0zM14.500 4a2 2.600 0 1 0 .01 0z'),
  boat: P('M11 2v11H4L11 2zM13 5v8h6L13 5zM2.500 15h19l-3 5.500h-13z'), fish: P('M2 12c3-4.500 7-6 11-5l3-2.500v3.700c1.400.9 2.600 2 3.500 3.800-.9 1.800-2.100 2.900-3.500 3.800v3.700L13 17c-4 1-8-.5-11-5zM7 10.500a1 1 0 1 0 .01 0z'),
  goal: P('M12 2 22 12 12 22 2 12zM12 7.500 7.500 12l4.500 4.500 4.500-4.500z'), balloon: P('M12 2a7.500 7.500 0 0 0-3.500 14.200L9.500 19h5l1-2.800A7.500 7.500 0 0 0 12 2zM9.500 20h5v2.500h-5z'), heli: P('M3 4h18v2h-8v2c4 0 7 3 7 7h-8c-3 0-5-2-6-5l-4-1V6l2 1.500h6V6H3zM8 17h12v2H8z'), skull: P('M12 3c-5 0-8 3-8 7 0 3 1.500 4.500 3 5.500V20h10v-4.500c1.500-1 3-2.500 3-5.500 0-4-3-7-8-7zM8.500 9a1.800 1.800 0 1 1-.01 0zM15.500 9a1.800 1.800 0 1 1-.01 0z')
};
const ICON = { goal: 'goal', way: 'goal', fort: 'fort', site: 'flag', star: 'star', ride: 'ride', home: 'home', man: 'man', paw: 'paw', balloon: 'balloon', heli: 'heli', shade: 'skull', boat: 'boat', fish: 'fish' };
const ORDER = { paw: 0, ride: 1, boat: 1, fish: 2, man: 2, balloon: 3, heli: 3, site: 4, star: 5, fort: 6, home: 7, shade: 8, way: 9, goal: 10 };
let hits = [];
/** clan ground, drawn under the roads in map metres. lw(px) gives a line width */
export function ground(c, areas, lw) {
  const by = new Map(); for (const a of areas) { let p = by.get(a.c); if (!p) by.set(a.c, p = new Path2D()); p.moveTo(a.x + a.r, a.z); p.arc(a.x, a.z, a.r, 0, TAU); }
  for (const [k, p] of by) { c.fillStyle = k; c.globalAlpha = .3; c.fill(p); c.globalAlpha = .85; c.strokeStyle = k; c.lineWidth = lw(2.2); c.setLineDash([lw(9), lw(6)]); c.stroke(p); c.setLineDash([]); } c.globalAlpha = 1;
}
/** everything with an icon. Runs a dozen times a second while the map is open, on top of the still picture */
export function paint(c, w, h, dpr, v, t, L, sel) {
  c.setTransform(dpr, 0, 0, dpr, 0, 0); c.lineJoin = 'round'; c.lineCap = 'round'; hits = []; const s = v.s, X = x => w / 2 + (x - v.x) * s, Y = z => h / 2 + (z - v.z) * s, far = s < .16, text = [];
  for (const m of [...L].sort((a, b) => (ORDER[a.k] || 0) - (ORDER[b.k] || 0))) {
    let x = X(m.x), y = Y(m.z); const top = m.k === 'goal' || m.k === 'way' || m.k === 'home', pad = 22, off = x < -20 || y < -20 || x > w + 20 || y > h + 20; if (off && !top) continue; if (far && (m.k === 'paw' || m.k === 'ride' || m.k === 'boat')) continue; if (off) { x = clamp(x, pad, w - pad); y = clamp(y, pad, h - pad); }
    const on = sel === m, r = (m.k === 'fort' || m.k === 'goal' ? 14 : m.k === 'paw' ? 8 : 11.5) * (far ? .86 : 1) * (on ? 1.2 : 1), air = m.k === 'balloon' || m.k === 'heli', bob = air ? Math.sin(t * 1.6 + m.x) * 2.5 : 0;
    if (m.k === 'goal' || m.hot) { const q = (t * .8) % 1; c.beginPath(); c.arc(x, y, r + q * 20, 0, TAU); c.strokeStyle = m.hot ? '#d1261c' : m.c; c.globalAlpha = 1 - q; c.lineWidth = 3.5; c.stroke(); c.globalAlpha = 1; } else if (m.k === 'star') { const q = (t * .45 + m.x * .001 % 1 + 1) % 1; c.beginPath(); c.arc(x, y, r + q * 9, 0, TAU); c.strokeStyle = m.c; c.globalAlpha = .7 * (1 - q); c.lineWidth = 2; c.stroke(); c.globalAlpha = 1; }
    c.fillStyle = 'rgba(20,30,20,.28)'; c.beginPath(); c.ellipse(x + 1.5, y + r * .75 + 3, r * (air ? .7 : .95), r * .45, 0, 0, TAU); c.fill(); y += bob - (air ? 5 : 0);
    c.beginPath(); if (m.k === 'fort' || m.k === 'home') c.roundRect(x - r, y - r, 2 * r, 2 * r, 5); else c.arc(x, y, r, 0, TAU); c.fillStyle = m.c; c.fill(); c.lineWidth = on ? 3.5 : 2.4; c.strokeStyle = on ? '#1b1d1e' : '#fff'; c.stroke();
    const g = GLYPH[ICON[m.k] || 'man'], k = r * 1.36 / 24; c.save(); c.translate(x - 12 * k, y - 12 * k); c.scale(k, k); c.fillStyle = '#fff'; c.fill(g, 'evenodd'); c.restore();
    hits.push({ m, x, y }); if (m.k === 'paw' && !on || off && m.k === 'home' || far && !on && m.k !== 'goal' && m.k !== 'way' && m.k !== 'fort') continue; text.push([m, x, y, r, on]);
  }
  c.textBaseline = 'middle'; const occ = hits.map(q => [q.x - 11, q.y - 11, q.x + 11, q.y + 11]);
  for (const [m, x, y, r, on] of text.reverse()) { const big = m.k === 'fort' || m.k === 'goal'; c.font = `700 ${big ? 13.5 : 12.5}px Overpass,Roboto,sans-serif`; const n = c.measureText(m.t).width; for (const side of x > w - n - 30 ? [-1, 0] : [1, -1, 0]) { const a = side > 0 ? x + r + 5 : side < 0 ? x - r - 5 - n : x - n / 2, b = side ? y : y + r + 10, q = [a - 2, b - 8, a + n + 2, b + 8]; if (a < 2 && side < 0 || !on && m.k !== 'goal' && occ.some(o => o[0] < q[2] && o[2] > q[0] && o[1] < q[3] && o[3] > q[1])) continue; occ.push(q); c.textAlign = 'left'; c.lineWidth = 4; c.strokeStyle = 'rgba(255,255,255,.95)'; c.strokeText(m.t, a, b + 1); c.fillStyle = '#16201a'; c.fillText(m.t, a, b + 1); break; } }
}
/** the mark under a finger */
export function hit(x, y) { let b = null, d = 24; for (const q of hits) { const e = Math.hypot(q.x - x, q.y - y) - (ORDER[q.m.k] || 0) * .4; if (e < d) { d = e; b = q.m; } } return b; }
/** a brighter version of the shaded picture, made once */
export function vivid(img) {
  const c = document.createElement('canvas'), k = Math.min(1, 1500 / img.width); c.width = img.width * k; c.height = img.height * k; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, c.width, c.height);
  try { const D = x.getImageData(0, 0, c.width, c.height), a = D.data; for (let i = 0; i < a.length; i += 4) { const r = a[i], g = a[i + 1], b = a[i + 2], l = (r + g + b) / 3, wood = clamp((g - b - 8) / 22, 0, 1), sat = Math.max(r, g, b) - Math.min(r, g, b), e = clamp((l - 120) / 100, .45, 1.12); if (sat < 9 && l < 232) { a[i] = 168 * e + 18; a[i + 1] = 196 * e + 12; a[i + 2] = 188 * e + 16; continue; } const f = 1 - wood; a[i] = clamp((92 * wood + 238 * f) * e + 16, 0, 255); a[i + 1] = clamp((176 * wood + 222 * f) * e + 14, 0, 255); a[i + 2] = clamp((78 * wood + 142 * f) * e + 8, 0, 255); } x.putImageData(D, 0, 0); } catch { return img; } return c;
}
