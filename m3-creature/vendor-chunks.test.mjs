import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {loadChunkedModule} from '../m2-species/vendor/chunked-module.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
for(const [wrapper,source,parts]of [
  ['m2-species/vendor/three.core.js','m2-species/vendor/three.core.source.js','m2-species/vendor/three-core-parts'],
  ['m3-creature/vendor/rapier-0.21.0/rapier.mjs','m3-creature/vendor/rapier-0.21.0/rapier.source.mjs','m3-creature/vendor/rapier-0.21.0/rapier-parts'],
]) {
  test(`${wrapper}分段重組逐位元組等同原始供應檔，API物件保持一致`,async()=>{
    const manifest=JSON.parse(fs.readFileSync(path.join(root,parts,'manifest.json')));
    const combined=Buffer.concat(manifest.parts.map(p=>{
      const bytes=fs.readFileSync(path.join(root,parts,p.file));assert.equal(bytes.length,p.bytes);
      assert.ok(bytes.length<=192*1024);return bytes;
    }));
    assert.ok(combined.equals(fs.readFileSync(path.join(root,source))));assert.equal(combined.length,manifest.bytes);
    assert.equal(createHash('sha256').update(combined).digest('hex'),manifest.sha256);
    const a=await import(pathToFileURL(path.join(root,wrapper))),b=await import(pathToFileURL(path.join(root,source)));
    assert.deepEqual(Object.keys(a),Object.keys(b));for(const name of Object.keys(a))assert.equal(a[name],b[name]);
  });
}

test('截斷下載會重試三次並明確失敗，不執行不完整的程式',async()=>{
  const originalFetch=globalThis.fetch;let attempts=0;
  globalThis.fetch=async url=>{
    if(String(url).endsWith('manifest.json'))return new Response(JSON.stringify({bytes:8,parts:[{file:'part.bin',bytes:8}]}));
    attempts++;return new Response(new Uint8Array([1,2]));
  };
  try {await assert.rejects(loadChunkedModule(new URL('https://test.invalid/truncated/manifest.json')),/下載中斷/);assert.equal(attempts,3);}
  finally {globalThis.fetch=originalFetch;}
});
