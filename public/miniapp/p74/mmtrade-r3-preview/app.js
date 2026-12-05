(() => {
  'use strict';
  const stages = [...document.querySelectorAll('.mm-stage')];
  // Native <details>/<summary> keeps keyboard and accessibility behavior.
  /* Independent accordion: no automatic collapsing. */
  document.querySelectorAll('[data-next]').forEach(button => {
    button.addEventListener('click', () => {
      const next = document.getElementById('stage-' + button.dataset.next);
      if (!next) return;
      next.open = true;
      /* Keep the user's current scroll position. */
    });
  });
  document.getElementById('start-challenge')?.addEventListener('click', () => {
    window.location.assign('/miniapp/p74/eplanet/index.html');
  });
})();
