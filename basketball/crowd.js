// The lower stands and the people at the court: substitutes, coaches, photographers, the scorer's table. The spectators are in arena.js, as pictures of the people here.
// The people at the court (numbers 0 to 7, on their feet 20 to 23) come from tools/human/crowd.py, with a library of captured ways to sit, clap and cheer; the spectators (8 to 19) from tools/human/fans.py.
// They share one skeleton, so one small table of matrices (a texture) moves the whole arena on the graphics chip. Their picture holds
// colour and soft shadows together; where its alpha is low the cloth, hair or skin takes the colour of the person.
// A spectator has two shapes on the same corners: sitting with a calm face, and on his feet, shouting. How far his body and his face are on the way from one to the other is one number (crowdMien).
'use strict';
const BOWL={X:10.6,Z:17.6,R:1.6,cz:14,d:.85,h:.5,rows:12};   // inner edge of the stands (a rounded rectangle around mid-court), depth and rise of a row
const CROWD={ready:false,failed:false,all:[],sets:[],at:[],chairs:null,cheer:0,t:0,on:true,bias:1,U:null,root:null};

// ---------- where people sit ----------
const bowlHeight=r=>BOWL.h*(r+1);
// the path of a row: straight sides and quarter circles. cb(segment, length along it, function(distance) -> [x, z, facing])
function bowlSegs(o){
  const {X,Z,R,cz}=BOWL, a=X-R, b=Z-R, q=(R+o)*Math.PI/2, S=[];
  S.push([2*b,t=>[X+o,cz-b+t,-Math.PI/2],'side',1]); S.push([q,t=>{ const w=t/(R+o); return [a+Math.cos(w)*(R+o),cz+b+Math.sin(w)*(R+o),-Math.PI/2-w]; },'corner',1]);
  S.push([2*a,t=>[a-t,cz+Z+o,Math.PI],'end',1]); S.push([q,t=>{ const w=Math.PI/2+t/(R+o); return [-a+Math.cos(w)*(R+o),cz+b+Math.sin(w)*(R+o),-Math.PI/2-w]; },'corner',2]);
  S.push([2*b,t=>[-X-o,cz+b-t,Math.PI/2],'side',-1]); S.push([q,t=>{ const w=Math.PI+t/(R+o); return [-a+Math.cos(w)*(R+o),cz-b+Math.sin(w)*(R+o),-Math.PI/2-w]; },'corner',3]);
  S.push([2*a,t=>[-a+t,cz-Z-o,0],'end',-1]); S.push([q,t=>{ const w=Math.PI*1.5+t/(R+o); return [a+Math.cos(w)*(R+o),cz-b+Math.sin(w)*(R+o),-Math.PI/2-w]; },'corner',4]); return S;
}
const AISLE=.55;   // half the width of the stairs between two blocks
const VIP={o:.91,y:.25,w:.62,wall:1.90,led:[1.25,1.83]};   // behind the benches and the scorer's table there are no steps yet: one row of armchairs at the height of the court, and behind it a wall with a band of moving pictures (vipBuild in courtside.js). How far back, how high, how wide a seat is; the top of the wall; where the band runs
function bowlBlocks(kind,len){   // seat ranges on one segment
  if(kind==='side') return [[AISLE,len/2-5.4-AISLE],[len/2-5.4+AISLE,len/2+5.4-AISLE],[len/2+5.4+AISLE,len-AISLE]];
  if(kind==='end') return [[AISLE,len/2-4.4-AISLE],[len/2-4.4+AISLE,len/2+4.4-AISLE],[len/2+4.4+AISLE,len-AISLE]];
  return [[AISLE,len-AISLE]];
}
function bowlSeats(cb){
  for(let r=0;r<BOWL.rows;r++) for(const [len,at,kind,side] of bowlSegs(r*BOWL.d+(r===2?.12:0))){   // the third row sits behind a wall on one side of the hall: room for the feet
    if(r<2&&kind==='side'&&side<0){ if(r){ const [l,f]=bowlSegs(VIP.o)[4], n=Math.floor((l-2*AISLE)/VIP.w); for(let i=0;i<n;i++){ const p=f(AISLE+(l-2*AISLE)*(i+.5)/n); cb(p[0],VIP.y,p[1],p[2],0,kind,side); } } continue; }   // team benches and the scorer's table stand here, and the armchairs behind them
    for(const [a,b] of bowlBlocks(kind,len)){ const n=Math.floor((b-a)/.55+.01); if(n<1) continue; const st=(b-a)/n; for(let i=0;i<n;i++){ const p=at(a+st*(i+.5)); cb(p[0],bowlHeight(r),p[1],p[2],r,kind,side); } }
  }
}
// concrete steps, stairs and rails
function bowlBuild(root){
  const pos=[], nor=[], uv=[], idx=[], N=10, quad=(a,b,c,d,n)=>{ const o=pos.length/3; for(const p of [a,b,c,d]) pos.push(...p); for(let i=0;i<4;i++) nor.push(...n); uv.push(0,0,1,0,1,1,0,1); idx.push(o,o+1,o+2,o,o+2,o+3); };
  for(let r=0;r<BOWL.rows;r++){
    const o0=r*BOWL.d-.43, o1=o0+BOWL.d, y1=bowlHeight(r), y0=r?y1-BOWL.h:0, A=bowlSegs(o0), B=bowlSegs(o1);
    A.forEach(([la,fa,kind,side],s)=>{ const vip=kind==='side'&&side<0; if(r===0&&vip) return; const [lb,fb]=B[s], n=N, low=vip&&r<3?[0,0,VIP.y][r]:y0, top=vip&&r===1?VIP.y:y1;
      for(let i=0;i<n;i++){ const p=fa(la*i/n), q=fa(la*(i+1)/n), P=fb(lb*i/n), Q=fb(lb*(i+1)/n), f=[Math.sin(p[2]),0,Math.cos(p[2])];
        quad([p[0],low,p[1]],[p[0],top,p[1]],[q[0],top,q[1]],[q[0],low,q[1]],f); quad([p[0],top,p[1]],[P[0],top,P[1]],[Q[0],top,Q[1]],[q[0],top,q[1]],[0,1,0]); if(vip&&r===1) for(const [h,k] of [i?0:[p,1],i<n-1?0:[q,-1]].filter(Boolean)) for(const [x,y] of [[0,y1],[BOWL.d,y0]]) quad([h[0]+x,0,h[1]],[h[0]+x,y,h[1]],[h[0]+x-BOWL.d,y,h[1]],[h[0]+x-BOWL.d,0,h[1]],[0,0,-k]); } });   // the last ones: the sides of the steps in the corners, where the low row begins
  }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); g.setIndex(idx);
  const m=new THREE.Mesh(g,standMaterial('#45434b',{STEP:1})); root.add(m); m.layers.set(L_STANDS);
  // stairs: every row is climbed in two steps. Dark carpet, a strip of warm light on every edge, and along the seats two low sides of steel that carry a line of light up to the top
  const at=[]; for(const [len,,kind,side] of bowlSegs(0)){ const c=kind==='side'?[0,len/2-5.4,len/2+5.4,len]:kind==='end'?[0,len/2-4.4,len/2+4.4,len]:[]; at.push(c); }
  const K=courtKit(), warm=[], cool=[], d=new THREE.Object3D(), W=AISLE*2-.10, face=(f,t,o,w,y0,y1,z0,z1)=>{ const g=new THREE.PlaneGeometry(w,Math.hypot(y1-y0,z1-z0)), [x,z,ry]=f(t); g.rotateX(-Math.atan2(z0-z1,y1-y0)); g.translate(o,(y0+y1)/2,(z0+z1)/2); g.rotateY(ry); g.translate(x,0,z); return g; };   // a strip across the stairs at place t of the path f, from height y0, z0 in front of the path, to y1, z1
  for(let r=1;r<BOWL.rows;r++) bowlSegs(r*BOWL.d-.43).forEach(([len,f,kind,side],s)=>{ const low=kind==='side'&&side<0, y=bowlHeight(r), h=y-.25; if(low&&r<3) return; for(const t of at[s]){
    const up=(a,b)=>v=>v>(a+b)/2?1:.34; K.put(face(f,t,0,W,h,y,.004,.004),'#3d3b44',up(h,y)).put(face(f,t,0,W,y+.004,y+.004,.004,-.43),'#38363e',1); if(!low||r>3) K.put(face(f,t,0,W,y-.5,h,.43,.43),'#3d3b44',up(y-.5,h)); K.put(face(f,t,0,W,h,h,.43,0),'#38363e',1);   // darker where a step meets the one below
    warm.push(face(f,t,0,W-.10,y+.006,y+.006,.006,-.034),face(f,t,0,W-.10,y-.016,y+.006,.006,.006)); } });
  bowlSegs(0).forEach(([,,kind,side],s)=>at[s].forEach(t=>{ const r0=kind==='side'&&side<0?2:1, P=(r,u,y)=>{ const [x,z]=bowlSegs(r*BOWL.d-.43)[s][1](t+u); return [x,bowlHeight(r)+y,z]; }; for(const u of [-1,1]){ const a=P(r0,u*(AISLE-.035),-.02), b=P(BOWL.rows-1,u*(AISLE-.035),-.02); K.put(hoopBeam(a,b,.05,.22),'#3c3a42',.8); a[1]+=.135; b[1]+=.135; cool.push(hoopBeam(a,b,.03,.022)); } }));
  const put=(g,m)=>{ const o=new THREE.Mesh(g,m); o.layers.set(L_STANDS); root.add(o); }; put(K.make(),standMaterial('#ffffff',{VCOL:1})); { const nw=warm.reduce((n,g)=>n+g.attributes.position.count,0), g=hoopMerge([...warm,...cool]), n=g.attributes.position.count, c=new Float32Array(n*3); for(let i=0;i<n;i++) c.set(i<nw?[.86,.64,.36]:[.42,.66,1.0],i*3); g.setAttribute('color',new THREE.BufferAttribute(c,3)); put(g,new THREE.MeshBasicMaterial({side:THREE.DoubleSide,vertexColors:true})); }   // the warm lights of the steps and the cool ones of the handrails: one mesh, one draw
  const rails=[]; bowlSegs(0).forEach(([,,kind,side],s)=>at[s].forEach(t0=>{ for(const [r0,r1] of [[2,5],[6,9]]){ const sg=r=>{ const [l,f]=bowlSegs(r*BOWL.d)[s], [l0]=bowlSegs(0)[s]; const p=f(t0*l/l0); return [p[0],bowlHeight(r)+.92,p[1]]; }; rails.push([sg(r0),sg(r1)]); } }));
  const rm=new THREE.InstancedMesh(new THREE.CylinderGeometry(.02,.02,1,6),standMaterial('#a9aeb9'),rails.length*4), up=new THREE.Vector3(0,1,0), v=new THREE.Vector3(); let k=0;
  const seg=(a,b)=>{ v.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]); const l=v.length(); d.position.set((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2); d.quaternion.setFromUnitVectors(up,v.divideScalar(l)); d.scale.set(1,l,1); d.updateMatrix(); rm.setMatrixAt(k++,d.matrix); d.scale.set(1,1,1); };
  for(const [a,b] of rails){ seg(a,b); for(const t of [0,.5,1]){ const p=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]; seg([p[0],p[1]-.92,p[2]],p); } } root.add(rm); rm.layers.set(L_STANDS);
}

