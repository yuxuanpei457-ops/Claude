// The director. While the ball is dead a broadcast does not stay on the wide picture: it cuts to the man who scored, to the coach, the bench, the crowd, and back before play goes on.
// It only uses time in which nobody can do anything. Whoever touches the screen is back in the game at once. Otherwise the picture stays until the ball is in play again: the wipe (tvWipe) starts a third of
// a second before that and closes over it, so it is one change of picture and not two. CUT_BACK: no new picture begins later than that before the restart.
'use strict';
const CUT={on:false,shots:[],k:0,u:0,wait:0,star:null,key:'',to:null,q:1,kind:'',skip:false,long:false,soft:null,S:null,fx:0,fz:14,use:true,n:0,folk:0};
const CUT_BACK=.40;
const cutWorld=(x,z,o)=>{ o.x=game.flip?-x:x; o.z=game.flip?28-z:z; return o; };
function cutMen(v){ for(const p of game.players.concat(game.refs||[])) if(p.rig) p.rig.g.visible=v&&p.onCourt!==false; ballMesh.visible=v; CUT.men=v; }   // while the picture is about the people beside the court nobody walks through it
function cutFar(){ const p=CUT.star; if(p&&p.re) p.re.cam=null; CUT.star=null; }   // he need not play to the lens any longer
function cutOff(){ cutFar(); if(CUT.men===false) cutMen(true); if(CUT.on){ if(CUT.S&&CUT.S.town) $('endMenu').style.removeProperty('--d'); CUT.on=false; CUT.S=null; if(CUT.soft!==null) GFX.soft=CUT.soft; CUT.soft=null; document.body.classList.remove('cut'); } }
function cutSkip(){   // a touch: back to the game, and the time that was only added for the pictures is over too
  if(!CUT.shots.length||CUT.skip||game.mode!=='game') return; if(!CUT.on&&!CUT.long||CUT.kind==='end'&&game.time-CUT.t0<1.6) return;   /* not by the thumb that was still playing when the horn went */ CUT.skip=true; cutOff(); if(CUT.long) game.dead=Math.min(game.dead,CUT_BACK);
}
addEventListener('pointerdown',cutSkip,true);

