import * as T from '../m2-species/vendor/three.module.js';

// Poly Haven / Rob Tuytel, Concrete Floor 02 (CC0). Local assets, no runtime CDN.
export function createConcreteMaterial(anisotropy=4) {
  const loader=new T.TextureLoader();
  function texture(file,colour=false) {
    const map=loader.load(new URL(`./assets/materials/concrete-floor-02/${file}`,import.meta.url).href);
    map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=anisotropy;
    map.colorSpace=colour?T.SRGBColorSpace:T.NoColorSpace;
    return map;
  }
  const map=texture('color-2k.jpg',true),normalMap=texture('normal-gl-2k.jpg');
  const arm=texture('ao-rough-metal-2k.jpg');
  return new T.MeshStandardMaterial({map,normalMap,roughnessMap:arm,aoMap:arm,
    color:'#e7e5e1',roughness:1,metalness:0,normalScale:new T.Vector2(.85,.85),aoMapIntensity:.7});
}

// Use one two-unit tile on all faces: extruded side walls otherwise stretch a
// single strip of texture across an entire slab. Geometry and normals stay intact.
export function projectConcreteUV(geometry) {
  const geo=geometry.index?geometry.toNonIndexed():geometry;
  const p=geo.attributes.position,n=geo.attributes.normal,uv=new Float32Array(p.count*2);
  for(let i=0;i<p.count;i+=3) {
    let nx=0,ny=0,nz=0;
    for(let k=0;k<3;k++) {nx+=n.getX(i+k);ny+=n.getY(i+k);nz+=n.getZ(i+k);}
    const ax=Math.abs(nx),ay=Math.abs(ny),az=Math.abs(nz);
    for(let k=0;k<3;k++) {
      const j=i+k,x=p.getX(j),y=p.getY(j),z=p.getZ(j);
      const pair=ay>=ax&&ay>=az?[x,-z]:ax>az?[nx<0?z:-z,y]:[nz<0?-x:x,y];
      uv[j*2]=pair[0]*.5;uv[j*2+1]=pair[1]*.5;
    }
  }
  geo.setAttribute('uv',new T.BufferAttribute(uv,2));
  return geo;
}
