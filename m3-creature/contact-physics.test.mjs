import test from 'node:test';
import assert from 'node:assert/strict';
import {ContactPhysics,initContactPhysics} from './contact-physics.mjs';
import {membraneHeight} from './specimen-contact.mjs?v=20261224-release1';
import {rotatedRockSamples} from './stone-shape.mjs?v=20261224-release1';
import {groundHeight} from './surface-detail.mjs?v=20261224-release1';
import RAPIER from './vendor/rapier-0.21.0/rapier.mjs';

await initContactPhysics();
function fixture(active=false) {
  const a={id:0,x:active?0:2.7,z:active?0:2.7,angle:0,scale:1,phase:active?'active':'dormant',speed:0,water:170};
  const make=id=>({id,x:0,z:0,size:.18,shape:1,rotation:0,water:0,carrier:null,grab:null,drop:null});
  return {time:0,stableShell:true,liquidBody:true,agent:a,agents:[a],stones:[make(0),make(1)],habitat:{bounds:{x:4,z:4},obstacles:[],trees:[]}};
}
function run(p,w,n=120) {for(let i=0;i<n;i++){w.time+=1/60;p.step(1/60);}}

test('真實重力使石頭落地，石頭互撞後不穿透，離開物理系統不改變水量或數量',()=>{
  const w=fixture();
  w.stones.forEach((s,i)=>{s.restPose={x:0,y:.7+i*.2,z:0,rotation:{x:0,y:0,z:0,w:1}};});
  const p=new ContactPhysics(w);
  try {
    run(p,w,180);
    const a=p.entries.get(0),b=p.entries.get(1),contact=a.collider.contactCollider(b.collider,.03);
    assert.ok(w.physicalPoses.get(0).y<.2);
    if(contact) assert.ok(contact.distance>=-.004,`穿透 ${contact.distance}`);
    const separation=a.collider.contactCollider(b.collider,3);
    assert.ok(separation && separation.distance>=-.004);
    assert.ok(w.physicalPoses.get(1).y>groundHeight(0,0));
    assert.equal(w.stones.length,2);assert.equal(w.agent.water,170);
  } finally {p.dispose();}
});

test('液態身體滑過大石底時不推動大石，膜面在石頭處攤薄',()=>{
  const w=fixture(true);w.agent.x=-1;w.agent.speed=.5;w.stones=w.stones.slice(0,1);
  const control=fixture(true);control.agent.x=-1;control.stones=control.stones.slice(0,1);
  w.stones[0].size=control.stones[0].size=.26;
  const p=new ContactPhysics(w),baseline=new ContactPhysics(control);
  try {
    for(let i=0;i<240;i++) {if(i<120) w.agent.x+=1/120;w.time+=1/60;control.time=w.time;p.step(1/60);baseline.step(1/60);}
    const pose=w.physicalPoses.get(0),other=control.physicalPoses.get(0);
    assert.ok(Math.hypot(pose.x-other.x,pose.z-other.z)<1e-5);
    assert.ok(membraneHeight(w,w.agent,pose.x,pose.z,groundHeight)<groundHeight(pose.x,pose.z)+.005);
    assert.ok(membraneHeight(w,w.agent,.5,.1,groundHeight)>groundHeight(.5,.1)+.04);
  } finally {p.dispose();baseline.dispose();}
});

test('液態身體的水平推力可移動中小石，大石同時保持固定',()=>{
  const w=fixture(true);w.agent.x=-1.1;
  w.stones=[{...w.stones[0],id:0,x:0,z:-.25,size:.08},
    {...w.stones[0],id:1,x:.25,z:.16,size:.15},
    {...w.stones[0],id:2,x:.65,z:0,size:.26}];
  const p=new ContactPhysics(w);
  try {
    run(p,w,60);const before=w.stones.map(s=>({...w.physicalPoses.get(s.id)}));
    for(let i=0;i<180;i++){w.agent.x+=.5/60;w.time+=1/60;p.step(1/60);}
    const delta=w.stones.map((s,i)=>Math.hypot(s.x-before[i].x,s.z-before[i].z));
    assert.ok(delta[0]>.025,`小石位移 ${delta[0]}`);assert.ok(delta[1]>.015,`中石位移 ${delta[1]}`);
    assert.ok(delta[2]<1e-5,`大石位移 ${delta[2]}`);assert.equal(w.agent.water,170);
    for(const e of p.entries.values())assert.ok(Math.abs(e.body.linvel().y)<.2);
  }finally{p.dispose();}
});

