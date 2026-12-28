import {noise} from './terrain.mjs?v=20261228-journal2';
const clamp=n=>Math.max(0,Math.min(1,n));
// Visual suitability only: this neither creates water nor simulates a new species.
export function mossCoverage({x,y,z,normalY=1,sunFacing=.4,humidity=.23,crevice=0,seed=0}){
 const moisture=clamp((humidity-.16)*1.9),contact=Math.exp(-Math.max(0,y)*5);
 const shade=.42+.58*(1-clamp(sunFacing));
 const broad=noise(x*2.7,z*2.7+y*2,seed+945),small=noise(x*14+z*3,y*14-z*5,seed+947);
 const border=clamp((broad*.8+small*.2-.43)/.27);
 const site=clamp(.16+contact*.92+crevice*.72+(1-Math.abs(normalY))*.12);
 return clamp(moisture*shade*site*border);
}
export function mossNearFade(distance){return clamp((8-distance)/2);}
