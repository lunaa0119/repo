// 同一份三角網格供地表、物理碰撞及接地高度使用。
export const TERRAIN_STEP = .18;
export function grain(x, y, seed = 0) {
  let n = Math.imul(x ^ seed, 374761393) + Math.imul(y, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}
export function noise(x, y, seed = 0, period = 0) {
  const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy;
  const u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy),wrap=n=>period?((n%period)+period)%period:n;
  const a=grain(wrap(ix),wrap(iy),seed),b=grain(wrap(ix+1),wrap(iy),seed);
  const c=grain(wrap(ix),wrap(iy+1),seed),d=grain(wrap(ix+1),wrap(iy+1),seed);
  return (a+(b-a)*u)*(1-v)+(c+(d-c)*u)*v;
}
export function relief(x, y, seed = 0, period = 0) {
  return noise(x,y,seed,period)*.56+noise(x*2,y*2,seed+13,period*2)*.27
    +noise(x*4,y*4,seed+29,period*4)*.12+noise(x*8,y*8,seed+43,period*8)*.05;
}
const heights=new Map();
function node(ix,iz) {
  const key=Math.abs(ix)<8192&&Math.abs(iz)<8192?(iz+8192)*16384+ix+8192:`${ix},${iz}`;
  if(heights.has(key)) return heights.get(key);
  const x=Math.fround(ix*TERRAIN_STEP),z=Math.fround(iz*TERRAIN_STEP);
  const mound=relief(x*.53,z*.53,91),gravel=relief(x*2.3,z*2.3,237);
  const channel=Math.exp(-Math.abs(Math.sin(x*1.7+z*.82+noise(x*.43,z*.43,404)*5))*11);
  const y=Math.fround(.024+(mound-.5)*.24+(gravel-.5)*.075-channel*.032);
  heights.set(key,y);return y;
}
export function groundHeight(x,z) {
  const ix=Math.floor(x/TERRAIN_STEP),iz=Math.floor(z/TERRAIN_STEP);
  const x0=Math.fround(ix*TERRAIN_STEP),z0=Math.fround(iz*TERRAIN_STEP);
  const fx=Math.max(0,Math.min(1,(x-x0)/(Math.fround((ix+1)*TERRAIN_STEP)-x0)));
  const fz=Math.max(0,Math.min(1,(z-z0)/(Math.fround((iz+1)*TERRAIN_STEP)-z0)));
  const a=node(ix,iz),b=node(ix+1,iz),c=node(ix,iz+1),d=node(ix+1,iz+1);
  return fx+fz<=1?a+(b-a)*fx+(c-a)*fz:d+(c-d)*(1-fx)+(b-d)*(1-fz);
}
export function groundNormal(x,z) {
  const e=.025,dx=(groundHeight(x+e,z)-groundHeight(x-e,z))/(2*e);
  const dz=(groundHeight(x,z+e)-groundHeight(x,z-e))/(2*e),length=Math.hypot(dx,1,dz);
  return {x:-dx/length,y:1/length,z:-dz/length};
}
export function groundMeshData(bounds) {
  const x0=Math.floor(-bounds.x/TERRAIN_STEP),z0=Math.floor(-bounds.z/TERRAIN_STEP);
  const nx=Math.ceil(bounds.x/TERRAIN_STEP)-x0,nz=Math.ceil(bounds.z/TERRAIN_STEP)-z0,row=nx+1;
  const positions=new Float32Array(row*(nz+1)*3),uv=new Float32Array(row*(nz+1)*2);
  const indices=new Uint32Array(nx*nz*6);
  for(let z=0;z<=nz;z++) for(let x=0;x<=nx;x++) {
    const i=z*row+x;positions.set([Math.fround((x0+x)*TERRAIN_STEP),node(x0+x,z0+z),Math.fround((z0+z)*TERRAIN_STEP)],i*3);
    uv.set([x/nx,1-z/nz],i*2);
    if(x<nx&&z<nz) indices.set([i,i+row,i+1,i+1,i+row,i+row+1],(z*nx+x)*6);
  }
  return {positions,uv,indices,nx,nz};
}
