// ---------- blocks ----------
// A shot can be blocked while the ball is on its way up. A defender goes up so that he is at his highest when it leaves the hands, one hand goes to the place where that happens, and it is
// settled at the release who gets it: by the reach of his arm, by how close he is, by how good he is at it. The hand that is drawn is there at that very moment, and a hand that misses goes past the ball.
const BLK={ dive:6.2, far:[.45,.18], up:.858, fw:.02, sd:.103, gap:.19, stand:.40, lie:.95, sink:.10, lean:.090, bend:.32, turn:.58, lead:.030,   // the shoulder of the raised arm (height, front, side, in body heights), how far off the ball the open hand waits (m), how far from it he wants his own axis (m), dive: the fastest he flies at a ball that is far away (m/s); far: how often a computer player throws himself at a lay-up and at a jump shot he could not reach otherwise; where on the ball the palm lies (on his side of it, a little above the middle; in radii), how far the shoulder comes along when he bends over to it (body heights), how far that is bent, how far he turns that shoulder to the front, and how much earlier the hand is sent off because the arm follows it a little late (s)
  off:{std:.16,roll:.176,clutch:.13,rev:-.017,power:.168,float:.199}, side:{std:.075,roll:.058,clutch:-.111,rev:-.05,power:.06,float:.075}, at:{std:1.155,roll:1.146,clutch:1.167,rev:1.22,power:1.205,float:1.13},   // where the ball leaves a shooter: in front of him, on the side of the hand that has it, above his soles
  go:{T:[0,.017,.05,.083,.117,.15], std:[[0,-.001,.004],[-.001,-.002,.007],[-.003,-.008,.053],[-.017,-.015,.140],[-.029,-.025,.241],[-.048,-.033,.336]], power:[[0,-.001,.017],[-.001,-.002,.020],[-.008,.001,.093],[-.021,.004,.192],[-.033,.009,.294],[-.050,.010,.390]],   // how far it still goes from where it is, so many seconds before (the same three; tests/gomeas.sh)
    clutch:[[-.007,.003,.016],[-.008,.003,.018],[-.025,.007,.081],[-.039,.002,.150],[-.049,-.003,.224],[-.058,-.007,.282]], rev:[[-.040,.012,.012],[-.037,.021,.020],[-.039,.056,.066],[-.059,.073,.114],[-.081,.079,.171],[-.095,.081,.231]], roll:[[0,0,0],[-.004,-.003,.018],[-.007,-.012,.072],[-.011,-.027,.136],[-.021,-.044,.218],[-.034,-.058,.297]],
    float:[[0,0,0],[.013,0,.031],[.047,-.002,.138],[.065,-.011,.255],[.047,-.003,.367],[-.011,-.001,.460]], shoot:[[.040,0,.047],[.052,-.001,.070],[.074,-.006,.134],[.073,-.011,.185],[.063,-.014,.230],[.054,-.014,.273]]},
  k:{std:.33,roll:.31,power:.33,clutch:.26,rev:.22,float:.20,shoot:.13}, me:1, ai:.31 }, _bks={x:0,y:0,z:0,t:0}, _bkP=[], _bke={}, _bka=new THREE.Vector3(), _bkb=new THREE.Vector3(), _bkc=new THREE.Vector3();
