// Defence. A good defender does not run to the place where the man was: he looks at him all the time, sees a moment late which way he is going, and heads for the first place on that way where he can be in front of him.
// If the man is past his guard, the next one steps into the way before it is too late, and the beaten guard takes over the man who was left alone.
'use strict';
// lag: how late (time constant, s) he notices that the man goes another way; push: how hard he pushes himself off sideways (m/s2), w, J: how quickly that push is there; each by difficulty. h: he counts with where his own speed carries him anyway (s); near: he wants to be in his place
// after so many seconds; far: further ahead he does not look; step: in steps of; brake: he slows down in time for his place; gap: how far in front of the man he stands, by the scheme; hold: so far in front of the ring he stops giving ground, chest: as near as he lets the man come there
const DF={on:true, lag:[.21,.135,.095], push:[7.6,9.6,10.8], w:11, J:75, h:.10, near:.20, far:1.30, step:.09, brake:7, gap:{man:1.05,switch:1.05,press:.76,drop:1.55,zone:1.25,trap:1.0}, rest:[.17,.36], hold:1.30, chest:.62, bite:[.30,.36], rim:[.165,.78,.0010,.04], jump:[.31,.4], dunk:[.55,82,.012,4,.07], pass:{chest:.42,precise:.25,bounce:.26,lob:.17,oop:.30}};   // pass: how often he gets a hand on a pass that comes by within his reach
// Running out to a man with the ball: the last steps are short ones, so that he can go back with him and does not run into him. He has slowed down (brake, m/s2) to base (m/s) at the distance stop from him, sooner when the man comes at him (back: part of his speed); ahead: his legs answer so much later (s). Not when the man is shooting: then he flies at the ball
const DFCO={on:true, stop:1.3, brake:4.5, base:.5, back:.7, ahead:.12, thumb:[1.0,.9]};
function dfCome(p,m,S,vx,vz,own){   // how much too fast he wants to go towards him
  if(!DFCO.on||m.state==='shoot') return 0; const x=m.x-p.x, z=m.z-p.z, l=Math.hypot(x,z)||1, v=(vx*x+vz*z)/l; if(l<1||l>6||v<=0||distHoop(p)>distHoop(m)-.3) return 0;
  const rel=(S.vx*x+S.vz*z)/l, away=Math.max(0,rel), come=Math.max(0,-rel), go=Math.max(0,(p.vx*x+p.vz*z)/l-away); return Math.max(0,v-away-Math.max(0,Math.sqrt(2*DFCO.brake*Math.max(0,l-(own?DFCO.thumb[0]:DFCO.stop)-(go+come)*DFCO.ahead))+(own?DFCO.thumb[1]:DFCO.base)-come*DFCO.back*(own?.5:1)));   // what counts is how fast the two come together: a man who runs away from him he may run after as fast as he can
}
const dfLv=p=>p.team===1?game.diff??1:1;   // the difficulty is for the other team
// By difficulty: con: how much a hand in the face and a body in the way cost you (alone: more of it one-on-one, on both sides: there is nobody behind him, he gives all he has); give: how fast a guard in front of you gives ground (m/s); dig: how often the others go for the ball when you run past them; see: how early they step in when you are on your way to the ring
const DFLV={con:[.86,1,1.25], alone:1.15, give:[4.2,3.2,2.4], dig:[.55,1,1.7], see:[.85,1,1.2]};
const dfCon=p=>(p&&p.team===0?DFLV.con[game.diff??1]:1)*(game.size===1?DFLV.alone:1), dfMind=team=>team===1?DFLV.see[game.diff??1]:1;
function dfSee(p,m){   // how he sees the man: his place almost at once, his speed a moment late
  const S=p.ds||(p.ds={m:null,x:0,z:0,vx:0,vz:0,sp:0,t:-9}), now=game.time, dt=now-S.t; S.t=now;
  if(S.m!==m||!(dt<.1)||Math.hypot(m.x-S.x,m.z-S.z)>1.2){ S.m=m; S.x=m.x; S.z=m.z; S.vx=m.vx*.6; S.vz=m.vz*.6; }
  else if(dt>0){ const k=1-Math.exp(-dt/(DF.lag[dfLv(p)]*(1.62-p.a.def/135)*dfFeel(p,m))), q=1-Math.exp(-dt/.07); S.vx+=(m.vx-S.vx)*k; S.vz+=(m.vz-S.vz)*k; S.x+=S.vx*dt; S.z+=S.vz*dt; S.x+=(m.x-S.x)*q; S.z+=(m.z-S.z)*q; }
  S.sp=Math.hypot(S.vx,S.vz); return S;
}
function dfHot(p){   // he is on the ball, or on his way to stop it, or to a man who was left alone: he gives all he has
  if(!DF.on||p.team>1||p.ref||p.team===game.off||game.mode!=='game') return false; const b=game.ball, h=b.state==='held'?b.holder:b.state==='pass'?b.passTo:null; return !!h&&h.team!==p.team&&distHoop(h)<12&&(manOf(p)===h||(isUser(p)?Math.hypot(h.x-p.x,h.z-p.z)<HAND.near[1]:p.defRole==='ball')||p.dfRun>game.time&&p.dfRun<game.time+2);
}
const _dfo={x:0,z:0}, _dfs={x:0,z:0};
function dfAt(S,t,a,b,o){   // the place next to the man where he will be in t seconds: a metres from him towards the ring, b metres to the side. Whoever goes towards the ring is taken to end up there, but in front of it (hold) somebody stands who does not give way any further
  let x=S.x, z=S.z; const rx=RIM.x-x, rz=RIM.z-z, hd=Math.hypot(rx,rz)||1, sp=S.sp;
  if(sp>.3&&t>0){ const c=(S.vx*rx+S.vz*rz)/(sp*hd), w=Math.min(1,t/.9)*.5*smooth((c+.1)/.5), ux=S.vx/sp*(1-w)+rx/hd*w, uz=S.vz/sp*(1-w)+rz/hd*w, l=Math.hypot(ux,uz)||1, s=c>.4?Math.min(sp*t,hd):sp*t; x+=ux/l*s; z+=uz/l*s;
    const lim=Math.min(hd,DF.hold+DF.chest), q=Math.hypot(RIM.x-x,RIM.z-z); if(q<lim){ const f=hd>q?(hd-lim)/(hd-q):0; x=S.x+(x-S.x)*f; z=S.z+(z-S.z)*f; } }
  const qx=RIM.x-x, qz=RIM.z-z, q=Math.hypot(qx,qz)||1e-3, A=Math.min(a,Math.max(DF.chest,q-DF.hold),q*.6); o.x=x+qx/q*A-qz/q*b; o.z=z+qz/q*A+qx/q*b; return o;
}
// As long as the guard is in front of the man he keeps his chest to him: he slides, and going back he opens his hips only so far. He turns round and runs when the man is past him, not before.
const CHEST={on:true, al:[.12,.02], far:2.4, open:[1.05,.35], v:[1.2,3.2]};   // al: so far in front of the man he has to be, and until he is only so far; far: when the man is so near; open: how far his hips turn (rad) when he goes back or sideways, and how much further when he is fast; v: from which speed on
function dfChest(p,h,t,dir,sp){   // t: straight to the man, dir: where he is going. Which way he faces, or null: he turns and runs
  if(!DF.on||!CHEST.on||!h||h!==game.ball.holder||h.team===p.team||h.team>1||dfOwn(p.team,h)!==p&&!(DFT[p.team].q===p&&DFT[p.team].wall)){ p.chO=false; return null; }
  const d=distHoop(h)||1, ux=(RIM.x-h.x)/d, uz=(RIM.z-h.z)/d, x=p.x-h.x, z=p.z-h.z, l=Math.hypot(x,z), al=x*ux+z*uz; p.chO=l<CHEST.far&&al>CHEST.al[p.chO?1:0]; if(!p.chO) return null;
  const a=angDiff(t,dir), m=CHEST.open[0]+CHEST.open[1]*smooth((sp-3)/1.5); return t+clamp(a,-m,m)*smooth((sp-CHEST.v[0])/(CHEST.v[1]-CHEST.v[0])); }
