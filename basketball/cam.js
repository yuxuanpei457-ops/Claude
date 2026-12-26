// The operator of the game camera. camFrame (index.html) says what has to be in the picture; here it is decided how the picture gets there, and what a blow on the floor does to it.
// A good operator is not noticed: he leaves the lens alone while everybody who matters is in the picture, he opens it early and closes it slowly, and no move starts or stops with a jerk.
// Then a blow is felt: a slam, two bodies meeting, a heavy landing. The stand gives way once and swings back. It starts from rest, so nothing jumps.
'use strict';
const OPR={
  pan:[3.3,2.5],          // how fast he follows, on the whole floor and on half of it (rad/s)
  open:4.5,close:1.6,     // the lens: when somebody would be cut off, and back in
  swift:.38,far:.8,       // how much of it a second it opens at most, and how much faster the more there is to go: after a pass to a man below the picture he tilts down with the ball first, and only then the lens brings the basket back in
  wait:1.1,slack:[.07,.14],rate:.11,more:.10,go:.42,   // s that he waits before he closes it again, and only if the picture is at least this share too wide (while the man with the ball moves, while he stands); how much of it a second he closes it, opens it for a man who is not in the play, closes it when the ball goes to the basket
  play:[.40,.90],         // how much of the room round the men he lets them use up before he pans (the same two): 0 always in the middle, 1 only when somebody touches the edge. When the man with the ball stands still, the picture does too
  zone:[.50,.36],         // but the ball stays in the middle of the picture, never further out to the left and to the right than this: there are the thumbs
  wide:.98,               // a little less room at the edges than CAMFIT asks for: he is late less often now
  calm:false};            // the phone asks for less motion: no blows
try{ OPR.calm=matchMedia('(prefers-reduced-motion: reduce)').matches; }catch(_){}

// Three times the same lag in a row: place, speed and acceleration all go on where they were, whatever happens to the target. to: the target, w: how fast (as quick as a critically damped spring of that w)
function camSpring(k,to,w,dt){
  const V=camS.v||(camS.v={}), S=V[k]||(V[k]=[0,0]); if(!(dt<.5)){ camS[k]=to; S[0]=S[1]=0; return; } w*=1.5;
  const a=camS[k]-to, b=S[0]+w*a, c=(S[1]+2*w*b-w*w*a)/2, e=Math.exp(-w*dt), p=a+dt*(b+dt*c), q=b+2*dt*c; camS[k]=to+e*p; S[0]=e*(q-w*p); S[1]=e*(2*c-2*w*q+w*w*p);
}
function camSpring2(k,to,w,dt){   // twice only: the camera behind the attack is so close to its man that it must not fall back
  const V=camS.v||(camS.v={}), S=V[k]||(V[k]=[0,0]); S[1]=0; if(!(dt<.5)){ camS[k]=to; S[0]=0; return; } const q=camS[k]-to, j=S[0]+q*w, e=Math.exp(-w*dt); S[0]=e*(S[0]-j*w*dt); camS[k]=to+e*(q+j*dt);
}

