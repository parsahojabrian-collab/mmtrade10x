/* MMTrade R3 isolated proof of concept. No publish endpoint, no live API calls. */
(() => {
  'use strict';
  const STORAGE_KEY = 'mmtrade-studio-r3-preview-v1';
  const $ = id => document.getElementById(id);
  const on = (id, event, fn) => $(id).addEventListener(event, fn);
  const notice = message => {
    const el = $('toast'); el.textContent = message; el.hidden = false;
    window.clearTimeout(notice._timer); notice._timer = window.setTimeout(() => {el.hidden = true;}, 3800);
  };
  const download = (name, value, type) => {
    const blob = new Blob([value], {type});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1200);
  };
  const initialMarkup = `
    <main class="mm-page" dir="rtl">
      <header class="mm-nav"><div class="mm-logo">MM<span>TRADE</span><sup>10X</sup></div><nav>خانه <span>چالش 10X</span> آموزش‌ها <span>پشتیبانی</span></nav><div class="mm-login">ورود / ثبت‌نام</div></header>
      <section class="mm-hero">
        <div class="mm-glow"></div><div class="mm-label">✦ THE NEXT LEVEL OF TRADING</div>
        <h1>مسیر موفقیتت رو<br/><em>۱۰ برابر</em> قدرتمندتر بساز</h1>
        <p>چالش MMTrade 10X؛ مسیر یادگیری، پیشرفت و تجربه ترید در یک محیط حرفه‌ای.</p>
        <a href="#" class="mm-cta">شروع چالش 10X ←</a>
        <div class="mm-metrics"><div><strong>10X</strong><small>CHALLENGE</small></div><div><strong>R3</strong><small>DESIGN PREVIEW</small></div><div><strong>24/7</strong><small>EXPERIENCE</small></div></div>
      </section><section class="mm-section"><p>MMTRADE10X ECOSYSTEM</p><h2>بخش‌های مسیر پیشرفت</h2><div class="mm-cards"><article><b>01</b><h3>آموزش قدم به قدم</h3><p>یادگیری ساختارمند با مسیر قابل پیگیری</p></article><article><b>02</b><h3>چالش 10X</h3><p>تمرین، رشد و بررسی عملکرد</p></article><article><b>03</b><h3>اتصال ePlanet</h3><p>مدیریت مسیر اتصال و راهنما</p></article></div></section>
    </main>`;
  const initialCss = `
    *{box-sizing:border-box}body{margin:0;background:#06100f;color:#eaf5f0;font-family:Tahoma,Arial,sans-serif}.mm-page{min-height:100vh;background:radial-gradient(ellipse at 48% 22%,#173d32 0%,#07110f 47%,#050b0b 100%);overflow:hidden}.mm-nav{padding:24px 6%;display:flex;gap:20px;align-items:center;justify-content:space-between;border-bottom:1px solid #254339}.mm-logo{font-weight:900;font-size:24px;letter-spacing:1px;direction:ltr}.mm-logo span{color:#1cd3a0}.mm-logo sup{font-size:9px;color:#e0bc75;margin-left:5px}.mm-nav nav{display:flex;gap:25px;color:#b6c9c2;font-size:12px}.mm-login{background:#10281e;border:1px solid #30654c;padding:9px 16px;border-radius:8px;font-size:12px}.mm-hero{position:relative;text-align:center;padding:112px 15px 85px}.mm-glow{pointer-events:none;position:absolute;width:430px;height:220px;border-radius:50%;background:#12b78c;opacity:.12;filter:blur(85px);top:20px;left:calc(50% - 215px)}.mm-label{position:relative;display:inline-block;color:#dabb81;letter-spacing:4px;font:10px Arial;margin-bottom:25px}.mm-hero h1{position:relative;margin:0 auto 20px;font-weight:900;font-size:clamp(32px,5vw,59px);line-height:1.55;max-width:810px}.mm-hero h1 em{font-style:normal;background:linear-gradient(90deg,#18bd8f,#99efcc);-webkit-background-clip:text;background-clip:text;color:transparent}.mm-hero p{position:relative;color:#a5c3b7;max-width:540px;margin:0 auto 28px;line-height:2}.mm-cta{display:inline-block;text-decoration:none;color:#021810;background:linear-gradient(105deg,#12a981,#39dcb1);padding:15px 30px;border-radius:9px;font-weight:800;box-shadow:0 12px 35px #07a57932}.mm-metrics{display:flex;justify-content:center;gap:60px;margin:70px auto 0;direction:ltr}.mm-metrics div{display:grid;gap:3px}.mm-metrics strong{font:700 27px Arial;color:#f0d7a6}.mm-metrics small{font:9px Arial;color:#92b0a3;letter-spacing:2px}.mm-section{border-top:1px solid #254237;padding:52px 7% 80px;text-align:center}.mm-section>p{font:10px Arial;color:#bd9f68;letter-spacing:3px}.mm-section h2{font-size:27px}.mm-cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:15px;margin-top:25px}.mm-cards article{text-align:right;padding:25px;background:linear-gradient(125deg,#132b25,#0c1816);border:1px solid #2a5444;border-radius:14px}.mm-cards b{font:22px Arial;color:#ceb47e}.mm-cards h3{font-size:16px}.mm-cards p{color:#9eb8ae;line-height:1.9;font-size:12px}@media(max-width:600px){.mm-nav nav{display:none}.mm-hero{padding-top:70px}.mm-metrics{gap:20px}.mm-cards{grid-template-columns:1fr}}`;
  let editor;
  let isPreview = false;
  try {
    if (!window.grapesjs) throw new Error('موتور GrapesJS بارگذاری نشد؛ اتصال به CDN را بررسی کنید.');
    editor = window.grapesjs.init({
      container: '#gjs', height: '100%', width: 'auto', fromElement: false,
      storageManager: false, noticeOnUnload: false, showOffsets: true, allowScripts: false,
      panels: {defaults: []},
      components: initialMarkup, style: initialCss,
      canvas: {styles: []},
      deviceManager: {devices: [
        {id: 'desktop', name: 'Desktop', width: ''},
        {id: 'tablet', name: 'Tablet', width: '768px', widthMedia: '992px'},
        {id: 'mobile', name: 'Mobile', width: '375px', widthMedia: '575px'}
      ]},
      blockManager: {appendTo: '#blocks', blocks: [
        {id:'text',label:'متن',category:'Basic',content:'<div style="padding:14px">متن جدید را اینجا وارد کنید</div>'},
        {id:'heading',label:'عنوان',category:'Basic',content:'<h2>عنوان جدید</h2>'},
        {id:'image',label:'تصویر',category:'Media',content:{type:'image'}},
        {id:'button',label:'دکمه',category:'Basic',content:'<a href="#" style="display:inline-block;padding:12px 20px;background:#13b58a;color:#05221a;border-radius:8px;text-decoration:none">دکمه جدید</a>'},
        {id:'section',label:'بخش',category:'Layout',content:'<section style="padding:55px 25px;background:#112823;min-height:180px"><h2>بخش جدید</h2><p>محتوای بخش</p></section>'},
        {id:'columns',label:'دو ستون',category:'Layout',content:'<div style="display:flex;gap:15px;padding:15px"><div style="flex:1;padding:35px;background:#132922">ستون اول</div><div style="flex:1;padding:35px;background:#132922">ستون دوم</div></div>'},
        {id:'divider',label:'جداکننده',category:'Basic',content:'<hr style="border:0;border-top:1px solid #426558;margin:25px 0" />'},
        {id:'card',label:'کارت زمردی',category:'MMTrade',content:'<div style="padding:28px;background:#132c25;border:1px solid #35654f;border-radius:14px"><h3>کارت MMTrade</h3><p>متن توضیحات</p></div>'}
      ]},
      layerManager: {appendTo: '#layers'}, selectorManager: {appendTo: '#selectors'},
      styleManager: {appendTo: '#styles', sectors: [
        {name:'اندازه و چیدمان',open:true,buildProps:['display','position','width','height','max-width','min-height','margin','padding','top','right','bottom','left']},
        {name:'تایپوگرافی',open:true,buildProps:['font-family','font-size','font-weight','line-height','text-align','color','letter-spacing']},
        {name:'پس‌زمینه و کادر',open:false,buildProps:['background-color','background','border','border-radius','box-shadow','opacity']},
        {name:'فلکس',open:false,buildProps:['flex-direction','justify-content','align-items','gap','flex-wrap']}
      ]}, traitManager: {appendTo: '#traits'}
    });
  } catch(err) {
    $('boot-message').textContent = `خطا در راه‌اندازی: ${err.message}`;
    $('boot-message').style.color = '#ffb2a9';
    return;
  }
  $('boot-message').hidden = true;
  const setDraftStatus = value => {$('draft-state').textContent = value;};
  const loadSaved = () => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const obj = JSON.parse(raw);
        if (!obj || typeof obj !== 'object' || !Array.isArray(obj.pages)) throw new Error('ساختار پیش‌نویس معتبر نیست');
        editor.loadProjectData(obj);
        setDraftStatus('Local Draft • بازیابی شد');
        notice('پیش‌نویس محلی بازیابی شد');
      }
    } catch(err) { notice(`پیش‌نویس قبلی بارگذاری نشد: ${err.message}`); }
  };
  editor.on('load',loadSaved);
  editor.on('component:selected', component => {$('selection-state').textContent = `انتخاب: ${component.getName() || component.get('tagName')}`;});
  editor.on('component:deselected',()=>{$('selection-state').textContent = 'هیچ المانی انتخاب نشده';});
  editor.on('update',()=>setDraftStatus('Local Draft • تغییرات ذخیره نشده'));
  document.querySelectorAll('[data-device]').forEach(btn => btn.addEventListener('click',()=>{
    const name = btn.dataset.device;
    editor.setDevice(name==='desktop'?'Desktop':name==='tablet'?'Tablet':'Mobile');
    document.querySelectorAll('[data-device]').forEach(b=>b.classList.toggle('selected',b===btn));
  }));
  document.querySelectorAll('[data-tab]').forEach(btn=>btn.addEventListener('click',()=>{
    document.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('active',b===btn));
    document.querySelectorAll('.inspector-pane').forEach(p=>p.classList.toggle('active',p.id==='pane-'+btn.dataset.tab));
  }));
  on('undo','click',()=>editor.UndoManager.undo());
  on('redo','click',()=>editor.UndoManager.redo());
  on('save','click',()=>{
    try {
      localStorage.setItem(STORAGE_KEY,JSON.stringify(editor.getProjectData()));
      setDraftStatus('Local Draft • ذخیره شد');notice('پیش‌نویس فقط در همین مرورگر ذخیره شد');
    } catch(err) {notice(`ذخیره ناموفق: ${err.message}`);}
  });
  on('toggle-preview','click',()=>{
    isPreview=!isPreview;
    if(isPreview) editor.runCommand('core:preview');
    else editor.stopCommand('core:preview');
    $('toggle-preview').textContent = isPreview?'↩ بازگشت به ویرایش':'◉ پیش‌نمایش';
  });
  on('export-json','click',()=>download('mmtrade-r3-project.json',JSON.stringify(editor.getProjectData(),null,2),'application/json'));
  on('export-html','click',()=>{
    const html = '<!doctype html>\n<html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>MMTrade Draft</title><style>'+editor.getCss()+'</style></head><body>'+editor.getHtml()+'</body></html>';
    download('mmtrade-r3-preview.html',html,'text/html;charset=utf-8');
    notice('فقط HTML/CSS آزمایشی صادر شد؛ بدون JavaScript یا اتصال P74');
  });
  on('import-json','click',()=>$('project-file').click());
  on('project-file','change',async ev=>{
    const file=ev.target.files?.[0];ev.target.value='';if(!file)return;
    if(file.size>2_000_000){notice('حداکثر حجم JSON دو مگابایت است');return;}
    try {
      const data=JSON.parse(await file.text());
      if(!data || typeof data!=='object'|| !Array.isArray(data.pages)) throw new Error('فایل پروژه GrapesJS معتبر نیست');
      if(!window.confirm('پروژه فعلی با فایل انتخاب‌شده جایگزین شود؟'))return;
      editor.loadProjectData(data);setDraftStatus('Local Draft • تغییرات ذخیره نشده');notice('پروژه وارد شد؛ فقط پیش‌نمایش محلی');
    }catch(err){notice(`ورود پروژه ناموفق: ${err.message}`);}
  });
  on('reset','click',()=>{
    if(!window.confirm('پیش‌نویس مرورگر حذف و نمونه اولیه بازنشانی شود؟'))return;
    localStorage.removeItem(STORAGE_KEY);editor.setComponents(initialMarkup);editor.setStyle(initialCss);
    setDraftStatus('Local Draft • بازنشانی شد');notice('نسخه آزمایشی بازنشانی شد');
  });
  document.addEventListener('keydown',ev=>{
    if((ev.ctrlKey||ev.metaKey) && ev.key.toLowerCase()==='s') {ev.preventDefault();$('save').click();}
  });
  window.MMTRADE_R3_PREVIEW = Object.freeze({version:'R3-PREVIEW-R1', publishEnabled:false, p74Connected:false});
})();
