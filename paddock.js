import {newSeason} from './season.js';
import {ratingRows,skills} from './driver-ratings.js';
import {ratingGuide} from './ratings-view.js';
import {forms,awards,passStats,rounds,at,earned,finished,qualified,mean} from './form.js';
import {currentTeam} from './roster.js';
import {traceColors} from './lap-analysis.js';
const fmt=(v,digits=0)=>Number.isFinite(v)?v.toLocaleString('tr-TR',{maximumFractionDigits:digits,minimumFractionDigits:digits}):'—';
function clock(ms){
 if(!Number.isFinite(ms))return '—';
 const total=Math.round(ms);
 return Math.floor(total/60000)+':'+String(Math.floor(total/1000)%60).padStart(2,'0')+'.'+String(total%1000).padStart(3,'0');
}
const axes=['Hız','Yarış','İstikrar','Lastik','Sıralama','Disiplin','Start'];
function radar(series,colors){
 const point=(i,r)=>[180+Math.sin(i*Math.PI*2/axes.length)*r,146-Math.cos(i*Math.PI*2/axes.length)*r];
 const loop=r=>axes.map((_,i)=>point(i,r).join(',')).join(' ');
 return `<svg class="form-radar" viewBox="0 0 360 292" aria-label="Pilot özellikleri, 100 üzerinden" role="img">
 ${[22,44,66,88,110].map(r=>'<polygon points="'+loop(r)+'" stroke="#ffffff38" fill="none"/>').join('')}
 ${axes.map((label,i)=>{const [x,y]=point(i,110),[a,b]=point(i,135);return `<path d="M180 146L${x} ${y}" stroke="#ffffff25"/><text x="${a}" y="${b+4}" fill="white" text-anchor="middle" font-size="13">${label}</text>`}).join('')}
 ${series.map((values,j)=>{
  const xy=values.map((v,i)=>v==null?null:point(i,v*1.1).join(','));
  return '<g style="--line-color:'+colors[j]+'" stroke-width="2.5">'+
   (xy.every(Boolean)?'<polygon data-tone points="'+xy.join(' ')+'" fill-opacity=".14"/>':'')+
   xy.map((p,i)=>p?(!xy.every(Boolean)&&xy[(i+1)%axes.length]?'<path data-tone d="M'+p+'L'+xy[(i+1)%axes.length]+'"/>':'')+'<circle data-tone cx="'+p.split(',')[0]+'" cy="'+p.split(',')[1]+'" r="3" stroke-width="1"/>':'').join('')+'</g>';
 }).join('')}</svg>`;
}
export function trend(labels,series,minimum=0,colors=['#ff524b','#27dcdd']){
 const nums=series.flatMap(s=>s.values);
 const lo=Math.min(minimum,...nums),hi=Math.max(lo+1,...nums);
 const pos=(v,i)=>[8+84*i/Math.max(labels.length-1,1),80-67*(v-lo)/(hi-lo)];
 return `<div class="season-plot" style="min-width:${Math.max(0,labels.length*46)}px"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
 ${[13,35,57,80].map(y=>'<path d="M8 '+y+'H92" stroke="#ffffff20" stroke-width=".55"/>').join('')}
 ${series.map(({values},j)=>'<polyline data-tone fill="none" style="--line-color:'+colors[j]+'" stroke-width="3" vector-effect="non-scaling-stroke" points="'+values.map((v,i)=>pos(v,i).join(',')).join(' ')+'"/>').join('')}</svg>
 ${labels.map((label,i)=>`<span class="plot-tick" style="left:${pos(0,i)[0]}%">${label}</span>`).join('')}
 ${series.map(({name,values},j)=>values.map((v,i)=>{const [x,y]=pos(v,i);return `<span data-tone tabindex="0" class="plot-point line-${j}" style="left:${x}%;top:${y}%;--line-color:${colors[j]}" data-value="${v}" aria-label="${name} · ${labels[i]} · ${v}" title="${name} · ${labels[i]} · ${v}"></span>`}).join('')).join('')}</div>`;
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
 const sorted=drivers.filter(p=>ratings.has(p.id)).sort((a,b)=>nameOf(a.name).localeCompare(nameOf(b.name),'tr'));
 const mate=p=>sorted.find(x=>x.team===p.team&&x.id!==p.id);
 const duelLink=(p,q)=>'#karsilastir/'+p.id+'/'+(q||mate(p)||sorted.find(x=>x!==p)).id;
 const awardMap=new Map(rounds.map(e=>[e.id,awards(e,nameOf)]));
 function passList(e){
  if(!e.passes)return '';
  const rows=e.telemetry.drivers.map(d=>({d,...passStats(e,d.pilotId)})).sort((a,b)=>b.count-a.count);
  return `<section class="pass-list"><h2>Pistteki geçişler</h2>
   <p class="note">Geçişleri tur tur görmek için pilotu seç. Bir pilot aynı sırada başlayıp bitirse bile yarış içinde yaptığı geçişler sayılır.</p>
   ${rows.map(({d,list,count,rivals})=>{
    const p=byId(d.pilotId);
    if(!p)return '';
    return `<details style="--team:${currentTeam(d.team).color}"><summary>
     <strong>${display(p)}</strong><span>${rivals} rakip</span><b>${count} geçiş</b></summary>
     <div>${list.map(([lap,,other])=>'<span><b>Tur '+lap+'</b> '+display(byId(other))+'</span>').join('')||'Kayıtlı geçiş yok.'}</div></details>`;
   }).join('')}</section>`;
 }
 function awardPage(id){
  const e=rounds.find(e=>e.id===id)||rounds.at(-1);
  if(!e)return heading('Yarış ödülleri','Telemetri kaydı bekleniyor.');
  const cards=awardMap.get(e.id).filter(a=>!a.winners.length||a.winners.some(w=>byId(w.id))).map(({label,winners},i)=>`<article><h2><i>0${i+1}</i> ${label}</h2>${winners.map(w=>{
   const p=byId(w.id);if(!p)return '';
   const t=currentTeam(e.telemetry.drivers.find(d=>d.pilotId===w.id)?.team??p.team),other=byId(w.rival);
   const duel=other&&ratings.has(p.id)&&ratings.has(other.id)?`<a class="award-duel" href="${duelLink(p,other)}/${e.id}">İki pilotu karşılaştır ↗</a>`:'';
   return `<a class="award-winner" href="#pilot/${p.id}" style="--team:${t.color}"><div><small>${esc(t.name)} · #${p.raceNumber}</small><h3>${display(p)}</h3><strong>${esc(w.detail)}</strong></div>${portrait(p,'award-photo')}</a>
    <div class="award-reason"><p>${esc(w.reason)}</p>${duel}</div>`;
  }).join('')||'<p>Yeterli ölçüm yok</p>'}</article>`).join('');
  return heading(e.name+' GP ödülleri','Yarış telemetrisinden otomatik hesaplanır.','2. SEZON · ETAP '+String(e.round).padStart(2,'0'),e)+
   '<div class="insight-tabs">'+rounds.map(r=>'<a href="#oduller/'+r.id+'" '+(r===e?'aria-current="page"':'')+'>'+raceFlag(r)+esc(r.name)+'</a>').join('')+'<a href="#sonuclar/'+e.id+'">Yarış sonucu ↗</a></div>'+
   '<div class="award-grid">'+cards+'</div>'+passList(e)+
   `<details class="insight-help award-help"><summary>Ödülleri nasıl belirliyoruz?</summary>
    ${e.passes?'<p><b>En çok geçiş</b> için ilk tur dahil oyunun bildirdiği pozisyon değişimlerini kontrol ediyoruz. Geçen pilot en az iki saniye önde kalmalı. Pit, güvenlik aracı, yarış dışı kalma ve yapay zekânın yaptığı geçişler sayılmaz. Eşitlikte ödül paylaşılır.</p>':''}
    <p><b>Start ve sıra kazancı</b> için ilk tur sonundaki ve finişteki sıraları pilotun gerçek start sırasıyla karşılaştırıyoruz. Sıra kazanmak her zaman pistte geçiş yapmak anlamına gelmez.</p>
    <p><b>Savunma</b> için ikinci turdan itibaren aynı rakibin en fazla bir saniye geride kaldığı en uzun kesintisiz süreyi ölçüyoruz. İki araç aynı turda olmalı. Pit ve güvenlik aracı bölümlerini saymıyoruz. Telemetri yakın takibi gösterir, atak sayısını göstermez.</p>
    <p><b>Lastik yönetimi</b> için aynı hamurdaki lastikleri yaşlarına göre beşer turluk gruplara ayırıyoruz. Her turdaki aşınma artışını en az iki rakibin o gruptaki tipik artışıyla karşılaştırıp oranların ortalamasını alıyoruz. En az altı ölçüm gerekiyor. Yüzde, aşınma hızındaki farkı gösteriyor.</p>
    <p><b>İstikrar</b> için art arda atılan geçerli turların süre farklarını küçükten büyüğe dizip ortadaki değeri alıyoruz. En az beş tur çifti gerekiyor. İlk tur, pit ve güvenlik aracı turları istikrar ve lastik hesabına girmiyor.</p>
    <p><b>Temiz sürüş</b> için oyun cezasının her saniyesi 1,6 puan, her pist sınırı uyarısı 2 puan götürüyor. Kaybı yarış mesafesine oranlıyoruz. Yalnızca finiş görenleri değerlendiriyoruz.</p>
    <p>Lastik yönetimi, istikrar ve temiz sürüş ödülleri için yarışın en az yarısını tamamlamak gerekiyor. Eşitlikte ödül paylaşılır.</p>
   </details>`;
 }
 const comparisonRounds=newSeason.races.filter(e=>e.results.length);
 function compare(a,b,stage){
  const left=sorted.find(p=>p.id===a)||byId('p1')||sorted[0], right=b!==left.id&&sorted.find(p=>p.id===b)||mate(left)||sorted.find(x=>x!==left);
  const pair=[left,right],event=comparisonRounds.find(e=>e.id===stage),events=event?[event]:comparisonRounds;
  const races=events.filter(e=>forms.has(e.id));
  const colors=traceColors(pair);
  const opts=(p,other)=>sorted.map(d=>'<option value="'+d.id+'" '+(p===d?'selected':other===d?'disabled':'')+'>'+display(d)+'</option>').join('');
  const hero=pair.map((p,i)=>{
   const t=currentTeam(p.team);
   return `<div class="duel-pilot" style="--team:${t.color};--line-color:${colors[i]}">
    ${portrait(p,'duel-photo')}<div><small>${teamLogo(t)} ${esc(t.name)}</small><a href="#pilot/${p.id}">${display(p)}</a><strong>#${p.raceNumber} · ${ratings.get(p.id)?.current??'—'} OVR</strong></div></div>`;
  });
  const data=pair.map(p=>races.flatMap(e=>forms.get(e.id).filter(r=>r.d.pilotId===p.id)));
  const profiles=pair.map(p=>{
   const card=ratings.get(p.id);
   if(!event)return card.attributes;
   return card.history.find(h=>h.id===event.id)?.marks.map(m=>m.value)??skills.map(()=>null);
  });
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
  const shared=races.map(e=>{
   const [a,b]=pair.map(p=>ratingRows.get(e.id).find(r=>r.d.pilotId===p.id));
   const common=a&&b?[...a.timed.keys()].filter(n=>b.timed.has(n)):[];
   const times=[a,b].map(r=>common.length?Math.round(mean(common.map(n=>r.timed.get(n)))):null);
   const line=row(raceFlag(e)+e.name+' · '+common.length+' ortak tur',times,clock,true);
   if(!common.length)return line;
   const gap=Math.abs(times[0]-times[1]);
   const faster=times[0]<times[1]?0:1;
   const summary=gap?'<b>'+display(pair[faster])+'</b> tur başına <b>'+(gap/1000).toFixed(3)+' saniye</b> daha hızlı.':'İki pilotun ortalama tur süresi eşit.';
   return '<div class="duel-pace">'+line+'<div class="duel-gap">'+summary+'</div></div>';
  }).join('');
  const measured=races.filter(e=>e.passes);
  const passes=measured.length?row('Pistte geçiş'+(event?'':' · '+measured.map(e=>esc(e.name)).join(', ')),pair.map(p=>{
   const entries=measured.map(e=>passStats(e,p.id)).filter(Boolean);
   return entries.length?entries.reduce((n,s)=>n+s.count,0):null;
  })):'';
  const scored=pair.map(p=>events.reduce((sum,e)=>sum+earned(e,p),0));
  const metrics=skills.map((label,i)=>row(label,profiles.map(p=>p[i]==null?null:Math.round(p[i])))).join('');
  return heading('Pilot karşılaştırması','İki pilot seç veya takım içindeki mücadeleye bak.')+
   `<div class="duel-controls"><label>Birinci pilot<select id="duel-a">${opts(left,right)}</select></label>
   <a href="${duelLink(right,left)}${event?'/'+event.id:''}" aria-label="Pilotların yerini değiştir">⇄</a>
   <label>İkinci pilot<select id="duel-b">${opts(right,left)}</select></label>
   <label>Kapsam<select id="duel-event"><option value="">Sezon geneli</option>${comparisonRounds.map(e=>'<option value="'+e.id+'" '+(event===e?'selected':'')+'>'+e.name+' GP</option>').join('')}</select></label></div>
   <div class="duel-hero">${hero.join('<b>VS</b>')}</div>
   <div class="insight-tabs">${mate(left)?'<a href="'+duelLink(left,mate(left))+(event?'/'+event.id:'')+'">Takım arkadaşıyla karşılaştır ↗</a>':''}<a href="#pilotlar/2/reyting">Reyting tablosu ↗</a></div>
   <div class="insight-columns"><section><h2>Sonuçlar</h2>${row('Puan',scored)}${stats}${head}
   ${passes}
   ${row('Net sıra değişimi',data.map(rr=>rr.some(r=>r.gain!=null)?rr.reduce((s,r)=>s+(r.gain||0),0):null),v=>(v>0?'+':'')+v)}
   ${row('En yüksek hız',data.map(rr=>rr.length?Math.max(...rr.map(r=>r.d.topSpeedKph)):null),v=>v+' km/sa')}
   ${shared?'<h3>Ortak turlarda ortalama süre</h3>'+shared:'<p class="note">Ortak tur süreleri yarıştan sonra eklenecek.</p>'}
   <p class="note">Düellolar sadece iki pilotun da finiş gördüğü yarışları ve süre kaydettiği sıralamaları sayar. Net sıra, bitirilen yarışlarda starttan finişe değişimdir. Tempo, ortak geçerli turlardan hesaplanır. İlk tur, pit ve güvenlik aracı turları hariçtir.</p></section>
   <section><h2>${event?'Etap notları':'Kart özellikleri'}</h2><div class="insight-dark">${legend(pair.map(display),colors)}${radar(profiles,colors)}</div>${metrics}<p class="note">${event?'Bu etapta ölçülen performans. Çizgi, yeterli ölçüm olmadığını gösterir.':'Sezonun başından itibaren ölçülen yedi özellik genel reytingi belirler.'}</p></section></div>${ratingGuide}`;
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
  const points=[card.baseline,...card.history.map(h=>h.current)];
  const graph=card.history.length?trend(['Başlangıç',...card.history.map(h=>'E'+h.round)],[{name:display(p),values:points}],Math.min(...points)-1):'<p>İlk değerlendirme bekleniyor.</p>';
  if(selected===second)return ui.cardsUI.profile(p,graph,duelLink)+career;
  return career+`<div class="insight-columns profile-form"><section><h3>${selected.label} · Reyting gelişimi</h3>
   <div class="insight-dark">${graph}</div>
   <div class="history-pills">${card.history.map(h=>'<span>'+esc(h.gp)+' <b>'+h.current+'</b></span>').join('')}</div></section></div>`;
 }
 function bind(root){
  const a=root.querySelector('#duel-a'),b=root.querySelector('#duel-b'),stage=root.querySelector('#duel-event');
  if(a)for(const select of [a,b,stage])select.onchange=()=>location.hash='#karsilastir/'+a.value+'/'+b.value+(stage.value?'/'+stage.value:'');
 }
 return {compare,profile,awardPage,bind,duelLink};
}
