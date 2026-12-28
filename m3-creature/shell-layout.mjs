import {rockRadius} from './stone-shape.mjs?v=20261228-fieldbook1';
import {deformAnchor,shapeOf} from './body-deformation.mjs?v=20261228-fieldbook1';

export function anchorPosition(agent,anchor) {
  const c=Math.cos(agent.angle),s=Math.sin(agent.angle);
  const p=deformAnchor(agent,anchor.front,anchor.side);
  return {x:agent.x+c*p.front-s*p.side,z:agent.z+s*p.front+c*p.side,y:.12};
}
export function slotFits(world,agent,stone,slot,checkNeighbours=true,neighbours=world.stones) {
  const d=shapeOf(agent),r=rockRadius(stone)+.006,l=.82*agent.scale-r/d.length,w=.445*agent.scale-r/d.width;
  if (l<=0 || w<=0 || (slot.front/l)**2+(slot.side/w)**2>1) return false;
  if (!checkNeighbours) return true;
  return !neighbours.some(other=>{
    if (other===stone || other.drop) return false;
    const state=other.grab??other.carrier;
    if (state?.ownerId!==agent.id || !state.anchor) return false;
    const p=anchorPosition(agent,slot),q=anchorPosition(agent,state.anchor);
    return Math.hypot(p.x-q.x,p.z-q.z)<r+rockRadius(other)+.006;
  });
}
export function findShellSlot(world,agent,stone) {
  const neighbours=world.stones.filter(other=>(other.grab??other.carrier)?.ownerId===agent.id && !other.drop);
  for (let i=0;i<140;i++) {
    const r=Math.sqrt(i/139),angle=i*2.399963229728653;
    const slot={front:Math.cos(angle)*r*.78*agent.scale,side:Math.sin(angle)*r*.40*agent.scale};
    if (slotFits(world,agent,stone,slot,true,neighbours)) return slot;
  }
  return null;
}
export function findDropSlot(world,agent,stone) {
  const r=rockRadius(stone),c=Math.cos(agent.angle),s=Math.sin(agent.angle),scale=agent.scale,shape=shapeOf(agent);
  const nearby=world.stones.flatMap(other=>{
    if(other===stone||(!other.drop&&(other.carrier||other.grab))) return [];
    const p=other.drop?.to??world.physicalPoses?.get(other.id)??other;
    return Math.hypot(p.x-agent.x,p.z-agent.z)<6+2*r?[{x:p.x,z:p.z,r:rockRadius(other)}]:[];
  });
  const preferred=(stone.carrier?.side??0)*scale*shape.width,gap=r*2+.035;
  for(let row=0;row<6;row++) for(const column of [0,-1,1,-2,2,-3,3]) {
    const back=1.28*scale*shape.length+r+row*gap,side=preferred+column*gap;
    const point={x:agent.x-c*back-s*side,z:agent.z-s*back+c*side};
    const bounds=world.habitat?.bounds??world.bounds;
    if(bounds&&(Math.abs(point.x)>bounds.x-r||Math.abs(point.z)>bounds.z-r)) continue;
    if(world.habitat?.walkable&&!world.habitat.walkable(point.x,point.z,r+.01)) continue;
    if(nearby.some(p=>Math.hypot(p.x-point.x,p.z-point.z)<p.r+r+.016)) continue;
    return point;
  }
  return null;
}
export function pushFromBelly(world,agent,stone) {
  const c=Math.cos(agent.angle),s=Math.sin(agent.angle),dx=stone.x-agent.x,dz=stone.z-agent.z;
  let f=dx*c+dz*s,side=-dx*s+dz*c;
  if (Math.hypot(f,side)<.001) side=stone.id%2?.01:-.01;
  const l=.87*agent.scale+rockRadius(stone)+.04,w=.49*agent.scale+rockRadius(stone)+.04;
  const radius=Math.hypot(f/l,side/w);f/=radius;side/=radius;
  const x=agent.x+c*f-s*side,z=agent.z+s*f+c*side;
  if (!world.habitat || world.habitat.walkable(x,z,rockRadius(stone))) {stone.x=x;stone.z=z;}
}

export class StoneGrid {
  constructor(cell=.7) {this.cell=cell;this.cells=new Map();}
  key(x,z) {return `${Math.floor(x/this.cell)},${Math.floor(z/this.cell)}`;}
  add(stone) {const key=this.key(stone.x,stone.z);if (!this.cells.has(key)) this.cells.set(key,[]);this.cells.get(key).push(stone);}
  neighbours(x,z) {
    const cx=Math.floor(x/this.cell),cz=Math.floor(z/this.cell),result=[];
    for (let i=cx-1;i<=cx+1;i++) for (let j=cz-1;j<=cz+1;j++) result.push(...this.cells.get(`${i},${j}`)??[]);
    return result;
  }
  clearAt(stone,x,z) {const r=rockRadius(stone);return !this.neighbours(x,z).some(s=>Math.hypot(s.x-x,s.z-z)<rockRadius(s)+r+.008);}
}
