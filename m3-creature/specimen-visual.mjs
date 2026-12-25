import * as T from 'three';
import { createSurfaceMaps, groundHeight, softContactTexture } from './surface-detail.mjs?v=20261225-forest6b';
import { BODY_PROFILE, shellLoad,bodyMetrics,membraneHeight } from './specimen-contact.mjs?v=20261225-forest6b';
import { stonePosition } from './ecosystem.mjs?v=20261225-forest6b';
import {createCreatureMembrane} from './creature-material.mjs?v=20261225-forest6b';
import {shapeOf,sideOffset} from './body-deformation.mjs?v=20261225-forest6b';

// 材質與造型只負責呈現；反光色是觀察光線，不是新增生物發光能力。
export function createSpecimenRenderer(scene, renderer) {
  const room = new T.Scene(); room.background = new T.Color('#39333f');
  for (const [x, y, z, color, width, height] of [
    [-3, 8, 2, '#ece7f2', 15, 10], [-5, 2, 2, '#b5a9bf', 4, 6], [5, 3, -3, '#81818d', 3, 5],
  ]) {
    const light = new T.Mesh(new T.PlaneGeometry(width, height), new T.MeshBasicMaterial({ color, side: T.DoubleSide }));
    light.material.color.multiplyScalar(1.55);
    light.position.set(x, y, z); light.lookAt(0, 0, 0); room.add(light);
  }
  const pmrem = new T.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(room, 0);
  scene.environment = environment.texture;
  pmrem.dispose();
  room.traverse(object => { object.geometry?.dispose(); object.material?.dispose(); });

  const geometry = new T.SphereGeometry(1, 72, 36);
  const positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i), angle = Math.atan2(z, x);
    const ripple = 1 + 0.047 * Math.sin(angle * 5) + 0.022 * Math.sin(angle * 9 + 0.4);
    positions.setX(i, x * ripple); positions.setZ(i, z * ripple);
    // 下表面貼地，上表面形成可托石的薄拱面。
    if (y < 0) positions.setY(i, y * 0.055);
  }
  geometry.computeVertexNormals();
  const maps = createSurfaceMaps('membrane', Math.min(8, renderer.capabilities.getMaxAnisotropy()));
  const membrane = createCreatureMembrane(maps);
  const visualTime = { value: 0 },stableContact={value:0};
  membrane.onBeforeCompile = shader => {
    shader.uniforms.uVisualTime = visualTime;
    shader.uniforms.uStableContact=stableContact;
    shader.vertexShader = 'varying float vMembraneLevel; uniform float uVisualTime; uniform float uStableContact;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>',
      `#include <begin_vertex>
       vMembraneLevel=max(0.0,position.y);
       float edgeMotion = 1.0 - position.y * position.y;
       transformed.y += 0.025 * sin(position.x * 9.0 + position.z * 6.0 - uVisualTime * 1.8) * edgeMotion*(1.0-uStableContact);
       transformed.x += 0.009 * sin(position.z * 8.0 + uVisualTime * 1.1) * edgeMotion*(1.0-uStableContact);`);
    shader.fragmentShader='varying float vMembraneLevel;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <transmission_fragment>',
      T.ShaderChunk.transmission_fragment.replace('material.thickness = thickness;',
        'material.thickness = thickness * mix(0.12, 1.0, smoothstep(0.0, 0.7, vMembraneLevel));'));
  };
  membrane.customProgramCacheKey = () => 'stone-mu-watery-membrane-v3';
  const fluidMap = createSurfaceMaps('fluid', 4).map;
  const fluid = new T.MeshPhysicalMaterial({ color: '#e3d5f1', map: fluidMap, roughness: 0.24,
    clearcoat: 0.35, transparent: true, opacity: 0.085, depthWrite: false, envMapIntensity: 0.55 });
  const contactMaterial = new T.MeshBasicMaterial({ map: softContactTexture(), transparent: true,
    opacity: 0.45, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
  const views = new Map();
  function mesh(material) { const m = new T.Mesh(geometry, material); m.castShadow = material!==membrane; return m; }
  function getView(id) {
    if (views.has(id)) return views.get(id);
    const group = new T.Group();
    const body = mesh(membrane), core = mesh(fluid), lobe = mesh(membrane), neck = mesh(membrane);
    core.castShadow = false;
    body.geometry = geometry.clone();
    core.geometry = geometry.clone();
    const rest = new Float32Array(body.geometry.attributes.position.array);
    const contact = new T.Mesh(new T.PlaneGeometry(2.3,1.4,12,8).rotateX(-Math.PI/2),contactMaterial);
    scene.add(contact);
    group.add(body, core, lobe, neck); scene.add(group);
    body.receiveShadow = true;
    const view = { group, body, core, lobe, neck, contact, rest, shownScale: null };
    views.set(id, view); return view;
  }
  return {
    sync(world) {
      visualTime.value = world.time;
      stableContact.value=world.stableShell?1:0;
      const lead=world.agent??world.agents[0];
      fluidMap.offset.set(world.time*.004+(lead?.distance??0)*.012,Math.sin(world.time*.13)*.025);
      fluidMap.rotation=Math.sin(world.time*.09)*.08;
      for (const [id, view] of views) view.contact.visible = view.group.visible = world.agents.some(a => a.id === id);
      for (const a of world.agents) {
        const v = getView(a.id); v.group.visible = true;
        v.shownScale = a.scale;
        const s = v.shownScale;
        const ground = groundHeight(a.x, a.z);
        v.group.position.set(a.x, ground + BODY_PROFILE.floor * s, a.z);
        v.group.rotation.y = -a.angle;
        v.contact.position.set(a.x, ground + 0.0015, a.z);
        const deformation=shapeOf(a);
        v.contact.rotation.y=-a.angle;v.contact.scale.set(s*deformation.length,s,s*deformation.width);
        const shadow=v.contact.geometry.attributes.position;
        for(let i=0;i<shadow.count;i++) {
          const x=shadow.getX(i)*v.contact.scale.x,z=shadow.getZ(i)*v.contact.scale.z;
          const wx=a.x+Math.cos(a.angle)*x-Math.sin(a.angle)*z,wz=a.z+Math.sin(a.angle)*x+Math.cos(a.angle)*z;
          shadow.setY(i,(groundHeight(wx,wz)-ground)/s);
        }shadow.needsUpdate=true;
        const pulse = 1 + 0.015 * Math.sin(world.time * 2.6 + a.id);
        v.body.scale.set(BODY_PROFILE.length * s * pulse, BODY_PROFILE.height * s, BODY_PROFILE.width * s / pulse);
        v.core.scale.set(0.81 * s * pulse, 0.083 * s, 0.43 * s / pulse);
        v.core.position.y = 0.004 * s;
        if (world.stableShell) {
          const m=bodyMetrics(world,a);v.body.scale.set(m.length,m.height,m.width);
          v.core.scale.set(m.length*.88,m.height*.48,m.width*.86);
        }
        const loads = world.stones.filter(stone => (stone.carrier?.ownerId ?? stone.grab?.ownerId ?? stone.drop?.ownerId) === a.id)
          .map(stone => shellLoad(stone, a, stonePosition(world, stone)));
        const surface = v.body.geometry.attributes.position;
        for (let i = 0; i < surface.count; i++) {
          const at = i * 3, baseY = v.rest[at + 1];
          const x = v.rest[at] * v.body.scale.x, bend=sideOffset(a,v.rest[at]);
          const z = v.rest[at + 2] * v.body.scale.z+bend;
          surface.setZ(i,v.rest[at+2]+bend/v.body.scale.z);
          const wx = a.x + Math.cos(a.angle) * x - Math.sin(a.angle) * z;
          const wz = a.z + Math.sin(a.angle) * x + Math.cos(a.angle) * z;
          if (world.liquidBody) {
            const top=membraneHeight(world,a,wx,wz,groundHeight);
            const desired=baseY>0?top:Math.min(groundHeight(wx,wz)+BODY_PROFILE.floor*s+baseY*v.body.scale.y,top-.0003*s);
            surface.setY(i,(desired-ground-BODY_PROFILE.floor*s)/v.body.scale.y);continue;
          }
          if (baseY<=0) {surface.setY(i,baseY);continue;}
          if (world.stableShell) {
            surface.setY(i,Math.max(0,(membraneHeight(world,a,wx,wz,groundHeight)-ground-BODY_PROFILE.floor*s)/v.body.scale.y));continue;
          }
          let dent = 0;
          for (const load of loads) {
            const d2 = (wx - load.x) ** 2 + (wz - load.z) ** 2;
            if (d2 < load.radius * load.radius * 4) dent = Math.max(dent, load.depth * Math.exp(-d2 / (load.radius * load.radius)));
          }
          surface.setY(i, Math.max(0, baseY - dent / v.body.scale.y));
        }
        surface.needsUpdate = true; v.body.geometry.computeVertexNormals();
        if (world.liquidBody) {
          const core=v.core.geometry.attributes.position,base=geometry.attributes.position;
          for (let i=0;i<core.count;i++) {
            const x=base.getX(i)*v.core.scale.x,bend=sideOffset(a,base.getX(i)*.88);
            const z=base.getZ(i)*v.core.scale.z+bend;
            core.setZ(i,base.getZ(i)+bend/v.core.scale.z);
            const wx=a.x+Math.cos(a.angle)*x-Math.sin(a.angle)*z,wz=a.z+Math.sin(a.angle)*x+Math.cos(a.angle)*z;
            const localGround=groundHeight(wx,wz),cap=localGround+(membraneHeight(world,a,wx,wz,groundHeight)-localGround)*.55;
            const origin=ground+BODY_PROFILE.floor*s+v.core.position.y;
            const y=Math.min(origin+localGround-ground+base.getY(i)*v.core.scale.y,cap-(base.getY(i)<=0?.0002*s:0));
            core.setY(i,(y-origin)/v.core.scale.y);
          }
          core.needsUpdate=true;v.core.geometry.computeVertexNormals();
        }
        v.lobe.visible = v.neck.visible = Boolean(a.division);
        if (a.division) {
          const p = Math.min(1, a.division.age / a.division.duration), reach = 0.35 + p;
          v.lobe.position.set(0, 0, reach * s);
          v.lobe.scale.set(0.46 * p * s, 0.1 * s, 0.32 * p * s);
          v.neck.position.set(0, 0, reach * s * 0.48);
          v.neck.scale.set((0.32 * (1 - p) + 0.045) * s, 0.07 * s, reach * s * 0.65);
        }
      }
    },
  };
}