// A: what camFrame wants. k: the edges (left, right, bottom, top) round those without whom there is no picture, the ball, the man who has it, yours, the basket; zk: the lens they need. e, z: the same with everybody else who fits.
// X: play is stopped, he goes for one man; or somebody goes up to dunk (camSlam)
function camAim(A,C,aspect,dt,snap,fx,X){
  const O=OPR, D=C.dist, T=Math.tan(C.hfov*Math.PI/360), Tv=T/aspect, S=camS, lens=z=>clamp(z*O.wide,C.zoom,C.zmaxout||1.22), must=X?A.z:lens(A.zk), need=X?A.z:Math.max(must,lens(A.z)), go=X?0:S.go||0, h=game.ball.holder, st=S.st=snap||S.st===undefined?0:lerp(S.st,h&&Math.hypot(h.vx,h.vz)<.8?1:0,1-Math.exp(-dt*3)), play=lerp(...O.play,st), slack=lerp(...O.slack,st);
  if(snap||X||S.zw===undefined){ S.zw=need; S.zt=0; S.zc=false; }
  else if(must>=S.zw){ S.zw=Math.min(must,S.zw*(1+O.swift*(1+O.far*(must/S.zw-1))*dt)); S.zt=0; S.zc=false; }   // at once for those who have to be seen, but never with a rush; in his own time for the others
  else if(need>S.zw){ S.zw=Math.min(need,S.zw*(1+O.more*dt)); S.zt=0; S.zc=false; }
  else { S.zt+=dt; const k=smooth(go*1.4); if(need<S.zw*(1-slack*(1-k))) S.zc=true; else if(need>=S.zw*.999) S.zc=false; if(S.zc&&S.zt>O.wait*(1-k)) S.zw=Math.max(need,S.zw*(1-lerp(O.rate,O.go,k)*dt)); }   // close late and slowly; but on the way to the basket he goes in with the man
  const own=X?0:smooth((must/S.zw-1)/.3), aim=(i,l,r,t,p)=>{ const a=A.e[i], b=A.e[i+1], c=(a+b)/2+(l-r)/2*t, free=Math.max(0,(l+r)*t-(b-a))/2*play; let x=Math.sign(c)*Math.max(0,Math.abs(c)-free); if(p!==undefined&&Math.abs(p)<9) x=clamp(x,p-O.zone[1]*t,p+O.zone[0]*t); const lo=A.k[i+1]-r*t, hi=A.k[i]+l*t; if(lo<hi) return clamp(x,lo,hi); const p0=A.f[i+1]-r*t, p1=A.f[i]+l*t, m=(lo+hi)/2; return lerp(m,p0<p1?clamp(m,p0,p1):(p0+p1)/2,own); };   // not enough room yet: the ball and its man come first (A.f), and the basket comes back in while the lens opens (own: as long as it does)
  const x=X?A.x:aim(0,CAMFIT.l,CAMFIT.r,T*S.zw,A.at), y=X?A.y:aim(2,CAMFIT.b,CAMFIT.t,Tv*S.zw), K=X&&A.K;
  const q=snap?1:S.hurry=lerp(S.hurry||1,1+(game.time-S.slip<.9?.4:2.2)*clamp((A.out||0)*5,0,1),1-Math.exp(-dt*6)), w=K?K.w:(X?2.7:O.pan[game.full?0:1])*q;
  camSpring('fz',clamp(S.fz-x*D,1.5,26.5),w,dt); camSpring('fx',clamp(fx*.22,-1.6,1.6),w,dt); camSpring('ty',clamp(S.ty+y*D,-2.4,3.4),w,dt); camSpring('zm',S.zw,K?K.w:S.zw>S.zm?O.open*q:X?3:O.close,dt);
}

// ---------- a dunk ----------
// He sees it coming when the man gathers. So he pans and closes in with him, and he is there when the ball goes through: the ring a third of the way in from the middle, everything from the floor to the top of the board, and the man as large as that allows. Then he keeps still until the man is down again: what moves now is the ring and the stand under the blow.
const SLM={ring:.30,near:.74,t:.92,b:.88,on:3.1,w:[2.7,4.6],stay:.2};   // ring: how far from the middle it stands (half the picture is 1); near: how much closer he comes at most; t, b: how much of the upper and of the lower half he fills; on, w: how fast he goes: so that he is there in time; stay: s after the landing. After a miss (slip) he goes back to the others without a rush
function camSlam(){   // the dunk that is on, or null
  const b=game.ball, h=b.holder, r=b.state==='pass'&&b.passType==='oop'?b.passTo:null, p=h&&h.state==='dunk'&&!h.released?h:r&&r.oop&&r.oop.dk?r:null, K=camS.slam;
  if(p){ if(!K||K.p!==p){ const left=r?r.oop.t0+r.oop.T+OOP.ts-game.time:p.dkT+p.dkF-p.t; camS.slam={p,zm:camS.zm,w:clamp(SLM.on/Math.max(.3,left),...SLM.w),t:0}; } }
  else if(K){ const q=K.p; if(q.released&&(b.scored||game.time-b.releaseT<.08)&&(q.state==='dunk'||q.y>.02)) K.t=game.time; else if(!b.scored||!(game.time-K.t<SLM.stay)){ camS.slam=null; if(!b.scored) camS.slip=game.time; } }   // it did not go in: he has to go with the ball
  return camS.slam||null;
}

