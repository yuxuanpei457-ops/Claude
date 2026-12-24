// Bodies that meet. Players are solid people: two who come close lean on each other, a forearm comes up between them, the one who is hit gives way
// for a moment and catches himself, and no head or arm goes into somebody else. While a shot is in the air the defenders turn round and keep their man
// behind their back, the others get their knees and hands ready for the ball.
'use strict';

// ---------- how big somebody is ----------
// The trunk as four slices (hips, belly, chest, and last the top of the chest), the two shoulders and the head: joint, up, forward, half width, half depth, half height; all in body heights.
const TC_S=[[0,-.005,.010,.101,.065,.060],[1,.012,.029,.087,.067,.045],[3,.032,.024,.097,.068,.060],[7,0,0,.043,.043,.050],[11,0,0,.043,.043,.050],[5,.050,.009,.052,.062,.068],[3,.112,.010,.083,.055,.050]], TC_L=[0,1,1,2,2,3,2];
const _tc1=new THREE.Vector3(), _tc2=new THREE.Vector3(), _tc3=new THREE.Vector3(), _tcq=new THREE.Quaternion(), _tcOwn=new Float32Array(35), _tcOld=new Float32Array(18), _tcP=Array.from({length:12},()=>new THREE.Vector3());
const _tcN=Array.from({length:12},()=>({o:null,h:2,d:9,vx:0,vy:0,vz:0,s:new Float32Array(35),a:new Float32Array(18),l:new Float32Array(18),v:new Float32Array(18)})); let _tcn=0;   // the people around the one who is being drawn, seen from him
function tcSlices(pos,Q,h,o){ for(let k=0;k<7;k++){ const S=TC_S[k], j=S[0], a=k*5, v=_tc1.set(0,S[1]*h,S[2]*h).applyQuaternion(Q[j]).add(pos[j]), f=_tc2.set(0,0,1).applyQuaternion(Q[j]), l=Math.hypot(f.x,f.z)||1; o[a]=v.x; o[a+1]=v.y; o[a+2]=v.z; o[a+3]=f.x/l; o[a+4]=f.z/l; } return o; }
function tcRad(k,h,fx,fz,nx,nz){ const S=TC_S[k], f=(nx*fx+nz*fz)/S[4], l=(nx*fz-nz*fx)/S[3]; return h/Math.sqrt(f*f+l*l); }   // from the middle of slice k to its edge, towards (nx,nz)
function tcKeep(p,pos,Q,dt){ tcSlices(pos,Q,p.h,p.tb||(p.tb=new Float32Array(35))); const T=p.ta||(p.ta=new Float32Array(18)), V=p.tv||(p.tv=new Float32Array(18)); _tcOld.set(T); for(let i=0;i<2;i++){ const cl=i?10:6, E=pos[cl+2], W=pos[cl+3], t=_tc1.set((i?-1:1)*.075*p.h,0,0).applyQuaternion(Q[cl+3]); [E,W].forEach((v,k)=>{ const e=i*9+k*3; T[e]=v.x; T[e+1]=v.y; T[e+2]=v.z; }); const e=i*9+6; T[e]=W.x+t.x; T[e+1]=W.y+t.y; T[e+2]=W.z+t.z; } if(dt>.002) for(let i=0;i<18;i++) V[i]+=((dt<.1?clamp((T[i]-_tcOld[i])/dt,-7,7):0)-V[i])*.6;   // V: how fast his arms move
  const L=p.tg||(p.tg=new Float32Array(18)); for(let i=0;i<2;i++){ const th=i?18:14, H=pos[th], N=pos[th+1], F=pos[th+2], e=i*9; L[e]=H.x*.7+N.x*.3; L[e+1]=H.y*.7+N.y*.3; L[e+2]=H.z*.7+N.z*.3; L[e+3]=N.x; L[e+4]=N.y; L[e+5]=N.z; L[e+6]=F.x; L[e+7]=F.y; L[e+8]=F.z; } }   // as he is drawn now, for those who are drawn after him
function tcAround(p,c,s,px,py,pz){   // fills _tcN: everybody within reach, in the frame of p
  _tcn=0; const L=p.tl; if(!L) return; for(const o of L){ if(!o.tb||_tcn>=12||o.fall>0) continue; const N=_tcN[_tcn++], yo=o.ryaw??o.yaw, co=Math.cos(yo), so=Math.sin(yo), dx=(o.rx??o.x)-px, dz=(o.rz??o.z)-pz, dy=(o.rig.g.position.y)-py, T=o.tb, A=N.s; N.o=o; N.h=o.h; N.d=Math.hypot(dx,dz); N.hs=p.hs&&p.hs.get(o)||0; { const vx=(p.vx||0)-(o.vx||0), vz=(p.vz||0)-(o.vz||0); N.vx=vx*c-vz*s; N.vz=vx*s+vz*c; N.vy=(p.y>.02?p.vy||0:0)-(o.y>.02?o.vy||0:0); }
    for(let a=0;a<35;a+=5){ const wx=dx+T[a]*co+T[a+2]*so, wz=dz-T[a]*so+T[a+2]*co, gx=T[a+3]*co+T[a+4]*so, gz=-T[a+3]*so+T[a+4]*co; A[a]=wx*c-wz*s; A[a+1]=T[a+1]+dy; A[a+2]=wx*s+wz*c; A[a+3]=gx*c-gz*s; A[a+4]=gx*s+gz*c; }
    for(const [F,G1] of [[o.ta,N.a],[o.tg,N.l]]) if(F) for(let a=0;a<18;a+=3){ const wx=dx+F[a]*co+F[a+2]*so, wz=dz-F[a]*so+F[a+2]*co; G1[a]=wx*c-wz*s; G1[a+1]=F[a+1]+dy; G1[a+2]=wx*s+wz*c; }
    if(o.tv) for(let a=0;a<18;a+=3){ const F=o.tv, wx=F[a]*co+F[a+2]*so, wz=-F[a]*so+F[a+2]*co; N.v[a]=wx*c-wz*s; N.v[a+1]=F[a+1]; N.v[a+2]=wx*s+wz*c; } else N.v.fill(0); }
}
function bodyFront(p,dt){ const b=game.ball, v=Math.hypot(p.vx,p.vz), f=p.y>.05||p.fall>0||p.state==='shoot'||p.state==='jump'?.134:p.state==='steal'||isDefStance(p)?.182:b.holder===p?.150+.032*smooth(v/1.4):.134+.048*smooth((v-1.2)/2.4); p.fg=p.fg===undefined?f:p.fg+(f-p.fg)*(1-Math.exp(-dt*6)); }   // the lower and the faster he goes, the further his head and his shoulders are ahead of his hips
function bodyGirth(p,nx,nz){ const c=Math.cos(p.yaw), s=Math.sin(p.yaw), f=nx*s+nz*c, l=nx*c-nz*s; return p.h/Math.sqrt((l/.152)**2+(f/(f>0?p.fg||.134:.106))**2); }   // on the floor: he is wide, and not as deep; p.fg: how far he sticks out in front

// ---------- who has to do with whom ----------
const TC={near:1.6,see:.10,lead:.055};
function touchStep(dt){   // once per picture, before anybody is drawn
  const P=game.players, F=game.refs||[], all=P.concat(F); for(const p of all){ (p.tl||(p.tl=[])).length=0; }
  for(let i=0;i<all.length;i++){ const a=all[i]; if(!a.rig||!a.rig.human) continue; const ax=a.rx??a.x, az=a.rz??a.z; for(let j=i+1;j<all.length;j++){ const o=all[j]; if(!o.rig||!o.rig.human) continue; const dx=(o.rx??o.x)-ax, dz=(o.rz??o.z)-az; if(dx*dx+dz*dz<TC.near*TC.near&&Math.abs((o.ry??o.y??0)-(a.ry??a.y??0))<1.4){ a.tl.push(o); o.tl.push(a); tcHeads(a,o); } } }
  for(const p of P) tcRole(p);
}
function tcHeads(a,o){   // two heads that come together go past each other, and both men keep to the side they have begun with (seen by either of them it is the same side)
  if(!a.tb||!o.tb) return; const M=a.hs||(a.hs=new Map()), W=o.hs||(o.hs=new Map()), ya=a.ryaw??a.yaw, yo=o.ryaw??o.yaw, ca=Math.cos(ya), sa=Math.sin(ya), co=Math.cos(yo), so=Math.sin(yo), A=a.tb, O=o.tb;
  const dx=(a.rx??a.x)-(o.rx??o.x)+A[25]*ca+A[27]*sa-O[25]*co-O[27]*so, dz=(a.rz??a.z)-(o.rz??o.z)-A[25]*sa+A[27]*ca+O[25]*so-O[27]*co; if(dx*dx+dz*dz>.42){ if(M.size){ M.delete(o); W.delete(a); } return; }
  const l=dx*ca-dz*sa, h=game.ball.holder; let s=M.get(o); if(s===undefined) s=Math.abs(l)>.05?Math.sign(l):h===a||h===o?(h.ballSide>0?-1:1):-1; else if(s*l<-.14) s=-s; M.set(o,s); W.set(a,s); }
