// Team play without the ball: who stands where, who cuts, who fills the empty place, who runs which lane up the floor and who goes for a rebound.
// Everything is in the frame of the attack: the ring at z = 1.6, the half-way line at z = 14.
'use strict';
const TM_PLACE=[   // where the men of a modern half-court attack stand. v: what the place is worth, in: a place near the ring for a big man, c: corner
  {x:-6.95,z:1.5,v:1.7,c:1},{x:6.95,z:1.5,v:1.7,c:1},{x:-6.1,z:6.7,v:1},{x:6.1,z:6.7,v:1},{x:-2.9,z:9.0,v:.6},{x:2.9,z:9.0,v:.6},{x:0,z:9.7,v:.5},
  {x:-3.0,z:1.35,v:1,in:1},{x:3.0,z:1.35,v:1,in:1},{x:-2.7,z:5.9,v:.2,in:2},{x:2.7,z:5.9,v:.2,in:2}];
const TM={off:-1,flip:null,at:0,cutT:-9,swapT:0,B:{x:0,z:9}};
const tmBig=p=>clamp((76-p.a.three)/18,0,1);   // 1: he lives near the ring, 0: he belongs behind the line
const tmFree=p=>p.onCourt!==false&&!(p.fall>0);

function tmBall(){   // where the man with the ball is about to be
  const b=game.ball, h=b.holder||b.passTo, B=TM.B; let x=b.x, z=b.z; if(h){ x=h.x+(b.holder?h.vx*.45:0); z=h.z+(b.holder?h.vz*.45:0); }
  if(game.needClear&&h){ const a=Math.atan2(x-RIM.x,Math.max(z-RIM.z,1.5)); x=RIM.x+Math.sin(a)*8; z=RIM.z+Math.cos(a)*8; }
  if(z>11){ x=clamp(x*.6,-4,4); z=9.4; }   // still on the way: they set themselves up for the place where he will stop
  B.x=x; B.z=z; return B;
}
function tmPlan(men,B,pl){   // everybody gets the place that suits him and leaves room for the others: near his own way, away from the ball, both sides taken, somebody behind the ball
  const K=TM_PLACE, n=men.length; if(!n) return; const wide=pl&&pl.type==='iso'?6.4:5.1, roll=pl&&pl.stage==='roll'&&pl.type==='pnr', now=game.time;
  const base=men.map(p=>{ const big=tmBig(p); return K.map(k=>{ const db=Math.hypot(k.x-B.x,k.z-B.z);
    let c=Math.hypot(k.x-p.x,k.z-p.z)*.5+(p.tmK===k?0:1.1)-k.v; if(k.in){ c+=(1-big)*6; if(db<4) c+=(4-db)*2.2; if(k.in===1&&k.x*B.x>0) c+=1.1; if(roll) c+=3; if(k.in===2&&p.flashT>now) c-=3.2; } else { c+=big*(k.c?1.2:3.4); if(db<wide) c+=(wide-db)*1.9; } return c; }); });
  const cost=pick=>{ let c=0, L=0, R=0, S=0; for(let i=0;i<n;i++){ const a=K[pick[i]]; c+=base[i][pick[i]]; if(a.x<-2.5) L++; else if(a.x>2.5) R++; if(a.z>8) S=1; for(let j=0;j<i;j++){ const q=K[pick[j]]; if(a===q) return 1e9; const d=Math.hypot(a.x-q.x,a.z-q.z); if(d<4.9) c+=(4.9-d)*1.5; if(a.in&&q.in) c+=1.5; } }
    if(n>1&&(B.x>2.2&&!L||B.x<-2.2&&!R)) c+=3; if(n>2&&(!L||!R)) c+=2; if(B.z<6.4&&!S) c+=2.6; return c; };
  const pick=new Array(n).fill(0), used=new Array(K.length).fill(false), best={c:1e9,p:null};
  (function go(i,sum){ if(sum>=best.c+n*2) return; if(i===n){ const c=cost(pick); if(c<best.c){ best.c=c; best.p=pick.slice(); } return; } const b=base[i]; for(let k=0;k<K.length;k++){ if(used[k]) continue; used[k]=true; pick[i]=k; go(i+1,sum+b[k]); used[k]=false; } })(0,0);
  const cur=men.map(p=>K.indexOf(p.tmK)); if(!cur.includes(-1)&&cost(cur)<best.c+.9) return;   // no running about for a little
  men.forEach((p,i)=>{ const k=K[best.p[i]]; if(p.tmK!==k){ p.tmK=k; p.tmO=0; p.tmOT=0; } });
}
function tmCut(p,to,why){ const now=game.time; p.act={k:'cut',why,t0:now,x:to.x,z:to.z}; p.spot={x:to.x,z:to.z,cut:true}; TM.cutT=now; }
function tmEnd(p){ p.act=null; p.spot=null; }
function tmPassed(p,t){   // he has given the ball away: often he goes to the ring at once, past the shoulder of a man who looks after the ball
  if(game.mode!=='game'||game.size<2||game.play||game.needClear||p.team!==game.off||game.time-TM.cutT<2.5||p.z>10.5||distHoop(p)<4.6||distHoop(t)<4) return; const big=tmBig(p);
  if(Math.random()<.46-.2*big) tmCut(p,{x:RIM.x+(t.x>=p.x?1:-1)*1.0,z:RIM.z+1.9},'give');
}
function tmThink(team){   // once for the whole team, three times a second
  const b=game.ball, h=b.holder, pl=game.play&&game.play.team===team?game.play:null, now=game.time; if(TM.off!==team||TM.flip!==game.flip||now<TM.at-1){ TM.off=team; TM.flip=game.flip; TM.cutT=now-1; TM.swapT=now+rand(3,5); for(const p of game.players){ p.act=null; p.tmK=null; p.flashT=0; } } TM.at=now+.3;
  const B=tmBall(), men=game.teams[team].filter(p=>p!==h&&p!==b.passTo&&tmFree(p)&&!(pl&&(pl.screener===p||pl.shooter===p))), idle=men.filter(p=>!p.act);
  if(b.holder&&!pl&&!game.needClear&&!game.inb&&B.z<10.6&&h.z<10.6&&now-TM.cutT>3.2){
    for(const p of idle){ const g=guardOf(p), k=p.tmK; if(!g||!k||Math.hypot(k.x-p.x,k.z-p.z)>1.2) continue; const gd=Math.hypot(g.x-p.x,g.z-p.z), bd=Math.hypot(h.x-p.x,h.z-p.z), dh=distHoop(h);
      if(k.in){ if(k.in===1&&h.holdT>1.3&&dh>6&&!(p.flashT>now)&&Math.random()<.05){ p.flashT=now+2.2; TM.cutT=now-1.2; } continue; }   // the big man comes up to the elbow and shows his hands
      const lane=!game.teams[team].some(q=>q!==p&&q!==h&&distHoop(q)<2.6);   // somebody is under the ring already: no
      if(!lane||dh<5) continue; const over=gd<1.25&&bd<9&&distHoop(g)>distHoop(p)-.9, sleeps=gd>2.7&&k.x*h.x<0;
      if(Math.random()<(over?.16:sleeps?.07:.008)){ tmCut(p,{x:RIM.x+Math.sign(k.x||p.x||1)*.9,z:RIM.z+1.7},over?'back':'slash'); if(over&&game.defScheme[1-team]==='press') floatText('反跑',p.x,p.h+0.5,p.z,'#ffffff',13); break; } } }
  if(b.holder&&!game.needClear&&!game.inb&&h.z<11) for(const p of men){ const k=p.tmK; if(p.act||!k||k.in||now<(p.shakeT||0)||Math.hypot(k.x-p.x,k.z-p.z)>1) continue; const g=guardOf(p), gd=g?Math.hypot(g.x-p.x,g.z-p.z):9; if(gd>2.4||Math.random()>.10) continue;
    const l=distHoop(p)||1, far=k.c?1.5:1.9; p.shakeT=now+rand(...CUTS.every); p.act={k:'shake',t0:now,x:p.x+(RIM.x-p.x)/l*far*(k.c?.45:1),z:p.z+(k.c?far:(RIM.z-p.z)/l*far)}; }   // a few hard steps towards the ring and back out: he shakes his guard off before the ball may come
  tmPlan(men.filter(p=>!p.act||p.act.k!=='cut'),B,pl);
  if(!pl&&!game.needClear&&h&&h.z<10.6&&now>TM.swapT){ TM.swapT=now+rand(2.6,4.8);   // away from the ball two men change places, so that their guards have something to do
    const away=men.filter(p=>!p.act&&p.tmK&&!p.tmK.in&&p.tmK.x*B.x<=0&&Math.hypot(p.tmK.x-p.x,p.tmK.z-p.z)<1); for(let i=0;i<away.length;i++) for(let j=0;j<away.length;j++){ const p=away[i], q=away[j]; if(p===q||!p.tmK.c||q.tmK.c||p.tmK.x*q.tmK.x<0||p.act||q.act) continue; const d=Math.hypot(p.tmK.x-q.tmK.x,p.tmK.z-q.tmK.z); if(d>6.5) continue; const a=p.tmK, c=q.tmK, s=Math.sign(a.x); p.tmK=c; q.tmK=a; p.act={k:'swap',t0:now,x:s*7.05,z:(a.z+c.z)/2}; q.act={k:'swap',t0:now,x:s*5.0,z:(a.z+c.z)/2}; i=99; break; } }
}
const tmFetch=h=>{ if(!DF.on||!game.full||!h||h.a.handle>=72||h.z<13.2||game.inb) return null; let b=null; for(const q of teammates(h)) if(q.state==='idle'&&!(q.fall>0)&&!isUser(q)&&q.a.handle>h.a.handle+8&&(!b||q.a.handle>b.a.handle)) b=q; return b; };   // a big man with the ball in his own half: the one who comes to get it from him and brings it up
function tmOff(p,dt){   // a man without the ball while his team attacks (nobody has called a play for him): sets p.desire
  const b=game.ball, h=b.holder, now=game.time; if(TM.off!==p.team||TM.flip!==game.flip||now>=TM.at||TM.at>now+1) tmThink(p.team);
  if(p.act&&p.act.k==='cut'&&!p.spot) p.act=null; const A=p.act; if(A){ const dx=A.x-p.x, dz=A.z-p.z, d=Math.hypot(dx,dz), t=now-A.t0;
    if(A.k==='cut'){ if(d<.7||t>2.6||h&&distHoop(h)<3.6){ tmEnd(p); TM.at=0; } else { setDesire(p,A.x,A.z,true); return; } }
    else if(d<(A.k==='shake'?.45:.9)||t>(A.k==='shake'?1:1.6)){ p.act=null; if(A.k==='shake') p.popT=now+CUTS.out; } else { setDesire(p,A.x,A.z,false); return; } }
  const k=p.tmK; if(!k){ setDesire(p,p.x,p.z,false); return; }
  if(game.full&&h&&h!==p&&h.z>13.2&&tmFetch(h)===p){ const n=nearestOpp(h), s=n.p&&n.d<3?(n.p.x>h.x?-1:1):Math.sign(p.x-h.x)||1, x=clamp(h.x+s*3.2,-6.2,6.2); setDesire(p,x,Math.max(h.z-1.6,12.4),true); return; }
  if(game.full&&p.z>11.5&&k.z<10){   // up the floor: the wings run wide, the big man straight at the ring
    const fast=now-game.transT<5||h&&p.z>h.z-1, x=Math.abs(k.x)>4.5?Math.sign(k.x)*6.6:k.in?clamp(k.x,-1.4,1.4):Math.sign(k.x||p.x||1)*3.3; setDesire(p,x,Math.max(k.z,p.z-6),fast); return; }
  if(now>(p.tmOT||0)&&h){   // he looks for the place from which the ball can come to him: a step to the side is often enough
    p.tmOT=now+rand(.8,1.5); let bs=-1; const rx=k.x-RIM.x, rz=k.z-RIM.z, l=Math.hypot(rx,rz)||1, tx=k.c?0:rz/l, tz=k.c?1:-rx/l; for(const o of [p.tmO||0,-.8,0,.8]){ if(k.c&&o<0) continue; const x=k.x+tx*o, z=k.z+tz*o; let c=1.3; for(const q of game.players) if(q.team!==p.team&&q.team<2) c=Math.min(c,distToSeg(q,h,{x,z})); if(c>bs+.12){ bs=c; p.tmO=o; p.tmX=x; p.tmZ=z; } } }
  const o=p.tmO||0, x=o?p.tmX:k.x, z=o?p.tmZ:k.z, d=Math.hypot(x-p.x,z-p.z); if(d<.3){ p.desire.mag=0; return; }
  const pop=now<(p.popT||0); setDesire(p,x,z,d>4.2||pop&&d>1.3); if(d<1.6&&!pop) p.desire.mag=Math.min(p.desire.mag,.55);
}
// Rebounds: in the attack the big man and one more go in, the others get back in time; in defence whoever has nobody to hold off goes for the ball, one waits outside for the first pass.
function tmBoards(p){   // where he goes while a shot is up, or null: he goes for the ball
  const b=game.ball, LD=dfLand(p), lx=LD.x, lz=LD.z, att=p.team===(b.shooter?b.shooter.team:game.off), d=Math.hypot(p.x-lx,p.z-lz); if(d<2.2||!b.fromShot||b.state==='loose'&&b.y<1.6&&d<4) return null;
  const val=q=>Math.hypot(q.x-lx,q.z-lz)-(q.a.reb-60)*.05+(q===b.shooter&&distHoop(q)>4?2.5:0), L=game.teams[p.team].filter(tmFree).sort((q,r)=>val(q)-val(r)), i=L.indexOf(p); if(i<(DF.on&&BRD.on?att?tmCrash(p,i,d):game.size>=5?3:2:game.size>=5?2:1)) return null;
  const s=Math.sign(p.x)||(p.idx%2?1:-1), last=i===L.length-1; if(att) return game.full?{x:s*(last?1.2:3.4),z:last?13:10.6}:{x:s*2.6,z:8.8};
  return last&&!(DF.on&&BRD.on&&d<4.5)?{x:s*5.4,z:game.full?9.2:7.6}:DF.on&&BRD.on?{x:clamp(p.x,-2.5,2.5),z:clamp(p.z,2.7,4.3)}:{x:clamp(p.x,-3.4,3.4),z:clamp(p.z,3.4,5.6)};
}
function tmCrash(p,i,d){   // the attack sends in the man who stands best for it, one more only if he is near anyway, and those who have started when the shooter went up (rbSent in rebound.js). Whoever would have to run in from far outside does it only now and then (he makes up his mind once for every shot), the others get back
  if(p.crR!==game.ball.releaseT){ p.crR=game.ball.releaseT; p.crG=Math.random()<1-smooth((d-2.6)/3.6)*(.95-(p.a.reb-60)*.012); } return p.crG&&(i===0||i===1&&game.size>=5&&d<3.4+(p.a.reb-60)*.04)||rbSent(p)?9:0; }
