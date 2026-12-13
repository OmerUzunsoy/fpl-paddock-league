// SessionHistory's endLap is zero-based. 255 (or null in converted files)
// denotes the final set. Count each recorded lap only once, including for DNFs.
export function averages(driver,cleanNumbers){
 const recorded=driver.laps.filter(([n,ms])=>n<=driver.lapsCompleted&&Number.isFinite(ms)&&ms>0);
 const laps=recorded.filter(([n])=>!cleanNumbers||cleanNumbers.has(n));
 const group=(from,to,visual)=>{
  const times=laps.filter(([n])=>n>=from&&n<=to);
  return {from,to,visual,count:times.length,ms:times.length?
   Math.round(times.reduce((sum,r)=>sum+r[1],0)/times.length):null};
 };
 const total=group(1,driver.lapsCompleted);
 const sets=[];
 let from=1;
 for(const stint of driver.stints||[]){
  const to=stint.endLap==null||stint.endLap===255?driver.lapsCompleted:Math.min(driver.lapsCompleted,stint.endLap+1);
  if(to<from)continue;
  sets.push(group(from,to,stint.visual));
  from=to+1;
 }
 if(from<=driver.lapsCompleted)sets.push(group(from,driver.lapsCompleted));
 return {total,sets};
}
