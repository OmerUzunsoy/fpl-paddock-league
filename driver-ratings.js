import {raceForm,rounds,skills,at,rowsOf,finished,qualified} from './form.js';
import {exclusions} from './rating-laps.js';

// Rating inputs are separate from the 10-point race reports, forecasts and standings.
export const weights=[25,25,15,10,15,10];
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
 return {mark:.7*rank+.3*pace,description:kind+' P'+r.position+' · '+(gap?'+'+dec(gap/1000)+' sn':'En hızlı süre')};
}

function analyse(p,e,field){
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
    pace.comparedLaps+' ortak tur · Tempo yüzdeliği '+pace.pacePercent+'/100');
  }
  if(spread!=null)add(2,100-spread/25,Math.min(1,pairs/12),pairs+' ardışık tur çifti · Tipik fark '+dec(spread)+' ms');
  if(tyre!=null)add(3,80+60*(1-tyre),Math.min(1,wearSamples/12),
   wearSamples+' ölçüm · '+(Math.abs(tyre-1)<.00005?'Rakiplerle aynı aşınma':'%'+dec(Math.abs(1-tyre)*100)+(tyre<1?' daha az':' daha fazla')+' aşınma'));
  if(clean!=null)add(5,clean,Math.min(1,d.lapsCompleted/e.telemetry.totalLaps),
   d.lapsCompleted+' tur · '+d.gamePenaltySeconds+' sn oyun cezası · '+d.trackLimitWarnings+' pist sınırı uyarısı');
 }
 if(positioned(race)&&finished(race)){
  const grid=row?.d.grid||race.grid;
  const gain=grid?grid-race.position:0;
  const gainBonus=Math.max(-16,Math.min(16,gain*2.4));
  const startBonus=Math.max(-6,Math.min(6,(row?.start??0)*1.25));
  add(1,48+48*relative(race.position,countFor(e,'Yarış'))+gainBonus+startBonus,1,
    (grid?'P'+grid+' → ':'')+'P'+race.position+(row?.start===0?' · İlk turda yerini korudu':row?.start!=null?' · İlk tur '+(row.start>0?'+':'')+row.start+' sıra':''));
 }else if(race?.status==='DNF'){
  const laps=row?.d.lapsCompleted,total=e.telemetry?.totalLaps;
  if(laps&&total)add(1,30+20*laps/total,.65,'DNF · '+laps+'/'+total+' tur tamamlandı');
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
 return new Map(drivers.map(p=>{
  const history=[],mass=skills.map(()=>prior),sums=skills.map(()=>prior*initial);
  let attributes=skills.map(()=>initial),current=initial;
  for(const e of ordered){
   const marks=analyse(p,e,fields.get(e.id));
   if(!marks.some(m=>m.weight))continue;
   const before=attributes,previous=current;
   attributes=marks.map(({sum,weight},i)=>{
    mass[i]+=weight;sums[i]+=sum;
    return Math.round(sums[i]/mass[i]);
   });
   current=overall(attributes);
   history.push({round:e.round,gp:e.name,id:e.id,previous,current,delta:current-previous,before,attributes,marks});
  }
  return [p.id,{pilotId:p.id,name:p.name,baseline:initial,current,attributes,history,reviewCount:history.length,
   delta:history.at(-1)?.delta??0,lastRound:history.at(-1)?.round??null}];
 }));
}
