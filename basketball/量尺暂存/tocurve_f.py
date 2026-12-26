import numpy as np
def knee(P,s): 
    a=P[:,2+4*s]-P[:,1+4*s]; b=P[:,3+4*s]-P[:,2+4*s]; c=(a*b).sum(1)/np.linalg.norm(a,axis=1)/np.linalg.norm(b,axis=1); return np.degrees(np.arccos(np.clip(c,-1,1)))
def leg(P,s): return np.linalg.norm(P[:,3+4*s]-P[:,1+4*s],axis=1)/(np.linalg.norm(P[:,2+4*s]-P[:,1+4*s],axis=1)+np.linalg.norm(P[:,3+4*s]-P[:,2+4*s],axis=1))
