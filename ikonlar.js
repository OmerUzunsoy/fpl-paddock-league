// İkon kartları: Paket aç, FPL Draft, Takımını kur, Kart düellosu ve VS arenası aynı listeyi kullanır.
// Puanlar elle verilir (hız, yarış, istikrar, lastik, sıralama, disiplin, start). Alt satırdaki sayılar gerçek sonuçlardan gelir.
// Buradaki bir puan değişirse supabase/arena.sql içindeki arena_cards tablosu da güncellenir.
import {currentPilots,seasonRoster,academyPilots} from './roster.js';
import {L,championshipPoints} from './logic.js';
import {newSeason} from './season.js';

const list=[
 {id:'umut-kaan-cin',ovr:99,marks:[99,99,99,99,99,99,99],sub:'Bir dönemin efsanesi',now:true},
 {id:'p2',ovr:98,marks:[96,98,99,99,95,99,98],sub:'Geçen sezonun şampiyonu'},
 {id:'p1',ovr:97,marks:[97,99,95,96,94,98,99],sub:'Geçen sezon en çok kazanan'},
 {id:'p3',ovr:95,marks:[98,95,92,91,99,94,93],sub:'Geçen sezonun üçüncüsü'},
 {id:'p4',ovr:92,marks:[91,90,94,93,89,96,91],sub:'Geçen sezonun dördüncüsü'},
 {id:'p6',ovr:91,marks:[94,91,88,92,95,90,87],sub:'Geçen sezonun podyum avcısı'}
];
function card(x){
 const old=L.pilots.find(p=>p.id===x.id),rows=x.now?newSeason.races.filter(e=>e.completed).flatMap(e=>e.results.filter(r=>r.pilotId===x.id)):L.results.filter(r=>r.name===old?.name);
 const races=rows.filter(r=>r.session==='Yarış'),points=x.now?rows.reduce((n,r)=>n+(r.points||0),0):championshipPoints(old?.name);
 const found=currentPilots.find(p=>p.id===x.id)||seasonRoster.find(p=>p.id===x.id);
 if(!races.length||!found)return null;
 // Site ayrılan pilotun fotoğrafını göstermez, ikonda görünsün diye durumu değiştirilir.
 return {key:'ikon-'+x.id,pilot:{...found,rosterStatus:'ikon'},team:races.at(-1).team,ovr:x.ovr,event:null,sub:x.sub,attributes:x.marks,
  foot:`${points} puan · ${races.filter(r=>r.position===1).length} galibiyet · ${races.filter(r=>r.position&&r.position<=3).length} podyum`};
}
export const icons=list.map(card).filter(Boolean);
export const zero={key:'x0',tier:5,secret:true,pilot:{...academyPilots[0],raceNumber:'??'},team:null,ovr:100,event:null,sub:'Admin Power',labels:Array(7).fill('????'),attributes:Array(7).fill(100),art:'assets/drivers/p8.webp'};
export const zeroOdds=1e-4;
export const shown=(c,v)=>c.secret?'??':v;
// Dağıtılan her kart aynı küçük ihtimalle değişir. Aynı pilot elde iki kez bulunmaz.
export function slip(list,taken=[]){
 const i=list.findIndex(()=>Math.random()<zeroOdds),id=zero.pilot.id;
 if(i>=0&&!taken.includes(id)&&!list.some((c,j)=>j!==i&&c.pilot.id===id))list[i]=zero;
 return list;
}