function faceRoom(a,o,nx,nz){   // two opponents who look each other in the face stay further apart than two shoulders, or a chest and a back: how much further (n points from a to o)
  if(a.team===o.team||a.y>.05||o.y>.05) return 0; return .095*(a.h+o.h)*.5*smooth((Math.sin(a.yaw)*nx+Math.cos(a.yaw)*nz-.45)/.4)*smooth((-Math.sin(o.yaw)*nx-Math.cos(o.yaw)*nz-.45)/.4); }
// People see each other coming. Two who are going to run into each other used to notice it in the last hand's breadth and were stopped there as by a wall, harder than any legs could do it. Now whoever is on his way into somebody
// brakes in time, just as late as good legs allow, and who is only passing goes a little out of the way. Nobody is pushed by it: everyone holds back his own speed.
// see: from how near on (m); t: how many seconds ahead; soft: how fast they may still touch (m/s); brake: they begin when it takes this much (m/s2), most: and never more; side: going round; gap: how much room they leave
const AHEAD={on:true,see:3.2,t:.85,soft:.7,brake:6,most:13,side:4.5,gap:.12};
function bodyAhead(a,c,dx,dz,d,dt){
  if(!AHEAD.on||a.fall>0||c.fall>0||a.y>.3&&c.y>.3||Math.abs(a.y-c.y)>.9||a.hang>0||c.hang>0) return; const rx=c.vx-a.vx, rz=c.vz-a.vz, vv=rx*rx+rz*rz, t=-(dx*rx+dz*rz)/(vv||1); if(!(t>0)||t>AHEAD.t||vv<1.2) return;
  const mx=dx+rx*t, mz=dz+rz*t, miss=Math.hypot(mx,mz), nx=dx/d, nz=dz/d, H=bodyGirth(a,nx,nz)+bodyGirth(c,-nx,-nz); if(miss>H+AHEAD.gap) return; const h=game.ball.holder||game.ball.passTo, scr=a.screenSet||c.screenSet, tight=a.team!==c.team&&(a===h&&manOf(c)===a||c===h&&manOf(a)===c)||a.box===c||c.box===a;
  const own=p=>!p.ref&&p.team<2&&(p.state==='idle'||p.state==='steal')&&p.y<.02&&!(p.biteT>0)&&!(p.stumbleT>0);
  const biz=claBiz(a,c), soft=biz?CLA.soft[biz-1]:AHEAD.soft; if(!scr&&miss<H){ const v=Math.sqrt(vv), s=Math.max(.05,v*t-Math.sqrt(H*H-miss*miss)), need=v>soft?(v-soft)**2/(2*s):0; if(need>AHEAD.brake){ const f=Math.min(need,AHEAD.most)*dt, va=a.vx*nx+a.vz*nz, vc=-(c.vx*nx+c.vz*nz), A=own(a)&&a!==game.ball.holder?Math.max(0,va):0, C=own(c)&&c!==game.ball.holder?Math.max(0,vc):0, S=Math.max(0,va)+Math.max(0,vc)||1; if(A){ const q=Math.min(A,f*A/S); a.vx-=nx*q; a.vz-=nz*q; } if(C){ const q=Math.min(C,f*C/S); c.vx+=nx*q; c.vz+=nz*q; } } }   // each of them brakes what he himself runs towards the other; only the man with the ball does not: he drives
  if(tight||scr||miss<1e-3) return; const k=Math.min(AHEAD.side,2*(H+AHEAD.gap-miss)/(t*t))*smooth((AHEAD.t-t)/.25)*dt, ex=mx/miss, ez=mz/miss, go=p=>own(p)&&!isUser(p)&&p!==h&&!laneLate(p)?smooth((Math.hypot(p.vx,p.vz)-.9)/.8):0, ka=go(a), kc=go(c), n=ka+kc||1;   // round each other: the way they are going to miss each other anyway
  a.vx-=ex*k*ka/n; a.vz-=ez*k*ka/n; c.vx+=ex*k*kc/n; c.vz+=ez*k*kc/n;
}
const ROOM={d:1.02,k:3,out:1.1}, _room={x:0,z:0};
function ownRoom(p,x,z){   // away from the ball a defender keeps an arm's length from the man he watches: he does not walk into him, and gives way when the man comes closer (x,z: the speed he wants)
  const v=_room, b=game.ball; v.x=x; v.z=z; claStand(p,v); if(p.team>1||p.team===game.off||p.box||game.mode!=='game'||b.state!=='held'&&b.state!=='pass') return v;
  for(const o of game.players){ if(o.team===p.team||o===b.holder||o===b.passTo||o.screenSet||o.fall>0||o.y>.05||o.state!=='idle') continue; const dx=o.x-p.x, dz=o.z-p.z, d=Math.hypot(dx,dz); if(d>1.6||d<.05) continue;
    const nx=dx/d, nz=dz/d, c=(v.x-o.vx)*nx+(v.z-o.vz)*nz-(d-ROOM.d*(p.h+o.h)*.25)*ROOM.k; if(c>0){ const q=Math.min(c,ROOM.out); v.x-=nx*q; v.z-=nz*q; } } return v; }
function tcGap(a,o){ if(CLA.on&&a.team!==o.team&&a.team<2&&o.team<2) return claGap(a,o)-.05; const dx=(o.rx??o.x)-(a.rx??a.x), dz=(o.rz??o.z)-(a.rz??a.z), d=Math.hypot(dx,dz)||1e-3; return d-bodyGirth(a,dx/d,dz/d)-bodyGirth(o,-dx/d,-dz/d)-faceRoom(a,o,dx/d,dz/d); }   // how much room there is between two bodies
function tcRole(p){   // what he does with the man next to him: p.tk {k what, o who, w how much}
  const R=p.tk||(p.tk={k:'',o:null,w:0}), b=game.ball, now0=game.time; let k='', o=null, w=0; const live=game.mode==='game'&&b&&b.state!=='dead'&&!(game.ft&&!game.ft.live)&&!game.inb&&!(game.jb&&!game.jb.tipped);
  if(live&&!(p.fall>0)&&!(p.hang>0)){ const has=b.holder===p, near=(q,r)=>{ const g=tcGap(p,q); return 1-smooth((g-.08)/r); }; let best=null, bg=9; for(const q of p.tl) if(q.team<2&&q.team!==p.team&&!(q.fall>0)){ const g=tcGap(p,q); if(g<bg){ bg=g; best=q; } }
    const shot=b.state==='shot'||b.state==='loose'&&b.fromShot;
    if(p.box&&p.tl.includes(p.box)){ k='box'; o=p.box; w=near(o,.35); }
    else if(p.screenSet){ k='screen'; o=best; w=1; }
    else if(tcCalls(p)){ k='call'; o=best; w=1; }
    else if(shot&&(o=p.tl.find(q=>q.box===p))){ k='boxed'; w=near(o,.35); }
    else if(best&&has&&(p.state==='idle'||p.state==='move')){ k='drive'; o=best; w=near(o,.30); }
    else if(best&&best===b.holder&&(p.state==='idle'||p.state==='steal')){ k='guard'; o=best; w=near(o,.26); }
    else if(best&&best.screenSet&&p.state==='idle'){ k='hit'; o=best; w=near(o,.28); }
    else if(best&&p.state==='idle'&&!shot&&Math.hypot(best.vx-p.vx,best.vz-p.vz)<2.6){ k=p.team===game.off?'held':'off'; o=best; w=near(o,.20); }
    else o=best;
    if(has&&best&&p.state==='idle'&&bg<.45&&!p.passW&&!(p.catchT>0)){ const x=((best.rx??best.x)-(p.rx??p.x))*Math.cos(p.yaw)-((best.rz??best.z)-(p.rz??p.z))*Math.sin(p.yaw), sd=p.ballSide>0?1:-1; const cT=p.mo&&p.mo.ball?p.mo.ball.chT:undefined; if(x*sd>.16){ if(!(p.sideAt>now0-1.1&&p.sideAt<=now0)&&!(cT>now0-1.1&&cT<=now0)){ if(p.sideW===undefined||!(now0-p.sideW<.5&&now0>=p.sideW)) p.sideW=now0; if(now0-p.sideW>.14){ p.ballSide=p.ballSideCur=-sd; p.sideAt=now0; p.sideW=undefined; } } } else p.sideW=undefined; }   // he keeps his body between the man and the ball: the ball goes to the other hand
  }
  if(!k||!(w>.01)){ R.k=''; R.w=0; if(o) R.o=o; return; } if(R.k!==k||R.o!==o) R.t0=game.time; R.k=k; R.o=o; R.w=w;
}

