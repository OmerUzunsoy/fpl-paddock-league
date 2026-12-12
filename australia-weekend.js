import capture from './australia-data.js';

// FPL's published qualifying classification, including the listed grid penalties.
const poleMs=75359;
const classification=[
 ['Umut Kaan Cin','Kick Sauber',0],
 ['Utku','McLaren',248],
 ['Ömer Uzunsoy','Red Bull',681],
 ['Talha','Red Bull',713],
 ['Efe Candan','Alpine',1278],
 ['Kaan Kayra','Ferrari',1311],
 ['Ahmet','Haas',1323],
 ['Efe Yılmaz','Haas',1816],
 ['Yusuf','Mercedes',2749],
 ['Talha Aydınlık','Alpine',10469],
 ['Ege T.','Ferrari',2009,3],
 ['Ömer Asarkaya','Aston Martin',null],
 ['Kerem D.','Mercedes',null],
 ['Yusuf H.','Williams',null],
 ['Asım Çakır','Racing Bulls',null,10],
 ['Mehmet A. Kılıç','McLaren',null,0,'DNP'],
 ['Fatih A.','Aston Martin',null,0,'DNP'],
];

const qualifying=classification.map(([name,team,gapMs,gridPenalty=0,status],index)=>({
 name,team,position:index+1,gapMs,bestLapMs:gapMs==null?null:poleMs+gapMs,gridPenalty,
 status:status||(gapMs==null?'NT':'FIN'),session:'Sıralama',points:0,
}));
const nonStarters=[{
 name:'Ömer Uzunsoy',pilotId:'p1',team:'Red Bull',status:'DNS',position:null,grid:null,points:0,session:'Yarış',
}];

export default {...capture,qualifying,nonStarters,driverOfTheDay:'Mehmet A. Kılıç'};
