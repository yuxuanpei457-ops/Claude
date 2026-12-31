// Faces. Seven expressions (tools/human/face.py) are mixed on the graphics chip: a laugh is a smile with the mouth open, a roar is effort with the
// mouth open, somebody out of breath opens it a little with every breath. Here it is decided what each face shows and where its eyes look.
'use strict';
const FX={blink:0,smile:1,effort:2,open:3,brow:4,press:5,blow:6,n:7}, FX_N=1.6/127, FACE_Y=.52, FACE_UP=.30, FACE_DN=.42;   // how far the eyes turn, radians
// A modelled eye turns as a ball behind lids that stay where they are: turned as far as a photo head slides its painted iris, the iris left the opening and a blank white eye was left. A man's eyes go
// some 18 degrees to the side and 12 down before his head follows, and the upper lid comes down with them (lid: how much of its way for every radian), so that no white shows above the iris.
const FACE_OWN={y:.32,up:.12,dn:.22,lid:1.25};
const _fa=new THREE.Vector3(), _fb=new THREE.Vector3(), _fq=new THREE.Quaternion();

// ---------- the table of offsets, as a picture for the graphics chip ----------
function faceTable(F){   // F: file of the character
  const M=F.meta.fx; if(!M) return null; const N=M.n, K=M.names.length, d=F.raw('fx'), C=Math.floor(2048/(K*2)), W=C*K*2, H=Math.ceil(N/C), T=new Uint8Array(W*H*4).fill(128);
  for(let r=0;r<K*6;r++){ let v=0; for(let i=0;i<N;i++){ v=(v+d[r*N+i])<<24>>24; const k=(r/6)|0, c=r%6; T[(((i/C)|0)*W+(i%C)*K*2+k*2+(c>2?1:0))*4+c%3]=v+128; } }
  const t=new THREE.DataTexture(T,W,H,THREE.RGBAFormat,THREE.UnsignedByteType); t.needsUpdate=true;
  return {names:M.names,far:M.far.map(x=>x/127),u:{tFx:{value:t},uFx:{value:Array.from({length:9},()=>new THREE.Vector2())},uFxC:{value:new THREE.Vector2(C,K)},uGaze:{value:new THREE.Vector2()},uOpen:{value:0},uEye:{value:new THREE.Vector3(...M.eye)},uLid:{value:0},uRest:{value:new THREE.Vector2()}}};
}
const FACE_PARS=`attribute float aFx; uniform sampler2D tFx; uniform vec2 uFx[9],uFxC; vec3 fxP,fxN;
void fxSum(){ fxP=fxN=vec3(0.); if(aFx<.5||uFxC.x<.5) return; int i=int(aFx+.5)-1,c=int(uFxC.x+.5),y=i/c,x=(i-y*c)*int(uFxC.y+.5)*2;
  for(int k=0;k<9;k++){ if(uFx[k].x==0.) continue; fxP+=(texelFetch(tFx,ivec2(x+k*2,y),0).xyz*255.-128.)*uFx[k].x; fxN+=(texelFetch(tFx,ivec2(x+k*2+1,y),0).xyz*255.-128.)*uFx[k].y; } }`;
