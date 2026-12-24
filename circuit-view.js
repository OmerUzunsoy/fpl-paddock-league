// 3D hayalet tur sahnesi: kamera, hareket ve görüntü işleme. Pist pist3d.js'te, araç arac3d.js'te.
import * as T from './vendor/three-160.js';
import {V,up,clamp,ease} from './kit3d.js';
import {themeFor,buildPath,buildSky,venue} from './pist3d.js';
import {car,releaseShared} from './arac3d.js';

const screen='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
// Parlayan ışıkların hâlesi ve hızda kenarlara yayılan hafif bulanıklık.
function finisher(renderer){
 const type=T.HalfFloatType,linear={minFilter:T.LinearFilter,magFilter:T.LinearFilter};
 const main=new T.WebGLRenderTarget(4,4,{type,samples:4,...linear}),a=new T.WebGLRenderTarget(4,4,{type,depthBuffer:false,...linear}),b=a.clone();
 const quad=new T.Mesh(new T.PlaneGeometry(2,2)),camera=new T.Camera();quad.frustumCulled=false;
 const pass=(uniforms,fragmentShader,o={})=>new T.ShaderMaterial({uniforms,vertexShader:screen,fragmentShader,depthTest:false,depthWrite:false,...o});
 const bright=pass({map:{value:null},px:{value:new T.Vector2()}},`varying vec2 vUv;uniform sampler2D map;uniform vec2 px;void main(){
  vec3 c=vec3(0.);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)c+=min(texture2D(map,vUv+vec2(x,y)*px*1.4).rgb,vec3(9.));c/=9.;
  float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(1.05,2.6,l),1.);}`,{toneMapped:false});
 const blur=pass({map:{value:null},dir:{value:new T.Vector2()}},`varying vec2 vUv;uniform sampler2D map;uniform vec2 dir;void main(){
  vec3 c=texture2D(map,vUv).rgb*.227;c+=(texture2D(map,vUv+dir*1.385).rgb+texture2D(map,vUv-dir*1.385).rgb)*.316;c+=(texture2D(map,vUv+dir*3.231).rgb+texture2D(map,vUv-dir*3.231).rgb)*.0703;gl_FragColor=vec4(c,1.);}`,{toneMapped:false});
 const final=pass({map:{value:main.texture},halo:{value:a.texture},speed:{value:0}},`varying vec2 vUv;uniform sampler2D map,halo;uniform float speed;void main(){
  vec2 d=vUv-vec2(.5,.54);float r=dot(d,d);vec3 c=texture2D(map,vUv).rgb;
  if(speed>.01){float k=speed*smoothstep(.05,.5,r)*.055;for(int i=1;i<7;i++)c+=texture2D(map,vUv-d*k*float(i)/6.).rgb;c/=7.;}
  c+=texture2D(halo,vUv).rgb*.55;c*=1.-r*.42;gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`);
 const run=(material,target)=>{quad.material=material;renderer.setRenderTarget(target);renderer.render(quad,camera);};
 return {
  size(w,h){main.setSize(w,h);const x=Math.max(2,w>>2),y=Math.max(2,h>>2);a.setSize(x,y);b.setSize(x,y);bright.uniforms.px.value.set(1/w,1/h);},
  draw(scene,view,speed){
   renderer.setRenderTarget(main);renderer.render(scene,view);
   bright.uniforms.map.value=main.texture;run(bright,a);
   for(const r of [1,2.4]){
    blur.uniforms.map.value=a.texture;blur.uniforms.dir.value.set(r/a.width,0);run(blur,b);
    blur.uniforms.map.value=b.texture;blur.uniforms.dir.value.set(0,r/a.height);run(blur,a);
   }
   final.uniforms.speed.value=speed;run(final,null);
  },
  dispose(){[main,a,b,bright,blur,final,quad.geometry].forEach(x=>x.dispose());}
 };
}

