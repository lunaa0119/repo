// 只計算畫面的承托與凹陷；不改動行為、水量或石頭的水平座標。
import { stonePosition, BODY_FOOTPRINT } from './ecosystem.mjs?v=20261228-fieldbook1';
import {rockBounds,rockRadius,rockRotation,rotatedRockSamples} from './stone-shape.mjs?v=20261228-fieldbook1';
import {shapeOf,sideOffset} from './body-deformation.mjs?v=20261228-fieldbook1';

export const BODY_PROFILE = Object.freeze({ ...BODY_FOOTPRINT, height: 0.125, floor: 0.008 });
const ease = t => { const p = Math.max(0, Math.min(1, t)); return p * p * (3 - 2 * p); };
const dropStarts = new WeakMap(),grabStarts=new WeakMap();
const flatGround=()=>0;
const frames=new WeakMap();

export function bodyMetrics(world,a) {
  const moving=Math.min(1,Math.max(0,a.speed??0)),load=world.stones.reduce((n,s)=>n+(s.carrier?.ownerId===a.id?s.size*s.size:0),0);
  const stretch=1+moving*(.06+.015*Math.sin(world.time*2.3+a.id));
  const d=shapeOf(a);
  return {length:BODY_PROFILE.length*a.scale*stretch*d.length,width:BODY_PROFILE.width*a.scale/stretch*d.width,
    height:BODY_PROFILE.height*a.scale*(1-Math.min(.12,load*.35))*d.height,floor:BODY_PROFILE.floor*a.scale};
}
function contactFrame(world,groundAt) {
  let frame=frames.get(world);
  if (frame && frame.time===world.time && frame.revision===world.shellRevision && frame.groundAt===groundAt) return frame;
  frame={time:world.time,revision:world.shellRevision,groundAt,agents:new Map()};
  for (const a of world.agents) frame.agents.set(a.id,{metrics:bodyMetrics(world,a),loads:[],groundStones:[]});
  for (const s of world.stones) {
    const owner=s.drop?.ownerId??s.grab?.ownerId??s.carrier?.ownerId,entry=frame.agents.get(owner);
    if (entry) {const a=world.agents.find(a=>a.id===owner);entry.loads.push(shellLoad(s,a,stonePosition(world,s)));}
    else if (world.liquidBody && !s.carrier && !s.grab && !s.drop) {
      const p=world.physicalPoses?.get(s.id)??s,radius=rockRadius(s);
      if (p.y!==undefined && p.y+rockBounds(s).bottom-groundAt(p.x,p.z)>.08) continue;
      for (const a of world.agents) if (Math.hypot(p.x-a.x,p.z-a.z)<.95*a.scale*Math.max(shapeOf(a).length,shapeOf(a).width)+radius*1.5) {
        frame.agents.get(a.id).groundStones.push({x:p.x,z:p.z,radius});
      }
    }
  }
  frames.set(world,frame);return frame;
}
export function membraneHeight(world,a,x,z,groundAt=flatGround) {
  const entry=contactFrame(world,groundAt).agents.get(a.id),m=entry.metrics,c=Math.cos(a.angle),s=Math.sin(a.angle);
  const nx=((x-a.x)*c+(z-a.z)*s)/m.length,nz=(-(x-a.x)*s+(z-a.z)*c-sideOffset(a,nx))/m.width;
  const angle=Math.atan2(nz,nx),ripple=1+.047*Math.sin(angle*5)+.022*Math.sin(angle*9+.4);
  const r2=(nx*nx+nz*nz)/(ripple*ripple);
  if (r2>=1) return groundAt(x,z);
  let dent=0;
  for (const load of entry.loads) dent=Math.max(dent,load.depth*Math.exp(-((x-load.x)**2+(z-load.z)**2)/(load.radius*load.radius)));
  const ground=groundAt(x,z);
  let height=ground+m.floor+Math.max(0,m.height*Math.sqrt(1-r2)-dent);
  for (const stone of entry.groundStones) {
    const ratio=Math.hypot(x-stone.x,z-stone.z)/stone.radius;
    if (ratio>=1.5) continue;
    const thin=groundAt(stone.x,stone.z)+.0014*a.scale;
    const amount=1-ease((ratio-.8)/.7);
    height=Math.min(height,height+(Math.min(height,thin)-height)*amount);
  }
  return height;
}
export function groundStoneTarget(stone,groundAt=flatGround,p=stone) {
  const e=Math.max(.025,stone.size*.4),dx=(groundAt(p.x+e,p.z)-groundAt(p.x-e,p.z))/(2*e);
  const dz=(groundAt(p.x,p.z+e)-groundAt(p.x,p.z-e))/(2*e),l=Math.hypot(dx,1,dz);
  const normal={x:-dx/l,y:1/l,z:-dz/l},rotation=rockRotation(stone,normal),bounds=rockBounds(stone);
  let y=-Infinity,contact={x:p.x,y:groundAt(p.x,p.z),z:p.z};
  for(const v of rotatedRockSamples(stone,rotation)) {
    const h=groundAt(p.x+v.x,p.z+v.z);
    if(h-v.y>y) {y=h-v.y;contact={x:p.x+v.x,y:h,z:p.z+v.z};}
  }
  return {x:p.x,y,z:p.z,rotation,normal,contact,halfHeight:(bounds.top-bounds.bottom)/2};
}
export function stableStoneTarget(world,stone,groundAt=flatGround) {
  const p=stonePosition(world,stone),bounds=rockBounds(stone),restPose=groundStoneTarget(stone,groundAt,p),rest=restPose.y;
  const owner=stone.drop?.ownerId??stone.grab?.ownerId??stone.carrier?.ownerId,a=world.agents.find(a=>a.id===owner);
  let {rotation,contact,normal}=restPose,y=rest;
  if (a && (stone.carrier || stone.grab)) {
    const h=membraneHeight(world,a,p.x,p.z,groundAt),e=.008;
    normal={x:-(membraneHeight(world,a,p.x+e,p.z,groundAt)-membraneHeight(world,a,p.x-e,p.z,groundAt))/(2*e),y:1,
      z:-(membraneHeight(world,a,p.x,p.z+e,groundAt)-membraneHeight(world,a,p.x,p.z-e,groundAt))/(2*e)};
    const length=Math.hypot(normal.x,1,normal.z);normal={x:normal.x/length,y:1/length,z:normal.z/length};
    rotation=rockRotation(stone,normal,(stone.rotation??0)+a.angle);y=-Infinity;
    for (const v of rotatedRockSamples(stone,rotation)) {
      const surface=membraneHeight(world,a,p.x+v.x,p.z+v.z,groundAt),needed=surface-v.y;
      if (needed>y) {y=needed;contact={x:p.x+v.x,y:surface,z:p.z+v.z};}
    }
    y=Math.max(rest,y);
    if (stone.grab) {
      const g=stone.grab,t=g.age/g.duration,from=g.from??stone;
      if(!grabStarts.has(g)) grabStarts.set(g,groundStoneTarget(stone,groundAt,from));
      const begin=grabStarts.get(g),ground=begin.y,high=Math.max(y,groundAt(a.x,a.z)+.38*a.scale-bounds.bottom)+(g.armSlot??0)*.22;
      if (t<.28) {y=ground;rotation=begin.rotation;}
      else if (t<.42) {y=ground+(high-ground)*ease((t-.28)/.14);rotation=begin.rotation;}
      else if (t<.74) y=high;
      else if (t<.9) y=high+(y-high)*ease((t-.74)/.16);
      if (t>=.42 && t<.74) rotation=begin.rotation.clone().slerp(rotation,ease((t-.42)/.32));
    }
  }
  if (stone.drop) {
    const d=stone.drop,t=Math.min(1,d.age/d.landTime);
    if (!dropStarts.has(d)) {
      const held={...stone,drop:null};const start=stableStoneTarget(world,held,groundAt);
      dropStarts.set(d,{y:start.y,rotation:start.rotation,floor:groundStoneTarget(stone,groundAt,d.to),
        high:Math.max(start.y,groundAt(a?.x??p.x,a?.z??p.z)+.42*(a?.scale??1)-bounds.bottom)+(d.armSlot??0)*.22});
    }
    const start=dropStarts.get(d),floor=start.floor.y;
    if (t<.22) y=start.y+(start.high-start.y)*ease(t/.22);
    else if (t<.76) y=start.high;
    else y=start.high+(floor-start.high)*ease((t-.76)/.24);
    rotation=t<.76?start.rotation:start.rotation.clone().slerp(start.floor.rotation,ease((t-.76)/.24));
    contact={x:p.x,y:groundAt(p.x,p.z),z:p.z};
  }
  return {x:p.x,y,z:p.z,rotation,normal,contact,halfHeight:(bounds.top-bounds.bottom)/2};
}

