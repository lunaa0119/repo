import * as T from '../m2-species/vendor/three.module.js';

function stemCenter(t, seed) {
  const direction=seed*1.73,lean=(.65+seed*.2)*t*t;
  const bow=Math.sin(t*Math.PI)*Math.sin(t*3.8+seed*.7)*1.45;
  return {x:Math.cos(direction)*(lean+bow)+Math.sin(t*6.4+seed)*t*t*.48,
    z:Math.sin(direction)*(lean+bow)+Math.sin(t*4.6+seed*.8)*t*t*.8};
}

export function crownSites(seed=0) {
  const levels=[[.33,.35,3,1.5,.23],[.46,2.7,3.7,1.6,.2],[.6,4.6,3.4,1.7,.17],
    [.73,1.6,2.7,1.2,.14],[.86,3.8,1.8,1,.1]];
  const sites=levels.map(([t,angle,reach,rise,radius]) => {
    const c=stemCenter(t,seed), a=angle+seed*.9+Math.sin(seed+t*7.1)*0.35;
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
    const angle=i%(radial+1)/radial*Math.PI*2,ridge=1+.055*Math.sin(angle*7+t*8);
    p.setXYZ(i,center.x+(p.getX(i)-center.x)*r*ridge,center.y+(p.getY(i)-center.y)*r*ridge,center.z+(p.getZ(i)-center.z)*r*ridge);
  }
  const uv=geometry.attributes.uv;
  for (let i=0;i<uv.count;i++) uv.setXY(i,uv.getY(i),uv.getX(i)*Math.max(.3,curve.getLength()*.35));
  geometry.computeVertexNormals(); return geometry;
}

export function mergeTreeParts(parts) {
  const result=new T.BufferGeometry(),vertexCount=parts.reduce((n,g)=>n+g.attributes.position.count,0);
  for (const name of ['position','normal','uv']) {
    const length=parts.reduce((n,g)=>n+g.attributes[name].array.length,0), data=new Float32Array(length);
    let offset=0;
    for (const g of parts) { const a=g.attributes[name].array; data.set(a,offset); offset+=a.length; }
    result.setAttribute(name,new T.BufferAttribute(data,name==='uv'?2:3));
  }
  const indexCount=parts.reduce((n,g)=>n+(g.index?.count??g.attributes.position.count),0);
  const indices=vertexCount>65535?new Uint32Array(indexCount):new Uint16Array(indexCount);
  let vertexOffset=0,indexOffset=0;
  for(const g of parts){const count=g.index?.count??g.attributes.position.count;
    for(let i=0;i<count;i++)indices[indexOffset++]=(g.index?g.index.getX(i):i)+vertexOffset;
    vertexOffset+=g.attributes.position.count;}
  result.setIndex(new T.BufferAttribute(indices,1));
  for (const g of new Set(parts)) g.dispose();
  result.computeBoundingBox(); result.computeBoundingSphere(); return result;
}

export function createTreeStem(seed=0,{near=false}={}) {
  const stem=new T.CylinderGeometry(.17,1.35,13,near?128:40,near?160:44), p=stem.attributes.position;
  for (let i=0;i<p.count;i++) {
    const y=p.getY(i), t=(y+6.5)/13, angle=Math.atan2(p.getZ(i),p.getX(i));
    const radius=1.12*Math.pow(1-.9*t,.9)*(1+.24*Math.exp(-t*12));
    const ridge=1+.085*Math.sin(angle*7+seed+t*5.7)+.026*Math.sin(angle*17-t*11)
      +.06*Math.sin(angle*4+seed)*Math.exp(-t*9);
    const c=stemCenter(t,seed), oldRadius=Math.hypot(p.getX(i),p.getZ(i));
    const radial=oldRadius>.0001?radius*ridge:0;
    p.setXYZ(i,c.x+Math.cos(angle)*radial,y,c.z+Math.sin(angle)*radial);
  }
  const trunkUV=stem.attributes.uv;
  for(let i=0;i<trunkUV.count;i++) trunkUV.setY(i,trunkUV.getY(i)*4.3);
  stem.computeVertexNormals();const trunkCount=stem.index?stem.index.count:p.count,parts=[stem];
  crownSites(seed).slice(0,5).forEach((site,i) => {
    const end=new T.Vector3(site.x,site.y-6.5,site.z), start=site.base;
    const mid=start.clone().lerp(end,.52); mid.y-=.38+seed*.05;
    const elbow=mid.clone().lerp(end,.6);elbow.x+=Math.sin(seed+i)*.22;elbow.y-=.12;
    parts.push(taperedBranch([start,mid,elbow,end],site.radius,.014,28));
    const split=mid.clone().lerp(end,.2), twig=end.clone();
    twig.x+=Math.cos(site.angle+.9)*(.65+i*.03); twig.z+=Math.sin(site.angle+.9)*.8; twig.y+=.28;
    parts.push(taperedBranch([mid,split,twig],site.radius*.45,.007,16));
    for(let j=0;j<2;j++) {
      const root=mid.clone().lerp(end,.15+j*.37),tip=root.clone();
      tip.x+=Math.cos(site.angle+(j?-.7:1.2))*(.8+j*.5);
      tip.z+=Math.sin(site.angle+(j?-.7:1.2))*(.8+j*.5);tip.y+=.25+j*.23;
      const middle=root.clone().lerp(tip,.55);middle.y-=.18;
      parts.push(taperedBranch([root,middle,tip],site.radius*.32,.004,14));
    }
  });
  const result=mergeTreeParts(parts);
  result.addGroup(0,trunkCount,0);result.addGroup(trunkCount,result.index.count-trunkCount,1);
  return result;
}

export function createTreeRoot(seed=0,heightAt=()=>0,length=2.8,baseRadius=.21) {
  const points=[];
  for(let j=0;j<=14;j++) {
    const t=j/14,x=t*length,z=Math.sin(t*4.8+seed)*Math.sin(t*Math.PI)*.18;
    const y=heightAt(x,z)+.48*(1-t)**4+.028*Math.sin(t*Math.PI)-.07*t**5;
    points.push(new T.Vector3(x,y,z));
  }
  return taperedBranch(points,baseRadius,.012,28);
}