const blkMe=p=>isUser(p)&&!game.autoDefOn, blkArm=(p,k)=>{ const B=p.rig&&p.rig.B; return B?((B.len[8]+B.len[9])*.985+B.hand*k)*p.h:(.312+.11*k)*p.h; };   // from the shoulder to the palm (k .5) or to the finger tips (k .95)
const _bks2={l:0,f:0,tw:0}, blkTilt=p=>p.bkD?p.bkD.phi:0, blkUpY=(h,a)=>(a?.53+(BLK.up-.53)*Math.cos(a):BLK.up)*h, blkUpZ=(h,a)=>a?(BLK.up-.53)*Math.sin(a)*h:0;   // how high and how far in front of his feet the shoulder is when his whole body leans forward by a
function blkSh(h,sg,l,f,z=0){   // where the raised shoulder is (to his left, to the front) when the ball is l to his left and f in front of him: he turns that shoulder to a ball that is in front of him, an arm reaches a hand's width further that way
  const o=_bks2, d=Math.hypot(l,f-z), t=clamp(Math.PI/2-Math.abs(Math.atan2(sg*l,f-z)),0,BLK.turn)*(sg*l<0&&f-z<0?0:1), k=o.tw=lerp(.12,Math.max(.12,t),smooth((d-.14*h)/(.14*h))); o.l=sg*BLK.sd*h*Math.cos(k); o.f=z+BLK.fw*h+BLK.sd*h*Math.sin(k); return o;
}
const _bkv={s:null,t:0,n:0,x:0,y:0,z:0,vx:0,vy:0,vz:0};
function blkTrack(b,dt){   // how the ball moves in the hands of a man who goes up with it
  const s=b.holder, V=_bkv; b.swOut=0; b.swT=-9; if(!blkBusy(s)||s.released||s.pump){ V.s=null; return; } if(V.s!==s||V.t<game.time-.05){ V.s=s; V.n=0; V.vx=s.vx; V.vy=0; V.vz=s.vz; } else { const k=1-Math.exp(-dt*45); V.vx+=((b.x-V.x)/dt-V.vx)*k; V.vy+=((b.y-V.y)/dt-V.vy)*k; V.vz+=((b.z-V.z)/dt-V.vz)*k; V.n++; } V.x=b.x; V.y=b.y; V.z=b.z; V.t=game.time; blkPre(s);
}
function blkSpot(s){   // where a man who goes up with the ball will let go of it, and in how many seconds
  const o=_bks; if(!s||s.released||s.pump||game.ball.holder!==s||s.ftShot) return null; const h=s.h; let x=s.x, z=s.z, f=0;
  if(s.state==='layup'&&s.lay){ const L=s.lay, K=LAYUPS[L.k]||LAYUPS.std, V=s.lvF||s.lv, l=Math.hypot(V.x,V.z)||1, run=s.jumped?0:Math.max(0,L.jt-s.t), air=L.jt+L.rel-Math.max(s.t,L.jt), g=s.euro||s.floater||L.k==='rev'?1:Math.min(.7,1.8/l), r=s.euro?.8:.92;
    x+=V.x*r*run; z+=V.z*r*run; if(s.euro&&run>0){ const a=Math.max(0,.14-s.t), e=-1.9*Math.min(a,run)+2.3*Math.max(0,run-a); x+=s.euro.x*e; z+=s.euro.z*e; } if(s.jumped){ x+=s.lv.x*air; z+=s.lv.z*air; } else { x+=V.x*g*air; z+=V.z*g*air; }
    o.t=run+air; f=BLK.off[L.k]||0; o.sy=Math.max(0,layVy(s)*L.rel-4.905*L.rel*L.rel); o.y=(BLK.at[L.k]||1.24)*h+o.sy; }
  else if(s.state==='shoot'){ o.t=(isUser(s)&&s.userShot?s.idealT:s.aiRelease)-s.t; f=(s.hdV||hdSig(s)).en[2]+.008; o.sy=Math.max(0,s.jumpV*(s.idealT-s.gather)-4.905*(s.idealT-s.gather)**2); o.y=(hdRelH(s)-.022)*h+o.sy; }
  else if(s.state==='dunk'){ o.t=(s.dkT||0)+(s.dkF||.3)-s.t; const dx=s.x-RIM.x, dz=s.z-RIM.z, l=Math.hypot(dx,dz)||1; o.x=RIM.x+dx/l*.16; o.z=RIM.z+dz/l*.16; o.y=RIM.y+.27; o.sx=s.x+s.vx*o.t; o.sz=s.z+s.vz*o.t; o.sy=Math.max(.5,s.y); return o; }
  else return null; o.sx=x; o.sz=z;   // and where he is himself then
  const dx=RIM.x-x, dz=RIM.z-z, l=Math.hypot(dx,dz)||1, r=s.state==='shoot'?(s.hdV||hdSig(s)).en[0]*(hdLeft(s)?-h:h):-(BLK.side[s.floater?'float':s.lay.k]||0)*(s.lay.hand||1)*h; o.x=x+dx/l*f*h-dz/l*r; o.z=z+dz/l*f*h+dx/l*r;
  if(o.t<.14&&game.ball.holder===s){ const T=BLK.go.T, K=BLK.go[s.state==='shoot'?'shoot':s.floater?'float':s.lay.k]||BLK.go.std, t=Math.max(0,o.t); let i=0; while(i<T.length-2&&t>T[i+1]) i++; const u=clamp((t-T[i])/(T[i+1]-T[i]),0,1), A=K[i], B=K[i+1], k=smooth((.14-t)/.05), b=game.ball, g=(s.state==='shoot'?hdLeft(s)?-1:1:-(s.lay.hand||1))*h, F=lerp(A[0],B[0],u)*h, S=(s.state==='shoot'?-1:1)*lerp(A[1],B[1],u)*g, y0=o.y-(s.state==='shoot'?hdRelH(s)-.022:BLK.at[s.floater?'float':s.lay.k]||1.18)*h;
    o.x=lerp(o.x,x+b.x-s.x+dx/l*F-dz/l*S,k); o.z=lerp(o.z,z+b.z-s.z+dz/l*F+dx/l*S,k); o.y=lerp(o.y,y0+b.y-s.y+lerp(A[2],B[2],u)*h,k); }   // the last moment before it leaves: from where it is now it goes on as it always does
  if(s.state==='layup'&&!s.floater){ const ex=o.x-RIM.x, ez=o.z-RIM.z, e=Math.hypot(ex,ez)||1; if(e<.55){ o.x=RIM.x+ex/e*.55; o.z=RIM.z+ez/e*.55; } if(o.z<BOARD.z+.2) o.z=BOARD.z+.2; } return o;
}
const blkBusy=s=>s&&(s.state==='shoot'||s.state==='layup'||s.state==='dunk');
function blkMan(p,r=p.bkD?4:2.4){   // whom he goes up at: the man who is just going up with the ball
  const s=game.ball.holder; return s&&s.team!==p.team&&blkBusy(s)&&!s.released&&!s.pump&&Math.hypot(s.x-p.x,s.z-p.z)<r?s:null;
}
const blkVy=p=>p.bkD?p.bkD.vy:(2.72+p.a.block*.0092+(p.bkL||0))*(1-.12*tiredK(p,.55)), blkLeap=(p,s,q)=>s.state==='dunk'?.58:clamp(Math.sqrt(Math.max(0,19.62*(q.y-blkUpY(p.h,0)-Math.sqrt(Math.max(.05,blkArm(p,.88)**2-.20)))))-2.66-p.a.block*.0092,0,.38);   // how fast he leaves the floor: half a metre high, a born shot blocker two thirds; and what he adds when the ball is let go higher than that: he jumps with all he has
// The jump itself. A computer player waits until he can be high when the ball leaves the hands (the better he is at it, the better he times it), and flies to where that will be. The man you control goes up when you say so; he only leans over to the ball a little. true: not yet
function blkJump(p,j){
  p.bkD=null; p.bkL=0; const me=blkMe(p); let s=blkMan(p), q=s&&blkSpot(s); p.bk=p.bkp=p.bsw=null; p.bkS=0; if(!q){ s=blkMan(p,4); q=s&&blkSpot(s); if(!q||!blkDive(p,s,q,j)){ const b=game.ball; p.bkS=(b.x-p.x)*Math.cos(p.yaw)-(b.z-p.z)*Math.sin(p.yaw)>=0?1:-1; return false; } } p.bkL=blkLeap(p,s,q); const rise=.12+blkVy(p)/9.81;   // nobody goes up with the ball yet: the hand on the side of the ball is the one that is drawn (motion.js), and the one that hits a shot that comes while he is in the air
  if(!me&&p.contestOn===s&&!(p.bkW>game.time-.6&&p.bkW<game.time+.6)){ const w=q.t-rise*.93+gauss()*clamp(.115-p.a.block*.0008,.03,.09); if(w>.04){ p.contestT=w; p.bkW=game.time+w; return true; } } p.bkW=0;
  const O=blkTo(p,s,q), dx=p.x-q.x, dz=p.z-q.z, l=Math.hypot(dx,dz)||1, T=clamp(q.t,.24,.7), side=()=>{ const c=Math.cos(p.yaw), n=Math.sin(p.yaw), sx=-dx*c+dz*n, up=p.mo&&p.mo.ct&&p.mo.ct.s||0; p.bkS=up&&up*sx>-.18?up:Math.abs(sx)<.07?-1:sx>0?1:-1; };
  { const D=blkDive(p,s,q,j); if(D){ p.bkD=D; j.x=D.x-p.vx*.6; j.z=D.z-p.vz*.6; side(); if(D.s) p.bkS=D.s; return false; } } let vx=(O.x-p.x)/T, vz=(O.z-p.z)/T; const v=Math.hypot(vx,vz), mx=Math.max(me?2:2.5,(p.vx*vx+p.vz*vz)/(v||1)+.8); if(v>mx){ vx*=mx/v; vz*=mx/v; }   // who comes running flies on
  { const ex=vx-p.vx, ez=vz-p.vz, e=Math.hypot(ex,ez), c=me?2:2.6, f=e>c?c/e:1, k=!me?1:j.x*dx+j.z*dz>.35*l?0:smooth((2.6-Math.hypot(s.x-p.x,s.z-p.z))/.6); j.x=lerp(j.x,p.vx*.4+ex*f,k); j.z=lerp(j.z,p.vz*.4+ez*f,k); }   // (six tenths of his speed are added where this is used)
  side(); return false;   // the hand he has up already, or the one on the side of the ball
}
function blkTo(p,s,q,st=BLK.stand){   // where he wants to be when the ball leaves the other man's hands: an arm's length from it, on his side of it; beside him if he comes from behind
  const V=s.state==='layup'?s.lvF||s.lv:s.state==='dunk'?s.lv:null, vl=V?Math.hypot(V.x,V.z):0, dx=p.x-q.x, dz=p.z-q.z, l=Math.hypot(dx,dz)||1, o=_bkt; if(vl>.8){ const ux=V.x/vl, uz=V.z/vl; if(dx*ux+dz*uz<-.25&&l>.5){ const g=dz*ux-dx*uz>=0?1:-1; const e=.05+st-BLK.stand; o.x=q.x-uz*g*.54-ux*e; o.z=q.z+ux*g*.54-uz*e; return o; } }
  const k=Math.min(l,st)/l; o.x=q.x+dx*k; o.z=q.z+dz*k; return o;
}
function blkPast(p,s,q,st){   // he throws himself at the ball and past the man, not into him: where his feet are when his hand is on the ball (st: how far behind it), and on which side of him it is then (s: 1 left, -1 right)
  const V=s.state==='layup'?s.lvF||s.lv:null, vl=V?Math.hypot(V.x,V.z):0; if(vl>.8&&Math.hypot(p.x-q.x,p.z-q.z)>.5&&(p.x-q.x)*V.x+(p.z-q.z)*V.z<-.25*vl){ const o=blkTo(p,s,q,st); o.s=0; return o; } let cx=s.x+(s.vx||0)*q.t*.4, cz=s.z+(s.vz||0)*q.t*.4; if(vl>.8){ cx=q.x-V.x/vl*.12; cz=q.z-V.z/vl*.12; }
  const dx=cx-p.x, dz=cz-p.z, l=Math.hypot(dx,dz)||1, nx=-dz/l, nz=dx/l, w=vl>.8?.66:.60, o=_bkt; let best=9; for(const g of [1,-1]){ const X=dx+nx*g*w, Z=dz+nz*g*w, m=Math.hypot(X,Z)||1, ux=X/m, uz=Z/m, a=(q.x-p.x)*ux+(q.z-p.z)*uz, lat=(q.x-p.x)*uz-(q.z-p.z)*ux, k=Math.abs(lat)-clamp((p.vx*nx+p.vz*nz)*g*.05,-.12,.12); if(k<best){ best=k; o.x=p.x+ux*(a-st); o.z=p.z+uz*(a-st); o.s=lat>0?1:-1; } } return o;
}
function blkDive(p,s,q,j){   // too far away for a jump straight up. Can he throw himself there? His whole body leans forward, the arm is stretched out in front of him, and the speed of his run goes into the flight. Gives back how far he leans (phi) and where he flies (x, z: m/s)
  const t=clamp(q.t-.02,.22,.62), dx=p.x-q.x, dz=p.z-q.z, l=Math.hypot(dx,dz)||1, along=-(p.vx*dx+p.vz*dz)/l, A=blkTo(p,s,q), vn=Math.hypot(A.x-p.x,A.z-p.z)/t; if(l<1.05||vn<Math.max(blkMe(p)?2.2:2.7,along+1.0)) return null;
  const phi=clamp(.36+.20*(l-1.2),.36,.62), R=blkArm(p,.88)*.92, up=blkUpY(p.h,phi), fw=blkUpZ(p.h,phi), u=Math.max(.08,t-.12), vy=clamp((q.y-.55*R-up)/u+4.905*u,2.5,blkVy(p)), dy=q.y-up-Math.max(0,vy*u-4.905*u*u);   // no higher than he has to: long and flat, the arm as far out in front of him as it goes. From nearer he keeps his speed and has the elbow bent
  const O=blkPast(p,s,q,fw+clamp(l-3.3*t-fw,.24,Math.max(.24,Math.sqrt(Math.max(0,R*R-dy*dy-.17))))), sd=O.s, x=(O.x-p.x)/t, z=(O.z-p.z)/t, v=Math.hypot(x,z)||1, cap=Math.min(BLK.dive,Math.max(3.1,Math.max(0,along)+2.4)*(1-.15*tiredK(p,.5))); if(v>cap*1.08||v<2.2) return null;
  if(blkMe(p)&&!(along>1||j&&-(j.x*dx+j.z*dz)>.25*l)) return null;   // the man you control does it when he is on his way there, or when you push him there
  const k=Math.min(1,cap/v); return {phi,x:x*k,z:z*k,v:v*k,vy,t0:game.time,s:sd};
}
const _bkt={x:0,z:0,s:0}, blkPair=(a,c)=>a.team!==c.team&&(a.state==='jump'&&a.jumpKind==='block'&&blkBusy(c)||c.state==='jump'&&c.jumpKind==='block'&&blkBusy(a));   // a man who goes up at a shot goes up close to him
function blkWatch(p){   // a computer player near a man who drives to the ring: he goes to where the ball will come and goes up with him
  if(p.state!=='idle'||p.y>0||p.stumbleT>0||p.biteT>0||p.fall>0||p.screenedT>0||game.mode!=='game'||blkMe(p)) return; const s=blkMan(p,4); if(!s) return; const ds=Math.hypot(s.x-p.x,s.z-p.z), far=ds>2.4||s.state==='shoot'; if(s.state==='shoot'&&(ds<1.5||s.ftShot)) return; const q=blkSpot(s); if(!q||q.t<.05) return;
  if(far){ const k=game.time-s.t, F=p.bkF&&Math.abs(p.bkF.k-k)<.05?p.bkF:p.bkF={k,go:Math.random()<BLK.far[s.state==='shoot'?1:0]*(.55+.6*clamp((p.a.block-40)/50,0,1))*(1-.4*tiredK(p,.5))}; if(!F.go||q.t<.62&&!blkDive(p,s,q,null)) return; }   // from further off it takes a dive, and not everybody goes for it every time
  p.bkN=game.time; const l=Math.hypot(q.x-p.x,q.z-p.z), O=blkTo(p,s,q), dx=O.x-p.x, dz=O.z-p.z, d=Math.hypot(dx,dz)||1e-3; if(d<3){ p.desire.x=dx/d; p.desire.z=dz/d; p.desire.mag=Math.min(1,d/.45); p.desire.sprint=d>.7; }
  const k=game.time-s.t; if(p.contestT>=0||Math.abs(k-(p.bkK??-9))<.05) return; p.bkL=blkLeap(p,s,q); const rise=(.12+blkVy(p)/9.81)*.93, w=q.t-rise; if(w>.22) return;
  if(w<-.20){ p.bkK=k; return; } if(l>.8&&d/q.t>Math.max(2.6,(p.vx*dx+p.vz*dz)/d+1.1)&&!blkDive(p,s,q,null)) return; p.bkK=k; if(Math.random()>.74+(p.a.block-60)*.006-.25*tiredK(p,.5)) return;   // too late, too far, or he stays down with his hands up
  p.contestOn=s; p.contestT=Math.max(0,w+gauss()*clamp(.115-p.a.block*.0008,.03,.09)); p.bkW=game.time+p.contestT;
}
const blkRun=p=>.30+.75*clamp(p.ldT/.9,0,1);   // after a dive his legs have to catch up with him: he runs it out, slower with every step
function blkOver(p){   // outside the lines: there are photographers, the stand of the basket and a table
  const L=courtLen(), hw=game.flip?-p.x:p.x, z0=Math.abs(p.x)>3.7?-.70:-1.1, w=(v,e)=>Math.min(v,Math.sqrt(28*Math.max(0,e))), X1=hw>0?8.7:8.1; p.vz=p.vz>0?w(p.vz,(game.full?L-z0:L-.3)-p.z):-w(-p.vz,p.z-z0); p.vx=p.vx>0?w(p.vx,X1-p.x):-w(-p.vx,p.x+X1); p.x=clamp(p.x,-X1,X1); p.z=clamp(p.z,z0,game.full?L-z0:L-.3);
}
function blkFace(p,sp){   // he looks at the ball he goes up for, and has turned to it before he leaves the floor: in the air it is too late. In full run only on the last steps
  if(p.bkD&&p.state==='idle'&&p.ldT>.2&&p.ldV&&sp>1.1) return Math.atan2(p.ldV.x,p.ldV.z); if(p.team===game.off||p.fall>0||!(p.state==='jump'?p.jumpKind==='block':p.state==='idle'&&(p.contestT>=0&&p.contestOn||game.time-(p.bkN??-9)<.1))) return null; const s=blkMan(p,4), q=s&&blkSpot(s); if(!q) return null;
  if(p.state==='jump'){ const V=p.jvT>0||p.jw>0?p.jv:null, vx=V?V.x:p.vx, vz=V?V.z:p.vz, dx=q.x-p.x-vx*q.t, dz=q.z-p.z-vz*q.t; return Math.hypot(dx,dz)>.25?Math.atan2(dx,dz):null; } const a=Math.atan2(q.x-p.x,q.z-p.z); if(!(sp>3.7)) return a; const r=Math.atan2(p.vx,p.vz); return r+angDiff(r,a)*smooth((.60-q.t)/.25);
}
function blkFit(d,ox,oy,oz,t,y){   // how far the ball is from his raised shoulder in t seconds, when he is at height y: against what his arm can reach
  const h=d.h, c=Math.cos(d.yaw), sn=Math.sin(d.yaw), sg=d.bkS||1, V=(d.jw>0||d.jvT>0)&&d.jv, vx=V?lerp(d.vx,V.x,.75):d.vx, vz=V?lerp(d.vz,V.z,.75):d.vz, ax=d.x+vx*t, az=d.z+vz*t, o=_bkf, a=blkTilt(d), H=blkSh(h,sg,(ox-ax)*c-(oz-az)*sn,(ox-ax)*sn+(oz-az)*c,blkUpZ(h,a)), ex=ox-ax-H.l*c-H.f*sn, ez=oz-az+H.l*sn-H.f*c, el=Math.hypot(ex,ez), e=BLK.lie*BALL_R*Math.min(1,el/.15)/(el||1), dx=ex-ex*e, dz=ez-ez*e; o.dy=oy+BLK.sink*BALL_R-(y+blkUpY(h,a)); o.r=Math.hypot(Math.max(0,Math.hypot(dx,dz)-BLK.lean*h),o.dy); o.f=dx*sn+dz*c; o.ok=o.dy>-.02&&o.f>-.10*h; o.back=blkBack(d,ox,oz); return o;
}
const blkBack=(d,x,z)=>{ const ax=x-RIM.x, az=z-RIM.z, fx=x-d.x, fz=z-d.z; return -(fx*ax+fz*az)/((Math.hypot(ax,az)||1)*(Math.hypot(fx,fz)||1))>.25; };   // he comes from behind the ball: what he hits goes towards the ring
const _bkf={r:0,dy:0,f:0,ok:false,back:false}, blkSees=(d,s)=>d.state==='jump'&&d.jumpKind==='block'&&!(d.fall>0||d.down>0)&&Math.hypot(d.x-s.x,d.z-s.z)<2.2, blkKind=s=>s.state==='layup'&&s.lay?s.floater?'float':s.lay.k:'shoot';
const blkOdds=(d,s,mg)=>{ if(BLK.sure>=0) return BLK.sure; const K=(BLK.k[blkKind(s)]||.3)*(s.fade?.4:1); return clamp((blkMe(d)?BLK.me*(s.state==='shoot'?.38:.86*K/.33):s.state==='shoot'?K:K*BLK.ai)*(.45+.55*clamp(mg,0,1))*(1+(d.a.block-62)*.012)*(1-(s.state==='shoot'?0:(s.a.inside-76)*.008))*(1-.3*tiredK(d,.5)),.02,.85); };   // how often he gets it when his hand can be there: a little less than half for a good one, more when the ball is well inside his reach, and more for the man you jump with yourself
const blkFoul=(d,s)=>game.mode==='game'&&!game.shotFoul&&Math.random()<clamp(.03+.06*tiredK(d,.5)+(Math.hypot(d.x-s.x,d.z-s.z)<.7?.05:0)+(d.h<s.h-.05?.02:0),.02,.16)*(blkMe(d)?.7:1);   // he gets the arm, not the ball
const blkHigh=(d,t)=>{ const w=d.jw>0?d.jw:0, u=t-w, v=w>0?d.jvy:d.vy; return u>0?Math.max(0,(w>0?0:d.y)+v*u-4.905*u*u):d.y; };   // how high he will be in t seconds
function blkDrift(d,W){   // his arm is a hand's breadth too short: he has pushed himself off that much nearer to the ball. No faster than a slow walk, nobody sees it
  const q=W.far, dt=clamp(game.time-(W.dr??game.time),0,.02); W.dr=game.time; if(!q||!(q[2]>.01)||!(d.y>.04)||!(dt>0)) return; const n=Math.hypot(q[0],q[1]); if(n<.05) return; const c=Math.cos(d.yaw), s=Math.sin(d.yaw), v=Math.min(1.1,q[2]/Math.max(.05,W.at-game.time))*Math.min(1,n/.2)*dt/n; d.x+=(q[0]*c+q[1]*s)*v; d.z+=(-q[0]*s+q[1]*c)*v;
}
function blkPre(s){   // a fifth of a second before the ball leaves the hands it is settled who gets it: that is the time he needs to draw his arm back and to go through the ball with it. A hand that gets there too late, or does not get there, stays up in front of it or goes past it
  const k=game.time-s.t, q=blkSpot(s); if(s.ftShot||!q||q.t>SWT.pre) return; const t=Math.max(0,q.t), dunk=s.state==='dunk';
  for(const d of opponents(s)){ const o=d.bkp, W=d.bsw; if(o&&o.s===s&&Math.abs(o.k-k)<.05){ if(W&&W.s===s&&game.time<W.at+.02){ const e=.22, on=W.hit||W.foul; W.x+=(q.x-W.x)*e; W.y+=(q.y-(on?0:.16)-W.y)*e; W.z+=(q.z-W.z)*e; const T=game.time+t+(dunk?0:.008); if(Math.abs(T-W.at)<.10) o.at=W.at+=(T-W.at)*e; if(on) blkDrift(d,W); } continue; }   // while he strikes he keeps his eye on the ball
    if(!blkSees(d,s)) continue; const y=blkHigh(d,t); if(y<.10) continue; blkSwap(d,q,t);
    const F=blkFit(d,q.x,q.y,q.z,t,y), R=blkArm(d,.88), can=F.ok&&F.r<R; if(!can&&t>.07) continue; const mg=(R-F.r)/(.10*d.h), foul=can&&!dunk&&blkFoul(d,s), had=opponents(s).some(e=>e!==d&&e.bkp&&e.bkp.s===s&&e.bkp.hit&&Math.abs(e.bkp.k-k)<.05), o1=can?dunk?blkOddsD(d,s,mg):blkOdds(d,s,mg):0, hit=can&&!foul&&!had&&!game.shotFoul&&Math.random()<o1;
    d.bkp={s,k,at:game.time+t+(dunk?0:.008),foul,hit,o:o1}; if(hit||foul||F.ok&&F.r<R*1.08&&Math.random()<SWT.miss) blkPlan(d,s,q,F,mg,d.bkp.at,hit,foul); }
}
const blkEarly=d=>!d.bkD&&!!d.bkS&&d.state==='jump'&&d.jumpKind==='block'&&(d.jw>0?0:motAir(d)[0])<=SWT.swap;   // his hands are still on their way up: he can take the other arm
function blkLeft(d,q,t){ const V=(d.jw>0||d.jvT>0)&&d.jv?d.jv:{x:d.vx,z:d.vz}; return (q.x-d.x-V.x*t)*Math.cos(d.yaw)-(q.z-d.z-V.z*t)*Math.sin(d.yaw); }   // how far to his left the ball q will be in t seconds
function blkSwap(d,q,t){   // which arm: that was settled when he pushed off, but the other man has moved on since. While his hands are still on their way up he takes the one on the side of the ball after all: nobody reaches for it across his own face
  if(blkEarly(d)&&blkLeft(d,q,t)*d.bkS<-SWT.wrong){ d.bkS=-d.bkS; if(d.mo&&d.mo.upS) d.mo.upS=d.bkS; }
}
function blkGo(b){   // the ball has just left the hands: who gets to it, where and when
  const s=b.shooter; b.blk=null; for(const d of game.players) d.bk=null; if(!s||b.ftShot||b.slam||b.heave||b.state!=='shot') return;
  const P=_bkP, q=Object.assign(_bke,{x:b.x,y:b.y,z:b.z,vx:b.vx,vy:b.vy,vz:b.vz,wx:b.wx,wy:b.wy,wz:b.wz}), ev={}; let n=0; for(;n<42;n++){ const o=P[n]||(P[n]={x:0,y:0,z:0}); o.x=q.x; o.y=q.y; o.z=q.z; ballStep(q,1/120,ev); if(q.vy<-.25||ev.rim||ev.board||q.y>RIM.y-.12&&Math.hypot(q.x-RIM.x,q.z-RIM.z)<RIM.r+BALL_R*.6) break; }   // on its way down, on the glass or over the ring nobody may touch it any more
  let best=null;
  for(const d of opponents(s)){ if(!blkSees(d,s)) continue; const old=d.bkp&&d.bkp.s===s?d.bkp:null, pre=old&&Math.abs(old.at-game.time)<.13?old:null, late=old&&d.bsw&&old.at<game.time-.03, i0=pre&&pre.hit?clamp(Math.round((pre.at-game.time)*120),0,9):0;   // late: his arm has gone through already, the ball comes after it
    const h=d.h, c=Math.cos(d.yaw), sn=Math.sin(d.yaw), sg=d.bkS||1, R=blkArm(d,.88), K=d.mo&&d.mo.pq&&d.mo.pq[sg>0?0:1]; let y=d.y, vy=d.vy, w=d.jw||0, T=-1, r0=9, bt=0, mg=0; const W0=d.bsw||q;
    for(let i=0;i<=n&&i<P.length;i++){ const t=i/120, o=P[i], F=blkFit(d,o.x,o.y,o.z,t,y), r=F.r; if(r<r0){ r0=r; bt=i; }
      if((T<0||T<4)&&!late&&i>=i0&&y>.06&&r<R+(pre&&pre.hit&&i<i0+5?.04:0)&&F.ok){ const l=pre&&pre.hit?Math.max(0,Math.hypot(o.x-W0.x,o.y-W0.y,o.z-W0.z)-SWT.late)*.9:K?Math.hypot(o.x-(d.x+K.x*c+K.z*sn),o.y-(d.y+K.y),o.z-(d.z-K.x*sn+K.z*c))-BALL_R:.2; if(l<.05+t*9){ T=i; mg=(R-r)/(.10*h); if(pre&&pre.hit) break; } } if(w>0){ w-=1/120; if(w<=0) vy=d.jvy; } else { vy-=9.81/120; y=Math.max(0,y+vy/120); } }
    const o=P[T>=0?T:bt]; d.bk={t0:game.time,T:(T>=0?T:bt)/120,x:o.x,y:o.y,z:o.z,hit:false,near:T>=0,at:0,mg}; if(T<0&&!(pre&&pre.foul)) continue;
    if(!game.shotFoul&&(pre?pre.foul:blkFoul(d,s))){ registerFoul(d,'shoot'); if(typeof claFouled==='function') claFouled(s,d); game.shotFoul={d,o:s,pts:b.pts}; for(const o of opponents(s)) if(o.bk) o.bk.hit=false; if(!b.green&&Math.random()<.6){ const a=Math.random()*6.283; b.vx+=Math.cos(a)*.45; b.vz+=Math.sin(a)*.45; } best=null; break; }
    if(b.green||game.shotFoul) continue;
    if((pre?pre.hit:Math.random()<blkOdds(d,s,mg))&&(!best||d.bk.T<best.bk.T)){ if(best) best.bk.hit=false; best=d; d.bk.hit=true; } }
  for(const d of opponents(s)) if(d!==best&&d.bsw&&d.bsw.s===s) d.bsw.hit=false;
  if(best){ const d=best, B=d.bk, W=d.bsw; b.blk={d,T:B.T}; if(W&&W.s===s&&W.hit){ W.at=game.time+B.T; W.x=B.x; W.y=B.y; W.z=B.z; if(B.mg<-.05) W.eff='tip'; } else blkPlan(d,s,B,blkFit(d,B.x,B.y,B.z,B.T,blkHigh(d,B.T)),B.mg,game.time+B.T,true,false); }
}
function blkTick(b){   // called while a shot is in the air
  if(b.blkT!==b.releaseT){ b.blkT=b.releaseT; blkGo(b); } const K=b.blk; if(!K||b.touched||b.scored||game.time-b.releaseT<K.T-1e-6) return false; b.blk=null; const W=K.d.bsw; if(W&&W.s===b.shooter&&(W.far&&W.far[2]>.20||claTossed(K.d))){ W.hit=false; if(K.d.bk) K.d.bk.hit=false; return false; } blkHit(b,K.d,b.shooter); return true;   // his arm is a hand's length too short after all, or the other man has knocked him over in the air before he got there: his arms are everywhere, the ball goes on
}
// ---------- what he does with the ball ----------
// Nobody lays his hand on a shot, he hits it. How, depends on where he is when the ball leaves the other man's hands. Right there and well above it he takes it out of the air with both hands (grab) or drives it into the floor (spike). At arm's length
// the whole arm goes through it, and it flies off, half the length of the floor or into the seats (swat). From further off he throws himself at it and runs on for some steps when he is down again (p.bkD). And when he only just gets there it is a finger on the ball, and it drops somewhere near (tip).
// p.bsw, the stroke: at: when hand and ball meet; x, y, z: where; D: which way the ball goes from there; v: how fast (m/s); th: how far the arm is drawn back before (rad); Ts: how long it takes from there to the ball (s)
const SWT={pre:.21,Ts:.105,miss:.30,wild:.20,glass:.65,late:.05,down:{lay:.26,rim:.44,shot:.07,me:.35},on:true,   // wild: how often a swat goes for the seats, glass: how often a man who comes from behind smashes it against the board, late: when the ball leaves the hands somewhere else than he thought, by more than this (m), his hand gets there a moment later, down: how often a man whose ball is smashed away goes down when he lands, at a lay-up, a dunk and a jump shot, and me: how much of that when it is the one the user plays, see: of two ways that are as good he takes the one that goes across the picture: a ball that flies straight away from the camera hangs in the air however hard it was hit, arm: and one for which he can draw his arm back rather than one for which he cannot (how much that counts against where the ball lands, when less than seven tenths of the swing are left), over: how much further over to his other side than the ball is an arm can be drawn back without his head in its way, swap: for so long after he has left the floor (s) he still changes the arm, wrong: when the ball will be further than this (m) on the other side of him, other: and when the ball is over him the arm that can be drawn back this much further (rad) for the way the ball is to go, spin: the hand cuts down behind the ball (rad/s for every m/s): it bites when it hits the floor and jumps up instead of running off over the line; one for the seats is hit flat
  odds:{tip:[6,1.0,.16],swat:[.35,1.7,1.7],spike:[0,.9,1.5],grab:[0,.25,.9]},   // how often each: when he only just gets there, when he is at arm's length, when he is right there
  see:1.5, arm:2, over:.08, swap:.14, wrong:.08, other:.25, v:{swat:[9.4,12.6],wild:[12.6,15.8],spike:[10.4,13.4]}, spin:{swat:4,wild:-1.1,spike:5}, th:{tip:.40,swat:1.15,spike:1.22,grab:.55}, push:{tip:0,swat:.65,spike:1.05,grab:.85}, pow:{tip:.22,swat:.72,spike:1,grab:.92} };
