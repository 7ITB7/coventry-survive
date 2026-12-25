// Two phones, one town. Messages go straight from phone to phone when the networks allow it, and through a small message service when they do not.
// connect(code, first, on) -> { send(kind, data, loose), close(), direct, age }
//   first = this phone made the room, so it is the one that calls. loose = may get lost on the way (where you are right now)
//   on = { open(), msg(kind, data), down(why) }
// The key below is the public one that belongs in web pages. The service keeps nothing: what is sent is passed on and forgotten.
const HOST = 'kjmtqhkqsejcarwnpgmx.supabase.co', KEY = 'sb_publishable_VAqKgQf8VRAF00DCFC3PIA_SZdqT5AQ', STUN = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
export const NETV = 1; // raise this when the messages change: two phones only play when it is the same on both
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ';
export const newCode = () => { const a = new Uint32Array(4); crypto.getRandomValues(a); return [...a].map(v => ABC[v % ABC.length]).join(''); };
/** the free service goes to sleep when nobody uses it for a week. Phones that have played a match say hello now and then so it stays awake */
export function awake(now) { try { const k = 'coventry3d.vs.awake', t = +localStorage.getItem(k) || 0; if (globalThis.__relay || !now && !t || Date.now() - t < 1e7) return; localStorage.setItem(k, Date.now()); fetch(`https://${HOST}/rest/v1/rpc/awake`, { method: 'POST', headers: { apikey: KEY, 'content-type': 'application/json' }, body: '{}' }).catch(() => { }); } catch { /* storage may be blocked */ } }
export const cleanCode = s => String(s || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);