// ---------- the trunk ----------
const TC_M=[0,1,1.9,3.1];   // how far a lean that moves the chest by 1 carries the hips, the chest, the shoulders, the head
const _tcB=[0,1,2,3].map(()=>({v:0,x:0,z:0,w:0})), _tcS=[0,1,2,3].map(()=>({x:0,z:0})), _tcO={px:0,pz:0,ex:0,ez:0,nx:0,nz:0};
function tcShare(p,o){ if(claOpp(p,o)){ const a=p.clS||0, b=o.clS||0; if(a>.25||b>.25) return a>b?.3:1; } const set=q=>q.screenSet||q.box||q.ref&&Math.hypot(q.vx,q.vz)<.3, a=set(p), b=set(o); return a===b?.9:a?.25:1; }   // the one who has his feet set hardly gives way
function tcOwn(Q,hip,off,h,low){ const X=_tcP; X[0].addVectors(off[14],off[18]).multiplyScalar(-.5*h).applyQuaternion(Q[0]).add(hip); X[0].y-=low; for(let i=1;i<6;i++) X[i].copy(off[i]).multiplyScalar(h).applyQuaternion(Q[i-1]).add(X[i-1]); X[6].copy(off[6]).multiplyScalar(h).applyQuaternion(Q[3]).add(X[3]); X[7].copy(off[7]).multiplyScalar(h).applyQuaternion(Q[6]).add(X[6]); X[10].copy(off[10]).multiplyScalar(h).applyQuaternion(Q[3]).add(X[3]); X[11].copy(off[11]).multiplyScalar(h).applyQuaternion(Q[10]).add(X[10]); return tcSlices(X,Q,h,_tcOwn); }
function tcOver(O,h,N,see){   // how deep the levels of his body are inside one other person (negative: how much room is left), and which way out
  const A=N.s, ho=N.h; for(const q of _tcB){ q.v=-9; q.x=q.z=q.w=0; }
  for(let k=0;k<7;k++){ const a=k*5, B=_tcB[TC_L[k]]; for(let l=0;l<7;l++){ const e=l*5, hd=k===5&&l===5&&N.hs?1:0, dy=Math.abs(O[a+1]-A[e+1]), v=TC_S[k][5]*h+TC_S[l][5]*ho+hd*.16; if(dy>=v) continue; let x=O[a]-A[e], z=O[a+2]-A[e+2], D=Math.hypot(x,z); if(D<.02){ x=-A[0]; z=-A[2]; const q=Math.hypot(x,z)||1; x/=q; z/=q; } else { x/=D; z/=D; }
      if(see>0){ const c=N.vx*x+N.vz*z; if(c<0) D=Math.min(D,Math.hypot(Math.max(D*.35,D+c*see),(N.vx*z-N.vz*x)*see)); }   // where they will be in a moment: he braces before they meet
      let ov=(tcRad(k,h,O[a+3],O[a+4],x,z)+tcRad(l,ho,A[e+3],A[e+4],x,z))*Math.sqrt(Math.max(0,1-(dy/(v-hd*.16))**2))-D;
      if(hd){ const X=O[a]-A[e], Z=O[a+2]-A[e+2], R=Math.hypot(X,Z)||1, fr=smooth((-A[e+4]-.2)/.5)*smooth((O[a+4]-.2)/.5)*smooth((-Z/R-.1)/.4);   // face to face: not nose against nose, each head goes to its own side
        if(fr>0){ const t=see*2.4, cx=X+N.vx*t, cz=Math.min(-.03,Z+Math.max(0,N.vz)*t), a1=.052*(h+ho)+.012, b1=.062*(h+ho)+.10, nx=N.hs*.95, nz=-.31, P=(nx/a1)**2+(nz/b1)**2, H=cx*nx/(a1*a1)+cz*nz/(b1*b1), C=(cx/a1)**2+(cz/b1)**2-(1-(dy/v)**2), D2=H*H-P*C, q=D2>0?(-H+Math.sqrt(D2))/P:-.2;
          ov=lerp(ov,q,fr); x=lerp(x,nx,fr); z=lerp(z,nz,fr); const r=Math.hypot(x,z)||1; x/=r; z/=r; } }
      if(ov>0){ const w=ov*ov; if(!(B.w>0)) B.x=B.z=0; B.x+=x*w; B.z+=z*w; B.w+=w; if(ov>B.v) B.v=ov; } else if(ov>B.v){ B.v=ov; B.x=x; B.z=z; } } }
  for(const q of _tcB){ const l=Math.hypot(q.x,q.z); if(l>1e-12){ q.x/=l; q.z/=l; } }
}
function tcDuck(O,h,N,o,most){   // his head gives way to an arm of the other one that comes past it: by what is missing now or in the next tenth of a second (o: where that is added)
  const A=N.s, F=N.a, V=N.v, R=.054*h+.024*N.h+.010; let b=0, bx=0, bz=0;
  for(let t=0;t<.13;t+=.04){ const hx=O[25]+N.vx*t, hy=O[26]+N.vy*t, hz=O[27]+N.vz*t; for(let i=0;i<4;i++){ const e=(i>>1)*9, up=!(i&1), s=15+(i>>1)*5, m=up?e:e+6;   // the upper arm; the forearm with the hand
      const x0=up?A[s]:F[e]+V[e]*t, y0=up?A[s+1]:F[e+1]+V[e+1]*t, z0=up?A[s+2]:F[e+2]+V[e+2]*t, ux=F[m]+V[m]*t-x0, uy=F[m+1]+V[m+1]*t-y0, uz=F[m+2]+V[m+2]*t-z0, k=clamp(((hx-x0)*ux+(hy-y0)*uy+(hz-z0)*uz)/(ux*ux+uy*uy+uz*uz||1),0,1), y=hy-y0-uy*k; if(Math.abs(y)>=R) continue;
      let x=hx-x0-ux*k, z=hz-z0-uz*k; const l=Math.hypot(x,z), q=(Math.sqrt(R*R-y*y)-l)*(1-t*2); if(!(q>b)) continue; let ax=hx-A[10], az=hz-A[12]; const al=Math.hypot(ax,az)||1; ax/=al; az/=al; x=l>.01?x/l*.8+ax*.35:ax; z=l>.01?z/l*.8+az*.35:az; const n=Math.hypot(x,z)||1; b=q; bx=x/n; bz=z/n; } }
  if(b>0){ b=Math.min(b,most); o.x+=bx*b; o.z+=bz*b; }
}
function tcSolve(S,mp,me,mn){   // the same as a shift of the hips, a lean of the spine and a bend of the neck
  const o=_tcO, lim=(x,z,r)=>{ const l=Math.hypot(x,z); return l>r?r/l:1; }; let px=S[0].x*.5+S[1].x*.4+S[2].x*.15, pz=S[0].z*.5+S[1].z*.4+S[2].z*.15, ex=0, ez=0; { const f=lim(px,pz,mp); px*=f; pz*=f; }
  const on=(x,z,q)=>{ const a=Math.hypot(x,z)*Math.hypot(q.x,q.z); return a>1e-9?clamp((x*q.x+z*q.z)/a*2.5,0,1):0; };   // only what still leads the same way out
  for(let l=1;l<4;l++){ const q=S[l], M=TC_M[l]; if(!(q.x||q.z)) continue; const x=q.x-px-M*ex, z=q.z-pz-M*ez, f=on(x,z,q)*(l===3?.7:1)/M; ex+=x*f; ez+=z*f; } { const f=lim(ex,ez,me); ex*=f; ez*=f; }
  const hx=S[3].x-px-3.1*ex, hz=S[3].z-pz-3.1*ez, f=on(hx,hz,S[3])*lim(hx,hz,mn); o.px=px; o.pz=pz; o.ex=ex; o.ez=ez; o.nx=hx*f; o.nz=hz*f; return o;
}
function tcBend(Q,hip,h,px,pz,x,z,nx,nz){ hip.x+=px; hip.z+=pz; const l=Math.hypot(x,z), n=Math.hypot(nx,nz);
  if(l>3e-4){ const a=Math.min(.5,l/(.0955*h)), ax=_tc1.set(z/l,0,-x/l); for(const [f,L] of _lean) for(const i of L) Q[i].premultiply(_tcq.setFromAxisAngle(ax,a*f)); }
  if(n>5e-4){ const a=Math.min(.55,n/(.16*h)), ax=_tc1.set(nz/n,0,-nx/n); Q[4].premultiply(_tcq.setFromAxisAngle(ax,a)); Q[5].premultiply(_tcq.setFromAxisAngle(ax,a*.8)); } }
