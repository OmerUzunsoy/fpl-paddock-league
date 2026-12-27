// Yarış kulesi: telemetrideki tur sonu sıralarını ve sürelerini tur tur oynatır.
import {traceColors} from './lap-analysis.js';

const tyres={16:['S','Yumuşak'],17:['M','Orta'],18:['H','Sert'],7:['I','Ara'],8:['W','Yağmur']};
const lapClock=ms=>Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+'.'+String(Math.round(ms)%1000).padStart(3,'0');
const seconds=ms=>'+'+(ms/1000).toFixed(3);

// Soyadından üç harf. Soyadı kısaltılmışsa (Yağız A.) addan alınır. İki pilot çakışırsa ünsüzlerden ayrı kod üretilir (Yıldırım YLD, Yılmaz YLM).
export function driverCodes(names){
 const up=s=>s.toLocaleUpperCase('tr');
 const last=names.map(n=>{const parts=n.trim().split(/\s+/);return up(parts.at(-1).endsWith('.')?parts[0]:parts.at(-1));});
 const short=last.map(s=>s.slice(0,3));
 return new Map(names.map((n,i)=>{
  const clash=short.some((c,j)=>j!==i&&c===short[i]&&names[j]!==n);
  return [n,clash?last[i].replace(/(?!^)[AEIİOÖUÜ]/g,'').slice(0,3):short[i]];
 }));
}

// Her tur için sıralama üretir. 0. tur griddir, son kare resmi klasmandır.
export function raceStory(event,nameOf){
 const {drivers,totalLaps,timeline=[]}=event.telemetry;
 const field=drivers.map(d=>{
  const byLap=new Map(d.laps.map(l=>[l[0],l]));
  const total=[0];
  for(let n=1;n<=totalLaps;n++)total[n]=byLap.has(n)&&total[n-1]!=null?total[n-1]+byLap.get(n)[1]:null;
  return {d,byLap,total,last:d.laps.at(-1)?.[0]??0,out:!['FIN'].includes(d.status)};
 });
 const pitLaps=f=>(f.d.stints||[]).slice(0,-1).map(s=>s.endLap);
 const compound=(f,lap)=>(f.d.stints||[]).find(s=>s.endLap>=Math.max(lap,1))?.visual;
 const frames=[];
 for(let lap=0;lap<=totalLaps;lap++){
  const rows=field.map(f=>{
   if(!lap)return {f,group:0,key:f.d.grid??99,tie:0};
   const l=f.byLap.get(lap);
   if(l)return {f,group:0,key:l[6]??99,tie:f.total[lap]??Infinity};
   if(lap<=f.last)return {f,group:0,key:f.byLap.get(lap-1)?.[6]??99,tie:Infinity};
   return f.out?{f,group:2,key:-f.last,tie:0}:{f,group:1,key:-f.last,tie:f.d.position??99};
  });
  if(lap===totalLaps)for(const r of rows){r.group=0;r.key=r.f.d.position??99;r.tie=0;}
  rows.sort((a,b)=>a.group-b.group||a.key-b.key||a.tie-b.tie);
  const lead=rows[0].f;
  frames.push(rows.map(({f},i)=>{
   const retired=f.out&&lap>f.last;
   const diff=f.total[lap]!=null&&lead.total[lap]!=null?f.total[lap]-lead.total[lap]:null;
   let gap;
   if(!lap)gap=i?'':'Pole';
   else if(lap===totalLaps)gap=f.d.status==='DSQ'?'DSQ':f.out?'DNF':i===0?(f.d.finishTime||'Kazandı'):
    f.d.finishTime||(f.last<totalLaps?'+'+(totalLaps-f.last)+' tur':diff>0?seconds(diff):'—');
   else if(retired)gap=f.d.status==='DSQ'?'DSQ':'DNF';
   else if(lap>f.last)gap='+'+(lap-f.last)+' tur';
   else gap=i===0?'Lider':diff>0?seconds(diff):'—';
   return {id:f.d.name,gap,retired,pit:lap>0&&pitLaps(f).includes(lap),tyre:lap>f.last&&f.out?null:compound(f,lap)};
  }));
 }
 // En hızlı turun o ana kadarki sahibi.
 let best=Infinity,holder=null;
 const fastest=[null];
 for(let lap=1;lap<=totalLaps;lap++){
  for(const f of field){
   const l=f.byLap.get(lap);
   if(l&&l[2]&&l[1]>0&&l[1]<best){best=l[1];holder=f.d.name;}
  }
  fastest[lap]=holder?{name:holder,ms:best}:null;
 }
 const log=[];
 for(let lap=1;lap<=totalLaps;lap++){
  const now=frames[lap][0].id,before=frames[lap-1][0].id;
  if(now!==before)log.push({lap,kind:'lead',text:`${nameOf(now)} liderliği aldı`});
  if(lap>3&&fastest[lap]?.ms<fastest[lap-1]?.ms)log.push({lap,kind:'fast',text:`${nameOf(fastest[lap].name)} en hızlı tur · ${lapClock(fastest[lap].ms)}`});
 }
 for(const t of timeline){
  if(t.type==='sc')log.push({lap:t.lap,kind:'sc',text:'Güvenlik aracı pistte'});
  if(t.type==='vsc')log.push({lap:t.lap,kind:'sc',text:'Sanal güvenlik aracı'});
  if(t.type==='retired')log.push({lap:t.lap,kind:'out',text:`${nameOf(t.driver)} yarış dışı`});
 }
 log.sort((a,b)=>a.lap-b.lap);
 return {frames,fastest,log,totalLaps,field,cautions:timeline.filter(t=>t.type==='sc'||t.type==='vsc')};
}

