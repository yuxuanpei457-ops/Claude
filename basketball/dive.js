// ===== down on the floor for it =====
// A ball that rolls about is not picked up like a flower: somebody throws himself at it. He leaves his feet at full speed, flat, with his arms stretched out in front of him, hits the floor with his hands and his chest and slides on;
// then his hands come under his shoulders, he pushes himself up, a knee comes through, a foot, and the rest of the way up is a captured one (the end of 'rise', motion.js). A man who has flown past a shooter much too fast goes down the same way.
// The whole body is posed here, after everything else has had its say about it (tcKeep, touch.js): on his belly nothing else holds.
// p.dv: {k 'ball' or 'fly', t0 when his feet left the floor, x z which way (unit vector), v how fast (m/s), Tc when his chest is on the floor, Ts when he has stopped sliding, Tu from when on the captured rise takes over, T until he stands (s after t0), sd the side of the arm that reaches, K the poses}
// in: how long it takes him to get into it, out: into the captured rise (s); mu, hard: how hard the floor brakes him, and how hard at most when there is somebody or something in the way (m/s2); fall: how long he is in the air (s); rise: the frames of the captured rise, and how fast it is played
const DIV={on:true, in:.17, out:.26, mu:6.6, hard:10.5, fall:.36, rise:[77,106,1.2], line:[-.95,1.10],
// ball: a loose ball. at: so many seconds after the take-off his hand can be there, v: how fast he can come off the floor, up: how much faster than he runs, low: how high the ball may be then: after at[0], after .20 and after .36 s, when his arms are down on the floor (m), turn: how far he can still change his direction when he takes off (cosine), mate: how far away the man may be who gets it, room: how much air there is between the way of it and the nearest rival, cool: how long he does not do it again, and nobody does (s),
//   win: he throws himself at it when he is this much earlier there than on his feet, and a rival no later than that after him (s), p: how often, with 60 points in defence and for each point more
  ball:{at:[.16,.44], v:[3.1,6.4], up:1.2, low:[1.18,.95,.42], turn:.72, mate:[1.9,8.5], room:.75, cool:[8,3], win:[.08,.40], p:[.80,.006]},
// mine: the man you play: how near the ball has to be for the button to mean this (m), and how long a press is kept (s)
// fly: a man who has flown at a shooter. v: from how fast on he cannot stay on his feet, and how often he goes down then and with v[1] (m/s), y: how high he still is when that is settled (m)
  fly:{v:[3.3,5.0], p:[.50,.95], y:.32}, mine:[5.5,.8], last:-99};