export function bodyHeightAt(agent, x, z) {
  const s = agent.scale, dx = x - agent.x, dz = z - agent.z;
  const localX = (dx * Math.cos(agent.angle) + dz * Math.sin(agent.angle)) / (BODY_PROFILE.length * s);
  const localZ = (-dx * Math.sin(agent.angle) + dz * Math.cos(agent.angle)) / (BODY_PROFILE.width * s);
  const profile = 1 - localX * localX - localZ * localZ;
  return profile > 0 ? (BODY_PROFILE.floor + BODY_PROFILE.height * Math.sqrt(profile)) * s : 0;
}

export function shellLoad(stone, agent, position) {
  const radius = Math.max(0.035, stone.size * 0.93);
  let weight = stone.carrier ? 1 : 0;
  if (stone.grab) weight = ease((stone.grab.age / stone.grab.duration - 0.68) / 0.32);
  if (stone.drop) weight = 1 - ease(stone.drop.age / stone.drop.landTime);
  return { x: position.x, z: position.z, radius,
    depth: Math.min(0.043, 0.016 * stone.size / 0.18*(stone.size>=.19?1.6:1)) * agent.scale * weight };
}

export function shellSupport(world, stone, p, groundAt = () => 0) {
  if (world.stableShell) {
    const owner=stone.drop?.ownerId??stone.grab?.ownerId??stone.carrier?.ownerId,a=world.agents.find(a=>a.id===owner);
    const contact=p.contact??{x:p.x,z:p.z};
    return {y:a?membraneHeight(world,a,contact.x,contact.z,groundAt):groundAt(p.x,p.z),depth:0,ownerId:owner,supported:!!a};
  }
  const owner = stone.drop?.ownerId ?? stone.grab?.ownerId ?? stone.carrier?.ownerId;
  const a = world.agents.find(agent => agent.id === owner);
  const ground = groundAt(p.x, p.z);
  if (!a || a.phase === 'dormant') return { y: ground, depth: 0, ownerId: owner, supported: false };
  // 從石頭底部與靠近本體的一側取樣，讓身體邊緣也能托住部分石底。
  const dx = a.x - p.x, dz = a.z - p.z, distance = Math.hypot(dx, dz) || 1;
  const inset = Math.min(stone.size * 0.55, distance);
  const sample = { x: p.x + dx / distance * inset, z: p.z + dz / distance * inset };
  const height = Math.max(bodyHeightAt(a, p.x, p.z), bodyHeightAt(a, sample.x, sample.z));
  if (!height) return { y: ground, depth: 0, ownerId: owner, supported: false };
  const load = shellLoad(stone, a, p);
  const depression = load.depth * Math.exp(-inset * inset / (load.radius * load.radius));
  return { y: groundAt(a.x, a.z) + height - depression, depth: depression, ownerId: owner, supported: true };
}

