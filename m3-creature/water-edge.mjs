import * as T from '../m2-species/vendor/three.module.js?v=chunks2';
import {groundHeight,noise} from './terrain.mjs?v=20261228-fieldbook1';

// A shallow, terrain-conforming damp margin; no extra water enters the simulation.
export function poolMarginGeometry(pool,radius,index=0) {
  const pos=[],colour=[],indices=[],segments=64,rings=5;
  for(let ring=0;ring<=rings;ring++)for(let j=0;j<=segments;j++){
    const t=ring/rings,a=j/segments*Math.PI*2;
    const edge=.91+Math.sin(a*3+index)*.06+Math.cos(a*7)*.025;
    const r=radius*(edge*.92+t*(.38+noise(Math.cos(a)*3,Math.sin(a)*3,index)*.10));
    const x=pool.x+Math.cos(a)*r,z=pool.z+Math.sin(a)*r;
    pos.push(x,groundHeight(x,z)+.0022,z);
    const alpha=Math.sin(t*Math.PI)**.8*(.15+noise(x*9,z*9,46)*.13);
    colour.push(.18,.18,.19,alpha);
    if(ring<rings&&j<segments){const at=ring*(segments+1)+j;indices.push(at,at+segments+1,at+1,at+1,at+segments+1,at+segments+2);}
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colour,4));g.setIndex(indices);g.computeVertexNormals();return g;
}
export function createPoolMargins(scene,session){
  const material=new T.MeshStandardMaterial({vertexColors:true,transparent:true,roughness:.5,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-1});
  const views=session.pools.map((pool,i)=>{const mesh=new T.Mesh(poolMarginGeometry(pool,session.poolRadius(pool),i),material);
    mesh.receiveShadow=true;mesh.userData.radius=session.poolRadius(pool);scene.add(mesh);return mesh;});
  return {sync(current){current.pools.forEach((pool,i)=>{const mesh=views[i],radius=current.poolRadius(pool);
    mesh.visible=pool.water>1;if(Math.abs(radius-mesh.userData.radius)>.01){mesh.geometry.dispose();mesh.geometry=poolMarginGeometry(pool,radius,i);mesh.userData.radius=radius;}});}};
}