const _dfv={x:0,z:0,run:6,jog:4};
// He stands in front of the man with the ball and has him on his chest: he does not walk back to the ring with him. He sits down, stays where he is and gives only as much ground as the other one is stronger; to the side he goes along.
// near: the two are so close (m); lat: he is so far beside the line to the ring at most (m); v: how fast one as strong as he is shifts him, by difficulty (m/s), more: with more strength, max: at most
const HLD={on:true, near:[.74,1.0], lat:[.24,.46], v:[1.1,.5,.2], more:2.4, max:1.9, feel:.45, lead:[.10,.30,1.1], bar:.2, touch:.10, charge:.4};
function dfLead(p,m){   // he goes past him to one side: the guard does not only go along, he puts his chest into the way he is going (m to that side)
  const S=p.ds; if(!HLD.on||!S||S.m!==m||m.pb) return 0; const x=RIM.x-m.x, z=RIM.z-m.z, d=Math.hypot(x,z)||1; return clamp((S.vz*x-S.vx*z)/d*HLD.lead[0],-HLD.lead[1],HLD.lead[1])*(1-smooth((Math.hypot(m.x-p.x,m.z-p.z)-HLD.lead[2])/.6));
}
const dfFeel=(p,m)=>HLD.on&&p.idx>=0?lerp(HLD.feel,1,smooth((Math.hypot(m.x-p.x,m.z-p.z)-HLD.near[0])/(HLD.near[1]-HLD.near[0]))):1;   // with a forearm on him he feels where he goes before he sees it
function dfYield(p,m,S,dx,dz,lat){   // how fast he gives ground to him (m/s)
  const G=DFLV.give[dfLv(p)]; if(!HLD.on||m!==game.ball.holder||m.pb) return G; const l=Math.hypot(dx,dz)||1, by=lerp(lat,Math.abs(dx*S.vz-dz*S.vx)/(S.sp||1),smooth((S.sp-.6)/1.2));   // by: so far beside him the man comes past, the way he runs now
  const n=(1-smooth((l-HLD.near[0])/(HLD.near[1]-HLD.near[0])))*(1-smooth((Math.max(lat*.8,by)-HLD.lat[0])/(HLD.lat[1]-HLD.lat[0]))); if(!(n>.02)) return G; const v=clamp(HLD.v[dfLv(p)]+HLD.more*(claPow(m)/claPow(p)-1),0,HLD.max);
  if(HLD.bar<9&&m.state==='idle'&&!(m.y>.02)&&dfUp(p)&&claGap(p,m)<HLD.touch){ const w=m.clw||(m.clw={x:0,z:0,v:0,t:0}); w.x=dx/l; w.z=dz/l; w.v=v+HLD.bar+(1-n)*3; w.t=game.time; }   // and the other one does not get through him (claStand): to the side he is free
  return lerp(G,v,n);
}
function dfTrack(p,m,a,b){ const ok=dfSolve(p,m,a,b), V=_dfv; if(V.stay){ p.desire.mag=0; p.desire.sprint=false; } else dfWant(p,V.x,V.z,V.run,V.jog); return ok; }
function dfSolve(p,m,a,b){   // the speed (into _dfv) with which he is in that place as early as he can. false: he does not get there any more, he runs for the ring
  const S=dfSee(p,m), o=_dfo, h=DF.h, px=p.x+p.vx*h, pz=p.z+p.vz*h, fk=1-.2*tiredK(p,.7), run=(5.3+p.a.speed*.016)*fk, jog=(3.2+p.a.speed*.012)*fk, A=DF.push[dfLv(p)]*.8; let t=DF.near, t0=0, e0=0, ok=false;
  dfAt(S,0,a,b,o); dfAt(S,.1,a,b,_dfs); const off=Math.hypot(o.x-p.x,o.z-p.z), wx=(_dfs.x-o.x)*10, wz=(_dfs.z-o.z)*10; _dfv.run=run; _dfv.jog=jog; _dfv.stay=S.sp<.5&&off<DF.rest[p.dfR?1:0]; if(_dfv.stay){ p.dfR=true; _dfv.x=_dfv.z=0; return true; } p.dfR=false;
  for(;;t+=DF.step){ dfAt(S,t+h,a,b,o); const dx=o.x-px, dz=o.z-pz, D=Math.hypot(dx,dz), u=D>.01?(p.vx*dx+p.vz*dz)/D:0, e=D/t-Math.min(run,Math.max(0,u)+A*t*.5); if(e<=0){ if(t0&&e0>e){ t=t0+(t-t0)*e0/(e0-e); dfAt(S,t+h,a,b,o); } ok=true; break; } if(t>DF.far) break; t0=t; e0=e; }
  let vx=(o.x-px)/t, vz=(o.z-pz)/t; const rx=vx-wx, rz=vz-wz, r=Math.hypot(rx,rz), c=Math.sqrt(2*DF.brake*off)+.3; if(ok&&r>c){ vx=wx+rx*c/r; vz=wz+rz*c/r; }
  if(!ok){ const l=Math.hypot(vx,vz)||1; vx*=run/l; vz*=run/l; }
  { const c=dfCome(p,m,S,vx,vz); if(c>0){ const l=Math.hypot(m.x-p.x,m.z-p.z); vx-=(m.x-p.x)/l*c; vz-=(m.z-p.z)/l*c; } }
  { const ax=RIM.x-m.x, az=RIM.z-m.z, d=Math.hypot(ax,az)||1, ux=ax/d, uz=az/d, dx=p.x-m.x, dz=p.z-m.z, al=dx*ux+dz*uz, lat=Math.abs(dx*uz-dz*ux), back=vx*ux+vz*uz-dfYield(p,m,S,dx,dz,lat); if(back>0&&al>.2&&d<9){ const f=back*smooth((al-.2)/.3)*(1-smooth((lat-.30)/.35))*smooth((9-d)/1.5); vx-=ux*f; vz-=uz*f; } }   // he stands in front of him: he gives ground more slowly than the man comes, takes him on his chest and makes him stop or go round
  _dfv.x=vx; _dfv.z=vz; return ok;
}
function dfWant(p,vx,vz,run,jog){   // he wants to move with this speed
  const l=Math.hypot(vx,vz), D=p.desire; if(l<.05){ D.mag=0; D.sprint=false; return; } D.x=vx/l; D.z=vz/l; const G=p.gd, y=G&&game.time-G.at<.05?G.y:p.yaw/* his hips, when the chest stays on the man (calmGuard) */, dot=D.x*Math.sin(y)+D.z*Math.cos(y), j=jog*(dot<-.3?.78:dot<.5?.9:1); D.sprint=l>j; D.mag=Math.min(1,l/(D.sprint?run:j));
}
function dfGap(p,man,sch){ const hd=distHoop(man), threat=hd>6.4?man.a.three:man.a.mid; if(hd>9.5) return 2.1; if(man.state==='shoot') return .74; return DF.gap[sch]*clamp(1.32-(threat-62)/75,.76,1.3)*(brTeam(p.team)?brGap(man):1)+(man.a.speed>86?.12:0); }
function dfGuard(p,man,sch){   // the man with the ball. true: done
  if(!DF.on||game.inb||distHoop(man)>12||man.z>14.5||!OUT3.on&&(p.lane3D||0)>1.7) return false; const P=brTeam(p.team)&&BR.plan, sh=P&&P.def.shade!=='none'&&distHoop(man)>3?(P.def.shade==='right'?.22:-.22):0; dfTrack(p,man,dfGap(p,man,sch),sh+dfLead(p,man)); return true;
}
// A jump shot, and nobody is quite there: the nearest one (his own guard, if the other one is not much nearer) does not walk over with a hand up. He runs at him with all he has and goes up when the ball is about to leave: late, but there is a hand.
// see: how late he notices it (part of what he needs otherwise); far: from further away he does not get there at all; near: this close he is there already; stop: he ends up so far in front of the man, and can still stop there (brake, m/s2); up: he leaves the floor so long before the ball does, and later than that not any more (s), if it brings him as near as reach (m)
const FLY={on:true, see:.6, far:5.5, near:1.35, own:.6, stop:.8, brake:9, up:[.27,.13], reach:1.7}, DFF=[{t:-9,k:-9,q:null},{t:-9,k:-9,q:null}];
function dfFlyer(team,s){   // who goes. Once he is on his way it stays with him
  const F=DFF[team], k=game.time-s.t; if(F.s===s&&Math.abs(F.k-k)<.06&&F.q&&dfUp(F.q)) return F.q; F.s=s; F.k=k; F.q=null; let bd=FLY.far; const g=guardOf(s);
  for(const q of game.teams[team]){ if(!dfUp(q)||isUser(q)&&!game.autoDefOn) continue; const d=Math.hypot(q.x-s.x,q.z-s.z)-(q===g?FLY.own:0); if(d<bd){ bd=d; F.q=q; } } return F.q;
}
function dfFly(p,s){   // true: he is on his way to the shooter
  if(!DF.on||!FLY.on||!s||s.state!=='shoot'||s.released||s.ftShot||game.ball.holder!==s||p.biteT>0||dfFlyer(p.team,s)!==p) return false; const x=s.x-p.x, z=s.z-p.z, l=Math.hypot(x,z)||1, k=game.time-s.t; if(l<FLY.near) return false;
  if(!p.fl||Math.abs(p.fl.k-k)>.06) p.fl={k,at:game.time+(p.team===1?DIFF[game.diff].react:.2)*(1.25-p.a.def/200)*rand(.8,1.3)*FLY.see}; if(game.time<p.fl.at) return false;
  const run=(5.3+p.a.speed*.016)*(1-.2*tiredK(p,.7)), v=Math.min(run,Math.sqrt(2*FLY.brake*Math.max(0,l-FLY.stop))), go=(p.vx*x+p.vz*z)/l; dfWant(p,x/l*v+s.vx*.5,z/l*v+s.vz*.5,run,3.2+p.a.speed*.012);
  const q=s.pump?null:blkSpot(s); if(!q||q.t>FLY.up[0]||p.contestT>=0||p.y>0) return true; if(q.t<FLY.up[1]){ if(l<2.4){ p.handUpT=Math.max(p.handUpT||0,.5); p.contestOn=s; } return true; }   // too late to leave the floor: only the hand
  if(game.feet&&p===game.user){ if(l<2.4){ p.handUpT=Math.max(p.handUpT||0,.5); p.contestOn=s; } return true; }   // the jump is yours
  if(!(brTeam(p.team)&&brWait(p,s))&&l-Math.max(2.5,go+.8)*q.t<FLY.reach&&!blkDive(p,s,q,null)){ p.contestOn=s; p.handUpT=0; doJump(p,'block',x/l*1.6,z/l*1.6); }
  return true;
}
// He goes up at a jump shooter with his hand, not with his body: he pushes off so that he comes down in front of him, or goes straight up when he stands close already; and who comes running so fast that he cannot stop any more flies past him, on the side he is on.
// by: how near they may be when he lands (m), back: how fast he may lean away for it (m/s), tail: how long the speed he comes with still carries him (s), hold: so much of it his legs can take away as he pushes off (m/s); up: slower than this he went straight up; side: so far beside the man he flies past (m)
const LND={on:true, by:.74, back:.5, tail:.13, hold:3.2, up:.6, side:.84, arm:.18}, dfArm=(d,p)=>DF.on&&LND.on&&p.state==='shoot'&&(d.y>.12||d.state==='jump')?LND.arm:0;   // arm: his hand is up in the shooter's face all the same, so much nearer than he is himself (m)
function dfClear(p){   // called when he bends his knees for a jump at a shot
  const s=blkMan(p,4); if(!DF.on||!LND.on||!s||s.state!=='shoot'||p.bkD||blkMe(p)) return; const T=p.jw+p.jvy/4.905, q=LND.tail, V=s.y>0||!s.sv?{x:s.vx,z:s.vz}:s.sv, x=s.x+V.x*T-p.x, z=s.z+V.z*T-p.z, l=Math.hypot(x,z)||1, ux=x/l, uz=z/l, go=p.jv.x*ux+p.jv.z*uz, v=p.vx*ux+p.vz*uz, m=Math.max(-LND.back,(l-LND.by-v*q)/(T-q));
  if(v-LND.hold>m+.15){ const w=p.vz*ux-p.vx*uz, k=Math.abs(w)>.3?Math.sign(w):(s.z-p.z)*ux-(s.x-p.x)*uz>0?-1:1, f=Math.max(1.2,v-LND.hold*.8), t=Math.max(.2,(l-(v-f)*q)/f), g=clamp((k*LND.side-w*q)/Math.max(.12,t-q),-2.6,2.6), ex=p.x+(ux*f-uz*g)*T, ez=p.z+(uz*f+ux*g)*T; if(Math.abs(ex)<7.2&&ez>.4&&ez<courtLen()-.4){ p.jv.x=ux*f-uz*g; p.jv.z=uz*f+ux*g; return; } }
  if(go>m){ p.jv.x-=ux*(go-m); p.jv.z-=uz*(go-m); } if(Math.min(go,m)<LND.up) p.dfV=game.time;   // straight up: whoever runs into him then runs into him
}
// A hand in the shooter's face counts fully from the front and less and less the further it comes from the side: from here on (a: rad off the line to the ring) until there it is nothing any more
const HSIDE={on:true, a:[1.0,2.1]}, dfSide=a=>1-smooth((a-HSIDE.a[0])/(HSIDE.a[1]-HSIDE.a[0]));
// The man under your thumb guards the ball: the thumb says where, his legs know how. As long as it points roughly the right way he goes along with the man, as fast as he has to and no faster; let go of it and he stays in front with small steps. Push the other way, and he goes the other way.
const HAND={near:[1.9,3.2], k:.62, idle:.55, slow:2.6};
function dfAssist(p){
  const h=game.ball.holder; if(!DF.on||!h||game.ball.state!=='held'||h.team===p.team||p.team===game.off||game.mode!=='game'||game.inb||p.state!=='idle'||distHoop(h)>12) return; const D=Math.hypot(h.x-p.x,h.z-p.z), n=1-smooth((D-HAND.near[0])/(HAND.near[1]-HAND.near[0])), W=p.desire, V=_dfv;
  if(W.mag>.3&&D>1&&D<6){ const fk=1-.2*tiredK(p,.7), t=(W.sprint?5.3+p.a.speed*.016:3.2+p.a.speed*.012)*fk*W.mag, c=dfCome(p,h,dfSee(p,h),W.x*t,W.z*t,true); if(c>.05) dfWant(p,W.x*t-(h.x-p.x)/D*c,W.z*t-(h.z-p.z)/D*c,(5.3+p.a.speed*.016)*fk,(3.2+p.a.speed*.012)*fk); }   // you run him at the man with the ball: he gets there on his feet
  if(!(n>0)) return;
  dfTakes(p,h,D); dfSolve(p,h,dfGap(p,h,game.size>1?game.defScheme[p.team]:'man'),dfLead(p,h)); let vx=V.x, vz=V.z; const v=Math.hypot(vx,vz), top=W.sprint?V.run:V.jog, ux=W.x*W.mag*top, uz=W.z*W.mag*top, u=Math.hypot(ux,uz);
  if(u<.35){ if(distHoop(h)<distHoop(p)-.3||v<.4) return; const k=n*HAND.idle*Math.min(1,HAND.slow/(v*HAND.idle||1)); dfWant(p,vx*k,vz*k,V.run,V.jog); return; }
  const c=v>.3?(ux*vx+uz*vz)/(u*v):.6, k=n*HAND.k*smooth((c+.05)/.65); if(k<.02) return; dfWant(p,ux+(vx-ux)*k,uz+(vz-uz)*k,V.run,V.jog);
}
const dfEyes=p=>{ const h=game.ball.holder; return DF.on&&isUser(p)&&game.ball.state==='held'&&h&&h.team!==p.team&&Math.hypot(h.x-p.x,h.z-p.z)<3?h:null; };   // the one you guard is the one your man looks at, whoever was his to begin with
function dfTakes(p,h,D){   // you have stepped in front of the man with the ball: he is yours now, and the one who had him takes the man you came from. Nobody is left alone because of it
  const A=game.assign[p.team], i=A.indexOf(h), g=i<0?null:game.teams[p.team][i], now=game.time; if(!g||g===p||game.size<2||dfPlaces(p.team)||D>1.7||dfLost(p,h,distHoop(h))){ p.tkT=now; return; }
  if(!(now-p.tkT>.4&&now-p.tkT<5)){ if(!(now-p.tkT<=.4&&now>=p.tkT)) p.tkT=now; return; } const m=A[p.idx]; A[p.idx]=h; A[i]=m; p.tkT=now; if(!isUser(g)){ g.reactT=0; g.dfRun=now+1.2; floatText('换防',g.x,g.h+.5,g.z,'#8ab8ff',14); }
}
// ----- how much a dribble move and a hand in the way are worth -----
function dfFool(p,d,m,M,dist){   // the chance that a dribble move sends him the wrong way: small against a man who stands well, large when he is just moving to the other side, or backwards when the man stops
  const v=m.type==='hesi'||m.type==='stepback'||m.type==='jab', hx=RIM.x-d.x, hz=RIM.z-d.z, hl=Math.hypot(hx,hz)||1, go=v?(d.vx*hx+d.vz*hz)/hl:-(d.vx*m.lx+d.vz*m.lz);
  const you=BITE.on&&BITE.you&&isUser(p), sk=(p.a.handle-d.a.def)*.0065+(p.a.speed-d.a.speed)*.003;
  return M.base*(you?BITE.you:BITE.on?BITE.base:.42)+(you&&sk>0?sk*lerp(BITE.skill,1,smooth(go/BITE.lean)):sk)+Math.min(3,p.combo-1)*.07-Math.max(0,dist-1.3)*.4+clamp(go/3.5,-.4,1)*(you?BITE.time:BITE.on?BITE.go:.20)-dfWise(p,d);
}
// Whoever dances in front of the same man for a while without going anywhere shows him everything he has: every move he has seen from him in the last seconds makes the next one work less often (k), up to a point (max moves). A quick chain still gains more than it gives away
const WIS={on:true, k:.045, max:4, keep:5};
function dfWise(p,d){ const now=game.time; let W=d.wsm; if(!W||W.p!==p||now-W.t>WIS.keep||now<W.t) W=d.wsm={p,t:now,n:0,d:0}; W.d=WIS.on?W.n*WIS.k:0; W.n=Math.min(WIS.max,W.n+1); W.t=now; return W.d; }
// The man under your thumb: no dice throw him about while you stand well. He goes for it when you are on your way to the other side just then, with your thumb or with your legs, and then more often than anybody else.
// set, wrong: how much of the usual chance is left when he stands well, and when he goes the wrong way; v: from which speed to which (m/s); thumb: a full push counts like this speed
const PSE={on:true, set:.2, wrong:1.5, v:[.6,2.8], thumb:2.4};
function dfPoise(d,p,m){
  if(!DF.on||!PSE.on) return 1; const back=m.type==='hesi'||m.type==='stepback'||m.type==='jab', hx=RIM.x-d.x, hz=RIM.z-d.z, hl=Math.hypot(hx,hz)||1, way=(x,z)=>back?(x*hx+z*hz)/hl:-(x*m.lx+z*m.lz); let w=way(d.vx,d.vz); if(isUser(d)&&!game.autoDefOn&&input.mag>.15){ const t=screenToWorld(input.jx,input.jz); w=Math.max(w,way(t.x,t.z)*input.mag*PSE.thumb); }
  return lerp(PSE.set,PSE.wrong,smooth((w-PSE.v[0])/(PSE.v[1]-PSE.v[0])));
}
// The long step to one side and up on the other side on the way to the ring: it sends away who runs along with the first step, not everybody who stands there. go: moving with the first step at 3 m/s adds this; wall: the last man who stands in front of the ring stays there more often; t: so long he is out of it (s), more the better the trick was; v: how fast he goes the wrong way (m/s)
const EUR={on:true, base:.20, go:.32, wall:.5, t:[.26,.34], v:2.1};
function dfEuro(p,d){   // does he fall for it? true: he is gone for a moment
  const e=p.euro, w=-(d.vx*e.x+d.vz*e.z), D=DFT[d.team]; let pr=EUR.base+(p.a.handle-d.a.def)*.008+clamp(w/3,-.4,1)*EUR.go+(d.team===1?DIFF[game.diff].bite:0); if(D.q===d&&Math.hypot(d.vx,d.vz)<1.4) pr*=EUR.wall; if(d===game.user&&!game.auto) pr*=.55*dfPoise(d,p,{type:'cross',lx:e.x,lz:e.z});
  pr=clamp(pr,.03,.75); if(Math.random()>=pr) return false; d.biteT=EUR.t[0]+pr*EUR.t[1]; d.biteV={x:-e.x*EUR.v,z:-e.z*EUR.v}; d.contestT=-1; return true;
}
// base, go: a man who only dances in front of a guard who stands well fools him now and then; whoever goes the other way just when the guard is moving fools him often.
// you, time: the same for the moves of your own thumb. You can see which way he is going and wait for it, the computer cannot: so it is the moment that counts for more, and the trick alone for less; skill: against one who stands well only so much of what your man can do better than he, all of it when he goes the wrong way at this speed (lean, m/s); slide: so fast a move to one side sends the other man the wrong way (m/s), 2.8 between two computer players
// Fooled by a man who stops, or steps back: he goes on for a moment the way he was going, he does not run away from him. back: at least and at most so fast (m/s) after a step back, a hesitation, a jab; t: and after a step back he sees it a little sooner, he has the man in front of him
const BITE={on:true, base:.35, go:.30, you:.22, time:.36, skill:.5, lean:2, slide:2, back:{stepback:[.7,1.9],hesi:[.3,.6],jab:[.7,1.7]}, t:.72};
function dfBack(d,m,ux,uz){ const B=BITE.back[m.type]; return clamp(d.vx*ux+d.vz*uz,B[0],B[1]); }
// A lay-up with somebody on him: the first hand already costs a lot, and with somebody all over him he makes a good half of them, a weak finisher a few less. The man under your thumb scores for certain if you let go at the right moment, so if you do not it is a little harder for him. s0 is how wide it scatters with nobody near. A hand in the face and a bump just before (clash.js) are not simply added up
const dfRim=(s0,cf,p)=>s0+dfCon(p)*Math.max(0,DF.rim[0]+(90-p.a.inside)*DF.rim[2]+(isUser(p)?DF.rim[3]:0)-s0)*Math.pow(Math.max(0,cf-1)/2.6,DF.rim[1])/(typeof claOff==='function'?1+.8*(claOff(p)-1):1);
// A hand in the face of a jump shooter: of a hundred open threes of a good shooter 42 go in, with a man near him 36, with a hand up 30, with a hand in his eyes 23, with somebody all over him 17; from five metres 56, 49, 42, 34, 25
// The highest level begins with one hand near his face. From there on it still makes a difference how near it is, how high it is, and whether there are two of them: the more of it, the further his shot goes astray.
// from: the contest score up to which nothing changes, k: how much every 1.0 beyond it adds (as much as from one level to the next is about 1), max: up to so much
const SMO={on:true, from:1.1, k:2.5, max:3}, dfOver=sc=>SMO.on&&sc>SMO.from?Math.min(SMO.max,(sc-SMO.from)*SMO.k):0;
const dfJump=(cf,p,sc=0)=>DF.on?1+(cf-1+dfOver(sc))*DF.jump[0]*dfCon(p):cf, dfTouch=win=>DF.on?PERFECT_WIN-(PERFECT_WIN-win)*DF.jump[1]:win;   // how much wider the shot scatters, and how exactly he has to let go
const dfFloat=(cf,p)=>1+(DF.on?(dfJump(cf,p)-1)*.5:(cf-1)*.5);   // a floater: made for a crowd, four of ten with a hand in his eyes
function dfDunk(p){   // is there room for a dunk? Over somebody who stands between him and the ring only a strong leaper goes, and he needs a run-up; everybody else has to lay it in around him
  if(!DF.on) return true; const dx=RIM.x-p.x, dz=RIM.z-p.z, l=Math.hypot(dx,dz)||1, ux=dx/l, uz=dz/l, K=DF.dunk; let n=1;
  for(const o of opponents(p)){ if(o.fall>0||o.biteT>0||o.stumbleT>0) continue; const ox=o.x-p.x, oz=o.z-p.z, a=ox*ux+oz*uz, s=Math.abs(ox*uz-oz*ux); if(a>.15&&a<l+.35) n*=1-clamp((1-smooth((s-.30)/.45))*(K[0]+o.a.block*.004+(o.h-p.h)*.9),0,1); }
  return Math.random()>=clamp((1-n)-(p.a.dunk-K[1])*K[2]-(Math.hypot(p.vx,p.vz)-K[3])*K[4],0,.95);
}
// The answer of the man with the ball: while he waits with somebody close to him he does not dribble under that man's nose. He turns the shoulder to him behind which the ball is safe.
const HIDE={d:1.75, a:1.75, max:.85, t:.16};
function dfHide(p,sp,dt){   // by how much his chest turns away from the ring
  const H=p.hid||(p.hid={a:0,t:-9}), now=game.time; if(!(now-H.t<.1&&now>=H.t)) H.a=0; H.t=now; let a=0;
  if(DF.on&&p.state==='idle'&&!p.passW&&game.mode==='game'&&!game.inb&&sp<2.2){ const n=nearestOpp(p); if(n.p&&n.d<HIDE.d){ const s=p.ballSide>0?1:-1, rel=s*angDiff(Math.atan2(n.p.x-p.x,n.p.z-p.z),Math.atan2(RIM.x-p.x,RIM.z-p.z)+s*.956); a=s*clamp(HIDE.a-rel,0,HIDE.max)*smooth((rel+.35)/.5)*smooth((HIDE.d-n.d)/.45)*(1-smooth((sp-1.1)/1.1)); } }
  H.a+=(a-H.a)*(1-Math.exp(-dt/HIDE.t)); return H.a;
}
const dfOpenBall=(d,h,pd,bd)=>smooth((pd-bd+.08)/.50);   // 1: the ball is on his side of the man, 0: the man has his body in between
function dfPoke(d,h,pd,ex){   // the chance to knock the ball away. It has to be on his side, and the best moment is when it crosses in front of the man; through his body there is hardly anything to be had but a foul, and after a dribble that is safe behind it nothing at all
  const m=h.state==='move'&&h.mv?h.mv.type:'', k=m==='btb'||m==='btl'||m==='spin'?.2:m?1.55:h.state==='idle'?1+DIG.hit*dfCrowd(d,h):.5;
  return (Math.max(0,.012+(RCH.on?RCH.hit:.15)*ex*ex+(d.a.def-h.a.handle)*.002+(DFT[d.team].two===d?DBL.hit*ex:0))*k+.05*tiredK(h,.5)-.04*tiredK(d,.5))*(1-.5*smooth((pd-1.0)/.45));
}
// Whoever runs into a crowd with the ball in front of him gets it slapped away: the one he runs past digs at it with the near hand. The guard stays in front of him, and the last man in front of the ring keeps his hands up
const DIG={try:5, hit:1.2, v:[2.2,4.0]};
function dfCrowd(d,h){ if(!DF.on||h.state!=='idle'&&h.state!=='move'||dfOwn(d.team,h)===d) return 0; return smooth((Math.hypot(h.vx,h.vz)-DIG.v[0])/(DIG.v[1]-DIG.v[0])); }   // 0: he stands or walks, or d is his own guard; 1: he runs past a helper
const dfDig=(p,h)=>{ const D=DFT[p.team]; return DF.on&&D.wall&&D.q===p?0:D.two===p?(D.twoT>0&&game.time-D.twoT>DBL.wait?DBL.try:0):1+DIG.try*dfCrowd(p,h)*(p.team===1?DFLV.dig[game.diff??1]:1); };   // how much sooner he goes for it
function dfAgain(d){ const now=game.time, dt=now-(d.rcT??-99), n=dt>=0&&dt<30?(d.rcN||0)*Math.exp(-dt/4.5):0; d.rcT=now; d.rcN=n+1; return n; }   // how often he has reached for it lately: the man with the ball sees it coming, and the referee does too
// Who reaches for the ball stands still while he does it, and if there is nothing in his hand he is late for whatever comes next. So the guard waits for the moment: the man is (nearly) standing (v: his speed, m/s) and the ball is on the guard's side of him (ex: how open it lies there, dfOpenBall); otherwise there is little left of the wish (low); your team-mates used to wait too long, they go for it sooner then (go). hit: when the ball lies quite open whoever reaches just then has it that often (the man under your thumb too), and not at all through the man's body. miss: so long he needs to find his feet again after he has reached into the air from his stance (s), gone: and the one you steer when the man is past him by then; slide: until then he goes along with this part of his speed
const RCH={on:true, v:[1.0,1.9], ex:[.15,.65], low:.08, go:2, hit:.22, miss:.08, gone:.16, slide:.6};
function dfReach(p,h){   // how much he wants to: 0 not at all. Whoever the man runs past may always
  if(dfOwn(p.team,h)!==p) return 1; const v=Math.hypot(h.vx,h.vz); if(v>=2.2||Math.hypot(p.vx,p.vz)>=2.2) return 0; if(!RCH.on) return 1; const b=game.ball, pd=Math.hypot(p.x-h.x,p.z-h.z), ex=dfOpenBall(p,h,pd,Math.hypot(b.x-p.x,b.z-p.z)); return Math.max(RCH.low,smooth((ex-RCH.ex[0])/(RCH.ex[1]-RCH.ex[0]))*(h.state==='move'?1:1-smooth((v-RCH.v[0])/(RCH.v[1]-RCH.v[0]))));
}
const _dfsl={x:0,z:0};
function dfSlide(p,w){   // while he takes his hand back he goes along with the man again already (w: how far he is with that). The one you steer goes where your thumb points, and along with the man as long as it does not point away from him
  const o=_dfsl, h=p.stealOn, me=blkMe(p); o.x=o.z=0; if(!DF.on||!RCH.on||!(w>0)||p.stealRes==='hit'||!h||game.ball.holder!==h||!me&&dfOwn(p.team,h)!==p||game.inb||me&&game.auto) return o; dfSolve(p,h,dfGap(p,h,game.size>1?game.defScheme[p.team]:'man'),0); const v=Math.hypot(_dfv.x,_dfv.z), m=_dfv.jog*RCH.slide;
  if(me&&input.mag>.15){ const t=screenToWorld(input.jx,input.jz); if(_dfv.stay||t.x*_dfv.x+t.z*_dfv.z<.2*v||Math.hypot(h.x-p.x,h.z-p.z)>2.4){ const f=w*m*input.mag; o.x=t.x*f; o.z=t.z*f; return o; } } if(_dfv.stay||v<.05) return o; const f=w*Math.min(1,m/v); o.x=_dfv.x*f; o.z=_dfv.z*f; return o;
}
const dfMiss=p=>DF.on&&RCH.on&&p.stealOn&&Math.hypot(p.stealOn.x-p.x,p.stealOn.z-p.z)<2.4&&!dfLost(p,p.stealOn,distHoop(p.stealOn))?RCH.miss:blkMe(p)?RCH.gone:.3;   // he has reached into the air
// ----- help -----
// One plan for the five of a team, made twenty times a second: is the man with the ball past his guard, or about to be; who can be in front of him first and gives up least by leaving his own man. Once he stands there, the two change men.
const DFT=[0,1].map(team=>({t:-9,h:null,q:null,keep:-9,peel:-9,say:null,lost:false,low:null,lowT:-9,go:-9,wall:false,wx:0,wz:0,see:{ds:null,team,a:{def:80}}})), HELP={gap:.82, d:8.6, v:1.5, keep:.45, shooter:.024, near:.20, big:.004};
const dfUp=q=>q.state==='idle'&&q.y<.02&&!(q.fall>0)&&!(q.stumbleT>0)&&!(q.biteT>0)&&!(q.screenedT>0);
function dfLost(g,h,d){   // the guard no longer stands between the man and the ring
  if(!g||g.fall>0||g.stumbleT>0||g.biteT>0||g.screenedT>0) return true; const ux=(RIM.x-h.x)/(d||1), uz=(RIM.z-h.z)/(d||1), dx=g.x-h.x, dz=g.z-h.z, al=dx*ux+dz*uz, lat=Math.abs(dx*uz-dz*ux); return al<.12||lat>Math.max(.62,al*1.05);
}
const dfOwn=(team,h)=>game.size>1&&dfPlaces(team)?dfZone(team,h):guardOf(h);   // who has the man with the ball
// In a zone everybody has a place and not a man, but somebody has to have the ball. He keeps it as long as he stands in front of the man and is not drawn too far out of his place; if he is passed, whoever can be there first takes over
// all: and nobody is nobody's man. The whole zone shares out who is where, with every pass anew (dfShare), each the one he can be at first and who is not too far out of his place (own: what a metre away from it counts, s). So it moves on by one man with the ball, and nobody waits alone outside
const DFZ=[0,1].map(()=>({t:-9,h:null,on:null})), ZON={match:true, far:6.4, keep:.35, home:.10, all:true, own:.05}, dfPlaces=team=>game.defScheme[team]==='zone'&&!ZON.all;   // dfPlaces: he has a place and no man
function dfZone(team,h){
  const Z=DFZ[team], now=game.time; if(Z.h===h&&now>=Z.t&&now-Z.t<.05) return Z.on; if(now<Z.t) Z.on=null; Z.t=now; Z.h=h; const H=game.size>=5?ZONE_HOME5:ZONE_HOME3, d=distHoop(h), S=dfSee(DFT[team].see,h), far=clamp(d/3,.5,1.5), off=q=>{ const o=H[q.idx]; return o?Math.hypot(h.x-o.x,h.z-o.z):9; };
  const O=Z.on; if(O&&dfUp(O)&&Math.hypot(O.x-h.x,O.z-h.z)<3.4&&off(O)<ZON.far&&!dfLost(O,h,d)) return O; let best=null, bs=1e9;
  for(const q of game.teams[team]){ if(!dfUp(q)||isUser(q)&&!game.autoDefOn&&(Math.hypot(q.x-h.x,q.z-h.z)>2||dfLost(q,h,d))) continue; const t=dfMeet(q,S,.9,far), v=(t<9?t:far+Math.hypot(q.x-h.x,q.z-h.z)*.18)+off(q)*ZON.home-(q===O?ZON.keep*.4:0); if(v<bs){ bs=v; best=q; } } return Z.on=best; }