// What a shot from here is worth once the guards have closed out: they will be nearer when the ball leaves his hand than they are when he makes up his mind. His own guard comes round to the front and goes up with him, unless he has been fooled just now.
function tmEP(p,lead=.55){
  const d=distHoop(p); if(d<2.6) return shotEP(p,p.x,p.z); const ux=(RIM.x-p.x)/d, uz=(RIM.z-p.z)/d; let best=0, sum=0;
  for(const q of game.players){ if(q.team===p.team||q.team>1||q.fall>0) continue; const dx=q.x-p.x, dz=q.z-p.z, D=Math.hypot(dx,dz)||.01; if(D>6.5) continue; const vr=-(dx*q.vx+dz*q.vz)/D, own=manOf(q)===p, go=q.biteT>0||q.stumbleT>0||q.screenedT>0?0:own?clamp(vr+2,0,5.8):clamp(vr,0,5), r=Math.max(.8,D-go*lead); if(r>ZONE_R) continue;
    const ang=Math.max(0,Math.acos(clamp((dx*ux+dz*uz)/D,-1,1))-(own&&go>0?1.6*lead:0)); let k=Math.max((DF.on&&HSIDE.on?dfSide(ang):ang<=ZONE_HALF?1:0)*(1-r/ZONE_R*.78),r<ZONE_BACK?(1-r/ZONE_BACK)*.62:0); k*=(1-ang/Math.PI*.35)*(.7+q.a.def/300)*(1+(q.h-p.h)*1.1)*(own?1.2+.2*smooth((1.6-D)/.4):1); const out=Math.max(q.biteT,q.stumbleT); if(out>0) k*=lerp(.95,.3,clamp((out-lead+.35)/.5,0,1)); k=Math.max(0,k); sum+=k; best=Math.max(best,k); }
  const sc=best+(sum-best)*.4; let l=0; while(l<4&&sc>=CONTEST_EDGES[l+1]) l++; const L=CONTEST[l], N=CONTEST[Math.min(4,l+1)], cf0=L.mul+(N.mul-L.mul)*(l<4?clamp((sc-CONTEST_EDGES[l])/(CONTEST_EDGES[l+1]-CONTEST_EDGES[l]),0,1):0);
  const three=isThree(p.x,p.z), ss=SHOT_STYLES[p.shot]||SHOT_STYLES.set, rating=three?p.a.three:d>3.6?p.a.mid:(p.a.mid+p.a.inside)/2, cf=1+(dfJump(cf0,p,sc)-1)*ss.cmul, win=dfTouch(L.win), tk=1+.55*tiredK(p,.6), s1=jumperSigma(rating,d,0,cf,win)*tk, s2=jumperSigma(rating,d,.06,cf,win)*tk;
  return (makeP(s1,s1*.55)+makeP(s2,s2*.55))/2*ptsFor(p.x,p.z);
}
// Is it good enough to take it now? Early on only a good shot is, towards the end of the 24 seconds nearly every one. After a step back too he looks first whether his guard is really gone.
const TM_BAR=[[14,1.02],[8,.97],[5,.90],[2.6,.72],[1.3,.4]];
function tmGood(p){ const c=Math.min(game.shotClock,game.full||!game.sudden?Math.max(game.gameClock,.1):99); let bar=0; for(const [t,v] of TM_BAR) if(c>t){ bar=v; break; } return tmEP(p)>=bar; }
// On his way in he looks up. If somebody waits for him in front of the ring he does not run into him: the ball goes to the one who has been left alone because of it, or he stops short and puts a floater over him.
// from, to: so far from the ring he does it; every: so often (s); see: how often he sees it; pass, flo: so much better it has to be; rim: what a lay-up is worth, by the hand in his face
const KOUT={on:true, from:4.9, to:1.6, every:.13, see:.75, pass:.05, flo:.03, rim:[1.62,1.36,1.10,.98,.82]};
function tmRim(p){   // what his lay-up will be worth when he is there: who can have a hand up in front of the ring by then
  const d=distHoop(p)||1, ux=(p.x-RIM.x)/d, uz=(p.z-RIM.z)/d, x=RIM.x+ux*.85, z=RIM.z+Math.max(uz*.85,-.2), T=Math.max(0,d-1.7)/Math.max(3.4,Math.hypot(p.vx,p.vz))+.46; let best=0, sum=0;
  for(const q of opponents(p)){ if(q.fall>0||q.biteT>0||q.stumbleT>0) continue; const r=.5+Math.max(0,dfGoT(q,x,z)-T)*4.6; if(r>ZONE_R) continue; const k=(1-r/ZONE_R*.78)*(distHoop(q)>d+.25?.55:1)*(.7+q.a.def/300)*(1+(q.h-p.h)*1.1)*1.3; sum+=k; best=Math.max(best,k); }
  const s=best+(sum-best)*.4; let l=0; while(l<4&&s>=CONTEST_EDGES[l+1]) l++; return lerp(KOUT.rim[l],KOUT.rim[Math.min(4,l+1)],l<4?clamp((s-CONTEST_EDGES[l])/(CONTEST_EDGES[l+1]-CONTEST_EDGES[l]),0,1):0);
}
function tmFloat(p){ const D=Math.max(1.6,distHoop(p)-.5), s=(.30-.0024*(p.a.inside+p.a.mid)/2)*(.9+D*.18)*dfFloat(contestAt(p,p.x,p.z)*1.15,p)*(1+.4*tiredK(p,.55)); return 1.94*Math.pow(erf(.2/s/Math.SQRT2),2); }   // and a floater from here
function tmOut(p,c){   // the best man to give it to
  let best=null; for(const t of teammates(p)){ if(t.state!=='idle'||t.fall>0||t.inbounder||!laneClear(p,t)) continue; const d=Math.hypot(t.x-p.x,t.z-p.z), dt=distHoop(t); if(d>10||c<d/15+.6||dt>9.4) continue; let near=9; for(const o of opponents(p)) near=Math.min(near,distToSeg(o,p,t)); const risk=DF.on&&LN.on?dfLaneBest(p,t).r+.01:near<1?.11:near<1.35?.05:.02;
    let v=dt<2.9?KOUT.rim[contestInfo(t,t.x,t.z).level]+(t.a.dunk>=70?.15:0):tmEP(t,d/17+.5); if(brTeam(p.team)) v=brWant(t,t.x,t.z,v); v=v*(1-risk)-risk*.5; if(!best||v>best.v) best={t,v}; } return best; }
