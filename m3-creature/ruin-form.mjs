import * as T from '../m2-species/vendor/three.module.js';
import { grain, relief } from './surface-detail.mjs?v=20261225-gravel2';

// 外形保持在原通行邊界內；破口、侵蝕和骨材只改變展示網格。
export function createRuinSlab(p, seed = 0) {
  const shape = new T.Shape(), points = 22;
  for (let i = 0; i < points; i++) {
    const a = i / points * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    const edge = .95 + grain(seed, i, 421) * .05;
    const bite = i === (seed * 3 + 2) % points ? .64 : i === (seed * 3 + 3) % points ? .82 : 1;
    const x = c / Math.max(Math.abs(c), Math.abs(s)) * p.w * .49 * edge * bite;
    const y = s / Math.max(Math.abs(c), Math.abs(s)) * p.d * .49 * edge * bite;
    if (i) shape.lineTo(x, y); else shape.moveTo(x, y);
  }
  shape.closePath();
  const geometry = new T.ExtrudeGeometry(shape, { depth: p.h, steps: 4, bevelEnabled: true,
    bevelSize: Math.min(.018, p.d * .012), bevelThickness: .012, bevelSegments: 2 });
  geometry.rotateX(-Math.PI / 2);
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
    const erosion = relief(x * 3.8 + seed * 8, z * 4.2 + y * 2.5, seed + 412);
    const breakage=relief(x/p.w*4+seed*3,z/p.d*3,seed+617);
    const top = Math.max(0, Math.min(1, y / p.h));
    position.setXYZ(i, Math.max(-p.w / 2, Math.min(p.w / 2, x)),
      Math.max(0, Math.min(p.h, y - top * (.018 + erosion*.045 + breakage*p.h*.32))),
      Math.max(-p.d / 2, Math.min(p.d / 2, z)));
  }
  geometry.computeVertexNormals(); geometry.computeBoundingBox();
  return geometry;
}
