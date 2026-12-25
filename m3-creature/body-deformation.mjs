// Local, reversible liquid deformation. No water is added or removed here.
export const REST_SHAPE=Object.freeze({length:1,width:1,height:1,bend:0});
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const shapeOf=a=>a.deformation??REST_SHAPE;
export function sideOffset(a,frontRatio) {
  return shapeOf(a).bend*a.scale*(frontRatio*frontRatio-.2);
}
export function deformAnchor(a,front,side) {
  const d=shapeOf(a),f=front*d.length;
  return {front:f,side:side*d.width+sideOffset(a,front/(.87*a.scale))};
}
export function canonicalPoint(a,x,z) {
  const c=Math.cos(a.angle),s=Math.sin(a.angle),dx=x-a.x,dz=z-a.z,d=shapeOf(a);
  const front=(dx*c+dz*s)/d.length;
  return {front,side:(-dx*s+dz*c-sideOffset(a,front/(.87*a.scale)))/d.width};
}
function rayBox(x,z,dx,dz,p,limit) {
  const c=Math.cos(p.angle??0),s=Math.sin(p.angle??0);
  const origin=[(x-p.x)*c+(z-p.z)*s,-(x-p.x)*s+(z-p.z)*c];
  const direction=[dx*c+dz*s,-dx*s+dz*c],half=[p.w/2,p.d/2];
  let near=0,far=limit;
  for(let k=0;k<2;k++) {
    if(Math.abs(direction[k])<1e-9) {if(Math.abs(origin[k])>half[k]) return limit;}
    else {let a=(-half[k]-origin[k])/direction[k],b=(half[k]-origin[k])/direction[k];
      if(a>b) [a,b]=[b,a];near=Math.max(near,a);far=Math.min(far,b);if(near>far) return limit;}
  }
  return far<0?limit:Math.max(0,near);
}
export function clearance(habitat,a,angle,limit) {
  const dx=Math.cos(angle),dz=Math.sin(angle),bounds=habitat.bounds;let distance=limit;
  if(bounds) {
    if(Math.abs(dx)>1e-9) distance=Math.min(distance,((dx>0?bounds.x:-bounds.x)-a.x)/dx);
    if(Math.abs(dz)>1e-9) distance=Math.min(distance,((dz>0?bounds.z:-bounds.z)-a.z)/dz);
  }
  for(const p of habitat.obstacles??[]) {
    if(Math.hypot(p.x-a.x,p.z-a.z)>Math.hypot(p.w,p.d)/2+limit) continue;
    distance=Math.min(distance,rayBox(a.x,a.z,dx,dz,p,distance));
  }
  for(const t of habitat.trees??[]) {
    const x=a.x-t.x,z=a.z-t.z,b=x*dx+z*dz,c=x*x+z*z-t.radius*t.radius,disc=b*b-c;
    if(c<0) distance=0;
    else if(disc>=0) {const hit=-b-Math.sqrt(disc);if(hit>=0) distance=Math.min(distance,hit);}
  }
  return Math.max(0,distance);
}
export function nearestSurfacePoint(habitat,a) {
  let result=null,distance=Infinity;
  const consider=(x,z)=>{const d=Math.hypot(x-a.x,z-a.z);if(d<distance){distance=d;result={x,z};}};
  for(const p of habitat.obstacles??[]) {
    const c=Math.cos(p.angle??0),s=Math.sin(p.angle??0),dx=a.x-p.x,dz=a.z-p.z;
    const x=clamp(dx*c+dz*s,-p.w/2,p.w/2),z=clamp(-dx*s+dz*c,-p.d/2,p.d/2);
    consider(p.x+c*x-s*z,p.z+s*x+c*z);
  }
  for(const t of habitat.trees??[]){const dx=a.x-t.x,dz=a.z-t.z,d=Math.hypot(dx,dz)||1;
    consider(t.x+dx/d*t.radius,t.z+dz/d*t.radius);}
  const b=habitat.bounds;
  if(b){consider(Math.sign(a.x||1)*b.x,a.z);consider(a.x,Math.sign(a.z||1)*b.z);}
  return result;
}
export function deformationTarget(world,a) {
  const h=world.habitat;if(!h||a.phase==='dormant') return {...REST_SHAPE};
  const scale=Math.max(.02,a.scale);
  let left=clearance(h,a,a.angle+Math.PI/2,.8*scale),right=clearance(h,a,a.angle-Math.PI/2,.8*scale);
  for(const ahead of [-.55,.85]) {
    const p={...a,x:a.x+Math.cos(a.angle)*ahead*scale,z:a.z+Math.sin(a.angle)*ahead*scale};
    if(h.walkable&&!h.walkable(p.x,p.z,.015*scale))continue;
    left=Math.min(left,clearance(h,p,a.angle+Math.PI/2,.8*scale));
    right=Math.min(right,clearance(h,p,a.angle-Math.PI/2,.8*scale));
  }
  const front=clearance(h,a,a.angle,1.25*scale),back=clearance(h,a,a.angle+Math.PI,1.25*scale);
  let width=clamp(Math.min(left,right)/(.53*scale),.58,1),height=1;
  const nearStones=world.contactPhysics?.entries
    ?Array.from(world.contactPhysics.entries.values(),e=>e.stone):world.stones;
  let pressure=0,bend=clamp((left-right)/scale*.12,-.11,.11);
  for(const stone of nearStones) {
    if(stone.carrier||stone.grab||stone.drop||stone.size<.115) continue;
    const dx=stone.x-a.x,dz=stone.z-a.z,forward=dx*Math.cos(a.angle)+dz*Math.sin(a.angle);
    const side=-dx*Math.sin(a.angle)+dz*Math.cos(a.angle);
    const reach=Math.hypot(forward/(.85*scale+stone.size),side/(.48*scale+stone.size));
    if(reach<1.15) {
      const p=clamp((1.15-reach)/.9,0,1);pressure=Math.max(pressure,p);
      bend-=Math.sign(side||1)*p*.09;
    }
  }
  height=1-pressure*.4;
  let length=1/(width*height);
  const endRoom=Math.min(front,back)/(.91*scale);
  if(endRoom<1 && width>.95) {length=clamp(endRoom,.64,1);width=1/(length*height);}
  width=clamp(width,.58,1.65);length=clamp(1/(width*height),.64,2.25);
  height=1/(length*width);
  return {length,width,height,bend:clamp(bend,-.17,.17)};
}
export function updateDeformation(world,a,dt) {
  const held=[];
  if(world.stableShell)for(const stone of world.stones) {
    const state=stone.grab??stone.carrier;
    if(state?.ownerId===a.id&&state.anchor&&!stone.drop)
      held.push({anchor:state.anchor,point:deformAnchor(a,state.anchor.front,state.anchor.side)});
  }
  const target=deformationTarget(world,a),before=shapeOf(a),k=1-Math.exp(-dt*4.5);
  const length=Math.exp(Math.log(before.length)+(Math.log(target.length)-Math.log(before.length))*k);
  const width=Math.exp(Math.log(before.width)+(Math.log(target.width)-Math.log(before.width))*k);
  a.deformation={length,width,height:1/(length*width),bend:before.bend+(target.bend-before.bend)*k};
  // The liquid slides under its load. Keep shell spacing while the footprint
  // changes; the existing controller puts down stones that no longer fit.
  for(const {anchor,point} of held) {
    anchor.front=point.front/length;
    anchor.side=(point.side-sideOffset(a,anchor.front/(.87*a.scale)))/width;
  }
  return a.deformation;
}
export function bodyCanOccupy(habitat,a,x,z) {
  if(!habitat.walkable(x,z,.015*a.scale)) return false;
  const c=Math.cos(a.angle),s=Math.sin(a.angle);
  for(let i=0;i<16;i++) {
    const angle=i*Math.PI/8,p=deformAnchor(a,Math.cos(angle)*.87*a.scale,Math.sin(angle)*.49*a.scale);
    if(!habitat.walkable(x+c*p.front-s*p.side,z+s*p.front+c*p.side,.006*a.scale)) return false;
  }
  return true;
}
