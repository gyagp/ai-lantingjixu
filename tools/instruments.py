import numpy as np
from scipy.signal import butter,sosfilt,fftconvolve

def compose(voice,S,old,new):
    rng=np.random.default_rng(353)
    n=len(voice)
    voice=voice.astype('float32')/32768
    music=np.zeros((n,2),np.float32)
    def wave(t):return np.sin(2*np.pi*t)
    def freq(note):return 440*2**((note-69)/12)
    def band(a,lo,hi):
        return sosfilt(butter(2,[lo,hi],btype='bandpass',fs=S,output='sos'),a)
    def add(start,signal,pan):
        start=np.interp(start,old,new)
        k=int(start*S)
        m=min(len(signal),n-k)
        if m<=0:return
        music[k:k+m]+=signal[:m,None]*np.sqrt([1-pan,pan])
    def qin(start,note,amp=.12,pan=.35,bend=0):
        f=freq(note)
        t=np.arange(5*S)/S
        # Briefly sharp attack, sliding pitch, inharmonic high partials and bridge noise.
        phase=f*(t-.00028*np.exp(-t*32)+.00018*wave(4.65*t)*np.minimum(t,.7)+bend*.028*np.logaddexp(0,(t-.58)*16)/16)
        a=np.zeros_like(t)
        for j,g in enumerate([1,.46,.25,.15,.035,.10,.06,.035,.02,.01],1):
            a+=g*np.exp(-t*(.72+.28*j+.00055*f))*wave(j*phase*(1+.000051*j*j)+rng.random()*.12)
        a+=band(rng.normal(size=len(t)),400,5700)*np.exp(-t*47)*.16
        add(start,a*(1-np.exp(-t*450))*amp,pan+rng.uniform(-.1,.1))
    def bow(start,pitch,duration,level,pan):
        t=np.arange(int(duration*S))/S
        a=0
        for delta in [-.003,.001,.0034]:
            v=freq(pitch)*(t*(1+delta)+.000095*wave(t*4.8+wave(.45*t)))
            a+=sum(wave(v*j+rng.random())/j**1.6 for j in range(1,7))
        add(start,a*.37*level*np.sin(np.pi*t/duration)**1.4,pan)
    def flute(start,pitch,duration,level=.046):
        t=np.arange(int(duration*S))/S
        v=freq(pitch)*(t+.00021*wave(t*4.72)*np.minimum(t,1)+.0035*np.exp(-t*11))
        a=wave(v)+.26*wave(v*2)+.1*wave(v*3)+.075*band(rng.normal(size=len(t)),1400,5100)
        add(start,a*level*np.sin(np.pi*t/duration)**.9,.68)
    # Echoes of D-E-A-F# return after the lament in B minor.
    phrases=[
    (.55,50,[62,64,69,66,64]),(7.9,43,[59,62,64,69]),(15.55,50,[57,62,66,69,74]),
    (20.1,47,[71,69,66]),(24.55,40,[52,59,64,66,69,71]),(28.55,43,[55,62,64,69,66]),
    (33.18,45,[57,64,69,71,76,74]),(41.61,50,[62,66,69,74,76,78]),(47.65,43,[79,76,74,71,69]),
    (52.6,45,[57,62,64,69,74,76,81]),(57.8,50,[78,76,74]),(61.1,47,[59,62,66,64]),
    (65.65,42,[54,61,66]),(70.25,43,[55,62,67,69,74,76]),(75.55,45,[76,74,69,64]),
    (79.6,50,[62,64,69,66,64]),(85.5,47,[59,66,62]),(89.05,40,[52,59,64,62]),(96.4,47,[71,66,62]),
    (100.6,43,[55,62,66,64]),(105.45,42,[54,61,66,69]),(109.95,47,[47,54,59,62,66]),
    (117.6,40,[52,59,62,64]),(121.36,43,[55,62,69,66]),(129.15,47,[59,62,66,71,69]),
    (135.55,42,[66,64,61]),(142.87,43,[55,62,64,69]),(147.54,45,[57,64,69,74,76]),
    (154.15,50,[62,64,69,66,64]),(159.54,38,[50,57,62,74])]
    for k,(s,root,notes) in enumerate(phrases):
        d=(phrases[k+1][0]-s if k+1<len(phrases) else 4)
        factor=.81 if 61<s<142 else 1
        qin(s,root,.118*factor,.42)
        bow(s,root,d+1.4,.048*factor,.33)
        bow(s+.22,root+7,d+1,.034*factor,.72)
        if k in [2,7,9,13,21,26,28]:bow(s+.46,root+12,d+.72,.033,.22)
        for j,note in enumerate(notes):
            offset=[.07,.19,.32,.51,.64,.74,.86][j]*d
            if k==29:offset=.085*j
            qin(s+offset+rng.uniform(-.035,.035),note,(.106-.009*j)*factor,.29 if j%2==0 else .59,-1 if j==len(notes)-1 and k%3==1 else 0)
    for p in [(2,74,2.1),(9.48,69,2.3),(11.38,71,1.55),(12.67,66,3.1),(21,71,1.5),(22.3,69,2.2),(36,76,1.4),(37.23,74,2.1),(39,69,2.6),(44,74,1.6),(45.35,76,2.4),(48.1,79,2.4),(50.1,76,2.6),(55.7,81,1.4),(56.91,78,1.9),(58.52,76,1.1),(59.42,74,2.45),(72,69,1.45),(73.2,71,2.36),(80.65,74,2.5),(83,69,2.6),(91,64,2.1),(92.7,62,3.5),(98,59,2.45),(108.1,66,2.32),(110.2,71,2.16),(112.0,69,1.5),(113.3,66,2.8),(124.7,64,1.8),(126.3,62,2.6),(137.3,61,2.9),(145,69,1.65),(146.42,71,2.08),(149.3,76,1.66),(150.7,74,2.93),(155.3,69,1.85),(156.91,66,1.48),(158.22,62,3.5)]:flute(*p)
    for ch in range(2):
        t=np.arange(S*3)/S
        ir=band(rng.normal(size=len(t)),130,3900)*np.exp(-t*2.2)*(1-np.exp(-t*18))
        ir/=np.linalg.norm(ir)
        a=music[:,ch]
        a+=.54*fftconvolve(a,ir)[:n]
        rustle=band(rng.normal(size=n),190,1650)
        a+=.009*rustle
        music[:,ch]=a
    t=np.arange(n)/S
    fade=np.clip(t/.65,0,1)*np.clip((len(voice)/S-t)/3.2,0,1)
    bed=music*fade[:,None]
    bed*=.024/np.mean(bed**2)**.5
    bed*=np.interp(np.interp(t,new,old),[0,3.5,4.55,113,116,117.4,118,139,141,142.5,144,159,160,164],[1.65,1.6,1,1,.68,.55,1,1,.55,.55,1,1,1.55,1.55])[:,None]
    return bed,rng,n
