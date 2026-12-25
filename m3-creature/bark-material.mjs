import * as T from '../m2-species/vendor/three.module.js?v=chunks2';

export function createBarkMaterial(anisotropy=4) {
  const loader=new T.TextureLoader();
  function texture(file,colour=false){
    const map=loader.load(new URL(`./assets/materials/bark-brown-02/${file}`,import.meta.url).href);
    map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(2,1.05);map.anisotropy=anisotropy;
    map.colorSpace=colour?T.SRGBColorSpace:T.NoColorSpace;return map;
  }
  const map=texture('color-2k.jpg',true),normalMap=texture('normal-gl-1k.jpg');
  const arm=texture('ao-rough-metal-1k.jpg'),height=texture('height-2k.jpg');
  return new T.MeshStandardMaterial({map,normalMap,aoMap:arm,roughnessMap:arm,
    displacementMap:height,displacementScale:.055,displacementBias:-.0275,
    color:'#f3f0ed',roughness:.96,metalness:0,normalScale:new T.Vector2(1,1),aoMapIntensity:.60});
}
