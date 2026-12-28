"""Check that ink beneath the brush is never deferred to a later crossing."""
from pathlib import Path
import json
import numpy as np
from PIL import Image
root=Path(__file__).resolve().parents[1]
tracks=json.loads((root/'assets/flight.json').read_text())
a=np.asarray(Image.open(root/'assets/reveal.png')).astype(int)
stamp=a[:,:,0]*256+a[:,:,1]
samples=0
delayed=[]
for j,(_,_,_,_,_,p) in enumerate(tracks):
    for (x,y,t,*_),(X,Y,T,up,_) in zip(p,p[1:]):
        if up:continue
        k=int(np.ceil(np.hypot(x-X,y-Y)))+1
        x1,y1,t1=np.linspace((x,y,t),(X,Y,T),k).T
        x1=x1.round().astype(int)
        y1=y1.round().astype(int)
        code=stamp[y1,x1]-j*192-1
        visible=(code>=0)&(code<189)&(a[y1,x1,2]>245)
        samples+=int(visible.sum())
        late=(code-t1/1e4*188)[visible]
        if len(late) and late.max()>4:delayed.append((j,round(float(late.max()),1)))
print(samples,'samples checked',len(delayed),'delayed sections',delayed[:20])
assert not delayed

# The two occurrences of 暢 have different cursive forms. Verify the rendered
# ink times themselves, including pixels away from the sampled centre lines.
for i in (80, 94):
    x,y,r,b,_,_=tracks[i]
    times=stamp[y:b,x:r]-i*192-1
    yy,xx=np.indices(times.shape)
    right=(xx>.59*(r-x))&(times>=0)&(times<189)&(a[y:b,x:r,2]>245)
    top=times[right&(yy<.34*(b-y))]
    bottom=times[right&(yy>.68*(b-y))]
    assert len(top) and len(bottom) and top.max()+5<bottom.min(), (i,top.max(),bottom.min())
    print('畅',i+1,'upper ink complete',top.max(),'lower ink begins',bottom.min())
