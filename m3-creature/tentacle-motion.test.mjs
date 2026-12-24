import test from 'node:test';
import assert from 'node:assert/strict';
import {tentaclePaths,quadraticPoint} from './tentacle-motion.mjs';

function world() {
  const a={id:0,x:0,z:0,angle:.5,scale:1,phase:'active',speed:0};
  return {time:1,agents:[a],stones:[],liquidBody:true};
}
const contact=(_world,s)=>({x:s.x,y:.05,z:s.z});
test('平時及背石時收起觸手，取石伸出、收手後消失；暫停保持姿勢',()=>{
  const w=world();assert.equal(tentaclePaths(w,contact).length,0);
  const stone={id:0,x:1,z:0,size:.08,grab:{ownerId:0,age:1,duration:2.3,side:.3,contactFraction:.28}};
  w.stones=[stone];const paths=tentaclePaths(w,contact);
  assert.equal(paths.length,1);assert.deepEqual(tentaclePaths(w,contact),paths);
  assert.ok(paths.every(p=>[0,.5,1].every(t=>Object.values(quadraticPoint(p,t)).every(Number.isFinite))));
  stone.grab=null;stone.carrier={ownerId:0};assert.equal(tentaclePaths(w,contact).length,0);
  stone.retract={ownerId:0,age:0,duration:.4,side:.3};assert.equal(tentaclePaths(w,contact).length,1);
  stone.retract.age=.4;assert.equal(tentaclePaths(w,contact).length,0);
  w.agents[0].phase='dormant';assert.equal(tentaclePaths(w,contact).length,0);
});
test('大石三條、小石一條，粗度為原取石觸手的1.25倍',()=>{
  const w=world(),stone={id:0,x:1,z:0,size:.25,grab:{ownerId:0,age:2,duration:5,side:.3,contactFraction:.28}};
  w.stones=[stone];assert.equal(tentaclePaths(w,contact).filter(p=>p.task).length,3);
  stone.size=.08;assert.equal(tentaclePaths(w,contact).filter(p=>p.task).length,1);
  assert.equal(tentaclePaths(w,contact).filter(p=>!p.task).length,0);
  assert.ok(tentaclePaths(w,contact).every(p=>Math.abs(p.radius-.012*1.25)<1e-9));
});
