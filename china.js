import {currentPilots} from './roster.js';
import recordedRace from './china-data.js';
import {raceBody} from './race-telemetry.js';
import {weekendRanking,powerView,contactView} from './power.js';
import {analysisShell} from './lap-analysis.js';

// FPL final classification. Keep measured times, lap history and in-game penalties intact.
// The race scores use the original pace samples and the corrected finishing positions.
const finalPlaces=new Map([
 ['p7',{position:10,points:1,score:6.9}],
 ['talha-aydinlik',{position:11,points:0,score:6.7}]
]);
const telemetry={...recordedRace,drivers:recordedRace.drivers.map(driver=>{
 const result=finalPlaces.get(driver.pilotId);
 if(!result)return driver;
 const {position,points,score}=result;
 return {...driver,position,points,performance:{...driver.performance,score}};
}).sort((a,b)=>a.position-b.position)};

function entrant(id){
 if(id==='p8')return {name:'Miras Old',team:'Williams',pilotId:id};
 if(id==='36')return {name:'Araç #36',team:'Kick Sauber'};
 const {name,team}=currentPilots.find(p=>p.id===id);
 return {name,team,pilotId:id};
}
// Final classification packets per phase. SQ3 has no final packet, so use
// the last timing order and the fastest valid lap in session history.
const q=[
 ['p3',93409,92245,91774],['umut-kaan-cin',102318,92611,91801],['p1',93495,93271,92144],
 ['p6',94085,93405,92508],['p2',94052,93442,93000],['p5',94548,93594,93041],
 ['p10',94363,93302,93161],['p9',93833,93828,93217],['p4',94872,93873,93651],
 ['p7',95801,93835,93899],['talha-aydinlik',95274,94065],['emir-yaltirak',95447,95404],['p31',95832,96358]
];
const sq=[
 ['p3',92622,92567,91796],['p1',93534,93505,92546],['p6',93249,93387,92835],
 ['p10',93996,93819,93101],['p2',94009,93798,93246],['p5',94118,94347,93349],
 ['p9',93877,94256,93384],['p4',94971,94964,94199],['p7',94574,94501,94209],
 ['umut-kaan-cin',93919,93374,null],['emir-yaltirak',96344,96149],['p32',99634,98120],
 ['asim-cakir',102023,100107],['36',99993,105526],['p8',95324,null]
];
const classification=(list,session)=>list.map(([id,...times],i)=>({...entrant(id),session,position:i+1,times,
 bestLapMs:times.at(-1),points:0,status:times.at(-1)?'FIN':'NT',classified:true}));
const sprint=['p3','umut-kaan-cin','p2','p6','p5','p7','p4','p9','talha-aydinlik','p10','p27','emir-yaltirak','asim-cakir','p8']
 .map((id,i)=>({...entrant(id),session:'Sprint',position:i+1,points:Math.max(0,8-i),classified:true}));
const results=[...classification(sq,'Sprint sıralaması'),...sprint,...classification(q,'Sıralama'),
 ...telemetry.drivers.map(({name,pilotId,team,position,grid,status,points})=>({name,pilotId,team,position,grid,status,points,session:'Yarış'}))];
const power=weekendRanking(results,telemetry.drivers);
export const china={
 results,telemetry,power,ratingAssessments:power.map(({pilotId,score})=>({pilotId,score})),
 traces:['cin-yaris.json',...['Q3','Q2','Q1','SQ3','SQ2','SQ1'].map(label=>'cin-'+label.toLowerCase()+'.json')]
};
const time=ms=>ms?Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+'.'+String(ms%1000).padStart(3,'0'):'—';
export function chinaReport(event,tab,url,ui){
 const {table,rankCell,resultDriver,resultTeam}=ui;
 const tabs=[['Yarış','sonuc'],['Power Ranking','performans'],['Sıralama','siralama'],['Sprint','sprint'],['Sprint sıralaması','sprint-siralama'],['Hızlı tur analizi','analiz'],['Tur karşılaştırması','turlar'],['Lastikler','lastikler'],['Yarış akışı','akis'],['Temaslar','temaslar']];
 const [label,key]=tabs.find(([name,slug])=>tab===name||slug===tab)||tabs[0];
 const nav='<nav class="race-data-tabs" aria-label="Etap verileri">'+tabs.map(([text,slug])=>`<a href="${url}/${slug}"${key===slug?' aria-current="page"':''}>${text}</a>`).join('')+'</nav>';
 if(key==='performans')return nav+powerView(event,ui);
 if(key==='temaslar')return nav+contactView(telemetry,ui);
 if(['sonuc','turlar','lastikler','akis'].includes(key)){
  const correction=key==='sonuc'?'<p class="note"><strong>Lig düzeltmesi</strong> · Yusuf Aksu 10. (1 puan), Talha Aydınlık 11. (0 puan). Süreler ve tur sayıları oyundaki finişi gösterir.</p>':'';
  return nav+correction+raceBody(telemetry,key,{...ui,weekLeader:event.power[0]});
 }
 if(key==='analiz')return nav+analysisShell();
 const rows=event.results.filter(r=>r.session===label);

 const race=key==='sprint',prefix=key==='siralama'?'Q':'SQ';
 const best=[0,1,2].map(i=>Math.min(...rows.map(r=>r.times?.[i]||Infinity)));
 const info=race?'11 Aralık · Paylaşılan puan ekranında görünen 14 pilot.':prefix==='Q'?'11 Aralık · Q3’te ilk iki pilot arasındaki fark 0,027 sn.':'11 Aralık · SQ1 ve SQ2 oyun klasmanından, SQ3 son zamanlama kaydından alındı. SQ2’de bazı turlar son klasmanda yer almıyor.';
 return nav+`<section class="race-report"><div class="analysis-heading"><h2>${label}</h2>${race?'':`<a class="text-link" href="${url}/analiz/${prefix}3">Hızlı turları karşılaştır</a>`}</div><p class="note">${info}</p>`+
 table(['Sıra','Pilot','Takım',...race?['Puan']:[prefix+'1',prefix+'2',prefix+'3','Final farkı']],rows.map(r=>
  `<tr><td>${rankCell(r.position)}</td><td>${resultDriver(r.name,false,r.team)}</td><td>${resultTeam(r.team,false)}</td>`+
  (race?`<td class="points">${r.points}</td>`:best.map((v,i)=>`<td class="${r.times[i]===v?'q-best':''}">${r.times[i]===null?'Süresiz':time(r.times[i])}</td>`).join('')+
  `<td>${r.times[2]&&r.position!==1?'+'+((r.times[2]-best[2])/1000).toFixed(3):'—'}</td>`)+
  '</tr>'),'race-qualifying-table china-results')+'</section>';
}
