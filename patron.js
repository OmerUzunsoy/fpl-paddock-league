// Patron masası (#patron): takım patronlarının özeti ve yarış hedefi oyunu. Ortak kayıt bulut.js içinde.
import {currentTeams,currentTeamMembers} from './roster.js';
import {events,firstRound,past,currentRound,lockOf} from './fantasy-puan.js';
import * as cloud from './bulut.js';

const topTarget=43,fullScore=25;
const racePoints=(e,team)=>e.results.filter(r=>r.session==='Yarış'&&r.team===team).reduce((s,r)=>s+(r.points??0),0);
const score=(target,actual)=>Math.max(0,fullScore-Math.abs(target-actual));
const day=new Intl.DateTimeFormat('tr-TR',{timeZone:'Europe/Istanbul',day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'});

export function patron(ui){
 const {esc,nameOf,portrait,teamLogo,raceFlag,heading}=ui;
 let root=null,chosen='',people=null,targets=[],error='',message='',value=null;
 const myTeam=()=>cloud.ready&&cloud.user()?.boss||null;
 const memberOf=team=>people?.find(p=>p.boss_team===team);
 const bossName=t=>t.boss||memberOf(t.name)?.name||'';
 const rows=()=>ui.standings('takimlar').filter(t=>bossName(t));
 const targetOf=(team,e)=>{const m=memberOf(team);return m?targets.find(x=>x.user_id===m.id&&x.event_id===e.id)?.target??null:null;};
 // Hedefler ilk ortak yarıştan itibaren sayılır.
 const history=team=>past.filter(e=>e.round>=firstRound).map(e=>{const target=targetOf(team,e),actual=racePoints(e,team);return {e,target,actual,points:target==null?null:score(target,actual)};});
 const picture=t=>{const m=memberOf(t.name);return `<span class="p-pic">${teamLogo(t)}${/^https:\/\//.test(m?.avatar||'')?`<img class="p-avatar" src="${esc(m.avatar)}" alt="" referrerpolicy="no-referrer">`:''}</span>`;};
 const average=team=>{const list=past.slice(-3);return list.length?Math.round(list.reduce((s,e)=>s+racePoints(e,team),0)/list.length):0;};

 function targetBox(t){
  const round=currentRound(),own=t.name===myTeam();
  if(!round)return '';
  const {event:e,lock,locked}=round,saved=targetOf(t.name,e);
  if(locked)return saved==null?'':`<section class="p-target"><h3>${raceFlag(e)}${esc(e.name)} hedefi</h3><p><b class="p-number">${saved}</b> puan. Sonuç girilince karşılaştırılır.</p></section>`;
  if(!own)return '';
  value??=saved??Math.min(topTarget,average(t.name));
  return `<section class="p-target"><h3>${raceFlag(e)}${esc(e.name)} hedefin</h3><p>Takımın pazar yarışından kaç puanla döner? Tam tutturursan ${fullScore} puan alırsın, her puanlık sapma 1 puan götürür.</p>
   <div class="p-range"><input type="range" min="0" max="${topTarget}" value="${value}" aria-label="Hedef puan"><output class="p-number">${value}</output></div>
   <div class="p-save"><button type="button" class="cta" data-target ${saved===value||!people?'disabled':''}>${saved===value?'Kaydedildi':'Hedefi kaydet'}</button><p role="status">${esc(message||'Son üç yarışın ortalaması '+average(t.name)+' puan. '+day.format(lock)+' saatinde kilitlenir.')}</p></div></section>`;
 }
 function desk(t){
  const all=ui.standings('takimlar'),above=all.filter(x=>x.points>t.points).at(-1),drivers=ui.standings('pilotlar').filter(p=>currentTeamMembers(t.name).some(m=>m.id===p.id));
  const list=past.map(e=>({e,n:racePoints(e,t.name),target:e.round>=firstRound?targetOf(t.name,e):null})),max=Math.max(1,...list.map(x=>x.n)),best=list.toSorted((a,b)=>b.n-a.n)[0],sum=drivers.reduce((s,d)=>s+d.points,0);
  const result=(e,id)=>{const r=e.results.find(x=>x.session==='Yarış'&&x.pilotId===id);return !r||['DNS','DNP'].includes(r.status)?'–':r.status==='FIN'||r.classified?'P'+r.position:r.status;};
  return `<section class="p-desk" style="--team:${t.color}" aria-label="${esc(t.name)} patron masası">
   <header class="p-head">${picture(t)}<div><h2>${esc(bossName(t))}</h2><p>${esc(t.name)} patronu${people&&!memberOf(t.name)?' · siteye henüz girmedi':''}</p></div><img class="p-car" src="${esc(t.car)}" alt=""></header>
   <div class="f-facts"><div><small>Takım sırası</small><b>${t.rank?'P'+t.rank:'—'}</b></div><div><small>Takım puanı</small><b>${t.points}</b></div><div><small>${above?'Öndeki '+esc(above.name):'Durum'}</small><b>${above?above.points-t.points+' puan':'Lider'}</b></div><div><small>En iyi yarış</small><b>${best?.n?esc(best.e.name)+' · '+best.n:'—'}</b></div></div>
   <div class="p-grid">${targetBox(t)}
   <section><h3>Pilotlar</h3><ul class="p-drivers">${drivers.map(d=>`<li><a href="#pilot/${esc(d.id)}">${portrait(d,'b-face')}<span><strong>${esc(nameOf(d.name))}</strong><small>${past.slice(-5).map(e=>result(e,d.id)).join(' · ')}</small></span><b>${d.points}<small>puan</small></b></a><i style="--w:${sum?d.points/sum*100:0}%"></i></li>`).join('')||'<li>Güncel kadroda pilot yok.</li>'}</ul></section>
   <section><h3>Yarış yarış takım puanı</h3><ol class="p-bars">${list.map(({e,n,target})=>`<li title="${esc(e.name)}"><b>${n}</b><i style="--h:${n/max}"></i>${raceFlag(e)}${target==null?'':`<small>Hedef ${target}</small>`}</li>`).join('')}</ol></section></div></section>`;
 }
 function table(){
  const list=rows().map(t=>{const h=history(t.name).filter(x=>x.points!=null);return {t,h,total:h.reduce((s,x)=>s+x.points,0),last:h.at(-1)};}).sort((a,b)=>b.total-a.total||b.t.points-a.t.points);
  const scored=list.some(x=>x.h.length);
  return `<section><h2>Patronlar ligi</h2><div class="table-wrap"><table class="f-table"><thead><tr><th>Sıra</th><th>Patron</th><th>Takım puanı</th><th>Son hedef</th><th>Hedef puanı</th></tr></thead><tbody>${list.map(({t,total,last},i)=>`<tr class="${t.name===myTeam()?'is-me':''}"><td>${scored?i+1:'—'}</td><td><a class="p-who" href="#patron/${encodeURIComponent(t.name)}" ${t.name===chosen?'aria-current="true"':''}>${picture(t)}<span><strong>${esc(bossName(t))}</strong><small>${esc(t.name)}</small></span></a></td><td>${t.points}</td><td>${last?last.target+' / '+last.actual:'—'}</td><td class="points">${total}</td></tr>`).join('')}</tbody></table></div>
   <p class="note">${scored?'Son hedef sütunu, patronun hedefini ve takımın aldığı puanı gösterir.':'İlk hedef puanları '+esc(events.find(e=>e.round===firstRound).name)+' yarışından gelecek. Hedefler, sıralama başlayınca herkese açılır.'}</p></section>`;
 }
 function html(){
  const list=rows(),t=list.find(x=>x.name===chosen)||list[0];
  if(!t)return '<p>Ligde kayıtlı takım patronu yok.</p>';
  chosen=t.name;
  const u=cloud.ready&&cloud.user();
  return `${error?`<p role="alert">${esc(error)}</p>`:''}${cloud.ready&&!u?'<p class="note">Takım patronuysan hedef koymak için <button type="button" class="f-link" data-login>Discord ile giriş yap</button>.</p>':''}${desk(t)}${table()}`;
 }
 function page(team=''){
  chosen=currentTeams.some(t=>t.name===team)?team:myTeam()||'';
  message='';value=null;
  return `<div class="patron">${heading('Patron masası','Takım patronlarının yeri','2. SEZON')}<div class="f-body">${html()}</div></div>`;
 }
 function refresh(focus){
  if(!root?.isConnected)return;
  root.querySelector('.f-body').innerHTML=html();
  if(focus)root.querySelector(focus)?.focus({preventScroll:true});
 }
 async function sync(){
  if(!cloud.ready)return;
  const who=cloud.user()?.id;
  try{
   const [m,t]=await Promise.all([cloud.members(),cloud.targets()]);
   if(cloud.user()?.id!==who)return;
   people=m;targets=t;error='';value=null;
   if(!location.hash.split('/')[1]&&myTeam())chosen=myTeam();
  }catch(e){console.error(e);error='Patron kayıtları şu an yüklenemedi.';}
  refresh();
 }
 async function submit(){
  const round=currentRound(),e=round?.event,id=cloud.user()?.id,target=value;
  if(!e||!id)return;
  if(Date.now()>=lockOf(e)){message='Hedefler kilitlendi, değişiklik kaydedilemedi.';return refresh();}
  try{
   await cloud.saveTarget(e.id,target);
   targets=[...targets.filter(x=>x.user_id!==id||x.event_id!==e.id),{user_id:id,event_id:e.id,target}];
   message='Hedefin kaydedildi. Kilide kadar değiştirebilirsin.';
  }catch(err){console.error(err);message='Hedef kaydedilemedi, birazdan tekrar dene.';}
  refresh('.p-range input');
 }
 function bind(main){
  root=main.querySelector('.patron');
  if(!root)return;
  root.addEventListener('click',e=>{const b=e.target.closest('[data-target]');if(b){b.disabled=true;submit();}});
  root.addEventListener('input',e=>{
   if(e.target.type!=='range')return;
   value=+e.target.value;message='';
   const saved=targetOf(myTeam(),currentRound().event),b=root.querySelector('[data-target]');
   root.querySelector('output').textContent=value;b.disabled=saved===value;b.textContent=saved===value?'Kaydedildi':'Hedefi kaydet';
  });
  // Resim açılmazsa takım arması görünür.
  root.addEventListener('error',e=>{if(e.target.matches?.('.p-avatar'))e.target.remove();},true);
  sync();
 }
 cloud.onChange(()=>{people=null;targets=[];if(root?.isConnected)sync();});
 return {page,bind};
}
