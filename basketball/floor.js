// The hardwood. It fills half of the picture and more, so it is the dearest thing on the screen: whatever is the same for the whole floor, or changes slowly over it, is worked out beforehand.
//  - lines and paint: how far each spot is from the nearest edge, once, into one small picture of a quarter of the court (floorLines). A distance stays sharp however close the camera comes.
//  - what the lacquer shows of lamps and stands, and the pale haze of the lamps on it: soft, so a picture of an eighth of the screen will do (floorGloss), made anew for every frame.
//  - the light: the floor is flat, every lamp lights all of it alike. One colour, worked out here in JavaScript.
//  - shadows, reflections and smudges: in half the fineness of the screen (floorLit).
// What is left for every point of the screen: the grain of the wood, the lines, the paint and the words. The other floor, of glass and light, stands at the end of this file.
'use strict';
const FLR={g:null,rt:null,play:null,show:null,env:[.3143,.3020,.2855],L:null,v:null,n:0,want:'auto',warm:[]};   // env: the light of the hall from straight above (scene.environment), times .35
const FLR_M=64, FLR_R=.256, FLR_W=491, FLR_H=907;   // points of the picture of the lines a metre, how much distance it can tell (metres from black to white), its size: 7.66 m from the middle to the side, 14.16 m from just behind the end line to mid-court

// ---------- the wood ----------
function woodTex(){   // 40 strips of maple, 5.76 cm wide, 4.6 m long; alpha: a number per board. The colour is stored ready for use, as its square root
  const W=1024,H=2048,d=new Uint8Array(W*H*4), R=(()=>{ let s=7; return ()=>{ s=(s*1664525+1013904223)>>>0; return s/4294967296; }; })(), N=40;
  const noise=n=>{ const a=new Float32Array(n); for(let i=0;i<n;i++) a[i]=R()*2-1; return a; }, ease=t=>t*t*(3-2*t), at=(a,x)=>{ const n=a.length, i=Math.floor(x), f=ease(x-i); return a[((i%n)+n)%n]*(1-f)+a[(((i+1)%n)+n)%n]*f; };
  for(let s=0;s<N;s++){
    const x0=Math.round(s*W/N), x1=Math.round((s+1)*W/N); let y=0, end=Math.floor(R()*700); const first=end; let B=null, last=null;
    const board=()=>{ const t=R(), warm=R(); return {r:206+t*22-warm*4,g:168+t*24-warm*7,b:118+t*26-warm*10,id:Math.floor(R()*255),g1:noise(64),g2:noise(64),w:noise(16),k:.6+R()*.9,ray:R()<.3}; };
    B=board(); const B0=B;
    while(y<H){
      const o=end===H?H:0;   // the last board of a strip is its first one, which goes on over the edge of the picture: no joint there, and the same grain
      for(;y<end&&y<H;y++) for(let x=x0;x<x1;x++){
        const u=x-x0, bend=at(B.w,(y-o)/300)*5, a=at(B.g1,(u+bend)*.55), b=at(B.g2,(u+bend*1.6)*1.5+at(B.w,(y-o)/90+5)*.6), v=(a*5.2+b*3.4)*B.k+(R()-.5)*3, e=u===0?-34:u===1||u===x1-x0-1?-7:0, q=(!o&&end-y<2?-30:0), i=(y*W+x)*4;
        d[i]=clamp(B.r+v+e+q,0,255); d[i+1]=clamp(B.g+v*1.12+e*1.05+q,0,255); d[i+2]=clamp(B.b+v*1.25+e*1.1+q,0,255); d[i+3]=B.id;
      }
      if(end>=H) break; end+=420+Math.floor(R()*900); if(end>H-260) { end=H; B=B0; } else B=board();
    }
  }
  const mk=(d,W,H,a)=>{ const t=new THREE.DataTexture(d,W,H,THREE.RGBAFormat); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.magFilter=THREE.LinearFilter; t.minFilter=THREE.LinearMipmapLinearFilter; t.generateMipmaps=true; t.anisotropy=a; t.needsUpdate=true; return t; };
  const n=8, w=W/n, h=H/n, q=new Uint8Array(w*h*4); for(let y=0;y<h;y++) for(let x=0;x<w;x++) for(let c=0;c<4;c++){ let v=0; for(let j=0;j<n;j++) for(let i=0;i<n;i++) v+=d[((y*n+j)*W+x*n+i)*4+c]; q[(y*w+x)*4+c]=Math.round(v/n/n); }
  const T=[[1.08,.968],[1.16,.998],[1.27,1.123]].map(([k,g])=>Float32Array.from({length:256},(_,i)=>255*g*Math.pow(i/255,1.1*k)+.5)), K=Float32Array.from({length:256},(_,i)=>Math.sqrt(.95+.12*i/255)); for(let i=0;i<d.length;i+=4){ const k=K[d[i+3]]; d[i]=T[0][d[i]]*k; d[i+1]=T[1][d[i+1]]*k; d[i+2]=T[2][d[i+2]]*k; }   // oiled maple: warm. No two boards alike
  return [mk(d,W,H,16),mk(q,w,h,1)];   // the second one, small and blurred: slow changes over many boards, and smudges in the lacquer
}

// ---------- lines and paint ----------
function floorLines(){   // one quarter of the court, the others are its mirror images. R: the white lines, G: lane and centre circle, B: inside the three-point line (dark: inside), A: which way the nearest white line looks, 0 along the court, 1 across it
  const W=FLR_W, H=FLR_H, d=new Uint8Array(W*H*4), N=new Float32Array(W*H), LW=.0254, h=(a,b)=>Math.sqrt(a*a+b*b), abs=Math.abs, min=Math.min, max=Math.max, put=v=>v<=-FLR_R/2?0:v>=FLR_R/2?255:(v/FLR_R+.5)*255+.5|0;
  const bar=(x,y,x0,x1,y0,y1)=>max(max(x0-x,x-x1),max(y0-y,y-y1)), P=.41888, rz=RIM.z;   // a rectangle with square ends
  for(let j=0;j<H;j++) for(let i=0;i<W;i++){ const x=i/FLR_M, y=j/FLR_M-.16, rim=h(x,y-rz), mid=h(x,14-y), fy=y-5.79, f=h(x,fy), ring=(r,k)=>abs(r-k)-LW; let l;
    l=min(bar(x,y,-1,7.5,0,2*LW),bar(x,y,7.5-2*LW,7.5,0,15),max(bar(x,y,-1,7.5,14-LW,15),1.83-mid),ring(mid,1.83),bar(x,y,2.44-LW,2.44+LW,0,5.79+LW),bar(x,y,-1,2.44+LW,5.79-LW,5.79+LW),bar(x,y,1.22-LW,1.22+LW,1.22,rz),bar(x,y,6.6,7.5,8.53-LW,8.53+LW));
    for(const z of [2.1,3,3.9,4.8]) l=min(l,bar(x,y,2.44,2.68,z-LW,z+LW));
    if(fy>=0) l=min(l,ring(f,1.83)); else { const a=Math.atan2(x,-fy), k=Math.round(a/P); if(k<4) l=min(l,max(ring(f,1.83),(abs(a-k*P)-P/4)*1.83)); else l=min(l,max(ring(f,1.83),(2.75-a/P+.5)*P*1.83)); }   // broken in the half towards the basket
    if(y>=rz) l=min(l,ring(rim,1.22)); const three=y<CORNER_Z?x-CORNER_X:rim-THREE_R; l=min(l,max(abs(three)-LW,-y));   // it ends at the end line
    const box=(w,a,b)=>{ const u=x-w, v=abs(y-(a+b)/2)-(b-a)/2; return h(max(u,0),max(v,0))+min(max(u,v),0); }, o=(j*W+i)*4;
    N[j*W+i]=l; d[o]=put(l); d[o+1]=put(min(box(2.44,0,5.79),mid-1.83)); d[o+2]=put(three); }
  for(let j=0,o=0;j<H;j++) for(let i=0;i<W;i++,o++){ const l=N[o], a=max(i?abs(N[o-1]-l):0,i<W-1?abs(N[o+1]-l):0), b=max(j?abs(N[o-W]-l):0,j<H-1?abs(N[o+W]-l):0); d[o*4+3]=a/max(1e-6,h(a,b))*255+.5|0; }
  const t=new THREE.DataTexture(d,W,H,THREE.RGBAFormat); t.magFilter=t.minFilter=THREE.LinearFilter; t.generateMipmaps=false; t.needsUpdate=true; return t;
}

