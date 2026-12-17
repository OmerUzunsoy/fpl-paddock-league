const limit=(x,min,max)=>Math.max(min,Math.min(max,x));
export const elapsed=ms=>{
 const t=Math.floor(ms);
 return Math.floor(t/60000)+':'+String(Math.floor(t/1000)%60).padStart(2,'0')+'.'+String(t%1000).padStart(3,'0');
};

// Map each driver's clock to fractional sample indices. Only bridge small gaps.
export function ghostClock(driver,last){
 const times=driver.series.map(row=>row?.[0]??null);
 times[0]=0;times[last]=driver.ms;
 let prev=0;
 for(let i=1;i<=last;i++){
  if(times[i]==null)continue;
  if(i-prev<=21)for(let j=prev+1;j<i;j++)times[j]=times[prev]+(times[i]-times[prev])*(j-prev)/(i-prev);
  prev=i;
 }
 const valid=times.flatMap((t,i)=>t==null?[]:[i]);
 function index(t){
  if(t<=0)return 0;
  if(t>=driver.ms)return last;
  let l=0,h=valid.length-1;
  while(h-l>1){
   const m=(l+h)>>1;
   if(times[valid[m]]<=t)l=m;else h=m;
  }
  const a=valid[l],b=valid[h];
  if(b-a>1)return null;
  return a+(t-times[a])/Math.max(1,times[b]-times[a]);
 }
 return {times,index};
}
export const controls=`<div class="ghost-buttons">
  <button type="button" data-play>▶ Oynat</button>
  <button type="button" data-rewind aria-label="Başa dön" title="Başa dön">↺</button>
  <select aria-label="Oynatma hızı" data-rate><option value=".5">0,5×</option><option value="1" selected>1×</option><option value="2">2×</option><option value="4">4×</option></select>
  <output data-elapsed>0:00.000</output>
</div>`;
export function chartPlayer(board,run,pair,inspect,getRange){
 const get=s=>board.querySelector(s);
 const last=run.map.length-1;
 const play=get('[data-play]'),speed=get('[data-rate]'),clock=get('[data-elapsed]');
 const clocks=pair.map(d=>ghostClock(d,last));
 const time=i=>Math.min(...clocks.map(c=>c.times[i]??Infinity));
 let ms=0,frame=0,then=0,shown=-1;
 function stop(){cancelAnimationFrame(frame);frame=0;play.textContent='▶ Oynat'}
 function seek(i){
  stop();shown=i;ms=time(i);
  clock.textContent=Number.isFinite(ms)?elapsed(ms):'—';
 }
 function tick(now){
  const [lo,hi]=getRange(),finish=time(hi);
  ms=Math.min(finish,ms+(now-then)*Number(speed.value));then=now;
  const i=limit(Math.round(Math.max(...clocks.map(c=>c.index(ms)??lo))),lo,hi);
  if(i!==shown){shown=i;inspect(i,true)}
  clock.textContent=elapsed(ms);
  if(ms>=finish||ms>=Math.max(...pair.map(d=>d.ms)))stop();else frame=requestAnimationFrame(tick);
 }
 function rewind(){const i=getRange()[0];seek(i);inspect(i,true)}
 play.onclick=()=>{
  if(frame)return stop();
  if(ms>=time(getRange()[1]))rewind();
  play.textContent='Ⅱ Duraklat';then=performance.now();frame=requestAnimationFrame(tick);
 };
 get('[data-rewind]').onclick=rewind;
 return {seek,stop,get playing(){return !!frame}};
}