test('小石可被撞動，落地大石保持固定且不會被強烈撞擊拋飛',()=>{
  const w=fixture();Object.assign(w.stones[0],{size:.08,x:-1});Object.assign(w.stones[1],{size:.27,x:1});
  const p=new ContactPhysics(w);
  try {
    run(p,w,120);const small=p.entries.get(0).body,large=p.entries.get(1).body;
    assert.equal(large.bodyType(),RAPIER.RigidBodyType.Fixed);
    const before=[small.translation().x,large.translation().x];
    for (const b of [small,large]) b.applyImpulse({x:.003,y:0,z:0},true);
    run(p,w,30);
    assert.ok(Math.abs(small.translation().x-before[0])>Math.abs(large.translation().x-before[1])+.005);
    large.applyImpulse({x:100,y:100,z:0},true);run(p,w,1);
    const v=large.linvel();assert.ok(Math.hypot(v.x,v.z)<=.075001);assert.ok(v.y<=.045001);
  } finally {p.dispose();}
});

test('搬運物碰撞推不動落地大石；主動抓取可移動，放回後重新固定',()=>{
  const w=fixture(true);w.stones=w.stones.slice(0,1);const stone=w.stones[0];stone.size=.26;
  const p=new ContactPhysics(w);
  try {
    const large=p.entries.get(0).body,before=large.translation();
    const pusher=p.engine.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(-.8,before.y,0));
    p.engine.createCollider(RAPIER.ColliderDesc.ball(.12),pusher);
    for(let i=0;i<120;i++) {
      pusher.setNextKinematicTranslation({x:-.8+i/120*1.6,y:before.y,z:0});w.time+=1/60;p.step(1/60);
    }
    assert.deepEqual(large.translation(),before);
    stone.grab={ownerId:0,age:1.4,duration:2,anchor:{front:.1,side:0},from:{x:0,z:0}};
    w.time+=1/60;p.step(1/60);assert.equal(large.bodyType(),RAPIER.RigidBodyType.KinematicPositionBased);
    assert.ok(large.translation().y>before.y+.1);
    stone.grab=null;stone.x=1.2;stone.z=-.4;w.time+=1/60;p.step(1/60);
    assert.equal(large.bodyType(),RAPIER.RigidBodyType.Fixed);assert.ok(Math.abs(large.translation().x-1.2)<1e-6);
    const placed=large.translation();large.applyImpulse({x:100,y:100,z:100},true);run(p,w,30);
    assert.deepEqual(large.translation(),placed);assert.equal(w.agent.water,170);
  } finally {p.dispose();}
});

test('磁性固定的石頭跟著移動及轉身，最低接觸點貼合相同薄膜曲面',()=>{
  const w=fixture(true);w.stones=w.stones.slice(0,1);
  const stone=w.stones[0];stone.carrier={ownerId:0,anchor:{front:.15,side:0},progress:.4};
  const p=new ContactPhysics(w);
  try {
    for(let i=0;i<60;i++){w.agent.x+=.004;w.agent.angle+=.008;w.time+=1/60;p.step(1/60);}
    const pose=w.physicalPoses.get(0);
    assert.ok(Math.abs(pose.x-w.agent.x-Math.cos(w.agent.angle)*.15)<.0001);
    assert.ok(Math.abs(pose.z-w.agent.z-Math.sin(w.agent.angle)*.15)<.0001);
    const gaps=rotatedRockSamples(stone,pose.rotation).map(v=>pose.y+v.y-membraneHeight(w,w.agent,pose.x+v.x,pose.z+v.z,groundHeight));
    assert.ok(Math.min(...gaps)>=-.0002);assert.ok(Math.min(...gaps)<.0002);
    stone.carrier=null;w.agent.phase='dormant';run(p,w,100);
    assert.ok(w.physicalPoses.get(0).y<.09);
  } finally {p.dispose();}
});
