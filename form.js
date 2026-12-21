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
export function raceForm(e,excluded={}){
 const data=battles[e.id]||{};
 const field=e.telemetry.drivers.map(d=>{
  const raw=data[d.pilotId],skip=new Set([...(raw?.excluded||[]),...(excluded[d.pilotId]||[])]);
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
  const penaltySeconds=d.gamePenaltySeconds+(d.fiaSeconds||0);
  row.penaltySeconds=penaltySeconds;
  const clean=valid(d.gamePenaltySeconds)&&valid(d.trackLimitWarnings)&&d.lapsCompleted>=5?
   clamp(100-(penaltySeconds*1.6+d.trackLimitWarnings*2)*e.telemetry.totalLaps/d.lapsCompleted):null;
  row.start=raw?.first&&d.grid?d.grid-raw.first:null;
  row.defense=raw?.defense;
  row.gain=gain;
  row.meanTime=mean([...timed.values()]);
  row.spread=spread;
  row.pairs=changes.length;
  row.closePairs=changes.filter(ms=>ms<=spread).length;
  row.wearSamples=ratios.length;
  row.tyre=tyre;
  row.clean=clean;
  row.scores=[
   valid(pace)?clamp(50+pace*.5):null,
   valid(gain)?clamp(75+gain*3+(row.start??0)*1.5-penaltySeconds*.5):null,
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
const lapClock=ms=>Math.floor(ms/60000)+':'+((ms%60000)/1000).toFixed(3).padStart(6,'0');
const seconds=ms=>(ms/1000).toLocaleString('tr-TR',{minimumFractionDigits:3,maximumFractionDigits:4});
export function passStats(e,id){
 if(!e.passes||!e.telemetry.drivers.some(d=>d.pilotId===id))return null;
 const list=e.passes.filter(([,driver])=>driver===id);
 return {list,count:list.length,rivals:new Set(list.map(([, ,other])=>other)).size};
}
export function awards(e,nameOf=name=>name){
 const field=forms.get(e.id)||[];
 const long=r=>r.d.lapsCompleted>=e.telemetry.totalLaps/2;
 const title=r=>nameOf(r.d.name);
 function defense(v,r){
  const [,chaser,from,to]=r.defense;
  const behind=field.find(x=>x.d.pilotId===chaser);
  const span=from===to?from+'. turda':from+'. turdan '+to+'. tura kadar';
  return {
   detail:fmt(v)+' saniye önde kaldı',
   reason:`${title(r)}, ${span} yerini korudu. Hemen arkasındaki ${behind?title(behind):'rakibi'} ile fark hiç 1 saniyeyi aşmadı.`,
   rival:behind?.d.pilotId
  };
 }
 function tyre(v,r){
  const delta=fmt(100*Math.abs(1-v));
  const label=v===1?'Aynı oranda aşınma':'%'+delta+(v<1?' daha az aşınma':' daha fazla aşınma');
  return {detail:label,reason:`${r.wearSamples} turda aynı hamurdan, benzer yaştaki lastikleri karşılaştırdık. Rakiplerin tur başına aşınmasını 100 kabul edersek ${title(r)} için bu değer ${fmt(100*v)}.`};
 }
 function fastest(v,r){
  const next=field.filter(x=>x!==r&&x.d.bestLapMs>0).sort((a,b)=>a.d.bestLapMs-b.d.bestLapMs)[0];
  const margin=!next?'':next.d.bestLapMs===v?
   ' '+title(next)+' de aynı süreyi kaydetti.':
   ' En yakın rakibi '+title(next)+' bu sürenin '+seconds(next.d.bestLapMs-v)+' saniye gerisinde kaldı.';
  return {detail:lapClock(v),reason:`${title(r)} yarışın en hızlı turunu ${r.d.bestLapNumber}. turda attı.${margin}`,rival:next?.d.pilotId};
 }
 function consistent(v,r){
  return {detail:seconds(v)+' sn tipik tur farkı',
   reason:`${title(r)} temposunu en iyi koruyan pilottu. Art arda attığı geçerli turları ${r.pairs} kez karşılaştırdık. Bunların ${r.closePairs} tanesinde süre farkı ${seconds(v)} saniyeyi geçmedi.`};
 }
 function clean(_,r){
  const d=r.d,penalty=r.penaltySeconds,warnings=d.trackLimitWarnings;
  return {detail:penalty+' sn ceza · '+warnings+' uyarı',
   reason:!penalty&&!warnings?`${title(r)} tüm ${d.lapsCompleted} turu zaman cezası veya pist sınırı uyarısı almadan tamamladı.`:
    `${title(r)} ${d.lapsCompleted} turda ${penalty} saniye oyun cezası ve ${warnings} pist sınırı uyarısıyla finiş gördü. Tur başına en az puan kaybeden pilot oldu.`};
 }
 const podium=[
  ['En iyi start',r=>r.start,(v,r)=>({detail:'İlk turda +'+v+' sıra',reason:`${title(r)} yarışa ${r.d.grid}. sıradan başladı. İlk turun sonunda ${r.raw.first}. sıraya kadar yükseldi.`})],
  ...(e.passes?[['En çok geçiş',r=>passStats(e,r.d.pilotId)?.count,(v,r)=>{
   const {rivals}=passStats(e,r.d.pilotId);
   return {detail:v+' geçiş · '+rivals+' farklı rakip',reason:title(r)+' yarış boyunca '+rivals+' farklı rakibini geçti. Aynı rakibe karşı tekrarlanan geçişler de toplamda sayılır.'};
  }]]:[]),
  ['En iyi savunma',r=>r.defense?.[0],defense],
  ['Lastik yönetimi',r=>long(r)?r.tyre:null,tyre,true],
  ['En hızlı tur',r=>r.d.bestLapMs>0?r.d.bestLapMs:null,fastest,true],
  ['En istikrarlı pilot',r=>long(r)?r.spread:null,consistent,true],
  ['En çok sıra kazanan',r=>r.gain,(v,r)=>({detail:'Starttan finişe +'+v+' sıra',reason:`${title(r)} ${r.d.grid}. sıradan başladığı yarışı ${r.d.position}. sırada bitirdi. Finiş gören pilotlar arasında en büyük yükselişi kaydetti.`})],
  ['En temiz sürüş',r=>long(r)&&finished(r.d)?r.clean:null,clean]
 ];
 return podium.map(([label,metric,explain,low])=>{
  const pool=field.filter(r=>valid(metric(r))).sort((a,b)=>(low?1:-1)*(metric(a)-metric(b)));
  const best=pool.length?metric(pool[0]):null;
  const winners=pool.filter(r=>metric(r)===best&&(low||best>0));
  return {label,winners:winners.map(r=>({id:r.d.pilotId,...explain(best,r)}))};
 });
}
