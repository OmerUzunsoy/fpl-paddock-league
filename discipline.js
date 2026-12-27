import {seasonRoster,academyPilots,currentTeam} from './roster.js';
import {newSeason} from './season.js';

// FPL Hakemler Kurulu, 2. sezon, belgeler 1–11. İptaller yeni ceza oluşturmaz.
// Son alan (due), sonraya taşınan grid cezasının uygulanabileceği ilk etabın numarasıdır.
const records=[
 [1,1,'asim-cakir','Q1','10 sıra grid','Hızlı turdaki iki aracı engelledi. Sonraki yarış için iki ayrı 5 sıra grid cezası verildi.'],
 [2,1,'p4','Q2','3 sıra grid','Hızlı turdaki rakibini engelledi ve temasa neden oldu. Ceza sonraki yarış için verildi.'],
 [3,1,'umut-kaan-cin','Yarış · Tur 11','Ek yaptırım yok','İlk iki virajdaki temasta kesin kusur belirlenemedi. Mevcut 5 saniyelik ceza korundu.',0,true],
 [4,2,'p7','Sprint · Tur 1 ve 5','20 sn','Ege Tuna, Utku Bora ve Miras Old ile yaşanan iki ayrı olay için 10’ar saniye verildi.'],
 [5,2,'emir-yaltirak','Yarış · Tur 27','10 sn','Güvenlik aracı arkasında Yusuf Aksu’ya arkadan çarptı.',2],
 [5,2,'p7','Yarış · Tur 27','10 sn iptal','Güvenlik aracı arkasındaki temasta Yusuf Aksu’ya verilen ceza kaldırıldı.',0,true],
 [6,2,'p7','Yarış · Tur 45','10 sn iptal','Temas yarış olayı sayıldı. Kalıcı avantaj tespit edilmediği için süre cezası kaldırıldı.',0,true],
 [7,2,'umut-kaan-cin','Yarış · Tur 10','10 sn','Frenleme sırasında yön değiştirerek Arda Kılıç’a yeterli alan bırakmadı.',2],
 [8,3,'p10','Yarış · Tur 53','5 sn','13. virajda geç frenleyerek Talha Söyü’nün spin atmasına neden oldu.'],
 [9,3,'efe-candan','Yarış · Tur 1','5 sıra grid','Güvenli olmayan şekilde piste döndü. Yarışı bitiremediği için 10 saniye ceza, katılacağı ilk ana yarışta 5 sıra grid cezasına çevrildi.'],
 [10,3,'p2','Yarış · Tur 5','5 sn','Start düzlüğünde Kerem Dakın’ın önünde yön değiştirerek yeterli alan bırakmadı.'],
 [null,5,'p7','Yarış','5 sıra grid','Kerem Dakın pite girerken kasıtlı olarak yavaşlayıp Ahmet ve Miras’a yaklaşık 20’şer saniye kaybettirdi (Madde 9.3 ve 12.1). Yarışı bitiremediği için süre cezası verilmedi. Grid cezası Miami’de uygulanmadığı için Imola’ya taşındı (Madde 20.2).',3,false,7],
 [null,5,'emir-yaltirak','Yarış','Diskalifiye','Yarışta aracı bota kaldığı için sonucu silindi. 9. sırası ve 2 puanı iptal edildi. Ceza puanı verilmedi.',0],
 [null,5,'p10','Yarış','Diskalifiye','Yarışta aracı bota kaldığı için sonucu silindi. 10. sırası ve 1 puanı iptal edildi. Ceza puanı verilmedi.',0],
 [11,6,'p1','Yarış · Tur 45','10 sn','Sanal güvenlik aracı sırasında Kaan Kayra’ya yaklaşık 4 saniye içinde dört kez arkadan temas etti. Hasar ve kasıt tespit edilmedi, ancak temaslar tekrarlandığı ve rakibinin yarışını olumsuz etkilediği için uyarı talebi reddedildi.']
];
// Site assessments are separate from the stewards’ decisions. Explicit points take precedence.
const assessments={
 1:[2,'İki ayrı hızlı tur engellendiği için araç başına 1 puan.'],
 2:[1,'Tek bir hızlı turu bozan engelleme ve temas için 1 puan.'],
 4:[3,'İlk turda birden fazla rakibi etkileyen temas için 2, beşinci turdaki ayrı temas için 1 puan.'],
 8:[2,'Temas rakibin spin atmasına yol açtığı için 2 puan.'],
 9:[2,'Güvenli olmayan piste dönüşün yarattığı tehlike için 2 puan. Grid cezasına çevrilmesi ayrıca puan getirmedi.'],
 10:[1,'Rakibe yeterli alan bırakmayan yön değişikliği için 1 puan.'],
 11:[2,'Sanal güvenlik aracı altında tekrarlanan arkadan temas için 2 puan (Madde 15.1 ve 15.3).']
};
const pilots=[...seasonRoster,...academyPilots];
const gp=n=>newSeason.races.find(r=>r.round===n)?.name;
export const decisions=records.map(([number,round,pilotId,session,action,reason,officialPoints,review=false,due=round+1])=>{
 const pilot=pilots.find(p=>p.id===pilotId);
 const [score,assessment]=!review&&officialPoints==null?(assessments[number]??[0]):[0];
 const points=review?0:officialPoints??score;
 return {number,round,pilotId,assessment,name:pilot.name,driver:pilot.displayName,no:pilot.raceNumber,gp:gp(round),session,action,reason,points,review,due};
}).reverse();

