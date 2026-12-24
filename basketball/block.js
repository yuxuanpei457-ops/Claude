// ---------- blocks ----------
// A shot can be blocked while the ball is on its way up. A defender goes up so that he is at his highest when it leaves the hands, one hand goes to the place where that happens, and it is
// settled at the release who gets it: by the reach of his arm, by how close he is, by how good he is at it. The hand that is drawn is there at that very moment, and a hand that misses goes past the ball.
const BLK={ up:.858, fw:.02, sd:.103, gap:.19, stand:.40, lie:.95, sink:.10, lean:.090, bend:.32, turn:.58,   // the shoulder of the raised arm (height, front, side, in body heights), how far off the ball the open hand waits (m), how far from it he wants his own axis (m), where on the ball the palm lies (on his side of it, a little above the middle; in radii), how far the shoulder comes along when he bends over to it (body heights), how far that is bent, and how far he turns that shoulder to the front
  off:{std:.05,roll:.11,clutch:.05,rev:-.04,power:-.05,float:.23}, at:{std:1.245,roll:1.25,clutch:1.20,rev:1.26,power:1.22,float:1.18},   // where the ball leaves a shooter: in front of him, above his soles
  k:{std:.33,roll:.31,power:.33,clutch:.26,rev:.22,float:.20,shoot:.14}, me:1 }, _bks={x:0,y:0,z:0,t:0}, _bkP=[], _bke={}, _bka=new THREE.Vector3(), _bkb=new THREE.Vector3(), _bkc=new THREE.Vector3();
