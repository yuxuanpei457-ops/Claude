// How the players move: captured basketball (assets/human/motion.bin, made by tools/human/motion.py from the CMU motion
// capture database) picked frame by frame to fit what the game wants each player to do ("motion matching"), planted on the
// floor, with the ball in the hand that really dribbled it.
// "The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217."
'use strict';
const MOT={ready:false,failed:false,SW:[0,1,2,3,4,5,10,11,12,13,6,7,8,9,18,19,20,21,14,15,16,17],ND:31,byTag:{}};

// ---------- the library ----------
function motInit(F){   // F: the unpacked motion.bin; the characters must be here already
  const M=F.meta, N=F.raw('con').length, un=(k,C,s)=>{ const d=F.raw(k), o=new Float32Array(N*C); for(let c=0;c<C;c++){ let a=0; for(let i=0;i<N;i++){ a=(a+d[c*N+i])<<16>>16; o[i*C+c]=a*s; } } return o; };
  MOT.N=N; MOT.q=un('q',88,1/5000); MOT.hip=un('hip',3,1/8000); MOT.rv=un('rv',3,1/2000); MOT.ball=un('ball',3,1/8000); MOT.con=F.raw('con'); MOT.bs=F.raw('bs');
  MOT.takes=M.takes.map(([name,at,n,tag,o],i)=>({name,at,n,tag,o:o||{},i})); for(const T of MOT.takes) (MOT.byTag[T.tag]||(MOT.byTag[T.tag]=[])).push(T);
  motFeatures(); MOT.ready=true;
}
const _mq=Array.from({length:22},()=>new THREE.Quaternion()), _mh=new THREE.Vector3(), _mq2=Array.from({length:22},()=>new THREE.Quaternion()), _mh2=new THREE.Vector3();
function motSample(T,f,mir,q,hip){   // pose of a take at a fractional frame; hip in hip heights above the floor
  f=Math.max(0,Math.min(T.n-1.001,f)); const i0=Math.floor(f), a=f-i0, k=1-a, o0=(T.at+i0)*88, o1=o0+88, D=MOT.q, H=MOT.hip, h0=(T.at+i0)*3;
  for(let b=0;b<22;b++){ const s=(mir?MOT.SW[b]:b)*4, p=o0+s, r=o1+s, x0=D[p],y0=D[p+1],z0=D[p+2],w0=D[p+3],x1=D[r],y1=D[r+1],z1=D[r+2],w1=D[r+3], g=x0*x1+y0*y1+z0*z1+w0*w1<0?-a:a;
    let x=x0*k+x1*g,y=y0*k+y1*g,z=z0*k+z1*g,w=w0*k+w1*g; const l=1/Math.sqrt(x*x+y*y+z*z+w*w); if(mir){ y=-y; z=-z; } q[b].set(x*l,y*l,z*l,w*l); }
  hip.set((H[h0]*k+H[h0+3]*a)*(mir?-1:1),H[h0+1]*k+H[h0+4]*a,H[h0+2]*k+H[h0+5]*a);
}
// what every frame looks like from outside: feet, their speed, the speed of the hips, where the player goes next, the ball
const MOT_W={pos:4,vel:.50,hv:.72,tp:[3.0,1.7,1.15],td:[1.3,1.7,1.9],ball:3.0,bv:.18,side:1.6};
function motFeatures(){
  const B=HUM.ch.gaoxiang.B, N=MOT.N, HL=B.rest[14].y, P=new Float32Array(N*6), v=new THREE.Vector3(), a=new THREE.Vector3(), q=_mq, hip=_mh; MOT.toe=P;
  const mid=new THREE.Vector3().addVectors(B.off[14],B.off[18]).multiplyScalar(.5);
  for(const T of MOT.takes) for(let i=0;i<T.n;i++){ motSample(T,i,false,q,hip);
    for(let s=0;s<2;s++){ const j=s?18:14; a.copy(hip).addScaledVector(v.copy(B.off[j]).sub(mid).applyQuaternion(q[0]),1/HL); for(let k=1;k<4;k++) a.addScaledVector(v.copy(B.off[j+k]).applyQuaternion(q[j+k-1]),1/HL); P.set([a.x,a.y,a.z],(T.at+i)*6+s*3); } }
  // where each take goes from here: position and heading .2, .4 and .6 s ahead (past the end it simply carries on)
  const TR=new Float32Array(N*9), rv=MOT.rv; MOT.traj=TR;
  for(const T of MOT.takes) for(let i=0;i<T.n;i++){ let x=0,z=0,y=0; for(let k=1;k<=18;k++){ const j=T.at+Math.min(T.n-1,i+k-1), c=Math.cos(y), s=Math.sin(y), vx=rv[j*3], vz=rv[j*3+1]; x+=(vx*c+vz*s)/30; z+=(-vx*s+vz*c)/30; y+=rv[j*3+2]/30*(i+k>=T.n?.6:1); if(k%6===0) TR.set([x,z,y],(T.at+i)*9+(k/6-1)*3); } }
  const W=MOT_W, D=MOT.ND; MOT.grp={};
  for(const [g,tags] of [['N',['N','R']],['I',['N','I']],['D',['D']],['G',['G']],['R',['R']]]){ const idx=[], mir=[];
    for(const T of MOT.takes) if(tags.includes(T.tag)) for(let i=0;i<T.n-7;i++){ const f=T.at+i; if(g==='N'&&T.tag==='N'&&Math.hypot(rv[f*3],rv[f*3+1])<.4&&Math.hypot(TR[f*9+6],TR[f*9+7])<.16) continue; if(g==='G'&&MOT.hip[f*3+1]>.93&&Math.hypot(MOT.rv[f*3],MOT.rv[f*3+1])<1.6) continue; if(g==='D'){ let ok=true; for(let k=0;k<7;k++) if(MOT.bs[f+k]===4) ok=false; if(!ok) continue; } idx.push(f,f); mir.push(0,1); }
    const n=idx.length, X=new Float32Array(n*D); for(let k=0;k<n;k++) motFeat(idx[k],mir[k],X,k*D,g==='D'); MOT.grp[g]={n,idx:Int32Array.from(idx),mir:Uint8Array.from(mir),X}; }
  MOT.ft=new Int16Array(N); for(const T of MOT.takes) for(let i=0;i<T.n;i++) MOT.ft[T.at+i]=T.i;
}
function motFeat(f,mir,X,o,ball){
  const P=MOT.toe, W=MOT_W, sg=mir?-1:1, T=MOT.takes.find(t=>f>=t.at&&f<t.at+t.n), f0=Math.max(T.at,f-1), f1=Math.min(T.at+T.n-1,f+1), dt=30/(f1-f0||1);
  for(let s=0;s<2;s++){ const q=(mir?1-s:s)*3, a=f*6+q, b0=f0*6+q, b1=f1*6+q; X[o+s*3]=P[a]*sg*W.pos; X[o+s*3+1]=P[a+1]*W.pos; X[o+s*3+2]=P[a+2]*W.pos; X[o+6+s*3]=(P[b1]-P[b0])*dt*sg*W.vel; X[o+7+s*3]=(P[b1+1]-P[b0+1])*dt*W.vel; X[o+8+s*3]=(P[b1+2]-P[b0+2])*dt*W.vel; }
  X[o+12]=MOT.rv[f*3]*sg*W.hv; X[o+13]=MOT.rv[f*3+1]*W.hv;
  for(let k=0;k<3;k++){ const t=f*9+k*3; X[o+14+k*2]=MOT.traj[t]*sg*W.tp[k]; X[o+15+k*2]=MOT.traj[t+1]*W.tp[k]; const y=MOT.traj[t+2]*sg; X[o+20+k*2]=Math.sin(y)*W.td[k]; X[o+21+k*2]=Math.cos(y)*W.td[k]; }
  if(ball){ const b=MOT.ball, by=(b[f1*3+1]-b[f0*3+1])*dt; X[o+26]=b[f*3]*sg*W.ball; X[o+27]=b[f*3+1]*W.ball; X[o+28]=b[f*3+2]*W.ball; X[o+29]=by*W.bv; let e=f; const end=T.at+T.n-1; while(e<end&&MOT.bs[e]===0) e++; const hd=MOT.bs[e]; X[o+30]=(hd===1?1:hd===2?-1:0)*sg*W.side; }
}
function motSearch(g,Q,nd,except,jit,seed){   // closest frame of a group: [candidate, cost]
  const G=MOT.grp[g], X=G.X, D=MOT.ND; let best=1e9, bi=-1;
  for(let k=0,o=0;k<G.n;k++,o+=D){ let c=0; for(let j=14;j<nd;j++){ const e=X[o+j]-Q[j]; c+=e*e; } if(c>=best) continue; for(let j=0;j<14;j++){ const e=X[o+j]-Q[j]; c+=e*e; } if(jit) c+=jit*Math.abs(Math.sin((k>>4)*12.9898+seed*78.233)); if(c<best){ if(except&&G.idx[k]>=except[0]&&G.idx[k]<except[1]) continue; best=c; bi=k; } }
  return [bi,best];
}

