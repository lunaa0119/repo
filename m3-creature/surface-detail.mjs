import * as T from '../m2-species/vendor/three.module.js';

// 所有細節在本機產生，不另下載貼圖；固定種子避免每次重整改變質感。
export function grain(x, y, seed = 0) {
  let n = Math.imul(x ^ seed, 374761393) + Math.imul(y, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}
export function noise(x, y, seed = 0, period = 0) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const wrap = n => period ? ((n % period) + period) % period : n;
  const a = grain(wrap(ix), wrap(iy), seed), b = grain(wrap(ix + 1), wrap(iy), seed);
  const c = grain(wrap(ix), wrap(iy + 1), seed), d = grain(wrap(ix + 1), wrap(iy + 1), seed);
  return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
}
export function relief(x, y, seed = 0, period = 0) {
  return noise(x, y, seed, period) * 0.56 + noise(x * 2, y * 2, seed + 13, period * 2) * 0.27
    + noise(x * 4, y * 4, seed + 29, period * 4) * 0.12 + noise(x * 8, y * 8, seed + 43, period * 8) * 0.05;
}
export function groundHeight(x, z) {
  return 0.007 + 0.014 * (relief(x * 0.9, z * 0.9, 91) - 0.5)
    + 0.004 * Math.sin(x * 2.4 + z) * Math.sin(z * 1.8);
}

function texture(canvas, colour = false) {
  const t = new T.CanvasTexture(canvas);
  if (colour) t.colorSpace = T.SRGBColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  return t;
}

export function createSurfaceMaps(kind, anisotropy = 4) {
  const size = kind === 'soil' || kind === 'concrete' ? 1024 : 512;
  const canvases = Array.from({ length: 3 }, () => {
    const c = document.createElement('canvas'); c.width = c.height = size; return c;
  });
  const contexts = canvases.map(c => c.getContext('2d'));
  const images = contexts.map(ctx => ctx.createImageData(size, size));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size, i = (y * size + x) * 4;
    const coarse = relief(u * 12, v * 12, 164, 12);
    const fine = noise(u * 150, v * 150, 41, 150), speck = grain(x, y, 27);
    let rgb, height, rough;
    if (kind === 'soil') {
      const pit = Math.max(0, 0.31 - fine) * 1.7;
      const s = 0.76 + coarse * 0.46 + (speck - 0.5) * 0.22 - pit;
      rgb = [91 * s, 98 * s, 83 * s];
      height = coarse * 0.42 + fine * 0.4 + speck * 0.18;
      rough = 0.68 + coarse * 0.25;
    } else if (kind === 'stone') {
      const vein = Math.exp(-Math.abs(Math.sin(u * Math.PI * 6 + v * Math.PI * 2 + coarse * 9)) * 30);
      const quartz = speck > 0.977 ? 0.11 : 0;
      const s = 0.63 + coarse * 0.21 + (fine - 0.5) * 0.13 + vein * 0.075 + quartz;
      rgb = [255 * s, 252 * s, 246 * s];
      height = coarse * 0.45 + fine * 0.44 + speck * 0.11;
      rough = 0.64 + fine * 0.32 - quartz;
    } else if (kind === 'concrete') {
      const pores=noise(u*72,v*72,311,72), pebbles=noise(u*37,v*37,519,37);
      const pore = Math.max(0, .32 - pores) * 1.25;
      const aggregate = pebbles>.64 ? (pebbles-.64)*.65 : speck < .012 ? -.1 : 0;
      const s = .74 + coarse*.18 + (fine-.5)*.11 + aggregate - pore;
      rgb = [185*s,184*s,174*s]; height = .48 + fine*.17 + coarse*.13 + aggregate - pore*.7;
      rough = .72 + pores*.25;
    } else if (kind === 'rust') {
      const crust=noise(u*44,v*44,418,44), ribs=(.5+.5*Math.sin(v*Math.PI*120+u*5))**12;
      rgb=[72+coarse*58+crust*24,47+coarse*28,31+coarse*18];
      height=coarse*.35+crust*.3+ribs*.2;rough=.7+coarse*.27;
    } else if (kind === 'bark') {
      const groove = Math.pow(0.5 + 0.5 * Math.sin(u * Math.PI * 32 + coarse * 5 + Math.sin(v * Math.PI * 4)), 5);
      const s = 0.55 + coarse * 0.35 + fine * 0.14 - groove * 0.23;
      rgb = [92 * s, 91 * s, 75 * s]; height = 0.3 + coarse * 0.25 + fine * 0.1 - groove * 0.2;
      rough = 0.86 + fine * 0.12;
    } else if (kind === 'fluid') {
      const flow = 0.5 + 0.5 * Math.sin(u * Math.PI * 6 + v * Math.PI * 2 + coarse * 7);
      rgb = [177 + flow * 42, 193 + flow * 35, 164 + flow * 40];
      height = coarse; rough = 0.7;
    } else if (kind === 'leaf') {
      const midrib=Math.exp(-Math.abs(u-.5)*180),ribs=(.5+.5*Math.cos((v+Math.abs(u-.5)*.37)*Math.PI*24))**24;
      const s=.83+coarse*.17+fine*.05+midrib*.06+ribs*.025;
      rgb=[111*s,127*s,88*s];height=.45+midrib*.22+ribs*.07+(fine-.5)*.07;rough=.77+coarse*.17;
    } else {
      // 細褶與流紋只是視覺提案，不代表新增器官或細胞構造。
      const fold = Math.sin(u*Math.PI*10+Math.sin(v*Math.PI*4)*1.4+coarse*7);
      const s = 0.88 + coarse * 0.1;
      rgb = [255 * s, 252 * s, 255 * s];
      height = 0.5 + fold*.035 + (fine-.5)*.045;
      rough = .58 + coarse*.18;
    }
    for (let c = 0; c < 3; c++) {
      images[0].data[i + c] = Math.max(0, Math.min(255, rgb[c]));
      images[1].data[i + c] = Math.max(0, Math.min(255, height * 255));
      images[2].data[i + c] = Math.max(0, Math.min(255, rough * 255));
    }
    for (const image of images) image.data[i + 3] = 255;
  }
  contexts.forEach((ctx, i) => ctx.putImageData(images[i], 0, 0));
  const maps = { map: texture(canvases[0], true), bumpMap: texture(canvases[1]), roughnessMap: texture(canvases[2]) };
  for (const t of Object.values(maps)) t.anisotropy = anisotropy;
  if (kind === 'soil') for (const t of Object.values(maps)) t.repeat.set(5, 3.5);
  return maps;
}

export function softContactTexture() {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(32, 32, 5, 32, 32, 31);
  gradient.addColorStop(0, 'rgba(12,10,8,0.42)');
  gradient.addColorStop(0.55, 'rgba(12,10,8,0.2)');
  gradient.addColorStop(1, 'rgba(12,10,8,0)');
  ctx.fillStyle = gradient; ctx.fillRect(0, 0, 64, 64);
  return texture(canvas, true);
}