// ---------- blows ----------
// The head of the camera on its stand: pitch, yaw, roll (rad) and the lens (share). Each is a weight on a spring: where it is, how fast it goes, the push still to come, swings a second, how soon they die away.
const BUMP={p:[0,0,0,4.4,.25],y:[0,0,0,3.4,.38],r:[0,0,0,3.7,.32],l:[0,0,0,1.4,.75],on:false,push:.028,lean:.085,ln:0,s:0,z:0,t:-9,dunk:null,at:-9,down:new Set()};   // push: s in which a blow gets through to the stand: two or three pictures, so that it is a push and not a jump; lean, ln: the same for a lean of the lens (camLean), and what of it is still to come. s, z, t: the last blow, its zoom and when; dunk, at, down: what has been felt already
// s: how hard, 1 is a slam through the ring (flowHit calls it; for a blow that should not hold up the game call it by itself). x, z: where on the floor (far from the ball nobody films it), dx, dz: which way the blow goes; without them it goes straight down
// zoom: for the few blows that are worth it the picture also jumps nearer, by this share (.08: eight hundredths), there after an eighth of a second and back within .6 s
function camBump(s,x,z,dx,dz,zoom=0){
  const b=game.ball; if(OPR.calm||!b||game.mode!=='game'&&game.mode!=='practice'||INTRO.t<INTRO.T||!(s>0)) return; if(x!==undefined){ const n=1-smooth((Math.hypot(x-b.x,z-b.z)-3)/4); s*=n; zoom*=n; } const B=BUMP, same=game.time-B.t<.09, os=same?B.s:0, oz=same?B.z:0;
  if(s<os+.04&&zoom<=oz) return; B.t=game.time; B.s=Math.max(s,os); B.z=Math.max(zoom,oz); s=B.s-os; zoom=B.z-oz;   // the same blow told twice is one blow
  const f=game.flip?-1:1, R=camS.R, l=dx===undefined?0:Math.hypot(dx,dz)||0, side=l?f*(dx*R.x+dz*R.z)/Math.max(l,1e-3):0, k=camera3.fov*Math.PI/180;   // in shares of the height of the picture, so that it looks the same through a long lens
  B.p[2]-=k*s*(l?.24:.66); B.y[2]-=k*s*side*.62; B.r[2]+=s*(l?-side*.05:.04*(b.x<0?-1:1)); B.l[2]-=s*.42+zoom*21; B.on=true;
}
function bumpStep(dt){   // the swing itself is worked out exactly, so it is the same at 30 and at 120 pictures a second
  const B=BUMP; if(!B.on) return; let go=Math.abs(B.ln)>1e-4; const h=1-Math.exp(-dt/B.push), g=1-Math.exp(-dt/B.lean), q=B.ln*g; B.ln-=q; B.l[1]+=q;
  for(const k of ['p','y','r','l']){ const S=B[k], w=S[3]*2*Math.PI, d=S[4]*w, u=w*Math.sqrt(1-S[4]*S[4]), e=Math.exp(-d*dt), c=Math.cos(u*dt), n=Math.sin(u*dt), x=S[0], v=S[1]+S[2]*h; S[2]*=1-h; S[0]=e*(x*c+(v+d*x)/u*n); S[1]=e*(v*c-(d*v+w*w*x)/u*n); if(Math.abs(S[0])+(Math.abs(S[1])+Math.abs(S[2]))/w>2e-5) go=true; }
  if(!go) bumpClear();
}
function bumpClear(){ for(const k of ['p','y','r','l']) BUMP[k][0]=BUMP[k][1]=BUMP[k][2]=0; BUMP.ln=0; BUMP.on=false; }
// No blow, only the lens: it leans in by this share with a man who takes off, and is back within half a second. The push comes on three times as slowly as a blow, so nothing in the picture starts with a jerk, and the stand does not move at all
function camLean(z){ const b=game.ball; if(OPR.calm||!b||game.mode!=='game'&&game.mode!=='practice'||INTRO.t<INTRO.T) return; BUMP.ln-=z*21; BUMP.on=true; }

