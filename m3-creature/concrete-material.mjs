import * as T from '../m2-species/vendor/three.module.js?v=chunks2';
import {noise} from './terrain.mjs?v=20261228-journal2';
import {indexSurface} from './surface-mesh.mjs?v=20261228-journal2';
import {fractureDistance} from './concrete-surface.mjs?v=20261228-journal2';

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
    shader.vertexShader='attribute float mossAmount; varying float vMossAmount; varying vec3 vConcretePoint; varying vec3 vConcreteNormal;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvConcretePoint=position;vConcreteNormal=normal;vMossAmount=mossAmount;');
    shader.fragmentShader=`varying float vMossAmount; varying vec3 vConcretePoint; varying vec3 vConcreteNormal;
      vec2 mortarHash(vec2 p){return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453);}
      float mortarPores(vec2 p){vec2 cell=floor(p),f=fract(p),rnd=mortarHash(cell);
        float d=length(f-(.24+rnd*.52)),radius=.065+rnd.x*.10,aa=max(.012,fwidth(d));
        return (1.-smoothstep(radius-aa,radius+aa,d))*step(.77,rnd.y);}
      `+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      // Neutral pale mortar; scan luminance still supplies fine mineral variation.
      float mortarLuma=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
      float mortarValue=clamp(.27+(mortarLuma-.2)*.40,.18,.43);
      vec3 faceNormal=abs(normalize(vConcreteNormal));
      vec2 mortarUV=faceNormal.y>=max(faceNormal.x,faceNormal.z)?vConcretePoint.xz:
        (faceNormal.x>faceNormal.z?vConcretePoint.zy:vConcretePoint.xy);
      float tinyPores=mortarPores(mortarUV*105.)*.75+mortarPores(mortarUV*49.+7.)*.25;
      vec2 mossCell=mortarHash(floor(mortarUV*87.));
      float mossFine=.45+.55*mossCell.x;
      float surfaceMoss=clamp(vMossAmount*mossFine*1.8,0.,.90);
      vec3 mossColour=mix(vec3(.070,.084,.049),vec3(.135,.153,.095),mossCell.y);
      diffuseColor.rgb=mix(vec3(mortarValue)*(1.-tinyPores*.24),mossColour,surfaceMoss);`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      // Derivative surface gradient gives tiny pores their own grazing-light response.
      float mortarHeight=-tinyPores*.00022+surfaceMoss*mossFine*.00042;
      vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);
      vec3 rx=cross(sy,normal),ry=cross(normal,sx);float mortarDet=dot(sx,rx);
      if(abs(mortarDet)>1.e-12)normal=normalize(abs(mortarDet)*normal-sign(mortarDet)*(dFdx(mortarHeight)*rx+dFdy(mortarHeight)*ry));`);
  };
  material.customProgramCacheKey=()=> 'stone-mu-grey-mortar-grown-moss-v4';return material;
}

// Use one two-unit tile on all faces: extruded side walls otherwise stretch a
// single strip of texture across an entire slab. Geometry and normals stay intact.
export function projectConcreteUV(geometry,{bounds,seed=0,mossAt}={}) {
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
  const colours=new Float32Array(p.count*3),mossAmount=new Float32Array(p.count),box=new T.Box3().setFromBufferAttribute(p),c=new T.Color();
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const damp=Math.exp(-Math.max(0,y-box.min.y)*4),stain=noise(x*1.7+z*.8,y*2.3,817);
    const exposed=1-Math.abs(n.getY(i)),brightness=.94+noise(x*5+z,y*4+z*2,819)*.07;
    c.setScalar(brightness*(1-damp*.11));
    c.lerp(new T.Color(.52,.52,.52),damp*stain*.10+exposed*.025);
    if(bounds&&n.getY(i)>.55){const crack=Math.exp(-((fractureDistance(x,z,bounds,seed)/.026)**2));c.multiplyScalar(1-crack*.30);}
    colours.set([c.r,c.g,c.b],i*3);
    mossAmount[i]=mossAt?mossAt(x,y,z,n.getX(i),n.getY(i),n.getZ(i)):0;
  }
  geo.setAttribute('color',new T.BufferAttribute(colours,3));geo.setAttribute('mossAmount',new T.BufferAttribute(mossAmount,1));return indexSurface(geo);
}
