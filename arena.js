// VS arenası: iki üye beşer kartla girer, sırası gelen kartını kapalı koyup bir özellik söyler, kaybedenin beş kartı gider, biri kazananın olur.
// Kurallar ve kapalı kart sunucudadır (supabase/arena.sql). Bu dosya yalnızca ekranı çizer.
import * as cloud from './bulut.js';
import {attributes} from './draft.js';

const key='fpl-arena',wait=24*36e5;
const errors={giris_yok:'Önce Discord ile giriş yap.',deste_bes:'Beş farklı kart seç.',kart_arenada_yok:'Kartlardan biri henüz arenaya eklenmedi, başka kart seç.',album_yok:'Albümün hesabında yok. Paket aç oyununu bir kez açıp tekrar dene.',
 macin_var:'Zaten bir maçın var.',rakip_sensin:'Kendine meydan okuyamazsın.',mac_kapandi:'Bu maç artık açık değil.',davet_baskasina:'Bu davet başka birine.',sira_degil:'Sıra sende değil.',ozellik_kapali:'Bu özellik kullanıldı.',
 kart_yok:'Bu kart artık elinde yok.',sure_dolmadi:'Rakibinin süresi daha dolmadı.',esit:'Albümün eşitlenemedi, bağlantını kontrol edip tekrar dene.'};

