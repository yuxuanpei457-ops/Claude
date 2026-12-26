# topitch.py v0 v1 tag.. : pitch of the sole round toe-off (0 = first picture in the air; degrees, heel up +), its speed (degrees a picture) and how far the shin leans forward; captured men against men in a game
import sys,json,glob,math
import numpy as np, os; SAME=os.environ.get('SAME','1')=='1'   # SAME: toe-off is found the same way in both, by the ball of the foot (slower than 1.7 m/s, low), not by the clock of the steps
sys.path.insert(0,'/tmp/h'); from accph import feats,stance,steps
v0,v1=float(sys.argv[1]),float(sys.argv[2]); B,F=12,10
def add(P,X,V,on,rows,ok=None):
    pit=np.degrees(np.arcsin(np.clip(-X[:,:,1],-1,1)))
    for s in (0,1):
        for kind,u in steps(on[s]):
            if kind!='u' or u<B+1 or u>len(P)-F-2 or (ok is not None and not ok[u-B:u+F].all()): continue
            if not v0<=V[u-4:u+4].mean()<v1 or not on[s][u-4:u].all() or on[s][u:u+5].any(): continue
            sh=P[:,2+4*s]-P[:,3+4*s]; ln=np.degrees(np.arctan2(np.hypot(sh[:,0],sh[:,2]),sh[:,1])); ank=P[:,3+4*s]-P[:,4+4*s]; r=np.linalg.norm(ank,axis=1)
            rows.append(np.stack([pit[u-B:u+F,s],np.gradient(pit[:,s])[u-B:u+F],ln[u-B:u+F],P[u-B:u+F,4+4*s,1]*100]))
rows=[]
for T in json.load(open('/tmp/h/r/cap60.json')):
    f=T['FR']; P,X=feats([q[4] for q in f]); add(P,X,np.array([math.hypot(q[1],q[2]) for q in f]),stance(P),rows)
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
                    Q=A[i:j]; P,X=feats([r[16] for r in Q]); V=np.array([math.hypot(r[9],r[10]) for r in Q]); ok=np.array([r[2]=='idle' and r[3]==0 and r[5]==1 and r[6][1]=='F' for r in Q]); add(P,X,V,(stance(P) if SAME else [np.array([r[14+s][0]==1 for r in Q]) for s in (0,1)]),rows,ok)
                i=j
    R[t]=np.array(rows)
print('pictures'.ljust(16),' '.join('%4d'%k for k in range(-B,F)))
for x,nm in enumerate(('sole pitch','its speed','shin leans','ball cm')):
    for t,a in R.items(): print(f'{nm if t=="real" else "":11s}{t:5s}{len(a):4d}',' '.join('%4.0f'%v if x!=1 else '%4.1f'%v for v in np.median(a[:,x],axis=0)))
