// What a man does with the ball in his hands: how quickly he pounds a dribble, his own jump shot (every player has one that can be told from the
// others: where he dips the ball, where he sets it, how long he waits there, what his elbow and his other hand do, how long he holds the
// follow-through) and the pump fake. The legs and the height above the floor are not decided here; the arms keep to the clock of the game (p.t).
'use strict';

// ---------- the dribble ----------
// The captured men now and then keep the ball on the hand for half a second, which in a game looks as if it floated along with him. It stays there this long at most.
const HD_DR={stand:.23,walk:.20,run:.165,lo:.27,hi:.40};   // lo, hi: how long it is away from the hand
function hdHold(p,sp){ const k=1+.10*Math.sin((p.num||0)*2.3); return k*(sp<1.6?lerp(HD_DR.stand,HD_DR.walk,sp/1.6):lerp(HD_DR.walk,HD_DR.run,clamp((sp-1.6)/2.6,0,1))); }

// ---------- everybody's own jump shot ----------
// Places of the ball are seen from the middle between the shoulders, in body heights: [towards the shooting hand, up, front].
// g gather (s), r when it leaves the hand as a share of the way up; pk the pocket (lowest point), st the set point, ts when he gets there and te when he goes on
// (shares of the time from the gather to the release); ef elbow out (0 under the ball .. 1), fol how long the arm stays up, gh what the other hand does
// (off: comes away early, up: stays beside the ball, both: follows through with it), ln trunk back (+) or forward, tw chest open to the side of the other hand.
const HD_SIG={
  30:{g:.25,r:.76,pk:[.045,-.33,.19],st:[.030,.115,.195],ts:.64,te:.70,ef:.15,fol:.62,gh:'both',ln:.00,tw:.10},   // one motion from the waist, low set point, gone before the top of the jump
  2:{g:.31,r:.97,pk:[.060,-.24,.18],st:[.075,.205,.115],ts:.66,te:.84,ef:.20,fol:.50,gh:'up',ln:.05,tw:.22},   // no hurry: high beside the head, a beat at the top
  1:{g:.33,r:.92,pk:[.030,-.13,.20],st:[.045,.250,.110],ts:.62,te:.82,ef:.35,fol:.66,gh:'up',ln:.02,tw:.06},   // hardly dips it, lets it go from above everybody
  8:{g:.29,r:.88,pk:[.055,-.29,.19],st:[.050,.165,.155],ts:.66,te:.76,ef:.10,fol:.55,gh:'off',ln:.01,tw:.14},   // out of the textbook
  21:{g:.33,r:.98,pk:[.035,-.22,.21],st:[.020,.185,.165],ts:.60,te:.80,ef:.55,fol:.42,gh:'up',ln:-.02,tw:.04},   // square to the ring, elbow out, stops at the forehead
  5:{g:.24,r:.78,pk:[.075,-.31,.17],st:[.060,.120,.190],ts:.64,te:.70,ef:.30,fol:.48,gh:'off',ln:.00,tw:.20},   // slings it up from the hip
  44:{g:.35,r:.96,pk:[.020,-.17,.21],st:[.015,.160,.185],ts:.58,te:.80,ef:.70,fol:.38,gh:'both',ln:-.03,tw:.00},   // a big man's push shot
  7:{g:.26,r:.80,pk:[.055,-.30,.19],st:[.040,.140,.180],ts:.65,te:.72,ef:.20,fol:.70,gh:'off',ln:.02,tw:.16},   // quick, and he poses with the arm up
  23:{g:.30,r:1.0,pk:[.060,-.25,.18],st:[.060,.225,.095],ts:.64,te:.86,ef:.15,fol:.50,gh:'up',ln:.07,tw:.20},   // hangs and lets it go on the way back
  50:{g:.35,r:.94,pk:[.025,-.15,.21],st:[.030,.205,.150],ts:.58,te:.82,ef:.60,fol:.40,gh:'up',ln:.00,tw:.02},
  12:{g:.28,r:.84,pk:[.050,-.27,.20],st:[.045,.155,.170],ts:.66,te:.74,ef:.05,fol:.58,gh:'off',ln:.00,tw:.12},
  33:{g:.32,r:.96,pk:[.045,-.22,.19],st:[.055,.215,.120],ts:.62,te:.82,ef:.40,fol:.46,gh:'up',ln:.03,tw:.10},
  9:{g:.27,r:.84,pk:[.065,-.28,.18],st:[.055,.135,.180],ts:.66,te:.74,ef:.25,fol:.52,gh:'both',ln:.01,tw:.18},
  42:{g:.35,r:.95,pk:[.020,-.18,.21],st:[.025,.175,.175],ts:.58,te:.80,ef:.65,fol:.36,gh:'both',ln:-.02,tw:.00} };