const FACE_NONE={tFx:{value:null},uFx:{value:Array.from({length:9},()=>new THREE.Vector2())},uFxC:{value:new THREE.Vector2()},uGaze:{value:new THREE.Vector2()},uOpen:{value:1},uEye:{value:new THREE.Vector3(.0168,.939,.07)},uLid:{value:0},uRest:{value:new THREE.Vector2()}};
const faceUni=M=>{ const C=M&&HUM.ch[M.key]; return C&&C.fx?C.fx.u:FACE_NONE; };
// Scanned faces have painted irises and lips. Keep expressions subtle and
// use the same weights for the mouth surface and the light on the teeth.
const STAR_FX=[.76,.22,.10,.31,.15,.16,.19];
const STAR_SMILE=[.76,.05,.06,.06,.15,.08,.10]; // smile and teeth already in the texture
const STAR_LIDS=[.54,...STAR_FX.slice(1)]; // shorter lid travel on this mesh
function faceShow(R){
  const F=R.face, X=R.C.fx; if(!F||!X) return;
  const star=R.C.M.star, S=!star?null:star==='lebron'?STAR_SMILE:star==='sga'?STAR_LIDS:STAR_FX;
  for(let k=0;k<7;k++){
    const w=F.w[k]*(S?S[k]:1);
    X.u.uFx.value[k].set(Math.abs(w)<.004?0:w*X.far[k],w*FX_N);
  }
  X.u.uGaze.value.set(F.w[7],F.w[8]); X.u.uLid.value=F.w[0];
  X.u.uOpen.value=S?(S===STAR_SMILE?0:clamp(F.w[3]*S[3]*2+F.w[1]*S[1]*1.2-.08,0,.62)):clamp(F.w[3]*4+F.w[1]*2.4+F.w[2]*1.8-.12,0,1);
  if(X.jaw) for(let g=0;g<2;g++){ const e=X.u.uJaw.value[g].elements.fill(0); for(let k=0;k<7;k++){ const w=F.w[k], M=X.jaw[g][k]; if(Math.abs(w)>=.004) for(let i=0;i<12;i++) e[i+(i/3|0)]+=w*M[i]; } }   // the teeth go with the jaws
  if(X.names.length>7){
    // Sliding the iris over a closing eyelid folds the skin back on itself.
    const travel=(1-clamp(F.w[0],0,1))**2;
    for(let k=7;k<9;k++) X.u.uFx.value[k].set(clamp(F.w[k]*.34,-.11,.11)*travel*X.far[k],0);
  }
}

// ---------- teeth ----------
// The teeth of the model were loose blocks, and those at the back had been cut down to a few triangles: a man who roared had gaps and broken stumps. They are built when he is loaded, where his own stood: two bows of sixteen teeth,
// each in one piece with its gum, the upper one with the palate, the lower one with the floor of the mouth. The three men with photo heads keep theirs.
// w: how wide the teeth are from the middle to the back, h: how high the crowns, g, e: how thick at the gum and at the edge, bow: how square the bow is (2: half an ellipse. The model's own were as flat in front as a box, 2.8 and 2.45, and in a smile the teeth beside the corners of the mouth stood in front of the lip); first the upper ones, then the lower ones. In millimetres, until teethGeo makes them fit his jaw
const TEETH=[{w:[8.6,6.8,7.8,7,6.8,10,9.6,8.6],h:[10.4,9.1,10.2,8.6,7.8,7.4,7,6.6],g:[6.2,5.8,7.4,8.4,8.6,10.6,10.4,9.6],e:[1.5,1.4,2.2,5.2,5.6,8.4,8.2,7.4],bow:2.2},
  {w:[5.4,6,6.9,7.1,7.1,11,10.4,9.4],h:[8.6,8.9,10,8.6,8,7.4,7.2,7],g:[5.4,5.6,7,7.6,8,10.2,10,9.4],e:[1.3,1.3,2,4.6,5,8.6,8.4,7.6],bow:2.1}];
