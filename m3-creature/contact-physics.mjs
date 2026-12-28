import RAPIER from './vendor/rapier-0.21.0/rapier.mjs?v=chunks2';
import {rockSamples,rockBounds,rockRotation,rotatedRockSamples} from './stone-shape.mjs?v=20261228-fieldbook1';
import {stableStoneTarget,groundStoneTarget} from './specimen-contact.mjs?v=20261228-fieldbook1';
import {groundHeight,groundMeshData} from './surface-detail.mjs?v=20261228-fieldbook1';
import {stoneWeight,limitStoneMotion} from './stone-weight.mjs?v=20261228-fieldbook1';
import {canonicalPoint} from './body-deformation.mjs?v=20261228-fieldbook1';

let initialized;
export async function initContactPhysics() {await (initialized??=RAPIER.init());}
const attached=s=>!!(s.carrier||s.grab||s.drop);
const bodyType=s=>attached(s)?RAPIER.RigidBodyType.KinematicPositionBased:
  stoneWeight(s).kind==='large'?RAPIER.RigidBodyType.Fixed:RAPIER.RigidBodyType.Dynamic;

export class ContactPhysics {
  constructor(world) {
    this.source=world;this.engine=new RAPIER.World({x:0,y:-4.5,z:0});this.entries=new Map();
    this.engine.numSolverIterations=10;this.engine.timestep=1/60;
    // Small, thicker stones need sub-millimetre contact tolerance in scene units.
    this.engine.integrationParameters.normalizedAllowedLinearError=.0005;
    this.engine.integrationParameters.normalizedPredictionDistance=.008;
    world.physicalPoses=new Map();world.contactPhysics=this;
    const edge=world.habitat.bounds;
    // 地面高度與畫面共用，不用隱形平板托起石頭。
    const terrain=groundMeshData(edge);
    this.groundCollider=this.engine.createCollider(RAPIER.ColliderDesc.trimesh(terrain.positions,terrain.indices).setFriction(.95));
    for (const sign of [-1,1]) {
      this.engine.createCollider(RAPIER.ColliderDesc.cuboid(.1,.6,edge.z).setTranslation(sign*(edge.x+.1),.5,0));
      this.engine.createCollider(RAPIER.ColliderDesc.cuboid(edge.x,.6,.1).setTranslation(0,.5,sign*(edge.z+.1)));
    }
    for (const p of world.habitat.obstacles) {
      this.engine.createCollider(RAPIER.ColliderDesc.cuboid(p.w/2,p.h/2,p.d/2)
        .setTranslation(p.x,p.h/2,p.z).setRotation({x:0,y:-Math.sin(p.angle/2),z:0,w:Math.cos(p.angle/2)}));
    }
    for (const t of world.habitat.trees) this.engine.createCollider(RAPIER.ColliderDesc.cylinder(t.height/2,t.radius).setTranslation(t.x,t.height/2,t.z));
    this.lastAgents=new Map();this.refreshAt=-Infinity;this.step(0);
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
      const type=bodyType(s),weight=stoneWeight(s);
      const target=type===RAPIER.RigidBodyType.Fixed?groundStoneTarget(s,groundHeight):s.restPose??stableStoneTarget(w,s,groundHeight);
      const desc=(type===RAPIER.RigidBodyType.KinematicPositionBased?RAPIER.RigidBodyDesc.kinematicPositionBased():
        type===RAPIER.RigidBodyType.Fixed?RAPIER.RigidBodyDesc.fixed():RAPIER.RigidBodyDesc.dynamic())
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
    // 水流只對中小石施加有限水平推力，不給本體加會頂走大石的硬殼。
    const drives=w.agents.flatMap(a=>{
      const prior=this.lastAgents.get(a.id);this.lastAgents.set(a.id,{x:a.x,z:a.z});
      if(!prior||dt<=0||a.phase!=='active') return [];
      const dx=(a.x-prior.x)/dt,dz=(a.z-prior.z)/dt,speed=Math.hypot(dx,dz);
      return speed>.005&&speed<1.5?[{a,x:dx/speed,z:dz/speed,speed}]:[];
    });
    const targets=new Map();
    for (const [id,e] of this.entries) {
      const s=e.stone,isAttached=attached(s),type=bodyType(s);
      if (type!==e.type) {
        e.body.setBodyType(type,true);e.body.setLinvel({x:0,y:0,z:0},true);e.body.setAngvel({x:0,y:0,z:0},true);e.type=type;
        if(type===RAPIER.RigidBodyType.Fixed) {
          const rest=groundStoneTarget(s,groundHeight);
          e.body.setTranslation({x:rest.x,y:rest.y,z:rest.z},true);e.body.setRotation(rest.rotation,true);
        }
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
      for(const e of this.entries.values()) {
        if(attached(e.stone)||e.weight.kind==='large') continue;
        const p=e.body.translation();
        for(const drive of drives) {
          const {a}=drive,local=canonicalPoint(a,p.x,p.z),padding=e.stone.size*.7;
          const reach=Math.hypot(local.front/(.87*a.scale+padding),local.side/(.49*a.scale+padding));
          if(reach>=1.12||p.y>groundHeight(p.x,p.z)+.32) continue;
          const overlap=Math.min(1,(1.12-reach)*2.8),v=e.body.linvel();
          const target=Math.min(e.weight.kind==='small'?.6:.3,drive.speed*.9);
          const impulse=e.body.mass()*Math.max(0,target-v.x*drive.x-v.z*drive.z)*overlap*30*dt/steps;
          e.body.applyImpulse({x:drive.x*impulse,y:0,z:drive.z*impulse},true);
        }
      }
      this.engine.timestep=dt/steps;this.engine.step();
      for (const e of this.entries.values()) if (!attached(e.stone)) limitStoneMotion(e.body,e.weight);
    }
    if(steps)this.stabilizeContacts();
    for (const [id,e] of this.entries) {
      const s=e.stone,p=e.body.translation(),q=e.body.rotation(),base=targets.get(id),bounds=rockBounds(s);
      const pose={x:p.x,y:p.y,z:p.z,rotation:{x:q.x,y:q.y,z:q.z,w:q.w},halfHeight:(bounds.top-bounds.bottom)/2,
        contact:base?.contact,normal:base?.normal??{x:0,y:1,z:0}};
      if (!attached(s)) {s.x=p.x;s.z=p.z;s.restPose=pose;}
      w.physicalPoses.set(id,pose);
    }
  }
  stabilizeContacts() {
    const byHandle=new Map([...this.entries.values()].map(e=>[e.collider.handle,e])),pairs=[];
    for(const e of this.entries.values())this.engine.contactPairsWith(e.collider,c=>{
      const other=byHandle.get(c.handle);if(other&&e.stone.id<other.stone.id)pairs.push([e,other]);
    });
    const movable=e=>e.type===RAPIER.RigidBodyType.Dynamic&&!attached(e.stone);
    const shift=(e,n,amount)=>{
      if(!amount)return;const p=e.body.translation(),x=p.x+n.x*amount,z=p.z+n.z*amount;
      let floor=-Infinity;
      for(const v of rotatedRockSamples(e.stone,e.body.rotation()))floor=Math.max(floor,groundHeight(x+v.x,z+v.z)-v.y);
      e.body.setTranslation({x,y:Math.max(floor,p.y+n.y*amount),z},true);
    };
    // Positional stabilization only for existing contact pairs. No new impulse,
    // no moving a fixed/held stone, and no all-pairs scan of the whole map.
    for(let pass=0;pass<2;pass++){
      for(const [a,b]of pairs){
        const ma=movable(a),mb=movable(b);if(!ma&&!mb)continue;
        const c=a.collider.contactCollider(b.collider,.002);if(!c||c.distance>=-.0015)continue;
        const depth=Math.min(.012,-c.distance-.001),n=c.normal1;
        let wa=ma?1/Math.max(.0001,a.body.mass()):0,wb=mb?1/Math.max(.0001,b.body.mass()):0;
        // Correct a resting stack upward rather than pushing its base into soil.
        if(ma&&mb&&Math.abs(n.y)>.65){if(n.y>0)wa=0;else wb=0;}
        const total=wa+wb;if(!total)continue;
        shift(a,n,-depth*wa/total);shift(b,n,depth*wb/total);
        this.engine.propagateModifiedBodyPositionsToColliders();
      }
    }
  }
  dispose() {this.source.contactPhysics=null;this.source.physicalPoses.clear();this.engine.free();}
}
