import * as T from 'three';
import {tentaclePaths,quadraticPoint} from './tentacle-motion.mjs?v=20261224-release1';
import {groundHeight} from './surface-detail.mjs?v=20261224-release1';

export function createTentacleRenderer(scene,contact) {
  const segments=14,geometry=new T.CylinderGeometry(1,1,1,8,1,true);
  const material=new T.MeshPhysicalMaterial({color:'#d8c9dc',roughness:.22,transmission:.7,
    thickness:.015,ior:1.34,clearcoat:.75,clearcoatRoughness:.18});
  let capacity=64,mesh;
  function allocate() {
    mesh=new T.InstancedMesh(geometry,material,capacity*segments);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;mesh.castShadow=true;scene.add(mesh);
  }
  allocate();
  const dummy=new T.Object3D(),up=new T.Vector3(0,1,0),delta=new T.Vector3();
  return {sync(world){
    const paths=tentaclePaths(world,contact,groundHeight);
    if (paths.length>capacity) {scene.remove(mesh);mesh.dispose();while(paths.length>capacity) capacity*=2;allocate();}
    mesh.count=paths.length*segments;
    paths.forEach((path,i)=>{
      for (let j=0;j<segments;j++) {
        const p=quadraticPoint(path,j/segments),q=quadraticPoint(path,(j+1)/segments);
        delta.set(q.x-p.x,q.y-p.y,q.z-p.z);const length=delta.length();
        dummy.position.set((p.x+q.x)/2,(p.y+q.y)/2,(p.z+q.z)/2);
        dummy.quaternion.setFromUnitVectors(up,length?delta.divideScalar(length):up);
        const r=path.radius*(1-.6*j/segments);dummy.scale.set(r,Math.max(.0001,length*1.025),r);
        dummy.updateMatrix();mesh.setMatrixAt(i*segments+j,dummy.matrix);
      }
    });mesh.instanceMatrix.needsUpdate=true;
  }};
}
