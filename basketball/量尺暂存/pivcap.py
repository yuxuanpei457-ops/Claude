import json,math
D=json.load(open('/tmp/h/r/cap.json')); wr=lambda a: math.atan2(math.sin(a),math.cos(a)); S=[]
for T in D:
    F=T['FR']; n=len(F)
    for s in (0,1):
        o=10+15*s
        def g(f): e=F[f]; return e[o+9],e[o+10],e[o+11],e[o+12],e[o+13],e[o+14]
        def mv(f):
            if f+1>=n: return 9
            a,b=F[f],F[f+1]; A,B=g(f),g(f+1); w=(a[5]+b[5])/2
            x=(B[0]-A[0])*30+(a[3]+b[3])/2; z=(B[2]-A[2])*30+(a[4]+b[4])/2
            return math.hypot(x+w*A[2],z-w*A[0])
        on=[mv(f)<1.6 and g(f)[1]+F[f][6]*.98<.10 for f in range(n)]; a=-1
        for f in range(1,n):
            if on[f] and not on[f-1]: a=f
            if not on[f] and on[f-1] and a>0:
                b=f-1; m=b-a
                if m>=3 and m<45 and a>1 and b<n-3:
                    fy=[F[k][2]+math.atan2(g(k)[3],g(k)[5]) for k in range(a,b+1)]; up=[math.degrees(math.asin(max(-1,min(1,-g(k)[4])))) for k in range(a,b+1)]; by=[F[k][2] for k in range(a,b+1)]; V=[math.hypot(F[k][3],F[k][4]) for k in range(a,b+1)]; pa=[F[k][2]+math.atan2(F[k][3],F[k][4]) for k in range(a,b+1)]
                    S.append(dict(tag=T['tag'],nm=T['nm'],s=s,a=a,b=b,fy=fy,up=up,by=by,V=V,pa=pa))
                a=-1
print(len(S),'stances')
deg=math.degrees
def bins(L,nm):
    if len(L)<5: print(nm,len(L)); return
    # by the height of the heel: how much of the body's turn the foot takes along
    B=[(-90,10),(10,25),(25,40),(40,55),(55,90)]; out=[]
    for lo,hi in B:
        sx=sy=n=0; xx=xy=0
        for q in L:
            for k in range(len(q['fy'])-1):
                u=(q['up'][k]+q['up'][k+1])/2
                if lo<=u<hi:
                    db=wr(q['by'][k+1]-q['by'][k]); df=wr(q['fy'][k+1]-q['fy'][k]); xx+=db*db; xy+=db*df; n+=1; sx+=abs(db); sy+=abs(df)
        out.append('%d..%d n%4d share %.2f |body| %.0f |foot| %.0f d/s'%(lo,hi,n,xy/xx if xx else 0,deg(sx/n)*30 if n else 0,deg(sy/n)*30 if n else 0))
    print(nm,len(L)); print('   '+'\n   '.join(out))
big=lambda q:abs(wr(q['by'][-1]-q['by'][0]))>math.radians(20)
bins([q for q in S if big(q) and q['V'][-1]>1.2],'body turns >20 while it stands, moving')
bins([q for q in S if big(q) and q['V'][-1]<=1.2],'body turns >20 while it stands, slow')
bins([q for q in S if not big(q) and q['V'][-1]>1.2],'body turns less, moving')
# mean curve for turning ones over the last frames before lifting: relative angle foot-path, foot-body
def back(L,nm):
    print(nm,len(L)); 
    for k in range(12,-1,-1):
        A=[q for q in L if len(q['fy'])>k]
        if len(A)<5: continue
        j=-1-k; sg=[math.copysign(1,wr(q['by'][-1]-q['by'][0])) for q in A]
        md=lambda v: sorted(v)[len(v)//2]
        print('  -%2d n %3d heel %3.0f foot-body %4.0f foot-path %4.0f (in the sense of the turn) foot turned to go %4.0f body to go %4.0f path to go %4.0f'%(k,len(A),md([q['up'][j] for q in A]),md([s*deg(wr(q['fy'][j]-q['by'][j])) for s,q in zip(sg,A)]),md([s*deg(wr(q['fy'][j]-q['pa'][j])) for s,q in zip(sg,A)]),md([s*deg(wr(q['fy'][-1]-q['fy'][j])) for s,q in zip(sg,A)]),md([s*deg(wr(q['by'][-1]-q['by'][j])) for s,q in zip(sg,A)]),md([s*deg(wr(q['pa'][-1]-q['pa'][j])) for s,q in zip(sg,A)])))
back([q for q in S if abs(wr(q['by'][-1]-q['by'][0]))>math.radians(30) and q['V'][-1]>1.5],'turning >30, leaving at >1.5 m/s')
