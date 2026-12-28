import * as T from '../m2-species/vendor/three.module.js?v=chunks2';
import {FOREST_LIGHT as light} from './forest-light.mjs?v=20261228-fieldbook1';

// A linear HDR sky/woodland probe, aligned with the scene's actual sun.
// Broad studio rectangles would read as chrome on a very thin liquid film.
export function createHabitatEnvironment(renderer) {
  const width=512,height=256,data=new Uint16Array(width*height*4);
  const zenith=new T.Color('#bdc5d8'),horizon=new T.Color('#a6a1af'),earth=new T.Color('#65615a');
  const sun=new T.Vector3(light.sun.x,light.sun.y,light.sun.z).normalize(),direction=new T.Vector3(),colour=new T.Color();
  for(let y=0;y<height;y++)for(let x=0;x<width;x++) {
    const latitude=(.5-y/(height-1))*Math.PI,longitude=(x/(width-1)-.5)*Math.PI*2;
    direction.set(Math.cos(latitude)*Math.cos(longitude),Math.sin(latitude),Math.cos(latitude)*Math.sin(longitude));
    colour.lerpColors(horizon,direction.y>0?zenith:earth,Math.sqrt(Math.abs(direction.y)));
    const cloud=.94+.06*Math.sin(longitude*11+Math.sin(latitude*9));colour.multiplyScalar(cloud);
    const canopyTop=.12+.055*Math.sin(longitude*13)+.035*Math.sin(longitude*31);
    const canopy=Math.max(0,Math.min(1,(canopyTop-direction.y)*18))*Math.max(0,Math.min(1,(direction.y+.12)*16));
    colour.multiplyScalar(1-canopy*.57);
    const alignment=direction.dot(sun),halo=Math.exp((alignment-1)*45)*.25,disk=Math.exp((alignment-1)*5500)*7;
    colour.r+=halo+disk;colour.g+=halo*.91+disk*.92;colour.b+=halo*.77+disk*.80;
    const at=(y*width+x)*4;
    data[at]=T.DataUtils.toHalfFloat(colour.r);data[at+1]=T.DataUtils.toHalfFloat(colour.g);
    data[at+2]=T.DataUtils.toHalfFloat(colour.b);data[at+3]=T.DataUtils.toHalfFloat(1);
  }
  const texture=new T.DataTexture(data,width,height,T.RGBAFormat,T.HalfFloatType);
  texture.mapping=T.EquirectangularReflectionMapping;texture.flipY=true;texture.needsUpdate=true;
  const generator=new T.PMREMGenerator(renderer),target=generator.fromEquirectangular(texture);
  generator.dispose();texture.dispose();return target;
}
