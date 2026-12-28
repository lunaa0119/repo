import test from 'node:test';
import assert from 'node:assert/strict';
import {DiscoveryMap,createExplorationMap} from './exploration-map.mjs';
import {turnShape,leafIndex,LEAVES,BOOK_ENTRY} from './fieldbook-model.mjs';
import {fractureDistance,concreteRelief} from './concrete-surface.mjs';
import {poolMarginGeometry} from './water-edge.mjs';
import {groundHeight} from './terrain.mjs';

test('探索記憶只揭露附近，遠處水量不會透過圖示即時洩漏',()=>{
 const session={bounds:{x:20,z:20},world:{agent:{x:0,z:0}},pools:[{x:1,z:1,water:20},{x:15,z:15,water:80}]};
 const map=new DiscoveryMap(session.bounds);map.reveal(session,4);
 assert.ok(map.has(0,0));assert.equal(map.has(10,10),false);assert.equal(map.water.size,1);
 session.world.agent.x=15;session.world.agent.z=15;session.pools[0].water=0;map.reveal(session,4);
 assert.ok(map.has(0,0));assert.equal(map.water.get(0).wet,true);assert.equal(map.water.size,2);
 session.world.agent.x=0;session.world.agent.z=0;map.reveal(session,4);assert.equal(map.water.get(0).wet,false);
});
test('感知小圖不讀取地形、水窪或樹的位置，也不揭露探索網格',()=>{
 const calls=[],ctx=new Proxy({}, {get:(o,k)=>o[k]??((...args)=>calls.push([k,...args])),set:(o,k,v)=>(o[k]=v,true)});
 const canvas={clientWidth:200,width:0,height:0,getContext:()=>ctx,setAttribute(){}};
 const nodes={canvas,'.map-caption':{},'.map-title':{}},panel={querySelector:s=>nodes[s],dataset:{},open:true};
 const session={bounds:{x:10,z:10},world:{time:0,agent:{x:0,z:0}},pulses:[],humidityAt:(_w,x)=>.5+x*.02};
 for(const key of ['pools','fragments','trees'])Object.defineProperty(session,key,{get(){throw Error('Private terrain read');}});
 const saved=globalThis.devicePixelRatio;globalThis.devicePixelRatio=1;
 try{const map=createExplorationMap(panel);map.draw(session,0,true);assert.equal(map.knowledge.seen.size,0);assert.equal(panel.dataset.mode,'sense');assert.ok(calls.some(c=>c[0]==='arc'));}
 finally{if(saved===undefined)delete globalThis.devicePixelRatio;else globalThis.devicePixelRatio=saved;}
});
test('翻頁前後貼齊書脊，中途連續彎曲，範圍外輸入不能翻出末頁',()=>{
 assert.equal(leafIndex(-5),0);assert.equal(leafIndex(999),LEAVES.length-1);assert.equal(leafIndex(NaN),0);
 for(const p of [0,.2,.5,.8,1]){const strips=turnShape(p);assert.equal(strips.length,10);assert.equal(strips[0].x,0);assert.equal(strips[0].z,0);
  assert.ok(strips.every(s=>Object.values(s).every(Number.isFinite)));
  for(let i=1;i<strips.length;i++)assert.ok(Math.abs(Math.hypot(strips[i].x-strips[i-1].x,strips[i].z-strips[i-1].z)-.1)<1e-10);}
 assert.ok(turnShape(0).every(s=>Math.abs(s.z)<1e-10));assert.ok(turnShape(1).every(s=>Math.abs(s.z)<1e-10));
 assert.equal(new URL(BOOK_ENTRY,'https://example.test/m3-creature/').searchParams.get('from'),'book');
});
test('灰漿完整面與邊緣的起伏分層，裂縫使用連續深度場',()=>{
 const p={w:5,d:2,h:1},samples=[];for(let x=-2;x<=2;x+=.002)samples.push({x,d:fractureDistance(x,0,p,3)});
 const x=samples.reduce((a,b)=>a.d<b.d?a:b).x,n={x:0,y:1,z:0};
 const crack=concreteRelief(x,1,0,n,p,3),solid=concreteRelief(x+.10,1,0,n,p,3);
 assert.ok(crack.crack>.02);assert.ok(solid.crack<.001);assert.ok(crack.depth>solid.depth+.01);
 assert.ok(concreteRelief(2.48,.5,0,{x:1,y:0,z:0},p,3).broken>.9);
});
test('水邊每個頂點貼合原地形，透明邊緣不產生額外水源',()=>{
 const p={x:3,z:-2},g=poolMarginGeometry(p,.8,2),pos=g.attributes.position,c=g.attributes.color;
 assert.equal(c.itemSize,4);for(let i=0;i<pos.count;i++){assert.ok(Math.abs(pos.getY(i)-groundHeight(pos.getX(i),pos.getZ(i))-.0022)<1e-6);assert.ok(c.getW(i)>=0&&c.getW(i)<.3);}
 for(let i=0;i<65;i++)assert.equal(c.getW(i),0);g.dispose();
});
test('同一個暫停時間開始探索或重新展開地圖，仍會立即更新',()=>{
 const calls=[],ctx=new Proxy({}, {get:(o,k)=>o[k]??((...args)=>calls.push([k,...args])),set:(o,k,v)=>(o[k]=v,true)});
 const canvas={clientWidth:200,width:0,height:0,getContext:()=>ctx,setAttribute(){}};
 const nodes={canvas,'.map-caption':{},'.map-title':{}},panel={querySelector:s=>nodes[s],dataset:{},open:true};
 const s={bounds:{x:10,z:10},world:{time:0,agent:{x:0,z:0}},trees:[],fragments:[],pools:[{x:1,z:0,water:8}]};
 const saved=globalThis.devicePixelRatio;globalThis.devicePixelRatio=1;
 try{const map=createExplorationMap(panel);map.draw(s,0,false,{started:false});assert.equal(map.knowledge.seen.size,0);
  map.draw(s,0,false,{started:true});assert.ok(map.knowledge.seen.size>0);assert.equal(map.knowledge.water.size,1);
  panel.open=false;map.draw(s,0,false);const before=calls.length;panel.open=true;map.draw(s,0,false);assert.ok(calls.length>before);}
 finally{if(saved===undefined)delete globalThis.devicePixelRatio;else globalThis.devicePixelRatio=saved;}
});
