// First thing on the page: start the helper that stores the game, and switch to a version that was fetched last time before anything else loads.
const A = window.__app2 = { prompt: null, reg: null, waiting: false, alone: matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone === true };
addEventListener('beforeinstallprompt', e => { e.preventDefault(); A.prompt = e; dispatchEvent(new Event('app2')); });
addEventListener('appinstalled', () => { A.prompt = null; A.installed = true; dispatchEvent(new Event('app2')); });
if ('serviceWorker' in navigator) {
  const sw = navigator.serviceWorker; let turning = false; const had = !!sw.controller;
  sw.addEventListener('controllerchange', () => { if (had && turning) location.reload(); });
  A.update = () => { const w = A.reg?.waiting; if (!w) return false; turning = true; w.postMessage('go'); setTimeout(() => location.reload(), 4000); return true; };
  A.ready = sw.register('sw.js', { updateViaCache: 'none' }).then(reg => {
    A.reg = reg; let last = Date.now(); const ripe = () => { A.waiting = !!reg.waiting && !!sw.controller; dispatchEvent(new Event('app2')); };
    if (reg.waiting && sw.controller && !sessionStorage.getItem('cov-turn')) { sessionStorage.setItem('cov-turn', 1); A.update(); return reg; } sessionStorage.removeItem('cov-turn');
    reg.addEventListener('updatefound', () => { const w = reg.installing; w?.addEventListener('statechange', () => w.state === 'installed' && ripe()); }); ripe();
    document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - last > 36e5) { last = Date.now(); reg.update().catch(() => { }); } }); return reg;
  }).catch(e => { console.warn('app', String(e)); return null; });
}
