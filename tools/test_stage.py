"""Chrome smoke tests for offline interaction, gesture study and time alignment."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json

root = Path(__file__).resolve().parents[1]
data = json.loads((root / 'assets/timing.json').read_text(encoding='utf8'))
chars = data['chars']
tracks = json.loads((root / 'assets/flight.json').read_text())
assert len(tracks) == len(chars) == 324
assert {row[4] for row in tracks} == set(range(28))
for *_, path in tracks:
    assert path[0][2] == 0 and path[-1][2] == 10000
    assert all(a[2] <= b[2] for a,b in zip(path,path[1:]))
    assert all(len(node)==5 for node in path)

with sync_playwright() as p:
    browser = p.chromium.launch(channel='chrome', headless=True, args=['--ignore-gpu-blocklist'])
    page = browser.new_page(viewport={'width':1280, 'height':800},offline=True)
    failures = []
    page.on('pageerror', lambda e: failures.append(str(e)))
    page.on('console', lambda m: failures.append(m.text[:320]) if m.type=='error' else None)
    page.on('request', lambda r: failures.append(r.url) if r.url.startswith('http') else None)
    page.set_default_timeout(10000)
    click = lambda id:page.locator('#'+id).click()
    wait = page.wait_for_function
    js = page.evaluate
    def seek(t):
        js("t=>{seek.value=t;seek.dispatchEvent(new Event('input'))}", t)
    for name in ('index.html','兰亭集序.html'):
        page.goto((root/name).as_uri(),wait_until='commit')
        page.locator('#play:enabled').wait_for()
        wait("loading.hidden")
        if name=='index.html':
            page.wait_for_timeout(3000)
        assert js("!!world.dataset.backend && !document.querySelector('video')")
        assert abs(js('+seek.max')-data['duration'])<.1
        assert js("document.querySelector('[data-engine=webgpu]').getAttribute('aria-pressed')==='true'")
        assert js("world.dataset.backend==='webgpu'?!!world.getContext('webgpu'):!!world.getContext('webgl2')")
        assert not failures, failures
        click('play')
        wait('stage.dataset.playback==="playing" && +seek.value>.2')
        page.keyboard.press('Space')
        wait('stage.dataset.playback!=="playing"')
        click('speed')
        for value in ('.25','.5','1','1.5'):
            page.locator('[data-rate="'+value+'"]').click()
            assert js('+rate.value')==float(value)
        page.locator('#rate').fill('0.65')
        assert js("+rate.value===.65")
        page.keyboard.press('BracketLeft')
        assert js("+rate.value===.6")
        page.keyboard.press('Escape')
        if name=='index.html':
            continue
        click('info')
        rare=set('癸稽禊湍觞弦骋骸契嗟悼殇')
        annotated=lambda sel: page.locator(sel+' ruby').evaluate_all(
            "els => els.map(r => [r.firstChild.data, r.querySelector('rt').textContent])")
        assert {c for c,_ in annotated('#rare')}==rare
        page.locator('#fullText summary').click()
        assert annotated('#textReading')==[[c['c'],c['py']] for c in chars if c['c'] in rare]
        assert js("""Array.from(textReading.children, row=>{
            const el=row.cloneNode(true); el.querySelectorAll('rt').forEach(r=>r.remove());
            return el.textContent;
        })""")==data['lines']
        click('close')
        click('original')
        assert page.locator('#annotations, #annotate').count()==0
        wait("pinyin.hidden && !pinyin.textContent && !document.querySelector('#line button[title]')")
        assert page.locator('#line .active').is_visible()
        click('back')
        wait("!pinyin.hidden && pinyin.textContent && document.querySelector('#line .active').title === pinyin.textContent")
        click('play')
        wait('stage.dataset.playback==="playing"')
        click('settings')
        assert page.locator('#fps').is_hidden()
        click('showFps')
        wait("fps.textContent.includes(' · ')")
        print('Initial renderer',js('fps.textContent'),flush=True)
        page.locator('[data-engine="webgl"]').click()
        wait("world.dataset.backend==='webgl' && fps.textContent.startsWith('WebGL 2')")
        assert js("!!world.getContext('webgl2')")
        print('WebGL',js('fps.textContent'),flush=True)
        page.reload()
        page.locator('#play:enabled').wait_for()
        assert js("world.dataset.backend==='webgl' && !fps.hidden")
        click('settings')
        page.locator('[data-engine="webgpu"]').click()
        wait("document.querySelector('[data-engine=webgpu]').getAttribute('aria-pressed')==='true' && !document.querySelector('[data-engine=webgpu]').disabled")
        click('showFps')
        assert page.locator('#fps').is_hidden()
        click('settings')
        seek(2.2)
        wait("counter.textContent==='1 / 324'")
        click('sound')
        assert js('sound.getAttribute("aria-pressed")==="true"')
        click('sound')
        click('next')
        wait("document.querySelector('#line .active').textContent==='暮'")
        page.keyboard.press('ArrowRight')
        wait("document.querySelector('#line .active').textContent==='春'")
        page.keyboard.press('ArrowRight')
        wait("document.querySelector('#line .active').textContent==='之'")
        click('study')
        wait("same.textContent.includes('1 / 20') && stage.dataset.playback!=='playing'")
        click('same')
        wait("same.textContent.includes('2 / 20') && counter.textContent==='19 / 324'")
        click('prev')
        wait("counter.textContent==='18 / 324'")
        click('next')
        click('play')
        wait("play.title==='播放'")
        page.wait_for_timeout(1100)
        still=page.locator('#world').screenshot()
        assert still==page.locator('#world').screenshot()
        page.keyboard.press('Space')
        page.wait_for_timeout(600)
        assert still!=page.locator('#world').screenshot()
        page.keyboard.press('Escape')
        wait("studyTools.hidden && stage.dataset.playback!=='playing' && counter.textContent==='19 / 324'")
        click('follow')
        click('original')
        wait("!back.hidden && stage.dataset.playback!=='playing'")
        click('back')
        wait("follow.getAttribute('aria-pressed')==='true'")
        click('fit')
        wait("zoom.textContent==='1.0×'")
        page.mouse.move(630,350)
        page.mouse.wheel(0,-360)
        wait("parseFloat(zoom.textContent)>1.5")
        for button in ['left','right']:
            page.wait_for_timeout(850)
            before=page.locator('#world').screenshot()
            page.mouse.down(button=button)
            page.mouse.move(755,425,steps=7)
            page.mouse.up(button=button)
            page.wait_for_timeout(450)
            assert before!=page.locator('#world').screenshot()
            page.mouse.move(630,350)
        click('fit')
        click('follow')
        click('speed')
        page.locator('[data-rate=".25"]').click()
        click('play')
        wait('stage.dataset.playback==="playing"')
        result=js("""async()=>{const start=performance.now(),a=+seek.value;
            let frames=0;while(performance.now()-start<1500){await new Promise(requestAnimationFrame);frames++}
            return [(+seek.value-a)*1000/(performance.now()-start),frames]}""")
        print('Slow rate, frames over 1.5s',result,flush=True)
        assert .16<result[0]<.34
        click('study')
        wait('stage.dataset.playback!=="playing"')
        click('leave')
        wait('stage.dataset.playback==="playing"')
        click('play')
        page.set_viewport_size({'width':390,'height':844})
        click('speed')
        assert js('tempo.getBoundingClientRect().left>=0 && tempo.getBoundingClientRect().right<=innerWidth')
        click('study')
        for i in [0,10,96,166,244,288,323]:
            seek(chars[i]['t']+.04)
            wait("!studyTools.hidden && document.querySelector('#line .active')!==null")
            assert js("line.getBoundingClientRect().left>=0 && line.scrollWidth<=verse.clientWidth+2")
        click('leave')
        seek(185.8)
        click('play')
        wait('stage.dataset.playback==="ended"')
        click('play')
        wait('stage.dataset.playback==="playing" && +seek.value<1')
        page.add_init_script("Object.defineProperty(navigator,'gpu',{value:undefined})")
        page.reload()
        page.locator('#play:enabled').wait_for()
        assert js("world.dataset.backend==='webgl' && engineStatus.textContent.includes('不可用')")
        assert not failures, failures
        print('PASS offline entries, zoom, orbit, speed, study, comparison, mobile and replay')
    browser.close()
