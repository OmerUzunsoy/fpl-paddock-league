import {weights,skills} from './driver-ratings.js';
const short=['Hız','Yarış','İstikrar','Lastik','Sıralama','Disiplin','Start','ERS'];
const level=n=>['Efsane','Elit','Şampiyonluk adayı','Çok iyi','Güçlü','Orta','Gelişmekte','Başlangıç'][[95,90,85,80,75,70,65,0].findIndex(x=>n>=x)];
const criteria=['Ortak turlardaki tempo','Finiş ve ilk turdan sonra kazanılan sıralar','Ardışık tur sürelerinin yakınlığı','Benzer lastiklerde aşınma','Sıra ve bölüm liderine fark','Ceza ve pist sınırı uyarıları','İlk turda kazanılan sıralar','Yakın tempoda enerji tüketimi'];
const help=[
 'Aynı turlarda rakiplerinden ne kadar hızlıydın?',
 'Yarışı nerede bitirdin, ilk turdan sonra kaç sıra kazandın?',
 'Art arda attığın turların süreleri ne kadar yakındı?',
 'Aynı hamur ve benzer yaştaki lastiklerin rakiplerine göre ne kadar aşındı?',
 'Kaçıncı oldun, kendi bölümünün en hızlı turuna ne kadar yaklaştın?',
 'Kaç saniye ceza ve kaç pist sınırı uyarısı aldın?',
 'İlk turda kaç sıra kazandın veya kaybettin?',
 'Sana yakın tur süreleri yapan pilotlara göre ne kadar enerji kullandın?'
];
const signed=v=>v>0?'+'+v:v<0?'−'+Math.abs(v):'0';
const roundDelta=v=>'<b class="overall-diff '+(v>0?'positive':v<0?'negative':'even')+'">'+signed(v)+'</b>';

export const ratingGuide=`<details class="insight-help ovr-method"><summary>Reytingi nasıl değerlendiriyoruz?</summary>
<p>Her özellik 65’ten başlar. Son üç ölçüm daha etkilidir. Veri eksikse eski puan korunur.</p>
<div class="ovr-guide">${skills.map((s,i)=>`<div><b>${s} · %${weights[i]}</b><small>${criteria[i]}</small></div>`).join('')}</div>
<details><summary>Hesaplama kuralları</summary>
<p>Form son üç etaptaki net değişimdir. Güven 2 yarıştan önce sınırlı, 2–4 yarışta orta, 5 yarıştan itibaren yüksektir.</p>
<p>Başlangıç puanı üç ölçüm sayılır. Her özellikte son üç ölçüm tam, eskiler yarım ağırlıktadır. Sprint ve sprint sıralaması ayrı ayrı %30 sayılır. Kısa sürüşlerde ölçümün etkisi azalır.</p>
<p>Yarış becerisinde güçlü rakipleri geride bırakmak en fazla 3 etap puanı getirir. Aynı takımda ikinci ortak finişten itibaren önde bitiren 2 puan alır, arkada bitiren 2 puan kaybeder. DNF için finiş puanı verilmez, geçerli sürüş verileri korunur.</p>
<p>ERS için en az iki sıralama bölümünde, tur süresi %1,5 içinde kalan en az iki rakip gerekir. Tempo farkını hesaba katarız. Rakiplerle aynı tüketim 80 etap puanı getirir. Bu değer sıralama turu verimliliğini gösterir.</p>
<p>Özellikler tam sayıya yuvarlanır. Her birini yukarıdaki yüzdesiyle çarpıp toplarız. En yakın tam sayı genel reytingdir. Haftalık Power Ranking ve lig puanı ayrı hesaplanır.</p></details></details>`;

