import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname} from 'node:path';
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json'};
http.createServer(async(req,res)=>{
 const path=req.url.split('?')[0],file=path==='/'?'index.html':path.slice(1);
 if(!/^[a-zA-Z0-9.-]+$/.test(file)||!types[extname(file)])return res.writeHead(404).end();
 try{
  const bytes=await readFile('dist/'+file);
  res.writeHead(200,{'Content-Type':types[extname(file)],'Cache-Control':'no-cache, must-revalidate'});res.end(bytes);
 }catch{res.writeHead(404).end()}
}).listen(4173,'127.0.0.1',()=>console.log('Local preview: http://127.0.0.1:4173/'));
