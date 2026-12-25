import * as T from '../m2-species/vendor/three.module.js?v=chunks1';

// Weld only identical attribute tuples: UV/material boundaries stay split.
// This keeps the relief affordable without changing any triangle or normal.
export function indexSurface(geometry) {
  const names=Object.keys(geometry.attributes),arrays=Object.fromEntries(names.map(n=>[n,[]]));
  const vertices=new Map(),indices=[],count=geometry.index?.count??geometry.attributes.position.count;
  for(let k=0;k<count;k++) {
    const i=geometry.index?geometry.index.getX(k):k;
    const values=names.map(name=>{
      const a=geometry.attributes[name];return Array.from(a.array.subarray(i*a.itemSize,(i+1)*a.itemSize));
    });
    const key=values.flat().map(v=>Math.round(v*1e6)).join(',');
    let index=vertices.get(key);
    if(index===undefined){index=vertices.size;vertices.set(key,index);names.forEach((name,j)=>arrays[name].push(...values[j]));}
    indices.push(index);
  }
  const result=new T.BufferGeometry();
  for(const name of names)result.setAttribute(name,new T.Float32BufferAttribute(arrays[name],geometry.attributes[name].itemSize));
  result.setIndex(indices);result.computeBoundingBox();result.computeBoundingSphere();geometry.dispose();return result;
}
