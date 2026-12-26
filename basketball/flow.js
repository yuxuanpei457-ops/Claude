// What makes the pictures come evenly, one like the other: the clock the game goes by, the rehearsal before the doors open, and a note of every picture that came late.
'use strict';

// ---------- the clock ----------
// The browser says when it woke us, on iOS rounded to a whole thousandth of a second, and now and then a little late; the screen shows the pictures at even intervals all the same. A game that moves by what the
// browser says walks everybody a little too far in one picture and too little in the next. So time goes on by whole intervals of the screen, and what is left over is made up for so slowly that nobody sees it.
const FLOW={off:0,raw:0,n:0,ms:0,late:0,own:0,worst:0,skip:0,last:null};
function flowDt(ms){   // ms: since the last picture, as the browser says. Gives back the seconds the game goes on. off: how far the game is behind the browser's clock, raw: pictures for which the screen did not keep to the beat we know
  const T=PACE.screen, n=Math.max(1,Math.round(ms/T)), e=ms-n*T; if(FLOW.raw>0||!(ms>0)||ms>120||Math.abs(e)>Math.max(3,T*.2)){ if(FLOW.raw>0) FLOW.raw--; if(ms>120) FLOW.off=0; const c=clamp(FLOW.off,-ms*.1,ms*.1)||0; FLOW.off-=c; return Math.max(0,ms+c)/1000||0; }
  FLOW.off+=e; if(Math.abs(FLOW.off)>T*1.1) FLOW.raw=300; const c=clamp(FLOW.off*.05,-T*.03,T*.03); FLOW.off-=c; return Math.max(0,n*T+c)/1000;
}

// ---------- pictures that came late ----------
// A game is smooth when no picture is late, not when there are many on average. This is counted for the game that is on and for the last one, and the settings show it (gfxInfo).
function flowNew(){ if(FLOW.n>600) FLOW.last={n:FLOW.n,ms:FLOW.ms,late:FLOW.late,own:FLOW.own,worst:FLOW.worst}; FLOW.n=FLOW.ms=FLOW.late=FLOW.own=FLOW.worst=0; FLOW.skip=30; }
function flowNote(ms,js){   // one picture of a running game: ms after the last one, js of them our own work
  if(!(ms>0)||ms>1500){ FLOW.skip=3; return; } if(FLOW.skip>0){ FLOW.skip--; return; } const goal=paceGoal(); FLOW.n++; FLOW.ms+=ms; if(ms>goal*1.55){ FLOW.late++; if(js>goal*.9) FLOW.own++; if(ms>FLOW.worst) FLOW.worst=ms; }
}
function flowInfo(){
  const f=(o,t)=>o&&o.n>300?`${t}：平均每秒 ${Math.round(o.n*1000/o.ms)} 帧，晚到的画面 ${o.late} 次（每分钟 ${(o.late/(o.ms/60000)).toFixed(1)} 次，其中计算太慢 ${o.own} 次），最久的一次 ${Math.round(o.worst)} 毫秒`:''; return [f(FLOW,'这一场'),f(FLOW.last,'上一场')].filter(Boolean).join('。');
}

// ---------- a blow is felt ----------
// A dunk, a ball swatted away, two bodies that crash: for the blink of an eye the game goes slower and the picture gives a start. So the eye has the time to see the blow, and the blow has its weight.
// flowHit(k): k from 0 (nothing) to 1 (the hardest there is). slow: how fast the game still goes at the hardest one, hold and back: for how long, and how long it takes to pick up again (s, on your watch); rest: not again before (s); cam: how much of it the camera feels (camBump in cam.js), s: how fast the game goes just now. x, z: where it happens, dx, dz: which way the blow goes (without them straight down)
const HIT={on:true,k:0,t:9,at:-9,slow:.22,hold:.050,back:.150,rest:.45,cam:1.15,s:1};
function flowHit(k,x,z,dx,dz){
  k=clamp(k||0,0,1); if(!HIT.on||k<.08||game.mode!=='game'&&game.mode!=='practice') return; camBump(k*HIT.cam,x,z,dx,dz); if(HIT.t<HIT.hold+HIT.back&&k<=HIT.k||HIT.t<HIT.rest&&k<HIT.k*1.3) return;
  const u=game.auto?null:game.user; if(u&&(u.state==='shoot'||u.state==='layup')&&!u.released) return; HIT.k=k; HIT.t=0;   // while you time a shot of your own the clock is not touched
}
const flowRest=t=>{ if(HIT.t) return t; HIT.t=1e-6; return t*(1-HIT.k*(1-HIT.slow)); };   // t: what is left of a picture after a step of the game. When the blow has fallen in that step the rest goes slowly as well: the next thing one sees is the hand on the ball, not the ball a foot away from it
function flowSlow(dt){ const H=HIT; if(!(H.t<H.rest+1)) return H.s=1; const u=H.t; H.t+=dt; return H.s=u<H.hold?1-H.k*(1-H.slow):u<H.hold+H.back?1-H.k*(1-H.slow)*(1-smooth((u-H.hold)/H.back)):1; }   // dt: seconds on your watch since the last picture; gives back how fast the game goes on

