import {seasonRoster,academyPilots} from './roster.js';
import {newSeason} from './season.js';

// FPL Hakemler Kurulu, 2. sezon, belgeler 1–10. İptaller yeni ceza oluşturmaz.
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
 [10,3,'p2','Yarış · Tur 5','5 sn','Start düzlüğünde Kerem Dakın’ın önünde yön değiştirerek yeterli alan bırakmadı.']
];
// Site assessments are separate from the stewards’ decisions. Explicit points take precedence.
const assessments={
 1:[2,'İki ayrı hızlı tur engellendiği için araç başına 1 puan.'],
 2:[1,'Tek bir hızlı turu bozan engelleme ve temas için 1 puan.'],
 4:[3,'İlk turda birden fazla rakibi etkileyen temas için 2, beşinci turdaki ayrı temas için 1 puan.'],
 8:[2,'Temas rakibin spin atmasına yol açtığı için 2 puan.'],
 9:[2,'Güvenli olmayan piste dönüşün yarattığı tehlike için 2 puan. Grid cezasına çevrilmesi ayrıca puan getirmedi.'],
 10:[1,'Rakibe yeterli alan bırakmayan yön değişikliği için 1 puan.']
};
const pilots=[...seasonRoster,...academyPilots];
const gp=n=>newSeason.races.find(r=>r.round===n)?.name;
export const decisions=records.map(([number,round,pilotId,session,action,reason,officialPoints,review=false])=>{
 const pilot=pilots.find(p=>p.id===pilotId);
 const [score,assessment]=!review&&officialPoints==null?(assessments[number]??[0]):[0];
 const points=review?0:officialPoints??score;
 return {number,round,pilotId,assessment,name:pilot.name,driver:pilot.displayName,no:pilot.raceNumber,gp:gp(round),session,action,reason,points,review};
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
const standing=pilots.map(p=>({...p,...licenceState(decisions.filter(d=>d.pilotId===p.id),completed)}))
 .sort((a,b)=>b.points-a.points||a.displayName.localeCompare(b.displayName,'tr'));
const eventName=n=>gp(n)?gp(n)+' GP':n+'. yarış';
const origin=d=>d.assessment?'Site değerlendirmesi':'Hakem kararı';
export function pointsView(){
 const rows=standing.map(p=>{
  const expiry=p.ledger.map(e=>{
   const end=e.reset??e.expiry;
   return `<div><b>${e.gp} GP · +${e.points}</b> · ${origin(e)}<br> ${eventName(end)} sonunda ${e.reset?'sıfırlandı':end<=completed?'silindi':'silinir'}</div>`;
  }).join('');
  return `<li class="fia-pilot"><a href="#pilot/${p.id}/kararlar/2"><small>#${p.raceNumber}</small> ${p.displayName}${p.id==='umut-kaan-cin'?' <small>· Ayrıldı</small>':''}</a>
   <div><strong>${p.points} / 12</strong><meter min="0" max="12" value="${Math.min(12,p.points)}" aria-label="Ceza puanı"></meter></div>
   <b class="${p.points>=6?'fia-alert':''}">${p.status}${p.ban?' · '+eventName(p.ban):''}</b>
   <div class="fia-expiry" ${expiry?'':'hidden'}>${expiry||'—'}</div></li>`;
 }).join('');
 return `<div class="fia-levels"><span><b>6</b> Disiplin takibi</span><span><b>9</b> Son uyarı</span><span><b>12</b> Sonraki GP’den men</span></div>
 <p class="note">Toplam, hakemlerin belirttiği puanları ve puanı belirtilmeyen cezalar için sitede yapılan değerlendirmeleri içerir.</p>
 <p class="note">Her puan, verildiği etaptan sonraki 10. GP sonunda silinir. Men tamamlanınca bakiye sıfırlanır. <a href="#kurallar">Madde 15 ve 21 ↗</a></p>
 <ul class="fia-board"><li class="fia-pilot fia-head"><span>Pilot</span><span>Ceza puanı</span><span>Durum</span><span>Alındığı ve silineceği yarış</span></li>${rows}</ul>`;
}
export function decisionView(rows){
 const item=d=>`<details class="fia-decision"><summary><span>${d.gp} GP <small>· ${d.session}</small></span><strong>#${d.no} ${d.driver}</strong><b>${d.action}${d.points?' · +'+d.points+' puan<small class="fia-origin">'+origin(d)+'</small>':''}</b></summary>
 <p>Karar #${d.number} · ${d.reason} ${d.assessment?'<br><b>Site değerlendirmesi</b> · '+d.assessment+' ':''}${d.points?'<a href="#cezalar/puanlar">Ceza puanını gör ↗</a>':''}</p></details>`;
 const other=rows.filter(x=>x.review);
 return rows.length?rows.filter(x=>!x.review).map(item).join('')+(other.length?`<details class="fia-other" ${other.length===rows.length?'open':''}><summary>İptaller ve ek yaptırım verilmeyen kararlar (${other.length})</summary>${other.map(item).join('')}</details>`:''):'<p class="empty">Bu seçim için karar yok.</p>';
}
