import * as T from '../m2-species/vendor/three.module.js?v=chunks2';
import {grain,relief} from './surface-detail.mjs?v=20261228-fieldbook1';

const geometries=[],samples=[],verticalBounds=[],scaledCache=new WeakMap();
export function rockGeometry(variant) {
  if (geometries[variant]) return geometries[variant];
  const geo=new T.IcosahedronGeometry(1,2),p=geo.attributes.position;
  for (let i=0;i<p.count;i++) {
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),n=relief(x*2.1+variant*7,z*2.6+y*.7,variant+88);
    const r=.78+n*.36;
    const chip=variant===2?Math.min(x*r+.08*y*z,.64):x*r+.08*y*z;
    p.setXYZ(i,chip,variant===0?Math.min(y*r,.72):y*r,z*r+.07*x*y);
  }
  geo.computeVertexNormals();
  const points=new Map(),normals=new Map(),keys=[];
  for (let i=0;i<p.count;i++) {
    const key=`${p.getX(i).toFixed(5)},${p.getY(i).toFixed(5)},${p.getZ(i).toFixed(5)}`;keys.push(key);
    if (!points.has(key)) points.set(key,new T.Vector3(p.getX(i),p.getY(i),p.getZ(i)));
    if (!normals.has(key)) normals.set(key,new T.Vector3());
    normals.get(key).add(new T.Vector3().fromBufferAttribute(geo.attributes.normal,i));
  }
  // 共用既有接觸網格，僅平滑光照，保留石頭輪廓與碰撞尺寸。
  for (const n of normals.values()) n.normalize();
  const facet=new T.Vector3();
  for (let i=0;i<p.count;i++) {const n=normals.get(keys[i]);facet.fromBufferAttribute(geo.attributes.normal,i).lerp(n,.72).normalize();geo.attributes.normal.setXYZ(i,facet.x,facet.y,facet.z);}
  samples[variant]=[...points.values()];verticalBounds[variant]={bottom:Math.min(...samples[variant].map(p=>p.y)),top:Math.max(...samples[variant].map(p=>p.y))};geometries[variant]=geo;return geo;
}
export function rockScale(stone) {
  return {x:stone.size*(.87+grain(stone.id,8)*.21),y:stone.size*(.30+grain(stone.id,18)*.24),z:stone.size*(stone.shape??1)*.86};
}
export function rockSamples(stone) {
  if (scaledCache.has(stone)) return scaledCache.get(stone);
  const variant=stone.id%3;rockGeometry(variant);const s=rockScale(stone);
  const result=samples[variant].map(p=>({x:p.x*s.x,y:p.y*s.y,z:p.z*s.z}));scaledCache.set(stone,result);return result;
}
export function rockRadius(stone) {
  if (stone.collisionRadius!==undefined) return stone.collisionRadius;
  const variant=stone.id%3;rockGeometry(variant);const s=rockScale(stone);
  return Math.max(...samples[variant].map(p=>Math.hypot(p.x*s.x,p.y*s.y,p.z*s.z)));
}
export function rockBounds(stone) {
  const variant=stone.id%3;rockGeometry(variant);const s=rockScale(stone);
  return {bottom:verticalBounds[variant].bottom*s.y,top:verticalBounds[variant].top*s.y};
}
export function rockRotation(stone,normal={x:0,y:1,z:0},yaw=stone.rotation??0) {
  const up=new T.Vector3(0,1,0),n=new T.Vector3(normal.x,normal.y,normal.z).normalize();
  const q=new T.Quaternion().setFromUnitVectors(up,n);
  q.multiply(new T.Quaternion().setFromAxisAngle(up,yaw));return q;
}
export function rotatedRockSamples(stone,rotation) {
  const q=new T.Quaternion(rotation.x,rotation.y,rotation.z,rotation.w),v=new T.Vector3();
  return rockSamples(stone).map(p=>{v.set(p.x,p.y,p.z).applyQuaternion(q);return {x:v.x,y:v.y,z:v.z};});
}
