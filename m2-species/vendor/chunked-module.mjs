// Reassemble unchanged, first-party-hosted vendor bytes before evaluating them.
// Small, independently retried requests avoid restarting an entire multi-MB stream.
const pending=new Map();let completed=0,total=0;
const signalProgress=()=>globalThis.dispatchEvent?.(new CustomEvent('stone-mu:load-progress',{detail:{completed,total}}));
async function download(url,expected) {
  let failure;
  for(let attempt=0;attempt<3;attempt++) {
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),45000);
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
    let bytes=new Uint8Array(manifest.compressedBytes??manifest.bytes);let offset=0;
    for(const piece of pieces){bytes.set(piece,offset);offset+=piece.length;}
    if(offset!==bytes.length)throw Error('Incomplete module');
    if(manifest.encoding==='gzip'){
      if(!globalThis.DecompressionStream)throw Error('此瀏覽器不支援場景解壓縮，請使用新版瀏覽器。');
      const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
      bytes=new Uint8Array(await new Response(stream).arrayBuffer());
    }
    if(bytes.length!==manifest.bytes)throw Error('Incomplete decompressed module');
    let code=new TextDecoder().decode(bytes);
    for(const [specifier,target]of Object.entries(manifest.imports??{})){
      const absolute=JSON.stringify(new URL(target,manifestURL).href);
      code=code.replaceAll(`'${specifier}'`,absolute).replaceAll(`"${specifier}"`,absolute);
    }
    const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
    try{return await import(url);}finally{URL.revokeObjectURL(url);}
  })());
  return pending.get(key);
}
