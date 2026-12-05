(()=>{'use strict';
const LESSONS=[
 ['فلسفه چالش 10X','شناخت اهداف بنیادین چالش، اصول رشد تدریجی، نظم و نگاه واقع‌بینانه به ریسک.'],
 ['اهداف و مراحل چالش','مرور مراحل مسیر آموزشی، هدف‌گذاری و معیارهای پیشرفت در هر مرحله.'],
 ['نحوه عملکرد سیستم معاملاتی','آشنایی با ساختار تصمیم‌گیری، قوانین ورود و خروج و منطق اجرای معاملات.'],
 ['استراتژی مدیریت معاملات','شناخت مدیریت سرمایه، اندازه موقعیت، حد زیان و تصمیم‌گیری منضبط.'],
 ['نحوه دنبال کردن عملکرد حساب','بررسی موجودی، تاریخچه معاملات و روش مشاهده نتایج بدون نتیجه‌گیری شتاب‌زده.'],
 ['گزارش روزانه معاملات','ثبت فعالیت روزانه، تهیه ژورنال و استخراج نکات مهم از معاملات.'],
 ['بررسی معاملات موفق و ناموفق','بررسی دلایل تصمیم‌های خوب و بد، مستقل از سود یا زیان یک معامله.'],
 ['نحوه ارزیابی عملکرد در بلندمدت','اندازه‌گیری ثبات، پایبندی به برنامه و ارزیابی روند عملکرد در بازه‌های طولانی‌تر.']
];
const ICON_URLS=[
 './assets/lesson-01.webp','./assets/lesson-02.webp','./assets/lesson-03.webp','./assets/lesson-04.webp',
 './assets/lesson-05.webp','./assets/lesson-06.webp','./assets/lesson-07.webp','./assets/lesson-08.webp'
];
const $=sel=>document.querySelector(sel);
const STORAGE='MMTRADE_10X_UI_V2_LESSONS';
const completed=new Set();
try{const parsed=JSON.parse(localStorage.getItem(STORAGE)||'[]');if(Array.isArray(parsed))for(const i of parsed)if(Number.isInteger(i)&&i>=0&&i<LESSONS.length)completed.add(i)}catch{}
const list=$('#lessonList');
const fmt=n=>new Intl.NumberFormat('fa-IR').format(n);
function updateProgress(){
 $('#progressLabel').textContent=`${fmt(completed.size)} درس از ${fmt(LESSONS.length)} مطالعه شده`;
 $('#progressBar').setAttribute('aria-valuenow',String(completed.size));
 $('#progressFill').style.width=`${Math.round(completed.size/LESSONS.length*100)}%`;
}
function render(){
 list.replaceChildren();
 LESSONS.forEach(([title,body],i)=>{
  const card=document.createElement('article');card.className='lesson-card'+(completed.has(i)?' done':'');card.dataset.lesson=String(i);
  const titleId='lessonTitle'+i, detailId='lessonBody'+i;
  const head=document.createElement('button');head.type='button';head.className='lesson-head';head.setAttribute('aria-expanded','false');head.setAttribute('aria-controls',detailId);head.setAttribute('aria-labelledby',titleId);
  head.innerHTML=`<span class="lesson-number" aria-hidden="true">${fmt(i+1)}</span><span class="lesson-visual" style="background-image:url('${ICON_URLS[i]}')" aria-hidden="true"></span><span class="lesson-title" id="${titleId}"></span><span class="lesson-toggle" aria-hidden="true"><svg><use href="#ic-chevron"/></svg></span>`;
  head.querySelector('.lesson-title').textContent=title;
  const details=document.createElement('div');details.className='lesson-body';details.id=detailId;details.hidden=true;
  const paragraph=document.createElement('p');paragraph.textContent=body;
  const meta=document.createElement('div');meta.className='lesson-metadata';
  const tag=document.createElement('span');tag.className='lesson-tag';tag.textContent=`مبحث ${fmt(i+1)} از ${fmt(LESSONS.length)}`;
  const complete=document.createElement('button');complete.className='complete-btn';complete.type='button';complete.setAttribute('aria-label',`تغییر وضعیت مطالعه ${title}`);
  function updateStatus(){const done=completed.has(i);card.classList.toggle('done',done);complete.textContent=done?'✓ مطالعه‌شده · لغو':'علامت‌گذاری به‌عنوان مطالعه‌شده'}
  updateStatus();
  complete.addEventListener('click',()=>{if(completed.has(i))completed.delete(i);else completed.add(i);try{localStorage.setItem(STORAGE,JSON.stringify([...completed]))}catch{}updateStatus();updateProgress()});
  head.addEventListener('click',()=>{const willOpen=details.hidden;for(const el of list.querySelectorAll('.lesson-body'))el.hidden=true;for(const el of list.querySelectorAll('.lesson-head'))el.setAttribute('aria-expanded','false');for(const el of list.querySelectorAll('.lesson-card'))el.classList.remove('open');if(willOpen){details.hidden=false;head.setAttribute('aria-expanded','true');card.classList.add('open')}});
  meta.append(tag,complete);details.append(paragraph,meta);card.append(head,details);list.append(card);
 });
 updateProgress();
}
render();
const menu=$('#appMenu');const menuButton=$('#menuButton');
function setMenu(open){menu.hidden=!open;menuButton.setAttribute('aria-expanded',String(open))}
menuButton.addEventListener('click',()=>setMenu(menu.hidden));
menu.addEventListener('click',e=>{if(e.target.closest('a'))setMenu(false)});
$('#backButton').addEventListener('click',()=>{if(history.length>1)history.back();else scrollTo({top:0,behavior:'smooth'})});
const modal=$('#joinModal');let previouslyFocused=null;
function showModal(){previouslyFocused=document.activeElement;modal.hidden=false;$('#modalClose').focus();document.body.style.overflow='hidden'}
function closeModal(){modal.hidden=true;document.body.style.overflow='';previouslyFocused?.focus?.()}
$('#joinButton').addEventListener('click',showModal);
$('#modalClose').addEventListener('click',closeModal);
$('#modalDone').addEventListener('click',closeModal);
modal.addEventListener('click',e=>{if(e.target===modal)closeModal()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(!modal.hidden)closeModal();else setMenu(false)}else if(e.key==='Tab'&&!modal.hidden){const focusable=[...modal.querySelectorAll('button:not([disabled])')];if(e.shiftKey&&document.activeElement===focusable[0]){e.preventDefault();focusable.at(-1).focus()}else if(!e.shiftKey&&document.activeElement===focusable.at(-1)){e.preventDefault();focusable[0].focus()}}});
const psyche=$('#psychologyButton');const body=$('#psychologyBody');
psyche.addEventListener('click',()=>{body.hidden=!body.hidden;psyche.setAttribute('aria-expanded',String(!body.hidden))});
})();
