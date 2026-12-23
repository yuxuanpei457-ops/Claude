// Replays. While the game runs, the last seconds are kept the way they were drawn: every bone of everybody on the floor, the ball, the ring.
// After a dunk, a block or a big shot the game stands still for a moment and those seconds come back slower, seen from cameras down on the floor.
'use strict';
const RP={on:0,use:true,N:720,n:0,i:-1,S:0,who:[],t:null,root:null,bone:null,ball:null,rim:null,ev:[],E:null,takes:[],k:0,u:0,clock:0,last:-60,foc:{x:0,z:8},cap:0};
const RP_B=66*7+9+9, RP_P=8192, RP_Q=32767;   // numbers per person and picture: 66 places, 66 turns, three weights of the cloth, nine of the face
const RP_WIPE=.36;                          // s until the television wipe hides the picture

// ---------- keeping the last seconds ----------
function rpClear(){ RP.n=0; RP.i=-1; RP.ev.length=0; if(RP.on) rpLeave(); RP.last=-60; }
function rpRecord(){   // once per picture, 60 times a second at most
  const P=game.players, F=game.refs||[], S=P.length+F.length, T=game.time; if(!RP.use||game.mode!=='game'||!S) return;
  let same=RP.S===S; for(let s=0;same&&s<S;s++) if(RP.who[s]!==(s<P.length?P[s]:F[s-P.length])) same=false;
  if(!same||RP.n&&T<RP.t[RP.i]){ rpClear(); RP.who=P.concat(F); RP.S=S; RP.ok=RP.who.every(p=>p.rig&&p.rig.human);
    if(RP.ok&&RP.cap<S){ RP.cap=S; RP.t=new Float64Array(RP.N); RP.root=new Float32Array(RP.N*S*4); RP.bone=new Int16Array(RP.N*S*RP_B); RP.ball=new Float32Array(RP.N*7); RP.rim=new Float32Array(RP.N); } }
  if(!RP.ok||RP.n&&T-RP.t[RP.i]<1/75) return;
  const k=RP.i=(RP.i+1)%RP.N, f=game.flip, D=RP.bone; RP.n=Math.min(RP.n+1,RP.N); RP.t[k]=T; RP.rim[k]=game.rimShake||0;
  for(let s=0;s<S;s++){ const R=RP.who[s].rig, g=R.g, o=(k*S+s)*4, p=R.p66, q=R.q66; let a=(k*S+s)*RP_B;
    RP.root[o]=f?-g.position.x:g.position.x; RP.root[o+1]=g.position.y; RP.root[o+2]=f?28-g.position.z:g.position.z; RP.root[o+3]=g.rotation.y+(f?Math.PI:0);
    for(let i=0;i<66;i++){ const v=p[i]; D[a++]=v.x*RP_P; D[a++]=v.y*RP_P; D[a++]=v.z*RP_P; } for(let i=0;i<66;i++){ const v=q[i]; D[a++]=v.x*RP_Q; D[a++]=v.y*RP_Q; D[a++]=v.z*RP_Q; D[a++]=v.w*RP_Q; }
    const w=R.meshes.kit&&R.meshes.kit.material.userData.sway; for(let i=0;i<3;i++){ const v=w?w[i]:null; D[a++]=v?v.x*RP_P:0; D[a++]=v?v.y*RP_P:0; D[a++]=v?v.z*RP_P:0; } const e=R.face; for(let i=0;i<9;i++) D[a++]=e?e.w[i]*RP_P:0; }
  const b=ballMesh.position, q=_rpr.copy(ballMesh.quaternion), o=k*7; if(f) q.premultiply(_rph); RP.ball[o]=f?-b.x:b.x; RP.ball[o+1]=b.y; RP.ball[o+2]=f?28-b.z:b.z; RP.ball[o+3]=q.x; RP.ball[o+4]=q.y; RP.ball[o+5]=q.z; RP.ball[o+6]=q.w;
}
const _rpr=new THREE.Quaternion(), _rph=new THREE.Quaternion(0,1,0,0), _rpv=new THREE.Vector3(), _rpf={a:0,b:0,w:0};
const rpK=j=>(RP.i-(RP.n-1-j)+RP.N*2)%RP.N;   // the j-th kept picture, the oldest first
function rpFind(t){   // between which two pictures a moment lies
  let a=0, b=RP.n-1; while(b-a>1){ const m=(a+b)>>1; if(RP.t[rpK(m)]<=t) a=m; else b=m; } const ka=rpK(a), kb=rpK(b), d=RP.t[kb]-RP.t[ka]; _rpf.a=ka; _rpf.b=kb; _rpf.w=d>1e-6?clamp((t-RP.t[ka])/d,0,1):0; return _rpf;
}
function rpAt(s,bone,t,out){   // where a bone of person s was, in the arena
  const f=rpFind(t), k=f.w>.5?f.b:f.a, o=(k*RP.S+s)*4, a=(k*RP.S+s)*RP_B+bone*3, R=RP.root, D=RP.bone, y=R[o+3], c=Math.cos(y), n=Math.sin(y), x=D[a]/RP_P, z=D[a+2]/RP_P; return out.set(R[o]+c*x+n*z,R[o+1]+D[a+1]/RP_P,R[o+2]-n*x+c*z);
}
function rpBall(t,out){ const f=rpFind(t), B=RP.ball, a=f.a*7, b=f.b*7; return out.set(lerp(B[a],B[b],f.w),lerp(B[a+1],B[b+1],f.w),lerp(B[a+2],B[b+2],f.w)); }

