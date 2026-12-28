import { ExplorationSession } from './exploration-world.mjs?v=20261228-journal2';
import { createExplorationVisual } from './exploration-visual.mjs?v=20261228-journal2';
import { drawSenses } from './exploration-senses.mjs?v=20261228-journal2';
import { createSoundscape } from './soundscape.mjs?v=20261228-journal2';
import {ContactPhysics,initContactPhysics} from './contact-physics.mjs?v=20261228-journal2';
import {steeringInput,relativeSignal,directionLabel} from './perception-control.mjs?v=20261228-journal2';
import {CAMERA,zoomCamera,moistureDirection} from './visual-style.mjs?v=20261228-journal2';
import {createExplorationMap} from './exploration-map.mjs?v=20261228-journal2';
import {bookReturnState} from './book-overlay-state.mjs?v=20261228-journal2';

const $ = id => document.getElementById(id), stage = $('landscape'), senses = $('senses');
function fail(error) { $('error').hidden = false; $('error').textContent = `棲地未能正常載入：${error?.message ?? error}。請重新開啟此頁。`; }
addEventListener('error', event => fail(event.error ?? event.message));
addEventListener('unhandledrejection', event => fail(event.reason));
const practice=new URLSearchParams(location.search).get('mode')==='practice';
const fromIntro=['intro','book'].includes(new URLSearchParams(location.search).get('from'));
const makeSession=()=>new ExplorationSession(415,{practice});
let session = makeSession(), visual, started = false, paused = true, sensory = false;
const guide=$('field-guide');
let bookReturn={startWhenReady:guide.dataset.closedBeforeReady==='1',resume:false};
addEventListener('stone-mu:book-open',()=>{bookReturn=bookReturnState({started,paused});resetInput();pause(true);});
addEventListener('stone-mu:book-close',()=>{if(!started){bookReturn.startWhenReady=true;if(!$('enter').disabled)$('enter').click();}
  else if(bookReturn.resume)pause(false);});
