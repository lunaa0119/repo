// 石殻姆的展示規則。mL 是水量帳本，畫面距離、速率與分裂容量不是實測值。
// 原 simulation.mjs 保留為 10/22 的行為小實驗；本頁從這裡計算新的生命循環。
import { createWorld as createOriginalWorld, bounds } from './simulation.mjs';
import {anchorPosition,findShellSlot,findDropSlot,slotFits,pushFromBelly} from './shell-layout.mjs?v=20261228-fieldbook1';
import {handlingTiming,MAX_STONE_ACTIONS} from './stone-weight.mjs?v=20261228-fieldbook1';
export { bounds };
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const ACTIVE_WATER_ML = 100;
export const DEMO = Object.freeze({ capacity: 260, newbornWater: 110, divisionSeconds: 4 });
export const BODY_FOOTPRINT = Object.freeze({ length: 0.87, width: 0.49 });

export function underBody(a, x, z, padding = 0) {
  const dx = x - a.x, dz = z - a.z, cos = Math.cos(a.angle), sin = Math.sin(a.angle);
  const d=a.deformation??{length:1,width:1,bend:0};
  const front = (dx * cos + dz * sin) / (BODY_FOOTPRINT.length * a.scale*d.length + padding);
  const bend=d.bend*a.scale*(front*front-.2);
  const side = (-dx * sin + dz * cos-bend) / (BODY_FOOTPRINT.width * a.scale*d.width + padding);
  return front * front + side * side < 1;
}

function collectUnderbody(world, a) {
  if (a.phase !== 'active') return;
  const cos = Math.cos(a.angle), sin = Math.sin(a.angle);
  for (const stone of world.stones) {
    if (stone.carrier || stone.grab || stone.drop || !underBody(a, stone.x, stone.z, stone.size * 0.85)) continue;
    if (world.liquidBody) continue;
    if (world.stableShell) {if (!world.contactPhysics) pushFromBelly(world,a,stone);continue;}
    const dx = stone.x - a.x, dz = stone.z - a.z;
    let front = (dx * cos + dz * sin) / a.scale, side = (-dx * sin + dz * cos) / a.scale;
    const radius = Math.hypot(front / 0.7, side / 0.36);
    if (radius > 1) { front /= radius; side /= radius; }
    stone.x = a.x + (cos * front - sin * side) * a.scale;
    stone.z = a.z + (sin * front + cos * side) * a.scale;
    stone.carrier = { ownerId: a.id, progress: clamp((0.89 - front) / 1.78, 0, 0.98), side };
    world.picked++;
    a.event = '腹下碎石收上背面，讓身體貼著泥土前進';
  }
}

function makeAgent(id, x, z, angle, water, born = 0) {
  return { id, x, z, angle, water, born, phase: 'active', scale: 1, division: null,
    turn: 0, speed: 0, distance: 0, noise: 0, left: 0, right: 0,
    event: id ? '新個體自行摸索碎石，建立外殼' : '循著濕氣，慢慢探索地表' };
}
export function agentById(world, id = 0) { return world.agents.find(a => a.id === id); }
function ownerId(stone) { return stone.carrier?.ownerId ?? stone.grab?.ownerId ?? stone.drop?.ownerId; }
export function bodyScale(world, a) {
  // 大小只讀取水量，活動／休眠及天氣不切換另一套尺寸。
  // 此連續展示曲線保留滿水與初始外觀，缺水時逐漸收至小石子尺度。
  const water=Math.max(0,a.water);
  if (water<=ACTIVE_WATER_ML) return .04+.08*water/ACTIVE_WATER_ML;
  const wet=clamp((water-ACTIVE_WATER_ML)/Math.max(1,world.settings.capacity-ACTIVE_WATER_ML),0,1);
  return .12+.88*(-Math.expm1(-4*wet))/(-Math.expm1(-4));
}
export function totalWater(world) {
  return world.groundWater + world.atmosphere + world.agents.reduce((n, a) => n + a.water, 0)
    + world.stones.reduce((n, s) => n + s.water, 0) + (world.habitat?.storedWater() ?? 0);
}
export function shellCoverage(world, a) {
  if (world.stableShell) {
    const area=world.stones.reduce((n,s)=>n+(s.carrier?.ownerId===a.id?s.size*s.size*Math.PI*.85:0),0);
    return clamp(area/(Math.PI*.87*.49*a.scale*a.scale),0,1);
  }
  const count = world.stones.reduce((n, s) => n + (s.carrier?.ownerId === a.id ? 1 : 0), 0);
  return clamp(count / Math.max(3, 20 * a.scale ** 2), 0, 1);
}