export function stoneRenderPose(world, stone, groundAt = () => 0) {
  if (world.stableShell) return world.physicalPoses?.get(stone.id)??stableStoneTarget(world,stone,groundAt);
  const p = stonePosition(world, stone), bounds=rockBounds(stone),halfHeight=(bounds.top-bounds.bottom)*.5;
  const floor = groundAt(p.x, p.z), rest = floor + halfHeight * 0.79;
  let y = rest;
  if (stone.drop) {
    const d = stone.drop, t = Math.max(0, Math.min(1, d.age / d.landTime));
    if (!dropStarts.has(d)) dropStarts.set(d, shellSupport(world, stone, d.from, groundAt).y + halfHeight * 0.9);
    const from = dropStarts.get(d);
    const to = groundAt(d.to.x, d.to.z) + halfHeight * 0.79;
    y = from + (to - from) * ease(t) + Math.sin(t * Math.PI) * 0.035;
  } else if (stone.grab) {
    const g = stone.grab, t = Math.max(0, Math.min(1, (g.age / g.duration - 0.42) / 0.58));
    const support = shellSupport(world, stone, p, groundAt);
    y = rest + (support.y + halfHeight * 0.9 - rest) * ease(t) + Math.sin(t * Math.PI) * 0.1;
  } else if (stone.carrier) {
    y = shellSupport(world, stone, p, groundAt).y + halfHeight * 0.9;
  }
  return { x: p.x, z: p.z, y, halfHeight };
}