const DVC=21, _dvP=Array.from({length:22},()=>new THREE.Vector3()), _dvQ=Array.from({length:22},()=>new THREE.Quaternion()), _dv=Array.from({length:12},()=>new THREE.Vector3()), _dvq=Array.from({length:4},()=>new THREE.Quaternion()), _dvm=new THREE.Matrix4(), _dvr=new Float32Array(DVC), _dvX=new THREE.Vector3(1,0,0), _dvY=new THREE.Vector3(0,1,0), _dvZ=new THREE.Vector3(0,0,1);
// One pose: height of the hips, how far they are in front, how far hips, chest and head are tilted forward (rad; 1.57: he lies on his belly), how much the reaching side is stretched; where the palm of the reaching arm is and that of the other (outwards, up, forward), how far the elbows stand up;
// then a leg each: [tilt of the thigh, tilt of the shin, outwards, tilt of the foot], or, with a fifth number, where the ankle is [outwards, up, forward, tilt of the foot, 1]. All lengths in body heights
function divRow(B,t,b,a,o,e,l,k){
  const [hy,hz,pp]=b, H=B.off[14], L1=B.len[15], L2=B.len[16], leg=q=>{ if(q[4]) return [q[0],q[1],q[2],q[3]]; const y=hy+H.y*Math.cos(pp)-H.z*Math.sin(pp), z=hz+H.y*Math.sin(pp)+H.z*Math.cos(pp); return [H.x+q[2],y-L1*Math.cos(q[0])-L2*Math.cos(q[1]),z-L1*Math.sin(q[0])-L2*Math.sin(q[1]),q[3]]; };
  return [t,...b,...a,...o,e,...leg(l),...leg(k)];
}
function divKeys(D,B){   // the way from the last step to the floor, along it, and up again
  const c=D.Tc, a=c/.36, s=Math.max(D.Ts,c+.46), f=D.k==='fly';
  const K=[
    divRow(B,0,     [.470,0,.55,.78,.20,.10], [.13,.64,.34],[.17,.56,.26],0, [1.00,1.55,.00,.95],[.35,1.75,.00,1.5]),
    divRow(B,.12*a, [.440,0,1.00,1.02,.18,.20], f?[.15,.46,.50]:[.10,.60,.56],[.16,.46,.46],0, [1.22,1.62,.01,1.9],[.85,2.05,.01,2.0]),
    divRow(B,.24*a, [.285,0,1.45,1.30,.34,.22], f?[.16,.14,.46]:[.07,.20,.68],[.17,.12,.46],0, [1.72,2.02,.02,2.5],[1.52,2.35,.02,2.6]),
    divRow(B,.32*a, [.150,0,1.72,1.47,.50,.16], f?[.17,.005,.44]:[.07,.03,.68],[.18,.005,.44],.25, [1.86,2.22,.03,2.7],[1.70,2.55,.03,2.8]),
    divRow(B,c,     [.097,0,1.74,1.50,.56,.12], f?[.18,.003,.42]:[.07,.005,.68],[.19,.003,.41],.40, [1.80,2.26,.03,2.75],[1.66,2.66,.03,2.9]),
    divRow(B,c+.07, [.070,0,1.56,1.32,.46,.12], f?[.18,.003,.42]:[.08,.003,.67],[.19,.003,.40],.40, [1.60,2.18,.03,2.75],[1.50,2.70,.03,3.0]),
    divRow(B,c+.19, [.067,0,1.52,1.27,.42,.12], f?[.19,.003,.41]:[.09,.003,.66],[.20,.003,.39],.35, [1.47,1.78,.035,2.6],[1.47,2.45,.035,3.0]),
    divRow(B,c+.38, [.066,0,1.52,1.28,.44,.08], f?[.19,.003,.40]:[.11,.003,.62],[.20,.003,.37],.35, [1.47,1.62,.04,2.85],[1.47,1.85,.04,2.9]),
    divRow(B,s,     [.066,0,1.52,1.30,.50,.04], [.17,.003,.45],[.19,.003,.33],.55, [1.47,1.60,.045,2.80],[1.47,1.62,.045,2.80]),
    divRow(B,s+.16, [.070,0,1.52,1.36,.72,.0], [.165,.003,.285],[.165,.003,.275],1, [1.42,1.86,.05,1.50],[1.44,1.87,.05,1.55]),
    divRow(B,s+.34, [.165,0,1.30,1.18,.66,.0], [.165,.003,.285],[.165,.003,.275],.9, [.95,1.96,.06,1.25],[1.30,1.64,.05,1.15]),
    divRow(B,s+.50, [.250,-.02,1.12,1.10,.62,.0], [.165,.003,.285],[.165,.003,.275],.6, [.120,.070,.00,.45,1],[.100,.100,-.42,1.15,1]),
    divRow(B,s+.66, [.285,-.01,.92,1.00,.50,.0], [.20,.060,.30],[.18,.030,.28],.4, [.125,.062,.03,.25,1],[.120,.105,-.14,.75,1]),
    divRow(B,s+.80, [.300,0,.75,.88,.30,.0], [.21,.150,.30],[.20,.120,.26],.2, [.125,.056,.04,.15,1],[.125,.070,-.02,.35,1])
  ];
  { const h=D.h, y0=D.y0||.47*h, y1=.097*h, vy=D.vy0??(y1-y0+4.905*c*c)/c; for(let i=0;i<4;i++){ const t=K[i][0], d=(y0+vy*t-4.905*t*t)/h-K[i][1]; K[i][1]+=d; for(const j of [8,11,15,19]) if(i<3||j>11) K[i][j]+=d*(j<12?1:.6); } }   // his hips fall like anything that falls, and everything else goes along
  const n=K.length, M=K.map(()=>new Float32Array(DVC+1)); for(let j=1;j<=DVC;j++) for(let i=0;i<n;i++){ const h0=i?K[i][0]-K[i-1][0]:0, h1=i<n-1?K[i+1][0]-K[i][0]:0, d0=i?(K[i][j]-K[i-1][j])/h0:0, d1=i<n-1?(K[i+1][j]-K[i][j])/h1:0; M[i][j]=!i?(j<6?d1:0):i===n-1?0:d0*d1<=0?0:clamp((d0*h1+d1*h0)/(h0+h1),-3*Math.min(Math.abs(d0),Math.abs(d1)),3*Math.min(Math.abs(d0),Math.abs(d1))); }   // smooth, and never past a pose: the floor is one of them
  D.K=K; D.M=M; D.end=K[n-1][0];
}
function divAt(D,t,o){ const K=D.K, M=D.M; let i=0; while(i<K.length-2&&t>K[i+1][0]) i++; const a=K[i], b=K[i+1], h=b[0]-a[0], u=clamp((t-a[0])/h,0,1), u2=u*u, u3=u2*u, p0=2*u3-3*u2+1, m0=(u3-2*u2+u)*h, p1=3*u2-2*u3, m1=(u3-u2)*h; for(let j=0;j<DVC;j++) o[j]=p0*a[j+1]+m0*M[i][j+1]+p1*b[j+1]+m1*M[i+1][j+1]; return o; }
function divHand(q,sd,f,n){ const x=_dv[8].copy(f).multiplyScalar(sd), y=_dv[9].copy(n).negate(); y.addScaledVector(x,-y.dot(x)).normalize(); _dvm.makeBasis(x,y,_dv[10].crossVectors(x,y)); return q.setFromRotationMatrix(_dvm); }   // fingers along f, the palm looks along n
function divPose(p,pos,Q,D,t,w){   // w: how much of him is in it. Heights are measured from the floor, also while the rules still have him in the air
  const R=divAt(D,t,_dvr), B=p.rig.B, h=p.h, off=B.off, par=B.par, P=_dvP, q=_dvQ, sg=D.sd, rx=(o,a)=>o.setFromAxisAngle(_dvX,a), fk=i=>P[i].copy(off[i]).multiplyScalar(h).applyQuaternion(q[par[i]]).add(P[par[i]]), t1=_dvq[0];
  P[0].set(0,R[0]*h,R[1]*h); const pp=R[2], cp=R[3], bend=k=>{ const o=rx(q[k],lerp(pp,cp,[0,.3,.65,1][k])); o.multiply(t1.setFromAxisAngle(_dvZ,sg*R[5]*[-.3,.2,.6,1][k])); }; for(let k=0;k<4;k++) bend(k);
  for(let k=1;k<5;k++) fk(k); rx(q[5],R[4]); q[4].copy(q[3]).slerp(q[5],.5); fk(5);
  for(let i=0;i<2;i++){ const sd=i?-1:1, cl=i?10:6, me=sd===sg, o=me?6:9, X=R[o], Y=R[o+1], Z=R[o+2], e=R[12]; fk(cl); const S0=_dv[0].set(sd*X*h,Y*h,Z*h), up=smooth((_dv[1].subVectors(S0,P[cl]).applyQuaternion(t1.copy(q[3]).invert()).y/h+.05)/.35);   // S0: where the palm goes; an arm that is stretched past the head takes the shoulder with it
    q[cl].copy(q[3]).multiply(t1.setFromAxisAngle(_dvZ,sd*.42*up)); fk(cl+1); const S=P[cl+1], flat=1-smooth((Y-.01)/.16), F=_dv[2].subVectors(S0,S).normalize(); F.lerp(_dv[3].set(-sd*.12,0,1),flat*.92).normalize(); const N=_dv[4].set(-sd*.10,-1,.12*(1-flat)); N.addScaledVector(F,-N.dot(F)).normalize(); if(me&&D.hit) divTouch(p,D,t,S0,F,N); divHand(q[cl+3],sd,F,N);
    const W=_dv[5].copy(S0).addScaledVector(F,-B.hand*.5*h).addScaledVector(N,-.012*h), pole=divElbow(D,i,_dv[6].set(sd*lerp(1,.45,e),lerp(-.25,.9,e),lerp(-.1,-.6,e)),S,W), L1=B.len[cl+2]*h, L2=B.len[cl+3]*h, k=ik(S,W,L1,L2,pole); P[cl+2].set(k.B.x,k.B.y,k.B.z); P[cl+3].set(k.C.x,k.C.y,k.C.z);
    const ua=_dv[7].subVectors(P[cl+2],S), fo=_dv[1].subVectors(P[cl+3],P[cl+2]), al=_dv[11].subVectors(P[cl+3],S).normalize(), hn=_dv[3].crossVectors(pole,al); aimQ(q[cl+1],cl+1,ua,hn); aimQ(q[cl+2],cl+2,fo,hn); }
  for(let i=0;i<2;i++){ const sd=i?-1:1, th=i?18:14, o=sd===sg?13:17; fk(th); const H=P[th], A=_dv[0].set(sd*R[o]*h,R[o+1]*h,R[o+2]*h), d=_dv[1].subVectors(A,H).normalize(), pole=_dv[2].set(sd*lerp(.10,1.1,smooth((t-D.Ts-.24)/.16)*(1-smooth((t-D.Ts-.60)/.16))),d.z,-d.y), k=ik(H,A,B.len[th+1]*h,B.len[th+2]*h,pole); P[th+1].set(k.B.x,k.B.y,k.B.z); P[th+2].set(k.C.x,k.C.y,k.C.z);
    const ua=_dv[3].subVectors(P[th+1],H), fo=_dv[4].subVectors(P[th+2],P[th+1]), hn=_dv[5].crossVectors(pole,d); aimQ(q[th],th,ua,hn); aimQ(q[th+1],th+1,fo,hn); q[th+2].setFromAxisAngle(_dvY,sd*.14).multiply(rx(t1,divToe(off[th+3],P[th+2].y/h,R[o+3]))); q[th+3].copy(q[th+2]); }
  P[0].y-=p.rig.g.position.y; if(w<.999){ pos[0].lerp(P[0],w); for(let i=0;i<22;i++) Q[i].slerp(q[i],w); } else { pos[0].copy(P[0]); for(let i=0;i<22;i++) Q[i].copy(q[i]); }
  for(let i=1;i<22;i++) pos[i].copy(off[i]).multiplyScalar(h).applyQuaternion(Q[par[i]]).add(pos[par[i]]);
}
{ const f=tcKeep; tcKeep=function(p,pos,Q,dt){ const D=p.dv; if(D&&D.K&&p.fall>0){ const t=game.time-D.t0, w=smooth(t/DIV.in)*(1-smooth((t-D.Tu)/DIV.out)); if(w>0){ divPose(p,pos,Q,D,t,w); if(w>.3) for(let i=0;i<2;i++) humFingers(p.rig,i,'open',1-Math.exp(-dt*30),0,p.num); } } f(p,pos,Q,dt); }; }
{ const f=motAction; motAction=function(p,m){ const D=p.dv; if(!D||!(p.fall>0)) return f(p,m); m.fallD=0; const [a,b,r]=DIV.rise, t=game.time-D.t0-D.Tu; return {T:MOT.byTag.rise[0],f:clamp(a+Math.max(0,t)*30*r,a,b),mir:D.sd>0?1:0,k:'rise'}; }; }
const _dvE=[new THREE.Vector3(),new THREE.Vector3()];
function divElbow(D,i,to,S,W){   // which way the elbow points from the line between shoulder and hand (S, W): it turns there, it does not jump
  const a=_dvE[0].subVectors(W,S).normalize(), e=D.el||(D.el=[null,null]), dt=Math.min(.05,Math.max(0,game.time-(D.elT?.[i]??-9))); (D.elT||(D.elT=[-9,-9]))[i]=game.time; to.addScaledVector(a,-to.dot(a)); const l=to.length(), o=e[i]; if(!o){ e[i]=to.clone().normalize(); return to; } o.addScaledVector(a,-o.dot(a)); if(o.lengthSq()<1e-4) o.copy(to); o.normalize();
  if(l>.12){ to.divideScalar(l); const n=_dvE[1].crossVectors(o,to), w=Math.atan2(n.dot(a),o.dot(to)), m=16*dt*smooth(l/.5); o.applyAxisAngle(a,clamp(w,-m,m)); } return to.copy(o);
}
function divToe(o,y,a){   // how far the foot is tilted, so that its toes stay above the floor. y: how high the ankle is (body heights)
  const r=Math.hypot(o.y,o.z), c=(.016-y)/r; if(c<=-1) return a; const f=Math.PI-Math.atan2(o.z,o.y), m=Math.PI-Math.acos(clamp(c,-1,1)), d=a-f; return Math.abs(d)>=m?a:f+(d<0?-m:m);
}
const _dvt=Array.from({length:3},()=>new THREE.Vector3());
function divTouch(p,D,t,W,F,N){   // the hand that reaches goes to the ball itself, not to where it was thought to be, hits it, and swings on after it. W: where the palm goes, F the way the fingers point, N the way the palm looks
  const H=D.hit, u=t-H.T; let k=smooth((u+.23)/.19)*(1-smooth((u-.09)/.22)); if(!(k>0)||H.off||H.ux===undefined) return; const y=p.ryaw??p.yaw, c=Math.cos(y), n=Math.sin(y), px=p.rx??p.x, pz=p.rz??p.z, C=_dvt[0], U=_dvt[1], V=_dvt[2], q=H.done?game.time-H.done:0, B=H.done?H:blkSeen(game.ball); if(!H.done) k*=smooth((3.6-Math.hypot(B.x-px,B.z-pz))/.7); if(!(k>0)) return;
  U.set(H.ux*c-H.uz*n,-.10+.25*smooth(q/.08),H.ux*n+H.uz*c); N.lerp(V.set(U.x*.8,U.y-.35,U.z*.6+.35).normalize(),k*.85).normalize(); F.lerp(V.set(0,Math.max(0,N.z)*.8,1-Math.max(0,N.z)*.6),k*.8); F.addScaledVector(N,-F.dot(N)).normalize();
  if(!H.done||!H.c){ C.set((B.x-px)*c-(B.z-pz)*n,B.y,(B.x-px)*n+(B.z-pz)*c).addScaledVector(N,-(BALL_R+.004)); (H.c||(H.c=new THREE.Vector3())).copy(C); } else { const f=.27*smooth(q/.15+.12); C.copy(H.c); C.x+=U.x*f; C.y+=.4*f; C.z+=Math.max(-.35,U.z)*f; }   // the arm comes along with him, it does not stay behind where the ball was
  C.y=Math.max(C.y,.02); W.lerp(C,k);
}
// ---------- the way of it ----------
function divGo(p,k,x,z,v,o){   // he goes. x, z: which way; v: how fast he comes off the floor
  const G=p.rig.g.position.y, P=p.rig.p66&&p.rig.p66[1], y0=clamp(P?G+P.y:.5*p.h,.36*p.h,1.2*p.h), air=p.y>.02, vy=air?Math.min(0,p.vy):undefined, Tc=o&&o.Tc||(air?clamp((vy+Math.sqrt(vy*vy+19.62*(y0-.097*p.h)))/9.81,.22,.48):DIV.fall), Ts=Tc+Math.max(0,v*.94)/((o&&o.mu)||DIV.mu), D={k,t0:game.time,x,z,v,v0:Math.max(0,p.vx*x+p.vz*z),yaw:Math.atan2(x,z),h:p.h,y0,vy0:vy,Tc,Ts,sd:1,mu:DIV.mu,...o}; D.Tu=Math.max(Ts,Tc+.46)+.56; D.T=D.Tu+(DIV.rise[1]-DIV.rise[0])/30/DIV.rise[2]; divKeys(D,p.rig.B);
  p.dv=D; p.state='idle'; p.mv=null; if(!air){ p.y=0; p.vy=0; } p.ldT=0; p.ldV=null; p.bkD=null; p.kb=null; p.stumbleT=0; p.biteT=0; p.handUpT=0; p.contestT=-1; p.stg=null; p.box=null; p.jw=p.jw0=0; p.fall=D.T; p.fall0=p.fall+1; p.clF=1; p.clL=0; p.pax=p.paz=0; p.yawV=0; return D;
}
function divStep(p,dt){   // where he is: nothing holds him in the air, and then the floor does
  const D=p.dv, t=game.time-D.t0; let v; if(t<D.Tc) v=lerp(D.v0,D.v,smooth(t/.10)); else { if(!(D.vs>=0)) D.vs=D.v*.94; v=D.vs=Math.max(0,D.vs-D.mu*dt); }
  p.vx=D.x*v; p.vz=D.z*v; p.x+=p.vx*dt; p.z+=p.vz*dt; { const a=angDiff(p.yaw,D.yaw); p.yaw+=clamp(a,-9*dt,9*dt); } if(p.y>0||p.vy<0){ p.vy-=G*dt; p.y+=p.vy*dt; if(p.y<=0){ p.y=0; p.vy=0; } }
  if(D.hit&&D.hit.ux===undefined){ const M=divMate(p,D,game.ball); D.hit.ux=M?M.x:D.x; D.hit.uz=M?M.z:D.z; }   // he knows from the start where he wants to send it
  if(D.hit&&!D.hit.done&&!D.hit.off&&t>=D.hit.T-.004) divBat(p,D); if(input.bDown&&isUser(p)&&game.size>1){ if(game.numOpen>0){ game.numOpen=0; switchUser(); } else game.numOpen=4; }   // you need not wait until he is up to take over somebody else
  if(!D.bang&&t>=D.Tc-.015){ D.bang=true; claThud(clamp(.35+.09*D.v,0,.9),p.x+D.x*.4,.1,p.z+D.z*.4); if(isUser(p)) claBuzz(60); if(typeof camBump==='function') camBump(.30,p.x,p.z,D.x,D.z); }
  { const L=courtLen(); if(!p.inbounder&&(Math.abs(p.x)>7.25||p.z<.35||p.z>L-.35)) p.inbounder='back'; }   // over the line: he comes back when he is up (movePlayer)
}
{ const f=blkChase; blkChase=function(p){   // the man it was batted to has seen it coming and is on his way at once
  const b=game.ball, H=b.dvT; if(!H||H.to!==p||b.state!=='loose'||b.swT!==H.done||game.time-H.done>2.2||p.fall>0) return f(p); const W=blkRace(), i=p.race&&p.race.i; if(!(i>=0)||!W.n) return f(p); const dx=W.x[i]-p.x, dz=W.z[i]-p.z, d=Math.hypot(dx,dz)||1, left=Math.max(.05,(i+1)*CHS.h-(game.time-W.t)), run=5.3+p.a.speed*.016, jog=3.2+p.a.speed*.012, v=Math.max(0,d-.12)/left*1.3, D=p.desire; if(d<.15){ D.mag=0; D.sprint=false; return true; }
  D.x=dx/d; D.z=dz/d; D.sprint=v>jog*.9; D.mag=Math.min(1,v/(D.sprint?run:jog)); if(D.sprint) p.race.t=game.time; return true; }; }
