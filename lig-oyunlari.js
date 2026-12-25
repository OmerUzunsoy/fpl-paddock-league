// Ligin kendi oyunları: Takımını kur, FPL Wordle, Paket aç, VS arenası ve Kart düellosu.
// Pilot notları sitedeki reytinglerden gelir. Sezon sonucu oyundur, lig tahmini değildir.
import {newSeason} from './season.js';
import {currentTeams} from './roster.js';
import {racePoints} from './puan.js';
import {attributes} from './draft.js';
import {slip,shown} from './ikonlar.js';
import {paketOyunu} from './paket.js';
import {arenaOyunu} from './arena.js';

const pick=list=>list[Math.floor(Math.random()*list.length)];
const gauss=()=>Math.random()+Math.random()+Math.random()+Math.random()-2;
const tr=s=>s.toLocaleUpperCase('tr');
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

/* Patron tarzları her oyunda rastgele dağıtılır, gerçek kişileri anlatmaz. */
const styles=[
 {id:'arac',name:'Araç geliştirici',text:'Araç sezon boyunca hızlanır'},
 {id:'strateji',name:'Stratejist',text:'Her yarışta küçük bir avantaj'},
 {id:'motive',name:'Motivatör',text:'Zayıf pilotunu yükseltir'},
 {id:'sakin',name:'Soğukkanlı',text:'Yarış dışı kalma ihtimali yarıya iner'},
 {id:'pole',name:'Pole takıntılı',text:'Sıralama turları hızlanır'}
];
/* Sezon içi kararlar. Etki: a ve b pilotlar, car araç, risk yarış dışı kalma ihtimali. */
const dilemmas=[
 {text:(a,b)=>`${a} ile ${b} aynı virajda temas etti. Telsizde ikisi de bağırıyor.`,options:[
  ['İlk pilotun haklı',()=>({a:2.6,b:-1.8,note:'Birinci pilotun coştu, ikincinin morali bozuldu.'})],
  ['İkinci pilotun haklı',()=>({a:-1.8,b:2.6,note:'İkinci pilotun coştu, birincinin morali bozuldu.'})],
  ['İkisi de suçlu',()=>({a:-.4,b:-.4,risk:-.025,note:'Kimse sevinmedi ama artık daha dikkatliler.'})]]},
 {text:()=>'Fabrikadan yeni taban geldi. Testleri henüz bitmedi.',options:[
  ['Hemen tak',()=>Math.random()<.55?{car:5,note:'Taban tuttu, araç uçuyor.'}:{car:-3.5,note:'Araç zıplamaya başladı, geri dönüş zaman aldı.'}],
  ['Testi bekle',()=>({car:1.6,note:'Geç geldi ama sorunsuz çalıştı.'})]]},
 {text:a=>`Rakip bir takım ${a} için teklif yaptı.`,options:[
  ['Zam yap',()=>({a:2.8,car:-1.4,note:'Pilotun mutlu, geliştirme bütçesi biraz azaldı.'})],
  ['Duymazdan gel',()=>Math.random()<.5?{a:1,note:'Pilotun kalmayı seçti.'}:{a:-3,note:'Pilotunun aklı bir süre başka yerdeydi.'}]]},
 {text:(a,b)=>`${b} önde ama ${a} daha hızlı görünüyor.`,options:[
  ['Yer değiştirin',()=>({a:2.4,b:-1.6,note:'Takım emri uygulandı, birinci pilotun öne geçti.'})],
  ['Serbest yarışsınlar',()=>({a:1.3,b:1.3,risk:.03,note:'İkisi de hızlandı ama birbirlerine çok yaklaşıyorlar.'})]]},
 {text:(a,b)=>`${b} yarıştan önce bütün gece antrenman yapmak istiyor.`,options:[
  ['Sabaha kadar sürsün',()=>Math.random()<.6?{b:4,note:'Antrenman işe yaradı.'}:{b:-2,note:'Yarışa uykusuz çıktı.'}],
  ['Erken yatsın',()=>({b:1.4,note:'Dinlenmiş bir pilot, temiz bir yarış.'})]]},
 {text:()=>'Yeni sponsor çok para veriyor ama aracın pembe olmasını istiyor.',options:[
  ['Pembe olsun',()=>({car:3,a:-.8,b:-.8,note:'Para araca gitti. Pilotlar fotoğraf çektirmiyor.'})],
  ['Rengimize dokunma',()=>({a:1.5,b:1.5,note:'Ekip arkanda durdu.'})]]},
 {text:()=>'Motor ömrünün sonuna geldi.',options:[
  ['Sonuna kadar zorla',()=>({car:3.2,risk:.05,note:'Hız var, duman da var.'})],
  ['Gücü biraz kıs',()=>({car:-.8,risk:-.035,note:'Yavaş ama sağlam.'})]]}
];

