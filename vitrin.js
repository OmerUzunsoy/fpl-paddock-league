// Ana sayfa ve yarış ön izlemesi.
import {newSeason} from './season.js';
import {trackIDs} from './paddock.js';
import {awards} from './form.js';
import {driverCodes,towerShell,mountTower} from './kule.js';
import {startingGrid} from './grid.js';

const zone='Europe/Istanbul';
const fmt=(iso,options)=>new Intl.DateTimeFormat('tr-TR',{timeZone:zone,...options}).format(new Date(iso));
const lapClock=ms=>Math.floor(ms/60000)+':'+((ms%60000)/1000).toFixed(3).padStart(6,'0');
// Takvimdeki pist adları ile arşivdekiler farklı yazılabiliyor.
const sameCircuit=(a,b)=>a.name===b.name||a.circuit===b.circuit||(a.name==='Monako'&&b.name==='Monaco');

export function vitrin(ui){
 const {esc,nameOf,currentTeam,team,portrait,teamLogo,raceFlag,pilotByName,standings,ratings,drivers,archive,archiveRows,stream,titleStudio,rankChange}=ui;
 const races=newSeason.races;
 const telemetryRaces=races.filter(e=>e.completed&&e.telemetry);
 const sheetOrder=['Yarış','Sprint','Sıralama','Sprint sıralaması'];
 // Kadrodan ayrılan pilotların fotoğrafı gösterilmez, baş harfleri yazılır.
 const face=(p,name,cls)=>(p&&portrait(p,cls))||`<span class="monogram ${cls}">${esc(nameOf(name).split(' ').map(w=>w[0]).slice(0,2).join(''))}</span>`;
 const winner=e=>e.results.find(r=>r.session==='Yarış'&&r.position===1);

 function sessionList(event){
  const now=Date.now();
  const items=(event.sessions||[]).filter(s=>s.startsAt).slice().sort((a,b)=>Date.parse(a.startsAt)-Date.parse(b.startsAt));
  const next=items.find(s=>Date.parse(s.startsAt)+(s.name==='Yarış'?3:1)*3600e3>now);
  return `<ol class="gp-sessions">${items.map(s=>{
   const past=Date.parse(s.startsAt)<=now;
   const pole=s.name==='Sıralama'&&startingGrid(event).find(r=>r.position===1);
   if(pole)return `<li class="is-done"><span>Sıralama</span><a href="#sonuclar/${event.id}/siralama">En hızlı ${esc(nameOf(pole.name))}</a><b>${pole.bestLapMs?lapClock(pole.bestLapMs):'—'}</b></li>`;
   return `<li class="${s===next?'is-next':past?'is-past':''}"><span>${esc(s.name)}</span>
    <time datetime="${s.startsAt}">${fmt(s.startsAt,{weekday:'short',day:'numeric',month:'short'})}</time><b>${fmt(s.startsAt,{hour:'2-digit',minute:'2-digit'})}</b></li>`;
  }).join('')}</ol>`;
 }
 const clock=()=>`<h2 class="clock-title">Yarışa kalan süre</h2><div class="race-clock" role="timer" aria-live="off" aria-label="Yarışa kalan süre">${
  ['Gün','Saat','Dk','Sn'].map(u=>'<span class="count-unit"><b>00</b><small>'+u+'</small></span>').join('')}</div>`;

 function hero(event,{podium='',preview=false}={}){
  const upcoming=!event.archived&&!event.completed&&Number.isFinite(Date.parse(event.startsAt));
  const next=event===ui.firstEvent();
  const cta=event.completed||event.archived?'Yarış sonucu':'Yarış ön izlemesi';
  const total=event.archived?archive.length:races.length;
  const track=event.archived?'':trackIDs[event.round-1];
  return `<section class="gp-hero${preview?' is-preview':''}" aria-label="${esc(event.name)} Grand Prix">
   <img class="gp-photo" src="${esc(event.photo||'assets/gp-12.webp')}" alt="">
   <div class="shell gp-grid">
    <div class="gp-copy">
     <p class="gp-tag">${raceFlag(event)}<span>${event.archived?'1. sezon arşivi':event.completed?'Tamamlandı':next?'Sıradaki yarış':'Yarış takvimi'}</span><span>Etap ${event.round}/${total}</span>${event.hasSprint?'<b>Sprint haftası</b>':''}</p>
     <h1><span class="${event.name.length>10?'is-long':''}">${esc(event.name)}</span> <small>Grand Prix</small></h1>
     <p class="gp-place">${esc(event.circuit||'')}${event.startsAt?' · '+fmt(event.startsAt,{weekday:'long',day:'numeric',month:'long'}):''}</p>
     ${upcoming?clock():podium}
     <div class="gp-actions">
      ${preview?'<button type="button" class="cta" data-ics>Takvimime ekle</button>':`<button type="button" class="cta" data-sheet aria-expanded="false" aria-controls="race-sheet">${cta}</button>`}
      <a class="cta ghost" href="${esc(stream)}" target="_blank" rel="noopener noreferrer"><img src="assets/kick.svg" alt="">Kick’te izle</a>
     </div>
    </div>
    <div class="gp-side">
     ${track?`<div class="gp-track" data-track="${track}" role="img" aria-label="${esc(event.circuit)} pist krokisi"></div>`:''}
     ${upcoming?sessionList(event):''}
    </div>
   </div></section>`;
 }

 function strip(active){
  const codes=driverCodes([...new Set(races.filter(e=>e.completed).map(e=>nameOf(winner(e)?.name||'')))].filter(Boolean));
  const next=ui.firstEvent();
  return `<nav class="season-strip" aria-label="Sezon"><div class="shell"><ol>${races.map(e=>{
   const win=e.completed?winner(e):null;
   const colour=win?currentTeam(win.team).color:'transparent';
   const label=`${e.round}. etap ${e.name}`+(win?`, kazanan ${nameOf(win.name)}`:`, ${fmt(e.startsAt,{day:'numeric',month:'long'})}`);
   return `<li class="${win?'is-done':e===next?'is-next':''}${e===active?' is-active':''}" style="--team:${colour}"><a href="#anasayfa/${e.id}" data-event="${e.id}"${e===active?' aria-current="true"':''} title="${esc(label)}" aria-label="${esc(label)}">
    ${raceFlag(e)}<b>${win?esc(codes.get(nameOf(win.name))):fmt(e.startsAt,{day:'numeric',month:'short'})}</b><small>${esc(e.name)}</small></a></li>`;
  }).join('')}</ol></div></nav>`;
 }

 function formChips(name,kind){
  return telemetryRaces.slice(-5).map(e=>{
   const rows=e.results.filter(r=>r.session==='Yarış'&&(kind==='takimlar'?r.team===name:r.name===name));
   if(kind==='takimlar'){
    const pts=e.results.filter(r=>r.team===name&&['Yarış','Sprint'].includes(r.session)).reduce((n,r)=>n+(r.points||0),0);
    return `<i title="${esc(e.name)} · ${pts} puan">${pts}</i>`;
   }
   const r=rows[0];
   const text=!r||['DNP','DNS'].includes(r.status)?'–':r.status==='FIN'||r.classified?r.position:'×';
   return `<i data-p="${text}" title="${esc(e.name)} · ${text==='–'?'Katılmadı':text==='×'?esc(r.status):'P'+text}">${text}</i>`;
  }).join('');
 }
 function board(kind,count){
  const driversKind=kind==='pilotlar';
  const rows=standings(kind),top=rows[0]?.points||1;
  return `<section class="board"><header><h3>${driversKind?'Pilotlar':'Takımlar'}</h3><a href="#puanlar/${kind}">Tam tablo</a></header><ol>${rows.slice(0,count).map(r=>{
   const t=driversKind?currentTeam(r.team):r;
   return `<li style="--team:${t.color};--share:${100*r.points/top}%"><a href="${driversKind?'#pilot/'+r.id:'#takim/'+encodeURIComponent(r.name)}">
    <span class="b-rank">${r.rank}</span>${rankChange(r.change)}
    ${driversKind?portrait(r,'b-face'):teamLogo(t)}
    <span class="b-name"><strong>${esc(driversKind?nameOf(r.name):r.name)}</strong><small>${driversKind?esc(t.name):''}</small></span>
    <span class="b-form" aria-label="Son etaplar">${formChips(r.name,kind)}</span>
    <b class="b-points">${r.points}</b></a></li>`;
  }).join('')}</ol></section>`;
 }

 function dataRoom(){
  const last=telemetryRaces.at(-1);
  const best=[...ratings.entries()].map(([id,r])=>({p:drivers.find(d=>d.id===id),r})).filter(x=>x.p).sort((a,b)=>b.r.current-a.r.current).slice(0,3);
  const quick=last.telemetry.drivers.filter(d=>d.bestLapMs>0).slice().sort((a,b)=>a.bestLapMs-b.bestLapMs).slice(0,2);
  const wanted=['En çok geçiş','En iyi savunma','En istikrarlı pilot'];
  const prizes=awards(last,nameOf).filter(a=>wanted.includes(a.label)&&a.winners.length);
  return `<section class="shell data-room"><div class="block-head"><h2>Veri odası</h2><a href="#karsilastir">Pilotları karşılaştır</a></div><div class="data-grid">
   <a class="data-tile is-wide" href="#tahmin"><h3>${esc(ui.firstEvent().name)} GP favorileri</h3><div data-favourites><p class="tile-wait">5.000 simülasyon çalışıyor…</p></div></a>
   <a class="data-tile" href="#hayalet/${last.id}"><h3>3D hayalet tur</h3><p>${esc(last.circuit)}, yarışın en hızlı iki turu</p><ul>${quick.map((d,i)=>`<li style="--team:${currentTeam(d.team).color}"><span>${esc(nameOf(d.name))}</span><b>${i?'+'+((d.bestLapMs-quick[0].bestLapMs)/1000).toFixed(3):lapClock(d.bestLapMs)}</b></li>`).join('')}</ul></a>
   <a class="data-tile" href="#oduller/${last.id}"><h3>${esc(last.name)} ödülleri</h3><ul>${prizes.map(a=>`<li><span>${esc(a.label)}</span><b>${a.winners.map(w=>esc(nameOf(last.telemetry.drivers.find(d=>d.pilotId===w.id)?.name||w.id))).join(', ')}</b></li>`).join('')}</ul></a>
   <a class="data-tile" href="#pilotlar/2/kartlar"><h3>En yüksek reytingler</h3><ul>${best.map(({p,r})=>`<li style="--team:${currentTeam(p.team).color}"><span>${esc(nameOf(p.name))}</span><b>${r.current}</b></li>`).join('')}</ul></a>
  </div></section>`;
 }

 // Ana sayfadan çıkmadan açılan yarış özeti: bitmiş yarışta sonuçlar, gelecek yarışta ön izleme.
 const sheetSessions=event=>event.archived?['Yarış']:sheetOrder.filter(s=>event.results.some(r=>r.session===s));
 function sheetRows(event,session){
  const timed=session.toLocaleLowerCase('tr').includes('sıralama');
  const rows=(event.archived?archiveRows(event.round):event.results.filter(r=>r.session===session)).slice().sort((a,b)=>(a.position??99)-(b.position??99));
  return `<ol class="sheet-rows">${rows.map(r=>{
   const p=pilotByName(r.name),t=(event.archived?team(r.team):currentTeam(r.team))||{},name=esc(nameOf(r.name));
   const done=!r.status||r.status==='FIN'||r.classified,gain=!timed&&done&&r.grid&&r.position?r.grid-r.position:0;
   return `<li style="--team:${t.color||'#8c93a4'}"${r.position<=3&&done?` data-medal="${r.position}"`:''}><b class="s-pos">${done&&r.position?r.position:r.status==='DNP'?'–':'×'}</b>${face(p,r.name,'b-face')}
    <span class="b-name"><strong>${p?.id&&p.rosterStatus!=='former'?`<a href="#pilot/${p.id}">${name}</a>`:name}</strong><small>${esc(r.team||'')}</small></span>
    ${gain?`<i class="b-move ${gain>0?'up':'down'}" title="Starta göre">${gain>0?'▲':'▼'}${Math.abs(gain)}</i>`:'<i></i>'}
    <b class="s-value">${timed?(r.bestLapMs?lapClock(r.bestLapMs):'Süresiz'):done?(r.points??0)+' p':esc(r.status==='DNP'?'Yok':r.status)}</b></li>`;}).join('')}</ol>`;
 }
 function sheetTabs(event){
  const list=sheetSessions(event);
  return list.length?`<div class="calc-tabs" role="group" aria-label="Oturum"${list.length>1?'':' hidden'}>${list.map((s,i)=>`<button type="button" data-sheet-session="${esc(s)}" aria-pressed="${!i}">${esc(s)}</button>`).join('')}</div><div data-sheet-rows>${sheetRows(event,list[0])}</div>`:'';
 }
 function sheet(event){
  if(!event.completed&&!event.archived)return `<div class="shell"><div class="block-head"><h2>${esc(event.name)} ön izlemesi</h2><a href="#yaris/${event.id}">Etap sayfası</a></div>${sheetTabs(event)}${previewSections(event)}</div>`;
  return `<div class="shell"><div class="block-head"><h2>${esc(event.name)} sonucu</h2><a href="#sonuclar/${event.id}">Tüm ayrıntılar</a></div>
   ${ui.predictionNote(event)}${sheetTabs(event)}</div>`;
 }

 // Sıralama bittiğinde görünür, yarış sonucu girilince kalkar.
 function gridBlock(event){
  const rows=startingGrid(event);
  if(!rows.length)return '';
  const moved=rows.some(r=>r.penalty);
  return `<section class="shell start-grid" aria-label="Start dizilişi"><div class="block-head"><h2>Start dizilişi</h2><a href="#sonuclar/${event.id}/siralama">Sıralama sonucu</a></div>
   <ol style="--cols:${Math.ceil(rows.length/2)}">${rows.map(r=>{
    const p=pilotByName(r.name),name=esc(nameOf(r.name));
    return `<li style="--team:${currentTeam(r.team).color}"><b class="g-pos">${r.start}</b>${face(p,r.name,'g-face')}
     <strong>${p?.id&&p.rosterStatus!=='former'?`<a href="#pilot/${p.id}">${name}</a>`:name}</strong><small>${esc(r.team)}</small>
     <span class="g-time">${r.bestLapMs?lapClock(r.bestLapMs):'Süresiz'}</span>${r.penalty?`<a class="g-pen" href="#cezalar">${r.penalty} sıra ceza · sıralamada P${r.position}</a>`:''}</li>`;}).join('')}</ol>
   <p class="note">${moved?'Sıralama sonucuna bekleyen grid cezaları eklendi.':'Sıralama sonucuna göre.'} Katılım değişirse start sırası da değişir.</p></section>`;
 }
 function home(event){
  const last=telemetryRaces.at(-1);
  return strip(event)+hero(event,{podium:ui.heroPodium(event)})+'<section id="race-sheet" class="race-sheet" aria-label="Yarış özeti" hidden></section>'+gridBlock(ui.firstEvent())+ui.pilotum.block()+ui.fantasyBlock()+
   (last?towerShell(telemetryRaces,last):'')+
   `<section class="shell title-block"><div class="block-head"><h2>Şampiyona</h2><span><a href="#hesapla">Puan hesaplayıcı</a><a href="#sampiyona">Şampiyonluk ihtimalleri</a></span></div>
    <div class="boards">${board('pilotlar',8)}${board('takimlar',8)}</div></section>`+
   (last?dataRoom():'')+'<div class="shell">'+ui.championshipShowcase()+'</div>';
 }

 // Yarış öncesi: favoriler ve geçen sezonun aynı pistteki sonucu.
 function previewSections(event){
  const past=archive.find(a=>sameCircuit(event,a));
  const rows=past?archiveRows(past.round).filter(r=>r.position>0).slice(0,5):[];
  const isNext=event===ui.firstEvent();
  const leaders=standings('pilotlar').slice(0,5);
  return `<div class="preview">
   <section><h2>${isNext?'Kim kazanır?':'Sezonun lideri kim?'}</h2>${isNext?
    '<div data-favourites="full"><p class="tile-wait">5.000 simülasyon çalışıyor…</p></div><p class="note">Bu sezonun telemetrisi ve puanlarıyla hesaplanır. <a href="#tahmin">Tahminin ayrıntıları</a></p>':
    `<ul class="mini-list">${leaders.map(r=>`<li style="--team:${currentTeam(r.team).color}">${portrait(r,'b-face')}<a href="#pilot/${r.id}">${esc(nameOf(r.name))}</a><b>${r.points} puan</b></li>`).join('')}</ul><p class="note">Favori tahmini, bu etap sıradaki yarış olduğunda açılır.</p>`}</section>
   <section><h2>Geçen sezon burada</h2>${rows.length?`<ul class="mini-list">${rows.map(r=>`<li style="--team:${team(r.team).color}"><i>${r.position}</i><span>${esc(nameOf(r.name))}</span><small>${esc(r.team||'')}</small></li>`).join('')}</ul><p class="note"><a href="#sonuclar/${past.id}">1. sezon ${esc(past.name)} sonucu</a></p>`:
    '<p class="note">Ligimiz bu pistte ilk kez yarışacak.</p>'}</section>
  </div>`;
 }
 const early=event=>{
  const list=sheetSessions(event).map(s=>[s,{'Sıralama':'siralama','Sprint':'sprint','Sprint sıralaması':'sprint-siralama'}[s]]).filter(x=>x[1]);
  return list.length?`<section class="shell"><div class="block-head"><h2>${esc(event.name)} oturumları</h2><span>${list.map(([s,slug])=>`<a href="#sonuclar/${event.id}/${slug}">${esc(s)}</a>`).join('')}</span></div>${sheetTabs(event)}</section>`:'';
 };
 const preview=event=>hero(event,{preview:true})+gridBlock(event)+early(event)+'<div class="shell">'+previewSections(event)+'</div>';

 function calendarFile(event){
  const stamp=iso=>new Date(iso).toISOString().replace(/[-:]|\.\d{3}/g,'');
  const text=s=>s.replace(/[\\;,]/g,'\\$&');
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//FPL Paddock League//TR','CALSCALE:GREGORIAN'];
  for(const s of (event.sessions||[]).filter(s=>s.startsAt)){
   lines.push('BEGIN:VEVENT','UID:s2-'+event.id+'-'+stamp(s.startsAt)+'@fpl-paddock-league','DTSTAMP:'+stamp(new Date().toISOString()),
    'DTSTART:'+stamp(s.startsAt),'DURATION:'+(s.name==='Yarış'?'PT2H':'PT1H'),'SUMMARY:'+text(`FPL ${event.name} GP · ${s.name}`),'LOCATION:'+text(event.circuit),
    'BEGIN:VALARM','TRIGGER:-PT30M','ACTION:DISPLAY','DESCRIPTION:'+text(`${event.name} ${s.name} 30 dakika sonra`),'END:VALARM','END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n')+'\r\n';
 }

 async function drawTrack(el,signal){
  const response=await fetch('assets/circuits/'+el.dataset.track+'.svg',{signal});
  const d=(await response.text()).match(/<path[^>]*\bd="([^"]+)"/)?.[1];
  if(!d||!el.isConnected)return;
  el.innerHTML=`<svg viewBox="0 0 500 500"><path class="tr-edge" d="${d}"/><path class="tr-road" d="${d}"/><path class="tr-trail" d="${d}"/><circle r="11"/></svg>`;
  const svg=el.querySelector('svg'),path=el.querySelector('.tr-road'),trail=el.querySelector('.tr-trail'),dot=el.querySelector('circle');
  const box=path.getBBox(),pad=22;
  svg.setAttribute('viewBox',[box.x-pad,box.y-pad,box.width+pad*2,box.height+pad*2].join(' '));
  const length=path.getTotalLength(),tail=length*.16;
  const place=at=>{
   const p=path.getPointAtLength(at);
   dot.setAttribute('cx',p.x);dot.setAttribute('cy',p.y);
   trail.style.strokeDasharray=tail+' '+(length-tail);trail.style.strokeDashoffset=tail-at;
  };
  place(length*.2);
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const started=performance.now();
  const step=now=>{
   if(signal.aborted||!el.isConnected)return;
   if(!document.hidden)place((length*.2+(now-started)/14000*length)%length);
   requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
 }
 async function favourites(el){
  const list=await titleStudio.favourites();
  if(!el.isConnected||!list)return;
  const full=el.dataset.favourites==='full';
  const top=list[0]?.wins||1;
  el.innerHTML=`<ol class="favourites">${list.slice(0,full?6:4).map(f=>`<li style="--team:${currentTeam(f.p.team).color};--share:${100*f.wins/top}%">
   ${portrait(f.p,'b-face')}<span><strong>${esc(nameOf(f.p.name))}</strong><small>Podyum ${f.podium}</small></span><b>${f.win}</b></li>`).join('')}</ol>`;
 }
 function mount(root,event,route,onSelect){
  const controller=new AbortController();
  root.querySelectorAll('[data-track]').forEach(el=>drawTrack(el,controller.signal).catch(()=>{}));
  root.querySelectorAll('[data-favourites]').forEach(favourites);
  const button=root.querySelector('[data-ics]');
  if(button)button.onclick=()=>{
   const link=document.createElement('a');
   link.href=URL.createObjectURL(new Blob([calendarFile(event)],{type:'text/calendar'}));
   link.download='FPL-'+event.id+'.ics';link.click();
   setTimeout(()=>URL.revokeObjectURL(link.href),30000);
   button.textContent='Takvim dosyası indirildi';
  };
  const home=route==='anasayfa';
  let shown=event;
  const panel=root.querySelector('#race-sheet');
  function openSheet(open,scroll){
   const cta=root.querySelector('[data-sheet]');
   if(!panel||!cta)return;
   panel.hidden=!open;
   panel.innerHTML=open?sheet(shown):'';
   cta.setAttribute('aria-expanded',String(open));
   cta.textContent=open?'Kapat':shown.completed||shown.archived?'Yarış sonucu':'Yarış ön izlemesi';
   if(!open)return;
   panel.querySelectorAll('[data-favourites]').forEach(favourites);
   ui.pilotum.mark(root);
   if(scroll)panel.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});
  }
  root.addEventListener('click',e=>{
   if(e.target.closest('[data-sheet]'))openSheet(panel.hidden,true);
   const tab=e.target.closest('[data-sheet-session]');
   if(!tab)return;
   const group=tab.parentElement;
   group.querySelectorAll('[data-sheet-session]').forEach(b=>b.setAttribute('aria-pressed',String(b===tab)));
   group.nextElementSibling.innerHTML=sheetRows(shown,tab.dataset.sheetSession);
   ui.pilotum.mark(root);
  },{signal:controller.signal});
  const list=root.querySelector('.season-strip ol');
  const active=list?.querySelector('.is-active');
  if(active)list.scrollLeft=active.offsetLeft-list.clientWidth/2+active.clientWidth/2;
  // Bayrağa basınca sayfa değişmez: yalnızca üstteki yarış ve geri sayım değişir.
  list?.addEventListener('click',e=>{
   const link=e.target.closest('[data-event]');
   if(!link||e.ctrlKey||e.metaKey||e.shiftKey)return;
   e.preventDefault();
   const chosen=races.find(r=>r.id===link.dataset.event);
   list.querySelectorAll('[data-event]').forEach(a=>{
    a.parentElement.classList.toggle('is-active',a===link);
    if(a===link)a.setAttribute('aria-current','true');else a.removeAttribute('aria-current');
   });
   root.querySelector('.gp-hero').outerHTML=hero(chosen,{podium:ui.heroPodium(chosen)});
   root.querySelectorAll('.gp-hero [data-track]').forEach(el=>drawTrack(el,controller.signal).catch(()=>{}));
   history.replaceState(null,'',link.hash);
   shown=chosen;
   openSheet(!panel.hidden,false);
   tower?.select(chosen.id);
   onSelect(chosen);
  });
  const tower=home||event?.telemetry?mountTower(root.querySelector('.tower'),home?telemetryRaces:[event],home&&!event?.telemetry?telemetryRaces.at(-1):event,{...ui,onBuild:()=>ui.pilotum.mark(root)}):null;
  const mine=ui.pilotum.mount(root);
  return {tower,dispose(){controller.abort();tower?.dispose();mine.dispose();}};
 }
 return {home,preview,mount,calendarFile};
}

