# accph.py tag [tag2] : how hard knee, ankle and ball of the foot are thrown about, by the moment of the step: captured men against men in a game (m/s2: middle, 90 and 99 of 100), going along at some speed
import json,sys,glob,math
import numpy as np
def feats(w):  # w: n x 33 (9 joints, 2 foot directions)
    w=np.asarray(w,float); return w[:,:27].reshape(-1,9,3), w[:,27:].reshape(-1,2,3)
def stance(P,h=1.98):  # captured: a foot is on the floor when its ball is low and slow
    out=[]
    for j in (4,8):
        p=P[:,j]; v=np.zeros(len(p)); v[1:-1]=np.linalg.norm(p[2:]-p[:-2],axis=1)*30; v[0]=v[1]; v[-1]=v[-2]; on=(v<1.7)&(p[:,1]<.115); out.append(on)
    return out
def steps(on):  # list of (start of stance, end of stance, next start)
    n=len(on); S=[]; a=None; L=[]
    for k in range(1,n):
        if on[k] and not on[k-1]: L.append(('d',k))
        if not on[k] and on[k-1]: L.append(('u',k))
    return L
def collect(P,V,on,rows,k0,ok=None):
    acc=np.zeros((len(P),9)); acc[1:-1]=np.linalg.norm(P[2:]-2*P[1:-1]+P[:-2],axis=2)*3600
    for s in (0,1):
        L=steps(on[s]); 
        for q in range(len(L)-2):
            if L[q][0]!='d': continue
            a,b,c=L[q][1],L[q+1][1],L[q+2][1]
            if b-a<4 or c-b<6 or b-a>50 or c-b>50: continue
            if a<2 or c>len(P)-3: continue
            if ok is not None and not ok[a-1:c+1].all(): continue
            sp=V[a:c].mean()
            for k in range(a,c):
                ph=(k-a)/(b-a)*.5 if k<b else .5+(k-b)/(c-b)*.5
                rows.append((sp,ph,acc[k,2+4*s],acc[k,3+4*s],acc[k,4+4*s],c-a))
def cap():
    rows=[]
    for T in json.load(open('/tmp/h/r/cap60.json')):
        F=T['FR']; P,_=feats([f[4] for f in F]); V=np.array([math.hypot(f[1],f[2]) for f in F]); collect(P,V,stance(P),rows,0)
    return np.array(rows)
def game(tag):
    rows=[]
    for fn in sorted(glob.glob(f'/tmp/h/r/ld_{tag}_*.json')):
        D=json.load(open(fn))
        for nm,R in D.items():
            if nm.endswith('#'): continue
            # cut into runs of pictures in a row
            i=0
            while i<len(R):
                j=i+1
                while j<len(R) and R[j][0]==R[j-1][0]+1 and R[j][1]==R[j-1][1]: j+=1
                if j-i>12:
                    Q=R[i:j]; P,_=feats([r[16] for r in Q]); V=np.array([math.hypot(r[9],r[10]) for r in Q]); ok=np.array([r[2]=='idle' and r[3]==0 and r[5]==1 for r in Q]); on=[np.array([r[14+s][0]==1 for r in Q]) for s in (0,1)]; collect(P,V,on,rows,0,ok)
                i=j
    return np.array(rows)
if __name__=='__main__':
    C=cap(); G={t:game(t) for t in sys.argv[1:]}
    for v0,v1 in ((.6,1.6),(1.6,2.8),(2.8,4.2),(4.2,7)):
        print(f'== {v0}-{v1} m/s'); 
        for nm,A in [('real',C)]+list(G.items()):
            a=A[(A[:,0]>=v0)&(A[:,0]<v1)]; 
            if len(a)<60: print(nm,len(a)); continue
            print(f'{nm:6s} n {len(a):6d} step {a[:,5].mean()/60:.2f}s', end=' ')
            for jn,j in (('knee',2),('ankle',3),('ball',4)):
                q=np.percentile(a[:,j],(50,90,99)); print(f'| {jn} {q[0]:4.0f} {q[1]:4.0f} {q[2]:4.0f}',end=' ')
            print()
        for jn,j in (('knee',2),('ankle',3)):
            print('   ',jn,'90 of 100 by phase (0-.5 on the floor, .5-1 in the air)')
            for nm,A in [('real',C)]+list(G.items()):
                a=A[(A[:,0]>=v0)&(A[:,0]<v1)]; b=[a[(a[:,1]>=x/20)&(a[:,1]<(x+1)/20)] for x in range(20)]; print(f'    {nm:6s}',' '.join('%4.0f'%(np.percentile(q[:,j],90) if len(q)>5 else -1) for q in b))
