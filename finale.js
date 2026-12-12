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
}

