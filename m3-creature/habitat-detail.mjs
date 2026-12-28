import * as T from 'three';
import { createSurfaceMaps, grain, relief, groundHeight,groundMeshData, softContactTexture } from './surface-detail.mjs?v=20261228-fieldbook1';
import { stoneRenderPose, shellSupport } from './specimen-contact.mjs?v=20261228-fieldbook1';
import { underBody } from './ecosystem.mjs?v=20261228-fieldbook1';
import { createGrass } from './grass-visual.mjs?v=20261228-fieldbook1';
import {rockGeometry,rockBounds,rockRotation,rockScale} from './stone-shape.mjs?v=20261228-fieldbook1';
import {groundStoneTarget} from './specimen-contact.mjs?v=20261228-fieldbook1';
import {createGroundGravel} from './ground-gravel.mjs?v=20261228-fieldbook1';

export function createDetailedHabitat(scene, renderer, stoneCount, initialWorld) {
  const edge = initialWorld.habitat?.bounds ?? { x: 10.2, z: 7.2 };
  const detailed = !!initialWorld.habitat;
  const renderEdge=initialWorld.habitat?.practice?{x:edge.x+18,z:edge.z+18}:edge;
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const soilMaps = createSurfaceMaps('soil', anisotropy);
  const soilMaterial = new T.MeshPhysicalMaterial({ ...soilMaps, roughness: 0.96,vertexColors:true,
    bumpScale: detailed ? 0.008 : 0.014, metalness: 0, clearcoat: 0.1, clearcoatRoughness: 0.35 });
  const wet = { value: 0 }, wetSources = { value: Array.from({ length: 16 }, () => new T.Vector4(0, 0, 1, 0)) };
  soilMaterial.onBeforeCompile = shader => {
    shader.uniforms.uRainWetness = wet; shader.uniforms.uWetSources = wetSources;
    shader.vertexShader = 'varying vec3 vSoilPosition;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvSoilPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = `varying vec3 vSoilPosition;
      uniform float uRainWetness; uniform vec4 uWetSources[16];
      float localWetness(vec4 s) {
        vec2 d = vSoilPosition.xz - s.xy;
        return exp(-dot(d,d) / max(0.1, s.z*s.z*1.4)) * s.w;
      }\n` + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>',
      `#include <color_fragment>
       float regionalMoisture = 0.0;
       for (int i = 0; i < 16; i++) regionalMoisture += localWetness(uWetSources[i]);
       float soilWetness = clamp(0.13 + uRainWetness + 0.45 * regionalMoisture, 0.0, 0.95);
       diffuseColor.rgb *= mix(1.0, 0.61, soilWetness);
       float mossPatch=soilWetness*smoothstep(0.5,0.85,0.5+0.25*sin(vSoilPosition.x*1.4)+0.25*sin(vSoilPosition.z*1.9));
       diffuseColor.rgb*=mix(vec3(1.0),vec3(0.78,1.08,0.64),mossPatch*0.45);
       ${detailed ? 'diffuseColor.rgb *= mix(vec3(1.03, 0.98, 0.9), vec3(0.72, 0.88, 0.79), soilWetness);' : ''}`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>',
      '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.24, soilWetness * 0.85);');
  };
  soilMaterial.customProgramCacheKey = () => `stone-mu-soil-wetness-v3-${detailed}`;
  soilMaps.map.repeat.set(detailed ? renderEdge.x / 2 : edge.x / 10.2, detailed ? renderEdge.z / 2 : edge.z / 7.2);
  soilMaps.bumpMap.repeat.copy(soilMaps.map.repeat); soilMaps.roughnessMap.repeat.copy(soilMaps.map.repeat);
  const data=groundMeshData(renderEdge),geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.BufferAttribute(data.positions,3));
  geometry.setAttribute('uv',new T.BufferAttribute(data.uv,2));geometry.setIndex(new T.BufferAttribute(data.indices,1));
  geometry.computeVertexNormals();
  const soilColours=new Float32Array(data.positions.length),soilColour=new T.Color();
  const forest=initialWorld.habitat?.trees??[],ruins=initialWorld.habitat?.fragments??[];
  for(let i=0;i<data.positions.length/3;i++) {
    const x=data.positions[i*3],y=data.positions[i*3+1],z=data.positions[i*3+2];
    const sediment=.5+.5*Math.sin(x*1.7+z*.82+relief(x*.43,z*.43,404)*5);
    let roots=0,dust=0;
    for(const t of forest)roots=Math.max(roots,Math.exp(-((x-t.x)**2+(z-t.z)**2)/(t.radius+1.1)**2));
    for(const p of ruins){
      if(p.bottom)continue;const dx=x-p.x,dz=z-p.z,c=Math.cos(p.angle),s=Math.sin(p.angle);
      const edge=Math.max(Math.abs(dx*c+dz*s)-p.w*.5,Math.abs(-dx*s+dz*c)-p.d*.5);
      if(edge>0)dust=Math.max(dust,Math.exp(-edge*edge*9));
    }
    const drainage=(1-geometry.attributes.normal.getY(i))*.8+Math.max(0,.03-y)*.7;
    soilColour.setRGB(.91-roots*.10-drainage,.90-roots*.055-drainage,.84-roots*.09-drainage);
    soilColour.lerp(new T.Color(.95,.91,.81),dust*.19).multiplyScalar(.96+sediment*.06);
    soilColours.set([soilColour.r,soilColour.g,soilColour.b],i*3);
  }
  geometry.setAttribute('color',new T.BufferAttribute(soilColours,3));
  const soil = new T.Mesh(geometry, soilMaterial); soil.receiveShadow = true; scene.add(soil);
  const base = new T.Mesh(new T.BoxGeometry(renderEdge.x * 2, 0.42, renderEdge.z * 2),
    new T.MeshStandardMaterial({ color: '#3d352b', roughness: 1 }));
  base.position.y = -0.47; base.receiveShadow = true; scene.add(base);

  // 地面嵌入的砂粒屬於表面細節，不加入可搬動碎石或水量帳本。
  const grit = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0),
    new T.MeshStandardMaterial({ color: '#a39780', roughness: 0.9 }), detailed ? Math.min(5600,Math.round(edge.x*edge.z*8)) : 4200);
  const dummy = new T.Object3D(), colour = new T.Color();
  const gritPositions = [];
  for (let i = 0; i < grit.count; i++) {
    const x = (grain(i, 2, 71) * 2 - 1) * (edge.x - 0.1), z = (grain(i, 3, 71) * 2 - 1) * (edge.z - 0.1);
    const size = 0.009 + grain(i, 4, 71) ** 3 * 0.023;
    dummy.position.set(x, groundHeight(x, z) + size * 0.15, z);
    gritPositions.push({ x, z, size });
    dummy.rotation.set(i, i * 2.4, 0);
    dummy.scale.set(size, size * 0.6, size * 0.8); dummy.updateMatrix(); grit.setMatrixAt(i, dummy.matrix);
    colour.setHSL(0.09 + grain(i, 5) * 0.05, 0.1, 0.23 + grain(i, 6) * 0.15);
    grit.setColorAt(i, colour);
  }
  const gritRest = new Float32Array(grit.instanceMatrix.array), gritCovered = new Uint8Array(grit.count);
  grit.instanceMatrix.setUsage(T.DynamicDrawUsage);
  grit.receiveShadow = true; scene.add(grit);
  const grass = createGrass(scene, initialWorld);

  const rockMaps = createSurfaceMaps('stone', anisotropy);
  const groundGravel=createGroundGravel(scene,rockMaps,renderEdge);
  const stoneMaterial = new T.MeshPhysicalMaterial({ ...rockMaps, color: '#ffffff',
    roughness: 0.91, bumpScale: 0.004, clearcoat: 0.03, clearcoatRoughness: 0.34, envMapIntensity: 0.6 });
  const rocks = Array.from({ length: 3 }, (_, variant) => {
    const geo = rockGeometry(variant);
    const mesh = new T.InstancedMesh(geo, stoneMaterial, Math.ceil((stoneCount - variant) / 3));
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
    scene.add(mesh); return mesh;
  });
  let priorStones = null;
  const poses = new Float64Array(stoneCount * 4).fill(NaN);
  const rotations=new Float64Array(stoneCount*4).fill(NaN),restRotations=[];
  const palette = ['#625f55', '#858071', '#535c59', '#a39d8d', '#716357', '#495253'];
  const groundCache = new Float64Array(stoneCount * 3).fill(NaN);
  function pose(world, stone) {
    if (world.stableShell && world.physicalPoses?.has(stone.id)) return world.physicalPoses.get(stone.id);
    if (stone.carrier || stone.grab || stone.drop) return stoneRenderPose(world, stone, groundHeight);
    if (world.stableShell && stone.restPose && Math.abs(stone.restPose.x-stone.x)+Math.abs(stone.restPose.z-stone.z)<.00001) return stone.restPose;
    const at = stone.id * 3;
    if (groundCache[at] !== stone.x || groundCache[at + 1] !== stone.z) {
      groundCache[at] = stone.x; groundCache[at + 1] = stone.z;
      if(world.stableShell) {
        const rest=groundStoneTarget(stone,groundHeight);groundCache[at+2]=rest.y;restRotations[stone.id]=rest.rotation;
      } else groundCache[at+2]=groundHeight(stone.x,stone.z);
    }
    const bounds=rockBounds(stone),halfHeight=(bounds.top-bounds.bottom)*.5;
    if (world.stableShell) return {x:stone.x,z:stone.z,y:groundCache[at+2],halfHeight,
      rotation:restRotations[stone.id]??(restRotations[stone.id]=rockRotation(stone))};
    return { x: stone.x, z: stone.z, y: groundCache[at + 2] + halfHeight * 0.79, halfHeight };
  }
  const contacts = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ map: softContactTexture(), transparent: true, opacity: 0.72,
      depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), stoneCount);
  contacts.frustumCulled = false; contacts.count = 0; contacts.renderOrder = 1; scene.add(contacts);
  return {
    soil, stoneMaterial,
    contact(world, stone) {
      const p = pose(world, stone);
      if (world.stableShell) {
        const state=stone.grab??stone.drop??stone.carrier??stone.retract,a=world.agents.find(a=>a.id===state?.ownerId);
        const dx=(a?.x??p.x)-p.x,dz=(a?.z??p.z)-p.z,r=Math.hypot(dx,dz)||1;
        return new T.Vector3(p.x+dx/r*stone.size*.45,p.y-p.halfHeight*.55,p.z+dz/r*stone.size*.45);
      }
      return new T.Vector3(p.x, p.y + p.halfHeight * 0.65, p.z);
    },
    sync(world) {
      grass.sync(world);
      groundGravel.sync(world);
      // 嵌入砂粒是地面細節，腹下不再繪出獨立小石塊，只露泥土表面。
      let gritDirty = false;
      for (let i = 0; i < grit.count; i++) {
        const p = gritPositions[i], covered = Number(world.agents.some(a => underBody(a, p.x, p.z, p.size)));
        if (gritCovered[i] === covered) continue;
        gritCovered[i] = covered;
        const at = i * 16;
        grit.instanceMatrix.array.set(gritRest.subarray(at, at + 16), at);
        if (covered) grit.instanceMatrix.array[at + 13] = -2;
        gritDirty = true;
      }
      if (gritDirty) grit.instanceMatrix.needsUpdate = true;
      wet.value += ((world.settings.rain ? 0.48 : 0) - wet.value) * 0.025;
      wetSources.value.forEach((uniform, i) => {
        const s = world.sources[i];
        if (s) uniform.set(s.x, s.z, s.radius, s.strength);
        else uniform.set(0, 0, 1, 0);
      });
      stoneMaterial.roughness += ((world.settings.rain ? 0.60 : 0.91) - stoneMaterial.roughness) * 0.025;
      stoneMaterial.clearcoat += ((world.settings.rain ? 0.16 : 0.03) - stoneMaterial.clearcoat) * 0.025;
      const reset = priorStones !== world.stones; priorStones = world.stones;
      const matrixDirty = [false, false, false], colourDirty = [false, false, false];
      let contactCount = 0;
      for (const s of world.stones) {
        const p = pose(world, s), variant = s.id % 3, index = Math.floor(s.id / 3), at = s.id * 4;
        const attached = Number(Boolean(s.carrier || s.grab || s.drop));
        if (s.carrier && !s.drop) {
          const surface = shellSupport(world, s, p, groundHeight);
          if (surface.supported) {
            dummy.position.set(p.contact?.x??p.x, surface.y + 0.001, p.contact?.z??p.z);
            if (p.rotation) dummy.quaternion.copy(p.rotation);else dummy.rotation.set(0, s.rotation, 0);
            dummy.scale.set(s.size * 1.7, 1, s.size * s.shape * 1.65); dummy.updateMatrix();
            contacts.setMatrixAt(contactCount++, dummy.matrix);
          }
        }
        const rotationChanged=p.rotation&&(rotations[at]!==p.rotation.x||rotations[at+1]!==p.rotation.y||rotations[at+2]!==p.rotation.z||rotations[at+3]!==p.rotation.w);
        if (reset || rotationChanged || poses[at] !== p.x || poses[at + 1] !== p.y || poses[at + 2] !== p.z) {
          dummy.position.set(p.x, p.y, p.z);
          dummy.rotation.set(0.04 * Math.sin(s.id), s.rotation, 0.03 * Math.cos(s.id));
          if (p.rotation) {
            dummy.quaternion.set(p.rotation.x,p.rotation.y,p.rotation.z,p.rotation.w);
            rotations.set([p.rotation.x,p.rotation.y,p.rotation.z,p.rotation.w],at);
          }
          const scale=rockScale(s);dummy.scale.set(scale.x,scale.y,scale.z);
          dummy.updateMatrix(); rocks[variant].setMatrixAt(index, dummy.matrix);
          poses[at] = p.x; poses[at + 1] = p.y; poses[at + 2] = p.z; matrixDirty[variant] = true;
        }
        if (reset || poses[at + 3] !== attached) {
          colour.set(palette[Math.min(palette.length - 1, Math.floor(s.shade * palette.length))]);
          colour.multiplyScalar(0.92 + grain(s.id, 10) * 0.22);
          if (attached) colour.multiplyScalar(1.08);
          rocks[variant].setColorAt(index, colour); poses[at + 3] = attached; colourDirty[variant] = true;
        }
      }
      rocks.forEach((mesh, i) => {
        if (matrixDirty[i]) mesh.instanceMatrix.needsUpdate = true;
        if (colourDirty[i]) mesh.instanceColor.needsUpdate = true;
      });
      contacts.count = contactCount; contacts.visible = !stoneMaterial.transparent;
      contacts.instanceMatrix.needsUpdate = true;
    },
  };
}
