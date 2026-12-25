import * as T from '../m2-species/vendor/three.module.js?v=chunks2';
import {computeBoundsTree,disposeBoundsTree,acceleratedRaycast,SAH} from './vendor/three-mesh-bvh-0.10.1/index.mjs?v=gzip2';

let installed=false;
// Only call this for immutable geometry. Liquid bodies and moving leaf vertices
// retain ordinary ray queries. InstancedMesh keeps its own instance traversal.
export function accelerateStaticGeometry(geometry) {
  if(!installed){T.Mesh.prototype.raycast=acceleratedRaycast;installed=true;}
  if(!geometry.boundsTree){computeBoundsTree.call(geometry,{strategy:SAH,maxLeafSize:12});
    geometry.addEventListener('dispose',()=>disposeBoundsTree.call(geometry));}
  return geometry;
}
