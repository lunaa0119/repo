import {fieldPlate} from './fieldbook-art.mjs?v=20261228-journal2';
import {LEAVES,leafIndex,turnShape,BOOK_ENTRY} from './fieldbook-model.mjs?v=20261228-journal2';
const $=id=>document.getElementById(id),book=$('book'),left=$('left-page'),right=$('right-page'),turn=$('page-turn');
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const embedded=window.parent!==window&&new URLSearchParams(location.search).get('embedded')==='1';
document.body.classList.toggle('embedded',embedded);document.documentElement.classList.toggle('embedded-root',embedded);$('close-book').hidden=true;
function returnToWorld(mode='resume'){if(embedded)window.parent.postMessage({type:'stone-mu:book-close',mode},location.origin);else location.href=mode==='practice'?'./exploration.html?mode=practice&from=book':BOOK_ENTRY;}
$('close-book').onclick=()=>returnToWorld();
document.addEventListener('click',event=>{const link=event.target.closest('a');if(!embedded||!link)return;const url=new URL(link.href,location.href);
 if(url.origin===location.origin&&url.pathname.endsWith('/exploration.html')){event.preventDefault();returnToWorld(url.searchParams.get('mode')==='practice'?'practice':'world');}});
let page=leafIndex(new URLSearchParams(location.hash.slice(1)).get('leaf')),animation=null,drag=null,paperSound=false,audio;
function control(leaf){return leaf.control==='life'?'<div class="life-control"><label for="wetness"><span>乾燥</span><span>濕潤</span></label><input id="wetness" type="range" min="0" max="100" value="50" aria-label="調整示意環境的乾濕"><output id="life-note" for="wetness">吸水：薄膜舒展，體型逐漸增加。</output></div>':leaf.control==='sense'?'<div class="sense-switches"><button data-sense="humidity" aria-pressed="true">感濕</button><button data-sense="vibration" aria-pressed="false">感震</button></div>':leaf.control==='entry'?`<a class="entry-link" href="${BOOK_ENTRY}">走進棲地 ↗</a><a class="mini-entry" href="./exploration.html?mode=practice&from=book">先試感知操作</a>`:'';}
function leafHTML(index,side){const leaf=LEAVES[index],art=fieldPlate(leaf.plate);
 return side==='left'?`<figure class="plate">${art}<figcaption class="plate-caption"><span>PLATE ${String(index+1).padStart(2,'0')} / FIELD OBSERVATION</span>${leaf.caption}</figcaption></figure>`:`<div class="mobile-plate">${art}</div><p class="note-kicker">${leaf.kicker}</p><${index?'h2':'h1'}>${leaf.title}</${index?'h2':'h1'}>${leaf.subtitle?`<p class="note-subtitle">${leaf.subtitle}</p>`:''}<p class="note-copy">${leaf.copy}</p><hr class="note-rule"><p class="note-small">${leaf.small}</p>${control(leaf)}`;}
function setFaces(index){left.innerHTML=leafHTML(index,'left');right.innerHTML=leafHTML(index,'right');
 left.dataset.page=String(index*2).padStart(2,'0');right.dataset.page=String(index*2+1).padStart(2,'0');}
