# tocurve.py v0 v1 tag.. : the middle curve round toe-off (0 = the first picture in the air) of the knee (degrees), hip-to-ankle length (share of the leg), ankle and ball height (cm), knee acceleration (90 of 100), captured men against men in a game
import sys,json,glob,math
import numpy as np, os; SAME=os.environ.get('SAME','1')=='1'   # SAME: toe-off is found the same way in both, by the ball of the foot (slower than 1.7 m/s, low), not by the clock of the steps
sys.path.insert(0,'/tmp/h'); from accph import feats,stance,steps
v0,v1=float(sys.argv[1]),float(sys.argv[2]); B,F=int(12),int(14)
def knee(P,s): 
    a=P[:,2+4*s]-P[:,1+4*s]; b=P[:,3+4*s]-P[:,2+4*s]; c=(a*b).sum(1)/np.linalg.norm(a,axis=1)/np.linalg.norm(b,axis=1); return np.degrees(np.arccos(np.clip(c,-1,1)))
def leg(P,s): return np.linalg.norm(P[:,3+4*s]-P[:,1+4*s],axis=1)/(np.linalg.norm(P[:,2+4*s]-P[:,1+4*s],axis=1)+np.linalg.norm(P[:,3+4*s]-P[:,2+4*s],axis=1))
def add(P,V,on,rows,ok=None,ve=None):
    ac=np.zeros((len(P),9)); ac[1:-1]=np.linalg.norm(P[2:]-2*P[1:-1]+P[:-2],axis=2)*3600
    for s in (0,1):
        k=knee(P,s); l=leg(P,s)
        for kind,u in steps(on[s]):
            if kind!='u' or u<B+1 or u>len(P)-F-2: continue
            if ok is not None and not ok[u-B:u+F].all(): continue
            if not (v0<=V[u-6:u+6].mean()<v1): continue
            if not on[s][u-4:u].all() or on[s][u:u+5].any(): continue
            d=ve[u]; bk=((P[:,0]-P[:,4+4*s])*d).sum(1) if d is not None else np.zeros(len(P))
            rows.append(np.stack([k[u-B:u+F],l[u-B:u+F]*100,P[u-B:u+F,3+4*s,1]*100,P[u-B:u+F,4+4*s,1]*100,ac[u-B:u+F,2+4*s],bk[u-B:u+F]*100]))
def dirs(vx,vz): 
    V=np.hypot(vx,vz); return [np.array([x/v,0,z/v]) if v>.3 else np.zeros(3) for x,z,v in zip(vx,vz,V)]
rows=[]
for T in json.load(open('/tmp/h/r/cap60.json')):
    f=T['FR']; P,_=feats([q[4] for q in f]); vx=np.array([q[1] for q in f]); vz=np.array([q[2] for q in f]); add(P,np.hypot(vx,vz),stance(P),rows,None,dirs(vx,vz))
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
                    Q=A[i:j]; P,_=feats([r[16] for r in Q]); vx=np.array([r[9] for r in Q]); vz=np.array([r[10] for r in Q]); ok=np.array([r[2]=='idle' and r[3]==0 and r[5]==1 and r[6][1]=='F' and (not os.environ.get('KIND') or r[6][0]==os.environ['KIND']) for r in Q]); add(P,np.hypot(vx,vz),(stance(P) if SAME else [np.array([r[14+s][0]==1 for r in Q]) for s in (0,1)]),rows,ok,dirs(vx,vz))
                i=j
    R[t]=np.array(rows)
print('pictures'.ljust(14),' '.join('%4d'%k for k in range(-B,F)))
for x,nm in enumerate(('knee deg','leg % of full','ankle cm','ball cm','knee acc 90%','hips past ball cm')):
    print(nm)
    for t,a in R.items():
        if len(a)<4: print(t,len(a)); continue
        y=np.percentile(a[:,x],90,axis=0) if x==4 else np.median(a[:,x],axis=0); print(f'  {t:5s}{len(a):5d} ',' '.join('%4.0f'%v if x not in (1,) else '%4.1f'%v for v in y))
