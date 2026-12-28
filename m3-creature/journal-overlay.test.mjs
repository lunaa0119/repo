import test from 'node:test';
import assert from 'node:assert/strict';
import {bookReturnState,acceptedBookMessage} from './book-overlay-state.mjs';
import {mossCoverage,mossNearFade} from './moss-growth.mjs';
import {mossTuftGeometry} from './moss-fronds.mjs';

test('收起手冊回到原本遊玩或暫停狀態，未開始者等準備完成才啟動',()=>{
 assert.deepEqual(bookReturnState({started:false,paused:true}),{startWhenReady:true,resume:false});
 assert.deepEqual(bookReturnState({started:true,paused:false}),{startWhenReady:false,resume:true});
 assert.deepEqual(bookReturnState({started:true,paused:true}),{startWhenReady:false,resume:false});
});
test('只接受自己手冊iframe的同源關閉訊息與允許模式',()=>{
 const frame={},event={origin:'https://local.test',source:frame,data:{type:'stone-mu:book-close',mode:'resume'}};
 assert.equal(acceptedBookMessage(event,frame,event.origin),true);
 for(const changed of [{source:{}},{origin:'https://another.test'},{data:{type:'stone-mu:book-close',mode:'https://other.test'}},{data:{type:'navigate',mode:'world'}}])
  assert.equal(acceptedBookMessage({...event,...changed},frame,'https://local.test'),false);
});
test('苔蘚在乾燥處不長，陰濕裂縫有不均勻覆蓋，數值皆有界',()=>{
 let exposed=0,sheltered=0,wetPoints=0;
 for(let i=0;i<300;i++){
  const p={x:i*.17,y:.25,z:i*.31,normalY:1,seed:8};
  assert.equal(mossCoverage({...p,humidity:.12}),0);
  const sun=mossCoverage({...p,humidity:.8,sunFacing:1,crevice:1}),shade=mossCoverage({...p,humidity:.8,sunFacing:0,crevice:1});
  assert.ok(Number.isFinite(shade)&&shade>=0&&shade<=1);assert.ok(shade>=sun);exposed+=sun;sheltered+=shade;if(shade>.15)wetPoints++;
 }
 assert.ok(sheltered>exposed*1.5);assert.ok(wetPoints>20&&wetPoints<280);
});
test('細苔蘚為有高度、細莖與分葉的網格，遠處漸退而非整片貼紙',()=>{
 const g=mossTuftGeometry();assert.ok(g.attributes.position.count>200);assert.ok(g.boundingBox.max.y>.7);assert.ok(g.boundingBox.min.y<=0);
 for(const name of ['position','normal'])assert.ok(g.attributes[name].array.every(Number.isFinite));
 assert.equal(mossNearFade(5),1);assert.equal(mossNearFade(7),.5);assert.equal(mossNearFade(9),0);g.dispose();
});
