"""Register the 28 columns on the Shenlong scan and trace paths inside the photographed ink.
The RG channels of reveal.png encode the closest passage of the brush in units of
1/192 glyph. Blue holds the foreground matte. Black outside the matte is unchanged.
"""
from pathlib import Path
import cv2 as cv
import numpy as np
from scipy.spatial import cKDTree
import json,math
root=Path(__file__).resolve().parents[1]
dest=root/'assets'
a=cv.imread(str(dest/'shenlong.jpg'))
h,w=a.shape[:2]
meta=json.loads((dest/'timing.json').read_text(encoding='utf8'))
v=cv.addWeighted(a[:,:,2],.87,a[:,:,1],.13,0)
bg=cv.GaussianBlur(cv.morphologyEx(v,cv.MORPH_CLOSE,cv.getStructuringElement(cv.MORPH_ELLIPSE,(33,33))),(51,51),10)
dark=(v<np.minimum(116,bg*.59)) & (a[:,:,2].astype(int)-a[:,:,1]<43)
dark[690:925,480:570]|=v[690:925,480:570]<118
dark[:,4070:]=0;dark[:,:24]=0
dark[:14,:]=0;dark[1444:,:]=0
dark[1130:,:180]=0
# The large cancellation below 昔 is a separate editorial mark.
dark[694:945,462:580]=0
# Retain the annotation by the fourth column, including its reduced scale.
bounds=[];right=4060;listing=''
for j,line in enumerate((root/'tools/columns.txt').read_text(encoding='utf8').splitlines()):
    text,left,*ys=line.split();left=int(left)
    assert len(text)==len(ys)
    for c,top,bot in zip(text,[14]+list(map(int,ys)),map(int,ys)):
        bounds.append((left,top,right,bot,j))
    right=left;listing+=text
