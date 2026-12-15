import {fuelData} from './fuel-data.js';

export const hasFuel=event=>Boolean(fuelData[event.id]);
const fmt=new Intl.NumberFormat('tr-TR',{minimumFractionDigits:2,maximumFractionDigits:2});
const kg=value=>fmt.format(value/100)+' kg';
const margin=value=>(value>0?'+':value<0?'−':'')+fmt.format(Math.abs(value)/100)+' tur';
const field=event=>[...event.telemetry.drivers,...(event.telemetry.nonStarters||[])];

export function fuelSample(event,d,lap){
 const samples=fuelData[event.id]?.[d.pilotId]||[];
 const retired=d.status==='DNF';
 const dns=d.status==='DNS';
 const beyond=lap!=null && lap>d.lapsCompleted;
 const index=lap??(retired?samples.length-1:d.lapsCompleted);
 const start=samples[0],end=beyond||dns?null:samples[index];
 const used=start&&end?start[0]-end[0]:null;
 let label='';
 if(dns)label='Start almadı';
 else if(beyond)label=retired?'Yarış dışı':'Yarış bitti';
 else if(!end)label='Veri yok';
 else if(lap==null&&retired)label='Son ölçüm · '+index+'. tur';
 else if(lap==null&&d.status==='DSQ')label='DSQ · Son ölçüm · '+index+'. tur';
 else if(lap==null)label='Finiş · '+d.lapsCompleted+' tur';
 else label=lap+'. tur sonu';
 return {start,end,used,label};
}

const reading=pair=>pair?`<b>${kg(pair[0])}</b><span class="fuel-margin ${pair[1]<0?'short':pair[1]>0?'spare':''}">${margin(pair[1])}</span>`:'<span class="fuel-na">Veri yok</span>';

// The fuel feed is in hundredths of a kg. Estimate a full-speed lap using
// mean mass at both ends of the lap, never the partial lap after retirement.
const msPerKg=33;
export function fuelDelta(event,driver,reference,lap,clean){
 const data=fuelData[event.id],a=data[driver.pilotId],b=data[reference.pilotId];
 if(!a||!b)return null;
 const limit=Math.min(driver.lapsCompleted,reference.lapsCompleted);
 let count=0,sum=0;
 for(let n=lap??1;n<=Math.min(lap??limit,limit);n++){
  if(lap==null&&(!clean.get(driver.pilotId)?.has(n)||!clean.get(reference.pilotId)?.has(n)))continue;
  if(!a[n-1]||!a[n]||!b[n-1]||!b[n])continue;
  sum+=a[n-1][0]+a[n][0]-b[n-1][0]-b[n][0];
  count++;
 }
 if(!count)return null;
 const diff=sum/(200*count);
 return {count,diff,ms:Math.sign(diff)*Math.round(Math.abs(diff)*msPerKg)};
}

function lossText(delta){
 if(!delta)return '<span class="fuel-na">—</span>';
 const {count,diff,ms}=delta;
 const sign=ms>0?'+':ms<0?'−':'';
 return `<b class="${ms>0?'slower':ms<0?'faster':''}">${sign}${(Math.abs(ms)/1000).toFixed(3).replace('.',',')} sn</b>
  <small>${sign}${kg(Math.abs(diff)*100)} · ${count} tur</small>`;
}

