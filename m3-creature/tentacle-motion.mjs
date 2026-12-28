import {stoneWeight} from './stone-weight.mjs?v=20261228-fieldbook1';
import {membraneHeight} from './specimen-contact.mjs?v=20261228-fieldbook1';
import {deformAnchor} from './body-deformation.mjs?v=20261228-fieldbook1';

const clamp=t=>Math.max(0,Math.min(1,t));
const ease=t=>{const p=clamp(t);return p*p*(3-2*p);};
export function quadraticPoint(path,t) {
  const u=1-t;
  return {x:u*u*path.start.x+2*u*t*path.control.x+t*t*path.end.x,
    y:u*u*path.start.y+2*u*t*path.control.y+t*t*path.end.y,
    z:u*u*path.start.z+2*u*t*path.control.z+t*t*path.end.z};
}
export function tentaclePaths(world,contact,groundAt=()=>0) {
  const paths=[];
  function point(a,front,side,y) {
    return {x:a.x+Math.cos(a.angle)*front-Math.sin(a.angle)*side,y,
      z:a.z+Math.sin(a.angle)*front+Math.cos(a.angle)*side};
  }
  function root(a,front,side) {
    const local=deformAnchor(a,front*a.scale,side*a.scale),p=point(a,local.front,local.side,0);
    p.y=world.liquidBody?Math.max(groundAt(p.x,p.z)+.001*a.scale,membraneHeight(world,a,p.x,p.z,groundAt)-.006*a.scale)
      :groundAt(a.x,a.z)+.045*a.scale;
    return p;
  }
  function add(a,start,end,reach) {
    paths.push({start,end,control:{x:(start.x+end.x)/2,y:Math.max(start.y,end.y)+.10*a.scale*ease(reach),
      z:(start.z+end.z)/2},radius:.012*1.25*a.scale,task:true,ownerId:a.id});
  }
  for (const a of world.agents) {
    if (a.phase!=='active') continue;
    const actions=world.stones.filter(s=>(s.grab??s.drop??s.retract)?.ownerId===a.id);
    for (const stone of actions) {
      const state=stone.grab??stone.drop??stone.retract,rear=!!stone.drop;
      const retract=!!stone.retract&&!stone.grab&&!stone.drop,weight=stoneWeight(stone);
      const reach=retract?1-clamp(state.age/state.duration):rear?1-clamp((state.age-state.landTime)/(state.duration-state.landTime))
        :clamp(state.age/(state.duration*(state.contactFraction??.42)));
      if (reach<=.001) continue;
      const target=contact(world,stone),hands=weight.hands;
      for (let hand=0;hand<hands;hand++) {
        const spread=hands===1?0:(hand/(hands-1)-.5);
        const offset=[-.12,0,.12,-.06,.06,.18][(state.armSlot??1)%6];
        const start=root(a,(rear?-.46:state.anchorFront??.43)+spread*.14+offset*.4,
          Math.sign(state.side||1)*(.24+spread*.12)+offset*.35);
        const goal={x:target.x-Math.sin(a.angle)*spread*stone.size*.65,
          y:target.y,z:target.z+Math.cos(a.angle)*spread*stone.size*.65};
        const t=ease(reach),end={x:start.x+(goal.x-start.x)*t,y:start.y+(goal.y-start.y)*t,z:start.z+(goal.z-start.z)*t};
        add(a,start,end,reach);
      }
    }
  }
  return paths;
}
