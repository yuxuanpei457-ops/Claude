# toup.py v0 v1 tag.. : the height of the hips round toe-off (0 = first picture in the air), cm: as the stride has it, as drawn, how far they are held down (drop), what the legs need, against the middle of the step
import sys,json,glob,math
import numpy as np
sys.path.insert(0,'/tmp/h'); from accph import feats,steps
v0,v1=float(sys.argv[1]),float(sys.argv[2]); B,F=10,10
print('pictures'.ljust(16),' '.join('%5d'%k for k in range(-B,F)))
for t in sys.argv[3:]:
    rows=[]
    for fn in sorted(glob.glob(f'/tmp/h/r/ld_{t}_*.json')):
        for nm,A in json.load(open(fn)).items():
            if nm.endswith('#') or len(A[0])<18: continue
            i=0
            while i<len(A):
                j=i+1
                while j<len(A) and A[j][0]==A[j-1][0]+1 and A[j][1]==A[j-1][1]: j+=1
                if j-i>30:
                    Q=A[i:j]; V=np.array([math.hypot(r[9],r[10]) for r in Q]); U=np.array([r[17] for r in Q])*100
                    for s in (0,1):
                        on=np.array([r[14+s][0]==1 for r in Q]); ot=np.array([r[15-s][1] for r in Q])
                        for kind,u in steps(on):
                            if kind!='u' or u<B+1 or u>len(Q)-F-2 or not v0<=V[u]<v1 or not on[u-4:u].all() or on[u:u+5].any(): continue
                            if any(Q[k][2]!='idle' or Q[k][3] or Q[k][6][1]!='F' or Q[k][5]!=1 for k in range(u-6,u+6)): continue
                            X=U[u-B:u+F]; rows.append(np.stack([X[:,3]-X[:,3].mean(),X[:,4]-X[:,4].mean(),X[:,5],X[:,0],X[:,1],X[:,2],np.gradient(X[:,3])*.6,np.gradient(X[:,4])*.6,ot[u-B:u+F]*100]))
                i=j
    a=np.array(rows); print(t,len(a))
    for x,nm in enumerate(('stride','drawn','drop','need','soon','hard','stride m/s','drawn m/s','other w')): print('  '+nm.ljust(14),' '.join('%5.1f'%v if x<6 or x==8 else '%5.2f'%v for v in np.median(a[:,x],axis=0)))