function touchNeck(m,Q,h,dt){ const K=m.tc; if(!K) return; motFollow(K,'hx',K.gx,19,dt); motFollow(K,'hz',K.gz,19,dt); if(Math.abs(K.hx)+Math.abs(K.hz)>5e-4) tcBend(Q,_tc3,h,0,0,0,0,K.hx,K.hz); }   // once more after the eyes have found the play: the head stays out of the other one's face
function touchTrunk(p,m,Q,hip,B,h,dt){   // bends the trunk (and shifts the hips a little) so that he neither goes into the others nor stays a hand's breadth away from the one he leans on
  const K=m.tc||(m.tc={px:0,pz:0,ex:0,ez:0,nx:0,nz:0,gx:0,gz:0,hx:0,hz:0,jx:0,jz:0,jw:0,vx:0,vz:0,vw:0,fx:0,fz:0,fw:0,R:[0,1,2,3].map(()=>({x:0,z:0,X:0,Z:0}))}), off=B.off, S=_tcS, on=_tcn&&!(p.fall>0)&&!(p.hang>0), R=p.tk; for(const q of S) q.x=q.z=0;
  if(on){ const O=tcOwn(Q,hip,off,h,m.drop);
    const own=game.ball.holder===p||p.state==='shoot'?.05:.13; for(let n=0;n<_tcn;n++){ const N=_tcN[n]; if(N.o.team!==p.team&&N.o.team<2&&N.d<1.3&&N.o.ta) tcDuck(O,h,N,S[3],own); tcOver(O,h,N,claOpp(p,N.o)?CLP.see:TC.see); const f=tcShare(p,N.o); for(let l=0;l<4;l++) if(_tcB[l].v>0){ const v=Math.min(.24,_tcB[l].v)*f; S[l].x+=_tcB[l].x*v; S[l].z+=_tcB[l].z*v; }
      if(R&&R.w>.02&&R.o===N.o&&R.k!=='screen'&&R.k!=='call'&&R.k!=='held'){ const want=R.k==='box'?0:1, q=_tcB[want], gap=-Math.max(q.v,_tcB[2].v); if(gap>0&&gap<.5&&q.v>-8){ const v=Math.min(R.k==='box'?.07:.06,gap*.55)*R.w*(1-smooth((-N.s[29]-.2)/.5)*smooth((N.s[2]-.3)/.3)); S[want].x-=q.x*v;   // (not towards a man who looks him in the face)
         S[want].z-=q.z*v; if(want){ S[0].x-=q.x*v*.5; S[0].z-=q.z*v*.5; } } } } }   // the one he has to do with: he closes the last gap himself
  { const o=tcSolve(S,.085,.075,.10), w=22; for(const k of _tcK) motFollow(K,k,o[k],w,dt); K.gx=o.nx; K.gz=o.nz; }
  // a hit: the chest goes back and springs forward again, and turns away if it was taken on one shoulder
  if(p.tj){ const J=p.tj, yaw=p.ryaw??p.yaw, c=Math.cos(yaw), s=Math.sin(yaw); K.fx+=J.x*c-J.z*s; K.fz+=J.x*s+J.z*c; K.fw+=J.w; p.tj=null; const l=Math.hypot(K.fx,K.fz); if(l>1.9){ K.fx*=1.9/l; K.fz*=1.9/l; } K.fw=clamp(K.fw,-6,6); }
  if(dt>0) for(let i=0;i<4;i++){ const q=dt/4, w0=12.5, d=2*.52*w0; for(const [a,v,f] of _tcJ){ const g=K[f]*Math.min(1,24*q); K[f]-=g; K[v]+=g+(-w0*w0*K[a]-d*K[v])*q; K[a]+=K[v]*q; } }
  tcBend(Q,hip,h,K.px+K.jx*.35,K.pz+K.jz*.35,K.ex+K.jx*.65,K.ez+K.jz*.65,K.nx,K.nz);
  { const a=K.jw; if(Math.abs(a)>.002) for(const [f1,L] of _wind) for(const i of L) Q[i].premultiply(_tcq.setFromAxisAngle(_up,a*f1)); }
  { let any=false; const T=K.R, g=1-Math.exp(-dt*17), e=Math.exp(-dt*5); for(const q of T){ q.X*=e; q.Z*=e; motFollow(q,'x',q.X,24,dt); motFollow(q,'z',q.Z,24,dt); if(Math.abs(q.x)+Math.abs(q.z)>3e-4) any=true; }   // whatever is still inside somebody comes out quickly
    if(any){ const o=tcSolve(T,.08,.07,.10); tcBend(Q,hip,h,o.px,o.pz,o.ex,o.ez,o.nx,o.nz); K.gx+=o.nx; K.gz+=o.nz; }
    if(on){ const O=tcOwn(Q,hip,off,h,m.drop); for(let n=0;n<_tcn;n++){ tcOver(O,h,_tcN[n],claOpp(p,_tcN[n].o)?0:TC.lead*.8); for(let l=0;l<4;l++) if(_tcB[l].v>0){ const v=Math.min(l>1?.07:.12,_tcB[l].v)*g, q=T[l]; q.X+=_tcB[l].x*v; q.Z+=_tcB[l].z*v; const r=Math.hypot(q.X,q.Z); if(r>.24){ q.X*=.24/r; q.Z*=.24/r; } } } } }
}
const TC_FOLD=.93, TC_UP={drive:.44,hit:.40,box:.42,screen:.30};
function touchUp(p,m,Q,dt,hip,off,h){   // chest up against another man: nobody takes a drive, or runs along with a cutter, with his back flat and his head in the other one's belt
  const R=p.tk, K=m.tu||(m.tu={a:0,x:0,z:1}), u=_tc2.set(0,1,0).applyQuaternion(Q[3]), s=Math.hypot(u.x,u.z), a=Math.atan2(s,u.y), ux=u.x, uz=u.z; let to=0, br=0; if(R&&R.w>.02&&R.k!=='call'&&!(p.y>.02)&&!(p.fall>0)&&(p.state==='idle'||p.state==='move'||p.state==='steal')){ to=Math.max(0,a-(TC_UP[R.k]||.32))*.68*R.w*(1-(game.ball.holder===p?.85:.30)*smooth((p.clQ||0)/.30)); } if(!(p.fall>0)&&!(p.hang>0)){ const l=TC_FOLD+.25*m.low; to=Math.max(to,a-motSoft(a,l)); }   // however low he goes, he does not fold in two
  const bh=game.ball&&game.ball.holder; let face=0; if(_tcn&&!(p.fall>0)&&!(p.hang>0)){ const O=tcOwn(Q,hip,off,h,m.drop); for(let n=0;n<_tcn;n++){ const N=_tcN[n], A=N.s; if(!(A[2]>.2)) continue; const see=smooth((-A[29]-.1)/.5), e=O[27]+.0625*(h+N.h)-A[27]+lerp(.04,.31,see)+(N.vz>0?N.vz*(claOpp(p,N.o)?.05:.16):N.vz*.05); if(e<=0) continue; face=Math.max(face,Math.min(.45,e)*(bh===p?.42*(1-Math.min(1,Math.abs(claK(m).si))):bh===N.o?.97:.92)*(1-smooth((Math.abs(O[25]-A[25])-lerp(.13,.22,see))/lerp(.17,.24,see)))*(1-smooth((Math.abs(O[26]-A[26])-.20)/.18))/Math.max(.3,O[26]-hip.y)); } to=Math.max(to,face); if(!(p.y>.02)&&bh!==p){ br=claBrace(p,h); to=Math.max(to,Math.max(0,a-.17)*.85*br); } }   // two heads do not come together: both straighten up, and two who face each other leave a forearm between their noses. The man with the ball stays low and goes in with his shoulder; who stands in his way takes it with his chest up
  motFollow(K,'a',to,face>.03&&face>=to||br>.1?26:14,dt); if(!(K.a>.003)||s<.05) return; const w=Math.min(K.a,a), ax=_tc1.set(-uz/s,0,ux/s); for(const [f,L] of _lean) for(const i of L) Q[i].premultiply(_tcq.setFromAxisAngle(ax,w*f));
}
const _tcK=['px','pz','ex','ez','nx','nz'];
const _tcJ=[['jx','vx','fx'],['jz','vz','fz'],['jw','vw','fw']];
function tcHit(a,o,nx,nz,v){   // two bodies have just met: n points from a to o, v is how fast they closed. This is for the eye and the ear; what it does to their speed is the business of the rules
  if(!(v>.9)) return; const k=clamp((v-.7)*.42,0,1.5), hit=(p,x,z,q)=>{ const own=-(p.vx*x+p.vz*z), f=p.screenSet||p.box?.4:own>1.6&&!q.screenSet?.45:1, side=clamp(((q.vx-p.vx)*z-(q.vz-p.vz)*x)/Math.max(1,v),-1,1), J=p.tj||(p.tj={x:0,z:0,w:0}); J.x+=x*k*f; J.z+=z*k*f; J.w+=side*k*f*1.7; if(k*f>.12&&!p.screenSet) p.jam=game.time+.18+.24*Math.min(1,k*f); }; hit(a,-nx,-nz,o); hit(o,nx,nz,a);   // x,z: the way he is pushed
  if(v>1.8) sBump(clamp((v-1.4)/3.6,0,1),{x:(a.x+o.x)/2,y:1.1,z:(a.z+o.z)/2});
}

