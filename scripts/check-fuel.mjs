import assert from 'node:assert/strict';
import {newSeason} from '../season.js';
import {fuelData} from '../fuel-data.js';
import {fuelSample,hasFuel} from '../fuel.js';

const [aus,chn,next]=newSeason.races;
const read=(event,id,lap)=>fuelSample(event,event.telemetry.drivers.find(d=>d.pilotId===id),lap);
for(const event of newSeason.races.filter(hasFuel)){
 const {drivers}=event.telemetry;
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
assert.equal(hasFuel(next),false);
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
console.log('Fuel readings, lap selection and missing data verified.');