// ---------- what the lacquer shows of the hall ----------
const FLR_GLOSS={
  vs:'varying vec3 vD; uniform mat4 uInv,uCam; void main(){ vec4 v=uInv*vec4(position.xy,1.,1.); vD=(uCam*vec4(v.xyz/v.w,0.)).xyz; gl_Position=vec4(position.xy,0.,1.); }',
  fs:`varying vec3 vD; uniform vec3 uEye,uLd[3],uLc[3]; uniform sampler2D tStand; uniform mat4 uVP; uniform float uStand,uLamp;
    vec3 stands(vec3 P,vec3 R){   // rows rise by .588 per metre from 1 m, 10.6 m from the middle line and 17.6 m from mid-court
      vec3 o=vec3(P.x,P.y-1.15,P.z-14.); vec2 s=sign(R.xz); float tx=(.588*(o.x*s.x-10.6)-o.y)/(R.y-.588*abs(R.x)), tz=(.588*(o.z*s.y-17.6)-o.y)/(R.y-.588*abs(R.z)); if(tx<0.) tx=1e3; if(tz<0.) tz=1e3; float t=min(tx,tz);
      vec3 H=P+R*t; if(t>90.||H.y>9.) return vec3(.006,.007,.010); vec4 c=uVP*vec4(H,1.); vec2 u=c.xy/max(c.w,.01)*.5+.5; vec2 e=smoothstep(vec2(-.02),vec2(.06),u)*smoothstep(vec2(1.02),vec2(.94),u); vec3 g=vec3(0.); for(int i=-2;i<3;i++) g+=texture2D(tStand,clamp(u+vec2(0.,float(i)*.034),.005,.995)).rgb*(i==0?.28:abs(i)==1?.22:.14);   // lacquer draws a picture out towards the eye
      g=min(g*g,vec3(.22)); return mix(vec3(.006,.007,.010),mix(vec3(.030,.028,.034),g,e.x*e.y*step(0.,c.w)),smoothstep(9.,4.2,H.y)); }
    // the lamps: drawn out along the line of sight, brighter than any picture could hold
    float rowg(float x,float s,float w){ float d=(fract(x/s+.5)-.5)*s; return exp(-d*d/(w*w)); }
    float lamps(vec3 P,vec3 R){ vec2 a=abs(R.xz)/max(length(R.xz),1e-3); float u=1./max(R.y,.03),bx=mix(.80,8.,a.x),bz=mix(.80,8.,a.y),k=1./(bx*bz); vec2 H=P.xz+R.xz*(12.6-P.y)*u,d;
      d=(vec2(abs(H.x)-17.5,abs(H.y-14.)-24.6))/vec2(bx,bz); d=exp(-d*d); float L=d.x*rowg(H.y+4.4,4.6,bz)*smoothstep(24.,20.,abs(H.y-14.))*.9+d.y*rowg(H.x,4.4,bx)*smoothstep(16.,13.,abs(H.x))*.9;
      H=P.xz+R.xz*(15.-P.y)*u; L+=rowg(H.x,5.5,bx)*rowg(H.y,7.,bz)*smoothstep(8.,6.,abs(H.x))*smoothstep(18.,15.,abs(H.y-14.))*1.1; return L*k; }
    void main(){ vec3 D=normalize(vD); D.y=min(D.y,-.012); vec3 P=vec3(uEye.xz-D.xz*(uEye.y/D.y),0.).xzy, R=vec3(D.x,-D.y,D.z); float nv=-D.y, h=0.;
      for(int i=0;i<3;i++){ float vh=clamp(dot(-D,normalize(uLd[i]-D)),0.,1.), f=exp2((-5.55473*vh-6.98316)*vh); h+=dot(uLc[i],vec3(.3,.6,.1))*(.04+.96*f)*.5/(uLd[i].y+nv); }
      gl_FragColor=vec4(sqrt(min((stands(P,R)*uStand*.74+vec3(1.,.95,.86)*lamps(P,R)*uLamp)*.25,vec3(1.))),sqrt(min(h*2.,1.))); }`};

// ---------- the floor ----------
const KEY_GLSL=()=>GFX.hard?`uniform highp sampler2DShadow tShadow; uniform float uShN; ${SHADOW_LOOK} float key(){ return getShadow(tShadow,vec2(uShN),0.,0.,vec4(vS,1.)); }`:`uniform sampler2D tShadow; uniform float uShN; float tap(vec2 u){ return step(vS.z,dot(texture2D(tShadow,u).ba,vec2(3.89099121e-3,.99609375))); }   // three.js packs the depth into four bytes; the upper two are exact to half a millimetre
  float key(){   // the outline of the shadow, soft over four points of its map. Six of the sixteen are asked first; only where they differ, the rest
    vec2 u=vS.xy; if(vS.z>1.||max(abs(u.x-.5),abs(u.y-.5))>.5) return 1.; float d=1./uShN; vec2 f=fract(u*uShN+.5); u-=f*d;
    float A=tap(u+vec2(-d,-d)),B=tap(u+vec2(2.*d,-d)),C=tap(u+vec2(-d,2.*d)),D=tap(u+vec2(2.*d,2.*d)),E=tap(u),F=tap(u+vec2(d,d)),n=A+B+C+D+E+F; if(n<.5) return 0.; if(n>5.5) return 1.;
    return (E+F+tap(u+vec2(d,0.))+tap(u+vec2(0.,d))+mix(tap(u+vec2(-d,0.)),tap(u+vec2(2.*d,0.)),f.x)+mix(tap(u+vec2(-d,d)),tap(u+vec2(2.*d,d)),f.x)+mix(tap(u+vec2(0.,-d)),tap(u+vec2(0.,2.*d)),f.y)+mix(tap(u+vec2(d,-d)),tap(u+vec2(d,2.*d)),f.y)+mix(mix(A,B,f.x),mix(C,D,f.x),f.y))/9.; }`;   // vS: the place in the shadow map