const blkOddsD=(d,s,mg)=>clamp(BLK.sure>=0?BLK.sure:(blkMe(d)?.32:.10)*(.4+.6*clamp(mg,0,1))*(1+(d.a.block-62)*.012)*(1-(s.a.dunk-80)*.012),0,BLK.sure>=0?1:.5);   // a dunk: rare
function blkPlan(d,s,q,F,mg,at,hit,foul){   // which of them it will be, which way the ball goes, and how he has to draw his arm back for it
  const h=d.h, R=blkArm(d,.88), hor=Math.sqrt(Math.max(0,F.r*F.r-F.dy*F.dy)), hi=Math.sqrt(Math.max(0,R*R-hor*hor))-F.dy, soon=at-game.time, near=smooth((mg-.10)/.25), top=smooth((mg-.40)/.35), dunk=s.state==='dunk', O=SWT.odds, D=d.bkD;   // hi: how much higher than the ball his hand could be (m)
  const mix=k=>lerp(lerp(O[k][0],O[k][1],near),O[k][2],top), W=[['tip',dunk?.05:mix('tip')*(D?1.4:1)],['swat',mix('swat')],['spike',D||F.back||dunk?0:mix('spike')*smooth((hi-.05)/.14)],['grab',D||F.back||dunk||soon<.10?0:mix('grab')*smooth((hi-.04)/.12)*(blkKind(s)==='float'?1.6:s.state==='shoot'?.45:1)*(d.a.block>70?1.25:.8)]]; let r=Math.random()*W.reduce((a,w)=>a+Math.max(0,w[1]),0), kind='swat'; for(const w of W) if((r-=Math.max(0,w[1]))<=0){ kind=w[0]; break; } if(BLK.force) kind=BLK.force;
  let A=blkAim(d,s,q,kind); if(kind==='spike'&&A.near<.32){ kind='swat'; A=blkAim(d,s,q,kind); }   // the other man is in the way everywhere down there: over him, then
  if((kind==='swat'||kind==='spike')&&!A.gl&&blkBoth(d,q,soon)){ blkWind(d,q,soon); blkWind(d,q,soon,_bkV,-d.bkS); if(blkDraw(A.x,A.y,A.z,1,_bkV)>blkDraw(A.x,A.y,A.z,1)+SWT.other){ d.bkS=-d.bkS; if(d.mo&&d.mo.upS) d.mo.upS=d.bkS; } }   // he hits it with the arm that can swing that way: the left one strikes to the right, the right one to the left
  const w=d.bsw={s,kind,t0:game.time,at,hit,foul,x:q.x,y:q.y,z:q.z,D:{x:A.x,y:A.y,z:A.z},v:A.v,k:A.gl?0:A.k,near:A.near,th:SWT.th[kind],Ts:Math.min(SWT.Ts,Math.max(.02,soon*.62)),big:SWT.pow[kind],gl:!!A.gl};
  if(soon<.17) w.th*=clamp((soon-.02)/.15,.2,1);   // no time left to draw it back
  if(!hit&&!foul){ w.y-=.16; w.x-=A.x*.05; w.z-=A.z*.05; }   // he goes under it, the ball is gone
  if(kind!=='grab'){ blkWind(d,w,soon); w.th=blkDraw(A.x,A.y,A.z,w.th); }
  return w;
}
const _swv=Array.from({length:12},()=>new THREE.Vector3());
const _bkW={c:1,n:0,sg:1,C:new THREE.Vector3(),D:new THREE.Vector3(),T:new THREE.Vector3()}, _bkV={c:1,n:0,sg:1,C:new THREE.Vector3(),D:new THREE.Vector3(),T:new THREE.Vector3()};
function blkWind(d,q,soon,W=_bkW,sg=d.bkS||1){   // before blkDraw: the ball q as his arm (sg: the left one 1, the right one -1) has it in front of it when he hits it, in soon seconds (W.C, seen from the shoulder of that arm)
  const h=d.h, c=W.c=Math.cos(d.yaw), n=W.n=Math.sin(d.yaw), a=blkTilt(d), S=blkSh(h,sg,(q.x-d.x)*c-(q.z-d.z)*n,(q.x-d.x)*n+(q.z-d.z)*c,blkUpZ(h,a)), t=Math.max(0,soon), V=(d.jw>0||d.jvT>0)&&d.jv?d.jv:{x:d.vx,z:d.vz}, X=q.x-d.x-V.x*t, Z=q.z-d.z-V.z*t; W.sg=sg; W.C.set(X*c-Z*n-S.l,q.y-blkHigh(d,t)-blkUpY(h,a),X*n+Z*c-S.f).normalize();
}
function blkDraw(x,y,z,th,W=_bkW){   // how far he can draw his arm back (at most th) when the ball is to fly along (x,y,z): not further back than a shoulder goes, not down, and not across his own head: no further over to his other side than the ball itself is
  const C=W.C, T=blkTan(C,W.D.set(x*W.c-z*W.n,y,x*W.n+z*W.c),W.T), sg=W.sg, lim=Math.min(-.24,C.x*sg-SWT.over);
  for(let i=0;i<12&&th>.3;i++){ const a=Math.cos(th), b=Math.sin(th); if(C.z*a-T.z*b>-.62&&(C.x*a-T.x*b)*sg>lim&&C.y*a-T.y*b>.05) break; th-=.08; } return th;
}
const blkBoth=(d,q,t)=>t>=.17&&blkEarly(d)&&blkLeft(d,q,t)*d.bkS<SWT.wrong;   // the ball will be right over him and his hands are still on their way up: either arm can hit it
function blkTan(c,D,o){ o.copy(D).addScaledVector(c,-D.dot(c)); if(o.length()<.30) o.addScaledVector(_swv[11].set(0,-.35,.94).addScaledVector(c,-(-.35*c.y+.94*c.z)),.8); return o.normalize(); }   // which way a hand at the end of the arm c moves when the ball is to go along D
function blkGlass(d,q,pw){   // he comes from behind and the ball is on its way up to the glass: he smashes it against the board, beside the ring, and it jumps back out over everybody. null: the ring is in the way
  const dz=q.z-BOARD.z-BALL_R; if(dz<.12||dz>1.9||Math.abs(q.x-RIM.x)>1.05||q.y<2.45) return null; const o=_bkA, B=_bke; let bs=-1e9, V=null; for(let i=0;i<9;i++){ const g=q.x-RIM.x>0?1:-1, X=RIM.x+g*rand(.40,.78), Y=rand(Math.max(3.06,q.y-.05),Math.max(3.3,q.y+.45)), v=rand(9.6,12.2)*pw, x=X-q.x, y=Y-q.y, l=Math.hypot(x,y,dz)||1, t=l/v; if(Math.abs(x)>dz*1.6) continue;
    const vx=x/t, vy=y/t+4.905*t, vz=-dz/t, E={}; Object.assign(B,{x:q.x,y:q.y,z:q.z,vx,vy,vz,wx:0,wy:0,wz:0}); let n=0; for(;n<60&&!E.rim;n++) ballStep(B,1/120,E); if(E.rim||!E.board) continue; const k=Math.random()+.5*(B.vz>0?1:0); if(k>bs){ bs=k; const u=Math.hypot(vx,vy,vz); V={x:vx/u,y:vy/u,z:vz/u,v:u}; } }
  if(!V) return null; o.x=V.x; o.y=V.y; o.z=V.z; o.v=V.v; o.gl=true; return o;
}
function blkAim(d,s,q,kind,sweep){   // a good shot blocker knows where his own men are. Away from the ring, past the man he blocks, across his own body: that is where an arm has its force. Now and then it goes into the seats
  const h=d.h, sg=d.bkS||1, c=Math.cos(d.yaw), n=Math.sin(d.yaw), S=blkSh(h,sg,(q.x-d.x)*c-(q.z-d.z)*n,(q.x-d.x)*n+(q.z-d.z)*c,blkUpZ(h,blkTilt(d))), t0=Math.max(0,q.t??q.T??0), V=(d.jw>0||d.jvT>0)&&d.jv?d.jv:{x:d.vx,z:d.vz}, sx=d.x+V.x*t0+S.l*c+S.f*n, sz=d.z+V.z*t0-S.l*n+S.f*c, ax=q.x-RIM.x, az=q.z-RIM.z, al=Math.hypot(ax,az)||1; let fx=q.x-sx, fz=q.z-sz; const fl=Math.hypot(fx,fz)||1; fx/=fl; fz/=fl; if(fl<.14||d.bkD){ fx=n; fz=c; if(d.bkD){ const l=Math.hypot(V.x,V.z)||1; fx=V.x/l; fz=V.z/l; } }
  const to=-(fx*ax+fz*az)/al; _bkA.gl=false; if(to>.25){ if(!sweep&&kind==='swat'&&s.state==='layup'&&Math.random()<SWT.glass){ const o=blkGlass(d,q,(.84+.18*clamp((d.a.block-40)/50,0,1))); if(o) return o; } const px=-az/al, pz=ax/al, g=fx*px+fz*pz>=0?1:-1; fx=px*g*.92+ax/al*.4; fz=pz*g*.92+az/al*.4; const l=Math.hypot(fx,fz)||1; fx/=l; fz/=l; }   // he comes from behind: he sweeps it past the ring, not into it
  let gx=-fz, gz=fx; if(gx*-sg*c+gz*sg*n<0){ gx=-gx; gz=-gz; }   // g: to the side of his other hand
  const wild=kind==='swat'&&Math.random()<SWT.wild, K=wild?SWT.v.wild:SWT.v[kind], pw=(.80+.22*clamp((d.a.block-40)/50,0,1))*(d.bkD?.95:1), sv=s.state==='layup'?s.lv:{x:s.vx,z:s.vz}, px=q.sx??s.x+sv.x*t0, pz=q.sz??s.z+sv.z*t0, sh=(q.sy??s.y??0)+s.h, dh=blkHigh(d,t0)+h, cf=camS.F, fv=game.flip?-1:1, o=_bkA; o.k=wild?SWT.spin.wild:SWT.spin[kind]||0; let bs=-1e9;
  if(kind==='tip'||kind==='grab'){ const m=d.a.block>74?4:3; for(let i=0;i<m;i++){ const a=gauss()*.42, ca=Math.cos(a), sa=Math.sin(a), v=rand(2.8,5.6), vx=(fx*ca+fz*sa)*v, vz=(-fx*sa+fz*ca)*v, vy=kind==='grab'?-1.2:rand(-1.4,1.9), k=blkLand(q,vx,vy,vz,d,s,0)+Math.random(); if(k>bs){ bs=k; const l=Math.hypot(vx,vy,vz)||1; o.x=vx/l; o.y=vy/l; o.z=vz/l; o.v=l; } } return o; }
  const flat=!wild, sp=SWT.push[kind]||0, th=SWT.th[kind], two=!sweep&&blkBoth(d,q,t0); o.near=9; blkWind(d,q,t0); if(two) blkWind(d,q,t0,_bkV,-sg); for(let i=0;i<(flat?28:16);i++){ const a=wild?rand(-.40,1.20):rand(-1.35,1.55), e=kind==='spike'?-rand(.60,1.02):wild?rand(-.02,.40):rand(-.60,.20), v=rand(K[0],K[1])*pw, ce=Math.cos(e), hx=fx*Math.cos(a)+gx*Math.sin(a), hz=fz*Math.cos(a)+gz*Math.sin(a), vx=hx*ce*v, vy=Math.sin(e)*v, vz=hz*ce*v; let k=blkLand(q,vx,vy,vz,d,s,wild?1:0,o.k)+Math.random()*.7;
    const al=(hx*cf.x+hz*cf.z)*ce*fv; k-=SWT.see*al*al*(al>0?1:.5)+(flat?.55*clamp(-.3-a,0,1):0); { let f=blkDraw(hx*ce,Math.sin(e),hz*ce,th); if(two) f=Math.max(f,blkDraw(hx*ce,Math.sin(e),hz*ce,th,_bkV)-.1); k-=SWT.arm*clamp((.7-f/th)/.4,0,1); }
    let near=9, own=9, rim=false; for(let t=.01;t<.60;t+=.02){ const x=q.x+vx*t, y=q.y+vy*t-4.905*t*t, z=q.z+vz*t; if(y<.2) break; if(y<sh+.08) near=Math.min(near,Math.hypot(x-px-(sv.x*.6+hx*sp)*t,z-pz-(sv.z*.6+hz*sp)*t)); if(y<dh+.06) own=Math.min(own,Math.hypot(x-d.x-V.x*(t0+t),z-d.z-V.z*(t0+t))); if(y>2.6&&y<4.1&&z<RIM.z+.55&&Math.abs(x-RIM.x)<1.1) rim=true; }
    k-=6*clamp((.40-near)/.14,0,1)+6*clamp((.40-own)/.14,0,1)+(rim?3:0); if(k>bs){ bs=k; o.x=hx*ce; o.y=Math.sin(e); o.z=hz*ce; o.v=v; o.near=Math.min(near,own); } } return o;   // near: it must not land on the shoulders of one of the two: there its force would be gone
}
const _bkA={x:0,y:0,z:1,v:4,k:0,near:9};
function blkLand(q,vx,vy,vz,d,s,wild,spin=0){   // how good it is for him: who has it first, his own men or the others, and by how much, or is it over the line before anybody gets there?
  let x=q.x, y=q.y, z=q.z, own=9, foe=9, out=0, f=.7-.036*spin; const L=courtLen(), h=.06; for(let i=1;i<=38;i++){ const t=i*h, k=1-DRAG_K*Math.hypot(vx,vy,vz)*h, m=Math.min(own,foe); if(own+foe<17||t>m+.36) break; vx*=k; vz*=k; vy=vy*k-G*h; x+=vx*h; y+=vy*h; z+=vz*h; if(y<BALL_R&&vy<0){ y=BALL_R; vy*=-FLOOR_E; vx*=f; vz*=f; f=(f+.7)/2; } if(Math.abs(x)>COURT.x1||z<0||z>L){ out=t; break; } if(t<.48||y>2.2) continue;
    for(const o of game.players){ if(o.team>1||o.fall>0) continue; const F=o.team===d.team; if((F?own:foe)<9) continue; if(blkGoT(o,x,z)+(o===d?.62:o===s?1.1:F?.26:.42)<=t){ if(F) own=t; else foe=t; } } }
  return (own>8&&foe>8?out?-2.3+.6*Math.min(out,2):0:.35+.95*clamp((foe-own)/.36,-1,1))*(wild?-.7:1);
}
const blkBuzz=(d,s,k)=>{ if(game.auto||!SND.on||OPR.calm||typeof navigator==='undefined'||!navigator.vibrate||!(isUser(d)||isUser(s))) return; try{ navigator.vibrate(isUser(d)?Math.round(25+45*k):[Math.round(15+30*k),40,20]); }catch(_){} };   // your own hand on it, or your own shot: the phone shakes, where it can and only with the sound on
function blkFell(d,s,kind,rim){   // what it does to the man it happens to: his legs find the floor late (clash.js looks at that when he lands), now and then he sits on it
  const F=SWT.down, sh=s.state==='shoot', me=isUser(s), m=clamp(Math.sqrt(massOf(d)/massOf(s)),.75,1.3), q=(rim?F.rim:sh?F.shot:F.lay)*(kind==='spike'?1.25:kind==='grab'?.75:1)*m*(me?F.me:1); s.clL=Math.max(s.clL||0,Math.random()<q?2:Math.min(me?.20:.42,(rim?.42:sh?.14:.32)*m));
}
function blkHit(b,d,s,rim){   // the hand is on it
  const h=d.h, B=d.bk; let W=d.bsw; if(!W||W.s!==s||!(Math.abs(W.at-game.time)<.06)) W=blkPlan(d,s,{x:b.x,y:b.y,z:b.z,t:0},blkFit(d,b.x,b.y,b.z,0,d.y),.5,game.time,true,false); W.at=game.time; W.hit=true; W.x=b.x; W.y=b.y; W.z=b.z; if(W.gl){ const q={x:b.x,y:b.y,z:b.z,t:0}, o=W.eff?null:blkGlass(d,q,1); W.gl=!!o; const A=o||blkAim(d,s,q,'swat',true); W.D.x=A.x; W.D.y=A.y; W.D.z=A.z; W.v=A.v; W.k=o?0:A.k; }   // where the ball really is now: is the ring in the way after all?
  const kind=rim&&W.kind==='tip'?'swat':W.eff||W.kind, far=!!d.bkD, D=W.D, l=Math.hypot(D.x,D.z)||1, pow=Math.min(1,SWT.pow[kind]*(far&&kind!=='tip'?1.12:1)+(rim?.25:0)), fromShot=b.fromShot; W.big=pow;
  if(kind==='tip') W.v=Math.min(W.v,rand(3,5.8)); b.vx=D.x*W.v; b.vy=D.y*W.v; b.vz=D.z*W.v; b.wx=b.wy=b.wz=0; if(kind!=='tip'){ const k=-W.v*(W.k||0); b.wx=D.z*k; b.wz=-D.x*k; } b.state='loose'; b.tipT=game.time; b.swT=kind==='tip'?-9:game.time; b.swOut=0; b.lastTeam=d.team; b.slam=false; d.stats.blk++; if(B){ B.at=game.time; B.dx=D.x/l; B.dz=D.z/l; B.x=b.x; B.y=b.y; B.z=b.z; B.kind=kind; }
  const T=kind==='tip'?'盖帽!':rim?'封盖扣篮!!':W.gl?'钉板大帽!!':far?'飞身封盖!!':kind==='grab'?'抓帽!!':kind==='spike'?'大帽!!':'扇飞!!'; floatText(T,d.x,d.y+h*1.33+.42,d.z,'#ff5a5a',kind==='tip'?20:rim?27:25); sBlock({x:b.x,y:b.y,z:b.z},pow); if(typeof flowHit==='function') flowHit(kind==='tip'?.18:kind==='grab'?.7:Math.min(1,pow*1.22),b.x,b.z,D.x,D.z);
  if(kind!=='tip'||rim){ if(typeof camBump==='function') camBump(pow*1.15,b.x,b.z,D.x,D.z,(rim?.10:.08)*pow); blkBuzz(d,s,pow); }   // the camera goes in on it for a moment
  if(SWT.push[kind]||rim) blkShove(d,s,D,(SWT.push[kind]+(rim?.7:0))*clamp(Math.sqrt(massOf(d)/massOf(s)),.8,1.25));
  if(kind!=='tip'||rim) blkFell(d,s,kind,rim);
  for(const o of opponents(s)) if(o!==d){ o.handUpT=Math.min(o.handUpT||0,.10); if(o.contestOn===s&&o.contestT>.08) o.contestT=-1; }   // the others see it too: nobody goes up any more for a shot that is not there
  rpNote('block',d,rim?4.4:kind==='tip'?2.6:far?3.8:3.3,rim?{with:s,text:'封盖扣篮'}:{with:s}); const c=rim?1.5:kind==='tip'?.8:1.25; game.cheer=Math.max(game.cheer,d.team===0?1.6*c:.6*c); game.cheerT=d.team; if(kind!=='tip') d.bkP2={t:game.time,kind}; b.swB=kind==='tip'?-9:game.time; b.swD=d;
  if(kind==='grab'){ b.fromShot=false; b.vx=d.vx; b.vy=0; b.vz=d.vz; const on=game.jbLive; gain(d,'block'); if(fromShot&&!on&&game.mode==='game') d.stats.reb++; }   // he has it
}
function blkShove(d,s,D,v){   // the blow goes through his arm into his body: he is thrown back, and in the air nothing holds him
  let x=.55*D.x+.45*(s.x-d.x), z=.55*D.z+.45*(s.z-d.z); const l=Math.hypot(x,z)||1; x/=l; z/=l; const J=s.tj||(s.tj={x:0,z:0,w:0}); J.x+=x*v*1.4; J.z+=z*v*1.4; J.w+=((D.x*z-D.z*x)>0?1:-1)*v*1.1;
  if(s.y>.02&&(s.state==='layup'||s.state==='dunk')&&s.lv){ s.lvA={t:s.t,x:s.vx,z:s.vz}; s.lv={x:s.lv.x*.6+x*v,z:s.lv.z*.6+z*v}; } else if(s.kb===null||!s.kb) s.kb={x:x*v/.10,z:z*v/.10,t:.10}; s.bkH={t:game.time,x:D.x,y:D.y,z:D.z,v};
}
function blkDunk(s){   // a hand on the ball at the ring, before it goes down: rare, and only for a man who is up there with him
  for(const d of opponents(s)){ if(d.state!=='jump'||d.jumpKind!=='block'||!(d.y>.12)||claTossed(d)) continue; const dx=s.x-RIM.x, dz=s.z-RIM.z, l=Math.hypot(dx,dz)||1, x=RIM.x+dx/l*.16, y=RIM.y+.27, z=RIM.z+dz/l*.16, F=blkFit(d,x,y,z,0,d.y), r=F.r-BALL_R*.6, R=blkArm(d,.88), pre=d.bkp&&d.bkp.s===s&&Math.abs(d.bkp.at-game.time)<.13?d.bkp:null; d.bk={t0:game.time,T:0,x,y,z,hit:false,near:r<R,at:0}; if(r>=R+(pre&&pre.hit?.08:0)) continue;
    if(pre?pre.hit:Math.random()<blkOddsD(d,s,(R-r)/(.10*d.h))){ d.bk.hit=true; return d; } }
  return null;
}
// ---------- what comes after it ----------
const blkHot=b=>{ const t=game.time-(b.swT??-9); return t<2.2?smooth((t-.24)/.22)*clamp(1.2-Math.hypot(b.vx,b.vy,b.vz)/9,.08,1):1; };   // for a moment nobody can react, and a ball that comes at him like that is hard to hold
// The ball is free and everybody wants it. Nobody runs to where it is now, that is how one runs behind it for ever: he sees where it goes, off the floor too, and runs flat out to the first place on its way where he can be in time.
// The next one of his side goes a little further down its way, in case it gets through; the others keep their places. If nobody can be there in time the nearest ones run after it all the same, until it is over the line.
// see: how long it takes him to see it (s, how much that differs, and how much longer for those whose shot it was: they were waiting for it to go in), run: for how long they are after it, arm: from how far away he gets his hands on it (m), a: how hard he pushes off (m/s2), two: how much later the second one may be there (s), far: from how far away one runs after a ball that is lost
const CHS={on:true, see:[.13,.13,.15], run:3.4, arm:.55, a:7.6, two:.9, far:10, h:.05, N:56, n:0, t:-9, sw:-9, x:new Float32Array(56), y:new Float32Array(56), z:new Float32Array(56), who:[[],[]]};
function blkGoT(p,x,z){   // in how many seconds he has his hands there
  const run=(5.3+p.a.speed*.016)*(1-.2*tiredK(p,.7)), dx=x-p.x, dz=z-p.z, D=Math.hypot(dx,dz), d=D-CHS.arm; if(d<=0) return 0; const u=(p.vx*dx+p.vz*dz)/D, a=CHS.a, t=(run-u)/a, s=(run+u)/2*t; return .06+(d>s?t+(d-s)/run:(Math.sqrt(Math.max(0,u*u+2*a*d))-u)/a);
}
function blkRace(){   // ten times a second: the way of the ball until it leaves the floor, and who of each side is where on it first
  const C=CHS, b=game.ball, now=game.time; if(C.sw===b.swT&&now-C.t<.1&&now>=C.t) return C; C.sw=b.swT; C.t=now; const q={x:b.x,y:b.y,z:b.z,vx:b.vx,vy:b.vy,vz:b.vz,wx:b.wx,wy:b.wy,wz:b.wz}, L=courtLen(); C.n=0;
  for(let i=0;i<C.N;i++){ for(let k=0;k<3;k++) ballStep(q,C.h/3); if(Math.abs(q.x)>COURT.x1||q.z<0||q.z>L) break; C.x[i]=q.x; C.y[i]=q.y; C.z[i]=q.z; C.n=i+1; }
  for(const T of C.who) T.length=0; for(const p of game.players){ if(p.team>1||isUser(p)||p.fall>0) continue; const late=p.y>.02?(p.vy+Math.sqrt(Math.max(0,p.vy*p.vy+19.62*p.y)))/9.81+.16:p.stumbleT>0?p.stumbleT:0; let i=0; while(i<C.n&&(C.y[i]>p.h*1.06||late+blkGoT(p,C.x[i],C.z[i])>(i+1)*C.h)) i++;
    const R=p.race||(p.race={i:0,T:0,t:-9}), e=Math.max(0,C.n-1); R.i=i<C.n?i:-1; R.T=i<C.n?(i+1)*C.h:6+Math.hypot(C.x[e]-p.x,C.z[e]-p.z); C.who[p.team].push(p); }
  for(const T of C.who) T.sort((p,q)=>p.race.T-q.race.T); return C;
}
function blkChase(p){   // true: he is after it (p.desire is set)
  const b=game.ball, C=CHS, u=game.time-(b.swT??-9); if(!C.on||b.state!=='loose'||!(u>=0&&u<C.run)||game.mode!=='game'||u<C.see[0]+C.see[1]*((p.num*7+p.idx*3)%10)/10+(b.swD&&b.swD.team!==p.team?C.see[2]:0)) return false; const W=blkRace(), T=W.who[p.team], k=T.indexOf(p); if(k<0||k>1||!W.n) return false;
  let i=p.race.i; if(k&&(p.race.T>T[0].race.T+C.two||i<0)) return false; if(i<0){ i=W.n-1; if(p.race.T>6+C.far) return false; } else if(k) i=Math.min(W.n-1,Math.max(i,T[0].race.i+6));
  const dx=W.x[i]-p.x, dz=W.z[i]-p.z, d=Math.hypot(dx,dz), left=Math.max(.05,(i+1)*C.h-(game.time-W.t)), run=5.3+p.a.speed*.016, jog=3.2+p.a.speed*.012, v=Math.max(0,d-.2)/left*1.25, D=p.desire; if(d<.2){ D.mag=0; D.sprint=false; return true; }
  D.x=dx/d; D.z=dz/d; D.sprint=v>jog*.9&&p.sta>8; D.mag=Math.min(1,v/(D.sprint?run:jog)); if(D.sprint) p.race.t=game.time; return true;
}
// A ball that has been hit so hard flies until something stops it: the boards round the floor, the table, the benches, the people in the rows. With the first touch it is out. x, z here: the hall (the players' own numbers are turned round when they change ends)
const BKF={x:9.5,l:13,z:16.66,y:.9,tx:8.68,tl:3.45,ty:.72,bx:9.25};
function blkFly(b,ev){
  if(ev.board&&(ev.boardV||0)>4&&game.time-(b.swT??-9)<.5){ game.rimShake=Math.max(game.rimShake,.8); sHoard(Math.min(1,ev.boardV/9),{x:b.x,y:b.y,z:b.z}); if(typeof flowHit==='function') flowHit(.45); }   // against the glass: the whole basket shakes
  if(ev.floor&&ev.floorV>6&&game.time-(b.swT??-9)<1.2) sThud(clamp((ev.floorV-5)/6,.2,1),{x:b.x,y:0,z:b.z});   // driven into the floor: one feels that in the seats
  const f=game.flip?-1:1; let x=b.x*f, z=(game.flip?28-b.z:b.z)-14; const ax=Math.abs(x), az=Math.abs(z), R=BALL_R; if(ax<8.3&&az<16.3||game.mode==='menu') return; let vx=b.vx*f, vz=b.vz*f, y=b.y, vy=b.vy, hit=0, soft=0; const v=Math.hypot(vx,vy,vz);
  if(x+R>BKF.x&&x<BKF.x+.4&&az<BKF.l&&y<BKF.y+R*.7){ if(y>BKF.y&&vy<0&&x>BKF.x){ vy*=-.5; y=BKF.y+R*.7; hit=-vy; } else if(vx>0){ x=BKF.x-R; vx*=-.52; vz*=.8; hit=v; } }   // the boards in front of the near seats
  else if(x-R<-BKF.tx&&x>-9.5&&az<BKF.tl&&y<BKF.ty+R){ if(y>BKF.ty&&vy<0){ vy*=-.55; y=BKF.ty+R; hit=v; } else if(vx<0&&x>-BKF.tx-.1){ x=-BKF.tx+R; vx*=-.45; hit=v; } }   // the table
  else if(x-R<-BKF.bx&&x>-10.2&&az>3.6&&az<10&&y<1.2&&vx<0){ x=-BKF.bx+R; vx*=-.18; vz*=.4; vy*=.4; soft=v; }   // those who sit on the bench
  else if(az+R>BKF.z&&az<BKF.z+.5&&ax>.85&&ax<9&&y<BKF.y+R*.7){ if(y>BKF.y&&vy<0&&az>BKF.z){ vy*=-.5; y=BKF.y+R*.7; hit=-vy; } else if(vz*z>0){ z=Math.sign(z)*(BKF.z-R); vz*=-.52; vx*=.8; hit=v; } }   // behind the end lines
  else { const qx=ax-(BOWL.X-BOWL.R), qz=az-(BOWL.Z-BOWL.R), ex=Math.max(0,qx), ez=Math.max(0,qz), el=Math.hypot(ex,ez), o=el+Math.min(0,Math.max(qx,qz))-BOWL.R; if(o>-.25&&o<BOWL.rows*BOWL.d){ const top=BOWL.h*(o/BOWL.d+1)+.62;   // the rows
      if(y<top){ const nx=el>.01?ex/el*Math.sign(x):0, nz=el>.01?ez/el*Math.sign(z):0, out=vx*nx+vz*nz; if(out>0||vy<0){ const n=-out*.5+vy*.87, k=n<0?-1.25*n:0; vx+=-nx*.5*k; vz+=-nz*.5*k; vy+=.87*k; vx*=.55; vz*=.55; vy*=.75; vx+=rand(-.4,.4); vz+=rand(-.4,.4); y=Math.max(y,top-.25); soft=v; } } } }
  if(!hit&&!soft) return; b.swOut=1; b.x=x*f; b.z=game.flip?28-(z+14):z+14; b.vx=vx*f; b.vz=vz*f; b.y=y; b.vy=vy; if(v>1.5&&game.time-(b.swS??-9)>.12){ b.swS=game.time; const P={x:b.x,y:b.y,z:b.z}; if(hit) sHoard(Math.min(1,v/10),P); else sThud(Math.min(.8,v/13),P); }
}
function blkHero(){   // the ball is in the seats and the whistle has gone: he lets the hall know whose ring this is
  const b=game.ball, E=RX.ev, d=b.swD; if(!E||E.kind!=='out'||!d||!d.re||d.fall>0||!(game.time-(b.swB??-9)<2.4)) return; const r=Math.random(), M=game.teams[d.team].filter(q=>q!==d&&q.re&&!(q.fall>0)).sort((a,c)=>Math.hypot(a.x-d.x,a.z-d.z)-Math.hypot(c.x-d.x,c.z-d.z));
  const g=r<.44?'':r<.68?'flex':r<.86?'wide':'chest', q=E.spots&&E.spots.get(d), l=q?Math.hypot(q.x-d.x,q.z-d.z):0; d.re={k:'hero',g,r,w:.02,look:g?0:game.time+1.9}; E.s=d; E.big=2; E.cam=[d]; game.dead=Math.max(game.dead,2.45); if(l>1.4) E.spots.set(d,{x:d.x+(q.x-d.x)/l*1.4,z:d.z+(q.z-d.z)/l*1.4});   // this moment is his
  if(!g) rxHand(d,1,{loc:true,ch:1,firm:true,path:'wag',nx:0,ny:.05,nz:1,pole:[.6,-.8,-.1],w:1,up:.26,dn:.42,hand:'point',t1:game.time+1.75});   // no, no, no: not in here
  for(const m of M) m.re={k:m===M[0]?'mate':'glad',r:Math.random(),w:rand(.1,.45)};
}
// The ball stays in and one of his own has it: he may show it while they walk away with it. p: how often, k: what (up to which share)
const BRG={p:.72, k:[['wag',.42],['pump',.72],['chest',.88],['crowd',1]]};
function blkBrag(){   // once a picture
  const b=game.ball, d=b.swD, u=game.time-(b.swB??-9); if(!d||d.brag===b.swB||!(u>.7)) return; const h=b.holder; if(u>4.5||game.mode!=='game'||b.state==='dead'){ d.brag=b.swB; return; }
  if(!h||h.team!==d.team||h===d||b.state!=='held') return; if(d.state!=='idle'||d.y>.02||d.fall>0||d.stumbleT>0||d.rc||d.gs||Math.hypot(h.x-d.x,h.z-d.z)<1.6) return;
  d.brag=b.swB; if(!(Math.random()<BRG.p)) return; const r=Math.random(); let g=BRG.k.find(q=>r<q[1])[0]; if(g==='crowd'&&d.team!==0) g='pump';
  if(g==='wag') rxHand(d,1,{loc:true,ch:1,firm:true,path:'wag',nx:0,ny:.05,nz:1,pole:[.6,-.8,-.1],w:1,up:.26,dn:.42,hand:'point',t1:game.time+1.55}); else rxShow(d,g); d.bkP2={t:game.time-.1,kind:'brag'}; if(g==='crowd'){ game.cheer=Math.max(game.cheer,1.7); game.cheerT=d.team; }
}
function blkKnock(p,A,i,S,h,c,s){   // the blow goes through the ball into the hand that was just letting go of it: it is thrown back, and the arm with it. Then both arms come down: there is no shot left to look after
  const H=p.bkH; if(!H) return; const now=blkNow(), u=now-H.t, sd=i?-1:1; if(u>1.6||u<-.1||p.fall>0){ p.bkH=null; return; }
  const k=smooth(u/.07)*(1-smooth((u-.11)/.42))*Math.min(1.1,H.v)*smooth((A.W.y-S.y+.06*h)/(.16*h))*h; if(k>.002){ A.W.x+=(H.x*c-H.z*s)*.27*k; A.W.z+=(H.x*s+H.z*c)*.27*k; A.W.y-=(.07+.14*Math.max(0,-H.y))*k; }
  const w=H.w||(H.w=[0,0]), q=H.q||(H.q=[now,now]), st=p.state, on=u>.06&&u<1.3&&game.ball.holder!==p&&(st==='idle'||st==='shoot'||st==='layup'||st==='dunk'), dt=clamp(now-q[i],0,.05); q[i]=now; w[i]=clamp(w[i]+(on?dt/.36:-dt/.22),0,1);
  const r=smooth(w[i])*smooth((A.W.y-S.y+.22*h)/(.24*h)); if(!(r>.002)) return; const d=_swv[0].copy(A.W).sub(S), l=d.length()||1, t=_swv[1].set(sd*(.225+.03*p.y)*h,.70*h,.23*h).sub(S), n=t.length()||1, m=_swv[2];
  motSlerp(d.multiplyScalar(1/l),t.multiplyScalar(1/n),r,m); A.W.copy(S).addScaledVector(m,lerp(l,n,r)); A.pole.normalize().lerp(t.set(sd*.75,-.55,-.35),r).normalize();
}
{ const calm=faceMood; faceMood=function(p,F,t){ const W=calm(p,F,t), u=p.team<2?blkU(p):null, d=p.bkP2; if(u!==null&&u>-.2&&p.bsw.kind!=='tip'&&p.state==='jump'){ W[FX.effort]=Math.max(W[FX.effort],1); W[FX.open]=Math.max(W[FX.open],.25+.65*smooth((u+.06)/.10)); W[FX.press]*=.2; } else if(d&&t-d.t<1.5&&t>=d.t&&!(p.fall>0)){ const k=1-smooth((t-d.t-.8)/.7); W[FX.effort]=Math.max(W[FX.effort],.75*k); W[FX.open]=Math.max(W[FX.open],.85*k); W[FX.press]*=1-k; } return W; }; }   // it is written on his face
function blkFlip(p){ STK.h.length=0; const W=p.bsw; if(W){ W.x=-W.x; W.z=28-W.z; W.D.x=-W.D.x; W.D.z=-W.D.z; } const H=p.bkH; if(H){ H.x=-H.x; H.z=-H.z; } if(p.bkD){ p.bkD.x=-p.bkD.x; p.bkD.z=-p.bkD.z; } }   // the teams change ends (flipWorld)
// The hand that is drawn. x: where the palm goes (seen from him), n: the way it looks. Before the release it waits at the place where the ball will come, a little off it; then it goes to the ball, or past it, and on in the same swing.
function blkHand(p,m,sd,h,c,s,px,pz,x,n,dt){
  const q=m.bq||(m.bq={w:0,tw:.12,gx:0,gy:0,gz:0,t:-9}), b=game.ball, now=game.time+((game.fa??1)-1)/120, py=motHigh(p), tilt=p.bkD&&m.bl?m.bl.t:0, zz=blkUpZ(h,tilt), S=_bka.set(sd*BLK.sd*h,blkUpY(h,tilt),zz+BLK.fw*h), B=p.bk, G=_bkb, E=_bkc, N=_bkn; let on=1, wait=0;
  const body=(X,Y,Z,v)=>{ const dx=X-px, dz=Z-pz; return v.set(dx*c-dz*s,Y-py,dx*s+dz*c); }, lay=(off,up)=>{ N.set(G.x-S.x,0,G.z-S.z); const l=N.length(); if(l>.02) N.multiplyScalar(1/l); N.lerp(_bkd.set(0,0,1),1-Math.min(1,l/.15)).normalize(); G.addScaledVector(N,-off); G.y+=up; };   // the palm lies on his side of the ball and looks at it
  if(B&&now-B.t0<B.T+.34){ const t=Math.max(0,now-B.t0+(B.hit?BLK.lead:0)), T=Math.max(B.T,B.hit?.012:.05); if(B.p0===undefined) B.p0=q.t>game.time-.1?[q.gx,q.gy,q.gz]:null;
    body(B.x,B.y,B.z,G); lay(B.hit?BALL_R*BLK.lie:BALL_R+.15,B.hit?BALL_R*BLK.sink:-.05); if(t<T){ if(B.p0){ const u=t/T; G.lerpVectors(body(B.p0[0],B.p0[1],B.p0[2],_bkd),G,u*u*(1.6-.6*u)); } }
    else { const a=1-Math.exp(-(t-T)/.06), k=B.hit?.52:.34; if(B.dx!==undefined) E.set(B.dx*c-B.dz*s,0,B.dx*s+B.dz*c); else E.copy(N); G.addScaledVector(E,k*.62*a); G.y-=k*.80*a; on=1-smooth((t-T-.10)/.22); } }   // and on in the same swing
  else { const M=blkMan(p,4), R=M&&blkSpot(M); if(R){ const Y=p.bkp, u=Y&&Y.hit&&Y.s===M&&Y.at>now-.05?smooth(1-(Y.at-now)/.085):0; body(R.x,R.y,R.z,G); lay(lerp(BALL_R+BLK.gap,BALL_R*BLK.lie+(isUser(M)?.05:0),u),lerp(.05,BALL_R*BLK.sink,u)); q.t=game.time; wait=1-u; } else on=0; }
  if(on&&G.z<-.05*h) on*=smooth((G.z+.30*h)/(.25*h)); motFollow(q,'w',on,on>q.w?30:12,dt); if(!(q.w>.003)) return 0;
  if(on){ { const W=p.bsw, u=blkU(p); if(u!==null&&W.kind==='tip'&&u<.01&&p.state==='jump'){ const s=SK.pos[sd<0?11:7], X=G.x-s.x, Z=G.z-s.z; blkFar(p,W,X,G.y-s.y,Z,blkArm(p,.44)); } }   // how much his arm is too short from where his shoulder is now
    { const H=blkSh(h,sd,G.x,G.z,zz); motFollow(q,'tw',H.tw,q.w>.05?22:400,dt); S.x=sd*BLK.sd*h*Math.cos(q.tw); S.z=zz+BLK.fw*h+BLK.sd*h*Math.sin(q.tw); } E.copy(G).sub(S); let l=E.length()||1; const mx=blkArm(p,.44), eh=Math.hypot(E.x,E.z)||1e-3, a=smooth((l-.33*h)/(.10*h)); q.a=a; q.lx=E.x/eh; q.lz=E.z/eh; { const j=Math.min(eh,BLK.lean*h*a)/eh; S.x+=E.x*j; S.z+=E.z*j; E.copy(G).sub(S); l=E.length()||1; } if(l>mx) E.multiplyScalar(mx/l); if(E.y<.10*h) E.y=lerp(E.y,.10*h,.7); G.copy(S).add(E); if(wait){ const d=body(b.rx??b.x,b.ry??b.y,b.rz??b.z,_bkd).sub(G).multiplyScalar(-1), k=d.length()||1, r=BALL_R*.96+.055*wait; if(k<r) G.addScaledVector(d,(r-k)/k); } q.gx=px+G.x*c+G.z*s; q.gy=py+G.y; q.gz=pz-G.x*s+G.z*c; (q.v||(q.v=new THREE.Vector3())).copy(G); (q.n||(q.n=new THREE.Vector3())).copy(N); }   // while the ball is still in the other man's hands the open hand stays off it
  if(q.v){ x.lerp(q.v,Math.min(1,q.w)); n.lerp(_bkd.set(q.n.x,q.n.y-.12,q.n.z),.8*q.w).normalize(); } return q.w;
}
function blkBody(p,m,e,dt){   // the trunk with it: a little open and stretched while he waits for the ball, then the shoulder comes through with the hand
  const a=motAir(p), U=blkU(p), k=smooth(a[0]/.16)*smooth(a[1]/.20)*(U!==null&&p.bsw.kind!=='tip'?1-.9*smooth((U+.20)/.12):1), B=p.bk, t=B?game.time-B.t0-B.T+.03:-1, u=t>0&&t<.6?smooth(t/.12)*(1-smooth((t-.18)/.28)):0; q=m.bq, b=m.bb||(m.bb={x:0,z:0}); motFollow(b,'x',q&&q.w>.01?BLK.bend*q.a*q.lx*q.w:0,16,dt); motFollow(b,'z',q&&q.w>.01?BLK.bend*q.a*q.lz*q.w:0,16,dt);   // he bends over to a ball that is far from him, and stretches up to one that is above him
  const far=Math.min(1,Math.hypot(b.x,b.z)/BLK.bend); e.on=true; e.tw=-m.upS*lerp(lerp(.12,q&&q.tw||.12,q?Math.min(1,q.w):0),.56,u)*k; e.r=(b.x-m.upS*(.14-.05*u)*(1-far))*k; e.ln=(b.z-.04*(1-far)+.20*u)*k;
}
const _bkd=new THREE.Vector3(), _bkn=new THREE.Vector3();
// ---------- the stroke as one sees it ----------
// It comes from the whole body, like the stroke of a volleyball player: in the air he opens up, the trunk bends back and turns away, the arm goes up and behind his head, the heels come up behind him. Then hips and trunk go first, the elbow comes after them, the hand last
// and fastest: ten metres a second and more when it is on the ball. It goes on through it, the trunk closes over the hips, the legs swing forward, and only then his arms come down for the landing.
const BSW={ pass:.75, len:.64, td:{swat:.085,spike:.105,grab:.05}, keep:{swat:.70,spike:.78,grab:.35}, wr:{swat:.50,spike:.65,grab:.15},   // pass: how far the hitting hand gets through the arms and shoulders in its way; how much the elbow is bent when the arm is drawn back; how the hand runs out after the ball: for how long (s), with what is left of its speed, and how far the wrist goes over
  tr:{swat:[.19,.24,.46,.68,.18],spike:[.25,.50,.36,.50,.06],grab:[.08,.24,.14,.16,0]},   // the trunk: bent back, closing over the hips, turned away, turned through, over to the side
  leg:{swat:[.30,.26,.66],spike:[.36,.46,.76],grab:[.12,.30,.35]} };   // the legs: thighs back, thighs forward, heels up