function dfZoneMan(p,h){   // the man he looks after in a zone: the one with the ball if it is his turn, otherwise whoever stands in his place
  if(ZON.all) return manOf(p);   const H=game.size>=5?ZONE_HOME5:ZONE_HOME3, home=H[p.idx]; if(!home) return manOf(p); if(h&&dfZone(p.team,h)===p) return h; let best=null, bd=3.8; for(const o of game.teams[game.off]){ if(o===h) continue; const d=Math.hypot(o.x-home.x,o.z-home.z); if(d<bd&&!game.teams[p.team].some(q=>q!==p&&H[q.idx]&&Math.hypot(o.x-H[q.idx].x,o.z-H[q.idx].z)<d-.2)){ bd=d; best=o; } } return best; }
function dfMeet(q,S,a,far){   // in how many seconds he can be in front of the man (9: not at all), counting from now
  const o=_dfm, run=5.3+q.a.speed*.016, px=q.x+q.vx*.1, pz=q.z+q.vz*.1; for(let t=.15;t<=far;t+=.1){ dfAt(S,t+.1,a,0,o); const dx=o.x-px, dz=o.z-pz, D=Math.hypot(dx,dz), u=D>.01?(q.vx*dx+q.vz*dz)/D:0; if(D/t<=Math.min(run,Math.max(0,u)+7*t*.5)+.35/t) return t; } return 9;
}
const _dfm={x:0,z:0};
function dfPlan(team){
  const D=DFT[team], now=game.time, dt=now-D.t; if(dt<.05&&now>=D.t) return D; if(now<D.t) D.peel=D.keep=-9; D.t=now; const b=game.ball, h=b.state==='held'?b.holder:null; if(!h||h.team===team||h.team>1||game.inb||game.mode!=='game'||game.size<2||h.z>(WALL.on?WALL.far:13)){ D.q=null; D.h=null; D.lost=false; D.wall=false; const r=HUR.on&&b.state==='pass'&&!game.inb&&game.mode==='game'&&game.size>1?b.passTo:null; if(r&&r.team===1-team&&r.z<13) dfLow(team,D,r,now); else D.low=null; return D; }   // while a pass is in the air they already move as the man who gets it will need it
  if(D.h!==h){ D.h=h; D.q=null; D.go=-9; D.gr=D.ht=0; D.two=null; } dfLow(team,D,h,now); if(h.z>13){ D.q=null; D.lost=false; D.wall=false; return D; } const S=dfSee(D.see,h), d=distHoop(h), g=dfOwn(team,h), vr=((RIM.x-h.x)*S.vx+(RIM.z-h.z)*S.vz)/(d||1), lost=D.lost=dfLost(g,h,d);
  if(WALL.on&&dfWall(team,D,h,g,S,d,vr,lost,now)){ D.two=null; D.gr=0; return D; } if(dfGrind(team,D,h,g,d,vr,lost,dt,now)) return D; const need=lost&&(d<3.3||vr>HELP.v&&d<HELP.d); if(!need){ if(D.q&&(now>D.keep||!dfUp(D.q))) D.q=null; return D; }
  const far=clamp(d/Math.max(vr,1.2),.35,1.5); let best=null, bs=1.9; for(const q of game.teams[team]){ if(q===g||!dfUp(q)||isUser(q)&&!game.autoDefOn||q.lane3D>2.2) continue; const m=manOf(q), md=m?distHoop(m):9, t=dfMeet(q,S,HELP.gap,far), away=Math.hypot(q.x-h.x,q.z-h.z);
    const v=(t<9?t:.9+Math.hypot(q.x-RIM.x,q.z-RIM.z-.9)*.16)+(m&&md>5.6&&!(d<3)?clamp(m.a.three-66,0,24)*HELP.shooter*.5:0)+(md<3.2?HELP.near:0)-(q.a.block-55)*HELP.big-(q===D.q?.3:0); if(away<7.5&&v<bs){ bs=v; best=q; } }
  if(best){ if(best!==D.q){ D.q=best; if(D.say!==h&&d<6.5){ D.say=h; floatText('协防',best.x,best.h+.5,best.z,'#8ab8ff',14); } } D.keep=now+HELP.keep; }
  return D;
}
function dfPeel(team,h){   // the helper stands in front of the man: the beaten guard takes the one who is free now
  const D=DFT[team], q=D.q, g=guardOf(h), now=game.time; if(dfPlaces(team)||!q||!g||q===g||now-D.peel<1.1||isUser(g)&&!game.autoDefOn) return; const d=distHoop(h); if(dfLost(q,h,d)||Math.hypot(q.x-h.x,q.z-h.z)>1.5||!dfLost(g,h,d)) return;
  const A=game.assign[team], i=A.indexOf(h), j=q.idx; if(i<0||game.teams[team][i]!==g||!A[j]) return; const m=A[j]; A[j]=h; A[i]=m; D.peel=now; D.q=null; D.keep=-9; g.reactT=0; g.dfRun=now+1.2;
}
function dfHelp(p,h){   // he is the one who has to stop the man with the ball: done, or false
  if(!DF.on) return false; const D=dfPlan(p.team); if(D.q!==p) return false; p.defRole='ball'; if(D.two===p){ const l=Math.hypot(D.ba,D.bb)||1; dfTrack(p,h,DBL.r*D.ba/l,DBL.r*D.bb/l); if(dfShut(p,h)&&!(D.twoT>0)) D.twoT=game.time; return true; } if(!(D.wall&&dfStand(p,h,D))) dfTrack(p,h,HELP.gap,0); dfPeel(p.team,h); return true;
}
// Somebody leans on his guard and works his way to the ring, face to face or with his back to it. Nobody watches that for long: the nearest one who can be spared comes from the side of the ball and goes for it.
// t: after so long, by difficulty (s); d: this near the ring (m), gap: the two are this close (m), v: no faster than this (m/s), then it is a drive; fade: how fast it is forgotten when he lets go; keep: how long he stays at least (s); far: he comes from no further away (m); r: he stands this far from the man, on the side of the ball (m)
// who comes: shooter: what it costs to leave a man outside, per point of his three; under: to leave one near the ring; away: what it is worth when his man is a long pass away (per m); try: how much more often than usual he goes for the ball, hit: and how much better his chance is, because the man can turn his body only to one of the two; wait: so long after he is there (s): until then the man has time to find the free one
// near, stop: this near the second one is, and the man gets no further than this (m, m/s); back: they let go of him when he is so much further out, or backs away this fast (m, m/s)
const DBL={on:true, t:[2.0,1.2,.8], d:[1.6,6.6], gap:.30, v:1.9, fade:1.5, keep:.9, far:6.2, r:.80, shooter:.030, under:.9, away:.07, try:1.6, hit:.08, wait:.6, near:1.3, stop:.12, back:[.6,1.4]};
// The way to play "double", and the man the coach wants to have doubled: there the second man comes as well when somebody holds on to the ball this near the ring, sooner at the side line and in a corner, where there is less room to get it away. As long as the ball moves nobody leaves his man: whoever runs at everybody who has just got it leaves somebody free with every pass.
// t: after so long (s, by difficulty), star: so much sooner for the coach's man, side: at the side line time counts so much more, x: from here on (m); d: this near the ring (m); far: he comes from no further away (m); back: as above, they follow him further out here; again: and when he got away, they wait so much longer (s)
const TRP={on:true, t:[2.2,1.4,1.0], star:.8, side:1.9, x:5.4, d:8.4, far:7.6, back:[1.2,3.0], again:1};
const dfStar=(team,h)=>{ const P=team===1&&brTeam(1)&&BR.plan; return !!P&&P.def.double!=null&&brNum(0,P.def.double)===h; };
function dfShut(p,h){ if(Math.hypot(p.x-h.x,p.z-h.z)>DBL.near||h.state!=='idle'||h.y>.02) return false; const x=RIM.x-h.x, z=RIM.z-h.z, l=Math.hypot(x,z)||1, w=h.clw||(h.clw={x:0,z:0,v:0,t:0}); w.x=x/l; w.z=z/l; w.v=DBL.stop; w.t=game.time; return true; }   // between two bodies there is no way to the ring any more (claStand): he has to give the ball away, or shoot over both of them
function dfGrind(team,D,h,g,d,vr,lost,dt,now){   // true: there are two on him
  const all=game.defScheme[team]==='trap', star=TRP.on&&dfStar(team,h), tr=TRP.on&&(all||star), far=tr?TRP.d:DBL.d[1], back=tr?TRP.back:DBL.back; if(!DBL.on||game.size<3||!g||all&&!tr){ D.two=null; return false; } const ux=(RIM.x-h.x)/(d||1), uz=(RIM.z-h.z)/(d||1), bx=game.ball.x-h.x, bz=game.ball.z-h.z, k=1-Math.exp(-Math.min(dt,.3)/.25);
  const on=!lost&&h.state==='idle'&&(!!h.pb||claGap(g,h)<DBL.gap&&h.desire.mag>.4&&h.desire.x*ux+h.desire.z*uz>.35)&&vr<DBL.v&&d>DBL.d[0]&&d<DBL.d[1]; D.gr=on?(D.gr||0)+Math.min(dt,.1):Math.max(0,(D.gr||0)-dt*DBL.fade); D.ht=tr&&d<far&&!game.needClear&&h.state==='idle'?(D.ht||0)+Math.min(dt,.1)*(Math.abs(h.x)>TRP.x?TRP.side:1):Math.min(D.ht||0,Math.max(0,(D.ht||0)-dt)); D.ba=(D.ba||0)+(bx*ux+bz*uz-(D.ba||0))*k; D.bb=(D.bb||0)+(bx*-uz+bz*ux-(D.bb||0))*k;   // ba, bb: where he has the ball, towards the ring and to the side
  if(D.two){ const q=D.two; if((dfUp(q)||q.state==='steal'||q.stumbleT>0&&q.stumbleT<.4)&&q!==g&&!lost&&(now<D.keep||d<far+back[0]&&vr>-back[1])){ D.q=q; return true; } D.two=null; D.q=null; D.gr=0; D.ht=-TRP.again; return false; }   // they stay on him until the ball is gone or he backs out
  if(!(on&&D.gr>DBL.t[dfLv(D.see)])&&!(tr&&!lost&&d>DBL.d[0]&&d<far&&vr<DBL.v&&D.ht>TRP.t[dfLv(D.see)]*(star?TRP.star:1))) return false; let best=null, bs=2.1;
  for(const q of game.teams[team]){ if(q===g||!dfUp(q)||isUser(q)&&!game.autoDefOn) continue; const l=Math.hypot(q.x-h.x,q.z-h.z), m=manOf(q), md=m?distHoop(m):9; if(l>(tr?TRP.far:DBL.far)) continue;
    const v=l/5+(!m?0:md>5.6?clamp(m.a.three-66,0,28)*DBL.shooter:md<3.4?DBL.under:.35)-(m?clamp(Math.hypot(m.x-h.x,m.z-h.z)-4,0,5)*DBL.away:0); if(v<bs){ bs=v; best=q; } }
  if(!best) return false; D.two=D.q=best; D.twoT=0; D.wall=false; D.keep=now+DBL.keep; floatText('包夹',best.x,best.h+.5,best.z,'#8ab8ff',14); return true;
}
// Three seconds: a defender who guards nobody at arm's length has to leave the lane in time. He sets off as early as his way out asks for, takes the shortest one (over a side line, over the free throw line, or up to a man of the attack: then he guards him and the count starts again; not through a team-mate), gets both feet over the line and turns straight back.
// v: how fast he gets out; start: until he moves; spare: so much earlier than he has to; touch: arm's length; over: so far over the line; side: what it costs to go out where his own man is not (m); go: whoever runs at his man with the ball faster than this (m/s) is as good as out, the referee stops counting
const OUT3={on:true, v:3.2, start:.35, spare:.6, touch:1.15, over:.3, side:1.1, go:1.6};
function dfRuns(p){   // his man has the ball outside, or is about to get it, and he is on his way to him
  const b=game.ball, m=b.holder||b.passTo; if(!DF.on||!OUT3.on||!m||m.team===p.team||manOf(p)!==m||inLane(m)) return false; const x=m.x-p.x, z=m.z-p.z; return p.vx*x+p.vz*z>OUT3.go*Math.hypot(x,z);
}
function dfOut(p){   // true: he is on his way out
  const t=p.lane3D||0; if(!DF.on||!OUT3.on||t<.8||!inLane(p)){ p.out3=0; return false; } const D=DFT[p.team], h=game.ball.holder, left=LANE3-t, m=h||game.ball.passTo, own=manOf(p);
  if(m&&own===m&&(t<2.55||dfRuns(p))&&Math.hypot(m.x-p.x,m.z-p.z)>2.4&&!inLane(m)){ p.out3=0; return false; }   // his own man gets the ball outside: he runs at him, and that takes him out
  if(D.wall&&D.q===p&&h){ const x=p.x-h.x, z=p.z-h.z, l=Math.hypot(x,z)||1; if(l-1.3<(h.vx*x+h.vz*z)/l*(left-.35)) return false; }   // the man is coming right at him
  let k=0, d=9, best=99, tx=0, tz=0; const mx=own?own.x-p.x:0, mz=own?own.z-p.z:0, ml=Math.hypot(mx,mz)||1;
  const way=(n,l,x,z)=>{ let c=l-(n===p.out3?.35:0)+OUT3.side*(1-(x*mx+z*mz)/ml); for(const o of game.players){ if(o===p||o.team>1||n===10+o.idx&&o.team!==p.team) continue; const u=o.x-p.x, v=o.z-p.z, r=Math.hypot(u,v); if(r<1.5&&u*x+v*z>r*.55) c+=.9; } if(c<best){ best=c; d=l; k=n; tx=x; tz=z; } };
  way(1,2.44+OUT3.over-p.x,1,0); way(3,2.44+OUT3.over+p.x,-1,0); way(2,5.79+OUT3.over-p.z,0,1); for(const o of opponents(p)){ const x=o.x+o.vx*.4-p.x, z=o.z+o.vz*.4-p.z, l=Math.hypot(x,z)||1; if(l<2.6) way(10+o.idx,l-OUT3.touch+Math.max(0,(o.vx*x+o.vz*z)/l)*.5,x/l,z/l); }
  if(!p.out3&&left>OUT3.spare+OUT3.start+Math.max(0,d)/OUT3.v) return false;
  p.out3=k; const w=p.desire; w.x=tx; w.z=tz; w.mag=1; w.sprint=d>1.1||left<.5; if(k<4&&D.low!==p){ const E=p.clE; if(E){ E.t=game.time; E.s=k===2?(p.x>=0?1:-1):tx; E.top=k===2; } } return true;   // who is not the last man waits at the edge for a moment (calmPlace)
}
// A man gets the ball and his guard is far away: whoever is nearer runs at him, and the one who would have come too late takes the man who is left alone by it. So nobody has to watch a shooter because "he is not mine".
// late: his guard needs longer than this (s; the first number with three a side and for the one under the thumb: a small delay he makes good himself, and a change of men costs more than it brings, unless somebody stands there already: here); off: nobody comes from so much farther away than the guard is himself (m); gain: so much sooner the other one has to be there; again: not twice within; far: so far from the ring it matters; w: what it costs to leave somebody else alone meanwhile, a poor shooter, the best one, a man near the ring; say: the word over his head only when he is there so much sooner (s), and not again within
const ROT={on:true, late:[.80,.50], here:.3, off:.8, gain:.25, again:1.4, far:9.6, w:[.25,.75,1.0], say:[.45,6]}, DFR=[{t:-9,last:-9,say:-9,tag:-9},{t:-9,last:-9,say:-9,tag:-9}];
function dfCover(q,o){ const d=distHoop(o)||1, k=Math.min(1.0,d*.4), T=game.ball.state==='pass'&&game.ball.passTo===o?.15:.25; return dfGoT(q,o.x+(o.vx||0)*T+(RIM.x-o.x)/d*k,o.z+(o.vz||0)*T+(RIM.z-o.z)/d*k); }   // in how many seconds he stands in front of him
const dfBusy=p=>Math.max(p.fall>0?1.2:0,p.biteT||0,p.stumbleT||0,p.screenedT||0,p.state==='steal'?.25:p.state==='jump'?.45:0);   // so long he cannot move as he wants (s)
function dfRotate(team){
  if(dfShare(team)) return; dfLateAll(team); dfTag(team); const R=DFR[team], now=game.time; if(now-R.t<.08&&now>=R.t) return; R.t=now; if(now<R.last) R.last=R.say=-9; if(!DF.on||!ROT.on||game.size<2||game.mode!=='game'||game.inb||game.defScheme[team]==='zone'||now-R.last<ROT.again) return;
  const b=game.ball, x=b.state==='held'?b.holder:b.state==='pass'?b.passTo:null; if(!x||x.team===team||x.team>1||distHoop(x)>ROT.far||x.z>13||x.state==='layup'||x.state==='dunk'||x.state==='shoot') return; const A=game.assign[team], i=A.indexOf(x), g=i<0?null:game.teams[team][i]; if(!g) return;
  const near=Math.hypot(g.x-x.x,g.z-x.z), tg=dfCover(g,x)+dfBusy(g), slow=tg>=ROT.late[game.size>3&&!isUser(g)?1:0]; if(tg<ROT.late[1]) return; let best=null, bs=tg-ROT.gain; for(const q of game.teams[team]){ if(q===g||!dfUp(q)) continue; if(isUser(q)&&!game.autoDefOn){ if(dfCover(q,x)<tg-.1) return; continue; } const m=manOf(q); if(!m||m===x) continue; const w=distHoop(m)<3.2?ROT.w[2]:lerp(ROT.w[0],ROT.w[1],clamp((m.a.three-60)/28,0,1)), c=dfCover(q,x), v=c+w*Math.max(0,dfCover(g,m)-dfCover(q,m)); if(v<bs&&(slow||c<ROT.here)&&(g.fall>0||Math.hypot(q.x-x.x,q.z-x.z)<near+ROT.off)){ bs=v; best=q; } }
  if(!best) return; const j=best.idx, m=A[j]; A[j]=x; A[i]=m; R.last=now; best.reactT=g.reactT=0; best.dfRun=now+1.2; if(g.dfRun>now) g.dfRun=now; if(DFT[team].q===best) DFT[team].q=null; if(tg-dfCover(best,x)>ROT.say[0]&&now-R.say>ROT.say[1]){ R.say=now; floatText('补防',best.x,best.h+.5,best.z,'#8ab8ff',14); }
}
// Somebody without the ball runs to the ring, after a screen or behind his man's back. His guard runs with him, a step nearer to the ring than he is and half on the side of the ball, as fast as it takes; under the ring he stands with him like that. Is the guard behind him, whoever is sooner where the man will be takes him at once, and the two change men: nobody who stands in front of the ring lets him run past to go and look for his own man.
// v, d: he runs to the ring faster than this, from inside this distance (m/s, m), by: this near to it he is guarded like that in any case (m); ahead, side: the guard's place, nearer to the ring and towards the ball (m), k: how hard he closes in on it (1/s), far: and he pushes off hard as long as it is further than this (m)
// with: he is with him: not further behind him, and not further away than this (m); look: where the man will be so much later (s), front: and so far in front of him the other one has to be (m), gain: so much sooner (s); late, leave: what it costs that his man is left alone for longer than the ball needs to get there (s, and per s); again: not twice within (s)
const DCT={on:true, v:1.8, d:8.5, by:2.9, ahead:.62, side:.34, k:4.2, far:.7, with:[-.15,1.7], look:.45, front:.7, gain:.15, late:.9, leave:.35, again:.5};
const dfCuts=(m,h)=>{ if(!DCT.on||m===h||m.z>13||m.state!=='idle'||m.fall>0||m.screenSet) return false; const d=distHoop(m); return d<DCT.d&&(d<DCT.by||((RIM.x-m.x)*m.vx+(RIM.z-m.z)*m.vz)/d>DCT.v); };
const dfWith=(g,m)=>{ const d=distHoop(m)||1, x=g.x-m.x, z=g.z-m.z; return dfUp(g)&&(x*(RIM.x-m.x)+z*(RIM.z-m.z))/d>DCT.with[0]&&Math.hypot(x,z)<DCT.with[1]; };
function dfRunIn(p,m,h){   // true: he runs with him
  if(!DF.on||!m||!h||!dfCuts(m,h)) return false; const d=distHoop(m)||1, ux=(RIM.x-m.x)/d, uz=(RIM.z-m.z)/d, bx=h.x-m.x, bz=h.z-m.z, bl=Math.hypot(bx,bz)||1, k=Math.min(DCT.ahead,d*.4), x=m.x+ux*k+bx/bl*DCT.side-p.x, z=m.z+uz*k+bz/bl*DCT.side-p.z, f=smooth((d-1)/1.6);
  p.defRole='deny'; if(Math.hypot(x,z)>DCT.far) p.hur=game.time; dfWant(p,m.vx*f+x*DCT.k,m.vz*f+z*DCT.k,5.3+p.a.speed*.016,3.2+p.a.speed*.012); return true;
}
function dfTag(team){   // who takes somebody whose guard is behind him
  const R=DFR[team], now=game.time, b=game.ball; if(!DF.on||!DCT.on||game.size<3||game.mode!=='game'||game.inb||now-R.tag<DCT.again&&now>=R.tag) return; const h=b.state==='held'?b.holder:b.state==='pass'?b.passTo:null, T=game.teams[team], A=game.assign[team], D=DFT[team]; if(!h||h.team===team||h.team>1||h.z>13) return;
  for(let i=0;i<T.length;i++){ const m=A[i], g=T[i]; if(!m||!dfCuts(m,h)||dfWith(g,m)) continue; const d=distHoop(m)||1, ux=(RIM.x-m.x)/d, uz=(RIM.z-m.z)/d, e=Math.max(.3,Math.max(.9,d-Math.max(0,m.vx*ux+m.vz*uz)*DCT.look)-DCT.front), x=RIM.x-ux*e, z=RIM.z-uz*e; let bj=-1, bs=dfGoT(g,x,z)+dfBusy(g)-DCT.gain;
    for(let j=0;j<T.length;j++){ const q=T[j], n=A[j]; if(j===i||!n||n===h||!dfUp(q)||D.q===q&&(D.wall||D.lost||D.two)||dfCuts(n,h)&&dfWith(q,n)) continue; const v=dfGoT(q,x,z)+DCT.leave*Math.max(0,dfCover(g,n)+dfBusy(g)-DCT.late); if(v<bs){ bs=v; bj=j; } }
    if(bj<0) continue; const n=A[bj]; A[bj]=m; A[i]=n; R.tag=DFW[team].last=now; T[bj].reactT=g.reactT=0; if(D.q===T[bj]) D.q=null; return; }
}
// Off the ball: after a break, a screen or some help two men can each stand nearer to the other one's man. Then they change, so that everybody is near somebody and nobody runs across the lane to a man who has company already.
// every: looked at so often (s); gain: so many seconds have to be won by it, for both together; again: not twice within; tall: what it costs to leave a tall man to a small one (s per metre); say as in ROT
const SWAP={on:true, every:.25, gain:.55, again:.8, tall:1.6}, DFW=[{t:-9,last:-9},{t:-9,last:-9}];
function dfSwap(team){
  if(SHR.on&&dfThumb(team)) return; const R=DFW[team], now=game.time; if(now-R.t<SWAP.every&&now>=R.t) return; R.t=now; if(now<R.last) R.last=-9; if(!DF.on||!SWAP.on||game.size<2||game.mode!=='game'||game.inb||game.defScheme[team]==='zone'||now-R.last<SWAP.again) return;
  const b=game.ball, h=b.state==='held'?b.holder:b.state==='pass'?b.passTo:null, T=game.teams[team], A=game.assign[team], D=DFT[team]; if(!h||h.team===team||h.team>1) return; let bi=-1, bj=-1, bg=SWAP.gain; const small=(p,m)=>Math.max(0,m.h-p.h-.06)*SWAP.tall, no=(p,m)=>!m||m===h||!dfUp(p)||D.q===p||isUser(p)&&!game.autoDefOn||dfCuts(m,h)&&dfWith(p,m);
  for(let i=0;i<T.length;i++) if(!no(T[i],A[i])) for(let j=i+1;j<T.length;j++){ const p=T[i], q=T[j], m=A[i], n=A[j]; if(no(q,n)) continue; const g=dfCover(p,m)+dfCover(q,n)-dfCover(p,n)-dfCover(q,m)-small(p,n)-small(q,m)+small(p,m)+small(q,n); if(g>bg){ bg=g; bi=i; bj=j; } }
  if(bi<0) return; const m=A[bi]; A[bi]=A[bj]; A[bj]=m; R.last=now; T[bi].reactT=T[bj].reactT=0;
}
// The last line: somebody always looks after the ring. As long as nothing happens he stands with one foot in the lane, on the side of his own man. As soon as somebody goes for the ring he is on that way, in front of the ring, and there he stands still and makes himself tall.
// He does not run along with the man: whoever comes has to go round him, shoot over him or give the ball away.
// far: from so far out there is somebody back; v, see: a man who comes with this speed (m/s) from inside this distance goes for the ring; r: so far in front of the ring he stands, as long as the guard is still there and when he has to come out to meet the man; home: his place while nothing happens, in front of the ring and towards his own man; wide: so much further towards him (m) while the ball is still far from the ring (from, to: m) and its guard stands in front of it; by: his own man is so near to the ring that he stays with him, and from here on not at all (m); room: and he leaves so much room to a man who has the ball near the ring, with his guard on him (m). Two are on him already: then he is not needed there at all
const WALL={on:true, far:27, v:1.7, see:8.8, r:[1.45,2.3], home:[2.3,1.0], wide:[1.7,4.4,6.4], room:2.2, keep:.45, shooter:.03, up:.6, by:[3,4.6]};
function dfGoT(q,x,z){   // in how many seconds he can be there
  const run=5.3+q.a.speed*.016, dx=x-q.x, dz=z-q.z, D=Math.hypot(dx,dz); if(D<.25) return 0; const u=(q.vx*dx+q.vz*dz)/D, a=7.5, t=(run-u)/a, s=(run+u)/2*t; return D>s?t+(D-s)/run:(-u+Math.sqrt(Math.max(0,u*u+2*a*D)))/a; }
