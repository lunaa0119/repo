import test from 'node:test';
import assert from 'node:assert/strict';
import { ExplorationSession, REST_BEFORE_RAIN, WALK_PACE, inFragment } from './exploration-world.mjs';
import { createWorld, totalWater } from './ecosystem.mjs';

function run(s, seconds, input = { x: 0, z: 0 }) {
  for (let i = 0; i < Math.round(seconds * 20); i++) s.step(0.05, input);
}
function conserved(s, total) { assert.ok(Math.abs(totalWater(s.world) - total) < 1e-6); }

test('乾旱時遮陰地表的儲水蒸發較慢，水仍回到同一帳本',()=>{
  const s=new ExplorationSession(),w=s.world,total=totalWater(w);
  s.shadeAt=x=>x<0?.65:0;
  const [shade,open]=s.pools;shade.x=-10;open.x=10;
  const before=[shade.water,open.water];s.startDrought();s.step(.05);
  assert.ok(before[0]-shade.water<before[1]-open.water);
  conserved(s,total);
});

test('休眠將滿30秒前，只有遠方細雨震動，不提前生成雨水',()=>{
  const s=new ExplorationSession(),w=s.world;
  w.agent.water=99;w.agent.phase='dormant';s.dormantAt=0;w.time=26;
  const total=totalWater(w);s.step(.05);
  assert.ok(s.pulses.some(p=>p.kind==='rain' && Math.hypot(p.x-w.agent.x,p.z-w.agent.z)>4));
  assert.equal(w.settings.rain,false);conserved(s,total);
});

test('玩家只在輸入時移動；斜行不比直行快，沒有自動循濕接管', () => {
  const s = new ExplorationSession(), a = s.world.agent, origin = { x: a.x, z: a.z };
  run(s, 1); assert.equal(a.x, origin.x); assert.equal(a.z, origin.z);
  const straight = new ExplorationSession(), diagonal = new ExplorationSession();
  run(straight, 1, { x: 1, z: 0 }); run(diagonal, 1, { x: 1, z: 1 });
  assert.ok(straight.world.agent.distance > 0.45 && straight.world.agent.distance < 0.55);
  assert.ok(Math.abs(straight.world.agent.distance - diagonal.world.agent.distance) < 0.01);
});

test('面積為前版兩倍，速度為前版一半，擴充區水源可沿地面到達', () => {
  const s = new ExplorationSession();
  assert.ok(Math.abs(s.bounds.x * s.bounds.z / (23 * 18) - 2) < 1e-10);
  assert.equal(WALK_PACE / 1.1, 0.5);
  // 以身體通行寬度搜尋地圖，驗證新增殘骸沒有把水源隔成死區。
  const step = 0.5, visited = new Set(), queue = [{ x: -17, z: 12 }];
  const key = (x, z) => `${Math.round(x / step)},${Math.round(z / step)}`;
  visited.add(key(-17, 12));
  for (let i = 0; i < queue.length; i++) {
    const p = queue[i];
    for (const [dx, dz] of [[step,0],[-step,0],[0,step],[0,-step]]) {
      const x = p.x + dx, z = p.z + dz, id = key(x, z);
      if (!visited.has(id) && s.walkable(x, z, 0.5)) { visited.add(id); queue.push({ x, z }); }
    }
  }
  for (const pool of s.pools) assert.ok(visited.has(key(pool.x, pool.z)));
  for (const forest of s.forests) assert.ok(queue.some(p => Math.hypot(p.x-forest.x,p.z-forest.z)<2));
});

test('探索石頭增加至11700顆，大小混合且新增石頭不增加水量', () => {
  const s = new ExplorationSession(), stones = s.world.stones;
  assert.equal(stones.length,11700); assert.equal(new Set(stones.map(p=>p.id)).size,11700);
  assert.equal(stones.filter(p=>p.size<0.115).length,5850);
  assert.equal(stones.filter(p=>p.size>=0.115 && p.size<0.19).length,3510);
  assert.equal(stones.filter(p=>p.size>=0.19).length,2340);
  assert.ok(stones.every(p=>p.size>=0.05 && p.size<=0.3 && p.water>=0));
  assert.ok(Math.abs(totalWater(s.world)-totalWater(createWorld()))<1e-6);
});

test('森林在地圖內部、有實際樹幹碰撞，水窪更小且分散並保留總儲水', () => {
  const s = new ExplorationSession();
  assert.ok(s.trees.length>=50);
  assert.ok(s.trees.every(t=>Math.abs(t.x)<s.bounds.x && Math.abs(t.z)<s.bounds.z && !s.walkable(t.x,t.z,0.3)));
  assert.equal(s.pools.length,9); assert.equal(s.storedWater(),1550);
  assert.ok(s.pools.every(p=>p.radius<=0.9));
  for (let i=0;i<s.pools.length;i++) for (let j=i+1;j<s.pools.length;j++) {
    assert.ok(Math.hypot(s.pools[i].x-s.pools[j].x,s.pools[i].z-s.pools[j].z)>=10);
  }
});

