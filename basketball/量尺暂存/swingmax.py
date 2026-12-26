# swingmax.py tag.. : how far the free leg folds: highest ankle and ball (cm), most bent knee (deg), shortest leg (share), when that is (share of the swing), captured men against men in a game, by speed and by how hard he pushes; env KIND=N|D|G
import sys,json,glob,math,os
import numpy as np
sys.path.insert(0,'/tmp/h'); from accph import feats,stance,steps
from tocurve_f import knee,leg
KIND=os.environ.get('KIND','')
def walk(P,vx,vz,yaw,ok,O):
    V=np.hypot(vx,vz); on=stance(P)
    for s in (0,1):
        L=steps(on[s]); K=knee(P,s); G=leg(P,s)
        for (w,a),(x,b) in zip(L,L[1:]):
            if w!='u' or x!='d' or b-a<8 or b-a>50 or a<4 or b>len(P)-4 or not ok[a-3:b+3].all(): continue
            v=V[a:b].mean(); m=(a+b)//2; fw=(math.cos(yaw[m])*vz[m]+math.sin(yaw[m])*vx[m])/max(V[m],.1)
            if fw<.8: continue
            A=(V[b-3:b+3].mean()-V[a-3:a+3].mean())/((b-a)/60); y=P[a:b,3+4*s,1]; q=P[a:b,4+4*s,1]; k=K[a:b]
            # the two hips: how far up and how fast through
            O.append((v,A,y.max()*100,q.max()*100,k.max(),G[a:b].min()*100,(np.argmax(y)+.5)/(b-a),(np.argmax(k)+.5)/(b-a),(b-a)/60))
def real():
    O=[]
    for T in json.load(open('/tmp/h/r/cap60.json')):
        f=T['FR']; P,_=feats([q[4] for q in f]); walk(P,np.array([q[1] for q in f]),np.array([q[2] for q in f]),np.array([q[3] for q in f]),np.ones(len(f),bool),O)
    return np.array(O)
def game(tag):
    O=[]
    for fn in sorted(glob.glob(f'/tmp/h/r/ld_{tag}_*.json')):
        for nm,A in json.load(open(fn)).items():
            if nm.endswith('#'): continue
            i=0
            while i<len(A):
                j=i+1
                while j<len(A) and A[j][0]==A[j-1][0]+1 and A[j][1]==A[j-1][1]: j+=1
                if j-i>30:
                    Q=A[i:j]; P,_=feats([r[16] for r in Q]); walk(P,np.array([r[9] for r in Q]),np.array([r[10] for r in Q]),np.array([r[13] for r in Q]),np.array([r[2]=='idle' and r[3]==0 and r[5]==1 and (not KIND or r[6][0]==KIND) for r in Q]),O)
                i=j
    return np.array(O)
if __name__=='__main__':
    R={'real':real()}; R.update({t:game(t) for t in sys.argv[1:]})
    for a0,a1,an in ((-99,-1.5,'brakes'),(-1.5,1.5,'even'),(1.5,99,'pushes')):
        for v0,v1 in ((.6,1.2),(1.2,1.6),(1.6,2),(2,2.5),(2.5,3),(3,3.5),(3.5,4.2),(4.2,5),(5,5.8),(5.8,7.5)):
            out=[]
            for t,x in R.items():
                q=x[(x[:,0]>=v0)&(x[:,0]<v1)&(x[:,1]>=a0)&(x[:,1]<a1)]
                if len(q)<4: out.append(f'{t:5s}{len(q):4d}'.ljust(62)); continue
                m=np.median(q,axis=0); p=np.percentile(q,(25,75),axis=0); out.append(f'{t:5s}{len(q):4d} ankle {m[2]:3.0f} ({p[0][2]:.0f}..{p[1][2]:.0f}) ball {m[3]:3.0f} knee {m[4]:4.0f} ({p[0][4]:.0f}..{p[1][4]:.0f}) leg {m[5]:3.0f} T {m[8]:.2f}'.ljust(78))
            print(f'{an:7s}{v0}-{v1}'.ljust(16),' | '.join(out))
