// When two bodies meet. Until now two opponents never touched: something soft and invisible between them pushed them apart a foot before they met, and one brushed past the other.
// Here a trunk is as thick as it is drawn. Two men run into each other, give way by an inch or two, and the push goes through both of them: the lighter, slower or worse prepared one is thrown back, his chest
// first and his head after it, his arms fly up, his knees give, and he needs a step or two to catch himself; the other one goes on, more slowly. What happens here moves the players of the rules, and the drawn ones with them.
'use strict';

// ---------- how thick somebody is, and where two of them touch ----------
// gap: skin, shirt and forearms between two bodies (m); k, c, x0, most: how hard they press (per second squared, per second; the damping is all there from x0 metres on), and the most (m/s2, one against the other); mu: how much two who scrape along each other hold each other up
// front: how much less he sticks out in front than bodyFront says (there the belly is behind the chest, and one man's chest is as high as the other one's belly), back, wide: from the middle to the back and to the outside of the shoulder (body heights); soft: how fast two who have business with each other may run into each other before they hold back (m/s): with the ball and against it, for a rebound
const CLA={on:true, gap:.030, k:900, c:36, x0:.018, most:125, mu:.28, front:.046, back:.053, wide:.146, soft:[2.9,1.9], again:.30, deep:.085};
const _clA={x:0,z:0,ux:0,uz:0,l:0,r:0}, _clC={x:0,z:0,ux:0,uz:0,l:0,r:0}, _clN={nx:0,nz:0,d:0,x:0,z:0}, CLT={};   // CLT: when a pair touched last
function claShape(p,o){   // a trunk from above: a line from shoulder to shoulder with a thickness around it. Who bends forward is further in front of his feet
  const h=p.h, f=(p.fg||.134)-CLA.front, r=(f+CLA.back)*.5*h, q=(f-CLA.back)*.5*h, s=Math.sin(p.yaw), c=Math.cos(p.yaw); o.x=p.x+s*q; o.z=p.z+c*q; o.ux=c; o.uz=-s; o.l=Math.max(.012*h,CLA.wide*h-r); o.r=r; return o; }
function claNear(A,C,o){   // where the two lines are nearest to each other; two that lie side by side touch in the middle of the piece they share
  const dx=C.x-A.x, dz=C.z-A.z, b=A.ux*C.ux+A.uz*C.uz, da=dx*A.ux+dz*A.uz, dc=dx*C.ux+dz*C.uz; let s1=clamp(da,-A.l,A.l), t1=0, t2=clamp(-dc,-C.l,C.l), s2=0; for(let i=0;i<3;i++){ t1=clamp(s1*b-dc,-C.l,C.l); s1=clamp(da+t1*b,-A.l,A.l); s2=clamp(da+t2*b,-A.l,A.l); t2=clamp(s2*b-dc,-C.l,C.l); }
  const s=(s1+s2)*.5, t=(t1+t2)*.5, ax=A.x+A.ux*s, az=A.z+A.uz*s, cx=C.x+C.ux*t, cz=C.z+C.uz*t; let nx=cx-ax, nz=cz-az; const d=Math.hypot(nx,nz); if(d<.03){ const l=Math.hypot(dx,dz)||1; nx=dx/l; nz=dz/l; } else { nx/=d; nz/=d; }
  o.nx=nx; o.nz=nz; o.d=d; const w=(d+A.r-C.r)*.5; o.x=ax+nx*w; o.z=az+nz*w; return o; }
function claGap(a,o){ const N=claNear(claShape(a,_clA),claShape(o,_clC),_clN); return N.d-_clA.r-_clC.r; }   // how much air there is between two bodies
const claOpp=(a,c)=>CLA.on&&a.team!==c.team&&a.team<2&&c.team<2;   // these two really meet: nobody bends away from the other one before they do
function claBiz(a,c){   // do these two have anything to do with each other? 1: the ball is between them, 2: they fight for a place under the basket. Everybody else keeps out of the way, as people do
  if(!CLA.on||a.team===c.team||a.team>1||c.team>1||game.mode!=='game') return 0; const b=game.ball, h=b.holder||b.passTo; if(a===h||c===h||a.screenSet||c.screenSet) return 1; return a.box===c||c.box===a||b.state==='shot'||b.state==='loose'?2:0; }

