import {seasonRoster,academyPilots} from './roster.js';

// Imola, 29 Aralık. Tek seanslık sıralama, ligin yayımladığı klasman.
// Süresi olmayanlardan yalnızca Ömer Uzunsoy seansa girdi (NT), diğerleri lobide yoktu (DNP).
// Miras Old bu etapta McLaren'de yarışıyor.
const seats={p8:'McLaren'};
const pole=74534;
const order=[
 ['p3',0],['p5',375],['emir-kacar',697],['p9',715],['p7',1300],['p12',2037],['emir-barutcu',2176],['p4',2230],['yagiz-a',2263],
 ['p8',3114],['p27',4374],['p1',null,'NT'],['ege-demirci',null,'DNP'],['p10',null,'DNP'],['p2',null,'DNP'],['emir-yaltirak',null,'DNP'],['p6',null,'DNP']
];
export const imolaQualifying=order.map(([pilotId,gapMs,status='FIN'],i)=>{
 const {name,team}=[...seasonRoster,...academyPilots].find(p=>p.id===pilotId),bestLapMs=gapMs===null?null:pole+gapMs;
 return {pilotId,name,team:seats[pilotId]||team,position:i+1,session:'Sıralama',times:[bestLapMs],bestLapMs,
  gapMs,points:0,status,classified:true};
});
export const imolaNotes={'Sıralama':'29 Aralık · Tek seans · Ömer Uzunsoy kaza yaptı, süresi yok. Son beş pilot seansa katılmadı.'};