// ---------- when nobody would notice ----------
// To know how long the graphics chip needs, the game has to wait for it, and a new size of the picture has to be made ready: both cost a picture. That is done while the ball is dead or in the first moments after a cut, never in the middle of an attack.
function flowQuiet(){ return game.mode!=='game'&&game.mode!=='practice'||game.dead>.15||!!game.qBreak||PACE.view.n<3; }

// ---------- the rehearsal ----------
// The first seconds of a game used to stutter: every piece of code ran for the first time, programs for the graphics chip were translated at the moment they were needed, pictures were sent to it one by one when
// somebody first wore them. So, as soon as the people are here and while the menu is still showing the empty hall, a short game is played behind the curtain: everything there is gets drawn once, a few attacks are
// run through, and the chip is timed, so that the first game begins at the right level. It takes a slice of every picture of the menu; if the player already wants to start, it hurries.
const RH={it:null,k:0,live:false,done:false,quick:false,at:0,wait:0};
RH.done=new URLSearchParams(location.search).has('auto')&&!new URLSearchParams(location.search).has('warm');   // the test scripts start games by themselves
function rhTextures(root){   // every picture the materials below root use
  const S=new Set(), put=t=>{ const i=t&&t.isTexture&&t.version>0&&t.image; if(i&&(i.data||i.width>0)) S.add(t); };
  root.traverse(o=>{ for(const m of [].concat(o.material||[])){ for(const k in m) put(m[k]); for(const U of [m.uniforms,m.userData&&m.userData.shader&&m.userData.shader.uniforms]) for(const k in U||{}) if(U[k]) put(U[k].value); } }); return [...S];
}
function rhShown(root){   // one thing for each kind of surface in each of the passes: what is drawn with the same program is not needed twice
  const at=new Map(); root.traverse(o=>{ if(!(o.isMesh||o.isLine||o.isPoints||o.isSprite)||!o.material) return; for(const m of [].concat(o.material)){ const k=[m.uuid,o.type,o.isInstancedMesh?1:0,o.layers.mask,m.transparent?1:0,o.castShadow?1:0].join(); if(!at.has(k)) at.set(k,o); } }); return [...new Set(at.values())];
}
function rhPicture(L,near){   // a picture of these things alone, wherever they are, hidden or not
  const U=[], S=new Set(L); for(const o of L) for(let p=o.parent;p;p=p.parent) S.add(p);
  scene.traverse(o=>{ const v=S.has(o)||!!o.isLight; if(o!==scene&&o.visible!==v){ const w=o.visible; U.push(()=>{ o.visible=w; }); o.visible=v; } if(!v) return; if(o.frustumCulled){ U.push(()=>{ o.frustumCulled=true; }); o.frustumCulled=false; } const g=o.geometry; if(!g) return;
    if(o.isInstancedMesh){ if(!(o.count>0)){ const c=o.count; U.push(()=>{ o.count=c; }); o.count=1; } } else if(g.isInstancedBufferGeometry&&!(g.instanceCount>0)){ const c=g.instanceCount; U.push(()=>{ g.instanceCount=c; }); g.instanceCount=1; } });
  const soft=GFX.soft, n=GFX.near, hn=humNear; humNear=()=>{}; if(near){ GFX.soft=6; GFX.near=.1; } try{ gfxRender(renderer,scene,camera3,0,7); } finally{ humNear=hn; for(let i=U.length;i--;) U[i](); GFX.soft=soft; GFX.near=n; }
}
function* rhWork(){
  const keys=Object.keys(HUM.ch).filter(k=>HUM.ch[k].ready), shown=(a,b,i,n)=>{ RH.k=lerp(a,b,i/n); };
  for(let i=0;i<keys.length;i++){ const C=HUM.ch[keys[i]]; for(const l of [1,2]){ castGeo(C,l); shown(0,.12,i,keys.length); yield; } if(C.geo.body){ fineTopo(C.geo.body,C.M.index); yield; } }
  RH.on=true; RH.auto=game.auto; rhIn(); newGame('full'); game.auto=true; yield;
  for(let i=0;i<4;i++){ rhPlay(1); yield; }
  { const T=rhTextures(scene); for(let i=0;i<T.length;i++){ renderer.initTexture(T[i]); shown(.12,.38,i,T.length); yield; } }
  { const s=new THREE.Scene(), m=new THREE.MeshBasicMaterial({colorWrite:false,depthTest:false,depthWrite:false}), o=new THREE.Mesh(new THREE.BufferGeometry(),m), G=[]; o.frustumCulled=false; s.add(o); for(const k of keys){ const C=HUM.ch[k]; for(const n in C.geo) for(const g of C.geo[n].lod||[C.geo[n]]) G.push(g); for(const g of C.cast||[]) if(g) G.push(g); }
    for(let i=0;i<G.length;i++){ o.geometry=G[i]; const t=renderer.getRenderTarget(); renderer.setRenderTarget(GFX.rt.none||null); renderer.render(s,camera3); renderer.setRenderTarget(t); shown(.38,.48,i,G.length); if(i%6===5) yield; } m.dispose(); }
  { const L=rhShown(scene), n=Math.ceil(L.length/14); for(let i=0;i<n;i++){ rhPicture(L.slice(i*14,i*14+14),false); shown(.48,.59,i,n); yield; } rhPicture(L.slice(0,14),true); yield;
    const F=L.filter(o=>o.material.userData&&o.material.userData.far); for(let i=0;i<F.length;i+=7){ HUM.far=2; try{ rhPicture(F.slice(i,i+7),false); }finally{ HUM.far=true; } shown(.59,.62,i,F.length); yield; } }   // people once more, as the camera of the game sees them (humSet): they have programs of their own for that
  for(const [mode,ff,n,a,b] of [['full',9,90,.62,.80],['game3',1,110,.80,.94]]){ rhIn(); newGame(mode); game.auto=true; for(let i=0;i<ff*2;i++){ for(let k=0;k<60;k++){ snapPrev(); update(1/120); } yield; }   // straight to where something happens
    for(let i=0;i<n;i++){ rhPlay(4); if(i%7===0) drawHUD(); if(i%18===3) rhDraw(); shown(a,b,i,n); yield; }
    for(let i=0;i<18;i++){ const P=game.players.filter(p=>p.mo&&p.rig&&!(p.y>.02)&&!(p.fall>0)), p=P[i%P.length]; if(p) (i%3===2?startDunk:startLayup)(p); if(i%2) yield; } }   // and up to the ring from wherever they are: the way he looks for his last steps (gaitLast) has been gone often enough by the time the first one goes up in a game
  rhIn(); newGame('full'); game.auto=true; for(let i=0;i<12;i++) rhPlay(2); yield;
  yield* cityWarm();   // the town outside (city.js)
  const G=[], s=GFX.scale; for(let i=0;i<7;i++){ RH.k=.94+i*.01; GFX.scale=1; rhPlay(2); gfxWait(renderer); rhDraw(); const b=performance.now(); gfxWait(renderer); if(i>1) G.push(performance.now()-b); GFX.scale=s; yield; }   // the chip is timed here and not in the first attack
  G.sort((a,b)=>a-b); paceBegin(renderer,G[1]/GFX_TIERS[GFX.tier].cost);
}
function rhPlay(k){ for(let i=0;i<k;i++){ snapPrev(); update(1/120); } interp(1); const d=Math.min(.04,k/120); updateCamera(d); syncScene(d); rpRecord(); }
function rhDraw(){ gfxRender(renderer,scene,camera3,camS.fx*.6,camS.fz); }
function rhIn(){ BR.use=false; SND.on=false; RP.use=false; CUT.use=false; }   // no word to the coach, no sound, no replay
function rhMen(v){ for(const p of game.players.concat(game.refs||[],game.bench?game.bench[0].concat(game.bench[1]):[])) if(p.rig) p.rig.g.visible=v&&p.onCourt!==false; ballMesh.visible=v; }
function rhStep(){   // once a picture in the menu, before the menu itself is drawn. true: the rehearsal is over
  if(RH.done) return true; if(HUM.failed){ RH.done=true; return true; } if(!HUM.ready) return false; const now=performance.now(); if(!FANS.ready&&(RH.wait||(RH.wait=now))&&now-RH.wait<6000&&!RH.it) return false;   // the people in the stands come a moment later
  const keep=[BR.use,SND.on,RP.use,CUT.use], full=()=>{ RH.done=true; RH.k=1; }; if(!RH.it) RH.it=rhWork();
  try{ if(RH.on){ rhIn(); game.mode='game'; rhMen(true); } const room=startWant?90:11; do{ if(RH.it.next().done){ full(); break; } } while(performance.now()-now<room); }catch(e){ console.error(e); full(); }
  [BR.use,SND.on,RP.use,CUT.use]=keep; if(RH.on){ game.mode='menu'; rhMen(false); marksHide(); if(RH.done){ rpClear(); floats.length=0; game.banner=null; game.auto=RH.auto; } } return RH.done;
}

