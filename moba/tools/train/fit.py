# 用遭遇战数据拟合“打不打得过”的公式
import json,sys,numpy as np
from scipy.optimize import minimize
H=['taoyuan','lingshuang','tieyun','zuichuan','caiyue','xiuli','yanqiu','dengye','yuanfei','yantang']
L=[]
for f in sys.argv[1:]: L+=json.load(open(f))
n=len(L); A=np.zeros((n,2,5,6)); I=np.zeros((n,2,5),int); Mk=np.zeros((n,2,5))
for i,r in enumerate(L):
    for t in (0,1):
        for j,h in enumerate(r['snap'][t]): A[i,t,j]=[h['far'],h['a'],h['sk'],h['cc'],h['buff'],h['e']]; I[i,t,j]=H.index(h['id']); Mk[i,t,j]=1
y=np.array([r['y'] for r in L]); Y=(y>0).astype(float); keep=np.abs(y)>.05
def f(p,idx,full=False):
    upR,upM,hit,cw,os,on,g=p[:7]; hm=np.exp(p[7:17]); em=np.exp(p[17:27]); a=A[idx]
    P=(a[...,1]*np.where(a[...,0]>0,upR,upM)+a[...,2]*hit+a[...,3]*cw)*a[...,4]*hm[I[idx]]*Mk[idx]; E=a[...,5]*em[I[idx]]*Mk[idx]
    N=Mk[idx].sum(2); x=np.log(P.sum(2)*E.sum(2)); z=os*(x[:,0]-x[:,1])+on*(N[:,0]-N[:,1]); q=1/(1+np.exp(-z)); q=np.clip(q,1e-6,1-1e-6)
    ll=-(Y[idx]*np.log(q)+(1-Y[idx])*np.log(1-q)).mean(); return (ll,q) if full else ll+.002*np.sum(p[7:27]**2)
idx=np.where(keep)[0]; rng=np.random.default_rng(0); rng.shuffle(idx); k=int(len(idx)*.8); tr,te=idx[:k],idx[k:]
p0=np.array([.72,.62,.6,1,.95,.3,1]+[0]*20,float); 
for nm,s in (('训练前',te),): 
    l,q=f(np.concatenate([p0[:7],np.log([1.25,1.2]+[1]*8),np.zeros(10)]),s,True); print(nm,'对数损失 %.3f 判断对 %.1f%%'%(l,((q>.5)==(Y[s]>0)).mean()*100))
r=minimize(f,p0,args=(tr,),method='L-BFGS-B',bounds=[(.2,2),(.2,2),(.1,2),(0,4),(.1,4),(-1,2),(1,1)]+[(-1.2,1.2)]*20); p=r.x
l,q=f(p,te,True); print('训练后 对数损失 %.3f 判断对 %.1f%%'%(l,((q>.5)==(Y[te]>0)).mean()*100),'样本',len(tr),len(te))
for a,b in ((0,.1),(.1,.2),(.2,.3),(.3,.4),(.4,.5),(.5,.6),(.6,.7),(.7,.8),(.8,.9),(.9,1)):
    m=(q>=a)&(q<b); 
    if m.sum()>20: print('  估 %.0f–%.0f%% 实际 %.0f%%  n=%d'%(a*100,b*100,Y[te][m].mean()*100,m.sum()))
print(dict(upR=round(p[0],3),upM=round(p[1],3),hit=round(p[2],3),cw=round(p[3],3),os=round(p[4],3),on=round(p[5],3)))
print('hm',{h:round(float(np.exp(v)),2) for h,v in zip(H,p[7:17])}); print('em',{h:round(float(np.exp(v)),2) for h,v in zip(H,p[17:27])})
