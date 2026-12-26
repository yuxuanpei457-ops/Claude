// ---------- rebounds ----------
// A missed shot is fought for in the air. Where the ball is going to be is worked out from its flight (it bounces off ring and board as the real one will), and everybody who goes for it looks for the
// highest point at which his own hands can meet it: he runs to that place, bends his knees in time and takes it off the top. Men of both teams choose nearly the same place, so their bodies meet up there
// (clash.js). Before that a defender holds his man behind his back (boxOut in touch.js).
const RBD={jump:[.40,.0072,.68], wind:.14, hop:1.5, arms:.20, push:13, late:.10, near:.95, tip:[.42,.60], drift:2.3, held:[.50,.16], mate:.78, zone:.42, send:[.15,.012], with:1.35, meet:1.4, run:.05, legs:[[5.8,12,100],[7.4,13,140]], read:[.50,.40,.013], react:.16, same:.07, go:[1,2], lv:[.35,.6,1]};   // jump: how high a poor rebounder gets, more for each point, at most (m). wind: bending the knees (s). hop: the least he leaves the floor with (m/s). arms: until his hands are up. push: how hard he can change his speed while he bends (m/s2). late: how long after the first touch of the ring nobody knows yet where it goes. tip: how often it is only touched when another hand is there too, and how near that hand has to be. send: how often a man with 60 points runs in from outside, more for each point. with: this near to the place where another one goes up for it he goes up with him (m). meet: so far in front of the man who comes in his guard waits for him (m). legs: how he runs for the ball, attack and defence: like FORCE in index.html, he gives all he has (a defender has seen it coming, he is off sooner). read: so long before the ball is at the ring he begins to see from its flight where it will come off (s), and how much of it a man with 60 points sees, more for each point. react: so long after the release he sets off (s). same: a plan so much later than the man beside him has it is no plan (s). go: how many run in from outside in three-on-three and in five-on-five. lv: how well the computer's team reads the ball and how often it sends somebody in when you play against it (easy, normal, hard). run: who comes running in reads the ball so much later (s). mate: a man of his own this near who can have it sooner gets it alone (m). held: how much of his jump and how much later (s) for a man who has been boxed out. zone: nearer to the middle of the ring than this nobody may touch the ball while it is above it
const RBP={at:-9,n:0,dt:1/60,x:new Float32Array(150),y:new Float32Array(150),z:new Float32Array(150),hit:9e9};   // the way of the ball: where it will be every 1/60 s from at on. hit: when it touches ring or board for the first time
function rbTrace(){   // the ball's flight until it is down; landX, landZ: where it comes within reach of a man who stands
  const b=game.ball, P=RBP, s={x:b.x,y:b.y,z:b.z,vx:b.vx,vy:b.vy,vz:b.vz,wx:b.wx,wy:b.wy,wz:b.wz}, ev={}; let t=0, land=false; P.at=game.time; P.n=0; P.hit=b.touched?-9:9e9;
  for(let i=0;i<528;i++){ if(!(i&3)&&P.n<150){ const n=P.n++; P.x[n]=s.x; P.y[n]=s.y; P.z[n]=s.z; } ballStep(s,PHYS_DT,ev); t+=PHYS_DT; if(P.hit>1e9&&(ev.rim||ev.board)) P.hit=P.at+t; if(!land&&s.vy<0&&s.y<2.3){ land=true; b.landX=clamp(s.x,-7.2,7.2); b.landZ=clamp(s.z,.4,courtLen()-.5); } if(land&&s.y<1.1||ev.through) break; }
  P.in=!!ev.through; if(!land){ b.landX=clamp(s.x,-7.2,7.2); b.landZ=clamp(s.z,.4,courtLen()-.5); }
}
const rbOn=()=>{ const b=game.ball; return (b.state==='shot'||b.state==='loose')&&b.fromShot&&!b.scored&&!b.ftShot&&!RBP.in&&game.time-RBP.at<.4&&!(game.time-(b.swT??-9)<CHS.run); };   // a miss is on its way down (a ball that has been smashed away is chased in block.js)
const rbLegs=p=>{ const s=game.ball.shooter; return RBD.legs[p.team===(s?s.team:game.off)?0:1]; };
const rbLv=t=>t===1&&!game.auto?RBD.lv[game.diff??1]:1;
const rbHigh=p=>clamp(RBD.jump[0]+(p.a.reb-60)*RBD.jump[1],.34,RBD.jump[2])*(1-.18*tiredK(p,.55));   // how high he gets off the floor (m)
// Where and when he can have it: T (game.time), x, y, z of the ball, v: how hard he jumps (0: he stays on the floor), go: when he starts to bend his knees, sl: when he has to start running at the latest. Worked out once for every new look at the ball.
function rbPlan(p){
  let R=p.rb; if(!R) R=p.rb={at:-1,ok:false,T:0,x:0,y:0,z:0,v:0,w:0,go:0,sl:0,e:0,key:-1}; if(R.at===RBP.at) return R; const b=game.ball, P=RBP, now=game.time; R.at=P.at; R.ok=false; if(R.key!==b.releaseT){ R.key=b.releaseT; R.e=(Math.random()-.5)*.12*(1.4-p.a.reb*.008); }   // e: nobody times it perfectly
  const q=p.sealT>now?p.sealBy:null, held=!!q&&!(q.fall>0)&&Math.hypot(q.x-p.x,q.z-p.z)<1.15, top=p.h*1.33, J=rbHigh(p)*(held?RBD.held[0]:1), run=4.4+p.a.speed*.012, first=P.hit+RBD.late+(held?RBD.held[1]:0)+(rbSent(p)?RBD.run:0);   // held: somebody has had him behind his back until just now, he gets away later and not as high
  for(let k=1;k<P.n;k++){ const y=P.y[k], T=P.at+k*P.dt, t=T-now; if(t<.04||y>top+J-.03) continue; const x=P.x[k], z=P.z[k]; if(y>2.5&&Math.hypot(x-RIM.x,z-RIM.z)<RBD.zone+.03||Math.abs(x)>7.3||z<.2) continue;
    const up=y>p.h*1.08, need=Math.max(.03,y-top+.05), v=up?Math.max(RBD.hop,Math.sqrt(2*G*(need+.03))):0, rise=up?(v-Math.sqrt(Math.max(0,v*v-2*G*need)))/G:0, wind=need>.2?RBD.wind:RBD.wind*.86, tj=up?Math.max(RBD.arms,wind+rise):0; if(up&&T-tj<first) continue;
    const dx=x-p.x, dz=z-p.z, d=Math.hypot(dx,dz)||1e-3; let far=Math.max(0,d-.20); if(up){ const fl=tj-wind, k=1/(wind/2+fl); let ax=(dx-p.vx*wind/2)*k-p.vx, az=(dz-p.vz*wind/2)*k-p.vz; const l=Math.hypot(ax,az), m=RBD.push*wind; if(l>m){ ax*=m/l; az*=m/l; } let vx=p.vx+ax, vz=p.vz+az; const q=Math.hypot(vx,vz); if(q>RBD.drift){ vx*=RBD.drift/q; vz*=RBD.drift/q; } far=Math.max(0,Math.hypot(dx-(p.vx+vx)/2*wind-vx*fl,dz-(p.vz+vz)/2*wind-vz*fl)-.26); }   // as far as the jump itself carries him, with the speed he has now
    const v0=clamp((p.vx*dx+p.vz*dz)/d,-2,run), ta=(run-v0)/7, sa=(run+v0)/2*ta, tr=far<=0?0:far<sa?(Math.sqrt(v0*v0+14*far)-v0)/7:ta+(far-sa)/run;
    if(tr+tj>t) continue; R.ok=true; R.T=T; R.x=x; R.y=y; R.z=z; R.v=v; R.w=wind; R.go=T-tj+R.e; R.sl=now+t-tr-tj; break; }
  return R;
}
const rbMove=(p,dx,dz,stop)=>{ const d=Math.hypot(dx,dz)||1, v=Math.sqrt(9*Math.max(0,d-stop)), D=p.desire; D.x=dx/d; D.z=dz/d; D.sprint=v>3.4; D.mag=v<.5?0:Math.min(1,v/(D.sprint?6.4:4.1)); return true; };   // as fast as he can, but so that he can still stop there
function rbUp(p,R){   // up he goes: to the ball, so that his hands are there when it is
  if(p.state!=='idle'||p.y>0||p.stumbleT>0||p.fall>0) return false; const air=Math.max(.14,R.T-game.time-R.w*.5), dx=R.x-p.x-p.vx*R.w*.5, dz=R.z-p.z-p.vz*R.w*.5, d=Math.hypot(dx,dz)||1, s=Math.max(0,d-.14), k=Math.min(RBD.drift,s/air)/d;
  p.state='jump'; p.t=0; p.jumpKind='reb'; p.vy=0; p.jvy=R.v; drain(p,4.5); p.jv={x:dx*k,z:dz*k}; p.jvT=.14; p.jw=p.jw0=R.w; return true;
}
// Somebody of the other team is going up for it right beside him: he cannot get there first any more, but he goes up with him, puts his hands and his body in the way and is there if it is knocked on.
function rbWith(p,R){
  if(p.state!=='idle'||p.y>0||p.stumbleT>0||p.fall>0) return false; for(const q of opponents(p)){ if(q.state!=='jump'||q.jumpKind!=='reb'||q.fall>0||q.y>.22) continue; const S=q.rb; if(!S||!S.ok||S.T-game.time<.10||R.ok&&R.v>0&&R.T<S.T+RBD.same) continue; const dx=S.x-p.x, dz=S.z-p.z; if(Math.hypot(dx,dz)>RBD.with||isUser(p)&&rbAway(dx,dz)||teammates(p).some(m=>m.state==='jump'&&m.jumpKind==='reb'&&Math.hypot(m.x-p.x,m.z-p.z)<RBD.mate)) continue;
    const W=p.rw||(p.rw={}); W.w=RBD.wind*.86; W.v=Math.sqrt(2*G*rbHigh(p)*.72); W.x=S.x; W.z=S.z; W.T=game.time+W.w+W.v/G*.8; return rbUp(p,W); } return false;
}
// While the ball is on its way to the ring they all run in front of it, everybody to his own side of the ring, unless somebody has his back against them. From the flight a good rebounder sees a little earlier where it will come off.
function rbRun(p){
  const b=game.ball, L=dfLand(p), left=RBP.hit-game.time; let x=L.x, z=L.z; p.rbT=game.time; if(left<RBD.read[0]&&rbOn()){ const R=rbPlan(p); if(R.ok){ const w=smooth(1-left/RBD.read[0])*clamp(RBD.read[1]+(p.a.reb-60)*RBD.read[2],.25,.9)*rbLv(p.team); x+=(R.x-x)*w; z+=(R.z-z)*w; } }
  return rbMove(p,x-p.x,z-p.z,.1);
}
// The two of a team who can have it first go for it, and whoever is standing there anyway. True: he is busy with it.
function rbGo(p){
  const b=game.ball; if(b.state==='shot'&&b.fromShot&&!b.touched&&!b.ftShot&&RBP.hit-game.time>.08&&game.time-b.releaseT>=0&&!game.players.some(q=>q.box===p)&&(rbSent(p)||game.time-b.releaseT>RBD.react+.03*(p.idx||0)&&!tmBoards(p))) return rbRun(p);
  if(!rbOn()||!b.touched&&RBP.hit-game.time>.08||tmBoards(p)) return false; const R=rbPlan(p); if(rbWith(p,R)) return true; if(!R.ok) return false; p.rbT=game.time; const now=game.time; let first=9e9, rank=0, by=null; for(const q of game.players){ if(q.team>1||q.fall>0) continue; const S=rbPlan(q); if(!S.ok) continue; first=Math.min(first,S.T); if(q!==p&&q.team===p.team&&S.T<R.T-1e-6){ rank++; if(Math.hypot(q.x-p.x,q.z-p.z)<RBD.mate) by=q; } }
  const dx=R.x-p.x, dz=R.z-p.z, d=Math.hypot(dx,dz)||1; if(rank>1&&d>1.3) return false;
  { const u=game.user; if(u&&u!==p&&u.team===p.team&&isUser(u)&&u.state!=='shoot'){ const S=rbPlan(u); if(S.ok&&S.T<R.T+.30&&Math.hypot(S.x-u.x,S.z-u.z)<1.7) return rbMove(p,dx,dz,.95); } }   // the ball is yours if you are there: the men beside you stay an arm's length away
  if(by) return rbMove(p,dx,dz,RBD.mate+.1);   // two of one team do not go up through each other
  if(R.v>0&&now>=R.go&&(R.T<first+.30||d<RBD.near)&&d<1.9) return rbUp(p,R);
  return rbMove(p,dx,dz,R.v>0?.40:.12);
}
// They do not wait for the ball to leave his hand: as soon as he goes up for the shot the best rebounders of his team make for the ring (two in five-on-five, else one), and their guards with them. Who that is is settled once for every shot: whoever is near goes, from outside a man runs in the more often the better he rebounds.
function rbSend(h){ const val=q=>distHoop(q)-(q.a.reb-60)*.05; h.rbK=game.time; h.rbG=game.teams[h.team].filter(q=>q!==h&&!(q.fall>0)&&distHoop(q)<7.6&&(distHoop(q)<3.2||Math.random()<(RBD.send[0]+(q.a.reb-60)*RBD.send[1])*rbLv(q.team))).sort((a,c)=>val(a)-val(c)).slice(0,RBD.go[game.size>=5?1:0]); }
const rbSent=p=>{ const h=game.ball.shooter; return !!h&&!!h.rbG&&Math.abs(h.rbK-game.ball.releaseT)<.12&&h.rbG.includes(p); };   // is he one of those?
function rbEarly(p){
  const h=game.ball.holder; if(!h||h===p||h.state!=='shoot'||h.t<.10||h.pump||game.mode!=='game'||game.ft||game.inb||p.contestT>=0&&p.contestOn||distHoop(p)>7.8||distHoop(p)<1.3) return false; if(!(game.time-h.rbK<.1)) rbSend(h); h.rbK=game.time;
  const go=h.rbG, m=p.team===h.team?go.includes(p)&&p:go.find(q=>manOf(p)===q); if(!m||p.team!==h.team&&Math.hypot(p.x-h.x,p.z-h.z)<1.8) return false; if(p.team!==h.team&&dfInside(p,m)) return true; const l=distHoop(m)||1, k=(p.team===h.team?1.5:Math.min(l-.7,Math.max(1.2,l-RBD.meet)))/l, dx=RIM.x+(m.x-RIM.x)*k-p.x, dz=RIM.z+(m.z-RIM.z)*k-p.z, d=Math.hypot(dx,dz); if(d<.3) return false;
  p.rbT=game.time; return rbMove(p,dx,dz,.1);
}
const rbLeft=p=>{ if(!rbOn()) return tcDown(game.ball)-.42; const R=rbPlan(p); return R.ok?Math.min(R.go,R.sl)-game.time:tcDown(game.ball)-.42; };   // seconds until he has to let go of his man, run to the ball and jump
const rbRival=(p,r)=>{ const b=game.ball; let o=null; for(const q of opponents(p)){ if(!(q.y>.04)||q.state!=='jump'||q.fall>0) continue; const d=Math.hypot(b.x-q.x,b.z-q.z); if(d<r){ r=d; o=q; } } return o; };   // the man of the other team who is up there with him
// He has it: with somebody else's hands and body in the way that is worth more than a word.
function rbWord(p,t){ const o=p.y>.12&&rbRival(p,1.05); if(!o) return t; const k=clamp(.35+.3*p.y+.2*(game.time-(p.clashT??-9)<.6?1:0),.35,.8); claThud(k*.6,p.x,1.4,p.z); if(typeof camBump==='function') camBump(k*.5,p.x,p.z,0,-1); if(!(game.cheer>.9)){ game.cheer=.9; game.cheerT=p.team; } return t==='篮板'?'强抢篮板!':'强抢'+t+'!'; }
// Two hands at the ball at the same moment: now and then nobody gets hold of it and it is knocked on. True: that is what happened.
function rbTip(p){
  const b=game.ball; if(!b.fromShot||b.y<2.2||!(p.y>.1)||game.mode!=='game') return false; if(b.rbK!==b.releaseT){ b.rbK=b.releaseT; b.rbN=0; } if(b.rbN>1) return false;
  const o=rbRival(p,RBD.tip[1]); if(!o||b.y>o.h*1.33+o.y+.22||Math.random()>RBD.tip[0]+(o.a.reb-p.a.reb)*.006) return false;
  b.rbN++; b.state='loose'; b.tipT=game.time; b.touched=true; b.lastTeam=Math.random()<.5?p.team:o.team; b.vx=(b.x-(p.x+o.x)/2)*2+rand(-1.7,1.7); b.vz=(b.z-(p.z+o.z)/2)*2+rand(-.6,2); b.vy=rand(1.6,3.1); b.slam=false; game.landT=0; sPoke(); return true;
}
// The player you steer: where he runs is up to you, but when the ball comes down where he can get it, or the man beside him goes up for it, he goes up by himself, and the jump button takes him to it.
function rbUser(p,press){
  if(!rbOn()||game.mode!=='game'||p.state!=='idle') return false; const R=rbPlan(p); if(!press&&rbWith(p,R)) return true; if(!R.ok||!(R.v>0)) return false; const now=game.time, dx=R.x-p.x, dz=R.z-p.z, d=Math.hypot(dx,dz); if(press){ if(!(d<2&&R.go-now<.30&&rbUp(p,R))) return false; input.keepJ=0; return true; } return !rbAway(dx,dz)&&now>=R.go&&d<1.15&&rbUp(p,R);
}
const rbAway=(dx,dz)=>{ const d=Math.hypot(dx,dz); if(!(input.mag>.3)||d<.35) return false; const w=screenToWorld(input.jx,input.jz); return (w.x*dx+w.z*dz)/d<-.35; };   // his thumb pulls the other way
