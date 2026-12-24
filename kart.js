// Sezon özeti kartı: pilotun 2. sezonu, Instagram hikâyesi boyutunda (1080×1920) PNG.
import {posterImage} from './media.js';

const W=1080,H=1920,dark='#0b0d13';
const medal={1:['#f1c550','#2a1f00'],2:['#c3ccdb','#1b2230'],3:['#dd9a68','#2c1503']};

async function draw(s,ui){
 const {nameOf}=ui,{me,team,past}=s;
 const [logo,photo,...flags]=await Promise.all([posterImage('assets/fpl-logo.png'),posterImage(me.portrait,me.thumbnail),...past.map(({e})=>posterImage(e.flag)),
  document.fonts.load('800 80px "Exo 2"').then(()=>null),document.fonts.load('600 40px "Titillium Web"').then(()=>null)]);
 const canvas=document.createElement('canvas');
 canvas.width=W;canvas.height=H;
 const c=canvas.getContext('2d');
 const text=(value,x,y,size,{color='#fff',align='left',italic=false,body=false,max}={})=>{
  c.font=`${italic?'italic ':''}${body?600:800} ${size}px ${body?'"Titillium Web"':'"Exo 2"'}, Arial`;
  c.fillStyle=color;c.textAlign=align;c.fillText(value,x,y,max);
 };
 // Uzun soyadı sıkıştırmak yerine punto küçülür.
 const fit=(value,size,room)=>{
  c.font=`italic 800 ${size}px "Exo 2", Arial`;
  return Math.min(size,Math.floor(size*room/c.measureText(value).width));
 };
 const slab=(points,fill)=>{c.fillStyle=fill;c.beginPath();points.forEach(([x,y])=>c.lineTo(x,y));c.closePath();c.fill();};
 const box=(x,y,w,h,r,fill)=>{c.fillStyle=fill;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();};

 c.fillStyle=dark;c.fillRect(0,0,W,H);
 const paint=c.createLinearGradient(0,0,0,1100);
 paint.addColorStop(0,team.color);paint.addColorStop(1,`color-mix(in srgb, ${team.color} 45%, ${dark})`);
 slab([[560,0],[W,0],[W,1100],[245,1100]],paint);
 for(const [x,w] of [[520,16],[485,8]])slab([[x,0],[x+w,0],[x+w-315,1100],[x-315,1100]],paint);

 if(photo){
  const scale=Math.min(900/photo.height,860/photo.width),w=photo.width*scale,h=photo.height*scale;
  c.drawImage(photo,745-w/2,1100-h,w,h);
 }else if(me.raceNumber!=null)text(String(me.raceNumber),770,960,430,{italic:true,align:'center',color:dark});
 const shade=c.createLinearGradient(0,860,0,1100);
 shade.addColorStop(0,'#0b0d1300');shade.addColorStop(1,dark);
 c.fillStyle=shade;c.fillRect(0,860,W,242);

 if(logo)c.drawImage(logo,60,110,300,100);
 text('2. SEZON',62,282,44,{color:'#d5d9e6'});
 c.shadowColor='#0b0d13';c.shadowBlur=34;
 text('P'+me.rank,me.rank>9?52:46,610,me.rank>9?236:300,{italic:true});
 text(me.points+' puan',62,712,80);
 text(past.length+' etap sonunda',64,772,42,{body:true,color:'#e3e6ef'});
 c.shadowBlur=0;

 const words=nameOf(me.name).split(' '),last=words.pop().toLocaleUpperCase('tr'),first=words.join(' ');
 if(first)text(first,64,1096,66);
 text(last,58,1236,fit(last,158,960),{italic:true});
 box(64,1272,12,46,3,team.color);
 text(me.team+(me.raceNumber!=null?'  #'+me.raceNumber:''),94,1311,44,{body:true,color:'#d5d9e6',max:900});

 [['Galibiyet',s.wins],['Podyum',s.podiums],['En iyi',s.best?'P'+s.best:'—'],['Reyting',s.rating??'—']].forEach(([label,value],i)=>{
  const x=64+i*245;
  text(String(value),x,1448,88);
  text(label,x,1496,36,{body:true,color:'#a4abbe'});
 });

 // Etap sayısı arttıkça hücreler küçülür: 24 yarış 3 sıraya sığar.
 const n=past.length,cols=n<=6?Math.max(n,1):n<=12?6:8,rowCount=Math.ceil(n/cols),gap=10;
 const w=(952-gap*(cols-1))/cols,h=Math.min(190,(232-gap*(rowCount-1))/rowCount),tight=h<120;
 past.forEach(({r,out,label},i)=>{
  const x=64+(i%cols)*(w+gap),y=1546+Math.floor(i/cols)*(h+gap),flag=flags[i];
  const [fill,ink]=!out&&medal[r.position]&&label==='P'+r.position?medal[r.position]:['#1a1e2a',out?'#8b92a6':'#fff'];
  box(x,y,w,h,14,fill);
  const fw=tight?33:57,fh=tight?22:38;
  if(tight){
   if(flag)c.drawImage(flag,x+9,y+h/2-fh/2,fw,fh);
   text(label,x+w-9,y+h/2+12,label.length>3?25:33,{align:'right',color:ink,max:w-fw-24});
  }else{
   if(flag)c.drawImage(flag,x+w/2-fw/2,y+h*.17,fw,fh);
   text(label,x+w/2,y+h*.8,Math.min(66,h*.38),{align:'center',color:ink,max:w-16});
  }
 });
 text('omeruzunsoy.github.io/fpl-paddock-league',W/2,1862,35,{body:true,align:'center',color:'#a4abbe'});
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
 if(!blob)throw Error('PNG');
 return blob;
}