const FLR_VS='varying vec2 vP; varying vec3 vR,vS; uniform mat4 uReflM,uShM; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xz; vR=(uReflM*w).xyw; vS=(uShM*vec4(w.x,.012,w.z,1.)).xyz-vec3(0.,0.,.0004); gl_Position=projectionMatrix*viewMatrix*w; }';
// The light on the floor changes slowly, only the wood and the lines are fine. So it is drawn in two steps. First, at half the size of the picture (floorLitFS): the shadows, what the lacquer mirrors, the haze, the smudges. rgb: what is added to
// the colour of the floor, the root of a quarter of it; alpha: how much of the lamps' light is left on it. Then, for every point of the screen, the wood, the paint and the lines, times the one, plus the other (floorFS). Three points in four show nothing but
// wood, so all the rest stands behind an if, and only the points that need it pay for it. Every colour in there is already times the light of the lamps (uSun).
const FLR_LUM='vec3(.3,.6,.1)', FLR_PULSE='pow(.5+.5*sin((p.x*(m.y<0.?-1.:1.)-p.y*(m.x<0.?-1.:1.))*.28+uFloorT*1.6),6.)';   // PULSE: a line of light is let into the floor all round the court, a brighter pulse runs along it
const floorLitFS=()=>`varying vec2 vP; varying vec3 vR,vS; uniform sampler2D tWoodS,tRefl,tGlo,tSoft; uniform vec3 uEye,uGx,uGz; uniform vec4 uSoftBox; uniform vec2 uPool; uniform float uRefl,uShade,uFloorT;
  #ifdef SHOW
  ${HOUSE_GLSL}
  #endif
  ${KEY_GLSL()}
  void main(){ vec2 p=vP,m=vec2(p.x,p.y-14.),b=abs(m); float rail=max(b.x-9.,b.y-16.2),outer=clamp(.5+rail*20.,0.,1.),tilt=texture2D(tWoodS,p*vec2(.43402778,.21701389)).a-.5,sm=textureLod(tWoodS,p*vec2(.18867925,.10309278)+.13,1.).g-.5;
    vec3 v=uEye-vec3(p.x,0.,p.y); vec2 ru=vR.xy/vR.z,g=v.xz/v.y; g=(vec2(.182,.286)+g*dot(g,vec2(.182,.286)))*.5; vec3 q=vR+tilt*(uGx*g.x+uGz*g.y);   // every board lies a little differently and shows another part of the lamps
    vec4 G=texture2D(tGlo,q.xy/q.z),so=texture2D(tSoft,(p-uSoftBox.xy)*uSoftBox.zw),a=texture2D(tRefl,ru+tilt*vec2(.0016,.0030)); vec3 R=a.rgb*a.rgb/max(a.a,.02)+G.rgb*G.rgb*((4.6+3.6*sm)*(1.-a.a));
    float t=1.-v.y*inversesqrt(dot(v,v)),F=.105+.88*t*t*t,gl=(1.-.40*outer)*(.92+.5*sm),pool=mix(1.12,.80,smoothstep(6.,18.,length((p-uPool)*vec2(1.15,.80)))),V=G.a*G.a*(.5-.42*outer);
    float av=1.-so.a,sh=(1.-.40*so.r)*(1.-.36*so.g)*(1.-.32*so.b)*(.05+.95*av*av),nl=1.-sh; nl*=nl; sh+=.27*nl*nl*clamp(3.85*av-1.23,0.,1.);
    float o=sh*(.97*pool*(1.-F*.55*uRefl*gl)*(1.-min(.55,a.a*F*1.4)*gl));
    #ifdef SHOW
    V*=houseF(p.y);
    #endif
    R=R*(F*(1.+.9*a.a)*gl*uRefl); R=max(R*1.12-.12*dot(R,${FLR_LUM}),0.)+V*o; if(abs(rail)<1.2) R+=vec3(.0230,.0395,.0637)*(exp(-4.5*abs(rail))*(.7+.9*${FLR_PULSE}));   // the glow of the line of light
    gl_FragColor=vec4(sqrt(R*.25),o*mix(uShade,1.,key())*(1.-.30*outer)*(1.-.45*smoothstep(7.4,11.,max(b.x,b.y-6.6)))*(.8+.27*sm))+(fract(52.98292*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*.00392157-.00196078); }`;   // the last term: a little noise, so that slow changes show no steps
// The film curve (gfx.js) and the step to the colours of the screen, both in one line of the fourth degree in the root of the light: found by fitting it to the colours of this floor, a quarter of the work. Whoever changes the curve has to find it anew.
const FLR_CURVE='C=sqrt(C); C=C*(vec3(.677,.448,1.147)+C*(vec3(12.270,14.588,9.703)+C*(vec3(-29.225,-35.419,-24.960)+C*vec3(18.692,23.529,16.454))));';
// How far one point of the screen reaches on the floor, across the line of sight and along it (gx, gy), and along the sides of the court (fp). Worked out only where it is needed: the chip could tell, but it would have to do so for every point
const FLR_FOOT='vec3 v=uEye-vec3(p.x,0.,p.y); float dd=dot(v,v); vec2 vn=normalize(v.xz+1e-4),gx=vec2(-vn.y,vn.x)*(sqrt(dd)*uPix),gy=vn*(dd/v.y*uPix),fp=abs(gx)+abs(gy);';
// words and emblems: all from one picture (tMark), each place with its own turn and size (L) and place in that picture (o)
const FLR_MARKS='vec2 k=smoothstep(.15,.85,textureGrad(tMark,vec2(dot(L.xy,m),dot(L.zw,m))+o,vec2(dot(L.xy,gx),dot(L.zw,gx)),vec2(dot(L.xy,gy),dot(L.zw,gy))).rg);', FLR_INK='al=mix(mix(al,uSun*vec3(.676,.416,.096),k.g),uSun*vec3(.786,.759,.777),k.r);';
// the turning emblems of the show: t is the point of the picture that lies here (uLogo, see SHOWUP_GLSL in gfx.js). uLogoR: how far it is turned; z: .5 when the two sides have changed places (SHOWUP.swap)
const FLR_LOGO=put=>`if(uLogo.z>.001&&max(abs(p.x),abs(zs-zg*uLogo.w))<1.39*uLogo.y){ vec2 o=vec2(p.x,zs-zg*uLogo.w)/uLogo.y; o=vec2(uLogoR.x*o.x-zg*uLogoR.y*o.y,zg*uLogoR.y*o.x+uLogoR.x*o.y); if(max(abs(o.x),abs(o.y))<.98){ vec4 t=texture2D(tLogo,vec2(.25-o.y*.25+(zg>0.?0.:.5)+uLogoR.z,.5-o.x*.5)); ${put} } }`;
const floorFS=()=>`varying vec2 vP; uniform sampler2D tWood,tMark,tLine,tLit; uniform vec3 cLane,cApron,uSun,uEye; uniform vec4 uLit; uniform float uFloorT,uPix;
  #ifdef SHOW
  #define RAIL 1.5
  uniform vec3 uFloor,uLogoR; uniform vec4 uLogo,uHalf; uniform sampler2D tLogo,tLit2;
  ${HOUSE_GLSL}
  #else
  #define RAIL 1.
  #endif
  void main(){ vec2 p=vP,m=p-vec2(0.,14.),b=abs(m); vec4 D=texture2D(tLine,b*vec2(${(FLR_M/FLR_W).toFixed(9)},${(-FLR_M/FLR_H).toFixed(9)})+vec2(${(.5/FLR_W).toFixed(9)},${((14.16*FLR_M+.5)/FLR_H).toFixed(9)})),l=texture2D(tLit,min(gl_FragCoord.xy,uLit.zw)*uLit.xy); vec3 wd=texture2D(tWood,p*vec2(.43402778,.21701389)).rgb,al=wd*wd; l.rgb*=l.rgb;
    float f=1e-4,n=1e4,h=5000.5,in3=step(D.z,.5),w=0.,gold=0.,outer=0.;   // f: how much of the line picture one point of the screen covers; an edge is two such points wide and soft (n, h), or the lines flicker when the camera moves
    if(D.x<.999){ ${FLR_FOOT} f=(D.a*fp.x+sqrt(1.-D.a*D.a)*fp.y)*${(1/FLR_R).toFixed(5)}; n=.5/f; h=.5+.5*n; vec2 c=clamp(h-D.xz*n,0.,1.); c*=c*(3.-2.*c); in3=c.y; w=c.x*min(1.,.396875*n+.15);   // only within 13 cm of a white line: all the edges of the paint lie under one
      vec2 gd=vec2(b.x-2.30,abs(b.y-11.105)-2.755); float gf=gd.x>gd.y?fp.x:fp.y,ga=clamp(.5+(.011-abs(max(gd.x,gd.y)))/(gf*1.7),0.,1.); gold=ga*ga*(3.-2.*ga)*min(1.,.022/gf+.15); }   // the thin gold line in the lane, 14 cm inside its edge
    al*=mix(uSun*vec3(.821,.688,.660),uSun,in3);   // darker outside the three-point line
    if(max(b.x,b.y)<4.65){ ${FLR_FOOT} float r=dot(m,m); vec4 L=vec4(0.,-.12568306,-.25136612,0.); vec2 o=vec2(.25,.5); if(r>3.24){ L=vec4(0.,-.02217742,-.04435484,0.); o=vec2(.60546875,.1572); }
      ${FLR_MARKS} if(r>3.24) al*=1.-vec3(.30,.40,.47)*(max(k.r*.55,k.g)*(1.-in3)); float c=clamp(h-D.y*n,0.,1.); al=mix(al,uSun*cLane*(.56+.53*wd.g*wd.g),c*c*(3.-2.*c)*.95); if(r<3.24){ ${FLR_INK} } }   // mid-court: the emblem in its circle, and round it a very large one, stained into the wood
    else if(D.y<.5+f){ float qy=14.-b.y,in1=step(qy,6.5),band=smoothstep(0.,.06,abs(fract((p.x+qy)*.55)-.5)-.25),c=clamp(h-D.y*n,0.,1.); c*=c*(3.-2.*c);
      al=mix(al,uSun*cLane*((.76+.72*wd.g*wd.g)*mix(1.12,.74,smoothstep(0.,5.8,qy))*(1.-.14*band*in1*c)),c*.95); al=mix(al,uSun*vec3(.563,.400,.165),.8*c*in1*gold); }   // the lane grows darker towards the free-throw line and carries slanted bands
    if(max(b.x-7.5,b.y-14.)>(D.x<.999?-.6:0.)){ ${FLR_FOOT} vec2 e=b-vec2(7.5,14.),r=b-vec2(9.,16.2),s=vec2(m.x<0.?-1.:1.,m.y<0.?-1.:1.); float g=wd.g*wd.g,rail=max(r.x,r.y),fr=r.x>r.y?fp.x:fp.y; outer=clamp(.5+rail/fr,0.,1.);
      al=mix(al,uSun*cApron*(.76+.72*g),.96*clamp(.5+(e.x>e.y?e.x/fp.x:e.y/fp.y),0.,1.)); al=mix(al,uSun*vec3(.026,.028,.034)*(.81+1.34*g),outer); rail=(.035-abs(rail))/fr+.5; if(rail>0.) l.rgb+=vec3(.0765,.1318,.2125)*(RAIL*min(1.,rail)*min(1.,.07/fr+.15)*(.75+.8*${FLR_PULSE}));
      vec4 L=vec4(0.); vec2 o=vec2(0.); if(e.y>0.){ if(b.x<4.2&&abs(e.y-1.1)<1.){ L=vec4(-s.y*.05952381,0.,0.,s.y*.19); o=vec2(.75,-2.059); } } else if(b.y<2.85&&abs(b.x-8.06)<.5){ L=vec4(0.,-.08680556,-.25,0.); o=vec2(.75,s.x>0.?2.475:-1.555); }   // both to be read from the side of the cameras
      if(o.x>0.){ ${FLR_MARKS} ${FLR_INK} } }
    if(w>0.){ w*=mix(w,1.,min(2.*al.g/max(uSun.g,1e-5),1.)); al=al*(1.-.96*w)+w*(.830*uSun.g-.35*l.g); }   // white paint shines a little less than the lacquer. On dark paint a half covered point would look all white: there the line is drawn thinner
    #ifdef SHOW
    vec3 S=texture2D(tLit2,min(gl_FragCoord.xy,uLit.zw)*uLit.xy).rgb; S*=S*8.; float zs=p.y-uHalf.x,zg=zs>0.?1.:-1.;   // the coloured halves and the wandering lamps come from the half-size picture (floorShowFS); only the emblems are too fine for it
    ${FLR_LOGO('S+=t.rgb*t.rgb*(t.a*uLogo.z*3.2);')}
    S*=al/uSun*uFloor*(1.25*l.a); vec3 C=al*(l.a*4.*houseF(p.y))+l.rgb*4.+S*.75+dot(S,vec3(.075,.15,.025)); C=CustomToneMapping((C+.12*dot(C,${FLR_LUM}))/1.12); C=max(1.055*pow(C,vec3(.41666))-.055,0.);
    #else
    vec3 C=al*l.a+l.rgb; ${FLR_CURVE}
    #endif
    gl_FragColor=vec4(C,1.); }`;
