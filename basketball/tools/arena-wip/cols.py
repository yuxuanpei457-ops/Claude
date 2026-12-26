# cols.py out.jpg frac_top frac_bottom files... : the same strip of several pictures one below the other
import sys
from PIL import Image, ImageDraw
out,t,b=sys.argv[1],float(sys.argv[2]),float(sys.argv[3]); L=sys.argv[4:]
I=[Image.open(f).convert('RGB') for f in L]; W,H=I[0].size; h=int(H*b)-int(H*t); S=Image.new('RGB',(W,(h+4)*len(L)))
for i,(a,f) in enumerate(zip(I,L)): S.paste(a.crop((0,int(H*t),W,int(H*t)+h)),(0,i*(h+4))); ImageDraw.Draw(S).text((6,i*(h+4)+4),f,fill=(255,255,0))
S.save(out,quality=90); print(S.size)
