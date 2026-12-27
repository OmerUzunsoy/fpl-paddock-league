// Start dizilişi: sıralama sonucu + henüz çekilmemiş grid cezaları.
import {newSeason} from './season.js';
import {decisions} from './discipline.js';

const absent=['DNS','DNP'];
const started=(event,pilotId)=>event.results.some(r=>r.session==='Yarış'&&r.pilotId===pilotId&&!absent.includes(r.status));

// Ceza, pilotun karardan sonra (taşındıysa due etabından başlayarak) katıldığı ilk ana yarışta çekilmiş sayılır.
export function pendingGridPenalty(pilotId,event,races=newSeason.races,rulings=decisions){
 return rulings.filter(d=>!d.review&&d.pilotId===pilotId&&d.due<=event.round&&
   !races.some(r=>r.completed&&r.round>=d.due&&r.round<event.round&&started(r,pilotId)))
  .reduce((sum,d)=>sum+Number(d.action.match(/^(\d+) sıra grid$/)?.[1]||0),0);
}

// Cezalı pilot, sıralama yeri + ceza kadar geriye yerleşir. Kalan yerleri diğerleri sırayla doldurur.
export function applyPenalties(rows){
 const size=rows.length,slots=Array(size).fill(null);
 const target=r=>r.position+r.penalty;
 const held=rows.filter(r=>r.penalty>0);
 for(const r of held.filter(r=>target(r)<=size).sort((a,b)=>target(a)-target(b)||a.position-b.position)){
  let at=target(r)-1;
  while(at<size&&slots[at])at++;
  if(at>=size)at=slots.lastIndexOf(null);
  slots[at]=r;
 }
 for(const r of held.filter(r=>target(r)>size).sort((a,b)=>b.position-a.position))slots[slots.lastIndexOf(null)]=r;
 for(const r of rows.filter(r=>!r.penalty))slots[slots.indexOf(null)]=r;
 return slots.map((r,i)=>({...r,start:i+1}));
}

export function startingGrid(event){
 if(event.archived||event.completed)return [];
 const rows=event.results.filter(r=>r.session==='Sıralama').sort((a,b)=>a.position-b.position);
 return applyPenalties(rows.map((r,i)=>({...r,position:i+1,penalty:pendingGridPenalty(r.pilotId,event)})));
}
