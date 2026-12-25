// Run from any directory after updating the retained official *.source files.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const root=fileURLToPath(new URL('../',import.meta.url));
for(const spec of [
  {file:'m2-species/vendor/three.core.js',source:'three.core.source.js',helper:'./chunked-module.mjs',dir:'three-core-parts'},
  {file:'m3-creature/vendor/rapier-0.21.0/rapier.mjs',source:'rapier.source.mjs',helper:'../../../m2-species/vendor/chunked-module.mjs',dir:'rapier-parts'},
]) {
  const file=path.join(root,spec.file),base=path.dirname(file),source=path.join(base,spec.source);
  const data=fs.readFileSync(source),code=data.toString('utf8');
  if(code.includes('import.meta')||/\bfrom\s*['"]/.test(code))throw Error('Only standalone vendor modules can be reassembled');
  const ns=await import(pathToFileURL(source)),directory=path.join(base,spec.dir),parts=[];
  fs.mkdirSync(directory,{recursive:true});
  for(let offset=0,index=0;offset<data.length;offset+=192*1024,index++){
    const bytes=data.subarray(offset,Math.min(data.length,offset+192*1024)),name=`part-${String(index).padStart(2,'0')}.bin`;
    fs.writeFileSync(path.join(directory,name),bytes);parts.push({file:name,bytes:bytes.length});
  }
  fs.writeFileSync(path.join(directory,'manifest.json'),JSON.stringify({bytes:data.length,sha256:createHash('sha256').update(data).digest('hex'),parts}));
  const names=Object.keys(ns).filter(k=>k!=='default');
  fs.writeFileSync(file,`// Same licensed vendor exports; original bytes retained in ${spec.source}.\nimport {loadChunkedModule} from '${spec.helper}';\nconst vendor=typeof window==='undefined'\n ? await import('./${spec.source}')\n : await loadChunkedModule(new URL('./${spec.dir}/manifest.json',import.meta.url));\nexport const {${names.join(',')}}=vendor;\n${'default'in ns?'export default vendor.default;\n':''}`);
  console.log(`${spec.file}: ${parts.length} parts; ${data.length} unchanged bytes`);
}
