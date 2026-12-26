# tdspeed.py v0 v1 a0 a1 tag.. : the middle speeds round touch-down (0 = first picture on the floor; share of his own speed, along his way and up), knee, leg, where ankle and ball are against the hips (cm)
import sys,json,glob,math
import numpy as np
sys.path.insert(0,'/tmp/h'); from accph import feats,stance,steps
from tocurve_f import knee,leg
v0,v1,a0,a1=map(float,sys.argv[1:5]); B,F=14,7
def walk(P,X,vx,vz,yaw,ok,D):
    V=np.hypot(vx,vz); on=stance(P); S=np.zeros_like(P); S[1:]=(P[1:]-P[:-1])*60; pit=np.degrees(np.arcsin(np.clip(-X[:,:,1],-1,1)))
    for s in (0,1):
        kn=knee(P,s); lg=leg(P,s)
        for t,k in steps(on[s]):
            if t!='d' or k<B+2 or k>len(P)-F-6 or not ok[k-B:k+F].all(): continue
            v=V[k-4:k+4].mean(); fw=(math.cos(yaw[k])*vz[k]+math.sin(yaw[k])*vx[k])/max(V[k],.1); a=(V[k+6]-V[k-6])*5
            if fw<.8 or not v0<=v<v1 or not a0<=a<a1 or not on[s][k:k+4].all() or on[s][k-5:k].any(): continue
            d=np.array([vx[k],0,vz[k]])/V[k]; w=slice(k-B,k+F); r=[]
            for j in (2,3,4): r+=[S[w,j+4*s]@d/v,S[w,j+4*s,1]/v]
            r+=[kn[w],lg[w]*100,(P[w,3+4*s]-P[w,1+4*s])@d*100,(P[w,4+4*s]-P[w,1+4*s])@d*100,P[w,3+4*s,1]*100,P[w,4+4*s,1]*100,pit[w,s]]; D.append(np.stack(r))
R={}; D=[]
for T in json.load(open('/tmp/h/r/cap60.json')):
    f=T['FR']; P,X=feats([q[4] for q in f]); walk(P,X,np.array([q[1] for q in f]),np.array([q[2] for q in f]),np.array([q[3] for q in f]),np.ones(len(f),bool),D)
R['real']=np.array(D)
for tag in sys.argv[5:]:
    D=[]
    for fn in sorted(glob.glob(f'/tmp/h/r/ld_{tag}_*.json')):
        for nm,A in json.load(open(fn)).items():
            if nm.endswith('#'): continue
            i=0
            while i<len(A):
                j=i+1
                while j<len(A) and A[j][0]==A[j-1][0]+1 and A[j][1]==A[j-1][1]: j+=1
                if j-i>30:
                    Q=A[i:j]; P,X=feats([r[16] for r in Q]); walk(P,X,np.array([r[9] for r in Q]),np.array([r[10] for r in Q]),np.array([r[13] for r in Q]),np.array([r[2]=='idle' and r[3]==0 and r[5]==1 and (not __import__('os').environ.get('KIND') or r[6][0]==__import__('os').environ['KIND']) for r in Q]),D)
                i=j
    R[tag]=np.array(D)
print('pictures'.ljust(16),' '.join('%5d'%k for k in range(-B,F)))
for x,nm in enumerate(('knee on','knee up','ankle on','ankle up','ball on','ball up','knee deg','leg %','ankle fwd cm','ball fwd cm','ankle cm','ball cm','sole pitch')):
    for t,a in R.items(): print(f'{nm if t=="real" else "":13s}{t:5s}{len(a):4d}',' '.join(('%5.2f' if x<6 else '%5.1f' if x==7 else '%5.0f')%v for v in np.median(a[:,x],axis=0)))
