// Same licensed vendor exports; original bytes retained in index.source.mjs.
import {loadChunkedModule} from '../../../m2-species/vendor/chunked-module.mjs?v=gzip2';
const vendor=typeof window==='undefined'
 ? await import('./index.source.mjs')
 : await loadChunkedModule(new URL('./bvh-parts/manifest-gzip2.json',import.meta.url));
export const {AVERAGE,BVH,BVHHelper,BVHShaderGLSL,CENTER,CONTAINED,ExtendedTriangle,FloatVertexAttributeTexture,GeometryBVH,INTERSECTED,IntVertexAttributeTexture,LineBVH,LineLoopBVH,LineSegmentsBVH,MeshBVH,MeshBVHUniformStruct,NOT_INTERSECTED,ObjectBVH,OrientedBox,PointsBVH,REVISION,SAH,SKIP_GENERATION,STOP_TRAVERSAL,SkinnedMeshBVH,StaticGeometryGenerator,UIntVertexAttributeTexture,VertexAttributeTexture,acceleratedRaycast,computeBatchedBoundsTree,computeBoundsTree,disposeBatchedBoundsTree,disposeBoundsTree,estimateMemoryInBytes,generateIndirectBuffer,getBVHExtremes,getJSONStructure,getTriangleHitPointInfo,shaderDistanceFunction,shaderIntersectFunction,shaderStructs,validateBounds}=vendor;
