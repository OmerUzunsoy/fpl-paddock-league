// Sezonun seyri: her puanlı etaptan sonra klasman sırası. Pilotlar ve takımlar için aynı çizim.
import {newSeason} from './season.js';
import {traceColors} from './lap-analysis.js';

export function seyir(ui){
 const {esc,nameOf,currentTeam,raceFlag,standings}=ui;
 function view(kind,focus,title='Sezonun seyri'){
  const drivers=kind==='pilotlar';
  const scored=newSeason.races.filter(e=>e.results.some(r=>['Yarış','Sprint'].includes(r.session)));
  if(scored.length<2)return '';
  const tables=scored.map(e=>standings(kind,false,e.round));
  const final=tables.at(-1),count=final.length,wide=Math.max(scored.length-1,1);
  const y=i=>100*(i+.5)/count,x=i=>100*(i+.5)/(wide+1);
  const used=new Set();
  const series=final.map((row,lane)=>{
   const teamName=drivers?row.team:row.name;
   // Takım arkadaşı aynı rengi değil, sitenin açık tonunu kullanır.
   const colour=used.has(teamName)?traceColors([{team:teamName},{team:teamName}])[1]:currentTeam(teamName).color;
   used.add(teamName);
   const points=tables.map((t,i)=>{const at=t.findIndex(r=>r.name===row.name);return at<0?null:{i,at,rank:t[at].rank,points:t[at].points};}).filter(Boolean);
   return {row,lane,colour,points,id:drivers?row.id:row.name,name:drivers?nameOf(row.name):row.name};
  });
  const chosen=series.find(s=>s.id===focus);
  return `<section class="flow" data-flow data-pinned="${esc(chosen?.id||'')}" style="--lanes:${count}"><div class="block-head"><h2>${title}</h2><p data-flow-text></p></div>
   <div class="flow-body"><div class="flow-scroll"><div class="flow-plot" style="--stops:${scored.length}">
    <ol class="flow-heads">${scored.map(e=>`<li><a href="#sonuclar/${e.id}" title="${esc(e.name)} Grand Prix sonrası" aria-label="${esc(e.name)} sonucu">${raceFlag(e)}</a></li>`).join('')}</ol>
    <div class="flow-lines"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${series.map(s=>`<polyline data-line="${esc(s.id)}" style="--line-color:${s.colour}" points="${s.points.map(p=>x(p.i)+','+y(p.at)).join(' ')} 100,${y(s.lane)}"/>`).join('')}</svg>
    ${series.map(s=>s.points.map(p=>`<i data-line="${esc(s.id)}" style="left:${x(p.i)}%;top:${y(p.at)}%;--line-color:${s.colour}" title="${esc(s.name)} · ${esc(scored[p.i].name)} sonrası ${p.rank}. sıra, ${p.points} puan"></i>`).join('')).join('')}</div></div></div>
   <ol class="flow-names">${series.map(s=>`<li><button type="button" data-line="${esc(s.id)}" data-text="${esc(s.name+': '+s.points.map(p=>'P'+p.rank).join(' → '))}" style="--line-color:${s.colour}" aria-pressed="false"><b>${s.row.rank}</b><span>${esc(s.name)}</span><em>${s.row.points}</em></button></li>`).join('')}</ol></div></section>`;
 }
 function bind(root){
  root.querySelectorAll('[data-flow]').forEach(flow=>{
   const text=flow.querySelector('[data-flow-text]'),buttons=[...flow.querySelectorAll('button[data-line]')];
   const show=id=>{
    flow.classList.toggle('has-focus',!!id);
    flow.querySelectorAll('[data-line]').forEach(el=>el.classList.toggle('is-focus',el.dataset.line===id));
    text.textContent=buttons.find(b=>b.dataset.line===id)?.dataset.text||'Bir isme dokun, sezonunu öne çıkar.';
   };
   const pin=id=>{flow.dataset.pinned=id;buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.line===id)));show(id);};
   for(const el of flow.querySelectorAll('button[data-line],i[data-line]')){
    el.onclick=()=>pin(flow.dataset.pinned===el.dataset.line?'':el.dataset.line);
    el.onpointerenter=e=>{if(e.pointerType==='mouse')show(el.dataset.line);};
    el.onpointerleave=e=>{if(e.pointerType==='mouse')show(flow.dataset.pinned);};
   }
   const scroller=flow.querySelector('.flow-scroll');
   scroller.scrollLeft=scroller.scrollWidth;
   pin(flow.dataset.pinned);
  });
 }
 return {view,bind};
}
