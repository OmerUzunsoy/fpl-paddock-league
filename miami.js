import {seasonRoster,academyPilots} from './roster.js';

// Miami, 25 Aralık. Sıralama bitince her pilot için bir satır: [pilot kimliği, süre (ms)] veya [kimlik, Q1, Q2, Q3].
// Liste boşken ana sayfada start dizilişi görünmez. Grid cezaları grid.js içinde kararlardan hesaplanır.
const order=[];
export const miamiQualifying=order.map(([pilotId,...times],i)=>{
 const {name,team}=[...seasonRoster,...academyPilots].find(p=>p.id===pilotId);
 return {pilotId,name,team,position:i+1,session:'Sıralama',times,bestLapMs:times.at(-1),points:0,
  status:times.at(-1)?'FIN':'NT',classified:true};
});
