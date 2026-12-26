// Only the published app files are eligible for offline caching.
// Authentication, database calls, private records and API responses bypass this worker.
const prefix='vt-static-';
const cacheName=prefix+'__BUILD__';
const shell=__FILES__;
self.addEventListener('install', event=>{
 event.waitUntil((async()=>{
  const cache=await caches.open(cacheName);
  await cache.addAll(shell.map(path=>new Request(new URL(path,self.location.origin),{cache:'reload'})));
  await self.skipWaiting();
 })());
});
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  await self.clients.claim();
  const keys=await caches.keys();
  await Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==cacheName).map(k=>caches.delete(k)));
 })());
});
self.addEventListener('fetch',event=>{
 const req=event.request,url=new URL(req.url);
 if(req.method!=='GET'||url.origin!==self.location.origin)return;
 if(req.mode==='navigate'&&['/','/index.html'].includes(url.pathname)){
  event.respondWith((async()=>{
   try{
    const response=await fetch(req,{cache:'no-cache'});
    if(response.status<500)return response;
   }catch{}
   return (await caches.open(cacheName)).match('/index.html').then(r=>r||Response.error());
  })());return;
 }
 if(url.search||!shell.includes(url.pathname)||url.pathname==='/index.html')return;
 event.respondWith((async()=>{
  const cache=await caches.open(cacheName);
  return await cache.match(req)||fetch(req);
 })());
});
