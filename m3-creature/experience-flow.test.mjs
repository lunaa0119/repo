import test from 'node:test';
import assert from 'node:assert/strict';
import {experienceFrame,WORLD_ENTRY} from './experience-flow.mjs';
test('完整旅程先播開場，再顯示五千萬年後，最後接感知試走',()=>{
  assert.equal(experienceFrame(14,true).complete,false);assert.equal(experienceFrame(14,true).timeCard,0);
  assert.equal(experienceFrame(16,true).timeCard,1);assert.equal(experienceFrame(18,true).complete,true);
  const next=new URL(WORLD_ENTRY,'https://example.test/m3-creature/intro-preview.html');
  assert.equal(next.pathname,'/m3-creature/exploration.html');assert.equal(next.searchParams.get('mode'),'practice');
  assert.equal(next.searchParams.get('from'),'intro');assert.equal(next.searchParams.has('journey'),false);
});
test('單獨檢視影片保留十四秒，不顯示過場卡；超出進度仍有限',()=>{
  const f=experienceFrame(999,false);assert.equal(f.duration,14);assert.equal(f.time,14);assert.equal(f.timeCard,0);
  assert.equal(experienceFrame(NaN,true).time,0);
});
