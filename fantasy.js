// FPL Fantasy arayüzü. Hesaplar fantasy-puan.js içinde, ortak lig bulut.js üzerinden.
import * as F from './fantasy-puan.js';
import * as cloud from './bulut.js';
import {load,save,myPilot} from './pilotum.js';

const storeKey='fpl-fantasy';
const tabs=[['','Kadrom'],['lig','Lig'],['piyasa','Piyasa'],['etaplar','Etaplar'],['kurallar','Kurallar']];
const empty=()=>({d:[],r:null,t:[],c:null,chip:null});
const read=()=>{try{const s=JSON.parse(load(storeKey));return s&&typeof s.entries==='object'?s:{team:'',entries:{}};}catch{return {team:'',entries:{}};}};
const one=n=>n.toLocaleString('tr-TR',{minimumFractionDigits:1,maximumFractionDigits:1});
const day=new Intl.DateTimeFormat('tr-TR',{timeZone:'Europe/Istanbul',day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'});

export function fantasy(ui){
 const {esc,nameOf,portrait,teamLogo,raceFlag,heading}=ui;
 let store=read(),draft=null,kind='p',sort='price',query='',message='',league=null,leagueError='',root=null,view={tab:'',arg:''},timer;
 const title=a=>a.kind==='t'?a.name:nameOf(a.name);
 const color=a=>ui.currentTeam(a.team)?.color||'#8c93a4';
 const face=(a,cls='b-face')=>a.kind==='t'?teamLogo(a.car):portrait(a.pilot,cls);
 const asset=id=>F.assets.get(id)||{id,kind:id.startsWith('t:')?'t':'p',name:id.replace('t:',''),team:'',gone:true};
 const label=id=>{const a=asset(id);return a.gone&&a.kind==='p'?'Ayrılan pilot':title(a);};
 const last=()=>F.past.at(-1);
 const now=()=>F.currentRound();

 function mine(){return F.walk(store.entries,now()?.event.round);}
 function context(){
  const round=now();
  if(!round)return null;
  const walked=mine(),entry=walked.history.at(-1),before=entry.before;
  return {...round,before,walked,saved:store.entries[round.event.id],play:entry.play};
 }
 function startDraft(){
  const c=context();
  const from=c?.saved||c?.before.squad;
  draft=from?{...empty(),...structuredClone(from),chip:c.saved?.chip??null}:empty();
 }
 const same=(a,b)=>a&&b&&JSON.stringify([a.d.toSorted(),a.r,a.t.toSorted(),a.c,a.chip??null])===JSON.stringify([b.d.toSorted(),b.r,b.t.toSorted(),b.c,b.chip??null]);
 function figures(c){
  const spent=F.cost(draft,c.event.round),limitless=draft.chip==='sinirsiz';
  const count=c.before.squad?F.moves(c.before.squad,draft):0;
  const open=!c.before.squad||limitless||draft.chip==='joker';
  return {spent,left:c.before.budget-spent,limitless,count,open,extra:open?0:Math.max(0,count-c.before.free)};
 }
 const slots=()=>({p:draft.d.length<5||!draft.r,t:draft.t.length<2});

 function nav(){
  return '<nav class="insight-tabs f-tabs" aria-label="Fantasy bölümleri">'+tabs.map(([id,name])=>`<a href="#fantasy${id?'/'+id:''}" ${view.tab===id?'aria-current="page"':''}>${name}</a>`).join('')+'</nav>';
 }
 function account(){
  if(!cloud.ready)return '';
  const u=cloud.user();
  if(!u)return '<button type="button" class="cta f-login" data-do="login">Discord ile gir</button>';
  const p=u.pilot&&F.assets.get(u.pilot);
  return `<div class="f-account">${p?portrait(p.pilot,'b-face'):''}<div><strong>${esc(p?title(p):u.name)}</strong><button type="button" data-do="logout">Çıkış yap</button></div></div>`;
 }
 function claimBox(){
  const u=cloud.ready&&cloud.user();
  if(!u||u.pilot)return '';
  const nick=cloud.discordNick();
  return `<div class="f-claim"><p>${nick?.member===false?'Discord hesabın FPL sunucusunda görünmüyor.':'Discord adından pilotunu bulamadık.'} Hangi pilotsun?</p><select data-do="claim" aria-label="Pilotunu seç"><option value="">Pilot seç</option>${F.pilots.map(p=>`<option value="${p.id}">${esc(title(p))}</option>`).join('')}</select><small>Yarışmıyorsan boş bırak, yine oynayabilirsin.</small></div>`;
 }
 const countdown=lock=>{
  const s=Math.max(0,Math.ceil((lock-Date.now())/1000)),d=Math.floor(s/86400),h=Math.floor(s/3600)%24,m=Math.floor(s/60)%60;
  return d?d+' gün '+h+' saat':h?h+' saat '+m+' dk':m+' dk '+String(s%60).padStart(2,'0')+' sn';
 };

 function card(id,role,i){
  if(!id){
   const text=role==='t'?'Takım seç':role==='r'?'Yedek seç':'Pilot seç';
   return `<button type="button" class="f-card is-empty${role==='t'?' is-car':''}" data-do="fill" data-kind="${role==='t'?'t':'p'}"><b aria-hidden="true">+</b>${text}</button>`;
  }
  const a=asset(id),captain=draft.c===id,price=F.priceAt(id,now().event.round),f=F.form(id);
  return `<article class="f-card${role==='t'?' is-car':''}${captain?' is-captain':''}" style="--team:${color(a)}">
   <button type="button" class="f-open" data-do="info" data-id="${esc(id)}" aria-label="${esc(label(id))} ayrıntıları">${a.kind==='t'?(a.gone?'':`<img class="f-car" src="${esc(a.car.car)}" alt="">`):a.gone?'':portrait(a.pilot,'f-face')}
   <strong>${esc(label(id))}</strong><small>${F.money(price)} · form ${one(f??0)}</small></button>
   ${role==='d'?`<button type="button" class="f-cap" data-do="captain" data-id="${esc(id)}" aria-pressed="${captain}" title="${captain?'Kaptan':'Kaptan yap'}" aria-label="${esc(label(id))} · ${captain?'Kaptan':'Kaptan yap'}">${captain?(draft.chip==='kaptan3'?'3×':'2×'):'K'}</button>`:''}
   <button type="button" class="f-drop" data-do="drop" data-id="${esc(id)}" aria-label="${esc(label(id))} kadrodan çıkar">×</button></article>`;
 }
 function market(c){
  const f=figures(c),room=slots(),round=c.event.round,inSquad=new Set(F.members(draft));
  const list=(kind==='t'?F.teams:F.pilots).filter(a=>!query||(title(a)+' '+a.team).toLocaleLowerCase('tr').includes(query))
   .map(a=>({a,price:F.priceAt(a.id,round),form:F.form(a.id)??0,total:F.totalOf(a.id),history:F.priceHistory(a.id)}))
   .sort((x,y)=>sort==='form'?y.form-x.form:sort==='total'?y.total-x.total:sort==='value'?y.form/y.price-x.form/x.price:y.price-x.price);
  return `<section class="f-market" aria-label="Transfer listesi"><div class="f-tools"><div class="calc-tabs" role="group" aria-label="Liste">${[['p','Pilotlar'],['t','Takımlar']].map(([k,n])=>`<button type="button" data-do="kind" data-kind="${k}" aria-pressed="${kind===k}">${n}</button>`).join('')}</div>
   <select data-do="sort" aria-label="Sırala">${[['price','Fiyata göre'],['form','Forma göre'],['total','Sezon puanına göre'],['value','Milyon başına puana göre']].map(([k,n])=>`<option value="${k}" ${sort===k?'selected':''}>${n}</option>`).join('')}</select></div>
   <div class="f-row f-headings" aria-hidden="true"><span>${kind==='t'?'Takım':'Pilot'}</span><span>Fiyat</span><span>Form</span><span>Sezon</span><span></span></div>
   <ul>${list.map(({a,price,form,total,history})=>{
    const own=inSquad.has(a.id),short=!f.limitless&&price>f.left,change=history.length>1?price-history.at(-2).price:0;
    const full=!room[a.kind];
    return `<li class="f-row${own?' is-own':''}" style="--team:${color(a)}"><button type="button" class="f-who" data-do="info" data-id="${esc(a.id)}">${face(a)}<span><strong>${esc(title(a))}</strong><small>${a.kind==='t'?a.car.model:esc(a.team)}</small></span></button>
     <span class="f-price">${F.money(price)}${change?`<i class="${change>0?'gain':'loss'}">${change>0?'▲':'▼'}${one(Math.abs(change)/10)}</i>`:''}</span><span>${one(form)}</span><span>${total}</span>
     <button type="button" class="f-add" data-do="${own?'drop':'add'}" data-id="${esc(a.id)}" ${!own&&(short||full)?'disabled':''} aria-label="${esc(title(a))} ${own?'kadrodan çıkar':short?'için bütçe yetmiyor':full?'için boş yer yok':'kadroya ekle'}" title="${own?'Çıkar':short?F.money(price-f.left)+' eksik':full?'Önce yer aç':'Ekle'}">${own?'−':'+'}</button></li>`;
   }).join('')}</ul></section>`;
 }
 function resultRow(r){
  const a=asset(r.id),role=r.role==='in'?'Yedekten girdi':r.role==='out'?'Piste çıkmadı':r.role==='bench'?'Yedek':r.factor>1?r.factor+'× kaptan':r.role==='t'?'Takım':'';
  return `<li class="${r.factor?'':'is-bench'}" style="--team:${color(a)}"><details><summary>${a.gone?'':face(a)}<span><strong>${esc(label(r.id))}</strong><small>${role}</small></span><b>${r.factor?r.total:r.base}</b></summary>
   <dl>${r.lines.map(l=>`<div><dt>${l.session} · ${l.pilot?esc(nameOf(l.pilot)):esc(l.label)}</dt><dd>${F.signed(l.points)}</dd></div>`).join('')||'<div><dt>Puan getiren sonuç yok</dt><dd>0</dd></div>'}</dl></details></li>`;
 }
 const resultList=result=>`<ul class="f-result">${result.rows.map(resultRow).join('')}</ul>`;

 function backtest(){
  if(!F.complete(draft))return '';
  const list=F.past.map(e=>({e,s:F.squadScore({...draft,chip:null},e).total})),max=Math.max(1,...list.map(x=>x.s));
  return `<section class="f-back"><h2>Bu kadro geçmişte ne yapardı?</h2><ol>${list.map(({e,s})=>`<li><span>${raceFlag(e)}${esc(e.name)}</span><i style="--w:${Math.max(0,s)/max*100}%"></i><b>${s}</b></li>`).join('')}</ol><p class="note">Bugünkü kadron her etapta aynen yarışsaydı alacağı puan. Fantasy ligi Miami ile başlar, bu puanlar sayılmaz.</p></section>`;
 }
 function squadPage(){
  const c=context();
  if(!c)return '<p>Sezon tamamlandı. Son durum Lig sekmesinde.</p>';
  const e=c.event;
  if(c.locked)return lockedPage(c);
  if(!draft)startDraft();
  const f=figures(c),ready=F.complete(draft),over=!f.limitless&&f.left<0,isSaved=same(draft,c.saved);
  const need=[draft.d.length<5?5-draft.d.length+' pilot':'',!draft.r?'yedek':'',draft.t.length<2?2-draft.t.length+' takım':''].filter(Boolean);
  const state=over?'Bütçeyi '+F.money(-f.left)+' aştın.':need.length?'Eksik: '+need.join(', ')+'.':!draft.d.includes(draft.c)?'Kaptanını seç.':isSaved?'Kadron '+e.name+' için kayıtlı.':f.extra?f.extra+' fazla transfer, '+f.extra*F.moveCost+' ceza puanı.':'Kadron hazır, kaydetmeyi unutma.';
  return `<div class="f-facts"><div><small>Kalan bütçe</small><b class="${over?'loss':''}">${f.limitless?'Sınırsız':F.money(f.left)}</b></div><div><small>Kadro değeri</small><b>${F.money(f.spent)}</b></div>
   <div><small>Transfer</small><b>${f.open?'Serbest':f.count+' / '+c.before.free}</b></div><div><small>Kilide kalan</small><b data-lock="${c.lock}">${countdown(c.lock)}</b></div></div>
  <div class="f-layout"><div class="f-squad">
   <label class="f-name"><span class="sr">Takım adı</span><input data-do="name" maxlength="28" placeholder="Takımına ad ver" value="${esc(store.team)}" autocomplete="off"></label>
   <div class="f-grid">${[0,1,2,3,4].map(i=>card(draft.d[i],'d',i)).join('')}</div>
   <div class="f-grid f-lower">${[0,1].map(i=>card(draft.t[i],'t',i)).join('')}<div class="f-bench"><small>Yedek</small>${card(draft.r,'r')}</div></div>
   <div class="f-save"><p role="status">${esc(message||state)}</p><div><button type="button" class="cta" data-do="save" ${!ready||over||isSaved?'disabled':''}>${isSaved?'Kaydedildi':'Kadroyu kaydet'}</button><button type="button" class="f-soft" data-do="auto">Benim yerime kur</button>${ready?'<button type="button" class="f-soft" data-do="share">Bağlantıyı kopyala</button>':''}${F.members(draft).length?'<button type="button" class="f-soft" data-do="clear">Temizle</button>':''}</div></div>
   <section class="f-chips"><h2>Özel haklar</h2><p class="note">Her biri sezonda bir kez, etap başına en fazla bir tane.</p><div>${F.chips.map(([id,name,text])=>{
    const at=c.before.used.get(id);
    return `<button type="button" data-do="chip" data-id="${id}" aria-pressed="${draft.chip===id}" ${at?'disabled':''}><b>${name}</b><span>${at?esc(F.events.find(x=>x.id===at).name)+' etabında kullandın.':text}</span></button>`;
   }).join('')}</div></section>
   ${backtest()}
  </div>${market(c)}</div>`;
 }
 function lockedPage(c){
  const e=c.event,entry=c.walked.history.at(-1);
  if(!c.play)return `<div class="f-locked"><h2>${esc(e.name)} kadroları kilitlendi</h2><p>Bu etap için kadro kurmamıştın. Yarış sonucu siteye girilince bir sonraki etabın transferleri açılır.</p></div>`;
  const shown=entry.result||F.squadScore(c.play,e);
  return `<div class="f-locked"><h2>${esc(e.name)} kadron kilitli</h2><p>${entry.result?(e.completed?'Etap puanın':'Şu anki geçici puanın')+' <b>'+entry.points+'</b>'+(entry.penalty?' ('+entry.penalty+' transfer cezası düşüldü)':''):'Puanlar, sonuçlar siteye girilince burada görünür.'}</p>${resultList(shown)}<p class="note">Bir sonraki etabın transferleri yarış sonucu girilince açılır.</p></div>`;
 }

 function table(){
  const round=now(),until=round?.event.round,u=cloud.ready&&cloud.user();
  const me={id:u?u.id:'me',name:store.team||'Senin takımın',owner:u?(u.pilot?label(u.pilot):u.name):myPilot()?label(myPilot()):'Bu tarayıcı',entries:store.entries,me:true};
  const others=(league||[]).filter(m=>m.id!==me.id).map(m=>({id:m.id,name:m.team_name||m.name,owner:m.pilot_id?label(m.pilot_id):m.name,entries:m.entries}));
  const people=[...(Object.keys(store.entries).length?[me]:[]),...others,...F.bots.map(b=>({...b,entries:F.botEntries(b),bot:true}))];
  return people.map(p=>{
   const w=F.walk(p.entries,until),scored=w.history.filter(h=>h.result);
   return {...p,w,total:w.total,last:scored.at(-1)};
  }).sort((a,b)=>b.total-a.total||(b.me?1:0)-(a.me?1:0)||a.name.localeCompare(b.name,'tr'));
 }
 function leaguePage(){
  const round=now(),list=table(),scored=list.some(p=>p.last);
  const picked=list.find(p=>p.id===view.arg);
  let rank=0;
  return `
  ${Object.keys(store.entries).length?'':'<p>Lige girmek için önce <a class="f-link" href="#fantasy">kadronu kur</a>.</p>'}
  <div class="table-wrap"><table class="f-table"><thead><tr><th>Sıra</th><th>Takım</th><th>Son etap</th><th>Toplam</th></tr></thead><tbody>${list.map((p,i)=>{
   if(!i||p.total!==list[i-1].total)rank=i+1;
   return `<tr class="${p.me?'is-me':''}"><td>${scored?rank:'—'}</td><td><a href="#fantasy/lig/${encodeURIComponent(p.id)}"><strong>${esc(p.name)}</strong><small>${esc(p.owner)}</small></a></td><td>${p.last?p.last.points:'—'}</td><td class="points">${p.total}</td></tr>`;
  }).join('')}</tbody></table></div>
  ${scored?'':`<p class="note">İlk puanlar ${esc(round?.event.name||'')} etabından gelecek.</p>`}
  ${picked?personPage(picked,round):''}
  ${cloud.ready?(cloud.user()?'':'<p class="note">Kadronun herkesin tablosunda görünmesi için Discord ile gir.</p>'):'<p class="note">Kadron şimdilik yalnızca bu tarayıcıda duruyor. Discord girişi açılınca bütün lig aynı tabloda yarışacak.</p>'}`;
 }
 function personPage(p,round){
  const open=p.w.history.filter(h=>h.play&&(p.me||h.result||h.e!==round?.event||round.locked)).reverse();
  return `<section class="f-person"><h2>${esc(p.name)}</h2>${open.map(h=>`<h3>${raceFlag(h.e)}${esc(h.e.name)}${h.result?' · '+h.points+' puan':''}${h.play.chip?' · '+F.chips.find(c=>c[0]===h.play.chip)[1]:''}</h3>${h.penalty?`<p class="note">${h.penalty} transfer cezası düşüldü.</p>`:''}${resultList(h.result||F.squadScore(h.play,h.e))}`).join('')||'<p>Kadrosu, ilk oturum başlayınca açılır.</p>'}</section>`;
 }
 function marketPage(){
  const next=now()?.event.round??F.events.length;
  return ['p','t'].map(k=>`<section><h2>${k==='p'?'Pilotlar':'Takımlar'}</h2><div class="table-wrap"><table class="f-table f-prices"><thead><tr><th>${k==='p'?'Pilot':'Takım'}</th>${F.past.map(e=>`<th title="${esc(e.name)}">${raceFlag(e)}<span class="sr">${esc(e.name)}</span></th>`).join('')}<th>Sezon</th><th>Fiyat</th></tr></thead><tbody>${(k==='p'?F.pilots:F.teams).toSorted((a,b)=>F.totalOf(b.id)-F.totalOf(a.id)).map(a=>{
   const h=F.priceHistory(a.id),change=h.length>1?h.at(-1).price-h.at(-2).price:0;
   return `<tr><td><button type="button" class="f-who" data-do="info" data-id="${esc(a.id)}" style="--team:${color(a)}">${face(a)}<span><strong>${esc(title(a))}</strong></span></button></td>${F.past.map(e=>{const n=F.pointsOf(e,a.id);return `<td class="${n<0?'loss':''}">${F.played(e,a.id)?n:'–'}</td>`;}).join('')}<td class="points">${F.totalOf(a.id)}</td><td class="f-price">${F.money(F.priceAt(a.id,next))}${change?`<i class="${change>0?'gain':'loss'}">${change>0?'▲':'▼'}${one(Math.abs(change)/10)}</i>`:''}</td></tr>`;
  }).join('')}</tbody></table></div></section>`).join('');
 }
 function roundPage(){
  const list=F.events.filter(e=>F.hasScores(e)),e=list.find(x=>x.id===view.arg)||list.at(-1);
  const dream=F.bestSquad(e.round,id=>F.pointsOf(e,id)),score=F.squadScore(dream.entry,e);
  const top=F.pilots.map(p=>({p,n:F.pointsOf(e,p.id)})).sort((a,b)=>b.n-a.n).slice(0,3);
  return `<nav class="insight-tabs" aria-label="Etap seç">${list.map(x=>`<a href="#fantasy/etaplar/${x.id}" ${x===e?'aria-current="page"':''}>${raceFlag(x)}${esc(x.name)}</a>`).join('')}</nav>
  <div class="f-round"><section><h2>Rüya kadro · ${score.total} puan</h2><p class="note">O etabın fiyatlarıyla, ${F.money(F.startBudget)} bütçeye sığan en yüksek puanlı kadro. Değeri ${F.money(F.cost(dream.entry,e.round))}.</p>${resultList(score)}</section>
  <section><h2>Etabın en iyileri</h2>${top.map(({p,n})=>`<div class="f-top" style="--team:${color(p)}">${face(p)}<div><strong>${esc(title(p))}</strong><small>${F.scores(e).get(p.id)?.lines.map(l=>l.label+' '+F.signed(l.points)).join(' · ')||''}</small></div><b>${n}</b></div>`).join('')}</section></div>`;
 }
 function rulesPage(){
  const row=(a,b)=>`<tr><td>${a}</td><td class="points">${b}</td></tr>`,block=(t,rows)=>`<section><h2>${t}</h2><table class="f-table"><tbody>${rows.map(r=>row(...r)).join('')}</tbody></table></section>`;
  return `<div class="f-rules"><section class="f-how"><h2>Nasıl oynanır?</h2><ol><li>100 milyonla 5 pilot, 2 takım ve 1 yedek pilot seç.</li><li>Bir pilotu kaptan yap, puanı ikiye katlanır.</li><li>Kadro, etabın ilk oturumu başlayınca kilitlenir. Değiştirmezsen aynı kadro sonraki etaba geçer.</li><li>İlk kadrondan sonra her etapta 2 bedava transferin var. Kullanmadığın hak birikir, en fazla 3 olur. Fazladan her transfer 10 puan götürür.</li><li>Pilotlarından biri etapta hiç piste çıkmazsa yerine yedeğin girer. Kaptanın çıkmazsa kaptanlık da yedeğe geçer.</li></ol></section>
  ${block('Sıralama',[['Birinciden onuncuya','10, 9, 8 … 1'],['Süre kaydedemeyen','−5']])}
  ${block('Yarış',[['İlk 10','25, 18, 15, 12, 10, 8, 6, 4, 2, 1'],['Starta göre kazanılan her sıra','+1'],['Starta göre kaybedilen her sıra','−1'],['Pistte geçilen her farklı rakip','+1'],['En hızlı tur','+5'],['Günün sürücüsü','+5'],['Yarış dışı kalma','−10'],['Diskalifiye','−15']])}
  ${block('Sprint',[['İlk 8','8, 7, 6 … 1'],['Yarış dışı kalma','−5'],['Diskalifiye','−10']])}
  ${block('Takımlar',[['Pilotlarının puanları','Toplanır'],['Günün sürücüsü','Takıma yazılmaz'],['İki araç da sıralamada ilk 10’da','+5'],['İki araç da finişte','+5'],['Yarışta ilk iki sıra','+10']])}
  <section><h2>Fiyatlar</h2><p>Fiyat her yarıştan sonra son üç etabın puanına göre en fazla 2 milyon değişir. Son etabın ağırlığı üç, öncekinin iki, daha öncekinin birdir. Kadrondaki pilot değerlenirse bütçen de büyür.</p></section>
  <section><h2>Özel haklar</h2><table class="f-table"><tbody>${F.chips.map(([,n,t])=>`<tr><td><strong>${n}</strong></td><td>${t}</td></tr>`).join('')}</tbody></table></section></div>`;
 }
 function sharedPage(){
  const [d='',r='',t='',c='']=view.arg.split('~'),entry={d:d.split('.').filter(Boolean),r,t:t.split('.').filter(Boolean).map(x=>'t:'+x),c,chip:null};
  if(!F.complete(entry)||!F.members(entry).every(id=>F.assets.has(id)))return '<p>Bu kadro bağlantısı eksik veya eski. <a class="f-link" href="#fantasy">Kendi kadronu kur</a></p>';
  const round=now()?.event.round??F.events.length;
  return `<section><h2>Paylaşılan kadro</h2><p class="note">Değeri ${F.money(F.cost(entry,round))}. Puanlar ${esc(last().name)} etabından.</p>${resultList(F.squadScore(entry,last()))}<button type="button" class="cta" data-do="copy">Bu kadroyla başla</button></section>`;
 }
 const shareLink=()=>location.origin+location.pathname+'#fantasy/kadro/'+encodeURIComponent([draft.d.join('.'),draft.r,draft.t.map(t=>t.slice(2)).join('.'),draft.c].join('~'));

 function info(id){
  const a=asset(id),h=F.priceHistory(id),max=Math.max(...h.map(p=>p.price));
  const dialog=root.querySelector('.f-dialog');
  dialog.innerHTML=`<div class="f-info" style="--team:${color(a)}"><button type="button" class="f-close" data-do="close" aria-label="Kapat">×</button><header>${a.gone?'':a.kind==='t'?`<img class="f-car" src="${esc(a.car.car)}" alt="">`:portrait(a.pilot,'f-face')}<div><h2>${esc(label(id))}</h2><p>${a.kind==='t'?a.gone?'':a.car.model:esc(a.team)}</p></div></header>
   <div class="f-facts"><div><small>Fiyat</small><b>${F.money(h.at(-1).price)}</b></div><div><small>Form</small><b>${one(F.form(id)??0)}</b></div><div><small>Sezon</small><b>${F.totalOf(id)}</b></div></div>
   <h3>Fiyat geçmişi</h3><ol class="f-bars">${h.map((p,i)=>`<li><b>${one(p.price/10)}</b><i style="--h:${p.price/max*100}%"></i><small>${i?'E'+(p.round-1):'Başlangıç'}</small></li>`).join('')}</ol>
   <h3>Etap puanları</h3>${F.past.toReversed().map(e=>{const s=F.scores(e).get(id);return `<details><summary>${raceFlag(e)}${esc(e.name)}<b>${s?s.total:'–'}</b></summary><dl>${(s?.lines||[]).map(l=>`<div><dt>${l.session} · ${l.pilot?esc(nameOf(l.pilot)):esc(l.label)}</dt><dd>${F.signed(l.points)}</dd></div>`).join('')||'<div><dt>'+(s?'Puan getiren sonuç yok':'Katılmadı')+'</dt><dd>0</dd></div>'}</dl></details>`;}).join('')}
   ${a.kind==='p'&&!a.gone?`<a class="f-link" href="#pilot/${a.id}">Pilot profili</a>`:''}</div>`;
  dialog.showModal();
 }

 function body(){
  return view.tab==='lig'?leaguePage():view.tab==='piyasa'?marketPage():view.tab==='etaplar'?roundPage():view.tab==='kurallar'?rulesPage():view.tab==='kadro'?sharedPage():squadPage();
 }
 function html(){
  const round=now();
  return `<div class="f-head">${heading('FPL Fantasy',round?round.event.name+' GP · Kadrolar '+day.format(round.lock)+(round.locked?' itibarıyla kilitlendi':' itibarıyla kilitlenir'):'Sezon tamamlandı','2. SEZON',round?.event)}${account()}</div>${nav()}<div class="f-body">${['','lig'].includes(view.tab)?claimBox()+(leagueError?`<p role="alert">${esc(leagueError)}</p>`:''):''}${body()}</div><dialog class="f-dialog" aria-label="Ayrıntılar"></dialog>`;
 }
 function page(tab='',arg=''){
  view={tab:tabs.some(t=>t[0]===tab)||tab==='kadro'?tab:'',arg};
  message='';store=read();
  return '<div class="fantasy">'+html()+'</div>';
 }
 function refresh(focus){
  if(!root?.isConnected)return;
  const list=root.querySelector('.f-market ul')?.scrollTop;
  root.innerHTML=html();
  if(list)root.querySelector('.f-market ul').scrollTop=list;
  if(focus)root.querySelector(focus)?.focus({preventScroll:true});
 }
 function persist(){save(storeKey,JSON.stringify(store));}
 function add(id){
  if(id.startsWith('t:')){if(draft.t.length<2)draft.t.push(id);}
  else if(draft.d.length<5){draft.d.push(id);if(!draft.d.includes(draft.c))draft.c=id;}
  else if(!draft.r)draft.r=id;
  // Kaptanlık varsayılan olarak formu en yüksek pilotta kalır, oyuncu seçince sabitlenir.
  if(!draft.chosen&&draft.d.length)draft.c=draft.d.toSorted((a,b)=>(F.form(b)??0)-(F.form(a)??0))[0];
 }
 function drop(id){
  draft.d=draft.d.filter(x=>x!==id);draft.t=draft.t.filter(x=>x!==id);
  if(draft.r===id)draft.r=null;
  if(draft.c===id){draft.chosen=false;draft.c=draft.d.toSorted((a,b)=>(F.form(b)??0)-(F.form(a)??0))[0]??null;}
 }
 async function pushAll(){
  // Hesapta geçerli olan sunucudaki kadrolardır. Tarayıcıda kurulup henüz gönderilmemiş kadro, kilidi geçmediyse hesaba taşınır.
  const round=now(),mine=league?.find(m=>m.id===cloud.user()?.id),entries={...mine?.entries},id=round&&!round.locked?round.event.id:null,local=id&&store.entries[id];
  if(local&&(!entries[id]||store.pending)){await cloud.saveEntry(id,local);entries[id]=local;}
  store={team:cloud.user()?.team||store.team,entries};persist();draft=null;
 }
 async function sync(){
  if(!cloud.ready)return;
  const who=cloud.user()?.id;
  try{
   const list=await cloud.managers();
   // Liste beklenirken giriş veya çıkış yapıldıysa bu yanıt eskidir, onChange yenisini ister.
   if(cloud.user()?.id!==who)return;
   league=list;leagueError='';if(who)await pushAll();
  }
  catch(error){console.error(error);leagueError='Ortak lig şu an yüklenemedi. Kadron bu tarayıcıda güvende.';}
  refresh();
 }
 const actions={
  login:()=>cloud.signIn(),logout:()=>cloud.signOut().then(()=>refresh()),
  kind:b=>{kind=b.dataset.kind;},fill:b=>{kind=b.dataset.kind;setTimeout(()=>{if(matchMedia('(max-width:1000px)').matches)root.querySelector('.f-market')?.scrollIntoView({behavior:'smooth'});});},
  add:b=>add(b.dataset.id),drop:b=>drop(b.dataset.id),
  captain:b=>{draft.c=b.dataset.id;draft.chosen=true;},
  chip:b=>{draft.chip=draft.chip===b.dataset.id?null:b.dataset.id;},
  clear:()=>{draft={...empty(),chip:draft.chip};},
  auto:()=>{const c=context(),limited=c.before.squad&&!['joker','sinirsiz'].includes(draft.chip);
   const best=F.bestSquad(c.event.round,id=>F.form(id)??0,{budget:draft.chip==='sinirsiz'?Infinity:c.before.budget,base:limited?c.before.squad:null,limit:limited?c.before.free:Infinity});
   if(best)draft={...best.entry,chip:draft.chip};message='Son üç yarışın formuna göre kuruldu, istediğini değiştir.';},
  save:async()=>{
   const c=context();
   if(!c||c.locked){message='Kadrolar kilitlendi, değişiklik kaydedilemedi.';return;}
   const entry={d:draft.d,r:draft.r,t:draft.t,c:draft.c,chip:draft.chip??null};
   store.entries[c.event.id]=structuredClone(entry);persist();
   if(cloud.ready&&cloud.user())try{await cloud.saveEntry(c.event.id,entry);if(store.team&&store.team!==cloud.user().team)await cloud.renameTeam(store.team);delete store.pending;persist();message='Kadron kaydedildi.';}
   catch(error){console.error(error);message='Bu tarayıcıya kaydedildi ama ortak lige gönderilemedi. Birazdan tekrar kaydet.';store.pending=true;persist();}
  },
  share:async()=>{try{await navigator.clipboard.writeText(shareLink());message='Bağlantı kopyalandı.';}catch{message='Tarayıcı kopyalamaya izin vermedi.';}},
  copy:()=>{const [d,r,t,c]=view.arg.split('~');draft={d:d.split('.'),r,t:t.split('.').map(x=>'t:'+x),c,chip:null,chosen:true};location.hash='#fantasy';}
 };
 async function onClick(e){
  const b=e.target.closest('button[data-do]');
  if(e.target.classList.contains('f-dialog'))e.target.close();
  if(!b)return;
  const name=b.dataset.do;
  if(name==='info')return info(b.dataset.id);
  if(name==='close')return b.closest('dialog').close();
  if(!actions[name])return;
  message='';
  const id=b.dataset.id?.replace(/"/g,'\\"');
  await actions[name](b);
  if(!['login','copy'].includes(name))refresh(id?`.${b.classList[0]==='f-drop'?'f-add':b.classList[0]||'f-chips button'}[data-id="${id}"]`:`[data-do="${name}"]${b.dataset.kind?`[data-kind="${b.dataset.kind}"]`:''}`);
 }
 function onChange(e){
  const what=e.target.dataset.do;
  if(what==='sort'){sort=e.target.value;refresh('[data-do=sort]');}
  if(what==='name'){store.team=e.target.value.trim().slice(0,28);persist();if(cloud.ready&&cloud.user()&&store.team)cloud.renameTeam(store.team).catch(console.error);}
  if(what==='claim'&&e.target.value)cloud.claim(e.target.value).then(()=>refresh(),error=>{leagueError=error.message;refresh();});
 }
 function bind(main){
  clearInterval(timer);
  root=main.querySelector('.fantasy');
  if(!root)return;
  root.addEventListener('click',onClick);root.addEventListener('change',onChange);
  timer=setInterval(()=>{
   if(!root.isConnected)return clearInterval(timer);
   const el=root.querySelector('[data-lock]');
   if(!el)return;
   if(Date.now()>=+el.dataset.lock)refresh();else el.textContent=countdown(+el.dataset.lock);
  },1000);
  if(cloud.ready&&!league)sync();
 }
 cloud.onChange(()=>{league=null;if(root?.isConnected)sync();});

 // Ana sayfa bloğu
 function block(){
  const round=now();
  if(!round)return '';
  const {event,lock,locked}=round,saved=read().entries,has=Object.keys(saved).length,w=has?F.walk(saved,event.round):null,play=w?.history.at(-1)?.play;
  const top=F.pilots.toSorted((a,b)=>(F.form(b.id)??0)-(F.form(a.id)??0)).slice(0,5);
  const faces=(play?play.d.map(asset):top).filter(a=>!a.gone);
  return `<section class="shell f-home" aria-label="FPL Fantasy"><div class="f-home-card"><div><h2>FPL Fantasy</h2><p>${play?(locked?esc(event.name)+' kadron kilitli, puanlar sonuçlarla gelecek.':esc(event.name)+' kadron hazır. '+day.format(lock)+' saatine kadar değiştirebilirsin.'):'100 milyonla 5 pilot ve 2 takım seç, gerçek yarış sonuçlarıyla puan topla.'}</p>
   <div class="f-home-links"><a class="cta" href="#fantasy">${play?'Kadroma git':'Kadronu kur'}</a><a class="f-soft" href="#oyunlar">Mini oyunlar</a></div></div>
   <div class="f-home-faces" aria-hidden="true">${faces.map(a=>`<span style="--team:${color(a)}">${portrait(a.pilot,'f-face')}</span>`).join('')}</div></div></section>`;
 }
 return {page,bind,block};
}
