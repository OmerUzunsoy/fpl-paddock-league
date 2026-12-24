export const firstSeasonTitle = {driver:'Talha',team:'Haas',driverClinchedRound:16};

const grid = [
 'Mehmet A. Kılıç','Kaan Kayra','Utku','Talha','Ömer Uzunsoy','Ahmet','Yusuf',
 'dacci06','Ege T.','Mete T.','Yusuf H.','Ömer Asarkaya','Kerem D.'
];
const finish = [
 'Talha','Ege T.','Utku','Kerem D.','Mehmet A. Kılıç','Ahmet','Yusuf H.',
 'Ömer Asarkaya','dacci06','Kaan Kayra','Yusuf','Ömer Uzunsoy','Mete T.'
];
const points = [25,18,15,12,10,8,6,4,2,1];
const source = 'FPL tarafından paylaşılan Las Vegas sıralaması ve yarış sonucu';

export function applyFirstSeasonFinale(league) {
 const round=16;
 const weekend=league.races.find(r=>r.round===round);
 Object.assign(weekend,{
  completed:true,hasSprint:false,sprintStatus:'no_sprint',classificationStatus:'final',
  statusLabel:'Sezon finali · sonuç yayımlandı',
  classificationNote:'Sezon finali. Yarış dışı kalan pilotların puan alacak şekilde klasifiye edildiğine dair bilgi paylaşılmadı.'
 });
 league.races=league.races.filter(r=>r.round<=round);
 league.currentRound=round;
 league.asOf='Las Vegas GP sonrası';
 league.championship=firstSeasonTitle;

 const teamOf=name=>league.pilots.find(p=>p.name===name)?.team??null;
 const result=(name,index,session)=>({
  round,gp:weekend.name,session,name,team:teamOf(name),position:index+1,source,
  ...(session==='Yarış'?{grid:grid.indexOf(name)+1,status:index>=9?'DNF':'FIN',points:index>=9?0:points[index]}:{status:'FIN',points:0})
 });
 league.results=[
  ...league.results.filter(row=>row.round!==round),
  ...grid.map((name,i)=>result(name,i,'Sıralama')),
  ...finish.map((name,i)=>result(name,i,'Yarış'))
 ];
 // The league supplied the pole sitter, not a complete qualifying order, for rounds 1–15.
// Yarışın Grand Slam bilgisi ligden geldi, tur kaydı yok.
 league.races.find(r=>r.round===1).grandSlam=league.pilots.find(p=>p.id==='p1').name;
 const poleRounds={
  p1:[1,2,3,4,6,13],p6:[5,8],p3:[7,10,11,16],p26:[9],p30:[12,15],p10:[14]
 };
 for(const [id,rounds] of Object.entries(poleRounds)){
  const {name}=league.pilots.find(p=>p.id===id);
  for(const number of rounds){
   const race=league.races.find(r=>r.round===number);
   race.poleDriver=name;
   if(league.results.some(r=>r.round===number&&r.session==='Sıralama'&&r.position===1))continue;
   const start=league.results.find(r=>r.round===number&&r.name===name&&r.session==='Yarış');
   league.results.push({round:number,gp:race.name,name,team:start?.team,session:'Sıralama',
    position:1,status:'FIN',points:0,source:'FPL · 1. sezon pole kayıtları'});
  }
 }
}

