import assert from 'node:assert/strict';
import {newSeason} from '../season.js';
import {fuelData} from '../fuel-data.js';
import {fuelSample,hasFuel,fuelDelta} from '../fuel.js';
import {ratingRows} from '../driver-ratings.js';

const [aus,chn,jpn,bhr,jed,next]=newSeason.races;
const read=(event,id,lap)=>fuelSample(event,event.telemetry.drivers.find(d=>d.pilotId===id),lap);
for(const event of newSeason.races.filter(hasFuel)){
 const {drivers}=event.telemetry;
 const clean=new Map(ratingRows.get(event.id).map(r=>[r.d.pilotId,r.timed]));
 for(const d of drivers){
  for(const lap of [null,1,30,event.telemetry.totalLaps]){
   const a=fuelDelta(event,d,drivers[0],lap,clean);
   const b=fuelDelta(event,drivers[0],d,lap,clean);
   if(!a){assert.equal(b,null);continue}
   assert.equal(a.ms+b.ms,0);
   assert.ok(a.count>0&&a.count<=d.lapsCompleted);
   if(lap!=null)assert.equal(a.count,1);
  }
 }
 for(const [id,samples] of Object.entries(fuelData[event.id])){
  const d=drivers.find(r=>r.pilotId===id);
  assert.ok(d);
  assert.ok(samples.length<=d.lapsCompleted+(d.status==='DNF'?2:1));
  for(const pair of samples.filter(Boolean)){
   assert.ok(pair.every(Number.isInteger)&&pair[0]>0&&pair[0]<=11000);
  }
  const finish=read(event,id);
  if(finish.end)assert.equal(finish.used,finish.start[0]-finish.end[0]);
  assert.equal(read(event,id,d.lapsCompleted+1).end,null);
 }
}
assert.ok(hasFuel(bhr));
assert.ok(hasFuel(jed));
assert.equal(hasFuel(next),false);
assert.equal(hasFuel(jpn),true);
assert.equal(read(jpn,'p2').used,null);
assert.deepEqual(read(jpn,'p1').start,[10498,225]);
assert.deepEqual(read(chn,'p1').start,[10889,447]);
assert.deepEqual(read(chn,'p1').end,[1445,797]);
assert.equal(read(chn,'p1').used,9444);
assert.equal(read(chn,'p6').start[1],-63);
assert.equal(read(chn,'p10').label,'Son ölçüm · 17. tur');
assert.equal(read(chn,'p10',17).label,'Yarış dışı');
assert.equal(read(chn,'emir-yaltirak',55).label,'Yarış bitti');
assert.equal(read(aus,'asim-cakir').start,undefined);
assert.equal(read(aus,'efe-candan').used,null);
assert.equal(fuelSample(aus,aus.telemetry.nonStarters[0]).label,'Start almadı');
const [umut,omer,arda]=chn.telemetry.drivers;
const clean=new Map(ratingRows.get('cin').map(r=>[r.d.pilotId,r.timed]));
assert.equal(fuelDelta(chn,omer,umut,null,clean).ms,346);
assert.equal(fuelDelta(chn,omer,umut,null,clean).count,43);
assert.equal(fuelDelta(chn,omer,arda,null,clean).ms,244);
assert.equal(fuelDelta(chn,omer,umut,30,clean).ms,383);
assert.equal(fuelDelta(chn,chn.telemetry.drivers.at(-1),umut,17,clean),null);
assert.equal(fuelDelta(aus,aus.telemetry.drivers[1],aus.telemetry.drivers[0],52,clean),null);
console.log('Fuel readings, lap selection and missing data verified.');
