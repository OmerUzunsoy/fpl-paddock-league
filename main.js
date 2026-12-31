import {decisions as fiaDecisions,decisionView,pointsView} from './discipline.js';
import {replayPage,mountReplay} from './replay.js';
import {sessionTable} from './china.js';
import {suzukaReport} from './suzuka.js';
import {seasonRoster,collectiblePilots,currentPilots,currentTeams,currentTeam,currentTeamMembers,academyTeams,academyPilots,photoNote} from './roster.js';
import {calculateRecords} from './records.js';
import {newSeason,sprintStatus} from './season.js';
import {L, standings, teamStandings, championshipPoints, team, pilot, gp, raceRows, driverCases, sanction, licence, stats, teamMembers} from './logic.js';
import {ratingReviews} from './rating-data.js';
import {buildSeasonRatings,ratingRows} from './driver-ratings.js';
import {ratingViews,ratingGuide} from './ratings-view.js';
import {buildRatingCards} from './overall.js';
import {rules} from './rules-data.js';
import {renderRaceTelemetry,mountLapComparison} from './race-telemetry.js';
import {mountFuel} from './fuel.js';
import {analysisShell,mountAnalysis} from './lap-analysis.js';
import {forms} from './form.js';
import {paddock,outline} from './paddock.js';
import {titleRace} from './title-race.js';
import {protectImages} from './media.js';
import {poster} from './poster.js';
import {sprintReport} from './china.js';
import {vitrin,mountSearch} from './vitrin.js';
import {pilotum,myPilot} from './pilotum.js';
import {seyir} from './seyir.js';
import {hesap} from './hesap.js';
import {kart} from './kart.js';
import {fantasy} from './fantasy.js';
import {oyunlar} from './oyunlar.js';
import {tahminLigi} from './tahmin-ligi.js';
import {giris} from './giris.js';
import {patron} from './patron.js';
import {start as startCloud} from './bulut.js';

protectImages();
const main = document.querySelector('main');
let restorePickerFocus;
let pilotCardObserver;
let lapComparison,analysis,replay,showcaseView;
const current = L.currentRound;
const isPointsSession = row => !row.session || row.session==='Yarış' || row.session==='Sprint';
const seasonTwoResults = newSeason.races.flatMap(event=>event.results.map(row=>({...row,event})));
const currentScoringResults = seasonTwoResults.filter(isPointsSession);
const seasonGuestDrivers = new Map(academyPilots.map(p=>[p.name,p]));
for(const row of currentScoringResults){
 if(!currentPilots.some(p=>p.name===row.name)&&!academyPilots.some(p=>p.id===row.pilotId)){
  const former=seasonRoster.find(p=>p.id===row.pilotId);
  seasonGuestDrivers.set(row.name,former??{id:row.pilotId||'etap-'+row.name,name:row.name,team:row.team,rosterStatus:'event'});
 }
}
const seasonDrivers=[...currentPilots,...seasonGuestDrivers.values()];
const archiveScoredRounds = [...new Set(L.results.filter(row=>isPointsSession(row)&&row.round<=current).map(row=>row.round))].sort((a,b)=>a-b);
const currentScoredRounds = [...new Set(currentScoringResults.map(row=>row.event.round))].sort((a,b)=>a-b);
const archivedRatings = new Map(buildRatingCards(L.pilots,ratingReviews,current).map(card=>[card.pilotId,card]));
const rankedDrivers=seasonDrivers.filter(p=>p.id&&p.rosterStatus!=='former');
// Ayrılanlar hesaba katılır ki takım arkadaşlarının reytingi oynamasın, sonra listeden çıkarılır.
const currentRatings=buildSeasonRatings([...rankedDrivers,...collectiblePilots],newSeason.races);
const collectibles=collectiblePilots.map(p=>({pilot:p,rating:currentRatings.get(p.id)}));
for(const p of collectiblePilots)currentRatings.delete(p.id);
function rankedPoints(rows) {
 rows.sort((a,b)=>b.points-a.points||nameOf(a.name).localeCompare(nameOf(b.name),'tr'));
 return rows.map(row=>({...row,rank:rows.findIndex(other=>other.points===row.points)+1}));
}
function seasonStandings(kind, archive=false, throughRound=archive?current:Infinity) {
 const drivers=kind==='pilotlar';
 if(archive){
  if(!drivers)return teamStandings(throughRound);
  const rows=standings(throughRound);
  const unknown=L.results.filter(row=>row.round<=throughRound && row.session==='Yarış' && !pilot(row.name));
  for(const name of new Set(unknown.map(row=>row.name))){
   rows.push({name,team:null,points:unknown.filter(row=>row.name===name).reduce((total,row)=>total+row.points,0)});
  }
  return rankedPoints(rows);
 }
 const results=currentScoringResults.filter(row=>row.event.round<=throughRound);
 const entrants=drivers?[...currentPilots,...[...seasonGuestDrivers.values()].filter(p=>p.rosterStatus!=='former'&&results.some(row=>row.name===p.name))]:currentTeams;
 const rows=entrants.map(item=>({...item,points:results.filter(row=>(drivers?row.name:row.team)===item.name)
  .reduce((sum,row)=>sum+(row.points??0),0)}));
 return rankedPoints(rows).map(row=>({...row,rank:results.length?row.rank:null}));
}
function withStandingMovement(rows,previousRows) {
 const previousRanks=new Map(previousRows.map(row=>[row.name,row.rank]));
 return rows.map(row=>{
  const before=previousRanks.get(row.name);
  return {...row,change:before!=null && row.rank!=null ? before-row.rank : 0};
 });
}
function standingsWithMovement(kind,archive=false) {
 const rows=seasonStandings(kind,archive);
 const previousRound=(archive?archiveScoredRounds:currentScoredRounds).at(-2);
 return previousRound==null ? rows : withStandingMovement(rows,seasonStandings(kind,archive,previousRound));
}
function trophyImage(kind, large=false) {
 const drivers=kind==='driver';
 return '<img class="trophy-image'+(large?' trophy-large':'')+'" data-kind="'+kind+'" src="assets/f1-'+
  (drivers?'drivers':'constructors')+'-trophy.png" alt="'+
  (large?(drivers?'F1 Pilotlar Dünya Şampiyonası kupası':'F1 Takımlar Dünya Şampiyonası kupası'):'')+'">';
}
function championBadge(kind,name) {
 if(L.championship[kind]!==name)return '';
 return '<span class="champion-badge">'+trophyImage(kind)+'<small>1. sezon şampiyonu</small></span>';
}
function championshipShowcase() {
 const winner=pilot(L.championship.driver);
 const constructor=team(L.championship.team);
 const winners=[
  {kind:'driver',label:'Pilotlar şampiyonu',name:nameOf(winner.name),
   url:href('pilot',winner.id),color:team(winner.team).color},
  {kind:'team',label:'Takımlar şampiyonu',name:constructor.name,
   url:href('takim',constructor.name)+'/1',color:constructor.color}
 ];
 return '<section class="home-block archive-news"><div class="section-title"><h2>1. sezon şampiyonları</h2><a href="#sampiyonlar">Şampiyonlar duvarı</a></div>'+
  '<div class="trophy-showcase">'+winners.map(entry=>
   '<a class="trophy-card" href="'+entry.url+'" style="--team:'+entry.color+'"><div class="trophy-copy"><span>'+entry.label+'</span><h3>'+esc(entry.name)+'</h3></div><div class="trophy-display">'+trophyImage(entry.kind,true)+'</div></a>'
  ).join('')+'</div></section>';
}

const pad = n => String(n).padStart(2,'0');
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pilotByName = name => seasonRoster.find(p=>p.name===name||p.archiveName===name) || seasonGuestDrivers.get(name) || pilot(name);
const nameOf = n => pilotByName(n)?.displayName || n;
// Ayrılan pilotun 1. sezon kaydı yoksa profili de yoktur.
const hidden = p => p?.rosterStatus==='former'&&!p.archived;
const href = (page, id) => '#' + page + '/' + encodeURIComponent(id);
const streamUrl = 'https://kick.com/formulapaddockleague';
const joinUrl = 'https://discord.gg/bwfjcZ9CZZ';
let clockTimer;
function raceDateLabel(event) {
 return new Intl.DateTimeFormat('tr-TR', {
  timeZone:'Europe/Istanbul',weekday:'long',day:'numeric',month:'long'
 }).format(new Date(event.startsAt));
}
function raceTimeLabel(event) {
 return new Intl.DateTimeFormat('tr-TR', {
  timeZone:'Europe/Istanbul',hour:'2-digit',minute:'2-digit'
 }).format(new Date(event.startsAt)) + ' TSİ';
}
const youtubeUrl = 'https://www.youtube.com/@FormulaPaddockLeague';
const socials = [
 ['instagram','Instagram','https://www.instagram.com/formulapaddockturkiye?hvrq=cmgwdWtkY2s0bXBw'],
 ['tiktok','TikTok','https://www.tiktok.com/@formulapaddockleague?_r=1&_t=ZS-9C1lf6IyDAd'],
 ['kick','Kick',streamUrl],
 ['youtube','YouTube',youtubeUrl]
];
const archiveEvents = L.races.map(r=>({...r,id:String(r.round),archived:true}));
const raceEvents = [...newSeason.races,...archiveEvents];
// Yarış başladıktan sonra üç saat boyunca vitrinde kalır; o sırada yayın bağlantısı öne çıkar.
const liveWindow = 3*3600e3;
const firstEvent = () => newSeason.races.find(r=>!r.completed && Date.parse(r.startsAt)+liveWindow>Date.now()) || newSeason.races.at(-1) || raceEvents[0];
const eventById = id => raceEvents.find(r=>r.id===id);
const upcomingSessions = newSeason.races.filter(event=>!event.completed)
 .flatMap(event=>(event.sessions||[]).map(session=>({event,session,start:Date.parse(session.startsAt)})))
 .filter(({start})=>Number.isFinite(start)).sort((a,b)=>a.start-b.start);
const countryNames = new Intl.DisplayNames(['tr'],{type:'region'});
function raceFlag(event,className=''){
 if(!event?.flag)return '';
 const code=event.flag.match(/flag-([a-z]{2})\.png$/i)?.[1];
 const title=code?' title="'+esc(countryNames.of(code.toUpperCase()))+'"':'';
 return '<img class="race-flag '+className+'" src="'+esc(event.flag)+'" alt=""'+title+'>';
}

