import {averages} from './lap-averages.js';
import {fuelView,hasFuel} from './fuel.js';
import {analysisShell,traceColors} from './lap-analysis.js';
import {towerEmbed} from './kule.js';
const TABS = [
 ['sonuc','Yarış sonucu'],['siralama','Sıralama'],['turlar','Tur karşılaştırması'],['lastikler','Lastik karşılaştırması'],
 ['yakit','Yakıt'],['analiz','Hızlı tur analizi'],['akis','Yarış akışı'],['performans','Performans puanları'],
];
const decimal = value => value.toLocaleString('tr-TR',{minimumFractionDigits:1,maximumFractionDigits:1});
const lapTime = ms => ms
 ? `${Math.floor(ms/60000)}:${String(Math.floor(ms/1000)%60).padStart(2,'0')}.${String(ms%1000).padStart(3,'0')}`
 : '—';
const seconds = ms => (ms/1000).toFixed(3).replace('.',',')+' sn';
const timeDiff = ms => (ms>0?'+':ms<0?'−':'')+seconds(Math.abs(ms));
const rankDiff = diff => diff>0?'+'+diff:diff<0?'−'+Math.abs(diff):'0';
const gainClass = diff => diff>0?'gain':diff<0?'loss':'';
const raceStatus = status => status==='FIN'?'Finiş':status;

function driverFeature(driver,label,metric,{esc,nameOf,pilotByName,portrait,currentTeam}){
 const pilot=pilotByName(driver.name);
 if(pilot?.rosterStatus==='former')return '';
 const car=currentTeam(driver.team).car;
 const art=pilot?.portrait?portrait(pilot,'race-feature-portrait')
  :label==='Kazanan'&&car?`<img class="race-feature-car" src="${esc(car)}" alt="">`:'';
 return `<article class="race-feature" style="--accent:${currentTeam(driver.team).color}">
   <div><span>${esc(label)}</span><h3>${esc(nameOf(driver.name))}</h3>
   <strong>${esc(metric)}</strong></div>${art}
  </article>`;
}

function resultView(data,ui){
 const {esc,table,resultDriver,resultTeam,rankCell}=ui;
 const timed=data.drivers[0].finishTime;
 const suzuka=data.finishSource==='suzuka';
 const winner=data.drivers[0];
 const fastest=data.drivers.find(row=>row.name===data.fastestDriver);
 const day=data.drivers.find(row=>row.name===data.driverOfTheDay);
 const rows=[...data.drivers,...(data.nonStarters||[])].map(row=>{
  const gained=row.grid!=null&&row.position!=null?row.grid-row.position:null;
  return `<tr><td>${rankCell(row.position)}</td><td>${resultDriver(row.name,false,row.team)}${row.fiaSeconds||row.gridPenalty?`<a class="race-fia" href="#cezalar">FIA · ${row.gridPenalty?'Katılacağı ilk GP +'+row.gridPenalty+' sıra':'+'+row.fiaSeconds+' sn'}</a>`:''}</td>
   ${timed?`<td class="gap-time ${['DNF','DSQ'].includes(row.status)?'loss':''}">${esc(row.finishTime)}</td>`:''}<td>${resultTeam(row.team,false)}</td><td>${row.grid?'P'+row.grid:'—'}</td><td class="${gainClass(gained)}">${gained==null?'—':rankDiff(gained)}</td>
   <td>${row.lapsCompleted??'—'}</td><td>${lapTime(row.bestLapMs)}</td><td>${row.pitStops??'—'}</td>
   <td>${row.gamePenaltySeconds?row.gamePenaltySeconds+' sn':'—'}</td>
   ${timed?'':`<td><span class="race-status ${row.status==='FIN'?'':'loss'}">${esc(raceStatus(row.status))}</span></td>`}
   <td class="points">${row.points}</td></tr>`;
 });
 return `<section class="race-report">
  <div class="race-features">
   ${driverFeature(winner,data.automatic && winner===day?'Kazanan · Günün sürücüsü':'Kazanan',`P${winner.position} · ${winner.points} puan`,ui)}
   ${driverFeature(fastest,'En hızlı geçerli tur',`${lapTime(fastest.bestLapMs)} · Tur ${fastest.bestLapNumber}`,ui)}
   ${['jeddah','bahrain'].includes(data.finishSource)&&winner===day?driverFeature(data.drivers[1],'İkinci',data.drivers[1].finishTime+' sn',ui):ui.weekLeader && winner===day?driverFeature(ui.weekLeader,'Haftanın pilotu',ui.weekLeader.score.toFixed(2).replace('.',',')+' / 10',ui):driverFeature(day,'Günün sürücüsü',decimal(day.performance.score)+' / 10',ui)}
  </div>
  <h2>Yarış sonucu</h2><p class="note">${data.totalLaps} tur · ${data.finishSource==='miami'?'Süre ve farklara oyun cezaları ile FIA kararı dahildir. Ömer Uzunsoy yarışı ikinci bitirdi, 45. turdaki temaslar için aldığı 10 saniyeyle beşinciliğe indi. Miras’ın son turu oturum kapanana kadar tamamlanmadığı için 56 tur yazıldı.':data.finishSource==='jeddah'?'Oyun cezaları farklara dahildir. Emir Yaltırak ve Kerem Dakın, araçları bota kaldığı için diskalifiye edildi (DSQ).':data.finishSource==='bahrain'?'Oyun cezaları farklara dahildir. Miras 55 tur tamamladı. Son tur süresi kayda girmediği için analizde 54 tur var.':suzuka?'Süre ve farklara oyun cezaları ile FIA kararları dahildir. Efe Candan’ın 5 sıra cezası katılacağı ilk ana yarışta uygulanacak.':timed?'Süre ve farklara cezalar dahildir. Talha Aydınlık’ın farkı telemetriden, diğer süreler lig listesinden alındı.':data.finishSource==='league'?'FPL’nin kesin klasmanında Efe Candan diskalifiye edildi (DSQ). Asım Çakır 8. sırada 4 puan aldı. Oyun cezası sütunu yalnızca oyundaki süre cezalarını gösterir.':'Bitiş sırası oyunun son tur verisinden alınmıştır. Ceza sütunu oyunun bildirdiği süreyi gösterir.'}</p>
  ${table(['Sıra','Pilot',...(timed?['Süre / Fark']:[]),'Takım','Grid','Değişim','Tur','En iyi tur','Pit','Oyun cezası',...(timed?[]:['Durum']),'Puan'],rows,'race-report-table')}
 </section>`;
}

