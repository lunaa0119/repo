import * as T from 'three';
import {grain,relief,groundHeight,groundNormal} from './surface-detail.mjs?v=20261228-fieldbook1';
import {underBody} from './ecosystem.mjs?v=20261228-fieldbook1';

// 嵌入砂土的細礫；只呈現地表，與可搬運的鬆石分開。
export function createGroundGravel(scene,maps,bounds) {
  const tileSize=1.2,across=7,perTile=85,count=across*across*perTile;
  const geometry=new T.IcosahedronGeometry(1,1),p=geometry.attributes.position;
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),r=.83+relief(x*2+11,z*2+y,892)*.3;
    p.setXYZ(i,x*r,y*r*.64,z*r);
  }
  geometry.computeVertexNormals();
  const material=new T.MeshStandardMaterial({...maps,color:'#ffffff',roughness:.96,bumpScale:.0025,envMapIntensity:.5});
  const mesh=new T.InstancedMesh(geometry,material,count),dummy=new T.Object3D(),colour=new T.Color();
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh);
  const palette=['#b3a48a','#c8beaa','#8d8878','#777d76','#d3c9af','#9e8b6e','#6a6d65'];
  const records=Array(count);let tileX=Infinity,tileZ=Infinity,lastX=Infinity,lastZ=Infinity,lastScale=Infinity,priorWorld;
  function fill(cx,cz) {
    let at=0;
    for(let iz=-3;iz<=3;iz++) for(let ix=-3;ix<=3;ix++) for(let j=0;j<perTile;j++,at++) {
      const tx=cx+ix,tz=cz+iz,seed=j*71;
      const x=(tx+grain(tx,tz,seed+19))*tileSize,z=(tz+grain(tx,tz,seed+47))*tileSize;
      const pack=relief(x*.9,z*.9,632),visible=grain(tx,tz,seed+73)<.28+pack*.8;
      const size=.011+grain(tx,tz,seed+113)**2*.047,normal=groundNormal(x,z);
      records[at]={x,z,size,y:groundHeight(x,z)+size*.14,visible:visible&&Math.abs(x)<bounds.x-.04&&Math.abs(z)<bounds.z-.04,
        rotation:new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(normal.x,normal.y,normal.z))
          .multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),grain(tx,tz,seed+83)*Math.PI*2)),
        stretch:.65+grain(tx,tz,seed+101)*.8};
      colour.set(palette[Math.floor(grain(tx,tz,seed+137)*palette.length)%palette.length]);
      colour.multiplyScalar(.85+grain(tx,tz,seed+151)*.22);mesh.setColorAt(at,colour);
    }
    mesh.instanceColor.needsUpdate=true;
  }
  return {sync(world) {
    const a=world.agent,cx=Math.floor(a.x/tileSize),cz=Math.floor(a.z/tileSize),reset=world!==priorWorld;
    const moved=Math.hypot(a.x-lastX,a.z-lastZ)>.035||Math.abs(a.scale-lastScale)>.01;
    if(!reset&&!moved) return;
    if(reset||cx!==tileX||cz!==tileZ) {fill(cx,cz);tileX=cx;tileZ=cz;}
    records.forEach((r,i)=>{
      const fade=r.visible?Math.max(0,Math.min(1,(4.5-Math.hypot(r.x-a.x,r.z-a.z))/.9)):0;
      dummy.position.set(r.x,r.y,r.z);dummy.quaternion.copy(r.rotation);
      const pressed=underBody(a,r.x,r.z,r.size)? .16:1;
      dummy.scale.set(r.size*r.stretch*fade,r.size*fade*pressed,r.size*fade/r.stretch);
      dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate=true;priorWorld=world;lastX=a.x;lastZ=a.z;lastScale=a.scale;
  }};
}