// ---------- what is worth seeing again ----------
// weight 1: an ordinary basket ... 5: the shot that decides the game. Notes about the same moment become one.
function rpNote(kind,who,w,o){
  if(game.mode!=='game'||!RP.use) return; const T=game.time, L=RP.ev[RP.ev.length-1], E=Object.assign({kind,who,w,t:T,rel:T,with:null,flip:game.flip,text:null},o);
  if(L&&L.who===who&&T-L.t<1.4){ if(E.w>=L.w) Object.assign(L,E,{w:Math.max(E.w,L.w)+.3,t:E.kind==='three'||L.kind==='three'||E.kind==='block'?E.t:Math.min(L.t,E.t),with:E.with||L.with}); else { L.w+=.3; L.with=L.with||E.with; } return; }
  RP.ev.push(E); if(RP.ev.length>8) RP.ev.shift();
}
function rpPick(){   // the best of the last seconds, if it is good enough for the time that has passed since the last replay
  const T=game.time, gap=T-RP.last, need=game.over?1:gap<14?4.6:gap<28?3:gap<50?2.2:gap<80?1.5:1.1; if(!RP.n||!RP.ok) return null; const t0=RP.t[rpK(0)]; let B=null;
  for(const E of RP.ev) if(T-E.t<9&&E.rel-1.2>t0&&T-E.t>.45&&E.w>=need&&(!B||E.w>=B.w)&&RP.who.includes(E.who)) B=E; return B;
}
function rpCall(){   // asked by the rules just before the next ball in play: true = wait, a replay comes first
  if(RP.on) return true; if(!RP.use||game.auto&&!RP.test) return false; const E=rpPick(); if(!E) return false;
  RP.E=E; RP.on=1; RP.clock=0; RP.skip=false; tvWipe(); if(window.sWhoosh) sWhoosh(); return true;
}
function rpSkip(){ if(RP.on===2&&RP.clock>.7&&!RP.skip){ RP.skip=true; rpOut(); } }
function rpOut(){ if(RP.on!==2) return; RP.on=3; RP.clock=0; tvWipe(); if(window.sWhoosh) sWhoosh(); }
function rpLeave(){   // back to the game, hidden by the wipe
  if(RP.on>=2){ setFlip(game.flip); GFX.soft=RP.soft; for(const p of RP.who) if(p.rig) p.rig.g.visible=p.onCourt!==false; } RP.on=0; RP.E=null; RP.ev.length=0; RP.last=game.time; document.body.classList.remove('replay'); if(game.dead>0) game.dead=1e-4;
}

// ---------- the director ----------
// Every take has a pace (moment relative to the key moment -> speed) and looks for its own camera: many places around the scorer are tried, and the one
// that sees him, the ball and his face best, with nobody in the way, wins.
const RP_PACE={
  dunk:[[[-1.55,1],[-.95,1],[-.60,.36],[.10,.27],[.32,.55],[.62,.8]],[[-.55,.45],[-.15,.25],[.14,.25],[.50,.55]]],
  layup:[[[-1.35,1],[-.95,.9],[-.60,.40],[.12,.33],[.40,.6],[.70,.85]]],
  block:[[[-1.05,1],[-.62,.8],[-.36,.30],[.16,.26],[.42,.55],[.75,.8]],[[-.45,.42],[-.12,.24],[.12,.24],[.42,.5]]],
  ankle:[[[-.80,.9],[-.35,.45],[.35,.36],[.95,.5],[1.25,.8]]],
  shot:[[[-.95,1],[-.55,.55],[.16,.36],[.45,.6],[.80,.9]]],
  rim:[[[-.62,.75],[-.25,.42],[.22,.34],[.60,.6]]]};
