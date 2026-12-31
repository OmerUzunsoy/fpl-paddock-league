import {rosterAt} from './roster.js';

const roster=rosterAt(4);

// Sakhir, 18 December 2026. Single qualifying session, final classification order.
const order=[
 ['p1',87341],['p3',87443],['p6',87791],['p9',88871],['p5',88911],
 ['p4',88952],['p7',89212],['p10',89374],['talha-aydinlik',90180],['p32',92590]
];
export const bahrainQualifying=order.map(([pilotId,bestLapMs],i)=>{
 const {name,team}=roster.find(p=>p.id===pilotId);
 return {pilotId,name,team,position:i+1,session:'Sıralama',times:[bestLapMs],bestLapMs,
  gapMs:bestLapMs-order[0][1],points:0,status:'FIN',classified:true};
});
