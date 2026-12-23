import assert from 'node:assert/strict';
import {decisions,licenceState,pointsView} from '../discipline.js';
assert.equal(new Set(decisions.filter(d=>d.number!=null).map(d=>d.number)).size,10);
assert.deepEqual(decisions.filter(d=>d.points&&!d.assessment).map(d=>[d.pilotId,d.points]),[['p7',3],['umut-kaan-cin',2],['emir-yaltirak',2]]);
assert.equal(decisions.filter(d=>!d.review).length,9);
assert.deepEqual(decisions.filter(d=>d.assessment).map(d=>[d.pilotId,d.points]),[
 ['p2',1],['efe-candan',2],['p10',2],['p7',3],['p4',1],['asim-cakir',2]
]);
assert.ok(decisions.filter(d=>d.review).every(d=>!d.points&&!d.assessment));
assert.doesNotMatch(pointsView(),/umut-kaan-cin|Umut Kaan Cin/);
for(const [name,count] of [['Avusturya',2],['Büyük Britanya',2],['Belçika',3],['Hollanda',1]]){
 assert.equal(pointsView().split(name+' GP sonunda silinir').length-1,count);
}
const yusuf=decisions.filter(d=>d.pilotId==='p7');
assert.equal(licenceState(yusuf,5).points,6);
assert.equal(licenceState(yusuf,12).points,3);
assert.equal(licenceState(yusuf,15).points,0);
const award=(round,points)=>({round,points});
const ledger=[award(2,2),award(4,4)];
assert.equal(licenceState(ledger,11).status,'Disiplin takibi');
assert.equal(licenceState(ledger,12).points,4);
assert.equal(licenceState(ledger,14).points,0);
ledger.push(award(5,3));
assert.equal(licenceState(ledger,5).status,'Son uyarı');
ledger.push(award(6,3));
assert.equal(licenceState(ledger,6).ban,7);
assert.equal(licenceState(ledger,7).points,0);
assert.equal(licenceState([...ledger,award(8,2)],8).points,2);
console.log('FIA decisions, expiry, licence levels and ban reset verified');