export function towerShell(events,selected){
 return `<section class="tower" aria-label="Yarış tekrarı"><div class="shell">
  <div class="tower-head">
   <div><h2>Yarışı yeniden yaşa</h2><p>Kendi telemetrimizden, tur tur sıralama.</p></div>
   <div class="tower-races" role="group" aria-label="Yarış seç">${events.map(e=>
    `<button type="button" data-race="${e.id}" aria-pressed="${e===selected}"><img src="${e.flag}" alt="">${e.name}</button>`).join('')}</div>
  </div>
  <div class="tower-body"></div></div></section>`;
}

// Etap sayfasındaki tek yarışlık sürüm. Yarış seçici ve sayfa bağlantıları sekmelerde zaten var.
export const towerEmbed=()=>`<section class="tower is-embedded" aria-label="Yarış tekrarı"><div class="tower-head"><div><h2>Yarış tekrarı</h2><p>Oynat veya çubuğu sürükleyip istediğin tura git.</p></div></div><div class="tower-body"></div></section>`;

export function mountTower(root,events,initial,ui){
 if(!root)return null;
 const {esc,nameOf,currentTeam}=ui;
 const body=root.querySelector('.tower-body');
 const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const controller=new AbortController();
 let frame=0,then=0,cursor=0,speed=1,story,rows,heads,event,started=false;
 const $=s=>body.querySelector(s);

 function colours(field){
  // Takım arkadaşları ayırt edilsin diye ikincisi sitenin açık tonunu kullanır.
  const used=new Map();
  return new Map(field.map(f=>{
   const mate=used.get(f.d.team);
   const colour=mate?traceColors([{team:f.d.team},{team:f.d.team}])[1]:currentTeam(f.d.team).color;
   used.set(f.d.team,true);
   return [f.d.name,colour];
  }));
 }
 function build(next){
  stop();
  event=next;
  story=raceStory(event,nameOf);
  const {frames,field,totalLaps,cautions}=story;
  const count=field.length;
  const colour=colours(field);
  const codes=driverCodes(field.map(f=>nameOf(f.d.name)));
  const rank=new Map(field.map(f=>[f.d.name,frames.map(fr=>fr.findIndex(r=>r.id===f.d.name))]));
  const y=r=>(r+.5)*100/count;
  const stopLap=f=>f.out?Math.min(f.last,totalLaps):totalLaps;
  const line=f=>rank.get(f.d.name).slice(0,stopLap(f)+1).map((r,i)=>i+','+y(r).toFixed(2)).join(' ');
  const lines=field.map(f=>`<polyline data-line="${esc(f.d.name)}" points="${line(f)}" style="--line-color:${colour.get(f.d.name)}"/>`).join('');
  body.innerHTML=`
   <div class="tower-list" style="--rows:${count}">
    <div class="tower-lap"><b></b><span>/ ${totalLaps}</span><i></i></div>
    <ol>${field.map(f=>{
     const p=ui.pilotByName(f.d.name),name=nameOf(f.d.name);
     return `<li data-id="${esc(f.d.name)}" style="--team:${currentTeam(f.d.team).color}"><b class="t-pos"></b>
      <span class="t-name" title="${esc(name)} · ${esc(f.d.team)}"><abbr>${esc(codes.get(name))}</abbr><span>${esc(name)}</span></span>
      <i class="t-tyre"></i><span class="t-gap"></span></li>`;}).join('')}</ol>
   </div>
   <div class="tower-main">
    <div class="tower-chart" style="--rows:${count}">
     <svg viewBox="0 0 ${totalLaps} 100" preserveAspectRatio="none" aria-hidden="true">
      <defs><clipPath id="tower-clip"><rect x="0" y="0" height="100" width="0"/></clipPath></defs>
      ${Array.from({length:count},(_,i)=>`<path class="t-grid" d="M0 ${y(i)}H${totalLaps}"/>`).join('')}
      <g class="t-ghost">${lines}</g><g class="t-live" clip-path="url(#tower-clip)">${lines}</g>
     </svg>
     ${cautions.map(c=>`<span class="t-sc" style="left:${100*c.lap/totalLaps}%">${c.type==='sc'?'SC':'VSC'}</span>`).join('')}
     <div class="t-head"></div>
     ${field.map(f=>`<span class="t-dot" data-dot="${esc(f.d.name)}" style="--line-color:${colour.get(f.d.name)}">${esc(codes.get(nameOf(f.d.name)))}</span>`).join('')}
    </div>
    <div class="tower-controls">
     <button type="button" class="t-play" aria-label="Oynat"></button>
     <input type="range" min="0" max="${totalLaps}" step="1" value="0" aria-label="Tur">
     <div class="t-speed" role="group" aria-label="Hız">${[1,2,4].map(n=>`<button type="button" data-speed="${n}" aria-pressed="${n===speed}">${n}×</button>`).join('')}</div>
    </div>
    <ul class="tower-log" aria-label="Yarış olayları"></ul>
    ${root.classList.contains('is-embedded')?'':`<div class="tower-links"><a href="#sonuclar/${event.id}">Tam sonuç</a><a href="#sonuclar/${event.id}/turlar">Tur karşılaştırması</a><a href="#oduller/${event.id}">Yarış ödülleri</a><a href="#hayalet/${event.id}">3D hayalet tur</a></div>`}
   </div>`;
  rows=new Map([...body.querySelectorAll('li[data-id]')].map(li=>[li.dataset.id,li]));
  heads=new Map([...body.querySelectorAll('[data-dot]')].map(el=>[el.dataset.dot,el]));
  story.rank=rank;story.y=y;story.stopLap=new Map(field.map(f=>[f.d.name,stopLap(f)]));
  const range=$('input');
  range.oninput=()=>{stop();show(+range.value);};
  $('.t-play').onclick=()=>frame?stop():play();
  body.querySelectorAll('[data-speed]').forEach(b=>b.onclick=()=>{
   speed=+b.dataset.speed;
   body.querySelectorAll('[data-speed]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
  });
  for(const [id,li] of rows){
   li.onpointerenter=()=>highlight(id);
   li.onpointerleave=()=>highlight(null);
  }
  show(totalLaps);
 }
 function highlight(id){
  const chart=$('.tower-chart');
  chart.classList.toggle('has-focus',!!id);
  chart.querySelectorAll('[data-line],[data-dot]').forEach(el=>el.classList.toggle('is-focus',(el.dataset.line||el.dataset.dot)===id));
 }
 function show(position){
  cursor=position;
  const {frames,totalLaps,fastest,log,rank,y,stopLap}=story;
  const lap=Math.min(totalLaps,Math.floor(position));
  const order=frames[lap];
  $('.tower-lap b').textContent=lap?'Tur '+lap:'Grid';
  $('.tower-lap i').textContent=lap===totalLaps?'Damalı bayrak':'';
  body.classList.toggle('is-finished',lap===totalLaps);
  order.forEach((r,i)=>{
   const li=rows.get(r.id);
   li.style.setProperty('--rank',i);
   li.classList.toggle('is-out',r.retired||r.gap==='DNF'||r.gap==='DSQ');
   li.classList.toggle('is-fast',fastest[lap]?.name===r.id);
   li.querySelector('.t-pos').textContent=i+1;
   li.querySelector('.t-gap').textContent=r.pit&&lap<totalLaps?'PİT':r.gap;
   li.classList.toggle('is-pit',r.pit&&lap<totalLaps);
   const tyre=li.querySelector('.t-tyre'),info=tyres[r.tyre];
   tyre.textContent=info?.[0]||'';tyre.dataset.compound=r.tyre||'';tyre.title=info?info[1]+' lastik':'';
  });
  $('#tower-clip rect').setAttribute('width',position);
  $('.t-head').style.left=100*position/totalLaps+'%';
  for(const [id,el] of heads){
   const end=stopLap.get(id),x=Math.min(position,end),a=Math.floor(x),line=rank.get(id);
   const r=line[a]+(a<end?(line[a+1]-line[a])*(x-a):0);
   el.style.left=100*x/totalLaps+'%';el.style.top=y(r)+'%';
   el.classList.toggle('is-out',position>end);
  }
  const range=$('input');
  range.value=lap;range.style.setProperty('--fill',100*lap/totalLaps+'%');
  range.setAttribute('aria-valuetext',lap?'Tur '+lap:'Grid');
  $('.tower-log').innerHTML=log.filter(l=>l.lap<=lap).slice(-4).reverse().map(l=>
   `<li data-kind="${l.kind}"><b>T${l.lap}</b> ${esc(l.text)}</li>`).join('')||'<li><b>T0</b> Pilotlar gridde</li>';
 }
 function stop(){
  cancelAnimationFrame(frame);frame=0;
  const b=body.querySelector('.t-play');
  if(b){b.classList.remove('is-on');b.setAttribute('aria-label','Oynat');}
 }
 function tick(now){
  const next=Math.min(story.totalLaps,cursor+Math.max(0,now-then)/1000*2.2*speed);
  then=Math.max(then,now);show(next);
  if(next>=story.totalLaps)stop();else frame=requestAnimationFrame(tick);
 }
 function play(){
  if(cursor>=story.totalLaps)show(0);
  then=performance.now();frame=requestAnimationFrame(tick);
  const b=$('.t-play');b.classList.add('is-on');b.setAttribute('aria-label','Duraklat');
 }
 root.querySelectorAll('[data-race]').forEach(b=>b.onclick=()=>{
  root.querySelectorAll('[data-race]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
  started=true;
  build(events.find(e=>e.id===b.dataset.race));
  ui.onBuild?.();
  if(!calm)play();
 });
 // Üstteki bayraktan seçilen yarışı burada da açar, oynatmayı ziyaretçiye bırakır.
 function select(id){
  const chosen=events.find(e=>e.id===id);
  if(!chosen||chosen===event)return;
  root.querySelectorAll('[data-race]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.race===id)));
  build(chosen);ui.onBuild?.();
 }
 build(initial);
 let watcher;
 if(!calm&&'IntersectionObserver' in window){
  // Bölüm ekrana ilk geldiğinde bir kez kendiliğinden oynar.
  watcher=new IntersectionObserver(([entry])=>{
   if(!entry.isIntersecting||started)return;
   started=true;watcher.disconnect();play();
  },{threshold:.45});
  watcher.observe(body);
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();},{signal:controller.signal});
 return {select,dispose(){stop();watcher?.disconnect();controller.abort();},story:()=>story,show};
}
