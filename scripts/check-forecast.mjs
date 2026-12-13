import assert from 'node:assert/strict';
import {buildForecast} from '../forecast.js';
import {simulate} from '../title-worker.js';
import {currentTeams,currentPilots} from '../roster.js';
import {newSeason} from '../season.js';
import {earned} from '../form.js';

const sum=values=>values.reduce((a,b)=>a+b,0);
const byPoints=(a,b)=>b.points-a.points;
const scored=(rows,team,events)=>rows.map(p=>({...p,
 points:sum(events.map(e=>earned(e,p,team)))})).sort(byPoints);
function model(events){
 return buildForecast(events,scored(currentPilots,false,events),scored(currentTeams,true,events));
}
const {races}=newSeason;
const {input,next}=model(races);
const result=simulate(input);
assert.deepEqual(simulate(input),result);
assert.equal(result.runs,5000);
for(const shares of [result.drivers,result.constructors]){
 assert.ok(Math.abs(sum(shares)-result.runs)<.0001);
}
assert.ok(input.grid.every(p=>p.weight>0&&p.finish>=0&&p.finish<=1&&p.team>=0));
assert.ok(result.next.every(r=>r.wins<=r.podiums&&r.podiums<=r.topFive&&r.topFive<=result.runs));
if(next){
 assert.equal(sum(result.next.map(r=>r.wins)),result.runs);
 const first=currentPilots[0];
 const fake={pilotId:first.id,name:first.name,team:first.team,position:1,status:'FIN'};
 const partial=races.map(e=>e!==next?e:{...e,hasSprint:true,results:[{...fake,session:'Sprint',points:8}]});
 const afterSprint=model(partial);
 assert.equal(next.id,afterSprint.next.id);
 assert.equal(sum(afterSprint.input.grid.map(p=>p.pts)),sum(input.grid.map(p=>p.pts))+8);
 assert.equal(sum(afterSprint.input.teams),sum(input.teams)+8);
 const afterGP=model(partial.map(e=>e.id!==next.id?e:{...e,completed:true,results:[...e.results,{...fake,session:'Yarış',points:25}]}));
 assert.notEqual(afterGP.next?.id,next.id);
 assert.equal(afterGP.input.sessions.length,afterSprint.input.sessions.length-1);
 assert.equal(sum(afterGP.input.teams),sum(afterSprint.input.teams)+25);
}
const tied=simulate({grid:[0,1].map(team=>({team,pts:10})),teams:[10,10],sessions:[],seed:42});
assert.deepEqual(tied.drivers,[2500,2500]);
assert.deepEqual(tied.constructors,[2500,2500]);
console.log('Simulation totals, scoring changes, next round and ties verified.');