// ---------- the arms ----------
const _tcP2=[0,1,2,3].map(()=>new THREE.Vector3()), _tcV2=new THREE.Vector3(), _tcV3=new THREE.Vector3(), _tcV4=new THREE.Vector3(), TC_AR=[.026,.023,.022,.017];
function tcOut(q,S,mg,o){   // the way a point of his arm has to go to be outside everybody else, on the side his shoulder (S) is on; returns how deep it was
  o.set(0,0,0); let deep=0; for(let n=0;n<_tcn;n++){ const N=_tcN[n], A=N.s, ho=N.h, ax=-N.vx*TC.lead, az=-N.vz*TC.lead; let bv=0, bx=0, bz=0; for(let l=0;l<7;l++){ const e=l*5, v=(TC_S[l][5]+.012)*ho, dy=Math.abs(q.y-A[e+1]); if(dy>=v) continue; const cx=A[e]+ax, cz=A[e+2]+az; let x=q.x-cx, z=q.z-cz, D=Math.hypot(x,z), ux=S.x-A[e], uz=S.z-A[e+2]; const U=Math.hypot(ux,uz)||1; ux/=U; uz/=U; if(D>.45*ho) continue; if(D<1e-3){ x=ux; z=uz; } else { x/=D; z/=D; }
      const c=x*ux+z*uz; let px=x-c*ux, pz=z-c*uz; if(c<.3){ px+=.3*ux; pz+=.3*uz; } else { px=x; pz=z; } const pl=Math.hypot(px,pz)||1; px/=pl; pz/=pl; const t=dy/v, k=t>.8?Math.sqrt(1-((t-.8)/.2)**2):1, r0=(tcRad(l,ho,A[e+3],A[e+4],x,z)+mg)*k; if(D>=r0) continue; const r=(tcRad(l,ho,A[e+3],A[e+4],px,pz)+mg)*k, dx=cx+px*r-q.x, dz=cz+pz*r-q.z, w=Math.min(1,(r0-D)/(.02*ho)), ov=Math.hypot(dx,dz)*w; if(ov>bv){ bv=ov; bx=dx*w; bz=dz*w; } } o.x+=bx; o.z+=bz; if(bv>deep) deep=bv; } return deep;
}
function tcSeg(a,b,A,e,f,o){ // nearest points of the piece a-b and of the piece e-f of the numbers A: how far along a-b in o.s, and the way from the other one to this one
  const ux=b.x-a.x, uy=b.y-a.y, uz=b.z-a.z, vx=A[f]-A[e], vy=A[f+1]-A[e+1], vz=A[f+2]-A[e+2], wx=a.x-A[e], wy=a.y-A[e+1], wz=a.z-A[e+2], aa=ux*ux+uy*uy+uz*uz, bb=ux*vx+uy*vy+uz*vz, cc=vx*vx+vy*vy+vz*vz, d=ux*wx+uy*wy+uz*wz, ee=vx*wx+vy*wy+vz*wz, D=aa*cc-bb*bb; let s=D>1e-9?clamp((bb*ee-cc*d)/D,0,1):0, t=cc>1e-9?(bb*s+ee)/cc:0; if(t<0||t>1){ t=clamp(t,0,1); s=aa>1e-9?clamp((bb*t-d)/aa,0,1):0; } o.s=s; o.x=wx+ux*s-vx*t; o.y=wy+uy*s-vy*t; o.z=wz+uz*s-vz*t; return Math.hypot(o.x,o.y,o.z); }
