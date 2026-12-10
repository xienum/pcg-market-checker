const ORIGIN='https://xienum.github.io';
const H={'Access-Control-Allow-Origin':ORIGIN,'Access-Control-Allow-Methods':'GET,POST,OPTIONS','Access-Control-Allow-Headers':'Content-Type,Authorization','Vary':'Origin','Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'};
const J=(x,s=200)=>new Response(JSON.stringify(x),{status:s,headers:H});
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
const unhex=s=>new Uint8Array((s.match(/.{2}/g)||[]).map(x=>parseInt(x,16)));
const hash=async x=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(x)));
const randomHex=n=>{const b=new Uint8Array(n);crypto.getRandomValues(b);return hex(b)};
const bearer=r=>(r.headers.get('Authorization')||'').replace(/^Bearer\s+/i,'').trim();
const allowed=(e,id)=>(e.ALLOWED_IDS||'').split(/[\s,;]+/).includes(id);
async function auth(r,e){const t=bearer(r);return t?e.DB.prepare('SELECT user_id FROM sessions WHERE token_hash=? AND expires_at>?').bind(await hash(t),Math.floor(Date.now()/1000)).first():null}
async function discordMessage(e,id,requestId,action){
 if(!e.DISCORD_BOT_TOKEN||!e.DISCORD_CHANNEL_ID)throw Error('Discord Bot設定が不足しています');
 const label=action==='reissue'?'認証コードを再発行':'認証コードを発行';
 const res=await fetch('https://discord.com/api/v10/channels/'+e.DISCORD_CHANNEL_ID+'/messages',{method:'POST',headers:{Authorization:'Bot '+e.DISCORD_BOT_TOKEN,'Content-Type':'application/json'},body:JSON.stringify({content:'🔐 **PCG Market Checker 認証コード '+(action==='reissue'?'再発行':'発行')+'申込**\n利用者ID: '+id+'\n本人確認後、下のボタンを押すと本人にだけ認証コードが表示されます。',components:[{type:1,components:[{type:2,style:1,label,custom_id:'pcg_issue:'+requestId}]}],allowed_mentions:{parse:[]}})});
 if(!res.ok)throw Error('Discord API '+res.status);
}
async function verifyDiscord(req,body,e){
 const sig=req.headers.get('X-Signature-Ed25519')||'',ts=req.headers.get('X-Signature-Timestamp')||'';
 if(!sig||!ts||!e.DISCORD_PUBLIC_KEY||!/^[0-9a-f]{128}$/i.test(sig)||!/^[0-9a-f]{64}$/i.test(e.DISCORD_PUBLIC_KEY))return false;
 const age=Math.abs(Date.now()/1000-Number(ts));if(!Number.isFinite(age)||age>300)return false;
 try{const key=await crypto.subtle.importKey('raw',unhex(e.DISCORD_PUBLIC_KEY),{name:'Ed25519'},false,['verify']);return await crypto.subtle.verify({name:'Ed25519'},key,unhex(sig),new TextEncoder().encode(ts+body))}catch{return false}
}
async function interaction(req,e,body){
 if(!await verifyDiscord(req,body,e))return J({error:'Invalid request signature'},401);
 const p=JSON.parse(body);
 if(p.type===1)return J({type:1});
 if(p.type!==3||!String(p.data?.custom_id||'').startsWith('pcg_issue:'))return J({type:4,data:{content:'この操作には対応していません。',flags:64}});
 const requestId=p.data.custom_id.slice('pcg_issue:'.length),discordId=String(p.member?.user?.id||p.user?.id||'');
 const row=await e.DB.prepare('SELECT user_id,action,expires_at,used_at FROM otp_requests WHERE request_id=?').bind(requestId).first();
 if(!row||row.used_at||row.expires_at<=Math.floor(Date.now()/1000))return J({type:4,data:{content:'申込の有効期限が切れています。サイトからもう一度申請してください。',flags:64}});
 if(discordId!==row.user_id)return J({type:4,data:{content:'この申込は別のDiscordアカウントに紐付いています。本人のアカウントで操作してください。',flags:64}});
 const now=Math.floor(Date.now()/1000);
 const claimed=await e.DB.prepare('UPDATE otp_requests SET used_at=? WHERE request_id=? AND used_at IS NULL AND expires_at>?').bind(now,requestId,now).run();
 if(!claimed.meta?.changes)return J({type:4,data:{content:'この申込はすでに使用されています。サイトから再申請してください。',flags:64}});
 const code='n'+randomHex(32)+'n';
 await e.DB.prepare('DELETE FROM otp_codes WHERE user_id=?').bind(row.user_id).run();
 await e.DB.prepare('INSERT INTO otp_codes(user_id,code_hash,expires_at,created_at,attempts) VALUES(?,?,?,?,0)').bind(row.user_id,await hash(row.user_id+':'+code+':'+e.OTP_PEPPER),now+300,now).run();
 return J({type:4,data:{content:'✅ **認証コードを発行しました**\n\n'+code+'\n\n**有効期限：5分／1回限り**\nこのコードをサイトの認証画面に入力してください。表示を閉じると再表示できません。',flags:64}});
}
async function route(r,e){
 if(r.method==='OPTIONS')return new Response(null,{status:204,headers:H});
 const u=new URL(r.url),now=Math.floor(Date.now()/1000);
 if(u.pathname==='/health')return J({ok:true,service:'pcg-auth-api'});
 if(u.pathname==='/discord/interactions'&&r.method==='POST'){const body=await r.text();return interaction(r,e,body)}
 if(u.pathname==='/auth/request-code'&&r.method==='POST'){
  const b=await r.json().catch(()=>null),id=String(b?.id||'').trim(),action=b?.action==='reissue'?'reissue':'request';
  if(!id||id.length>100||!allowed(e,id))return J({ok:false,error:'登録されていないIDです。'},403);
  const prev=await e.DB.prepare('SELECT created_at FROM otp_requests WHERE user_id=? ORDER BY created_at DESC LIMIT 1').bind(id).first();
  if(prev&&now-prev.created_at<30)return J({ok:false,error:'連続申請を防ぐため、30秒待ってください。'},429);
  const requestId=randomHex(16);
  await e.DB.prepare('INSERT INTO otp_requests(request_id,user_id,action,created_at,expires_at) VALUES(?,?,?,?,?)').bind(requestId,id,action,now,now+600).run();
  try{await discordMessage(e,id,requestId,action)}catch{await e.DB.prepare('DELETE FROM otp_requests WHERE request_id=?').bind(requestId).run();return J({ok:false,error:'Discordへの申込通知に失敗しました。管理者に連絡してください。'},502)}
  return J({ok:true,message:'Discordの申込通知から本人確認ボタンを押してください。'});
 }
 if(u.pathname==='/auth/verify-code'&&r.method==='POST'){
  const b=await r.json().catch(()=>null),id=String(b?.id||'').trim(),code=String(b?.code||'').trim();
  if(!id||!/^n[a-f0-9]{64}n$/i.test(code)||!allowed(e,id))return J({ok:false,error:'IDまたは66桁の認証コードが正しくありません。'},400);
  const row=await e.DB.prepare('SELECT code_hash,expires_at,attempts,used_at FROM otp_codes WHERE user_id=?').bind(id).first();
  if(!row)return J({ok:false,error:'認証コードがありません。発行申込または再発行してください。'},401);
  if(row.used_at)return J({ok:false,error:'このコードは使用済みです。'},401);
  if(row.expires_at<=now||row.attempts>=5){await e.DB.prepare('DELETE FROM otp_codes WHERE user_id=?').bind(id).run();return J({ok:false,error:'期限切れまたは試行回数超過です。再発行してください。'},401)}
  if(await hash(id+':'+code+':'+e.OTP_PEPPER)!==row.code_hash){await e.DB.prepare('UPDATE otp_codes SET attempts=attempts+1 WHERE user_id=?').bind(id).run();return J({ok:false,error:'認証コードが違います。'},401)}
  const consumed=await e.DB.prepare('UPDATE otp_codes SET used_at=? WHERE user_id=? AND used_at IS NULL AND expires_at>? AND attempts<5').bind(now,id,now).run();
  if(!consumed.meta?.changes)return J({ok:false,error:'認証コードは使用済みか期限切れです。'},401);
  const bytes=new Uint8Array(32);crypto.getRandomValues(bytes);const t=hex(bytes);
  await e.DB.prepare('INSERT INTO sessions(token_hash,user_id,expires_at,created_at) VALUES(?,?,?,?)').bind(await hash(t),id,now+43200,now).run();
  return J({ok:true,token:t,expiresIn:43200});
 }
 if(u.pathname==='/auth/session'&&r.method==='GET'){const s=await auth(r,e);return s?J({ok:true,id:s.user_id}):J({ok:false},401)}
 if(u.pathname==='/auth/logout'&&r.method==='POST'){const t=bearer(r);if(t)await e.DB.prepare('DELETE FROM sessions WHERE token_hash=?').bind(await hash(t)).run();return J({ok:true})}
 if(u.pathname==='/api/data'&&r.method==='GET'){if(!await auth(r,e))return J({ok:false,error:'認証が必要です。'},401);const d=await e.DB.prepare('SELECT payload FROM market_data WHERE id=1').first();return d?J({ok:true,data:JSON.parse(d.payload)}):J({ok:false,error:'データ未登録です。'},503)}
 if(u.pathname==='/internal/data'&&(r.method==='GET'||r.method==='POST')){if(!e.INGEST_TOKEN||r.headers.get('Authorization')!=='Bearer '+e.INGEST_TOKEN)return J({ok:false},401);if(r.method==='GET'){const d=await e.DB.prepare('SELECT payload FROM market_data WHERE id=1').first();return d?new Response(d.payload,{headers:H}):J({ok:false},404)}const raw=await r.text();let d;try{d=JSON.parse(raw)}catch{return J({ok:false},400)}if(!Array.isArray(d.products)||!Array.isArray(d.history)||!d.status)return J({ok:false,error:'schema'},400);await e.DB.prepare('INSERT INTO market_data(id,payload,updated_at) VALUES(1,?,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload,updated_at=excluded.updated_at').bind(JSON.stringify(d),new Date().toISOString()).run();return J({ok:true,products:d.products.length,history:d.history.length})}
 return J({ok:false,error:'Not Found'},404);
}
export default {async fetch(r,e){try{return await route(r,e)}catch(err){console.error('pcg-auth-api error',err);return J({ok:false,error:'Internal server error'},500)}}};
