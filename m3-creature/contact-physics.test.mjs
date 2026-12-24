import test from 'node:test';
import assert from 'node:assert/strict';
import {ContactPhysics,initContactPhysics} from './contact-physics.mjs';
import {membraneHeight} from './specimen-contact.mjs?v=20261224-contact5';
import {rotatedRockSamples} from './stone-shape.mjs?v=20261224-contact5';
import {groundHeight} from './surface-detail.mjs?v=20261224-contact5';

await initContactPhysics();
function fixture(active=false) {
  const a={id:0,x:active?0:2.7,z:active?0:2.7,angle:0,scale:1,phase:active?'active':'dormant',speed:0,water:170};
  const make=id=>({id,x:0,z:0,size:.18,shape:1,rotation:0,water:0,carrier:null,grab:null,drop:null});
  return {time:0,stableShell:true,agent:a,agents:[a],stones:[make(0),make(1)],habitat:{bounds:{x:4,z:4},obstacles:[],trees:[]}};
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

test('身體移近地面鬆石時會推開或托起，石頭不留在腹部中央',()=>{
  const w=fixture(true);w.agent.x=-1;w.agent.speed=.5;w.stones=w.stones.slice(0,1);
  const p=new ContactPhysics(w);
  try {
    for(let i=0;i<240;i++) {if(i<120) w.agent.x+=1/120;w.time+=1/60;p.step(1/60);}
    const pose=w.physicalPoses.get(0);
    const outside=Math.hypot((pose.x-w.agent.x)/.7,(pose.z-w.agent.z)/.4)>1;
    const above=pose.y>=membraneHeight(w,w.agent,pose.x,pose.z,groundHeight);
    assert.ok(outside||above);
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
