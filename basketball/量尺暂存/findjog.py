import json,glob,math,sys
tag,v0,v1=sys.argv[1],float(sys.argv[2]),float(sys.argv[3]); out=[]
for fn in sorted(glob.glob(f'/tmp/h/r/ld_{tag}_*.json')):
    for nm,A in json.load(open(fn)).items():
        if nm.endswith('#'): continue
        i=0
        while i<len(A):
            j=i
            while j<len(A) and A[j][2]=='idle' and A[j][3]==0 and A[j][5]==1 and A[j][6][1]=='F' and v0<=math.hypot(A[j][9],A[j][10])<v1 and abs((A[j][11]*A[j][9]+A[j][12]*A[j][10])/max(.1,math.hypot(A[j][9],A[j][10])))<1.6 and (j==i or A[j][0]==A[j-1][0]+1): j+=1
            if j-i>45: out.append((j-i,fn.split(f'ld_{tag}_')[1][:-5],nm,A[i][0]/60,A[j-1][0]/60,A[i][6],A[i][4]))
            i=max(j,i+1)
out.sort(reverse=True)
for o in out[:14]: print(o)
