import {acceptedBookMessage} from './book-overlay-state.mjs?v=20261228-journal2b';
const dialog=document.getElementById('field-guide'),frame=document.getElementById('guide-frame');
function showBook(){
 if(dialog.open)return;dialog.dataset.opened='1';dialog.dataset.closedBeforeReady='0';
 dispatchEvent(new CustomEvent('stone-mu:book-open'));
 if(!frame.getAttribute('src'))frame.src='./fieldbook.html?embedded=1&v=20261228-journal2b';
 dialog.showModal();document.documentElement.classList.add('book-active');
}
function closeBook(mode='resume'){
 if(!dialog.open)return;
 const practice=new URLSearchParams(location.search).get('mode')==='practice';
 if((mode==='world'&&practice)||(mode==='practice'&&!practice)){
  location.assign(mode==='practice'?'./exploration.html?mode=practice&from=book':'./exploration.html?from=book');return;
 }
 dialog.dataset.closedBeforeReady='1';dialog.close();document.documentElement.classList.remove('book-active');
 dispatchEvent(new CustomEvent('stone-mu:book-close',{detail:{mode}}));
}
for(const button of document.querySelectorAll('[data-open-book]'))button.addEventListener('click',event=>{event.preventDefault();showBook();});
document.getElementById('guide-close').onclick=()=>closeBook();
dialog.addEventListener('cancel',event=>{event.preventDefault();closeBook();});
addEventListener('message',event=>{if(acceptedBookMessage(event,frame.contentWindow,location.origin))closeBook(event.data.mode);});
if(new URLSearchParams(location.search).get('book')==='1')showBook();
