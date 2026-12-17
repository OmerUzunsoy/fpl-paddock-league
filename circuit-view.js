import * as T from './vendor/three-160.js';

const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const mix=(a,b,t)=>a.clone().lerp(b,t);
const up=vec(0,1,0);
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const mat=color=>new T.MeshStandardMaterial({color,roughness:.48,metalness:.18});
const basic=color=>new T.MeshBasicMaterial({color});
const shape=(parent,geo,material,x,y,z)=>{
 const m=new T.Mesh(geo,material);
 m.position.set(x,y,z);parent.add(m);return m;
};
const block=(group,c,x,y,z,w,h,l)=>shape(group,new T.BoxGeometry(w,h,l),c,x,y,z);
function tube(group,c,a,b,r){
 const line=b.clone().sub(a);
 const mesh=shape(group,new T.CylinderGeometry(r,r,line.length(),8),c,...mix(a,b,.5).toArray());
 mesh.quaternion.setFromUnitVectors(up,line.normalize());
}
function decal(text,bg,fg){
 const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=128;
 const ctx=canvas.getContext('2d');
 ctx.fillStyle=bg;ctx.fillRect(0,0,1024,128);ctx.fillStyle=fg;
 ctx.font='italic 900 86px Arial';ctx.textAlign='center';ctx.fillText(text,512,96,970);
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
 return new T.MeshBasicMaterial({map,side:T.DoubleSide});
}
function car(tint){
 const g=new T.Group(),c=mat(tint),dark=mat(0x121723),rubber=mat(0x101115),silver=mat(0xbbc7d4),accent=basic(tint);
 const part=(m,x,y,z,w,h,l)=>block(g,m,x,y,z,w,h,l);
 const shadow=shape(g,new T.CircleGeometry(1,36),new T.MeshBasicMaterial({color:0x050912,transparent:true,opacity:.62,depthWrite:false}),0,.015,0);
 shadow.rotation.x=-Math.PI/2;shadow.scale.set(1.13,2.75,1);
 part(dark,0,.145,-.38,1.58,.16,3.4);
 // Tapered body, engine cover and nose. Local +Z points forward.
 function shell(rows,m){
  const geo=new T.BufferGeometry(),v=[],ix=[];
  rows.forEach(([z,y,w,h],i)=>{
   for(const [a,b] of [[-1,0],[1,0],[.84,.66],[.48,1],[-.48,1],[-.84,.66]])v.push(a*w,y+h*b,z);
   if(i)for(let j=0;j<6;j++){
    const x=(i-1)*6+j,b=(i-1)*6+(j+1)%6;
    ix.push(x,b,x+6,b,b+6,x+6);
   }
  });
  geo.setAttribute('position',new T.Float32BufferAttribute(v,3));geo.setIndex(ix);geo.computeVertexNormals();
  m.side=T.DoubleSide;shape(g,geo,m,0,0,0);
 }
 shell([[-2.14,.21,.12,.27],[-1.1,.19,.55,.46],[-.37,.2,.81,.49],[.43,.2,.75,.49],[.64,.22,.33,.47],[1.38,.29,.22,.28],[2.48,.14,.1,.13]],c);
 shell([[-1.96,.44,.08,.05],[-.94,.45,.22,.49],[-.51,.45,.18,.72],[-.28,.46,.18,.37]],c);
 part(dark,0,1.06,-.56,.23,.14,.16);
 const helmet=shape(g,new T.SphereGeometry(.205,18,12),silver,0,.81,.06);
 helmet.scale.z=1.12;
 part(dark,0,.84,.218,.34,.08,.09);
 const halo=shape(g,new T.TorusGeometry(.33,.029,6,24),dark,0,.905,.13);
 halo.rotation.x=Math.PI/2;halo.scale.y=1.35;
 tube(g,dark,vec(0,.9,.58),vec(0,.58,.74),.035);
 for(const sign of [-1,1]){
  tube(g,dark,vec(.28*sign,.9,-.1),vec(.31*sign,.56,-.48),.036);
  part(dark,.59*sign,.49,.52,.34,.21,.2);
  part(c,.62*sign,.75,.53,.17,.09,.1);
  part(accent,.79*sign,.24,-.3,.055,.045,2.26);
  part(dark,.49*sign,.82,-2.19,.085,.64,.54);
  part(c,.97*sign,.18,2.35,.045,.23,.56);
  part(dark,.29*sign,.58,-2.2,.035,.77,.095);
  for(const z of [-1.63,1.55]){
   const x=sign*.84;
   const tire=shape(g,new T.CylinderGeometry(.36,.36,z<0?.43:.34,28),rubber,x,.365,z);
   tire.rotation.z=Math.PI/2;
   const side=x+sign*(z<0?.218:.174);
   shape(g,new T.TorusGeometry(.29,.014,5,26),accent,side,.365,z).rotation.y=Math.PI/2;
   shape(g,new T.CylinderGeometry(.22,.22,.022,20),dark,side,.365,z).rotation.z=Math.PI/2;
   for(const dz of [-.34,.34])tube(g,dark,vec(.15*sign,.38,z+dz),vec(x,.35,z),.036);
  }
 }
 for(let j=0;j<3;j++)part(j===1?c:dark,0,.09+j*.063,2.57-j*.18,1.97,.05,.2);
 part(c,0,.92,-2.17,1.02,.1,.42);
 part(dark,0,1.066,-2.31,1.06,.14,.17);
 part(accent,0,1.14,-2.31,1.07,.026,.18);
 part(basic(0xff2025),0,.36,-2.265,.135,.21,.04);
 return g;
}
function buildPath(run,xyz){
 const last=run.map.length-1;
 const tracks=xyz?Object.values(xyz):[];
 const raw=run.map.map(([x,z],i)=>{
  if(!tracks.length)return vec(x,0,z);
  const axis=k=>tracks.map(t=>t[i][k]).sort((a,b)=>a-b)[tracks.length>>1]/10;
  return vec(axis(0),axis(1),axis(2));
 });
 const avg=(points,i,r)=>{
  const v=vec();let sum=0;
  for(let j=-r;j<=r;j++){
   const w=r+1-Math.abs(j);
   v.addScaledVector(points[(i+j+last)%last],w);sum+=w;
  }
  return v.multiplyScalar(1/sum);
 };
 // Entry and exit racing lines straddle the timing beam. Join the road,
 // but keep each driver's first and last lateral offsets independent.
 const span=15;
 const approach=raw[last-span],exit=raw[span];
 for(let j=-span+1;j<span;j++)raw[(last+j)%last]=mix(approach,exit,(j+span)/(span*2));
 raw[last]=raw[0];
 const p=raw.map((v,i)=>avg(raw,i,3));
 const tangent=i=>p[(i+2)%last].clone().sub(p[(i-2+last)%last]).normalize();
 const side=p.map((v,i)=>up.clone().cross(tangent(i)).normalize());
 function line(id,n,separate=false){
  const t=xyz?.[id];
  const a=p.map((v,i)=>{
   const offset=t&&!separate?clamp(vec(...t[i]).multiplyScalar(.1).sub(v).dot(side[i]),-7,7):(n?1.36:-1.36);
   return v.clone().addScaledVector(side[i],offset);
  });
  return a.map((v,i)=>i===0||i===last?v:mix(v,mix(a[i-1],a[i+1],.5),.5));
 }
 const pos=(path,x)=>{
  const i=clamp(Math.floor(x),0,last-1);
  return mix(path[i],path[i+1],clamp(x-i,0,1));
 };
 return {p,last,side,tangent,line,pos};
}
function venue(scene,path){
 const {p,last,side,tangent}=path;
 const offset=(i,x,y)=>p[i].clone().addScaledVector(side[i],x).addScaledVector(up,y);
 const pts=[],colors=[],palette=new Map();
 const cutaways=[];
 function quad(a,b,c,d,color){
  if(!palette.has(color))palette.set(color,new T.Color(color).toArray());
  for(const v of [a,b,c,a,c,d]){pts.push(v.x,v.y,v.z);colors.push(...palette.get(color))}
 }
 let seed=21;
 const random=()=>((seed=seed*16807%2147483647)/2147483647);
 const trees=[];
 for(let i=0;i<last;i++){
  const strip=(a,h,b,k,c)=>quad(offset(i,a,h),offset(i+1,a,h),offset(i+1,b,k),offset(i,b,k),c);
  strip(-8,0,8,0,i%3===0?0x424a56:0x414954);
  for(const s of [-1,1]){
   const band=(a,b,c,y=.014)=>strip(s*a,y,s*b,y,c);
   const bend=tangent((i+3)%last).sub(tangent((i+last-3)%last)).length()>.125;
   band(7.74,8,0xf6f4e9);
   band(8,9.25,bend?(i%2?0xe93a45:0xe6e8ed):0x698668);
   band(9.25,12.5,bend?0x158f86:0x648968);
   band(12.5,15,0x536e52);
   strip(15*s,0,15*s,1.22,Math.floor(i/5)%2?0x27374f:0x455873);
   strip(15*s,1.22,15.35*s,1.22,0xd7e1e4);
   strip(15.35*s,1.22,15.35*s,-2,0x354558);
   strip(15*s,-.08,34*s,-1.8,0x507553);
   strip(34*s,-1.8,65*s,-24,0x405b46);
   if(i>42&&i<last-44&&random()<.68){
    const v=offset(i,s*(21+random()*13),-1.4);
    if(!p.some((u,j)=>j%2===0&&Math.hypot(v.x-u.x,v.z-u.z)<19))trees.push([v,4+random()*9]);
   }
   if(i>last-32&&(i+(s<0?1:0))%3===0){
    const a=offset(i,s*2.3,.03),b=offset(i,s*5,.03);
    const dir=tangent(i).multiplyScalar(.16);
    quad(a,b,b.clone().add(dir),a.clone().add(dir),0xeaecee);
    for(const point of [a,b]){
     const out=side[i].clone().multiplyScalar(.12),back=tangent(i).multiplyScalar(-1.2);
     quad(point,point.clone().add(out),point.clone().add(out).add(back),point.clone().add(back),0xeaecee);
    }
   }
   band(6.9,7.6,0x474e59,.01);
   band(2.18,2.86,0x3e4650,.009);
   if(bend)band(1.13,1.5,0x3b434d,.009);
   if(i%15===0)strip(15*s,1.22,15*s,2.1,0xff354f);
  }
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 scene.add(new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})));
 const forest=new T.InstancedMesh(new T.ConeGeometry(.35,1,7),new T.MeshLambertMaterial(),trees.length);
 trees.forEach(([v,h],i)=>{
  forest.setMatrixAt(i,new T.Matrix4().makeScale(h,h,h).setPosition(v.x,v.y+h/2,v.z));
  forest.setColorAt(i,new T.Color([0x15504c,0x337760,0x204341,0x3c6853][i%4]));
 });scene.add(forest);
 const steel=mat(0x313c51),roof=mat(0xd0dce5),red=mat(0xee304e);
 function placed(i,x){
  const group=new T.Group();scene.add(group);group.position.copy(offset(i,x,0));
  group.rotation.y=Math.atan2(tangent(i).x,tangent(i).z);return group;
 }
 for(const i of [0,...[.34,.69].map(t=>Math.round(last*t))]){
  const gate=placed(i===0?5:i,0);cutaways.push(gate);
  for(const s of [-1,1])block(gate,steel,s*13,3.9,0,.55,8,.6);
  block(gate,steel,0,7.8,0,27,2.8,1.1);
  block(gate,red,0,6.33,0,27,.14,1.22);
  shape(gate,new T.PlaneGeometry(22,2.6),decal('FPL    ///    PADDOCK LEAGUE','#101724','#f3f6ff'),0,7.8,-.58).rotation.y=Math.PI;
  if(!i){
   const c=document.createElement('canvas');c.width=32;c.height=3;const ctx=c.getContext('2d');
   for(let j=0;j<96;j++){ctx.fillStyle=(j+Math.floor(j/32))%2?'white':'#121521';ctx.fillRect(j%32,Math.floor(j/32),1,1)}
   const map=new T.CanvasTexture(c);map.magFilter=T.NearestFilter;
   shape(placed(0,0),new T.PlaneGeometry(16,1.5),new T.MeshBasicMaterial({map,side:T.DoubleSide}),0,.05,0).rotation.x=-Math.PI/2;
  }
 }
 const crowd=[];
 for(let j=-4;j<=4;j++){
  const stands=placed((last+j*8)%last,0);
  block(stands,steel,-23,3,0,12,7,39.7);
  block(stands,roof,-23,7,0,14,.55,40);
  for(let h=0;h<3;h++)block(stands,h===0?red:mat(0x6699ac),-16.97,1.4+h*2,0,.25,1.25,39);
  for(let h=0;h<6;h++)block(stands,h%2?steel:red,18+h*1.45,1+h*.92,0,1.7,2,39.8);
  for(let line=0;line<6;line++)for(let n=-19;n<=19;n++){
   const w=vec(18+line*1.45,2.44+line*.92,n+random()*.34);
   if(random()>.11)crowd.push(stands.localToWorld(w));
  }
  block(stands,roof,21,10,0,16,.55,40).rotation.z=.07;
  for(const z of [-18,0,18])block(stands,steel,26,5,z,.4,10,.45);
 }
 const fans=new T.InstancedMesh(new T.BoxGeometry(.48,.84,.52),new T.MeshLambertMaterial(),crowd.length);
 crowd.forEach((v,i)=>{
  fans.setMatrixAt(i,new T.Matrix4().setPosition(v));
  fans.setColorAt(i,new T.Color([0xff384b,0x183766,0xf4eee6,0xf28a3b,0x122032][i%5]));
 });scene.add(fans);
 const floor=shape(scene,new T.PlaneGeometry(10000,10000),mat(0x456f55),0,Math.min(...p.map(v=>v.y))-14,0);floor.rotation.x=-Math.PI/2;
 for(let i=0;i<42;i++){
  const a=i*.151,r=1510+random()*410;
  shape(scene,new T.ConeGeometry(500+random()*450,470+random()*520,7),mat(0x677b88),Math.sin(a)*r,-65,Math.cos(a)*r);
 }
 return cutaways;
}
export function circuit(root,run,xyz){
 const canvas=root.querySelector('canvas');
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
 renderer.setPixelRatio(Math.min(1.6,window.devicePixelRatio||1));
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(49,1,.16,5000);
 scene.background=new T.Color(0xc4dfef);scene.fog=new T.FogExp2(0xc4dfef,.00185);
 scene.add(new T.HemisphereLight(0xf3f8ff,0xa0adc4,1.88));
 const sun=new T.DirectionalLight(0xffe1bc,2.3);sun.position.set(100,180,90);scene.add(sun);
 const path=buildPath(run,xyz),cutaways=venue(scene,path);
 const bounds=new T.Box3().setFromPoints(path.p),center=bounds.getCenter(vec()),size=bounds.getSize(vec());
 let mode='duo',yaw=.36,pitch=.48,zoom=1,drag,entries=[],indices=[0,0],wide=false;
 const labels=[...root.querySelectorAll('.g-tag')];
 const pins=labels.map(tag=>{
  const pin=document.createElement('i');pin.className='g-pin';tag.after(pin);return pin;
 });
 function release(group){
  group.traverse(m=>{
   m.geometry?.dispose();m.material?.map?.dispose();m.material?.dispose();
  });
 }
 function select(ids,colors,separate=false){
  for(const e of entries){scene.remove(e.car,e.trail);release(e.car);release(e.trail)}
  entries=ids.map((id,n)=>{
   const model=car(colors[n]);scene.add(model);
   const line=path.line(id,n,separate);
   const geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(24*6*3),3));
   const trail=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide,color:colors[n],transparent:true,opacity:.64,depthWrite:false}));
   trail.frustumCulled=false;scene.add(trail);
   return {line,car:model,trail};
  });
 }
 function locate(e,x){
  const a=path.pos(e.line,x);
  const f=path.pos(e.line,Math.min(x+1,path.last)).sub(path.pos(e.line,Math.max(x-1,0))).normalize();
  const side=up.clone().cross(f).normalize();
  e.car.position.copy(a);e.car.position.y+=.07;
  e.car.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(side,f.clone().cross(side),f));
  const attr=e.trail.geometry.attributes.position;
  let k=0;
  const pair=j=>{
   const t=Math.max(0,x-j*.48),v=path.pos(e.line,t);
   v.y+=.132;const w=path.side[Math.round(t)].clone().multiplyScalar(.33*(1-j/25));
   return [v.clone().add(w),v.sub(w)];
  };
  let [l,r]=pair(0);
  for(let j=1;j<=24;j++){
   const [a,b]=pair(j);
   for(const v of [l,a,r,r,a,b])attr.setXYZ(k++,v.x,v.y,v.z);
   l=a;r=b;
  }
  attr.needsUpdate=true;
 }
 function render(next=indices){
  indices=next;
  if(!entries.length)return;
  const active=mode==='b'?1:mode==='a'?0:indices[0]<=indices[1]?0:1;
  const ref=indices[active]??indices[1-active]??0;
  const look=path.pos(path.p,ref);
  const ahead=path.pos(path.p,(ref+5)%path.last);
  const behind=path.pos(path.p,(ref+path.last-5)%path.last);
  const dir=ahead.sub(behind).normalize();
  wide=mode==='wide';
  scene.fog.density=wide ? .00012 : .00122;
  camera.far=wide?13000:5000;camera.near=wide?5:.16;
  camera.updateProjectionMatrix();
  if(wide){
   const distance=Math.max(size.x/camera.aspect,size.z)*1.38*zoom;
   camera.position.copy(center).add(vec(.03,distance,.32*distance));camera.lookAt(center);
  }else{
   const free=mode==='free',duo=mode==='duo';
   const angle=Math.atan2(dir.x,dir.z)+(free?yaw:duo ? .33 : 0);
   const radius=zoom*(free?26:duo?14:8.5),tilt=free?pitch:duo ? .385 : .23;
   const focus=duo||free?look:path.pos(entries[active].line,ref);
   camera.position.copy(focus).add(vec(-Math.sin(angle)*radius*Math.cos(tilt),radius*Math.sin(tilt)+.9,-Math.cos(angle)*radius*Math.cos(tilt)));
   camera.lookAt(focus.clone().addScaledVector(dir,free?0:duo?3.1:5).addScaledVector(up,.48));
  }
  for(const g of cutaways){
   const v=g.position.clone().sub(look);
   g.visible=wide||v.dot(dir)>0||v.length()>camera.position.distanceTo(look)+6;
  }
  camera.updateMatrixWorld();
  const points=[];
  entries.forEach((e,n)=>{
   const x=indices[n],tag=labels[n];tag.hidden=x==null;
   pins[n].hidden=x==null;
   e.car.visible=e.trail.visible=x!=null;
   if(x==null)return;
   locate(e,x);
   const pos=e.car.position.clone().addScaledVector(up,wide?5:1.38).project(camera);
   const w=canvas.clientWidth,h=canvas.clientHeight;
   const px=(pos.x+1)*w/2,py=(1-pos.y)*h/2;
   tag.classList.toggle('edge',pos.z>1||px<0||px>w||py<0||py>h);
   const pin=pins[n];
   pin.hidden=!wide||tag.classList.contains('edge');
   pin.style.left=px+'px';pin.style.top=py+'px';pin.style.background=tag.style.borderColor;
   const shift=wide?0:Math.min(97,w*.18)*(n?-1:1);
   const tx=clamp(pos.z>1?w*.5:px+shift,52,w-52),ty=clamp(pos.z>1?h-10:py-10,62,h-10);
   points[n]=[tx,ty];tag.style.left=tx+'px';tag.style.top=ty+'px';
   tag.style.marginTop='0px';
  });
  if(points[0]&&points[1]&&Math.abs(points[0][0]-points[1][0])<120&&Math.abs(points[0][1]-points[1][1])<33){
   const upper=points[0][1]<points[1][1]?0:1;
   labels[upper].style.marginTop='-31px';
  }
  renderer.render(scene,camera);
 }
 const choose=v=>{
  mode=v;zoom=1;
  root.querySelectorAll('[data-camera]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.camera===mode));
  render();
 };
 const resize=()=>{
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h)return;
  renderer.setSize(w,h,false);camera.aspect=w/h;render();
 };
 const observer=new ResizeObserver(resize);observer.observe(canvas);
 canvas.onpointerdown=e=>{
  if(e.button!==0)return;
  if(mode!=='free'){yaw=mode==='duo' ? .36 : 0;pitch=.47;choose('free')}
  drag=[e.clientX,e.clientY,yaw,pitch];canvas.setPointerCapture(e.pointerId);
 };
 canvas.onpointermove=e=>{
  if(!drag)return;
  yaw=drag[2]-(e.clientX-drag[0])*.009;pitch=clamp(drag[3]+(e.clientY-drag[1])*.007,.1,1.48);render();
 };
 canvas.onlostpointercapture=()=>{drag=null};
 const scale=f=>{zoom=clamp(zoom*f,.45,4);render()};
 canvas.onwheel=e=>{e.preventDefault();scale(Math.exp(e.deltaY*.001))};
 resize();
 return {render,choose,select,scale,dispose(){
  observer.disconnect();release(scene);renderer.dispose();renderer.forceContextLoss();
 }};
}