function countdownParts(remaining) {
 return [Math.floor(remaining/86400),Math.floor(remaining/3600)%24,Math.floor(remaining/60)%60,remaining%60];
}
function tickRaceClock(event) {
 const fields = document.querySelectorAll('.count-unit b');
 if(!fields.length)return;
 const remaining = Math.max(0, Math.ceil((Date.parse(event.startsAt)-Date.now())/1000));
 const values = countdownParts(remaining);
 fields.forEach((field,i)=>{field.textContent=pad(values[i]);});
 if(remaining===0){
  clearInterval(clockTimer);
  document.querySelector('.race-clock').hidden=true;
  const live=Date.now()-Date.parse(event.startsAt)<liveWindow;
  document.querySelector('.clock-title').textContent=live?'Yarış zamanı! Canlı yayın Kick’te.':'Sonuç bekleniyor';
  document.querySelector('.gp-hero')?.classList.toggle('is-live',live);
 }
}
function externalAction(url, service, text){
 return '<a class="event-action '+service+'" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer"><img src="assets/'+service+'.svg" alt="">'+text+'</a>';
}
function socialLinks() {
 return '<section class="drawer-social" aria-labelledby="drawer-social-title"><h2 id="drawer-social-title">Ligi takip et</h2><div class="drawer-social-links">'+
  socials.map(([brand,label,url])=>externalAction(url,brand,label)).join('')+'</div></section>';
}
function heroPodium(event){
 if(!event.completed&&!event.archived)return '';
 const podium=eventPodium(event);
 if(podium.length!==3)return '';
 return `<ol class="hero-podium" aria-label="${esc(event.name)} Grand Prix podyumu">${podium.map(row=>{
  const driver=eventPilot(event,row.name);
  const constructor=event.archived?team(row.team):currentTeam(row.team);
  const url=driver?.id&&!hidden(driver)?href('pilot',driver.id)+(event.archived?'/genel/1':'/genel/2'):href('sonuclar',event.id);
  return `<li class="step-${row.position}" style="--team:${constructor?.color||'#acafbc'}">
   <a href="${url}">
    <div class="podium-stage"><b>P${row.position}</b>${driver?portrait(driver,'podium-cutout'):''}</div>
    <div class="podium-base"><strong>${podiumName(row.name,driver)}</strong><small>${esc(row.team||'')}</small></div>
   </a>
  </li>`;
 }).join('')}</ol>`;
}
const icons = {
 home:'<path d="m3 10 9-7 9 7M5 9v11h5v-6h4v6h5V9"/>',
 results:'<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 9h8m-8 4h8m-8 4h5"/>',
 standings:'<path d="M3 20h18M5 20v-6h4v6m1 0V6h4v14m1 0v-9h4v9"/>',
 book:'<path d="M12 6c-3-2-6-3-9-2v14c3-1 6 0 9 2 3-2 6-3 9-2V4c-3-1-6 0-9 2Zm0 0v14"/>',
 record:'<path d="M7 3h10v6a5 5 0 0 1-10 0ZM7 5H3v2c0 3 2 5 5 5m9-7h4v2c0 3-2 5-5 5m-4 2v5m-4 2h8"/>',
 moon:'<path d="M20.8 15.1A9 9 0 0 1 8.9 3.2 9 9 0 1 0 20.8 15.1Z"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2"/>',
 flag:'<path d="M4 21V4m0 1c5-4 10 4 16 0v10c-6 4-11-4-16 0"/><path d="M8 4v5l4 1V5m0 5v5l4 1v-5l4-1"/>',
 calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 11h18"/>',
 pin:'<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 0 1 14 0Z"/><circle cx="12" cy="10" r="2.4"/>',
 helmet:'<path d="M3 16a9 9 0 1 1 18-2l-3 5H8l-5-3Z"/><path d="m11 10 10 1-3 4-6-1Z"/>',
 car:'<path d="m3 15 2-5 4-1 3-4h4l3 6 2 1v5H3Z"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/><path d="M9 9h8"/>',
};
const icon = key => '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+icons[key]+'</svg>';
const date = r => r.startsAt ? new Intl.DateTimeFormat('tr-TR',{timeZone:'Europe/Istanbul',day:'numeric',month:'long',year:'numeric'}).format(new Date(r.startsAt)) : '';
const shortDate = r => new Intl.DateTimeFormat('tr-TR',{timeZone:'Europe/Istanbul',day:'numeric',month:'short'}).format(new Date(r.startsAt));
const heading = (title,sub='',season='2. SEZON',event) => '<div class="page-heading"><div class="kicker">FPL <i></i> '+esc(season)+'</div><h1'+(event?' class="race-heading"':'')+'>'+raceFlag(event)+esc(title)+'</h1>'+(sub?'<p>'+esc(sub)+'</p>':'')+'</div>';
const pilotLink = name => {
 const p=pilotByName(name);
 return p&&!hidden(p) ? '<a href="'+href('pilot',p.id)+'">'+esc(nameOf(name))+'</a>' : esc(name);
};
function withRaceNumber(label,number) {
 if(number==null)return label;
 return '<span class="numbered-pilot">'+label+'<span class="table-car-number" aria-label="Araç numarası '+esc(number)+'">#'+esc(number)+'</span></span>';
}
function numberedPilot(name,archive=false) {
 return withRaceNumber(pilotLink(name),(archive?pilot(name):pilotByName(name))?.raceNumber);
}
function podiumName(name,driver) {
 return withRaceNumber('<span>'+esc(nameOf(name))+'</span>',driver?.raceNumber);
}
const teamLink = (name,archive=false) => academyTeams.some(t=>t.name===name)?esc(name):name ? '<a href="'+href('takim',name)+(archive?'/1':'')+'">'+esc(name)+'</a>' : '—';
function teamLogo(t){
 if(!t?.name)return '';
 if(t.series)return '<span class="team-emblem academy-emblem">'+esc(t.series)+'</span>';
 return '<span class="team-emblem" style="--team:'+t.color+'">'+
  (t.logo?'<img src="'+esc(t.logo)+'" alt="" loading="eager">':'<b>'+esc(t.name.split(' ').map(s=>s[0]).slice(0,2).join(''))+'</b>')+'</span>';
}
function teamLabel(name,archive=false){
 const t=archive?team(name):currentTeam(name);
 return name?'<span class="team-label">'+teamLogo(t)+teamLink(name,archive)+'</span>':'—';
}
function rankCell(rank,change=0) {
 const rankText='<span class="rank">'+(rank==null?'—':pad(rank))+'</span>';
 if(!change)return rankText;
 const up=change>0;
 const places=Math.abs(change);
 const description=places+' sıra '+(up?'yükseldi':'geriledi');
 return '<span class="standing-rank">'+rankText+'<span class="standing-movement '+(up?'up':'down')+
  '" role="img" aria-label="'+description+'" title="'+description+'"><span aria-hidden="true">'+
  (up?'↑':'↓')+places+'</span></span></span>';
}
function table(labels,rows,cls='') {
 return '<div class="table-wrap"><table class="'+cls+'"><thead><tr>'+labels.map(v=>'<th scope="col">'+v+'</th>').join('')+'</tr></thead><tbody>'+rows.join('')+'</tbody></table></div>';
}
const leaguePortraits=new Map([...seasonRoster,...academyPilots].filter(p=>p.leaguePortrait&&!hidden(p)).map(p=>[p.id,p]));
const portraitEntry=p=>leaguePortraits.get(p?.id)||p;
const portraitUrl = p => p?.thumbnail||p?.portrait?.replace('assets/', 'assets/portrait-');
const portraitAlt = p => p.leaguePortrait ? nameOf(p.name) : p.representative ? 'Temsilî portre: '+p.representative : nameOf(p.name);

function portrait(p, className=''){
 if(hidden(p))return '';
 const entry=portraitEntry(p);
 const url=portraitUrl(entry);
 if(!url) return '<span class="monogram '+className+'" aria-label="Portre bulunmuyor">'+esc(nameOf(p.name).split(' ').map(w=>w[0]).slice(0,2).join(''))+'</span>';
 return '<img class="portrait '+className+'" src="'+esc(url)+'" data-alternate="'+esc(entry.portrait||'')+'" alt="'+esc(portraitAlt(entry))+'" loading="eager">';
}
function carNumber(p,archive) {
 return !archive && p.raceNumber!=null
  ? '<span class="car-number" aria-label="Araç numarası '+esc(p.raceNumber)+'">#'+esc(p.raceNumber)+'</span>' : '';
}
function crewCard(t,archive=false) {
 const crew=archive?teamMembers(t.name):currentTeamMembers(t.name);
 const teamUrl=href('takim',t.name)+(archive?'/1':'');
 const position=t.rank==null?'':('<span>'+pad(t.rank)+'. sıra</span>');
 return '<article class="constructor" style="--team:'+t.color+'">'+
  '<div class="constructor-stage">'+
   '<a class="constructor-name" href="'+teamUrl+'"><h3>'+esc(t.name)+'</h3>'+teamLogo(t)+'</a>'+
   championBadge('team',t.name)+
   '<a class="constructor-car" href="'+teamUrl+'"><img loading="lazy" src="'+t.car+'" alt="'+esc(t.name)+' aracı"></a>'+
  '</div>'+
  '<div class="constructor-roster-head"><span>Pilot kadrosu</span><div>'+position+'<strong>'+t.points+' puan</strong></div></div>'+
  '<div class="crew-pair">'+crew.map(p=>
   '<a class="crew-member" href="'+href('pilot',p.id)+'"><div class="crew-photo">'+carNumber(p,archive)+portrait(p)+(archive?'':photoNote(p))+'</div><strong>'+esc(nameOf(p.name))+'</strong></a>'
  ).join('')+(archive?(crew.length?'':'<span class="unoccupied">Arşivde aktif pilot yok</span>'):(crew.length<2?'<div class="crew-member vacant-seat"><span class="crew-photo"></span><strong>Boş koltuk</strong></div>':''))+'</div>'+
  '<div class="constructor-footer"><span>'+(archive?'F1 26':'F1 25 · '+esc(t.model))+'</span><a href="'+teamUrl+'">Takım profili</a></div></article>';
}

