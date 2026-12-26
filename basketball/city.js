// The arena from outside. A game that is begun from the menu opens high over the town, at the hour after sunset: the camera flies towards the arena, sees its wall of light, climbs and dives through the round opening
// in the roof, into the hall where the show of the lamps goes on (INTRO, look.js). Nothing is downloaded for it: a thousand houses in one net and one shader that knows the sky, the streets with their cars, the windows
// and the wall of light. A second one draws whatever only shines: beams, fireworks, the haze in the opening.
'use strict';
const CITY={use:true,test:false,T:2.7,scene:null,cam:null,U:null,way:null,A:96,B:74};   // T: how long it takes (s): so far below zero INTRO.t begins; A, B: half the length and half the width of the arena (m)
const CITY_WAY=[[0,215,84,392,4,27,0,38],[.9,170,92,312,0,26,0,39],[1.7,84,150,186,-2,37,0,46],[2.25,16,128,62,-1,42,-1,55],[2.7,0,47,5,0,6,-6,64]], CITY_END=[[-42,2,-80,-4,0,0,0],[-4,-230,-60,0,-140,-10,20]];   // s, where the camera is, what it looks at (m), lens (degrees); how fast each of them changes at the first place and at the last

function cityNet(){   // the sky, the ground, the houses and the arena, all in one. n: the way a face looks; u: metres along and up, a number of its own (with the height of the house before the point), what it is
  const P=[], N=[], U=[], I=[]; let seed=7; const rnd=()=>{ seed=(seed*16807)%2147483647; return seed/2147483647; };
  const face=(a,b,c,d,n,u,s,k)=>{ const o=P.length/3; for(const q of [a,b,c,d]){ P.push(q[0],q[1],q[2]); N.push(n[0],n[1],n[2]); } for(const q of u) U.push(q[0],q[1],s,k); I.push(o,o+1,o+2,o,o+2,o+3); };
  const box=(x,z,w,d,y0,y1,s,H)=>{ const a=w/2, b=d/2, S=H+(Math.floor(s*500)+.5)/512, h=y1; for(const [p,q,n,l] of [[[x-a,z+b],[x+a,z+b],[0,0,1],w],[[x+a,z+b],[x+a,z-b],[1,0,0],d],[[x+a,z-b],[x-a,z-b],[0,0,-1],w],[[x-a,z-b],[x-a,z+b],[-1,0,0],d]]) face([p[0],y0,p[1]],[q[0],y0,q[1]],[q[0],h,q[1]],[p[0],h,p[1]],n,[[0,y0],[l,y0],[l,h],[0,h]],S,2);
    face([x-a,h,z+b],[x+a,h,z+b],[x+a,h,z-b],[x-a,h,z-b],[0,1,0],[[-a,b],[a,b],[a,-b],[-a,-b]],S,3); };
  { const R=1; for(const [a,b,c,d] of [[[-R,-R],[R,-R],[R,R],[-R,R]]]) face([a[0],a[1],0],[b[0],b[1],0],[c[0],c[1],0],[d[0],d[1],0],[0,0,1],[a,b,c,d],0,0); }   // the sky is one leaf across the whole screen
  { const R=2600; face([-R,0,R],[R,0,R],[R,0,-R],[-R,0,-R],[0,1,0],[[0,0],[1,0],[1,1],[0,1]],0,1); }
  const {A,B}=CITY, free=(x,z,r)=>{ const e=Math.hypot(x/A,z/B); return (e-1)*Math.hypot(x,z)/e>r; };
  for(let i=-13;i<13;i++) for(let j=-19;j<6;j++){ const X=(i+.5)*104, Z=(j+.5)*84, far=Math.hypot(X,Z)>980, n=far?1:2, w=(104-26)/n, d=(84-26)/n;   // the blocks between the streets, four houses to each, farther away one
    for(let a=0;a<n;a++) for(let b=0;b<n;b++){ const x=X+(a-(n-1)/2)*w, z=Z+(b-(n-1)/2)*d; if(!free(x,z,far?0:96)||rnd()<.06) continue; const c=Math.exp(-((x+400)**2+(z+900)**2)/(2*230**2)), e=Math.exp(-((x-230)**2+(z+760)**2)/(2*140**2)), f=Math.exp(-((x+1010)**2+(z+560)**2)/(2*130**2)), r=rnd();
      let h=13+30*r*r+(z<-120?26*rnd():0)+c*(70+210*Math.pow(rnd(),1.4))+e*(40+120*rnd())+f*(30+110*rnd()); if(z>90) h=Math.min(h,34); const s=rnd(), W=w*(.70+.24*rnd()), D=d*(.70+.24*rnd()), H=Math.round(h);
      if(h>120){ const g=.62+.14*rnd(); box(x,z,W,D,0,h*g,s,900+Math.round(h*g)); box(x,z,W*.72,D*.72,h*g,h,s,H); if(rnd()<.5) box(x,z,1.6,1.6,h,h+26+20*rnd(),.5,1); } else { box(x,z,W,D,0,h,s,H); if(!far&&z>-420) for(let k=0;k<2;k++) box(x+(rnd()-.5)*W*.55,z+(rnd()-.5)*D*.55,4+7*rnd(),3+5*rnd(),h,h+2+3*rnd(),.5,1); } } }
  // the arena: rings, one over the other. y: height, k: how wide, what the strip up to the next ring is
  const L=[[0,.945,4],[9,.945,7],[10.2,1.015,5],[37,1.075,7],[38.4,1.085,6],[44,.60,6],[46.5,.225,7],[47.2,.205,0]], M=144;
  for(let r=0;r<L.length-1;r++){ const [y0,k0,k]=L[r], [y1,k1]=L[r+1]; for(let i=0;i<M;i++){ const q=[[i,k0,y0],[i+1,k0,y0],[i+1,k1,y1],[i,k1,y1]].map(([m,k,y])=>{ const t=Math.PI*(1-2*m/M); return {p:[A*k*Math.cos(t),y,B*k*Math.sin(t)],t,u:[m/M*2,y]}; }), t=(q[0].t+q[1].t)/2, dy=y1-y0, dr=(k0-k1)*(A+B)/2, l=Math.hypot(dy,dr)||1; let n=[Math.cos(t)/A*dy/l,dr/l,Math.sin(t)/B*dy/l]; const s=Math.hypot(Math.cos(t)/A,Math.sin(t)/B); n=[n[0]/s,n[1],n[2]/s]; face(q[0].p,q[1].p,q[2].p,q[3].p,n,q.map(v=>v.u),0,k); } }
  for(let i=0;i<M;i++){ const p=m=>{ const t=Math.PI*(1-2*m/M); return [A*.205*Math.cos(t),45.6,B*.205*Math.sin(t)]; }; face([0,45.6,0],p(i),p(i+1),[0,45.6,0],[0,1,0],[[0,0],[1,0],[1,0],[0,0]],0,8); }   // the opening
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('n',new THREE.Float32BufferAttribute(N,3)); g.setAttribute('u',new THREE.Float32BufferAttribute(U,4)); g.setIndex(I); return g;
}
const CITY_SKY=`uniform vec3 uDusk; vec3 sky(vec3 d){ float h=max(d.y,0.),w=max(dot(normalize(d.xz+vec2(1e-5)),uDusk.xz),0.); return mix(vec3(.016,.056,.215),vec3(.0025,.007,.040),smoothstep(0.,.55,h))+vec3(1.,.36,.09)*(w*w*w*exp(-h*14.)*.60)+vec3(.20,.085,.21)*(exp(-h*6.)*(.05+.95*w*w)*.16); }`;
const cityVS=`attribute vec3 n; attribute vec4 u; varying vec3 vP,vN; varying vec4 vU; uniform mat4 uBack;
  void main(){ vU=u; vN=n; if(u.w<.5){ vec4 q=uBack*vec4(position.xy,1.,1.); vP=q.xyz/q.w; gl_Position=vec4(position.xy,.99999,1.); return; } vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`;