function gridView(data,{table,resultDriver,resultTeam,rankCell}){
 const starts=new Map(data.drivers.map(row=>[row.name,row.grid]));
 const absent=new Set((data.nonStarters||[]).map(row=>row.name));
 const gridRows=data.drivers.slice().sort((a,b)=>a.grid-b.grid).map(row=>
  `<tr><td>${rankCell(row.grid)}</td><td>${resultDriver(row.name,false,row.team)}</td><td>${resultTeam(row.team,false)}</td></tr>`);
 if(!data.qualifying?.length)return `<section class="race-report"><h2>Yarış startı</h2>
  ${table(['Grid','Pilot','Takım'],gridRows,'race-grid-table')}</section>`;
 const rows=data.qualifying.map(row=>`<tr><td>${rankCell(row.position)}</td><td>${resultDriver(row.name,false,row.team)}</td>
  <td>${resultTeam(row.team,false)}</td><td>${row.status==='DNP'?'DNP':lapTime(row.bestLapMs)}</td>
  <td>${row.gapMs>0?timeDiff(row.gapMs):'—'}</td><td>${row.gridPenalty?'+'+row.gridPenalty+' sıra':'—'}</td>
  <td>${starts.has(row.name)?'P'+starts.get(row.name):absent.has(row.name)?'<span class="loss">DNS</span>':'—'}</td></tr>`);
 return `<section class="race-report"><h2>Sıralama</h2>
  <p class="note">Dereceler ve grid cezaları FPL sıralama klasmanından alındı. Yarış startı sütunu telemetrideki gerçek başlangıç sırasını gösterir.</p>
  ${table(['Sıra','Pilot','Takım','En iyi tur','Pole farkı','Grid cezası','Yarış startı'],rows,'race-qualifying-table')}</section>`;
}

function timelineView(data,{esc,nameOf}){
 const names={sc:'Güvenlik aracı',vsc:'Sanal güvenlik aracı',retired:'Yarış dışı'};
 const winner=data.drivers[0];
 const events=[{lap:1,type:'start' },...data.timeline,{lap:data.totalLaps,type:'finish',driver:winner.name}];
 const labels={...names,start:'Yarış başladı',finish:'Yarış tamamlandı'};
 return towerEmbed()+`<section class="race-report"><h2>Yarış akışı</h2><ol class="race-timeline">
  ${events.map(event=>`<li><b>Tur ${event.lap}</b>
    <div><strong>${labels[event.type]}</strong>
     ${event.driver?`<span>${esc(nameOf(event.driver))}</span>`:''}</div></li>`).join('')}
  </ol></section>`;
}