// The show before the game and the menu: each half of the floor glows in its side's colour and lamps wander over it (SHOWUP in gfx.js, look.js sets it). That light is soft everywhere, so it is worked out in a picture
// of half the size, like the shadows: every point of the floor used to go through all the lamps, 400 instructions more than in the game. rgb: the root of an eighth of the light, so that the dark end keeps its steps fine
const floorShowFS=()=>`varying vec2 vP; uniform vec3 uLogoR; uniform vec4 uHalf,uSpot[${SHOW_N}]; uniform vec3 uSpotC[${SHOW_N}];
  void main(){ vec2 p=vP,r=abs(p-vec2(0.,14.))-vec2(9.,16.2); float s=p.y-uHalf.x,side=smoothstep(-.12,.12,s*(1.-4.*uLogoR.z)),ray=.62+.38*sin(atan(p.x,s)*14.+uHalf.w*1.7)*smoothstep(1.,5.,length(vec2(p.x,s)));
    vec3 L=(vec3(1.7,.05,.07)*(side*uHalf.y)+vec3(.10,.62,6.4)*((1.-side)*uHalf.z))*(ray*(1.-.8*smoothstep(-.05,.05,max(r.x,r.y))));
    for(int i=0;i<${SHOW_N};i++){ vec4 q=uSpot[i]; float d=distance(p,q.xy)/q.z; L+=uSpotC[i]*(q.w*(smoothstep(1.,.72,d)+.10*exp(-d*d*.5))); }
    gl_FragColor=vec4(sqrt(L*.125)+(fract(52.98292*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*.00392157-.00196078),1.); }`;
