/* MMTrade10X / R4 — functional admin workspace. Preserves the original app, routes and handlers. */
(() => {
  'use strict';
  if (window.__MM_R4_WORKSPACE__) return;
  window.__MM_R4_WORKSPACE__ = true;
  const q = (s, root = document) => root.querySelector(s);
  const qa = (s, root = document) => Array.from(root.querySelectorAll(s));
  const e = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const fa = value => String(value || '').toLocaleLowerCase('fa').replaceAll('ي', 'ی').replaceAll('ك', 'ک').replace(/[\u064b-\u065f]/g, '').replace(/\s+/g, ' ').trim();
  function storeGet(name, fallback) { try { return JSON.parse(localStorage.getItem('mm_r4_' + name)) ?? fallback; } catch { return fallback; } }
  function storeSet(name, value) { try { localStorage.setItem('mm_r4_' + name, JSON.stringify(value)); } catch { /* optional */ } }
  const icon = (name) => {
    const paths = {
      spark: '<path d="m12 3 1.8 5.4L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.6L12 3Z"/><path d="m19 17 .6 1.4L21 19l-1.4.6L19 21l-.6-1.4L17 19l1.4-.6L19 17Z"/>',
      search:'<circle cx="11" cy="11" r="7"/><path d="m16 16 5 5"/>',
      menu:'<path d="M4 7h16M4 12h16M4 17h16"/>',
      x:'<path d="m5 5 14 14M19 5 5 19"/>',
      star:'<path d="m12 3 2.7 5.7 6.3.8-4.6 4.5 1.1 6.2-5.5-2.9-5.5 2.9 1.1-6.2L3 9.5l6.3-.8L12 3Z"/>',
      grid:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
      chevron:'<path d="m9 18 6-6-6-6"/>',
      tune:'<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="2" fill="currentColor" stroke="none"/><circle cx="15" cy="17" r="2" fill="currentColor" stroke="none"/>',
      check:'<path d="m5 12 4 4L19 6"/>'
    };
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('width', '20'); svg.setAttribute('height', '20');
    svg.setAttribute('fill','none'); svg.setAttribute('stroke','currentColor');
    svg.setAttribute('stroke-width','1.8'); svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');
    svg.setAttribute('aria-hidden','true'); svg.innerHTML = paths[name] || paths.grid;
    return svg;
  };
  const button = (label, cls, action, ico) => {
    const b = e('button', cls); b.type = 'button';
    if (ico) b.append(icon(ico)); b.append(document.createTextNode(label));
    b.addEventListener('click', action); return b;
  };
  function init() {
    if (!document.body.classList.contains('mm-admin-shell') || location.pathname.startsWith('/admin/editor/')) return;
    const app = q('#app'); const aside = q('#app > aside'); const main = q('#app > main'); const nav = q('#nav'); const view = q('#view');
    if (!app || !aside || !main || !nav || !view || q('#mm-r4-topbar')) return;
    document.body.classList.add('mm-r4-ready');
    const header = q(':scope > header', main);
    const logo = e('div', 'mm-r4-logo'); logo.append(e('span','mm-r4-logo-shape','X'), e('span','mm-r4-logo-txt','MMTRADE\nOPERATIONS'));
    const sidebarHead = e('div','mm-r4-sidebar-head');sidebarHead.append(logo);
    const originalH2 = q(':scope > h2', aside); if (originalH2) originalH2.hidden = true;
    aside.prepend(sidebarHead);
    const sideFoot = e('div','mm-r4-sidefoot');sideFoot.append(e('span','','MMTRADE 10X'),e('small','','SUPER ADMIN · R4'));aside.append(sideFoot);
    const topbar = e('div','mm-r4-topbar');topbar.id='mm-r4-topbar';
    const menuBtn = button('منو', 'mm-r4-icbtn mm-r4-mobile-menu', () => setMenu(true),'menu'); menuBtn.setAttribute('aria-label','باز کردن منوی مدیریت');menuBtn.setAttribute('aria-expanded','false');
    const crumb = e('div','mm-r4-crumb'); crumb.append(e('span','','فضای کاری'),icon('chevron'),e('strong','mm-r4-current','داشبورد'));
    const actions = e('div','mm-r4-actions');
    const quick = button('جست‌وجوی همه بخش‌ها','mm-r4-command-btn',openCommand,'search');quick.title='Ctrl + K';
    const density = button('نمایش فشرده','mm-r4-icbtn',toggleDensity,'tune');density.id='mm-r4-density'; density.setAttribute('aria-pressed','false');
    actions.append(quick,density);topbar.append(menuBtn,crumb,actions);main.insertBefore(topbar, header);
    const rail = e('section','mm-r4-favorites');rail.setAttribute('aria-label','بخش‌های منتخب');
    rail.append(e('span','mm-r4-rail-label','دسترسی سریع'));const railContent=e('div','mm-r4-rail-content');rail.append(railContent);main.insertBefore(rail,view);
    const backdrop=e('div','mm-r4-backdrop');backdrop.hidden=true;document.body.append(backdrop);backdrop.addEventListener('click',()=>setMenu(false));
    const dlg=e('dialog','mm-r4-dialog');dlg.id='mm-r4-command'; dlg.setAttribute('aria-labelledby','mm-r4-command-title');
    const dHead=e('div','mm-r4-dialog-head');dHead.append(e('h2','','دسترسی سریع به بخش‌ها'),button('بستن','mm-r4-icbtn',closeCommand,'x'));
    q('h2',dHead).id='mm-r4-command-title';
    const query=e('input','mm-r4-dialog-input');query.type='search';query.placeholder='جست‌وجوی کاربران، آکادمی، استودیو، تنظیمات…';query.setAttribute('aria-label','جست‌وجوی بخش‌های مدیریت');query.autocomplete='off';
    const dList=e('div','mm-r4-command-results');dList.setAttribute('role','list');dList.id='mm-r4-results';
    const help=e('div','mm-r4-dialog-help','↑ ↓ انتخاب     Enter ورود     Esc بستن');
    dlg.append(dHead,query,dList,help);document.body.append(dlg);
    let selected=0, latest=[], menuOpen=false, lastFocus=null;
    function routes() {
      const seen=new Set();return qa('a[id^="n-"]',nav).filter(a=>{if(seen.has(a.id))return false;seen.add(a.id);return true}).map(a=>({id:a.id,label:a.textContent.trim(),group:q('.tenx-p51-label',a.closest('.tenx-p51-group')||nav)?.textContent.trim()||'مدیریت',node:a}));
    }
    let favorites=storeGet('favorite',[]);if(!Array.isArray(favorites))favorites=[];
    function doGo(item) { closeCommand();setMenu(false);item.node.click(); }
    function drawRail(){
      railContent.replaceChildren();const all=routes();const fav=all.filter(x=>favorites.includes(x.id)).slice(0,6);
      if(!fav.length) {railContent.append(e('small','mm-r4-emptyfav','برای افزودن به این قسمت، ستاره کنار هر نتیجه جست‌وجو را انتخاب کن.'));return;}
      for(const item of fav)railContent.append(button(item.label,'mm-r4-favbtn',()=>doGo(item),'star'));
    }
    function renderResults() {
      const terms=fa(query.value).split(' ').filter(Boolean);
      latest=routes().filter(x=>terms.every(t=>fa(x.label+' '+x.group).includes(t))).slice(0,60);selected=Math.min(selected,Math.max(0,latest.length-1));
      dList.replaceChildren();if(!latest.length){dList.append(e('p','mm-r4-empty','موردی پیدا نشد.'));return;}
      latest.forEach((item,i)=>{
        const row=e('div','mm-r4-result'+(i===selected?' mm-r4-selected':''));row.setAttribute('role','listitem');row.id='mm-r4-option-'+i;row.setAttribute('aria-current',String(i===selected));
        const trigger=button(item.label,'mm-r4-result-go',()=>doGo(item),'grid');trigger.prepend(e('span','mm-r4-result-group',item.group));
        const star=button('','mm-r4-star'+(favorites.includes(item.id)?' is-favorite':''),()=>{
          favorites=favorites.includes(item.id)?favorites.filter(id=>id!==item.id):[...favorites,item.id].slice(0,12);storeSet('favorite',favorites);renderResults();drawRail();
        },'star');star.setAttribute('aria-label',favorites.includes(item.id)?'برداشتن از منتخب‌ها':'افزودن به منتخب‌ها');star.setAttribute('aria-pressed',String(favorites.includes(item.id)));
        row.append(trigger,star);row.addEventListener('mouseenter',()=>{selected=i;updateSelected()});dList.append(row);
      }); updateSelected();
    }
    function updateSelected(){qa('.mm-r4-result',dList).forEach((node,i)=>{node.classList.toggle('mm-r4-selected',i===selected);node.setAttribute('aria-current',String(i===selected))});query.setAttribute('aria-describedby','mm-r4-results')}
    function openCommand(){if(app.classList.contains('hide'))return;lastFocus=document.activeElement;renderResults();if(typeof dlg.showModal==='function')dlg.showModal();else dlg.setAttribute('open','');query.focus();query.select()}
    function closeCommand(){if(dlg.open){if(typeof dlg.close==='function')dlg.close();else dlg.removeAttribute('open')}lastFocus?.focus?.()}
    query.addEventListener('input',renderResults);
    query.addEventListener('keydown',evt=>{if(evt.key==='ArrowDown'||evt.key==='ArrowUp'){evt.preventDefault();selected=(selected+(evt.key==='ArrowDown'?1:-1)+latest.length)%Math.max(1,latest.length);updateSelected();qa('.mm-r4-result',dList)[selected]?.scrollIntoView({block:'nearest'})}if(evt.key==='Enter'&&latest[selected]){evt.preventDefault();doGo(latest[selected])}});
    dlg.addEventListener('close',()=>lastFocus?.focus?.());
    document.addEventListener('keydown',evt=>{
      if ((evt.ctrlKey||evt.metaKey)&&evt.key.toLowerCase()==='k'){evt.preventDefault();if(dlg.open)closeCommand();else openCommand();}
      if(evt.key==='Escape'&&menuOpen)setMenu(false);
    });
    function setMenu(open) { menuOpen=!!open;document.body.classList.toggle('mm-r4-menu-open',menuOpen);backdrop.hidden=!menuOpen;menuBtn.setAttribute('aria-expanded',String(menuOpen));if(menuOpen)q('#nav button, #nav a',aside)?.focus();else menuBtn.focus() }
    function toggleDensity(){const compact=!document.body.classList.contains('mm-r4-compact');document.body.classList.toggle('mm-r4-compact',compact);density.setAttribute('aria-pressed',String(compact));density.childNodes[density.childNodes.length-1].textContent=compact?'نمایش راحت':'نمایش فشرده';storeSet('compact',compact)}
    if(storeGet('compact',false)){document.body.classList.add('mm-r4-compact');density.setAttribute('aria-pressed','true');density.childNodes[density.childNodes.length-1].textContent='نمایش راحت'}
    let lastHref='';
    function sync(){
      const title=q('#title')?.textContent?.trim() || q('#admin-section')?.textContent?.trim() || 'داشبورد';
      q('.mm-r4-current',topbar).textContent=title;
      const active=q('#nav a.on');const href=active?.id||'';
      if(href!==lastHref){lastHref=href;drawRail();if(menuOpen)setMenu(false);}
    }
    const observeNav=new MutationObserver(()=>{requestAnimationFrame(sync)});observeNav.observe(nav,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
    if(q('#title')) new MutationObserver(sync).observe(q('#title'),{childList:true,characterData:true,subtree:true});
    function enhanceTables(){
      qa('table',view).forEach((table,index)=>{
        if(table.dataset.mmR4Table||!q('tbody',table))return; table.dataset.mmR4Table='1';
        const parent=table.closest('.wrap,.tbl')||table.parentElement;
        if(!parent||!parent.parentElement)return;
        const host=e('div','mm-r4-table-tools');const label=e('span','mm-r4-table-label','جدول اطلاعات');
        const search=e('input','mm-r4-table-search');search.type='search';search.placeholder='فیلتر سطرهای جدول…';search.setAttribute('aria-label','فیلتر اطلاعات جدول '+(index+1));
        const status=e('span','mm-r4-table-count');status.setAttribute('role','status');
        host.append(label,search,status);parent.parentElement.insertBefore(host,parent);
        let scheduled=false;
        const filter=()=>{scheduled=false;const needle=fa(search.value);const rows=qa('tbody tr',table);let count=0;
          rows.forEach(row=>{const show=!needle||fa(row.textContent).includes(needle);row.classList.toggle('mm-r4-row-hidden',!show);if(show)count++});status.textContent=count+' سطر';};
        search.addEventListener('input',()=>{if(scheduled)return;scheduled=true;requestAnimationFrame(filter)});
        const body=q('tbody',table);if(body)new MutationObserver(filter).observe(body,{childList:true});filter();
      });
    }
    let running=false;const viewObs=new MutationObserver(()=>{if(running)return;running=true;requestAnimationFrame(()=>{running=false;enhanceTables()})});
    viewObs.observe(view,{childList:true,subtree:true});
    drawRail();sync();enhanceTables();
  }
  if (document.readyState==='loading') document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