function performanceView(data,ui){
 const {esc,table,nameOf,resultDriver,rankCell,rating}=ui;
 const scored=data.drivers.filter(row=>row.performance&&ui.pilotByName(row.name)?.rosterStatus!=='former').sort((a,b)=>
  b.performance.score-a.performance.score || (b.grid-b.position)-(a.grid-a.position) || a.position-b.position);
 const day=data.drivers.find(row=>row.name===data.driverOfTheDay);
 const gained=day.grid-day.position;
 const rows=scored.map((row,index)=>{
  const review=rating(row.pilotId);
  return `<tr><td>${rankCell(index+1)}</td><td>${resultDriver(row.name,false,row.team)}</td>
   <td><strong class="race-power-score">${decimal(row.performance.score)}<small> / 10</small></strong></td>
   <td>${row.performance.comparedLaps}</td><td>P${row.grid} → ${row.position==null?esc(row.status):'P'+row.position}</td>
   <td>${review?`<strong>${review.current}</strong> <small class="${gainClass(review.delta)}">(${rankDiff(review.delta)})</small>`:'—'}</td></tr>`;
 });
 return `<section class="race-report"><h2>Performans puanları</h2>
  <div class="race-performance-lead">
   ${driverFeature(day,'Günün sürücüsü',decimal(day.performance.score)+' / 10',ui)}
   <div><h3>${esc(nameOf(day.name))} · P${day.grid} → P${day.position}</h3>
    <p>FPL’nin günün sürücüsü seçimi. ${gained>0?gained+' sıra kazandı. ':''}En iyi turu ${lapTime(day.bestLapMs)}.</p>
    <p>FPL puanı yarış temposu, bitiş sırası, grid değişimi ve geçerli tur oranından hesaplanır. Tempo hesabında pit, güvenlik aracı ve oyunun yapay zekâ kontrolünde bildirdiği turlar dışarıda bırakılır.</p>
    <p>Genel reyting yedi özellikten hesaplanır. <a class="text-link" href="#pilotlar/2/kartlar">Pilot kartlarını incele ↗</a></p>
   </div>
  </div>
  ${table(['Sıra','Pilot','Performans','Kıyaslanan tur','Grid → Bitiş','Sezon reytingi'],rows,'race-power-table')}
 </section>`;
}

function comparisonView(data,{esc,nameOf},tyres=false){
 const options=data.drivers.filter(row=>row.laps.length).map(row=>
  `<option value="${esc(row.pilotId)}">${esc(nameOf(row.name))}</option>`).join('');
 return `<section class="race-report lap-comparison" data-tyres="${tyres}"><h2>${tyres?'Lastik karşılaştırması':'Tur karşılaştırması'}</h2>
  ${tyres?'':'<div class="pace-switch"><button data-view="summary" aria-pressed="true">Ortalamalar</button><button data-view="laps" aria-pressed="false">Tur tur</button></div>'}
  <div class="filters lap-controls">
   <label>Birinci pilot<select id="lap-driver-a">${options}</select></label>
   <label>İkinci pilot<select id="lap-driver-b">${options}</select></label>
   ${tyres?'':'<label>Grafik<select id="lap-metric"><option value="time">Tur zamanı</option><option value="position">Pist sırası</option><option value="ers">ERS harcaması (%)</option></select></label>'}
   <label>İncelenen tur<select id="lap-number">${Array.from({length:data.totalLaps},(_,i)=>`<option value="${i+1}">Tur ${i+1}</option>`).join('')}</select></label>
  </div>
  ${tyres?'':`<div class="pace-summary"><label><input type="checkbox" data-pace-clean> Yalnızca temiz turlar</label><div data-pace-output aria-live="polite"></div></div>`}
  <div class="lap-deep">
  <div class="lap-legend" data-lap-legend></div>
  <div class="lap-chart-toolbar">
   <span data-lap-range></span>
   <div class="lap-zoom" aria-label="Grafik yakınlaştırma">
    <button type="button" data-lap-play>▶ Oynat</button>
    <button type="button" data-lap-zoom="out" aria-label="Uzaklaştır">−</button>
    <button type="button" data-lap-zoom="in" aria-label="Yakınlaştır">+</button>
    <button type="button" data-lap-zoom="prev" aria-label="Önceki turlara kaydır">Önceki</button>
    <button type="button" data-lap-zoom="next" aria-label="Sonraki turlara kaydır">Sonraki</button>
    <button type="button" data-lap-zoom="reset">Sıfırla</button>
   </div>
  </div>
  <div class="lap-plot">
   <canvas class="lap-chart" tabindex="0" aria-label="Tur grafiği. Sol ve sağ oklarla tur seç."></canvas>
   <div class="lap-tooltip" data-lap-tooltip hidden aria-hidden="true"></div>
  </div>
  <p class="note" data-chart-note></p>
  <div class="lap-driver-metrics" data-lap-metrics></div>
  <div class="lap-sectors" data-lap-sectors aria-live="polite"></div>
  <div data-lap-grid></div>
  </div>
 </section>`;
}

