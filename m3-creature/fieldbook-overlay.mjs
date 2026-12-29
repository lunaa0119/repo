import {acceptedBookMessage} from './book-overlay-state.mjs?v=world4';
const dialog=document.getElementById('field-guide'),frame=document.getElementById('guide-frame');
function showBook(){
 if(dialog.open)return;dialog.dataset.opened='1';dialog.dataset.closedBeforeReady='0';
 dispatchEvent(new CustomEvent('stone-mu:book-open'));
 if(!frame.getAttribute('src'))frame.src='./fieldbook.html?embedded=1&v=world4';
 dialog.showModal();document.documentElement.classList.add('book-active');
}
function closeBook(mode='resume'){
 if(!dialog.open)return;
 dialog.dataset.closedBeforeReady='1';dialog.close();document.documentElement.classList.remove('book-active');
 dispatchEvent(new CustomEvent('stone-mu:book-close',{detail:{mode}}));
}
for(const button of document.querySelectorAll('[data-open-book]'))button.addEventListener('click',event=>{event.preventDefault();showBook();});
document.getElementById('guide-close').onclick=()=>closeBook();
dialog.addEventListener('cancel',event=>{event.preventDefault();closeBook();});
addEventListener('message',event=>{if(acceptedBookMessage(event,frame.contentWindow,location.origin))closeBook(event.data.mode);});
if(new URLSearchParams(location.search).get('book')==='1')showBook();
