// Supabase istemcisi: Discord ile giriş, pilot eşleştirme, ortak fantasy ligi ve oyun sıralamaları.
// Ek kütüphane yoktur. ayar.js boşsa veya acik false ise ready false olur ve hiçbir istek atılmaz.
import {supabase,discordServer} from './ayar.js';
import {pilots} from './fantasy-puan.js';
import {currentTeams} from './roster.js';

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
export const user=()=>session?{id:session.user.id,name:profile?.name||session.user.name,avatar:session.user.avatar,pilot:profile?.pilot_id||null,boss:profile?.boss_team||null,team:profile?.team_name||null,known:Boolean(profile)}:null;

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
const namesOf=p=>[p.name,p.pilot.displayName||p.name];
export function matchPilot(nick){
 const left=plain(nick).split('|')[0].trim();
 const number=left.match(/#\s*(\d{1,3})\b/)?.[1],name=left.replace(/#.*/,'').trim();
 if(!name)return null;
 const named=pilots.find(p=>namesOf(p).some(n=>plain(n)===name));
 if(named)return named;
 const first=name.split(' ')[0],numbered=number&&pilots.find(p=>String(p.number)===number&&namesOf(p).some(n=>plain(n).split(' ')[0]===first));
 if(numbered)return numbered;
 // "Ömer A. | Lucas Oil #1" gibi soyadı kısaltılmış adlar, tek bir pilota uyuyorsa kabul edilir.
 const short=/^\S.* [a-z]$/.test(name)?pilots.filter(p=>namesOf(p).some(n=>plain(n).startsWith(name))):[];
 return short.length===1?short[0]:null;
}
// Takım patronları sunucuda "Mete Toprak | McLaren Takım P." biçiminde yazar.
export function matchBoss(nick){
 const text=plain(String(nick||'').split('|').slice(1).join(' ')),at=text.search(/\btakim\s?p(atronu?)?\b/);
 if(at<0)return null;
 const key=text.slice(0,at).replace(/[^a-z]/g,'');
 return key.length>2&&currentTeams.find(t=>{const n=plain(t.name).replace(/[^a-z]/g,'');return n.includes(key)||key.includes(n);})?.name||null;
}
// Bir üyenin ligdeki yeri: pilot, takım patronu veya izleyici.
export function person(p,nameOf=n=>n){
 const pilot=p.pilot_id&&pilots.find(x=>x.id===p.pilot_id),boss=p.boss_team&&currentTeams.find(t=>t.name===p.boss_team);
 return pilot?{role:'pilot',name:nameOf(pilot.name),tag:pilot.team+' pilotu'}:boss?{role:'patron',name:boss.boss||p.name,tag:boss.name+' patronu'}:{role:'izleyici',name:p.name,tag:'İzleyici'};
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
export async function start(){
 if(!ready)return;
 let fresh=false;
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
   if(data.provider_token){const found=await serverName(data.provider_token).catch(()=>null);write(nickKey,found);fresh=Boolean(found?.nick);}
  }catch(error){console.error('Discord girişi tamamlanamadı',error);}
 }
 if(!session){busy=false;changed();return;}
 try{
  await loadProfile();
  if(profile&&(fresh||!profile.pilot_id&&!profile.boss_team))await place(discordNick()?.nick);
 }catch(error){console.error('Profil yüklenemedi',error);}
 busy=false;changed();
}
// Ligdeki yer elle seçilmez, her girişte Discord sunucusundaki addan okunur. Ad bir şeye uymuyorsa eldeki kayıt değişmez.
async function place(nick){
 const boss=matchBoss(nick),pilot=boss?null:matchPilot(nick)?.id??null;
 taken=false;
 if(!boss&&!pilot||profile.pilot_id===pilot&&profile.boss_team===boss)return;
 try{await patch({pilot_id:pilot,boss_team:boss});}
 catch(error){if(error.code==='23505')taken=true;else console.error('Ligdeki yer kaydedilemedi',error);}
}
let taken=false;
export const placeTaken=()=>taken;
const fields='id,name,avatar,pilot_id,boss_team,team_name';
async function loadProfile(){
 if(!await accessToken())return;
 [profile=null]=await send('/rest/v1/profiles?select='+fields+'&id=eq.'+session.user.id);
}
async function patch(body){
 [profile]=await send('/rest/v1/profiles?select='+fields+'&id=eq.'+session.user.id,{method:'PATCH',headers:{Prefer:'return=representation'},body});
 changed();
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
export const members=()=>send('/rest/v1/profiles?select='+fields);
// Patron hedefleri: kilide kadar yalnızca sahibine, sonra herkese görünür.
export const targets=()=>send('/rest/v1/boss_targets?select=user_id,event_id,target&season=eq.'+season);
export const saveTarget=(eventId,target)=>send('/rest/v1/boss_targets?on_conflict=user_id,season,event_id',{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=minimal'},body:{user_id:session.user.id,season,event_id:eventId,target}});
async function entries(table){
 const [people,rows]=await Promise.all([members(),send('/rest/v1/'+table+'?select=user_id,event_id,picks&season=eq.'+season)]);
 return people.map(p=>({...p,entries:Object.fromEntries(rows.filter(r=>r.user_id===p.id).map(r=>[r.event_id,r.picks]))})).filter(p=>Object.keys(p.entries).length);
}
export async function saveScore(game,score,detail=''){
 await send('/rest/v1/game_scores?on_conflict=user_id,game',{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=minimal'},body:{user_id:session.user.id,game,score,detail:String(detail).slice(0,80)}});
}
export const board=(game,low)=>send('/rest/v1/game_scores?select=user_id,score,detail,profiles(name,pilot_id,boss_team)&game=eq.'+game+'&order=score.'+(low?'asc':'desc')+'&limit=20');
// Kart albümü: yalnızca sahibi okur ve yazar.
export const loadAlbum=async()=>(await send('/rest/v1/albums?select=data&user_id=eq.'+session.user.id))[0]?.data??null;
export const saveAlbum=data=>send('/rest/v1/albums?on_conflict=user_id',{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=minimal'},body:{user_id:session.user.id,data}});
// VS arenası: maçları herkes okur, hamleler sunucudaki işlevlerle yapılır.
const rpc=(fn,body)=>send('/rest/v1/rpc/'+fn,{method:'POST',body});
// Kadrodan ayrılan pilotların kartlarından ligde kaçar adet kaldı.
export const collection=()=>rpc('koleksiyon',{});
export const arena={
 list:(state,limit)=>send('/rest/v1/arena_matches?select=*&state='+state+'&order=moved_at.desc&limit='+limit),
 one:async id=>(await send('/rest/v1/arena_matches?select=*&id=eq.'+id))[0]??null,
 hand:async id=>(await send('/rest/v1/arena_hands?select=deck,cards,hidden&match_id=eq.'+id))[0]??null,
 open:(deck,rival)=>rpc('arena_open',{p_deck:deck,p_rival:rival}),
 join:(id,deck)=>rpc('arena_join',{p_match:id,p_deck:deck}),
 attack:(id,card,attr)=>rpc('arena_attack',{p_match:id,p_card:card,p_attr:attr}),
 answer:(id,card)=>rpc('arena_answer',{p_match:id,p_card:card}),
 leave:id=>rpc('arena_leave',{p_match:id}),
 claim:id=>rpc('arena_claim',{p_match:id})
};