function academyLabel(p){
 if(!p.academy)return '';
 return `<span class="academy-label"><img src="${esc(currentTeam(p.academy).logo)}" alt="">${esc(p.academy)} Akademisi</span>`;
}
const ratingRounds=[...new Set([...currentRatings.values()].flatMap(r=>r.history.map(h=>h.round)))].sort((a,b)=>a-b);
function ratingDelta(rating,archive) {
 const round=(archive?archiveScoredRounds:ratingRounds).at(-1);
 const review=rating?.history.at(-1);
 if(!review || review.round!==round)return '';
 const {delta,previous,current,gp}=review;
 const tone=delta>0?'gain':delta<0?'loss':'flat';
 const text=delta>0?'+'+delta:delta<0?'−'+Math.abs(delta):'0';
 const label=esc(gp+' GP · Reyting '+previous+' → '+current+' ('+text+')');
 return '<span class="rating-delta '+tone+'" title="'+label+'" aria-label="'+label+'">'+text+'</span>';
}
function pilotCard(p,archive) {
 const t = archive?team(p.team):currentTeam(p.team);
 const words = nameOf(p.name).split(' ');
 const surname = words.pop();
 const rating=(archive?archivedRatings:currentRatings).get(p.id);
 const image = portraitUrl(portraitEntry(p))
  ? portrait(p, 'roster-photo')
  : p.raceNumber!=null
   ? '<span class="roster-number" aria-label="Yarış numarası ' + esc(p.raceNumber) + '">' + esc(p.raceNumber) + '</span>'
   : portrait(p,'roster-initials');
 return `<a class="roster-card${p.academy?' academy-livery':''}" href="${href('pilot',p.id)+(archive?'/genel/1':'')}" style="--team:${t.color}">
   ${carNumber(p,archive)}
   <div class="roster-info">
     ${p.rank?'<span class="roster-place" aria-label="Şampiyonada '+p.rank+'. sıra">P'+p.rank+'</span>':''}
     <div class="roster-name-row"><h2><span>${esc(words.join(' '))}</span><strong>${esc(surname)}</strong></h2></div>
     <span class="roster-team">${teamLogo(t)}${esc(t.name||'Takımsız')}${p.rosterStatus==='event'?' · Etap katılımcısı':p.rosterStatus==='reserve'?' · Yedek pilot':''}</span>
     ${academyLabel(p)}
     ${championBadge('driver',p.name)}
     <div class="roster-metrics"><span><b>${p.points}</b><small>PUAN</small></span>
      <span title="${rating?.reviewCount?rating.reviewCount+' yarış değerlendirildi':'Başlangıç reytingi'}"><b>${rating?.current??'—'}${ratingDelta(rating,archive)}</b><small>REYTİNG</small></span></div>
   </div>
   ${image}${archive?'':photoNote(p)}
 </a>`;
}
function seasonPilotRows(archive,throughRound=archive?current:Infinity) {
 const standingsRows=seasonStandings('pilotlar',archive,throughRound);
 if(!archive)return standingsRows;
 return L.pilots.flatMap(p=>{
  const scored=standingsRows.find(item=>item.id===p.id);
  const snapshot=stats(p.name);
  if(!scored && !snapshot.results.length && !archivedRatings.get(p.id)?.reviewCount)return [];
  return [{...p,team:p.team||snapshot.results.at(-1)?.team,points:scored?.points??championshipPoints(p.name,throughRound),rank:scored?.rank}];
 });
}
function ratingLeaderboard(rows,ratings,archive,showCards) {
 const previousRound=(archive?archiveScoredRounds:ratingRounds).at(-2);
 // Apply the same tie-breaks to both snapshots so arrows reflect the displayed order.
 function ordered(pilots,round) {
  return pilots.map(p=>{
   const rating=ratings.get(p.id);
   const score=round==null?rating?.current:
    rating?.history.findLast(entry=>entry.round<=round)?.current??rating?.baseline;
   return {p,score};
  }).sort((a,b)=>(b.score??-1)-(a.score??-1)||b.p.points-a.p.points||
   nameOf(a.p.name).localeCompare(nameOf(b.p.name),'tr'));
 }
 const previous=previousRound==null?[]:ordered(seasonPilotRows(archive,previousRound),previousRound);
 const priorRanks=new Map(previous.map(({p},index)=>[p.id,index+1]));
 const ranked=ordered(rows);
 if(showCards)return cardsUI.collection(ranked,ratingRounds.at(-1));
 const entries=ranked.map(({p,score},index)=>{
  const rank=index+1;
  const change=(priorRanks.get(p.id)??rank)-rank;
  const t=archive?team(p.team):currentTeam(p.team);
  const url=href('pilot',p.id)+(archive?'/genel/1':'/reyting/2');
  const identity=withRaceNumber('<span>'+esc(nameOf(p.name))+'</span>',p.raceNumber);
  const teamName=esc(p.team||'Takımsız');
  return '<tr style="--team:'+t.color+'"><td>'+rankCell(rank,change)+'</td>'+
   '<td><a class="rated-driver" href="'+url+'">'+portrait(p,'row-portrait')+
   '<span><strong>'+identity+'</strong><small>'+teamName+'</small></span></a></td>'+
   '<td>'+teamLabel(p.team,archive)+'</td><td>'+p.points+'</td>'+
   '<td><a href="'+url+'" class="rating-total"><b class="rating-value">'+(score??'—')+'</b>'+ratingDelta(ratings.get(p.id),archive)+'</a></td></tr>';
 });
 return table(['Sıra','Pilot','Takım','Puan','Reyting ↓'],entries,'rating-board');
}
function pilotRoster(seasonKey,sortKey) {
 const archive=seasonKey==='1';
 const showCards=!archive&&sortKey==='kartlar';
 const byRating=sortKey==='reyting'||showCards;
 const season=archive?'1':'2';
 const rows=seasonPilotRows(archive);
 const ratings=archive?archivedRatings:currentRatings;
 const sortToolbar='<div class="season-toolbar pilot-toolbar">'+
  seasonPicker(archive,'#pilotlar/2'+(byRating?'/reyting':''),'#pilotlar/1'+(byRating?'/reyting':''))+
  (archive?'':'<a class="pit-link" href="#karsilastir">Pilotları karşılaştır ↗</a>')+
  '<nav class="pilot-sort" aria-label="Pilotları sırala"><a href="#pilotlar/'+season+'"'+
  (!byRating?' aria-current="page"':'')+'>Takıma göre</a><a href="#pilotlar/'+season+'/reyting"'+
  (byRating?' aria-current="page"':'')+'>Reytinge göre</a></nav></div>';
 const teams=archive?L.teams:[...currentTeams,...academyTeams];
 const cards=byRating?ratingLeaderboard(rows,ratings,archive,showCards):[...teams,{name:null,color:'#8c93a4'}].map(t=>{
  const members=rows.filter(p=>(p.team||null)===t.name).sort((a,b)=>(a.seat??99)-(b.seat??99)||nameOf(a.name).localeCompare(nameOf(b.name),'tr'));
  if(!members.length)return '';
  return '<section class="pilot-group" style="--team:'+t.color+'"><div class="pilot-group-heading">'+teamLogo(t)+
   '<h2>'+(t.name?teamLink(t.name,archive):'Takımsız pilotlar')+'</h2></div>'+
   '<div class="roster-grid">'+members.map(p=>pilotCard(p,archive)).join('')+'</div></section>';
 }).join('');
 return heading('Pilotlar',archive?'1. sezon kadrosu ve reytingleri':'Takım kadroları ve sürücü reytingleri',archive?'1. SEZON':'2. SEZON')+
  sortToolbar+
  (archive?'':'<div class="ovr-tools">'+(byRating?'<a href="#pilotlar/2/reyting" '+(!showCards?'aria-current="page"':'')+'>Liste</a>':'')+'<a href="#pilotlar/2/kartlar" '+(showCards?'aria-current="page"':'')+'>Pilot kartları</a></div>')+
  (archive?'':ratingGuide)+
  '<p class="note roster-note">'+(showCards?'Kartlar genel reytinge göre sıralanır. Etap notlarını görmek için bir pilot seç.':byRating?'Eşit reytinglerde önce sezon puanı, sonra pilot adı belirleyici. Oklar sıra değişimini, reytingin yanındaki sayı son etaptaki reyting değişimini gösterir.':archive?'Eski sitede yayımlanan yarış değerlendirmeleri.':'Her pilot sezona 65 reytingle başlar.')+'</p>'+cards;
}
function transferList(){
 // Sezon içi değişiklik kendi tablosunda durur, sezon başı tablosunda pilotun 2. sezona başladığı takım kalır.
 const start=p=>p.movedFrom||p.team;
 const row=(p,source,target,season)=>{
  const from=season==='2'?currentTeam(source):team(source),to=currentTeam(target);
  return `<tr style="--team:${to.color}">
   <td><a class="transfer-driver" href="${href('pilot',p.id)}">
    <span class="transfer-photo">${portrait(p,'transfer-face')}</span>
    ${withRaceNumber('<span>'+esc(p.displayName)+'</span>',p.raceNumber)}
   </a></td>
   <td><div class="transfer-from">
    <a href="${href('takim',from.name)}/${season}">${teamLogo(from)}${esc(from.name)}</a>
    <svg viewBox="0 0 32 16" aria-hidden="true"><path d="M1 8H29M22 1L29 8L22 15" fill="none" stroke="currentColor" stroke-width="2.3"/></svg>
   </div></td>
   <td><a class="transfer-to" href="${href('takim',to.name)}/2">
    ${teamLogo(to)}${esc(to.name)}
    <img class="transfer-car" src="${esc(to.car)}" alt="" loading="lazy">
   </a></td>
  </tr>`;
 };
 const midway=currentPilots.filter(p=>p.movedFrom),opening=currentPilots.filter(p=>p.previousTeam && p.previousTeam!==start(p));
 return '<section id="transferler" class="transfer-feed">'+
  (midway.length?'<div class="section-title"><h2>Sezon içi transferler</h2></div>'+table(['Pilot','Eski takımı','Yeni takımı'],midway.map(p=>row(p,p.movedFrom,p.team,'2')),'transfer-table'):'')+
  '<div class="section-title"><h2>2. sezon transferleri</h2></div>'+
  table(['Pilot','1. sezon takımı','2. sezon takımı'],opening.map(p=>row(p,p.previousTeam,start(p),'1')),'transfer-table')+'</section>';
}
function teamRoster(seasonKey){
 const archive=seasonKey==='1';
 const rows=seasonStandings('takimlar',archive);
 return heading('Takımlar',(archive?'F1 26 · ':'F1 25 · ')+rows.length+' takım',archive?'1. SEZON':'2. SEZON')+
  '<div class="season-toolbar">'+seasonPicker(archive,'#takimlar/2','#takimlar/1')+'</div>'+
  '<div class="constructor-grid teams-feature-grid">'+rows.map(t=>crewCard(t,archive)).join('')+'</div>'+
  (archive?'':transferList());
}

