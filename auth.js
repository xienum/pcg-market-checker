(() => {
  const API='https://pcg-auth-api.elite-hecuorx.workers.dev';
  const $=s=>document.querySelector(s),lock=$('#pcgAuthLock'),form=$('#pcgAuthForm'),msg=$('#pcgAuthMsg');
  const idInput=$('#pcgAuthId'),codeInput=$('#pcgAuthCode'),tokenKey='pcgAuthToken',idKey='pcgAuthId';
  const token=()=>sessionStorage.getItem(tokenKey)||'';
  const show=t=>{msg.textContent=t||'';};
  const api=async(path,body)=>{
    const r=await fetch(API+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(token()?{Authorization:'Bearer '+token()}:{})},...(body?{body:JSON.stringify(body)}:{})});
    const j=await r.json().catch(()=>({ok:false,error:'サーバー応答を読み取れません。'}));
    if(!r.ok)throw new Error(j.error||'通信に失敗しました。');
    return j;
  };
  const savedId=localStorage.getItem(idKey)||'';
  if(savedId){idInput.value=savedId;idInput.readOnly=true;idInput.setAttribute('aria-readonly','true');}
  const unlock=()=>{lock.hidden=true;document.documentElement.classList.remove('pcg-locked');};
  const check=async()=>{if(!token())return false;try{await api('/auth/session');unlock();return true;}catch{sessionStorage.removeItem(tokenKey);return false;}};
  async function requestCode(action,button){
    const id=idInput.value.trim();
    if(!id){show('IDを入力してください。');idInput.focus();return;}
    button.disabled=true;show('Discordへ申込を送信中…');
    try{
      await api('/auth/request-code',{id,action});
      localStorage.setItem(idKey,id);idInput.value=id;idInput.readOnly=true;
      $('#pcgCodeArea').hidden=false;
      show('Discordの指定チャンネルに届いた申込から「本人確認・コード発行」ボタンを押してください。コードは本人だけに一時表示されます。');
    }catch(e){show(e.message);}
    finally{button.disabled=false;}
  }
  $('#pcgRequestCode').addEventListener('click',e=>requestCode('request',e.currentTarget));
  $('#pcgReissueCode').addEventListener('click',e=>requestCode('reissue',e.currentTarget));
  form.addEventListener('submit',async e=>{
    e.preventDefault();const id=idInput.value.trim(),code=codeInput.value.trim();
    if(!id||!/^n[a-fA-F0-9]{64}n$/.test(code)){show('IDと、nから始まりnで終わる66桁の認証コードを入力してください。');return;}
    const b=$('#pcgVerifyCode');b.disabled=true;show('認証中…');
    try{const j=await api('/auth/verify-code',{id,code});localStorage.setItem(idKey,id);sessionStorage.setItem(tokenKey,j.token);unlock();location.reload();}
    catch(e){show(e.message);codeInput.value='';codeInput.focus();}
    finally{b.disabled=false;}
  });
  $('#pcgLogout').addEventListener('click',async()=>{try{await api('/auth/logout',{});}catch{}sessionStorage.removeItem(tokenKey);location.reload();});
  window.PCG_AUTH={api,token,API};
  check().then(ok=>{if(!ok){lock.hidden=false;document.documentElement.classList.add('pcg-locked');if(!savedId)idInput.focus();}});
})();
