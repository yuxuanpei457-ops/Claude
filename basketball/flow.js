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
  scene.traverse(o=>{ const v=S.has(o); if(o!==scene&&o.visible!==v){ const w=o.visible; U.push(()=>{ o.visible=w; }); o.visible=v; } if(!v) return; if(o.frustumCulled){ U.push(()=>{ o.frustumCulled=true; }); o.frustumCulled=false; } const g=o.geometry; if(!g) return;
    if(o.isInstancedMesh){ if(!(o.count>0)){ const c=o.count; U.push(()=>{ o.count=c; }); o.count=1; } } else if(g.isInstancedBufferGeometry&&!(g.instanceCount>0)){ const c=g.instanceCount; U.push(()=>{ g.instanceCount=c; }); g.instanceCount=1; } });
  const soft=GFX.soft, n=GFX.near; if(near){ GFX.soft=6; GFX.near=.1; } try{ gfxRender(renderer,scene,camera3,0,7); } finally{ for(let i=U.length;i--;) U[i](); GFX.soft=soft; GFX.near=n; }
}
function* rhWork(){
  const keys=Object.keys(HUM.ch).filter(k=>HUM.ch[k].ready), shown=(a,b,i,n)=>{ RH.k=lerp(a,b,i/n); };
  for(let i=0;i<keys.length;i++){ const C=HUM.ch[keys[i]]; for(const l of [1,2]){ castGeo(C,l); shown(0,.12,i,keys.length); yield; } if(C.geo.body){ fineTopo(C.geo.body,C.M.index); yield; } }
  RH.on=true; RH.auto=game.auto; rhIn(); newGame('full'); game.auto=true; yield;
  for(let i=0;i<4;i++){ rhPlay(1); yield; }
  { const T=rhTextures(scene); for(let i=0;i<T.length;i++){ renderer.initTexture(T[i]); shown(.12,.38,i,T.length); yield; } }
  { const s=new THREE.Scene(), m=new THREE.MeshBasicMaterial({colorWrite:false,depthTest:false,depthWrite:false}), o=new THREE.Mesh(new THREE.BufferGeometry(),m), G=[]; o.frustumCulled=false; s.add(o); for(const k of keys){ const C=HUM.ch[k]; for(const n in C.geo) for(const g of C.geo[n].lod||[C.geo[n]]) G.push(g); for(const g of C.cast||[]) if(g) G.push(g); }
    for(let i=0;i<G.length;i++){ o.geometry=G[i]; const t=renderer.getRenderTarget(); renderer.setRenderTarget(GFX.rt.none||null); renderer.render(s,camera3); renderer.setRenderTarget(t); shown(.38,.48,i,G.length); if(i%6===5) yield; } m.dispose(); }
  { const L=rhShown(scene), n=Math.ceil(L.length/14); for(let i=0;i<n;i++){ rhPicture(L.slice(i*14,i*14+14),false); shown(.48,.62,i,n); yield; } rhPicture(L.slice(0,14),true); yield; }
  for(const [mode,ff,n,a,b] of [['full',9,90,.62,.80],['game3',1,110,.80,.94]]){ rhIn(); newGame(mode); game.auto=true; for(let i=0;i<ff*2;i++){ for(let k=0;k<60;k++){ snapPrev(); update(1/120); } yield; }   // straight to where something happens
    for(let i=0;i<n;i++){ rhPlay(4); if(i%7===0) drawHUD(); if(i%18===3) rhDraw(); shown(a,b,i,n); yield; } }
  rhIn(); newGame('full'); game.auto=true; for(let i=0;i<12;i++) rhPlay(2); yield;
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
const FLT={on:true,turn:90,head:100,hip:32,more:2,far:[.7,.6,.5,.45,.45,.45],yaw:[120,75,230]};   // yaw: how hard he may turn round (rad/s2): the man you control, the others, in a shot or a pass
const _flA=new THREE.Quaternion(), _flB=new THREE.Quaternion(), _flY=new THREE.Quaternion(), _flI=new THREE.Quaternion(), _fl1=new THREE.Vector3(), _fl2=new THREE.Vector3(), _fl3=new THREE.Vector3(), _flUp=new THREE.Vector3(0,1,0);
function flowTurn(K,R,A,dt,free,far){   // R: where it wants to be, in the world. K.d: where it is drawn, K.w: how fast it turns there, K.r: where it wanted to be last time. Leaves in R what is drawn
  if(!K.d){ K.d=R.clone(); K.r=R.clone(); K.w=new THREE.Vector3(); return; } if(!(dt>0)){ if(!free) R.copy(K.d); return; }
  if(free===2){ K.d.copy(R); K.r.copy(R); K.w.set(0,0,0); return; }
  const w=K.w, e=rotLog(_flB.copy(R).multiply(_flI.copy(K.d).invert()),_fl1), q=_fl2.copy(e).multiplyScalar(1/dt); if(free||q.distanceTo(w)<=A*dt){ w.copy(q); K.d.copy(R); K.r.copy(R); if(free&&w.length()>25) w.setLength(25); return; }
  const vt=rotLog(_flB.copy(R).multiply(_flI.copy(K.r).invert()),_fl3).multiplyScalar(1/dt); K.r.copy(R); { const l=vt.length(); if(l>18) vt.multiplyScalar(18/l); } e.addScaledVector(vt,-dt); const l=e.length(); A*=1+FLT.more*smooth(l/far-.2); if(l>1e-6) vt.addScaledVector(e,Math.min(1/dt,Math.sqrt(1.4*A/l)));   // the further behind, the harder: hips and chest never come apart
  vt.sub(w); const n=vt.length(), m=A*dt; if(n>m) vt.multiplyScalar(m/n); w.add(vt); _flI.copy(K.d); K.d.premultiply(rotExp(w.x*dt,w.y*dt,w.z*dt,_flB)).normalize();
  const g=K.d.angleTo(R); if(g>far){ K.d.slerp(R,1-far/g); rotLog(_flB.copy(K.d).multiply(_flI.invert()),w).multiplyScalar(1/dt); } R.copy(K.d);
}
function flowTrunk(p,m,Q,hip,px,pz,yaw,dt,put){
  if(!FLT.on) return; const S=m.fs||(m.fs={k:Array.from({length:6},()=>({})),x:0,z:0,vx:0,vz:0,tx:0,tz:0,t:-9,flip:!!game.flip}), late=!(game.time-S.t<.12)||game.time<S.t; S.t=game.time;
  if(S.flip!==!!game.flip){ S.flip=!!game.flip; S.off=true; } const free=put||late||S.off?2:p.fall>0||p.hang>0?1:0; if(dt>0) S.off=false; S.free=free; _flY.setFromAxisAngle(_flUp,yaw); const c=Math.cos(yaw), s=Math.sin(yaw);
  for(let j=0;j<4;j++){ const R=_flA.copy(_flY).multiply(Q[j]); if(j===3) _fl4.copy(Q[3]).invert(); flowTurn(S.k[j],R,FLT.turn,dt,free,FLT.far[j]); Q[j].copy(_flI.copy(_flY).invert()).multiply(R); }
  _fl4.premultiply(Q[3]); for(let j=6;j<14;j++) Q[j].premultiply(_fl4);   // the arms hang on the chest
  // where the hips are over the floor
  const X=px+hip.x*c+hip.z*s, Z=pz-hip.x*s+hip.z*c; if(free===2||!(dt>0)&&S.tx===0&&S.tz===0){ S.x=S.tx=X; S.z=S.tz=Z; S.vx=p.gr?p.gr.vx:p.vx; S.vz=p.gr?p.gr.vz:p.vz; return; }
  if(dt>0){ const A=FLT.hip, qx=(X-S.x)/dt, qz=(Z-S.z)/dt; if(free||Math.hypot(qx-S.vx,qz-S.vz)<=A*dt){ S.vx=qx; S.vz=qz; S.x=X; S.z=Z; }
    else { let vx=(X-S.tx)/dt, vz=(Z-S.tz)/dt; const ex=S.tx-S.x, ez=S.tz-S.z, l=Math.hypot(ex,ez); if(l>1e-5){ const k=Math.min(1/dt,Math.sqrt(1.4*A/l)); vx+=ex*k; vz+=ez*k; } vx-=S.vx; vz-=S.vz; const n=Math.hypot(vx,vz), g=n>A*dt?A*dt/n:1; S.vx+=vx*g; S.vz+=vz*g; S.x+=S.vx*dt; S.z+=S.vz*dt; { const dx=S.x-X, dz=S.z-Z, d=Math.hypot(dx,dz); if(d>.07){ S.x=X+dx*.07/d; S.z=Z+dz*.07/d; } } } S.tx=X; S.tz=Z; }
  const x=S.x-px, z=S.z-pz; hip.x=x*c-z*s; hip.z=x*s+z*c;
}
const _fl4=new THREE.Quaternion();
function flowHead(p,m,Q,yaw,dt,put){ const S=m.fs; if(!FLT.on||!S) return; _flY.setFromAxisAngle(_flUp,yaw); for(let j=4;j<6;j++){ const R=_flA.copy(_flY).multiply(Q[j]); flowTurn(S.k[j],R,FLT.head,dt,S.free,FLT.far[j]); Q[j].copy(_flI.copy(_flY).invert()).multiply(R); } }
