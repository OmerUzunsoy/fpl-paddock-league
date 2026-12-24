const started = row => !['DNS','DNP','WD'].includes(row.status);
const winning = row => row.position === 1 && row.status !== 'DSQ';
const podium = row => row.position >= 1 && row.position <= 3 && (row.status === 'FIN' || row.classified);
const driver = row => row.name;
const constructor = row => row.team;
const ageAt = (date, birth) => (Date.parse(date) - Date.parse(birth)) / 86400000;
const dateOnly = value => value?.slice(0,10);
const ageLabel = days => Math.floor(days / 365.2425) + ' yıl · ' + Math.round(days % 365.2425) + ' gün';

function aggregate(items, group, value=()=>1) {
 const counts=new Map();
 for(const item of items){
  const key=group(item);
  if(key) counts.set(key,(counts.get(key)||0)+value(item));
 }
 return [...counts].map(([name,total])=>({name,total}));
}
function streaks(items, who) {
 const best=new Map();
 let previous, run=0;
 for(const item of items) {
  const name=who(item);
  run=name && name===previous ? run+1 : 1;
  if(name)best.set(name,Math.max(best.get(name)||0,run));
  previous=name;
 }
 return [...best].map(([name,total])=>({name,total}));
}
function ranked(title, entries, missing='Henüz kayıt yok', ascending=false, format=String) {
 const valid=entries.filter(x=>Number.isFinite(x.total)).sort((a,b)=>ascending?a.total-b.total:b.total-a.total);
 if(!valid.length)return {title,missing,leaders:[]};
 const [{total}]=valid;
 return {title,leaders:[...new Set(valid.filter(x=>x.total===total).map(x=>x.name))],mark:format(total)};
}

