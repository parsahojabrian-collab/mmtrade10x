/* CH10X_FINAL_STUDIO_R1 — 8 interactive lessons, immutable identity, editable DOM. */
(() => {
 'use strict';
 const lessons=window.CH10X_LESSONS;
 if(!Array.isArray(lessons)||lessons.length!==8)throw Error('CH10X_CONTENT_NOT_READY');
 const $=id=>document.getElementById(id);
 const mode=new URLSearchParams(location.search);
 const editing=mode.get('visualPreview')==='1'||mode.get('adminPreview')==='1';
 const key='mmtrade.challenge10x.chapter5.progress.v1';
 const fa=n=>String(n).replace(/[0-9]/g,d=>'۰۱۲۳۴۵۶۷۸۹'[+d]);
 let completed=[];
 try{const x=JSON.parse(localStorage.getItem(key)||'[]');if(Array.isArray(x))completed=x.filter(i=>Number.isInteger(i)&&i>=0&&i<8)}catch{}
 completed=[...new Set(completed)];
 let current=-1,lastFocus=null;
 const reader=$('ch10x-reader'),body=$('ch10x-reader-body');
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
 function createReaderItem(data,i){
  const article=el('article','reader-lesson');article.id='ch10x-reader-lesson-'+(i+1);article.hidden=true;
  const head=el('header','reader-heading');head.append(el('small','','MMTRADE / CHAPTER 05 / '+fa(i+1)+' OF ۸'),el('h2','',data.title),el('p','',data.desc));article.append(head);
  data.sections.forEach(([t,p],j)=>{const s=el('section','reader-section');s.id='ch10x-reader-'+(i+1)+'-section-'+(j+1);s.append(el('span','','بخش '+fa(j+1)+' از ۳'),el('h3','',t),el('p','',p));article.append(s)});
  const example=el('section','reader-section reader-example');example.append(el('span','','مثال کاربردی'),el('h3','','در عمل چه می‌شود؟'),el('p','',data.example));article.append(example);
  const take=el('section','reader-section reader-takeaways');const ul=el('ul');data.takeaways.forEach(s=>ul.append(el('li','',s)));take.append(el('h3','','سه نکته کلیدی'),ul);article.append(take);
  const quiz=el('section','reader-section reader-quiz');quiz.append(el('h3','','سنجش یادگیری'),el('p','',data.quiz.q));const buttons=el('div','reader-answers'),feedback=el('p','reader-feedback');feedback.setAttribute('role','status');feedback.setAttribute('aria-live','polite');const complete=el('button','complete-btn','ثبت پایان مطالعه');complete.type='button';complete.disabled=true;complete.id='ch10x-complete-'+(i+1);
  data.quiz.o.forEach((opt,j)=>{const btn=el('button','',opt);btn.type='button';btn.onclick=()=>{
   buttons.querySelectorAll('button').forEach(b=>{b.classList.remove('correct','wrong')});btn.classList.add(j===data.quiz.a?'correct':'wrong');feedback.textContent=j===data.quiz.a?'✓ پاسخ درست است؛ می‌توانی پایان مطالعه را ثبت کنی.':'این پاسخ درست نیست؛ دوباره بررسی کن.';complete.disabled=j!==data.quiz.a;
  };buttons.append(btn)});
  quiz.append(buttons,feedback,complete);article.append(quiz);
  const footer=el('div','reader-controls');const prev=el('button','','مبحث قبل'),next=el('button','','مبحث بعد');prev.type=next.type='button';prev.disabled=i===0;next.disabled=i===7;prev.onclick=()=>open(i-1);next.onclick=()=>open(i+1);footer.append(prev,next);article.append(footer);
  article.append(el('p','reader-disclaimer','این مطالب آموزشی‌اند؛ جزئیات اختصاصی چالش مانند سقف زیان، شرایط قبولی و حساب پس از قبولی باید با قوانین رسمی MMTrade تطبیق داده شوند.'));
  complete.onclick=()=>{if(complete.disabled)return;if(!completed.includes(i)){completed.push(i);completed.sort((a,b)=>a-b);try{localStorage.setItem(key,JSON.stringify(completed))}catch{}}complete.textContent='✓ مبحث مطالعه‌شده';mark();if(i<7)next.focus()};
  body.append(article);
 }
 lessons.forEach(createReaderItem);
 function mark(){
  $('ch10x-counter').textContent='پیشرفت آموزشی: '+fa(completed.length)+' از ۸ مبحث';
  document.querySelectorAll('[data-lesson]').forEach(btn=>{const i=+btn.dataset.lesson;btn.classList.toggle('is-done',completed.includes(i));btn.setAttribute('aria-label','مطالعه مبحث '+fa(i+1)+': '+btn.querySelector('strong')?.textContent+(completed.includes(i)?'؛ مطالعه‌شده':''))});
 }
 function open(i){if(!Number.isInteger(i)||i<0||i>=8)return;lastFocus=document.activeElement;current=i;document.querySelectorAll('.reader-lesson').forEach(n=>n.hidden=n.id!=='ch10x-reader-lesson-'+(i+1));$('ch10x-reader-position').textContent='مبحث '+fa(i+1)+' از ۸';reader.hidden=false;document.body.style.overflow='hidden';reader.scrollTop=0;$('ch10x-reader-back').focus();}
 function close(){reader.hidden=true;document.body.style.overflow='';current=-1;if(lastFocus?.isConnected)lastFocus.focus()}
 document.querySelectorAll('[data-lesson]').forEach(btn=>btn.addEventListener('click',()=>{if(editing && document.documentElement.classList.contains('mmvs-spatial-editing'))return;open(+btn.dataset.lesson)}));
 $('ch10x-reader-back').addEventListener('click',close);
 $('ch10x-menu-btn').addEventListener('click',()=>{const menu=$('ch10x-menu');menu.hidden=!menu.hidden;$('ch10x-menu-btn').setAttribute('aria-expanded',String(!menu.hidden))});
 $('ch10x-menu').addEventListener('click',()=>{$('ch10x-menu').hidden=true;$('ch10x-menu-btn').setAttribute('aria-expanded','false')});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(!reader.hidden)close();else $('ch10x-menu').hidden=true}});
 mark();
 window.CH10X_DIAGNOSTIC=()=>({version:'R1',slug:'challenge10x-guide',lessons:lessons.length,sections:lessons.reduce((n,x)=>n+x.sections.length,0),active:current,completed:[...completed],studioPreview:editing});
})();
