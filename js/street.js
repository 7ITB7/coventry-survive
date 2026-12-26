// What was left along the streets: benches, news boxes and bags on the sidewalks, things thrown out by the road, and a few roadblocks nobody mans anymore.
// Always the same for the same place. The models are in tex/yard.bin, yard.js puts them up.
import { SIZE } from './yard.js'
const h2 = (a, b) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
const WALK = [['bench', 7], ['can', 10], ['news', 8], ['planter', 6], ['bike', 3], ['cones', 3], ['bags', 6], ['boxes', 3], ['cases', 3], ['cart', 4], ['sawhorse', 3], ['aBrain', 1], ['aOpen', 1], ['aSoup', 1]], HOME = [['bin', 10], ['bags', 8], ['boxes', 3], ['sofa', 2], ['mattress', 2], ['chair', 3], ['bike', 3], ['cases', 3], ['cart', 2], ['cones', 1]]
const SIDE = [['sKeep', 3], ['sDogs', 2], ['sShoot', 3], ['sFood', 1], ['sHelp', 2], ['sBit', 2], ['tires', 4], ['mattress', 3], ['sofa', 2], ['bin', 5], ['cases', 4], ['barrel', 3], ['cart', 2], ['bags', 4], ['cones', 2], ['crates', 1]]
const TINT = { bin: ['#24522f', '#2c4f78', '#3a3c3e', '#5a4030'], chair: ['#7d8a6a', '#8f3a2c', '#c9bf9f', '#39637a'], barrel: ['#2c4f78', '#8a5a24', '#3d5a3a', '#6b3a2c'], bike: ['#8f2a24', '#2c5a8a', '#2b2c2e', '#5a7a4a'], cart: ['#9a2c20', '#2f6b3a', '#1f3f7a'], news: ['#8f221c', '#1f3f7a', '#2c5a3a', '#b08a1c'] }
/** roadblocks: a point on a road. Things stand on both shoulders, the middle stays open */
const BLOCKS = [[2690, 893], [3205, 1072], [2484, 965], [2428, 398], [1150, -741], [1450, 1800], [205, -846], [3700, 1240], [2330, 1322]]
// kind, metres along the road, metres right of the middle (from the edge when it starts with e), turn
const BLOCK = [['jersey', 0, 'e-1.05', .06], ['jersey', .9, 'e1.6', -.12], ['sawhorse', -3.4, 'e-1.5', .10], ['cones', -6, 'e-1.6', .4], ['sandbags', 3.0, 'e1.0', .05], ['burn', 5.2, 'e1.6', 0], ['crates', 5.6, 'e2.9', .3], ['sHelp', -4.4, 'e1.5', 3.14], ['jersey', 9, '-e-1.05', 3.10], ['jersey', 9.7, '-e1.6', 3.24], ['sawhorse', 12.4, '-e-1.6', 3.02], ['tires', 6.6, '-e1.3', .3], ['sandbags', 5.6, '-e.2', 3.1], ['cases', 3.4, '-e1.2', .7]]