const floorInk=hex=>new THREE.Color(hex).convertSRGBToLinear().multiplyScalar(.95);
function floorBuild(scene){
  WORDS.push(()=>{ const t=GFX.U.tMark.value; GFX.U.tMark.value=markTex(); t.dispose(); });
  const W=woodTex(), v3=(...a)=>({value:new THREE.Vector3(...a)}), nil=()=>({value:null}), U=GFX.U={tGlow:nil(),tWood:{value:W[0]},tWoodS:{value:W[1]},tMark:{value:markTex()},tLine:{value:floorLines()},tGlo:nil(),tShadow:nil(),uFloorT:{value:0},tRefl:nil(),uReflM:{value:new THREE.Matrix4()},uRefl:{value:0},uFloor:v3(.440,.440,.452),tStand:nil(),tSoft:nil(),uSoft:{value:0},uSoftBox:{value:SOFT.box},uVP:{value:new THREE.Matrix4()},uPool:{value:new THREE.Vector2(0,14)},uStand:{value:0},uLamp:{value:7.6},
    uHouse:SHOWUP.uHouse,uHalf:SHOWUP.uHalf,uSpot:SHOWUP.uSpot,uSpotC:SHOWUP.uSpotC,uLogo:SHOWUP.uLogo,tLogo:SHOWUP.tLogo,uOn:SHOWUP.uOn,cLane:{value:floorInk('#8d1024')},cApron:{value:floorInk('#760f22')},
    uEye:v3(),uKey:v3(),uRest:v3(),uSun:v3(),uShade:{value:1},uPix:{value:.001},tLit:nil(),tLit2:nil(),uLogoR:{value:new THREE.Vector3(1,0,0)},uLit:{value:new THREE.Vector4()},uGx:v3(),uGz:v3(),uShM:{value:new THREE.Matrix4()},uShN:{value:2048},uFog:{value:scene.fog.color},uFogD:{value:new THREE.Vector2(scene.fog.near,scene.fog.far)}};
  const mk=(show,fs)=>new THREE.ShaderMaterial({uniforms:U,vertexShader:FLR_VS,fragmentShader:fs,defines:show?{SHOW:1}:{},extensions:{derivatives:true}}), lit=(show,fs)=>{ const m=mk(show,fs||floorLitFS()); m.depthTest=m.depthWrite=m.toneMapped=false; return m; }; FLR.play=mk(false,floorFS()); FLR.show=focMat(mk(true,floorFS())); FLR.litPlay=lit(false); FLR.litShow=lit(true); FLR.lamps=lit(true,floorShowFS()); FLR.warm.push(FLR.show); floorChips();
  const f=new THREE.Mesh(new THREE.PlaneGeometry(BOWL.X*2+.02,BOWL.Z*2-.80),FLR.show); f.rotation.x=-Math.PI/2; f.position.set(-.43,0,14);   /* as far as the front of the stands: it is drawn over their picture and would hide the first rows */ f.layers.set(L_MAIN); scene.add(f); GFX.ground=f; const h=FLR.half=new THREE.Mesh(f.geometry,FLR.litShow); h.matrixAutoUpdate=false; h.frustumCulled=false; f.updateMatrixWorld(); h.matrix.copy(f.matrixWorld); FLR.halfScene=new THREE.Scene(); FLR.halfScene.add(h);
}
function floorGloss(rn,cam){   // before the main picture, once the stands and the shadows are drawn
  floorPick(); if(GLASS.on) glassStep();
  const U=GFX.U, K=GFX.key, h=Math.max(120,Math.round((rn.getDrawingBufferSize(FLR.v||(FLR.v=new THREE.Vector2())).y)/8)), w=Math.round(h*cam.aspect);
  if(!FLR.g){ const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3)); const V=()=>[0,1,2].map(()=>new THREE.Vector3()), u=FLR.u={uInv:{value:null},uCam:{value:null},uEye:U.uEye,uLd:{value:V()},uLc:{value:V()},tStand:U.tStand,uVP:U.uVP,uStand:U.uStand,uLamp:U.uLamp};
    const o=new THREE.Mesh(g,new THREE.ShaderMaterial({uniforms:u,vertexShader:FLR_GLOSS.vs,fragmentShader:FLR_GLOSS.fs,depthTest:false,depthWrite:false,toneMapped:false})); o.frustumCulled=false; FLR.g=new THREE.Scene(); FLR.g.add(o); FLR.cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
    FLR.L=[]; FLR.sky=[]; scene.traverse(o=>{ if(o.isDirectionalLight) FLR.L.push(o); else if(o.isHemisphereLight) FLR.sky.push(o); }); }
  if(!FLR.rt||FLR.rt.width!==w||FLR.rt.height!==h){ if(FLR.rt) FLR.rt.dispose(); FLR.rt=new THREE.WebGLRenderTarget(w,h,{minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,format:THREE.RGBAFormat,depthBuffer:false,stencilBuffer:false}); FLR.rt.texture.generateMipmaps=false; }
  const e=FLR.env, R=U.uRest.value.set(e[0],e[1],e[2]).multiplyScalar(.9835), u=FLR.u; for(const s of FLR.sky){ const c=s.color, g=s.groundColor, i=s.intensity; R.x+=c.r*i; R.y+=c.g*i; R.z+=c.b*i; SOLID.U.uSky.value.set(c.r,c.g,c.b).multiplyScalar(i); SOLID.U.uGnd.value.set(g.r,g.g,g.b).multiplyScalar(i); }
  FLR.L.forEach((l,i)=>{ if(i>2) return; const d=u.uLd.value[i].copy(l.position).sub(l.target.position).normalize(), c=u.uLc.value[i].set(l.color.r,l.color.g,l.color.b).multiplyScalar(l.intensity); SOLID.U.uLd.value[i].copy(d); SOLID.U.uLc.value[i].copy(c); c.multiplyScalar(Math.max(0,d.y)*(l.userData.floor||1)); if(l===K) U.uKey.value.copy(c); else R.add(c); });
  U.uEye.value.setFromMatrixPosition(cam.matrixWorld); const m=U.uReflM.value.elements; { const y=U.uEye.value.y, k=y/(y+13); U.uGx.value.set(m[0],m[1],m[3]).multiplyScalar(k); U.uGz.value.set(m[8],m[9],m[11]).multiplyScalar(k); } const s=K.shadow; U.uShM.value=s.matrix; U.uShN.value=s.mapSize.x; U.tShadow.value=s.map?s.map.texture:null;
  u.uInv.value=cam.projectionMatrixInverse; u.uCam.value=cam.matrixWorld; rn.setRenderTarget(FLR.rt); rn.render(FLR.g,FLR.cam); U.tGlo.value=FLR.rt.texture; const show=U.uOn.value>.5||FOC.on||!FLR.n++; { const M=GLASS.on?GLASS:FLR, w=RH.it&&!RH.done&&game.mode!=='menu'&&K.visible&&FLR.warm.pop(); GFX.ground.material=w||(show?M.show:M.play); } FLR.half.material=show?FLR.litShow:FLR.litPlay;   // the very first picture uses the other one as well, so that both are ready. Only that one can be out of focus (FOC, look.js)
  floorLit(rn,cam,show);
}
function floorLit(rn,cam,show){   // the first step. The main picture may use only a corner of its place (GFX.scale): this one does the same
  const U=GFX.U, P=rn.capabilities.isWebGL2&&GFX.post?GFX.post.target(rn):null, W=P?P.width:rn.getDrawingBufferSize(FLR.v).x, H=P?P.height:FLR.v.y, vw=P?P.viewport.z:W, vh=P?P.viewport.w:H, w=Math.ceil(W/2), h=Math.ceil(H/2), a=Math.ceil(vw/2), b=Math.ceil(vh/2);
  for(const k of ['lit',show&&'lit2',GLASS.on&&'glow']) if(k&&(!FLR[k]||FLR[k].width!==w||FLR[k].height!==h)){ if(FLR[k]) FLR[k].dispose(); FLR[k]=new THREE.WebGLRenderTarget(w,h,{minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,format:THREE.RGBAFormat,depthBuffer:false,stencilBuffer:false}); FLR[k].texture.generateMipmaps=false; }   // lit2: the lamps of the show, only while it runs; glow: the light in the glass
  FLR.lit.viewport.set(0,0,a,b); U.uLit.value.set(a/vw/w,b/vh/h,vw-1,vh-1); U.uPix.value=2/(cam.projectionMatrix.elements[5]*vh);   // uPix: how wide one point of the screen is, a metre away
  { const k=U.uKey.value, s=U.uSun.value.copy(k).add(U.uRest.value), l=v=>v.x*.3+v.y*.6+v.z*.1; U.uShade.value=1-.58*l(k)/l(s); s.multiply(U.uFloor.value).multiplyScalar(.25/.8); if(GLASS.on&&!show) U.uLed.value=s.y; }   // uSun: all the light, times what the floor takes of it, in quarters; uShade: how much of it is left where the main lamp does not reach
  const l=cam.layers.mask; cam.layers.enableAll(); rn.setRenderTarget(FLR.lit); rn.render(FLR.halfScene,cam); U.tLit.value=FLR.lit.texture;
  const also=(k,mat,u)=>{ const m=FLR.half.material; FLR[k].viewport.set(0,0,a,b); FLR.half.material=mat; rn.setRenderTarget(FLR[k]); rn.render(FLR.halfScene,cam); FLR.half.material=m; u.value=FLR[k].texture; };
  if(show){ const g=U.uLogo.value.x; U.uLogoR.value.set(Math.cos(g),Math.sin(g),SHOWUP.swap?.5:0); also('lit2',FLR.lamps,U.tLit2); } if(GLASS.on) also('glow',GLASS.glow||(GLASS.glow=new THREE.ShaderMaterial({uniforms:U,vertexShader:FLR_VS,fragmentShader:glassGlowFS(),depthTest:false,depthWrite:false,toneMapped:false})),U.tGlow); cam.layers.mask=l;
}

