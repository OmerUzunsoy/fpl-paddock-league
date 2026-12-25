// Telemetri çizgisinden pist ve çevresini kurar. Pist genişliği, duvarlar ve çevre temsilidir.
import * as T from './vendor/three-160.js';
import {V,up,Kit,canvasTexture,clamp,ease,seeded} from './kit3d.js';

const day={night:false,half:7,wall:14,wallOut:24,sun:[.52,.62,-.42],sunColor:0xffefd2,sunPower:3.3,fill:.55,zenith:'#1f5aa8',sky:'#6faee0',horizon:'#d9e6ec',haze:.00095,cloud:.52,
 ground:'grass',soil:[.105,.165,.045],soil2:[.17,.2,.07],apron:.2,gravel:true,tree:'broad',trees:2300,hills:14,ridge:[.13,.2,.2],lamps:false,towers:0,exposure:.92};
const night={...day,night:true,sun:[.35,.9,-.3],sunColor:0xf2f5ff,sunPower:4.1,fill:1.45,zenith:'#03050c',sky:'#0a1122',horizon:'#252b3b',haze:.0013,cloud:0,ridge:[.012,.014,.024],lamps:true,gravel:false,exposure:1.12};
const themes={
 'avustralya':{...day,trees:3000,hills:4,cloud:.42,towers:26},
 'cin':{...day,zenith:'#5f86ad',sky:'#9dbdd3',horizon:'#dfe5e6',haze:.0017,cloud:.7,sunPower:2.7,hills:0,towers:60,trees:1700},
 'japonya':{...day,trees:3600,hills:38,cloud:.46,wheel:true},
 'bahreyn':{...night,half:7.3,wall:17,wallOut:30,ground:'sand',soil:[.3,.215,.125],soil2:[.36,.27,.17],apron:.19,tree:'palm',trees:190,hills:9,towers:14},
 'miami':{...day,half:7,wall:10.5,wallOut:15,street:true,tree:'palm',trees:900,hills:0,towers:60,cloud:.4},
 'suudi-arabistan':{...night,half:6.6,wall:8.9,wallOut:11.5,street:true,ground:'sand',soil:[.17,.145,.11],soil2:[.22,.19,.145],tree:'palm',trees:520,hills:0,towers:150},
};
export const themeFor=id=>themes[id]||day;

export function buildPath(run,xyz,theme){
 const N=run.map.length-1,R=theme.half,wrap=i=>(i%N+N)%N;
 const blur=(a,s)=>{
  const r=Math.ceil(s*2.6),k=[];let sum=0;
  for(let j=-r;j<=r;j++){const g=Math.exp(-j*j/(2*s*s));k.push(g);sum+=g;}
  return a.map((_,i)=>{let n=0;for(let j=-r;j<=r;j++)n+=a[wrap(i+j)]*k[j+r];return n/sum;});
 };
 const blurV=(a,s)=>{const [x,y,z]=['x','y','z'].map(k=>blur(a.map(v=>v[k]),s));return x.map((n,i)=>V(n,y[i],z[i]));};
 const tracks=xyz?Object.values(xyz):[];
 const raw=run.map.slice(0,N).map(([x,z],i)=>{
  if(!tracks.length)return V(x,0,z);
  const axis=k=>tracks.map(t=>t[i][k]).sort((a,b)=>a-b)[tracks.length>>1]/10;
  return V(axis(0),axis(1),axis(2));
 });
 // Turun giriş ve çıkış kayıtları zaman çizgisinde ayrışır; yolu orada birleştir.
 const span=15,entry=raw[N-span].clone(),exit=raw[span].clone();
 for(let j=-span+1;j<span;j++)raw[wrap(j)]=entry.clone().lerp(exit,(j+span)/(span*2));
 const frame=a=>{
  const t=a.map((_,i)=>a[wrap(i+1)].clone().sub(a[wrap(i-1)]).setY(0).normalize());
  return {t,s:t.map(v=>up.clone().cross(v))};
 };
 const race=blurV(raw,tracks.length?1.5:3.2),f=frame(race);
 const bend=race.map((_,i)=>f.t[wrap(i+1)].clone().sub(f.t[wrap(i-1)]).dot(f.s[i])/Math.max(1,race[wrap(i+1)].distanceTo(race[wrap(i-1)])));
 // Yarış çizgisi apekste içe, giriş ve çıkışta dışa yaslanır. Yolun ortasını buna göre bul.
 const short=blur(bend,2),long=blur(bend,14);
 const lean=blur(short.map((k,i)=>Math.tanh((k-long[i])/.0045)*(R-2.2)),3);
 const middle=blurV(race.map((v,i)=>v.clone().addScaledVector(f.s[i],-lean[i])),1.4),m=frame(middle);
 const pos=(a,x)=>{
  const i=Math.floor(x),t=x-i,p=[-1,0,1,2].map(j=>a[wrap(i+j)]);
  const mix=k=>{const [q,b,c,d]=p.map(v=>v[k]);return b+.5*t*(c-q+t*(2*q-5*b+4*c-d+t*(3*(b-c)+d-q)));};
  return V(mix('x'),mix('y'),mix('z'));
 };
 function line(id,n,separate){
  const t=xyz?.[id];
  const off=t&&!separate?blur(race.map((v,i)=>V(...t[i]).multiplyScalar(.1).sub(v).dot(f.s[i])),1.3):race.map(()=>n?1.4:-1.4);
  return race.map((v,i)=>{
   const p=v.clone().addScaledVector(f.s[i],clamp(off[i],-6,6));
   const wide=p.clone().sub(middle[i]).dot(m.s[i]),limit=R+.2;
   return p.addScaledVector(m.s[i],clamp(wide,-limit,limit)-wide);
  });
 }
 // Yol yüzeyi 2,5 metrede bir örneklenir.
 const D=N*2,C=[],U=[],K=[],W=[];
 const at=(a,j)=>a[wrap(j>>1)]*(j%2?.5:1)+(j%2?a[wrap((j>>1)+1)]*.5:0);
 for(let j=0;j<D;j++){C.push(pos(middle,j/2));U.push(at(lean,j));K.push(at(short,j));W.push(at(long,j));}
 const S=C.map((_,j)=>up.clone().cross(C[(j+1)%D].clone().sub(C[(j+D-1)%D]).setY(0).normalize()));
 const dist=[0];for(let j=0;j<D;j++)dist.push(dist[j]+C[j].distanceTo(C[(j+1)%D]));
 return {N,D,R,C,S,U,K,W,dist,total:dist[D],race,middle,side:f.s,bend:short,line,pos,wrap,step:run.step};
}