export function circuit(root,run,xyz,venueId){
 const canvas=root.querySelector('canvas'),theme=themeFor(venueId);
 const lite=matchMedia('(pointer:coarse)').matches||(navigator.hardwareConcurrency||8)<=4;
 const renderer=new T.WebGLRenderer({canvas,antialias:lite,alpha:false,powerPreference:'high-performance'});
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=theme.exposure;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 let ratio=Math.min(lite?1.35:1.75,window.devicePixelRatio||1),post=lite?null:finisher(renderer);
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(49,1,.2,9000);
 const haze=new T.Color(theme.horizon);
 scene.background=haze;scene.fog=new T.FogExp2(haze,theme.haze);
 const path=buildPath(run,xyz,theme),{N,R,C,step,race,middle}=path;
 const sky=buildSky(renderer,scene,theme);
 scene.add(new T.HemisphereLight(theme.night?0xc9d6f0:0xcfe2ff,theme.night?0x6d6455:0x7d8464,theme.fill));
 const sun=new T.DirectionalLight(theme.sunColor,theme.sunPower);scene.add(sun,sun.target);
 sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-46,right:46,top:46,bottom:-46,near:1,far:260});
 const texels=lite?1024:2048;sun.shadow.mapSize.set(texels,texels);sun.shadow.bias=-.0003;sun.shadow.normalBias=.035;
 const brakes=Array.from({length:N},(_,i)=>{const list=run.drivers.map(d=>d.series[i]?.[3]).filter(n=>n!=null);return list.length?list.reduce((a,b)=>a+b,0)/list.length/100:0;});
 const place=venue(scene,path,theme,{brakes,lite});

 const bounds=new T.Box3().setFromPoints(middle),center=bounds.getCenter(V()),size=bounds.getSize(V());
 // Uzun ve ince pistlerde harita yatay çevrilir.
 const turned=size.z>size.x*1.25,long=turned?size.z:size.x,across=turned?size.x:size.z;
 let mode='duo',yaw=.36,pitch=.48,zoom=1,drag,entries=[],indices=[0,0],wide=false,cabin=0;
 const target=center.clone(),touches=new Map();
 const wideHeight=()=>Math.max(long/camera.aspect,across)*1.36;
 const labels=[...root.querySelectorAll('.g-tag')];
 const pins=labels.map(tag=>{const pin=document.createElement('i');pin.className='g-pin';tag.after(pin);return pin;});

 // Pist kenarı kameraları virajların dışında, tel örgünün üstünde durur.
 const towers=[];
 for(let d=60;d<path.total-40;d+=175){
  let j=path.dist.findIndex(x=>x>=d)%path.D;
  const s=path.W[(j+12)%path.D]>0?-1:1;
  towers.push({x:j/2,at:C[j].clone().addScaledVector(path.S[j],s*(place.barrier[s][j]+.9)).add(V(0,5.1,0))});
 }

 function select(list,separate=false){
  for(const e of entries){scene.remove(e.model.group,e.trail);e.model.dispose();e.trail.geometry.dispose();e.trail.material.dispose();}
  entries=list.map((o,n)=>{
   const model=car({team:o.team,tint:o.color,number:o.number,second:n===1});scene.add(model.group);
   model.group.traverse(m=>{if(m.isMesh&&m.material.isMeshStandardMaterial)m.receiveShadow=true;});
   const geo=new T.BufferGeometry(),count=36;
   geo.setAttribute('position',new T.BufferAttribute(new Float32Array(count*2*3),3));
   const shade=new Float32Array(count*2*4),c=new T.Color(o.color);
   for(let i=0;i<count;i++)for(const q of [0,1])shade.set([c.r,c.g,c.b,.62*(1-i/(count-1))**1.3],(i*2+q)*4);
   geo.setAttribute('color',new T.BufferAttribute(shade,4));
   geo.setIndex(Array.from({length:count-1},(_,i)=>[2*i,2*i+1,2*i+2,2*i+1,2*i+3,2*i+2]).flat());
   const trail=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-8}));
   trail.frustumCulled=false;trail.renderOrder=2;scene.add(trail);
   return {line:path.line(o.id,n,separate),model,trail,series:o.series,color:o.color};
  });
 }
 // Tur kapalı bir halka gibi okunur; başlangıçtan geriye bakınca da yol sürer.
 const reading=(e,x,k)=>{
  const at=i=>e.series[clamp(i,0,N)]?.[k];
  const i=Math.floor(x),a=at(i)??at(i-1)??at(i+1)??0,b=at(i+1)??a;return a+(b-a)*(x-i);
 };
 const mean=(e,x,k,r)=>{let n=0;for(let j=-r;j<=r;j++)n+=reading(e,x+j,k);return n/(2*r+1);};
 function locate(e,x){
  const here=path.pos(e.line,x),front=path.pos(e.line,x+.36),rear=path.pos(e.line,x-.36);
  const f=front.sub(rear).normalize(),side=up.clone().cross(f).normalize();
  const speed=mean(e,x,1,2)/3.6,brake=reading(e,x,3)/100,gas=reading(e,x,2)/100;
  const q=clamp(x,0,N-1),bend=path.bend[Math.floor(q)]*(1-q%1)+path.bend[(Math.floor(q)+1)%N]*(q%1);
  e.model.group.position.copy(here);e.model.group.position.y+=.006;
  e.model.group.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(side,f.clone().cross(side),f));
  e.model.pose({distance:x*step,steer:clamp(bend*3.44*1.25,-.36,.36),brake,warm:clamp(mean(e,x-4,3,4)/88*ease(12,45,speed),0,1),
   lean:clamp(bend*speed*speed*.00042,-.022,.022),dive:clamp(mean(e,x,3,2)/100*.011-mean(e,x,2,2)/100*.004,-.01,.014)});
  Object.assign(e,{here,f,speed,gas});
  const attr=e.trail.geometry.attributes.position;
  for(let i=0;i<36;i++){
   const t=Math.max(0,x-i*.62-.3),v=path.pos(e.line,t),w=path.side[Math.floor(t)%N];
   attr.setXYZ(i*2,v.x+w.x*.09,v.y+.012,v.z+w.z*.09);attr.setXYZ(i*2+1,v.x-w.x*.09,v.y+.012,v.z-w.z*.09);
  }
  attr.needsUpdate=true;
 }

 // Akıcı oynatmada kare süresi uzarsa önce çözünürlük, sonra efektler azalır.
 let before=0,slow=0,frames=0;
 function pace(){
  const now=performance.now(),gap=now-before;before=now;
  if(gap>120||document.hidden)return;
  slow+=gap;if(++frames<45)return;
  const average=slow/frames;slow=frames=0;
  if(average<27)return;
  if(ratio>1.01)ratio=Math.max(1,ratio*.8);
  else if(post){post.dispose();post=null;}
  else if(ratio>.7)ratio=Math.max(.7,ratio*.85);
  else return;
  fit();
 }
 function fit(){
  const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return false;
  renderer.setPixelRatio(ratio);renderer.setSize(w,h,false);post?.size(Math.round(w*ratio),Math.round(h*ratio));
  camera.aspect=w/h;return true;
 }
 function follow(e,x,back,high,ahead,aim,fov,shift=0){
  // Kamera aracın geçtiği çizgiden gelir; virajda doğal olarak geride kalır.
  const from=path.pos(e.line,x-back/step),to=path.pos(e.line,x+ahead/step),s=path.side[Math.floor(clamp(x,0,N-1))];
  camera.position.copy(from).addScaledVector(s,shift).addScaledVector(up,high);
  camera.up.copy(up);camera.fov=fov;camera.lookAt(to.addScaledVector(up,aim));
 }
 function render(next=indices){
  indices=next;
  if(!entries.length||!canvas.clientWidth)return;
  pace();
  entries.forEach((e,n)=>{const x=indices[n];e.model.group.visible=e.trail.visible=x!=null;if(x!=null)locate(e,x);});
  let active=mode==='b'?1:mode==='a'?0:mode==='cabin'?cabin:indices[0]<=indices[1]?0:1;
  if(indices[active]==null)active=1-active;
  const e=entries[active],x=indices[active]??0,here=indices[active]==null?path.pos(race,0):e.here,speed=indices[active]==null?0:e.speed;
  const other=entries[1-active];
  entries.forEach(o=>o.model.fade(1));
  if(indices[0]!=null&&indices[1]!=null&&mode!=='wide'){
   const away=other.here.clone().sub(e.here),along=away.dot(e.f),lateral=Math.sqrt(Math.max(0,away.x**2+away.z**2-along**2));
   // Takip kamerasıyla araç arasına giren ya da iç içe geçen araç hayalete döner.
   const chase=mode==='a'||mode==='b',overlap=(1-ease(4.6,6.2,Math.abs(along)))*(1-ease(1.7,2.3,lateral)),blocked=chase&&along<0?(1-ease(9*zoom,12*zoom,-along))*(1-ease(2.4,3.6,lateral)):0;
   other.model.fade(1-.88*Math.max(overlap,blocked));
  }
  const rush=ease(35,92,speed);
  wide=mode==='wide';
  camera.near=wide?20:mode==='cabin'?.08:.25;camera.far=wide?16000:9000;camera.up.copy(up);
  scene.fog.density=wide?0:theme.haze;
  place.overview.forEach(m=>m.visible=wide);
  let streak=0;
  if(wide){
   const d=wideHeight()*zoom;
   camera.fov=49;camera.position.copy(target).add(turned?V(.22*d,d,0):V(0,d,.22*d));camera.lookAt(target);
  }else if(mode==='free'){
   const f=path.pos(race,x+3).sub(path.pos(race,x-3)).setY(0).normalize(),angle=Math.atan2(f.x,f.z)+yaw,r=zoom*9.5;
   camera.fov=46;camera.position.copy(here).add(V(-Math.sin(angle)*r*Math.cos(pitch),r*Math.sin(pitch)+.5,-Math.cos(angle)*r*Math.cos(pitch)));camera.lookAt(here.clone().addScaledVector(up,.5));
  }else if(mode==='tv'){
   let best=towers[0];for(const t of towers)if(Math.abs(t.x-x-6)<Math.abs(best.x-x-6))best=t;
   const aim=here.clone().addScaledVector(e.f||V(0,0,1),.6).addScaledVector(up,.5),d=best.at.distanceTo(aim);
   camera.position.copy(best.at);camera.fov=clamp(2*Math.atan(5.4*zoom/d)*180/Math.PI,5,62);camera.lookAt(aim);
  }else if(mode==='cabin'&&e.f){
   const m=e.model.group.matrix.compose(e.model.group.position,e.model.group.quaternion,V(1,1,1));
   const shake=rush*.006,q=x*step;
   camera.position.copy(V(Math.sin(q*1.7)*shake*.5,1.19+Math.sin(q*2.3)*shake,-.35).applyMatrix4(m));
   camera.fov=58+8*rush;camera.lookAt(V(path.bend[Math.floor(clamp(x,0,N-1))]*60,.72,11).applyMatrix4(m));
   // Kask ve halo görünür, kamera kutusu yakın kesme düzleminin gerisinde kalır.
   streak=rush*.85;
  }else if(mode==='duo'){
   const gap=indices.includes(null)?0:Math.abs(indices[0]-indices[1])*step;
   follow(e,x,(8.6+Math.min(gap,14)*.12)*zoom,(2.7+Math.min(gap,20)*.035)*zoom,Math.min(16,7+gap*.35),.55,50+8*rush,.9*zoom);
   streak=rush*.6;
  }else{
   follow(e,x,6.5*zoom,1.95*zoom,13,.62,52+10*rush);streak=rush*.8;
  }
  camera.updateProjectionMatrix();camera.updateMatrixWorld();
  // Gölge alanı araçla birlikte, doku adımlarıyla kayar; kenarlar titremez.
  const grid=92/texels,focus=here.clone().addScaledVector(e.f||V(),mode==='free'||mode==='tv'?0:22);
  focus.set(Math.round(focus.x/grid)*grid,focus.y,Math.round(focus.z/grid)*grid);
  sun.target.position.copy(focus);sun.position.copy(focus).addScaledVector(sky.sun,130);sun.target.updateMatrixWorld();
  renderer.shadowMap.autoUpdate=!wide;
  sky.dome.position.copy(camera.position);sky.dome.visible=!wide;

  const points=[],w=canvas.clientWidth,h=canvas.clientHeight;
  entries.forEach((o,n)=>{
   const tag=labels[n],pin=pins[n];
   const off=indices[n]==null||mode==='cabin'&&n===active;tag.hidden=off;pin.hidden=true;
   if(off)return;
   const pos=o.model.group.position.clone().addScaledVector(up,wide?3:1.42).project(camera);
   const px=(pos.x+1)*w/2,py=(1-pos.y)*h/2,behind=pos.z>1;
   tag.classList.toggle('edge',behind||px<0||px>w||py<0||py>h);
   pin.hidden=!wide||tag.classList.contains('edge');
   pin.style.left=px+'px';pin.style.top=py+'px';pin.style.background=o.color;
   const shift=wide?0:Math.min(74,w*.15)*(n?-1:1);
   const tx=clamp(behind?w*.5:px+shift,52,w-52),ty=clamp(behind?h-10:py-10,62,h-10);
   points[n]=[tx,ty];tag.style.left=tx+'px';tag.style.top=ty+'px';tag.style.marginTop='0px';
  });
  if(points[0]&&points[1]&&Math.abs(points[0][0]-points[1][0])<120&&Math.abs(points[0][1]-points[1][1])<33)labels[points[0][1]<points[1][1]?0:1].style.marginTop='-31px';
  if(post&&!wide)post.draw(scene,camera,streak);
  else{renderer.setRenderTarget(null);renderer.render(scene,camera);}
 }
 const choose=v=>{
  // Araç içi düğmesine ikinci basış diğer araca geçer.
  if(v==='cabin'){if(mode==='cabin')cabin=1-cabin;else if(mode==='a'||mode==='b')cabin=mode==='b'?1:0;}
  mode=v;zoom=1;drag=null;touches.clear();target.copy(center);
  root.querySelector('[data-fit]').hidden=v!=='wide';
  root.querySelectorAll('[data-camera]').forEach(b=>{
   b.setAttribute('aria-pressed',b.dataset.camera===mode);
   if(b.dataset.camera==='cabin')b.textContent='Araç içi '+(cabin?'B':'A');
  });
  render();
 };
 const observer=new ResizeObserver(()=>{if(fit())render();});observer.observe(canvas);
 // İmleçten çıkan ışının pist düzlemini kestiği nokta.
 function ground(x,y){
  const rect=canvas.getBoundingClientRect();
  const ray=V(2*(x-rect.left)/rect.width-1,1-2*(y-rect.top)/rect.height,0).unproject(camera).sub(camera.position);
  return camera.position.clone().addScaledVector(ray,(center.y-camera.position.y)/ray.y);
 }
 function moveMap(from,to,factor){
  const height=wideHeight();
  const next=clamp(zoom*factor,Math.min(1,100/height),Math.max(1,Math.min(2,8500/height)));
  // İmlecin ya da iki parmağın altındaki nokta yerinde kalır.
  const offset=to.sub(target);
  target.copy(from).addScaledVector(offset,-next/zoom);
  target.clamp(bounds.min,bounds.max);
  zoom=next;render();
 }
 function gesture(){
  const [a,b=a]=touches.values();
  return {point:ground((a.x+b.x)/2,(a.y+b.y)/2),distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))};
 }
 canvas.onpointerdown=e=>{
  if(e.button!==0)return;
  if(mode==='wide'){
   if(touches.size>=2)return;
   touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
   canvas.setPointerCapture(e.pointerId);return;
  }
  if(drag)return;
  if(mode!=='free'){yaw=mode==='duo'?.36:0;pitch=.3;choose('free');}
  drag=[e.clientX,e.clientY,yaw,pitch,e.pointerId];canvas.setPointerCapture(e.pointerId);
 };
 canvas.onpointermove=e=>{
  if(touches.has(e.pointerId)){
   const old=gesture();
   touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
   const next=gesture();
   moveMap(old.point,next.point,old.distance/next.distance);return;
  }
  if(!drag||drag[4]!==e.pointerId)return;
  yaw=drag[2]-(e.clientX-drag[0])*.009;pitch=clamp(drag[3]+(e.clientY-drag[1])*.007,.03,1.48);render();
 };
 canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
  touches.delete(e.pointerId);
  if(drag?.[4]===e.pointerId)drag=null;
 };
 const scale=(f,anchor=target.clone())=>{
  if(mode==='wide')return moveMap(anchor,anchor.clone(),f);
  zoom=clamp(zoom*f,.45,mode==='free'?9:2.6);render();
 };
 canvas.onwheel=e=>{e.preventDefault();scale(Math.exp(e.deltaY*.001),mode==='wide'?ground(e.clientX,e.clientY):undefined);};
 fit();
 return {render,choose,select,scale,dispose(){
  observer.disconnect();sun.shadow.dispose();
  entries.forEach(e=>e.model.dispose());releaseShared();
  scene.traverse(m=>{m.geometry?.dispose();for(const x of [m.material].flat())if(x){x.map?.dispose();x.dispose();}});
  place.dispose();sky.dispose();post?.dispose();renderer.dispose();renderer.forceContextLoss();
 }};
}
