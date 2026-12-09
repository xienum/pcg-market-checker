(() => {
  const API='https://pcg-auth-api.elite-hecuorx.workers.dev';
  const $=s=>document.querySelector(s);
  const lock=$('#pcgAuthLock'),form=$('#pcgAuthForm'),msg=$('#pcgAuthMsg'),codeInput=$('#pcgAuthCode'),idValue=$('#pcgAuthId');
  const tokenKey='pcgAuthToken',token=()=>localStorage.getItem(tokenKey)||'';
  const show=t=>{msg.textContent=t||''};
  const api=async(path,body)=>{const r=await fetch(API+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(token()?{Authorization:'Bearer '+token()}:{})},...(body?{body:JSON.stringify(body)}:{})});const j=await r.json().catch(()=>({ok:false,error:'サーバー応答を読み取れません。'}));if(!r.ok)throw Error(j.error||'通信に失敗しました。');return j};
  const unlock=()=>{lock.hidden=true;document.documentElement.classList.remove('pcg-locked')};
  const check=async()=>{if(!token())return false;try{await api('/auth/session');unlock();return true}catch{localStorage.removeItem(tokenKey);return false}};
  const init=async()=>{if(await check())return;lock.hidden=false;document.documentElement.classList.add('pcg-locked');show('接続元IPを確認しています…');try{const s=await api('/auth/status');if(idValue)idValue.value=s.requestId||'—';if(s.status==='pending')show('Discordで管理者の承認待ちです。承認後、64文字の認証コードが発行されます。');else if(s.status==='approved'){show('このIPは承認済みです。64文字の認証コードを初回のみ入力してください。');$('#pcgCodeArea').hidden=false;}else if(s.status==='denied')show('このIPの申請は拒否されています。管理者にお問い合わせください。');else show('認証状態を確認できません。')}catch(e){show(e.message)}};
  form.addEventListener('submit',async e=>{e.preventDefault();const code=codeInput.value.trim();if(!/^[a-f0-9]{64}$/i.test(code)){show('64文字の認証コードを入力してください。');return}const b=$('#pcgVerifyCode');b.disabled=true;show('認証中…');try{const j=await api('/auth/verify-code',{code});localStorage.setItem(tokenKey,j.token);unlock();location.reload()}catch(e){show(e.message);codeInput.focus()}finally{b.disabled=false}});
  $('#pcgLogout').addEventListener('click',async()=>{try{await api('/auth/logout',{})}catch{}sessionStorage.removeItem(tokenKey);location.reload()});
  window.PCG_AUTH={api,token,API};init();
})();