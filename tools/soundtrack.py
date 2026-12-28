"""Prepare per-character timings and an offline soundtrack for the live stage."""
from pathlib import Path
import json,re,subprocess
import numpy as np
from scipy.signal import butter,sosfilt,fftconvolve
from scipy.io import wavfile
S=24000
root=Path('work/man')
lines=Path('poem.txt').read_text(encoding='utf8').splitlines()
pinyin=Path('reading.txt').read_text(encoding='utf8').splitlines()
def han(s):return ''.join(re.findall('[一-鿿]',s))
def js(p,data):Path(p).write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')),encoding='utf8')
chunks=[np.zeros(int(2.1*S))]
chars=[]
def clock():return sum(map(len,chunks))/S
def locate(a,start,dur,count):
    # The service sometimes marks a whole word. Find the valleys between its syllables.
    w=np.ones(360)/360
    rms=np.sqrt(np.convolve(a**2,w,mode='same').clip(0))
    dt=dur/count
    result=[start]
    for j in range(1,count):
        centre=start+dt*j
        ix=np.arange(round((centre-.22*dt)*S),round((centre+.22*dt)*S),24)
        cost=rms[ix]/max(rms[ix].max(),.0001)+.8*((ix/S-centre)/(.22*dt))**2
        result.append(ix[cost.argmin()]/S)
    return result+[start+dur]
for i,(line,py) in enumerate(zip(lines,pinyin),1):
    base=root/f'{i:02d}'
    sr,a=wavfile.read(base.with_suffix('.wav'))
    assert sr==S
    a=sosfilt(butter(2,58,fs=S,btype='highpass',output='sos'),a.astype(float)/32768)
    events=json.loads(base.with_suffix('.json').read_text(encoding='utf8'))
    seq=[]
    for word,start,duration in events:
        word=han(word)
        if not word:continue
        times=locate(a,start,duration,len(word))
        seq.extend(zip(word,times,times[1:]))
    assert han(line)==''.join(x[0] for x in seq),(line,seq)
    assert len(seq)==len(py.split())
    for (c,t,u),y in zip(seq,py.split()):
        chars.append(dict(c=c,t=round(clock()+t,4),end=round(clock()+u,4),py=y,line=i-1))
    a=a[:max(round((seq[-1][2]+.08)*S),np.where(abs(a)>.003)[0][-1]+1600)]
    a[-460:]*=np.linspace(1,0,460)
    a*=np.clip(.083/np.sqrt(np.mean(a*a)),.75,1.55)
    gap={2:.46,3:.8,9:1.45,13:2.16,16:.89,19:1.17,21:.91,24:1.05,25:.85,26:2.22,29:1.07,31:1.01,32:1.2,33:1.94,35:.95,36:5.5}.get(i,.8 if line[-1] in '。；' else .51)
    chunks.extend([a,np.zeros(round(gap*S))])
assert len(chars)==324
voice=np.concatenate(chunks)
wavfile.write(root/'voice.wav',S,np.int16(np.tanh(voice*1.3)*32000))
old=[0, 4.6, 8.2873, 10.1702, 15.9413, 20.1347, 24.6981, 28.7355, 33.4364, 36.6276, 42.3118, 47.9347, 52.9, 55.5057, 61.6023, 65.7901, 70.6137, 75.8578, 79.916, 84.2668, 89.3317, 94.0119, 96.9444, 100.7382, 105.6942, 110.2745, 114.7256, 118.3729, 121.5936, 126.2668, 129.5835, 132.6861, 136.0543, 141.0678, 143.6826, 147.8476, 154.5068, 159.73, 164]
new=[0]+[next(x['t'] for x in chars if x['line']==k) for k in range(36)]+[chars[-1]['end'],clock()]
# Cue each musical phrase against the corresponding verse without stretching pitches.
from instruments import compose
bed,rng,n=compose(voice,S,old,new)
wavfile.write(root/'music.wav',S,np.int16(np.tanh(bed*.84*1.34)*32000))
for name,bitrate in [('voice','80k'),('music','128k')]:
    subprocess.run(['ffmpeg','-v','error','-y','-i',str(root/f'{name}.wav'),'-c:a','libmp3lame',
                    '-b:a',bitrate,f'assets/{name}.mp3'],check=True)
# Cut at the quietest small window around each syllable onset. Only remove
# genuine silence on the far side of the syllable, leaving its release intact.
power=np.convolve(voice**2,np.ones(168)/168,mode='same')
starts=[]
for i,c in enumerate(chars):
    centre=round(c['t']*S)
    ix=np.arange(centre-1800,centre+1008,6)
    valley=np.sqrt(power[ix])+.004*((ix-centre)/1500)**2
    starts.append(int(ix[valley.argmin()]))
clips=[]
for i,start in enumerate(starts):
    stop=starts[i+1] if i+1<len(starts) else n
    active=np.flatnonzero(power[start:stop]>.0008**2)
    assert len(active)>0
    end=min(stop,start+int(active[-1])+624)
    clips.append([start,end])
js('assets/clips.json',clips)
import sys
subprocess.run([sys.executable,'tools/vowels.py'],check=True)
track=bed*.84+voice[:,None]
for ch in range(2):
    ir=rng.normal(size=S)*np.exp(-np.arange(S)/S*6)
    ir/=np.linalg.norm(ir)
    track[:,ch]+=.063*fftconvolve(voice,ir)[:n]
wavfile.write(root/'full.wav',S,np.int16(np.tanh(track*1.34)*32000))
subprocess.run(['ffmpeg','-v','error','-y','-i',str(root/'full.wav'),'-c:a','libmp3lame','-b:a','160k','assets/recital.mp3'],check=True)
print('seconds',clock(),min(c['end']-c['t'] for c in chars))
js('assets/timing.json',dict(lines=lines,chars=chars,duration=clock()))
