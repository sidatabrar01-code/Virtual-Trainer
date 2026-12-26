import {readFileSync as read,existsSync,readdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {Script,runInNewContext} from 'node:vm';
const file=name=>read('dist/'+name,'utf8');
const html=file('index.html'), worker=file('sw.js'), manifest=JSON.parse(file('manifest.webmanifest'));
assert(html.includes('id="access"') && html.includes('value="admin"'));
for(const [,path] of html.matchAll(/(?:src|href)="\/?([\w.-]+\.(?:js|css|png|webmanifest))"/g)){
 assert(existsSync('dist/'+path),path);
 assert(worker.includes('/'+path),path);
}
for(const key of ["cloud","app","workouts","pose","install"])assert(new RegExp(key+"[.][a-f0-9]{16}[.]js").test(html),key);
for(const name of readdirSync('dist').filter(n=>n.endsWith('.js')))new Script(file(name),{filename:name});
assert.equal(manifest.display,'standalone');
for(const size of [192,512]){
 const icon=manifest.icons.find(i=>i.sizes===size+'x'+size);
 const buf=read('dist'+icon.src);
 assert.equal(buf.readUInt32BE(16),size);assert.equal(buf.readUInt32BE(20),size);
}
const app=read('public/app.js','utf8');
const Cycle=runInNewContext(app.slice(app.indexOf('class Cycle {'),app.indexOf('let cycle = new Cycle()'))+';Cycle');
function count(positions){
 let total=0,ms=0,c=new Cycle();
 for(const angle of positions)for(let i=0;i<10;i++)if(c.sample(angle,150,60,ms+=60))total++;
 return total;
}
assert.equal(count([170,40,170,40,170]),2);
assert.equal(count([170,100,170]),0);
assert.equal(count([170,40,40,40]),0);
console.log('Asset references, JS syntax, PWA icons, login modes and rep checks passed.');
