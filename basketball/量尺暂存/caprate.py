# caprate.py : how quick real steps are, forwards at an even pace: speed, stride time, share on the floor, from which take
import sys,json,math
import numpy as np
sys.path.insert(0,'/tmp/h'); from accph import feats,stance,steps
S=[]
for T in json.load(open('/tmp/h/r/cap60.json')):
    f=T['FR']; P,_=feats([q[4] for q in f]); vx=np.array([q[1] for q in f]); vz=np.array([q[2] for q in f]); yaw=np.array([q[3] for q in f]); V=np.hypot(vx,vz); on=stance(P)
    for s in (0,1):
        L=steps(on[s])
        for t in ('d','u'):   # from touch-down to touch-down, and from toe-off to toe-off
            K=[k for w,k in L if w==t]
            for a,c in zip(K,K[1:]):
                if c-a>90 or c-a<20: continue
                o=[k for w,k in L if w!=t and a<k<c]
                if len(o)!=1 or o[0]-a<5 or c-o[0]<5: continue
                v=V[a:c].mean(); A=(V[a:c][-6:].mean()-V[a:c][:6].mean())/((c-a-6)/60); m=(a+c)//2; fw=(math.cos(yaw[m])*vz[m]+math.sin(yaw[m])*vx[m])/max(V[m],.1); st=(o[0]-a if t=='d' else c-o[0])/(c-a)
                if fw>.85: S.append((v,A,(c-a)/60,st,T['nm'],a/60))
S=np.array([(s[0],s[1],s[2],s[3]) for s in S])
print(len(S))
for a0,a1 in ((-1.2,1.2),(1.2,2.5),(2.5,9),(-9,-1.2)):
    print('push',a0,a1)
    for v in (1.0,1.25,1.5,1.75,2.0,2.3,2.6,3.0,3.4,3.8,4.3,4.8,5.3,6):
        w=.15 if v<2.2 else .22; q=S[(abs(S[:,0]-v)<w)&(S[:,1]>=a0)&(S[:,1]<a1)]
        if len(q)>2: print('  v %.2f n %3d stride %.2f (%.2f..%.2f) share %.2f'%(v,len(q),np.median(q[:,2]),*np.percentile(q[:,2],(20,80)),np.median(q[:,3])))
