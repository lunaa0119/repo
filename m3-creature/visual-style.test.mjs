import test from 'node:test';
import assert from 'node:assert/strict';
import { macroFraming, zoomCamera, moistureDirection } from './visual-style.mjs';
import { createRuinSlab,createRuinPost } from './ruin-form.mjs';
import * as T from '../m2-species/vendor/three.module.js?v=chunks1';

test('鏡頭隨縮小個體靠近且保持離地，滾輪有上下界', () => {
  const small = macroFraming(.04), normal = macroFraming(1);
  assert.ok(small.distance < normal.distance); assert.ok(small.height >= .24);
  assert.ok(macroFraming(1,1,.28,.5).distance>normal.distance);
  for (const scale of [.04,.12,.86,1]) for (const pitch of [-10,0,10]) {
    const p = macroFraming(scale, zoomCamera(1, -9999), pitch);
    assert.ok(Object.values(p).every(Number.isFinite));assert.ok(p.height>=.24);
    if(pitch>=0)assert.ok(p.height>p.targetHeight);else assert.ok(p.targetHeight>p.height);
  }
  let zoom = 1; for (let i = 0; i < 100; i++) zoom = zoomCamera(zoom, 1000);
  assert.equal(zoom, 1.8); for (let i = 0; i < 100; i++) zoom = zoomCamera(zoom, -1000);
  assert.equal(zoom, .65);
});
test('濕氣沒有方向差異時不編造目標，重心方向與畫面一致', () => {
  assert.equal(moistureDirection({ contrast: 0, ambient: .2, bins: [] }), '濕氣方向尚不明顯');
  assert.equal(moistureDirection({ contrast: 0, ambient: .9, bins: [] }), '四周濕潤');
  for (const [angle, label] of [[0,'前方'],[Math.PI/2,'右側'],[-Math.PI/2,'左側']]) {
    assert.equal(moistureDirection({ contrast: .3, bins: [{angle,strength:1}] }), `${label}較濕潤`);
  }
});
test('殘骸破損外形可重現且不超出原通行範圍，法線UV有限', () => {
  for (const [w,d,h] of [[.8,2.8,.9],[8,2.5,1.8],[6.3,3.8,.5]]) {
    const a = createRuinSlab({w,d,h}, 3), b = createRuinSlab({w,d,h}, 3);
    for (const name of ['position','normal','uv']) assert.ok(a.attributes[name].array.every(Number.isFinite));
    assert.deepEqual(a.attributes.position.array, b.attributes.position.array);
    const p = a.attributes.position;
    for (let i=0;i<p.count;i++) { assert.ok(Math.abs(p.getX(i))<=w/2+1e-6); assert.ok(Math.abs(p.getZ(i))<=d/2+1e-6);
      assert.ok(p.getY(i)>=0 && p.getY(i)<=h+1e-6); }
    a.dispose(); b.dispose();
  }
  const post=createRuinPost({w:.6,d:.6,h:1.3},4),p=post.attributes.position;
  assert.ok(p.array.every(Number.isFinite));assert.ok(post.attributes.normal.array.every(Number.isFinite));
  for(let i=0;i<p.count;i++) {assert.ok(Math.abs(p.getX(i))<=.300001&&Math.abs(p.getZ(i))<=.300001);assert.ok(Math.abs(p.getY(i))<=.650001);}
  post.dispose();
});
test('水泥微表面有實際網格凹凸，射線高度與未細分表面不同',()=>{
  const shape={w:2,d:1.2,h:1},coarse=createRuinSlab(shape,5,{detail:false}),fine=createRuinSlab(shape,5);
  const a=new T.Mesh(coarse),b=new T.Mesh(fine),ray=new T.Raycaster(),depths=[];
  a.updateMatrixWorld();b.updateMatrixWorld();
  try {
    assert.ok(fine.attributes.position.count>coarse.attributes.position.count*3);
    for(const x of [-.4,-.2,0,.2,.4]) for(const z of [-.15,.15]) {
      ray.set(new T.Vector3(x,2,z),new T.Vector3(0,-1,0));
      const upper=ray.intersectObject(a)[0],lower=ray.intersectObject(b)[0];assert.ok(upper&&lower);
      depths.push(upper.point.y-lower.point.y);
    }
    assert.ok(depths.every(d=>d>.001));assert.ok(Math.max(...depths)-Math.min(...depths)>.002);
  } finally {coarse.dispose();fine.dispose();a.material.dispose();b.material.dispose();}
});