// ---------- who gives way ----------
function claMass(p){   // how hard he is to move: his weight, and how he stands
  if(p.hang>0||p.state==='dunk') return 9; if(p.screenSet) return massOf(p)*3; const v=Math.hypot(p.vx,p.vz); let m=massOf(p)*(.90+.10*(p.sta??100)/100)*(.86+.0024*(p.a.inside||60)); if(p.state==='layup') return m*1.8;
  if(p.y>.05) m*=.8; else if(p.box) m*=1.4; else if(isDefStance(p)) m*=1+.22*(1-smooth((v-1)/2.2)); else if(p.clS>.3) m*=1.12; if(p.stumbleT>0) m*=.75; return m; }
function claPush(p,x,z,rx,rz){   // a push: x, z: by how much it changes his speed, at the place rx, rz from the middle of him. The drawn body goes with it at once, not a tenth of a second later like with everything he does himself
  p.vx+=x; p.vz+=z; if(p.gr){ p.gr.vx+=x; p.gr.vz+=z; } const J=p.cj||(p.cj={x:0,z:0,w:0,t:0}); J.x+=x; J.z+=z; J.w+=rz*x-rx*z; J.t=game.time; }
function claPair(a,c,key,dt){   // two opponents who are near each other, once per step of the rules
  const now=game.time, A=claShape(a,_clA), C=claShape(c,_clC), N=claNear(A,C,_clN), nx=N.nx, nz=N.nz, gap=N.d-A.r-C.r, wx=a.vx-c.vx, wz=a.vz-c.vz, v=wx*nx+wz*nz;   // v: how fast they come together
  if(gap<.12&&(a.state==='dunk'||c.state==='dunk')){ if(a.state==='dunk') dunkMeets(a,c,v); else dunkMeets(c,a,v); }
  if(gap>CLA.gap){ const X=faceRoom(a,c,nx,nz)*.8; if(X>0&&gap<CLA.gap+X&&v<1.6){ const s=1-(gap-CLA.gap)/X, f=2.4*s*(1-smooth((v-.6)/1))*dt; a.vx-=nx*f; a.vz-=nz*f; c.vx+=nx*f; c.vz+=nz*f; } return; }   // nobody stands with his nose in the other one's face for long
  const pen=CLA.gap-gap, T=CLT[key], Ma=claMass(a), Mc=claMass(c), sa=Mc/(Ma+Mc), sc=1-sa; if(!(now-T<CLA.again&&now>=T)) claHit(a,c,nx,nz,v,sa,sc); CLT[key]=now;
  contactFoul(a,c,nx,nz); if(a.screenSet){ c.screenedT=Math.max(c.screenedT,.5); onScreened(c,a); } else if(c.screenSet){ a.screenedT=Math.max(a.screenedT,.5); onScreened(a,c); }
  const f=clamp(CLA.k*pen+CLA.c*Math.min(1,pen/CLA.x0)*v,0,CLA.most), tx=-nz, tz=nx, vt=wx*tx+wz*tz, g=clamp(vt*9,-CLA.mu*f,CLA.mu*f), X=(nx*f+tx*g)*dt, Z=(nz*f+tz*g)*dt;
  claPush(a,-X*sa,-Z*sa,N.x-a.x,N.z-a.z); claPush(c,X*sc,Z*sc,N.x-c.x,N.z-c.z); const P=clamp(f/26,0,1); for(const p of [a,c]){ p.clP=Math.max(p.clP||0,(p.clP||0)+(P-(p.clP||0))*Math.min(1,dt*18)); p.clO=p===a?c:a; }
  if(pen>CLA.deep){ const q=Math.min(pen-CLA.deep,1.8*dt); if(!(a.hang>0)){ a.x-=nx*q*sa; a.z-=nz*q*sa; } if(!(c.hang>0)){ c.x+=nx*q*sc; c.z+=nz*q*sc; } }   // never into each other
}
function claHit(a,c,nx,nz,v,sa,sc){   // they have just met: n points from a to c, v is how fast they closed
  if(!(v>.6)) return; const ia=Math.max(0,a.vx*nx+a.vz*nz), ic=Math.max(0,-(c.vx*nx+c.vz*nz)), q=ia/(ia+ic||1), r=.90+.20*Math.random();   // q: 1: a ran into c, 0: c ran into a. Who runs into somebody knows it, the other one has to take it
  claTake(a,-nx,-nz,v*sa*1.2*lerp(1.18,.70,q)*r,q,c,v); claTake(c,nx,nz,v*sc*1.2*lerp(.70,1.18,q)*(2-r),1-q,a,v); if(v>1.2) sBump(clamp((v-1)/3.4,.05,1),{x:(a.x+c.x)/2,y:1.1,z:(a.z+c.z)/2});
  if(v>1.35&&typeof camBump==='function'){ const w=v*sc>v*sa?1:-1; camBump(clamp((v-.7)*.30,0,.9),(a.x+c.x)/2,(a.z+c.z)/2,nx*w,nz*w); }
  const down=a.clD>0||c.clD>0; if((down||v>2.8)&&typeof flowHit==='function') flowHit(down?.85:clamp(.25+(v-2.8)*.3,.25,.65)); }   // the picture feels it too, and time stands still for a blink