const cityFS=`varying vec3 vP,vN; varying vec4 vU; uniform sampler2D tBand,tLogo,tHaze,tPane; uniform float uT; uniform vec2 uAB; uniform vec3 uFlash; ${CITY_SKY}
  float haze(vec3 V,float l,vec3 o,vec3 k){ vec3 d=V*k; o=(cameraPosition-o)*k; float q=dot(d,d),t=-dot(o,d)/q,s=sqrt(q),b=(l-t)*s,a=-t*s; return exp(-max(dot(o,o)-t*t*q,0.))*(b/sqrt(1.+b*b)-a/sqrt(1.+a*a))*.5; }   // how much of a cloud of light lies between the lens and what it sees. o: its middle, k: one by its size
  float rnd(vec2 p){ return fract(sin(dot(p,vec2(41.31,289.17)))*43758.5453); }
  float line(float x,float w,float f){ return clamp((w-abs(x))/f+.5,0.,1.)*min(1.,2.*w/f); }
  vec3 cars(float x,float z,float k,vec2 f){   // the lamps of the cars on one street: white the ones that come, red the ones that go. x: across it, z: along it, k: which street, f: how much of the street one point of the screen is
    vec3 c=vec3(0.); float sx=max(.8,f.x*.9),sz=max(1.4,f.y*.9); for(int i=0;i<4;i++){ float l=(float(i)-1.5)*3.7,s=l>0.?1.:-1.,u=(z*s+uT*(15.+5.*rnd(vec2(k,l)))+3060.)/29.,m=floor(u),o=(fract(u)-.5)*29.-(rnd(vec2(m,k*3.+l))-.5)*17.;
      c+=(exp(-(x-l)*(x-l)/(sx*sx)-o*o/(sz*sz))*1.12/(sx*sz)*step(.30,rnd(vec2(m+k*7.,l))))*(s>0.?vec3(2.2,.12,.05):vec3(2.6,2.2,1.6)); } return c; }
  vec3 band(float a,float v,float b){ vec3 c=texture2D(tBand,vec2(a,v),b).rgb; return c*c; }
  vec3 glow(float t){ t=fract(t); return mix(mix(vec3(.05,.22,1.),vec3(.62,.56,.46),smoothstep(.28,.40,t)),mix(vec3(1.,.13,.04),vec3(.05,.22,1.),smoothstep(.985,1.,t)),smoothstep(.60,.72,t)); }   // the light that this part of the wall throws on the ground
  vec3 ground(){ vec2 p=vP.xz,f=fwidth(p)+1e-3; float e=length(p/uAB),w=(e-1.)*length(p)/max(e,1e-3); vec3 c=vec3(.006,.008,.014);
    if(w<92.){ float a=atan(p.y/uAB.y,p.x/uAB.x),t=1.-a*.31830989; vec3 V=vP-cameraPosition; float up=w*-V.y/length(V.xz);   // the square round it: polished stone that shows the wall of light upside down, lines of light, people
        vec3 g=glow(t); c=vec3(.010,.013,.022)+g*(.50*exp(-w/13.)+.10*exp(-w/45.)); float in1=dot(normalize(V.xz),-normalize(p)); if(in1>0.) c+=band(t,clamp((up-10.)/27.,0.,1.),2.5)*(in1*.75*smoothstep(37.,26.,up)*smoothstep(4.,12.,up));
        float s=abs(fract(t*13.)-.5)/13.*length(p)*3.14159; c+=g*(line(s,.30,max(f.x,f.y))*(.20+1.5*smoothstep(.72,1.,fract(w*.024-uT*.6)))*smoothstep(92.,50.,w)+line(w-30.,.25,max(f.x,f.y))*.8+line(w-64.,.25,max(f.x,f.y))*.5); vec2 q=p/2.3,i=floor(q); c+=(.5+.5*rnd(i*1.7))*vec3(1.,.80,.56)*(step(.985-.13*exp(-w/20.),rnd(i))*exp(-dot(fract(q)-.5,fract(q)-.5)*20.)*.42*smoothstep(1.6,.5,max(f.x,f.y))); return c; }
    vec2 r=p/vec2(104.,84.),k=floor(r+.5),x=(r-k)*vec2(104.,84.); if(w<112.) return vec3(.012,.013,.017)+cars(w-102.,atan(p.y,p.x)*120.,3.,f.xx)+vec3(1.,.55,.22)*.035;
    vec2 b=abs(x)-9.; vec3 st=vec3(.030,.022,.018); if(b.x<0.) c=st+cars(x.x,p.y,k.x,f)*step(0.,b.y); if(b.y<0.) c=st+cars(x.y,p.x,k.y+40.,f.yx)*step(0.,b.x)+(b.x<0.?vec3(.10,.055,.022):vec3(0.));
    vec2 l1=vec2(b.x-1.,(fract(p.y/26.)-.5)*26.),l2=vec2(b.y-1.,(fract(p.x/26.)-.5)*26.); float o=max(1.1,.5*max(f.x,f.y)); c+=vec3(1.,.52,.20)*((exp(-dot(l1,l1)/44.)*step(-1.,b.y)+exp(-dot(l2,l2)/44.)*step(-1.,b.x))*.36+(exp(-dot(l1,l1)/(o*o))*step(0.,b.y)+exp(-dot(l2,l2)/(o*o))*step(0.,b.x))*1.4/(o*o)); return c; }
  vec3 wall(vec3 V,float s,float H){ vec3 R=reflect(V,vN); vec3 c=sky(vec3(R.x,max(R.y,.015),R.z))*(.10+.30*step(.45,fract(s*5.3)))+vec3(.004,.006,.012); float tall=H>899.?1.:0.; if(tall>.5) H=1e4;   // the panes mirror the sky
    vec2 q=vU.xy/vec2(2.6+2.2*step(.55,fract(s*7.3))+.6*fract(s*4.1),3.6); float i=floor(q.y),f=fwidth(q.y),office=step(.52,fract(s*11.1)),on=mix(.45+1.1*step(.35,rnd(vec2(i,s*5.))),.12+2.0*step(.42,rnd(vec2(i,s*5.)))*(.5+.5*rnd(vec2(s,i))),office);   // offices light whole floors
    vec3 w=texture2D(tPane,(q+floor(vec2(s*61.,fract(s*53.)*61.)))/64.).rgb,cold=vec3(.62,.86,1.25); on=mix(on,1.,smoothstep(.25,.9,f)); c+=w*mix(vec3(1.),cold,smoothstep(.40,.70,fract(s*9.7)))*(on*(1.1+1.5*fract(s*3.7))*smoothstep(0.,4.,vU.y)); c+=vec3(1.,.50,.18)*(.10*exp(-vU.y/10.));
    if(H>100.&&H<899.&&fract(s*13.7)>.35){ float t=H-vU.y; c+=(fract(s*17.)>.5?vec3(.10,.42,1.):fract(s*17.)>.25?vec3(1.,.16,.07):vec3(1.,.80,.50))*(smoothstep(5.5,4.5,t)*1.5+.35*exp(-t/9.)); } return c; }
  vec3 arena(vec3 V,float k){ float a=vU.x,y=vU.y; vec3 N=normalize(vN); if(k<4.5){ float f=fwidth(a*64.)+1e-4,m=abs(fract(a*64.)-.5); float d=fwidth(y)+1e-3; vec3 c=mix(vec3(1.,.50,.20)*.42,vec3(1.,.80,.55)*1.7,smoothstep(0.,8.6,y)*smoothstep(.1,.5,fract(y*.2222+.02))); c*=(.55+.45*step(.3,rnd(floor(vec2(a*16.,y*.2222)))))*(1.-.85*clamp((m-.42)/f+.5,0.,1.))*(1.-.8*line(y-4.5,.3,d)); c*=1.-.8*step(rnd(floor(vec2(a*420.,1.))),.42)*clamp((1.8-y)/d+.5,0.,1.)*smoothstep(.5,.2,fwidth(a*420.)); return c; }   // the glass of the entrances, light behind it
    if(k<5.5){ float v=(y-10.2)/26.8,t=uT*.8; vec3 c=band(a,v,0.),b=c; float ink=smoothstep(.10,.34,c.g),x=a*32.; float p=sin(x*.61-t*.7),n=sin(x*1.7+t*.9+1.7*p);   // the wall of light: the same living panels as the boards in the hall (LED_GLSL, arena.js)
        if(c.r>c.b+.02){ float f=max(.62+.28*n+.18*sin(x*4.1-t*1.9+1.3*p)-v*1.05,0.); b=c*(.84+.16*n)+vec3(1.,.20,.02)*(f*f*1.2); } else if(c.b>.05){ float s=fract(x*.115+v*.16-t*.36),q=fract(x*.052-v*.10+t*.175); s*=step(s,.98); q*=step(q,.36)*2.8; b=c*(.80+.20*p)+vec3(.008,.11,.80)*(s*s*.5)+vec3(.02,.24,.90)*(q*q*.4); }
        c=mix(b,c*1.15,ink)*1.9+vec3(.006,.007,.010); vec2 g=vec2(a*301.,y)/.62,f=fwidth(g); float z=max(f.x,f.y); g=abs(fract(g)-.5); c*=mix(1.25*smoothstep(.5,.30,max(g.x,g.y)),1.,smoothstep(.22,.55,z)); return c; }   // from close by: the single diodes
    if(k<6.5){ vec2 p=vP.xz; float e=length(p/uAB),f=fwidth(e)+1e-4,s=p.x<0.?1.:0.; vec3 R=reflect(V,N),c=sky(vec3(R.x,abs(R.y)+.02,R.z))*.20+vec3(.007,.009,.015); float r=abs(fract(atan(p.y/uAB.y,p.x/uAB.x)*7.6394+.5)-.5); c*=1.-.45*line(r,.012,fwidth(r)+1e-4);   // the roof: dark metal, rings of light, both emblems
        c+=vec3(.55,.78,1.)*(1.3*line(e-1.055,.0035,f)+.9*line(e-.66,.0025,f)*step(.5,fract(e*0.+atan(p.y,p.x)*9.549+uT*.6))+1.1*line(e-.27,.003,f)); vec2 l=(p-vec2(s>.5?-50.:50.,0.))/23.; float d=dot(l,l); if(d<1.){ vec3 q=texture2D(tLogo,vec2(.25+.5*s+l.x*.241,.5-l.y*.482)).rgb; c=mix(c,q*q*1.5+.004,clamp((1.-d)/fwidth(d)*.5,0.,1.)); }
        { float v=(1.045-e)/.15; if(v>0.&&v<1.){ vec3 q=band(vU.x*2.,v,0.); c=mix(c,q*1.35+vec3(.004,.005,.008),line(v-.5,.47,fwidth(v)+1e-4)); } } c+=vec3(.42,.66,1.)*(.55*exp(-max(e-.21,0.)*13.)); return c; }   // a second band of moving pictures lies on the roof, along its edge
    if(k<7.5) return vec3(.70,.88,1.)*1.9; float n=texture2D(tHaze,vP.xz*.021+uT*.03).r; return mix(vec3(.32,.56,1.),vec3(1.,.95,.90),smoothstep(1.,.1,a))*(1.1+.9*n); }
  void main(){ float k=vU.w; vec3 V=vP-(k<.5?vec3(0.):cameraPosition),c; float l=length(V); V/=l;
    if(k<.5){ c=sky(V); float h=max(V.y,0.); if(h>.004){ vec2 q=V.xz/(h+.10); float n=texture2D(tHaze,q*.055+uT*.0012).r*.62+texture2D(tHaze,q.yx*.17+.3).r*.38,w=max(dot(normalize(V.xz),uDusk.xz),0.); c=mix(c,vec3(.020,.030,.080)+vec3(.80,.24,.12)*(w*w*exp(-h*5.)*.75),smoothstep(.50,.80,n)*.62*smoothstep(.004,.06,h)*smoothstep(.75,.25,h)); } }
    else { c=k<1.5?ground():k<2.5?wall(V,(floor(fract(vU.z)*512.)+.5)/512.,floor(vU.z)):k<3.5?vec3(.010,.013,.024)+sky(vec3(V.x,.4,V.z))*.10+vec3(1.,.05,.02)*(step(95.,mod(floor(vU.z),900.))*3.*exp(-dot(vU.xy,vU.xy)/5.)*(.35+.65*step(.5,fract(uT*.8+vU.z*3.)))):arena(V,k);
      float g=1.-exp(-l*l*3.4e-7); c+=uFlash*((.55+.45*vN.y)*step(1.5,k)*step(k,6.5)); c=mix(c,sky(vec3(V.x,.015,V.z))*.72+vec3(.010,.009,.016),g*step(k,3.5)); }
    if(k<.5) l=6e3; c+=vec3(.060,.078,.170)*haze(V,l,vec3(0.,20.,0.),vec3(.0056,.0125,.0066))+vec3(.42,.66,1.)*(.62*haze(V,l,vec3(0.,53.,0.),vec3(.030,.040,.036)));   // the light of the arena in the evening air, and the light that comes out of the opening
    gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <encodings_fragment>
  }`;