export function renderRaceTelemetry(event,tab,ui){
 const {telemetry}=event;
 const tabs=TABS.filter(([key])=>key==='yakit'?hasFuel(event):key!=='lastikler'||telemetry.drivers.some(row=>row.tyreWear?.length));
 const selected=tabs.some(([key])=>key===tab)?tab:'sonuc';
 const nav=`<nav class="race-data-tabs" aria-label="Yarış verileri">${tabs.map(([key,label])=>
  `<a href="${ui.url}/${key}"${key===selected?' aria-current="page"':''}>${label}</a>`).join('')}</nav>`;
 return nav+(selected==='yakit'?fuelView(event,ui):raceBody(telemetry,selected,ui));
}
export function raceBody(telemetry,selected,ui){
 const views={sonuc:resultView,siralama:gridView,turlar:comparisonView,lastikler:(data,ui)=>comparisonView(data,ui,true),akis:timelineView,performans:performanceView};
 return (selected==='analiz'?analysisShell():views[selected](telemetry,ui));
}

const tyreName=code=>({7:'Geçiş',8:'Yağmur',16:'Yumuşak',17:'Orta',18:'Sert'})[code]||'Bilinmiyor';
const wearText=value=>'%'+decimal(value);
const valueText=(value,mode)=>value==null?'—':mode==='ers'?'%'+(value/40).toFixed(1).replace('.',','):mode==='position'?'P'+value:mode==='wear'?wearText(value):lapTime(value);
const diffText=(value,mode)=>mode==='ers'?(value>0?'+':'')+(value/40).toFixed(1).replace('.',',')+' yp':mode==='position'?rankDiff(value):mode==='wear'?
 (value>0?'+':value<0?'−':'')+decimal(Math.abs(value))+' yp':timeDiff(value);

function tyreSamples(driver){
 return new Map((driver.tyreWear||[]).flatMap((stint,index)=>stint.samples.map(([lap,age,value])=>
  [lap,{age,value,group:index,visual:stint.visual}])));
}

function matchingTyres([a,b]){
 let best;
 for(const first of a.tyreWear||[]){
  const ages=new Map(first.samples.map(row=>[row[1],row]));
  for(const second of b.tyreWear||[]){
   if(first.actual!==second.actual||first.visual!==second.visual)continue;
   const shared=second.samples.filter(row=>ages.has(row[1])).sort((x,y)=>x[1]-y[1]);
   if(shared.length<4)continue;
   const start=shared[0],end=shared.at(-1);
   const span=end[1]-start[1];
   const leftStart=ages.get(start[1]),leftEnd=ages.get(end[1]);
   const raceGap=Math.abs(start[0]-leftStart[0])+Math.abs(end[0]-leftEnd[0]);
   const rates=[(leftEnd[2]-leftStart[2])/span,(end[2]-start[2])/span];
   if(rates.some(rate=>rate<0))continue;
   if(!best||span>best.span||(span===best.span&&raceGap<best.raceGap)){
    best={visual:first.visual,span,raceGap,startAge:start[1],endAge:end[1],rates,
     laps:[[leftStart[0],leftEnd[0]],[start[0],end[0]]]};
   }
  }
 }
 return best;
}

