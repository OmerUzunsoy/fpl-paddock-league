import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {newSeason} from '../season.js';
import {ghostClock} from '../ghost.js';
import {traceColors} from '../lap-analysis.js';

let pairs=0,energy=0;
for(const event of newSeason.races)for(const path of event.traces||[]){
 const run=JSON.parse(readFileSync(new URL('../'+path,import.meta.url)));
 const last=run.map.length-1;
 const clocks=run.drivers.map(d=>{
  const c=ghostClock(d,last);
  assert.equal(c.index(0),0);
  assert.equal(c.index(d.ms),last);
  let lastPosition=-1;
  for(let ms=0;ms<=d.ms;ms+=50){
   const pos=c.index(ms);
   if(pos==null)continue;
   assert.ok(pos>=lastPosition&&pos<=last);
   lastPosition=pos;
  }
  if(d.charge){
   energy++;
   assert.equal(d.charge.length,last+1);
   assert.equal(d.ersKJ.length,last+1);
   assert.ok(d.charge.every(x=>x>=0&&x<=100));
   assert.ok(d.ersKJ.every((v,i)=>v>=0&&(!i||v>=d.ersKJ[i-1])));
  }
  return c;
 });
 for(const [i,a] of run.drivers.entries())for(const [j,b] of run.drivers.entries()){
  if(i>=j)continue;
  assert.equal(new Set(traceColors([a,b])).size,2);
  const t=Math.min(a.ms,b.ms);
  assert.equal(clocks[a.ms<=b.ms?i:j].index(t),last);
  pairs++;
 }
}
console.log(pairs,'driver pairs,',energy,'energy traces checked');
