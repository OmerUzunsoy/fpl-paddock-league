import {raceBody} from './race-telemetry.js';
import {fuelView} from './fuel.js';
import {powerView,contactView} from './power.js';
import {analysisShell} from './lap-analysis.js';
import {sessionTable} from './china.js';

export function suzukaReport(event,tab,url,ui){
 const tabs=[['Yarış','sonuc'],['Power Ranking','performans'],['Sıralama','siralama'],['Hızlı tur analizi','analiz'],['Tur karşılaştırması','turlar'],['Lastikler','lastikler'],['Yakıt','yakit'],['Yarış akışı','akis'],['Temaslar','temaslar']];
 const [label,key]=tabs.find(([name,slug])=>tab===name||tab===slug)||tabs[0];
 const nav='<nav class="race-data-tabs" aria-label="Etap verileri">'+tabs.map(([text,slug])=>`<a href="${url}/${slug}"${key===slug?' aria-current="page"':''}>${text}</a>`).join('')+'</nav>';
 if(key==='performans')return nav+powerView(event,ui);
 if(key==='yakit')return nav+fuelView(event,ui);
 if(key==='temaslar')return nav+contactView(event.telemetry,ui);
 if(['sonuc','turlar','lastikler','akis'].includes(key))return nav+raceBody(event.telemetry,key,ui);
 if(key==='analiz')return nav+analysisShell();
 const rows=event.results.filter(r=>r.session===label);
 if(event.id==='suudi-arabistan')return nav+sessionTable(rows,label,'Q',false,'22 Aralık · 11 pilot · Tüm dereceler yumuşak lastikle kaydedildi.',null,ui);
 if(event.id==='bahreyn')return nav+sessionTable(rows,label,'Q',false,'18 Aralık · Tek seans · '+rows.length+' pilot',url,ui);
 const gap=((rows[1].times[2]-rows[0].times[2])/1000).toFixed(3).replace('.',',');
 return nav+sessionTable(rows,label,'Q',false,'15 Aralık · Q3’te ilk iki pilot arasındaki fark '+gap+' sn.',url,ui);
}