// ---------- the floor of light ----------
// The other court: two panes of safety glass over a field of diodes, as it lies in the newest halls. It can show anything, so it takes part in the game: the half where they play glows in the colour of the side that attacks, every bounce of the ball
// sends out a ring, a basket a wave, a three lights up its line. It stands on the same shadows and reflections as the wood (tLit); what the wood had to be lit for shines by itself here.
const GLASS_N=8, GLASS={on:false,waves:[],was:null,arc:0,hot:0,cut:true};
const glassTell=`vec4 D=texture2D(tLine,b*vec2(${(FLR_M/FLR_W).toFixed(9)},${(-FLR_M/FLR_H).toFixed(9)})+vec2(${(.5/FLR_W).toFixed(9)},${((14.16*FLR_M+.5)/FLR_H).toFixed(9)}))`, glassFoot=FLR_FOOT+`float f=max((D.a*fp.x+sqrt(1.-D.a*D.a)*fp.y)*${(1/FLR_R).toFixed(5)},1e-4),n=max(.5/f,1.),h=.5+.5*n;`, GLASS_RIM='exp(-abs(D.z-.5)*7.)-.031';
// The light has no edges finer than two points of the screen, so all of it is worked out in a picture of half the size (glassGlowFS, drawn by floorLit after the shadows): a quarter of the points, and the glass costs no more than the wood.
// Every point of the screen by itself has only the lines, the words, the diodes from close by, and what the panes mirror (glassFS). rgb: the root of half the light
const glassGlowFS=()=>`varying vec2 vP; uniform sampler2D tMark,tLine; uniform vec3 uEye,uTeam[6]; uniform vec4 uGlow,uTurn,uRing[${GLASS_N}],uRingC[${GLASS_N}]; uniform float uFloorT,uPix,uFade[${GLASS_N}];
  float rnd(vec2 p){ return fract(sin(dot(p,vec2(41.31,289.17)))*43758.5453); }
  void main(){ vec2 p=vP,m=p-vec2(0.,14.),b=abs(m); ${glassTell}; ${glassFoot.replace(/uPix/g,'(2.*uPix)')}
    vec2 c=clamp(h-D.yz*n,0.,1.); c*=c*(3.-2.*c); float near=D.x<.999?max(exp((.5-D.x)*7.)-.031,0.):0.,far=length(fp),t=uFloorT,qy=14.-b.y; vec2 e=b-vec2(7.5,14.); float outer=clamp(.5+max(e.x/fp.x,e.y/fp.y),0.,1.),in3=c.y*(1.-outer);
    // a net of six-sided cells, 42 cm wide. cc: the middle of the one this point lies in; cut: each is cut like a stone, lighter towards the basket, and no two are quite the same
    float net,cell,on,rn,cut; vec2 cc; { vec2 q=m*2.4; const vec2 s=vec2(1.,1.7320508); vec4 C=floor(vec4(q,q-vec2(.5,1.))/s.xyxy)+.5,u=vec4(q-C.xy*s,q-(C.zw+.5)*s); vec2 g=u.xy,id=C.xy; if(dot(u.zw,u.zw)<dot(u.xy,u.xy)){ g=u.zw; id=C.zw+.5; } cc=p-g/2.4; rn=rnd(id);
      cut=dot(g,vec2(.35,m.y<0.?-.94:.94)); g=abs(g); float d=dot(g,s*.5),r=.5-max(d,g.x),k=far*2.4; cut=(1.+(.75*cut+.20*rn-.10)*min(r/(1.8*(d>g.x?dot(fp,s*.5):fp.x)),1.))*(1.-.45*clamp((.030+k*.5-r)/k,0.,1.)*min(1.,.075/k)); on=pow(.5+.5*sin(t*(.5+rn)+rn*50.),10.); net=clamp((.016+k*.5-r)/k,0.,1.)*min(1.,.040/k); cell=smoothstep(.0,.12,r); }
    vec3 s1,s2,s3; if(uTurn.w>.5?m.y<0.:distance(cc,uTurn.xy)<uTurn.z){ s1=uTeam[0]; s2=uTeam[1]; s3=uTeam[2]; } else { s1=uTeam[3]; s2=uTeam[4]; s3=uTeam[5]; }   // on a full court by halves. On half a court the colour of the other side spreads from the ball, cell by cell
    // the ground: light that is brightest under the basket and sinks to a deep, pure tone at the three-point line; outside it a dark blue that glows once more along that line, darker still when the blue side attacks. Clouds of light drift through both. a3: how far it is to that line
    float au=.5+.25*(sin(m.x*.55+t*.35+sin(m.y*.31-t*.22)*1.7)+sin(m.y*.43-t*.28+sin(m.x*.47+t*.19)*1.9)),a3=qy<4.294?b.x-6.71:length(vec2(b.x,qy-1.575))-7.24,to=clamp(-a3*.138,0.,1.),band=pow(.5+.5*sin(m.x*.35+m.y*.62-t*.9),4.);
    vec3 E=mix(mix(vec3(.0025,.013,.082),vec3(.004,.044,.235),au)*((.80+1.1*exp(-max(a3,0.)*.6))*(1.-.95*s1.z)),mix(mix(s3,s1,smoothstep(0.,.42,to+au*.16-.08)),s2,smoothstep(.45,1.,to)*(.65+.35*au))*(.82+.36*au),in3)*mix(cut,1.,outer);
    E+=(E*2.4+s1*.10+vec3(.004,.012,.030))*(net*(1.-outer)*(.10+.90*band))+E*(.55*on*cell+.22*band);   // the net only shows where a band of light passes through it, and now and then one cell lights up
    // rings and waves: the ring itself, and the cells it runs through. They do not fade, they go out one by one
    vec4 W=vec4(0.); for(int i=0;i<${GLASS_N};i++){ if(float(i)>=uGlow.z) break; vec4 q=uRing[i],g=uRingC[i]; float d=(distance(p,q.xy)-q.z)/q.w,o=(distance(cc,q.xy)-q.z)/(q.w+.12),a=g.a*(uFade[i]*exp(-d*d)*(.30+.9*net)+.85*cell*smoothstep(rn*.75,rn*.75+.2,uFade[i]*exp(-o*o)*1.15)); W+=vec4(g.rgb*a,a); } W.rgb/=max(W.a,.001); W.a=min(W.a,1.);
    // the lane, brighter: bands of light run through it towards the basket
    if(D.y<.5+f){ if(b.y>4.){ float s=fract(qy*1.05+b.x*.62+t*.6),z=min((fp.y*1.05+fp.x*.62)*2.4,.5),in1=max(exp((D.y-.5)*8.)-.02,0.); s=mix(s,.5,z*z*4.)*(1.-smoothstep(1.-z,1.,s)); E=mix(E,mix(s1*1.10,s2*1.05,exp(-qy*.34))*((.58+.95*s*s*s+.9*in1)*(.45+.55*cut)),c.x*.97); }
      else { float r=length(m); E=mix(E,vec3(.110,.0025,.008)*(1.3-.35*r),c.x); } }
    { float a=smoothstep(.12,.36,W.a); E=mix(E*(1.+5.*W.a)+W.rgb*W.a*.22,W.rgb*cut*(.25+.75*W.a),a); W.a=a; }
    // round the court: dark glass and arrows of light that run along the lines
    if(outer>0.){ vec3 A=vec3(.010,.013,.026); if(max(b.x-9.,b.y-16.2)<0.){ vec2 s=vec2(m.x<0.?-1.:1.,m.y<0.?-1.:1.); float u=e.x>e.y?m.y*s.x:-m.x*s.y,v=abs(max(e.x-.78,e.y-1.12)),a=u*1.7+v*1.5,i=floor(a),z=(fp.x+fp.y)*2.2,k=.5+.5*sin(i*.62-t*4.2); a-=i; k*=k;
        A+=(s1*(.9+3.4*k)+vec3(.05)*k*k)*(smoothstep(0.,z,a)*smoothstep(.36+z,.36,a)*smoothstep(.54,.50,v)*smoothstep(.03,.03+z,abs(e.x-e.y))); } E=mix(E,mix(A,W.rgb*.6,W.a),outer); }
    if(max(b.x,b.y)<4.65&&dot(m,m)>3.){ vec4 L=vec4(0.,-.02217742,-.04435484,0.); vec2 o=vec2(.60546875,.1572); ${FLR_MARKS} E+=(E*1.5+vec3(.004,.014,.040))*max(k.r,k.g*.6)*(1.-in3); }   // a very large emblem round the circle in the middle
    // the light that the lines throw into the glass, and the joints between the panes
    E+=near*(E*1.3+vec3(.035,.050,.085)); if(uGlow.x>0.&&D.z<.999&&D.z>0.) E+=max(${GLASS_RIM},0.)*uGlow.x*vec3(1.3,.75,.16);
    { vec2 g=abs(fract(p*vec2(1.,.5)+vec2(.5,0.))-.5)*vec2(1.,2.); g=.5*vec2(1.,2.)-g; vec2 a=clamp((.003-g)/fp+.5,0.,1.)*min(vec2(1.),.006/fp); E*=1.-.75*max(a.x,a.y); }
    gl_FragColor=vec4(sqrt(E*.5)+(fract(52.98292*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*.00392157-.00196078),1.); }`;
