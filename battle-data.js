// Offline summaries keyed by race and driver. Durations in seconds.
import miami from './miami-battles.js';
import jeddah from './jeddah-battles.js';
import bahrain from './bahrain-battles.js';
import suzuka from './suzuka-battles.js';
export const battles={
 miami,
 'suudi-arabistan':jeddah,
 bahreyn:bahrain,
 japonya:suzuka,
 "avustralya": {
  "p2": {"first":3,"excluded":[7,18,19,23,24,25,26,34],"defense":[81.57,"p9",6,6]},
  "p5": {"first":5,"excluded":[7,18,19,23,24,25,26,39,40,41,42],"defense":[164.73,"p2",16,17]},
  "p10": {"first":9,"excluded":[7,15,16,23,24,25,26,33,34,38,39,40,41,42],"defense":[81.38,"umut-kaan-cin",14,14]},
  "p4": {"first":8,"excluded":[7,14,15,16],"defense":[82.43,"p7",10,10]},
  "p6": {"first":2,"excluded":[7,23,24,25,26,39,40,41,42,43,44],"defense":[81.31,"p10",13,13]},
  "p31": {"first":11,"excluded":[3,4,6,7,8,9],"defense":[3.55,"asim-cakir",2,2]},
  "umut-kaan-cin": {"first":1,"excluded":[7,8,10,11,23,24,25,26,27,39,40,41,42,43],"defense":[41.2,"p3",13,13]},
  "asim-cakir": {"first":12,"excluded":[6,7,16,17,22,23,24,25,27,28,36,37,38,39],"defense":[44.61,"talha-aydinlik",11,11]},
  "p9": {"first":4,"excluded":[7,23,24,25,26,39,40,41,42],"defense":[81.95,"p2",12,12]},
  "efe-candan": {"first":14,"excluded":[7,14,15,16,22,23,24,25,26,38,39,40,41,42],"defense":[46.36,"talha-aydinlik",38,38]},
  "p32": {"first":13,"excluded":[],"defense":[24.2,"efe-candan",2,2]},
  "p7": {"first":7,"excluded":[7,23,24,25,26,39,40,41,42],"defense":[81.93,"talha-aydinlik",3,3]},
  "talha-aydinlik": {"first":6,"excluded":[4,5,6,7,23,24,25,26,28,29,30],"defense":[53.5,"p4",3,3]},
  "p3": {"first":10,"excluded":[7,23,24,25,26,39,40,41,42],"defense":[57.18,"p10",9,9]}
 },
 "cin": {
  "p4": {"first":11,"excluded":[17,18,19,20,21,23,24,25,26,27,30,31],"defense":[83.45,"talha-aydinlik",29,29]},
  "p31": {"first":13,"excluded":[13,14,16,17,18,19,20,21,22,23,24,25,26,27],"defense":[72.05,"talha-aydinlik",6,6]},
  "p10": {"first":6,"excluded":[],"defense":[98.61,"p9",14,14]},
  "p2": {"first":5,"excluded":[16,17,18,19,20,21,24,25,26,27],"defense":[83.95,"efe-yilmaz",12,12]},
  "p9": {"first":8,"excluded":[17,18,19,20,21,24,25,26,27],"defense":[97.35,"p3",54,54]},
  "p7": {"first":12,"excluded":[17,18,19,20,21,23,24,25,26,27,54,55],"defense":[202.11,"p1",27,29]},
  "p1": {"first":3,"excluded":[17,18,19,20,21,22,23,24,25,26,27],"defense":[97.35,"p9",55,55]},
  "p8": {"first":14,"excluded":[2,3,16,17,18,19,20,21,23,24,25,26,27,43,44],"defense":[97.91,"p7",28,28]},
  "p5": {"first":7,"excluded":[17,18,19,20,21,22,23,24,25,26,27,28,29],"defense":[98.2,"p9",2,2]},
  "p3": {"first":1,"excluded":[16,17,18,19,20,21,22,24,25,26,27,28,30,31],"defense":[97.84,"umut-kaan-cin",8,8]},
  "emir-yaltirak": {"first":15,"excluded":[7,8,16,17,18,19,20,22,23,24,25,26,27,40,41],"defense":null},
  "p6": {"first":4,"excluded":[17,18,19,20,21,24,25,26,27,39,40],"defense":[97.7,"p9",38,38]},
  "umut-kaan-cin": {"first":2,"excluded":[17,18,19,20,21,24,25,26,27,28],"defense":[302.41,"p1",14,17]},
  "efe-yilmaz": {"first":9,"excluded":[17,18,19,20,21,24,25,26,27,48,49],"defense":[99.01,"p2",4,4]},
  "talha-aydinlik": {"first":10,"excluded":[17,18,19,20,21,23,24,25,26,27,30,31],"defense":[98.8,"p4",2,2]}
 }
};