// Yavaş hesaplanan gökyüzü bir kez dokuya basılır; güneş ve ufuk çizgisi canlı çizilir.
const noise=`float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*n2(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}`;
export function buildSky(renderer,scene,theme){
 const color=c=>new T.Color(c),sun=V(...theme.sun).normalize();
 const target=new T.WebGLRenderTarget(2048,1024,{type:T.HalfFloatType,depthBuffer:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter});
 target.texture.mapping=T.EquirectangularReflectionMapping;
 const bake=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({depthTest:false,depthWrite:false,toneMapped:false,
  uniforms:{zen:{value:color(theme.zenith)},sky:{value:color(theme.sky)},hor:{value:color(theme.horizon)},gnd:{value:new T.Color(...theme.soil).lerp(new T.Color(.16,.16,.16),.62)},cloud:{value:theme.cloud},night:{value:theme.night?1:0},sun:{value:sun}},
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`varying vec2 vUv;uniform vec3 zen,sky,hor,gnd,sun;uniform float cloud,night;${noise}
  void main(){
   float a=(vUv.x-.5)*6.2831853,e=(vUv.y-.5)*3.14159265;vec3 d=vec3(cos(e)*cos(a),sin(e),cos(e)*sin(a));
   float y=max(d.y,0.);vec3 c=mix(hor,sky,smoothstep(0.,.22,y));c=mix(c,zen,smoothstep(.12,.85,y));
   if(night<.5){
    float g=max(dot(d,sun),0.);c+=vec3(1.,.82,.58)*(pow(g,12.)*.16+pow(g,90.)*.5);
    vec2 p=d.xz/(d.y+.16)*1.25;float f=fbm(p+fbm(p*.6)*.55);
    float cover=smoothstep(1.-cloud,1.-cloud+.34,f+.12)*smoothstep(.015,.2,d.y);
    float lit=clamp(.5+(f-fbm(p+sun.xz*.16+fbm(p*.6)*.55))*3.2,0.,1.);
    c=mix(c,mix(vec3(.5,.57,.67),vec3(1.12,1.08,1.02),lit),cover*.92);
   }else{
    c+=vec3(.3,.2,.12)*pow(1.-y,22.)*.32;
    vec2 q=d.xz/(d.y+.3)*330.;float s=h(floor(q));c+=vec3(.8,.86,1.)*step(.9988,s)*smoothstep(.2,.6,d.y)*.16;
   }
   if(d.y<0.)c=mix(hor*.8,gnd*(night>.5?.35:1.),smoothstep(0.,-.12,d.y));
   gl_FragColor=vec4(c,1.);
  }`}));
 const camera=new T.Camera();
 renderer.setRenderTarget(target);renderer.render(bake,camera);renderer.setRenderTarget(null);
 bake.geometry.dispose();bake.material.dispose();
 target.texture.image={width:2048,height:1024};
 const maker=new T.PMREMGenerator(renderer),light=maker.fromEquirectangular(target.texture);maker.dispose();
 scene.environment=light.texture;
 const dome=new T.Mesh(new T.SphereGeometry(4200,48,32),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,
  uniforms:{map:{value:target.texture},sun:{value:sun},night:{value:theme.night?1:0},ridge:{value:new T.Color(...theme.ridge)},hor:{value:color(theme.horizon)},high:{value:theme.hills/38}},
  vertexShader:'varying vec3 vDir;void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec3 vDir;uniform sampler2D map;uniform vec3 sun,ridge,hor;uniform float night,high;${noise}
  void main(){
   vec3 d=normalize(vDir);float a=atan(d.z,d.x);vec3 c=texture2D(map,vec2(a/6.2831853+.5,asin(d.y)/3.14159265+.5)).rgb;
   if(night<.5)c+=vec3(1.,.93,.8)*smoothstep(.99985,.99994,dot(d,sun))*14.;
   for(int i=0;i<2;i++){
    float k=float(i),x=(a+4.)*(5.+k*4.);float r=(fbm(vec2(x,k*7.))-.28)*(.09-.035*k)*(.25+high);
    r*=smoothstep(3.14159,2.9,abs(a));c=mix(c,mix(ridge,hor,.62-.34*k),smoothstep(r+.0015,r-.0015,d.y));
   }
   gl_FragColor=vec4(c,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`}));
 dome.frustumCulled=false;dome.renderOrder=-10;scene.add(dome);
 return {dome,sun,dispose(){target.dispose();light.dispose();}};
}

function textures(random){
 const speckle=(c,W,H,base,spread,tone=[1,1,1])=>{
  const img=c.createImageData(W,H);
  for(let i=0;i<img.data.length;i+=4){const n=base+(random()+random()-1)*spread;img.data.set([n*tone[0],n*tone[1],n*tone[2],255],i);}
  c.putImageData(img,0,0);
 };
 const asphalt=canvasTexture(1024,1024,(c,W,H)=>{
  speckle(c,W,H,168,92,[1,1,1.015]);
  for(let i=0;i<9000;i++){c.fillStyle=random()<.5?'#ffffff30':'#00000038';const r=.6+random()*2.3;c.fillRect(random()*W,random()*H,r,r);}
  // Boyuna serme izleri ve küçük çatlaklar.
  for(let i=0;i<60;i++){c.fillStyle=random()<.5?'#ffffff05':'#00000006';c.fillRect(random()*W,0,2+random()*20,H);}
 });
 const bump=canvasTexture(512,512,(c,W,H)=>{
  const a=new Float32Array(W*H).map(()=>random()),img=c.createImageData(W,H),g=(x,y)=>a[((y+H)%H)*W+(x+W)%W];
  const s=(x,y)=>(g(x,y)*2+g(x+1,y)+g(x-1,y)+g(x,y+1)+g(x,y-1))/6;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++)img.data.set([128+(s(x-1,y)-s(x+1,y))*210,128+(s(x,y-1)-s(x,y+1))*210,235,255],(y*W+x)*4);
  c.putImageData(img,0,0);
 },{data:true});
 const grass=canvasTexture(1024,1024,(c,W,H)=>{
  speckle(c,W,H,150,60);
  c.lineWidth=1.6;
  for(let i=0;i<26000;i++){
   const x=random()*W,y=random()*H,l=5+random()*11,t=random();
   c.strokeStyle=t<.42?'#ffffff2c':t<.86?'#00000040':'#fff2a830';
   c.beginPath();c.moveTo(x,y);c.lineTo(x+(random()-.5)*8,y-l);c.stroke();
  }
 });
 const sand=canvasTexture(512,512,(c,W,H)=>{speckle(c,W,H,184,52);for(let i=0;i<900;i++){c.fillStyle=random()<.5?'#ffffff33':'#00000033';c.beginPath();c.arc(random()*W,random()*H,.6+random()*1.8,0,7);c.fill();}});
 const stones=canvasTexture(512,512,(c,W,H)=>{
  c.fillStyle='#8f8577';c.fillRect(0,0,W,H);
  for(let i=0;i<9000;i++){const l=95+random()*120;c.fillStyle='rgb('+[l*1.04,l*.98,l*.87].map(Math.round)+')';c.beginPath();c.ellipse(random()*W,random()*H,2+random()*3,1.5+random()*2.4,random()*3,0,7);c.fill();}
 });
 const kerb=canvasTexture(64,256,(c,W,H)=>{
  c.fillStyle='#e6e4dd';c.fillRect(0,0,W,H);c.fillStyle='#c81e23';c.fillRect(0,0,W,H/2);
  for(let i=0;i<1300;i++){c.fillStyle=random()<.6?'#0000001f':'#ffffff1c';c.fillRect(random()*W,random()*H,1+random()*3,2+random()*18);}
 });
 const worn=canvasTexture(64,512,(c,W,H)=>{c.fillStyle='#e9e9e4';c.fillRect(0,0,W,H);for(let i=0;i<500;i++){c.fillStyle='#4a4b4d26';c.fillRect(random()*W,random()*H,random()*9,random()*24);}});
 const skid=canvasTexture(64,256,(c,W,H)=>{for(let i=0;i<70;i++){c.fillStyle='rgba(4,4,5,'+(.05+random()*.14)+')';c.fillRect(8+random()*46,0,1+random()*6,H);}});
 // Duvar yüzü: üstte beton, altta 48 metrelik reklam şeridi.
 const wall=canvasTexture(4096,128,(c,W,H)=>{
  c.fillStyle='#b9babb';c.fillRect(0,0,W,H);
  const boards=[['#0d1118','#ffffff','FORMULA PADDOCK LEAGUE'],['#e10600','#ffffff','FPL'],['#f3f4f6','#0d1118','2. SEZON'],['#0d1118','#e10600','FPL   ///   FPL'],['#1d2f6f','#ffffff','PADDOCK LEAGUE'],['#f3f4f6','#e10600','FPL   ///   FPL']];
  boards.forEach(([back,ink,text],i)=>{
   const w=W/6;c.fillStyle=back;c.fillRect(i*w+3,24,w-6,H-38);
   c.fillStyle=ink;c.font='italic 800 62px "Exo 2", Arial';c.textAlign='center';c.textBaseline='middle';c.fillText(text,(i+.5)*w,71,w-60);
  });
  for(let i=0;i<2400;i++){c.fillStyle=random()<.7?'#0000000c':'#ffffff10';c.fillRect(random()*W,random()*H,2+random()*30,1+random()*4);}
  c.fillStyle='#2b2d30';for(let i=0;i<12;i++)c.fillRect(i*W/12,0,3,H);
 });
 const concrete=canvasTexture(256,128,(c,W,H)=>{speckle(c,W,H,178,26);c.fillStyle='#55585b';c.fillRect(0,0,3,H);c.fillStyle='#00000018';c.fillRect(0,H-26,W,26);});
 const tyres=canvasTexture(512,128,(c,W,H)=>{
  ['#c7181c','#e9e9e6'].forEach((color,i)=>{c.fillStyle=color;c.fillRect(i*W/2,0,W/2,H);});
  for(let i=0;i<8;i++){const g=c.createLinearGradient(i*64,0,(i+1)*64,0);g.addColorStop(0,'#00000070');g.addColorStop(.2,'#ffffff14');g.addColorStop(.8,'#00000008');g.addColorStop(1,'#00000070');c.fillStyle=g;c.fillRect(i*64,0,64,H);}
  c.fillStyle='#00000030';c.fillRect(0,60,W,5);
 });
 const fence=canvasTexture(512,256,(c,W,H)=>{
  c.strokeStyle='rgba(150,158,166,.42)';c.lineWidth=1.6;c.beginPath();
  for(let x=0;x<=W;x+=16){c.moveTo(x,0);c.lineTo(x,H);}for(let y=0;y<=H;y+=16){c.moveTo(0,y);c.lineTo(W,y);}c.stroke();
  c.fillStyle='#82888e';c.fillRect(0,0,13,H);for(const y of [0,88,176])c.fillRect(0,y,W,4);
 });
 return {asphalt,bump,grass,sand,stones,kerb,worn,skid,wall,concrete,tyres,fence};
}
const foliage={
 broad:random=>canvasTexture(512,512,c=>{
  c.fillStyle='#3b3226';c.fillRect(246,250,20,262);
  for(let j=0;j<78;j++){
   const angle=random()*Math.PI*2,r=Math.sqrt(random()),x=256+Math.cos(angle)*r*178,y=208+Math.sin(angle)*r*150;
   c.strokeStyle='#2f2a1f';c.lineWidth=5;c.beginPath();c.moveTo(256,380);c.lineTo(x,y);c.stroke();
   for(let k=0;k<230;k++){
    const a=random()*6.283,d=Math.sqrt(random())*56,dx=Math.cos(a)*d,dy=Math.sin(a)*d;
    const l=27-(dy-dx*.4)*.24-(y-208)*.045+random()*13;
    c.fillStyle='hsl('+(82+random()*26)+','+(30+random()*12)+'%,'+Math.max(6,l)+'%)';
    c.beginPath();c.ellipse(x+dx,y+dy,2+random()*6,1.5+random()*4,random()*3,0,7);c.fill();
   }
  }
 },{repeat:false,smooth:4}),
 palm:random=>canvasTexture(512,512,c=>{
  c.strokeStyle='#5c4a36';c.lineWidth=17;c.beginPath();c.moveTo(262,512);c.quadraticCurveTo(244,330,256,150);c.stroke();
  for(let y=160;y<512;y+=11){c.strokeStyle='#3c3024';c.lineWidth=2;c.beginPath();c.moveTo(243,y);c.lineTo(269,y+4);c.stroke();}
  for(let i=0;i<21;i++){
   const a=-Math.PI*(.02+i/20*.96)+(random()-.5)*.12,l=150+random()*70,ex=256+Math.cos(a)*l,ey=150+Math.sin(a)*l*.62+90*Math.abs(Math.cos(a));
   const mx=256+Math.cos(a)*l*.6,my=128+Math.sin(a)*l*.8;
   for(let t=0;t<1;t+=.021){
    const q=1-t,x=q*q*256+2*q*t*mx+t*t*ex,y=q*q*150+2*q*t*my+t*t*ey,len=34*Math.sin(Math.PI*(.12+t*.85));
    c.strokeStyle='hsl('+(78+random()*24)+',34%,'+(15+random()*17)+'%)';c.lineWidth=3;
    for(const s of [-1,1]){c.beginPath();c.moveTo(x,y);c.lineTo(x+s*len*.42*Math.abs(Math.sin(a))+Math.cos(a)*9,y+len*(.55+.3*Math.abs(Math.cos(a))));c.stroke();}
   }
  }
 },{repeat:false,smooth:4}),
};

export function venue(scene,path,theme,{brakes,lite}){
 const {D,R,C,S,U,K,W,dist,total}=path,random=seeded(4021),maps=textures(random),disposables=[];
 const place=(j,lat,h=0)=>C[j].clone().addScaledVector(S[j],lat).setY(C[j].y+h);
 const standard=o=>new T.MeshStandardMaterial({roughness:.92,...o});

 // Yakındaki pist parçaları: duvarlar başka bir yolun üstüne binmesin.
 const cell=40,grid=new Map(),key=(x,z)=>Math.floor(x/cell)+','+Math.floor(z/cell);
 for(let j=0;j<D;j+=2){const k=key(C[j].x,C[j].z);if(!grid.has(k))grid.set(k,[]);grid.get(k).push(j);}
 function nearest(x,z,y=null){
  let best=1e9,at=-1;const gx=Math.floor(x/cell),gz=Math.floor(z/cell);
  for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++)for(const j of grid.get((gx+a)+','+(gz+b))||[]){
   if(y!=null&&crossing[j]&&Math.abs(C[j].y-y)>3.5)continue;
   const d=(C[j].x-x)**2+(C[j].z-z)**2;if(d<best){best=d;at=j;}
  }
  return [Math.sqrt(best),at];
 }
 const ring=(a,r,fn)=>a.map((_,j)=>{let v=a[j];for(let q=-r;q<=r;q++)v=fn(v,a[(j+q+D)%D]);return v;});
 const soften=(a,r)=>a.map((_,j)=>{let v=0;for(let q=-r;q<=r;q++)v+=a[(j+q+D)%D];return v/(2*r+1);});
 // Yalnız gerçek köprü geçişinde üstteki ve alttaki yol birbirini yok sayar.
 const meets=C.map((c,j)=>{if(j%2)return 0;for(let k=0;k<D;k+=2)if(Math.abs(c.y-C[k].y)>3.5&&Math.hypot(c.x-C[k].x,c.z-C[k].z)<12)return 1;return 0;});
 const crossing=ring(meets,32,Math.max);
 const bridge=C.map((c,j)=>{for(let k=0;k<D;k+=2){const d=c.y-C[k].y;if(crossing[j]&&d>3.5&&d<16&&Math.hypot(c.x-C[k].x,c.z-C[k].z)<34)return 1;}return 0;});
 const clear={},barrier={},outer={},corner={};
 for(const s of [1,-1]){
  const room=C.map((c,j)=>{
   if(j%2)return 99;
   for(let m=8;m<=72;m+=2){const p=place(j,s*m);if(nearest(p.x,p.z,c.y)[0]<m-.8)return m-2;}
   return 72;
  }).map((v,j,a)=>j%2?Math.min(a[j-1],a[(j+1)%D]):v);
  clear[s]=ring(room,3,Math.min);
  // Viraj dışında kaçış alanı genişler.
  corner[s]=soften(W.map(k=>ease(.003,.011,-s*k)),8);
  const want=C.map((_,j)=>bridge[j]?R+1.3:Math.max(R+1.1,Math.min(theme.wall+(theme.wallOut-theme.wall)*corner[s][j],clear[s][j]-1.2)));
  barrier[s]=soften(ring(want,4,Math.min),4);
  outer[s]=soften(C.map((_,j)=>bridge[j]?.5:clamp(clear[s][j]-barrier[s][j]-.5,.5,24)),3);
 }

 function ribbon(material,cols,{uv,color,mask,receive=true,cast=false,order=0}={}){
  const v=[],t=[],q=[],ix=[],n=cols.length;
  for(let j=0;j<=D;j++){
   const o=j%D;
   cols.forEach((col,i)=>{
    const [lat,h]=col(o),p=place(o,lat,h);
    v.push(p.x,p.y,p.z);t.push(...uv(p,dist[j],i,lat));if(color)q.push(...color(o,lat,p));
    if(j&&i&&(!mask||mask(o)||mask(j-1))){const b=j*n+i,a=b-n;ix.push(a-1,b-1,a,b-1,b,a);}
   });
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('uv',new T.Float32BufferAttribute(t,2));
  if(color){g.setAttribute('color',new T.Float32BufferAttribute(q,3));material.vertexColors=true;}
  g.setIndex(ix);g.computeVertexNormals();
  const mesh=new T.Mesh(g,material);mesh.receiveShadow=receive;mesh.castShadow=cast;mesh.renderOrder=order;scene.add(mesh);return mesh;
 }
 const flip=(s,list)=>s>0?list:list.slice().reverse();
 const layer=n=>({polygonOffset:true,polygonOffsetFactor:-n,polygonOffsetUnits:-n*2});
 const wave=new Float32Array(D+1).map(()=>random()),blot=(x,y)=>{
  const a=Math.floor(x),b=Math.floor(y),u=ease(0,1,x-a),v=ease(0,1,y-b),h=(i,j)=>wave[((Math.imul(i,7919)^Math.imul(j,104729))>>>0)%D];
  return (h(a,b)*(1-u)+h(a+1,b)*u)*(1-v)+(h(a,b+1)*(1-u)+h(a+1,b+1)*u)*v;
 };
 const pool=j=>theme.lamps?.86+.2*Math.cos(dist[j]/45*Math.PI*2):1;

 // Asfalt: lastik izi gerçek yarış çizgisini izler, fren bölgelerinde koyulaşır.
 const brake=soften(C.map((_,j)=>brakes[j>>1]||0),3);
 const lanes=Array.from({length:21},(_,i)=>i/20*2-1);
 const roadMaterial=standard({map:maps.asphalt,normalMap:maps.bump,normalScale:new T.Vector2(.55,.55),roughness:.9});
 ribbon(roadMaterial,lanes.map(l=>()=>[l*R,-.012*l*l]),{uv:(p,d,i,lat)=>[lat/5,d/5],color:(j,lat)=>{
  const off=lat-U[j],groove=.3*Math.exp(-((off/1.7)**2))+(.16+.3*brake[j])*(Math.exp(-(((off-.82)/.42)**2))+Math.exp(-(((off+.82)/.42)**2)));
  const dust=.12*ease(R*.62,R,Math.abs(off)),base=(theme.night?.2:.215)*(.95+.1*blot(j/9,lat/3))*pool(j);
  const n=base*(1-Math.min(.62,groove)+dust);return [n*1.02,n,n*.985];
 }});
 const paint=(o={})=>standard({map:maps.worn,roughness:.7,...o});
 for(const s of [1,-1]){
  const wallAt=barrier[s],apron=C.map((_,j)=>theme.street?wallAt[j]:Math.min(wallAt[j]-1.6,R+1.3+corner[s][j]*7));
  for(let j=0;j<D;j++)apron[j]=Math.max(R+.35,apron[j]);
  const side=(material,cols,o)=>ribbon(material,flip(s,cols),o);
  side(paint(layer(2)),[()=>[s*(R-.3),.004],()=>[s*(R-.13),.004]],{uv:(p,d)=>[.5,d/8],order:1});
  side(standard({map:maps.asphalt,roughness:.95}),[()=>[s*R,-.012],j=>[s*(R+apron[j])/2,-.02],j=>[s*apron[j],-.03]],{uv:(p,d,i,lat)=>[lat/5,d/5],color:j=>{const n=theme.apron*pool(j)*1.1;return [n,n,n*1.02];}});
  // Kerb, yarış çizgisinin yaslandığı kenarda çıkar.
  const lip=soften(U.map((u,j)=>bridge[j]?0:ease(.34*(R-2.2),.6*(R-2.2),s*u)),2),wide=theme.street?.8:1.25;
  side(standard({map:maps.kerb,roughness:.62}),[[0,-.004],[.12,.03],[.75,.062],[1,.004]].map(([w,h])=>j=>[s*(R-.02+w*wide*lip[j]),h*lip[j]]),{uv:(p,d,i)=>[i/3,d/2.4],mask:j=>lip[j]>.12});
  if(!theme.street)side(standard({map:maps.worn,roughness:.85}),[j=>[s*(R+wide*lip[j]),.008],j=>[s*(R+wide*lip[j]+1.5*lip[j]),.004]],{uv:(p,d,i)=>[i,d/8],mask:j=>lip[j]>.3&&apron[j]>R+2.4,color:j=>theme.night?[.05,.1,.32]:[.03,.2,.11]});
  const groundMap=maps[theme.ground==='grass'?'grass':'sand'];
  const soil=(j,lat,p)=>{const t=blot(p.x/13,p.z/13),l=pool(j);return theme.soil.map((a,i)=>(a+(theme.soil2[i]-a)*t)*1.75*l);};
  const planar=p=>[p.x/4.2,p.z/4.2];
  if(!theme.street)side(standard({map:groundMap,roughness:1}),[j=>[s*apron[j],-.03],j=>[s*(apron[j]*.6+wallAt[j]*.4),.005],j=>[s*wallAt[j],.02]],{uv:planar,color:soil});
  if(theme.gravel)side(standard({map:maps.stones,roughness:1,...layer(1)}),[j=>[s*(apron[j]+.6),.0],j=>[s*Math.max(apron[j]+.7,wallAt[j]-1.8),.025]],{uv:p=>[p.x/3,p.z/3],mask:j=>corner[s][j]>.55&&wallAt[j]-apron[j]>5,color:()=>[.62,.6,.56]});
  // Duvar, lastik bariyer, tel örgü ve duvar arkası.
  side(standard({map:maps.wall,side:T.DoubleSide,roughness:.75}),[j=>[s*wallAt[j],-.1],j=>[s*wallAt[j],1.08]],{uv:(p,d,i)=>[s*d/48,s>0?i:1-i],cast:true});
  side(standard({map:maps.concrete,side:T.DoubleSide}),[j=>[s*wallAt[j],1.08],j=>[s*(wallAt[j]+.4),1.08],j=>[s*(wallAt[j]+.42),bridge[j]?-1.5:-3.2]],{uv:(p,d,i)=>[d/4,i/2]});
  side(standard({map:maps.tyres,side:T.DoubleSide,roughness:.8}),[j=>[s*(wallAt[j]-1),0],j=>[s*(wallAt[j]-1),1.02],j=>[s*(wallAt[j]+.02),1.04]],{uv:(p,d,i)=>[d/6,(s>0?i:2-i)*.7],mask:j=>corner[s][j]>.62&&!bridge[j],cast:true});
  const mesh=new T.MeshLambertMaterial({map:maps.fence,transparent:true,depthWrite:false,side:T.DoubleSide,color:theme.night?0xb8c0c8:0xdfe4e8});
  side(mesh,[j=>[s*(wallAt[j]+.25),1.08],j=>[s*(wallAt[j]+.25),3.6],j=>[s*(wallAt[j]-.35),4.25]],{uv:(p,d,i)=>[d/4,(s>0?i:2-i)*.62],receive:false,order:3});
  side(standard({map:groundMap,roughness:1}),[j=>[s*(wallAt[j]+.4),-.05],j=>[s*(wallAt[j]+.4+outer[s][j]*.5),-.35],j=>[s*(wallAt[j]+.4+outer[s][j]),bridge[j]?-1.5:-2.3]],{uv:planar,color:(j,lat,p)=>soil(j,lat,p).map(n=>theme.night?n*.55:n)});
 }
 // Fren izleri.
 const marks=new T.MeshBasicMaterial({map:maps.skid,transparent:true,opacity:.55,depthWrite:false,...layer(3)});
 for(const o of [-.8,.8])ribbon(marks,[j=>[clamp(U[j]+o,-R,R)-.19,.006],j=>[clamp(U[j]+o,-R,R)+.19,.006]],{uv:(p,d,i)=>[i,d/9],mask:j=>brake[j]>.42,receive:false,order:2});

 // Arazi: yola yakın düğümler yolun altında kalır, uzaklaştıkça doğal yüksekliğe döner.
 const box=new T.Box3().setFromPoints(C),margin=420,size=lite?16:11;
 const nx=Math.ceil((box.max.x-box.min.x+margin*2)/size),nz=Math.ceil((box.max.z-box.min.z+margin*2)/size);
 const samples=[];for(let j=0;j<D;j+=6)samples.push(C[j]);
 const heights=new Float32Array((nx+1)*(nz+1)),near=new Float32Array((nx+1)*(nz+1));
 const roll=(x,z)=>Math.sin(x*.0061+1.3)*Math.cos(z*.0053)+.5*Math.sin(x*.013+z*.011);
 const land=new T.PlaneGeometry(1,1,nx,nz),lp=land.attributes.position,lu=land.attributes.uv,lc=[];
 for(let b=0;b<=nz;b++)for(let a=0;a<=nx;a++){
  const x=box.min.x-margin+a*size,z=box.min.z-margin+b*size,i=b*(nx+1)+a;
  let d0=1e9,sum=0,w=0;
  for(const p of samples){const d=(p.x-x)**2+(p.z-z)**2;if(d<d0)d0=d;const k=1/((d+900)*Math.sqrt(d+900));w+=k;sum+=k*p.y;}
  const d=Math.sqrt(d0);let low=1e9;
  if(d<220){const r=(d+13)**2;for(const p of samples)if(p.y<low&&(p.x-x)**2+(p.z-z)**2<r)low=p.y;}
  if(low>1e8)low=sum/w;
  const base=low+(sum/w-low)*ease(40,170,d);
  heights[i]=base-1.75+1.5*ease(38,78,d)+theme.hills*(.55+.45*roll(x,z))*ease(110,430,d);near[i]=d;
  lp.setXYZ(i,x,heights[i],z);lu.setXY(i,x/7,z/7);
  const t=blot(x/70,z/70)*.65+blot(x/19,z/19)*.35,l=theme.night?.55-.33*ease(40,240,d):1;
  lc.push(...theme.soil.map((n,k)=>(n+(theme.soil2[k]-n)*t)*1.75*l));
 }
 land.setAttribute('color',new T.Float32BufferAttribute(lc,3));land.computeVertexNormals();
 const floor=new T.Mesh(land,standard({map:maps[theme.ground==='grass'?'grass':'sand'],vertexColors:true,roughness:1}));floor.receiveShadow=true;scene.add(floor);
 const under=new T.Mesh(new T.PlaneGeometry(16000,16000).rotateX(-Math.PI/2),standard({color:new T.Color(...theme.soil.map((n,k)=>(n+theme.soil2[k])/2*1.75*(theme.night?.22:1)*(theme.ground==='grass'?.31:.48))),roughness:1}));
 under.position.set((box.min.x+box.max.x)/2,Math.min(...heights)-3,(box.min.z+box.max.z)/2);scene.add(under);
 const ground=(x,z)=>{
  const a=clamp((x-box.min.x+margin)/size,0,nx-1.01),b=clamp((z-box.min.z+margin)/size,0,nz-1.01),i=Math.floor(b)*(nx+1)+Math.floor(a),u=a%1,v=b%1;
  const mix=f=>(f[i]*(1-u)+f[i+1]*u)*(1-v)+(f[i+nx+1]*(1-u)+f[i+nx+2]*u)*v;
  return [mix(heights),mix(near)];
 };
 // İki yakın yol arasında kalmayan noktalar.
 function scatter(count,from,to,make){
  for(let tries=count*14;count>0&&tries>0;tries--){
   const x=box.min.x-margin*.8+random()*(box.max.x-box.min.x+margin*1.6),z=box.min.z-margin*.8+random()*(box.max.z-box.min.z+margin*1.6),[y,d]=ground(x,z);
   if(d<from||d>to||random()>1.25-(d-from)/(to-from))continue;
   if(taken.some(([a,b,r])=>(a-x)**2+(b-z)**2<r*r))continue;
   make(x,y,z,d);count--;
  }
 }
 const taken=[];

 // Start düzlüğü: tribün, pit binası, ışıklı köprü.
 const kit=new Kit(),steel=standard({color:0x3b4149,roughness:.5,metalness:.6}),pale=standard({color:0xc9ced4,roughness:.6}),darkGlass=new T.MeshStandardMaterial({color:0x141c26,roughness:.12,metalness:.7}),step=standard({color:0x80868d}),redPaint=standard({color:0xc4141a,roughness:.55});
 const glow=(color,power)=>new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(power)});
 const lampMaterial=glow(0xf4f7ff,theme.night?9:1.1),windowGlow=glow(theme.night?0xffe2b0:0x3c4148,theme.night?1.7:.6);
 const local=(j,lat)=>{const p=place(j,lat,0),t=S[j];return new T.Matrix4().makeBasis(t,up,t.clone().cross(up)).setPosition(p);};
 const people=canvasTexture(1024,128,(c,W,H)=>{
  const tones=['#c9292c','#e8e6e1','#1c2f63','#e27c25','#20242b','#3e7fb8','#d9c23a','#8f959c','#f4f4f4','#27553b'];
  for(let row=0;row<2;row++)for(let x=6;x<W;x+=15+random()*5){
   if(random()<.09)continue;
   const y=H-(row?0:34)-random()*7;
   c.fillStyle=tones[Math.floor(random()*10)];c.beginPath();c.roundRect(x-8,y-42,16,44,6);c.fill();
   c.fillStyle=['#c99b78','#8f6345','#e2bb98','#5d3f2c'][Math.floor(random()*4)];c.beginPath();c.arc(x,y-50,6.2,0,7);c.fill();
   if(random()<.45){c.fillStyle=tones[Math.floor(random()*10)];c.beginPath();c.arc(x,y-52.5,6.4,Math.PI,0);c.fill();}
  }
 },{smooth:8});
 const crowd=new T.MeshLambertMaterial({map:people,alphaTest:.4,side:T.DoubleSide,color:theme.night?0xbfc4cc:0xffffff});
 const straight=(j,s,length)=>{for(let q=-length/2;q<=length/2;q+=5){const i=(j+Math.round(q/2.5)+D*2)%D;if(clear[s][i]<52||Math.abs(W[i])>.0035)return false;}return true;};
 function stand(j,s,rows=13,length=37){
  const lat=barrier[s][j]+3.2,m=local(j,s*lat);
  const at=(x,y,z,w,h,l,mat)=>kit.box(mat,s*x,y,z,w,h,l,m);
  at(-.4,1.1,0,.3,2.6,length,redPaint);
  for(let r=0;r<rows;r++){
   at(.5+r*.86,(1.7+r*.46)/2-1,0,.88,1.7+r*.46+2,length,step);
   const strip=new T.PlaneGeometry(length,1.32).rotateY(s>0?-Math.PI/2:Math.PI/2),uv=strip.attributes.uv,o=random();
   for(let i=0;i<4;i++)uv.setX(i,uv.getX(i)*length/9+o);
   kit.add(crowd,strip,new T.Matrix4().makeTranslation(s*(.55+r*.86),2.32+r*.46,0).premultiply(m));
  }
  const deep=rows*.86+1.2,high=rows*.46+6.2;
  for(let z=-length/2+1;z<=length/2;z+=(length-2)/3){at(deep,high/2-1,z,.34,high+2,.34,steel);at(deep/2,high+.1,z,deep+1,.36,.2,steel);}
  at(deep/2-.6,high+.42,0,deep+3,.16,length+1.4,pale);
  at(deep+.1,high/2,0,.12,high-1,length,pale);
  if(theme.night)at(1,high+.18,0,.25,.1,length-3,lampMaterial);
  const p=place(j,s*(lat+6));taken.push([p.x,p.z,26]);
 }
 const home=straight(0,1,60)?1:straight(0,-1,60)?-1:0;
 for(const s of [1,-1])for(let q=-5;q<=3;q++){
  const j=(q*17+D)%D;if(!straight(j,s,38))continue;
  if(s===(home||1)){
   // Pit binası: garajlar, cam kat ve teras.
   const lat=barrier[s][j]+13,m=local(j,s*lat),at=(x,y,z,w,h,l,mat)=>kit.box(mat,s*x,y,z,w,h,l,m);
   at(7,2,0,14,6,42.5,pale);at(6.5,7,0,14.6,3.6,42.5,darkGlass);at(6,9.1,0,16.5,.45,43,pale);at(8,10.6,0,9,2.6,42.5,darkGlass);at(7,12.1,0,14,.35,43,pale);
   for(let z=-18;z<=18;z+=6){at(-.02,1.9,z,.12,3.6,4.8,windowGlow);at(-.1,3.95,z,.12,.5,4.8,redPaint);}
   const p=place(j,s*(lat+7));taken.push([p.x,p.z,32]);
  }else stand(j,s);
 }
 // Virajları gören birkaç tribün daha.
 let seats=0;
 for(let j=60;j<D-120&&seats<(theme.street?5:8);j+=11)for(const s of [1,-1])if(straight(j,s,40)&&Math.abs(W[(j+30)%D])>.004){stand(j,s,10);seats++;j+=90;break;}

 const sign=canvasTexture(2048,192,(c,w,h)=>{c.fillStyle='#0b0e14';c.fillRect(0,0,w,h);c.fillStyle='#e10600';c.fillRect(0,h-14,w,14);c.fillStyle='#fff';c.font='italic 800 118px "Exo 2", Arial';c.textAlign='center';c.textBaseline='middle';c.fillText('FORMULA PADDOCK LEAGUE',w/2,h/2);},{repeat:false});
 const board=theme.night?new T.MeshBasicMaterial({map:sign,color:0xdddddd}):standard({map:sign,roughness:.5});
 function gantry(j,lights){
  const m=local(j,0),L=barrier[1][j]+.9,Q=barrier[-1][j]+.9,w=L+Q,mid=(L-Q)/2;
  for(const x of [L,-Q])for(const z of [-.5,.5])kit.box(steel,x,3.6,z,.24,8.4,.24,m);
  for(const y of [6.4,8])for(const z of [-.5,.5])kit.box(steel,mid,y,z,w,.16,.16,m);
  for(let x=-Q;x<L;x+=1.6)for(const z of [-.5,.5])kit.rod(steel,V(x,6.4,z),V(Math.min(L,x+1.6),8,z),.045,m);
  for(const d of [1,-1])kit.add(board,new T.PlaneGeometry(Math.min(w-1,17),1.6).rotateY(d>0?0:Math.PI).translate(mid,7.2,d*.62),m.clone());
  if(lights)for(let i=-2;i<=2;i++){kit.box(steel,i*1.1,5.75,-.5,.8,1.15,.3,m);for(const y of [6.02,5.52])kit.add(lights,new T.CircleGeometry(.17,20).rotateY(Math.PI).translate(i*1.1,y,-.66),m.clone());}
 }
 gantry(4,glow(0x2a0505,1));
 for(const t of [.36,.7]){let j=Math.round(D*t);for(let q=0;q<160&&(Math.abs(W[j])>.0015||bridge[j]);q++)j=(j+1)%D;gantry(j);}
 // Start-finiş çizgisi ve grid kutuları.
 const chequer=canvasTexture(32*8,3*8,(c,w,h)=>{for(let y=0;y<3;y++)for(let x=0;x<32;x++){c.fillStyle=(x+y)%2?'#f2f2ef':'#101114';c.fillRect(x*8,y*8,8,8);}},{repeat:false});chequer.magFilter=T.NearestFilter;
 const flat=new T.Mesh(new T.PlaneGeometry(R*2,1.5).rotateX(-Math.PI/2),standard({map:chequer,...layer(3)}));flat.applyMatrix4(local(0,0));flat.position.y+=.008;flat.receiveShadow=true;flat.renderOrder=2;scene.add(flat);
 const boxes=new Kit(),white=paint(layer(3));
 for(let i=0;i<20;i++){
  const j=(D-4-Math.round((i*8)/2.5)+D)%D,m=local(j,(i%2?1:-1)*R*.42),line=(x,z,w,l)=>boxes.add(white,new T.PlaneGeometry(w,l).rotateX(-Math.PI/2).translate(x,.007,z),m.clone());
  line(0,0,2.5,.14);for(const x of [-1.2,1.2])line(x,.7,.12,1.4);
 }
 boxes.build(scene,{cast:false,receive:true});
 // Fren tabelaları 150, 100 ve 50 metre.
 const plates={};for(const n of [150,100,50])plates[n]=standard({map:canvasTexture(128,128,(c,w)=>{c.fillStyle='#f4f4f2';c.fillRect(0,0,w,w);c.fillStyle='#101216';c.font='800 66px "Exo 2", Arial';c.textAlign='center';c.textBaseline='middle';c.fillText(n,64,68);},{repeat:false}),side:T.DoubleSide});
 for(let j=80;j<D;j++)if(brake[j]>.35&&brake[(j-1+D)%D]<=.35&&Math.max(...Array.from({length:18},(_,i)=>brake[(j+i)%D]))>.7){
  const s=W[(j+24)%D]>0?-1:1;
  for(const n of [150,100,50]){const i=(j+16-Math.round(n/2.5)+D)%D,m=local(i,s*(barrier[s][i]-.5));kit.add(plates[n],new T.PlaneGeometry(1,1).rotateY(Math.PI).translate(0,1.55,0),m.clone());kit.box(steel,0,.5,.03,.07,1.1,.05,m);}
  j+=60;
 }
 // Gece ışık direkleri.
 if(theme.lamps)for(let d=20,i=0,j=0;d<total;d+=45,i++){
  while(dist[j]<d)j++;const o=j%D,s=i%2?1:-1;if(bridge[o]||clear[s][o]<barrier[s][o]+3)continue;
  const m=local(o,s*(barrier[s][o]+1.6));
  kit.box(steel,0,6,0,.26,14,.26,m);kit.box(steel,-s*1.1,13,0,2.6,.18,.18,m);
  for(const z of [-.75,0,.75]){kit.box(steel,-s*2.2,13.02,z,.9,.2,.62,m,[0,0,s*.35]);kit.box(lampMaterial,-s*2.24,12.89,z,.76,.05,.5,m,[0,0,s*.35]);}
 }
 if(theme.wheel){
  const at=[];scatter(1,75,130,(x,y,z)=>at.push([x,y,z]));
  for(const [x,y,z] of at){
   const m=new T.Matrix4().makeRotationY(.7).setPosition(x,y,z);taken.push([x,z,34]);
   kit.add(redPaint,new T.TorusGeometry(24,.35,8,72).translate(0,29,-1.2),m.clone());kit.add(redPaint,new T.TorusGeometry(24,.35,8,72).translate(0,29,1.2),m.clone());
   for(let i=0;i<24;i++){const a=i*Math.PI/12,e=V(Math.cos(a)*24,29+Math.sin(a)*24,0);kit.rod(pale,V(0,29,0),e,.09,m,{sides:5});kit.box(i%3?pale:redPaint,e.x,e.y-1.4,0,1.7,1.9,1.7,m);}
   for(const s of [-1,1])for(const d of [-1,1])kit.rod(pale,V(0,29,s*2),V(d*13,0,s*6),.5,m);
  }
 }
 const built=kit.build(scene,{cast:true,receive:true});
 for(const mesh of built)if([lampMaterial,windowGlow].includes(mesh.material))mesh.castShadow=false;

 // Şehir: pencereleri yanan bloklar.
 if(theme.towers){
  const face=canvasTexture(256,512,(c,w,h)=>{
   c.fillStyle=theme.night?'#1b1f27':'#8b949d';c.fillRect(0,0,w,h);
   for(let y=8;y<h-10;y+=16)for(let x=8;x<w-8;x+=16){const on=random();c.fillStyle=theme.night?(on<.34?['#ffd9a0','#fff1d6','#cfe2ff'][Math.floor(random()*3)]:'#0c0f15'):(on<.5?'#4a5a6b':'#5f7183');c.fillRect(x,y,10,10);}
  });
  const list=[];scatter(theme.towers,theme.street?62:240,theme.street?330:400,(x,y,z,d)=>{const h=(theme.street?9:16)+random()**2.6*(theme.street?46:70);list.push([x,y,z,14+random()*16,h]);taken.push([x,z,20]);});
  for(let i=0;i<3;i++){
   const own=list.filter((_,k)=>k%3===i);if(!own.length)continue;
   const g=new T.BoxGeometry(1,1,1).translate(0,.5,0),uv=g.attributes.uv;for(let k=0;k<uv.count;k++)if(k>=8&&k<12)uv.setXY(k,.01,.01);else uv.setXY(k,uv.getX(k)*(1+i*.5),uv.getY(k)*(.5+i*.4));
   const tower=new T.InstancedMesh(g,theme.night?new T.MeshStandardMaterial({map:face,emissiveMap:face,emissive:0xffffff,emissiveIntensity:.75,roughness:.5}):standard({map:face,roughness:.45,metalness:.2}),own.length);
   own.forEach(([x,y,z,w,h],k)=>tower.setMatrixAt(k,new T.Matrix4().makeRotationY(random()*3).scale(V(w,h+3,w*(.7+random()*.6))).setPosition(x,y-3,z)));scene.add(tower);
  }
 }
 // Ağaçlar: iki çapraz yaprak düzlemi, ışığı üstten alır.
 const trunks=[];
 scatter(Math.round(theme.trees*(lite?.45:1)),theme.street?15:31,theme.tree==='palm'?190:390,(x,y,z)=>trunks.push([x,y,z,theme.tree==='palm'?8+random()*5:7+random()*8]));
 const leaf=new T.PlaneGeometry(1,1).translate(0,.5,0),planes=lite?2:3;
 for(let i=0;i<4;i++)leaf.attributes.normal.setXYZ(i,0,1,0);
 const leaves=new T.MeshLambertMaterial({map:foliage[theme.tree](random),alphaTest:.42,side:T.DoubleSide});
 // Düzlemin arka yüzü de aynı ışığı alsın.
 leaves.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace("#include <normal_fragment_begin>","float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;");};
 const forest=new T.InstancedMesh(leaf,leaves,trunks.length*planes);
 trunks.forEach(([x,y,z,h],i)=>{
  const a=random()*Math.PI,l=(theme.night?.75:1.02)*(.75+random()*.45);
  for(let k=0;k<planes;k++){
   forest.setMatrixAt(i*planes+k,new T.Matrix4().makeRotationY(a+k*Math.PI/planes).scale(V(h,h,h)).setPosition(x,y-.25,z));
   forest.setColorAt(i*planes+k,new T.Color(l*(.92+random()*.16),l,l*(.82+random()*.2)));
  }
 });
 forest.castShadow=!lite;scene.add(forest);

 // Kuş bakışında yolu uzaktan okunur kılan şerit.
 const overview=[[R+7,0x0c1017,1.2],[R+3.4,0xf4f6fa,1.6]].map(([half,color,h],i)=>{
  const mesh=ribbon(new T.MeshBasicMaterial({color,side:T.DoubleSide,fog:false,depthTest:false,toneMapped:false}),[()=>[-half,h],()=>[half,h]],{uv:()=>[0,0],receive:false,order:20+i});mesh.visible=false;return mesh;
 });
 disposables.push(...Object.values(maps));
 return {overview,barrier,dispose(){disposables.forEach(t=>t.dispose());}};
}
