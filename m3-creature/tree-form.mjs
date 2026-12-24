import * as T from '../m2-species/vendor/three.module.js';

function stemCenter(t, seed) {
  return { x: Math.sin(t*2.7+seed*0.8)*t*t*0.8, z: Math.sin(t*3.6+seed*1.1)*t*t*0.6 };
}

export function crownSites(seed=0) {
  const levels=[[.33,.35,3,1.5,.23],[.46,2.7,3.7,1.6,.2],[.6,4.6,3.4,1.7,.17],
    [.73,1.6,2.7,1.2,.14],[.86,3.8,1.8,1,.1]];
  const sites=levels.map(([t,angle,reach,rise,radius]) => {
    const c=stemCenter(t,seed), a=angle+seed*.9;
    return { x:c.x+Math.cos(a)*reach,y:t*13+rise,z:c.z+Math.sin(a)*reach,
      base:new T.Vector3(c.x,t*13-6.5,c.z),angle:a,radius };
  });
  const top=stemCenter(1,seed);
  sites.push({x:top.x,y:13,z:top.z}); return sites;
}

export function taperedBranch(points,baseRadius,tipRadius,segments=22) {
  const curve=new T.CatmullRomCurve3(points), radial=10;
  const geometry=new T.TubeGeometry(curve,segments,1,radial,false), p=geometry.attributes.position;
  for (let i=0;i<p.count;i++) {
    const t=Math.floor(i/(radial+1))/segments, center=curve.getPointAt(t);
    const r=baseRadius*Math.pow(1-t,.85)+tipRadius*t;
    p.setXYZ(i,center.x+(p.getX(i)-center.x)*r,center.y+(p.getY(i)-center.y)*r,center.z+(p.getZ(i)-center.z)*r);
  }
  const uv=geometry.attributes.uv;
  for (let i=0;i<uv.count;i++) uv.setXY(i,uv.getY(i),uv.getX(i));
  geometry.computeVertexNormals(); return geometry;
}

function merge(parts) {
  const result=new T.BufferGeometry(), expanded=parts.map(g=>g.index?g.toNonIndexed():g);
  for (const name of ['position','normal','uv']) {
    const length=expanded.reduce((n,g)=>n+g.attributes[name].array.length,0), data=new Float32Array(length);
    let offset=0;
    for (const g of expanded) { const a=g.attributes[name].array; data.set(a,offset); offset+=a.length; }
    result.setAttribute(name,new T.BufferAttribute(data,name==='uv'?2:3));
  }
  for (const g of new Set([...parts,...expanded])) g.dispose();
  result.computeBoundingBox(); result.computeBoundingSphere(); return result;
}

export function createTreeStem(seed=0) {
  const stem=new T.CylinderGeometry(.28,1.35,13,32,24), p=stem.attributes.position;
  for (let i=0;i<p.count;i++) {
    const y=p.getY(i), t=(y+6.5)/13, angle=Math.atan2(p.getZ(i),p.getX(i));
    const radius=1.12*Math.pow(1-.8*t,.9)*(1+.24*Math.exp(-t*12));
    const ridge=1+.055*Math.sin(angle*7+seed+t*1.7)+.018*Math.sin(angle*15-t*4);
    const c=stemCenter(t,seed), oldRadius=Math.hypot(p.getX(i),p.getZ(i));
    const radial=oldRadius>.0001?radius*ridge:0;
    p.setXYZ(i,c.x+Math.cos(angle)*radial,y,c.z+Math.sin(angle)*radial);
  }
  stem.computeVertexNormals(); const parts=[stem];
  crownSites(seed).slice(0,5).forEach((site,i) => {
    const end=new T.Vector3(site.x,site.y-6.5,site.z), start=site.base;
    const mid=start.clone().lerp(end,.52); mid.y-=.24;
    parts.push(taperedBranch([start,mid,end],site.radius,.014));
    const split=mid.clone().lerp(end,.2), twig=end.clone();
    twig.x+=Math.cos(site.angle+.9)*(.65+i*.03); twig.z+=Math.sin(site.angle+.9)*.8; twig.y+=.28;
    parts.push(taperedBranch([mid,split,twig],site.radius*.45,.007,16));
  });
  return merge(parts);
}

export function createTreeRoot() {
  return taperedBranch([new T.Vector3(0,.48,0),new T.Vector3(.65,.17,.05),
    new T.Vector3(1.5,.035,-.07),new T.Vector3(2.8,-.07,.15)],.21,.012,24);
}
