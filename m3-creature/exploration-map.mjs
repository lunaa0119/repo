import {humiditySignals,relativeSignal} from './perception-control.mjs?v=20261228-journal2';

// Discovery is player knowledge, kept outside the biological simulation.
export class DiscoveryMap {
 constructor(bounds,cell=.8){this.bounds={...bounds};this.cell=cell;this.seen=new Set();this.water=new Map();}
 key(x,z){return `${Math.floor(x/this.cell)},${Math.floor(z/this.cell)}`;}
 has(x,z){return this.seen.has(this.key(x,z));}
 reveal(session,radius=5){const {agent}=session.world,c=this.cell;
  for(let x=Math.floor((agent.x-radius)/c);x<=Math.ceil((agent.x+radius)/c);x++)for(let z=Math.floor((agent.z-radius)/c);z<=Math.ceil((agent.z+radius)/c);z++){
   const px=(x+.5)*c,pz=(z+.5)*c;if(Math.abs(px)>this.bounds.x||Math.abs(pz)>this.bounds.z||Math.hypot(px-agent.x,pz-agent.z)>radius)continue;this.seen.add(`${x},${z}`);}
  session.pools.forEach((pool,i)=>{if(Math.hypot(pool.x-agent.x,pool.z-agent.z)<radius)this.water.set(i,{x:pool.x,z:pool.z,wet:pool.water>1});});
 }
}
export function createExplorationMap(panel){
 const canvas=panel.querySelector('canvas'),caption=panel.querySelector('.map-caption'),title=panel.querySelector('.map-title'),context=canvas.getContext('2d');
 let knowledge,lastSession,lastUpdate=-Infinity,lastOpen,lastStarted;
 function reset(session){knowledge=new DiscoveryMap(session.bounds);lastSession=session;lastUpdate=-Infinity;}
 function draw(session,yaw,sensory,{started=true}={}){
  if(lastSession!==session)reset(session);
  const time=session.world.time;if(time-lastUpdate<.16&&panel.dataset.mode===(sensory?'sense':'landscape')&&lastOpen===panel.open&&lastStarted===started)return;lastUpdate=time;lastOpen=panel.open;lastStarted=started;
  panel.dataset.mode=sensory?'sense':'landscape';
  title.textContent=sensory?'感知方向':'探索手繪圖';canvas.setAttribute('aria-label',sensory?'只顯示濕氣與已發生震動的方向，不顯示地形':'已探索的棲地、發現的水源與目前朝向');
  if(!sensory&&started)knowledge.reveal(session);
  if(!panel.open)return;
  const ratio=Math.min(devicePixelRatio||1,2),size=Math.round(canvas.clientWidth*ratio);
  if(size<1)return;if(canvas.width!==size||canvas.height!==size){canvas.width=canvas.height=size;}
  const ctx=context,w=size;ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,w,w);ctx.scale(w/200,w/200);
  ctx.fillStyle='#e6e0e5';ctx.fillRect(0,0,200,200);
  ctx.strokeStyle='#a194a61f';ctx.lineWidth=.5;for(let i=20;i<200;i+=20){ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i,200);ctx.moveTo(0,i);ctx.lineTo(200,i);ctx.stroke();}
  if(sensory){drawDirections(ctx,session,yaw);caption.textContent='上方是前方 · 光暈為濕氣，短波為震動';return;}
  const b=session.bounds,scale=174/(Math.max(b.x,b.z)*2),X=x=>100+x*scale,Z=z=>100+z*scale;
  ctx.save();ctx.beginPath();for(const cell of knowledge.seen){const [x,z]=cell.split(',').map(Number);ctx.rect(X(x*knowledge.cell),Z(z*knowledge.cell),knowledge.cell*scale+.2,knowledge.cell*scale+.2);}ctx.clip();
  ctx.fillStyle='#c4bccd';ctx.fillRect(0,0,200,200);ctx.strokeStyle='#8d819b';ctx.lineWidth=.55;
  for(const t of session.trees){ctx.fillStyle='#aaa2b4';ctx.beginPath();ctx.arc(X(t.x),Z(t.z),(t.radius+1)*scale,0,Math.PI*2);ctx.fill();}
  for(const p of session.fragments){ctx.save();ctx.translate(X(p.x),Z(p.z));ctx.rotate(p.angle);ctx.fillStyle='#b5adb8';ctx.fillRect(-p.w*scale/2,-p.d*scale/2,p.w*scale,p.d*scale);ctx.strokeRect(-p.w*scale/2,-p.d*scale/2,p.w*scale,p.d*scale);ctx.restore();}
  ctx.restore();
  for(const p of knowledge.water.values()){ctx.fillStyle=p.wet?'#6e9da2':'#b4a7ba';ctx.beginPath();ctx.arc(X(p.x),Z(p.z),2.2,0,Math.PI*2);ctx.fill();}
  const a=session.world.agent;ctx.save();ctx.translate(X(a.x),Z(a.z));ctx.rotate(yaw+Math.PI/2);ctx.fillStyle='#6a4e83';ctx.strokeStyle='#f6eff8';ctx.lineWidth=.8;
  ctx.beginPath();ctx.moveTo(0,-5);ctx.lineTo(3.2,3.5);ctx.lineTo(0,2);ctx.lineTo(-3.2,3.5);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
  ctx.fillStyle='#9b8ca6';ctx.font='9px GenWanMin,serif';ctx.fillText('北',184,14);ctx.strokeStyle='#b0a3b8';ctx.strokeRect(6.5,6.5,187,187);
  caption.textContent='紫：位置　藍：已發現的水源';
 }
 return {draw,reset,toggle(){panel.open=!panel.open;lastUpdate=-Infinity;},get knowledge(){return knowledge;}};
}
function drawDirections(ctx,session,yaw){
 const field=humiditySignals(session,yaw),a=session.world.agent,time=session.world.time;
 ctx.strokeStyle='#b8a9c2';ctx.lineWidth=.6;ctx.beginPath();ctx.arc(100,100,69,0,Math.PI*2);ctx.stroke();
 if(field.contrast>.035)for(const bin of field.bins){ctx.strokeStyle=`rgba(139,110,156,${bin.strength*.85})`;ctx.lineWidth=2.8;
  ctx.beginPath();ctx.arc(100,100,68,bin.angle-Math.PI/2-.07,bin.angle-Math.PI/2+.07);ctx.stroke();}
 for(const pulse of session.pulses){const age=time-pulse.born,signal=relativeSignal(pulse,a,yaw);if(age<0||age>3||signal.distance>13)continue;
  const alpha=Math.min(.8,pulse.strength*(1-signal.distance/13)*(1-age/3));ctx.strokeStyle=`rgba(142,103,171,${alpha})`;ctx.lineWidth=1;ctx.setLineDash([3,2]);
  const x=100+Math.sin(signal.angle)*53,y=100-Math.cos(signal.angle)*53;for(const r of [4,8,12]){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.stroke();}}
 ctx.setLineDash([]);
 ctx.fillStyle='#745984';ctx.beginPath();ctx.moveTo(100,93);ctx.lineTo(96,104);ctx.lineTo(104,104);ctx.closePath();ctx.fill();
 ctx.font='9px GenWanMin,serif';ctx.textAlign='center';ctx.fillStyle='#9b8ba4';ctx.fillText('前',100,18);
}