const blkNow=()=>game.time+((game.fa??1)-1)/120, blkU=p=>{ const W=p.bsw; if(!W) return null; const u=blkNow()-W.at; return u>-.5&&u<.75?u:null; };   // seconds since hand and ball met; before that less than 0
const blkSwing=p=>{ const u=blkU(p); return u!==null&&u>-.22&&u<.26&&p.bsw.kind!=='tip'; }, blkFirm=p=>{ const u=blkU(p), H=p.bkH; return H&&blkNow()-H.t<.35?.7:u===null||p.state!=='jump'?0:p.bsw.kind==='tip'?u>-.2&&u<.12?.8:0:u>-.22&&u<.26?1:0; }, blkSilk=(p,m,i)=>{ const f=blkFirm(p), up=(i?-1:1)===m.upS; return !f?1:p.bkH?2.6:f<1?up?2.2:1:up?6:2.6; }, blkOff=p=>blkU(p)!==null&&p.bsw.kind!=='tip'||p.bkD?.92:.3;   // while he strikes nothing holds hand and trunk back
const blkPass=(p,m,i)=>{ if((i?-1:1)!==m.upS||p.state!=='jump') return 0; const W=p.bsw, B=p.bk, t=W&&W.hit?blkNow()-W.at:B&&B.hit?blkNow()-B.t0-B.T:9; return t>.12||t<-.13?0:BSW.pass*smooth((t+.13)/.09)*(1-smooth((t-.02)/.08)); };   // when the hand is about to hit the ball it does not stop at the other man's shoulder, it goes over it
const blkOpen=u=>smooth((u+.27)/.12)*(1-smooth((u+.085)/.10)), blkShut=u=>smooth((u+.075)/.12)*(1-smooth((u-.13)/.28));
function blkFar(p,W,x,y,z,LA){   // how much his arm will be too short when it comes to it, if he keeps the trunk as it is: x, y, z: the ball seen from his shoulder now. By then he has flown on and is higher up
  const t=clamp(W.at-blkNow(),0,.25), w=p.ryaw??p.yaw, c=Math.cos(w), s=Math.sin(w); x-=(p.vx*c-p.vz*s)*t; z-=(p.vx*s+p.vz*c)*t; y-=blkHigh(p,t)-p.y; const f=W.far||(W.far=[0,0,0,0]); f[0]=x; f[1]=z; f[2]=Math.hypot(x,y,z)-LA; f[3]=y;
}
function blkArc(p,W,S,C,D,sd,h,LA,u,G,N,Y){   // the hand on its way round the shoulder S to the ball C and through it (seen from him). G: the palm, N: the way it looks, Y: the elbow
  const c=_swv[3].copy(C).addScaledVector(D,-BALL_R*.95).sub(S); let L=c.length()||1; if(u<.01) blkFar(p,W,c.x,c.y,c.z,LA*.985); c.multiplyScalar(1/L); L=Math.min(L,LA); const t=blkTan(c,D,_swv[4]), k=W.kind, q=clamp((u+W.Ts)/W.Ts,0,1), w0=clamp(Math.atan2(-D.dot(c),Math.max(.2,D.dot(t))),-.6,.75); let a, w;
  if(u<0){ a=-W.th*(1-q*q); L=lerp(LA*BSW.len,L,smooth(q)); w=lerp(-.60,w0,smooth(q)); } else { const T=BSW.td[k]; a=Math.min(18,2*W.th/W.Ts)*BSW.keep[k]*T*(1-Math.exp(-u/T)); L=lerp(L,LA*.86,smooth(u/.18)); w=w0+BSW.wr[k]*smooth(u/.09); }
  const ca=Math.cos(a), sa=Math.sin(a), e=_swv[5].copy(c).multiplyScalar(ca).addScaledVector(t,sa), v=_swv[6].copy(t).multiplyScalar(ca).addScaledVector(c,-sa); G.copy(S).addScaledVector(e,L); N.copy(v).multiplyScalar(Math.cos(w)).addScaledVector(e,-Math.sin(w)).normalize();
  Y.set(sd*.85,-.12,0).addScaledVector(v,u<0?.60*(1-q):-.15*smooth(u/.1)); if(u>0) Y.y+=.30*smooth(u/.12); Y.normalize();
}
const blkDone=s=>!!s&&!!s.bkH&&game.time-s.bkH.t>.14&&game.time-s.bkH.t<1.7;   // his shot has been knocked away: no hand in his face any more
const blkLost=p=>{ const b=game.ball, s=b.shooter, t=blkNow()-(b.swT??-9), u=blkNow()-(b.releaseT??-9); if(t>.13&&t<1.3&&b.swD&&b.swD!==p&&b.swD.team===p.team&&b.state!=='shot') return smooth((t-.13)/.22); return b.slam&&u>.04&&u<1.2&&s&&s.team!==p.team?smooth((u-.04)/.24):0; };   // another one of his side has hit it, or the other man has thrown it down, and he is still in the air: his arms come down
function blkArms(p,m,i,sd,hi,h,c,s,px,pz,x,y,n,dt){   // both arms of a man who goes up at a shot: called for each, hi: the one that is up
  if(hi) blkHand(p,m,sd,h,c,s,px,pz,x,n,dt); const u=blkU(p), W=p.bsw, V=_swv, G=V[7], N=V[8], Y=V[9], T=V[10]; if(u===null||W.kind==='tip'){ if(p.bkD&&!hi){ x.set(sd*.30*h,.84*h,.02*h); y.set(sd*.6,.1,-.8).normalize(); } const g=blkLost(p); if(g>0){ x.lerp(T.set(sd*(hi?.20:.25)*h,(hi?.82:.68)*h,.24*h),g); y.lerp(T.set(sd*.75,-.6,-.3),g).normalize(); n.lerp(T.set(-sd*.6,-.1,.6),g).normalize(); } return; }
  const r=smooth((u-.16)/.24), k=smooth((u+W.at-W.t0)/Math.max(.012,Math.min(.085,(W.at-W.t0)*.7)));
  if(hi){ const X=W.x-px, Z=W.z-pz; blkArc(p,W,V[0].copy(SK.pos[i?11:7]),V[1].set(X*c-Z*s,W.y-motHigh(p),X*s+Z*c),V[2].set(W.D.x*c-W.D.z*s,W.D.y,W.D.x*s+W.D.z*c),sd,h,blkArm(p,.5),u,G,N,Y); }
  else { const f=smooth((u+.13)/.16), S=SK.pos[i?11:7]; G.set(sd*.15*h,1.03*h,.27*h); if(p.bkD) G.lerp(T.set(sd*.32*h,.80*h,-.05*h),f); else G.lerp(T.set(S.x+sd*.055*h,S.y-.215*h,S.z+.09*h),f); N.set(-sd*.2,.2,.95).lerp(T.set(-sd*.9,-.1,.3),f).normalize(); Y.set(sd*.80,-.40,.10); if(p.bkD) Y.lerp(T.set(sd*.55,-.25,-.80),f); else Y.lerp(T.set(sd*.40,-.62,-.62),f); Y.normalize(); }   // the other one reaches up in front of him and is pulled down when the stroke comes, the elbow to the ribs (seen from its own shoulder: the trunk is bent over)
  if(r>0){ G.lerp(T.set(sd*.205*h,.63*h,.17*h),r); N.lerp(T.set(-sd*.80,-.1,.2),r).normalize(); Y.lerp(T.set(sd*.60,-.60,-.50),r).normalize(); }
  x.lerp(G,k); n.lerp(N,k).normalize(); y.lerp(Y,k).normalize();
}
// Who throws himself at a ball does not stand up in the air: the legs come forward for the floor, the trunk goes on. He lands bent over them, they have to catch up with him, and with every step he is a little more upright.
const RUNO={nod:1.30, T:.86, max:.80, top:1.32, in:22, out:9, leg:[-.62,.42,.10,.62], L:[[.60,[0]],[.80,[1]],[.94,[2]],[1,[3]],[.62,[4]],[.30,[5]],[.62,[6,7,8,9,10,11,12,13]]]};   // nod: how much further than in the air he is bent when the floor stops his feet, T: how long before the end of his run (s) he begins to come up, top: no further than this with the stroke on top of it (rad), leg: for the landing thigh and knee of the foot that catches him, and of the one that is left behind (rad)
const blkFree=p=>p.state==='jump'?0:1-smooth(p.ldT/.55);   // he flies past the other man and not into his face: nothing straightens him up in the air (touch.js)
function blkOnRun(p,o,Q,dt){   // called before the stroke bends him; R.d: how much he bends over his legs (rad). Gives back how far he is bent already
  const D=p.bkD, R=o.r||(o.r={d:0}); if(!D&&!R.d) return 0; const u=_bkd.set(0,1,0).applyQuaternion(Q[3]), l=Math.atan2(u.z,u.y); let t=0; if(D&&!(p.fall>0)){ const v=blkU(p), A=D.phi*RUNO.nod-l, tl=motAir(p)[1]; t=clamp(p.state!=='jump'?D.phi*RUNO.nod*smooth(p.ldT/RUNO.T)-l:p.jw>0?0:A*Math.max(smooth((.24-tl)/.16),v!==null?smooth((v-.01)/.10):0),0,RUNO.max); }
  if(t<.002&&Math.abs(R.d)<.003){ R.d=0; if(R.fv) R.fv={}; return l; } motFollow(R,'d',t,D?RUNO.in:RUNO.out,dt); if(R.d<.002) return l; _hipV.z-=R.d*.09*p.h; _hipV.y-=R.d*.05*p.h; for(const [f,L] of RUNO.L) for(const i of L) Q[i].premultiply(_qa1.setFromAxisAngle(S_X,R.d*f)); return l+R.d;
}
function blkTrunk(p,m,Q,dt){   // hips and chest: open, then through
  const o=m.bt||(m.bt={a:0,b:0,c:0}), W=p.bsw, u=blkU(p), tip=u!==null&&W.kind==='tip', on=u!==null&&(p.state==='jump'||o.a>.01)&&(!tip||!!W.far); let a=0, b=0, r=0; const ln=blkOnRun(p,o,Q,dt);
  if(on){ const K=BSW.tr[W.kind]||BSW.tr.swat, v=u+.05, op=blkOpen(v)*smooth((u+W.at-W.t0)/.05), sh=blkShut(v), yw=p.ryaw??p.yaw, c=Math.cos(yw), s=Math.sin(yw), l=W.D.x*c-W.D.z*s, f=W.D.x*s+W.D.z*c, sg=m.upS||p.bkS||1, kt=clamp(.55-.65*sg*l,.10,1.1), kf=clamp(.45+.55*Math.max(0,f)+.45*Math.max(0,-W.D.y),.35,1.2), e=W.hit||W.foul?1:.8; { const q=W.far, g=W.ln||(W.ln=[0,0]); if(q&&u<.01){ const n=Math.hypot(q[0],q[1])||1, k=1-Math.exp(-dt*26), z=clamp(q[2]/(.36*p.h),-.4,.5)*smooth((u+.19)/.12), th=ln+o.a, d=clamp((q[1]*Math.cos(th)-Math.max(0,q[3])*Math.sin(th))/Math.hypot(n,q[3])*2.2,-1,1); g[0]+=q[0]/n*z*k; g[1]+=d*z*k; W.nd=Math.max(W.nd||0,d<0&&u>-.13?clamp(q[2]/.12+.2,0,1)*Math.min(1,-d*1.6):0); const m=Math.hypot(g[0],g[1]), t=q[0]/n*g[0]+d*g[1]<0?0:m>.55?.55/m:1; g[0]*=t; g[1]*=t; } if(u>.03){ const z=Math.exp(-dt*8); g[0]*=z; g[1]*=z; } a=g[1]; r=g[0]; }   // he bends over to a ball that is further from him, and who is bent over already stretches up to one that is above him: the way that brings the shoulder nearer
    if(!tip){ a+=(-K[0]*op+K[1]*kf*sh*(1-.85*(W.nd||0)*(1-smooth((u-.004)/.10))))*e; b=sg*(K[2]*Math.max(.45,kt)*op-K[3]*kt*sh)*e; r+=l*K[4]*sh*e; } a=clamp(a,-.42,.56); r=clamp(r,-.36,.36); }
  if(p.bkD&&a>0) a=Math.min(a,Math.max(0,RUNO.top-ln)); if(!on&&Math.abs(o.a)+Math.abs(o.b)+Math.abs(o.c)<.003){ o.a=o.b=o.c=0; if(o.fv) o.fv={}; return; } const w=on?34:11; motFollow(o,'a',a,w,dt); motFollow(o,'b',b,w,dt); motFollow(o,'c',r,w,dt);
  for(const [f,L] of _lean) for(const i of L) Q[i].premultiply(_qa1.setFromAxisAngle(_szZ,-o.c*f)).premultiply(_qa1.setFromAxisAngle(S_X,o.a*f)); for(const [f,L] of _wind) for(const i of L) Q[i].premultiply(_qa1.setFromAxisAngle(_up,o.b*f));
}
const _bLL=[[14,15,16,17],[18,19,20,21]];
function blkLegs(p,m,h,air,dt,Q,hip){   // the legs go with it, and in a dive the whole body lies in the air: the leg he pushed off with behind him, the other knee in front
  const o=m.bl||(m.bl={t:0,a:0,b:0,c:0,d:0}), D=p.bkD, on=p.state==='jump'&&p.jumpKind==='block'; if(!on&&!D&&o.t<.002&&Math.abs(o.a)+Math.abs(o.b)+Math.abs(o.c)+Math.abs(o.d)<.004){ if(o.fv) o.fv={}; o.t=o.a=o.b=o.c=o.d=0; return; }
  const [ta,tl]=motAir(p), up=on&&air, sg=m.upS||p.bkS||1, u=blkU(p), W=p.bsw; let t=0, A=0, B=0, C=0, E=0;
  if(D) t=!on?.14:p.jw>0?.34*(1-p.jw/(p.jw0||.12)):D.phi*lerp(.38,1,smooth((tl-.03)/.22))*(1+.16*(u!==null?blkShut(u):0)); motFollow(o,'t',t,on?14:8,dt);
  if(up){ const g=smooth((tl-.02)/.17); if(u!==null&&W.kind!=='tip'){ const K=BSW.leg[W.kind], v=u+.045, op=blkOpen(v), sh=blkShut(v), q=D?.35:1; A+=(K[0]*op*(sg>0?1.15:.6)-K[1]*sh*(sg>0?.75:1.1))*q; B+=(K[0]*op*(sg>0?.6:1.15)-K[1]*sh*(sg>0?1.1:.75))*q; C+=K[2]*op*q*(sg>0?1.15:.55); E+=K[2]*op*q*(sg>0?.55:1.15); }
    if(D){ const e=smooth(ta/.13), ld=sg>0?1:0; if(ld){ B-=.80*e; E+=.85*e; A+=.18*e; C+=.30*e; } else { A-=.80*e; C+=.85*e; B+=.18*e; E+=.30*e; } } A*=g; B*=g; C*=g; E*=g;
    if(D){ const e=(1-smooth((tl-.03)/.20))*smooth(ta/.13), q=RUNO.leg; if(sg>0){ B+=q[0]*e; E+=q[1]*e; A+=q[2]*e; C+=q[3]*e; } else { A+=q[0]*e; C+=q[1]*e; B+=q[2]*e; E+=q[3]*e; } } }   // the knee that is in front already swings on: that foot catches him
  const w=up?26:12; motFollow(o,'a',A,w,dt); motFollow(o,'b',B,w,dt); motFollow(o,'c',C,w,dt); motFollow(o,'d',E,w,dt);
  if(o.t>.002){ _qa1.setFromAxisAngle(S_X,o.t); for(let i=0;i<22;i++) Q[i].premultiply(_qa1); }
  for(let i=0;i<2;i++){ const a=i?o.b:o.a, k=Math.max(0,i?o.d:o.c), L=_bLL[i]; if(Math.abs(a)>.002){ _qa1.setFromAxisAngle(S_X,a); for(const j of L) Q[j].premultiply(_qa1); } if(k>.002){ _qa1.setFromAxisAngle(S_X,k); for(let j=1;j<4;j++) Q[L[j]].premultiply(_qa1); } }
}

