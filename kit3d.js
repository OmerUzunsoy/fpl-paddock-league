// 3D hayalet turun ortak araçları: tuval dokuları ve malzemeye göre birleştirilen geometri.
import * as T from './vendor/three-160.js';

export const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
export const up=V(0,1,0);
export const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
export const ease=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
export const seeded=seed=>()=>((seed=seed*16807%2147483647)/2147483647);

export function canvasTexture(w,h,draw,{repeat=true,data=false,smooth=16}={}){
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
 draw(canvas.getContext('2d'),w,h);
 const map=new T.CanvasTexture(canvas);
 if(!data)map.colorSpace=T.SRGBColorSpace;
 if(repeat)map.wrapS=map.wrapT=T.RepeatWrapping;
 map.anisotropy=smooth;
 return map;
}

// Aynı malzemeli parçaları tek çizimde toplar.
export class Kit{
 sets=new Map();
 add(material,geometry,matrix){
  const g=geometry.index?geometry.toNonIndexed():geometry.clone();
  if(matrix)g.applyMatrix4(matrix);
  if(!this.sets.has(material))this.sets.set(material,[]);
  this.sets.get(material).push(g);
  geometry.dispose();
  return this;
 }
 box(material,x,y,z,w,h,l,matrix,turn=[0,0,0]){
  const m=new T.Matrix4().makeRotationFromEuler(new T.Euler(...turn)).setPosition(x,y,z);
  return this.add(material,new T.BoxGeometry(w,h,l),matrix?m.premultiply(matrix):m);
 }
 // İki nokta arasında silindir; flat ile kanat profiline yassılaşır.
 rod(material,a,b,r,matrix,{flat=1,sides=10}={}){
  const line=b.clone().sub(a),m=new T.Matrix4().compose(a.clone().lerp(b,.5),new T.Quaternion().setFromUnitVectors(up,line.clone().normalize()),V(1,1,1));
  const g=new T.CylinderGeometry(r,r,line.length(),sides);
  if(flat!==1)g.scale(1,1,flat);
  return this.add(material,g,matrix?m.premultiply(matrix):m);
 }
 build(parent,{cast=true,receive=false}={}){
  const meshes=[];
  for(const [material,list] of this.sets){
   const count=list.reduce((n,g)=>n+g.attributes.position.count,0);
   const geometry=new T.BufferGeometry();
   for(const [name,size] of [['position',3],['normal',3],['uv',2]]){
    const data=new Float32Array(count*size);let at=0;
    for(const g of list){
     if(g.attributes[name])data.set(g.attributes[name].array,at);
     at+=g.attributes.position.count*size;
    }
    geometry.setAttribute(name,new T.BufferAttribute(data,size));
   }
   list.forEach(g=>g.dispose());
   const mesh=new T.Mesh(geometry,material);
   mesh.castShadow=cast;mesh.receiveShadow=receive;
   parent.add(mesh);meshes.push(mesh);
  }
  this.sets.clear();
  return meshes;
 }
}
