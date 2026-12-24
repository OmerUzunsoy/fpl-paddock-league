// Tahmin Ligi hesapları: gerçek sonuç, puan ve yapay rakipler. Arayüz tahmin-ligi.js içinde.
// Puan saklanmaz, her zaman sitedeki yarış sonucundan yeniden hesaplanır.
import {events,firstRound,pilots,assets,past,form,pointsOf,currentRound} from './fantasy-puan.js';

// Kaç pilotu ilk 10'a doğru yazdın? 18 kişilik gridde rastgele seçen 5 civarı tutturur, asıl puan 6'dan sonra gelir.
export const hitPoints=[0,1,2,4,6,10,16,25,37,52,70];
export const exactPoints=5,nearPoints=2;
export const outs=[['0-2','0–2',0,2],['3-4','3–4',3,4],['5-6','5–6',5,6],['7+','7 ve üstü',7,99]];
// anahtar, başlık, açıklama, puan
export const questions=[
 ['p','Pole pozisyonu','Sıralamanın en hızlısı kim olur?',10],
 ['f','En hızlı tur','Yarışın en hızlı turunu kim atar?',10],
 ['c','En çok yükselen','Starta göre en çok sırayı kim kazanır?',10],
 ['n','Yarış dışı kalan','Kaç pilot bitiremez veya diskalifiye olur?',5]
];
export const maxPoints=hitPoints[10]+10*exactPoints+questions.reduce((s,q)=>s+q[3],0);
export const complete=p=>Array.isArray(p?.o)&&p.o.length===10&&new Set(p.o).size===10&&p.o.every(id=>typeof id==='string'&&!id.startsWith('t:'))&&questions.every(([k])=>typeof p[k]==='string'&&p[k]);

const cache=new Map();
// Etabın gerçek cevapları. Oturum henüz girilmediyse o alan null kalır.
export function truth(e){
 if(cache.has(e.id))return cache.get(e.id);
 const race=e.results.filter(r=>r.session==='Yarış'&&!['DNS','DNP'].includes(r.status)),pole=e.results.find(r=>r.session==='Sıralama'&&r.position===1);
 let result=pole?{o:null,p:[pole.pilotId],f:null,c:null,n:null}:null;
 if(race.length){
  const finished=race.filter(r=>r.status==='FIN'||r.classified).sort((a,b)=>a.position-b.position);
  // Damalı bayrağı 10 kişiden azı görürse liste, yarışı en son bırakanlarla tamamlanır.
  const retired=race.filter(r=>r.status==='DNF'&&!r.classified).sort((a,b)=>(a.position??99)-(b.position??99));
  const laps=(e.telemetry?.drivers||[]).filter(d=>d.bestLapMs&&race.some(r=>r.pilotId===d.pilotId&&r.status!=='DSQ')).sort((a,b)=>a.bestLapMs-b.bestLapMs);
  const gains=finished.filter(r=>r.grid).map(r=>[r.pilotId,r.grid-r.position]),best=Math.max(0,...gains.map(g=>g[1]));
  const count=race.length-finished.length;
  result={o:[...finished,...retired].slice(0,10).map(r=>r.pilotId),finished:Math.min(10,finished.length),p:pole?[pole.pilotId]:null,f:laps.length?[laps[0].pilotId]:null,
   c:best?gains.filter(g=>g[1]===best).map(g=>g[0]):null,gain:best,n:[outs.find(([,,a,b])=>count>=a&&count<=b)[0]],count};
 }
 cache.set(e.id,result);
 return result;
}
export function score(p,e){
 const t=truth(e);
 if(!t||!complete(p))return null;
 const rows=p.o.map((id,i)=>{
  const at=t.o?t.o.indexOf(id):-1,away=at<0?null:Math.abs(at-i);
  return {id,i,at,hit:at>=0,points:away===0?exactPoints:away===1?nearPoints:0,mark:!t.o?'':away===0?'exact':away===1?'near':at>=0?'hit':'miss'};
 });
 const hits=rows.filter(r=>r.hit).length,exact=rows.filter(r=>r.mark==='exact').length;
 const asked=questions.map(([key,name,,points])=>({key,name,pick:p[key],answer:t[key],right:t[key]?t[key].includes(p[key]):null,points:t[key]?.includes(p[key])?points:0}));
 const base=t.o?hitPoints[hits]:0,place=rows.reduce((s,r)=>s+r.points,0),extra=asked.reduce((s,q)=>s+q.points,0);
 return {rows,hits,exact,base,place,asked,extra,total:base+place+extra,final:Boolean(t.o)&&e.completed,raced:Boolean(t.o)};
}
export const rounds=events.filter(e=>e.round>=firstRound);
export function season(entries){
 const list=rounds.map(e=>({e,p:entries[e.id],s:entries[e.id]?score(entries[e.id],e):null})).filter(x=>x.p);
 const done=list.filter(x=>x.s);
 return {list,total:done.reduce((s,x)=>s+x.s.total,0),hits:done.reduce((s,x)=>s+x.s.hits,0),exact:done.reduce((s,x)=>s+x.s.exact,0),races:done.filter(x=>x.s.raced).length,best:Math.max(0,...done.map(x=>x.s.total)),last:done.at(-1)};
}

// Yapay rakipler yalnızca o etaptan önceki sonuçları görür.
const before=round=>past.filter(e=>e.round<round);
const rank=value=>pilots.map(p=>[p.id,value(p.id)]).sort((a,b)=>b[1]-a[1]||(a[0]<b[0]?-1:1)).map(x=>x[0]);
const often=(round,key)=>{const n=new Map();for(const e of before(round))for(const id of truth(e)?.[key]||[])if(key==='n'||assets.has(id))n.set(id,(n.get(id)||0)+1);return [...n].sort((a,b)=>b[1]-a[1])[0]?.[0];};
const latest=(round,key)=>before(round).toReversed().map(e=>truth(e)?.[key]?.find(id=>key==='n'||assets.has(id))).find(Boolean);
export function favourites(round,kind='form'){
 const recent=kind==='form',o=rank(recent?id=>form(id,round)??0:id=>before(round).reduce((s,e)=>s+pointsOf(e,id),0)).slice(0,10),get=recent?latest:often;
 return {o,p:get(round,'p')||o[0],f:get(round,'f')||o[0],c:get(round,'c')||o[9],n:get(round,'n')||'3-4'};
}
export const bots=[
 {id:'bot-form',name:'Formda',owner:'Yapay rakip · son yarışlara bakar',kind:'form'},
 {id:'bot-sezon',name:'Hesap Uzmanı',owner:'Yapay rakip · sezonun tamamına bakar',kind:'sezon'}
];
export function botEntries(bot){
 const last=currentRound()?.event.round??Infinity;
 return Object.fromEntries(rounds.filter(e=>e.round<=last).map(e=>[e.id,favourites(e.round,bot.kind)]));
}
