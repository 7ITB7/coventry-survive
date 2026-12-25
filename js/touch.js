// Fingers, on phones that do not always play along. iPhones ignore "no zoom" in the page header, and a lift can go missing (a call, a banner, a
// control that vanished under the thumb). This keeps the page itself at its own size and tells every control when no finger is left on the glass.
export default function touchGuard() {
  const vv = window.visualViewport, meta = document.querySelector('meta[name=viewport]'), root = document.documentElement, base = meta?.content || '', hot = { passive: false, capture: true };
  const zoomed = () => !!vv && vv.scale > 1.02; let n = 0, t = 0, flip = 0;
  const release = () => dispatchEvent(new Event('covrelease'));
  // the page's own zoom: never let it start, but if it did get in, leave the pinch free so it can be undone
  for (const k of ['gesturestart', 'gesturechange']) addEventListener(k, e => { if (!zoomed() && e.cancelable) e.preventDefault(); }, hot);
  addEventListener('touchmove', e => { if (e.touches.length > 1 && e.cancelable && !zoomed()) e.preventDefault(); }, hot);
  addEventListener('dblclick', e => e.preventDefault(), hot);
  const heal = () => {
    clearTimeout(t); if (!zoomed()) { root.classList.remove('pz'); flip = 0; return; } root.classList.add('pz');
    t = setTimeout(() => { if (!zoomed() || n) return heal(); if (flip++ > 5) return; if (meta) meta.content = base + ',minimum-scale=1,maximum-scale=' + (flip % 2 ? 1 : 1.001); scrollTo(0, 0); heal(); }, 450); // a fresh header makes most browsers snap back to normal size
  };
  vv?.addEventListener('resize', heal);
  // no finger left: let go of everything
  const count = e => { n = e.touches.length; if (!n && e.type !== 'touchstart') setTimeout(() => n || release()); };
  for (const k of ['touchstart', 'touchend', 'touchcancel']) addEventListener(k, count, { passive: true, capture: true });
  addEventListener('blur', release); addEventListener('pagehide', release); document.addEventListener('visibilitychange', () => { if (document.hidden) { n = 0; release(); } });
}