export function calculateRecords(seasons, displayName) {
 const years=seasons.map(year=>{
  const driverStandings=year.driverStandings||aggregate(year.results,driver,row=>row.points??0)
   .map(row=>({name:row.name,points:row.total}));
  return {...year,driverStandings};
 });
 const events=years.flatMap(year=>year.races.map(race=>{
  const rows=year.results.filter(row=>row.round===race.round && row.session==='Yarış');
  const poleName=race.poleDriver||year.results.find(row=>row.round===race.round && row.session==='Sıralama' && winning(row))?.name;
  return {year,race,rows,winner:rows.find(winning),poleName};
 }));
 const all=events.flatMap(e=>e.rows);
 const forSeason=(entries,who)=>row=>who(row) && displayName(who(row))+' · '+entries.season;
 const seasonCount=(match,who,value)=>years.flatMap(y=>aggregate(events.filter(e=>e.year===y).flatMap(match),forSeason(y,who),value));
 const wins=all.filter(winning);
 const poles=events.flatMap(e=>{
  const name=e.poleName||e.rows.find(r=>r.pole===true || r.qualifyingPosition===1)?.name;
  return name?[{year:e.year,name}]:[];
 });
 const podiums=all.filter(podium);
 const champs=years.filter(y=>y.championship?.driver);
 const teamChamps=years.filter(y=>y.championship?.team);
 const birthdays=new Map(years.flatMap(y=>y.pilots||[]).filter(p=>p.birthDate).map(p=>[p.name,p.birthDate]));
 const clinches=champs.flatMap(y=>{
  const round=y.championship.driverClinchedRound;
  const race=y.races.find(r=>r.round===round);
  return race?[{year:y,round,race,name:y.championship.driver}]:[];
 });
 const named=(rows,fn=driver)=>aggregate(rows,row=>fn(row)?displayName(fn(row)):null);
 // grandSlam: tur kaydı tutulmayan yarışlarda ligin bildirdiği sonuç.
 const slams=events.flatMap(({race,winner,poleName})=>winner && (race.grandSlam===winner.name || (winner.pole===true || winner.qualifyingPosition===1 || poleName===winner.name)
  && (winner.fastestLap===true || race.fastestLapDriver===winner.name)
  && winner.lapsLed>0 && winner.lapsLed===winner.winnerLaps) ? [winner] : []);
 const slamEvents=events.filter(e=>slams.includes(e.winner));
 // Pilotun Grand Slam yaptığı yarışlar adının altına yazılır.
 const slamCounts=named(slams).map(({name,total})=>({total,name:[name,...slamEvents.filter(e=>displayName(e.winner.name)===name).map(e=>e.race.name+' · '+e.year.season)].join(' · ')}));
 // Yalnızca başlangıç sırası bilinen ve bitirilen yarışlar.
 const climbs=events.flatMap(e=>e.rows.filter(r=>r.grid>0&&r.position>0&&r.status==='FIN').map(r=>({year:e.year,win:r===e.winner,total:r.grid-r.position,
  name:[displayName(r.name),'P'+r.grid+' → P'+r.position,e.race.name,e.year.season].join(' · ')}))).filter(x=>x.total>0);
 const topClimb=Math.max(...climbs.map(c=>c.total));
 const places=n=>'+'+n+' sıra',gridDetails='Başlangıç sırası kaydı gerekli';
 const driverTitles='Onaylı sezon şampiyonu bekleniyor';
 const teamTitles='Onaylı takımlar şampiyonu bekleniyor';
 const poleDetails='Resmî sıralama sonucu bekleniyor';
 const lapDetails='Pole, en hızlı tur ve lider gidilen tur kayıtları gerekli';
 const ageDetails='Doğum tarihi ve etkinlik tarihi gerekli';
 return [
  ranked('En çok dünya şampiyonluğu',named(champs,y=>y.championship.driver),driverTitles),
  ranked('En çok yarış galibiyeti',named(wins)),
  ranked('En çok pole pozisyonu',named(poles),poleDetails),
  ranked('En çok podyum',named(podiums)),
  ranked('Bir sezonda en çok galibiyet',seasonCount(e=>e.rows.filter(winning),driver)),
  ranked('Üst üste en çok galibiyet',streaks(events,e=>e.winner && displayName(e.winner.name))),
  ranked('Bir sezonda en çok puan',years.flatMap(y=>y.driverStandings.map(r=>({name:displayName(r.name)+' · '+y.season,total:r.points}))), 'Sezon klasmanı bekleniyor'),
  ranked('En çok yarışa katılım',named(all.filter(started))),
  ranked('Bir sezonda en çok pole pozisyonu',years.flatMap(y=>aggregate(poles.filter(p=>p.year===y),forSeason(y,driver))),poleDetails),
  ranked('Bir sezonda en çok podyum',seasonCount(e=>e.rows.filter(podium),driver)),
  ranked('En çok markalar şampiyonluğu',aggregate(teamChamps,y=>y.championship.team),teamTitles),
  ranked('Üst üste markalar şampiyonluğu',streaks(years,y=>y.championship?.team),teamTitles),
  ranked('En çok yarış kazanan takım',aggregate(wins,constructor)),
  ranked('Bir sezonda en çok yarış kazanan takım',seasonCount(e=>e.rows.filter(winning),constructor)),
  ranked('En genç dünya şampiyonu',champs.map(y=>({name:displayName(y.championship.driver)+' · '+y.season,total:ageAt(dateOnly(y.championship.driverClinchedAt || clinches.find(c=>c.year===y)?.race.startsAt),birthdays.get(y.championship.driver))})),ageDetails,true,ageLabel),
  ranked('En genç yarış kazanan pilot',events.filter(e=>e.winner).map(e=>({name:displayName(e.winner.name)+' · '+e.race.name,total:ageAt(dateOnly(e.race.racedAt||e.race.startsAt),birthdays.get(e.winner.name))})),ageDetails,true,ageLabel),
  ranked('En çok yarış dışı kalma (DNF)',named(all.filter(r=>r.status==='DNF'))),
  ranked('En çok Grand Slam',slamCounts,lapDetails),
  ranked('Bir sezonda en çok Grand Slam',seasonCount(e=>e.rows.filter(r=>slams.includes(r)),driver),lapDetails),
  ranked('Bir yarışta en çok sıra kazanan',climbs,gridDetails,false,places),
  // Genel rekorun kırıldığı sezon ikinci kez yazılmaz.
  ...years.filter(y=>climbs.some(c=>c.year===y)&&!climbs.some(c=>c.year===y&&c.total===topClimb)).map(y=>ranked(y.season+'da bir yarışta en çok sıra kazanan',climbs.filter(c=>c.year===y),gridDetails,false,places)),
  ranked('En geriden gelen galibiyet',climbs.filter(c=>c.win),gridDetails,false,places),
  ranked('Aynı pistte en çok galibiyet',aggregate(events.filter(e=>e.winner && e.race.circuit),e=>displayName(e.winner.name)+' · '+e.race.circuit)),
  ranked('En çok kariyer puanı',aggregate(years.flatMap(y=>y.results),r=>displayName(r.name),r=>r.points??0)),
  ranked('En çok duble finiş',aggregate(events.filter(e=>e.winner?.team && e.rows.some(r=>r.position===2 && podium(r) && r.team===e.winner.team)),e=>e.winner.team)),
  ranked('Bir takımla en çok yarışa çıkan pilot',aggregate(all.filter(r=>started(r)&&r.team),r=>displayName(r.name)+' · '+r.team)),
  ranked('En erken ilan edilen şampiyonluk',clinches.map(c=>({name:displayName(c.name)+' · '+c.year.season,total:c.year.races.filter(r=>r.round>c.round).length})),driverTitles,false,n=>n+' yarış kala'),
  ranked('En çok şampiyonluk ilan edilen pist',aggregate(clinches,c=>c.race.circuit),driverTitles)
 ];
}

