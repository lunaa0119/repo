// 光暈與波紋是給玩家理解感濕／感振的轉譯，不是生物的視覺。
export function drawSenses(canvas, session, yaw, reducedMotion = false) {
  const ctx = canvas.getContext('2d'), w = canvas.width, h = canvas.height;
  const a = session.world.agent, time = session.world.time, cx = w * 0.5, cy = h * 0.52;
  const radius = Math.min(w, h) * 0.33;
  ctx.fillStyle = '#080e14'; ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'screen';
  // 只抽樣附近的濕度場；不讀取水窪或建築幾何來繪製輪廓。
  for (let i = 0; i < 32; i++) {
    const angle = i / 32 * Math.PI * 2, heading = yaw + angle;
    const near = session.humidityAt(session.world, a.x + Math.cos(heading) * 2.5, a.z + Math.sin(heading) * 2.5);
    const far = session.humidityAt(session.world, a.x + Math.cos(heading) * 5.5, a.z + Math.sin(heading) * 5.5);
    const wet = Math.max(0, (near * 0.6 + far * 0.4 - 0.15) / 0.85);
    const breathe = reducedMotion ? 1 : 0.94 + Math.sin(time * 0.5 + angle * 3) * 0.06;
    const x = cx + Math.sin(angle) * radius * 1.05, y = cy - Math.cos(angle) * radius * 0.72;
    const size = radius * (0.35 + wet * 0.5) * breathe;
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, size);
    gradient.addColorStop(0, `rgba(92,163,145,${wet * 0.055})`);
    gradient.addColorStop(0.5, `rgba(56,101,110,${wet * 0.045})`); gradient.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gradient; ctx.fillRect(x - size, y - size, size * 2, size * 2);
  }
  for (const pulse of session.pulses) {
    const dx = pulse.x - a.x, dz = pulse.z - a.z, distance = Math.hypot(dx, dz);
    if (distance > 13) continue;
    const age = time - pulse.born, relative = Math.atan2(dz, dx) - yaw;
    const strength = pulse.strength * (1 - distance / 13) * Math.max(0, 1 - age / 3);
    const x = cx + Math.sin(relative) * radius * 1.05, y = cy - Math.cos(relative) * radius * 0.72;
    ctx.strokeStyle = `rgba(198,166,211,${strength * 0.7})`; ctx.lineWidth = Math.max(1, w / 1100);
    for (let ring = 0; ring < 3; ring++) {
      const r = radius * (0.04 + age * 0.17 + ring * 0.07);
      ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.55, relative * 0.15, 0, Math.PI * 2); ctx.stroke();
    }
  }
  ctx.globalCompositeOperation = 'source-over';
  // 身體的水量只改變內部光感，沒有地圖、透視輪廓或隔空辨物。
  const body = ctx.createRadialGradient(cx, h * 0.9, 0, cx, h * 0.9, radius * 0.8);
  body.addColorStop(0, `rgba(166,151,186,${a.water / 260 * 0.14})`); body.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = body; ctx.fillRect(0, 0, w, h);
}
