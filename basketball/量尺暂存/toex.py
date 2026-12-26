# toex.py tag n v0 v1 : single steps whose knee is thrown hard in the picture before toe-off: speeds of hip, knee, ankle along his way and upwards (m/s) picture by picture
import sys,json,glob,math
import numpy as np
sys.path.insert(0,'/tmp/h'); from accph import feats,steps
from tocurve_f import knee,leg
tag,n,v0,v1=sys.argv[1],int(sys.argv[2]),float(sys.argv[3]),float(sys.argv[4]); ex=[]; allv=[]
for fn in sorted(glob.glob(f'/tmp/h/r/ld_{tag}_*.json')):
    for nm,A in json.load(open(fn)).items():
        if nm.endswith('#'): continue
        i=0
        while i<len(A):
            j=i+1
            while j<len(A) and A[j][0]==A[j-1][0]+1 and A[j][1]==A[j-1][1]: j+=1
            if j-i>30:
                Q=A[i:j]; P,_=feats([r[16] for r in Q]); V=np.array([math.hypot(r[9],r[10]) for r in Q])
                for s in (0,1):
                    on=np.array([r[14+s][0]==1 for r in Q]); K=P[:,2+4*s]; ac=np.zeros(len(P)); ac[1:-1]=np.linalg.norm(K[2:]-2*K[1:-1]+K[:-2],axis=1)*3600
                    for kind,u in steps(on):
                        if kind!='u' or u<8 or u>len(P)-8 or not on[u-4:u].all() or on[u:u+5].any() or not v0<=V[u]<v1: continue
                        if any(Q[k][2]!='idle' or Q[k][3] or Q[k][6][1]!='F' for k in range(u-4,u+4)): continue
                        allv.append(ac[u-3:u+3]); ex.append((ac[u-1],fn.split('ld_')[1][:-5],nm,s,u,Q,P,V[u]))
                i=j
            else: i=j
a=np.array(allv); print('acc at -3..+2: middle',np.median(a,axis=0).round(),'90%',np.percentile(a,90,axis=0).round(),'n',len(a))
ex.sort(key=lambda e:-e[0])
for e in ex[len(ex)//25::max(1,len(ex)//8//n)][:n]:
    x,g,nm,s,u,Q,P,V=e; d=np.array([Q[u][9],0,Q[u][10]])/max(.1,V); print(f'-- {g} {nm} {"LR"[s]} t {Q[u][0]/60:.2f} v {V:.1f} {Q[u][6]} T {Q[u][7]} D {Q[u][8]} acc {x:.0f}')
    kn=knee(P,s); lg=leg(P,s)
    for k in range(u-5,u+5):
        f=lambda j:((P[k,j]-P[k-1,j])*60); H,K,N,B=f(1+4*s),f(2+4*s),f(3+4*s),f(4+4*s)
        print('   %3d %s u %.3f w %.2f | knee %3.0f leg %5.1f | hip %5.2f %5.2f knee %5.2f %5.2f ankle %5.2f %5.2f ball %5.2f %5.2f | knee side %5.2f'%(k-u,'ON ' if Q[k][14+s][0]==1 else 'air',Q[k][14+s][2],Q[k][14+s][1],kn[k],lg[k]*100,H@d,H[1],K@d,K[1],N@d,N[1],B@d,B[1],K@np.array([d[2],0,-d[0]])))
