// 2025 ölçülerinde temsili Formula aracı. Yerel +Z öne, +X sola bakar; birim metre.
import * as T from './vendor/three-160.js';
import {V,Kit,canvasTexture,clamp} from './kit3d.js';

// Gövde, ikinci renk, vurgu, yazı.
const liveries={
 'McLaren':['#ff7a00','#14171c','#ff9d3c','#ffffff'],
 'Ferrari':['#cf0a1c','#120f10','#ffffff','#ffffff'],
 'Red Bull':['#152347','#d9102b','#ffc61a','#ffffff'],
 'Mercedes':['#aeb6bd','#0b0e11','#00d2be','#ffffff'],
 'Aston Martin':['#005e52','#04211e','#cfe000','#ffffff'],
 'Alpine':['#0b56c4','#0a1430','#ff80bd','#ffffff'],
 'Haas':['#eceef0','#17191d','#e10600','#17191d'],
 'Williams':['#0b34b8','#07133d','#41bdff','#ffffff'],
 'Racing Bulls':['#f1f3f7','#1b3fd0','#e4002b','#1b3fd0'],
 'Kick Sauber':['#101512','#0a0c0b','#46e04c','#46e04c'],
};
const cubic=(a,b,c,d,t)=>b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)));

// Kesitler: [z, x, alt, üst, yarı genişlik, köşelilik]. Aralar yumuşak eğriyle dolar.
function loft(rows,seg=40,sub=7){
 const rings=[],at=i=>rows[clamp(i,0,rows.length-1)];
 for(let i=0;i<rows.length-1;i++)for(let s=0;s<sub;s++)rings.push(rows[0].map((_,k)=>cubic(at(i-1)[k],at(i)[k],at(i+1)[k],at(i+2)[k],s/sub)));
 rings.push(rows.at(-1));
 const v=[],uv=[],ix=[],z0=rows[0][0],length=rows.at(-1)[0]-z0,row=seg+1;
 const bend=(n,e)=>Math.sign(n)*Math.abs(n)**e;
 rings.forEach(([z,x,y0,y1,w,n],i)=>{
  for(let q=0;q<=seg;q++){
   const a=-Math.PI/2+2*Math.PI*q/seg;
   v.push(x+w*bend(Math.cos(a),2/n),(y0+y1)/2+(y1-y0)/2*bend(Math.sin(a),2/n),z);
   uv.push((z-z0)/length,q/seg);
   if(i&&q<seg){const o=(i-1)*row+q;ix.push(o,o+1,o+row,o+1,o+row+1,o+row);}
  }
 });
 for(const [ring,flip] of [[0,true],[rings.length-1,false]]){
  const [z,x,y0,y1]=rings[ring],mid=v.length/3;
  v.push(x,(y0+y1)/2,z);uv.push(ring?1:0,.5);
  for(let q=0;q<seg;q++){const a=ring*row+q;ix.push(...(flip?[mid,a+1,a]:[mid,a,a+1]));}
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.setIndex(ix);g.computeVertexNormals();return g;
}
// Kanat: istasyonlar boyunca taşınan profil. p hücum kenarı, n kalınlık yönü, c veter, tilt açı.
function wing(stations){
 const profile=[[0,0],[.06,.045],[.2,.075],[.45,.075],[.75,.04],[1,.004],[.75,.012],[.45,.028],[.2,.012],[.05,-.018]];
 const v=[],uv=[],ix=[],m=profile.length;
 stations.forEach(({p,n=[0,1],c,tilt},i)=>{
  profile.forEach(([a,b],q)=>{
   const lift=(b*Math.cos(tilt)+a*Math.sin(tilt))*c,back=(a*Math.cos(tilt)-b*Math.sin(tilt))*c;
   v.push(p[0]+n[0]*lift,p[1]+n[1]*lift,p[2]-back);
   uv.push(i/(stations.length-1),1-a);
   if(i){const o=(i-1)*m,r=(q+1)%m;ix.push(o+q,o+r,o+m+q,o+r,o+m+r,o+m+q);}
  });
 });
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.setIndex(ix);g.computeVertexNormals();return g;
}
const outline=points=>new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
// (z,y) düzleminde ince levha.
const plate=(points,x,t=.014)=>new T.ExtrudeGeometry(outline(points.map(([z,y])=>[-z,y])),{depth:t,bevelEnabled:false}).rotateY(Math.PI/2).translate(x-t/2,0,0);

function paintwork([base,second,accent,ink],number,kind){
 return canvasTexture(1024,512,(c,W,H)=>{
  // u boyuna (arka→ön), v çevreye: .25 sol yan, .5 üst, .75 sağ yan.
  const both=draw=>{for(const s of [1,-1]){c.save();c.translate(0,H/2);c.scale(1,s);draw();c.restore();}};
  const poly=(fill,points)=>{c.fillStyle=fill;c.beginPath();points.forEach(([x,y])=>c.lineTo(x*W,y*H));c.closePath();c.fill();};
  const write=(text,u,v,size,color,max=400)=>{
   for(const s of [-1,1]){
    c.save();c.translate(u*W,H/2+s*v*H);
    // Sol yan yazısı boyuna, sağ yan yazısı enine çevrilir.
    if(s>0)c.scale(-1,1);else c.scale(1,-1);
    c.font='italic 800 '+size+'px "Exo 2", Arial';c.textAlign='center';c.textBaseline='middle';c.fillStyle=color;c.fillText(text,0,0,max);c.restore();
   }
  };
  c.fillStyle=base;c.fillRect(0,0,W,H);
  if(kind==='body'){
   both(()=>{
    poly(second,[[0,.2],[.3,.24],[.52,.33],[.74,.29],[1,.36],[1,.5],[0,.5]]);
    poly(accent,[[0,.185],[.3,.225],[.52,.315],[.74,.275],[1,.345],[1,.36],[.74,.29],[.52,.33],[.3,.24],[0,.2]]);
    poly(second,[[.9,0],[1,0],[1,.36],[.94,.32]]);
   });
   write('FPL',.79,.2,40,ink);
  }else if(kind==='cover'){
   both(()=>{
    poly(second,[[0,.14],[.42,.3],[.7,.5],[0,.5]]);
    poly(accent,[[0,.115],[.42,.275],[.73,.5],[.7,.5],[.42,.3],[0,.14]]);
   });
   write(number,.66,.2,120,ink,190);
  }else{
   both(()=>{
    poly(second,[[0,.13],[.35,.2],[.72,.36],[1,.33],[1,.5],[0,.5]]);
    poly(accent,[[0,.112],[.35,.182],[.72,.342],[1,.312],[1,.33],[.72,.36],[.35,.2],[0,.13]]);
   });
   write('FPL',.72,.22,92,ink,220);
  }
 },{repeat:false,smooth:8});
}
const banner=(text,back,ink)=>canvasTexture(1024,160,(c,W,H)=>{
 c.fillStyle=back;c.fillRect(0,0,W,H);c.fillStyle=ink;
 c.font='italic 800 112px "Exo 2", Arial';c.textAlign='center';c.textBaseline='middle';c.fillText(text,W/2,H/2+6,W*.9);
},{repeat:false,smooth:8});

let shared;
function common(){
 if(shared)return shared;
 const side=canvasTexture(512,512,(c,W)=>{
  c.translate(W/2,W/2);
  c.fillStyle='#131416';c.beginPath();c.arc(0,0,256,0,7);c.fill();
  c.strokeStyle='#1e2023';c.lineWidth=3;for(const r of [248,236,186])c.beginPath(),c.arc(0,0,r,0,7),c.stroke();
  // Lastik yanağındaki yazı ve yaylar, tekerin dönüşünü görünür kılar.
  c.strokeStyle='#e9eaec';c.lineWidth=11;
  for(const a of [0,Math.PI]){c.beginPath();c.arc(0,0,219,a+.42,a+1.5);c.stroke();}
  c.fillStyle='#e9eaec';c.font='800 44px "Exo 2", Arial';c.textAlign='center';c.textBaseline='middle';
  for(const a of [0,Math.PI]){c.save();c.rotate(a);c.translate(0,-217);c.fillText('F P L',0,0);c.restore();}
 },{repeat:false});
 const rim=canvasTexture(512,512,(c,W)=>{
  c.translate(W/2,W/2);c.fillStyle='#0d0e10';c.beginPath();c.arc(0,0,256,0,7);c.fill();
  for(let i=0;i<10;i++){
   c.save();c.rotate(i*Math.PI/5);
   const g=c.createLinearGradient(-26,0,26,0);g.addColorStop(0,'#26292e');g.addColorStop(.5,'#5a5f67');g.addColorStop(1,'#202327');
   c.fillStyle=g;c.beginPath();c.moveTo(-13,-54);c.lineTo(13,-54);c.lineTo(34,-238);c.lineTo(-20,-238);c.closePath();c.fill();c.restore();
  }
  c.strokeStyle='#6d737c';c.lineWidth=9;c.beginPath();c.arc(0,0,244,0,7);c.stroke();
  c.fillStyle='#8c929a';c.beginPath();c.arc(0,0,38,0,7);c.fill();c.fillStyle='#17191c';c.beginPath();c.arc(0,0,20,0,7);c.fill();
 },{repeat:false});
 const contact=canvasTexture(128,256,c=>{c.filter='blur(9px)';c.fillStyle='#000';c.fillRect(20,28,88,200);},{repeat:false});
 return shared={side,rim,contact};
}

export function car({team,tint,number='',second=false}){
 const scheme=liveries[team]||[tint,'#14171c','#ffffff','#ffffff'];
 const maps=common(),g=new T.Group(),body=new T.Group();g.add(body);
 const glossy=map=>new T.MeshPhysicalMaterial({map,roughness:.38,metalness:.12,clearcoat:1,clearcoatRoughness:.07,envMapIntensity:.72});
 const plain=(color,roughness=.5,metalness=.1)=>new T.MeshStandardMaterial({color,roughness,metalness,side:T.DoubleSide});
 const skin=glossy(paintwork(scheme,number,'body')),cover=glossy(paintwork(scheme,number,'cover')),pod=glossy(paintwork(scheme,number,'pod'));
 const carbon=plain(0x15171a,.42,.35),matte=plain(0x070809,.85,0),metal=plain(0x9aa1a9,.3,.9);
 const flap=new T.MeshPhysicalMaterial({color:scheme[0],roughness:.38,metalness:.1,clearcoat:1,clearcoatRoughness:.08,side:T.DoubleSide});
 const trim=new T.MeshPhysicalMaterial({color:scheme[2],roughness:.4,clearcoat:1,side:T.DoubleSide});
 const kit=new Kit();

 // Monokok ve burun, motor kapağı, yan panolar.
 kit.add(skin,loft([[-1.9,0,.24,.46,.1,2.3],[-1.3,0,.17,.62,.2,2.5],[-.6,0,.14,.7,.31,2.8],[0,0,.13,.7,.35,3],[.45,0,.14,.68,.34,3],[.95,0,.18,.665,.285,2.9],[1.45,0,.215,.6,.225,2.8],[1.95,0,.215,.475,.17,2.7],[2.35,0,.2,.35,.135,2.6],[2.62,0,.19,.27,.105,2.4],[2.7,0,.2,.245,.07,2.2]]));
 kit.add(cover,loft([[-2.12,0,.4,.5,.045,2],[-1.65,0,.36,.66,.085,2],[-1.1,0,.4,.83,.13,2.1],[-.66,0,.42,.965,.165,2.2],[-.4,0,.5,1.035,.17,2.3],[-.26,0,.62,1.045,.15,2.3]],36));
 kit.add(matte,new T.SphereGeometry(1,20,12).scale(.115,.15,.03).translate(0,.86,-.255));
 kit.add(cover,plate([[-2.1,.46],[-.8,.86],[-1.05,.93],[-1.95,.86],[-2.14,.78]],0,.012));
 for(const s of [-1,1]){
  kit.add(pod,loft([[-1.78,s*.26,.13,.24,.08,2.2],[-1.35,s*.35,.12,.34,.15,2.4],[-.8,s*.45,.12,.5,.24,2.7],[-.25,s*.525,.17,.625,.285,3.1],[.18,s*.55,.27,.665,.29,3.4],[.44,s*.555,.35,.67,.275,3.6],[.5,s*.555,.37,.66,.262,3.6]],36));
  kit.add(matte,loft([[.485,s*.555,.4,.635,.235,3.6],[.507,s*.555,.4,.635,.235,3.6]],28,1));
  // Taban kenarı, kaburgalar ve rüzgâr kırıcılar.
  kit.box(carbon,s*.795,.115,-.35,.02,.075,2.2);
  for(let i=0;i<4;i++)kit.add(carbon,plate([[1.18-i*.05,.05],[.72-i*.05,.05],[.66-i*.05,.3-i*.03],[1.02-i*.05,.27-i*.035]],s*(.36+i*.1)));
  for(let i=0;i<4;i++)kit.box(matte,s*(.4+i*.012),.655-i*.034,-.62-i*.07,.2,.006,.022,null,[0,s*.2,-s*.34]);
  // Aynalar.
  kit.rod(carbon,V(s*.3,.66,.62),V(s*.53,.75,.6),.009);
  kit.add(flap,new T.SphereGeometry(1,16,10).scale(.1,.045,.06).translate(s*.585,.765,.6));
  kit.box(metal,s*.585,.765,.553,.15,.06,.006);
 }
 // Taban ve difüzör.
 kit.add(carbon,new T.ExtrudeGeometry(outline([[-.3,1.25],[.3,1.25],[.52,.98],[.78,.62],[.8,-1.05],[.68,-1.3],[.5,-1.42],[.5,-2.12],[-.5,-2.12],[-.5,-1.42],[-.68,-1.3],[-.8,-1.05],[-.78,.62],[-.52,.98]]),{depth:.035,bevelEnabled:false}).rotateX(Math.PI/2).translate(0,.1,0));
 kit.box(plain(0x6b5137,.8,0),0,.052,-.2,.3,.016,2.5);
 kit.box(matte,0,.21,-2.14,.98,.02,.42,null,[.34,0,0]);
 for(let i=-3;i<=3;i++)kit.add(carbon,plate([[-1.85,.07],[-2.33,.12],[-2.33,.3],[-1.85,.16]],i*.15,.01));

 // Ön kanat: dört eleman uçlara doğru yükselir ve geriye kaçar.
 for(let e=0;e<4;e++){
  const stations=[];
  for(let i=0;i<=28;i++){
   const t=i/14-1,a=Math.abs(t),out=a**2.2;
   stations.push({p:[t*.955,.1+e*.047+out*(.03+e*.012),2.92-e*.128-a*a*(.3-e*.02)],c:.22-e*.014-out*.05,tilt:.1+e*.13+(1-a)*.02});
  }
  kit.add(e===0?carbon:e===3?trim:flap,wing(stations));
 }
 for(const s of [-1,1]){
  kit.add(flap,plate([[2.66,.06],[2.18,.06],[2.12,.2],[2.2,.33],[2.42,.31],[2.63,.17]],s*.958,.016));
  kit.box(carbon,s*.93,.062,2.4,.1,.01,.46);
  kit.box(carbon,s*.09,.185,2.68,.014,.12,.2);
 }
 // Arka kanat: ana düzlem ve DRS kapağı yuvarlanarak yan levhalara iner.
 const arch=(top,half,foot,r,z,c,tilt)=>{
  const out=[];
  const push=(x,y,n)=>out.push({p:[x,y,z],n,c,tilt});
  for(let i=0;i<=5;i++)push(-half,foot+(top-r-foot)*i/5,[1,0]);
  for(let i=1;i<=7;i++){const a=i/8*Math.PI/2;push(-half+r-r*Math.cos(a),top-r+r*Math.sin(a),[Math.cos(a),-Math.sin(a)]);}
  for(let i=0;i<=12;i++)push((i/6-1)*(half-r),top,[0,-1]);
  const mirror=out.slice(0,13).reverse().map(o=>({...o,p:[-o.p[0],o.p[1],z],n:[-o.n[0],o.n[1]]}));
  return wing([...out,...mirror].map(o=>({...o,tilt:-o.tilt*Math.abs(o.n[1])})));
 };
 kit.add(carbon,arch(.85,.48,.3,.1,-2.0,.3,.2));
 const drs=[];for(let i=0;i<=12;i++)drs.push({p:[(i/6-1)*.43,.875,-2.235],c:.17,tilt:.72});
 kit.add(flap,wing(drs));
 for(const s of [-1,1]){
  kit.add(flap,plate([[-1.98,.5],[-1.98,.84],[-2.06,.93],[-2.4,.97],[-2.42,.62],[-2.33,.4],[-2.26,.3],[-2.05,.3]],s*.487,.016));
  const beam=[];for(let i=0;i<=6;i++)beam.push({p:[s*i*.08,.36+i*.012,-2.02],c:.17,tilt:.3});
  kit.add(carbon,wing(beam));
 }
 kit.rod(carbon,V(0,.44,-2.02),V(0,.87,-2.1),.016,null,{flat:3});
 kit.box(carbon,0,.93,-2.2,.04,.05,.2);
 kit.add(new T.MeshStandardMaterial({map:banner('FPL',scheme[1],scheme[3]),roughness:.5}),new T.PlaneGeometry(.8,.125).rotateY(Math.PI).rotateX(-.72).translate(0,.94,-2.385));

 // Kokpit, halo ve pilot.
 kit.add(matte,new T.SphereGeometry(1,28,14).scale(.245,.05,.44).translate(0,.688,.16));
 kit.add(carbon,new T.TorusGeometry(1,.09,8,36).rotateX(Math.PI/2).scale(.25,.3,.45).translate(0,.69,.15));
 kit.add(skin,loft([[-.42,0,.6,.93,.19,2.6],[-.24,0,.6,.87,.235,2.8],[-.06,0,.6,.79,.25,3],[.02,0,.6,.74,.25,3]],24,4));
 const arc=new T.CatmullRomCurve3([V(-.265,.7,-.36),V(-.3,.8,-.14),V(-.285,.885,.2),V(-.19,.925,.48),V(0,.935,.58),V(.19,.925,.48),V(.285,.885,.2),V(.3,.8,-.14),V(.265,.7,-.36)]);
 kit.add(carbon,new T.TubeGeometry(arc,56,.03,10));
 kit.rod(carbon,V(0,.93,.57),V(0,.655,.78),.024,null,{flat:1.7});
 const helmet=new T.MeshPhysicalMaterial({color:tint,roughness:.25,clearcoat:1});
 kit.add(helmet,new T.SphereGeometry(.135,28,18).scale(1,1.02,1.16).translate(0,.82,.05));
 kit.add(new T.MeshPhysicalMaterial({color:0x0a0c12,roughness:.08,metalness:.6,clearcoat:1}),new T.SphereGeometry(.139,24,10,Math.PI*.18,Math.PI*.64,Math.PI*.38,Math.PI*.2).scale(1,1.02,1.16).translate(0,.82,.05));
 kit.box(matte,0,.695,.44,.24,.1,.03,null,[-.4,0,0]);
 // Kamera kutusu: takımın ikinci aracında sarı.
 kit.box(plain(second?0xdcf02a:0x111214,.45),0,1.085,-.42,.2,.045,.1);
 kit.rod(carbon,V(0,1.02,-.42),V(0,1.08,-.42),.02);
 kit.rod(carbon,V(0,.63,1.25),V(0,.72,1.22),.006);

 // Süspansiyon kolları.
 for(const s of [-1,1]){
  for(const [z,x,inner,reach] of [[1.72,.7,.2,.3],[-1.74,.64,.13,.34]])for(const [a,b,d] of [[.5,.46,reach],[.5,.46,-reach],[.27,.23,reach],[.27,.23,-reach]])
   kit.rod(carbon,V(s*inner,a,z+d*(z>0?-1:1)*(d>0?1:.6)),V(s*x,b,z),.013,null,{flat:2.6});
  kit.rod(carbon,V(s*.2,.55,1.6),V(s*.68,.25,1.7),.011);
  kit.add(carbon,new T.CylinderGeometry(.15,.17,.1,20).rotateZ(Math.PI/2).translate(s*.66,.36,1.72));
  kit.add(carbon,new T.CylinderGeometry(.17,.19,.12,20).rotateZ(Math.PI/2).translate(s*.57,.36,-1.74));
 }
 kit.build(body);

 // Arka ışık ve ısınan diskler telemetriye göre yanar.
 const lamp=new T.MeshBasicMaterial({color:0x300406}),heat=new T.MeshBasicMaterial({color:0x0b0b0c});
 const light=new Kit();light.box(lamp,0,.3,-2.36,.075,.13,.02);
 for(const s of [-1,1])light.box(lamp,s*.487,.62,-2.425,.018,.24,.012);
 light.build(body,{cast:false});

 const wheels=[];
 const rubber=new T.MeshStandardMaterial({color:0x17181a,roughness:.86}),wall=new T.MeshStandardMaterial({map:maps.side,roughness:.8,transparent:true}),disc=new T.MeshStandardMaterial({map:maps.rim,roughness:.36,metalness:.65,transparent:true});
 for(const front of [true,false])for(const s of [-1,1]){
  const half=front?.1525:.2025,hub=new T.Group(),spin=new T.Group(),k=new Kit();
  hub.position.set(s*(front?.83:.79),.36,front?1.72:-1.74);hub.add(spin);g.add(hub);
  const profile=[[.225,-half+.012],[.25,-half],[.315,-half],[.342,-half+.012],[.356,-half+.036],[.36,-half+.07],[.36,half-.07],[.356,half-.036],[.342,half-.012],[.315,half],[.25,half],[.225,half-.012]];
  k.add(rubber,new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),56).rotateZ(-Math.PI/2));
  for(const d of [-1,1]){
   k.add(wall,new T.RingGeometry(.228,.338,56,1).rotateY(d*Math.PI/2).translate(d*(half+.0015),0,0));
   k.add(disc,new T.CircleGeometry(.232,44).rotateY(d*Math.PI/2).translate(d*(half-.022),0,0));
  }
  k.build(spin);
  if(front){
   const glow=new T.Mesh(new T.RingGeometry(.12,.17,36).rotateY(-s*Math.PI/2).translate(-s*(half-.018),0,0),heat);
   heat.side=T.DoubleSide;spin.add(glow);
  }
  wheels.push({hub,spin,front});
 }
 const shadow=new T.Mesh(new T.PlaneGeometry(2.6,6.1).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:maps.contact,transparent:true,opacity:.72,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3}));
 shadow.position.y=.022;shadow.renderOrder=2;g.add(shadow);

 const hot=new T.Color(0x0b0b0c),orange=new T.Color(5.5,1.1,.16),off=new T.Color(0x300406),red=new T.Color(3.4,.1,.12);
 const surfaces=new Set();let faded=1;
 g.traverse(m=>{if(m.isMesh)for(const x of [m.material].flat())if(x!==shadow.material)surfaces.add(x);});
 const solid=new Map([...surfaces].map(x=>[x,x.transparent]));
 return {group:g,body,
  // Araçlar üst üste binince arkadaki saydamlaşır.
  fade(alpha){
   if(Math.abs(alpha-faded)<.02)return;faded=alpha;
   for(const x of surfaces){x.transparent=alpha<1||solid.get(x);x.opacity=alpha;}
   shadow.material.opacity=.72*alpha;g.traverse(m=>{if(m.isMesh&&m!==shadow)m.castShadow=alpha>.6;});
  },
  // distance metre, steer radyan, brake 0–1, warm 0–1, lean ve dive radyan.
  pose({distance,steer,brake,warm,lean,dive}){
   for(const w of wheels){w.spin.rotation.x=distance/.36%(Math.PI*2);if(w.front)w.hub.rotation.y=steer;}
   body.rotation.set(dive,0,lean);body.position.y=-Math.abs(lean)*.25;
   lamp.color.copy(off).lerp(red,brake>.04?1:0);
   heat.color.copy(hot).lerp(orange,warm*warm);
  },
  dispose(){
   const keep=new Set(Object.values(maps));
   g.traverse(m=>{m.geometry?.dispose();if(m.material){if(m.material.map&&!keep.has(m.material.map))m.material.map.dispose();m.material.dispose();}});
  }};
}
export const releaseShared=()=>{if(shared)Object.values(shared).forEach(t=>t.dispose());shared=null;};
