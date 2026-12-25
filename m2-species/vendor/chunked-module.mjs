// Reassemble unchanged, first-party-hosted vendor bytes before evaluating them.
// Small, independently retried requests avoid restarting an entire multi-MB stream.
const pending=new Map();let completed=0,total=0;
const signalProgress=()=>globalThis.dispatchEvent?.(new CustomEvent('stone-mu:load-progress',{detail:{completed,total}}));
async function download(url,expected) {
  let failure;
  for(let attempt=0;attempt<3;attempt++) {
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
    try {
      const response=await fetch(url,{signal:controller.signal,cache:attempt?'reload':'default'});
      if(!response.ok)throw Error(`HTTP ${response.status}`);
      const bytes=new Uint8Array(await response.arrayBuffer());
      if(expected!==undefined&&bytes.byteLength!==expected)throw Error('Incomplete resource');
      return bytes;
    } catch(error){failure=error;}
    finally{clearTimeout(timer);}
    if(attempt<2)await new Promise(resolve=>setTimeout(resolve,250*(attempt+1)));
  }
  throw new Error('場景程式下載中斷，請重新載入。',{cause:failure});
}
export function loadChunkedModule(manifestURL) {
  const key=String(manifestURL);
  if(!pending.has(key))pending.set(key,(async()=>{
    const manifest=JSON.parse(new TextDecoder().decode(await download(manifestURL)));
    total+=manifest.parts.length;signalProgress();
    const pieces=Array(manifest.parts.length);let next=0;
    await Promise.all(Array.from({length:Math.min(3,manifest.parts.length)},async()=>{
      while(next<manifest.parts.length){const index=next++,part=manifest.parts[index];
        pieces[index]=await download(new URL(part.file,manifestURL),part.bytes);completed++;signalProgress();}
    }));
    const bytes=new Uint8Array(manifest.bytes);let offset=0;
    for(const piece of pieces){bytes.set(piece,offset);offset+=piece.length;}
    if(offset!==manifest.bytes)throw Error('Incomplete module');
    const url=URL.createObjectURL(new Blob([bytes],{type:'text/javascript'}));
    try{return await import(url);}finally{URL.revokeObjectURL(url);}
  })());
  return pending.get(key);
}
