import jeddahRace from './jeddah-race.js';

// Cidde, 22 Aralık. Sıralama sonuç ekranı, tüm dereceler yumuşak lastikle.
const order=[
 ['p3',87169],['p1',87473],['p6',87517],['p10',87629],['p5',87959],
 ['p2',88487],['p9',88982],['p7',89483],['emir-yaltirak',90727],['p8',91808],['p27',107102]
];
export const jeddahQualifying=order.map(([pilotId,bestLapMs],i)=>{
 const {name,team}=jeddahRace.drivers.find(d=>d.pilotId===pilotId);
 return {pilotId,name,team,position:i+1,session:'Sıralama',times:[bestLapMs],bestLapMs,
  gapMs:bestLapMs-order[0][1],points:0,status:'FIN',classified:true};
});
