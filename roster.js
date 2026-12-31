import {L, team} from './logic.js';

// Current F1 entries: pilot ID, display name and registered race number.
// Ayrılan pilotlar listede kalır (aşağıdaki departed), eski yarışların sonuçları adlarını buradan alır.
const drivers = [
 ['McLaren', [
  ['p3','Arda Kılıç',2],
  ['p5','Kaan Kayra',99],
  ['p6','Utku Bora',8]
 ]],
 ['Red Bull', [
  ['p2','Talha Söyü',1],
  ['p1','Ömer Uzunsoy',28]
 ]],
 ['Aston Martin', [
  ['p27','Fatih Arslantaş',46],
  ['p12','Arda Akın',57],
  ['p32','Ömer Asarkaya',26]
 ]],
 ['Haas', [
  ['efe-yilmaz','Efe Yılmaz',71]
 ]],
 ['Williams', [
  ['yagiz-a','Yağız Ağırbaş',9],
  ['emir-barutcu','Emir Barutcu',49],
  ['p31','Yusuf Yıldırım',9]
 ]],
 ['Ferrari', [
  ['p4','Ege Tuna',25],
  ['p9','Ahmet Öz',95]
 ]],
 ['Mercedes', [
  ['p10','Kerem Dakın',80],
  ['p7','Yusuf Aksu',15]
 ]],
 ['Alpine', [
  ['ege-demirci','Ege Demirci',13],
  ['can-sarica','Can Sarıca',19],
  ['efe-candan','Efe Candan',20],
  ['talha-aydinlik','Talha Aydınlık',66]
 ]],
 ['Racing Bulls', [
  ['emir-kacar','Emir Kacar',83],
  ['emir-yaltirak','Emir Yaltırak',94],
  ['asim-cakir','Asım Çakır',50]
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

// Discord'daki takımlar kanalından, 31 Aralık 2026. Listede yazmayan takımın patronu yoktur.
const bosses={'Ferrari':'Nikilay L.','McLaren':'Mete Toprak','Aston Martin':'Çınar Ulu','Alpine':'Alper Sağ','Williams':'Civan Demir','Mercedes':'Barış Kaplan'};
// Sezon içinde F1 koltuğundan ayrılanlar. Klasmanda, oyunlarda ve kadro seçiminde görünmezler.
const departed=['umut-kaan-cin','p6','p31','p32','efe-candan','talha-aydinlik','asim-cakir','efe-yilmaz'];
// Bunların pilot kartı da paketlerden kalktı, sahibinde koleksiyon kartı olarak durur.
const collectible=['p6','p31','p32','efe-candan','talha-aydinlik','asim-cakir','efe-yilmaz'];
// Lig fotoğrafı olmayan pilot, takımının gerçek F1 pilotuyla temsil edilir: [fotoğraf dosyası, sürücü].
const stand={'can-sarica':['franco-colapinto-2026','Franco Colapinto']};
// Yeni takımının fotoğrafı beklenenler. Kartlarında "Fotoğraf güncellenecek" yazar, fotoğraf gelince listeden çıkarılır.
const photoPending=['p5','p9','can-sarica'];
export const photoNote=p=>photoPending.includes(p?.id)?'<span class="photo-note">Fotoğraf güncellenecek</span>':'';
// Sezon içinde takım değiştiren pilot: [eski takımı, orada yarıştığı son etap]. Eski etapların puanı eski takımda kalır.
const moved={p5:['Ferrari',7],p9:['Haas',7]};
// Sezon içinde gelen pilot: yapay fantasy rakiplerinin onu seçebileceği ilk etap. Kilitli kadrolar sonradan değişmez.
const joined={p12:7,'emir-barutcu':7,'ege-demirci':7,'emir-kacar':7,'can-sarica':8};
// Fantasy başladıktan sonra ayrılan pilot: seçilebildiği son etap.
const left={p6:7,'asim-cakir':6,'efe-yilmaz':6};

export const currentTeams = drivers.map(([name])=>{
 const [asset,model]=cars[name];
 return {boss:bosses[name]??null,...(name===sauber.name?sauber:team(name)),car:'assets/car-2025-'+asset+'.webp',model};
});
// Academy affiliations are independent of F1 constructor entries and past race seats.
export const academyTeams=[{name:'Rodin Motorsport',series:'F2',color:'#d9b25e'}];
export const academyPilots=[{
 id:'p8',name:'Miras Old',displayName:'Miras',gameName:'Miras',raceNumber:97,
 team:'Rodin Motorsport',academy:'McLaren',rosterStatus:'academy',
 portrait:'assets/drivers/p8.webp',thumbnail:'assets/drivers/p8-thumb.webp',leaguePortrait:true
}];
export const currentTeam = name => currentTeams.find(t=>t.name===name) || academyTeams.find(t=>t.name===name) || team(name);
export const seasonRoster = drivers.flatMap(([teamName,entries])=>entries.map(([id,displayName,raceNumber],i)=>{
 const archive=L.pilots.find(p=>p.id===id);
 const former=departed.includes(id);
 return {
  ...archive,
  id, name:archive?.name||displayName, displayName, team:teamName,
  seat:i+1, raceNumber, active:!former, rosterStatus:former?'former':'confirmed',
  previousTeam:archive?.team ?? archive?.formerTeam ?? null, movedFrom:moved[id]?.[0]??null, since:joined[id]||1, until:left[id]??(former?0:Infinity),
  portrait:stand[id]?`assets/${stand[id][0]}.webp`:`assets/drivers/${id}.webp`,
  thumbnail:stand[id]?`assets/portrait-${stand[id][0]}.webp`:`assets/drivers/${id}-thumb.webp`,
  leaguePortrait:!stand[id], representative:stand[id]?.[1]??archive?.representative, archived:Boolean(archive),
  ...(id==='efe-candan'?{gameName:'dacci06',archiveName:'dacci06'}:{})
 };
}));
// Pilotun verilen etaptaki takımı.
export const teamAt=(id,round)=>moved[id]?.[1]>=round?moved[id][0]:[...seasonRoster,...academyPilots].find(p=>p.id===id)?.team;
export const rosterAt=round=>[...seasonRoster,...academyPilots].map(p=>({...p,team:teamAt(p.id,round)}));
export const currentPilots=seasonRoster.filter(p=>p.active);
export const collectiblePilots=seasonRoster.filter(p=>collectible.includes(p.id));
export const currentTeamMembers = name => currentPilots.filter(p=>p.team===name);