// ---------- the look ----------
// Hair takes the colour of the person as well, and the darker it gets the browner it is: with grey and fair hair on the pictures there is everything down to nearly black
const CROWD_HAIR='vec3 hair(float h){ return h*mix(mix(vec3(1.,.66,.48),mix(vec3(1.,.50,.28),vec3(1.,.66,.33),smoothstep(.15,.42,h)),smoothstep(.04,.10,h)),vec3(1.,.96,.90),smoothstep(.50,.72,h)); }';
const CROWD_NEAR='uniform float uRich; float crowdNear(){ return (uShade-.72)*3.5714; } float crowdDeep(){ return mix(.4*uRich,1.,crowdNear()); }';   // Near: 1 while the stands are the picture, otherwise 0. Deep: how dark it gets between the people, further down
const CROWD_VERT=`
#include <common>
attribute vec4 aN; attribute vec4 aW;
#ifdef CREW
uniform vec4 uMan[CREW*7]; vec4 iPos,iClip,iCheer,iVar,iTint,iMisc,iLow;
#else
attribute vec4 iPos,iClip,iCheer,iVar,iTint,iMisc,iLow;
#endif
#ifdef VCOL
attribute vec4 aC;
#endif
#ifdef PLUSH
attribute vec4 aD; varying vec3 vR; varying vec4 vD;
#endif
#ifdef MIEN
attribute vec4 aP,aM;   // the second shape: how far away every corner is, which way it looks. The last number of aN and aM: how much more or less light there is than in the picture (.5: as much), of aP: how much there is in the picture
#endif
uniform sampler2D tBones; uniform float uTime,uShade; uniform vec3 uBall,uHead,uRow;
varying vec3 vN,vP,vTint; varying vec2 vUv; varying vec4 vC; varying float vAo,vFlag;
#ifdef BAKE
varying vec2 vCell,vCut; varying vec4 vBox;
#endif
#ifdef SPOT
uniform vec4 uSpot[SPOT]; uniform vec3 uSpotC[SPOT]; varying vec3 vSpot;
#endif
${CROWD_NEAR}
vec4 r0,r1,r2;
${CROWD_HAIR}
float headed(float j){ return j==4.?.5:j==5.
#ifdef CUT
  ||j>29.5&&j<41.5   // the hair of the dancers hangs on joints of its own
#endif
  ?1.:0.; }
void addBone(float j,float f,float w){ int x=int(j)*3,y=int(f); r0+=w*texelFetch(tBones,ivec2(x,y),0); r1+=w*texelFetch(tBones,ivec2(x+1,y),0); r2+=w*texelFetch(tBones,ivec2(x+2,y),0); }
void addClip(vec2 C,float t,float w){
  float f=mod(t,C.y),i=floor(f);
#ifdef COARSE
  addBone(aW.x,C.x+i,w*aW.z/255.); if(aW.z<254.) addBone(aW.y,C.x+i,w*(1.-aW.z/255.));
#else
  float k=f-i,n=C.x+mod(i+1.,C.y),b=aW.z/255.; addBone(aW.x,C.x+i,w*(1.-k)*b); addBone(aW.x,n,w*k*b); if(aW.z<254.){ addBone(aW.y,C.x+i,w*(1.-k)*(1.-b)); addBone(aW.y,n,w*k*(1.-b)); }
#endif
}
void main(){
#ifdef CREW
  { int k=int(aW.w+.5)*7; iVar=uMan[k+3]; if(iVar.x<.01){ gl_Position=vec4(2.,2.,2.,1.); return; } iPos=uMan[k]; iClip=uMan[k+1]; iCheer=uMan[k+2]; iTint=uMan[k+4]; iMisc=uMan[k+5]; iLow=uMan[k+6]; }   // sitter.js: aW.w says which man of the row this is
#endif
  r0=r1=r2=vec4(0.); float t=uTime*15.*iVar.w+iVar.z, wC=iCheer.z, wS=iCheer.w, wI=max(0.,1.-wS-wC);   // how much of sitting, clapping and standing: see crowdUpdate
  if(wI>0.) addClip(iClip.xy,t,wI); if(wC>0.) addClip(iClip.zw,t,wC); if(wS>0.) addClip(iCheer.xy,t,wS);
  vec4 p=vec4(position,1.), N=aN; float hd=mix(headed(aW.y),headed(aW.x),aW.z/255.);
#ifdef MIEN
#ifdef BAKE
  float e=iLow.y;
#else
  float e=iMisc.y;
#endif
  e=mix(floor(e)/63.,fract(e)*1.01,smoothstep(.2,.7,hd)); p.xyz+=aP.xyz*e; N=mix(aN,aM,e);
#endif
#ifdef PLUSH
  vR=position; vD=aD; vUv=vec2(aN.w,iMisc.y); p.xyz+=(aN.xyz+vec3(0.,-.45*iMisc.y,0.))*(.022*aC.a*iMisc.y);   // the pile of a plush suit: its skin is drawn again and again, each time a little further out (iMisc.y, mediaStep), and the tips hang down a little
  if(aW.w>1.5){ float f=t*.2618; p.xyz+=(aW.w-2.)*.01*vec3(.085*sin(f-1.1),.03*sin(2.*f-.7),.04*sin(f-2.)); }   // what is loose on him swings after him, once to and fro in a loop of his dance (24 pictures): the tail, the ears, the flames on his head
#endif
  vec3 q=vec3(dot(r0,p),dot(r1,p),dot(r2,p)), n=vec3(dot(r0.xyz,N.xyz),dot(r1.xyz,N.xyz),dot(r2.xyz,N.xyz));
  // the head follows the ball
  float m=iVar.y; q.x*=m; n.x*=m;
  if(hd>0.){ vec4 b=vec4(uHead,1.); vec3 c=vec3(dot(r0,b)*m,0.,dot(r2,b)); float a=atan(uBall.x-iPos.x,uBall.z-iPos.z)-iPos.w; a=mod(a+PI,PI2)-PI; a=clamp(a,-.95,.95)*hd*iMisc.w; float s=sin(a),o=cos(a); vec3 d=q-c; q=c+vec3(d.x*o+d.z*s,d.y,d.z*o-d.x*s); n=vec3(n.x*o+n.z*s,n.y,n.z*o-n.x*s); }
  q*=iVar.x; float s=sin(iPos.w),c=cos(iPos.w); vec3 w=vec3(q.x*c+q.z*s,q.y,q.z*c-q.x*s)+iPos.xyz; w.x=min(w.x,iPos.x<-12.3&&iPos.y<1.6&&w.y<1.93?-11.93:1e3); vN=vec3(n.x*c+n.z*s,n.y,n.z*c-n.x*s); vP=w; vAo=aN.w; vFlag=aW.w;   // shoes of the row above the wall stay behind it
#ifdef VCOL
  vC=aC;
#else
  vUv=uv;
#endif
#ifdef SPOT
  vSpot=vec3(0.); for(int i=0;i<SPOT;i++){ vec4 q=uSpot[i]; if(q.w>0.) vSpot+=uSpotC[i]*(q.w*smoothstep(1.2,.6,distance(w.xz,q.xy)/q.z)); } vSpot*=.62+.38*normalize(vN).y;   // the beams of a show in the dark hall (SHOWUP in gfx.js), from above, on whoever stands in one
#endif
#ifdef CREW
  vFlag=0.; vTint=vec3(1.);
#else
  vTint=aW.w<.5?vec3(1.):aW.w<1.5?iTint.rgb:aW.w<2.5?iLow.rgb:aW.w<3.5?hair(iTint.a):aW.w<4.5?vec3(iMisc.x):vec3(.15,.40,.40);
#endif
#ifdef CREW
  vAo=iMisc.z*aN.w;
#else
  vAo=iMisc.z*(iPos.y>.2?mix(uRow.x+.08*crowdNear(),uRow.y-.17*crowdNear(),smoothstep(.5,6.,iPos.y))*mix(.5-.16*crowdDeep(),1.,smoothstep(.15,.85+.35*crowdDeep(),w.y-iPos.y)):1.);   // the lamps are aimed at the court: the rows sink into the dark
#ifdef MIEN
  { float u=max(dot(normalize(n),vec3(0.,.7413,.6712)),0.); vC=vec4(2.*N.w,aP.w,0.,step(iPos.y,.2)); vC.z=min(vC.x*vC.y/(.50+(.35+.16*u)*u),1.); vAo*=vC.x; }   // the same light as in the picture, with nothing in the way: what is missing is how closed the place is
#endif
#endif
#ifdef BAKE
  { vec3 e=w-iPos.xyz; vCell=vec2(e.x,dot(e,vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]))); vBox=vec4(iMisc.xyz,iLow.x); vCut=vec2(iLow.w,(aW.x==5.?aW.z/255.:0.)+(aW.y==5.?1.-aW.z/255.:0.)); vAo=2.*N.w; }   // where he is in his picture: see arena.js
#endif
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}`;
// White shirts in the stands must not outshine the game: what is very bright there comes down, and behind a close picture of the players the rows lie a little darker (uShade; not when the director shows the stands themselves, see fanMood).
// The armchairs at the court are in its light: there is hardly any air (gfxAir in gfx.js) before them, and their people keep their colours. 0 there, 1 from the third row on. o: how far behind the edge of the court (m)
const CROWD_AIR='float crowdAir(float o){ return smoothstep(1.3,2.,o); }';
const CROWD_SOFT='uniform float uShade; '+CROWD_NEAR+' vec3 crowdSoft(vec3 f,float d){ float k=crowdNear(), r=max(k,uRich); f*=mix(uShade,1.,smoothstep(9.,30.,d)); f*=1.+(r-k)*(clamp(.70+2.4*dot(f,vec3(.3,.6,.1)),.70,1.28)-1.); return f/(1.+mix(1.2,.8,r)*max(0.,dot(f,vec3(.3,.6,.1))-mix(.20,.36,r))); }';
// The light on people: warm from the lamps over the court, cooler where they turn away from them, and a thin cold edge from the lamps behind. l: towards the lamps, f: how much one looks at the front of the body, c: 1 at the court, where the light is as hard as on the players (LIGHT in gfx.js), 0 in the seats
const CROWD_LIGHT='float crowdFold(float a){ return min(.40+1.65*a,1.45); } vec3 folk(vec3 n,vec3 l,float f,float c){ float k=clamp(dot(n,l)*.80+.20,0.,1.); return mix(mix(vec3(.32,.36,.50),vec3(.405,.437,.535),c),mix(vec3(1.62,1.50,1.30),vec3(1.452,1.375,1.232),c),k*k)+vec3(.42,.55,.78)*(1.+.45*c)*pow(1.-max(f,0.),3.)*smoothstep(-.1,.7,n.y); }';
// When the director shows the people in the stands (cutCrowd) they are the picture, and are lit like one (HOUSE in courtside.js): one strong warm light from over the court that throws shadows, a cool one out of the hall that only
// fills them, a thin cold edge from the lamps behind, and the rows sink into the dark towards the back. a: the colour of what one sees, k: 1 skin, 2 hair, 3 foil, 4 what dancers wear, 0 cloth; o: how open the place is
// The dancers, the mascot and whoever sits beside them are lit in the same way when a picture is about them (uHouse.w>2: STAR in courtside.js)
const CROWD_CAST=`uniform vec4 uHouse; uniform highp sampler2DShadow tCast; uniform mat4 uCast;
//LOOK
float houseCast(vec3 p){ return getShadow(tCast,vec2(HOUSE_N),0.,0.,uCast*vec4(p,1.)); }`;
const CROWD_HOUSE=`
#ifdef CASTS
${CROWD_CAST}
#else
uniform vec4 uHouse;
#endif
vec3 houseLight(vec3 a,vec3 n,vec3 v,vec3 p,float k,float o,vec3 c){   // c: how much light the picture was given again at this corner, how much there is in it, how open the place is
  a*=min(pow(c.y,-.85),5.);
  float nv=dot(n,v); if(nv<0.){ n=-n; nv=-nv; } float q=dot(n,uHouse.xyz), s=1., skin=step(.5,k)*step(k,1.5), hr=step(1.5,k)*step(k,2.5), star=step(2.,uHouse.w), back=smoothstep(1.2,6.4,p.y), ao=min(1.,c.z*1.15);
#ifdef CASTS
  if(uHouse.w>.75&&uHouse.w<2.6||uHouse.w>2.75) s=houseCast(p+n*mix(.03,.014,star));
#endif
  vec3 W=vec3(.34,.20,.15)*skin+.04, K=clamp((q+W)/(1.+W),0.,1.)*mix(vec3(s),max(vec3(s),vec3(.14,.05,.03)),skin)*mix(.35,1.,ao);
  vec3 L=vec3(2.95,2.74,2.44)*.62*K*mix(1.,.44,back)+mix(vec3(.26,.15,.15),vec3(.44,.49,.62),n.y*.5+.5)*.62*(o*ao)*mix(1.,.55,back)+vec3(.55,.72,1.05)*.62*pow(1.-nv,3.)*smoothstep(-.2,.7,n.y)*(.35+.65*o)*mix(1.,.6,back);
  if(uHouse.w>3.25||uHouse.w>2.65&&uHouse.w<2.75) L+=vec3(.62,.32,.13)*(.80-.40*n.y);   // beside the ring of fire
  vec3 h=normalize(uHouse.xyz+v); float g=pow(max(dot(n,h),0.),mix(18.,34.,hr))*s, e=dot(h,normalize(vec3(0.,1.,0.)-n*n.y+1e-4)); if(hr*star>.5) g=pow(max(1.-e*e,0.),44.)*smoothstep(-.05,.45,q)*(.35+.65*s);   // hair hangs down: the lamp draws a band across it
  a=a*L+vec3(1.,.93,.84)*g*(.16*skin+hr*(.06+.9*dot(a,vec3(.33)))+star*(.055*(1.-skin)*(1.-hr)+.55*step(2.5,k)*step(k,3.5)))+step(3.5,k)*(1.-smoothstep(.01,.09,dot(a,vec3(.33))))*(vec3(1.,.93,.84)*(.13*s*pow(max(dot(n,h),0.),7.))+vec3(.55,.72,1.05)*(.11*pow(1.-nv,2.4)));   // what is tight and black shines a little, or it is a hole in the picture
  return a/(1.+star*.5*max(0.,dot(a,vec3(.35,.5,.15))-.55));
}`;
const CROWD_FRAG=`
#include <common>
#include <dithering_pars_fragment>
${CROWD_SOFT}
${CROWD_AIR}
${CROWD_LIGHT}
#ifdef LIT
${CROWD_HOUSE}
#endif
uniform sampler2D map; uniform vec3 uFolk,fogColor; uniform float fogNear,fogFar;
varying vec3 vN,vP,vTint; varying vec2 vUv; varying vec4 vC; varying float vAo,vFlag;
float sitLamp(vec3 n,vec3 l){ return max((dot(n,l)+.12)/1.12,0.); }
#ifdef PLUSH
varying vec3 vR; varying vec4 vD; uniform highp sampler3D tPile;
#endif
#ifdef SPOT
varying vec3 vSpot; uniform float uStage;
#endif
#ifdef LIT
vec3 starFolk(){ vec3 k=uFolk/vec3(1.30,1.22,1.12);
#ifdef SPOT
  k=mix(k,vec3(.96,.94,.92),.90*uStage);   // in the dark hall somebody up there keeps a lamp on them
#endif
  return k; }
#endif
void main(){
#ifdef PLUSH
  // Plush (the mascot, courtside.js). Every point has two colours and knows how far it is from the line between them (vD.a, metres): a marking in the fur, frayed by the pile, or where cloth ends (vFlag), with a trim along the edge.
  // The pile: a cloud of fine grains (tPile, 3 mm, with coarser ones in it) says how tall it stands at each place. On the skin that only makes it a little lighter or darker; each layer drawn over the skin
  // (vUv.y: how far out, 0 the skin itself) is there where the pile is taller than that, and leans down a little on the way out. vUv.x: how shiny (eyes, nose, shoes)
  float fur=vC.a, far=distance(cameraPosition,vP), h=vUv.y, cov=1., tall=.5; if(fur>0.){ vec3 g=vR*12.+vec3(0.,h*.30,0.); float px=length(vec2(length(dFdx(vR)),length(dFdy(vR)))); tall=mix(texture(tPile,g).r,texture(tPile,g*.43+.11).r,smoothstep(.0012,.0028,px))*.66+texture(tPile,g*.27+.37).r*.34; } vec3 a=vC.rgb*vC.rgb, b=vD.rgb*vD.rgb;
  if(vFlag>.5&&vFlag<1.5){ float e=fwidth(vD.a)+1e-5; cov=clamp(.5-vD.a/e,0.,1.); a=mix(a,b,clamp(.5+(vD.a+.009)/e,0.,1.)); } else a=mix(a,b,smoothstep(-.0015,.0015,vD.a+(tall-.5)*.030*fur));
  if(h>0.){ cov*=smoothstep(-.05,.05,tall-.26-.44*h); a*=mix(.74,1.10,h); } else a*=1.+(tall-.5)*.34*fur;
  if(cov<.02) discard;
  vec3 n=normalize(vN), v=(cameraPosition-vP)/far, l=vec3(0.,13.,clamp(vP.z,3.,25.))-vP; float dl=dot(l,l), nv=dot(n,v); l*=inversesqrt(dl);
  float soft=min(1.,fur*1.6), edge=1.-max(nv,0.); vec3 L=uFolk*(folk(normalize(n+l*(.55*soft)),l,nv,1.)*(1.-.05*soft)+vec3(.30,.27,.24)*(soft*edge*edge))*((230./(100.+dl))*vAo*1.25);   // light goes further round plush than round cloth, and the pile at the edges catches it
#ifdef SPOT
  L+=vSpot*.45+vec3(.42,.55,.85)*(uStage*1.1*edge*edge);
#endif
#ifdef LIT
  if(uHouse.w>2.){ vec3 m=nv<0.?-n:n; a=houseLight(a*(1.+.10*soft),normalize(m+uHouse.xyz*(.38*soft)),v,vP,0.,1.,vec3(1.))*starFolk()+a*(vec3(.52,.47,.42)*(soft*edge*edge)
#ifdef SPOT
    +vSpot*.45+vec3(.42,.55,.85)*(uStage*1.1*edge*edge)
#endif
    ); l=uHouse.xyz; } else
#endif
  a*=L; a+=vUv.x*pow(max(dot(n,normalize(l+v)),0.),48.)*(360./(100.+dl)); gl_FragColor=vec4(mix(a,fogColor,smoothstep(fogNear,fogFar,far)),cov);
#else
#ifdef VCOL
  vec3 a=vC.rgb*vC.rgb*mix(vec3(1.),vTint,clamp(2.-vC.a*2.,0.,1.));
#else
  vec4 t=texture2D(map,vUv,-.5); vec3 a=t.rgb;
#ifdef EDGE
  float cov=clamp((t.a-.25)/max(fwidth(t.a),1e-4)+.5,0.,1.); if(cov<.02) discard; if(!gl_FrontFacing&&vFlag<.5) a*=.72;   // between the hairs, with a soft edge; the inside of a skirt
#elif defined(CUT)
  if(t.a<.25) discard; if(!gl_FrontFacing&&vFlag<.5) a*=.72;
#endif
  a=a*(a*(a*.305306011+.682171111)+.012522878); float w=clamp(2.-t.a*2.,0.,1.); a*=mix(vec3(1.),vTint*crowdFold(a.g),w);   // the soft shadows are in the picture, only the turn of the body towards the lamps is left to do
#endif
  if(vFlag>2.5) a=a*vec3(1.20,1.02,.90)+step(vFlag,3.5)*vec3(.016,.012,.010);   // the lamps are warm on a face, and black hair still shows its shape
  float far=distance(cameraPosition,vP);
#ifdef LIT
#ifdef MIEN
  if(uHouse.w>0.&&(uHouse.w<2.||vC.w>.5)){ a=houseLight(a,normalize(vN),(cameraPosition-vP)/far,vP,vFlag>3.5&&vFlag<4.5?1.:vFlag>2.5&&vFlag<3.5?2.:0.,vAo/max(vC.x,.1),vC.xyz);
#else
  if(uHouse.w>2.){ vec3 b=a; a=houseLight(a,normalize(vN),(cameraPosition-vP)/far,vP,
#ifdef FOIL
    3.
#elif defined(EDGE)
    vFlag<.5?4.:vFlag<1.5?2.:1.
#else
    vFlag>3.5&&vFlag<4.5?1.:vFlag>2.5&&vFlag<3.5?2.:0.
#endif
    ,min(1.,vAo*.72),vec3(1.))*starFolk();
#ifdef SPOT
    a+=b*vSpot;
#endif
#endif
    gl_FragColor=vec4(mix(a,fogColor,smoothstep(fogNear,fogFar,far)),1.); } else {
#endif
#ifdef CREW
  vec3 n=normalize(vN), v=(cameraPosition-vP)/far; float f=1.-max(dot(n,v),0.); a*=uFolk*.82*vAo*(vec3(.40,.40,.42)*(.72+.40*n.y)+vec3(2.45,2.38,2.29)*sitLamp(n,vec3(.243,.777,.583))+vec3(.76,.80,.85)*sitLamp(n,vec3(.673,.311,-.673))+vec3(2.34,2.47,2.60)*sitLamp(n,vec3(-.624,.528,-.577))*(1.-.35*f))*(1.-.35*f*f); a/=1.+1.2*max(0.,dot(a,vec3(.35,.5,.15))-.34); gl_FragColor=vec4(mix(a,fogColor,smoothstep(fogNear,fogFar,far)),.3);   // the lamps of the players (gfxLights)
#else
  vec3 l=vec3(0.,13.,clamp(vP.z,3.,25.))-vP; float d=dot(l,l); float off=max(abs(vP.x)-10.3,abs(vP.z-14.)-17.3),seat=step(0.,off); float nv=dot(normalize(vN),(cameraPosition-vP)/far); vec3 L=uFolk*folk(normalize(vN),l*inversesqrt(d),nv,1.-seat)*((230./(100.+d))*vAo*(1.25+2.2*smoothstep(6.,15.,vP.y)));   // the upper tiers have lamps of their own
#ifdef SPOT
  L+=vSpot+vec3(.42,.55,.85)*(uStage*2.2*pow(1.-max(nv,0.),2.5));
#endif
  a*=L;
  float air=crowdAir(off); if(seat>.5){ a=mix(vec3(dot(a,vec3(.25,.62,.13))),a,mix(.92,mix(.78,.98,max(crowdNear(),uRich)),air)); a=mix(a*1.08/(1.+1.1*max(0.,dot(a,vec3(.35,.5,.15))-.34)),crowdSoft(a,far),air); } gl_FragColor=vec4(mix(a,fogColor,smoothstep(fogNear,fogFar,far)),.3+.7*air);   // the armchairs beside the court still have their own colours, the rows above fade into the hall
#endif
#ifdef LIT
  }
#endif
#ifdef EDGE
  gl_FragColor.a=cov;
#endif
#endif
  #include <tonemapping_fragment>
  #include <encodings_fragment>
  #include <dithering_fragment>
}`;
// Steps, chairs, the table: nothing on them is finer than their corners, so the light is worked out there and only blended in between
const STAND_VERT=`
#include <common>
${CROWD_SOFT}
${CROWD_AIR}
uniform vec3 uSky,uGround,uKey,uGlow,fogColor; uniform float fogNear,fogFar; varying vec4 vC;
#ifdef CASTS
varying vec3 vW;
#endif
#ifdef SIGN
attribute float aS; varying vec2 vS;
#endif
#ifdef VCOL
attribute vec4 aC;
#else
uniform vec3 uColor;
#endif
#ifdef LEATHER
attribute float aSit;
#endif
#ifdef SEAT
varying vec3 vQ;
#endif
#ifdef ROW
attribute vec2 aRow; varying vec2 vRow;
#endif
void main(){ vec4 p=vec4(position,1.); vec3 n=normal;
#ifdef ROW
  vRow=aRow;
#endif
#ifdef SEAT
  vQ=vec3(position.xy,normal.z>.9&&position.z<-.2?1.:0.);
#endif
#ifdef SIGN
  vS=uv.y<-.5?vec2(-1.):vec2((mod(aS,4.)+uv.x)*.25,1.-(floor(aS*.25+.01)+1.-uv.y)/3.);
#endif
#ifdef USE_INSTANCING
  p=instanceMatrix*p; n=mat3(instanceMatrix)*n;
#endif
  p=modelMatrix*p; n=normalize(mat3(modelMatrix)*n); vec3 P=p.xyz, e=cameraPosition-P; float far=length(e); e/=far; if(dot(n,e)<0.) n=-n;
#ifdef VCOL
  vec3 a=aC.rgb; float ao=aC.a;
#else
  vec3 a=uColor; float ao=1.;
#ifdef STEP
  ao-=.55*crowdNear();   // between the legs of those who stand there
#endif
#ifdef SEAT
  ao=mix(.25,1.,smoothstep(.05,.9,position.y))*(normal.z<-.5?.5:1.);
#endif
#endif
#ifdef LEATHER
  ao*=1.-aSit*exp(-position.x*position.x*14.)*smoothstep(1.06,.80,position.y)*step(-.44,position.z);   // darker round whoever sits there
#endif
  // lamps hang over the court, the floor glows back, the ceiling is dark blue
  vec3 c=vec3(0.,0.,clamp(P.z,3.,25.)), l=c+vec3(0.,13.,0.)-P, b=c-P; float d=dot(l,l), g=dot(b,b), k=clamp(dot(n,l)*inversesqrt(d)*.62+.38,0.,1.); b.y+=.4; k*=k;
  vec3 L=mix(uGround,uSky,n.y*.5+.5)*ao+uKey*k*(190./(60.+d))*mix(ao,1.,.3)+uGlow*max(dot(n,normalize(b))*.6+.4,0.)*ao*(170./(60.+g))+uSky*pow(1.-dot(n,e),3.)*.5*ao;
  a*=L*(1.25+2.2*smoothstep(6.,15.,P.y));
#ifdef LEATHER
  { vec3 h=normalize(e+l*inversesqrt(d)); float q=max(dot(n,h),0.); q*=q; q*=q; q*=q; a+=uKey*(ao*(.030*q+.16*q*q*q)); }   // a soft shine
#endif
#ifdef CASTS
  vW=P;
#endif
  float off=max(abs(P.x)-10.3,abs(P.z-14.)-17.3); if(off>0.) a=crowdSoft(a,far); vC=vec4(mix(a,fogColor,smoothstep(fogNear,fogFar,far)),.3+.7*crowdAir(off)); gl_Position=projectionMatrix*viewMatrix*p; }`;
