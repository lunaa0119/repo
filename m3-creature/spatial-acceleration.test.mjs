import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../m2-species/vendor/three.module.js?v=chunks1';
import {accelerateStaticGeometry} from './spatial-acceleration.mjs';
import {createRuinSlab} from './ruin-form.mjs';
import {createTreeStem} from './tree-form.mjs';
const ordinary=T.Mesh.prototype.raycast;

test('BVH保留凹槽表面的射線命中高度，並在釋放幾何時清除樹',()=>{
  const g=createRuinSlab({w:6,d:1.4,h:1.2},2),mesh=new T.Mesh(g,new T.MeshBasicMaterial());
  mesh.updateMatrixWorld();accelerateStaticGeometry(g);assert.ok(g.boundsTree);
  for(let i=0;i<60;i++){
    const ray=new T.Raycaster(new T.Vector3(-2.7+i/59*5.4,2,.2),new T.Vector3(0,-1,0));ray.firstHitOnly=true;
    const slow=[];ordinary.call(mesh,ray,slow);slow.sort((a,b)=>a.distance-b.distance);
    const fast=ray.intersectObject(mesh);
    assert.equal(!!fast.length,!!slow.length);
    if(fast.length)assert.ok(Math.abs(fast[0].distance-slow[0].distance)<1e-7);
  }
  g.dispose();assert.equal(g.boundsTree,null);mesh.material.dispose();
});
test('BVH不破壞InstancedMesh的位移與旋轉，仍回傳正確instanceId',()=>{
  const g=accelerateStaticGeometry(new T.BoxGeometry(1,1,1)),mesh=new T.InstancedMesh(g,new T.MeshBasicMaterial(),2);
  mesh.setMatrixAt(0,new T.Matrix4().makeTranslation(-2,0,0));mesh.setMatrixAt(1,new T.Matrix4().makeTranslation(2,0,0));mesh.updateMatrixWorld();
  for(const [x,id] of [[-2,0],[2,1]]){
    const ray=new T.Raycaster(new T.Vector3(x,2,0),new T.Vector3(0,-1,0));ray.firstHitOnly=true;
    const hit=ray.intersectObject(mesh)[0];assert.equal(hit.instanceId,id);assert.ok(Math.abs(hit.distance-1.5)<1e-8);
  }
  g.dispose();mesh.material.dispose();
});

test('近景細分保留同一樹形與樹幹／細枝材質分組，BVH仍能命中主幹',()=>{
  const low=createTreeStem(0),near=createTreeStem(0,{near:true});
  assert.ok(near.attributes.position.count>low.attributes.position.count*2);
  const materials=[new T.MeshBasicMaterial(),new T.MeshBasicMaterial()],hits=[];
  for(const geometry of [low,near]){
    assert.equal(geometry.groups.length,2);assert.equal(geometry.groups[0].materialIndex,0);
    assert.equal(geometry.groups[1].materialIndex,1);
    const mesh=new T.Mesh(accelerateStaticGeometry(geometry),materials);mesh.updateMatrixWorld();
    const ray=new T.Raycaster(new T.Vector3(5,-4,0),new T.Vector3(-1,0,0));ray.firstHitOnly=true;
    const hit=ray.intersectObject(mesh)[0];assert.ok(hit);assert.equal(hit.face.materialIndex,0);hits.push(hit.distance);
  }
  assert.ok(Math.abs(hits[0]-hits[1])<.06);low.dispose();near.dispose();materials.forEach(m=>m.dispose());
});
