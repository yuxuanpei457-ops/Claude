import numpy as np
from numba import njit,prange
@njit(cache=True)
def build(c,lo,hi,leaf):
    n=len(c); order=np.arange(n); cap=4*n//leaf*2+16; L=np.zeros((cap,3)); U=np.zeros((cap,3)); A=np.zeros((cap,2),np.int64); K=-np.ones(cap,np.int64); st=[(0,0,n)]; cnt=1
    while st:
        k,a,b=st.pop(); l=np.full(3,1e9); h=np.full(3,-1e9)
        for i in order[a:b]:
            for j in range(3): l[j]=min(l[j],lo[i,j]); h[j]=max(h[j],hi[i,j])
        L[k]=l; U[k]=h; A[k,0]=a; A[k,1]=b
        if b-a<=leaf: continue
        x=np.argmax(h-l); o=order[a:b].copy(); o=o[np.argsort(c[o,x])]; order[a:b]=o; m=(a+b)//2; K[k]=cnt; st.append((cnt,a,m)); st.append((cnt+1,m,b)); cnt+=2
    return order,L[:cnt],U[:cnt],A[:cnt],K[:cnt]
@njit(parallel=True,cache=True)
def shoot(O,D,p,e1,e2,order,L,U,A,K,M):
    n=len(O); T=np.full((n,M),np.inf); I=-np.ones((n,M),np.int64)
    for r in prange(n):
        o=O[r]; d=D[r]; st=np.zeros(64,np.int64); s=1; cnt=0
        while s:
            s-=1; k=st[s]; t0=0.; t1=T[r,0] if M==1 else np.inf; ok=True
            for j in range(3):
                if abs(d[j])<1e-12:
                    if o[j]<L[k,j] or o[j]>U[k,j]: ok=False; break
                else:
                    a=(L[k,j]-o[j])/d[j]; b=(U[k,j]-o[j])/d[j]
                    if a>b: a,b=b,a
                    t0=max(t0,a-1e-9); t1=min(t1,b+1e-9)
            if not ok or t0>t1: continue
            if K[k]>=0: st[s]=K[k]; st[s+1]=K[k]+1; s+=2; continue
            for q in range(A[k,0],A[k,1]):
                i=order[q]; h0=d[1]*e2[i,2]-d[2]*e2[i,1]; h1=d[2]*e2[i,0]-d[0]*e2[i,2]; h2=d[0]*e2[i,1]-d[1]*e2[i,0]; de=e1[i,0]*h0+e1[i,1]*h1+e1[i,2]*h2
                if abs(de)<1e-16: continue
                f=1/de; s0=o[0]-p[i,0]; s1=o[1]-p[i,1]; s2=o[2]-p[i,2]; u=f*(s0*h0+s1*h1+s2*h2)
                if u<-1e-9 or u>1+1e-9: continue
                q0=s1*e1[i,2]-s2*e1[i,1]; q1=s2*e1[i,0]-s0*e1[i,2]; q2=s0*e1[i,1]-s1*e1[i,0]; v=f*(d[0]*q0+d[1]*q1+d[2]*q2)
                if v<-1e-9 or u+v>1+1e-9: continue
                t=f*(e2[i,0]*q0+e2[i,1]*q1+e2[i,2]*q2)
                if t<=1e-7: continue
                if M==1:
                    if t<T[r,0]: T[r,0]=t; I[r,0]=i
                elif cnt<M: T[r,cnt]=t; I[r,cnt]=i; cnt+=1
    return T,I
class Caster:
    def __init__(s,v,t):
        x=v[t]; s.p=x[:,0].copy(); s.e1=x[:,1]-x[:,0]; s.e2=x[:,2]-x[:,0]; s.b=build(x.mean(1),x.min(1),x.max(1),4)
    def intersects_location(s,o,d,multiple_hits=True):
        o=np.asarray(o,float); d=np.broadcast_to(np.asarray(d,float),o.shape).copy(); d/=np.linalg.norm(d,axis=1)[:,None]
        T,I=shoot(o.copy(),d,s.p,s.e1,s.e2,*s.b,16 if multiple_hits else 1); r,c=np.where(I>=0); return o[r]+d[r]*T[r,c][:,None],r,I[r,c]
def occlusion(pts,n,meshes,rays=64,far=.32,lift=.0016,seed=1):
    o=0; V=[]; F=[]
    for v,t in meshes: V.append(v); F.append(t+o); o+=len(v)
    C=Caster(np.concatenate(V),np.concatenate(F)); r=np.random.default_rng(seed); acc=np.zeros(len(pts)); n=n/np.maximum(np.linalg.norm(n,axis=1),1e-9)[:,None]
    a=np.where(np.abs(n[:,[1]])<.9,[[0,1.,0]],[[1.,0,0]]); e1=np.cross(n,a); e1/=np.linalg.norm(e1,axis=1)[:,None]; e2=np.cross(n,e1); g=(1+5**.5)/2
    for i in range(rays):
        u=(i+.5)/rays; ph=2*np.pi*(i/g%1)+r.random(len(pts))*.6; s,c=np.sqrt(u),np.sqrt(1-u); d=e1*(s*np.cos(ph))[:,None]+e2*(s*np.sin(ph))[:,None]+n*c
        loc,ir,_=C.intersects_location(pts+n*lift,d,multiple_hits=False); hit=np.zeros(len(pts)); hit[ir]=np.clip(1-np.linalg.norm(loc-pts[ir],axis=1)/far,0,1)**.7; acc+=hit
    return 1-acc/rays
