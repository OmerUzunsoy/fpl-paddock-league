// Fantasy hesapları: etap puanı, fiyat ve bütçe. Arayüz ve veritabanı bu dosyayı bilir, bu dosya onları bilmez.
// Puanlar her zaman sitedeki yarış sonuçlarından hesaplanır, kimse kendi puanını gönderemez.
import {newSeason} from './season.js';
import {seasonRoster,teamAt,currentPilots,currentTeams,currentTeamMembers,academyPilots} from './roster.js';
import {racePoints,sprintPoints} from './puan.js';

export const events=newSeason.races;
export const firstRound=6;
export const startBudget=1000; // Fiyatlar 0,1 milyonluk birimlerle tam sayı tutulur: 1000 = 100 milyon.
export const freeMoves=2,maxFree=3,moveCost=10;
export const chips=[
 ['joker','Joker','Bu etapta istediğin kadar transfer yap, ceza puanı yok.'],
 ['kaptan3','3× kaptan','Kaptanının puanı iki yerine üçle çarpılır.'],
 ['oto','Oto kaptan','Kaptanlık, etabın sonunda en çok puan alan pilotuna geçer.'],
 ['sigorta','Sigorta','Kadrondaki eksi puanların hepsi silinir.'],
 ['sinirsiz','Sınırsız bütçe','Tek etaplık, bütçesiz kadro. Sonraki etapta eski kadrona dönersin.']
];

export const pilots=[...currentPilots,...academyPilots].map(p=>({id:p.id,kind:'p',name:p.name,team:p.team,number:p.raceNumber,pilot:p}));
export const teams=currentTeams.filter(t=>currentTeamMembers(t.name).length).map(t=>({id:'t:'+t.name,kind:'t',name:t.name,team:t.name,car:t}));
export const assets=new Map([...pilots,...teams].map(a=>[a.id,a]));

const absent=r=>['DNS','DNP'].includes(r.status);
const out=r=>r.status==='DNF'&&!r.classified;
const minus=n=>n<0?'−'+Math.abs(n):'+'+n;

