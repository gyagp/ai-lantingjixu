"""Find pitch-synchronous joins inside voiced nuclei in the dry 24 kHz recital."""
import json
from pathlib import Path
import numpy as np
from scipy.io import wavfile
from scipy.signal import find_peaks

root = Path(__file__).resolve().parents[1]
assets = root/'assets'
sr, audio = wavfile.read(root/'work/man/voice.wav')
assert sr == 24000
audio = audio.astype(float)/32768
clips = json.loads((assets/'clips.json').read_text())
# Compare a 16 ms window with the preceding cycle. Require agreement in
# amplitude as well as waveform, skipping sibilants, breath and unvoiced tails.
width = 384
low, high = 80, 370
def analyse(x):
    total = np.r_[0, np.cumsum(x*x)]
    choices = []
    rms = np.sqrt(np.mean(x*x))
    for t in range(1200,len(x)-width-600,96):
        y=x[t:t+width]
        energy=y@y
        if energy < width*max(.008,.24*rms)**2:continue
        corr=np.correlate(x[t-high:t-low+width],y,mode='valid')[::-1]
        index=t-np.arange(low,high+1)
        similarity=2*corr/(energy+total[index+width]-total[index])
        peaks=find_peaks(similarity,height=.86)[0]
        if not len(peaks):continue
        k=next(j for j in peaks if similarity[j]>=max(similarity[peaks])-.048)
        quality=similarity[k]-.075*abs(t/len(x)-.57)
        choices.append((quality,t,int(low+k)))
    # Space joins throughout the voiced region instead of holding one pitch.
    selected=[]
    for _,t,lag in sorted(choices,reverse=True):
        if all(abs(t-u)>=max(width,lag+160,period+160) for u,period in selected):
            selected.append([t,lag])
    return selected
points=[analyse(audio[a:b]) for a,b in clips]
(assets/'vowels.json').write_text(json.dumps(points,separators=(',',':')))
print(len(points),'syllables, joins per syllable:',np.percentile(list(map(len,points)),[0,25,50,75,100]))
print('no clean join', [i for i,v in enumerate(points) if not v])
