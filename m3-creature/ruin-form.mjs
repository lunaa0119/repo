import * as T from '../m2-species/vendor/three.module.js?v=chunks2';
import { grain, noise, relief } from './surface-detail.mjs?v=20261228-fieldbook1';
import {carveRebarExposure} from './rebar-form.mjs?v=20261228-fieldbook1';
import {indexSurface} from './surface-mesh.mjs?v=20261228-fieldbook1';
import {fractureDistance,concreteRelief} from './concrete-surface.mjs?v=20261228-fieldbook1';

const key=(x,y,z)=>`${x.toFixed(5)},${y.toFixed(5)},${z.toFixed(5)}`;
function smoothNormals(geometry) {
  geometry.computeVertexNormals();
  const p=geometry.attributes.position,n=geometry.attributes.normal,sums=new Map(),references=Array(p.count),face=new T.Vector3();
  for(let i=0;i<p.count;i++) {
    const k=key(p.getX(i),p.getY(i),p.getZ(i)),groups=sums.get(k)??[];
    face.fromBufferAttribute(n,i);let group=groups.find(g=>g.reference.dot(face)>.6);
    if(!group){group={reference:face.clone(),sum:new T.Vector3()};groups.push(group);}
    group.sum.add(face);references[i]=group;sums.set(k,groups);
  }
  for(const groups of sums.values())for(const g of groups)g.sum.normalize();
  for(let i=0;i<p.count;i++) {const s=references[i].sum;n.setXYZ(i,s.x,s.y,s.z);}
}
function roughSurface(coarse,bounds,seed) {
  if(coarse.index) {const indexed=coarse;coarse=coarse.toNonIndexed();indexed.dispose();}
  smoothNormals(coarse);
  const p=coarse.attributes.position,n=coarse.attributes.normal,uv=coarse.attributes.uv;
  const vertex=i=>[p.getX(i),p.getY(i),p.getZ(i),n.getX(i),n.getY(i),n.getZ(i),uv.getX(i),uv.getY(i)];
  const stack=[],position=[],texcoords=[];
  for(let i=0;i<p.count;i+=3) stack.push([vertex(i),vertex(i+1),vertex(i+2)]);
  const distance=(a,b)=>(a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2;
  const midpoint=(a,b)=>a.map((v,i)=>(v+b[i])*.5);
  while(stack.length) {
    const [a,b,c]=stack.pop(),ab=distance(a,b),bc=distance(b,c),ca=distance(c,a);
    const mx=(a[0]+b[0]+c[0])/3,mz=(a[2]+b[2]+c[2])/3;
    const nearCrack=(a[4]+b[4]+c[4])>1.8&&fractureDistance(mx,mz,bounds,seed)<.14;
    if(Math.max(ab,bc,ca)>(nearCrack?.028:.115)**2) {
      if(ab>=bc&&ab>=ca) {const m=midpoint(a,b);stack.push([a,m,c],[m,b,c]);}
      else if(bc>=ca) {const m=midpoint(b,c);stack.push([a,b,m],[a,m,c]);}
      else {const m=midpoint(c,a);stack.push([a,b,m],[m,b,c]);}
      continue;
    }
    for(const v of [a,b,c]) {
      const [x,y,z,nx,ny,nz,u,t]=v,length=Math.hypot(nx,ny,nz)||1;
      const {depth}=concreteRelief(x,y,z,{x:nx/length,y:ny/length,z:nz/length},bounds,seed);
      position.push(Math.max(-bounds.w/2,Math.min(bounds.w/2,x-nx/length*depth)),
        Math.max(0,Math.min(bounds.h,y-ny/length*depth)),Math.max(-bounds.d/2,Math.min(bounds.d/2,z-nz/length*depth)));
      texcoords.push(u,t);
    }
  }
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(position,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(texcoords,2));smoothNormals(geometry);geometry.computeBoundingBox();
  coarse.dispose();return geometry;
}

export function createRuinPost(p,seed=0) {
  const coarse=new T.CylinderGeometry(p.w*.4,p.w*.46,p.h,24,4).translate(0,p.h/2,0);
  return indexSurface(roughSurface(coarse,p,seed)).translate(0,-p.h/2,0);
}

// 外形保持在原通行邊界內；破口、侵蝕和骨材只改變展示網格。
export function createRuinSlab(p, seed = 0,{detail=true}={}) {
  const shape = new T.Shape(), points = 22;
  for (let i = 0; i < points; i++) {
    const a = i / points * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    const edge = .95 + grain(seed, i, 421) * .05;
    const bite = i === (seed * 3 + 2) % points ? .64 : i === (seed * 3 + 3) % points ? .82 : 1;
    const x = c / Math.max(Math.abs(c), Math.abs(s)) * p.w * .49 * edge * bite;
    const y = s / Math.max(Math.abs(c), Math.abs(s)) * p.d * .49 * edge * bite;
    if (i) shape.lineTo(x, y); else shape.moveTo(x, y);
  }
  shape.closePath();
  const geometry = new T.ExtrudeGeometry(shape, { depth: p.h, steps: 4, bevelEnabled: true,
    bevelSize: Math.min(.018, p.d * .012), bevelThickness: .012, bevelSegments: 2 });
  geometry.rotateX(-Math.PI / 2);
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
    const erosion = relief(x * 3.8 + seed * 8, z * 4.2 + y * 2.5, seed + 412);
    const breakage=relief(x/p.w*4+seed*3,z/p.d*3,seed+617);
    const top = Math.max(0, Math.min(1, y / p.h));
    const edge=Math.max(Math.abs(x)/(p.w*.5),Math.abs(z)/(p.d*.5));
    const damaged=Math.max(0,Math.min(1,(edge-.72)/.24));
    position.setXYZ(i, Math.max(-p.w / 2, Math.min(p.w / 2, x)),
      Math.max(0, Math.min(p.h, y - top * (.006 + erosion*.012 + breakage*p.h*.25*damaged))),
      Math.max(-p.d / 2, Math.min(p.d / 2, z)));
  }
  geometry.computeVertexNormals(); geometry.computeBoundingBox();
  const result=detail?roughSurface(geometry,p,seed):geometry;
  carveRebarExposure(result,p,seed);smoothNormals(result);return indexSurface(result);
}
