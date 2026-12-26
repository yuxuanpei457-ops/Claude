# lagT.py tag : stride time and share on the floor by speed and push: captured (by the ball of the foot) against what the clock has in the game when a foot comes down; first / second / later steps out of a stand apart
import sys,json,glob,math
import numpy as np
sys.path.insert(0,'/tmp/h'); from accph import feats,stance,steps
def go(P,vx,vz,yaw,ok,out,ext=None):
    V=np.hypot(vx,vz); on=stance(P)
    for s in (0,1):
        L=steps(on[s])
        for q in range(len(L)-2):
            if L[q][0]!='d': continue
            a,b,c=L[q][1],L[q+1][1],L[q+2][1]
            if b-a<4 or c-b<6 or c-a>100 or a<8 or c>len(P)-3 or not ok[a-3:c].all(): continue
            m=(a+b)//2; v=V[m-2:m+3].mean(); fw=(math.cos(yaw[m])*vz[m]+math.sin(yaw[m])*vx[m])/max(V[m],.1)
            if fw<.8 or v<1: continue
            w=max(4,(b-a)//2); A=(V[min(len(V)-1,m+w)]-V[max(0,m-w)])/(min(len(V)-1,m+w)-max(0,m-w))*60
            back=0
            for z in range(m,max(-1,m-150),-1):
                if V[z]<.7: break
                back+=1
            out.append([v,A,(b-a)/60,(c-a)/60,back/60]+([ext[a][0],ext[a][1]] if ext is not None else [0,0]))
R=[]
for T in json.load(open('/tmp/h/r/cap60.json')):
    f=T['FR']; P,_=feats([q[4] for q in f]); go(P,np.array([q[1] for q in f]),np.array([q[2] for q in f]),np.array([q[3] for q in f]),np.ones(len(f),bool),R)
G=[]
for fn in sorted(glob.glob(f'/tmp/h/r/ld_{sys.argv[1]}_*.json')):
    for nm,A in json.load(open(fn)).items():
        if nm.endswith('#'): continue
        i=0
        while i<len(A):
            j=i+1
            while j<len(A) and A[j][0]==A[j-1][0]+1 and A[j][1]==A[j-1][1]: j+=1
            if j-i>30:
                Q=A[i:j]; P,_=feats([r[16] for r in Q]); go(P,np.array([r[9] for r in Q]),np.array([r[10] for r in Q]),np.array([r[13] for r in Q]),np.array([r[2]=='idle' and r[3]==0 and r[5]==1 for r in Q]),G,[(r[7],r[8]) for r in Q])
            i=j
R,G=np.array(R),np.array(G)
for a0,a1 in ((-99,-1.5),(-1.5,1.5),(1.5,3),(3,5),(5,99)):
    for v0,v1 in ((1,1.8),(1.8,2.6),(2.6,3.4),(3.4,4.2),(4.2,5),(5,7)):
        f=lambda X:X[(X[:,0]>=v0)&(X[:,0]<v1)&(X[:,1]>=a0)&(X[:,1]<a1)]; r,g=f(R),f(G)
        if len(r)<3 and len(g)<3: continue
        l=lambda x:'n %3d stood %.2f stride %.2f share %.2f'%(len(x),*np.median(x[:,2:4],axis=0),np.median(x[:,2]/x[:,3])) if len(x)>2 else 'n %3d'%len(x)+' '*36
        print(f'a {a0}..{a1} v {v0}-{v1}'.ljust(24),'real',l(r),'| game',l(g),('clock T %.2f D %.2f'%tuple(np.median(g[:,5:7],axis=0))) if len(g)>2 else '')
