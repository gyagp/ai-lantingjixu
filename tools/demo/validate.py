"""Validate the published clip, its captions page and video seeking."""
import json
from pathlib import Path
import subprocess

import numpy as np
from playwright.sync_api import sync_playwright

folder = Path(__file__).resolve().parents[2] / 'demo'
video = folder / 'Lanting-Features.mp4'
probe = json.loads(subprocess.check_output([
    'ffprobe', '-v', 'error', '-of', 'json', '-show_streams', str(video)
]))
v, a = probe['streams']
assert (v['codec_name'], v['width'], v['height'], v['r_frame_rate']) == ('h264', 1600, 1000, '30/1')
assert (a['codec_name'], a['channels']) == ('aac', 2)
assert float(v['duration']) == float(a['duration']) == 33.5


def decode(*options):
    return subprocess.check_output(['ffmpeg', '-v', 'error', '-i', str(video), *options, '-'])


raw = decode('-vf', 'crop=1490:580:50:110,scale=112:50,format=gray', '-f', 'rawvideo')
frames = np.frombuffer(raw, dtype=np.uint8).reshape(-1, 50, 112)
assert len(frames) == 1005 and frames.std(axis=(1, 2)).min() > 3
for lo, hi in [(0, 215), (235, 460), (501, 700), (770, 912)]:
    difference = np.abs(np.diff(frames[lo:hi].astype(float), axis=0)).mean(axis=(1, 2))
    assert np.count_nonzero(difference > .05) > (hi - lo) * .6, (lo, hi)

audio = decode('-vn', '-ac', '1', '-ar', '48000', '-f', 'f32le')
signal = np.frombuffer(audio, dtype='float32')
assert np.sqrt(np.mean(signal[:33*48000].reshape(33, -1)**2, axis=1)).min() > .001
print('Verified all 1005 frames and the 33.5-second soundtrack.')

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome', headless=True)
    page = browser.new_page(viewport={'width': 1350, 'height': 810}, offline=True)
    page.goto((folder / 'index.html').as_uri())
    page.wait_for_function("document.querySelector('video').readyState >= 1")
    assert page.locator('#post').inner_text() == (folder / 'post.txt').read_text(encoding='utf8')
    assert page.locator('#post a').get_attribute('href') == 'https://gyagp.github.io/ai-lantingjixu/'
    assert page.locator('video').evaluate('v => v.duration') == 33.5
    for t in [7.25, 9.55, 11.2, 16.9, 22.8, 28.9, 32.7]:
        page.locator('video').evaluate('(v,t) => v.currentTime=t', t)
        page.wait_for_function("!document.querySelector('video').seeking")
        assert page.locator('video').evaluate('v => v.error') is None
    print('Verified demo page, post text and seeking.')
    browser.close()