function rpTimes(t,pace){   // picture by picture (60 a second) the moment that is shown
  const T=[], sp=x=>{ let i=0; while(i<pace.length-2&&x>pace[i+1][0]) i++; const [a,u]=pace[i], [b,v]=pace[i+1]; return lerp(u,v,smooth(clamp((x-a)/(b-a),0,1))); }; let x=pace[0][0]; const e=pace[pace.length-1][0]; while(x<e&&T.length<420){ T.push(t+x); x+=sp(x)/60; } return T;
}
const RP_POLE=[[0,0,-2.45,.62,2.5],[0,2.35,-1.75,.32,.55],[0,2.6,-.9,.3,.6],[0,2.85,0,.3,.7],[0,2.95,.75,.3,.75],[0,3.98,.88,.42,.62],[0,0,-1.86,.60,2.0]];   // basket stand: x, lower edge, z, radius, height
function rpClearView(C,P,t,self,flip){   // 1: nothing between the camera and P, 0: somebody stands in the way
  let v=1; const dx=P.x-C.x, dy=P.y-C.y, dz=P.z-C.z, l2=dx*dx+dz*dz||1e-6; const test=(x,y0,z,r,h)=>{ const u=clamp(((x-C.x)*dx+(z-C.z)*dz)/l2,0,1); if(u<.03||u>.985) return; const d=Math.hypot(C.x+dx*u-x,C.z+dz*u-z), y=C.y+dy*u; if(d<r+.16&&y>y0-.08&&y<y0+h+.08) v=Math.min(v,d<r?0:(d-r)/.16); };
  for(let s=0;s<RP.S;s++) if(s!==self){ rpAt(s,1,t,_rpv); const y=_rpv.y-.92*RP.who[s].h/2; test(_rpv.x,Math.max(0,y),_rpv.z,.27,RP.who[s].h+.02); }
  for(const [x,y,z,r,h] of RP_POLE) test(flip?-x:x,y,flip?28-z:z,r,h); return v;
}
function rpCamera(E,T,key,o){   // o: rim (keep the ring in view), avoid (direction of the camera before), low, far
  const s=RP.who.indexOf(E.who), q=E.with?RP.who.indexOf(E.with):-1, f=E.flip, V=()=>new THREE.Vector3(), S=rpAt(s,1,key,V()), ring=V().set(f?-RIM.x:RIM.x,RIM.y,f?28-RIM.z:RIM.z), C=V(), H=V(), B=V(), X=V(), n=T.length, at=[.1,.3,.45,.55,.65,.75,.9].map(x=>T[Math.min(n-1,Math.floor(x*n))]);
  const h0=rpAt(s,9,key,V()), h1=(()=>{ const F=rpFind(key), a=(F.a*RP.S+s)*RP_B+198+9*4, D=RP.bone, y=RP.root[(F.a*RP.S+s)*4+3]; const v=V().set(0,0,1).applyQuaternion(_rpr.set(D[a]/RP_Q,D[a+1]/RP_Q,D[a+2]/RP_Q,D[a+3]/RP_Q).normalize()); return v.applyAxisAngle(new THREE.Vector3(0,1,0),y); })();   // where he looks
  const a0=rpAt(s,1,T[0],V()), run=Math.atan2(S.x-a0.x,S.z-a0.z), moved=Math.hypot(S.x-a0.x,S.z-a0.z); let best=null, bs=-1e9; const all=[];
  for(let a=0;a<360;a+=15) for(const d of o.far||[3.7,4.8,6.1]) for(const y of o.y||[.55,1.2,2.05]){
    const w=a*Math.PI/180; C.set(S.x+Math.sin(w)*d,y,S.z+Math.cos(w)*d); const cz=C.z>14?28-C.z:C.z;
    if(C.x<-8.1||C.x>9.1||cz<-2.2||cz<-.9&&Math.abs(C.x)<2.15||cz<-.55&&Math.abs(C.x)>3.7) continue;   // boards, basket stand, photographers
    let v=0, W=0, near=0; for(const t of at){ const k=Math.exp(-Math.pow((t-key)/.5,2))+.25; rpAt(s,9,t,H); rpAt(s,3,t,X); rpBall(t,B); v+=k*(.38*rpClearView(C,H,t,s,f)+.30*rpClearView(C,X,t,s,f)+.32*rpClearView(C,B,t,s,f)); W+=k; for(let i=0;i<RP.S;i++) if(i!==s&&i!==q){ rpAt(i,1,t,X); const e=Math.hypot(X.x-C.x,X.z-C.z); const cone=Math.abs(angDiff(Math.atan2(X.x-C.x,X.z-C.z),Math.atan2(S.x-C.x,S.z-C.z)))<.62; near=Math.max(near,e<1.3?1.6-e:0,cone&&e<3.2?.25+.45*(3.2-e):0); } }
    let g=2.6*v/W-1.1*near, dm=99, y0=null, y1=0, y2=0; for(let i=0;i<=8;i++){ rpAt(s,1,T[Math.round(i/8*(n-1))],X); dm=Math.min(dm,Math.hypot(X.x-C.x,X.z-C.z)); const z=Math.atan2(X.x-C.x,X.z-C.z), e=y0===null?0:angDiff(y0,z); y0=y0??z; y1=Math.min(y1,e); y2=Math.max(y2,e); } g-=2.5*Math.max(0,2.5-dm)+.9*Math.max(0,y2-y1-.9); _rpv.copy(C).sub(h0).normalize(); g+=.42*Math.max(-.4,_rpv.dot(h1)); if(moved>.6) g+=(o.side??.22)*Math.abs(Math.sin(w-run)); if(y<.8) g+=o.low??.10; if(o.rim) g+=.25*rpClearView(C,ring,key,s,f); if(q>=0){ rpAt(q,3,key,X); g+=.4*rpClearView(C,X,key,q,f); const e=Math.abs(angDiff(Math.atan2(C.x-S.x,C.z-S.z),Math.atan2(X.x-S.x,X.z-S.z))); g+=.35*Math.sin(Math.min(e,Math.PI)); }
    if(o.avoid!==undefined) g-=.9*Math.max(0,Math.cos(angDiff(w,o.avoid))-.35); if(RP.dir!==undefined) g-=.12*Math.max(0,Math.cos(angDiff(w-(f?Math.PI:0),RP.dir))); g-=.04*Math.abs(d-(o.d0||4.8)); g+=rand(0,.08); if(g>bs){ bs=g; best={p:C.clone(),w,d,score:g}; } }   // seen well, nobody in front, he does not run past the lens, his face, from the side of the run
  return best;
}
function rpTake(E,kind,key,pace,o={}){
  const T=rpTimes(key,pace), n=T.length, s=RP.who.indexOf(E.who), q=E.with?RP.who.indexOf(E.with):-1, f=E.flip, V=()=>new THREE.Vector3(), ring=V().set(f?-RIM.x:RIM.x,RIM.y,f?28-RIM.z:RIM.z), S=rpAt(s,1,key,V());
  let c=o.at?{p:V().set(f?-o.at[0]:o.at[0],o.at[1],f?28-o.at[2]:o.at[2]),w:0,d:3}:rpCamera(E,T,key,o); if(!c) return null;
  const M=Math.max(2,Math.ceil(n/3)), yaw=[], pit=[], fov=[], pos=[], P=V(), side=V().set(Math.cos(c.w),0,-Math.sin(c.w)), asp=Math.max(1,W/H), dolly=o.at?0:o.dolly??.55;
  // what has to be in the picture: from the shoes to the ball on the way in, then only what matters
  for(let i=0;i<M;i++){ const u=i/(M-1), t=T[Math.min(n-1,Math.round(u*(n-1)))], x=t-key, C=c.p.clone().addScaledVector(side,(u-.5)*dolly); pos.push(C);
    const close=o.close?1:smooth((x+.75)/.6)*(1-.65*smooth((x-.28)/.4)), L=[[rpAt(s,9,t,V()),.17],[rpAt(s,3,t,V()),.24]], B=rpBall(t,V());
    if(kind!=='rim') for(const b of [58,64]){ const v=rpAt(s,b,t,V()); v.y=lerp(v.y,rpAt(s,1,t,P).y-.25,close); L.push([v,.10]); } else L.length=0;
    if(kind==='rim'?B.distanceTo(ring)<1.25&&B.y>2.35:kind!=='shot'||x<.12) L.push([B,.15]); if(o.rim&&x>-.62&&Math.hypot(ring.x-S.x,ring.z-S.z)<2.6) L.push([ring,.26*close]);
    if(kind==='rim'){ L.push([ring.clone().setY(2.78),.42]); } if(q>=0&&o.both!==false){ L.push([rpAt(q,9,t,V()),.15],[rpAt(q,3,t,V()),.22]); if(kind==='ankle') L.push([rpAt(q,58,t,V()),.1]); }
    P.set(0,0,0); for(const [v] of L) P.add(v); P.multiplyScalar(1/L.length); let y0=0,p0=0,need=30;
    y0=Math.atan2(P.x-C.x,P.z-C.z); p0=Math.atan2(P.y-C.y,Math.hypot(P.x-C.x,P.z-C.z));
    for(let r=0;r<4;r++){ let xa=9,xb=-9,ya=9,yb=-9; const cy=Math.cos(y0),sy=Math.sin(y0),cp=Math.cos(p0),sp=Math.sin(p0); for(const [v,rad] of L){ const dx=v.x-C.x,dy=v.y-C.y,dz=v.z-C.z, h=dx*sy+dz*cy, F=Math.max(.35,h*cp+dy*sp), X=-(dx*cy-dz*sy), Y=dy*cp-h*sp, R=rad/F; xa=Math.min(xa,X/F-R); xb=Math.max(xb,X/F+R); ya=Math.min(ya,Y/F-R); yb=Math.max(yb,Y/F+R); }
      y0-=Math.atan((xa+xb)/2)/Math.max(.3,cp); p0+=Math.atan((ya+yb)/2); need=2*Math.atan(Math.max((yb-ya)/2,(xb-xa)/2/asp)*(o.room||1.20))*180/Math.PI; }
    yaw.push(i?yaw[i-1]+angDiff(yaw[i-1],y0):y0); pit.push(p0); fov.push(clamp(need,o.fmin||16,52)); }
  const soft=(A,sg)=>A.map((_,i)=>{ let v=0,w=0; for(let j=Math.max(0,i-3*sg|0);j<=Math.min(A.length-1,i+3*sg);j++){ const k=Math.exp(-(i-j)*(i-j)/(2*sg*sg)); v+=A[j]*k; w+=k; } return v/w; });   // the whole shot is known, so the camera can lead instead of lagging behind
  const hide=RP.who.map((p,i)=>{ if(!p.ref) return false; for(let k=0;k<=12;k++){ const u=k/12, C=pos[Math.round(u*(M-1))]; rpAt(i,1,T[Math.round(u*(n-1))],P); const dx=P.x-C.x, dz=P.z-C.z, d=Math.hypot(dx,dz); if(d<.9||d<3.1&&Math.abs(angDiff(yaw[Math.round(u*(M-1))],Math.atan2(dx,dz)))<.95) return true; } return false; });   // a referee right in front of the lens is left out of the shot
  return {T,key,kind,pos,hide,yaw:soft(yaw,4),pit:soft(pit,4),fov:soft(fov,6),dir:c.w-(f?Math.PI:0),flip:f,sound:false,score:c.score||0,w:c.w};
}
function rpFace(E){   // and then the man himself: how he takes it, close by and slow, with a camera that walks along with him and a little way round him
  const s=RP.who.indexOf(E.who), p=E.who, f=E.flip, cap=RP.t[RP.i]-.05, from=Math.max(E.t,E.rel)+.25, room=cap-from, V=()=>new THREE.Vector3(); if(s<0||room<.95) return null;
  const photo=!!(p.rig.C.M.star), X=V(), H=V(), C=V(), way=[], N=Math.ceil(room/.05)+1, yaw=t=>{ const F=rpFind(t), a=(F.a*RP.S+s)*RP_B+198+9*4, D=RP.bone; _rpv.set(0,0,1).applyQuaternion(_rpr.set(D[a]/RP_Q,D[a+1]/RP_Q,D[a+2]/RP_Q,D[a+3]/RP_Q).normalize()); return Math.atan2(_rpv.x,_rpv.z)+RP.root[(F.a*RP.S+s)*4+3]; }, face=t=>(rpFind(t).a*RP.S+s)*RP_B+198+264+9, mood=t=>{ const a=face(t), D=RP.bone; return (D[a+1]+D[a+2]+.6*D[a+3])/RP_P; }, lids=t=>RP.bone[face(t)]/RP_P;
  { const q=[]; for(let i=0;i<N;i++){ rpAt(s,9,Math.min(cap,from+i*.05),X); q.push(X.clone()); } for(let i=0;i<N;i++){ const v=V(); let w=0; for(let j=Math.max(0,i-9);j<=Math.min(N-1,i+9);j++){ const k=Math.exp(-(i-j)*(i-j)/32); v.addScaledVector(q[j],k); w+=k; } way.push(v.multiplyScalar(1/w)); } }   // where his head goes, evened out: that is the way of the camera
  const at=(t,o)=>{ const u=clamp((t-from)/.05,0,N-1), i=Math.min(N-2,Math.floor(u)); return o.lerpVectors(way[i],way[i+1],u-i); }, L=[];
  for(const len of [Math.min(E.w>=4||!/dunk|oop|layup|block|ankle/.test(E.kind)?1.35:1.75,room),1.35,1]) if(len<=room) for(let t0=from;t0+len<=cap+1e-6;t0+=.15){   // when: his face shows something, his eyes are open as the picture begins, and he does not turn faster than the camera can follow. Shorter after two other takes
    const Y=[]; let mo=0, off=0; for(let i=0;i<5;i++){ const t=t0+len*i/4, y=yaw(t); Y.push(i?Y[i-1]+angDiff(Y[i-1],y):y); mo+=mood(t)/5; rpAt(s,9,t,H); off=Math.max(off,H.distanceTo(at(t,C))); } const shut=Math.max(0,lids(t0)-.25,lids(t0+.07)-.25,lids(t0+.14)-.25,.4*lids(t0+len)-.1), mid=(Y[0]+Y[1]+Y[2]+Y[3]+Y[4])/5, turn=clamp(((Y[4]-Y[0])*.5+(Y[3]-Y[1])*.25)/.625*.85,-.8*len,.8*len);
    for(const a of [-52,-36,-20,20,36,52]){ const w=mid+a*Math.PI/180; let full=1; for(let i=0;i<=12;i++) full=Math.min(full,Math.cos(yaw(t0+len*i/12)-w-turn*(i/12-.5))); if(full<.30) continue;   // never his back
      const g=.5*Math.min(1.2,mo)-1.4*shut-3*Math.max(0,off-.07)+1.1*Math.min(0,full-.45)-.10*Math.abs(Math.abs(a)-34)/30+.12*len; for(const d of photo?[3.4,4.2]:[2.4,3.1]) for(const h of [-.30,-.08]) L.push({g:g+rand(0,.06),t0,len,w,turn,d,h}); } }
  L.sort((a,b)=>b.g-a.g); let best=null, bs=2.2; const put=(c,u,o,k)=>{ const w=c.w+c.turn*(u-.5), d=c.d*(k||1); at(c.t0+c.len*u,o); o.x+=Math.sin(w)*d; o.y+=c.h; o.z+=Math.cos(w)*d; return o; };
  for(const c of L){ if(c.g+2.5<=bs) break; let v=0, low=1, near=0, front=0, bad=false;   // from where: nobody in between, nobody right in front of the lens, and no broad back that fills half the picture
    for(let i=0;i<5;i++){ const t=c.t0+c.len*i/4; put(c,i/4,C); const cz=C.z>14?28-C.z:C.z; if(C.x<-8.1||C.x>9.1||cz<-2.2||cz<-.9&&Math.abs(C.x)<2.15||cz<-.55&&Math.abs(C.x)>3.7){ bad=true; break; } rpAt(s,9,t,H); rpAt(s,3,t,X); const see=.6*rpClearView(C,H,t,s,f)+.4*rpClearView(C,X,t,s,f); v+=see/5; low=Math.min(low,see); for(let k=0;k<RP.S;k++) if(k!==s){ rpAt(k,1,t,X); near=Math.max(near,1.2-Math.hypot(X.x-C.x,X.z-C.z)); const dx=H.x-C.x, dz=H.z-C.z, d=Math.hypot(dx,dz), al=((X.x-C.x)*dx+(X.z-C.z)*dz)/d; if(al>.2&&al<d-.2) front+=Math.max(0,1-Math.abs((X.x-C.x)*dz-(X.z-C.z)*dx)/d/al/.55)/5; } }
    const g=c.g+v+1.5*low-1.4*near-1.3*front; if(!bad&&g>bs){ bs=g; best=c; } }
  if(!best) return null; const T=[]; for(let x=best.t0;x<best.t0+best.len&&T.length<240;x+=.58/60) T.push(x); const n=T.length, M=Math.max(2,Math.ceil(n/3)), pos=[], ya=[], pi=[], fo=[], tall=photo?.62:.37;
  for(let i=0;i<M;i++){ const u=i/(M-1), c=put(best,u,V(),1.06-.12*u); at(best.t0+best.len*u,X); pos.push(c); const dx=X.x-c.x, dz=X.z-c.z, d=Math.hypot(dx,dz), y=X.y-tall*.30-c.y; ya.push(i?ya[i-1]+angDiff(ya[i-1],Math.atan2(dx,dz)):Math.atan2(dx,dz)); pi.push(Math.atan2(y,d)); fo.push(clamp(2*Math.atan(tall/Math.hypot(d,y))*180/Math.PI,11,40)); }
  const hide=RP.who.map((q,i)=>{ if(i===s) return false; for(let k=0;k<=8;k++){ const c=pos[Math.round(k/8*(M-1))]; rpAt(i,1,T[Math.round(k/8*(n-1))],X); if(Math.hypot(X.x-c.x,X.z-c.z)<.75) return true; } return false; });
  return {T,key:cap+9,kind:'face',pos,hide,yaw:ya,pit:pi,fov:fo,dir:best.w-(f?Math.PI:0),flip:f,sound:true,score:bs,w:best.w};
}
function rpPlan(E){
  const A=[], add=t=>{ if(t) A.push(t); return t; }, face=E.w>=1.8?rpFace(E):null, big=E.w>=(face?4:2.9), k=E.kind==='oop'?'dunk':E.kind, cap=RP.t[RP.i]-.02;
  if(k==='dunk'){ const a=add(rpTake(E,'dunk',E.t,RP_PACE.dunk[0],{rim:true,both:false,side:.4})); if(big) add(rpTake(E,'dunk',E.t,RP_PACE.dunk[1],{rim:true,both:false,close:true,avoid:a?a.w:undefined,far:[3,3.8,4.7],d0:3.8,room:1.22,y:[.5,1.5,2.7],low:.02})); }
  else if(k==='layup'){ add(rpTake(E,'layup',E.rel,RP_PACE.layup[0],{rim:true,both:false,side:.4})); }
  else if(k==='block'){ const a=add(rpTake(E,'block',E.t,RP_PACE.block[0],{room:1.22})); if(big) add(rpTake(E,'block',E.t,RP_PACE.block[1],{close:true,avoid:a?a.w:undefined,far:[2.9,3.7,4.5],d0:3.6,room:1.24})); }
  else if(k==='ankle') add(rpTake(E,'ankle',E.t,RP_PACE.ankle[0],{room:1.20,far:[3.6,4.6,5.6]}));
  else { add(rpTake(E,'shot',E.rel,RP_PACE.shot[0],{both:false,far:[3.2,4,5.2],d0:4})); const x=rpBall(E.rel,_rpv).x*(E.flip?-1:1); add(rpTake(E,'rim',E.t,RP_PACE.rim[0],{at:[x>0?-1.95:1.95,2.7,3.75],both:false,room:1.3,fmin:30})); }
  if(A.length) add(face); for(const t of A) while(t.T.length>2&&t.T[t.T.length-1]>cap) t.T.pop(); return A.filter(t=>t.T.length>20);
}

