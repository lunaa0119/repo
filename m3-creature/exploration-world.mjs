import { createWorld, stepWorld, totalWater, bodyScale, shellCoverage } from './ecosystem.mjs?v=20261228-fieldbook1';
import { seededRandom } from './simulation.mjs';
import {StoneGrid} from './shell-layout.mjs?v=20261228-fieldbook1';
import {rockRadius} from './stone-shape.mjs?v=20261228-fieldbook1';
import {updateDeformation,bodyCanOccupy,nearestSurfacePoint} from './body-deformation.mjs?v=20261228-fieldbook1';
import {noise} from './terrain.mjs?v=20261228-fieldbook1';

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const shortest = a => Math.atan2(Math.sin(a), Math.cos(a));
export const REST_BEFORE_RAIN = 30;
export const MAP_SCALE = Math.SQRT2; // 長寬各乘根號二，面積是前版兩倍。
export const WALK_PACE = 0.55; // 前版 1.1 的一半，與造型大小分開。

// 固定的小型試玩地圖；尺寸及天氣秒數是互動展示參數。
export const FRAGMENTS = [
  { x: -9, z: 7, w: 6, d: 1.4, h: 1.2, angle: 0.28 },
  { x: -2, z: 1, w: 8, d: 2.5, h: 1.8, angle: -0.5 },
  { x: 8, z: 9, w: 6.5, d: 2, h: 1.6, angle: 0.35 },
  { x: 12, z: -6, w: 5.8, d: 2.4, h: 1.2, angle: -0.35 },
  { x: -12, z: -8, w: 5.5, d: 2, h: 1.8, angle: 0.42 },
  { x: -2, z: -10, w: 6.3, d: 3.8, h: 0.6, bottom: 1.3, angle: 0.1 },
  { x: -21, z: 1, w: 9, d: 1.6, h: 1.1, angle: -0.4 },
  { x: -22, z: -15, w: 5.5, d: 1.7, h: 0.85, angle: 0.65 },
  { x: 22, z: 10, w: 8, d: 2, h: 1.4, angle: -0.5 },
  { x: 23, z: -18, w: 6.5, d: 2.2, h: 0.9, angle: 0.35 },
  { x: 1, z: 20, w: 9, d: 1.6, h: 1.1, angle: -0.2 },
  { x: 8, z: -20, w: 6, d: 1.4, h: 1.2, angle: 0.8 },
  { x: -21, z: -5, w: 6.3, d: 3.8, h: 0.5, bottom: 1.3, angle: 0.4 },
];
function localPoint(p, x, z) {
  const dx = x - p.x, dz = z - p.z, c = Math.cos(p.angle), s = Math.sin(p.angle);
  return { x: dx * c + dz * s, z: -dx * s + dz * c };
}
export function inFragment(p, x, z, padding = 0) {
  const q = localPoint(p, x, z);
  return Math.abs(q.x) < p.w / 2 + padding && Math.abs(q.z) < p.d / 2 + padding;
}

