import test from 'node:test';
import assert from 'node:assert/strict';
import {groundHeight,groundNormal,groundMeshData} from './terrain.mjs';
import {groundStoneTarget,membraneHeight} from './specimen-contact.mjs';
import {rotatedRockSamples} from './stone-shape.mjs';
import {ContactPhysics,initContactPhysics} from './contact-physics.mjs';
import RAPIER from './vendor/rapier-0.21.0/rapier.mjs';

await initContactPhysics();
test('地表有可見高度差，查詢高度與實際三角形內插一致',()=>{
  const data=groundMeshData({x:4,z:4}),p=data.positions,at=i=>Array.from(p.slice(i*3,i*3+3));
  let lo=Infinity,hi=-Infinity;
  for(let i=0;i<p.length/3;i++) {lo=Math.min(lo,p[i*3+1]);hi=Math.max(hi,p[i*3+1]);}
  assert.ok(hi-lo>.07,`高度差 ${hi-lo}`);
  for(let i=0;i<data.indices.length;i+=87) {
    const [a,b,c]=Array.from(data.indices.slice(i,i+3),at);
    const point=a.map((v,k)=>v*.2+b[k]*.3+c[k]*.5);
    assert.ok(Math.abs(groundHeight(point[0],point[2])-point[1])<1e-6);
  }
  assert.ok(data.positions.every(Number.isFinite));
});
test('物理地板射線高度與畫面接地高度一致',()=>{
  const a={id:0,x:0,z:0,scale:1,angle:0},w={time:0,agent:a,agents:[a],stones:[],habitat:{bounds:{x:4,z:4},obstacles:[],trees:[]}};
  const physics=new ContactPhysics(w);
  try {for(const [x,z] of [[1.23,-.87],[-2.27,1.14],[.13,.07],[0,0]]) {
    const toi=physics.groundCollider.castRay(new RAPIER.Ray({x,y:2,z},{x:0,y:-1,z:0}),4,true);
    assert.ok(toi>=0);assert.ok(Math.abs(2-toi-groundHeight(x,z))<3e-6);
  }} finally {physics.dispose();}
});
test('液態膜面隨腳下斜坡起伏，靜止石頭底部至少一處貼地且沒有穿地',()=>{
  const a={id:0,x:0,z:0,scale:1,angle:0,speed:0},w={time:0,agents:[a],stones:[],liquidBody:true};
  const flat=()=>0,slope=(x,z)=>x*.08-z*.04;
  assert.ok(Math.abs(membraneHeight(w,a,.3,.1,slope)-membraneHeight(w,a,.3,.1,flat)-slope(.3,.1))<1e-9);
  const stone={id:1,x:1.2,z:-1.1,size:.22,shape:1,rotation:.3};
  const pose=groundStoneTarget(stone,groundHeight);
  const gaps=rotatedRockSamples(stone,pose.rotation).map(p=>pose.y+p.y-groundHeight(pose.x+p.x,pose.z+p.z));
  assert.ok(Math.min(...gaps)>-1e-8);assert.ok(Math.min(...gaps)<1e-8);
  assert.ok(groundNormal(1.2,-1.1).y>.6);
});
