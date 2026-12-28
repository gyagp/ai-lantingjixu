"""Capture the WebGPU demo at 30 fps. Write only to the ignored work directory."""
import argparse
import base64
from pathlib import Path
import subprocess

from playwright.sync_api import sync_playwright

here = Path(__file__).resolve().parent
root = here.parents[1]
work = root / 'work' / 'demo'
samples = {9, 82, 193, 216, 250, 285, 312, 369, 419, 476, 484, 533, 603, 685,
           723, 763, 806, 859, 897, 963}


def encode():
    filters = (
        '[0:v]scale=in_range=full:out_range=limited:out_color_matrix=bt709,format=yuv420p[v];'
        '[1:a]aresample=48000,atrim=0:8.32[a1];'
        '[2:a]aresample=48000,atrim=7.96:33.5,asetpts=PTS-STARTPTS,volume=1.1[a2];'
        '[a1][a2]acrossfade=d=0.36:c1=tri:c2=tri,afade=t=out:st=31:d=2.5,'
        'alimiter=limit=0.94:level=0:latency=1[a]'
    )
    return subprocess.Popen([
        'ffmpeg', '-v', 'error', '-y', '-f', 'image2pipe', '-framerate', '30',
        '-vcodec', 'mjpeg', '-i', '-', '-i', here / 'opening.mp3',
        '-i', root / 'assets/music.mp3', '-filter_complex', filters,
        '-map', '[v]', '-map', '[a]', '-c:v', 'libx264', '-preset', 'fast',
        '-threads', '6', '-crf', '17', '-maxrate', '11M', '-bufsize', '20M',
        '-profile:v', 'high', '-level:v', '4.1', '-g', '60', '-colorspace', 'bt709',
        '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart',
        '-c:a', 'aac', '-ar', '48000', '-b:a', '192k', work / 'Lanting-Features.mp4'
    ], stdin=subprocess.PIPE)


def record(page, quick):
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto('https://gyagp.github.io/ai-lantingjixu/', wait_until='domcontentloaded')
    page.wait_for_function('!play.disabled && loading.hidden', timeout=60000)
    assert page.evaluate("world.dataset.backend==='webgpu' && !!world.getContext('webgpu')")
    page.add_style_tag(path=here / 'show.css')
    page.add_script_tag(path=here / 'show.js')
    page.evaluate('prepareDemo()')
    page.wait_for_function("typeof window.tick === 'function'", polling=50)
    session = page.context.new_cdp_session(page)
    proc = None if quick else encode()
    try:
        for n in range(1005):
            x, y = page.evaluate('n => runFrame(n)', n)
            if n == 789:
                page.mouse.move(x, y)
                page.mouse.down(button='right')
            if 790 <= n <= 909:
                page.mouse.move(x, y)
            if n == 909:
                page.mouse.up(button='right')
            page.evaluate('n => { tick(frameClock + n * 1000 / 30) }', n)
            if quick and n not in samples:
                continue
            frame = session.send('Page.captureScreenshot', {
                'format': 'jpeg', 'quality': 96, 'optimizeForSpeed': True
            })
            jpeg = base64.b64decode(frame['data'])
            if proc:
                proc.stdin.write(jpeg)
            if n in samples:
                (work / f'demo-{n}.jpg').write_bytes(jpeg)
                print(n, page.evaluate('[zoom.textContent, speedText.textContent]'), flush=True)
    finally:
        if proc:
            proc.stdin.close()
            if proc.wait():
                raise RuntimeError('FFmpeg could not encode the demo')
    assert not errors, errors


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--quick', action='store_true', help='sample frames without encoding video')
    args = parser.parse_args()
    work.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch(channel='chrome', headless=True, args=['--ignore-gpu-blocklist'])
        record(browser.new_page(viewport={'width': 1600, 'height': 1000}), args.quick)
        browser.close()
