import {weights} from './driver-ratings.js';
import {skills} from './form.js';
const short=['Hız','Yarış zekâsı','İstikrar','Lastik','Sıralama','Temiz sürüş'];
const signed=v=>v>0?'+'+v:v<0?'−'+Math.abs(v):'0';
const roundDelta=v=>'<b class="overall-diff '+(v>0?'positive':v<0?'negative':'even')+'">'+signed(v)+'</b>';
export const ratingGuide=`<details class="insight-help ovr-method"><summary>Genel reyting nasıl hesaplanıyor?</summary>
 <p>Altı özellik de 65 ile başlar. Genel reyting (OVR), kartta gördüğün altı sayının aşağıdaki yüzdelerle ağırlıklandırılmış ortalamasıdır. Sonuç en yakın tam sayıya yuvarlanır. 65’in altındaki kartlar bronz, 65–74 arası gümüş, 75–99 arası altındır.</p>
 <ul>
 <li><b>Hız · %25</b> Aynı turdaki rakiplere göre tempo yüzdeliği kullanılır. En az üç ortak tur gerekir. 45 taban puana tempo yüzdeliğinin 0,54 katı eklenir.</li>
 <li><b>Yarış zekâsı · %25</b> Finiş sırası 48–96 puan getirir. Starttan finişe kazanılan veya kaybedilen sıra başına 2,4 puan, ilk turda ise 1,25 puan eklenir veya düşülür. Bu etkiler sırasıyla 16 ve 6 puanla sınırlıdır. Sprintte yalnızca bitiş sırasını kullanırız. DNF için kat edilen mesafeye göre 30–50 puan veririz ve ağırlığı 0,65 alırız. Bu, kazada kusur ataması değildir.</li>
 <li><b>İstikrar · %15</b> En az beş ardışık tur çiftinin süre farklarını sıralayıp ortadaki değeri alırız. Her 25 milisaniye için 100’den bir puan düşeriz.</li>
 <li><b>Lastik yönetimi · %10</b> Aynı hamuru kullanan en az iki rakip ve beşer turluk lastik yaş gruplarıyla kıyaslarız. Tipik aşınma 80 puandır. %10 daha az aşınma 6 puan kazandırır. En az altı ölçüm gerekir.</li>
 <li><b>Sıralama · %15</b> Geçerli derecenin %70’i resmi sıradan, %30’u aynı bölümdeki en hızlı tura farktan gelir. İlk sıra 99, son sıra 49 puandır. En hızlı süreden her %1 uzaklaşma, süre puanını 99’dan 10 puan düşürür. Alt sınırı 39’dur. Karşılaştırılabilir zaman yoksa yalnızca sıra kullanılır.</li>
 <li><b>Temiz sürüş · %10</b> 100’den oyun cezası başına saniyede 1,6 ve pist sınırı uyarısı başına 2 puan düşeriz. Kesintiyi yarış mesafesine oranlarız. En az beş tur gerekir.</li>
 </ul>
 <p><b>Sezon boyunca</b> başlangıçtaki 65 puanı üç tam ölçüm ağırlığıyla koruruz. Örneğin ilk yarışta 97 hız puanı alan pilotun hız özelliği (65 × 3 + 97) / 4 = 73 olur. Her yeni ölçümü toplamın üzerine ekleriz. Sprint ve sprint sıralamasının ağırlığı ayrı ayrı 0,30’dur. Ana oturumların ağırlığı 1’dir.</p>
 <p>Hızda 15 tur, istikrarda 12 çift ve lastikte 12 ölçümden az veri varsa ağırlığı orantılı düşürürüz. Temiz sürüşü tamamlanan mesafe kadar sayarız. İlk tur, pit, güvenlik aracı ve oyun kontrolündeki turlar tempo ve istikrar hesabına girmez. DNS ve eksik veriler ilgili özelliği değiştirmez. Power Ranking, haftanın 10 üzerinden puanıdır. Şampiyona puanı ayrı tutulur.</p>
 </details>`;

