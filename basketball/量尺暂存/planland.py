# planland.py tag v0 v1 a0 a1 [n] : steps that come down while he pushes: where the ball lands against the hip joint (cm), what the plan was made of
import sys,json,glob,math
import numpy as np
sys.path.insert(0,'/tmp/h'); from accph import feats,stance,steps
tag=sys.argv[1]; v0,v1,a0,a1=map(float,sys.argv[2:6]); N=int(sys.argv[6]) if len(sys.argv)>6 else 12; O=[]
for fn in sorted(glob.glob(f'/tmp/h/r/ld_{tag}_*.json')):
    for nm,A in json.load(open(fn)).items():
        if nm.endswith('#') or len(A[0])<20: continue
        i=0
        while i<len(A):
            j=i+1
            while j<len(A) and A[j][0]==A[j-1][0]+1 and A[j][1]==A[j-1][1]: j+=1
            if j-i>30:
                Q=A[i:j]; P,X=feats([r[16] for r in Q]); vx=np.array([r[9] for r in Q]); vz=np.array([r[10] for r in Q]); V=np.hypot(vx,vz); on=stance(P)
                for s in (0,1):
                    for t,k in steps(on[s]):
                        if t!='d' or k<14 or k>len(Q)-10: continue
                        if any(Q[z][2]!='idle' or Q[z][3] or Q[z][5]!=1 for z in range(k-8,k+7)): continue
                        v=V[k-4:k+4].mean(); a=(V[k+6]-V[k-6])*5; yw=Q[k][13]; fw=(math.cos(yw)*vz[k]+math.sin(yw)*vx[k])/max(V[k],.1)
                        if fw<.8 or not v0<=v<v1 or not a0<=a<a1: continue
                        d=np.array([vx[k],vz[k]])/V[k]; b=lambda z:(np.array([P[z,4+4*s,0]-P[z,1+4*s,0],P[z,4+4*s,2]-P[z,1+4*s,2]])@d)*100
                        q=Q[k-1][18]; f=q[10*s:10*s+10] if q else [0]*10; hp=np.array([P[k,1+4*s,0],P[k,1+4*s,2]])
                        ld=np.array(f[0:2])-hp; x0=np.array(f[2:4])-hp; u=np.array(f[4:6]); lf=k
                        while lf>1 and not on[s][lf-1]: lf-=1
                        O.append((b(k),v,a,Q[k][6],Q[k][7],Q[k][8],ld@d*100,x0@d*100,u@d*100,f[6],f[7],(k-lf)/60,V[lf],fn.split(f'ld_{tag}_')[1][:-5],nm,Q[k][0]/60,Q[k][4]))
            i=j
O.sort(); M=np.array([[o[0],o[1],o[2],o[4],o[5],o[6],o[7],o[8],o[9],o[11],o[12]] for o in O]); print(len(O),'middle: lands %.0f v %.1f a %.1f T %.2f D %.2f | plan (foot against the hip now) %.0f, its hips %.0f, shift %.0f, push planned %.1f | in the air %.2f s, speed at lift-off %.1f'%tuple(np.median(M,axis=0)))
for o in O[::max(1,len(O)//N)]: print('lands %4.0f v %.1f a %4.1f %s T %.2f D %.2f | plan %4.0f its hips %4.0f shift %4.0f push %4.1f cu %.1f | air %.2f from v %.1f | %s %s %.2f %s'%(*o[:-1],'ball' if o[-1] else ''))
