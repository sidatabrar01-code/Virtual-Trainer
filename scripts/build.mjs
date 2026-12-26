import {build} from 'esbuild';
import {readFile,writeFile,mkdir,rm,readdir,copyFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const hash=b=>createHash('sha256').update(b).digest('hex').slice(0,16);
await rm('dist',{recursive:true,force:true});
await mkdir('dist');
const cloud=await build({entryPoints:['src/cloud.js'],bundle:true,minify:true,write:false,legalComments:'eof'});
let html=await readFile('public/index.html','utf8');
const shell=['/index.html'];
const revision=[];
for(const file of [...await readdir('public'),'cloud.js'].sort()){
 if(file==='index.html')continue;
 const data=file==='cloud.js'?cloud.outputFiles[0].contents:await readFile('public/'+file);
 const digest=hash(data);
 revision.push([file,digest]);
 let destination=file;
 if(/\.(css|js)$/.test(file)){
  destination=file.replace(/\.(css|js)$/,'.'+digest+'.$1');
  html=html.replaceAll('"'+file+'"','"'+destination+'"');
 }
 await writeFile('dist/'+destination,data);
 shell.push('/'+destination);
}
await writeFile('dist/index.html',html);
const sw=await readFile('src/sw.js','utf8');
const version=hash(JSON.stringify({revision,html,sw}));
await writeFile('dist/sw.js',sw.replace('__BUILD__',version).replace('__FILES__',JSON.stringify(shell)));
console.log('Built Virtual Trainer '+version+' in dist/');