export class ExplorationSession {
  constructor(seed = 415,{practice=false}={}) {
    if (practice) {this.initPractice(seed);return;}
    this.bounds = { x: 23 * MAP_SCALE, z: 18 * MAP_SCALE };
    this.trees = [];
    this.forests = [{ x: -19, z: -8, rx: 11.5, rz: 14, count: 30 },
      { x: 20, z: 4, rx: 9, rz: 15, count: 28 }];
    this.fragments = FRAGMENTS.map(p => ({ ...p }));
    // 高架碎片的四根斷柱，板下可通過；所有生物只沿地面移動。
    this.obstacles = this.fragments.filter(p => !p.bottom);
    for (const roof of this.fragments.filter(p => p.bottom)) {
      const c = Math.cos(roof.angle), s = Math.sin(roof.angle);
      for (const x of [-2.5, 2.5]) for (const z of [-1.4, 1.4]) this.obstacles.push({
        x: roof.x + x * c - z * s, z: roof.z + x * s + z * c, w: 0.6, d: 0.6, h: roof.bottom, angle: roof.angle, post: true,
      });
    }
    this.pools = [
      { x: -14, z: 9, radius: 0.8, water: 210 },
      { x: 12, z: -11, radius: 0.9, water: 210 },
      { x: 1, z: 14, radius: 0.65, water: 160 },
      { x: -26, z: -19, radius: 0.75, water: 170 },
      { x: 25, z: 16, radius: 0.7, water: 180 },
      { x: -26, z: 15, radius: 0.6, water: 150 },
      { x: -17, z: -4, radius: 0.72, water: 160 },
      { x: 4, z: -20, radius: 0.6, water: 150 },
      { x: 24, z: -1, radius: 0.65, water: 160 },
    ];
    for (const p of this.pools) p.initialWater = p.water;
    this.materials = [{ x: -11.5, z: -6, radius: 3.8 }, { x: 7, z: 6.5, radius: 3.8 },
      { x: -23, z: 3, radius: 3.5 }, { x: 21, z: -15, radius: 3.8 }];
    const forestRandom = seededRandom(seed + 917);
    for (const forest of this.forests) {
      for (let attempt = 0, planted = 0; attempt < 1200 && planted < forest.count; attempt++) {
        const x = forest.x + (forestRandom() * 2 - 1) * forest.rx;
        const z = forest.z + (forestRandom() * 2 - 1) * forest.rz;
        const radius = 0.55 + forestRandom() * 0.35;
        if (((x-forest.x)/forest.rx)**2 + ((z-forest.z)/forest.rz)**2 > 1
          || !this.walkable(x,z,radius+0.6) || Math.hypot(x+17,z-12) < 4
          || this.pools.some(p => Math.hypot(p.x-x,p.z-z) < p.radius+radius+1.3)
          || this.fragments.some(p => inFragment(p,x,z,radius+0.6))
          || this.trees.some(t => Math.hypot(t.x-x,t.z-z) < t.radius+radius+1.6)) continue;
        this.trees.push({ x,z,radius,height:9+forestRandom()*5,angle:forestRandom()*Math.PI*2 }); planted++;
      }
    }
    this.world = createWorld(seed);
    const w = this.world, originalTotal = totalWater(w);
    const originalStones = [...w.stones];
    for (let batch=1;batch<2;batch++) w.stones.push(...originalStones.map((stone,i) => ({ ...stone,
      id:originalStones.length*batch+i,water:0,carrier:null,grab:null,drop:null })));
    w.groundWater = 0;
    w.atmosphere = originalTotal - w.agent.water - this.storedWater();
    w.habitat = this;
    w.stableShell=true;
    w.liquidBody=true;
    Object.assign(w.agent, { x: -17, z: 12, angle: -0.7, distance: 0, speed: 0, event: '水在此暫留。' });
    w.settings.sunlight = 0.14;
    // 兩批7800顆，比11700顆少三分之一；疏密分區不增加水。
    const grid=new StoneGrid();
    for (const stone of w.stones) {
      stone.carrier = stone.grab = stone.drop = null;
      stone.water = 0; stone.patch = -1;
      const mix = stone.id % 10, size = w.random();
      stone.size = mix < 5 ? 0.05 + size*0.065 : mix < 8 ? 0.115 + size*0.075 : 0.19 + size*0.11;
      stone.collisionRadius=rockRadius(stone);
      let placed=false;
      for (let attempt = 0; attempt < 10000; attempt++) {
        stone.x = (w.random() * 2 - 1) * (this.bounds.x - 0.5);
        stone.z = (w.random() * 2 - 1) * (this.bounds.z - 0.5);
        const r=stone.collisionRadius,a=w.agent;
        const clearBelly=Math.hypot((stone.x-a.x)/(.87*a.scale+r+.05),(stone.z-a.z)/(.49*a.scale+r+.05))>1;
        const density=.30+noise(stone.x*.16,stone.z*.16,718)*.70;
        if (w.random()<density && this.walkable(stone.x,stone.z,r) && clearBelly && grid.clearAt(stone,stone.x,stone.z)) {placed=true;break;}
      }
      if (!placed) throw new Error(`石頭 ${stone.id} 找不到安全位置`);
      grid.add(stone);
      for (let i = 0; i < this.materials.length; i++) {
        const m = this.materials[i];
        if (Math.hypot(stone.x - m.x, stone.z - m.z) < m.radius && stone.id % 3 === 0) {
          stone.patch = i + this.pools.length; stone.water = Math.max(0,Math.min(9,w.atmosphere));
          w.atmosphere -= stone.water; break;
        }
      }
    }
    w.picked=w.released=0;
    w.sources = [...this.pools, ...this.materials].map(p => ({ ...p, strength: 1 }));
    this.updateSources(w);
    w.initialWater = totalWater(w);
    this.input = { x: 0, z: 0 };
    this.weather = 'calm'; this.dormantAt = null; this.rainAt = null;
    this.nextDrought = 105 + w.random() * 35;
    this.weatherUntil = Infinity;
    this.pulses = []; this.nextTap = 7; this.nextRainHint=0;
    this.previousPicked = w.picked;
    this.lastDrinkAt=-Infinity;this.touch=null;
  }
  initPractice(seed) {
    this.practice=true;this.bounds={x:6,z:5};this.forests=[];this.trees=[];
    this.fragments=[{x:-.4,z:1,w:.8,d:2.8,h:.9,angle:0}];this.obstacles=[...this.fragments];
    this.pools=[{x:2,z:-2,radius:.9,water:80,initialWater:80}];this.materials=[];
    this.vibrationSource={x:-1.8,z:3.4};
    const w=this.world=createWorld(seed),total=totalWater(w);
    const positions=[[-4,-2],[-3.8,2.8],[-.8,-3.2],[2,-3.4],[3.3,-1],[3.8,1.2],[.2,3.6],[-3.4,-3.5],[4.8,-3]];
    w.stones=w.stones.slice(0,positions.length);
    w.stones.forEach((s,i)=>Object.assign(s,{x:positions[i][0],z:positions[i][1],water:0,patch:-1,
      carrier:null,grab:null,drop:null,retract:null}));
    w.habitat=this;w.stableShell=w.liquidBody=true;w.groundWater=0;
    w.atmosphere=total-w.agent.water-this.storedWater();
    Object.assign(w.agent,{x:-3,z:1,angle:0,distance:0,speed:0,event:'感受濕氣，試著轉身。'});
    w.settings.sunlight=.03;w.picked=w.released=0;
    w.sources=this.pools.map(p=>({...p,strength:1}));this.updateSources(w);w.initialWater=totalWater(w);
    this.input={x:0,z:0};this.weather='calm';this.dormantAt=this.rainAt=null;
    this.nextDrought=this.weatherUntil=Infinity;this.pulses=[];this.nextTap=2;
    this.nextRainHint=0;this.previousPicked=0;this.lastDrinkAt=-Infinity;this.touch=null;
  }
  storedWater() { return this.pools.reduce((n, p) => n + p.water, 0); }
  poolRadius(pool) { return pool.radius * Math.min(1,Math.sqrt(Math.max(0,pool.water)/pool.initialWater)); }
  walkable(x, z, radius = 0.4) {
    return Math.abs(x) < this.bounds.x - radius && Math.abs(z) < this.bounds.z - radius
      && !this.obstacles.some(p => inFragment(p, x, z, radius))
      && !this.trees.some(t => Math.hypot(t.x-x,t.z-z) < t.radius+radius);
  }
  shadeAt(x, z) {
    if (this.fragments.some(p => inFragment(p, x, z, p.bottom ? 0 : 1.3))) return 0.9;
    return this.trees.some(t => Math.hypot(t.x-x,t.z-z) < t.radius+2.2) ? 0.65 : 0;
  }
  humidityAt(w, x, z) {
    let value = this.weather === 'drought' ? 0.08 : 0.23;
    for (const p of this.pools) value += 0.6 * Math.min(1, Math.sqrt(p.water / 100))
      * Math.exp(-((x - p.x) ** 2 + (z - p.z) ** 2) / (2 * (p.radius + 2) ** 2));
    for (let i = 0; i < this.materials.length; i++) {
      const m = this.materials[i], strength = w.sources[i + this.pools.length]?.strength ?? 0;
      value += 0.42 * strength * Math.exp(-((x - m.x) ** 2 + (z - m.z) ** 2) / (2 * m.radius ** 2));
    }
    if (w.settings.rain) value += 0.55;
    return clamp(value, 0, 1);
  }
  updateSources(w) {
    this.pools.forEach((p, i) => { w.sources[i].strength = clamp(Math.sqrt(p.water / 100), 0, 1); });
    this.materials.forEach((p, i) => {
      const remaining = w.stones.reduce((n, s) => n + (s.patch === i + this.pools.length ? s.water : 0), 0);
      w.sources[i + this.pools.length].strength = clamp(remaining / 90, 0, 1);
    });
  }
  precipitate(amount) {
    // 一部分雨水由含水建材保留，其餘回到水窪；不創造水。
    let budget = amount * 0.3;
    for (const s of this.world.stones) {
      if (s.patch < this.pools.length || s.water >= 9 || budget <= 0) continue;
      const n = Math.min(9 - s.water, budget); s.water += n; budget -= n;
    }
    const each = (amount * 0.7 + budget) / this.pools.length;
    for (const p of this.pools) p.water += each;
  }
  absorb(w, a, dt) {
    const rate = (a.phase === 'dormant' ? 14 : 24 * Math.max(0.35, a.scale ** 2)) * dt;
    const take = (reservoir, key, requested) => {
      const n = Math.max(0, Math.min(reservoir[key], requested, w.settings.capacity - a.water));
      reservoir[key] -= n; a.water += n; w.absorbed += n;
      this.recordAbsorption(a,n);
      return n;
    };
    if (w.settings.rain) { w.precipitated += take(w, 'atmosphere', rate); return; }
    const pool = this.pools.find(p => p.water > 0 && Math.hypot(p.x - a.x, p.z - a.z) < this.poolRadius(p) + a.scale * 0.35);
    if (pool) { take(pool, 'water', rate); return; }
    const material = w.stones.find(s => s.water > 0 && !s.carrier
      && Math.hypot(s.x - a.x, s.z - a.z) < a.scale * 0.6 + s.size);
    if (material) take(material, 'water', rate * 0.6);
  }
  recordAbsorption(a,amount) {if (a.id===this.world.agent.id && amount>0) this.lastDrinkAt=this.world.time;}
  moveAgent(w, a, dt) {
    let dx, dz;
    if (a.id === w.agent.id) { dx = this.input.x; dz = this.input.z; }
    else {
      a.noise += (w.random() - 0.5) * dt;
      const l = this.humidityAt(w, a.x + Math.cos(a.angle + 0.5), a.z + Math.sin(a.angle + 0.5));
      const r = this.humidityAt(w, a.x + Math.cos(a.angle - 0.5), a.z + Math.sin(a.angle - 0.5));
      a.angle += ((l - r) * 2 + Math.sin(w.time * 0.15 + a.id) * 0.15) * dt;
      dx = Math.cos(a.angle) * 0.28; dz = Math.sin(a.angle) * 0.28;
    }
    const inputLength = Math.hypot(dx, dz), norm = Math.max(1, inputLength);
    dx /= norm; dz /= norm;
    if (a.id===w.agent.id && Number.isFinite(this.input.heading)) a.angle=this.input.heading;
    else if (inputLength > 0.01) a.angle += shortest(Math.atan2(dz, dx) - a.angle) * Math.min(1, dt * 7);
    updateDeformation(w,a,dt);
    const pace = WALK_PACE * (0.6 + 0.4 * a.scale), radius = 0.43 * a.scale;
    const ox = a.x, oz = a.z, nx = ox + dx * pace * dt, nz = oz + dz * pace * dt;
    // 分軸碰撞讓身體沿水泥邊緣滑動，不穿牆、不爬上去。
    let contactX=0,contactZ=0;
    if (bodyCanOccupy(this,a,nx,oz)) a.x = nx;else if (Math.abs(dx)>.001) contactX=Math.sign(dx);
    if (bodyCanOccupy(this,a,a.x,nz)) a.z = nz;else if (Math.abs(dz)>.001) contactZ=Math.sign(dz);
    if ((contactX||contactZ) && a.id===w.agent.id) {
      const magnitude=Math.hypot(contactX,contactZ);
      const surface=nearestSurfacePoint(this,a)??{x:a.x+contactX/magnitude*radius,z:a.z+contactZ/magnitude*radius};
      this.touch={...surface,born:w.time,strength:1};
    }
    const distance = Math.hypot(a.x - ox, a.z - oz);
    a.speed = distance / dt; a.distance += distance;
    a.velocity={x:(a.x-ox)/dt,z:(a.z-oz)/dt};
    return distance;
  }
  startDrought() {
    if (this.weather === 'drought') return;
    this.weather = 'drought'; this.world.settings.rain = false;
    this.world.settings.sunlight = 3.6; this.weatherUntil = this.world.time + 95;
  }
  startRain() {
    this.weather = 'rain'; this.world.settings.rain = true; this.world.settings.sunlight = 0.04;
    this.rainAt = this.world.time; this.weatherUntil = this.world.time + 48;
  }
  emit(x, z, strength = 1, kind = 'stone') {
    this.pulses.push({ x, z, strength, kind, born: this.world.time });
    if (this.pulses.length > 28) this.pulses.shift();
  }
  step(dt, input = this.input) {
    if (!(dt > 0)) return;
    dt = Math.min(dt, 0.05); this.input = { x: input.x || 0, z: input.z || 0,heading:input.heading };
    const w = this.world;
    if (this.dormantAt !== null && w.time - this.dormantAt >= REST_BEFORE_RAIN - 1e-7 && this.weather !== 'rain') this.startRain();
    else if (this.dormantAt === null && this.weather !== 'calm' && w.time >= this.weatherUntil) {
      if (this.weather === 'drought') this.startRain();
      else { this.weather = 'calm'; w.settings.rain = false; w.settings.sunlight = 0.14; this.nextDrought = w.time + 105 + w.random() * 45; }
    } else if (this.weather === 'calm' && w.time >= this.nextDrought) this.startDrought();
    if (this.weather === 'drought') {
      for (const p of this.pools) {
        const n = Math.min(p.water, dt * 4*(1-.7*this.shadeAt(p.x,p.z))); p.water -= n; w.atmosphere += n;
      }
      for (const s of w.stones) { if (s.water<=0) continue; const n = Math.min(s.water, dt * 0.16*(1-.7*this.shadeAt(s.x,s.z))); s.water -= n; w.atmosphere += n; }
    }
    stepWorld(w, dt);
    if (w.agent.phase === 'dormant') this.dormantAt ??= w.time;
    else this.dormantAt = null;
    if (w.picked > this.previousPicked) this.emit(w.agent.x, w.agent.z, 0.38, 'contact');
    this.previousPicked = w.picked;
    const untilRain=this.dormantAt!==null?REST_BEFORE_RAIN-(w.time-this.dormantAt)
      :this.weather==='drought'?this.weatherUntil-w.time:Infinity;
    if (untilRain>0 && untilRain<5 && w.time>=this.nextRainHint) {
      this.emit(w.agent.x+5,w.agent.z-4,.26,'rain'); this.nextRainHint=w.time+1.3;
    }
    if (w.time >= this.nextTap) {
      const active = !this.practice && w.agents.find(a => a.id !== w.agent.id && a.phase === 'active');
      if (active) this.emit(active.x, active.z, 0.8);
      else this.emit(this.vibrationSource?.x??-2,this.vibrationSource?.z??-8,0.65,'fall');
      this.nextTap = w.time + (this.practice?7:8+w.random()*8);
    }
    if (w.settings.rain && w.random() < dt * 3) this.emit(w.agent.x + (w.random() - 0.5) * 8,
      w.agent.z + (w.random() - 0.5) * 8, 0.22, 'rain');
    this.pulses = this.pulses.filter(p => w.time - p.born < 3);
  }
  get status() {
    const w = this.world;
    return { water: w.agent.water, phase: w.agent.phase, weather: this.weather,
      humidity: this.humidityAt(w, w.agent.x, w.agent.z), cover: shellCoverage(w, w.agent),
      waiting: this.dormantAt === null ? 0 : Math.max(0, REST_BEFORE_RAIN - (w.time - this.dormantAt)),
      totalWater: totalWater(w), scale: bodyScale(w, w.agent) };
  }
}
