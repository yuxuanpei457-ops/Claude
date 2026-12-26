# hippush.py tag.. : how high the hips are on average (share of the leg), by speed and by how hard he pushes along his way (m/s2; smoothed over a third of a second): captured men against men without the ball in a game (KIND=N|D|G)
import sys,json,glob,os
import numpy as np
sys.path.insert(0,'/tmp/h'); from accph import feats
KIND=os.environ.get('KIND','N')
def sm(x,n=21):
    k=np.ones(n)/n; return np.convolve(np.pad(x,n//2,mode='edge'),k,'valid')
def rows(P,vx,vz,yaw,ok):
    ln=np.median(np.linalg.norm(P[:,2]-P[:,1],axis=1)+np.linalg.norm(P[:,3]-P[:,2],axis=1)); h=(P[:,1,1]+P[:,5,1])/2/ln; x,z=sm(vx),sm(vz); v=np.hypot(x,z); ax,az=np.gradient(x)*60,np.gradient(z)*60; a=(ax*x+az*z)/np.maximum(v,.3); c=np.abs(ax*z-az*x)/np.maximum(v,.3); f=(np.cos(yaw)*vz+np.sin(yaw)*vx)/np.maximum(np.hypot(vx,vz),.1)
    return np.stack([v,a,c,f,sm(h),h],1)[ok]
R={}
X=[]
for T in json.load(open('/tmp/h/r/cap60.json')):
    f=T['FR']
    if len(f)<30: continue
    P,_=feats([q[4] for q in f]); X.append(rows(P,np.array([q[1] for q in f]),np.array([q[2] for q in f]),np.array([q[3] for q in f]),np.ones(len(f),bool)))
R['real']=np.concatenate(X)
for t in sys.argv[1:]:
    X=[]
    for fn in sorted(glob.glob(f'/tmp/h/r/ld_{t}_*.json')):
        for nm,A in json.load(open(fn)).items():
            if nm.endswith('#'): continue
            i=0
            while i<len(A):
                j=i+1
                while j<len(A) and A[j][0]==A[j-1][0]+1 and A[j][1]==A[j-1][1]: j+=1
                if j-i>30:
                    Q=A[i:j]; P,_=feats([r[16] for r in Q]); X.append(rows(P,np.array([r[9] for r in Q]),np.array([r[10] for r in Q]),np.array([r[13] for r in Q]),np.array([r[2]=='idle' and r[3]==0 and r[5]==1 and r[6][0]==KIND for r in Q])))
                i=j
    R[t]=np.concatenate(X)
for a0,a1 in ((-99,-5),(-5,-3),(-3,-1.2),(-1.2,1.2),(1.2,3),(3,5),(5,99)):
    for v0,v1 in ((.6,1.4),(1.4,2.2),(2.2,3.2),(3.2,4.2),(4.2,5.2),(5.2,7)):
        o=[]
        for t,x in R.items():
            q=x[(x[:,0]>=v0)&(x[:,0]<v1)&(x[:,1]>=a0)&(x[:,1]<a1)&(x[:,2]<2.5)&(x[:,3]>.8)]; o.append(f'{t} {np.mean(q[:,5])*100:5.1f} ({len(q):4d})' if len(q)>30 else f'{t}   -   ({len(q):4d})')
        if '-' not in o[0].split('(')[0]: print(f'push {a0:3g}..{a1:3g} v {v0}-{v1}'.ljust(26),' | '.join(o))
