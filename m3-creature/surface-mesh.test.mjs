import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../m2-species/vendor/three.module.js?v=chunks1';
import {indexSurface} from './surface-mesh.mjs';
import {createRuinSlab} from './ruin-form.mjs';
import {projectConcreteUV} from './concrete-material.mjs';

test('表面索引保留每個三角形的UV與顏色，不跨UV接縫合併',()=>{
  const g=new T.BoxGeometry(1,1,1).toNonIndexed();
  g.setAttribute('color',new T.Float32BufferAttribute(Array.from(g.attributes.position.array,v=>v+.5),3));
  const before=Object.fromEntries(Object.entries(g.attributes).map(([name,a])=>[name,new Float32Array(a.array)]));
  const result=indexSurface(g);
  assert.ok(result.attributes.position.count<before.position.length/3);
  assert.equal(result.index.count,before.position.length/3);
  for(const [name,data]of Object.entries(before))for(let i=0;i<result.index.count;i++){
    const a=result.attributes[name],at=result.index.getX(i)*a.itemSize;
    for(let j=0;j<a.itemSize;j++)assert.ok(Math.abs(a.array[at+j]-data[i*a.itemSize+j])<1e-6);
  }
  result.dispose();
});
test('混凝土投影保留實際凹槽與三角形並新增底部潮濕色差',()=>{
  const p={w:2,d:1.2,h:1},original=createRuinSlab(p,4),count=original.index.count;
  const before=new T.Box3().copy(original.boundingBox),g=projectConcreteUV(original);
  assert.equal(g.index.count,count);assert.ok(g.boundingBox.min.distanceTo(before.min)<1e-6);
  assert.ok(g.boundingBox.max.distanceTo(before.max)<1e-6);
  for(const name of ['position','normal','uv','color'])assert.ok(g.attributes[name].array.every(Number.isFinite));
  const c=g.attributes.color.array;assert.ok(Math.max(...c)-Math.min(...c)>.05);g.dispose();
});