// ---------- nothing on a body is ever flung about ----------
// Many hands move a trunk here: the captured piece, the stride, the lean into a turn, the ball, the man he bumps into. Each is smooth by itself, but one that starts or stops all at once goes through the
// whole body as a jerk. The captured people hardly ever turn their hips, spine or head harder than some 70 to 120 rad/s2, or shift their hips harder than 35 m/s2. So this is the last word on every picture:
// what asks for less passes untouched, what asks for more is caught up with as fast as a real body could.
const FLT={jump:[8,12,.75,4.5], on:true,soft:13,rise:17,leap:3.4,sink:[45,28,16,11],jerk:.02,shift:14,step:8,beat:14,turn:60,head:90,hip:32,up:42,more:3,deep:.07,sit:6,fade:12,far:[.7,.6,.5,.45,.45,.45],yaw:[120,75,230],shot:[9.5,130]};   // jump: a man who goes up turns on the floor at most this fast (rad/s) and follows this closely, then turns on in the air by at most so much (rad), so fast (rad/s); yaw: how hard he may turn round (rad/s2): the man you control, the others, in a pass or a finish; shot: how fast he squares up to the basket for a jump shot, and how hard (rad/s, rad/s2)
const _flA=new THREE.Quaternion(), _flB=new THREE.Quaternion(), _flY=new THREE.Quaternion(), _flI=new THREE.Quaternion(), _fl1=new THREE.Vector3(), _fl2=new THREE.Vector3(), _fl3=new THREE.Vector3(), _flUp=new THREE.Vector3(0,1,0);
const flowFade=(o,v,dt)=>{ const W=FLT.fade, e=Math.exp(-W*dt), one=k=>{ const j=v[k]+W*o[k]; o[k]=(o[k]+j*dt)*e; v[k]=(v[k]-W*j*dt)*e; }; one('x'); one('y'); one('z'); };
function flowTurn(K,R,A,dt,free,far){   // R: where it wants to be, in the world. K.d: where it is drawn, K.w: how fast it turns there, K.r: where it wanted to be last time. Leaves in R what is drawn
  if(!K.d){ K.d=R.clone(); K.r=R.clone(); K.w=new THREE.Vector3(); return; } if(!(dt>0)){ if(!free) R.copy(K.d); return; }
  if(free===2){ K.d.copy(R); K.r.copy(R); K.w.set(0,0,0); if(K.a) K.a.set(0,0,0); K.o=null; return; }
  if(FLT.soft&&free){ const w=K.w, v=rotLog(_flB.copy(R).multiply(_flI.copy(K.r).invert()),_fl3).multiplyScalar(1/dt); if(!K.o){ K.o=rotLog(_flB.copy(K.d).multiply(_flI.copy(K.r).invert()),new THREE.Vector3()); K.v=w.clone().sub(v); if(K.v.length()>6) K.v.setLength(6); if(K.a) K.a.set(0,0,0); } flowFade(K.o,K.v,dt); K.r.copy(R); _flI.copy(K.d); K.d.copy(R).premultiply(rotExp(K.o.x,K.o.y,K.o.z,_flB)); rotLog(_flB.copy(K.d).multiply(_flI.invert()),w).multiplyScalar(1/dt); if(w.length()>25) w.setLength(25); R.copy(K.d); return; } K.o=null;
  if(FLT.soft&&!free){   // what the body does faster than some six times a second is no movement of a man, only a jerk of the machine: people who measure how others walk leave it out in the same way. Steady turns come through without any delay
    const W=FLT.soft, w=K.w, vt=rotLog(_flB.copy(R).multiply(_flI.copy(K.r).invert()),_fl3).multiplyScalar(1/dt), e=rotLog(_flB.copy(K.d).multiply(_flI.copy(K.r).invert()),_fl1); K.r.copy(R); { const l=vt.length(); if(l>18) vt.multiplyScalar(18/l); }
    const j=_fl2.copy(w).sub(vt).addScaledVector(e,W), k=Math.exp(-W*dt); j.multiplyScalar(-W*dt).add(w).sub(vt).multiplyScalar(k).add(vt).sub(w).multiplyScalar(1/dt); const a=K.a||(K.a=new THREE.Vector3()); a.lerp(j,1-Math.exp(-dt/FLT.jerk)); { const l=a.length(), g=e.length(), m=A*(1+FLT.more*smooth(g/far-.2)); if(l>m) a.multiplyScalar(m/l); } w.addScaledVector(a,dt); _flI.copy(K.d); K.d.premultiply(rotExp(w.x*dt,w.y*dt,w.z*dt,_flB)).normalize();
    const g=K.d.angleTo(R); if(g>far){ K.d.slerp(R,(1-far/g)*(1-Math.exp(-30*dt))); rotLog(_flB.copy(K.d).multiply(_flI.invert()),w).multiplyScalar(1/dt); } R.copy(K.d); return; }
  const w=K.w, e=rotLog(_flB.copy(R).multiply(_flI.copy(K.d).invert()),_fl1), q=_fl2.copy(e).multiplyScalar(1/dt); if(free||q.distanceTo(w)<=A*dt){ w.copy(q); K.d.copy(R); K.r.copy(R); if(free&&w.length()>25) w.setLength(25); return; }
  const vt=rotLog(_flB.copy(R).multiply(_flI.copy(K.r).invert()),_fl3).multiplyScalar(1/dt); K.r.copy(R); { const l=vt.length(); if(l>18) vt.multiplyScalar(18/l); } e.addScaledVector(vt,-dt); const l=e.length(); A*=1+FLT.more*smooth(l/far-.2); if(l>1e-6) vt.addScaledVector(e,Math.min(1/dt,Math.sqrt(1.4*A/l)));   // the further behind, the harder: hips and chest never come apart
  vt.sub(w); const n=vt.length(), m=A*dt; if(n>m) vt.multiplyScalar(m/n); w.add(vt); _flI.copy(K.d); K.d.premultiply(rotExp(w.x*dt,w.y*dt,w.z*dt,_flB)).normalize();
  const g=K.d.angleTo(R); if(g>far){ K.d.slerp(R,1-far/g); rotLog(_flB.copy(K.d).multiply(_flI.invert()),w).multiplyScalar(1/dt); } R.copy(K.d);
}
function flowTrunk(p,m,Q,hip,px,pz,yaw,dt,put){
  if(!FLT.on) return; const S=m.fs||(m.fs={k:Array.from({length:6},()=>({})),x:0,z:0,vx:0,vz:0,tx:0,tz:0,t:-9,flip:!!game.flip}), late=!(game.time-S.t<.12)||game.time<S.t; S.t=game.time;
  if(S.flip!==!!game.flip){ S.flip=!!game.flip; S.off=true; } const free=put||late||S.off?2:p.fall>0||p.hang>0||blkSwing(p)?1:0; if(dt>0) S.off=false; S.free=free; _flY.setFromAxisAngle(_flUp,yaw); const c=Math.cos(yaw), s=Math.sin(yaw);
  for(let j=0;j<4;j++){ const R=_flA.copy(_flY).multiply(Q[j]); if(j===3) _fl4.copy(Q[3]).invert(); flowTurn(S.k[j],R,FLT.turn,dt,free,FLT.far[j]); Q[j].copy(_flI.copy(_flY).invert()).multiply(R); }
  _fl4.premultiply(Q[3]); for(let j=6;j<14;j++) Q[j].premultiply(_fl4);   // the arms hang on the chest
  // where the hips are over the floor
  const X=px+hip.x*c+hip.z*s, Z=pz-hip.x*s+hip.z*c; if(free===2||!(dt>0)&&S.tx===0&&S.tz===0){ S.o=null; S.x=S.tx=X; S.z=S.tz=Z; S.vx=p.gr?p.gr.vx:p.vx; S.vz=p.gr?p.gr.vz:p.vz; return; }
  if(dt>0){ if(free){ const x0=S.x, z0=S.z; if(!S.o){ S.o={x:S.x-S.tx,y:0,z:S.z-S.tz}; S.v={x:clamp(S.vx-(X-S.tx)/dt,-2,2),y:0,z:clamp(S.vz-(Z-S.tz)/dt,-2,2)}; } flowFade(S.o,S.v,dt); S.x=X+S.o.x; S.z=Z+S.o.z; S.vx=(S.x-x0)/dt; S.vz=(S.z-z0)/dt; S.ax=S.az=0; S.tx=X; S.tz=Z; }
    else { S.o=null; const W=FLT.shift, k=Math.exp(-W*dt), g=p.gr, one=(q,v,t,to,w)=>{ const vt=clamp((to-t)/dt,-14,14), j=v-vt+W*(q-t); return (vt+k*(v-vt-j*W*dt)-v)/dt+(w||0); }; let ax=one(S.x,S.vx,S.tx,X,g&&g.ax), az=one(S.z,S.vz,S.tz,Z,g&&g.az); const n=Math.hypot(ax,az), A=FLT.hip*(1+FLT.more*smooth(Math.hypot(S.x-S.tx,S.z-S.tz)/.07-.4)); if(n>A){ ax*=A/n; az*=A/n; } const q=1-Math.exp(-dt/FLT.jerk); S.ax=(S.ax||0)+(ax-(S.ax||0))*q; S.az=(S.az||0)+(az-(S.az||0))*q; const x0=S.x, z0=S.z; S.vx+=S.ax*dt; S.vz+=S.az*dt; S.x+=S.vx*dt; S.z+=S.vz*dt;
      const dx=S.x-X, dz=S.z-Z, d=Math.hypot(dx,dz); if(d>.07){ const f=(d-.07)/d*(1-Math.exp(-30*dt)); S.x-=dx*f; S.z-=dz*f; S.vx=(S.x-x0)/dt; S.vz=(S.z-z0)/dt; } } S.tx=X; S.tz=Z; }
  const x=S.x-px, z=S.z-pz; hip.x=x*c-z*s; hip.z=x*s+z*c;
}
// The trunk of a man who guards somebody, dribbles on the spot or walks is quiet, the legs work under it: captured guards carry the chest within three degrees while they push themselves about with twice the pull of the earth. The pictures the
// pose is made of, and the lean that goes with every push, change several times a second. Of these quick changes only a part gets through [how much, how fast the slow part follows (per second)]; whoever really starts to run, or throws himself into a move, gets all of it
const STEADY={on:true, G:[.30,3.2], D:[.42,3.4], N:[.50,3.6], v:{D:[1.6,1.6],N:[2.2,1.6]}, push:[5,5], run:.72, turn:[4.5,4.5], k:[14,5], hip:.06, bow:[.50,.17]};   // run: how much of it a man keeps who runs evenly; all of it while his speed or his way changes by more than turn (m/s2). bow: a guard's chest is up, his seat is down: from here on (rad) he bends forward less and less, and never by more than so much further
function flowSteady(p,m,Q,hip,h,dt,air){
  if(!STEADY.on||!FLT.on) return; const u=_flU.set(0,1,0).applyQuaternion(Q[3]), l=Math.hypot(u.x,u.z), a=Math.atan2(l,u.y), X=l>1e-4?u.x/l*a:0, Z0=l>1e-4?u.z/l*a:0, now=game.time; let S=m.sty, Z=Z0;
  if(!S||!(now-S.t<.12)||now<S.t||p.put) S=m.sty={x:X,z:Z,k:1,t:now}; S.t=now;
  const g=m.g==='G'||m.g==='D'?m.g:'N', on=!air&&p.state==='idle'&&!m.act&&!(p.fall>0)&&!(p.hang>0)&&!p.ref, V=Math.hypot(p.vx,p.vz), c=STEADY[g]; let k=1;
  if(on){ k=c[0]; if(g!=='G'){ const n=STEADY.v[g], A=Math.hypot(p.pax||0,p.paz||0), f=p.desire.mag>.3?((p.pax||0)*p.desire.x+(p.paz||0)*p.desire.z):0, r=smooth((V-n[0])/n[1]); k=lerp(lerp(k,STEADY.run,r),1,Math.max(r*smooth((A-STEADY.turn[0])/STEADY.turn[1]),A>1?smooth((f-STEADY.push[0])/STEADY.push[1]):0)); } }
  if(S.g===undefined) S.g=0; motFollow(S,'g',on&&g==='G'?1:0,6,dt); { const [b,q]=STEADY.bow, e=Z-b; if(e>0&&S.g>.003) Z-=(e-q*(1-Math.exp(-e/q)))*S.g; }
  motFollow(S,'k',k,k>S.k?STEADY.k[0]:STEADY.k[1],dt); motFollow(S,'x',X,c[1],dt); motFollow(S,'z',Z,c[1],dt);
  const f=1-S.k, x=(S.x-X)*f, z=(S.z-Z)*f+Z-Z0, d=Math.hypot(x,z); if(d<.002) return; _flU.set(z/d,0,-x/d); for(const [w,L] of _lean) for(const i of L) Q[i].premultiply(_flQ.setFromAxisAngle(_flU,d*w)); hip.y+=(a-Math.hypot(X+x,Z0+z))*STEADY.hip*h;
}
const _flU=new THREE.Vector3(), _flQ=new THREE.Quaternion();
const _fl4=new THREE.Quaternion();
// The clock of the steps may hurry (a quick short step, a foot that has to come down now) or skip, and the legs change with every change of his speed and direction at once. Hips, trunk, head and arms are heavier: they have a clock, a speed and a direction of their own, which run after those of the legs, evenly
function flowStride(G,dt,put){ if(!G||!G.on){ if(G) G.ub=undefined; return; } const u=G.ph-(G.dl||0);
  if(G.ub===undefined||put||!(G.A>.02)||!FLT.on){ G.ub=G.uo=u; G.ur=G.mv?1/G.T:0; G.Db=G.Dd=G.D; G.vb=G.v; G.pb=G.psi; if(G.fv) G.fv.vb=G.fv.pb=G.fv.Db=G.fv.Dd=0; return; } if(!(dt>0)) return; motFollow(G,'Dd',G.D,24,dt);   // Dd: how long a foot stays down, as the legs are drawn: when he sets off all at once, the heel comes up in a tenth of a second, not from one picture to the next
 
  let d=u-G.uo, e=u-G.ub; d-=Math.round(d); e-=Math.round(e); G.uo=u; const w=FLT.step, n=1/gaitTab(GAIT_T[G.k],G.vb), a=w*w*e+2*w*(Math.min(d/dt,1.3*n)-G.ur); G.ur=clamp(G.ur+clamp(a,-FLT.beat,FLT.beat)*dt,0,Math.max(G.ur-FLT.beat*dt,1.45*n)); G.ub+=G.ur*dt; if(G.ub>1e3) G.ub-=1e3; motFollow(G,'Db',G.D,6,dt); motFollow(G,'vb',G.v,9,dt); motFollow(G,'pb',G.psi,8,dt); }
