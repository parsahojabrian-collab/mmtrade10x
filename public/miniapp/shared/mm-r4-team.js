/* R4: preserve server-driven team workflow, add real navigation, local table filtering and section focus. */
(()=>{'use strict';if(window.__MM_R4_TEAM__)return;window.__MM_R4_TEAM__=true;
const init=()=>{const root=document.querySelector('main');const app=document.querySelector('#app');if(!root||!app||document.body.classList.contains('mm-admin-shell')||document.querySelector('.mm-r4-team-nav'))return;
document.body.classList.add('mm-r4-team');
const el=(t,c,text)=>{const n=document.createElement(t);n.className=c;if(text!==undefined)n.textContent=text;return n;};
const nav=el('nav','mm-r4-team-nav');nav.setAttribute('aria-label','دسترسی سریع پنل تیم');
const brand=el('div','mm-r4-team-brand');const badge=el('span','mm-r4-team-mark','10X');brand.append(badge,el('span','', 'TEAM OPERATIONS'));
const routes=[['app','مدیریت کاربران'],['editor','ویرایش مراحل'],['adminBox','مدیران تیم']];
for(const [id,label] of routes){const b=el('button','mm-r4-team-tab',label);b.type='button';b.dataset.target=id;b.addEventListener('click',()=>{
 const target=document.getElementById(id);if(!target||target.hidden||target.classList.contains('hide'))return;
 target.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});
 routes.forEach(([other])=>nav.querySelector('[data-target="'+other+'"]')?.setAttribute('aria-current',other===id?'location':'false'));
 });nav.append(b)}
root.insertBefore(nav,app);root.insertBefore(brand,root.firstElementChild);
const search=el('input','mm-r4-team-filter');search.type='search';search.placeholder='فیلتر نتایج نمایش‌داده‌شده…';search.setAttribute('aria-label','فیلتر سطرهای بارگذاری‌شده');
const counter=el('span','mm-r4-team-counter');counter.setAttribute('role','status');
const tools=el('div','mm-r4-team-tabletools');tools.append(el('strong','','فیلتر سریع جدول'),search,counter);
const wrap=document.querySelector('#users')?.closest('.wrap');if(wrap)wrap.before(tools);
let queued=false;function filter(){queued=false;const value=search.value.trim().toLocaleLowerCase('fa').replaceAll('ي','ی').replaceAll('ك','ک');const rows=[...document.querySelectorAll('#users tr')];let visible=0;for(const row of rows){const match=!value||row.textContent.toLocaleLowerCase('fa').replaceAll('ي','ی').replaceAll('ك','ک').includes(value);row.classList.toggle('mm-r4-team-hidden',!match);if(match)visible++}counter.textContent=visible+' نتیجه در صفحه';}
search.addEventListener('input',()=>{if(queued)return;queued=true;requestAnimationFrame(filter)});
const target=document.getElementById('users');if(target)new MutationObserver(filter).observe(target,{childList:true});filter();
const refresh=()=>{for(const [id] of routes){const btn=nav.querySelector('[data-target="'+id+'"]');const section=document.getElementById(id);btn.hidden=!section||section.hidden||section.classList.contains('hide');}};
new MutationObserver(refresh).observe(app,{attributes:true,subtree:true,attributeFilter:['hidden','class']});refresh();
};if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();})();