const STAND_FRAG=`
#include <common>
#include <dithering_pars_fragment>
varying vec4 vC;
#ifdef CASTS
${CROWD_CAST}
varying vec3 vW;
#endif
#ifdef SIGN
varying vec2 vS; uniform sampler2D tSign;   // a board in the hands of a spectator (frontMake): what is written on it
#endif
#ifdef SEAT
varying vec3 vQ;
#endif
#ifdef ROW
varying vec2 vRow;
#endif
void main(){ gl_FragColor=vC;
#ifdef ROW
  if(vRow.y>-1.5){   // the seats of the upper tiers, a long strip for a whole block (tierBuild). x: counts the seats, y: how far up the back, -1: the pan. q: how far from its side and from its top (m); round corners, a light edge at the top
    float e=.6*fwidth(vRow.x)+.004; vec2 q=vec2(.30-abs(fract(vRow.x)-.5)*.6,vRow.y<-.5?1.:.46-.46*vRow.y); float d=length(max(vec2(.12)-q,0.))-.095; gl_FragColor.rgb*=(1.12+.9*smoothstep(.10,.03,q.y))*(1.-.85*smoothstep(-e,e,d));
  }
#endif
#ifdef SEAT
  if(vQ.z>.5){   // the back of a seat: a padded shell with round corners, sewn in five channels, lit along its upper edge, with a small brass plate for the number. d: how far outside its outline, e: the size of a point of the picture (m)
    vec2 q=vec2(abs(vQ.x),vQ.y); float w=.329-.066*(q.y+1.02), e=fwidth(q.y)+.002, d=max(length(max(q-vec2(w-.09,.81),0.))-.09,q.x-w), roll=smoothstep(-.055,-.008,d), s=abs(mod(vQ.x+.0425,.085)-.0425), k=smoothstep(.74,.88,q.y);
    float seam=smoothstep(.010+e,0.,s)*smoothstep(-.05,-.065,d)*.012/(.012+e); gl_FragColor.rgb*=(1.10-.38*seam+roll*mix(-.45,1.25,k))*(1.-.82*smoothstep(-e,e,d)); vec2 b=smoothstep(vec2(e),vec2(-e),q*vec2(1.,0.)+vec2(0.,abs(q.y-.815))-vec2(.030,.012)); gl_FragColor.rgb+=vec3(.42,.28,.10)*(b.x*b.y);
  }
#endif
#ifdef SIGN
  gl_FragColor.rgb*=vS.x<0.?vec3(.30,.27,.22):pow(texture2D(tSign,vS).rgb,vec3(2.2));
#endif
#ifdef CASTS
  if(uHouse.w>.75&&uHouse.w<2.) gl_FragColor.rgb*=mix(.30,1.,houseCast(vW))*mix(1.12,.62,smoothstep(1.2,6.4,vW.y));   // whoever sits or stands there throws his shadow on it
#endif
  #include <tonemapping_fragment>
  #include <encodings_fragment>
  #include <dithering_fragment>
}`;
function standMaterial(col,def={}){ if(GFX.hard&&!def.ROW&&!def.LEATHER) def=Object.assign({CASTS:1,HOUSE_N:HOUSE.N+'.'},def); return new THREE.ShaderMaterial({defines:def,uniforms:Object.assign({},CROWD.U,HOUSE.U,{uColor:{value:new THREE.Color(col).convertSRGBToLinear()}}),vertexShader:STAND_VERT,fragmentShader:STAND_FRAG.replace('//LOOK',SHADOW_LOOK),side:THREE.DoubleSide}); }
function crowdMaterial(def,U=CROWD.U){
  if(!def.COARSE){ def=Object.assign(GFX.hard?{CASTS:1,HOUSE_N:HOUSE.N+'.'}:{},{LIT:1},def); U=Object.assign({},U,HOUSE.U); } const m=new THREE.ShaderMaterial({defines:def,uniforms:U,vertexShader:CROWD_VERT,fragmentShader:CROWD_FRAG.replace('//LOOK',SHADOW_LOOK),side:THREE.DoubleSide}); m.alphaToCoverage=!!def.EDGE; return focMat(m);
}

