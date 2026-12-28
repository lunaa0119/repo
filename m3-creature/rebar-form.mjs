import * as T from '../m2-species/vendor/three.module.js?v=chunks2';
import {grain} from './terrain.mjs?v=20261228-fieldbook1';
import {mergeTreeParts} from './tree-form.mjs?v=20261228-fieldbook1';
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
  const point=(u,v,n)=>{
    const mask=exposureMask(q,u,v),warp=Math.max(0,mask);
    const x=u+Math.sin(v*2.1+seed)*.009*warp;
    const y=v+Math.sin(u*1.7-seed)*.006*warp;
    const depth=n+Math.sin(u*1.6+v*2.4+seed)*.007*warp;
    return q.top?new T.Vector3(x,depth,y):new T.Vector3(x,y,depth);
  };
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
  for(let u=Math.ceil((q.cx-q.rx*1.1)/q.pitch)*q.pitch;u<=q.cx+q.rx*1.1;u+=q.pitch){const at=u+(grain(seed,Math.round(u*100),117)-.5)*.018;columns.push(at);line(1,at);}
  for(let v=Math.ceil((q.cy-q.ry*1.1)/q.pitch)*q.pitch;v<=q.cy+q.ry*1.1;v+=q.pitch){const at=v+(grain(seed,Math.round(v*100),119)-.5)*.016;rows.push(at);line(0,at);}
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
  const geometry=mergeTreeParts(parts),position=geometry.attributes.position,colours=new Float32Array(position.count*3);
  const rust=new T.Color(),steel=new T.Color(.46,.48,.47);
  for(let i=0;i<position.count;i++) {
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
    const crust=.5+.25*Math.sin(x*13+y*7+seed)+.25*Math.cos(z*21-y*8+seed*.7);
    const bare=Math.max(0,(crust-.69)/.31);
    rust.setRGB(.43+crust*.32,.35+crust*.15,.28+crust*.10).lerp(steel,bare*.8);
    colours.set([rust.r,rust.g,rust.b],i*3);
  }
  geometry.setAttribute('color',new T.BufferAttribute(colours,3));geometry.userData={bars,ties,profile:q};return geometry;
}
