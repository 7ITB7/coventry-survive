// A saved game as text, to carry it to another phone, browser or the installed app.
const b64 = b => { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }, un64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const pipe = async (b, S) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(S)).arrayBuffer()), crc = b => { let h = 2166136261; for (const x of b) h = Math.imul(h ^ x, 16777619); return (h >>> 0).toString(36); };
export async function pack(G) { const raw = new TextEncoder().encode(JSON.stringify(G)); let k = 'Z', b = raw; try { b = await pipe(raw, new CompressionStream('deflate')); } catch { k = 'P'; } return `COVENTRY-${k}-${crc(b)}-${b64(b)}-END`; }
export async function unpack(text) {
  const m = /COVENTRY-([ZP])-([0-9a-z]+)-([\w-]+)-END/.exec(String(text).replace(/\s+/g, '')); if (!m) throw Error(/COVENTRY-/.test(text) ? 'Part of the code is missing. Copy all of it and try again.' : 'That is not a saved game code.');
  let b; try { b = un64(m[3]); } catch { b = null; } if (!b || crc(b) !== m[2]) throw Error('Part of the code is missing. Copy all of it and try again.'); if (m[1] === 'Z') b = await pipe(b, new DecompressionStream('deflate')); if (b.length > 2e6) throw Error('That is not a saved game code.');
  const G = JSON.parse(new TextDecoder().decode(b), (k, v) => typeof v === 'string' ? v.replace(/[<>"]/g, '') : v), n = v => typeof v === 'number' && isFinite(v);
  if (G?.v !== 1 || !n(G.day) || !n(G.x) || !n(G.z) || !n(G.hp) || typeof G.bag !== 'object' || !Array.isArray(G.wp)) throw Error('That is not a saved game code.'); return G;
}