const HD_DEF=HD_SIG[8], hdSig=p=>HD_SIG[p.num]||HD_DEF;
function hdStyle(p,ss){ const S=hdSig(p), o=p.hdS||(p.hdS={}); return Object.assign(o,ss,{gather:S.g,rel:S.r}); }   // the timing the rules use

const HD_FAKE={up:.20,hang:.07,dn:.20}, HD_FAKE_T=HD_FAKE.up+HD_FAKE.hang+HD_FAKE.dn;
function hdFakeUp(t){ return t<HD_FAKE.up?smooth(t/HD_FAKE.up):1-smooth((t-HD_FAKE.up-HD_FAKE.hang)/HD_FAKE.dn); }   // 0 in the pocket .. 1 the ball is at his forehead

const _hdD=()=>[0,1].map(()=>({palm:{x:0,y:0,z:0},pole:{x:0,y:0,z:0},n:{x:0,y:0,z:0}})), _hs1=new THREE.Vector3(), _hs2=new THREE.Vector3(), _hsP=[0,0,0,0,0,0,0,0,0], _hsK=[0,1,2,3,4,5].map(()=>new Array(10).fill(0));
function hdKey(i,k,q,nx,ny,nz,px,py,pz){ const a=_hsK[i]; a[0]=k; a[1]=q[0]; a[2]=q[1]; a[3]=q[2]; a[4]=nx; a[5]=ny; a[6]=nz; a[7]=px; a[8]=py; a[9]=pz; return a; }
function hdMid(B,Q,pos,h,o){   // the middle between his shoulders as they are now
  o.set(0,0,0); for(const cl of [6,10]) o.add(_hs2.copy(B.off[cl]).multiplyScalar(h).applyQuaternion(Q[3])).add(_hs2.copy(B.off[cl+1]).multiplyScalar(h).applyQuaternion(Q[cl])); return o.multiplyScalar(.5).add(pos[3]);
}
// The arms of a shooter from the moment the ball is in his hands until the follow-through comes down. Gives back where both palms go (as motDunk does); m.hs.b is
// where the ball is and m.hs.n[i] the way from palm i to it, so that the ball lies in the hands and not somewhere near them.
function hdShot(p,m,h,B,Q,pos,has,dt){
  const H=m.hs||(m.hs={w:[0,0],on:false,tr:9,b:new THREE.Vector3(),b1:new THREE.Vector3(),b0:[0,0,0],n:[new THREE.Vector3(),new THREE.Vector3()],D:_hdD(),fk:0}), D=H.D, st=p.state, S=hdSig(p), sh=st==='shoot'&&m.act==='shoot';
  if(!D.w){ D.w=[0,0]; D.two=false; D.lay=false; } const s=m.mir?1:-1, si=m.mir?0:1, ts0=p.shotW||0, C=hdMid(B,Q,pos,h,_hs1), up=sh&&has&&!p.released&&(p.t>=ts0-1e-4||m.ball.ph!==2);   // from when it is in his hands, which may be a moment sooner than planned
  if(up){
    if(!H.on||p.t<H.t){ const o=m.ball; H.on=true; H.b0[0]=clamp((o.x-C.x)*s/h,-.2,.24); H.b0[1]=clamp((o.y-C.y)/h,-.45,.1); H.b0[2]=clamp((o.z-C.z)/h,.10,.32); H.nb=true; H.t0=Math.min(p.t,ts0); } H.t=p.t; const t0=H.t0; H.tr=0; H.fol=S.fol; H.s=si; H.gh=S.gh;
    const T=Math.max(.12,(p.pump?HD_FAKE.up:p.idealT-t0)), ga=clamp(((p.gather||.3)-t0)/T,.2,.9), q=S.pk, e=S.st, ex=.20+.30*S.ef;
    const kp=p.pump?.001:Math.min(.40,ga*.62), ts=Math.max(kp+.14,S.ts), te=Math.max(ts+.04,S.te);
    if(p.pump){ const u=hdFakeUp(p.pump.t), r=smooth(p.pump.t/.09); H.pfu=u; const o=_hsP; for(let i=0;i<3;i++){ const a=lerp(H.b0[i],q[i],r); o[i]=lerp(a,[e[0]*.8,.06,.20][i],u); }
      const v=[-.45,.45,.60], w=[-.12,.72,.62], a=[.55,-.45,-.45], b=[ex,-.75,.30]; for(let i=0;i<3;i++){ o[3+i]=lerp(v[i],w[i],u); o[6+i]=lerp(a[i],b[i],u); } }
    else { const K=[hdKey(0,0,H.b0,-.55,.30,.45,.60,-.40,-.50),hdKey(1,kp,q,-.45,.45,.60,.55,-.45,-.45),hdKey(2,ts,e,-.12,.80,.52,ex,-.70,.45),hdKey(3,te,[e[0],e[1]+.012,e[2]-.004],-.10,.84,.46,ex,-.62,.55),hdKey(4,1,[.070,.352,.215],-.03,.62,.76,ex*.8,-.40,.60)]; motPath(K,null,Math.max(0,(p.t-t0)/T),_hsP); }
    const o=_hsP; H.b1.copy(H.b); H.b.set(C.x+s*o[0]*h,C.y+o[1]*h,C.z+o[2]*h); const k=p.pump?H.pfu:clamp((p.t-t0)/T,0,1);
    for(let i=0;i<2;i++){ const d=D[i], sd=i?-1:1, me=i===si, n=H.n[i]; if(me) n.set(s*o[3],o[4],o[5]); else n.set(-sd*.95,lerp(-.02,.16,k),lerp(.12,.30,k)); n.normalize();
      d.n.x=n.x; d.n.y=n.y; d.n.z=n.z; d.palm.x=H.b.x-n.x*BALL_R*.985; d.palm.y=H.b.y-n.y*BALL_R*.985; d.palm.z=H.b.z-n.z*BALL_R*.985; if(me){ d.pole.x=sd*o[6]; d.pole.y=o[7]; d.pole.z=o[8]; } else { d.pole.x=sd*lerp(.60,.75,k); d.pole.y=lerp(-.55,-.40,k); d.pole.z=lerp(-.40,.40,k); } }
    for(let i=0;i<2;i++){ H.w[i]=dt>0?Math.min(1,H.w[i]+dt/.10):1; D.w[i]=smooth(H.w[i]); } H.e=[0,1].map(i=>[(D[i].palm.x-C.x)/h,(D[i].palm.y-C.y)/h,(D[i].palm.z-C.z)/h]); return D;
  }
  if(sh&&has&&!p.released&&m.ball.ph===2){   // the ball is still on its way up from the floor: the other hand is already waiting for it at the pocket
    H.on=false; H.tr=9; H.e=null; const c1=m.ball.c1, i=1-c1, d=D[i], sd=i?-1:1; H.w[c1]=Math.max(0,H.w[c1]-dt/.12); H.w[i]=Math.min(1,H.w[i]+dt/.16); d.n.x=-sd*.80; d.n.y=.35; d.n.z=.35; d.pole.x=sd*.6; d.pole.y=-.5; d.pole.z=-.45; d.palm.x=C.x+(s*S.pk[0]+sd*.105)*h; d.palm.y=C.y+(S.pk[1]-.01)*h; d.palm.z=C.z+(S.pk[2]-.01)*h; D.w[i]=smooth(H.w[i]); D.w[c1]=0; return D; }
  if(H.on){ H.on=false; if(!p.released||has) H.tr=9; }
  if(!(H.w[0]>0||H.w[1]>0)) return null;
  // the ball is gone: the shooting arm goes on through it and stays up (the wrist is motSnap's), the other hand comes away; then both come down past the chest
  const low=T=>{ for(let i=0;i<2;i++) H.w[i]=Math.max(0,H.w[i]-dt/T); };
  if(!(H.tr<9)||has||!H.e||!(st==='shoot'||st==='idle')||p.fall>0) low(.16); else { H.tr+=dt; const stay=p.y>.03||st==='shoot'||H.tr<H.fol; if(!stay) low(.36); }
  if(!H.e){ for(let i=0;i<2;i++) D.w[i]=smooth(H.w[i]); return D; }
  const a=1-Math.exp(-H.tr*16), b=smooth(H.tr/.42), g=H.gh; for(let i=0;i<2;i++){ const d=D[i], sd=i?-1:1, e=H.e[i], me=i===H.s; let x=e[0], y=e[1], z=e[2]; if(me){ x+=(sd*.085-x)*a*.6; y+=(.375-y)*a-.05*b; z+=(.205-z)*a; d.n.x=sd*-.05; d.n.y=lerp(.45,-.35,a); d.n.z=.85; d.pole.x=sd*.35; d.pole.y=-.45; d.pole.z=.45; }
    else { const O=g==='both'?[.10,.285,.215]:g==='up'?[.115,.215,.200]:[.150,.090,.215]; x+=(sd*O[0]-x)*b; y+=(O[1]-y)*b; z+=(O[2]-z)*b; d.n.x=-sd*.90; d.n.y=.10; d.n.z=.35; d.pole.x=sd*.65; d.pole.y=-.60; d.pole.z=.15; }
    d.palm.x=C.x+x*h; d.palm.y=C.y+y*h; d.palm.z=C.z+z*h; D.w[i]=smooth(H.w[i]); }
  return D;
}
// The two steps before a lay-up or a dunk: he takes the ball in both hands, swings it low past the far hip, away from the man beside him, and brings it up on the side he finishes on.
const HD_GA=[[-.085,-.27,.165],[.105,-.255,.175],[.060,-.02,.205]];
function hdGather(p,m,h,B,Q,pos,has,dt){
  const H=m.hg||(m.hg={w:0,on:false,b:new THREE.Vector3(),b1:new THREE.Vector3(),b0:[0,0,0],n:[new THREE.Vector3(),new THREE.Vector3()],e:null,D:_hdD()}), D=H.D, lay=p.state==='layup', jt=lay?(p.lay?p.lay.jt:.1):p.dkT||.08, live=(lay&&!p.floater||p.state==='dunk')&&!p.jumped&&has&&!p.released&&m.ball.ph!==2;
  if(!D.w){ D.w=[0,0]; } D.two=D.lay=true; if(!live&&!(H.w>0)){ H.on=false; return null; } const C=hdMid(B,Q,pos,h,_hs1), o=_hsP;
  if(live&&(H.on||jt-p.t>.13)){
    const s=lay?(p.lay&&p.lay.hand>0?1:-1):p.dkHand===0?1:-1;
    if(!H.on||p.t<H.t){ const q=m.ball; H.on=true; H.nb=true; H.t0=p.t; H.s=s; H.b0[0]=clamp((q.x-C.x)*s/h,-.2,.2); H.b0[1]=clamp((q.y-C.y)/h,-.45,.1); H.b0[2]=clamp((q.z-C.z)/h,.10,.30); } H.t=p.t;
    const T=Math.max(.08,jt-H.t0), G=smooth((T-.16)/.18), k=clamp((p.t-H.t0)/T,0,1), mid=lerp(HD_GA[1][0],HD_GA[0][0],G);   // with no time for it the ball goes up the short way
    motPath([hdKey(0,0,H.b0,0,0,0,.60,-.45,-.50),hdKey(1,.36,[mid,HD_GA[0][1],HD_GA[0][2]],0,0,0,.65,-.40,-.50),hdKey(2,.70,HD_GA[1],0,0,0,.65,-.40,-.50),hdKey(3,1,HD_GA[2],0,0,0,.60,-.55,-.10)],null,k,o);
    H.b1.copy(H.b); H.b.set(C.x+H.s*o[0]*h,C.y+o[1]*h,C.z+o[2]*h); const tl=clamp(o[0]*3,-.4,.4)*H.s; H.w=dt>0?Math.min(1,H.w+dt/.10):1;
    for(let i=0;i<2;i++){ const d=D[i], sd=i?-1:1, n=H.n[i].set(-sd*.92,.30-sd*tl*.6,.26).normalize(); d.n.x=n.x; d.n.y=n.y; d.n.z=n.z; d.palm.x=H.b.x-n.x*BALL_R*.985; d.palm.y=H.b.y-n.y*BALL_R*.985; d.palm.z=H.b.z-n.z*BALL_R*.985; d.pole.x=sd*o[6]; d.pole.y=o[7]; d.pole.z=o[8]; D.w[i]=smooth(H.w); }
    H.e=[0,1].map(i=>[D[i].palm.x-C.x,D[i].palm.y-C.y,D[i].palm.z-C.z]); return D; }
  H.on=false; if(!H.e||!(H.w>0)){ H.w=0; return null; } H.w=Math.max(0,H.w-dt/.14); for(let i=0;i<2;i++){ const d=D[i], e=H.e[i]; e[1]+=dt*1.6*h/2; d.palm.x=C.x+e[0]; d.palm.y=C.y+e[1]; d.palm.z=C.z+e[2]; D.w[i]=smooth(H.w); } return D;   // the captured arms, or the ones of the finish, take over on the way up
}
// ---------- the pass ----------
// From the moment the ball is in his hands: drawn in to the chest when there is time for it, then pushed along the line of the pass with the hand behind the ball and the other one beside it.
// It is let go exactly where the rules let it go (passRelLocal); the arms go on through that point, thumbs down, and come back past the chest.
const HD_PS={push:.055,hold:.13,down:.24}, _hpe=[0,0,0];
function hdPass(p,m,h,B,Q,pos,has,py,dt){
  const H=m.hp||(m.hp={w:[0,0],on:false,tr:9,b:new THREE.Vector3(),b1:new THREE.Vector3(),b0:[0,0,0],n:[new THREE.Vector3(),new THREE.Vector3()],e:null,D:_hdD(),one:-1,ty:'chest'}), D=H.D, W=p.passW, st=p.state, live=!!W&&has&&m.ball.ph!==2&&(st==='idle'||st==='move')&&!(p.fall>0)&&!!p.passDir;
  if(!D.w){ D.w=[0,0]; D.two=D.lay=false; } if(!live&&!(H.w[0]>0||H.w[1]>0)){ H.on=false; return null; } const C=hdMid(B,Q,pos,h,_hs1);
  if(live){
    const q=m.ball, d=p.passDir, az=clamp(Math.atan2(d.x,Math.max(d.z,-.35)),-1.25,1.25), fx=Math.sin(az), fz=Math.cos(az), hi=W.type==='lob', lo=W.type==='bounce', r=passRelLocal(p), E=_hpe; E[0]=(r.x-C.x)/h; E[1]=(r.y-py-C.y)/h; E[2]=(r.z-C.z)/h;
    if(!H.on){ H.on=true; H.nb=true; H.T0=Math.max(W.T,.02); H.b0[0]=(q.x-C.x)/h; H.b0[1]=(q.y-C.y)/h; H.b0[2]=(q.z-C.z)/h; H.one=W.one??-1; } H.ty=W.type; H.fx=fx; H.fz=fz; H.tr=0;
    const k=clamp(1-W.T/H.T0,0,1), G=smooth((H.T0-.07)/.06), pk=[E[0]*.35,hi?-.02:lo?-.22:-.15,.190], o=_hsP; for(let i=0;i<3;i++) pk[i]=lerp(lerp(H.b0[i],E[i],.5),pk[i],G);
    motPath([hdKey(0,0,H.b0,0,0,0,.60,-.50,-.45),hdKey(1,.48,pk,0,0,0,.62,-.55,-.35),hdKey(2,1,E,0,0,0,.55,-.70,-.10)],null,k,o);
    H.b1.copy(H.b); H.b.set(C.x+o[0]*h,C.y+o[1]*h,C.z+o[2]*h); const zm=C.z+.085*h;   // a palm between the ball and his own chest stays in front of the chest
    for(let i=0;i<2;i++){ const t=D[i], sd=i?-1:1, n=H.n[i], me=H.one<0||i===H.one, a=H.one<0?.80:me?.22:.94, b=H.one<0?.55:me?.93:.10; n.set(-sd*a*fz+b*fx,hi?(me?.42:.25):lo?(me?-.12:.22):(me?.10:.24),sd*a*fx+b*fz).normalize();
      t.n.x=n.x; t.n.y=n.y; t.n.z=n.z; t.palm.x=H.b.x-n.x*BALL_R*.985; t.palm.y=H.b.y-n.y*BALL_R*.985; t.palm.z=Math.max(H.b.z-n.z*BALL_R*.985,Math.min(zm,H.b.z)); t.pole.x=sd*o[6]; t.pole.y=o[7]; t.pole.z=o[8]; H.w[i]=dt>0?Math.min(1,H.w[i]+dt/.05):1; D.w[i]=smooth(H.w[i]); }
    H.e=[0,1].map(i=>[(D[i].palm.x-C.x)/h,(D[i].palm.y-C.y)/h,(D[i].palm.z-C.z)/h]); return D;
  }
  H.on=false; H.tr+=dt; const go=has||p.fall>0||!(st==='idle'||st==='move')||!H.e; if(go||H.tr>HD_PS.hold) for(let i=0;i<2;i++) H.w[i]=Math.max(0,H.w[i]-dt/(go?.12:HD_PS.down)); else for(let i=0;i<2;i++) H.w[i]=Math.min(1,H.w[i]+dt/.05);
  if(!H.e){ D.w[0]=D.w[1]=0; return D; }
  const u=1-Math.exp(-H.tr*22), g=smooth(H.tr/.26), y1=H.ty==='lob'?.20:H.ty==='bounce'?-.20:-.015; for(let i=0;i<2;i++){ const t=D[i], sd=i?-1:1, e=H.e[i], me=H.one<0||i===H.one; let x=e[0], y=e[1], z=e[2];
    if(me){ const l=H.one<0?.050:.030; x+=(H.fx*.345+sd*l*H.fz-x)*u; y+=(y1-y)*u; z+=(H.fz*.345-sd*l*H.fx-z)*u; t.n.x=H.fx*lerp(.8,.45,u)+sd*.35*u; t.n.y=lerp(.05,-.80,u); t.n.z=H.fz*lerp(.8,.45,u); t.pole.x=sd*.75; t.pole.y=lerp(-.70,-.35,u); t.pole.z=-.05; }
    else { x+=(sd*.135-x)*g; y+=(-.17-y)*g; z+=(.185-z)*g; t.n.x=-sd*.80; t.n.y=-.10; t.n.z=.50; t.pole.x=sd*.65; t.pole.y=-.60; t.pole.z=-.35; }
    t.palm.x=C.x+x*h; t.palm.y=C.y+y*h; t.palm.z=C.z+z*h; D.w[i]=smooth(H.w[i]); }
  return D;
}
const hdLive=m=>!!(m.hs&&m.hs.on);   // the ball is on its way up in his hands
function hdTrunk(p,m,Q,dt){   // the chest goes down with the ball and opens to the side of the other hand; each a little differently
  let ln=0, tw=0; if(p.state==='shoot'&&m.act==='shoot'){ const S=hdSig(p), g=p.gather||.3, u=clamp(p.t/g,0,1.6); if(p.pump) ln=.11*(1-hdFakeUp(p.pump.t)); else ln=p.released?-S.ln*.6:u<1?.13*Math.sin(Math.PI*clamp(u/.95,0,1)):-S.ln*smooth((u-1)/.5); tw=p.pump?S.tw*.4:S.tw*smooth(u); }
  else if(p.passW) ln=.035; else if(m.hp&&m.hp.tr<.20) ln=m.hp.ty==='lob'?-.03:.10;   // he steps into a pass
  else if(p.catchT>0&&p.grab&&game.ball.holder===p&&!(p.y>.03)) ln=.07*Math.sin(Math.PI*clamp((game.time-p.grab.t)/.30,0,1));   // and gives with a catch
  else if(p.rc){ const b=rxTrunk(p); if(b){ ln=b[0]; tw=b[1]*(m.mir?-1:1); } }   // and a fist is pumped with the whole back
  const o=m.ht||(m.ht={a:0,b:0}); motFollow(o,'a',ln,20,dt); motFollow(o,'b',tw*(m.mir?-1:1),14,dt); if(Math.abs(o.a)>.002) for(const [f,l] of _lean) for(const i of l) Q[i].premultiply(_qa1.setFromAxisAngle(S_X,o.a*f)); if(Math.abs(o.b)>.002) for(const [f,l] of _wind) for(const i of l) Q[i].premultiply(_qa1.setFromAxisAngle(_up,o.b*f));
}

