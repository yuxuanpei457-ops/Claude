import os, sys; sys.path.insert(0,os.environ.get('FOLDS','.')+'/')
from sim2 import *
k,n,N=map(int,sys.argv[1:4]); B=base(); S=Suit2(B); PO=np.load(os.environ.get('FOLDS','.')+'/sel.npy')
for i in range(k,N,n):
    f=fos.environ.get('FOLDS','.')+'/out/{i:03d}.npz'
    if os.path.exists(f): continue
    t=time.time(); o,bv=S.run(PO[i]); D={}
    for g in 'js': q=o[g]; v=q['x']-q['lbs']; h=(v*q['n']).sum(1); D[g]=h.astype(np.float32); D[g+'t']=np.linalg.norm(v-q['n']*h[:,None],axis=1).astype(np.float32)
    np.savez(f,**D); print(i,round(time.time()-t,1),flush=True)
