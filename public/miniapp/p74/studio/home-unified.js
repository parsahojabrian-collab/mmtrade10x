/* MMTRADE_HOME_UNIFY_R2 — Home Object tools belong to Visual Studio Home.
   No separate storage: edits flow through existing #p74-home-config and Visual Studio save/publish. */
(()=>{'use strict';
const MARK='#p74-home-config',MODEL=window.MMTradeObjectModel;
const root=document.getElementById('mmvs-home-unified');
if(!root||!MODEL)return;
const $=id=>root.querySelector('#'+id);
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=String(text);return n};
const copy=x=>JSON.parse(JSON.stringify(x));
const limit=(n,min,max)=>Math.min(max,Math.max(min,Number(n)));
const safeLink=s=>{s=String(s||'').trim();if(s.startsWith('/')&&!s.startsWith('//')&&!/[\s<>"']/.test(s))return s;try{const url=new URL(s);if(url.protocol==='https:'&&!url.username&&!url.password)return url.href}catch(_){}return ''};
const linkKeys=['videoUrl','progressHref','ctaHref'];
const labels={image:'تصویر',text:'متن',shape:'شکل',light:'نور',flag:'پرچم'};
const animations={none:'بدون حرکت',float:'شناور',pulse:'ضربان',spin:'چرخش',glow:'درخشش',sway:'تاب',drift:'حرکت آرام','fade-in':'ظاهرشدن','slide-up':'ورود از پایین',twinkle:'چشمک'};
const pageItems=[['brand','برند'],['brand-logo','لوگو'],['brand-name','نام برند','brand'],['brand-sub','زیرعنوان برند','tagline'],['hero','کادر ویدیو'],['hero-copy','متن ویدیو'],['hero-eyebrow','برچسب ویدیو','heroEyebrow'],['hero-title','عنوان ویدیو','heroTitle'],['hero-subtitle','زیرعنوان ویدیو','heroSubtitle'],['hero-underline','خط تزئینی'],['hero-play','دکمه پخش'],['hero-badge','زمان ویدیو','videoDuration'],['journey-title','عنوان مسیر','journeyTitle'],['journey-subtitle','زیرعنوان مسیر','journeySubtitle'],['progress-card','باکس پیشرفت'],['progress-arrow','فلش پیشرفت'],['progress-content','متن پیشرفت'],['progress-title','عنوان پیشرفت','progressTitle'],['progress-ring','درصد پیشرفت'],['cta','دکمه CTA'],['cta-chevron','فلش CTA'],['cta-text','متن CTA','ctaText'],['cta-icon','آیکون CTA'],['nav','نوار پایین'],['nav-item-1','تب اول'],['nav-item-1-text','متن تب اول'],['nav-item-2','تب دوم'],['nav-item-2-text','متن تب دوم'],['nav-item-3','تب سوم'],['nav-item-3-text','متن تب سوم']];
const seed=[['شروع چالش','/miniapp/challenge.html'],['آموزش‌های کلیدی','/miniapp/p74/copytrade-academy/index.html'],['تمرین و اجرا','/miniapp/challenge.html'],['مدیریت ریسک','/miniapp/copy-trading.html'],['رشد و مقیاس','/miniapp/profile.html'],['ماموریت ششم','/miniapp/challenge.html'],['ماموریت هفتم','/miniapp/challenge.html'],['ماموریت هشتم','/miniapp/challenge.html']];
let bridge=null,config=null,active=false,selected='',selectedPage='',loadingMedia=false;
function positions(n){return Array.from({length:n},(_,i)=>{const r=n-1-i,f=r/(n-1);return {top:+(3+r*67/(n-1)).toFixed(2),right:Math.round(12+33*f),width:Math.round(35+13*f),height:+Math.min(13,66/n).toFixed(2)}})}
const stageNum=x=>limit(Math.trunc(Number(x)||5),3,8);
function defaultConfig(){const c={version:74,enabled:true,brand:'MM trade challenge 10x',tagline:'چالش رشد ۱۰ برابری در معاملات',heroEyebrow:'ویدیوی معرفی چالش',heroTitle:'چالش MM',heroSubtitle:'رشد ۱۰ برابری',journeyTitle:'مسیر 10X تو از اینجا شروع می‌شود',journeySubtitle:'یک مسیر مرحله‌به‌مرحله برای رشد مهارت، اعتمادبه‌نفس و سرمایه',videoUrl:'https://dl.namahub.ir/parsahojabrian/W0OGUlGh',videoDuration:'07:46',videoPoster:'/miniapp/p74/assets/hero_poster.webp',videoFrameWidth:92.8,videoFrameHeight:17.1,videoFrameTop:16.5,progressTitle:'پیشرفت شما در چالش',progressHref:'/miniapp/profile.html',ctaText:'مرحله بعدی چالش',ctaHref:'/miniapp/challenge.html',stepCount:5,steps:[],objects:MODEL.normalizeObjects(),backgrounds:{},pageLayout:{},pageStyles:{},nav:[{title:'خانه',href:'/miniapp/index.html'},{title:'آکادمی',href:'/miniapp/academy.html'},{title:'پروفایل',href:'/miniapp/profile.html'}]};c.steps=seed.slice(0,5).map(([title,href],i)=>({title,href,position:positions(5)[i]}));return c}
function normalize(v){const d=defaultConfig();if(!v)return d;if(v.version!==74)throw Error('نسخه ذخیره‌شده هوم قابل ویرایش نیست');
 const cfg={...d,...copy(v)};cfg.stepCount=stageNum(cfg.stepCount);
 cfg.steps=Array.from({length:cfg.stepCount},(_,i)=>({title:seed[i][0],href:seed[i][1],...(cfg.steps?.[i]||{}),position:{...positions(cfg.stepCount)[i],...(cfg.steps?.[i]?.position||{})}}));
 cfg.objects=MODEL.normalizeObjects(v.objects);cfg.backgrounds=MODEL.backgrounds(v.backgrounds);cfg.nav=Array.from({length:3},(_,i)=>({...d.nav[i],...(cfg.nav?.[i]||{})}));cfg.pageLayout=cfg.pageLayout&&typeof cfg.pageLayout==='object'?cfg.pageLayout:{};cfg.pageStyles=cfg.pageStyles&&typeof cfg.pageStyles==='object'?cfg.pageStyles:{};
 return cfg}
function configFromBlocks(blocks){const entries=(blocks||[]).filter(b=>b?.type==='element'&&b.selector===MARK);
 if(entries.length>1)throw Error('دو تنظیمات تکراری هوم پیدا شد؛ ذخیره متوقف شد');if(!entries.length)return null;
 try{return JSON.parse(entries[0].text)}catch(_){throw Error('JSON تنظیمات هوم نامعتبر است')}}
function notify(msg,error=false){const n=$('mmvs-home-status');n.textContent=msg;n.dataset.error=error?'1':'0';if(error)bridge?.toast?.(msg,true)}
function validate(cfg){if(cfg.version!==74||cfg.steps.length!==cfg.stepCount)throw Error('تعداد مراحل Home معتبر نیست');
 if(!MODEL.assetUrl(cfg.videoPoster))throw Error('آدرس پوستر مجاز نیست');
 for(const [key,min,max] of [['videoFrameWidth',60,100],['videoFrameHeight',8,32],['videoFrameTop',4,42]])if(!Number.isFinite(Number(cfg[key]))||Number(cfg[key])<min||Number(cfg[key])>max)throw Error('ابعاد پوستر از محدوده مجاز خارج است');
 for(const key of linkKeys)if(!safeLink(cfg[key]))throw Error('لینک '+key+' نامعتبر است');
 for(const s of cfg.steps){if(!s.title?.trim()||!safeLink(s.href))throw Error('عنوان یا لینک یکی از پله‌ها نامعتبر است');
  const p=s.position;if(!p||!['top','right','width','height'].every(k=>Number.isFinite(Number(p[k]))))throw Error('مختصات پله معتبر نیست');
  if(p.width<18||p.width>95||p.height<7||p.height>28||p.right<0||p.right+p.width>100.02||p.top<-(50/28*100)-.02||p.top+p.height>(50/28*100)+.02)throw Error('ابعاد یا موقعیت دکمه خارج از محدوده است')}
 for(const n of cfg.nav)if(!safeLink(n.href))throw Error('لینک منو نامعتبر است');
 return MODEL.validateConfig(cfg)}
function write(){if(!active||!bridge)return false;try{validate(config);bridge.setConfig(copy(config));notify('ویرایش در پیش‌نویس استودیو ثبت شد؛ برای اعمال عمومی ذخیره و انتشار را بزن.');return true}catch(e){notify(e.message,true);return false}}
function apply(change,{redraw=false}={}){const old=copy(config);try{change();if(!write()){config=old;return false}if(redraw)render();return true}catch(e){config=old;notify(e.message,true);return false}}
function group(title,open=false){const d=el('details','mmvs-home-group');d.open=open;d.append(el('summary','',title));root.querySelector('#mmvs-home-tools').append(d);return d}
function field(parent,title,obj,key,options={}){
 const lab=el('label','mmvs-home-field');lab.append(el('span','',title));let input;
 if(options.choices){input=el('select');for(const [v,label] of options.choices){const opt=el('option','',label);opt.value=String(v);input.append(opt)}}
 else if(options.type==='textarea'){input=el('textarea');input.rows=2}
 else{input=el('input');input.type=options.type==='color'?'color':options.type==='number'?'number':'text';if(input.type==='number'){input.min=String(options.min??0);input.max=String(options.max??100);input.step=String(options.step??1)}input.maxLength=options.maxLength||360}
 input.value=obj[key]??'';
 const commit=()=>{const prior=obj[key];let value=input.type==='number'?Number(input.value):input.value;if(input.type==='number'&&!Number.isFinite(value))return notify('عدد نامعتبر',true);if(input.type==='number')value=limit(value,Number(input.min),Number(input.max));
  if(options.url&&!safeLink(value)){input.value=String(prior??'');return notify('فقط آدرس داخلی یا HTTPS مجاز است',true)}
  if(options.asset&&!MODEL.assetUrl(value)){input.value=String(prior??'');return notify('مسیر تصویر معتبر نیست',true)}
  if(String(prior??'')===String(value))return;
  if(!apply(()=>{obj[key]=value})){input.value=String(prior??'')}else if(input.type==='number')input.value=String(value);
 };
 input.addEventListener('change',commit);lab.append(input);parent.append(lab);return input
}
function action(parent,label,fn,cls='minor'){const b=el('button',cls,label);b.type='button';b.onclick=fn;parent.append(b);return b}
function row(parent){const r=el('div','mmvs-home-actions');parent.append(r);return r}
function textPanel(){const d=group('محتوا، لینک‌ها و تنظیمات هوم',false);
 field(d,'نام برند',config,'brand');field(d,'زیرعنوان برند',config,'tagline');
 for(const [k,t] of [['heroEyebrow','برچسب ویدیو'],['heroTitle','عنوان ویدیو'],['heroSubtitle','توضیح ویدیو'],['videoUrl','لینک ویدیو'],['videoDuration','زمان ویدیو'],['journeyTitle','عنوان مسیر چالش'],['journeySubtitle','توضیح مسیر'],['progressTitle','عنوان پیشرفت'],['progressHref','لینک پیشرفت'],['ctaText','متن CTA'],['ctaHref','لینک CTA']])field(d,t,config,k,{url:linkKeys.includes(k)});
 const checkbox=el('label','mmvs-home-check'),cb=el('input');cb.type='checkbox';cb.checked=config.enabled!==false;cb.addEventListener('change',()=>apply(()=>config.enabled=cb.checked));checkbox.append(cb,el('span','','نمایش هوم P74 پس از انتشار'));d.append(checkbox);
 const nav=el('h4','','نوار پایین هوم');d.append(nav);config.nav.forEach((item,i)=>{const x=el('fieldset');x.append(el('legend','',`آیتم ${i+1}`));field(x,'عنوان',item,'title');field(x,'لینک',item,'href',{url:true});d.append(x)})
}
function posterPanel(){const d=group('پوستر ویدیو، اندازه و موقعیت',false);const img=el('img','mmvs-home-poster');img.src=config.videoPoster;img.alt='پوستر فعلی';d.append(img);
 field(d,'مسیر پوستر',config,'videoPoster',{asset:true});
 for(const [k,t,min,max] of [['videoFrameWidth','عرض کادر ویدیو (%)',60,100],['videoFrameHeight','ارتفاع کادر (%)',8,32],['videoFrameTop','فاصله از بالای صفحه (%)',4,42]])field(d,t,config,k,{type:'number',min,max,step:.1});
 const file=el('input');file.type='file';file.accept='image/*,.heic,.heif,.avif,.bmp,.tif,.tiff,.gif';file.hidden=true;
 action(d,'آپلود پوستر جدید',()=>file.click());file.onchange=async()=>{const f=file.files?.[0];if(!f)return;try{const url=await upload(f,'object');if(apply(()=>config.videoPoster=url)){img.src=url;render()}}catch(e){notify('آپلود پوستر: '+e.message,true)}finally{file.value=''}};d.append(file)
}
function stepsPanel(){const d=group('پله‌های کوه و دکمه‌های مراحل',false);const ctr=row(d);
 action(ctr,'− کاهش پله',()=>setCount(config.stepCount-1));ctr.append(el('strong','',`${config.stepCount} پله`));action(ctr,'+ افزایش پله',()=>setCount(config.stepCount+1));
 action(ctr,'چیدمان خودکار دکمه‌ها',()=>{apply(()=>{const pos=positions(config.stepCount);config.steps.forEach((s,i)=>s.position=pos[i])},{redraw:true})});
 config.steps.forEach((s,i)=>{const box=el('details','mmvs-home-step');box.append(el('summary','',`مرحله ${i+1}: ${s.title}`));field(box,'عنوان',s,'title');field(box,'لینک مقصد',s,'href',{url:true});
 for(const [k,label,min,max] of [['top','فاصله از بالا (%)',-178.57,171.57],['right','فاصله از راست (%)',0,100],['width','عرض (%)',18,95],['height','ارتفاع (%)',7,28]])field(box,label,s.position,k,{type:'number',min,max,step:.1});d.append(box)})
}
function setCount(n){if(n<3||n>8)return notify('تعداد پله باید بین ۳ تا ۸ باشد',true);apply(()=>{const prev=config.steps,auto=positions(n);config.stepCount=n;config.steps=Array.from({length:n},(_,i)=>prev[i]?copy(prev[i]):{title:seed[i][0],href:seed[i][1],position:auto[i]})},{redraw:true})}
function assetLibrary(onPick){const dialog=el('div','mmvs-home-modal'),panel=el('section','mmvs-home-modal-panel');dialog.append(panel);panel.append(el('h3','','کتابخانه تصاویر MMTrade'));const filter=el('input');filter.type='search';filter.placeholder='جست‌وجوی تصویر';panel.append(filter);
 const select=el('select');for(const [v,t] of [['all','همه تصاویر'],['uploads','آپلودها'],['academy','آکادمی'],['site','سایت']]){const op=el('option','',t);op.value=v;select.append(op)}panel.append(select);
 const results=el('div','mmvs-home-gallery');panel.append(results);const footer=row(panel);const info=el('small','','');const prev=action(footer,'قبلی',()=>{pageNo--;load()});const next=action(footer,'بعدی',()=>{pageNo++;load()});footer.append(info);action(footer,'بستن',()=>dialog.remove());let pageNo=1,serial=0;
 async function load(){const request=++serial;results.replaceChildren();info.textContent='در حال دریافت…';try{const qs=new URLSearchParams({page:String(pageNo),limit:'36',group:select.value,search:filter.value.trim()});const data=await bridge.fetchLibrary(qs);if(request!==serial||!dialog.isConnected)return;
 const items=Array.isArray(data.items)?data.items:Array.isArray(data.files)?data.files:Array.isArray(data.results)?data.results:Array.isArray(data.data?.items)?data.data.items:[];
 for(const item of items){let url='';try{const raw=new URL(item.url,location.origin);if(raw.origin===location.origin)url=MODEL.assetUrl(decodeURIComponent(raw.pathname))}catch(_){ }if(!url)continue;const tile=el('button','mmvs-home-gallery-item');tile.type='button';const img=el('img');img.src=url;img.alt=String(item.name||'');img.loading='lazy';tile.append(img,el('small','',String(item.name||url).slice(0,45)));tile.onclick=()=>{if(onPick(url))dialog.remove()};results.append(tile)}
 const total=Number(data.total??data.totalCount??data.pagination?.total??data.data?.total??NaN);prev.disabled=pageNo<=1;next.disabled=Number.isFinite(total)?pageNo*36>=total:items.length<36;info.textContent=`صفحه ${pageNo} · ${items.length} تصویر`;
 }catch(e){info.textContent=e.message}}
 filter.onchange=()=>{pageNo=1;load()};select.onchange=()=>{pageNo=1;load()};dialog.onclick=e=>{if(e.target===dialog)dialog.remove()};document.body.append(dialog);load()
}
function backgroundsPanel(){const d=group('پس‌زمینه مستقل برای هر تعداد پله',false);
 const label=el('p','mmvs-home-hint',`پس‌زمینه مخصوص ${config.stepCount} پله`);d.append(label);
 const current=el('input');current.readOnly=true;current.value=config.backgrounds?.[String(config.stepCount)]||'(پس‌زمینه پیش‌فرض تصویر کوه)';d.append(current);
 const actions=row(d);action(actions,'انتخاب از کتابخانه',()=>assetLibrary(url=>{if(apply(()=>config.backgrounds[String(config.stepCount)]=url)){render();return true}return false}));
 const file=el('input');file.type='file';file.accept='image/*,.heic,.heif,.avif,.bmp,.tif,.tiff,.gif';file.hidden=true;action(actions,'آپلود پس‌زمینه',()=>file.click());file.onchange=async()=>{const f=file.files?.[0];if(!f)return;try{const url=await upload(f,'background');if(apply(()=>config.backgrounds[String(config.stepCount)]=url))render()}catch(e){notify(e.message,true)}finally{file.value=''}};d.append(file);
 action(actions,'بازنشانی تصویر پیش‌فرض',()=>{apply(()=>delete config.backgrounds[String(config.stepCount)],{redraw:true})},'minor');
 for(const n of MODEL.sequence()){const b=el('small','mmvs-home-hint',`${n} پله: ${config.backgrounds[String(n)]||'تصویر پیش‌فرض'}`);d.append(b)}
}
function addObject(type,src=''){if(config.objects.length>=48)return notify('حداکثر ۴۸ آبجکت مجاز است',true);apply(()=>{const o=MODEL.make(type);if(src)o.src=src;config.objects.push(o);selected=o.id},{redraw:true})}
function objectsPanel(){const d=group('آبجکت‌ها، لایه‌ها و انیمیشن‌ها',true);d.id='mmvs-home-objects';
 const controls=row(d);for(const [type,name] of Object.entries(labels))action(controls,'+ '+name,()=>addObject(type));
 const file=el('input');file.type='file';file.accept='image/*,.heic,.heif,.avif,.bmp,.tif,.tiff,.gif';file.hidden=true;
 action(controls,'آپلود PNG / آبجکت',()=>file.click());file.onchange=async()=>{const f=file.files?.[0];if(!f)return;try{const url=await upload(f,'object');addObject('image',url)}catch(e){notify(e.message,true)}finally{file.value=''}};d.append(file);
 const built=row(d);for(const [name,url,width,height] of [['مکعب MM','/miniapp/p74/assets/cube.webp',20,12],['مکعب کوچک','/miniapp/p74/assets/cube.webp',8,5],['سکه MM','/miniapp/p74/assets/coin.webp',20,12]])action(built,name,()=>{if(config.objects.length>=48)return notify('حداکثر ۴۸ آبجکت',true);apply(()=>{const o=MODEL.make('image');Object.assign(o,{name,src:url,w:width,h:height,animation:'float'});config.objects.push(o);selected=o.id},{redraw:true})});
 const list=el('div','mmvs-home-object-list');d.append(list);for(const o of [...config.objects].sort((a,b)=>b.z-a.z)){
 const r=row(list),choose=action(r,(o.visible?'◉ ':'○ ')+o.name,()=>{selected=o.id;render()});choose.classList.toggle('active',selected===o.id);
 action(r,o.visible?'مخفی':'نمایش',()=>apply(()=>o.visible=!o.visible,{redraw:true}));action(r,'↑',()=>apply(()=>o.z=Math.min(99,o.z+1),{redraw:true}));action(r,'↓',()=>apply(()=>o.z=Math.max(0,o.z-1),{redraw:true}));}
 const o=config.objects.find(x=>x.id===selected);if(!o){d.append(el('p','mmvs-home-hint','آبجکتی انتخاب نشده است. از فهرست انتخاب یا اضافه کن.'));return}
 const inspect=el('fieldset','mmvs-home-inspect');inspect.append(el('legend','',`${o.name} · ${labels[o.type]}`));
 field(inspect,'نام آبجکت',o,'name',{maxLength:48});
 if(o.type==='text'||o.type==='flag')field(inspect,'متن',o,'content',{maxLength:120});
 if(o.type==='image'){field(inspect,'تصویر (مسیر سرور)',o,'src',{asset:true});action(inspect,'انتخاب تصویر از کتابخانه',()=>assetLibrary(url=>apply(()=>o.src=url,{redraw:true})));}
 if(['text','flag','light','shape'].includes(o.type))field(inspect,'رنگ',o,'color',{type:'color'});
 if(o.type==='shape')field(inspect,'نوع شکل',o,'shape',{choices:MODEL.SHAPES.map(s=>[s,({rectangle:'مستطیل',circle:'دایره',line:'خط'})[s]])});
 const nums=el('div','mmvs-home-grid');inspect.append(nums);
 for(const [k,t,min,max,step] of [['x','X افقی (%)',0,98,.5],['y','Y عمودی (%)',0,99,.5],['w','عرض (%)',2,100,.5],['h','ارتفاع (%)',1,100,.5],['rotation','چرخش (°)',-360,360,1],['opacity','شفافیت',0,1,.05],['z','Z لایه',0,99,1]])field(nums,t,o,k,{type:'number',min,max,step});
 field(inspect,'انیمیشن',o,'animation',{choices:MODEL.ANIMATIONS.map(x=>[x,animations[x]])});field(inspect,'مدت حرکت (ثانیه)',o,'duration',{type:'number',min:.3,max:30,step:.1});field(inspect,'تأخیر حرکت (ثانیه)',o,'delay',{type:'number',min:0,max:30,step:.1});
 const vis=el('fieldset');vis.append(el('legend','','نمایش آبجکت در نسخه‌های کوه'));const all=el('label','mmvs-home-check'),check=el('input');check.type='checkbox';check.checked=o.stages==='all';check.onchange=()=>apply(()=>o.stages=check.checked?'all':[config.stepCount],{redraw:true});all.append(check,el('span','','همه پله‌ها'));vis.append(all);
 if(o.stages!=='all')for(const n of MODEL.sequence()){const lab=el('label','mmvs-home-check'),cb=el('input');cb.type='checkbox';cb.checked=o.stages.includes(n);cb.onchange=()=>apply(()=>{o.stages=cb.checked?[...new Set([...o.stages,n])].sort():o.stages.filter(x=>x!==n)},{redraw:true});lab.append(cb,el('span','',n+' پله'));vis.append(lab)}inspect.append(vis);
 const tools=row(inspect);action(tools,'کپی آبجکت',()=>{if(config.objects.length>=48)return notify('حداکثر ۴۸ آبجکت',true);apply(()=>{const duplicate=MODEL.normalizeObject({...o,id:'o'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),name:o.name+' کپی',x:Math.min(100-o.w,o.x+3),y:Math.min(100-o.h,o.y+3)},config.objects.length);if(!duplicate)throw Error('آبجکت قابل کپی نیست');config.objects.push(duplicate);selected=duplicate.id},{redraw:true})});
 action(tools,'حذف آبجکت',()=>{if(!confirm('آبجکت «'+o.name+'» از پیش‌نویس حذف شود؟'))return;apply(()=>{config.objects=config.objects.filter(x=>x.id!==o.id);selected=''},{redraw:true})},'danger');d.append(inspect)
}
function pagePanel(){const d=group('عناصر داخلی هوم (P74)',false);const top=el('select');const blank=el('option','','انتخاب عنصر');blank.value='';top.append(blank);
 for(const [id,name] of pageItems){const option=el('option','',name);option.value=id;top.append(option)}top.value=selectedPage;top.onchange=()=>{selectedPage=top.value;render();bridge?.selectElement?.(selectedPage)};d.append(top);
 const def=pageItems.find(x=>x[0]===selectedPage);if(!def)return;
 const key=def[2];if(key){const target=config;if(key)field(d,'محتوای متن',target,key)}
 const raw=config.pageLayout?.[def[0]]||{x:0,y:0,w:20,h:10};const geo={...raw};const g=el('fieldset','mmvs-home-inspect');g.append(el('legend','','مختصات داخل هوم'));
 for(const [key,title,min,max] of [['x','X (%)',0,99],['y','Y (%)',0,99],['w','عرض (%)',1,100],['h','ارتفاع (%)',1,100]]){
 const n=el('label','mmvs-home-field');n.append(el('span','',title));const input=el('input');input.type='number';input.min=String(min);input.max=String(max);input.step='.1';input.value=String(geo[key]??0);
 input.onchange=()=>{const value=limit(input.value,min,max);apply(()=>{config.pageLayout[def[0]]={...(config.pageLayout[def[0]]||geo),[key]:value}})};n.append(input);g.append(n)}d.append(g);
 const s=config.pageStyles[def[0]]||{};const styles=el('fieldset','mmvs-home-inspect');styles.append(el('legend','','استایل عنصر'));
 for(const [key,title] of [['color','رنگ متن'],['background','رنگ پس‌زمینه'],['borderColor','رنگ کادر']]){
 const input=el('input');input.type='color';input.value=/^#[0-9a-f]{6}$/i.test(s[key]||'')?s[key]:'#17634b';const lab=el('label','mmvs-home-field');lab.append(el('span','',title),input);input.onchange=()=>apply(()=>{config.pageStyles[def[0]]={...(config.pageStyles[def[0]]||{}),[key]:input.value}});styles.append(lab)}
 for(const [key,title,min,max,step] of [['fontSize','فونت px',8,72,1],['borderRadius','گردی کادر',0,60,1],['opacity','شفافیت',.1,1,.05],['padding','پدینگ',0,48,1],['letterSpacing','فاصله حروف',-2,8,.1]]){
 const input=el('input');input.type='number';input.min=String(min);input.max=String(max);input.step=String(step);input.value=String(s[key]??'');const lab=el('label','mmvs-home-field');lab.append(el('span','',title),input);input.onchange=()=>apply(()=>{config.pageStyles[def[0]]={...(config.pageStyles[def[0]]||{})};if(input.value==='')delete config.pageStyles[def[0]][key];else config.pageStyles[def[0]][key]=limit(input.value,min,max)});styles.append(lab)}
 for(const [key,title,opts] of [['fontWeight','ضخامت',[[400,'معمولی'],[700,'ضخیم'],[800,'خیلی ضخیم']]],['textAlign','تراز',[['right','راست'],['center','وسط'],['left','چپ']]]]){
 const inp=el('select');for(const [v,t] of opts){const o=el('option','',t);o.value=String(v);inp.append(o)}inp.value=String(s[key]||opts[0][0]);const lab=el('label','mmvs-home-field');lab.append(el('span','',title),inp);inp.onchange=()=>apply(()=>{config.pageStyles[def[0]]={...(config.pageStyles[def[0]]||{}),[key]:key==='fontWeight'?Number(inp.value):inp.value}});styles.append(lab)}d.append(styles)
}
async function upload(file,role){if(loadingMedia)throw Error('آپلود قبلی هنوز کامل نشده');if(!file)throw Error('فایلی انتخاب نشد');loadingMedia=true;notify('در حال بهینه‌سازی و آپلود تصویر…');try{return await bridge.upload(file,role,(msg)=>notify(msg))}finally{loadingMedia=false}}
function render(){if(!active||!config)return;root.hidden=false;const tools=$('mmvs-home-tools'),open=new Map([...tools.querySelectorAll('details.mmvs-home-group')].map(d=>[d.querySelector('summary')?.textContent,d.open]));tools.replaceChildren();
 textPanel();posterPanel();stepsPanel();backgroundsPanel();objectsPanel();pagePanel();for(const d of tools.querySelectorAll('details.mmvs-home-group')){const t=d.querySelector('summary')?.textContent;if(open.has(t))d.open=open.get(t)} }
function load(slug,blocks){active=slug==='index';root.hidden=!active;if(!active){config=null;return}try{config=normalize(configFromBlocks(blocks));selected=config.objects.some(o=>o.id===selected)?selected:'';render();notify('تمام ابزارهای هوم در همین استودیو هستند. تغییرها فقط با ذخیره و انتشار اعمال می‌شوند.')}catch(e){active=false;root.hidden=false;root.querySelector('#mmvs-home-tools').replaceChildren();notify('خطای خواندن تنظیمات هوم: '+e.message,true)}}
function message(e){if(!active||!config||!e||typeof e!=='object')return false;
 if(e.type==='P74_OBJECT_SELECTED'){if(!config.objects.some(o=>o.id===e.id))return true;selected=e.id;render();return true}
 if(e.type==='P74_OBJECT_MOVE'){const o=config.objects.find(o=>o.id===e.id);if(!o)return true;apply(()=>{o.x=Math.round(limit(e.x,0,100-o.w)*100)/100;o.y=Math.round(limit(e.y,0,100-o.h)*100)/100},{redraw:true});return true}
 if(e.type==='P75_STEP_POSITION'){const i=Number(e.step);if(!Number.isInteger(i)||i<0||i>=config.stepCount)return true;const p=e.position;if(!p||!['top','right','width','height'].every(k=>Number.isFinite(Number(p[k]))))return true;apply(()=>config.steps[i].position={...config.steps[i].position,...p},{redraw:true});return true}
 if(e.type==='P74_ELEMENT_SELECTED'){selectedPage=String(e.id||'');render();return true}
 if(e.type==='P74_ELEMENT_LAYOUT'){const id=String(e.id||'');if(!pageItems.some(a=>a[0]===id)||!e.layout)return true;apply(()=>{config.pageLayout[id]={...e.layout};selectedPage=id},{redraw:true});return true}
 return false}
function validateCurrent(){if(!active||!config)return;return validate(config)}
window.MMVSHomeUnified={connect:fn=>{bridge=fn},load,message,validate:validateCurrent,getConfig:()=>active?copy(config):null};
})();
