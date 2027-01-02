// Interface: street sign, driving controls, junction signs, map, search, settings. default export create(app) -> ui
import { note as cutNote } from './trace.js';
import createMap from './map.js';
import { paint, hit } from './game/mapfx.js';
import createAudio from './audio.js';
import { readStore, writeStore } from './travel.js';
import { clamp } from './nav.js';
import { setPack, sizeWord } from './game/pack.js';
import { LOOKS } from './look.js';

const I = {
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/>', menu: '<path d="M4 7h16M4 12h16M4 17h16"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>',
  uturn: '<path d="M17 20V9.5a5 5 0 0 0-10 0V16"/><path d="M3 12.5 7 17l4-4.500"/>', here: '<path d="M12 3 19 20l-7-3.800L5 20z"/>', move: '<path d="M12 4v16M4 12h16M12 4 9.500 6.500M12 4l2.500 2.500M12 20l-2.500-2.500M12 20l2.500-2.500M4 12l2.500-2.500M4 12l2.500 2.500M20 12l-2.500-2.500M20 12l-2.500 2.500"/>', fit: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'
};
const svg = (k, vb = 24) => `<svg viewBox="0 0 ${vb} ${vb}" aria-hidden="true">${I[k] || k}</svg>`;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const miles = m => m < 160 ? Math.max(50, Math.round(m * 3.281 / 50) * 50) + ' ft' : (m / 1609.34 < 9.95 ? (m / 1609.34).toFixed(1) : Math.round(m / 1609.34)) + ' mi';
const title = s => /[a-z]/.test(s) ? s : s.toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase());
const refList = r => String(r || '').split('/').map(q => q.trim()).filter(Boolean).map(q => ({ us: /^US/i.test(q), n: q.replace(/^\D+/, '') })), refName = r => refList(r).map(q => (q.us ? 'US Route ' : 'Route ') + q.n).join(' and ');
const clock = h => { const m = Math.round(h * 60) % 1440, H = Math.floor(m / 60), M = m % 60; return `${(H + 11) % 12 + 1}:${String(M).padStart(2, '0')} ${H < 12 ? 'am' : 'pm'}`; };

