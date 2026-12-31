"""Puts a head model of assets/heads on the body of a player the game already has, with the game's own tools (stars.py, starface.py), but without the MakeHuman data:
the body, its face and how that face moves are read from the player's file."""
import sys,os,json,numpy as np
GAME=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../..')); sys.path[:0]=[os.path.dirname(os.path.abspath(__file__)),GAME+'/tools/human']
from PIL import Image
from scipy.spatial import cKDTree
import cloth,face,skin,stars,starface,headfill
from cloth import sm
from people import Part
from pack import Pack,weights8
from gd import F
import rays; from marks import MARK
A=GAME+'/assets/human/'; HEADS=GAME+'/assets/heads'
stars.caster=rays.Caster; starface.MARK.update(MARK)
stars.FIT.update(jokic=dict(eye=.03,chin=-1.06,top=1.0,ze=.80,cut=(-1.26,-1.11),m=.1135),lebron=dict(eye=.015,chin=-1.07,top=1.05,ze=.78,cut=(-1.26,-1.11),m=.1130),durant=dict(eye=.02,chin=-1.08,top=1.03,ze=.77,cut=(-1.26,-1.11),m=.1115))
WHO=dict(jokic=dict(name='约基奇',host='heqing_22',h=2.09,skin=['light1','light3',.2],hair='#5a4632'),
         lebron=dict(name='詹姆斯',host='maxiao_22',h=2.06,skin=['dark','light1',.30],hair='#120d0a'),
         durant=dict(name='杜兰特',host='gaoxiang_22',h=2.08,skin=['dark','light1',.30],hair='#120d0a'))
S=F(A+'shared.json')
def dense(si,sw): w=np.zeros((len(si),66)); np.add.at(w,(np.arange(len(si))[:,None],si.astype(int)),sw/255.); return w
class Body:
    """the parts of `Person` that stars.py and starface.py ask for"""
    def __init__(s,f,H):
        s.f=f; s.H=H; s.s=1.; s.v=f.num('body_p')*H; s.hv=s.v.copy(); s.n=f.raw('body_n')[:,:3]/127.; s.n/=np.maximum(np.linalg.norm(s.n,axis=1),1e-9)[:,None]; s.uv=S.num('uv'); s.w=dense(S.raw('si'),S.raw('sw')); s.t=S.raw(f.meta['index']).reshape(-1,3).astype(int); s.bt=s.t; s.seat=None
        s.m=type('M',(),dict(bodyv=np.arange(len(s.v))))
        fx=f.raw('fx').reshape(len(f.meta['fx']['names'])*6,-1).astype(np.int64); fx=((np.cumsum(fx,1)+128)%256-128).reshape(7,6,-1).transpose(2,0,1).astype(float); far=np.array(f.meta['fx']['far'])[None,:,None]
        D=np.concatenate([np.zeros((1,7,6)),np.concatenate([fx[:,:,:3]/127*far*H,fx[:,:,3:]/127*1.6],2)]); s.d=D[f.raw('body_x').ravel()][:,:,:3]; s.md=D[f.raw('mouth_x').ravel()][:,:,:3]; s.mv=f.num('mouth_p')*H
        e=np.array(f.meta['fx']['eye'])*H; mid=(np.abs(s.v[:,0])<.006)&(s.v[:,2]>e[2]-.06)&(s.v[:,1]<e[1]-.05)&(s.v[:,1]>e[1]-.17)
        q=s.v[mid]; c=(s.n[mid][:,1]<-.87)&(s.d[mid][:,3,1]<-.010)&(q[:,1]<e[1]-.105); chin=q[c][q[c][:,2].argmax()]; top=f.meta['headtop']*H
        op=s.md[:,3,1]; s.L=dict(eye=e,chin=chin,mouth=np.array([0,0,0.]),top=np.array([0,top,0]),k=(top-chin[1])/.261); u=np.array([0,1,2]); m=(np.abs(s.v[:,0])<.004)&(s.v[:,2]>e[2])&(s.v[:,1]<e[1]-.045)&(s.v[:,1]>chin[1]+.02); y=s.v[m][:,1]; o=np.argsort(y); y=y[o]; j=np.diff(s.d[m][o][:,3,1]).argmax(); s.L['mouth']=np.array([0,(y[j]+y[j+1])/2,s.v[m][:,2].max()])
        print('landmarks',{k:np.round(v,4).tolist() for k,v in s.L.items()})
    @property
    def bv(s): return s.v
    def settle(s): s.v=s.hv.copy()
    def body(s): return Part('body',s.v,s.n,s.uv,s.w,s.t)
    def N(s,x): return x
