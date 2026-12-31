"""Lighter lists of triangles for the new players, over the same corner points (what lod.mjs does for the others): edges collapse onto one of their ends, seams and rims stay."""
import sys,heapq,numpy as np,json
from graft import F,Pack,A,WHO,raw_copy
sys.path.insert(0,'.')
def thin(P,N,U,T,goals,wn=.012,wu=.5):
    n=len(P); f=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]); a=np.linalg.norm(f,axis=1); fn=f/np.maximum(a,1e-12)[:,None]; pl=np.c_[fn,-(fn*P[T[:,0]]).sum(1)]; Q=np.zeros((n,4,4)); q=pl[:,:,None]*pl[:,None,:]*(a[:,None,None]*.5)
    for j in range(3): np.add.at(Q,T[:,j],q)
    area=np.zeros(n); [np.add.at(area,T[:,j],a*.5) for j in range(3)]
    e=np.sort(np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]),1); u,c=np.unique(e,axis=0,return_counts=True); lock=np.zeros(n,bool); lock[u[c!=2].ravel()]=True
    tris={i:tuple(t) for i,t in enumerate(T.tolist())}; at=[set() for _ in range(n)]; [at[v].add(i) for i,t in tris.items() for v in t]; ver=np.zeros(n,int); H=[]; h1=np.c_[P,np.ones(n)]
    def push(x,y):
        if lock[x]: return
        s=area[x]+area[y]+1e-12; d=max(h1[y]@(Q[x]+Q[y])@h1[y],0)/s; k=d+(wn*wn*((N[x]-N[y])**2).sum()+wu*wu*.02*((U[x]-U[y])**2).sum())*.12; heapq.heappush(H,(k,x,y,ver[x],ver[y]))
    for x,y in u.tolist(): push(x,y); push(y,x)
    out=[]; goals=list(goals)
    while H and goals:
        k,x,y,a0,b0=heapq.heappop(H)
        if ver[x]!=a0 or ver[y]!=b0 or not at[x]: continue
        nx={v for i in at[x] for v in tris[i]}; ny={v for i in at[y] for v in tris[i]}
        if y not in nx or len((nx&ny)-{x,y})!=2: continue
        ok=True
        for i in at[x]:
            t=tris[i]
            if y in t: continue
            p=[P[v] for v in t]; r=[P[y] if v==x else P[v] for v in t]; g=np.cross(p[1]-p[0],p[2]-p[0]); w=np.cross(r[1]-r[0],r[2]-r[0])
            if g@w<=.35*np.linalg.norm(g)*np.linalg.norm(w): ok=False; break
        if not ok: continue
        for i in list(at[x]):
            t=tris[i]
            if y in t:
                for v in t: at[v].discard(i)
                del tris[i]
            else: tris[i]=tuple(y if v==x else v for v in t); at[y].add(i)
        at[x]=set(); Q[y]+=Q[x]; area[y]+=area[x]; ver[y]+=1; ver[x]+=1
        for v in {v for i in at[y] for v in tris[i]}-{y}: push(v,y); push(y,v)
        if len(tris)<=goals[0]*len(T): out.append(np.array(list(tris.values()))); goals.pop(0)
    while goals: out.append(np.array(list(tris.values()))); goals.pop(0)
    return out
def humSum(a):          # the checksum of human.js
    a=a.ravel(); s=len(a)
    for i,x in enumerate(a.tolist()): s=((((s^x)&0xffffffff)*16777619)+i)&0xffffffff
    return s

def tris5(L,k):          # humTris of human.js
    a=L.h['a'][k]; n=a['c']; b=L.b[a['o']:a['o']+a['b']]; o=[]; E=[(0,0)]*16; V=[0]*16; st=[n//3,0,0,0]
    def get(c):
        if c<14: return V[(st[2]-1-c)&15]
        if c==14: st[3]+=1
        else:
            x=s=0
            while True:
                q=b[st[0]]; st[0]+=1; x|=(q&127)<<s; s+=7
                if q<=127: break
            st[3]+=-((x+1)>>1) if x&1 else x>>1
        V[st[2]&15]=st[3]; st[2]+=1; return st[3]
    def edge(p,q): E[st[1]&15]=(p,q); st[1]+=1
    for i in range(n//3):
        q=b[i]; w=q>>4
        if w<15: x,y=E[(st[1]-1-w)&15]; z=get(q&15)
        else: h=b[st[0]]; st[0]+=1; x=get(q&15); y=get(h>>4); z=get(h&15); edge(y,x)
        edge(z,y); edge(x,z); o.append((x,y,z))
    return np.array(o)
if __name__=='__main__':
    L=F(A+'lod_60.json'); S=F(A+'shared.json'); K=Pack(sum={}); ks={}
    for key,p in WHO.items():
        f=F(f'new/{key}.json'); g=F(A+p['host']+'.json'); host=g.meta['key']; H=p['h']
        for n in ('body','star','mouth','kit','gear'):
            I=(f.raw('idx') if n=='body' else f.raw(n+'_i')).reshape(-1,3).astype(int); P=f.num(n+'_p')*2; N=f.raw(n+'_n')[:,:3]/127.
            if n in('kit','gear'):
                R=[tris5(L,f'{host}_{n}_{l}') for l in (1,3,2)]; assert max(r.max() for r in R)<len(P)
                if n=='gear': cut=f.meta['fx']['eye'][1]-.07; R=[r[~(P[r][:,:,1]>2*cut).any(1)] for r in R]
            elif n=='mouth': R=thin(P,N,np.zeros((len(P),2)),I,(.25,.12,.06))
            else: U=S.num('uv') if n=='body' else f.num('star_uv'); R=thin(P,N,U*(1 if n=='star' else .5),I,(.36,.18,.10) if n=='body' else (.16,.11,.08))
            print(key,n,len(I),[len(r) for r in R],flush=True); ks[f'{key}_{n}']=humSum(f.raw(n+'_p'))
            for l,r in zip((1,3,2),R): K.add(f'{key}_{n}_{l}',r,'u2',1)
    K.h['meta']['sum']=ks; print(K.save('new/lod_new_1.json'))