function eventPilot(event,name){
 return event.archived?pilot(name):pilotByName(name);
}
function resultDriver(name,archive,teamName) {
 const p=archive?(pilot(name)||pilotByName(name)):pilotByName(name);
 const t=archive?team(teamName):currentTeam(teamName);
 return '<div class="result-driver" style="--team:'+t.color+'">'+(p?portrait(p,'row-portrait'):'')+
  '<strong>'+numberedPilot(name,archive)+'</strong></div>';
}
function resultAccent(row){
 if(row.status==='DNF'||row.status==='DNS')return ' result-retired';
 if(row.status && row.status!=='FIN' && !row.classified)return '';
 return ({1:' result-gold',2:' result-silver',3:' result-bronze'})[row.position]||'';
}
function historyResult(row){
 const classified=!row.status||row.status==='FIN'||row.classified;
 const position=esc(row.position??'—');
 const label=classified?position+(row.classified&&row.status==='DNF'?'. DNF':''):esc(row.status);
 return '<span class="history-result'+resultAccent(row)+'">'+label+'</span>';
}
function resultTeam(name,archive){
 const t=archive?team(name):currentTeam(name);
 return name?'<div class="result-team">'+teamLabel(name,archive)+
  (t.car?'<img class="result-car" src="'+t.car+'" alt="" loading="lazy">':'')+'</div>':'—';
}
function eventPodium(event){
 const podium=event.archived?raceRows(event.round):(event.results||[]).filter(row=>!row.session||row.session==='Yarış');
 return podium.filter(row=>row.position>0 && row.position<=3 && row.status!=='DSQ').sort((a,b)=>a.position-b.position);
}
function eventCard(e){
 const podium=eventPodium(e);
 return `<a class="schedule-card${e===firstEvent()?' is-next':e.completed||e.archived?' is-done':''}" href="${href('yaris',e.id)}"><div class="schedule-main"><div class="schedule-copy">
 <div class="schedule-meta"><span>ETAP ${pad(e.round)}</span></div>
 <h3>${raceFlag(e)}${esc(e.name)}</h3>
 <p>${esc(e.circuit||'Pist açıklanacak')}${sprintStatus(e)?' · Sprint':''}</p>
 <span class="schedule-date">${date(e) || (e.completed?'Tamamlandı':'Tarih bekleniyor')}</span>
 </div><div class="schedule-visual"><img class="schedule-image" src="${e.photo||'assets/gp-12.webp'}" alt="" loading="lazy">${outline(e)}</div></div>
 ${podium.length?'<div class="schedule-podium">'+podium.map(row=>'<div><small>P'+row.position+'</small>'+(eventPilot(e,row.name)?portrait(eventPilot(e,row.name),'podium-photo'):'')+'<strong>'+esc(nameOf(row.name))+'</strong></div>').join('')+'</div>':
  '<div class="schedule-pending"><span>'+ (e.completed?'Sonuç bekleniyor':'Yarış programı')+'</span></div>'}</a>`;
}
function seasonPicker(archive, currentUrl, archiveUrl) {
 return seasonMenu([
  {label:'2. sezon',url:currentUrl,selected:!archive},
  {label:'1. sezon',url:archiveUrl,selected:archive}
 ]);
}
function seasonMenu(options) {
 const active=esc(options.find(option=>option.selected).label);
 return '<details class="season-picker"><summary aria-label="Sezon seçimi · '+active+'">'+
  active+'</summary><div class="season-options" aria-label="Sezonlar">'+
  options.map(({label,url,selected})=>'<a href="'+esc(url)+'"'+(selected?' aria-current="page"':'')+'>'+esc(label)+'</a>').join('')+
  '</div></details>';
}
function calendar(seasonKey){
 const archive=seasonKey==='1';
 const races=archive?archiveEvents:newSeason.races;
 return heading('Yarış takvimi',archive?'Tamamlanan '+races.length+' etap':races.length+' etap · Türkiye saati',archive?'1. SEZON':'2. SEZON')+
  '<div class="season-toolbar">'+seasonPicker(archive,'#takvim/2','#takvim/1')+
  '<a class="back" href="#sonuclar/sezon/'+(archive?'1':'2')+'">Yarış sonuçları</a></div>'+
  '<section class="season-schedule"><div class="schedule-grid">'+races.map(eventCard).join('')+'</div>'+
  '<p class="note">Pist çizimleri © 2024–2026 <a href="https://github.com/f1db/f1-circuits-svg">Jules Roy · F1DB</a> · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a></p>'+
  (archive?'':(
  '<details class="weekly"><summary>Haftalık oturum düzeni</summary><p>Haftada iki yarış planlanıyor. Etap kartlarında o yarışa ait saatler yer alır.</p>'+table(['Gün','Oturum','Saat (TSİ)'],newSeason.weekly.map(r=>'<tr>'+r.map(x=>'<td>'+esc(x)+'</td>').join('')+'</tr>'))+
  '<p>Sprint etapları, paylaşılan lig takvimindeki işaretleri izler.</p></details>'))+'</section>';
}
function newEventDetail(event,tab,fromResults=false){
 if(tab==='Sıralama'&&!event.telemetry)tab='siralama';
 // Yarış yapılmadan önce girilen oturumlar kendi sekmelerinde görünür.
 const early=event.completed||event.telemetry?[]:[['Sıralama','siralama','Q'],['Sprint','sprint',''],['Sprint sıralaması','sprint-siralama','SQ']].filter(([name])=>event.results.some(r=>r.session===name));
 if(!event.completed&&!event.telemetry&&fromResults&&!tab&&early.length)tab=early[0][1];
 const shown=early.find(([name,slug])=>tab===slug||tab===name);
 if(!event.completed&&!event.telemetry&&!shown&&!(tab==='analiz'&&event.traces))return showcase.preview(event);
 const rankings=tab==='performans'?'<a class="back" href="#power-ranking">Power Ranking · Yarış seç</a>':'';
 const stage={cin:'Shanghai · 11–12 Aralık 2026',japonya:'Suzuka · 15–16 Aralık 2026',bahreyn:'Sakhir · 18–19 Aralık 2026','suudi-arabistan':'Cidde · 22–23 Aralık 2026',miami:'Miami · 25–26 Aralık 2026'}[event.id];
 if(stage){
  const nav=rankings||(fromResults?resultsFilter(false,event.id):'<a class="back" href="#takvim/2">Yarış takvimi</a>');
  return nav+heading(event.name+' Grand Prix',stage,'2. SEZON · ETAP '+pad(event.round),event)+
   raceTools(event,tab)+(event.hasSprint?sprintReport:suzukaReport)(event,tab,href(fromResults?'sonuclar':'yaris',event.id),{table,rankCell,resultDriver,resultTeam,esc,nameOf,pilotByName,portrait,currentTeam,rating:id=>currentRatings.get(id)?.history.find(r=>r.round===event.round)});
 }
 if(event.telemetry){
  const nav=rankings||(fromResults?resultsFilter(false,event.id):'<a class="back" href="'+href('sonuclar',event.id)+'">Yarış sonuçları</a>');
  return nav+heading(event.name+' Grand Prix',event.circuit+' · '+date(event),'2. SEZON · ETAP '+pad(event.round),event)+
   raceTools(event,tab)+renderRaceTelemetry(event,tab,{
    esc,table,nameOf,pilotByName,portrait,currentTeam,resultDriver,resultTeam,rankCell,
    url:href(fromResults?'sonuclar':'yaris',event.id),
    rating:id=>currentRatings.get(id)?.history.find(review=>review.round===event.round),
   });
 }
 const sprint=sprintStatus(event);
 const sessions=event.sessions??[];
 const qualifiers=sprint && !sessions.some(s=>s.name==='Sprint sıralaması')
  ? [{name:'Sprint sıralaması',label:'Yarış günü · 19.00 TSİ'}] : [];
 const program=[...sessions.filter(s=>s.name!=='Yarış'),...qualifiers,...sessions.filter(s=>s.name==='Yarış')];
 const url=href(fromResults?'sonuclar':'yaris',event.id);
 const head=(fromResults?'':'<a class="back" href="#takvim/2">Yarış takvimi</a>')+heading(event.name,event.circuit||'Pist açıklanacak','2. SEZON',event)+
  (fromResults?resultsFilter(false,event.id):'')+
  (early.length||event.traces?'<nav class="race-data-tabs" aria-label="Etap verileri">'+[...early.map(([name,slug])=>[slug,name]),...(early.length?[]:[['','Program ve sonuçlar']]),...(event.traces?[['analiz','Hızlı tur analizi']]:[])].map(([slug,name])=>'<a href="'+url+(slug?'/'+slug:'')+'"'+((tab==='analiz'?slug==='analiz':shown?slug===shown[1]:!slug)?' aria-current="page"':'')+'>'+name+'</a>').join('')+'</nav>':'');
 if(tab==='analiz'&&event.traces)return head+analysisShell();
 if(shown){
  const [name,,prefix]=shown,rows=event.results.filter(r=>r.session===name),at=sessions.find(s=>s.name===name&&s.startsAt);
  const info=event.notes?.[name]||(at?shortDate(at)+' · ':'')+(rows.every(r=>r.times?.length===1)?'Tek seans · ':'')+rows.length+' pilot';
  return head+(name==='Sprint'?raceTools(event,'Sprint'):'')+sessionTable(rows,name,prefix,name==='Sprint',info,event.traces?url:null,{table,rankCell,resultDriver,resultTeam});
 }
 return head+
  '<section class="profile-section"><h2>Oturum programı</h2>'+table(['Oturum','Türkiye saati'],program.map(s=>'<tr><td>'+esc(s.name)+'</td><td>'+esc(s.label||raceDateLabel(s)+' · '+raceTimeLabel(s))+'</td></tr>'))+
  '<p class="note">'+(sprint===true?'Sprint programı':sprint===false?'Sprint yapılmıyor':'Sprint durumu pist ve sezon seçimiyle belli olacak')+'</p></section>'+
  '<section class="profile-section"><h2>Yarış sonucu</h2>'+(event.results?.length?table(['Sıra','Pilot','Takım','Durum','Puan'],event.results.map(row=>'<tr><td>'+esc(row.position??'—')+'</td><td>'+resultDriver(row.name,false,row.team)+'</td><td>'+resultTeam(row.team,false)+'</td><td>'+esc(row.status||'—')+'</td><td class="points">'+esc(row.points??0)+'</td></tr>'),'race-results-table'):'<p class="note">Sonuçlar henüz girilmedi.</p>')+'</section>';
}
function raceResults(selected,session){
 const event=eventById(selected);
 if(event) return event.archived?race(event.id,session,true):newEventDetail(event,session,true);
 const archive=selected==='sezon' && session==='1';
 const races=archive?archiveEvents:newSeason.races;
 const rows=races.map(e=>{
  const winner=eventPodium(e)[0];
  return '<tr><td><a class="result-track" href="'+href('sonuclar',e.id)+'">'+raceFlag(e)+esc(e.name)+'</a></td><td>'+esc(date(e)||'—')+'</td>'+(archive?'<td>'+(e.poleDriver?numberedPilot(e.poleDriver,true):'—')+'</td>':'')+'<td>'+(winner?resultDriver(winner.name,archive,winner.team):'—')+'</td><td>'+resultTeam(winner?.team,archive)+'</td><td>'+ (e.results?.some(r=>r.session==='Sıralama')&&!e.completed?'<a class="text-link" href="'+href('sonuclar',e.id)+'/siralama">Sıralama</a>':e.telemetry?'<a class="text-link" href="'+href('sonuclar',e.id)+'/turlar">Telemetri</a>':winner?'Yayımlandı':'Bekleniyor')+'</td></tr>';
 });
 return heading('Yarış sonuçları','',archive?'1. SEZON':'2. SEZON')+resultsFilter(archive)+
  table(['Grand Prix','Tarih',...(archive?['Pole pozisyonu']:[]),'Kazanan','Takım','Sonuç'],rows,'circuit-results');
}
function resultsFilter(archive,id=''){
 const races=archive?archiveEvents:newSeason.races;
 const overview='#sonuclar/sezon/'+(archive?'1':'2');
 const selected=races.find(r=>r.id===id);
 const trackOption=({flag,name,url,active})=>'<a href="'+esc(url)+'"'+(active?' aria-current="page"':'')+'>'+
  raceFlag({flag})+esc(name)+'</a>';
 return '<div class="season-toolbar results-toolbar">'+
  seasonPicker(archive,'#sonuclar/sezon/2','#sonuclar/sezon/1')+
  '<span id="circuit-label">Pist</span><details class="season-picker circuit-picker"><summary aria-label="Pist seçimi · '+esc(selected?.name||'Tümü')+'">'+
  raceFlag(selected)+esc(selected?.name||'Tümü')+'</summary><div class="season-options" aria-label="Pistler">'+
  trackOption({name:'Tümü',url:overview,active:!selected})+
  races.map(r=>trackOption({flag:r.flag,name:r.name,url:href('sonuclar',r.id),active:r.id===id})).join('')+'</div></details></div>';
}
function rankingPage(seasonKey,round){
 const archive=seasonKey==='1';
 const events=archive?archiveEvents:newSeason.races;
 const choices=events.map(event=>{
  const scores=archive?ratingReviews.find(r=>r.round===event.round)?.assessments:event.ratingAssessments;
  const list=(scores||[]).filter(a=>Number.isFinite(a.score)&&(archive||currentRatings.has(a.pilotId))).slice().sort((a,b)=>b.score-a.score);
  const url=archive?'#power-ranking/1/'+event.round:href('sonuclar',event.id)+'/performans';
  return {event,list,url};
 }).filter(item=>item.list.length).reverse();
 const selected=archive&&choices.find(item=>String(item.event.round)===round);
 if(selected){
  const {event,list}=selected;
  return '<a class="back" href="#power-ranking/1">Power Ranking · Yarış seç</a>'+
   heading(event.name+' Grand Prix','Arşivdeki performans puanları','1. SEZON · ETAP '+pad(event.round),event)+
   table(['Sıra','Pilot','Takım','Puan / 10'],list.map(item=>{
    const driver=L.pilots.find(p=>p.id===item.pilotId);
    const crew=raceRows(event.round).find(r=>r.name===driver?.name)?.team;
    return `<tr><td>${rankCell(list.findIndex(a=>a.score===item.score)+1)}</td><td>${driver?resultDriver(driver.name,true,crew):'—'}</td><td>${resultTeam(crew,true)}</td><td class="points">${item.score.toFixed(1).replace('.',',')}</td></tr>`;
   }),'power-archive');
 }
 return heading('Power Ranking','Performans puanlarını görmek için bir yarış seç.',archive?'1. SEZON':'2. SEZON')+
  '<div class="season-toolbar">'+seasonPicker(archive,'#power-ranking/2','#power-ranking/1')+'</div>'+
  '<div class="ranking-picker">'+choices.map(({event,list,url})=>{
   const lead=(archive?L.pilots:seasonDrivers).find(p=>p.id===list[0].pilotId);
   return `<a class="ranking-race" href="${url}">
    <img class="ranking-shot" src="${esc(event.photo)}" alt="">
    <span>ETAP ${pad(event.round)} · ${esc(event.circuit)}</span>
    <h2>${raceFlag(event)}${esc(event.name)} GP</h2>
    <div><span>${event.power?'Hafta':'Yarış'} lideri</span><strong>${esc(nameOf(lead.name))}</strong>
    <b>${list[0].score.toFixed(event.power?2:1).replace('.',',')} <small>/ 10</small></b></div>
    ${portrait(lead,'ranking-face')}
   </a>`;
  }).join('')+'</div><p class="note">Yalnızca performans puanları yayımlanan etaplar listelenir.</p>';
}
function recordsPage(){
 const archive={...L,season:'1. sezon',driverStandings:seasonStandings('pilotlar',true)};
 // En hızlı tur ve önde gidilen turlar yarış telemetrisinden gelir.
 const led=(r,row)=>{const d=row.position===1&&(!row.session||row.session==='Yarış')&&r.telemetry?.drivers.find(d=>d.pilotId===row.pilotId);return d?{lapsLed:d.laps.filter(l=>l[6]===1).length,winnerLaps:d.laps.length}:{};};
 const upcoming={season:newSeason.label,pilots:seasonRoster,races:newSeason.races.map((r,i)=>({...r,round:i+1,fastestLapDriver:r.telemetry?.fastestDriver})),
  results:newSeason.races.flatMap((r,i)=>(r.results||[]).map(row=>({...row,...led(r,row),session:row.session||'Yarış',round:i+1}))),driverStandings:newSeason.driverStandings,championship:newSeason.championship};
 const entries=calculateRecords([archive,upcoming],nameOf);
 const available=entries.filter(entry=>entry.leaders.length);
 const pending=entries.filter(entry=>!entry.leaders.length);
 const card=entry=>`<article class="record ${entry.leaders.length?'record-ready':'record-pending'}">
  <h2>${esc(entry.title)}</h2>
  ${entry.leaders.length?'<b class="record-mark">'+esc(entry.mark)+'</b><div class="record-leaders">'+entry.leaders.map(recordLeader).join('')+'</div>':'<p>'+esc(entry.missing)+'</p>'}
 </article>`;
 return heading('Rekorlar kitabı','Lig tarihinin en iyi dereceleri','ARŞİV')+
 '<div class="title-links"><a href="#sampiyonlar">Şampiyonlar duvarı ↗</a></div>'+
  '<div class="records-grid">'+available.map(card).join('')+'</div><p class="note">Sıra kazanma rekorları başlangıç sırası kayıtlı '+[archive,upcoming].reduce((n,y)=>n+y.races.filter(r=>y.results.some(x=>x.round===r.round&&x.session==='Yarış'&&x.grid>0)).length,0)+' yarıştan hesaplanır.</p>'+
  (pending.length?'<details class="record-pending-list"><summary>Veri bekleyen rekorlar ('+pending.length+')</summary><div class="records-grid">'+pending.map(card).join('')+'</div></details>':'');
}
function recordLeader(label) {
 const [name,...notes]=label.split(' · ');
 const driver=L.pilots.find(p=>p.name===name||p.displayName===name)||
  seasonRoster.find(p=>p.name===name||p.displayName===name);
 const t=L.teams.find(t=>t.name===name)||currentTeams.find(t=>t.name===name);
 const recordRace=raceEvents.find(r=>r.circuit===name);
 const art=driver?portrait(driver,'row-portrait'):t?teamLogo(t):raceFlag(recordRace);
 const note=notes.map(value=>{
  const event=raceEvents.find(r=>r.circuit===value||r.name===value);
  return (event?raceFlag(event):'')+esc(value);
 }).join(' · ');
 const link=driver?pilotLink(driver.name):t?teamLink(t.name,!currentTeams.some(x=>x.name===t.name)):esc(name);
 return '<div class="record-leader">'+art+'<div><strong>'+link+'</strong>'+
  (note?'<small class="record-race-note">'+note+'</small>':'')+'</div></div>';
}
function rulebook(){
 const source='https://github.com/OmerUzunsoy/fpl-paddock-league/blob/main/assets/fpl-sportif-yonetmelik-2026.txt';
 return heading('Kural kitapçığı','Sportif yönetmelik ve ceza maddeleri','YÖNETMELİK')+
  '<div class="rules-tools"><label>Maddelerde ara <input type="search" id="rule-search" placeholder="Örn. pist sınırı"></label>'+
  '<a href="assets/fpl-sportif-yonetmelik-2026.txt" download>Kitapçığı indir</a></div>'+
  '<p id="rule-count" role="status">'+rules.length+' madde</p>'+
  '<div class="rules-list">'+rules.map(rule=>'<details class="rule"><summary><span>Madde '+rule.number+'</span> '+esc(rule.title)+'</summary><div>'+
   rule.body.split(/\n\s*\n/).map(paragraph=>'<p>'+esc(paragraph.trim()).replace(/\n/g,'<br>')+'</p>').join('')+'</div></details>').join('')+
  '</div><p class="note"><a href="'+source+'">Eski sitedeki yönetmelik kaynağı</a></p>';
}

