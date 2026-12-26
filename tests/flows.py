from playwright.sync_api import sync_playwright
import requests
url='http://127.0.0.1:5000/'
root='http://127.0.0.1:8080/v1/projects/demo-trainer/databases/(default)/documents/'
auth='http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-key'
password='DemoPass890'
with sync_playwright() as p:
 b=p.chromium.launch(args=['--enable-unsafe-swiftshader','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
 t=b.new_page(viewport={'width':1380,'height':900});t.set_default_timeout(18000)
 t.on('pageerror',lambda e:print('JS',e,flush=True))
 t.on('console',lambda m:print(m.text[:240],flush=True) if m.type=='error' else None)
 t.on('dialog',lambda dialog:dialog.accept())
 def login(mail,mode='cloud',new=False,deny=False):
  t.goto(url);t.select_option('#access',mode);t.fill('#user',mail);t.fill('#pass',password);t.click('[value=register]' if new else '[value=login]')
  t.wait_for_function("!$('shell').hidden||!$('consoleView').hidden||($('loginError').textContent.length>0&&$('loginError').textContent!=='Connecting…')")
  status=t.evaluate("[$('loginError').textContent,!$('shell').hidden,!$('consoleView').hidden]")
  print(mail,mode,status,flush=True)
  assert bool(status[0])==deny and (deny or status[2 if mode=='admin' else 1]),status
 def token(mail):return requests.post(auth,json={'email':mail,'password':password,'returnSecureToken':True}).json()
 owner='owner@example.com';member='member@example.com'
 login(owner,new=True)
 aid=token(owner)['localId']
 assert requests.patch(root+'admins/'+aid,headers={'Authorization':'Bearer owner'},json={'fields':{'label':{'stringValue':'Owner'}}}).ok
 login(member,new=True)
 cred=token(member);mid=cred['localId'];headers={'Authorization':'Bearer '+cred['idToken']}
 def blocked(r):
  assert r.status_code==403,(r.status_code,r.text[:150])
 blocked(requests.patch(root+'admins/'+mid,headers=headers,json={'fields':{'label':{'stringValue':'Admin'}}}))
 blocked(requests.get(root+'profiles/'+aid,headers=headers))
 blocked(requests.get(root+'members',headers=headers))
 blocked(requests.get(root+'sets',headers=headers))
 print('Rules checks passed',flush=True)
 t.evaluate('show(5)');t.locator('#tiles button').filter(has_text='Log set').first.click();t.fill('#manualReps','12');t.click('#saveManual');t.wait_for_selector('#manual',state='hidden')
 t.evaluate('show(0)');t.click('#sendFeedback');t.fill('#feedbackText','Can we add more warm-up options?');t.click('#feedbackForm button:first-of-type');t.wait_for_selector('#feedbackBox',state='hidden')
 login(member,'admin',deny=True)
 login(owner,'admin')
 t.fill('#moveName','Test step');t.fill('#moveTip','Practice the step.');t.click('#saveMove');t.wait_for_selector('#moveList .entry')
 t.fill('#newsText','Welcome to the class');t.click('#postNews button:first-of-type');t.wait_for_timeout(900)
 print(t.locator('#totals').inner_text(),flush=True)
 with t.expect_download() as file:t.click('#exportAdmin')
 assert 'Wall push-up' in file.value.path().read_text()
 t.click('#messages button');t.wait_for_selector('#messages button:text("Reopen")')
 t.click('#moveList button:text("Edit")');t.fill('#moveTip','Updated instructions');t.click('#saveMove');t.wait_for_selector('#moveList p:text("Updated instructions")')
 t.locator('#people button:visible').first.click();t.wait_for_selector('#people button:visible:text("Restore")')
 blocked(requests.get(root+'profiles/'+mid,headers=headers))
 login(member,deny=True)
 login(owner,'admin');t.locator('#people button:visible').first.click();t.wait_for_selector('#people button:visible:text("Suspend")')
 login(member);assert t.evaluate("profile.history[0][1]") ==12
 assert 'Welcome to the class' in t.inner_text('#bulletin')
 t.evaluate('show(5)');assert 'Test step' in t.inner_text('#coachExtras')
 t.locator('#coachExtras button').first.click();t.fill('#manualReps','8');t.click('#saveManual');t.wait_for_selector('#manual',state='hidden')
 t.evaluate("api('goals',{reps:43,sets:5})")
 login(member);assert t.evaluate('profile.goals')==[43,5]
 assert t.evaluate("profile.history[0][0]")=='Test step'
 login('localdemo','local',True)
 print('End-to-end flow passed')