function cityPanes(){   // 64 by 64 windows. Most are dark or nearly, a few are bright; the lamps hang under the ceiling, somebody has drawn a curtain. The card itself averages them in the distance
  const n=64, k=16, c=document.createElement('canvas'); c.width=c.height=n*k; const g=c.getContext('2d'); g.fillStyle='#000'; g.fillRect(0,0,n*k,n*k); let seed=5; const rnd=()=>{ seed=(seed*16807)%2147483647; return seed/2147483647; };
  for(let j=0;j<n;j++) for(let i=0;i<n;i++){ const r=rnd(); if(r<.38) continue; const b=.16+.84*Math.pow(rnd(),2.4), x=i*k+2, y=j*k+4, w=k-4, h=k-7, t=rnd(), col=t<.62?[255,190+30*rnd(),120+40*rnd()]:t<.92?[255,232,205]:[190,215,255], ink=(q,a)=>`rgb(${col.map(v=>Math.round(v*Math.sqrt(b*q))).join()})`;
    const f=g.createLinearGradient(0,y,0,y+h); f.addColorStop(0,ink(1)); f.addColorStop(.35,ink(.72)); f.addColorStop(1,ink(.34)); g.fillStyle=f; g.fillRect(x,y,w,h); if(rnd()<.34){ const q=Math.ceil(w*(.25+.45*rnd())); g.fillStyle=ink(.16); g.fillRect(rnd()<.5?x:x+w-q,y,q,h); } g.fillStyle='rgba(0,0,0,.75)'; g.fillRect(x+w/2-.5,y,1,h); }
  const t=canvasTex(c); t.internalFormat='SRGB8_ALPHA8'; t.wrapS=t.wrapT=THREE.RepeatWrapping; return t;
}

