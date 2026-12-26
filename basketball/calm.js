// Who has nothing to do stands still. People off the ball do not drift along with every movement of the ball: they stand and watch, see that their place is no longer good,
// take two or three decided steps to a better one, and stand again. The head follows the ball all the time, the feet only turn when the neck has had enough.
'use strict';
const CLM={on:true, face:true, guard:[.50,1.0], attack:.50, part:.4, brake:2.0, k:2.5, slow:.7, w:8.5, J:32, push:{attack:2.0,cut:4.2,guard:2.4,chase:4.6}, arrive:.15, lead:.30, run:[1.3,2.1], yaw:{attack:.54,help:.44,ball:.16}, keep:.45, slip:.5};
function calmRoom(p,d,sprint){   // how far (metres) his place may be away from him before it is worth a step; 0: he is needed and follows it at once
  const b=game.ball, h=b.holder||b.passTo; if(!CLM.on||!h||h===p||isUser(p)||p.screenSet||scrBusy(p)||laneLate(p)) return 0;
  if(p.team===game.off) return p.act||sprint&&d>1.2?0:CLM.attack;
  const m=manOf(p); if(!m||m===h||p.closeT>0||p.defRole==='ball'||sprint&&d>1.8) return 0;
  const L=Math.hypot(h.x-m.x,h.z-m.z), v=Math.hypot(m.vx,m.vz); return lerp(CLM.guard[0],CLM.guard[1],smooth((L-3)/4))*(1-.5*smooth((v-1.8)/1.6));   // his man runs: he stays closer
}
const _clP={x:0,z:0};
function calmPlace(p,tx,tz){   // his place, a little calmer: when his three seconds in the lane are nearly over he leaves it by the shortest way, and does not go straight back in unless he is needed
  const o=_clP, b=game.ball, h=b.holder||b.passTo; o.x=tx; o.z=tz; if(!CLM.on||!h||p.team>1||isUser(p)||game.mode!=='game') return o;
  if(p.team===game.off){ if(game.inb&&game.inb.team===p.team&&p.inbSpot&&b.state==='held'&&h!==p){ const k=Math.floor(game.time/2.7+p.idx*.37)%2; o.x=clamp(p.inbSpot.x+(k?.9:-.9),-7.1,7.1); o.z=clamp(p.inbSpot.z+(k?-.6:.6),.6,courtLen()-.6); } return o; }   // the ball comes in from outside: he gets free with one or two decided moves, he does not dance from one foot to the other
  const E=p.clE||(p.clE={t:-9,s:1,top:false}), now=game.time, out=(p.lane3D||0)>1.7&&Math.abs(Math.abs(tx)-3.1)<1e-6; if(E.t>now) E.t=-9;
  if(out){ if(now-E.t>.5){ const m=manOf(p), c=s=>Math.abs(p.x-s*2.72)-(m&&m.x*s>0?.7:0); E.s=c(1)<c(-1)?1:-1; E.top=6.0-p.z<c(E.s)-.3; } E.t=now; }
  else { const l=distHoop(h)||1; if(now-E.t>1.9||p.defRole==='ball'||manOf(p)===h||l<4.8||((RIM.x-h.x)*h.vx+(RIM.z-h.z)*h.vz)/l>2.4||Math.abs(tx)>2.7||tz>6) return o; }
  if(E.top){ o.x=clamp(out?p.x:tx,-2.4,2.4); o.z=6.05; } else { o.x=E.s*2.72; o.z=Math.max(tz,2); } return o;
}
function calmGo(p,d,dx,dz,tv,sprint){   // null: he follows his place as before; false: he stands; true: he goes there
  const C=p.calm||(p.calm={go:false,on:false,near:.15}), r=calmRoom(p,d,sprint); C.on=r>0; if(!C.on){ C.go=true; return null; } C.near=p.team===game.off?CLM.arrive:Math.max(CLM.arrive,r*CLM.part);
  const T=p.goTo; if(C.go){ if(d<C.near&&tv<CLM.run[1]) C.go=false; } else if(Math.max(d,Math.hypot(dx+T.vx*CLM.lead,dz+T.vz*CLM.lead))>r) C.go=true;
  return C.go;
}
function moveBand(p){   // how quickly the push of his legs builds up: [per second, how suddenly]. A man who only shifts his place does it in two quick steps
  const n=isUser(p)?0:p.team!==game.off&&manOf(p)===game.ball.holder||game.ball.holder===p||scrBusy(p)||dfHur(p)?1:2, C=p.calm; const o=_clB; if(calmHot(p)){ o[0]=MOVE.w[1]; o[1]=MOVE.J[1]; } else if(n&&dfHot(p)){ o[0]=DF.w; o[1]=DF.J; } else if(n===2&&C&&C.on&&p.state==='idle'&&game.ball.state!=='dead'){ o[0]=CLM.w; o[1]=CLM.J; } else { o[0]=MOVE.w[n]; o[1]=MOVE.J[n]; } return o;
}
const _clB=[0,0];
// Who shakes his guard off or cuts to the ring does not stroll there. He stands and watches, bursts away with all his legs have, stops hard and comes back out for the ball: it is the change of pace that frees him, and his guard has to go along just as hard.
// push: how hard he pushes himself off (m/s2); brake, k: how late he slows down for the place he runs to (m/s2, per second); out: so long he hurries back out (s); every: seconds from one shake to the next
const CUTS={push:7,brake:6.5,k:4.5,out:1.5,every:[4.5,9]};
function calmHot(p){ const l=(p.popT||0)-game.time; return !isUser(p)&&p.team===game.off&&game.mode==='game'&&game.ball.holder!==p&&(p.act?p.act.k!=='swap':l>0&&l<2); }
function calmPush(p,A){   // how hard a man off the ball pushes himself off and stops himself: a walk to a better place is no sprint. Who cuts, closes out or has lost his man gives all he has
  const h=game.ball.holder||game.ball.passTo, P=CLM.push; if(!CLM.on||isUser(p)||p.ref||p.team>1||h===p||game.mode!=='game'||laneLate(p)||scrBusy(p)) return A;
  if(p.team===game.off) return calmHot(p)?Math.max(A,CUTS.push):Math.min(A,p.desire.sprint||p.act?P.cut:P.attack); const m=manOf(p); if(m===h||p.defRole==='ball'||p.closeT>0||m&&calmHot(m)&&Math.hypot(m.x-p.x,m.z-p.z)<4) return A; const C=p.calm; return Math.min(A,p.desire.sprint&&!(C&&C.on)?P.chase:P.guard);
}
// Which way his chest points, off the ball. Nobody turns his whole body with every change of speed: for a step or two he keeps looking the way he looks and shuffles; for a longer way he turns once, runs, and turns
// back to the ball when he gets there. Who helps in defence stands half open, one shoulder to the ball and one to his man, and never turns his back on the ball. Everybody sees a pass or a shot a little sooner or later than the others.
// far: from how many metres to go on he turns to run (attack: jogging, sprinting); v: or when he has been faster than this for `hold` seconds (attack, defence); near, stop: from here on he turns back (metres to go in attack, how slow in defence); back: up to this distance
// he goes straight back without turning round; side: how far a helper turns from the ball towards his man; open: how far his chest opens to a way he shuffles (not when he guards the ball); dwell: a decision stands at least so long (attack, defence: nobody slides sideways or backwards faster than three and a half metres a second, he opens his hips and runs); see: how long he takes to notice, and how much that differs;
// look: running he keeps his chest open to what he watches by so much (jogging, sprinting; rad), unless that is nearly behind him (from this angle on); lead: he turns so many seconds before he runs that way; k: how quickly he follows his man, and the way he runs (per second)
const FACE={far:[3.2,2.0],v:[3.6,3.6],hold:[.25,.12],near:.9,stop:2.9,slow:2.0,back:3.2,side:.80,open:[.20,0],look:[.75,.30,2.3],dwell:[.65,.40],see:[.10,.22],lead:.22,k:[6,14],ball:[3.2,1.9,.20,.80,5],loose:[.20,1.1],help:[.40,.9],idle:[.33,.9]};
function calmFace(p,sp,dt){
  const b=game.ball, F=p.fc||(p.fc={go:false,t:0,f:0,h:null,n:0,d:p.yaw,a:0,x:0,z:0}), T=p.goTo, D=T&&game.time-T.t<.1?Math.hypot(T.x-p.x,T.z-p.z):0, W=p.desire, off=p.team===game.off, live=b.state==='held'||b.state==='pass'; F.t+=dt;
  const h0=live?b.holder||b.passTo||b:b.state==='shot'?'rim':b; if(!F.h) F.h=h0; if(h0!==F.h){ F.n+=dt; if(F.n>FACE.see[0]+FACE.see[1]*((p.num*7+p.idx*3)%10)/10){ F.h=h0; F.n=0; } } else F.n=0;
  const h=F.h, hx=h==='rim'?RIM.x:h.x, hz=h==='rim'?RIM.z:h.z; let t=h==='rim'&&Math.hypot(hx-p.x,hz-p.z)<1.1?p.yawT??p.yaw:Math.atan2(hx-p.x,hz-p.z);
  let q=0; if(!off&&live){ const m=manOf(p); if(m&&m!==h&&!(p.closeT>0)){ const l=Math.hypot(m.x-p.x,m.z-p.z); q=FACE.side*Math.sin(angDiff(t,Math.atan2(m.x-p.x,m.z-p.z)))*(1-smooth((l-5)/4)); } }
  F.a+=(q-F.a)*(1-Math.exp(-FACE.k[0]*dt)); t+=F.a;
  // the way he is going to run a moment from now, not the way he wishes to: a wish turns about with every thought. What he looks at pulls on his chest from the side, not from behind: there it would jump from one shoulder to the other
  { const e=1-Math.exp(-FACE.k[1]*dt); F.x+=(p.vx+(p.pax||0)*FACE.lead-F.x)*e; F.z+=(p.vz+(p.paz||0)*FACE.lead-F.z)*e; if(Math.hypot(F.x,F.z)>.5) F.d=Math.atan2(F.x,F.z); }
  const hu=!off&&live&&dfHur(p)&&D>HUR.turn; if(hu){ F.d=Math.atan2(T.x-p.x,T.z-p.z); if(!F.go){ F.go=true; F.t=0; } }   // his place is far away: he turns to it at once and does not run there sideways (defense.js)
  const dir=F.d, a=angDiff(t,dir), can=F.t>FACE.dwell[off?0:1]&&!hu; F.f=sp>FACE.v[off?0:1]?F.f+dt:0;
  if(!off&&live){ const y=dfChest(p,h,t,dir,sp); if(y!==null){ F.go=false; F.f=0; p.runD=false; return GRD.on?calmGuard(p,t,dir,sp,y,dt):y; } }   // the guard in front of the man with the ball keeps his chest to him (defense.js)
  if(F.go){ if((off?D<FACE.near+.12*sp&&sp<3.2||sp<.6&&W.mag<.2:sp<FACE.stop)&&can){ F.go=false; F.t=0; } }
  else if(can&&Math.abs(a)>.5&&(F.f>FACE.hold[off?0:1]||off&&W.mag>.25&&D>FACE.far[W.sprint?1:0]&&!(Math.abs(a)>2.1&&D<FACE.back&&!W.sprint))){ F.go=true; F.t=0; }
  // who guards the ball looks at the man's belly, not at every twitch of it: within `loose` radians his chest stays where it is and only comes after it slowly (per second); beyond that it goes along. Who helps (help) and who waits without the ball (idle) leave even more to the eyes and the neck: with the chest after every dribble they turned to and fro two to three times as much as people do
  if(live&&!F.go){ const K=off?FACE.idle:manOf(p)===h?FACE.loose:FACE.help, w=F.g===undefined?0:angDiff(F.g,t), l=K[0]; F.g=F.g===undefined?t:F.g+(Math.abs(w)>l?w-Math.sign(w)*l:0)+w*(1-Math.exp(-K[1]*dt)); t=F.g; } else F.g=undefined;
  p.runD=!off&&F.go; return F.go?dir-Math.sign(a)*Math.min(Math.abs(a),lerp(FACE.look[0],FACE.look[1],smooth((sp-3.4)/1.8)))*(1-smooth((Math.abs(a)-FACE.look[2])/.6)):t+FACE.open[!off&&manOf(p)===b.holder?1:0]*Math.sin(a)*smooth((sp-.6)/1);
}
// The man in front of the ball keeps his chest on the man. It is his hips that turn when he slides and runs, and the stride does that by itself (gait.js: up to 66 degrees under a chest that stays where it is). When the chest went along with every change of
// direction, bent forward by thirty degrees as it is, it swung to and fro: he wobbled. Captured guards who slide at three metres a second turn by 16 degrees a second, nine times out of ten by less than 55; in the game it was 86 and 263.
// see: so far (rad) the man may go round before the chest goes along at once, and how fast it comes after him within that (per second); open: how far it opens to where he goes: sliding, running, going back; run: from how fast on he runs, until how slow, and for how long at least (m/s, s); k: how quickly it opens (per second)
const GRD={on:true,see:[.16,1.6],open:[.10,1.2,.30],run:[3.4,2.6,.35],k:5};
function calmGuard(p,t,dir,sp,y,dt){   // t: straight to the man, dir: where he is going, y: how he would turn his hips there (dfChest)
  const now=game.time, G=p.gd||(p.gd={at:-9,g:t,o:0,run:false,t:0,s:1,y}); if(!(now-G.at<.1)){ G.g=t; G.o=clamp(angDiff(t,p.yaw),-GRD.open[1],GRD.open[1]); G.run=sp>GRD.run[0]; G.t=0; G.y=p.yaw; } G.at=now; G.t+=dt;
  G.y+=angDiff(G.y,y)*(1-Math.exp(-9*dt));   // where his hips point: how fast he can go that way depends on them (dfWant)
  const w=angDiff(G.g,t), l=GRD.see[0]; G.g+=(Math.abs(w)>l?w-Math.sign(w)*l:0)+clamp(w,-l,l)*(1-Math.exp(-GRD.see[1]*dt));
  if(G.run?sp<GRD.run[1]&&G.t>GRD.run[2]:sp>GRD.run[0]){ G.run=!G.run; G.t=0; }
  const a=angDiff(G.g,dir), q=Math.abs(a); if(q<2.5) G.s=a<0?-1:1;   // straight back: he keeps the side he has opened to, and does not swing over to the other one with every step
  const m=G.run?GRD.open[1]:lerp(GRD.open[0],GRD.open[2],smooth((q-1.8)/.8)); G.o+=(G.s*Math.min(q,m)*smooth((sp-.8)/1.2)-G.o)*(1-Math.exp(-GRD.k*dt)); return G.g+G.o;
}
function calmBall(p,sp,t,dt){   // the same for a man with the ball whom nobody steers: a few dribbles to the side he makes with his chest to the basket (t), he only turns where he runs once he really goes, and back as soon as he wants to stop. ball: from how fast on, until how slow, for how long, how far his chest opens to the side, and how quickly (1/s). As long as he only jogs along the arc his hips and legs go where he goes and the chest stays half to the ring: with 2.5 m/s here it swung round by a quarter turn and back at every few steps to the side
  const F=p.fb||(p.fb={go:false,t:9,f:0,d:p.yaw,o:0}), K=FACE.ball, half=y=>clamp(angDiff(t,y),-K[3],K[3]); if(!(game.time-F.at<.1)){ F.go=sp>K[0]; F.t=9; F.d=sp>.7?Math.atan2(p.vx,p.vz):t; F.o=half(p.yaw); } F.at=game.time; F.t+=dt; if(sp>.5) F.d+=angDiff(F.d,Math.atan2(p.vx+(p.pax||0)*.12,p.vz+(p.paz||0)*.12))*(1-Math.exp(-18*dt)); const on=p.desire.mag>.1; F.f=sp>K[0]&&on?F.f+dt:0;
  if(F.go?F.t>.4&&(sp<K[1]||!on&&sp<K[0]):on&&(F.f>K[2]||sp>K[0]+.8)){ F.go=!F.go; F.t=0; F.o=half(F.d); } F.o+=(K[3]*Math.sin(angDiff(t,F.d))*smooth((sp-.5)/1)-F.o)*(1-Math.exp(-K[4]*dt)); return F.go?F.d:t+F.o;
}
// The man with the ball whom nobody steers thinks four or five times a second, and each time he may think of another place. When he went after every thought, a wish lasted a third of a second: half a step this way, half a step back, and his chest with it.
// Now he makes up his mind, goes there, stands and looks again. Only the way to the ring he takes at once when it opens. He is asked after every step of his thinking (handlerAI), nothing of what he thinks is changed.
// same: a wish that differs by less than this (rad) is the same one, he only bends his way; go, rest: for so long at least he goes the way he has chosen, and stands before he goes anywhere else (s); last: a new wish has to last so long until he believes it (s): to the ring, anywhere else; back: one that sends him back (rad) makes him stop first; step: for less than this (m) he does not move at all; late: with so little left on the clock (s) he does what comes to his mind
const WIL={on:true,same:.9,go:[.6,1.0],rest:[.5,1.1],last:[.10,.28],back:1.75,step:.5,late:3.5};
function calmWill(p,dt){
  const b=game.ball, D=p.desire, now=game.time, C=p.wil||(p.wil={at:-9,go:false,a:0,x:null,z:0,mag:0,run:false,T:0,t:0,n:0}), pl=game.play, W=WIL;
  if(!W.on||!CLM.on||isUser(p)||b.holder!==p||b.state!=='held'||p.state!=='idle'||p.pb||p.passW||game.mode!=='game'||game.dead>0||game.inb||game.needClear||game.shotClock<W.late||pl&&pl.team===p.team&&pl.stage==='set'||p.fall>0||p.stumbleT>0){ C.at=-9; return; }
  const T=p.goTo, at=T&&T.t===now&&!D.sprint, far=at?Math.hypot(T.x-p.x,T.z-p.z):9; let go=D.mag>.1; if(!(now-C.at<.05)){ C.go=go; C.t=0; C.n=0; C.T=rand(...W.go)*.6; C.a=Math.atan2(D.x,D.z); C.x=null; }   // a dribble move or a pass came between: he goes on from there
  if(go&&!C.go&&far<W.step) go=false; C.at=now; C.t+=dt; const a=go?Math.atan2(D.x,D.z):C.a, w=angDiff(C.a,a);
  if(go===C.go&&(!go||Math.abs(w)<W.same)){ C.n=0; if(go){ C.a=a; C.mag=D.mag; C.run=D.sprint; if(at){ C.x=T.x; C.z=T.z; } else C.x=null; } else { D.mag=0; D.sprint=false; } return; }
  C.n+=dt; const ring=go&&D.sprint;
  if(!go){ C.go=false; C.t=0; C.n=0; C.T=rand(...W.rest); return; }   // he is there
  if(!C.go){ if(ring?C.n>W.last[0]:C.t>C.T&&C.n>W.last[0]){ C.go=true; C.t=0; C.n=0; C.T=rand(...W.go); C.a=a; C.x=at?T.x:null; C.z=at?T.z:0; C.mag=D.mag; C.run=D.sprint; return; } D.mag=0; D.sprint=false; return; }
  if(C.n>W.last[ring?0:1]&&(ring||C.run||C.t>C.T)){ if(Math.abs(w)>W.back){ C.go=false; C.t=0; C.n=0; C.T=rand(...W.rest)*(ring?.3:1); D.mag=0; D.sprint=false; } else { C.t=0; C.n=0; C.T=rand(...W.go); C.a=a; C.x=at?T.x:null; C.z=at?T.z:0; C.mag=D.mag; C.run=D.sprint; } return; }
  if(C.x!==null){ const dx=C.x-p.x, dz=C.z-p.z, d=Math.hypot(dx,dz); if(d<.35+.12*Math.hypot(p.vx,p.vz)){ C.go=false; C.t=0; C.n=0; C.T=rand(...W.rest); D.mag=0; D.sprint=false; return; } C.a=Math.atan2(dx,dz); }
  D.x=Math.sin(C.a); D.z=Math.cos(C.a); D.mag=C.mag; D.sprint=C.run;   // not yet: he goes on the way he was going
}
// How hard he turns round, and how fast at the most [rad/s2, rad/s]. Captured men take .57 s for half a right angle and .85 s for a whole one: whoever only wants to have another look turns no faster than that. Who guards the ball or has to
// run after his man is quicker, and only a man who has just been left behind throws himself round. The man under your thumb goes by other numbers (FLT.yaw)
const TURN={look:[9,3.0], run:[16,3.8], guard:[34,5.4], late:[58,7.2]};
function calmTurn(p){
  const b=game.ball, h=b.holder; if(!CLM.on||!CLM.face||isUser(p)||p.team>1||game.mode!=='game') return null; if(b.state==='dead') return TURN.look;
  if(h===p) return p.fb&&p.fb.go?TURN.guard:TURN.run; if(p.closeT>0||p.stumbleT>0||b.state==='loose'||b.passTo===p) return TURN.late; const F=p.fc, go=F&&F.go; if(p.team===game.off) return go&&p.desire.sprint?TURN.guard:go?TURN.run:TURN.look;
  const m=manOf(p); return m&&m===h||p.defRole==='ball'?go?TURN.late:TURN.guard:go?p.desire.sprint?TURN.late:TURN.guard:TURN.look;
}
const LOWG={own:[6.2,7.2], help:[4.2,5.2]};   // up to how far from the ball a guard gets down into his stance, and from where on he straightens up again (m): the man with the ball is his, or somebody else's
function calmLow(p,was){ if(sealedBy(p)) return true; const b=game.ball, h=b.holder||b.passTo, m=manOf(p), L=h&&m===h||p.defRole==='ball'||p.closeT>0?LOWG.own:LOWG.help; return Math.hypot(b.x-p.x,b.z-p.z)<L[was?1:0]; }
function calmYaw(p,t,sp,dt){   // t: where he would like to look. Standing he keeps his feet and lets the head do it, until that is too far. Then he turns, but only until it is comfortable (CLM.keep of that angle is left to the neck): not everybody stands squarely to the ball all the time
  const b=game.ball, S=p.yh||(p.yh={y:null,t:0}), run=!CLM.face||isUser(p)||!p.fc||p.fc.go||p.team!==game.off&&manOf(p)===b.holder; if(!CLM.on||p.state!=='idle'||run&&(sp>.55||p.desire.mag>.2)||b.holder===p||p.passW||p.box||b.state!=='held'&&!(b.state==='pass'&&b.passTo!==p)&&!(CLM.face&&!isUser(p)&&b.state==='shot')||game.mode!=='game'||p.y>.02){ S.y=null; return t; }
  const m=p.team!==game.off?manOf(p):null, lim=p.team===game.off?CLM.yaw.attack:m&&m===b.holder?CLM.yaw.ball:CLM.yaw.help;
  if(S.y===null){ S.y=run?t:t+clamp(angDiff(t,p.yaw),-lim,lim); S.t=0; if(run) return t; }   // he turns no further than he has to
  const a=angDiff(S.y,t); if(sp>.7&&!run){ S.y+=Math.sign(a)*Math.max(0,Math.abs(a)-lim)+a*(1-Math.exp(-CLM.slip*dt)); S.t=0; return S.y; }   // on his feet anyway: the chest comes along when what he looks at goes too far round, and slowly squares up to it
  S.t=Math.abs(a)>lim*.55?S.t+dt:0;
  if(Math.abs(a)>lim||S.t>1.6){ S.y=t-Math.sign(a)*lim*CLM.keep; S.t=0; } return S.y;
}