const letters='ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ';
const keyRows=['ERTYUIOPĞÜ','ASDFGHJKLŞİ','ZCVBNMÖÇ'];
const wordKey='fpl-wordle';

export function ligOyunlari(o){
 const {ui,draft,pilots,name,colour,later,record,paint,bestLine,cardView,json,store,today,dayNumber,seeded,shuffle,reduced,isFresh,area}=o;
 const {esc,portrait,teamLogo,raceFlag}=ui;
 const face=p=>portrait(p,'o-face');
 const copy=async(b,text)=>{try{await navigator.clipboard.writeText(text);b.textContent='Kopyalandı';}catch{b.textContent='Tarayıcı izin vermedi';}};
 const link=id=>location.origin+location.pathname+'#oyunlar/'+id;

 /* ---- Takımını kur ---- */
 const steps=['Takımını seç','1. pilotunu seç','2. pilotunu seç','Takım patronunu seç','Yarış mühendisini seç'],short=['Takım','1. pilot','2. pilot','Patron','Mühendis'];
 let st;
 const engineer=c=>(c.attributes[3]*.5+c.attributes[2]*.5-62)*.09;
 function offer(){
  const taken=st.picks.slice(1).map(x=>x?.pilot?.id);
  if(st.step===0)return shuffle(draft.cars).slice(0,3);
  if(st.step===3){const s=shuffle(styles);return shuffle(currentTeams.filter(t=>t.boss)).slice(0,3).map((t,i)=>({key:'patron-'+t.name,boss:t.boss,team:t.name,style:s[i]}));}
  // İkonlar seyrek çıkar.
  const list=shuffle(draft.base.filter(c=>!taken.includes(c.key))).slice(0,3),rare=draft.icons.filter(c=>!taken.includes(c.pilot.id)&&!list.some(x=>x.key===c.pilot.id));
  if(rare.length&&Math.random()<.08)list[Math.floor(Math.random()*3)]=pick(rare);
  return slip(list,taken);
 }
 function newBuild(){st={phase:'pick',step:0,picks:[],turns:2,offer:null};st.offer=offer();}
 function optionView(x,i){
  const n=st.step,team=ui.currentTeam(x.team);
  const inner=n===0?`<img src="${esc(x.car.car)}" alt=""><b>${x.power}</b><strong>${esc(x.team)}</strong><span>Araç gücü</span>`
   :n===3?`<i class="tk-crest">${teamLogo(team)}</i><strong>${esc(x.boss)}</strong><em>${x.style.name}</em><span>${x.style.text}</span>`
   :`${face(x.pilot)}<b>${shown(x,x.ovr)}</b><strong>${esc(name(x.pilot))}</strong>${n===4?`<em>Strateji ${x.secret?'??':(engineer(x)>=0?'+':'−')+Math.abs(engineer(x)).toFixed(1).replace('.',',')}</em><span>Lastik ${shown(x,x.attributes[3])} · İstikrar ${shown(x,x.attributes[2])}</span>`:`<em>${esc(x.sub||x.team)}</em><span>Hız ${shown(x,x.attributes[0])} · Yarış ${shown(x,x.attributes[1])}</span>`}`;
  return `<button type="button" class="tk-card${x.secret?' is-gizli':x.sub?' is-ikon':''}" data-pick="${i}" style="--team:${colour(x.team)};--i:${i}">${inner}</button>`;
 }
 function crewView(){
  return `<ol class="tk-crew">${short.map((label,i)=>{const x=st.picks[i];
   return `<li class="${x?'is-full':i===st.step&&st.phase==='pick'?'is-now':''}" style="--team:${x?colour(x.team):'transparent'}"><small>${label}</small>${x?`${i===0?`<img src="${esc(x.car.car)}" alt="">`:i===3?`<i class="tk-crest">${teamLogo(ui.currentTeam(x.team))}</i>`:face(x.pilot)}<strong>${esc(i===0?x.team:i===3?x.boss:name(x.pilot))}</strong>`:'<b aria-hidden="true">?</b>'}</li>`;}).join('')}</ol>`;
 }
 function buildView(){
  if(!st)newBuild();
  if(st.phase==='season')return `<div class="tk-season"><div class="tk-live">${liveView()}</div><div class="tk-act">${actView()}</div></div>${crewView()}`;
  if(st.phase==='end')return resultView();
  if(st.step===5)return `<div class="tk-ready"><h2>Ekibin hazır</h2><p>${newSeason.races.length} yarışlık sezonda ligin gerçek takımlarına karşı yarışacaksın.</p><button type="button" class="cta" data-act="season">Sezonu başlat</button></div>${crewView()}`;
  return `<div class="tk-pick"><div class="tk-head"><h2>${steps[st.step]}</h2><button type="button" class="tk-turn" data-act="turn" ${st.turns?'':'disabled'}>Yeniden çek <b>${st.turns}</b></button></div><div class="tk-cards">${st.offer.map(optionView).join('')}</div></div>${crewView()}${st.step===0?`<p class="note">Takım gücü ligdeki takım sırasından, pilot notları sitedeki reytinglerden gelir. Yeni kurulan ekip sezona biraz geriden başlar, yarış geçtikçe toparlar. Patronların tarzı her oyunda rastgele dağıtılır.</p>${bestLine('kur')}`:''}`;
 }
 function createSeason(){
  const [car,a,b,boss,eng]=st.picks,used=[a,b,eng].map(c=>c.pilot.id),bot=team=>({name:team+' botu',attributes:Array(7).fill(58)});
  // Seçtiğin pilotların boş kalan koltuklarına, senin takımından çıkan pilotlar geçer.
  const free=shuffle(draft.base.filter(c=>!used.includes(c.key)&&(c.team===car.team||!currentTeams.some(t=>t.name===c.team))));
  const field=[];
  for(const t of currentTeams){
   const power=draft.cars.find(c=>c.team===t.name).power,mine=t.name===car.team;
   const seats=mine?[a,b]:draft.base.filter(c=>c.team===t.name&&!used.includes(c.key));
   while(seats.length<2)seats.push(free.shift()||bot(t.name));
   for(const [i,c] of seats.slice(0,2).entries())field.push({c,label:c.pilot?name(c.pilot):c.name,team:t.name,mine,seat:i,power,edge:0,risk:0,points:0,wins:0,podiums:0,best:99});
  }
  const own=field.filter(e=>e.mine),weak=a.ovr<=b.ovr?0:1;
  own.forEach((e,i)=>{
   e.edge+=engineer(eng)+(e.c.team===car.team?1.2:0)+(a.team===b.team?.8:0)+(boss.team===car.team?.6:0);
   if(boss.style.id==='strateji')e.edge+=1.5;
   if(boss.style.id==='motive'&&i===weak)e.edge+=3;
  });
  return {round:0,field,own,boss:boss.style.id,log:[],stops:[6,12,18],events:shuffle(dilemmas).slice(0,3),ask:null,note:'',fast:false,wait:false};
 }
 function runRace(s){
  const event=newSeason.races[s.round],dev=s.boss==='arac'?s.round*.16:0;
  const order=s.field.map(e=>{
   const v=e.c.attributes,quali=v[4]*.6+v[0]*.4+(e.mine&&s.boss==='pole'?5:0),race=v[0]*.3+v[1]*.25+v[2]*.25+v[3]*.1+v[6]*.1;
   let dnf=clamp(.05+(70-v[5])*.0015,.02,.12)+e.risk;
   if(e.mine&&s.boss==='sakin')dnf/=2;
   const out=Math.random()<clamp(dnf,.01,.3);
   return {e,out,score:out?-99+Math.random():(quali*.3+race*.7)*.62+(e.power+(e.mine?dev:0))*.38+e.edge-(e.mine?4.6-s.round*.1:0)+gauss()*5.6};
  }).sort((x,y)=>y.score-x.score);
  order.forEach((r,i)=>{
   if(r.out)return;
   const e=r.e;e.points+=racePoints[i]||0;e.best=Math.min(e.best,i+1);
   if(i===0)e.wins++;if(i<3)e.podiums++;
  });
  s.log.push({event,winner:order[0].e,mine:s.own.map(e=>{const i=order.findIndex(r=>r.e===e);return order[i].out?'DNF':'P'+(i+1);}),gain:s.own.reduce((n,e)=>{const i=order.findIndex(r=>r.e===e);return n+(order[i].out?0:racePoints[i]||0);},0)});
  s.round++;
 }
 const teamTable=s=>currentTeams.map(t=>({team:t.name,points:s.field.filter(e=>e.team===t.name).reduce((n,e)=>n+e.points,0),mine:s.own[0].team===t.name})).sort((a,b)=>b.points-a.points||b.mine-a.mine);
 const pilotTable=s=>s.field.toSorted((a,b)=>b.points-a.points||b.wins-a.wins||b.mine-a.mine);
 function liveView(){
  const s=st.season,last=s.log.at(-1),table=teamTable(s),top=Math.max(1,table[0].points);
  return `<header><div><small>${s.round} / ${newSeason.races.length} yarış</small><h2>${last?raceFlag(last.event)+esc(last.event.name):'Işıklar yanıyor'}</h2><p>${last?'Kazanan: '+esc(last.winner.label):'Sezon başlıyor'}</p></div>
   <ul class="tk-duo">${s.own.map((e,i)=>`<li style="--team:${colour(e.c.team)}">${face(e.c.pilot)}<div><strong>${esc(e.label)}</strong><span>${e.points} puan</span></div><b class="${last?.mine[i]==='DNF'?'loss':''}">${last?last.mine[i]:'–'}</b></li>`).join('')}</ul></header>
   <ol class="tk-table">${table.map(t=>`<li class="${t.mine?'is-me':''}" style="--team:${colour(t.team)};--w:${t.points/top}"><span>${esc(t.team)}</span><i></i><b>${t.points}</b></li>`).join('')}</ol>`;
 }
 function actView(){
  const s=st.season;
  if(s.ask){const [a,b]=s.own.map(e=>e.label);
   return `<div class="d-ask"><h3>${esc(s.ask.text(a,b))}</h3><div>${s.ask.options.map((x,i)=>`<button type="button" data-choice="${i}"><b>${esc(x[0])}</b></button>`).join('')}</div></div>`;}
  if(s.wait)return `<div class="tk-note"><p>${esc(s.note)}</p><button type="button" class="cta" data-act="go">Sezona devam et</button></div>`;
  if(s.round===newSeason.races.length)return '<button type="button" class="cta" data-act="result">Sezon sonucunu gör</button>';
  return `<button type="button" class="tk-turn" data-act="fast" ${s.fast?'disabled':''}>${s.fast?'Hızlandı':'Hızlandır'}</button>`;
 }
 const seasonBox=()=>area()?.querySelector('.tk-season');
 function act(focus){const box=seasonBox();if(!box)return;box.querySelector('.tk-act').innerHTML=actView();if(focus)box.querySelector('.tk-act button')?.focus({preventScroll:true});}
 function drive(){
  const s=st?.season,box=seasonBox();
  if(!box||st.phase!=='season'||s.ask||s.wait)return;
  if(s.round===newSeason.races.length)return act(true);
  if(s.round===s.stops[0]){s.stops.shift();s.ask=s.events.shift();return act(true);}
  runRace(s);box.querySelector('.tk-live').innerHTML=liveView();
  later(drive,s.round===newSeason.races.length?400:reduced()||s.fast?170:680);
 }
 function resultView(){
  const s=st.season,table=teamTable(s),place=table.findIndex(t=>t.mine)+1,total=table[place-1].points,drivers=pilotTable(s),mine=s.own.map(e=>drivers.indexOf(e)+1);
  const champion=mine.includes(1),wins=s.own.reduce((n,e)=>n+e.wins,0),podiums=s.own.reduce((n,e)=>n+e.podiums,0),peak=s.log.toSorted((a,b)=>b.gain-a.gain)[0];
  const title=place===1?champion?'Çifte şampiyonluk!':'Takımlar şampiyonusun!':champion?'Pilotun dünya şampiyonu!':place<=3?place+'. oldun, podyumdasın':place<=6?place+'. sırada bitirdin':place+'. oldun, seneye bakarız';
  return `<div class="d-end${place===1||champion?' is-won':''}"><h2>${title}</h2><p><b>${total}</b> puan · ${wins} galibiyet · ${podiums} podyum${isFresh()?' · Yeni rekor!':''}</p><button type="button" class="cta" data-act="new">Yeni takım kur</button> <button type="button" class="tk-turn" data-act="share">Sonucu kopyala</button></div>
   ${crewView()}<div class="tk-final"><section><h2>Takımlar</h2><ol class="tk-table">${table.map(t=>`<li class="${t.mine?'is-me':''}" style="--team:${colour(t.team)};--w:${t.points/Math.max(1,table[0].points)}"><span>${esc(t.team)}</span><i></i><b>${t.points}</b></li>`).join('')}</ol></section>
   <section><h2>Pilotlar</h2><ol class="tk-table">${drivers.map((e,i)=>[e,i]).filter(([e,i])=>i<8||e.mine).map(([e,i])=>`<li value="${i+1}" class="${e.mine?'is-me':''}" style="--team:${colour(e.team)};--w:${e.points/Math.max(1,drivers[0].points)};--n:'${i+1}'"><span>${esc(e.label)}</span><i></i><b>${e.points}</b></li>`).join('')}</ol></section></div>
   <p class="note">En iyi hafta sonun: ${esc(peak.event.name)}, ${peak.mine.join(' ve ')}, ${peak.gain} puan.</p>${bestLine('kur')}`;
 }
 function buildClick(b){
  const d=b.dataset;
  if(d.pick!=null){st.picks.push(st.offer[+d.pick]);st.step++;if(st.step<5)st.offer=offer();return paint(st.step<5?'[data-pick]':'[data-act=season]');}
  if(d.act==='turn'&&st.turns){st.turns--;st.offer=offer();return paint('[data-pick]');}
  if(d.act==='season'){st.phase='season';st.season=createSeason();paint('.tk-act button');area().scrollIntoView({block:'start'});return later(drive,700);}
  if(d.act==='fast'){st.season.fast=true;return act();}
  if(d.choice!=null){
   const s=st.season,effect=s.ask.options[+d.choice][1]();
   s.own[0].edge+=effect.a||0;s.own[1].edge+=effect.b||0;
   for(const e of s.own){e.power+=effect.car||0;e.risk+=effect.risk||0;}
   s.ask=null;s.note=effect.note;s.wait=true;return act(true);
  }
  if(d.act==='go'){st.season.wait=false;act();return later(drive,300);}
  if(d.act==='result'){
   const total=st.season.own.reduce((n,e)=>n+e.points,0),place=teamTable(st.season).findIndex(t=>t.mine)+1;
   st.phase='end';earn('kur');if(total)record('kur',total,st.picks[0].team+' · '+place+'. sıra');paint('[data-act=new]');return area().scrollIntoView({block:'start'});
  }
  if(d.act==='new'){newBuild();return paint('[data-pick]');}
  if(d.act==='share'){
   const s=st.season,table=teamTable(s),place=table.findIndex(t=>t.mine)+1,[car,p1,p2,boss,eng]=st.picks;
   return copy(b,`FPL Takımını kur\n${car.team}: ${name(p1.pilot)} + ${name(p2.pilot)}\nPatron ${boss.boss}, mühendis ${name(eng.pilot)}\n${place}. sıra, ${table[place-1].points} puan\n${link('kur')}`);
  }
 }

 /* ---- FPL Wordle ---- */
 const words=(()=>{
  const map=new Map(),add=(text,kind,who)=>{const w=tr(text);if(w.length<4||w.length>8||[...w].some(c=>!letters.includes(c)))return;const old=map.get(w);if(old){if(old.kind===kind)old.who.push(who);}else map.set(w,{word:w,kind,who:[who]});};
  for(const p of pilots)for(const part of name(p).split(' '))add(part,'Pilot',p);
  for(const t of currentTeams)if(t.boss)for(const part of t.boss.split(' '))add(part,'Takım patronu',t);
  for(const t of ['Ferrari','McLaren','Alpine','Haas','Mercedes','Sauber'])add(t==='McLaren'?'MCLAREN':t==='Alpine'?'ALPİNE':t,'Takım',null);
  return [...map.values()].sort((a,b)=>a.word<b.word?-1:1);
 })();
 let free=null,typed='',shake=false;
 const dailyWord=()=>{const n=dayNumber(),size=words.length;return shuffle(words,seeded(Math.floor(n/size)+113))[n%size];};
 // Kadro gün içinde değişirse kelime de değişir, o zaman oyun baştan başlar. Kazanılan seri ve paket kalır.
 const wordState=()=>{const s=json(wordKey),{word}=dailyWord(),same=s.word?s.word===word:s.guesses?.every(w=>w.length===word.length)&&!(s.over&&s.last===dayNumber()&&s.guesses.at(-1)!==word);return s.day===today()&&same?{...s,word}:{...s,day:today(),word,guesses:[],over:false};};
 const game=()=>free||{...wordState(),goal:dailyWord()};
 function marks(guess,word){
  const out=Array(word.length).fill('no'),rest={};
  [...word].forEach((c,i)=>{if(guess[i]===c)out[i]='eq';else rest[c]=(rest[c]||0)+1;});
  [...guess].forEach((c,i)=>{if(out[i]!=='eq'&&rest[c]){out[i]='in';rest[c]--;}});
  return out;
 }
 const markText={eq:'doğru yerde',in:'başka yerde',no:'yok'};
 function hint(g){
  const p=pick2(g.goal);
  if(g.guesses.length<3||g.over)return '';
  return g.goal.kind==='Pilot'?`İpucu: ${g.goal.who.length>1?'Bu adla '+g.goal.who.length+' pilotumuz var':p.team+' pilotu'}.`:g.goal.kind==='Takım patronu'?`İpucu: ${p.name} takımının başında.`:`İpucu: ${g.goal.word[0]} ile başlıyor.`;
 }
 const pick2=goal=>goal.who[0];
 function wordView(){
  const g=game(),size=g.goal.word.length,won=g.guesses.at(-1)===g.goal.word,seen={},rank={no:0,in:1,eq:2};
  const rows=g.guesses.map(w=>{const m=marks(w,g.goal.word);[...w].forEach((c,i)=>{if(!(seen[c]&&rank[seen[c]]>=rank[m[i]]))seen[c]=m[i];});return [...w].map((c,i)=>[c,m[i]]);});
  const grid=Array.from({length:6},(_,r)=>{const row=rows[r],now=r===rows.length&&!g.over;
   return `<div class="w-row${now&&shake?' is-bad':''}${r===rows.length-1?' is-last':''}">${Array.from({length:size},(_,i)=>row?`<i data-mark="${row[i][1]}" style="--i:${i}" aria-label="${row[i][0]}, ${markText[row[i][1]]}">${row[i][0]}</i>`:`<i class="${now&&typed[i]?'is-typed':''}">${now?typed[i]||'':''}</i>`).join('')}</div>`;}).join('');
  shake=false;
  const p=pick2(g.goal);
  return `<div class="w-game"><div class="r-head"><h2 role="status">${g.over?won?'Buldun: '+g.goal.word:'Kelime: '+g.goal.word:`${g.goal.kind}, ${size} harf`}</h2><b>${free?'Serbest':g.guesses.length+' / 6'}</b></div>
   <div class="w-grid" style="--n:${size}">${grid}</div>${hint(g)?`<p class="w-hint">${esc(hint(g))}</p>`:''}
   ${g.over?`<div class="w-over">${g.goal.kind==='Pilot'?g.goal.who.map(x=>`<a href="#pilot/${x.id}" style="--team:${colour(x.team)}">${face(x)}<strong>${esc(name(x))}</strong></a>`).join(''):g.goal.kind==='Takım patronu'?`<p>${esc(p.boss)}, ${esc(p.name)} takım patronu</p>`:''}<div>${free?'':`<p>${won?'Serin '+g.streak+' gün. ':'Serin sıfırlandı. '}Yeni kelime gece yarısı gelir.</p><button type="button" class="tk-turn" data-act="share">Sonucu kopyala</button>`}<button type="button" class="cta" data-act="free">${free?'Yeni kelime':'Serbest oyna'}</button></div></div>`
   :`<div class="w-keys">${keyRows.map((row,i)=>`<div>${i===2?'<button type="button" class="is-wide" data-letter="Enter">Gönder</button>':''}${[...row].map(c=>`<button type="button" data-letter="${c}" ${seen[c]?`data-mark="${seen[c]}" aria-label="${c}, ${markText[seen[c]]}"`:''}>${c}</button>`).join('')}${i===2?'<button type="button" class="is-wide" data-letter="Backspace" aria-label="Sil">⌫</button>':''}</div>`).join('')}</div>`}
   <p class="note">Kelimeler ligden: pilot adları ve soyadları, takım patronları ve takımlar. Yeşil doğru yerde, sarı kelimede var ama yeri yanlış.${free?' Serbest oyun seriye sayılmaz.':''}</p>${bestLine('wordle')}</div>`;
 }
 function press(k){
  const g=game(),size=g.goal.word.length;
  if(g.over)return;
  if(k==='Backspace'){typed=typed.slice(0,-1);return paint();}
  if(k!=='Enter'){if(letters.includes(k)&&typed.length<size){typed+=k;paint();}return;}
  if(typed.length<size){shake=true;return paint();}
  const guess=typed;typed='';
  const s=free||wordState();
  s.guesses.push(guess);
  const won=guess===g.goal.word;
  if(won||s.guesses.length===6){
   s.over=true;
   if(!free){s.streak=won?s.last===dayNumber()?s.streak:(s.last===dayNumber()-1?s.streak||0:0)+1:0;if(won){s.last=dayNumber();earn('wordle');record('wordle',s.streak);}}
  }
  if(!free)store(wordKey,JSON.stringify(s));
  paint(s.over?'[data-act=free]':'');
 }
 function wordClick(b){
  if(b.dataset.letter)return press(b.dataset.letter);
  if(b.dataset.act==='free'){free={goal:pick(words.filter(w=>w!==free?.goal&&w.word!==dailyWord().word)),guesses:[],over:false};typed='';return paint();}
  if(b.dataset.act==='share'){
   const g=game(),icon={eq:'🟩',in:'🟨',no:'⬛'};
   return copy(b,`FPL Wordle ${g.guesses.at(-1)===g.goal.word?g.guesses.length:'X'}/6\n${g.guesses.map(w=>marks(w,g.goal.word).map(m=>icon[m]).join('')).join('\n')}\n${link('wordle')}`);
  }
 }
 function key(e){
  if(e.ctrlKey||e.metaKey||e.altKey||e.target.closest?.('input,select,.top-tools,.topbar'))return;
  if(game().over)return;
  if(e.key==='Enter'){if(e.target.closest?.('a'))return;e.preventDefault();return e.repeat||press('Enter');}
  if(e.key==='Backspace'){e.preventDefault();return press('Backspace');}
  if(e.key.length===1)press(tr(e.key));
 }

 /* ---- Paket aç: paket.js ---- */
 const packs=paketOyunu(o),earn=packs.earn,arena=arenaOyunu(o,packs.arena);

 /* ---- Kart düellosu ---- */
 let duel;
 function hand(){
  const out=[];
  for(const c of shuffle([...draft.icons.filter(()=>Math.random()<.2),...draft.special.filter(()=>Math.random()<.35),...draft.base])){if(out.length===5)break;if(!out.some(x=>x.pilot.id===c.pilot.id))out.push(c);}
  return slip(out);
 }
 const newDuel=(streak=0)=>({streak,rival:pick(pilots.filter(p=>p.id!==duel?.rival.id)),tests:shuffle(attributes.map((_,i)=>i)).slice(0,5),mine:hand(),foe:hand(),rounds:[],show:false,over:false});
 const tally=d=>d.rounds.reduce((n,r)=>n+Math.sign(r.gap),0);
 function duelView(){
  duel??=newDuel();
  const d=duel,n=d.rounds.length,test=d.tests[n],last=d.rounds.at(-1),sum=tally(d),margin=d.rounds.reduce((a,r)=>a+r.gap,0);
  const strip=`<ol class="dl-tests">${d.tests.map((t,i)=>{const r=d.rounds[i];return `<li class="${r?r.gap>0?'is-win':r.gap<0?'is-lose':'is-tie':i===n&&!d.show?'is-now':''}"><small>${attributes[t]}</small><b>${r?r.me+' - '+r.them:'?'}</b></li>`;}).join('')}</ol>`;
  const head=`<div class="r-head"><h2 role="status">${d.over?d.won?'Kazandın!':'Kaybettin':d.show?last.gap>0?'Bu tur senin':last.gap<0?'Bu tur rakibin':'Berabere':attributes[test]+' için kart seç'}</h2><b>Seri ${d.streak}</b></div>`;
  const rival=`<p class="dl-rival">${portrait(d.rival,'b-face')}<span>Rakibin <b>${esc(name(d.rival))}</b></span></p>`;
  if(d.show||d.over)return head+strip+`<div class="dl-face"><div>${cardView(last.a,null,[last.test])}<span>Sen</span></div><b>${last.me} - ${last.them}</b><div>${cardView(last.b,null,[last.test])}<span>${esc(name(d.rival))}</span></div></div>
   <div class="tk-act">${d.over?`<p>${sum===0?`Turlar eşit, toplam fark ${margin>0?'+':''}${margin}.`:`Turlar ${d.rounds.filter(r=>r.gap>0).length} - ${d.rounds.filter(r=>r.gap<0).length}.`}${!d.won&&isFresh()?' Yeni rekor!':''}</p><button type="button" class="cta" data-act="${d.won?'nextduel':'newduel'}">${d.won?'Sıradaki rakip':'Yeniden başla'}</button>`:'<button type="button" class="cta" data-act="round">Sıradaki tur</button>'}</div>${d.over?bestLine('duello'):''}`;
  return head+strip+rival+`<div class="d-cards dl-hand">${d.mine.map((c,i)=>`<button type="button" data-card="${i}" aria-label="${esc(name(c.pilot))}, ${attributes[test]} ${shown(c,c.attributes[test])}">${cardView(c,null,[test])}</button>`).join('')}</div>
   <p class="note">Beş tur, beş özellik. Her kartı bir kez oynarsın, iyi kartını hangi özelliğe saklayacağını düşün. Turlar eşitse toplam farka bakılır.</p>${bestLine('duello')}`;
 }
 function duelClick(b){
  const d=duel,a=b.dataset;
  if(a.card!=null){
   const test=d.tests[d.rounds.length],[mine]=d.mine.splice(+a.card,1);
   // Seri uzadıkça rakip daha doğru kart oynar.
   const smart=Math.random()<Math.min(.9,.4+d.streak*.08),best=d.foe.reduce((x,c,i)=>c.attributes[test]>d.foe[x].attributes[test]?i:x,0);
   const [foe]=d.foe.splice(smart?best:Math.floor(Math.random()*d.foe.length),1),me=mine.attributes[test],them=foe.attributes[test];
   d.rounds.push({a:mine,b:foe,test,me,them,gap:me-them});d.show=true;
   if(d.rounds.length===5){d.over=true;const sum=tally(d);d.won=sum>0||(sum===0&&d.rounds.reduce((n,r)=>n+r.gap,0)>0);if(d.won){d.streak++;record('duello',d.streak);}}
   return paint('.tk-act button');
  }
  if(a.act==='round'){d.show=false;return paint('[data-card]');}
  if(a.act==='nextduel'){duel=newDuel(d.streak);return paint('[data-card]');}
  if(a.act==='newduel'){duel=newDuel();return paint('[data-card]');}
 }

 const art=id=>id==='kur'?draft.cars.toSorted((a,b)=>b.power-a.power).slice(0,3).map(c=>`<i style="--team:${colour(c.team)}"><img src="${esc(c.car.car)}" alt=""></i>`).join('')
  :id==='wordle'?[['F','eq'],['P','in'],['L','no']].map(([c,m])=>`<i data-mark="${m}">${c}</i>`).join('')
  :id==='paket'?'<i class="pk-back">FPL</i>'.repeat(3)
  :id==='arena'?'<i class="pk-back">FPL</i><b>VS</b><i class="pk-back">FPL</i>'
  :draft.base.toSorted((a,b)=>b.ovr-a.ovr).slice(1,3).map(c=>`<i style="--team:${colour(c.team)}">${face(c.pilot)}</i>`).join('<b>VS</b>');
 const clicks={kur:buildClick,wordle:wordClick,paket:packs.click,arena:arena.click,duello:duelClick};
 return {
  views:{kur:buildView,wordle:wordView,paket:packs.view,arena:arena.view,duello:duelView},
  click:(id,b)=>clicks[id](b),key,earn,art,note:packs.note,waiting:packs.waiting,news:arena.news,
  // Sayfaya dönünce yarım kalan sezon kaldığı yerden sürer.
  resume:id=>{if(id==='kur'&&st?.phase==='season')later(drive,700);if(id==='paket')packs.pull();if(id==='arena')arena.start();},
  reset(){typed='';free=null;packs.reset();arena.reset();},
  packs:packs.packs,
  test:{createSeason,runRace,teamTable,newBuild,state:()=>st,offer,words,marks,pack:packs.test}
 };
}
