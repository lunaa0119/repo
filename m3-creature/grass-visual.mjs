import * as T from 'three';
import { underBody } from './ecosystem.mjs?v=20261228-fieldbook1';
import { grain, relief, groundHeight } from './surface-detail.mjs?v=20261228-fieldbook1';

// 小草只作為環境視覺；不新增食物來源、物種或水量規則。
export function createGrass(scene, initialWorld) {
  const edge = initialWorld.habitat?.bounds ?? { x: 9.3, z: 6.3 };
  const tufts = [];
  const tuftCount = initialWorld.habitat ? Math.min(540,Math.round(edge.x*edge.z*.64)) : 210;
  for (let i = 0; i < tuftCount * 14 && tufts.length < tuftCount; i++) {
    const x = (grain(i, 12, 113) * 2 - 1) * edge.x, z = (grain(i, 13, 113) * 2 - 1) * edge.z;
    if (initialWorld.habitat && !initialWorld.habitat.walkable(x, z, 0.1)) continue;
    const patch = relief(x * 0.7, z * 0.7, 547);
    const wet = initialWorld.sources.reduce((n, s) => n + Math.exp(-((x - s.x) ** 2 + (z - s.z) ** 2) / (s.radius ** 2)), 0);
    if (grain(i, 14, 113) > 0.1 + patch * 0.42 + wet * 0.3) continue;
    if (initialWorld.stones.some(s => !s.carrier && !s.grab && !s.drop
      && (s.x - x) ** 2 + (s.z - z) ** 2 < (s.size * Math.max(1, s.shape) + 0.055) ** 2)) continue;
    tufts.push({ x, z, seed: i, blades: 4 + Math.floor(grain(i, 15, 113) * 4), flatten: 1 });
  }
  const geometry = new T.BufferGeometry(), vertices = [], uvs = [], indices = [], colours = [];
  for (let j = 0; j <= 5; j++) {
    const t = j / 5, halfWidth = 0.026 * (1 - t) + 0.001;
    const bendX = Math.sin(t * Math.PI * 0.7) * 0.12, bendZ = t * t * 0.09;
    for (const side of [-1, 1]) {
      vertices.push(bendX + side * halfWidth, t, bendZ);
      uvs.push((side + 1) / 2, t);
      colours.push(0.4 + t * 0.55, 0.46 + t * 0.54, 0.3 + t * 0.48);
    }
    if (j < 5) { const k = j * 2; indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new T.Float32BufferAttribute(colours, 3));
  geometry.setIndex(indices); geometry.computeVertexNormals();
  const time = { value: 0 };
  const material = new T.MeshStandardMaterial({ color: '#ffffff', vertexColors: true,
    side: T.DoubleSide, roughness: 0.82, metalness: 0, envMapIntensity: 0.5 });
  material.onBeforeCompile = shader => {
    shader.uniforms.uGrassTime = time;
    shader.vertexShader = 'uniform float uGrassTime;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>',
      `#include <begin_vertex>
       vec2 grassRoot = instanceMatrix[3].xz;
       float bladeTip = position.y * position.y;
       transformed.x += sin(uGrassTime * 1.3 + grassRoot.x * 2.3 + grassRoot.y * 1.7) * 0.055 * bladeTip;
       transformed.z += cos(uGrassTime * 1.1 + grassRoot.y * 1.8) * 0.035 * bladeTip;`);
  };
  material.customProgramCacheKey = () => 'stone-mu-grass-v1';
  const grass = new T.InstancedMesh(geometry, material, tufts.reduce((n, t) => n + t.blades, 0));
  grass.instanceMatrix.setUsage(T.DynamicDrawUsage); grass.receiveShadow = true;
  grass.frustumCulled = false;
  const dummy = new T.Object3D(), colour = new T.Color();
  const palette = ['#6c7642', '#727d48', '#566438', '#858354'];
  let index = 0;
  for (const tuft of tufts) {
    tuft.start = index;
    for (let j = 0; j < tuft.blades; j++, index++) {
      const angle = grain(tuft.seed, j + 1, 190) * Math.PI * 2;
      const radius = grain(tuft.seed, j + 12, 190) * 0.055;
      const x = tuft.x + Math.cos(angle) * radius, z = tuft.z + Math.sin(angle) * radius;
      const height = 0.12 + grain(tuft.seed, j + 24, 190) * 0.17;
      dummy.position.set(x, groundHeight(x, z) - 0.003, z);
      dummy.rotation.set(0, angle, (grain(tuft.seed, j + 36, 190) - 0.5) * 0.3);
      dummy.scale.setScalar(height); dummy.updateMatrix(); grass.setMatrixAt(index, dummy.matrix);
      colour.set(palette[tuft.seed % palette.length]); grass.setColorAt(index, colour);
    }
  }
  const rest = new Float32Array(grass.instanceMatrix.array);
  scene.add(grass);
  let lastTime=0,priorWorld=initialWorld;
  return {
    sync(world) {
      const reset=world!==priorWorld;priorWorld=world;
      const dt=reset?0:Math.max(0,Math.min(.1,world.time-lastTime));lastTime=world.time;
      time.value = world.time;
      let dirty = false;
      if (reset) {grass.instanceMatrix.array.set(rest);dirty=true;}
      for (const tuft of tufts) {
        const target = world.agents.some(a => underBody(a, tuft.x, tuft.z, 0.12)) ? 0.09 : 1;
        if (reset) tuft.flatten=1;
        const next = tuft.flatten + (target - tuft.flatten) * (world.stableShell?1-Math.exp(-dt*(target<1?16:.65)):.18);
        if (Math.abs(next - tuft.flatten) < 0.001) continue;
        tuft.flatten = next;
        for (let j = 0; j < tuft.blades; j++) {
          const at = (tuft.start + j) * 16;
          grass.instanceMatrix.array.set(rest.subarray(at, at + 16), at);
          for (const row of [4, 5, 6]) grass.instanceMatrix.array[at + row] *= next;
        }
        dirty = true;
      }
      if (dirty) grass.instanceMatrix.needsUpdate = true;
    },
  };
}
