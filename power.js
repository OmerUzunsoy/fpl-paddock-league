// Each round changes a driver's season rating at most once.
const sessions=[['Sprint sıralaması',10,'Sprint sıralama'],['Sprint',15,'Sprint'],['Sıralama',20,'Sıralama'],['Yarış',55,'Yarış']];
export function weekendRanking(results,drivers){
 const pilots=new Map();
 for(const [session,weight] of sessions){
  const order=results.filter(row=>row.session===session);
  for(const {pilotId,position,name,team} of order){
   if(!pilotId||(session!=='Yarış'&&position==null))continue;
   const race=drivers.find(d=>d.pilotId===pilotId);
   const score=session==='Yarış'?race?.performance?.score:10-5*(position-1)/Math.max(1,order.length-1);
   if(score==null)continue;
   if(!pilots.has(pilotId))pilots.set(pilotId,{name,pilotId,team,marks:{},sum:0,weight:0});
   const p=pilots.get(pilotId);
   p.sum+=score*weight;p.weight+=weight;p.marks[session]={position,score};
  }
 }
 return Array.from(pilots.values(),p=>({...p,score:+(p.sum/p.weight).toFixed(2)}))
  .sort((a,b)=>b.score-a.score||b.weight-a.weight);
}
// Etap kartlarındaki iki cümle: [haftanın pilotu, günün sürücüsü].
const leads={
 cin:['İki sıralamada da pole pozisyonu, sprintte zafer ve ana yarışta üçüncülük.','İkinci sıradan başlayıp tek pit stopla kazandı. 56 turun tamamı geçerli, oyun cezası yok.'],
 japonya:['Suzuka’da pole pozisyonu ve yarış galibiyeti.','53 turu oyun veya hakem süre cezası almadan tamamladı.'],
 bahreyn:['Sakhir’de sıralama ve yarış puanlarının ağırlıklı ortalaması.','İkinci sıradan başladı, üç pit stopla yarışı kazandı.'],
 'suudi-arabistan':['Cidde’de sıralama ve yarış puanlarının ağırlıklı ortalaması.','İkinci sıradan başladı, 50 turu cezasız tamamlayarak kazandı.'],
 miami:['İki sıralamada ve sprintte birinci oldu. Yarışta liderken 48. turda yarış dışı kaldı.','Üçüncü sıradan başladı, 57 turu ceza almadan tamamlayarak kazandı.']
};
const num=(n,d=1)=>n.toFixed(d).replace('.',',');
export function powerView(event,ui){
 const {table,rankCell,resultDriver,rating,nameOf,esc,portrait,pilotByName,currentTeam}=ui;
 const {telemetry}=event;
 const bahrain=event.id==='bahreyn',copy=leads[event.id];
 const active=sessions.filter(([kind])=>event.results.some(r=>r.session===kind));
 const power=event.power.filter(p=>ui.pilotByName(p.name)?.rosterStatus!=='former');
 const best=power[0],day=telemetry.drivers.find(d=>d.name===telemetry.driverOfTheDay);
 const feature=(p,label,metric,text)=>`<article style="--accent:${currentTeam(p.team).color}"><div><small>${label}</small><h3>${esc(nameOf(p.name))}</h3><strong>${metric} <small>/ 10</small></strong><p>${text}</p></div>${portrait(pilotByName(p.name),'power-face')}</article>`;
 return `<section class="race-report"><h2>Power Ranking</h2>
 <div class="power-leads">
 ${feature(best,'Haftanın pilotu',num(best.score,2),copy[0])}
 ${ui.pilotByName(day.name)?.rosterStatus==='former'?'':feature(day,'Günün sürücüsü · Yarış',num(day.performance.score),copy[1])}
 </div>
 ${bahrain?'<p class="note">Talha Söyü için yapay zekâ kontrolündeki turlar çıkarılınca tempo puanı hesaplanamadı. Yarış sonucu ve şampiyona puanları korunur.</p>':''}
 <details class="scoring-guide"><summary>Puanlar ve reytingler nasıl hesaplandı?</summary>
 <p>Yarış %55, sıralama %20, sprint %15 ve sprint sıralaması %10 ağırlık taşır. Kaydı bulunmayan oturumlar ortalamaya katılmaz. Sprint ve iki sıralamada ilk sıra 10, son sıra 5 puan alır. Aradaki puanlar sıraya göre eşit aralıklarla dağılır.</p>
 <p>Yarışta 5 taban puana tempo (2,5), bitiş (1,25), sıra değişimi (0,75) ve geçerli tur oranı (0,5) eklenir. Tempo, en az üç pilotun kıyaslanabildiği turlardaki göreli hızın ortanca değeridir. İlk tur, pit, güvenlik aracı, geçersiz turlar ve yapay zekâ kontrolü hariç tutulur. Günün sürücüsü bu yarış puanıyla belirlenir.</p>
 <p>Genel reyting yedi özelliğin ağırlıklı ortalamasıdır. Sıralama ve sprint de ilgili özelliklere katkı yapar. <a class="text-link" href="#pilotlar/2/kartlar">Pilot kartları ve hesaplama yöntemi ↗</a></p></details>
 ${table(['Sıra','Pilot','Hafta / 10','Reyting',...active.map(s=>s[2])],power.map((p,i)=>{
 const review=rating(p.pilotId);
 return `<tr><td>${rankCell(i+1)}</td><td>${resultDriver(p.name,false,p.team)}<small class="count-label">${Object.keys(p.marks).length} / ${active.length} oturum</small></td>
 <td><b class="week-grade">${num(p.score,2)}</b></td><td>${review?`<b>${review.previous} → ${review.current}</b> <span class="${review.delta>0?'gain':'loss'}">${review.delta? (review.delta>0?'+':'')+review.delta:''}</span>`: '—'}</td>
 ${active.map(([session])=>{const m=p.marks[session];return `<td>${m?`<b>${num(m.score)}</b> <small>· ${m.position==null?'DSQ':'P'+m.position}</small>`:'—'}</td>`}).join('')}</tr>`;
 }),'power-grid')}</section>`;
}
export function contactView(data,{esc,nameOf,table}){
 const names=[...new Set(data.contacts.flatMap(c=>[c.a,c.b]))].sort((a,b)=>nameOf(a).localeCompare(nameOf(b),'tr'));
 return `<section class="race-report"><div class="analysis-heading"><h2>Temas kayıtları</h2>
 <label class="contact-picker">Pilot <select id="contact-driver"><option value="">Tüm pilotlar</option>${names.map(n=>`<option value="${esc(n)}">${esc(nameOf(n))}</option>`).join('')}</select></label></div>
 <p class="note">Oyun aynı olay için birden fazla temas bildirebilir. Konum, ilk aracın start çizgisine göre yaklaşık mesafesidir. Bu kayıtlar kusur veya ceza kararı değildir.</p>
 ${table(['Tur','Birinci araç','İkinci araç','Sektör','Mesafe'],data.contacts.map(c=>`<tr data-a="${esc(c.a)}" data-b="${esc(c.b)}"><td>${c.lap}</td><td>${esc(nameOf(c.a))}</td><td>${esc(nameOf(c.b))}</td><td>S${c.sector}</td><td>${c.m.toLocaleString('tr-TR')} m</td></tr>`),'contact-grid')}</section>`;
}
