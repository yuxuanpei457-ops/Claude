# stepcmp.py tag.. : the same steps found the same way in captured men and in a game (by the ball of the foot alone), forwards only, by speed and by how hard he pushes or brakes: how hard knee and ankle are thrown (m/s2, middle and 90 of 100) picture by picture round toe-off (-6..+7) and round touch-down (-6..+7)
import sys,json,glob,math
import numpy as np
sys.path.insert(0,'/tmp/h'); from accph import feats,stance,steps
def walk(P,vx,vz,yaw,ok,U,D):
    V=np.hypot(vx,vz); on=stance(P); ac=np.zeros((len(P),9)); ac[1:-1]=np.linalg.norm(P[2:]-2*P[1:-1]+P[:-2],axis=2)*3600
    for s in (0,1):
        for t,k in steps(on[s]):
            if k<12 or k>len(P)-12 or not ok[k-8:k+9].all(): continue
            v=V[k-4:k+4].mean(); fw=(math.cos(yaw[k])*vz[k]+math.sin(yaw[k])*vx[k])/max(V[k],.1)
            if fw<.8 or v<1.2: continue
            a=(V[k+6]-V[k-6])*5
            if t=='u' and on[s][k-5:k].all() and not on[s][k:k+5].any(): U.append(np.r_[v,a,ac[k-6:k+8,2+4*s],ac[k-6:k+8,3+4*s]])
            if t=='d' and on[s][k:k+4].all() and not on[s][k-5:k].any(): D.append(np.r_[v,a,ac[k-6:k+8,2+4*s],ac[k-6:k+8,3+4*s]])
def real():
    U,D=[],[]
    for T in json.load(open('/tmp/h/r/cap60.json')):
        f=T['FR']; P,_=feats([q[4] for q in f]); walk(P,np.array([q[1] for q in f]),np.array([q[2] for q in f]),np.array([q[3] for q in f]),np.ones(len(f),bool),U,D)
    return np.array(U),np.array(D)
def game(tag):
    U,D=[],[]
    for fn in sorted(glob.glob(f'/tmp/h/r/ld_{tag}_*.json')):
        for nm,A in json.load(open(fn)).items():
            if nm.endswith('#'): continue
            i=0
            while i<len(A):
                j=i+1
                while j<len(A) and A[j][0]==A[j-1][0]+1 and A[j][1]==A[j-1][1]: j+=1
                if j-i>30:
                    Q=A[i:j]; P,_=feats([r[16] for r in Q]); walk(P,np.array([r[9] for r in Q]),np.array([r[10] for r in Q]),np.array([r[13] for r in Q]),np.array([r[2]=='idle' and r[3]==0 and r[5]==1 and (not __import__('os').environ.get('KIND') or r[6][0]==__import__('os').environ['KIND']) for r in Q]),U,D)
                i=j
    return np.array(U),np.array(D)
if __name__=='__main__':
    R={'real':real()}; R.update({t:game(t) for t in sys.argv[1:]})
    for w,nm in ((0,'toe-off'),(1,'touch-down')):
        print('=====',nm,'pictures',' '.join('%4d'%k for k in range(-6,8)))
        for v0,v1 in ((1.2,2.8),(2.8,4.2),(4.2,7)):
            for a0,a1,an in ((-99,-1.5,'brakes'),(-1.5,1.5,'even'),(1.5,99,'pushes')):
                S={t:x[w][(x[w][:,0]>=v0)&(x[w][:,0]<v1)&(x[w][:,1]>=a0)&(x[w][:,1]<a1)] for t,x in R.items()}
                if len(S['real'])<5: continue
                for jn,o in (('knee',2),('ankle',16)):
                    print(f'-- {v0}-{v1} {an} {jn}')
                    for t,x in S.items():
                        if len(x)<5: continue
                        m=np.median(x[:,o:o+14],axis=0); q=np.percentile(x[:,o:o+14],90,axis=0); print(f'   {t:5s}{len(x):4d} mid',' '.join('%4.0f'%y for y in m),'| 90%',' '.join('%4.0f'%y for y in q),'| peak %.0f %.0f'%(m.max(),q.max()))