// ---------- files ----------
function crowdClips(F,more){   // captured frames -> matrices relative to the pose the meshes are stored in
  const M=F.meta, rest=M.rest.map(r=>new THREE.Vector3(...r)), par=M.par, mid=rest[14].clone().add(rest[18]).multiplyScalar(.5), hl=M.hl, N=M.clips.reduce((a,c)=>Math.max(a,c[2]+c[3]),0), un=k=>{ const a=F.raw(k), n=a.length/N, o=new Int16Array(a.length); for(let c=0;c<n;c++){ let v=0; for(let f=0;f<N;f++){ v=(v+a[c*N+f])<<16>>16; o[f*n+c]=v; } } return o; };
  const q=un('q'), h=un('hip'), bq=F.raw('bq'), bp=F.raw('bp'), D=new Float32Array((N+more.length)*22*12), Q=Array.from({length:22},()=>new THREE.Quaternion()), P=Array.from({length:22},()=>new THREE.Vector3()), IB=[], e=new THREE.Vector3(), r=new THREE.Quaternion();
  for(let j=0;j<22;j++) IB.push(new THREE.Quaternion(bq[j*4],bq[j*4+1],bq[j*4+2],bq[j*4+3]).normalize().invert());
  const chain=(from=1)=>{ for(let j=from;j<22;j++) P[j].copy(rest[j]).sub(rest[par[j]]).applyQuaternion(Q[par[j]]).add(P[par[j]]); };
  for(let g=0;g<N+more.length;g++){ const f=g<N?g:more[g-N].from; for(let j=0;j<22;j++){ const o=(f*22+j)*4; Q[j].set(q[o],q[o+1],q[o+2],q[o+3]).normalize(); }
    P[0].copy(rest[0]).sub(mid).applyQuaternion(Q[0]).add(e.set(h[f*3],h[f*3+1],h[f*3+2]).multiplyScalar(hl/8000)); chain(); if(g>=N){ more[g-N].row=g; (more[g-N].make||fanPose)(more[g-N],Q,P,chain); }   // the frames after the captured ones are made from them (arena.js)
   const R=g>=N&&more[g-N].rest;   // what is built round the skeleton at rest (the suit of the mascot) wants to be told how to get from there to this picture, not from the pose the people are stored in
   for(let j=0;j<22;j++){ r.copy(Q[j]); if(!R) r.multiply(IB[j]); const x=r.x,y=r.y,z=r.z,w=r.w, bx=R?rest[j].x:bp[j*3],by=R?rest[j].y:bp[j*3+1],bz=R?rest[j].z:bp[j*3+2], d=(g*22+j)*12;
    const m=[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w),2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w),2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)], t=[P[j].x,P[j].y,P[j].z];
    for(let i=0;i<3;i++){ D[d+i*4]=m[i*3]; D[d+i*4+1]=m[i*3+1]; D[d+i*4+2]=m[i*3+2]; D[d+i*4+3]=t[i]-m[i*3]*bx-m[i*3+1]*by-m[i*3+2]*bz; }
  } }
  CROWD.take={q,h,hl,bq:null}; const T=new THREE.DataTexture(D,66,N+more.length,THREE.RGBAFormat,THREE.FloatType); T.needsUpdate=true; return T;
}
// In the middle mesh of these people the eyeballs are gone and one looks into the red sockets behind them: the corners of those faces (each as its distance from the one before, in base 36). They are drawn dark, like an eye seen from afar
const CROWD_SOCKET={1:'zh 1 1 1 1 1 1 1 1 1a 1 1 1 1 1 3e 1 1 1 1 1 1 1 1 1 1f 1 1 1 1 1m 1 1 x 1',4:'z6 1 1 4f 1 1 1 1 1 s 1 1 6 1 1 17 1 2 1 1 1 1 1 1 1 1 1 1 7 v 1 5 4',6:'18y 1 1 3 1 1 1 1 1v 1 1 1 30 1 1 1 1 1 1 1 1 1 1 1 1 1 2f 19 2 1',7:'149 1 1 1 1 1 1 1 1 1 1a 1 1 1 32 1 1 z 1 1 1r 1 1 y 1 1 1 1 e 2 1 1',21:'wa 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 17 1 30 1 1 1 1 1 1 1 1 3 1 23 1 8 11 1 1 1 7 1'};
const CROWD_IN=['iPos','iClip','iCheer','iVar','iTint','iMisc','iLow'];
const isFan=who=>who>7&&who<20, crowdMien=(body,face)=>Math.round(clamp(body,0,1)*63)+clamp(face,0,1)*.99;   // body: 0 as he sits, 1 as he stands; face: 0 calm, 1 shouting
function crowdSet(F,who,lod,floor){
  const n=who+'_'+lod+'_', g=new THREE.InstancedBufferGeometry(), fan=isFan(who); if(fan) F=lod>2?CROWD.mid:CROWD.fans; if(lod===1&&CROWD_SOCKET[who]){ const W=F.raw(n+'w'); let i=0; for(const d of CROWD_SOCKET[who].split(' ')) W[(i+=parseInt(d,36))*4+3]=5; }
  g.setAttribute('position',new THREE.BufferAttribute(F.num(n+'p'),3)); g.setAttribute('aN',new THREE.BufferAttribute(F.raw(n+'n'),4,true)); g.setAttribute('aW',new THREE.BufferAttribute(F.raw(n+'w'),4,false)); if(fan){ const d=F.num(n+'d'), e=CROWD.mid.raw(n+'e'), a=new Float32Array(e.length*4); for(let i=0;i<e.length;i++){ a.set(d.subarray(i*3,i*3+3),i*4); a[i*4+3]=e[i]/255*CROWD.mid.meta.full; } g.setAttribute('aP',new THREE.BufferAttribute(a,4)); g.setAttribute('aM',new THREE.BufferAttribute(F.raw(n+'m'),4,true)); } if(F.has(n+'uv')) g.setAttribute('uv',new THREE.BufferAttribute(F.raw(n+'uv'),2,true)); if(F.has(n+'c')) g.setAttribute('aC',new THREE.BufferAttribute(F.raw(n+'c'),4,true));
  { const a=F.raw(n+'i'), t=new Uint16Array(a.length); for(let i=0,hi=0;i<a.length;i++){ t[i]=hi-a[i]; if(!a[i]) hi++; } g.setIndex(new THREE.BufferAttribute(t,1)); } const cap=64, S={g,cap,n:0,who,lod,floor}; crowdRoom(S,cap); S.mesh=new THREE.Mesh(g,fan?CROWD.matFan:lod===2?CROWD.matFar:CROWD.mat); S.mesh.frustumCulled=false; S.mesh.visible=false; S.mesh.name=floor?'staff':'fans'; S.mesh.layers.set(floor?L_MAIN:L_STANDS); CROWD.root.add(S.mesh); return S;
}
// lod: 0 the finest; 1, 2 lighter and lighter; 3, only for the spectators: between 0 and 1, with a face and hands that hold where they are what one looks at (tools/human/fansmid.py)
function crowdPick(who,lod,floor){ if(lod===2&&isFan(who)) lod=1; const k=(who*4+lod)*2+(floor?1:0); return CROWD.at[k]||(CROWD.sets.push(CROWD.at[k]=crowdSet(CROWD.F,who,lod,floor)),CROWD.at[k]); }
function crowdRoom(S,cap){
  const old=S.b; S.cap=cap; S.b=new THREE.InstancedInterleavedBuffer(new Float32Array(cap*28),28,1); S.b.setUsage(THREE.DynamicDrawUsage); if(old) S.b.array.set(old.array); CROWD_IN.forEach((a,i)=>S.g.setAttribute(a,new THREE.InterleavedBufferAttribute(S.b,4,i*4))); S.g._maxInstanceCount=undefined;
}
async function crowdLoad(){
  try{
    const pic=n=>humTex(n+'.webp',{flip:false,linear:true,aniso:4}), dance=danceLoad(), map=pic('staff_60'), own=pic('fans_60'), [F,G,H]=await Promise.all([humGet('staff_60'),humGet('fans_60'),humGet('fansmid_71'),map.ready,own.ready]); await dance; const M=F.meta; CROWD.F=F; CROWD.fans=G; CROWD.mid=H;
    for(const w in G.meta.people){ const p=G.meta.people[w]; M.people[w]=[+w,0,0,0,p.sex,1,p.own,0,p.fit]; } CROWD.U.map.value=map; CROWD.matFan.uniforms.map.value=own; CROWD.U.tBones.value=crowdClips(F,typeof fanPoses==='function'?fanPoses(F).concat(mediaPoses(F)):[]); CROWD.U.uHead.value.fromArray(F.raw('bp'),15);
    CROWD.C={}; for(const c of M.clips) CROWD.C[c[0]]=c; for(const k in FANS.loops) CROWD.C[k]=[k,3,FANS.loops[k][0].row,FAN_LOOP]; CROWD.kinds=[0,1,2,3].map(k=>M.clips.filter(c=>c[1]===k));
    crowdStaff(); for(const p of CROWD.all) for(const w of [p.who,p.twin]) if(w) for(let l=0;l<3;l++) crowdPick(w,l,true); fanMake(renderer); CROWD.ready=true;
  }catch(e){ CROWD.failed=true; console.warn('no spectators',e); }
}

// ---------- who sits where ----------
// colours by person (see WHO in tools/human/crowd.py): what is worn above and below the belt, how often he is seen in the stands
const RED=['#a3182a','#b01e30','#8c1424','#a3182a'], TEAM=[...RED,...RED,'#17181c','#e9e6e0','#5b5f68'], DARK=['#1b1c21','#23262d','#2f333b','#1f2a40','#4b4f57'], PALE=['#8f9299','#6d717a','#a99f90','#c9c4ba'], DENIM=['#5d7da6','#4c6b93','#3f5877','#2b3a52','#23262e','#7d98b8'], CHINO=['#a08f72','#8d8066','#3c4252','#4d4f55','#6a6458','#2b2e36'];
const FOLK_SUIT=['#23262e','#2b3346','#3a3d44','#1f2a40','#4a4640'], FOLK_HOME=[...RED,...RED,'#17181c'];
// 8 a man in a jersey and a cap, 9 a sweatshirt, 10 a T-shirt, 11 a striped shirt, 12 a jacket, 13 a suit, 14 a woman in a T-shirt, 15 a sweatshirt, 16 a jersey, 17 a blouse, 18 a boy in a jersey, 19 a girl in a sweatshirt
const FOLK={8:[FOLK_HOME,DENIM,1.2],9:[[...DARK,...RED,'#5b5f68'],DENIM,1.1],10:[[...FOLK_HOME,'#5b5f68'],DENIM,1.3],11:[[...DARK,'#6b1a26','#35506e','#5d6b5a'],CHINO,1],12:[['#3c4452','#2b2e36','#5a4632','#3f4a3c','#6b1a26','#1f2a40'],DENIM,1.1],13:[FOLK_SUIT,FOLK_SUIT,.35],14:[FOLK_HOME,DENIM,1.3],15:[['#a3182a','#e9e6e0','#2b2e36','#7c3a52','#2f6b66','#17181c'],['#17181c','#23262e','#2b3140'],1],16:[FOLK_HOME,DENIM,1.1],17:[['#7e3440','#35506e','#5f7a5a','#4b4f57','#8a5a3a'],DENIM,.8],18:[RED,DENIM,.45],19:[[...RED,'#7a86a8','#c98a9a','#2b2e36'],DENIM,.5]};
const PRINT={0:1,1:1,2:1,3:1,8:1,9:1,10:1,14:1,16:1,18:1,19:1};   // words on the chest: never seen in a mirror
const FOLK_HAIR={10:[.05,.10],11:[.10,.70],12:[.05,.14],13:[.07,.55],14:[.07,.36],15:[.04,.08],16:[.05,.09],17:[.09,.85],18:[.07,.30],19:[.05,.14]}, hairOf=who=>{ const h=FOLK_HAIR[who]; return h?h[0]*Math.pow(h[1]/h[0],Math.pow(Math.random(),who===17||who===13?1.7:1.1)):.1; };   // how light their hair is, from ... to (8 and 9 have it in their picture)
const LADY={14:1,15:1,16:1,17:1,19:1}, CALM_SIT=['sit0','sit5','sit8','sit9'];
function crowdPerson(o){
  const F=CROWD.F.meta, r=Math.random, C=CROWD.kinds, pick=a=>a[(r()*a.length)|0], lin=(h,k)=>new THREE.Color(h).convertSRGBToLinear().multiplyScalar(k); const who=o.who;
  const W=FOLK[who], [,,,,,,own,twin,fit]=F.people[who], calm=LADY[who]?fit.filter(n=>CALM_SIT.includes(n)):fit, sit=CROWD.C[o.clip||(r()<.4||!calm.length?own:pick(calm))], clap=o.stay?sit:pick(C[1]), up=o.stay?sit:pick(C[2]), v=new Float32Array(28), k=.86+r()*.28, c=lin(o.tint||pick(W[0]),1.35*k), d=lin(o.low||pick(W?W[1]:DARK),1.5*(.85+r()*.3)), kid=who===18?.80:who===19?.84:1, own_=isFan(who); if(who===13&&!o.low) d.copy(c);
  v.set([o.x,o.y,o.z,o.ry, sit[2],sit[3],clap[2],clap[3], up[2],up[3],0,0, (o.scale||1)*(.95+r()*.09)*kid,PRINT[who]?1:o.mirror??(r()<.5?-1:1),r()*sit[3]*7,.85+r()*.3, c.r,c.g,c.b,own_?hairOf(who):.75+r()*.45, .86+r()*.28,own_&&/^(guard|tv|tray|stair)/.test(o.clip)?crowdMien(1,0):0,o.dim??1,o.head??(.55+r()*.45), d.r,d.g,d.b,1]);
  return {v,who,twin,lod:-1,x:o.x,y:o.y+.7,z:o.z,near:o.near||1, team:o.team??-1, c:0,u:0, tc:o.stay?99:.1+r()*.5, tu:o.stay||!twin?99:.5+r()*1.1, ru:1.5+r()*1.3};   // how excited the hall must be before he claps or gets up, and how fast he does it
}
// The benches: eleven chairs each. Every place from the scorer's table outwards: who sits there, how, how tall he is, what he has with him (1 a towel round his neck, 2 a board on his knees), what he wears if not the colour
// of the team. The first chair is the head coach's, the other empty one belongs to somebody who plays. seat: where the men sit who really are out of the game (benchStep)
const BENCH={n:11,w:.76,z:[9.93,17.99],dir:[-1,1],seat:[4,8],gear:[[],[]],cols:[['#8e1226','#24090f','#a87c36'],['#17469c','#0a1532','#7f92b8']],who:[
  [0,[5,'sit5',1,2],[6,'sit0',1],[0,'sit12',1.08],[1,'sit3',1.13],[2,'sit9',1.05],0,[3,'sit6',1.15,1],[0,'sit8',1.10,0,'#8f939d'],[1,'sit5',1.09,1],[2,'sit11',1.06,0,'#24272f']],
  [0,[5,'sit5',1,2],[6,'sit0',1],[3,'sit8',1.10,1],[0,'sit5',1.06],[1,'sit3',1.13],0,[2,'sit2',1.07],[0,'sit12',1.12,0,'#99a1b0'],[1,'sit6',1.05,1],[2,'sit11',1.09,0,'#1b202c']]]};
