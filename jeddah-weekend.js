import capture from './jeddah-race.js';
import {racePoints} from './puan.js';

// Yarışta aracı bota kalan pilotlar diskalifiye edilir. Ham telemetri jeddah-race.js içinde değişmeden durur.
const bots=['emir-yaltirak','p10'];
const drivers=capture.drivers.filter(d=>!bots.includes(d.pilotId))
 .map((d,i)=>({...d,position:i+1,points:d.status==='FIN'?racePoints[i]??0:0}));
for(const id of bots){
 drivers.push({...capture.drivers.find(d=>d.pilotId===id),status:'DSQ',position:null,points:0,finishTime:'DSQ',performance:null});
}

export default {...capture,drivers};
