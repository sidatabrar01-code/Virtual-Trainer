"""Run against npm start. Uses a simulated webcam and a fresh browser profile."""
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(args=['--enable-unsafe-swiftshader','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
 ctx=b.new_context(viewport={'width':390,'height':844})
 t=ctx.new_page()
 errors=[]
 t.on('pageerror',lambda e:errors.append(str(e)))
 t.goto('http://127.0.0.1:4173/')
 t.wait_for_function('!!navigator.serviceWorker.controller',timeout=45000)
 assert t.evaluate("document.querySelector('#access').value")=='local'
 assert t.evaluate("caches.match('/index.html').then(r=>!!r)")
 assert t.evaluate("caches.match('/__/firebase/init.json').then(r=>!r)")
 ctx.set_offline(True)
 t.reload()
 t.fill('#user','offlineTest')
 t.fill('#pass','OfflineFixture123')
 t.click('[value=register]')
 t.wait_for_selector('#hero')
 t.evaluate('show(1)')
 t.click('#launchSet')
 t.wait_for_function('!!model && lastFrame>0',timeout=45000)
 assert t.evaluate('waiting&&!run')
 assert not errors,errors
 print('Offline reload, local registration, pose model and hands-free wait passed.')
