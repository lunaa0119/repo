import * as T from '../m2-species/vendor/three.module.js?v=chunks2';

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

export const CANOPY_LEAF_COUNT=63;
const sprayCache=new Map();
// Immutable local sprays are reused across instances and both trunk LODs.
export function canopySpray(seed=0,cluster=0) {
  const cacheKey=`${seed}:${cluster}`;if(sprayCache.has(cacheKey))return sprayCache.get(cacheKey);
  const site=crownSites(seed)[cluster],origin=new T.Vector3(site.x,site.y-6.5,site.z);
  const shoots=[],leaves=[];
  for(let arm=0;arm<7;arm++) {
    const a=(site.angle??seed*1.7)+(arm-3)*.60+Math.sin(seed*7+cluster+arm)*.33;
    const reach=.95+1.2*(.5+.5*Math.sin(seed*3+cluster*2+arm*5));
    const end=origin.clone().add(new T.Vector3(Math.cos(a)*reach,.16+Math.sin(arm+seed)*.28,Math.sin(a)*reach));
    const middle=origin.clone().lerp(end,.52);middle.y-=.09;
    const curve=new T.CatmullRomCurve3([origin,middle,end]);shoots.push([origin,middle,end]);
    for(let j=0;j<8;j++) {
      const t=.21+j*.104,point=curve.getPointAt(t),side=j%2?1:-1;
      leaves.push({point,yaw:Math.PI/2-a+side*(.65+j*.055),pitch:-.16+Math.sin(j*3+seed)*.19,
        roll:side*(.08+j*.018),size:(.39+.20*(1-t)+.075*Math.sin(seed+arm*2+j)**2)*(.8+.25*Math.sin(seed+arm+cluster)**2),arm,j,t});
    }
    leaves.push({point:end,yaw:Math.PI/2-a,pitch:-.2,roll:0,size:.52,arm,j:8,t:1});
  }
  const result={shoots,leaves};sprayCache.set(cacheKey,result);return result;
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
    for(let j=0;j<(near?2:1);j++) {
      const root=mid.clone().lerp(end,.15+j*.37),tip=root.clone();
      tip.x+=Math.cos(site.angle+(j?-.7:1.2))*(.8+j*.5);
      tip.z+=Math.sin(site.angle+(j?-.7:1.2))*(.8+j*.5);tip.y+=.25+j*.23;
      const middle=root.clone().lerp(tip,.55);middle.y-=.18;
      parts.push(taperedBranch([root,middle,tip],site.radius*.32,.004,14));
    }
  });
  if(near)for(let cluster=0;cluster<6;cluster++)for(const points of canopySpray(seed,cluster).shoots)
    parts.push(taperedBranch(points,.016,.0025,10));
  const result=mergeTreeParts(parts);
  result.addGroup(0,trunkCount,0);result.addGroup(trunkCount,result.index.count-trunkCount,1);
  return result;
}

export function createTreeRoot(seed=0,heightAt=()=>0,length=2.8,baseRadius=.21) {
  const parts=[];
  function sweep(start,end,radius,phase,branch=false) {
    const segments=42,radial=16,positions=[],uv=[],indices=[];
    const dx=end.x-start.x,dz=end.z-start.z,reach=Math.hypot(dx,dz),px=-dz/reach,pz=dx/reach;
    for(let j=0;j<=segments;j++) {
      const t=j/segments,wiggle=Math.sin(t*Math.PI)*Math.sin(t*5+phase)*radius*.65;
      const x=start.x+dx*t+px*wiggle,z=start.z+dz*t+pz*wiggle;
      const width=radius*(1-t)**1.12+.004;
      const rise=radius*((branch?.8:2.9)*Math.exp(-t*6)+(branch?.35:.45))*(1-t)**.8;
      const burial=.035+.075*t**4;
      for(let k=0;k<=radial;k++) {
        const a=k/radial*Math.PI*2,lateral=Math.cos(a)*width*(1+.12*Math.sin(t*19+phase));
        const wx=x+px*lateral,wz=z+pz*lateral,terrain=heightAt(wx,wz);
        // An asymmetric buttress ridge fades continuously below the soil.
        const y=terrain-burial+Math.sin(a)*Math.max(.004,rise);
        positions.push(wx,y,wz);uv.push(k/radial,j/segments*reach*.7);
        if(j<segments&&k<radial){const at=j*(radial+1)+k;indices.push(at,at+radial+1,at+1,at+1,at+radial+1,at+radial+2);}
      }
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();parts.push(g);
  }
  sweep({x:0,z:0},{x:length,z:Math.sin(seed*1.9)*.19},baseRadius,seed);
  // Smaller lateral roots fork from the main root and disappear into the same terrain.
  for(let side=0;side<2;side++) {
    const t=.34+side*.2,x=length*t,z=Math.sin(seed*1.9)*.19*t;
    sweep({x,z},{x:length*(.8+side*.12),z:z+(side?-.65:.7)*(.7+baseRadius)},baseRadius*(side?.28:.38),seed+side+9,true);
  }
  for(let side=0;side<3;side++){
    const t=.48+side*.13,x=length*t,z=Math.sin(seed*1.9)*.19*t;
    sweep({x,z},{x:x+length*.20,z:z+(side%2?-.45:.36)},baseRadius*.085,seed+side+24,true);
  }
  return mergeTreeParts(parts);
}
