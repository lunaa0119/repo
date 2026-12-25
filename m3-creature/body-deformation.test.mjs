import test from 'node:test';
import assert from 'node:assert/strict';
import {REST_SHAPE,updateDeformation,deformationTarget,bodyCanOccupy,canonicalPoint,deformAnchor} from './body-deformation.mjs';
import {anchorPosition,slotFits} from './shell-layout.mjs';
import {membraneHeight,bodyMetrics} from './specimen-contact.mjs';

function fixture(){
  const a={id:0,x:0,z:0,angle:0,scale:1,water:170,phase:'active',speed:0};
  const h={bounds:{x:8,z:8},obstacles:[],trees:[]};
  h.walkable=(x,z,r=0)=>Math.abs(x)<8-r&&Math.abs(z)<8-r&&!h.obstacles.some(p=>Math.abs(x-p.x)<p.w/2+r&&Math.abs(z-p.z)<p.d/2+r);
  return {time:0,agent:a,agents:[a],stones:[],habitat:h,stableShell:true,liquidBody:true};
}
function settle(w,n=120){for(let i=0;i<n;i++){w.time+=1/30;updateDeformation(w,w.agent,1/30);}}
test('窄縫使本體拉長收窄並能通過；變形過程體積倍率與水量不變',()=>{
  const w=fixture(),a=w.agent;w.habitat.obstacles=[{x:0,z:.8,w:6,d:1,angle:0},{x:0,z:-.8,w:6,d:1,angle:0}];
  assert.equal(bodyCanOccupy(w.habitat,a,0,0),false);
  for(let i=0;i<120;i++) {w.time+=1/30;const d=updateDeformation(w,a,1/30);
    assert.ok(Math.abs(d.length*d.width*d.height-1)<1e-12);assert.equal(a.water,170);}
  assert.ok(a.deformation.width<.62);assert.ok(a.deformation.length>1.6);
  assert.equal(bodyCanOccupy(w.habitat,a,0,0),true);
  assert.equal(bodyCanOccupy(w.habitat,a,0,.12),false);
});
test('接近大石時攤薄彎曲，離開後平順回聚，沒有瞬間跳回',()=>{
  const w=fixture(),a=w.agent;w.stones=[{id:0,x:.25,z:.15,size:.27}];
  settle(w);assert.ok(a.deformation.height<.8);assert.ok(Math.abs(a.deformation.bend)>.01);
  w.stones=[];const before=a.deformation.height;updateDeformation(w,a,1/30);
  assert.ok(a.deformation.height>before&&a.deformation.height<.99);
  settle(w);for(const k of ['length','width','height','bend'])assert.ok(Math.abs(a.deformation[k]-REST_SHAPE[k])<1e-6);
  assert.equal(a.water,170);
});
test('背殼錨點與觸手根部共用可逆形變，膜面能承托新的錨點',()=>{
  const w=fixture(),a=w.agent;a.angle=.7;a.deformation={length:1.7,width:.65,height:1/(1.7*.65),bend:.12};
  const slot={front:.3,side:.1},stone={id:0,size:.07};
  const p=anchorPosition(a,slot),q=canonicalPoint(a,p.x,p.z);
  assert.ok(Math.abs(q.front-slot.front)<1e-12&&Math.abs(q.side-slot.side)<1e-12);
  assert.ok(slotFits(w,a,stone,slot));assert.ok(membraneHeight(w,a,p.x,p.z)>.02);
  const far=deformAnchor(a,.87,0);assert.ok(far.front>1.4);
  const m=bodyMetrics(w,a);assert.ok(Math.abs(m.length*m.width*m.height-(.87*.49*.125))<1e-9);
});
test('迎面水泥牆使本體縮短向側面展開，但不穿越實心障礙',()=>{
  const w=fixture(),a=w.agent;w.habitat.obstacles=[{x:1.1,z:0,w:1,d:4,angle:0}];
  const target=deformationTarget(w,a);assert.ok(target.length<.8&&target.width>1.2);
  settle(w);assert.equal(bodyCanOccupy(w.habitat,a,1.1,0),false);assert.equal(a.water,170);
});
test('收窄時液體從背石下改形，背石不因錨點壓縮而互相穿插',()=>{
  const w=fixture(),a=w.agent;
  w.stones=[-.18,.18].map((side,id)=>({id,size:.15,carrier:{ownerId:0,anchor:{front:0,side}}}));
  const before=w.stones.map(s=>anchorPosition(a,s.carrier.anchor));
  w.habitat.obstacles=[{x:0,z:.8,w:6,d:1,angle:0},{x:0,z:-.8,w:6,d:1,angle:0}];
  settle(w);
  w.stones.forEach((s,i)=>{const p=anchorPosition(a,s.carrier.anchor);
    assert.ok(Math.hypot(p.x-before[i].x,p.z-before[i].z)<1e-9);});
});
