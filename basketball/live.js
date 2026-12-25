// Who stands there with the ball is not a statue, and neither is the man in front of him. Captured dribblers who stay on one spot carry their weight from one leg to the other all the time (within a second their hips go
// some 8 cm to the side and as much to and fro), set a foot down anew one or two times a second, turn a shoulder to the defender and away again, and look about them. Of all that nothing was left in the game: the ball went up
// and down beside a man whose hips had not moved a centimetre in six seconds. Here he dances with his ball. Everything happens on its beat: a push takes him down and over to its side, when it is back in his hand he comes up and
// rocks the other way, and with every second or third push he takes another stance, one foot after the other. The man who guards him goes with him, a moment later. Only for the eye: where the two are on the court does not change.
'use strict';
const LIV={on:true, v:[.30,.55], in:4.5, out:9, w:8.5, dn:15, turn:5.5,   // v: so slow he has to be to begin, and to go on (m/s); in, out: how fast the dance comes and goes; w, dn, turn: how fast the weight goes over, down, and the chest round (a second)
  push:[.021,.013,.011], back:[-.013,-.012], load:.026,   // body heights. A push at the ball: over to its side, forwards, down; back in the hand: the other way; load: over to the foot that stays when the other one is lifted
  st:[[.078,-.062,0,.14],[.050,-.036,.020,.02],[.106,-.060,.004,.26],[.030,-.034,.028,-.10],[.090,-.030,-.006,.08]],   // his stances: how far in front the foot away from the ball stands, how far behind the other one, how much wider than usual both, and how far the shoulder beside the ball is taken back (rad)
  n:[1,2,1,3,2], T:.86,   // after how many pushes he takes the next one; T: how long a whole small step takes (s, both feet)
  see:[[.8,2.0],[.45,.95]],   // how long he looks at the ring and the man in front of him, and at one of his team
  O:{v:2.6,far:2.6,min:.32,max:1.9,def:[[.8,1.9],[.42,.80]],off:[[1.2,2.8],[.45,.95]]},   // the men without the ball: how slow (m/s) and how far from it (m), how much he has to turn his head at least and can at most (rad), how long he looks at the ball and away from it
  G:{k:.80,w:6.5,late:.13,far:2.9,st:[[0,0],[.018,.034],[.026,-.030],[-.004,.050],[.020,.0]],chop:.45,rest:1.15}};   // the guard: how much of it he goes along with, how fast, how much later his feet follow (s), up to how far away he is his man (m), where his feet go (out, forward), how often it is two quick ones, and after how long he moves his feet of his own accord
