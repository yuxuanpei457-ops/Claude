# jphase.py joint(knee|ankle|ball) limit tag.. : where in the step a joint is thrown harder than any real one (m/s2): on the floor (part of its time there) or in the air (part of the swing), how fast, braking/even/pushing; per minute of a man
import sys,json,glob,math,collections
import numpy as np
sys.path.insert(0,'/tmp/h'); from accph import feats
J={'hip':1,'knee':2,'ankle':3,'ball':4}[sys.argv[1]]; lim=float(sys.argv[2])
for t in sys.argv[3:]:
    C=collections.Counter(); S=collections.Counter(); X=[]; n=0
    for fn in sorted(glob.glob(f'/tmp/h/r/ld_{t}_*.json')):
        g=fn.split('ld_'+t+'_')[1][:-5]
        for nm,A in json.load(open(fn)).items():
            if nm.endswith('#'): continue
            i=0
            while i<len(A):
                j=i+1
                while j<len(A) and A[j][0]==A[j-1][0]+1 and A[j][1]==A[j-1][1]: j+=1
                if j-i>12:
                    Q=A[i:j]; P,_=feats([r[16] for r in Q]); vx=np.array([r[9] for r in Q]); vz=np.array([r[10] for r in Q]); V=np.hypot(vx,vz)
                    for s in (0,1):
                        a=np.zeros(len(P)); a[1:-1]=np.linalg.norm(P[2:,J+4*s]-2*P[1:-1,J+4*s]+P[:-2,J+4*s],axis=1)*3600
                        last=-9
                        for k in range(1,len(P)-1):
                            r=Q[k]; 
                            if s==0 and r[2]=='idle' and r[3]==0: n+=1
                            if a[k]>lim and r[2]=='idle' and r[3]==0:
                                f=r[14+s]; new=k-last>5; last=k
                                if not new: continue
                                p2=Q[k-1][14+s]; nx=Q[k+1][14+s]
                                if f[0]!=p2[0] or f[0]!=nx[0]: w='leaves' if (f[0]==0 and p2[0]==1) or (nx[0]==0 and f[0]==1) else 'lands'
                                elif f[0]==1: u=f[2]/max(.05,r[8]); w='floor '+('0-.25' if u<.25 else '.25-.7' if u<.7 else '.7-1')
                                elif f[0]==0: w='air '+('0-.2' if f[1]<.2 else '.2-.5' if f[1]<.5 else '.5-.8' if f[1]<.8 else '.8-1')
                                else: w='none'
                                kv='v<1' if V[k]<1 else 'v1-2.5' if V[k]<2.5 else 'v2.5-4.5' if V[k]<4.5 else 'v>4.5'
                                C[(w)]+=1; S[(w,kv)]+=1; X.append((round(a[k]),g,nm,'LR'[s],round(r[0]/60,2),w,round(V[k],1),r[6],round(f[1],2)))
                i=j
    M=n/3600; print(f'{t}: {M:.1f} man-minutes, {sum(C.values())/M:.1f} a minute |',', '.join(f'{k} {v/M:.1f}' for k,v in C.most_common()))
    for (w,kv),v in S.most_common(12): print(f'     {w} {kv}: {v/M:.2f}')
    X.sort(reverse=True)
    for x in X[:6]: print('       ',*x)
