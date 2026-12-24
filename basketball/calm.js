// Who has nothing to do stands still. People off the ball do not drift along with every movement of the ball: they stand and watch, see that their place is no longer good,
// take two or three decided steps to a better one, and stand again. The head follows the ball all the time, the feet only turn when the neck has had enough.
'use strict';
const CLM={on:true, guard:[.50,1.0], attack:.50, part:.4, brake:2.0, k:2.5, slow:.7, w:8.5, J:32, push:{attack:2.0,cut:4.2,guard:2.4,chase:4.6}, arrive:.15, lead:.30, run:[1.3,2.1], yaw:{attack:.54,help:.44,ball:.16}};
function calmRoom(p,d,sprint){   // how far (metres) his place may be away from him before it is worth a step; 0: he is needed and follows it at once
  const b=game.ball, h=b.holder||b.passTo; if(!CLM.on||!h||h===p||isUser(p)||p.screenSet||laneLate(p)) return 0;
  if(p.team===game.off) return p.act||sprint&&d>1.2?0:CLM.attack;
  const m=manOf(p); if(!m||m===h||p.closeT>0||p.defRole==='ball'||sprint&&d>1.8) return 0;
  const L=Math.hypot(h.x-m.x,h.z-m.z), v=Math.hypot(m.vx,m.vz); return lerp(CLM.guard[0],CLM.guard[1],smooth((L-3)/4))*(1-.5*smooth((v-1.8)/1.6));   // his man runs: he stays closer
}
const _clP={x:0,z:0};
function calmPlace(p,tx,tz){   // his place, a little calmer: when his three seconds in the lane are nearly over he leaves it by the shortest way, and does not go straight back in unless he is needed
  const o=_clP, b=game.ball, h=b.holder||b.passTo; o.x=tx; o.z=tz; if(!CLM.on||!h||p.team>1||isUser(p)||game.mode!=='game') return o;
  if(p.team===game.off){ if(game.inb&&game.inb.team===p.team&&p.inbSpot&&b.state==='held'&&h!==p){ const k=Math.floor(game.time/2.7+p.idx*.37)%2; o.x=clamp(p.inbSpot.x+(k?.9:-.9),-7.1,7.1); o.z=clamp(p.inbSpot.z+(k?-.6:.6),.6,courtLen()-.6); } return o; }   // the ball comes in from outside: he gets free with one or two decided moves, he does not dance from one foot to the other
  const E=p.clE||(p.clE={t:-9,s:1,top:false}), now=game.time, out=(p.lane3D||0)>1.7&&Math.abs(Math.abs(tx)-3.1)<1e-6; if(E.t>now) E.t=-9;
  if(out){ if(now-E.t>.5){ const m=manOf(p), c=s=>Math.abs(p.x-s*2.72)-(m&&m.x*s>0?.7:0); E.s=c(1)<c(-1)?1:-1; E.top=6.0-p.z<c(E.s)-.3; } E.t=now; }
  else { const l=distHoop(h)||1; if(now-E.t>1.9||p.defRole==='ball'||manOf(p)===h||l<4.8||((RIM.x-h.x)*h.vx+(RIM.z-h.z)*h.vz)/l>2.4||Math.abs(tx)>2.7||tz>6) return o; }
  if(E.top){ o.x=clamp(out?p.x:tx,-2.4,2.4); o.z=6.05; } else { o.x=E.s*2.72; o.z=Math.max(tz,2); } return o;
}
function calmGo(p,d,dx,dz,tv,sprint){   // null: he follows his place as before; false: he stands; true: he goes there
  const C=p.calm||(p.calm={go:false,on:false,near:.15}), r=calmRoom(p,d,sprint); C.on=r>0; if(!C.on){ C.go=true; return null; } C.near=p.team===game.off?CLM.arrive:Math.max(CLM.arrive,r*CLM.part);
  const T=p.goTo; if(C.go){ if(d<C.near&&tv<CLM.run[1]) C.go=false; } else if(Math.max(d,Math.hypot(dx+T.vx*CLM.lead,dz+T.vz*CLM.lead))>r) C.go=true;
  return C.go;
}
function moveBand(p){   // how quickly the push of his legs builds up: [per second, how suddenly]. A man who only shifts his place does it in two quick steps
  const n=isUser(p)?0:p.team!==game.off&&manOf(p)===game.ball.holder||game.ball.holder===p?1:2, C=p.calm; const o=_clB; if(n===2&&C&&C.on&&p.state==='idle'&&game.ball.state!=='dead'){ o[0]=CLM.w; o[1]=CLM.J; } else { o[0]=MOVE.w[n]; o[1]=MOVE.J[n]; } return o;
}
const _clB=[0,0];
function calmPush(p,A){   // how hard a man off the ball pushes himself off and stops himself: a walk to a better place is no sprint. Who cuts, closes out or has lost his man gives all he has
  const h=game.ball.holder||game.ball.passTo, P=CLM.push; if(!CLM.on||isUser(p)||p.ref||p.team>1||h===p||game.mode!=='game'||laneLate(p)) return A;
  if(p.team===game.off) return Math.min(A,p.desire.sprint?P.cut:P.attack); if(manOf(p)===h||p.defRole==='ball'||p.closeT>0) return A; const C=p.calm; return Math.min(A,p.desire.sprint&&!(C&&C.on)?P.chase:P.guard);
}
function calmYaw(p,t,sp,dt){   // t: where he would like to look. Standing he keeps his feet and lets the head do it, until that is too far
  const b=game.ball, S=p.yh||(p.yh={y:null,t:0}); if(!CLM.on||p.state!=='idle'||sp>.55||p.desire.mag>.2||b.holder===p||p.passW||p.box||b.state!=='held'&&!(b.state==='pass'&&b.passTo!==p)||game.mode!=='game'||p.y>.02){ S.y=null; return t; }
  if(S.y===null){ S.y=t; S.t=0; return t; }
  const m=p.team!==game.off?manOf(p):null, lim=p.team===game.off?CLM.yaw.attack:m&&m===b.holder?CLM.yaw.ball:CLM.yaw.help, a=angDiff(S.y,t); S.t=Math.abs(a)>lim*.55?S.t+dt:0;
  if(Math.abs(a)>lim||S.t>1.6){ S.y=t+Math.sign(a)*Math.min(.12,lim*.3); S.t=0; } return S.y;
}
