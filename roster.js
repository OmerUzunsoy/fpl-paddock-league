import {L, team} from './logic.js';

// Current F1 entries: pilot ID, display name and registered race number.
const drivers = [
 ['McLaren', [
  ['p6','Utku Bora',8],
  ['p3','Arda Kılıç',2]
 ]],
 ['Red Bull', [
  ['p2','Talha Söyü',1],
  ['p1','Ömer Uzunsoy',28]
 ]],
 ['Aston Martin', [
  ['p27','Fatih Arslantaş',46],
  ['p32','Ömer Asarkaya',26]
 ]],
 ['Haas', [
  ['p9','Ahmet Öz',95],
  ['efe-yilmaz','Efe Yılmaz',71]
 ]],
 ['Williams', [
  ['p31','Yusuf Yıldırım',9]
 ]],
 ['Ferrari', [
  ['p5','Kaan Kayra',99],
  ['p4','Ege Tuna',25]
 ]],
 ['Mercedes', [
  ['p10','Kerem Dakın',80],
  ['p7','Yusuf Aksu',15]
 ]],
 ['Alpine', [
  ['efe-candan','Efe Candan',20],
  ['talha-aydinlik','Talha Aydınlık',66]
 ]],
 ['Racing Bulls', [
  ['asim-cakir','Asım Çakır',50],
  ['emir-yaltirak','Emir Yaltırak',94]
 ]],
 ['Kick Sauber', [
  ['umut-kaan-cin','Umut Kaan Cin',69]
 ]]
];

const sauber = {
 name:'Kick Sauber',
 color:'#56e52f',
 logo:'assets/kick-sauber-round.png',
};

const cars = {
 'McLaren':['mclaren','MCL39'],
 'Red Bull':['red-bull-racing','RB21'],
 'Aston Martin':['aston-martin','AMR25'],
 'Haas':['haas-f1-team','VF-25'],
 'Williams':['williams','FW47'],
 'Ferrari':['ferrari','SF-25'],
 'Mercedes':['mercedes','W16'],
 'Alpine':['alpine','A525'],
 'Racing Bulls':['racing-bulls','VCARB 02'],
 'Kick Sauber':['kick-sauber','C45']
};

// Discord'daki takımlar kanalından, 24 Aralık 2026. Listede yazmayan takımın patronu yoktur.
const bosses={'Ferrari':'Nikilay L.','McLaren':'Mete Toprak','Aston Martin':'Çınar Ulu','Alpine':'Alper Sağ','Williams':'Civan Demir'};
// F1 koltuğunda yarışan ama F2 takımına bağlı pilotlar.
const feeders={'p31':'Hitech','p32':'Lucas Oil DAMS'};

export const currentTeams = drivers.map(([name])=>{
 const [asset,model]=cars[name];
 return {boss:bosses[name]??null,...(name===sauber.name?sauber:team(name)),car:'assets/car-2025-'+asset+'.webp',model};
});
// Academy affiliations are independent of F1 constructor entries and past race seats.
export const academyTeams=[{name:'Rodin Motorsport',series:'F2',color:'#d9b25e'}];
export const academyPilots=[{
 id:'p8',name:'Miras Old',displayName:'Miras',gameName:'Miras',raceNumber:97,
 team:'Rodin Motorsport',academy:'McLaren',rosterStatus:'academy'
}];
export const currentTeam = name => currentTeams.find(t=>t.name===name) || academyTeams.find(t=>t.name===name) || team(name);
export const seasonRoster = drivers.flatMap(([teamName,entries])=>entries.map(([id,displayName,raceNumber],i)=>{
 const archive=L.pilots.find(p=>p.id===id);
 const former=id==='umut-kaan-cin';
 return {
  ...archive,
  id, name:archive?.name||displayName, displayName, team:teamName,
  seat:i+1, raceNumber, active:!former, rosterStatus:former?'former':'confirmed',
  previousTeam:archive?.team ?? null,
  portrait:`assets/drivers/${id}.webp`,
  thumbnail:`assets/drivers/${id}-thumb.webp`,
  leaguePortrait:true, feeder:feeders[id]??null,
  ...(id==='efe-candan'?{gameName:'dacci06',archiveName:'dacci06'}:{})
 };
}));
// Kick Sauber's original entry remains in the first two rounds.
export const currentPilots=seasonRoster.filter(p=>p.active);
export const currentTeamMembers = name => currentPilots.filter(p=>p.team===name);

