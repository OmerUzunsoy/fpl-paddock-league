// Run before publishing to Pages. Version all local ESM dependencies together.
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname,resolve} from 'node:path';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=path=>readFileSync(resolve(root,path),'utf8');
const html=read('index.html');
const prior=Number(html.match(/name="fpl-release" content="(\d+)"/)[1]);
const version=Math.max(prior+1,Date.now());
const imports={};
function collect(name){
 if(imports[name])return;
 imports[name]=name+'?v='+version;
 const source=read(name);
 for(const [,dependency] of source.matchAll(/(?:\bfrom\s*|\bimport\()['"](\.\/[\w-]+\.js)['"]/g))collect(dependency);
}
let result=html.replace(/name="fpl-release" content="\d+"/,'name="fpl-release" content="'+version+'"')
 .replace(/(src|href)="([\w-]+\.(?:js|css))(?:\?v=\d+)?"/g,(_,attribute,file)=>{
  if(file.endsWith('.js'))collect('./'+file);
  else read(file);
  return attribute+'="'+file+'?v='+version+'"';
 });
result=result.replace(/<script type="importmap">[\s\S]*?<\/script>/,
 '<script type="importmap">'+JSON.stringify({imports},null,2)+'</script>');
const newline=html.includes('\r\n')?'\r\n':'\n';
writeFileSync(resolve(root,'index.html'),result.replace(/\r?\n/g,newline));
console.log(version,Object.keys(imports).length+' modules');