// Ctrl+K ile açılan site içi arama.
export function mountSearch(dialog,items,esc){
 const input=dialog.querySelector('input'),list=dialog.querySelector('ul');
 const fold=s=>s.toLocaleLowerCase('tr').replace(/[çğıöşü]/g,c=>({ç:'c',ğ:'g',ı:'i',ö:'o',ş:'s',ü:'u'}[c]));
 const index=items.map(i=>({...i,key:fold(i.title+' '+(i.note||'')+' '+(i.extra||''))}));
 let picked=0;
 function draw(){
  const words=fold(input.value.trim()).split(/\s+/).filter(Boolean);
  const score=i=>fold(i.title).startsWith(words[0]||'')?0:1;
  const found=(words.length?index.filter(i=>words.every(w=>i.key.includes(w))).sort((a,b)=>score(a)-score(b)):index.filter(i=>i.pinned)).slice(0,9);
  picked=0;
  list.innerHTML=found.map((i,n)=>`<li><a href="${esc(i.url)}" class="${n?'':'is-picked'}">${i.art||'<span></span>'}<strong>${esc(i.title)}</strong><small>${esc(i.note||'')}</small></a></li>`).join('')||
   '<li class="search-empty">Sonuç yok. Pilot, takım, pist veya kural maddesi dene.</li>';
 }
 const links=()=>[...list.querySelectorAll('a')];
 input.oninput=draw;
 input.onkeydown=e=>{
  const all=links();
  if(!all.length)return;
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
   e.preventDefault();picked=(picked+(e.key==='ArrowDown'?1:-1)+all.length)%all.length;
   all.forEach((a,i)=>a.classList.toggle('is-picked',i===picked));all[picked].scrollIntoView({block:'nearest'});
  }
  if(e.key==='Enter'){e.preventDefault();all[picked].click();}
 };
 const open=()=>{if(!dialog.open){input.value='';draw();dialog.showModal();input.focus();}};
 dialog.addEventListener('click',e=>{if(e.target===dialog||e.target.closest('a'))dialog.close();});
 document.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();open();}
 });
 return open;
}
