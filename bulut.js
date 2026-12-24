// Supabase istemcisi: Discord ile giriş, pilot eşleştirme, ortak fantasy ligi ve oyun sıralamaları.
// Ek kütüphane yoktur. ayar.js boşsa veya acik false ise ready false olur ve hiçbir istek atılmaz.
import {supabase,discordServer} from './ayar.js';
import {pilots} from './fantasy-puan.js';

const base=supabase.url.replace(/\/+$/,''),key='fpl-oturum',verifierKey='fpl-pkce',nickKey='fpl-discord-ad';
export const ready=supabase.acik&&/^https?:\/\//.test(base)&&supabase.key.length>20;
const read=(k,store=localStorage)=>{try{return JSON.parse(store.getItem(k));}catch{return null;}};
const write=(k,v,store=localStorage)=>{try{v==null?store.removeItem(k):store.setItem(k,JSON.stringify(v));}catch{}};
let session=ready?read(key):null,profile=null,refreshing=null;
const listeners=new Set();
export const onChange=fn=>{listeners.add(fn);return ()=>listeners.delete(fn);};
const changed=()=>listeners.forEach(fn=>fn());
let busy=false,failed=false;
export const status=()=>({busy,failed});
export const user=()=>session?{id:session.user.id,name:profile?.name||session.user.name,avatar:session.user.avatar,pilot:profile?.pilot_id||null,team:profile?.team_name||null}:null;

async function send(path,{method='GET',body,headers={},auth=true}={}){
 const token=auth?await accessToken():null;
 const response=await fetch(base+path,{method,headers:{apikey:supabase.key,...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{}),...headers},body:body?JSON.stringify(body):undefined});
 const text=await response.text();
 let data=null;try{data=text?JSON.parse(text):null;}catch{}
 if(!response.ok)throw Object.assign(Error(data?.message||data?.msg||data?.error_description||'Sunucu '+response.status),{status:response.status,code:data?.code});
 return data;
}
function keep(data){
 const meta=data.user?.user_metadata||{};
 session={access:data.access_token,refresh:data.refresh_token,until:Date.now()+(data.expires_in??3600)*1000,
  user:data.user?{id:data.user.id,name:meta.custom_claims?.global_name||meta.full_name||meta.name||'Yarışçı',avatar:meta.avatar_url||null}:session.user};
 write(key,session);
}
async function accessToken(){
 if(!session)return null;
 if(session.until-Date.now()>60000)return session.access;
 // Aynı anda gelen istekler tek yenilemeyi bekler.
 refreshing??=send('/auth/v1/token?grant_type=refresh_token',{method:'POST',auth:false,body:{refresh_token:session.refresh}})
  .then(keep).catch(error=>{if(error.status>=400&&error.status<500){session=profile=null;write(key,null);changed();}else throw error;}).finally(()=>{refreshing=null;});
 await refreshing;
 return session?.access??null;
}

const encode=bytes=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
export async function signIn(){
 const verifier=encode(crypto.getRandomValues(new Uint8Array(48)));
 const challenge=encode(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))));
 write(verifierKey,{verifier,hash:location.hash},sessionStorage);
 location.assign(base+'/auth/v1/authorize?'+new URLSearchParams({provider:'discord',redirect_to:location.origin+location.pathname,scopes:'guilds.members.read',code_challenge:challenge,code_challenge_method:'s256'}));
}
export async function signOut(){
 try{await send('/auth/v1/logout?scope=local',{method:'POST'});}catch{}
 session=profile=null;write(key,null);write(nickKey,null);changed();
}

