import {battles} from './battle-data.js';
import {newSeason} from './season.js';
export const rounds=newSeason.races.filter(e=>e.completed && e.telemetry);
export const skills=['Hız','Yarış zekâsı','İstikrar','Lastik yönetimi','Sıralama','Temiz sürüş'];
const valid=n=>Number.isFinite(n);
const clamp=n=>Math.max(0,Math.min(100,n));
export function mean(values){
 const list=values.filter(valid);
 return list.length?list.reduce((s,x)=>s+x,0)/list.length:null;
}
function median(values){
 const v=values.filter(valid).sort((a,b)=>a-b);
 return v.length?(v[(v.length-1)>>1]+v[v.length>>1])/2:null;
}
export const rowsOf=(e,kind)=>e.results.filter(x=>x.session===kind);
export const at=(e,p,kind)=>rowsOf(e,kind).find(x=>x.name===p.name||x.pilotId===p.id);
export const earned=(e,p,team=false)=>e.results.reduce((s,x)=>s+((team?x.team===p.name:x.name===p.name)&&['Yarış','Sprint'].includes(x.session)?x.points:0),0);
export const finished=d=>d?.status==='FIN'||d?.classified===true;
export const qualified=r=>r?.position>0&&!['DNP','NT','DNS','DSQ'].includes(r.status)&&r.gapMs!==null;
function qualiScore(e,p){
 const q=rowsOf(e,'Sıralama'),r=at(e,p,'Sıralama');
 return qualified(r)?clamp(100-50*(r.position-1)/Math.max(1,q.length-1)):null;
}
function raceForm(e){
 const data=battles[e.id]||{};
 const field=e.telemetry.drivers.map(d=>{
  const raw=data[d.pilotId],skip=new Set(raw?.excluded);
  const cleanLap=n=>n>1&&!skip.has(n);
  const laps=d.laps.filter(([lap,ms,ok])=>ok&&ms>0&&cleanLap(lap));
  const timed=new Map(laps.map(([lap,ms])=>[lap,ms]));
  const wear=[];
  for(const set of d.tyreWear||[]){
   set.samples.forEach(([lap,age,value],i)=>{
    if(!i)return;
    const [prev,used,start]=set.samples[i-1];
    if(lap===prev+1&&age===used+1&&cleanLap(lap)&&value>=start&&value-start<12){
     wear.push({key:set.visual+'-'+Math.floor((age-1)/5),delta:value-start});
    }
   });
  }
  return {d,raw,wear,timed};
 });
 for(const row of field){
  const {d,raw,wear,timed}=row;
  const changes=[];
  for(const [n,ms] of timed){
   if(timed.has(n-1))changes.push(Math.abs(ms-timed.get(n-1)));
  }
  const spread=changes.length>=5?median(changes):null;
  // Relative wear within the same event, visible compound and five-lap age band.
  const ratios=[];
  for(const key of new Set(wear.map(w=>w.key))){
   const group=f=>f.wear.filter(w=>w.key===key).map(w=>w.delta);
   const peers=field.filter(f=>f!==row).map(group).filter(g=>g.length>=2).map(mean);
   const ref=median(peers);
   if(peers.length>=2&&ref>0)ratios.push(...group(row).map(v=>v/ref));
  }
  const tyre=ratios.length>=6?mean(ratios):null;
  const gain=finished(d)&&d.grid?d.grid-d.position:null;
  const pace=d.performance?.comparedLaps>=3?d.performance.pacePercent:null;
  const clean=valid(d.gamePenaltySeconds)&&valid(d.trackLimitWarnings)&&d.lapsCompleted>=5?
   clamp(100-(d.gamePenaltySeconds*1.6+d.trackLimitWarnings*2)*e.telemetry.totalLaps/d.lapsCompleted):null;
  row.start=raw?.first&&d.grid?d.grid-raw.first:null;
  row.defense=raw?.defense;
  row.gain=gain;
  row.meanTime=mean([...timed.values()]);
  row.spread=spread;
  row.tyre=tyre;
  row.clean=clean;
  row.scores=[
   valid(pace)?clamp(50+pace*.5):null,
   valid(gain)?clamp(75+gain*3+(row.start??0)*1.5-d.gamePenaltySeconds*.5):null,
   valid(spread)?clamp(100-spread/25):null,
   valid(tyre)?clamp(80+60*(1-tyre)):null,
   qualiScore(e,{id:d.pilotId,name:d.name}),
   clean
  ];
 }
 return field;
}
export const forms=new Map(rounds.map(e=>[e.id,raceForm(e)]));
export function formFor(p,events=rounds){
 const starts=events.flatMap(e=>forms.get(e.id)?.filter(r=>r.d.pilotId===p.id)||[]);
 // A DNS in the race must not erase the qualifying session.
 return skills.map((_,i)=>mean(i===4?events.map(e=>qualiScore(e,p)):starts.map(s=>s.scores[i])));
}
const fmt=n=>n.toLocaleString('tr-TR',{maximumFractionDigits:2});
export function awards(e){
 const field=forms.get(e.id)||[];
 const long=r=>r.d.lapsCompleted>=e.telemetry.totalLaps/2;
 const podium=[
  ['En iyi start',r=>r.start,v=>'İlk turda '+fmt(v)+' sıra kazandı'],
  ['En iyi savunma',r=>r.defense?.[0],(v,r)=>fmt(v)+' sn · '+(r.defense[2]===r.defense[3]?r.defense[2]:r.defense[2]+'–'+r.defense[3])+'. tur'],
  ['Lastik yönetimi',r=>long(r)?r.tyre:null,v=>'Göreli aşınma · %'+fmt(100*v),true],
  ['En hızlı tur',r=>r.d.bestLapMs>0?r.d.bestLapMs:null,(v,r)=>Math.floor(v/60000)+':'+((v%60000)/1000).toFixed(3).padStart(6,'0')+' · '+r.d.bestLapNumber+'. tur',true],
  ['En istikrarlı pilot',r=>long(r)?r.spread:null,v=>fmt(v)+' ms ortanca tur farkı',true],
  ['En çok sıra kazanan',r=>r.gain,v=>'Starttan finişe +'+v+' sıra'],
  ['En temiz sürüş',r=>long(r)&&finished(r.d)?r.clean:null,(v,r)=>r.d.gamePenaltySeconds+' sn ceza · '+r.d.trackLimitWarnings+' pist sınırı uyarısı']
 ];
 return podium.map(([label,metric,detail,low])=>{
  const pool=field.filter(r=>valid(metric(r))).sort((a,b)=>(low?1:-1)*(metric(a)-metric(b)));
  const best=pool.length?metric(pool[0]):null;
  const winners=pool.filter(r=>metric(r)===best&&(low||best>0));
  return {label,winners:winners.map(r=>({id:r.d.pilotId,detail:detail(best,r)}))};
 });
}
