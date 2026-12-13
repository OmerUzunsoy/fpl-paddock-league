import {forms,formFor,awards,rounds,at,earned,finished,qualified,skills,mean} from './form.js';
import {currentTeam} from './roster.js';
import {traceColors} from './lap-analysis.js';
const fmt=(v,digits=0)=>Number.isFinite(v)?v.toLocaleString('tr-TR',{maximumFractionDigits:digits,minimumFractionDigits:digits}):'—';
const clock=ms=>ms==null?'—':Math.floor(Math.round(ms)/60000)+':'+((Math.round(ms)%60000)/1000).toFixed(3).padStart(6,'0');
const axes=['Hız','Yarış zekâsı','İstikrar','Lastik','Sıralama','Temiz sürüş'];
const skillHelp=`<details class="insight-help"><summary>Altı özellik nasıl hesaplanıyor?</summary>
<p>Her ölçüt 100 üzerinden hesaplanır. Sezon değeri, o pilot için ölçülebilen etapların ortalamasıdır. Çizgi, yeterli veri olmadığını gösterir. Genel reyting mevcut Power Ranking yöntemiyle güncellenir.</p>
<p><b>Hız</b> en az üç karşılaştırılabilir turdaki tempo yüzdeliğinin yarısına 50 eklenerek bulunur. <b>Yarış zekâsı</b> için bitirenlere 75 taban üzerinden net sıra başına 3, ilk turdaki sıra başına 1,5 puan eklenir veya düşülür. Her oyun cezası saniyesi 0,5 puan götürür. Bu, yarış yönetimi için yaklaşık bir ölçüdür.</p>
<p><b>İstikrar</b> için ardışık geçerli turların ortanca mutlak farkında her 25 ms için 100’den 1 puan düşülür. En az beş çift gerekir. <b>Lastik</b> için aynı yarışta aynı hamur ve beş turluk yaş grubundaki diğer pilotların ortanca aşınması referanstır. Referans 80 puandır. Her %10 daha az aşınma 6 puan ekler. En az iki rakip ve altı örnek gerekir. Pit ve güvenlik aracı turları dışarıda tutulur.</p>
<p><b>Sıralama</b> geçerli derecesi olan pilotlara sıralama sonucuna göre 100 ile 50 arasında puan verir. <b>Temiz sürüş</b> 100’den başlar. Oyun cezası saniyesi başına 1,6 ve pist sınırı uyarısı başına 2 puan düşülür. Kesinti tam yarış mesafesine oranlanır. En az beş tur gerekir. Temas kayıtlarından kusur çıkarılmaz.</p></details>`;
function radar(series,colors){
 const point=(i,r)=>[180+Math.sin(i*Math.PI/3)*r,146-Math.cos(i*Math.PI/3)*r];
 const loop=r=>axes.map((_,i)=>point(i,r).join(',')).join(' ');
 return `<svg class="form-radar" viewBox="0 0 360 292" aria-label="Pilot özellikleri, 100 üzerinden" role="img">
 ${[22,44,66,88,110].map(r=>'<polygon points="'+loop(r)+'" stroke="#ffffff38" fill="none"/>').join('')}
 ${axes.map((label,i)=>{const [x,y]=point(i,110),[a,b]=point(i,135);return `<path d="M180 146L${x} ${y}" stroke="#ffffff25"/><text x="${a}" y="${b+4}" fill="white" text-anchor="middle" font-size="13">${label}</text>`}).join('')}
 ${series.map((values,j)=>{
  const xy=values.map((v,i)=>v==null?null:point(i,v*1.1).join(','));
  return '<g stroke="'+colors[j]+'" stroke-width="2.5" fill="'+colors[j]+'">'+
   (xy.every(Boolean)?'<polygon points="'+xy.join(' ')+'" fill-opacity=".14"/>':'')+
   xy.map((p,i)=>p?(!xy.every(Boolean)&&xy[(i+1)%6]?'<path d="M'+p+'L'+xy[(i+1)%6]+'"/>':'')+'<circle cx="'+p.split(',')[0]+'" cy="'+p.split(',')[1]+'" r="3" stroke="#11121d" stroke-width="1"/>':'').join('')+'</g>';
 }).join('')}</svg>`;
}
export function trend(labels,series,minimum=0,colors=['#ff524b','#27dcdd']){
 const nums=series.flatMap(s=>s.values);
 const lo=Math.min(minimum,...nums),hi=Math.max(lo+1,...nums);
 const pos=(v,i)=>[8+84*i/Math.max(labels.length-1,1),80-67*(v-lo)/(hi-lo)];
 return `<div class="season-plot" style="min-width:${Math.max(0,labels.length*46)}px"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
 ${[13,35,57,80].map(y=>'<path d="M8 '+y+'H92" stroke="#ffffff20" stroke-width=".55"/>').join('')}
 ${series.map(({values},j)=>'<polyline fill="none" stroke="'+colors[j]+'" stroke-width="3" vector-effect="non-scaling-stroke" points="'+values.map((v,i)=>pos(v,i).join(',')).join(' ')+'"/>').join('')}</svg>
 ${labels.map((label,i)=>`<span class="plot-tick" style="left:${pos(0,i)[0]}%">${label}</span>`).join('')}
 ${series.map(({name,values},j)=>values.map((v,i)=>{const [x,y]=pos(v,i);return `<span tabindex="0" class="plot-point line-${j}" style="left:${x}%;top:${y}%;--line-color:${colors[j]}" data-value="${v}" aria-label="${name} · ${labels[i]} · ${v}" title="${name} · ${labels[i]} · ${v}"></span>`}).join('')).join('')}</div>`;
}
function legend(labels,colors){
 return '<div class="insight-key">'+labels.map((n,i)=>'<b style="--line-color:'+colors[i]+'">'+n+'</b>').join('')+'</div>';
}
export const trackIDs='melbourne-2 shanghai-1 suzuka-2 bahrain-1 jeddah-1 miami-1 imola-3 monaco-6 catalunya-6 montreal-6 spielberg-3 silverstone-8 spa-francorchamps-4 hungaroring-3 zandvoort-5 monza-7 baku-1 marina-bay-4 austin-1 mexico-city-3 interlagos-2 las-vegas-1 lusail-1 yas-marina-2'.split(' ');
export function outline(e){
 const round=e.archived?[1,4,3,2,5,6,10,8,16,0,17,11,9,23,13,22][e.round-1]:e.round;
 const file=round===0?'madring-1':trackIDs[round-1];
 return file?'<img class="track-outline" loading="lazy" alt="'+e.circuit+' pist krokisi" src="assets/circuits/'+file+'.svg">':'';
}