function driverLines(e){
 const lines=new Map(),telemetry=new Map((e.telemetry?.drivers||[]).map(d=>[d.pilotId,d]));
 const add=(r,session,label,points)=>{
  if(!points)return;
  if(!lines.has(r.pilotId))lines.set(r.pilotId,[]);
  lines.get(r.pilotId).push({session,label,points,team:r.team});
 };
 for(const r of e.results){
  if(!r.pilotId||absent(r))continue;
  if(!lines.has(r.pilotId))lines.set(r.pilotId,[]);
  if(r.session==='Sıralama'){
   if(['NT','DSQ'].includes(r.status)||r.gapMs===null)add(r,'Sıralama',r.status==='DSQ'?'Diskalifiye':'Süre yok',-5);
   else if(r.position<=10)add(r,'Sıralama','P'+r.position,11-r.position);
  }
  if(r.session==='Sprint'){
   if(r.status==='DSQ')add(r,'Sprint','Diskalifiye',-10);
   else if(out(r))add(r,'Sprint','Yarış dışı',-5);
   else add(r,'Sprint','P'+r.position,sprintPoints[r.position-1]||0);
  }
  if(r.session==='Yarış'){
   const d=telemetry.get(r.pilotId),grid=r.grid||d?.grid;
   if(r.status==='DSQ')add(r,'Yarış','Diskalifiye',-15);
   else if(out(r))add(r,'Yarış','Yarış dışı',-10);
   else{
    add(r,'Yarış','P'+r.position,racePoints[r.position-1]||0);
    if(grid&&grid!==r.position)add(r,'Yarış',Math.abs(grid-r.position)+' sıra '+(grid>r.position?'kazandı':'kaybetti'),grid-r.position);
   }
   if(r.status!=='DSQ'){
    const rivals=new Set((e.passes||[]).filter(p=>p[1]===r.pilotId).map(p=>p[2])).size;
    add(r,'Yarış',rivals+' rakibi geçti',rivals);
    const best=Math.min(...[...telemetry.values()].map(t=>t.bestLapMs).filter(Boolean));
    if(d?.bestLapMs===best)add(r,'Yarış','En hızlı tur',5);
    if(e.telemetry?.driverOfTheDay===r.name)add(r,'Yarış','Günün sürücüsü',5);
   }
  }
 }
 return lines;
}
function teamLines(e,drivers){
 const lines=new Map(),names=new Map(e.results.map(r=>[r.pilotId,r.name]));
 const push=(team,line)=>{const id='t:'+team;if(!lines.has(id))lines.set(id,[]);lines.get(id).push(line);};
 for(const [id,list] of drivers){
  for(const session of ['Sıralama','Sprint','Yarış']){
   const own=list.filter(l=>l.session===session&&l.label!=='Günün sürücüsü');
   for(const team of new Set(own.map(l=>l.team)))push(team,{session,pilot:names.get(id),label:'',points:own.filter(l=>l.team===team).reduce((s,l)=>s+l.points,0)});
  }
 }
 for(const team of new Set(e.results.map(r=>r.team))){
  const both=(session,test)=>e.results.filter(r=>r.session===session&&r.team===team&&r.pilotId&&!absent(r)&&test(r)).length>=2;
  if(both('Sıralama',r=>r.status!=='NT'&&r.gapMs!==null&&r.position<=10))push(team,{session:'Sıralama',label:'İki araç ilk 10’da',points:5});
  if(both('Yarış',r=>r.status==='FIN'||r.classified))push(team,{session:'Yarış',label:'İki araç da finişte',points:5});
  if(both('Yarış',r=>r.status==='FIN'&&r.position<=2))push(team,{session:'Yarış',label:'İlk iki sıra',points:10});
 }
 return lines;
}
const cache=new Map();
// Bir etabın bütün pilot ve takım puanları: kimlik → {total, lines, played}
export function scores(e){
 if(cache.has(e.id))return cache.get(e.id);
 const drivers=driverLines(e),all=new Map();
 for(const [id,lines] of [...drivers,...teamLines(e,drivers)])all.set(id,{lines,total:lines.reduce((s,l)=>s+l.points,0),played:true});
 cache.set(e.id,all);
 return all;
}
export const hasScores=e=>e.results.length>0;
export const pointsOf=(e,id)=>scores(e).get(id)?.total??0;
export const played=(e,id)=>scores(e).get(id)?.played??false;
export const past=events.filter(e=>e.completed);

// Son üç etabın ağırlıklı ortalaması. Yarışmadığı etap sıfır sayılır.
export function form(id,before=Infinity){
 const list=past.filter(e=>e.round<before).slice(-3).reverse(),weight=[3,2,1];
 if(!list.length)return null;
 return list.reduce((s,e,i)=>s+weight[i]*pointsOf(e,id),0)/weight.slice(0,list.length).reduce((a,b)=>a+b,0);
}
export const totalOf=id=>past.reduce((s,e)=>s+pointsOf(e,id),0);

// Fiyat her etaptan sonra pilotun formuna doğru en fazla 2 milyon oynar.
const rule={p:{start:100,base:48,per:4.1,min:40,step:26},t:{start:120,base:55,per:2.05,min:50,step:32}};
const priceCache=new Map();
export function priceHistory(id){
 if(priceCache.has(id))return priceCache.get(id);
 const r=rule[assets.get(id)?.kind||(id.startsWith('t:')?'t':'p')],list=[{round:1,price:r.start}];
 for(const e of past){
  const now=list.at(-1).price,limit=e.round<firstRound?r.step:20;
  const target=r.base+r.per*Math.max(0,form(id,e.round+1));
  list.push({round:e.round+1,price:Math.max(r.min,Math.round(now+Math.max(-limit,Math.min(limit,(target-now)*.6))))});
 }
 priceCache.set(id,list);
 return list;
}
export const priceAt=(id,round)=>priceHistory(id).findLast(p=>p.round<=round)?.price??priceHistory(id)[0].price;
export const money=n=>(n/10).toLocaleString('tr-TR',{minimumFractionDigits:1,maximumFractionDigits:1})+'M';