assert listing==''.join(c['c'] for c in meta['chars'])
owner=np.zeros((h,w),np.uint16)
for i,(x,y,r,b,j) in enumerate(bounds):owner[y:b,x:r]=i+1
owner[14:278,3414:3562]=39
owner[14:165,3414:3531]=36
owner[100:235,3531:3614]=37
owner[235:279,3531:3614]=38
owner[87:166,3540:3558]=36
owner[105:160,3531:3558]=36
owner[160:228,3529:3545]=39
owner[180:237,3414:3480]=39
owner[1085:1133,2232:2330]=141
owner[1133:1167,2232:2330]=142
# Dark later collector marks are left on the base unless they overlap the text.
dark&=(owner>0)
n,lab,stats,centres=cv.connectedComponentsWithStats(dark.astype('uint8'))
good=(stats[:,4]>=10)&(stats[:,2]>=2)&(stats[:,3]>=2)
good[0]=False
mask=good[lab].astype('uint8')
mask=cv.morphologyEx(mask,cv.MORPH_CLOSE,np.ones((3,3),np.uint8))
# Remove a scan crease in the first columns from the movement data.
mask[:1060,3660:3665]&=(v[:1060,3660:3665]<87).astype('uint8')
mask[mask>0]=1
mask[owner==0]=0
marks=cv.dilate(mask,cv.getStructuringElement(cv.MORPH_ELLIPSE,(7,7)))
alpha=cv.GaussianBlur(marks.astype('float32'),(7,7),1.0)
# Inpaint a temporary blank sheet. Grain is sampled from paper, not the black strokes.
paper=cv.inpaint(a,cv.dilate(marks,np.ones((3,3),np.uint8)),5,cv.INPAINT_TELEA)
rng=np.random.default_rng(353)
grain=(rng.normal(0,6,(h,w)).astype('float32')+cv.GaussianBlur(rng.normal(0,7,(h,w)).astype('float32'),(3,3),.8))*alpha
paper=np.clip(paper.astype('float32')+grain[:,:,None],0,255).astype('uint8')
cv.imwrite(str(dest/'paper.webp'),paper,[cv.IMWRITE_WEBP_QUALITY,92])
from ink_order import fit
hand=json.loads((root/'tools/hand.json').read_text(encoding='utf8'))
# First character is traced by hand for the opening demonstration of the eight principles.
manual={0:[[[3981,44],[3987,47],[3994,58]],[[3972,79],[3988,75],[3986,102],[3986,145],[3977,136]],[[3948,104],[3957,106],[3980,90],[3972,108],[3953,132]],[[4021,82],[4007,91],[3988,101]],[[3988,101],[4001,119],[4018,131],[4043,136]]]}
zhi=json.loads((root/'tools/zhi.json').read_text(encoding='utf8'))
assert set(map(int,zhi))=={i for i,c in enumerate(listing) if c=='之'}
# Corrections are keyed by the impression, not the Unicode character.
# Numbers refer to whole joined runs, never to fragments of a turn.
sequence=json.loads((root/'tools/sequence.json').read_text())
radius=cv.distanceTransform(mask,cv.DIST_L2,5)
atlas=np.zeros((h,w),np.uint16)
final=[]
for i,(l,t,r,b,col) in enumerate(bounds):
    x0=max(0,l-68);y0=max(t-180,0)
    k=np.s_[y0:b+160,x0:r+64]
    obj=(owner[k]==i+1)&(mask[k]==1)
    y,x=np.where(obj)
    assert len(x)>0,(i,listing[i])
    ll=x0+x.min();tt=y0+y.min();rr=x0+x.max()+1;bb=y0+y.max()+1
    m=np.s_[tt:bb,ll:rr]
    src=(owner[m]==i+1)&(mask[m]==1)
    if str(i) in hand:
        paths=[[[int(ll)+int(q.split(',')[0]),int(tt)+int(q.split(',')[1])] for q in run.split()] for run in hand[str(i)].split('/')]
    elif str(i) in zhi:
        paths=[[[int(ll)+x,int(tt)+y] for x,y in p] for p in zhi[str(i)]]
    elif i in manual:paths=manual[i]
    else:
        core=cv.morphologyEx(src.astype('uint8'),cv.MORPH_OPEN,cv.getStructuringElement(cv.MORPH_ELLIPSE,(3,3)))
        count,labels,st,_=cv.connectedComponentsWithStats(core)
        keep=(st[:,4]>=max(15,src.sum()*.009))
        keep[0]=False
        core=keep[labels]
        paths=fit(i,core if core.any() else src,ll,tt)
    # A turn is inked continuously. Only explicit transitions between strokes
    # with a spatial gap may lift the tip.
    joined=[]
    for path in paths:
        if i not in manual and str(i) not in hand and joined and math.dist(joined[-1][-1],path[0])<2.5:
            joined[-1].extend(path[1:])
        else:joined.append(path)
    if str(i) in sequence:
        permutation=sequence[str(i)]
        assert sorted(permutation)==list(range(1,len(joined)+1)),(i,listing[i])
        paths=[joined[k-1] for k in permutation]
    else:paths=joined
    current=None;samples=[];distances=[];nodes=[];distance=0
    for j,path in enumerate(paths):
        start=path[0]
        if current is not None:distance+=min(44,math.dist(start,current)*.42+3)
        nodes.append([*start,distance,1])
        samples.append(start);distances.append(distance)
        for j,end in enumerate(path[1:],1):
            length=math.dist(start,end)
            # Dwell on loaded ink and at a change of direction. A fine, dry
            # stroke passes more quickly. Use the same clock for path and matte.
            px=lambda p:float(radius[p[1],p[0]])
            width=(px(start)+2*px([(a+b)//2 for a,b in zip(start,end)])+px(end))/4
            cost=length*(.64+.083*min(13,width))
            if j+1<len(path):
                forward=math.dist(path[j+1],start)
                cost+=min(10, .66*(length+math.dist(path[j+1],end)-forward))
            elif len(path)==2 or length>5:cost+=4
            for n in range(1,math.ceil(length)+1):
                f=n/math.ceil(length)
                samples.append((start[0]+(end[0]-start[0])*f,start[1]+(end[1]-start[1])*f))
                distances.append(distance+cost*f)
            distance+=cost;start=end
            nodes.append([*end,distance,0])
        current=start
    assert distance>0
    if rr-ll>183 or bb-tt>172 or len(paths)>24:print(i,listing[i],ll,tt,rr,bb,len(paths))
    tree=cKDTree(samples)
    pixels=np.c_[x+x0,y+y0]
    ix=tree.query(pixels)[1]
    # The first loaded pass wins in a crossing. Nearest-centre alone leaves
    # a hole in an earlier horizontal until a later vertical is drawn.
    coords=np.asarray(samples)
    widths=radius[np.rint(coords[:,1]).astype(int),np.rint(coords[:,0]).astype(int)]
    pixel_tree=cKDTree(pixels)
    seen=np.zeros(len(ix),bool)
    for j,group in enumerate(pixel_tree.query_ball_point(coords,np.maximum(1.6,widths*.96))):
        if not group:continue
        near=np.array(group)
        keep=near[~seen[near]]
        ix[keep]=j
        seen[keep]=True
    atlas[k][y,x]=i*192+np.round((np.asarray(distances)[ix]/distance)*188).astype('uint16')+1
    for v1 in nodes:
        v1[2]=round(10000*v1[2]/distance)
        v1.append(round(float(radius[v1[1],v1[0]])*10))
    final.append([int(ll),int(tt),int(rr),int(bb),col,nodes])
# Propagate timing into the feathered edges of each photographed stroke.
_,near=cv.distanceTransformWithLabels(1-mask,cv.DIST_L2,5,labelType=cv.DIST_LABEL_PIXEL)
values=np.zeros(near.max()+1,np.uint16)
values[near[mask==1]]=atlas[mask==1]
atlas=values[near]
# A fine edge can fall outside the thresholded core. Give it the first
# contact time too, without touching pixels belonging to another character.
for i,(*_,path) in enumerate(final):
    for (x,y,t,_,_), (X,Y,T,up,_) in zip(path,path[1:]):
        if up:continue
        n=max(2,math.ceil(2*math.hypot(X-x,Y-y))+1)
        px,py,u=np.linspace((x,y,t),(X,Y,T),n).T
        px=px.round().astype(int);py=py.round().astype(int)
        same=(atlas[py,px]>i*192)&(atlas[py,px]<=(i+1)*192)
        stamp=i*192+1+np.rint(u[same]*188/10000).astype('uint16')
        np.minimum.at(atlas,(py[same],px[same]),stamp)
atlas[alpha<.01]=0
encode=np.dstack((np.uint8(alpha*255),np.uint8(atlas%256),np.uint8(atlas//256)))
cv.imwrite(str(dest/'reveal.png'),encode,[cv.IMWRITE_PNG_COMPRESSION,9])
(dest/'flight.json').write_text(json.dumps(final,separators=(',',':')),encoding='utf8')
print(len(final),'glyphs',sum(len(x[-1]) for x in final),'samples',int(mask.sum()),'ink pixels')