const glassFS=()=>`varying vec2 vP; uniform sampler2D tMark,tLine,tLit,tGlow,tWord; uniform vec3 uSun,uEye,uWord; uniform vec4 uLit,uGlow,uShow,uDeep,uTone; uniform float uFloorT,uPix,uLed;
  #ifdef SHOW
  uniform vec3 uFloor,uLogoR; uniform vec4 uLogo,uHalf; uniform sampler2D tLogo,tLit2;
  ${HOUSE_GLSL}
  #endif
  void main(){ vec2 p=vP,m=p-vec2(0.,14.),b=abs(m),uv=min(gl_FragCoord.xy,uLit.zw)*uLit.xy; ${glassTell},l=texture2D(tLit,uv); vec3 E=texture2D(tGlow,uv).rgb; l.rgb*=l.rgb; E*=E*2.;
    if(D.x<.999){ ${glassFoot} float w=clamp(h-D.x*n,0.,1.); w*=w*(3.-2.*w)*min(1.,.396875*n+.15); if(w>0.) E=mix(E,vec3(.94,.96,1.)+(D.z<.999&&D.z>0.?max(${GLASS_RIM},0.)*uGlow.x:0.)*vec3(.5,.1,-.5),w); }   // only within 13 cm of a white line
    if(max(b.x,b.y)<1.8&&dot(m,m)<3.24){ ${FLR_FOOT} vec4 L=vec4(0.,-.12568306,-.25136612,0.); vec2 o=vec2(.25,.5); ${FLR_MARKS} E=mix(mix(E,mix(vec3(1.,.40,.040),vec3(.66,.135,.004),clamp(.5+m.x*.33,0.,1.)),k.g),vec3(.95,.95,1.),k.r)*(1.+1.1*smoothstep(.5,0.,abs((m.x+m.y)*.707-fract(uFloorT*.12)*18.+6.))); }
    if(max(b.x-7.5,b.y-14.)>0.){ ${FLR_FOOT} vec2 e=b-vec2(7.5,14.),s=vec2(m.x<0.?-1.:1.,m.y<0.?-1.:1.),r=b-vec2(9.,16.2); float rail=max(r.x,r.y),fr=r.x>r.y?fp.x:fp.y,bar=e.x-.78;
      if(uWord.y>.003&&rail<0.&&e.x>e.y&&abs(bar)<.60){ float y=.5-s.x*bar*.8333,q=fract(m.y*s.x*.8+abs(bar)*.8-uFloorT*.5),z=(fp.x+fp.y)*1.2; vec3 T=uDeep.rgb*.7+uShow.rgb*(.08+.60*smoothstep(0.,z,q)*smoothstep(.62+z,.62-z,q)),
        W=textureGrad(tWord,vec2(-m.y*.052+uFloorT*.11,1.-(uWord.x+1.-clamp(y,.02,.98))*${(1/WORD_ROWS.length).toFixed(6)}),vec2(gx.y*-.052,gx.x*${(-.8333/WORD_ROWS.length).toFixed(6)}),vec2(gy.y*-.052,gy.x*${(-.8333/WORD_ROWS.length).toFixed(6)})).rgb; E=mix(E,mix(mix(T,uTone.rgb*.9,W.b),mix(vec3(.95,.92,.86),uTone.rgb,uDeep.w*.8),W.r*uWord.z),uWord.y); }   // what the boards say runs along the sides of the court as well, upright for the cameras
      vec4 L=vec4(0.); vec2 o=vec2(0.); if(e.y>0.){ if(b.x<4.2&&abs(e.y-1.1)<1.){ L=vec4(-s.y*.05952381,0.,0.,s.y*.19); o=vec2(.75,-2.059); } } else if(b.y<2.85&&abs(b.x-8.06)<.5){ L=vec4(0.,-.08680556,-.25,0.); o=vec2(.75,s.x>0.?2.475:-1.555); }
      if(o.x>0.){ ${FLR_MARKS} if(e.y<=0.) k*=1.-uWord.y; E=mix(mix(E,vec3(1.,.50,.08),k.g),vec3(.92,.95,1.),k.r); } rail=(.035-abs(rail))/fr+.5; if(rail>0.) E+=mix(vec3(.25,.50,1.),vec3(1.6,.05,.03),uGlow.y)*(min(1.,rail)*min(1.,.07/fr+.15)*(.8+.8*${FLR_PULSE})); }
    { vec3 v=uEye-vec3(p.x,0.,p.y); float k=1.3-150.*sqrt(dot(v,v)*(1.+dot(v,v)/(v.y*v.y)))*uPix; if(k>0.){ vec2 u=fract(p*100.)-.5; E*=mix(1.,1.9*smoothstep(.46,.22,length(u)),min(k,1.)); } }   // from close by: the single diodes
    #ifdef SHOW
    float zs=p.y-uHalf.x,zg=zs>0.?1.:-1.; ${FLR_LOGO('E=mix(E,t.rgb*t.rgb*1.1,t.a*uLogo.z);')}   // the diodes show the emblem themselves, in its own colours, and nothing else there
    #endif
    float dim=min(l.a*1.34,1.); vec3 al=uSun*vec3(.004,.0045,.006),I=E*(1.28*uLed)*mix(.08,1.,dim*dim),G=l.rgb*min(l.rgb*5.,1.35)*(1.-.40*min(1.,dot(E,vec3(.3,.6,.1))));   // al: how little light the pane itself throws back. What it mirrors only shows where it is bright: a grey veil over everything would turn the red to pink
    #ifdef SHOW
    vec3 S=texture2D(tLit2,min(gl_FragCoord.xy,uLit.zw)*uLit.xy).rgb; S*=S*8.;
    float hs=houseF(p.y); vec3 C=al*(l.a*4.*hs)+G*4.+I*mix(2.7,4.,min(1.,hs))+S*.16;   // in the dark the diodes are turned down by a third
    C=CustomToneMapping((C+.12*dot(C,${FLR_LUM}))/1.12); C=max(1.055*pow(C,vec3(.41666))-.055,0.);
    #else
    vec3 C=al*l.a+G+I; ${FLR_CURVE}
    #endif
    gl_FragColor=vec4(C,1.); }`;