const _tcG={s:0,x:0,y:0,z:0}, _tcW1=new THREE.Vector3(), _tcPo=new THREE.Vector3(), _tcL0=new THREE.Vector3(), _tcL1=new THREE.Vector3(), _tcBo=new THREE.Vector3(), _tcBq=new THREE.Vector3();
function touchArm(A,i,cl,B,h,pos,keep,on,m,dt){   // elbow, forearm, wrist and hand stay outside other bodies and arms; keep: this hand has the ball, on: it lies on somebody
  const K=m.tcA||(m.tcA=[{x:0,y:0,z:0},{x:0,y:0,z:0}]), C=K[i]; if(!_tcn&&!C.x&&!C.y&&!C.z) return; const L1=B.len[cl+2]*h, L2=B.len[cl+3]*h, SA=pos[cl+1], P=_tcP2, d=_tcV2, W0=_tcV4.copy(A.W); let hit=false; { const U=K.u||(K.u=[{x:0,y:0,z:0,ok:false},{x:0,y:0,z:0,ok:false}]), u=U[i]; if(u.ok&&dt>0&&!keep){ let x=(W0.x-u.x)/dt*.04, y=(W0.y-u.y)/dt*.04, z=(W0.z-u.z)/dt*.04; const l=Math.hypot(x,y,z), f=l>.13?.13/l:1; A.W.x+=x*f; A.W.y+=y*f; A.W.z+=z*f; _tcW1.set(x*f,y*f,z*f); } else _tcW1.set(0,0,0); u.x=W0.x; u.y=W0.y; u.z=W0.z; u.ok=true; } _tcPo.copy(A.pole).normalize();   // _tcW1: how far the hand is about to be
  { const e=Math.exp(-dt*11); C.x*=e; C.y*=e; C.z*=e; if(Math.abs(C.x)+Math.abs(C.y)+Math.abs(C.z)<2e-4) C.x=C.y=C.z=0; if(!keep){ A.W.x+=C.x; A.W.y+=C.y; A.W.z+=C.z; } }   // it starts from where the last picture left off: he stays on the side he is on
  for(let it=0;it<5;it++){ const k=ik(SA,A.W,L1,L2,A.pole); P[0].set(k.B.x,k.B.y,k.B.z); P[2].set(k.C.x,k.C.y,k.C.z); P[1].addVectors(P[0],P[2]).multiplyScalar(.5); P[3].subVectors(P[2],P[0]).multiplyScalar((on?.035:.055)*h/L2).add(P[2]); let mx=0, wx=0, wy=0, wz=0, ex=0, ey=0, ez=0;
    for(let j=0;j<4;j++){ const v=tcOut(P[j],SA,on?(j===3?.002:TC_AR[j]*.7)*h:TC_AR[j]*h,d); if(!(v>.003)) continue; if(v>mx) mx=v; if(j===0){ ex=d.x; ez=d.z; } else { const f=j===1?1.2:1; if(Math.abs(d.x)*f>Math.abs(wx)) wx=d.x*f; if(Math.abs(d.z)*f>Math.abs(wz)) wz=d.z*f; } }
    if(it<4) for(let n=0;n<_tcn;n++){ const N=_tcN[n], H=N.s; if(N.d>1.7*h*.62) continue; const r=.054*N.h+.023*h, ux=P[3].x-P[0].x, uy=P[3].y-P[0].y, uz=P[3].z-P[0].z, X=H[25]-P[0].x-N.vx*TC.lead, Y=H[26]-P[0].y, Z=H[27]-P[0].z-N.vz*TC.lead, k=clamp((X*ux+Y*uy+Z*uz)/(ux*ux+uy*uy+uz*uz||1),0,1); let x=ux*k-X, y=uy*k-Y, z=uz*k-Z; const D=Math.hypot(x,y,z); if(D>r-.003) continue; if(D<.02){ x=.3*(SA.x-H[25]); y=.1; z=.3*(SA.z-H[27]); }   // the forearm and somebody's head: it goes round it or over it
      const q=(r-D)/(Math.hypot(x,y,z)||1), t=q/Math.max(.35,k); if(k>.12){ if(Math.abs(x*t)>Math.abs(wx)) wx=x*t; wy+=y*t; if(Math.abs(z*t)>Math.abs(wz)) wz=z*t; } if(k<.45){ ex+=x*q*(1-k); ey+=y*q*(1-k); ez+=z*q*(1-k); } if(r-D>mx) mx=r-D; }
    if(it<3) for(let n=0;n<_tcn;n++){ const N=_tcN[n], F=N.a; if(!N.o.ta||N.d>1.7*h*.62) continue; for(let e=0;e<18;e+=9){ if(Math.abs(F[e+3]-SA.x)+Math.abs(F[e+4]-SA.y)+Math.abs(F[e+5]-SA.z)>1.1*h) continue; const r=.021*(h+N.h), D=tcSeg(_tcL0.set(P[0].x+N.vx*TC.lead,P[0].y,P[0].z+N.vz*TC.lead),_tcL1.set(P[3].x+N.vx*TC.lead,P[3].y,P[3].z+N.vz*TC.lead),F,e,e+6,_tcG); if(D<r-.004){ const q=(r-D)*.62/(D>.002?D:1), s=Math.max(.35,_tcG.s), x=D>.002?_tcG.x*q:0, y=D>.002?_tcG.y*q:(r-D)*.62, z=D>.002?_tcG.z*q:0; if(_tcG.s>.12){ wx+=x/s*.9; wy+=y/s*.9; wz+=z/s*.9; } if(_tcG.s<.45){ ex+=x*(1-_tcG.s); ey+=y*(1-_tcG.s); ez+=z*(1-_tcG.s); } if(r-D>mx) mx=r-D; } } }   // two arms that cross
    if(!(mx>.004)) break; hit=true; if(!keep){ A.W.x+=wx; A.W.y+=wy; A.W.z+=wz; }
    if(ex||ey||ez){ const E=_tcV3.copy(P[0]); E.x+=ex; E.y+=ey; E.z+=ez; if(motTrunkClear(E,pos[0],pos[3],h,.022*h)) E.z+=.055*h;   // no room between the two bodies: the elbow comes round to the front
      A.pole.copy(SA).add(A.W).multiplyScalar(-.5).add(E); if(A.pole.lengthSq()<1e-6) A.pole.set(i?-.3:.3,-.6,.4); A.pole.normalize(); if(!keep&&!(wx||wy||wz)){ A.W.x+=ex*.35; A.W.z+=ez*.35+(ez>=0?.01*h:0); } } }
  if(hit){ const mx=keep?.60:1.05, a=Math.acos(clamp(_tcPo.dot(A.pole),-1,1)); if(a>mx) motSlerp(_tcPo,A.pole,mx/a,A.pole); }   // an elbow does not leave its natural course by more than this
  if(hit&&!keep) motTrunkClear(A.W,pos[0],pos[3],h,.020*h);
  const N=K.n||(K.n=[{x:0,y:0,z:0},{x:0,y:0,z:0}]), c=N[i]; if(keep){ c.x=c.y=c.z=0; c.fv=null; }   // when the hand is free again it starts from where it is
  else { const w=hit?44:22, gx=A.W.x-W0.x, gy=A.W.y-W0.y, gz=A.W.z-W0.z, gl=Math.hypot(gx,gy,gz); if(gl>.17*h){ const f=.17*h/gl; A.W.set(W0.x+gx*f,W0.y+gy*f,W0.z+gz*f); } motFollow(c,'x',A.W.x-W0.x-_tcW1.x,w,dt); motFollow(c,'y',A.W.y-W0.y-_tcW1.y,w,dt); motFollow(c,'z',A.W.z-W0.z-_tcW1.z,w,dt); C.x=c.x; C.y=c.y; C.z=c.z; A.W.set(W0.x+c.x,W0.y+c.y,W0.z+c.z); }   // an arm gives way fast, but it does not jump
}
function touchBall(x,y,z,C,h,o){   // the way a ball at x,y,z has to go so that it is in nobody else's body: past the hips and the belly, on the side of the one who has it (C: his chest)
  o.x=o.z=0; if(!_tcn) return o; for(let k=0;k<3;k++){ const q=_tcBq.set(x,k?lerp(.52*h,.64*h,k-1):y,z); if(tcOut(q,C,BALL_R*.92,_tcBo)>.004){ if(Math.abs(_tcBo.x)>Math.abs(o.x)) o.x=_tcBo.x; if(Math.abs(_tcBo.z)>Math.abs(o.z)) o.z=_tcBo.z; } } const l=Math.hypot(o.x,o.z); if(l>.17*h){ o.x*=.17*h/l; o.z*=.17*h/l; } return o;
}
const _tcBs={x:0,z:0};
function touchLeg(L,i,H,L1,L2,h,m,dt){   // a knee goes round other knees and shins
  const K=m.tcL||(m.tcL=[{x:0,z:0},{x:0,z:0}]), C=K[i]; let x=0, z=0; if(_tcn){ const k=ik(H,L.an,L1,L2,L.pole), P=_tcP2; P[0].set(H.x*.7+k.B.x*.3,H.y*.7+k.B.y*.3,H.z*.7+k.B.z*.3); P[1].set(k.B.x,k.B.y,k.B.z); P[2].set(k.C.x,k.C.y,k.C.z);
    for(let n=0;n<_tcn;n++){ const N=_tcN[n], F=N.l; if(!N.o.tg||N.d>.62*h) continue; for(let e=0;e<18;e+=9) for(let a=0;a<2;a++) for(let b=0;b<2;b++){ const r=(a?.027:.040)*h+(b?.027:.040)*N.h, D=tcSeg(P[a],P[a+1],F,e+b*3,e+b*3+3,_tcG); if(D<r&&D>.002){ const q=(r-D)*.6/D, w=a?1-_tcG.s*.8:.3+.7*_tcG.s; x+=_tcG.x*q*w; z+=_tcG.z*q*w; } } } }
  const l=Math.hypot(x,z), f=l>.09*h?.09*h/l:1; motFollow(C,'x',x*f,20,dt); motFollow(C,'z',z*f,20,dt); if(Math.abs(C.x)+Math.abs(C.z)>1e-3){ const q=2.6/L1; L.pole.x+=C.x*q; L.pole.z+=C.z*q; L.pole.normalize(); }
}
function touchFoot(p,F){   // a foot is not put down on somebody else's: F.lx, F.lz is where it is about to land
  if(!p.tl) return; for(const o of p.tl){ const M=o.mo&&o.mo.feet; if(!M||o.y>.05) continue; for(const G of M){ if(!G.lock) continue; const x=F.lx-G.ox, z=F.lz-G.oz, d=Math.hypot(x,z); if(d<.17&&d>1e-3){ F.lx+=x/d*(.17-d); F.lz+=z/d*(.17-d); } } }
}
// How he holds an arm: the way the upper arm goes, the way the forearm goes (x to his own side, y up, z to the front), how far the palm is turned down from where it looks by itself, how far the wrist is bent back; the fingers.
const TC_ARM={ high:[.82,-.42,-.08,.32,.66,.68,.12,.26,'open'], low:[.76,-.60,-.26,.58,-.30,.66,.62,.22,'open'], ready:[.54,-.74,.40,.14,.74,.66,.10,.28,'open'], barF:[.60,-.68,.42,-.50,.14,.85,.80,.12,'run'], barS:[.82,-.54,.20,-.04,.04,1,.75,.10,'run'],
  poke:[.62,-.74,.26,.34,-.12,.93,-.45,.14,'reach'], lane:[.80,-.52,.30,.50,.40,.76,.12,.30,'open'], over:[.66,-.24,.70,.12,.90,.42,.10,.24,'open'], call:[.80,-.12,.36,.10,.95,.22,.10,.16,'open'], scrL:[.30,-.93,.20,-.80,-.10,.58,.10,.04,'run'], scrR:[.34,-.90,.28,-.76,.12,.64,.15,.04,'run'], fly:[.92,-.34,.16,.62,.58,.50,.20,.26,'open'], flyB:[.93,-.10,.12,.50,.84,.22,.15,.26,'open'] };
