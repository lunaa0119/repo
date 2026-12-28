import * as T from 'three';
import { createSurfaceMaps, grain, noise, groundHeight } from './surface-detail.mjs?v=20261228-journal2';
import { createTreeStem, createTreeRoot, canopySpray,mergeTreeParts,CANOPY_LEAF_COUNT } from './tree-form.mjs?v=20261228-journal2';
import {createRuinSlab,createRuinPost} from './ruin-form.mjs?v=20261228-journal2';
import {createConcreteMaterial,projectConcreteUV} from './concrete-material.mjs?v=20261228-journal2';
import {createBarkMaterial} from './bark-material.mjs?v=20261228-journal2';
import {createRebarCage,exposureProfile,exposureMask} from './rebar-form.mjs?v=20261228-journal2';
import {accelerateStaticGeometry} from './spatial-acceleration.mjs?v=20261228-journal2';
import {mossCoverage,mossNearFade} from './moss-growth.mjs?v=20261228-journal2';
import {mossTuftGeometry} from './moss-fronds.mjs?v=20261228-journal2';
import {fractureDistance} from './concrete-surface.mjs?v=20261228-journal2';

export function createHabitatFinish(scene, session, renderer) {
  const anisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy());
  const concrete = createConcreteMaterial(anisotropy);
  const rust = new T.MeshStandardMaterial({ ...createSurfaceMaps('rust',anisotropy),color: '#e2d7c8',vertexColors:true,
    roughness: .92, bumpScale: .0015, metalness: .17,envMapIntensity:.45 });
  const mossTuft=mossTuftGeometry(),mossBatches=[],wetCache=new Map();
  const mossMaterial=new T.MeshStandardMaterial({color:'#7a836b',roughness:.97,side:T.DoubleSide,envMapIntensity:.35});
  const sunDirection=new T.Vector3(24,14,-16).normalize();
  const aggregate = new T.MeshStandardMaterial({ color: '#e0e0e0', roughness: .96,flatShading:true,envMapIntensity:.5 });
  const aggregateGeometry=new T.IcosahedronGeometry(1,1),aggregateVertices=aggregateGeometry.attributes.position;
  for(let k=0;k<aggregateVertices.count;k++) {
    const x=aggregateVertices.getX(k),y=aggregateVertices.getY(k),z=aggregateVertices.getZ(k);
    const r=.78+.22*noise(x*3+z,y*3-z,684);aggregateVertices.setXYZ(k,x*r,Math.min(.48,y*r),z*r);
  }aggregateGeometry.computeVertexNormals();
  const blockers = [], dummy = new T.Object3D();
  // 邊角缺損、磨圓、部分埋入地面的殘片；與通行邊界使用相同位置與角度。
  session.fragments.forEach((p, i) => {
    const group = new T.Group(); group.position.set(p.x, p.bottom ?? -0.12, p.z); group.rotation.y = -p.angle;
    group.updateMatrixWorld(true);
    const worldPoint=new T.Vector3(),worldNormal=new T.Vector3();
    function mossAt(x,y,z,nx,ny,nz){
      worldPoint.set(x,y,z).applyMatrix4(group.matrixWorld);worldNormal.set(nx,ny,nz).transformDirection(group.matrixWorld);
      const key=`${Math.floor(worldPoint.x*4)},${Math.floor(worldPoint.z*4)}`;
      if(!wetCache.has(key))wetCache.set(key,session.humidityAt(session.world,worldPoint.x,worldPoint.z));
      const crevice=Math.max(0,ny)*Math.exp(-((fractureDistance(x,z,p,i)/.04)**2));
      return mossCoverage({x:worldPoint.x,y:worldPoint.y-groundHeight(worldPoint.x,worldPoint.z),z:worldPoint.z,
        normalY:worldNormal.y,sunFacing:worldNormal.dot(sunDirection),humidity:wetCache.get(key),crevice,seed:i});
    }
    const geo = accelerateStaticGeometry(projectConcreteUV(createRuinSlab(p,i),{bounds:p,seed:i,mossAt}));
    const sampleMesh=new T.Mesh(geo), probe=new T.Raycaster();
    probe.firstHitOnly=true;
    sampleMesh.updateMatrixWorld();
    const slab = new T.Mesh(geo, concrete); slab.castShadow = slab.receiveShadow = true;
    group.add(slab); blockers.push(slab);
    const count=Math.min(520,Math.max(100,Math.round((p.w*p.d+2*p.w*p.h+2*p.d*p.h)*14)));
    const embedded = new T.InstancedMesh(aggregateGeometry, aggregate, count);
    const exposure=exposureProfile(p,i);
    const aggregateColour=new T.Color(),up=new T.Vector3(0,1,0);
    const areas=[p.w*p.d,p.w*p.h,p.w*p.h,p.d*p.h,p.d*p.h],totalArea=areas.reduce((a,b)=>a+b,0);
    for (let j = 0; j < count; j++) {
      let pick=grain(i,j,51)*totalArea,face=0;while(face<4&&pick>areas[face]) {pick-=areas[face];face++;}
      const x=(grain(i,j,17)-.5)*p.w*.92,z=(grain(i,j,18)-.5)*p.d*.92,y=grain(i,j,52)*p.h*.92;
      const origins=[new T.Vector3(x,p.h+1,z),new T.Vector3(x,y,p.d+1),new T.Vector3(x,y,-p.d-1),
        new T.Vector3(p.w+1,y,z),new T.Vector3(-p.w-1,y,z)];
      const directions=[new T.Vector3(0,-1,0),new T.Vector3(0,0,-1),new T.Vector3(0,0,1),new T.Vector3(-1,0,0),new T.Vector3(1,0,0)];
      probe.set(origins[face],directions[face]);const hit=probe.intersectObject(sampleMesh,false)[0];
      if(hit) {
        const front=exposure.top?hit.face.normal.y>.5:hit.face.normal.z>.5;
        const broken=front&&exposureMask(exposure,hit.point.x,exposure.top?hit.point.z:hit.point.y)>.12;
        const coarse=broken&&grain(i,j,142)>.94;
        const size=coarse?.012+grain(i,j,19)*.012:.0025+grain(i,j,19)**2*.006;
        const fractured=1-Math.abs(hit.face.normal.y),burial=.25+(1-fractured)*.14;
        dummy.position.copy(hit.point).addScaledVector(hit.face.normal,-size*burial);
        dummy.quaternion.setFromUnitVectors(up,hit.face.normal).multiply(new T.Quaternion().setFromAxisAngle(up,j*2.4));
        dummy.scale.setScalar(broken||fractured>.35?1:grain(i,j,148)>.84?1:0);
        dummy.scale.multiply(new T.Vector3(size*(.8+grain(i,j,56)*.5),size*(.85+grain(i,j,57)*.4),size*(.7+grain(i,j,53)*.7)));
      } else {dummy.position.set(0,-2,0);dummy.scale.setScalar(0);}
      dummy.updateMatrix();embedded.setMatrixAt(j,dummy.matrix);
      aggregateColour.setHSL(.6,.008,.40+grain(i,j,58)*.22);embedded.setColorAt(j,aggregateColour);
    } embedded.castShadow=embedded.receiveShadow=true; group.add(embedded);
    const cage=new T.Mesh(createRebarCage(p,i),rust);cage.castShadow=cage.receiveShadow=true;group.add(cage);
    const tufts=[],candidates=Math.min(1400,Math.round(totalArea*42));
    for(let j=0;j<candidates;j++){
      const face=j%5,x=(grain(i,j,771)-.5)*p.w*.96,z=(grain(i,j,772)-.5)*p.d*.96,y=grain(i,j,773)*p.h;
      const origins=[new T.Vector3(x,p.h+1,z),new T.Vector3(x,y,p.d+1),new T.Vector3(x,y,-p.d-1),new T.Vector3(p.w+1,y,z),new T.Vector3(-p.w-1,y,z)];
      const directions=[new T.Vector3(0,-1,0),new T.Vector3(0,0,-1),new T.Vector3(0,0,1),new T.Vector3(-1,0,0),new T.Vector3(1,0,0)];
      probe.set(origins[face],directions[face]);const hit=probe.intersectObject(sampleMesh,false)[0];if(!hit)continue;
      const q=hit.point,n=hit.face.normal,growth=mossAt(q.x,q.y,q.z,n.x,n.y,n.z);
      if(growth<.12||grain(i,j,774)>growth)continue;
      dummy.position.copy(q).addScaledVector(n,-.0012);dummy.quaternion.setFromUnitVectors(up,n).multiply(new T.Quaternion().setFromAxisAngle(up,j*2.4));
      const height=.013+grain(i,j,775)*.022;dummy.scale.set(height*.8,height,height*.8);dummy.updateMatrix();
      tufts.push({matrix:dummy.matrix.clone(),point:q.clone().applyMatrix4(group.matrixWorld),seed:j});
    }
    if(tufts.length){const mesh=new T.InstancedMesh(mossTuft,mossMaterial,tufts.length);mesh.count=0;mesh.frustumCulled=false;mesh.receiveShadow=true;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mossBatches.push({mesh,tufts});group.add(mesh);}
    sampleMesh.material.dispose();
    scene.add(group);
  });
  for (const [i,p] of session.obstacles.filter(p => p.post).entries()) {
    const post = new T.Mesh(projectConcreteUV(createRuinPost(p,i+100)),concrete);
    post.position.set(p.x, p.h / 2, p.z); post.castShadow = post.receiveShadow = true; scene.add(post); blockers.push(post);
  }
  const bark=createBarkMaterial(anisotropy),variants=6;
  const branchBark=bark.clone();branchBark.displacementScale=.003;branchBark.displacementBias=-.0015;
  const rootBark=bark.clone();rootBark.displacementScale=.018;rootBark.displacementBias=-.009;
  const trunkForms=Array.from({length:variants},(_,i)=>accelerateStaticGeometry(createTreeStem(i)));
  const nearForms=Array.from({length:variants},(_,i)=>accelerateStaticGeometry(createTreeStem(i,{near:true})));
  const lodBatches=[];
  const forest=session.trees, treeFrames=new Map();
  const backdropCount=session.practice?18:62,backdropGap=session.practice?10:3;
  const backdropTrees=Array.from({length:backdropCount},(_,i)=>{
    const angle=i/backdropCount*Math.PI*2;
    return {x:Math.cos(angle)*(session.bounds.x+backdropGap),z:Math.sin(angle)*(session.bounds.z+backdropGap),
      radius:1.3+grain(i,62)*.25,height:13+grain(i,63)*3,angle:i*1.7};
  });
  const allTrees=[...backdropTrees,...forest];
  function batchTrunks(trees,collidable) {
    const meshes=trunkForms.map((g,v)=>new T.InstancedMesh(g,[bark,branchBark],Math.max(0,Math.ceil((trees.length-v)/variants))));
    const nearMeshes=nearForms.map((g,v)=>new T.InstancedMesh(g,[bark,branchBark],Math.max(0,Math.ceil((trees.length-v)/variants))));
    trees.forEach((tree,i)=>{
      const variant=i%variants;
      dummy.position.set(tree.x,groundHeight(tree.x,tree.z)+tree.height/2-.10,tree.z);
      dummy.rotation.set(0,tree.angle,0); dummy.scale.set(tree.radius/1.6,tree.height/13,tree.radius/1.6);
      dummy.updateMatrix(); meshes[variant].setMatrixAt(Math.floor(i/variants),dummy.matrix);
      const leafStride=collidable?1:3;
      treeFrames.set(tree,{matrix:dummy.matrix.clone(),variant,leafStride,canopyLeaves:CANOPY_LEAF_COUNT/leafStride});
    });
    nearMeshes.forEach(mesh=>{mesh.count=0;});lodBatches.push({trees,meshes,nearMeshes});
    for (const mesh of [...meshes,...nearMeshes]) {
      mesh.frustumCulled=false;
      mesh.castShadow=mesh.receiveShadow=true; scene.add(mesh);
      if (collidable) blockers.push(mesh);
    }
  }
  batchTrunks(backdropTrees,false); batchTrunks(forest,true);
  const rootParts=[];
  allTrees.forEach((tree,i)=>{
    for (let j=0;j<5;j++) {
      const base=groundHeight(tree.x,tree.z)-.025;
      const angle=tree.angle+j*Math.PI*2/5+(grain(i,j,64)-.5)*.55,c=Math.cos(angle),s=Math.sin(angle);
      const nearby=session.fragments.filter(p=>!p.bottom&&Math.hypot(p.x-tree.x,p.z-tree.z)<Math.hypot(p.w,p.d)/2+4);
      const surface=(x,z)=>{
        const wx=tree.x+c*x+s*z,wz=tree.z-s*x+c*z;
        let y=groundHeight(wx,wz);
        for(const p of nearby) {
          const pc=Math.cos(p.angle),ps=Math.sin(p.angle),dx=wx-p.x,dz=wz-p.z;
          const edge=Math.max(Math.abs(dx*pc+dz*ps)-p.w*.48,Math.abs(-dx*ps+dz*pc)-p.d*.48);
          const t=Math.max(0,Math.min(1,(.16-edge)/.26));
          y=Math.max(y,y+(p.h+.025-y)*t*t*(3-2*t));
        }
        return y-base;
      };
      const root=createTreeRoot(i*5+j,surface,1.6+tree.radius*1.6,.09+tree.radius*.12);
      dummy.position.set(tree.x,base,tree.z);dummy.rotation.set(0,angle,0);dummy.scale.setScalar(1);dummy.updateMatrix();
      root.applyMatrix4(dummy.matrix);rootParts.push(root);

    }
  });
  const rootGeometry=mergeTreeParts(rootParts),rp=rootGeometry.attributes.position,rootColours=new Float32Array(rp.count*3);
  for(let i=0;i<rp.count;i++) {
    const height=rp.getY(i)-groundHeight(rp.getX(i),rp.getZ(i)),soil=Math.max(0,1-Math.max(0,height)/.14);
    rootColours.set([1-soil*.19,1-soil*.17,1-soil*.27],i*3);
  }
  rootGeometry.setAttribute('color',new T.BufferAttribute(rootColours,3));rootBark.vertexColors=true;
  const roots=new T.Mesh(rootGeometry,rootBark);
  roots.castShadow=roots.receiveShadow=true;scene.add(roots);

  const leaves = new T.BufferGeometry(), vertices = [], colors = [], uv = [], indices = [];
  for (let j = 0; j <= 16; j++) {
    const t = j / 16, width = 0.13 * Math.pow(Math.sin(t * Math.PI), 0.8) + 0.001;
    for (const side of [-1,0,1]) {
      vertices.push(side * width, Math.sin(t * Math.PI)*.12+t*t*.18+(1-Math.abs(side))*.008, t * 1.25);
      colors.push(0.68 + t * 0.16, 0.74 + t * 0.2, 0.55 + t * 0.16); uv.push((side+1)/2,t);
    }
    if (j < 16) for (let k = 0; k < 2; k++) { const at = j * 3 + k; indices.push(at,at+1,at+3,at+1,at+4,at+3); }
  }
  leaves.setAttribute('position', new T.Float32BufferAttribute(vertices,3)); leaves.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  leaves.setAttribute('uv',new T.Float32BufferAttribute(uv,2)); leaves.setIndex(indices); leaves.computeVertexNormals();
  const leafMaps=createSurfaceMaps('leaf',anisotropy);
  const leafMaterial = new T.MeshStandardMaterial({ ...leafMaps,color: '#d1d3b8', vertexColors:true,
    side:T.DoubleSide,roughness:.84,bumpScale:.0012,envMapIntensity:.5 });
  const walker={value:new T.Vector4(0,0,0,1)};
  leafMaterial.onBeforeCompile=shader=>{
    shader.uniforms.uWalker=walker;
    shader.vertexShader='uniform vec4 uWalker;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vec3 root=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;
      float pressed=1.-smoothstep(uWalker.w*.45,uWalker.w*1.2,distance(root.xz,uWalker.xy));
      transformed.y*=1.-pressed*.92;`);
  };
  leafMaterial.customProgramCacheKey=()=> 'stone-mu-flexible-ground-leaves-v1';
  const positions = [];
  const plantBudget=Math.min(370,Math.round(session.bounds.x*session.bounds.z*.44));
  for (let i = 0; i < 1600 && positions.length < plantBudget; i++) {
    const x = (grain(i,40)-0.5) * (session.bounds.x*2-2), z = (grain(i,41)-0.5) * (session.bounds.z*2-2);
    const wet = session.humidityAt(session.world,x,z);
    const woodland = forest.some(t => Math.hypot(t.x-x,t.z-z)<3.6);
    const start=session.world.agent;
    if(Math.hypot(x-start.x,z-start.z)<1.5) continue;
    if (grain(i,42) > 0.1 + wet*0.75 + (woodland ? 0.2 : 0) || !session.walkable(x,z,0.4)) continue;
    positions.push({x,z,wet,seed:i});
  }
  const plants = new T.InstancedMesh(leaves,leafMaterial,positions.length*7);
  plants.receiveShadow = plants.castShadow = true;
  positions.forEach((p,i) => {
    for (let j = 0; j < 7; j++) {
      dummy.position.set(p.x,groundHeight(p.x,p.z),p.z); dummy.rotation.set(-0.08-grain(p.seed,j,47)*0.22,j*Math.PI*2/7+p.seed,0);
      const size = (.14+grain(p.seed,j,45)*.2)*(.7+p.wet*.5);
      dummy.scale.set(size,size,size); dummy.updateMatrix(); plants.setMatrixAt(i*7+j,dummy.matrix);
    }

  });
  const crownGeometry=new T.BufferGeometry(), cp=[],cu=[],cc=[],ci=[];
  for (let j=0;j<=12;j++) {
    const t=j/12,blade=Math.max(0,(t-.08)/.92);
    const width=(t<.08?.002:.16*Math.pow(Math.sin(blade*Math.PI),.8)*(1+.055*Math.sin(t*63)))+.001;
    for (const side of [-1,0,1]) {
      cp.push(side*width*(1+side*.12*Math.sin(t*8)),Math.sin(t*Math.PI)*.08+t*t*.12+(1-Math.abs(side))*.018,t*.9);
      cu.push((side+1)/2,t); cc.push(.83+t*.14,.83+t*.14,.83+t*.14);
    }
    if (j<12) for (let k=0;k<2;k++) {const n=j*3+k;ci.push(n,n+1,n+3,n+1,n+4,n+3);}
  }
  crownGeometry.setAttribute('position',new T.Float32BufferAttribute(cp,3)); crownGeometry.setAttribute('uv',new T.Float32BufferAttribute(cu,2));
  crownGeometry.setAttribute('color',new T.Float32BufferAttribute(cc,3)); crownGeometry.setIndex(ci); crownGeometry.computeVertexNormals();
  const canopyTime={value:0};
  const canopyMaps=createSurfaceMaps('canopy',anisotropy);
  const canopyMaterial=new T.MeshStandardMaterial({...canopyMaps,color:'#e7e0ed',vertexColors:true,side:T.DoubleSide,
    roughness:.85,bumpScale:.00065,envMapIntensity:.6,shadowSide:T.DoubleSide});
  const applyCanopyWind=shader=>{
    shader.uniforms.uCanopyTime=canopyTime;
    shader.vertexShader='uniform float uCanopyTime;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      float sway=sin(uCanopyTime*.7+instanceMatrix[3].x*.4+instanceMatrix[3].z*.3);
      float leafSeed=instanceMatrix[3].x*3.7+instanceMatrix[3].z*5.1;
      transformed.x*=1.+.14*sin(leafSeed);
      transformed.x+=sway*.022*uv.y*uv.y;
      transformed.y+=cos(uCanopyTime*.51+leafSeed)*.012*uv.y*uv.y;`);
  };
  canopyMaterial.onBeforeCompile=shader=>{
    applyCanopyWind(shader);
    shader.vertexShader='varying vec2 vCrownUv;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vCrownUv=uv;`);
    shader.fragmentShader='varying vec2 vCrownUv;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float centralVein=exp(-abs(vCrownUv.x-.5)*65.0);
      float leafRibs=pow(.5+.5*sin((vCrownUv.y+abs(vCrownUv.x-.5)*.28)*75.0),14.0);
      diffuseColor.rgb*=1.0+centralVein*.10-leafRibs*.035;`);
  };
  canopyMaterial.customProgramCacheKey=()=> 'stone-mu-attached-violet-canopy-v3';
  const crownCount=allTrees.reduce((n,t)=>n+treeFrames.get(t).canopyLeaves*6,0);
  const crowns=new T.InstancedMesh(crownGeometry,canopyMaterial,crownCount),leafColour=new T.Color();
  const canopyDepth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide});
  canopyDepth.onBeforeCompile=applyCanopyWind;canopyDepth.customProgramCacheKey=()=> 'stone-mu-canopy-moving-shadow-v2';
  crowns.customDepthMaterial=canopyDepth;
  let crownIndex=0;
  allTrees.forEach((tree,i)=>{
    const frame=treeFrames.get(tree);
    for(let cluster=0;cluster<6;cluster++){
      const spray=canopySpray(frame.variant,cluster);
      for (let j=0;j<frame.canopyLeaves;j++) {
        const leaf=spray.leaves[j*frame.leafStride],seed=cluster*71+j;
        dummy.position.copy(leaf.point);dummy.rotation.set(leaf.pitch,leaf.yaw,leaf.roll,'YXZ');
        const size=leaf.size*(.88+grain(i,seed,88)*.24);
        dummy.scale.set(size*(.85+grain(i,seed,87)*.35),size,size);dummy.updateMatrix();
        dummy.matrix.premultiply(frame.matrix);crowns.setMatrixAt(crownIndex,dummy.matrix);
        leafColour.setHSL(.735+grain(i,cluster,89)*.06,.045+grain(i,cluster,90)*.06,.56+grain(i,seed,91)*.15);
        crowns.setColorAt(crownIndex++,leafColour);
      }
    }
  }); crowns.castShadow=crowns.receiveShadow=true;
  const litterPositions = [];
  forest.forEach((tree,i) => {
    for (let j = 0; j < 18; j++) {
      const angle = grain(i,j,90)*Math.PI*2, radius = 0.8+grain(i,j,91)*2.4;
      const x = tree.x+Math.cos(angle)*radius, z = tree.z+Math.sin(angle)*radius;
      if (session.walkable(x,z,0.1)) litterPositions.push({x,z,angle,size:0.15+grain(i,j,92)*0.2});
    }
  });
  const litter = new T.InstancedMesh(leaves,new T.MeshStandardMaterial({color:'#867051',vertexColors:true,side:T.DoubleSide,roughness:1}),litterPositions.length);
  litterPositions.forEach((p,i) => {
    dummy.position.set(p.x,groundHeight(p.x,p.z)+0.003,p.z); dummy.rotation.set(0,p.angle,0);
    dummy.scale.set(p.size,0.025,p.size); dummy.updateMatrix(); litter.setMatrixAt(i,dummy.matrix);
  }); litter.receiveShadow = true;
  scene.add(plants,litter,crowns);
  let lodX=Infinity,lodZ=Infinity;
  return { blockers,update(time,agent=session.world.agent) {
    canopyTime.value=time;walker.value.set(agent.x,agent.z,0,agent.scale);
    if(Math.hypot(agent.x-lodX,agent.z-lodZ)<.2)return;
    lodX=agent.x;lodZ=agent.z;
    const scaleMatrix=new T.Matrix4(),colour=new T.Color();
    for(const {mesh,tufts}of mossBatches){let at=0;
      for(const tuft of tufts){const fade=mossNearFade(Math.hypot(tuft.point.x-agent.x,tuft.point.z-agent.z));if(fade<=0)continue;
        scaleMatrix.makeScale(fade,fade,fade);mesh.setMatrixAt(at,tuft.matrix.clone().multiply(scaleMatrix));
        colour.setRGB(.80+grain(tuft.seed,91)*.14,.83+grain(tuft.seed,92)*.15,.73+grain(tuft.seed,93)*.13);mesh.setColorAt(at++,colour);}
      mesh.count=at;mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
    }
    for(const {trees,meshes,nearMeshes} of lodBatches){
      const near=Array(variants).fill(0),far=Array(variants).fill(0);
      for(const tree of trees){const frame=treeFrames.get(tree),v=frame.variant;
        const distance=Math.hypot(tree.x-agent.x,tree.z-agent.z);frame.high=distance<(frame.high?9:7.5);
        if(frame.high)nearMeshes[v].setMatrixAt(near[v]++,frame.matrix);
        else meshes[v].setMatrixAt(far[v]++,frame.matrix);}
      for(let v=0;v<variants;v++){nearMeshes[v].count=near[v];meshes[v].count=far[v];
        nearMeshes[v].instanceMatrix.needsUpdate=meshes[v].instanceMatrix.needsUpdate=true;}
    }
  } };
}

// 所有材質共用遠濃近淡、貼近地面較厚的霧；保留各自原有的材質 shader。
export function addLayeredMist(scene, time) {
  const processed = new Set();
  scene.traverse(object => {
    for (const material of [].concat(object.material ?? [])) {
      if (processed.has(material) || material.fog === false) continue;
      processed.add(material);
      const before = material.onBeforeCompile, oldKey = material.customProgramCacheKey.bind(material);
      const originalKey = oldKey();
      material.onBeforeCompile = shader => {
        before.call(material,shader); shader.uniforms.uMistTime = time;
        shader.vertexShader = 'varying vec3 vMistPoint;\n' + shader.vertexShader;
        shader.vertexShader = shader.vertexShader.replace('#include <fog_vertex>',`#include <fog_vertex>
          vec4 mistPoint = vec4(transformed,1.0);
          #ifdef USE_INSTANCING
          mistPoint = instanceMatrix * mistPoint;
          #endif
          vMistPoint = (modelMatrix * mistPoint).xyz;`);
        shader.fragmentShader = `varying vec3 vMistPoint; uniform float uMistTime;
          float mistHash(vec2 p) {return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
          float mistNoise(vec2 p) {
            vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f);
            return mix(mix(mistHash(i),mistHash(i+vec2(1,0)),f.x),mix(mistHash(i+vec2(0,1)),mistHash(i+vec2(1,1)),f.x),f.y);
          }\n` + shader.fragmentShader;
        shader.fragmentShader = shader.fragmentShader.replace('#include <fog_fragment>',`#ifdef USE_FOG
          float mistDepth = max(0.0,vFogDepth-6.0);
          float lowMist = 0.85+0.55*exp(-max(0.0,vMistPoint.y)*0.5);
          vec2 bankPosition=vMistPoint.xz*.13+vec2(uMistTime*.014,-uMistTime*.009);
          float bank=mistNoise(bankPosition)*.6+mistNoise(bankPosition*2.1+9.0)*.4;
          float mistDrift = 0.65+bank*1.25;
          float mistFactor = 1.0-exp(-fogDensity*fogDensity*mistDepth*mistDepth*lowMist*mistDrift);
          gl_FragColor.rgb = mix(gl_FragColor.rgb,fogColor,mistFactor);
          #endif`);
      };
      material.customProgramCacheKey = () => originalKey + '-layered-mist-v2'; material.needsUpdate = true;
    }
  });
}

