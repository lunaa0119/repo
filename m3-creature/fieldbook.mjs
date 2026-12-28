import {PageFlip} from './vendor/stpageflip-2.0.7/page-flip.mjs';
import {fieldPlate} from './fieldbook-art.mjs?v=journal3';
import {LEAVES,leafIndex,BOOK_ENTRY} from './fieldbook-model.mjs?v=journal3';
const $=id=>document.getElementById(id),book=$('book');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const embedded=window.parent!==window&&new URLSearchParams(location.search).get('embedded')==='1';
document.body.classList.toggle('embedded',embedded);document.documentElement.classList.toggle('embedded-root',embedded);$('close-book').hidden=true;
function returnToWorld(mode='resume'){if(embedded)window.parent.postMessage({type:'stone-mu:book-close',mode},location.origin);else location.href=mode==='practice'?'./exploration.html?mode=practice&from=book':BOOK_ENTRY;}
$('close-book').onclick=()=>returnToWorld();
document.addEventListener('click',event=>{const link=event.target.closest('a');if(!embedded||!link)return;const url=new URL(link.href,location.href);
 if(url.origin===location.origin&&url.pathname.endsWith('/exploration.html')){event.preventDefault();returnToWorld(url.searchParams.get('mode')==='practice'?'practice':'world');}});
