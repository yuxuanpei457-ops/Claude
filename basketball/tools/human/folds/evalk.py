"""how well do examples predict the folds of a posture that is not among them? fold = height minus wide blur"""
import os, sys; sys.path.insert(0,os.environ.get('FOLDS','.')+'/')
import numpy as np, pickle, glob
from scipy.ndimage import gaussian_filter
from select_poses import feats, mir
Z=pickle.load(open('bakemap.pkl','rb')); m=Z['m']; H,W=m.shape
def fill(a,m):
    o=np.where(m,a,0); w=m.astype(float); 
    for s in (1,2,4,8,16):
        g,k=gaussian_filter(o,s),gaussian_filter(w,s); a2=g/np.maximum(k,1e-9); need=(w<=0)&(k>1e-3); o=np.where(need,a2*1.0,o); w=np.where(need,1,w)
    return o
def load(f):
    z=np.load(f); a=(Z['j']@z['j']+Z['s']@z['s']).reshape(H,W); return a
if __name__=='__main__':
    F=sorted(glob.glob('out/*.npz')); idx=[int(f[4:7]) for f in F]; PO=np.load('sel.npy')[idx]; A=np.stack([load(f) for f in F]).astype(np.float32); print(A.shape)
    # wide blur inside the mask only
    mm=m.astype(float); den=gaussian_filter(mm,5); hp=lambda a: np.where(m,a-gaussian_filter(np.where(m,a,0),5)/np.maximum(den,1e-6),0)
    D=np.stack([hp(a) for a in A]); print('rms mm all',(A[:,m]**2).mean()**.5*1000,'folds',(D[:,m]**2).mean()**.5*1000)
    f,g=feats(PO),feats(mir(PO)); n=len(F); yy,xx=np.mgrid[0:H,0:W]; sx=np.where(xx<W/2,(xx+.5)/W-.25,.75-(xx+.5)/W)*1.56; y=(yy+.5)/H*1.30; short=y<.615; Zl=m&short&(sx>.03); Zt=m&~short&(y-.67<.2)
    flip=lambda a: np.concatenate([a[:,:W//2][:,::-1],a[:,W//2:][:,::-1]],1)
    dl=np.concatenate([np.linalg.norm(f['leg'][:,None]-f['leg'][None],axis=2),np.linalg.norm(f['leg'][:,None]-g['leg'][None],axis=2)],1); ds=np.concatenate([np.linalg.norm(f['spine'][:,None]-f['spine'][None],axis=2),np.linalg.norm(f['spine'][:,None]-g['spine'][None],axis=2)],1)
    lib=np.concatenate([D,np.stack([flip(a) for a in D])]); 
    for nm,d,z in (('leg',dl,Zl),('low jersey',ds,Zt)):
        L=lib[:,z]; T=D[:,z]; e0=(T**2).mean()
        for K in (1,2,3,4,6):
            err=[];amp=[];cor=[]
            for i in range(n):
                q=d[i].copy(); q[i]=9; q[i+n]=9; o=np.argsort(q)[:K+1]; w=np.maximum(1-q[o[:K]]/q[o[K]],1e-4)**1; w/=w.sum(); p=w@L[o[:K]]; err.append(((p-T[i])**2).mean()); amp.append((p**2).mean()); cor.append((p*T[i]).sum()/np.sqrt((p**2).sum()*(T[i]**2).sum()))
            print(nm,'K',K,'left-out error / fold energy %.2f'%(np.mean(err)/e0),'amplitude %.2f'%(np.mean(amp)/e0)**.5,'correlation %.2f'%np.mean(cor),'nearest deg %.1f'%np.degrees(np.sort(np.where(np.eye(n,2*n)+np.eye(n,2*n,n)>0,9,d),1)[:,0].mean()))
