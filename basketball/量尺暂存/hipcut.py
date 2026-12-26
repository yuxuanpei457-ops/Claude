# hipcut.py tag.. : how much the last step before drawing (flowUp: the feet have to reach the floor) takes off the height of the hips, by kind of man and speed, going along evenly: asked for and drawn (share of the leg), by the feet (need, soon, hard; cm), and what is held down over time (m.dn, cm)
import sys,json,glob
import numpy as np
sys.path.insert(0,'/tmp/h'); from accph import feats
for t in sys.argv[1:]:
    X=[]
    for fn in sorted(glob.glob(f'/tmp/h/r/ld_{t}_*.json')):
        for nm,A in json.load(open(fn)).items():
            if nm.endswith('#'): continue
            P,_=feats([r[16] for r in A]); ln=np.median(np.linalg.norm(P[:,2]-P[:,1],axis=1)+np.linalg.norm(P[:,3]-P[:,2],axis=1))
            for k,r in enumerate(A):
                if r[2]!='idle' or r[3] or r[5]!=1 or r[6][1]!='F': continue
                v=np.hypot(r[9],r[10]); a=(r[11]*r[9]+r[12]*r[10])/max(v,.3); X.append(('NDG'.find(r[6][0]),v,a,(r[17][3] if len(r[17])>3 else 0)/ln,(r[17][4] if len(r[17])>4 else 0)/ln,r[17][0]*100,r[17][1]*100,(r[17][2] if len(r[17])>2 else 0)*100,(r[17][5] if len(r[17])>5 else 0)*100))
    X=np.array(X); print(t,len(X))
    for K,kn in ((0,'N'),(1,'D')):
        for v0,v1 in ((1.2,2),(2,2.8),(2.8,3.5),(3.5,4.2),(4.2,5),(5,7.5)):
            for a0,a1,an in ((-1.5,1.5,'even'),(1.5,99,'push')):
                q=X[(X[:,0]==K)&(X[:,1]>=v0)&(X[:,1]<v1)&(X[:,2]>=a0)&(X[:,2]<a1)]
                if len(q)<40: continue
                m=q.mean(0); print(f'  {kn} {v0}-{v1} {an} n {len(q):5d} | asked {m[3]*100:.1f} drawn {m[4]*100:.1f} | need {m[5]:.1f} soon {m[6]:.1f} hard {m[7]:.1f} held {m[8]:.1f} cm')
