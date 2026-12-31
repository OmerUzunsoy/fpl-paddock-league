// Mini oyunlar: Draft arayüzü (diğer lig oyunları lig-oyunlari.js içinde), trafik, geç fren, direksiyon, günün pilotu, start ışıkları, pit stop, pist tanıma ve "kim daha iyi".
import {newSeason} from './season.js';
import {currentPilots,academyPilots,currentTeams,photoNote} from './roster.js';
import {trackIDs} from './paddock.js';
import {forms,rounds,passStats} from './form.js';
import {priceAt,currentRound,money} from './fantasy-puan.js';
import {draftGame,roles,attributes,tactics,stages} from './draft.js';
import {ligOyunlari} from './lig-oyunlari.js';
import {shown} from './ikonlar.js';
import * as cloud from './bulut.js';
import {load,save,myPilot} from './pilotum.js';

const ms=n=>(n/1000).toFixed(3).replace('.',',')+' sn';
export const games=[
 {id:'kur',group:'lig',name:'Takımını kur',text:'Üç takım çıkar, birini al. Sonra pilotlar, patron ve mühendis. Ardından 24 yarışlık sezon oynanır.',show:s=>s+' puan',label:'En iyi sezon'},
 {id:'wordle',group:'lig',name:'FPL Wordle',text:'Her gün ligden bir isim. Altı tahminde bul.',show:s=>s+' gün',label:'En uzun seri'},
 {id:'paket',board:'kart',group:'lig',name:'Paket aç',text:'Şerit döner, kartın gelir. İkonları yakala, setleri tamamla.',show:s=>s+' kart',label:'Albümün'},
 {id:'arena',group:'lig',name:'VS arenası',text:'Albümünden beş kart koy, bir üyeyle kapış. Kaybeden kartlarını kaybeder, kazanan birini kapar.',show:s=>s+' galibiyet',label:'Arenada'},
 {id:'duello',group:'lig',name:'Kart düellosu',text:'Beş kart, beş tur. Rakibinin kartını geç.',show:s=>s+' galibiyet',label:'En uzun seri'},
 {id:'gunun',group:'lig',name:'Günün pilotu',text:'Her gün yeni bir FPL pilotu, bulmak için beş tahmin.',show:s=>s+' gün',label:'En uzun seri'},
 {id:'draft',group:'lig',name:'FPL Draft',text:'Kart seç, ekibini kur, dört yarışlık elemeyi kazan.',show:s=>Math.floor(s/1000)+' galibiyet · '+s%1000+' güç',label:'En iyi seri'},
 {id:'kim',group:'lig',name:'Kim daha iyi?',text:'İki pilot, bir istatistik. Yanılana kadar devam.',show:s=>s+' doğru',label:'En uzun seri'},
 {id:'trafik',name:'Trafik',text:'Üç şerit, bitmeyen tur bindirme. Çarpana kadar geç.',show:s=>s+' araç',label:'En çok geçiş'},
 {id:'fren',name:'Geç fren',text:'Beş viraj. Olabildiğince geç bas ama pistte kal.',show:s=>s+' puan',label:'En yüksek puan'},
 {id:'direksiyon',name:'Direksiyon',text:'Mühendisin söylediği düğmelere aynı sırayla bas.',show:s=>s+' tur',label:'En uzun dizi'},
 {id:'isik',name:'Işıklar söndü',text:'Beş kırmızı ışık sönünce bas. Üç startın ortalaması sayılır.',show:ms,label:'En iyi ortalama',low:true},
 {id:'pit',name:'Pit ekibi',text:'Dört lastiği tam zamanında sık, aracı yeşilde bırak.',show:ms,label:'En hızlı pit stop',low:true},
 {id:'pist',name:'Hangi pist?',text:'Çizgisinden tanı. On pist, on saniye.',show:s=>s+' puan',label:'En yüksek puan'}
];
const storeKey='fpl-oyun',dayKey='fpl-gunun';
const json=k=>{try{return JSON.parse(load(k))||{};}catch{return {};}};
// Oyun sıfırlanınca rekorlar yeni bir adla (board) tutulur, eskiler karışmaz.
const boardOf=id=>games.find(g=>g.id===id).board||id;
const bestOf=id=>json(storeKey)[boardOf(id)]??null;
const better=(g,a,b)=>b==null||(g.low?a<b:a>b);
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Istanbul'}).format(new Date());
const dayNumber=()=>Math.floor(Date.parse(today()+'T00:00:00Z')/864e5);
const shuffle=(list,random=Math.random)=>{const a=[...list];for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
const seeded=seed=>()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};
const signed=n=>(n>=0?'+':'−')+Math.abs(n).toFixed(1).replace('.',',');

