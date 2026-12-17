const limit=(x,min,max)=>Math.max(min,Math.min(max,x));
const elapsed=ms=>{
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
export const controls=`<div class="ghost-bar">
 <div class="ghost-title">Hayalet tur <small>BETA</small></div>
 <div class="ghost-buttons">
  <button type="button" data-play>▶ Oynat</button>
  <button type="button" data-rewind aria-label="Başa dön" title="Başa dön">↺</button>
  <select aria-label="Oynatma hızı" data-rate><option value=".5">0,5×</option><option value="1" selected>1×</option><option value="2">2×</option><option value="4">4×</option></select>
  <output data-elapsed>0:00.000</output>
 </div>
</div>`;
export function ghostPlayer(board,run,pair,col,inspect,getRange){
 const get=s=>board.querySelector(s);
 const last=run.map.length-1;
 const clocks=pair.map(d=>ghostClock(d,last));
 const play=get('[data-play]'),speed=get('[data-rate]'),clock=get('[data-elapsed]');
 const svg=get('.trace-map svg');
 const r=Math.max(svg.viewBox.baseVal.width,svg.viewBox.baseVal.height)*.019;
 const cars=pair.map((d,n)=>{
  const sign=n?1:-1;
  svg.insertAdjacentHTML('beforeend',`<g class="ghost-car" fill="${col[n]}" stroke="#101118" stroke-width="${r*.2}">
   <path d="M0 0v${sign*r*2}" stroke="${col[n]}" stroke-width="${r*.26}"/>
   <circle r="${r*(n ? .48 : .9)}"/>
   <circle cy="${sign*r*2.28}" r="${r*1.15}"/>
   <text y="${sign*r*2.28+r*.48}" font-family="system-ui" font-size="${r*1.4}" font-weight="900" text-anchor="middle" fill="#fff" stroke-width="${r*.22}" paint-order="stroke">${n?'B':'A'}</text></g>`);
  return svg.lastElementChild;
 });
 let ms=0,frame=0,then=0,shown=-1;
 const timeAt=(i,end=false)=>{
  const vals=clocks.map(c=>c.times[i]).filter(Number.isFinite);
  return vals.length?(end?Math.max(...vals):Math.min(...vals)):null;
 };
 function stop(){
  cancelAnimationFrame(frame);frame=0;
  play.textContent='▶ Oynat';
 }
 function render(t,follow){
  ms=t;
  clock.textContent=elapsed(t);
  const [lo,hi]=getRange();
  const indices=clocks.map(c=>c.index(t));
  const diff=indices.includes(null)?null:(indices[0]-indices[1])*run.step;
  const delta=get('[data-separation]');
  delta.textContent=diff==null?'—':Math.abs(diff)<.05?'Eşit':(diff>0?'A':'B')+' · '+Math.abs(diff).toFixed(1).replace('.',',')+' m önde';
  delta.className=!diff?'':diff>0?'c0':'c1';
  const distances=indices.map((v,n)=>{
   const car=cars[n];
   car.style.display=v==null?'none':'';
   if(v==null)return '—';
   const i=Math.min(last-1,Math.floor(v)),part=v-i;
   const [x,y]=run.map[i].map((p,k)=>p+(run.map[i+1][k]-p)*part);
   car.setAttribute('transform',`translate(${x} ${y})`);
   return t>=pair[n].ms?'Finiş':Math.round(Math.min(run.length,v*run.step)).toLocaleString('tr-TR')+' m';
  });
  get('[data-distance]').textContent=distances[0]+'  /  '+distances[1];
  if(follow&&indices.some(Number.isFinite)){
   const i=limit(Math.round(Math.max(...indices.filter(Number.isFinite))),lo,hi);
   if(i!==shown){shown=i;inspect(i,true)}
  }
 }
 function seek(i){
  stop();shown=i;
  const t=timeAt(i);
  if(t!=null)render(t,false);
  else {cars.forEach(c=>c.style.display='none');clock.textContent='—';get('[data-separation]').textContent='—';get('[data-distance]').textContent='Veri yok'}
 }
 function tick(now){
  const finish=timeAt(getRange()[1],true);
  const t=Math.min(finish,ms+(now-then)*Number(speed.value));
  then=now;render(t,true);
  if(t>=finish)stop();else frame=requestAnimationFrame(tick);
 }
 function rewind(){
  stop();shown=-1;render(timeAt(getRange()[0])??0,true);
 }
 play.onclick=()=>{
  if(frame)return stop();
  const [lo,hi]=getRange();
  if(ms>=timeAt(hi,true)||ms<timeAt(lo))rewind();
  play.textContent='Ⅱ Duraklat';then=performance.now();frame=requestAnimationFrame(tick);
 };
 get('[data-rewind]').onclick=rewind;
 return {seek,stop,get playing(){return !!frame}};
}
