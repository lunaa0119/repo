import * as T from 'three';
import {groundHeight,groundNormal,grain,softContactTexture} from './surface-detail.mjs?v=20261228-fieldbook1';

// 有限的視覺紀錄，不新增水量、不消耗生態模型的亂數。
export function createHabitatFeedback(scene) {
  const dummy=new T.Object3D(),up=new T.Vector3(0,1,0),normal=new T.Vector3();
  function pool(count,geometry,material) {
    const fades=new T.InstancedBufferAttribute(new Float32Array(count),1);
    geometry.setAttribute('aFade',fades);
    material.onBeforeCompile=shader=>{
      shader.vertexShader='attribute float aFade; varying float vFade;\n'+shader.vertexShader;
      shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvFade=aFade;');
      shader.fragmentShader='varying float vFade;\n'+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.a*=vFade;');
    };
    material.customProgramCacheKey=()=> 'stone-mu-trace-fade-v1';
    const mesh=new T.InstancedMesh(geometry,material,count),records=Array(count).fill(null);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;mesh.renderOrder=2;
    for (let i=0;i<count;i++) {dummy.scale.setScalar(0);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);}
    scene.add(mesh);let cursor=0;
    return {records,add(record){record.normal=groundNormal(record.x,record.z);records[cursor]=record;cursor=(cursor+1)%count;},clear(){records.fill(null);},sync(time,rain){
      records.forEach((r,i)=>{
        const age=r?Math.max(0,time-r.born):Infinity;
        if (!r||age>=r.life) {fades.setX(i,0);return;}
        const progress=age/r.life,growth=r.ripple?.35+progress*1.5:1;
        dummy.position.set(r.x,r.y,r.z);normal.set(r.normal.x,r.normal.y,r.normal.z);
        dummy.quaternion.setFromUnitVectors(up,normal).multiply(new T.Quaternion().setFromAxisAngle(up,-r.angle));
        dummy.scale.set(r.sx*growth,1,r.sz*growth);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
        r.fade=Math.min(r.fade??1,(1-progress)**(r.ripple?1:rain?3:1.5));
        fades.setX(i,r.opacity*r.fade);
      });fades.needsUpdate=true;mesh.instanceMatrix.needsUpdate=true;
    }};
  }
  const trails=pool(320,new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),new T.MeshBasicMaterial({
    color:'#1e2723',map:softContactTexture(),transparent:true,opacity:.44,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));
  const ripples=pool(64,new T.RingGeometry(.91,1,48).rotateX(-Math.PI/2),new T.MeshBasicMaterial({
    color:'#b9d0c6',transparent:true,opacity:.4,depthWrite:false}));
  let priorWorld=null,last=new Map(),nextWater=0,nextRain=0;
  return {sync(session){
    const w=session.world,t=w.time;
    if (priorWorld!==w) {trails.clear();ripples.clear();last=new Map();nextWater=nextRain=0;priorWorld=w;}
    for (const a of w.agents) {
      const p=last.get(a.id);
      if (!p) {last.set(a.id,{x:a.x,z:a.z});continue;}
      if (a.phase!=='active'||Math.hypot(a.x-p.x,a.z-p.z)<.16*a.scale) continue;
      const wet=session.humidityAt(w,a.x,a.z);
      trails.add({x:a.x,z:a.z,y:groundHeight(a.x,a.z)+.004,angle:a.angle,sx:.95*a.scale,sz:.7*a.scale,
        born:t,life:60,opacity:.18+wet*.65});last.set(a.id,{x:a.x,z:a.z});
      if (t>=nextWater) {
        const water=session.pools.find(q=>q.water>1 && Math.hypot(q.x-a.x,q.z-a.z)<session.poolRadius(q)*.85);
        if (water) {ripples.add({x:a.x,z:a.z,y:groundHeight(a.x,a.z)+.018,angle:0,sx:.25,sz:.25,born:t,life:2.2,opacity:.8,ripple:true});nextWater=t+.65;}
      }
    }
    if (w.settings.rain&&t>=nextRain) {
      const tick=Math.floor(t*4),p=session.pools[tick%session.pools.length],r=session.poolRadius(p);
      if (p.water>1) {const angle=grain(tick,7)*Math.PI*2,d=Math.sqrt(grain(tick,8))*r*.7;
        const x=p.x+Math.cos(angle)*d,z=p.z+Math.sin(angle)*d;
        ripples.add({x,z,y:groundHeight(x,z)+.019,angle:0,sx:.12,sz:.12,born:t,life:1.3,opacity:.7,ripple:true});}
      nextRain=t+.25;
    }
    trails.sync(t,w.settings.rain);ripples.sync(t,false);
  }};
}
