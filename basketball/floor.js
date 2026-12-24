// The hardwood. It fills half of the picture and more, so it is the dearest thing on the screen: whatever is the same for the whole floor, or changes slowly over it, is worked out beforehand.
//  - lines and paint: how far each spot is from the nearest edge, once, into one small picture of a quarter of the court (floorLines). A distance stays sharp however close the camera comes.
//  - what the lacquer shows of lamps and stands, and the pale haze of the lamps on it: soft, so a picture of an eighth of the screen will do (floorGloss), made anew for every frame.
//  - the light: the floor is flat, every lamp lights all of it alike. One colour, worked out here in JavaScript.
// What is left for every point of the screen: the grain of the wood, the outline of the shadows, the reflections of the players.
'use strict';
const FLR={g:null,rt:null,play:null,show:null,env:[.3143,.3020,.2855],L:null,v:null,n:0};   // env: the light of the hall from straight above (scene.environment), times .35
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
  const T=[1.08,1.16,1.27].map(k=>Uint8Array.from({length:256},(_,i)=>Math.round(255*Math.pow(i/255,1.1*k)))); for(let i=0;i<d.length;i+=4){ d[i]=T[0][d[i]]; d[i+1]=T[1][d[i+1]]; d[i+2]=T[2][d[i+2]]; }   // oiled maple: warm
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
const KEY_GLSL=`uniform sampler2D tShadow; uniform float uShN; float tap(vec2 u){ return step(vS.z,dot(texture2D(tShadow,u).ba,vec2(3.89099121e-3,.99609375))); }   // three.js packs the depth into four bytes; the upper two are exact to half a millimetre
  float key(){   // the outline of the shadow, soft over four points of its map. Six of the sixteen are asked first; only where they differ, the rest
    vec2 u=vS.xy; if(vS.z>1.||max(abs(u.x-.5),abs(u.y-.5))>.5) return 1.; float d=1./uShN; vec2 f=fract(u*uShN+.5); u-=f*d;
    float A=tap(u+vec2(-d,-d)),B=tap(u+vec2(2.*d,-d)),C=tap(u+vec2(-d,2.*d)),D=tap(u+vec2(2.*d,2.*d)),E=tap(u),F=tap(u+vec2(d,d)),n=A+B+C+D+E+F; if(n<.5) return 0.; if(n>5.5) return 1.;
    return (E+F+tap(u+vec2(d,0.))+tap(u+vec2(0.,d))+mix(tap(u+vec2(-d,0.)),tap(u+vec2(2.*d,0.)),f.x)+mix(tap(u+vec2(-d,d)),tap(u+vec2(2.*d,d)),f.x)+mix(tap(u+vec2(0.,-d)),tap(u+vec2(0.,2.*d)),f.y)+mix(tap(u+vec2(d,-d)),tap(u+vec2(d,2.*d)),f.y)+mix(mix(A,B,f.x),mix(C,D,f.x),f.y))/9.; }`;   // vS: the place in the shadow map
