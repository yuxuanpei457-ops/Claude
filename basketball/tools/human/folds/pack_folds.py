"""the examples as one grey picture and a list of joint rotations"""
import os, sys, json, io; sys.path.insert(0,os.environ.get('FOLDS','.')+'/')
import numpy as np, glob
from PIL import Image
from evalk import load, fill, Z, H, W
from select_poses import R
from scipy.ndimage import median_filter
SC=.034; COLS=16
enc=lambda d: (lambda q: np.sign(d)*(np.sqrt(.35**2+4*.65*q)-.35)/(2*.65))(np.minimum(np.abs(d)/SC,1))     # d = SC*s*(.35+.65|s|)
dec=lambda s: SC*s*(.35+.65*np.abs(s))
F=sorted(glob.glob('out/*.npz')); idx=[int(f[4:7]) for f in F]; PO=np.load('sel.npy')[idx]; m=Z['m']; jer=Z['jersey']
A=[]
for f in F:
    a=load(f); b=np.zeros_like(a)
    for half in (slice(0,W//2),slice(W//2,W)):        # single places where the bent skin of the game folds over itself
        for z in (jer,~jer):
            rows=np.nonzero(z[:,0])[0]; r=slice(rows[0],rows[-1]+1); q=fill(a[r,half],m[r,half]); md=median_filter(q,7); d=np.abs(q-md); w=np.clip((d-.003)/.004,0,1); a[r,half]=np.where(m[r,half],q+(md-q)*w,0)
    for half in (slice(0,W//2),slice(W//2,W)):
        for z in (jer,~jer):
            rows=np.nonzero(z[:,0])[0]; r=slice(rows[0],rows[-1]+1); b[r,half]=fill(a[r,half],m[r,half])
    A.append(b)
A=np.stack(A); print('beyond the range',(np.abs(A)>SC).mean().round(5),'max cm',np.abs(A).max()*100)
n=len(A); rows=-(-n//COLS); im=np.full((rows*H,COLS*W),128,np.uint8)
for i,a in enumerate(A): r,c=divmod(i,COLS); im[r*H:(r+1)*H,c*W:(c+1)*W]=np.round(127.5+127*enc(a[::-1])).astype(np.uint8)   # row 0 is the top of the picture
for q in (80,88,93,96):
    b=io.BytesIO(); Image.fromarray(im).save(b,'JPEG',quality=q,optimize=True); d=np.asarray(Image.open(io.BytesIO(b.getvalue())).convert('L')).astype(float); D=dec((d-127.5)/127); E=[]; S=[]
    for i,a in enumerate(A[:24]):
        r,c=divmod(i,COLS); x=D[r*H:(r+1)*H,c*W:(c+1)*W][::-1]; E.append(((x-a)[m]**2).mean()); gx=lambda u:(u[:,2:]-u[:,:-2])/(2*1.56/W); S.append(((gx(x)-gx(a))[m[:,1:-1]]**2).mean()); 
    print('quality',q,len(b.getvalue())//1000,'kB  error mm %.3f'%(np.mean(E)**.5*1000),'slope error %.3f'%(np.mean(S)**.5), 'slope itself %.3f'%np.mean([(gx(a)[m[:,1:-1]]**2).mean() for a in A[:24]])**.5)
q=int(sys.argv[1]) if len(sys.argv)>1 else 90; Image.fromarray(im).save(os.environ.get('FOLDS','.')+'/folds.jpg',quality=q,optimize=True)
use=[(0,3),(3,7),(3,11),(0,14),(0,18)]; rel=[]
def qm(a,b): ax,ay,az,aw=a.T; bx,by,bz,bw=b.T; return np.stack([aw*bx-ax*bw-ay*bz+az*by, aw*by+ax*bz-ay*bw-az*bx, aw*bz-ax*by+ay*bx-az*bw, aw*bw+ax*bx+ay*by+az*bz],1)   # conj(a)*b
for a,b in use: q_=qm(PO[:,a],PO[:,b]); q_*=np.where(q_[:,3:]<0,-1,1); rel.append(q_)
rel=np.stack(rel,1); chk=np.abs(R(rel[:,0]).reshape(-1,9)-(np.swapaxes(R(PO[:,0]),1,2)@R(PO[:,3])).reshape(-1,9)).max(); print('check',chk)
json.dump(dict(w=W,h=H,cols=COLS,rows=rows,n=n,scale=SC,q=np.round(rel*1000).astype(int).ravel().tolist()),open(os.environ.get('FOLDS','.')+'/folds.json','w'),separators=(',',':')); import os; print(n,'examples',im.shape,os.path.getsize(os.environ.get('FOLDS','.')+'/folds.jpg')//1000,'kB',os.path.getsize(os.environ.get('FOLDS','.')+'/folds.json')//1000,'kB')
