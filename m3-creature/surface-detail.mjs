import * as T from '../m2-species/vendor/three.module.js?v=chunks2';

// 固定種子的地形及材質；圖像參考不直接貼到地面。
import {grain,noise,relief} from './terrain.mjs?v=20261228-fieldbook1';
export {grain,noise,relief,groundHeight,groundNormal,groundMeshData} from './terrain.mjs?v=20261228-fieldbook1';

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
      const pit = Math.max(0, 0.31 - fine) * .6;
      const s = .78 + coarse*.32 + (speck-.5)*.15-pit;
      rgb = [125*s,117*s,99*s];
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
      const pores=noise(u*104,v*104,311,104),pebbles=noise(u*45,v*45,519,45);
      const pore=Math.max(0,.31-pores)*1.15,aggregate=Math.max(0,pebbles-.60)*.62;
      const s=.77+coarse*.11+(fine-.5)*.10+(speck-.5)*.09+aggregate-pore;
      rgb=[174*s,176*s,172*s];height=.46+fine*.2+coarse*.08+aggregate-pore*.75;
      rough=.8+pores*.18;
    } else if (kind === 'rust') {
      const crust=noise(u*44,v*44,418,44), ribs=(.5+.5*Math.sin(v*Math.PI*120+u*5))**12;
      const bare=Math.max(0,(noise(u*11,v*11,421,11)-.59)*3);
      rgb=[78+coarse*35+crust*18+bare*20,64+coarse*23+bare*44,51+coarse*19+bare*53];
      height=coarse*.35+crust*.3+ribs*.2;rough=.7+coarse*.27;
    } else if (kind === 'bark') {
      const groove = Math.pow(0.5 + 0.5 * Math.sin(u * Math.PI * 32 + coarse * 5 + Math.sin(v * Math.PI * 4)), 5);
      const s = 0.55 + coarse * 0.35 + fine * 0.14 - groove * 0.23;
      rgb = [92 * s, 91 * s, 75 * s]; height = 0.3 + coarse * 0.25 + fine * 0.1 - groove * 0.2;
      rough = 0.86 + fine * 0.12;
    } else if (kind === 'fluid') {
      const flow = 0.5 + 0.5 * Math.sin(u * Math.PI * 6 + v * Math.PI * 2 + coarse * 7);
      rgb = [222+flow*23,211+flow*26,236+flow*18];
      height = coarse; rough = 0.7;
    } else if (kind === 'leaf'||kind==='canopy') {
      const midrib=Math.exp(-Math.abs(u-.5)*180),ribs=(.5+.5*Math.cos((v+Math.abs(u-.5)*.37)*Math.PI*24))**24;
      const s=.83+coarse*.17+fine*.05+midrib*.06+ribs*.025;
      rgb=kind==='canopy'?[132*s,123*s,139*s]:[111*s,127*s,88*s];
      height=.45+midrib*.22+ribs*.07+(fine-.5)*.07;rough=.77+coarse*.17;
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
