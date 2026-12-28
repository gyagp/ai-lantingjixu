from playwright.sync_api import sync_playwright
from pathlib import Path
import sys
with sync_playwright() as p:
 b=p.chromium.launch(channel='chrome',headless=True,args=['--enable-webgl','--ignore-gpu-blocklist'])
 page=b.new_page(viewport={'width':1440,'height':900})
 page.on('pageerror',lambda e:print('ERROR',str(e)[:420]))
 page.on('console',lambda m:print(m.type,m.text[:520]) if m.type in ('warning','error') else None)
 page.goto(Path('兰亭集序.html').resolve().as_uri())
 page.locator('#play:enabled').wait_for()
 page.wait_for_timeout(1100)
 def shot(n):page.screenshot(path='work/scroll/'+str(n)+'.jpg',quality=94)
 print(page.evaluate('[world.dataset.backend,loading.hidden,document.querySelector("#line").textContent]'))
 shot('home')
 for a in sys.argv[1:]:
    if a=='mobile':page.set_viewport_size(dict(width=390,height=844))
    elif a=='detail':
       for _ in range(3):page.locator('#in').click()
    elif a=='wide':page.set_viewport_size(dict(width=1920,height=1080))
    elif a.isalpha():page.locator('#'+a).click(timeout=3000)
    else:page.evaluate('t=>{seek.value=t;seek.dispatchEvent(new Event("input"))}',float(a))
    page.wait_for_timeout(750)
    shot(a)
 b.close()
