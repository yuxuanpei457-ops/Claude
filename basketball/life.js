// The small things people do when nothing is asked of them: hands on the knees to get their breath, shorts pulled up, a clap for the others, a finger at the man
// they will take, hands on the hips. Everybody has his own habits, and the more tired he is the more often he bends down. Only for the eye: nobody's place, speed or
// decision is changed, and it is over at once when he has something to do. Hands go through rxHand and rxPlay (react.js), the back through lifeBend.
'use strict';
const LIFE={
  knees:{T:[1.6,3.2],bend:.78,sink:.055,still:true}, hips:{T:[1.8,3.6]}, shorts:{T:[1.0,1.25],bend:.16,sink:.012}, clap:{T:[1.2,1.8]}, point:{T:[.9,1.3]}, sigh:{T:[1.3,1.9],bend:.20,sink:.01,still:true} };
function lifeTaste(p){ if(p.lfW) return p.lfW; const n=(+p.num||0)*7+(p.idx||0)*3+(p.team||0)*5, r=k=>.5+((n*(k*2+3)+k*11)%17)/12; return p.lfW={knees:1.0*r(1),hips:1.1*r(2),shorts:.9*r(3),clap:.7*r(4),point:.8*r(5),sigh:.5*r(6)}; }
function lifePick(p,W){ let s=0; for(const k in W) s+=W[k]; let r=Math.random()*s; for(const k in W) if((r-=W[k])<=0) return k; return null; }
function lifeStart(p,k,man){
  const L=LIFE[k], T=rand(L.T[0],L.T[1]), t1=game.time+T, both=o=>{ for(let i=0;i<2;i++) rxHand(p,i,Object.assign({},o,{pole:o.pole.slice(),t1})); };
  if(k==='knees') both({loc:true,firm:.8,x:.098,y:.355,z:.165,nx:-.10,ny:-.80,nz:-.58,pole:[.80,-.05,-.55],hand:'flat',w:1,up:.42,dn:.36});
  else if(k==='shorts') both({loc:true,firm:.5,path:'shorts',nx:-.95,ny:-.1,nz:-.2,pole:[.75,.1,-.65],hand:'fist',w:1,up:.30,dn:.34});
  else if(k==='hips'){ if(!rxPlay(p,'hips',{T})) return false; } else if(k==='clap'){ if(!rxPlay(p,'clap')) return false; }
  else if(k==='point'){ if(!man) return false; }
  p.lf={k,t0:game.time,t1,man}; return true;
}
function lifeStop(p){ const o=p.lf; if(!o) return; p.lf=null; if(p.rc) for(const q of p.rc) if(q) q.t1=Math.min(q.t1,game.time); if(p.gs&&(p.gs.name==='hips'||p.gs.name==='clap')) p.gs.t1=game.time; }
function lifeTick(dt){
  const b=game.ball; if(!b||game.mode!=='game'||!MOT.ready||RP.on>=2) return; const dead=b.state==='dead';
  for(const p of game.players){
    const v=Math.hypot(p.vx,p.vz), go=p.desire?p.desire.mag:0, o=p.lf;
    if(o){ const L=LIFE[o.k]; if(o.dead!==undefined&&o.dead&&!dead||game.time>=o.t1||!rxFree(p)||b.holder===p||b.passTo===p&&b.state==='pass'||L.still&&(go>.12||v>.7)||!dead&&(go>.6||Math.hypot(b.x-p.x,b.z-p.z)<3.2)||isUser(p)&&input.mag>.12||dead&&game.dead<.42) lifeStop(p); else if(o.k==='point'&&o.man){ const q=o.man; rxPoint(p,p.num&1,p.x-(p.num&1?1:-1)*.09*p.h*Math.cos(p.yaw),p.z+(p.num&1?1:-1)*.09*p.h*Math.sin(p.yaw),Math.atan2(q.x-p.x,q.z-p.z),.02); if(!p.eye) p.eye=rxEye(q); } continue; }
    if(p.lfN===undefined||p.lfD!==dead){ p.lfD=dead; p.lfN=game.time+(dead?rand(.35,1.7):rand(3,12)); }
    if(game.time<p.lfN) continue; p.lfN=game.time+(dead?rand(.5,2.4):rand(6,15));
    if(!rxFree(p)||p.gs||p.rc||b.holder===p||game.over||isUser(p)&&(input.mag>.12||!dead)) continue; const tired=1-staF(p), t=lifeTaste(p), W={};
    if(dead){ const e=p.re; if(game.dead<1.15||e&&(e.k==='ball'||e.k==='mob'||!e.did&&e.k!=='go')) continue; const f=RX.five; if(f&&f.st<3&&(f.a===p||f.b===p)) continue; const still=v<.35&&go<.1;
      if(still){ W.knees=t.knees*(.3+5*tired); W.sigh=t.sigh*(.3+tired); } W.hips=t.hips; W.shorts=t.shorts; W.clap=t.clap*(RX.ev&&RX.ev.s&&RX.ev.s.team===p.team?1.3:.5); const man=p.team!==game.next&&manOf(p); if(man&&Math.abs(angDiff(p.yaw,Math.atan2(man.x-p.x,man.z-p.z)))<1.5) W.point=t.point*.9; W.none=1.1;
      const k=lifePick(p,W); if(k&&k!=='none'&&lifeStart(p,k,man)) p.lf.dead=true; }
    else if(p.team===game.off&&b.state==='held'&&v<.8&&go<.3&&Math.hypot(b.x-p.x,b.z-p.z)>5&&nearestOpp(p).d>1.3){ W.shorts=t.shorts; W.sigh=t.sigh*tired; W.none=.8; const k=lifePick(p,W); if(k&&k!=='none'&&lifeStart(p,k)) p.lf.dead=false; }
  }
}
RXP.shorts=[[0,.112,.50,.055],[.30,.108,.475,.060],[.55,.108,.525,.055],[.75,.110,.490,.060],[1.0,.108,.530,.055],[1.3,.120,.50,.06]];
function lifeBend(p,m,air,dt,Q,hip){   // the back and the hips that go with it; he breathes while he hangs there
  const o=p.lf, L=o&&!air&&LIFE[o.k]; if(m.lb===undefined) m.lb=m.ls=0; const br=L&&o.k==='knees'?.030*Math.sin((game.time-o.t0)*3.6):0; motFollow(m,'lb',L&&L.bend?L.bend+br:0,L?6.5:9,dt); motFollow(m,'ls',L&&L.sink||0,L?6.5:9,dt); if(Math.abs(m.lb)<.002) return;
  hip.y-=m.ls*p.h; hip.z-=m.lb*.105*p.h; for(const [f,l] of _lean) for(const i of l) if(i!==4&&i!==5) Q[i].premultiply(_gq.setFromAxisAngle(SK.X,m.lb*f)); else Q[i].premultiply(_gq.setFromAxisAngle(SK.X,m.lb*f*.55));
}
