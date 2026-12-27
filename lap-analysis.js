import {chartPlayer,controls} from './ghost.js';
import {currentTeam} from './roster.js';
export const analysisShell=()=>'<section class="lap-analysis" aria-label="Hızlı tur analizi"><p role="status">Tur verileri yükleniyor…</p></section>';
const clock=ms=>Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+'.'+String(ms%1000).padStart(3,'0');
const sec=ms=>(ms/1000).toFixed(3).replace('.',',');
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
// Use the team recorded for the session, even if the driver later changed seats.
const teamColor=d=>currentTeam(d.team)?.color||'#c9cbd5';
export function traceColors(pair){
 const colors=pair.map(teamColor);
 const [a,b]=pair.map(driver=>driver.team);
 if(a===b){
  // A second shade also keeps teammates distinct on the solid track segments.
  const light={'McLaren':'#ffe3ad','Red Bull':'#b5d5ff','Haas':'#8a91a9','Ferrari':'#ffa8b0',
   'Mercedes':'#befbed','Aston Martin':'#96ffcc','Alpine':'#ffd7ec','Williams':'#b7edff',
   'Racing Bulls':'#e1dbff','Kick Sauber':'#c8ffaf'};
  colors[1]=light[b]||'#fff';
 }else{
  const teams=[a,b];
  if(teams.includes('Williams')&&(teams.includes('Red Bull')||teams.includes('Racing Bulls'))){
   colors[teams.indexOf('Williams')]='#70d8ff';
  }
  if(teams.includes('Mercedes')&&teams.includes('Aston Martin'))colors[teams.indexOf('Mercedes')]='#abfff8';
 }
 return colors;
}
const meters=m=>m.toLocaleString('tr-TR')+' m';
// Açık temada çizgi tonları stil dosyasında koyulaştırılır.
const tone=['var(--a-ink)','var(--b-ink)'];
const pct=v=>'%'+v.toFixed(1).replace('.',',');
const baseChannels=[['Hız','km/sa',1,0,360],['Gaz','%',2,0,100],['Fren','%',3,0,100],['Vites','',4,0,8],['Fark','sn',0]];
export const label=file=>/-sprint\.json$/.test(file)?'Sprint':file.match(/-(s?q[123]?)\.json$/i)?.[1].toUpperCase()||'Yarış';
export function mountAnalysis(root,event,ui,phase){
 if(!root||!event.traces)return;
 const {nameOf,esc,pilotByName,portrait}=ui;
 const get=s=>root.querySelector(s);
 let replay,channels,pair,col,run,pick=[0,1],start,end,last,at=0,sector=0,revision=0;
 const controller=new AbortController();
 const files=event.traces;
 const name=d=>esc(nameOf(d.name));
 const point=i=>Math.min(i*run.step,run.length);
 const bounds=()=>[0,...run.split.map(m=>Math.round(m/run.step)),last];
 const gap=i=>{
  if(i===0)return 0;
  if(i===last)return pair[1].ms-pair[0].ms;
  const a=pair[0].series[i],b=pair[1].series[i];
  return a&&b?b[0]-a[0]:null;
 };
 function advantage(delta){
  if(delta==null)return 'Veri yok';
  if(!delta)return 'Eşit';
  const n=delta>0?0:1;
  return `<span class="c${n}">${name(pair[n])}</span> · ${sec(Math.abs(delta))} sn önde`;
 }
 async function load(file){
  replay?.stop();stopPan();
  const id=++revision;
  try{
   root.innerHTML=`<div class="analysis-heading"><h2>Hızlı tur analizi</h2>
    <div class="trace-phases" role="group" aria-label="Oturum">${files.map((f,i)=>`<button data-file="${i}" aria-pressed="${file===f}">${label(f)}</button>`).join('')}</div></div>
    <div class="trace-view"><p role="status">${label(file)} yükleniyor…</p></div>`;
   const traceURL=new URL(file,document.baseURI);
   traceURL.searchParams.set('v',document.querySelector('meta[name="fpl-release"]').content);
   const response=await fetch(traceURL,{signal:controller.signal});
   if(!response.ok)throw Error();
   const data=await response.json();
   if(id!==revision)return;
   run=data;last=run.map.length-1;
   pick=[0,1];at=0;
   draw();
  }catch(e){
   if(id===revision&&root.isConnected)get('.trace-view').innerHTML='<p role="alert">Tur verileri yüklenemedi. <button data-file="'+files.indexOf(file)+'">Yeniden dene</button></p>';
  }
 }
 function driver(d,n){
  const p=pilotByName(d.name);
  return `<div class="trace-pilot c${n}">${p?portrait(p,'trace-face'):''}
   <div class="trace-driver"><small>${n?'B':'A'} · ${esc(d.team)}</small>
   <select aria-label="Pilot ${n?'B':'A'}" data-side="${n}">${run.drivers.map((v,i)=>`<option value="${i}" ${i===pick[n]?'selected':''}>${name(v)}</option>`).join('')}</select></div>
   <div class="trace-laptime"><strong>${clock(d.ms)}</strong><small>Tur ${d.lap}${d.best!==d.ms?' *':''}</small></div></div>`;
 }
 function draw(){
  replay?.stop();stopPan();
  pair=pick.map(i=>run.drivers[i]);
  const [a,b]=pair;
  col=traceColors(pair);
  channels=baseChannels.slice();
  const energy=run.drivers.some(d=>d.charge);
  if(energy)channels.splice(4,0,['Pil','%',5,0,100],['Harcama','%',6,0,105]);
  const notes=pair.flatMap(d=>[d.best!==d.ms?name(d)+' için '+clock(d.best)+' turunun tam kaydı yok. Gösterilen tur, kaydı bulunan en hızlı geçerli tur.':'',
    !d.pedals?name(d)+' için gaz, fren ve vites bilgisi paylaşılmamış.':''].filter(Boolean));
  const leaders=[0,1,2].map(k=>run.drivers.reduce((p,d)=>p.sector[k]<=d.sector[k]?p:d));
  get('.trace-view').innerHTML=`
   <div class="trace-board" style="--a:${col[0]};--b:${col[1]}">
    <div class="trace-pair">${pair.map(driver).join('')}</div>
    ${energy?`<div class="ers-duo">${pair.map((d,n)=>`<div class="c${n}"><div><b>${n?'B':'A'} · Pil</b><strong data-charge></strong></div><div class="ers-meter"><i></i></div><small data-spent></small></div>`).join('')}</div>`:''}
    <div class="trace-main">
     <div class="trace-left">
      <div class="trace-map-title"><b>${esc(event.circuit)} · ${run.label}</b><span>${meters(run.length)}</span></div>
      <a class="ghost-link" href="#hayalet/${event.id}/${run.label}/${pick.join('-')}"><span>3D Hayalet Tur</span><small>BETA</small><b>↗</b></a>
      <div class="trace-map"></div>
      ${controls}
      <div class="trace-key"><span class="c0">A · ${name(a)}</span><span class="c1">B · ${name(b)}</span></div>
      <p class="trace-tip">Pist renkleri her 100 metrede kimin zaman kazandığını gösterir.${a.team===b.team?' Takım arkadaşlarını ayırmak için iki farklı ton kullandık.':''}</p>
      <div class="trace-fastest"></div>
      <div class="split-labels"><span>Sn</span><span class="c0">A</span><span class="c1">B</span><span>Fark</span></div>
      <div class="trace-splits">${[0,1,2].map(k=>{
       const vals=pair.map(d=>d.sector[k]);
       return `<button data-sector="${k+1}"><b>S${k+1}</b>${vals.map((t,i)=>`<span class="${t===Math.min(...vals)?'c'+i:''}">${sec(t)}</span>`).join('')}<strong class="${vals[0]===vals[1]?'':vals[0]<vals[1]?'c0':'c1'}">${sec(Math.abs(vals[0]-vals[1]))}</strong></button>`
      }).join('')}</div>
      <div class="trace-summary"><small>Tur sonunda</small><b>${advantage(b.ms-a.ms)}</b></div>
     </div>
     <div class="trace-right">
      <div class="trace-tools"><div><b class="trace-location"></b><span class="trace-gap"></span></div><div>
       <button data-zoom="in" aria-label="Yakınlaştır">+</button><button data-zoom="out" aria-label="Uzaklaştır">−</button><button data-zoom="reset">Tam tur</button>
      </div></div>
      <div class="trace-nav">
       <div>${[1,2,3].map(n=>`<button type="button" data-sector="${n}">S${n}</button>`).join('')}</div>
       <output aria-label="Yakınlaştırma oranı"></output>
       <div><button data-pan="-1" aria-label="Önceki bölüm">←</button><button data-pan="1" aria-label="Sonraki bölüm">→</button></div>
      </div>
      <div class="trace-charts" style="--rows:${channels.length}">
       <div class="trace-values">${channels.map(([title,unit])=>`<div><b>${title} <small>${unit}</small></b><span class="c0"></span><span class="c1"></span></div>`).join('')}</div>
       <div class="trace-plot" tabindex="0" role="group" aria-label="Tur grafiği. Artı ve eksi ile yakınlaştır, oklarla kaydır, 0 ile tam tura dön."><svg viewBox="0 0 1000 ${channels.length*100}" preserveAspectRatio="none" aria-hidden="true"></svg><i></i></div>
      </div>
      <div class="trace-axis"></div>
      <input class="trace-range" type="range" aria-label="Pist üzerindeki mesafe" step="1">
      <p class="trace-tip">Grafiğe tıklayarak konumu sabitle, tekrar tıklayarak serbest bırak. Tekerlekle yakınlaştır. Yakınlaştırınca grafiği basılı tutup sağa sola sürükle. Çift tıklayarak tam tura dön.</p>
     </div>
    </div>
   </div>
   <p class="note">${energy?'Pil, seçili mesafedeki doluluk oranıdır. Harcama, tur başından beri kullanılan enerjinin 4 MJ pil kapasitesine oranıdır. Frenlemede geri kazanılan enerji pil seviyesine yansır. Çizgi, paylaşılmayan ölçümü gösterir.':'Bu oturumun arşivinde ERS ölçümü bulunmuyor.'}</p>
   ${notes.length?`<p class="note">${notes.join(' ')}</p>`:''}
   <h3 class="trace-lead-title">Sektör liderleri</h3><div class="trace-leaders">${leaders.map((d,k)=>`<button style="--leader:${pair.includes(d)?col[pair.indexOf(d)]:teamColor(d)}" data-leader="${run.drivers.indexOf(d)}" data-part="${k+1}"><b>S${k+1}</b><span>${name(d)}</span><strong>${sec(d.sector[k])} sn</strong></button>`).join('')}</div>
   <p class="note">${run.label} · ${run.drivers.length} pilotun karşılaştırmaya uygun en hızlı geçerli turları. Sektör liderleri bu turlardan hesaplandı. Bir lideri seçerek o sektörü karşılaştırabilirsin.</p>
   <details class="trace-method"><summary>Veriler nasıl okunur?</summary>
   <p>Tur ve sektör süreleri oyunun zamanlama kaydından gelir. Ara değerler 5 metrede bir örneklenir. Grafiklerdeki anlık süre farkı, hız ve sektör sürelerine göre hesaplanan bir tahmindir. Fark çizgisi öndeki pilotun rengini alır. Ortanın üstünde A, altında B öndedir. Diğer grafiklerde düz çizgi A, kesik çizgi B pilotunu gösterir. Eksik kayıtlarda çizgiler boş bırakılır.</p>
   <p>${event.id==='cin'?'Q, Grand Prix sıralamasını, SQ ise sprint sıralamasını gösterir. Bazı oturumlarda kayıt geç başladığı veya kesildiği için tam turu bulunmayan pilotlar listede görünmeyebilir. Sprint yarışının telemetrisi yok.':event.id==='japonya'?'Yarışta Ömer Asarkaya’nın en iyi derecesi start turunda geldiği için tam tur çizgisi bulunmuyor. Q1, Q2 ve Q3 listelerinde yalnızca o bölümde geçerli turu olan pilotlar yer alır.':event.id==='bahreyn'?'Bahreyn’de Q tek seanslık sıralamayı gösterir. Yarış ve sıralama için her pilotun en hızlı geçerli turu kullanılır.':event.id==='suudi-arabistan'?'Cidde’de sıralama süreleri sonuç ekranından alındı. Tur karşılaştırması yalnızca yarış için mevcut.':event.id==='miami'?'Miami’de Q tek seanslık sıralamayı, SQ sprint sıralamasını gösterir. O bölümde geçerli turu olmayan pilotlar listede yer almaz. Yusuf Aksu ve Ahmet Öz yarışın ilk turunda kaldığı için yarış listesinde yok.':'Avustralya için yalnızca yarış telemetrisi mevcut.'}</p></details>`;
  drawMap();
  pinned=false;
  replay=chartPlayer(get('.trace-board'),run,pair,inspect,()=>[start,end]);
  setRange(0,last,0);
 }
 function drawMap(){
  const xs=run.map.map(p=>p[0]),ys=run.map.map(p=>p[1]);
  const left=Math.min(...xs),top=Math.min(...ys),w=Math.max(...xs)-left,h=Math.max(...ys)-top;
  const pad=Math.max(w,h)*.09;
  let paths='';
  for(let i=0;i<last;i+=20){
   const j=Math.min(i+20,last),a=gap(i),b=gap(j);
   const gain=a===null||b===null||pair.some(d=>d.series.slice(i,j+1).includes(null))?0:b-a;
   const color=!gain?'#788392':tone[gain>0?0:1];
   paths+=`<polyline stroke="${color}" fill="none" stroke-width="${pad*.4}" stroke-linecap="round" stroke-linejoin="round" points="${run.map.slice(i,j+1).join(' ')}"/>`;
  }
  const marks=bounds().slice(0,3).map((i,k)=>{
   const [x,y]=run.map[i];
   return `<circle cx="${x}" cy="${y}" r="${pad*.59}" fill="#15151e" stroke="#fff" stroke-width="${pad*.055}"/><text x="${x}" y="${y+pad*.18}" font-size="${pad*.53}" text-anchor="middle" fill="white" font-weight="700">S${k+1}</text>`;
  }).join('');
  get('.trace-map').innerHTML=`<svg role="img" aria-label="Pistte hızlı olunan bölümler" viewBox="${left-pad} ${top-pad} ${w+2*pad} ${h+2*pad}">${paths}${marks}<circle class="trace-marker" r="${pad*.36}" stroke="#15151e" stroke-width="${pad*.12}" fill="white"/></svg>`;
 }
 function setRange(lo,hi,part){
  start=lo;end=hi;sector=part;
  at=clamp(at,lo,hi);
  root.querySelectorAll('[data-sector]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.sector===part));
  get('[data-zoom=in]').disabled=hi-lo<=40;
  get('[data-zoom=out]').disabled=hi-lo===last;
  get('.trace-nav output').textContent=(last/(hi-lo)).toLocaleString('tr-TR',{maximumFractionDigits:1})+'×';
  get('[data-pan="-1"]').disabled=lo===0;
  get('[data-pan="1"]').disabled=hi===last;
  get('.trace-plot').classList.toggle('is-zoomed',hi-lo<last);
  const x=i=>(i-lo)*1000/(hi-lo);
  const splits=bounds();
  const maxGap=Math.max(50,...Array.from({length:hi-lo+1},(_,i)=>Math.abs(gap(i+lo)||0)));
  let paths=splits.slice(1,3).map(i=>`<path d="M${x(i)} 0v${channels.length*100}" stroke="#ffffff66" stroke-dasharray="4 6"/>`).join('');
  for(const [r,[,,k,min=-maxGap,max=maxGap]] of channels.entries()){
   const y=v=>r*100+91-82*clamp((v-min)/(max-min),0,1);
   paths+=`<path d="M0 ${r*100+50}H1000" stroke="${k?'#ffffff18':'#ffffff60'}"/>`;
   if(!k){
    // Split each crossing at zero so the line always uses the leader's colour.
    const ink=['',''];
    const segment=(n,x1,y1,x2,y2)=>ink[n]+='M'+x1.toFixed(2)+' '+y1.toFixed(2)+'L'+x2.toFixed(2)+' '+y2.toFixed(2);
    for(let i=lo+1;i<=hi;i++){
     const a=gap(i-1),b=gap(i);
     if(a==null||b==null||(!a&&!b))continue;
     const left=x(i-1),right=x(i);
     if(a*b<0){
      const cross=left+(right-left)*a/(a-b);
      segment(+(a<0),left,y(a),cross,y(0));
      segment(+(b<0),cross,y(0),right,y(b));
     }else segment(+((a||b)<0),left,y(a),right,y(b));
    }
    paths+=ink.map((d,n)=>`<path data-gap="${n}" fill="none" stroke="${tone[n]}" stroke-width="2" stroke-linecap="round" vector-effect="non-scaling-stroke" d="${d}"/>`).join('');
    continue;
   }
   for(const n of [0,1]){
    let d='',line=false;
    for(let i=lo;i<=hi;i++){
     const val=sample(pair[n],i,k);
     if(val==null){line=false;continue}
     d+=(line?'L':'M')+x(i).toFixed(2)+' '+y(val).toFixed(2);line=true;
    }
    paths+=`<path fill="none" stroke="${tone[n]}" stroke-width="1.85" vector-effect="non-scaling-stroke" ${n?'stroke-dasharray="5 3"':''} d="${d}"/>`;
   }
  }
  get('.trace-plot svg').innerHTML=paths;
  get('.trace-axis').innerHTML=[lo,Math.round((lo+hi)/2),hi].map(i=>`<span>${meters(point(i))}</span>`).join('');
  const range=get('.trace-range');
  range.min=lo;range.max=hi;
  inspect(at);
 }
 function sample(d,i,k){
  if(k===5)return d.charge?.[i];
  if(k===6)return d.ersKJ?.[i]==null?null:d.ersKJ[i]/40;
  return d.series[i]?.[k];
 }
 function inspect(i,playing=false){
  at=i;
  const dot=get('.trace-marker');
  dot.setAttribute('cx',run.map[i][0]);dot.setAttribute('cy',run.map[i][1]);
  if(!playing)replay.seek(i);
  get('.trace-plot').classList.toggle('locked',pinned&&!playing);
  root.querySelectorAll('.ers-duo>div').forEach((el,n)=>{
   const charge=pair[n].charge?.[i],used=pair[n].ersKJ?.[i];
   el.querySelector('[data-charge]').textContent=charge==null?'—':pct(charge);
   el.querySelector('i').style.width=(charge??0)+'%';
   el.querySelector('[data-spent]').textContent=used==null?'ERS verisi yok':'Harcama '+pct(used/40)+' · '+(used/1000).toFixed(3).replace('.',',')+' MJ';
  });
  get('.trace-plot i').style.left=(i-start)*100/(end-start)+'%';
  const text=meters(point(i))+' · S'+(1+run.split.filter(m=>m<=point(i)).length);
  get('.trace-location').textContent=text;
  get('.trace-gap').innerHTML=advantage(gap(i));
  const lo=Math.floor(Math.min(i,last-1)/20)*20,hi=Math.min(lo+20,last);
  const fastest=run.drivers.filter(d=>!d.series.slice(lo,hi+1).includes(null))
   .map(d=>({driver:d,time:d.series[hi][0]-d.series[lo][0]})).sort((a,b)=>a.time-b.time);
  get('.trace-fastest').innerHTML='<small>'+point(lo)+'–'+meters(point(hi))+' · Tüm pilotlarda en hızlı</small><b>'+
   (fastest.length>1?fastest.filter(d=>d.time===fastest[0].time).map(({driver})=>`<span style="color:${pair.includes(driver)?tone[pair.indexOf(driver)]:teamColor(driver)}">${name(driver)}</span>`).join(' / ')+' · ≈ '+sec(fastest[0].time)+' sn':'Yetersiz veri')+'</b>';
  const slider=get('.trace-range');slider.value=i;slider.setAttribute('aria-valuetext',text);
  root.querySelectorAll('.trace-values>div').forEach((row,r)=>{
   row.querySelectorAll('span').forEach((span,n)=>{
    const k=channels[r][2];
    if(!k){
     const delta=gap(i);
     span.className=delta==null||delta===0?'':'c'+Number(delta<0);
     span.textContent=delta==null?'—':n?sec(Math.abs(delta)):delta===0?'Eşit':(delta>0?'A':'B')+' önde';
    }else{
     const val=sample(pair[n],i,k);
     span.textContent=val==null?'—':k>=5?pct(val):val;
    }
   });
  });
 }
 function chooseSector(n){
  if(sector===n)return setRange(0,last,0);
  const b=bounds();at=b[n-1];setRange(b[n-1],b[n],n);
 }
 function zoom(dir,anchor=.5,factor=2){
  if(dir==='reset')return setRange(0,last,0);
  const size=clamp(Math.round((end-start)*(dir==='in'?1/factor:factor)),40,last);
  const lo=clamp(at-Math.round(size*anchor),0,last-size);
  setRange(lo,lo+size,0);
 }
 let drag,frame,pinned=false;
 function stopPan(){
  if(drag)drag.plot.classList.remove('is-dragging');
  drag=null;cancelAnimationFrame(frame);
 }
 function pan(first){
  const size=end-start,lo=clamp(Math.round(first),0,last-size);
  if(lo===start)return;
  at+=lo-start;
  setRange(lo,lo+size,0);
 }
 function pointer(e){
  if(drag){
   if(e.pointerId!==drag.id)return;
   const step=drag.first-(e.clientX-drag.x)*drag.scale;
   cancelAnimationFrame(frame);
   frame=requestAnimationFrame(()=>pan(step));
   return;
  }
  if(e.type==='pointermove'&&(pinned||replay?.playing))return;
  if(e.target.closest('.trace-plot')){
   const rect=get('.trace-plot').getBoundingClientRect();
   inspect(clamp(Math.round(start+(end-start)*(e.clientX-rect.left)/rect.width),start,end));
  }else if(e.type==='pointerdown'&&e.target.closest('.trace-map svg')){
   const svg=get('.trace-map svg');
   const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
   let idx=0,min=Infinity;
   run.map.forEach(([x,y],j)=>{const d=(x-p.x)**2+(y-p.y)**2;if(d<min){idx=j;min=d}});
   if(idx<start||idx>end)setRange(0,last,0);
   inspect(idx);
  }
 }
 root.addEventListener('pointermove',pointer);
 root.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0)return;
  if(!e.target.closest('.trace-plot,.trace-map svg'))return;
  pinned=!pinned;
  pointer(e);
  const plot=e.target.closest('.trace-plot');
  if(!plot||end-start===last)return;
  plot.setPointerCapture(e.pointerId);
  plot.classList.add('is-dragging');
  drag={id:e.pointerId,x:e.clientX,first:start,scale:(end-start)/plot.getBoundingClientRect().width,plot};
 });
 root.addEventListener('pointerup',e=>{
  if(drag?.id!==e.pointerId)return;
  pan(drag.first-(e.clientX-drag.x)*drag.scale);stopPan();
 });
 for(const type of ['pointercancel','lostpointercapture'])root.addEventListener(type,e=>{if(drag?.id===e.pointerId)stopPan()});
 root.addEventListener('dblclick',e=>{
  if(e.target.closest('.trace-plot'))zoom(end-start===last?'in':'reset');
 });
 root.addEventListener('keydown',e=>{
  if(!e.target.matches('.trace-plot'))return;
  if(e.key===' '){e.preventDefault();get('[data-play]').click();return}
  if(e.key==='ArrowLeft'||e.key==='ArrowRight')pan(start+(e.key==='ArrowLeft'?-1:1)*(end-start)*.35);
  else if(['+','=','-','0'].includes(e.key))zoom(e.key==='0'?'reset':e.key==='-'?'out':'in');
  else return;
  e.preventDefault();
 });
 root.addEventListener('wheel',e=>{
  const plot=e.target.closest('.trace-plot');
  if(!plot||drag||!e.deltaY)return;
  if((e.deltaY>0&&end-start===last)||(e.deltaY<0&&end-start<=40))return;
  e.preventDefault();
  pointer(e);
  const rect=plot.getBoundingClientRect();
  const amount=Math.min(140,Math.abs(e.deltaY)*(e.deltaMode?30:1));
  zoom(e.deltaY<0?'in':'out',clamp((e.clientX-rect.left)/rect.width,0,1),Math.exp(amount*.0045));
 },{passive:false});
 root.addEventListener('input',e=>{if(e.target.matches('.trace-range'))inspect(+e.target.value)});
 root.addEventListener('change',e=>{
  if(!e.target.matches('select[data-side]'))return;
  const n=+e.target.dataset.side,v=+e.target.value;
  if(v===pick[1-n])pick[1-n]=pick[n];
  pick[n]=v;draw();get('[data-side="'+n+'"]').focus({preventScroll:true});
 });
 root.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  const d=b.dataset;
  if('play' in d||'rewind' in d){pinned=!replay.playing;get('.trace-plot').classList.toggle('locked',pinned);return}
  if(d.file!=null){load(files[+d.file]);return}
  if(d.pan)pan(start+Number(d.pan)*(end-start)*.55);
  if(d.zoom)zoom(d.zoom);
  if(d.sector)chooseSector(+d.sector);
  if(d.leader!=null){
   if(!pick.includes(+d.leader)){pick[1]=+d.leader;draw()}
   sector=0;chooseSector(+d.part);get('.trace-board').scrollIntoView({block:'nearest'});
  }
 });
 load(files.find(f=>label(f)===phase)||files[0]);
 return {dispose(){replay?.stop();stopPan();revision++;controller.abort()}};
}