// One clock per award. A completed ban clears the balance before the next award.
export function licenceState(rows,completed){
 let active=[],ban=null;
 const ledger=[];
 const advance=round=>{
  if(ban!==null&&ban<=round){
   for(const item of active){item.reset=ban}
   active=[];ban=null;
  }
  active=active.filter(x=>x.expiry>round);
 };
 const total=()=>active.reduce((s,x)=>s+x.points,0);
 for(const item of rows.filter(x=>x.points>0&&x.round<=completed).sort((a,b)=>a.round-b.round)){
  advance(item.round);
  const entry={...item,expiry:item.round+10};
  active.push(entry);ledger.push(entry);
  if(total()>=12&&ban===null)ban=item.round+1;
 }
 advance(completed);
 const points=total();
 return {points,ban,active,ledger,status:ban?'1 yarış men':points>=9?'Son uyarı':points>=6?'Disiplin takibi':points?'Normal':'Puan yok'};
}
const completed=Math.max(0,...newSeason.races.filter(e=>e.completed).map(e=>e.round),...decisions.filter(d=>d.session.startsWith('Yarış')).map(d=>d.round));
export const licences=pilots.filter(p=>p.rosterStatus!=='former').map(p=>({...p,...licenceState(decisions.filter(d=>d.pilotId===p.id),completed)}))
 .sort((a,b)=>b.points-a.points||a.displayName.localeCompare(b.displayName,'tr'));
const eventName=n=>gp(n)?gp(n)+' GP':n+'. yarış';
const mark=d=>d.assessment?'*':'';
export function pointsView(){
 const rows=licences.map(p=>{
  const expiry=p.ledger.map(e=>{
   const end=e.reset??e.expiry;
   return `<div><b>${e.gp} GP · +${e.points}${mark(e)}</b><br>${eventName(end)} sonunda ${e.reset?'sıfırlandı':end<=completed?'silindi':'silinir'}</div>`;
  }).join('');
  const team=currentTeam(p.team);
  const driver=p.thumbnail?`<img src="${p.thumbnail}" alt="" loading="lazy">`:`<i>#${p.raceNumber}</i>`;
  const ticks=Array.from({length:12},(_,i)=>`<i class="${i<p.points?'filled':''}"></i>`).join('');
  return `<li class="licence" style="--team:${team.color}">
   <a class="licence-driver" href="#pilot/${p.id}/kararlar/2">
    <div>${driver}</div><div><small>#${p.raceNumber} · ${p.team}</small><strong>${p.displayName}</strong></div>
   </a>
   <div class="licence-score"><b>${p.points}<small> / 12</small></b><span class="${p.points>=6?'warn':''}">${p.status}${p.ban?' · '+eventName(p.ban):''}</span></div>
   <div class="licence-meter" aria-hidden="true">${ticks}</div>
   <div class="licence-dates">${expiry||'Aktif ceza puanı yok.'}</div></li>`;
 }).join('');
 return `<div class="licence-banner"><h2>Ceza puanları</h2><div class="licence-key"><span><b>6</b> Disiplin takibi</span><span><b>9</b> Son uyarı</span><span><b>12</b> Bir yarış men</span></div></div>
 <p class="note">Puanlar sonraki 10. GP sonunda silinir. Men tamamlanınca bakiye sıfırlanır. <a class="text-link" href="#kurallar">Madde 15 ve 21 ↗</a></p>
 <ul class="licences">${rows}</ul>
 <p class="note">* Hakem belgesinde puan belirtilmediği için sonradan eklenen disiplin puanı.</p>`;
}
export function decisionView(rows){
 const item=d=>`<details class="fia-decision"><summary><span>${d.gp} GP <small>· ${d.session}</small></span><strong>#${d.no} ${d.driver}</strong><b>${d.action}${d.points?' · +'+d.points+' puan'+mark(d):''}</b></summary>
 <p>${d.number==null?'24 Aralık 2026':'Karar #'+d.number} · ${d.reason} ${d.assessment?'<br><b>* Puan gerekçesi</b> · '+d.assessment+' Bu puan karar belgesinde yer almıyor. ':''}${d.points&&licences.some(p=>p.id===d.pilotId)?'<a href="#cezalar/puanlar">Ceza puanını gör ↗</a>':''}</p></details>`;
 const other=rows.filter(x=>x.review);
 return rows.length?rows.filter(x=>!x.review).map(item).join('')+(other.length?`<details class="fia-other" ${other.length===rows.length?'open':''}><summary>İptaller ve ek yaptırım verilmeyen kararlar (${other.length})</summary>${other.map(item).join('')}</details>`:''):'<p class="empty">Bu seçim için karar yok.</p>';
}