function render(){setFaces(page);$('previous').disabled=page===0;$('next').disabled=page===LEAVES.length-1;
 $('page-status').textContent=`${String(page+1).padStart(2,'0')} / ${String(LEAVES.length).padStart(2,'0')}　${LEAVES[page].tab}`;
 document.querySelectorAll('#book-index button').forEach((b,i)=>{if(i===page)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
 history.replaceState(null,'',`#leaf=${page}`);wireControls();}
function wireControls(){
 const slider=$('wetness');if(slider)slider.oninput=()=>{const n=Number(slider.value);$('life-note').textContent=n<22?'缺水：微縮成小石子，等待雨季。':n>77?'濕潤且超過容納上限：分離出縮小的新個體。':'吸水：薄膜舒展，體型逐漸增加。';
  book.querySelectorAll('#life-main').forEach(g=>{const size=n<22?.16:.65+Math.min(n,77)/77*.35;g.style.transform=`scale(${size})`;g.style.opacity=n<22?'.3':'1';});
  book.querySelectorAll('#life-child').forEach(g=>g.style.opacity=n>77?'1':'.12');
  book.querySelectorAll('#life-rest').forEach(g=>g.style.opacity=n<22?'1':'.22');}
 document.querySelectorAll('[data-sense]').forEach(button=>button.onclick=()=>{document.querySelectorAll('[data-sense]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
  book.querySelectorAll('#humidity-plate').forEach(g=>g.style.opacity=button.dataset.sense==='humidity'?'1':'.08');
  book.querySelectorAll('#vibration-plate').forEach(g=>g.style.opacity=button.dataset.sense==='vibration'?'1':'.08');});
}
function rustle(){if(!paperSound)return;try{audio??=new AudioContext();audio.resume();const length=Math.floor(audio.sampleRate*.28),buffer=audio.createBuffer(1,length,audio.sampleRate),samples=buffer.getChannelData(0);
 for(let i=0;i<length;i++)samples[i]=(Math.random()*2-1)*Math.sin(i/length*Math.PI)**2;
 const source=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain();source.buffer=buffer;filter.type='bandpass';filter.frequency.value=1600;filter.Q.value=.7;gain.gain.value=.022;
 source.connect(filter).connect(gain).connect(audio.destination);source.start();}catch{/* Silent reading remains available. */}}
function buildTurn(direction){if(animation||page+direction<0||page+direction>=LEAVES.length)return false;
 const previous=direction>0?page:page-1,next=previous+1,mobile=innerWidth<=700,width=turn.clientWidth/(mobile?1:2),height=turn.clientHeight;
 const frontIndex=mobile&&direction<0?next:previous,backIndex=next,count=mobile?1:10;
 left.innerHTML=leafHTML(previous,'left');right.innerHTML=leafHTML(mobile&&direction<0?previous:next,'right');
 turn.replaceChildren();const strips=[];
 for(let i=0;i<count;i++){
  const strip=document.createElement('div');strip.className='paper-strip';strip.style.width=`${width/count+.6}px`;strip.style.height=`${height}px`;strip.style.left=`${mobile?0:width}px`;
  for(const [face,side,index]of [['front','right',frontIndex],['back',mobile?'right':'left',backIndex]]){
   const clip=document.createElement('div');clip.className=`strip-face ${face}`;
   const content=document.createElement('div');content.className=`folio folio-${side}`;content.innerHTML=leafHTML(index,side);content.style.width=`${width}px`;content.style.height=`${height}px`;
   content.style.padding=mobile?`${width*.06}px ${width*.09}px ${width*.11}px`:side==='left'?`${width*.03}px ${width*.05}px ${width*.07}px ${width*.02}px`:`${width*.05}px ${width*.09}px ${width*.05}px ${width*.11}px`;
   content.style.left=`${-(face==='front'?i:count-1-i)*width/count}px`;clip.append(content);
   const shade=document.createElement('div');shade.className='strip-shade';clip.append(shade);strip.append(clip);
  }turn.append(strip);strips.push(strip);
 }
 animation={direction,progress:direction>0?0:1,width,mobile,strips};book.classList.add('turning');paintTurn(animation.progress);rustle();return true;
}
function paintTurn(progress){animation.progress=progress;const a=animation;
 if(a.mobile){const p=a.direction>0?progress:1-progress;const s=a.strips[0];s.style.transform=`translateX(${-p*a.width*.22}px) rotateY(${-p*30}deg)`;s.style.opacity=String(1-p);return;}
 turnShape(progress,a.strips.length).forEach((shape,i)=>{a.strips[i].style.transform=`translate3d(${shape.x*a.width}px,0,${shape.z*a.width}px) rotateY(${shape.angle}rad)`;});
}
function settle(commit=true){if(!animation)return;const start=animation.progress,end=commit?(animation.direction>0?1:0):(animation.direction>0?0:1),began=performance.now(),duration=reduced?0:Math.max(180,Math.abs(end-start)*570);
 const active=animation;let finished=false;
 const complete=()=>{if(finished||animation!==active)return;finished=true;clearTimeout(deadline);if(commit)page+=active.direction;animation=null;turn.replaceChildren();book.classList.remove('turning');render();};
 // Background tabs can suspend animation frames; never leave a half-turned page.
 const deadline=setTimeout(complete,duration+120);
 const advance=now=>{if(animation!==active||finished)return;const t=duration?Math.min(1,(now-began)/duration):1,ease=t*t*(3-2*t);paintTurn(start+(end-start)*ease);
  if(t<1)requestAnimationFrame(advance);else complete();};requestAnimationFrame(advance);
}
function move(direction){if(buildTurn(direction))settle(true);}
$('previous').onclick=()=>move(-1);$('next').onclick=()=>move(1);
$('paper-sound').onclick=()=>{paperSound=!paperSound;$('paper-sound').setAttribute('aria-pressed',String(paperSound));$('paper-sound').textContent=`翻頁聲：${paperSound?'開':'關'}`;if(paperSound)rustle();};
$('book-index').innerHTML=LEAVES.map((leaf,i)=>`<button data-leaf="${i}">${leaf.tab}</button>`).join('');
$('book-index').onclick=event=>{const button=event.target.closest('[data-leaf]');if(button&&!animation){page=leafIndex(button.dataset.leaf);render();}};
addEventListener('keydown',event=>{if(event.key==='Escape'&&embedded){event.preventDefault();returnToWorld();return;}if(event.target.matches('input,textarea,select'))return;if(event.key==='ArrowRight'||event.key==='ArrowLeft'){event.preventDefault();move(event.key==='ArrowRight'?1:-1);}});
book.addEventListener('pointerdown',event=>{if(animation||event.target.closest('a,button,input'))return;const rect=book.getBoundingClientRect(),x=(event.clientX-rect.left)/rect.width;
 if(x>.78||x<.22){const direction=x>.78?1:-1;if(buildTurn(direction)){drag={x:event.clientX,direction};book.setPointerCapture(event.pointerId);event.preventDefault();}}});
book.addEventListener('pointermove',event=>{if(!drag||!animation)return;const amount=(drag.x-event.clientX)/animation.width*.9;
 paintTurn(Math.max(0,Math.min(1,drag.direction>0?amount:1+amount)));});
book.addEventListener('pointerup',()=>{if(!drag||!animation)return;const commit=animation.direction>0?animation.progress>.23:animation.progress<.77;drag=null;settle(commit);});
book.addEventListener('pointercancel',()=>{if(drag){drag=null;settle(false);}});
addEventListener('resize',()=>{if(animation){animation=null;drag=null;turn.replaceChildren();book.classList.remove('turning');render();}});
render();