function drawChart(canvas,series,range,mode,active){
 const {width,height}=canvas.getBoundingClientRect();
 if(!width||!height)return;
 const ratio=window.devicePixelRatio||1;
 canvas.width=Math.round(width*ratio);
 canvas.height=Math.round(height*ratio);
 const ctx=canvas.getContext('2d');
 if(!ctx)return;
 ctx.scale(ratio,ratio);
 const theme=getComputedStyle(canvas);
 const light=document.documentElement.dataset.theme==='light';
 // Beyaz zeminde okunması için takım renkleri koyulaştırılır.
 const ink=hex=>light&&/^#[\da-f]{6}$/i.test(hex)?'#'+[1,3,5].map(i=>Math.round(parseInt(hex.slice(i,i+2),16)*.66).toString(16).padStart(2,'0')).join(''):hex;
 const colors=['--lap-a','--lap-b'].map(key=>ink(theme.getPropertyValue(key).trim()));
 const padding={top:17,left:mode==='ers'?81:width<420?53:67,right:16,bottom:35};
 const plotWidth=width-padding.left-padding.right;
 const plotHeight=height-padding.top-padding.bottom;
 const [first,last]=range;
 const x=lap=>padding.left+(lap-first)*plotWidth/(last-first);
 const lapAt=px=>Math.max(first,Math.min(last,Math.round(first+(px-padding.left)*(last-first)/plotWidth)));
 const view=series.map(points=>[...points].filter(([lap])=>lap>=first&&lap<=last).sort((a,b)=>a[0]-b[0]));
 const values=view.flatMap(points=>points.map(([,point])=>point.value));
 if(!values.length){
  ctx.fillStyle=theme.getPropertyValue('--muted').trim();
  ctx.font='14px system-ui';ctx.textAlign='center';
  ctx.fillText('Bu aralıkta ölçüm yok',width/2,height/2);
  return {x,lapAt,width};
 }
 const position=mode==='position';
 const step=position?Math.max(1,Math.ceil((Math.max(...values)-Math.min(...values))/4)):mode==='wear'?5:
  Math.max(500,Math.ceil((Math.max(...values)-Math.min(...values))/2000)*500);
 const lo=position?Math.min(...values):Math.floor(Math.min(...values)/step)*step;
 const hi=Math.max(lo+step,position?Math.max(...values):Math.ceil(Math.max(...values)/step)*step);
 const y=value=>padding.top+(position?value-lo:hi-value)*plotHeight/(hi-lo);
 const interval=step*Math.max(1,Math.ceil((hi-lo)/(step*5)));
 const ticks=[];
 for(let tick=lo;tick<=hi;tick+=interval)ticks.push(tick);
 if(ticks.at(-1)!==hi&&hi-ticks.at(-1)>=interval/2)ticks.push(hi);
 ctx.font='12px system-ui';
 ctx.textBaseline='middle';
 ctx.textAlign='right';
 ctx.strokeStyle=theme.getPropertyValue('--line').trim();
 ctx.fillStyle=theme.getPropertyValue('--muted').trim();
 for(const tick of ticks){
  ctx.beginPath();ctx.moveTo(padding.left,y(tick));ctx.lineTo(width-padding.right,y(tick));ctx.stroke();
  ctx.fillText(mode==='wear'?'%'+tick:valueText(tick,mode),padding.left-7,y(tick));
 }
 ctx.textBaseline='top';
 ctx.textAlign='center';
 const stride=Math.max(1,Math.ceil((last-first)/(width<430?4:7)));
 const labels=[first,...Array.from({length:Math.floor((last-first-stride/2)/stride)},(_,i)=>first+(i+1)*stride),last];
 for(const lap of new Set(labels))ctx.fillText(String(lap),x(lap),height-padding.bottom+10);
 view.forEach((points,i)=>{
  ctx.strokeStyle=ctx.fillStyle=colors[i];
  ctx.lineWidth=2;
  ctx.setLineDash(i?[6,3]:[]);
  let previousLap,previousGroup;
  ctx.beginPath();
  for(const [lap,{value,group}] of points){
   if(previousLap===lap-1&&previousGroup===group)ctx.lineTo(x(lap),y(value));
   else ctx.moveTo(x(lap),y(value));
   previousLap=lap;
   previousGroup=group;
  }
  ctx.stroke();
  for(const [index,[lap,{value,group}]] of points.entries()){
   const prev=points[index-1],next=points[index+1];
   if(prev?.[0]===lap-1&&prev[1].group===group||next?.[0]===lap+1&&next[1].group===group)continue;
   ctx.beginPath();ctx.arc(x(lap),y(value),2.8,0,2*Math.PI);ctx.fill();
  }
 });
 if(active>=first&&active<=last){
  const marker=x(active);
  ctx.setLineDash([4,4]);
  ctx.strokeStyle=theme.getPropertyValue('--muted').trim();
  ctx.beginPath();ctx.moveTo(marker,padding.top);ctx.lineTo(marker,padding.top+plotHeight);ctx.stroke();
  ctx.setLineDash([]);
  series.forEach((points,i)=>{
   const point=points.get(active);
   if(!point)return;
   ctx.fillStyle=colors[i];
   ctx.beginPath();ctx.arc(marker,y(point.value),4,0,2*Math.PI);ctx.fill();
  });
 }
 return {x,lapAt,width};
}