export function paddock(ui){
 const {drivers,byName,esc,nameOf,portrait,teamLogo,heading,raceFlag,ratings}=ui;
 const byId=id=>drivers.find(p=>p.id===id);
 const display=p=>esc(nameOf(p.name));
 const sorted=drivers.slice().sort((a,b)=>nameOf(a.name).localeCompare(nameOf(b.name),'tr'));
 const mate=p=>drivers.find(x=>x.team===p.team&&x.id!==p.id);
 const duelLink=(p,q)=>'#karsilastir/'+p.id+'/'+(q||mate(p)||sorted.find(x=>x!==p)).id;
 const awardMap=new Map(rounds.map(e=>[e.id,awards(e,nameOf)]));
 function awardPage(id){
  const e=rounds.find(e=>e.id===id)||rounds.at(-1);
  if(!e)return heading('Yarış ödülleri','Telemetri kaydı bekleniyor.');
  const cards=awardMap.get(e.id).map(({label,winners},i)=>`<article><h2><i>0${i+1}</i> ${label}</h2>${winners.map(w=>{
   const p=byId(w.id);if(!p)return '';
   const t=currentTeam(p.team),other=byId(w.rival);
   const duel=other?`<a class="award-duel" href="${duelLink(p,other)}/${e.id}">İki pilotu karşılaştır ↗</a>`:'';
   return `<a class="award-winner" href="#pilot/${p.id}" style="--team:${t.color}"><div><small>${esc(t.name)} · #${p.raceNumber}</small><h3>${display(p)}</h3><strong>${esc(w.detail)}</strong></div>${portrait(p,'award-photo')}</a>
    <div class="award-reason"><p>${esc(w.reason)}</p>${duel}</div>`;
  }).join('')||'<p>Yeterli ölçüm yok</p>'}</article>`).join('');
  return heading(e.name+' GP ödülleri','Yarış telemetrisinden otomatik hesaplanır.','2. SEZON · ETAP '+String(e.round).padStart(2,'0'),e)+
   '<div class="insight-tabs">'+rounds.map(r=>'<a href="#oduller/'+r.id+'" '+(r===e?'aria-current="page"':'')+'>'+raceFlag(r)+esc(r.name)+'</a>').join('')+'<a href="#sonuclar/'+e.id+'">Yarış sonucu ↗</a></div>'+
   '<div class="award-grid">'+cards+'</div>'+
   `<details class="insight-help award-help"><summary>Ödülleri nasıl belirliyoruz?</summary>
    <p><b>Start ve sıra kazancı</b> için ilk tur sonundaki ve finişteki sıraları pilotun gerçek start sırasıyla karşılaştırıyoruz. Sıra kazanmak her zaman pistte geçiş yapmak anlamına gelmez.</p>
    <p><b>Savunma</b> için ikinci turdan itibaren aynı rakibin en fazla bir saniye geride kaldığı en uzun kesintisiz süreyi ölçüyoruz. İki araç aynı turda olmalı. Pit ve güvenlik aracı bölümlerini saymıyoruz. Telemetri yakın takibi gösterir, atak sayısını göstermez.</p>
    <p><b>Lastik yönetimi</b> için aynı hamurdaki lastikleri yaşlarına göre beşer turluk gruplara ayırıyoruz. Her turdaki aşınma artışını en az iki rakibin o gruptaki tipik artışıyla karşılaştırıp oranların ortalamasını alıyoruz. En az altı ölçüm gerekiyor. Yüzde, aşınma hızındaki farkı gösteriyor.</p>
    <p><b>İstikrar</b> için art arda atılan geçerli turların süre farklarını küçükten büyüğe dizip ortadaki değeri alıyoruz. En az beş tur çifti gerekiyor. İlk tur, pit ve güvenlik aracı turları istikrar ve lastik hesabına girmiyor.</p>
    <p><b>Temiz sürüş</b> için oyun cezasının her saniyesi 1,6 puan, her pist sınırı uyarısı 2 puan götürüyor. Kaybı yarış mesafesine oranlıyoruz. Yalnızca finiş görenleri değerlendiriyoruz.</p>
    <p>Lastik yönetimi, istikrar ve temiz sürüş ödülleri için yarışın en az yarısını tamamlamak gerekiyor. Eşitlikte ödül paylaşılır.</p>
   </details>`;
 }
 function compare(a,b,stage){
  const left=byId(a)||byId('p1')||sorted[0], right=b!==left.id&&byId(b)||mate(left)||sorted.find(x=>x!==left);
  const pair=[left,right],event=rounds.find(e=>e.id===stage),events=event?[event]:rounds;
  const colors=traceColors(pair);
  const opts=(p,other)=>sorted.map(d=>'<option value="'+d.id+'" '+(p===d?'selected':other===d?'disabled':'')+'>'+display(d)+'</option>').join('');
  const hero=pair.map((p,i)=>{
   const t=currentTeam(p.team);
   return `<div class="duel-pilot" style="--team:${t.color};--line-color:${colors[i]}">
    ${portrait(p,'duel-photo')}<div><small>${teamLogo(t)} ${esc(t.name)}</small><a href="#pilot/${p.id}">${display(p)}</a><strong>#${p.raceNumber} · ${ratings.get(p.id)?.current??'—'} OVR</strong></div></div>`;
  });
  const data=pair.map(p=>events.flatMap(e=>forms.get(e.id).filter(r=>r.d.pilotId===p.id)));
  const profiles=pair.map(p=>formFor(p,events));
  const row=(label,values,render=fmt,low=false)=>{
   const [a,b]=values;
   const lead=values.every(Number.isFinite)&&a!==b?Number(low?a>b:a<b):-1;
   const cell=i=>'<strong class="'+(i===lead?'ahead':'')+'">'+(values[i]==null?'—':render(values[i]))+'</strong>';
   return '<div class="duel-row">'+cell(0)+'<span>'+label+'</span>'+cell(1)+'</div>';
  };
  const sessions=(kind,p)=>events.map(e=>at(e,p,kind));
  const stats=['Yarış','Sıralama','Sprint'].map(kind=>{
   const values=pair.map(p=>sessions(kind,p).filter(r=>r?.position===1).length);
   return row(kind==='Sıralama'?'Pole pozisyonu':kind+' galibiyeti',values);
  }).join('');
  const head=['Yarış','Sıralama'].map(kind=>{
   const wins=[0,0];
   for(const e of events){
    const [x,y]=pair.map(p=>at(e,p,kind));
    if(![x,y].every(r=>kind==='Yarış'?r&&finished(r):qualified(r))||x.position===y.position)continue;
    wins[Number(x.position>y.position)]++;
   }
   return row(kind+' düellosu',wins);
  }).join('');
  const shared=events.map(e=>{
   const [a,b]=pair.map(p=>forms.get(e.id).find(r=>r.d.pilotId===p.id));
   const common=a&&b?[...a.timed.keys()].filter(n=>b.timed.has(n)):[];
   return row(raceFlag(e)+e.name+' · '+common.length+' ortak tur',[a,b].map(r=>mean(common.map(n=>r.timed.get(n)))),clock,true);
  }).join('');
  const scored=pair.map(p=>events.reduce((sum,e)=>sum+earned(e,p),0));
  const metrics=skills.map((label,i)=>row(label,profiles.map(p=>p[i]==null?null:Math.round(p[i])))).join('');
  return heading('Pilot karşılaştırması','İki pilot seç veya takım içindeki mücadeleye bak.')+
   `<div class="duel-controls"><label>Birinci pilot<select id="duel-a">${opts(left,right)}</select></label>
   <a href="${duelLink(right,left)}${event?'/'+event.id:''}" aria-label="Pilotların yerini değiştir">⇄</a>
   <label>İkinci pilot<select id="duel-b">${opts(right,left)}</select></label>
   <label>Kapsam<select id="duel-event"><option value="">Sezon geneli</option>${rounds.map(e=>'<option value="'+e.id+'" '+(event===e?'selected':'')+'>'+e.name+' GP</option>').join('')}</select></label></div>
   <div class="duel-hero">${hero.join('<b>VS</b>')}</div>
   <div class="insight-tabs">${mate(left)?'<a href="'+duelLink(left,mate(left))+(event?'/'+event.id:'')+'">Takım arkadaşıyla karşılaştır ↗</a>':''}<a href="#pilotlar/2/reyting">Reyting tablosu ↗</a></div>
   <div class="insight-columns"><section><h2>Sonuçlar</h2>${row('Puan',scored)}${stats}${head}
   ${row('Net sıra değişimi',data.map(rr=>rr.some(r=>r.gain!=null)?rr.reduce((s,r)=>s+(r.gain||0),0):null),v=>(v>0?'+':'')+v)}
   ${row('En yüksek hız',data.map(rr=>rr.length?Math.max(...rr.map(r=>r.d.topSpeedKph)):null),v=>v+' km/sa')}
   <h3>Ortak turlarda ortalama süre</h3>${shared}
   <p class="note">Düellolar sadece iki pilotun da finiş gördüğü yarışları ve süre kaydettiği sıralamaları sayar. Net sıra, bitirilen yarışlarda starttan finişe değişimdir. Tempo, ortak geçerli turlardan hesaplanır. İlk tur, pit ve güvenlik aracı turları hariçtir.</p></section>
   <section><h2>Pilot özellikleri</h2><div class="insight-dark">${legend(pair.map(display),colors)}${radar(profiles,colors)}</div>${metrics}</section></div>${skillHelp}`;
 }

 function profile(p,seasons,key){
  const second=seasons[0],first=seasons[1];
  const selected=key==='1'||(key==='tumu'&&!second.entered)?first:second;
  const card=selected.rating,all=seasons.flatMap(s=>s.results);
  const wins=all.filter(r=>r.session==='Yarış'&&r.position===1).length;
  const podiums=all.filter(r=>r.session==='Yarış'&&r.position>0&&r.position<=3&&finished(r)).length;
  const poles=all.filter(r=>r.session==='Sıralama'&&r.position===1).length;
  const badges=[[Number(p.name===ui.champion||p.archiveName===ui.champion),'Dünya şampiyonluğu'],[wins,'Galibiyet'],[podiums,'Podyum'],[poles,'Pole'],[rounds.filter(e=>e.telemetry.driverOfTheDay===p.name).length,'Günün sürücüsü']];
  const honours=rounds.flatMap(e=>awardMap.get(e.id).filter(a=>a.winners.some(w=>w.id===p.id)).map(a=>'<a href="#oduller/'+e.id+'">'+raceFlag(e)+esc(e.name)+' · '+a.label+'</a>'));
  const career=badges.some(([n])=>n)||honours.length?'<h3 class="insight-sub">Kariyer başarıları</h3><div class="honours">'+badges.filter(([n])=>n).map(([n,label])=>'<span><b>'+n+'</b> '+label+'</span>').join('')+honours.join('')+'</div>':'';
  if(!card||!selected.entered)return career;
  const scores=formFor(p);
  const hasForm=selected===second&&scores.some(Number.isFinite);
  const points=[card.baseline,...card.history.map(h=>h.current)];
  const graph=card.history.length?trend(['Başlangıç',...card.history.map(h=>'E'+h.round)],[{name:display(p),values:points}],Math.min(...points)-1):'<p>İlk değerlendirme bekleniyor.</p>';
  return career+`<div class="insight-columns profile-form"><section><h3>${selected.label} · Reyting gelişimi</h3>
   <div class="insight-dark">${graph}</div>
   <div class="history-pills">${card.history.map(h=>'<span>'+esc(h.gp)+' <b>'+h.current+'</b></span>').join('')}</div>
   ${selected===second?'<a class="pit-link" href="'+duelLink(p)+'">Pilotu karşılaştır ↗</a>':''}</section>
   ${hasForm?'<section><h3>Yarış profili · 100 üzerinden</h3><div class="skill-bars">'+skills.map((label,i)=>'<div><span>'+label+'</span><meter min="0" max="100" value="'+(scores[i]||0)+'" aria-label="'+label+'"></meter><b>'+fmt(scores[i])+'</b></div>').join('')+'</div>'+skillHelp+'</section>':''}</div>`;
 }
 function bind(root){
  const a=root.querySelector('#duel-a'),b=root.querySelector('#duel-b'),stage=root.querySelector('#duel-event');
  if(a)for(const select of [a,b,stage])select.onchange=()=>location.hash='#karsilastir/'+a.value+'/'+b.value+(stage.value?'/'+stage.value:'');
 }
 return {compare,profile,awardPage,bind,duelLink};
}
