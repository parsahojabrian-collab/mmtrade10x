/* MMTrade R5 — keep the R4 command palette inside the iOS visual viewport. */
(() => {
  'use strict';
  if (window.__MM_R5_PALETTE__) return;
  window.__MM_R5_PALETTE__ = true;
  function start() {
    if (!document.body.classList.contains('mm-admin-shell')) return;
    let hooked = false;
    const root = document.documentElement;
    let pending = false;
    let observed = null;
    const visual = window.visualViewport;
    function sync() {
      pending = false;
      if (!observed || !observed.open) return;
      const visibleHeight = visual ? visual.height : window.innerHeight;
      const topOffset = visual ? visual.offsetTop : 0;
      if (!Number.isFinite(visibleHeight) || visibleHeight < 100) return;
      root.style.setProperty('--mm-r5-vv-height', `${Math.round(visibleHeight)}px`);
      root.style.setProperty('--mm-r5-vv-top', `${Math.max(0, Math.round(topOffset))}px`);
    }
    function schedule() {
      if (pending) return;
      pending = true;
      window.requestAnimationFrame(sync);
    }
    function clear() {
      root.style.removeProperty('--mm-r5-vv-height');
      root.style.removeProperty('--mm-r5-vv-top');
    }
    function hook() {
      if (hooked) return true;
      const dlg = document.getElementById('mm-r4-command');
      if (!dlg) return false;
      hooked = true;
      observed = dlg;
      // Native showModal() toggles [open]; observe that attribute instead of
      // intercepting the R4 command palette or changing its navigation logic.
      const observer = new MutationObserver(() => {
        if (dlg.open) schedule();
        else clear();
      });
      observer.observe(dlg, {attributes: true, attributeFilter: ['open']});
      dlg.addEventListener('close', clear);
      dlg.addEventListener('cancel', clear);
      const input = dlg.querySelector('.mm-r4-dialog-input');
      if (input) input.addEventListener('focus', schedule);
      if (visual) {
        visual.addEventListener('resize', schedule, {passive: true});
        visual.addEventListener('scroll', schedule, {passive: true});
      }
      window.addEventListener('resize', schedule, {passive: true});
      window.addEventListener('orientationchange', schedule, {passive: true});
      if (dlg.open) schedule();
      return true;
    }
    if (hook()) return;
    // On some cached versions R4 is initialized after this deferred script.
    const wait = new MutationObserver(() => {
      if (hook()) wait.disconnect();
    });
    wait.observe(document.body, {childList: true, subtree: false});
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) schedule();
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, {once: true});
  else start();
})();
