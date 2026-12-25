import test from 'node:test';
import assert from 'node:assert/strict';
import {ExplorationSession} from './exploration-world.mjs';
import {totalWater,stonePosition} from './ecosystem.mjs';
import {rockRadius} from './stone-shape.mjs';
import {slotFits} from './shell-layout.mjs';
import {tentaclePaths} from './tentacle-motion.mjs';
import {MAX_STONE_ACTIONS} from './stone-weight.mjs';
import {ContactPhysics,initContactPhysics} from './contact-physics.mjs';

await initContactPhysics();

function fixture() {
  const s=new ExplorationSession(415,{practice:true}),w=s.world,a=w.agent;
  w.stones=w.stones.slice(0,4);
  w.stones.forEach((p,i)=>Object.assign(p,{x:a.x+.7,z:a.z+(i-1.5)*.23,size:.07,shape:1,
    collisionRadius:undefined,restPose:null,carrier:null,grab:null,drop:null,retract:null}));
  return s;
}
const active=w=>w.stones.filter(s=>s.grab||s.drop).length;
test('最多三顆同時取石，接觸前不動，以兩版中間速度約1.8秒完成小石抓取',()=>{
  const s=fixture(),w=s.world,total=totalWater(w),before=w.stones.map(p=>({x:p.x,z:p.z}));
  s.step(1/30);assert.equal(w.stones.filter(p=>p.grab).length,MAX_STONE_ACTIONS);
  for(let i=0;i<4;i++) s.step(1/30);
  w.stones.slice(0,3).forEach((p,i)=>{const {x,z}=stonePosition(w,p);assert.deepEqual({x,z},before[i]);});
  const paths=tentaclePaths(w,(_w,s)=>({x:s.x,y:.1,z:s.z}));
  assert.equal(paths.length,3);assert.equal(new Set(paths.map(p=>JSON.stringify(p.start))).size,3);
  for(let i=0;i<50;i++) {s.step(1/30);assert.ok(active(w)<=MAX_STONE_ACTIONS);if(i===32) assert.equal(w.picked,0);}
  assert.ok(w.picked>=3);assert.ok(Math.abs(totalWater(w)-total)<1e-6);
  for(const p of w.stones.filter(p=>p.carrier)) assert.ok(slotFits(w,w.agent,p,p.carrier.anchor));
});
test('三顆能同時放下，落點彼此保留間距，落地釋放且不遺失石頭或水量',()=>{
  const s=fixture(),w=s.world,a=w.agent,total=totalWater(w);w.stones=w.stones.slice(0,3);
  const anchors=[{front:-.2,side:0},{front:.12,side:-.16},{front:.12,side:.16}];
  w.stones.forEach((p,i)=>p.carrier={ownerId:a.id,anchor:anchors[i],progress:1,side:anchors[i].side});
  s.step(1/30);assert.equal(w.stones.filter(p=>p.drop).length,3);
  for(let i=0;i<3;i++) for(let j=i+1;j<3;j++) {
    const a=w.stones[i],b=w.stones[j];assert.ok(Math.hypot(a.drop.to.x-b.drop.to.x,a.drop.to.z-b.drop.to.z)>rockRadius(a)+rockRadius(b));
  }
  for(let i=0;i<50;i++) {s.step(1/30);if(i===28) assert.equal(w.released,0);}
  assert.equal(w.released,3);assert.equal(w.stones.length,3);
  assert.ok(w.stones.every(p=>!p.carrier&&!p.drop));assert.ok(Math.abs(totalWater(w)-total)<1e-6);
});
test('待放石頭優先於新抓取，同一刻可一放兩拿而不超出觸手組數',()=>{
  const s=fixture(),w=s.world,a=w.agent;
  w.stones[0].carrier={ownerId:a.id,anchor:{front:0,side:0},progress:1,side:0};
  s.step(1/30);
  assert.equal(w.stones.filter(p=>p.drop).length,1);assert.equal(w.stones.filter(p=>p.grab).length,2);
  assert.equal(active(w),MAX_STONE_ACTIONS);
});
test('三顆同步取放的完整物理過程不互相穿透，數量與水量保留',()=>{
  const s=fixture(),w=s.world,total=totalWater(w);w.stones=w.stones.slice(0,3);
  const physics=new ContactPhysics(w);
  try {
    for(let frame=0;frame<240;frame++) {
      if(frame===120) w.stones.forEach(p=>{if(p.carrier) p.carrier.progress=1;});
      s.step(1/60);physics.step(1/60);assert.ok(active(w)<=MAX_STONE_ACTIONS);
      const entries=[...physics.entries.values()];
      for(let i=0;i<entries.length;i++) for(let j=i+1;j<entries.length;j++) {
        const c=entries[i].collider.contactCollider(entries[j].collider,.003);
        if(c) assert.ok(c.distance>=-.003,`第${frame}幀石頭穿透 ${c.distance}`);
      }
    }
    assert.equal(w.released,3);assert.equal(w.stones.length,3);assert.ok(Math.abs(totalWater(w)-total)<1e-6);
  } finally {physics.dispose();}
});