function claTake(p,x,z,k,own,o,v){   // what one of them has to do now to stay on his feet. k: by how much he was knocked off his speed (m/s), own: how much of it was his own doing
  const now=game.time, set=p.screenSet||p.box===o, has=game.ball.holder===p; p.clashT=now; p.clB=set?.4:lerp(1,p.clS>.35?.30:.5,smooth((own-.35)/.4)); p.clK=set?k*.4:k; p.clV=v; if(p.y>.05||p.fall>0) return;
  if(k>.4&&!p.screenSet) p.jam=now+.16+.26*Math.min(1,k*.6); { const q=set?.6:1-clamp((k-.4)/1.4,0,.85); p.pax=(p.pax||0)*q; p.paz=(p.paz||0)*q; } if(set||p.state!=='idle') return;   // his feet lose their push and have to find it again
  if(!has&&k>2.3&&!isUser(p)&&x*Math.sin(p.yaw)+z*Math.cos(p.yaw)<-.3&&Math.random()<clamp((k-2.1)*.38,0,.4)){ p.clD=now+.13+.05*Math.random(); p.stumbleT=Math.max(p.stumbleT,.4); return; } if(k>1.6) p.stumbleT=Math.max(p.stumbleT,has?clamp((k-1.7)*.16,0,.2):Math.min(isUser(p)?.26:.42,.10+(k-1.6)*.24)); }
function claDown(p){   // his feet do not catch up with him any more: he is thrown back first, and then he sits down
  if(!p.clD||game.time<p.clD) return; const ok=game.time-p.clD<.1&&p.state==='idle'&&!(p.y>.05)&&!(p.fall>0)&&!(p.hang>0)&&!p.screenSet&&game.ball.holder!==p; p.clD=0; if(ok){ p.fall=1.85; p.stumbleT=0; } }
function claOff(p){ const t=game.time-(p.clashT??-9); return t>=0&&t<.8?1+1.2*clamp(((p.clV||0)-.7)/2,0,1)*(1-smooth((t-.3)/.5)):1; }   // a shot right after a hit goes further astray: by how much

