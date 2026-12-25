import test from 'node:test';
import assert from 'node:assert/strict';
import { macroFraming, zoomCamera, moistureDirection } from './visual-style.mjs';
import { createRuinSlab } from './ruin-form.mjs';

test('鏡頭隨縮小個體靠近且保持離地，滾輪有上下界', () => {
  const small = macroFraming(.04), normal = macroFraming(1);
  assert.ok(small.distance < normal.distance); assert.ok(small.height >= .24);
  assert.ok(macroFraming(1,1,.28,.5).distance>normal.distance);
  for (const scale of [.04,.12,.86,1]) for (const pitch of [-10,0,10]) {
    const p = macroFraming(scale, zoomCamera(1, -9999), pitch);
    assert.ok(Object.values(p).every(Number.isFinite)); assert.ok(p.height > p.targetHeight);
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
});
