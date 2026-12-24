import {ghostClock,elapsed} from './ghost.js';
import {traceColors} from './lap-analysis.js';
const phase=file=>file.match(/-(s?q[123]?)\.json$/i)?.[1].toUpperCase()||'Yarış';
const controls=[['duo','İkili'],['a','Takip A'],['b','Takip B'],['cabin','Araç içi A'],['tv','TV'],['free','Serbest'],['wide','Kuş bakışı']];
const mm=v=>Math.round(v).toLocaleString('tr-TR')+' m';
export function replayPage(event){
 return event.traces?`<section class="replay" aria-label="3D Hayalet Tur"><h1>3D Hayalet Tur</h1><p role="status">Pist yükleniyor…</p></section>`:'<a href="#sonuclar">Yarış sonuçları</a>';
}
export function mountReplay(root,event,session,selection,{esc,nameOf,events,pilotByName}){
 if(!root)return;
 const file=event.traces.find(f=>phase(f)===session)||event.traces[0];
 const version='?v='+document.querySelector('meta[name=fpl-release]').content;
 const get=s=>root.querySelector(s),all=s=>[...root.querySelectorAll(s)];
 const back='#sonuclar/'+event.id+'/analiz/'+phase(file);
 const controller=new AbortController();
 let stage,frame=0,disposed=false,ms=0,then=0;
 function stop(){
  cancelAnimationFrame(frame);frame=0;
  if(get('[data-start]'))get('[data-start]').textContent='▶ Oynat';
 }
 const data=async path=>{
  const response=await fetch(path+version,{signal:controller.signal});
  if(!response.ok)throw Error('Veri yok');
  return response.json();
 };
 async function load(){
  const [view,run,coords]=await Promise.all([import('./circuit-view.js'+version),data(file),event.coordinates?data(event.coordinates[phase(file)]):event.id==='japonya'?data(phase(file)==='Yarış'?'suzuka-race-xyz.json':'suzuka-xyz.json'):null]);
  await document.fonts.load('800 40px "Exo 2"').catch(()=>{});
  if(disposed)return;
  const xyz=(event.coordinates||run.label==='Yarış')?coords:coords?.[run.label.slice(1)];
  const id=d=>event.results.find(r=>r.name===d.name&&r.pilotId)?.pilotId;
  const drivers=run.drivers,last=run.map.length-1;
  let pick=(selection||'').split('-').map(Number);
  if(pick.length!==2||pick[0]===pick[1]||pick.some(i=>!Number.isInteger(i)||!drivers[i]))pick=[0,1];
  const xs=run.map.map(p=>p[0]),ys=run.map.map(p=>p[1]);
  const minX=Math.min(...xs),minY=Math.min(...ys),w=Math.max(...xs)-minX,h=Math.max(...ys)-minY;
  const badge=n=>n?'B':'A';
  const options=drivers.map((d,i)=>`<option value="${i}">${esc(nameOf(d.name))}</option>`).join('');
  root.innerHTML=`<div class="g-heading"><div><a href="${back}">← Hızlı tur analizi</a><h1>3D Hayalet Tur <small>BETA</small></h1></div>
   <div class="g-pickers"><select aria-label="Pist" data-track>${events.filter(e=>e.traces).map(e=>`<option value="${e.id}" ${event===e?'selected':''}>${esc(e.circuit)}</option>`).join('')}</select>
   <select aria-label="Oturum" data-phase>${event.traces.map(f=>`<option ${f===file?'selected':''}>${phase(f)}</option>`).join('')}</select></div></div>
   <section class="g-panel">
    <div class="g-cameras">${controls.map(([k,l])=>`<button data-camera="${k}" aria-pressed="${k==='duo'}">${l}</button>`).join('')}
    <button data-expand aria-label="Tam ekran" title="Tam ekran">⛶</button></div>
    <div class="g-stage">
     <p class="g-build" role="status">Pist kuruluyor…</p><canvas aria-label="Pist ve iki aracın üç boyutlu görünümü"></canvas>
     <div class="g-delta"></div>
     <svg class="g-mini" viewBox="${minX-100} ${minY-100} ${w+200} ${h+200}" aria-label="Pist haritası">
      <polyline points="${run.map.join(' ')}" fill="none" stroke="#bdcde4" stroke-linejoin="round" stroke-width="${w/58}"/>
      <circle r="${w*.049}"/><circle r="${w*.033}"/>
     </svg>
     <div class="g-tag"></div><div class="g-tag"></div>
     ${xyz?'<button class="g-separate" aria-pressed="false" title="Araçları yan yana hizala">Ayrık görünüm</button>':''}
     <div class="g-zoom"><button data-fit hidden title="Pistin tamamını göster" aria-label="Pistin tamamını göster">⌖</button><button data-scale=".8" aria-label="Yaklaş">+</button><button data-scale="1.25" aria-label="Uzaklaş">−</button></div>
     <div class="g-watermark">FPL &nbsp; / &nbsp; ${esc(event.circuit)} &nbsp; · &nbsp; ${run.label}</div>
    </div>
    <div class="g-timing">
     <div class="g-line"><output data-time></output><input type="range" aria-label="Tur süresi" min="0" step="1" value="0"><span data-end></span></div>
     <div class="g-buttons"><button data-reset title="Başa dön" aria-label="Başa dön">↺</button><button data-start>▶ Oynat</button>
      <select aria-label="Oynatma hızı" data-speed>${[.25,.5,1,2,4].map(n=>`<option value="${n}" ${n===1?'selected':''}>${String(n).replace('.',',')}×</option>`).join('')}</select>
      ${[1,2,3].map(n=>`<button data-split="${n}">S${n}</button>`).join('')}</div>
    </div>
    <div class="g-pair">${[0,1].map(n=>`<article><div class="g-name"><b>${badge(n)}</b><select aria-label="Pilot ${badge(n)}">${options}</select><strong></strong></div>
     <div class="g-speed"><b></b><small>km/sa</small><span></span><em></em></div>
     <div class="g-pedals"><span>Gaz</span><i><u></u></i><span>Fren</span><i><u></u></i></div></article>`).join('')}</div>
   </section>
   <p class="note">Kuş bakışında pisti sürükle, tekerlekle veya iki parmakla yakınlaştır. ⌖ ile pistin tamamına dön. Araç içi düğmesine tekrar basınca diğer araca geçersin. Diğer açılarda sürükleyerek kamerayı çevir. Boşlukla duraklat, yön tuşlarıyla birer saniye ilerle veya geri git.</p>
   <p class="note">${xyz?'Pist yüksekliği ve sürüş çizgileri pist telemetrisinden hesaplandı. Ayrık görünüm, zaman farkını koruyarak araçları iki ayrı şeritte gösterir.':'Arşivde yükseklik ve ayrı sürüş çizgileri bulunmuyor. Araçlar ortak pist çizgisinin iki yanında temsili olarak gösterilir.'} Ara konumlar tur ve sektör sürelerinden tahmin edilir. Direksiyon, fren ışığı ve disk ısısı telemetriden hesaplanır. Pist kenarları, çevre ve araç kaplamaları temsilidir. Uzun veri kesintilerinde araç gizlenir.</p>`;
  // Sahne kurulurken sayfa donmadan önce düzen ve yazı görünsün.
  await new Promise(done=>setTimeout(done,40));
  if(disposed)return;
  stage=view.circuit(root,run,xyz,event.id);get('.g-build').remove();
  const cards=all('.g-pair article'),tags=all('.g-tag'),dots=all('.g-mini circle'),slider=get('input');
  let pair,clocks,duration,colors;
  function render(){
   const pos=clocks.map(c=>c.index(ms));
   stage.render(pos);slider.value=ms;get('[data-time]').textContent=elapsed(ms);
   const end=pos.includes(null)?null:Math.min(last,Math.round(Math.max(...pos)));
   const times=clocks.map(c=>c.times[end]);
   const delta=times.includes(null)||end==null?null:times[1]-times[0],lead=delta>0?0:1;
   get('.g-delta').textContent=delta==null?'Ölçüm yok':delta===0?'Eşit':badge(lead)+' · '+(Math.abs(delta)/1000).toFixed(3).replace('.',',')+' sn önde';
   get('.g-delta').style.borderColor=delta?colors[lead]:'#eee';
   pair.forEach((d,n)=>{
    const card=cards[n],i=pos[n]==null?null:Math.round(pos[n]);
    const sample=d.series[i],done=ms>=d.ms;
    dots[n].style.display=i==null?'none':'';
    if(i!=null){
     dots[n].setAttribute('cx',run.map[i][0]);dots[n].setAttribute('cy',run.map[i][1]);
    }
    card.querySelector('.g-speed b').textContent=done?'—':sample?.[1]??'—';
    card.querySelector('.g-speed span').textContent=done?'Finiş':i==null?'Veri yok':mm(Math.min(pos[n]*run.step,run.length));
    card.querySelector('em').textContent=done?'':sample?.[4]?'V'+sample[4]:'—';
    card.querySelectorAll('u').forEach((u,j)=>u.style.width=(done?0:sample?.[2+j]??0)+'%');
   });
  }
  let separate=false;
  function setModels(){stage.select(pair.map((d,n)=>({id:id(d),color:colors[n],team:d.team,series:d.series,number:String(pilotByName(d.name)?.raceNumber??'')})),separate);render()}
  if(xyz)get('.g-separate').onclick=e=>{
   separate=!separate;e.currentTarget.setAttribute('aria-pressed',separate);
   e.currentTarget.textContent=separate?'Sürüş çizgilerine dön':'Ayrık görünüm';setModels();
  };
  function reset(){
   stop();ms=0;pair=pick.map(i=>drivers[i]);colors=traceColors(pair);
   clocks=pair.map(d=>ghostClock(d,last));duration=Math.max(...pair.map(d=>d.ms));
   slider.max=duration;get('[data-end]').textContent=elapsed(duration);
   pair.forEach((d,n)=>{
    const card=cards[n];
    card.querySelector('select').value=pick[n];card.style.setProperty('--tint',colors[n]);
    card.querySelector('strong').textContent=elapsed(d.ms);
    tags[n].textContent=badge(n)+' · '+nameOf(d.name).split(' ').at(-1);
    tags[n].style.borderColor=colors[n];dots[n].setAttribute('fill',colors[n]);
   });
   setModels();
  }
  function tick(now){
   ms=Math.min(duration,ms+(now-then)*Number(get('[data-speed]').value));then=now;
   render();if(ms>=duration)stop();else frame=requestAnimationFrame(tick);
  }
  function toggle(){
   if(frame)return stop();
   if(ms>=duration)ms=0;
   then=performance.now();frame=requestAnimationFrame(tick);get('[data-start]').textContent='Ⅱ Duraklat';
  }
  const seek=t=>{stop();ms=Math.max(0,Math.min(t,duration));render()};
  get('[data-track]').onchange=e=>location.hash='hayalet/'+e.target.value;
  get('[data-phase]').onchange=e=>location.hash='hayalet/'+event.id+'/'+e.target.value;
  all('.g-name select').forEach((el,n)=>el.onchange=()=>{
   const v=+el.value;
   if(v===pick[1-n])pick[1-n]=pick[n];
   pick[n]=v;reset();
   history.replaceState(null,'','#hayalet/'+event.id+'/'+phase(file)+'/'+pick.join('-'));
  });
  slider.oninput=()=>seek(+slider.value);
  get('[data-start]').onclick=toggle;get('[data-reset]').onclick=()=>seek(0);
  all('[data-camera]').forEach(b=>b.onclick=()=>stage.choose(b.dataset.camera));
  get('[data-fit]').onclick=()=>stage.choose('wide');
  all('[data-scale]').forEach(b=>b.onclick=()=>stage.scale(+b.dataset.scale));
  all('[data-split]').forEach(b=>b.onclick=()=>{
   const s=+b.dataset.split;
   seek(Math.min(...pair.map(d=>d.sector.slice(0,s-1).reduce((a,b)=>a+b,0))));
  });
  const panel=get('.g-panel');
  get('[data-expand]').onclick=async()=>{
   if(document.fullscreenElement)return document.exitFullscreen();
   if(panel.classList.contains('expanded'))return panel.classList.remove('expanded');
   try{await panel.requestFullscreen()}catch{panel.classList.add('expanded')}
  };
  window.addEventListener('keydown',e=>{
   if(e.key==='Escape')panel.classList.remove('expanded');
   if(e.target.matches('select,input,textarea')||e.ctrlKey||e.metaKey||e.altKey)return;
   if(e.code==='Space'){e.preventDefault();if(!e.repeat)toggle()}
   if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();seek(ms+(e.key==='ArrowLeft'?-1000:1000))}
  },{signal:controller.signal});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()},{signal:controller.signal});
  reset();
 }
 load().catch(err=>{
  if(disposed)return;
  console.error(err);
  root.innerHTML=`<h1>3D Hayalet Tur</h1><p role="alert">3D görünüm yüklenemedi. Tarayıcının WebGL desteğini ve bağlantını kontrol et.</p><a href="${back}">Hızlı tur analizine dön</a>`;
 });
 return {dispose(){disposed=true;stop();controller.abort();stage?.dispose()}};
}
