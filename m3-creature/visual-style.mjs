const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

// 展示尺度與鏡頭；不改變生物水量、速度或碰撞。
export const CAMERA = Object.freeze({ zoom: 1, minZoom: .65, maxZoom: 1.8, pitch: .28 });
export function macroFraming(scale, zoom = CAMERA.zoom, pitch = CAMERA.pitch, aspect = 16/9) {
  const safeScale=clamp(Number.isFinite(scale)?scale:1,.04,1.2);
  const size = .32 + .68 * safeScale;
  const distance = 2.7 * clamp(zoom, CAMERA.minZoom, CAMERA.maxZoom) * size * Math.max(1,.8/Math.max(.25,aspect));
  const tilt = clamp(pitch, -.85, .85);
  return { distance, height: Math.max(.24, distance * (.18 + Math.sin(tilt) * .48)),
    targetHeight: Math.max(.035, .12 * safeScale)+Math.max(0,-tilt-.08)*distance*1.4, fov: 43 };
}
export function zoomCamera(zoom, wheelDelta) {
  return clamp(zoom * Math.exp(clamp(wheelDelta, -180, 180) * .0015), CAMERA.minZoom, CAMERA.maxZoom);
}
export function moistureDirection(field) {
  if (field.contrast < .035) return field.ambient > .68 ? '四周濕潤' : '濕氣方向尚不明顯';
  // 寬光帶的重心，不因相鄰取樣值微小改變而跳方向。
  let x = 0, y = 0;
  for (const b of field.bins) { const weight = b.strength ** 3; x += Math.sin(b.angle) * weight; y += Math.cos(b.angle) * weight; }
  const angle = Math.atan2(x, y), sector = Math.round(angle / (Math.PI / 4));
  return `${['前方','右前方','右側','右後方','後方','左後方','左側','左前方'][(sector + 8) % 8]}較濕潤`;
}
