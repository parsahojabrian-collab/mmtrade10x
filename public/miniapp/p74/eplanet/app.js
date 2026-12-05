'use strict';
const API='/miniapp/eplanet',KEYS=['registration','deposit','connect'], $=id=>document.getElementById(id);
let config=null,states={},active=0,busy=false;
const fallback={title:'مسیر اتصال به ePlanet',subtitle:'از افتتاح حساب تا فعال‌سازی سیستم کپی‌ترید',registerUrl:'',steps:[
{key:'registration',title:'Registration',fa:'ثبت‌نام و افتتاح حساب ePlanet',description:'حساب ePlanet را ایجاد کنید و شناسه حساب معاملاتی را ثبت کنید.',externalUrl:''},
{key:'deposit',title:'Deposit',fa:'واریز و شارژ حساب معاملاتی',description:'واریز وجه را انجام دهید و درخواست بررسی را ارسال کنید.',externalUrl:''},
{key:'connect',title:'Connect to MMTrade',fa:'اتصال حساب به سیستم معاملاتی',description:'اطلاعات حساب را طبق راهنمای اتصال ثبت کنید.',externalUrl:''},
{key:'activation',title:'Activate Copy Trading',fa:'فعال‌سازی کپی‌ترید',description:'کپی‌ترید را فعال کنید و درخواست تأیید نهایی را ارسال کنید.',externalUrl:''}]};
const initData=()=>window.Telegram?.WebApp?.initData||'', fa=n=>String(n).replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d]);
async function post(path,data){const r=await fetch(API+path,{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify(data)}),j=await r.json().catch(()=>({}));if(!r.ok)throw Object.assign(Error(j.error||`HTTP_${r.status}`),{data:j});return j}
function journeyFinished(k){
 return states[k]?.status==='completed'||
 (k==='connect'&&states.registration?.status==='completed'&&
 states.deposit?.status==='completed'&&states.connect?.status==='pending');
}
function done(){return KEYS.filter(journeyFinished).length}
function next(){return KEYS.findIndex(k=>!journeyFinished(k))}
function render(){const count=done(),n=next();$('doneCount').textContent=fa(count);$('progressFill').style.width=count/3*100+'%';$('progressHint').textContent=count===3?'مراحل انجام شد؛ اعلام اتصال شما ثبت شده است.':states[KEYS[n]]?.status==='pending'?(n===0?'برای تکمیل ثبت‌نام، کد ایمیل را دریافت کنید.':'درخواست شما ثبت شده و منتظر بررسی مدیر است.'):'پس از تأیید این مرحله، مرحله بعد باز می‌شود.';
document.querySelectorAll('.step-card').forEach((c,i)=>{const k=KEYS[i],s=states[k]?.status||'locked';c.classList.toggle('current',i===n&&s!=='completed');c.classList.toggle('locked',n>=0&&i>n);c.classList.toggle('completed',s==='completed');c.classList.toggle('pending',s==='pending');c.classList.toggle('rejected',s==='rejected');c.querySelector('h3').textContent=config.steps[i].title;c.querySelector('.step-content p').textContent=config.steps[i].fa;c.querySelector('.step-icon img').src=config.steps[i].imageUrl||`assets/icon-${['registration','deposit','connect','activate'][i]}.webp`;c.querySelector('.state').textContent=({completed:'تأیید شد',pending:i===2?'اتصال اعلام شد':'در انتظار تأیید',rejected:'نیازمند اصلاح',available:'آماده شروع',locked:'قفل'})[s]||'قفل';const b=c.querySelector('button');b.disabled=i>n||s==='completed'||(s==='pending'&&i!==0);b.textContent=s==='completed'?'✓':s==='pending'?(i===0?'بررسی خودکار':i===2?'ثبت شد':'…'):i>n?'🔒':s==='rejected'?'ارسال مجدد':i===0?'شروع':'ادامه'});
document.querySelectorAll('.timeline i').forEach((d,i)=>{d.classList.toggle('active',i===n&&n<3);d.classList.toggle('done',journeyFinished(KEYS[i]))});$('flowNote').textContent=count===3?'مسیر تکمیل شد؛ اتصال توسط کاربر اعلام شده است.':`مرحله قابل انجام: ${config.steps[n]?.title||'—'} — مرحله بعد پس از تأیید باز می‌شود.`}
async function refresh(){const d=initData();if(!d){$('flowNote').textContent='این صفحه را از داخل ربات تلگرام باز کنید تا احراز هویت انجام شود.';return}const [c,s]=await Promise.all([fetch(API+'/config',{cache:'no-store'}).then(r=>r.json()),post('/status',{initData:d})]);config=c.config||fallback;states=s.steps||{};$('pageSubtitle').textContent=config.subtitle||'';document.querySelector('.hero-coin').src=config.heroImage||'assets/icon-eplanet.webp';render()}
function openStep(i){const n=next();if(i!==n||i>2||busy)return;active=i;const s=config.steps[i],status=states[KEYS[i]]?.status;$('dialogKicker').textContent=`مرحله ${fa(i+1)} از ۳`;$('dialogTitle').textContent=s.title;$('dialogDescription').textContent=s.description;resetRegOtp();$('submitVerification').textContent=i===0?'ارسال کد تأیید':i===2?'متصل شدم':'درخواست تأیید این مرحله';$('dialogStatus').textContent=i===0?'ایمیل ثبت‌نامی ePlanet را وارد کنید؛ پس از تأیید ایمیل و عضویت، مرحله بعد خودکار باز می‌شود.':i===1?'موجودی حساب به‌صورت خودکار بررسی می‌شود.':i===2?'پس از اتصال در سایت ePlanet، روی متصل شدم بزنید.':status==='rejected'?'درخواست قبلی نیازمند اصلاح است؛ پس از اصلاح دوباره ارسال کنید.':'پس از ارسال، مدیر درخواست شما را بررسی می‌کند.';$('accountField').hidden=i!==0;$('accountId').value='';$('brokerEmailField').hidden=i!==0;$('brokerEmail').value='';const url=i===0?(config.registerUrl||s.externalUrl):s.externalUrl;$('externalAction').hidden=!url;$('externalAction').href=url||'#';
 $('externalAction').textContent=i===2?'اتصال به MMTrade':'رفتن به ePlanet';
 $('stepDialog').toggleAttribute('data-mm-connect-active',i===2);$('submitVerification').hidden=i!==0&&status==='pending';$('stepDialog').showModal();mmStage1Pointer(i===0)}
