import {humiditySignals,relativeSignal} from './perception-control.mjs?v=20261224-release1';

// 玩家介面的感知轉譯；只讀濕度與已發生的接觸／震動，沒有隱藏地圖輪廓。
export function drawSenses(canvas,session,yaw,reducedMotion=false) {
  const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height,a=session.world.agent,time=session.world.time;
  const cx=w*.5,cy=h*.56,r=Math.min(w,h)*.34,unit=Math.max(.7,w/1200),field=humiditySignals(session,yaw);
  ctx.fillStyle='#060c12';ctx.fillRect(0,0,w,h);ctx.globalCompositeOperation='screen';
  for (const b of field.bins) {
    const x=cx+Math.sin(b.angle)*r*.98,y=cy-Math.cos(b.angle)*r*.88;
    const size=r*(.22+b.strength*.20),g=ctx.createRadialGradient(x,y,0,x,y,size);
    const alpha=b.strength*.29+field.ambient*.012;
    g.addColorStop(0,`rgba(101,202,161,${alpha})`);g.addColorStop(.55,`rgba(65,148,135,${alpha*.5})`);g.addColorStop(1,'rgba(0,0,0,0)');
    ctx.fillStyle=g;ctx.fillRect(x-size,y-size,size*2,size*2);
  }
  for (const pulse of session.pulses) {
    const signal=relativeSignal(pulse,a,yaw),age=time-pulse.born;
    if (signal.distance>13||age<0||age>3) continue;
    const strength=pulse.strength*(1-signal.distance/13)*(1-age/3);
    const x=cx+Math.sin(signal.angle)*r*.94,y=cy-Math.cos(signal.angle)*r*.83;
    ctx.strokeStyle=`rgba(209,166,238,${strength*.9})`;ctx.lineWidth=1.6*unit;
    for(let j=0;j<3;j++) {
      const radius=r*(.035+(reducedMotion?.12:age*.11)+j*.045);
      ctx.beginPath();ctx.ellipse(x,y,radius,radius*.6,0,0,Math.PI*2);ctx.stroke();
    }
  }
  const touching=session.touch,age=touching?time-touching.born:Infinity;
  if (age<.65) {
    const {angle}=relativeSignal(touching,a,yaw);
    ctx.strokeStyle=`rgba(240,184,114,${(1-age/.65)*.85})`;ctx.lineWidth=12*unit;
    ctx.beginPath();ctx.arc(cx,cy,r*.27,angle-Math.PI/2-.44,angle-Math.PI/2+.44);ctx.stroke();
  }
  const drinking=time-(session.lastDrinkAt??-Infinity)<.5;
  if (drinking) {
    const glow=ctx.createRadialGradient(cx,cy,0,cx,cy,r*.32);
    glow.addColorStop(0,'rgba(152,231,189,.2)');glow.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=glow;
    ctx.fillRect(cx-r*.32,cy-r*.32,r*.64,r*.64);
  }
  ctx.globalCompositeOperation='source-over';
  ctx.strokeStyle=drinking?'#a8dfbc':'#718690';ctx.lineWidth=1.3*unit;
  ctx.beginPath();ctx.ellipse(cx,cy,r*.10,r*.065,0,0,Math.PI*2);ctx.stroke();
  // 這些固定標記表示玩家的朝向，並非眼睛看見的物件。
  ctx.fillStyle='#a2b6b9';ctx.beginPath();ctx.moveTo(cx,cy-r*.43);ctx.lineTo(cx-r*.023,cy-r*.37);ctx.lineTo(cx+r*.023,cy-r*.37);ctx.closePath();ctx.fill();
  ctx.font=`${Math.max(12,w*.011)}px GenWanMin,serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#85979d';
  ctx.fillText('前方',cx,cy-r*1.16);ctx.fillText('左',cx-r*1.22,cy);ctx.fillText('右',cx+r*1.22,cy);
  ctx.fillStyle='#4f6671';ctx.fillText('後方',cx,cy+r*1.05);
  if (a.speed>.01&&!reducedMotion) {
    ctx.fillStyle='rgba(145,177,178,.25)';
    for(let i=0;i<8;i++) {const phase=(a.distance*1.7+i/8)%1;
      ctx.fillRect(cx+Math.sin(i*2.4)*r*.19,cy+r*(.17+phase*.4),unit,unit*3);}
  }
}
