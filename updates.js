// An already open tab can outlive a Pages deployment. Check only while visible.
const release=Number(document.querySelector('meta[name="fpl-release"]').content);
const button=document.getElementById('fpl-update');
let lastCheck=0,checking=false;
function applyUpdate(version){
 const target=new URL(location.href);
 if(Number(target.searchParams.get('fpl'))>=version)return;
 const refresh=()=>{
  const url=new URL(location.href);
  url.searchParams.set('fpl',version);
  location.replace(url.href);
 };
 const home=/^#?($|anasayfa(?:\/|$))/.test(location.hash);
 if(home && window.scrollY<100 && !document.querySelector('dialog[open]') && !document.hidden){
  refresh();
 }else{
  // Preserve active comparisons, filters and the reader's scroll position.
  button.onclick=refresh;
  button.hidden=false;
 }
}
async function checkRelease(){
 if(document.hidden||checking||Date.now()-lastCheck<15000)return;
 checking=true;
 lastCheck=Date.now();
 try{
  const res=await fetch('./index.html?check='+Math.floor(lastCheck/15000),{cache:'no-store',signal:AbortSignal.timeout(8000)});
  if(!res.ok)return;
  const next=Number((await res.text()).match(/<meta name="fpl-release" content="(\d+)">/)?.[1]);
  if(next>release)applyUpdate(next);
 }catch{
  // A transient network error should leave the loaded site usable.
 }finally{checking=false}
}
window.addEventListener('pageshow',checkRelease);
document.addEventListener('visibilitychange',checkRelease);
setInterval(checkRelease,60000);