let page=leafIndex(new URLSearchParams(location.hash.slice(1)).get('leaf')),paperSound=false,audio;
function control(leaf){return leaf.control==='life'?'<div class="life-control"><label for="wetness"><span>乾燥</span><span>濕潤</span></label><input id="wetness" type="range" min="0" max="100" value="50" aria-label="調整示意環境的乾濕"><output id="life-note" for="wetness">吸水：薄膜舒展，體型逐漸增加。</output></div>':leaf.control==='sense'?'<div class="sense-switches"><button data-sense="humidity" aria-pressed="true">感濕</button><button data-sense="vibration" aria-pressed="false">感震</button></div>':leaf.control==='entry'?`<a class="entry-link" href="${BOOK_ENTRY}">走進棲地 ↗</a><a class="mini-entry" href="./exploration.html?mode=practice&from=book">先試感知操作</a>`:'';}
function leafHTML(index, side) {
 const leaf = LEAVES[index];
 const plate = '<figure class="plate">' + fieldPlate(leaf.plate) +
   '<figcaption class="plate-caption">' + leaf.caption + '</figcaption></figure>';
 if (side === 'left') return plate;
 const heading = index === 0 ? 'h1' : 'h2';
 return (side === 'single' ? plate : '') +
   '<' + heading + '>' + leaf.title + '</' + heading + '>' +
   (leaf.subtitle ? '<p class="note-subtitle">' + leaf.subtitle + '</p>' : '') +
   '<p class="note-copy">' + leaf.copy + '</p><hr class="note-rule"><p class="note-small">' +
   leaf.small + '</p>' + control(leaf);
}
function updateNavigation(index) {
 page = leafIndex(index);
 $('previous').disabled = page === 0;
 $('next').disabled = page === LEAVES.length - 1;
 $('page-status').textContent = (page + 1) + ' / ' + LEAVES.length + '　' + LEAVES[page].tab;
 for (const [i, button] of Array.from($('book-index').children).entries()) {
   if (i === page) button.setAttribute('aria-current', 'page');
   else button.removeAttribute('aria-current');
 }
 history.replaceState(null, '', '#leaf=' + page);
}
function wireControls(){
 const slider=$('wetness');if(slider)slider.oninput=()=>{const n=Number(slider.value);$('life-note').textContent=n<22?'缺水：微縮成小石子，等待雨季。':n>77?'濕潤且超過容納上限：分離出縮小的新個體。':'吸水：薄膜舒展，體型逐漸增加。';
  book.querySelectorAll('[data-mark=life-main]').forEach(g=>{const size=n<22?.16:.65+Math.min(n,77)/77*.35;g.style.transform=`scale(${size})`;g.style.opacity=n<22?'.3':'1';});
  book.querySelectorAll('[data-mark=life-child]').forEach(g=>g.style.opacity=n>77?'1':'.12');
  book.querySelectorAll('[data-mark=life-rest]').forEach(g=>g.style.opacity=n<22?'1':'.22');}
 document.querySelectorAll('[data-sense]').forEach(button=>button.onclick=()=>{document.querySelectorAll('[data-sense]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
  book.querySelectorAll('[data-mark=humidity-plate]').forEach(g=>g.style.opacity=button.dataset.sense==='humidity'?'1':'.08');
  book.querySelectorAll('[data-mark=vibration-plate]').forEach(g=>g.style.opacity=button.dataset.sense==='vibration'?'1':'.08');});
}
function rustle(){if(!paperSound)return;try{audio??=new AudioContext();audio.resume();const length=Math.floor(audio.sampleRate*.28),buffer=audio.createBuffer(1,length,audio.sampleRate),samples=buffer.getChannelData(0);
 for(let i=0;i<length;i++)samples[i]=(Math.random()*2-1)*Math.sin(i/length*Math.PI)**2;
 const source=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain();source.buffer=buffer;filter.type='bandpass';filter.frequency.value=1600;filter.Q.value=.7;gain.gain.value=.022;
 source.connect(filter).connect(gain).connect(audio.destination);source.start();}catch{/* Silent reading remains available. */}}

const narrow = matchMedia('(max-width: 700px)');
const menu = $('book-index');
const sheets = $('sheets');
let flip;
let pages = [];
let pendingChapter = null;

function selectChapter(index, animate = true) {
 const target = leafIndex(index);
 if (flip && flip.getState() !== 'read') {
   pendingChapter = target;
   return;
 }
 if (target === page) return;
 if (flip) {
   if (animate && !reduced.matches && flip.getState() === 'read') {
     flip.flip(target * 2, 'bottom');
   } else {
     flip.turnToPage(target * 2);
   }
 } else {
   const previous = page;
   pages[previous].hidden = true;
   pages[target].hidden = false;
   if (animate && !reduced.matches) {
     pages[target].animate([
       { opacity: .55, transform: 'translateX(' + Math.sign(target - previous) * 10 + 'px)' },
       { opacity: 1, transform: 'none' }
     ], { duration: 170, easing: 'ease-out' });
   }
   updateNavigation(target);
   if (animate) rustle();
 }
}

function mountPages() {
 pendingChapter = null;
 const current = page;
 const moisture = $('wetness')?.value;
 const sense = book.querySelector('[data-sense][aria-pressed=true]')?.dataset.sense;
 if (flip) { flip.destroy(); flip = null; }
 const host = document.createElement('div');
 host.className = 'page-stack';
 const single = narrow.matches;
 sheets.replaceChildren(host);
 pages = [];
 for (const [index, leaf] of LEAVES.entries()) {
   for (const side of single ? ['single'] : ['left', 'right']) {
     const sheet = document.createElement('article');
     sheet.className = 'sheet';
     sheet.setAttribute('aria-label', leaf.tab);
     const content = document.createElement('div');
     content.className = 'folio folio-' + side;
     content.innerHTML = leafHTML(index, side);
     sheet.append(content);
     sheet.hidden = single && index !== current;
     pages.push(sheet);
     host.append(sheet);
   }
 }
 if (!single) {
   flip = new PageFlip(host, {
     width: 435, height: 507, size: 'stretch', autoSize: false,
     minWidth: 60, maxWidth: 1400, minHeight: 85, maxHeight: 1600,
     usePortrait: false, showCover: false, startPage: current * 2,
     flippingTime: 620, maxShadowOpacity: .22, showPageCorners: false,
     disableFlipByClick: true, useMouseEvents: !reduced.matches
   });
   flip.on('flip', event => updateNavigation(Math.floor(event.data / 2)));
   flip.on('changeState', event => {
     if (event.data === 'flipping') rustle();
     if (event.data === 'read' && pendingChapter !== null) {
       const next = pendingChapter;
       pendingChapter = null;
       requestAnimationFrame(() => selectChapter(next));
     }
   });
   // Keep the slider's native drag and touch events out of the page-turn handler.
   const slider = $('wetness');
   for (const event of ['mousedown', 'touchstart']) {
     slider.addEventListener(event, e => e.stopPropagation());
   }
   flip.loadFromHTML(pages);
 }
 $('turn-hint').textContent = single ? '左右滑動或按下方箭頭翻閱' :
   reduced.matches ? '使用左右方向鍵翻閱' : '拖曳頁角翻閱 · 也可使用左右方向鍵';
 wireControls();
 if (moisture !== undefined) { $('wetness').value = moisture; $('wetness').oninput(); }
 if (sense) book.querySelector('[data-sense="' + sense + '"]').click();
 updateNavigation(current);
}

for (const [index, leaf] of LEAVES.entries()) {
 const button = document.createElement('button');
 button.textContent = leaf.tab;
 button.onclick = () => selectChapter(index);
 menu.append(button);
}
$('previous').onclick = () => selectChapter(page - 1);
$('next').onclick = () => selectChapter(page + 1);
$('paper-sound').onclick = () => {
 paperSound = !paperSound;
 $('paper-sound').setAttribute('aria-pressed', String(paperSound));
 $('paper-sound').textContent = '翻頁聲：' + (paperSound ? '開' : '關');
 if (paperSound) rustle();
};
addEventListener('keydown', event => {
 if (event.key === 'Escape' && embedded) { event.preventDefault(); returnToWorld(); return; }
 if (event.target.closest('input, textarea, select')) return;
 if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
   event.preventDefault();
   if (!event.repeat) selectChapter(page + (event.key === 'ArrowRight' ? 1 : -1));
 }
});
let swipe;
sheets.addEventListener('pointerdown', event => {
 if (!narrow.matches || !event.isPrimary || event.target.closest('a, button, input, label')) return;
 swipe = { x: event.clientX, y: event.clientY, id: event.pointerId };
 sheets.setPointerCapture(event.pointerId);
});
sheets.addEventListener('pointerup', event => {
 if (swipe?.id !== event.pointerId) return;
 const dx = event.clientX - swipe.x, dy = event.clientY - swipe.y;
 swipe = null;
 if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.5) selectChapter(page - Math.sign(dx));
});
sheets.addEventListener('pointercancel', () => { swipe = null; });
for (const query of [narrow, reduced]) query.addEventListener('change', mountPages);
mountPages();