const _tcD=[0,1].map(()=>({palm:{x:0,y:0,z:0},pole:{x:0,y:0,z:0},n:{x:0,y:0,z:0}})), _tcA=[0,1].map(()=>({w:0,v:new Array(12).fill(0),up:14})), TC_K=['ax','ay','az','qx','qy','qz','dx','dy','dz','nx','ny','nz']; _tcD.w=[0,0]; _tcD.on=[false,false]; _tcD.hand=['',''];
const _thS=[new THREE.Vector3(),new THREE.Vector3()], _thM=[0,1,2,3,4,5,6].map(()=>new THREE.Vector3()), _thF=new THREE.Quaternion(), _thI=new THREE.Quaternion();
function touchHands(p,m,h,pos,Q,dt,has){   // a forearm on the man he leans on, elbows out when he keeps somebody behind him, hands ready under a rebound
  const M=m.th||(m.th=[0,1].map(()=>({w:0}))), R=p.tk, W=_tcA, b=game.ball, B=p.rig.B; W[0].w=W[1].w=0; W[0].on=W[1].on=false; const put=(i,w,a,q,d,n,up,lay,hand)=>{ const o=W[i], v=o.v; o.w=w; o.on=!!lay; o.key=(R&&R.w>.02?R.k:'r')+(lay?1:0); v[0]=a.x; v[1]=a.y; v[2]=a.z; v[3]=q.x; v[4]=q.y; v[5]=q.z; v[6]=d.x; v[7]=d.y; v[8]=d.z; v[9]=n.x; v[10]=n.y; v[11]=n.z; o.up=up||14; o.hand=hand||''; };   // upper arm, forearm, hand and the way the palm looks: an arm goes over from one to the next as a whole, the hand never without the elbow
  const free=p.state==='idle'&&!(p.fall>0)&&!p.passW&&!(p.catchT>0)&&!(p.passAnim>0&&!has)&&!(p.handUpT>0)&&!(m.sn<9)&&!(b.state==='pass'&&b.passTo===p)&&!(m.ct&&m.ct.s), air=(p.y||0)>.02; let N=null; if(R&&R.w>.02) for(let n=0;n<_tcn;n++) if(_tcN[n].o===R.o) N=_tcN[n];
  for(let i=0;i<2;i++){ const cl=i?10:6; _thS[i].copy(B.off[cl+1]).multiplyScalar(h).applyQuaternion(Q[cl]).add(_thM[0].copy(B.off[cl]).multiplyScalar(h).applyQuaternion(Q[3])).add(pos[3]); } _thF.copy(_thI).slerp(Q[3],.5);   // the shoulders; the arms go half the way with the chest when it leans
  const hold=(i,w,A,Z,f,up)=>{ const sd=i?-1:1, cl=i?10:6, g=j=>Z?lerp(A[j],Z[j],f):A[j], a=_thM[0].set(sd*g(0),g(1),g(2)).normalize().applyQuaternion(_thF), q=_thM[1].set(sd*g(3),g(4),g(5)).normalize().applyQuaternion(_thF), t=g(6), e=g(7), n=_thM[2].crossVectors(a,q).normalize().multiplyScalar(sd), k=_thM[3].crossVectors(q,n).multiplyScalar(sd*Math.sin(t)); n.multiplyScalar(Math.cos(t)).add(k);   // an arm held in the air: where that puts the palm
    const d=_thM[4].copy(q).multiplyScalar(Math.cos(e)).addScaledVector(n,-Math.sin(e)); n.multiplyScalar(Math.cos(e)).addScaledVector(q,Math.sin(e)); put(i,w,a,q,d,n,up,0,(Z&&f>.5?Z:A)[8]); };
  const near=x=>M.near=Math.abs(x)<.10&&M.near!==undefined?M.near:x>=0?0:1, sway=i=>.10*Math.sin(game.time*1.7+(p.num||0)*2.4+i*2.1);   // nobody holds his arms quite still, and no two men hold them alike
  const fly=claThrown(p)?1:has||!free||air?0:claFly(p); if(fly>.28){ const K=m.cl, bk=smooth((.25-K.z*4)/.6); for(let i=0;i<2;i++) hold(i,Math.min(1,fly*1.15),TC_ARM.fly,TC_ARM.flyB,clamp(bk+sway(i),0,1),17); }   // knocked off balance: his arms go up and out
  else if(R&&R.w>.02&&!has&&free&&!air&&R.k==='screen'){ hold(0,1,TC_ARM.scrL,null,0,13); hold(1,1,TC_ARM.scrR,null,0,13); }   // forearms crossed in front of the chest
  else if(R&&R.w>.02&&!has&&free&&!air&&R.k==='call'&&b.holder){ const dx=b.x-p.x, dz=b.z-p.z, yw=p.ryaw??p.yaw, l=Math.hypot(dx,dz)||1, x=(dx*Math.cos(yw)-dz*Math.sin(yw))/l, z=(dx*Math.sin(yw)+dz*Math.cos(yw))/l, i=M.call=Math.abs(x)<.35&&M.call!==undefined?M.call:x>=0?0:1; hold(i,.95,TC_ARM.call,null,0,11); const v=W[i].v; v[9]=x*.8; v[10]=.15; v[11]=Math.max(.35,z); }   // one hand up: here, give it to me
  else if(N&&(free||has&&p.state==='idle')&&!air){ const A=N.s, ho=N.h, w=R.w, k=R.k, x2=A[10], z2=A[12], l2=Math.hypot(x2,z2)||1, ux=-x2/l2, uz=-z2/l2, front=ux*A[13]+uz*A[14];
    const lay=(i,w,s,cs,sn,up)=>{ const sd=i?-1:1, S=_thS[i], e=s*5, ls='ls'+i; let ax=0, az=0, x=0, z=0, bs=-9; for(const g of [1,-1]){ const X=ux*cs-uz*sn*g, Z=uz*cs+ux*sn*g, r=tcRad(s,ho,A[e+3],A[e+4],X,Z)+.016*h, X1=A[e]+X*r, Z1=A[e+2]+Z*r, v=Z1-.9*Math.abs(X1-S.x-sd*.03*h)+(M[ls]===g?.05*h:0); if(v>bs){ bs=v; ax=X; az=Z; x=X1; z=Z1; M.lg=g; } } M[ls]=M.lg;   // on the side of him that lies in front of this shoulder: there is no room for a hand where the two touch
      const D=Math.hypot(x-S.x,z-S.z), need=.60*(B.len[8]+B.len[9]+B.hand*.5)*h; let y=A[e+1]; if(Math.hypot(D,S.y-y)<need) y=Math.max(A[1]-.01*h,Math.min(y,S.y-Math.sqrt(Math.max(0,need*need-D*D))));   // a hand on him: at the hip or the waist, low enough that the elbow does not fold up
      const cl=i?10:6, L1=B.len[cl+2]*h, L2=B.len[cl+3]*h, n=_thM[2].set(-ax,.12,-az).normalize(), P=_thM[5].set(x,y,z), pl=_thM[3].set(sd*.46,-.80,-.28), d=_thM[4].subVectors(P,S).normalize(), a=_thM[0], q=_thM[1], C=_thM[6];
      for(let k=0;k<3;k++){ C.copy(P).addScaledVector(d,-B.hand*.50*h).addScaledVector(n,-.012*h); const E=ik(S,C,L1,L2,pl); a.set(E.B.x-S.x,E.B.y-S.y,E.B.z-S.z).normalize(); q.set(E.C.x-E.B.x,E.C.y-E.B.y,E.C.z-E.B.z).normalize(); d.copy(q).addScaledVector(n,-q.dot(n)); if(d.lengthSq()<.06) d.addScaledVector(pl,-.5); d.normalize(); }
      put(i,w,a,q,d,n,up,1,'flat'); };
    if(k==='guard'){ if(front>.62){ const s=M.lo=(b.x!==undefined&&Math.abs(x2)>.12)?(x2>=0?0:1):M.lo??((p.num||0)&1); hold(s,w*.8,TC_ARM.poke,TC_ARM.lane,.12+sway(s),12); hold(1-s,w*.8,TC_ARM.lane,TC_ARM.high,.15+sway(1-s),12); }   // chest to chest: one hand low at the ball, the other in the lane, both where the referee sees them
      else lay(near(x2),w*.92,1,.34,.94,16); }   // beside him: a hand on his hip
    else if(k==='drive'){ const B1=m.ball, busy=B1.ph===2?[B1.hd,B1.c1]:[B1.hd], i=busy.includes(0)?busy.includes(1)?-1:1:0; m.tc&&(m.tc.free=i<0?undefined:i); if(i>=0){ const sd=i?-1:1, x=-ux, z=-uz; if(x*sd>-.45||z>.45) hold(i,w*.95,TC_ARM.barF,TC_ARM.barS,smooth((x*sd-.15)/.6),14); } }   // the arm that does not dribble keeps him off: elbow towards him, forearm across
    else if(k==='box'){ const s=M.lo=Math.abs(x2)<.07&&M.lo!==undefined?M.lo:x2>=0?0:1, f=.62+.38*smooth((Math.abs(x2)-.06)/.18); hold(s,Math.min(1,w*1.1),TC_ARM.high,TC_ARM.low,f+sway(s)*.6,13); hold(1-s,Math.min(1,w*1.1),TC_ARM.high,TC_ARM.low,.14+sway(1-s),13); }   // elbows out; the lower arm feels where the man behind him wants to go
    else if(k==='boxed'){ const X=x2/h; let i=M.bi; if(M.bt!==R.t0){ M.bt=R.t0; i=Math.abs(X)>.11?(X>0?0:1):(p.goS||1)>0?1:0; } else if(X*(i?-1:1)<-.22&&game.time-(M.bs||0)>.8){ i=1-i; M.bs=game.time; } M.bi=i; const go=1-i, sd=i?-1:1; lay(i,w*.95,1,.30,.95,15); hold(go,Math.min(1,w*1.1),TC_ARM.over,TC_ARM.ready,.2+sway(go),12); }   // the hand on his side of him goes on his hip, the other one over the top
    else if(k==='hit') hold(near(x2),w*.9,TC_ARM.barF,TC_ARM.barS,smooth((Math.abs(x2)-.10)/.25),16);
    else if(k==='off'&&front<.75) lay(near(x2),w*.85,1,.40,.92,13); }
  else if(free&&!air&&!has&&!p.ref){ const w=tcReady(p); if(w>.02) for(let i=0;i<2;i++) hold(i,w*.85,TC_ARM.ready,TC_ARM.high,.12+sway(i),9); }
  let any=false; for(let i=0;i<2;i++){ const q=W[i], K=M[i], D=_tcD[i]; motFollow(K,'w',q.w,q.w>K.w?q.up*(p.landT>0?.5:1):9,dt); if(K.w<.004){ K.w=Math.max(0,K.w); _tcD.w[i]=0; if(!(q.w>0)) { K.on=false; continue; } }
    if(q.w>0){ { const key=q.key; if(K.key!==key){ K.key=key; K.tm=0; } K.tm=(K.tm||0)+dt; } const ww=lerp(9,24,smooth(K.tm/.4)); for(let j=0;j<12;j++){ const k=TC_K[j], v=q.v[j]; if(K.on) motFollow(K,k,v,ww,dt); else { K[k]=v; if(K.fv) K.fv[k]=0; } } K.on=true; K.hand=q.hand; }
    { const cl=i?10:6, a=_thM[0].set(K.ax,K.ay,K.az).normalize(), f=_thM[1].set(K.qx,K.qy,K.qz).normalize(), d=_thM[4].set(K.dx,K.dy,K.dz).normalize(), n=_thM[2].set(K.nx,K.ny,K.nz); n.addScaledVector(d,-n.dot(d)).normalize(); const P=_thM[5].copy(_thS[i]).addScaledVector(a,B.len[cl+2]*h).addScaledVector(f,B.len[cl+3]*h).addScaledVector(d,B.hand*.50*h).addScaledVector(n,.012*h); D.palm.x=P.x; D.palm.y=P.y; D.palm.z=P.z; D.pole.x=a.x; D.pole.y=a.y; D.pole.z=a.z; D.n.x=n.x; D.n.y=n.y; D.n.z=n.z; } _tcD.w[i]=clamp(K.w,0,1); _tcD.on[i]=q.on; _tcD.hand[i]=K.w>.35?K.hand:''; any=any||K.w>.004; }
  return any?_tcD:null;
}
function tcCalls(p){ const b=game.ball, h=b.holder, pl=game.play; if(!h||h===p||h.team!==p.team||p.state!=='idle') return false; const d=Math.hypot(h.x-p.x,h.z-p.z); if(d<1.6||d>9) return false; if(pl&&pl.screener===p&&pl.stage==='roll') return pl.st>.28&&pl.st<2.3; return !!(p.spot&&p.spot.cut)&&Math.hypot(p.vx,p.vz)>2.2; }   // he dives to the basket and wants the ball
function tcReady(p){ const b=game.ball; if(!(b.state==='shot'||b.state==='loose'&&b.fromShot&&b.y>1.6)||b.scored||game.mode!=='game') return 0; const d=Math.min(Math.hypot(b.landX-p.x,b.landZ-p.z),distHoop(p)-.8), v=Math.hypot(p.vx,p.vz); return smooth((4.2-d)/1.6)*(1-smooth((v-2.6)/1.4))*(b.shooter===p?smooth((game.time-b.releaseT-.55)/.4):smooth((game.time-(b.releaseT||0)-.12)/.3)); }   // how much he gets ready for a rebound

