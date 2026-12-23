import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {newSeason} from '../season.js';
import {buildSeasonRatings} from '../driver-ratings.js';
import {currentPilots} from '../roster.js';
const event=newSeason.races.find(e=>e.id==='suudi-arabistan');
const q=event.results.filter(d=>d.session==='Sıralama');
const drivers=event.telemetry.drivers;
assert.equal(event.completed,true);
assert.equal(event.telemetry.totalLaps,50);
assert.deepEqual(q.map(d=>d.gapMs),[0,304,348,460,790,1318,1813,2314,3558,4639,19933]);
assert.deepEqual(q.map(d=>d.pilotId),drivers.toSorted((a,b)=>a.grid-b.grid).slice(0,11).map(d=>d.pilotId));
assert.deepEqual(drivers.map(d=>d.pilotId),['p1','p3','p9','p6','p5','p27','p2','p8','emir-yaltirak','p10','p7','efe-yilmaz']);
assert.deepEqual(drivers.map(d=>d.points),[25,18,15,12,10,8,6,4,2,1,0,0]);
assert.deepEqual(drivers.map(d=>d.gamePenaltySeconds),[0,3,0,0,3,3,9,6,3,6,3,0]);
assert.deepEqual(drivers.filter(d=>d.gridPenalty).map(d=>[d.pilotId,d.gridPenalty,d.fiaSeconds]),[['p7',5,0]]);
assert.equal(drivers[7].team,'Ferrari');
assert.equal(drivers[9].status,'DNF');
assert.deepEqual(event.traces,['suudi-arabistan-yaris.json']);
const read=file=>JSON.parse(readFileSync(new URL('../'+file,import.meta.url)));
const run=read(event.traces[0]),xyz=read(event.coordinates['Yarış']);
const ratings=buildSeasonRatings(currentPilots,newSeason.races);
for(const d of drivers){
 assert.equal(d.laps.length,d.lapsCompleted);
 const lap=run.drivers.find(t=>t.name===d.name);
 assert.equal(lap.series.at(-1)[0],d.bestLapMs);
 assert.equal(xyz[d.pilotId].length,run.map.length);
 assert.equal(lap.series.length,run.map.length);
 if(d.totalMs)assert.ok(Math.abs(d.laps.reduce((s,l)=>s+l[1],0)+d.gamePenaltySeconds*1000-d.totalMs)<60);
 if(d.pilotId!=='p8')assert.equal(ratings.get(d.pilotId).history.at(-1).round,5);
}
console.log('Cidde verified');

