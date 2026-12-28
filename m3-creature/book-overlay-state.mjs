export function bookReturnState({started,paused}){return {startWhenReady:!started,resume:started&&!paused};}
export function acceptedBookMessage(event,frameWindow,origin){
 return event.origin===origin&&event.source===frameWindow&&event.data?.type==='stone-mu:book-close'
  &&['resume','world','practice'].includes(event.data.mode);
}
