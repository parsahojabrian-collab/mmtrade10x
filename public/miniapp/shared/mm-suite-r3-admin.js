/* MMTrade10X Pro Max R3: progressive navigation search. Does not alter routes or data. */
(() => {
  'use strict';
  if (window.__MM_SUITE_R3_NAV__) return;
  window.__MM_SUITE_R3_NAV__ = true;
  const normalize = value => String(value || '').toLocaleLowerCase('fa').replace(/[ي]/g, 'ی').replace(/[ك]/g, 'ک').replace(/\s+/g, ' ').trim();
  const init = () => {
    const aside = document.querySelector('body.mm-admin-shell #app > aside');
    const nav = aside?.querySelector('#nav');
    if (!aside || !nav || aside.querySelector('#mm-suite-nav-query')) return;
    const box = document.createElement('div');
    box.className = 'mm-suite-navbox';
    const label = document.createElement('label');
    label.className = 'mm-suite-nav-label';
    label.htmlFor = 'mm-suite-nav-query';
    label.textContent = 'جست‌وجوی سریع در بخش‌ها';
    const search = document.createElement('input');
    search.id = 'mm-suite-nav-query';
    search.className = 'mm-suite-search';
    search.type = 'search';
    search.autocomplete = 'off';
    search.placeholder = 'نام بخش… (Ctrl+K)';
    const hint = document.createElement('div');
    hint.className = 'mm-suite-search-info';
    hint.setAttribute('role', 'status');
    hint.setAttribute('aria-live', 'polite');
    box.append(label, search, hint);
    aside.insertBefore(box, nav);
    let pending = false;
    const update = () => {
      pending = false;
      const query = normalize(search.value);
      nav.classList.toggle('mm-suite-searching', !!query);
      const groups = [...nav.querySelectorAll('.tenx-p51-group')];
      let matched = 0;
      if (groups.length) {
        for (const group of groups) {
          const title = group.querySelector('.tenx-p51-label')?.textContent || '';
          const groupMatch = !!query && normalize(title).includes(query);
          const links = [...group.querySelectorAll('.tenx-p51-children a')];
          let seen = 0;
          for (const link of links) {
            const found = !query || groupMatch || normalize(link.textContent).includes(query);
            link.classList.toggle('mm-suite-filtered', !found);
            if (found) { matched += query ? 1 : 0; seen++; }
          }
          group.classList.toggle('mm-suite-filtered', !!query && seen === 0);
        }
      } else {
        for (const link of nav.querySelectorAll('a')) {
          const found = !query || normalize(link.textContent).includes(query);
          link.classList.toggle('mm-suite-filtered', !found);
          if (found && query) matched++;
        }
      }
      hint.textContent = query ? (matched ? `${matched} بخش پیدا شد` : 'بخشی پیدا نشد') : 'برای جست‌وجو Ctrl+K';
    };
    const schedule = () => { if (pending) return; pending = true; queueMicrotask(update); };
    search.addEventListener('input', schedule);
    search.addEventListener('keydown', event => { if (event.key === 'Escape') { search.value = ''; schedule(); search.blur(); } });
    document.addEventListener('keydown', event => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        if (document.querySelector('#app')?.classList.contains('hide')) return;
        event.preventDefault(); search.focus(); search.select();
      }
    });
    new MutationObserver(schedule).observe(nav, { childList: true, subtree: true, characterData: true });
    schedule();
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