export function ratingViews(ui){
 const {nameOf,esc,teamLogo,currentTeam,portrait,ratings}=ui;
 function card(p){
  const rating=ratings.get(p.id);
  if(!rating)return '';
  const t=currentTeam(p.team);
  const h=rating.history.at(-1);
  function metric(i,value,label){
   const overall=i===-1;
   const name=overall?'Genel reyting':skills[i];
   const old=overall?h?.previous:h?.before[i];
   const diff=value-(old??value);
   const desc=overall?'Sekiz özelliğin ağırlıklı ortalaması.':help[i]+' Ağırlığı %'+weights[i];
   const data=overall?h:rating.history.findLast(e=>e.marks[i].weight);
   const note=!data?'İlk ölçüm bekleniyor':data.gp+' GP · '+(data===h&&diff?old+' → '+value+' ('+signed(diff)+')':data===h?'Değişmedi':'Son ölçüm');
   const arrow=diff?`<i aria-hidden="true" class="ovr-arrow ${diff>0?'up':'down'}"><svg viewBox="0 0 16 18"><path d="M8 1 15 9H10V17H6V9H1Z"/></svg>${signed(diff)}</i>`:'';
   return `<button type="button" class="ovr-metric" aria-label="${esc(name+' '+value+'. '+desc+'. '+note)}" data-label="${name}" data-description="${esc(desc)}" data-note="${esc(note)}"><b>${value}${arrow}</b><small>${label}</small></button>`;
  }
  const metal=rating.current>=75?'gold':rating.current>=65?'silver':'bronze';
  return `<div class="ovr-card ${metal}" style="--team:${t.color}">
   <div class="ovr-inlay">
    <div class="ovr-photo">
     <div>${metric(-1,rating.current,'OVR')}${teamLogo(t)}</div>
     <em>${p.raceNumber!=null?'#'+esc(p.raceNumber):'FPL'}</em>
     ${portrait(p,'ovr-face')}
    </div>
    <div class="ovr-name"><strong>${esc(nameOf(p.name))}</strong><small>${esc(t.name)}</small></div>
    <div class="ovr-attributes">${rating.attributes.map((n,i)=>metric(i,n,short[i])).join('')}</div>
    <div class="ovr-series">${level(rating.current)}</div>
   </div>
  </div>`;
 }
 function collection(ordered,lastRound){
  return '<div class="ovr-set">'+ordered.map(({p},i)=>{
   const h=ratings.get(p.id)?.history.at(-1);
   return `<article><a class="ovr-rank" aria-label="${esc(nameOf(p.name))} · Pilot reytingi" href="#pilot/${p.id}/reyting/2"><b>${i+1}. sıra</b>${h?.round===lastRound?'<span>'+esc(h.gp)+' '+roundDelta(h.delta)+'</span>':'<span>Son etapta ölçüm yok</span>'}</a>${card(p)}</article>`;
  }).join('')+'</div>';
 }

 const decimal=n=>n.toFixed(2).replace('.',',');
 const total=a=>a.reduce((sum,v,i)=>sum+weights[i]*v,0)/100;
 function report(h){
  const rows=h.marks.flatMap((m,i)=>m.weight?[{i,m,d:h.attributes[i]-h.before[i]}]:[])
   .sort((a,b)=>Math.abs(b.d*weights[b.i])-Math.abs(a.d*weights[a.i]));
  const picks=rows.slice(0,2);
  const other=rows.find(x=>x.d*rows[0].d<0);
  if(other)picks[1]=other;
  const lead=rows.find(x=>x.d*h.delta>0);
  const headline=lead?skills[lead.i]+(h.delta>0?' en büyük katkıyı sağladı.':' en çok puan kaybettiren özellik oldu.'):'';
  const together=picks.length===2&&picks.every(x=>x.d*h.delta>0)&&rows.length===2;
  const why=together?picks.map((x,j)=>j===0||x.i===7?skills[x.i]:skills[x.i].toLocaleLowerCase('tr-TR')).join(' ve ')+(h.delta>0?' puanları yükseldi.':' puanları düştü.'):headline;
  const reason=!rows[0].d?'Ölçülen özellikler aynı puanda kaldı.':
   !h.delta?`Toplam ${decimal(total(h.attributes))} oldu. Yuvarlayınca yine ${h.current}.`:'';
  const row=({i,m,d},full)=>`<div class="ovr-factor"><div><b>${skills[i]}</b><small>${esc(m.note)}</small></div>
   <div>${full?`<small>Etap ${decimal(m.value)} · ×${+m.weight.toFixed(2)}</small>${h.before[i]} → ${h.attributes[i]}<small>${d>0?'+':''}${decimal(d*weights[i]/100)} OVR</small>`:`<b class="ovr-shift">${h.before[i]} → ${h.attributes[i]}</b>`}</div></div>`;
  return `<div class="ovr-report">${why?'<p>'+why+'</p>':''}${picks.map(x=>row(x,false)).join('')}
   ${reason?'<p>'+reason+'</p>':''}${h.status==='DNF'?'<p>Yarış dışı kaldı. Finiş sonucu puanlanmadı.</p>':''}
   <details class="ovr-math"><summary>Hesaplama detayları · ${rows.length} özellik</summary>
    ${rows.map(x=>row(x,true)).join('')}
    <p>Ağırlıklı toplam <b>${decimal(total(h.before))} → ${decimal(total(h.attributes))}</b></p>
   </details></div>`;
 }
 function profile(p,graph,duelLink){
  const r=ratings.get(p.id);
  if(!r)return '';
  const h=r.history.at(-1);
  const races=r.history.filter(e=>e.raced).length;
  const recent=r.history.slice(-3);
  const trend=h?h.current-recent[0].previous:0;
  const form=recent.length<2?'İlk ölçümler':trend>0?'Yükselişte':trend<0?'Düşüşte':'Sabit';
  const confidence=races>=5?'Yüksek':races>=2?'Orta':'Sınırlı';
  const tested=skills.flatMap((_,i)=>r.history.some(e=>e.marks[i].weight)?[i]:[]).sort((a,b)=>r.attributes[b]-r.attributes[a]);
  const weak=tested.at(-1);
  const tied=index=>tested.filter(i=>r.attributes[i]===r.attributes[index]).map(i=>skills[i]).join(' · ');
  const mood=recent.length<2?'🌱':trend>0?'📈':trend<0?'📉':'➖';
  const latest=h&&!h.raced&&h.marks[4].weight&&!h.marks[1].weight?' · Sıralama':'';
  return `<div id="profil-reyting" class="ovr-panel"><div class="ovr-title"><h2>Pilot reytingi</h2><a href="#pilotlar/2/kartlar">Tüm pilot kartları ↗</a></div>
  <div class="ovr-profile"><div class="ovr-showcase" style="--team:${currentTeam(p.team).color}">${card(p)}</div>
  <div class="ovr-details">
   ${h?`<div class="ovr-caption">Son değerlendirme · ${esc(h.gp)} GP${latest}</div>
   <h3>${h.previous} → ${h.current} OVR ${roundDelta(h.delta)}</h3>
   ${report(h)}
   <div class="ovr-summary"><div><small>Form · Son ${recent.length} etap</small><b>${mood} ${form}</b></div><div><small>Güven · ${races} yarış</small><b class="ovr-trust ${races>=5?'high':races>=2?'medium':'low'}">${confidence}</b></div></div>
   ${tested.length>1&&r.attributes[tested[0]]>r.attributes[weak]?`<div class="ovr-summary strengths"><div><small>💪 Güçlü yön</small><b>${tied(tested[0])}</b></div><div><small>🎯 Zayıf yön</small><b>${tied(weak)}</b></div></div>`:''}`:'<p>İlk ölçüm bekleniyor. Başlangıç reytingi 65.</p>'}
   <a class="pit-link" href="${duelLink(p)}">Pilotu karşılaştır ↗</a>
  </div></div>
  ${h?`<div class="ovr-events"><h3>Reyting geçmişi</h3>
   ${r.history.slice(0,-1).reverse().map(e=>`<details><summary>${esc(e.gp)} GP <span>${e.previous} → ${e.current} OVR ${roundDelta(e.delta)}</span></summary>${report(e)}</details>`).join('')}
   <details><summary>Gelişim grafiği</summary><div class="insight-dark">${graph}</div></details></div>`:''}
  ${ratingGuide}</div>`;
 }
 return {collection,profile};
}

