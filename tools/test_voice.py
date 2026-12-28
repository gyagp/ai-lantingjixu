"""Verify the difference between syllable lengths and cue spacing during slow play."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
clips=json.loads((root/'assets/clips.json').read_text())
with sync_playwright() as p:
    browser=p.chromium.launch(channel='chrome',headless=True)
    page=browser.new_page(offline=True)
    page.add_init_script("""window.attacks=[];
        const start=AudioBufferSourceNode.prototype.start;
        AudioBufferSourceNode.prototype.start=function(when,offset,duration){
          if(this.buffer.numberOfChannels===1) attacks.push([when,offset,duration,this.playbackRate.value]);
          return start.apply(this,arguments);
        };
    """)
    page.goto((root/'兰亭集序.html').as_uri())
    page.locator('#play:enabled').wait_for()
    page.locator('#speed').click()
    page.locator('[data-rate=".5"]').click()
    page.locator('#play').click()
    page.wait_for_function('attacks.length>=4')
    attacks=page.evaluate('attacks')
    for i,(when,offset,duration,rate) in enumerate(attacks):
        start,end=clips[i]
        assert rate==1 and offset==0
        assert .004<duration-(end-start)/24000<.115
        assert abs((when-attacks[0][0])*24000-(start-clips[0][0])*2)<1
    print('At half speed, the first four attacks have doubled spacing with modest vowel extensions at 1x pitch.')
    page.locator('#speed').click()
    page.locator('[data-rate="1.5"]').click()
    first=page.evaluate('+seek.value')
    page.wait_for_timeout(1500)
    assert page.evaluate('+seek.value')>first+1
    assert page.evaluate('attacks.every(a=>a[3]===1)')
    print('Changing tempo during playback keeps 1x speech.')
    browser.close()
