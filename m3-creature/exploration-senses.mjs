import {humiditySignals,relativeSignal} from './perception-control.mjs?v=20261228-journal2';

// 玩家介面的感知轉譯；只讀濕度與已發生的接觸／震動，沒有隱藏地圖輪廓。
export function drawSenses(canvas,session,yaw,reducedMotion=false) {
  const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height,a=session.world.agent,time=session.world.time;
  const cx=w*.5,cy=h*.55,r=Math.min(w,h)*.34,unit=Math.max(.7,w/1200),field=humiditySignals(session,yaw);
  const dark=ctx.createRadialGradient(cx,cy,0,cx,cy,Math.max(w,h)*.65);
  dark.addColorStop(0,'#111d20');dark.addColorStop(.6,'#080f14');dark.addColorStop(1,'#04080d');
  ctx.fillStyle=dark;ctx.fillRect(0,0,w,h);ctx.globalCompositeOperation='screen';
  for (const b of field.bins) {
    const x=cx+Math.sin(b.angle)*r*1.04,y=cy-Math.cos(b.angle)*r*.88;
    const size=r*(.3+b.strength*.26),g=ctx.createRadialGradient(x,y,0,x,y,size);
    const alpha=b.strength*.09*Math.min(1,field.contrast/.1)+field.ambient*.004;
    g.addColorStop(0,`rgba(215,188,235,${alpha})`);g.addColorStop(.5,`rgba(138,106,163,${alpha*.5})`);g.addColorStop(1,'rgba(0,0,0,0)');
    ctx.fillStyle=g;ctx.fillRect(x-size,y-size,size*2,size*2);
    // 連續外緣光帶只表現濕度方向，不是環境輪廓。
    if(b.strength>.18&&field.contrast>.035) {
      ctx.strokeStyle=`rgba(199,173,219,${b.strength*.4})`;ctx.lineWidth=2*unit;
      ctx.beginPath();ctx.ellipse(cx,cy,r*1.05,r*.89,0,b.angle-Math.PI/2-.09,b.angle-Math.PI/2+.09);ctx.stroke();
    }
  }
  for (const pulse of session.pulses) {
    const signal=relativeSignal(pulse,a,yaw),age=time-pulse.born;
    if (signal.distance>13||age<0||age>3) continue;
    const strength=pulse.strength*(1-signal.distance/13)*(1-age/3);
    const x=cx+Math.sin(signal.angle)*r*.94,y=cy-Math.cos(signal.angle)*r*.83;
    ctx.strokeStyle=`rgba(206,174,226,${Math.min(.85,strength*.65)})`;ctx.lineWidth=1.6*unit;ctx.setLineDash([7*unit,5*unit]);
    for(let j=0;j<3;j++) {
      const radius=r*(.035+(reducedMotion?.12:age*.11)+j*.045);
      ctx.beginPath();ctx.ellipse(x,y,radius,radius*.6,0,0,Math.PI*2);ctx.stroke();
    }
  }
  ctx.setLineDash([]);
  const touching=session.touch,age=touching?time-touching.born:Infinity;
  if (age<.65) {
    const {angle}=relativeSignal(touching,a,yaw);
    const alpha=1-age/.65,x=cx+Math.sin(angle)*r*.25,y=cy-Math.cos(angle)*r*.25;
    const glow=ctx.createRadialGradient(x,y,0,x,y,r*.33);
    glow.addColorStop(0,`rgba(225,177,108,${alpha*.22})`);glow.addColorStop(1,'rgba(0,0,0,0)');
    ctx.fillStyle=glow;ctx.fillRect(x-r*.33,y-r*.33,r*.66,r*.66);
    ctx.strokeStyle=`rgba(240,193,135,${alpha*.85})`;ctx.lineWidth=5*unit;
    ctx.beginPath();ctx.arc(cx,cy,r*.25,angle-Math.PI/2-.44,angle-Math.PI/2+.44);ctx.stroke();
  }
  const drinking=time-(session.lastDrinkAt??-Infinity)<.5;
  if (drinking) {
    const glow=ctx.createRadialGradient(cx,cy,0,cx,cy,r*.32);
    glow.addColorStop(0,'rgba(152,231,189,.2)');glow.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=glow;
    ctx.fillRect(cx-r*.32,cy-r*.32,r*.64,r*.64);
  }
  ctx.globalCompositeOperation='source-over';
  const bodySize=.72+Math.min(1,a.scale)*.28,breath=reducedMotion?1:1+Math.sin(time*1.4)*.025;
  ctx.strokeStyle=drinking?'#b9e6c7':'#8dada6';ctx.lineWidth=1.3*unit;
  ctx.beginPath();ctx.ellipse(cx,cy,r*.12*bodySize*breath,r*.077*bodySize/breath,0,0,Math.PI*2);ctx.stroke();
  ctx.strokeStyle='rgba(141,173,166,.13)';ctx.lineWidth=1*unit;
  ctx.beginPath();ctx.ellipse(cx,cy,r*.17,r*.115,0,0,Math.PI*2);ctx.stroke();
  // 這些固定標記表示玩家的朝向，並非眼睛看見的物件。
  ctx.fillStyle='#b4c5bc';ctx.beginPath();ctx.moveTo(cx,cy-r*.33);ctx.lineTo(cx-r*.018,cy-r*.28);ctx.lineTo(cx+r*.018,cy-r*.28);ctx.closePath();ctx.fill();
  ctx.font=`${Math.max(12,w*.011)}px GenWanMin,serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#85979d';
  ctx.fillText('前方',cx,cy-r*1.16);ctx.fillText('左',cx-r*1.22,cy);ctx.fillText('右',cx+r*1.22,cy);
  ctx.fillStyle='#4f6671';ctx.fillText('後方',cx,cy+r*1.05);
  if (a.speed>.01&&!reducedMotion) {
    ctx.fillStyle='rgba(145,177,178,.25)';
    for(let i=0;i<8;i++) {const phase=(a.distance*1.7+i/8)%1;
      ctx.fillRect(cx+Math.sin(i*2.4)*r*.19,cy+r*(.17+phase*.4),unit,unit*3);}
  }
  return field;
}
