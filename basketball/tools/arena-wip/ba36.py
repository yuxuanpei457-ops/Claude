from PIL import Image, ImageDraw, ImageFont
O='/tmp/w/out/'; font=ImageFont.truetype('/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc',30)
W=960; g=6; ims=[]
def add(a,b):
    A,B=[Image.open(O+x).convert('RGB') for x in (a,b)]
    h=int(A.size[1]*W/A.size[0]); ims.append((A.resize((W,h),Image.LANCZOS),B.resize((W,h),Image.LANCZOS),h))
add('ft0_13.2.png','ftN0_13.2.png'); add('ft1_13.2.png','ftN1_13.2.png'); add('nmO_11.9.png','nmN_11.9.png'); add('hsO_0.png','hs_0.png')
H=48+sum(h+g for *_,h in ims); o=Image.new('RGB',(2*W+g,H),(12,13,18)); d=ImageDraw.Draw(o); d.text((14,8),'改之前',font=font,fill=(200,205,215)); d.text((W+g+14,8),'这一批',font=font,fill=(255,205,110)); y=48
for A,B,h in ims: o.paste(A,(0,y)); o.paste(B,(W+g,y)); y+=h+g
o.save('/tmp/w/out/ba36.jpg',quality=88); print(o.size)
