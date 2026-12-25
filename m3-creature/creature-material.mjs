import * as T from '../m2-species/vendor/three.module.js?v=chunks1';

// 本體和觸手使用同一組紫色、折射與吸收參數，保持透明濕潤的質感。
export function createCreatureMembrane(maps={}) {
  return new T.MeshPhysicalMaterial({...maps,color:'#eee7f7',roughness:.12,bumpScale:.00028,metalness:0,
    transmission:.98,thickness:.075,attenuationColor:'#d9c8ee',attenuationDistance:1.35,
    ior:1.333,clearcoat:.16,clearcoatRoughness:.18,envMapIntensity:.8});
}
