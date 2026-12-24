// Puan hesaplayıcı: sıradaki yarışın sonucunu kur, klasman anında değişsin.
// Seçim adres çubuğuna yazılır; bağlantı yarıştan sonra açılırsa tahmin gerçek sonuçla karşılaştırılır.
import {newSeason} from './season.js';
import {racePoints,sprintPoints} from './forecast.js';
import {load,save} from './pilotum.js';

const slug={'Yarış':2,'Sprint':3};
const storeKey=id=>'fpl-tahmin-'+id;
const pointsFor={'Yarış':racePoints,'Sprint':sprintPoints};
const has=(event,session)=>event.results.some(r=>r.session===session);

export function hesap(ui){
 const {esc,nameOf,portrait,teamLogo,currentTeam,pilotByName,standings,heading,raceFlag,titleStudio}=ui;
 const next=newSeason.races.find(e=>!e.completed);
 const idOf=row=>row.pilotId||pilotByName(row.name)?.id;
 const finishers=(event,session)=>event.results.filter(r=>r.session===session&&r.position>0&&(!r.status||r.status==='FIN'||r.classified)).sort((a,b)=>a.position-b.position);
 const parse=(text,session)=>[...new Set((text||'').split('.').filter(id=>ui.drivers.some(d=>d.id===id)))].slice(0,pointsFor[session].length);
 const label=id=>nameOf(ui.drivers.find(d=>d.id===id).name);

 function score(event,picks){
  const real=finishers(event,'Yarış').map(idOf);
  const exact=picks.filter((id,i)=>real[i]===id).length;
  const podium=picks.slice(0,3).filter(id=>real.slice(0,3).includes(id)).length;
  return {real,exact,podium};
 }
 // Yarış sonucu girildikten sonra, bu cihazdaki tahminin özeti.
 function note(event){
  const picks=parse((load(storeKey(event.id))||'').split('/')[0],'Yarış');
  if(!event.completed||!picks.length)return '';
  const {exact}=score(event,picks);
  return `<p class="note">Tahminindeki ${picks.length} pilotun ${exact} tanesi tam yerinde. <a href="#hesapla/${event.id}/${picks.join('.')}">Karşılaştır</a></p>`;
 }
 function compared(event,picks){
  const {real,exact,podium}=score(event,picks);
  return heading(event.name+' tahmini','Tahmin edilen sıra ile gerçek sonuç yan yana.','2. SEZON',event)+
   `<div class="calc-score"><p><b>${exact}</b> / ${picks.length}<span>tam yerinde</span></p><p><b>${podium}</b> / 3<span>podyumda doğru isim</span></p></div>
   <ol class="calc-compare">${picks.map((id,i)=>{
    const p=ui.drivers.find(d=>d.id===id),at=real.indexOf(id);
    return `<li class="${at===i?'is-hit':''}" style="--team:${currentTeam(p.team).color}"><b>${i+1}</b>${portrait(p,'b-face')}<strong>${esc(label(id))}</strong><span>${at===i?'Tam yerinde':at<0?'Yarışı bitirmedi':'Sonuç P'+(at+1)}</span></li>`;}).join('')}</ol>
   <div class="insight-tabs"><a href="#sonuclar/${event.id}">Yarış sonucu</a>${next?`<a href="#hesapla">${esc(next.name)} için tahmin yap</a>`:''}</div>`;
 }
 function page(id,race,sprint){
  const asked=newSeason.races.find(e=>e.id===id);
  if(asked?.completed&&parse(race,'Yarış').length)return compared(asked,parse(race,'Yarış'));
  if(!next)return heading('Puan hesaplayıcı','Sezon tamamlandı.')+'<a class="pit-link" href="#puanlar">Puan tablosu</a>';
  const sessions=[...(next.hasSprint&&!has(next,'Sprint')?['Sprint']:[]),'Yarış'];
  return heading('Puan hesaplayıcı',next.name+' GP nasıl biterse şampiyona ne olur? Pilotlara bitirdikleri sırayla dokun.','2. SEZON',next)+
   `<div class="calc" data-calc data-race="${esc(id===next.id?race||'':'')}" data-sprint="${esc(id===next.id?sprint||'':'')}">
    <section class="calc-pick" aria-label="Sonucu kur">
     ${sessions.length>1?`<div class="calc-tabs" role="group" aria-label="Oturum">${sessions.map(s=>`<button type="button" data-session="${s}">${s}</button>`).join('')}</div>`:''}
     <ol class="calc-slots"></ol>
     <h2 class="calc-ask"></h2>
     <div class="calc-pool"></div>
     <div class="calc-tools"><button type="button" class="cta" data-share>Tahminimi paylaş</button><button type="button" data-fill>Favorilerle doldur</button><button type="button" data-clear>Temizle</button></div>
     <p class="note">Seçimin bu cihazda saklanır. Paylaştığın bağlantı yarıştan sonra açılırsa tahminin sonuçla karşılaştırılır.</p>
    </section>
    <section class="calc-table" aria-label="Yeni klasman">
     <div class="calc-tabs" role="group" aria-label="Klasman"><button type="button" data-kind="pilotlar">Pilotlar</button><button type="button" data-kind="takimlar">Takımlar</button></div>
     <p class="calc-line" aria-live="polite"></p><ol></ol>
    </section></div>`;
 }
 function bind(root){
  const calc=root.querySelector('[data-calc]');
  if(!calc)return;
  const $=s=>calc.querySelector(s);
  const [storedRace,storedSprint]=calc.dataset.race||calc.dataset.sprint?[calc.dataset.race,calc.dataset.sprint]:(load(storeKey(next.id))||'').split('/');
  const picks={'Yarış':parse(storedRace,'Yarış'),'Sprint':has(next,'Sprint')||!next.hasSprint?[]:parse(storedSprint,'Sprint')};
  let session='Yarış',kind='pilotlar',built='';
  const field=standings('pilotlar');
  const path=()=>next.id+'/'+picks['Yarış'].join('.')+(picks.Sprint.length?'/'+picks.Sprint.join('.'):'');

  function gained(row,group){
   let sum=0;
   for(const [name,list] of Object.entries(picks))list.forEach((id,i)=>{
    const p=ui.drivers.find(d=>d.id===id);
    if(group==='pilotlar'?id===row.id:p.team===row.name)sum+=pointsFor[name][i];
   });
   return sum;
  }
  function table(){
   const base=standings(kind).map(r=>({...r,gain:gained(r,kind)}));
   const rows=base.map(r=>({...r,total:r.points+r.gain})).sort((a,b)=>b.total-a.total);
   const list=$('.calc-table ol');
   if(built!==kind){
    built=kind;
    list.style.setProperty('--rows',base.length);
    list.innerHTML=base.map(r=>{
     const t=kind==='pilotlar'?currentTeam(r.team):r;
     return `<li data-row="${esc(r.name)}" style="--team:${t.color}"><b class="c-rank"></b><i class="b-move"></i>${kind==='pilotlar'?portrait(r,'b-face'):teamLogo(t)}<strong>${esc(kind==='pilotlar'?nameOf(r.name):r.name)}</strong><span class="c-gain"></span><b class="c-total"></b></li>`;}).join('');
   }
   const items=new Map([...list.children].map(li=>[li.dataset.row,li]));
   rows.forEach((r,i)=>{
    const li=items.get(r.name),rank=rows.findIndex(o=>o.total===r.total)+1,move=r.rank-rank;
    li.style.setProperty('--rank',i);
    li.querySelector('.c-rank').textContent=rank;
    const arrow=li.querySelector('.b-move');
    arrow.className='b-move '+(move>0?'up':move<0?'down':'');
    arrow.textContent=move?(move>0?'▲':'▼')+Math.abs(move):'';
    li.querySelector('.c-gain').textContent=r.gain?'+'+r.gain:'';
    li.querySelector('.c-total').textContent=r.total;
   });
   const [first,second]=rows,before=standings(kind)[0],title=r=>kind==='pilotlar'?nameOf(r.name):r.name;
   const any=picks['Yarış'].length+picks.Sprint.length,gap=first.total-second.total;
   $('.calc-line').textContent=!any?'Şu anki klasman. Seçim yaptıkça değişir.':gap===0?`${title(first)} ve ${title(second)} zirvede eşit.`:
    `${title(first)} ${first.name===before.name?'liderliği korur':'liderliği alır'}, ${title(second)} ${gap} puan geride.`;
  }
  function draw(){
   const list=picks[session],points=pointsFor[session],full=list.length===points.length;
   calc.querySelectorAll('[data-session]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.session===session)));
   calc.querySelectorAll('[data-kind]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.kind===kind)));
   $('.calc-slots').innerHTML=points.map((value,i)=>{
    const p=list[i]&&ui.drivers.find(d=>d.id===list[i]);
    return p?`<li style="--team:${currentTeam(p.team).color}"><button type="button" data-remove="${i}" aria-label="${i+1}. ${esc(label(p.id))}, listeden çıkar"><b>${i+1}</b>${portrait(p,'b-face')}<strong>${esc(label(p.id))}</strong><span>${value} p</span><i aria-hidden="true">×</i></button></li>`:
     `<li class="is-open${i===list.length?' is-turn':''}"><b>${i+1}</b><span>${value} p</span></li>`;}).join('');
   $('.calc-ask').textContent=full?'İlk '+points.length+' tamam':(list.length+1)+'. kim bitirir?';
   $('.calc-pool').hidden=full;
   $('.calc-pool').innerHTML=field.filter(r=>!list.includes(r.id)).map(r=>`<button type="button" data-add="${esc(r.id)}" style="--team:${currentTeam(r.team).color}">${portrait(r,'b-face')}<span>${esc(nameOf(r.name))}</span></button>`).join('');
   $('[data-share]').disabled=!picks['Yarış'].length;
   $('[data-clear]').disabled=!list.length;
   table();
  }
  function changed(){
   const any=picks['Yarış'].length+picks.Sprint.length;
   save(storeKey(next.id),any?path().slice(next.id.length+1):null);
   history.replaceState(null,'','#hesapla'+(any?'/'+path():''));
   draw();
  }
  async function share(button){
   const url=location.href.split('#')[0]+'#hesapla/'+path(),text=next.name+' GP tahminim: '+picks['Yarış'].slice(0,3).map((id,i)=>(i+1)+'. '+label(id)).join(', ');
   if(matchMedia('(pointer:coarse)').matches&&navigator.share){try{await navigator.share({title:'FPL tahminim',text,url});}catch{}return;}
   try{await navigator.clipboard.writeText(text+'\n'+url);button.textContent='Bağlantı kopyalandı';}
   catch{button.textContent='Adres çubuğundan kopyala';}
   setTimeout(()=>{button.textContent='Tahminimi paylaş';},2600);
  }
  calc.addEventListener('click',async e=>{
   const b=e.target.closest('button');
   if(!b)return;
   const list=picks[session],d=b.dataset;
   if(d.session){session=d.session;draw();}
   else if(d.kind){kind=d.kind;draw();}
   else if(d.add){list.push(d.add);changed();(calc.querySelector('[data-add]')||$('[data-share]')).focus({preventScroll:true});}
   else if(d.remove!=null){list.splice(+d.remove,1);changed();}
   else if('clear' in d){picks[session]=[];changed();}
   else if('share' in d)share(b);
   else if('fill' in d){
    const into=session;b.disabled=true;
    const order=(await titleStudio.favourites()||[]).map(f=>f.p.id);
    b.disabled=false;
    if(!calc.isConnected)return;
    for(const id of order)if(!picks[into].includes(id)&&picks[into].length<pointsFor[into].length)picks[into].push(id);
    changed();
   }
  });
  draw();
 }
 return {page,bind,note};
}
