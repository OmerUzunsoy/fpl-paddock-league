import {raceForm,rounds,mean,at,rowsOf,finished,qualified} from './form.js';
import {exclusions} from './rating-laps.js';

// Rating inputs are separate from the 10-point race reports, forecasts and standings.
import {energy} from './rating-energy.js';
export const skills=['Saf hız','Yarış becerisi','İstikrar','Lastik yönetimi','Sıralama','Yarış disiplini','Start becerisi','ERS yönetimi'];
export const weights=[20,20,15,10,15,10,5,5];
const initial=65,prior=3;
const cap=n=>Math.max(0,Math.min(99,n));
const dec=n=>n.toLocaleString('tr-TR',{maximumFractionDigits:3});
export const ratingRows=new Map(rounds.map(e=>[e.id,raceForm(e,exclusions[e.id])]));
export const overall=attributes=>Math.round(attributes.reduce((s,n,i)=>s+weights[i]*n,0)/100);
const positioned=r=>r?.position>0&&!['DNS','DSQ','WD','DNP'].includes(r.status);
const relative=(pos,count)=>1-(pos-1)/Math.max(1,count-1);
const countFor=(event,kind)=>rowsOf(event,kind).filter(positioned).length;

function qualifying(event,driver,kind){
 const r=at(event,driver,kind);
 if(!qualified(r))return;
 const rank=49+50*relative(r.position,rowsOf(event,kind).length);
 // Compare Q1/Q2/SQ laps only to the fastest in that same phase.
 const time=x=>r.times?x.times?.[r.times.length-1]:x.bestLapMs;
 const times=rowsOf(event,kind).map(time).filter(t=>t>0);
 if(!time(r)||times.length<2)return {mark:rank,description:kind+' P'+r.position};
 const best=Math.min(...times),gap=time(r)-best;
 const pace=Math.max(39,99-1000*gap/best);
 return {mark:.7*rank+.3*pace,description:(kind==='Sprint sıralaması'?'Sprint sıralaması · ':'')+(gap?'P'+r.position+' · En hızlı turdan '+dec(gap/1000)+' sn geride':r.position===1?'En hızlı turu attı ve pole pozisyonunu aldı':'P'+r.position+' · Bölümün en hızlı turunu attı')};
}

