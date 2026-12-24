// Mini oyunlar: Draft arayüzü, günün pilotu, start ışıkları, pit stop, pist tanıma ve "kim daha iyi".
import {newSeason} from './season.js';
import {currentPilots,academyPilots} from './roster.js';
import {trackIDs} from './paddock.js';
import {forms,rounds,passStats} from './form.js';
import {priceAt,currentRound,money} from './fantasy-puan.js';
import {draftGame,roles,attributes,tactics,stages} from './draft.js';
import * as cloud from './bulut.js';
import {load,save} from './pilotum.js';

const ms=n=>(n/1000).toFixed(3).replace('.',',')+' sn';
export const games=[
 {id:'draft',name:'FPL Draft',text:'Kart seç, ekibini kur, dört yarışlık elemeyi kazan.',show:s=>Math.floor(s/1000)+' galibiyet · '+s%1000+' güç',label:'En iyi seri'},
 {id:'gunun',name:'Günün pilotu',text:'Her gün yeni bir FPL pilotu, bulmak için beş tahmin.',show:s=>s+' gün',label:'En uzun seri'},
 {id:'isik',name:'Işıklar söndü',text:'Beş kırmızı ışık sönünce bas. Üç startın ortalaması sayılır.',show:ms,label:'En iyi ortalama',low:true},
 {id:'pit',name:'Pit ekibi',text:'Dört lastiği tam zamanında sık, aracı yeşilde bırak.',show:ms,label:'En hızlı pit stop',low:true},
 {id:'pist',name:'Hangi pist?',text:'Çizgisinden tanı. On pist, on saniye.',show:s=>s+' puan',label:'En yüksek puan'},
 {id:'kim',name:'Kim daha iyi?',text:'İki pilot, bir istatistik. Yanılana kadar devam.',show:s=>s+' doğru',label:'En uzun seri'}
];
const storeKey='fpl-oyun',dayKey='fpl-gunun';
const json=k=>{try{return JSON.parse(load(k))||{};}catch{return {};}};
const bestOf=id=>json(storeKey)[id]??null;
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
  const g=games.find(x=>x.id===id),all=json(storeKey);
  fresh=better(g,score,all[id]);
  if(fresh){
   all[id]=score;save(storeKey,JSON.stringify(all));
   if(cloud.ready&&cloud.user())cloud.saveScore(id,score,detail).then(()=>showBoard(id),console.error);
  }
  return fresh;
 }
 const bestLine=id=>{const g=games.find(x=>x.id===id),b=bestOf(id);return b==null?'':`<p class="note">${g.label}: <b>${g.show(b)}</b></p>`;};
 async function showBoard(id){
  const box=root?.querySelector('.o-board');
  if(!cloud.ready||!box)return;
  const g=games.find(x=>x.id===id);
  try{
   const rows=await cloud.board(id,g.low);
   box.innerHTML=`<h2>Lig sıralaması</h2>${rows.length?`<ol>${rows.map(r=>`<li><span>${esc(r.profiles?.pilot_id?name(pilots.find(p=>p.id===r.profiles.pilot_id)||{name:r.profiles.name}):r.profiles?.name||'')}</span><b>${g.show(+r.score)}</b></li>`).join('')}</ol>`:'<p>İlk skoru sen yaz.</p>'}${cloud.user()?'':'<p class="note">Skorunun burada görünmesi için Fantasy sayfasından Discord ile gir.</p>'}`;
  }catch(error){console.error(error);box.innerHTML='<p class="note">Lig sıralaması şu an yüklenemedi.</p>';}
 }

 function hub(){
  const solved=json(dayKey),done=solved.day===today()&&solved.over;
  return heading('Mini oyunlar','Yarış gününü beklerken','2. SEZON')+`<div class="o-hub">${games.map(g=>{
   const b=bestOf(g.id);
   return `<a class="o-tile is-${g.id}" href="#oyunlar/${g.id}"><span class="o-art" aria-hidden="true">${art(g.id)}</span><strong>${g.name}</strong><span>${g.text}</span><small>${g.id==='gunun'&&done?'Bugünkü pilotu oynadın. ':''}${b==null?'Henüz oynamadın':g.label+' '+g.show(b)}</small></a>`;
  }).join('')}</div>`;
 }
 function art(id){
  if(id==='draft')return draft.base.toSorted((a,b)=>b.ovr-a.ovr).slice(0,3).map(c=>`<i style="--team:${colour(c.team)}">${portrait(c.pilot,'o-face')}</i>`).join('');
  if(id==='gunun')return '<b>?</b>';
  if(id==='isik')return '<i class="lamp"></i>'.repeat(5);
  if(id==='pit')return '<i class="wheel"></i>'.repeat(4);
  if(id==='pist')return `<img class="o-track" src="assets/circuits/${trackIDs[2]}.svg" alt="">`;
  return '<b>▲</b><b>▼</b>';
 }
 const frame=(id,body)=>{const g=games.find(x=>x.id===id);return `<a class="back" href="#oyunlar">Tüm oyunlar</a>${heading(g.name,g.text,'MİNİ OYUNLAR')}<div class="o-game is-${id}">${body}</div><section class="o-board" aria-label="Lig sıralaması"></section>`;};

 /* ---- FPL Draft ---- */
 let run=null;
 const newRun=()=>({phase:'pick',squad:Array(5).fill(null),car:null,tactic:null,open:null,offer:null,round:0,rivals:draft.rivals(),tracks:draft.circuits(),wins:0});
 function cardView(c,role){
  const metal=c.event?'etap':c.ovr>=75?'gold':c.ovr>=65?'silver':'bronze',key=role==null?[]:Object.keys(roles[role][2]).map(Number);
  return `<div class="ovr-card ${metal}" style="--team:${colour(c.team)}"><div class="ovr-inlay"><div class="ovr-photo"><div><span class="d-ovr"><b>${c.ovr}</b><small>OVR</small></span>${teamLogo(ui.currentTeam(c.team))}</div><em>#${c.pilot.raceNumber}</em>${portrait(c.pilot,'ovr-face')}</div>
   <div class="ovr-name"><strong>${esc(name(c.pilot))}</strong><small>${c.event?esc(c.event.name)+' etap kartı':esc(c.team)}</small></div>
   <div class="ovr-attributes">${c.attributes.map((v,i)=>`<span class="d-metric${key.includes(i)?' is-key':''}"><b>${v}</b><small>${attributes[i]}</small></span>`).join('')}</div><div class="ovr-series"></div></div></div>`;
 }
 const dots=n=>`<span class="d-chem" aria-label="Uyum ${n} / 3">${[1,2,3].map(i=>`<i class="${i<=n?'on':''}"></i>`).join('')}</span>`;
 function slotView(i){
  const c=run.squad[i],[title,text]=roles[i];
  return `<button type="button" class="d-slot${c?' is-full':''}" data-slot="${i}" ${c||run.phase!=='pick'?'disabled':''} style="--team:${c?colour(c.team):'transparent'}"><small>${title}</small>${c?`${portrait(c.pilot,'o-face')}<strong>${esc(name(c.pilot))}</strong><span><b>${Math.round(draft.power(c,i))}</b>${dots(draft.chemistry(run.squad,run.car,i))}</span>`:`<b class="d-plus" aria-hidden="true">+</b><strong>${text}</strong>`}</button>`;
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
  return `<div class="d-offer" role="group" aria-label="${head}"><h2>${head}</h2>${kind==='pilot'?`<p class="note">Bu görevde ${Object.keys(roles[run.open][2]).map(i=>attributes[i]).join(' ve ')} önemli.</p>`:''}<div class="d-cards is-${kind}">${run.offer.map((o,i)=>kind==='pilot'?`<button type="button" data-take="${i}" aria-label="${esc(name(o.pilot))} · bu görevde ${Math.round(draft.power(o,run.open))}">${cardView(o,run.open)}<span>Görev gücü <b>${Math.round(draft.power(o,run.open))}</b></span></button>`:kind==='car'?`<button type="button" class="d-car" data-take="${i}" style="--team:${colour(o.team)}"><img src="${esc(o.car.car)}" alt=""><strong>${esc(o.team)}</strong><span>Güç <b>${o.power}</b> · ${run.squad.filter(c=>c?.team===o.team).length} pilotunla uyumlu</span></button>`:`<button type="button" class="d-tactic" data-take="${i}"><strong>${o.name}</strong><span>${o.text}</span></button>`).join('')}</div></div>`;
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
   ${r.ask==='pit'?`<div class="d-ask"><h3>Pit stratejin?</h3><div><button type="button" data-pit="erken"><b>Erken gir</b><span>Tutarsa büyük kazanç, tutmazsa trafik</span></button><button type="button" data-pit="normal"><b>Plana uy</b><span>Risk yok, kazanç yok</span></button><button type="button" data-pit="uzun"><b>Uzat</b><span>${esc(name(run.squad[3].pilot))} · Lastik ${run.squad[3].attributes[3]}</span></button></div></div>`:''}
   ${r.ask==='son'?`<div class="d-ask"><h3>Son turlar. ${gap>=0?'Öndesin':'Geridesin'}.</h3><div><button type="button" data-end="atak"><b>Saldır</b><span>${esc(name(run.squad[4].pilot))} · Yarış ${run.squad[4].attributes[1]}, Disiplin ${run.squad[4].attributes[5]}</span></button><button type="button" data-end="koru"><b>Tempoyu koru</b><span>Güvenli sürüş</span></button></div></div>`:''}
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
 function finishRun(){run.phase='end';record('draft',run.wins*1000+draft.rating(run.squad,run.car),'Uyum %'+draft.unity(run.squad,run.car));paint('[data-act=again]');}

 /* ---- Günün pilotu ---- */
 const wins=(p,limit)=>newSeason.races.filter(e=>e.completed).flatMap(e=>e.results).filter(r=>r.session==='Yarış'&&r.pilotId===p.id&&(r.status==='FIN'||r.classified)&&r.position<=limit).length;
 const bestFinish=p=>Math.min(99,...newSeason.races.flatMap(e=>e.results).filter(r=>r.session==='Yarış'&&r.pilotId===p.id&&(r.status==='FIN'||r.classified)).map(r=>r.position));
 const points=p=>ui.standings('pilotlar').find(r=>r.id===p.id)?.points??0;
 const clues=[['Numara',p=>p.raceNumber,v=>'#'+v],['Puan',points,v=>v],['Reyting',p=>ratings.get(p.id)?.current??65,v=>v],['En iyi yarış',bestFinish,v=>v===99?'Yok':'P'+v]];
 function secret(){
  const n=dayNumber(),size=pilots.length,list=[...pilots].sort((a,b)=>a.id<b.id?-1:1);
  return shuffle(list,seeded(Math.floor(n/size)+71))[n%size];
 }
 function daily(){const s=json(dayKey);return s.day===today()?s:{...s,day:today(),guesses:[],over:false};}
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
   s.over=true;s.streak=won?(s.last===dayNumber()-1?(s.streak||0):0)+1:0;
   if(won){s.last=dayNumber();record('gunun',s.streak);}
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

 const views={draft:draftView,gunun:dailyView,isik:lightView,pit:pitView,pist:quizView,kim:duelView};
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
  light=box=quiz=duel=undefined;
  return `<div class="oyunlar">${current?frame(current,views[current]()):hub()}</div>`;
 }
 function attach(){
  if(!current)return;
  const area=root.querySelector('.o-game');
  listen(area,'pointerdown',e=>{if(e.button===0&&e.target.closest('[data-light]')){e.preventDefault();lightPress();}else if(e.button===0&&e.target.closest('[data-pitstop]')){e.preventDefault();pitPress();}});
  listen(area,'click',e=>{
   const b=e.target.closest('button');
   if(!b||b.disabled||b.matches('[data-light],[data-pitstop]'))return;
   const d=b.dataset;
   if(current==='draft')return draftClick(b);
   if(d.act==='share')return shareDay(b);
   if(d.act==='quiz'){quiz=newQuiz();fresh=false;return ask();}
   if(d.option!=null)return answer(+d.option);
   if(d.side!=null)return choose(+d.side);
   if(d.act==='duel'){duel=undefined;fresh=false;paint('.k-pair button');}
  });
  listen(area,'change',e=>{if(e.target.matches('[data-guess]'))guess(e.target.value);});
  listen(window,'keydown',e=>{
   if(e.repeat||!['Space','Enter'].includes(e.code)||e.target.closest?.('a,select,input,.top-tools'))return;
   if(current==='isik'){e.preventDefault();lightPress();}
   if(current==='pit'){e.preventDefault();pitPress();}
  });
 }
 function bind(main){
  stop();
  root=main.querySelector('.oyunlar');
  if(!root)return;
  attach();
  if(!current)return;
  if(current==='draft'&&run.phase==='race'&&!run.race.done)later(step,900);
  showBoard(current);
 }
 return {page,bind,stop,draft};
}
