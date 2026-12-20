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
const ratings=buildSeasonRatings(currentPilots,newSeason.races.filter(e=>e.round<4).concat({...event,results:rows}),new Map());
for(const [i,r] of rows.entries()){
 const d=run.drivers[i];
 assert.deepEqual([r.name,r.team,r.bestLapMs,r.position,r.gapMs,r.points],[d.name,d.team,d.ms,i+1,d.ms-87341,0]);
 assert.equal(d.series.at(-1)[0],r.bestLapMs);
 assert.ok(Math.abs(d.sector.reduce((a,b)=>a+b)-d.ms)<=1);
 for(const trace of [lines[r.pilotId],d.charge,d.ersKJ,d.series])assert.equal(trace.length,run.map.length);
 assert.deepEqual(ratings.get(r.pilotId).history.at(-1).marks.map(m=>m.weight),[0,0,0,0,1,0,0,0]);
}
console.log('Bahrain qualifying, 10 laps, 3D lines and single-session ratings verified.');

const race=event.telemetry,drivers=race.drivers;
const laps=read('bahreyn-yaris.json'),coords=read('bahrain-race-xyz.json');
assert.equal(event.completed,true);
assert.equal(race.totalLaps,57);
assert.deepEqual(drivers.map(d=>d.pilotId),['p3','p9','p6','p10','p4','p7','p1','efe-yilmaz','p27','p8','p2','p5','p32']);
assert.deepEqual(drivers.map(d=>d.grid),[2,4,3,8,6,7,1,12,13,10,11,5,9]);
assert.deepEqual(drivers.map(d=>d.finishTime),['1:34:01.081','+0.655','+4.153','+16.859','+19.384','+21.631','+24.396','+28.776','+1 tur','+2 tur','+4 tur','DNF · Tur 37','DNF · Tur 12']);
assert.deepEqual(drivers.map(d=>d.points),[25,18,15,12,10,8,6,4,2,1,0,0,0]);
assert.deepEqual(drivers.map(d=>d.pitStops),[3,2,2,3,2,4,3,3,4,3,2,1,3]);
assert.deepEqual(drivers.map(d=>d.gamePenaltySeconds),[3,0,3,3,9,6,3,15,3,6,0,3,27]);
assert.deepEqual(drivers.map(d=>d.bestLapMs),[90586,91079,91150,91657,91172,91732,89802,91079,92562,93831,99231,93917,97512]);
for(const d of drivers){
 assert.equal(d.laps.length,d.lapsCompleted-Number(d.pilotId==='p8'));
 assert.equal(d.laps[d.bestLapNumber-1][1],d.bestLapMs);
 assert.equal(coords[d.pilotId].length,laps.map.length);
 assert.equal(laps.drivers.find(l=>l.name===d.name).ms,d.bestLapMs);
 if(d.totalMs)assert.ok(Math.abs(d.laps.reduce((s,l)=>s+l[1],0)+d.gamePenaltySeconds*1000-d.totalMs)<60);
}
console.log('Bahrain classification and race telemetry verified.');