// ---------- where the cameras stand ----------
function cutLater(p,t){   // where he will be in t seconds: everybody has a place he walks to while the ball is dead
  const E=RX.ev, s=p.re&&p.re.at||E&&E.spots&&!E.win&&E.spots.get(p), w=t-(p.re&&p.re.w||0)-(E&&E.s===p?.7:.2); if(!s||!(w>0)) return p; const dx=s.x-p.x, dz=s.z-p.z, d=Math.hypot(dx,dz), k=d>.05?Math.min(1,2*w/d):0; return {x:p.x+dx*k,z:p.z+dz*k};
}
function cutFree(ax,az,p,all,t=0){   // how clear the line from a camera to a man is, now or in t seconds: 1 free, 0 somebody or the basket stand in between
  const at=q=>t?cutLater(q,t):q, P=at(p), T=cutWorld(P.x,P.z,{}), dx=T.x-ax, dz=T.z-az, l2=dx*dx+dz*dz||1e-6; let v=1; const test=(x,z,r)=>{ const w=((x-ax)*dx+(z-az)*dz)/l2, u=clamp(w,0,1), d=Math.hypot(ax+dx*u-x,az+dz*u-z); if(w>-.03&&u<.97) v=Math.min(v,clamp((d-r)/.45,0,1)); };   /* not who walks past behind the lens */
  for(const q of all) if(q!==p&&q.onCourt!==false){ const Q=at(q), w=cutWorld(Q.x,Q.z,{}); test(w.x,w.z,.34); } for(const z of [-2.2,30.2]) for(const k of [0,.8]) test(0,z+(z<0?k:-k),.5); return v;
}
// Somebody is about to walk between the lens and the man. The operator sees it coming and steps aside, round the man, as far as it takes and no faster than one walks with a camera. A picture that only begins stands in the right place at once.
const STEP={T:[[0,1],[.3,1],[.6,.8],[.95,.5]],w:3.6,a:2.2,v:.5,far:12,mob:6};   // T: how far ahead he looks (s) and how much that counts; a: how quickly he gets going at most (rad/s2), v: how fast he goes (rad/s), far: to both sides at most, in steps of five degrees (mob: round the winner, whose mates have their places for a lens that does not step aside)
function cutStep(S,x,z,dt){
  const p=S.who, W=q=>cutWorld(q.rx??q.x,q.rz??q.z,{}), P=W(p), X=x-S.t.x, Z=z-S.t.z, D=Math.hypot(X,Z)||1, a0=Math.atan2(X,Z), f=game.flip?-1:1, vx=(p.vx||0)*f, vz=(p.vz||0)*f, L=[], fresh=S.turn===undefined; let B=null; if(fresh) S.turn=S.tv=0;
  for(const q of game.players.concat(game.refs||[])) if(q!==p&&q.onCourt!==false){ const w=W(q); const g=q.re&&q.re.at, v=Math.hypot(q.vx||0,q.vz||0); if(Math.hypot(w.x-P.x,w.z-P.z)<D+3) L.push([w.x-P.x,w.z-P.z,(q.vx||0)*f-vx,(q.vz||0)*f-vz,.36,g&&v>.2?Math.hypot(g.x-q.x,g.z-q.z)/v:9]); } for(const e of [-2.2,30.2]) if(Math.abs(e-P.z)<D+1) for(const k of [0,.8]) L.push([-P.x,e+(e<0?k:-k)-P.z,-vx,-vz,.6,9]);
  const F=S.mob?STEP.mob:STEP.far; for(let i=-F;i<=F;i++){ const h=i*Math.PI/36, sx=Math.sin(a0+h), sz=Math.cos(a0+h), cx=P.x+sx*D, cz=P.z+sz*D; if(i&&(Math.abs(cx)>8.5||cz<-1.5||cz>29.5)) continue; let g=.12*Math.abs(h)+(fresh?0:.3*Math.abs(h-S.turn));
    for(const [t,w] of STEP.T) for(const m of L){ const T=Math.min(t,m[5]), mx=m[0]+m[2]*T, mz=m[1]+m[3]*T, u=mx*sx+mz*sz; if(u>.15&&u<D+.3) g+=w*clamp((.27*Math.max(0,D-u)/D+m[4]-Math.abs(mx*sz-mz*sx))/.3,0,1); } if(!B||g<B.g) B={g,h}; }
  if(fresh) S.turn=B?B.h:0; else if(B){ S.tv=clamp(S.tv+clamp((B.h-S.turn)*STEP.w*STEP.w-2*STEP.w*S.tv,-STEP.a,STEP.a)*dt,-STEP.v,STEP.v); S.turn+=S.tv*dt; }
  if(p.re&&p.re.cam&&CUT.star===p){ if(S.look===undefined) S.look=p.re.cam.a; p.re.cam.a=S.look+S.turn; } return S.turn;   // he goes on playing to the lens
}
function cutAim(p,k,j=1){   // what the lens looks at: the point so much (k) of his height above his feet, of a jump only j. A man who is down, or bends far over, is looked for where his head is
  const q=cutWorld(p.rx??p.x,p.rz??p.z,{}), R=p.rig, H=R&&R.p66&&R.p66[9], w=H?smooth(clamp((.78*p.h-H.y)/(.24*p.h),0,1)):0; q.y=(p.ry??p.y??0)*j+p.h*k; if(!(w>0)) return q;
  const y=R.g.rotation.y, c=Math.cos(y), n=Math.sin(y), P=cutWorld(R.g.position.x+c*H.x+n*H.z,R.g.position.z-n*H.x+c*H.z,{}); q.x=lerp(q.x,P.x,w*.7); q.z=lerp(q.z,P.z,w*.7); q.y=lerp(q.y,R.g.position.y+H.y-.06*p.h,w); return q;
}
function cutMan(p,o={}){   // from the side in front of him, or over the shoulder with the number: never straight into the face
  const all=game.players.concat(game.refs||[]).filter(q=>q.onCourt!==false), sp=Math.hypot(p.vx||0,p.vz||0), spot=RX.ev&&RX.ev.spots&&RX.ev.spots.get(p); let y=p.yaw; if(p.face) y=Math.atan2(p.face.x-p.x,p.face.z-p.z); else if(spot&&Math.hypot(spot.x-p.x,spot.z-p.z)>1.5) y=Math.atan2(spot.x-p.x,spot.z-p.z); else if(sp>.8) y=Math.atan2(p.vx,p.vz);
  if(game.flip) y+=Math.PI; const P=cutWorld(p.x,p.z,{}), D=o.d||4.3, L=[.9,1.8].map(t=>{ const q=cutLater(p,t), w=cutWorld(q.x,q.z,{}); return {t,x:(w.x-P.x)*.55,z:(w.z-P.z)*.55}; }); let B=null;
  for(const a of [-52,52,-66,66,-80,80,-128,128,-145,145]) for(const d of [D,D*.8]){ const w=y+a*Math.PI/180, x=P.x+Math.sin(w)*d, z=P.z+Math.cos(w)*d; if(Math.abs(x)>8.2||z<-1.4||z>29.4) continue; if(all.some(q=>{ const w=cutWorld(q.x,q.z,{}); return q!==p&&Math.hypot(w.x-x,w.z-z)<1.7; })) continue; const g=cutFree(x,z,p,all)*.8+cutFree(x+L[0].x,z+L[0].z,p,all,.9)*.8+cutFree(x+L[1].x,z+L[1].z,p,all,1.8)*.4-(Math.abs(a)>90?.55:Math.abs(a)>70?.12:0)-(d<D?.15:0)+(x>P.x?.15:0)+Math.random()*.1; if(!B||g>B.g) B={g,x,z,a}; }
  if(!B||B.g<1.1) return null; const side=B.a>0?1:-1;
  return {who:p,soft:11.5,fov:o.fov||16.5,x:B.x,z:B.z,y:o.y||1.5,at:()=>cutAim(p,.80),follow:.55,lead:.16*side,in:.05};
}
function cutStar(p,wait){   // the man of the moment, from in front. The side is chosen as the ball drops, and he knows it: on his way back he turns to the lens (rxCam), which travels with him
  const all=game.players.concat(game.refs||[]).filter(q=>q.onCourt!==false), e=p.re, s=RX.ev&&RX.ev.spots&&RX.ev.spots.get(p), own=isUser(p)&&input.mag>.12, f=game.flip?Math.PI:0, W=q=>cutWorld(q.x,q.z,{}); if(!e) return null;
  const y=p.yaw+f, ref=e.k==='fouler'&&e.g&&e.g!=='hand'&&(e.ref||(e.ref=(game.refs||[]).slice().sort((a,c)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(c.x-p.x,c.z-p.z))[0])), path=own?Math.atan2(p.vx,p.vz)+f:ref?Math.atan2(ref.x-p.x,ref.z-p.z)+f:s?Math.atan2(s.x-p.x,s.z-p.z)+f:y, T=[0,.6,1.2,1.8].map(t=>t+wait), at=T.map(t=>W(cutLater(p,t))), men=T.map(t=>all.filter(q=>q!==p).map(q=>W(cutLater(q,t)))), D=4.4; let B=null;
  for(let i=0;i<24;i++) for(const d of [D,D*.82]){ const a=i/24*Math.PI*2, X=Math.sin(a)*d, Z=Math.cos(a)*d; if(at.some(P=>Math.abs(P.x+X)>8.5||P.z+Z<-1.5||P.z+Z>29.5)) continue; let g=0; T.forEach((t,k)=>{ const P=at[k], x=P.x+X, z=P.z+Z; let v=1; const test=(wx,wz,r)=>{ const u=((x-wx)*X+(z-wz)*Z)/(d*d), s=Math.abs((wx-x)*Z-(wz-z)*X)/d; if(u>-.12&&u<.90) v=Math.min(v,clamp((s-r-1.1*Math.max(0,.62-u))/.45,0,1)); };   /* nobody in front of him, and nobody big beside the lens */
      for(const w of men[k]) test(w.x,w.z,.36); for(const e of [-2.2,30.2]) for(const h of [0,.8]) test(0,e+(e<0?h:-h),.5); g+=(.9-.15*k)*v; });
    const turn=Math.abs(angDiff(y,a)), walk=Math.abs(angDiff(path,a)); g-=(turn>2?.8:turn>1.3?.3:0)+(walk<1.1?0:own?1.5:walk>2.2?.25:.45)+(d<D?.12:0)-(X>0?.12:0)-Math.random()*.15; if(!B||g>B.g) B={g,a,X,Z}; }
  if(!B||B.g<1.2) return null; const q=Math.abs(angDiff(path,B.a))<1.57?path:path+Math.PI; let o=clamp(angDiff(B.a,q),-.50,.50); if(Math.abs(o)<.28) o=(o||Math.random()-.5)<0?-.28:.28; if(!own){ e.cam={a:B.a+o}; CUT.star=p; }   // a little past the lens, towards where he is going
  const up=e.g==='three'||e.g==='fists'||e.g==='leap'; return {who:p,soft:11.5,fov:up?21:18,y:1.25,X:B.X,Z:B.Z,at:()=>cutAim(p,up?.86:.80,.6),follow:1,lead:o<0?.14:-.14,in:.06,go(){ const P=this.at(); this.x=P.x+B.X; this.z=P.z+B.Z; return this; }};
}
const cutSide=L=>Object.assign(L[Math.random()<.65?0:1%L.length],{solo:true});   // cameras on the floor that look at the people beside it
const cutBench=t=>{ const z=t?22:6.2, s=t?-1:1; return cutSide([[-5.2,.9],[-6.4,1.6]].map(([x,o])=>({soft:5,fov:Math.min(46,116/Math.abs(x+10.1)),x,y:1.55,z:z+s*o,mz:-s*.35,at:()=>({x:-10.1,y:1.15,z}),in:.03}))); };
const cutCoach=t=>{ const z=t?19:9.2, s=t?1:-1; return cutSide([[-5,2.4],[-5.6,.6]].map(([x,o])=>({soft:9.5,fov:Math.min(36,102/Math.hypot(x+9.2,o)),x,y:1.6,z:z+s*o,mz:-s*.12,at:()=>({x:-9.4,y:1.28,z:z+s*.45}),in:.05}))); };
const cutCrowd=()=>{ const z=(Math.random()<.5?9.4:14.8)+Math.random()*1.6; return cutSide([0].map(o=>({soft:.5,cheer:1,fov:19,x:-3,y:2.7,z:z+o,mz:.5,at:()=>({x:-13.4,y:3.5,z:z+o+1.5}),in:.03}))); };   // the stands are what this picture is about: they are in focus, and stay on their feet while it lasts (fanMood)
const cutDance=()=>{ const f=Math.random()<.5; return cutSide((f?[[-3.3,22.6],[-4.3,21.6]]:[[-3.0,6.4],[-3.9,7.0]]).map(([x,z])=>({soft:7,fov:f?17:16.5,x,y:1.28,z,mx:-.05,mz:f?.06:-.06,at:()=>f?{x:-8.35,y:1.36,z:29.3}:{x:-8.8,y:1.22,z:-1.1},in:.03,star:1}))); };   // the dancers of the home side in their corner, at the far end with the mascot: from some way off, with the stands behind them
const cutFox=()=>cutSide([[-3.8,22.2,15.5],[-2.6,23.0,13.8]].map(([x,z,fov])=>({soft:7.5,cheer:1,fov,x,y:1.35,z,mx:.03,mz:-.04,at:()=>({x:-7.9,y:1.48,z:29.65}),in:.03,star:1})));   // the mascot, from his knees to the flames on his head, the dancers beside him
const cutShow=()=>{ if(!CROWD.on||!STUNT.fox) return null; const side=game.flip?0:1, C=()=>stuntCam(CUT.u,side); return {solo:true,cheer:1,stunt:true,soft:3.2,get x(){ return C().x; },get y(){ return C().y; },get z(){ return C().z; },get fov(){ return C().fov; },at:()=>C().at}; };   // the mascot dunks at the basket where nobody plays (courtside.js): the camera stands below it, he comes flying towards it
const cutTeam=()=>{ if(!CROWD.on||!DANCE.crew.length) return null; const s=Math.random()<.5?-1:1; return {solo:true,dance:true,star:2,soft:5,fov:25,x:8.2,y:1.15,z:14+s*3.2,mx:-.07,mz:-s*.36,at:()=>({x:.2,y:1.15,z:14}),in:.04}; };   // the dancers of the home side in the middle of the floor (danceStep in courtside.js), the scorers, the benches and the stands behind them
const cutHall=()=>{ const s=Math.random()<.5?-1:1; return {soft:.4,fov:58,hall:s,at:()=>({x:0,y:game.mode==='ended'?5.6:9.4,z:14})}; };
const MOB={near:3.4,off:2.0,far:4.2,lane:.95,spin:.055,side:[[],[1.5],[1.4,2.3],[1.3,2.0,2.7],[1.2,1.75,2.3,2.85]]};   // near: losers who stand so close to the winner (m) make room; off, far: they go so far round from the lens (rad), and so far from him (m); lane: so far to both sides of the line from the lens to him nobody runs; spin: how fast the lens goes round him (rad/s); side: where his mates stand, how far round from the lens (rad)
const mobRun=l=>Math.min(6,Math.sqrt(.6+7*l)-.77);   // how fast his mates run when it is so far to go: they come with all they have, and stop beside him, not in front of him
function mobGoal(X,Z,m,D,d,r,o){   // where somebody at X, Z (seen from the winner) goes who has his place so far round from the lens (d) and so far from the winner (r). m: the way from the winner to the lens, D: how far that is. Nobody runs through the picture: who is between the two goes to the side first
  const c=Math.cos(m), n=Math.sin(m), a=X*n+Z*c, b=X*c-Z*n; let A=Math.cos(d)*r, B=Math.sin(d)*r; if(a>.45&&a<D+.8&&Math.abs(b)<MOB.lane){ A=a-.3; B=(Math.abs(b)<.2?Math.sign(d):Math.sign(b))*(MOB.lane+.9); } o.x=A*n+B*c; o.z=A*c-B*n; return o;
}
function mobPlaces(L,m){   // L: the others, seen from the winner. Everybody gets a place on the side he comes from
  for(const o of L) o.a=angDiff(m,Math.atan2(o.x,o.z)); for(const s of [1,-1]) L.filter(o=>o.mob&&o.a>=0===s>0).sort((u,v)=>Math.abs(u.a)-Math.abs(v.a)).forEach((o,k,A)=>{ o.d=s*(MOB.side[A.length]||MOB.side[4])[Math.min(k,3)]; o.r=Math.abs(o.d)>2?1.05:1.2; });
  for(const o of L) if(!o.mob){ o.d=(o.a<0?-1:1)*Math.max(Math.abs(o.a),MOB.off); o.r=MOB.far; }   // whoever has lost and stands close to him turns away and walks out of the picture, past him into the background
}
function mobStep(o,s,m,D,t,dt,goal){   // the same as rxGo and deadAI (react.js) make of it, roughly. s: x, z, vx, vz; t: seconds since the horn
  const G=mobGoal(s[0],s[1],m,D,o.d,o.r,goal), dx=G.x-s[0], dz=G.z-s[1], l=Math.hypot(dx,dz)||1e-3, V=t<(o.q.re.w||0)+(o.mob?0:.2)?0:o.mob?l>.22?mobRun(l):0:l>.4?1.6:0, ex=dx/l*V-s[2], ez=dz/l*V-s[3], q=Math.min(1,(o.mob?5.5:2.6)*dt/(Math.hypot(ex,ez)||1)); s[2]+=ex*q; s[3]+=ez*q; s[0]+=s[2]*dt; s[1]+=s[3]*dt; const h=Math.hypot(s[0],s[1]); if(h<.8){ s[0]*=.8/h; s[1]*=.8/h; }
}
function cutMob(p,wait,was){   // the winners round their man. Every place for the lens is tried out: who runs where when it stands there, and does anybody come between? It goes slowly round him, his mates gather beside and behind him. was: the plan made at the horn, looked at again when the picture begins
  const f=game.flip?-1:1, P=cutWorld(p.x+p.vx*.35,p.z+p.vz*.35,{}) /* where he comes to a stop */, y=p.yaw+(game.flip?Math.PI:0), rest=[], L=[], goal={}, dt=.15, t0=RX.ev?game.time-RX.ev.t0:0, a0=was?Math.atan2(was.x-was.t0.x,was.z-was.t0.z):0; let B=null;
  for(const q of game.players.concat(game.refs||[])) if(q!==p&&q.onCourt!==false){ const w=cutWorld(q.x,q.z,{}), o={q,x:w.x-P.x,z:w.z-P.z,mob:!!q.re&&q.re.k==='mob'}; o.vx=(q.vx||0)*f; o.vz=(q.vz||0)*f; if(o.mob||q.re&&q.re.k==='lost'&&Math.hypot(o.x,o.z)<MOB.near) L.push(o); else rest.push([o.x+o.vx*.35,o.z+o.vz*.35,.36]); } for(const e of [-2.2,30.2]) for(const h of [0,.8]) rest.push([-P.x,e+(e<0?h:-h)-P.z,.5]);
  for(let i=0;i<30;i++) for(const D of [5.2,4.5]) for(const turn of [1,-1]){ const a=i/30*Math.PI*2, w=turn*MOB.spin; if([0,4].some(t=>{ const x=P.x+Math.sin(a+w*t)*D, z=P.z+Math.cos(a+w*t)*D; return Math.abs(x)>8.3||z<-1.2||z>29.2; })) continue;
    mobPlaces(L,a+w*2); const S=L.map(o=>[o.x,o.z,o.vx,o.vz]); let g=0, all=0, low=1; for(let t=0;t<wait+3.2;t+=dt){ const m=a+w*Math.max(0,t-wait), n=Math.sin(m), c=Math.cos(m); let v=1; const test=(x,z,r)=>{ const u=1-(x*n+z*c)/D; if(u>-.10&&u<.93) v=Math.min(v,clamp((Math.abs(x*c-z*n)-r-.9*Math.max(0,.55-u))/.5,0,1)); };   /* nobody in front of him, and near the lens nobody at all */
      if(t>=wait){ S.forEach(s=>test(s[0],s[1],.36)); for(const r of rest) test(...r); const k=t<wait+.7?3:1; g+=k*v; all+=k; low=Math.min(low,v); } L.forEach((o,k)=>mobStep(o,S[k],m,D,t0+t,dt,goal)); }
    const h=Math.abs(angDiff(y,a)); g=g/all+low*.35-(h>1.9?.16:h>1.3?.05:0)+(D>5?.03:0)+(was?.15*Math.max(0,1-Math.abs(angDiff(a0,a))*2.5):Math.random()*.03); if(!B||g>B.g) B={g,a,D,w}; }
  if(!B) return was||null; mobPlaces(L,B.a+B.w*2); const S={who:p,mob:L,soft:9.5,fov:26.5,x:P.x+Math.sin(B.a)*B.D,z:P.z+Math.cos(B.a)*B.D,t0:P,y:1.05,at:()=>cutAim(p,.70,.5),follow:.8,orbit:B.w,lead:0,in:.12}; cutPlace(S,P,B.a,B.D); return S;   // his mates know at once where to run
}
function cutPlace(S,P,m,D){ const G={}; for(const o of S.mob) if(o.q.re){ const w=cutWorld(o.q.x,o.q.z,{}); mobGoal(w.x-P.x,w.z-P.z,m,D,o.d,o.r,G); o.q.re.at=cutWorld(P.x+G.x,P.z+G.z,{}); } }   // seen from the lens everybody keeps his place while it goes round. The same turn round takes it back into the coordinates of the game