const _lvQ=new THREE.Quaternion(), _lvL=[[.40,[0]],[.55,[1]],[.80,[2]],[1,[3,6,7,8,9,10,11,12,13]],[.3,[4]]];
const liveR=(p,L)=>{ const x=Math.sin((++L.r)*12.9898+(p.num||0)*78.233+(p.team||0)*37.719)*43758.5453; return x-Math.floor(x); };   // dice of his own: those of the rules are left alone
function liveFeet(p,L,x,z,a){   // where the two feet want to be beside their usual place, x, z: [left, right] out to the side and forward from the middle between them (body heights), all of it turned by a. home() in gait.js puts it on top
  const C=Math.cos(a), S=Math.sin(a), w=.150; for(let i=0;i<2;i++){ const sd=i?-1:1, X=sd*(w+x[i]), Z=z[i]; L.wx[i]=X*C+Z*S-sd*w; L.wz[i]=-X*S+Z*C-(i===(p.num&1)?1:-1)*(L.k===1?.05:.035); }
}
function liveStep(p,L,G,i){ if(G.mv||G.ask>=0) return false; L.fx[i]=L.wx[i]; L.fz[i]=L.wz[i]; G.ask=i; L.ft=game.time; L.c++; return true; }   // this foot goes to its new place now
const liveOff=(L,i)=>Math.hypot(L.wx[i]-L.fx[i],L.wz[i]-L.fz[i]);
function liveDance(p,m,L,G,h){   // the man with the ball: called for every picture, does something when the ball leaves his hand or comes back
  const ph=m.ball.ph, o=L.ph, sd=(p.ballSideCur||p.ballSide||1)>=0?1:-1; L.ph=ph; if(ph===o||!(o>0)) return;
  if(ph===2){ L.n++; if(sd!==L.sd){ L.sd=sd; L.nx=0; }   // the ball is in the other hand: he changes his feet as well
    const f=sd>0?1:0; if(L.n>=L.nx&&liveOff(L,0)<.02&&liveOff(L,1)<.02){ L.s=(L.s+1+Math.floor(liveR(p,L)*(LIV.st.length-1)))%LIV.st.length; L.nx=L.n+1+LIV.n[Math.floor(liveR(p,L)*LIV.n.length)]; const S=LIV.st[L.s], pr=G.pr||0, a=S[3]*sd*lerp(.45,1.15,pr); L.ty=a; const z=[0,0]; z[f]=S[0]; z[1-f]=S[1]; liveFeet(p,L,[S[2],S[2]],z,a*.6); }
    const i=liveOff(L,0)>liveOff(L,1)?0:1, go=liveOff(L,i)>.02&&liveStep(p,L,G,i), on=i?1:-1; L.tx=go?on*LIV.load:sd*LIV.push[0]*(.8+.4*liveR(p,L)); L.tz=go?L.fz[1-i]*.25:LIV.push[1]*(L.n&1?1:.35); L.td=LIV.push[2]; }
  else { L.tx=L.td>0&&game.time-L.ft<.45?L.tx*.6:sd*LIV.back[0]; L.tz=LIV.back[1]*(L.n&1?1:.35); L.td=0; }
}
function liveGuard(p,m,L,G,h,H){   // the man in front of him goes with him
  const D=H.mo.lv, yh=H.ryaw??H.yaw, y=p.ryaw??p.yaw, a=yh-y, C=Math.cos(a), S=Math.sin(a), x=D.x*D.w, z=D.z*D.w, g=LIV.G; L.tx=clamp((x*C+z*S)*g.k,-.030,.030); L.tz=clamp((-x*S+z*C)*g.k*.7,-.020,.020); L.td=D.td*.7; L.ty=0;
  if(D.c!==L.dc){ L.dc=D.c; L.at=game.time+g.late+.10*liveR(p,L); L.q=liveR(p,L)<g.chop?2:1; } else if(!(L.q>0)&&game.time-L.ft>g.rest*(.8+.6*L.u)){ L.u=liveR(p,L); L.at=game.time; L.q=L.u<.5?2:1; }
  if(L.q>0&&game.time>=L.at&&!G.mv&&!(G.ask>=0)){ const i=L.a=1-L.a, j=1+Math.floor(liveR(p,L)*(g.st.length-1)), o=g.st[(L.s+j)%g.st.length]; L.s=(L.s+j)%g.st.length; const z=[0,0], X=[0,0]; z[i]=o[1]; X[i]=o[0]; z[1-i]=L.z1||0; X[1-i]=L.x1||0; L.z1=z[i]; L.x1=X[i]; liveFeet(p,L,X,z,0); liveStep(p,L,G,i); L.q--; }
}
function liveSee(p,v,H){   // he keeps his head up and looks about him. With the ball: at the ring and the man in front of him, at one of his own, back again. Without it: at the ball, at the man he guards, at the ball again, as every coach asks for; in attack at the ring or at his guard
  if(H===p&&hdInOn(p)) return;   // behind the line hdInNext says where he looks
  const O=LIV.O, own=H===p; let ok=H&&p.state==='idle'&&!p.passW&&game.mode==='game'; if(ok) ok=own?v<=3:v<O.v&&H.state==='idle'&&!(H.passW&&H.passW.t===p)&&!p.stg&&!p.box&&!p.pb&&!p.screenSet&&!(p.fall>0)&&motLive()&&Math.hypot(H.x-p.x,H.z-p.z)>O.far;
  if(!ok){ if(p.see) p.see.o=null; return; } const S=p.see||(p.see={o:null,t1:game.time+(own?.8:.3+.17*p.idx),r:p.num||0,i:p.idx}); if(game.time<S.t1&&S.t1-game.time<3) return;
  const def=H.team!==p.team, T=own?LIV.see:def?O.def:O.off, y=p.yaw, to=o=>Math.atan2(o.x-p.x,o.z-p.z); if(S.o){ S.o=null; S.t1=game.time+lerp(T[0][0],T[0][1],liveR(p,S)); return; } S.i++; S.t1=game.time+lerp(T[1][0],T[1][1],liveR(p,S));
  if(own){ const M=game.players.filter(o=>o.team===p.team&&o!==p&&!(o.fall>0)&&Math.abs(angDiff(y,to(o)))<1.75); S.o=M.length?M[S.i%M.length]:null; }
  else { const a=to(H), L=def?[manOf(p)]:S.i&1?[RIM,game.players.find(o=>manOf(o)===p)]:[game.players.find(o=>manOf(o)===p),RIM]; S.o=L.find(o=>o&&Math.abs(angDiff(y,to(o)))<O.max&&Math.abs(angDiff(a,to(o)))>O.min)||null; }
  const F=p.rig&&p.rig.face; if(own&&F&&S.o){ F.see=S.o; F.seeT=S.t1; }   // the eyes go with the head (the others': face.js asks liveLook)
}
const liveLook=p=>p.see&&p.see.o&&game.time<p.see.t1?p.see.o:null;
function liveBody(p,m,Q,hip,h,dt,air){   // from poseHuman, before the legs are set under the hips
  if(!LIV.on||p.ref||!(p.team<2)) return; const b=game.ball, G=m.ga, v=Math.hypot(p.vx,p.vz), H=b&&b.holder; let L=m.lv; if(dt>0) liveSee(p,v,H); if(!L&&!(H&&(H===p||m.g==='G'))) return;
  let k=0; if(H&&G&&G.on&&!air&&p.state==='idle'&&!m.act&&!(p.fall>0)&&!p.pb&&!p.box&&!p.screenSet&&!p.stg&&!(p.clft&&Math.hypot(p.clft.x,p.clft.z)>.05)&&motLive()&&G.A<.3&&v<LIV.v[L&&L.k?1:0]&&!(G.ws>.3)){ if(H===p) k=m.ib?p.passW?0:3:m.g==='D'&&m.ball.ph>0&&!(p.catchT>0)&&!p.passW?1:0; else if(H.team!==p.team&&m.g==='G'&&H.mo&&H.mo.lv&&(H.mo.lv.k===1||H.mo.lv.k===3)&&Math.hypot(H.x-p.x,H.z-p.z)<LIV.G.far&&manOf(p)===H) k=2; }
  if(!L){ if(!k) return; L=m.lv={k:0,w:0,x:0,z:0,d:0,y:0,ro:0,tx:0,tz:0,td:0,ty:0,tr:0,in:0,n:0,nx:1,s:0,sd:0,ph:0,c:0,dc:0,q:0,at:0,ft:game.time,a:0,u:.5,r:0,x1:0,z1:0,fx:[0,0],fz:[0,0],wx:[0,0],wz:[0,0],fv:{}}; }
  if(k!==L.k){ L.k=k; if(!k){ G&&(G.ask=-1); L.tx=L.tz=L.td=L.ty=L.tr=0; L.q=0; L.x1=L.z1=0; for(let i=0;i<2;i++) L.wx[i]=L.wz[i]=L.fx[i]=L.fz[i]=0; } else { L.n=L.in=0; L.nx=1; L.ph=m.ball.ph; L.ft=game.time; L.dc=k===2?H.mo.lv.c:0; } }
  if(dt>0){ if(k===1) liveDance(p,m,L,G,h); else if(k===2) liveGuard(p,m,L,G,h,H); else if(k===3) hdInStep(p,L,G,m.ib); const V=L.fv, w=k===2?LIV.G.w:k===3?clamp(HD_IN[m.ib.k].w,8,15):LIV.w; L.w=tcFol(L.w,V.w||0,k?1:0,k?LIV.in:LIV.out,dt); V.w=_tcFv; L.x=tcFol(L.x,V.x||0,L.tx,w,dt); V.x=_tcFv; L.z=tcFol(L.z,V.z||0,L.tz,w,dt); V.z=_tcFv; L.d=tcFol(L.d,V.d||0,L.td,LIV.dn,dt); V.d=_tcFv; L.y=tcFol(L.y,V.y||0,L.ty,k===3?w*.9:LIV.turn,dt); V.y=_tcFv; if(k===3||Math.abs(L.ro)>.001){ L.ro=tcFol(L.ro,V.ro||0,L.tr,w,dt); V.ro=_tcFv; } }
  if(L.w<.004) return; hip.x+=L.x*L.w*h; hip.z+=L.z*L.w*h; hip.y-=L.d*L.w*h; const a=L.y*L.w; if(Math.abs(a)>.002) for(const [f,l] of _lvL) for(const i of l) Q[i].premultiply(_lvQ.setFromAxisAngle(_up,a*f)); const r=L.ro*L.w; if(Math.abs(r)>.002) for(const [f,l] of _lvL) for(const i of l) Q[i].premultiply(_lvQ.setFromAxisAngle(_gtz,-r*f));
}
