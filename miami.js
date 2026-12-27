import {seasonRoster,academyPilots} from './roster.js';
import telemetry from './miami-race.js';
import passes from './miami-passes.js';
import {weekendRanking} from './power.js';

// Miami, 25–26 Aralık. Sonuçlar oyunun telemetri kaydından alındı.
// Yarış: oyun cezaları ve FIA belgesi 11 (Ömer Uzunsoy, 10 saniye) toplam süreye eklendi.
// Miras Old bu etapta McLaren'de, boş koltukta yarıştı.
const seats={p8:'McLaren'};
const entrant=id=>{const {name,team}=[...seasonRoster,...academyPilots].find(p=>p.id===id);return {pilotId:id,name,team:seats[id]||team};};
const timed=(list,session)=>list.map(([id,...times],i)=>({...entrant(id),session,position:i+1,times,bestLapMs:times.at(-1),
 points:0,status:times.at(-1)?'FIN':'NT',classified:true}));

// Sprint sıralaması: SQ1, SQ2, SQ3. null o bölümde geçerli tur olmadığını gösterir.
const sprintQualifying=timed([
 ['p3',86689,86732,85988],['p10',88011,87293,86912],['p27',88359,87776,87653],['p7',88037,87994,87708],['p9',87624,87305,87764],
 ['p4',97030,88296,88325],['yagiz-a',89585,88917,88955],['p5',87189,86859,89204],['p1',87036,86681,92419],['p8',91093,91840,null],
 ['emir-yaltirak',null,null]
],'Sprint sıralaması');

// Sprint, 19 tur: [pilot, start sırası, durum]. İlk start iptal edildi, sonuç yeniden başlatılan yarışındır.
// 3 saniyelik pist sınırı cezaları eklendi, sıralama değişmedi. Fatih ikinci starta katılmadı.
const sprint=[
 ['p3',1],['p1',8],['p9',4],['p5',7],['p4',5],['p7',3],['emir-yaltirak',10],['p8',9],['p10',2,'DNF'],['yagiz-a',6,'DNF'],['p27',null,'DNS']
].map(([id,grid,status='FIN'],i)=>({...entrant(id),session:'Sprint',grid,status,classified:status==='FIN',
 position:status==='DNS'?null:i+1,points:status==='FIN'?Math.max(0,8-i):0}));

// Tek seanslık sıralama. Ahmet 1:27.270 ile 4. sıradaydı, seansın sonunda oyundan diskalifiye oldu ve sona düştü.
export const miamiQualifying=timed([
 ['p3',85990],['p1',86003],['p10',86698],['p5',87307],['p7',87435],['p4',88184],['emir-yaltirak',88746],['yagiz-a',89772],['p8',90173],['p9',87270]
],'Sıralama').map(r=>r.pilotId==='p9'?{...r,status:'DSQ',classified:false}:r);

const race=telemetry.drivers.map(({name,pilotId,team,position,grid,status,points})=>
 ({name,pilotId,team,position,grid,status,points,session:'Yarış'}));
const results=[...sprintQualifying,...sprint,...miamiQualifying,...race];
const power=weekendRanking(results,telemetry.drivers);

export const miami={
 results,telemetry,passes,power,ratingAssessments:power.map(({pilotId,score})=>({pilotId,score})),
 traces:['yaris','q','sprint','sq3','sq2','sq1'].map(x=>'miami-'+x+'.json'),
 coordinates:{'Yarış':'miami-race-xyz.json',...Object.fromEntries(['Q','Sprint','SQ3','SQ2','SQ1'].map(x=>[x,'miami-'+x.toLowerCase()+'-xyz.json']))},
 notes:{
  'Sprint sıralaması':'25 Aralık · Emir Yaltırak iki bölümde de, Miras son bölümde süre yapamadı.',
  Sprint:'25 Aralık · 19 tur · İlk start iptal edildi, sonuç yeniden başlatılan sprinte ait. Süre cezaları eklendi, sıralama değişmedi.',
  'Sıralama':'25 Aralık · Tek seans · Ahmet Öz 1:27.270 ile dördüncüydü, seansın sonunda diskalifiye oldu.'
 }
};
