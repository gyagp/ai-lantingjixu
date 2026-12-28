"""Watch the complete offline performance and verify every caption and the final scroll."""
from pathlib import Path
import json
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
data = json.loads((root/'assets/timing.json').read_text(encoding='utf8'))
with sync_playwright() as p:
    browser = p.chromium.launch(channel='chrome', headless=True, args=['--ignore-gpu-blocklist'])
    page = browser.new_page(viewport={'width': 1040, 'height': 675}, offline=True)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.add_init_script('''window.notes=[];const orig=AudioBufferSourceNode.prototype.start;
        AudioBufferSourceNode.prototype.start=function(...args){
            if(this.buffer.numberOfChannels===1) notes.push([...args,this.playbackRate.value]);
            return orig.apply(this,args)
        };''')
    page.goto((root/'兰亭集序.html').as_uri())
    page.wait_for_function('!play.disabled')
    page.evaluate("""() => {
      window.seen=new Map();
      new MutationObserver(()=>{
         const i=parseInt(counter.textContent);
         if(i&&!seen.has(i))seen.set(i,[document.querySelector('#line .active')?.textContent,pinyin.textContent,+seek.value]);
      }).observe(counter,{childList:true});
    }""")
    page.locator('#speed').click()
    page.locator('[data-rate="1.5"]').click()
    page.locator('#play').click()
    page.wait_for_function("stage.dataset.playback==='ended'", timeout=205000)
    page.wait_for_timeout(1300)
    notes=page.evaluate('notes')
    clips=json.loads((root/'assets/clips.json').read_text())
    assert len(notes)==len(clips)==324
    for i,(at,start,duration,rate) in enumerate(notes):
        a,b=clips[i]
        assert rate==1 and abs(start*24000-a)<1 and abs(duration*24000-(b-a))<1
        if i: assert notes[i-1][0]+notes[i-1][2]<=at+.0001
    print('324 syllables at original duration, no overlapping speech')
    result = page.evaluate('Array.from(seen.entries())')
    expected = [[c['c'], c['py']] for c in data['chars']]
    print(len(result), 'characters. Missing', sorted(set(range(1,325)).difference(x[0] for x in result)), 'errors', errors)
    assert [item[1][:2] for item in result] == expected
    assert page.locator('#fit').get_attribute('aria-pressed') == 'true'
    rect = page.locator('#world').bounding_box()
    # Compare the paper itself. The translucent page background outside the
    # mount can be dithered differently by the browser compositor.
    scale=min(rect['width']/5190,rect['height']/1900)
    w,h=int(4513*scale),int(1480*scale)
    rect=dict(x=rect['x']+(rect['width']-w)/2,y=rect['y']+(rect['height']-h)/2,width=w,height=h)
    page.add_style_tag(content='#back,#guide {opacity:0!important}')
    final = page.screenshot(clip=rect)
    page.locator('#original').click()
    assert page.locator('#pinyin').is_hidden()
    page.wait_for_timeout(350)
    original=page.screenshot(clip=rect)
    if final!=original:
        from io import BytesIO
        from PIL import Image,ImageChops
        diff=ImageChops.difference(Image.open(BytesIO(final)),Image.open(BytesIO(original)))
        assert max(x for _,x in diff.getextrema())<=1, ('Final ink differs from scan',diff.getbbox())
    assert not errors, errors
    print('All 324 characters and readings matched. Final image matches original mode.')
    browser.close()