// ---------- how it goes through the body ----------
// The push comes in at the chest: the chest is thrown back, the head follows, the arms and the hips are heavier and stay behind for a moment. Then his muscles catch him.
// see: how far ahead he looks for the other one's body (s); lean: how fast the chest starts to tip (rad/s) for every m/s his speed is changed by; w, d: how quickly he straightens up again, and how much he sways past it; tw: the same for a push on one shoulder; head: how the head follows; sink: how his knees give; in, tip, dip, early, fold: how far he turns the shoulder in, leans on the other one and lowers that shoulder, how long before they meet (s), and how far he is bent forward at the most; most, abs: how far a push can bend him, and how far he can be bent backwards, forwards and to the side all in all; soft: how quickly a push reaches his spine (per second)
const CLP={lean:4.9, w:10.5, d:.56, most:.80, tw:26, ww:10.5, wd:.6, head:[15,.36,.85], sink:.85, sw:11, in:.66, tip:.42, dip:.20, early:.26, fold:.74, see:.015, soft:42, abs:[.34,.95,.40]}, CLP_F=[['fx','vx'],['fz','vz'],['fw','vw']], CLP_S=[CLP.abs[2],CLP.abs[2]];
const CLP_B=[[.22,[0]],[.55,[1]],[.85,[2]],[1,[3]],[.90,[4,5]],[.60,[6,7,8,9,10,11,12,13]]], _clq=new THREE.Quaternion(), _clv=new THREE.Vector3();
const claK=m=>m.cl||(m.cl={x:0,z:0,vx:0,vz:0,fx:0,fz:0,fw:0,w:0,vw:0,d:0,vd:0,hx:0,hz:0,ux:0,uz:0,si:0,sd:1,ps:0,lx:0,lz:0});
function claTurn(Q,x,z){ const a=Math.hypot(x,z); if(a<.0015) return; const v=_clv.set(z/a,0,-x/a); for(const [f,L] of CLP_B) for(const i of L) Q[i].premultiply(_clq.setFromAxisAngle(v,a*f)); }
function claLean(p,m,Q,h,dt){   // before they meet, and as long as they push: the man with the ball goes in with the shoulder that is away from the ball, low; the one in his way takes it with his chest and leans against it
  const K=claK(m), R=p.tk, st=p.state, P=p.clP||0; let si=0, lx=0, lz=0;
  if(!(p.y>.02)&&!(p.fall>0)&&!(p.hang>0)){
    if(game.ball.holder===p&&(st==='idle'||st==='move'&&p.mv.type!=='spin')){ const v=Math.hypot(p.vx,p.vz), u=smooth((v-.5)/1.2); let nx=0, nz=0, X0=0; if(u>0) for(let n=0;n<_tcn;n++){ const N=_tcN[n]; if(!claOpp(p,N.o)||N.d>2.6||N.o.y>.4) continue; const X=N.s[10], Z=N.s[12], D=Math.hypot(X,Z)||1e-3, x=X/D, z=Z/D, go=N.vx*x+N.vz*z, near=N.o===p.clO?P*.9:0, w=smooth((z+.45)/.55)*u*Math.max(smooth((go-.3)/1.4)*smooth((CLP.early+.10-(D-.31*h)/Math.max(go,.5))/.22),near); if(w>si){ si=w; nx=x; nz=z; X0=X; } }
      if(si>0){ if(K.si*K.si<.0144) K.sd=Math.abs(X0)>.07*h?(X0>0?1:-1):(p.ballSideCur||p.ballSide||1)>0?-1:1; const u3=_clv.set(0,1,0).applyQuaternion(Q[3]), room=clamp((CLP.fold-Math.atan2(u3.x*nx+u3.z*nz,u3.y))/CLP.tip,0,1), lo=si*(.55+.45*smooth((v-1.5)/2)); lx=nx*CLP.tip*lo*room+K.sd*CLP.dip*lo; lz=nz*CLP.tip*lo*room; } }   // who is already low does not go any lower
    else if(R&&R.o&&P>.02&&(R.k==='guard'||R.k==='box'||R.k==='boxed'||R.k==='off'||R.k==='held')){ let N=null; for(let n=0;n<_tcn;n++) if(_tcN[n].o===R.o) N=_tcN[n]; if(N){ const D=Math.hypot(N.s[10],N.s[12])||1e-3, w=(R.k==='box'?.17:.13)*P/D; lx=N.s[10]*w; lz=N.s[12]*w; } } }
  p.clS=si; motFollow(K,'si',si*K.sd,si?15:7,dt); motFollow(K,'lx',lx,14,dt); motFollow(K,'lz',lz,14,dt); claTurn(Q,K.lx,K.lz); const a=-CLP.in*K.si; if(Math.abs(a)>.003) for(const [f,L] of _wind) for(const i of L) Q[i].premultiply(_clq.setFromAxisAngle(_up,a*f)); }
function claBrace(p,h){   // somebody runs at him: how much he already straightens up for it, so that he takes it with his chest and not with his head (0 to 1)
  let b=0; for(let n=0;n<_tcn;n++){ const N=_tcN[n]; if(!claOpp(p,N.o)||N.o.y>.3) continue; const X=N.s[10], Z=N.s[12], D=Math.hypot(X,Z)||1e-3, go=(N.vx*X+N.vz*Z)/D; if(go<1||Z<0) continue; b=Math.max(b,smooth((.24-(D-.31*h)/go)/.13)*smooth((go-1)/1.2)*smooth((Z/D-.2)/.4)); } return b; }