// Render outside the clipped card so help stays readable on narrow screens.
if(typeof document!=='undefined'){
 const tip=document.createElement('div');
 tip.className='ovr-help';tip.setAttribute('aria-hidden','true');
 let active,pinned=false;
 function close(){
  tip.remove();active=null;pinned=false;
 }
 function show(button,pin=false){
  if(!button)return;
  active=button;pinned=pin;
  const {label,description,note}=button.dataset;
  tip.replaceChildren();
  for(const [tag,text] of [['b',label],['span',description],['small',note]]){
   const el=document.createElement(tag);el.textContent=text;tip.append(el);
  }
  document.body.append(tip);
  const box=button.getBoundingClientRect();
  const x=box.left+(box.width-tip.offsetWidth)/2;
  tip.style.left=Math.max(8,Math.min(x,document.documentElement.clientWidth-tip.offsetWidth-8))+'px';
  tip.style.top=(box.top>tip.offsetHeight+12?box.top-tip.offsetHeight-8:box.bottom+8)+'px';
 }
 const metric=e=>e.target.closest?.('.ovr-metric');
 document.addEventListener('pointerover',e=>{
  const b=metric(e);
  if(e.pointerType==='mouse'&&b&&active!==b)show(b);
 });
 document.addEventListener('pointerout',e=>{
  if(!pinned&&active===metric(e)&&active&&!active.contains(e.relatedTarget))close();
 });
 document.addEventListener('focusin',e=>{
  const b=metric(e);
  if(b?.matches(':focus-visible'))show(b);
 });
 document.addEventListener('focusout',e=>{if(active===metric(e))close()});
 document.addEventListener('click',e=>{
  const b=metric(e);
  if(!b||(active===b&&pinned))close();else show(b,true);
 });
 document.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
 for(const event of ['scroll','resize','hashchange'])window.addEventListener(event,()=>{if(active)close()},{capture:true,passive:true});
}