function flowUp(p,m,q,py,need,soon,h,dt,put,hard){   // the same for their height: a crouch, a landing, the push off the floor. q: the place of the hips in the body's frame, py: how high he is in the air; need: how much lower they have to go for both feet to reach the floor, soon: and in a moment. Gives back how much lower they are now
  const S=m.fs, D=m.dn||(m.dn={u:0,d:0,f:0}), Y=py+q.y; need=Math.min(need,.12*h); soon=Math.min(soon,.12*h); if(put||S&&S.free===2){ D.f=soon; D.u=D.d=Math.max(need,soon); if(D.fv) D.fv.d=D.fv.f=0; }
  let d=0; if(FLT.on&&S){ if(S.free===2||S.ty===undefined){ S.y=S.ty=Y; S.vy=S.ay=0; S.oy=null; }
    else if(dt>0){ const gd=S.gd; S.gd=py>.02?1:gd===1?2:0; if(S.free&&(p.fall>0||p.hang>0)){ const y0=S.y;   // gd: he touches down in this picture (1) or did in the last one (2): the floor stops the man, not the hips, and those come down on his knees even when he goes on to fall
      if(!S.oy||gd===2||gd===1&&!(py>.02)){ S.oy={x:0,y:S.y-S.ty,z:0}; S.ov={x:0,y:clamp(S.vy-(Y-S.ty)/dt,-3,3),z:0}; } flowFade(S.oy,S.ov,dt); S.y=Y+S.oy.y; S.vy=(S.y-y0)/dt; S.ay=0; S.ty=Y; } else { S.oy=null; if(py>.02) S.dn=0; else if(S.dn===0) S.dn=Math.max(0,-S.vy); else if(S.dn>0) S.dn=Math.max(0,S.dn-dt*14); const hd=smooth(((S.dn||0)-3.7)/1.5), W=lerp(FLT.rise,25,hd), vt=clamp((Y-S.ty)/dt,-9,FLT.leap), e=S.y-S.ty, k=Math.exp(-W*dt), j=S.vy-vt+W*e, a=(vt+k*(S.vy-vt-j*W*dt)-S.vy)/dt-(py>.02?9.81:0), A=lerp(FLT.up,78,hd); S.ay+=(clamp(a,-A,A)-S.ay)*(1-Math.exp(-dt/lerp(FLT.jerk,.012,hd))); S.vy+=S.ay*dt; S.y+=S.vy*dt;
        const d=S.y-Y, M=(d>0?.04:m.act&&m.act!=='load'?.20:.08)*h; if(Math.abs(d)>M){ const y=S.y-S.vy*dt; S.y=Y+Math.sign(d)*M; S.vy=(S.y-y)/dt; } } S.ty=Y; }
    d=S.y-Y; }
  // down for a foot that is far away, in good time and without a bump; what is still missing the heel makes up for
  if(dt>0) motFollow(D,'f',soon,22,dt); const to=clamp(Math.max(need,D.f)+d,0,.15*h); if(dt>0){ const up=to<D.u; D.u+=(to-D.u)*(1-Math.exp(-dt*(up?FLT.sink[2]:FLT.sink[0]))); motFollow(D,'d',D.u,to>D.d?FLT.sink[1]:FLT.sink[3],dt); const lo=Math.min(hard??need,.12*h)+d-.034*h; if(D.d<lo){ D.d+=(lo-D.d)*(1-Math.exp(-70*dt)); if(D.u<lo) D.u=lo; } if(D.d<0) D.d=0; }
  m.drop=D.d-d; q.y+=d-D.d;
  if(p.fall>0){ const c=.060*h, w=.022*h, u=(py+q.y-c)/w; if(u<4){ const e=w*(Math.log(1+Math.exp(u))-u); q.y+=e; d+=e; } }   // the captured man fell onto something soft. On this floor he sits on it, not in it
  if(S) S.h=py+q.y; return d;
}
function flowReach(m,i,dx,dz,left,yaw,fy,h){   // a step goes no further out than his leg reaches from the height the hips can be at when the foot comes down: he takes a shorter one, instead of dropping onto it. dx, dz: from the hips to the ball of the foot; gives back by how much that is too far
  const o=_fl3.set(0,0,0), J=m.hj, D=m.dn; if(!FLT.on||!J||!D||!(J.L>0)) return o; const x=dx-Math.sin(fy)*J.l-(i?-J.x:J.x)*Math.cos(yaw), z=dz-Math.cos(fy)*J.l+(i?-J.x:J.x)*Math.sin(yaw), n=Math.hypot(x,z), dn=Math.min(FLT.deep*h,Math.max(D.d,0)+FLT.sit*left*left), H=J.y[i]-dn-J.a, R=Math.sqrt(Math.max(.01,J.L*J.L-H*H)); if(n>R) o.set(x*(1-R/n),0,z*(1-R/n)); return o;
}
function flowHeel(L,o,H,mx,h){   // a foot that carries him and is just out of reach: he goes up on the ball of it
  const far=()=>L.an.distanceToSquared(H)>mx*mx; if(!far()) return; _flB.copy(L.q); _fl1.set(1,0,0).applyQuaternion(L.q); const ball=_fl2.copy(o).multiplyScalar(h).applyQuaternion(L.q).add(L.an), set=a=>{ L.q.copy(_flB).premultiply(_flI.setFromAxisAngle(_fl1,a)); L.an.copy(o).multiplyScalar(-h).applyQuaternion(L.q).add(ball); return far(); };
  let lo=0, hi=.45; if(set(hi)) return; for(let n=0;n<6;n++){ const c=(lo+hi)/2; if(set(c)) lo=c; else hi=c; } set(hi);
}
const PUSHL={a:.68,top:.985,up:.98,d:.05,off:.09,go:.965};   // a: from which stretch of the leg on the heel begins to come up; top: the longest a leg gets; up: how far a foot points down at most (rad); d: how far the hips have to be behind the captured jump for all of this to count; off: how high the foot is when it is the captured one again; go: how straight the leg is when the foot lets go of the floor
function flowPush(L,o,H,len,h,w,py,rt){   // he pushes himself off the floor: the knee opens first, and the straighter the leg gets the more of the way the heel makes, until he leaves the floor from his toes. By the clock alone the heel was up at once, the knee still bent, and the leg snapped straight in the air
  const f=_fl1.set(0,0,1).applyQuaternion(L.q), ball=_fl2.copy(o).multiplyScalar(h).applyQuaternion(L.q).add(L.an); w*=smooth((Math.hypot(f.x,f.z)-.10)/.35)*(1-smooth((ball.y+py-rt)/(PUSHL.off*h))); if(!(w>.01)) return; const yaw=Math.atan2(f.x,f.z), top=len*PUSHL.top; _flB.setFromAxisAngle(_flUp,yaw); _fl1.set(Math.cos(yaw),0,-Math.sin(yaw));
  const far=a=>{ _flI.setFromAxisAngle(_fl1,a).multiply(_flB); return _fl3.copy(o).multiplyScalar(-h).applyQuaternion(_flI).add(ball).distanceTo(H); }, u=far(0), x=(u/top-PUSHL.a)/(1-PUSHL.a); let a=0;
  if(x>0){ const g=top*(PUSHL.a+(1-PUSHL.a)*x/(1+x*x*x*x)**.25); if(far(PUSHL.up)>g) a=PUSHL.up; else { let lo=0, hi=PUSHL.up; for(let n=0;n<8;n++){ const c=(lo+hi)/2; if(far(c)>g) lo=c; else hi=c; } a=hi; } }
  _flI.setFromAxisAngle(_fl1,a).multiply(_flB); L.q.slerp(_flI,w); L.qt.slerp(_flB,w); L.an.copy(o).multiplyScalar(-h).applyQuaternion(L.q).add(ball);
}
function flowHead(p,m,Q,yaw,dt,put){ const S=m.fs; if(!FLT.on||!S) return; _flY.setFromAxisAngle(_flUp,yaw); for(let j=4;j<6;j++){ const R=_flA.copy(_flY).multiply(Q[j]); flowTurn(S.k[j],R,FLT.head,dt,S.free,FLT.far[j]); Q[j].copy(_flI.copy(_flY).invert()).multiply(R); } }
