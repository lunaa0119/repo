import test from 'node:test';
import assert from 'node:assert/strict';
import {introFrame,INTRO_SAMPLE_SECONDS} from './intro-timeline.mjs';
test('行人日常、撞擊亮光、延遲塵浪、倒地與黑場按順序銜接',()=>{
  assert.equal(INTRO_SAMPLE_SECONDS,14);
  assert.equal(introFrame(0).meteor,0);assert.equal(introFrame(4).meteor,1);
  assert.ok(introFrame(2.6).meteor>0&&introFrame(2.6).meteor<1);
  const early=introFrame(3),middle=introFrame(4),late=introFrame(5);
  assert.ok(early.meteorScale<middle.meteorScale&&middle.meteorScale<late.meteorScale);
  assert.ok(early.meteorX>middle.meteorX&&middle.meteorX>late.meteorX);
  assert.ok(early.meteorY<middle.meteorY&&middle.meteorY<late.meteorY);
  assert.ok(late.meteorY-middle.meteorY>middle.meteorY-early.meteorY);
  assert.ok(introFrame(5.6).flash>.5);assert.equal(introFrame(6).dust,0);
  assert.ok(introFrame(8.5).dust>.5);assert.ok(introFrame(11).rotation<0);
  assert.equal(introFrame(14).black,1);assert.equal(introFrame(14).meteor,0);
  assert.deepEqual(introFrame(120),introFrame(14));
  assert.deepEqual(introFrame(-1),introFrame(0));assert.deepEqual(introFrame(NaN),introFrame(0));
});
test('減少動態效果時關閉行走與抬頭位移，仍可看隕石畫面',()=>{
  for(const t of [0,2.6,3.5,5.5,7,11,14]){const f=introFrame(t,true);assert.equal(f.x,0);assert.equal(f.y,0);assert.equal(f.scale,1.04);assert.equal(f.rotation,0);
    assert.equal(f.meteorX,-4);assert.equal(f.meteorY,-12);assert.equal(f.meteorScale,.72);}
  assert.equal(introFrame(14,true).black,1);
});
