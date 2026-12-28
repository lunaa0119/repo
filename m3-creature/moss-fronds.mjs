import * as T from '../m2-species/vendor/three.module.js?v=chunks2';
// Millimetre-scale cushions, drawn only near the observer. No billboard planes.
export function mossTuftGeometry(){
 const positions=[],indices=[];
 function leaf(base,tip,width,turn){
  const direction=tip.clone().sub(base),side=new T.Vector3(Math.cos(turn),.12,Math.sin(turn)).normalize().multiplyScalar(width);
  const center=base.clone().lerp(tip,.5);center.y+=width*.3;const at=positions.length/3;
  for(const v of [base,center.clone().add(side),tip,center.clone().sub(side)])positions.push(v.x,v.y,v.z);
  indices.push(at,at+1,at+2,at,at+2,at+3);
 }
 for(let stem=0;stem<5;stem++){
  const angle=stem*2.399,r=stem===0?0:.16,x=Math.cos(angle)*r,z=Math.sin(angle)*r,h=.65+(stem%3)*.16;
  const stemPoint=t=>new T.Vector3(x+Math.sin(angle)*t*t*.18,h*t,z+Math.cos(angle)*t*t*.18);
  for(let j=0;j<5;j++)for(const turn of [angle,angle+Math.PI/2])leaf(stemPoint(j/5),stemPoint((j+1)/5),.008,turn);
  for(let j=0;j<4;j++){
   const t=.18+j*.19,root=stemPoint(t);
   for(const side of [-1,1]){
    const a=angle+side*1.1,tip=root.clone().add(new T.Vector3(Math.cos(a)*(.24-t*.11),.18,Math.sin(a)*(.24-t*.11)));
    leaf(root,tip,.045*(1-t*.4),a+Math.PI/2);
   }
  }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(indices);g.computeVertexNormals();g.computeBoundingBox();return g;
}
