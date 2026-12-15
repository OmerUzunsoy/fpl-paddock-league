import {seasonRoster,academyPilots} from './roster.js';

// Suzuka, 15 Dec 2026. Each phase uses its final classification packet.
// Missing phase = eliminated earlier. Null = participated without a time.
const order=[
 ['p3',87860,87838,87116],
 ['p1',88313,88323,87175],
 ['p5',89713,89355,88093],
 ['p6',100847,88749,88224],
 ['p10',90350,88928,88318],
 ['p2',89882,88302,88329],
 ['p9',89650,88826,88370],
 ['efe-yilmaz',90741,89623,89527],
 ['p27',90126,89708,null],
 ['emir-yaltirak',null,90224],
 ['p8',97030,90812],
 ['talha-aydinlik',92834,90922],
 ['asim-cakir',null,93943],
 ['p4',90712]
];
export const japanQualifying=order.map(([pilotId,...times],i)=>{
 const pilot=[...seasonRoster,...academyPilots].find(p=>p.id===pilotId);
 return {pilotId,name:pilot.name,team:pilotId==='p8'?'Williams':pilot.team,
  position:i+1,session:'Sıralama',times,bestLapMs:times.at(-1),points:0,
  status:times.at(-1)?'FIN':'NT',classified:true};
});
