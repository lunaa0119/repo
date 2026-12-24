import {introFrame,INTRO_SAMPLE_SECONDS} from './intro-timeline.mjs?v=20261224-release1';
import {experienceFrame,WORLD_ENTRY} from './experience-flow.mjs?v=20261224-release1';
const $=id=>document.getElementById(id),play=$('play'),replay=$('replay'),progress=$('progress');
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
const journey=new URLSearchParams(location.search).get('journey')==='1',duration=experienceFrame(0,journey).duration;
let elapsed=0,running=false,previous=0;
function paint() {
  const frame=introFrame(elapsed,reducedMotion);
  $('camera').style.transform=`translate(${frame.x}%,${frame.y}%) rotate(${frame.rotation}deg) scale(${frame.scale})`;
  $('meteor').style.opacity=String(frame.meteor);$('glow').style.opacity=String(frame.glow);
  $('meteor').style.transform=`translate(${frame.meteorX}%,${frame.meteorY}%) scale(${frame.meteorScale})`;
  $('street').style.filter=`brightness(${1+frame.glow*.25})`;
  $('dust').style.opacity=String(frame.dust);$('flash').style.opacity=String(frame.flash);$('blackout').style.opacity=String(frame.black);
  const flow=experienceFrame(elapsed,journey);$('time-card').hidden=!journey||flow.timeCard===0;$('time-card').style.opacity=String(flow.timeCard);
  progress.value=String(elapsed);$('time').textContent=`00:${String(Math.floor(elapsed)).padStart(2,'0')} / 00:${String(duration).padStart(2,'0')}`;
  play.textContent=running?'暫停':elapsed>=duration?'重新播放':'播放開場';
  play.setAttribute('aria-pressed',String(running));
}
function start() {if(elapsed>=duration) elapsed=0;running=true;previous=performance.now();paint();}
play.onclick=()=>{if(running){running=false;paint();}else start();};
replay.onclick=()=>{elapsed=0;start();};
progress.oninput=()=>{elapsed=Number(progress.value);previous=performance.now();paint();};
document.addEventListener('visibilitychange',()=>{if(document.hidden){running=false;paint();}});
function tick(now) {
  if (running) {elapsed=Math.min(duration,elapsed+Math.max(0,Math.min(.1,(now-previous)/1000)));previous=now;
    if(elapsed>=duration) running=false;paint();
    if(journey&&elapsed>=duration) {location.replace(WORLD_ENTRY);return;}}
  requestAnimationFrame(tick);
}
try {
  await Promise.all([$('street').decode(),$('meteor').decode(),$('dust').decode()]);
  progress.max=String(duration);
  $('loading').hidden=true;play.disabled=replay.disabled=progress.disabled=false;
  if(journey) document.querySelector('header>span').textContent='開場 → 五千萬年後';
  paint();requestAnimationFrame(tick);if(journey) start();
} catch { $('loading').textContent='畫面未能載入，請重新整理頁面。'; }
