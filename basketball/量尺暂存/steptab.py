# steptab.py tag.. : one line for each group of steps (speed; brakes, even, pushes): where the ball of the foot comes down against the hips, how far it reached out before, the knee before, at and after touch-down; at toe-off how far the hips are past the ball, the knee, the leg, the sole; how high the hips are (share of the leg). Captured men and a game, found the same way
import sys,json,glob,math
import numpy as np, os
KIND=os.environ.get('KIND','')   # only these ways of moving (N, G, D)
sys.path.insert(0,'/tmp/h'); from accph import feats,stance,steps
from tocurve_f import knee,leg
def walk(P,X,vx,vz,yaw,ok,D,U):
    V=np.hypot(vx,vz); on=stance(P); pit=np.degrees(np.arcsin(np.clip(-X[:,:,1],-1,1)))
    for s in (0,1):
        kn=knee(P,s); lg=leg(P,s); H=(P[:,1+4*s,1])/((np.linalg.norm(P[:,2+4*s]-P[:,1+4*s],axis=1)+np.linalg.norm(P[:,3+4*s]-P[:,2+4*s],axis=1))); L=steps(on[s])
        for q,(t,k) in enumerate(L):
            if k<12 or k>len(P)-12 or not ok[k-8:k+9].all(): continue
            v=V[k-4:k+4].mean(); fw=(math.cos(yaw[k])*vz[k]+math.sin(yaw[k])*vx[k])/max(V[k],.1); a=(V[k+6]-V[k-6])*5
            if fw<.8 or v<1.2: continue
            d=np.array([vx[k],0,vz[k]])/V[k]; b=(P[:,4+4*s]-P[:,1+4*s])@d*100
            if t=='d' and on[s][k:k+4].all() and not on[s][k-5:k].any(): D.append([v,a,b[k],b[k-6:k+1].max(),kn[k-3:k+1].min(),kn[k],kn[k:k+9].max(),lg[k-4:k+1].max()*100,H[k:k+8].min(),pit[k,s]])
            if t=='u' and on[s][k-5:k].all() and not on[s][k:k+5].any(): st=k-L[q-1][1] if q else 0; nx=[z for w,z in L[q+1:] if w=='d']; U.append([v,a,-b[k-1],kn[k-3:k+3].min(),lg[k-3:k+3].max()*100,pit[k-1,s],H[k-1],st/60,(nx[0]-L[q-1][1])/60 if nx and q else np.nan])
def sets(tags):
    R={}; D,U=[],[]
    for T in json.load(open('/tmp/h/r/cap60.json')):
        f=T['FR']; P,X=feats([q[4] for q in f]); walk(P,X,np.array([q[1] for q in f]),np.array([q[2] for q in f]),np.array([q[3] for q in f]),np.ones(len(f),bool),D,U)
    R['real']=(np.array(D),np.array(U))
    for tag in tags:
        D,U=[],[]
        for fn in sorted(glob.glob(f'/tmp/h/r/ld_{tag}_*.json')):
            for nm,A in json.load(open(fn)).items():
                if nm.endswith('#'): continue
                i=0
                while i<len(A):
                    j=i+1
                    while j<len(A) and A[j][0]==A[j-1][0]+1 and A[j][1]==A[j-1][1]: j+=1
                    if j-i>30:
                        Q=A[i:j]; P,X=feats([r[16] for r in Q]); walk(P,X,np.array([r[9] for r in Q]),np.array([r[10] for r in Q]),np.array([r[13] for r in Q]),np.array([r[2]=='idle' and r[3]==0 and r[5]==1 and (not KIND or r[6][0] in KIND) for r in Q]),D,U)
                    i=j
        R[tag]=(np.array(D),np.array(U))
    return R
if __name__=='__main__':
    R=sets(sys.argv[1:])
    for v0,v1 in ((1.2,2),(2,2.8),(2.8,3.5),(3.5,4.2),(4.2,5),(5,7.5)):
        for a0,a1,an in ((-99,-1.5,'brakes'),(-1.5,1.5,'even'),(1.5,99,'pushes')):
            print(f'-- {v0}-{v1} {an}')
            for t,(D,U) in R.items():
                f=lambda A:A[(A[:,0]>=v0)&(A[:,0]<v1)&(A[:,1]>=a0)&(A[:,1]<a1)]; d,u=f(D),f(U)
                if len(d)<4 or len(u)<4: print(f'   {t:5s} n {len(d)} {len(u)}'); continue
                a,b=np.median(d,axis=0),np.nanmedian(u,axis=0); print(f'   {t:5s} n {len(d):3d} | lands {a[2]:3.0f} (out to {a[3]:3.0f}) knee {a[4]:3.0f} {a[5]:3.0f} bends to {a[6]:3.0f} leg {a[7]:4.1f} sole {a[9]:3.0f} hips {a[8]:.2f} | leaves {b[2]:3.0f} knee {b[3]:3.0f} leg {b[4]:4.1f} sole {b[5]:3.0f} hips {b[6]:.2f} | stood {b[7]:.2f} stride {b[8]:.2f}')