function dfLow(team,D,h,now){   // who it is: the one who gives up least by it
  if(!WALL.on||dfPlaces(team)){ D.low=null; return; } if(now-D.lowT<.12&&now>=D.lowT&&D.low&&dfUp(D.low)) return; D.lowT=now; const g=dfOwn(team,h), d=distHoop(h); if(WALL.room&&d<4.4&&!D.lost&&g&&game.teams[team].some(q=>q!==g&&q.dfT>now&&q.dfT<now+1&&Math.hypot(q.x-h.x,q.z-h.z)<1.7)){ D.low=null; return; } let best=null, bs=1e9;
  for(const q of game.teams[team]){ if(q===g||!dfUp(q)||isUser(q)&&!game.autoDefOn) continue; const m=manOf(q); if(!m) continue; const o=dfHome(q,m,h,_dfw), md=distHoop(m), ml=Math.hypot(m.x-h.x,m.z-h.z);
    const v=dfGoT(q,o.x,o.z)+(h.z<13?(md>5?clamp(m.a.three-64,0,26)*WALL.shooter*(ml<6?1.5:.7):-.5)-(q.a.block-55)*.006:0)-(q===D.low?.35:0); if(v<bs){ bs=v; best=q; } } D.low=best; }
function dfTall(p,s){   // the last man goes straight up, whoever else stands between the man and the ring nearly so (up), the others jump at the ball. How much of the push goes forward
  const D=DFT[p.team], dx=s.x-p.x, dz=s.z-p.z; if(!DF.on||!WALL.on||s.state==='shoot'||Math.hypot(dx,dz)>1.7||distHoop(p)>distHoop(s)+.1||D.q!==p&&!WALL.up) return 1; p.dfV=game.time; return D.q===p?.15:WALL.up; }
