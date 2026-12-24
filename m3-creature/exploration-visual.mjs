import * as T from 'three';
import { createDetailedHabitat } from './habitat-detail.mjs?v=20261224-contact5';
import { createSpecimenRenderer } from './specimen-visual.mjs?v=20261224-contact5';
import { groundHeight, grain } from './surface-detail.mjs?v=20261224-contact5';
import { agentById } from './ecosystem.mjs?v=20261224-contact5';
import { createHabitatFinish, addLayeredMist, createMistBanks } from './habitat-finish.mjs?v=20261224-contact5';
import {createHabitatFeedback} from './habitat-feedback.mjs?v=20261224-contact5';

export function createExplorationVisual(container, session, onError) {
  const scene = new T.Scene();
  scene.background = new T.Color('#282331'); scene.fog = new T.FogExp2('#282331', 0.095);
  const renderer = new T.WebGLRenderer({ antialias: true });
  const pixelRatio = () => Math.min(devicePixelRatio || 1, innerWidth <= 760 ? 1.75 : 2);
  renderer.setPixelRatio(pixelRatio());
  renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.82;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.debug.onShaderError = (gl, program, vertex, fragment) => onError(gl.getShaderInfoLog(fragment) || gl.getShaderInfoLog(vertex));
  container.append(renderer.domElement);
  const camera = new T.PerspectiveCamera(53, 1, 0.045, 110);
  scene.add(new T.HemisphereLight('#bdb7cf', '#343b2f', 0.92));
  const sunlight = new T.DirectionalLight('#dcd9c8', 1.45);
  sunlight.position.set(-5, 12, 6); sunlight.castShadow = true;
  const shadowSize = innerWidth > 760 && renderer.capabilities.maxTextureSize >= 4096 ? 4096 : 2048;
  sunlight.shadow.mapSize.set(shadowSize, shadowSize); sunlight.shadow.camera.left = sunlight.shadow.camera.bottom = -11;
  sunlight.shadow.camera.right = sunlight.shadow.camera.top = 11;
  sunlight.shadow.camera.near = 0.1; sunlight.shadow.camera.far = 35;
  sunlight.shadow.bias = -0.0002; sunlight.shadow.normalBias = 0.015;
  scene.add(sunlight, sunlight.target);
  const fill = new T.DirectionalLight('#b8bdcf', 0.45); fill.position.set(6, 5, -8); scene.add(fill);
  const specimens = createSpecimenRenderer(scene, renderer);
  const habitat = createDetailedHabitat(scene, renderer, session.world.stones.length, session.world);
  const feedback=createHabitatFeedback(scene);
  const finish = createHabitatFinish(scene, session, renderer), { blockers } = finish;
  const waterMaterial = new T.MeshPhysicalMaterial({ color: '#527b74', roughness: 0.16,
    metalness: 0.14, clearcoat: 1, transparent: true, opacity: 0.84, envMapIntensity: 1.2, depthWrite: false });
  const pools = session.pools.map((p, i) => {
    const geo = new T.CircleGeometry(1, 128).rotateX(-Math.PI / 2);
    const vertices = geo.attributes.position;
    for (let j = 1; j < vertices.count; j++) {
      const angle = (j - 1) / 128 * Math.PI * 2;
      const radius = 0.91 + Math.sin(angle * 3 + i) * 0.06 + Math.cos(angle * 7) * 0.025;
      vertices.setX(j, vertices.getX(j) * radius); vertices.setZ(j, vertices.getZ(j) * radius);
    }
    const mesh = new T.Mesh(geo, waterMaterial);
    mesh.position.set(p.x, groundHeight(p.x, p.z) + 0.014, p.z); mesh.receiveShadow = true; scene.add(mesh);
    return mesh;
  });
  // 看得到的落石與感知波紋共用事件來源。
  const falling = new T.Mesh(new T.IcosahedronGeometry(0.12, 1), habitat.stoneMaterial);
  falling.castShadow = true; falling.visible = false; scene.add(falling);
  const rainGeometry = new T.BufferGeometry(), rainVertices = new Float32Array(500 * 6);
  rainGeometry.setAttribute('position', new T.BufferAttribute(rainVertices, 3));
  const rain = new T.LineSegments(rainGeometry, new T.LineBasicMaterial({ color: '#c3d5d0', transparent: true, opacity: 0.35 }));
  rain.frustumCulled = false; scene.add(rain);
  const armMaterial = new T.MeshPhysicalMaterial({ color: '#cab8d0', roughness: 0.28, transmission: 0.45, thickness: 0.02 });
  const arms = new T.InstancedMesh(new T.CylinderGeometry(1, 1, 1, 6), armMaterial, 128 * 10);
  arms.instanceMatrix.setUsage(T.DynamicDrawUsage); arms.frustumCulled = false; scene.add(arms);
  const dummy = new T.Object3D(), up = new T.Vector3(0, 1, 0);
  function syncArms(w) {
    const actions = w.stones.filter(s => s.grab || s.drop || s.retract).slice(0, 128);
    arms.count = actions.length * 10;
    actions.forEach((stone, i) => {
      const d = stone.grab ?? stone.drop ?? stone.retract, a = agentById(w, d.ownerId), rear = !!stone.drop;
      const f = (rear ? -0.46 : d.anchorFront ?? 0.43) * a.scale, side = Math.sign(d.side || 1) * 0.34 * a.scale;
      const start = new T.Vector3(a.x + Math.cos(a.angle) * f - Math.sin(a.angle) * side, groundHeight(a.x,a.z)+0.045 * a.scale,
        a.z + Math.sin(a.angle) * f + Math.cos(a.angle) * side);
      const target = habitat.contact(w, stone);
      const reach = stone.retract&&!stone.grab&&!stone.drop?Math.max(0,1-d.age/d.duration)
        :rear ? 1 - Math.max(0, Math.min(1, (d.age - d.landTime) / (d.duration - d.landTime)))
        : Math.min(1, d.age / (d.duration * (d.contactFraction??.42)));
      const end = start.clone().lerp(target, reach * reach * (3 - 2 * reach));
      const control = start.clone().lerp(end, 0.5); control.y += 0.14 * a.scale;
      const curve = new T.QuadraticBezierCurve3(start, control, end);
      for (let j = 0; j < 10; j++) {
        const p = curve.getPoint(j / 10), q = curve.getPoint((j + 1) / 10), delta = q.clone().sub(p), length = delta.length();
        dummy.position.copy(p).add(q).multiplyScalar(0.5);
        dummy.quaternion.setFromUnitVectors(up, length ? delta.divideScalar(length) : up);
        const r = 0.012 * a.scale * (1 - j / 10 * 0.4);
        dummy.scale.set(r, Math.max(length, 0.0001), r); dummy.updateMatrix(); arms.setMatrixAt(i * 10 + j, dummy.matrix);
      }
    }); arms.instanceMatrix.needsUpdate = true;
  }
  specimens.sync(session.world);
  const mistTime = { value: 0 },mistBanks=createMistBanks(scene,session,mistTime);addLayeredMist(scene, mistTime);
  const desired = new T.Vector3(), target = new T.Vector3(), delta = new T.Vector3(), ray = new T.Raycaster();
  let cameraReady = false, visualTime = -1;
  function render(current, yaw, pitch, dt, paused) {
    const w = current.world, a = w.agent;
    mistTime.value = w.time;
    finish.update(w.time);mistBanks.update(current);
    if (visualTime !== w.time) {
      specimens.sync(w); habitat.sync(w); syncArms(w); feedback.sync(current); visualTime = w.time;
      current.pools.forEach((p, i) => {
        pools[i].visible = p.water > 1;
        pools[i].scale.setScalar(current.poolRadius(p));
      });
    }
    const purple = current.weather === 'drought' ? '#39303c' : current.weather === 'rain' ? '#282b39' : '#2c2738';
    const fogColor = new T.Color(purple); scene.background.lerp(fogColor, 0.025); scene.fog.color.copy(scene.background);
    scene.fog.density += ((current.weather === 'rain' ? 0.12 : current.weather === 'drought' ? 0.088 : 0.095) - scene.fog.density) * 0.03;
    const height = 2.1 + Math.sin(pitch) * 2.1, back = 4.8 * Math.cos(pitch);
    target.set(a.x, 0.65, a.z);
    desired.set(a.x - Math.cos(yaw) * back, height, a.z - Math.sin(yaw) * back);
    delta.copy(desired).sub(target); const distance = delta.length(); ray.set(target, delta.normalize()); ray.far = distance;
    const hit = ray.intersectObjects(blockers, false)[0];
    if (hit) desired.copy(target).addScaledVector(delta, Math.max(0.6, hit.distance - 0.22));
    if (!cameraReady) { camera.position.copy(desired); cameraReady = true; }
    else camera.position.lerp(desired, 1 - Math.exp(-dt * 9));
    camera.position.y = Math.max(0.45, camera.position.y); camera.lookAt(target);
    sunlight.position.set(a.x - 5, 12, a.z + 6); sunlight.target.position.set(a.x, 0, a.z);
    sunlight.intensity += ((current.weather === 'rain' ? 0.8 : 1.45) - sunlight.intensity) * 0.03;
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
    renderer.render(scene, camera);
  }
  function resize() { renderer.setPixelRatio(pixelRatio()); renderer.setSize(container.clientWidth, container.clientHeight); camera.aspect = container.clientWidth / container.clientHeight; camera.updateProjectionMatrix(); }
  resize();
  return { render, resize, renderer, reset() { cameraReady = false; visualTime = -1; } };
}
