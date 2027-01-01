// A hundred and twenty pictures a second on an iPhone: on trial, and off unless the player switches it on.
// iOS lets a page draw at most 60 times a second (30 when the phone saves power), whatever its screen can show. A canvas that has been handed over (transferControlToOffscreen) goes another way: each finished
// picture is sent to the screen by itself and does not wait for the page. So with the switch on the game draws on such a canvas, and once more halfway between two calls of the browser, woken by a timer.
// A canvas can only be handed over before anything is drawn on it, so the switch counts from the next start on. And only the player can tell whether it works: a page never learns what the screen has shown.
'use strict';
// can: this browser could do it, on: this time the canvas is handed over, d: what is kept (on: the switch, open: starts in a row that were over within seconds, fell: it was switched off because of them), cv: the canvas in the page, beat: ms between two calls of the browser,
// n: pictures for each of them now, id: the timer, a, b: ms the last picture of each kind took us, own: both together, smoothed, k: how many of them, fell: how often this phone could not keep up, rest: until when it is left at one, run: the thing that scrolls
const HZ={key:'cs3_hz',can:false,on:false,d:{},cv:null,beat:16.7,n:1,id:0,a:0,b:0,own:0,k:0,fell:0,rest:0,at:0,ok:0,run:null,runAt:0,up:false};
function hzSave(){ try{ localStorage.setItem(HZ.key,JSON.stringify(HZ.d)); }catch(_){} }
function hzTake(cv){   // the canvas the game is to draw on. Everywhere else the browser calls as often as the screen shows a picture, and there is nothing to gain
  const Z=HZ, A=navigator.userAgent; Z.cv=cv; Z.can=typeof cv.transferControlToOffscreen==='function'&&(/iP(hone|ad|od)/.test(A)||/Macintosh/.test(A)&&navigator.maxTouchPoints>1||new URLSearchParams(location.search).has('hz'));
  try{ Z.d=JSON.parse(localStorage.getItem(Z.key)||'{}')||{}; }catch(_){} if(!Z.can||!Z.d.on) return cv;
  if(Z.d.open>1){ Z.d={on:0,open:0,fell:1}; hzSave(); return cv; }   // twice in a row the game was closed again within seconds: a black picture, most likely
  Z.d.open=(Z.d.open||0)+1; hzSave();
  try{ const o=cv.transferControlToOffscreen(); Z.on=true; Z.n=2; PACE.screen=Z.beat/2; hzRun(); return o; }catch(_){ Z.d={on:0,open:0,fell:1}; hzSave(); return cv; }
}
function hzBack(){   // handed over, but nothing can be drawn on it: a fresh canvas in its place
  const Z=HZ, c=document.createElement('canvas'); c.id=Z.cv.id; Z.cv.replaceWith(c); Z.cv=c; Z.on=false; Z.n=1; PACE.screen=Z.beat; Z.d={on:0,open:0,fell:1}; hzSave(); return c;
}
function hzSize(w,h){ if(HZ.on){ HZ.cv.style.width=w+'px'; HZ.cv.style.height=h+'px'; } }
function hzBeat(s){ const Z=HZ; Z.beat=s; return Z.on&&Z.n>1&&s>12?s/2:Math.min(s,16.7); }   // s: ms between two calls of the browser. Gives back how long a picture stays on the screen
function hzLive(){ return (game.mode==='game'||game.mode==='practice')&&!game.paused&&H<=W&&!document.hidden; }
function hzNext(now,own){   // the browser has called at `now` and that picture is done (own: ms): is there room for one more?
  const Z=HZ, t=performance.now(); clearTimeout(Z.id); Z.id=0; if(!hzLive()) return;
  if(!Z.ok) Z.ok=t+2e4; else if(Z.ok>0&&t>Z.ok){ Z.ok=-1; Z.d.open=0; hzSave(); }   // played for a while: the picture is there
  if(Z.beat<12||GFX.fps===30||GFX.fps===60) return;
  if(Z.n<2){ if(t>Z.rest){ Z.n=2; Z.own=Z.k=0; PACE.screen=hzBeat(Z.beat); } return; }
  if(PACE.skip<=0){ Z.own+=(own+Z.b-Z.own)*(Z.k<20?.2:.04); Z.k++; } if(Z.k>90&&Z.own>Z.beat*.86){ Z.fell++; Z.n=1; Z.b=0; Z.rest=Z.fell>2?Infinity:t+15e3*Z.fell; PACE.screen=hzBeat(Z.beat); return; }   // sixty even pictures are better than ninety uneven ones
  if(t-Z.runAt>240){ Z.runAt=t; Z.up=!Z.up; Z.run.scrollTo({top:Z.up?6000:0,behavior:'smooth'}); }
  const at=now+Z.beat/2; if(t>at+Z.beat*.2){ Z.b=0; return; }
  Z.id=setTimeout(()=>{ Z.id=0; const b=performance.now(); Z.b=0; if(b>at+Z.beat*.3||!hzLive()||!paceTurn(at,true)) return; frameTry(at,true); Z.b=performance.now()-b; },Math.max(0,at-t));
}
function hzRun(){   // the screen of an iPhone goes back to 60 as soon as nothing scrolls. So something always does, too small to be seen
  const e=HZ.run=document.createElement('div'); e.setAttribute('aria-hidden','true'); e.style.cssText='position:fixed;left:0;top:0;width:2px;height:2px;overflow:scroll;opacity:.01;pointer-events:none'; e.innerHTML='<div style="width:1px;height:6100px"></div>'; document.body.prepend(e);
}
function hzSet(on){ HZ.d.on=on?1:0; HZ.d.open=0; HZ.d.fell=0; hzSave(); }
function hzInfo(){   // the line below the switch
  const Z=HZ, on=!!Z.d.on; if(!Z.can) return ''; if(Z.d.fell) return '“额外渲染（试验）”连着两次刚打开就被关掉，已经自动停用，想再试可以重新点开。';
  if(on!==Z.on) return on?'“额外渲染（试验）”已记下，退出游戏再打开就生效。':'“额外渲染（试验）”已关，退出游戏再打开就恢复原来的画法。';
  if(Z.on&&(GFX.fps===30||GFX.fps===60)) return '当前帧率档位已暂停额外渲染。';
  return Z.on?Z.n>1?'“额外渲染（试验）”开着，画面会稍微粗一点，也更耗电。屏幕有没有真的更顺，要靠你的眼睛判断；如果画面发黑或更卡，把它关掉就好。':'“额外渲染（试验）”开着，但手机算不过来，这会儿先按每秒 60 帧画。':'';
}
// Who has nothing to do with the play just then is posed for every other picture only, and so are the two referees: half of them for the even pictures, the others for the odd ones. In between stands what is half-way between the last two poses, so they move as
// evenly as everybody else, only one picture late (S.late: by how much just now, in pictures). Whoever comes into the play is posed for every picture again and makes up that picture within HALF.T seconds, so nothing jumps. In 5 against 5 six men in ten are out of
// the play at any moment, in 3 against 3 three in six: a quarter of the work of all bodies. What is drawn of such a man (the bone matrices, R.p66, R.q66, the place of the rig) is all from the same moment, and that is what the replay records.
// ball, man, rim, cam: in the play is who is nearer than this (m) to the ball, to another man, to the ring while the ball is free, to the camera; wait: so long out of it before he is posed less often (s); far, turn: whoever has been put somewhere else (m) or
// turned round (rad) in the meantime is not drawn half-way there
const HALF={on:true,ball:3,man:.9,rim:5.5,cam:6.5,wait:.25,T:.16,far:.7,turn:.9};
function halfOut(p){   // true: this player has nothing to do with the play just now
  const b=game.ball, m=p.mo; if(!m||m.act||isUser(p)||b.holder===p||p.state!=='idle'||p.fall>0||p.hang>0||p.y>.01||p.landT>0||p.box||p.pb||p.screenSet||p.catchT>0||p.passW||p.passAnim>0||p.biteT>0||p.gs||b.state==='jb'||b.state==='pass'&&b.passTo===p||motComing(p)) return false;
  let x=p.x-b.x, z=p.z-b.z; if(x*x+z*z<HALF.ball*HALF.ball) return false; if(!b.holder&&b.state!=='pass'&&b.state!=='dead'){ x=p.x-RIM.x; z=p.z-RIM.z; if(x*x+z*z<HALF.rim*HALF.rim) return false; }
  // Restore every pose before a fast cut or a steal reaches the ball.
  // The interpolation delay then fades while the player is still off the ball.
  if(b.state!=='dead'){
    const dx=x+(p.vx-b.vx)*HALF.T, dz=z+(p.vz-b.vz)*HALF.T;
    if(dx*dx+dz*dz<HALF.ball*HALF.ball) return false;
  }
  for(const o of game.players) if(o!==p){ x=o.x-p.x; z=o.z-p.z; if(x*x+z*z<HALF.man*HALF.man) return false;
    // Start full-rate work before a screen, hard cut or close-out arrives.
    if(x*x+z*z<12){ const dx=x+(o.vx-p.vx)*HALF.T, dz=z+(o.vz-p.vz)*HALF.T;
      if(dx*dx+dz*dz<HALF.man*HALF.man) return false; } }
  const e=camera3.matrixWorld.elements, g=p.rig.g.matrixWorld.elements, y=g[13]+1-e[13]; x=g[12]-e[12]; z=g[14]-e[14]; return x*x+y*y+z*z>HALF.cam*HALF.cam;
}
function halfKeep(R,t){ const P=R.p66, Q=R.q66; for(let i=0,o=0;i<66;i++){ const v=P[i], q=Q[i]; t[o++]=v.x; t[o++]=v.y; t[o++]=v.z; t[o++]=q._x; t[o++]=q._y; t[o++]=q._z; t[o++]=q._w; } }
function halfShow(R,b,a,u){   // what is drawn of him: the pose b, or so far (u) on the way back to the one before it (a)
  const P=R.p66, Q=R.q66; for(let i=0,o=0;i<66;i++,o+=7){ let x=b[o], y=b[o+1], z=b[o+2], qx=b[o+3], qy=b[o+4], qz=b[o+5], qw=b[o+6];
    if(u>0){ x+=(a[o]-x)*u; y+=(a[o+1]-y)*u; z+=(a[o+2]-z)*u; const s=a[o+3]*qx+a[o+4]*qy+a[o+5]*qz+a[o+6]*qw<0?-u:u, v=1-u; qx=qx*v+a[o+3]*s; qy=qy*v+a[o+4]*s; qz=qz*v+a[o+5]*s; qw=qw*v+a[o+6]*s; const l=1/Math.sqrt(qx*qx+qy*qy+qz*qz+qw*qw||1); qx*=l; qy*=l; qz*=l; qw*=l; }
    P[i].set(x,y,z); Q[i].set(qx,qy,qz,qw); }
}
function halfPose(o,dt,i,out){   // out: he has nothing to do with the play just now
  const R=o.rig, M=R&&R.sk&&R.sk.boneMatrices; if(!M||!R.p66){ poseRig(o,dt); return; } const g=R.g, S=R.hf||(R.hf={k:i&1,t:0,ok:false,mix:false,late:0,out:0,b:new Float32Array(M.length),pa:new Float32Array(462),pb:new Float32Array(462),x:0,y:0,z:0,w:0});
  if(S.mix){ halfShow(R,S.pb,null,0); R.head.position.copy(R.p66[9]); R.head.quaternion.copy(R.q66[9]); S.mix=false; }   // what was drawn half-way goes back to the pose itself
  if(o.put||!HALF.on||!(dt>0)||dt>.1||game.mode!=='game'||CUT.on||!g.visible){ poseRig(o,dt+S.t); S.t=0; S.ok=false; S.late=S.out=0; return; }   // also when the camera stands in front of him
  S.out=out?S.out+dt:0; S.late=S.out>=HALF.wait?Math.min(1,S.late+dt/HALF.T):Math.max(0,S.late-dt/HALF.T); S.t+=dt;
  if(S.late>=1&&S.ok&&++S.k&1){ M.set(S.b); g.position.set(S.x,S.y,S.z); g.rotation.y=S.w; R.sk.dirty=true; return; }   // not his picture: the last pose as it is, that is one picture late
  const T=S.t; poseRig(o,T); S.t=0; S.b.set(M); let t=S.pa; S.pa=S.pb; S.pb=t; halfKeep(R,t);
  const x=g.position.x, y=g.position.y, z=g.position.z, w=g.rotation.y, d=angDiff(S.w,w), u=S.ok&&S.late>0&&!o.put&&Math.hypot(x-S.x,z-S.z)<HALF.far&&Math.abs(d)<HALF.turn?Math.min(1,S.late*dt/T):0;   // u: so far back towards the pose before
  if(u>0){ g.position.set(x+(S.x-x)*u,y+(S.y-y)*u,z+(S.z-z)*u); g.rotation.y=w-d*u; halfShow(R,S.pb,S.pa,u);
    // Keep the skin in step with the interpolated joints that the replay
    // records. Mixing matrix coefficients thins a turning wrist or ankle.
    humMatrices(R,o.h); R.head.position.copy(R.p66[9]); R.head.quaternion.copy(R.q66[9]); S.mix=true; }
  S.x=x; S.y=y; S.z=z; S.w=w; S.ok=true;
}
function refPose(r,dt,i){ halfPose(r,dt,i,!(game.jb||game.ball.holder===r)); }   // a referee is out of the play unless he tosses the ball up