// A man running at the basket: the camera comes a little nearer and lower (go: 0 to 1). The slam itself comes from flowHit; the landing after it, a blocked shot and a man on his back are noticed here.
const CAMDUNK=1.75;   // a man who goes up to dunk is worth more than a lay-up: closer still, and from lower down
function camDrive(dt){
  const B=BUMP, b=game.ball, h=b.holder, up=p=>p.state==='dunk'||p.state==='layup', run=camS.slam?CAMDUNK:game.mode==='game'&&b.state!=='dead'&&!INTRO.run?h?h.state==='dunk'?CAMDUNK:up(h)?1:(game.full?1:.7)*smooth((-h.vz-2.4)/2.2):b.state==='pass'&&b.passType==='oop'?CAMDUNK*smooth((game.time-b.passT)/.4):0:0;
  if(camS.go===undefined||dt>=.5){ camS.go=0; camS.slam=null; camS.slip=-9; camSpring('go',0,1,9); B.dunk=null; B.at=game.time; B.down.clear(); B.arm=false; B.fs=0; B.fsP=null; bumpClear(); return; }
  camSpring('go',run,run>camS.go?3.4:1.5,dt); if(game.paused) return; bumpStep(dt/Math.max(.1,HIT.s));   // the stand swings on in real time while the blow holds up the game
  if(B.dunk&&B.dunk.landT>.2){ camBump(.36); B.dunk=null; }   // and down he comes
  { const F=h&&h.state==='idle'&&h.firstStep>0?h.firstStep:0; if(F>(B.fs||0)+.1||F>0&&h!==B.fsP) B.arm=true; else if(!F) B.arm=false; B.fs=F; B.fsP=h; if(B.arm&&Math.hypot(h.vx,h.vz)>3.4){ B.arm=false; camLean(.02); } }   // the first step out of a move, once he really goes
  for(const p of game.players){ if(p.state==='dunk'&&p.released) B.dunk=p; const k=p.bk; if(k&&k.at>B.at){ B.at=k.at; camBump(.42,b.x,b.z,k.dx||0,k.dz||0); }
    if(!(p.fall>0)) B.down.delete(p); else if(!B.down.has(p)&&(p.fall0||p.fall)-p.fall>.24){ B.down.add(p); camBump(.36,p.x,p.z); } }
}
function camShake(){ const B=BUMP; if(!B.on) return; camera3.rotateX(B.p[0]); camera3.rotateY(B.y[0]); camera3.rotateZ(B.r[0]); camera3.fov*=1+B.l[0]; camera3.updateProjectionMatrix(); camera3.updateMatrixWorld(); }

// ---------- the tip-off ----------
// Every game on the whole floor starts with this picture: two tall men, the ball between them, and behind them the lit hall up to its second tier. The camera stands low beside the court, the opening shot (introCam) ends there.
// Shortly before the referee lets go it opens and looks up, so that the top of the ball's flight, the moment to press, stands free below the score. With the tap it rises to its place over the court.
// at: where it stands (m from the middle: out to the side, up, along the court), slide: how far along the court it drifts meanwhile. near, wide: the lowest and the highest place (m over the middle of the court) in the picture before the toss and with the ball at its highest. from: when it opens (s, the toss comes at 1.5), w: how quickly; rise: s from the tap until the game camera has the picture; blur: how soft the stands are
const TIP={k:0,t:0,soft:null,at:[11.4,1.35,1.1],slide:.7,near:[-.20,3.35],wide:[-.16,4.64],from:1.15,w:5.2,rise:1.05,cut:2.3,blur:3.2}, _tpP=new THREE.Vector3(), _tpQ=new THREE.Vector3(), _tpR=new THREE.Vector3();
function tipCam(cam,dt){   // called once the game camera has found its place
  const C=TIP, J=game.jb, on=!!J&&!J.tipped&&game.mode==='game'&&game.camMode!=='behind', snap=!(dt<.5);
  if(on){ if(C.soft===null){ cutOff(); lastOff(); C.soft=GFX.soft; } if(C.k<1||snap){ C.k=1; C.t=0; if(snap) C.z=0; } } else if(!(C.k>0)) return; else { C.t+=snap?9:dt; const x=clamp(C.t/C.rise,0,1); C.k=game.mode!=='game'?0:1-x*x*x*(x*(x*6-15)+10); if(!(C.k>0)){ C.k=0; GFX.soft=C.soft; C.soft=null; return; } }
  if(on) camSpring('tw',J.tossed||J.t>C.from?1:0,C.w,snap?10:dt); C.z+=(1-C.z)*(1-Math.exp(-(snap||INTRO.t<INTRO.T?0:dt)*.8));
  const k=C.k, w=camS.tw, lo=lerp(C.near[0],C.wide[0],w), hi=lerp(C.near[1],C.wide[1],w), z=14+C.at[2]-C.slide*C.z, P=_tpP.set(C.at[0],C.at[1],z), Q=_tpQ.set(0,(lo+hi)/2,14), d=P.distanceTo(Q), T=(hi-lo)/2/d;
  cam.getWorldDirection(_tpR).multiplyScalar(cam.position.x/Math.max(.2,-_tpR.x)).add(cam.position); _tpR.lerp(Q,k); cam.fov=2*Math.atan(lerp(Math.tan(cam.fov*Math.PI/360),T,k))*180/Math.PI; cam.position.lerp(P,k); cam.lookAt(_tpR);
  GFX.near=lerp(GFX.near,C.cut,k); GFX.soft=lerp(C.soft,C.blur,k);
}