const plain=s=>String(s||'').toLocaleLowerCase('tr').replace(/ı/g,'i').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9# |]/g,' ').replace(/\s+/g,' ').trim();
// Sunucudaki takma ad "Ömer Uzunsoy #28 | RedBull #2" biçiminde. Yarış numarası çizgiden önceki sayıdır.
export function matchPilot(nick,nameOf=n=>n){
 const left=plain(nick).split('|')[0].trim();
 const number=left.match(/#\s*(\d{1,3})\b/)?.[1],name=left.replace(/#.*/,'').trim();
 const named=pilots.find(p=>name&&plain(nameOf(p.name))===name);
 return named||(number?pilots.find(p=>String(p.number)===number):null)||null;
}
async function serverName(token){
 const response=await fetch('https://discord.com/api/users/@me/guilds/'+discordServer+'/member',{headers:{Authorization:'Bearer '+token}});
 if(response.status===404)return {member:false};
 if(!response.ok)throw Error('Discord '+response.status);
 const data=await response.json();
 return {member:true,nick:data.nick||data.user?.global_name||data.user?.username||''};
}
export const discordNick=()=>read(nickKey);

// Discord'dan dönüşte adres çubuğundaki tek kullanımlık kodu oturuma çevirir.
export async function start(nameOf){
 if(!ready)return;
 const params=new URLSearchParams(location.search);
 if(params.has('code')||params.has('error')){
  const saved=read(verifierKey,sessionStorage),code=params.get('code');
  write(verifierKey,null,sessionStorage);
  // Discord ekranında vazgeçen kişiye hata gösterilmez.
  failed=Boolean(code)||params.get('error')!=='access_denied';
  if(code&&saved){busy=true;changed();}
  for(const k of ['code','error','error_code','error_description'])params.delete(k);
  history.replaceState(null,'',location.pathname+(params.size?'?'+params:'')+(saved?.hash||'#anasayfa'));
  if(saved)dispatchEvent(new HashChangeEvent('hashchange'));
  if(code&&saved)try{
   const data=await send('/auth/v1/token?grant_type=pkce',{method:'POST',auth:false,body:{auth_code:code,code_verifier:saved.verifier}});
   keep(data);failed=false;
   if(data.provider_token)write(nickKey,await serverName(data.provider_token).catch(()=>null));
  }catch(error){console.error('Discord girişi tamamlanamadı',error);}
 }
 if(!session){busy=false;changed();return;}
 try{
  await loadProfile();
  const guess=profile&&!profile.pilot_id?matchPilot(discordNick()?.nick,nameOf):null;
  if(guess)await claim(guess.id).catch(()=>{});
 }catch(error){console.error('Profil yüklenemedi',error);}
 busy=false;changed();
}
async function loadProfile(){
 if(!await accessToken())return;
 [profile=null]=await send('/rest/v1/profiles?select=id,name,avatar,pilot_id,team_name&id=eq.'+session.user.id);
}
async function patch(body){
 [profile]=await send('/rest/v1/profiles?select=id,name,avatar,pilot_id,team_name&id=eq.'+session.user.id,{method:'PATCH',headers:{Prefer:'return=representation'},body});
 changed();
}
export async function claim(pilotId){
 try{await patch({pilot_id:pilotId});}
 catch(error){throw error.code==='23505'?Error('Bu pilotu başka bir hesap almış. Lig yönetimine yaz.'):error;}
}
export const renameTeam=name=>patch({team_name:name});

const season=2;
export async function saveEntry(eventId,entry){
 await send('/rest/v1/fantasy_entries?on_conflict=user_id,season,event_id',{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=minimal'},
  body:{user_id:session.user.id,season,event_id:eventId,picks:{d:entry.d,r:entry.r,t:entry.t,c:entry.c,chip:entry.chip??null}}});
}
export async function savePrediction(eventId,{o,p,f,c,n}){
 await send('/rest/v1/predictions?on_conflict=user_id,season,event_id',{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=minimal'},body:{user_id:session.user.id,season,event_id:eventId,picks:{o,p,f,c,n}}});
}
export const managers=()=>entries('fantasy_entries'),predictions=()=>entries('predictions');
async function entries(table){
 const [people,rows]=await Promise.all([send('/rest/v1/profiles?select=id,name,avatar,pilot_id,team_name'),send('/rest/v1/'+table+'?select=user_id,event_id,picks&season=eq.'+season)]);
 return people.map(p=>({...p,entries:Object.fromEntries(rows.filter(r=>r.user_id===p.id).map(r=>[r.event_id,r.picks]))})).filter(p=>Object.keys(p.entries).length);
}
export async function saveScore(game,score,detail=''){
 await send('/rest/v1/game_scores?on_conflict=user_id,game',{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=minimal'},body:{user_id:session.user.id,game,score,detail:String(detail).slice(0,80)}});
}
export const board=(game,low)=>send('/rest/v1/game_scores?select=user_id,score,detail,profiles(name,pilot_id)&game=eq.'+game+'&order=score.'+(low?'asc':'desc')+'&limit=20');
