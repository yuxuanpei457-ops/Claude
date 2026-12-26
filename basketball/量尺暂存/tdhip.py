# tdhip.py v0 v1 a0 a1 tag.. : how high the hip joints are (share of the leg's length) round touch-down: the one that lands, the other one, and the middle; captured men against men in a game. env AT=u: round toe-off
import sys,json,glob,math,os
import numpy as np
sys.path.insert(0,'/tmp/h'); from accph import feats,stance,steps
v0,v1,a0,a1=map(float,sys.argv[1:5]); B,F=16,12; AT=os.environ.get('AT','d'); KIND=os.environ.get('KIND','')
def walk(P,vx,vz,yaw,ok,O):
    V=np.hypot(vx,vz); on=stance(P); ln=np.mean([np.linalg.norm(P[:,2+4*s]-P[:,1+4*s],axis=1)+np.linalg.norm(P[:,3+4*s]-P[:,2+4*s],axis=1) for s in (0,1)])
    for s in (0,1):
        for w,k in steps(on[s]):
            if w!=AT or k<B or k>len(P)-F-1 or not ok[k-B:k+F].all(): continue
            v=V[k-4:k+4].mean(); a=(V[k+6]-V[k-6])*5; fw=(math.cos(yaw[k])*vz[k]+math.sin(yaw[k])*vx[k])/max(V[k],.1)
            if fw<.8 or not v0<=v<v1 or not a0<=a<a1: continue
            if AT=='d' and (not on[s][k:k+4].all() or on[s][k-5:k].any()): continue
            if AT=='u' and (on[s][k:k+5].any() or not on[s][k-5:k].all()): continue
            q=P[k-B:k+F]; O.append(np.stack([q[:,1+4*s,1]/ln,q[:,5-4*s,1]/ln,(q[:,1,1]+q[:,5,1])/2/ln]))
def real():
    O=[]
    for T in json.load(open('/tmp/h/r/cap60.json')):
        f=T['FR']; P,_=feats([q[4] for q in f]); walk(P,np.array([q[1] for q in f]),np.array([q[2] for q in f]),np.array([q[3] for q in f]),np.ones(len(f),bool),O)
    return np.array(O)
def game(tag):
    O=[]
    for fn in sorted(glob.glob(f'/tmp/h/r/ld_{tag}_*.json')):
        for nm,A in json.load(open(fn)).items():
            if nm.endswith('#'): continue
            i=0
            while i<len(A):
                j=i+1
                while j<len(A) and A[j][0]==A[j-1][0]+1 and A[j][1]==A[j-1][1]: j+=1
                if j-i>30:
                    Q=A[i:j]; P,_=feats([r[16] for r in Q]); walk(P,np.array([r[9] for r in Q]),np.array([r[10] for r in Q]),np.array([r[13] for r in Q]),np.array([r[2]=='idle' and r[3]==0 and r[5]==1 and (not KIND or r[6][0]==KIND) for r in Q]),O)
                i=j
    return np.array(O)
R={'real':real()}; R.update({t:game(t) for t in sys.argv[5:]})
print('pictures'.ljust(16),' '.join('%5d'%k for k in range(-B,F)))
for x,nm in enumerate(('this hip','other hip','middle')):
    for t,o in R.items():
        if len(o): print(f'{nm if t=="real" else "":10s}{t:4s}{len(o):4d}'.ljust(17),' '.join('%5.1f'%(100*v) for v in np.median(o[:,x],axis=0)))