export function oyunlar(ui){
 const {esc,nameOf,portrait,teamLogo,raceFlag,heading,ratings}=ui;
 const draft=draftGame(ui),pilots=[...currentPilots,...academyPilots];
 const colour=team=>ui.currentTeam(team)?.color||'#8c93a4';
 const name=p=>nameOf(p.name);
 const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
 let current='',root,cleanup=[],fresh=false;
 const later=(fn,t)=>{const id=setTimeout(fn,t);cleanup.push(()=>clearTimeout(id));return id;};
 const listen=(target,type,fn,o)=>{target.addEventListener(type,fn,o);cleanup.push(()=>target.removeEventListener(type,fn,o));};
 function stop(){cleanup.splice(0).forEach(fn=>fn());}

 function record(id,score,detail=''){
  lig.note(id,score);
  const g=games.find(x=>x.id===id),all=json(storeKey);
  fresh=better(g,score,all[boardOf(id)]);
  if(fresh){
   all[boardOf(id)]=score;save(storeKey,JSON.stringify(all));
   if(cloud.ready&&cloud.user())cloud.saveScore(boardOf(id),score,detail).then(()=>showBoard(id),console.error);
  }
  return fresh;
 }
 const bestLine=id=>{const g=games.find(x=>x.id===id),b=bestOf(id);return b==null?'':`<p class="note">${g.label}: <b>${g.show(b)}</b></p>`;};
 const sent=new Set();
 async function showBoard(id){
  const box=root?.querySelector('.o-board');
  if(!cloud.ready||!box)return;
  const g=games.find(x=>x.id===id);
  try{
   let rows=await cloud.board(boardOf(id),g.low);
   // Girişten önce kırılan rekor, ilk açılışta hesaba yazılır.
   const mine=bestOf(id),who=cloud.user()?.id,saved=rows.find(r=>r.user_id===who);
   if(who&&mine!=null&&(!saved||better(g,mine,+saved.score))&&!sent.has(id)){sent.add(id);await cloud.saveScore(boardOf(id),mine).catch(console.error);rows=await cloud.board(boardOf(id),g.low);}
   box.innerHTML=`<h2>Lig sıralaması</h2>${rows.length?`<ol>${rows.map(r=>`<li><span>${esc(r.profiles?cloud.person(r.profiles,nameOf).name:'')}</span><b>${g.show(+r.score)}</b></li>`).join('')}</ol>`:'<p>İlk skoru sen yaz.</p>'}${cloud.user()?'':'<p class="note">Skorunun burada görünmesi için <button type="button" class="f-link" data-login>Discord ile giriş yap</button>.</p>'}`;
  }catch(error){console.error(error);box.innerHTML='<p class="note">Lig sıralaması şu an yüklenemedi.</p>';}
 }

 function hub(){
  const solved=json(dayKey),done=solved.day===today()&&solved.over;
  return heading('Mini oyunlar','Yarış gününü beklerken','2. SEZON')+[['Lig oyunları',g=>g.group],['Refleks ve pist',g=>!g.group]].map(([title,test])=>`<section class="o-group"><h2>${title}</h2><div class="o-hub">${games.filter(test).map(g=>{
   const b=bestOf(g.id);
   return `<a class="o-tile is-${g.id}" href="#oyunlar/${g.id}"><span class="o-art" aria-hidden="true">${art(g.id)}</span><strong>${g.name}</strong><span>${g.text}</span><small>${g.id==='gunun'&&done?'Bugünkü pilotu oynadın. ':g.id==='paket'?(lig.packs()?lig.packs()+' paketin var. ':'')+(lig.waiting()?lig.waiting()+' ödül bekliyor. ':''):''}${g.id==='arena'?'Gerçek rakip, gerçek risk':b==null?'Henüz oynamadın':g.label+' '+g.show(b)}</small></a>`;
  }).join('')}</div></section>`).join('');
 }
 function art(id){
  if(lig.views[id])return lig.art(id);
  if(id==='draft')return draft.base.toSorted((a,b)=>b.ovr-a.ovr).slice(0,3).map(c=>`<i style="--team:${colour(c.team)}">${portrait(c.pilot,'o-face')}</i>`).join('');
  if(id==='gunun')return '<b>?</b>';
  if(id==='isik')return '<i class="lamp"></i>'.repeat(5);
  if(id==='pit')return '<i class="wheel"></i>'.repeat(4);
  if(id==='pist')return `<img class="o-track" src="assets/circuits/${trackIDs[2]}.svg" alt="">`;
  if(id==='trafik')return currentTeams.slice(0,3).map(t=>`<img src="${esc(t.car)}" alt="">`).join('');
  if(id==='fren')return '<b>150</b><b>100</b><b>50</b>';
  if(id==='direksiyon')return wheelKeys.map(k=>`<i style="--key:${k[1]}"></i>`).join('');
  return '<b>▲</b><b>▼</b>';
 }
 const frame=(id,body)=>{const g=games.find(x=>x.id===id);return `<a class="back" href="#oyunlar">Tüm oyunlar</a>${heading(g.name,g.text,'MİNİ OYUNLAR')}<div class="o-game is-${id}">${body}</div><section class="o-board" aria-label="Lig sıralaması"></section>`;};

 /* ---- FPL Draft ---- */
 let run=null;
 const newRun=()=>({phase:'pick',squad:Array(5).fill(null),car:null,tactic:null,open:null,offer:null,round:0,rivals:draft.rivals(),tracks:draft.circuits(),wins:0});
 function cardView(c,role,marked,bare){
  const metal=c.event?'etap':c.secret?'bronze':c.ovr>=75?'gold':c.ovr>=65?'silver':'bronze',key=marked||(role==null?[]:Object.keys(roles[role][2]).map(Number));
  const html=`<div class="ovr-card ${metal}" style="--team:${colour(c.team)}"><div class="ovr-inlay"><div class="ovr-photo"><div><span class="d-ovr"><b>${shown(c,c.ovr)}</b><small>OVR</small></span>${teamLogo(ui.currentTeam(c.team))}</div>${c.pilot.raceNumber==null?'':`<em>#${c.pilot.raceNumber}</em>`}${c.art?`<img class="ovr-face" src="${c.art}" alt="">`:portrait(c.pilot,'ovr-face')+(c.sub||c.event?'':photoNote(c.pilot))}</div>
   <div class="ovr-name"><strong>${esc(name(c.pilot))}</strong><small>${c.sub?esc(c.sub):c.event?esc(c.event.name)+' etap kartı':esc(c.team)}</small></div>
   <div class="ovr-attributes">${c.attributes.map((v,i)=>`<span class="d-metric${key.includes(i)?' is-key':''}"><b>${shown(c,v)}</b><small>${(c.labels||attributes)[i]}</small></span>`).join('')}</div><div class="ovr-series">${c.foot||''}</div></div></div>`;
  // İkonlar her oyunda siyah beyaz görünür. Paket aç kendi çerçevesini ekler.
  return c.sub&&!bare?`<div class="pk-r is-${c.secret?'gizli':'ikon'}">${html}</div>`:html;
 }
 const dots=n=>`<span class="d-chem" aria-label="Uyum ${n} / 3">${[1,2,3].map(i=>`<i class="${i<=n?'on':''}"></i>`).join('')}</span>`;
 function slotView(i){
  const c=run.squad[i],[title,text]=roles[i];
  return `<button type="button" class="d-slot${c?' is-full':''}" data-slot="${i}" ${c||run.phase!=='pick'?'disabled':''} style="--team:${c?colour(c.team):'transparent'}"><small>${title}</small>${c?`${portrait(c.pilot,'o-face')}<strong>${esc(name(c.pilot))}</strong><span><b>${shown(c,Math.round(draft.power(c,i)))}</b>${dots(draft.chemistry(run.squad,run.car,i))}</span>`:`<b class="d-plus" aria-hidden="true">+</b><strong>${text}</strong>`}</button>`;
 }
 function pitch(){
  const t=tactics.find(x=>x.id===run.tactic);
  return `<div class="d-pitch">${roles.map((_,i)=>slotView(i)).join('')}
   <button type="button" class="d-slot is-wide${run.car?' is-full':''}" data-slot="car" ${run.car||run.phase!=='pick'?'disabled':''} style="--team:${run.car?colour(run.car.team):'transparent'}"><small>Araç</small>${run.car?`<img src="${esc(run.car.car.car)}" alt=""><strong>${esc(run.car.team)} · ${run.car.power}</strong>`:'<b class="d-plus" aria-hidden="true">+</b><strong>Gücün beşte biri</strong>'}</button>
   <button type="button" class="d-slot is-wide${t?' is-full':''}" data-slot="tactic" ${t||run.phase!=='pick'?'disabled':''}><small>Taktik</small>${t?`<strong>${t.name}</strong><em>${t.text}</em>`:'<b class="d-plus" aria-hidden="true">+</b><strong>Küçük bir avantaj</strong>'}</button></div>`;
 }
 const ready=()=>run.squad.every(Boolean)&&run.car&&run.tactic;
 function offerView(){
  if(run.open==null)return '';
  const kind=typeof run.open==='number'?'pilot':run.open;
  const head=kind==='pilot'?roles[run.open][0]+' pilotunu seç':kind==='car'?'Aracını seç':'Taktiğini seç';
  return `<div class="d-offer" role="group" aria-label="${head}"><h2>${head}</h2>${kind==='pilot'?`<p class="note">Bu görevde ${Object.keys(roles[run.open][2]).map(i=>attributes[i]).join(' ve ')} önemli.</p>`:''}<div class="d-cards is-${kind}">${run.offer.map((o,i)=>kind==='pilot'?`<button type="button" data-take="${i}" aria-label="${esc(name(o.pilot))} · bu görevde ${shown(o,Math.round(draft.power(o,run.open)))}">${cardView(o,run.open)}<span>Görev gücü <b>${shown(o,Math.round(draft.power(o,run.open)))}</b></span></button>`:kind==='car'?`<button type="button" class="d-car" data-take="${i}" style="--team:${colour(o.team)}"><img src="${esc(o.car.car)}" alt=""><strong>${esc(o.team)}</strong><span>Güç <b>${o.power}</b> · ${run.squad.filter(c=>c?.team===o.team).length} pilotunla uyumlu</span></button>`:`<button type="button" class="d-tactic" data-take="${i}"><strong>${o.name}</strong><span>${o.text}</span></button>`).join('')}</div></div>`;
 }
 function draftView(){
  run??=newRun();
  if(run.phase==='race')return raceView();
  if(run.phase==='end')return endView();
  const full=ready();
  return `${offerView()}${run.open==null?`<div class="d-top"><div><h2>${full?'Ekibin hazır':'Ekibini kur'}</h2><p>${full?`Güç <b>${draft.rating(run.squad,run.car)}</b> · Uyum <b>%${draft.unity(run.squad,run.car)}</b>`:'Boş bir yere dokun, çıkan kartlardan birini al. Seçtiğin kart geri verilmez.'}</p></div>${full?'<button type="button" class="cta" data-act="start">Elemelere başla</button>':''}</div>`:''}${pitch()}
   ${run.open==null?`<p class="note">Uyum, pilot başına en fazla 3: takım arkadaşı ekipte, aracı kendi takımının, görevi en iyi iki özelliğinden biri. Kırmızı kartlar pilotun o etaptaki gerçek performansıdır.</p>${bestLine('draft')}`:''}`;
 }
 function raceView(){
  const r=run.race,rival=run.rivals[run.round],track=run.tracks[run.round],gap=r.gap;
  const event=newSeason.races.find(e=>e.id===track[1]);
  const pos=Math.max(-1,Math.min(1,gap/9));
  return `<div class="d-race"><header><div><small>${stages[run.round]}</small><h2>${raceFlag(event)}${esc(track[0])}</h2><p>${track[3]}</p></div><div class="d-versus"><span>Senin ekibin</span><b>${r.done?(gap>=0?'Kazandın':'Kaybettin'):r.step?signed(gap)+' sn':'Işıklar yanıyor'}</b><span>${esc(rival.team)}</span></div></header>
   <div class="d-road" style="--me:${50+pos*34}%;--you:${50-pos*34}%"><img class="is-me" src="${esc(run.car.car.car)}" alt="Senin aracın"><img src="${esc(rival.car.car.car)}" alt="${esc(rival.team)}"></div>
   <ol class="d-log">${r.log.map(l=>`<li><small>${l.title}</small><span>${l.html}</span><b class="${l.gap>=0?'gain':'loss'}">${signed(l.gap)} sn</b></li>`).join('')}</ol>
   ${r.ask==='pit'?`<div class="d-ask"><h3>Pit stratejin?</h3><div><button type="button" data-pit="erken"><b>Erken gir</b><span>Tutarsa büyük kazanç, tutmazsa trafik</span></button><button type="button" data-pit="normal"><b>Plana uy</b><span>Risk yok, kazanç yok</span></button><button type="button" data-pit="uzun"><b>Uzat</b><span>${esc(name(run.squad[3].pilot))} · Lastik ${shown(run.squad[3],run.squad[3].attributes[3])}</span></button></div></div>`:''}
   ${r.ask==='son'?`<div class="d-ask"><h3>Son turlar. ${gap>=0?'Öndesin':'Geridesin'}.</h3><div><button type="button" data-end="atak"><b>Saldır</b><span>${esc(name(run.squad[4].pilot))} · Yarış ${shown(run.squad[4],run.squad[4].attributes[1])}, Disiplin ${shown(run.squad[4],run.squad[4].attributes[5])}</span></button><button type="button" data-end="koru"><b>Tempoyu koru</b><span>Güvenli sürüş</span></button></div></div>`:''}
   ${r.done?`<button type="button" class="cta" data-act="${gap>=0?'next':'over'}">${gap>=0?(run.round===3?'Kupayı kaldır':'Sonraki tur'):'Sonucu gör'}</button>`:''}</div>`;
 }
 function endView(){
  const won=run.wins===4,power=draft.rating(run.squad,run.car);
  return `<div class="d-end${won?' is-won':''}"><h2>${won?'Şampiyon sensin!':run.wins?stages[run.wins]+' turunda elendin':'İlk turda elendin'}</h2><p>${run.wins} galibiyet · Güç ${power} · Uyum %${draft.unity(run.squad,run.car)}${fresh&&run.wins?' · Yeni rekor!':''}</p><button type="button" class="cta" data-act="again">Yeni draft</button></div>${pitch()}${bestLine('draft')}`;
 }
 function step(){
  const r=run.race,duel={...run,rival:run.rivals[run.round],track:run.tracks[run.round]};
  if(r.step===3&&!r.pitted){r.ask='pit';return paint();}
  if(r.step===5){
   if(!r.closed){r.ask='son';return paint();}
   r.done=true;
   if(r.gap>=0)run.wins++;
   return paint('.d-race .cta');
  }
  const role=r.step,gap=draft.stage(duel,role);
  r.gap+=gap;r.log.push({title:roles[role][0],gap,html:esc(name(run.squad[role].pilot))+' <i>'+esc(name(duel.rival.squad[role].pilot))+'</i>'});
  r.step++;paint();
  later(step,reduced()?200:1050);
 }
 const startRace=()=>{run.phase='race';run.race={gap:0,step:0,log:[]};paint();later(step,reduced()?200:1100);};
 function draftClick(b){
  const d=b.dataset;
  if(d.slot!=null){run.open=/^\d$/.test(d.slot)?+d.slot:d.slot;run.offer=run.open==='car'?draft.carOptions():run.open==='tactic'?draft.tacticOptions():draft.options(run.squad);paint('.d-offer button');root.querySelector('.d-offer')?.scrollIntoView({block:'nearest'});return;}
  if(d.take!=null){
   const o=run.offer[+d.take];
   if(run.open==='car')run.car=o;else if(run.open==='tactic')run.tactic=o.id;else run.squad[run.open]=o;
   run.open=run.offer=null;return paint(ready()?'[data-act=start]':'.d-slot:enabled');
  }
  if(d.pit||d.end){
   const r=run.race,result=d.pit?draft.pit(run,d.pit):draft.finish(run,d.end);
   r.ask=null;r.gap+=result.gap;r.log.push({title:d.pit?'Pit':'Karar',gap:result.gap,html:result.text});
   if(d.pit)r.pitted=true;else r.closed=true;
   paint();later(step,reduced()?200:1000);return;
  }
  if(d.act==='start')startRace();
  if(d.act==='next'){if(run.round===3)return finishRun();run.round++;startRace();}
  if(d.act==='over')finishRun();
  if(d.act==='again'){run=newRun();paint('.d-slot');}
 }
 function finishRun(){run.phase='end';if(run.wins)lig.earn('draft');record('draft',run.wins*1000+draft.rating(run.squad,run.car),'Uyum %'+draft.unity(run.squad,run.car));paint('[data-act=again]');}

 /* ---- Günün pilotu ---- */
 const wins=(p,limit)=>newSeason.races.filter(e=>e.completed).flatMap(e=>e.results).filter(r=>r.session==='Yarış'&&r.pilotId===p.id&&(r.status==='FIN'||r.classified)&&r.position<=limit).length;
 const bestFinish=p=>Math.min(99,...newSeason.races.flatMap(e=>e.results).filter(r=>r.session==='Yarış'&&r.pilotId===p.id&&(r.status==='FIN'||r.classified)).map(r=>r.position));
 const points=p=>ui.standings('pilotlar').find(r=>r.id===p.id)?.points??0;
 const clues=[['Numara',p=>p.raceNumber,v=>'#'+v],['Puan',points,v=>v],['Reyting',p=>ratings.get(p.id)?.current??65,v=>v],['En iyi yarış',bestFinish,v=>v===99?'Yok':'P'+v]];
 function secret(){
  const n=dayNumber(),size=pilots.length,list=[...pilots].sort((a,b)=>a.id<b.id?-1:1);
  return shuffle(list,seeded(Math.floor(n/size)+71))[n%size];
 }
 // Kadro gün içinde değişirse aranan pilot da değişir, o zaman oyun baştan başlar. Kazanılan seri ve paket kalır.
 function daily(){const s=json(dayKey),goal=secret().id,same=s.goal?s.goal===goal:s.guesses?.every(id=>pilots.some(p=>p.id===id))&&!(s.over&&s.last===dayNumber()&&s.guesses.at(-1)!==goal);return s.day===today()&&same?{...s,goal}:{...s,day:today(),goal,guesses:[],over:false};}
 function compare(p,goal){return [p.team===goal.team?'eq':'no',...clues.map(([label,get])=>{const a=get(p),b=get(goal);return a===b?'eq':(label==='En iyi yarış'?a>b:a<b)?'up':'down';})];}
 function dailyView(){
  const s=daily(),goal=secret(),won=s.guesses.at(-1)===goal.id,left=pilots.filter(p=>!s.guesses.includes(p.id)).sort((a,b)=>name(a).localeCompare(name(b),'tr'));
  return `<div class="g-day">${s.over?`<div class="g-goal" style="--team:${colour(goal.team)}">${portrait(goal,'o-face')}<div><h2>${esc(name(goal))}</h2><p>${won?s.guesses.length+'. tahminde buldun. Seri: '+s.streak+' gün.':'Bugün bulamadın, seri sıfırlandı.'} Yeni pilot gece yarısı gelir.</p><button type="button" class="cta" data-act="share">Sonucu kopyala</button> <a class="f-link" href="#pilot/${goal.id}">Pilot profili</a></div></div>`:`<label>Tahminin <select data-guess><option value="">${5-s.guesses.length} hakkın var, pilot seç</option>${left.map(p=>`<option value="${p.id}">${esc(name(p))}</option>`).join('')}</select></label>`}
   ${s.guesses.length?`<div class="table-wrap"><table class="g-table"><thead><tr><th>Pilot</th><th>Takım</th>${clues.map(c=>'<th>'+c[0]+'</th>').join('')}</tr></thead><tbody>${s.guesses.map(id=>{const p=pilots.find(x=>x.id===id),marks=compare(p,goal);
    return `<tr><td><div class="g-who">${portrait(p,'b-face')}<strong>${esc(name(p))}</strong></div></td><td data-mark="${marks[0]}">${esc(p.team)}</td>${clues.map(([,get,show],i)=>`<td data-mark="${marks[i+1]}">${show(get(p))}${marks[i+1]==='up'?'<i aria-label="daha iyi veya yüksek">▲</i>':marks[i+1]==='down'?'<i aria-label="daha düşük">▼</i>':''}</td>`).join('')}</tr>`;}).join('')}</tbody></table></div><p class="note">Yeşil tuttu demek. ▲ aranan pilotun değeri daha yüksek, ▼ daha düşük. En iyi yarışta ▲ daha iyi bir sonuç anlamına gelir.</p>`:''}${bestLine('gunun')}</div>`;
 }
 function guess(id){
  const s=daily(),goal=secret();
  if(s.over||!id||s.guesses.includes(id))return;
  s.guesses.push(id);
  const won=id===goal.id;
  if(won||s.guesses.length===5){
   s.over=true;s.streak=won?s.last===dayNumber()?s.streak:(s.last===dayNumber()-1?(s.streak||0):0)+1:0;
   if(won){s.last=dayNumber();lig.earn('gunun');record('gunun',s.streak);}
  }
  save(dayKey,JSON.stringify(s));paint(s.over?'[data-act=share]':'[data-guess]');
 }
 async function shareDay(b){
  const s=daily(),goal=secret(),icon={eq:'🟩',no:'🟥',up:'🔼',down:'🔽'};
  const text='FPL Günün pilotu · '+(s.guesses.at(-1)===goal.id?s.guesses.length:'X')+'/5\n'+s.guesses.map(id=>compare(pilots.find(p=>p.id===id),goal).map(m=>icon[m]).join('')).join('\n')+'\n'+location.origin+location.pathname+'#oyunlar/gunun';
  try{await navigator.clipboard.writeText(text);b.textContent='Kopyalandı';}catch{b.textContent='Tarayıcı izin vermedi';}
 }

 // Süre, değişikliğin ekrana geldiği kareden başlar. 0,1 saniyenin altı tepki değil tahmindir, erken sayılır.
 const reflex=100;
 function clock(target){target.at=performance.now();requestAnimationFrame(t=>{if(t-target.at>0&&t-target.at<50)target.at=t;});}
 /* ---- Işıklar söndü ---- */
 let light;
 function lightView(){
  light??={runs:[],state:'idle',on:0};
  const l=light,avg=l.runs.length===3?Math.round(l.runs.reduce((a,b)=>a+b.ms,0)/3):null;
  const text={idle:avg?`Ortalaman ${ms(avg)}${fresh?' · Yeni rekor!':''}`:l.runs.length?(l.runs.at(-1).early?'Erken çıkış! 1 saniye yazıldı.':ms(l.runs.at(-1).ms)):'Hazır olunca dokun',on:'Işıkların sönmesini bekle…',go:'BAS!'}[l.state];
  const action=l.state==='idle'?avg?'Baştan başla':l.runs.length?'Sıradaki start':'Başla':'';
  return `<button type="button" class="l-pad is-${l.state}" data-light><span class="l-gantry" aria-hidden="true">${[1,2,3,4,5].map(i=>`<i class="${l.state==='on'&&i<=l.on?'lit':''}"></i>`).join('')}</span><strong role="status">${text}</strong><span>${action}</span></button>
   <ol class="l-runs">${[0,1,2].map(i=>`<li><small>${i+1}. start</small><b>${l.runs[i]?l.runs[i].early?'Erken':ms(l.runs[i].ms):'—'}</b></li>`).join('')}</ol><p class="note">Ekrana dokun, fareyle tıkla veya boşluk tuşuna bas.</p>${bestLine('isik')}`;
 }
 function lightPress(){
  const l=light;
  if(l.state==='idle'){
   if(l.runs.length===3){l.runs=[];fresh=false;}
   l.state='on';l.on=0;paint();
   for(let i=1;i<=5;i++)later(()=>{l.on=i;root.querySelectorAll('.l-gantry i').forEach((el,n)=>el.classList.toggle('lit',n<i));},i*800);
   later(()=>{
    root.querySelectorAll('.l-gantry i').forEach(el=>el.classList.remove('lit'));
    l.state='go';
    const pad=root.querySelector('.l-pad');pad.classList.replace('is-on','is-go');pad.querySelector('strong').textContent='BAS!';
    clock(l);
   },4000+500+Math.random()*2600);
   return;
  }
  const passed=l.state==='go'?Math.round(performance.now()-l.at):0,early=passed<reflex,time=early?1000:passed;
  stopTimers();
  l.runs.push({ms:Math.min(time,1000),early});l.state='idle';l.at=0;
  if(l.runs.length===3&&l.runs.some(r=>!r.early))record('isik',Math.round(l.runs.reduce((a,b)=>a+b.ms,0)/3));
  paint('.l-pad');
 }

 /* ---- Pit ekibi ---- */
 let box;
 const corners=['Sol ön','Sağ ön','Sol arka','Sağ arka'];
 function pitView(){
  box??={state:'idle',wheels:[],release:null};
  const b=box,sum=b.wheels.reduce((a,w)=>a+w.time,0)+(b.release?.time??0);
  const head=b.state==='idle'?(b.release?ms(Math.round(sum))+(fresh?' · Yeni rekor!':''):'Araç geliyor'):b.state==='wheel'?corners[b.wheels.length]+' lastiği':b.go?'BIRAK!':'Yeşil ışığı bekle…';
  return `<div class="p-box is-${b.state}${b.go?' is-green':''}"><h2 role="status">${head}</h2>
   <ol class="p-wheels">${corners.map((c,i)=>`<li class="${b.state==='wheel'&&i===b.wheels.length?'is-now':''}"><small>${c}</small><b>${b.wheels[i]?ms(b.wheels[i].time):'—'}</b></li>`).join('')}<li class="${b.state==='release'?'is-now':''}"><small>Çıkış</small><b>${b.release?ms(b.release.time):'—'}</b></li></ol>
   <div class="p-bar" aria-hidden="true"><u></u><i></i></div>
   <button type="button" class="cta" data-pitstop>${b.state==='idle'?b.release?'Yeniden dene':'Başla':b.state==='wheel'?'Sık!':'Bırak!'}</button></div>
   <p class="note">Çizgi yeşil alanın ortasındayken bas, ne kadar uzaksan o lastik o kadar uzun sürer. Son adımda ışık yeşile dönünce bırak. Erken bırakırsan 5 saniye güvensiz çıkış cezası var.</p>${bestLine('pit')}`;
 }
 function sweep(){
  // Her lastikte gösterge biraz daha hızlı gider, yeşil alan yer değiştirir.
  const b=box,speed=.62+b.wheels.length*.17,from=performance.now();
  b.target=.25+Math.random()*.5;b.place=()=>{const x=((performance.now()-from)/1000*speed)%2;return x>1?2-x:x;};
  const bar=root.querySelector('.p-bar');bar.style.setProperty('--target',b.target*100+'%');
  let frameId;const draw=()=>{bar.style.setProperty('--x',b.place()*100+'%');frameId=requestAnimationFrame(draw);};
  draw();cleanup.push(()=>cancelAnimationFrame(frameId));
 }
 function pitPress(){
  const b=box;
  if(b.state==='idle'){fresh=false;box={state:'wheel',wheels:[],release:null};paint('[data-pitstop]');return sweep();}
  if(b.state==='wheel'){
   const miss=Math.abs(b.place()-b.target);
   stopTimers();b.wheels.push({time:Math.round(330+miss*1900)});
   if(b.wheels.length<4){paint('[data-pitstop]');return sweep();}
   b.state='release';b.go=false;paint('[data-pitstop]');
   later(()=>{b.go=true;root.querySelector('.p-box').classList.add('is-green');root.querySelector('.p-box h2').textContent='BIRAK!';clock(b);},700+Math.random()*1700);
   return;
  }
  const passed=b.go?Math.round(performance.now()-b.at):0;
  b.release={time:passed<reflex?5000:passed};
  stopTimers();b.state='idle';b.go=false;
  record('pit',b.wheels.reduce((a,w)=>a+w.time,0)+b.release.time);paint('[data-pitstop]');
 }
 function stopTimers(){stop();attach();}

 /* ---- Hangi pist? ---- */
 let quiz;
 const circuits=newSeason.races.map((e,i)=>({e,file:trackIDs[i]}));
 const newQuiz=()=>({n:0,score:0,right:0,list:shuffle(circuits).slice(0,10),answer:null,state:'idle'});
 function quizView(){
  quiz??=newQuiz();
  const q=quiz;
  if(q.state==='idle')return `<div class="q-start"><p>${q.n?`<b>${q.score} puan</b>, 10 pistin ${q.right} tanesini bildin.${fresh?' Yeni rekor!':''}`:'Doğru cevap 100 puan, ne kadar hızlıysan 50 puana kadar ek.'}</p><button type="button" class="cta" data-act="quiz">${q.n?'Tekrar oyna':'Başla'}</button></div>${bestLine('pist')}`;
  const item=q.list[q.n];
  return `<div class="q-play"><div class="q-head"><span>${q.n+1} / 10</span><b>${q.score}</b></div><div class="q-time"><i></i></div><img class="o-track" src="assets/circuits/${item.file}.svg" alt="Pist çizimi"><div class="q-options">${q.options.map((o,i)=>`<button type="button" data-option="${i}" ${q.answer!=null?'disabled':''} class="${q.answer!=null?(o===item?'is-right':i===q.answer?'is-wrong':''):''}">${q.answer!=null?raceFlag(o.e):''}${esc(o.e.name)}</button>`).join('')}</div></div>`;
 }
 function ask(){
  const q=quiz,item=q.list[q.n];
  q.state='play';q.answer=null;q.options=shuffle([item,...shuffle(circuits.filter(c=>c!==item)).slice(0,3)]);q.from=performance.now();
  paint('[data-option]');later(()=>answer(-1),10000);
 }
 function answer(i){
  const q=quiz,item=q.list[q.n];
  if(q.answer!=null)return;
  stopTimers();q.answer=i;
  if(q.options[i]===item){q.right++;q.score+=100+Math.round(50*Math.max(0,1-(performance.now()-q.from)/10000));}
  paint();
  later(()=>{q.n++;if(q.n===10){q.state='idle';if(q.score)record('pist',q.score);paint('[data-act=quiz]');}else ask();},1100);
 }

 /* ---- Kim daha iyi? ---- */
 let duel;
 const overtakes=p=>rounds.reduce((s,e)=>s+(passStats(e,p.id)?.count??0),0);
 const speed=p=>Math.max(0,...rounds.flatMap(e=>forms.get(e.id)).filter(r=>r.d.pilotId===p.id).map(r=>r.d.topSpeedKph||0));
 const skill=i=>p=>ratings.get(p.id)?.attributes[i]??0;
 const facts=[['Bu sezon kimin puanı daha fazla?',points,v=>v+' puan'],['Kimin genel reytingi daha yüksek?',p=>ratings.get(p.id)?.current??0,v=>v+' OVR'],['Pistte kim daha çok geçiş yaptı?',overtakes,v=>v+' geçiş'],
  ['Kimin sıralama reytingi daha yüksek?',skill(4),v=>v],['Kimin start reytingi daha yüksek?',skill(6),v=>v],['Kimin lastik reytingi daha yüksek?',skill(3),v=>v],
  ['Düzlükte kim daha yüksek hıza çıktı?',speed,v=>v+' km/sa'],['Fantasy’de kim daha pahalı?',p=>priceAt(p.id,currentRound()?.event.round??24),money],['Kim daha çok podyuma çıktı?',p=>wins(p,3),v=>v+' podyum']];
 function nextDuel(){
  for(;;){
   const f=facts[Math.floor(Math.random()*facts.length)],pair=shuffle(pilots).slice(0,2),v=pair.map(f[1]);
   if(v[0]!==v[1]&&!v.includes(0))return {f,pair,v,choice:null};
  }
 }
 function duelView(){
  duel??={streak:0,over:false,...nextDuel()};
  const d=duel;
  return `<div class="k-head"><h2>${d.f[0]}</h2><b>${d.streak} doğru</b></div><div class="k-pair">${d.pair.map((p,i)=>`<button type="button" data-side="${i}" ${d.choice!=null?'disabled':''} class="${d.choice!=null?(d.v[i]>d.v[1-i]?'is-right':d.choice===i?'is-wrong':''):''}" style="--team:${colour(p.team)}">${portrait(p,'o-face')}<strong>${esc(name(p))}</strong><span>${d.choice!=null?d.f[2](d.v[i]):esc(p.team)}</span></button>`).join('')}</div>
   ${d.over?`<div class="k-over"><p>Seri bitti: <b>${d.streak} doğru</b>${fresh?' · Yeni rekor!':''}</p><button type="button" class="cta" data-act="duel">Yeniden başla</button></div>`:''}${bestLine('kim')}`;
 }
 function choose(i){
  const d=duel;
  if(d.choice!=null)return;
  d.choice=i;
  if(d.v[i]>d.v[1-i]){d.streak++;paint();later(()=>{Object.assign(d,nextDuel());paint('.k-pair button');},1200);}
  else{d.over=true;fresh=false;if(d.streak)record('kim',d.streak);paint('[data-act=duel]');}
 }

 /* ---- Trafik ---- */
 // Süreler saniye, konumlar yol genişliğinin oranı. Her dalgada en az bir şerit boştur.
 let drive;
 const ownCar=()=>{const id=cloud.user()?.pilot||myPilot(),team=pilots.find(p=>p.id===id)?.team;return ui.currentTeam(team)?.car||currentTeams[0].car;};
 function driveView(){
  drive??={state:'idle',passed:0};
  const g=drive;
  return `<div class="r-head"><h2 role="status">${g.state==='over'?`${g.passed} araç geçtin${fresh?' · Yeni rekor!':''}`:g.state==='run'?'Boş şeridi bul':'Trafik önünde'}</h2><b data-passed>${g.passed}</b></div>
   <div class="r-road is-${g.state}"><img class="r-me" src="${esc(ownCar())}" alt="Senin aracın">${g.state==='run'?'':`<button type="button" class="cta" data-act="drive">${g.state==='over'?'Tekrar dene':'Başla'}</button>`}</div>
   <div class="r-keys"><button type="button" data-lane="-1" aria-label="Yukarı şerit">▲</button><button type="button" data-lane="1" aria-label="Aşağı şerit">▼</button></div>
   <p class="note">Yukarı ve aşağı ok tuşlarını veya düğmeleri kullan. Yolun üst ya da alt yarısına dokunmak da olur.</p>${bestLine('trafik')}`;
 }
 function startDrive(){
  stopTimers();fresh=false;
  drive={state:'run',passed:0,lane:1,cars:[],wait:.5,time:0};
  paint();
  const g=drive,road=root.querySelector('.r-road'),me=road.querySelector('.r-me'),count=root.querySelector('[data-passed]');
  const cars=currentTeams.map(t=>t.car);
  let last=performance.now(),id;
  g.move=d=>{g.lane=Math.max(0,Math.min(2,g.lane+d));me.style.setProperty('--lane',g.lane);};
  const tick=now=>{
   // Sekme arkada kalırsa oyun durur, dönünce kaldığı yerden sürer.
   const dt=Math.min(.05,(now-last)/1000);last=now;g.time+=dt;
   const speed=.7+Math.min(.8,g.time*.013),size=me.offsetWidth/road.clientWidth,front=.04+size;
   g.wait-=dt;
   if(g.wait<=0){
    const lanes=shuffle([0,1,2]).slice(0,Math.random()<Math.min(.75,.25+g.time*.012)?2:1);
    for(const lane of lanes){
     const el=document.createElement('img');
     el.src=cars[Math.floor(Math.random()*cars.length)];el.alt='';el.style.setProperty('--lane',lane);
     road.append(el);g.cars.push({el,lane,x:1.02});
    }
    g.wait=(size+.3)/speed+Math.max(.1,.35-g.time*.006);
   }
   for(const c of g.cars){
    c.x-=speed*dt;c.el.style.left=c.x*100+'%';
    // Burun buruna küçük temaslar affedilir.
    if(c.lane===g.lane&&c.x<front-size*.12&&c.x+size>.04+size*.12){
     g.state='over';road.classList.add('is-hit');stopTimers();
     if(g.passed)record('trafik',g.passed);
     later(()=>paint('[data-act=drive]'),reduced()?100:650);
     return;
    }
    if(!c.done&&c.x+size<.04){c.done=true;g.passed++;count.textContent=g.passed;}
   }
   g.cars=g.cars.filter(c=>{if(c.x+size>-.05)return true;c.el.remove();return false;});
   id=requestAnimationFrame(tick);
  };
  id=requestAnimationFrame(t=>{last=t;tick(t);});
  cleanup.push(()=>cancelAnimationFrame(id));
 }

 /* ---- Geç fren ---- */
 // Viraj, yaklaşma hızı (km/sa), fren mesafesi (m). Yol 300 metre önceden başlar.
 let brake;
 const bends=[['Bahreyn · 1. viraj',300,100],['Kanada · Son şikan',315,110],['Bakü · 1. viraj',330,125],['Monza · 1. şikan',345,140],['Las Vegas · 14. viraj',340,90]];
 const roadEnd=.86,placeOf=m=>(300-m)/300*roadEnd*100;
 const brakeTotal=b=>b.runs.reduce((s,r)=>s+r.points,0);
 function brakeView(){
  brake??={state:'idle',runs:[]};
  const b=brake,n=Math.min(b.runs.length-(b.state==='shown'?1:0),4),over=b.state==='idle'&&b.runs.length===5,[name,kph,need]=bends[over?4:n],last=b.runs.at(-1);
  const text=over?`${brakeTotal(b)} puan${fresh?' · Yeni rekor!':''}`:b.state==='shown'?last.gap<0?'Pistten çıktın!':last.gap<2?'Kusursuz fren!':'Viraja '+Math.round(last.gap)+' metre kala durdun':name;
  return `<div class="b-box is-${b.state}"><h2 role="status">${text}</h2><p>${over?'Beş virajın toplamı, en fazla 500.':`${kph} km/sa · Fren mesafen <b>${need} metre</b>`}</p>
   <div class="b-road" aria-hidden="true">${[150,100,50].map(m=>`<span style="left:${placeOf(m)}%">${m}</span>`).join('')}<u style="left:${roadEnd*100}%"></u><img src="${esc(ownCar())}" alt="" style="left:${b.state==='shown'||over?placeOf(last.gap):b.state==='run'?0:15}%"></div>
   <button type="button" class="cta" data-brake>${b.state==='idle'?over?'Yeniden dene':b.runs.length?'Sıradaki viraj':'Başla':b.state==='shown'?b.runs.length===5?'Toplamı gör':'Sıradaki viraj':'FREN!'}</button></div>
   <ol class="l-runs b-runs">${bends.map((x,i)=>`<li><small>${esc(x[0].split(' · ')[0])}</small><b>${b.runs[i]?b.runs[i].points:'—'}</b></li>`).join('')}</ol>
   <p class="note">Araç, fren mesafesi kadar yol alıp durur. Tabelalar viraja kaç metre kaldığını gösterir. Çizgiyi geçersen o viraj sıfır puan. Boşluk tuşu da çalışır.</p>${bestLine('fren')}`;
 }
 function brakePress(){
  const b=brake;
  if(b.state==='slow')return;
  if(b.state==='shown'&&b.runs.length===5){b.state='idle';return paint('[data-brake]');}
  if(b.state!=='run'){
   if(b.runs.length===5){b.runs=[];fresh=false;}
   b.state='run';paint('[data-brake]');
   const [,kph,need]=bends[b.runs.length],speed=kph/3.6,car=root.querySelector('.b-road img'),from=performance.now()+500;
   let id;b.at=()=>300-speed*Math.max(0,performance.now()-from)/1000;
   const draw=()=>{const m=b.at();car.style.left=placeOf(m)+'%';if(m<-30)return finishBrake(-30);id=requestAnimationFrame(draw);};
   id=requestAnimationFrame(draw);cleanup.push(()=>cancelAnimationFrame(id));b.need=need;b.speed=speed;
   return;
  }
  const from=b.at();
  if(from>=300)return;
  stopTimers();b.state='slow';
  // Sabit yavaşlama: v²=2·a·yol, süre=2·yol/v.
  const car=root.querySelector('.b-road img'),time=2*b.need/b.speed,start=performance.now(),gap=from-b.need;
  let id;const slow=()=>{const t=Math.min(1,(performance.now()-start)/1000/time);car.style.left=placeOf(from-b.need*(2*t-t*t))+'%';if(t<1)id=requestAnimationFrame(slow);else finishBrake(gap);};
  slow();cleanup.push(()=>cancelAnimationFrame(id));
 }
 function finishBrake(gap){
  const b=brake;
  stopTimers();
  b.runs.push({gap:Math.max(-30,gap),points:gap<0?0:Math.max(5,Math.round(100-1.8*Math.max(0,gap-1)))});b.state='shown';
  if(b.runs.length===5&&brakeTotal(b))record('fren',brakeTotal(b));
  paint('[data-brake]');
 }

 /* ---- Direksiyon ---- */
 let radio;
 const wheelKeys=[['Radyo','#2f8fe8'],['DRS','#19a463'],['Pit','#e8372c'],['Su','#e6e9f0'],['Fren','#f4c430'],['Gaz','#a259e6']];
 function radioView(){
  radio??={state:'idle',list:[],step:0,done:0};
  const r=radio;
  const text={idle:'Mühendis hatta',show:'Dinle…',input:'Şimdi sen',over:`${r.done} tur${fresh?' · Yeni rekor!':''}`}[r.state];
  return `<div class="w-box"><div class="r-head"><h2 role="status">${text}</h2><b>${r.state==='idle'?'':r.list.length+'. dizi'}</b></div>
   <div class="w-wheel">${wheelKeys.map(([n,c],i)=>`<button type="button" data-key="${i}" style="--key:${c}" ${r.state==='input'?'':'disabled'}><i></i>${n}</button>`).join('')}<p>${['idle','over'].includes(r.state)?`<button type="button" class="cta" data-act="radio">${r.state==='over'?'Tekrar dene':'Başla'}</button>`:`<b>${r.state==='input'?r.step+' / '+r.list.length:'···'}</b>`}</p></div></div>
   <p class="note">Her turda diziye bir düğme eklenir ve tempo artar. Klavyede 1’den 6’ya kadar tuşlar da çalışır.</p>${r.state==='over'?`<p class="note">Doğru sıra: ${r.list.map(i=>wheelKeys[i][0]).join(', ')}</p>`:''}${bestLine('direksiyon')}`;
 }
 const flash=(i,t)=>{const el=root.querySelector(`[data-key="${i}"]`);el?.classList.add('is-lit');later(()=>el?.classList.remove('is-lit'),t);};
 function nextRadio(){
  const r=radio;
  r.list.push(Math.floor(Math.random()*wheelKeys.length));r.state='show';r.step=0;paint();
  const beat=Math.max(300,680-r.list.length*32);
  r.list.forEach((k,i)=>later(()=>flash(k,beat*.62),550+i*beat));
  later(()=>{r.state='input';paint('[data-key="0"]');},550+r.list.length*beat);
 }
 function radioPress(i){
  const r=radio;
  if(r.state!=='input'||!wheelKeys[i])return;
  if(r.list[r.step]!==i){r.state='over';if(r.done)record('direksiyon',r.done);return paint('[data-act=radio]');}
  r.step++;flash(i,170);
  root.querySelector('.w-wheel p b').textContent=r.step+' / '+r.list.length;
  if(r.step===r.list.length){r.done++;r.state='show';root.querySelector('.r-head h2').textContent='Doğru!';later(nextRadio,520);}
 }

 const lig=ligOyunlari({ui,draft,pilots,name,nameOf,board:()=>current&&showBoard(current),colour,later,record,paint,bestLine,cardView,json,store:save,today,dayNumber,seeded,shuffle,reduced,isFresh:()=>fresh,area:()=>root?.querySelector('.o-game')});
 const views={...lig.views,trafik:driveView,fren:brakeView,direksiyon:radioView,draft:draftView,gunun:dailyView,isik:lightView,pit:pitView,pist:quizView,kim:duelView};
 function paint(focus){
  const box=root?.querySelector('.o-game');
  if(!box?.isConnected)return;
  box.innerHTML=views[current]();
  if(focus)box.querySelector(focus)?.focus({preventScroll:true});
 }
 function page(id=''){
  stop();
  current=Object.hasOwn(views,id)?id:'';
  fresh=false;
  // Yarım kalan zamanlı oyunlar baştan başlar, draft kaldığı yerden sürer.
  light=box=quiz=duel=drive=brake=radio=undefined;lig.reset();
  return `<div class="oyunlar">${current?frame(current,views[current]()):hub()}</div>`;
 }
 function attach(){
  if(!current)return;
  const area=root.querySelector('.o-game');
  listen(area,'pointerdown',e=>{if(e.button===0&&e.target.closest('[data-light]')){e.preventDefault();lightPress();}else if(e.button===0&&e.target.closest('[data-pitstop]')){e.preventDefault();pitPress();}
   else if(e.button===0&&e.target.closest('[data-brake]')){e.preventDefault();brakePress();}
   else if(e.button===0&&e.target.closest('[data-key]')){e.preventDefault();radioPress(+e.target.closest('[data-key]').dataset.key);}
   else if(e.button===0&&drive?.state==='run'){
    const key=e.target.closest('[data-lane]'),road=e.target.closest('.r-road');
    if(key||road){e.preventDefault();const r=road?.getBoundingClientRect();drive.move(key?+key.dataset.lane:e.clientY<r.top+r.height/2?-1:1);}
   }});
  listen(area,'click',e=>{
   const b=e.target.closest('button');
   if(!b||b.disabled||b.matches('[data-light],[data-pitstop],[data-brake],[data-key],[data-lane]'))return;
   const d=b.dataset;
   if(lig.views[current])return lig.click(current,b);
   if(current==='draft')return draftClick(b);
   if(d.act==='share')return shareDay(b);
   if(d.act==='drive')return startDrive();
   if(d.act==='radio'){radio={state:'show',list:[],step:0,done:0};fresh=false;return nextRadio();}
   if(d.act==='quiz'){quiz=newQuiz();fresh=false;return ask();}
   if(d.option!=null)return answer(+d.option);
   if(d.side!=null)return choose(+d.side);
   if(d.act==='duel'){duel=undefined;fresh=false;paint('.k-pair button');}
  });
  listen(area,'change',e=>{if(e.target.matches('[data-guess]'))guess(e.target.value);});
  listen(window,'keydown',e=>{
   if(current==='wordle')return lig.key(e);
   if(current==='trafik'&&drive?.state==='run'&&['ArrowUp','ArrowDown','KeyW','KeyS'].includes(e.code)){e.preventDefault();if(!e.repeat)drive.move(['ArrowUp','KeyW'].includes(e.code)?-1:1);return;}
   if(current==='direksiyon'&&!e.repeat&&/^[1-6]$/.test(e.key))return radioPress(e.key-1);
   if(current==='direksiyon'&&!e.repeat&&['Space','Enter'].includes(e.code)&&e.target.dataset?.key){e.preventDefault();return radioPress(+e.target.dataset.key);}
   if(e.repeat||!['Space','Enter'].includes(e.code)||e.target.closest?.('a,select,input,.top-tools'))return;
   if(current==='isik'){e.preventDefault();lightPress();}
   if(current==='pit'){e.preventDefault();pitPress();}
   if(current==='fren'){e.preventDefault();brakePress();}
  });
 }
 function bind(main){
  stop();
  root=main.querySelector('.oyunlar');
  if(!root)return;
  attach();
  if(!current)return void lig.news(root.querySelector('.is-arena small'));
  if(current==='draft'&&run.phase==='race'&&!run.race.done)later(step,900);
  lig.resume(current);
  showBoard(current);
 }
 return {page,bind,stop,draft,lig};
}
