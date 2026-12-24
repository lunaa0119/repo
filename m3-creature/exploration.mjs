import { ExplorationSession } from './exploration-world.mjs?v=20261224-contact5';
import { createExplorationVisual } from './exploration-visual.mjs?v=20261224-contact5';
import { drawSenses } from './exploration-senses.mjs?v=20261223-forest2';
import { createSoundscape } from './soundscape.mjs?v=20261224-contact5';
import {ContactPhysics,initContactPhysics} from './contact-physics.mjs?v=20261224-contact5';

const $ = id => document.getElementById(id), stage = $('landscape'), senses = $('senses');
function fail(error) { $('error').hidden = false; $('error').textContent = `棲地未能正常載入：${error?.message ?? error}。請重新開啟此頁。`; }
addEventListener('error', event => fail(event.error ?? event.message));
addEventListener('unhandledrejection', event => fail(event.reason));
let session = new ExplorationSession(), visual, started = false, paused = true, sensory = false;
let physics;
let yaw = session.world.agent.angle, pitch = 0.25, last = performance.now(), accumulator = 0;
const keys = new Set(), touches = new Set(); let drag = null;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const sound = createSoundscape({ surfaceResponse: true, onStatus(message, enabled) {
  $('sound').textContent = enabled ? '關閉聲音' : '開啟聲音';
  $('sound').setAttribute('aria-pressed', String(enabled)); $('sound').title = message;
} });
function resetInput() { keys.clear(); touches.clear(); drag = null; }
function syncSound() {
  const w = session.world;
  sound.setSurfaceWetness(session.humidityAt(w, w.agent.x, w.agent.z));
  sound.update(session.world, { paused, hidden: document.hidden });
}
function pause(next) {
  if (!started) return;
  paused = next; resetInput(); accumulator = 0;
  $('pause-menu').hidden = !next; syncSound();
  if (next) $('resume').focus(); else stage.focus({ preventScroll: true });
}
function toggleView() {
  sensory = !sensory; senses.hidden = !sensory;
  stage.style.opacity = sensory ? '0' : '1';
  $('view').setAttribute('aria-pressed', String(sensory));
  $('view').textContent = sensory ? '切換第三人稱 · V' : '切換感知視角 · V';
  $('view-caption').textContent = sensory ? '感知視角 · 光暈是濕氣，波紋是震動' : '第三人稱 · 看見棲地';
}
$('view').onclick = toggleView;
$('enter').onclick = () => {
  started = true; paused = false; $('welcome').hidden = true;
  last = performance.now(); accumulator = 0; stage.focus({ preventScroll: true });
};
$('pause').onclick = () => pause(!paused); $('resume').onclick = () => pause(false);
$('sound').onclick = () => { syncSound(); sound.setEnabled($('sound').getAttribute('aria-pressed') !== 'true'); };
$('drought').onclick = () => { session.startDrought(); pause(false); };
$('restart').onclick = () => {
  physics?.dispose();
  session = new ExplorationSession(); yaw = session.world.agent.angle; pitch = 0.25;
  physics=new ContactPhysics(session.world);
  visual.reset(); pause(false);
};
addEventListener('keydown', event => {
  if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyA','KeyS','KeyD'].includes(event.code)) {
    if (!started || paused) return;
    event.preventDefault(); keys.add(event.code);
  }
  if (event.repeat) return;
  if (event.code === 'KeyV' && started && !paused) toggleView();
  if (event.code === 'Escape') { event.preventDefault(); pause(!paused); }
});
addEventListener('keyup', event => keys.delete(event.code));
addEventListener('blur', () => { resetInput(); pause(true); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); syncSound(); });
addEventListener('pagehide', () => sound.update(session.world, { hidden: true }));
$('experience').addEventListener('pointerdown', event => {
  if (paused || !started || event.target.closest('button,a,summary,details')) return;
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
  stage.setPointerCapture(event.pointerId);
});
stage.addEventListener('pointermove', event => {
  if (!drag || drag.id !== event.pointerId) return;
  yaw += (event.clientX - drag.x) * 0.005;
  pitch = Math.max(-0.9, Math.min(0.85, pitch + (event.clientY - drag.y) * 0.004));
  drag.x = event.clientX; drag.y = event.clientY;
});
for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) stage.addEventListener(event, () => { drag = null; });
for (const button of document.querySelectorAll('[data-move]')) {
  button.onpointerdown = event => {
    if (paused || !started) return;
    event.preventDefault(); button.setPointerCapture(event.pointerId); touches.add(button.dataset.move);
  };
  for (const event of ['pointerup','pointercancel','lostpointercapture']) button.addEventListener(event, () => touches.delete(button.dataset.move));
}
function input() {
  const forward = Number(keys.has('KeyW') || keys.has('ArrowUp') || touches.has('forward'))
    - Number(keys.has('KeyS') || keys.has('ArrowDown') || touches.has('back'));
  const right = Number(keys.has('KeyD') || keys.has('ArrowRight') || touches.has('right'))
    - Number(keys.has('KeyA') || keys.has('ArrowLeft') || touches.has('left'));
  return { x: Math.cos(yaw) * forward - Math.sin(yaw) * right,
    z: Math.sin(yaw) * forward + Math.cos(yaw) * right };
}
function resize() {
  const ratio = Math.min(devicePixelRatio || 1, innerWidth <= 760 ? 1.75 : 2);
  senses.width = Math.round(innerWidth * ratio); senses.height = Math.round(innerHeight * ratio);
  visual?.resize();
}
addEventListener('resize', resize);
let hudTime = -1;
function hud() {
  const s = session.status;
  $('water').textContent = Math.round(s.water);
  $('water-fill').style.width = `${Math.min(100, s.water / 260 * 100)}%`;
  $('water-fill').style.background = s.phase === 'dormant' ? '#b5a8c7' : s.water < 120 ? '#d8bc98' : '#b4d5cb';
  $('condition').textContent = s.phase === 'dormant'
    ? (s.weather === 'rain' ? '雨水正滲入身體，等待舒展。' : '身體微縮，靜靜等待雨來。')
    : session.world.agent.division ? '身體容不下更多的水，薄膜正在分離。'
    : s.weather === 'rain' ? '雨落在薄膜上，身體重新舒展。'
    : s.weather === 'drought' ? '乾旱來了，體內的水正慢慢離開。'
    : s.humidity > 0.55 ? '附近的濕氣變濃了。' : '感受濕氣，慢慢前行。';
  $('weather').textContent = s.weather === 'rain' ? '降雨 · 水回到地表' : s.weather === 'drought' ? '乾旱 · 空氣正在變乾' : '紫霧之中';
  $('experience').dataset.phase = s.phase;
}
function tick(now) {
  const dt = Math.min((now - last) / 1000, 0.1); last = now;
  if (!paused && started) {
    accumulator += dt;
    while (accumulator >= 1 / 30) {
      session.step(1 / 30, input()); physics.step(1/30);sound.step(session.world); accumulator -= 1 / 30;
    }
  }
  if (sensory) drawSenses(senses, session, yaw, reducedMotion);
  else visual.render(session, yaw, pitch, dt, paused);
  syncSound();
  if (session.world.time - hudTime > 0.12 || paused) { hud(); hudTime = session.world.time; }
  requestAnimationFrame(tick);
}
(async function boot() {
  try {
    await initContactPhysics();physics=new ContactPhysics(session.world);
    visual = createExplorationVisual(stage, session, fail); resize(); hud();
    $('enter').disabled = false; $('enter').textContent = '進入棲地';
    last = performance.now(); requestAnimationFrame(tick);
  } catch (error) { fail(error); }
})();
