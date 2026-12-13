import {currentPilots,currentTeamMembers} from './roster.js';
import {newSeason} from './season.js';
import {rounds,earned,at,finished} from './form.js';
import {trend} from './paddock.js';
const sprints=[8,7,6,5,4,3,2,1],races=[25,18,15,12,10,8,6,4,2,1];
let projection,worker;
const sessions=newSeason.races.filter(e=>!e.completed).flatMap(e=>[
 ...(e.hasSprint&&!e.results.some(r=>r.session==='Sprint')?[sprints]:[]),races]);
const palette=['#ff524b','#27dcdd'];
export function titleRace(ui){
 const {standings,ratings,nameOf,esc,heading,portrait,teamLogo,currentTeam}=ui;
 const teams=standings('takimlar'),all=standings('pilotlar');
 const drivers=all.filter(p=>currentPilots.some(d=>p.id===d.id));
 function history(p,team){
  const values=[0];
  for(const r of rounds)values.push(values.at(-1)+earned(r,p,team));
  return values;
 }
 function data(){
  const grid=drivers.map(p=>{
   const starts=rounds.map(e=>at(e,p,'Yarış')).filter(r=>r&&!['DNS','WD','DNP'].includes(r.status));
   const finishes=starts.filter(finished);
   const points=finishes.reduce((s,r)=>s+r.points,0);
   const form=(points+5*5)/(finishes.length+5);
   const rating=ratings.get(p.id)?.current??65;
   return {pts:p.points,team:teams.findIndex(t=>t.name===p.team),
    weight:Math.exp((form-5)/5+(rating-65)/24),finish:(finishes.length+8)/(starts.length+10)};
  });
  return {grid,teams:teams.map(t=>t.points),sessions,seed:84521+rounds.length};
 }
 const name=(p,team)=>esc(team?p.name:nameOf(p.name));
 function tabs(team){
  return '<div class="insight-tabs"><a href="#sampiyona/pilotlar" '+(!team?'aria-current="page"':'')+'>Pilotlar</a><a href="#sampiyona/takimlar" '+(team?'aria-current="page"':'')+'>Takımlar</a><a href="#puanlar/'+(team?'takimlar':'pilotlar')+'">Puan tablosu ↗</a></div>';
 }
 const seats=(p,team)=>team?currentTeamMembers(p.name).length:1;
 const max=(p,team)=>sessions.reduce((n,s)=>n+s.slice(0,seats(p,team)).reduce((a,b)=>a+b,0),0);
 function graph(team,a,b){
  const list=team?teams:all;
  const pair=[list[a],list[b]];
  const labels=['Start',...rounds.map(r=>'E'+r.round)];
  return trend(labels,pair.map(p=>({name:name(p,team),values:history(p,team)})))+
   '<div class="points-path">'+rounds.map((e,i)=>'<a href="#sonuclar/'+e.id+'">'+ui.raceFlag(e)+' '+esc(e.name)+' <b>'+history(pair[0],team)[i+1]+' / '+history(pair[1],team)[i+1]+'</b></a>').join('')+'</div>';
 }
 function calculator(team,idx,count){
  const list=team?teams:drivers,p=list[idx];
  const rival=list.find(r=>r!==p);
  const limit=max(p,team),extra=sessions.reduce((s,pts)=>s+pts.slice(seats(p,team),seats(p,team)+seats(rival,team)).reduce((a,b)=>a+b,0),0);
  const diff=p.points+limit-rival.points-extra;
  const projected=p.points+count;
  const other=projected-rival.points-1;
  const status=other<0?'Bu senaryoda '+name(rival,team)+' bugünkü puanıyla bile geride kalmaz.':
    name(rival,team)+' en fazla '+other+' puan daha alırsa '+name(p,team)+' rakibinin önünde bitirir.';
  return `<div class="math-numbers"><span>Şu an <b>${p.points}</b></span><span>Kalan azami <b>+${limit}</b></span><span>Sezon tavanı <b>${p.points+limit}</b></span></div>
  <p>${name(p,team)} her seansta ilk ${seats(p,team)===2?'iki sırayı alır':'sırayı alır'}, ${name(rival,team)} hemen arkasında bitirirse ikisi arasındaki final farkı <b>${diff===0?'0':Math.abs(diff)+' puan · '+name(diff>0?p:rival,team)+' önde'}</b>.</p>
  <p><b>Final toplamı · ${projected} puan</b><br>${status}</p>`;
 }
 function page(kind){
  const team=kind==='takimlar',list=team?teams:drivers,series=team?teams:all;
  const select=(set,index)=>set.map((p,i)=>'<option value="'+i+'" '+(i===index?'selected':'')+'>'+name(p,team)+'</option>').join('');
  return heading('Şampiyonluk yarışı','2. sezon · '+rounds.length+' etap tamamlandı · '+sessions.filter(s=>s===races).length+' yarış ve '+sessions.filter(s=>s===sprints).length+' sprint kaldı')+tabs(team)+
  `<div id="title-view" data-kind="${team?'team':'driver'}" class="insight-columns">
  <section><h2>Puan gelişimi</h2><div class="insight-dark"><div class="chart-selects">${[0,1].map(i=>'<select aria-label="'+(i+1)+'. seri" data-index="'+i+'" style="border-left:4px solid '+palette[i]+'">'+select(series,i)+'</select>').join('')}</div><div id="season-chart">${graph(team,0,1)}</div></div></section>
  <section><h2>Şampiyonluk hesabı</h2><select id="candidate" aria-label="Şampiyonluk adayı">${select(list,0)}</select>
  <label class="assumption">Kalan oturumlarda kazanılacak puan <output id="addition">${max(list[0],team)}</output><input type="range" aria-label="Kalan puan senaryosu" id="score-range" min="0" max="${max(list[0],team)}" value="${max(list[0],team)}"></label>
  <div id="scenario">${calculator(team,0,max(list[0],team))}</div></section></div>
  <h2 class="insight-sub">Şampiyonluk olasılıkları</h2><p class="note">5.000 sezon simülasyonu · Mevcut kadrolar sabit kabul edilir. Özellikle sezon başında belirsizlik yüksektir.</p>
  <div id="odds" aria-live="polite">Olasılıklar hesaplanıyor…</div>
  <details class="insight-help"><summary>Tahmin modeli</summary><p>Her oturumda aktif F1 pilotlarının genel reytingine ve bitirdikleri yarış başına puanına göre ağırlıklı bir sıralama üretilir. Küçük örneklemi dengelemek için beş yarışlık 5 puan ortalaması ve on startlık %80 finiş oranı başlangıç kabulüdür. Yarış ve sprint puanları aynı simülasyondan takımlara eklenir. Eşit liderler olasılığı paylaşır. Konuk pilotlar gelecekteki yarışlara dahil edilmez.</p><p>Azami puan mevcut koltuk sayısına göre hesaplanır. Pilot için yarış başına 25, sprintte 8, iki pilotlu takım için 43 ve 15 puan alınabilir. Kaydırıcı yalnızca seçilen aday ve en yüksek puanlı rakibini kıyaslar. Diğer rakipler tahmin tablosunda hesaba katılır.</p></details>`;
 }
 function showOdds(el,team){
  if(!el.isConnected)return;
  const list=team?teams:drivers;
  const chances=team?projection.constructors:projection.drivers;
  const rows=list.map((p,i)=>({p,chance:100*chances[i]/projection.runs})).sort((a,b)=>b.chance-a.chance||b.p.points-a.p.points);
  el.innerHTML=rows.map(({p,chance})=>{
   const t=team?p:currentTeam(p.team);
   const label=p.points+max(p,team)<list[0].points?'Elendi':chance<.1?'&lt; %0,1':'%'+chance.toFixed(1).replace('.',',');
   return `<a class="odds-row" href="#${team?'takim/'+encodeURIComponent(p.name):'pilot/'+p.id}" style="--team:${t.color}">
    ${team?teamLogo(t):portrait(p,'row-portrait')}<strong>${name(p,team)}</strong><span>${p.points} p</span>
    <div><i style="width:${chance}%"></i></div><b>${label}</b></a>`;
  }).join('');
 }
 function bind(root){
  const section=root.querySelector('#title-view');
  if(!section)return;
  const team=section.dataset.kind==='team',set=team?teams:drivers;
  const selects=section.querySelectorAll('.chart-selects select');
  for(const sel of selects)sel.onchange=()=>{
   if(selects[0].value===selects[1].value)selects[1-Number(sel.dataset.index)].selectedIndex=sel.selectedIndex?0:1;
   section.querySelector('#season-chart').innerHTML=graph(team,+selects[0].value,+selects[1].value);
  };
  const select=section.querySelector('#candidate'),slider=section.querySelector('#score-range');
  slider.oninput=()=>{
   section.querySelector('#addition').value=slider.value;
   section.querySelector('#scenario').innerHTML=calculator(team,+select.value,+slider.value);
  };
  select.onchange=()=>{slider.value=slider.max=max(set[+select.value],team);slider.oninput()};
  const el=root.querySelector('#odds');
  if(projection){showOdds(el,team);return}
  if(!worker){
   worker=new Worker(new URL('title-worker.js'+new URL(import.meta.url).search,import.meta.url));
   worker.postMessage(data());
  }
  worker.onmessage=e=>{projection=e.data;worker.terminate();worker=null;showOdds(el,team)};
  worker.onerror=()=>{el.textContent='Tahminler yüklenemedi. Puan hesabını yukarıdan kullanabilirsiniz.';worker?.terminate();worker=null};
 }
 return {page,bind};
}
