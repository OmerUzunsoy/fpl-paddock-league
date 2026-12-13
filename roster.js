import {L, team} from './logic.js';

const drivers = [
 ['McLaren', [
  ['p6','Utku Bora'],
  ['p3','Arda Kılıç']
 ]],
 ['Red Bull', [
  ['p2','Talha Söyü'],
  ['p1','Ömer Uzunsoy']
 ]],
 ['Aston Martin', [
  ['p27','Fatih Arslantaş'],
  ['p32','Ömer Asarkaya']
 ]],
 ['Haas', [
  ['p9','Ahmet Öz'],
  ['efe-yilmaz','Efe Yılmaz']
 ]],
 ['Williams', [
  ['p31','Yusuf Yıldırım']
 ]],
 ['Ferrari', [
  ['p5','Kaan Kayra'],
  ['p4','Ege Tuna']
 ]],
 ['Mercedes', [
  ['p10','Kerem Dakın'],
  ['p7','Yusuf Aksu']
 ]],
 ['Alpine', [
  ['efe-candan','Efe Candan'],
  ['talha-aydinlik','Talha Aydınlık']
 ]],
 ['Racing Bulls', [
  ['asim-cakir','Asım Çakır'],
  ['emir-yaltirak','Emir Yaltırak']
 ]],
 ['Kick Sauber', [
  ['umut-kaan-cin','Umut Kaan Cin'],
  ['alperen-kirmizi','Alperen Kırmızı']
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

export const currentTeams = drivers.map(([name])=>{
 const [asset,model]=cars[name];
 return {...(name===sauber.name?sauber:team(name)),car:'assets/car-2025-'+asset+'.webp',model};
});
// Academy affiliations are independent of F1 constructor entries and past race seats.
export const academyTeams=[{name:'Rodin Motorsport',series:'F2',color:'#d9b25e'}];
export const academyPilots=[{
 id:'p8',name:'Miras Old',displayName:'Miras',gameName:'Miras',raceNumber:97,
 team:'Rodin Motorsport',academy:'McLaren',rosterStatus:'academy'
}];
export const currentTeam = name => currentTeams.find(t=>t.name===name) || academyTeams.find(t=>t.name===name) || team(name);
export const currentPilots = drivers.flatMap(([teamName,entries])=>entries.map(([id,displayName],i)=>{
 const archive=L.pilots.find(p=>p.id===id);
 return {
  ...archive,
  id, name:archive?.name||displayName, displayName, team:teamName,
  seat:i+1, active:true, rosterStatus:'confirmed',
  previousTeam:archive?.team ?? null,
  portrait:`assets/drivers/${id}.webp`,
  thumbnail:`assets/drivers/${id}-thumb.webp`,
  leaguePortrait:true,
  ...(id==='efe-candan'?{gameName:'dacci06',archiveName:'dacci06'}:{})
 };
}));
export const currentTeamMembers = name => currentPilots.filter(p=>p.team===name);

