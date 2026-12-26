import json,sys
C=json.load(open('/tmp/h/r/fyaw_%s.json'%(sys.argv[2] if len(sys.argv)>2 else sys.argv[1])))['C']; A=json.load(open('/tmp/h/r/fyaw_%s.json'%sys.argv[1]))['A']
def q(L,k,p): s=sorted(abs(e[k]) for e in L); return s[min(len(s)-1,int(len(s)*p))]
def line(n,L):
    if len(L)<4: print('%-44s n %d'%(n,len(L))); return
    print('%-44s n %4d | off the path landing %3.0f (90%%: %3.0f) leaving %3.0f (90%%: %3.0f) >40: %2.0f%% | turned on the ball %3.0f (90%%: %3.0f) >20: %2.0f%% | body turned %3.0f path %3.0f | faces off path %3.0f | heel up %3.0f'%(n,len(L),q(L,'land',.5),q(L,'land',.9),q(L,'leave',.5),q(L,'leave',.9),100*sum(abs(e['leave'])>40 for e in L)/len(L),q(L,'turn',.5),q(L,'turn',.9),100*sum(abs(e['turn'])>20 for e in L)/len(L),q(L,'body',.5),q(L,'path',.5),q(L,'face',.5),sorted(e['up'] for e in L)[len(L)//2]))
for nm,f in (('faces where he goes (<35)',lambda e:abs(e['face'])<35),('faces 35-70 off',lambda e:35<=abs(e['face'])<70),('faces 70-110 off',lambda e:70<=abs(e['face'])<110),('faces >110 off',lambda e:abs(e['face'])>=110)):
    for v0,v1 in ((1.2,2.6),(2.6,8)):
        g=lambda e:f(e) and v0<=e['v']<v1
        line('real %s v %.1f-%.1f'%(nm,v0,v1),[e for e in C if g(e)]); line('game %s v %.1f-%.1f'%(nm,v0,v1),[e for e in A if g(e)])
print()
for nm,f in (('landed >40 off the path, faces <35',lambda e:abs(e['land'])>40 and abs(e['face'])<35),('path turned >35 while it stood, faces <50',lambda e:abs(e['path'])>35 and abs(e['face'])<50)):
    line('real '+nm,[e for e in C if f(e)]); line('game '+nm,[e for e in A if f(e)])
