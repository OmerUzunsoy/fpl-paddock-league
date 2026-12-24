// Paket aç: nadirlikler, görevler, setler ve kart albümü. Giriş yapan üyenin albümü hesabında da saklanır.
import {currentTeams} from './roster.js';
import {currentRound} from './fantasy-puan.js';
import * as cloud from './bulut.js';

const albumKey='fpl-album',lucky=15;
export const tiers=[['yaygin','Yaygın'],['nadir','Nadir'],['epik','Epik'],['efsane','Efsane']];
// Her satır bir kart: yaygın, nadir, epik, efsane yüzdeleri.
const odds={normal:[[62,27,10,1],[62,27,10,1],[0,62,33,5]],gold:[[0,50,42,8],[0,50,42,8],[0,0,75,25]]},shineOdds={normal:.04,gold:.1};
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
const prize=r=>r.gold?(r.gold>1?r.gold+' altın paket':'Altın paket'):'+'+r.packs+' paket';

export function paketOyunu(o){
 const {ui,draft,name,colour,later,record,paint,bestLine,cardView,json,store,today,dayNumber,seeded,shuffle,reduced,area}=o;
 const {esc,teamLogo}=ui;
 let opened=null,tab='gorev',filter=-1,cards;

 /* ---- Kartlar ---- */
 const tierOf=c=>c.kind==='patron'?1:c.kind==='arac'?c.ovr>=85?2:c.ovr>=75?1:0:c.event?c.ovr>=90?3:2:c.ovr>=76?2:c.ovr>=69?1:0;
 function all(){
  return cards??=[...draft.special,...draft.base,
   ...draft.cars.map(c=>({key:'arac-'+c.team,kind:'arac',team:c.team,car:c.car,ovr:c.power})),
   ...currentTeams.filter(t=>t.boss).map(t=>({key:'patron-'+t.name,kind:'patron',team:t.name,boss:t.boss,ovr:0}))
  ].map(c=>({...c,tier:tierOf(c)})).sort((a,b)=>b.tier-a.tier||b.ovr-a.ovr);
 }
 const label=c=>c.kind==='arac'?c.team:c.kind==='patron'?c.boss:name(c.pilot);
 const kind=c=>c.kind==='arac'?'Araç':c.kind==='patron'?'Takım patronu':c.event?c.event.name+' etabı':c.team;
 function view(c,shine){
  const body=c.kind?`<div class="ovr-card" style="--team:${colour(c.team)}"><div class="ovr-inlay"><div class="ovr-photo pk-photo">${c.kind==='arac'?`<span class="d-ovr"><b>${c.ovr}</b><small>GÜÇ</small></span><img src="${esc(c.car.car)}" alt="">`:`<i>${teamLogo(ui.currentTeam(c.team))}</i>`}</div>
   <div class="ovr-name"><strong>${esc(label(c))}</strong><small>${c.kind==='arac'?esc(c.car.model):esc(c.team)}</small></div><p class="pk-kind">${c.kind==='arac'?'Yarış aracı':'Takım patronu'}</p></div></div>`:cardView(c);
  return `<div class="pk-r is-${tiers[c.tier][0]}${shine?' is-parlak':''}">${body}</div>`;
 }
 const chip=(c,shine)=>`<em class="pk-tier is-${tiers[c.tier][0]}">${tiers[c.tier][1]}${shine?' · Parlak':''}</em>`;

 /* ---- Albüm kaydı ---- */
 function album(){
  const s=json(albumKey);
  for(const k of ['cards','shine','earned','did','claimed','got'])s[k]??={};
  for(const k of ['packs','gold','spare','dry'])s[k]??=0;
  s.opens??=Math.round(Object.values(s.cards).reduce((n,x)=>n+x,0)/3);
  if(s.day!==today()){s.day=today();s.earned={};s.did={};s.claimed={};s.packs=Math.max(s.packs,Math.min(8,s.packs+1));store(albumKey,JSON.stringify(s));}
  return s;
 }
 function keep(s){s.rev=(s.rev||0)+1;store(albumKey,JSON.stringify(s));push();}
 const size=s=>all().filter(c=>s.cards[c.key]).length,shines=s=>all().filter(c=>s.shine[c.key]).length;
 const score=s=>size(s)+shines(s);
 let timer,loading=false,again=false,saved='';
 const signed=()=>cloud.ready&&cloud.user()?.known?cloud.user().id:null;
 function push(){if(!signed())return;clearTimeout(timer);timer=setTimeout(pull,900);}
 const larger=(a={},b={})=>{const out={...a};for(const k in b)out[k]=Math.max(out[k]||0,b[k]);return out;};
 // İki cihazda ayrı ayrı oynanmışsa hiçbir kart kaybolmaz.
 function merge(a,b){
  const same=a.day===b.day,late=a.day>b.day?a:b;
  return {...late,cards:larger(a.cards,b.cards),shine:larger(a.shine,b.shine),got:larger(a.got,b.got),opens:Math.max(a.opens||0,b.opens||0),spare:Math.max(a.spare||0,b.spare||0),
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
   const far=await cloud.loadAlbum();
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
  }catch(e){console.error(e);again=false;saved='Albüm hesabınla eşitlenemedi, şimdilik bu tarayıcıda duruyor.';}
  finally{loading=false;}
  if(again)push();
  // Kart açılırken ya da bir düğme odaktayken sayfa yenilenmez.
  if(!opened&&area()?.classList.contains('is-paket')&&!area().contains(document.activeElement))paint();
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
  const list=currentTeams.map(t=>({id:'set-'+t.name,name:t.name,team:t.name,reward:{packs:2},cards:all().filter(c=>c.team===t.name&&!c.event)})).filter(x=>x.cards.length>1);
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
  const count=size(s),legends=all().filter(c=>c.tier===3&&s.cards[c.key]).length;
  // Zincirlerde yalnızca sıradaki basamak görünür.
  const chain=(id,value,text,steps)=>{const list=steps.map(([goal,reward])=>({id:id+goal,text:text(goal),reward,done:value>=goal,state:Math.min(value,goal)+' / '+goal,part:Math.min(1,value/goal),got:!!s.got[id+goal]}));return list.find(q=>!q.got)||list.at(-1);};
  const long=[chain('kart',count,n=>`Albümde ${n} farklı kart topla`,[[10,{packs:1}],[20,{packs:2}],[30,{gold:1}],[40,{gold:1}],[50,{gold:3}]]),
   chain('ac',s.opens,n=>`Toplam ${n} paket aç`,[[5,{packs:1}],[15,{packs:2}],[30,{gold:1}],[60,{gold:2}],[120,{gold:3}]]),
   chain('efsane',legends,n=>n===1?'İlk efsane kartını bul':`${n} farklı efsane kart bul`,[[1,{gold:1}],[3,{gold:2}],[5,{gold:3}]]),
   chain('parlak',shines(s),n=>n===1?'İlk parlak kartını bul':`${n} farklı parlak kart bul`,[[1,{packs:2}],[5,{gold:1}],[15,{gold:3}]])];
  return {daily,racing,long};
 }
 const waiting=list=>list.filter(q=>q.done&&!q.got).length;
 function ready(s=album()){const q=quests(s);return {quest:waiting([...q.daily,...q.racing,...q.long]),set:waiting(sets(s))};}
 const claim=q=>q.got?'<b class="pk-got">Alındı</b>':q.done?`<button type="button" class="pk-claim" data-claim="${esc(q.id)}">Al: ${prize(q.reward).replace('+','')}</button>`:`<b>${prize(q.reward)}</b>`;

 /* ---- Çekiliş ---- */
 function draw(gold,sure){
  const out=[],type=gold?'gold':'normal';
  odds[type].forEach((row,i)=>{
   let x=Math.random()*100,tier=row.findIndex(n=>(x-=n)<0);
   if(tier<0)tier=row.findLastIndex(n=>n>0);
   if(sure&&i===2)tier=3;
   const free=t=>all().filter(c=>c.tier===t&&!out.some(r=>r.c===c));
   while(tier>0&&!free(tier).length)tier--;
   const list=free(tier);
   out.push({c:list[Math.floor(Math.random()*list.length)],shine:Math.random()<shineOdds[type]});
  });
  return out;
 }
 function open(gold){
  const s=album(),purse=gold?'gold':'packs';
  if(!s[purse])return;
  const got=draw(gold,s.dry>=lucky-1);
  s[purse]--;s.opens++;s.did.paket=(s.did.paket||0)+1;
  s.dry=got.some(x=>x.c.tier===3)?0:s.dry+1;
  opened={gold,shown:[],last:null,tear:!reduced(),list:got.map(x=>{
   const fresh=!s.cards[x.c.key],firstShine=x.shine&&!s.shine[x.c.key];
   s.cards[x.c.key]=(s.cards[x.c.key]||0)+1;
   if(x.shine)s.shine[x.c.key]=(s.shine[x.c.key]||0)+1;
   if(!fresh&&!firstShine)s.spare++;
   return {...x,fresh,firstShine};})};
  // Kartlar açılmadan önce yazılır, sayfa kapanırsa kaybolmaz.
  keep(s);record('paket',score(s));
  const mine=opened;
  if(mine.tear)later(()=>{if(opened===mine){mine.tear=false;paint('[data-flip]');}},850);
  paint(mine.tear?'':'[data-flip]');
  area()?.scrollIntoView({block:'start'});
 }

 /* ---- Görünüm ---- */
 const pack=(gold,cls='')=>`<div class="pk-pack${gold?' is-gold':''} ${cls}" aria-hidden="true"><b>FPL</b><span>${gold?'Altın':'3 kart'}</span></div>`;
 function openView(){
  const s=album();
  if(opened.tear)return `<div class="pk-open"><h2 class="sr" role="status">Paket açılıyor</h2><div class="pk-tear">${pack(opened.gold)}</div></div>`;
  const done=opened.shown.length===3,fresh=opened.list.filter(x=>x.fresh||x.firstShine).length,top=opened.last==null?null:opened.list[opened.last];
  const title=done?fresh?fresh+' yeni kart albümünde':'Bu sefer hepsi tekrar':top?.c.tier===3?'Efsane! '+label(top.c):'Kartlara dokun';
  return `<div class="pk-open"><div class="r-head"><h2 role="status">${esc(title)}</h2><b>${size(s)} / ${all().length}</b></div>
   <div class="pk-cards">${opened.list.map((x,i)=>{const up=opened.shown.includes(i),t=tiers[x.c.tier][0];
    return `<button type="button" class="pk-flip is-${t}${up?' is-up':''}${up&&opened.turn?.includes(i)?' is-turning':''}" data-flip="${i}" ${up?'disabled':''} aria-label="${up?esc(label(x.c))+', '+tiers[x.c.tier][1]+(x.shine?', parlak':''):'Kapalı kart'}">${up?view(x.c,x.shine)+`<span>${chip(x.c,x.shine)}${x.fresh?'Yeni':x.firstShine?'İlk parlak':'Tekrar'}</span>`:'<i class="pk-back">FPL</i>'}</button>`;}).join('')}</div>
   <div class="tk-act">${done?`${s.packs?`<button type="button" class="cta" data-act="open">Bir paket daha aç (${s.packs})</button>`:''}${s.gold?`<button type="button" class="cta pk-goldcta" data-act="gold">Altın paket aç (${s.gold})</button>`:''}<button type="button" class="tk-turn" data-act="album">Pakete dön</button><button type="button" class="tk-turn" data-act="share">Sonucu kopyala</button>`:'<button type="button" class="tk-turn" data-act="flipall">Hepsini aç</button>'}</div></div>`;
 }
 const row=q=>`<li class="${q.got?'is-done':q.done?'is-ready':''}"><div>${q.url||q.game&&q.game!=='paket'?`<a href="${q.url||'#oyunlar/'+q.game}">${esc(q.text)}</a>`:`<span>${esc(q.text)}</span>`}<small>${q.state}</small><i style="--w:${q.got?1:q.part}"></i></div>${claim(q)}</li>`;
 function questView(s){
  const q=quests(s),block=(title,list)=>`<section><h2>${title}</h2><ul class="pk-quests">${list.map(row).join('')}</ul></section>`;
  return `<div class="pk-columns"><div>${block('Bugünün görevleri',q.daily)}<p class="note">Üç görev her gece yarısı değişir, ödülünü o gün içinde al.</p></div><div>${q.racing.length?block('Yarış haftası',q.racing):''}${block('Büyük hedefler',q.long)}</div>
   <section><h2>Her gün paket</h2><ul class="pk-quests">${sources.map(([id,text])=>`<li class="${s.earned[id]?'is-done':''}"><div><a href="#oyunlar/${id}">${text}</a></div><b>${s.earned[id]?'Alındı':'+1 paket'}</b></li>`).join('')}</ul></section></div>`;
 }
 function setView(s){
  const list=sets(s),block=(title,text,part)=>`<h2>${title}</h2><p class="note">${text}</p><ul class="pk-sets">${part.map(x=>`<li class="${x.got?'is-done':x.done?'is-ready':''}" style="--team:${x.team?colour(x.team):'var(--red)'}"><header>${x.team?teamLogo(ui.currentTeam(x.team)):ui.raceFlag(x.event)}<strong>${esc(x.name)}</strong><span>${x.have} / ${x.cards.length}</span></header>
   <ol>${x.cards.map(c=>`<li class="${s.cards[c.key]?'has':''}">${chip(c)}<span>${esc(label(c))}</span></li>`).join('')}</ol>${claim(x)}</li>`).join('')}</ul>`;
  return block('Takım setleri','Takımın aracını, pilotlarını ve patronunu topla.',list.filter(x=>x.team))+block('Yarış setleri','O yarışın en iyi dört performansı. Tamamlayana altın paket.',list.filter(x=>x.event));
 }
 function albumView(s){
  const list=all().filter(c=>filter<0||c.tier===filter).toSorted((a,b)=>!!s.cards[b.key]-!!s.cards[a.key]);
  const total=t=>{const l=all().filter(c=>t<0||c.tier===t);return l.filter(c=>s.cards[c.key]).length+'/'+l.length;};
  return `<div class="calc-tabs pk-filter" role="group" aria-label="Nadirlik">${[[-1,'Hepsi'],[3,'Efsane'],[2,'Epik'],[1,'Nadir'],[0,'Yaygın']].map(([t,n])=>`<button type="button" data-tier="${t}" aria-pressed="${filter===t}">${n} ${total(t)}</button>`).join('')}</div>
   <div class="pk-album">${list.map(c=>s.cards[c.key]?`<div>${view(c,s.shine[c.key])}${chip(c,s.shine[c.key])}${s.cards[c.key]>1?`<span>×${s.cards[c.key]}</span>`:''}</div>`:`<div class="pk-miss is-${tiers[c.tier][0]}"><b>${c.ovr||'?'}</b><strong>${esc(label(c))}</strong><small>${esc(kind(c))}</small>${chip(c)}</div>`).join('')}</div>
   <p class="note">Etap kartları pilotun o yarıştaki gerçek performansıdır, her yarıştan sonra yenileri eklenir. Pilotun reytingi değişirse kartının nadirliği de değişebilir.</p>`;
 }
 function packView(){
  if(opened)return openView();
  const s=album(),wait=ready(s),left=Math.max(1,lucky-s.dry);
  return `<div class="pk-top"><div class="pk-stack">${pack(false)}${s.gold?pack(true):''}</div><div><h2>${s.packs||s.gold?[s.packs?s.packs+' paketin':'',s.gold?s.gold+' altın paketin':''].filter(Boolean).join(', ')+' var':'Paketlerin bitti'}</h2>
    <p>${s.packs||s.gold?`En geç ${left} paket içinde bir efsane kart gelecek.`:wait.quest+wait.set?'Bekleyen ödüllerin var, aşağıdan al.':'Görevleri bitirerek yeni paket kazanabilirsin.'}</p>
    <div class="pk-buttons">${s.packs?'<button type="button" class="cta" data-act="open">Paketi aç</button>':''}${s.gold?'<button type="button" class="cta pk-goldcta" data-act="gold">Altın paketi aç</button>':''}</div></div>
   <div class="pk-trade"><h3>Tekrar kartların: ${s.spare}</h3><button type="button" class="tk-turn" data-act="trade" ${s.spare>=6?'':'disabled'}>6 tekrar → paket</button><button type="button" class="tk-turn" data-act="tradegold" ${s.spare>=18?'':'disabled'}>18 tekrar → altın paket</button></div></div>
   <div class="calc-tabs pk-tabs" role="group" aria-label="Bölüm">${[['gorev','Görevler',wait.quest],['set','Setler',wait.set],['album','Albüm '+size(s)+'/'+all().length,0]].map(([id,n,k])=>`<button type="button" data-tab="${id}" aria-pressed="${tab===id}">${n}${k?` <b aria-label="${k} ödül bekliyor">${k}</b>`:''}</button>`).join('')}</div>
   ${tab==='set'?setView(s):tab==='album'?albumView(s):questView(s)}
   <details class="pk-odds"><summary>Çıkma ihtimalleri</summary><div class="table-wrap"><table class="f-table"><thead><tr><th>Kart</th>${tiers.map(t=>`<th>${t[1]}</th>`).join('')}</tr></thead><tbody>${[['Paket, ilk iki kart',odds.normal[0]],['Paket, son kart',odds.normal[2]],['Altın paket, ilk iki kart',odds.gold[0]],['Altın paket, son kart',odds.gold[2]]].map(([n,r])=>`<tr><td>${n}</td>${r.map(x=>`<td>${x?'%'+x:'—'}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="note">Her kart normal pakette %4, altın pakette %10 ihtimalle parlak gelir. ${lucky} paket boyunca efsane çıkmazsa sonraki kesin efsane verir.</p></details>
   <p class="note">${saved||(signed()?'Albümün hesabında saklanıyor, başka cihazdan da açabilirsin.':'Albümün şimdilik yalnızca bu tarayıcıda. ')}${cloud.ready&&!cloud.user()?'Kaybolmaması için <button type="button" class="f-link" data-login>Discord ile giriş yap</button>.':''} Lig sıralaması farklı kart sayısını gösterir, parlaklar ayrıca sayılır.</p>${bestLine('paket')}`;
 }
 function click(b){
  const d=b.dataset;
  if(d.act==='open')return open(false);
  if(d.act==='gold')return open(true);
  if(d.flip!=null){opened.last=+d.flip;opened.turn=[+d.flip];opened.shown.push(+d.flip);return paint(opened.shown.length<3?'[data-flip]:enabled':'.tk-act button');}
  if(d.act==='flipall'){opened.turn=[0,1,2].filter(i=>!opened.shown.includes(i));opened.shown.push(...opened.turn);return paint('.tk-act button');}
  if(d.act==='album'){opened=null;return paint('.pk-buttons button,.pk-tabs button');}
  if(d.act==='share'){
   const text='FPL paketimden çıkanlar\n'+opened.list.map(x=>`${['⚪','🔵','🟣','🟡'][x.c.tier]} ${label(x.c)} (${kind(x.c)})${x.shine?' ✨ parlak':''}`).join('\n')+'\n'+location.origin+location.pathname+'#oyunlar/paket';
   return navigator.clipboard.writeText(text).then(()=>{b.textContent='Kopyalandı';},()=>{b.textContent='Tarayıcı izin vermedi';});
  }
  if(d.tab){tab=d.tab;return paint(`[data-tab=${tab}]`);}
  if(d.tier!=null){filter=+d.tier;return paint(`[data-tier="${filter}"]`);}
  const s=album();
  if(d.act==='trade'&&s.spare>=6){s.spare-=6;s.packs++;keep(s);return paint('[data-act=open]');}
  if(d.act==='tradegold'&&s.spare>=18){s.spare-=18;s.gold++;keep(s);return paint('[data-act=gold]');}
  if(d.claim){
   const q=quests(s),x=[...q.daily,...q.racing,...q.long,...sets(s)].find(x=>x.id===d.claim);
   if(!x?.done||x.got)return;
   (x.daily?s.claimed:s.got)[x.id]=1;s.packs+=x.reward.packs||0;s.gold+=x.reward.gold||0;
   keep(s);return paint('.pk-claim,.pk-buttons button');
  }
 }
 return {view:packView,click,earn,note,pull,reset(){opened=null;},packs:()=>{const s=album();return s.packs+s.gold;},waiting:()=>{const w=ready();return w.quest+w.set;},
  test:{all,draw,album,merge,sets,quests}};
}
