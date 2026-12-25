import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../m2-species/vendor/three.module.js?v=chunks1';
import {ribbedRebar,createRebarCage,exposureProfile,exposureMask} from './rebar-form.mjs';
import {createRuinSlab} from './ruin-form.mjs';

test('竹節鋼筋有真正凸肋，半徑不退化成光滑管線',()=>{
  const radius=.014,g=ribbedRebar([new T.Vector3(0,0,0),new T.Vector3(1,0,0)],radius);
  const p=g.attributes.position,distances=[];
  for(let i=0;i<p.count;i++) distances.push(Math.hypot(p.getY(i),p.getZ(i)));
  assert.ok(Math.min(...distances)>radius*.9);assert.ok(Math.max(...distances)>radius*1.25);
  assert.ok(Math.max(...distances)<radius*1.5);
  for(const k of ['position','normal','uv'])assert.ok(g.attributes[k].array.every(Number.isFinite));g.dispose();
});
test('網格鋼筋與綁線在混凝土剝落範圍內，直立和水平碎片均能生成',()=>{
  for(const p of [{w:6,d:1.4,h:1.2},{w:6.3,d:3.8,h:.6,bottom:1.3},{w:.8,d:2.8,h:.9}]){
    const cage=createRebarCage(p,3),q=exposureProfile(p,3),v=cage.attributes.position;
    assert.ok(cage.userData.bars>=3);assert.ok(cage.userData.ties>0);
    for(const name of ['position','normal','uv'])assert.ok(cage.attributes[name].array.every(Number.isFinite));
    assert.ok(exposureMask(q,q.cx,q.cy)>.9);
    for(let i=0;i<v.count;i++)assert.ok(v.getY(i)>=-.01&&v.getY(i)<=p.h+.01);
    cage.dispose();
  }
});
test('剝落處是幾何凹槽，鋼筋不只是貼在完整水泥表面的紋理',()=>{
  const p={w:6,d:1.4,h:1.2},g=createRuinSlab(p,3),q=exposureProfile(p,3);
  const mesh=new T.Mesh(g,new T.MeshBasicMaterial()),ray=new T.Raycaster();mesh.updateMatrixWorld();
  ray.set(new T.Vector3(q.cx,q.cy,3),new T.Vector3(0,0,-1));const center=ray.intersectObject(mesh)[0];
  assert.ok(center);assert.ok(center.point.z<q.face-q.depth*.7);
  ray.set(new T.Vector3(q.cx+q.rx*1.5,q.cy,3),new T.Vector3(0,0,-1));const edge=ray.intersectObject(mesh)[0];
  assert.ok(edge);assert.ok(edge.point.z-center.point.z>.05);g.dispose();mesh.material.dispose();
});
