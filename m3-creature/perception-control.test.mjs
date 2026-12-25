import test from 'node:test';
import assert from 'node:assert/strict';
import {steeringInput,relativeSignal,humiditySignals,directionLabel} from './perception-control.mjs';
import {ExplorationSession} from './exploration-world.mjs';
import {totalWater} from './ecosystem.mjs';

test('A/D只轉身，W/S沿朝向前後；後退不反轉身體朝向',()=>{
  const s=new ExplorationSession(415,{practice:true}),a=s.world.agent,origin={x:a.x,z:a.z};
  let control=steeringInput({right:true},0,1/30);s.step(1/30,control.input);
  assert.equal(a.x,origin.x);assert.equal(a.z,origin.z);assert.equal(a.angle,control.yaw);
  control=steeringInput({back:true},control.yaw,1/30);s.step(1/30,control.input);
  assert.equal(a.angle,control.yaw);assert.ok(a.x<origin.x);
});
test('濕度方向與震動方位隨轉身一致旋轉，上方固定是前方',()=>{
  const session={world:{agent:{x:0,z:0}},humidityAt(_w,x){return Math.max(0,Math.min(1,(x+5)/10));}};
  const peak=yaw=>humiditySignals(session,yaw).bins.reduce((a,b)=>a.value>b.value?a:b);
  assert.ok(Math.cos(peak(0).angle)>.99);assert.ok(Math.sin(peak(Math.PI/2).angle)<-.99);
  const signal=relativeSignal({x:4,z:0},session.world.agent,Math.PI/2);
  assert.ok(signal.pan<-.99);assert.equal(directionLabel(signal.angle),'左側');
});
test('小測試區有一處水與一段障礙，接觸回饋和吸水只由真實事件產生',()=>{
  const s=new ExplorationSession(415,{practice:true}),w=s.world,a=w.agent,total=totalWater(w);
  assert.equal(s.pools.length,1);assert.equal(s.obstacles.length,1);assert.equal(s.touch,null);
  for(let i=0;i<180;i++) s.step(1/30,{x:1,z:0,heading:0});
  assert.ok(s.touch);assert.equal(directionLabel(relativeSignal(s.touch,a,0).angle),'前方');
  const x=a.x;for(let i=0;i<30;i++) s.step(1/30,{x:1,z:0,heading:0});
  // 液態本體接觸牆面後仍會逐漸收短；可向前貼近，但不能穿越牆。
  assert.ok(a.x>=x&&a.x<-.8);assert.ok(a.deformation.length<1);
  s.step(1/30,{x:Math.SQRT1_2,z:Math.SQRT1_2,heading:Math.PI/4});
  assert.ok(relativeSignal(s.touch,a,Math.PI/4).angle<-.6);
  // 沿障礙左側繞過，水源能從地面到達。
  for(let i=0;i<180;i++) s.step(1/30,{x:0,z:-1,heading:-Math.PI/2});
  const before=a.water;
  for(let i=0;i<180;i++) s.step(1/30,{x:1,z:0,heading:0});
  assert.ok(a.water>before);assert.ok(w.time-s.lastDrinkAt<.1);
  assert.ok(Math.abs(totalWater(w)-total)<1e-6);
});
test('練習場僅從固定落石來源發出震動，暫停不新增事件',()=>{
  const s=new ExplorationSession(415,{practice:true});for(let i=0;i<45;i++) s.step(.05);
  const fall=s.pulses.find(p=>p.kind==='fall');assert.ok(fall);
  assert.equal(fall.x,s.vibrationSource.x);assert.equal(fall.z,s.vibrationSource.z);
  const before=JSON.stringify(s.pulses);s.step(0);assert.equal(JSON.stringify(s.pulses),before);
});
