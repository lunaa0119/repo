import test from 'node:test';
import assert from 'node:assert/strict';
import {findShellSlot,slotFits,anchorPosition,StoneGrid} from './shell-layout.mjs';
import {rockRadius} from './stone-shape.mjs';
import {ExplorationSession} from './exploration-world.mjs';

test('背面滿了不硬塞，已保留的抓取點互相分離',()=>{
  const a={id:0,x:0,z:0,angle:0,scale:1},w={agents:[a],stones:[]};let rejected=0;
  for(let i=0;i<35;i++) {
    const stone={id:i,size:.09+(i%3)*.02,shape:1,rotation:0};
    stone.collisionRadius=rockRadius(stone);const slot=findShellSlot(w,a,stone);
    if(slot){stone.grab={ownerId:0,anchor:slot};w.stones.push(stone);}else rejected++;
  }
  assert.ok(w.stones.length>2&&rejected>0);
  for(const stone of w.stones) assert.ok(slotFits(w,a,stone,stone.grab.anchor));
  const anchor=w.stones[0].grab.anchor,original=anchorPosition(a,anchor);a.x=2;a.angle=Math.PI/2;
  const moved=anchorPosition(a,anchor);assert.ok(Math.abs(moved.x-2+anchor.side)<1e-8);assert.notEqual(original.x,moved.x);
});

test('11700顆石頭初始不互相穿插，數量與水量保留',()=>{
  const s=new ExplorationSession(),grid=new StoneGrid();
  for(const stone of s.world.stones){assert.ok(grid.clearAt(stone,stone.x,stone.z),`重疊石頭 ${stone.id}`);grid.add(stone);}
  assert.equal(s.world.stones.length,11700);assert.ok(Math.abs(s.status.totalWater-4291.501854070649)<1e-6);
  assert.equal(s.world.picked,0);assert.equal(s.world.released,0);
});
