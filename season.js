import jeddahPasses from './jeddah-passes.js';
import jeddahRace from './jeddah-weekend.js';
import {jeddahQualifying} from './jeddah.js';
import japanPasses from './suzuka-passes.js';
import bahrainPasses from './bahrain-passes.js';
import australia from './australia-weekend.js';
import suzukaRace from './suzuka-race.js';
import {weekendRanking} from './power.js';
import bahrainRace from './bahrain-race.js';
import {bahrainQualifying} from './bahrain.js';
import {japanQualifying} from './japan.js';
import {china} from './china.js';
import {miami} from './miami.js';
import {imolaQualifying,imolaNotes} from './imola.js';

const jeddahResults=[...jeddahQualifying,...jeddahRace.drivers.map(({name,pilotId,team,position,grid,status,points})=>
 ({name,pilotId,team,position,grid,status,points,session:'Yarış'}))];
const jeddahPower=weekendRanking(jeddahResults,jeddahRace.drivers);
const bahrainResults=[...bahrainQualifying,...bahrainRace.drivers.map(({name,pilotId,team,position,grid,status,points})=>
 ({name,pilotId,team,position,grid,status,points,session:'Yarış'}))];
const bahrainPower=weekendRanking(bahrainResults,bahrainRace.drivers);
const suzukaResults=[...japanQualifying,...suzukaRace.drivers.map(({name,pilotId,team,position,grid,status,points})=>
 ({name,pilotId,team,position,grid,status,points,session:'Yarış'}))];
const suzukaPower=weekendRanking(suzukaResults,suzukaRace.drivers);
const asset = (code, photo) => ({
 flag: 'assets/flag-'+code+'.png',
 photo: 'assets/gp-'+String(photo).padStart(2,'0')+'.webp'
});

// The published league calendar gives qualifying day, race day and Sprint weekends.
const rounds = [
 ['avustralya','Avustralya','Melbourne','au',1,'2026-12-08','2026-12-09'],
 ['cin','Çin','Shanghai','cn',4,'2026-12-11','2026-12-12',true],
 ['japonya','Japonya','Suzuka','jp',3,'2026-12-15','2026-12-16'],
 ['bahreyn','Bahreyn','Sakhir','bh',2,'2026-12-18','2026-12-19'],
 ['suudi-arabistan','Suudi Arabistan','Cidde','sa',5,'2026-12-22','2026-12-23'],
 ['miami','Miami','Miami','us',6,'2026-12-25','2026-12-26',true],
 ['imola','Imola','Emilia-Romagna','it',9,'2026-12-29','2026-12-30'],
 ['monako','Monako','Monako','mc',8,'2027-01-01','2027-01-02'],
 ['barcelona','Barcelona','Catalunya','es',13,'2027-01-05','2027-01-06'],
 ['kanada','Kanada','Montréal','ca',7,'2027-01-08','2027-01-09'],
 ['avusturya','Avusturya','Spielberg','at',12,'2027-01-12','2027-01-13'],
 ['buyuk-britanya','Büyük Britanya','Silverstone','gb',18,'2027-01-15','2027-01-16'],
 ['belcika','Belçika','Spa-Francorchamps','be',15,'2027-01-19','2027-01-20',true],
 ['macaristan','Macaristan','Budapeşte','hu',21,'2027-01-22','2027-01-23'],
 ['hollanda','Hollanda','Zandvoort','nl',17,'2027-01-26','2027-01-27'],
 ['italya','İtalya','Monza','it',9,'2027-01-29','2027-01-30'],
 ['azerbaycan','Azerbaycan','Bakü','az',11,'2027-02-02','2027-02-03'],
 ['singapur','Singapur','Marina Bay','sg',16,'2027-02-05','2027-02-06'],
 ['abd','ABD','Austin','us',17,'2027-02-09','2027-02-10',true],
 ['meksika','Meksika','Mexico City','mx',18,'2027-02-12','2027-02-13'],
 ['brezilya','Brezilya','São Paulo','br',19,'2027-02-16','2027-02-17',true],
 ['las-vegas','Las Vegas','Las Vegas','us',20,'2027-02-19','2027-02-20'],
 ['katar','Katar','Lusail','qa',14,'2027-02-23','2027-02-24',true],
 ['abu-dabi','Abu Dabi','Yas Marina','ae',22,'2027-02-26','2027-02-27']
];

