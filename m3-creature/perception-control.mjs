// 螢幕上方固定是面向；左右鍵轉身，不側移。
export function steeringInput(buttons,yaw,dt) {
  const turn=Number(!!buttons.right)-Number(!!buttons.left);
  const heading=yaw+turn*1.35*Math.max(0,Math.min(.1,dt));
  const forward=Number(!!buttons.forward)-Number(!!buttons.back);
  return {yaw:heading,input:{x:Math.cos(heading)*forward,z:Math.sin(heading)*forward,heading}};
}
export function relativeSignal(source,agent,yaw) {
  const dx=source.x-agent.x,dz=source.z-agent.z,angle=Math.atan2(dz,dx)-yaw;
  return {angle:Math.atan2(Math.sin(angle),Math.cos(angle)),pan:Math.sin(angle),distance:Math.hypot(dx,dz)};
}
export function directionLabel(angle) {
  const a=Math.atan2(Math.sin(angle),Math.cos(angle));
  return Math.abs(a)<Math.PI/4?'前方':Math.abs(a)>3*Math.PI/4?'後方':a>0?'右側':'左側';
}
export function humiditySignals(session,yaw) {
  const a=session.world.agent,bins=Array.from({length:40},(_,i)=>{
    const angle=i/40*Math.PI*2,heading=yaw+angle;
    const value=session.humidityAt(session.world,a.x+Math.cos(heading)*2,a.z+Math.sin(heading)*2)*.65
      +session.humidityAt(session.world,a.x+Math.cos(heading)*4.5,a.z+Math.sin(heading)*4.5)*.35;
    return {angle,value};
  });
  const min=Math.min(...bins.map(b=>b.value)),max=Math.max(...bins.map(b=>b.value));
  for(const b of bins) b.strength=Math.max(0,(b.value-min)/Math.max(.18,max-min));
  return {bins,ambient:session.humidityAt(session.world,a.x,a.z),contrast:max-min};
}