// ---------- the last shot ----------
// The horn has gone and the ball is still in the air, or it is the one that wins the game: the whole hall holds its breath. The operator closes in on the ball and the ring, the stands behind them get soft, and from the top of its flight the game goes slower, until the ball has dropped through or sprung away.
// ph: 1 it is on its way, 2 it is over and the picture stays for a moment; k: how far he has closed in (0 to 1), v: how fast, to: how far he wants to; s: how fast the game goes just now; t, dt: s on your watch; r, in: the shot that has been looked at, and whether it is going to drop; soft: how soft the stands were before; ball: how much he goes with the ball, less and less once it has dropped
// slow: at the slowest, dunk: the same for a man on his way up to the slam that wins it, from so many seconds before it (from); half: half the height of the picture at the ring (m), pad: how much room round the ball, up: the ring stands a little below the middle; hold: how long he stays on the net (s), max: longer than that nobody waits; blur: how soft the stands get, dark: how much the corners of the picture darken
const LAST={use:true,ph:0,k:0,v:0,to:0,s:1,t:0,dt:0,r:-1,in:false,soft:null,slow:.38,dunk:.5,from:.30,half:1.25,pad:.62,up:.16,hold:.75,max:4.5,blur:4.4,dark:.40,ball:1};
const _lsR=new THREE.Vector3(), _lsB=new THREE.Vector3(), _lsD=new THREE.Vector3(), _lsQ={};
function lastWins(p,n){   // do these points win the game? With four quarters: do they turn it, or level it, with the last seconds running
  const me=game.score[p.team]+n, you=game.score[1-p.team]; return game.full?game.quarter>=4&&game.gameClock<2.2&&me>=you&&me-n<=you:me>=21||game.sudden&&me-game.suddenBase[p.team]>=2;
}
function lastOne(){   // is the ball in the air one of those? After the horn any shot that still counts. Before it only one that is going to drop: nobody shall have to fight for a rebound in slow motion
  const L=LAST, b=game.ball, p=b&&b.shooter; if(!p||b.state!=='shot'||b.ftShot||b.scored||b.slam||game.over) return false; if(game.clockOut) return true; if(!lastWins(p,b.three?3:2)) return false;
  if(L.r!==b.releaseT){ L.r=b.releaseT; const q=_lsQ, ev={}; for(const k of ['x','y','z','vx','vy','vz','wx','wy','wz']) q[k]=b[k]||0; for(let i=0;i<620&&!ev.through&&q.y>2.3;i++) ballStep(q,PHYS_DT,ev); L.in=!!ev.through; } return L.in||b.green;
}
function lastSlow(dt){   // dt: seconds on your watch since the last picture. Gives back how fast the game goes on
  const L=LAST, b=game.ball, h=b&&b.holder; L.dt=dt; let to=1; if(!L.use||OPR.calm||game.mode!=='game'){ if(L.ph) lastOff(); return L.s=1; }
  if(!L.ph&&lastOne()){ L.ph=1; L.t=0; } if(L.ph){ L.t+=dt; if(L.ph===1){ const up=b.y>2.45&&Math.hypot(b.x-RIM.x,b.z-RIM.z)<.95; if(!lastOne()||b.touched&&!up||L.t>L.max){ L.ph=2; L.t=b.scored?0:L.hold-.15; } else if(b.vy<0||b.touched) to=L.slow; } }
  else if(h&&h.state==='dunk'&&!h.released&&h.jumped&&h.dkT+h.dkF-h.t<L.from&&lastWins(h,2)) to=L.dunk;
  const trip=tripSlow(dt); if(trip<to) to=trip; if(to===1&&L.s>.999) return L.s=1; return L.s+=(to-L.s)*(1-Math.exp(-dt/(to<L.s?trip<1?.05:.09:.14)));
}
function lastOff(){ const L=LAST; tripOff(); if(L.soft!==null){ GFX.soft=L.soft; L.soft=null; } L.ph=0; L.k=L.v=L.to=0; }   // whoever takes the picture over finds it as it was
function lastCam(cam,dt){   // from where he stands, with a longer lens
  const L=LAST; if(!L.ph) return; if(dt>=.5||game.mode!=='game'||CUT.on){ lastOff(); return; } const to=L.ph===1||L.t<L.hold?1:0, w=to?6.6:5; L.to+=(to-L.to)*(1-Math.exp(-L.dt*9)); const q=L.k-L.to, j=(L.v+w*q)*L.dt, e=Math.exp(-w*L.dt); L.v=(L.v-w*j)*e; L.k=L.to+(q+j)*e; if(!to&&L.k<.002){ lastOff(); return; }
  const b=game.ball, f=game.flip, A=W/H, R=_lsR.set(f?-RIM.x:RIM.x,RIM.y,f?28-RIM.z:RIM.z), bx=b.rx??b.x, bz=b.rz??b.z, B=_lsB.set(f?-bx:bx,b.ry??b.y,f?28-bz:bz).sub(R), D=_lsD.copy(R).sub(cam.position), d=D.length(); D.divideScalar(d);
  const l=Math.hypot(D.x,D.z)||1, rx=-D.z/l, rz=D.x/l, g=L.ball=L.ph===1?1:L.ball*Math.exp(-L.dt/.22), u=g*(B.x*rx+B.z*rz), v=g*(B.y>0?B.y:.5*(Math.exp(B.y/.5)-1)), six=(a,c,o)=>Math.pow(a**6+c**6+o**6,1/6), h=six(L.half,Math.abs(v)/2+L.pad,(Math.abs(u)/2+L.pad+.2)/A);   // the ball seen from the ring, to the right and up in his picture; one smooth size out of three
  { const t=L.soft===null?10:L.dt, w=L.ph===1?12:7; camSpring2('lu',u/2,w,t); camSpring2('lv',v/2+L.up*h,w,t); camSpring2('lh',h,w*.75,t); } R.x+=rx*camS.lu; R.z+=rz*camS.lu; R.y+=camS.lv; cam.getWorldDirection(D).lerp(R.sub(cam.position).normalize(),L.k); const T=Math.tan(cam.fov*Math.PI/360); cam.fov=2*Math.atan(T*Math.pow(camS.lh/d/T,L.k))*180/Math.PI;
  R.copy(cam.position).add(D); cam.up.set(0,1,0); cam.lookAt(R); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); if(L.soft===null) L.soft=GFX.soft; GFX.soft=lerp(L.soft,L.blur,L.k);
}