async function submit(){if(busy)return;if(active===0)return registrationOtpSubmit();const d=initData(),accountId=$('accountId').value.trim(),brokerEmail=$('brokerEmail').value.trim().toLowerCase();if(!d){$('dialogStatus').textContent='احراز هویت تلگرام در دسترس نیست.';return}if(active===0&&!accountId){$('dialogStatus').textContent='شناسه حساب معاملاتی را وارد کنید.';return}if(active===0&&brokerEmail&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(brokerEmail)){$('dialogStatus').textContent='ایمیل ثبت‌نامی ePlanet را درست وارد کنید.';return}busy=true;$('dialogStatus').textContent='در حال ارسال درخواست…';$('submitVerification').disabled=true;$('brokerEmail').disabled=true;$('submitVerification').textContent='در حال ارسال…';try{await post('/submit',{initData:d,step:KEYS[active],...(active===0?{accountId,...(brokerEmail?{brokerEmail}:{})}:{})});$('stepDialog').close();await refresh()}catch(e){$('dialogStatus').textContent=e.data?.error==='request_already_pending'?'درخواست شما قبلاً ثبت شده است.':e.data?.error==='account_id_unavailable'?'این حساب قابل ثبت نیست؛ با پشتیبانی تماس بگیرید.':e.data?.error==='step_not_available'?'این مرحله هنوز برای شما فعال نیست.':'ارسال درخواست ناموفق بود؛ اتصال را بررسی کنید.'}finally{busy=false;$('submitVerification').disabled=false;$('brokerEmail').disabled=false;$('submitVerification').textContent=active===2?'متصل شدم':'درخواست تأیید این مرحله'}}
// MMTRADE_STAGE1_OTP_AUTO
let regOtp=false;
const regField=document.createElement('div');
regField.id='mmtradeOtpField';regField.hidden=true;regField.style.margin='12px 0';
const regLabel=document.createElement('label');regLabel.htmlFor='mmtradeRegOtp';regLabel.textContent='کد ۶ رقمی ارسال‌شده به ایمیل';
const regInput=document.createElement('input');regInput.id='mmtradeRegOtp';regInput.type='text';regInput.inputMode='numeric';regInput.autocomplete='one-time-code';regInput.maxLength=6;regInput.dir='ltr';regInput.style.width='100%';regInput.style.marginTop='8px';regInput.placeholder='000000';
const regResend=document.createElement('button');regResend.id='mmtradeOtpResend';regResend.type='button';regResend.textContent='ارسال مجدد / تغییر ایمیل';regResend.style.marginTop='8px';
for(const el of [regField,regLabel,regInput,regResend]){
 el.style.setProperty('pointer-events','auto','important');
}
regField.append(regLabel,regInput,regResend);$('brokerEmailField').insertAdjacentElement('afterend',regField);
function resetRegOtp(){regOtp=false;regInput.value='';regField.hidden=true;$('accountId').disabled=false;$('brokerEmail').disabled=false;}
regResend.onclick=()=>{if(busy)return;resetRegOtp();$('submitVerification').textContent='ارسال کد تأیید';$('dialogStatus').textContent='برای ارسال مجدد، حداقل ۶۰ ثانیه از ارسال قبلی بگذرد.';};
async function regPost(path,data){const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),30000);try{const r=await fetch(API+path,{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'content-type':'application/json'},body:JSON.stringify(data),signal:ctl.signal});const j=await r.json().catch(()=>({}));if(!r.ok)throw Object.assign(Error(j.error||'HTTP_ERROR'),{data:j});return j;}finally{clearTimeout(timer);}}
async function registrationOtpSubmit(){
 if(busy)return;
    if(active!==0||next()!==0){
        $('dialogStatus').textContent='وضعیت مرحله تغییر کرده است؛ صفحه را تازه کنید.';
        return;
    }
 const d=initData(),accountId=$('accountId').value.trim(),brokerEmail=$('brokerEmail').value.trim().toLowerCase();
 const code=regInput.value.replace(/[۰-۹]/g,x=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(x))).replace(/[٠-٩]/g,x=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(x))).trim();
 if(!d){$('dialogStatus').textContent='از داخل ربات تلگرام وارد شوید.';return;}
 if(!regOtp&&(!accountId||!/^\S+@\S+\.\S+$/.test(brokerEmail))){$('dialogStatus').textContent='شناسه حساب و ایمیل ePlanet را وارد کنید.';return;}
 if(regOtp&&!/^\d{6}$/.test(code)){$('dialogStatus').textContent='کد ۶ رقمی را وارد کنید.';return;}
 $('dialogStatus').textContent='درخواست در حال ارسال به سرور…';
    busy=true;$('submitVerification').disabled=true;$('accountId').disabled=true;$('brokerEmail').disabled=true;regInput.disabled=true;regResend.disabled=true;$('submitVerification').textContent='در حال بررسی…';
 try{
  const r=regOtp?await regPost('/registration/confirm',{initData:d,code}):await regPost('/submit',{initData:d,step:'registration',accountId,brokerEmail});
  if(r.status==='otp_required'){regOtp=true;regField.hidden=false;$('dialogStatus').textContent='کد تأیید به ایمیل شما ارسال شد. کد را وارد کنید.';regInput.focus();}
  else if(r.status==='approved'){resetRegOtp();$('stepDialog').close();await refresh();}
  else throw Error('UNEXPECTED_RESPONSE');
 }catch(e){const key=e.data?.error;const msg={invalid_otp:'کد وارد شده صحیح نیست.',registration_restart:'اعتبار کد پایان یافته است؛ کد جدید دریافت کنید.',registration_retry_later:'برای ارسال مجدد صبر کنید؛ سقف ارسال روزانه نیز محدود است.',registration_mail_unavailable:'ارسال ایمیل فعلاً امکان‌پذیر نیست. بعداً دوباره تلاش کنید.',registration_broker_unavailable:'بروکر فعلاً پاسخ نمی‌دهد؛ دوباره کد دریافت کنید.',registration_partner_unconfirmed:'عضویت این ایمیل در مجموعه تأیید نشد.',account_id_unavailable:'این شماره حساب قبلاً ثبت شده است؛ با پشتیبانی تماس بگیرید.',registration_identity_in_use:'این ایمیل قبلاً به حساب دیگری متصل شده است.',step_not_available:'وضعیت مرحله تغییر کرده است؛ صفحه را تازه کنید.'};
 if(['registration_restart','registration_broker_unavailable','registration_partner_unconfirmed','registration_identity_in_use','account_id_unavailable'].includes(key))resetRegOtp();
 $('dialogStatus').textContent=msg[key]||'بررسی انجام نشد؛ دوباره تلاش کنید.';
 }finally{busy=false;$('submitVerification').disabled=false;regInput.disabled=false;regResend.disabled=false;if(regOtp&&!regField.hidden)regInput.focus();$('accountId').disabled=regOtp;$('brokerEmail').disabled=regOtp;$('submitVerification').textContent=regOtp?'تأیید کد و عضویت':'ارسال کد تأیید';}
}


