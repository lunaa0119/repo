// macOS 離線輸出：node m3-creature/export-intro.mjs /完整路徑/新檔名.mp4
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {introFrame,INTRO_SAMPLE_SECONDS} from './intro-timeline.mjs';

if(process.platform!=='darwin'||!process.argv[2]) throw new Error('需要 macOS 及新的 MP4 輸出路徑');
const output=path.resolve(process.argv[2]);if(fs.existsSync(output)) throw new Error('輸出檔已存在，請換新檔名');
const root=path.dirname(fileURLToPath(import.meta.url)),temp=fs.mkdtempSync(path.join(os.tmpdir(),'stone-mu-intro-'));
const fps=30,base=path.join(root,'assets/intro'),timeline=path.join(temp,'timeline.json'),binary=path.join(temp,'render-intro');
fs.writeFileSync(timeline,JSON.stringify({fps,width:1280,height:720,images:{street:path.join(base,'street-v2.png'),
  meteor:path.join(base,'meteor-layer-v2.png'),dust:path.join(base,'dust-v3.png')},
  frames:Array.from({length:fps*INTRO_SAMPLE_SECONDS},(_,i)=>introFrame(i/fps))}));
const frameworks=['Foundation','AVFoundation','CoreImage','CoreVideo','CoreGraphics','CoreMedia'].flatMap(name=>['-framework',name]);
const compiled=spawnSync('clang',['-fobjc-arc','-fno-modules',...frameworks,path.join(root,'render-intro.m'),'-o',binary],{stdio:'inherit'});
if(compiled.status!==0) process.exit(compiled.status??1);
const rendered=spawnSync(binary,[timeline,output],{stdio:'inherit'});process.exit(rendered.status??1);
