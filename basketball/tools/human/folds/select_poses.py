"""which poses to simulate: the ones that lie near everything that happens in play"""
import os, json, sys, time, numpy as np
rng=np.random.default_rng(1)
P=[]; 
for f in 'abdef': P+=json.load(open(fos.environ.get('FOLDS','.')+'/play/{f}.json'))
P=np.array(P); meta,Q=P[:,:3],P[:,3:].reshape(-1,22,4); Q/=np.linalg.norm(Q,axis=2,keepdims=True)
def R(q):
    x,y,z,w=np.moveaxis(q,-1,0); return np.stack([1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w),2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w),2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)],-1).reshape(q.shape[:-1]+(3,3))
SW=list(range(22))
for i in range(4): SW[6+i],SW[10+i]=10+i,6+i; SW[14+i],SW[18+i]=18+i,14+i
def mir(Q): return Q[:,SW]*np.array([1,-1,-1,1.])
def feats(Q):
    M=R(Q); rel=lambda a,b: (np.swapaxes(M[:,a],1,2)@M[:,b]).reshape(-1,9)/2**.5
    return dict(leg=rel(0,14),legR=rel(0,18),spine=rel(0,3),arm=rel(3,7),armR=rel(3,11))
if __name__=='__main__':
    ok=np.ones(len(Q),bool); up=R(Q[:,0])[:,1,1]; ok&=up>.55         # nobody who is lying on the floor
    Q=Q[ok]; print(len(Q),'poses'); S=Q[rng.permutation(len(Q))[:2600]]; F,G=feats(S),feats(mir(S))
    d=lambda a,b: np.sqrt(np.maximum((a**2).sum(1)[:,None]+(b**2).sum(1)[None]-2*a@b.T,0)).astype(np.float32)
    L=np.minimum(d(F['leg'],F['leg']),d(F['leg'],G['leg'])); L2=np.minimum(d(F['legR'],F['legR']),d(F['legR'],G['legR']))   # my left leg against his left leg, or his right one in the mirror
    # G['leg'] is the mirrored right leg
    T0,T1=d(F['spine'],F['spine']),d(F['spine'],G['spine']); T=np.minimum(T0,T1)
    A=np.sqrt(d(F['arm'],F['arm'])**2+(.7*T0)**2); A2=np.sqrt(d(F['arm'],G['arm'])**2+(.7*T1)**2); U=np.minimum(A,A2)
    B=np.sqrt(d(F['armR'],F['armR'])**2+(.7*T0)**2); B2=np.sqrt(d(F['armR'],G['armR'])**2+(.7*T1)**2); V=np.minimum(B,B2)
    c=lambda x: np.minimum(x,.8)**1.5
    cost=[c(L),c(L2),1.6*c(T),.6*c(U),.6*c(V)]; cur=[np.full(len(S),.8**1.5*w,np.float32) for w in (1,1,1.6,.6,.6)]; ch=[]
    N=int(sys.argv[1]); t=time.time()
    for n in range(N):
        gain=sum(np.minimum(C,k[:,None]).sum(0) for C,k in zip(cost,cur)); j=int(gain.argmin()); ch.append(j); cur=[np.minimum(k,C[:,j]) for C,k in zip(cost,cur)]
        if n+1 in (20,40,60,80,100,120,160,200,240,320): print(n+1,'nearest (deg) mean/90%:',' '.join(f'{nm} {np.degrees(X[:,ch].min(1).mean()):.1f}/{np.degrees(np.percentile(X[:,ch].min(1),90)):.1f}' for nm,X in (('leg',L),('leg',L2),('spine',T),('up',U),('up',V))),round(time.time()-t,1),flush=True)
    np.save(os.environ.get('FOLDS','.')+'/sel.npy',S[ch]); np.save(os.environ.get('FOLDS','.')+'/test.npy',Q[rng.permutation(len(Q))[:400]])