// ---------- one player's motion ----------
const _r1=new THREE.Quaternion(), _r2=new THREE.Quaternion(), _r3=new THREE.Quaternion(), _w1=new THREE.Vector3(), _w2=new THREE.Vector3(), _w3=new THREE.Vector3(), _w4=new THREE.Vector3(), _w5=new THREE.Vector3(), _w6=new THREE.Vector3(), _w7=new THREE.Vector3(), _w8=new THREE.Vector3(), _w9=new THREE.Vector3();
function motState(){ return {T:null,f:0,mir:0,g:'',next:0,rate:1,q:Array.from({length:22},()=>new THREE.Quaternion()),qp:Array.from({length:22},()=>new THREE.Quaternion()),hip:new THREE.Vector3(0,1,0),hipp:new THREE.Vector3(0,1,0),dtp:0,off:new Float32Array(66),ov:new Float32Array(66),ho:new Float32Array(3),hv:new Float32Array(3),hl:.12,
  feet:[{},{}],warp:0,lx:0,lz:0,drop:0,act:null,wp:0,bL:0,bR:0,wu:0,Q:new Float32Array(MOT.ND),dx:0,dz:0,ball:{x:0,y:1,z:.3,ex:0,ey:0,ez:0,mode:-1},look:new THREE.Quaternion(),yo:[0,0],con:[0,0]}; }
function rotLog(q,o){ let w=q.w,x=q.x,y=q.y,z=q.z; if(w<0){ w=-w;x=-x;y=-y;z=-z; } const s=Math.sqrt(x*x+y*y+z*z); if(s<1e-7){ o.set(0,0,0); return o; } const a=2*Math.atan2(s,w)/s; return o.set(x*a,y*a,z*a); }
function rotExp(x,y,z,q){ const a=Math.sqrt(x*x+y*y+z*z); if(a<1e-7) return q.set(0,0,0,1); const s=Math.sin(a/2)/a; return q.set(x*s,y*s,z*s,Math.cos(a/2)); }
// change to another place in the library without a jump: what is left of the old movement fades out over the new one
function motJump(m,T,f,mir,hl,dt){   // (compared one step back in time: what is on the screen now belongs there)
  const first=!m.T; m.T=T; m.f=f; m.mir=mir; m.hl=hl||.12; if(first||!m.dtp){ m.off.fill(0); m.ov.fill(0); m.ho.fill(0); m.hv.fill(0); return; }
  const fb=f-(dt||0)*30; motSample(T,fb,mir,_mq,_mh); motSample(T,fb+.5,mir,_mq2,_mh2); const dn=.5/30, dp=Math.max(m.dtp,1/240);
  for(let i=0;i<22;i++){ const d=rotLog(_r1.copy(m.q[i]).multiply(_r2.copy(_mq[i]).invert()),_w1), vo=rotLog(_r1.copy(m.q[i]).multiply(_r2.copy(m.qp[i]).invert()),_w2).multiplyScalar(1/dp), vn=rotLog(_r1.copy(_mq2[i]).multiply(_r2.copy(_mq[i]).invert()),_w3).multiplyScalar(1/dn); vo.sub(vn); const l=vo.length(); if(l>14) vo.multiplyScalar(14/l);
    m.off[i*3]=d.x; m.off[i*3+1]=d.y; m.off[i*3+2]=d.z; m.ov[i*3]=vo.x; m.ov[i*3+1]=vo.y; m.ov[i*3+2]=vo.z; }
  for(let k=0;k<3;k++){ const c='xyz'[k]; m.ho[k]=m.hip[c]-_mh[c]; m.hv[k]=clamp((m.hip[c]-m.hipp[c])/dp-(_mh2[c]-_mh[c])/dn,-2.5,2.5); }
}
function motPose(m,dt){   // the pose at the present frame with the fading rest of the last one
  motSample(m.T,m.f,m.mir,_mq,_mh); const y=2*.6931/m.hl, e=Math.exp(-y*dt), o=m.off, v=m.ov;
  for(let i=0;i<66;i++){ const j1=v[i]+o[i]*y; o[i]=e*(o[i]+j1*dt); v[i]=e*(v[i]-j1*y*dt); } for(let i=0;i<3;i++){ const j1=m.hv[i]+m.ho[i]*y; m.ho[i]=e*(m.ho[i]+j1*dt); m.hv[i]=e*(m.hv[i]-j1*y*dt); }
  for(let i=0;i<22;i++){ m.qp[i].copy(m.q[i]); m.q[i].copy(rotExp(o[i*3],o[i*3+1],o[i*3+2],_r1)).multiply(_mq[i]); } m.hipp.copy(m.hip); m.hip.set(_mh.x+m.ho[0],_mh.y+m.ho[1],_mh.z+m.ho[2]); m.dtp=dt;
}
const motFlag=(m,arr)=>arr[m.T.at+Math.min(m.T.n-1,Math.round(m.f))];
function motContact(m,s){ const c=motFlag(m,MOT.con); return (c>>(m.mir?1-s:s))&1; }
function motBallState(m){ const b=motFlag(m,MOT.bs); return m.mir?(b===1?2:b===2?1:b):b; }