const TEETH_INK=[[116,52,50],[168,88,84],[182,100,95],[212,196,166],[228,218,200],[226,220,208]];   // deep in the mouth, gum, its edge; the neck of a tooth, its middle, its edge
function teethGeo(old,X){   // old: the model's own teeth, X: what faceTable gave. -> the new ones; X.jaw: how the upper bow and the lower one move with each of the seven faces
  const A=old.attributes, P=A.position.array, c=A.aCol.array, fx=A.aFx.array, N=P.length/3, T=X.u.tFx.value.image, C=X.u.uFxC.value.x, K=X.u.uFxC.value.y, st=(a,b,x)=>{ x=clamp((x-a)/(b-a),0,1); return x*x*(3-2*x); };
  const go=(i,k,j)=>{ const r=fx[i]-1; return r<0?0:(T.data[(((r/C)|0)*T.width+(r%C)*K*2+k*2)*4+j]-128)*X.far[k]; }, own=[[],[]]; for(let i=0;i<N;i++) if(c[i*4+3]>127) own[go(i,FX.open,1)<-.0008?1:0].push(i);
  X.jaw=own.map(G=>{   // a jaw is one piece: the best straight-line rule for how its teeth moved
    const m=[0,0,0], S=new THREE.Matrix3(), s=S.elements.fill(0), q=[0,0,0], n=G.length; for(const i of G) for(let j=0;j<3;j++) m[j]+=P[i*3+j]/n; for(const i of G){ for(let j=0;j<3;j++) q[j]=P[i*3+j]-m[j]; for(let a=0;a<3;a++) for(let b=0;b<3;b++) s[a*3+b]+=q[a]*q[b]; } S.invert();
    return Array.from({length:7},(_,k)=>{ const M=new Float32Array(12); for(let j=0;j<3;j++){ const r=[0,0,0]; let d0=0; for(const i of G){ const d=go(i,k,j); d0+=d/n; for(let a=0;a<3;a++) r[a]+=d*(P[i*3+a]-m[a]); } for(let a=0;a<3;a++) M[a*3+j]=s[a]*r[0]+s[3+a]*r[1]+s[6+a]*r[2]; M[9+j]=d0-M[j]*m[0]-M[3+j]*m[1]-M[6+j]*m[2]; } return M; }); }); X.jaw[1][FX.open][10]-=.0017; X.jaw[0][FX.open][10]-=.0008; X.jaw[1][FX.smile][11]-=.0011;   // a mouth that shouts shows the edge of the upper teeth and only the tips of the lower ones; in a smile the lower lip is drawn tight over the teeth: the jaw gives way by two millimetres, or they come through the skin below it
  const pos=[], col=[], sh=[], ix=[]; let zl=0, yl=0, ul=0, al=0, xl=0, zb1=0;
  own.forEach((G,g)=>{ const B=TEETH[g], up=g?-1:1; let x0=9,x1=-9,zf=-9,zb=9; for(const i of G){ const x=P[i*3], z=P[i*3+2]; x0=Math.min(x0,x); x1=Math.max(x1,x); zf=Math.max(zf,z); zb=Math.min(zb,z); }
    if(g) zf-=.0006; const a=(x1-x0)/2, b=zf-zb, xc=(x0+x1)/2; let yf=up*9, yb=up*9; for(const i of G){ const y=P[i*3+1], z=P[i*3+2]; if(z>zf-.002) yf=up*Math.min(up*yf,up*y); if(z<zb+.005) yb=up*Math.min(up*yb,up*y); }   // where the edges are, in front and at the back
    const n=64, U=[], V=[], L=[0]; for(let i=0;i<=n;i++){ const f=Math.PI/2*(1-i/n); U.push(Math.max(0,Math.cos(f))**(2/B.bow)); V.push(Math.sin(f)**(2/B.bow)); if(i) L.push(L[i-1]+Math.hypot((U[i]-U[i-1])*a,(V[i]-V[i-1])*b)); } const wide=B.w.reduce((s,w)=>s+w), u=L[n]/wide;
    const at=s=>{ const q=Math.min(Math.abs(s)*u,L[n]*.99999); let i=1; while(L[i]<q) i++; const t=(q-L[i-1])/(L[i]-L[i-1]), x=U[i-1]+(U[i]-U[i-1])*t, z=V[i-1]+(V[i]-V[i-1])*t, X=x**(B.bow-1)/a, Z=z**(B.bow-1)/b, l=Math.hypot(X,Z)||1; return [x*a*Math.sign(s||1),z*b+zb,X/l*Math.sign(s||1),Z/l]; };
    const o0=pos.length/3, R=13; let cols=0, sum=0; const from=B.w.map(w=>(sum+=w)-w);
    const line=(s,i,j,f)=>{ const [x,z,nx,nz]=at(s), e=f===0?1:0, H=(B.h[i]+B.h[j])/2, G0=(B.g[i]+B.g[j])/2, E=(B.e[i]+B.e[j])/2, d=(zf-z)/b, y=yf+(yb-yf)*d, k=e||(f<.16||f>.84?.24:0), round=e?(i<3?1.15:1.4):i===2?(k?.75:.05):i<2?(f>.84?.35:k?.25:0):(f===.5?-.25:.25), arch=H-(e?1.7:k?.5:0), tone=(.955+.045*Math.sin(i*12.9898+g*4.1+(s<0?2:0)))*(e?.74:1), dim=1-.84*st(.06,.62,d);
      // out, up from the edge, colour, light: down the outside, round the edge, up the inside
      const row=[[g?-4:-2.6,H+6.5,0,.30],[g?-1.1:0,H+2.4,1,.45],[(g?0:.35)-.3*e,arch+.3,2,.55],[-.25-.55*k,arch,3,.62],[.10-.70*k,H*.62,4,.86],[-.05-.70*k,H*.26,5,1],[-.45-.45*k,round,5,1],[-E+.1,round+(i<3?.35:.2),5,.62],[-E-(G0-E)*.55,H*.5,4,.34],[-G0,H*.93,3,.24],[-G0-.8,H+1,1,.20]];
      for(const [o,h,q,l] of row){ pos.push(xc+x+nx*o*u,y+up*h*u,z+nz*o*u); paint(q,tone,l*dim*(g?.86:1)); } const mx=nx*G0*u, mz=nz*G0*u; for(const [t,h,l] of g?[[.45,H+4,.22],[1,H+6,.16]]:[[.45,H+7,.26],[1,H+11,.14]]){ pos.push(xc+(x-mx)*(1-t),y+up*h*u,(z-mz)*(1-t)+Math.min(z-mz,zf-16*u)*t); paint(t<1?1:0,1,l*(.35+.65*dim)); } cols++; };   // palate, or floor of the mouth: in to the middle
    const paint=(q,t,l)=>{ const k=TEETH_INK[q], w=q>2?t:1; col.push(k[0]*w,k[1]*w,k[2]*w,g?255:0); sh.push(clamp(l,0,1)*255); };
    for(let i=7;i>=0;i--) for(const f of i<3?[0,.13,.37,.63,.87]:[0,.2,.5,.8]) line(-(from[i]+B.w[i]*(1-f)),i,f===0?Math.min(7,i+1):i,f===0?0:1-f); for(let i=0;i<8;i++) for(const f of i<3?[0,.13,.37,.63,.87]:[0,.2,.5,.8]) line(from[i]+B.w[i]*f,i,f===0?Math.max(0,i-1):i,f); line(wide,7,7,0);
    for(let k=0;k<cols-1;k++) for(let r=0;r<R-1;r++){ const p=o0+k*R+r, q=p+R; if(g) ix.push(p,q,p+1,q,q+1,p+1); else ix.push(p,p+1,q,q,p+1,q+1); }
    if(g){ zl=zf; yl=yf; ul=u; al=a; xl=xc; zb1=zb; } });
  // the tongue: it lies behind the lower teeth, broad and flat, a little higher in the middle, with a furrow along it
  { const o0=pos.length/3, m=9, n=11, u=ul; for(let j=0;j<n;j++) for(let i=0;i<m;i++){ const v=j/(n-1), t=i/(m-1)*2-1, W=al*.66*Math.sqrt(1-(1-Math.min(1,v/.34+.04))**2), y=-4.6+6.8*st(0,.5,v)-7*st(.66,1,v)-3.6*Math.abs(t)**3-1.1*Math.exp(-t*t/.03)*st(.04,.3,v)*(1-st(.7,1,v)), d=st(.10,.95,v);
      pos.push(xl+t*W,yl+y*u,zl-8.5*u-v*(zl-zb1-9*u)+(1-t*t)*u*1.5*(1-v)); col.push(188,104+6*v,101,255); sh.push(255*(.60-.50*d)*(1-.35*t*t)); }
    for(let j=0;j<n-1;j++) for(let i=0;i<m-1;i++){ const p=o0+j*m+i, q=p+m; ix.push(p,p+1,q,p+1,q+1,q); } }
  const M=pos.length/3, F=new Float32Array(M*3), nn=new Int8Array(M*4), si=new A.skinIndex.array.constructor(M*4), sw=new A.skinWeight.array.constructor(M*4); for(let t=0;t<ix.length;t+=3){ const [a,b,d]=[ix[t]*3,ix[t+1]*3,ix[t+2]*3], ux=pos[b]-pos[a],uy=pos[b+1]-pos[a+1],uz=pos[b+2]-pos[a+2],vx=pos[d]-pos[a],vy=pos[d+1]-pos[a+1],vz=pos[d+2]-pos[a+2], x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx; for(const q of [a,b,d]){ F[q]+=x; F[q+1]+=y; F[q+2]+=z; } }
  for(let i=0;i<M;i++){ const l=127/(Math.hypot(F[i*3],F[i*3+1],F[i*3+2])||1); for(let j=0;j<3;j++) nn[i*4+j]=Math.round(F[i*3+j]*l); for(let j=0;j<4;j++){ si[i*4+j]=A.skinIndex.array[j]; sw[i*4+j]=A.skinWeight.array[j]; } }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(Float32Array.from(pos),3)); g.setAttribute('normal',new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(nn,4),3,0,true)); g.setAttribute('aAO',new THREE.BufferAttribute(Uint8Array.from(sh),1,true)); g.setAttribute('aCol',new THREE.BufferAttribute(Uint8Array.from(col),4,true));
  g.setAttribute('skinIndex',new THREE.BufferAttribute(si,4)); g.setAttribute('skinWeight',new THREE.BufferAttribute(sw,4,true)); g.setIndex(new THREE.BufferAttribute(Uint16Array.from(ix),1)); g.boundingSphere=old.boundingSphere; g.boundingBox=old.boundingBox; X.u.uJaw={value:[new THREE.Matrix4(),new THREE.Matrix4()]}; return g;
}

