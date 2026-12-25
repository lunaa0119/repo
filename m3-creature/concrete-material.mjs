import * as T from '../m2-species/vendor/three.module.js?v=chunks2';
import {noise} from './terrain.mjs?v=20261225-canopy9c';
import {indexSurface} from './surface-mesh.mjs?v=20261225-canopy9c';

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
  for(const detail of [map,normalMap,arm])detail.repeat.set(3,3);
  const material=new T.MeshStandardMaterial({map,normalMap,roughnessMap:arm,aoMap:arm,vertexColors:true,
    color:'#e2e2e2',roughness:1,metalness:0,normalScale:new T.Vector2(.85,.85),aoMapIntensity:.60,envMapIntensity:.65});
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 vConcretePoint;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvConcretePoint=position;');
    shader.fragmentShader='varying vec3 vConcretePoint;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      // Neutral pale mortar; scan luminance still supplies fine mineral variation.
      float mortarLuma=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
      float mortarValue=clamp(.43+(mortarLuma-.2)*.38,.33,.59);
      diffuseColor.rgb=vec3(mortarValue);`);
  };
  material.customProgramCacheKey=()=> 'stone-mu-pale-fine-concrete-v2';return material;
}

// Use one two-unit tile on all faces: extruded side walls otherwise stretch a
// single strip of texture across an entire slab. Geometry and normals stay intact.
export function projectConcreteUV(geometry) {
  const geo=geometry.index?geometry.toNonIndexed():geometry;
  if(geo!==geometry)geometry.dispose();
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
  const colours=new Float32Array(p.count*3),box=new T.Box3().setFromBufferAttribute(p),c=new T.Color();
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const damp=Math.exp(-Math.max(0,y-box.min.y)*4),stain=noise(x*1.7+z*.8,y*2.3,817);
    const exposed=1-Math.abs(n.getY(i)),brightness=.94+noise(x*5+z,y*4+z*2,819)*.07;
    c.setScalar(brightness*(1-damp*.11));
    c.lerp(new T.Color(.52,.52,.52),damp*stain*.10+exposed*.025);
    colours.set([c.r,c.g,c.b],i*3);
  }
  geo.setAttribute('color',new T.BufferAttribute(colours,3));return indexSurface(geo);
}
