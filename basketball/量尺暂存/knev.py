# knev.py tag stage(3=knee asked..) lim lo hi v0 v1 [n] : examples: rows around the pictures in which stage j is thrown harder than lim, at phase lo..hi of (f)loor or (a)ir
import sys,json,collections
import numpy as np
t,j,lim,ph=sys.argv[1],int(sys.argv[2]),float(sys.argv[3]),sys.argv[4]; lo,hi,v0,v1=map(float,sys.argv[5:9]); n=int(sys.argv[9]) if len(sys.argv)>9 else 3
c=0; N=['hip','aA','aC','kA','kE','aE']
for g,R in json.load(open(f'/tmp/h/r/kn_{t}.json')).items():
    T=collections.defaultdict(list)
    for r in R: T[(r[0],r[1])].append(r)
    for (nm,_),L in T.items():
        last=-99
        for k in range(8,len(L)-8):
            b=L[k]
            if L[k+7][2]-L[k-7][2]!=14 or k-last<20: continue
            v=np.hypot(b[6],b[7]); x=b[5] if b[3] else b[4]
            if b[3]!=(ph=='f') or not lo<=x<hi or not v0<=v<v1 or b[9][1]!='F': continue
            ac=lambda k,j: np.linalg.norm(np.array(L[k+1][10+j])-2*np.array(L[k][10+j])+np.array(L[k-1][10+j]))*3600
            if ac(k,j)<lim: continue
            last=k; c+=1
            if c>n: sys.exit()
            print(f'{g} {nm} {b[2]/60:.2f}s v {v:.1f} push {b[8]:.1f} {b[9]}')
            d=np.array([b[6],0,b[7]])/v
            for q in range(k-6,k+7):
                r=L[q]; p=L[q-1]; sp=[(np.array(r[10+i])-np.array(p[10+i]))*60 for i in range(6)]
                print('  ','F' if r[3] else 'a',f'{r[5] if r[3] else r[4]:.2f}','lt %.3f md %.2f'%(r[16],r[17]),' '.join(f'{N[i]} {s@d:5.1f}{s[1]:5.1f} ({ac(q,i):3.0f})' for i,s in enumerate(sp)))
