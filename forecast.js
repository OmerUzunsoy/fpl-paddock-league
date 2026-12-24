// Inputs are deliberately independent of hand-entered ratings and award winners.
import {forms,at,qualified,mean} from './form.js';
import {racePoints,sprintPoints} from './puan.js';
export {racePoints,sprintPoints};
const kind=r=>r.session||'Yarış';
const started=r=>r&&!['DNP','DNS','WD'].includes(r.status);
const completed=r=>r.status==='FIN'||(!r.status&&r.classified);
const has=(e,type)=>e.results.some(r=>kind(r)===type);
const distances={'Yarış':25,'Sprint':8};

export function buildForecast(events,drivers,teams){
 const sessions=[];
 const scored=events.filter(e=>has(e,'Yarış')||has(e,'Sprint'));
 const next=events.find(e=>!e.completed&&!has(e,'Yarış'));
 for(const e of events){
  if(e.completed||has(e,'Yarış'))continue;
  if(e.hasSprint&&!has(e,'Sprint'))sessions.push(sprintPoints);
  sessions.push(racePoints);
 }
 const stats=drivers.map(p=>{
  let points=0,available=0,starts=0,finishes=0,racePoints=0;
  const speed=[],qualifying=[],clean=[],history=[];
  for(const e of events){
   for(const type of ['Yarış','Sprint']){
    const r=e.results.find(r=>kind(r)===type&&(r.pilotId===p.id||r.name===p.name));
    if(!started(r))continue;
    points+=r.points??0;
    available+=distances[type];
    if(type==='Yarış'){
     starts++;
     racePoints+=r.points??0;
     if(completed(r))finishes++;
     history.push({event:e,result:completed(r)?'P'+r.position:r.status||'—'});
    }
   }
   for(const type of ['Sıralama','Sprint sıralaması']){
    const r=at(e,p,type);
    if(qualified(r))qualifying.push(1-(r.position-1)/Math.max(1,e.results.filter(row=>row.session===type).length-1));
   }
   const row=forms.get(e.id)?.find(r=>r.d.pilotId===p.id);
   if(!row)continue;
   const pace=row.d.performance;
   if(pace?.comparedLaps>=3&&Number.isFinite(pace.pacePercent))speed.push(pace.pacePercent/100);
   if(Number.isFinite(row.clean))clean.push(row.clean/100);
  }
  const values=[available?points/available:null,mean(speed),mean(qualifying),mean(clean)];
  return {starts,finishes,history,racePoints,values,counts:[available/25,speed.length,qualifying.length,clean.length]};
 });
 // Missing data is neutral. One field-average observation dampens small samples.
 const baselines=stats[0]?.values.map((_,k)=>mean(stats.map(s=>s.values[k]))??.5)||[];
 const starts=stats.reduce((n,x)=>n+x.starts,0);
 const finishRate=starts?stats.reduce((n,x)=>n+x.finishes,0)/starts:1;
 const grid=stats.map((s,i)=>{
  const adjusted=s.values.map((v,k)=>v==null?baselines[k]:(v*s.counts[k]+baselines[k])/(s.counts[k]+1));
  const weights=[.4,.25,.2,.15];
  const score=adjusted.reduce((sum,value,k)=>sum+weights[k]*value,0);
  const p=drivers[i];
  return {pts:p.points,team:teams.findIndex(t=>t.name===p.team),
   weight:Math.exp(5*(score-.5)),finish:(s.finishes+3*finishRate)/(s.starts+3),
   uncertainty:.65/Math.sqrt(1+s.starts)};
 });
 return {next,scored,stats,input:{grid,teams:teams.map(t=>t.points),sessions,seed:84521+scored.length}};
}