const divMove=(p,dt)=>{ if(p.fall>0){ divStep(p,dt); return true; } p.dv=null; return false; };   // instead of running (movePlayer)
const _dvO={a:null,n:0,l:[]};
function divSits(){   // everybody who sits or stands so near to the lines that one can slide into him: where he is in the arena, and how far his legs and his camera reach around him (m)
  const A=typeof CROWD==='undefined'?[]:CROWD.all; if(_dvO.a!==A||_dvO.n!==A.length){ _dvO.a=A; _dvO.n=A.length; _dvO.l=A.filter(q=>Math.abs(q.v[0])<10&&q.v[2]>-2.6&&q.v[2]<30.6).map(q=>{ const z=q.v[2], e=z<0?1:z>28?-1:0; return {x:q.v[0],z:z+e*.35,r:e?.55:.40}; }); } return _dvO.l;
}
function divEnd(p,x,z,v,Tc){   // how hard he has to brake to lie still before the boards, the table, the stand of the basket and the photographers (m/s2). 0: he cannot
  const L=courtLen(), f=game.flip, e=f?-1:1, X=p.x*e, Z=f?L-p.z:p.z, ux=x*e, uz=z*e, R=1.15; let S=99; const to=(d,u,r)=>{ if(u>1e-3) S=Math.min(S,d/u-r); };   // d: how far it is to a line, u: how fast he comes nearer, r: what of him has to stay on this side: his hands, or only his middle
  to(9.3-X,ux,R); to(8.5+X,-ux,R); to(8.6-X,ux,0); to(8.0+X,-ux,0); to(Z+2.3,-uz,R); to((game.full?L+2.3:L-.2)-Z,uz,R);
  for(const [d,u] of [[Z,-uz],[game.full?L-Z:99,uz]]) if(u>1e-3){ const at=q=>Math.abs(X+ux*(d+q)/u); if(at(.75)<1.35) to(d+.75,u,R); to(d+(at(.7)>3.7?.70:1.1),u,0); }
  for(const o of divSits()){ const dx=o.x-X, dz=o.z-Z, a=dx*ux+dz*uz; if(a>0&&Math.abs(dx*uz-dz*ux)<o.r+.22) S=Math.min(S,a-R-o.r*.9); }
  const F=S-v*Tc, mu=v*v*.8836/(2*Math.max(F,.01)); return F<.2||mu>DIV.hard?0:Math.max(DIV.mu,mu);
}
function divRoom(p,x,z,v,Tc,T){   // is there anybody where he is going to slide? T: when he hits the ball: who stands behind that has time to see him come
  const mu=DIV.mu; for(const l of [game.players,game.refs||[]]) for(const o of l){ if(o===p||o.team>1&&!o.ref||o.onCourt===false) continue; const ox=o.x-p.x, oz=o.z-p.z; if(ox*ox+oz*oz>49) continue; for(let t=.06;t<Tc+.5;t+=.07){ const s=t<Tc?v*t:v*Tc+(v*.94-mu*.5*(t-Tc))*(t-Tc), q=Math.min(t,.5), X=ox+o.vx*q, Z=oz+o.vz*q, a=X*x+Z*z-s, b=Math.abs(X*z-Z*x), front=t<.16?.35:1.15; if(a>-.55&&a<front&&b<(t>T?.40:.52)) return false; } }
  return true;
}
const divFar=(h,T)=>lerp(.535,.590,clamp((T-.22)/.16,0,1))*h+BALL_R;   // how far in front of his middle the ball is when his palm meets it, T s after the take-off
function divPlan(p,hard){   // can he have his hand on it if he throws himself at it now? hard: the man you play, you want it
  const b=game.ball, W=blkRace(), B=DIV.ball, now=game.time, sp=Math.hypot(p.vx,p.vz); let best=null; for(let i=0;i<W.n;i++){ const T=(i+1)*CHS.h-(now-W.t); if(T<B.at[0]) continue; if(T>B.at[1]+(hard?.08:0)) break; const lo=T<.20?lerp(B.low[0],B.low[1],(T-.16)/.04):lerp(B.low[1],B.low[2],Math.min(1,(T-.20)/.16)); if(W.y[i]>(hard?Math.min(1.2,lo*1.1+.08):lo)) continue;
    const dx=W.x[i]-p.x, dz=W.z[i]-p.z, d=Math.hypot(dx,dz)||1, x=dx/d, z=dz/d, v0=p.vx*x+p.vz*z, v=(d-divFar(p.h,T)-.05*Math.max(0,v0))/(T-.05); if(v<B.v[0]-(hard?.7:0)||v>Math.min(B.v[1],Math.max(0,v0)+B.up+(hard?.8:0))||sp>1.5&&v0<B.turn*sp||Math.abs(angDiff(p.yaw,Math.atan2(x,z)))>.9) continue; const c=Math.abs(T-.34)+.05*Math.abs(v-v0); if(!best||c<best.c) best={c,T,x,z,v,i}; } return best;
}
function divMate(p,D,b){   // who gets it: near enough, nobody in between, and rather in front of him than behind
  const B=DIV.ball; let best=null, bs=-9; for(const m of teammates(p)){ if(m.onCourt===false||m.fall>0||m.y>.1||m.state!=='idle'||m.stumbleT>0) continue; const mx=m.x+m.vx*.35, mz=m.z+m.vz*.35, dx=mx-b.x, dz=mz-b.z, l=Math.hypot(dx,dz); if(l<B.mate[0]||l>B.mate[1]) continue; const x=dx/l, z=dz/l; let open=9; for(const o of opponents(p)){ if(o.fall>0) continue; const ox=o.x+o.vx*.25-b.x, oz=o.z+o.vz*.25-b.z, a=clamp(ox*x+oz*z,0,l), q=Math.hypot(ox-x*a,oz-z*a)+(a<.2?.35:0); open=Math.min(open,q); }
    const s=Math.min(open,2.2)*.8-Math.abs(l-4)*.14+(x*D.x+z*D.z)*.35-(open<B.room?2:0); if(s>bs){ bs=s; best={m,x,z,l,open}; } } return best;
}
function divBat(p,D){   // his hand is there. Is the ball?
  const b=game.ball, H=D.hit, C=Math.cos(p.yaw), S=Math.sin(p.yaw), dx=b.x-p.x, dz=b.z-p.z, f=dx*S+dz*C, s=dx*C-dz*S; if(b.state!=='loose'||b.y>1.25||f<.32*p.h||f>divFar(p.h,H.T)+.10||Math.abs(s)>.40){ if(game.time-D.t0>H.T+.09||b.state!=='loose') H.off=true; return; }
  const M=divMate(p,D,b), L=courtLen(); let x, z, l; if(M&&M.open>.5){ x=M.x; z=M.z; l=M.l; } else { let bm=null, bd=99; for(const m of teammates(p)){ if(m.fall>0) continue; const q=Math.hypot(m.x-b.x,m.z-b.z); if(q<bd){ bd=q; bm=m; } } x=(bm?bm.x-b.x:0)-b.x*.3; z=(bm?bm.z-b.z:0)+(L/2-b.z)*.1; l=Math.hypot(x,z)||1; x/=l; z/=l; l=Math.min(l,3.5); }
  const T=clamp(l/6.6,.46,1.05), v=l/T; H.done=game.time; H.x=b.x; H.y=Math.max(b.y,BALL_R); H.z=b.z; H.ux=x; H.uz=z; H.to=M&&M.m; H.open=M?M.open:-1; b.dvT=H; b.vx=x*v; b.vz=z*v; b.vy=clamp((1.0-H.y+4.905*T*T)/T,1.8,5.4); b.wx=z*6; b.wz=-x*6; b.wy=0; b.y=H.y; b.state='loose'; b.lastTeam=p.team; b.tipT=game.time; b.swT=game.time; CHS.t=-9; game.landT=0;
  const P={x:b.x,y:b.y,z:b.z}; sSlap(P); sPoke(P); floatText(D.save?'飞身救球!!':'鱼跃扑抢!!',p.x,1.15,p.z,'#7dffb0',22); game.cheer=Math.max(game.cheer,p.team===0?1.5:.7); game.cheerT=p.team; if(typeof flowHit==='function') flowHit(.25,b.x,b.z,x,z); p.sta=Math.max(0,p.sta-4);
}
function divSee(p){   // what happens to this ball if nobody throws himself at it: when he, a man of his, one of the others has it on his feet, and when it is over the line (s from now)
  const W=blkRace(), b=game.ball, e=game.time-W.t, u=game.user, o=_dvS; o.me=p.race&&p.race.i>=0?p.race.T-e:9; o.own=9; o.foe=9; for(const q of W.who[p.team]) if(q!==p&&q.race.i>=0) o.own=Math.min(o.own,q.race.T-e); for(const q of W.who[1-p.team]) if(q.race.i>=0) o.foe=Math.min(o.foe,q.race.T-e);
  if(u&&!game.auto&&isUser(u)&&!(u.fall>0)) for(let i=0;i<W.n;i++) if(blkGoT(u,W.x[i],W.z[i])<(i+1)*CHS.h-e){ const k=u.team===p.team?'own':'foe'; o[k]=Math.min(o[k],(i+1)*CHS.h-e); break; } o.out=W.n<CHS.N?(W.n+1)*CHS.h-e:9; return o;
}
const _dvS={me:9,own:9,foe:9,out:9};
function divTry(p){   // a man the computer plays, on his way to a loose ball
  const b=game.ball, now=game.time, B=DIV.ball; if(!DIV.on||b.state!=='loose'||b.y>1.4||game.mode!=='game'||game.size<2||p.state!=='idle'||p.y>.02||p.stumbleT>0||p.biteT>0||p.screenedT>0||p.box||p.fall>0||p.stf||now<(p.dvL||0)&&p.dvL<now+1||(game.user&&game.user!==p&&game.user.team===p.team&&game.user.dvW>now&&isUser(game.user))||now-(p.dvA??-99)<B.cool[0]&&now>=p.dvA||now-DIV.last<B.cool[1]&&now>=DIV.last||p.sta<12||game.jb||game.shotFoul||game.over||game.inb||game.ft) return false; p.dvL=now+.035;
  const Q=divPlan(p,false); if(!Q) return false; const S=divSee(p), save=S.out<Math.min(S.me,S.own)&&Q.T<S.out-.01, race=S.me>Q.T+B.win[0]&&S.foe<S.me+B.win[1]&&S.foe>Q.T+.02; if(!save&&!race||S.own<Q.T+.16) return false;
  if(p.dvK!==b.tipT){ p.dvK=b.tipT; p.dvR=Math.random(); } if(p.dvR>(save?.95:B.p[0]+(p.a.def-60)*B.p[1])) return false; const mu=divEnd(p,Q.x,Q.z,Q.v,DIV.fall); if(!mu||!divRoom(p,Q.x,Q.z,Q.v,DIV.fall,Q.T)) return false; divAt4(p,Q,save,mu); return true;
}
function divAt4(p,Q,save,mu){ const b=game.ball, C=Math.cos(Math.atan2(Q.x,Q.z)), S=Math.sin(Math.atan2(Q.x,Q.z)), cross=b.vx*C-b.vz*S; divGo(p,'ball',Q.x,Q.z,Q.v,{hit:{T:Q.T},mu,sd:Math.abs(cross)>.8?Math.sign(cross):Math.random()<.5?1:-1,save}); p.dvA=DIV.last=game.time; }
function divLow(p){   // the ball rolls or hops about in front of him, so low that he has to go down for it
  const b=game.ball, W=CHS; if(!DIV.on||b.state!=='loose'||b.y>1.1||game.mode!=='game'||game.size<2||game.jb||game.shotFoul||game.inb||game.ft||game.over||game.time-(b.tipT||-9)<.1) return false; const d=Math.hypot(b.x-p.x,b.z-p.z); if(d>DIV.mine[0]||p.fall>0) return false; blkRace(); const k=Math.max(0,Math.floor((game.time-W.t)/W.h)), e=Math.min(W.n,k+8); if(e<=k) return false; for(let i=k;i<e;i++) if(W.y[i]>1.05) return false; return true;
}
const _dvU={p:null,t:-9};
function divSay(p){ const b=game.ball, now=game.time; if(divLow(p)){ _dvU.p=p; _dvU.t=now; return true; } return _dvU.p===p&&now>=_dvU.t&&now-_dvU.t<.4&&b.state==='loose'&&b.y<1.7&&!(p.fall>0); }   // what the button says: it does not change back at every hop of the ball
function divUser(p,press){   // the man you play: then the button for a jump sends him down after it. Pressed too early it is kept until he can, and he runs there meanwhile; when somebody else will have it before him he stays on his feet. true: the button has done its work
  const now=game.time; if(press&&divSay(p)) p.dvW=now+DIV.mine[1]; if(!(p.dvW>now&&p.dvW<now+1)) return false; if(!divSay(p)||p.state!=='idle'){ p.dvW=0; return false; } if(p.y>.02||p.stumbleT>0||p.biteT>0) return true;
  const Q=divPlan(p,true), mu=Q&&divEnd(p,Q.x,Q.z,Q.v,DIV.fall), S=mu&&divSee(p); if(mu&&Math.min(S.own,S.foe)>Q.T-.04&&!game.players.some(q=>q!==p&&q.fall>0&&q.dv&&q.dv.hit&&!q.dv.hit.done&&!q.dv.hit.off&&q.dv.t0+q.dv.hit.T<now+Q.T+.1)){ p.dvW=0; divAt4(p,Q,S.out<9&&Q.T<S.out,mu); return true; }
  const W=blkRace(), e=now-W.t; let i=0; while(i<W.n-1&&blkGoT(p,W.x[i],W.z[i])>(i+1)*W.h-e) i++; const dx=W.x[i]-p.x, dz=W.z[i]-p.z, d=Math.hypot(dx,dz)||1, D=p.desire; if(input.mag>.3&&(D.x*dx+D.z*dz)/d<.2) return true; D.x=dx/d; D.z=dz/d; D.mag=1; D.sprint=d>.8; return true;   // unless your thumb pulls the other way
}
function divAll(){   // once per step of the rules: who has flown at a shooter so fast that his legs cannot catch him
  const F=DIV.fly; if(!DIV.on||game.mode!=='game') return; for(const p of game.players){ const D=p.bkD; if(!D||D.dv||p.state!=='jump'||!(p.vy<0)||p.y>F.y||p.fall>0||claTossed(p)) continue; D.dv=true; const v=Math.hypot(p.vx,p.vz); if(v<F.v[0]||Math.random()>lerp(F.p[0],F.p[1],clamp((v-F.v[0])/(F.v[1]-F.v[0]),0,1))) continue; const x=p.vx/v, z=p.vz/v; if(Math.abs(angDiff(p.yaw,Math.atan2(x,z)))>.9||!divRoom(p,x,z,v,.30,9)) continue; const mu=divEnd(p,x,z,v,.30); if(!mu) continue; divGo(p,'fly',x,z,v,{mu,sd:p.bkS>0?1:-1}); p.dvA=game.time; }
}
{ const f=pbStep; pbStep=function(dt){ f(dt); divAll(); }; }
{ const f=blkFlip; blkFlip=function(p){ f(p); const D=p.dv, H=D&&D.hit; if(!D) return; D.x=-D.x; D.z=-D.z; D.yaw+=Math.PI; if(!H) return; if(H.done){ H.x=-H.x; H.z=courtLen()-H.z; } if(H.ux!==undefined){ H.ux=-H.ux; H.uz=-H.uz; } }; }   // the ends change while he slides (flipWorld)