function race(id,session,fromResults=false){
 const event=eventById(id);
 if(event && !event.archived)return newEventDetail(event,session);
 const r=gp(Number(id));if(!r)return missing();
 const sessions=[...new Set(L.results.filter(x=>x.round===r.round).map(x=>x.session))];
 const selected=sessions.includes(session)?session:sessions.includes('Yarış')?'Yarış':sessions[0];
 const rows=raceRows(r.round,selected);
 return (fromResults?'':'<a class="back" href="#takvim/1">Yarış takvimi</a>')+heading(r.name+' Grand Prix',pad(r.round)+'. ayak · '+r.circuit+(date(r)?' · '+date(r):''),'1. SEZON',r)+
 (fromResults?resultsFilter(true,id):'')+
 raceTools(event,selected)+
 (r.poleDriver?'<p class="pole-note"><b>Pole pozisyonu</b> '+numberedPilot(r.poleDriver,true)+'</p>':'')+
 (selected==='Sıralama'&&rows.length===1?'<p class="note">Bu etap için yalnızca pole pozisyonu kaydedildi.</p>':'')+
 (sessions.length>1?'<div class="tabs">'+sessions.map(s=>'<a class="'+(s===selected?'on':'')+'" href="'+href(fromResults?'sonuclar':'yaris',id)+'/'+encodeURIComponent(s)+'">'+esc(s)+'</a>').join('')+'</div>':'')+
 (rows.length?'<article class="panel"><div class="panel-head">'+icon('flag')+'<h2>'+esc(selected)+' sonucu</h2></div>'+table(selected==='Sıralama'?['Sıra','Pilot','Takım']:['Sıra','Pilot','Takım','Durum','Puan'],rows.map(x=>'<tr><td>'+rankCell(x.position??'—')+'</td><td>'+resultDriver(x.name,true,x.team)+'</td><td>'+resultTeam(x.team,true)+'</td>'+(selected==='Sıralama'?'':'<td>'+esc(x.status==='FIN'?'Finiş':x.status)+'</td><td class="points">'+x.points+'</td>')+'</tr>'),'race-results-table')+'</article>':'<div class="empty"><h2>Sonuçlar bekleniyor</h2><p>'+esc(r.statusLabel||'Bu etabın sonucu henüz yayımlanmadı.')+'</p></div>')+
 (r.classificationNote?'<p class="note">'+esc(r.classificationNote)+'</p>':'');
}
function filterSelect(id,label,choices){
 return '<label>'+label+'<select id="'+id+'"><option value="">Tümü</option>'+choices.map(([k,v])=>'<option value="'+esc(k)+'">'+esc(v)+'</option>').join('')+'</select></label>';
}
function cases(rows,archive=true){
 if(!archive)return decisionView(rows);
 const rounds=archive?L.races:newSeason.races;
 return rows.length ? rows.map(p=>'<details class="case"><summary><span class="round">'+pad(p.round)+'. AYAK</span><strong>'+esc(nameOf(p.name))+'</strong><span class="case-race">'+raceFlag(rounds.find(r=>r.round===p.round))+esc(p.gp)+' GP</span><b>'+esc(sanction(p))+'</b></summary><div><p>'+esc(p.reason||'Gerekçe paylaşılmadı.')+'</p><small>'+esc(p.id)+' · '+esc(p.session)+(p.points!=null?' · '+p.points+' disiplin puanı':'')+'</small></div></details>').join(''):'<p class="empty">Seçilen filtrelerle eşleşen karar bulunamadı.</p>';
}
function penaltyCases(archive){
 return archive?driverCases():fiaDecisions;
}
function penalties(id,seasonKey){
 const roundId=/^\d+$/.test(id??'')?id:'';
 const archive=Boolean(roundId || seasonKey==='1');
 const all=penaltyCases(archive);
 const points=id==='puanlar';
 const top=heading('Cezalar',archive?'Yarış hakemlerinin kararları':'FPL Hakemler Kurulu · FIA kararları',archive?'1. SEZON':'2. SEZON')+
  '<div class="season-toolbar">'+seasonPicker(archive,'#cezalar/sezon/2','#cezalar/sezon/1')+'</div>'+
  (archive?'':`<nav class="insight-tabs" aria-label="Cezalar"><a href="#cezalar" ${points?'':'aria-current="page"'}>Verilen cezalar</a><a href="#cezalar/puanlar" ${points?'aria-current="page"':''}>Ceza puanları</a></nav>`);
 if(points&&!archive)return top+pointsView();
 const rounds=archive?L.races:newSeason.races;
 const names=[...new Set(all.map(x=>x.name))].sort((a,b)=>nameOf(a).localeCompare(nameOf(b),'tr'));
 const selected=rounds.some(r=>String(r.round)===roundId && all.some(p=>p.round===r.round))?roundId:'';
 const filters=filterSelect('round','Grand Prix',rounds.filter(r=>all.some(p=>p.round===r.round)).map(r=>[r.round,r.name]))
  .replace('value="'+selected+'"','value="'+selected+'" selected')+
  filterSelect('driver','Pilot',names.map(n=>[n,nameOf(n)]));
 return top+'<div class="filters penalty-filters" data-season="'+(archive?'1':'2')+'">'+filters+'</div>'+
  '<div id="case-list">'+cases(all.filter(p=>!selected || p.round===Number(selected)),archive)+'</div>';
}
function statList(entries) {
 return '<dl class="profile-data">' + entries.map(([label,value,delta='']) =>
  '<div><dt>'+esc(label)+'</dt><dd>'+esc(value)+delta+'</dd></div>'
 ).join('')+'</dl>';
}

function polesFor(season,session='Sıralama'){
 return season.results.filter(r=>r.session===session&&r.position===1&&r.status!=='DSQ').length;
}
function driverSeasonStats(season) {
 if(!season.entered)return '<p class="empty">Bu pilotun bu sezonda kaydı yok.</p>';
 const sessionStats=['Yarış','Sprint'].map(session=>{
  const rows=season.results.filter(row=>row.session===session);
  return '<section class="session-stats"><h3>'+(session==='Yarış'?'Grand Prix':'Sprint')+'</h3>'+
   statList([
    ['Kayıtlı sonuç',rows.length],
    [session==='Yarış'?'Pole pozisyonu':'Sprint pole',polesFor(season,session==='Yarış'?'Sıralama':'Sprint sıralaması')],
    ['Galibiyet',rows.filter(row=>row.position===1 && row.status!=='DSQ').length],
    ['Podyum',rows.filter(row=>row.position>0 && row.position<=3 && (row.status==='FIN'||row.classified)).length],
    ['Oturum puanı',rows.reduce((sum,row)=>sum+(row.points??0),0)]
   ])+'</section>';
 }).join('');
 return '<div class="profile-stats"><div class="stat-summary"><h3>Sezon klasmanı</h3>'+
  statList([['Sıra',season.rank?'P'+season.rank:'—'],['Şampiyona puanı',season.points],['Reyting',season.rating?.current??'—',ratingDelta(season.rating,season.key==='1')]])+
  '<a href="#puanlar/pilotlar/'+season.key+'">Sezonun puan tablosu</a></div>'+sessionStats+'</div>'+
  (season.untalliedPoints?'<p class="note">Puan sıfırlamasından önce kazanılan '+season.untalliedPoints+' puan sezon klasmanına dahil edilmedi.</p>':'');
}

