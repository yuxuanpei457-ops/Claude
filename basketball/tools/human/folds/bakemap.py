"""cloth picture (uv atlas) <- vertices of the simulated meshes: a sparse matrix, made once"""
import os, sys; sys.path.insert(0,os.environ.get('FOLDS','.')+'/')
from sim import *
import scipy.sparse as sp
W,H=256,208; AT=(1.56,1.30)
def raster(uv,t,W,H):
    """texel -> triangle and barycentric place"""
    P=uv*[W,H]-.5; tri=-np.ones((H,W),int); ba=np.zeros((H,W,3)); cnt=np.zeros((H,W),int)
    for k,(a,b,c) in enumerate(t):
        A,B,C=P[a],P[b],P[c]; lo=np.floor(np.minimum(np.minimum(A,B),C)).astype(int); hi=np.ceil(np.maximum(np.maximum(A,B),C)).astype(int); lo=np.maximum(lo,0); hi=np.minimum(hi,[W-1,H-1])
        det=(B[0]-A[0])*(C[1]-A[1])-(C[0]-A[0])*(B[1]-A[1])
        if abs(det)<1e-9: continue
        x,y=np.meshgrid(np.arange(lo[0],hi[0]+1),np.arange(lo[1],hi[1]+1)); 
        if not x.size: continue
        v=((x-A[0])*(C[1]-A[1])-(C[0]-A[0])*(y-A[1]))/det; w=((B[0]-A[0])*(y-A[1])-(x-A[0])*(B[1]-A[1]))/det; u=1-v-w; m=(u>=-1e-6)&(v>=-1e-6)&(w>=-1e-6); yy,xx=y[m],x[m]; tri[yy,xx]=k; ba[yy,xx]=np.stack([u[m],v[m],w[m]],1); cnt[yy,xx]+=1
    return tri,ba,cnt
if __name__=='__main__':
    B=base(); Z=np.load('simmesh.npz'); tri,ba,cnt=raster(B['kuv'],B['kt'],W,H); print('covered',(tri>=0).mean().round(3),'twice',(cnt>1).sum())
    pos=np.zeros((H,W,3)); m=tri>=0; T=B['kt'][tri[m]]; pos[m]=(B['kv'][T]*ba[m][:,:,None]).sum(1); nor=np.zeros((H,W,3)); nor[m]=(B['kn'][T]*ba[m][:,:,None]).sum(1)
    yy=(np.arange(H)+.5)/H*AT[1]; jersey=np.zeros((H,W),bool); jersey[yy>.615]=True; print('side: front texels, picture x against body x', np.corrcoef(np.nonzero(m[:,:W//2])[1],pos[:,:W//2][m[:,:W//2]][:,0])[0,1].round(2),'back',np.corrcoef(np.nonzero(m[:,W//2:])[1],pos[:,W//2:][m[:,W//2:]][:,0])[0,1].round(2))
    M={}
    for g,z in (('j',jersey),('s',~jersey)):
        x,t=Z[g+'x'],Z[g+'t']; n=vnormals(x,t); idx=np.nonzero((m&z).ravel())[0]; p=pos.reshape(-1,3)[idx]; q=nor.reshape(-1,3)[idx]; d,i=cKDTree(x).query(p,k=12); ok=(n[i]*q[:,None]).sum(2)>.2; d=np.where(ok,d,1); o=np.argsort(d,1)[:,:4]; d=np.take_along_axis(d,o,1); i=np.take_along_axis(i,o,1); w=1/(d+.0006)**2*(d<.5); s=w.sum(1); print(g,'texels',len(idx),'far from the simulated cloth (mm)',np.percentile(d[:,0]*1000,[50,95,99,100]).round(1),'none',(s==0).sum()); w/=np.maximum(s,1e-12)[:,None]
        M[g]=sp.csr_matrix((w.ravel(),(np.repeat(idx,4),i.ravel())),shape=(H*W,len(x)))
    pickle.dump(dict(j=M['j'],s=M['s'],m=m,jersey=jersey,pos=pos,cnt=cnt),open('bakemap.pkl','wb'))
    from PIL import Image
    Image.fromarray((np.stack([m*255,jersey*90,(cnt>1)*255],2)).astype(np.uint8)[::-1]).resize((1024,832),0).save('atlas.png')