export default function connect(code, first, on) {
  const topic = 'realtime:coventry-' + code, me = Math.random().toString(36).slice(2, 9), url = globalThis.__relay || `wss://${HOST}/realtime/v1/websocket?apikey=${KEY}&vsn=1.0.0`;
  let ws = null, ref = 1, joined = false, shut = false, tries = 0, once = false, lastIn = performance.now(), pc = null, fast = null, sure = null, direct = false, calls = 0, early = [], other = null, wsIn = 0, asked = 0;

  // ------------------------------------------------------------------ the message service
  const put = (event, payload, t = topic) => { if (ws?.readyState === 1) ws.send(JSON.stringify({ topic: t, event, payload, ref: String(ref++), join_ref: '1' })); };
  const relay = (k, d) => put('broadcast', { type: 'broadcast', event: 'm', payload: { f: me, k, d } });
  function open() {
    if (shut) return; joined = false; try { ws = new WebSocket(url); } catch { return again(); } const w = ws;
    w.onopen = () => put('phx_join', { config: { broadcast: { ack: false, self: false }, presence: { key: '' }, private: false } });
    w.onmessage = e => { wsIn = performance.now(); let d; try { d = JSON.parse(e.data); } catch { return; } if (d.topic !== topic) return; if (d.event === 'phx_reply') { if (d.payload?.status === 'ok') { if (!joined) { joined = true; tries = 0; if (!once) { once = true; on.open?.(); } } } else if (!joined) { shut = true; w.close(); on.down?.('The match service said no. Try again in a minute.'); } } else if (d.event === 'broadcast') got(d.payload?.payload); else if (d.event === 'phx_error' || d.event === 'phx_close') w.close(); };
    w.onclose = () => { if (w === ws) again(); }; w.onerror = () => { };
  }
  function again() { joined = false; if (shut) return; if (++tries > 7 && !direct) { shut = true; on.down?.('The match service does not answer. Check your internet, or try again later.'); return; } setTimeout(open, Math.min(5000, 300 * 2 ** tries)); }
  const ping = () => put('heartbeat', {}, 'phoenix'), beat = setInterval(ping, 25000);
  const watch = setInterval(() => { const n = performance.now(); if (shut || !joined || n - lastIn < 4000 || direct) { asked = 0; return; } if (!asked) { asked = n; ping(); } else if (n - asked > 4500) { if (wsIn < asked) { const w = ws; ws = null; try { w?.close(); } catch { /* already gone */ } tries = 0; again(); } asked = 0; } }, 1500);
  const back = () => { if (!shut && !joined && ws?.readyState !== 0) { tries = 0; open(); } }; addEventListener('online', back);

  function got(m) {
    if (!m || m.f === me || shut) return; if (other && m.f !== other && m.k !== 'hello') return; lastIn = performance.now();
    if (m.k === '_sdp') sdp(m.d); else if (m.k === '_ice') ice(m.d); else on.msg?.(m.k, m.d, m.f);
  }

  // ------------------------------------------------------------------ straight from phone to phone
  function make() {
    drop(); try { pc = new RTCPeerConnection({ iceServers: STUN }); } catch { return null; } const p = pc; early = [];
    p.onicecandidate = e => { if (e.candidate) relay('_ice', e.candidate.toJSON()); }; p.onconnectionstatechange = () => { if (p !== pc) return; if (p.connectionState === 'failed') { drop(); if (first && ++calls < 4) setTimeout(dial, 4000 * calls); } else if (p.connectionState === 'disconnected') direct = false; else if (p.connectionState === 'connected') { calls = 0; direct = ready(); } };
    p.ondatachannel = e => { if (e.channel.label === 'f') wire(fast = e.channel); else wire(sure = e.channel); }; return p;
  }
  const ready = () => fast?.readyState === 'open' && sure?.readyState === 'open';
  function wire(c) { c.onopen = () => { direct = ready(); }; c.onclose = () => { direct = false; }; c.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch { return; } if (shut) return; lastIn = performance.now(); on.msg?.(m[0], m[1], other); }; }
  function drop() { direct = false; fast = sure = null; const p = pc; pc = null; if (p) { p.onicecandidate = p.onconnectionstatechange = p.ondatachannel = null; try { p.close(); } catch { /* already gone */ } } }
  async function dial() { if (shut || !first) return; const p = make(); if (!p) return; try { wire(fast = p.createDataChannel('f', { ordered: false, maxRetransmits: 0 })); wire(sure = p.createDataChannel('s')); await p.setLocalDescription(await p.createOffer()); relay('_sdp', p.localDescription.toJSON()); } catch (e) { console.warn('direct link', e); drop(); } }
  async function sdp(d) { try { if (d.type === 'offer') { const p = make(); if (!p) return; await p.setRemoteDescription(d); await p.setLocalDescription(await p.createAnswer()); relay('_sdp', p.localDescription.toJSON()); } else if (pc) await pc.setRemoteDescription(d); for (const c of early.splice(0)) await pc?.addIceCandidate(c).catch(() => { }); } catch (e) { console.warn('direct link', e); } }
  function ice(d) { if (pc?.remoteDescription) pc.addIceCandidate(d).catch(() => { }); else early.push(d); }

  open();
  return {
    code, me, first, get direct() { return direct; }, get joined() { return joined; }, /** milliseconds since anything was heard */ get age() { return performance.now() - lastIn; },
    /** from now on only listen to this one, and try to reach it directly */
    pair(id) { other = id; lastIn = performance.now(); if (first) { calls = 0; dial(); } },
    send(k, d, loose) { if (shut) return; const c = direct ? loose ? fast : sure : null; if (c?.readyState === 'open' && c.bufferedAmount < 65536) { try { c.send(JSON.stringify([k, d])); return; } catch { direct = false; } } relay(k, d); },
    /** always over the service, for the first hello */
    call: relay,
    close() { if (shut) return; if (joined) relay('bye', 0); shut = true; clearInterval(beat); clearInterval(watch); removeEventListener('online', back); drop(); const w = ws; setTimeout(() => { try { w?.close(); } catch { /* already gone */ } }, 200); }
  };
}
