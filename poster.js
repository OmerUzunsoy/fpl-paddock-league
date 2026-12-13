// Local, portrait PNG export. No account or external image service.
async function load(src){
 if(!src)return null;
 const im=new Image();im.src=src;
 try{await im.decode();return im}catch{return null}
}
export async function poster(event,results,session,ui){
 const {nameOf,byName,currentTeam,team}=ui;
 const entrants=results.filter(x=>x.session===session).slice().sort((a,b)=>(a.position??99)-(b.position??99));
 if(!entrants.length)throw Error('Sonuç yok');
 const win=entrants[0],champ=byName(win.name);
 const [logo,photo,flag,face]=await Promise.all(['assets/fpl-league.png',event.photo,event.flag,champ?.leaguePortrait?champ.portrait:null].map(load));
 const canvas=document.createElement('canvas');
 canvas.width=1080;canvas.height=1920;
 const c=canvas.getContext('2d');
 const text=(str,x,y,size,color='#fff',align='left',max=950)=>{
  c.fillStyle=color;c.textAlign=align;c.font='800 '+size+'px "Exo 2", Arial';c.fillText(str,x,y,max);
 };
 const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
 const hero=face?face:photo;
 await document.fonts.ready;
 rect(0,0,1080,1920,'#0b0c14');
 if(photo){
  c.globalAlpha=.42;
  const scale=Math.max(1080/photo.width,610/photo.height);
  c.drawImage(photo,0,0,photo.width*scale,photo.height*scale);c.globalAlpha=1;
 }
 const shade=c.createLinearGradient(0,40,0,610);shade.addColorStop(0,'#0b0c14aa');shade.addColorStop(1,'#0b0c14');
 rect(0,0,1080,610,shade);
 rect(0,0,1080,14,'#fa281f');
 if(logo)c.drawImage(logo,52,65,238,79);
 text((event.archived?'1':'2')+'. SEZON    /    ETAP '+String(event.round).padStart(2,'0'),1018,119,32,'#eee','right');
 if(face){
  const h=332,w=h*hero.width/hero.height;
  c.drawImage(face,848-w/2,168,w,h);
 }
 if(flag)c.drawImage(flag,65,219,75,47);
 text('GRAND PRIX',160,258,42,'#e0e0ed');
 text(event.name.toLocaleUpperCase('tr'),59,354,96,'#fff','left',face?610:960);
 text(session.toLocaleUpperCase('tr')+' SONUCU',64,407,39,'#ff574f');
 text('P1    '+nameOf(win.name),64,472,43,'#ffda7c','left',610);
 rect(58,500,964,4,'#ed211d');
 const step=Math.min(88,1200/entrants.length);
 for(const [label,x] of [['SIRA',66],['PİLOT',183],['TAKIM',594]])text(label,x,553,24,'#aeb0c1');
 text('PUAN',997,553,24,'#aeb0c1','right');
 entrants.forEach((p,i)=>{
  const y=575+i*step,t=event.archived?team(p.team):currentTeam(p.team);
  rect(58,y,964,step-3,i%2?'#171822':'#21232e');
  rect(156,y+7,7,step-17,t?.color||'#aaa');
  const status=['DNF','DSQ','DNS'].includes(p.status)?p.status:null;
  const baseline=y+step*.65;
  text(status||String(p.position??'—').padStart(2,'0'),105,baseline,status?27:36,status?'#ff8585':['#ffe399','#dfecff','#f7b387'][i]||'#fff','center');
  text(nameOf(p.name),184,baseline,35,'#fff','left',388);
  text(p.team||'—',594,baseline,30,'#c9cada','left',285);
  text(p.points??0,997,baseline,37,'white','right');
 });
 text('FORMULA PADDOCK LEAGUE',60,1850,30,'#dddfea');
 text('FPL',1018,1850,38,'#ff453e','right');
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
 if(!blob)throw Error('PNG');
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);
 a.download='FPL-S'+(event.archived?1:2)+'-'+event.name+'-'+session+'.png';
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