export function createWorld(seed = 415) {
  const world = createOriginalWorld(seed);
  world.agents = [makeAgent(0, world.agent.x, world.agent.z, world.agent.angle, 170)];
  world.agent = world.agents[0];
  Object.assign(world.settings, { sunlight: 0.35, rain: false, capacity: DEMO.capacity });
  Object.assign(world, { groundWater: 650, initialGroundWater: 650, atmosphere: 1200,
    evaporated: 0, precipitated: 0, births: 0, nextId: 1, recentLifeEvent: '', lifeEventTime: -10 });
  world.agent.scale = bodyScale(world, world.agent);
  for (const stone of world.stones) {
    // 視覺尺度調整：六成較大的碎石改成小碎石，位置與總數保留。
    if (stone.size >= 0.15 && stone.id % 5 < 3) {
      stone.size = 0.055 + Math.min(1, (stone.size - 0.15) / 0.13) * 0.065;
    }
    stone.water *= 6;
    if (stone.carrier) {
      const c = stone.carrier, a = world.agent;
      c.ownerId = a.id;
      stone.x = a.x + Math.cos(a.angle) * (0.89 - 1.78 * c.progress) * a.scale - Math.sin(a.angle) * c.side * a.scale;
      stone.z = a.z + Math.sin(a.angle) * (0.89 - 1.78 * c.progress) * a.scale + Math.cos(a.angle) * c.side * a.scale;
    }
  }
  for (const source of world.sources) delete source.initialWater;
  for (const a of world.agents) collectUnderbody(world, a);
  world.event = world.agent.event;
  updateSources(world);
  for (const a of world.agents) updateSensors(world, a);
  world.initialWater = totalWater(world);
  return world;
}