export function streetThings(ctx, tile) {
  const g = ctx.roads, L = []; if (!g?.tileRuns) return L; const near = {}, H = (x, z) => ctx.height?.(x, z)
  const pick = (T, r) => { let t = 0; for (const q of T) t += q[1]; r *= t; for (const q of T) if ((r -= q[1]) < 0) return q[0]; return T[0][0] }
  const put = (k, x, z, a, rr, o = {}) => {
    if (Math.abs(x - tile.cx) > 256 || Math.abs(z - tile.cz) > 256 || Math.hypot(x - 3086, z + 810) < 48) return 0; const y = H(x, z); if (y == null || y !== y || y < 156.4 && x > 40 && x < 2420 && z > -790 && z < 1340) return 0; const S = SIZE[k]; if (!S) return 0; const m = Math.max(S[0], S[1]) / 2
    if (!o.road) { const d = g.nearest(x, z, 6, { drive: true }, near); if (d && d.d < Math.max(d.hwL, d.hwR) + m * .8 + .15) return 0 } if (ctx.app?.solid?.(x, z, m * .7)) return 0
    for (const q of [[m, 0], [-m, 0], [0, m], [0, -m]]) { const v = H(x + q[0], z + q[1]); if (v == null || Math.abs(v - y) > .24 + m * .16) return 0 } for (const q of L) if (Math.hypot(q[1] + tile.cx - x, q[3] + tile.cz - z) < m + 1.3) return 0
    const c = TINT[k]; L.push([k, +(x - tile.cx).toFixed(2), +y.toFixed(2), +(z - tile.cz).toFixed(2), +a.toFixed(3), c ? c[rr * c.length | 0] : 0]); return 1
  }
  for (const [bx, bz] of BLOCKS) { if (Math.abs(bx - tile.cx) > 290 || Math.abs(bz - tile.cz) > 290) continue; const h = { ...g.nearest(bx, bz, 60, { public: true }, near) }; if (h.seg == null) continue; const hd = Math.atan2(h.hx, -h.hz); for (const [k, s, l, t] of BLOCK) { const p = g.pointAt(h.seg, h.s + s, {}), neg = l[0] === '-', off = parseFloat(l.slice(neg ? 2 : 1)), lat = neg ? -(p.hwL + off) : p.hwR + off; put(k, p.x - p.hz * lat, p.z + p.hx * lat, hd + t, .5, { road: 1 }) } }
  const R = g.tileRuns(tile.i, tile.j), p = {}, done = new Set()
  for (let i = 0; i < R.length; i += 3) { const seg = R[i]; if (done.has(seg)) continue; done.add(seg); const cls = g.cls[g.c[seg]], walk = cls === 'sidewalk' || cls === 'footway', pub = g.isPublic(seg) && cls !== 'motorway' && cls !== 'trunk' && g.inTown(seg) && !(g.fl[seg] & 2); if (!walk && !pub) continue
    const step = walk ? 5.5 : 21; for (let j = 0, n = Math.floor(g.len[seg] / step); j < n; j++) { const r = h2(seg, j), r2 = h2(seg + 7919, j), r3 = h2(seg, j + 4177); g.pointAt(seg, (j + .2 + .6 * r3) * step, p); if (Math.abs(p.x - tile.cx) > 256 || Math.abs(p.z - tile.cz) > 256) continue
      if (walk) { const h = g.nearest(p.x, p.z, 16, { public: true }, near); if (!h || h.d < .1 || h.d > Math.max(h.hwL, h.hwR) + 5.5 || Math.abs(h.hx * p.hx + h.hz * p.hz) < .93) continue; const nm = g.name[h.seg] >= 0 ? g.names[g.name[h.seg]] : '', main = nm === 'Main Street' || nm === 'Boston Turnpike'; if (r > (main ? .50 : .22)) continue; const nx = (h.x - p.x) / h.d, nz = (h.z - p.z) / h.d, k = pick(main ? WALK : HOME, r2), o = Math.max(0, Math.min(p.hwL, .9) - (SIZE[k]?.[1] || .5) * .5 - .02); put(k, p.x - nx * o, p.z - nz * o, Math.atan2(nx, -nz) + (/bench|news|planter/.test(k) ? 0 : (r3 - .5) * (/cart|bags|bike|cases/.test(k) ? 4 : .5)), r3) }
      else { if (r > .30) continue; const s = r2 < .5 ? 1 : -1, k = pick(SIDE, r2 * 2 % 1), w = (s > 0 ? p.hwR : p.hwL) + .75 + r3 * 1.5 + (SIZE[k]?.[1] || 1) * .5, sign = k[0] === 's' && k !== 'sofa'; put(k, p.x - p.hz * w * s, p.z + p.hx * w * s, Math.atan2(p.hz * s, p.hx * s) + (sign ? (r3 - .5) * .4 : (r3 - .5) * 5), r3) } } }
  return L
}
