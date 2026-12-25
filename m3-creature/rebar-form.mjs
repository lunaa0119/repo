import * as T from '../m2-species/vendor/three.module.js';
import {grain} from './terrain.mjs?v=20261225-bark7c';
import {mergeTreeParts} from './tree-form.mjs?v=20261225-bark7c';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

// One shared exposure profile controls the carved concrete and the steel inside.
export function exposureProfile(p,seed=0) {
  const top=p.h<.85||!!p.bottom;
  return {top,cx:(grain(seed,17,13)-.5)*p.w*.12,cy:top?0:p.h*.5,
    rx:Math.min(1.2,p.w*.31),ry:top?Math.min(.85,p.d*.32):p.h*.31,
    face:top?p.h*.86:p.d*.46,depth:Math.min(.15,Math.max(.085,p.h*.12)),pitch:.20,seed};
}
export function exposureMask(q,u,v) {
  const x=(u-q.cx)/q.rx,y=(v-q.cy)/q.ry,angle=Math.atan2(y,x);
  const edge=1+.13*Math.sin(angle*7+q.seed*.7)+.055*Math.cos(angle*11-q.seed);
  return Math.max(0,1-(x*x+y*y)/(edge*edge));
}
export function carveRebarExposure(geometry,p,seed=0) {
  const q=exposureProfile(p,seed),v=geometry.attributes.position,n=geometry.attributes.normal;
  for(let i=0;i<v.count;i++) {
    const x=v.getX(i),y=v.getY(i),z=v.getZ(i);
    if(q.top?(n.getY(i)<.5||y<p.h*.4):(n.getZ(i)<.5||z<p.d*.3))continue;
    const mask=exposureMask(q,x,q.top?z:y),t=clamp(mask/.23,0,1),depth=q.depth*t*t*(3-2*t);
    if(q.top)v.setY(i,Math.max(0,y-depth));else v.setZ(i,z-depth);
  }
  geometry.computeBoundingBox();return geometry;
}

export function ribbedRebar(points,radius=.014,{pitch=.065}={}) {
  const curve=new T.CatmullRomCurve3(points),length=curve.getLength();
  const radial=12,segments=Math.max(16,Math.min(512,Math.ceil(length/pitch*12)));
  const geo=new T.TubeGeometry(curve,segments,1,radial,false),p=geo.attributes.position,uv=geo.attributes.uv;
  for(let i=0;i<p.count;i++) {
    const t=Math.floor(i/(radial+1))/segments,angle=i%(radial+1)/radial*Math.PI*2;
    const center=curve.getPointAt(t);
    const rib=Math.pow(.5+.5*Math.cos((t*length/pitch+Math.sin(angle)*.26)*Math.PI*2),12)*.32;
    const seam=Math.pow(Math.abs(Math.cos(angle)),24)*.10;
    const r=radius*(1+rib+seam+.025*Math.sin(t*83+angle*5));
    p.setXYZ(i,center.x+(p.getX(i)-center.x)*r,center.y+(p.getY(i)-center.y)*r,center.z+(p.getZ(i)-center.z)*r);
    uv.setXY(i,uv.getY(i),t*length*1.8);
  }
  geo.computeVertexNormals();return geo;
}

export function createRebarCage(p,seed=0) {
  const q=exposureProfile(p,seed),parts=[],radius=.012+grain(seed,8,93)*.003;
  const normal=q.face-q.depth*.17;
  const point=(u,v,n)=>q.top?new T.Vector3(u,n,v):new T.Vector3(u,v,n);
  let bars=0,ties=0;
  function line(axis,fixed) {
    const span=axis===0?q.rx:q.ry,center=axis===0?q.cx:q.cy;let run=[];
    const flush=()=>{if(run.length>2){parts.push(ribbedRebar(run,radius));bars++;}run=[];};
    for(let k=0;k<=80;k++) {
      const along=center+(k/80*2-1)*span*1.2,u=axis===0?along:fixed,v=axis===0?fixed:along;
      const mask=exposureMask(q,u,v);
      if(mask>.045) {
        const bend=Math.sin(k*.12+seed+fixed)*.003;
        const edge=clamp((mask-.045)/.24,0,1),buried=q.depth*.85*(1-edge*edge*(3-2*edge));
        run.push(point(u,v,normal+(axis===0?0:-radius*3)+bend-buried));
      }else flush();
    }flush();
  }
  const columns=[],rows=[];
  for(let u=Math.ceil((q.cx-q.rx*1.1)/q.pitch)*q.pitch;u<=q.cx+q.rx*1.1;u+=q.pitch){columns.push(u);line(1,u);}
  for(let v=Math.ceil((q.cy-q.ry*1.1)/q.pitch)*q.pitch;v<=q.cy+q.ry*1.1;v+=q.pitch){rows.push(v);line(0,v);}
  for(const u of columns)for(const v of rows) {
    if(ties>=8||exposureMask(q,u,v)<.65)continue;
    const wire=[];
    for(let k=0;k<=28;k++) {
      const a=k/28*Math.PI*2;
      wire.push(point(u+Math.cos(a)*radius*2,v+Math.sin(a)*radius*2,normal-radius*1.5+Math.sin(a*2)*radius*1.8));
    }
    parts.push(new T.TubeGeometry(new T.CatmullRomCurve3(wire),28,.0025,6,false));ties++;
    parts.push(ribbedRebar([point(u+radius*2,v,normal),point(u+.035,v+.018,normal+.03),point(u+.06,v+.04,normal+.015)],.0025,{pitch:.08}));
  }
  if(!parts.length) return new T.BufferGeometry();
  const geometry=mergeTreeParts(parts);geometry.userData={bars,ties,profile:q};return geometry;
}
