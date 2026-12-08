(() => {
  const API = 'https://pcg-auth-api.REPLACE-WORKER-SUBDOMAIN.workers.dev';
  const $ = s => document.querySelector(s);
  const lock = $('#pcgAuthLock'), form = $('#pcgAuthForm'), msg = $('#pcgAuthMsg');
  const idInput = $('#pcgAuthId'), codeInput = $('#pcgAuthCode');
  const tokenKey = 'pcgAuthToken';
  const token = () => sessionStorage.getItem(tokenKey) || '';
  const show = text => { msg.textContent = text || ''; };
  const api = async (path, body) => {
    const r = await fetch(API + path, {method: body ? 'POST' : 'GET', headers:{'Content-Type':'application/json', ...(token()?{Authorization:'Bearer '+token()}:{})}, ...(body?{body:JSON.stringify(body)}:{})});
    const j = await r.json().catch(()=>({ok:false,error:'サーバー応答を読み取れません。'}));
    if(!r.ok) throw new Error(j.error || '通信に失敗しました。');
    return j;
  };
  const unlock = () => { lock.hidden = true; document.documentElement.classList.remove('pcg-locked'); };
  const check = async () => { if(!token()) return false; try { await api('/auth/session'); unlock(); return true; } catch { sessionStorage.removeItem(tokenKey); return false; } };
  $('#pcgRequestCode').addEventListener('click', async () => {
    const id=idInput.value.trim(); if(!id){show('IDを入力してください。');return;}
    const b=$('#pcgRequestCode'); b.disabled=true; show('Discordへ送信中…');
    try { await api('/auth/request-code',{id}); $('#pcgCodeArea').hidden=false; codeInput.focus(); show('Discordに届いた6桁コードを入力してください（有効期限5分）。'); }
    catch(e){show(e.message);} finally {b.disabled=false;}
  });
  form.addEventListener('submit', async e => {
    e.preventDefault(); const id=idInput.value.trim(),code=codeInput.value.trim();
    if(!id||!code){show('IDと認証コードを入力してください。');return;}
    const b=$('#pcgVerifyCode'); b.disabled=true; show('認証中…');
    try { const j=await api('/auth/verify-code',{id,code}); sessionStorage.setItem(tokenKey,j.token); unlock(); location.reload(); }
    catch(e){show(e.message);codeInput.value='';codeInput.focus();} finally {b.disabled=false;}
  });
  $('#pcgLogout').addEventListener('click', async()=>{try{await api('/auth/logout',{});}catch{}sessionStorage.removeItem(tokenKey);location.reload();});
  window.PCG_AUTH={api,token,API};
  check().then(ok=>{if(!ok){lock.hidden=false;document.documentElement.classList.add('pcg-locked');idInput.focus();}});
})();