/* MMTRADE_THREE_STEP_FLOW */
document.querySelectorAll('.step-card')[3]?.remove();
document.querySelectorAll('.timeline i')[3]?.remove();

const timeline3=document.querySelector('.timeline');
if(timeline3)timeline3.style.gridTemplateColumns='repeat(3,minmax(0,1fr))';

const counter3=$('doneCount')?.parentElement;
if(counter3){
 const walker=document.createTreeWalker(counter3,NodeFilter.SHOW_TEXT);
 while(walker.nextNode()){
  const t=walker.currentNode;
  if(t.parentElement===$('doneCount'))continue;
  t.nodeValue=t.nodeValue.replace(/از\s*[۴4]/g,'از ۳')
    .replace(/\/\s*[۴4]/g,'/ ۳');
  if(/^[۴4]$/.test(t.nodeValue.trim()))
   t.nodeValue=t.nodeValue.replace(/[۴4]/,'۳');
 }
}

window.mmtradeConnectDispatch=function(){
 if(active!==2||busy||!$('stepDialog').open)return false;
 submit().catch(()=>{
  $('dialogStatus').textContent='ثبت اتصال انجام نشد؛ دوباره تلاش کنید.';
 });
 return true;
};

$('stepDialog').addEventListener('close',()=>{
 if(!$('stepDialog').open)
  $('stepDialog').removeAttribute('data-mm-connect-active');
});

