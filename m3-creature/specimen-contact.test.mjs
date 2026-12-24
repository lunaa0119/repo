import test from 'node:test';
import assert from 'node:assert/strict';
import { bodyHeightAt, stoneRenderPose } from './specimen-contact.mjs';

function specimen() {
  const agent = { id: 0, x: 0, z: 0, angle: 0, scale: 1, phase: 'active' };
  const stone = { id: 0, x: 0, z: 0, size: 0.2, carrier: null, grab: null, drop: null };
  return { agent, stone, world: { agents: [agent], stones: [stone] } };
}

test('石頭在身體曲面上高於地面，但不隨身體水平滑動', () => {
  const { world, agent, stone } = specimen();
  const rest = stoneRenderPose(world, stone);
  stone.carrier = { ownerId: 0, progress: 0.5, side: 0 };
  const supported = stoneRenderPose(world, stone);
  assert.ok(supported.y > rest.y + 0.07);
  agent.x = 0.5;
  const passed = stoneRenderPose(world, stone);
  assert.equal(passed.x, supported.x); assert.equal(passed.z, supported.z);
  assert.ok(passed.y < supported.y);
  assert.equal(stone.x, 0); assert.equal(stone.z, 0);
});

test('觸手接觸之前石頭不抬起，取石完成與承托高度銜接', () => {
  const { world, stone } = specimen();
  stone.x = 1.1;
  const ground = stoneRenderPose(world, stone);
  stone.grab = { ownerId: 0, age: 0.3, duration: 1.65, side: 0 };
  assert.deepEqual(stoneRenderPose(world, stone), ground);
  stone.grab.age = 1.65;
  const taken = stoneRenderPose(world, stone);
  stone.x = taken.x; stone.z = taken.z; stone.grab = null;
  stone.carrier = { ownerId: 0, progress: 0, side: 0 };
  assert.ok(Math.abs(stoneRenderPose(world, stone).y - taken.y) < 1e-9);
});

test('放石開始接續石殼高度，落地後對準地面而不懸空', () => {
  const { world, stone, agent } = specimen();
  stone.carrier = { ownerId: 0, progress: 0.5, side: 0 };
  const carried = stoneRenderPose(world, stone);
  stone.drop = { ownerId: 0, age: 0, landTime: 1.15, duration: 1.85,
    from: { x: 0, y: 0.12, z: 0 }, to: { x: -1.4, z: 0 } };
  assert.ok(Math.abs(stoneRenderPose(world, stone).y - carried.y) < 1e-9);
  agent.x = 0.4;
  stone.drop.age = stone.drop.landTime;
  const landed = stoneRenderPose(world, stone);
  stone.x = stone.drop.to.x; stone.z = stone.drop.to.z; stone.drop = stone.carrier = null;
  assert.deepEqual(landed, stoneRenderPose(world, stone));
});

test('承托計算不改變模擬資料，休眠不套用活動體型的高度', () => {
  const { world, agent, stone } = specimen();
  stone.carrier = { ownerId: 0, progress: 0.5, side: 0 };
  const before = JSON.stringify(world);
  stoneRenderPose(world, stone);
  assert.equal(JSON.stringify(world), before);
  assert.equal(bodyHeightAt(agent, 2, 0), 0);
  agent.phase = 'dormant'; agent.scale = 0.12;
  assert.ok(stoneRenderPose(world, stone).y < 0.07);
});