const sorter=(key,label)=>`<button type="button" data-sort="${key}">${label}<span aria-hidden="true">↕</span></button>`;
export function fuelView(event,{resultDriver,currentTeam,esc,nameOf}){
 const total=event.telemetry.totalLaps;
 return `<section class="race-report fuel-report">
  <div class="fuel-title"><h2>Yakıt takibi</h2>
   <label>Referans pilot <select>${event.telemetry.drivers.filter(d=>fuelData[event.id][d.pilotId]).map(d=>`<option value="${esc(d.pilotId)}">${esc(nameOf(d.name))}</option>`).join('')}</select></label></div>
  <p class="note">Tahmini tur kaybı, referans pilota göre yakıt ağırlığının etkisidir. <b class="slower">+ süre</b> kaybı, <b class="faster">− süre</b> avantajı gösterir. Yarış sonunda ortak temiz turların ortalamasını görürsün.</p>
  <details class="fuel-guide"><summary>Yakıt ve süre farkı nasıl okunur?</summary>
   <p>Oyunda +1,00 tur, finiş için gerekenden bir tur fazla yakıt demek. −1,00 tur ise mevcut tüketimle bir tur eksik kalacağı anlamına gelir.</p>
   <p>Her pilotun tur başı ve tur sonu yakıtının ortalamasını alıp referans pilotunkiyle karşılaştırıyoruz. Çin GP verilerine dayanarak her iki pistte de 1 kg fazla yakıt başına 0,033 saniye kayıp varsayıyoruz. Örneğin 10 kg fark bir turda yaklaşık +0,330 saniye eder.</p>
   <p>Tur seçildiğinde tahmin tam yarış temposu içindir. Trafik, lastik, pit ve güvenlik aracı etkileri hesaba katılmaz. Yarış ortalaması için iki pilotun da geçerli, temiz ve yakıt ölçümü tam olan turlarını kullanıyoruz. Ortak veri yoksa çizgi gösterilir.</p>
  </details>
  <div class="fuel-scrub">
   <output for="fuel-lap">Yarış sonu</output>
   <button type="button" data-step="-1" aria-label="Önceki tur">−</button>
   <input id="fuel-lap" type="range" aria-label="Tur seç" min="1" max="${total+1}" value="${total+1}">
   <button type="button" data-step="1" aria-label="Sonraki tur">+</button>
   <button type="button" class="fuel-reset">Yarış sonu</button>
  </div>
  <div class="fuel-head" role="group" aria-label="Tabloyu sırala">
   <div>${sorter('position','Sıra')}${sorter('name','Pilot')}</div>
   ${sorter('start','Başlangıç')}
   <div>${sorter('end','Kalan yakıt')}${sorter('margin','± Tur')}</div>
   ${sorter('used','Tüketim')}${sorter('loss','Tahmini tur kaybı')}
  </div>
  <ol class="fuel-list">${field(event).map(d=>`<li style="--fuel-team:${currentTeam(d.team).color}">
   <div class="fuel-driver"><b>${d.status==='FIN'?'P'+d.position:esc(d.status)}</b>${resultDriver(d.name,false,d.team)}</div>
   <div class="fuel-start">${reading(fuelData[event.id][d.pilotId]?.[0])}</div>
   <div class="fuel-end"></div>
   <div class="fuel-use"><b></b><div><i></i></div></div>
   <small></small><div class="fuel-loss"></div></li>`).join('')}</ol>
  <p class="note">Başlangıç değeri start anındaki ilk ölçümdür. Tüketim, başlangıçtan seçtiğin ana kadar kullanılan yakıttır. Çubuk depoya başlangıçta konan yakıtın ne kadarının kullanıldığını gösterir. DNF için son aktif ölçüm kullanılır. Eksik kayıtlarda tahmin yapılmaz.</p>
 </section>`;
}

export function mountFuel(root,event,cleanRows){
 if(!root)return;
 const slider=root.querySelector('input'),benchmark=root.querySelector('select'),list=root.querySelector('ol');
 const clean=new Map(cleanRows.map(r=>[r.d.pilotId,r.timed]));
 const headers=root.querySelectorAll('[data-sort]');
 let key='position',direction=1;
 const output=root.querySelector('output'),reset=root.querySelector('.fuel-reset');
 const steps=root.querySelectorAll('[data-step]');
 const drivers=field(event);
 const rows=Array.from(list.children,(node,i)=>({node,driver:drivers[i],i,name:node.querySelector('.fuel-driver strong').textContent.trim()}));
 const collator=new Intl.Collator('tr',{sensitivity:'base'});
 function update(){
  const reference=drivers.find(d=>d.pilotId===benchmark.value);
  const lap=+slider.value>event.telemetry.totalLaps?null:+slider.value;
  output.value=lap==null?'Yarış sonu':'Tur '+lap+' / '+event.telemetry.totalLaps;
  slider.setAttribute('aria-valuetext',output.value);
  reset.disabled=lap==null;
  steps[0].disabled=lap===1;
  steps[1].disabled=lap==null;
  for(const row of rows){
   const {node,driver}=row;
   const {start,end,used,label}=fuelSample(event,driver,lap);
   node.querySelector('.fuel-end').innerHTML=end?reading(end):'<span class="fuel-na">—</span>';
   node.querySelector(':scope > small').textContent=label;
   const delta=fuelDelta(event,driver,reference,lap,clean);
   node.querySelector('.fuel-loss').innerHTML=driver===reference&&delta?'<b>Referans</b>':lossText(delta);
   node.querySelector('.fuel-use b').textContent=used==null?'—':kg(used);
   node.querySelector('.fuel-use i').style.width=used==null?'0%':Math.min(100,100*used/start[0])+'%';
   row.value=({position:row.i,name:row.name,start:start?.[0],end:end?.[0],margin:end?.[1],used,loss:delta?.ms})[key];
  }
  rows.sort((a,b)=>{
   if(a.value==null||b.value==null)return (a.value==null)-(b.value==null)||a.i-b.i;
   return direction*(key==='name'?collator.compare(a.value,b.value):a.value-b.value)||a.i-b.i;
  });
  rows.forEach(({node},i)=>{if(list.children[i]!==node)list.insertBefore(node,list.children[i])});
 }
 function sort(){
  for(const button of headers){
   const active=key===button.dataset.sort;
   button.setAttribute('aria-pressed',String(active));
   button.querySelector('span').textContent=active?(direction===1?'↑':'↓'):'↕';
   button.setAttribute('aria-label',button.firstChild.textContent+(active?(direction===1?', artan':', azalan'):''));
  }
  update();
 }
 for(const button of headers)button.onclick=()=>{
  const next=button.dataset.sort;
  direction=next===key?-direction:['position','name'].includes(next)?1:-1;
  key=next;
  sort();
 };
 slider.oninput=benchmark.onchange=update;
 for(const button of steps)button.onclick=()=>{slider.value=+slider.value+Number(button.dataset.step);update()};
 reset.onclick=()=>{slider.value=slider.max;update()};
 sort();
}