test('水窪乾縮後，要接觸縮小的水面才吸水', () => {
  const s = new ExplorationSession(), w=s.world, pool=s.pools[0], a=w.agent;
  const before=totalWater(w); w.settings.sunlight=0;
  for (const stone of w.stones) { w.atmosphere+=stone.water; stone.water=0; }
  w.atmosphere+=pool.water*0.75; pool.water*=0.25;
  assert.equal(s.poolRadius(pool),pool.radius*0.5);
  a.x=pool.x+pool.radius+0.15; a.z=pool.z;
  const body=a.water; run(s,0.5); assert.equal(a.water,body);
  a.x=pool.x; run(s,0.5); assert.ok(a.water>body); conserved(s,before);
});

test('不能穿過斜置水泥或地圖邊界，但可穿過高架板下方', () => {
  const s = new ExplorationSession(), a = s.world.agent, p = s.fragments[1], c = Math.cos(p.angle), z = Math.sin(p.angle);
  a.x = p.x + c * (p.w / 2 + 2); a.z = p.z + z * (p.w / 2 + 2);
  s.world.settings.sunlight = 0;
  run(s, 7, { x: -c, z: -z });
  assert.equal(inFragment(p, a.x, a.z, 0.4 * a.scale), false);
  assert.equal(s.walkable(-2, -10, 0.5), true);
  assert.equal(s.walkable(s.bounds.x, 0), false);
  assert.equal(s.walkable(s.obstacles.at(-1).x, s.obstacles.at(-1).z), false);
});

test('水窪與接觸到的含水碎片能補水，遠處濕氣不能直接變成體內水', () => {
  const s = new ExplorationSession(), w = s.world, a = w.agent, before = totalWater(w);
  w.settings.sunlight = 0;
  const initial = a.water; run(s, 0.5); assert.equal(a.water, initial);
  a.x = s.pools[0].x; a.z = s.pools[0].z;
  const pool = s.pools[0].water; run(s, 1);
  assert.ok(a.water > initial && s.pools[0].water < pool); conserved(s, before);
  a.x = -18; a.z = -14;
  const stone = w.stones.find(p => p.water > 0), prior = stone.water;
  stone.x = a.x; stone.z = a.z;
  run(s, 0.5); assert.ok(stone.water < prior); conserved(s, before);
});

test('乾旱造成微縮與休眠；休眠不接受移動，滿30秒才下雨，原地復甦', () => {
  const s = new ExplorationSession(), w = s.world, a = w.agent, before = totalWater(w);
  a.x = -18; a.z = -14; s.startDrought();
  for (let i = 0; i < 1900 && a.phase !== 'dormant'; i++) s.step(0.05);
  assert.equal(a.phase, 'dormant'); assert.ok(a.scale <= 0.12);
  const origin = { x: a.x, z: a.z }, asleep = s.dormantAt;
  run(s, REST_BEFORE_RAIN - 0.05, { x: 1, z: 1 });
  assert.equal(w.settings.rain, false); assert.equal(a.x, origin.x); assert.equal(a.z, origin.z);
  run(s, 0.1); assert.equal(w.settings.rain, true);
  assert.ok(Math.abs(s.rainAt - asleep - REST_BEFORE_RAIN) < 0.051);
  run(s, 2); assert.equal(a.phase, 'active');
  assert.equal(a.x, origin.x); assert.equal(a.z, origin.z); conserved(s, before);
});

test('分裂、乾旱、降雨與多輪氣候共用有限水量，個體不消失', () => {
  const s = new ExplorationSession(), w = s.world, before = totalWater(w);
  w.agent.x = s.pools[0].x; w.agent.z = s.pools[0].z;
  run(s, 18); assert.ok(w.births > 0); conserved(s, before);
  s.startDrought(); run(s, 100); conserved(s, before);
  run(s, 90); conserved(s, before);
  assert.ok(w.agents.length > 1);
  for (const a of w.agents) {
    assert.ok(a.water >= 0 && Number.isFinite(a.water));
    assert.ok(Math.abs(a.x) < s.bounds.x && Math.abs(a.z) < s.bounds.z);
  }
  for (const p of s.pools) assert.ok(p.water >= 0);
});

test('步進零秒不改變天氣、休眠計時或體內水量', () => {
  const s = new ExplorationSession(); s.startDrought();
  const before = { ...s.status }, time = s.world.time;
  s.step(0, { x: 1, z: 1 });
  assert.deepEqual(s.status, before); assert.equal(s.world.time, time);
});

test('降雨同時補充水窪與耗盡的吸水碎片，沒有額外產生水', () => {
  const s = new ExplorationSession(), w = s.world;
  const material = w.stones.find(p => p.patch >= s.pools.length);
  w.atmosphere += material.water; material.water = 0;
  const before = totalWater(w), pools = s.storedWater();
  s.startRain(); run(s, 0.5);
  assert.ok(material.water > 0); assert.ok(s.storedWater() > pools); conserved(s, before);
});
