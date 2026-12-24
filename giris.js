// Sağ üstteki hesap alanı: girişten önce Discord düğmesi, girişten sonra profil resmi ve menüsü.
import * as cloud from './bulut.js';

export function giris(box,{esc,nameOf}){
 if(!box||!cloud.ready)return;
 const initials=name=>esc(String(name||'?').trim().split(/\s+/).map(w=>[...w][0]).slice(0,2).join('').toLocaleUpperCase('tr'));
 const picture=u=>`<span class="a-pic">${initials(u.name)}${/^https:\/\//.test(u.avatar||'')?`<img src="${esc(u.avatar)}" alt="" referrerpolicy="no-referrer">`:''}</span>`;
 let open=false;
 const menu=()=>box.querySelector('.a-menu'),button=()=>box.querySelector('.a-button');
 function show(next,focus){
  open=next;
  if(!menu())return;
  menu().hidden=!open;button().setAttribute('aria-expanded',String(open));
  if(focus)(open?menu().querySelector('a,button'):button()).focus();
 }
 function draw(){
  const u=cloud.user(),{busy,failed}=cloud.status();
  document.documentElement.classList.toggle('signed-in',Boolean(u));
  if(!u){
   open=false;
   box.innerHTML=`<button type="button" class="a-login" data-login ${busy?'disabled':''} title="Discord ile giriş yap"><img src="assets/discord.svg" alt="" width="18" height="18">${busy?'Giriliyor…':failed?'Tekrar dene':'Giriş yap'}</button>${failed?'<p class="a-error" role="alert">Giriş tamamlanamadı.</p>':''}`;
   return;
  }
  const who=cloud.person({name:u.name,pilot_id:u.pilot,boss_team:u.boss},nameOf);
  box.innerHTML=`<button type="button" class="a-button" aria-expanded="${open}" aria-controls="hesap-menu" aria-label="Hesabım: ${esc(u.name)}" title="${esc(u.name)}">${picture(u)}</button>
  <div class="a-menu" id="hesap-menu" ${open?'':'hidden'}><div class="a-who">${picture(u)}<p><strong>${esc(u.name)}</strong><small>${!u.known?'':who.role==='izleyici'?'İzleyici':esc(who.name)}</small>${who.role==='izleyici'?'':`<small class="a-role">${esc(who.tag)}</small>`}</p></div>
   ${who.role==='patron'?'<a href="#patron">Patron masam</a>':''}<a href="#tahminler">Tahminim</a><a href="#fantasy">Fantasy kadrom</a>${who.role==='pilot'?`<a href="#pilot/${esc(u.pilot)}">Pilot profilim</a>`:who.role==='patron'?`<a href="#takim/${encodeURIComponent(u.boss)}">Takımım</a>`:''}<a href="#oyunlar">Mini oyunlar</a><button type="button" data-logout>Çıkış yap</button></div>`;
  // Resim açılmazsa altındaki baş harfler görünür.
  box.querySelectorAll('.a-pic img').forEach(img=>img.addEventListener('error',()=>img.remove()));
 }
 box.addEventListener('click',e=>{
  if(e.target.closest('.a-button'))show(!open,e.detail===0);
  else if(e.target.closest('[data-logout]')){show(false);cloud.signOut();}
  else if(e.target.closest('.a-menu a'))show(false);
 });
 document.addEventListener('click',e=>{
  const login=e.target.closest?.('[data-login]');
  if(login){login.disabled=true;cloud.signIn().catch(error=>{console.error(error);login.disabled=false;});}
  if(open&&!box.contains(e.target))show(false);
 });
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&open)show(false,true);});
 // Giriş sayfasından geri dönülürse düğme kilitli kalmasın.
 addEventListener('pageshow',e=>{if(e.persisted)draw();});
 cloud.onChange(draw);
 draw();
}
