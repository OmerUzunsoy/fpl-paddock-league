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
 const contact=texture(128,256,c=>{
  c.filter='blur(9px)';c.fillStyle='#070910';c.fillRect(19,37,90,188);
 });
 const shadow=shape(g,new T.PlaneGeometry(2.96,6.18),new T.MeshBasicMaterial({map:contact,transparent:true,opacity:.8,depthWrite:false}),0,.026,0);
 shadow.rotation.x=-Math.PI/2;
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
 // Carbon undercut, extraction vanes, airbox and cockpit surround.
 for(let k=-3;k<=3;k++)part(dark,k*.142,.192,-2.02,.022,.217,.56).rotation.x=.22;
 part(dark,0,.3,-2.1,1.12,.044,.33).rotation.x=.18;
 const cockpit=shape(g,new T.SphereGeometry(1,18,10),dark,0,.665,.03);
 cockpit.scale.set(.32,.083,.51);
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
  part(dark,.735*sign,.312,-.26,.135,.155,1.62).rotation.z=sign*.23;
  part(silver,.713*sign,.409,-.26,.045,.029,1.56);
  for(let j=0;j<6;j++)part(dark,.42*sign,.672,-.31+j*.066,.17,.013,.029).rotation.z=-sign*.11;
  part(dark,.49*sign,.82,-2.19,.085,.64,.54);
  part(c,.97*sign,.18,2.35,.045,.23,.56);
  part(dark,.29*sign,.58,-2.2,.035,.77,.095);
  for(const z of [-1.63,1.55]){
   const x=sign*.84;
   const half=z<0?.215:.17;
   const tire=shape(g,new T.LatheGeometry([[-half,.21],[-half,.326],[.026-half,.36],[half-.026,.36],[half,.326],[half,.21]].map(([y,r])=>new T.Vector2(r,y)),36),rubber,x,.36,z);
   tire.rotation.z=Math.PI/2;
   const side=x+sign*(z<0?.218:.174);
   shape(g,new T.TorusGeometry(.29,.014,5,26),accent,side,.365,z).rotation.y=Math.PI/2;
   shape(g,new T.CylinderGeometry(.22,.22,.022,20),dark,side,.365,z).rotation.z=Math.PI/2;
   shape(g,new T.TorusGeometry(.195,.006,5,28),silver,side+sign*.013,.36,z).rotation.y=Math.PI/2;
   shape(g,new T.CylinderGeometry(.061,.061,.04,12),silver,side,.36,z).rotation.z=Math.PI/2;
   for(const dz of [-.34,.34])tube(g,dark,vec(.15*sign,.38,z+dz),vec(x,.35,z),.036);
  }
 }
 for(let j=0;j<3;j++)part(j===1?c:dark,0,.09+j*.063,2.57-j*.18,1.97,.05,.2);
 part(c,0,.92,-2.17,1.02,.1,.42);
 part(dark,0,1.038,-2.31,1.06,.19,.17);
 shape(g,new T.PlaneGeometry(.88,.134),decal('F P L   / / /','#101520','#eeeeed'),0,1.039,-2.398).rotation.y=Math.PI;
 part(dark,0,.58,-2.23,1.03,.047,.25).rotation.x=.23;
 part(accent,0,1.14,-2.31,1.07,.026,.18);
 part(basic(0xff2025),0,.36,-2.265,.135,.21,.04);
 g.traverse(m=>{if(m.isMesh&&m!==shadow)m.castShadow=true});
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
// Keep textures local and reproducible on every replay.
function texture(w,h,draw){
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
 draw(canvas.getContext('2d'));
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
 map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;return map;
}
function skyDome(scene,random){
 const map=texture(2048,512,c=>{
  const gradient=c.createLinearGradient(0,90,0,266);
  gradient.addColorStop(0,'#327bc0');gradient.addColorStop(.84,'#91c4e7');gradient.addColorStop(1,'#f0f1e9');
  c.fillStyle=gradient;c.fillRect(0,0,2048,512);
  for(let i=0;i<85;i++){
   const x=random()*2048,y=189+random()*60;
   for(let j=0;j<28;j++){
    const a=x+random()*135,b=y-random()*15,r=8+random()*33;
    const g=c.createRadialGradient(a,b,0,a,b,r);
    g.addColorStop(0,'rgba(255,255,255,.37)');g.addColorStop(1,'rgba(249,251,255,0)');
    c.save();c.translate(0,b*.56);c.scale(1,.44);c.fillStyle=g;c.fillRect(a-r,b-r,r*2,r*2);c.restore();
   }
  }
 });
 return shape(scene,new T.SphereGeometry(3800,48,32),new T.MeshBasicMaterial({map,fog:false,side:T.BackSide,depthWrite:false}),0,0,0);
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
 const sky=skyDome(scene,random);
 const road=texture(1024,1024,c=>{
  const img=c.createImageData(1024,1024);
  for(let i=0;i<img.data.length;i+=4){
   const x=(i/4%1024)/1024,y=Math.floor(i/4096);
   const rubber=Math.exp(-(((Math.abs(x-.5)-.062)*27)**2));
   const n=94+(random()+random()-1)*50-13*rubber+9*Math.pow(Math.abs(2*x-1),3)+2*Math.sin(x*421)+1.8*Math.sin(x*177+y*.02);
   img.data.set([n,n+1,n+3,255],i);
  }
  c.putImageData(img,0,0);
  for(let j=0;j<2600;j++){
   c.fillStyle=random()<.5?'#16182319':'#e2e1da10';
   c.fillRect(random()*1024,random()*1024,random()*2,random()*26);
  }
  for(let j=0;j<15;j++){
   const x=365+random()*288,y=random()*1024;
   c.fillStyle='#11131b0b';c.fillRect(x,y,5+random()*12,random()*385);
  }
 });
 const meshFence=texture(256,128,c=>{
  c.fillStyle='#333a3d';c.fillRect(0,0,5,128);c.fillRect(0,0,256,3);c.fillRect(0,75,256,2);
  c.strokeStyle='#28313b99';c.lineWidth=.95;c.beginPath();
  for(let x=-128;x<384;x+=8){c.moveTo(x,0);c.lineTo(x+128,128);c.moveTo(x,0);c.lineTo(x-128,128)}
  c.stroke();
 });
 function ribbon(map,transparent=false){
  const v=[],uv=[],geo=new T.BufferGeometry();
  const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({map,transparent,depthWrite:!transparent,side:T.DoubleSide}));
  scene.add(mesh);
  return {mesh,add(i,a,h,b,k,t,u){
   for(const [j,x,y,l] of [[i,a,h,0],[i+1,a,h,0],[i+1,b,k,1],[i,a,h,0],[i+1,b,k,1],[i,b,k,1]]){
    v.push(...offset(j,x,y).toArray());
    const along=j===i?t:u;
    uv.push(...(transparent?[along,l]:[l,along]));
   }
  },finish(){
   geo.setAttribute('position',new T.Float32BufferAttribute(v,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  }};
 }
 const surface=ribbon(road),fence=ribbon(meshFence,true);
 let distance=0;
 const trees=[];
 for(let i=0;i<last;i++){
  const strip=(a,h,b,k,c)=>quad(offset(i,a,h),offset(i+1,a,h),offset(i+1,b,k),offset(i,b,k),c);
  const next=distance+p[i].distanceTo(p[i+1]);
  surface.add(i,-8,0,8,0,distance/16,next/16);
  for(const s of [-1,1])fence.add(i,15.15*s,1.21,15.15*s,3.86,distance/5,next/5);
  distance=next;
  for(const s of [-1,1]){
   const band=(a,b,c,y=.014)=>strip(s*a,y,s*b,y,c);
   const bend=tangent((i+3)%last).sub(tangent((i+last-3)%last)).length()>.125;
   band(7.81,8,0xf7f5eb);
   band(8,9.25,bend?(i%2?0xd9383b:0xeae8dd):0x819553);
   if(bend){
    band(8.85,9.25,i%2?0xba3032:0xcbc8be,.028);
    band(9.25,11.4,0x338875);band(11.4,11.55,0xeeeede);
   }else band(9.25,11.55,0x79924a);
   band(11.55,15,0x708744);
   strip(15*s,0,15*s,1.22,i<42||i>last-40?0x495261:[0xdddcd3,0xd34642,0xf0eee4,0x43865c][Math.floor(i/3)%4]);
   strip(15*s,.02,15*s,.18,0x393e40);
   strip(15*s,1.22,15.35*s,1.22,0xd7e1e4);
   strip(15.35*s,1.22,15.35*s,-2,0x354558);
   strip(15*s,-.08,34*s,-1.8,0x62804b);
   strip(34*s,-1.8,65*s,-24,0x506c45);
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
  }
 }
 surface.finish();fence.finish();
 const shadows=new T.Mesh(surface.mesh.geometry,new T.ShadowMaterial({opacity:.39,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));
 shadows.renderOrder=1;shadows.receiveShadow=true;scene.add(shadows);
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 scene.add(new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})));
 // Layered canopies with transparent edges, crossed to keep their volume in orbit view.
 const foliage=texture(512,512,c=>{
  c.fillStyle='#524835';c.fillRect(247,206,19,306);
  for(let j=0;j<70;j++){
   const angle=random()*Math.PI*2,r=Math.sqrt(random());
   const x=256+Math.cos(angle)*r*167,y=214+Math.sin(angle)*r*142;
   c.strokeStyle='#413f2d';c.lineWidth=6;c.beginPath();c.moveTo(256,373);c.lineTo(x,y);c.stroke();
   for(let k=0;k<240;k++){
    const a=random()*6.283,d=Math.sqrt(random())*59,dx=Math.cos(a)*d,dy=Math.sin(a)*d;
    const l=29-(dy+dx*.3)*.22+random()*16-y*.042;
    c.fillStyle='hsl('+(85+random()*25)+',33%,'+l+'%)';
    c.beginPath();c.arc(x+dx,y+dy,2+random()*9,0,7);c.fill();
   }
  }
 });
 const forest=new T.InstancedMesh(new T.PlaneGeometry(.94,1),new T.MeshBasicMaterial({map:foliage,alphaTest:.43,side:T.DoubleSide}),trees.length*2);
 trees.forEach(([v,h],i)=>{
  const a=random()*Math.PI;
  for(let j=0;j<2;j++){
   forest.setMatrixAt(2*i+j,new T.Matrix4().makeRotationY(a+j*Math.PI/2).scale(vec(h,h,h)).setPosition(v.x,v.y+h/2,v.z));
   forest.setColorAt(2*i+j,new T.Color([0xb5c3b2,0xebebca,0x9bb8ae,0xffffff][i%4]));
  }
 });scene.add(forest);
 const steel=mat(0x404752),roof=mat(0xd0dce5),red=mat(0xee304e);
 function placed(i,x){
  const group=new T.Group();scene.add(group);group.position.copy(offset(i,x,0));
  group.rotation.y=Math.atan2(tangent(i).x,tangent(i).z);return group;
 }
 for(const i of [0,...[.34,.69].map(t=>Math.round(last*t))]){
  const gate=placed(i===0?5:i,0);cutaways.push(gate);
  for(const s of [-1,1])block(gate,steel,s*13,3.9,0,.55,8,.6);
  block(gate,steel,0,7.8,0,27,2.8,1.1).castShadow=true;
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
  for(let h=0;h<3;h++)block(stands,h===0?red:mat(0x456676),-16.97,1.4+h*2,0,.25,1.25,39);
  for(let z=-19;z<=19;z+=4)block(stands,roof,-16.8,3.6,z,.24,6.6,.21);
  for(let h=0;h<6;h++)block(stands,steel,18+h*1.45,1+h*.92,0,1.7,2,39.8);
  for(let line=0;line<6;line++)for(let n=-19;n<=19;n+=.72){
   const w=vec(18+line*1.45,2.29+line*.92+random()*.18,n+random()*.34);
   if(random()>.11)crowd.push(stands.localToWorld(w));
  }
  const canopy=block(stands,roof,21,10,0,16,.55,40);
  canopy.rotation.z=.07;canopy.castShadow=true;
  for(const z of [-18,0,18])block(stands,steel,26,5,z,.4,10,.45);
 }
 const fans=new T.InstancedMesh(new T.CapsuleGeometry(.237,.37,3,6),new T.MeshLambertMaterial(),crowd.length);
 crowd.forEach((v,i)=>{
  fans.setMatrixAt(i,new T.Matrix4().setPosition(v));
  fans.setColorAt(i,new T.Color([0xd44134,0x183766,0xf4eee6,0xf28a3b,0x122032][Math.floor(random()*5)]));
 });scene.add(fans);
 const heads=new T.InstancedMesh(new T.SphereGeometry(.158,7,5),mat(0xc19575),crowd.length);
 crowd.forEach((v,i)=>heads.setMatrixAt(i,new T.Matrix4().setPosition(v.x,v.y+.48,v.z)));
 scene.add(heads);
 const floor=shape(scene,new T.PlaneGeometry(10000,10000),mat(0x456f55),0,Math.min(...p.map(v=>v.y))-14,0);floor.rotation.x=-Math.PI/2;
 return {cutaways,sky};
}
export function circuit(root,run,xyz){
 const canvas=root.querySelector('canvas');
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
 renderer.setPixelRatio(Math.min(1.6,window.devicePixelRatio||1));
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(49,1,.16,5000);
 scene.background=new T.Color(0xdce6e9);scene.fog=new T.FogExp2(0xdce6e9,.00185);
 scene.add(new T.HemisphereLight(0xf3f8ff,0xa0adc4,1.88));
 const sun=new T.DirectionalLight(0xffe1bc,2.3);sun.position.set(100,180,90);scene.add(sun);
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 sun.castShadow=true;scene.add(sun.target);
 Object.assign(sun.shadow.camera,{left:-20,right:20,top:20,bottom:-20,near:1,far:150});
 sun.shadow.camera.updateProjectionMatrix();sun.shadow.mapSize.set(1024,1024);sun.shadow.bias=-.0002;
 const path=buildPath(run,xyz),{cutaways,sky}=venue(scene,path);
 const bounds=new T.Box3().setFromPoints(path.p),center=bounds.getCenter(vec()),size=bounds.getSize(vec());
 let mode='duo',yaw=.36,pitch=.48,zoom=1,drag,entries=[],indices=[0,0],wide=false;
 const target=center.clone(),touches=new Map();
 const wideHeight=()=>Math.max(size.x/camera.aspect,size.z)*1.38;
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
   const trail=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide,color:colors[n],transparent:true,opacity:.36,depthWrite:false}));
   trail.frustumCulled=false;scene.add(trail);
   return {line,car:model,trail};
  });
 }
 function locate(e,x){
  const a=path.pos(e.line,x);
  const f=path.pos(e.line,Math.min(x+1,path.last)).sub(path.pos(e.line,Math.max(x-1,0))).normalize();
  const side=up.clone().cross(f).normalize();
  e.car.position.copy(a);e.car.position.y+=.008;
  e.car.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(side,f.clone().cross(side),f));
  const attr=e.trail.geometry.attributes.position;
  let k=0;
  const pair=j=>{
   const t=Math.max(0,x-j*.48),v=path.pos(e.line,t);
   v.y+=.132;const w=path.side[Math.round(t)].clone().multiplyScalar(.14*(1-j/25));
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
  sun.position.copy(look).add(vec(52,65,-34));sun.target.position.copy(look);
  wide=mode==='wide';
  renderer.shadowMap.autoUpdate=!wide;
  scene.fog.density=wide ? .00012 : .00122;
  camera.far=wide?13000:5000;camera.near=wide?5:.16;
  camera.updateProjectionMatrix();
  if(wide){
   const distance=wideHeight()*zoom;
   camera.position.copy(target).add(vec(0,distance,.32*distance));camera.lookAt(target);
  }else{
   const free=mode==='free',duo=mode==='duo';

   const radius=zoom*(free?26:duo?11.5:6.85),tilt=free?pitch:duo ? .245 : .145;
   // Blend the two lateral lines in tandem mode to avoid a jump at overtakes.
   const focus=free?look:duo?mix(...entries.map(e=>path.pos(e.line,ref)),.5):path.pos(entries[active].line,ref);
   const forward=path.pos(path.p,(ref+3)%path.last).sub(look).normalize();
   dir.lerp(forward,.38).normalize();
   const angle=Math.atan2(dir.x,dir.z)+(free?yaw:duo ? .21 : 0);
   camera.position.copy(focus).add(vec(-Math.sin(angle)*radius*Math.cos(tilt),radius*Math.sin(tilt)+.9,-Math.cos(angle)*radius*Math.cos(tilt)));
   camera.lookAt(focus.clone().addScaledVector(dir,free?0:duo?3:4).addScaledVector(up,.48));
  }
  for(const g of cutaways){
   const v=g.position.clone().sub(look);
   g.visible=wide||v.dot(dir)>0||v.length()>camera.position.distanceTo(look)+6;
  }
  sky.position.copy(camera.position);sky.visible=!wide;camera.updateMatrixWorld();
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
  drag=null;touches.clear();target.copy(center);
  root.querySelector('[data-fit]').hidden=v!=='wide';
  root.querySelectorAll('[data-camera]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.camera===mode));
  render();
 };
 const resize=()=>{
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h)return;
  renderer.setSize(w,h,false);camera.aspect=w/h;render();
 };
 const observer=new ResizeObserver(resize);observer.observe(canvas);
 // Intersect the pointer ray with the track's horizontal reference plane.
 function ground(x,y){
  const rect=canvas.getBoundingClientRect();
  const ray=vec(2*(x-rect.left)/rect.width-1,1-2*(y-rect.top)/rect.height,0).unproject(camera).sub(camera.position);
  return camera.position.clone().addScaledVector(ray,(center.y-camera.position.y)/ray.y);
 }
 function moveMap(from,to,factor){
  const height=wideHeight();
  const next=clamp(zoom*factor,Math.min(1,100/height),Math.max(1,Math.min(2,8500/height)));
  // Keep the same point under the cursor or the midpoint of a pinch.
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
  if(mode!=='free'){yaw=mode==='duo' ? .36 : 0;pitch=.47;choose('free')}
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
  yaw=drag[2]-(e.clientX-drag[0])*.009;pitch=clamp(drag[3]+(e.clientY-drag[1])*.007,.1,1.48);render();
 };
 canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
  touches.delete(e.pointerId);
  if(drag?.[4]===e.pointerId)drag=null;
 };
 const scale=(f,anchor=target.clone())=>{
  if(mode==='wide')return moveMap(anchor,anchor.clone(),f);
  zoom=clamp(zoom*f,.45,4);render();
 };
 canvas.onwheel=e=>{e.preventDefault();scale(Math.exp(e.deltaY*.001),mode==='wide'?ground(e.clientX,e.clientY):undefined)};
 resize();
 return {render,choose,select,scale,dispose(){
  observer.disconnect();sun.shadow.dispose();release(scene);renderer.dispose();renderer.forceContextLoss();
 }};
}
