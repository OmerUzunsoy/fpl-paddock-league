import assert from 'node:assert/strict';
import {currentPilots,academyPilots} from '../roster.js';
import {newSeason} from '../season.js';
import {weights,overall,buildSeasonRatings,ratingRows} from '../driver-ratings.js';

const pilots=[...currentPilots,...academyPilots];
const ratings=buildSeasonRatings(pilots,newSeason.races);
assert.equal(ratings.size,pilots.length);
assert.deepEqual(weights,[20,20,15,10,15,10,5,5]);
const initial=Array(8).fill(65);
for(let i=0;i<8;i++)assert.ok(overall(initial.with(i,85))>65);
assert.deepEqual(buildSeasonRatings(pilots,newSeason.races.toReversed()),ratings);
for(const row of buildSeasonRatings(pilots,[]).values()){
 assert.deepEqual(row.attributes,initial);
 assert.equal(row.current,65);
}
for(const r of ratings.values()){
 let prev=initial;
 const samples=initial.map(()=>[]);
 for(const e of r.history){
  assert.deepEqual(e.before,prev);
  assert.equal(e.previous,overall(prev));
  assert.equal(e.current,overall(e.attributes));
  assert.equal(e.delta,e.current-e.previous);
  assert.equal(e.marks.length,8);
  e.marks.forEach(({value,weight},i)=>{
   if(weight){
    assert.ok(Number.isFinite(value)&&value>=0&&value<=99);
    samples[i].unshift({weight,value});
   }else{
    assert.equal(value,null);
    assert.equal(e.attributes[i],prev[i]);
   }
   assert.equal(e.attributes[i],Math.round(samples[i].reduce((s,m,k)=>s+m.value*m.weight*(k<3?1:.5),195)/samples[i].reduce((s,m,k)=>s+m.weight*(k<3?1:.5),3)));
  });
  prev=e.attributes;
 }
 assert.deepEqual(r.attributes,prev);
 assert.equal(r.current,overall(prev));
}
// Season 2 opening rounds. DNS leaves qualifying intact. DNP gives no qualifying score.
const early=buildSeasonRatings(pilots,newSeason.races.filter(e=>e.round<=2));
const factors=(id,gp)=>early.get(id).history.find(e=>e.id===gp).marks.map(m=>m.weight);
assert.deepEqual(factors('p1','avustralya'),[0,0,0,0,1,0,0,0]);
assert.equal(factors('p3','avustralya')[4],0);
assert.deepEqual(factors('p3','cin'),[1,1.3,1,1,1.3,1,1,0]);
assert.deepEqual(factors('p27','cin'),[0,.3,0,0,0,0,0,0]);
assert.equal(ratingRows.get('avustralya').find(r=>r.d.pilotId==='efe-candan').timed.size,10);
assert.equal(factors('p2','avustralya')[1],0);
assert.equal(ratings.get('p1').history.find(e=>e.id==='japonya').marks[7].weight,1);
assert.equal(ratings.get('p2').history.find(e=>e.id==='japonya').marks[7].weight,0);
const repeat=[...Array(5)].map((_,i)=>({...newSeason.races[1],round:i+1}));
const sample=buildSeasonRatings(pilots,repeat).get('p3').history;
assert.match(sample[1].marks[1].note,/Takım arkadaşının/);
assert.equal(sample[4].attributes[0],Math.round((65*3+sample[0].marks[0].value*4)/7));
console.log('Checked eight attributes and history for',ratings.size,'drivers.');
