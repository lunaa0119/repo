import RAPIER from './vendor/rapier-0.21.0/rapier.mjs';
import {rockSamples,rockBounds,rockRotation} from './stone-shape.mjs?v=20261224-release1';
import {stableStoneTarget} from './specimen-contact.mjs?v=20261224-release1';
import {groundHeight} from './surface-detail.mjs?v=20261224-release1';
import {stoneWeight,limitStoneMotion} from './stone-weight.mjs?v=20261224-release1';

let initialized;
export async function initContactPhysics() {await (initialized??=RAPIER.init());}
const attached=s=>!!(s.carrier||s.grab||s.drop);

export class ContactPhysics {
  constructor(world) {
    this.source=world;this.engine=new RAPIER.World({x:0,y:-4.5,z:0});this.entries=new Map();
    this.engine.numSolverIterations=8;this.engine.timestep=1/60;
    world.physicalPoses=new Map();world.contactPhysics=this;
    const edge=world.habitat.bounds;
    // 地面高度與畫面共用，不用隱形平板托起石頭。
    const vertices=[],indices=[],nx=130,nz=102;
    for (let z=0;z<=nz;z++) for (let x=0;x<=nx;x++) {
      const px=(x/nx*2-1)*edge.x,pz=(z/nz*2-1)*edge.z;vertices.push(px,groundHeight(px,pz),pz);
      if (x<nx&&z<nz) {const i=z*(nx+1)+x;indices.push(i,i+nx+1,i+1,i+1,i+nx+1,i+nx+2);}
    }
    this.engine.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array(vertices),new Uint32Array(indices)).setFriction(.9));
    for (const sign of [-1,1]) {
      this.engine.createCollider(RAPIER.ColliderDesc.cuboid(.1,.6,edge.z).setTranslation(sign*(edge.x+.1),.5,0));
      this.engine.createCollider(RAPIER.ColliderDesc.cuboid(edge.x,.6,.1).setTranslation(0,.5,sign*(edge.z+.1)));
    }
    for (const p of world.habitat.obstacles) {
      this.engine.createCollider(RAPIER.ColliderDesc.cuboid(p.w/2,p.h/2,p.d/2)
        .setTranslation(p.x,p.h/2,p.z).setRotation({x:0,y:-Math.sin(p.angle/2),z:0,w:Math.cos(p.angle/2)}));
    }
    for (const t of world.habitat.trees) this.engine.createCollider(RAPIER.ColliderDesc.cylinder(t.height/2,t.radius).setTranslation(t.x,t.height/2,t.z));
    this.refreshAt=-Infinity;this.step(0);
  }
  refresh() {
    const w=this.source,a=w.agent,near=[];
    for (const s of w.stones) {
      const d=(s.x-a.x)**2+(s.z-a.z)**2;
      if (attached(s)||d<49) near.push({s,d:attached(s)?-1:d});
    }
    near.sort((a,b)=>a.d-b.d);
    const keep=new Set(near.slice(0,640).map(p=>p.s.id));
    for (const [id,e] of this.entries) if (!keep.has(id)) {
      const pose=this.source.physicalPoses.get(id);
      if (pose) {e.stone.x=pose.x;e.stone.z=pose.z;e.stone.restPose=pose;}
      this.engine.removeRigidBody(e.body);this.entries.delete(id);w.physicalPoses.delete(id);
    }
    for (const {s} of near.slice(0,640)) if (!this.entries.has(s.id)) {
      const target=s.restPose??stableStoneTarget(w,s,groundHeight),type=attached(s)?RAPIER.RigidBodyType.KinematicPositionBased:RAPIER.RigidBodyType.Dynamic,weight=stoneWeight(s);
      const desc=(attached(s)?RAPIER.RigidBodyDesc.kinematicPositionBased():RAPIER.RigidBodyDesc.dynamic())
        .setTranslation(target.x,target.y,target.z).setRotation(target.rotation).setLinearDamping(weight.linear).setAngularDamping(weight.angular).setCcdEnabled(true);
      const body=this.engine.createRigidBody(desc),points=new Float32Array(rockSamples(s).flatMap(p=>[p.x,p.y,p.z]));
      const collider=RAPIER.ColliderDesc.convexHull(points);
      if (!collider) {this.engine.removeRigidBody(body);continue;}
      const shape=this.engine.createCollider(collider.setFriction(weight.friction).setRestitution(weight.restitution).setDensity(weight.density).setContactSkin(.0005),body);
      this.entries.set(s.id,{stone:s,body,collider:shape,type,weight});
    }
    this.refreshAt=w.time;
  }
  step(dt) {
    const w=this.source;
    if (w.time-this.refreshAt>.25 || !this.entries.size) this.refresh();
    // 液態本體沒有推擠地面石頭的剛體外殼；承托交給共用膜面與主動吸附。
    const targets=new Map();
    for (const [id,e] of this.entries) {
      const s=e.stone,isAttached=attached(s),type=isAttached?RAPIER.RigidBodyType.KinematicPositionBased:RAPIER.RigidBodyType.Dynamic;
      if (type!==e.type) {
        e.body.setBodyType(type,true);e.body.setLinvel({x:0,y:0,z:0},true);e.body.setAngvel({x:0,y:0,z:0},true);e.type=type;
      }
      if (isAttached) targets.set(id,stableStoneTarget(w,s,groundHeight));
    }
    const steps=dt>0?Math.max(1,Math.round(dt*60)):0;
    for (let i=0;i<steps;i++) {
      for (const [id,target] of targets) {
        const body=this.entries.get(id).body;
        body.setNextKinematicTranslation({x:target.x,y:target.y,z:target.z});body.setNextKinematicRotation(target.rotation);
      }
      for (const e of this.entries.values()) if (!attached(e.stone)) limitStoneMotion(e.body,e.weight);
      this.engine.timestep=dt/steps;this.engine.step();
      for (const e of this.entries.values()) if (!attached(e.stone)) limitStoneMotion(e.body,e.weight);
    }
    for (const [id,e] of this.entries) {
      const s=e.stone,p=e.body.translation(),q=e.body.rotation(),base=targets.get(id),bounds=rockBounds(s);
      const pose={x:p.x,y:p.y,z:p.z,rotation:{x:q.x,y:q.y,z:q.z,w:q.w},halfHeight:(bounds.top-bounds.bottom)/2,
        contact:base?.contact,normal:base?.normal??{x:0,y:1,z:0}};
      if (!attached(s)) {s.x=p.x;s.z=p.z;s.restPose=pose;}
      w.physicalPoses.set(id,pose);
    }
  }
  dispose() {this.source.contactPhysics=null;this.source.physicalPoses.clear();this.engine.free();}
}