// ---------- the pump fake ----------
// Let go before he leaves the floor and it was only a fake: the ball goes up to the forehead, the knees stay bent, and it comes down again. Whoever goes for it is in the air for the next half second.
function pumpFake(p){
  if(p.pump||p.ftShot) return; p.meter=null; p.jumped=false; p.fade=false; const again=p.pfAt!==undefined&&game.time-p.pfAt<5&&game.time>=p.pfAt?(p.pfN||0)+1:0; p.pfN=again; p.pfAt=game.time; p.pump={t:Math.max(0,Math.min(.10,p.t-(p.shotW||0))),bit:false}; drain(p,1.2);
  for(const d of opponents(p)) if(!isUser(d)&&d.state==='idle'&&!(d.y>0)&&Math.hypot(d.x-p.x,d.z-p.z)<2.6){ d.contestT=-1; d.handUpT=Math.max(d.handUpT||0,.55); }   // whoever has not left the floor yet gets a hand up; who still goes for it is settled in hdBite
  floatText('假投',p.x,p.y+p.h+0.5,p.z,'#ffffff',15);
}
function hdFakeTick(p,dt){   // true: he is still at it, the shot itself does not go on
  const F=p.pump; if(!F) return false; const b=game.ball; if(b.holder!==p||b.state==='dead'||p.fall>0){ p.pump=null; if(p.state==='shoot'&&!p.released){ p.state='idle'; p.t=0; } return true; }
  p.t+=dt; if(p.t<(p.shotW||0)) return true; F.t+=dt; if(!F.bit&&F.t>HD_FAKE.up*.75){ F.bit=true; hdBite(p); }
  if(F.t>=HD_FAKE_T||isUser(p)&&F.t>HD_FAKE.up+.10&&p.desire.mag>.6){ p.pump=null; p.state='idle'; p.t=0; p.sbWindow=.7; p.firstStep=.55; if(!isUser(p)){ p.mode='drive'; p.decT=.12; } }
  return true;
}
function hdBite(p){
  const thr=isThree(p.x,p.z), rate=thr?p.a.three:p.a.mid; for(const d of opponents(p)){ if(isUser(d)||d.state!=='idle'||d.y>0||d.fall>0||d.biteT>0||d.stumbleT>0||d.box||d.screenedT>0) continue; const dx=p.x-d.x, dz=p.z-d.z, l=Math.hypot(dx,dz)||1; if(l>2.3||l<.35) continue;
    let pr=.28+(rate-76)*.010-(d.a.def-77)*.008+(d.team===1?DIFF[game.diff].bite:0)-Math.max(0,l-1.5)*.25; pr*=Math.pow(.45,p.pfN||0); if(Math.random()>=clamp(pr,.03,.6)) continue;   // nobody falls for the same thing three times
    d.handUpT=0; doJump(d,'block',dx/l*.7,dz/l*.7); if(d.state==='jump'){ d.contestT=-1; floatText('骗起来了!',d.x,d.h+.5,d.z,'#7dffb0',16); if(p.team===0) game.cheer=Math.max(game.cheer||0,.7); break; } }
}
function hdAiFake(p){   // a computer player with a hand in his face: now and then he shows the ball first. true: he does
  if(p.sbWindow>0||game.shotClock<4||game.mode!=='game'||(p.pfAt!==undefined&&game.time-p.pfAt<6)) return false; const n=nearestOpp(p); if(!n.p||n.d>1.6||n.p.y>.05||Math.random()>=.14+(p.a.mid-75)*.003) return false;
  startJumper(p,false); pumpFake(p); return true;
}
