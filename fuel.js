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
 else if(lap==null)label='Finiş · '+d.lapsCompleted+' tur';
 else label=lap+'. tur sonu';
 return {start,end,used,label};
}

const reading=pair=>pair?`<b>${kg(pair[0])}</b><span class="fuel-margin ${pair[1]<0?'short':pair[1]>0?'spare':''}">${margin(pair[1])}</span>`:'<span class="fuel-na">Veri yok</span>';

export function fuelView(event,{resultDriver,currentTeam,esc}){
 const total=event.telemetry.totalLaps;
 return `<section class="race-report fuel-report">
  <div class="fuel-title"><h2>Yakıt takibi</h2>
   <label>Sırala <select aria-label="Yakıt tablosunu sırala"><option value="position">Yarış sonucu</option><option value="start">Başlangıç yakıtı ↓</option><option value="end">Kalan yakıt ↓</option><option value="margin">Tur farkı ↓</option><option value="used">Tüketim ↓</option></select></label></div>
  <p class="note">Oyunun yakıt tahmini <b>+1,00 tur</b> ise finiş için gerekenden bir tur fazla yakıt var. <b>−1,00 tur</b> ise mevcut tüketimle bir tur eksik kalır.</p>
  <div class="fuel-scrub">
   <output for="fuel-lap">Yarış sonu</output>
   <button type="button" data-step="-1" aria-label="Önceki tur">−</button>
   <input id="fuel-lap" type="range" aria-label="Tur seç" min="1" max="${total+1}" value="${total+1}">
   <button type="button" data-step="1" aria-label="Sonraki tur">+</button>
   <button type="button" class="fuel-reset">Yarış sonu</button>
  </div>
  <div class="fuel-head"><span>Pilot</span><span>Başlangıç</span><span>Kalan yakıt</span><span>Tüketim</span></div>
  <ol class="fuel-list">${field(event).map(d=>`<li style="--fuel-team:${currentTeam(d.team).color}">
   <div class="fuel-driver"><b>${d.status==='FIN'?'P'+d.position:esc(d.status)}</b>${resultDriver(d.name,false,d.team)}</div>
   <div class="fuel-start">${reading(fuelData[event.id][d.pilotId]?.[0])}</div>
   <div class="fuel-end"></div>
   <div class="fuel-use"><b></b><div><i></i></div></div>
   <small></small></li>`).join('')}</ol>
  <p class="note">Başlangıç değeri start anındaki ilk ölçümdür. Tüketim, başlangıçtan seçtiğin ana kadar kullanılan yakıttır. Çubuk depoya başlangıçta konan yakıtın ne kadarının kullanıldığını gösterir. DNF için son aktif ölçüm kullanılır. Eksik kayıtlarda tahmin yapılmaz.</p>
 </section>`;
}

export function mountFuel(root,event){
 if(!root)return;
 const slider=root.querySelector('input'),order=root.querySelector('select'),list=root.querySelector('ol');
 const output=root.querySelector('output'),reset=root.querySelector('.fuel-reset');
 const steps=root.querySelectorAll('[data-step]');
 const drivers=field(event);
 const rows=Array.from(list.children,(node,i)=>({node,driver:drivers[i],i}));
 function update(){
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
   node.querySelector('.fuel-use b').textContent=used==null?'—':kg(used);
   node.querySelector('.fuel-use i').style.width=used==null?'0%':Math.min(100,100*used/start[0])+'%';
   row.value=({position:-row.i,start:start?.[0],end:end?.[0],margin:end?.[1],used})[order.value]??-Infinity;
  }
  rows.sort((a,b)=>b.value-a.value||a.i-b.i);
  rows.forEach(({node},i)=>{if(list.children[i]!==node)list.insertBefore(node,list.children[i])});
 }
 slider.oninput=order.onchange=update;
 for(const button of steps)button.onclick=()=>{slider.value=+slider.value+Number(button.dataset.step);update()};
 reset.onclick=()=>{slider.value=slider.max;update()};
 update();
}
