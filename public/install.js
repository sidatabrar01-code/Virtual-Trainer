(()=>{
 const buttons=document.querySelectorAll('.installApp');
 const toggle=visible=>buttons.forEach(b=>b.hidden=!visible);
 const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone;
 let install;
 window.addEventListener('beforeinstallprompt',e=>{
   e.preventDefault();install=e;toggle(!standalone());
 });
 window.addEventListener('appinstalled',()=>{install=null;toggle(false)});
 buttons.forEach(b=>b.onclick=async()=>{
  if(!install)return;
  const choice=install;install=null;toggle(false);
  await choice.prompt();await choice.userChoice;
 });
 const updateNetwork=()=>document.getElementById('offlineHint').hidden=navigator.onLine;
 window.addEventListener('online',updateNetwork);
 window.addEventListener('offline',updateNetwork);
 updateNetwork();
 if('serviceWorker' in navigator&&location.protocol!=='file:'){
  navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'}).then(reg=>{
   document.addEventListener('visibilitychange',()=>{
    if(!document.hidden&&navigator.onLine)reg.update().catch(()=>{});
   });
  }).catch(()=>{if(navigator.onLine)note('Offline setup unavailable. You can still use the website.')});
 }
})();