export const lockOf=e=>Math.min(...e.sessions.filter(s=>s.startsAt).map(s=>Date.parse(s.startsAt)));
// Kadro kurulan etap: ilk tamamlanmamış etap. İlk oturumu başladıysa kilitlidir.
export function currentRound(now=Date.now()){
 const event=events.find(e=>e.round>=firstRound&&!e.completed);
 return event?{event,lock:lockOf(event),locked:now>=lockOf(event)}:null;
}

export const members=entry=>[...entry.d,entry.r,...entry.t].filter(Boolean);
export const cost=(entry,round)=>members(entry).reduce((s,id)=>s+priceAt(id,round),0);
export const complete=entry=>entry?.d?.length===5&&entry.t?.length===2&&Boolean(entry.r)&&entry.d.includes(entry.c)&&new Set(members(entry)).size===8&&
 [...entry.d,entry.r].every(id=>assets.get(id)?.kind!=='t'&&!id.startsWith('t:'))&&entry.t.every(id=>String(id).startsWith('t:'));
export function moves(from,to){
 const old=new Set(members(from));
 return members(to).filter(id=>!old.has(id)).length;
}

export function squadScore(entry,e){
 const line=id=>{
  const s=scores(e).get(id),lines=(s?.lines||[]).filter(l=>entry.chip!=='sigorta'||l.points>0);
  return {id,played:Boolean(s),lines,base:lines.reduce((a,l)=>a+l.points,0)};
 };
 const raced=e.results.some(r=>r.session==='Yarış');
 const starters=entry.d.map(line),reserve=line(entry.r);
 // Hiç piste çıkmayan ilk pilotun yerine yedek girer. Kaptan çıkmadıysa kaptanlık da yedeğe geçer.
 const missing=raced&&reserve.played?starters.findIndex(s=>!s.played):-1;
 let captain=entry.c;
 const rows=starters.map((s,i)=>i===missing?{...reserve,role:'in',for:s.id}:{...s,role:'d'});
 if(missing>=0&&starters[missing].id===captain)captain=reserve.id;
 if(entry.chip==='oto'&&raced)captain=rows.toSorted((a,b)=>b.base-a.base)[0].id;
 for(const r of rows){r.factor=r.id===captain?(entry.chip==='kaptan3'?3:2):1;r.total=r.base*r.factor;}
 const bench=missing>=0?{...starters[missing],role:'out',factor:0,total:0}:{...reserve,role:'bench',factor:0,total:0};
 const cars=entry.t.map(id=>({...line(id),role:'t',factor:1})).map(r=>({...r,total:r.base}));
 return {rows:[...rows,...cars,bench],captain,total:[...rows,...cars].reduce((s,r)=>s+r.total,0),final:e.completed};
}

// Bir oyuncunun kayıtlı kadrolarını sezon başından yürütür: bütçe, transfer hakkı ve puanlar buradan çıkar.
export function walk(entries,until=Infinity){
 let squad=null,bank=startBudget,free=freeMoves,total=0;
 const used=new Map(),history=[];
 for(const e of events){
  if(e.round<firstRound||e.round>until)continue;
  const budget=squad?bank+cost(squad,e.round):startBudget;
  const entry=entries[e.id],before={budget,free,squad,used:new Map(used)};
  let penalty=0,play=squad&&{...squad,chip:null},note='';
  if(entry){
   const chip=chips.some(c=>c[0]===entry.chip)&&!used.has(entry.chip)?entry.chip:null;
   const price=cost(entry,e.round),count=squad?moves(squad,entry):0;
   const open=!squad||chip==='joker'||chip==='sinirsiz';
   if(!complete(entry))note='Eksik kadro sayılmadı';
   // 3 milyonluk pay: geçmiş bir sonuç sonradan düzeltilirse fiyatlar oynar, eski kadrolar bozulmasın.
   else if(chip!=='sinirsiz'&&price>budget+30)note='Bütçeyi aşan kadro sayılmadı';
   else{
    if(chip)used.set(chip,e.id);
    play={d:entry.d,r:entry.r,t:entry.t,c:entry.c,chip};
    penalty=open?0:Math.max(0,count-free)*moveCost;
    if(chip!=='sinirsiz'){squad={...play,chip:null};bank=budget-price;}
    free=open?freeMoves:Math.min(maxFree,Math.max(0,free-count)+freeMoves);
   }
   if(note)free=Math.min(maxFree,free+freeMoves);
  }else if(squad)free=Math.min(maxFree,free+freeMoves);
  const result=play&&hasScores(e)?squadScore(play,e):null;
  const points=result?result.total-penalty:null;
  total+=points??0;
  history.push({e,play,before,penalty,result,points,total,note});
 }
 return {history,total,squad,bank,free,used};
}