// ---------- what only shines ----------
// Strips and leaves that turn to the lens. c: where (of a beam: which one), d: how large, or how a spark of a firework flies, k: corner x, corner y, what it is, when it is lit
const CITY_FIRE=[[.06,-98,116,-80,0],[.36,112,104,-100,1],[.66,-24,126,-150,2],[.96,140,100,-70,0],[1.22,-132,104,-60,1],[1.48,34,112,-130,2],[1.70,-70,108,-120,0]];   // s, where, which colour
const CITY_INK=[[1,.20,.05],[.12,.40,1],[1,.66,.24],[1,.90,.78]], _cityV=new THREE.Vector3();
function cityShine(U){
  const C=[], D=[], K=[], I=[], add=(c,d,k,t)=>{ const o=C.length/3; for(const [x,y] of [[-1,0],[1,0],[1,1],[-1,1]]){ C.push(...c); D.push(...d); K.push(x,y,k,t); } I.push(o,o+1,o+2,o,o+2,o+3); }; let seed=11; const rnd=()=>{ seed=(seed*16807)%2147483647; return seed/2147483647; };
  for(let i=0;i<12;i++) add([i,0,0],[0,0,0,0],0,0); for(const [t,x,y,z,n] of CITY_FIRE) for(let i=0;i<110;i++){ const a=rnd()*6.283, h=rnd()*2-1, r=Math.sqrt(1-h*h), v=150*(.80+.30*rnd()); add([x,y,z],[r*Math.cos(a)*v,h*v,r*Math.sin(a)*v,n+rnd()*.99],1,t); }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(C,3)); g.setAttribute('d',new THREE.Float32BufferAttribute(D,4)); g.setAttribute('k',new THREE.Float32BufferAttribute(K,4)); g.setIndex(I);
  const m=new THREE.Mesh(g,new THREE.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,side:THREE.DoubleSide,toneMapped:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcColorFactor,
    vertexShader:`attribute vec4 d,k; varying vec3 vQ,vC; varying vec2 vK; uniform float uT; uniform vec2 uAB; vec3 ink(float n){ return ${CITY_INK.map((c,i)=>(i<3?`n<${i}.5?`:'')+`vec3(${c.map(v=>v.toFixed(2)).join()})`).join(':')}; }
      void strip(vec3 A,vec3 B,float a,float b){ vec3 P=mix(A,B,k.y),v=P-cameraPosition,s=cross(B-A,v); P+=s/max(length(s),1e-4)*(k.x*mix(a,b,k.y)); gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); }
      void main(){ vK=vec2(k.z,k.y); vQ=vec3(k.x,k.y*2.-1.,0.);
        if(k.z<.5){ float i=position.x,o=step(5.5,i),a=(i-6.*o)*1.0472+.4+.35*sin(uT*.9+i*1.7),t=.34+.17*sin(uT*1.1+i*2.1)+.18*o; vec3 A=o>.5?vec3(uAB.x*1.18*cos(a),2.,uAB.y*1.24*sin(a)):vec3(uAB.x*.12*cos(a),46.,uAB.y*.12*sin(a)),B=A+normalize(vec3(cos(a)*t,1.,sin(a)*t))*mix(430.,330.,o);
          strip(A,B,o>.5?1.2:2.2,o>.5?13.:19.); vC=mix(ink(mod(i,3.)<.5?3.:mod(i,2.)),vec3(1.),.10)*(o>.5?.34:.62); }
        else { float t=uT-k.w,q=(1.-exp(-2.3*t))/2.3,p=(1.-exp(-2.3*max(t*.74-.06,0.)))/2.3; vec3 A=position+d.xyz*p-vec3(0.,4.5*t*t,0.),B=position+d.xyz*q-vec3(0.,4.5*t*t,0.); if(t<.0||t>1.9){ gl_Position=vec4(2.,2.,2.,1.); return; }
          float r=max(.6,length(B-cameraPosition)*.0014); strip(A,B,r*.35,r); float f=fract(d.w); vec3 K=ink(floor(d.w)); vC=mix(K*K,vec3(1.,.95,.85),exp(-t*9.))*(2.3*smoothstep(1.35+.5*f,.35,t)*(t>.7?.55+.45*sin(uT*41.+f*77.):1.)); } }`,
    fragmentShader:`varying vec3 vQ,vC; varying vec2 vK; uniform sampler2D tHaze; uniform float uT; void main(){ float e=max(1.-vQ.x*vQ.x,0.),b; if(vK.x<.5) b=e*(.35+.65*e)*exp(-vK.y*2.6)*smoothstep(1.,.7,vK.y)*(.72+.56*texture2D(tHaze,vec2(vQ.x*.16+uT*.02,vK.y*1.9-uT*.05)).r); else b=e*vK.y;
      gl_FragColor=vec4(sqrt(1.-exp(-vC*b)),1.); }`})); m.frustumCulled=false; m.renderOrder=2; return m;
}
function cityInit(){
  const C=CITY, U=C.U={uT:{value:0},uAB:{value:new THREE.Vector2(C.A,C.B)},uFlash:{value:new THREE.Vector3()},uDusk:{value:new THREE.Vector3(-.52,0,-.85).normalize()},uBack:{value:new THREE.Matrix4()},tBand:{value:SHOW_AT.tex[1]},tLogo:SHOWUP.tLogo,tHaze:SHOWN.U.tHaze,tPane:{value:null}}, S=C.scene=new THREE.Scene(); C.cam=new THREE.PerspectiveCamera(38,2,2,5200);
  const m=new THREE.Mesh(cityNet(),new THREE.ShaderMaterial({uniforms:U,vertexShader:cityVS,fragmentShader:cityFS,side:THREE.DoubleSide,extensions:{derivatives:true}})); m.frustumCulled=false; S.add(m,cityShine(U));
}
function* cityWarm(){ if(!cityCan()) return; if(!CITY.scene) cityInit(); yield; cityMake(); yield; cityShot(renderer,1.2); yield; }   // built and drawn once behind the menu (rhWork, flow.js)
function cityMake(){ const U=CITY.U; if(!U.tPane.value){ U.tPane.value=cityPanes(); renderer.initTexture(U.tPane.value); } }