// ---------- a man dribbled off his feet ----------
// It happens once or twice in a game, and it is over in a third of a second. So the game slows down while he goes to the floor, the operator jumps in on the two of them and the stands behind them melt away; with the thud everything goes on as before.
// t: s on your watch since then, p, d: who has the ball, who falls; k: how far he has closed in (0 to 1), v: how fast; slow: how fast the game still goes, from, hold: from when until when (s; at first he only sways), after: how long the operator stays when the game runs on; half: half the height of the picture where they are (m), blur: how soft the stands get, dark: how much the corners darken
const TRIP={p:null,d:null,t:0,k:0,v:0,soft:null,slow:.30,from:.10,hold:.80,after:.16,half:1.72,blur:4.2,dark:.34};
function camTrip(p,d){   // told by the move that has done it (fireMove, index.html)
  const C=TRIP; if(OPR.calm||game.mode!=='game'||INTRO.t<INTRO.T||LAST.ph||C.p&&C.t<C.hold) return; C.p=p; C.d=d; C.t=0; tone('sine',88,34,.6,.26,0,null,.15,.01); noise('bandpass',620,.6,.5,.09,.22,0,null,.3); if(isUser(p)||isUser(d)) claBuzz(45);
}
function tripOff(){ const C=TRIP; C.p=C.d=null; C.k=C.v=0; if(C.soft!==null){ GFX.soft=C.soft; C.soft=null; } }
function tripSlow(dt){ const C=TRIP, u=game.auto?null:game.user; if(!C.p) return 1; C.t+=dt; if(C.t<C.hold&&(LAST.ph||u&&(u.state==='shoot'||u.state==='layup')&&!u.released)) C.t=C.hold; return C.t>C.from&&C.t<C.hold?C.slow:1; }   // while you time a shot of your own the clock is not touched
function tripCam(cam,dt){   // from where he stands, with a longer lens
  const C=TRIP, p=C.p, d=C.d; if(!p) return; if(dt>=.5||game.mode!=='game'||CUT.on||RP.on>1||LAST.ph){ tripOff(); return; } const s=game.paused?0:LAST.dt, to=C.t<C.hold+C.after?1:0, w=to?15:6.5, q=C.k-to, j=(C.v+w*q)*s, e=Math.exp(-w*s); C.v=(C.v-w*j)*e; C.k=to+(q+j)*e; if(!to&&C.k<.003){ tripOff(); return; }
  const f=game.flip, x=((p.rx??p.x)+(d.rx??d.x))/2, z=((p.rz??p.z)+(d.rz??d.z))/2, R=_lsR.set(f?-x:x,1.08,f?28-z:z).sub(cam.position), l=R.length(), D=cam.getWorldDirection(_lsD), T=Math.tan(cam.fov*Math.PI/360), h=Math.max(C.half,(Math.hypot(p.x-d.x,p.z-d.z)/2+1)*H/W);
  D.lerp(R.divideScalar(l),C.k); cam.fov=2*Math.atan(T*Math.pow(Math.min(1,h/l/T),C.k))*180/Math.PI; R.copy(cam.position).add(D); cam.up.set(0,1,0); cam.lookAt(R); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); if(C.soft===null) C.soft=GFX.soft; GFX.soft=lerp(C.soft,Math.max(C.soft,C.blur),C.k);
}

