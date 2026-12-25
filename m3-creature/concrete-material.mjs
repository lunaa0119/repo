import * as T from '../m2-species/vendor/three.module.js';
import {noise} from './terrain.mjs?v=20261225-refine8c';
import {indexSurface} from './surface-mesh.mjs?v=20261225-refine8c';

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
  const material=new T.MeshStandardMaterial({map,normalMap,roughnessMap:arm,aoMap:arm,vertexColors:true,
    color:'#d6d4cd',roughness:1,metalness:0,normalScale:new T.Vector2(1.3,1.3),aoMapIntensity:.8,envMapIntensity:.45});
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 vConcretePoint;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvConcretePoint=position;');
    shader.fragmentShader='varying vec3 vConcretePoint;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      // Preserve scan detail without making every surface equally speckled.
      float surfacePatch=.5+.25*sin(vConcretePoint.x*2.2+sin(vConcretePoint.z*3.1))+.25*cos(vConcretePoint.y*4.7-vConcretePoint.z);
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuse*0.42,0.13+surfacePatch*.14);`);
  };
  material.customProgramCacheKey=()=> 'stone-mu-weathered-concrete-v1';return material;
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
    const exposed=1-Math.abs(n.getY(i)),brightness=.88+noise(x*5+z,y*4+z*2,819)*.14;
    c.setRGB(brightness*(1-damp*.19),brightness*(1-damp*.14),brightness*(1-damp*.23));
    c.lerp(new T.Color(.39,.36,.29),damp*stain*.25+exposed*.045);
    colours.set([c.r,c.g,c.b],i*3);
  }
  geo.setAttribute('color',new T.BufferAttribute(colours,3));return indexSurface(geo);
}