export function arenaOyunu(o,packs){
 const {ui,nameOf,later,paint,json,store,cardView,board,area}=o,{esc}=ui;
 let people=new Map(),live=[],recent=[],match=null,hand=null,loaded=false,failed=false,busy=false,error='';
 let deck=[],building=false,join=null,rival=null,chosen=null,quit=false,loop=0;
 const here=()=>area()?.classList.contains('is-arena');
 const me=()=>cloud.ready&&cloud.user()?.known?cloud.user().id:null;
 const who=id=>people.get(id)?.name||'Bir üye';
 const cardOf=k=>packs.find(k.replace('*',''));
 const mine=m=>Boolean(m)&&(m.a===me()||m.b===me()),foeOf=m=>m.a===me()?m.b:m.a;
 const attacker=m=>(m.rounds.length%2===0)===m.first_a?m.a:m.b;
 const turnOf=m=>m.asked==null?attacker(m):attacker(m)===m.a?m.b:m.a;
 // Turu benim gözümden okur.
 const read=(m,r)=>m.a===me()?{my:r.a,their:r.b,x:r.x,y:r.y,t:r.t}:{my:r.b,their:r.a,x:r.y,y:r.x,t:r.t};
 const fresh=m=>Date.now()-Date.parse(m.created_at)<wait;
 const notes=()=>json(key),save=v=>store(key,JSON.stringify({...notes(),...v}));
 const shown=m=>notes().id===m.id?notes().shown||0:0;

 async function refresh(){
  const id=me();
  if(!id)return;
  const before=JSON.stringify([live,recent,match,hand,loaded,failed]);
  try{
   if(!people.size)for(const p of await cloud.members())people.set(p.id,cloud.person(p,nameOf));
   const list=await cloud.arena.list('in.(open,play)',60);
   if(list.some(m=>[m.a,m.b].some(x=>x&&!people.has(x))))for(const p of await cloud.members())people.set(p.id,cloud.person(p,nameOf));
   let next=list.find(mine)||null,done=recent;
   if(!next&&match)next=match.state==='done'?match:await cloud.arena.one(match.id);
   if(next?.state==='cancelled')next=null;
   if(!next){
    done=await cloud.arena.list('eq.done',12);
    // Başka cihazda ya da sen yokken biten son maç bir kez gösterilir.
    const last=done.find(mine);
    if(last&&last.id>(notes().seen||0)&&Date.now()-Date.parse(last.moved_at)<3*wait)next=last;
   }
   const cards=next&&(next.state!=='done'||match?.state!=='done'||!hand)?await cloud.arena.hand(next.id):hand;
   if(me()!==id)return;
   if(next?.state==='done'&&match?.state!=='done'){packs.sync();board();}
   if(match?.id!==next?.id||match?.rounds.length!==next?.rounds.length||match?.asked!==next?.asked)chosen=null;
   live=list;recent=done;match=next;hand=next?cards:null;loaded=true;failed=false;
  }catch(e){console.error(e);failed=true;}
  if(here()&&!busy&&before!==JSON.stringify([live,recent,match,hand,loaded,failed]))paint();
 }
 async function tick(run){
  await refresh();
  if(run!==loop||!here())return;
  later(()=>tick(run),document.hidden?20000:match?.state==='play'?2500:5000);
 }
 const start=()=>{if(me())tick(++loop);};
 cloud.onChange(()=>{if(here()){if(!me()){match=hand=null;loaded=false;}paint();start();}});

 // Bir hamle bitmeden ikincisi gönderilmez.
 async function send(fn){
  if(busy)return;
  busy=true;error='';paint();
  try{await fn();}catch(e){error=errors[e.message]||'Olmadı, bir daha dene.';if(!errors[e.message])console.error(e);}
  await refresh();busy=false;
  if(here())paint('.cta:enabled,[data-play]:enabled');
 }

 /* ---- Görünüm ---- */
 const say=()=>error?`<p class="ar-error" role="alert">${esc(error)}</p>`:'';
 const names=list=>list.map(k=>cardOf(k)).filter(Boolean).map(c=>esc(packs.label(c)+' ('+packs.kind(c)+')')).join(', ');
 const rules=`<details class="pk-odds"><summary>Kurallar</summary><ul class="ar-rules"><li>İki taraf da albümünden beş pilot kartı koyar. Maç bitene kadar bu kartlar arenada durur.</li><li>İlk hamleyi kura belirler, sonra sıra değişir. Sırası gelen bir kartını kapalı koyar ve bir özellik söyler.</li><li>Rakip kartı görmeden, yalnızca özelliği bilerek kendi destesinden cevap verir. Büyük olan turu alır.</li><li>Her kart ve her özellik maçta bir kez kullanılır. Turlar eşitse toplam farka bakılır.</li><li>Kaybedenin beş kartı da albümünden çıkar. Kazananın kartları geri döner, üstüne kaybedenin beş kartından biri kurayla onun olur.</li><li>Berabere biterse herkes kartını geri alır.</li><li>Sırası gelen 24 saat oynamazsa rakibi maçı alabilir.</li></ul></details>`;

 function builder(){
  const s=packs.album(),own=packs.cards().filter(c=>s.cards[c.key]);
  const others=[...people].filter(([id,p])=>id!==me());
  return `<div class="r-head"><h2>${join?esc(who(join.a))+' ile maç için desteni kur':'Desteni kur'}</h2><b>${deck.length} / 5</b></div>
   ${join?`<p class="note">Rakibinin deste gücü ${join.power_a}.</p>`:`<div class="ar-who" role="group" aria-label="Rakip"><button type="button" data-rival="" aria-pressed="${!rival}">Kim gelirse</button>${others.map(([id,p])=>`<button type="button" data-rival="${id}" aria-pressed="${rival===id}">${esc(p.name)}</button>`).join('')}</div>`}
   ${say()}<div class="ar-bar"><p>${deck.length===5?'<strong>Dikkat:</strong> Kaybedersen bu beş kart albümünden silinir.':own.length<5?`Arenaya girmek için beş farklı pilot kartı gerekiyor, sende ${own.length} tane var.`:'Beş farklı kart seç.'}</p><div class="pk-buttons"><button type="button" class="cta" data-act="enter" ${deck.length===5&&!busy?'':'disabled'}>${busy?'Gönderiliyor…':join?'Maça gir':'Meydan oku'}</button><button type="button" class="tk-turn" data-act="lobby">Vazgeç</button></div></div>
   ${own.length?`<div class="ar-pick">${own.map(c=>{const on=deck.includes(c.key);return `<button type="button" data-put="${esc(c.key)}" aria-pressed="${on}" ${deck.length===5&&!on?'disabled':''} aria-label="${esc(packs.label(c)+', '+packs.kind(c))}">${packs.view(c,s.shine[c.key])}${s.cards[c.key]>1?`<b>×${s.cards[c.key]}</b>`:'<b>Tek</b>'}</button>`;}).join('')}</div>`:'<a class="cta" href="#oyunlar/paket">Paket aç</a>'}`;
 }
 function lobby(){
  const open=live.filter(m=>m.state==='open'&&fresh(m)&&(!m.rival||m.rival===me())),playing=live.filter(m=>m.state==='play');
  return `<div class="ar-hero"><div><h2>Kartını ortaya koy</h2><p>Beş kart, beş tur. Kaybedenin kartları silinir, biri kazanana geçer.</p><button type="button" class="cta" data-act="build">Meydan oku</button></div><div class="ar-fan" aria-hidden="true"><i class="pk-back">FPL</i><b>VS</b><i class="pk-back">FPL</i></div></div>${say()}
   <h2>Bekleyen rakipler</h2>${open.length?`<ul class="ar-list">${open.map(m=>`<li class="${m.rival?'is-mine':''}"><div><strong>${esc(who(m.a))}</strong><small>${m.rival?'Sana meydan okudu · ':''}Deste gücü ${m.power_a}</small></div><button type="button" class="cta" data-join="${m.id}">Karşısına çık</button></li>`).join('')}</ul>`:'<p class="note">Şu an bekleyen yok. Meydan oku, ilk gelen rakibin olsun.</p>'}
   ${playing.length?`<h2>Süren maçlar</h2><ul class="ar-list">${playing.map(row).join('')}</ul>`:''}
   ${recent.length?`<h2>Son maçlar</h2><ul class="ar-list">${recent.map(row).join('')}</ul>`:''}${rules}`;
 }
 function row(m){
  const won=(x,y)=>m.rounds.filter(r=>r[x]>r[y]).length,side=(id,n)=>`<span class="${m.winner===id?'is-won':''}">${esc(who(id))}</span>`;
  return `<li class="ar-score">${side(m.a)}<b>${won('x','y')} - ${won('y','x')}</b>${side(m.b)}<small>${m.state==='play'?m.rounds.length+1+'. tur':!m.winner?'Berabere':m.ended==='pes'?'Rakip çekildi':m.ended==='sure'?'Süre doldu':''}</small></li>`;
 }
 function waiting(){
  const old=!fresh(match);
  return `<div class="ar-wait"><h2 role="status">${old?'Davetin süresi doldu':match.rival?esc(who(match.rival))+' bekleniyor':'Rakip bekleniyor'}</h2>${old?'':'<i class="ar-pulse" aria-hidden="true"></i>'}<p>${old?'24 saat içinde kimse gelmedi. Kartlarını geri al.':'Sayfayı kapatabilirsin, rakip gelince maç başlar. Kartların arenada: '+names(hand?.deck||[])+'.'}</p>${say()}
   <div class="pk-buttons">${old?'':'<button type="button" class="cta" data-act="share">Davet linkini kopyala</button>'}<button type="button" class="tk-turn" data-act="leave" ${busy?'disabled':''}>Vazgeç, kartlarımı geri al</button></div></div>${rules}`;
 }
 const strip=m=>`<ol class="dl-tests">${Array.from({length:5},(_,i)=>{const r=m.rounds[i]&&read(m,m.rounds[i]),now=i===m.rounds.length&&m.state==='play';
  return `<li class="${r?r.x>r.y?'is-win':r.x<r.y?'is-lose':'is-tie':now?'is-now':''}"><small>${r?attributes[r.t]:now&&m.asked!=null?attributes[m.asked]:i+1+'. tur'}</small><b>${r?r.x+' - '+r.y:'?'}</b></li>`;}).join('')}</ol>`;
 const tally=m=>{const l=m.rounds.map(r=>read(m,r));return l.filter(r=>r.x>r.y).length+' - '+l.filter(r=>r.x<r.y).length;};
 const face=(m,r)=>`<div class="dl-face ar-face"><div>${packs.view(cardOf(r.my))}<span>Sen</span></div><b>${r.x} - ${r.y}</b><div>${packs.view(cardOf(r.their))}<span>${esc(who(foeOf(m)))}</span></div></div>`;
 function reveal(){
  const m=match,r=read(m,m.rounds.at(-1));
  return `<div class="r-head"><h2 role="status">${attributes[r.t]}: ${r.x>r.y?'bu tur senin':r.x<r.y?'bu tur rakibin':'berabere'}</h2><b>${tally(m)}</b></div>${strip(m)}${face(m,r)}<div class="tk-act"><button type="button" class="cta" data-act="next">${m.state==='done'?'Sonucu gör':'Devam'}</button></div>`;
 }
 function ended(){
  const m=match,won=m.winner===me(),draw=!m.winner,list=names(hand?.deck||[]),prize=m.prize&&cardOf(m.prize);
  return `<div class="ar-end ${won?'is-won':draw?'':'is-lost'}"><h2 role="status">${won?'Kazandın!':draw?'Berabere':'Kaybettin'}</h2><b>${tally(m)}</b><p>${m.ended==='pes'?won?esc(who(foeOf(m)))+' maçtan çekildi. ':'Maçtan çekildin. ':m.ended==='sure'?won?'Rakibin süresi doldu. ':'24 saat içinde oynamadın. ':''}${won?esc(who(foeOf(m)))+' beş kartını kaybetti, seninkiler albümüne döndü.'+(prize?' Bu kart da artık senin:':''):draw?'Herkes kartını geri aldı.':'Giden kartların: '+list+'.'+(prize?' '+esc(who(foeOf(m)))+' bunlardan '+names([m.prize])+' kartını kaptı.':'')}</p>${won&&prize?`<div class="ar-prize">${packs.view(prize,m.prize!==prize.key)}</div>`:''}
   <div class="pk-buttons"><button type="button" class="cta" data-act="again">Yeni maç</button><button type="button" class="tk-turn" data-act="back">Arenaya dön</button></div></div>${strip(m)}`;
 }
 function play(){
  const m=match,foe=esc(who(foeOf(m))),turn=turnOf(m)===me(),attack=m.asked==null,late=!turn&&Date.now()-Date.parse(m.moved_at)>wait,used=m.rounds.map(r=>r.t);
  const cards=(hand?.cards||[]).map(cardOf).filter(Boolean),c=chosen&&cards.find(x=>x.key===chosen),stat=(x,i)=>x.key==='x0'?'??':x.attributes[i];
  const title=turn?attack?c?'Hangi özellikle?':'Sıra sende, kartını seç':`${foe} kartını koydu: ${attributes[m.asked]}`:attack?foe+' kart seçiyor':'Kartın masada, '+foe+' cevap verecek';
  const table=turn&&!attack?`<div class="ar-table"><i class="pk-back">FPL</i><p>Kart kapalı. Destende <b>${attributes[m.asked]}</b> özelliği yüksek olanı koy.</p></div>`
   :!turn&&!attack&&hand?.hidden?`<div class="ar-table">${packs.view(cardOf(hand.hidden))}<p>Söylediğin özellik: <b>${attributes[m.asked]}</b>. Rakibin kartını görmüyor.</p></div>`:'';
  const act=!turn?late?'<button type="button" class="cta" data-act="claim">Rakibin süresi doldu, maçı al</button>':'<i class="ar-pulse" aria-hidden="true"></i>'
   :attack?c?`<div class="ar-attrs" role="group" aria-label="Özellik">${attributes.map((n,i)=>`<button type="button" data-attr="${i}" ${used.includes(i)||busy?'disabled':''}><b>${stat(c,i)}</b>${n}</button>`).join('')}</div>`:''
   :c?`<button type="button" class="cta" data-act="answer" ${busy?'disabled':''}>${esc(packs.label(c))} ile cevap ver</button>`:'';
  return `<div class="r-head"><h2 role="status">${title}</h2><b>${tally(m)}</b></div>${strip(m)}${say()}${table}${act?`<div class="ar-act">${act}</div>`:''}
   <div class="ar-hand">${cards.map(x=>`<button type="button" data-play="${esc(x.key)}" aria-pressed="${chosen===x.key}" ${turn&&!busy?'':'disabled'} aria-label="${esc(packs.label(x))}">${packs.view(x,false,turn&&!attack?[m.asked]:null)}</button>`).join('')}</div>
   <p class="note">Rakibin: <b>${foe}</b>, deste gücü ${m.a===me()?m.power_b:m.power_a}. Seninki ${m.a===me()?m.power_a:m.power_b}.</p><button type="button" class="tk-turn ar-quit" data-act="${quit?'leave':'quit'}" ${busy?'disabled':''}>${quit?'Eminim, kartlarımı kaybedeceğim':'Pes et'}</button>${rules}`;
 }
 function view(){
  if(!cloud.ready)return '<p class="note">Arena şu an kapalı.</p>';
  if(!me())return `<div class="ar-hero"><div><h2>Kartını ortaya koy</h2><p>Beş kart, beş tur, gerçek rakip. Kaybedenin kartları silinir, biri kazanana geçer.</p>${cloud.user()||cloud.status().busy?'<p>Hesabın yükleniyor…</p>':'<button type="button" class="cta" data-login>Discord ile giriş yap</button>'}</div><div class="ar-fan" aria-hidden="true"><i class="pk-back">FPL</i><b>VS</b><i class="pk-back">FPL</i></div></div>${rules}`;
  if(!loaded)return failed?'<p class="ar-error" role="alert">Arenaya bağlanılamadı, birazdan yeniden denenecek.</p>':'<p class="note" role="status">Arena yükleniyor…</p>';
  if(match){
   if(match.state==='open')return waiting();
   if(match.rounds.length>shown(match))return reveal();
   return match.state==='done'?ended():play();
  }
  return building?builder():lobby();
 }
 const leaveEnd=()=>{save({seen:match.id});match=hand=null;recent=[];};
 function click(b){
  const d=b.dataset;
  if(d.act==='build'){building=true;join=null;deck=[];error='';return paint('[data-put]');}
  if(d.act==='lobby'){building=false;join=null;error='';return paint('[data-act=build]');}
  if(d.join){join=live.find(m=>m.id===+d.join);building=Boolean(join);deck=[];error='';return paint('[data-put]');}
  if(d.rival!=null){rival=d.rival||null;return paint(`[data-rival="${d.rival}"]`);}
  if(d.put){deck=deck.includes(d.put)?deck.filter(k=>k!==d.put):[...deck,d.put].slice(0,5);return paint(deck.length===5?'[data-act=enter]':`[data-put="${CSS.escape(d.put)}"]`);}
  if(d.act==='enter')return send(async()=>{
   if(!await packs.sync())throw Error('esit');
   // Cevap yolda kaybolsa bile albüm sunucudaki haline getirilir.
   try{if(join)await cloud.arena.join(join.id,deck);else await cloud.arena.open(deck,rival);}finally{await packs.sync();}
   building=false;join=rival=null;deck=[];quit=false;
  });
  if(d.act==='share')return navigator.clipboard.writeText('FPL VS arenasında rakip arıyorum. Beş kart, kaybedenin kartları silinir.\n'+location.origin+location.pathname+'#oyunlar/arena').then(()=>{b.textContent='Kopyalandı';},()=>{b.textContent='Tarayıcı izin vermedi';});
  if(d.play){error='';chosen=chosen===d.play?null:d.play;return paint(chosen?'.ar-act button:enabled':`[data-play="${CSS.escape(d.play)}"]`);}
  if(d.attr!=null){const c=chosen;return send(()=>cloud.arena.attack(match.id,c,+d.attr));}
  if(d.act==='answer'){const c=chosen;return send(()=>cloud.arena.answer(match.id,c));}
  if(d.act==='next'){save({id:match.id,shown:match.rounds.length});return paint('.tk-act button,.cta,[data-play]:enabled');}
  if(d.act==='quit'){quit=true;return paint('[data-act=leave]');}
  if(d.act==='leave')return send(async()=>{quit=false;await cloud.arena.leave(match.id);await packs.sync();});
  if(d.act==='claim')return send(()=>cloud.arena.claim(match.id));
  if(d.act==='back'||d.act==='again'){leaveEnd();building=d.act==='again';deck=[];paint('[data-act=build],[data-put]');return refresh();}
 }
 // Oyunlar sayfasındaki kutuda sıranın geldiğini söyler.
 async function news(box){
  if(!box||!me())return;
  try{
   const list=await cloud.arena.list('in.(open,play)',60),m=list.find(mine),calls=list.filter(x=>x.state==='open'&&fresh(x)&&(!x.rival||x.rival===me()));
   const text=m?m.state==='open'?'Rakip bekliyorsun':turnOf(m)===me()?'Sıra sende!':'Rakibin oynuyor':calls.some(x=>x.rival)?'Sana meydan okundu!':calls.length?calls.length+' rakip bekliyor':'';
   if(text&&box.isConnected){box.textContent=text;box.classList.toggle('is-hot',/!$/.test(text));}
  }catch(e){console.error(e);}
 }
 return {view,click,start,news,reset(){building=false;join=null;deck=[];error='';quit=false;chosen=null;loop++;}};
}