// where the player will be in .2, .4 and .6 s, seen from him now (in hip heights): from the same rules that move him
function motAhead(p,Q,HLm){
  const W=MOT_W, yaw=p.ryaw??p.yaw, c=Math.cos(yaw), s=Math.sin(yaw); let vx=p.vx, vz=p.vz, x=0, z=0; const cap=motWant(p), acc=cap.acc;
  const dy=p.state==='move'&&p.mv?0:angDiff(yaw,p.yawT??p.yaw);
  Q[12]=(vx*c-vz*s)/HLm*W.hv; Q[13]=(vx*s+vz*c)/HLm*W.hv;
  for(let k=0;k<3;k++){ for(let i=0;i<4;i++){ const ex=cap.x-vx, ez=cap.z-vz, l=Math.hypot(ex,ez), mx=acc*.05; if(l>mx){ vx+=ex/l*mx; vz+=ez/l*mx; } else { vx=cap.x; vz=cap.z; } x+=vx*.05; z+=vz*.05; }
    Q[14+k*2]=(x*c-z*s)/HLm*W.tp[k]; Q[15+k*2]=(x*s+z*c)/HLm*W.tp[k]; const a=dy*[.75,.97,1][k]; Q[20+k*2]=Math.sin(a)*W.td[k]; Q[21+k*2]=Math.cos(a)*W.td[k]; }
}
function motWant(p){   // the velocity he is trying to reach
  const w=p._want||(p._want={x:0,z:0,acc:9}); if(p.state==='move'&&p.mv){ w.x=p.mv.vx||0; w.z=p.mv.vz||0; w.acc=20; return w; } if(p.state!=='idle'){ w.x=p.vx; w.z=p.vz; w.acc=9; return w; }
  const d=p.desire||w; w.acc=7.5+(p.a?p.a.speed*.05:4); if(p.biteT>0){ w.x=p.biteV.x; w.z=p.biteV.z; return w; }
  const mx=(p.wantSp??(p.ref?3.2:4)); w.x=(d.x||0)*(d.mag||0)*mx; w.z=(d.z||0)*(d.mag||0)*mx; return w;
}
// single actions run on the game's own clock: which take, and where in it he is now
const JUMP_PUSH=.09;   // a jump: the legs still push for this long while the rules already have him going up
function motAir(p){ const r=Math.sqrt(Math.max(0,p.vy*p.vy+19.62*Math.max(0,p.y))); return [(r-p.vy)/9.81,(r+p.vy)/9.81]; }   // time since he left the floor, time until he is back
function motAction(p,m){
  const st=p.state, B=MOT.byTag, F=30;
  if(p.fall>0){ if(!(m.fallD>=p.fall)) m.fallD=p.fall; const t=m.fallD-p.fall, a=.45, u=(t-a)/Math.max(.3,m.fallD-a); return t<a?{T:B.fall[0],f:5+13.5*t/a,mir:p.idx&1,k:'fall'}:{T:B.rise[0],f:12+92*Math.pow(u,1.12),mir:p.idx&1,k:'rise'}; } m.fallD=0;   // his feet go from under him; he sits up and gets back into his stance
  if(st==='shoot'){ const T=p.ftShot||m.ft&&m.act&&p.t>.02?B.free[0]:p.fade?B.shot[0]:(p.shotTake||(p.shotTake=B[['shot','pull','shot'][(p.num||0)%3]][0])), o=T.o; m.ft=!!p.ftShot||(m.ft&&p.t>.02);
    const g=p.gather||.35, rel=p.released&&p.relAtT!==undefined?p.relAtT:Math.max(g+.06,(isUser(p)&&p.userShot?p.idealT:p.aiRelease)||g+.2), lead=rel-g, take=o.take!==undefined?o.take:o.rel-lead*F; let f;
    if(!p.jumped){ const r=clamp((take-o.start)/(g*F),1,1.5); f=take-(g-p.t)*F*r; } else if(!p.released) f=take+clamp((p.t-g)/Math.max(.05,lead),0,1.25)*(o.rel-take); else { f=o.rel+(p.t-rel)*F; if(o.land&&p.y>0){ const tl=(p.vy+Math.sqrt(p.vy*p.vy+19.62*p.y))/9.81; f=o.land-tl*F*Math.min(1.35,(o.land-o.rel)/Math.max(.1,(tl+p.t-rel)*F)); f=Math.max(o.rel,f); } }
    return {T,f:Math.max(0,f),mir:0,k:'shoot'}; }
  if(st==='layup'){ const T=B.layup[0], o=T.o, jt=p.lay?p.lay.jt:.1, rl=p.lay?p.lay.rel:.26, mir=p.lay&&p.lay.hand>0?1:0; let f;
    if(!p.jumped){ const r=clamp((o.take-o.start)/(jt*F),1,1.5); f=o.take-(jt-p.t)*F*r; } else if(!p.released) f=o.take+clamp((p.t-jt)/rl,0,1.3)*(o.rel-o.take); else { const tl=p.y>0?(p.vy+Math.sqrt(p.vy*p.vy+19.62*p.y))/9.81:0; f=Math.max(o.rel+(p.t-p.relAtT)*F*.6,o.land-tl*F); }
    return {T,f:Math.max(0,f),mir,k:'layup'}; }
  if(st==='dunk'||p.hang>0){ const T=B.layup[0], o=T.o, jt=p.dkT||.08; let f=!p.jumped?o.take-(jt-p.t)*F*clamp((o.take-o.start)/(jt*F),1,1.5):p.hang>0?o.take+7+4*(1-Math.min(1,p.hang/.32)):!p.released?o.take+(p.t-jt)/.3*7:Math.max(o.take+11,o.land-(p.y>0?(p.vy+Math.sqrt(p.vy*p.vy+19.62*p.y))/9.81:0)*F); return {T,f,mir:0,k:'dunk'}; }
  if(st==='jump'||st==='oop'&&p.y>0){ const T=B.leap[0], o=T.o, [tj,tl]=motAir(p), f=tj<JUMP_PUSH?o.take-7+7*tj/JUMP_PUSH:clamp(o.land-tl*F,o.take,o.land); return {T,f,mir:p.idx&1,k:'jump'}; }
  if(st==='idle'&&game.jb&&game.jb.tossed&&!game.jb.tipped&&game.jb.jumpers.includes(p)) return {T:B.leap[0],f:9*smooth((game.time-(game.jb.t0||0))/.55),mir:p.idx&1,k:'load'};   // the ball is on its way up: he sinks and gets ready to jump
  return null;
}
// dribble moves are captured ones: take, first and last frame, hand before and after (1 left, -1 right), the way he turns
const MOT_MOVE={ cross:[['06_13',704,721,1,-1],['06_13',627,646,1,-1]], fast:[['102_14',12,31,-1,1]], btl:[['06_13',97,118,-1,1],['06_12',30,50,-1,1]], btb:[['06_13',776,796,-1,1]], spin:[['102_12',0,30,-1,1,-1],['102_11',0,28,-1,1,-1]],
  hesi:[['102_30',3,21,-1,-1]], inout:[['102_19',10,28,1,1]], jab:[['102_18',8,21,-1,-1]], stepback:[['06_13',1086,1106,1,-1]] };
function motMove(p){   // the captured piece for the move that starts now, mirrored to the hand that has the ball
  if(!HUM.ready||!MOT.takes) return null; const mv=p.mv, side=(p.ballSide||-1)>0?1:-1; let k=mv.type; if((k==='cross'||k==='btl'||k==='btb')&&mv.s1===side) k='inout'; if(k==='cross'&&Math.hypot(p.vx,p.vz)>3.4) k='fast';
  const L=MOT_MOVE[k]; if(!L) return null; const E=L[(p.num||0)%L.length], T=MOT.takes.find(t=>t.name===E[0]&&t.tag==='D'); if(!T||E[2]>=T.n) return null; const mir=E[3]!==side?1:0; let ball=k!=='btb'; for(let f=E[1];f<=E[2]&&ball;f++) if(MOT.bs[T.at+f]===4) ball=false;
  if(k==='stepback') mv.s1=-side; const C={T,f0:E[1],f1:E[2],mir,ball,dir:(E[5]||-1)*(mir?-1:1)};
  if(k==='spin'){ C.g=[0]; let a=0; for(let f=E[1];f<E[2];f++){ a+=Math.abs(MOT.rv[(T.at+f)*3+2])/30; C.g.push(a+.6*smooth((f+1-E[1])/5)); } const e=C.g[C.g.length-1]; C.g=C.g.map(x=>x/e); }
  return C;
}
function motTurn(C,u){ const g=C.g; if(!g) return smooth(u); const x=clamp(u,0,1)*(g.length-1), i=Math.min(g.length-2,Math.floor(x)); return lerp(g[i],g[i+1],x-i); }
function motUpdate(p,m,dt){
  const h=p.h, B=p.rig.B, HLm=B.rest[14].y*h, F=30, A=motAction(p,m);
  m.next-=dt;
  if(A){ if(m.act!==A.k||m.T!==A.T||m.mir!==A.mir){ motJump(m,A.T,A.f,A.mir,A.k==='jump'?.035:A.k==='load'||A.k==='rise'?.13:.09,dt); m.act=A.k; } else m.f=Math.max(m.f-.5,A.f); m.g=''; m.rate=1; m.next=0; motPose(m,dt); return; }
  if(p.state==='move'&&p.mv&&p.mv.cap){ const C=p.mv.cap, f=C.f0+(C.f1-C.f0)*clamp(p.mv.t/p.mv.dur,0,1); if(m.mv!==p.mv){ m.mv=p.mv; motJump(m,C.T,f,C.mir,.08,dt); } else m.f=Math.max(m.f,f); m.g='D'; m.act=null; m.rate=(C.f1-C.f0)/(p.mv.dur*F); m.next=.08; motPose(m,dt); return; }
  const w=motWant(p), v=Math.hypot(p.vx,p.vz), ws=Math.hypot(w.x,w.z);
  // after a shot or a landing the take runs on until he is asked to go somewhere
  if(m.act&&p.state==='idle'&&!(p.fall>0)&&(p.y||0)<=.02&&ws<.6&&m.f<m.T.n-3&&game.ball.holder!==p){ m.f+=dt*F; motPose(m,dt); return; }
  m.act=null;
  const has=game.ball&&game.ball.holder===p&&!(p.fall>0), def=!has&&(p.state==='steal'||isDefStance(p)&&!(v>(m.g==='G'?4.4:3.9))&&(isUser(p)||v>1||Math.hypot(game.ball.x-p.x,game.ball.z-p.z)<7)), tip=!has&&!p.ref&&game.jb&&!game.jb.tipped&&v<.3, g=has?'D':def?'G':tip?'R':p.ref||!motLive()?'I':'N', nd=g==='D'?31:26, Q=m.Q;
  if(m.T&&m.g===g){   // keep to the clip, a little faster or slower as he moves
    const j=(m.T.at+Math.min(m.T.n-1,Math.floor(m.f)))*3, cv=Math.hypot(MOT.rv[j],MOT.rv[j+1])*HLm, want=cv>.7&&v>.5?clamp(v/cv,.8,1.28):1; m.rate+=(want-m.rate)*(1-Math.exp(-dt*8)); m.f+=dt*F*m.rate; }
  const turn=Math.hypot(w.x-m.dx,w.z-m.dz)>1.1, end=!m.T||m.g!==g||m.f>=m.T.n-2.2;
  if(end||m.next<=0||turn&&m.next<.06){
    m.dx=w.x; m.dz=w.z; m.next=.1+.02*((p.idx||0)%3);
    if(!m.T||m.g===''||m.g!==g) motQueryPose(p,m,Q,HLm,g); else motFeat(m.T.at+Math.min(m.T.n-1,Math.round(m.f)),m.mir,Q,0,g==='D');
    if(g==='D') Q[30]=((p.state==='move'&&p.mv&&p.mv.s1)||p.ballSideCur||p.ballSide||-1)>0?MOT_W.side:-MOT_W.side;
    motAhead(p,Q,HLm);
    const G=MOT.grp[g], cur=m.T?m.T.at+Math.round(m.f):-1; let cc=1e9; if(!end){ const o=_cf; motFeat(cur,m.mir,o,0,g==='D'); cc=0; for(let j=0;j<nd;j++){ const e=o[j]-Q[j]; cc+=e*e; } }
    const [bi,bc]=motSearch(g,Q,nd,end&&m.T?[m.T.at+m.f-3,m.T.at+m.T.n]:null,v<.3&&ws<.3&&g!=='D'?2.2:0,(p.idx||0)+(p.team||0)*7.3+(p.ref?3.1:0));
    if(bi>=0&&(end||bc<cc*.82-.12)){ const f=G.idx[bi], T=MOT.takes[MOT.ft[f]]; if(!(T===m.T&&G.mir[bi]===m.mir&&Math.abs(f-cur)<4)) motJump(m,T,f-T.at,G.mir[bi],m.g===''?.11:.13,dt); }
    m.g=g; m.cost=bc; }
  motPose(m,dt);
}
const _cf=new Float32Array(31);
function motLive(){ const b=game.ball; return game.mode==='game'&&!!b&&(b.state==='held'||b.state==='pass'||b.state==='shot'||b.state==='loose'||b.state==='jb')&&!(game.ft||game.over||game.quarterBreak>0); }
function motQueryPose(p,m,Q,HLm,g){   // feet as they are on the screen now (after an action or a change of role)
  const W=MOT_W, F=m.feet, yaw=p.ryaw??p.yaw, c=Math.cos(yaw), s=Math.sin(yaw), px=p.rx??p.x, pz=p.rz??p.z;
  for(let i=0;i<2;i++){ const f=F[i], sd=i?-1:1; if(f.ox===undefined){ Q[i*3]=sd*.12*W.pos; Q[i*3+1]=.06*W.pos; Q[i*3+2]=0; } else { const dx=f.ox-px, dz=f.oz-pz; Q[i*3]=clamp((dx*c-dz*s)/HLm,-.8,.8)*W.pos; Q[i*3+1]=clamp((f.oy||.06)/HLm,0,.6)*W.pos; Q[i*3+2]=clamp((dx*s+dz*c)/HLm,-.8,.8)*W.pos; } const v=f.lock?1:0; Q[6+i*3]=-(p.vx*c-p.vz*s)/HLm*v*W.vel; Q[7+i*3]=0; Q[8+i*3]=-(p.vx*s+p.vz*c)/HLm*v*W.vel; }
  if(g==='D'){ const b=m.ball; Q[26]=b.x/HLm*W.ball; Q[27]=b.y/HLm*W.ball; Q[28]=b.z/HLm*W.ball; Q[29]=0; }
}