// Verilen puanlamaya göre bütçeye sığan en iyi kadro. base verilirse en fazla limit kadar değişiklik yapar.
export function bestSquad(round,value,{budget=startBudget,base=null,limit=Infinity}={}){
 const gone=seasonRoster.filter(p=>!p.active&&p.until>=round).map(pilot=>({id:pilot.id,pilot}));
 const pool=[...pilots,...gone].filter(p=>(p.pilot.since||1)<=round).map(p=>({id:p.id,price:priceAt(p.id,round),v:value(p.id),old:base&&members(base).includes(p.id)?0:1})).sort((a,b)=>b.v-a.v);
 const cheap=pool.toSorted((a,b)=>a.price-b.price||b.v-a.v),pairs=[];
 const cars=currentTeams.filter(t=>seasonRoster.some(p=>p.since<=round&&p.until>=round&&teamAt(p.id,round)===t.name)).map(t=>'t:'+t.name).map(id=>({id,price:priceAt(id,round),v:value(id),old:base&&members(base).includes(id)?0:1}));
 cars.forEach((a,i)=>cars.slice(i+1).forEach(b=>pairs.push({ids:[a.id,b.id],price:a.price+b.price,v:a.v+b.v,moves:a.old+b.old})));
 pairs.sort((a,b)=>b.v-a.v);
 let best=null;
 const pick=[],n=pool.length;
 const bench=base?pool.find(p=>p.id===base.r):null;
 (function choose(from,price,v,changed){
  if(price>budget||(base&&changed>limit))return;
  if(pick.length===5){
   const top=v+pool[pick[0]].v;
   if(best&&top+pairs[0].v<=best.v)return;
   const has=p=>pick.some(i=>pool[i]===p);
   for(const reserve of [bench&&!has(bench)?bench:null,cheap.find(p=>!has(p))]){
    if(!reserve)continue;
    const pair=pairs.find(q=>price+reserve.price+q.price<=budget&&(!base||changed+reserve.old+q.moves<=limit));
    if(pair&&(!best||top+pair.v>best.v))best={v:top+pair.v,entry:{d:pick.map(i=>pool[i].id),r:reserve.id,t:pair.ids,c:pool[pick[0]].id,chip:null}};
   }
   return;
  }
  for(let i=from;i<=n-(5-pick.length);i++){pick.push(i);choose(i+1,price+pool[i].price,v+pool[i].v,changed+pool[i].old);pick.pop();}
 })(0,0,0,0);
 return best;
}

// Yapay rakipler yalnızca o etaptan önce bilinen verilerle kadro kurar ve bedava transfer hakkını aşmaz.
export const bots=[
 {id:'bot-form',name:'Formda',owner:'Yapay rakip · son yarışlara bakar',value:round=>id=>form(id,round)??0},
 {id:'bot-sezon',name:'Hesap Uzmanı',owner:'Yapay rakip · sezon ortalamasına bakar',value:round=>id=>{const l=past.filter(e=>e.round<round);return l.reduce((s,e)=>s+pointsOf(e,id),0)/Math.max(1,l.length);}}
];
const botCache=new Map();
export function botEntries(bot,now=Date.now()){
 if(botCache.has(bot.id))return botCache.get(bot.id);
 const entries={},last=currentRound(now)?.event.round??Infinity;
 for(const e of events){
  if(e.round<firstRound||e.round>last)continue;
  const state=walk(entries,e.round).history.at(-1).before;
  const best=bestSquad(e.round,bot.value(e.round),{budget:state.budget,base:state.squad,limit:state.squad?state.free:Infinity});
  if(best)entries[e.id]=best.entry;
 }
 botCache.set(bot.id,entries);
 return entries;
}
export const signed=n=>n===0?'0':minus(n);