// ---------- what it shows ----------
function faceNew(p){ const s=(p.num||p.idx||1)*7.31%1; return {w:new Float32Array(9),to:new Float32Array(7),tb:rand(.5,4),bl:-1,br:0,ph:s*6,sx:0,sy:0,ts:0,tk:rand(3,9),talk:0,hit:0,cool:s,yaw:0,roar:0}; }
function faceMood(p,F,t){   // the expression he is on his way to
  const W=F.to.fill(0), st=p.state, e=p.re, b=game.ball, v=Math.hypot(p.vx||0,p.vz||0), has=b&&b.holder===p, live=b&&b.state!=='dead', add=(k,a)=>{ W[FX[k]]+=a; };
  if(p.coach){ if(p.glad>0) add('smile',.75*p.glad); else { add('effort',.16); if(t>(F.cry||0)){ F.cry=t+rand(4,11); F.say=t+rand(.8,2.2); } if(t<F.say){ add('open',.30+.35*Math.abs(Math.sin(t*9.5+Math.sin(t*4.1)*2.))); add('effort',.20); } else add('press',.25); } return W; }   // he calls out to his men every few seconds
  if(p.ref){ if(F.wh>0) add('blow',.9); else if(p.gs) add('press',.25); return W; }
  if(p.fall>0||p.stumbleT>0){ add('effort',.55); add('brow',.35); add('open',.35); return W; }
  { const c=typeof claFace==='function'?claFace(p):0; if(c>.03){ add('effort',.85*c); add('blink',.45*c); add('open',.22*c); if(c>.45) return W; } if(p.clS>.35) add('effort',.32); }   // somebody has run into him: it shows; and who goes in with his shoulder clenches his teeth
  if(p.hang>0){ add('effort',.55); add('open',.85); F.roar=t+.5; return W; }
  if(st==='dunk'){ add('effort',.85); add('open',.30); return W; }
  if(st==='layup'){ add('effort',.40); add('press',.25); return W; }
  if(st==='shoot'){ add('press',p.released?.30:.55); add('brow',p.released?.25:0); return W; }
  if(st==='jump'||p.tip){ add('effort',.62); add('open',.30); return W; }
  if(st==='steal'){ add('effort',.38); add('press',.25); return W; }
  if(e&&!live){
    const on=t-(RX.ev?RX.ev.t0:t)-(e.w||0), big=RX.ev?RX.ev.big||0:0;
    if(e.k==='hero'){ const g=e.g, r=g==='flex'||g==='wide'||g==='pump'||g==='leap'||g==='fists'||g==='chest'; if(r&&on<1.5){ add('effort',.62); add('open',g==='pump'?.45:g==='chest'?.25:.95); } else { add('smile',.55+.2*big); add('open',g==='crowd'||g==='leap'?.45:.12); } return W; }
    if(e.k==='mate'||e.k==='glad'||e.k==='mob'){ add('smile',e.k==='mob'?1:.60+.14*big); add('open',(e.k==='mob'?.50:.16+.16*big)*(.6+.4*Math.sin(t*5+F.cool*9))); return W; }
    if(e.k==='beaten'||e.k==='lost'){ if(on<.7&&e.k==='beaten'){ add('effort',.5); add('press',.2); } else { add('press',.75); add('blink',.18); add('effort',.24); } return W; }
    if(e.k==='fouler'&&e.g&&on<2.4){ const q=Math.max(0,Math.sin(t*9+F.cool*6))*Math.max(0,Math.sin(t*2.3+1)); add('brow',.85); add('open',.18+.42*q); return W; } if(e.k==='fouler'){ add('effort',.34); add('press',.6); return W; }   // first he protests, then he frowns
    if(e.k==='fouled'){ add(on<.8?'effort':'press',.45); }
  }
  if(p===game.user&&F.roar>t){ add('effort',.4); add('open',.7); }
  // in play: he concentrates, calls something out now and then, breathes
  if(live){ add('press',has?.18:p.inStance||p.team!==game.off?.22:.08); if(v>5.4) add('effort',.18); if(p.catchT>0) add('brow',.12); }
  if(F.talk>t){ add('open',.10+.34*Math.max(0,Math.sin(t*11+F.cool*9))*(.5+.5*Math.sin(t*4.7))); add('brow',.22); W[FX.press]*=.2; }
  return W;
}
function humFace(p,R,dt){
  if(!R.C.fx) return; const F=R.face||(R.face=faceNew(p)), W=F.w, t=game.time, b=game.ball, v=Math.hypot(p.vx||0,p.vz||0), ex=r=>dt>0?1-Math.exp(-r*dt):0; if(dt<=0){ faceShow(R); return; }
  const to=faceMood(p,F,t);
  // breath: it takes a while to come and a while to go
  const tired=clamp(1-(p.sta??100)/100,0,1), hard=clamp((v-2.5)/4,0,1); F.br+=(clamp(hard*.55+tired*.85+(p.exh?.3:0),0,1)-F.br)*ex(hard>F.br?.22:.12); F.ph+=dt*2*Math.PI*(.30+.75*F.br);
  if(!p.ref){ const q=Math.sin(F.ph), k=F.br*(1-.6*clamp(to[FX.effort]+to[FX.smile],0,1)); to[FX.open]+=k*(.24+.20*q); to[FX.blow]+=k*.40*Math.max(0,-q); to[FX.brow]+=k*.14; to[FX.press]*=1-k*.8; }
  for(let k=1;k<7;k++) W[k]+=(clamp(to[k],0,1.15)-W[k])*ex(k===FX.open?17:to[k]>W[k]?11:5.5);
  // the eyes: they jump to what matters and rest there
  const q=R.q66[9], P=R.p66[9], y=R.g.rotation.y, c=Math.cos(y), s=Math.sin(y), st=p.state; let L=null, ly=0;
  if(p.eye&&b&&(b.state==='dead'||COVER.on)){ L=p.eye; ly=L.y; } else if(st==='shoot'||st==='layup'||st==='dunk'){ L=RIM; ly=RIM.y; } else if(p.fall>0) L=null; else if(b&&b.holder===p){ if(F.see===undefined||t>F.seeT){ const m=game.players.filter(o=>o!==p).sort((a,d)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(d.x-p.x,d.z-p.z)); F.seeT=t+rand(.35,1.3); const r=Math.random(); F.see=r<.35||!m.length?RIM:m[Math.min(m.length-1,(r*4-1.4)|0)]; } L=F.see; ly=L===RIM?RIM.y:(L.y||0)+L.h*.8; } else if(b){ F.see=undefined; const o=st==='idle'?liveLook(p):null; L=o||b; ly=o&&o.h?(o.y||0)+o.h*.8:L.y; }
  let gx=0, gy=0; if(L){ const r9=R.B.rest66[9], dx=L.x-(p.rx??p.x), dz=L.z-(p.rz??p.z), yw=p.ryaw??p.yaw, cc=Math.cos(yw), ss=Math.sin(yw), eye=R.C.fx.u.uEye.value; _fb.set(0,(eye.y-r9.y)*p.h,(eye.z-r9.z)*p.h).applyQuaternion(q).add(P); _fa.set(dx*cc-dz*ss,ly-R.g.position.y,dx*ss+dz*cc).sub(_fb).applyQuaternion(_fq.copy(q).invert()); const a=Math.atan2(_fa.x,_fa.z), e=Math.atan2(_fa.y,Math.hypot(_fa.x,_fa.z)); if(Math.abs(a)<1.5){ const own=R.C.M.star?null:FACE_OWN; gx=clamp(a,own?-own.y:-FACE_Y,own?own.y:FACE_Y); gy=clamp(e,own?-own.dn:-FACE_DN,own?own.up:FACE_UP); } }
  if(t>F.ts){ F.ts=t+rand(.35,1.4); F.sx=rand(-.035,.035); F.sy=rand(-.02,.02); } gx+=F.sx; gy+=F.sy;
  const far=Math.hypot(gx-F.gx||0,gy-F.gy||0); if(far>.07||!(F.gx!==undefined)){ if(far>.42&&F.bl<0&&Math.random()<.5) F.bl=0; F.gx=gx; F.gy=gy; } else { F.gx+=(gx-F.gx)*ex(12); F.gy+=(gy-F.gy)*ex(12); } W[7]+=(F.gx-W[7])*ex(34); W[8]+=(F.gy-W[8])*ex(34);
  // lids: a blink every few seconds, never while he aims; they follow the eyes down. At rest they cover the upper edge of the iris: white all round it is a stare
  F.tb-=dt; if(F.tb<0){ F.tb=rand(1.4,5.2)*(1-.35*F.br); if(st!=='shoot'&&F.bl<0) F.bl=0; } let l=0; if(F.bl>=0){ F.bl+=dt; l=F.bl<.07?F.bl/.07:F.bl<.10?1:1-(F.bl-.10)/.11; if(F.bl>.21){ F.bl=-1; l=0; } }
  W[0]=R.C.M.star?l:Math.max(l,to[0]+(p.coach?.17:p.ref?.08:.11+.09*F.cool)+.10*F.br+clamp(-W[8]*FACE_OWN.lid,0,.30)-clamp(W[8]*.5,0,.06));
  if(game.ball&&!p.ref&&t>F.tk){ F.tk=t+rand(3.5,11); if(Math.random()<.6&&F.br<.7) F.talk=t+rand(.5,1.5); }
  if(F.wh>0) F.wh-=dt; faceShow(R);
  if(R.C.M.sweat){ p.wet=clamp((p.wet??(p.ref?.16:.38))+dt*(p.ref?0:v>1.5?.0018*v:-.0010),p.ref?.16:.34,1); R.C.M.sweat.value=p.wet; }   // after two minutes of running he shines
}
function faceWhistle(){   // the referee closest to the ball blows: his cheeks fill
  const b=game.ball; let n=null, d=1e9; for(const r of game.refs||[]){ const e=b?Math.hypot(r.x-b.x,r.z-b.z):0; if(r.rig&&r.rig.face&&e<d){ d=e; n=r; } } if(n) n.rig.face.wh=.6;
}