// Compare deployment only on official laps in the same phase and within 1.5% pace.
function efficiency(e,p){
 const field=energy[e.id]||{},ratios=[];
 for(const [phase,ms,kj] of field[p.id]||[]){
  const peers=Object.entries(field).flatMap(([id,laps])=>id===p.id?[]:
   laps.filter(([q,t])=>q===phase&&Math.abs(ms-t)<=ms*.015).map(([,t,k])=>k*(t/ms)**3));
  if(peers.length>=2)ratios.push(kj/mean(peers));
 }
 return ratios.length>=2?{ratio:mean(ratios),count:ratios.length}:null;
}
function analyse(p,e,field,previous){
 const row=field?.find(r=>r.d.pilotId===p.id);
 const race=at(e,p,'Yarış'),sprint=at(e,p,'Sprint');
 const marks=skills.map(()=>[]);
 const add=(i,value,weight,note)=>{
  if(Number.isFinite(value)&&weight>0)marks[i].push({value:cap(value),weight,note});
 };
 if(row&&race?.status!=='DNS'){
  const {d,spread,pairs,tyre,wearSamples,clean}=row;
  const pace=d.performance;
  if(pace?.comparedLaps>=3&&Number.isFinite(pace.pacePercent)){
   add(0,45+.54*pace.pacePercent,Math.min(1,pace.comparedLaps/15),
    pace.comparedLaps+' ortak turda tempo puanı '+pace.pacePercent+'/100');
  }
  if(spread!=null)add(2,100-spread/25,Math.min(1,pairs/12),'Ardışık turlar arasında tipik fark '+dec(spread)+' ms');
  if(tyre!=null)add(3,80+60*(1-tyre),Math.min(1,wearSamples/12),
   'Benzer lastiklere göre '+(Math.abs(tyre-1)<.00005?'aynı aşınma':'%'+dec(Math.abs(1-tyre)*100)+(tyre<1?' daha az':' daha fazla')+' aşınma'));
  if(clean!=null)add(5,clean,Math.min(1,d.lapsCompleted/e.telemetry.totalLaps),
   !d.gamePenaltySeconds&&!d.trackLimitWarnings?'Ceza veya pist sınırı uyarısı almadı':d.gamePenaltySeconds+' sn ceza · '+d.trackLimitWarnings+' pist sınırı uyarısı');
 }
 if(positioned(race)&&finished(race)){
  const grid=row?.d.grid||race.grid;
  const gain=grid?(row?.raw?.first||grid)-race.position:0;
  const rivals=rowsOf(e,'Yarış').filter(x=>x!==race&&positioned(x)&&finished(x));
  const beaten=rivals.filter(x=>x.position>race.position);
  const strength=mean(beaten.map(x=>Math.max(0,(previous.get(x.pilotId)?.current??65)-65)))||0;
  const mate=rivals.find(x=>x.team===race.team&&previous.get(x.pilotId)?.history.some(h=>h.team===race.team&&h.finished&&previous.get(p.id).history.some(a=>a.id===h.id&&a.team===race.team&&a.finished)));
  const bonus=Math.min(3,strength*.25);
  const duel=mate?(mate.position>race.position?2:-2):0;
  add(1,48+48*relative(race.position,countFor(e,'Yarış'))+Math.max(-16,Math.min(16,gain*2.4))+bonus+duel,1,
   (grid?'P'+grid+' → ':'')+'P'+race.position+(mate?' · Takım arkadaşının '+(duel>0?'önünde':'arkasında'):'')+(bonus?' · Rakip gücü +'+dec(bonus):''));
 }
 if(race?.status!=='DNS'&&row?.start!=null&&row.d.lapsCompleted>=1){
  add(6,76+row.start*5+(row.raw.first===1?8:0),1,
   row.start===0?'İlk turda yerini korudu':'İlk turda '+Math.abs(row.start)+' sıra '+(row.start>0?'kazandı':'kaybetti'));
 }
 const ers=efficiency(e,p);
 if(ers&&qualified(at(e,p,'Sıralama'))){
  add(7,80+150*(1-ers.ratio),1,ers.count+' bölümde yakın tempodaki rakiplerine göre '+(Math.abs(1-ers.ratio)<.005?'aynı düzeyde tüketim':'%'+dec(Math.round(Math.abs(1-ers.ratio)*1000)/10)+(ers.ratio<1?' daha az':' daha fazla')+' enerji kullandı'));
 }
 if(positioned(sprint)&&finished(sprint)){
  add(1,48+48*relative(sprint.position,countFor(e,'Sprint')),.3,'Sprint P'+sprint.position+' · '+sprint.points+' puan');
 }
 for(const [kind,weight] of [['Sıralama',1],['Sprint sıralaması',.3]]){
  const q=qualifying(e,p,kind);
  if(q)add(4,q.mark,weight,q.description);
 }
 return marks.map(parts=>{
  const weight=parts.reduce((s,r)=>s+r.weight,0);
  const sum=parts.reduce((s,r)=>s+r.value*r.weight,0);
  return {value:weight?sum/weight:null,weight,sum,note:parts.map(x=>x.note).join(' / ')};
 });
}

export function buildSeasonRatings(drivers,events,fields=ratingRows){
 const ordered=events.filter(e=>e.results.length).slice().sort((a,b)=>a.round-b.round);
 const ratings=new Map(drivers.map(p=>[p.id,{pilotId:p.id,name:p.name,baseline:initial,current:initial,
  attributes:skills.map(()=>initial),history:[],reviewCount:0,delta:0,lastRound:null}]));
 for(const e of ordered){
  // Evaluate the whole field against the same pre-event snapshot.
  const batch=drivers.map(p=>analyse(p,e,fields.get(e.id),ratings));
  drivers.forEach((p,j)=>{
   const marks=batch[j],r=ratings.get(p.id);
   if(!marks.some(m=>m.weight))return;
   const {attributes:before,current:previous,history}=r;
   const attributes=marks.map((m,i)=>{
    if(!m.weight)return before[i];
    const samples=[m,...history.map(h=>h.marks[i]).reverse().filter(x=>x.weight)];
    let sum=initial*prior,mass=prior;
    samples.forEach((x,k)=>{
     const factor=k<3?1:.5;
     sum+=x.sum*factor;mass+=x.weight*factor;
    });
    return Math.round(sum/mass);
   });
   const current=overall(attributes),delta=current-previous;
   const race=at(e,p,'Yarış');
   history.push({round:e.round,gp:e.name,id:e.id,previous,current,delta,before,attributes,marks,
    team:race?.team,finished:finished(race),status:race?.status,raced:!!race&&race.status!=='DNS'});
   Object.assign(r,{current,attributes,reviewCount:history.length,delta,lastRound:e.round});
  });
 }
 return ratings;
}
