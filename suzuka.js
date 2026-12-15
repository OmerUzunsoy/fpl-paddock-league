import phases from './japan-laps.js';
import {analysisShell} from './lap-analysis.js';
import {weekendRanking} from './power.js';
import {sessionTable} from './china.js';

const tabs=[['siralama','Sıralama'],['analiz','Hızlı tur analizi'],['turlar','Tur karşılaştırması'],['lastikler','Lastikler'],['yakit','Yakıt'],['akis','Sıralama akışı'],['temaslar','Temaslar'],['performans','Power Ranking']];
const decimal=(v,d=2)=>v.toFixed(d).replace('.',',');
const clock=ms=>Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+'.'+String(ms%1000).padStart(3,'0');
const tyre={16:'Yumuşak',17:'Orta',18:'Sert',7:'Geçiş',8:'Yağmur'};
export function suzukaReport(event,tab,url,ui){
 const {table,resultDriver,rankCell,nameOf,esc,phase}=ui;
 const [key,label]=tabs.find(([slug])=>slug===tab)||tabs[0];
 const rows=event.results.filter(r=>r.session==='Sıralama');
 const pilot=id=>rows.find(r=>r.pilotId===id);
 const driver=id=>resultDriver(pilot(id).name,false,pilot(id).team);
 const nav='<nav class="race-data-tabs" aria-label="Etap verileri">'+tabs.map(([slug,title])=>
  `<a href="${url}/${slug}" ${key===slug?'aria-current="page"':''}>${title}</a>`).join('')+'</nav>';
 if(key==='analiz')return nav+analysisShell();
 if(key==='siralama'){
  const gap=decimal((rows[1].times[2]-rows[0].times[2])/1000,3);
  const info='15 Aralık 2026 · '+esc(nameOf(rows[0].name))+' pole pozisyonunda. İlk iki pilot arasındaki fark '+gap+' sn. Start dizilişi cezalarla değişebilir.';
  return nav+sessionTable(rows,'Sıralama','Q',false,info,url,ui)+
   '<p class="note">Süresiz = geçerli derece yok. Çizgi = o aşamaya katılmadı.</p><section class="profile-section"><h2>Yarış</h2><p>'+ui.date+'</p></section>';
 }
 const index=['Q1','Q2','Q3'].includes(phase)?Number(phase[1])-1:2;
 const {laps}=phases[index];
 const grouped=!['temaslar','performans'].includes(key);
 const picker=grouped?'<nav class="race-data-tabs" aria-label="Sıralama bölümü">'+phases.map((_,i)=>
  `<a href="${url}/${key}/Q${i+1}" ${index===i?'aria-current="page"':''}>Q${i+1}</a>`).join('')+'</nav>':'';
 const report=(note,headers,body)=>nav+'<section class="race-report"><div class="analysis-heading"><h2>'+label+'</h2>'+picker+'</div><p class="note">'+note+'</p>'+
  table(headers,body.map(cells=>'<tr>'+cells.map(c=>'<td>'+c+'</td>').join('')+'</tr>'),'race-qualifying-table china-results')+'</section>';
 if(key==='performans')return report('Geçici değerlendirme · Yalnızca sıralama sonucu hesaba katıldı. Yarıştan sonra hafta sonu puanı güncellenecek.',
  ['Sıra','Pilot','Sıralama','Puan / 10'],weekendRanking(rows,[]).map((r,i)=>[rankCell(i+1),driver(r.pilotId),'P'+r.marks['Sıralama'].position,decimal(r.score)]));
 if(key==='temaslar'){
  const side=([id,n,m])=>[driver(id),n+'. tur · '+m+' m'];
  return report('Q1–Q3 · Oyunun kaydettiği temaslar. Mesafe tur başlangıcından ölçülür. Bu kayıtlar kusur veya ceza kararı belirtmez.',
   ['Oturum','Pilot A','Konum A','Pilot B','Konum B'],phases.flatMap((p,i)=>p.contacts.map(([a,b])=>['Q'+(i+1),...side(a),...side(b)])));
 }
 const ordered=[...laps].sort((a,b)=>Number(b.valid)-Number(a.valid)||a.ms-b.ms);
 const fastest=l=>l.valid&&l.ms===pilot(l.id).times[index];
 const time=l=>fastest(l)?'<strong>'+clock(l.ms)+'</strong>':clock(l.ms);
 const status=l=>l.valid?fastest(l)?'En iyi':'Geçerli':'Geçersiz';
 if(key==='akis'){
  let leader=Infinity;
  return report('Tamamlanan turların zaman sırası. Oturum saati telemetrideki yaklaşık geçiş anını gösterir.',
   ['Oturum saati','Pilot','Tur','Süre','Durum'],laps.map(l=>{
    const ahead=l.valid&&l.ms<leader;
    if(ahead)leader=l.ms;
    return [clock(Math.floor(l.at)*1000).slice(0,-4),driver(l.id),l.n,time(l),ahead?'Yeni lider':status(l)];
   }));
 }
 if(key==='turlar'){
  const best=[0,1,2].map(k=>Math.min(...laps.filter(l=>l.valid).map(l=>l.sector[k])));
  return report('Geçerli turlar süreye göre sıralandı. Mor hücreler en iyi sektörleri, kalın süreler pilotun en iyi turunu gösterir.',
   ['Pilot','Tur','Süre','Fark','S1','S2','S3','Azami hız','Lastik','Durum'],ordered.map(l=>[driver(l.id),l.n,time(l),
    l.valid&&l.ms>ordered[0].ms?'+'+decimal((l.ms-ordered[0].ms)/1000,3):'—',
    ...l.sector.map((v,k)=>l.valid&&v===best[k]?'<strong style="color:var(--q-best,#a855f7)">'+decimal(v/1000,3)+'</strong>':decimal(v/1000,3)),
    l.peak+' km/sa',tyre[l.tyre]||'—',status(l)]));
 }
 const note='Her pilotun en hızlı geçerli turu. Çizgi, ölçümün paylaşılmadığını gösterir.';
 const selected=ordered.filter(fastest);
 if(key==='lastikler')return report(note+' Aşınma yüzdeleri tur başı → tur sonu olarak gösterilir.',
  ['Pilot','Tur','Süre','Hamur','Sol ön','Sağ ön','Sol arka','Sağ arka'],selected.map(l=>[driver(l.id),l.n,time(l),tyre[l.tyre]||'—',
   ...[2,3,0,1].map(i=>[l.w0,l.w1].map(w=>w?'%'+decimal(w[i],1):'—').join(' → '))]));
 const kg=n=>n==null?'—':decimal(n)+' kg';
 const margin=v=>v?(v[1]>0?'+':'')+decimal(v[1])+' tur':'—';
 return report(note+' Yakıt değerleri tur süresine uygulanmaz.',
  ['Pilot','Tur','Süre','Başlangıç','Kalan','Tüketim','Başlangıç farkı','Son fark'],selected.map(l=>[driver(l.id),l.n,time(l),
   kg(l.start?.[0]),kg(l.end?.[0]),kg(l.start&&l.end?l.start[0]-l.end[0]:null),margin(l.start),margin(l.end)]));
}
