// FPL Draft: beş görev için pilot kartı, bir araç ve bir taktik seçilir, ardından dört yarışlık eleme oynanır.
// Kart sayıları sitedeki pilot reytinglerinden gelir. Yarış sonucu bir oyun simülasyonudur, lig tahmini değildir.
import {newSeason} from './season.js';
import {currentPilots,currentTeams,academyPilots} from './roster.js';
import {weights} from './driver-ratings.js';
import {icons,slip} from './ikonlar.js';

export const attributes=['Hız','Yarış','İstikrar','Lastik','Sıralama','Disiplin','Start'];
// [ad, açıklama, özellik ağırlıkları]
export const roles=[
 ['Sıralama','Tek turluk hız',{4:.6,0:.4}],
 ['Start','İlk virajlar',{6:.6,1:.4}],
 ['Tempo','Yarışın ortası',{0:.5,2:.5}],
 ['Lastik','Uzun bölüm',{3:.6,2:.4}],
 ['Son turlar','Atak ve savunma',{1:.6,5:.4}]
];
export const tactics=[
 {id:'takim',name:'Takım oyunu',text:'Uyumu 2 veya üzeri olan her pilota +2 güç.'},
 {id:'erken',name:'Erken pit',text:'Erken pit denemen daha sık tutar.'},
 {id:'sakin',name:'Buz gibi',text:'Atak yaptığında ceza alma ihtimalin yarıya iner.'},
 {id:'kalkis',name:'Roket kalkış',text:'Start bölümünde +5 güç.'},
 {id:'lastik',name:'Lastik fısıldayan',text:'Lastik bölümünde +5 güç.'},
 {id:'pole',name:'Pole avcısı',text:'Sıralama bölümünde +5 güç.'}
];
export const tracks=[
 ['Monako','monako',0,'Sıralama iki kat etkili'],['Melbourne','avustralya',1,'Start iki kat etkili'],['Monza','italya',2,'Tempo iki kat etkili'],
 ['Sakhir','bahreyn',3,'Lastik iki kat etkili'],['Marina Bay','singapur',4,'Son turlar iki kat etkili'],['Suzuka','japonya',2,'Tempo iki kat etkili'],
 ['São Paulo','brezilya',1,'Start iki kat etkili'],['Barcelona','barcelona',3,'Lastik iki kat etkili'],['Cidde','suudi-arabistan',4,'Son turlar iki kat etkili'],['Miami','miami',0,'Sıralama iki kat etkili']
];
export const stages=['İlk tur','Çeyrek final','Yarı final','Final'];
const total=a=>Math.round(a.reduce((s,v,i)=>s+v*weights[i],0)/100);
const pick=list=>list[Math.floor(Math.random()*list.length)];
const shuffle=list=>{const a=[...list];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
const noise=()=>(Math.random()+Math.random()+Math.random()-1.5)/1.5;

export function draftGame(ui){
 const everyone=[...currentPilots,...academyPilots].filter(p=>ui.ratings.has(p.id));
 const base=everyone.map(p=>{const r=ui.ratings.get(p.id);return {key:p.id,pilot:p,team:p.team,attributes:r.attributes,ovr:r.current,event:null};});
 // Etap kartı: pilotun o hafta sonunda ölçülen notları. Her etabın en iyi dördü özel kart olur.
 const stageCard=(p,e,rating)=>{
  const h=rating.history.find(x=>x.round===e.round);
  if(!h?.raced)return [];
  const marks=h.marks.map((m,i)=>Math.max(40,Math.min(99,Math.round(m.weight?m.value:h.attributes[i]))));
  const team=e.results.find(r=>r.pilotId===p.id)?.team||p.team;
  return [{key:p.id+'@'+e.id,pilot:p,team,attributes:marks,ovr:total(marks),event:e}];
 };
 const raced=newSeason.races.filter(e=>e.completed);
 const special=raced.flatMap(e=>everyone.flatMap(p=>stageCard(p,e,ui.ratings.get(p.id))).sort((a,b)=>b.ovr-a.ovr).slice(0,4));
 // Kadrodan ayrılanın etap kartları paketten çıkmaz, sahibinde koleksiyon kartı olarak durur.
 const retired=ui.collectibles.flatMap(({pilot,rating})=>raced.flatMap(e=>stageCard(pilot,e,rating)));
 const standing=ui.standings('takimlar');
 const cars=currentTeams.map(t=>{const rank=standing.findIndex(s=>s.name===t.name);return {team:t.name,car:t,power:Math.round(90-(rank<0?9:rank)*2.6)};});
 const power=(card,role)=>Object.entries(roles[role][2]).reduce((s,[i,w])=>s+card.attributes[i]*w,0);
 const best=card=>roles.map((_,i)=>[power(card,i),i]).sort((a,b)=>b[0]-a[0]).slice(0,2).map(x=>x[1]);

 function chemistry(squad,car,role){
  const card=squad[role];
  if(!card)return 0;
  return Number(squad.some((c,i)=>c&&i!==role&&c.team===card.team))+Number(car?.team===card.team)+Number(best(card).includes(role));
 }
 function strength(squad,car,tactic,role){
  const c=chemistry(squad,car,role);
  let value=power(squad[role],role)*.8+car.power*.2+c*1.6;
  if(tactic==='takim'&&c>=2)value+=2;
  if((tactic==='pole'&&role===0)||(tactic==='kalkis'&&role===1)||(tactic==='lastik'&&role===3))value+=5;
  return value;
 }
 function options(squad){
  const taken=new Set(squad.filter(Boolean).map(c=>c.pilot.id)),out=[];
  const pool=shuffle([...special.filter(()=>Math.random()<.3),...base]);
  // Aynı pilot aynı seçimde iki kez çıkmaz. En az bir güçlü kart garanti edilir.
  const strong=pool.filter(c=>c.ovr>=74&&!taken.has(c.pilot.id));
  if(strong.length)out.push(pick(strong));
  for(const c of pool){if(out.length===5)break;if(!taken.has(c.pilot.id)&&!out.some(o=>o.pilot.id===c.pilot.id))out.push(c);}
  // İkonlar seyrek çıkar.
  const rare=icons.filter(c=>!taken.has(c.pilot.id)&&!out.some(o=>o.pilot.id===c.pilot.id));
  if(rare.length&&Math.random()<.08)out[out.length-1]=pick(rare);
  return slip(shuffle(out),[...taken]);
 }
 const carOptions=()=>shuffle(cars).slice(0,4),tacticOptions=()=>shuffle(tactics).slice(0,3);
 function rivals(){
  // Rakipler lig sıralamasındaki gerçek takımlar: önce alt sıradakiler, finalde ilk üçten biri.
  const list=standing.map(s=>s.name).filter(n=>base.some(c=>c.team===n)),n=list.length;
  const zones=[list.slice(Math.ceil(n*.6)),list.slice(Math.ceil(n*.38),Math.ceil(n*.6)),list.slice(2,Math.ceil(n*.38)),list.slice(0,2)];
  return zones.map((z,i)=>{const team=pick(z.length?z:list),two=base.filter(c=>c.team===team);
   const squad=roles.map((_,r)=>two.toSorted((a,b)=>power(b,r)-power(a,r))[0]);
   return {team,squad,car:cars.find(c=>c.team===team),bonus:[7,8.5,9,8.5][i]};});
 }
 const rivalPower=(r,role)=>power(r.squad[role],role)*.8+r.car.power*.2+3.2+r.bonus;
 const circuits=()=>shuffle(tracks).slice(0,4);

 // Bölüm farkı saniye olarak döner. Artı değer oyuncunun lehinedir.
 function stage(run,role){
  const mine=strength(run.squad,run.car,run.tactic,role),theirs=rivalPower(run.rival,role),double=run.track[2]===role?2:1;
  return ((mine-theirs)*.17+noise()*1.7)*double;
 }
 function pit(run,choice){
  if(choice==='normal')return {gap:0,text:'Planlanan turda pite girdin.'};
  if(choice==='erken'){
   const ok=Math.random()<(run.tactic==='erken'?.72:.5);
   return ok?{gap:1.5+Math.random()*1.3,text:'Erken pit tuttu, taze lastikle fark kapandı.'}:{gap:-1.2-Math.random()*1.3,text:'Pit çıkışında trafiğe takıldın.'};
  }
  const skill=run.squad[3].attributes[3]-73,gap=Math.max(-2.8,Math.min(2.8,skill*.16+noise()*.9));
  return {gap,text:gap>=0?'Uzun bölümde lastikler dayandı.':'Lastikler erken bitti, son turlarda zaman kaybettin.'};
 }
 function finish(run,choice){
  if(choice==='koru')return {gap:.3,text:'Riske girmeden tempoyu korudun.'};
  const card=run.squad[4],chance=Math.max(.25,Math.min(.8,.5+(card.attributes[1]-72)*.018));
  if(Math.random()<chance)return {gap:2+Math.random()*1.6,text:'Atak yerini buldu!'};
  const risk=Math.max(.08,.5-(card.attributes[5]-60)*.012)*(run.tactic==='sakin'?.5:1);
  return Math.random()<risk?{gap:-5,text:'Temas! 5 saniye ceza aldın.'}:{gap:-.8,text:'Atak olmadı, biraz zaman kaybettin.'};
 }
 const rating=(squad,car)=>Math.round((squad.reduce((s,c)=>s+c.ovr,0)/5)*.85+car.power*.15);
 const unity=(squad,car)=>Math.round(roles.reduce((s,_,i)=>s+chemistry(squad,car,i),0)/15*100);
 return {base,special,retired,icons,cars,options,carOptions,tacticOptions,rivals,circuits,chemistry,strength,rivalPower,power,best,stage,pit,finish,rating,unity};
}
