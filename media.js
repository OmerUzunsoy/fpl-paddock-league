// GitHub Pages can return an empty response with status 200. A decode
// failure fires an image error even when the HTTP status indicates success.
const source='https://raw.githubusercontent.com/OmerUzunsoy/fpl-paddock-league/main/';
const backups=new Map();
function candidates(path,alternate){
 if(!/^assets\/[\w/-]+\.(?:webp|png|svg|jpg)$/i.test(path))return [];
 return [path,source+path,...(alternate&&alternate!==path?[alternate,source+alternate]:[])];
}
export function protectImages(){
 function recover(img){
  if(!(img instanceof HTMLImageElement)||!img.isConnected)return;
  const current=img.getAttribute('src');
  const path=img.dataset.original||current;
  const list=candidates(path,img.dataset.alternate);
  const index=list.indexOf(current);
  if(index<0)return;
  const cached=backups.get(path);
  const next=list.indexOf(cached)>index?cached:list[index+1];
  if(!next||next===current)return;
  img.dataset.original=path;
  img.loading='eager';
  img.referrerPolicy='no-referrer';
  img.src=next;
 }
 document.addEventListener('error',e=>{
  if(e.target instanceof HTMLImageElement)recover(e.target);
 },true);
 document.addEventListener('load',e=>{
  const img=e.target;
  if(img instanceof HTMLImageElement&&img.dataset.original&&img.naturalWidth)
   backups.set(img.dataset.original,img.getAttribute('src'));
 },true);
 for(const img of document.images)if(img.complete&&!img.naturalWidth)recover(img);
}
export async function posterImage(path,alternate){
 if(!path)return null;
 for(const url of candidates(path,alternate)){
  const img=new Image();
  img.crossOrigin='anonymous';
  img.referrerPolicy='no-referrer';
  img.src=url;
  try{await img.decode();return img}catch{/* Try the same asset from the repository. */}
 }
 return null;
}