export function ratingViews(ui){
 const {nameOf,esc,teamLogo,currentTeam,portrait,ratings}=ui;
 function card(p){
  const rating=ratings.get(p.id);
  if(!rating)return '';
  const t=currentTeam(p.team);
  const metal=rating.current>=75?'gold':rating.current>=65?'silver':'bronze';
  return `<div class="ovr-card ${metal}" style="--team:${t.color}">
   <div class="ovr-inlay">
    <div class="ovr-photo">
     <div><b>${rating.current}</b><small>OVR</small>${teamLogo(t)}</div>
     <em>${p.raceNumber!=null?'#'+esc(p.raceNumber):'FPL'}</em>
     ${portrait(p,'ovr-face')}
    </div>
    <div class="ovr-name"><strong>${esc(nameOf(p.name))}</strong><small>${esc(t.name)}</small></div>
    <div class="ovr-attributes">${rating.attributes.map((n,i)=>`<span><b>${n}</b>${short[i]}</span>`).join('')}</div>
    <div class="ovr-series">FPL <i></i> 2. SEZON</div>
   </div>
  </div>`;
 }
 function collection(ordered,lastRound){
  return '<div class="ovr-set">'+ordered.map(({p},i)=>{
   const h=ratings.get(p.id)?.history.at(-1);
   return `<a href="#pilot/${p.id}/reyting/2"><div class="ovr-rank"><b>${i+1}. sıra</b>${h?.round===lastRound?'<span>'+esc(h.gp)+' '+roundDelta(h.delta)+'</span>':'<span>Son etapta ölçüm yok</span>'}</div>${card(p)}</a>`;
  }).join('')+'</div>';
 }
 const decimal=n=>n.toFixed(2).replace('.',',');
 const impact=(entry,i)=>(entry.attributes[i]-entry.before[i])*weights[i]/100;
 const contribution=n=>(n>0?'+':'')+decimal(n);
 function explain(entry){
  const measured=entry.marks.flatMap((m,i)=>m.weight?[i]:[]);
  const changes=measured.filter(i=>impact(entry,i)).sort((a,b)=>Math.abs(impact(entry,b))-Math.abs(impact(entry,a)));
  const total=values=>values.reduce((s,v,i)=>s+v*weights[i],0)/100;
  const lead=changes[0]??measured[0];
  const reason=changes.length
   ? 'En büyük etki '+skills[lead].toLocaleLowerCase('tr-TR')+' özelliğinden geldi ('+contribution(impact(entry,lead))+' OVR).'
   : 'Yeni ölçümler, yuvarlama sonrası karttaki özellikleri değiştirmedi.';
  const only=measured.length===1&&measured[0]===4?'Bu etapta yalnızca sıralama değerlendirildi. Diğer beş özellik korundu. ':'';
  const rounding=!entry.delta&&changes.length?' Her iki değer de '+entry.current+' puana yuvarlandığı için reyting aynı kaldı.':'';
  return '<div class="ovr-why"><strong>'+esc(entry.gp)+' GP · '+esc(entry.marks[lead].note)+'</strong><p>'+only+reason+' Ağırlıklı toplam <b>'+decimal(total(entry.before))+' → '+decimal(total(entry.attributes))+'</b>.'+rounding+'</p></div>';
 }
 function breakdown(rating){
  return '<div class="ovr-events"><h3>Reyting neden değişti?</h3>'+rating.history.slice().reverse().map((entry,j)=>{
   const rows=entry.marks.map((m,i)=>{
    const diff=entry.attributes[i]-entry.before[i];
    return `<div class="ovr-evidence"><div><b>${skills[i]}</b><small>${esc(m.note||'Ölçüm yok · Önceki değer korundu')}</small></div>
     <div><b>${m.value==null?'—':m.value.toFixed(1).replace('.',',')}</b><small>${m.weight?'× '+m.weight.toLocaleString('tr-TR',{maximumFractionDigits:2}):''}</small></div>
     <div>${entry.before[i]} → <b>${entry.attributes[i]}</b> ${roundDelta(diff)}<small>${m.weight?contribution(impact(entry,i))+' OVR':'Ölçüm yok'}</small></div></div>`;
   }).join('');
   return `<details ${j===0?'open':''}><summary>${esc(entry.gp)} GP <span>${entry.previous} → ${entry.current} OVR ${roundDelta(entry.delta)}</span></summary>
   ${j?explain(entry):''}<p class="ovr-hint">Etap notunun altındaki katsayı, ölçümün sezon ortalamasındaki ağırlığıdır. Karttaki değişimin altında genel reytinge etkisini görebilirsin.</p>
   <div class="ovr-evidence ovr-head"><span>Özellik ve ölçüm</span><span>Etap notu</span><span>Karttaki değişim</span></div>${rows}</details>`;
  }).join('')+'</div>';
 }
 function profile(p,graph,duelLink){
  const r=ratings.get(p.id);
  if(!r)return '';
  const changed=r.history.at(-1);
  const rows=skills.map((s,i)=>`<div><span>${s} <small>%${weights[i]}</small></span><meter min="0" max="99" value="${r.attributes[i]}" aria-label="${s}"></meter><b>${r.attributes[i]}</b></div>`).join('');
  return `<div id="profil-reyting" class="ovr-panel"><div class="ovr-title"><h2>Pilot reytingi</h2><a href="#pilotlar/2/kartlar">Tüm pilot kartları ↗</a></div>
   <div class="ovr-profile"><div class="ovr-showcase" style="--team:${currentTeam(p.team).color}">${card(p)}</div>
   <div class="ovr-details">${changed?explain(changed):'<p>Henüz ölçüm yok. Başlangıç reytingi 65.</p>'}<h3>Genel reytinge katkı</h3>
   <div class="skill-bars">${rows}</div>
   <h3>Reyting gelişimi ${changed?roundDelta(changed.delta):''}</h3>
   <div class="insight-dark">${graph}</div>
   <a class="pit-link" href="${duelLink(p)}">Pilotu karşılaştır ↗</a></div></div>
   ${changed?breakdown(r):''}${ratingGuide}</div>`;
 }
 return {collection,profile};
}