const benchAt=(t,i)=>BENCH.z[t]+BENCH.dir[t]*i*BENCH.w;
// substitutes and coaches on the far sideline, the scorer's table between them, photographers under the baskets
function crowdStaff(){
  const A=CROWD.all, r=Math.random, X=-BOWL.X+.35, near=1.6, add=o=>A.push(crowdPerson(Object.assign({near,dim:1.42},o)));   // dim: they sit in the light of the court, not in the dark of the stands
  for(const t of [0,1]){ BENCH.who[t].forEach((o,i)=>{ if(!o) return; const [who,clip,scale,has,own]=o, crew=who>4; add({x:X,y:0,z:benchAt(t,i),ry:Math.PI/2+(crew?0:(r()-.5)*.24),who,team:t,clip,scale,tint:crew?['#2a2c33','#1d2740'][t]:own||['#a81c2e','#1f4fa8'][t],low:crew?'#2e3138':'#1b1d24',head:crew?undefined:.55+r()*.4}); const p=A[A.length-1]; if(has) BENCH.gear[has-1].push(p); if(BENCH.seat.includes(i)) p.seat=BENCH.seat.indexOf(i); p.chair=i; });   // no two next to each other sit alike
    add({x:X+1.05,y:0,z:t?19:9.2,ry:Math.PI/2+(t?-.2:.2),who:4,clip:'coach',stay:1,tint:t?'#22304e':'#34363e',low:'#3a3d46',mirror:t?1:-1,head:1}); const c=A[A.length-1], k=CROWD.C; c.coach={ry:c.v[3],a:0,s:t,w:0,to:0,at:3+r()*5}; c.team=t; c.v[6]=k.stand[2]; c.v[7]=k.stand[3]; c.v[8]=k.stand_clap[2]; c.v[9]=k.stand_clap[3]; }
  const S=[]; for(let i=0;i<6;i++){ const z=11.2+i*1.12; S.push([X+.12,0,z,Math.PI/2]); add({x:X+.12,y:0,z,ry:Math.PI/2,who:[13,6,5,11,6,5][i],clip:['sit11','sit11','sit0','sit11','sit0','sit11'][i],stay:1,tint:['#2b3346','#24262e','#30333c','#26324a','#3a2430','#24262e'][i],low:i?'#2e3138':'#2b3346',mirror:i%2?1:-1}); A[A.length-1].chair=20+i; } crowdChairs(S,'#17181d');
  mediaStaff(); benchGear(BENCH.gear);   // photographers and stewards, towels and boards (courtside.js)
}
// The two head coaches stand where the camera goes when the ball is dead: they are full people like the referees (human.js), moved by the clips of the crowd
const _ck={Q:Array.from({length:22},()=>new THREE.Quaternion()),P:Array.from({length:22},()=>new THREE.Vector3()),q:new THREE.Quaternion(),r:new THREE.Quaternion(),h:new THREE.Vector3(),v:new THREE.Vector3(),a:new THREE.Vector3(),s:new THREE.Sphere()};
function crowdPose(v,HL){   // the clips of one person mixed as the shader does it, into _ck.Q and _ck.h
  const T=CROWD.take, {Q,q}=_ck, t=CROWD.t*15*v[15]+v[14], hip=_ck.h.set(0,0,0), m=v[13];
  for(let j=0;j<22;j++) Q[j].set(0,0,0,0);
  const add=(s,n,k)=>{ if(k<.002) return; const f=((t%n)+n)%n, i=Math.floor(f), u=f-i; for(const [a,g] of [[s+i,(1-u)*k],[s+(i+1)%n,u*k]]){ for(let j=0;j<22;j++){ const o=(a*22+j)*4; q.set(T.q[o],T.q[o+1],T.q[o+2],T.q[o+3]).normalize(); const c=Q[j], e=c.x*q.x+c.y*q.y+c.z*q.z+c.w*q.w<0?-g:g; c.x+=q.x*e; c.y+=q.y*e; c.z+=q.z*e; c.w+=q.w*e; } hip.x+=T.h[a*3]*g; hip.y+=T.h[a*3+1]*g; hip.z+=T.h[a*3+2]*g; } };
  add(v[4],v[5],Math.max(0,1-v[10]-v[11])); add(v[6],v[7],v[10]); add(v[8],v[9],v[11]); for(let j=0;j<22;j++) Q[j].normalize(); hip.multiplyScalar(HL/8000);
  if(m<0){ hip.x=-hip.x; for(let j=0;j<22;j++) Q[j].set(Q[j].x,-Q[j].y,-Q[j].z,Q[j].w); for(let i=0;i<4;i++) for(const a of [6,14]){ const b=a+4; q.copy(Q[a+i]); Q[a+i].copy(Q[b+i]); Q[b+i].copy(q); } }
}
function crowdLeg(B,h,a,A,out,up){   // puts the ankle of a leg (a: its hip joint) at A, the foot flat and turned out by `out`; up: how far the knee points upwards rather than forwards
  const {Q,P,q}=_ck, e=_ck.v, n=_ck.h, H=P[a], K=P[a+1], l1=B.len[a+1]*h, l2=B.len[a+2]*h; e.copy(A).sub(H); const d=Math.min(e.length(),(l1+l2)*.9995), k=(l1*l1-l2*l2+d*d)/(2*d), hi=Math.sqrt(Math.max(0,l1*l1-k*k)); e.normalize(); P[a+2].copy(H).addScaledVector(e,d);
  n.set(Math.sin(out),up,Math.cos(out)); n.addScaledVector(e,-n.dot(e)).normalize(); K.copy(H).addScaledVector(e,k).addScaledVector(n,hi);
  Q[a+2].setFromAxisAngle(e.set(0,1,0),out); q.copy(Q[a+2]).invert(); for(const [i,f,g] of [[a,H,K],[a+1,K,P[a+2]]]){ e.copy(g).sub(f).normalize().applyQuaternion(q); Q[i].setFromUnitVectors(n.copy(B.off[i+1]).normalize(),e).premultiply(Q[a+2]); } Q[a+3].copy(Q[a+2]); P[a+3].copy(B.off[a+3]).multiplyScalar(h).applyQuaternion(Q[a+2]).add(P[a+2]);
}
// When a camera comes close to a bench, everybody on the chairs it can see is as real as the men on the court: those who are out of the game, and between them men who are on no roster. They have the head and the body of
// somebody who is not in the same picture, with the skin, hair, number and height of another. Next to the coach sit an assistant in a suit like his and a man of the staff in the shirt of the team.
const SUBS={men:new Map(),t:0}, SUB_MEN=[
  {1:{as:'coach1',tone:'ref1',h:1.86},2:{as:'jiangbei',on:'ref0',tone:'ref0',hair:'#5a3a22',h:1.83,warm:'crew'},3:{as:'luyuan',on:'ref0',tone:'leiming',shoe:'maxiao',num:24,h:2.0,warm:'top'},5:{as:'hanxiao',hair:'#6b4a2c',shoe:'gaoxiang',num:13,h:1.93},7:{as:'ouyang',tone:'luyuan',shoe:'songyu',num:32,h:2.06},9:{as:'ref0',on:'coach1',tone:'jiangbei',h:1.96},10:{as:'chengfeng',on:'ref0',tone:'ref1',h:1.80,warm:'crew'}},
  {1:{as:'coach0',tone:'jiangbei',hair:'#33241a',h:1.84},2:{as:'ref1',tone:'luyuan',h:1.82,warm:'crew'},3:{as:'maxiao',on:'ref1',tone:'heqing',shoe:'chengfeng',num:15,h:2.02,warm:'top'},5:{as:'gaoxiang',tone:'jiangbei',shoe:'luyuan',num:11,h:1.95},7:{as:'heqing',tone:'maxiao',shoe:'baotie',num:34,h:2.05},9:{as:'songyu',on:'coach0',tone:'ref0',h:1.98},10:{as:'leiming',on:'ref1',tone:'luyuan',h:1.83,warm:'crew'}},
  {20:{as:'baotie',on:'ref0',tone:'coach0',hair:'#8d8880',h:1.84,warm:'table'},21:{as:'leiming',on:'coach1',tone:'luyuan',h:1.82},22:{as:'heqing',on:'ref0',tone:'ref1',h:1.80,warm:'table'},23:{as:'ouyang',on:'coach0',tone:'ref1',h:1.86},24:{as:'luyuan',on:'ref1',tone:'maxiao',h:1.79,warm:'table'},25:{as:'hanxiao',on:'ref1',tone:'ref0',hair:'#5e4630',h:1.85,warm:'table'}}];   // the third list: the people at the scorer's table. on: whose clothes he wears