skin.landmarks=lambda P:P.L
MOUTH=lambda P:Part('mouth',P.mv.copy(),P.f.raw('mouth_n')[:,:3]/127.,np.zeros((len(P.mv),2)),dense(P.f.raw('mouth_si'),P.f.raw('mouth_sw')),P.f.raw('mouth_i').reshape(-1,3).astype(int),col=P.f.raw('mouth_c')/255.,ao=np.maximum(P.f.raw('mouth_n')[:,3],0)/127.)
face.mouth=MOUTH; face.shapes=lambda P:list(range(7)); face.mouth_at=lambda P,y:P.mv+(P.md[:,y] if isinstance(y,int) else 0)
src=open(GAME+'/tools/human/starface.py').read(); i=src.index('class Donor'); j=src.index('def rig(',i); d=src[i:j]          # the same reading of lids and lips, with the movement from the file
a=d.index("t = tri(m.bq)"); b=d.index("O = type(",a); d=d[:a]+"t = P.t; v = P.v; n = P.n; self.d = P.d; "+d[b:]; exec(compile(d,'Donor','exec'),starface.__dict__)
SK={'dark':'skin_dark.jpg','light1':'skin_light1_49.jpg','light3':'skin_light3_49.jpg','mid1':'skin_mid1_49.jpg'}
def tex(k): return (np.asarray(Image.open(A+SK[k]).convert('RGB'))/255.)**2.2
def make(key,dst):
    p=WHO[key]; f=F(A+p['host']+'.json'); H=p['h']; P=Body(f,H); t0=P.t; stars.meet(P,key,HEADS); a,b=tex(p['skin'][0]),tex(p['skin'][1])
    if a.shape!=b.shape:
        h=min(a.shape[0],b.shape[0]); rs=lambda q:q[::q.shape[0]//h,::q.shape[1]//h]; a,b=rs(a),rs(b)
    q,tone,cut=stars.head(P,key,HEADS,(a,b,p['skin'][2])); 
    if key!='jokic':          # his beard hides the front of the neck in the picture: the skin at its sides and back instead
        im=np.asarray(Image.open(f'{HEADS}/{key}_head.jpg').convert('RGB'))/255.; h=cut['cut'](q.v)*cut['s']; m=(h>.012)&(h<.045); px=skin.lin(im[np.clip(((1-q.uv[m,1])*1024).astype(int),0,1023),np.clip((q.uv[m,0]*1024).astype(int),0,1023)]); l=px.mean(1); tone=np.median(px[l>np.percentile(l,40)],0)
    B=P.body(); hb=cut['cut'](P.v); print('tone',tone.round(3),'unit',cut['s'],'cut height',(P.seat[1][1]+stars.FIT[key]['cut'][1]*cut['s'])/H)
    kit=(f.num('kit_p')*H,f.raw('kit_i').reshape(-1,3).astype(int)); gp=f.num('gear_p')*H; gt=f.raw('gear_i').reshape(-1,3).astype(int); gt=gt[~(gp[gt][:,:,1]>P.L['chin'][1]-.05).any(1)]; gear=(gp,gt)          # a headband was made for his old hair
    ao=rays.occlusion(q.v,q.n,[(P.v,t0[(hb[t0]<.05).all(1)]),kit,gear,(q.v,q.t)],48); bao=np.maximum(f.raw('body_n')[:,3],0)/127.; base,bb=q.tag['base']; ao=ao*(1-q.tag['soft'])+(bao[base]*bb).sum(1)*q.tag['soft']
    c=dict(body=B,star=q); import importlib
    under,gone=beneath(c,hb); t=t0[~(gone[t0].all(1)|(hb[t0]>.6).any(1))]; t=t[(hb[t]<-.4).any(1)|stars.outside(B,t)]
    t=t[~((hb[t]>.10).all(1)&(P.v[t][:,:,2].mean(1)>P.L['chin'][2]-.075))]          # his own chin came out through the new one when the mouth opened
    bv=P.v-B.n*under[:,None]
    star,ao,mouth,D,X=starface.rig(P,q,ao,key,HEADS)
    if key=='lebron': D[:,3]*=.45; mouth.v=mouth.v-[0,.001,.006]          # he smiles in the picture, with his teeth painted on: the modelled ones stay well behind them
    ref=F(A+'sga.json').meta; M=dict(ref); M.update(key=key,name=p['name'],h=H,skin=p['skin'],tint=(tone/skin.REF).round(4).tolist(),beard=[0,0],mask=False,haircol=p['hair'],hair='photo',strips=None,scalp=0,star=key,shoe=f.meta['shoe'],index=f.meta['index'],headtop=float(q.v[:,1].max()/H)); M.pop('fx')
    K=Pack(**M); keep=lambda n:raw_copy(K,f,n)
    for n in ('bind','rest','tq','faxis','tip'): keep(n)
    def geo(n,v,nr,o): K.add(n+'_p',v/H,'i2',3,1.1); K.add(n+'_n',np.concatenate([nr,o[:,None]],1),'i1',4,1.0)
    geo('body',bv,B.n,bao); K.add('idx',t,'u2',1); keep('body_c')
    D=D.copy(); D[:,:,:3]/=H; far=np.abs(D[:,:,:3]).max((0,2)); K.h['meta']['fx']=dict(n=len(D),names=starface.NAMES,far=far.round(6).tolist(),eye=(P.seat[2]['eye']/H).round(6).tolist()); q8=np.round(np.concatenate([D[:,:,:3]/far[None,:,None]*127,np.round(D[:,:,3:]/1.6*127/4)*4],2)).clip(-127,127).astype(np.int8).transpose(1,2,0); K.add('fx',np.diff(q8,axis=2,prepend=np.int8(0)),'i1'); [K.add(n+'_x',x,'u2',1) for n,x in X.items()]
    for n in ('kit_p','kit_n','kit_si','kit_sw','kit_i','kit_uv','kit_k','gear_p','gear_n','gear_si','gear_sw'): keep(n)
    K.add('gear_i',gt,'u2',1); keep('gear_uv'); keep('gear_c')
    for n,g,o in (('star',star,ao),('mouth',mouth,mouth.tag['ao'])):
        geo(n,g.v,g.n,o); i,x=weights8(g.w); K.add(n+'_si',i,'u1',4); K.add(n+'_sw',x,'u1',4); K.add(n+'_i',g.t,'u2',1)
        if n=='star': K.add('star_uv',g.uv,'u2',2,1.0); K.add('star_f',np.clip(np.concatenate([g.tag['own']/2,g.tag['fade'][:,None]],1),0,1),'u1',4,1.0)
        else: K.add('mouth_c',g.tag['col'],'u1',4,1.0)
    print(key,K.save(f'{dst}/{key}.json'),'body tris',len(t),'star',len(star.v),len(star.t)); headfill.write(f'{HEADS}/{key}_head.jpg',f'{dst}/head_{key}.jpg')
def raw_copy(K,f,n):
    a=f.h['a'][n]; K.add(n,f.raw(n),{'Int8':'i1','Uint8':'u1','Int16':'i2','Uint16':'u2','Float32':'f4'}[a['t']],a['n'])
    if 's' in a: K.h['a'][n]['s']=a['s']
s=open(GAME+'/tools/human/build.py').read(); i=s.index('def beneath('); exec(compile(s[i:s.index('def split_of(')],'beneath','exec'))
if __name__=='__main__':
    os.makedirs(sys.argv[1],exist_ok=True)
    for k in (sys.argv[2].split(',') if len(sys.argv)>2 else WHO): make(k,sys.argv[1])