const FLR_VS='varying vec2 vP; varying vec3 vR,vS; varying float vF; uniform mat4 uReflM,uShM; uniform vec2 uFogD; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xz; vR=(uReflM*w).xyw; vS=(uShM*vec4(w.x,.012,w.z,1.)).xyz-vec3(0.,0.,.0004); w=viewMatrix*w; vF=(-w.z-uFogD.x)/(uFogD.y-uFogD.x); gl_Position=projectionMatrix*w; }';
const floorFS=()=>`varying vec2 vP; varying vec3 vR,vS; varying float vF; uniform sampler2D tWood,tWoodS,tMark,tLine,tRefl,tGlo,tSoft; uniform vec3 cLane,cApron,uFloor,uEye,uKey,uRest,uFog,uGx,uGz; uniform vec4 uSoftBox; uniform vec2 uPool; uniform float uFloorT,uRefl;
  #ifdef SHOW
  ${SHOWUP_GLSL}
  #endif
  ${KEY_GLSL}
  void main(){ vec2 p=vP,gx=dFdx(p),gy=dFdy(p),fp=max(abs(gx)+abs(gy),1e-4),m=vec2(p.x,p.y-14.),b=abs(m); float qy=14.-b.y;
    vec4 wd=texture2D(tWood,p*vec2(.43402778,.21701389)); float tilt=wd.a-.5,sm=textureLod(tWoodS,p*vec2(.18867925,.10309278)+.13,1.).g-.5; vec3 al=wd.rgb*wd.rgb; float grain=dot(al,vec3(.758,.781,.963))+.1215,g1=.70+.32*grain; al*=(1.01+.34*sm)*(1.+.12*tilt);   // no two boards alike
    vec4 D=texture2D(tLine,(vec2(b.x,qy+.16)*${FLR_M}.+.5)*vec2(${(1/FLR_W).toFixed(9)},${(1/FLR_H).toFixed(9)})); vec3 f=vec3((D.a*fp.x+sqrt(1.-D.a*D.a)*fp.y)*${(1/FLR_R).toFixed(5)},max(fwidth(D.yz),1e-4)),c=clamp(.5-(D.xyz-.5)/(f*2.),0.,1.); c*=c*(3.-2.*c); al*=mix(vec3(.80,.70,.61),vec3(1.),c.z);
    // words and emblems: all from one picture, each place with its own turn and size
    vec4 L=vec4(0.); vec2 o=vec2(0.),s=vec2(m.x<0.?-1.:1.,m.y<0.?-1.:1.); float mm=dot(m,m),big=0.; vec2 e=b-vec2(7.5,14.);
    if(mm<3.24){ L=vec4(0.,-.12568306,-.25136612,0.); o=vec2(.25,.5); }
    else if(max(e.x,e.y)<0.){ if(c.z<1.&&max(b.x,b.y)<4.65){ L=vec4(0.,-.02217742,-.04435484,0.); o=vec2(.60546875,.1572); big=1.-c.z; } }   // a very large emblem, stained into the wood round mid-court
    else if(e.y>0.){ if(b.x<4.2&&abs(qy+1.1)<1.) { L=vec4(-s.y*.05952381,0.,0.,s.y*.19); o=vec2(.75,-2.059); } }
    else if(b.y<2.85&&abs(b.x-8.06)<.5){ L=vec4(0.,-.08680556,-.25,0.); o=vec2(.75,s.x>0.?2.475:-1.555); }   // both to be read from the side of the cameras
    vec2 lg=vec2(0.); if(o.x>0.) lg=smoothstep(.15,.85,textureGrad(tMark,vec2(dot(L.xy,m),dot(L.zw,m))+o,vec2(dot(L.xy,gx),dot(L.zw,gx)),vec2(dot(L.xy,gy),dot(L.zw,gy))).rg);
    if(big>0.){ al*=1.-vec3(.30,.40,.47)*(max(lg.r*.55,lg.g)*big); lg=vec2(0.); }
    // paint: the lane grows darker towards the free-throw line and carries slanted bands
    if(c.y>0.){ float in1=step(qy,6.5),band=smoothstep(.0,.06,abs(fract((p.x+qy)*.55)-.5)-.25); al=mix(al,cLane*(g1*mix(1.12,.74,smoothstep(0.,5.8,qy))*(1.-.14*band*in1*c.y)),c.y*.95); vec2 gd=vec2(b.x-2.30,abs(qy-2.895)-2.755); float gf=gd.x>gd.y?fp.x:fp.y,ga=clamp(.5+(.011-abs(max(gd.x,gd.y)))/(gf*1.7),0.,1.); al=mix(al,vec3(.60,.40,.13),.8*c.y*in1*ga*ga*(3.-2.*ga)*min(1.,.022/gf+.15)); }
    float outer=0.,fall=1.,apron=clamp(.5+(e.x>e.y?e.x/fp.x:e.y/fp.y),0.,1.); vec2 r=b-vec2(9.,16.2); float rail=max(r.x,r.y); vec3 em=vec3(0.);
    if(apron>0.){ al=mix(al,cApron*g1,apron*.96); outer=clamp(.5+(r.x>r.y?r.x/fp.x:r.y/fp.y),0.,1.); al=mix(al,vec3(.052,.050,.064)*(.7+.6*grain),outer); fall=1.-.45*smoothstep(7.4,11.,max(b.x,b.y-6.6));
      if(abs(rail)<1.2){ float q=abs(rail),run=p.x*s.y-p.y*s.x,pu=pow(.5+.5*sin(run*.28+uFloorT*1.6),6.),fr=r.x>r.y?fp.x:fp.y; em=vec3(.36,.62,1.)*(clamp((.035-q)/fr+.5,0.,1.)*min(1.,.07/fr+.15)*(.75+.8*pu)+.075*exp(-q*4.5)*(.7+.9*pu)); } }   // a line of light let into the floor all round the court, with a brighter pulse that runs along it
    al=mix(al,vec3(.72,.42,.03),lg.g); al=mix(al,vec3(.80),lg.r); float w=c.x*min(1.,.1984375/f.x+.15)*step(b.x,7.51); al=mix(al,vec3(.86,.86,.84),w*mix(w,1.,min(al.g*2.,1.))*.96); al*=uFloor*fall;
    vec3 v=uEye-vec3(p.x,0.,p.y); vec2 ru=vR.xy/vR.z,g=v.xz/v.y; g=(vec2(.182,.286)+g*dot(g,vec2(.182,.286)))*.5; vec3 q=vR+tilt*(uGx*g.x+uGz*g.y);   // every board lies a little differently and shows another part of the lamps
    vec4 G=texture2D(tGlo,q.xy/q.z); vec3 C=al*(uKey*mix(.42,1.,key())+uRest)*(1.-.30*outer)+em+G.a*G.a*(.5-.38*outer);
    #ifdef SHOW
    if(uOn>.5) C=showFloor(C,al,em,p,outer);
    #endif
    vec4 so=texture2D(tSoft,(p-uSoftBox.xy)*uSoftBox.zw),a=texture2D(tRefl,clamp(ru+tilt*vec2(.0016,.0030),.002,.998));
    C*=(1.-.40*so.r)*(1.-.36*so.g)*(1.-.32*so.b)*(1.-.94*min(1.,so.a)); vec3 R=a.rgb*a.rgb/max(a.a,.02)+G.rgb*G.rgb*((4.6+3.6*sm)*(1.-a.a));
    float t=1.-v.y*inversesqrt(dot(v,v)),F=.105+.88*t*t*t,gl=(1.-.40*outer)*(1.-.35*w)*(.92+.5*sm),pool=mix(1.12,.80,smoothstep(6.,18.,length((p-uPool)*vec2(1.15,.80))));
    C=(C*.75+dot(C,vec3(.075,.15,.025)))*(.97*pool*(1.-F*.55*uRefl*gl)*(1.-min(.55,a.a*F*1.4)*gl))+R*(F*(1.+.9*a.a)*gl*uRefl);
    C=CustomToneMapping(C); C=max(1.055*pow(C,vec3(.41666))-.055,0.); gl_FragColor=vec4(mix(C,uFog,max(vF,0.)*vF),1.); }`;