export function mountLapComparison(root,data,{esc,table,nameOf,rows,pilotByName,portrait}){
 if(!root||!data)return;
 const {drivers,totalLaps}=data;
 const one=root.querySelector('#lap-driver-a');
 const two=root.querySelector('#lap-driver-b');
 const metric=root.querySelector('#lap-metric');
 const lapNumber=root.querySelector('#lap-number');
 const canvas=root.querySelector('canvas');
 const legend=root.querySelector('[data-lap-legend]');
 const sectors=root.querySelector('[data-lap-sectors]');
 const metrics=root.querySelector('[data-lap-metrics]');
 const grid=root.querySelector('[data-lap-grid]');
 const note=root.querySelector('[data-chart-note]');
 const tooltip=root.querySelector('[data-lap-tooltip]');
 const toolbar=root.querySelector('.lap-chart-toolbar');
 const zoomButtons=Object.fromEntries([...toolbar.querySelectorAll('[data-lap-zoom]')].map(button=>[button.dataset.lapZoom,button]));
 const tyres=root.dataset.tyres==='true';
 const roster=new Map(drivers.map(row=>[row.pilotId,row]));
 two.selectedIndex=1;
 let selected=[roster.get(one.value),roster.get(two.value)];
 let names,series,geometry,inspected;
 let range=[1,totalLaps];
 const play=toolbar.querySelector('[data-lap-play]');
 let timer;
 function pause(){
  clearInterval(timer);timer=null;
  play.textContent='▶ Oynat';
 }
 play.onclick=()=>{
  if(timer)return pause();
  const lap=Number(lapNumber.value);
  if(lap<range[0]||lap>=range[1])chooseLap(range[0]);
  play.textContent='Ⅱ Duraklat';
  timer=setInterval(()=>{
   const next=Number(lapNumber.value)+1;
   if(next<=range[1])chooseLap(next);
   if(next>=range[1])pause();
  },850);
 };
 const mode=()=>tyres?'wear':metric.value;

 function renderInspector(){
  const active=inspected??Number(lapNumber.value);
  grid.querySelector('.lap-inspected')?.classList.remove('lap-inspected');
  grid.querySelector(`[data-lap="${active}"]`)?.classList.add('lap-inspected');
  tooltip.hidden=inspected==null||!geometry||inspected<range[0]||inspected>range[1];
  if(tooltip.hidden)return;
  const values=series.map(points=>points.get(inspected)?.value);
  const [a,b]=values;
  const type=mode();
  const faster=a!=null&&b!=null&&a!==b?names[a<b?0:1]:null;
  const summary=type==='time'&&faster?`<b>${esc(faster)} · ${timeDiff(Math.abs(a-b))} daha hızlı</b>`:'';
  tooltip.innerHTML=`<strong>Tur ${inspected}</strong>`+names.map((name,i)=>
   `<span><i class="lap-tooltip-dot lap-tooltip-dot-${i}"></i>${esc(name)} <b>${valueText(values[i],type)}</b></span>`).join('')+summary;
  const x=geometry.x(inspected);
  tooltip.style.left=Math.max(4,Math.min(geometry.width-tooltip.offsetWidth-4,x+12))+'px';
 }

 function redraw(){
  if(details.hidden)return;
  geometry=drawChart(canvas,series,range,mode(),inspected??Number(lapNumber.value));
  toolbar.querySelector('[data-lap-range]').textContent=`Tur ${range[0]}–${range[1]} / ${totalLaps}`;
  const full=range[0]===1&&range[1]===totalLaps;
  zoomButtons.in.disabled=range[1]-range[0]<6;
  zoomButtons.out.disabled=zoomButtons.reset.disabled=full;
  zoomButtons.prev.disabled=range[0]===1;
  zoomButtons.next.disabled=range[1]===totalLaps;
  renderInspector();
 }

 function setRange(first,size){
  size=Math.max(Math.min(6,totalLaps),Math.min(totalLaps,size));
  first=Math.max(1,Math.min(totalLaps-size+1,first));
  range=[first,first+size-1];
  redraw();
 }

 function zoom(inward,at){
  const [first,last]=range;
  const span=last-first+1;
  const size=Math.max(Math.min(6,totalLaps),Math.min(totalLaps,Math.round(span*(inward ? .63 : 1.6))));
  const anchor=(at-first)/Math.max(span-1,1);
  setRange(Math.round(at-anchor*(size-1)),size);
 }

 function setInspection(lap){
  if(timer||lap===inspected)return;
  inspected=lap;
  if(lap!=null){lapNumber.value=String(lap);showLapDetail()}
  redraw();
 }

 function showLapDetail(){
  const at=Number(lapNumber.value);
  if(tyres){
   sectors.innerHTML=`<h3>Tur ${at} · Lastik durumu</h3>`+table(['Pilot','Hamur','Lastik yaşı','Ortalama aşınma'],
    series.map((points,i)=>{
     const tyre=points.get(at);
     return `<tr><td>${esc(names[i])}</td><td>${tyre?tyreName(tyre.visual):'—'}</td>
      <td>${tyre?tyre.age+' tur':'—'}</td><td>${tyre?wearText(tyre.value):'—'}</td></tr>`;
    }),'lap-sector-table');
   return;
  }
  const laps=selected.map(driver=>driver.laps.find(row=>row[0]===at));
  sectors.innerHTML=`<h3>Tur ${at} · Sektör süreleri</h3>`+table(
   ['Pilot','Sektör 1','Sektör 2','Sektör 3','Tur zamanı','ERS harcaması'],
   laps.map((lap,i)=>`<tr><td>${esc(names[i])}</td>${[3,4,5].map(index=>`<td>${lap?.[index]?seconds(lap[index]):'—'}</td>`).join('')}
    <td>${lapTime(lap?.[1])}</td><td>${valueText(selected[i].ersByLapKJ?.[at],'ers')+(selected[i].ersByLapKJ?.[at]!=null?' · '+(selected[i].ersByLapKJ[at]/1000).toFixed(3).replace('.',',')+' MJ':'')}</td></tr>`),'lap-sector-table');
 }

 function chooseLap(lap){
  inspected=lap;
  lapNumber.value=String(lap);
  showLapDetail();
  redraw();
 }

 function tyreSummary(){
  const matched=matchingTyres(selected);
  const leaders=matched?.rates;
  const best=leaders&&Math.abs(leaders[0]-leaders[1])>=.05?names[leaders[0]<leaders[1]?0:1]:null;
  metrics.innerHTML=`<article class="tyre-summary"><h3>Aynı hamurda aşınma kıyası</h3>
   ${matched?`<p>${tyreName(matched.visual)} hamur · Lastik yaşı ${matched.startAge}–${matched.endAge} tur</p>
    <dl>${leaders.map((rate,i)=>`<div><dt><b class="lap-series lap-series-${i}">${esc(names[i])}</b> · Tur ${matched.laps[i].join('–')}</dt><dd>
      ${decimal(rate)} yüzde puan / tur</dd></div>`).join('')}</dl>
    <p>${best?esc(best)+' bu aralıkta tur başına daha az lastik aşındırdı.':'Bu aralıkta tur başına aşınma birbirine yakın.'}</p>`:
    '<p>Aynı hamur ve lastik yaşı için yeterli ortak ölçüm yok.</p>'}</article>`;
 }

 const clean=root.querySelector('[data-pace-clean]');
 const details=root.querySelector('.lap-deep'),overview=root.querySelector('.pace-summary');
 if(clean&&!rows)clean.parentElement.hidden=true;
 function summary(){
  const reports=selected.map(d=>averages(d,clean.checked?rows?.find(x=>x.d===d)?.timed:null));
  const diff=reports.every(x=>x.total.ms!=null)?reports[0].total.ms-reports[1].total.ms:null;
  const lead=diff===null?'':!diff?'İki pilotun ortalaması eşit.':esc(names[diff<0?0:1])+' tur başına '+seconds(Math.abs(diff))+' daha hızlı.';
  root.querySelector('[data-pace-output]').innerHTML=`
   <div class="pace-cards">${reports.map(({total,sets},i)=>`<article>
    <h3 class="lap-series lap-series-${i}">${esc(names[i])}</h3>
    <div class="pace-head"><span>${clean.checked?'Temiz tur':'Yarış'} ortalaması · ${total.count} tur</span><b>${lapTime(total.ms)}</b></div>
    <ol>${sets.map(({from,to,visual,ms,count},j)=>`<li>
     <i data-compound="${visual}">${j+1}</i><div><b>${tyreName(visual)}</b><small>${from===to?from:from+'–'+to}. tur</small></div>
     <div><b>${lapTime(ms)}</b><small>${count} tur</small></div>
    </li>`).join('')}</ol></article>`).join('')}</div>
   <strong>${lead}</strong><p class="note">${clean.checked?'İlk tur, geçersiz turlar, pit ve güvenlik aracı turları hariçtir.':'Pit ve güvenlik aracı turları dahil, süresi kaydedilmiş tüm tamamlanan turlar sayılır.'} Her satır bir lastik setini gösterir. Ortalama her pilotun kendi tur sürelerinden hesaplanır. Tur sayıları farklı olabilir.</p>`;
 }
 function changeView(brief){
  pause();
  for(const b of root.querySelectorAll('[data-view]'))b.setAttribute('aria-pressed',(b.dataset.view==='summary')===brief);
  for(const field of [metric,lapNumber])field.parentElement.hidden=brief;
  overview.hidden=!brief;details.hidden=brief;
  if(!brief)update();
 }
 if(!tyres){
  changeView(true);
  clean.onchange=summary;
  for(const b of root.querySelectorAll('[data-view]'))b.onclick=()=>changeView(b.dataset.view==='summary');
 }
 function update(event){
  pause();
  if(event?.target===lapNumber){chooseLap(Number(lapNumber.value));return;}
  if(one.value===two.value){
   const other=event?.target===two?one:two;
   const old=event?.target===two?selected[1]:selected[0];
   other.value=old.pilotId;
  }
  selected=[roster.get(one.value),roster.get(two.value)];
  names=selected.map(driver=>nameOf(driver.name));
  const [a,b]=traceColors(selected);
  root.style.setProperty('--lap-a',a);
  root.style.setProperty('--lap-b',b);
  if(!tyres&&details.hidden){summary();return}
  const type=mode();
  const col=type==='position'?6:1;
  series=selected.map(driver=>tyres?tyreSamples(driver):type==='ers'?
   new Map(Object.entries(driver.ersByLapKJ||{}).filter(([,v])=>Number.isFinite(v)).map(([lap,value])=>[+lap,{value}])):new Map(driver.laps.filter(row=>row[col]!=null)
   .map(row=>[row[0],{value:row[col],valid:row[2]}])));
  legend.innerHTML=selected.map((driver,i)=>{
   const p=pilotByName(driver.name);
   return `<div class="lap-key lap-key-${i}">${p?portrait(p,'lap-avatar'):''}<div>
    <small>${esc(driver.team)}</small>
    <strong class="lap-series lap-series-${i}">${esc(names[i])}</strong>
   </div></div>`;
  }).join('');
  if(tyres)tyreSummary();
  else metrics.innerHTML=selected.map((driver,i)=>`<article>
   <h3 class="lap-series lap-series-${i}">${esc(names[i])}</h3>
   <dl><div><dt>En iyi tur</dt><dd>${lapTime(driver.bestLapMs)}</dd></div>
    <div><dt>Geçerli tur serisi</dt><dd>${driver.validStreak} tur</dd></div>
    <div><dt>Kaydedilen en yüksek hız</dt><dd>${driver.topSpeedKph?driver.topSpeedKph+' km/sa':'—'}</dd></div></dl>
  </article>`).join('');
  note.textContent=(tyres?'Her çizgi, tur sonunda dört lastiğin ortalama aşınmasını gösterir. Çizgi ne kadar aşağıdaysa lastikler o kadar az aşınmıştır. Yeni lastik setinde çizgi baştan başlar. Boşluklar ölçüm alınmayan turlardır.':
   type==='ers'?(series.some(s=>s.size)?'Tur başına harcama, 4 MJ pil kapasitesinin yüzdesi olarak gösterilir. Ölçümü olmayan turlar boş bırakılır.':'Bu pilotlar için tur bazında ERS kaydı yok.'):
   type==='position'?'Sıra, her pilotun tur başındaki konumudur.':'Grafiğin veya tablonun üstüne gelerek turu incele. Ctrl + tekerlek ile yakınlaştır.');
  if(selected[0].team===selected[1].team)note.textContent+=' Takım arkadaşlarını ayırmak için aynı rengin iki tonunu kullandık.';
  showLapDetail();
  const rows=[];
  for(let i=1;i<=totalLaps;i++){
   const entries=series.map(list=>list.get(i));
   const [a,b]=entries.map(point=>point?.value);
   if(a==null&&b==null)continue;
   const diff=a!=null&&b!=null?a-b:null;
   rows.push(`<tr data-lap="${i}"><td><button class="lap-row-button" type="button" aria-label="Tur ${i} ayrıntıları">${i}</button></td>
    ${entries.map(point=>`<td>${valueText(point?.value,type)}
    ${point&&type==='time'&&point.valid===false?' <small class="loss">Geçersiz</small>':''}
    ${point&&tyres?`<small>${tyreName(point.visual)} · ${point.age} tur</small>`:''}</td>`).join('')}
    <td class="${diff==null||tyres||type==='ers'?'':gainClass(-diff)}">${diff==null?'—':diffText(diff,type)}</td></tr>`);
  }
  grid.innerHTML=type==='ers'&&!rows.length?'':table(['Tur',...names.map(esc),'Fark (1 − 2)'],rows,'lap-detail-table');
  redraw();
 }

 function lapFromPointer(event){
  return geometry?.lapAt(event.clientX-canvas.getBoundingClientRect().left);
 }
 canvas.addEventListener('pointermove',event=>setInspection(lapFromPointer(event)));

 canvas.addEventListener('click',event=>{
  pause();
  const lap=lapFromPointer(event);
  if(lap!=null)chooseLap(lap);
 });
 canvas.addEventListener('keydown',event=>{
  const offsets={ArrowLeft:-1,ArrowRight:1};
  if(!Object.hasOwn(offsets,event.key))return;
  event.preventDefault();
  const lap=Math.max(range[0],Math.min(range[1],Number(lapNumber.value)+offsets[event.key]));
  setInspection(lap);
  chooseLap(lap);
 });

 canvas.addEventListener('wheel',event=>{
  if(!(event.ctrlKey||event.metaKey)||!geometry)return;
  event.preventDefault();
  pause();
  const lap=lapFromPointer(event);
  chooseLap(lap);
  zoom(event.deltaY<0,lap);
 },{passive:false});
 toolbar.addEventListener('click',event=>{
  const command=event.target.closest('button')?.dataset.lapZoom;
  if(!command)return;
  pause();
  const span=range[1]-range[0]+1;
  const middle=(range[0]+range[1])/2;
  if(command==='in'||command==='out')zoom(command==='in',middle);
  else if(command==='reset')setRange(1,totalLaps);
  else if(command==='prev'||command==='next')setRange(range[0]+(command==='next'?1:-1)*Math.ceil(span/2),span);
 });
 grid.addEventListener('pointerover',event=>{
  const row=event.target.closest('[data-lap]');
  if(row)setInspection(Number(row.dataset.lap));
 });

 grid.addEventListener('click',event=>{
  const row=event.target.closest('[data-lap]');
  if(row)chooseLap(Number(row.dataset.lap));
 });
 const observer=new ResizeObserver(redraw);
 root.querySelector('.lap-controls').addEventListener('change',update);
 update();
 observer.observe(canvas);
 return {redraw,dispose:()=>{pause();observer.disconnect()}};
}
