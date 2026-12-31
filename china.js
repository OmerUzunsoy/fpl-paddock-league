import {rosterAt} from './roster.js';
import telemetry from './china-data.js';
import {raceBody} from './race-telemetry.js';
import {fuelView} from './fuel.js';
import {weekendRanking,powerView,contactView} from './power.js';
import {analysisShell} from './lap-analysis.js';

// The confirmed race order matches the original game classification.
const roster=rosterAt(2);
function entrant(id){
 if(id==='p8')return {name:'Miras Old',team:'Williams',pilotId:id};
 if(id==='36')return {name:'Araç #36',team:'Kick Sauber'};
 const {name,team}=roster.find(p=>p.id===id);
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
const sprint=['p3','umut-kaan-cin','p2','p6','p5','p4','p7','p9','talha-aydinlik','p10','p27','emir-yaltirak','asim-cakir','p8']
 .map((id,i)=>({...entrant(id),session:'Sprint',position:i+1,points:Math.max(0,8-i),classified:true}));
const results=[...classification(sq,'Sprint sıralaması'),...sprint,...classification(q,'Sıralama'),
 ...telemetry.drivers.map(({name,pilotId,team,position,grid,status,points})=>({name,pilotId,team,position,grid,status,points,session:'Yarış'}))];
const power=weekendRanking(results,telemetry.drivers);
export const china={
 results,telemetry,power,ratingAssessments:power.map(({pilotId,score})=>({pilotId,score})),
 traces:['cin-yaris.json',...['Q3','Q2','Q1','SQ3','SQ2','SQ1'].map(label=>'cin-'+label.toLowerCase()+'.json')]
};
const time=ms=>ms?Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+'.'+String(ms%1000).padStart(3,'0'):'—';
// Sprint etaplarının (Çin, Miami) ortak raporu.
export function sprintReport(event,tab,url,ui){
 const {table,rankCell,resultDriver,resultTeam}=ui;
 const tabs=[['Yarış','sonuc'],['Power Ranking','performans'],['Sıralama','siralama'],['Sprint','sprint'],['Sprint sıralaması','sprint-siralama'],['Hızlı tur analizi','analiz'],['Tur karşılaştırması','turlar'],['Lastikler','lastikler'],['Yakıt','yakit'],['Yarış akışı','akis'],['Temaslar','temaslar']];
 const [label,key]=tabs.find(([name,slug])=>tab===name||slug===tab)||tabs[0];
 const nav='<nav class="race-data-tabs" aria-label="Etap verileri">'+tabs.map(([text,slug])=>`<a href="${url}/${slug}"${key===slug?' aria-current="page"':''}>${text}</a>`).join('')+'</nav>';
 if(key==='performans')return nav+powerView(event,ui);
 if(key==='yakit')return nav+fuelView(event,ui);
 if(key==='temaslar')return nav+contactView(event.telemetry,ui);
 if(['sonuc','turlar','lastikler','akis'].includes(key)){
  const correction=key==='sonuc'&&event.id==='cin'?'<p class="note"><strong>Klasman düzeltmesi</strong> · Talha Aydınlık 56 turla 10. (1 puan), Yusuf Aksu 55 turla 11. (0 puan). Sıralamada önce tamamlanan tur sayısı dikkate alındı.</p>':'';
  return nav+correction+raceBody(event.telemetry,key,{...ui,weekLeader:event.power[0]});
 }
 if(key==='analiz')return nav+analysisShell();
 const rows=event.results.filter(r=>r.session===label);

 const race=key==='sprint',prefix=key==='siralama'?'Q':'SQ';

 const info=event.notes?.[label]??(race?'11 Aralık · Güncellenen sprint klasmanında Ege Tuna 6. (3 puan), Yusuf Aksu 7. (2 puan).':prefix==='Q'?'11 Aralık · Q3’te ilk iki pilot arasındaki fark 0,027 sn.':'11 Aralık · SQ1 ve SQ2 oyun klasmanından, SQ3 son zamanlama kaydından alındı. SQ2’de bazı turlar son klasmanda yer almıyor.');
 return nav+sessionTable(rows,label,prefix,race,info,url,ui);
}
export function sessionTable(rows,label,prefix,race,info,url,{table,rankCell,resultDriver,resultTeam}){
 const single=!race&&rows.every(r=>r.times?.length===1);
 const final=single?0:2;
 const best=(single?[0]:[0,1,2]).map(i=>Math.min(...rows.map(r=>r.times?.[i]||Infinity)));
 return `<section class="race-report"><div class="analysis-heading"><h2>${label}</h2>${race||!url?'':`<a class="text-link" href="${url}/analiz/${prefix}${single?'':'3'}">Hızlı turları karşılaştır</a>`}</div><p class="note">${info}</p>`+
 table(['Sıra','Pilot','Takım',...race?['Puan']:single?['Tur süresi','Fark']:[prefix+'1',prefix+'2',prefix+'3','Final farkı']],rows.map(r=>
  `<tr><td>${r.position==null?'—':rankCell(r.position)}</td><td>${resultDriver(r.name,false,r.team)}</td><td>${resultTeam(r.team,false)}</td>`+
  (race?`<td class="points">${r.status&&r.status!=='FIN'?`<small class="stage-status">${r.status}</small>`:r.points}</td>`:best.map((v,i)=>`<td class="${r.times[i]===v?'q-best':''}">${r.times[i]===null?'Süresiz':time(r.times[i])}</td>`).join('')+
  `<td>${r.status==='DSQ'?'DSQ':r.times[final]&&r.position!==1?'+'+((r.times[final]-best[final])/1000).toFixed(3):'—'}</td>`)+
  '</tr>'),'race-qualifying-table china-results')+'</section>';
}
