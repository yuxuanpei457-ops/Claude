# capeven.py : captured steps forwards, one line each group: speed, push along the way; sole pitch at -8 -5 -3 -1 0 before toe-off, knee, leg, hips past the ball, how long it stood, stride time (touch-down to touch-down of the same foot)
import sys,json,math
import numpy as np
sys.path.insert(0,'/tmp/h'); from accph import feats,stance,steps
from tocurve_f import knee,leg
rows=[]
for T in json.load(open('/tmp/h/r/cap60.json')):
    f=T['FR']; P,X=feats([q[4] for q in f]); vx=np.array([q[1] for q in f]); vz=np.array([q[2] for q in f]); V=np.hypot(vx,vz); on=stance(P); pit=np.degrees(np.arcsin(np.clip(-X[:,:,1],-1,1))); yaw=np.array([q[3] for q in f])
    for s in (0,1):
        L=steps(on[s]); K=knee(P,s); G=leg(P,s)
        for q in range(len(L)):
            if L[q][0]!='u' or q==0: continue
            u=L[q][1]; a=L[q-1][1]
            if u-a<5 or u-a>40 or u<12 or u>len(P)-8: continue
            v=V[u-5:u+3].mean(); d=np.array([vx[u],0,vz[u]])/max(V[u],.1); fw=math.cos(yaw[u])*d[2]+math.sin(yaw[u])*d[0]
            if fw<.8 or v<2.2: continue
            ac=(V[min(len(V)-1,u+4)]-V[max(0,u-10)])/(min(len(V)-1,u+4)-max(0,u-10))*60
            nd=[k for t,k in L[q+1:] if t=='d']; T2=(nd[0]-a)/60 if nd else np.nan
            rows.append([v,ac,*[pit[u-k,s] for k in (8,5,3,1,0)],K[u-1],G[u-1]*100,(P[u-1,0]-P[u-1,4+4*s])@d*100,(u-a)/60,T2,P[u-1,0,1]/(.98*1.98/2)])
A=np.array(rows)
for v0,v1 in ((2.2,2.8),(2.8,3.5),(3.5,4.2),(4.2,5),(5,7)):
    for a0,a1 in ((-9,-1.5),(-1.5,1.5),(1.5,12)):
        q=A[(A[:,0]>=v0)&(A[:,0]<v1)&(A[:,1]>=a0)&(A[:,1]<a1)]
        if len(q)<4: continue
        m=np.nanmedian(q,axis=0); print(f'v {v0}-{v1} a {a0}..{a1}'.ljust(24),f'n {len(q):3d} | sole at -8 -5 -3 -1 0: '+' '.join('%3.0f'%x for x in m[2:7])+f' | knee {m[7]:3.0f} leg {m[8]:.1f} hips past ball {m[9]:3.0f} | stood {m[10]:.2f} stride {m[11]:.2f} hips {m[12]:.2f}')