export function createMistBanks(scene,session,time) {
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d'),image=ctx.createImageData(128,128);
  for (let y=0;y<128;y++) for (let x=0;x<128;x++) {
    const u=x/127,v=y/127,r=Math.hypot((u-.5)*2,(v-.5)*2),n=noise(u*7,v*7,913);
    const edge=Math.max(0,1-r*r),alpha=edge*edge*(.45+n*.55);
    image.data.set([255,255,255,Math.min(1,alpha)*255],(y*128+x)*4);
  }
  ctx.putImageData(image,0,0);
  const map=new T.CanvasTexture(canvas),observer={value:new T.Vector3()},opacity={value:.07};
  const material=new T.ShaderMaterial({transparent:true,depthWrite:false,fog:false,
    uniforms:{uTime:time,uObserver:observer,uCloud:{value:map},uOpacity:opacity,uColour:{value:new T.Color('#817b91')}},
    vertexShader:`uniform float uTime; varying vec2 vUv; varying vec3 vCloudOrigin;
      void main() {
        vUv=uv;
        vec4 center=modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
        center.x+=sin(uTime*.08+center.z*.3)*1.2;
        center.z+=cos(uTime*.06+center.x*.21)*.8;
        vCloudOrigin=center.xyz;
        vec4 point=viewMatrix*center;
        point.xy+=position.xy*vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));
        gl_Position=projectionMatrix*point;
      }`,
    fragmentShader:`uniform sampler2D uCloud; uniform float uOpacity; uniform float uTime;
      uniform vec3 uObserver; uniform vec3 uColour; varying vec2 vUv; varying vec3 vCloudOrigin;
      void main() {
        float nearFade=smoothstep(3.5,7.,distance(uObserver.xz,vCloudOrigin.xz));
        float breathing=.8+.2*sin(uTime*.16+vCloudOrigin.x*.3);
        float alpha=texture2D(uCloud,vUv).a*uOpacity*nearFade*breathing;
        gl_FragColor=vec4(uColour,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
  const banks=new T.InstancedMesh(new T.PlaneGeometry(1,1),material,session.forests.length*14);
  banks.frustumCulled=false;const dummy=new T.Object3D();
  session.forests.forEach((forest,f)=>{
    for (let i=0;i<14;i++) {
      const angle=grain(i,f,102)*Math.PI*2,r=Math.sqrt(grain(i,f,103))*.85;
      dummy.position.set(forest.x+Math.cos(angle)*r*forest.rx,.35+grain(i,f,104)*.8,forest.z+Math.sin(angle)*r*forest.rz);
      dummy.scale.set(5+grain(i,f,105)*5,1.2+grain(i,f,106)*1.6,1);dummy.updateMatrix();banks.setMatrixAt(f*14+i,dummy.matrix);
    }
  });scene.add(banks);
  return {update(current){const a=current.world.agent;observer.value.set(a.x,.1,a.z);opacity.value=current.weather==='rain' ? .095 : .07;}};
}