export function kart(ui){
 const {esc,nameOf,summary}=ui;
 const dialog=document.createElement('dialog');
 dialog.className='card-dialog';
 dialog.setAttribute('aria-label','Sezon özeti kartı');
 document.body.append(dialog);
 let address,turn=0;
 const clear=()=>{if(address)URL.revokeObjectURL(address);address=null;dialog.innerHTML='';};
 dialog.addEventListener('close',()=>{turn++;clear();});
 dialog.addEventListener('click',e=>{if(e.target===dialog||e.target.closest('[data-close]'))dialog.close();});

 async function open(id){
  const s=summary(id);
  if(!s)return;
  const mine=++turn,name=nameOf(s.me.name);
  clear();
  dialog.innerHTML='<div class="card-frame"><p>Kart hazırlanıyor…</p></div><div class="card-tools"><button type="button" data-close>Kapat</button></div>';
  if(!dialog.open)dialog.showModal();
  let blob;
  try{blob=await draw(s,ui);}
  catch(error){
   console.error(error);
   if(mine===turn)dialog.querySelector('.card-frame').innerHTML='<p>Kart hazırlanamadı. Pencereyi kapatıp tekrar dene.</p>';
   return;
  }
  if(mine!==turn)return;
  const file=new File([blob],'FPL-S2-'+name.replace(/\s+/g,'-')+'.png',{type:'image/png'});
  address=URL.createObjectURL(blob);
  dialog.querySelector('.card-frame').innerHTML=`<img src="${address}" width="${W}" height="${H}" alt="${esc(name)}, 2. sezon özeti: ${s.me.rank}. sıra, ${s.me.points} puan">`;
  const canShare=navigator.canShare?.({files:[file]})&&matchMedia('(pointer:coarse)').matches;
  dialog.querySelector('.card-tools').innerHTML=(canShare?'<button type="button" class="cta" data-send>Paylaş</button>':'')+
   `<a class="cta${canShare?' ghost':''}" href="${address}" download="${esc(file.name)}">Resmi indir</a><button type="button" data-close>Kapat</button>`;
  const send=dialog.querySelector('[data-send]');
  if(send)send.onclick=()=>navigator.share({files:[file],title:name+' · FPL 2. sezon'}).catch(()=>{});
  dialog.querySelector('.cta').focus();
 }
 document.addEventListener('click',e=>{const b=e.target.closest('[data-card]');if(b)open(b.dataset.card);});
 window.addEventListener('hashchange',()=>{if(dialog.open)dialog.close();});
}
