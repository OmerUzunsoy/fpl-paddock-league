import assert from 'node:assert/strict';
import {averages} from '../lap-averages.js';
import {awards,formFor,forms,rounds,rowsOf} from '../form.js';
import {traceColors} from '../lap-analysis.js';
import {currentPilots} from '../roster.js';

let count=0;
for(const event of rounds){
 const field=forms.get(event.id);
 assert.equal(awards(event).length,event.passes?8:7);
 for(const {d,timed,scores} of field){
  for(const clean of [undefined,timed]){
   const {sets,total}=averages(d,clean);
   const laps=d.laps.filter(([n,ms])=>ms>0&&n<=d.lapsCompleted&&(!clean||clean.has(n)));
   assert.equal(total.count,laps.length);
   assert.equal(sets.reduce((sum,s)=>sum+s.count,0),total.count);
   assert.equal(total.ms,laps.length?Math.round(laps.reduce((s,l)=>s+l[1],0)/laps.length):null);
   assert.equal(sets.at(-1)?.to??0,d.lapsCompleted);
   assert.ok(sets.every((s,i)=>s.from===(sets[i-1]?.to??0)+1));
  }
  assert.ok(scores.every(v=>v===null||Number.isFinite(v)&&v>=0&&v<=100));
  count++;
 }
}
const china=rounds.find(e=>e.id==='cin');
const prizes=awards(china);
const defense=prizes.find(a=>a.label==='En iyi savunma').winners[0];
assert.equal(defense.rival,'p1');
assert.match(defense.reason,/Ömer Uzunsoy/);
assert.ok(prizes.every(p=>p.winners.every(w=>w.detail&&w.reason&&!w.reason.includes('undefined'))));
assert.match(prizes.find(a=>a.label==='Lastik yönetimi').winners[0].detail,/%27,64 daha az/);
const [redBull,mclaren]=['Red Bull','McLaren'].map(team=>({team}));
assert.deepEqual(traceColors([redBull,mclaren]),['#4285ff','#ff982e']);
assert.deepEqual(traceColors([mclaren,redBull]),['#ff982e','#4285ff']);
assert.equal(new Set(traceColors([redBull,redBull])).size,2);
const winner=china.telemetry.drivers.find(d=>d.position===1);
const {total,sets}=averages(winner);
assert.deepEqual([total.count,total.ms],[56,103868]);
assert.deepEqual(sets.map(s=>s.count),[17,39]);
const aus=rounds.find(e=>e.id==='avustralya');
const dns=currentPilots.find(p=>p.id==='p1');
assert.equal(rowsOf(aus,'Yarış').find(r=>r.name===dns.name).status,'DNS');
const scores=formFor(dns,[aus]);
assert.ok(scores[4]>0&&scores[0]===null);
assert.deepEqual(averages({lapsCompleted:3,laps:[[1,100],[2,110],[3,90],[4,999]],stints:[{endLap:0},{endLap:null}]}).sets.map(s=>s.ms),[100,100]);
console.log(count+' pilot starts checked, including retirements and clean-lap filters.');

import {paddock} from '../paddock.js';
import {buildSeasonRatings} from '../driver-ratings.js';
const pair=currentPilots.filter(p=>['p1','p3'].includes(p.id));
const stub=()=>'';
const studio=paddock({drivers:pair,ratings:buildSeasonRatings(pair,rounds),nameOf:n=>pair.find(p=>p.name===n)?.displayName||n,esc:n=>n,portrait:stub,teamLogo:stub,heading:stub,raceFlag:stub});
const comparison=studio.compare('p1','p3');
assert.doesNotMatch(comparison,/NaN|Infinity/);
for(const html of [comparison,studio.compare('p3','p1','japonya')]){
 assert.ok(html.includes('<b>Arda Kılıç</b> tur başına <b>0.779 saniye</b> daha hızlı.'));
}
assert.doesNotMatch(studio.compare('p1','p3','avustralya'),/duel-gap/);
assert.match(comparison,/1:33\.266<\/strong><span>Japonya · 40 ortak tur<\/span><strong class="ahead">1:32\.487/);
assert.match(comparison,/1:38\.018<\/strong><span>Çin · 39 ortak tur<\/span><strong class="ahead">1:37\.889/);
assert.match(comparison,/—<\/strong><span>Avustralya · 0 ortak tur<\/span><strong class="">—/);
const bahrain=studio.compare('p1','p3','bahreyn');
for(const html of [comparison,bahrain]){
 assert.match(html,/1<\/strong><span>Pole pozisyonu<\/span>/);
}
assert.match(bahrain,/value="bahreyn" selected/);
assert.match(bahrain,/1<\/strong><span>Sıralama düellosu<\/span><strong class="">0/);
assert.match(bahrain,/Bahreyn · [1-9]\d* ortak tur/);
assert.doesNotMatch(bahrain,/NaN/);
assert.match(studio.compare('p3','p1','bahreyn'),/Pole pozisyonu<\/span><strong class="ahead">1/);
for(const [id,winner,utku] of [['bahreyn','efe-yilmaz',13],['japonya','p4',16]]){
 const event=rounds.find(e=>e.id===id);
 const prize=awards(event).find(a=>a.label==='En çok geçiş');
 assert.deepEqual(prize.winners.map(w=>w.id),[winner]);
 const field=new Set(event.telemetry.drivers.map(d=>d.pilotId));
 for(const [lap,a,b] of event.passes)assert.ok(field.has(a)&&field.has(b)&&a!==b&&lap>=1&&lap<=event.telemetry.totalLaps);
 assert.equal(event.passes.filter(x=>x[1]==='p6').length,utku);
}
assert.doesNotMatch(studio.compare('p1','p3','cin'),/Pistte geçiş/);
