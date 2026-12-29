// Tahmin Ligi arayüzü: her yarışın ilk 10'u ve dört soru. Hesaplar tahmin-puan.js, ortak kayıt bulut.js içinde.
import * as T from './tahmin-puan.js';
import {pilots,assets,form,past,currentRound,lockOf} from './fantasy-puan.js';
import {seasonRoster} from './roster.js';
import * as cloud from './bulut.js';
import {load,save,myPilot} from './pilotum.js';

const storeKey='fpl-tahmin-ligi',draftKey='fpl-tahmin-taslak';
const read=()=>{try{const s=JSON.parse(load(storeKey));return s&&typeof s.entries==='object'?s:{entries:{}};}catch{return {entries:{}};}};
const day=new Intl.DateTimeFormat('tr-TR',{timeZone:'Europe/Istanbul',day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'});
const blank=()=>({o:[],p:'',f:'',c:'',n:''});
const outName=key=>T.outs.find(o=>o[0]===key)?.[1]??key;

export function tahminLigi(ui){
 const {esc,nameOf,portrait,raceFlag,heading}=ui;
 let store=read(),draft=null,message='',people=null,error='',root=null,view={tab:'',arg:''},timer;
 const label=id=>assets.has(id)?nameOf(assets.get(id).name):seasonRoster.find(p=>p.id===id)?.displayName||'Ayrılan pilot';
 const face=id=>assets.has(id)?portrait(assets.get(id).pilot,'b-face'):'<span class="b-face"></span>';
 const color=id=>ui.currentTeam(assets.get(id)?.team)?.color||'#8c93a4';
 const byForm=()=>pilots.toSorted((a,b)=>(form(b.id)??0)-(form(a.id)??0));
 const byName=()=>pilots.toSorted((a,b)=>label(a.id).localeCompare(label(b.id),'tr'));
 const opened=()=>T.rounds.filter(e=>Date.now()>=lockOf(e)||e.completed);
 const isOpen=e=>e.completed||Date.now()>=lockOf(e);
 const persist=()=>save(storeKey,JSON.stringify(store));
 const countdown=lock=>{
  const s=Math.max(0,Math.ceil((lock-Date.now())/1000)),d=Math.floor(s/86400),h=Math.floor(s/3600)%24,m=Math.floor(s/60)%60;
  return d?d+' gün '+h+' saat':h?h+' saat '+m+' dk':m+' dk '+String(s%60).padStart(2,'0')+' sn';
 };
 const same=(a,b)=>a&&b&&JSON.stringify([a.o,a.p,a.f,a.c,a.n])===JSON.stringify([b.o,b.p,b.f,b.c,b.n]);

 function startDraft(e){
  let kept=null;
  try{const d=JSON.parse(load(draftKey));if(d?.event===e.id&&Array.isArray(d.pick?.o))kept=d.pick;}catch{}
  const from=kept||store.entries[e.id];
  draft={...blank(),...(from?structuredClone(from):{})};
  draft.o=draft.o.filter(id=>assets.has(id)).slice(0,10);
  for(const key of ['p','f','c'])if(draft[key]&&!assets.has(draft[key]))draft[key]='';
 }
 const keepDraft=e=>save(draftKey,same(draft,store.entries[e.id])?null:JSON.stringify({event:e.id,pick:draft}));

 /* ---- Tahminim ---- */
 function slot(i){
  const id=draft.o[i];
  if(!id)return `<li class="is-open${i===draft.o.length?' is-turn':''}"><b>${i+1}</b><span>${i===draft.o.length?'Sıradaki seçimin':''}</span></li>`;
  const n=esc(label(id));
  return `<li class="t-pick" style="--team:${color(id)}"><b>${i+1}</b>${face(id)}<strong>${n}</strong>
   <span class="t-move"><button type="button" data-do="up" data-i="${i}" ${i?'':'disabled'} aria-label="${n} bir sıra yukarı">▲</button><button type="button" data-do="down" data-i="${i}" ${i<draft.o.length-1?'':'disabled'} aria-label="${n} bir sıra aşağı">▼</button><button type="button" data-do="drop" data-i="${i}" aria-label="${n} listeden çıkar">×</button></span></li>`;
 }
 function question([key,name,text,points]){
  if(key==='n')return `<fieldset class="t-ask"><legend>${name}</legend><p>${text}</p><div class="calc-tabs">${T.outs.map(([v,t])=>`<button type="button" data-do="outs" data-v="${v}" aria-pressed="${draft.n===v}">${t}</button>`).join('')}</div><em>${points} puan</em></fieldset>`;
  return `<div class="t-ask" style="--team:${draft[key]?color(draft[key]):'var(--line)'}">${draft[key]?face(draft[key]):''}<label for="t-${key}">${name}</label><p>${text}</p><select id="t-${key}" data-q="${key}"><option value="">Pilot seç</option>${byName().map(p=>`<option value="${p.id}" ${draft[key]===p.id?'selected':''}>${esc(label(p.id))}</option>`).join('')}</select><em>${points} puan</em></div>`;
 }
 function myPage(){
  const round=currentRound();
  if(!round)return '<p>Sezon tamamlandı. Son durum Lig sekmesinde.</p>';
  const {event:e,lock,locked}=round,saved=store.entries[e.id];
  if(locked)return saved?`<h2>${esc(e.name)} tahminin kilitli</h2>${card(saved,e)}`:`<h2>${esc(e.name)} tahminleri kilitlendi</h2><p>Bu yarış için tahmin göndermemiştin. Sonuç siteye girilince sıradaki yarış açılır.</p>`;
  if(!draft)startDraft(e);
  const full=draft.o.length===10,left=T.questions.filter(([k])=>!draft[k]).length,done=T.complete(draft),isSaved=same(draft,saved);
  const state=!full?(10-draft.o.length)+' pilot daha seç.':left?left+' soru kaldı.':isSaved?e.name+' tahminin kayıtlı. Kilide kadar değiştirebilirsin.':'Tahminin hazır, kaydetmeyi unutma.';
  return `<div class="f-facts t-facts"><div><small>Seçilen pilot</small><b>${draft.o.length} / 10</b></div><div><small>Cevaplanan soru</small><b>${4-left} / 4</b></div><div><small>En fazla puan</small><b>${T.maxPoints}</b></div><div><small>Kilide kalan</small><b data-lock="${lock}">${countdown(lock)}</b></div></div>
  <div class="t-layout"><section aria-label="İlk 10"><h2>Yarışı ilk 10’da kim bitirir?</h2><ol class="calc-slots t-slots">${Array.from({length:10},(_,i)=>slot(i)).join('')}</ol>
   ${full?'':`<h3 class="calc-ask">${draft.o.length+1}. sıraya kimi yazıyorsun?</h3><div class="calc-pool">${byForm().filter(p=>!draft.o.includes(p.id)).map(p=>`<button type="button" data-do="add" data-id="${p.id}" style="--team:${color(p.id)}">${face(p.id)}<span>${esc(label(p.id))}</span></button>`).join('')}</div>`}</section>
  <section aria-label="Sorular"><h2>Dört soru</h2><div class="t-asks">${T.questions.map(question).join('')}</div></section></div>
  <div class="f-save"><p role="status">${esc(message||state)}</p><div><button type="button" class="cta" data-do="save" ${done&&!isSaved?'':'disabled'}>${isSaved?'Kaydedildi':'Tahmini kaydet'}</button><button type="button" class="f-soft" data-do="fill">Kalanı forma göre doldur</button>${isSaved?'<button type="button" class="f-soft" data-do="share">Metni kopyala</button>':''}${draft.o.length||left<4?'<button type="button" class="f-soft" data-do="clear">Temizle</button>':''}</div></div>
  ${cloud.ready&&!cloud.user()?'<p class="note">Tahminin lig tablosunda görünmesi için <button type="button" class="f-link" data-login>Discord ile giriş yap</button>. Girişten önce kaydettiğin tahmin hesabına taşınır.</p>':'<p class="note">Rakiplerin tahminleri, sıralama başlayınca herkese açılır.</p>'}`;
 }

 /* ---- Tahmin kartı ve sonuç ---- */
 function card(p,e){
  const s=T.score(p,e),t=T.truth(e);
  const line=r=>{
   const text=!s?.raced?'':r.mark==='exact'?'Tam yerinde':r.mark==='near'?'Bir sıra yanında, P'+(r.at+1):r.mark==='hit'?'İlk 10’da, P'+(r.at+1):'İlk 10’a giremedi';
   return `<li class="${r.mark?'is-'+r.mark:''}" style="--team:${color(r.id)}"><b>${r.i+1}</b>${face(r.id)}<strong>${esc(label(r.id))}</strong><span>${text}${r.points?` <b>+${r.points}</b>`:''}</span></li>`;
  };
  const rows=s?s.rows:p.o.map((id,i)=>({id,i,mark:'',points:0}));
  const asks=T.questions.map(([key,name,,points])=>{
   const q=s?.asked.find(x=>x.key===key),show=v=>key==='n'?outName(v):label(v);
   return `<li class="${q?.right==null?'':q.right?'is-exact':'is-miss'}"><small>${name}</small><strong>${esc(show(p[key]))}</strong><span>${q?.right==null?points+' puan':q.right?'Doğru <b>+'+points+'</b>':'Doğrusu '+esc(q.answer.map(show).join(', '))}</span></li>`;
  }).join('');
  return `${s?`<div class="t-total"><p><b>${s.total}</b><span>${s.final?'puan':'geçici puan'}</span></p>${s.raced?`<ul><li><b>${s.hits} / 10</b> pilot doğru <i>+${s.base}</i></li><li><b>${s.exact}</b> tanesi tam yerinde, yer puanı <i>+${s.place}</i></li><li>Sorulardan <i>+${s.extra}</i></li></ul>`:'<p class="note">Sıralama sonucu geldi, kalan puanlar yarıştan sonra eklenecek.</p>'}</div>`:'<p class="note">Puanlar, sonuçlar siteye girilince burada görünür.</p>'}
  <div class="t-layout"><ol class="calc-compare t-compare">${rows.map(line).join('')}</ol><ul class="t-answers">${asks}</ul></div>${t?.o&&t.finished<10?`<p class="note">Bu yarışı ${t.finished} pilot bitirdi. Listenin kalanı, yarışı en son bırakanlarla tamamlandı.</p>`:''}`;
 }

 /* ---- Lig ---- */
 function table(){
  const u=cloud.ready&&cloud.user(),mine=myPilot(),who=u&&cloud.person({name:u.name,pilot_id:u.pilot,boss_team:u.boss},nameOf);
  const me={id:u?u.id:'me',name:who?who.name:mine&&assets.has(mine)?label(mine):'Sen',owner:who?who.tag:'Bu tarayıcı',entries:store.entries,me:true};
  const others=(people||[]).filter(m=>m.id!==me.id).map(m=>{const w=cloud.person(m,nameOf);return {id:m.id,name:w.name,owner:w.tag,entries:m.entries};});
  return [...(Object.keys(store.entries).length?[me]:[]),...others,...T.bots.map(b=>({...b,entries:T.botEntries(b),bot:true}))]
   .map(p=>({...p,s:T.season(p.entries)}))
   .sort((a,b)=>b.s.total-a.s.total||b.s.hits-a.s.hits||b.s.exact-a.s.exact||(b.me?1:0)-(a.me?1:0)||a.name.localeCompare(b.name,'tr'));
 }
 function leaguePage(){
  const list=table(),scored=list.some(p=>p.s.last),picked=list.find(p=>p.id===view.arg);
  let rank=0;
  const key=p=>[p.s.total,p.s.hits,p.s.exact].join();
  return `${Object.keys(store.entries).length?'':'<p>Tabloya girmek için <a class="f-link" href="#tahminler">ilk tahminini yap</a>.</p>'}
  <div class="table-wrap"><table class="f-table"><thead><tr><th>Sıra</th><th>Tahminci</th><th>Son yarış</th><th>Bildiği pilot</th><th>Toplam</th></tr></thead><tbody>${list.map((p,i)=>{
   if(!i||key(p)!==key(list[i-1]))rank=i+1;
   return `<tr class="${p.me?'is-me':''}"><td>${scored?rank:'—'}</td><td><a href="#tahminler/lig/${encodeURIComponent(p.id)}"><strong>${esc(p.name)}</strong><small>${esc(p.owner)}</small></a></td><td>${p.s.last?p.s.last.s.total:'—'}</td><td>${p.s.races?p.s.hits+' / '+p.s.races*10:'—'}</td><td class="points">${p.s.total}</td></tr>`;
  }).join('')}</tbody></table></div>
  <p class="note">${scored?'Puanlar eşitse daha çok pilot bilen, o da eşitse daha çok pilotu tam yerine yazan üstte yer alır.':'İlk puanlar '+esc(currentRound()?.event.name||'')+' yarışından gelecek.'+(currentRound()?.locked?'':' Diğer tahminciler, sıralama başlayınca tabloda görünür.')}</p>
  ${picked?personPage(picked):''}
  ${cloud.ready&&!cloud.user()?'<p class="note">Tabloda görünmek için <button type="button" class="f-link" data-login>Discord ile giriş yap</button>.</p>':''}`;
 }
 function personPage(p){
  const list=p.s.list.filter(x=>p.me||isOpen(x.e)).toReversed();
  return `<section class="f-person t-person"><h2>${esc(p.name)}</h2>${list.map(({e,p:pick})=>`<h3>${raceFlag(e)}${esc(e.name)}</h3>${card(pick,e)}`).join('')||'<p>Tahmini, sıralama başlayınca açılır.</p>'}</section>`;
 }

 /* ---- Yarışlar ---- */
 function racePage(){
  const list=opened(),e=list.find(x=>x.id===view.arg)||list.at(-1),t=T.truth(e);
  const all=table().filter(p=>p.entries[e.id]),humans=all.filter(p=>!p.bot),voters=humans.length?humans:all;
  const scored=all.map(p=>({...p,r:T.score(p.entries[e.id],e)})).filter(p=>p.r).sort((a,b)=>b.r.total-a.r.total);
  const votes=pilots.map(p=>({id:p.id,n:voters.filter(v=>v.entries[e.id].o.includes(p.id)).length})).filter(v=>v.n).sort((a,b)=>b.n-a.n||(form(b.id)??0)-(form(a.id)??0));
  return `<nav class="insight-tabs" aria-label="Yarış seç">${list.map(x=>`<a href="#tahminler/yarislar/${x.id}" ${x===e?'aria-current="page"':''}>${raceFlag(x)}${esc(x.name)}</a>`).join('')}</nav>
  <div class="t-layout"><section><h2>${scored.length?'Yarışın kâhinleri':'Tahmin yapanlar'}</h2><table class="f-table"><tbody>${(scored.length?scored:all).map((p,i)=>`<tr class="${p.me?'is-me':''}"><td>${scored.length?i+1:'·'}</td><td><a href="#tahminler/lig/${encodeURIComponent(p.id)}"><strong>${esc(p.name)}</strong><small>${esc(p.owner)}</small></a></td><td class="points">${p.r?p.r.total:'—'}</td></tr>`).join('')}</tbody></table></section>
  <section><h2>Lig kime güvendi?</h2><p class="note">${humans.length?humans.length+' tahminin':'Yapay rakiplerin'} ilk 10 listelerinde yer alan pilotlar.</p><ol class="t-votes">${votes.map(v=>`<li style="--team:${color(v.id)};--w:${v.n/voters.length*100}%" class="${t?.o?t.o.includes(v.id)?'is-in':'is-out':''}">${face(v.id)}<strong>${esc(label(v.id))}</strong><i></i><b>%${Math.round(v.n/voters.length*100)}</b></li>`).join('')}</ol>${t?.o?'<p class="note">Soluk görünenler yarışta ilk 10’a giremedi.</p>':''}</section></div>`;
 }

 /* ---- Puanlama ---- */
 function rulesPage(){
  const e=past.at(-1),sample=T.favourites(e.round),t=T.truth(e),max=T.hitPoints[10];
  return `<div class="t-layout t-rules"><section><h2>Kaç pilotu bildin?</h2><p>Asıl puan buradan gelir. İlk 10’a yazdığın pilot yarışı ilk 10’da bitirirse bilmiş sayılırsın, sırası önemli değildir.</p>
   <ol class="t-steps">${T.hitPoints.slice(1).map((n,i)=>`<li style="--h:${n/max}"><b>${n}</b><i></i><span>${i+1}</span></li>`).join('')}</ol></section>
  <section><h2>Yerini de tutturursan</h2><table class="f-table"><tbody><tr><td>Tam yerinde</td><td class="points">+${T.exactPoints}</td></tr><tr><td>Bir sıra yanında</td><td class="points">+${T.nearPoints}</td></tr></tbody></table><p class="note">Birinciyi bilmek de yedinciyi bilmek de aynı puan.</p>
   <h2>Dört soru</h2><table class="f-table"><tbody>${T.questions.map(([,name,text,points])=>`<tr><td><strong>${name}</strong><small>${text}</small></td><td class="points">+${points}</td></tr>`).join('')}</tbody></table></section></div>
  <section class="t-notes"><h2>Bilmen gerekenler</h2><ul><li>Tahmin, sıralama turları başlayınca kilitlenir. O ana kadar istediğin kadar değiştirebilirsin.</li><li>Yarışı 10’dan az pilot bitirirse liste, yarışı en son bırakan pilotlarla tamamlanır. Diskalifiye olan pilot listeye girmez.</li><li>En çok yükselen, starttaki yerine göre en çok sıra kazanıp yarışı bitiren pilottur. Eşitlikte hepsi doğru sayılır.</li><li>Sprint tahmine girmez, yalnızca pazar yarışı sayılır.</li><li>Bir yarıştan alınabilecek en yüksek puan ${T.maxPoints}.</li></ul></section>
  <section class="t-sample"><h2>Örnek: ${esc(e.name)}</h2><p class="note">Yapay rakip “Formda” bu yarışı önceki sonuçlara bakarak tahmin etseydi ne alırdı? Bu puanlar lige sayılmaz.</p>${t?.o?card(sample,e):''}</section>`;
 }

 function html(){
  const round=currentRound(),tabs=[['','Tahminim'],['lig','Lig'],...(opened().length?[['yarislar','Yarışlar']]:[]),['puanlama','Puanlama']];
  if(view.tab==='yarislar'&&!opened().length)view.tab='';
  const body=view.tab==='lig'?leaguePage():view.tab==='yarislar'?racePage():view.tab==='puanlama'?rulesPage():myPage();
  return `<div class="f-head">${heading('Tahmin Ligi',round?round.event.name+' GP · Tahminler '+day.format(round.lock)+(round.locked?' itibarıyla kilitlendi':' itibarıyla kilitlenir'):'Sezon tamamlandı','2. SEZON',round?.event)}</div>
  <nav class="insight-tabs f-tabs" aria-label="Tahmin Ligi bölümleri">${tabs.map(([id,name])=>`<a href="#tahminler${id?'/'+id:''}" ${view.tab===id?'aria-current="page"':''}>${name}</a>`).join('')}</nav>
  <div class="f-body">${error&&view.tab!=='puanlama'?`<p role="alert">${esc(error)}</p>`:''}${body}</div>`;
 }
 function page(tab='',arg=''){
  view={tab:['lig','yarislar','puanlama'].includes(tab)?tab:'',arg};
  message='';store=read();
  return '<div class="fantasy tahminler">'+html()+'</div>';
 }
 function refresh(focus){
  if(!root?.isConnected)return;
  root.innerHTML=html();
  if(focus)root.querySelector(focus)?.focus({preventScroll:true});
 }

 async function sync(){
  if(!cloud.ready)return;
  const who=cloud.user()?.id;
  try{
   const list=await cloud.predictions();
   if(cloud.user()?.id!==who)return;
   people=list;error='';
   if(who){
    // Hesapta geçerli olan sunucudaki tahmindir. Girişten önce kaydedilen tahmin, kilit geçmediyse hesaba taşınır.
    const round=currentRound(),id=round&&!round.locked?round.event.id:null,entries={...list.find(m=>m.id===who)?.entries},local=id&&store.entries[id];
    if(local&&T.complete(local)&&(!entries[id]||store.pending)){await cloud.savePrediction(id,local);entries[id]=local;}
    store={entries};persist();
    if(round&&!load(draftKey))draft=null;
   }
  }catch(e){console.error(e);error='Ortak tablo şu an yüklenemedi. Tahminin bu tarayıcıda duruyor.';}
  refresh();
 }
 async function submit(e){
  if(currentRound()?.event!==e||Date.now()>=lockOf(e)){message='Tahminler kilitlendi, değişiklik kaydedilemedi.';return;}
  store.entries[e.id]=structuredClone(draft);persist();save(draftKey,null);
  if(!cloud.ready||!cloud.user()){message='Bu tarayıcıya kaydedildi. Lige girmesi için giriş yap.';return;}
  try{await cloud.savePrediction(e.id,draft);delete store.pending;persist();message='Tahminin lige gönderildi.';}
  catch(err){console.error(err);store.pending=true;persist();message='Bu tarayıcıya kaydedildi ama lige gönderilemedi. Birazdan tekrar dene.';}
 }
 const swap=(i,j)=>{[draft.o[i],draft.o[j]]=[draft.o[j],draft.o[i]];};
 async function onClick(ev){
  const b=ev.target.closest('button[data-do]'),e=currentRound()?.event;
  if(!b||!e)return;
  const what=b.dataset.do,i=+b.dataset.i;
  let focus=`[data-do="${what}"]`;
  message='';
  if(what==='add'){if(draft.o.length<10&&!draft.o.includes(b.dataset.id))draft.o.push(b.dataset.id);focus='[data-do="add"]';}
  if(what==='drop')draft.o.splice(i,1);
  if(what==='up'&&i>0){swap(i,i-1);focus=`[data-do="${i-1?'up':'down'}"][data-i="${i-1}"]`;}
  if(what==='down'&&i<draft.o.length-1){swap(i,i+1);focus=`[data-do="${i+1<draft.o.length-1?'down':'up'}"][data-i="${i+1}"]`;}
  if(what==='outs'){draft.n=b.dataset.v;focus=`[data-v="${b.dataset.v}"]`;}
  if(what==='clear')draft=blank();
  if(what==='fill'){
   const f=T.favourites(e.round);
   for(const id of [...f.o,...byForm().map(p=>p.id)])if(draft.o.length<10&&!draft.o.includes(id))draft.o.push(id);
   for(const k of ['p','f','c','n'])draft[k]||=f[k];
   message='Son yarışlara göre dolduruldu, istediğini değiştir.';
  }
  if(what==='share'){
   const text='FPL Tahmin Ligi · '+e.name+' GP\n'+draft.o.map((id,n)=>(n+1)+'. '+label(id)).join('\n')+'\n'+T.questions.map(([k,n])=>n+': '+(k==='n'?outName(draft[k]):label(draft[k]))).join('\n')+'\n'+location.origin+location.pathname+'#tahminler';
   try{await navigator.clipboard.writeText(text);message='Metin kopyalandı.';}catch{message='Tarayıcı kopyalamaya izin vermedi.';}
  }
  if(what==='save'){b.disabled=true;await submit(e);}
  else if(what!=='share')keepDraft(e);
  refresh(focus);
 }
 function onInput(ev){
  const k=ev.target.dataset.q,e=currentRound()?.event;
  if(!k||!e)return;
  draft[k]=ev.target.value;message='';keepDraft(e);refresh('#t-'+k);
 }
 function bind(main){
  clearInterval(timer);
  root=main.querySelector('.tahminler');
  if(!root)return;
  root.addEventListener('click',onClick);root.addEventListener('change',onInput);
  timer=setInterval(()=>{
   if(!root.isConnected)return clearInterval(timer);
   const el=root.querySelector('[data-lock]');
   if(!el)return;
   if(Date.now()>=+el.dataset.lock){people=null;refresh();sync();}else el.textContent=countdown(+el.dataset.lock);
  },1000);
  if(cloud.ready&&!people)sync();
 }
 cloud.onChange(()=>{people=null;if(root?.isConnected)sync();});

 // Ana sayfa bloğu
 function block(){
  const round=currentRound();
  if(!round)return '';
  const {event:e,lock,locked}=round,saved=read().entries,pick=saved[e.id],season=T.season(saved),last=season.last;
  const text=locked?(pick?'Tahminin kilitli, puanın sonuçlarla gelecek.':'Bu yarışın tahminleri kilitlendi.'):pick?'Tahminin hazır. '+day.format(lock)+' saatine kadar değiştirebilirsin.':'İlk 10’u yaz, dört soruyu cevapla. Ne kadar çok pilot bilirsen o kadar çok puan.';
  return `<section class="shell t-home" aria-label="Tahmin Ligi"><div class="t-home-card"><div><h2>${raceFlag(e)}${esc(e.name)} tahminin ${pick?'hazır':'ne'}${pick?'':'?'}</h2><p>${text}${last?` ${esc(last.e.name)} yarışından ${last.s.total} puan aldın.`:''}</p>
   <div class="f-home-links"><a class="cta" href="#tahminler">${pick||locked?'Tahminime git':'İlk 10’u tahmin et'}</a><a class="f-soft" href="#tahminler/lig">Tahmin tablosu</a></div></div>
   <ol class="t-home-list" aria-hidden="true">${Array.from({length:10},(_,i)=>{const id=pick?.o[i];return `<li style="--team:${id?color(id):'var(--line)'}"><b>${i+1}</b>${id?face(id):'<i>?</i>'}</li>`;}).join('')}</ol></div></section>`;
 }
 return {page,bind,block};
}