function driverDetail(id,seasonKey) {
 const archivePilot=L.pilots.find(x=>x.id===id);
 const currentPilot=rankedDrivers.find(x=>x.id===id||x.archiveName===id);
 const p=currentPilot||archivePilot;
 if(!p)return missing();
 const previous=stats(p.archiveName||p.name);
 const currentStanding=seasonStandings('pilotlar').find(row=>row.id===p.id);
 const previousStanding=p.archiveName?seasonStandings('pilotlar',true).find(row=>row.name===p.archiveName)
  :standings().find(row=>row.id===p.id);
 const seasons=[
  {
   key:'2',label:'2. sezon',entered:Boolean(currentPilot),rank:currentStanding?.rank,points:currentStanding?.points??0,
   rating:currentRatings.get(p.id),
   results:seasonTwoResults.filter(row=>row.name===p.name).map(row=>({...row,session:row.session||'Yarış',round:row.event.round,gp:row.event.name})),
   decisions:penaltyCases(false).filter(x=>x.pilotId===p.id)
  },
  {
   key:'1',label:'1. sezon',entered:Boolean(archivePilot||previous.results.length),rank:previousStanding?.rank,points:previous.points,
   rating:archivedRatings.get(p.id),results:previous.results,decisions:driverCases(p.archiveName||p.name),untalliedPoints:previous.archivedPoints
  }
 ];
 const profileUrl=href('pilot',p.id);
 const selected=seasons.find(s=>s.key===seasonKey) || seasons.find(s=>s.entered);
 const all=seasonKey==='tumu';
 const scope=all?seasons:[selected];
 const activeKey=all?'tumu':selected.key;
 const picker=seasonMenu([{key:'tumu',label:'Tüm sezonlar'},...seasons].map(s=>({
  label:s.label,url:profileUrl+'/istatistik/'+s.key,selected:s.key===activeKey
 })));
 const totalRows=seasons.filter(s=>s.entered).map(s=>
  '<tr><td><a href="'+profileUrl+'/istatistik/'+s.key+'">'+esc(s.label)+'</a></td>'+
  '<td>'+(s.rank?'P'+s.rank:'—')+'</td><td>'+s.points+'</td><td>'+polesFor(s)+'</td><td class="points">'+(s.rating?.current??'—')+ratingDelta(s.rating,s.key==='1')+'</td></tr>');
 const statsMarkup=all?table(['Sezon','Sıra','Puan','Pole','Reyting'],totalRows,'profile-season-table'):driverSeasonStats(selected);
 const latestTeam=p.team||previous.results.at(-1)?.team||p.previousTeam;
 const t=currentPilot?currentTeam(latestTeam):team(latestTeam);
 const names=nameOf(p.name).split(' ');
 const surname=names.pop();
 const identity=[['Oyun içi adı',p.gameName],['F1 temsilcisi',p.leaguePortrait?null:p.representative],['Yarış numarası',p.raceNumber],
  ['Kadro durumu',p.academy?t.series+' pilotu':currentPilot?.rosterStatus==='event'?'Etap katılımcısı':currentPilot?'2. sezon yarış pilotu':seasonRoster.some(x=>x.id===p.id&&!x.active)?'Ligden ayrıldı':'1. sezon arşivi'],
  ['Akademi',p.academy],
  ['Önceki takım',p.movedFrom||(p.previousTeam && p.previousTeam!==p.team?p.previousTeam:null)]].filter(([,value])=>value!=null && value!=='');
 const history=scope.flatMap(s=>s.results.slice().sort((a,b)=>b.round-a.round||a.session.localeCompare(b.session,'tr')).map(row=>
  '<tr><td><a href="#yaris/'+(row.event?.id||row.round)+'/'+encodeURIComponent(row.event?.telemetry&&row.session==='Sıralama'?'siralama':row.session)+'" class="result-track">'+raceFlag(row.event||gp(row.round))+esc(row.gp)+' GP</a>'+
  (all?'<small class="history-season">'+s.label+'</small>':'')+'</td><td>'+esc(row.session)+'</td>'+
  '<td>'+historyResult(row)+'</td><td class="points">'+(row.points??0)+'</td></tr>'));
 const decisions=scope.filter(s=>s.decisions.length).map(s=>
  (all?'<h3 class="profile-decision-season">'+s.label+'</h3>':'')+cases(s.decisions,s.key==='1')).join('');
 return `<div class="profile-topline"><a class="back" href="#pilotlar/${activeKey==='1'?'1':'2'}">Tüm pilotlar</a><a href="#puanlar/pilotlar/${activeKey==='1'?'1':'2'}">Puan tablosu</a>${activeKey!=='1'&&currentStanding?'<button type="button" class="card-open" data-card="'+esc(p.id)+'">Sezon kartını indir</button>':''}</div>
 <section class="profile-cover${p.academy?' academy-livery':''}" style="--team:${t.color}">
   <div class="profile-identity"><h1><span>${esc(names.join(' '))}</span><strong>${esc(p.rosterStatus==='event'?surname:surname.toLocaleUpperCase('tr'))}</strong></h1>
    <div class="profile-affiliation">${teamLogo(t)}${latestTeam?teamLink(latestTeam,!currentPilot):'FPL Paddock League'}${p.raceNumber!=null?'<b>#'+esc(p.raceNumber)+'</b>':''}</div>
    ${academyLabel(p)}
    ${championBadge('driver',p.name)}
   </div>
   <div class="profile-visual">${p.raceNumber!=null?'<span class="profile-watermark" aria-hidden="true">'+esc(p.raceNumber)+'</span>':''}
    ${p.portrait?'<img class="profile-driver'+(p.leaguePortrait?' league-driver':'')+'" src="'+esc(p.portrait)+'" data-alternate="'+esc(portraitUrl(p)||'')+'" alt="'+esc(portraitAlt(p))+'">':t.car?'<img class="profile-car" src="'+esc(t.car)+'" alt="'+esc(t.name)+' aracı">':''}${photoNote(p)}
   </div>
 </section>
 <div class="profile-jumps" aria-label="Profil bölümleri">${[['istatistik','İstatistikler'],...(currentRatings.has(p.id)&&activeKey!=='1'?[['reyting','Kart ve reyting açıklaması']]:[]),['sonuclar','Yarış geçmişi'],['kararlar','Hakem kararları'],['bilgiler','Pilot bilgileri']].map(([key,label])=>'<a href="'+profileUrl+'/'+key+'/'+activeKey+'">'+label+'</a>').join('')}</div>
 <section id="profil-istatistik" class="profile-section"><div class="profile-season-heading"><h2>İstatistikler</h2>${picker}</div>${statsMarkup}${activeKey!=='1'&&currentStanding?flow.view('pilotlar',p.id,'2. sezonun seyri'):''}${studio.profile(p,seasons,activeKey)}</section>
 <section id="profil-sonuclar" class="profile-section"><h2>Yarış geçmişi</h2>${history.length?table([all?'Grand Prix ve sezon':'Grand Prix','Oturum','Sonuç','Puan'],history):'<p class="note">Seçili sezonda kayıtlı yarış sonucu yok.</p>'}</section>
 <section id="profil-kararlar" class="profile-section"><div class="profile-section-heading"><h2>Hakem kararları</h2>${!all&&selected.key==='1'&&selected.entered?'<p>1. sezon sonundaki disiplin puanı · '+licence(p.name).points+'</p>':''}</div>
  ${decisions||'<p class="note">Seçili sezonda kayıtlı hakem kararı yok.</p>'}</section>
 <section id="profil-bilgiler" class="profile-section"><h2>Pilot bilgileri</h2>${statList(identity)}</section>`;
}


function pointsToolbar(kind,season) {
 const menu=seasonMenu([
  {key:'tumu',label:'Tüm sezonlar'},{key:'2',label:'2. sezon'},{key:'1',label:'1. sezon'}
 ].map(({key,label})=>({label,url:'#puanlar/'+kind+'/'+key,selected:key===season})));
 return '<div class="season-toolbar">'+menu+'</div><div class="points-switch" aria-label="Klasman seçimi">'+
  [['pilotlar','Pilotlar'],['takimlar','Takımlar']].map(([key,label])=>'<a href="#puanlar/'+key+'/'+season+'"'+
  (key===kind?' aria-current="page"':'')+'>'+label+'</a>').join('')+'</div>';
}
function allSeasonStandings(kind,archiveRound=current,currentRound=Infinity) {
 const drivers=kind==='pilotlar';
 const archivedStandings=seasonStandings(kind,true,archiveRound);
 const archive=drivers?[...seasonPilotRows(true,archiveRound),...archivedStandings.filter(row=>!row.id)]:archivedStandings;
 const latest=seasonStandings(kind,false,currentRound);
 const archivedByName=new Map(archive.map(row=>[drivers?(pilotByName(row.name)?.name||row.name):row.name,row]));
 const latestByName=new Map(latest.map(row=>[row.name,row]));
 const names=new Set([...archivedByName.keys(),...latestByName.keys()]);
 return rankedPoints([...names].map(name=>{
  const oldRow=archivedByName.get(name);
  const newRow=latestByName.get(name);
  return {name,first:oldRow?.points,second:newRow?.points,points:(oldRow?.points??0)+(newRow?.points??0),entrant:newRow||oldRow};
 }));
}
function allSeasonPoints(kind) {
 const drivers=kind==='pilotlar';
 const entries=allSeasonStandings(kind);
 const previousArchiveRound=archiveScoredRounds.at(-2);
 const previous=currentScoredRounds.length ? allSeasonStandings(kind,current,currentScoredRounds.at(-2)??0)
  : previousArchiveRound==null ? [] : allSeasonStandings(kind,previousArchiveRound);
 const rows=withStandingMovement(entries,previous).map(({name,first,second,points,entrant,rank,change})=>{
  const mark=drivers?portrait(entrant,'row-portrait'):teamLogo(entrant);
  const label=drivers?numberedPilot(name,second==null):teamLink(name,second==null);
  return '<tr><td>'+rankCell(rank,change)+'</td><td><div class="points-entrant">'+mark+'<strong>'+label+
   '</strong></div></td><td>'+ (first??'—')+'</td><td>'+(second??'—')+'</td><td class="points">'+points+'</td></tr>';
 });
 return heading('Puan tablosu','Sezonlara göre kazanılan şampiyona puanları','TÜM SEZONLAR')+
  pointsToolbar(kind,'tumu')+'<section class="championship"><h2>'+(drivers?'Pilotlar':'Takımlar')+' toplam puanı</h2>'+
  table(['Sıra',drivers?'Pilot':'Takım','1. sezon','2. sezon','Toplam'],rows,'points-table all-seasons-points')+'</section>';
}
function standingsPodium(rows,drivers,archive){
 if(rows.length<3||!rows[0].points)return '';
 return '<ol class="top-three">'+rows.map((row,i)=>{
  const t=drivers?(archive?team(row.team):currentTeam(row.team)):row;
  const url=drivers?(row.id?href('pilot',row.id)+(archive?'/genel/1':''):'#puanlar'):href('takim',row.name)+(archive?'/1':'');
  return '<li style="--team:'+(t?.color||'#8c93a4')+'"><a href="'+url+'"><span class="tt-rank">'+row.rank+'</span><div><strong>'+esc(drivers?nameOf(row.name):row.name)+'</strong><small>'+esc(drivers?row.team||'':t.model||'F1 26')+'</small><b>'+row.points+' <span>puan</span></b></div>'+
   (drivers?portrait(row,'tt-face'):'<img class="tt-car" src="'+esc(t.car)+'" alt="">')+'</a></li>';
 }).join('')+'</ol>';
}
function championshipPage(kind,seasonKey) {
 const drivers=kind!=='takimlar';
 const archive=seasonKey==='1';
 const selected=drivers?'pilotlar':'takimlar';
 if(seasonKey==='tumu')return allSeasonPoints(selected);
 const rows=standingsWithMovement(selected,archive);
 const lead=rows[0]?.points??0;
 const latestRound=(archive?archiveScoredRounds:currentScoredRounds).at(-1);
 const latest=newSeason.races.find(event=>event.round===latestRound);
 const scored=(archive?archiveEvents:newSeason.races).filter(event=>(archive?archiveScoredRounds:currentScoredRounds).includes(event.round));
 const allResults=(archive?L.results.filter(isPointsSession):currentScoringResults.map(row=>({...row,round:row.event.round})));
 // Her hücre o etapta kazanılan toplam puandır. Renk yalnızca ana yarış podyumunu gösterir.
 function stageCell(name,event,last){
  const entriesHere=allResults.filter(x=>x.round===event.round&&(drivers?x.name===name:x.team===name)&&(x.points||!['DNS','DNP'].includes(x.status)));
  const race=entriesHere.filter(x=>(x.session||'Yarış')==='Yarış');
  const best=race.some(x=>x.status!=='DSQ'&&x.position>0)?Math.min(...race.filter(x=>x.status!=='DSQ'&&x.position>0).map(x=>x.position)):null;
  const out=drivers&&race.length&&race.every(x=>['DNF','DNS','DSQ','DNP'].includes(x.status)&&!x.classified);
  const total=entriesHere.reduce((sum,x)=>sum+(x.points??0),0);
  const note=!entriesHere.length?'Katılmadı':total+' puan'+(best&&!out?' · P'+best:out?' · '+race[0].status:'');
  return '<td class="mx'+(last?' mx-last':'')+'"><span'+(best<=3&&best&&!out?' data-medal="'+best+'"':'')+(out?' data-out':'')+' title="'+esc(event.name+' · '+note)+'">'+(entriesHere.length?total:'–')+'</span></td>';
 }
 const stageHeads=scored.map((event,i)=>'<span class="mx-head'+(i===scored.length-1?' mx-last':'')+'" title="'+esc(event.name)+'">'+raceFlag(event)+'<span class="sr">'+esc(event.name)+'</span></span>');
 const entries=rows.map(row=>{
  const t=drivers?(archive?team(row.team):currentTeam(row.team)):row;
  const entrant=drivers?portrait(row,'row-portrait'):teamLogo(t);
  const car=drivers?'':'<img class="points-car" src="'+t.car+'" alt="">';
  const label=drivers?numberedPilot(row.name,archive):teamLink(t.name,archive);
  return '<tr><td>'+rankCell(row.rank,row.change)+'</td><td><div class="points-entrant" style="--team:'+t.color+'">'+entrant+'<strong>'+label+championBadge(drivers?'driver':'team',row.name)+'</strong>'+car+'</div></td>'+
   (drivers?'<td class="col-team">'+teamLabel(row.team,archive)+'</td>':'')+scored.map((event,i)=>stageCell(row.name,event,i===scored.length-1)).join('')+'<td>'+(row.points===lead?'—':lead-row.points)+'</td><td class="points">'+row.points+'</td></tr>';
 });
 const intro=archive?'Las Vegas GP sonrası · sezon finali':latest?'Son kayıt · '+latest.name+(latest.completed?' Grand Prix':' Sprint'):'Avustralya GP sonucu bekleniyor';
 return heading('Puan tablosu',intro,archive?'1. SEZON':'2. SEZON')+
  pointsToolbar(selected,archive?'1':'2')+
  (archive?'':'<nav class="title-links"><a href="#hesapla">Puan hesaplayıcı</a><a href="#sampiyona/'+selected+'">Şampiyonluk ihtimalleri</a></nav>')+
  standingsPodium(rows.slice(0,3),drivers,archive)+'<section class="championship">'+
  table(['Sıra',drivers?'Pilot':'Takım',...(drivers?['Takım']:[]),...stageHeads,'Fark','Puan'],entries,'points-table stage-matrix')+'</section>'+(archive?'':flow.view(selected,drivers?myPilot():null));
}