function tmLook(p){   // true: he has done something about it
  const d=distHoop(p); if(!KOUT.on||!DF.on||p.mode!=='drive'||game.size<2||d>KOUT.from||d<KOUT.to||p.state!=='idle'||p.lookT>game.time&&p.lookT<game.time+1) return false; p.lookT=game.time+KOUT.every; if(Math.random()>KOUT.see) return false;
  const sp=Math.hypot(p.vx,p.vz), tw=sp>.5?((RIM.x-p.x)*p.vx+(RIM.z-p.z)*p.vz)/(d*sp):0, c=Math.min(game.shotClock,game.full||!game.sudden?Math.max(game.gameClock,.1):99), lay=tmRim(p), q=p.passCool<=0?tmOut(p,c):null, f=d>=2.7&&d<4.5&&sp>2.2&&tw>.4?tmFloat(p):0;
  if(q&&q.v>lay+KOUT.pass&&q.v>f-.03){ doPass(p,q.t,choosePassType(p,q.t)); return true; } if(f>lay+KOUT.flo&&(d<3.7||c<3)){ startFloater(p); return true; } return false;
}
// The ring is not left alone: when the man with the ball gets past his guard, the one who stands best for it steps into his way in front of the ring.
function tmHelp(p,h){   // where he has to go, or null: it is not his job
  const d=distHoop(h); if(d>6.2||h.team===p.team) return null; const g=guardOf(h), vr=((RIM.x-h.x)*h.vx+(RIM.z-h.z)*h.vz)/(d||1); if(vr<1&&d>3.2) return null;
  const past=!g||distHoop(g)>d+.15||g.stumbleT>0||g.fall>0||g.biteT>0||g.screenedT>0||vr>2.2&&Math.hypot(g.x-h.x,g.z-h.z)>1.3; if(!past||g===p) return null;
  const hx=h.x+h.vx*.3-RIM.x, hz=h.z+h.vz*.3-RIM.z, l=Math.hypot(hx,hz)||1, r=clamp(d*.45,.95,1.9), H={x:RIM.x+hx/l*r,z:RIM.z+Math.max(hz/l*r,-.3)}, val=q=>{ const m=manOf(q); return Math.hypot(q.x-H.x,q.z-H.z)-(q.a.block-50)*.012+(m&&m.a.three>74&&isThree(m.x,m.z)&&m.x*h.x>0&&Math.abs(h.x)>.8&&m.z<4?1.2:0); };
  let best=null, bs=4.6; for(const q of game.teams[p.team]){ if(q===g||!tmFree(q)||q.stumbleT>0) continue; const v=val(q); if(v<bs){ bs=v; best=q; } } return best===p?H:null;
}
function tmFaced(p,t){ const dx=t.x-p.x, dz=t.z-p.z, l=Math.hypot(dx,dz)||1; return game.players.some(q=>{ if(q.team===p.team||q.team>1||q.fall>0) return false; const x=q.x-p.x, z=q.z-p.z, d=Math.hypot(x,z)||.01; return d<1.7&&(x*dx+z*dz)/(d*l)>.8; }); }   // a guard stands right in front of the pass
// The ball is lost at the other end: first of all everybody runs back. Nobody chases the man with the ball over the whole floor, he is met near the half-way line.
function tmBack(p,h,man,tx,tz){ if(!game.full||h.z<15.2) return null; const on=h===man; return on?{x:h.x*.72,z:Math.min(h.z-4.2,14)}:{x:tx*.85,z:Math.min(tz,Math.max(man.z-2.6,4.5),12.6)}; }
