import {grain,noise} from './terrain.mjs?v=20261228-fieldbook1';

// A few continuous fractures; the same distance field drives geometry and tint.
// Most of the slab stays intact instead of receiving uniformly coarse aggregate.
export function fractureDistance(x,z,p,seed=0) {
  if(Math.abs(z)>p.d*.47)return Infinity;
  let distance=Infinity;
  for(let j=0;j<2;j++) {
    const center=(grain(seed,j,822)-.5)*p.w*.66;
    const line=center+Math.sin(z*3.1+j+seed)*.035+Math.sin(z*8.3+seed*.4)*.012;
    distance=Math.min(distance,Math.abs(x-line));
    if(j===0&&z>-.12&&z<p.d*.28)distance=Math.min(distance,Math.abs(x-line-(z+.12)*.48)*.9);
  }
  return distance;
}
export function concreteRelief(x,y,z,n,p,seed=0) {
  const edge=Math.max(Math.abs(x)/(p.w*.5),Math.abs(z)/(p.d*.5));
  const broken=Math.max(0,Math.min(1,(edge-.72)/.24));
  const pores=noise(x*17+z*3,y*17+z*5,seed+144);
  const fine=.0015+noise(x*32+z*7,y*29+z*9,seed+930)*.0025;
  const pit=Math.max(0,.28-pores)*(.008+broken*.045);
  const crack=n.y>.55?Math.exp(-((fractureDistance(x,z,p,seed)/.018)**2))*.022:0;
  return {depth:fine+pit+broken*noise(x*8+z*2,y*9+z*3,seed+762)*.012+crack,crack,broken};
}