function subWho(p){   // who belongs on this chair: [key, his entry in the roster] or somebody who has a place in the game already
  const t=p.team, i=p.chair, T=TEAMS[t]; if(i>19) return ['2|'+i,null]; const L=game.full&&p.seat>=0&&game.bench&&game.bench[t]; if(L&&L[p.seat]) return L[p.seat]; const d=game.full?null:{4:T.three[5],8:T.three[6],5:T.three[3],7:T.three[4]}[i]; return d||SUB_MEN[t][i]?[t+'|'+i+(d?'r':''),d]:null;   // three against three: the rest of the team sits here
}
function subMake(p,d){
  const t=Math.max(0,p.team), o=d||SUB_MEN[p.chair>19?2:t][p.chair], m={team:t,num:o.num||'',name:o.name||'',h:o.h,idx:3+p.chair,x:p.x,y:0,z:p.z,vx:0,vz:0,yaw:p.v[3],state:'idle',sta:84,sub:true,see:{o:CROWD.U.uBall.value,t1:Infinity},dt:(p.chair&1)*.017}; let R;
  if(d) R=makeHumanRig(m); else {
    const k=o.as, C=HUM.ch[k], N=o.tone?HUM.ch[o.tone].M:C.M, M=Object.assign({},C.M,{haircol:o.hair||C.M.haircol,skin:N.skin,tint:N.tint,shoe:HUM.ch[o.shoe||k].M.shoe}), u=C.fx.u, D=o.on&&HUM.ch[o.on], V=Object.assign({},C,{M,geo:Object.assign({},C.geo),mat:{},fine:null}); for(const a of ['sweat','pull','wide']) delete M[a]; if(D){ delete V.geo.kit; Object.assign(V.geo,dressedAs(C,D)); if(o.warm) V.geo.gear=C.geo.gear; else M.shoe=D.M.shoe; V.cast=null; } else { castGeo(C,1); castGeo(C,2); V.cast=C.cast; }
    // Share the shape tables, but none of the values written by faceShow, including the eyelids and tooth offsets.
    V.fx=Object.assign({},C.fx,{u:Object.assign({},u,{uFx:{value:u.uFx.value.map(()=>new THREE.Vector2())},uGaze:{value:new THREE.Vector2()},uOpen:{value:0},uLid:{value:0}})});
    if(u.uJaw) V.fx.u.uJaw={value:u.uJaw.value.map(()=>new THREE.Matrix4().multiplyScalar(0))};
    if(V.geo.kit){ const T=TEAMS[t], q=kitNumbers(m,T), c=document.createElement('canvas'); c.width=512; c.height=256; c.getContext('2d').drawImage(q.image,0,0,512,256); q.image=c; V.geo.cloth=V.geo.kit; delete V.geo.kit; V.mat.cloth=kitMaterial(m,T); }   // called cloth, not kit: he has no folds of his own (folds.js) but shows those of a man who sits beside him
    const w=o.on||k; if(w.startsWith('coach')) V.mat.suit=suitMaterial(HUM.ch[o.on||'coach'+t].M); if(o.warm) V.mat.suit=warmMaterial(p.chair>19?0:t,o.warm);
    const id=k.startsWith('coach')?{coach:true,team:+k[5]}:k.startsWith('ref')?{ref:true,idx:+k[3]}:{name:Object.keys(HUM.KEY).find(n=>HUM.KEY[n]===k)}; HUM.ch[k]=V; try{ R=makeHumanRig(Object.assign({},m,id)); }finally{ HUM.ch[k]=C; }
  }
  if(!R) return null; if(o.warm) warmOn(R); if(R.meshes.cloth) R.meshes.cloth.onBeforeRender=()=>{ const S=FOLD.slot, n=CROWD.all.find(q=>q.team===t&&q.man&&S.includes(q.man.rig)), r=n?n.man.rig:S.find(q=>q&&q.meshes.kit); if(r) R.meshes.cloth.material.userData.tile.copy(r.meshes.kit.material.userData.tile); };   // the folds of a man who sits near him, as they are when the picture is drawn
  R.who=m; m.rig=R; R.g.visible=false; scene.add(R.g); if(R.cast) R.cast.visible=false; subLight(R);
  const has=(BENCH.who[t][p.chair]||[])[3]; if(has===1&&R.meshes.cloth){ const T=BENCH.towel||(BENCH.towel=[]), q=new THREE.SkinnedMesh(T[t]||(T[t]=towelGeo(R.C,BENCH.cols[t][0])),R.meshes.gear.material); q.bindMode='detached'; q.bind(R.sk,new THREE.Matrix4()); q.receiveShadow=true; q.frustumCulled=false; R.g.add(q); }
  if(has===2){ const [b,g]=BENCH.board, q=new THREE.Mesh(g,BENCH.ownMat||(BENCH.ownMat=focMat(standMaterial('#ffffff',{VCOL:1})))); q.scale.setScalar(m.h/1.74); q.frustumCulled=false; R.g.add(q); R.own=[b,q]; } return m;
}
function subLight(R){   // on the bench a man is drawn from the middle list of triangles (nowhere more than 1.6 mm from the full model) and throws the plain shadow, however near the camera is; on the court nothing changes for him
  const sits=()=>!R.who.onCourt, cap=(k,f)=>{ let v=R[k]; Object.defineProperty(R,k,{configurable:true,enumerable:true,get:()=>v,set:x=>{ v=sits()?f(x):x; }}); }; R.light=true; cap('lv',x=>Math.max(1,x)); cap('px',x=>Math.min(LOD.cast,x)); cap('fine',()=>false);
}
function subStep(dt){   // from crowdUpdate: they are made one by one, on the title screen or while nobody plays
  if(!SUBS.ref&&typeof HUM!=='undefined'&&HUM.ready&&HUM.ch.ref0.geo.suit){ SUBS.ref=true; refCloth(); }
  if((SUBS.t-=dt)>0||typeof game==='undefined'||typeof HUM==='undefined'||!HUM.ready||!GFX.T.folds) return; const b=game.ball, title=game.mode==='menu', rest=title||game.mode==='game'&&(INTRO.t<INTRO.T||game.qBreak||game.over); SUBS.t=title?.12:rest?.2:.3; if(!title&&(game.mode!=='game'||INTRO.t>=INTRO.T&&b&&b.state!=='dead')) return;
  if(rest&&sitPoses()) return;   // photographs and poses only in the menu, in the light show and in the breaks: each takes longer than a picture of the game may
  for(const first of [true,false]) for(const p of CROWD.all) if(p.chair>0&&(p.chair<4||p.chair>19)===first){ const w=subWho(p); if(!w) continue; const own=!Array.isArray(w), m=own?w:SUBS.men.get(w[0]); if(!own&&!SUBS.men.has(w[0])){ SUBS.men.set(w[0],subMake(p,w[1])); return; } if(rest&&m&&m.rig&&m.rig.human&&!m.onCourt&&!SIT.men.has(sitKey(w))&&sitTake(sitKey(w),m.rig,m.h)) return; } SUBS.t=2;   // who sits on the other chairs depends on the kind of game: they come last
}
// Hands that rest on the thighs lie on the cloth, not in it: wrist, palm and fingers stay outside of two cones, from the hips to the knees, and the elbow gives way
const BENCH_LAP={hip:.056,knee:.041,at:[[0,.013],[.045,.011],[.088,.008]]};   // in heights of a person: the thigh with its cloth at both ends; how far from the wrist, how thick the hand is there
function benchHands(B,h){
  const {Q,P,q,r}=_ck, u=_ck.v, d=_ck.a, n=_ck.n||(_ck.n=new THREE.Vector3()), e=_ck.e||(_ck.e=new THREE.Vector3()), w=_ck.w||(_ck.w=new THREE.Vector3()), L=BENCH_LAP; for(const [c,sd] of [[7,1],[11,-1]]){ const S=P[c], E=P[c+1], W=P[c+2]; w.copy(W); u.set(sd,0,0).applyQuaternion(Q[c+2]);
    for(let k=0;k<4;k++){ let most=0; for(const a of [14,18]) for(const [l,t] of L.at){ d.copy(P[a+1]).sub(P[a]); e.copy(w).addScaledVector(u,l*h).sub(P[a]); const f=e.dot(d)/d.lengthSq(); if(f<.05||f>1.12) continue; e.addScaledVector(d,-f); const g=e.length()||1e-5, z=(lerp(L.hip,L.knee,Math.min(f,1))+t)*h-g; if(z>most){ most=z; n.copy(e).multiplyScalar(1/g); if(n.y<.25) n.y=.25; } } if(most<.0005) break; w.addScaledVector(n.normalize(),most*1.02); }
    if(w.distanceToSquared(W)<1e-7) continue; const l1=E.distanceTo(S), l2=W.distanceTo(E); d.copy(w).sub(S); const D=Math.min(d.length(),(l1+l2)*.998); d.normalize(); w.copy(S).addScaledVector(d,D); const k=(l1*l1-l2*l2+D*D)/(2*D), hi=Math.sqrt(Math.max(0,l1*l1-k*k)); e.copy(E).sub(S); n.copy(e).addScaledVector(d,-e.dot(d)).normalize(); n.multiplyScalar(hi).addScaledVector(d,k).add(S);   // n: where the elbow goes
    u.copy(E).sub(S).normalize(); d.copy(n).sub(S).normalize(); Q[c].premultiply(q.setFromUnitVectors(u,d)); u.copy(W).sub(E).normalize(); d.copy(w).sub(n).normalize(); Q[c+1].premultiply(r.setFromUnitVectors(u,d)); E.copy(n); W.copy(w); }
}
function benchStep(p,dt,ball,cam){   // true: he is drawn as a full person
  const near=typeof game!=='undefined'&&typeof HUM!=='undefined'&&HUM.ready&&CROWD.on&&Math.hypot(cam.position.x-p.x,cam.position.z-p.z)<8.5&&_crowdF.f.intersectsSphere(_ck.s.set(_ck.a.set(p.x,1,p.z),1.1)), w=near?subWho(p):null, s=Array.isArray(w)?GFX.T.folds&&SUBS.men.get(w[0]):w, R=s&&s.rig, on=R&&R.human&&!s.onCourt;
  if(p.man&&(p.man!==s||!on)){ if(!p.man.onCourt&&p.man.rig) p.man.rig.g.visible=false; p.man=null; } if(!on) return false;
  if(s.sub&&p.man===s){ s.dt+=dt; if(s.dt<.030) return true; dt=s.dt; s.dt=0; } p.man=s; if(!R.light) subLight(R);   // thirty steps a second are enough for somebody who sits, one half of them now, the other half in the next picture
  const g=R.g, B=R.B, h=s.h, v=p.v, {Q,P,q}=_ck, f=!s.sub&&game.flip, hip=_ck.h; g.visible=true; g.position.set(f?-v[0]:v[0],0,f?28-v[2]:v[2]); g.rotation.y=v[3]+(f?Math.PI:0); s.rx=g.position.x; s.rz=g.position.z; s.ryaw=g.rotation.y;
  crowdPose(v,CROWD.take.hl*v[12]); { const e=_ck.v.set(0,0,1).applyQuaternion(Q[5]), a=Math.atan2(ball.x-p.x,ball.z-p.z)-v[3]-Math.atan2(e.x,e.z), to=clamp(Math.atan2(Math.sin(a),Math.cos(a)),-.9,.9); p.look=(p.look??to)+(to-(p.look??to))*(1-Math.exp(-dt*4)); Q[5].premultiply(q.setFromAxisAngle(e.set(0,1,0),p.look)); Q[4].premultiply(q.setFromAxisAngle(e,p.look*.5)); }
  P[0].copy(B.rest[14]).add(B.rest[18]).multiplyScalar(-.5).add(B.rest[0]).multiplyScalar(h).applyQuaternion(Q[0]).add(hip); for(let j=1;j<22;j++) P[j].copy(B.off[j]).multiplyScalar(h).applyQuaternion(Q[B.par[j]]).add(P[B.par[j]]);
  if(v[11]<.5) for(const [a,sd] of [[14,1],[18,-1]]){ _ck.a.copy(P[a+2]); _ck.a.y=B.rest[a+2].y*h; crowdLeg(B,h,a,_ck.a,sd*.2,1.1); } benchHands(B,h);
  for(const i of [0,1]) humFingers(R,i,v[10]+v[11]>.5?'flat':'relax',Math.min(1,dt*6),0,p.chair); humSolve(s,R,P,Q); humCloth(s,R,dt); if(s.sub) s.re=v[10]+v[11]>.4?{k:'glad'}:null; humFace(s,R,dt);
  if(R.own){ const [b,m]=R.own; m.position.copy(P[b]); m.quaternion.copy(Q[b]); } return true;
}
function coachStep(p,dt,ball){   // true: he is drawn as a full person
  const key='coach'+p.team, C=typeof HUM==='undefined'?null:HUM.ch[key]; if(!HUM.ready||!C||!C.ready||typeof scene==='undefined') return false;
  let w=p.man; if(!w){ w=p.man={coach:true,ref:true,team:p.team,h:C.M.h,x:p.x,y:0,z:p.z,vx:0,vz:0,state:'idle',idx:7+p.team,glad:0,see:{o:CROWD.U.uBall.value,t1:Infinity}}; w.rig=makeHumanRig(w); if(!w.rig){ p.man=null; return false; } scene.add(w.rig.g); w.rig.g.position.set(p.x,0,p.z); }
  const R=w.rig, g=R.g, B=R.B, h=w.h, v=p.v; let seen=true; for(let i=0;i<6;i++){ const f=_crowdF.f.planes[i]; if(f.normal.x*p.x+f.normal.y+f.normal.z*p.z+f.constant<-1.6){ seen=false; break; } }
  w.dt=(w.dt||0)+dt; g.visible=seen; if(!seen){ w.dt=Math.min(w.dt,.2); return true; } if((R.px||999)<260&&w.dt<.030&&w.drawn) return true; dt=w.dt; w.dt=0; w.drawn=true;   // from the stands thirty steps a second are enough
  const {Q,P,q,r}=_ck, HL=B.rest[14].y*h, hip=_ck.h; w.ryaw=w.yaw=v[3]; R.g.rotation.y=v[3];
  crowdPose(v,HL);
  r.set(0,Q[0].y,0,Q[0].w).normalize(); q.copy(Q[0]).slerp(r,.8); r.copy(q).multiply(Q[0].invert()); for(let j=1;j<14;j++) Q[j].premultiply(r); Q[0].copy(q);   // the captured man steps from one leg to the other: a coach keeps his trunk upright and both feet on the floor
  { const f=_ck.v.set(0,0,1).applyQuaternion(Q[5]), a=Math.atan2(ball.x-p.x,ball.z-p.z)-v[3]-Math.atan2(f.x,f.z), to=clamp(Math.atan2(Math.sin(a),Math.cos(a)),-1.0,1.0); w.look=(w.look??to)+(to-(w.look??to))*(1-Math.exp(-dt*5)); Q[5].premultiply(q.setFromAxisAngle(_ck.v.set(0,1,0),w.look)); Q[4].premultiply(q.setFromAxisAngle(_ck.v,w.look*.5)); }   // his eyes and his head follow the ball
  P[0].copy(B.rest[14]).add(B.rest[18]).multiplyScalar(-.5).add(B.rest[0]).multiplyScalar(h).applyQuaternion(Q[0]).add(hip);
  for(let j=1;j<22;j++) P[j].copy(B.off[j]).multiplyScalar(h).applyQuaternion(Q[B.par[j]]).add(P[B.par[j]]);
  { const e=_ck.v, s0=Math.sin(CROWD.t*.42+w.team*2)*.030, dx=s0-P[0].x, dz=.012*Math.sin(CROWD.t*.31)-P[0].z, dy=B.rest[0].y*h-.016-Math.abs(s0)*.25-P[0].y; for(let j=0;j<22;j++) P[j].set(P[j].x+dx,P[j].y+dy,P[j].z+dz);
    for(const [a,sd] of [[14,1],[18,-1]]){ _ck.a.set(sd*.125*h/1.86,B.rest[a+2].y*h,B.rest[a+2].z*h+(sd>0?.05:-.03)); crowdLeg(B,h,a,_ck.a,sd*.16,0); } }
  w.glad+=clamp((v[11]>.4?1:0)-w.glad,-dt*.7,dt*2); for(const s of [0,1]) humFingers(R,s,v[11]>.5?'flat':'relax',Math.min(1,dt*6),0,w.idx); humSolve(w,R,P,Q); humFace(w,R,dt); return true;
}
function crowdChairs(seats,color,k=1,layer=L_BOTH){
  // seat shell: a side profile drawn out over the width, on a dark foot
  const P=[[-.30,.88],[-.285,.62],[-.245,.44],[-.15,.385],[.05,.39],[.22,.405],[.24,.38],[.05,.355],[-.17,.35],[-.28,.42],[-.32,.62],[-.33,.88]], pos=[], nor=[], idx=[], W=.235, n=P.length;
  for(let i=0;i<n;i++){ const a=P[i], b=P[(i+1)%n], nz=-(b[1]-a[1]), ny=b[0]-a[0], l=Math.hypot(nz,ny), o=pos.length/3; pos.push(-W,a[1],a[0],W,a[1],a[0],W,b[1],b[0],-W,b[1],b[0]); for(let k=0;k<4;k++) nor.push(0,ny/l,nz/l); idx.push(o,o+1,o+2,o,o+2,o+3); }
  for(const s of [-1,1]){ const o=pos.length/3; for(const p of P){ pos.push(s*W,p[1],p[0]); nor.push(s,0,0); } for(let i=0;i<n/2-1;i++) idx.push(o+i,o+i+1,o+n-2-i,o+i,o+n-2-i,o+n-1-i); }
  const box=(w,h,d,x,y,z)=>{ const g=new THREE.BoxGeometry(w,h,d), o=pos.length/3; g.translate(x,y,z); pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); for(const i of g.index.array) idx.push(o+i); }; box(.05,.36,.2,0,.18,-.05); for(const s of [-1,1]) box(.035,.03,.30,s*.262,.60,-.10);
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3)); g.setIndex(idx);
  const m=new THREE.InstancedMesh(g,focMat(standMaterial(color,{SEAT:1})),seats.length), d=new THREE.Object3D();
  seats.forEach((s,i)=>{ d.position.set(s[0],s[1],s[2]); d.rotation.set(0,s[3],0); d.scale.setScalar(k); d.updateMatrix(); m.setMatrixAt(i,d.matrix); }); m.layers.set(layer); CROWD.root.add(m);
}