function claTakeUp(p,m,yaw){   // what the rules have pushed him by since the last picture
  const J=p.cj, K=claK(m), S=m.fs; if(!J||!(J.x||J.z||J.w)) return; const l=Math.hypot(J.x,J.z), f=l>3.4?3.4/l:1, x=J.x*f, z=J.z*f, c=Math.cos(yaw), s=Math.sin(yaw), g=CLP.lean*(game.time-(p.clashT||-9)<.6?p.clB||1:1); if(S&&S.vx!==undefined){ S.vx+=x; S.vz+=z; }
  if(!(p.fall>0)&&!(p.hang>0)){ K.fx+=(x*c-z*s)*g; K.fz+=(x*s+z*c)*g; K.fw+=clamp(J.w,-.5,.5)*CLP.tw*(p.clB||1); if(!(p.y>.02)) K.vd+=Math.hypot(x,z)*CLP.sink*p.h/1.98; const n=Math.hypot(K.fx,K.fz); if(n>14){ K.fx*=14/n; K.fz*=14/n; } K.fw=clamp(K.fw,-7,7); p.yawV=(p.yawV||0)+clamp(J.w*7,-1.6,1.6)*(p.state==='idle'?1:.3); } J.x=J.z=J.w=0; }
function claBend(p,m,Q,hip,h,dt){   // the last thing that happens to the trunk: nothing smooths this out again
  const K=claK(m), n=4, q=dt/n; if(!(dt>0)&&!K.x&&!K.z) return; if(p.fall>0||p.hang>0){ const e=Math.exp(-dt*9); for(const k of ['x','z','vx','vz','fx','fz','fw','w','vw','d','vd','hx','hz','ux','uz']) K[k]*=e; }
  for(let i=0;i<n&&dt>0;i++){ const u=1-Math.exp(-CLP.soft*q); for(const [f,v] of CLP_F){ const g=K[f]*u; K[f]-=g; K[v]+=g; } const W=CLP.w, D=2*CLP.d*W; K.vx+=(-W*W*K.x-D*K.vx)*q; K.vz+=(-W*W*K.z-D*K.vz)*q; K.x+=K.vx*q; K.z+=K.vz*q; const T=CLP.ww; K.vw+=(-T*T*K.w-2*CLP.wd*T*K.vw)*q; K.w+=K.vw*q; const S=CLP.sw; K.vd+=(-S*S*K.d-2*S*K.vd)*q; K.d+=K.vd*q; const [H,d]=CLP.head; K.ux+=(H*H*(K.x-K.hx)+2*d*H*(K.vx-K.ux))*q; K.uz+=(H*H*(K.z-K.hz)+2*d*H*(K.vz-K.uz))*q; K.hx+=K.ux*q; K.hz+=K.uz*q; }
  let x=K.x, z=K.z; const a=Math.hypot(x,z); if(a<.002&&Math.abs(K.w)<.003) return; { const f=a>1e-4?motSoft(a,CLP.most)/a:1; x*=f; z*=f; }
  { const u=_clv.set(0,1,0).applyQuaternion(Q[3]), X=Math.atan2(u.x,u.y), Z=Math.atan2(u.z,u.y), lim=(v,o,b)=>{ const w=o+v, c=w<-b[0]?-b[0]-.10*(1-Math.exp((w+b[0])/.10)):w>b[1]?b[1]+.10*(1-Math.exp((b[1]-w)/.10)):w; return v<0?Math.min(0,Math.max(v,c-o)):Math.max(0,Math.min(v,c-o)); }; x=lim(x,X,CLP_S); z=lim(z,Z,CLP.abs); } claTurn(Q,x,z);   // from wherever he was: a back only bends so far
  if(Math.abs(K.w)>.002) for(const [g,L] of _wind) for(const i of L) Q[i].premultiply(_clq.setFromAxisAngle(_up,clamp(K.w,-.6,.6)*g)); }
function claHead(m,Q){ const K=m.cl; if(!K) return; const x=(K.hx-K.x)*CLP.head[2], z=(K.hz-K.z)*CLP.head[2], a=Math.hypot(x,z); if(a<.002) return; const v=_clv.set(z/a,0,-x/a), b=Math.min(a,.42); Q[4].premultiply(_clq.setFromAxisAngle(v,b*.5)); Q[5].premultiply(_clq.setFromAxisAngle(v,b)); }   // the head stays where it was for a moment, then it is whipped after the chest
function claFly(p){ const t=game.time-(p.clashT??-9); return t>=0&&t<.75?clamp(((p.clK||0)-.6)/1.0,0,1)*smooth(t/.09)*(1-smooth((t-.24)/.42)):0; }   // how much his arms are out to keep his balance