// ---------- showing it ----------
function rpPose(t,flip,dt){   // everybody, the ball, the ring and the net as they were at that moment
  const F=rpFind(t), ka=F.a, kb=F.b, w=F.w, S=RP.S, D=RP.bone, G=RP.root;
  for(let s=0;s<S;s++){ const p=RP.who[s], R=p.rig, a=(ka*S+s)*4, b=(kb*S+s)*4, P=R.p66, Q=R.q66; let i0=(ka*S+s)*RP_B, i1=(kb*S+s)*RP_B;
    R.g.position.set(lerp(G[a],G[b],w),lerp(G[a+1],G[b+1],w),lerp(G[a+2],G[b+2],w)); R.g.rotation.y=G[a+3]+angDiff(G[a+3],G[b+3])*w;
    for(let i=0;i<66;i++,i0+=3,i1+=3) P[i].set((D[i0]+(D[i1]-D[i0])*w)/RP_P,(D[i0+1]+(D[i1+1]-D[i0+1])*w)/RP_P,(D[i0+2]+(D[i1+2]-D[i0+2])*w)/RP_P);
    for(let i=0;i<66;i++,i0+=4,i1+=4){ const c=D[i0]*D[i1]+D[i0+1]*D[i1+1]+D[i0+2]*D[i1+2]+D[i0+3]*D[i1+3]<0?-w:w, e=1-w, x=D[i0]*e+D[i1]*c, y=D[i0+1]*e+D[i1+1]*c, z=D[i0+2]*e+D[i1+2]*c, u=D[i0+3]*e+D[i1+3]*c, l=1/(Math.sqrt(x*x+y*y+z*z+u*u)||1); Q[i].set(x*l,y*l,z*l,u*l); }
    const v=R.meshes.kit&&R.meshes.kit.material.userData.sway; if(v) for(let i=0;i<3;i++,i0+=3,i1+=3) v[i].set((D[i0]+(D[i1]-D[i0])*w)/RP_P,(D[i0+1]+(D[i1+1]-D[i0+1])*w)/RP_P,(D[i0+2]+(D[i1+2]-D[i0+2])*w)/RP_P); else { i0+=9; i1+=9; }
    const e=R.face; if(e){ for(let i=0;i<9;i++) e.w[i]=(D[i0+i]+(D[i1+i]-D[i0+i])*w)/RP_P; faceShow(R); }
    humMatrices(R,p.h); R.head.position.copy(P[9]); R.head.quaternion.copy(Q[9]); }
  const B=RP.ball, a=ka*7, b=kb*7, m=ballMesh; m.position.set(lerp(B[a],B[b],w),lerp(B[a+1],B[b+1],w),lerp(B[a+2],B[b+2],w)); { const c=B[a+3]*B[b+3]+B[a+4]*B[b+4]+B[a+5]*B[b+5]+B[a+6]*B[b+6]<0?-w:w, e=1-w; m.quaternion.set(B[a+3]*e+B[b+3]*c,B[a+4]*e+B[b+4]*c,B[a+5]*e+B[b+5]*c,B[a+6]*e+B[b+6]*c).normalize(); }
  const d=Math.max(1e-3,RP.t[kb]-RP.t[ka]), sh=lerp(RP.rim[ka],RP.rim[kb],w), px=renderer.domElement.height||720;
  for(const H of HOOPM){ const on=H===HOOPM[flip?1:0], y=on?sh*.02*Math.sin(t*55):0, k=flip?-1:1; H.rimMesh.position.y=RIM.y+y; H.boardGroup.position.y=on?sh*.008*Math.sin(t*60):0; const q=_rpq; if(on){ q.x=m.position.x*k; q.y=m.position.y; q.z=flip?28-m.position.z:m.position.z; _nv.x=(B[b]-B[a])/d*k; _nv.y=(B[b+1]-B[a+1])/d; _nv.z=(B[b+2]-B[a+2])/d*k; } else { q.x=0; q.y=-5; q.z=0; } netStep(H.net,q,_nv,dt,y,camera3,px); }
}
const _rpq={x:0,y:0,z:0};
function rpTick(dt){   // called for every picture while a replay runs; true = it has drawn the scene itself
  RP.clock+=dt;
  if(RP.on===1){ if(RP.clock<RP_WIPE) return false; RP.takes=rpPlan(RP.E); if(!RP.takes.length){ rpLeave(); return false; }
    RP.on=2; RP.clock=0; RP.k=0; RP.u=0; RP.soft=GFX.soft; RP.pt=0; document.body.classList.add('replay'); simRoot.rotation.y=0; simRoot.position.z=0; if(RP.takes.length) RP.dir=RP.takes[0].dir; }
  if(RP.on===3&&RP.clock>=RP_WIPE){ rpLeave(); return false; }
  let K=RP.takes[RP.k]; RP.u+=dt*60; if(RP.u>=K.T.length-1){ if(RP.k<RP.takes.length-1){ K=RP.takes[++RP.k]; RP.u=0; RP.pt=0; } else { RP.u=K.T.length-1.001; if(RP.on===2) rpOut(); } }
  const i=Math.floor(RP.u), t=lerp(K.T[i],K.T[Math.min(K.T.length-1,i+1)],RP.u-i), adv=RP.pt?clamp(t-RP.pt,0,.05):0; RP.pt=t;
  if(!K.sound&&t>=K.key){ K.sound=true; const e=RP.E.kind; if(K.kind==='dunk') sSlam(ballMesh.position); else if(K.kind==='block') sBlock(ballMesh.position); else if(K.kind==='rim') sSwish(ballMesh.position); }
  // the camera moves on its rail, breathes a little, and feels the slam
  const M=K.pos.length, v=clamp(RP.u/(K.T.length-1),0,1)*(M-1), a=Math.min(M-2,Math.floor(v)), w=v-a, C=camera3, T=(RP.wob=(RP.wob||0)+dt), hit=K.kind==='dunk'&&t>K.key?Math.exp(-(t-K.key)*9)*.006*Math.sin((t-K.key)*70):0;
  C.position.lerpVectors(K.pos[a],K.pos[a+1],w); const y=lerp(K.yaw[a],K.yaw[a+1],w)+.0028*Math.sin(T*1.7)+.0016*Math.sin(T*3.9+1), p=lerp(K.pit[a],K.pit[a+1],w)+.0022*Math.sin(T*2.1+.6)+hit; C.up.set(0,1,0);
  C.lookAt(C.position.x+Math.sin(y)*Math.cos(p),C.position.y+Math.sin(p),C.position.z+Math.cos(y)*Math.cos(p)); C.fov=lerp(K.fov[a],K.fov[a+1],w); C.aspect=W/H; C.updateProjectionMatrix(); C.updateMatrixWorld(); GFX.soft=K.kind==='face'?7.6:lerp(4.2,2.4,clamp((C.fov-18)/30,0,1));
  for(let s=0;s<RP.S;s++) RP.who[s].rig.g.visible=!K.hide[s];
  rpPose(t,K.flip,adv); rings.forEach(r=>r.visible=false); for(const m of [zoneFan,zoneEdge,zoneBack,laneMark]) if(m) m.visible=false;
  for(const l of ledTex) l.offset.x=(l.offset.x+dt*.03)%1; crowdUpdate(dt*.7,C,ballMesh.position,Math.max(1.6,game.cheer||0),renderer.domElement.height); updateExtras(); audioTick(dt);
  const s=RP.who.indexOf(RP.E.who); rpAt(s,1,t,_rpv); RP.foc.x=_rpv.x; RP.foc.z=_rpv.z; return true;
}
const RP_NAME={dunk:'扣篮',oop:'空中接力',block:'封盖',ankle:'晃倒对手',three:'三分命中',layup:'上篮得分',shot:'中投命中',buzzer:'压哨命中',win:'制胜一球',andone:'打进加罚'};
function rpHUD(){   // two dark bars, what is shown and who it is
  const E=RP.E; if(!E||RP.on<2) return; const g=ctx, p=E.who, T=TEAMS[p.team], in_=RP.on===2?smooth(clamp((RP.clock-.12)/.4,0,1)):1, bar=Math.round(H*.075), s=p.stats, x=SAFE.l+22, y=H-SAFE.b-bar-50;
  g.save(); g.textBaseline='middle'; g.fillStyle='#000'; g.fillRect(0,0,W,bar); g.fillRect(0,H-bar,W,bar);
  g.globalAlpha=in_; g.translate((1-in_)*-40,0); const title=E.text||RP_NAME[E.kind]||'精彩回放'; g.font=`800 21px ${FONT}`; const line=[s.pts+' 分',s.reb+' 篮板',s.ast+' 助攻'].concat(s.blk?[s.blk+' 盖帽']:[]).join('   '), w1=g.measureText(p.name+'  '+title).width; g.font=`600 12px ${FONT}`; const w=Math.max(w1,g.measureText('本场 '+line).width)+40;
  g.fillStyle='rgba(9,11,17,.80)'; g.beginPath(); g.moveTo(x,y); g.lineTo(x+w,y); g.lineTo(x+w-11,y+44); g.lineTo(x-11,y+44); g.closePath(); g.fill(); g.fillStyle=T.color; g.beginPath(); g.moveTo(x,y); g.lineTo(x+7,y); g.lineTo(x-4,y+44); g.lineTo(x-11,y+44); g.closePath(); g.fill();
  g.textAlign='left'; g.fillStyle='#fff'; g.font=`800 19px ${FONT}`; g.fillText(p.name+'  '+title,x+16,y+15); g.fillStyle='rgba(255,255,255,.75)'; g.font=`600 12px ${FONT}`; g.fillText('本场 '+line,x+12,y+33);
  const bx=SAFE.l+22, by=SAFE.t+bar+12; g.fillStyle='#e02a35'; g.beginPath(); g.moveTo(bx+5,by); g.lineTo(bx+59,by); g.lineTo(bx+54,by+23); g.lineTo(bx,by+23); g.closePath(); g.fill(); g.fillStyle='#fff'; g.font=`800 13px ${FONT}`; g.textAlign='center'; g.fillText('回放',bx+29.5,by+12);
  g.restore(); g.save(); g.globalAlpha=.55*in_; g.textAlign='right'; g.textBaseline='middle'; g.fillStyle='#fff'; g.font=`600 12px ${FONT}`; g.fillText('点一下跳过',W-SAFE.r-22,H-SAFE.b-bar-16); g.restore();
}
