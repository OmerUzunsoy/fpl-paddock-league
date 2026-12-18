import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {newSeason} from '../season.js';
import {currentPilots} from '../roster.js';
import {buildSeasonRatings} from '../driver-ratings.js';

const event=newSeason.races.find(e=>e.id==='bahreyn');
const rows=event.results.filter(r=>r.session==='Sıralama');
const read=file=>JSON.parse(readFileSync(new URL('../'+file,import.meta.url)));
const run=read('bahreyn-q.json'),lines=read('bahreyn-xyz.json');
assert.deepEqual([run.track,run.type,run.length,rows.length,run.drivers.length],[3,8,5408,10,10]);
assert.equal(new Set(rows.map(r=>r.pilotId)).size,10);
const ratings=buildSeasonRatings(currentPilots,newSeason.races.filter(e=>e.round<4).concat({...event,results:rows}));
for(const [i,r] of rows.entries()){
 const d=run.drivers[i];
 assert.deepEqual([r.name,r.team,r.bestLapMs,r.position,r.gapMs,r.points],[d.name,d.team,d.ms,i+1,d.ms-87341,0]);
 assert.equal(d.series.at(-1)[0],r.bestLapMs);
 assert.ok(Math.abs(d.sector.reduce((a,b)=>a+b)-d.ms)<=1);
 for(const trace of [lines[r.pilotId],d.charge,d.ersKJ,d.series])assert.equal(trace.length,run.map.length);
 assert.deepEqual(ratings.get(r.pilotId).history.at(-1).marks.map(m=>m.weight),[0,0,0,0,1,0,0,0]);
}
console.log('Bahrain qualifying, 10 laps, 3D lines and single-session ratings verified.');
