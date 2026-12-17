import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {newSeason} from '../season.js';
import {forms} from '../form.js';
import {decisions} from '../discipline.js';
const jp=newSeason.races.find(e=>e.id==='japonya');
const field=jp.telemetry.drivers;
assert.equal(jp.completed,true);
assert.equal(jp.telemetry.totalLaps,53);
assert.equal(field.length,13);
assert.equal(jp.results.filter(x=>x.session==='Sıralama').length,14);
assert.deepEqual(field.filter(x=>x.status==='FIN').map(x=>x.pilotId),['p3','p6','p1','p2','p10','p4','p27','p8']);
assert.deepEqual(field.map(x=>x.points),[25,18,15,12,10,8,6,4,0,0,0,0,0]);
assert.equal(field[4].totalMs-field[3].totalMs,205);
for(const x of field){
 assert.equal(x.laps.length,x.lapsCompleted);
 assert.equal(x.laps[x.bestLapNumber-1][1],x.bestLapMs);
 const sanction=decisions.find(d=>d.round===3&&d.pilotId===x.pilotId);
 assert.equal(x.fiaSeconds+x.gridPenalty,sanction?parseInt(sanction.action):0);
 if(x.status==='FIN'){
  assert.equal(x.rawMs+(x.fiaSeconds+x.gamePenaltySeconds)*1000,x.totalMs);
  assert.ok(Math.abs(x.rawMs-x.laps.reduce((s,l)=>s+l[1],0))<60);
 }else assert.equal(x.totalMs,null);
}
assert.equal(forms.get('japonya').find(x=>x.d.pilotId==='p10').penaltySeconds,8);
const json=f=>JSON.parse(readFileSync(new URL('../'+f,import.meta.url)));
const run=json('japonya-yaris.json'),paths=json('suzuka-race-xyz.json');
assert.equal(run.drivers.length,12);
for(const t of run.drivers){
 const x=field.find(d=>d.name===t.name);
 assert.equal(t.ms,x.bestLapMs);
 assert.equal(paths[x.pilotId].length,t.series.length);
 assert.equal(t.series.at(-1)[0],t.ms);
}
console.log('Suzuka classification, timing, sanctions and 3D telemetry verified');
