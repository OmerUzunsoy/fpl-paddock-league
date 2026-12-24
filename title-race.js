import {currentPilots,currentTeamMembers} from './roster.js';
import {newSeason} from './season.js';
import {earned} from './form.js';
import {trend} from './paddock.js';
import {buildForecast} from './forecast.js';
import {traceColors} from './lap-analysis.js';
import {simulate} from './title-worker.js';

function runModel(input){
 let pending;
 pending=new Promise(resolve=>{
  // Run away from the UI, with a local fallback if workers are unavailable.
  let worker,timer;
  function finish(value){
   clearTimeout(timer);
   worker?.terminate();
   resolve(value||simulate(input));
  }
  try{
   worker=new Worker(new URL('title-worker.js'+new URL(import.meta.url).search,import.meta.url),{type:'module'});
   worker.onmessage=e=>finish(e.data);
   worker.onerror=()=>finish();
   timer=setTimeout(()=>finish(),8000);
   worker.postMessage(input);
  }catch{finish()}
 });
 return pending;
}

export function titleRace(ui){
 const {standings,nameOf,esc,heading,portrait,teamLogo,currentTeam}=ui;
 const teams=standings('takimlar'),all=standings('pilotlar');
 const drivers=all.filter(p=>currentPilots.some(d=>p.id===d.id));
 const {input,stats,scored:rounds,next}=buildForecast(newSeason.races,drivers,teams);
 const {sessions}=input;
 let simulated;
 const projection=()=>simulated??=runModel(input);
 const pct=n=>n>0&&n<.1?'&lt; %0,1':'%'+n.toFixed(1).replace('.',',');
 const notice=`<div class="sim-notice"><strong>Simülasyonlara göre</strong><span>5.000 senaryo · ${rounds.length} etapta kaydedilen puanlar</span></div>`;
 const model=`<details class="insight-help"><summary>Tahminler nasıl hesaplanıyor?</summary>
 <p>Her puan güncellemesinde bu sezonun kayıtlarıyla 5.000 kez sezonun kalanını simüle ediyoruz. Şampiyonluk hesabı güncel puan tablosundan başlıyor. Sıradaki Grand Prix tahmini aynı simülasyonlardaki ilk ana yarıştan geliyor.</p>
 <p>Pilotun performansında <b>%40</b> katıldığı yarış ve sprintlerde alabileceği puanların ne kadarını topladığına, <b>%25</b> yarış temposuna, <b>%20</b> yarış ve sprint sıralama derecelerine, <b>%15</b> temiz sürüşe bakıyoruz. Zaman cezaları ve pist sınırı uyarıları temiz sürüş puanını düşürüyor. Ayrıca yarışları bitirme oranını hesaba katıyoruz.</p>
 <p>Eksik ölçümlerde lig ortalamasını kullanıyoruz. Her ölçüte bir, finiş oranına üç yarışlık ortalama ekleyerek tek bir sonucun etkisini sınırlıyoruz. Az yarışa çıkan pilotların performansı simülasyonlar arasında daha çok değişebiliyor.</p>
 <p>Güncel F1 kadrosunun kalan tüm oturumlara katılacağını varsayıyoruz. Aynı yarışta pilotların kazandığı puanlar takımlarına da ekleniyor. Sezon sonunda eşit puanlı liderler olasılığı paylaşıyor. %0,0, 5.000 senaryoda hiç şampiyonluk çıkmadığını gösteriyor. Matematiksel olarak şansı kalmayanlar “Elendi” olarak işaretleniyor. Gelecek yarışın hava durumu ve pist özellikleri modele dahil değil. Özellikle sezon başında tahminler değişebilir.</p></details>`;
 function history(p,team){
  const values=[0];
  for(const r of rounds)values.push(values.at(-1)+earned(r,p,team));
  return values;
 }
 const name=(p,team)=>esc(team?p.name:nameOf(p.name));
 function tabs(team){
  return '<div class="insight-tabs"><a href="#sampiyona/pilotlar" '+(!team?'aria-current="page"':'')+'>Pilotlar</a><a href="#sampiyona/takimlar" '+(team?'aria-current="page"':'')+'>Takımlar</a><a href="#tahmin">Sıradaki yarış ↗</a><a href="#puanlar/'+(team?'takimlar':'pilotlar')+'">Puan tablosu ↗</a></div>';
 }
 const seats=(p,team)=>team?currentTeamMembers(p.name).length:1;
 const max=(p,team)=>sessions.reduce((n,s)=>n+s.slice(0,seats(p,team)).reduce((a,b)=>a+b,0),0);
 const chartColors=(team,pair)=>traceColors(team?pair.map(t=>({team:t.name})):pair);
 function graph(team,a,b){
  const list=team?teams:all;
  const pair=[list[a],list[b]];
  const labels=['Start',...rounds.map(r=>'E'+r.round)];
  return trend(labels,pair.map(p=>({name:name(p,team),values:history(p,team)})),0,chartColors(team,pair))+
   '<div class="points-path">'+rounds.map((e,i)=>'<a href="#sonuclar/'+e.id+'">'+ui.raceFlag(e)+' '+esc(e.name)+' <b>'+history(pair[0],team)[i+1]+' / '+history(pair[1],team)[i+1]+'</b></a>').join('')+'</div>';
 }
 function page(kind){
  const team=kind==='takimlar',series=team?teams:all;
  const palette=chartColors(team,series.slice(0,2));
  const select=(set,index)=>set.map((p,i)=>'<option value="'+i+'" '+(i===index?'selected':'')+'>'+name(p,team)+'</option>').join('');
  return heading('Şampiyonluk yarışı','2. sezon · '+sessions.filter(s=>s.length===10).length+' yarış ve '+sessions.filter(s=>s.length===8).length+' sprint kaldı')+tabs(team)+notice+
  `<div id="title-view" data-kind="${team?'team':'driver'}" class="insight-columns">
  <section><h2>${team?'Takımlar':'Pilotlar'} şampiyonluğu</h2>
   <div class="odds-head"><span>${team?'Takım':'Pilot'}</span><span>Puan</span><span>Şampiyonluk ihtimali</span></div>
   <div id="odds" aria-live="polite">Simülasyonlar çalışıyor…</div></section>
  <section><h2>Puan gelişimi</h2><div class="insight-dark"><div class="chart-selects">${[0,1].map(i=>'<select aria-label="'+(i+1)+'. seri" data-index="'+i+'" style="border-left:4px solid '+palette[i]+'">'+select(series,i)+'</select>').join('')}</div><div id="season-chart">${graph(team,0,1)}</div></div>
  <div id="title-leader"></div>${model}</section></div>`;
 }
 function prediction(){
  if(!next)return heading('Yarış favorileri','Sezon tamamlandı.')+'<a href="#sampiyona" class="pit-link">Şampiyonluk yarışı ↗</a>';
  return heading(next.name+' GP favorileri',next.circuit+' · '+new Date(next.startsAt).toLocaleDateString('tr-TR',{day:'numeric',month:'long',timeZone:'Europe/Istanbul'})+' · '+next.round+'. etap','2. SEZON · SIRADAKİ YARIŞ',next)+
   '<div class="insight-tabs"><a href="#tahmin" aria-current="page">Yarış favorileri</a><a href="#sampiyona">Pilotlar şampiyonluğu</a><a href="#sampiyona/takimlar">Takımlar şampiyonluğu</a></div>'+
   notice+'<div id="gp-forecast" aria-live="polite">Simülasyonlar çalışıyor…</div>'+model;
 }
 function showPrediction(el,result){
  const ranked=drivers.map((p,i)=>({p,i,...result.next[i]})).sort((a,b)=>b.wins-a.wins||b.podiums-a.podiums||b.topFive-a.topFive);
  const chance=n=>pct(100*n/result.runs);
  const cards=ranked.slice(0,3).map(({p,i,wins},k)=>{
   const t=currentTeam(p.team),st=stats[i];
   return `<a class="pick-card" href="#pilot/${p.id}" style="--team:${t.color}">
    <div><small>${teamLogo(t)} ${esc(t.name)}</small>
    <h3>${name(p,false)}</h3>
    <b>${chance(wins)}</b><span>Galibiyet ihtimali</span></div>
    <i>0${k+1}</i>${portrait(p,'pick-photo')}
    <div class="pick-history">${st.history.slice(-2).map(({event,result})=>'<span>'+ui.raceFlag(event)+esc(event.name)+' <b>'+esc(result)+'</b></span>').join('')||'İlk yarışını bekliyor'}</div></a>`;
  }).join('');
  function table(rows,offset){
   return `<div class="pick-list"><div class="pick-line pick-labels"><span>Pilot</span><span>Galibiyet</span><span>Podyum</span><span>İlk 5</span></div>`+
    rows.map(({p,wins,podiums,topFive},i)=>{
     const t=currentTeam(p.team);
     return `<a class="pick-line" style="--team:${t.color}" href="#pilot/${p.id}"><div><i>${i+offset+1}</i>${portrait(p,'row-portrait')}<div><strong>${name(p,false)}</strong><small>${esc(t.name)}</small></div></div>
      ${[wins,podiums,topFive].map(n=>'<b style="--chance:'+100*n/result.runs+'%">'+chance(n)+'</b>').join('')}</a>`;
    }).join('')+'</div>';
  }
  const leader=ranked[0],st=stats[leader.i];
  el.innerHTML=`<h2 class="insight-sub">Galibiyet favorileri</h2><div class="pick-cards">${cards}</div>
   <p class="prediction-note"><strong>${name(leader.p,false)}</strong> 5.000 simülasyonun ${leader.wins.toLocaleString('tr-TR')} tanesinde kazandı. ${st.starts?'Bu sezon start aldığı '+st.starts+' ana yarışta '+st.racePoints+' puan topladı.':''}</p>
   <h2 class="insight-sub">Tahmini ilk 5</h2>
   <p class="note">Pilotlar galibiyet olasılığına göre sıralandı. Podyum ilk üçte, ilk 5 ise ilk beşte bitirme ihtimalini gösterir. İki oran da galibiyetleri içerir.</p>
   ${table(ranked.slice(0,5),0)}
   <details class="insight-help"><summary>Diğer pilotların ihtimalleri</summary>${table(ranked.slice(5),5)}</details>`;
 }
 function showOdds(el,team,projection){
  if(!el.isConnected)return;
  const list=team?teams:drivers;
  const chances=team?projection.constructors:projection.drivers;
  const rows=list.map((p,i)=>({p,chance:100*chances[i]/projection.runs})).sort((a,b)=>b.chance-a.chance||b.p.points-a.p.points);
  const {p:leader,chance:top}=rows[0];
  const summary=el.closest('#title-view').querySelector('#title-leader');
  const line=team?currentTeamMembers(leader.name).map(d=>name(d,false)).join(' · '):esc(leader.team);
  summary.innerHTML=`<div class="sim-favourite" style="--team:${(team?leader:currentTeam(leader.team)).color}"><div><small>${sessions.length?'Şampiyonluk favorisi':'Sezon sonu'} · ${pct(top)}</small><h3>${name(leader,team)}</h3>
  <p>${line}</p><p>${leader.points} puan · ${max(leader,team)} puan daha kazanabilir</p></div>
  ${team?'<img class="sim-car" src="'+esc(leader.car)+'" alt="">':portrait(leader,'sim-driver')}</div>`;
  el.innerHTML=rows.map(({p,chance})=>{
   const t=team?p:currentTeam(p.team);
   const label=p.points+max(p,team)<list[0].points?'Elendi':pct(chance);
   return `<a class="odds-row" href="#${team?'takim/'+encodeURIComponent(p.name):'pilot/'+p.id}" style="--team:${t.color}">
    ${team?teamLogo(t):portrait(p,'row-portrait')}<strong>${name(p,team)}</strong><span>${p.points} p</span>
    <div><i style="width:${chance}%"></i></div><b>${label}</b></a>`;
  }).join('');
 }
 function bind(root){
  const forecast=root.querySelector('#gp-forecast');
  if(forecast){
   projection().then(result=>{if(forecast.isConnected)showPrediction(forecast,result)});
   return;
  }
  const section=root.querySelector('#title-view');
  if(!section)return;
  const team=section.dataset.kind==='team';
  const selects=section.querySelectorAll('.chart-selects select');
  for(const sel of selects)sel.onchange=()=>{
   if(selects[0].value===selects[1].value)selects[1-Number(sel.dataset.index)].selectedIndex=sel.selectedIndex?0:1;
   const colors=chartColors(team,[...selects].map(el=>(team?teams:all)[+el.value]));
   selects.forEach((el,i)=>el.style.borderLeftColor=colors[i]);
   section.querySelector('#season-chart').innerHTML=graph(team,+selects[0].value,+selects[1].value);
  };
  const el=root.querySelector('#odds');
  projection().then(result=>showOdds(el,team,result));
 }
 // Ana sayfa ve yarış ön izlemesi aynı simülasyonu paylaşır.
 async function favourites(){
  if(!next)return null;
  const result=await projection();
  const show=n=>pct(100*n/result.runs);
  return drivers.map((p,i)=>({p,...result.next[i]})).sort((a,b)=>b.wins-a.wins||b.podiums-a.podiums)
   .map(({p,wins,podiums})=>({p,wins,win:show(wins),podium:show(podiums)}));
 }
 return {page,bind,prediction,favourites};
}
