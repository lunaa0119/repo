// Run from any directory after updating the retained official *.source files.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
const root=fileURLToPath(new URL('../',import.meta.url));
for(const spec of [
  {file:'m2-species/vendor/three.core.js',source:'three.core.source.js',helper:'./chunked-module.mjs?v=gzip2',dir:'three-core-parts'},
  {file:'m2-species/vendor/three.module.js',source:'three.module.source.js',helper:'./chunked-module.mjs?v=gzip2',dir:'three-module-parts',imports:{'./three.core.js?v=chunks2':'../three.core.js?v=chunks2'}},
  {file:'m3-creature/vendor/rapier-0.21.0/rapier.mjs',source:'rapier.source.mjs',helper:'../../../m2-species/vendor/chunked-module.mjs?v=gzip2',dir:'rapier-parts'},
  {file:'m3-creature/vendor/three-mesh-bvh-0.10.1/index.mjs',source:'index.source.mjs',helper:'../../../m2-species/vendor/chunked-module.mjs?v=gzip2',dir:'bvh-parts',imports:{'../../../m2-species/vendor/three.module.js?v=chunks2':'../../../../m2-species/vendor/three.module.js?v=chunks2'}},
]) {
  const file=path.join(root,spec.file),base=path.dirname(file),source=path.join(base,spec.source);
  const data=fs.readFileSync(source),code=data.toString('utf8');
  if(code.includes('import.meta'))throw Error('Module location must not affect vendor semantics');
  const relative=JSON.parse(execFileSync(process.execPath,['--no-warnings','--experimental-vm-modules','--input-type=module','-e',
    "import{readFileSync}from'node:fs';import{SourceTextModule}from'node:vm';process.stdout.write(JSON.stringify(new SourceTextModule(readFileSync(0,'utf8')).dependencySpecifiers));"],{input:code,encoding:'utf8'}));
  if(relative.some(s=>!Object.hasOwn(spec.imports??{},s)))throw Error('Undeclared vendor dependency');
  const ns=await import(pathToFileURL(source)),directory=path.join(base,spec.dir),parts=[],compressed=gzipSync(data,{level:9});
  fs.mkdirSync(directory,{recursive:true});
  for(const name of fs.readdirSync(directory))if(/^part-\d+\.gzpart$/.test(name))fs.unlinkSync(path.join(directory,name));
  for(let offset=0,index=0;offset<compressed.length;offset+=64*1024,index++){
    const bytes=compressed.subarray(offset,Math.min(compressed.length,offset+64*1024)),name=`part-${String(index).padStart(2,'0')}.gzpart`;
    fs.writeFileSync(path.join(directory,name),bytes);parts.push({file:name,bytes:bytes.length});
  }
  fs.writeFileSync(path.join(directory,'manifest-gzip2.json'),JSON.stringify({bytes:data.length,compressedBytes:compressed.length,encoding:'gzip',sha256:createHash('sha256').update(data).digest('hex'),imports:spec.imports??{},parts}));
  const names=Object.keys(ns).filter(k=>k!=='default');
  fs.writeFileSync(file,`// Same licensed vendor exports; original bytes retained in ${spec.source}.\nimport {loadChunkedModule} from '${spec.helper}';\nconst vendor=typeof window==='undefined'\n ? await import('./${spec.source}')\n : await loadChunkedModule(new URL('./${spec.dir}/manifest-gzip2.json',import.meta.url));\nexport const {${names.join(',')}}=vendor;\n${'default'in ns?'export default vendor.default;\n':''}`);
  console.log(`${spec.file}: ${parts.length} parts; ${compressed.length} transferred bytes; ${data.length} unchanged bytes`);
}