const minimap=createExplorationMap($('field-map'));
let physics;
let yaw = session.world.agent.angle, pitch = CAMERA.pitch, zoom=CAMERA.zoom, last = performance.now(), accumulator = 0;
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
  if(!next&&visual){if(sensory)drawSenses(senses,session,yaw,reducedMotion);else visual.render(session,yaw,pitch,0,true,zoom);minimap.draw(session,yaw,sensory,{started});}
}
function toggleView(next=!sensory) {
  sensory = typeof next==='boolean'?next:!sensory; senses.hidden = !sensory;
  stage.style.opacity = sensory ? '0' : '1';
  $('view').setAttribute('aria-pressed', String(sensory));
  $('view').textContent = sensory ? '切換第三人稱 · V' : '切換感知視角 · V';
  $('view-caption').textContent = sensory ? '感知視角 · 上方永遠是前方' : '第三人稱 · 看見棲地';
  $('sense-legend').hidden=!sensory;
  $('sense-readout').hidden=!sensory;
  $('experience').dataset.view=sensory?'sense':'landscape';
  if(sensory)drawSenses(senses,session,yaw,reducedMotion);
  minimap.draw(session,yaw,sensory,{started});
  if(started&&!paused) stage.focus({preventScroll:true});
}
$('view').onclick = () => toggleView();
$('enter').onclick = () => {
  started = true; paused = false; $('welcome').hidden = true;
  last = performance.now(); accumulator = 0; stage.focus({ preventScroll: true });
  minimap.draw(session,yaw,sensory,{started});
};
$('pause').onclick = () => pause(!paused); $('resume').onclick = () => pause(false);
$('sound').onclick = () => { syncSound(); sound.setEnabled($('sound').getAttribute('aria-pressed') !== 'true'); };
function setZoom(value) {zoom=value;$('lens-zoom').value=String(value);}
function resetLens() {yaw=session.world.agent.angle;pitch=CAMERA.pitch;setZoom(CAMERA.zoom);}
$('lens-zoom').oninput=event=>setZoom(Number(event.target.value));
$('reset-lens').onclick=resetLens;
function toggleInterface() {
  const quiet=$('experience').dataset.hud!=='quiet';$('experience').dataset.hud=quiet?'quiet':'full';
  $('interface').setAttribute('aria-pressed',String(quiet));$('interface').textContent=quiet?'顯示資訊 · H':'收起資訊 · H';
  if(started&&!paused) stage.focus({preventScroll:true});
}
$('interface').onclick=toggleInterface;
$('drought').onclick = () => { session.startDrought(); pause(false); };
$('restart').onclick = () => {
  physics?.dispose();
  session = makeSession(); yaw = session.world.agent.angle; resetLens();hudTime=-1;
  physics=new ContactPhysics(session.world);
  visual.reset(); pause(false);
};
addEventListener('keydown', event => {
  if(guide.open)return;
  if(event.target.matches?.('input,textarea,select')&&event.code!=='Escape') return;
  if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyA','KeyS','KeyD'].includes(event.code)) {
    if (!started || paused) return;
    event.preventDefault(); keys.add(event.code);
  }
  if (event.repeat) return;
  if (event.code === 'KeyV' && started && !paused) toggleView();
  if (event.code === 'KeyM' && started) minimap.toggle();
  if (event.code === 'KeyC' && started && !paused) resetLens();
  if (event.code === 'KeyH' && started && !paused) toggleInterface();
  if (event.code === 'Escape') { event.preventDefault(); pause(!paused); }
});
addEventListener('keyup', event => keys.delete(event.code));
addEventListener('blur', () => { resetInput(); pause(true); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); syncSound(); });
addEventListener('pagehide', () => sound.update(session.world, { hidden: true }));
$('experience').addEventListener('pointerdown', event => {
  if (paused || !started || event.target.closest('button,a,input,summary,details')) return;
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
  stage.setPointerCapture(event.pointerId);
});
stage.addEventListener('pointermove', event => {
  if (!drag || drag.id !== event.pointerId) return;
  yaw += (event.clientX - drag.x) * 0.005;
  if(!sensory) pitch = Math.max(-.85, Math.min(.85, pitch + (event.clientY - drag.y) * .003));
  drag.x = event.clientX; drag.y = event.clientY;
});
for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) stage.addEventListener(event, () => { drag = null; });
$('experience').addEventListener('wheel',event=>{
  if(!started||paused||sensory||event.ctrlKey||event.target.closest('button,a,input,details')) return;
  event.preventDefault();setZoom(zoomCamera(zoom,event.deltaY));
},{passive:false});
for (const button of document.querySelectorAll('[data-move]')) {
  button.onpointerdown = event => {
    if (paused || !started) return;
    event.preventDefault(); button.setPointerCapture(event.pointerId); touches.add(button.dataset.move);
  };
  for (const event of ['pointerup','pointercancel','lostpointercapture']) button.addEventListener(event, () => touches.delete(button.dataset.move));
}
function input(dt) {
  const controls={forward:keys.has('KeyW')||keys.has('ArrowUp')||touches.has('forward'),
    back:keys.has('KeyS')||keys.has('ArrowDown')||touches.has('back'),
    right:keys.has('KeyD')||keys.has('ArrowRight')||touches.has('right'),
    left:keys.has('KeyA')||keys.has('ArrowLeft')||touches.has('left')};
  const result=steeringInput(controls,yaw,dt);yaw=result.yaw;return result.input;
}
function resize() {
  const ratio = Math.min(devicePixelRatio || 1, innerWidth <= 760 ? 1.75 : 2);
  senses.width = Math.round(innerWidth * ratio); senses.height = Math.round(innerHeight * ratio);
  visual?.resize();
  if(visual&&!sensory)visual.render(session,yaw,pitch,0,true,zoom);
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
  $('condition').dataset.event=s.phase==='dormant'?'rest':'idle';
  if(s.phase==='active') {
    const w=session.world,recent=session.pulses.findLast(p=>p.strength>.4&&w.time-p.born<1.6);
    if(session.touch&&w.time-session.touch.born<.6) {
      $('condition').textContent=`${directionLabel(relativeSignal(session.touch,w.agent,yaw).angle)}碰到建材，轉身可沿邊繞行。`;
      $('condition').dataset.event='touch';
    } else if(w.time-session.lastDrinkAt<.35) {
      $('condition').textContent='正在吸水 · 身體逐漸舒展';$('condition').dataset.event='drink';
    } else if(sensory&&recent) {
      $('condition').textContent=`${directionLabel(relativeSignal(recent,w.agent,yaw).angle)}傳來震動。`;
      $('condition').dataset.event='wave';
    } else if(!sensory) {
      const taking=w.stones.filter(s=>s.grab?.ownerId===w.agent.id).length;
      const placing=w.stones.filter(s=>s.drop?.ownerId===w.agent.id&&s.carrier).length;
      if(taking&&placing) $('condition').textContent=`觸手正在托起 ${taking} 顆、放下 ${placing} 顆石頭。`;
      else if(taking) $('condition').textContent=`觸手正在同時托起 ${taking} 顆石頭。`;
      else if(placing) $('condition').textContent=`觸手正在同時放下 ${placing} 顆石頭。`;
    }
  }
}
function tick(now) {
  const dt = Math.min((now - last) / 1000, 0.1); last = now;
  if(guide.open){requestAnimationFrame(tick);return;}
  if (!paused && started) {
    accumulator += dt;
    while (accumulator >= 1 / 30) {
      session.step(1 / 30, input(1/30)); physics.step(1/30);sound.step(session.world);
      sound.vibrations(session.pulses,session.world.agent,yaw,session.world.time);accumulator -= 1 / 30;
    }
  }
  if (sensory) {
    const field=drawSenses(senses,session,yaw,reducedMotion);
    const message=moistureDirection(field);
    if($('sense-readout').textContent!==message) $('sense-readout').textContent=message;
  } else visual.render(session, yaw, pitch, dt, paused, zoom);
  syncSound();minimap.draw(session,yaw,sensory,{started});
  if (session.world.time - hudTime > 0.12 || paused) { hud(); hudTime = session.world.time; }
  requestAnimationFrame(tick);
}
(async function boot() {
  try {
    $('enter').textContent='正在準備移動…';
    await initContactPhysics();
    $('enter').textContent='正在建立棲地…';physics=new ContactPhysics(session.world);
    visual = createExplorationVisual(stage, session, fail); resize(); hud();
    toggleView(practice);
    if(practice) {
      document.title='石殻姆 · 感知試走';
      document.querySelector('h1 small').textContent='感知試走';$('welcome-title').textContent='循著濕氣前行';
      document.querySelector('#welcome .overline').textContent='濕氣・碰觸・震動';
      $('welcome-copy').innerHTML='一處水、一段建材、一個震動來源。<br>先感受方向，再試著前進。<br>沒有指定順序，也沒有終點。';
      $('area-link').href='./exploration.html';$('area-link').textContent='前往完整棲地';
      $('world-link').href='./exploration.html';$('world-link').textContent='探索完整棲地';
    }
    $('error').hidden=true;
    // Show the ready scene even if a background tab defers its first animation frame.
    if(practice)drawSenses(senses,session,yaw,reducedMotion);
    else visual.render(session,yaw,pitch,0,true,zoom);
    minimap.draw(session,yaw,practice,{started:false});
    $('enter').disabled = false; $('enter').textContent = practice?'開始感知試走':'進入棲地';
    if((fromIntro||bookReturn.startWhenReady)&&!guide.open) $('enter').click();
    last = performance.now(); requestAnimationFrame(tick);
  } catch (error) { fail(error); }
})();
