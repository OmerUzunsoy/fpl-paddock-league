// Paket aç: nadirlikler, görevler, setler ve kart albümü. Giriş yapan üyenin albümü hesabında da saklanır.
import {currentTeams} from './roster.js';
import {icons} from './ikonlar.js';
import {currentRound} from './fantasy-puan.js';
import * as cloud from './bulut.js';

// edition artınca herkesin albümü bir kez sıfırlanır.
const albumKey='fpl-album',edition=5,lucky=150,swap=10,swapGold=30;
export const tiers=[['yaygin','Yaygın'],['nadir','Nadir'],['epik','Epik'],['efsane','Efsane'],['ikon','İkon'],['gizli','????'],['koleksiyon','Koleksiyon']];
// Her paketten tek kart çıkar: yaygın, nadir, epik, efsane, ikon yüzdeleri.
const odds={normal:[82,14.5,3.1,.35,.05],gold:[0,84,14,1.8,.2]},shineOdds={normal:.025,gold:.06};
const pool=[
 {id:'trafik',goal:25,text:'Trafik oyununda tek seferde 25 araç geç'},
 {id:'fren',goal:200,text:'Geç fren oyununda 200 puan topla'},
 {id:'direksiyon',goal:6,text:'Direksiyon oyununda 6 tur dayan'},
 {id:'kim',goal:5,text:'Kim daha iyi oyununda 5 doğru yap'},
 {id:'pist',goal:800,text:'Hangi pist oyununda 800 puan topla'},
 {id:'pit',goal:2500,low:true,text:'Pit stopu 2,5 saniyenin altında bitir'},
 {id:'isik',goal:400,low:true,text:'Start ortalamanı 0,4 saniyenin altına indir'},
 {id:'duello',goal:2,count:true,text:'İki kart düellosu kazan'},
 {id:'kur',goal:200,text:'Takımını kur, sezonda 200 puan topla'},
 {id:'draft',goal:2,text:'Draft’ta iki tur geç'},
 {id:'paket',goal:3,count:true,text:'Bugün 3 paket aç'}
];
const sources=[['wordle','Günün kelimesini bul'],['gunun','Günün pilotunu bul'],['kur','Takımını kur, bir sezon bitir'],['draft','Draft’ta en az bir tur geç']];
// Günde bir kez oynanan oyunlar: kaydındaki last, bugün bilindiğini gösterir.
const solved={wordle:'fpl-wordle',gunun:'fpl-gunun'};
const prize=r=>r.gold?(r.gold>1?r.gold+' altın paket':'Altın paket'):'+'+r.packs+' paket';

