import re,sys
p='/home/user/Claude/basketball/'
def sub(f,a,b,n=1):
    s=open(p+f,encoding='utf8').read(); c=s.count(a)
    if c!=n: print('!!',f,c,a[:90]); sys.exit(1)
    open(p+f,'w',encoding='utf8').write(s.replace(a,b))
# what they wear
sub('arena.js',"""// What they wear: more than half of the hall in the colours of the home side, the others quiet: dark blue, black, grey, denim, sand. A loud colour now and then. At the court, evening dress
const FAN_HOME=['#a3182a','#c4202f','#8c1424','#b51d2e','#f1eee8','#ece9e3','#17181c','#7a1a26','#c4202f'], FAN_WEAR=['#ece9e3','#dfe4ea','#23262d','#17181c','#22304e','#2c3f63','#4a6fa0','#8fa9c4','#8f9299','#5b6068','#b4b8b2','#6c7252','#4c3a30','#3c4452','#a3182a','#7c2a38'], FAN_LOUD=['#d09a1e','#23695f','#6b4a80','#c2501c','#3f6b48','#2a5a9c','#9c3f5c'], FAN_VIP=['#17181c','#f1eee8','#1c2f58','#7a1a26','#12473a','#7e3418','#c4202f','#f2f3f5','#3d2a5c','#0f4a5c','#c99a1c','#2f57a0','#c9d6e6','#f1eee8'],""",
"""// What they wear: it is a night of the play-offs, and the house has asked for red. Nearly three of four have come in it, in the shirts of several years; the others are quiet: black, dark blue, grey, brown. White is rare, a loud colour
// more so: from the court the stands are one red wall, and not confetti. At the court, evening dress
const FAN_HOME=['#ab1a2c','#b81f31','#8f1525','#ab1a2c','#76121f','#b81f31','#8f1525','#ab1a2c','#e9e3d8','#17181c'], FAN_WEAR=['#23262d','#17181c','#22304e','#2c3f63','#3c4452','#5b6068','#4c3a30','#5d6248','#8b8e94','#c9c3b6','#7c2a38','#8f1525','#46648c'], FAN_LOUD=['#c08a1c','#23695f','#5d4270','#b04a1c','#34597f'], FAN_VIP=['#17181c','#e8e2d6','#1c2f58','#7a1a26','#12473a','#5e2a18','#a81b2d','#23262e','#3d2a5c','#0f4a5c','#b78a2a','#17181c','#8f1525','#cfc7b8'],""")
sub('arena.js',"""shirt=pick(who===13?FOLK_SUIT:vip?FAN_VIP:guest?FAN_AWAY:r()<(PRINT[who]?.06:.20)?FAN_LOUD:r()<(PRINT[who]?.82:.42)?FAN_HOME:FAN_WEAR)""",
"""shirt=pick(who===13?FOLK_SUIT:vip?FAN_VIP:guest?FAN_AWAY:r()<(PRINT[who]?.015:.07)?FAN_LOUD:r()<(PRINT[who]?.94:.74)?FAN_HOME:FAN_WEAR)""")
sub('arena.js',"""  return {i,way,shirt,hold,guest,s:""","""  const u=r(), under=VEST[who]?u<.18?0:u<.62?1:u<.88?2:3:0;   // under his jersey
  return {i,way,shirt,hold,guest,under,s:""")
sub('arena.js',"""o.i+16*o.hold+(o.guest?256:0),vip?""","""o.i+16*o.hold+(o.guest?256:0)+512*o.under,vip?""")
# the pictures
sub('arena.js',"""guest=step(255.5,iA.x)""","""guest=step(255.5,mod(iA.x,512.))""")
sub('arena.js',"""// position: x and height in the picture, z: 0 body, 1 head, 2 what he holds up. iP: place, facing. iA: number of the person + 16 x what he holds up + 256 for a guest,""","""// position: x and height in the picture, z: 0 body, 1 head, 2 what he holds up. iP: place, facing. iA: number of the person + 16 x what he holds up + 256 for a guest + 512 x what he wears under his jersey,""")
sub('arena.js',"""varying vec3 vT,vB,vH; varying float vS,vL,vD;""","""varying vec3 vT,vB,vH,vW; varying float vS,vL,vD;""",2)
sub('arena.js',"""  vT=iT.rgb; vB=iL.rgb; {""","""  vT=iT.rgb; vB=iL.rgb; vW=under(floor(iA.x/512.)); {""")
sub('arena.js',"""a*=a; a*=mix(vec3(1.),vT,k.r)*""","""a*=a; a*=mix(vec3(1.),vW,(1.-max(max(k.r,k.g),max(k.b,k.a)))*smoothstep(.10,.30,min(a.r,min(a.g,a.b)))); a*=mix(vec3(1.),vT,k.r)*""")
# the bodies
sub('crowd.js',"""vec3(1.,.96,.90),smoothstep(.50,.72,h)); }';""","""vec3(1.,.96,.90),smoothstep(.50,.72,h)); } vec3 under(float k){ return k<.5?vec3(1.):k<1.5?vec3(.46,.022,.040):k<2.5?vec3(.060,.064,.078):vec3(.30,.31,.34); }';   // under: the shirt below a jersey is white in the pictures; as it is, red, black, grey""")
sub('crowd.js',"""vTint=aW.w<.5?vec3(1.):aW.w<1.5?iTint.rgb""","""vTint=aW.w<.5?
#if defined(MIEN)&&!defined(BAKE)
    under(iLow.w)
#else
    vec3(1.)
#endif
    :aW.w<1.5?iTint.rgb""")
sub('crowd.js',"""a*=mix(vec3(1.),vTint*crowdFold(a.g),w);   // the soft shadows are in the picture, only the turn of the body towards the lamps is left to do
#endif""","""
#if defined(MIEN)&&!defined(BAKE)
  if(vFlag<.5) a*=mix(vec3(1.),vTint,smoothstep(.10,.30,min(a.r,min(a.g,a.b)))); else
#endif
  a*=mix(vec3(1.),vTint*crowdFold(a.g),w);   // the soft shadows are in the picture, only the turn of the body towards the lamps is left to do
#endif""")
sub('crowd.js',"""const PRINT={""","""const VEST={8:1,16:1,18:1};   // a jersey over a shirt
const PRINT={""")
sub('courtside.js',"""f.guest=w16>255;""","""f.guest=w16%512>255;""")
sub('courtside.js',"""dim*2,own?(way===2?.5:0):.7, d,e,g,1]); }""","""dim*2,own?(way===2?.5:0):.7, d,e,g,f.o.under]); }""")