const _dfw={x:0,z:0};
function dfHome(q,m,h,o){   // his place while the ball is still outside
  const bx=h.x-RIM.x, bz=Math.max(h.z-RIM.z,.6), bl=Math.hypot(bx,bz)||1, r=Math.min(WALL.home[0],bl*.5,DFT[q.team].lost?9:Math.max(.4,bl-WALL.room)), x=RIM.x+bx/bl*r, z=RIM.z+bz/bl*r, dx=m.x-x, dz=m.z-z, l=Math.hypot(dx,dz)||1, w=DFT[q.team].lost?0:smooth((bl-WALL.wide[1])/(WALL.wide[2]-WALL.wide[1])), s=Math.min(WALL.home[1]+WALL.wide[0]*w,l*(.3+.15*w)); o.x=x+dx/l*s; o.z=z+dz/l*s;
  return o; }
function dfWall(team,D,h,g,S,d,vr,lost,now){   // somebody goes for the ring: who stands in front of it, and where. false: nobody goes, or nobody can be there any more
  { const e=dfMind(team); if(vr>WALL.v/e&&d<WALL.see*e&&d>1.2||lost&&d<4.2*e) D.go=now; } if(now-D.go>WALL.keep||now<D.go){ D.wall=false; return false; }
  const r=lost?clamp(d*.45,WALL.r[0],WALL.r[1]):WALL.r[0], tp=clamp((d-r)/Math.max(vr,2)*.6,.05,.45), px=h.x+S.vx*tp-RIM.x, pz=Math.max(h.z+S.vz*tp-RIM.z,-.35), l=Math.hypot(px,pz)||1; D.wx=RIM.x+px/l*r; D.wz=RIM.z+pz/l*r;
  if(d<r+.45){ if(D.wall&&D.q) return true; D.wall=false; return false; } const left=(d-r-.4)/Math.max(vr,1.5); let best=null, bs=9;
  for(const q of game.teams[team]){ if(q===g||!dfUp(q)||isUser(q)&&!game.autoDefOn||q.lane3D>2.4) continue; const m=manOf(q), md=m?distHoop(m):9, t=dfGoT(q,D.wx,D.wz), v=t+Math.max(0,t-left-.15)*2.5+(m&&md>5.2?clamp(m.a.three-66,0,24)*WALL.shooter*.6:0)-(q.a.block-55)*HELP.big-(q===D.q?.35:q===D.low?.2:0); if(t<left+.5&&v<bs){ bs=v; best=q; } }
  if(!best){ D.wall=false; return false; } if(best!==D.q){ D.q=best; if(lost&&D.say!==h&&d<6.5){ D.say=h; floatText('协防',best.x,best.h+.5,best.z,'#8ab8ff',14); } } D.wall=true; D.keep=now+HELP.keep; return true; }
function dfStand(p,h,D){   // he gets there and stands. false: the man is past him, he has to run after him
  const ax=h.x-RIM.x, az=h.z-RIM.z, d=Math.hypot(ax,az)||1, dx=p.x-RIM.x, dz=p.z-RIM.z, al=(dx*ax+dz*az)/d; if(al>d-.12) return false; const x=D.wx-p.x, z=D.wz-p.z, e=Math.hypot(x,z), run=5.3+p.a.speed*.016, jog=3.2+p.a.speed*.012, near=Math.hypot(h.x-p.x,h.z-p.z)<1.5;
  if(e<.13||near&&e<.3){ dfWant(p,0,0,run,jog); return true; } let v=Math.min(run,Math.sqrt(2*DF.brake*e)), vx=x/e*v, vz=z/e*v; if(near){ const ux=ax/d, uz=az/d, b=vx*ux+vz*uz; if(b<0){ vx-=ux*b; vz-=uz*b; } }   // he does not go back when the man is there
  dfWant(p,vx,vz,run,jog); return true; }
// ----- you and the others -----
// The man under the thumb goes where the thumb points, and that is mostly to the ball, away from the man he had. The others see that and share the men out again at once, everybody with the one he is nearest to, so that nobody is left alone behind your back.
// all: a team without a thumb does the last part too: whoever is late for his man has somebody who keeps an eye on that man; every: looked at so often (s); ball, other, near, three: how much it matters that somebody is with the man with the ball (or the one who gets it), with another one, more with one near the ring, more with a good shooter; cap: later than that is simply too late (s); stay, gain, again: they do not change for a trifle (s), and not twice within;
// you: how far the others trust you to be there in time (your time counts so much longer, and so much more, s), turn: and so much longer when your thumb points another way; tall: as in SWAP; late: from here on somebody else keeps an eye on your man too (s), mid: he moves so far between him and his own, lean: in the middle, more towards the better shooter (per point), and towards the one the ball reaches sooner (per m), towards the one who is at the ring or runs there; keep: he stays with it until something else is so much better (s), ease: and goes there and back gradually (so much each time); say: the word over his head, not again within (s); idle: so long after the thumb has left the stick your man goes with his man by himself (s), press: a button gives him back to you for so long (s), slow: right in front of the ball he does it without sprinting (m): to stay with a man who runs past he needs your thumb
const SHR={on:true, all:true, every:.08, ball:3, other:.8, near:.5, three:.4, cap:3, stay:.15, gain:.5, again:.5, you:[1.1,.05], turn:.9, tall:1.6, late:[.7,1.2], mid:.8, lean:[.5,.007,.03,.3], keep:.2, ease:[.25,.10], say:5, idle:.45, press:.8, slow:2.6}, DFC=[0,1].map(()=>({t:-9,last:-9,say:-9,x:null,s:null,f:0,x0:null,s0:null,f0:0,at:-9}));
const dfThumb=team=>{ const u=game.user; return u&&u.team===team&&isUser(u)&&!game.autoDefOn?u:null; };   // the one of this team who goes where the thumb points
function dfFeet(dt){   // your thumb is off the stick: he does not stand there like a post, he looks after his man by himself until you steer again. true: he does
  const p=game.user, b=game.ball, h=b.state==='held'?b.holder:b.state==='pass'?b.passTo:null; if(!p) return false; if(game.feetP!==p){ game.feetP=p; p.idT=0; } if(input.aDown||input.bDown||input.cDown||input.aHeld||input.cHeld||input.keep){ p.idT=-SHR.press; return false; }
  if(!DF.on||!SHR.on||game.auto||game.mode!=='game'||p.team===game.off||game.inb||game.ft||input.dHeld||input.mag>.12||p.state!=='idle'||!h||h.team===p.team||h.team>1){ p.idT=Math.min(0,(p.idT||0)+dt); return false; } p.idT=Math.min(SHR.idle,(p.idT||0)+dt); return p.idT>=SHR.idle; }
function dfEase(p,h){ if(h&&Math.hypot(h.x-p.x,h.z-p.z)<SHR.slow&&(manOf(p)===h||DFT[p.team].q===p)) p.desire.sprint=false; }
function dfYouT(u,o){   // in how many seconds you will be with him, the way your thumb points just now
  const d=distHoop(o)||1, k=Math.min(1,d*.4), x=o.x+(RIM.x-o.x)/d*k-u.x, z=o.z+(RIM.z-o.z)/d*k-u.z, D=Math.hypot(x,z), W=u.desire; return (dfCover(u,o)+dfBusy(u))*SHR.you[0]+SHR.you[1]+SHR.turn*Math.min(1,Math.max(0,D-.6)/1.6)*(W.mag>.12?1-(W.x*x+W.z*z)/(D||1):1); }
const _shC=[], _shP=[], _shB=[]; let _shV=0;
function dfShareTry(i,n,v,used){ if(v>=_shV) return; if(i===n){ _shV=v; for(let k=0;k<n;k++) _shB[k]=_shP[k]; return; } for(let j=0;j<n;j++) if(!(used>>j&1)){ _shP[i]=j; dfShareTry(i+1,n,v+_shC[i*n+j],used|1<<j); } }   // who takes whom: every way there is
function dfShare(team){   // true: you are one of them, and this is who looks after whom
  const R=DFC[team], u=dfThumb(team), now=game.time, sch=game.defScheme[team], zone=sch==='zone', H=zone?game.size>=5?ZONE_HOME5:ZONE_HOME3:null; if(!DF.on||!SHR.on||!u&&!zone||game.size<2||game.mode!=='game'||dfPlaces(team)||sch==='trap'&&!TRP.on) return false; if(now-R.t<SHR.every&&now>=R.t) return true; R.t=now; if(now<R.last) R.last=R.say=-9; R.x=R.s=null; R.f=0;
  const b=game.ball, h=b.state==='held'?b.holder:b.state==='pass'?b.passTo:null, T=game.teams[team], A=game.assign[team], n=T.length, D=DFT[team]; if(!h||h.team===team||h.team>1||game.inb||A.length!==n||A.some(m=>!m)||h.state==='shoot'||h.state==='layup'||h.state==='dunk') return true; let now0=0; _shV=0;
  for(let j=0;j<n;j++){ const m=A[j], d=distHoop(m), w=m===h?SHR.ball:SHR.other+(d<3.4?SHR.near:d>5.6?SHR.three*clamp((m.a.three-62)/24,0,1):0); for(let i=0;i<n;i++){ const q=T[i], t=q===u?dfYouT(u,m):dfCover(q,m)+dfBusy(q)+Math.max(0,m.h-q.h-.06)*SHR.tall*(d<4?1:.4); _shC[i*n+j]=w*Math.min(SHR.cap,t)-(i===j?SHR.stay:0)+(H&&H[i]?Math.hypot(m.x-H[i].x,m.z-H[i].z)*ZON.own:0); } now0+=_shC[j*n+j]; }
  if(now-R.last>SHR.again){ _shV=now0-SHR.gain; _shB[0]=-1; const v0=_shV; for(let k=0;k<n*n;k++) _shC[k]+=1; _shV+=n; dfShareTry(0,n,0,0); for(let k=0;k<n*n;k++) _shC[k]-=1;
    if(_shB[0]>=0){ const g=A.indexOf(h), N=T.map((q,i)=>A[_shB[i]]); for(let i=0;i<n;i++) if(N[i]!==A[i]){ T[i].reactT=0; if(N[i]===h) T[i].dfRun=now+1.2; else if(T[i].dfRun>now) T[i].dfRun=now; } for(let i=0;i<n;i++) A[i]=N[i]; R.last=now; if(D.q&&A[D.q.idx]===h) D.q=null;
      const o=g>=0?T[g]:null; if(u&&o&&A[g]!==h&&o!==u&&now-R.say>SHR.say){ R.say=now; floatText('换防',o.x,o.h+.5,o.z,'#8ab8ff',14); } } }
  dfFree(team,h,u); return true;
}
function dfFree(team,h,u){   // who is late for his man: he helps, he doubles, he has been passed, or it is you. Somebody without the ball to look after stands between that man and his own. He keeps to it for a while and does not change his mind with every step of the others
  const R=DFC[team], T=game.teams[team], A=game.assign[team], D=DFT[team], old=game.time-R.at<.3&&game.time>=R.at, x0=old?R.x0:null, s0=old?R.s0:null; let x=null, xt=SHR.late[0], f0=old?R.f0:0;
  for(const q of T){ const m=A[q.idx]; if(!m||m===h||m.z>13) continue; const t=(q===u?dfYouT(u,m):dfCover(q,m)+dfBusy(q))+(m===x0?SHR.keep:0); if(t>xt){ xt=t; x=m; } } if(!x&&f0>.08&&x0!==h) x=x0; if(!x) return; if(x!==x0) f0*=.5;
  let s=null, bs=9; for(const q of T){ const m=A[q.idx]; if(q===u||!m||m===x||m===h||D.q===q||q.dfT>game.time&&q.dfT<game.time+1||!dfUp(q)||dfCuts(m,h)) continue; const t=dfCover(q,x)+dfCover(q,m)*.3-(q===s0?SHR.keep:0); if(t<bs){ bs=t; s=q; } } if(!s) return;
  R.x=R.x0=x; R.s=R.s0=s; R.at=game.time; R.f=R.f0=clamp(SHR.mid*smooth((xt-SHR.late[0])/(SHR.late[1]-SHR.late[0])),f0-SHR.ease[1],f0+SHR.ease[0]);
}
function dfLateAll(team){   // the same for a team without a thumb
  const R=DFC[team], b=game.ball, now=game.time; if(now-R.t<SHR.every&&now>=R.t) return; R.t=now; R.x=R.s=null; R.f=0; const h=b.state==='held'?b.holder:b.state==='pass'?b.passTo:null; if(!DF.on||!SHR.on||!SHR.all||game.size<3||game.mode!=='game'||game.inb||game.defScheme[team]==='zone'||!h||h.team===team||h.team>1||h.z>13) return; dfFree(team,h,null); }
