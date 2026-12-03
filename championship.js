const racePoints = [25,18,15,12,10,8,6,4,2,1];
const sprintPoints = [8,7,6,5,4,3,2,1];
const sampleSize = 20000;
const recentRaceCount = 8;

function randomSequence(seed) {
 return () => {
  seed=(Math.imul(1664525,seed)+1013904223)>>>0;
  return (seed+1)/4294967297;
 };
}

export function championshipForecast({standings,results,reviews,remaining,bans=[]}) {
 if(!standings.length || !remaining.length)return null;
 const sessions=remaining.flatMap(r=>r.hasSprint ? [
  {round:r.round,points:sprintPoints,sprint:true},{round:r.round,points:racePoints,sprint:false}
 ]:[{round:r.round,points:racePoints,sprint:false}]);
 const maximum=sessions.reduce((sum,s)=>sum+s.points[0],0);
 const candidates=standings.filter(p=>p.points+maximum>=standings[0].points);
 const events=Array.from(new Set(results.filter(r=>r.session==='Yarış').map(r=>r.round)))
  .sort((a,b)=>b-a).slice(0,recentRaceCount);
 const weights=new Map(events.map((round,i)=>[round,.88**i]));
 const field=standings.filter(p=>p.team&&Number.isInteger(p.seat)&&p.rosterStatus!=='reserve').map(p=>{
  const history=results.filter(r=>r.name===p.name&&r.session==='Yarış'&&weights.has(r.round));
  let entries=0, finishes=0, observations=0, points=0;
  for(const row of history){
   const w=weights.get(row.round);
   observations+=w;
   if(!['DNS','DNP','WD'].includes(row.status))entries+=w;
   if(row.status==='FIN'||row.classified){
    finishes+=w;
    points+=row.points*w;
   }
  }
  let ratingTotal=0, ratingWeight=0;
  for(const review of reviews){
   const w=weights.get(review.round);
   const score=review.assessments.find(a=>a.pilotId===p.id)?.score;
   if(w&&score!=null){
    ratingTotal+=score*w;
    ratingWeight+=w;
   }
  }
  const form=(points+9)/(finishes+1.2);
  const rating=(ratingTotal+8)/(ratingWeight+1);
  return {
   id:p.id,
   strength:Math.exp((form-10)/6.5+(rating-8)*.35),
   finishChance:(finishes+4.5)/(entries+5),
   startChance:(entries+4.5)/(observations+5),
   excludedRounds:new Set(bans.filter(b=>b.name===p.name&&b.type==='Men'&&b.status==='scheduled')
    .map(b=>b.targetRound))
  };
 });

 const random=randomSequence(0x46504c+events[0]);
 const wins=new Map(candidates.map(p=>[p.id,0]));
 let ties=0;
 for(let i=0;i<sampleSize;i++){
  const totals=new Map(candidates.map(p=>[p.id,p.points]));
  for(const {round,points,sprint} of sessions){
   const finishing=[];
   for(const p of field){
    if(!sprint&&p.excludedRounds.has(round))continue;
    if(random()>=p.startChance||random()>=p.finishChance)continue;
    finishing.push({id:p.id, order:-Math.log(random())/p.strength});
   }
   finishing.sort((a,b)=>a.order-b.order);
   for(const [pos,p] of finishing.slice(0,points.length).entries()){
    if(totals.has(p.id))totals.set(p.id,totals.get(p.id)+points[pos]);
   }
  }
  const high=Math.max(...totals.values());
  const leaders=[...totals].filter(([,score])=>score===high);
  if(leaders.length>1)ties++;
  else{
   const [[id]]=leaders;
   wins.set(id,wins.get(id)+1);
  }
 }

 return {
  remaining,maximum,sampleSize,historyLength:events.length,tying:100*ties/sampleSize,
  candidates:candidates.map(p=>({...p,chance:100*wins.get(p.id)/sampleSize}))
 };
}
