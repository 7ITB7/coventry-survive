// The card for installing the game, storing the town on the phone, and carrying a saved game over. The install half only exists on the public page
// (window.__app2, see boot.js there); moving a saved game works everywhere.
import { pack, unpack } from './savecode.js';
const KEY = 'coventry3d.survive', ua = navigator.userAgent, IOS = /iPhone|iPad|iPod/.test(ua) || /Macintosh/.test(ua) && navigator.maxTouchPoints > 1, DROID = /Android/.test(ua);
const mb = n => Math.max(1, Math.round(n / 1e6)) + ' MB', wait = ms => new Promise(r => setTimeout(r, ms));
const share = '<svg viewBox="0 0 24 24" style="display:inline-block;width:20px;height:20px;vertical-align:-3px"><path d="M12 3v12M8 6.500 12 2.500l4 4M7 10H5v11h14V10h-2"/></svg>';
export default function createAppCard(app, { card, toast, pill, back }) {
  const A = window.__app2 || null; let view = null, table = null, busy = null, left = null, code = '', say = '', found = null;
  const read = () => { try { const G = JSON.parse(localStorage.getItem(KEY)); return G?.v === 1 ? G : null; } catch { return null; } };
  const put = G => { G.at = Date.now(); if (app.game?.putSave) app.game.putSave(G); else localStorage.setItem(KEY, JSON.stringify(G)); };

  // ------------------------------------------------------------ the town on this phone
  async function getTable() {
    if (table || !A?.ready) return table; const reg = await A.ready, w = reg && (reg.active || (await Promise.race([navigator.serviceWorker.ready, wait(15000)]))?.active); if (!w) return null;
    table = await new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = e => r(e.data); w.postMessage('table', [c.port2]); setTimeout(() => r(null), 5000); }); return table;
  }
  const key = p => table.S + p + '?h=' + table.F[p][0];
  async function missing() { if (!await getTable()) return null; const c = await caches.open(table.C), have = new Set((await c.keys()).map(r => r.url)), L = Object.keys(table.F).filter(p => !have.has(key(p))); left = L.reduce((a, p) => a + table.F[p][1], 0); return L; }
  const total = () => Object.values(table.F).reduce((a, f) => a + f[1], 0);
  async function sum(b) { return [...new Uint8Array(await crypto.subtle.digest('SHA-256', b)).slice(0, 8)].map(x => x.toString(16).padStart(2, '0')).join(''); }
  async function download() {
    if (busy) return; const me = busy = { stop: false }; let lock = null; say = ''; try {
      navigator.storage?.persist?.().catch(() => { }); lock = await navigator.wakeLock?.request('screen').catch(() => null); const L = await missing(); if (!L) throw Error('start'); const est = await navigator.storage?.estimate?.().catch(() => null); if (est?.quota && est.quota - est.usage < left * 1.05) throw Error('room');
      const c = await caches.open(table.C); paint(); let bad = 0; const one = async p => { for (let k = 0; ; k++) { if (me.stop) return; try { const r = await fetch(k ? key(p) : table.S + p, { cache: k ? 'reload' : 'default' }); if (!r.ok) throw Error(r.status); const b = await r.arrayBuffer(); if (await sum(b) !== table.F[p][0]) throw Error('old copy'); await c.put(key(p), new Response(b, { headers: { 'content-type': r.headers.get('content-type') || 'application/octet-stream' } })); left -= table.F[p][1]; bar(); return; } catch (e) { if (e.name === 'QuotaExceededError') throw Error('room'); if (k > 3) { bad++; me.stop = true; return; } await wait(700 * 2 ** k); } } };
      await Promise.all([0, 1, 2, 3].map(async () => { while (L.length && !me.stop) await one(L.shift()); })); const rest = await missing(); if (!rest.length) { await c.put(table.S + '__full', new Response('1')); toast('The whole town is on this phone now.'); } else if (bad) throw Error('net');
    } catch (e) { say = e.message === 'room' ? 'There is not enough free space on this phone.' : 'The download stopped. Check your connection and tap Continue. What you have so far is kept.'; } finally { lock?.release?.().catch(() => { }); busy = null; paint(); mark(); }
  }
  function bar() { const i = card.querySelector('.meter i'), t = card.querySelector('.dl'); if (i && table) i.style.width = 100 * (1 - left / total()) + '%'; if (t) t.textContent = `${mb(total() - left)} of ${mb(total())}. Keep the game open until it is done.`; }

  // ------------------------------------------------------------ the card
  const steps = () => IOS ? `<ol><li>Open this page in Safari and tap Share ${share}. It may be behind the three dots.</li><li>Scroll down and tap <b>Add to Home Screen</b>.</li><li>Tap <b>Add</b>, then open Zombie CT from your Home Screen.</li></ol><p>The app keeps its own saved game and its own copy of the town.${read() ? ' Tap Move a saved game below to bring yours along.' : ''}</p>`
    : A.prompt ? '<button class="sb main" data-p="install">Install</button>' : DROID ? '<ol><li>Open this page in Chrome and tap the three dots.</li><li>Tap <b>Add to Home screen</b> or <b>Install app</b>.</li><li>Tap <b>Install</b>.</li></ol>' : '<p>Open this page on your phone to install it there. In Chrome or Edge on a computer, use the install button in the address bar.</p>';
  function paint() {
    if (!view) return; const x = '<button class="sb" data-p="close">Close</button>'; if (view === 'move') {
      const G = read(); card.innerHTML = `<h2>Move a saved game</h2>${code ? `<p>This is your game, day ${+G?.day || 1}. Copy the code, then paste it on this same screen in the app or on the other phone.</p><textarea class="code" readonly rows="3" aria-label="Your saved game code">${code}</textarea><button class="sb main" data-p="copy">Copy my game</button>` : '<p>There is no saved game here yet. Copy the code where you played before, then paste it below.</p>'}<h3>Bring a game here</h3><textarea class="code in" rows="3" placeholder="Paste the code here" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Paste a saved game code"></textarea><p class="say" role="status"></p><button class="sb" data-p="paste">Use this code</button>${x}`; return;
    }
    const full = left === 0; card.innerHTML = `<h2>Zombie Apocalypse on your phone</h2>${A.waiting ? '<p>A new version is ready.</p><button class="sb main" data-p="update">Update now</button>' : ''}${A.alone ? '' : A.installed ? '<p>Installed. Open Zombie CT from your home screen.</p>' : steps()}`
      + (IOS && !A.alone ? '' : `<h3>Play without internet</h3>${full && !busy ? '<p>The whole town is on this phone.</p>' : `<p class="dl">${table ? (busy ? '' : `The town is ${mb(total())}${left < total() * .97 ? `, and ${mb(left)} of it is still missing` : ''}. Use Wi-Fi if you can.`) : 'Checking what is on this phone.'}</p><div class="meter"${busy || table && left < total() * .97 ? '' : ' hidden'}><i></i></div>${say ? `<p class="say">${say}</p>` : ''}${busy ? '<button class="sb" data-p="stop">Pause</button>' : `<button class="sb${A.alone ? ' main' : ''}" data-p="get"${table ? '' : ' disabled'}>${table && left < total() * .97 ? 'Continue the download' : 'Download the town'}</button>`}`}`) + `<button class="sb" data-p="move">Move a saved game</button>${x}`; if (busy || left != null) { const i = card.querySelector('.meter i'); if (i && table) i.style.width = 100 * (1 - left / total()) + '%'; } if (busy) bar();
  }
  async function open(v = 'app') { view = v; say = ''; found = null; code = ''; if (v === 'move') { const G = read() || await app.game?.loadSave?.(); if (G) try { code = await pack(G); } catch (e) { console.warn('code', e); } } paint(); card.hidden = false; card.scrollTop = 0; if (v === 'app' && !busy) { await missing().catch(() => null); if (view === 'app') paint(); } }
  const close = () => { view = null; card.hidden = true; };
  card.addEventListener('click', async e => {
    const b = e.target.closest('[data-p]'); if (!b) return; const k = b.dataset.p, msg = s => { const p = card.querySelector('.say'); if (p) p.textContent = s; };
    if (k === 'close') { const m = view === 'move'; close(); if (m) back?.(); } else if (k === 'move') open('move'); else if (k === 'update') { b.disabled = true; b.textContent = 'Updating'; A.update(); } else if (k === 'get') download(); else if (k === 'stop') { if (busy) busy.stop = true; b.disabled = true; }
    else if (k === 'install') { const p = A.prompt; A.prompt = null; try { p.prompt(); const r = await p.userChoice; if (r.outcome === 'accepted') A.installed = true; } catch { /* asked already */ } paint(); mark(); }
    else if (k === 'copy') { const t = card.querySelector('.code'); let ok = false; try { await navigator.clipboard.writeText(code); ok = true; } catch { t.focus(); t.select(); t.setSelectionRange(0, code.length); try { ok = document.execCommand('copy'); } catch { /* then by hand */ } } b.textContent = ok ? 'Copied' : 'Hold the code above and tap Copy'; }
    else if (k === 'paste') { const t = card.querySelector('.in'); if (!found) { if (!t.value.trim()) try { t.value = await navigator.clipboard.readText(); } catch { /* the box is there for that */ } if (!t.value.trim()) return msg('Paste the code in the box first.'); try { found = await unpack(t.value); } catch (x) { found = null; return msg(x.message.length < 90 && !/JSON|token/i.test(x.message) ? x.message : 'That is not a saved game code.'); } if (read()) { msg(`This replaces the game on this phone, day ${+read().day || 1}, with day ${+found.day || 1}.`); b.textContent = 'Replace it'; b.classList.add('main'); return; } } try { put(found); } catch { return msg('This browser does not allow saving here.'); } found = null; close(); toast('Your game is here. Tap Survive to go on.'); back?.(true); }
  });
  card.addEventListener('input', () => { if (found) { found = null; paint(); } });

  // ------------------------------------------------------------ the button on the picture, and small things for the installed game
  function mark() { if (!pill || !A) return; const t = A.waiting ? 'Update' : !A.alone && !A.installed ? 'Install' : left ? 'Download' : ''; pill.hidden = !t; pill.textContent = t; }
  if (A) {
    addEventListener('app2', () => { table = null; mark(); if (view === 'app' && !busy) open('app'); }); mark(); A.ready?.then(async () => { await missing().catch(() => null); mark(); if (A.alone) navigator.storage?.persist?.().catch(() => { }); });
    let lock = null, held = false; const awake = async () => { if (held || document.hidden || !app.game?.active || !navigator.wakeLock) return; held = true; lock = await navigator.wakeLock.request('screen').catch(() => null); if (lock) lock.addEventListener('release', () => held = false); else setTimeout(() => held = false, 60000); }; addEventListener('pointerdown', awake, true);
    if (A.alone && !IOS) { let on = false; addEventListener('pointerup', () => { if (!on) { on = true; history.pushState({ g: 1 }, ''); } }, true); addEventListener('popstate', () => { on = false; const o = document.querySelector('.sv .sheet:not([hidden]) [data-g=close]') || document.querySelector('.panel:not(.off) [data-a=close],.map:not(.off) [data-a=closemap]'); if (view) close(); else if (o) o.click(); else toast('Go back once more to leave the game.'); }); }
  }
  return { open, close, mark };
}