// ----- passing lanes -----
// A pass has to get past the men in its way. A body stops it. A hand that is there in time knocks it down, and who has seen it coming early enough takes it. He reads it from the moment the passer winds up, so a hard pass past his ear gets through and a slow one over the whole floor does not.
// rt: until his hands move (s; by difficulty), me: the same for the man under the thumb, rs: how much it varies, back: so much later when he does not look that way; v: how fast a hand goes out (m/s); arm: as far from the shoulder as it goes, to the middle of the ball (body heights), lean, low: and so far the trunk goes with it, for a low ball further (m);
// hit: so near to the middle of the hand the ball has to be (m); body: how wide and how deep he is, the ball included (m); front: a ball that comes right at him meets his hands so far in front of him (m); sure: how often a hand that is there in time gets it, right beside him and at full stretch; take: he holds it when the hand is there so much earlier (s) and at best so often, near: not further away from him than this (m); thumb: a pass of the man under the thumb: so much of it is left for the hands
// legs: his feet need so much longer than his hands (s), early: he runs for a pass when he is there so much sooner than the ball (s); wind: a passer winds up for so long (s), read: so long before it leaves his hands they see where it goes, keep: a hand that is on its way there does not come too late for so little (s), know: the passer counts with a defender who is so much quicker (s), show: his arm goes out so long before the ball is there (s), own: who has so much time (s) knocks it down in front of himself, end: the other man takes it so far in front of him (m), cost: what the ways to pass cost besides (they give the others time), clear: from here on somebody is in the way, over: a high pass goes at least so far (m), half: who catches it further out than this (m from the baseline) is back over the middle line, shot: so long he needs to get a shot off after the catch (s), press: you press steal for a pass: your man's hands move at once, at the earliest so long after the passer began (s), he holds on to it so much more often and misses it so much less often
const LN={on:true, rt:[.27,.205,.175], me:.19, rs:.045, back:.11, v:[4.0,.016], arm:.40, lean:.14, low:.22, hit:.20, body:[.30,.25], front:.42, sure:[.95,.62], take:[.03,.22,.62], near:.68, thumb:.8, legs:.06, early:.05, wind:.15, read:.12, keep:.06, know:.03, show:.24, own:.09, end:.72, cost:{chest:0,precise:0,bounce:.03,lob:.16}, clear:.25, over:7.5, half:13.2, shot:.75, press:[.05,.55,.8]};
const LNP={chest:[15.5,.07,1.25,.03,.675],precise:[17,.07,1.25,.03,.675],bounce:[12,.05,1.25,.03,.52],lob:[8.8,.03,2.3,.2,.88]};   // how doPassNow throws them: speed, and per point of the passer; how high they arrive; so much longer in the air (s); from which height (body heights)
function dfLaneGap(h,x,y,z,low,run,up){   // how far the nearer hand has to go to a ball at this place (seen from him: to his left, up, in front), 9: he cannot get there. low: he stands low, run: in full run, up: in the air. Where his hands are before: handpos.js
  const s=x>=0?1:-1, sy=(low?.72:.80)*h, l=Math.hypot(x-s*.125*h,y-sy,z-.03*h); if(z<-.15||l>LN.arm*h+LN.lean+LN.low*smooth((.5*h-y)/(.3*h))) return 9;
  const d=up?Math.hypot(x-s*.13,y-1.2*h,z-.15):run?Math.hypot(x-s*.12*h,y-.50*h,z-.19*h):Math.hypot(x-s*.25*h,y-.45*h,z-.18*h); return Math.max(0,d-LN.hit);
}
const dfLaneV=d=>LN.v[0]+(d.a.def-60)*LN.v[1], dfLaneSure=g=>lerp(LN.sure[0],LN.sure[1],clamp(g/.75,0,1));
function dfLaneSet(d,b){   // what he makes of this pass, from the wind-up on. L.rt: when his hands move
  if(b.state==='pass'&&b.lnT!==b.passT){ b.lnT=b.passT; if(!(b.ln0<=b.passT&&b.passT-b.ln0<.6)) b.ln0=b.passT; }
  let L=d.ln; if(L&&L.T===b.ln0) return L; L=d.ln={T:b.ln0,rt:LN.me,luck:Math.random(),tk:Math.random(),both:-9,sure:false,done:false,t:-9,go:null,lob:false,up:null,press:false}; const q=b.state==='pass'?b.passFrom:b.holder, me=isUser(d)&&!game.autoDefOn, dx=q.x-d.x, dz=q.z-d.z, l=Math.hypot(dx,dz)||1, f=(dx*Math.sin(d.yaw)+dz*Math.cos(d.yaw))/l;
  if(!me) L.rt=LN.rt[d.team===1?game.diff??1:1]-(d.a.def-75)*.0012; L.rt+=LN.rs*clamp(gauss(),-2,2)+.05*tiredK(d,.5)+(f<.3?LN.back:0); if(f<-.35||!dfUp(d)&&d.state!=='jump'&&d.state!=='steal') L.rt=9; return L;
}
const dfFlyY=(b,t)=>{ const y=b.y+b.vy*t-.5*G*t*t; if(y>BALL_R) return y; const v=Math.sqrt(Math.max(0,b.vy*b.vy+2*G*(b.y-BALL_R))), u=t-(b.vy+v)/G; return Math.max(BALL_R,BALL_R+v*.78*u-.5*G*u*u); };   // height of the ball after t seconds, off the floor once
const _lnM={t:9,x:0,y:0,z:0,spare:0,g:9}, _lnW={x:0,y:0,z:0,vx:0,vy:0,vz:0,t:0};
function dfLaneMeet(d,b,q,W,o){   // the ball is at W and flies like that, in W.t seconds from now. o.t: seconds until it is at his hands or beside him (9: it does not come near him), o.x, o.y, o.z: where that is, seen from him. Gives back what he does with it: '' (he lets it by), 'hand', 'take', 'body'
  const L=d.ln, dx=W.x-d.x, dz=W.z-d.z, wx=W.vx-d.vx, wz=W.vz-d.vz, w=Math.hypot(wx,wz)||1, tc=-(dx*wx+dz*wz)/(w*w), hx=dx+wx*tc, hz=dz+wz*tc, hd=Math.hypot(hx,hz); o.t=9; o.g=9; if(hd>1.35||tc<=0) return '';
  const t=Math.max(0,tc-(hd<LN.front?Math.sqrt(LN.front*LN.front-hd*hd)/w:0)), X=dx+wx*t, Z=dz+wz*t, c=Math.cos(d.yaw), s=Math.sin(d.yaw), low=isDefStance(d), y=dfFlyY(W,t)-d.y, v=dfLaneV(d); o.t=W.t+t; o.x=X*c-Z*s; o.y=y; o.z=X*s+Z*c;
  const g=o.g=dfLaneGap(d.h,o.x,y,o.z,low,!low,d.y>.05), go=Math.max(0,game.time-b.ln0+o.t-L.rt); o.spare=go-g/v;
  if(g<9&&L.rt<9&&o.spare>=(L.sure?-LN.keep:0)&&L.luck<dfLaneSure(g)*(q===game.user&&!game.auto?LN.thumb:1)) return o.spare>LN.take[0]&&o.z>.10&&Math.hypot(X,Z)<LN.near&&y>.28*d.h&&y<1.18*d.h&&L.tk<Math.min(LN.take[2],(o.spare-LN.take[0])/LN.take[1])*(.6+d.a.def/200)?'take':'hand';
  return Math.abs(hx*c-hz*s)<LN.body[0]&&Math.abs(hx*s+hz*c)<LN.body[1]&&dfFlyY(W,tc)-d.y<.97*d.h?'body':'';
}
function dfLaneFrom(q){   // the passer has drawn the ball back: from where and how it will leave his hands
  const W=q.passW, w=_lnW, P=LNP[W.type]||LNP.lob, r=passRelLocal(q), R=localToWorld(q,r.x,r.y,r.z), ex=W.t.x+W.t.vx*.3, ez=W.t.z+W.t.vz*.3; w.t=Math.max(0,W.T); w.x=R.x+q.vx*w.t; w.y=R.y; w.z=R.z+q.vz*w.t; const T=(Math.hypot(ex-w.x,ez-w.z)||1)/(P[0]+q.a.pass*P[1])+P[3];
  w.vx=(ex-w.x)/T; w.vz=(ez-w.z)/T; w.vy=W.type==='bounce'?(BALL_R-w.y+.5*G*(T*.54)**2)/(T*.54):(P[2]-w.y+.5*G*T*T)/T; return w; }