const GLASS_C=[[[.250,.0050,.0065],[.460,.0120,.0080],[.125,.0020,.0070]],[[.003,.052,.330],[.004,.165,.520],[.0025,.022,.165]]].map(t=>t.map(c=>new THREE.Vector3(...c))), GLASS_W=[[.95,.275,.016],[.02,.36,1.0],[.30,.52,1.0]].map(c=>new THREE.Vector3(...c));   // the colours of the two sides: in the middle, under the basket, at the edge (never orange: the ball was lost in it); those of their waves, and of a bounce of the ball
function glassWave(x,z,c,k,speed,wide,life,from=0){ const W=GLASS.waves; if(W.length>=GLASS_N){ const i=W.findIndex(w=>w.k<.45); W.splice(Math.max(i,0),1); } W.push({x,z,c,k,speed,wide,life,r:from,t:0}); }
function glassStep(){   // once a picture (floorGloss): what the floor has to answer to
  const G=GLASS, U=GFX.U, now=performance.now()/1000, dt=clamp(now-(G.at??now),0,.1), b=ballMesh.position, X=x=>game.flip?-x:x, Z=z=>game.flip?28-z:z; G.at=now; const live=game.mode==='game', play=live||game.mode==='practice', near=game.full||!play?game.halfSwap&&live?1:0:game.off===1?1:0;   // on a full court each half has the colour of the side that attacks there, on half a court it changes with the ball
  const T=U.uTeam.value, put=(o,t)=>{ for(let i=0;i<3;i++) T[o+i].copy(GLASS_C[t][i]); }, R=U.uTurn.value, two=game.full||!play; if(two||G.cut||G.two!==two){ put(0,near); put(3,two?1-near:near); R.set(0,14,99,two?1:0); }
  else { if(near!==G.near){ put(3,G.near); put(0,near); R.set(X(b.x),Z(b.z),0,0); glassWave(R.x,R.y,GLASS_W[near],.5,15,.30,1.4); } R.z=Math.min(99,R.z+dt*15); } G.cut=false; G.two=two; G.near=near;
  const S=play&&game.score||[0,0], O=G.was||S, d=[S[0]-O[0],S[1]-O[1]], t=d[0]>0?0:1, n=d[t]; G.was=[S[0],S[1]];   // points: waves run out from under the basket, for a three its line lights up as well
  if(n>0&&n<4){ for(let i=0;i<(n>1?3:1);i++) glassWave(0,Z(RIM.z),GLASS_W[t],n>1?.9-.2*i:.5,9.5,.40,1.9,-1.5*i); if(n===3) G.arc=1; }
  const v=b.y-(G.y??b.y); if(play&&G.v<-.02&&v>=0&&b.y<.34&&dt>0) glassWave(X(b.x),Z(b.z),GLASS_W[2],clamp(-G.v/dt*.05,.08,.4),2.4,.055,.5,.08); G.y=b.y; G.v=v; G.arc=Math.max(0,G.arc-dt*.6);
  const h=live&&!(game.dead>0)&&game.ball&&game.ball.holder; if(h&&Math.hypot(h.x-(G.sx||0),h.z-(G.sz||0))>.8){ G.sx=h.x; G.sz=h.z; glassWave(X(h.x),Z(h.z),GLASS_W[h.team===1?1:0],.20,.4,.30,.55,.01); }   // the cells light up under whoever runs with the ball
  const dance=typeof DANCE!=='undefined'&&DANCE.on, dark=SHOWUP.uOn.value>.5&&SHOWUP.uHouse.value.x<.6&&game.mode!=='menu', win=live&&game.over&&S[0]!==S[1]; G.beat=dance?DANCE.t:(G.beat||0)+dt*2; const c=Math.floor(G.beat); if((dance||dark||win)&&c!==G.count) glassWave(0,14,GLASS_W[win?S[0]>S[1]?0:1:c&1],.6,7,.34,1.9); G.count=c;   // shows, and the end of a game that is won: a ring from the middle on every beat
  const low=live&&game.shotClock<5&&!(game.dead>0); G.hot+=clamp((low?1:0)-G.hot,-dt*3,dt*6);
  for(const w of G.waves){ w.t+=dt; w.r+=w.speed*dt; } G.waves=G.waves.filter(w=>w.t<w.life); let m=0; for(const w of G.waves) if(w.r>0){ const k=1-w.t/w.life; U.uRing.value[m].set(w.x,w.z,w.r,w.wide*(1+.8*w.t/w.life)); U.uFade.value[m]=k; U.uRingC.value[m++].set(w.c.x,w.c.y,w.c.z,w.k); }
  U.uGlow.value.set(G.arc*(.75+.25*Math.sin(now*18)),G.hot*(.55+.45*Math.sin(now*9)),m,0);
}
function floorKind(glass){
  const G=GLASS, U=GFX.U; G.on=glass; if(glass&&!G.play){ const t=new THREE.DataTexture(new Uint8Array(4).fill(128),1,1,THREE.RGBAFormat), V=(n,C)=>({value:Array.from({length:n},()=>new C())}); t.needsUpdate=true; G.flat=t; G.wood=U.tWoodS.value; Object.assign(U,{uShow:SHOW.uShow,uDeep:SHOW.uDeep,uTone:SHOW.uTone,uWord:WORD_U.uWord,tWord:wordTex(),uTeam:V(6,THREE.Vector3),uTurn:{value:new THREE.Vector4()},uGlow:{value:new THREE.Vector4()},uRing:V(GLASS_N,THREE.Vector4),uRingC:V(GLASS_N,THREE.Vector4),uFade:{value:new Float32Array(GLASS_N)},uLed:{value:.44}});
    const mk=show=>new THREE.ShaderMaterial({uniforms:U,vertexShader:FLR_VS,fragmentShader:glassFS(),defines:show?{SHOW:1}:{}}); G.play=mk(false); G.show=focMat(mk(true)); FLR.warm.push(G.show); }
  G.cut=true; if(G.play) U.tWoodS.value=glass?G.flat:G.wood;   // glass has no grain: what it mirrors stays sharp
}
function floorPick(){ const w=FLR.want, g=w==='glass'||w==='auto'&&(game.mode==='menu'||!game.full); if(g!==GLASS.on) floorKind(g); }   // by itself: the glass for half a court and the title, the wood for the full game of the league
function floorChoose(w,byHand){ if(!['auto','wood','glass'].includes(w)) w='auto'; FLR.want=w; document.querySelectorAll('.floorChips .chip').forEach(c=>c.classList.toggle('sel',c.dataset.v===w)); if(byHand) try{ localStorage.setItem('cs3_floor',w); }catch(_){} }
function floorChips(){   // in the settings and in the pause menu, above the choice for the crowd
  document.querySelectorAll('.crowdChips').forEach(c=>{ const l=c.previousElementSibling, long=!!l&&l.tagName==='DIV', n=document.createElement(long?'div':'span'), b=document.createElement('div'); n.textContent='球场地板'; b.className='chips floorChips';
    b.innerHTML=`<button class="chip" data-v="auto">自动${long?'（半场发光玻璃，全场木地板）':''}</button><button class="chip" data-v="wood">木地板</button><button class="chip" data-v="glass">发光玻璃</button>`; b.onclick=e=>{ const v=e.target.dataset.v; if(v) floorChoose(v,true); };
    if(long){ n.className='lbl'; l.before(n,b); } else { const row=document.createElement('div'); row.style.cssText='display:flex;align-items:center;flex-wrap:wrap;gap:6px 14px'; n.style.cssText='font-size:13px;font-weight:700;color:var(--muted);letter-spacing:1px;margin-left:8px'; c.before(row); row.append(c,n,b); } });   // the pause menu has no room for another line on a small phone
  let w=null; try{ w=localStorage.getItem('cs3_floor'); }catch(_){} floorChoose(w,false);
}
