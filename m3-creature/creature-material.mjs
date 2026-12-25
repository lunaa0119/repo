import * as T from '../m2-species/vendor/three.module.js';

// 本體和觸手使用同一組紫色、折射與吸收參數，保持透明濕潤的質感。
export function createCreatureMembrane(maps={}) {
  return new T.MeshPhysicalMaterial({...maps,color:'#bba0df',roughness:.18,bumpScale:.00065,metalness:0,
    transmission:.90,thickness:.10,attenuationColor:'#9055bb',attenuationDistance:.32,
    ior:1.333,clearcoat:.85,clearcoatRoughness:.13,envMapIntensity:1.05});
}
