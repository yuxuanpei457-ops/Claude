# knstage.py v0 v1 tag.. : how hard (m/s2; middle and 90 of 100) each stage of the leg is thrown, by the part of the swing (0..1) and of the time on the floor: hip, ankle asked, ankle calmed, knee asked, knee drawn, ankle in the end
import sys,json,collections
import numpy as np
v0,v1=float(sys.argv[1]),float(sys.argv[2]); N=['hip','ank ask','ank calm','knee ask','knee end','ank end']
B=[('floor',.5,.7),('floor',.7,.85),('floor',.85,2),('air',0,.1),('air',.1,.2),('air',.2,.3),('air',.3,.4),('air',.4,.5),('air',.5,.6),('air',.6,.7),('air',.7,.8),('air',.8,.9),('air',.9,1.01),('floor',0,.15),('floor',.15,.5)]
for t in sys.argv[3:]:
    H=collections.defaultdict(list)
    for g,R in json.load(open(f'/tmp/h/r/kn_{t}.json')).items():
        T=collections.defaultdict(list)
        for r in R: T[(r[0],r[1])].append(r)
        for L in T.values():
            for a,b,c in zip(L,L[1:],L[2:]):
                if b[2]!=a[2]+1 or c[2]!=b[2]+1: continue
                v=np.hypot(b[6],b[7])
                if not v0<=v<v1 or b[9][1]!='F': continue
                A=[np.linalg.norm(np.array(c[j])-2*np.array(b[j])+np.array(a[j]))*3600 for j in (10,11,12,13,14,15)]
                x=b[5] if b[3] else b[4]; k=[i for i,(n,p,q) in enumerate(B) if n==('floor' if b[3] else 'air') and p<=x<q]
                if k: H[k[0]].append(A)
    print(t); print('   stage'.ljust(12),' '.join(f'{n[0]}{p:g}-{min(q,1):g}'.rjust(8) for n,p,q in B)); print('   n'.ljust(12),' '.join(str(len(H[k])).rjust(8) for k in range(len(B))))
    for j,nm in enumerate(N): print('   '+nm.ljust(9),' '.join((f'{np.median([a[j] for a in H[k]]):.0f}/{np.percentile([a[j] for a in H[k]],90):.0f}' if len(H[k])>5 else '-').rjust(8) for k in range(len(B))))
