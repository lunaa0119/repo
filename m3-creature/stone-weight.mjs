// 展示用重量分級，並非量測的密度或公斤數。
export const MAX_STONE_ACTIONS=3;
export function handlingTiming(world,stone) {
  const weight=stoneWeight(stone);
  return {grab:(world.liquidBody?weight.grab:world.stableShell?2.15:1.65)*.75,
    land:(world.liquidBody?weight.land:world.stableShell?1.55:1.15)*.75,
    retract:.3,withdraw:world.stableShell ? .375 : .525};
}
export function stoneWeight(stone) {
  if (stone.size<.115) return {kind:'small',density:25,friction:1,restitution:.025,linear:2.5,angular:4,
    speed:1.4,rise:.9,spin:5,hands:1,grab:2.3,land:1.6};
  if (stone.size<.19) return {kind:'medium',density:160,friction:1.6,restitution:.008,linear:8,angular:16,
    speed:.32,rise:.16,spin:1,hands:2,grab:3.5,land:2.4};
  return {kind:'large',density:650,friction:2.4,restitution:0,linear:16,angular:30,
    speed:.075,rise:.045,spin:.22,hands:3,grab:5,land:3.3};
}

export function limitStoneMotion(body,profile) {
  const v=body.linvel(),speed=Math.hypot(v.x,v.z),ratio=Math.min(1,profile.speed/(speed||1));
  const y=Math.min(v.y,profile.rise);
  if (ratio<1||y!==v.y) body.setLinvel({x:v.x*ratio,y,z:v.z*ratio},false);
  const a=body.angvel(),spin=Math.hypot(a.x,a.y,a.z),turn=Math.min(1,profile.spin/(spin||1));
  if (turn<1) body.setAngvel({x:a.x*turn,y:a.y*turn,z:a.z*turn},false);
}