// ---------- free throws ----------
// Nobody moves, so the camera may leave its place: from behind the man at the line, as every big game shows it. He stands on one side, the ring before him on the other, the rest along the lane. The next ball is seen over
// his other shoulder; that cut also hides how the ball comes back into his hands. The last one belongs to the game's own camera as soon as it comes down: whoever goes up for the rebound has to see where he is.
const FTC={on:false,F:null,n:-1,s:1,t:0,p:0,v:0,soft:null,back:4.9,side:1.6,h:1.8,fov:37,in:.09,ring:.41,up:.045,top:.62,blur:2.4};   // back, side, h: where it stands (m from him), in: how much of that it comes nearer; ring: how far from the middle the ring stands (half the picture is 1), up: how far it looks up (rad), top: a ball in the air stays below this
function ftCam(cam,dt){
  const C=FTC, b=game.ball, F=game.ft||(C.on&&game.dead>.36&&!game.over?C.F:null), air=!!F&&b.state==='shot'&&b.ftShot; if(air&&F.left===1&&!F.keep&&b.vy<0) F.wide=true;   // when nobody may go for the ball, the picture stays a moment longer than the shot
  if(!F||F.wide||game.mode!=='game'||INTRO.t<INTRO.T){ if(C.on){ C.on=false; C.F=null; GFX.soft=C.soft; } return; }
  if(!C.on){ cutOff(); lastOff(); C.on=true; C.soft=GFX.soft; } const n=F.total-F.left; if(C.F!==F||game.ft&&F.nextT<=0&&C.n!==n){ C.F=F; C.n=n; C.s=n%2?-1:1; C.t=0; C.p=C.up; C.v=0; } if(dt>=.5||game.paused) dt=0; C.t+=dt;
  const k=C.back*(1-C.in*smooth(clamp(C.t/3.6,0,1))), x=C.s*C.side*k/C.back, z=6.15+k, T=Math.tan(C.fov*Math.PI/360), yaw=Math.atan2(RIM.x-x,z-RIM.z)-C.s*Math.atan(C.ring*T*W/H);   // from straight at the end line, to the right
  const el=air?Math.atan2(b.y-C.h,Math.hypot(b.x-x,b.z-z)):0, to=air?C.up+clamp(el-C.up-Math.atan(C.top*T),0,.3):C.up, w=7, q=C.p-to, j=(C.v+w*q)*dt, e=Math.exp(-w*dt); C.v=(C.v-w*j)*e; C.p=to+(q+j)*e;
  const f=game.flip?-1:1, P=cutWorld(x,z,FTC.at||(FTC.at={})); cam.position.set(P.x,C.h,P.z); cam.lookAt(P.x+f*Math.sin(yaw)*10,C.h+Math.tan(C.p)*10,P.z-f*Math.cos(yaw)*10); cam.fov=C.fov; cam.aspect=W/H; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  if(F.o.meter) F.o.meter.side=-C.s; GFX.near=.1; GFX.clear=null; GFX.soft=C.blur;
}