const blkMe=p=>isUser(p)&&!game.autoDefOn, blkArm=(p,k)=>{ const B=p.rig&&p.rig.B; return B?((B.len[8]+B.len[9])*.985+B.hand*k)*p.h:(.312+.11*k)*p.h; };   // from the shoulder to the palm (k .5) or to the finger tips (k .95)
const _bks2={l:0,f:0,tw:0}; function blkSh(h,sg,l,f){   // where the raised shoulder is (to his left, to the front) when the ball is l to his left and f in front of him: he turns that shoulder to a ball that is in front of him, an arm reaches a hand's width further that way
  const o=_bks2, d=Math.hypot(l,f), t=clamp(Math.PI/2-Math.abs(Math.atan2(sg*l,f)),0,BLK.turn)*(sg*l<0&&f<0?0:1), k=o.tw=lerp(.12,Math.max(.12,t),smooth((d-.14*h)/(.14*h))); o.l=sg*BLK.sd*h*Math.cos(k); o.f=BLK.fw*h+BLK.sd*h*Math.sin(k); return o;
}
const _bkv={s:null,t:0,n:0,x:0,y:0,z:0,vx:0,vy:0,vz:0};
function blkTrack(b,dt){   // how the ball moves in the hands of a man who goes up with it
  const s=b.holder, V=_bkv; if(!blkBusy(s)||s.released||s.pump){ V.s=null; return; } if(V.s!==s||V.t<game.time-.05){ V.s=s; V.n=0; V.vx=s.vx; V.vy=0; V.vz=s.vz; } else { const k=1-Math.exp(-dt*45); V.vx+=((b.x-V.x)/dt-V.vx)*k; V.vy+=((b.y-V.y)/dt-V.vy)*k; V.vz+=((b.z-V.z)/dt-V.vz)*k; V.n++; } V.x=b.x; V.y=b.y; V.z=b.z; V.t=game.time; blkPre(s);
}
const blkUp=(p,v,t)=>{ const q=v*(1-.1*tiredK(p,.5)); return Math.max(0,q*t-4.905*t*t); };
function blkSpot(s){   // where a man who goes up with the ball will let go of it, and in how many seconds
  const o=_bks; if(!s||s.released||s.pump||game.ball.holder!==s||s.ftShot) return null; const h=s.h; let x=s.x, z=s.z, f=0;
  if(s.state==='layup'&&s.lay){ const L=s.lay, K=LAYUPS[L.k]||LAYUPS.std, V=s.lvF||s.lv, l=Math.hypot(V.x,V.z)||1, run=s.jumped?0:Math.max(0,L.jt-s.t), air=L.jt+L.rel-Math.max(s.t,L.jt), g=s.euro||s.floater||L.k==='rev'?1:Math.min(.7,1.8/l), r=s.euro?.8:.92;
    x+=V.x*r*run; z+=V.z*r*run; if(s.euro&&run>0){ const a=Math.max(0,.14-s.t), e=-1.9*Math.min(a,run)+2.3*Math.max(0,run-a); x+=s.euro.x*e; z+=s.euro.z*e; } if(s.jumped){ x+=s.lv.x*air; z+=s.lv.z*air; } else { x+=V.x*g*air; z+=V.z*g*air; }
    o.t=run+air; f=BLK.off[L.k]||0; o.y=(BLK.at[L.k]||1.24)*h+blkUp(s,2.9+s.a.dunk*.004+(s.floater?0:K.vy),L.rel); }
  else if(s.state==='shoot'){ o.t=(isUser(s)&&s.userShot?s.idealT:s.aiRelease)-s.t; f=.235; o.y=1.235*h+Math.max(0,s.jumpV*(s.idealT-s.gather)-4.905*(s.idealT-s.gather)**2); }
  else if(s.state==='dunk'){ o.t=(s.dkT||0)+(s.dkF||.3)-s.t; const dx=s.x-RIM.x, dz=s.z-RIM.z, l=Math.hypot(dx,dz)||1; o.x=RIM.x+dx/l*.16; o.z=RIM.z+dz/l*.16; o.y=RIM.y+.27; return o; }
  else return null;
  const dx=RIM.x-x, dz=RIM.z-z, l=Math.hypot(dx,dz)||1, r=s.state==='shoot'?.05*h:0; o.x=x+dx/l*f*h-dz/l*r; o.z=z+dz/l*f*h+dx/l*r;
  const V=_bkv, b=game.ball; if(o.t<.13&&V.s===s&&V.n>6){ const k=smooth((.13-o.t)/.07), t=Math.max(0,o.t), g=s.state==='layup'?15*t*t:9*t*t; o.x=lerp(o.x,b.x+V.vx*t+dx/l*g,k); o.y=lerp(o.y,b.y+V.vy*t-(s.state==='layup'?13:3)*t*t,k); o.z=lerp(o.z,b.z+V.vz*t+dz/l*g,k); }   // the last moment before it leaves: it goes on the way it moves, slower up and faster to the ring
  if(s.state==='layup'&&!s.floater){ const ex=o.x-RIM.x, ez=o.z-RIM.z, e=Math.hypot(ex,ez)||1; if(e<.55){ o.x=RIM.x+ex/e*.55; o.z=RIM.z+ez/e*.55; } if(o.z<BOARD.z+.2) o.z=BOARD.z+.2; } return o;
}
const blkBusy=s=>s&&(s.state==='shoot'||s.state==='layup'||s.state==='dunk');
function blkMan(p){   // whom he goes up at: the man who is just going up with the ball
  const s=game.ball.holder; return s&&s.team!==p.team&&blkBusy(s)&&!s.released&&!s.pump&&Math.hypot(s.x-p.x,s.z-p.z)<2.4?s:null;
}
const blkVy=p=>(2.72+p.a.block*.0092)*(1-.12*tiredK(p,.55));   // how fast he leaves the floor: half a metre high, a born shot blocker two thirds
// The jump itself. A computer player waits until he can be high when the ball leaves the hands (the better he is at it, the better he times it), and flies to where that will be. The man you control goes up when you say so; he only leans over to the ball a little. true: not yet
function blkJump(p,j){
  const s=blkMan(p), me=blkMe(p), q=s&&blkSpot(s); p.bk=p.bkp=null; p.bkS=0; if(!q) return false; const rise=.12+blkVy(p)/9.81;
  if(!me&&p.contestOn===s&&!(p.bkW>game.time-.6&&p.bkW<game.time+.6)){ const w=q.t-rise*.93+gauss()*clamp(.115-p.a.block*.0008,.03,.09); if(w>.04){ p.contestT=w; p.bkW=game.time+w; return true; } } p.bkW=0;
  const O=blkTo(p,s,q), dx=p.x-q.x, dz=p.z-q.z, l=Math.hypot(dx,dz)||1, T=clamp(q.t,.24,.7); let vx=(O.x-p.x)/T, vz=(O.z-p.z)/T; const v=Math.hypot(vx,vz), mx=Math.max(me?2:2.5,(p.vx*vx+p.vz*vz)/(v||1)+.8); if(v>mx){ vx*=mx/v; vz*=mx/v; }   // who comes running flies on
  { const ex=vx-p.vx, ez=vz-p.vz, e=Math.hypot(ex,ez), c=me?2:2.6, f=e>c?c/e:1, k=!me?1:j.x*dx+j.z*dz>.35*l?0:smooth((2.6-Math.hypot(s.x-p.x,s.z-p.z))/.6); j.x=lerp(j.x,p.vx*.4+ex*f,k); j.z=lerp(j.z,p.vz*.4+ez*f,k); }   // (six tenths of his speed are added where this is used)
  const c=Math.cos(p.yaw), n=Math.sin(p.yaw), sx=-dx*c+dz*n, up=p.mo&&p.mo.ct&&p.mo.ct.s||0; p.bkS=up&&up*sx>-.18?up:Math.abs(sx)<.07?-1:sx>0?1:-1; return false;   // the hand he has up already, or the one on the side of the ball
}
function blkTo(p,s,q){   // where he wants to be when the ball leaves the other man's hands: an arm's length from it, on his side of it; beside him if he comes from behind
  const V=s.state==='layup'?s.lvF||s.lv:s.state==='dunk'?s.lv:null, vl=V?Math.hypot(V.x,V.z):0, dx=p.x-q.x, dz=p.z-q.z, l=Math.hypot(dx,dz)||1, o=_bkt; if(vl>.8){ const ux=V.x/vl, uz=V.z/vl; if(dx*ux+dz*uz<-.25&&l>.5){ const g=dz*ux-dx*uz>=0?1:-1; o.x=q.x-uz*g*.54-ux*.05; o.z=q.z+ux*g*.54-uz*.05; return o; } }
  const k=Math.min(l,BLK.stand)/l; o.x=q.x+dx*k; o.z=q.z+dz*k; return o;
}
const _bkt={x:0,z:0}, blkPair=(a,c)=>a.team!==c.team&&(a.state==='jump'&&a.jumpKind==='block'&&blkBusy(c)||c.state==='jump'&&c.jumpKind==='block'&&blkBusy(a));   // a man who goes up at a shot goes up close to him
function blkWatch(p){   // a computer player near a man who drives to the ring: he goes to where the ball will come and goes up with him
  if(p.state!=='idle'||p.y>0||p.stumbleT>0||p.biteT>0||p.fall>0||p.screenedT>0||game.mode!=='game'||blkMe(p)) return; const s=blkMan(p); if(!s||s.state==='shoot') return; const q=blkSpot(s); if(!q||q.t<.05) return;
  p.bkN=game.time; const l=Math.hypot(q.x-p.x,q.z-p.z), O=blkTo(p,s,q), dx=O.x-p.x, dz=O.z-p.z, d=Math.hypot(dx,dz)||1e-3; if(d<3){ p.desire.x=dx/d; p.desire.z=dz/d; p.desire.mag=Math.min(1,d/.45); p.desire.sprint=d>.7; }
  const k=game.time-s.t; if(p.contestT>=0||Math.abs(k-(p.bkK??-9))<.05) return; const rise=(.12+blkVy(p)/9.81)*.93, w=q.t-rise; if(w>.22) return;
  if(w<-.20){ p.bkK=k; return; } if(l>.8&&d/q.t>Math.max(2.6,(p.vx*dx+p.vz*dz)/d+1.1)) return; p.bkK=k; if(Math.random()>.74+(p.a.block-60)*.006-.25*tiredK(p,.5)) return;   // too late, too far, or he stays down with his hands up
  p.contestOn=s; p.contestT=Math.max(0,w+gauss()*clamp(.115-p.a.block*.0008,.03,.09)); p.bkW=game.time+p.contestT;
}
function blkFace(p,sp){   // he looks at the ball he goes up for, and has turned to it before he leaves the floor: in the air it is too late. In full run only on the last steps
  if(p.team===game.off||p.fall>0||!(p.state==='jump'?p.jumpKind==='block':p.state==='idle'&&(p.contestT>=0&&p.contestOn||game.time-(p.bkN??-9)<.1))) return null; const s=blkMan(p), q=s&&blkSpot(s); if(!q) return null;
  if(p.state==='jump'){ const V=p.jvT>0||p.jw>0?p.jv:null, vx=V?V.x:p.vx, vz=V?V.z:p.vz, dx=q.x-p.x-vx*q.t, dz=q.z-p.z-vz*q.t; return Math.hypot(dx,dz)>.25?Math.atan2(dx,dz):null; } const a=Math.atan2(q.x-p.x,q.z-p.z); if(!(sp>3.7)) return a; const r=Math.atan2(p.vx,p.vz); return r+angDiff(r,a)*smooth((.60-q.t)/.25);
}
function blkFit(d,ox,oy,oz,t,y){   // how far the ball is from his raised shoulder in t seconds, when he is at height y: against what his arm can reach
  const h=d.h, c=Math.cos(d.yaw), sn=Math.sin(d.yaw), sg=d.bkS||1, ax=d.x+d.vx*t, az=d.z+d.vz*t, o=_bkf, H=blkSh(h,sg,(ox-ax)*c-(oz-az)*sn,(ox-ax)*sn+(oz-az)*c), ex=ox-ax-H.l*c-H.f*sn, ez=oz-az+H.l*sn-H.f*c, el=Math.hypot(ex,ez), e=BLK.lie*BALL_R*Math.min(1,el/.15)/(el||1), dx=ex-ex*e, dz=ez-ez*e; o.dy=oy+BLK.sink*BALL_R-(y+BLK.up*h); o.r=Math.hypot(Math.max(0,Math.hypot(dx,dz)-BLK.lean*h),o.dy); o.f=dx*sn+dz*c; o.ok=o.dy>-.02&&o.f>-.10*h; return o;
}
const _bkf={r:0,dy:0,f:0,ok:false}, blkSees=(d,s)=>d.state==='jump'&&d.jumpKind==='block'&&!(d.fall>0||d.down>0)&&Math.hypot(d.x-s.x,d.z-s.z)<2.2, blkKind=s=>s.state==='layup'&&s.lay?s.floater?'float':s.lay.k:'shoot';
const blkOdds=(d,s,mg)=>{ const K=(BLK.k[blkKind(s)]||.3)*(s.fade?.4:1); return clamp((blkMe(d)?BLK.me*K/.33:K)*(.45+.55*clamp(mg,0,1))*(1+(d.a.block-62)*.012)*(1-(s.state==='shoot'?0:(s.a.inside-76)*.008))*(1-.3*tiredK(d,.5)),.02,.85); };   // how often he gets it when his hand can be there: a little less than half for a good one, more when the ball is well inside his reach, and more for the man you jump with yourself
const blkFoul=(d,s)=>game.mode==='game'&&!game.shotFoul&&Math.random()<clamp(.03+.06*tiredK(d,.5)+(Math.hypot(d.x-s.x,d.z-s.z)<.7?.05:0)+(d.h<s.h-.05?.02:0),.02,.16)*(blkMe(d)?.7:1);   // he gets the arm, not the ball
function blkPre(s){   // the last moment before the ball leaves the hands: whoever is up there and near enough gets to it or does not. A hand that gets it goes to the ball now and is on it when it leaves; one that does not stays a hand's width off
  const k=game.time-s.t, q=blkSpot(s); if(s.ftShot||s.state==='dunk'||!q||q.t>.085||Math.abs(k-(s.bkP??-9))<.05) return; s.bkP=k; for(const d of opponents(s)){ d.bkp=null; if(!blkSees(d,s)||d.jw>0) continue; const t=Math.max(0,q.t), F=blkFit(d,q.x,q.y,q.z,t,d.y+d.vy*t-4.905*t*t), R=blkArm(d,.88); if(F.ok&&F.r<R&&d.y>.06){ const foul=blkFoul(d,s); d.bkp={s,k,at:game.time+t,foul,hit:!foul&&!game.shotFoul&&Math.random()<blkOdds(d,s,(R-F.r)/(.10*d.h))}; } }
}
function blkGo(b){   // the ball has just left the hands: who gets to it, where and when
  const s=b.shooter; b.blk=null; for(const d of game.players) d.bk=null; if(!s||b.ftShot||b.slam||b.heave||b.state!=='shot') return;
  const P=_bkP, q=Object.assign(_bke,{x:b.x,y:b.y,z:b.z,vx:b.vx,vy:b.vy,vz:b.vz,wx:b.wx,wy:b.wy,wz:b.wz}), ev={}; let n=0; for(;n<42;n++){ const o=P[n]||(P[n]={x:0,y:0,z:0}); o.x=q.x; o.y=q.y; o.z=q.z; ballStep(q,1/120,ev); if(q.vy<-.25||ev.rim||ev.board||q.y>RIM.y-.12&&Math.hypot(q.x-RIM.x,q.z-RIM.z)<RIM.r+BALL_R*.6) break; }   // on its way down, on the glass or over the ring nobody may touch it any more
  let best=null;
  for(const d of opponents(s)){ if(!blkSees(d,s)) continue; const pre=d.bkp&&d.bkp.s===s&&Math.abs(d.bkp.at-game.time)<.12?d.bkp:null;
    const h=d.h, c=Math.cos(d.yaw), sn=Math.sin(d.yaw), sg=d.bkS||1, R=blkArm(d,.88), K=d.mo&&d.mo.pq&&d.mo.pq[sg>0?0:1]; let y=d.y, vy=d.vy, w=d.jw||0, T=-1, r0=9, bt=0, mg=0;
    for(let i=0;i<=n&&i<P.length;i++){ const t=i/120, o=P[i], F=blkFit(d,o.x,o.y,o.z,t,y), r=F.r; if(r<r0){ r0=r; bt=i; }
      if((T<0||T<4)&&y>.06&&r<R+(pre&&pre.hit&&i<3?.07:0)&&F.ok){ const l=K?Math.hypot(o.x-(d.x+K.x*c+K.z*sn),o.y-(d.y+K.y),o.z-(d.z-K.x*sn+K.z*c))-BALL_R:.2; if(l<.05+t*9){ T=i; mg=(R-r)/(.10*h); if(pre&&pre.hit) break; } } if(w>0){ w-=1/120; if(w<=0) vy=d.jvy; } else { vy-=9.81/120; y=Math.max(0,y+vy/120); } }
    const o=P[T>=0?T:bt]; d.bk={t0:game.time,T:(T>=0?T:bt)/120,x:o.x,y:o.y,z:o.z,hit:false,near:T>=0,at:0}; if(T<0&&!(pre&&pre.foul)) continue;
    if(!game.shotFoul&&(pre?pre.foul:blkFoul(d,s))){ registerFoul(d,'shoot'); game.shotFoul={d,o:s,pts:b.pts}; for(const o of opponents(s)) if(o.bk) o.bk.hit=false; if(!b.green&&Math.random()<.6){ const a=Math.random()*6.283; b.vx+=Math.cos(a)*.45; b.vz+=Math.sin(a)*.45; } best=null; break; }
    if(b.green||game.shotFoul) continue;
    if((pre?pre.hit:Math.random()<blkOdds(d,s,mg))&&(!best||d.bk.T<best.bk.T)){ if(best) best.bk.hit=false; best=d; d.bk.hit=true; } }
  if(best) b.blk={d:best,T:best.bk.T};
}
function blkTick(b){   // called while a shot is in the air
  if(b.blkT!==b.releaseT){ b.blkT=b.releaseT; blkGo(b); } const K=b.blk; if(!K||b.touched||b.scored||game.time-b.releaseT<K.T-1e-6) return false; b.blk=null; blkHit(b,K.d,b.shooter); return true;
}
function blkHit(b,d,s,rim){   // the hand is on it
  const h=d.h, sg=d.bkS||1, c=Math.cos(d.yaw), sn=Math.sin(d.yaw), sx=d.x+sg*BLK.sd*h*c, sz=d.z-sg*BLK.sd*h*sn, ax=b.x-RIM.x, az=b.z-RIM.z, al=Math.hypot(ax,az)||1; let fx=b.x-sx, fz=b.z-sz; const fl=Math.hypot(fx,fz)||1; fx/=fl; fz/=fl; if(fl<.12){ fx=sn; fz=c; }
  const to=-(fx*ax+fz*az)/al; if(to>.25){ const px=-az/al, pz=ax/al, g=fx*px+fz*pz>=0?1:-1; fx=px*g*.92+ax/al*.4; fz=pz*g*.92+az/al*.4; const l=Math.hypot(fx,fz)||1; fx/=l; fz/=l; }   // he comes from behind: he sweeps it past the ring, not into it
  let bs=-1e9, V=null; const n=d.a.block>74?4:3; for(let i=0;i<n;i++){ const a=gauss()*.42, ca=Math.cos(a), sa=Math.sin(a), v=rand(2.8,5.6), vx=(fx*ca+fz*sa)*v, vz=(-fx*sa+fz*ca)*v, vy=rand(-1.4,1.9), t=(vy+Math.sqrt(vy*vy+2*G*Math.max(0,b.y-1)))/G, x=b.x+vx*t, z=b.z+vz*t; let k=Math.abs(x)>COURT.x1-.3||z<.1||z>courtLen()-.1?-2.2:0; for(const o of game.players){ if(o===d||o===s||o.team>1) continue; const l=Math.hypot(o.x-x,o.z-z); k+=(o.team===d.team?1:-.8)*Math.max(0,1-l/2.6); } k+=Math.random(); if(k>bs){ bs=k; V=[vx,vy,vz]; } }   // a good shot blocker knows where his own men are
  b.vx=V[0]; b.vy=V[1]; b.vz=V[2]; b.wx=b.wy=b.wz=0; b.state='loose'; b.tipT=game.time; b.lastTeam=d.team; b.slam=false; d.stats.blk++; if(d.bk){ d.bk.at=game.time; d.bk.dx=fx; d.bk.dz=fz; d.bk.x=b.x; d.bk.y=b.y; d.bk.z=b.z; }
  floatText(rim?'封盖扣篮!!':'盖帽!',d.x,d.y+h*1.33+.42,d.z,'#ff5a5a',rim?25:22); sBlock(); rpNote('block',d,rim?4.4:3,rim?{with:s,text:'封盖扣篮'}:{with:s}); game.cheer=Math.max(game.cheer,d.team===0?(rim?2.4:1.6):rim?1:.6); game.cheerT=d.team;
}
function blkDunk(s){   // a hand on the ball at the ring, before it goes down: rare, and only for a man who is up there with him
  for(const d of opponents(s)){ if(d.state!=='jump'||d.jumpKind!=='block'||!(d.y>.12)) continue; const h=d.h, c=Math.cos(d.yaw), sn=Math.sin(d.yaw), sg=d.bkS||1, dx=s.x-RIM.x, dz=s.z-RIM.z, l=Math.hypot(dx,dz)||1, x=RIM.x+dx/l*.16, y=RIM.y+.27, z=RIM.z+dz/l*.16, H=blkSh(h,sg,(x-d.x)*c-(z-d.z)*sn,(x-d.x)*sn+(z-d.z)*c), r=Math.hypot(Math.max(0,Math.hypot(x-(d.x+H.l*c+H.f*sn),z-(d.z-H.l*sn+H.f*c))-BLK.lean*h),y-(d.y+BLK.up*h))-BALL_R*.6, R=blkArm(d,.88); d.bk={t0:game.time,T:0,x,y,z,hit:false,near:r<R,at:0}; if(r>=R) continue;
    if(Math.random()<clamp(.20*(.4+.6*clamp((R-r)/(.10*h),0,1))*(1+(d.a.block-62)*.012)*(1-(s.a.dunk-80)*.012)*(blkMe(d)?1.6:1),.02,.5)){ d.bk.hit=true; return d; } }
  return null;
}
// The hand that is drawn. x: where the palm goes (seen from him), n: the way it looks. Before the release it waits at the place where the ball will come, a little off it; then it goes to the ball, or past it, and on in the same swing.
function blkHand(p,m,sd,h,c,s,px,pz,x,n,dt){
  const q=m.bq||(m.bq={w:0,tw:.12,gx:0,gy:0,gz:0,t:-9}), b=game.ball, now=game.time+((game.fa??1)-1)/120, py=motHigh(p), S=_bka.set(sd*BLK.sd*h,BLK.up*h,BLK.fw*h), B=p.bk, G=_bkb, E=_bkc, N=_bkn; let on=1, wait=0;
  const body=(X,Y,Z,v)=>{ const dx=X-px, dz=Z-pz; return v.set(dx*c-dz*s,Y-py,dx*s+dz*c); }, lay=(off,up)=>{ N.set(G.x-S.x,0,G.z-S.z); const l=N.length(); if(l>.02) N.multiplyScalar(1/l); N.lerp(_bkd.set(0,0,1),1-Math.min(1,l/.15)).normalize(); G.addScaledVector(N,-off); G.y+=up; };   // the palm lies on his side of the ball and looks at it
  if(B&&now-B.t0<B.T+.34){ const t=Math.max(0,now-B.t0), T=Math.max(B.T,B.hit?.012:.05); if(B.p0===undefined) B.p0=q.t>game.time-.1?[q.gx,q.gy,q.gz]:null;
    body(B.x,B.y,B.z,G); lay(B.hit?BALL_R*BLK.lie:BALL_R+.15,B.hit?BALL_R*BLK.sink:-.05); if(t<T){ if(B.p0){ const u=t/T; G.lerpVectors(body(B.p0[0],B.p0[1],B.p0[2],_bkd),G,u*u*(1.6-.6*u)); } }
    else { const a=1-Math.exp(-(t-T)/.06), k=B.hit?.52:.34; if(B.dx!==undefined) E.set(B.dx*c-B.dz*s,0,B.dx*s+B.dz*c); else E.copy(N); G.addScaledVector(E,k*.62*a); G.y-=k*.80*a; on=1-smooth((t-T-.10)/.22); } }   // and on in the same swing
  else { const M=blkMan(p), R=M&&blkSpot(M); if(R){ const Y=p.bkp, u=Y&&Y.hit&&Y.s===M&&Y.at>now-.05?smooth(1-(Y.at-now)/.085):0; body(R.x,R.y,R.z,G); lay(lerp(BALL_R+BLK.gap,BALL_R*BLK.lie+(isUser(M)?.05:0),u),lerp(.05,BALL_R*BLK.sink,u)); q.t=game.time; wait=1-u; } else on=0; }
  if(on&&G.z<-.05*h) on*=smooth((G.z+.30*h)/(.25*h)); motFollow(q,'w',on,on>q.w?30:12,dt); if(!(q.w>.003)) return 0;
  if(on){ { const H=blkSh(h,sd,G.x,G.z); motFollow(q,'tw',H.tw,q.w>.05?22:400,dt); S.x=sd*BLK.sd*h*Math.cos(q.tw); S.z=BLK.fw*h+BLK.sd*h*Math.sin(q.tw); } E.copy(G).sub(S); let l=E.length()||1; const mx=blkArm(p,.44), eh=Math.hypot(E.x,E.z)||1e-3, a=smooth((l-.33*h)/(.10*h)); q.a=a; q.lx=E.x/eh; q.lz=E.z/eh; { const j=Math.min(eh,BLK.lean*h*a)/eh; S.x+=E.x*j; S.z+=E.z*j; E.copy(G).sub(S); l=E.length()||1; } if(l>mx) E.multiplyScalar(mx/l); if(E.y<.10*h) E.y=lerp(E.y,.10*h,.7); G.copy(S).add(E); if(wait){ const d=body(b.rx??b.x,b.ry??b.y,b.rz??b.z,_bkd).sub(G).multiplyScalar(-1), k=d.length()||1, r=BALL_R*.96+.055*wait; if(k<r) G.addScaledVector(d,(r-k)/k); } q.gx=px+G.x*c+G.z*s; q.gy=py+G.y; q.gz=pz-G.x*s+G.z*c; (q.v||(q.v=new THREE.Vector3())).copy(G); (q.n||(q.n=new THREE.Vector3())).copy(N); }   // while the ball is still in the other man's hands the open hand stays off it
  if(q.v){ x.lerp(q.v,Math.min(1,q.w)); n.lerp(_bkd.set(q.n.x,q.n.y-.12,q.n.z),.8*q.w).normalize(); } return q.w;
}
function blkBody(p,m,e,dt){   // the trunk with it: a little open and stretched while he waits for the ball, then the shoulder comes through with the hand
  const a=motAir(p), k=smooth(a[0]/.16)*smooth(a[1]/.20), B=p.bk, t=B?game.time-B.t0-B.T+.03:-1, u=t>0&&t<.6?smooth(t/.12)*(1-smooth((t-.18)/.28)):0; q=m.bq, b=m.bb||(m.bb={x:0,z:0}); motFollow(b,'x',q&&q.w>.01?BLK.bend*q.a*q.lx*q.w:0,16,dt); motFollow(b,'z',q&&q.w>.01?BLK.bend*q.a*q.lz*q.w:0,16,dt);   // he bends over to a ball that is far from him, and stretches up to one that is above him
  const far=Math.min(1,Math.hypot(b.x,b.z)/BLK.bend); e.on=true; e.tw=-m.upS*lerp(lerp(.12,q&&q.tw||.12,q?Math.min(1,q.w):0),.56,u)*k; e.r=(b.x-m.upS*(.14-.05*u)*(1-far))*k; e.ln=(b.z-.04*(1-far)+.20*u)*k;
}
const _bkd=new THREE.Vector3(), _bkn=new THREE.Vector3();