// ---------- from the captured movement to this body, on this floor ----------
const _f=[0,1].map(()=>({hip:new THREE.Vector3(),kn:new THREE.Vector3(),an:new THREE.Vector3(),to:new THREE.Vector3(),pole:new THREE.Vector3(),hn:new THREE.Vector3(),q:new THREE.Quaternion(),qt:new THREE.Quaternion()})), _arm=[0,1].map(()=>({W:new THREE.Vector3(),pole:new THREE.Vector3(),hn:new THREE.Vector3(),rel:new THREE.Quaternion(),palm:new THREE.Vector3(),nor:new THREE.Vector3()}));
const _ov=Array.from({length:22},()=>new THREE.Quaternion()), _ovh=new THREE.Vector3(), _qL=new THREE.Quaternion(), _qa1=new THREE.Quaternion(), _qa2=new THREE.Quaternion(), _qa3=new THREE.Quaternion(), _qa4=new THREE.Quaternion(), _c1=new THREE.Vector3(), _c2=new THREE.Vector3(), _c3=new THREE.Vector3(), _hipV=new THREE.Vector3(), _bt=new THREE.Vector3();
const PASS_TAKE={chest:'chest',precise:'chest',bounce:'chest',lob:'over',oop:'over'};
function motTrunkClear(q,P0,P3,h,add){   // keep a point of the arm outside the trunk: an elliptical tube from the hips to the shoulders. true = it was inside
  const t=(q.y-P0.y)/Math.max(.05*h,P3.y-P0.y); if(t<-.35||t>.95) return false; const u=clamp(t,0,1), cx=P0.x+(P3.x-P0.x)*u, cz=P0.z+(P3.z-P0.z)*u, a=(.092+.018*u)*h+add, b=(.070+.006*u)*h+add, dx=q.x-cx, dz=q.z-cz, e=Math.sqrt((dx/a)**2+(dz/b)**2);
  if(e>=1) return false; const ed=1-smooth((Math.abs(t-.3)-.42)/.23), g=e<.05?1:1+(1/e-1)*ed; q.x=cx+(e<.05?a*ed*Math.sign(q.x||1):dx*g); q.z=cz+dz*g; return true;
}
// the hand is kept as a rotation away from the forearm, so that mixing a captured arm with one that reaches never breaks a wrist
const WR_SW=1.06, WR_TW=1.75;
function motSoft(a,l){ const b=l*.25; if(a<l-b) return a; const r=l-b+b*(1-Math.exp(-(a-l+b)/b)); return a>2.1?r*(1-.55*smooth((a-2.1)/1)):r; }
function motWrist(q){   // what a wrist and a forearm can do: 60 degrees of bend, 100 of turn
  let x=q.x,y=q.y,z=q.z,w=q.w; if(w<0){ x=-x;y=-y;z=-z;w=-w; } const l=Math.hypot(x,w), tx=l<1e-4?0:x/l, tw=l<1e-4?1:w/l, s=_r2.set(x,y,z,w).multiply(_r3.set(-tx,0,0,tw)), a=2*Math.acos(Math.min(1,Math.abs(s.w))), t=2*Math.atan2(tx,tw), a2=motSoft(a,WR_SW), t2=Math.sign(t)*motSoft(Math.abs(t),WR_TW);
  if(Math.abs(a2-a)<1e-5&&Math.abs(t2-t)<1e-5) return q; const n=Math.hypot(s.x,s.y,s.z)||1, k=Math.sin(a2/2)/n*(s.w<0?-1:1); return q.set(s.x*k,s.y*k,s.z*k,Math.cos(a2/2)).multiply(_r3.set(Math.sin(t2/2),0,0,Math.cos(t2/2)));
}
const _mf1=new THREE.Vector3(), _mf2=new THREE.Vector3(), _mf3=new THREE.Vector3(), _mfq=new THREE.Quaternion();
function motFore(cl,S,E,W,hn0,LL){   // the forearm's own frame: along the bone, turned like the hinge of the elbow
  _mf1.set(E.x-S.x,E.y-S.y,E.z-S.z); _mf2.set(W.x-E.x,W.y-E.y,W.z-E.z); _mf3.crossVectors(_mf1,_mf2); const l=_mf3.length(), w=smooth(l/LL/.4); if(l>1e-5) _mf3.multiplyScalar(1/l); _mf3.multiplyScalar(w).addScaledVector(hn0,1-w); if(_mf3.lengthSq()<1e-6) _mf3.copy(hn0); aimQ(_mfq,cl+2,_mf2,_mf3); return _mfq;
}
function motArm(cl,sd,A,Aq,h,B,pos,Q){   // shoulder is placed: put the wrist where it should be, elbow towards the pole
  const L1=B.len[cl+2]*h, L2=B.len[cl+3]*h, k=ik(pos[cl+1],A.W,L1,L2,A.pole); pos[cl+2].set(k.B.x,k.B.y,k.B.z); pos[cl+3].set(k.C.x,k.C.y,k.C.z);
  const ua=_c1.subVectors(pos[cl+2],pos[cl+1]), fo=_c2.subVectors(pos[cl+3],pos[cl+2]), hn=_c3.crossVectors(ua,fo), s=hn.length()/(L1*L2), w=smooth(s/.4); if(s>1e-5) hn.multiplyScalar(1/hn.length()); hn.multiplyScalar(w).addScaledVector(A.hn,1-w); if(hn.lengthSq()<1e-6) hn.copy(A.hn);
  aimQ(Q[cl+1],cl+1,ua,hn); aimQ(Q[cl+2],cl+2,fo,hn); Q[cl+3].copy(Q[cl+2]).multiply(motWrist(A.rel));
}
function motPalm(A,cl,sd,h,B,pos,Q){ A.nor.set(0,-1,0).applyQuaternion(Q[cl+3]); return A.palm.set(sd*B.hand*.50*h,0,0).applyQuaternion(Q[cl+3]).add(pos[cl+3]).addScaledVector(A.nor,.012*h); }
function motHigh(p){ const y=p.ry??p.y??0; return p.state==='jump'&&y>0?y*smooth((motAir(p)[0]-.06)/.16):y; }   // how high he is drawn: he leaves the floor when the legs are straight
function poseHuman(p,dt,tp,P){
  const R=p.rig, h=p.h, B=_B=R.B, S=SK, pos=S.pos, Q=S.q, par=B.par, off=B.off, rest=B.rest, HL=rest[14].y*h, kd=clamp(dt,0,.05), m=p.mo||(p.mo=motState()), ex=k=>1-Math.exp(-kd*k);
  motUpdate(p,m,kd); if(p.state==='jump') R.g.position.y=motHigh(p);
  const yaw=p.ryaw??p.yaw, c=Math.cos(yaw), s=Math.sin(yaw), px=p.rx??p.x, pz=p.rz??p.z, py=motHigh(p), mm=m.g!==''&&!m.act, st=p.state, b=game.ball, has=!!b&&b.holder===p, air=py>.02||p.hang>0;
  const lvx=p.vx*c-p.vz*s, lvz=p.vx*s+p.vz*c, v=Math.hypot(lvx,lvz);
  for(let i=0;i<22;i++) Q[i].copy(m.q[i]);
  const hip=_hipV.copy(m.hip).multiplyScalar(HL); if(p.landT>0&&mm) hip.y-=.045*h*Math.sin(Math.PI*clamp(p.landT/.22,0,1));
  // ---- he moves in a slightly different direction, or at another speed, than the captured player: turn the legs, stretch the stride
  { let d=0, sc=1; if(mm){ const j=(m.T.at+Math.min(m.T.n-1,Math.round(m.f)))*3, cx=MOT.rv[j]*(m.mir?-1:1)*HL, cz=MOT.rv[j+1]*HL, a=Math.hypot(cx,cz); if(a>.45&&v>.45){ d=angDiff(Math.atan2(cx,cz),Math.atan2(lvx,lvz)); if(Math.abs(d)>2) d=0; d=clamp(d,-.8,.8)*smooth((v-.45)/.8); sc=clamp(v/(a*m.rate),.7,1.35); } }
    m.warp+=(d-m.warp)*ex(7); m.sc=(m.sc||1)+(sc-(m.sc||1))*ex(7); }
  if(Math.abs(m.warp)>.002){ const w=m.warp, t=(f,l)=>{ _qa1.setFromAxisAngle(_up,w*f); for(const i of l) Q[i].premultiply(_qa1); }; t(1,[0,14,15,16,17,18,19,20,21]); t(.65,[1]); t(.45,[2]); t(.3,[3,6,7,8,9,10,11,12,13]); t(.12,[4]); const x=hip.x, z=hip.z; hip.x=x*Math.cos(w)+z*Math.sin(w); hip.z=-x*Math.sin(w)+z*Math.cos(w); }
  // ---- hanging from the rim is drawn by the game itself
  m.wp+=((p.hang>0?1:0)-m.wp)*ex(11); const wp=m.wp<.004?0:m.wp, wu=(m.wu+=((st==='steal'?.75:0)-m.wu)*ex(st==='steal'?18:9));
  const qP=S.qs[0], qC=S.qs[1], qH=S.qs[2], lx=P.chest.x-P.pel.x, ly=Math.max(.05*h,P.chest.y-P.pel.y), lz=P.chest.z-P.pel.z;
  qH.setFromUnitVectors(_up,_c1.set(lx*.25,ly,lz*.25).normalize()).multiply(_qa1.setFromEuler(S.eu.set(P.hp.x,P.tw.z,0,'YXZ')));
  if(wp||wu>.01){ qC.setFromUnitVectors(_up,_c1.set(lx,ly,lz).normalize()).multiply(_qa1.setFromAxisAngle(_up,P.tw.x*.7)); qP.setFromUnitVectors(_up,_c1.set(lx*.4,ly,lz*.4).normalize()).multiply(_qa1.setFromAxisAngle(_up,P.tw.y));
    const w=Math.max(wp,wu); Q[0].slerp(qP,wp); Q[1].slerp(_qa1.copy(qP).slerp(qC,.35),w); Q[2].slerp(_qa1.copy(qP).slerp(qC,.7),w); Q[3].slerp(qC,w); for(const i of [6,10]) Q[i].slerp(qC,w); if(wp){ hip.x=lerp(hip.x,P.pel.x,wp); hip.z=lerp(hip.z,P.pel.z,wp); hip.y=lerp(hip.y,HL*.985+(P.pel.y-.5*h),wp); } }
  // ---- legs as captured
  const root=_c3.addVectors(off[14],off[18]).multiplyScalar(-.5*h).applyQuaternion(Q[0]).add(hip), ux=m.ux=v>.4?lvx/v:m.ux||0, uz=m.uz=v>.4?lvz/v:m.uz||0, kS=mm?m.sc-1:0; let need=0;
  for(let i=0;i<2;i++){ const L=_f[i], th=i?18:14, F=m.feet[i], sd=i?-1:1;
    L.hip.copy(off[th]).multiplyScalar(h).applyQuaternion(Q[0]).add(root); L.kn.copy(off[th+1]).multiplyScalar(h).applyQuaternion(Q[th]).add(L.hip); L.an.copy(off[th+2]).multiplyScalar(h).applyQuaternion(Q[th+1]).add(L.kn); L.q.copy(Q[th+2]); L.qt.copy(Q[th+3]); L.hn.set(1,0,0).applyQuaternion(Q[th]);
    L.pole.copy(L.hip).add(L.an).multiplyScalar(-.5).add(L.kn); L.pole.addScaledVector(_c1.set(0,0,1).applyQuaternion(Q[th]),.05*h);   // the knee points where the front of the thigh points, also when the leg is straight
    if(kS){ const d=((L.an.x-hip.x)*ux+(L.an.z-hip.z)*uz)*kS; L.an.x+=ux*d; L.an.z+=uz*d; }
    if(wp){ const f=i?P.fR:P.fL; L.an.lerp(_c1.set(f.x,f.y+rest[th+2].y*h,f.z),wp); _qa1.setFromAxisAngle(_up,sd*.1).multiply(_qa2.setFromAxisAngle(S.X,p.fall>0?-.8:.6)); L.q.slerp(_qa1,wp); L.qt.slerp(_qa1,wp); L.pole.lerp(_c1.set(sd*.2,p.fall>0?1:.2,1),wp); }
    L.to.copy(off[th+3]).multiplyScalar(h).applyQuaternion(L.q).add(L.an);
    // the foot that carries him stays where it is on the floor; the rest of the time it follows the capture
    const con=!air&&wp<.5&&(m.act||mm)&&motContact(m,i), wx=px+L.to.x*c+L.to.z*s, wz=pz-L.to.x*s+L.to.z*c, tele=F.ox!==undefined&&Math.hypot(F.ox-wx,F.oz-wz)>1.1*h; if(tele||F.ox===undefined){ F.lock=false; F.ex=F.ez=0; F.k=1; F.ox=wx; F.oz=wz; F.cool=false; }
    if(!con) F.cool=false;
    const fv=kd>0&&F.px!==undefined?Math.hypot(wx-F.px,wz-F.pz)/kd:0; F.px=wx; F.pz=wz;   // a foot still on its way does not stop dead
    if(con&&!F.lock&&(!F.cool||F.k>=1)&&fv<2.2){ F.lock=true; F.lx=F.ox; F.lz=F.oz; const f=_c1.set(0,0,1).applyQuaternion(L.q); F.yaw=yaw+Math.atan2(f.x,f.z); if(p===game.user&&v>1.2&&kd>0) sStep(Math.min(1,v/6),{x:F.lx,y:0,z:F.lz}); }
    if(F.lock&&(!con||Math.hypot(wx-F.lx,wz-F.lz)>.15*h)){ F.lock=false; F.cool=con; F.ex=F.lx-wx; F.ez=F.lz-wz; F.k=0; F.kT=con?.22:.17; F.up=con?Math.min(1,Math.hypot(F.ex,F.ez)/(.10*h)):0; }
    let ox,oz; if(F.lock){ ox=F.lx; oz=F.lz; } else { F.k=Math.min(1,(F.k??1)+kd/(F.kT||.17)); const e=1-smooth(F.k); ox=wx+F.ex*e; oz=wz+F.ez*e; if(F.k>=1) F.up=0; } F.ox=ox; F.oz=oz;
    // a planted foot does not turn with the body until the body has turned a good way past it
    { const f=_c1.set(0,0,1).applyQuaternion(L.q), t=F.lock?clamp(angDiff(yaw+Math.atan2(f.x,f.z),F.yaw),-.55,.55):0; F.tw=(F.tw||0)+(t-(F.tw||0))*(F.lock?1:ex(12)); if(Math.abs(F.tw)>.003){ _qa1.setFromAxisAngle(_up,F.tw); L.q.premultiply(_qa1); L.qt.premultiply(_qa1); _qa1.setFromAxisAngle(_up,F.tw*.45); L.pole.applyQuaternion(_qa1); } }
    // height: the sole meets the floor
    const rt=rest[th+3].y*h; let ty=L.to.y; { const w=con?rt-ty:Math.max(0,rt*.96-ty); m.yo[i]+=((air?Math.max(0,rt*.9-py-ty):w)-m.yo[i])*ex(con?30:14); ty+=m.yo[i]; if(!F.lock&&F.up) ty+=.055*h*F.up*Math.sin(Math.PI*F.k)**2; }
    const dx=ox-px, dz=oz-pz; L.to.set(dx*c-dz*s,ty,dx*s+dz*c); F.oy=ty;
    L.an.copy(_c1.copy(off[th+3]).multiplyScalar(-h).applyQuaternion(L.q)).add(L.to);
    if(!air){ const hl=_c1.set(0,-rest[th+2].y*h,-.026*h).applyQuaternion(L.q).add(L.an).y; if(hl<.002) L.an.y-=hl-.002; } }
  // ---- weight: he leans into the change of speed
  { let ax=0, az=0; if(mm&&!air){ ax=(p.accX||0)*c-(p.accZ||0)*s; az=(p.accX||0)*s+(p.accZ||0)*c; const l=Math.hypot(ax,az); if(l>.01){ const a=.16*Math.atan(l/9.8); ax*=a/l; az*=a/l; } } m.lx+=(ax-m.lx)*ex(6); m.lz+=(az-m.lz)*ex(6);
    const a=Math.hypot(m.lx,m.lz); if(a>.002){ _qL.setFromAxisAngle(_c1.set(m.lz/a,0,-m.lx/a),a); hip.applyQuaternion(_qL); for(let i=0;i<14;i++) Q[i].premultiply(_qL); } }
  // ---- a pass: arms and chest from the captured pass over whatever the legs are doing
  { const o=m.pass||(m.pass={w:0}); let w=0; if(p.passW){ o.T=MOT.byTag[PASS_TAKE[p.passW.type]||'chest'][0]; o.f=o.T.o.rel-5*clamp(p.passW.T/PASS_WIND,0,1); w=1; } else if(p.passAnim>0&&p.passDir&&!has){ if(!o.T) o.T=MOT.byTag.chest[0]; o.f=o.T.o.rel+(.34-p.passAnim)*30*1.05; w=smooth(p.passAnim/.16); } o.w+=(w-o.w)*ex(w>o.w?42:12);
    if(o.w>.01&&o.T&&(st==='idle'||st==='move')){ motSample(o.T,o.f,false,_ov,_ovh); const d=p.passDir||{x:0,z:1,y:0}, az=clamp(Math.atan2(d.x,Math.max(d.z,-.35)),-1.25,1.25), t=(f,l,k)=>{ _qa1.setFromAxisAngle(_up,az*f); if(k&&d.y<0) _qa1.multiply(_qa2.setFromAxisAngle(S.X,.38)); for(const i of l) Q[i].slerp(_qa2.copy(_qa1).multiply(_ov[i]),o.w*(i<4?.75:1)); }; t(.25,[1]); t(.45,[2]); t(.6,[3,6,10]); t(1,[7,8,9,11,12,13],true); } }
  // ---- hips low enough for both feet to reach the floor
  pos[0].copy(_c3.addVectors(off[14],off[18]).multiplyScalar(-.5*h).applyQuaternion(Q[0])).add(hip);
  for(let i=0;i<2;i++){ const L=_f[i], th=i?18:14, mx=(B.len[th+1]+B.len[th+2])*h*.972; _c1.copy(off[th]).multiplyScalar(h).applyQuaternion(Q[0]).add(pos[0]); const dh2=(_c1.x-L.an.x)**2+(_c1.z-L.an.z)**2, lim=L.an.y+Math.sqrt(Math.max(.01,mx*mx-dh2)); if((m.feet[i].lock||wp>.5)&&_c1.y>lim) need=Math.max(need,_c1.y-lim); }
  need=Math.min(need,.12*h); m.drop+=(need-m.drop)*ex(need>m.drop?28:7); pos[0].y-=m.drop;
  const fk=i=>pos[i].copy(off[i]).multiplyScalar(h).applyQuaternion(Q[par[i]]).add(pos[par[i]]);
  fk(1); fk(2); fk(3); fk(4);
  // ---- head: the captured movement, with the eyes on the play
  { const w=m.act&&wp<.1?(m.act==='shoot'?.25:m.act==='load'||m.act==='jump'?1:p.fall>0?.15:.45):.62; Q[5].slerp(qH,Math.max(w,wp)); const a=Q[3].angleTo(Q[5]); if(a>NECK_MAX) Q[5].copy(_qa1.copy(Q[3]).slerp(Q[5],NECK_MAX/a)); Q[4].copy(Q[3]).slerp(Q[5],.5); fk(5); if(window.__audit) p.audN=Q[3].angleTo(Q[5]); }
  // ---- arms
  const dk=st==='dunk'?motDunk(p,m,h,c,s,px,py,pz,has):game.jb?p.ref?motToss(p,h,c,s,px,py,pz):st==='jump'?motTip(p,m,h,c,s,px,py,pz):null:null; m.dk=dk; const T=motArmsWanted(p,m,tp,P,has,h); m.bL+=(T[0]-m.bL)*ex(T[0]>m.bL?16:9); m.bR+=(T[1]-m.bR)*ex(T[1]>m.bR?16:9);
  for(let i=0;i<2;i++){ const sd=i?-1:1, cl=i?10:6, A=_arm[i], w=Math.max(i?m.bR:m.bL,wp); 
    fk(cl); fk(cl+1); const E=_c1.copy(off[cl+2]).multiplyScalar(h).applyQuaternion(Q[cl+1]).add(pos[cl+1]); A.W.copy(off[cl+3]).multiplyScalar(h).applyQuaternion(Q[cl+2]).add(E); A.hn.set(0,-sd,0).applyQuaternion(Q[cl+1]); A.rel.copy(motFore(cl,pos[cl+1],E,A.W,A.hn,B.len[cl+2]*B.len[cl+3]*h*h)).invert().multiply(Q[cl+3]);
    { const S0=pos[cl+1], fw=_c2.set(0,0,1).applyQuaternion(Q[3]), u=_c3.subVectors(E,S0), l=u.length(), b=Math.asin(clamp(-u.dot(fw)/l,-1,1)), b2=b>0?motSoft(b,1.12):b; if(b-b2>.004){ _mf3.crossVectors(u,fw); if(_mf3.lengthSq()>1e-8){ _qa1.setFromAxisAngle(_mf3.normalize(),b-b2); E.sub(S0).applyQuaternion(_qa1).add(S0); A.W.sub(S0).applyQuaternion(_qa1).add(S0); A.hn.applyQuaternion(_qa1); } } }   // an upper arm goes no further back than a shoulder lets it
    motTrunkClear(E,pos[0],pos[3],h,.026*h); motTrunkClear(A.W,pos[0],pos[3],h,.020*h); A.pole.copy(pos[cl+1]).add(A.W).multiplyScalar(-.5).add(E); { const l=A.pole.length(); if(l<.02*h) A.pole.set(sd*.4,-.4,-.8); else A.pole.multiplyScalar(1/l); }
    if(dk&&dk.w[i]>.01) motBusy(dk[i],sd,cl,A,dk.w[i],h,B,pos,Q); else if(w>.01){ const X=_X[i]; X.palm=i?P.hR:P.hL; X.pole=i?p.poles.R:p.poles.L; X.ball=tp.ball; X.n=i?p.hand.nR:p.hand.nL; motBusy(X,sd,cl,A,w,h,B,pos,Q); }
    motArm(cl,sd,A,null,h,B,pos,Q); motPalm(A,cl,sd,h,B,pos,Q); }
  // ---- the ball
  const fg=motBall(p,m,kd,h,HL,B,pos,Q,c,s,px,py,pz,has);
  // ---- legs: hips and feet are placed, bend the knees
  for(let i=0;i<2;i++){ const L=_f[i], th=i?18:14; fk(th); const L1=B.len[th+1]*h, L2=B.len[th+2]*h; { const l=L.pole.length(); if(l<.004*h) L.pole.set((i?-1:1)*.1,0,1).applyQuaternion(Q[0]); else L.pole.multiplyScalar(1/l); }
    { const d=_c1.subVectors(L.an,pos[th]), l=d.length(), da=.95*(L1+L2), ds=.045*(L1+L2); if(l>da) L.an.copy(pos[th]).addScaledVector(d,(da+ds*(1-Math.exp(-(l-da)/ds)))/l); }   // a knee straightens softly, it never snaps
    const k=ik(pos[th],L.an,L1,L2,L.pole); pos[th+1].set(k.B.x,k.B.y,k.B.z); pos[th+2].set(k.C.x,k.C.y,k.C.z);
    const ua=_c1.subVectors(pos[th+1],pos[th]), fo=_c2.subVectors(pos[th+2],pos[th+1]), hn=_c3.crossVectors(ua,fo), sn=hn.length()/(L1*L2), w=smooth(sn/.3); if(sn>1e-5) hn.multiplyScalar(1/hn.length()); hn.multiplyScalar(w).addScaledVector(L.hn,1-w); if(hn.lengthSq()<1e-6) hn.set(1,0,0);
    aimQ(Q[th],th,ua,hn); aimQ(Q[th+1],th+1,fo,hn); Q[th+2].copy(L.q); Q[th+3].copy(L.qt); { const a=Q[th+1].angleTo(L.q), m2=motSoft(a,1.08); if(a>m2+1e-4){ Q[th+2].copy(Q[th+1]).slerp(L.q,m2/a); Q[th+3].copy(L.q).invert().multiply(L.qt).premultiply(Q[th+2]); } } fk(th+3); }
  const kf=dt>0?ex(14):1; for(let i=0;i<2;i++) humFingers(R,i,fg[i],kf); humSolve(p,R,pos,Q);
}
const _ex=new THREE.Vector3(), _en=new THREE.Vector3(), _pp=[new THREE.Vector3(),new THREE.Vector3()], _X=[{},{}], _dk=[0,1].map(()=>({palm:{x:0,y:0,z:0},pole:{x:0,y:0,z:0},n:{x:0,y:0,z:0}})); _dk.w=[0,0];
// the dunk: ball up with both hands, over the head, down through the ring; then he holds on to it. Straight from the clock of the game, nothing lags behind the ball
function motDunk(p,m,h,c,s,px,py,pz,has){
  const D=_dk, jt=p.dkT||.08, two=p.dkTwo, dx=RIM.x-px, dz=RIM.z-pz, rx=dx*c-dz*s, rz=dx*s+dz*c, rh=Math.hypot(rx,rz)||1, fx=rx/rh, fz=rz/rh, set=(o,x,y,z)=>{ o.x=x; o.y=y; o.z=z; }; D.two=two; D.w[0]=D.w[1]=0;
  if(!p.jumped) return null; const k=clamp((p.t-jt)/.3,0,1);
  if(has){ const u=smooth(clamp((k-.12)/.5,0,1)), v=smooth(clamp((k-.6)/.4,0,1)), reach=Math.min(rh,.62), bx=two?0:-.13*h; let x=lerp(bx*.6,bx,u), y=lerp(.92*h,1.27*h,u), z=lerp(.17*h,-.02*h,u); x=lerp(x,fx*reach,v); y=lerp(y,Math.min(RIM.y+.27-py,1.34*h),v); z=lerp(z,fz*reach,v);
    const ny=lerp(lerp(.25,.45,u),-.86,v), nz=lerp(lerp(.5,.85,u),.5,v), nx=two?0:lerp(.35,.05,Math.max(u,v)), l=Math.hypot(nx,ny,nz), R=BALL_R*.99;
    for(let i=0;i<2;i++){ const o=D[i], sd=i?-1:1, sx=two?-sd*lerp(.95,.75,v):nx, sl=two?Math.hypot(sx,ny*.6,nz*.6):l, ax=sx/sl, ay=(two?ny*.6:ny)/sl, az=(two?nz*.6:nz)/sl; set(o.n,ax,ay,az); set(o.palm,x-ax*R,y-ay*R,z-az*R); set(o.pole,sd*.9,lerp(-.35,.1,u),lerp(-.2,.55,u)); }
    const on=smooth(clamp(k/.3,0,1)); D.w[1]=on; if(two) D.w[0]=on; return D; }
  if(p.hang>0||p.released&&p.t-jt<.36+.05){ const fr=Math.max(.22,rh-RIM.r), gy=Math.min(RIM.y-py+.012,1.33*h); for(let i=0;i<2;i++){ const o=D[i], sd=i?-1:1, a=sd*(two?.15:.06); set(o.palm,fx*fr+fz*a,gy,fz*fr-fx*a); set(o.n,fx*.25,-.95,fz*.25); set(o.pole,sd*.7,-.1,-.3); } D.w[1]=1; D.w[0]=two?1:0; return D; }
  return null;
}
function motToss(p,h,c,s,px,py,pz){   // the referee puts the ball up for the jump
  const J=game.jb, b=game.ball, D=_dk, o=D[1]; D.w[0]=D.w[1]=0; if(p!==game.refs[0]||J.tipped&&!(J.t0&&game.time-J.t0<1.2)) return null; const t=J.tossed?game.time-(J.t0||0):0, dx=-.06-px, dz=14-pz; if(Math.hypot(dx,dz)>1) return null;
  const up=J.tossed?.74*(1-Math.exp(-t*13))*(1-.8*smooth((t-.42)/.6)):0; o.palm.x=dx*c-dz*s; o.palm.z=(dx*s+dz*c)*(1-.35*smooth((t-.3)/.6)); o.palm.y=(J.tossed?1.2:b.y)-BALL_R*.99+up-py; o.n.x=0; o.n.y=.97; o.n.z=.25; o.pole.x=-.35; o.pole.y=-.9; o.pole.z=-.2; D.w[1]=J.tossed?1-smooth((t-.5)/.5):smooth(J.t/.3); return D;
}
function motTip(p,m,h,c,s,px,py,pz){   // the jumpers at the jump ball: one hand up to the ball
  const J=game.jb, b=game.ball, D=_dk, i=1, o=D[i], tj=motAir(p)[0], q=m.tipAt||(m.tipAt={x:0,y:0,z:0}); D.w[0]=D.w[1]=0; if(!J.jumpers.includes(p)) return null;
  if(!J.tipped||tj<.05){ const dx=b.x-px, dz=b.z-pz; q.x=dx*c-dz*s; q.z=dx*s+dz*c; q.y=b.y-py-.05; } o.palm.x=q.x; o.palm.y=q.y; o.palm.z=q.z; o.n.x=0; o.n.y=.35; o.n.z=.94; o.pole.x=-.9; o.pole.y=-.2; o.pole.z=-.1; D.w[i]=smooth((tj-.07)/.13)*(1-smooth((tj-.42)/.13)); return D;
}
function motArmsWanted(p,m,tp,P,has,h){   // which arms must reach for something the capture knows nothing about
  const st=p.state; if(p.fall>0||p.hang>0) return [0,0]; if(st==='shoot'||st==='layup'||m.act==='shoot'||m.act==='layup') return [0,0]; if(p.passW||p.passAnim>0) return [0,0];
  if(st==='dunk'||m.act==='load'||st==='jump'&&game.jb&&game.jb.jumpers.includes(p)) return [0,0]; if(st==='steal') return p.stealSide>0?[1,.2]:[.2,1]; if(p.catchT>0&&has) return [1,1]; if(st==='move'&&has) return p.mv.cap&&p.mv.cap.ball?[0,0]:tp.ball&&tp.ball.x>=0?[1,0]:[0,1];
  if(tp.hm==='catch') return [.9,.9]; if(tp.hm==='up'&&st==='jump'&&motAir(p)[0]<.1) return [0,0]; if(tp.hm==='up') return p.jumpKind==='block'&&st==='jump'?(tp.hL.y>tp.hR.y?[1,.25]:[.25,1]):[1,1]; if(p.screenSet) return [1,1]; if(tp.hm==='def') return [P.hL.y>1.08*h?1:0,P.hR.y>1.08*h?1:0]; return [0,0];
}
function motBusy(X,sd,cl,A,w,h,B,pos,Q){   // reach for a target: hand on the ball, up in a shooter's face, on the rim. X: where the palm goes, elbow direction, the ball it holds or the way the palm looks
  const palm=X.palm, pole=X.pole, L1=B.len[cl+2]*h, L2=B.len[cl+3]*h, SA=pos[cl+1], v=SK.v;
  // the shoulder girdle lifts when the hand goes up
  const lift=clamp((palm.y-(pos[3].y+.07*h))/(.3*h),0,1)*.42*w; if(lift>.003){ Q[cl].multiply(_qa1.setFromAxisAngle(SK.Z,sd*lift)); pos[cl+1].copy(B.off[cl+1]).multiplyScalar(h).applyQuaternion(Q[cl]).add(pos[cl]); }
  const k1=ik(SA,palm,L1,L2,pole), f=v[1].set(k1.C.x-k1.B.x,k1.C.y-k1.B.y,k1.C.z-k1.B.z).normalize(), d=v[2].copy(f), n=v[3]; let on=false;
  if(X.ball){ const bc=v[4].set(X.ball.x,X.ball.y,X.ball.z), ds=Math.hypot(bc.x-palm.x,bc.y-palm.y,bc.z-palm.z); if(ds<BALL_R*1.8&&ds>1e-4){ on=true; n.set(bc.x-palm.x,bc.y-palm.y,bc.z-palm.z).multiplyScalar(1/ds); d.addScaledVector(n,-d.dot(n)); if(d.lengthSq()<.06){ d.set(0,.35,-1); d.addScaledVector(n,-d.dot(n)); } d.normalize(); } }
  if(!on){ const q=X.n; if(q&&q.x*q.x+q.y*q.y+q.z*q.z>1e-4) n.set(q.x,q.y,q.z).normalize(); else n.set(-sd*.75,0,-.5); }
  { const med=v[9].set(k1.B.x-SA.x,k1.B.y-SA.y,k1.B.z-SA.z).cross(f); if(med.lengthSq()<.02*L1*L1) med.crossVectors(v[10].set(pole.x,pole.y,pole.z),v[11].set(palm.x-SA.x,palm.y-SA.y,palm.z-SA.z));
    if(med.lengthSq()>1e-10){ med.normalize().multiplyScalar(sd); const cc=d.dot(f); if(cc<WRIST_C){ const dp=v[10].copy(d).addScaledVector(f,-cc); if(dp.lengthSq()<1e-8) dp.copy(med); dp.normalize(); d.copy(f).multiplyScalar(WRIST_C).addScaledVector(dp,WRIST_S); }
      const nf=n.dot(f), np=v[10].copy(n).addScaledVector(f,-nf); let nl=np.length(); if(nl<.5){ np.addScaledVector(med,.5-nl).addScaledVector(_up,-(.5-nl)*.6); np.addScaledVector(f,-np.dot(f)); nl=np.length()||1; } np.multiplyScalar(1/nl); const cm=np.dot(med);
      if(cm<PRON_C){ const t=v[11].copy(np).addScaledVector(med,-cm); if(t.lengthSq()<1e-8) t.crossVectors(f,med); t.normalize(); np.copy(med).multiplyScalar(PRON_C).addScaledVector(t,PRON_S); } n.copy(np).multiplyScalar(nl).addScaledVector(f,clamp(nf,-.9,.9)); } }
  aimQ(_qa3,cl+3,d,n); const nn=v[6].copy(n).addScaledVector(d,-n.dot(d)).normalize(), wr=v[7].set(palm.x,palm.y,palm.z).addScaledVector(d,-B.hand*.50*h).addScaledVector(nn,-.012*h), pv=v[8].set(pole.x,pole.y,pole.z).normalize();
  let k=ik(SA,wr,L1,L2,pv); { const Fw=v[12].set(0,0,1).applyQuaternion(Q[3]); let back=((k.B.x-SA.x)*Fw.x+(k.B.y-SA.y)*Fw.y+(k.B.z-SA.z)*Fw.z)/L1; for(let it=0;it<5&&back<-SH_BACK;it++){ pv.normalize().addScaledVector(Fw,(-SH_BACK-back)*2.5+.3); k=ik(SA,wr,L1,L2,pv); back=((k.B.x-SA.x)*Fw.x+(k.B.y-SA.y)*Fw.y+(k.B.z-SA.z)*Fw.z)/L1; } }
  { const a=v[13].subVectors(A.W,SA), b=v[14].subVectors(wr,SA), cs=a.dot(b)/(a.length()*b.length()+1e-6), g=smooth((.2-cs)/.9)*Math.sin(Math.PI*w); A.W.lerp(wr,w); if(g>.01) A.W.addScaledVector(v[12].set(0,0,1).applyQuaternion(Q[3]),.26*h*g); }   // from hanging to overhead a hand travels through the front
  A.pole.lerp(pv,w).normalize(); const hn=v[13].set(k.B.x-SA.x,k.B.y-SA.y,k.B.z-SA.z).cross(v[14].set(k.C.x-k.B.x,k.C.y-k.B.y,k.C.z-k.B.z)), h1=hn.lengthSq()>1e-8?hn.normalize():hn.copy(A.hn); motWrist(A.rel).slerp(_qa1.copy(motFore(cl,SA,k.B,k.C,h1,L1*L2)).invert().multiply(_qa3),w); A.hn.lerp(h1,w).normalize();
}
// ---------- the ball in the hands ----------
// Dribbling: the ball leaves on the captured push, bounces and comes back to the hand; shooting and passing: held between both palms.
function motBall(p,m,dt,h,HL,B,pos,Q,c,s,px,py,pz,has){
  const o=m.ball, fg=[null,null], hm=motHands(p,m); fg[0]=hm; fg[1]=hm; if(!has){ m.had=false; p.vb=null; const w=MOT.bw; if(w){ const dx=w.x-px, dz=w.z-pz; o.x=dx*c-dz*s; o.y=w.y-py; o.z=dx*s+dz*c; } return fg; }
  const st=p.state, L=_arm[0], Rr=_arm[1], t=_bt; let mode=5;
  if(!m.had){ m.had=true; m.moved=true; }
  if(st==='shoot'||p.passW||st==='dunk'&&(!p.jumped||m.dk&&m.dk.two)) mode=3; else if(st==='dunk') mode=m.dk&&m.dk.w[1]>.55?2:3; else if(st==='layup') mode=m.T&&m.T.tag==='layup'&&m.f>m.T.o.take+4?(m.mir?1:2):3; else if(m.g==='D'&&!(p.catchT>0)&&(st==='idle'||st==='move'&&p.mv.cap&&p.mv.cap.ball)){ const bs=motBallState(m); mode=bs===4?5:bs; }
  // what the hands (or the captured bounce) say about where the ball is
  const mid=()=>t.copy(L.palm).add(Rr.palm).multiplyScalar(.5), inH=i=>{ const A=_arm[i]; t.copy(A.palm).addScaledVector(A.nor,BALL_R*.985); };
  if(mode===3) mid(); else if(mode===1||mode===2) inH(mode-1);
  else if(mode===0){ const f=Math.min(m.T.n-1.001,m.f), i0=Math.floor(f), a=f-i0, k=(m.T.at+i0)*3, D=MOT.ball, x=lerp(D[k],D[k+3],a)*(m.mir?-1:1), y=lerp(D[k+1],D[k+4],a), z=lerp(D[k+2],D[k+5],a); t.set(x*HL,BALL_R+(y-.125)*HL,z*HL); if(m.warp){ _qa1.setFromAxisAngle(_up,m.warp*.3); t.applyQuaternion(_qa1); } }
  else { const q=ballLocal0(p); t.set(q.x,q.y,q.z); if(p.catchT>0) fg[0]=fg[1]='ball'; else fg[q.x>=0?0:1]='ball'; }
  if(m.moved||mode!==o.mode){ o.ex=o.x-t.x; o.ey=o.y-t.y; o.ez=o.z-t.z; if(o.mode!==3||mode===0||mode===5) o.g=0; o.mode=mode; m.moved=false; }
  const e=Math.exp(-dt*(mode===0?11:mode===3?13:16)); o.ex*=e; o.ey*=e; o.ez*=e; const y0=o.y; o.x=t.x+o.ex; o.y=Math.max(BALL_R-py,t.y+o.ey); o.z=t.z+o.ez;
  // the hands go to the ball, not the ball to the hands: they meet it where it is and take it along
  if(mode>=1&&mode<=3){ o.g=Math.min(1,(o.g||0)+dt*(mode===3?11:16)); const g=smooth(o.g);
    for(let i=0;i<2;i++){ if(mode!==3&&mode!==i+1) continue; const A=_arm[i], cl=i?10:6, sd=i?-1:1; _ex.set(o.x,o.y,o.z); if(mode===3){ const n=_en.copy(Rr.palm0||Rr.palm).sub(L.palm0||L.palm); if(n.lengthSq()>1e-6) n.normalize(); else n.set(-1,0,0); _ex.addScaledVector(n,(i?1:-1)*BALL_R*.985); } else _ex.addScaledVector(A.nor,-BALL_R*.985);
      _ex.sub(A.palm).multiplyScalar(mode===3?Math.max(g,.0):g); const l=_ex.length(), mx=.45*h; if(l>mx) _ex.multiplyScalar(mx/l); if(l>.002){ A.palm0=_pp[i].copy(A.palm); A.W.copy(pos[cl+3]).add(_ex); motArm(cl,sd,A,null,h,B,pos,Q); motPalm(A,cl,sd,h,B,pos,Q); _ex.add(A.palm0).sub(A.palm); if(_ex.lengthSq()<.02*h*h){ A.W.copy(pos[cl+3]).add(_ex); motArm(cl,sd,A,null,h,B,pos,Q); motPalm(A,cl,sd,h,B,pos,Q); } } fg[i]='ball'; }
    L.palm0=Rr.palm0=null; }
  if(mode===0||mode===5){ const dn=o.y<y0-1e-4; if(m.fell&&!dn&&o.y<BALL_R+.12*h&&py<.05&&dt>0) sBounce(.18); m.fell=dn; } else m.fell=false;
  p.vb=p.vb||{}; p.vb.x=o.x; p.vb.y=o.y; p.vb.z=o.z; p.vbT=game.time; return fg;
}
function motHands(p,m){ const a=m.act, v=p.animSp||0; if(p.passAnim>0&&!p.passW) return 'open'; if(a==='shoot') return p.released?'follow':'ball'; if(a==='layup') return p.released?'follow':'reach'; if(p.state==='steal') return 'reach'; if(p.state==='jump'||p.hang>0) return 'open'; if(m.g==='G') return 'open'; return v>3?'run':'relax'; }