const time = (day,hour) => day+'T'+hour+':00+03:00';
export const newSeason = {
 label:'2. sezon',
 races:rounds.map(([id,name,circuit,code,photo,qualifyingDay,raceDay,sprint],i)=>({
  id, name, circuit, round:i+1, ...asset(code,photo),
  ...(id==='japonya'?{photo:'assets/suzuka-grid.jpg',passes:japanPasses,telemetry:suzukaRace,power:suzukaPower,
   ratingAssessments:suzukaPower.map(({pilotId,score})=>({pilotId,score})),
   traces:['japonya-yaris.json','japonya-q3.json','japonya-q2.json','japonya-q1.json']}:{}),
  ...(id==='suudi-arabistan'?{passes:jeddahPasses,telemetry:jeddahRace,power:jeddahPower,
   ratingAssessments:jeddahPower.map(({pilotId,score})=>({pilotId,score})),
   traces:['suudi-arabistan-yaris.json'],coordinates:{'Yarış':'jeddah-race-xyz.json'}}:{}),
  ...(id==='bahreyn'?{passes:bahrainPasses,telemetry:bahrainRace,power:bahrainPower,
   ratingAssessments:bahrainPower.map(({pilotId,score})=>({pilotId,score})),
   traces:['bahreyn-yaris.json','bahreyn-q.json'],coordinates:{'Yarış':'bahrain-race-xyz.json',Q:'bahreyn-xyz.json'}}:{}),
  ...(id==='cin'?{photo:'assets/shanghai-sprint.webp'}:{}),
  startsAt:time(raceDay,'20:00'), completed:i<6, hasSprint:Boolean(sprint),
  sessions:[
   ...(id==='cin'||id==='miami'?['Sprint sıralaması','Sprint'].map(name=>({name,label:(id==='cin'?11:25)+' Aralık · Tamamlandı'})):[]),
   {name:'Sıralama',startsAt:time(qualifyingDay,'21:00'),...(id==='japonya'?{label:'15 Aralık · Tamamlandı'}:id==='suudi-arabistan'?{label:'22 Aralık · Tamamlandı'}:id==='bahreyn'?{label:'18 Aralık · Tamamlandı'}:id==='miami'?{label:'25 Aralık · Tamamlandı'}:id==='imola'?{label:'29 Aralık · Tamamlandı'}:{})},
   ...(sprint&&id!=='cin'&&id!=='miami'?[{name:'Sprint sıralaması',startsAt:time(raceDay,'19:00')}]:[]),
   {name:'Yarış',startsAt:time(raceDay,'20:00')}
  ],
  results:id==='japonya'?suzukaResults:id==='bahreyn'?bahrainResults:id==='suudi-arabistan'?jeddahResults:id==='imola'?imolaQualifying:[],
  ...(id==='imola'?{notes:imolaNotes}:{}),
  ...(id==='cin'?china:id==='miami'?miami:{}),
  ...(id==='avustralya'?{
   telemetry:australia,
   traces:['avustralya-yaris.json'],
   results:[
    ...australia.drivers.map(({name,pilotId,team,position,grid,status,points})=>
     ({name,pilotId,team,position,grid,status,points,session:'Yarış'})),
    ...australia.nonStarters,...australia.qualifying,
   ],
   ratingAssessments:australia.drivers.filter(driver=>driver.performance)
    .map(({pilotId,performance})=>({pilotId,score:performance.score})),
  }:{})
 })),
 weekly:[
  ['Takvimdeki ilk gün','Sıralama','21.00'],
  ['Takvimdeki ikinci gün','Sprint sıralaması · sprint etaplarında','19.00'],
  ['Takvimdeki ikinci gün','Yarış','20.00']
 ]
};
export const sprintStatus = event => event.hasSprint;

