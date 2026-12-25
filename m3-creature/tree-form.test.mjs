import test from 'node:test';
import assert from 'node:assert/strict';
import {createTreeStem,createTreeRoot,crownSites,canopySpray,CANOPY_LEAF_COUNT} from './tree-form.mjs';
import * as T from '../m2-species/vendor/three.module.js?v=chunks1';

test('分叉樹形有完整且有限的頂點、法線與UV，近地輪廓留在既有碰撞半徑內',()=>{
  for (let seed=0;seed<6;seed++) {
    const g=createTreeStem(seed),p=g.attributes.position;
    assert.equal(g.attributes.normal.count,p.count);assert.equal(g.attributes.uv.count,p.count);
    for (const name of ['position','normal','uv']) assert.ok(g.attributes[name].array.every(Number.isFinite));
    for (let i=0;i<p.count;i++) if (p.getY(i)<-6) assert.ok(Math.hypot(p.getX(i),p.getZ(i))<1.6);
    assert.ok(g.boundingBox.min.y<=-6.49 && g.boundingBox.max.y>=6.49);
    assert.equal(crownSites(seed).length,6); g.dispose();
  }
});

test('固定樹形可重複產生，三個變體有不同的傾斜與分叉',()=>{
  const a=createTreeStem(0),b=createTreeStem(0),c=createTreeStem(1);
  assert.ok(a.attributes.position.array.every((v,i)=>v===b.attributes.position.array[i]));
  assert.notDeepEqual(Array.from(a.attributes.position.array.slice(0,90)),Array.from(c.attributes.position.array.slice(0,90)));
  a.dispose();b.dispose();c.dispose();
});

test('根部末端逐漸收細並埋入地面，不以等粗管線懸在土上',()=>{
  const g=createTreeRoot(),p=g.attributes.position;
  assert.ok(p.array.every(Number.isFinite));
  for (let i=p.count-11;i<p.count;i++) assert.ok(p.getY(i)<0);
  const span=indices=>Math.max(...indices.map(i=>p.getZ(i)))-Math.min(...indices.map(i=>p.getZ(i)));
  assert.ok(span(Array.from({length:11},(_,i)=>p.count-11+i))<span(Array.from({length:11},(_,i)=>i))*.15);
  g.dispose();
});

test('葉片起點實際位於細枝曲線，六種樹形均無漂浮葉叢',()=>{
  for(let seed=0;seed<6;seed++)for(let cluster=0;cluster<6;cluster++){
    const spray=canopySpray(seed,cluster);assert.equal(spray.leaves.length,CANOPY_LEAF_COUNT);
    for(const leaf of spray.leaves){
      const curve=new T.CatmullRomCurve3(spray.shoots[leaf.arm]);
      assert.ok(curve.getPointAt(leaf.t).distanceTo(leaf.point)<1e-9);
      assert.ok(leaf.size>0&&leaf.size<.85);assert.ok([leaf.yaw,leaf.pitch,leaf.roll].every(Number.isFinite));
    }
  }
});
