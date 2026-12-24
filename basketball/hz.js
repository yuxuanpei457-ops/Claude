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
  const Z=HZ, t=performance.now(); clearTimeout(Z.id); Z.id=0; if(!hzLive()||Z.beat<12) return;
  if(!Z.ok) Z.ok=t+2e4; else if(Z.ok>0&&t>Z.ok){ Z.ok=-1; Z.d.open=0; hzSave(); }   // played for a while: the picture is there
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
  const Z=HZ, on=!!Z.d.on; if(!Z.can) return ''; if(Z.d.fell) return '“120 帧（试验）”连着两次刚打开就被关掉，已经自动停用，想再试可以重新点开。';
  if(on!==Z.on) return on?'“120 帧（试验）”已记下，退出游戏再打开就生效。':'“120 帧（试验）”已关，退出游戏再打开就恢复原来的画法。';
  return Z.on?Z.n>1?'“120 帧（试验）”开着，画面会稍微粗一点，也更耗电。屏幕有没有真的更顺，要靠你的眼睛判断；如果画面发黑或更卡，把它关掉就好。':'“120 帧（试验）”开着，但手机算不过来，这会儿先按每秒 60 帧画。':'';
}
// The two referees are posed for every other picture only, one for the even pictures and one for the odd ones. In between stands what is half-way between his last two poses, so he moves as evenly as everybody else, only one picture late. It saves a twelfth of the work of all bodies, and nobody looks that closely at a referee.
// far: whoever has been put somewhere else in the meantime (m) or turned round (rad) is not drawn half-way there
const REFH={on:true,far:.7,turn:.9};
function refPose(r,dt,i){
  const R=r.rig, M=R&&R.sk&&R.sk.boneMatrices; if(!M){ poseRig(r,dt); return; } const S=R.hf||(R.hf={k:i&1,t:0,on:false,a:new Float32Array(M.length),b:new Float32Array(M.length),x:0,y:0,z:0,w:0}), g=R.g;
  if(!REFH.on||!(dt>0)||game.mode!=='game'||game.jb||game.ball.holder===r||CUT.on||!g.visible){ poseRig(r,dt+S.t); S.t=0; S.on=false; return; }   // he tosses the ball up, or the camera stands in front of him
  S.t+=dt; if(S.on&&++S.k&1){ M.set(S.b); g.position.set(S.x,S.y,S.z); g.rotation.y=S.w; R.sk.dirty=true; return; }
  poseRig(r,S.t); S.t=0; const t=S.a; S.a=S.b; S.b=t; t.set(M); const x=g.position.x, y=g.position.y, z=g.position.z, w=g.rotation.y, d=angDiff(S.w,w);
  if(S.on&&Math.hypot(x-S.x,z-S.z)<REFH.far&&Math.abs(d)<REFH.turn){ const a=S.a; for(let j=0;j<M.length;j++) M[j]=(a[j]+t[j])*.5; g.position.set((x+S.x)/2,(y+S.y)/2,(z+S.z)/2); g.rotation.y=S.w+d/2; }
  S.x=x; S.y=y; S.z=z; S.w=w; S.on=true;
}