document.querySelectorAll('.step-card').forEach((c,i)=>{c.querySelector('button').onclick=()=>openStep(i);c.onclick=e=>{if(!e.target.closest('button'))openStep(i)}});$('submitVerification').onclick=submit;

/* MMTRADE_STAGE1_POINTER_FIX */
let mmStage1PointerSaved = null;

function mmStage1Pointer(enable){
    $('stepDialog').toggleAttribute('data-mm-otp-active',enable);
    if(enable)setTimeout(()=>{
        const b=$('submitVerification'),r=b.getBoundingClientRect();
        const x=r.left+r.width/2,y=r.top+r.height/2;
        if(!$('stepDialog').open||busy||active!==0)return;
        if(x<0||y<0||x>=innerWidth||y>=innerHeight)return;
        const hit=document.elementFromPoint(x,y);
        if(!hit||!b.contains(hit)){
            $('dialogStatus').textContent='خطای تعامل دکمه: HIT_TEST_BLOCKED';
        }
    },350);

    const btn = $('submitVerification');

    if(enable){
        if(!mmStage1PointerSaved){
            mmStage1PointerSaved = {
                value:btn.style.getPropertyValue('pointer-events'),
                priority:btn.style.getPropertyPriority('pointer-events')
            };
        }

        btn.style.setProperty(
            'pointer-events','auto','important'
        );
    }else if(mmStage1PointerSaved){
        const p = mmStage1PointerSaved;

        if(p.value){
            btn.style.setProperty(
                'pointer-events',p.value,p.priority
            );
        }else{
            btn.style.removeProperty('pointer-events');
        }

        mmStage1PointerSaved = null;
    }
}

$('stepDialog').addEventListener('close',()=>{
    if(!$('stepDialog').open)
        mmStage1Pointer(false);
});

window.mmtradeOtpDispatch=function(){
        if(active!==0||busy||!$('stepDialog').open)return false;
        submit().catch(()=>{
            $('dialogStatus').textContent='خطای اجرای فرم؛ دوباره تلاش کنید.';
        });
        return true;
    };

window.addEventListener('click',function(e){
    const btn = $('submitVerification');

    if(active!==0 ||
       !$('stepDialog').open ||
       btn.disabled || btn.hidden ||
       !btn.contains(e.target))
        return;

    e.preventDefault();
    e.stopImmediatePropagation();

    if(!busy)submit();
},true);
/* MMTRADE_STAGE1_POINTER_FIX_END */


if(window.Telegram?.WebApp){Telegram.WebApp.ready();Telegram.WebApp.expand()}
(async()=>{try{const r=await fetch(API+'/config',{cache:'no-store'});const j=await r.json();config=j.config||fallback;await refresh()}catch{$('flowNote').textContent='سرویس ePlanet در دسترس نیست. لطفاً بعداً تلاش کنید.'}})();