// ---------- the scorer's table and the benches ----------
function courtKit(){   // small things, each with its colour and how much light reaches it, become one mesh
  const L=[], e=new THREE.Euler(), q=new THREE.Quaternion(), v=new THREE.Vector3(), one=new THREE.Vector3(1,1,1), c=new THREE.Color(); let at=null;
  const K={at(x,y,z,ry=0,rx=0,rz=0){ at=new THREE.Matrix4().compose(v.set(x,y,z),q.setFromEuler(e.set(rx,ry,rz,'YXZ')),one); return K; },
    put(g,col,ao=1){ if(at) g.applyMatrix4(at); const p=g.attributes.position, C=new Float32Array(p.count*4); c.set(col).convertSRGBToLinear(); for(let i=0;i<p.count;i++) C.set([c.r,c.g,c.b,typeof ao==='function'?ao(p.getY(i),i):ao],i*4); L.push([g,C]); return K; },
    make(){ const n=L.reduce((s,l)=>s+l[1].length,0), C=new Float32Array(n); let o=0; for(const l of L){ C.set(l[1],o); o+=l[1].length; } const g=hoopMerge(L.map(l=>l[0])); g.deleteAttribute('uv'); g.setAttribute('aC',new THREE.BufferAttribute(C,4)); return hoopWeld(g); } }; return K;
}
const lowDim=y=>.34+.66*smooth(clamp(y/.45,0,1));   // it gets darker towards the floor
function signShapes(draw){   // a sign that is painted with flat colours (flameSign, wolfSign), cut out: [shape, colour], each a little above the one before. It takes the place of the canvas
  const L=[], T=[]; let m=[1,1,0,0], P=null; const X=(x,y)=>[x*m[0]+m[2],-y*m[1]-m[3]], g={fillStyle:'#ffffff',save(){ T.push(m.slice()); },restore(){ m=T.pop(); },translate(x,y){ m[2]+=x*m[0]; m[3]+=y*m[1]; },scale(a,b){ m[0]*=a; m[1]*=b; },beginPath(){ P=new THREE.Shape(); },closePath(){},moveTo(x,y){ P.moveTo(...X(x,y)); },lineTo(x,y){ P.lineTo(...X(x,y)); },bezierCurveTo(a,b,c,d,e,f){ P.bezierCurveTo(...X(a,b),...X(c,d),...X(e,f)); },fill(){ const s=new THREE.ShapeGeometry(P,5); s.translate(0,0,L.length*.0016); L.push([s,g.fillStyle]); }}; draw(g); return L;
}
const benchSign=(t,h)=>signShapes(g=>t?wolfSign(g,0,0,h*.86,'#f4f7fc','#1a4a9e'):flameSign(g,0,0,h,'#fff6ea','#ffb93e','#c01c2c'));
function tuft(w,h,r,n,deep=.013){   // upholstery: a panel with round corners, sewn into n upright channels. How deep a spot lies tells how much light gets there
  const g=new THREE.PlaneGeometry(w,h,n*4,6), p=g.attributes.position, A=g.userData.ao=[]; g.deleteAttribute('uv');
  for(let i=0;i<p.count;i++){ const u=p.getX(i)/w*2, y=p.getY(i), k=Math.max(0,Math.abs(y)-h/2+r), X=w/2-r+Math.sqrt(Math.max(0,r*r-k*k)), c=Math.pow(Math.abs(Math.sin(Math.PI*(u*.5+.5)*n)),.6), e=smooth(clamp(Math.min(X*(1-Math.abs(u)),h/2-Math.abs(y))/.035,0,1)); p.setXYZ(i,u*X,y,deep*(c*.8+.2)*e); A.push(.42+.58*c*e); }
  g.computeVertexNormals(); return g;
}
function benchChair(t){   // a wide soft seat and a back up to the shoulders: leather in the colour of the team, sewn into channels, between dark bolsters, piping along every edge, the emblem on both sides, a black frame
  const K=courtKit(), [C,D,P]=BENCH.cols[t], sh=y=>.42+.58*smooth(clamp((y-.28)/.62,0,1)), bar=(a,b,w=.030,h=.026)=>K.put(hoopBeam(a,b,w,h),'#24272e',lowDim), at=(g,y,z,rx)=>{ g.rotateX(rx); g.translate(0,y,z); return g; }, pad=(w,h,d,r,b,y,z,rx,c,up=0,bs=1,v=0)=>K.put(at(hoopPad(w,h,d,r,0,v,up,b,bs,5),y,z,rx),c,sh), sewn=(w,h,r,n,x,up,y,z,rx)=>{ const g=tuft(w,h,r,n), A=g.userData.ao; g.translate(0,x,up); K.put(at(g,y,z,rx),C,(q,i)=>A[i]*(.35+.65*sh(q))); };
  pad(.67,.56,.130,.10,.045,.390,.020,-Math.PI/2,D,0,2); pad(.690,.580,.014,.109,.004,.398,.020,-Math.PI/2,P); K.put(hoopBox(.54,.05,.44,0,.310,.01),'#101116',.5); sewn(.53,.47,.07,5,-.012,.0655,.390,.020,-Math.PI/2);
  const B=[.785,-.392,-.10]; pad(.67,.64,.085,.12,.034,...B,D,0,2); pad(.692,.662,.014,.131,.004,...B,P); sewn(.49,.37,.05,5,-.105,.0435,...B); pad(.49,.165,.030,.06,.012,...B,C,.042,1,.178); pad(.50,.50,.014,.08,.006,...B,C,-.040);   // below the shoulders the channels, above them a smooth cushion with the emblem
  for(const [s,h,y] of [[1,.130,.178],[-1,.30,.02]]) for(const [g,c] of benchSign(t,h)){ if(s<0) g.rotateY(Math.PI); g.translate(0,y,s>0?.0585:-.0485); g.rotateX(B[2]); g.translate(0,B[0],B[1]); K.put(g,c); }
  for(const s of [-1,1]){ bar([s*.27,.31,.20],[s*.285,.02,.245]); bar([s*.27,.31,-.20],[s*.285,.02,-.36]); bar([s*.285,.013,.262],[s*.285,.013,-.378]); bar([s*.24,.32,-.22],[s*.24,.62,-.425]); } bar([-.27,.12,.232],[.27,.12,.232],.020,.020); return K.make();
}
function benchCart(K,x,z,dir,t){   // at the end of the bench: a padded cart with the emblem, coolers, cups and a pile of clean towels on it
  const [C,D,P]=BENCH.cols[t], g=hoopPad(.90,.60,.46,.05,0,0,0,.022,1,3); g.rotateY(Math.PI/2); K.at(x,.395,z).put(g,D,y=>.45+.55*smooth(clamp((y-.08)/.5,0,1))); { const f=hoopPad(.80,.48,.020,.04,0,0,.232,.006,1,3); f.rotateY(Math.PI/2); K.put(f,C,y=>.62+.38*smooth(clamp((y-.08)/.5,0,1))); } for(const [h,c] of benchSign(t,.36)){ h.translate(0,.01,.2445); h.rotateY(Math.PI/2); K.put(h,c); }
  K.at(x,.71,z).put(hoopPad(.94,.030,.52,.012,0,0,0,.008,1,2).rotateY(Math.PI/2),'#aeb4be'); for(const a of [-1,1]) for(const b of [-1,1]) K.at(x+a*.17,.045,z+b*.36).put(hoopTube([0,0,-.016],[0,0,.016],.045,10),'#0d0e11',.5);
  const top=.725, cooler=(dz,r,h,c,l)=>K.at(x-.02,top,z+dz*dir).put(hoopTube([0,0,0],[0,h,0],r*.88,18,r),c).put(hoopTube([0,h*.42,0],[0,h*.78,0],r*.944,18,r*.985),'#f3efe6').put(hoopTube([0,h,0],[0,h+.045,0],r*1.05,18,r),l).put(hoopTube([0,h+.045,0],[0,h+.062,0],.05,12),'#dcdbd6').put(hoopBox(.05,.035,.03,r*.96,.06,0),'#efeeea');
  cooler(-.24,.165,.37,'#dd6a1d','#efeeea'); cooler(.09,.125,.27,'#2f8a4a','#efeeea'); for(let i=0;i<4;i++) K.at(x-.02,top+.018+i*.036,z+.33*dir,i%2*.06).put(hoopPad(.20,.030,.27,.012,0,0,0,.010,1,2),['#f2efe8','#e6e3dc'][i%2]);
}
function benchBottle(K,x,z,y=0,kind=0){ const o=kind?['#e7e7e3','#e06a1c']:['#a9cbe0','#f1f3f5'], ao=y?1:.62; K.at(x,y,z).put(hoopTube([0,0,0],[0,.155,0],.033,8,.031),o[0],ao).put(hoopTube([0,.155,0],[0,.185,0],.031,8,.014),o[0],ao).put(hoopTube([0,.185,0],[0,.21,0],.015,6),o[1],ao).put(hoopTube([0,.055,0],[0,.115,0],.0342,8),kind?'#2f7d46':'#3a6ea8',ao); }
function courtBuild(led){   // led: material of the display along the front of the table
  const K=courtKit(), root=CROWD.root, X=-BOWL.X+.35, r=Math.random, B='#101116', T0=.765, box=(w,h,d,x,y,z,c,ao)=>K.put(hoopBox(w,h,d,x,y,z),c,ao);
  // the table: a black body, the display between dark rails, a padded edge
  K.at(-8.95,0,14); box(.66,.03,7.04,-.02,T0,0,'#191b21'); for(const s of [-1,1]) box(.70,.75,.04,0,.375,s*3.52,B,lowDim); box(.05,.07,7.04,.355,.035,0,B,.5); box(.05,.035,7.04,.355,.735,0,B); for(const e of [-1,1]) box(.012,.64,.04,.386,.40,e*3.5,B,.8); { const g=hoopPad(.075,.055,7.06,.026,.375,.768,0,.018); K.put(g,'#2b2e37'); }
  const F=[], face=(l,h,y,u0,u1,v0,v1)=>{ const p=new THREE.PlaneGeometry(l,h), u=p.attributes.uv; for(let i=0;i<u.count;i++) u.setXY(i,u0+u.getX(i)*(u1-u0),v0+u.getY(i)*(v1-v0)); p.rotateY(Math.PI/2); p.translate(.0255,y,0); F.push(p); }; face(7,.62,0,0,1,0,1);   // the display, a slim moulding above and below it
  const o=BENCH.show=new THREE.Mesh(hoopMerge(F),led); o.position.set(-8.585,.40,14); root.add(o); { const m=railMake([-1,1].map(s=>[-8.556,.40+s*.312,10.49,17.51,.013,0,0])); m.name='rail'; m.layers.set(L_MAIN); root.add(m); } for(const t of [0,1]) for(const [h,c] of benchSign(t,.40)){ if(!t) h.rotateY(Math.PI); h.translate(-.03,.39,(t?1:-1)*3.5405); K.at(-8.95,0,14).put(h,c); }   // the emblem on either end
  // what the people behind it work with
  const top=T0+.015, laptop=(z,ry,c)=>{ K.at(-9.02,top,z,ry); box(.23,.016,.33,0,.008,0,c); box(.18,.004,.28,-.02,.018,0,'#24262b'); const g=hoopBox(.010,.215,.33,0,.1075,0), s=hoopBox(.002,.19,.30,-.006,.110,0), l=new THREE.CylinderGeometry(.020,.020,.002,18); l.rotateZ(Math.PI/2); l.translate(.006,.115,0); for(const [h,k] of [[g,c],[s,'#86a5cb'],[l,'#e9eef4']]){ h.rotateZ(-.30); h.translate(.115,.012,0); K.put(h,k,1); } },
    paper=(z,x=-9.10)=>{ for(let i=0;i<2;i++){ K.at(x+(r()-.5)*.05,top+.002+i*.003,z+(r()-.5)*.08,(r()-.5)*.7); box(.21,.002,.297,0,0,0,i?'#bfbeba':'#a9a8a4'); } }, cup=(z,x,c)=>K.at(x,top,z).put(hoopTube([0,0,0],[0,.105,0],.030,14,.040),c).put(hoopTube([0,.103,0],[0,.106,0],.037,14),'#3a2417'),
    mic=(z)=>{ K.at(-8.93,top,z); box(.09,.02,.07,0,.01,0,'#1d1f24'); const P=[[0,.02,0],[-.01,.14,0],[-.05,.235,0],[-.115,.285,0]]; for(let i=0;i<3;i++) K.put(hoopTube(P[i],P[i+1],.0045,6),'#30333a'); const g=new THREE.SphereGeometry(.020,12,8); g.translate(-.128,.292,0); K.put(g,'#0b0b0d'); },
    screen=(z,w)=>{ K.at(-8.86,top,z); box(.12,.010,.18,0,.005,0,'#c3c7ce'); box(.012,.10,.035,.012,.055,0,'#aeb3bb'); const y=.062+w*.29, g=hoopPad(w,w*.58,.016,.010,0,0,0,.004,1,2), b=hoopPad(w*.985,w*.565,.006,.009,0,0,.009,.002,1,2), s=hoopBox(.002,w*.54,w*.96,-.009,0,0), l=new THREE.CylinderGeometry(.017,.017,.002,10); for(const h of [g,b]) h.rotateY(Math.PI/2); l.rotateZ(Math.PI/2); l.translate(.0135,.01,0); for(const [h,k] of [[g,'#14161a'],[b,'#8f959f'],[s,'#6f93c4'],[l,'#eef2f7']]){ h.rotateZ(-.10); h.translate(0,y,0); K.put(h,k); } };   // thin and low: the people behind them can be seen
  [['#b9bdc4',0],['#3a3d45',.1],['#b9bdc4',-.08],null,['#3a3d45',.05],['#b9bdc4',0]].forEach((l,i)=>{ const z=11.2+i*1.12; if(l) laptop(z-.02,l[1],l[0]); paper(z+(l?.36:-.05),l?-9.10:-9.14); });
  screen(13.98,.40); screen(15.16,.37); mic(12.05); mic(14.42); mic(17.02); for(const [z,x] of [[11.45,-8.90],[13.05,-8.84],[14.72,-8.88],[16.42,-8.86]]) benchBottle(K,x,z,top,z>14?1:0); cup(12.62,-8.93,'#e8e6e1'); cup(15.75,-8.92,'#d8541f'); cup(16.98,-8.80,'#e8e6e1'); K.at(-8.93,top,13.52); box(.16,.075,.26,0,.038,0,'#22252c'); box(.004,.030,.13,.081,.045,0,'#ff4a36');
  // the two benches: a chair for everybody, the head coach's stays empty; water, towels, the drinks at the end
  const fold=(x,y,z,ry,c)=>{ K.at(x,y,z,ry); [[.33,.23,0,0],[.322,.222,.004,.003],[.327,.215,-.003,.006]].forEach(([w,h,a,b],i)=>{ const g=hoopPad(w,h,.017,.014,a,b,.009+i*.0155,.0078,2,2); g.rotateX(-Math.PI/2); K.put(g,['#dfe1e4','#e9eaec','#f1f2f3'][i],i<2?.80:1); }); for(const o of [.085,.108]){ const g=hoopPad(.012,.219,.018,.004,o,.006,.041,.0078,1,1); g.rotateX(-Math.PI/2); K.put(g,c); } },   // a towel, folded twice, the stripes of the team on it
    rag=(x,z,ry,t)=>{   // one that somebody has dropped: it fell in deep folds that all run one way, its far corner turned over, and the stripes near its ends run with them
      const A=41, B=17, k=r()*6, p=[], q=[], hi=[], L=[[],[]]; for(let j=0;j<B;j++) for(let i=0;i<A;i++){ const u=i/(A-1)*2-1, v=j/(B-1)*2-1, e=1-Math.pow(Math.abs(u),6), f=u*8.2+.9*Math.sin(v*2.1+k)+.5*Math.sin(v*4.7-k), h=Math.pow(.5+.5*Math.sin(f),1.6)*(.55+.45*Math.sin(u*2.3+k*1.7+v*.8))*(.70+.30*Math.cos(v*2.2+k)), s=.76+.24*Math.cos(v*1.9+k*.6); p.push(u*.165*s+.018*Math.sin(v*2.6+k)-.008*Math.cos(f),.005+.062*h*e,v*.150*(1+.10*Math.sin(3.1*u+k))+.020*u); hi.push(h*e); }
      for(let j=0;j<B-1;j++) for(let i=0;i<A-1;i++){ const o=j*A+i; L[j===2||j===4||j===B-4?1:0].push(o,o+A,o+1,o+1,o+A,o+A+1); } K.at(x,0,z,ry); for(const i of [0,1]){ const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(p,3)); g.setIndex(L[0].concat(L[1])); g.computeVertexNormals(); g.setIndex(L[i]); K.put(g,i?BENCH.cols[t][0]:'#cfd1d6',(y,j)=>.20+.72*smooth(clamp(hi[j]*1.25,0,1))); } };
  for(const t of [0,1]){ const S=[], dir=BENCH.dir[t], zc=benchAt(t,0), ze=benchAt(t,BENCH.n-1)+dir*.98, d=new THREE.Object3D(); for(let i=0;i<BENCH.n;i++) S.push([X,benchAt(t,i),!BENCH.who[t][i]]);
    const m=new THREE.InstancedMesh(benchChair(t),focMat(standMaterial('#ffffff',{VCOL:1})),S.length); S.forEach((s,i)=>{ d.position.set(s[0],0,s[1]); d.rotation.y=Math.PI/2; d.updateMatrix(); m.setMatrixAt(i,d.matrix); }); m.name='chairs'; m.layers.set(L_MAIN); root.add(m); standsPart(m,new THREE.Box3(new THREE.Vector3(X-.6,0,Math.min(zc,ze)),new THREE.Vector3(X+.4,1.2,Math.max(zc,ze)))); courtShade(S.map(s=>[s[0]+.18,s[1],1.25,.90]));
    for(const [,z,free] of S){ const k=r(); if(k<.8) benchBottle(K,X+.16+r()*.12,z+(r()-.5)*.24,0,r()<.5?1:0); if(k<.35) benchBottle(K,X+.30,z+.17,0,0); if(k>.80) rag(X+.30,z+(r()-.5)*.2,r()*3,t); if(free&&z!==zc) fold(X+.04,.462,z,Math.PI/2+.35,BENCH.cols[t][0]); }
    K.at(X+.03,.462,zc,Math.PI/2+.3); box(.24,.008,.33,0,0,0,'#6a4a2c'); box(.205,.003,.27,0,.006,.01,'#f0efeb'); box(.09,.014,.03,0,.010,-.145,'#a9adb5');   // the coach's clipboard on his chair
    m.material.defines.LEATHER=1; m.geometry.setAttribute('aSit',new THREE.InstancedBufferAttribute(Float32Array.from(S,s=>s[2]?0:.62),1));   // the seats shine, and are darker round whoever sits there
    benchCart(K,X-.02,ze,dir,t); courtShade([[X-.02,ze,.85,1.25]]); }
  courtShade([[-8.95,14,1.25,7.7,.62]]); courtShade([0,1,2,3,4,5].map(i=>[X+.22,11.2+i*1.12,1.0,.95]));
  const m=new THREE.Mesh(K.make(),focMat(standMaterial('#ffffff',{VCOL:1}))); m.frustumCulled=false; m.name='table'; m.layers.set(L_MAIN); root.add(m);
}
let _shadeTex=null;
function courtShade(list){   // what stands on the floor darkens it: [x, z, size across, size along the line, strength]
  if(!_shadeTex){ const c=document.createElement('canvas'); c.width=c.height=64; const g=c.getContext('2d'), im=g.createImageData(64,64); for(let y=0;y<64;y++) for(let x=0;x<64;x++){ const u=Math.max(0,Math.abs(x-31.5)/31.5-.42)/.58, v=Math.max(0,Math.abs(y-31.5)/31.5-.42)/.58, a=1-Math.min(1,Math.hypot(u,v)); im.data[(y*64+x)*4+3]=255*a*a*(3-2*a); } g.putImageData(im,0,0); _shadeTex=new THREE.CanvasTexture(c); }
  for(const k of new Set(list.map(l=>l[4]||.55))){ const G=list.filter(l=>(l[4]||.55)===k).map(l=>{ const g=new THREE.PlaneGeometry(l[2],l[3]); g.rotateX(-Math.PI/2); g.translate(l[0],.014,l[1]); return g; }), m=new THREE.Mesh(hoopMerge(G),focMat(new THREE.MeshBasicMaterial({map:_shadeTex,color:0x000000,transparent:true,opacity:k,depthWrite:false}))); m.layers.set(L_MAIN); m.renderOrder=1; CROWD.root.add(m); }
}