// ---------- the ball while the shutter is open ----------
// A ball that is smashed away flies further than its own width between two pictures, and the eye loses it. A television camera does not show a row of balls but a streak: a soft ribbon behind the ball, dense where the
// ball has just been and gone at its end. On a phone the men are two centimetres high: with the time a real shutter is open it was too short to be seen. sh: how far back it goes (s), max: the longest streak (m), off: for how long after the blow (s), fade: how strong it is
const STK={m:null,sh:1/13,max:1.1,off:[.42,.80],fade:.92,h:[],t:0,U:{uL:{value:.1},uK:{value:0}},a:new THREE.Vector3(),b:new THREE.Vector3(),c:new THREE.Vector3(),d:new THREE.Vector3()};
function blkStreakMake(){
  const n=8, P=[], N=[], T=[], I=[]; for(let j=0;j<2;j++) for(let i=0;i<=n;i++){ const u=Math.sin((i/n*2-1)*Math.PI/2); P.push(u*BALL_R*(j?.55:.97),j,0); N.push(u,0,Math.sqrt(Math.max(0,1-u*u))); T.push(u,j); if(j&&i){ const a=i-1, b=i, c=n+i, d=n+1+i; I.push(a,b,d,a,d,c); } }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(T,2)); g.setIndex(I);
  const m=new THREE.MeshStandardMaterial({color:new THREE.Color(.92,.74,.58).convertSRGBToLinear(),emissive:new THREE.Color(1,.84,.70).convertSRGBToLinear(),emissiveIntensity:.42,roughness:.62,envMapIntensity:.55,transparent:true,depthWrite:false,side:THREE.DoubleSide}), U=STK.U;
  m.onBeforeCompile=S=>{ Object.assign(S.uniforms,U); S.vertexShader='varying vec2 vStk;\n'+S.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvStk=uv;');
    S.fragmentShader='varying vec2 vStk; uniform float uL,uK;\n'+S.fragmentShader.replace('#include <alphatest_fragment>',`{ float R=${BALL_R.toFixed(4)}, s=vStk.y*(uL+R), w=R*sqrt(max(0.,1.-vStk.x*vStk.x)); vec3 c=mix(vec3(.92,.44,.24),vec3(1.12),smoothstep(.05,.55,vStk.y)); diffuseColor.rgb*=c; totalEmissiveRadiance*=c; diffuseColor.a=uK*clamp((min(s+w,uL)-max(s-w,0.))/min(uL,R*1.7),0.,1.)*pow(1.-vStk.y,.75); }\n#include <alphatest_fragment>`); };
  const o=STK.m=new THREE.Mesh(g,m); o.name='streak'; o.matrixAutoUpdate=false; o.frustumCulled=false; o.visible=false; o.layers.set(L_MAIN); o.renderOrder=2; simRoot.add(o);
}
function blkStreak(dt){   // once a picture, when the ball has its place in it. dt: seconds of the game
  blkKeep(); blkBrag(); const S=STK, o=S.m; if(!o) return; const b=game.ball, q=ballMesh.position, H=S.h, u=game.time-(b.swT??-9), on=!b.holder&&b.state!=='dead'&&u>=0&&u<S.off[1]&&!OPR.calm; if(!on){ o.visible=false; H.length=0; return; }
  if(dt>0){ S.t+=dt/Math.max(.1,HIT.s); H.unshift([q.x,q.y,q.z,S.t]); if(H.length>14) H.pop(); } if(H.length<2){ o.visible=false; return; }   // where it was drawn, by your watch
  { const a=H[0], c=H[1], x=a[0]-c[0], y=a[1]-c[1], z=a[2]-c[2], l=Math.hypot(x,y,z); if(l>.02) for(let i=2;i<H.length;i++){ const p=H[i-1], q=H[i], X=p[0]-q[0], Y=p[1]-q[1], Z=p[2]-q[2], m=Math.hypot(X,Y,Z); if(m>.02&&x*X+y*Y+z*Z<.88*l*m){ H.length=i; break; } } }   // it hit something on its way: the streak begins there
  let i=1; while(i<H.length-1&&H[0][3]-H[i][3]<S.sh) i++; const A=H[i-1], B=H[i], k=clamp((S.sh-(H[0][3]-A[3]))/Math.max(1e-4,A[3]-B[3]),0,1.6), d=S.a.set(lerp(A[0],B[0],k)-q.x,lerp(A[1],B[1],k)-q.y,lerp(A[2],B[2],k)-q.z), L=d.length(); if(L<.03){ o.visible=false; return; }
  d.multiplyScalar(1/L); const f=game.flip, C=camera3.position, c=S.b.set((f?-C.x:C.x)-q.x,C.y-q.y,(f?28-C.z:C.z)-q.z).normalize(), x=S.c.crossVectors(d,c), sn=x.length(), l=Math.min(L,S.max); if(sn<.05){ o.visible=false; return; }
  x.multiplyScalar(1/sn); c.crossVectors(x,d); S.U.uL.value=l; S.U.uK.value=S.fade*smooth(sn/.35)*(1-smooth((u-S.off[0])/(S.off[1]-S.off[0]))); o.matrix.makeBasis(x,d.multiplyScalar(l+BALL_R),c).setPosition(q); o.matrixWorldNeedsUpdate=true; o.visible=true;
}

