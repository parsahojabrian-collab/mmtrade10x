
(function(){
'use strict';
if(window.__MM_STEP_NAV__)return;
var p=location.pathname;
var q=new URLSearchParams(location.search);
if(p==='/miniapp/index.html' &&
   q.get('view')!=='mmtrade10x')return;
window.__MM_STEP_NAV__=true;

function init(){
 if(document.getElementById('mm-step-nav'))return;
 var style=document.createElement('style');
 style.textContent=`
 #mm-step-nav{
  position:fixed;top:calc(env(safe-area-inset-top,0px) + 12px);
  left:12px;right:12px;z-index:2147483000;
  display:flex;justify-content:space-between;
  align-items:center;pointer-events:none;
  direction:rtl
 }
 #mm-step-nav a,#mm-step-nav button{
  box-sizing:border-box;width:44px;height:44px;
  display:grid;place-items:center;
  border:1px solid rgba(105,255,194,.4);
  border-radius:14px;
  background:rgba(8,23,29,.88);
  color:#eafff4;
  box-shadow:0 5px 22px rgba(0,0,0,.25);
  backdrop-filter:blur(15px);
  -webkit-backdrop-filter:blur(15px);
  pointer-events:auto;
  text-decoration:none;cursor:pointer;
  padding:0
 }
 #mm-step-nav svg{
  width:22px;height:22px;fill:none;
  stroke:currentColor;stroke-width:1.8;
  stroke-linecap:round;stroke-linejoin:round
 }
 #mm-step-nav a:focus-visible,
 #mm-step-nav button:focus-visible{
  outline:2px solid #6fffc0;outline-offset:3px
 }`;
 document.head.appendChild(style);

 var nav=document.createElement('nav');
 nav.id='mm-step-nav';
 nav.setAttribute('aria-label','ناوبری مراحل چالش');

 var profile=document.createElement('a');
 profile.href='/profile';
 profile.title='پروفایل من';
 profile.setAttribute('aria-label','پروفایل من');
 profile.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></svg>';

 var back=document.createElement('button');
 back.type='button';
 back.title='برگشت به صفحه قبل';
 back.setAttribute('aria-label','برگشت به صفحه قبل');
 back.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5m7-7-7 7 7 7"/></svg>';
 back.addEventListener('click',function(){
  var home='/miniapp/index.html';
  try{
   var ref=document.referrer?new URL(document.referrer):null;
   if(ref&&ref.origin===location.origin&&
      ref.pathname!==location.pathname&&
      history.length>1){
    history.back();
    return;
   }
  }catch(e){}
  location.assign(home);
 });

 nav.append(profile,back);
 document.body.appendChild(nav);
}
if(document.readyState==='loading'){
 document.addEventListener('DOMContentLoaded',init,{once:true});
}else init();
})();