export function paketOyunu(o){
 const {ui,draft,name,colour,later,record,paint,bestLine,cardView,json,store,today,dayNumber,seeded,shuffle,reduced,area}=o;
 const {esc,teamLogo}=ui;
 let opened=null,tab='gorev',filter=-1,cards;

 /* ---- Kartlar ---- */
 const tierOf=c=>c.sub?4:c.kind==='patron'?1:c.kind==='arac'?c.ovr>=85?2:c.ovr>=75?1:0:c.event?c.ovr>=90?3:2:c.ovr>=76?2:c.ovr>=69?1:0;
 const zero={key:'x0',tier:5,pilot:{name:'Miras',raceNumber:'??'},team:null,ovr:'??',event:null,sub:'Admin Power',labels:Array(7).fill('????'),attributes:Array(7).fill('??'),art:'assets/drivers/p8.webp'};
 function all(){
  return cards??=[...icons,...draft.special,...draft.base,
   ...draft.cars.map(c=>({key:'arac-'+c.team,kind:'arac',team:c.team,car:c.car,ovr:c.power})),
   ...currentTeams.filter(t=>t.boss).map(t=>({key:'patron-'+t.name,kind:'patron',team:t.name,boss:t.boss,ovr:0}))
  ].map(c=>({...c,tier:tierOf(c)})).sort((a,b)=>b.tier-a.tier||b.ovr-a.ovr);
 }
 // Kadrodan ayrılan pilotların kartları: paketten, setlerden, riskten, takastan ve arenadan çıktı, yalnızca sahibinin albümünde durur.
 const retired=ui.collectibles.map(({pilot,rating})=>({key:pilot.id,pilot:{...pilot,rosterStatus:'koleksiyon'},team:pilot.team,attributes:rating.attributes,ovr:rating.current,event:null,tier:6}));
 const kept=s=>retired.filter(c=>s.cards[c.key]),seenKey='fpl-koleksiyon';
 let copies=null;
 // Ligde kaç kopya kaldığı sunucudan bir kez okunur.
 async function count(){
  if(copies||!signed()||!kept(album()).length)return;
  copies={};
  try{for(const r of await cloud.collection())copies[r.kart]=r.adet;if(!opened&&tab==='album'&&area()?.classList.contains('is-paket')&&!area().contains(document.activeElement))paint();}
  catch(e){console.error(e);}
 }
 const label=c=>c.kind==='arac'?c.team:c.kind==='patron'?c.boss:name(c.pilot);
 const kind=c=>c.kind==='arac'?'Araç':c.kind==='patron'?'Takım patronu':c.sub?c.sub:c.event?c.event.name+' etabı':c.team;
 function view(c,shine,marked){
  const body=c.kind?`<div class="ovr-card" style="--team:${colour(c.team)}"><div class="ovr-inlay"><div class="ovr-photo pk-photo">${c.kind==='arac'?`<span class="d-ovr"><b>${c.ovr}</b><small>GÜÇ</small></span><img src="${esc(c.car.car)}" alt="">`:`<i>${teamLogo(ui.currentTeam(c.team))}</i>`}</div>
   <div class="ovr-name"><strong>${esc(label(c))}</strong><small>${c.kind==='arac'?esc(c.car.model):esc(c.team)}</small></div><p class="pk-kind">${c.kind==='arac'?'Yarış aracı':'Takım patronu'}</p></div></div>`:cardView(c,null,marked,true);
  return `<div class="pk-r is-${tiers[c.tier][0]}${shine?' is-parlak':''}">${body}</div>`;
 }
 const chip=(c,shine)=>`<em class="pk-tier is-${tiers[c.tier][0]}">${tiers[c.tier][1]}${shine?' · Parlak':''}</em>`;

 /* ---- Albüm kaydı ---- */
 // Tekrar sayısı doğrudan kartlardan hesaplanır, harcanan tekrar albümden de düşer.
 const spare=s=>all().reduce((n,c)=>n+Math.max(0,(s.cards[c.key]||0)-1),0);
 function burn(s,k){
  s.cards[k]--;if(!s.cards[k])delete s.cards[k];
  if((s.shine[k]||0)>(s.cards[k]||0)){if(s.cards[k])s.shine[k]=s.cards[k];else delete s.shine[k];}
 }
 function spend(s,n){for(const c of all().toReversed())while(n>0&&s.cards[c.key]>1){burn(s,c.key);n--;}}
 function album(){
  let s=json(albumKey);
  // 4. sürümün kartları ve paketleri kalır, yalnızca görevleri baştan başlar. Daha eskiler tamamen sıfırlanır.
  if(s.v===4){s={...s,v:edition,earned:{},did:{},claimed:{},got:Object.fromEntries(Object.entries(s.got||{}).filter(([k])=>/^(set|etap)-/.test(k))),rev:(s.rev||0)+1};store(albumKey,JSON.stringify(s));}
  if(s.v!==edition){s={v:edition,day:today(),packs:3,rev:1};store(albumKey,JSON.stringify(s));}
  for(const k of ['cards','shine','earned','did','claimed','got','out','back','won'])s[k]??={};
  for(const k of ['packs','gold','dry'])s[k]??=0;
  s.risk??={n:0,won:0};
  s.opens??=0;
  if(s.day!==today()){s.day=today();s.earned={};s.did={};s.claimed={};s.packs=Math.max(s.packs,Math.min(8,s.packs+1));store(albumKey,JSON.stringify(s));}
  return s;
 }
 function keep(s){s.rev=(s.rev||0)+1;store(albumKey,JSON.stringify(s));push();}
 const size=s=>all().filter(c=>s.cards[c.key]).length,shines=s=>all().filter(c=>s.shine[c.key]).length;
 const score=s=>size(s)+shines(s)+kept(s).length;
 let timer,loading=false,again=false,saved='';
 const signed=()=>cloud.ready&&cloud.user()?.known?cloud.user().id:null;
 function push(){if(!signed())return;clearTimeout(timer);timer=setTimeout(pull,900);}
 const larger=(a={},b={})=>{const out={...a};for(const k in b)out[k]=Math.max(out[k]||0,b[k]);return out;};
 // Arenaya giden (out), dönen (back) ve rakipten kazanılan (won) kartlar deftere yazılır. Geride kalan albüm önce deftere yetişir, silinen kart geri gelmez.
 function settle(x,y){
  x={...x,cards:{...x.cards},shine:{...x.shine},out:{...x.out},back:{...x.back},won:{...x.won}};
  const move=(keys,n)=>{for(const e of keys||[]){const k=e.replace('*','');for(const list of e===k?[x.cards]:[x.cards,x.shine])list[k]=(list[k]||0)+n;}};
  for(const id in y.out)if(!x.out[id]){move(y.out[id],-1);x.out[id]=y.out[id];}
  for(const id in y.back)if(!x.back[id]){move(y.out[id],1);x.back[id]=1;}
  for(const id in y.won)if(!x.won[id]){move([y.won[id]],1);x.won[id]=y.won[id];}
  // Sıfırın altı en sonda atılır, yoksa üst üste iki maçta fazladan kart doğar.
  for(const list of [x.cards,x.shine])for(const k in list)if(list[k]<1)delete list[k];
  return x;
 }
 // İki cihazda ayrı ayrı oynanmışsa hiçbir kart kaybolmaz.
 function merge(a,b){
  a=settle(a,b);b=settle(b,a);
  const same=a.day===b.day,late=a.day>b.day?a:b;
  return {...late,out:a.out,back:a.back,won:a.won,cards:larger(a.cards,b.cards),shine:larger(a.shine,b.shine),got:larger(a.got,b.got),opens:Math.max(a.opens||0,b.opens||0),risk:larger(a.risk,b.risk),
   packs:Math.max(a.packs||0,b.packs||0),gold:Math.max(a.gold||0,b.gold||0),dry:Math.max(a.dry||0,b.dry||0),
   ...(same?{earned:larger(a.earned,b.earned),claimed:larger(a.claimed,b.claimed),did:{...b.did,...a.did}}:{})};
 }
 // Önce hesaptaki albüm okunur, başka cihazda değişmişse birleştirilir, sonra yazılır.
 async function pull(){
  const id=signed();
  if(!id)return;
  if(loading){again=true;return;}
  loading=true;again=false;
  try{
   const read=await cloud.loadAlbum(),far=read?.v===edition?read:null;
   if(signed()!==id)return;
   let s=album();
   if(s.owner&&s.owner!==id){store(albumKey,far?JSON.stringify(far):null);s=album();s.rev=1;s.pushed=far?1:0;}
   else if(far&&far.at!==s.base){
    const clean=s.owner===id&&s.rev===s.pushed,rev=(s.rev||0)+1;
    s=clean?{...far,rev,pushed:rev}:{...merge(s,far),rev,pushed:s.pushed};
   }else if(!far)s.rev=(s.rev||0)+1;
   s.owner=id;s.base=far?.at;delete s.at;
   store(albumKey,JSON.stringify(s));
   if(score(s))record('paket',score(s));
   if(s.rev!==s.pushed){
    const at=Date.now(),{owner,rev,pushed,base,...data}=s;
    await cloud.saveAlbum({...data,at});
    const now=album();
    if(now.owner!==id)return;
    now.base=at;now.pushed=rev;store(albumKey,JSON.stringify(now));
    if(now.rev!==rev)again=true;
   }
   saved='';
  }catch(e){
   // Kayıt sırasında arena albümü değiştirmişse baştan okunur.
   again=e.message==='album_eski';
   if(!again){console.error(e);saved='Albüm hesabınla eşitlenemedi, şimdilik bu tarayıcıda duruyor.';}
  }
  finally{loading=false;}
  if(again)push();
  // Kart açılırken ya da bir düğme odaktayken sayfa yenilenmez.
  if(!opened&&!risk.run&&area()?.classList.contains('is-paket')&&!area().contains(document.activeElement))paint();
 }
 // Arena, sunucudaki albümle bu tarayıcıdaki aynı olmadan kart almaz.
 async function sync(){
  for(let i=0;i<12;i++){
   await pull();
   const s=album();
   if(!loading&&signed()&&s.owner===signed()&&s.rev===s.pushed)return true;
   await new Promise(done=>setTimeout(done,250));
  }
  return false;
 }
 cloud.onChange(()=>{if(area()?.classList.contains('is-paket'))pull();});

 function earn(id){const s=album();if(s.earned[id])return;s.earned[id]=1;s.packs++;keep(s);}
 // Diğer oyunlar biten her turu buraya bildirir, günlük görevler buradan ilerler.
 function note(id,value){
  const task=pool.find(t=>t.id===id);
  if(!task||id==='paket')return;
  const s=album(),v=id==='draft'?Math.floor(value/1000):value,old=s.did[id];
  s.did[id]=task.count?(old||0)+1:old==null?v:task.low?Math.min(old,v):Math.max(old,v);
  if(s.did[id]!==old)keep(s);
 }

 /* ---- Görevler ve setler ---- */
 const show=(t,v)=>v==null?'—':t.low?(v/1000).toFixed(2).replace('.',',')+' sn':String(v);
 function sets(s){
  const list=currentTeams.map(t=>({id:'set-'+t.name,name:t.name,team:t.name,reward:{gold:1},cards:all().filter(c=>c.team===t.name&&!c.event&&c.tier<4)})).filter(x=>x.cards.length>1);
  const events=[...new Set(draft.special.map(c=>c.event))].map(e=>({id:'etap-'+e.id,name:e.name+' etabı',event:e,reward:{gold:1},cards:all().filter(c=>c.event===e)}));
  return [...list,...events].map(x=>{const have=x.cards.filter(c=>s.cards[c.key]).length;return {...x,have,done:have===x.cards.length,got:!!s.got[x.id]};});
 }
 function quests(s){
  const daily=shuffle(pool,seeded(dayNumber()+907)).slice(0,3).map(t=>{const v=s.did[t.id];
   return {...t,id:'gun-'+t.id,game:t.id,daily:true,reward:{packs:1},done:v!=null&&(t.low?v<=t.goal:v>=t.goal),state:show(t,v)+' / '+show(t,t.goal),part:v==null?0:t.low?(v<=t.goal?1:.5):Math.min(1,v/t.goal),got:!!s.claimed['gun-'+t.id]};});
  const did=daily.filter(q=>q.got).length;
  daily.push({id:'gun-hepsi',daily:true,text:'Günün üç görevini de bitir',reward:{gold:1},done:did===3,state:did+' / 3',part:did/3,got:!!s.claimed['gun-hepsi']});
  const race=currentRound()?.event,picked=key=>Boolean(json(key).entries?.[race?.id]);
  const racing=race?[['tahmin','fpl-tahmin-ligi',race.name+' tahminini kaydet','#tahminler'],['kadro','fpl-fantasy',race.name+' Fantasy kadronu kaydet','#fantasy']].map(([id,key,text,url])=>{const done=picked(key);return {id:id+'-'+race.id,text,url,reward:{packs:1},done,state:done?'Tamam':'Bekliyor',part:+done,got:!!s.got[id+'-'+race.id]};}):[];
  const count=size(s)+kept(s).length,legends=all().filter(c=>c.tier===3&&s.cards[c.key]).length;
  // Zincirlerde yalnızca sıradaki basamak görünür.
  const chain=(id,value,text,steps)=>{const list=steps.map(([goal,reward])=>({id:id+goal,text:text(goal),reward,done:value>=goal,state:Math.min(value,goal)+' / '+goal,part:Math.min(1,value/goal),got:!!s.got[id+goal]}));return list.find(q=>!q.got)||list.at(-1);};
  const long=[chain('kart',count,n=>`Albümde ${n} farklı kart topla`,[[10,{packs:1}],[20,{packs:1}],[30,{gold:1}],[45,{gold:2}],[60,{gold:3}]]),
   chain('ac',s.opens,n=>`Toplam ${n} paket aç`,[[10,{packs:1}],[30,{packs:1}],[75,{gold:1}],[150,{gold:2}],[300,{gold:3}]]),
   chain('efsane',legends,n=>n===1?'İlk efsane kartını bul':`${n} farklı efsane kart bul`,[[1,{gold:1}],[3,{gold:1}],[5,{gold:2}]]),
   chain('ikon',all().filter(c=>c.tier===4&&s.cards[c.key]).length,n=>n===1?'İlk ikon kartını bul':`${n} farklı ikon bul`,[[1,{gold:2}],[3,{gold:3}],[6,{gold:5}]]),
   chain('parlak',shines(s),n=>n===1?'İlk parlak kartını bul':`${n} farklı parlak kart bul`,[[1,{packs:1}],[5,{gold:1}],[15,{gold:2}]]),
   chain('risk',s.risk.won,n=>n===1?'Riske attığın kartlarla bir kez kazan':`Riske atıp ${n} kez kazan`,[[1,{packs:1}],[5,{gold:1}],[20,{gold:2}]])];
  const each=sources.map(([id,text])=>({id:'her-'+id,source:id,url:'#oyunlar/'+id,text,reward:{packs:1},done:!!solved[id]&&json(solved[id]).last===dayNumber(),got:!!s.earned[id]}));
  return {daily,racing,long,each};
 }
 const waiting=list=>list.filter(q=>q.done&&!q.got).length;
 function ready(s=album()){const q=quests(s);return {quest:waiting([...q.daily,...q.racing,...q.long,...q.each]),set:waiting(sets(s))};}
 const claim=q=>q.got?'<b class="pk-got">Alındı</b>':q.done?`<button type="button" class="pk-claim" data-claim="${esc(q.id)}">Al: ${prize(q.reward).replace('+','')}</button>`:`<b>${prize(q.reward)}</b>`;

 /* ---- Çekiliş ---- */
 const any=list=>list[Math.floor(Math.random()*list.length)];
 function draw(gold,sure){
  const type=gold?'gold':'normal',row=odds[type],shine=Math.random()<shineOdds[type];
  if(Math.random()<1e-4)return {c:zero,shine:false};
  let x=Math.random()*100,tier=row.findIndex(n=>(x-=n)<0);
  if(tier<0)tier=row.findLastIndex(n=>n>0);
  if(sure)tier=Math.max(3,tier);
  while(tier>0&&!all().some(c=>c.tier===tier))tier--;
  return {c:any(all().filter(c=>c.tier===tier)),shine};
 }
 const stop=38;
 function open(gold){
  const s=album(),purse=gold?'gold':'packs';
  if(!s[purse])return;
  const x=draw(gold,s.dry>=lucky-1),k=x.c.key,fresh=!s.cards[k],firstShine=x.shine&&!s.shine[k];
  s[purse]--;s.opens++;s.did.paket=(s.did.paket||0)+1;
  s.dry=x.c.tier>=3?0:s.dry+1;
  s.cards[k]=(s.cards[k]||0)+1;if(x.shine)s.shine[k]=(s.shine[k]||0)+1;
  // Şeritteki diğer kartlar da aynı ihtimallerle çekilir.
  const strip=Array.from({length:stop+7},(_,i)=>{const c=i===stop?x.c:draw(gold).c;return i!==stop&&c.tier>4?all().at(-1):c;});
  opened={...x,gold,fresh,firstShine,strip,shift:(Math.random()*.84-.42).toFixed(3),spin:!reduced()};
  // Kart, şerit dönmeden önce yazılır, sayfa kapanırsa kaybolmaz.
  keep(s);record('paket',score(s));
  const mine=opened;
  if(mine.spin)later(()=>{if(opened===mine)land();},6900);
  paint(mine.spin?'[data-act=skip]':'.tk-act button');
  area()?.scrollIntoView({block:'start'});
 }
 function land(){opened.spin=false;paint('.tk-act button');if(opened.c.tier>2)navigator.vibrate?.([90,60,90,60,240]);}
 // İyi kart kutlaması: konfeti ve büyük yazı.
 const party=t=>`<div class="pk-party is-${tiers[t][0]}" aria-hidden="true"><strong>${t>4?'????':tiers[t][1].toLocaleUpperCase('tr')+'!'}</strong>${Array.from({length:t>3?70:40},(_,i)=>`<i style="--x:${Math.random().toFixed(3)};--d:${(Math.random()*1.1).toFixed(2)}s;--s:${(.7+Math.random()).toFixed(2)};--c:${i%3}"></i>`).join('')}</div>`;

 /* ---- Riske at: beş kart gider, tutarsa bir üst nadirlikten kart gelir ---- */
 const chances=[30,18,10,5];
 let risk={tier:0,pick:[],run:null};
 const left=(s,c)=>(s.cards[c.key]||0)-risk.pick.filter(k=>k===c.key).length;
 function riskView(s){
  const up=tiers[risk.tier+1],from=tiers[risk.tier],run=risk.run,chance=chances[risk.tier];
  const bar=`<div class="pk-bar" style="--p:${chance}"><i></i>${run?`<b class="${run.spin?'is-spin':''}" style="--to:${run.roll}"></b>`:''}</div>`;
  if(run)return `<div class="pk-risk is-run is-${up[0]}"><h2 role="status">${run.spin?'Tutacak mı?':run.won?run.card.tier===4?'İkon! '+esc(label(run.card)):'Tuttu! '+up[1]+' kart geldi':'Tutmadı, beş kart gitti'}</h2>${bar}
   ${run.spin?'':`${run.won?`<div class="pk-flip is-up is-turning is-${up[0]}">${view(run.card,run.shine)}<span>${chip(run.card,run.shine)}${run.fresh?'Yeni':'Tekrar'}</span></div>`:''}<div class="tk-act"><button type="button" class="cta" data-act="riskagain">Yeniden dene</button></div>`}</div>`;
  const owned=all().filter(c=>c.tier===risk.tier&&s.cards[c.key]),full=risk.pick.length===5;
  const last=[...new Set(risk.pick)].map(k=>all().find(c=>c.key===k)).filter(c=>left(s,c)===0);
  return `<div class="pk-levels" role="group" aria-label="Nadirlik">${chances.map((n,t)=>`<button type="button" data-risk="${t}" class="is-${tiers[t+1][0]}" aria-pressed="${risk.tier===t}"><span>5 ${tiers[t][1]}</span><strong>1 ${tiers[t+1][1]}</strong><b>%${n}</b></button>`).join('')}</div>
   <div class="pk-risk is-${up[0]}"><ol class="pk-slots">${Array.from({length:5},(_,i)=>{const c=all().find(c=>c.key===risk.pick[i]);return `<li>${c?`<button type="button" data-unpick="${i}" class="is-${from[0]}" aria-label="${esc(label(c))} kartını geri al"><strong>${esc(label(c))}</strong><small>${esc(kind(c))}</small></button>`:'<i aria-hidden="true">+</i>'}</li>`;}).join('')}</ol>${bar}
   <p>${last.length?`<strong>Dikkat:</strong> ${last.map(c=>esc(label(c))+' ('+esc(kind(c))+')').join(', ')} için elinde başka kopya yok, albümden çıkar.`:`Beş kart her durumda gider. Yeşil alana denk gelirse bir ${up[1]} kart alırsın.`}</p>
   <div class="pk-buttons"><button type="button" class="cta" data-act="risk" ${full?'':'disabled'}>${full?`Riske at, şansın %${chance}`:`${5-risk.pick.length} kart daha seç`}</button><button type="button" class="tk-turn" data-act="fill" ${full||!owned.some(c=>left(s,c)>1)?'disabled':''}>Tekrarlardan doldur</button></div></div>
   <h2>${from[1]} kartların</h2>${owned.length?`<div class="pk-choose">${owned.map(c=>{const n=left(s,c);return `<button type="button" class="is-${from[0]}" data-put="${esc(c.key)}" ${full||!n?'disabled':''}><strong>${esc(label(c))}</strong><small>${esc(kind(c))}</small><b>×${n}</b></button>`;}).join('')}</div>`:`<p class="note">Henüz ${from[1].toLocaleLowerCase('tr')} kartın yok.</p>`}`;
 }
 function gamble(){
  const s=album();
  if(risk.pick.length!==5||[...new Set(risk.pick)].some(k=>(s.cards[k]||0)<risk.pick.filter(x=>x===k).length)){risk.pick=[];return paint();}
  // İbre, çekilen sayının tam üstünde durur.
  const roll=Math.random()*100,won=roll<chances[risk.tier],run={roll,won,spin:!reduced()};
  for(const k of risk.pick)burn(s,k);
  s.risk.n++;
  if(won){
   const list=all().filter(c=>c.tier===risk.tier+1),c=list[Math.floor(Math.random()*list.length)];
   Object.assign(run,{card:c,fresh:!s.cards[c.key],shine:Math.random()<shineOdds.normal});
   s.cards[c.key]=(s.cards[c.key]||0)+1;if(run.shine)s.shine[c.key]=(s.shine[c.key]||0)+1;
   s.risk.won++;
  }
  risk.pick=[];risk.run=run;keep(s);
  if(score(s))record('paket',score(s));
  if(run.spin)later(()=>{if(risk.run===run){run.spin=false;paint('[data-act=riskagain]');}},2700);
  paint(run.spin?'':'[data-act=riskagain]');
  area()?.querySelector('.pk-risk')?.scrollIntoView({block:'center'});
 }

 /* ---- Görünüm ---- */
 const pack=(gold,cls='')=>`<div class="pk-pack${gold?' is-gold':''} ${cls}" aria-hidden="true"><b>FPL</b><span>${gold?'Altın':'1 kart'}</span></div>`;
 // İkon ve üstü, şerit durana kadar adını göstermez.
 const tile=c=>`<li class="is-${tiers[c.tier][0]}" style="--team:${colour(c.team)}">${c.tier>3?`<b>${c.tier>4?'????':'İKON'}</b>`:`${c.kind==='arac'?`<img src="${esc(c.car.car)}" alt="">`:c.kind==='patron'?`<i>${teamLogo(ui.currentTeam(c.team))}</i>`:ui.portrait(c.pilot,'pk-face')}<strong>${esc(label(c))}</strong><small>${esc(kind(c))}</small>`}</li>`;
 function openView(){
  const s=album(),x=opened,t=tiers[x.c.tier];
  if(x.spin)return `<div class="pk-open"><h2 role="status">${x.gold?'Altın paket açılıyor':'Paket açılıyor'}</h2><div class="pk-case${x.gold?' is-gold':''}" aria-hidden="true"><ol style="--stop:${stop};--shift:${x.shift}">${x.strip.map(tile).join('')}</ol></div><div class="tk-act"><button type="button" class="tk-turn" data-act="skip">Geç</button></div></div>`;
  const title=x.c.tier===5?'Admin Power! '+label(x.c):x.c.tier>=3?t[1]+'! '+label(x.c):x.fresh?'Yeni kart: '+label(x.c):x.firstShine?'İlk parlak: '+label(x.c):'Tekrar: '+label(x.c);
  return `<div class="pk-open">${x.c.tier>2&&!reduced()?party(x.c.tier):''}<div class="r-head"><h2 role="status">${esc(title)}</h2><b>${size(s)} / ${all().length}</b></div>
   <div class="pk-won"><div class="pk-flip is-up is-turning is-${t[0]}">${view(x.c,x.shine)}<span>${chip(x.c,x.shine)}${x.fresh?'Yeni':x.firstShine?'İlk parlak':'Tekrar'}</span></div></div>
   <div class="tk-act">${s.packs?`<button type="button" class="cta" data-act="open">Bir paket daha aç (${s.packs})</button>`:''}${s.gold?`<button type="button" class="cta pk-goldcta" data-act="gold">Altın paket aç (${s.gold})</button>`:''}<button type="button" class="tk-turn" data-act="album">Pakete dön</button><button type="button" class="tk-turn" data-act="share">Sonucu kopyala</button></div></div>`;
 }
 const row=q=>`<li class="${q.got?'is-done':q.done?'is-ready':''}"><div>${q.url||q.game&&q.game!=='paket'?`<a href="${q.url||'#oyunlar/'+q.game}">${esc(q.text)}</a>`:`<span>${esc(q.text)}</span>`}<small>${q.state}</small><i style="--w:${q.got?1:q.part}"></i></div>${claim(q)}</li>`;
 function questView(s){
  const q=quests(s),block=(title,list)=>`<section><h2>${title}</h2><ul class="pk-quests">${list.map(row).join('')}</ul></section>`;
  return `<div class="pk-columns"><div>${block('Bugünün görevleri',q.daily)}<p class="note">Üç görev her gece yarısı değişir, ödülünü o gün içinde al.</p></div><div>${q.racing.length?block('Yarış haftası',q.racing):''}${block('Büyük hedefler',q.long)}</div>
   <section><h2>Her gün paket</h2><ul class="pk-quests">${q.each.map(x=>`<li class="${x.got?'is-done':x.done?'is-ready':''}"><div><a href="${x.url}">${esc(x.text)}</a></div>${claim(x)}</li>`).join('')}</ul></section></div>`;
 }
 function setView(s){
  const list=sets(s),block=(title,text,part)=>`<h2>${title}</h2><p class="note">${text}</p><ul class="pk-sets">${part.map(x=>`<li class="${x.got?'is-done':x.done?'is-ready':''}" style="--team:${x.team?colour(x.team):'var(--red)'}"><header>${x.team?teamLogo(ui.currentTeam(x.team)):ui.raceFlag(x.event)}<strong>${esc(x.name)}</strong><span>${x.have} / ${x.cards.length}</span></header>
   <ol>${x.cards.map(c=>`<li class="${s.cards[c.key]?'has':''}">${chip(c)}<span>${esc(label(c))}</span></li>`).join('')}</ol>${claim(x)}</li>`).join('')}</ul>`;
  return block('Takım setleri','Takımın aracını, pilotlarını ve patronunu topla.',list.filter(x=>x.team))+block('Yarış setleri','O yarışın en iyi dört performansı. Tamamlayana altın paket.',list.filter(x=>x.event));
 }
 // Koleksiyon kartları albümün en üstünde, toplam sayıya katılmadan durur.
 function keptView(s){
  const list=kept(s);
  if(!list.length)return '';
  return `<section class="pk-kept"><h2>Koleksiyon kartların</h2><p>Bu pilotlar artık FPL’in F1 kadrosunda değil. Kartları paketlerden kalktı, bir daha çıkmayacak. Sende olanlar riske atılmaz, takasta harcanmaz, arenada kaybedilmez.</p><ul>${list.map(c=>{const own=s.cards[c.key],all=Math.max(own,copies?.[c.key]||0);
   return `<li>${view(c,s.shine[c.key])}<div><strong>${esc(label(c))}</strong>${chip(c,s.shine[c.key])}<span>${copies?.[c.key]?all===own?`Ligde yalnızca sende var${own>1?', '+own+' adet':''}.`:`Ligde yalnızca ${all} adet kaldı, ${own>1?own+' tanesi':'biri'} sende.`:`Sende ${own} adet var.`}</span></div></li>`;}).join('')}</ul></section>`;
 }
 const seen=()=>json(seenKey).kartlar||[];
 function keptNews(s){
  const list=kept(s).filter(c=>!seen().includes(c.key));
  if(!list.length)return '';
  const names=list.map(c=>esc(label(c))).join(', ').replace(/, ([^,]*)$/,' ve $1');
  return `<div class="pk-keptnews" role="status"><div><h2>Elinde koleksiyon kartı var</h2><p>${names} artık F1 kadrosunda değil. ${list.length>1?'Bu kartlar':'Bu kart'} paketlerden kalktı ve ligde sayılı kişide var, biri de sensin.</p></div><button type="button" class="cta" data-act="kept">${list.length>1?'Kartlarımı gör':'Kartımı gör'}</button></div>`;
 }
 function albumView(s){
  const list=all().filter(c=>filter<0||c.tier===filter).toSorted((a,b)=>!!s.cards[b.key]-!!s.cards[a.key]);
  const total=t=>{const l=all().filter(c=>t<0||c.tier===t);return l.filter(c=>s.cards[c.key]).length+'/'+l.length;};
  count();
  return `${filter<0?keptView(s):''}<div class="calc-tabs pk-filter" role="group" aria-label="Nadirlik">${[[-1,'Hepsi'],[4,'İkon'],[3,'Efsane'],[2,'Epik'],[1,'Nadir'],[0,'Yaygın']].map(([t,n])=>`<button type="button" data-tier="${t}" aria-pressed="${filter===t}">${n} ${total(t)}</button>`).join('')}</div>
   <div class="pk-album">${filter<0&&s.cards[zero.key]?`<div>${view(zero)}${chip(zero)}</div>`:''}${list.map(c=>s.cards[c.key]?`<div>${view(c,s.shine[c.key])}${chip(c,s.shine[c.key])}${s.cards[c.key]>1?`<span>×${s.cards[c.key]}</span>`:''}</div>`:`<div class="pk-miss is-${tiers[c.tier][0]}"><b>${c.ovr||'?'}</b><strong>${esc(label(c))}</strong><small>${esc(kind(c))}</small>${chip(c)}</div>`).join('')}</div>
   <p class="note">İkonların altındaki puan, galibiyet ve podyum o sezonun gerçek sonuçlarıdır. Etap kartları pilotun o yarıştaki gerçek performansıdır, her yarıştan sonra yenileri eklenir. Pilotun reytingi değişirse kartının nadirliği de değişebilir.</p>`;
 }
 function packView(){
  if(opened)return openView();
  const s=album(),wait=ready(s),left=Math.max(1,lucky-s.dry),extra=spare(s);
  return `${keptNews(s)}<div class="pk-top"><div class="pk-stack">${pack(false)}${s.gold?pack(true):''}</div><div><h2>${s.packs||s.gold?[s.packs?s.packs+' paketin':'',s.gold?s.gold+' altın paketin':''].filter(Boolean).join(', ')+' var':'Paketlerin bitti'}</h2>
    <p>${s.packs||s.gold?`En geç ${left} paket içinde bir efsane kart gelecek.`:wait.quest+wait.set?'Bekleyen ödüllerin var, aşağıdan al.':'Görevleri bitirerek yeni paket kazanabilirsin.'}</p>
    <div class="pk-buttons">${s.packs?'<button type="button" class="cta" data-act="open">Paketi aç</button>':''}${s.gold?'<button type="button" class="cta pk-goldcta" data-act="gold">Altın paketi aç</button>':''}</div></div>
   <div class="pk-trade"><h3>Tekrar kartların: ${extra}</h3><button type="button" class="tk-turn" data-act="trade" ${extra>=swap?'':'disabled'}>${swap} tekrar → paket</button><button type="button" class="tk-turn" data-act="tradegold" ${extra>=swapGold?'':'disabled'}>${swapGold} tekrar → altın paket</button></div></div>
   <div class="calc-tabs pk-tabs" role="group" aria-label="Bölüm">${[['gorev','Görevler',wait.quest],['risk','Riske at',0],['set','Setler',wait.set],['album','Albüm '+size(s)+'/'+all().length,0]].map(([id,n,k])=>`<button type="button" data-tab="${id}" aria-pressed="${tab===id}">${n}${k?` <b aria-label="${k} ödül bekliyor">${k}</b>`:''}</button>`).join('')}</div>
   ${tab==='risk'?riskView(s):tab==='set'?setView(s):tab==='album'?albumView(s):questView(s)}
   <details class="pk-odds"><summary>Çıkma ihtimalleri</summary><div class="table-wrap"><table class="f-table"><thead><tr><th>Kart</th>${tiers.slice(0,5).map(t=>`<th>${t[1]}</th>`).join('')}</tr></thead><tbody>${[['Paket',odds.normal],['Altın paket',odds.gold]].map(([n,r])=>`<tr><td>${n}</td>${r.map(x=>`<td>${x?'%'+String(x).replace('.',','):'—'}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="note">Her paketten bir kart çıkar. Kart normal pakette %${String(shineOdds.normal*100).replace('.',',')}, altın pakette %${shineOdds.gold*100} ihtimalle parlak gelir. ${lucky} paket boyunca efsane çıkmazsa sonraki kesin efsane verir. Tekrarları pakete çevirince en düşük nadirlikten başlanır.</p></details>
   <p class="note">${saved||(signed()?'Albümün hesabında saklanıyor, başka cihazdan da açabilirsin.':'Albümün şimdilik yalnızca bu tarayıcıda. ')}${cloud.ready&&!cloud.user()?'Kaybolmaması için <button type="button" class="f-link" data-login>Discord ile giriş yap</button>.':''} Lig sıralaması farklı kart sayısını gösterir, parlaklar ayrıca sayılır.</p>${bestLine('paket')}`;
 }
 function click(b){
  const d=b.dataset;
  if(d.act==='open')return open(false);
  if(d.act==='gold')return open(true);
  if(d.act==='skip')return opened?.spin&&land();
  if(d.act==='album'){opened=null;return paint('.pk-buttons button,.pk-tabs button');}
  if(d.act==='share'){
   const text=`FPL paketimden çıktı: ${['⚪','🔵','🟣','🟡','⚫','❓'][opened.c.tier]} ${label(opened.c)} (${opened.c.tier>4?'????':tiers[opened.c.tier][1]+', '+kind(opened.c)})${opened.shine?' ✨ parlak':''}\n${location.origin+location.pathname}#oyunlar/paket`;
   return navigator.clipboard.writeText(text).then(()=>{b.textContent='Kopyalandı';},()=>{b.textContent='Tarayıcı izin vermedi';});
  }
  if(d.act==='kept'){tab='album';filter=-1;store(seenKey,JSON.stringify({kartlar:[...new Set([...seen(),...kept(album()).map(c=>c.key)])]}));paint('[data-tab=album]');return area()?.querySelector('.pk-kept')?.scrollIntoView({block:'start'});}
  if(d.act==='risk')return gamble();
  if(d.act==='riskagain'){risk.run=null;return paint('.pk-levels [aria-pressed=true]');}
  if(d.risk!=null){risk={tier:+d.risk,pick:[],run:null};return paint(`[data-risk="${risk.tier}"]`);}
  if(d.put){const c=all().find(c=>c.key===d.put);if(c&&risk.pick.length<5&&left(album(),c)>0)risk.pick.push(c.key);return paint(risk.pick.length===5?'[data-act=risk]':`[data-put="${CSS.escape(d.put)}"]:enabled,[data-put]:enabled`);}
  if(d.unpick!=null){risk.pick.splice(+d.unpick,1);return paint('[data-put]:enabled');}
  if(d.act==='fill'){const s=album();for(const c of all().filter(c=>c.tier===risk.tier))while(risk.pick.length<5&&left(s,c)>1)risk.pick.push(c.key);return paint(risk.pick.length===5?'[data-act=risk]':'[data-put]:enabled');}
  if(d.tab){tab=d.tab;risk.pick=[];risk.run=null;return paint(`[data-tab=${tab}]`);}
  if(d.tier!=null){filter=+d.tier;return paint(`[data-tier="${filter}"]`);}
  const s=album();
  if(d.act==='trade'&&spare(s)>=swap){spend(s,swap);s.packs++;keep(s);return paint('[data-act=open]');}
  if(d.act==='tradegold'&&spare(s)>=swapGold){spend(s,swapGold);s.gold++;keep(s);return paint('[data-act=gold]');}
  if(d.claim){
   const q=quests(s),x=[...q.daily,...q.racing,...q.long,...q.each,...sets(s)].find(x=>x.id===d.claim);
   if(!x?.done||x.got)return;
   if(x.source)s.earned[x.source]=1;else (x.daily?s.claimed:s.got)[x.id]=1;s.packs+=x.reward.packs||0;s.gold+=x.reward.gold||0;
   keep(s);return paint('.pk-claim,.pk-buttons button');
  }
 }
 const pilotCards=()=>[zero,...all().filter(c=>!c.kind)];
 return {view:packView,click,earn,note,pull,arena:{album,sync,view,label,kind,cards:pilotCards,find:k=>[...pilotCards(),...retired].find(c=>c.key===k)},reset(){opened=null;risk={...risk,pick:[],run:null};},packs:()=>{const s=album();return s.packs+s.gold;},waiting:()=>{const w=ready();return w.quest+w.set;},
  test:{retired,all,draw,album,merge,sets,quests,spare,zero}};
}
