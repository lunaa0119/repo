import * as T from 'three';
import { createDetailedHabitat } from './habitat-detail.mjs?v=20261228-fieldbook1';
import { createSpecimenRenderer } from './specimen-visual.mjs?v=20261228-fieldbook1';
import { groundHeight, grain } from './surface-detail.mjs?v=20261228-fieldbook1';
import {createTentacleRenderer} from './tentacle-visual.mjs?v=20261228-fieldbook1';
import { createHabitatFinish, addLayeredMist, createMistBanks } from './habitat-finish.mjs?v=20261228-fieldbook1';
import {createHabitatFeedback} from './habitat-feedback.mjs?v=20261228-fieldbook1';
import {macroFraming} from './visual-style.mjs?v=20261228-fieldbook1';
import {createMacroOptics} from './macro-optics.mjs?v=20261228-fieldbook1';
import {FOREST_LIGHT as light} from './forest-light.mjs?v=20261228-fieldbook1';
import {createPoolMargins} from './water-edge.mjs?v=20261228-fieldbook1';

export function createExplorationVisual(container, session, onError) {
  const scene = new T.Scene();
  scene.background = new T.Color(light.fogColour); scene.fog = new T.FogExp2(light.fogColour,light.fogDensity);
  const renderer = new T.WebGLRenderer({ antialias: true });
  const pixelRatio = () => Math.min(devicePixelRatio || 1, innerWidth <= 760 ? 1.75 : 2);
  renderer.setPixelRatio(pixelRatio());
  renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = light.exposure;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.debug.onShaderError = (gl, program, vertex, fragment) => onError(gl.getShaderInfoLog(fragment) || gl.getShaderInfoLog(vertex));
  container.append(renderer.domElement);
  const camera = new T.PerspectiveCamera(43, 1, 0.025, 110);
  const optics = createMacroOptics(renderer);
  scene.add(new T.HemisphereLight(light.skyColour,light.groundColour,light.hemisphere));
  const sunlight = new T.DirectionalLight(light.sunColour,light.sunIntensity);
  sunlight.position.set(light.sun.x,light.sun.y,light.sun.z); sunlight.castShadow = true;
  const shadowSize = innerWidth > 760 && renderer.capabilities.maxTextureSize >= 4096 ? 4096 : 2048;
  sunlight.shadow.mapSize.set(shadowSize, shadowSize); sunlight.shadow.camera.left = sunlight.shadow.camera.bottom = -light.shadowWidth/2;
  sunlight.shadow.camera.right = sunlight.shadow.camera.top = light.shadowWidth/2;
  sunlight.shadow.camera.near = 0.1; sunlight.shadow.camera.far = light.shadowFar;
  sunlight.shadow.bias = -0.00020; sunlight.shadow.normalBias = 0.014;
  sunlight.shadow.radius = 3;
  scene.add(sunlight, sunlight.target);
  const fill = new T.DirectionalLight('#ced4e5',light.fill); fill.position.set(-8,8,12); scene.add(fill);
  const specimens = createSpecimenRenderer(scene, renderer);
  const habitat = createDetailedHabitat(scene, renderer, session.world.stones.length, session.world);
  const feedback=createHabitatFeedback(scene);
  const finish = createHabitatFinish(scene, session, renderer), { blockers } = finish;
  const waterMaterial = new T.MeshPhysicalMaterial({color:'#f6fbfa',roughness:.025,metalness:0,
    transmission:.995,thickness:.012,ior:1.333,attenuationColor:'#e9f4ee',attenuationDistance:5,
    clearcoat:.22,clearcoatRoughness:.04,envMapIntensity:.8,depthWrite:false});
  const pools = session.pools.map((p, i) => {
    const geo = new T.RingGeometry(0,1,64,8).rotateX(-Math.PI / 2);
    const vertices = geo.attributes.position;
    for (let j = 0; j < vertices.count; j++) {
      const angle = Math.atan2(vertices.getZ(j),vertices.getX(j));
      const radius = 0.91 + Math.sin(angle * 3 + i) * 0.06 + Math.cos(angle * 7) * 0.025;
      vertices.setX(j, vertices.getX(j) * radius); vertices.setZ(j, vertices.getZ(j) * radius);
    }
    const mesh = new T.Mesh(geo, waterMaterial);
    mesh.position.set(p.x, groundHeight(p.x, p.z) + 0.01, p.z); mesh.receiveShadow = true; mesh.userData.radius=NaN;scene.add(mesh);
    return mesh;
  });
  const poolMargins=createPoolMargins(scene,session);
  // 看得到的落石與感知波紋共用事件來源。
  const falling = new T.Mesh(new T.IcosahedronGeometry(0.12, 1), habitat.stoneMaterial);
  falling.castShadow = true; falling.visible = false; scene.add(falling);
  const rainGeometry = new T.BufferGeometry(), rainVertices = new Float32Array(500 * 6);
  rainGeometry.setAttribute('position', new T.BufferAttribute(rainVertices, 3));
  const rain = new T.LineSegments(rainGeometry, new T.LineBasicMaterial({ color: '#c3d5d0', transparent: true, opacity: 0.35 }));
  rain.frustumCulled = false; scene.add(rain);
  const tentacles=createTentacleRenderer(scene,(world,stone)=>habitat.contact(world,stone));
  specimens.sync(session.world);
  const mistTime = { value: 0 },mistBanks=createMistBanks(scene,session,mistTime);addLayeredMist(scene, mistTime);
  const desired = new T.Vector3(), target = new T.Vector3(), delta = new T.Vector3(), ray = new T.Raycaster();
  ray.firstHitOnly=true;
  const focusRay=new T.Raycaster(),focusDirection=new T.Vector3();focusRay.firstHitOnly=true;
  let cameraReady = false, visualTime = -1,focusDistance=2.5;
  function render(current, yaw, pitch, dt, paused, zoom=1) {
    const w = current.world, a = w.agent;
    mistTime.value = w.time;
    finish.update(w.time,a);mistBanks.update(current);
    if (visualTime !== w.time) {
      specimens.sync(w); habitat.sync(w); tentacles.sync(w); feedback.sync(current);poolMargins.sync(current); visualTime = w.time;
      current.pools.forEach((p, i) => {
        pools[i].visible = p.water > 1;
        const mesh=pools[i],radius=current.poolRadius(p);mesh.scale.set(radius,1,radius);
        if(!Number.isFinite(mesh.userData.radius)||Math.abs(radius-mesh.userData.radius)>.001) {
          const vertices=mesh.geometry.attributes.position,origin=groundHeight(p.x,p.z);
          for(let j=0;j<vertices.count;j++) vertices.setY(j,groundHeight(p.x+vertices.getX(j)*radius,p.z+vertices.getZ(j)*radius)-origin);
          vertices.needsUpdate=true;mesh.geometry.computeVertexNormals();mesh.userData.radius=radius;
        }
      });
    }
    const purple = current.weather === 'drought' ? light.dryFog : current.weather === 'rain' ? light.rainFog : light.fogColour;
    const fogColor = new T.Color(purple); scene.background.lerp(fogColor, 0.025); scene.fog.color.copy(scene.background);
    scene.fog.density += ((current.weather === 'rain' ? light.rainDensity : current.weather === 'drought' ? light.dryDensity : light.fogDensity) - scene.fog.density) * 0.03;
    const frame=macroFraming(a.scale,zoom,pitch,camera.aspect), ground=groundHeight(a.x,a.z);
    target.set(a.x, ground+frame.targetHeight, a.z);
    desired.set(a.x - Math.cos(yaw) * frame.distance, ground+frame.height, a.z - Math.sin(yaw) * frame.distance);
    delta.copy(desired).sub(target); const distance = delta.length(); ray.set(target, delta.normalize()); ray.far = distance;
    const hit = ray.intersectObjects(blockers, false)[0];
    if (hit) desired.copy(target).addScaledVector(delta, Math.max(0.6, hit.distance - 0.22));
    if (!cameraReady) { camera.position.copy(desired); cameraReady = true; }
    else camera.position.lerp(desired, 1 - Math.exp(-dt * 9));
    camera.position.y = Math.max(groundHeight(camera.position.x,camera.position.z)+.16, camera.position.y); camera.lookAt(target);
    const shadowStep=light.shadowWidth/shadowSize,sx=Math.round(a.x/shadowStep)*shadowStep,sz=Math.round(a.z/shadowStep)*shadowStep;
    sunlight.position.set(sx+light.sun.x,light.sun.y,sz+light.sun.z);sunlight.target.position.set(sx,0,sz);
    sunlight.intensity += ((current.weather === 'rain' ? light.rainIntensity : light.sunIntensity) - sunlight.intensity) * 0.03;
    rain.visible = w.settings.rain;
    if (rain.visible) {
      for (let i = 0; i < 500; i++) {
        const at = i * 6, x = a.x + (grain(i, 51) - 0.5) * 22, z = a.z + (grain(i, 52) - 0.5) * 22;
        const y = ((grain(i, 53) * 8 - w.time * 9) % 8 + 8) % 8;
        rainVertices.set([x,y,z,x-0.025,y+0.22,z+0.02], at);
      } rainGeometry.attributes.position.needsUpdate = true;
    }
    const fall = current.pulses.findLast(p => p.kind === 'fall');
    falling.visible = !!fall && w.time - fall.born < 1.3;
    if (fall) falling.position.set(fall.x, 0.06 + Math.abs(Math.sin((w.time - fall.born) * 7)) * Math.max(0, 1 - (w.time - fall.born)) * 0.3, fall.z);
    let focusGoal=camera.position.distanceTo(target);
    if(pitch<-.12){camera.getWorldDirection(focusDirection);focusRay.set(camera.position,focusDirection);focusRay.far=24;
      focusGoal=focusRay.intersectObjects(blockers,false)[0]?.distance??12;}
    focusDistance+=(focusGoal-focusDistance)*(1-Math.exp(-dt*5));
    optics.render(scene,camera,focusDistance,{sunlight,time:w.time,weather:current.weather,fogDensity:scene.fog.density});
  }
  function resize() { renderer.setPixelRatio(pixelRatio()); renderer.setSize(container.clientWidth, container.clientHeight); camera.aspect = container.clientWidth / container.clientHeight; camera.updateProjectionMatrix(); optics.resize(); }
  resize();
  return { render, resize, renderer, reset() { cameraReady = false; visualTime = -1; } };
}
