"""Join skeleton segments before matching them to the ordered gesture guides."""
import math
from pathlib import Path
import json
import cv2 as cv
import numpy as np
from scipy.optimize import linear_sum_assignment
from scipy.spatial import cKDTree
from skimage.morphology import skeletonize

base=Path(__file__).parent
boxes=json.loads((base/'boxes.json').read_text())
order={}
for line in (base/'order.txt').read_text().splitlines():
    i,*runs=line.split()
    i=int(i)
    if runs==['*']:continue
    l,t,r,b=boxes[i]
    order[i]=[np.array([(l+int(x)*(r-l)/9,t+int(y)*(b-t)/9) for x,y in zip(run[::2],run[1::2])]) for run in runs]

def unit(a):
    return a/(np.linalg.norm(a)+1e-6)

def chains(mask):
    y,x=np.where(skeletonize(mask))
    pts=set(zip(x.tolist(),y.tolist()))
    adj={}
    for x,y in sorted(pts):
        ns=[]
        for dx,dy in ((0,1),(1,0),(-1,0),(0,-1),(-1,-1),(-1,1),(1,-1),(1,1)):
            t=x+dx,y+dy
            if t not in pts:continue
            if dx*dy and ((x+dx,y) in pts or (x,y+dy) in pts):continue
            ns.append(t)
        adj[x,y]=ns
    seen=set()
    for a in sorted(adj,key=lambda t:len(adj[t])==2):
        for b in adj[a]:
            if (a,b) in seen:continue
            path=[a]
            p,q=a,b
            while (p,q) not in seen:
                path.append(q)
                seen.add((p,q));seen.add((q,p))
                if len(adj[q])!=2:break
                p,q=q,next(t for t in adj[q] if t!=p)
            if len(path)>=4:yield np.array(path,float)

def join(mask):
    # Treat both ends symmetrically. At a crossroad match opposing tangents
    # before deciding which way to write either of the two continuous strokes.
    runs=list(chains(mask))
    paths=[];ends=[];joints={}
    for i,path in enumerate(runs):
        for a in [path,path[::-1]]:
            ends.append((a[0],unit(a[min(10,len(a)-1)]-a[0])))
    if not ends:return []
    pairs=[]
    for i,j in cKDTree([p for p,_ in ends]).query_pairs(19):
        if i//2==j//2:continue
        a,d=ends[i];b,e=ends[j]
        dist=np.linalg.norm(a-b)
        opposition=-d@e
        if dist>2:
            f=unit(a-b)
            alignment=min(d@f,-e@f)
            if alignment<.18 or opposition<.25:continue
            z=np.linspace(a,b,round(dist)+1).round().astype(int)
            if mask[z[:,1],z[:,0]].mean()<.72:continue
        elif opposition<.13:continue
        pairs.append((1-opposition+.018*dist,i,j))
    for _,i,j in sorted(pairs):
        if i not in joints and j not in joints:
            joints[i]=j;joints[j]=i
    used=set()
    for i in sorted(range(len(ends)),key=lambda k:k in joints):
        path=[]
        while i//2 not in used:
            used.add(i//2)
            path.extend(runs[i//2][::-1 if i%2 else 1])
            if i^1 not in joints:break
            i=joints[i^1]
        if len(path)>=5:paths.append(np.array(path))
    return paths

def fit(i,src,ll,tt):
    paths=join(src)
    guides=order[i]
    if not paths:return [np.rint(a).astype(int).tolist() for a in guides]
    paths=[a+[ll,tt] for a in paths]
    candidates=[]
    for g in guides:
        coords=np.concatenate([np.linspace(a,b,max(2,round(np.linalg.norm(a-b)/3))) for a,b in zip(g,g[1:])])
        candidates.append((coords,cKDTree(coords)))
    cost=np.empty((len(paths),len(guides)))
    reverse=np.zeros_like(cost,bool)
    for j,a in enumerate(paths):
        d=a[-1]-a[0]
        default=d[1] if abs(d[1])>.52*abs(d[0]) else d[0]
        for k,(coords,tree) in enumerate(candidates):
            distances,indices=tree.query(a[::2])
            # Prefer contact with the whole stroke over a single shared node.
            g=guides[k]
            dir1=unit(g[-1]-g[0])@unit(d)
            val=(distances.mean()+.27*distances.max()+.17*min(np.linalg.norm(a[0]-g[0])+np.linalg.norm(a[-1]-g[-1]),np.linalg.norm(a[-1]-g[0])+np.linalg.norm(a[0]-g[-1]))+6*(1-abs(dir1)))
            cost[j,k]=val
            reverse[j,k]=((indices[-1]-indices[0])/(len(coords)-1)+dir1*.46+np.sign(default)*.54)<0
    # Reserve the best matches for the long main strokes, assigning smaller
    # branches their closest place next to the primary gestures.
    assignment={j:k for j,k in zip(*linear_sum_assignment(cost/np.sqrt(np.array([len(a) for a in paths])[:,None])))}
    ordered=[]
    for j,a in enumerate(paths):
        k=assignment.get(j,cost[j].argmin())
        if reverse[j,k]:a=a[::-1]
        d=a[-1]-a[0]
        if (abs(d[0])>abs(d[1])*2.3 and d[0]<-16) or (d[1]<-16 and abs(d[1])>abs(d[0])*1.2):a=a[::-1]
        z=cv.approxPolyDP(a.astype('float32'),1.35,False).reshape(-1,2).astype(int)
        if len(z)>1:ordered.append((k,candidates[k][1].query(a[0])[1],z.tolist()))
    result=[]
    for k,_,p in sorted(ordered):
        if result and math.dist(p[0],result[-1][-1])<3.5:
            result[-1].extend(p[1:])
        else:result.append(p)
    return result