function dfLaneWind(b){ const q=b.holder; b.ln0=q.passW.T0; if(!DF.on||!LN.on) return; const w=q.passW.T<LN.read?dfLaneFrom(q):null; for(const d of opponents(q)){ const L=dfLaneSet(d,b); if(w&&!(d.fall>0)){ const how=dfLaneMeet(d,b,q,w,_lnM); L.sure=how==='hand'||how==='take'; } } }   // they see it, and who will get there has his hand on the way
function dfLane(b,dt){   // a pass is in the air. true: somebody of the other side has touched it
  const q=b.passFrom; if(b.passType==='oop'&&dfLobHit(b)) return true; _lnW.x=b.x; _lnW.y=b.y; _lnW.z=b.z; _lnW.vx=b.vx; _lnW.vy=b.vy; _lnW.vz=b.vz; _lnW.t=0;
  for(const d of game.players){ if(d.team===q.team||d.team>1||d.fall>0||d.hang>0) continue; const L=dfLaneSet(d,b); if(L.done) continue; const how=dfLaneMeet(d,b,q,_lnW,_lnM); if(_lnM.t>dt) continue; L.done=true; if(!how) continue; dfLaneHit(b,d,how,_lnM.spare); return true; }
  return false;
}
function dfLaneHit(b,d,how,spare){
  d.lnAt=game.time; if(how==='take'){ gain(d,'intercept'); return; }
  const dx=b.x-d.x, dz=b.z-d.z, l=Math.hypot(dx,dz)||1, nx=dx/l, nz=dz/l, vn=b.vx*nx+b.vz*nz, body=how==='body', own=!body&&spare>LN.own, k=body?.3:own?.12:rand(.15,.5), e=own?rand(.3,1.0):Math.abs(vn)*(body?.35:.25)+(body?.3:rand(.8,2.4));   // along his body or his hand it goes on, slower; what comes at him comes back; if he is there in good time he knocks it down in front of himself (own)
  if(body){ const J=d.tj||(d.tj={x:0,z:0,w:0}), v=Math.hypot(b.vx,b.vz)||1; J.x+=b.vx/v*.35; J.z+=b.vz/v*.35; }
  b.vx=(b.vx-vn*nx)*k+nx*e+d.vx*.5+rand(-.5,.5); b.vz=(b.vz-vn*nz)*k+nz*e+d.vz*.5+rand(-.5,.5); b.vy=body?rand(.2,1.2):own?rand(-2.2,-.6):rand(-1.2,1.8); b.state='loose'; b.tipT=game.time; b.lastTeam=d.team; b.bouncePass=false; game.crossed=false; sPoke(); floatText(body?'挡住了!':'碰掉了!',d.x,d.h+.5,d.z,'#36d27a',16);
}
function dfLaneRun(p){   // true: he can be on the way of the ball before the ball is there, and he runs. Not for a high pass: that one comes down only at the other man's hands, and whoever runs there misses it nine times out of ten and is past his man
  const b=game.ball; if(!DF.on||!LN.on||b.state!=='pass'||!b.passFrom||b.passFrom.team===p.team||b.passType==='oop'||b.passType==='lob'||!dfUp(p)||isUser(p)&&!game.autoDefOn) return false;
  const L=dfLaneSet(p,b), ta=game.time-b.ln0-L.rt-LN.legs; if(ta<0||L.done) return false;
  if(game.time-L.t>.05){ L.t=game.time; L.go=null; const T=passLeft(b)-.05; for(let t=.06;t<T;t+=.05){ const y=dfFlyY(b,t); if(y>1.12*p.h||y<.3) continue; const x=b.x+b.vx*t, z=b.z+b.vz*t, dx=x-p.x, dz=z-p.z, l=Math.hypot(dx,dz)||1, r=Math.min(l,.45); if(dfGoT(p,x-dx/l*r,z-dz/l*r)<t-LN.early){ L.go={x,z,t:game.time+t}; break; } } }
  const g=L.go; if(!g) return false; const dx=g.x-p.x, dz=g.z-p.z, l=Math.hypot(dx,dz), run=5.3+p.a.speed*.016, jog=3.2+p.a.speed*.012, v=l<.25?0:Math.min(run,Math.sqrt(2*DF.brake*l)+1); p.defRole='deny'; dfWant(p,dx/(l||1)*v,dz/(l||1)*v,run,jog); return true;
}
function dfLaneRisk(p,t,type){   // how often a pass to him would be touched, thrown this way
  const P=LNP[type]; if(!P) return 0; const sp=P[0]+p.a.pass*P[1], c=Math.cos(p.yaw), n=Math.sin(p.yaw), left=window.motBallLeft?motBallLeft(p):0, wd=left>0?Math.min(.4,left+LN.wind+.04):LN.wind; let ex=t.x, ez=t.z, D=1, T=0, sx=p.x+(p.vx||0)*wd, sz=p.z+(p.vz||0)*wd;
  { const dx=ex-p.x, dz=ez-p.z, az=Math.atan2(dx*c-dz*n,dx*n+dz*c), a=Math.min(Math.abs(az),1.8), x=(az<0?-1:1)*Math.sin(a)*.27*p.h, z=.12+Math.max(Math.cos(a),-.2)*.31*p.h; sx+=x*c+z*n; sz+=z*c-x*n; }   // where the ball leaves his hands
  for(let i=0;i<2;i++){ D=Math.hypot(ex-sx,ez-sz)||1; T=D/sp+P[3]; ex=t.x+t.vx*(T+wd)*.85; ez=t.z+t.vz*(T+wd)*.85; }
  const ux=(ex-sx)/D, uz=(ez-sz)/D, y0=P[4]*p.h, end=Math.max(.1,D-(type==='lob'?.5:LN.end)), v=D/T, vy=(P[2]-y0+.5*G*T*T)/T, at=type==='lob'?[.7,1.4,end*.85,end]:[end*.35,end*.6,end*.8,end]; let ok=1;
  for(const o of opponents(p)){ if(o.fall>0||o.hang>0) continue; const up=dfUp(o), rt=(isUser(o)&&!game.autoDefOn?LN.me:LN.rt[o.team===1?game.diff??1:1])-(o.a.def-75)*.0012-LN.know, V=dfLaneV(o), mx=(o.vx||0), mz=(o.vz||0), m2=mx*mx+mz*mz; let k=0;
    for(let i=0;i<5;i++){ const s=i?Math.min(end,at[i-1]):clamp((o.x+mx*wd*.5-sx)*ux+(o.z+mz*wd*.5-sz)*uz,0,end), tc=s/v, ta=wd+tc, px=sx+ux*s, pz=sz+uz*s, w=m2>.04?clamp(((px-o.x)*mx+(pz-o.z)*mz)/m2,0,Math.min(.35,ta)):0, ox=o.x+mx*w, oz=o.z+mz*w, hx=px-ox, hz=pz-oz, hd=Math.hypot(hx,hz);   // somewhere between where he is and where he is running to
      const tr=up?Math.max(0,ta-rt-LN.legs):0, step=tr<.86?3.5*tr*tr:2.6+6*(tr-.86); if(hd-step>1.2) continue;
      const y=type==='bounce'?(s<D*.54?lerp(y0,BALL_R,(s/(D*.54))**1.4):lerp(BALL_R,1.0,clamp((s-D*.54)/(D*.46),0,1)**.6)):y0+vy*tc-.5*G*tc*tc, q=Math.max(0,1-step/(hd||1)), fx=sx-ox, fz=sz-oz, fl=Math.hypot(fx,fz)||1, z=(hx*fx+hz*fz)/fl*q; if(!i&&s<=0&&(px-ox)*ux+(pz-oz)*uz>.12) continue;   // the ball starts beyond him
      const g=up?dfLaneGap(o.h,(hx*fz-hz*fx)/fl*q,y,Math.max(0,z),true,false,false):9; let r=g<9?dfLaneSure(g)/(1+Math.exp(-(V*(ta-rt)-g)/(V*LN.rs*1.1)-(g===0?9:0))):0; if(hd<.32&&y<.97*o.h) r=Math.max(r,.95); if(r>k) k=r; if(k>.9) break; } ok*=1-k; }
  return type==='lob'?1-ok*.95:1-ok;
}
function dfLanePress(p){   // you press steal while a pass of theirs is winding up or in the air: your man goes for it now, he does not wait until he has seen it. true: there is such a pass
  const b=game.ball, q=b.state==='pass'?b.passFrom:b.holder; if(!DF.on||!LN.on||!q||q.team===p.team||q.team>1||!(b.state==='pass'||q.passW)) return false;
  const L=dfLaneSet(p,b); if(L.rt<9&&!L.press){ L.press=true; L.rt=Math.min(L.rt,Math.max(LN.press[0],game.time-b.ln0)); L.tk*=LN.press[1]; L.luck*=LN.press[2]; } return true;
}
function dfLaneHand(p,o){   // for the picture: true: his hand goes out to a pass of the others, to o.x, o.y, o.z (seen from him), o.vx..: how the ball comes. If he gets it, the hand is there with the ball; if he is late, it goes out when he has seen it
  const b=game.ball, q=b.holder, W=q&&q.passW; if(p.team>1||!(W&&q.team!==p.team||b.state==='pass'&&b.passFrom&&b.passFrom.team!==p.team)) return false; const L=p.ln; if(!L||L.T!==b.ln0||L.done) return false; let w=b, from=b.passFrom;
  if(W){ w=dfLaneFrom(q); from=q; }
  else { _lnW.x=b.x; _lnW.y=b.y; _lnW.z=b.z; _lnW.vx=b.vx; _lnW.vy=b.vy; _lnW.vz=b.vz; _lnW.t=0; w=_lnW; }
  const how=dfLaneMeet(p,b,from,w,o); L.both=how==='take'&&o.t<LN.show?game.time:-9; if(o.t>(how?LN.show:.4)||!how&&(o.g>8||L.rt>8||game.time-b.ln0<L.rt)) return false; const c=Math.cos(p.yaw), n=Math.sin(p.yaw); o.vx=w.vx*c-w.vz*n; o.vy=w.vy; o.vz=w.vx*n+w.vz*c; return true;
}
const dfLaneBoth=p=>{ const L=p.ln; return !!L&&L.both>0&&Math.abs(game.time-L.both)<.05; };   // he is going to take it: both hands
const dfLaneT=(p,t,how)=>{ const P=LNP[how]||LNP.chest; return Math.hypot(t.x-p.x,t.z-p.z)/(P[0]+p.a.pass*P[1])+P[3]; };   // how long the ball is in the air to him, thrown this way (s)
const dfLaneOpen=(p,t,B)=>B.r<LN.clear&&(B.how!=='lob'||Math.hypot(t.x-p.x,t.z-p.z)>LN.over&&!tmFaced(p,t))&&!(game.crossed&&t.z+Math.max(0,t.vz)*(dfLaneT(p,t,B.how)+LN.wind)>LN.half)&&!(scActive()&&game.shotClock<dfLaneT(p,t,B.how)+LN.wind+LN.shot);   // is it a pass a good player throws? The high one only over a long way, and not with a man right in front of him; none that he would catch back over the middle line, and none that leaves him no time to shoot
function dfLaneBest(p,t){   // the safest way to get it to him
  const d=Math.hypot(t.x-p.x,t.z-p.z); let best=null; for(const how of [p.a.pass>=80&&d>5?'precise':'chest','bounce','lob']){ if(how==='lob'&&d<2.6||how==='bounce'&&d>11) continue; const r=dfLaneRisk(p,t,how), v=r+LN.cost[how]; if(!best||v<best.v) best={r,v,how}; } return best||{r:0,v:0,how:'chest'};
}
// ----- the lob to the ring -----
// A lob to a man who goes up at the ring flies over everybody on its way, but not over the man who stands where it comes down. Whoever sees it and is near enough runs under it, goes up with all he has and gets his fingers on it before the other one has it. A tall man reaches it, a small one does not. So it is thrown when the ring is empty or over a small man, and not at a big one who is waiting there.
// up: how high he gets going for it (m), and per point of blocking over 60; rise: he starts so long before the ball is there (s); spot: he goes up so far beside the place where it comes down (m); late: he still tries when he will be there so much too late (s); lead: he flies at most so fast to that place (m/s); near: who goes up within this distance of it goes up with all he has (m)
// sh, arm: how high his shoulder is and how far his fingertips are from it (body heights); side: so far beside himself he reaches without giving away height (m); soft: with so much reach to spare (m) he gets it for certain, which is: sure; back: from behind the other man so much less often; me: what the man under the thumb gets on top (m); ok: the passer throws it up to this risk
const LOB={on:true, up:[.74,.004], rise:.46, spot:.40, late:.15, lead:2.2, near:2.6, sh:.82, arm:.505, side:.22, soft:.10, sure:.85, back:.55, me:.10, ok:.20};
const dfLobUp=d=>(LOB.up[0]+(d.a.block-60)*LOB.up[1])*(1-.12*tiredK(d,.55))**2;   // how high he gets (m)
const dfLobOver=(d,hd,by,y)=>LOB.arm*d.h+BALL_R-Math.hypot(Math.max(0,hd-LOB.side),by-y-LOB.sh*d.h);   // how much reach he has to spare for a ball hd metres beside him at the height by, with his feet at the height y
function dfLobHit(b){   // the lob is in the air. true: a defender has got his fingers on it before the man at the ring had it
  const r=b.passTo, o=r&&r.oop; if(!LOB.on||!o||r.state!=='oop') return false; const left=o.t0+o.T-game.time;
  for(const d of game.players){ if(d.team===r.team||d.team>1||d.state!=='jump'||d.jumpKind!=='block'||!(d.jw>0)||d.bkD||Math.hypot(d.x-o.ax,d.z-o.az)>LOB.near) continue; const v=Math.sqrt(2*G*dfLobUp(d)); if(d.jvy<v) d.jvy=v; }
  if(left>.035&&(o.dk||Math.hypot(b.x-r.x,b.y-r.y-r.h*1.24,b.z-r.z)>.72)) return false; const t=Math.max(0,left), bx=b.x+b.vx*t, by=b.y+b.vy*t-.5*G*t*t, bz=b.z+b.vz*t, bv=Math.hypot(b.vx,b.vz)||1;
  for(const d of game.players){ if(d.team===r.team||d.team>1||d.fall>0||d.hang>0) continue; const L=dfLaneSet(d,b); if(L.lob) continue; L.lob=true; const me=isUser(d)&&!game.autoDefOn; if(!(d.y>.05)||L.rt>8&&!me) continue;
    const x=d.x+d.vx*t, z=d.z+d.vz*t, over=dfLobOver(d,Math.hypot(bx-x,bz-z),by,Math.max(0,d.y+d.vy*t-.5*G*t*t))+(me?LOB.me:0); if(over<=0) continue;
    if(L.luck<LOB.sure*Math.min(1,over/LOB.soft)*(((x-r.x)*b.vx+(z-r.z)*b.vz)/bv>.15?LOB.back:1)){ dfLaneHit(b,d,'hand',0); return true; } }
  return false;
}
function dfLobRun(p){   // true: he goes for a lob that is on its way to the ring: under it, and up when it is time
  const b=game.ball, r=b.passTo, o=r&&r.oop; if(!DF.on||!LN.on||!LOB.on||b.state!=='pass'||b.passType!=='oop'||!o||r.state!=='oop'||r.team===p.team||!dfUp(p)||game.feet&&p===game.user||isUser(p)&&!game.autoDefOn) return false;
  const L=dfLaneSet(p,b), now=game.time, left=o.t0+o.T-now; if(L.rt>8||L.up===false||now-b.ln0<L.rt+LN.legs) return false;
  const dx=p.x-o.ax, dz=p.z-o.az, l=Math.hypot(dx,dz)||1, k=Math.min(l,LOB.spot), sx=o.ax+dx/l*k, sz=o.az+dz/l*k, ex=sx-p.x, ez=sz-p.z, e=Math.hypot(ex,ez), up=dfLobUp(p);
  if(L.up===null) L.up=left>LOB.rise-.06&&dfLobOver(p,k,o.dk?oopTop(r):3.25,up)>.02&&dfGoT(p,sx,sz)<left-LOB.rise+LOB.late; if(!L.up) return false;
  const run=5.3+p.a.speed*.016, jog=3.2+p.a.speed*.012; p.defRole='ball';
  if(left>LOB.rise){ const v=e<.15?0:Math.min(run,e/Math.max(.06,left-LOB.rise)+.8); dfWant(p,ex/(e||1)*v,ez/(e||1)*v,run,jog); return true; }
  const T=Math.max(.2,left), m=Math.hypot(ex,ez)/T, f=m>LOB.lead?LOB.lead/m:1; doJump(p,'block',ex/T*f-p.vx*.6,ez/T*f-p.vz*.6); if(p.state==='jump'){ const v=Math.sqrt(2*G*up); if(p.jvy<v) p.jvy=v; } return true;
}
function dfLobRisk(p,t){   // how often a lob to him at the ring would be knocked away
  if(!DF.on||!LN.on||!LOB.on) return 0; const dh=distHoop(t)||1, dk=t.a.dunk>=68, far=dk?clamp(dh,.62,1.0):.55, ax=RIM.x+(t.x-RIM.x)/dh*far, az=RIM.z+Math.abs(t.z-RIM.z)/dh*far, cy=dk?oopTop(t):3.25, fx=ax-p.x, fz=az-p.z, fl=Math.hypot(fx,fz)||1, T=clamp(fl/7.5+.5,.7,1.25); let ok=1;
  for(const o of opponents(p)){ if(!dfUp(o)) continue; const me=isUser(o)&&!game.autoDefOn, qx=p.x-o.x, qz=p.z-o.z, f=(qx*Math.sin(o.yaw)+qz*Math.cos(o.yaw))/(Math.hypot(qx,qz)||1); if(f<-.35) continue;   // he has his back to the passer
    const dx=o.x-ax, dz=o.z-az, l=Math.hypot(dx,dz)||1, k=Math.min(l,LOB.spot), over=dfLobOver(o,k,cy,dfLobUp(o))+(me?LOB.me:0); if(over<=0) continue;
    const rt=(me?LN.me:LN.rt[o.team===1?game.diff??1:1])-(o.a.def-75)*.0012+(f<.3?LN.back:0)-LN.know, m=T-LOB.rise-Math.max(0,rt+LN.legs-LN.wind)+LOB.late-dfGoT(o,ax+dx/l*k,az+dz/l*k);
    ok*=1-LOB.sure*Math.min(1,over/LOB.soft)*(k*(dx*fx+dz*fz)/(l*fl)>.15?LOB.back:1)*smooth((m+.1)/.2)*(me?.7:1); }
  return 1-ok;
}
// ----- the rebound -----
// The defence is over when it has the ball. While the shot is in the air everybody looks who comes in from his side: he runs into that man's way in front of the ring and puts his back against him (boxOut, touch.js, from close by). Whoever has nobody goes for the ball.
// far: from so far away he still goes to meet him; run: a man who comes with this speed (m/s) wants the ball; near: from here on he turns his back on him and holds him off; own: the shooter of a lay-up comes down first and cannot take his own miss at once; behind: whoever has an opponent between himself and the ball gets it only so often
// see: after the ball has hit the ring he needs this long (s) to see where it goes; before that nobody knows, neither side: everybody goes to the front of the ring on his own side (out: so far from it), a little away from the shooter, because most misses go over to the other side
const BRD={on:true, rush:.8, adv:.2, wait:[1.7,2.9], up:.12, side:[.45,.7,5], in:[1.5,2.9], stop:.3, chase:true, late:.12, far:6.0, run:.7, near:1.35, own:.35, ownT:1.35, behind:.12, win:.12, see:.16, out:1.35}, DFB={t:-9,r:-1,m:new Map()}, _dfl={x:0,z:0}, _dfc={x:0,z:0};
function dfLand(p){   // where he expects the ball
  const b=game.ball, o=_dfl; o.x=b.landX; o.z=b.landZ; if(!DF.on||!BRD.on||b.state!=='shot'||b.ftShot||game.mode!=='game') return o; if(b.touched&&(b.tchR!==b.releaseT||game.time-b.tchT>=BRD.see*(1.5-p.a.reb/160))) return o;
  const s=b.shooter, sx=s?s.x-RIM.x:0, sz=s?s.z-RIM.z:3, sl=Math.hypot(sx,sz)||1, dx=p.x-RIM.x, dz=p.z-RIM.z, l=Math.hypot(dx,dz)||1, gx=dx/l*.8-sx/sl*.45, gz=Math.max(dz/l*.8-sz/sl*.45+.45,.05), g=Math.hypot(gx,gz)||1; o.x=RIM.x+gx/g*BRD.out; o.z=RIM.z+gz/g*BRD.out; return o;
}
function dfCut(q,o,tx,tz,out){   // the first place on his way where q can be before him; out: that place. Returns how much too late he is (s), 0 if he makes it. Whoever stands inside already does not run out to meet him: he steps into his way and waits for him there, not further from the ring than in
  const dx=tx-o.x, dz=tz-o.z, d=Math.hypot(dx,dz)||1, ux=dx/d, uz=dz/d, v=Math.max(4.4,Math.hypot(o.vx,o.vz)), end=Math.max(.2,d-.95), in0=d-clamp(Math.hypot(tx-q.x,tz-q.z),BRD.wait[0],BRD.wait[1]); let late=9; for(let t=.1;t<1.7;t+=.1){ const s=Math.min(v*t+.5,end); if(s<in0&&s<end) continue; out.x=o.x+ux*s; out.z=o.z+uz*s; late=dfGoT(q,out.x,out.z)-t; if(late<=-BRD.adv) return 0; if(s>=end) break; } return Math.max(0,late); }