// ---------- what is shown when ----------
function cutPlan(kind){
  const E=RX.ev, L=[], left=game.dead-CUT_BACK, add=(mk,len)=>L.push([mk,len]), T=game.next; CUT.long=false; CUT.wait=.5; CUT.n++; CUT.t0=game.time;
  const longer=s=>{ if(game.dead<s){ game.dead=s; CUT.long=true; } };
  if(kind==='end'){ const p=E&&E.s; CUT.wait=.55; longer(5.8); if(p){ const S=cutMob(p,CUT.wait); if(S) add(()=>cutMob(p,0,S),3.3); } add(cutHall,9); if(game.score[0]>game.score[1]&&townCan()) add(()=>cutTown('win'),9); }   // his mates know at once where to run. The last picture of all stands behind the result
  else if(kind==='quarter'){ const half=game.quarter===3; longer(half?7.4:5.6); CUT.wait=.7; if(!half) add(cutShow,9); add(half?()=>cutTown('half')||cutHall():cutHall,half?2.6:2.2); add(half?cutTeam:cutDance,9); }
  else if(kind==='timeout'){ longer(4.6); const t=CUT.who; CUT.wait=.6; add(()=>cutCoach(t),1.9); add(CUT.n%2?cutTeam:()=>cutBench(t),9); }
  else if(kind==='score'&&E.s){ const s=E.s, l=left-CUT.wait; if(l>1.05&&(E.big>=1||E.kind==='three'||E.kind==='dunk'||CUT.n%2)){ if(E.big>=2) longer(2.35+Math.min(.5,E.big*.1)); if(s.team===0&&E.big>=2&&l<=2.4&&CUT.folk++%2===0){ add(CUT.folk&2?cutFox:cutCrowd,9); CUT.wait=.42; } else { const S=cutStar(s,CUT.wait), star=()=>S?S.go():cutMan(s); if(S) RX.five=null; if(l>2.4){ add(star,1.6); add(s.team===0?[cutCrowd,cutFox,cutCrowd,cutDance][CUT.n>>1&3]:()=>cutCoach(1),9); } else add(star,9); } } }   // a dead ball is hardly ever long enough for two pictures: after every second big basket of the home side the stands are shown instead of the man, on their feet, and every other time the mascot who dances for it
  else if(kind==='foul'&&E&&E.cam&&E.cam.length&&game.pendingFT){ longer(2.7); CUT.wait=.45; const [d,q]=E.cam, L=q&&CUT.n%2&&game.ball.holder!==q?[q,d]:[d,q], S=cutStar(L[0],CUT.wait)||L[1]&&cutStar(L[1],CUT.wait); add(()=>S?S.go():cutMan(L[0])||L[1]&&cutMan(L[1]),9); }
  CUT.shots=L; CUT.k=-1; CUT.u=0; CUT.skip=false; CUT.kind=kind;
}
function cutNext(){   // the next picture that has a clear view
  while(++CUT.k<CUT.shots.length){ const S=CUT.shots[CUT.k][0](); if(!S) continue; CUT.S=S; CUT.u=0; if(!S.who) cutFar(); S.t=S.at(); if(CUT.men===false&&!S.solo) cutMen(true); if(!CUT.on){ lastOff(); CUT.on=true; CUT.soft=GFX.soft; document.body.classList.add('cut'); } return true; } return false;
}
function cutCam(cam,dt){   // after the game camera has found its place, which it goes on doing: it is where it should be when the picture comes back
  const b=game.ball, over=game.over&&(game.mode==='game'||game.mode==='ended'), dead=b&&(game.mode==='game'&&b.state==='dead'&&game.dead>0||over), sum=game.timeouts?game.timeouts[0]*10+game.timeouts[1]:0;
  if(!CUT.use||dt>=.5||!dead||RP.on>1||game.auto&&!CUT.test||INTRO.t<INTRO.T||!over&&game.dead<=CUT_BACK&&!CUT.on){ if(!dead){ CUT.key=''; CUT.to=sum; CUT.shots=[]; } cutOff(); return; }   // nothing starts that late; but a picture that is on stays until play goes on (or the replay begins): the wipe closes over it and opens on the game
  if(CUT.to===null) CUT.to=sum; const took=CUT.to-sum, E=RX.ev, key=over?'end':game.qBreak?'q':took>0?'t'+sum:E?E.what+E.t0:'';
  if(took>0) CUT.who=took>=10?0:1;
  if(E&&E.what==='score'&&key===E.what+E.t0&&key!==CUT.key&&E.s&&(E.s.y>.04||E.s.hang>0)&&game.dead>1.2) return;   // first he comes down
  if(key&&key!==CUT.key){ CUT.key=key; cutOff(); cutPlan(over?'end':game.qBreak?'quarter':took>0?'timeout':E.what==='score'?'score':'foul'); }
  if(game.mode==='ended'&&CUT.shots.length&&!(CUT.on&&CUT.k===CUT.shots.length-1)){ CUT.k=CUT.shots.length-2; CUT.skip=false; CUT.u=0; if(!cutNext()) return; }   // the result is shown: whatever was on, now the last picture
  if(CUT.skip||!CUT.shots.length) return; if(game.paused) dt=0; CUT.u+=dt; if(!CUT.on){ if(CUT.u<CUT.wait||CUT.k>=CUT.shots.length) return; if(!cutNext()) return; } else if(CUT.u>CUT.shots[CUT.k][1]&&(over||game.dead-CUT_BACK>.9)) { if(!cutNext()) { cutOff(); return; } }
  { const Q=CUT.S; if(Q.who){ Q.age=(Q.age||0)+dt; Q.hid=cutFree(Q.px??Q.x,Q.pz??Q.z,Q.who,game.players.concat(game.refs||[]).filter(q=>q.onCourt!==false))<(Q.mob?.05:.4)?(Q.hid||0)+dt:0;   // somebody has walked in front of him: another camera, or back to the game when there is no time left (not in the last .4 s: the wipe is about to close over it)
    if(over){ if(Q.hid>.4&&Q.age>.8){ const R=Q.k?null:cutStar(Q.who,.05); if(R){ CUT.S=R.go(); R.k=1; R.t=R.at(); } else if(!cutNext()){ cutOff(); return; } } } else if(Q.hid>.25&&Q.age>.7&&game.dead>CUT_BACK){ cutFar(); const R=game.dead-CUT_BACK>.9?cutStar(Q.who,.05):null, N=R?R.go():game.dead-CUT_BACK>.9?cutMan(Q.who):null; if(N){ CUT.S=N; N.t=N.at(); } else { CUT.shots=[]; cutOff(); return; } } } }
  if(CUT.S.solo) cutMen(false); const S=CUT.S, u=CUT.u, t=S.at(), k=1-Math.exp(-dt*7); if(S.follow&&u>0){ const dx=(t.x-S.t.x)*k, dz=(t.z-S.t.z)*k; S.x+=dx*S.follow; S.z+=dz*S.follow; } S.t.x+=(t.x-S.t.x)*k; S.t.y+=(t.y-S.t.y)*k*Math.min(1.6,.6+1.2*Math.abs(t.y-S.t.y)); S.t.z+=(t.z-S.t.z)*k;
  const w=.004, wx=w*Math.sin(u*1.9), wy=w*.7*Math.sin(u*2.6+1); let x=S.x+(S.mx||0)*u, z=S.z+(S.mz||0)*u, y=S.y, tx=S.t.x, tz=S.t.z;
  const go=a=>{ if(!a) return; const c=Math.cos(a), n=Math.sin(a), ax=x-tx, az=z-tz; x=tx+ax*c+az*n; z=tz+az*c-ax*n; }; go((S.orbit||0)*u); if(S.mob) cutPlace(S,cutWorld(S.who.x,S.who.z,{}),Math.atan2(x-tx,z-tz),Math.hypot(x-tx,z-tz)); if(S.who) go(cutStep(S,x,z,dt));   // slowly round him, and out of the way of whoever comes between
  if(S.hall){ x=S.hall*(8-u*2.6); z=40.6-u*.7; y=16.6-u*.35; }   // under the roof, the big screen and the floor in one picture
  S.px=x; S.pz=z; const dx=tx-x, dz=tz-z, l=Math.hypot(dx,dz)||1, o=(S.lead||0); cam.position.set(x,y,z); cam.lookAt(tx+dz/l*o+wx*l*dz/l,S.t.y+wy*l,tz-dx/l*o-wx*l*dx/l); cam.fov=S.fov*(1-(S.in||0)*smooth(clamp(u/2.6,0,1))); cam.aspect=W/H; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  GFX.near=.1; GFX.clear=null; GFX.soft=S.soft; CUT.fx=S.hall?0:tx; CUT.fz=S.hall?14:tz; FOC.at.set(tx,S.t.y,tz);
}
function cutHUD(top){   // the score stays; who it is stands below
  if(CUT.S&&(CUT.S.hall||CUT.S.town)){ const t=game.banner&&(game.banner.text||game.banner.t); if(typeof t==='string') hudPlate(t,W/2,H-SAFE.b-58,{size:16,h:36,edge:HUD.gold}); if(CUT.S.town) drawScore(top); return; }   /* the score hangs in the picture itself */ drawScore(top); const S=CUT.S, p=S&&S.who; if(p&&CUT.u>.15&&(CUT.kind==='score'||CUT.kind==='foul'||CUT.kind==='end')){ const s=p.stats||{}; hudPlate((p.num?p.num+'号  ':'')+p.name+(CUT.kind==='foul'&&RX.ev&&RX.ev.cam&&RX.ev.cam[0]===p?`   犯规 ${p.pf||s.pf||1}`:`   本场 ${s.pts||0} 分`),W/2,H-SAFE.b-54,{size:14,h:32,edge:TEAMS[p.team].color}); }
}