function stageResult(row,showSession) {
 const session=row.session||'Yarış';
 const status=row.status && row.status!=='FIN'?row.status:'';
 const position=row.positionLabel || (row.position==null?'':row.position+'.');
 return '<span class="stage-result'+resultAccent(row)+'">'+(showSession?'<small>'+esc(session)+'</small>':'')+
  (position?'<span>'+esc(position)+'</span>':'')+
  (status?'<small class="stage-status">'+esc(status)+'</small>':'')+
  '<b>('+esc(row.points??0)+'p)</b></span>';
}
function teamStagePoints(name,archive) {
 const events=archive?archiveEvents:newSeason.races;
 const stages=events.flatMap(event=>{
  const results=(archive?L.results.filter(row=>row.round===event.round):event.results||[]).filter(isPointsSession);
  return event.completed||results.length?[{event,results,teamResults:results.filter(row=>row.team===name)}]:[];
 });
 const seen=new Set(stages.flatMap(stage=>stage.teamResults.map(row=>row.name)));
 const roster=(archive?teamMembers(name):currentTeamMembers(name)).map(p=>p.name);
 const drivers=[...new Set([...roster.filter(driver=>!seen.size||seen.has(driver)),...seen])];
 const rows=stages.reverse().map(({event,results,teamResults})=>{
  const includesSprint=teamResults.some(row=>row.session==='Sprint');
  const driverEntries=drivers.map(driver=>{
   const entries=teamResults.filter(row=>row.name===driver)
    .sort((a,b)=>Number(a.session==='Sprint')-Number(b.session==='Sprint'));
   return '<td>'+(entries.length?'<div class="stage-driver-results">'+entries.map(row=>stageResult(row,includesSprint)).join('')+'</div>':
    '<span class="stage-muted" aria-label="'+(results.length?'Sonuç kaydı yok':'Sonuç bekleniyor')+'">—</span>')+'</td>';
  }).join('');
  const total=results.length?teamResults.reduce((sum,row)=>sum+(row.points??0),0):'—';
  return '<tr><td><a class="result-track" href="'+href('yaris',event.id)+'">'+raceFlag(event)+esc(event.name)+' GP</a></td>'+
   driverEntries+'<td class="points">'+total+'</td></tr>';
 });
 const labels=['Grand Prix',...drivers.map(driver=>'<span class="stage-driver-heading">'+numberedPilot(driver,archive)+'</span>'),'Takım puanı'];
 return '<section class="team-stage-points" style="--driver-columns:'+drivers.length+'"><h2 class="subheading">Etap puanları</h2>'+
  (rows.length?table(labels,rows,'team-stage-table'):
   '<p class="empty">Bu sezon için etap sonucu bekleniyor.</p>')+'</section>';
}


function teamDetail(n,seasonKey){
 const latest=seasonStandings('takimlar').find(x=>x.name===n);
 const archived=teamStandings().find(x=>x.name===n);
 const currentEntry=seasonKey==='1'?null:latest;
 const t=currentEntry||archived;

 if(!t)return missing();
 const members=currentEntry?currentTeamMembers(n):teamMembers(n);
 const memberCards=members.map(p=>'<a class="driver-profile" href="'+href('pilot',p.id)+'"><div class="driver-image">'+portrait(p)+(currentEntry?photoNote(p):'')+'</div><div class="driver-text"><span class="category">'+(p.rosterStatus==='reserve'?'Yedek pilot':'Pilot')+(currentEntry && p.raceNumber!=null?' · #'+esc(p.raceNumber):'')+'</span><h3>'+esc(nameOf(p.name))+'</h3><b>'+(currentEntry?(seasonStandings('pilotlar').find(x=>x.name===p.name)?.points??0):stats(p.name).points)+' puan</b>'+(!portraitEntry(p)?.leaguePortrait&&p.representative?'<small>F1 temsilcisi · '+esc(p.representative)+'</small>':'')+'</div></a>').join('');
 const nav='<div class="season-toolbar profile-topline"><a class="back" href="#takimlar/'+(currentEntry?'2':'1')+'">Tüm takımlar</a>'+
  (archived && latest?seasonPicker(!currentEntry,href('takim',n)+'/2',href('takim',n)+'/1'):'')+'</div>';
 return nav+'<div class="team-mast team-feature-mast" style="--team:'+t.color+'">'+heading(t.name,(currentEntry?'F1 25 · '+currentEntry.model:'F1 26')+' · '+t.points+' takım puanı'+(currentEntry?.boss?' · Takım patronu '+currentEntry.boss:''),currentEntry?'2. SEZON':'1. SEZON ARŞİVİ')+championBadge('team',n)+'<img class="team-hero-car" src="'+t.car+'" alt="'+esc(t.name)+' aracı"></div><h2 class="subheading">'+(currentEntry?'2. sezon kadrosu':'1. sezon kadrosu')+'</h2>'+
 (members.length?'<div class="driver-grid" style="--team:'+t.color+'">'+memberCards+(currentEntry && members.length<2?'<div class="driver-profile team-vacancy">Boş koltuk</div>':'')+'</div>':'<p class="note">Bu takımın güncel kadrosunda kayıtlı pilot bulunmuyor.</p>')+
 (currentEntry&&members.length>=2?'<a class="pit-link" href="'+studio.duelLink(members[0],members[1])+'">Takım arkadaşlarını karşılaştır ↗</a>':'')+
 teamStagePoints(n,!currentEntry);
}