// ---------- the flight ----------
const cityCan=()=>CITY.use&&renderer.capabilities.isWebGL2&&GFX.ready&&!GFX.plain&&!!GFX.post&&!!SHOWN.U&&!!SHOW_AT.tex;
function cityGo(){   // a game begins: does it begin out here? Only when it comes from the menu, not when the same two sides play again, and not for people who do not want a picture that moves so much
  if(!cityCan()||!CITY.test&&(OPR.calm||game.auto||RH.on&&!RH.done||!$('menu').classList.contains('show'))) return false; if(!CITY.scene) cityInit(); cityMake(); cityHear(); return true;
}
function cityHear(){   // the evening wind, that swells as the camera dives, the fireworks, and the crowd only through the walls
  const c=AC.ctx, T=CITY.T; if(!c||!SND.on||c.state!=='running') return; sndHush(T-.1,.22); const t=c.currentTime, s=c.createBufferSource(), f=c.createBiquadFilter(), g=c.createGain(), q=f.frequency, v=g.gain, G=AC.city=sndWay('city',c=>{ const n=c.createGain(), w=c.createGain(); w.gain.value=.4; n.connect(AC.fx); n.connect(w); w.connect(AC.verb); return n; });
  G.gain.cancelScheduledValues(t); G.gain.setValueAtTime(1,t); s.buffer=AC.noise; s.loop=true; f.type='bandpass'; f.Q.value=.7; s.connect(f); f.connect(g); g.connect(G); s.start(t); s.stop(t+T+1.2);
  q.setValueAtTime(420,t); q.linearRampToValueAtTime(640,t+T-.9); q.exponentialRampToValueAtTime(2400,t+T); q.exponentialRampToValueAtTime(500,t+T+.5); v.setValueAtTime(0,t); v.linearRampToValueAtTime(.06,t+.4); v.linearRampToValueAtTime(.08,t+T-.9); v.linearRampToValueAtTime(.34,t+T); v.setTargetAtTime(0,t+T,.12);
  for(const [a] of CITY_FIRE){ noise('bandpass',620,.6,.40,.20,.004,a+.12,null,0,'city'); noise('highpass',3800,.7,.30,.03,.10,a+.45,null,0,'city'); tone('sine',96,42,.35,.16,a+.12,null,0,.004,'city'); }
}
function citySkip(){ const c=AC.ctx; if(!c||!AC.city) return; AC.city.gain.setTargetAtTime(0,c.currentTime,.05); SND.duck=Math.min(SND.duck||0,c.currentTime); }   // a touch: straight into the game
function cityWay(X,Y,v0,v1){   // a line through all the places on which neither speed nor push ever jumps (a cubic spline). X: when, Y: where, v0, v1: how fast at both ends
  const n=X.length, e=n-1, h=i=>X[i+1]-X[i], q=i=>(Y[i+1]-Y[i])/h(i), c=[], m=[]; for(let i=0;i<n;i++){ const a=i?h(i-1):0, b=i<e?h(i):0, d=6*((i<e?q(i):v1)-(i?q(i-1):v0)), w=2*(a+b)-(i?a*c[i-1]:0); c[i]=b/w; m[i]=(d-(i?a*m[i-1]:0))/w; } for(let i=e-1;i>=0;i--) m[i]-=c[i]*m[i+1];
  return t=>{ let i=0; while(i<e-1&&t>X[i+1]) i++; const k=h(i), v=(t-X[i])/k, u=1-v; return u*Y[i]+v*Y[i+1]+((u*u*u-u)*m[i]+(v*v*v-v)*m[i+1])*k*k/6; };
}
function cityPlace(t){   // where the camera is at that moment
  const C=CITY, L=CITY_WAY, c=C.cam, F=C.way||(C.way=CITY_END[0].map((v,k)=>cityWay(L.map(q=>q[0]),L.map(q=>q[k+1]),v,CITY_END[1][k]))), p=F.map(f=>f(t)); c.position.set(p[0],p[1],p[2]); c.lookAt(p[3],p[4],p[5]); c.fov=p[6]; c.aspect=W/H; c.updateProjectionMatrix(); c.updateMatrixWorld();
}
function cityShot(rn,t){
  const C=CITY, U=C.U, c=C.cam, f=U.uFlash.value.set(0,0,0); cityPlace(t); U.uT.value=t; U.uBack.value.copy(c.matrixWorld).setPosition(0,0,0).multiply(c.projectionMatrixInverse); for(const [s,,,,n] of CITY_FIRE) if(t>s) f.addScaledVector(_cityV.set(...CITY_INK[n]),.035*Math.exp((s-t)*4.5));
  rn.setRenderTarget(GFX.post.target(rn)); rn.render(C.scene,c);
}
function cityDraw(rn){ if(rn.getPixelRatio()!==GFX.ratio) rn.setPixelRatio(GFX.ratio); cityShot(rn,INTRO.t+CITY.T); GFX.post.finish(rn); }   // the picture while INTRO.t is still below zero (frameRun)
function citySay(){ const u=INTRO.t+CITY.T; hudPlate('点一下屏幕跳过',W-SAFE.r-72,H-SAFE.b-38,{size:12,h:24,a:.8*smooth((u-.5)/.3)*smooth(-INTRO.t/.3)}); }