function updateSources(world) {
  if (world.habitat) { world.habitat.updateSources(world); return; }
  for (let i = 0; i < world.sources.length; i++) {
    const source = world.sources[i];
    const remaining = world.stones.reduce((n, s) => n + (s.patch === i ? s.water : 0), 0);
    source.initialWater ??= remaining || 1;
    source.strength = 0.18 + 0.82 * remaining / source.initialWater;
  }
}
export function humidityAt(world, x, z) {
  if (world.habitat) return world.habitat.humidityAt(world, x, z);
  let value = 0.22 + 0.16 * Math.min(1, world.groundWater / world.initialGroundWater);
  for (const source of world.sources) {
    value += 0.46 * source.strength * Math.exp(-((x - source.x) ** 2 + (z - source.z) ** 2) / (2 * source.radius ** 2));
  }
  if (world.settings.rain && world.groundWater > 0) value += 0.25;
  return clamp(value, 0, 1);
}
export function sensorPositions(a) {
  const s = a.scale, f = { x: Math.cos(a.angle), z: Math.sin(a.angle) };
  return {
    left: { x: a.x + f.x * 0.45 * s - f.z * 0.46 * s, z: a.z + f.z * 0.45 * s + f.x * 0.46 * s },
    right: { x: a.x + f.x * 0.45 * s + f.z * 0.46 * s, z: a.z + f.z * 0.45 * s - f.x * 0.46 * s },
  };
}
function updateSensors(world, a) {
  const p = sensorPositions(a);
  a.left = humidityAt(world, p.left.x, p.left.z); a.right = humidityAt(world, p.right.x, p.right.z);
}
export function stonePosition(world, stone) {
  if (stone.drop) {
    const d = stone.drop, p = clamp(d.age / d.landTime, 0, 1);
    const moving=d.liftThenMove?clamp((p-.22)/.54,0,1):p,smooth=moving*moving*(3-2*moving);
    return { x: d.from.x + (d.to.x - d.from.x) * smooth, z: d.from.z + (d.to.z - d.from.z) * smooth,
      y: d.from.y + (0.065 - d.from.y) * smooth + Math.sin(p * Math.PI) * 0.055 };
  }
  if (stone.grab) {
    if (stone.grab.anchor) {
      const g=stone.grab,a=agentById(world,g.ownerId),target=anchorPosition(a,g.anchor);
      const t=clamp((g.age/g.duration-.42)/.32,0,1),p=t*t*(3-2*t),from=g.from??stone;
      return {x:from.x+(target.x-from.x)*p,z:from.z+(target.z-from.z)*p,y:.065};
    }
    const g = stone.grab, a = agentById(world, g.ownerId), p = clamp((g.age / g.duration - 0.42) / 0.58, 0, 1);
    const smooth = p * p * (3 - 2 * p), front = (g.targetFront ?? 0.89) * a.scale,
      side = (g.targetSide ?? g.side) * a.scale;
    return { x: stone.x + (a.x + Math.cos(a.angle) * front - Math.sin(a.angle) * side - stone.x) * smooth,
      z: stone.z + (a.z + Math.sin(a.angle) * front + Math.cos(a.angle) * side - stone.z) * smooth,
      y: 0.065 + 0.055 * smooth + Math.sin(p * Math.PI) * 0.075 };
  }
  // 石頭留在原地，身體向前滑過；不再沿身體用接力搬運。
  if (stone.carrier?.anchor) return anchorPosition(agentById(world,stone.carrier.ownerId),stone.carrier.anchor);
  return { x: stone.x, y: stone.carrier ? 0.12 : 0.065, z: stone.z };
}
export function moveSource(world, index, x, z) {
  const source = world.sources[index];
  const nextX = clamp(x, -bounds.x + 2.2, bounds.x - 2.2), nextZ = clamp(z, -bounds.z + 2.2, bounds.z - 2.2);
  for (const s of world.stones) {
    if (s.patch !== index || s.carrier || s.grab || s.drop) continue;
    s.x = clamp(s.x + nextX - source.x, -bounds.x, bounds.x);
    s.z = clamp(s.z + nextZ - source.z, -bounds.z, bounds.z);
  }
  source.x = nextX; source.z = nextZ;
  for (const a of world.agents) updateSensors(world, a);
}
function lifeEvent(world, a, text) {
  a.event = text; world.recentLifeEvent = text; world.lifeEventTime = world.time;
}
function changePhase(world, a) {
  const next = a.water < ACTIVE_WATER_ML ? 'dormant' : 'active';
  if (next === a.phase) return;
  a.phase = next;
  if (next === 'dormant') {
    a.speed = 0; a.division = null;
    let kept = 0;
    for (const stone of world.stones) {
      if (ownerId(stone) !== a.id) continue;
      if (world.stableShell && stone.carrier && !stone.drop && stone.size<.07 && kept===0) {
        stone.carrier.anchor={front:0,side:0};stone.retract=null;kept++;continue;
      }
      if (!world.stableShell && stone.carrier && !stone.drop && kept < 3) {
        const angle = kept * Math.PI * 2 / 3;
        stone.x = a.x + Math.cos(angle) * 0.065; stone.z = a.z + Math.sin(angle) * 0.065;
        kept++; continue;
      }
      const position = stonePosition(world, stone);
      stone.x = position.x; stone.z = position.z;
      if (stone.carrier) world.released++;
      stone.carrier = null; stone.grab = null; stone.drop = null;
      stone.retract=null;
    }
    lifeEvent(world, a, `個體 ${a.id + 1} 體內水分不足，停止移動並進入休眠`);
  } else lifeEvent(world, a, `個體 ${a.id + 1} 補足水分，恢復活動`);
}
function absorb(world, a, requested, reservoir) {
  const amount = Math.max(0, Math.min(requested, reservoir.water, world.settings.capacity - a.water));
  reservoir.water -= amount; a.water += amount; world.absorbed += amount;
  world.habitat?.recordAbsorption?.(a,amount);
  return amount;
}
function stepWater(world, a, dt) {
  const cover = shellCoverage(world, a);
  const area = a.phase === 'dormant' ? 0.025 : Math.max(0.2, a.scale ** 2);
  const shelter = world.habitat?.shadeAt(a.x, a.z) ?? 0;
  const loss = Math.min(a.water, 12 * world.settings.sunlight * area * (1 - 0.72 * cover) * (1 - 0.7 * shelter) * dt);
  a.water -= loss; world.atmosphere += loss; world.evaporated += loss;
  if (world.habitat) {
    world.habitat.absorb(world, a, dt);
    changePhase(world, a); a.scale = bodyScale(world, a);
    return;
  }
  const wetness = Math.max(0, humidityAt(world, a.x, a.z) - 0.38);
  // 以薄膜接觸潮濕地表的吸水，代替只靠觸手取得建材水。
  const ground = { water: world.groundWater };
  absorb(world, a, (a.phase === 'dormant' ? 8 : 16 * Math.max(0.3, a.scale ** 2)) * wetness * dt, ground);
  world.groundWater = ground.water;
  changePhase(world, a); a.scale = bodyScale(world, a);
}
function moveAgent(world, a, dt) {
  if (a.phase === 'dormant') return;
  updateSensors(world, a);
  if (world.habitat) {
    const distance = world.habitat.moveAgent(world, a, dt);
    collectUnderbody(world, a); handleStones(world, a, distance, dt);
    return;
  }
  const settings = world.settings, leftDrive = 1 - 0.6 * a.left, rightDrive = 1 - 0.6 * a.right;
  a.noise += -a.noise * 1.7 * dt + (world.random() * 2 - 1) * Math.sqrt(dt) * 0.7;
  let turn = (settings.sensing ? settings.sensitivity * (rightDrive - leftDrive) : 0) + settings.irregularity * a.noise;
  const nx = a.x / (bounds.x - 1), nz = a.z / (bounds.z - 1);
  const bx = Math.abs(nx) > 0.88 ? -Math.sign(nx) * (Math.abs(nx) - 0.88) * 6 : 0;
  const bz = Math.abs(nz) > 0.88 ? -Math.sign(nz) * (Math.abs(nz) - 0.88) * 6 : 0;
  turn += clamp(Math.cos(a.angle) * bz - Math.sin(a.angle) * bx, -0.8, 0.8);
  a.turn += clamp(clamp(turn, -0.8, 0.8) - a.turn, -dt * 0.8, dt * 0.8);
  a.angle += a.turn * dt;
  a.speed = settings.speed * a.scale * (settings.sensing ? (leftDrive + rightDrive) / 2 : 0.7);
  const distance = a.speed * dt;
  a.x = clamp(a.x + Math.cos(a.angle) * distance, -bounds.x + 0.9, bounds.x - 0.9);
  a.z = clamp(a.z + Math.sin(a.angle) * distance, -bounds.z + 0.9, bounds.z - 0.9);
  a.distance += distance;
  collectUnderbody(world, a);
  handleStones(world, a, distance, dt);
}
function handleStones(world, a, distance, dt) {
  const f = { x: Math.cos(a.angle), z: Math.sin(a.angle) }, scale = a.scale;
  let reaching=0,placing=0;
  const limit=world.stableShell?MAX_STONE_ACTIONS:8;
  const arm=()=>{
    const used=new Set(world.stones.flatMap(s=>{const t=s.grab??s.drop;return t?.ownerId===a.id?[t.armSlot??0]:[];}));
    let i=0;while(used.has(i)) i++;return i;
  };
  // 先更新所有動作，再優先安排放下，最後安排抓取，避免新抓取搶走全部觸手。
  for (const stone of world.stones) {
    if (stone.retract?.ownerId===a.id) {stone.retract.age+=dt;if (stone.retract.age>=stone.retract.duration) stone.retract=null;}
    const owner = ownerId(stone);
    if (owner !== undefined && owner !== a.id) continue;
    if (stone.drop) {
      stone.drop.age += dt;
      if (stone.drop.age >= stone.drop.landTime && stone.carrier) {
        stone.x = stone.drop.to.x; stone.z = stone.drop.to.z;
        stone.carrier = null; world.released++;
        a.event = '後方觸手放好碎石，解除吸附再收回';
      }
      if (stone.drop.age >= stone.drop.duration) stone.drop = null;else placing++;
      continue;
    }
    if (!stone.carrier) {
      if (stone.grab) {
        stone.grab.age += dt;
        if (stone.grab.age >= stone.grab.duration) {
          const p = stonePosition(world, stone);
          stone.x = p.x; stone.z = p.z;
          const g = stone.grab;
          stone.carrier = { ownerId: a.id, progress: clamp((0.89 - (g.targetFront ?? 0.89)) / 1.78, 0, 0.98),
            side: g.targetSide ?? g.side,...(g.anchor?{anchor:g.anchor}: {}) };
          if (g.anchor) stone.retract={ownerId:a.id,age:0,duration:handlingTiming(world,stone).retract,side:g.side,anchorFront:g.anchorFront,armSlot:g.armSlot};
          stone.grab = null; world.picked++;
          a.event = '接觸後吸附碎石，覆到身上遮蔽日照';
        } else reaching++;
      }
      continue;
    }
    const c = stone.carrier;
    c.progress = Math.min(1, c.progress + distance / (1.78 * scale));
    if (stone.water > 0) absorb(world, a, 5 * dt, stone);
  }
  for(const stone of world.stones) {
    const c=stone.carrier;
    if(c?.ownerId!==a.id||stone.drop) continue;
    if (c.progress >= 1 || (c.anchor && !slotFits(world,a,stone,c.anchor,false))) {
      if(world.stableShell&&placing+reaching>=limit) break;
      const to=world.stableShell?findDropSlot(world,a,stone):{
        x:a.x-f.x*1.48*scale-f.z*c.side*scale,z:a.z-f.z*1.48*scale+f.x*c.side*scale};
      if(!to) continue;
      const timing=handlingTiming(world,stone),landTime=timing.land;
      stone.drop = { ownerId: a.id, age: 0, landTime, duration: landTime+timing.withdraw, side: c.side,armSlot:arm(),
        from: stonePosition(world, stone),
        to,liftThenMove:!!world.stableShell };
      a.event = world.stableShell?'後方觸手抬起碎石，準備放回地面':'身體滑過原地的石頭，後方觸手將它放回';
      placing++;
    }
  }
  for(const stone of world.stones) {
    if(reaching+placing>=limit) break;
    if(stone.carrier||stone.grab||stone.drop) continue;
    const dx=stone.x-a.x,dz=stone.z-a.z;
    const front=(dx*f.x+dz*f.z)/scale,side=(-dx*f.z+dz*f.x)/scale;
    if(front<=-1.12||(front/1.65)**2+(side/1.15)**2>=1) continue;
    const slot=world.stableShell?findShellSlot(world,a,stone):null;
    if(world.stableShell&&!slot) continue;
    stone.retract=null;
    stone.grab={ownerId:a.id,age:0,duration:handlingTiming(world,stone).grab,side:clamp(side,-.52,.52),armSlot:arm(),
      anchorFront:clamp(front*.5,-.45,.43),targetFront:clamp(front*.45,-.55,.58),targetSide:clamp(side*.42,-.25,.25),
      ...(slot?{anchor:slot,from:{x:stone.x,z:stone.z},contactFraction:.28}:{})};
    reaching++;a.event='多組觸手探索四周，接觸後把碎石擺上背面';
  }
}
function stepDivision(world, a, dt) {
  if (a.phase !== 'active') return;
  const humid = humidityAt(world, a.x, a.z) >= 0.64;
  const available = world.groundWater + world.stones.reduce((n, s) => n + s.water, 0) + (world.habitat?.storedWater() ?? 0);
  if (!a.division && a.water >= world.settings.capacity - 0.05 && humid && available > 0) {
    a.division = { age: 0, duration: DEMO.divisionSeconds };
    lifeEvent(world, a, `個體 ${a.id + 1} 容量已滿，薄膜開始收窄`);
  }
  if (!a.division) return;
  // 待決的水量分配採明示展示值，確保分離後兩個個體皆可活動。
  if (!humid || a.water < ACTIVE_WATER_ML + DEMO.newbornWater) return;
  a.division.age += dt;
  if (a.division.age < a.division.duration) return;
  const angle = a.angle + Math.PI / 2, offset = 1.35 * a.scale;
  const edge = world.habitat?.bounds ?? bounds;
  const location = { x: clamp(a.x + Math.cos(angle) * offset, -edge.x + 0.9, edge.x - 0.9),
    z: clamp(a.z + Math.sin(angle) * offset, -edge.z + 0.9, edge.z - 0.9) };
  if (world.habitat && !world.habitat.walkable(location.x, location.z, 0.5)) return;
  const child = makeAgent(world.nextId++, location.x, location.z, a.angle + 0.45, DEMO.newbornWater, world.time);
  a.water -= child.water; a.division = null; a.scale = bodyScale(world, a);
  child.scale = bodyScale(world, child); updateSensors(world, child);
  world.agents.push(child); world.births++;
  lifeEvent(world, a, `新個體 ${child.id + 1} 已分離，立即活動並自行撿石`);
}
export function stepWorld(world, dt) {
  if (!(dt > 0)) return;
  dt = Math.min(dt, 0.05); world.time += dt;
  if (world.settings.rain) {
    const amount = Math.min(world.atmosphere, 32 * dt);
    world.atmosphere -= amount; world.precipitated += amount;
    if (world.habitat) world.habitat.precipitate(amount);
    else world.groundWater += amount;
  }
  // 避免新生個體在出生的同一個時間步被額外更新。
  const agents = [...world.agents];
  for (const a of agents) { stepWater(world, a, dt); moveAgent(world, a, dt); }
  updateSources(world);
  for (const a of agents) { updateSensors(world, a); stepDivision(world, a, dt); }
  world.event = world.time - world.lifeEventTime < 5 ? world.recentLifeEvent : world.agent.event;
}

export function createScenario(name) {
  const world = createWorld();
  if (name === 'division') {
    const a = world.agent, dx = world.sources[0].x - a.x, dz = world.sources[0].z - a.z;
    a.x += dx; a.z += dz;
    for (const s of world.stones) if (s.carrier) { s.x += dx; s.z += dz; }
    const amount = world.settings.capacity - a.water;
    world.groundWater -= amount; a.water += amount; world.settings.sunlight = 0.12;
  } else if (name === 'dry') {
    world.atmosphere += world.groundWater; world.groundWater = 0;
    for (const s of world.stones) { world.atmosphere += s.water; s.water = 0; }
    world.atmosphere += world.agent.water - 96; world.agent.water = 96;
    world.settings.sunlight = 0.85; changePhase(world, world.agent);
  }
  for (const a of world.agents) a.scale = bodyScale(world, a);
  for (const a of world.agents) collectUnderbody(world, a);
  updateSources(world);
  for (const a of world.agents) updateSensors(world, a);
  world.event = world.agent.event;
  return world;
}
