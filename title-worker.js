// One shared finishing order per session for both championships. No network or tracking.
self.onmessage=({data:{grid,teams,sessions,seed}})=>{
 const runs=5000;
 const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)+1)/4294967297;
 const drivers=grid.map(()=>0),constructors=teams.map(()=>0);
 const order=grid.map((p,i)=>({i,team:p.team,weight:p.weight,finish:p.finish,key:0}));
 function credit(scores,wins){
  const best=Math.max(...scores);
  const tied=scores.filter(s=>s===best).length;
  scores.forEach((v,i)=>{if(v===best)wins[i]+=1/tied});
 }
 for(let k=0;k<runs;k++){
  const a=grid.map(p=>p.pts),b=teams.slice();
  for(const points of sessions){
   for(const p of order)p.key=rand()<p.finish?-Math.log(rand())/p.weight:Infinity;
   order.sort((x,y)=>x.key-y.key);
   for(let i=0;i<Math.min(order.length,points.length);i++){
    const p=order[i];if(!Number.isFinite(p.key))break;
    a[p.i]+=points[i];b[p.team]+=points[i];
   }
  }
  credit(a,drivers);credit(b,constructors);
 }
 self.postMessage({drivers,constructors,runs});
};