const missing=()=>heading('Sayfa bulunamadı')+'<a href="#anasayfa" class="btn primary">Ana sayfaya dön</a>';
function animatePilotCards() {
 if(!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 pilotCardObserver=new IntersectionObserver((entries,observer)=>{
  for(const {target,isIntersecting} of entries){
   if(!isIntersecting)continue;
   target.classList.add('pilot-card-enter');
   observer.unobserve(target);
  }
 },{threshold:0.14});
 main.querySelectorAll('.roster-card').forEach(card=>pilotCardObserver.observe(card));
}
const insightsUI={champion:L.championship.driver,drivers:rankedDrivers,collectibles,byName:pilotByName,esc,nameOf,portrait,teamLogo,heading,raceFlag,ratings:currentRatings,standings:seasonStandings,currentTeam,team};
const cardsUI=ratingViews(insightsUI);
const studio=paddock({...insightsUI,cardsUI});
const titleStudio=titleRace(insightsUI);
const mine=pilotum({...insightsUI,pilotByName,firstEvent});
const flow=seyir(insightsUI);
kart({...insightsUI,summary:mine.summary});
const league=fantasy(insightsUI);
const arcade=oyunlar(insightsUI);
const oracle=tahminLigi(insightsUI);
const bosses=patron(insightsUI);
const calculator=hesap({...insightsUI,pilotByName,titleStudio});
const showcase=vitrin({...insightsUI,fantasyBlock:()=>oracle.block()+league.block(),pilotum:mine,predictionNote:calculator.note,archive:archiveEvents,archiveRows:raceRows,stream:streamUrl,firstEvent,heroPodium,championshipShowcase,titleStudio,pilotByName,
 standings:standingsWithMovement,rankChange:change=>change?'<i class="b-move '+(change>0?'up':'down')+'" title="'+Math.abs(change)+' sıra '+(change>0?'yükseldi':'geriledi')+'">'+(change>0?'▲':'▼')+Math.abs(change)+'</i>':'<i class="b-move"></i>'});
function raceTools(event,tab){
 const sprint=['sprint','Sprint'].includes(tab);
 const label=sprint?'Sprint':'Yarış';
 return '<div class="pit-tools">'+(event.telemetry&&!sprint&&tab!=='akis'?'<a href="#sonuclar/'+event.id+'/akis">▶ Yarışı tur tur oynat</a>':'')+(!event.archived&&(event.completed||event.telemetry)?'<a href="#oduller/'+event.id+'">Yarış ödülleri ↗</a><a href="#karsilastir/p1/p2/'+event.id+'">Pilotları karşılaştır</a>':'')+
  '<button type="button" data-poster="'+label+'">↓ '+label+' hikâyesini indir · PNG</button></div>';
}
function hallPage(){
 const driver=pilot(L.championship.driver),constructor=teamStandings().find(t=>t.name===L.championship.team);
 const score=standings().find(s=>s.name===driver.name);
 const wins=L.results.filter(r=>r.session==='Yarış'&&r.position===1);
 return heading('Şampiyonlar duvarı','Formula Paddock League','FPL ARŞİVİ')+
 `<div class="hall-cover"><img src="${archiveEvents.at(-1).photo}" alt=""><div><p>1. SEZON · ${archiveEvents.length} GRAND PRIX</p><h2>Las Vegas’ta sezon finali</h2><p>PİLOTLAR VE TAKIMLAR ŞAMPİYONLARI</p></div></div>
 <div class="hall-pair"><a href="#pilot/${driver.id}/genel/1"><div>${trophyImage('driver',true)}<small>Pilotlar şampiyonu</small><h3>${esc(nameOf(driver.name))}</h3><strong>${score.points} puan · ${wins.filter(r=>r.name===driver.name).length} galibiyet</strong></div>${portrait(driver,'hall-photo')}</a>
 <a href="#takim/${encodeURIComponent(constructor.name)}/1"><div>${trophyImage('team',true)}<small>Takımlar şampiyonu</small><h3>${esc(constructor.name)}</h3><strong>${constructor.points} puan · ${wins.filter(r=>r.team===constructor.name).length} galibiyet</strong></div><img src="${constructor.car}" alt="${esc(constructor.name)}"></a></div>
 <div class="title-links"><a href="#puanlar/pilotlar/1">1. sezon puan tablosu ↗</a><a href="#rekorlar">Rekorlar kitabı ↗</a><a href="#sampiyona">2. sezon şampiyonluk yarışı ↗</a></div>`;
}
function render(){
 let parts;try{parts=location.hash.slice(1).split('/').map(decodeURIComponent)}catch{parts=['hata']}
 const [page='anasayfa',id,session,seasonKey]=parts;
 const routes={anasayfa:showcase.home,puanlar:()=>championshipPage(id,session),pilotlar:()=>pilotRoster(id,session),takimlar:()=>teamRoster(id),takvim:()=>calendar(id),sonuclar:()=>raceResults(id,session),rekorlar:recordsPage,kurallar:rulebook,yaris:()=>race(id,session),cezalar:()=>penalties(id,session),pilot:()=>driverDetail(id,seasonKey),takim:()=>teamDetail(id,session)};
 routes['power-ranking']=()=>rankingPage(id,session);
 routes.karsilastir=()=>studio.compare(id,session,seasonKey);
 routes.oduller=()=>studio.awardPage(id);
 routes.sampiyona=()=>titleStudio.page(id);
 routes.hayalet=()=>replayPage(event);
 routes.tahmin=()=>titleStudio.prediction();
 routes.sampiyonlar=hallPage;
 routes.fantasy=()=>league.page(id,session);
 routes.oyunlar=()=>arcade.page(id);
 routes.tahminler=()=>oracle.page(id,session);
 routes.patron=()=>bosses.page(id);
 routes.hesapla=()=>calculator.page(id,session,seasonKey);
 const route=page||'anasayfa';
 const event=eventById(id)||firstEvent();
 clearInterval(clockTimer);
 pilotCardObserver?.disconnect();
 lapComparison?.dispose();
 analysis?.dispose();
 replay?.dispose();
 showcaseView?.dispose();
 const view=route==='anasayfa'?showcase.home(event):Object.hasOwn(routes,route)?routes[route]():missing();
 main.innerHTML=route==='anasayfa'||view.startsWith('<section class="gp-hero')?view:'<div class="shell page">'+view+'</div>';
 const startClock=event=>{
  clearInterval(clockTimer);
  if(main.querySelector('.race-clock')){
   clockTimer=setInterval(()=>tickRaceClock(event),1000);
   tickRaceClock(event);
  }
 };
 const setTitle=()=>{document.title=(main.querySelector('h1')?.innerText.replace(/\n/g,' ')||'Lig merkezi')+' | FPL Paddock League';};
 showcaseView=showcase.mount(main,event,route,chosen=>{startClock(chosen);setTitle();});
 main.querySelector('#contact-driver')?.addEventListener('change',({target})=>{
  main.querySelectorAll('.contact-grid tbody tr').forEach(row=>row.hidden=!!target.value&&row.dataset.a!==target.value&&row.dataset.b!==target.value);
 });
 studio.bind(main);
  titleStudio.bind(main);
 flow.bind(main);
 calculator.bind(main);
 league.bind(main);
 arcade.bind(main);
 oracle.bind(main);
 bosses.bind(main);
 const download=main.querySelector('[data-poster]');
 if(download)download.onclick=async()=>{
  const label=download.textContent;
  download.disabled=true;
  download.textContent='Hazırlanıyor…';
  try{
   await poster(event,event.archived?L.results.filter(r=>r.round===event.round):event.results,download.dataset.poster,insightsUI);
   download.textContent='PNG indirildi';
  }catch(error){download.textContent='İndirme başarısız · Tekrar dene';console.error(error)}
  finally{download.disabled=false;setTimeout(()=>download.textContent=label,3000)}
 };
 replay=route==='hayalet'?mountReplay(main.querySelector('.replay'),event,session,seasonKey,{esc,nameOf,pilotByName,events:newSeason.races}):null;
 const activeTab=main.querySelector('.race-data-tabs [aria-current]');
 mountFuel(main.querySelector('.fuel-report'),event,ratingRows.get(event?.id));
 if(activeTab)activeTab.parentNode.scrollLeft=Math.max(0,activeTab.offsetLeft-activeTab.parentNode.clientWidth/2+activeTab.clientWidth/2);
 lapComparison=mountLapComparison(main.querySelector('.lap-comparison'),event.telemetry,{esc,table,nameOf,rows:forms.get(event.id),pilotByName,portrait});
 analysis=mountAnalysis(main.querySelector('.lap-analysis'),event,{esc,nameOf,portrait,pilotByName},seasonKey);
 if(restorePickerFocus){
  main.querySelector(restorePickerFocus)?.focus({preventScroll:true});
  restorePickerFocus=null;
 }
 startClock(event);
 setTitle();
 const navPage=({pilot:'pilotlar',takim:'takimlar',yaris:'takvim'})[route]||route;
 document.querySelectorAll('header nav a,.tabbar a').forEach(a=>{if(a.hash==='#'+navPage)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
 document.querySelector('#rule-search')?.addEventListener('input',({target})=>{
  const query=target.value.trim().toLocaleLowerCase('tr');
  let visible=0;
  main.querySelectorAll('.rule').forEach(rule=>{
   rule.hidden=!rule.textContent.toLocaleLowerCase('tr').includes(query);
   if(!rule.hidden)visible++;
  });
  document.querySelector('#rule-count').textContent=visible?visible+' madde':'Eşleşen madde bulunamadı';
 });
 main.querySelector('.penalty-filters')?.addEventListener('change',({currentTarget})=>{
  const round=currentTarget.querySelector('#round').value;
  const driver=currentTarget.querySelector('#driver').value;
  main.querySelector('#case-list').innerHTML=cases(penaltyCases(currentTarget.dataset.season==='1')
   .filter(p=>(!round||p.round===Number(round))&&(!driver||p.name===driver)),currentTarget.dataset.season==='1');
 });
 const section=route==='pilot'&&session?document.getElementById('profil-'+session):null;
 if(section) section.scrollIntoView(); else if(!document.querySelector('.gp-hero')||route!=='anasayfa' || !id || window.scrollY>100) window.scrollTo(0,0);
 if(route==='pilotlar')animatePilotCards();
}
document.querySelector('.skip').addEventListener('click',e=>{e.preventDefault();main.focus()});
window.addEventListener('hashchange',render);render();
giris(document.querySelector('[data-account]'),insightsUI);
startCloud();
document.addEventListener('click',event=>{
 if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
 const raceTab=event.target.closest('.race-data-tabs a');
 if(raceTab&&raceTab.hash!==location.hash)restorePickerFocus='.race-data-tabs a[aria-current]';
 const clickedPicker=event.target.closest('.season-picker');
 const openPicker=main.querySelector('.season-picker[open]');
 if(openPicker && openPicker!==clickedPicker)openPicker.open=false;
 const option=event.target.closest('.season-options a');
 if(!option)return;
 clickedPicker.open=false;
 if(option.hash===location.hash)clickedPicker.querySelector('summary').focus();
 else restorePickerFocus=clickedPicker.classList.contains('circuit-picker')?'.circuit-picker summary':'.season-picker summary';
});
document.addEventListener('keydown',event=>{
 const picker=main.querySelector('.season-picker[open]');
 if(event.key!=='Escape' || !picker)return;
 picker.open=false;
 if(picker.contains(document.activeElement))picker.querySelector('summary').focus();
});
const drawer=document.querySelector('#menu-panel');
drawer.querySelectorAll('[data-icon]').forEach(link=>link.insertAdjacentHTML('afterbegin',icon(link.dataset.icon)));
drawer.insertAdjacentHTML('beforeend',socialLinks());
document.querySelectorAll('.menu-button,[data-menu]').forEach(b=>b.addEventListener('click',()=>drawer.showModal()));
const searchItems=[
 ...rankedDrivers.map(p=>({title:nameOf(p.name),note:p.team+(p.raceNumber!=null?' · #'+p.raceNumber:''),extra:'pilot '+(p.gameName||''),url:href('pilot',p.id),art:portrait(p,'b-face')})),
 ...currentTeams.map(t=>({title:t.name,note:'Takım · '+t.model,url:href('takim',t.name),art:teamLogo(t)})),
 ...newSeason.races.map(e=>({title:e.name+' GP',note:'2. sezon · Etap '+e.round,extra:e.circuit,url:href(e.completed?'sonuclar':'yaris',e.id),art:raceFlag(e),pinned:e===firstEvent()})),
 ...archiveEvents.map(e=>({title:e.name+' GP',note:'1. sezon · Etap '+e.round,extra:e.circuit,url:href('sonuclar',e.id),art:raceFlag(e)})),
 ...[['Puan tablosu','puanlar','klasman'],['Yarış takvimi','takvim',''],['Şampiyonluk ihtimalleri','sampiyona','simülasyon'],['Tahmin Ligi','tahminler','ilk 10 tahmin puan pole en hızlı tur'],['Tahmin puanlaması','tahminler/puanlama','ilk 10 kural'],['Yarış favorileri','tahmin','tahmin simülasyon'],['FPL Fantasy','fantasy','kadro takım kur lig bütçe'],['Takımını kur','oyunlar/kur','oyun takım patron pilot sezon simülasyon'],['FPL Wordle','oyunlar/wordle','oyun kelime günlük'],['Paket aç','oyunlar/paket','oyun kart albüm fut'],['Kart düellosu','oyunlar/duello','oyun kart'],['Patron masası','patron','takım patronu hedef patronlar ligi'],['Mini oyunlar','oyunlar','draft refleks pit stop pist günün pilotu trafik fren direksiyon'],['Puan hesaplayıcı','hesapla','tahmin senaryo puan'],['Pilot karşılaştırması','karsilastir','düello'],['3D hayalet tur','hayalet/'+(newSeason.races.filter(e=>e.traces).at(-1)?.id||''),'telemetri'],['Yarış ödülleri','oduller',''],['Güç sıralaması','power-ranking','power ranking'],['Rekorlar kitabı','rekorlar',''],['Şampiyonlar duvarı','sampiyonlar',''],['Cezalar','cezalar','hakem fia'],['Ceza puanları','cezalar/puanlar','lisans']].map(([title,url,extra])=>({title,note:'Sayfa',extra,url:'#'+url,pinned:!['ceza puanları'].includes(title)})),
 ...rules.map(r=>({title:r.title,note:'Kural · Madde '+r.number,url:'#kurallar'}))
];
const openSearch=mountSearch(document.querySelector('#search-panel'),searchItems,esc);
document.querySelectorAll('[data-search]').forEach(b=>b.addEventListener('click',openSearch));
drawer.addEventListener('click',e=>{if(e.target===drawer || e.target.closest('a'))drawer.close();});
const themeButton=document.querySelector('.theme-toggle'),drawerTheme=drawer.querySelector('.drawer-theme');
function syncThemeButton() {
 const dark=document.documentElement.dataset.theme==='dark';
 const label=dark?'Açık tema':'Koyu tema';
 themeButton.innerHTML=icon(dark?'sun':'moon')+'<span>'+label+'</span>';
 themeButton.setAttribute('aria-label',label);
 drawerTheme.innerHTML=icon(dark?'sun':'moon')+label;
 themeButton.setAttribute('aria-pressed',String(dark));
 document.querySelector('meta[name=theme-color]').content=dark?'#0f1118':'#ffffff';
}
for(const b of [themeButton,drawerTheme])b.addEventListener('click',()=>{
 const theme=document.documentElement.dataset.theme==='dark'?'light':'dark';
 document.documentElement.dataset.theme=theme;
 try{localStorage.setItem('fpl-theme',theme);}catch{}
 syncThemeButton();
 lapComparison?.redraw();
});
syncThemeButton();

const sessionLink=document.querySelector('.utility-next-session');
const sessionName=sessionLink.querySelector('.utility-session-name');
const sessionClock=sessionLink.querySelector('.utility-session-clock');
let displayedSession;
function tickUpcomingSession() {
 const now=Date.now();
 const upcoming=upcomingSessions.find(({start})=>start>now);
 sessionLink.hidden=!upcoming;
 if(!upcoming)return;
 if(displayedSession!==upcoming){
  const {event,session}=upcoming;
  sessionLink.href=href('yaris',event.id);
  sessionLink.title=raceDateLabel(session)+' · '+raceTimeLabel(session);
  sessionName.textContent=event.name+' · '+session.name;
  displayedSession=upcoming;
 }
 const [days,hours,minutes,seconds]=countdownParts(Math.ceil((upcoming.start-now)/1000));
 sessionClock.textContent=(days?days+'g ':'')+pad(hours)+'sa '+pad(minutes)+'dk '+pad(seconds)+'sn';
}
tickUpcomingSession();
setInterval(tickUpcomingSession,1000);
document.addEventListener('visibilitychange',tickUpcomingSession);

// Telefona ekleme: Android ve masaüstü Chrome kendi penceresini açar, iPhone'da yolu tarif ederiz.
const installButton=drawer.querySelector('.drawer-install');
let installPrompt;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;installButton.hidden=false;});
addEventListener('appinstalled',()=>{installButton.hidden=true;});
installButton.addEventListener('click',()=>{installPrompt?.prompt();installPrompt=null;installButton.hidden=true;});
drawer.querySelector('.drawer-hint').hidden=!(/iPhone|iPad/.test(navigator.userAgent)&&!navigator.standalone);