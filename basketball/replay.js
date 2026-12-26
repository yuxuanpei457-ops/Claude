// Replays. While the game runs, the last seconds are kept the way they were drawn: every bone of everybody on the floor, the ball, the ring.
// After a dunk, a block or a big shot the game stands still for a moment and those seconds come back slower, seen from cameras down on the floor.
'use strict';
const RP={on:0,use:true,N:720,n:0,i:-1,S:0,who:[],t:null,root:null,bone:null,ball:null,rim:null,bend:null,ev:[],E:null,takes:[],k:0,u:0,clock:0,last:-60,foc:{x:0,z:8},cap:0};
const RP_B=66*7+15+9, RP_P=8192, RP_Q=32767;   // numbers per person and picture: 66 places, 66 turns, five weights of the cloth, nine of the face
const RP_WIPE=.36;                          // s until the television wipe hides the picture

// ---------- keeping the last seconds ----------
function rpClear(){ RP.n=0; RP.i=-1; RP.ev.length=0; if(RP.on) rpLeave(); RP.last=-60; }
function rpRecord(){   // once per picture, 60 times a second at most
  const P=game.players, F=game.refs||[], S=P.length+F.length, T=game.time; if(!RP.use||game.mode!=='game'||!S) return;
  let same=RP.S===S; for(let s=0;same&&s<S;s++) if(RP.who[s]!==(s<P.length?P[s]:F[s-P.length])) same=false;
  if(!same||RP.n&&T<RP.t[RP.i]){ rpClear(); RP.who=P.concat(F); RP.S=S; RP.ok=RP.who.every(p=>p.rig&&p.rig.human);
    if(RP.ok&&RP.cap<S){ RP.cap=S; RP.t=new Float64Array(RP.N); RP.root=new Float32Array(RP.N*S*4); RP.bone=new Int16Array(RP.N*S*RP_B); RP.ball=new Float32Array(RP.N*7); RP.rim=new Float32Array(RP.N); RP.bend=new Float32Array(RP.N); } }
  rpWatch(); if(!RP.ok||RP.n&&T-RP.t[RP.i]<1/75) return;
  const k=RP.i=(RP.i+1)%RP.N, f=game.flip, D=RP.bone; RP.n=Math.min(RP.n+1,RP.N); RP.t[k]=T; RP.rim[k]=game.rimShake||0; RP.bend[k]=game.ring.a;
  for(let s=0;s<S;s++){ const R=RP.who[s].rig, g=R.g, o=(k*S+s)*4, p=R.p66, q=R.q66; let a=(k*S+s)*RP_B;
    RP.root[o]=f?-g.position.x:g.position.x; RP.root[o+1]=g.position.y; RP.root[o+2]=f?28-g.position.z:g.position.z; RP.root[o+3]=g.rotation.y+(f?Math.PI:0);
    for(let i=0;i<66;i++){ const v=p[i]; D[a++]=v.x*RP_P; D[a++]=v.y*RP_P; D[a++]=v.z*RP_P; } for(let i=0;i<66;i++){ const v=q[i]; D[a++]=v.x*RP_Q; D[a++]=v.y*RP_Q; D[a++]=v.z*RP_Q; D[a++]=v.w*RP_Q; }
    const w=R.meshes.kit&&R.meshes.kit.material.userData.sway; for(let i=0;i<5;i++){ const v=w?w[i]:null; D[a++]=v?v.x*RP_P:0; D[a++]=v?v.y*RP_P:0; D[a++]=v?v.z*RP_P:0; } const e=R.face; for(let i=0;i<9;i++) D[a++]=e?e.w[i]*RP_P:0; }
  const b=ballMesh.position, q=_rpr.copy(ballMesh.quaternion), o=k*7; if(f) q.premultiply(_rph); RP.ball[o]=f?-b.x:b.x; RP.ball[o+1]=b.y; RP.ball[o+2]=f?28-b.z:b.z; RP.ball[o+3]=q.x; RP.ball[o+4]=q.y; RP.ball[o+5]=q.z; RP.ball[o+6]=q.w;
}
const _rpr=new THREE.Quaternion(), _rph=new THREE.Quaternion(0,1,0,0), _rpv=new THREE.Vector3(), _rpa=new THREE.Vector3(), _rpf={a:0,b:0,w:0};
const rpK=j=>(RP.i-(RP.n-1-j)+RP.N*2)%RP.N;   // the j-th kept picture, the oldest first
function rpFind(t){   // between which two pictures a moment lies
  let a=0, b=RP.n-1; while(b-a>1){ const m=(a+b)>>1; if(RP.t[rpK(m)]<=t) a=m; else b=m; } const ka=rpK(a), kb=rpK(b), d=RP.t[kb]-RP.t[ka]; _rpf.a=ka; _rpf.b=kb; _rpf.w=d>1e-6?clamp((t-RP.t[ka])/d,0,1):0; return _rpf;
}
const _rpc={i:[0,0,0,0],w:[0,1,0,0]};
function rpFour(t){   // the four kept pictures around a moment, and how much of each: a smooth curve through all of them. A straight line from one to the next has a corner at every one, and at a quarter of the speed the eye sees sixteen of them a second
  const F=rpFind(t), o=_rpc, N=RP.N, T=RP.t, i1=F.a, i2=F.b, u=F.w, i0=i1===rpK(0)?i1:(i1+N-1)%N, i3=i2===RP.i?i2:(i2+1)%N, b=T[i2]-T[i1]; let a=T[i1]-T[i0], c=T[i3]-T[i2]; if(!(a>0&&a<.07)) a=0; if(!(c>0&&c<.07)) c=0;
  o.i[0]=i0; o.i[1]=i1; o.i[2]=i2; o.i[3]=i3; if(!(b>1e-6&&b<.07)){ o.w[0]=o.w[3]=0; o.w[1]=1-u; o.w[2]=u; return o; }
  const u2=u*u, u3=u2*u, m=u3-2*u2+u, n=u3-u2, h=3*u2-2*u3, p=a?b*b/(a*(a+b)):0, q=a?a/(a+b):1, r=c?b*b/(c*(b+c)):0, s=c?c/(b+c):1; o.w[0]=-m*p; o.w[1]=1-h+m*(p-q)-n*s; o.w[2]=h+m*q+n*(s-r); o.w[3]=n*r; return o;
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
function rpWatch(){   // a man sits down because another one has run into him: that is worth seeing again, the harder it was the more
  for(const p of game.players){ const f=p.fall>0; if(f&&!p.rpF){ const o=p.clO, t=game.time-(p.clashT??-9), L=RP.ev[RP.ev.length-1]; if(L&&L.kind==='hit'&&L.who===p&&L.with===o&&t<1.2) L.text='撞倒在一起';
    else if(o&&t>=0&&t<1&&p.clV>1.5&&o.team!==p.team&&o.state!=='dunk'&&!(o.hang>0)) rpNote('hit',o,2+clamp((p.clV-2)*.4,-.2,1),{with:p,t:p.clashT+.02,rel:p.clashT+.02,text:'撞翻 '+p.name}); } p.rpF=f; }
}
function rpPick(){   // the best of the last seconds, if it is good enough for the time that has passed since the last replay
  const T=game.time, gap=T-RP.last, need=game.over?1:gap<14?4.6:gap<28?3:gap<50?2.2:gap<80?1.5:1.1; if(!RP.n||!RP.ok) return null; const t0=RP.t[rpK(0)]; let B=null;
  for(const E of RP.ev) if(T-E.t<9&&E.rel-1.2>t0&&T-E.t>.45&&E.w>=need&&(!B||E.w>=B.w)&&RP.who.includes(E.who)) B=E; return B;
}
// The play of the game: the greatest moment so far is put aside with the seconds round it. At half-time, and when the game is over, television shows it once more, from other cameras.
const TOP={E:null,g:0,min:2.4,home:1.4,a:1.9,b:3.4,old:14,n:0,cap:0,S:0,who:null,D:{},half:false,laid:null,K:[['t',()=>1],['root',S=>S*4],['bone',S=>S*RP_B],['ball',()=>7],['rim',()=>1],['bend',()=>1]]};   // g: what it is worth; min: a plain basket is not enough; home: so much more for the home side; a, b: how much is kept before and after it (s); old: not again so soon after it (s); half: shown at half-time; K: what a picture is made of
const rpMen=()=>game.players.concat(game.refs||[],game.bench?game.bench[0].concat(game.bench[1]):[]), rpWorth=E=>E.w+(E.who.team===0?TOP.home:0);
function rpTop(){   // the ball is about to be in play again: has anything been better than the best so far?
  const C=TOP, T=game.time, all=rpMen(); if(C.E&&(C.E.t>T||!C.who.every(p=>all.includes(p)))) C.E=null; if(!C.E) C.half=false; if(!RP.n||!RP.ok) return; let B=null, g=C.E?C.g:0;
  for(const E of RP.ev) if(E.w>=C.min&&rpWorth(E)>g&&T-E.t>.45&&E.rel-1.2>RP.t[rpK(0)]&&RP.who.includes(E.who)){ B=E; g=rpWorth(E); } if(!B) return;
  const S=RP.S, t0=Math.min(B.rel,B.t)-C.a; let j=0, e=RP.n; while(j<RP.n-1&&RP.t[rpK(j)]<t0) j++; while(e>j+1&&RP.t[rpK(e-1)]>B.t+C.b) e--; const n=e-j; if(n>C.cap||S!==C.S){ C.cap=Math.max(n,360); C.S=S; for(const [k,f] of C.K) C.D[k]=new RP[k].constructor(C.cap*f(S)); }
  for(const [k,f] of C.K){ const w=f(S), a=RP[k], o=C.D[k]; for(let i=0;i<n;i++){ const q=rpK(j+i)*w; o.set(a.subarray(q,q+w),i*w); } } C.n=n; C.who=RP.who; C.g=g; C.E=Object.assign({},B);
}
function rpBest(E){   // what is shown now: E, the best of the last seconds, or the best of all
  const C=TOP, B=C.E, half=game.qBreak&&game.quarter===3&&!C.half; if(!B||!game.over&&!half||game.time-B.t<C.old||E&&rpWorth(E)>=C.g) return E; C.half=true;
  return Object.assign({},B,{lay:true,text:(game.over?'本场最佳':'上半场最佳')+' · '+(B.text||RP_NAME[B.kind]||'精彩回放')});
}
function rpLay(){   // those seconds take the place of the last ones. Whoever was on the floor then is there again, also if he sits on the bench now
  const C=TOP, S=C.S; for(const [k,f] of C.K) RP[k].set(C.D[k].subarray(0,C.n*f(S))); RP.n=C.n; RP.i=C.n-1; RP.S=S; RP.who=C.who; C.laid=new Map(); for(const p of rpMen()) if(!p.ref){ const on=C.who.includes(p); C.laid.set(p,p.onCourt); if(on!==(p.onCourt!==false)){ p.onCourt=on; if(p.rig) p.rig.g.visible=on; } }
}
function rpUnlay(){ const L=TOP.laid; if(!L) return; TOP.laid=null; RP.n=0; RP.i=-1; for(const [p,on] of L) if(p.onCourt!==on){ p.onCourt=on; if(p.rig) p.rig.g.visible=on!==false; } }
function rpCall(){   // asked by the rules just before the next ball in play: true = wait, a replay comes first
  if(RP.on) return true; if(!RP.use||game.auto&&!RP.test) return false; rpTop(); const E=rpBest(rpPick()); if(!E) return false;
  RP.E=E; RP.on=1; RP.clock=0; RP.skip=false; tvWipe(); if(window.sWhoosh) sWhoosh(); return true;
}
function rpSkip(){ if(RP.on===2&&RP.clock>.7&&!RP.skip){ RP.skip=true; rpOut(); } }
function rpOut(){ if(RP.on!==2) return; RP.on=3; RP.clock=0; tvWipe(); if(window.sWhoosh) sWhoosh(); }
function rpLeave(){   // back to the game, hidden by the wipe
  rpUnlay(); if(game.over&&CUT.shots.length) CUT.k=Math.min(CUT.k,CUT.shots.length-2);   // the hall is what stands behind the result
  if(RP.on>=2){ setFlip(game.flip); bumpClear(); GFX.soft=RP.soft; for(const p of RP.who) if(p.rig) p.rig.g.visible=p.onCourt!==false; } RP.on=0; RP.E=null; RP.ev.length=0; RP.last=game.time; document.body.classList.remove('replay'); if(game.dead>0) game.dead=1e-4;
}

// ---------- the director ----------
// Every take has a pace (moment relative to the key moment -> speed) and looks for its own camera: many places around the scorer are tried, and the one
// that sees him, the ball and his face best, with nobody in the way, wins.
// Slow while he winds up, at full speed through the blow itself, one breath of standstill as it lands, and slow again for what it does. A blow shown in slow motion from end to end has no force.
const RP_PACE={
  dunk:[[[-1.60,1],[-1.00,1],[-.64,.42],[-.21,.30],[-.12,.60],[-.05,1],[.012,1],[.024,.045],[.033,.045],[.070,.32],[.36,.42],[.66,.8]],[[-.56,.55],[-.22,.27],[-.12,.55],[-.05,.95],[.010,.95],[.022,.04],[.031,.04],[.065,.25],[.46,.45]]],
  layup:[[[-1.35,1],[-.95,.9],[-.60,.40],[.12,.33],[.40,.6],[.70,.85]]],
  block:[[[-1.05,1],[-.62,.8],[-.36,.32],[-.13,.28],[-.05,.9],[.010,.9],[.020,.045],[.028,.045],[.060,.30],[.36,.48],[.75,.8]],[[-.50,.5],[-.15,.26],[-.06,.85],[.008,.85],[.018,.04],[.026,.04],[.060,.25],[.42,.5]]],
  hit:[[[-.95,1],[-.50,.8],[-.20,.34],[-.05,.55],[.020,.85],[.030,.045],[.038,.045],[.075,.28],[.45,.34],[.85,.6],[1.15,.85]]],
  ankle:[[[-.80,.9],[-.35,.45],[.35,.36],[.95,.5],[1.25,.8]]],
  shot:[[[-.95,1],[-.55,.55],[.16,.36],[.45,.6],[.80,.9]]],
  rim:[[[-.62,.75],[-.25,.42],[.22,.34],[.60,.6]]]};
function rpTimes(t,pace){   // picture by picture (60 a second) the moment that is shown
  const T=[], sp=x=>{ let i=0; while(i<pace.length-2&&x>pace[i+1][0]) i++; const [a,u]=pace[i], [b,v]=pace[i+1]; return lerp(u,v,smooth(clamp((x-a)/(b-a),0,1))); }; let x=pace[0][0]; const e=pace[pace.length-1][0]; while(x<e&&T.length<460){ T.push(t+x); x+=sp(x)/60; } return T;
}
const RP_POLE=[[0,0,-2.45,.62,2.5],[0,2.35,-1.75,.32,.55],[0,2.6,-.9,.3,.6],[0,2.85,0,.3,.7],[0,2.95,.75,.3,.75],[0,3.98,.88,.42,.62],[0,0,-1.86,.60,2.0]];   // basket stand: x, lower edge, z, radius, height
function rpClearView(C,P,t,self,flip){   // 1: nothing between the camera and P, 0: somebody stands in the way
  let v=1; const dx=P.x-C.x, dy=P.y-C.y, dz=P.z-C.z, l2=dx*dx+dz*dz||1e-6; const test=(x,y0,z,r,h)=>{ const u=clamp(((x-C.x)*dx+(z-C.z)*dz)/l2,0,1); if(u<.03||u>.985) return; const d=Math.hypot(C.x+dx*u-x,C.z+dz*u-z), y=C.y+dy*u; if(d<r+.16&&y>y0-.08&&y<y0+h+.08) v=Math.min(v,d<r?0:(d-r)/.16); };
  for(let s=0;s<RP.S;s++) if(s!==self){ rpAt(s,1,t,_rpv); const y=_rpv.y-.92*RP.who[s].h/2; test(_rpv.x,Math.max(0,y),_rpv.z,.27,RP.who[s].h+.02); }
  for(const [x,y,z,r,h] of RP_POLE) test(flip?-x:x,y,flip?28-z:z,r,h); return v;
}
const RP_LIMB=[7,8,9,11,12,13];
function rpArms(C,P,t,self){   // how much an arm of somebody else covers who stands nearer to the lens than the man himself: 0 nothing, 1 an arm across the middle, half way
  const dx=P.x-C.x, dy=P.y-C.y, dz=P.z-C.z, d=Math.hypot(dx,dy,dz), J=HUM.S.meta.crep; let v=0; for(let k=0;k<RP.S;k++) if(k!==self){ rpAt(k,1,t,_rpv); if(Math.hypot(_rpv.x-C.x,_rpv.z-C.z)<.75) continue;
    for(const j of RP_LIMB){ rpAt(k,J[j],t,_rpv); const x=_rpv.x-C.x, y=_rpv.y-C.y, z=_rpv.z-C.z, al=(x*dx+y*dy+z*dz)/d; if(al<.15||al>d-.35) continue; v+=Math.max(0,1-Math.sqrt(Math.max(0,x*x+y*y+z*z-al*al))/al/.42)*Math.min(1.6,d/al-1); } }
  return v;
}
const rpSeen=(E,w)=>E.seen?E.seen.reduce((m,u)=>Math.max(m,Math.cos(angDiff(w,u))-.4),0):0;   // the play of the game is not shown again from where it was seen the first time
function rpCamera(E,T,key,o){   // o: rim (keep the ring in view), avoid (direction of the camera before), low, far
  const s=RP.who.indexOf(E.who), q=E.with?RP.who.indexOf(E.with):-1, f=E.flip, V=()=>new THREE.Vector3(), S=rpAt(s,1,key,V()), ring=V().set(f?-RIM.x:RIM.x,RIM.y,f?28-RIM.z:RIM.z), C=V(), H=V(), B=V(), X=V(), n=T.length, at=[0,.1,.3,.45,.55,.65,.75,.9].map(x=>T[Math.min(n-1,Math.floor(x*n))]);
  const h0=rpAt(s,9,key,V()), h1=(()=>{ const F=rpFind(key), a=(F.a*RP.S+s)*RP_B+198+9*4, D=RP.bone, y=RP.root[(F.a*RP.S+s)*4+3]; const v=V().set(0,0,1).applyQuaternion(_rpr.set(D[a]/RP_Q,D[a+1]/RP_Q,D[a+2]/RP_Q,D[a+3]/RP_Q).normalize()); return v.applyAxisAngle(new THREE.Vector3(0,1,0),y); })();   // where he looks
  const a0=rpAt(s,1,T[0],V()), run=Math.atan2(S.x-a0.x,S.z-a0.z), moved=Math.hypot(S.x-a0.x,S.z-a0.z); let best=null, bs=-1e9; const all=[];
  for(let a=0;a<360;a+=15) for(const d of o.far||[3.7,4.8,6.1]) for(const y of o.y||[.55,1.2,2.05]){
    const w=a*Math.PI/180; C.set(S.x+Math.sin(w)*d,y,S.z+Math.cos(w)*d); const cz=C.z>14?28-C.z:C.z;
    if(C.x<-8.1||C.x>9.1||cz<-2.2||cz<-.9&&Math.abs(C.x)<2.15||cz<-.55&&Math.abs(C.x)>3.7) continue;   // boards, basket stand, photographers
    let v=0, W=0, near=0, apart=0; for(const t of at){ const k=Math.exp(-Math.pow((t-key)/.5,2))+.25; rpAt(s,9,t,H); rpAt(s,3,t,X); rpBall(t,B); if(t<key+.1) apart=Math.max(apart,_rpv.subVectors(H,C).angleTo(_rpa.subVectors(B,C))); v+=k*(.38*rpClearView(C,H,t,s,f)+.30*rpClearView(C,X,t,s,f)+.32*rpClearView(C,B,t,s,f)); W+=k; for(let i=0;i<RP.S;i++) if(i!==s&&i!==q){ rpAt(i,1,t,X); let e=Math.hypot(X.x-C.x,X.z-C.z); const cone=Math.abs(angDiff(Math.atan2(X.x-C.x,X.z-C.z),Math.atan2(S.x-C.x,S.z-C.z)))<.62; if(e<2.2) for(const j of [58,64]){ rpAt(i,j,t,X); e=Math.min(e,.25+X.distanceTo(C)); } near=Math.max(near,e<1.3?1.6-e:0,cone&&e<3.2?.25+.45*(3.2-e):0); } }
    let g=2.6*v/W-1.5*near-.9*(E.kind==='hit'?0:Math.max(0,apart-.8)), dm=99, y0=null, y1=0, y2=0; for(let i=0;i<=8;i++){ rpAt(s,1,T[Math.round(i/8*(n-1))],X); dm=Math.min(dm,Math.hypot(X.x-C.x,X.z-C.z)); const z=Math.atan2(X.x-C.x,X.z-C.z), e=y0===null?0:angDiff(y0,z); y0=y0??z; y1=Math.min(y1,e); y2=Math.max(y2,e); } g-=2.5*Math.max(0,2.5-dm)+.9*Math.max(0,y2-y1-.9); _rpv.copy(C).sub(h0).normalize(); g+=.42*Math.max(-.4,_rpv.dot(h1)); if(moved>.6) g+=(o.side??.22)*Math.abs(Math.sin(w-run)); if(y<.8) g+=o.low??.10; if(o.rim) g+=.25*rpClearView(C,ring,key,s,f); if(q>=0){ rpAt(q,3,key,X); g+=.4*rpClearView(C,X,key,q,f); const e=Math.abs(angDiff(Math.atan2(C.x-S.x,C.z-S.z),Math.atan2(X.x-S.x,X.z-S.z))); g+=.35*Math.sin(Math.min(e,Math.PI)); if(E.kind==='hit') for(const x of [.3,.6,.9]){ rpAt(q,1,key+x,X); g+=.3*rpClearView(C,X,key+x,q,f)-.15; } }   // and afterwards the one who sits on the floor
    if(E.kind!=='hit') for(const x of [-.10,-.03,.04]){ rpBall(key+x,B); g-=.5*(1-rpClearView(C,B,key+x,s,f)); }   // the moment itself must not be hidden behind a back
    if(o.avoid!==undefined) g-=1.4*Math.max(0,Math.cos(angDiff(w,o.avoid))-.4); if(RP.dir!==undefined) g-=.12*Math.max(0,Math.cos(angDiff(w-(f?Math.PI:0),RP.dir))); g-=.7*rpSeen(E,w-(f?Math.PI:0)); g-=.04*Math.abs(d-(o.d0||4.8)); g+=rand(0,.08); if(g>bs){ let m=0; for(const t of at){ rpAt(s,3,t,X); m+=Math.min(1.5,rpArms(C,X,t,s))/at.length; } g-=1.8*m; } if(g>bs){ bs=g; best={p:C.clone(),w,d,score:g}; } }   // seen well, nobody in front, he does not run past the lens, his face, from the side of the run
  return best;
}
function rpTake(E,kind,key,pace,o={}){
  const T=rpTimes(key,pace), n=T.length, s=RP.who.indexOf(E.who), q=E.with?RP.who.indexOf(E.with):-1, f=E.flip, V=()=>new THREE.Vector3(), ring=V().set(f?-RIM.x:RIM.x,RIM.y,f?28-RIM.z:RIM.z), S=rpAt(s,1,key,V());
  let c=o.at?{p:V().set(f?-o.at[0]:o.at[0],o.at[1],f?28-o.at[2]:o.at[2]),w:0,d:3}:rpCamera(E,T,key,o); if(!c) return null;
  const M=Math.max(2,Math.ceil(n/3)), yaw=[], pit=[], fov=[], pos=[], P=V(), side=V().set(Math.cos(c.w),0,-Math.sin(c.w)), ahead=V().set(-Math.sin(c.w),0,-Math.cos(c.w)), asp=Math.max(1,W/H), dolly=o.at?0:o.dolly??.55;
  // what has to be in the picture: from the shoes to the ball on the way in, then only what matters
  for(let i=0;i<M;i++){ const u=i/(M-1), t=T[Math.min(n-1,Math.round(u*(n-1)))], x=t-key, C=c.p.clone().addScaledVector(side,(u-.5)*dolly).addScaledVector(ahead,(u-.5)*dolly*.8); C.y+=(u-.5)*dolly*(c.p.y<1?.45:-.25); pos.push(C);
    const close=o.close?1:smooth((x+.75)/.6)*(1-.65*smooth((x-.28)/.4)), L=[[rpAt(s,9,t,V()),.17],[rpAt(s,3,t,V()),.24]], B=rpBall(t,V()); if(kind!=='rim'){ const h=L[0][0], a=_rpv.subVectors(h,C).angleTo(_rpa.subVectors(B,C)); if(a>.7) B.lerpVectors(h,B,1-smooth((a-.7)/.35)); }   // a ball that comes from behind the lens cannot be in the picture: it waits for it to fly in
    if(kind==='hit') B.lerp(rpAt(s,3,t,V()),smooth((x+.55)/.40)); if(kind==='block'&&x>0) B.lerp(rpAt(s,3,t,V()),smooth((x-.05)/.40));   // and a ball that is swatted away is left to go: the two men are what counts
    if(kind!=='rim') for(const b of [58,64]){ const v=rpAt(s,b,t,V()); v.y=lerp(v.y,rpAt(s,1,t,P).y-.25,close); L.push([v,.10]); } else L.length=0;
    if(kind==='rim'?B.distanceTo(ring)<1.25&&B.y>2.35:kind!=='shot'||x<.12) L.push([B,.15]); if(o.rim&&x>-.62&&Math.hypot(ring.x-S.x,ring.z-S.z)<2.6) L.push([ring,.26*close]);
    if(kind==='shot'&&x>-.12&&x<.85) for(const j of [9,13]) L.push([rpAt(s,HUM.S.meta.crep[j],t,V()).lerp(L[1][0],smooth((x-.55)/.30)),.11]);   // the hand that stays up after the ball has gone
    if(kind==='rim'){ L.push([ring.clone().setY(2.78),.42]); } if(q>=0&&o.both!==false){ L.push([rpAt(q,9,t,V()),.15],[rpAt(q,3,t,V()),.22]); if(kind==='ankle'||kind==='hit') L.push([rpAt(q,58,t,V()),.1]); if(kind==='hit') for(const j of [9,13]) L.push([rpAt(s,HUM.S.meta.crep[j],t,V()),.13]); }
    P.set(0,0,0); for(const [v] of L) P.add(v); P.multiplyScalar(1/L.length); let y0=0,p0=0,need=30;
    y0=Math.atan2(P.x-C.x,P.z-C.z); p0=Math.atan2(P.y-C.y,Math.hypot(P.x-C.x,P.z-C.z));
    for(let r=0;r<4;r++){ let xa=9,xb=-9,ya=9,yb=-9; const cy=Math.cos(y0),sy=Math.sin(y0),cp=Math.cos(p0),sp=Math.sin(p0); for(const [v,rad] of L){ const dx=v.x-C.x,dy=v.y-C.y,dz=v.z-C.z, h=dx*sy+dz*cy, F=Math.max(.35,h*cp+dy*sp), X=-(dx*cy-dz*sy), Y=dy*cp-h*sp, R=rad/F; xa=Math.min(xa,X/F-R); xb=Math.max(xb,X/F+R); ya=Math.min(ya,Y/F-R); yb=Math.max(yb,Y/F+R); }
      y0-=Math.atan((xa+xb)/2)/Math.max(.3,cp); p0+=Math.atan((ya+yb)/2); need=2*Math.atan(Math.max((yb-ya)/2,(xb-xa)/2/asp)*(o.room||1.20))*180/Math.PI; }
    yaw.push(i?yaw[i-1]+angDiff(yaw[i-1],y0):y0); pit.push(Math.min(p0,.62)); fov.push(clamp(need,o.fmin||16,52)); }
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
      const g=.5*Math.min(1.2,mo)-1.4*shut-3*Math.max(0,off-.07)+1.1*Math.min(0,full-.45)-.10*Math.abs(Math.abs(a)-34)/30+.12*len-.7*rpSeen(E,w-(f?Math.PI:0)); for(const d of photo?[3.4,4.2]:[2.4,3.1]) for(const h of [-.30,-.08]) L.push({g:g+rand(0,.06),t0,len,w,turn,d,h}); } }
  L.sort((a,b)=>b.g-a.g); let best=null, bs=2.2; const put=(c,u,o,k)=>{ const w=c.w+c.turn*(u-.5), d=c.d*(k||1); at(c.t0+c.len*u,o); o.x+=Math.sin(w)*d; o.y+=c.h; o.z+=Math.cos(w)*d; return o; };
  for(const c of L){ if(c.g+2.5<=bs) break; let v=0, low=1, near=0, front=0, bad=false;   // from where: nobody in between, nobody right in front of the lens, and no broad back that fills half the picture
    for(let i=0;i<5;i++){ const t=c.t0+c.len*i/4; put(c,i/4,C); const cz=C.z>14?28-C.z:C.z; if(C.x<-8.1||C.x>9.1||cz<-2.2||cz<-.9&&Math.abs(C.x)<2.15||cz<-.55&&Math.abs(C.x)>3.7){ bad=true; break; } rpAt(s,9,t,H); rpAt(s,3,t,X); const see=.6*rpClearView(C,H,t,s,f)+.4*rpClearView(C,X,t,s,f); v+=see/5; low=Math.min(low,see); for(let k=0;k<RP.S;k++) if(k!==s){ rpAt(k,1,t,X); near=Math.max(near,1.2-Math.hypot(X.x-C.x,X.z-C.z)); const dx=H.x-C.x, dz=H.z-C.z, d=Math.hypot(dx,dz), al=((X.x-C.x)*dx+(X.z-C.z)*dz)/d; if(al>.2&&al<d-.2) front+=Math.max(0,1-Math.abs((X.x-C.x)*dz-(X.z-C.z)*dx)/d/al/.55)/5; } }
    let g=c.g+v+1.5*low-1.4*near-1.3*front; if(!bad&&g>bs){ let m=0; for(let i=0;i<9;i++){ const t=c.t0+c.len*i/8; put(c,i/8,C); rpAt(s,9,t,H); m+=Math.min(1.5,rpArms(C,H,t,s))/9; } g-=1.6*m; }
    if(!bad&&g>bs){ bs=g; best=c; } }
  if(!best) return null; const T=[]; for(let x=best.t0;x<best.t0+best.len&&T.length<240;x+=.58/60) T.push(x); const n=T.length, M=Math.max(2,Math.ceil(n/3)), pos=[], ya=[], pi=[], fo=[]; let tall=photo?.62:.37, off=.30, top=0;
  for(let i=0;i<=10;i++){ const t=best.t0+best.len*i/10; at(t,X); for(const j of [9,13]){ rpAt(s,HUM.S.meta.crep[j],t,H); top=Math.max(top,H.y+.13-X.y); } } if(top>.55*tall){ tall=clamp(top/.78,tall,1); off=Math.max(.05,.85-top/tall); }   // fists in the air belong in the picture
  for(let i=0;i<M;i++){ const u=i/(M-1), c=put(best,u,V(),1.06-.12*u); at(best.t0+best.len*u,X); pos.push(c); const dx=X.x-c.x, dz=X.z-c.z, d=Math.hypot(dx,dz), y=X.y-tall*off-c.y; ya.push(i?ya[i-1]+angDiff(ya[i-1],Math.atan2(dx,dz)):Math.atan2(dx,dz)); pi.push(Math.atan2(y,d)); fo.push(clamp(2*Math.atan(tall/Math.hypot(d,y))*180/Math.PI,11,40)); }
  const hide=RP.who.map((q,i)=>{ if(i===s) return false; for(let k=0;k<=8;k++){ const c=pos[Math.round(k/8*(M-1))]; rpAt(i,1,T[Math.round(k/8*(n-1))],X); if(Math.hypot(X.x-c.x,X.z-c.z)<.75) return true; } return false; });
  return {T,key:cap+9,kind:'face',pos,hide,yaw:ya,pit:pi,fov:fo,dir:best.w-(f?Math.PI:0),flip:f,sound:true,score:bs,w:best.w};
}
function rpPlan(E){
  const A=[], add=(t,a)=>{ if(t&&!(a&&t.score<a.score-(E.lay?.95:.55))) A.push(t); return t; }, face=E.w>=1.8?rpFace(E):null, big=E.w>=(face?4:2.9), k=E.kind==='oop'?'dunk':E.kind, cap=RP.t[RP.i]-.02;
  if(k==='dunk'){ const a=add(rpTake(E,'dunk',E.t,RP_PACE.dunk[0],{rim:true,both:false,side:.4})); if(big) add(rpTake(E,'dunk',E.t,RP_PACE.dunk[1],{rim:true,both:false,close:true,avoid:a?a.w:undefined,far:[3,3.8,4.7],d0:3.8,room:1.22,y:[.5,1.5,2.7],low:.02}),a); }
  else if(k==='layup'){ add(rpTake(E,'layup',E.rel,RP_PACE.layup[0],{rim:true,both:false,side:.4})); }
  else if(k==='block'){ const a=add(rpTake(E,'block',E.t,RP_PACE.block[0],{room:1.22})); if(big) add(rpTake(E,'block',E.t,RP_PACE.block[1],{close:true,avoid:a?a.w:undefined,far:[2.9,3.7,4.5],d0:3.6,room:1.24}),a); }   // a second angle only if it shows him nearly as well
  else if(k==='hit') add(rpTake(E,'hit',E.t,RP_PACE.hit[0],{room:1.18,far:[3.2,4.2,5.4],d0:4.2,y:[.5,1.1,1.8]}));
  else if(k==='ankle') add(rpTake(E,'ankle',E.t,RP_PACE.ankle[0],{room:1.20,far:[3.6,4.6,5.6]}));
  else { add(rpTake(E,'shot',E.rel,RP_PACE.shot[0],{both:false,far:[3.2,4,5.2],d0:4})); const x=rpBall(E.rel,_rpv).x*(E.flip?-1:1); add(rpTake(E,'rim',E.t,RP_PACE.rim[0],{at:[x>0?-1.95:1.95,2.7,3.75],both:false,room:1.3,fmin:30})); }
  if(A.length) add(face); for(const t of A) while(t.T.length>2&&t.T[t.T.length-1]>cap) t.T.pop(); return A.filter(t=>t.T.length>20);
}

