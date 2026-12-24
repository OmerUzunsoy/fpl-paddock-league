// "Benim pilotum": ziyaretçinin seçtiği pilot yalnızca kendi tarayıcısında saklanır.
import {newSeason} from './season.js';
import {pendingGridPenalty} from './grid.js';
import {licences} from './discipline.js';
import {racePoints} from './forecast.js';

const key='fpl-pilotum';
export const load=k=>{try{return localStorage.getItem(k);}catch{return null;}};
export const save=(k,v)=>{try{if(v==null)localStorage.removeItem(k);else localStorage.setItem(k,v);}catch{}};
export const myPilot=()=>load(key);

export function pilotum(ui){
 const {esc,nameOf,portrait,currentTeam,standings,ratings,firstEvent}=ui;
 const rows=()=>standings('pilotlar');

 function chase(me,list,event){
  const above=list.filter(r=>r.points>me.points).at(-1),below=list.find(r=>r.points<me.points);
  const equal=list.filter(r=>r!==me&&r.points===me.points).map(r=>nameOf(r.name));
  const lines=[];
  if(above){
   const gap=above.points-me.points,spot=racePoints.findLastIndex(p=>p>gap)+1;
   lines.push(`Önündeki <b>${esc(nameOf(above.name))}</b> ${gap} puan ileride.`+
    (spot&&!event.completed?` ${esc(event.name)} yarışında puan alamazsa <b>P${spot}</b> ile onu geçersin.`:''));
  }else if(below)lines.push(`Şampiyonanın lideri sensin.`);
  if(equal.length)lines.push(`${esc(equal.join(', '))} ile puanların eşit.`);
  if(below)lines.push(`Arkandaki <b>${esc(nameOf(below.name))}</b> ${me.points-below.points} puan geride.`);
  return lines;
 }
 function results(id){
  return newSeason.races.filter(e=>e.completed).map(e=>({e,r:e.results.find(r=>r.session==='Yarış'&&ui.pilotByName(r.name)?.id===id)}));
 }
 // Ana sayfadaki kart ve indirilebilir sezon özeti aynı sayıları kullanır.
 function summary(id){
  const me=rows().find(r=>r.id===id);
  if(!me)return null;
  const past=results(id).map(({e,r})=>{
   const out=!r||['DNS','DNP'].includes(r.status);
   return {e,r,out,label:out?'–':r.status==='FIN'||r.classified?'P'+r.position:r.status};
  });
  const places=past.filter(p=>p.label==='P'+p.r?.position).map(p=>p.r.position);
  return {me,team:currentTeam(me.team),past,starts:past.filter(p=>!p.out).length,best:places.length?Math.min(...places):null,
   wins:places.filter(n=>n===1).length,podiums:places.filter(n=>n<=3).length,rating:ratings.get(id)?.current};
 }
 function block(){
  const list=rows(),me=list.find(r=>r.id===myPilot());
  if(!me)return `<section class="shell mine is-empty" aria-label="Pilot seç"><div class="block-head"><h2>Hangi pilotu takip ediyorsun?</h2><p>Yarışıyorsan kendini seç. Seçimin yalnızca bu tarayıcıda durur, hesabını değiştirmez.</p></div>
   <div class="mine-faces">${list.map(r=>`<button type="button" data-mine="${esc(r.id)}" style="--team:${currentTeam(r.team).color}">${portrait(r,'b-face')}<span>${esc(nameOf(r.name))}</span></button>`).join('')}</div></section>`;
  const event=firstEvent(),{team,past,starts,best,rating}=summary(me.id);
  const licence=licences.find(p=>p.id===me.id),grid=event.completed?0:pendingGridPenalty(me.id,event);
  const facts=[['Yarış',starts],['En iyi sonuç',best?'P'+best:'—'],['Reyting',rating??'—'],['Ceza puanı',(licence?.points??0)+' / 12']];
  return `<section class="shell mine" aria-label="Senin sezonun" style="--team:${team.color}"><div class="mine-card">
   <div class="mine-who"><h2>${esc(nameOf(me.name))}</h2><p>${esc(me.team)}</p><p class="mine-rank"><b>P${me.rank}</b><span>${me.points} puan</span></p></div>
   <div class="mine-face">${portrait(me,'mine-photo')}</div>
   <div class="mine-news"><ul>${chase(me,list,event).map(l=>'<li>'+l+'</li>').join('')}${grid?`<li class="is-warn">Bekleyen ${grid} sıra grid cezan var. Katılacağın ilk yarışta uygulanır.</li>`:''}</ul>
    <dl>${facts.map(([k,v])=>`<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></div>
   <ol class="mine-form" aria-label="Yarış sonuçları">${past.slice(-6).map(({e,r,out,label})=>{
    return `<li title="${esc(e.name)}">${ui.raceFlag(e)}<b data-p="${out?'':r.position<=3&&r.status==='FIN'?r.position:''}">${esc(label)}</b><small>${out?'Yok':r.points+' p'}</small></li>`;}).join('')}</ol>
   <div class="mine-actions"><button type="button" class="is-main" data-card="${esc(me.id)}">Sezon kartım</button><a href="#pilot/${me.id}">Profilim</a><a href="#hesapla">${esc(event.completed?'Puan hesaplayıcı':event.name+' sonucunu dene')}</a><button type="button" data-mine="">Pilotu değiştir</button></div></div></section>`;
 }
 // Seçilen pilotun satırı bütün tablolarda vurgulanır.
 function mark(root){
  const id=myPilot();
  root.querySelectorAll('.is-me').forEach(el=>el.classList.remove('is-me'));
  if(!id)return;
  root.querySelectorAll(`a[href="#pilot/${CSS.escape(id)}"],a[href^="#pilot/${CSS.escape(id)}/"]`).forEach(a=>a.closest('tbody tr,.board li,.sheet-rows li')?.classList.add('is-me'));
  const name=rows().find(r=>r.id===id)?.name;
  root.querySelectorAll('.tower li[data-id]').forEach(li=>li.classList.toggle('is-me',li.dataset.id===name));
 }
 function mount(root){
  mark(root);
  root.addEventListener('click',onClick);
  function onClick(e){
   const button=e.target.closest('[data-mine]');
   if(!button)return;
   save(key,button.dataset.mine||null);
   button.closest('.mine').outerHTML=block();
   mark(root);
   root.querySelector('.mine :is(a,button)')?.focus({preventScroll:true});
  }
  return {dispose(){root.removeEventListener('click',onClick);}};
 }
 return {block,mark,mount,summary};
}
