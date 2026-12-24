import RAPIER from './vendor/rapier-0.21.0/rapier.mjs';
import {rockSamples,rockBounds,rockRotation} from './stone-shape.mjs?v=20261224-contact5';
import {stableStoneTarget,membraneHeight,bodyMetrics} from './specimen-contact.mjs?v=20261224-contact5';
import {groundHeight} from './surface-detail.mjs?v=20261224-contact5';

let initialized;
export async function initContactPhysics() {await (initialized??=RAPIER.init());}
const attached=s=>!!(s.carrier||s.grab||s.drop);

export class ContactPhysics {
  constructor(world) {
    this.source=world;this.engine=new RAPIER.World({x:0,y:-4.5,z:0});this.entries=new Map();this.bodies=new Map();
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
      const target=s.restPose??stableStoneTarget(w,s,groundHeight),type=attached(s)?RAPIER.RigidBodyType.KinematicPositionBased:RAPIER.RigidBodyType.Dynamic;
      const desc=(attached(s)?RAPIER.RigidBodyDesc.kinematicPositionBased():RAPIER.RigidBodyDesc.dynamic())
        .setTranslation(target.x,target.y,target.z).setRotation(target.rotation).setLinearDamping(2.5).setAngularDamping(3.5).setCcdEnabled(true);
      const body=this.engine.createRigidBody(desc),points=new Float32Array(rockSamples(s).flatMap(p=>[p.x,p.y,p.z]));
      const collider=RAPIER.ColliderDesc.convexHull(points);
      if (!collider) {this.engine.removeRigidBody(body);continue;}
      const shape=this.engine.createCollider(collider.setFriction(.95).setRestitution(.015).setDensity(1).setContactSkin(.0005),body);
      this.entries.set(s.id,{stone:s,body,collider:shape,type,angularRest:0});
    }
    this.refreshAt=w.time;
  }
  bodySurface(a) {
    const w=this.source,m=bodyMetrics(w,a),verts=[],indices=[],rings=9,sectors=32,c=Math.cos(a.angle),s=Math.sin(a.angle);
    for (let ring=0;ring<=rings;ring++) for (let j=0;j<sectors;j++) {
      const angle=j/sectors*Math.PI*2,r=ring/rings,ripple=1+.047*Math.sin(angle*5)+.022*Math.sin(angle*9+.4);
      const x=Math.cos(angle)*r*m.length*ripple,z=Math.sin(angle)*r*m.width*ripple;
      const wx=a.x+c*x-s*z,wz=a.z+s*x+c*z;
      verts.push(x,membraneHeight(w,a,wx,wz,groundHeight)-groundHeight(a.x,a.z),z);
      if (ring<rings) {const i=ring*sectors+j,n=ring*sectors+(j+1)%sectors;
        indices.push(i,n,i+sectors,n,n+sectors,i+sectors);}
    }
    return {verts:new Float32Array(verts),indices:new Uint32Array(indices)};
  }
  syncBodies() {
    const w=this.source,a=w.agent;
    for (const agent of w.agents) {
      if (agent.phase==='dormant'||Math.hypot(agent.x-a.x,agent.z-a.z)>10) continue;
      const surface=this.bodySurface(agent);
      let entry=this.bodies.get(agent.id);
      if (!entry) {
        const body=this.engine.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(agent.x,groundHeight(agent.x,agent.z),agent.z));
        const collider=this.engine.createCollider(RAPIER.ColliderDesc.trimesh(surface.verts,surface.indices).setFriction(.7).setContactSkin(.0005),body);
        entry={body,collider};this.bodies.set(agent.id,entry);
      } else entry.collider.setShape(new RAPIER.TriMesh(surface.verts,surface.indices));
      entry.body.setNextKinematicTranslation({x:agent.x,y:groundHeight(agent.x,agent.z),z:agent.z});
      entry.body.setNextKinematicRotation({x:0,y:-Math.sin(agent.angle/2),z:0,w:Math.cos(agent.angle/2)});
    }
    for (const [id,e] of this.bodies) if (!w.agents.some(b=>b.id===id&&b.phase==='active'&&Math.hypot(b.x-a.x,b.z-a.z)<=10)) {
      this.engine.removeRigidBody(e.body);this.bodies.delete(id);
    }
  }
  step(dt) {
    const w=this.source;
    if (w.time-this.refreshAt>.25 || !this.entries.size) this.refresh();
    this.syncBodies();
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
      this.engine.timestep=dt/steps;this.engine.step();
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