// ---------- seen again ----------
// A block does not stop the game: the ball stays in, they run after it and play on, and by the next whistle the pictures of it are gone (replay.js keeps the last twelve seconds). Television waits, and shows it when the ball is dead the next time.
// So the seconds around such a moment are put aside. Just before the next ball in play they are laid back as if it had only now happened, and replay.js decides as always.
// w: what it must be worth, a, b: how much is kept before and after it (s), old: for how long (s), gap: how soon after the last replay (s), less: what it loses with every second it waits; in: 1 laid back and waiting for the call, 2 it is being shown
const KPT={w:3, a:1.8, b:2.6, old:60, gap:14, less:.015, E:null, src:null, who:null, n:0, cap:0, S:0, in:0, K:[['t',()=>1],['root',S=>S*4],['bone',S=>S*RP_B],['ball',()=>7],['rim',()=>1],['bend',()=>1]], D:{}};
function blkKeep(){   // once a picture
  const C=KPT, T=game.time, S=RP.S; if(RP.on){ if(C.in) C.in=2; if(RP.E===C.src) C.E=C.src=null; return; }
  if(C.in===2||C.in===1&&!(game.dead>.30)){ C.in=0; RP.n=0; RP.i=-1; RP.ev.length=0; }   // it has been shown. What is kept from now on has nothing to do with it
  if(C.E&&(T<C.E.t||T-C.E.t>C.old||C.who!==RP.who)) C.E=C.src=null; if(!RP.ok||!RP.n||game.mode!=='game') return;
  if(C.in){ const E=RP.ev[0], d=T-RP.t[RP.i]; if(E&&d>0){ for(let j=0;j<RP.n;j++) RP.t[j]+=d; E.t+=d; E.rel+=d; } return; }   // it stays "just now" until the call comes
  for(const E of RP.ev){ if(E.kpt||E.w<C.w||!/^(block|ankle|hit)$/.test(E.kind)||T-E.t<C.b) continue; E.kpt=1; if(C.E&&C.E.w-C.less*(T-C.E.t)>E.w) continue;
    let j=0; while(j<RP.n-1&&RP.t[rpK(j)]<E.t-C.a) j++; const n=RP.n-j; if(n>C.cap||S>C.S){ C.cap=Math.ceil(n*1.2); C.S=S; for(const [k,f] of C.K) C.D[k]=new RP[k].constructor(C.cap*f(S)); }
    for(const [k,f] of C.K){ const w=f(S), a=RP[k], o=C.D[k]; for(let i=0;i<n;i++){ const q=rpK(j+i)*w; o.set(a.subarray(q,q+w),i*w); } } C.n=n; C.who=RP.who; C.src=E; C.E=Object.assign({},E); }
  const E=C.E; if(!E||!RP.use||game.auto&&!RP.test||!(game.dead>.34&&game.dead<.46)||game.over||T-E.t<8.5||T-RP.last<C.gap) return; const B=rpPick(); if(B&&B.w>=E.w-C.less*(T-E.t)) return;
  for(const [k,f] of C.K) RP[k].set(C.D[k].subarray(0,C.n*f(S))); RP.n=C.n; RP.i=C.n-1; const d=T-RP.t[RP.i]; for(let j=0;j<RP.n;j++) RP.t[j]+=d; E.t+=d; E.rel+=d; RP.ev.length=0; RP.ev.push(E); C.E=C.src=null; C.in=1;
}