// ---------- showing it ----------
function rpPose(t,flip,dt){   // everybody, the ball, the ring and the net as they were at that moment
  const C4=rpFour(t), [k0,ka,kb,k3]=C4.i, [w0,w1,w2,w3]=C4.w, w=_rpf.w, S=RP.S, D=RP.bone, G=RP.root;
  for(let s=0;s<S;s++){ const p=RP.who[s], R=p.rig, g0=(k0*S+s)*4, a=(ka*S+s)*4, b=(kb*S+s)*4, g3=(k3*S+s)*4, P=R.p66, Q=R.q66, y=G[a+3]; let j0=(k0*S+s)*RP_B, i0=(ka*S+s)*RP_B, i1=(kb*S+s)*RP_B, j3=(k3*S+s)*RP_B;
    R.g.position.set(G[g0]*w0+G[a]*w1+G[b]*w2+G[g3]*w3,Math.max(0,G[g0+1]*w0+G[a+1]*w1+G[b+1]*w2+G[g3+1]*w3),G[g0+2]*w0+G[a+2]*w1+G[b+2]*w2+G[g3+2]*w3); R.g.rotation.y=y+angDiff(y,G[g0+3])*w0+angDiff(y,G[b+3])*w2+angDiff(y,G[g3+3])*w3;
    for(let i=0;i<66;i++,j0+=3,i0+=3,i1+=3,j3+=3) P[i].set((D[j0]*w0+D[i0]*w1+D[i1]*w2+D[j3]*w3)/RP_P,(D[j0+1]*w0+D[i0+1]*w1+D[i1+1]*w2+D[j3+1]*w3)/RP_P,(D[j0+2]*w0+D[i0+2]*w1+D[i1+2]*w2+D[j3+2]*w3)/RP_P);
    for(let i=0;i<66;i++,j0+=4,i0+=4,i1+=4,j3+=4){ const A=D[i0], B=D[i0+1], C=D[i0+2], E=D[i0+3], e=A*D[j0]+B*D[j0+1]+C*D[j0+2]+E*D[j0+3]<0?-w0:w0, c=A*D[i1]+B*D[i1+1]+C*D[i1+2]+E*D[i1+3]<0?-w2:w2, d=A*D[j3]+B*D[j3+1]+C*D[j3+2]+E*D[j3+3]<0?-w3:w3, x=D[j0]*e+A*w1+D[i1]*c+D[j3]*d, y=D[j0+1]*e+B*w1+D[i1+1]*c+D[j3+1]*d, z=D[j0+2]*e+C*w1+D[i1+2]*c+D[j3+2]*d, u=D[j0+3]*e+E*w1+D[i1+3]*c+D[j3+3]*d, l=1/(Math.sqrt(x*x+y*y+z*z+u*u)||1); Q[i].set(x*l,y*l,z*l,u*l); }
    const v=R.meshes.kit&&R.meshes.kit.material.userData.sway; if(v) for(let i=0;i<5;i++,i0+=3,i1+=3) v[i].set((D[i0]+(D[i1]-D[i0])*w)/RP_P,(D[i0+1]+(D[i1+1]-D[i0+1])*w)/RP_P,(D[i0+2]+(D[i1+2]-D[i0+2])*w)/RP_P); else { i0+=15; i1+=15; }
    const e=R.face; if(e){ for(let i=0;i<9;i++) e.w[i]=(D[i0+i]+(D[i1+i]-D[i0+i])*w)/RP_P; faceShow(R); }
    bnWork(R,p.h,dt); humMatrices(R,p.h); R.head.position.copy(P[9]); R.head.quaternion.copy(Q[9]); }
  const B=RP.ball, a=ka*7, b=kb*7, m=ballMesh; { const o=k0*7, e=k3*7; m.position.set(B[o]*w0+B[a]*w1+B[b]*w2+B[e]*w3,Math.max(BALL_R,B[o+1]*w0+B[a+1]*w1+B[b+1]*w2+B[e+1]*w3),B[o+2]*w0+B[a+2]*w1+B[b+2]*w2+B[e+2]*w3); } { const c=B[a+3]*B[b+3]+B[a+4]*B[b+4]+B[a+5]*B[b+5]+B[a+6]*B[b+6]<0?-w:w, e=1-w; m.quaternion.set(B[a+3]*e+B[b+3]*c,B[a+4]*e+B[b+4]*c,B[a+5]*e+B[b+5]*c,B[a+6]*e+B[b+6]*c).normalize(); }
  const d=Math.max(1e-3,RP.t[kb]-RP.t[ka]), sh=lerp(RP.rim[ka],RP.rim[kb],w), bend=RP.bend[k0]*w0+RP.bend[ka]*w1+RP.bend[kb]*w2+RP.bend[k3]*w3, px=(renderer.domElement.height||720)*GFX.scale;
  for(const H of HOOPM){ const on=H===HOOPM[flip?1:0], y=on?sh*.02*Math.sin(t*55):0, k=flip?-1:1; hoopBend(H,on?bend:0,y); H.boardGroup.position.y=on?sh*.008*Math.sin(t*60):0; const q=_rpq; if(on){ q.x=m.position.x*k; q.y=m.position.y; q.z=flip?28-m.position.z:m.position.z; _nv.x=(B[b]-B[a])/d*k; _nv.y=(B[b+1]-B[a+1])/d; _nv.z=(B[b+2]-B[a+2])/d*k; } else { q.x=0; q.y=-5; q.z=0; } netStep(H.net,q,_nv,dt,y,camera3,px,on?bend:0); }
}
const _rpq={x:0,y:0,z:0};
const rpCurve=(a,b,c,d,t)=>b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)));
function rpKick(s,side){   // the blow goes through the floor into the stand of this camera (the springs of cam.js): straight down, or to the side it goes to
  const B=BUMP, k=camera3.fov*Math.PI/180, l=Math.sign(side||0); bumpClear(); B.on=true; B.p[2]-=k*s*(l?.22:.60); B.y[2]-=k*s*l*.55; B.r[2]+=s*(l?-l*.05:.035); B.l[2]-=s*.36;
}
function rpTick(dt){   // called for every picture while a replay runs; true = it has drawn the scene itself
  if(game.mode!=='game'){ rpClear(); return false; }   // he has gone back to the menu in the middle of it
  RP.clock+=dt;
  if(RP.on===1){ if(RP.clock<RP_WIPE) return false; if(RP.E.lay) rpLay(); RP.takes=rpPlan(RP.E); { const B=TOP.E; if(B&&B.t===RP.E.t&&B.who===RP.E.who) B.seen=(B.seen||[]).concat(RP.takes.map(t=>t.dir)); } if(!RP.takes.length){ rpLeave(); return false; }
    RP.on=2; RP.clock=0; RP.k=0; RP.u=0; cutOff(); lastOff(); RP.soft=GFX.soft; RP.pt=0; bumpClear(); document.body.classList.add('replay'); simRoot.rotation.y=0; simRoot.position.z=0; if(RP.takes.length) RP.dir=RP.takes[0].dir; }
  if(RP.on===3&&RP.clock>=RP_WIPE){ rpLeave(); return false; }
  let K=RP.takes[RP.k]; const more=RP.k<RP.takes.length-1; RP.u+=dt*60; if(!more&&RP.u>=K.T.length-1-RP_WIPE*60) rpOut();   // the wipe closes over a picture that still moves
  if(RP.u>=K.T.length-1){ if(more&&RP.on===2){ K=RP.takes[++RP.k]; RP.u=0; RP.pt=0; bumpClear(); } else RP.u=K.T.length-1.001; }
  const i=Math.floor(RP.u), t=lerp(K.T[i],K.T[Math.min(K.T.length-1,i+1)],RP.u-i), adv=RP.pt?clamp(t-RP.pt,0,.05):0; RP.pt=t;
  if(!K.sound&&t>=K.key){ K.sound=true; const q=ballMesh.position; if(K.kind==='dunk'){ sSlam(q); rpKick(.9,0); } else if(K.kind==='block'){ sBlock(q); const A=rpBall(K.key+.05,_rpv), x=A.x, z=A.z; rpBall(K.key,_rpv); rpKick(.8,(x-_rpv.x)*Math.cos(K.w)-(z-_rpv.z)*Math.sin(K.w)); } else if(K.kind==='hit'){ rpAt(RP.who.indexOf(RP.E.who),3,K.key,_rpv); sBump(1,_rpv); const x=_rpv.x, z=_rpv.z; rpAt(RP.who.indexOf(RP.E.with),3,K.key,_rpv); rpKick(.8,(_rpv.x-x)*Math.cos(K.w)-(_rpv.z-z)*Math.sin(K.w)); } else if(K.kind==='rim') sSwish(q); }
  // the camera moves on its rail, breathes a little, and feels the blow
  const M=K.pos.length, v=clamp(RP.u/(K.T.length-1),0,1)*(M-1), a=Math.min(M-2,Math.floor(v)), w=v-a, C=camera3, T=(RP.wob=(RP.wob||0)+dt), i0=Math.max(0,a-1), i3=Math.min(M-1,a+2), at=A=>rpCurve(A[i0],A[a],A[a+1],A[i3],w), P=K.pos; bumpStep(dt);
  C.position.set(rpCurve(P[i0].x,P[a].x,P[a+1].x,P[i3].x,w),rpCurve(P[i0].y,P[a].y,P[a+1].y,P[i3].y,w),rpCurve(P[i0].z,P[a].z,P[a+1].z,P[i3].z,w)); const y=at(K.yaw)+.0028*Math.sin(T*1.7)+.0016*Math.sin(T*3.9+1), p=at(K.pit)+.0022*Math.sin(T*2.1+.6); C.up.set(0,1,0);
  C.lookAt(C.position.x+Math.sin(y)*Math.cos(p),C.position.y+Math.sin(p),C.position.z+Math.cos(y)*Math.cos(p)); C.fov=at(K.fov); C.aspect=W/H; C.updateProjectionMatrix(); C.updateMatrixWorld(); camShake(); GFX.near=.1; GFX.clear=null; GFX.soft=K.kind==='face'?13:lerp(12.5,7.4,clamp((C.fov-18)/30,0,1));   // wide open: only the men are sharp. Always above 5, from where on boards, scoreboard and lamps are soft as well (gfxRender)
  for(let s=0;s<RP.S;s++) RP.who[s].rig.g.visible=!K.hide[s];
  rpPose(t,K.flip,adv); marksHide();
  for(const l of ledTex) l.offset.x=(l.offset.x+dt*.03)%1; crowdUpdate(dt*.7,C,ballMesh.position,Math.max(1.6,game.cheer||0)); cubeUpdate();
  const s=RP.who.indexOf(RP.E.who); rpAt(s,1,t,_rpv); RP.foc.x=_rpv.x; RP.foc.z=_rpv.z; if(K.kind==='rim') FOC.at.set(RIM.x,RIM.y,K.flip?28-RIM.z:RIM.z); else FOC.at.copy(_rpv); return true;
}
const RP_NAME={dunk:'扣篮',oop:'空中接力',block:'封盖',ankle:'晃倒对手',three:'三分命中',layup:'上篮得分',shot:'中投命中',buzzer:'压哨命中',win:'制胜一球',andone:'打进加罚',hit:'撞翻对手'};
