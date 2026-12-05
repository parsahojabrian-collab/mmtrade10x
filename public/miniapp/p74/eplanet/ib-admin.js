/* IB console — sends only super-admin session token to MMTRADE backend.
   Broker email/password/access tokens never enter this browser. */
(() => {
  'use strict';
  const token = document.getElementById('token');
  const editor = document.getElementById('editor');
  const panel = document.getElementById('ib-panel');
  if (!token || !editor || !panel) return;
  const $ = id => document.getElementById(id);
  const output = $('ib-output');
  const status = $('ib-status');
  let busy = false;
  function show() {
    panel.hidden = editor.hidden || !token.value.trim();
    if (panel.hidden) { output.textContent = ''; status.textContent = ''; $('ib-otp').value = ''; }
  }
  new MutationObserver(show).observe(editor,{attributes:true,attributeFilter:['hidden']});
  token.addEventListener('input', show);
  show();
  function write(obj) {output.textContent = JSON.stringify(obj,null,2).slice(0,15000);}
  async function call(path, body) {
    if (busy || panel.hidden) return;
    busy = true;
    const buttons = [...panel.querySelectorAll('button')];
    buttons.forEach(button => button.disabled = true);
    status.textContent = 'در حال دریافت پاسخ…';
    try {
      const response = await fetch('/miniapp/eplanet/ib/'+path,{
        method: body === undefined ? 'GET' : 'POST',
        headers: {
          authorization: 'Bearer '+token.value.trim(),
          ...(body === undefined ? {} : {'content-type':'application/json'})
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        credentials:'same-origin', cache:'no-store', redirect:'error'
      });
      const result = await response.json();
      status.textContent = response.ok ? 'پاسخ دریافت شد.' : 'خطا: '+(result.error||'UNKNOWN');
      write(result);
    } catch {
      status.textContent = 'ارتباط با سرور برقرار نشد.';
    } finally {
      busy = false;
      buttons.forEach(button => button.disabled = false);
      $('ib-otp').value = '';
    }
  }
  $('ib-session').onclick = () => call('session');
  $('ib-connect').onclick = () => call('connect',{});
  $('ib-confirm').onclick = () => {
    const code = $('ib-otp').value.trim();
    if (!/^\d{4,10}$/.test(code)) {status.textContent='کد یک‌بارمصرف معتبر وارد کنید.';return;}
    call('2fa',{code});
  };
  $('ib-links').onclick = () => call('links');
  $('ib-landing-pages').onclick = () => call('landing-pages');
  $('ib-performance').onclick = () => {
    const from = $('ib-from').value;
    const to = $('ib-to').value;
    if (!from || !to || from > to) {status.textContent='بازه تاریخ معتبر انتخاب کنید.';return;}
    call('performance?'+new URLSearchParams({from,to,currency:'USD'}));
  };
  const now=new Date(), before=new Date(now.getTime()-30*86400000);
  $('ib-to').value=now.toISOString().slice(0,10);
  $('ib-from').value=before.toISOString().slice(0,10);
})();