export default function create(app) {
  const T = app.travel, S = T.state, nav = T.nav, root = document.getElementById('ui'), base = app.base ?? app.ctx?.base ?? '';
  if (new URLSearchParams(location.search).get('noui')) { root.hidden = true; return { update() { } }; }
  fetch(base + 'css/overpass.bin').then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(b => new FontFace('Overpass', b, { weight: '100 900' }).load()).then(f => { document.fonts.add(f); map?.chainsReady(); }).catch(() => { });
  const set = Object.assign({ hours: app.hours ?? app.time ?? 10, season: app.season ?? app.ctx?.season ?? 'summer', weather: app.weather ?? 'clear', quality: 'auto', look: app.look || 0, side: false, ud: 0, lr: 0 }, readStore().set, { lv: 2 }); setPack(set);

  root.innerHTML = `
  <div class="hud">
    <div class="head">
      <button class="blade hit" data-a="map" aria-label="Current street. Open the map"><span class="shields" hidden></span><b></b></button>
      <div class="plate next" hidden></div>
      <div class="plate trip hit" hidden><p></p><button data-a="skip" aria-label="Skip to arrival">Skip</button><button data-a="cancel">End</button></div>
      <article class="plate place hit" hidden><h3></h3><p></p><button class="x" data-a="closeplace" aria-label="Close">${svg('x')}</button></article>
    </div>
    <div class="tools">
      <button class="mini hit" data-a="map" aria-label="Open the town map"><canvas></canvas></button>
      <button class="plate tool hit" data-a="search" aria-label="Find a street or place">${svg('search')}</button>
      <button class="plate tool hit" data-a="menu" aria-label="Tours and settings">${svg('menu')}</button>
      <button class="svgo hit" data-a="survive">Survive</button>
      <button class="svgo apgo hit" data-a="app" hidden></button>
    </div>
    <div class="ahead" role="group" aria-label="Choose a street at the junction"></div>
    <div class="plate hint" hidden></div>
    <div class="pad">
      <div class="drv">
        <button class="plate turn hit" data-a="uturn">${svg('uturn')}Turn</button>
        <div class="plate speed hit" role="slider" tabindex="0" aria-label="Speed" aria-valuemin="4" aria-valuemax="60"><p><span>Speed</span><b></b></p><div class="track"><i></i><u></u></div></div>
      </div>
      <button class="go hit"><i></i><span>Go</span></button>
      <div class="stick hit" aria-label="Move" hidden><i>${svg('move')}</i></div>
      <button class="plate run hit" data-a="run" aria-pressed="false" hidden>Run</button>
      <div class="plate alt hit" role="slider" tabindex="0" aria-label="Height" aria-valuemin="3" aria-valuemax="700" hidden><b></b>height<div class="track"><i></i><u></u></div></div>
      <div class="plate modes hit" role="group" aria-label="How to travel"><button data-mode="drive">Drive</button><button data-mode="walk">Walk</button><button data-mode="fly">Fly</button></div>
    </div>
    <div class="toast" role="status" hidden></div>
  </div>
  <section class="map off hit" aria-label="Town map"><canvas></canvas><div class="plate stat"><p></p><small></small></div>
    <div class="side"><button class="plate tool" data-a="closemap" aria-label="Close the map">${svg('x')}</button><button class="plate tool" data-a="search" aria-label="Find a street or place">${svg('search')}</button><button class="plate tool" data-a="locate" aria-label="Show where I am">${svg('here')}</button><button class="plate tool" data-a="fit" aria-label="Show the whole town">${svg('fit')}</button></div>
    <div class="plate card" hidden></div></section>
  <section class="panel off hit" data-p="search" aria-label="Find a place"><div class="bar"><label class="field">${svg('search')}<input type="text" inputmode="search" enterkeyhint="search" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Street or place" aria-label="Street or place"></label><button class="x" data-a="close" aria-label="Close">${svg('x')}</button></div><div class="scroll results"></div></section>
  <section class="panel off hit" data-p="menu" aria-label="Tours and settings"><div class="bar"><h2>Zombie Apocalypse</h2><button class="x" data-a="close" aria-label="Close">${svg('x')}</button></div><div class="scroll menu"></div></section>
  <section class="panel off hit" data-p="about" aria-label="About this model"><div class="bar"><h2>About this model</h2><button class="x" data-a="menu" aria-label="Back">${svg('x')}</button></div><div class="scroll prose"></div></section>
  <section class="card2 hit svcard" data-c="survive" hidden></section><section class="card2 hit apcard" data-c="app" hidden></section>
  <button class="plate back hit" data-a="photo" hidden>Show controls</button>
  <div class="veil"><div class="blade" hidden><b></b></div></div>`;
  const $ = (q, r = root) => r.querySelector(q), $$ = (q, r = root) => [...r.querySelectorAll(q)];
  const E = { blade: $('.head .blade'), name: $('.head .blade b'), shield: $('.shields'), next: $('.next'), trip: $('.trip'), place: $('.place'), ahead: $('.ahead'), hint: $('.hint'), toast: $('.toast'), go: $('.go'), drv: $('.drv'), speed: $('.speed'), stick: $('.stick'), run: $('.run'), alt: $('.alt'), veil: $('.veil'), mini: $('.mini canvas'), map: $('.map'), big: $('.map canvas'), card: $('.map .card'), input: $('.field input'), res: $('.results'), menu: $('.menu'), back: $('.back') };
  root.addEventListener('scroll', () => { root.scrollLeft = root.scrollTop = 0; });
  const map = createMap(T, app, base), audio = createAudio(T, app); audio.env.season = set.season; audio.env.hours = set.hours; audio.env.weather = set.weather;
  const txt = (el, s) => { if (el._t !== s) { el._t = s; el.textContent = s; } }, show = (el, v) => { if (el.hidden === !!v) el.hidden = !v; };

  // ------------------------------------------------------------ places
  const raw = app.world?.landmarks?.places || app.world?.landmarks || [], more = app.world?.places?.places || app.world?.places || [];
  const sights = (Array.isArray(raw) ? raw : []).filter(p => p.name && isFinite(p.x)), others = (Array.isArray(more) ? more : []).filter(p => p?.name && isFinite(p.x) && !sights.some(q => q.name === p.name));
  const TOUR = 'homestead strongporter sprague monument green patriots lisicke firstchurch secondchurch grange library wellwood bidwelltavern visitors kenyon brickschool glassmuseum root loomis pomeroytavern brigham parkerfarm townhall caprilands cassidy hoprivertrail'.split(' '), main = sights.filter(p => TOUR.includes(p.id)), tourStops = main.length > 3 ? main : sights; for (const p of tourStops) p.top = true;
  const spot = p => ({ x: p.x, z: p.z, name: p.name, front: isFinite(p.vx) ? { x: p.vx, z: p.vz } : null });
  const kindName = k => k ? String(k).replace(/_/g, ' ').replace(/^./, c => c.toUpperCase()) : '';

  // ------------------------------------------------------------ messages and jumps
  let toastT = 0; function toast(s, ms = 4200) { E.toast.textContent = s; show(E.toast, true); clearTimeout(toastT); toastT = setTimeout(() => show(E.toast, false), ms); }
  const wait = ms => new Promise(r => setTimeout(r, ms)); let jumping = 0;
  async function jump(name, act) { // cover the move, wait for the ground to be there, then reveal
    const id = ++jumping, b = $('.blade', E.veil); $('b', b).textContent = name || ''; show(b, !!name); E.veil.classList.add('on'); closePanels(); closeMap(); await wait(240); act(); show(E.place, false);
    await wait(name ? 650 : 200); const t0 = performance.now(); try { if (app.ready) await Promise.race([Promise.resolve(typeof app.ready === 'function' ? app.ready(S.x, S.z) : app.ready), wait(9000)]); else if (app.isReady) while (!app.isReady() && performance.now() - t0 < 9000) await wait(80); } catch { /* reveal anyway */ }
    if (id === jumping) E.veil.classList.remove('on');
  }
  const goHere = t => app.game?.active ? warp(t) : jump(t.name, () => { T.goto({ ...t, mode: S.mode, snap: true }); T.save(true); });
  function warp(t) { const why = app.game.locked(); if (why) { toast(why); return; } jump(t.name, () => app.game.warp(t)).then(() => app.game.landed?.()); }
  const drive = t => { closePanels(); closeMap(); if (app.game?.active) { app.game.setWay(t); toast(app.game.life?.wheels ? `Follow the blue line to ${t.name}.` : 'Marked on your map: ' + t.name); return; } if (T.driveTo(t)) toast('On the way to ' + t.name + '. Tap Stop any time.'); };
  T.on('teleport', t => jump(t.name, t.then)); T.on('notice', s => toast(s));
  T.on('arrive', a => { const p = sights.find(q => q.name === a.name); if (p) card(p, true); else toast('You have arrived: ' + a.name); });

  // ------------------------------------------------------------ driving controls
  let touched = !!readStore().hinted, hintOn = !touched;
  const done = () => { if (hintOn) { hintOn = false; show(E.hint, false); writeStore({ hinted: 1 }); } };
  let downAt = 0, wasGoing = false; // tap switches on or off; holding drives only while held
  E.go.addEventListener('pointerdown', e => { if (e.button > 0) return; try { E.go.setPointerCapture(e.pointerId); } catch { } downAt = e.timeStamp || performance.now(); wasGoing = S.going; if (!wasGoing) T.go(true); done(); });
  const lift = e => { if (!downAt) return; const held = (e.timeStamp || performance.now()) - downAt; // event times, so a slow frame cannot turn a tap into a hold
    downAt = 0; if (wasGoing || held > 450) T.go(false); }; E.go.addEventListener('pointerup', lift); E.go.addEventListener('pointercancel', lift); E.go.addEventListener('contextmenu', e => e.preventDefault());
  E.go.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); e.stopPropagation(); T.toggle(); done(); } });
  T.on('go', v => { paintGo(); if (v) done(); }); function paintGo() { const on = S.going; E.go.classList.toggle('on', on); $('span', E.go).textContent = on ? 'Stop' : 'Go'; }
  const steps = [4, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60];
  function paintSpeed() { const v = Math.round(T.mph), i = v < 15 ? (v - 4) / 11 * .1 : .1 + (v - 15) / 45 * .9; $('b', E.speed).textContent = v < 10 ? 'Stroll' : v + ' mph'; $('i', E.speed).style.width = i * 100 + '%'; $('u', E.speed).style.left = i * 100 + '%'; E.speed.setAttribute('aria-valuenow', v); E.speed.setAttribute('aria-valuetext', v < 10 ? 'Stroll' : v + ' miles per hour'); }
  function slide(el, f) { let on = false; const mv = e => { const r = $('.track', el).getBoundingClientRect(); f(clamp((e.clientX - r.left) / r.width, 0, 1), clamp((r.bottom - e.clientY) / r.height, 0, 1)); }; el.addEventListener('pointerdown', e => { on = true; try { el.setPointerCapture(e.pointerId); } catch { } mv(e); }); el.addEventListener('pointermove', e => on && mv(e)); el.addEventListener('pointerup', () => on = false); el.addEventListener('pointercancel', () => on = false); addEventListener('covrelease', () => on = false); }
  slide(E.speed, u => { const v = u < .07 ? 4 : 15 + clamp((u - .1) / .9, 0, 1) * 45; T.mph = steps.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a); paintSpeed(); });
  E.speed.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); const i = steps.reduce((a, b, k) => Math.abs(b - T.mph) < Math.abs(steps[a] - T.mph) ? k : a, 0); T.mph = steps[clamp(i + d, 0, steps.length - 1)]; paintSpeed(); });
  // height (fly): logarithmic
  const altU = v => Math.log(v / 3) / Math.log(700 / 3); slide(E.alt, (x, u) => { T.altitude = 3 * (700 / 3) ** u; }); E.alt.addEventListener('keydown', e => { const d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); T.altitude *= 1.2 ** d; } });
  // thumb stick
  { let id = null; const k = $('i', E.stick), mv = e => { const r = E.stick.getBoundingClientRect(), R = r.width / 2 - 24; let x = (e.clientX - r.left - r.width / 2) / R, y = (e.clientY - r.top - r.height / 2) / R; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } k.style.transform = `translate(${x * R}px,${y * R}px)`; const c = v => Math.abs(v) < .08 ? 0 : v; T.input.jx = c(x); T.input.jy = -c(y); done(); }, end = () => { id = null; k.style.transform = ''; T.input.jx = T.input.jy = 0; };
    E.stick.addEventListener('pointerdown', e => { id = e.pointerId; try { E.stick.setPointerCapture(id); } catch { } mv(e); }); E.stick.addEventListener('pointermove', e => e.pointerId === id && mv(e)); const fin = e => { if (e.pointerId === id) end(); }; E.stick.addEventListener('pointerup', fin); E.stick.addEventListener('pointercancel', fin); E.stick.addEventListener('lostpointercapture', fin); addEventListener('covrelease', () => id != null && end()); }
  function paintMode() {
    const m = S.mode; $$('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === m)); show(E.drv, m === 'drive'); show(E.go, m === 'drive'); show(E.stick, m !== 'drive'); show(E.run, m === 'walk'); show(E.alt, m === 'fly'); T.input.run = false; E.run.setAttribute('aria-pressed', 'false'); paintGo(); hint();
  }
  function hint() { if (!hintOn) { show(E.hint, false); return; } E.hint.textContent = S.mode === 'drive' ? `Tap Go to drive down ${S.street || 'the street'}. Drag the view to look around.` : 'Push the pad to move. Drag the view to look around.'; show(E.hint, S.mode === 'drive'); }
  T.on('mode', paintMode);

  // junction signs: arrows bend the way the road does
  let wayKey = ''; function ways() {
    const c = S.mode === 'drive' ? S.choices : null; const key = c ? c.node + ':' + c.options.map(o => o.l).join() : ''; if (key !== wayKey) { wayKey = key; E.ahead.innerHTML = c ? c.options.map(o => { const a = clamp(o.turn, -2, 2), bent = Math.abs(a) > .3, ox = bent ? 21 - Math.sin(a) * 9 : 21, oy = bent ? 19 + Math.cos(a) * 6 : 34, L = bent ? 22 : 27, x = ox + Math.sin(a) * L, y = oy - Math.cos(a) * L, h = q => `${(x - Math.sin(a + q) * 10).toFixed(1)} ${(y + Math.cos(a + q) * 10).toFixed(1)}`, s = bent ? `M${ox.toFixed(1)} 38V${(oy + 4).toFixed(1)}Q${ox.toFixed(1)} ${oy.toFixed(1)} ${(ox + Math.sin(a) * 5).toFixed(1)} ${(oy - Math.cos(a) * 5).toFixed(1)}L${x.toFixed(1)} ${y.toFixed(1)}` : `M${(x - Math.sin(a) * 29).toFixed(1)} ${(y + Math.cos(a) * 29).toFixed(1)}L${x.toFixed(1)} ${y.toFixed(1)}`; return `<button class="way hit" data-lane="${o.l}">${svg(`<path d="${s}M${h(.62)} ${x.toFixed(1)} ${y.toFixed(1)} ${h(-.62)}"/>`, 42)}<span>${esc(nav.label(o.l >> 1))}</span></button>`; }).join('') : ''; }
    if (c && !E.hint.hidden) show(E.hint, false); if (c) for (const b of E.ahead.children) { const v = String(+b.dataset.lane === c.taken); if (b.getAttribute('aria-pressed') !== v) b.setAttribute('aria-pressed', v); }
  }
  E.ahead.addEventListener('click', e => { const b = e.target.closest('.way'); if (b) { T.choose(+b.dataset.lane); done(); } });

  // ------------------------------------------------------------ place cards when passing
  const seenAt = new Map(); let cardAt = -1e9; let cardT = 0, shown = null;
  function card(p, stay) { shown = p; $('h3', E.place).textContent = p.name; const b = $('p', E.place); b.textContent = p.blurb || kindName(p.kind); show(b, !!b.textContent); show(E.place, true); cardT = stay ? 16 : 10; cardAt = performance.now(); seenAt.set(p, performance.now()); }
  function passing() { if (app.game?.active) return; if (S.mode === 'fly' || E.veil.classList.contains('on')) return; if (performance.now() - cardAt < 25000) return; for (const p of sights) { if (!p.blurb || !(p.top || /museum|historic|monument|church|library|park|lake|beach|cemetery|dam|trail|forest|farm|golf|nature/.test(p.kind))) continue; const dx = p.x - S.x, dz = p.z - S.z, d = Math.hypot(dx, dz); if (d > 85 || (seenAt.has(p) && performance.now() - seenAt.get(p) < 240000)) continue; const ahead = (Math.sin(S.heading) * dx - Math.cos(S.heading) * dz) / (d || 1); if (ahead > .1 || d < 30) { card(p); break; } } }

  // ------------------------------------------------------------ search
  const words = s => T.norm(s).split(' ').filter(Boolean), addr = app.world?.addr || { st: [], a: [] }, AN = addr.n || 4;
  const streets = new Map(); for (let s = 0; s < nav.n; s++) { if (nav.nm[s] < 0 || nav.fl[s] & 32) continue; const n = nav.name(s); let r = streets.get(n); if (!r) streets.set(n, r = { name: n, segs: [], len: 0, ref: '', w: words(n), town: false }); r.segs.push(s); if (nav.fl[s] & 4) { r.town = true; r.len += nav.len[s]; } if (!r.ref) r.ref = nav.ref(s); }
  const stNorm = addr.st.map(s => words(s)), refs = new Map(); for (let s = 0; s < nav.n; s++) { for (const q of refList(nav.ref(s))) { const k = (q.us ? 'US ' : 'CT ') + q.n; let l = refs.get(k); if (!l) refs.set(k, l = []); l.push(s); } }
  function near(a, b) { if (Math.abs(a.length - b.length) > 1) return false; let i = 0, j = 0, e = 0; while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; } else { if (++e > 1) return false; if (a[i + 1] === b[j] && a[i] === b[j + 1]) { i += 2; j += 2; } else if (a.length > b.length) i++; else if (a.length < b.length) j++; else { i++; j++; } } } return e + (a.length - i) + (b.length - j) <= 1; }
  function score(q, w) { let t = 0, last = -1; for (let k = 0; k < q.length; k++) { let b = 0, at = -1; w.forEach((x, i) => { const s = x === q[k] ? 10 : x.startsWith(q[k]) ? 7 : q[k].length > 3 && (near(q[k], x) || near(q[k], x.slice(0, q[k].length))) ? 4 : q[k].length > 3 && x.includes(q[k]) ? 2 : 0; if (s > b) { b = s; at = i; } }); if (!b) { if (k > 0 && k === q.length - 1 && /^(rd|st|dr|ln|trl|ave|ct|cir|tpke|ext)$/.test(q[k])) { t -= 3; continue; } return 0; } t += b + (at > last ? 1 : 0) + (k === 0 && at === 0 ? 4 : 0); last = at; } return t / q.length - w.length * .1; }
  const mid = r => { let best = r.segs[0], b = -1; const s = r.segs.filter(q => nav.fl[q] & 4), L = s.length ? s : r.segs; let half = L.reduce((a, q) => a + nav.len[q], 0) / 2; for (const q of L) { if (half <= nav.len[q]) { best = q; b = half; break; } half -= nav.len[q]; } return nav.at(best, b < 0 ? nav.len[best] / 2 : b, {}); };
  function find(text) {
    let q = words(text.replace(/,.*$/, '').replace(/\bcoventry\b.*$/i, m => /^coventry (r|l)/i.test(m) ? m : '').trim() || text); const out = []; if (!q.length) return out;
    const rt = text.trim().match(/^(?:rt|rte|route|us|ct|sr|highway|hwy)?[\s.-]*(\d{1,3})$/i); if (rt) for (const [r, segs] of refs) if (r.replace(/^\D+/, '') === rt[1]) { const n = segs.filter(s => nav.fl[s] & 4), nm = [...new Set(n.map(s => nav.name(s)).filter(Boolean))]; if (n.length) out.push({ k: 'route', sc: 30, name: (r.startsWith('US') ? 'US Route ' : 'Route ') + rt[1], sub: nm.slice(0, 3).join(', '), segs: n }); }
    let num = null; if (/^\d+[a-z]?$/.test(q[0])) { num = q[0]; q = q.slice(1); }
    if (num) { const hits = []; const cand = q.length ? stNorm.map((w, i) => [i, score(q, w)]).filter(c => c[1] > 0) : null, sc = cand && new Map(cand), top = cand?.length ? Math.max(...cand.map(c => c[1])) : 0; let nearest = null, nd = 1e9;
      for (let i = 0; i < addr.a.length; i += AN) { const st = addr.a[i]; if (sc && !(sc.get(st) > top - 4)) continue; const no = String(addr.a[i + 1]).toLowerCase(), v = sc ? sc.get(st) : 0; if (no === num || (sc && no.replace(/\D+$/, '') === num)) hits.push({ i, sc: 20 + v }); else if (sc && sc.get(st) === top) { const d = Math.abs(parseInt(no) - parseInt(num)); if (d < nd) { nd = d; nearest = i; } } }
      if (!hits.length && nearest != null) hits.push({ i: nearest, sc: 12, near: true }); const D = i => Math.hypot(addr.a[i + 2] - S.x, addr.a[i + 3] - S.z); hits.sort((a, b) => b.sc - a.sc || D(a.i) - D(b.i)); const had = new Set();
      for (const h of hits) { const i = h.i, n = addr.a[i + 1] + ' ' + title(addr.st[addr.a[i]]); if (had.has(n)) continue; had.add(n); out.push({ k: 'address', sc: h.sc, name: n, sub: h.near ? 'Nearest number on that street' : miles(D(i)) + ' away', t: { x: addr.a[i + 2], z: addr.a[i + 3], front: AN >= 6 ? { x: addr.a[i + 4], z: addr.a[i + 5] } : null, street: addr.st[addr.a[i]], name: n } }); if (had.size > (sc ? 6 : 14)) break; } }
    if (q.length) for (const r of streets.values()) { const v = score(q, r.w); if (v > 0) out.push({ k: 'street', sc: v + (r.town ? 3 : -3) + (num ? -14 : 0), name: r.name, sub: (r.ref ? refName(r.ref) + ', ' : '') + (r.town ? miles(r.len) + ' in town' : 'Just over the town line'), r }); }
    if (q.length && !num || /[a-z]/i.test(text)) { const pq = num ? [num, ...q] : q; for (const p of [...sights, ...others]) { const v = score(pq, words(p.name)); if (v > 0) out.push({ k: 'place', sc: v + (p.top ? 5 : sights.includes(p) ? 2.5 : 0), name: p.name, sub: kindName(p.kind), t: spot(p) }); } }
    return out.sort((a, b) => b.sc - a.sc).slice(0, 24);
  }
  let results = []; const target = r => r.t || (() => { const segs = r.segs || r.r.segs, p = mid({ segs }); return { x: p.x, z: p.z, name: r.name, street: r.r ? r.name : '', face: false }; })();
  function paintResults() {
    const v = E.input.value.trim(); if (v) results = find(v); else results = [...sights].sort((a, b) => (b.top ? 1 : 0) - (a.top ? 1 : 0)).map(p => ({ k: 'place', name: p.name, sub: kindName(p.kind), t: spot(p) }));
    const item = (r, i) => `<button class="row" data-i="${i}" aria-expanded="false"><div>${esc(r.name)}${r.sub ? `<small>${esc(r.sub)}</small>` : ''}</div></button>`;
    E.res.innerHTML = v ? results.length ? results.map(item).join('') : `<p>Nothing in town matches “${esc(v)}”. Try a street name such as Silver Street.</p>` : (results.length ? '<h3>Places in town</h3>' + results.map(item).join('') : '<p>Type a street name, a house number and street, or a place.</p>'); E.res.scrollTop = 0; if (v && results.length) expand($('.row', E.res));
  }
  function expand(b) { $('.acts', E.res)?.remove(); $$('.row', E.res).forEach(r => r.setAttribute('aria-expanded', r === b)); if (!b) return; const d = document.createElement('div'); d.className = 'acts'; d.innerHTML = `<button class="btn main" data-go="1">${app.game?.active ? 'Be there now' : 'Go there now'}</button><button class="btn" data-go="2">${app.game?.active ? 'Mark it' : 'Drive there'}</button>`; b.after(d); }
  E.input.addEventListener('input', paintResults); E.input.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter' && results.length) { E.input.blur(); goHere(target(results[0])); } if (e.key === 'Escape') closePanels(); });
  E.res.addEventListener('click', e => { const g = e.target.closest('[data-go]'), b = e.target.closest('.row'); if (g) { const r = results[+g.parentNode.previousElementSibling.dataset.i], t = target(r); E.input.blur(); g.dataset.go === '1' ? goHere(t) : drive(t); } else if (b) expand(b); });

  // ------------------------------------------------------------ menu
  const seasons = [['summer', 'Summer'], ['fall', 'Fall'], ['winter', 'Winter']], skies = [['clear', 'Clear'], ['hazy', 'Hazy'], ['overcast', 'Gray'], ['mist', 'Mist'], ['fog', 'Fog'], ['rain', 'Rain'], ['snow', 'Snow']], quals = [['auto', 'Auto'], [0, 'Low'], [1, 'Medium'], [2, 'High']];
  const seg = (k, list) => `<div class="seg" data-k="${k}">${list.map(([v, n]) => `<button data-v="${v}" aria-pressed="${String(set[k]) === String(v)}">${n}</button>`).join('')}</div>`, sw = (k, n, s, on) => `<button class="switch" role="switch" data-k="${k}" aria-checked="${!!on}"><span>${n}<small>${s}</small></span><i></i></button>`;
  const share = () => nav.total ? nav.seenM / nav.total : 0, pct = f => f > 0 && f < .001 ? 'Under 0.1%' : (f * 100).toFixed(f > .1 ? 0 : 1) + '%';
  function paintMenu() {
    const list = (app.weathers || skies.map(s => s[0])), sk = skies.filter(s => list.includes(s[0])), play = !!app.game?.active; /* the sightseeing drives run by themselves along the road: not in the game */ E.menu.innerHTML = `${play ? '' : `
      <div class="set"><p>Streets driven <span>${pct(share())}</span></p><div class="meter"><i style="width:${share() * 100}%"></i></div><small style="color:var(--steel)">${(nav.seenM / 1609.34).toFixed(1)} of ${Math.round(nav.total / 1609.34)} miles</small></div>
      <button class="row" data-m="explore"><div>Drive every street<small>Keeps heading for the nearest street you have not seen</small></div></button>
      ${sights.length ? '<button class="row" data-m="tour"><div>Tour the landmarks<small>Drives from one to the next and stops at each</small></div></button>' : ''}`}
      <div class="set"><p>Time of day <span class="clk">${clock(set.hours)}</span></p><input type="range" min="5" max="22" step="0.25" value="${set.hours}" aria-label="Time of day"></div>
      <div class="set"><p>Season</p>${seg('season', seasons)}</div><div class="set"><p>Weather</p>${seg('weather', sk)}</div>
      <div class="set"><p>Look</p>${seg('look', LOOKS)}<small style="color:var(--steel)">New is film-like. Light is the same with less grass and detail, for older phones.</small></div>
      <div class="set"><p>Picture quality</p>${seg('quality', quals)}</div>
      <div class="set"><p>Slide your thumb up to</p>${seg('ud', [[0, 'Look down'], [1, 'Look up']])}</div><div class="set"><p>Slide your thumb right to</p>${seg('lr', [[0, 'Look left'], [1, 'Look right']])}</div>
      ${sw('blur', 'Motion blur', 'Fast driving and quick turns smear a little, like on film', set.blur !== false)}${sw('fps', 'Show speed', 'Frames per second and sharpness, to compare looks', !!set.fps)}${sw('sound', 'Sound', 'Wind, birds, tires and footsteps', audio.enabled)}${sw('otis', 'Otis', 'The Rottweiler joins you. The strongest bite', !!set.otis)}${sw('boomer', 'Boomer', 'The Plott Hound joins you. Shows animals and strangers on your map', !!set.boomer)}${play ? '' : sw('side', 'Driveways and parking lots', 'Offer them as turns while driving', T.sideRoads)}
      <button class="row" data-m="photo"><div>Hide the controls<small>Just the picture</small></div></button>${document.fullscreenEnabled || root.requestFullscreen ? '<button class="row" data-m="full"><div>Full screen</div></button>' : ''}
      <button class="row" data-m="about"><div>About this model<small>What is real, what is made up, and credits</small></div></button>${play ? '' : '<button class="row" data-m="reset"><div>Clear the streets I have driven</div></button>'}`; const r = $('input[type=range]', E.menu); r.style.setProperty('--p', (set.hours - 5) / 17 * 100 + '%');
  }
  const apply = { hours: v => app.setTime?.(v), season: v => app.setSeason?.(v), weather: v => app.setWeather?.(v), quality: v => app.setQuality?.(v), look: v => app.setLook?.(+v), ud: v => T.look.sy = +v ? -1 : 1, lr: v => T.look.sx = +v ? -1 : 1 }, store = () => writeStore({ set }); if (app.blur) app.blur.on = set.blur !== false; apply.ud(set.ud); apply.lr(set.lr); // which way the view goes when a thumb slides over the picture
  E.menu.addEventListener('input', e => { if (e.target.type !== 'range') return; const v = +e.target.value; set.hours = v; audio.env.hours = v; e.target.style.setProperty('--p', (v - 5) / 17 * 100 + '%'); $('.clk', E.menu).textContent = clock(v); apply.hours(v); });
  E.menu.addEventListener('change', store);
  E.menu.addEventListener('click', e => {
    const b = e.target.closest('.seg button'), s = e.target.closest('.switch'), m = e.target.closest('[data-m]')?.dataset.m;
    if (b) { const k = b.parentNode.dataset.k; let v = b.dataset.v; if (k === 'quality' && v !== 'auto') v = +v; set[k] = v; audio.env[k] = v; $$('button', b.parentNode).forEach(q => q.setAttribute('aria-pressed', q === b)); apply[k](v); store(); }
    else if (s) { const on = s.getAttribute('aria-checked') !== 'true'; let v = on; if (s.dataset.k === 'sound') { if (on) v = audio.on(); else audio.off(); } else if (s.dataset.k === 'fps') { set.fps = on; spd.hidden = !on; store(); } else if (s.dataset.k === 'blur') { set.blur = on; if (app.blur) app.blur.on = on; store(); } else if (s.dataset.k === 'otis' || s.dataset.k === 'boomer') { set[s.dataset.k] = on; setPack(set); store(); } else { T.sideRoads = on; set.side = on; store(); } s.setAttribute('aria-checked', v); }
    else if (m === 'explore') { closePanels(); T.explore(); done(); } else if (m === 'tour') { closePanels(); T.tour(tourStops.map(spot)); done(); } else if (m === 'photo') { closePanels(); photo(true); } else if (m === 'about') open('about');
    else if (m === 'full') { closePanels(); const d = document; try { const p = d.fullscreenElement ? d.exitFullscreen() : d.documentElement.requestFullscreen({ navigationUI: 'hide' }); p?.catch?.(() => toast('Full screen is not available here.')); } catch { toast('Full screen is not available here.'); } }
    else if (m === 'reset') { const r = e.target.closest('.row'); if (r.dataset.sure) { T.resetExplored(); paintMenu(); toast('Cleared. The map starts fresh.'); } else { r.dataset.sure = 1; r.innerHTML = '<div>Tap again to clear them<small>This cannot be undone</small></div>'; } }
  });
  $('.prose').innerHTML = `<p>A model of Coventry, Connecticut at full size, built from public survey data. You can travel every public street in town.</p>
    <h3>Measured</h3><p>The shape of the land, the height and position of the trees, and the outline, height and roof shape of the buildings come from the state’s 2023 laser survey, flown in early spring. Roads, paths, water and names come from OpenStreetMap. House numbers come from public address records.</p>
    <h3>Made up</h3><p>Nobody photographed the houses for this. Siding, colors, windows, doors, plantings and the lettering on most signs are generated to suit each building’s size and likely age, so your own house will have the right shape in the right spot but probably not the right paint. A few landmarks are modeled by hand. Leaves and snow are simulated. Nothing here uses residents’ names.</p>
    <h3>Survive</h3><p>The game is fiction set in this town. Every room, item and person in it is invented, including what is inside each building.</p>
    <h3>Credits</h3><p>Roads and places © OpenStreetMap contributors, available under the Open Database License. Building and place data from the Overture Maps Foundation. Connecticut statewide lidar 2023 from the CT GIS Office and NOAA. Elevation data from the U.S. Geological Survey. Addresses from the National Address Database, U.S. Department of Transportation. Contains modified Copernicus Sentinel data. Built with three.js and ez-tree (MIT License). Lettering in Overpass (SIL Open Font License).</p>
    <p>For looking around, not for navigation or property lines.</p>`;
  const panels = $$('.panel'), open = n => { panels.forEach(p => p.classList.toggle('off', p.dataset.p !== n)); if (n === 'menu') paintMenu(); if (n === 'search') { E.input.value = ''; paintResults(); E.input.focus({ preventScroll: true }); } }, closePanels = () => { panels.forEach(p => p.classList.add('off')); E.input.blur(); };
  let photoT = 0; function photo(v) { root.classList.toggle('photo', v); show(E.back, v); E.back.classList.remove('dim'); clearTimeout(photoT); if (v) photoT = setTimeout(() => E.back.classList.add('dim'), 2500); }
  T.on('touch', () => { if (!E.back.hidden) photo(true); if (hintOn && S.mode === 'drive' && ++looks > 2) done(); }); let looks = 0;

  // ------------------------------------------------------------ map
  const view = { x: 0, z: 0, s: .06 }, mc = E.big.getContext('2d'), mm = E.mini.getContext('2d'); let mapOpen = false, dirty = true, sel = null, follow = false, picked = null; map.onReady(() => dirty = true);
  const fitScale = () => { const t = map.town, w = E.big.clientWidth || innerWidth, h = E.big.clientHeight || innerHeight; let x0 = -7170, x1 = 7150, z0 = -6780, z1 = 6590; if (t) { x0 = z0 = 1e9; x1 = z1 = -1e9; for (let i = 0; i < t.length; i += 2) { x0 = Math.min(x0, t[i]); x1 = Math.max(x1, t[i]); z0 = Math.min(z0, t[i + 1]); z1 = Math.max(z1, t[i + 1]); } } return { x: (x0 + x1) / 2, z: (z0 + z1) / 2, s: Math.min(w / (x1 - x0), h / (z1 - z0)) * .95 }; };
  let beat = 0; const gm = () => { const a = app.game?.active && app.game.areas(); return a ? { over: app.game.trail, game: a, gkey: 'g' + a.map(q => q.c + (q.r / 40 | 0)).join() } : {}; };
  { const L = () => { root.classList.toggle('newlook', app.look > 0); root.classList.toggle('lightlook', app.look === 2); if (set.look !== app.look) { set.look = app.look; } }; app.on?.('look', L); L(); }
  const spd = document.createElement('div'); spd.className = 'spdo'; spd.hidden = !set.fps; root.append(spd); setInterval(() => { if (!spd.hidden) spd.textContent = `${Math.round(app.fps)} fps, sharpness ${Math.round(app.sharp * 100)}%, ${(LOOKS[app.look] || LOOKS[0])[1]}`; }, 500);
  let anim = null; const fly = (to, d = .35) => { anim = matchMedia('(prefers-reduced-motion: reduce)').matches ? null : { f: { ...view }, to, t: 0, d }; if (!anim) Object.assign(view, to); dirty = true; };
  function openMap() { mapOpen = true; root.classList.add('maps'); closePanels(); E.map.classList.remove('off'); Object.assign(view, { x: S.x, z: S.z, s: Math.max(.16, fitScale().s * 2.6) }); pick(null); anim = null; dirty = true; const f = share() > .0005 ? share() : 0; if (app.game?.active) { const q = app.game.note(); $('.stat p').textContent = q[0]; $('.stat small').textContent = q[1]; return; } $('.stat p').textContent = f ? `${pct(f)} of streets driven` : 'No streets driven yet'; $('.stat small').textContent = f ? `${(nav.seenM / 1609.34).toFixed(1)} of ${Math.round(nav.total / 1609.34)} miles, shown in green` : 'Tap any street to go there'; }
  function marks(c, w, h, dpr, v, small) { const L = app.game?.marks?.(); if (!L) return; if (!small) { paint(c, w, h, dpr, v, performance.now() / 1000, L, picked?.mark && L.find(m => m.t === picked.mark.t && Math.hypot(m.x - picked.mark.x, m.z - picked.mark.z) < 60)); return; } c.setTransform(dpr, 0, 0, dpr, 0, 0); for (const m of L) { let x = w / 2 + (m.x - v.x) * v.s, y = h / 2 + (m.z - v.z) * v.s; if (m.cone) { const q = m.cone; c.beginPath(); c.moveTo(x, y); c.arc(x, y, q.r * v.s, q.a - q.w - 1.5708, q.a + q.w - 1.5708); c.closePath(); c.globalAlpha = .4; c.fillStyle = m.c; c.fill(); c.globalAlpha = 1; } const p = small ? 7 : 16; if (m.small && (x < 0 || y < 0 || x > w || y > h) || small && m.far && (x < p || y < p || x > w - p || y > h - p)) continue; x = clamp(x, p, w - p); y = clamp(y, p, h - p); const r = small ? 5 : 9; c.beginPath(); c.arc(x, y, r, 0, 6.3); c.fillStyle = m.c; c.fill(); c.lineWidth = 2; c.strokeStyle = '#fff'; c.stroke(); if (!small) { c.font = '700 14px Overpass,Roboto,sans-serif'; c.textAlign = x > w - 120 ? 'right' : 'left'; c.textBaseline = 'middle'; const tx = x + (x > w - 120 ? -14 : 14); c.lineWidth = 4; c.lineJoin = 'round'; c.strokeText(m.t, tx, y + 1); c.fillStyle = '#1b1d1e'; c.fillText(m.t, tx, y + 1); } } }
  // ------------------------------------------------------------ Survive mode: loaded the first time it is asked for
  const SC = $('.svcard'); let svSave = null, AC = null, svAs = '';
  const appCard = async () => AC ||= (await import('./appcard.js')).default(app, { card: $('.apcard'), pill: $('.apgo'), toast, back: () => surviveCard() }); if (window.__app2) appCard().catch(e => console.warn('app card', e));
  async function surviveCard() {
    closePanels(); closeMap(); T.go(false); if (!document.querySelector('link[data-sv]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = base + 'css/game.css'; l.dataset.sv = 1; document.head.append(l); }
    show(SC, true); SC.innerHTML = '<h2>Zombie Apocalypse</h2><p class="ed">Coventry, CT edition</p><p>Getting the town ready.</p><div class="meter"><i style="width:5%"></i></div>';
    try { if (!app.game) { const m = await import('./game/game.js'); app.game = await m.default(app, f => { const i = $('.meter i', SC); if (i) i.style.width = f * 90 + '%'; }); } svSave = await app.game.loadSave(); } catch (e) { console.error('game', e); SC.innerHTML = '<h2>Zombie Apocalypse</h2><p class="ed">Coventry, CT edition</p><p>The game could not load. Check your connection and try again.</p><button class="sb main" data-s="no">Close</button>'; return; }
    if (room) { const code = room; room = ''; return versusCard(code); }
    const here = S.street ? esc(S.street) : 'here', F = k => new URL(`../tex/game/f_${k}.webp`, import.meta.url).href, her = svSave?.as === 'rae', nm = svSave ? esc(her ? svSave.rae?.name || 'Rae' : svSave.kname || 'Ken') : ''; svAs ||= her ? 'rae' : 'ken';
    SC.innerHTML = `<h2>Zombie Apocalypse</h2><p class="ed">Coventry, CT edition</p><p>Somebody made this thing in a lab, right here in Connecticut, and now they live next door. The army walled off the lake, Main Street and Brenda Lane with you inside, and eight clans are fighting over the only cure. You have log walls, a gun locker, ${sizeWord()} dogs and a very bad idea.</p>${cutNote() ? `<p class="cut">${esc(cutNote())} It uses a lighter picture now.</p>` : ''}${svSave ? `<button class="sb main" data-s="go">Continue as ${nm}, day ${+svSave.day || 1}</button><h3>Start over</h3>` : ''}<h3>Who are you?</h3><div class="two">${[['ken', 'Ken', `Log walls, ${sizeWord()} dogs`], ['rae', 'Rae', 'Tow truck, hits hard']].map(([k, n, d]) => `<button data-who="${k}" aria-pressed="${svAs === k}"><img src="${F(k)}" alt=""><b>${n}</b><small>${d}</small></button>`).join('')}</div><p class="ed2">The other one becomes your partner. You can switch later in the You tab.</p><h3>Where do you start?</h3><button class="sb${svSave ? '' : ' main'}" data-s="brenda">Brenda Lane</button><button class="sb" data-s="village">Main Street, the village</button><button class="sb" data-s="here">Right here, ${here}</button><button class="sb" data-s="vs">Play with a friend</button><button class="sb" data-s="move">Move a saved game</button><button class="sb" data-s="no">Not now</button>`;
  }
  // a link with a room code opens the card where you join
  let room = (new URLSearchParams(location.search).get('room') || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4), LB = null; async function versusCard(code = '') { try { const m = await import('./game/versus.js'); LB?.off(); LB = m.lobby(app, SC, { save: svSave, code, back: () => { LB = null; surviveCard(); } }); } catch (e) { console.error('versus', e); toast('The match screen could not load. Try again.'); } }
  if (room) app.on?.('ready', () => surviveCard());
  let back = ''; try { back = sessionStorage.getItem('coventry3d.back') || ''; sessionStorage.removeItem('coventry3d.back'); } catch { /* no storage */ } if (back && !room) app.on?.('ready', async () => { await surviveCard(); if (svSave) SC.querySelector('[data-s=go]')?.click(); }); // the graphics chip had let go: straight back to where he was
  SC.addEventListener('click', async e => { const w = e.target.closest('[data-who]'); if (w) { svAs = w.dataset.who; for (const q of SC.querySelectorAll('[data-who]')) q.setAttribute('aria-pressed', q === w); return; } const b = e.target.closest('[data-s]'); if (!b) return; const k = b.dataset.s; if (k === 'vs') { versusCard(); return; } if (k === 'no') { show(SC, false); return; } if (k === 'move') { show(SC, false); (await appCard()).open('move'); return; } if (k !== 'go' && svSave && !b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Tap again to erase day ' + (+svSave.day || 1); return; }
    show(SC, false); const at = { brenda: { x: 3066, z: -835, h: 1.9 }, village: { x: 3010, z: 1010, h: -1.24 }, here: { x: S.x, z: S.z, h: S.heading } }[k]; try { await app.game.start(k === 'go' ? { save: svSave } : { at, as: svAs }); } catch (x) { console.error('start', x); toast('The game could not start. Try again.'); } });
  function closeMap() { mapOpen = false; root.classList.remove('maps'); E.map.classList.add('off'); }
  function pick(p) { // {name,sub,t,segs}
    picked = p; sel = p?.segs ? new Set(p.segs) : null; show(E.card, !!p); dirty = true; if (p) E.card.innerHTML = `<h3>${esc(p.name)}</h3><p>${esc(p.sub)}</p><div class="acts"><button class="btn main" data-go="1">${app.game?.active ? 'Be there now' : 'Go here'}</button><button class="btn" data-go="2">${app.game?.active ? 'Mark it' : 'Drive there'}</button></div><button class="x" data-a="unpick" aria-label="Close">${svg('x')}</button>`;
  }
  E.card.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b && picked) b.dataset.go === '1' ? goHere(picked.t) : drive(picked.t); });
  const toWorld = (x, y) => ({ x: view.x + (x - E.big.clientWidth / 2) / view.s, z: view.z + (y - E.big.clientHeight / 2) / view.s });
  function tapMap(x, y) {
    const m = app.game?.active && hit(x, y); if (m) { pick({ name: m.t, sub: app.game.about(m), mark: m, t: { x: m.x, z: m.z, name: m.t, mark: m } }); return; }
    const p = toWorld(x, y), R = 24 / view.s; let best = null, bd = 26 / view.s; if (view.s > .08) for (const q of sights) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < bd) { bd = d; best = q; } } if (best) { pick({ name: best.name, sub: best.blurb || kindName(best.kind), t: spot(best) }); return; }
    const n = nav.nearest(p.x, p.z, Math.max(R, 12), s => nav.nm[s] >= 0 && nav.open(s, true)) || nav.nearest(p.x, p.z, Math.max(R, 12), s => nav.open(s, true)); if (!n) { pick(app.game?.active && T.wet(p.x, p.z) < .3 ? { name: 'This spot', sub: 'Off the road', t: { ...p, name: 'This spot' } } : null); return; } const nm = nav.name(n.s), r = nm && streets.get(nm);
    if (r) { const st = r.segs.filter(s => nav.street[s]), L = st.reduce((a, s) => a + nav.len[s], 0), dn = st.reduce((a, s) => a + (1 - nav.unseen(s)) * nav.len[s], 0); pick({ name: nm, sub: (r.ref ? refName(r.ref) + '. ' : '') + (L ? `${miles(L)} in town, ${dn > .995 * L ? 'all driven' : dn ? pct(dn / L).toLowerCase() + ' driven' : 'not driven yet'}` : 'Just over the town line'), segs: r.segs, t: { x: n.x, z: n.z, street: nm, name: nm, face: false } }); } else pick({ name: nav.label(n.s), sub: 'No street name on record', segs: [n.s], t: { x: n.x, z: n.z, name: nav.label(n.s), face: false } });
  }
  { const P = new Map(); let moved = 0, pin = 0, last = null, vel = null; const loc = e => { const r = E.big.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }, zoomAt = (x, y, k) => { const a = toWorld(x, y); view.s = clamp(view.s * k, fitScale().s * .7, 9); const b = toWorld(x, y); view.x = clamp(view.x + a.x - b.x, -8200, 8200); view.z = clamp(view.z + a.z - b.z, -7700, 7700); dirty = true; };
    E.big.addEventListener('pointerdown', e => { try { E.big.setPointerCapture(e.pointerId); } catch { } if (e.isPrimary && e.pointerType === 'touch') P.clear(); P.set(e.pointerId, loc(e)); if (P.size === 1) moved = 0; else moved = 99; pin = 0; last = null; anim = null; });
    E.big.addEventListener('pointermove', e => { const q = P.get(e.pointerId); if (!q) return; const p = loc(e), dx = p.x - q.x, dy = p.y - q.y; P.set(e.pointerId, p); moved += Math.hypot(dx, dy); if (P.size === 1) { if (moved > 6) { view.x = clamp(view.x - dx / view.s, -8200, 8200); view.z = clamp(view.z - dy / view.s, -7700, 7700); dirty = true; } } else if (P.size === 2) { const [a, b] = [...P.values()], d = Math.hypot(a.x - b.x, a.y - b.y), c = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; if (pin) { view.x -= (c.x - last.x) / view.s; view.z -= (c.y - last.y) / view.s; zoomAt(c.x, c.y, d / pin); } pin = d; last = c; } });
    let tapT = 0, tapP = null; const up = e => { const p = P.get(e.pointerId); P.delete(e.pointerId); pin = 0; if (e.type === 'pointerup' && p && moved < 7) { const now = performance.now(); if (tapP && now - tapT < 300 && Math.hypot(tapP.x - p.x, tapP.y - p.y) < 30) { const a = toWorld(p.x, p.y), s = Math.min(9, view.s * 2.2); fly({ x: a.x + (view.x - a.x) * view.s / s, z: a.z + (view.z - a.z) * view.s / s, s }, .22); tapP = null; } else { tapT = now; tapP = p; tapMap(p.x, p.y); } } }; E.big.addEventListener('pointerup', up); E.big.addEventListener('pointercancel', up); addEventListener('covrelease', () => { P.clear(); pin = 0; });
    E.big.addEventListener('wheel', e => { e.preventDefault(); const p = loc(e); zoomAt(p.x, p.y, Math.exp(-e.deltaY * .0016)); }, { passive: false }); }
  const size = (cv, dpr) => { const w = cv.clientWidth, h = cv.clientHeight, W = Math.round(w * dpr), H = Math.round(h * dpr); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; dirty = true; } return [w, h]; };
  addEventListener('resize', () => dirty = true);

  // ------------------------------------------------------------ taps
  // Chrome drops the click of a tap that follows a flick, so finger taps are taken from pointerup and the late native click is swallowed.
  { let b0 = null, x = 0, y = 0, id = -1, last = null, at = -1e9; const over = e => e.pointerType !== 'mouse' && e.target.closest?.('button:not(.go)');
    root.addEventListener('pointerdown', e => { b0 = over(e); x = e.clientX; y = e.clientY; id = e.pointerId; }, true); root.addEventListener('pointercancel', e => { if (e.pointerId === id) b0 = null; }, true);
    root.addEventListener('pointerup', e => { const b = b0; if (e.pointerId !== id) return; b0 = null; if (!b || !b.isConnected || Math.hypot(e.clientX - x, e.clientY - y) > 14) return; last = b; at = e.timeStamp; b.click(); }, true);
    root.addEventListener('click', e => { if (e.isTrusted && e.detail > 0 && last && e.timeStamp - at < 900 && Math.hypot(e.clientX - x, e.clientY - y) < 20) { e.stopPropagation(); e.preventDefault(); last = null; } }, true); }
  root.addEventListener('click', e => { const m = e.target.closest('[data-mode]'); if (m && !app.game?.active) { T.setMode(m.dataset.mode); return; } const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
    if (a === 'survive') surviveCard(); else if (a === 'app') { closePanels(); closeMap(); T.go(false); appCard().then(c => c.open('app')); } else if (a === 'map') openMap(); else if (a === 'closemap') closeMap(); else if (a === 'search' || a === 'menu') open(a); else if (a === 'close') closePanels(); else if (a === 'uturn') T.uturn(); else if (a === 'skip') T.skip(); else if (a === 'cancel') { T.cancel(); T.go(false); } else if (a === 'closeplace') show(E.place, false); else if (a === 'photo') photo(false); else if (a === 'unpick') pick(null);
    else if (a === 'run') { T.input.run = !T.input.run; E.run.setAttribute('aria-pressed', T.input.run); } else if (a === 'locate') fly({ x: S.x, z: S.z, s: Math.max(view.s, .5) }); else if (a === 'fit') fly(fitScale()); });
  addEventListener('keydown', e => { if (e.target.matches?.('input') || e.metaKey || e.ctrlKey || e.altKey) return; if (e.key === 'Escape') { if (!E.back.hidden) photo(false); else if (panels.some(p => !p.classList.contains('off'))) closePanels(); else closeMap(); } else if (e.key === 'm') mapOpen ? closeMap() : openMap(); else if (e.key === '/') { e.preventDefault(); open('search'); } else if (e.key === 'h') photo(E.back.hidden); else if ('123'.includes(e.key) && !app.game?.active) T.setMode(['drive', 'walk', 'fly'][e.key - 1]); });

  // ------------------------------------------------------------ refresh (called after travel moves the camera)
  let slow = 9, mid1 = 9, mrev = -1;
  function update(dt) {
    slow += dt; mid1 += dt; ways(); audio.update(dt);
    if (mid1 > .1) { mid1 = 0;
      const fly = S.mode === 'fly', nm = S.street || 'Off the road'; txt(E.name, fly && S.roadDist > 60 ? 'Above Coventry' : nm); const r = fly ? '' : S.ref; show(E.shield, !!r); if (r && E.shield._t !== r) { E.shield._t = r; E.shield.innerHTML = refList(r).map(q => `<span class="shield${q.us ? ' us' : ''}">${q.n}</span>`).join(''); }
      const c = S.cross, k = c ? c.dead ? `${c.dead}<span> in ${miles(c.dist)}</span>` : `${esc(c.name)}<span> in ${miles(c.dist)}</span>` : ''; if (E.next._t !== k) { E.next._t = k; E.next.innerHTML = k; } show(E.next, !!k && S.mode === 'drive');
      const p = S.plan; show(E.trip, !!p); if (p) { const sub = p.kind === 'explore' ? `${pct(share())} of streets driven` : p.kind === 'pause' ? 'Next stop in a moment' : S.eta > 0 ? miles(S.eta) + ' to go' : ''; const k2 = `<b>${esc(p.kind === 'explore' ? 'Every street' : p.name)}</b><span>${p.stops ? `Stop ${p.at + 1} of ${p.stops}, ` : ''}${p.stops ? sub.charAt(0).toLowerCase() + sub.slice(1) : sub}</span>`; const el = $('p', E.trip); if (el._t !== k2) { el._t = k2; el.innerHTML = k2; } show($('[data-a=skip]', E.trip), p.kind === 'route' || p.kind === 'tour'); }
      if (S.mode === 'fly') { txt($('b', E.alt), Math.round(T.altitude * 3.281) + ' ft'); const u = clamp(altU(T.altitude), 0, 1) * 100; $('i', E.alt).style.height = u + '%'; $('u', E.alt).style.bottom = u + '%'; E.alt.setAttribute('aria-valuenow', Math.round(T.altitude)); }
      if (cardT > 0 && (cardT -= .1) <= 0) show(E.place, false); if (hintOn && E.hint._s !== S.street) { E.hint._s = S.street; hint(); }
    }
    if (slow > .25 && !mapOpen && !root.classList.contains('photo')) { slow = 0; passing(); const dpr = Math.min(2, devicePixelRatio || 1), [w, h] = size(E.mini, dpr); if (w) { const s = S.mode === 'fly' ? clamp(26 / Math.max(T.altitude, 60), .035, .3) : S.speed > 14 ? .13 : .2; view.ms = view.ms ? view.ms + (s - view.ms) * .3 : s; map.mini(mm, w, h, dpr, { x: S.x, z: S.z, s: view.ms }, { ...gm(), route: T.routeLanes(), you: { x: S.x, z: S.z, h: S.heading } }); marks(mm, w, h, dpr, { x: S.x, z: S.z, s: view.ms }, true); } }
    if (mapOpen) { if (anim) { anim.t += dt / anim.d; const t = Math.min(1, anim.t), e = 1 - (1 - t) ** 3, L = Math.log(anim.f.s) + (Math.log(anim.to.s) - Math.log(anim.f.s)) * e; view.s = Math.exp(L); view.x = anim.f.x + (anim.to.x - anim.f.x) * e; view.z = anim.f.z + (anim.to.z - anim.f.z) * e; dirty = true; if (t >= 1) anim = null; } if (nav.rev !== mrev || S.moving) { mrev = nav.rev; dirty = true; }
      if (app.game?.active && (beat += dt) > .07) { beat = 0; dirty = true; } const dpr = Math.min(2.5, devicePixelRatio || 1), [w, h] = size(E.big, dpr); if (dirty) { dirty = map.big(mc, w, h, dpr, view, { ...gm(), sel, selKey: picked?.name, route: T.routeLanes(), places: sights, you: { x: S.x, z: S.z, h: S.heading } }); marks(mc, w, h, dpr, view, false); } }
  }
  paintSpeed(); paintMode(); if (set.side) T.sideRoads = true; const st = readStore().set, qp = new URLSearchParams(location.search); if (st) for (const [k, u] of [['season', 'season'], ['weather', 'weather'], ['hours', 't'], ['quality', 'q']]) if (k in st && !qp.has(u)) apply[k](st[k]);
  for (const k of ['season', 'weather']) app.on?.(k, v => { if (typeof v !== 'string' || set[k] === v) return; set[k] = v; audio.env[k] = v; $$(`.seg[data-k=${k}] button`, E.menu).forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v)); });
  const ui = { update, survive: () => surviveCard(), open, openMap, closeMap, closePanels, find, toast, jump, map, audio, view, settings: set, pick, get mapOpen() { return mapOpen; } }; return ui;
}
