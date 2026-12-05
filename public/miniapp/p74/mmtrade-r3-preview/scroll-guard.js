
(function () {
  'use strict';

  if (window.__MM_SCROLL_GUARD_R1__) return;
  window.__MM_SCROLL_GUARD_R1__ = true;

  const style = document.createElement('style');
  style.textContent = `
    html, body, .mm-app, .mm-stages, .mm-stage {
      overflow-anchor: none !important;
    }
    html {
      scroll-behavior: auto !important;
    }
  `;
  document.head.appendChild(style);

  let guard = null;
  let token = 0;

  const isSummary = element =>
    element instanceof Element &&
    element.closest('.mm-stage > summary');

  function capture() {
    token++;
    guard = {
      y: window.scrollY,
      x: window.scrollX,
      token,
      until: performance.now() + 500
    };
  }

  function restore(id) {
    if (!guard || guard.token !== id) return;
    if (performance.now() > guard.until) {
      guard = null;
      return;
    }

    if (Math.abs(window.scrollY - guard.y) > 1) {
      window.scrollTo({
        top: guard.y,
        left: guard.x,
        behavior: 'instant'
      });
    }

    requestAnimationFrame(() => restore(id));
  }

  function beginRestore() {
    if (!guard) capture();
    guard.until = performance.now() + 500;
    restore(guard.token);
  }

  document.addEventListener('pointerdown', event => {
    if (isSummary(event.target)) capture();
  }, true);

  document.addEventListener('click', event => {
    if (!isSummary(event.target)) return;
    if (!guard) capture();
    requestAnimationFrame(beginRestore);
  }, true);

  document.addEventListener('toggle', event => {
    if (!event.target.matches?.('.mm-stage')) return;
    if (guard) beginRestore();
  }, true);

  document.addEventListener('touchmove', () => {
    guard = null;
  }, { passive: true, capture: true });

  document.addEventListener('keydown', event => {
    if (
      isSummary(event.target) &&
      ['Enter', ' '].includes(event.key)
    ) capture();
  }, true);

})();