// The shader takes a quarter of the colour out of the whole floor, which is right for bare wood. Paint gets that quarter beforehand, so that it comes out as rich as it was meant
function floorInk(hex){ const c=new THREE.Color(hex).convertSRGBToLinear(), l=c.r*.3+c.g*.6+c.b*.1; for(const k of 'rgb') c[k]=c[k]*1.36-l*.36; return c; }
function floorBuild(scene){
  WORDS.push(()=>{ const t=GFX.U.tMark.value; GFX.U.tMark.value=markTex(); t.dispose(); });
  const W=woodTex(), v3=(...a)=>({value:new THREE.Vector3(...a)}), nil=()=>({value:null}), U=GFX.U={tWood:{value:W[0]},tWoodS:{value:W[1]},tMark:{value:markTex()},tLine:{value:floorLines()},tGlo:nil(),tShadow:nil(),uFloorT:{value:0},tRefl:nil(),uReflM:{value:new THREE.Matrix4()},uRefl:{value:0},uFloor:v3(.440,.440,.452),tStand:nil(),tSoft:nil(),uSoft:{value:0},uSoftBox:{value:SOFT.box},uVP:{value:new THREE.Matrix4()},uPool:{value:new THREE.Vector2(0,14)},uStand:{value:0},uLamp:{value:7.6},
    uHouse:SHOWUP.uHouse,uHalf:SHOWUP.uHalf,uSpot:SHOWUP.uSpot,uSpotC:SHOWUP.uSpotC,uLogo:SHOWUP.uLogo,tLogo:SHOWUP.tLogo,uOn:SHOWUP.uOn,cLane:{value:floorInk('#8d1024')},cApron:{value:floorInk('#760f22')},
    uEye:v3(),uKey:v3(),uRest:v3(),uGx:v3(),uGz:v3(),uShM:{value:new THREE.Matrix4()},uShN:{value:2048},uFog:{value:scene.fog.color},uFogD:{value:new THREE.Vector2(scene.fog.near,scene.fog.far)}};
  const mk=show=>new THREE.ShaderMaterial({uniforms:U,vertexShader:FLR_VS,fragmentShader:floorFS(),defines:show?{SHOW:1}:{},extensions:{derivatives:true}}); FLR.play=mk(false); FLR.show=mk(true);
  const f=new THREE.Mesh(new THREE.PlaneGeometry(BOWL.X*2+.02,BOWL.Z*2-.80),FLR.show); f.rotation.x=-Math.PI/2; f.position.set(-.43,0,14);   /* as far as the front of the stands: it is drawn over their picture and would hide the first rows */ f.layers.set(L_MAIN); scene.add(f); GFX.ground=f;
}
function floorGloss(rn,cam){   // before the main picture, once the stands and the shadows are drawn
  const U=GFX.U, K=GFX.key, h=Math.max(120,Math.round((rn.getDrawingBufferSize(FLR.v||(FLR.v=new THREE.Vector2())).y)/8)), w=Math.round(h*cam.aspect);
  if(!FLR.g){ const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3)); const V=()=>[0,1,2].map(()=>new THREE.Vector3()), u=FLR.u={uInv:{value:null},uCam:{value:null},uEye:U.uEye,uLd:{value:V()},uLc:{value:V()},tStand:U.tStand,uVP:U.uVP,uStand:U.uStand,uLamp:U.uLamp};
    const o=new THREE.Mesh(g,new THREE.ShaderMaterial({uniforms:u,vertexShader:FLR_GLOSS.vs,fragmentShader:FLR_GLOSS.fs,depthTest:false,depthWrite:false,toneMapped:false})); o.frustumCulled=false; FLR.g=new THREE.Scene(); FLR.g.add(o); FLR.cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
    FLR.L=[]; FLR.sky=[]; scene.traverse(o=>{ if(o.isDirectionalLight) FLR.L.push(o); else if(o.isHemisphereLight) FLR.sky.push(o); }); }
  if(!FLR.rt||FLR.rt.width!==w||FLR.rt.height!==h){ if(FLR.rt) FLR.rt.dispose(); FLR.rt=new THREE.WebGLRenderTarget(w,h,{minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,format:THREE.RGBAFormat,depthBuffer:false,stencilBuffer:false}); FLR.rt.texture.generateMipmaps=false; }
  const e=FLR.env, R=U.uRest.value.set(e[0],e[1],e[2]).multiplyScalar(.9835), u=FLR.u; for(const s of FLR.sky){ const c=s.color, g=s.groundColor, i=s.intensity; R.x+=c.r*i; R.y+=c.g*i; R.z+=c.b*i; SOLID.U.uSky.value.set(c.r,c.g,c.b).multiplyScalar(i); SOLID.U.uGnd.value.set(g.r,g.g,g.b).multiplyScalar(i); }
  FLR.L.forEach((l,i)=>{ if(i>2) return; const d=u.uLd.value[i].copy(l.position).sub(l.target.position).normalize(), c=u.uLc.value[i].set(l.color.r,l.color.g,l.color.b).multiplyScalar(l.intensity); SOLID.U.uLd.value[i].copy(d); SOLID.U.uLc.value[i].copy(c); c.multiplyScalar(Math.max(0,d.y)*(l.userData.floor||1)); if(l===K) U.uKey.value.copy(c); else R.add(c); });
  U.uEye.value.setFromMatrixPosition(cam.matrixWorld); const m=U.uReflM.value.elements; { const y=U.uEye.value.y, k=y/(y+13); U.uGx.value.set(m[0],m[1],m[3]).multiplyScalar(k); U.uGz.value.set(m[8],m[9],m[11]).multiplyScalar(k); } const s=K.shadow; U.uShM.value=s.matrix; U.uShN.value=s.mapSize.x; U.tShadow.value=s.map?s.map.texture:null;
  u.uInv.value=cam.projectionMatrixInverse; u.uCam.value=cam.matrixWorld; rn.setRenderTarget(FLR.rt); rn.render(FLR.g,FLR.cam); U.tGlo.value=FLR.rt.texture; GFX.ground.material=U.uOn.value>.5||!FLR.n++?FLR.show:FLR.play;   // the very first picture uses the other one as well, so that both are ready
}
