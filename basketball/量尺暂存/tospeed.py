# tospeed.py v0 v1 tag.. : the middle speeds round toe-off (0 = first picture in the air; m/s, along his way and up) of hip, knee, ankle, ball, share of his own speed; captured men against men in a game
import sys,json,glob,math
import numpy as np, os; SAME=os.environ.get('SAME','1')=='1'   # SAME: toe-off is found the same way in both, by the ball of the foot (slower than 1.7 m/s, low), not by the clock of the steps
sys.path.insert(0,'/tmp/h'); from accph import feats,stance,steps
from tocurve_f import knee,leg
v0,v1=float(sys.argv[1]),float(sys.argv[2]); B,F=8,8
def add(P,V,on,rows,ve,ok=None):
    S=np.zeros_like(P); S[1:]=(P[1:]-P[:-1])*60
    for s in (0,1):
        for kind,u in steps(on[s]):
            if kind!='u' or u<B+1 or u>len(P)-F-2 or (ok is not None and not ok[u-B:u+F].all()): continue
            v=V[u-4:u+4].mean()
            if not v0<=v<v1 or not on[s][u-4:u].all() or on[s][u:u+5].any(): continue
            d=ve[u]; r=[]
            for j in (1,2,3,4): r+=[S[u-B:u+F,j+4*s]@d/v, S[u-B:u+F,j+4*s,1]/v]
            rows.append(np.stack(r))
def dirs(vx,vz):
    V=np.hypot(vx,vz); return [np.array([x/v,0,z/v]) if v>.3 else np.zeros(3) for x,z,v in zip(vx,vz,V)]
rows=[]
for T in json.load(open('/tmp/h/r/cap60.json')):
    f=T['FR']; P,_=feats([q[4] for q in f]); vx=np.array([q[1] for q in f]); vz=np.array([q[2] for q in f]); add(P,np.hypot(vx,vz),stance(P),rows,dirs(vx,vz))
R={'real':np.array(rows)}
for t in sys.argv[3:]:
    rows=[]
    for fn in sorted(glob.glob(f'/tmp/h/r/ld_{t}_*.json')):
        for nm,A in json.load(open(fn)).items():
            if nm.endswith('#'): continue
            i=0
            while i<len(A):
                j=i+1
                while j<len(A) and A[j][0]==A[j-1][0]+1 and A[j][1]==A[j-1][1]: j+=1
                if j-i>30:
                    Q=A[i:j]; P,_=feats([r[16] for r in Q]); vx=np.array([r[9] for r in Q]); vz=np.array([r[10] for r in Q]); ok=np.array([r[2]=='idle' and r[3]==0 and r[5]==1 and r[6][1]=='F' and (not os.environ.get('KIND') or r[6][0]==os.environ['KIND']) for r in Q]); add(P,np.hypot(vx,vz),(stance(P) if SAME else [np.array([r[14+s][0]==1 for r in Q]) for s in (0,1)]),rows,dirs(vx,vz),ok)
                i=j
    R[t]=np.array(rows)
print('pictures'.ljust(16),' '.join('%5d'%k for k in range(-B,F)))
for x,nm in enumerate(('hip on','hip up','knee on','knee up','ankle on','ankle up','ball on','ball up')):
    for t,a in R.items(): print(f'{nm:9s}{t:5s}{len(a):4d}' if t=='real' else f'{"":9s}{t:5s}{len(a):4d}',' '.join('%5.2f'%v for v in np.median(a[:,x],axis=0)))