// ---------- boxing out ----------
// A shot goes up: a defender whose man is near steps into his way, turns his back on him and holds him there until the ball comes down.
function boxOut(p){   // true: he is busy with it (p.desire is set)
  const b=game.ball; if(b.state!=='shot'||b.ftShot||b.scored||p.team===(b.shooter?b.shooter.team:game.off)||p.y>.02||p.state!=='idle'||p.stumbleT>0||p.fall>0||p.biteT>0){ p.box=null; return false; }
  const now=game.time, left=b.touched?tcDown(b):9; if(now-b.releaseT<.10+.03*(p.idx||0)||left<.42){ if(p.box){ p.box.sealT=now+1.1; p.box.sealBy=p; } p.box=null; return false; }   // he lets go to jump; the man behind him has lost the inside position
  let o=p.boxT===b.releaseT?p.boxO:null; if(!o||Math.hypot(o.x-p.x,o.z-p.z)>2.6||o.y>.25&&o!==b.shooter){ o=null; let bs=3.1; for(const q of opponents(p)){ if(q.fall>0||distHoop(q)>8.4||q.ref) continue; const d=Math.hypot(q.x-p.x,q.z-p.z), ahead=distHoop(q)-distHoop(p); if(d>2.5||ahead<-.5) continue; if(game.players.some(r=>r!==p&&r.team===p.team&&r.boxO===q&&r.boxT===b.releaseT)) continue; const s=d-(manOf(p)===q?.8:0)-ahead*.2; if(s<bs){ bs=s; o=q; } } p.boxO=o; p.boxT=b.releaseT; }
  if(!o){ p.box=null; return false; }
  const tx=b.touched?b.landX:RIM.x, tz=b.touched?b.landZ:RIM.z; if(b.touched&&Math.hypot(tx-p.x,tz-p.z)>4.5){ p.box=null; return false; }
  let ux=tx-o.x, uz=tz-o.z; const l=Math.hypot(ux,uz)||1; ux/=l; uz/=l; if(l<.75){ p.box=null; return false; } const g=.50, x=o.x+ux*g+o.vx*.10, z=o.z+uz*g+o.vz*.10, dx=x-p.x, dz=z-p.z, d=Math.hypot(dx,dz), D=Math.hypot(o.x-p.x,o.z-p.z), seal=((p.x-o.x)*ux+(p.z-o.z)*uz)/(D||1);
  p.box=D<1.25&&seal>.1?o:null; p.boxYaw=Math.atan2(ux,uz); p.desire.x=dx/(d||1); p.desire.z=dz/(d||1); p.desire.mag=clamp(d/.35,0,1); p.desire.sprint=d>1.1; return true;
}
function tcDown(b){ const y=2.45; if(b.y<=y&&b.vy<=0) return 0; const q=b.vy*b.vy+2*G*(b.y-y); return q>0?(b.vy+Math.sqrt(q))/G:0; }   // seconds until the ball is down where hands can get it