// ---------- every frame ----------
const _crowdF={m:null,f:null};
function crowdUpdate(dt,cam,ball,cheer){
  if(!CROWD.ready) return;
  if(!_crowdF.m){ _crowdF.m=new THREE.Matrix4(); _crowdF.f=new THREE.Frustum(); } cam.updateMatrixWorld(); _crowdF.m.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse); _crowdF.f.setFromProjectionMatrix(_crowdF.m); standsSee(_crowdF.f,cam); if(!CROWD.on) return;   // without spectators the hall is still there
  // Coaches and extras stand in the scene. The ball is local to simRoot, which also resets during replays. The stunt target is already in the scene.
  const show=stuntStep(dt), U=CROWD.U; ball=U.uBall.value.copy(show||ball);
  if(!show&&typeof simRoot!=='undefined'&&simRoot) ball.applyQuaternion(simRoot.quaternion).add(simRoot.position);
  danceStep(dt); CROWD.t+=dt; CROWD.cheer+=clamp(cheer-CROWD.cheer,-dt*.9,dt*2.4); U.uTime.value=CROWD.t; fanMood(dt,ball); stairStep(dt); subStep(dt); sitStep(dt);
  const pl=_crowdF.f.planes, e=cam.position, k=1.3/(2*Math.tan(cam.fov*Math.PI/360))*(.5+.5*CROWD.bias), S=CROWD.sets; for(const s of S) s.n=0; const side=typeof game==='undefined'?0:game.cheerT||0;
  for(const p of CROWD.all){
    if(p.tc<9){ const h=p.team<0?CROWD.cheer:p.team===side?CROWD.cheer*1.25:0; p.c=clamp(p.c+(h>p.tc?dt*3.4:-dt*1.7),0,1); p.u=clamp(p.u+(h>p.tu?dt*p.ru:-dt*p.ru*.55),0,1); const u=p.u*p.u*(3-2*p.u); p.v[10]=p.c*(1-u); p.v[11]=u; if(p.team>=0){ p.v[0]=p.x+Math.sin(p.v[3])*.26*u; p.v[2]=p.z+Math.cos(p.v[3])*.26*u; } }   // a bench only gets up for its own team, and steps forward
    if(p.coach){ const o=p.coach, a=Math.atan2(ball.x-p.x,ball.z-p.z)-o.ry, w=clamp(Math.atan2(Math.sin(a),Math.cos(a)),-.75,.75); if(Math.abs(w-o.a)>.35) o.go=1; else if(Math.abs(w-o.a)<.06) o.go=0; if(o.go) o.a+=clamp(w-o.a,-dt*.8,dt*.8); p.v[3]=o.ry+o.a;   // he turns with the play, now with his hands on his hips, now with his arms down, and claps for his team
      if((o.at-=dt)<0){ o.at=4+Math.random()*9; o.to=o.to?0:1; } o.w+=clamp(o.to-o.w,-dt*1.2,dt*1.2); const h=CROWD.cheer>.35&&p.team===side?1:0; p.u=clamp(p.u+(h?dt*1.6:-dt*1.1),0,1); const u=p.u*p.u*(3-2*p.u), q=o.w*o.w*(3-2*o.w); p.v[11]=u; p.v[10]=q*(1-u); }
    p.out=true; p.sits=false; if(p.coach&&coachStep(p,dt,ball)||p.chair>0&&benchStep(p,dt,ball,cam)) continue;
    let out=false; for(let i=0;i<6;i++){ const q=pl[i]; if(q.normal.x*p.x+q.normal.y*p.y+q.normal.z*p.z+q.constant<(p.suit?-1.4:-1)){ out=true; break; } } if(out) continue;
    const d=Math.hypot(p.x-e.x,p.y-e.y,p.z-e.z); if(d<1.6) continue; p.out=false; const h=k/d, a=p.lod===0?.24:.28, b=p.lod>=0&&p.lod<2?.062:.072; p.lod=h>a?0:h>b?1:2; if(p.like&&p.lod<2){ sitShow(p); continue; } if(p.suit){ p.fine=h>(p.fine?.17:.19); p.lod=p.fine?0:1; continue; }   // the mascot is all suit (mediaStep): the fine one when he is taller than a quarter of the picture
    const s=crowdPick(p.u>.5&&p.twin?p.twin:p.who,p.lod,p.near>1); if(s.n>=s.cap) crowdRoom(s,s.cap*2); s.b.array.set(p.v,s.n*28); s.n++;   // the twin wears clothes that were draped on somebody who stands
  }
  sitDraw(); mediaStep(); frontStep(pl,e,k,dt); for(const s of S){ s.mesh.visible=s.n>0; s.g.instanceCount=s.n; if(s.n){ s.b.updateRange.offset=0; s.b.updateRange.count=s.n*28; s.b.needsUpdate=true; } } houseStep(cam);
}
function crowdShow(on){ CROWD.on=on; if(!on) danceEnd(); for(const p of CROWD.all) if((p.coach||p.chair&&!p.man?.onCourt)&&p.man) p.man.rig.g.visible=on&&p.man.rig.g.visible; if(CROWD.root) CROWD.root.traverse(o=>{ if(o.userData.person) o.visible=on; }); for(const s of CROWD.sets) if(!on) s.mesh.visible=false; for(const m of FANS.mesh) m.visible=on; }
function crowdInit(scene){
  const V3=(x,y,z)=>new THREE.Vector3(x,y,z); CROWD.root=new THREE.Group(); scene.add(CROWD.root);
  CROWD.U={map:{value:null},tBones:{value:null},uTime:{value:0},uBall:{value:V3(0,1,14)},uHead:{value:V3(0,1.2,0)},uSky:{value:V3(.33,.35,.41)},uGround:{value:V3(.16,.12,.09)},uKey:{value:V3(.98,.90,.78)},uGlow:{value:V3(.30,.21,.13)},uFolk:{value:V3(1.30,1.22,1.12)},uRow:{value:V3(1.0,.85,0)},uShade:{value:.72},uRich:{value:1},tPile:{value:null},fogColor:{value:scene.fog.color},fogNear:{value:scene.fog.near},fogFar:{value:scene.fog.far}};
  CROWD.folk=CROWD.U.uFolk.value.clone(); CROWD.stage={value:0};   // the light on the people while the house lights are on, and how dark the hall is (0: as in the game)
  houseMap(renderer); bowlBuild(CROWD.root); CROWD.mat=crowdMaterial({}); CROWD.matFan=crowdMaterial({MIEN:1,CUT:1},Object.assign({},CROWD.U,HOUSE.U,{map:{value:null}})); CROWD.matFar=crowdMaterial({VCOL:1,COARSE:1});   // loadPeople starts crowdLoad after player materials
}