function dfRush(p,x,z){ if(!DF.on||!BRD.on||!BRD.rush||p.team===game.off||isUser(p)||Math.hypot(x-p.x,z-p.z)<BRD.rush) return; p.hur=p.rbT=game.time; const T=p.goTo||(p.goTo={x,z,vx:0,vz:0,t:0}); T.x=x; T.z=z; T.t=game.time; }   // the ball is in the air and he still has some way to go: he turns round and runs, he does not shuffle there
function dfBoards(){   // who keeps out whom: once in a tenth of a second for the whole team
  const b=game.ball, now=game.time; if(DFB.r===b.releaseT&&now-DFB.t<.1&&now>=DFB.t) return DFB.m; const old=DFB.r===b.releaseT?DFB.m:null, M=new Map(); DFB.t=now; DFB.r=b.releaseT; DFB.m=M; const T=b.shooter?b.shooter.team:game.off, tx=b.touched?b.landX:RIM.x, tz=b.touched?b.landZ:RIM.z, A=[];
  for(const o of game.teams[T]){ if(o.fall>0||o.stumbleT>0) continue; const dx=tx-o.x, dz=tz-o.z, d=Math.hypot(dx,dz)||1, v=(o.vx*dx+o.vz*dz)/d; if(d>8.4||o===b.shooter&&d>4.5||!(v>BRD.run||d<3.6)) continue; A.push({o,d,v,ux:dx/d,uz:dz/d}); }
  A.sort((p,q)=>p.d-(p.o.a.reb-60)*.03-p.v*.2-(q.d-(q.o.a.reb-60)*.03-q.v*.2));
  for(const a of A){ const o=a.o; let best=null, bs=1e9; for(const q of game.teams[1-T]){ if(M.has(q)||!dfUp(q)||isUser(q)&&!game.autoDefOn) continue; const D=Math.hypot(q.x-o.x,q.z-o.z), dq=Math.hypot(q.x-tx,q.z-tz); if(D>BRD.far||dq>a.d+.3) continue;
      const v=dfCut(q,o,tx,tz,_dfc)*2+dfGoT(q,_dfc.x,_dfc.z)*.4+D*.06-(manOf(q)===o?.25:0)-(old&&old.get(q)===o?.35:0); if(v<bs){ bs=v; best=q; } } if(best) M.set(best,o); }
  return M;
}
function dfFront(p,o,tx,tz){   // his man is behind him already, the ball in front: he does not run at him, he goes sideways with him, lets him come and holds his ground
  const dx=tx-o.x, dz=tz-o.z, l=Math.hypot(dx,dz); if(!BRD.side||l<.7) return false; const ux=dx/l, uz=dz/l, X=p.x-o.x, Z=p.z-o.z, a=X*ux+Z*uz, s=X*uz-Z*ux, S=BRD.side; if(a<.2||Math.abs(s)>S[0]+S[1]*a) return false;
  const va=o.vx*ux+o.vz*uz, vs=o.vx*uz-o.vz*ux, r=l-a, run=5.3+p.a.speed*.016, jog=3.2+p.a.speed*.012, soon=game.ball.touched||RBP.hit-game.time<BRD.stop, c=clamp(vs*clamp(r/l,0,1)-s*S[2],-run*.85,run*.85), f=a<.6?(.6-a)*4+Math.max(0,va)*.3:a>.9&&r<BRD.in[0]&&!soon?-Math.min(1.8,(BRD.in[0]-r)*3):a>1.2&&r>BRD.in[1]?Math.min(3,(r-BRD.in[1])*2.5):0;
  p.rbT=game.time; dfWant(p,ux*f+uz*c,uz*f-ux*c,run,jog); return true;
}
function dfBox(p){   // true: he is on his way to the one he has to keep out
  const b=game.ball; if(!DF.on||!BRD.on||b.state!=='shot'||b.ftShot||b.scored||game.mode!=='game'||p.team===(b.shooter?b.shooter.team:game.off)||!dfUp(p)||game.time-b.releaseT<.12+.04*(p.idx||0)||b.touched&&rbLeft(p)<.10) return false; const o=dfBoards().get(p); if(!o){ if(p.boxT!==b.releaseT){ p.boxO=null; } return false; }
  const D=Math.hypot(o.x-p.x,o.z-p.z); p.boxO=o; p.boxT=b.releaseT; if(D<BRD.near) return false; const tx=b.touched?b.landX:RIM.x, tz=b.touched?b.landZ:RIM.z; if(dfFront(p,o,tx,tz)){ p.box=null; return true; } const late=dfCut(p,o,tx,tz,_dfc), ex=_dfc.x-p.x, ez=_dfc.z-p.z, e=Math.hypot(ex,ez);
  p.box=null; const run=5.3+p.a.speed*.016, jog=3.2+p.a.speed*.012, v=late>0?run:Math.min(run,Math.sqrt(2*DF.brake*e)+1); if(e<.12) dfWant(p,0,0,run,jog); else { dfRush(p,_dfc.x,_dfc.z); dfWant(p,ex/e*v,ez/e*v,run,jog); } return true;
}
function dfShotUp(p,m,h){   // the shooter leaves the floor in a moment: whoever does not guard him forgets about passes and gets between his own man and the ring
  if(!DF.on||!BRD.on||!m||!h||m===h||h.state!=='shoot'||h.released||h.pump||h.ftShot||h.t<BRD.up+.03*(p.idx||0)||game.ft||game.inb||DFF[p.team].q===p&&DFF[p.team].s===h||p.contestT>=0||Math.hypot(p.x-h.x,p.z-h.z)<1.8) return false; return dfInside(p,m);
}
function dfInside(p,o){   // the shooter is going up and his man o runs in already (rbEarly in rebound.js). true: he is on his way in front of him
  if(!DF.on||!BRD.on||!dfUp(p)) return false; dfCut(p,o,RIM.x,RIM.z,_dfc); const x=_dfc.x-p.x, z=_dfc.z-p.z, e=Math.hypot(x,z), run=5.3+p.a.speed*.016, jog=3.2+p.a.speed*.012, v=Math.min(run,Math.sqrt(2*DF.brake*e)+.6); if(e<.15){ dfWant(p,0,0,run,jog); return true; } dfRush(p,_dfc.x,_dfc.z); p.rbT=game.time; dfWant(p,x/e*v,z/e*v,run,jog); return true;
}
// A miss that nobody has taken out of the air falls to the floor and jumps on, mostly away from the ring. Whoever only runs to where it is comes too late every time: he looks for the first place on its way, bounces included, where he can be when it is there.
const DFP={at:-9,r:-1,t0:0,n:0,x:new Float32Array(80),y:new Float32Array(80),z:new Float32Array(80)};
function dfPath(){   // its way: where it will be every 1/30 s
  const b=game.ball, P=DFP; if(P.at===RBP.at&&P.r===b.releaseT&&game.time-P.t0<.3&&game.time>=P.t0) return P; P.at=RBP.at; P.r=b.releaseT; P.t0=game.time; P.n=0; const s={x:b.x,y:b.y,z:b.z,vx:b.vx,vy:b.vy,vz:b.vz,wx:b.wx,wy:b.wy,wz:b.wz}, ev={};
  for(let i=0;i<576;i++){ if(!(i&7)){ const n=P.n++; P.x[n]=s.x; P.y[n]=s.y; P.z[n]=s.z; } ballStep(s,PHYS_DT,ev); } return P;
}
function dfBallT(q){   // in how many seconds he can have it with both feet on the floor (t), and where
  const P=dfPath(), now=game.time, R=q.mt||(q.mt={k:-1,n:-9,t:9,x:0,z:0}); if(R.k===P.t0&&now>=R.n&&now-R.n<.04) return R; R.k=P.t0; R.n=now; R.t=9; const top=q.h*1.16;
  for(let k=0;k<P.n;k++){ const t=P.t0+k/30-now; if(t<0||P.y[k]>top) continue; const dx=P.x[k]-q.x, dz=P.z[k]-q.z, d=Math.hypot(dx,dz)||1, f=Math.max(0,d-.45)/d; if(dfGoT(q,q.x+dx*f,q.z+dz*f)>t) continue; R.t=t; R.x=P.x[k]; R.z=P.z[k]; break; } return R;
}
function dfHave(q){ const R=rbOn()?rbPlan(q):null; return Math.min(R&&R.ok?Math.max(0,R.T-game.time):9,dfBallT(q).t); }   // the same, out of the air or off the floor
function dfChase(p){   // nobody gets it out of the air: the one of the defence who can have it first runs to meet it
  const b=game.ball, att=p.team===(b.shooter?b.shooter.team:game.off); if(!DF.on||!BRD.on||!BRD.chase||!rbOn()||b.state==='shot'&&!(b.touched&&b.tchR===b.releaseT&&game.time-b.tchT>=BRD.see+(att?BRD.late:0))||att&&game.players.some(q=>q.box===p)) return false; const R=dfBallT(p); if(R.t>8||game.teams[p.team].some(q=>q!==p&&dfUp(q)&&dfBallT(q).t<R.t-(isUser(q)?.1:1e-4))) return false;
  const dx=R.x-p.x, dz=R.z-p.z, d=Math.hypot(dx,dz)||1, run=5.3+p.a.speed*.016, jog=3.2+p.a.speed*.012, v=clamp(d/Math.max(.1,R.t)*1.15,1.2,run); p.rbT=game.time; dfWant(p,dx/d*v,dz/d*v,run,jog); return true;
}
function dfKeep(p){   // true: he is busy keeping somebody out. As soon as he sees where the ball comes down and is there before his man, he lets go of him and takes it
  if(!DF.on||!BRD.on||isUser(p)&&!game.autoDefOn) return boxOut(p); const b=game.ball, o=p.boxT===b.releaseT?p.boxO:null;
  if(o&&b.state==='shot'&&b.touched&&b.tchR===b.releaseT&&game.time-b.tchT>=BRD.see&&p.y<.02&&dfHave(p)<dfHave(o)+BRD.win){ if(p.box){ p.box.sealT=game.time+1.1; p.box.sealBy=p; } p.box=null; return false; }
  if(dfBox(p)) return true; if(!boxOut(p)) return false; const m=p.boxO; if(m&&!p.box&&distHoop(m)<distHoop(p)-.15&&Math.hypot(m.x-p.x,m.z-p.z)>.9){ p.boxO=null; return false; } p.rbT=game.time; if(m) dfFront(p,m,b.touched?b.landX:RIM.x,b.touched?b.landZ:RIM.z); return true;   // the man is past him: then he runs for the ball himself
}
function dfGrab(p,hd){   // how well he gets at a free ball: hardly, if somebody of the other side stands between him and the ball, or if he has just come down from his own lay-up. hd: how far he is from it
  if(!DF.on||!BRD.on) return 1; const b=game.ball; let k=p===b.shooter&&b.fromShot&&game.time-b.releaseT<BRD.ownT&&distHoop(p)<3?BRD.own:1; const dx=b.x-p.x, dz=b.z-p.z;
  for(const q of opponents(p)){ if(q.fall>0||q.y>p.y+.5) continue; const ox=q.x-p.x, oz=q.z-p.z, o=Math.hypot(ox,oz); if(o<1.1&&Math.hypot(b.x-q.x,b.z-q.z)<hd-.10&&ox*dx+oz*dz>.35*o*hd) k*=BRD.behind; } return k;
}
// Away from the ball he stands and takes a step now and then as long as his place is near (calm.js). When it is far, because the ball has gone to the other side or because he has just helped, he runs there and stops hard.
// far, near: his place is so far away that he runs, and so near that he is there (m); push: how hard he pushes himself off (m/s2, by difficulty), side: so much of it as long as he has not turned round yet; turn: so far away he turns to it, nearer than that he looks at the ball again (m); brake: how hard he stops himself (m/s2); tired: with less energy than this he saves his legs
const HUR={on:true, far:2.0, near:.5, push:[6,7.2,8.4], side:.45, turn:1.4, brake:4, tired:30}, dfHur=p=>game.time-p.hur<.03&&game.time>=p.hur;
const dfHurA=(p,x,z)=>HUR.push[dfLv(p)]*lerp(HUR.side,1,smooth(((x*Math.sin(p.yaw)+z*Math.cos(p.yaw))/(Math.hypot(x,z)||1)+.1)/.9));   // how hard he pushes himself off that way
function dfHurry(p,h){   // after setDesire: the place is p.goTo, which may be on its way itself
  const T=p.goTo; if(!DF.on||!HUR.on||!h||!T||T.t!==game.time||p.sta<HUR.tired||p.closeT>0) return; const dx=T.x-p.x, dz=T.z-p.z, d=Math.hypot(dx,dz); if(d<(dfHur(p)?HUR.near:HUR.far)) return;
  p.hur=game.time; const run=5.3+p.a.speed*.016, jog=3.2+p.a.speed*.012, v=Math.min(run,Math.sqrt(2*HUR.brake*Math.max(.1,d-HUR.near*.6)))/d, f=Math.min(1,4.5/(Math.hypot(T.vx,T.vz)||1)); dfWant(p,dx*v+T.vx*f,dz*v+T.vz*f,run,jog);
}
// Off the ball, as long as nobody goes for the ring, he drops towards the lane like somebody who may have to turn round at any moment. Whoever runs away from his man as fast as he can needs half a second to stop, and that is the half second a shooter is waiting for.
// v: how fast he goes away from a man who cannot shoot, and from a good shooter (m/s); three: what counts as that; d: only as long as his man is this far from the ring (m)
const ESY={on:true, v:[2.4,1.0], three:[54,80], d:5};
function dfEasy(p,m,h){
  if(!DF.on||!ESY.on||!m||!h||m===h||distHoop(m)<ESY.d||dfPlaces(p.team)) return; const D=DFT[p.team], W=p.desire; if(D.wall||D.lost||D.q===p||!(W.mag>0)) return;
  const x=p.x-m.x, z=p.z-m.z, l=Math.hypot(x,z)||1, fk=1-.2*tiredK(p,.7), run=(5.3+p.a.speed*.016)*fk, jog=(3.2+p.a.speed*.012)*fk, v=W.mag*(W.sprint?run:jog), vx=W.x*v, vz=W.z*v, over=(vx*x+vz*z)/l-Math.max(0,(m.vx*x+m.vz*z)/l)-lerp(ESY.v[0],ESY.v[1],clamp((m.a.three-ESY.three[0])/(ESY.three[1]-ESY.three[0]),0,1)); if(over>0) dfWant(p,vx-x/l*over,vz-z/l*over,run,jog);
}
// Two on the ball: the second one comes from the side he stands on and closes the way past the first.
function dfTrapOn(p,h){ const s=(p.x-h.x)*-(RIM.z-h.z)+(p.z-h.z)*(RIM.x-h.x); if(!(p.dfT>game.time)) p.dfTs=s>=0?1:-1; p.dfT=game.time+.3; }
function dfTrap(p,h){ if(!DF.on||!(p.dfT>game.time)||p.dfT>game.time+1||distHoop(h)>11) return false; p.defRole='ball'; dfTrack(p,h,.34,.90*p.dfTs); return true; }
// Away from the ball: as far off his own man as the pass to him takes to get there, on the side of the lane the man with the ball would drive through. The far side stands with one foot in the lane.
const OFF={near:[2.75,1.70], far:[4.7,3.0], lane:2.3};
function dfOff(p,man,h){   // his place, and when somebody is late for his man: between that man and his own
  const o=dfOffOwn(p,man,h), R=DFC[p.team], x=R.x; if(R.s!==p||!x||game.time-R.t>.3||game.time<R.t) return o; const d=distHoop(x)||1, k=Math.min(1,d*.4), e=distHoop(man)||1, q=Math.min(1,e*.4), L=SHR.lean, w=clamp(L[0]+(x.a.three-man.a.three)*L[1]+(Math.hypot(man.x-h.x,man.z-h.z)-Math.hypot(x.x-h.x,x.z-h.z))*L[2]+(dfCuts(x,h)?L[3]:0)-(dfCuts(man,h)?L[3]:0),.25,.85), mx=lerp(man.x+(RIM.x-man.x)/e*q,x.x+(RIM.x-x.x)/d*k,w), mz=lerp(man.z+(RIM.z-man.z)/e*q,x.z+(RIM.z-x.z)/d*k,w); o.x+=(mx-o.x)*R.f; o.z+=(mz-o.z)*R.f; return o; }
function dfOffOwn(p,man,h){
  const low=WALL.on&&dfPlan(p.team).low===p, o=_dff, hx=RIM.x-man.x, hz=RIM.z-man.z, hd=Math.hypot(hx,hz)||1, bx=h.x-man.x, bz=h.z-man.z, bl=Math.hypot(bx,bz)||1, by=low?WALL.by?1-smooth((hd-WALL.by[0])/(WALL.by[1]-WALL.by[0])):0:1; if(!(by>0)) return dfHome(p,man,h,o);
  if(low){ const k=Math.min(.62,hd*.4), x=man.x+hx/hd*k+bx/bl*.42, z=man.z+hz/hd*k+bz/bl*.42; dfHome(p,man,h,o); o.x+=(x-o.x)*by; o.z+=(z-o.z)*by; return o; }   // his own man is waiting under the ring: the last man stands with him, not beside him
  const sh=clamp((man.a.three-62)/24,0,1), g=brTeam(p.team)?clamp(brGap(man),.6,1.25):1;
  if(hd<3.6){ const k=Math.min(.62,hd*.4); o.x=man.x+hx/hd*k+bx/bl*.42; o.z=man.z+hz/hd*k+bz/bl*.42; return o; }   // under the ring he stays with him, half in front
  const weak=bl>7.4||man.x*h.x<0&&Math.abs(man.x-h.x)>6.2, L=weak?OFF.far:OFF.near; let sag=Math.min(lerp(L[0],L[1],sh)*g,hd*.62,bl*.52);
  const lx=RIM.x-h.x, lz=RIM.z-h.z, l2=lx*lx+lz*lz||1, ld=Math.sqrt(l2), k=clamp((-bx*lx-bz*lz)/l2,.15,Math.max(.2,1-OFF.lane/ld)), nx=weak?RIM.x-lx/ld*OFF.lane:h.x+lx*k, nz=weak?RIM.z-lz/ld*OFF.lane:h.z+lz*k, dx=nx-man.x, dz=nz-man.z, dl=Math.hypot(dx,dz)||1;   // the point of the way to the ring that is nearest to him
  sag=Math.min(sag,dl*.8); o.x=man.x+dx/dl*sag; o.z=man.z+dz/dl*sag; return o;
}
const _dff={x:0,z:0};
