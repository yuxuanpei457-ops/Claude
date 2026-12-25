// How the players move: captured basketball (assets/human/motion.json, made by tools/human/motion.py from the CMU motion
// capture database) picked frame by frame to fit what the game wants each player to do ("motion matching"), planted on the
// floor, with the ball in the hand that really dribbled it.
// "The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217."
'use strict';
const MOT={ready:false,failed:false,SW:[0,1,2,3,4,5,10,11,12,13,6,7,8,9,18,19,20,21,14,15,16,17],ND:31,byTag:{}};

// ---------- the library ----------
function motInit(F){   // F: the unpacked motion.json; the characters must be here already
  const M=F.meta, N=F.raw('con').length, un=(k,C,s)=>{ const d=F.raw(k), o=new Float32Array(N*C); for(let c=0;c<C;c++){ let a=0; for(let i=0;i<N;i++){ a=(a+d[c*N+i])<<16>>16; o[i*C+c]=a*s; } } return o; };
  MOT.N=N; MOT.q=un('q',88,1/5000); MOT.hip=un('hip',3,1/8000); MOT.rv=un('rv',3,1/2000); MOT.ball=un('ball',3,1/8000); MOT.con=F.raw('con'); MOT.bs=F.raw('bs');
  MOT.takes=M.takes.map(([name,at,n,tag,o],i)=>({name,at,n,tag,o:o||{},i})); for(const T of MOT.takes) (MOT.byTag[T.tag]||(MOT.byTag[T.tag]=[])).push(T);
  for(const T of MOT.takes) for(let i=1;i<T.n;i++) for(let b=0,o=(T.at+i)*88;b<22;b++,o+=4) if(MOT.q[o]*MOT.q[o-88]+MOT.q[o+1]*MOT.q[o-87]+MOT.q[o+2]*MOT.q[o-86]+MOT.q[o+3]*MOT.q[o-85]<0) for(let k=0;k<4;k++) MOT.q[o+k]=-MOT.q[o+k];   // neighbours on the same side of the sphere
  for(const T of MOT.byTag.set||[]){ T.o.take=36; T.o.land=43; } for(const k of ['shot','pull','set']) for(const T of MOT.byTag[k]||[]){ let y=9; for(let i=Math.max(0,T.o.take-12);i<=T.o.take-3;i++) if(MOT.hip[(T.at+i)*3+1]<y){ y=MOT.hip[(T.at+i)*3+1]; T.o.low=i; } }   // low: when the captured shooter is deepest in his knees
  for(const T of MOT.byTag.layup||[]) if(T.name==='@running_layup'){ const H=MOT.hip, y=i=>(T.at+i)*3+1, a=T.o.rel-3, b=T.o.land, h0=H[y(a)], h1=H[y(b)]; for(let i=a+1;i<b;i++) H[y(i)]=lerp(h0,h1,(i-a)/(b-a)); }   // where the captured man let go of the ball his hips rose by another 17 cm, as if he jumped again in the air: his flight had been put together wrongly
  motSquare(); motFeatures(); gaitInit(); MOT.ready=true;
}
// The captured shooters put the ball up about 35 degrees to the left of where they faced when they began, and go on turning in the air until they stand sideways.
// Here the ring is straight ahead: the whole body is turned back, by so many degrees at such a frame, until the shooting arm goes to the ring and the chest is only a little open to the side.
const MOT_SQ={shot:[[20,0],[27,-8],[39,-33],[45,-38],[56,-47]],pull:[[14,-13],[34,-23],[41,-27],[48,-37]],set:[[14,-10],[27,-27],[40,-37],[62,-46]],free:[[0,-26],[51,-28],[60,-31]],power:[[18,0],[30,-3],[42,-34],[51,-58],[57,-64],[63,-84],[69,-94]]};
const _shd0=new THREE.Vector3();
function motSquare(){
  const q=new THREE.Quaternion(), r=new THREE.Quaternion();
  for(const k in MOT_SQ) for(const T of MOT.byTag[k]||[]){ const K=MOT_SQ[k]; let A=Array.from({length:T.n},(_,i)=>{ let j=0; while(j<K.length-2&&i>K[j+1][0]) j++; const a=K[j], b=K[j+1]; return a[1]+(b[1]-a[1])*clamp((i-a[0])/(b[0]-a[0]),0,1); });
    if(k==='shot'||k==='pull'||k==='set'){ const o=T.o, rl=o.rel, yw=i=>{ const j=(T.at+i)*88; q.set(MOT.q[j],MOT.q[j+1],MOT.q[j+2],MOT.q[j+3]); _shd0.set(0,0,1).applyQuaternion(q); return Math.atan2(_shd0.x,_shd0.z)+A[i]*Math.PI/180; }, y0=yw(rl), D=A.map((_,i)=>-angDiff(y0,yw(i))*180/Math.PI*.88*smooth((i-rl+11)/8)); A=A.map((a,i)=>a+D[i]); }   // he goes up and comes down facing the same way
    for(let n=0;n<3;n++) A=A.map((_,i)=>{ let s=0; for(let d=-2;d<=2;d++) s+=A[clamp(i+d,0,T.n-1)]; return s/5; });
    for(let i=0;i<T.n;i++){ const w=A[i]*Math.PI/180, c=Math.cos(w), sn=Math.sin(w); r.setFromAxisAngle(_up,w); for(let b=0,o=(T.at+i)*88;b<22;b++,o+=4){ q.set(MOT.q[o],MOT.q[o+1],MOT.q[o+2],MOT.q[o+3]).premultiply(r); MOT.q[o]=q.x; MOT.q[o+1]=q.y; MOT.q[o+2]=q.z; MOT.q[o+3]=q.w; }
      for(const [D,o,z] of [[MOT.hip,(T.at+i)*3,2],[MOT.rv,(T.at+i)*3,1]]){ const x=D[o], y=D[o+z]; D[o]=x*c+y*sn; D[o+z]=y*c-x*sn; } } }
}
const _mq=Array.from({length:22},()=>new THREE.Quaternion()), _mh=new THREE.Vector3(), _mq2=Array.from({length:22},()=>new THREE.Quaternion()), _mh2=new THREE.Vector3();
function motSample(T,f,mir,q,hip){   // pose of a take at a fractional frame, on a smooth curve through the stored ones; hip in hip heights above the floor
  const n=T.n-1; f=Math.max(0,Math.min(n-.001,f)); const i1=Math.floor(f), t=f-i1, t2=t*t, t3=t2*t, a=T.at, f0=a+(i1>0?i1-1:0), f1=a+i1, f2=f1+1, f3=a+(i1+2>n?n:i1+2), k0=-.5*t3+t2-.5*t, k1=1.5*t3-2.5*t2+1, k2=-1.5*t3+2*t2+.5*t, k3=.5*(t3-t2), D=MOT.q, H=MOT.hip;
  for(let b=0;b<22;b++){ const s=(mir?MOT.SW[b]:b)*4, o=f0*88+s, p=f1*88+s, r=f2*88+s, u=f3*88+s; let x=D[o]*k0+D[p]*k1+D[r]*k2+D[u]*k3, y=D[o+1]*k0+D[p+1]*k1+D[r+1]*k2+D[u+1]*k3, z=D[o+2]*k0+D[p+2]*k1+D[r+2]*k2+D[u+2]*k3, w=D[o+3]*k0+D[p+3]*k1+D[r+3]*k2+D[u+3]*k3; const l=1/Math.sqrt(x*x+y*y+z*z+w*w); if(mir){ y=-y; z=-z; } q[b].set(x*l,y*l,z*l,w*l); }
  const g=c=>H[f0*3+c]*k0+H[f1*3+c]*k1+H[f2*3+c]*k2+H[f3*3+c]*k3; hip.set(g(0)*(mir?-1:1),g(1),g(2));
}
// what every frame looks like from outside: feet, their speed, the speed of the hips, where the player goes next, the ball
const MOT_W={pos:4,vel:.50,hv:1.3,tp:[3.0,1.7,1.15],td:[1.3,1.7,1.9],ball:3.0,bv:.26,side:1.6};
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
    const n=idx.length, X=new Float32Array(n*D); for(let k=0;k<n;k++) motFeat(idx[k],mir[k],X,k*D,g==='D'); MOT.grp[g]={n,idx:Int32Array.from(idx),mir:Uint8Array.from(mir),X,sw:g==='D'?Float32Array.from(idx,motSwap):null}; }
  MOT.ft=new Int16Array(N); for(const T of MOT.takes) for(let i=0;i<T.n;i++) MOT.ft[T.at+i]=T.i;
}
function motFeat(f,mir,X,o,ball){
  const P=MOT.toe, W=MOT_W, sg=mir?-1:1, T=MOT.takes.find(t=>f>=t.at&&f<t.at+t.n), f0=Math.max(T.at,f-1), f1=Math.min(T.at+T.n-1,f+1), dt=30/(f1-f0||1);
  for(let s=0;s<2;s++){ const q=(mir?1-s:s)*3, a=f*6+q, b0=f0*6+q, b1=f1*6+q; X[o+s*3]=P[a]*sg*W.pos; X[o+s*3+1]=P[a+1]*W.pos; X[o+s*3+2]=P[a+2]*W.pos; X[o+6+s*3]=(P[b1]-P[b0])*dt*sg*W.vel; X[o+7+s*3]=(P[b1+1]-P[b0+1])*dt*W.vel; X[o+8+s*3]=(P[b1+2]-P[b0+2])*dt*W.vel; }
  X[o+12]=MOT.rv[f*3]*sg*W.hv; X[o+13]=MOT.rv[f*3+1]*W.hv;
  for(let k=0;k<3;k++){ const t=f*9+k*3; X[o+14+k*2]=MOT.traj[t]*sg*W.tp[k]; X[o+15+k*2]=MOT.traj[t+1]*W.tp[k]; const y=MOT.traj[t+2]*sg; X[o+20+k*2]=Math.sin(y)*W.td[k]; X[o+21+k*2]=Math.cos(y)*W.td[k]; }
  if(ball){ const b=MOT.ball, by=(b[f1*3+1]-b[f0*3+1])*dt; X[o+26]=b[f*3]*sg*W.ball; X[o+27]=b[f*3+1]*W.ball; X[o+28]=b[f*3+2]*W.ball; X[o+29]=by*W.bv; let e=f; const end=T.at+T.n-1; while(e<end&&MOT.bs[e]===0) e++; const hd=MOT.bs[e]; X[o+30]=(hd===1?1:hd===2?-1:0)*sg*W.side; }
}
function motSwap(f){   // does the captured man take the ball to his other hand soon? 1: with this dribble, .4: with the next one
  const T=MOT.takes.find(t=>f>=t.at&&f<t.at+t.n), end=T.at+T.n; let h=0, k=0, was=0; for(let i=f;i<end&&i<f+48;i++){ const b=MOT.bs[i]; if((b===1||b===2)&&was!==b){ if(h&&b!==h) return k>1?.4:1; h=b; k++; if(k>2) break; } was=b; } return 0;
}
function motSearch(g,Q,nd,except,jit,seed,old,keep){   // closest frame of a group: [candidate, cost]; old: pieces he has only just done
  const G=MOT.grp[g], X=G.X, D=MOT.ND; let best=1e9, bi=-1; const again=k=>{ if(old) for(const s of old) if(G.mir[k]===s.mir&&G.idx[k]>=s.lo&&G.idx[k]<=s.hi) return true; return false; };
  for(let k=0,o=0;k<G.n;k++,o+=D){ let c=keep?keep*G.sw[k]:0; for(let j=14;j<nd;j++){ const e=X[o+j]-Q[j]; c+=e*e; } if(c>=best) continue; for(let j=0;j<14;j++){ const e=X[o+j]-Q[j]; c+=e*e; } if(jit) c+=jit*Math.abs(Math.sin((k>>4)*12.9898+seed*78.233)); if(c<best){ if(except&&G.idx[k]>=except[0]&&G.idx[k]<except[1]||again(k)) continue; best=c; bi=k; } }
  return [bi,best];
}

// ---------- one player's motion ----------
const _r1=new THREE.Quaternion(), _r2=new THREE.Quaternion(), _r3=new THREE.Quaternion(), _w1=new THREE.Vector3(), _w2=new THREE.Vector3(), _w3=new THREE.Vector3(), _w4=new THREE.Vector3(), _w5=new THREE.Vector3(), _w6=new THREE.Vector3(), _w7=new THREE.Vector3(), _w8=new THREE.Vector3(), _w9=new THREE.Vector3();
function motState(){ return {sw:[0,1].map(()=>({ok:false,a:new THREE.Vector3(0,-1,0),e:new THREE.Vector3(0,0,-1),w:new THREE.Vector3(0,0,-1),a1:new THREE.Vector3(0,-1,0),e1:new THREE.Vector3(0,0,-1),w1:new THREE.Vector3(0,0,-1),s:[0,0,0,0],n:[0,0,0,0]})),ca:[0,1].map(()=>({n:0,r:new THREE.Vector3(),v:new THREE.Vector3(),e:new THREE.Vector3(),u:new THREE.Vector3(),q:new THREE.Quaternion(),w:new THREE.Vector3(),f:new THREE.Vector3(),g:new THREE.Vector3(),p:0,pq:0})),rc:[0,1].map(()=>({on:false,ha:new THREE.Vector3(),hv:new THREE.Vector3(),c:new THREE.Vector3(),v:new THREE.Vector3(),d:new THREE.Vector3(),u:new THREE.Vector3(),hp:new THREE.Vector3(),r:{w:0,v:0,T:0,t:1,D:0}})),T:null,f:0,mir:0,g:'',next:0,rate:1,q:Array.from({length:22},()=>new THREE.Quaternion()),qp:Array.from({length:22},()=>new THREE.Quaternion()),hip:new THREE.Vector3(0,1,0),hipp:new THREE.Vector3(0,1,0),dtp:0,off:new Float32Array(66),ov:new Float32Array(66),ho:new Float32Array(3),hv:new Float32Array(3),hl:.12,
  feet:[{},{}],warp:0,lx:0,lz:0,drop:0,act:null,wp:{w:0,v:0,T:0,t:1,D:0},bL:{w:0,v:0,T:0,t:1,D:0},bR:{w:0,v:0,T:0,t:1,D:0},tg:[0,1].map(()=>({src:'',palm:new THREE.Vector3(),pole:new THREE.Vector3(0,-1,0),n:new THREE.Vector3(0,0,1),d:new THREE.Vector3(),p0:new THREE.Vector3(),n0:new THREE.Vector3(),r:{w:0,v:0,T:0,t:1,D:0},ball:null})),upS:0,upX:0,wu:{w:0,v:0,T:0,t:1,D:0},st:0,low:0,sn:9,sG:{y:.97,a:.05,w:.1},Q:new Float32Array(MOT.ND),dx:0,dz:0,ball:{x:0,y:1,z:.3,ex:0,ey:0,ez:0,mode:-1},look:new THREE.Quaternion(),yo:[0,0],con:[0,0]}; }
function motOld(m,keep){   // the pieces of the library he has been through in the last moments (keep: how many frames back): nobody does the same half step twice in a row
  const L=m.old, now=m.clk, O=[]; for(const s of L){ const w=keep-(now-s.t)*30; if(w<=0) continue; s.lo=Math.floor(s.b-w); s.hi=Math.ceil(s.b)+(s.t===now?3:0); O.push(s); } m.old=O; return O;
}
function motNote(m,dt){ m.clk=(m.clk||0)+dt; const L=m.old||(m.old=[]), f=m.T.at+m.f, s=L[L.length-1]; if(s&&s.T===m.T&&s.mir===m.mir&&f>=s.b-1&&f<s.b+4){ s.b=Math.max(s.b,f); s.t=m.clk; } else L.push({T:m.T,mir:m.mir,b:f,t:m.clk,lo:0,hi:0}); }
function motFlip(p,L){   // the court is turned round when the ball changes hands: what he remembers about places on the floor turns with it
  const m=p.mo; if(!m) return; for(const F of m.feet){ if(F.ox===undefined) continue; for(const k of ['ox','lx','px']) if(F[k]!==undefined) F[k]=-F[k]; for(const k of ['oz','lz','pz']) if(F[k]!==undefined) F[k]=L-F[k]; for(const k of ['ex','ez','ux','uz','vx','vz']) if(F[k]!==undefined) F[k]=-F[k]; if(F.yaw!==undefined) F.yaw+=Math.PI; if(F.fy!==undefined) F.fy+=Math.PI; } gaitFlip(p,L); const S=new Set(p.rc||[]); for(const o of m.rr||[]) S.add(o.q); for(const q of S) if(q&&!q.loc&&!q.head){ q.x=-q.x; q.z=L-q.z; q.nx=-(q.nx||0); q.nz=-(q.nz||0); } m.dx=-m.dx; m.dz=-m.dz; if(m.wx!==undefined){ m.wx=-m.wx; m.wz=L-m.wz; } if(m.silk) for(const K of m.silk) if(K.y!==undefined) K.y+=Math.PI;
}
function rotLog(q,o){ let w=q.w,x=q.x,y=q.y,z=q.z; if(w<0){ w=-w;x=-x;y=-y;z=-z; } const s=Math.sqrt(x*x+y*y+z*z); if(s<1e-7){ o.set(0,0,0); return o; } const a=2*Math.atan2(s,w)/s; return o.set(x*a,y*a,z*a); }
function rotExp(x,y,z,q){ const a=Math.sqrt(x*x+y*y+z*z); if(a<1e-7) return q.set(0,0,0,1); const s=Math.sin(a/2)/a; return q.set(x*s,y*s,z*s,Math.cos(a/2)); }
// change to another place in the library without a jump: what is left of the old movement fades out over the new one
function motJump(m,T,f,mir,hl,dt){   // (compared one step back in time: what is on the screen now belongs there)
  const first=!m.T; m.T=T; m.f=f; m.mir=mir; m.hl=hl||.12; if(first||!m.dtp){ m.off.fill(0); m.ov.fill(0); m.ho.fill(0); m.hv.fill(0); return; }
  if(m.rr&&m.ad) for(let i=0;i<2;i++){ const o=m.rr[i], K=m.ad[i]; if(o.T===0&&o.w>.02&&K.n>1){ for(let j=0;j<4;j++){ m.q[6+i*4+j].copy(m.q[3]).multiply(K.a[j]); m.qp[6+i*4+j].copy(m.qp[3]).multiply(K.b[j]); } o.w=o.v=0; o.t=1; o.D=0; } }   // a hand on its way back from somewhere (the ring): the new piece takes the arm over as it is drawn, not as the old piece would have had it
  const fb=f-(dt||0)*30; motSample(T,fb,mir,_mq,_mh); motSample(T,fb+.5,mir,_mq2,_mh2); const dn=.5/30, dp=Math.max(m.dtp,1/240); gaitPose(m,_mq,_mh,-(dt||0)); gaitPose(m,_mq2,_mh2,dn-(dt||0));
  for(let i=0;i<22;i++){ const d=rotLog(_r1.copy(m.q[i]).multiply(_r2.copy(_mq[i]).invert()),_w1), vo=rotLog(_r1.copy(m.q[i]).multiply(_r2.copy(m.qp[i]).invert()),_w2).multiplyScalar(1/dp), vn=rotLog(_r1.copy(_mq2[i]).multiply(_r2.copy(_mq[i]).invert()),_w3).multiplyScalar(1/dn); vo.sub(vn); const l=vo.length(); if(l>14) vo.multiplyScalar(14/l);
    m.off[i*3]=d.x; m.off[i*3+1]=d.y; m.off[i*3+2]=d.z; m.ov[i*3]=vo.x; m.ov[i*3+1]=vo.y; m.ov[i*3+2]=vo.z; }
  m.ha=m.hl; for(const j of [7,11]){ const a=Math.max(Math.hypot(m.off[j*3],m.off[j*3+1],m.off[j*3+2]),Math.hypot(m.off[j*3+3],m.off[j*3+4],m.off[j*3+5])), x=j===7?1:-1, y=q=>x*2*(q.x*q.y+q.z*q.w), dn=y(m.q[j])-y(_mq[j]); m.ha=Math.max(m.ha,dn>0?Math.min(.12+.15*Math.min(1,dn),a*.1):Math.min(.14,a*.05)); }   // arms that have a long way to go take their time, above all on the way down: from over the head they do not drop in five pictures
  for(let k=0;k<3;k++){ const c='xyz'[k]; m.ho[k]=m.hip[c]-_mh[c]; m.hv[k]=clamp((m.hip[c]-m.hipp[c])/dp-(_mh2[c]-_mh[c])/dn,-2.5,2.5); }
}
function motKeep(m,i,A,Q,cl,dt){   // how the arm was drawn in the last two pictures, seen from the chest: for motJump
  const o=m.rr&&m.rr[i]; if(!o) return; const H=o.h||(o.h={x:0,y:0,z:0}), K=(m.ad||(m.ad=[0,1].map(()=>({n:0,a:[0,1,2,3].map(()=>new THREE.Quaternion()),b:[0,1,2,3].map(()=>new THREE.Quaternion())}))))[i]; H.x=A.W.x; H.y=A.W.y; H.z=A.W.z;
  if(!(o.w>0)){ K.n=0; return; } if(!(dt>0)) return; const t=K.a; K.a=K.b; K.b=t; _qa1.copy(Q[3]).invert(); for(let j=0;j<4;j++) K.a[j].copy(_qa1).multiply(Q[cl+j]); K.n++;
}
function motPose(m,dt){   // the pose at the present frame with the fading rest of the last one
  motSample(m.T,m.f,m.mir,_mq,_mh); gaitPose(m,_mq,_mh,0); const y=2*.6931/m.hl, e=Math.exp(-y*dt), ya=2*.6931/(m.ha||m.hl), ea=Math.exp(-ya*dt), o=m.off, v=m.ov;
  for(let i=0;i<66;i++){ const A=i>17&&i<42, Y=A?ya:y, E=A?ea:e, j1=v[i]+o[i]*Y; o[i]=E*(o[i]+j1*dt); v[i]=E*(v[i]-j1*Y*dt); } for(let i=0;i<3;i++){ const j1=m.hv[i]+m.ho[i]*y; m.ho[i]=e*(m.ho[i]+j1*dt); m.hv[i]=e*(m.hv[i]-j1*y*dt); }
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
  for(let k=0;k<3;k++){ for(let i=0;i<4;i++){ const ex=cap.x-vx, ez=cap.z-vz, l=Math.hypot(ex,ez), mx=(acc||moveAcc(p,ex,ez))*.05; if(l>mx){ vx+=ex/l*mx; vz+=ez/l*mx; } else { vx=cap.x; vz=cap.z; } x+=vx*.05; z+=vz*.05; }
    Q[14+k*2]=(x*c-z*s)/HLm*W.tp[k]; Q[15+k*2]=(x*s+z*c)/HLm*W.tp[k]; const a=dy*[.75,.97,1][k]; Q[20+k*2]=Math.sin(a)*W.td[k]; Q[21+k*2]=Math.cos(a)*W.td[k]; }
}
function motWant(p){   // the velocity he is trying to reach
  const w=p._want||(p._want={x:0,z:0,acc:9}); if(p.state==='move'&&p.mv){ w.x=p.mv.vx||0; w.z=p.mv.vz||0; w.acc=20; return w; } if(p.state!=='idle'){ w.x=p.vx; w.z=p.vz; w.acc=9; return w; }
  const d=p.desire||w; w.acc=0; if(p.biteT>0){ w.x=p.biteV.x; w.z=p.biteV.z; return w; }
  const mx=(p.wantSp??(p.ref?3.2:4)); w.x=(d.x||0)*(d.mag||0)*mx; w.z=(d.z||0)*(d.mag||0)*mx; return w;
}
// single actions run on the game's own clock: which take, and where in it he is now
const SHP={push:1.12,load:1.5};   // a jump shot: how much quicker than captured he pushes off, and how quickly he may sink into it
function motAir(p){ const r=Math.sqrt(Math.max(0,p.vy*p.vy+19.62*Math.max(0,p.y))); return [(r-p.vy)/9.81,(r+p.vy)/9.81]; }   // time since he left the floor, time until he is back
const motHipAt=(T,i)=>MOT.hip[(T.at+i)*3+1];
function motPushOff(T,a,b,u,v){   // the frame of a jump in which the hips are where they should be: from rest at frame a to frame b, u: share of the time, v: how fast they are at the end
  const y0=motHipAt(T,a), y1=motHipAt(T,b), u2=u*u, u3=u2*u, y=y0+(y1-y0)*clamp((3*u2-2*u3)+(u3-u2)*v,0,1); let i=a; while(i<b-1&&motHipAt(T,i+1)<y) i++; const c=motHipAt(T,i), d=motHipAt(T,i+1)-c; return i+(d>1e-4?clamp((y-c)/d,0,1):0);
}
function motSink(p,m,T){   // the moment of a take in which the captured man is as low as he is now, and how far his hips have to come up from there
  const t=T.o.take; let bd=9, k=t-5; for(let i=t-9;i<=t-3;i++){ const d=Math.abs(motHipAt(T,i)-m.hip.y-(m.lu||0))+.012*(i-t+9); if(d<bd){ bd=d; k=i; } } return [k,Math.max(.04,(motHipAt(T,t)-motHipAt(T,k))*p.rig.B.rest[14].y*p.h)];
}
function motAction(p,m){
  const st=p.state, B=MOT.byTag, F=30;
  if(p.fall>0){ if(!(m.fallD>=p.fall)){ m.fallD=p.fall; m.fallT=0; } const t=m.fallD-p.fall, f=claFallAt(p,m,t), a=m.fallT+.05, u=(t-a)/Math.max(.3,m.fallD-a); return f>=0?{T:B.fall[0],f,mir:p.idx&1,k:'fall'}:{T:B.rise[0],f:12+92*Math.pow(u,1.25),mir:p.idx&1,k:'rise'}; } m.fallD=0;   // his feet go from under him; he sits up and gets back into his stance
  if(st==='shoot'&&p.pump&&p.shotTake){ const o=p.shotTake.o; return {T:p.shotTake,f:lerp(o.start+3,o.take-4,hdFakeUp(p.pump.t)),mir:hdLeft(p)?1:0,k:'shoot'}; }   // only a fake: up on straight legs, and down again
  if(st==='shoot'){ const T=p.ftShot||m.ft&&m.act&&p.t>.02?B.free[0]:p.fade?B.shot[0]:(p.shotTake||(p.shotTake=B[hdSig(p).tk||'shot'][0])), o=T.o, mir=hdLeft(p)?1:0; m.ft=!!p.ftShot||(m.ft&&p.t>.02);
    const g=p.gather||.35, rel=p.released&&p.relAtT!==undefined?p.relAtT:Math.max(g+.06,(isUser(p)&&p.userShot?p.idealT:p.aiRelease)||g+.2), lead=rel-g, take=o.take!==undefined?o.take:o.rel-lead*F; let f;
    if(!p.jumped){ const S=m.sho||(m.sho={f0:0,g:0,t:9}), left=g-p.t;   // he goes straight from as low as he is into the push: down no further than he has to and never up first. The push itself is as quick as the captured one
      if(o.low!==undefined&&!p.ftShot){ const P=(take-o.low)/F/SHP.push; if(m.act!=='shoot'||p.t<S.t){ S.g=Math.max(left,P+.02); let i=Math.floor(o.low); const y=m.hip.y+(m.lu||0)-((m.ld||0)+(m.lnd&&m.lnd.on&&m.lnd.t>0&&m.ms?Math.max(0,m.ms.y-m.lnd.y):0))/(p.rig.B.rest[14].y*p.h); while(i>(o.start||0)&&motHipAt(T,i)<y) i--; S.f0=Math.max(i,o.low-(S.g-P)*F*SHP.load,o.start||0); } S.t=p.t; f=left<P?take-(take-o.low)*clamp(left/P,0,1):o.low-(o.low-S.f0)*clamp((left-P)/(S.g-P),0,1); }
      else { const r=clamp((take-o.start)/(g*F),1,1.5); f=take-(g-p.t)*F*r; } }
    else if(!p.released) f=take+clamp((p.t-g)/Math.max(.05,lead),0,1.25)*(o.rel-take); else { f=o.rel+(p.t-rel)*F; if(o.land&&p.y>0){ const tl=(p.vy+Math.sqrt(p.vy*p.vy+19.62*p.y))/9.81; f=o.land-tl*F*Math.min(1.35,(o.land-o.rel)/Math.max(.1,(tl+p.t-rel)*F)); f=Math.max(o.rel,f); } }
    return {T,f:Math.max(0,f),mir,k:'shoot'}; }
  if(st==='layup'){ const T=p.lay&&p.lay.k==='power'?B.power[0]:B.layup[0], o=T.o, jt=p.lay?p.lay.jt:.1, rl=p.lay?p.lay.rel:.26, mir=p.lay&&p.lay.hand>0?1:0; let f;
    if(!p.jumped){ const r=clamp((o.take-o.start)/(jt*F),1,1.5); f=o.take-(jt-p.t)*F*r; } else if(!p.released) f=o.take+clamp((p.t-jt)/rl,0,1.3)*(o.rel-o.take); else { const tl=p.y>0?(p.vy+Math.sqrt(p.vy*p.vy+19.62*p.y))/9.81:0; f=Math.max(o.rel+(p.t-p.relAtT)*F*.6,o.land-tl*F); }
    return {T,f:Math.max(0,f),mir,k:'layup'}; }
  if(st==='dunk'||p.hang>0){ const T=p.dk==='pump'||p.dk==='rev'||p.dk==='two'&&(p.num||0)%2?B.power[0]:B.layup[0], o=T.o, jt=p.dkT||.08; let f; const dn=p.jumped&&p.released&&!(p.hang>0); if(!dn){ f=!p.jumped?o.take-(jt-p.t)*F*clamp((o.take-o.start)/(jt*F),1,1.5):p.hang>0?o.take+7+4*smooth((p.t-(p.relAtT||p.t))/.3):o.take+(p.t-jt)/(p.dkF||.3)*7; m.dkA=f; m.dkB=p.t; } else { const x=o.land-Math.max(p.y>0?(p.vy+Math.sqrt(p.vy*p.vy+19.62*p.y))/9.81:0,m.fl?m.fl.T-m.fl.t:0)*F-o.take-11; f=o.take+11+(x>3?x:x<-3?0:(x+3)*(x+3)/12); if(m.dkA!==undefined&&p.t>=m.dkB) f=lerp(Math.min(m.dkA,f),f,smooth((p.t-m.dkB)/.24)); } return {T,f,mir:!p.dkTwo&&p.dkHand===0?1:0,k:'dunk'}; }
  if(st==='oop'&&p.oop){ const T=B.leap[0], o=T.o, tt=p.oop.t0+p.oop.T-(p.oop.lead||.36)-game.time;   // an alley-oop: he sees the ball coming, his legs have pushed when it is time to leave the floor
    if(p.y>0){ const [tj,tl]=motAir(p); return {T,f:o.take+(o.land-o.take)*clamp(tj/Math.max(.05,tj+tl),0,1),mir:p.idx&1,k:'jump'}; }
    if(m.act!=='jump'){ const [i,D]=motSink(p,m,T); m.jD=D; m.jf=i; m.jp=clamp(1.1*D/2.8,.12,.26); m.jv=clamp(3.2*m.jp/D,0,2.4); } if(tt<m.jp&&!p.oop.jumped) return {T,f:motPushOff(T,m.jf,o.take,clamp(1-tt/m.jp,0,1),m.jv),mir:p.idx&1,k:'jump'}; }
  if(st==='jump'&&p.jw0>0){ const T=B.leap[0], o=T.o, [tj,tl]=motAir(p), on=!(p.y>0)&&!(p.vy>0);   // knees and arms first; the rules let him leave the floor when they are done
    if(m.act!=='jump'||on&&p.jw>(m.jq||0)+.02){ const [i,D]=motSink(p,m,T); m.jD=D; m.jf=i; m.jp=p.jw0; m.jv=clamp(p.jvy*m.jp/D,0,2.6); } m.jq=on?p.jw:0; m.jt=on?p.jw0-p.jw:p.jw0+tj;
    return {T,f:on?motPushOff(T,m.jf,o.take,clamp(m.jt/m.jp,0,1),m.jv):o.take+(o.land-o.take)*clamp(tj/Math.max(.05,tj+tl),0,1),mir:p.idx&1,k:'jump'}; }
  if(st==='jump'){ const T=B.leap[0], o=T.o, [tj,tl]=motAir(p);   // the legs push first, from as low as he is now, while the rules already have him going up
    if(m.act!=='jump'||tj<(m.jt||0)-.02){ const [i,D]=motSink(p,m,T), v=clamp((tj+tl)*5.9,1.8,3.5); m.jD=D; m.jf=i; m.jp=clamp(1.25*D/v,.09,Math.min(.17,.30*(tj+tl))); m.jv=clamp(v*m.jp/D,0,2.4); } m.jt=tj;
    return {T,f:tj<m.jp?motPushOff(T,m.jf,o.take,tj/m.jp,m.jv):o.take+(o.land-o.take)*clamp((tj-m.jp)/Math.max(.05,tj+tl-m.jp),0,1),mir:p.idx&1,k:'jump'}; }
  if(st==='idle'&&game.jb&&game.jb.tossed&&!game.jb.tipped&&game.jb.jumpers.includes(p)) return {T:B.leap[0],f:9*smooth((game.time-(game.jb.t0||0))/.55),mir:p.idx&1,k:'load'};   // the ball is on its way up: he sinks and gets ready to jump
  const G=p.gs; if(G&&G.T&&G.full&&st==='idle'){ if(game.time>=G.t0&&motGestOn(G)) return {T:G.T,f:motGestAt(G),mir:G.mir,k:G.k}; }
  return null;
}
// ---------- gestures ----------
// What he does with his arms and his chest after a basket, a foul or a whistle: a captured piece laid over whatever his legs are doing (or, while he
// stands, the whole body of it). p.gs is set by react.js: {T the take, f0 f1 its frames, t0 when it began, rate, mir, k a name of its own, full, kb how much of
// the chest, al ar how much of each arm, hand the shape of the hands}. p.rc[i] is a place in the world one of his hands goes to: {x y z, nx ny nz the way the palm looks, w}.
function motGestAt(G){ const t=game.time-G.t0; return G.osc?(G.f0+G.f1)/2-(G.f1-G.f0)/2*Math.cos(t*6.2832/G.osc):G.f0+Math.max(0,t)*30*G.rate; }   // osc: goes to and fro between two frames, for as long as he stands like that
function motGestOn(G){ return G.osc?game.time<G.t1:motGestAt(G)<G.f1; }
function motGesture(p,m,Q,dt){   // two layers: when one gesture follows another, the new one comes in over the old one
  const G=p.gs, L=m.gs||(m.gs=[0,1].map(()=>({w:0,v:0,T:0,t:1,D:0,G:null}))), use=!!(G&&G.T)&&p.state!=='steal'&&!(p.fall>0)&&!(p.hang>0)&&game.time>=G.t0; let o=L[m.gi||0];
  if(use&&o.G!==G){ if(o.w>.03){ m.gi=1-(m.gi||0); o=L[m.gi]; } o.G=G; o.w=o.v=o.T=0; o.t=o.D=1; }
  const old=L[1-(m.gi||0)], put=K=>{ const w=K.w, g=K.G, kb=(g.kb??.5)*w; motSample(g.T,Math.min(g.T.n-2,motGestAt(g)),g.mir,_ov,_ovh);
    if(kb>.002){ Q[1].slerp(_ov[1],kb*.3); Q[2].slerp(_ov[2],kb*.65); Q[3].slerp(_ov[3],kb); Q[5].slerp(_ov[5],kb); }
    _qa1.copy(Q[3]).multiply(_qa2.copy(_ov[3]).invert()); K.far=0; for(let i=0;i<2;i++){ const a=w*((i?g.ar:g.al)??1); if(a>.4) K.far=Math.max(K.far,Q[7+i*4].angleTo(_qa2.copy(_qa1).multiply(_ov[7+i*4]))); if(a>.002) for(let j=6+i*4;j<10+i*4;j++) Q[j].slerp(_qa2.copy(_qa1).multiply(_ov[j]),a); } };
  if(use&&G.full&&m.act===G.k){ let a=0; for(let j=18;j<42;j+=3) a=Math.max(a,Math.hypot(m.off[j],m.off[j+1],m.off[j+2])); o.w=a>.08?.08/a:1; o.T=a>.08?0:1; o.v=0; o.t=o.D=1; old.G=null; old.w=0; return; }   // the whole body is in it: when he walks off, the arms carry on from here. Arms that were still on their way into it go on from where they are, not from where they would have been
  if(o.G) motRamp(o,use&&!G.full&&motGestOn(G)?1:0,.20,o.G.out||clamp((o.far||0)*.33,.32,.80),dt*(m.act&&!(p.gs&&m.act===p.gs.k)?2:1)); const part=!!(o.G&&((o.G.al??1)<1||(o.G.ar??1)<1)); if(old.G&&(o.w>(part?.45:.985)||!(o.T>0))){ motRamp(old,0,.2,.3,dt); if(o.w>.985&&!part||!(old.w>.002)){ old.G=null; old.w=0; } }   // a gesture of one arm does not hide the old one of the other: that has to fade by itself. Arms that are over the head take longer to come down than hands from the belt
  if(old.G&&old.w>.002) put(old); if(o.G&&o.w>.002) put(o); else if(o.G&&!use) o.G=null;
}
const _rcD=[0,1].map(()=>({palm:{x:0,y:0,z:0},pole:{x:0,y:0,z:0},n:{x:0,y:0,z:0}})); _rcD.w=[0,0]; const _rcS=new THREE.Vector3(), _rcV=new THREE.Vector3(), _rcQ=new THREE.Quaternion(), _rcI=new THREE.Quaternion(), _rca=new THREE.Vector3(), _rcb=new THREE.Vector3();
function motReach(p,m,h,c,s,px,py,pz,dt){   // a hand that goes to a place in the world: another hand, a direction to point in, straight up
  const R=p.rc, M=m.rr||(m.rr=[0,1].map(()=>({w:0,v:0,T:0,t:1,D:0,q:null}))), rest=p.rig.B.rest; let any=false;
  for(let i=0;i<2;i++){ const o=M[i], q=R&&R[i], sd=i?-1:1, D=_rcD[i]; const w=motRamp(o,q?(q.w??1):0,q&&q.up||.24,o.q&&o.q.dn||.34,dt); if(q) o.q=q; _rcD.w[i]=w>.003&&o.q?w:0; if(!(_rcD.w[i]>0)) continue; any=true;
    const Z=o.q, dx=Z.x-px, dz=Z.z-pz, K=o.p||(o.p={x:0,y:0,z:0}); D.firm=+Z.firm||0; if(Z.loc){ let x=Z.x, y=Z.y, z=Z.z; if(Z.path){ const L=RXP[Z.path], t=clamp(game.time-Z.t0,0,L[L.length-1][0]-1e-4); let j=0; while(j<L.length-2&&t>=L[j+1][0]) j++; const a=L[j], e=L[j+1], u=smooth((t-a[0])/(e[0]-a[0])); x=lerp(a[1],e[1],u); y=lerp(a[2],e[2],u); z=lerp(a[3],e[3],u); if(a.length>4){ Z.nx=lerp(a[4],e[4],u); Z.ny=lerp(a[5],e[5],u); Z.nz=lerp(a[6],e[6],u); } if(a.length>7) for(let k=0;k<3;k++) Z.pole[k]=lerp(a[7+k],e[7+k],u); } K.x=sd*x*h; K.y=y*h; K.z=z*h; D.n.x=sd*(Z.nx||0); D.n.y=Z.ny||0; D.n.z=Z.nz||0; }
    else if(q||!o.last){ K.x=dx*c-dz*s; K.y=Z.y-py; K.z=dx*s+dz*c; } D.palm.x=K.x; D.palm.y=K.y; D.palm.z=K.z;   // a hand on its way back leaves from where it was, seen from him
    if(Z.head&&m.P5){ const v=_c1.set(sd*Z.x,Z.y,Z.z).multiplyScalar(h).applyQuaternion(m.Q5).add(m.P5); D.palm.x=K.x=v.x; D.palm.y=K.y=v.y; D.palm.z=K.z=v.z; v.set(sd*Z.nx,Z.ny,Z.nz).applyQuaternion(m.Q5); D.n.x=v.x; D.n.y=v.y; D.n.z=v.z; }   // on his own head, wherever that is
    const go=Z.ch&&m.P3; if(go){ _rcS.addVectors(rest[7],rest[11]).multiplyScalar(.5*h); _rcV.copy(_rcS).addScaledVector(rest[3],-h).applyQuaternion(m.Q3).add(m.P3); _rcQ.copy(m.Q3).slerp(_rcI,.5); const v=_c1.set(K.x,K.y,K.z).sub(_rcS).applyQuaternion(_rcQ).add(_rcV); K.x=v.x; K.y=v.y; K.z=v.z; v.set(D.n.x,D.n.y,D.n.z).applyQuaternion(_rcQ); D.n.x=v.x; D.n.y=v.y; D.n.z=v.z; D.palm.x=K.x; D.palm.y=K.y; D.palm.z=K.z; }   // in front of the chest: it goes along when he bends or turns
    if(m.P3){ const S=_rcS.copy(rest[i?11:7]).sub(rest[3]).multiplyScalar(h).applyQuaternion(m.Q3).add(m.P3), far=(x,y,z)=>{ _rca.set(x,y,z).sub(S); _rcb.set(K.x,K.y,K.z).sub(S); const la=_rca.length()||1e-4, lb=_rcb.length()||1e-4; return Math.acos(clamp(_rca.dot(_rcb)/(la*lb),-1,1))*(la+lb)/2+Math.abs(la-lb); };   // the way round the shoulder: from hanging to overhead takes longer than to the belt
      if(o.T0!==o.T){ o.T0=o.T; const H=o.h; if(o.T>0&&H) o.D=Math.max(o.D,Math.min(.60,far(H.x,H.y,H.z)*.32)); else if(!(o.T>0)&&o.w>.5) o.D=Math.max(o.D,Math.min(.78,far(S.x+sd*.05*h,S.y-.36*h,S.z+.03*h)*.38*(o.q&&o.q.sp||1))); }
      if(q&&o.cur!==q){ const f=o.f||(o.f={a:new THREE.Vector3(),t:1,D:.26}), P=o.out; f.t=P&&w>.03?0:1; if(!f.t){ f.D=clamp(far(P.x,P.y,P.z)*.27,.24,.54); f.a.set(P.x,P.y,P.z).sub(S); } o.cur=q; }   // another place to go to while he is still on the way: no jump over there
      if(o.f&&o.f.t<1){ o.f.t=Math.min(1,o.f.t+dt/o.f.D); const u=smooth(o.f.t), la=o.f.a.length()||1e-4, b=_rcb.set(K.x,K.y,K.z).sub(S), lb=b.length()||1e-4, v=motArc(_rca.copy(o.f.a).multiplyScalar(1/la),b.multiplyScalar(1/lb),u,_rcV.set(sd*.45,.05,1).normalize().applyQuaternion(m.Q3),_c1).multiplyScalar(lerp(la,lb,u)).add(S); D.palm.x=v.x; D.palm.y=v.y; D.palm.z=v.z; } } { const P=o.out||(o.out={x:0,y:0,z:0}); P.x=D.palm.x; P.y=D.palm.y; P.z=D.palm.z; }
    const nx=Z.nx||0, nz=Z.nz||0; if(!Z.loc&&!Z.head){ D.n.x=nx*c-nz*s; D.n.y=Z.ny||0; D.n.z=nx*s+nz*c; } if(!nx&&!nz&&!Z.ny){ D.n.x=-sd*.4; D.n.y=-.5; D.n.z=.6; } const e=Z.pole; D.pole.x=sd*(e?e[0]:.75); D.pole.y=e?e[1]:-.6; D.pole.z=e?e[2]:-.2; if(go){ const v=_c1.set(D.pole.x,D.pole.y,D.pole.z).applyQuaternion(_rcQ); D.pole.x=v.x; D.pole.y=v.y; D.pole.z=v.z; } o.last=!q; }
  return any?_rcD:null;
}
// dribble moves are captured ones: take, first and last frame, hand before and after (1 left, -1 right), the way he turns
const MOT_MOVE={ cross:[['06_13',704,721,1,-1],['06_13',627,646,1,-1]], fast:[['102_14',12,31,-1,1]], btl:[['06_13',97,118,-1,1],['06_12',30,50,-1,1]], btb:[['06_13',776,796,-1,1]], spin:[['102_12',0,30,-1,1,-1],['102_11',0,28,-1,1,-1]],
  hesi:[['102_30',3,21,-1,-1]], inout:[['102_19',10,28,1,1]], jab:[['102_18',8,21,-1,-1]], stepback:[['06_13',1086,1106,1,-1]] };
function motMove(p){   // the captured piece for the move that starts now, mirrored to the hand that has the ball
  if(!HUM.ready||!MOT.takes) return null; const mv=p.mv, side=(p.ballSide||-1)>0?1:-1; let k=mv.type; if((k==='cross'||k==='btl'||k==='btb')&&mv.s1===side) k='inout'; if(k==='cross'&&Math.hypot(p.vx,p.vz)>3.4) k='fast';
  const L=MOT_MOVE[k]; if(!L) return null; const E=L[(p.num||0)%L.length], T=MOT.takes.find(t=>t.name===E[0]&&t.tag==='D'); if(!T||E[2]>=T.n) return null; const mir=E[3]!==side?1:0; let ball=k!=='btb'; for(let f=E[1]+(k==='spin'?8:0);f<=E[2]&&ball;f++) if(MOT.bs[T.at+f]===4) ball=false;   // a spin starts with the ball in the hand it was in
  if(k==='stepback') mv.s1=-side; const C={T,f0:E[1],f1:E[2],mir,ball,hand:side>0?1:2,dir:(E[5]||-1)*(mir?-1:1)};
  if(k==='spin'){ C.g=[0]; let a=0; for(let f=E[1];f<E[2];f++){ a+=Math.abs(MOT.rv[(T.at+f)*3+2])/30; C.g.push(a+.6*smooth((f+1-E[1])/5)); } const e=C.g[C.g.length-1]; C.g=C.g.map(x=>x/e); }
  return C;
}
function motTurn(C,u){ const g=C.g; if(!g) return smooth(u); const x=clamp(u,0,1)*(g.length-1), i=Math.min(g.length-2,Math.floor(x)); return lerp(g[i],g[i+1],x-i); }
function motUpdate(p,m,dt){
  const h=p.h, B=p.rig.B, HLm=B.rest[14].y*h, F=30, A=motAction(p,m);
  if(A&&A.k==='load') m.lu=(m.lu||0)+(.15-(m.lu||0))*(1-Math.exp(-7*dt)); else if(m.lu>0){ m.hip.y+=m.lu; m.hipp.y+=m.lu; m.ho[1]+=m.lu; m.lu=0; }   // waiting for the ball at the tip he is not as deep as the captured man, who jumps from there at once: nobody comes up from that far down in the moment he has
  m.next-=dt; m.fr=(m.fr||0)+1; if(p.put&&!(p.fall>0)&&(m.act==='fall'||m.act==='rise')){ m.T=null; m.act=null; }   // play goes on somewhere else while he is still down: there he stands, he does not come up through the floor
  const mvc=p.state==='move'&&p.mv&&p.mv.cap; if(A||p.fall>0) gaitOff(m); else if(mvc){ gaitStep(p,m,dt,'D'); flowStride(m.ga,dt,p.put); } gaitShot(p,m,A,dt);
  if(A){ if(m.act!==A.k||m.T!==A.T||m.mir!==A.mir){ motJump(m,A.T,A.f,A.mir,A.k==='jump'?.075:p.gs&&A.k===p.gs.k?.17:A.k==='load'||A.k==='rise'?.13:.09,dt); m.act=A.k; } else m.f=Math.min(Math.max(m.f-.5,A.f),m.f+Math.max(.6,dt*F*3)); m.g=''; m.rate=1; m.next=0; motPose(m,dt); return; }
  if(p.state==='move'&&p.mv&&p.mv.cap){ const C=p.mv.cap, f=C.f0+(C.f1-C.f0)*clamp(p.mv.t/p.mv.dur,0,1); if(m.mv!==p.mv){ m.mv=p.mv; motJump(m,C.T,f,C.mir,.08,dt); } else m.f=Math.max(m.f,f); m.g='D'; m.act=null; m.rate=(C.f1-C.f0)/(p.mv.dur*F); m.next=.08; motPose(m,dt); return; }
  const w=motWant(p), v=Math.hypot(p.vx,p.vz), ws=Math.hypot(w.x,w.z);
  // after a shot or a landing the take runs on until he is asked to go somewhere
  if(m.act&&m.act!=='fall'&&p.state==='idle'&&!(p.fall>0)&&(p.y||0)<=.02&&ws<.6&&!(p.gr&&Math.hypot(p.gr.vx,p.gr.vz)>(m.act==='shoot'?1:.55))&&m.f<m.T.n-3&&game.ball.holder!==p&&!(m.act==='shoot'&&m.hs&&m.hs.tr>Math.max(.80,(m.hs.fol||.6)+.25))){ gaitOff(m); m.f+=dt*F; motPose(m,dt); return; }
  m.act=null;
  const has=game.ball&&game.ball.holder===p&&!(p.fall>0), def=!has&&(p.state==='steal'||p.box||p.biteT>0&&m.g==='G'||isDefStance(p)&&!(v>(m.g==='G'?4.4:3.9))&&(isUser(p)||calmLow(p,m.g==='G'))), tip=!has&&!p.ref&&game.jb&&!game.jb.tipped&&v<.3, g=has?'D':def?'G':tip?'R':p.ref||!motLive()?'I':'N', nd=g==='D'?31:26, Q=m.Q, fresh=!(m.ga&&m.ga.on); gaitStep(p,m,dt,g); flowStride(m.ga,dt,p.put);
  if(g!=='D'){   // the stride is laid over a man who stands and waits: ready for the ball, low in front of his man, or at ease
    const I=GAIT.idle, T=g==='G'?MOT.byTag.G.find(t=>t.name==='@stance'):g==='I'&&I?I[0]:MOT.byTag.R[0], a=g==='I'&&I?I[1]:0, b=g==='I'&&I?I[2]:T.n-3; if(fresh||m.g!==g||m.T!==T||m.f>=b){ motJump(m,T,a+(m.T===T&&m.f>=b?0:((p.idx||0)*37+(p.team||0)*61+(p.ref?23:0))%Math.max(1,b-a-20)),(p.idx||0)&1,m.f>=b&&m.T===T?.3:.12,dt); m.g=g; } else m.f+=dt*F*(.9+.04*((p.num||0)%5)); m.next=0; motPose(m,dt); return; }
  if(m.T&&m.g===g){   // keep to the clip, a little faster or slower as he moves
    const j=(m.T.at+Math.min(m.T.n-1,Math.floor(m.f)))*3, cv=Math.hypot(MOT.rv[j],MOT.rv[j+1])*HLm, want=cv>.7&&v>.5?clamp(v/cv,.8,1.28):1; m.rate+=(want-m.rate)*(1-Math.exp(-dt*8)); m.f+=dt*F*m.rate; }
  const turn=Math.hypot(w.x-m.dx,w.z-m.dz)>1.1, end=fresh||!m.T||m.g!==g||m.f>=m.T.n-2.2;
  if(end||m.next<=0||turn&&m.next<.06){
    m.dx=w.x; m.dz=w.z; m.next=.1+.02*((p.idx||0)%3);
    if(!m.T||m.g===''||m.g!==g) motQueryPose(p,m,Q,HLm,g); else motFeat(m.T.at+Math.min(m.T.n-1,Math.round(m.f)),m.mir,Q,0,g==='D');
    if(g==='D'){ Q[30]=((p.state==='move'&&p.mv&&p.mv.s1)||p.ballSideCur||p.ballSide||-1)>0?MOT_W.side:-MOT_W.side; const b=m.ball; if(b.ph>0){ const W=MOT_W; Q[26]=b.x/HLm*W.ball; Q[27]=b.y/HLm*W.ball; Q[28]=b.z/HLm*W.ball; Q[29]=(b.vy||0)/HLm*W.bv; } }
    motAhead(p,Q,HLm); const keep=g==='D'?motSame(p,m,w,ws,Q):0;
    const G=MOT.grp[g], cur=m.T?m.T.at+Math.round(m.f):-1; let cc=1e9; if(!end){ const o=_cf; motFeat(cur,m.mir,o,0,g==='D'); cc=keep?keep*motSwap(cur):0; for(let j=0;j<nd;j++){ const e=o[j]-Q[j]; cc+=e*e; } }
    const [bi,bc]=motSearch(g,Q,nd,end&&m.T?[m.T.at+m.f-3,m.T.at+m.T.n]:null,v<.3&&ws<.3&&g!=='D'?2.2:0,(p.idx||0)+(p.team||0)*7.3+(p.ref?3.1:0),m.T&&m.old?motOld(m,13+57*(1-smooth((Math.max(v,ws)-.3)/1.7))):null,keep);
    if(bi>=0&&(end||bc<cc*.82-.12)){ const f=G.idx[bi], T=MOT.takes[MOT.ft[f]]; if(!(T===m.T&&G.mir[bi]===m.mir&&Math.abs(f-cur)<4)){ motJump(m,T,f-T.at,G.mir[bi],m.g===""?.11:.13,dt); } }
    m.g=g; m.cost=bc; }
  motNote(m,dt); motPose(m,dt);
}
const _cf=new Float32Array(31);
// The ball stays in the hand that has it. Only when he cuts sharply to his other side does it come along, in one dribble in front of him, and then it stays over there. Returns what a piece costs that takes the ball across.
function motSame(p,m,w,ws,Q){
  if(p.state!=='idle') return 0; const y=p.ryaw??p.yaw, l=w.x*Math.cos(y)-w.z*Math.sin(y), sd=(p.ballSideCur||p.ballSide||-1)>0?1:-1, now=game.time;
  { const b=m.ball; if(b.ph===2&&b.c1>=0&&b.hd>=0&&b.c1!==b.hd){ Q[30]=(b.c1?-1:1)*MOT_W.side*1.4; return 9; } }   // on its way over: what comes next leaves it in the hand it is going to
  if(l*sd<-.80*ws&&ws>2.4&&!(now-(m.sideT??-9)<1.3)&&!(now-(m.ball.chT??-9)<1.1)&&!(now-(m.cutT??-9)<1.3)&&!p.passW) m.cutT=now;   // a ball that has only just come over stays there first
  if(now-(m.cutT??-9)<.45&&!(m.sideT>=m.cutT)){ Q[30]=-sd*MOT_W.side*1.4; return 0; } return 9;
}
// How much the game camera sees him from the side: 1 from his left, -1 from his right, 0 from the front or from behind. A dribble begins in the hand on that side when nobody is on him.
const NEARH={on:1,side:.45,gap:2.1,front:.12,reach:.365};
function motSeen(p){ if(!NEARH.on||game.mode!=='game'||!camera3) return 0; const k=camera3.position, x=(game.flip?-k.x:k.x)-p.x, z=(game.flip?28-k.z:k.z)-p.z, y=p.ryaw??p.yaw; return (x*Math.cos(y)-z*Math.sin(y))/(Math.hypot(x,z)||1); }
function motNear(p){ const l=motSeen(p); return Math.abs(l)>NEARH.side?Math.sign(l):0; }
const _fz=[0,0];
function motFront(p,m,has,dt){   // the hand on his far side dribbles further in front of him, where the ball is seen past his legs; not with a man in front of him who could reach for it there
  if(m.fz0===undefined||!has){ m.fz0=m.fz1=_fz[0]=_fz[1]=0; if(m.fv) m.fv.fz0=m.fv.fz1=0; if(!has) return; }
  const l=m.g==='D'&&p.state==='idle'&&!p.passW?motSeen(p):0; let k=smooth((Math.abs(l)-.25)/.40)*NEARH.front; if(k>0){ const y=p.ryaw??p.yaw, c=Math.cos(y), s=Math.sin(y); for(const o of opponents(p)){ const x=o.x-p.x, z=o.z-p.z, d=Math.hypot(x,z); if(d<2.2&&x*s+z*c>.2*d&&!(o.fall>0)) k*=smooth((d-1.3)/.9); } }
  { const V_=m.fv||(m.fv={}); _fz[0]=m.fz0=tcFol(m.fz0,V_.fz0||0,l<0?k:0,5,dt); V_.fz0=_tcFv; _fz[1]=m.fz1=tcFol(m.fz1,V_.fz1||0,-l<0?k:0,5,dt); V_.fz1=_tcFv; }
}
function nearFree(p,n){ for(const o of opponents(p)){ const x=o.x-p.x, z=o.z-p.z, d=Math.hypot(x,z); if(d>NEARH.gap||o.fall>0) continue; const y=p.ryaw??p.yaw, c=Math.cos(y), s=Math.sin(y), a=Math.atan2((x*c-z*s)*n,x*s+z*c); if(a>(d<1.15?.16:.45)&&a<2.5) return false; } return true; }   // nobody waits for it over there: a man right in front of him can reach for either hand
function motLive(){ const b=game.ball; return game.mode==='game'&&!!b&&(b.state==='held'||b.state==='pass'||b.state==='shot'||b.state==='loose'||b.state==='jb')&&!(game.ft||game.over||game.quarterBreak>0); }
function motQueryPose(p,m,Q,HLm,g){   // feet as they are on the screen now (after an action or a change of role)
  const W=MOT_W, F=m.feet, yaw=p.ryaw??p.yaw, c=Math.cos(yaw), s=Math.sin(yaw), px=p.rx??p.x, pz=p.rz??p.z;
  for(let i=0;i<2;i++){ const f=F[i], sd=i?-1:1; if(f.ox===undefined){ Q[i*3]=sd*.12*W.pos; Q[i*3+1]=.06*W.pos; Q[i*3+2]=0; } else { const dx=f.ox-px, dz=f.oz-pz; Q[i*3]=clamp((dx*c-dz*s)/HLm,-.8,.8)*W.pos; Q[i*3+1]=clamp((f.oy||.06)/HLm,0,.6)*W.pos; Q[i*3+2]=clamp((dx*s+dz*c)/HLm,-.8,.8)*W.pos; } const v=f.lock?1:0; Q[6+i*3]=-(p.vx*c-p.vz*s)/HLm*v*W.vel; Q[7+i*3]=0; Q[8+i*3]=-(p.vx*s+p.vz*c)/HLm*v*W.vel; }
  if(g==='D'){ const b=m.ball; Q[26]=b.x/HLm*W.ball; Q[27]=b.y/HLm*W.ball; Q[28]=b.z/HLm*W.ball; Q[29]=0; }
}

// ---------- from the captured movement to this body, on this floor ----------
// Who has neither the ball nor a man to stop stands there like a man and not like a bear: the chest nearly upright, the knees a little bent. The sooner he may be needed, the lower he gets.
// a: lean of the chest [rad], y: height of the hips [of his legs], w: half the way between the feet, each when he has nothing to do and when the ball is up for grabs; k: how much of the difference to the captured man is made up; fw: the hips come forward under a chest that comes up; r: how fast [1/s]
const EASE={on:true,a:[.15,.36],y:[.964,.912],w:[.112,.132],k:.85,fw:.16,r:4.5};
const _es={y:0,a:0,w:0};
function motAlert(p){   // 0: the ball is far away and in good hands, 1: he may have to jump or run for it at any moment
  const b=game.ball, h=b.holder||b.passTo; if(b.state==='shot'||b.state==='loose'||b.passTo===p) return 1; if(!h||h===p) return .5;
  return clamp((p.team===h.team?.10:.32)+.45*(1-smooth((Math.hypot(h.x-p.x,h.z-p.z)-2.5)/5))+(((p.num||0)*7+(p.idx||0)*3)%5-2)*.06,0,1);
}
function motEasy(p,m,dt){ const t=motAlert(p); if(m.alr===undefined) m.alr=t; { const V_=m.fv||(m.fv={}); m.alr=tcFol(m.alr,V_.alr||0,t,EASE.r,dt); V_.alr=_tcFv; } const u=clamp(m.alr,0,1); for(const k in _es) _es[k]=lerp(EASE[k][0],EASE[k][1],u); return _es; }
const FOOT={y1:40,y2:17,yc:38}, STANCE={I:{y:.975,a:.05,w:.095},N:{y:.925,a:.17,w:.120},D:{y:.84,a:.32,w:.158},G:{y:.815,a:.30,w:.190},B:{y:.790,a:.20,w:.205},S:{y:.872,a:.10,w:.185}}, _lean=[[.3,[0]],[.65,[1]],[.9,[2]],[1,[3]],[.75,[4]],[.55,[6,7,8,9,10,11,12,13]]];   // height of the hips, lean of the chest, half the way between the feet
const _f=[0,1].map(()=>({hip:new THREE.Vector3(),kn:new THREE.Vector3(),an:new THREE.Vector3(),to:new THREE.Vector3(),pole:new THREE.Vector3(),hn:new THREE.Vector3(),q:new THREE.Quaternion(),qt:new THREE.Quaternion()})), _arm=[0,1].map(()=>({W:new THREE.Vector3(),pole:new THREE.Vector3(),hn:new THREE.Vector3(),rel:new THREE.Quaternion(),palm:new THREE.Vector3(),nor:new THREE.Vector3()}));
const _ov=Array.from({length:22},()=>new THREE.Quaternion()), _ovh=new THREE.Vector3(), _qL=new THREE.Quaternion(), _qa1=new THREE.Quaternion(), _qa2=new THREE.Quaternion(), _qa3=new THREE.Quaternion(), _qa4=new THREE.Quaternion(), _c1=new THREE.Vector3(), _c2=new THREE.Vector3(), _c3=new THREE.Vector3(), _hipV=new THREE.Vector3(), _bt=new THREE.Vector3();
const PASS_TAKE={chest:'chest',precise:'chest',bounce:'chest',lob:'over',oop:'over'};
const _msV=new THREE.Vector3(), _msQ=new THREE.Quaternion();
function motSide(E,W,P,q,sd,h){   // a free hand that swings back stays on its own side of him and does not go round behind his back: the forearm turns about the elbow
  const v=_msV.copy(W).sub(P).applyQuaternion(_msQ.copy(q).invert()), t=smooth((-v.z-.01*h)/(.08*h)), gx=Math.max(0,lerp(.118,.150,t)*h-v.x*sd)*smooth((.10*h-v.z)/(.10*h)), gz=Math.max(0,-.21*h-v.z); if(!(gx>0||gz>0)) return;
  const l=W.distanceTo(E); v.x+=gx*sd; v.z+=gz*.8; v.applyQuaternion(q).add(P).sub(E); W.copy(E).addScaledVector(v,l/(v.length()||1));
}
function motBehind(S,E,A,q,sd){   // an arm that is raised cannot point backwards: between two pieces of the library it goes round the outside, not behind the neck
  const u=_msV.subVectors(E,S).applyQuaternion(_msQ.copy(q).invert()), l=u.length()||1, y=u.y/l, k=smooth((y+.72)/.5)*(1-smooth((y-.78)/.2)); if(k<.01) return; let a=Math.atan2(u.x*sd,u.z); if(a<-1.4) a+=6.2832; const g=a-1.75; if(g<=0) return;   // a: 0 to the front, a quarter turn to the outside
  const d=(.45*(1-Math.exp(-g/.45))-g)*k*(1-smooth((a-4.1)/.6)); _msQ.setFromAxisAngle(_msV.set(0,1,0).applyQuaternion(q),d*sd); E.sub(S).applyQuaternion(_msQ).add(S); A.W.sub(S).applyQuaternion(_msQ).add(S); A.hn.applyQuaternion(_msQ);
}
function motTrunkClear(q,P0,P3,h,add){   // keep a point of the arm outside the trunk: an elliptical tube from the hips to the shoulders. true = it was inside
  const t=(q.y-P0.y)/Math.max(.05*h,P3.y-P0.y); if(t<-.35||t>.95) return false; const u=clamp(t,0,1), cx=P0.x+(P3.x-P0.x)*u, cz=P0.z+(P3.z-P0.z)*u, a=(.092+.018*u)*h+add, b=(.070+.006*u)*h+add, dx=q.x-cx, dz=q.z-cz, e=Math.sqrt((dx/a)**2+(dz/b)**2);
  if(e>=1) return false; const ed=1-smooth((Math.abs(t-.3)-.42)/.23), g=e<.05?1:1+(1/e-1)*ed; q.x=cx+(e<.05?a*ed*Math.sign(q.x||1):dx*g); q.z=cz+dz*g; return true;
}
// the hand is kept as a rotation away from the forearm, so that mixing a captured arm with one that reaches never breaks a wrist
// Three things move it: the forearm turns (t, + the palm goes down), the wrist bends (e, + towards the back of the hand) and gives a little to the side (u, + towards
// the little finger). A palm gets to look somewhere because the forearm turns, the wrist bends and the elbow moves; a wrist is never broken to the side for it.
const HD={t:[1.38,1.30],e:[1.05,1.10],u:[.44,.26]}, HD_R={t:[1.30,1.20],e:[.92,.80]}, _hd={t:0,e:0,u:0,x:0}, _he={t:0,e:0,u:0,x:0}, _hdq=new THREE.Quaternion(), _hdv=new THREE.Vector3();   // what it can do at most, and how much of that he uses to touch something
function motSoft(a,l){ const b=l*.25; if(a<l-b) return a; const r=l-b+b*(1-Math.exp(-(a-l+b)/b)); return a>2.1?r*(1-.55*smooth((a-2.1)/1)):r; }
const hdLim=(v,l)=>v<0?-motSoft(-v,l[1]):motSoft(v,l[0]);
function hdOf(q,sd,o){   // a hand seen from its forearm -> turn, bend, side
  const x=q.x,y=q.y,z=q.z,w=q.w, px=clamp(2*(z*w-x*y),-1,1), py=2*(x*x+z*z)-1, pz=-2*(y*z+x*w), t=Math.atan2(-pz,-py), c=Math.sqrt(1-px*px), ct=Math.cos(t), st=Math.sin(t), ax=1-2*(y*y+z*z), ay=2*(x*y+z*w), az=2*(x*z-y*w);
  o.t=t; o.e=sd*Math.asin(px); o.u=sd*Math.atan2(ay*st-az*ct,ax*c+(ay*ct+az*st)*px); return o;
}
function hdTo(t,e,u,sd,q){ const a=Math.sin(t/2), A=Math.cos(t/2), b=Math.sin(sd*e/2), B=Math.cos(e/2), c=Math.sin(sd*u/2), C=Math.cos(u/2); return q.set(a*B*C-A*b*c,A*B*c-a*b*C,A*b*C+a*B*c,A*B*C+a*b*c); }
function motWrist(q,sd){ const o=hdOf(q,sd,_hd), t=hdLim(o.t,HD.t), e=hdLim(o.e,HD.e), u=hdLim(o.u,HD.u)*(1-.45*Math.min(1,e*e)); return Math.abs(t-o.t)+Math.abs(e-o.e)+Math.abs(u-o.u)<1e-5?q:hdTo(t,e,u,sd,q); }
function hdLook(n,F,sd,t0,L,o){   // turn and bend that make the palm look along n as well as they can; F: the forearm, t0: the turn it has when the palm looks along the arm and any turn would do. o.x: how hard that is for him
  const v=_hdv.copy(n).applyQuaternion(_hdq.copy(F).invert()), k=Math.max(0,.5-Math.hypot(v.y,v.z)), y=v.y-Math.cos(t0)*k, z=v.z-Math.sin(t0)*k, t=Math.atan2(-z,-y), e=Math.asin(clamp(v.x,-1,1))*sd, dt=Math.max(0,Math.abs(t)-1), de=Math.max(0,Math.abs(e)-.42);
  o.x=2.4*dt*dt+1.8*de*de+.10*t*t+.16*(e-.12)*(e-.12); o.t=hdLim(t,L.t); o.e=hdLim(sd*Math.atan2(v.x,Math.max(.05,-v.y*Math.cos(o.t)-v.z*Math.sin(o.t))),L.e); return o;
}
const _mf1=new THREE.Vector3(), _mf2=new THREE.Vector3(), _mf3=new THREE.Vector3(), _mfq=new THREE.Quaternion();
function motFore(cl,S,E,W,hn0,LL){   // the forearm's own frame: along the bone, turned like the hinge of the elbow
  _mf1.set(E.x-S.x,E.y-S.y,E.z-S.z); _mf2.set(W.x-E.x,W.y-E.y,W.z-E.z); _mf3.crossVectors(_mf1,_mf2); const l=_mf3.length(), w=smooth(l/LL/.4); if(l>1e-5) _mf3.multiplyScalar(1/l); _mf3.multiplyScalar(w).addScaledVector(hn0,1-w); if(_mf3.lengthSq()<1e-6) _mf3.copy(hn0); aimQ(_mfq,cl+2,_mf2,_mf3); return _mfq;
}
// Everything below may change its mind at once: a hand gets something new to reach for, a clip is left for another. What is drawn never does: when the wanted
// movement jumps, the difference is taken over as a rest that carries on with the speed it had and fades out. While nothing jumps nothing is changed.
const CALM={y:19,ya:19};
function motCalm(K,A,O,qc,dt,h,g){   // K: memory of one arm; A.W the wrist and A.rel the hand, seen from the chest (O, qc); g: 0..1, how closely it must keep to its course (a dunk, a finish)
  const iq=_calQ.copy(qc).invert(), x=_cal1.subVectors(A.W,O).applyQuaternion(iq); if(!(dt>0)||K.n<1){ if(K.n<1){ K.n=1; K.P=null; K.r.copy(x); K.v.set(0,0,0); K.e.set(0,0,0); K.u.set(0,0,0); K.q.copy(A.rel); K.w.set(0,0,0); K.f.set(0,0,0); K.g.set(0,0,0); K.p=K.pq=1; } return; }
  const nv=_cal2.subVectors(x,K.r).multiplyScalar(1/dt), lim=4.2*dt*60*(1+3*g), spd=nv.length();
  const y=CALM.y*(1+1.5*g), ex=Math.exp(-y*dt); if(K.p||_cal3.subVectors(nv,K.v).length()>lim){ _cal3.copy(K.v).add(K.u); const l=_cal3.length(); if(l>6.5) _cal3.multiplyScalar(6.5/l); if(K.p&&spd<9){ K.v.copy(nv); K.p=0; } else { if(K.p) _cal3.multiplyScalar(ex); K.e.add(K.r).addScaledVector(_cal3,dt).sub(x); const l=K.v.length(); if(l>3) K.v.multiplyScalar(3/l); K.p=1; } K.u.copy(_cal3).sub(K.v); }   // for one picture the arm goes on as it went; as soon as the new course is known it bends into it
  else K.v.copy(nv);
  if(!K.p){ const j=_cal3.copy(K.e).multiplyScalar(y).add(K.u); K.e.addScaledVector(j,dt).multiplyScalar(ex); K.u.addScaledVector(j,-y*dt).multiplyScalar(ex); }
  if(K.P){ const w=_cal1b.copy(x).add(K.e), v=_cal2.subVectors(w,K.P).multiplyScalar(1/dt), far=K.e.length(); if(far>.004*h){ const vm=(9+6*g)*h/2, am=280*dt*(1+2*g); let l=v.length(), cut=false; if(l>vm){ v.multiplyScalar(vm/l); cut=true; } const d=_cal3.subVectors(v,K.V); l=d.length(); if(l>am){ v.copy(K.V).addScaledVector(d,am/l); cut=true; } if(cut){ w.copy(K.P).addScaledVector(v,dt); K.e.subVectors(w,x); K.u.subVectors(v,K.v); } } K.V.copy(v); K.P.copy(w); } else { K.P=new THREE.Vector3().copy(x).add(K.e); K.V=new THREE.Vector3(); }   // nothing is thrown about faster than an arm can go
  K.r.copy(x); A.W.copy(x).add(K.e).applyQuaternion(qc).add(O);
  // the same for the turn of the hand
  const w=rotLog(_calR.copy(A.rel).multiply(_calS.copy(K.q).invert()),_cal2).multiplyScalar(1/dt), sp=w.length();
  const ya=CALM.ya*(1+1.5*g), ea=Math.exp(-ya*dt); if(K.pq||_cal3.subVectors(w,K.w).length()>17*dt*60*(1+3*g)){ _cal3.copy(K.w).add(K.g); const l=_cal3.length(); if(l>22) _cal3.multiplyScalar(22/l); if(K.pq&&sp<22){ K.w.copy(w); K.pq=0; } else { if(K.pq) _cal3.multiplyScalar(ea); const d=_calS.copy(rotExp(K.f.x,K.f.y,K.f.z,_calR)).multiply(K.q).premultiply(rotExp(_cal3.x*dt,_cal3.y*dt,_cal3.z*dt,_calR)); rotLog(d.multiply(_calR.copy(A.rel).invert()),K.f); const l=K.w.length(); if(l>8) K.w.multiplyScalar(8/l); K.pq=1; } K.g.copy(_cal3).sub(K.w); }
  else K.w.copy(w);
  if(!K.pq){ const j=_cal3.copy(K.f).multiplyScalar(ya).add(K.g); K.f.addScaledVector(j,dt).multiplyScalar(ea); K.g.addScaledVector(j,-ya*dt).multiplyScalar(ea); }
  { const l=K.f.length(), mx=1.1-.5*g; if(l>mx){ K.f.multiplyScalar(mx/l); const q=K.g.dot(K.f)/(mx*mx); if(q>0) K.g.addScaledVector(K.f,-q); } }   // what is left of the old turn never bends a wrist further than a wrist goes
  K.q.copy(A.rel); if(K.f.lengthSq()>1e-8) A.rel.premultiply(rotExp(K.f.x,K.f.y,K.f.z,_calR));
}
const _calQ=new THREE.Quaternion(), _calR=new THREE.Quaternion(), _calS=new THREE.Quaternion(), _cal1=new THREE.Vector3(), _cal1b=new THREE.Vector3(), _cal2=new THREE.Vector3(), _cal3=new THREE.Vector3();
// An elbow can lie anywhere on a circle round the line from the shoulder to the wrist. It moves on that circle in the same way; the long way round leads past the outside of the body.
const _sq=new THREE.Quaternion(), _s1=new THREE.Vector3(), _s2=new THREE.Vector3(), _s3=new THREE.Vector3(), _s4=new THREE.Vector3(), _sw={S:null,dt:0};
function motFirm(p,m,A,sd){   // a gesture is made with the whole hand: the captures do not tell what the hand did, theirs hangs from the wrist
  const G=m.gs, w=p.gs&&p.gs.full&&m.act===p.gs.k?1:G?Math.max(G[0].G?G[0].w:0,G[1].G?G[1].w:0):0; if(w>.01) motStiff(A,sd,w);
}
function motStiff(A,sd,w){ const o=hdOf(A.rel,sd,_hd), f=(v,l)=>{ const a=Math.abs(v); return a<=l?v:Math.sign(v)*(l+.12*(1-Math.exp(-(a-l)/.12))); }; hdTo(o.t,lerp(o.e,f(o.e,.16),w),lerp(o.u,f(o.u,.08),w),sd,A.rel); }
function motTurnOf(a,u,v){ return Math.atan2((u.y*v.z-u.z*v.y)*a.x+(u.z*v.x-u.x*v.z)*a.y+(u.x*v.y-u.y*v.x)*a.z,u.dot(v)); }   // from u to v, seen along a
const ELB={v:16,k:13,c:12,a:380};   // it follows with what an arm can do: no faster than v, a = how quickly its speed may change (radians, seconds)
function motSwing(i,S,E,W){   // K.s: how far the drawn elbow is from the wanted one, its speed, the speed of the wanted one
  const K=_sw.S&&_sw.S[i], dt=_sw.dt, a=_s1.subVectors(W,S), l=a.length(); if(!K||l<1e-4) return; a.multiplyScalar(1/l); const e=_s2.subVectors(E,S), d=e.dot(a); e.addScaledVector(a,-d); const r=e.length(); if(r<1e-4) return; e.multiplyScalar(1/r);
  const N=K.n, s=K.s; N[0]=s[0]; N[1]=s[1]; N[2]=s[2]; N[3]=s[3]; K.w1.copy(e);
  if(K.ok&&dt>0){ _sq.setFromUnitVectors(K.a,a); const w0=_s3.copy(K.w).applyQuaternion(_sq), d0=_s4.copy(K.e).applyQuaternion(_sq); w0.addScaledVector(a,-w0.dot(a)); d0.addScaledVector(a,-d0.dot(a));
    if(w0.lengthSq()>1e-6&&d0.lengthSq()>1e-6){ let dw=motTurnOf(a,w0,e)/dt, f=s[0];
      if(Math.abs(dw)>ELB.v){ f=motTurnOf(a,e,d0); dw=clamp(s[2],-8,8);   // it has jumped: the shorter way round, unless that leads through the trunk
        if(Math.abs(f)>1.9){ if(s[0]*f<0&&Math.abs(s[0])>1.6) f+=Math.sign(s[0])*6.28319; else { _s3.copy(e).applyQuaternion(_sq.setFromAxisAngle(a,f/2)); if(_s3.x*(i?-.9:.9)-_s3.y*.4<-.15) f-=Math.sign(f)*6.28319; } } f+=dw*dt; }
      const v1=s[1]+clamp(dw-clamp(f*ELB.k,-ELB.c,ELB.c)-s[1],-ELB.a*dt,ELB.a*dt); N[0]=f+(v1-dw)*dt; N[1]=v1; N[2]=dw; N[3]=0; } }
  else { N[0]=N[1]=N[2]=0; N[3]=1; }
  if(Math.abs(N[0])>1e-4){ e.applyQuaternion(_sq.setFromAxisAngle(a,N[0])); E.copy(S).addScaledVector(a,d).addScaledVector(e,r); } K.a1.copy(a); K.e1.copy(e);
}
// The last hand on both arms. Many things want something of an arm, and where one takes over from the other its speed used to change from one picture to the next. No muscle does that: wrist and elbow follow what is
// wanted exactly as long as an arm can, and where it jumps they come after it with the strength real arms have (w, e: m/s2, what one picture in a hundred of the captured men reaches), more of it the further behind they are.
const _silkS=[new THREE.Vector3(),new THREE.Vector3()];
const SILK={on:true,w:72,e:39,k:60,far:.20,run:.8,hu:1.2,hs:2.4,hg:1.6,hf:.16,fall:1.8};   // run: arms at a full run turn round harder than that; held back there they came late and swung too far. hg: while he gathers the ball for a lay-up his hands and the ball in them are not thrown about as hard as in the finish (hs)
function motSilkGo(x,v,t0,t1,dt,a,k,far){   // x, v: where the point is drawn and how it moves; it was wanted at t0 and is now wanted at t1
  const n=Math.max(1,Math.ceil(dt*240-.01)), q=dt/n, id=1/dt; for(let j=1;j<=n;j++){ const f=j/n; let ex=x.x-(t0.x+(t1.x-t0.x)*(f-1/n)), ey=x.y-(t0.y+(t1.y-t0.y)*(f-1/n)), ez=x.z-(t0.z+(t1.z-t0.z)*(f-1/n)); const l=Math.sqrt(ex*ex+ey*ey+ez*ez), am=a*(1+(l/far)*(l/far)), g=l>1e-7?Math.min(k*.5,Math.sqrt(am/l)*.9):0;
    let dx=(t1.x-t0.x)*id-ex*g-v.x, dy=(t1.y-t0.y)*id-ey*g-v.y, dz=(t1.z-t0.z)*id-ez*g-v.z; const d=Math.sqrt(dx*dx+dy*dy+dz*dz), c=d>am*q?am*q/d:1; v.x+=dx*c; v.y+=dy*c; v.z+=dz*c; x.x+=v.x*q; x.y+=v.y*q; x.z+=v.z*q; }
}
function silkIron(K,W,dt){   // the hand that has thrown the ball down goes on down until the iron stops it, all at once; along the iron it slides to the place where he holds on. K.iron: it is there, K.io, K.iv: how far it still is from that place, and how fast it goes there
  const x=K.w, v=K.wv; if(!K.iron){ const vy=Math.min(v.y,-4.5), l=x.y-W.y; let dx=(W.x-x.x)*16-v.x, dz=(W.z-x.z)*16-v.z; const d=Math.hypot(dx,dz), c=d>240*dt?240*dt/d:1; v.x+=dx*c; v.z+=dz*c; v.y=vy; x.x+=v.x*dt; x.z+=v.z*dt; if(l>-vy*dt){ x.y+=vy*dt; return; } K.iron=1; const o=K.io||(K.io=new THREE.Vector3()), u=K.iv||(K.iv=new THREE.Vector3()); o.set(x.x-W.x,0,x.z-W.z); u.set(v.x-(W.x-K.w0.x)/dt,0,v.z-(W.z-K.w0.z)/dt); if(o.length()>.14) o.setLength(.14); if(u.length()>5) u.setLength(5); }
  else { const w=26, e=Math.exp(-w*dt); for(const k of ['x','z']){ const o=K.io[k], j=K.iv[k]+w*o; K.io[k]=e*(o+j*dt); K.iv[k]=e*(K.iv[k]-w*j*dt); } }
  v.subVectors(W,K.w0).multiplyScalar(1/dt); x.copy(W).add(K.io);
}
function motSilk(p,m,i,A,own,h,B,pos,Q,dt){   // own: 0 a free arm, 1 the dribbling one (the ball goes with it), -1 it is on its way to meet the ball, 2 it has to be where the ball is. True: the arm has been drawn anew
  const V3=THREE.Vector3, K=(m.silk||(m.silk=[0,1].map(()=>({on:false,t:-1,w:new V3(),wv:new V3(),w0:new V3(),e:new V3(),ev:new V3(),e0:new V3()}))))[i], cl=i?10:6, sd=i?-1:1, E=pos[cl+2], W=pos[cl+3], Y=p.ryaw??p.yaw;
  const rd=own===1&&p.state==='move'&&p.mv&&p.mv.type==='spin'?1:0; if(K.on&&(K.y!==Y||rd!==(K.rd||0))){ const a=K.y-Y, c=Math.cos(a), s=Math.sin(a), g=dt>0&&rd!==(K.rd||0)?(rd?-1:1)/dt:0, wx=K.w.x*(1-c)-K.w.z*s, wz=K.w.z*(1-c)+K.w.x*s, ex=K.e.x*(1-c)-K.e.z*s, ez=K.e.z*(1-c)+K.e.x*s; if(!rd) for(const v of [K.w,K.wv,K.w0,K.e,K.ev,K.e0]){ const x=v.x; v.x=x*c+v.z*s; v.z=v.z*c-x*s; } if(g){ K.wv.x+=wx*g; K.wv.z+=wz*g; K.ev.x+=ex*g; K.ev.z+=ez*g; } } K.y=Y; K.rd=rd;   // seen from the hall, not from a body that turns (rd: in a spin the arm with the ball turns with him; what that takes away from its speed, or adds, is wx .. ez)
  { const y=pos[0].y, d=K.on&&K.hy!==undefined&&(m.act||p.y>.02)?y-K.hy:0; K.hy=y; if(d) for(const v of [K.w,K.w0,K.e,K.e0]) v.y+=d; }   // in a jump or a shot the arms go up with the body at once, they are not fetched after it
  if(!SILK.on||!K.on||!(dt>0)||dt>.1||game.time-K.t>.12||game.time<K.t||W.distanceToSquared(K.w0)>.16*h*h){ const go=K.on&&dt>0&&dt<=.1&&W.distanceToSquared(K.w0)<.16*h*h; if(go){ K.wv.subVectors(W,K.w0).multiplyScalar(1/dt); K.ev.subVectors(E,K.e0).multiplyScalar(1/dt); } else if(dt>0||!K.on){ K.wv.set(0,0,0); K.ev.set(0,0,0); } K.on=true; K.t=game.time; K.w.copy(W); K.w0.copy(W); K.e.copy(E); K.e0.copy(E); return false; }
  const n=m.tcA&&m.tcA.n?m.tcA.n[i]:null, tg=n?Math.min(1,(Math.abs(n.x)+Math.abs(n.y)+Math.abs(n.z))/(.05*h)):0, u=(p.fall>0?SILK.fall:own===2?(m.hs&&m.hs.on&&p.state==='shoot'||(p.state==='layup'&&(m.fi&&m.fi.on||m.hg&&m.hg.on)||m.hp&&m.hp.on||m.hr&&m.hr.on)?(p.state==='layup'&&m.hg&&m.hg.on&&!(m.fi&&m.fi.on)&&!(m.hp&&m.hp.on)?SILK.hg:SILK.hs):SILK.hu):own<0?1.5:own?p.mv&&p.mv.type==='spin'?HD_SN.silk:1.15:m.hr&&m.hr.up?1.9:1+SILK.run*(m.act?0:smooth((Math.hypot(p.vx,p.vz)-4)/2.2)))*(1+1.6*tg)*blkSilk(p,m,i), f=(own===2?SILK.hf:SILK.far)*h*(1-.5*tg); K.t=game.time;   // tg: he runs into somebody, the arm gives way faster
  const dk=p.state==='dunk'&&p.jumped, hit=dk?1-smooth((Math.abs(p.t-(p.dkT||0)-(p.dkF||.3))-.15)/.06):0, u1=lerp(u,3.4,hit); if(dk&&p.hang>0&&(m.rim>>i&1)){ silkIron(K,W,dt); motSilkGo(K.e,K.ev,K.e0,E,dt,SILK.e*3.4,SILK.k,f); } else { K.iron=0; motSilkGo(K.w,K.wv,K.w0,W,dt,SILK.w*u1,SILK.k,f); motSilkGo(K.e,K.ev,K.e0,E,dt,SILK.e*u1,SILK.k,f); } K.w0.copy(W); K.e0.copy(E);
  if(own<2){ const b=own>0?1:0, n=b*BALL_R, x=K.w.x+(A.palm.x-W.x+A.nor.x*n)*b, y=K.w.y+(A.palm.y-W.y+A.nor.y*n)*b, z=K.w.z+(A.palm.z-W.z+A.nor.z*n)*b, g=lgOut(x,y,z,h,b?BALL_R-.006*h:.010*h,sd*.9,.3), l=Math.hypot(g.x,g.z); if(l>1e-4){ const c=Math.min(1,(b?4.5:2.2)*dt/l); K.w.x+=g.x*c; K.w.z+=g.z*c; } }   // but not through a thigh
  if(K.w.distanceToSquared(W)<4e-6&&K.e.distanceToSquared(E)<4e-6) return false;
  { const S=pos[cl+1], L1=B.len[cl+2]*h, L2=B.len[cl+3]*h, d=_s1.subVectors(K.e,S), e=_s2, l=d.length(); if(l<1e-3) return false; K.e.copy(S).addScaledVector(d,L1/l); e.subVectors(K.w,K.e); const k=e.length(); if(k<1e-3) return false; K.w.copy(K.e).addScaledVector(e,L2/k);   // the upper arm first, then the forearm: both keep their length
    A.W.copy(K.w); A.pole.copy(S).add(K.w).multiplyScalar(-.5).add(K.e); if(A.pole.lengthSq()<1e-7) A.pole.copy(E).addScaledVector(S,-.5).addScaledVector(W,-.5); if(A.pole.lengthSq()<1e-9) return false; A.pole.normalize(); }
  const past=motStop(K,A,cl,sd,h,B,pos,Q,dt); motArm(cl,sd,A,true,h,B,pos,Q); motPalm(A,cl,sd,h,B,pos,Q); if(!past){ K.e.copy(pos[cl+2]); K.w.copy(pos[cl+3]); } return true;
}
const _st=[0,1,2,3].map(()=>new THREE.Vector3()), _stq=new THREE.Quaternion(), STOP={a:.027,b:.005,n:.80};   // a, b: how far the elbow stands off the line from shoulder to wrist (body heights) when the stop begins to be felt (22 degrees of bend) and when the arm is as straight as it gets (4); n: from how long an arm on (1 = straight)
function motStop(K,A,cl,sd,h,B,pos,Q,dt){   // an elbow opens until the arm is straight, and there it ends. An arm that is flung out (a shot, a layup, a pass) swings on past that: that is not drawn, it stays long until the elbow bends again to the side it can. K.e, K.w: elbow and wrist as they swing. True: the stop is felt
  const was=K.sd||0; K.sd=0; const S=pos[cl+1], c=_st[0].subVectors(K.w,S), n=c.length(), c0=_st[1].subVectors(pos[cl+3],S), n0=c0.length(), L1=B.len[cl+2]*h, L2=B.len[cl+3]*h; if(n<1e-3||n0<1e-3) return false; c.multiplyScalar(1/n); c0.multiplyScalar(1/n0); const far=smooth((n/(L1+L2)-STOP.n)/.12)*smooth((c.dot(c0)-.35)/.40); if(!(far>0)) return false;   // far: an arm that is well bent is nowhere near its stop, there an elbow on the other side has only come late; and a hand that comes past its own shoulder is no arm that is flung out. sd: how much is put right; it grows no faster than an arm moves
  const p=_st[2].set(0,-sd,0).applyQuaternion(Q[cl+1]).applyQuaternion(_stq.setFromUnitVectors(c0,c)), q=p.dot(c); p.addScaledVector(c,-q); if(p.lengthSq()<1e-4) return false; p.normalize(); const v=_st[3].copy(c).cross(p), o=_st[1].subVectors(K.e,S); o.addScaledVector(c,-o.dot(c));   // p: the hinge of the elbow, v: the side the elbow stands out to
  const a=o.dot(v), a1=STOP.a*h, b=STOP.b*h; if(a>=a1) return false; const z=b+(a1-b)*Math.exp((a-a1)/(a1-b)); K.sd=Math.min((z-a)*far,was+2.4*h*dt); o.addScaledVector(v,K.sd); const m=Math.min(o.length(),.9*L1,.9*L2);
  A.W.copy(S).addScaledVector(c,Math.sqrt(L1*L1-m*m)+Math.sqrt(L2*L2-m*m)); A.pole.copy(o).normalize(); return true;
}
function motArm(cl,sd,A,Aq,h,B,pos,Q){   // shoulder is placed: put the wrist where it should be, elbow towards the pole. Aq: exactly there, it has been smoothed already
  const L1=B.len[cl+2]*h, L2=B.len[cl+3]*h, LL=L1+L2; if(!Aq){ const d=_c1.subVectors(A.W,pos[cl+1]), l=d.length(), da=.90*LL, ds=.085*LL; if(l>da) A.W.copy(pos[cl+1]).addScaledVector(d,(da+ds*(1-Math.exp(-(l-da)/ds)))/l); }   // an elbow straightens softly, it never snaps
  const k=ik(pos[cl+1],A.W,L1,L2,A.pole); pos[cl+2].set(k.B.x,k.B.y,k.B.z); pos[cl+3].set(k.C.x,k.C.y,k.C.z); if(!Aq) motSwing(cl===10?1:0,pos[cl+1],pos[cl+2],pos[cl+3]);
  const ua=_c1.subVectors(pos[cl+2],pos[cl+1]), fo=_c2.subVectors(pos[cl+3],pos[cl+2]), hn=_c3.crossVectors(ua,fo), s=hn.length()/(L1*L2), w=smooth(s/.4); if(s>1e-5) hn.multiplyScalar(1/hn.length()); hn.multiplyScalar(w).addScaledVector(A.hn,1-w); if(hn.lengthSq()<1e-6) hn.copy(A.hn);
  aimQ(Q[cl+1],cl+1,ua,hn); aimQ(Q[cl+2],cl+2,fo,hn); Q[cl+3].copy(Q[cl+2]).multiply(motWrist(A.rel,sd));
}
function motRound(M,i,sd,A,pos,h,dt){   // from the front of the body to the back, or the other way, a hand goes round the outside, never through the hips
  const K=M[i], P0=pos[0], P3=pos[3], t=(A.W.y-P0.y)/Math.max(.05*h,P3.y-P0.y); if(t<-.75||t>1.1){ K.on=false; return; } const v=clamp(t,0,1), cx=P0.x+(P3.x-P0.x)*v, cz=P0.z+(P3.z-P0.z)*v, a=(.106+.018*v)*h, b=(.084+.006*v)*h; let u=(A.W.x-cx)*sd/a, w=(A.W.z-cz)/b;
  if(K.on&&dt>0){ const du=u-K.u, dw=w-K.w, d2=du*du+dw*dw, l0=Math.hypot(K.u,K.w); if(d2>.02&&l0>.9){ const q=clamp(-(K.u*du+K.w*dw)/d2,0,1); if(Math.hypot(K.u+du*q,K.w+dw*q)<.85){ const f=x=>x<-1.9?x+6.2832:x, t0=f(Math.atan2(K.u,K.w)), t1=f(Math.atan2(u,w)), s=t0+clamp(t1-t0,-17*dt,17*dt), r=Math.max(1.04,lerp(l0,Math.hypot(u,w),.25)); u=Math.sin(s)*r; w=Math.cos(s)*r; A.W.x=cx+u*a*sd; A.W.z=cz+w*b; } } }
  K.on=true; K.u=u; K.w=w;
}
const _ez=[0,1,2,3,4].map(()=>new THREE.Vector3());
function motEase(K,A,dt){   // what holds an arm away from a body may let go of it from one picture to the next (the ball comes into his hand, the hand is past the hip): the arm goes back at the speed of an arm. _ez[0], _ez[1]: wrist and elbow direction before anything pushed them
  const d=_ez[2].subVectors(A.W,_ez[0]); A.pole.normalize();
  if(K.on&&dt>0){ const s=_ez[3].subVectors(d,K.d), l=s.length(), mx=4.5*dt; if(l>mx){ d.copy(K.d).addScaledVector(s,mx/l); A.W.copy(_ez[0]).add(d); }
    const e=_ez[3].subVectors(_ez[1],K.c).add(K.p); if(e.lengthSq()>.05){ e.normalize(); const a=Math.acos(clamp(e.dot(A.pole),-1,1)), ma=11*dt; if(a>ma) motSlerp(e,A.pole,ma/a,A.pole); } }
  K.on=true; K.d.copy(d); K.p.copy(A.pole); K.c.copy(_ez[1]);
}
// A hand that has nothing to do is carried by the forearm: it hangs a little, lags behind when the arm speeds up and swings through when it stops. The capture knows nothing of that, its hands are as stiff as boards.
const LOO={w:15,d:.62,e:.13,u:.05};
function motLoose(m,A,i,sd,free,v,ready,dt){
  const L=(m.lo||(m.lo=[0,1].map(()=>({on:false,e:.1,ve:0,u:.05,vu:0,W:new THREE.Vector3(),V:new THREE.Vector3(),n:new THREE.Vector3(0,-1,0),z:new THREE.Vector3(0,0,1)}))))[i];
  if(!L.on||!(dt>0)){ if(!L.on){ L.W.copy(A.W); L.V.set(0,0,0); } L.on=true; }
  else { const V=_lo1.subVectors(A.W,L.W).multiplyScalar(1/dt), g=_lo2.subVectors(L.V,V).multiplyScalar(1/dt), l=g.length(); if(l>45) g.multiplyScalar(45/l); L.V.copy(V); L.W.copy(A.W); g.y-=9.81;   // what pulls at the hand: its weight, and that it would rather go on as it went
    const k=ready?.05:lerp(.17,.075,smooth((v-1.5)/3)), te=clamp(-k*g.dot(L.n)/9.81,-.55,.5)+(ready?.22:LOO.e), tu=clamp(-k*.55*g.dot(L.z)/9.81,-.12,.22)+LOO.u, w=LOO.w*(ready?1.3:1), n=dt>.02?2:1, q=dt/n; for(let j=0;j<n;j++){ L.ve+=(w*w*(te-L.e)-2*LOO.d*w*L.ve)*q; L.e+=L.ve*q; L.vu+=(w*w*(tu-L.u)-2*LOO.d*w*L.vu)*q; L.u+=L.vu*q; } }
  if(free>.01){ const o=hdOf(A.rel,sd,_hd); hdTo(o.t,o.e+L.e*free,o.u+L.u*free,sd,A.rel); }
}
const _lo1=new THREE.Vector3(), _lo2=new THREE.Vector3();
// The end of a jump shot: the arm stays up, the wrist has snapped, the fingers hang over the edge of the ring; the other hand stays where the ball left it. A shot that has been knocked away (p.bkH, block.js) has no such end.
const FOL={up:.13,hold:.46,dn:.34};
function motSnap(p,m,A,i,cl,sd,h,B,pos,Q,dt){
  const K=m.fo||(m.fo={w:0,v:0,T:0,t:1,D:0,a:0,s:1}); if(!i){ if(p.state==='shoot'&&p.released){ K.rt=p.t-(p.relAtT??p.t); if(m.act==='shoot') K.s=m.mir?0:1; } else if(K.rt<.30&&p.state==='idle'&&p.released&&game.ball.holder!==p) K.rt+=dt; else K.rt=9; const on=K.rt<(p.state==='shoot'?m.ft?.72:FOL.hold:Math.max(.24,(m.hs&&m.hs.fol||.4)-.2))&&!(p.fall>0)&&!p.bkH; motRamp(K,on?1:0,FOL.up,p.bkH?.16:FOL.dn,dt); { const V_=K.fv||(K.fv={}); K.a=tcFol(K.a,V_.a||0,on?1:0,on?17:p.bkH?18:8,dt); V_.a=_tcFv; } } const w=K.w, a=clamp(K.a,0,1); if(!(w>.004)&&!(a>.004)) return;
  const S=pos[cl+1], LL=(B.len[cl+2]+B.len[cl+3])*h, F=_foq.copy(_thI).slerp(Q[3],.35);
  if(i===K.s){ const D=_fo1.set(sd*.10,.80,.56).normalize().applyQuaternion(F), c=_fo2.subVectors(A.W,S), l=c.length()||1; c.multiplyScalar(1/l); const up=clamp((c.y-.45)/.32,0,1), q=a*(.45+.45*(1-up)); motSlerp(c,D,q,_fo3); A.W.copy(S).addScaledVector(_fo3,lerp(l,.955*LL,a*.8)); A.pole.lerp(_fo1.set(sd*.55,-.45,.35),a*.6).normalize(); }
  // seen along the arm: the palm turned to the ring and the wrist bent over
  const f=_fo1.subVectors(A.W,S).normalize(), n=i===K.s?_fo2.set(-sd*.12,-f.z,Math.max(.2,f.y)):_fo2.set(-sd*.9,.05,.35); n.addScaledVector(f,-n.dot(f)).normalize(); const E=ik(S,A.W,B.len[cl+2]*h,B.len[cl+3]*h,A.pole), Fq=motFore(cl,S,E.B,E.C,A.hn,B.len[cl+2]*B.len[cl+3]*h*h), o=hdOf(A.rel,sd,_hd), t0=o.t, e0=o.e, u0=o.u; hdLook(n,Fq,sd,t0,HD,_he); const q=i===K.s?w:w*.75; hdTo(lerp(t0,_he.t,q),lerp(e0,i===K.s?-1.02:.16,q),lerp(u0,i===K.s?.04:0,q),sd,A.rel);
}
const _foq=new THREE.Quaternion(), _fo1=new THREE.Vector3(), _fo2=new THREE.Vector3(), _fo3=new THREE.Vector3();
const _shd=new THREE.Vector3();
const motCock=(p,m)=>m.act==='shoot'&&m.T&&m.T.o.rel!==undefined?smooth((m.f-(m.T.o.rel-15))/9):0;   // 0: the ball is between his hands, 1: it lies on the shooting hand
function motUnder(m,i){ const sd=i?-1:1; return i===(m.mir?0:1)?_shd.set(-sd*.10,.82,.50).normalize():_shd.set(-sd*.94,-.06,.28).normalize(); }   // from the palm to the ball
function motPalm(A,cl,sd,h,B,pos,Q){ A.nor.set(0,-1,0).applyQuaternion(Q[cl+3]); return A.palm.set(sd*B.hand*.50*h,0,0).applyQuaternion(Q[cl+3]).add(pos[cl+3]).addScaledVector(A.nor,.012*h); }
function motHigh(p){   // how high he is drawn: the legs push first, then he leaves the floor fast, reaches the height the rules give him and is down again when they say so
  const y=p.ry??p.y??0; if(p.state!=='jump'||!(y>0)||p.jw0>0) return y; const [t,l]=motAir(p), T=t+l, a=Math.min(p.mo&&p.mo.jp||.12,T*.3); if(t<=a) return 0; const u=(t-a)/(T-a); return Math.max(0,4*u*(1-u)*T*T*9.81/8); }
function motFollow(o,k,to,w,dt){   // a value goes after its target without ever changing speed at once (critically damped, w: how eagerly)
  const V=o.fv||(o.fv={}), v=V[k]||0, q=o[k]-to, j=v+q*w, e=Math.exp(-w*dt); V[k]=e*(v-j*w*dt); return o[k]=to+e*(q+j*dt);
}
const PRE=.12, POST=.80, FUP=5, SLW=12, SEE=.035, SFT=.045;   // from when in the swing on he goes down for the place where the foot will land
// ---------- balance ----------
// A shooter stays over his feet. The captured ones bend back like a bow, with the hips in front and the feet behind them and out to the side; here the trunk comes up until it is as
// upright as with a man who lands where he took off, and the legs hang below it. Falling back on purpose he leans, but no further than he can hold; on the run a little is natural.
// least and most (radians): the trunk forward, to his left; the legs forward, to his left
const UPR={shoot:[.045,.12,-.035,.035,-.03,.07,-.045,.045],fade:[-.25,-.16,-.04,.04,-.02,.20,-.05,.05],layup:[-.05,.30,-.10,.10,-1,1,-.16,.16]};
const uprSoft=(x,a,b,s=.03)=>x<a?a-s*(1-Math.exp(-(a-x)/s)):x>b?b+s*(1-Math.exp(-(x-b)/s)):x, _ur1=new THREE.Vector3(), _ur2=new THREE.Vector3(), _ur3=new THREE.Vector3();
function motUpright(p,m,B,h,Q,dt){
  const st=p.state, k=st==='shoot'||m.act==='shoot'?(p.ftShot||m.ft?null:p.fade&&st==='shoot'||m.ur&&m.ur.k==='fade'&&st!=='shoot'?'fade':'shoot'):st==='layup'||m.act==='layup'?'layup':null, o=m.ur||(m.ur={w:0,a:0,b:0,c:0,d:0,k:null}), off=B.off; if(k) o.k=k;
  { const V_=o.fv||(o.fv={}); o.w=tcFol(o.w,V_.w||0,k?1:0,k?16:9,dt); V_.w=_tcFv; } if(o.w<.004||!o.k){ o.w=Math.max(0,o.w); o.a=o.b=o.c=o.d=0; if(o.fv) o.fv={w:o.fv.w}; return; }
  const add=(v,i,q)=>v.add(_ur3.copy(off[i]).applyQuaternion(Q[q])), T=_ur1.set(0,0,0); add(T,1,0); add(T,2,1); add(T,3,2); add(T,4,3); const U=UPR[o.k], ld=o.k==='shoot'&&p.released&&!((p.y||0)>.06)?.11:0, turn=(a,b,A,l)=>{ if(Math.abs(o[a])+Math.abs(o[b])<.001) return; _qa1.setFromAxisAngle(_ur3.set(o[a]*A,0,-o[b]*A).normalize(),Math.hypot(o[a],o[b])); for(let i=l;i<(l?22:14);i++) Q[i].premultiply(_qa1); };
  let x=0, y=0, z=0; { let w=0; const L=[0,1].map(i=>{ const a=i?18:14, v=_ur2.set(0,0,0); add(v,a+1,a); add(v,a+2,a+1); return [v.x,v.y,v.z]; }); for(let i=0;i<2;i++){ const u=.02+smooth(.5+(L[1-i][1]-L[i][1])/.16); x+=L[i][0]*u; y+=L[i][1]*u; z+=L[i][2]*u; w+=u; } x/=w; y/=w; z/=w; }   // the leg that hangs lower counts more
  const f=Math.atan2(T.z,Math.max(.1,T.y)), s=Math.atan2(T.x,Math.max(.1,T.y)), F=Math.atan2(z,Math.max(.2,-y)), S=Math.atan2(x,Math.max(.2,-y));
  { const V_=o.fv||(o.fv={}); o.a=tcFol(o.a,V_.a||0,(uprSoft(f,U[0]+ld,U[1]+ld)-f)*o.w,ld?13:24,dt); V_.a=_tcFv; o.b=tcFol(o.b,V_.b||0,(uprSoft(s,U[2],U[3])-s)*o.w,24,dt); V_.b=_tcFv; o.c=tcFol(o.c,V_.c||0,(uprSoft(F,U[4],U[5])-F)*o.w,20,dt); V_.c=_tcFv; o.d=tcFol(o.d,V_.d||0,(uprSoft(S,U[6],U[7])-S)*o.w,20,dt); V_.d=_tcFv; } turn('a','b',1,0); turn('c','d',-1,14);
}
// Where his face points. The captured men looked at a hoop of their own, so in a shot or a lay-up only the ring of the game counts. A head goes there as fast as a neck
// turns it; while the body turns underneath it stays where it was looking; and it stays over the same shoulder until the way over the other one is clearly shorter.
const GAZE={yaw:13,pit:9,w:12,max:1.1,over:2.5,act:{shoot:1,layup:.9,dunk:.9,load:1,jump:1}};
function motGaze(p,m,tp,yaw,dt){
  const w=p.fall>0?.15:m.act?p.gs&&p.gs.k===m.act?p.gs.look??.35:GAZE.act[m.act]??.45:p.state==='steal'?.8:.62;
  let r=tp.gaze===null||tp.gaze===undefined?0:angDiff(yaw,tp.gaze), G=m.gz; if(G&&Math.abs(r)>GAZE.over&&r*G.y<0) r=-r; const tn=m.ht?m.ht.b:0, lo=Math.min(tn,0)-GAZE.max, hi=Math.max(tn,0)+GAZE.max; r=clamp(r,lo,hi);   // as far as the neck goes from where the shoulders are
  if(!G||p.put) G=m.gz={y:r,p:tp.hp.x,w,b:yaw}; else { G.y=clamp(G.y-angDiff(G.b,yaw),lo-.15,hi+.15); G.b=yaw; { const V_=G.fv||(G.fv={}); G.y=tcFol(G.y,V_.y||0,r,GAZE.yaw,dt); V_.y=_tcFv; G.p=tcFol(G.p,V_.p||0,tp.hp.x,GAZE.pit,dt); V_.p=_tcFv; G.w=tcFol(G.w,V_.w||0,w,GAZE.w,dt); V_.w=_tcFv; } }
  return G;
}
function poseHuman(p,dt,tp,P){
  const R=p.rig, h=p.h, B=_B=R.B, S=SK, pos=S.pos, Q=S.q, par=B.par, off=B.off, rest=B.rest, HL=rest[14].y*h, kd=clamp(dt,0,.05), m=p.mo||(p.mo=motState()), ex=k=>1-Math.exp(-kd*k);
  motUpdate(p,m,kd); if(p.state==='jump') R.g.position.y=motHigh(p);
  _sw.S=m.sw; _sw.dt=kd; const yaw=p.ryaw??p.yaw, c=Math.cos(yaw), s=Math.sin(yaw), px=p.rx??p.x, pz=p.rz??p.z, mm=m.g!==''&&!m.act, st=p.state, b=game.ball, has=!!b&&b.holder===p; let py=motHigh(p), air=py>.02||p.hang>0;
  const lvx=p.vx*c-p.vz*s, lvz=p.vx*s+p.vz*c, v=Math.hypot(lvx,lvz);
  for(let i=0;i<22;i++) Q[i].copy(m.q[i]);
  const hip=_hipV.copy(m.hip).multiplyScalar(HL); hip.y+=(m.lu||0)*HL; gaitLand(p,m,py,air,kd,Q,hip); gaitSink(p,m,air,kd,Q,hip); lifeBend(p,m,air,kd,Q,hip); gaitMass(p,m,py,hip,kd);
  // ---- he moves in a slightly different direction, or at another speed, than the captured player: turn the legs, stretch the stride
  { let d=0, sc=1; if(mm){ const j=(m.T.at+Math.min(m.T.n-1,Math.round(m.f)))*3, cx=MOT.rv[j]*(m.mir?-1:1)*HL, cz=MOT.rv[j+1]*HL, a=Math.hypot(cx,cz); if(a>.45&&v>.45&&!(m.ga&&m.ga.on)){ d=angDiff(Math.atan2(cx,cz),Math.atan2(lvx,lvz)); if(Math.abs(d)>2) d=0; d=clamp(d,-.8,.8)*smooth((v-.45)/.8); sc=clamp(v/(a*m.rate),.7,1.35); } }
    m.sc=m.sc||1; { const V_=m.fv||(m.fv={}); m.warp=tcFol(m.warp,V_.warp||0,d,12,kd); V_.warp=_tcFv; m.sc=tcFol(m.sc,V_.sc||0,sc,12,kd); V_.sc=_tcFv; } }
  if(Math.abs(m.warp)>.002){ const w=m.warp, t=(f,l)=>{ _qa1.setFromAxisAngle(_up,w*f); for(const i of l) Q[i].premultiply(_qa1); }; t(1,[0,14,15,16,17,18,19,20,21]); t(.65,[1]); t(.45,[2]); t(.3,[3,6,7,8,9,10,11,12,13]); t(.12,[4]); const x=hip.x, z=hip.z; hip.x=x*Math.cos(w)+z*Math.sin(w); hip.z=-x*Math.sin(w)+z*Math.cos(w); }
  motUpright(p,m,B,h,Q,kd); if(!p.ref) hdLegs(p,m,Q,kd);
  // ---- standing around in a live game he is ready to go: knees bent, feet apart, chest over the toes (the lower, the more he has to do with the ball)
  { const es=EASE.on&&m.g==='N'&&!p.ref&&motLive()&&!p.box&&!p.pb&&!p.screenSet, G=es?motEasy(p,m,kd):STANCE[p.ref||!motLive()?'I':p.box||p.pb?'B':p.screenSet?'S':m.g==='G'?'G':m.g==='D'?'D':'N'], on=mm&&!air&&st==='idle'&&!(p.fall>0); { const V_=m.fv||(m.fv={}); m.st=tcFol(m.st,V_.st||0,on?p.pb?1:1-smooth((v-.5)/1.9):0,on?8:13,kd); V_.st=_tcFv; } { const S=m.sG, V_=S.fv||(S.fv={}); S.y=tcFol(S.y,V_.y||0,G.y,7,kd); V_.y=_tcFv; S.a=tcFol(S.a,V_.a||0,G.a,7,kd); V_.a=_tcFv; S.w=tcFol(S.w,V_.w||0,G.w,7,kd); V_.w=_tcFv; } if(m.nt===undefined) m.nt=0; { const V_=m.fv||(m.fv={}); m.nt=tcFol(m.nt,V_.nt||0,es?1:0,7,kd); V_.nt=_tcFv; } const w=m.st, G2=m.sG;
    if(w>.004){ const u=_c1.set(0,1,0).applyQuaternion(Q[3]), n=clamp(m.nt,0,1), b=G2.a-Math.atan2(u.z,u.y), u2=n>.002?_c2.set(0,1,0).applyQuaternion(m.q[3]):u, b2=G2.a-Math.atan2(u2.z,u2.y), a=lerp(clamp(b,0,G2.a),clamp(b2*EASE.k,-.55,G2.a),n)*w, d=G2.y*HL-hip.y, y=lerp(Math.min(0,d),(G2.y-m.hip.y)*HL*EASE.k,n)*w; hip.y+=y; hip.z+=y*.42-Math.min(0,a)*EASE.fw*h*n; if(Math.abs(a)>.002) for(const [f,l] of _lean) for(const i of l) Q[i].premultiply(_qa1.setFromAxisAngle(S.X,a*f)); } else m.st=Math.max(0,w); }
  gaitSeat(p,m,h,HL,air,kd,Q,hip); gaitPike(p,m,h,air,kd,Q,hip); gaitTall(p,m,h,HL,air,kd,Q,hip); blkLegs(p,m,h,air,kd,Q,hip);
  motLane(p,m,h,c,s); { const to=motSoon(p,m,h); { const V_=m.fv||(m.fv={}); m.low=tcFol(m.low,V_.low||0,to,to>m.low?15:9,kd); V_.low=_tcFv; } const w=m.low; if(w>.004){ const u=_c1.set(0,1,0).applyQuaternion(Q[3]), a=clamp(1.12-Math.atan2(u.z,u.y),0,1.12)*w; hip.y+=Math.min(0,.62*HL-hip.y)*w; hip.z-=.07*h*w; for(const [f,l] of _lean) for(const i of l) Q[i].premultiply(_qa1.setFromAxisAngle(S.X,a*(i===0?.55:f))); } else m.low=Math.max(0,w); }   // down to a ball on the floor
  // ---- hanging from the rim is drawn by the game itself
  const wp=motRamp(m.wp,p.hang>0?1:0,.16,.24,kd), wl=motRamp(m.wl||(m.wl={w:0,v:0,T:0,t:1,D:0}),p.hang>0?1:0,.34,.30,kd), wu=motRamp(m.wu,st==='steal'?.75:0,.15,.28,kd);
  const G=motGaze(p,m,tp,yaw,kd), qP=S.qs[0], qC=S.qs[1], qH=S.qs[2], lx=P.chest.x-P.pel.x, ly=Math.max(.05*h,P.chest.y-P.pel.y), lz=P.chest.z-P.pel.z;
  qH.setFromUnitVectors(_up,_c1.set(lx*.25,ly,lz*.25).normalize()).multiply(_qa1.setFromEuler(S.eu.set(G.p,G.y+(m.ht?m.ht.h:0),0,'YXZ')));
  if(wp||wu>.01){ qC.setFromUnitVectors(_up,_c1.set(lx,ly,lz).normalize()).multiply(_qa1.setFromAxisAngle(_up,P.tw.x*.7)); qP.setFromUnitVectors(_up,_c1.set(lx*.4,ly,lz*.4).normalize()).multiply(_qa1.setFromAxisAngle(_up,P.tw.y));
    const w=Math.max(wp,wu); Q[0].slerp(qP,wp); Q[1].slerp(_qa1.copy(qP).slerp(qC,.35),w); Q[2].slerp(_qa1.copy(qP).slerp(qC,.7),w); Q[3].slerp(qC,w); for(const i of [6,10]) Q[i].slerp(qC,w); if(wp){ hip.x=lerp(hip.x,P.pel.x,wp); hip.z=lerp(hip.z,P.pel.z,wp); hip.y=lerp(hip.y,HL*.985+(P.pel.y-.5*h),wp); } }
  if(p.hang>0&&p.hg) dunkHold(p,m,B,h,Q,hip,px,py,pz,c,s,wp);
  // he lets go of the ring and falls like anything falls: from where he hung that takes a little longer than the rules give him
  if(p.hang>0){ const F=m.fl||(m.fl={H:0,t:0,T:0}); F.H=py+hip.y; F.t=0; F.v=Math.max(0,-p.vy); F.T=(Math.sqrt(F.v*F.v+19.62*Math.max(0,F.H-.95*HL))-F.v)/9.81; }
  else if(m.fl){ const F=m.fl; F.t+=kd; const y=F.H-(F.v+4.905*F.t)*F.t-hip.y; if(F.t<F.T+.12&&(y>0||py>0)&&!(p.fall>0)&&(st==='dunk'||st==='idle'||st==='move')){ R.g.position.y+=Math.max(0,y)-py; py=Math.max(0,y); air=py>.02; } else m.fl=null; }
  // ---- legs as captured
  const root=_c3.addVectors(off[14],off[18]).multiplyScalar(-.5*h).applyQuaternion(Q[0]).add(hip), ux=m.ux=v>.4?lvx/v:m.ux||0, uz=m.uz=v>.4?lvz/v:m.uz||0, kS=mm?m.sc-1:0; let need=0, n2=0, hard=0; if(!m.lkt) m.lkt=[1,1];
  const put=m.wx!==undefined&&(p.put||Math.hypot(px-m.wx,pz-m.wz)>.5); m.wx=px; m.wz=pz;   // he was put somewhere else: no step leads there
  for(let i=0;i<2;i++){ const L=_f[i], th=i?18:14, F=m.feet[i], sd=i?-1:1;
    L.hip.copy(off[th]).multiplyScalar(h).applyQuaternion(Q[0]).add(root); L.kn.copy(off[th+1]).multiplyScalar(h).applyQuaternion(Q[th]).add(L.hip); L.an.copy(off[th+2]).multiplyScalar(h).applyQuaternion(Q[th+1]).add(L.kn); L.q.copy(Q[th+2]); L.qt.copy(Q[th+3]); L.hn.set(1,0,0).applyQuaternion(Q[th]);
    { const a=Q[th+1].angleTo(L.q), l=motSoft(a,.95); if(a>l+1e-4){ _qa1.copy(L.q).invert().multiply(L.qt); L.q.copy(Q[th+1]).slerp(Q[th+2],l/a); L.qt.copy(L.q).multiply(_qa1); } }   // no captured foot is bent further than an ankle bends: otherwise it turns over on its way
    { const a=L.q.angleTo(L.qt), l=motSoft(a,.70); if(a>l+1e-4) L.qt.copy(_qa1.copy(L.q).slerp(L.qt,l/a)); }   // nor its toes further than toes bend
    L.pole.copy(L.hip).add(L.an).multiplyScalar(-.5).add(L.kn); { const f=_c1.set(0,0,1).applyQuaternion(Q[th]), a=L.pole.dot(f); L.pole.addScaledVector(f,.05*h+Math.max(0,-a)); }   // the knee points where the front of the thigh points, also when the leg is straight, and never backwards
    if(m.st>.004){ const e=m.sG.w*h-(L.an.x-hip.x)*sd; if(e>0) L.an.x+=sd*e*m.st; _qa1.setFromAxisAngle(_up,sd*.10*m.st); L.q.premultiply(_qa1); L.qt.premultiply(_qa1); } gaitWide(p,m,i,L,hip,h,kd); gaitHop(p,m,i,L,hip,h,kd);
    if(kS){ const d=((L.an.x-hip.x)*ux+(L.an.z-hip.z)*uz)*kS; L.an.x+=ux*d; L.an.z+=uz*d; }
    if(wl>.001){ const f=i?P.fR:P.fL; L.an.lerp(_c1.set(f.x,f.y+rest[th+2].y*h,f.z),wl); _qa1.setFromAxisAngle(_up,sd*.1).multiply(_qa2.setFromAxisAngle(S.X,p.fall>0?-.8:.6)); L.q.slerp(_qa1,wl); L.qt.slerp(_qa1,wl); L.pole.lerp(_c1.set(sd*.2,p.fall>0?1:.2,1),wl); }   // his legs swing down under him, they are heavier than the hands that grab the ring
    L.to.copy(off[th+3]).multiplyScalar(h).applyQuaternion(L.q).add(L.an);
    // the foot that carries him stays where it is on the floor; the rest of the time it follows the capture
    const gf=gaitFeet(m), gt=!!gf&&!air&&wp<.5; const con=gt?gf[i].st:F.hold||!air&&wp<.5&&(m.act||mm)&&motContact(m,i), wx=px+L.to.x*c+L.to.z*s, wz=pz-L.to.x*s+L.to.z*c, tele=F.ox!==undefined&&(put||Math.hypot(F.ox-wx,F.oz-wz)>1.1*h); if(tele||F.ox===undefined){ F.lock=false; F.ex=F.ez=0; F.k=1; F.ox=wx; F.oz=wz; F.cool=false; F.up=0; }
    if(tele||F.vx===undefined){ F.vx=F.vz=F.ex=F.ez=F.ux=F.uz=0; }
    if(!con) F.cool=false; const cvx=kd>0&&F.px!==undefined&&!tele?(wx-F.px)/kd:0, cvz=kd>0&&F.px!==undefined&&!tele?(wz-F.pz)/kd:0, fy=yaw+(gt?gaitDir(L.q,F.fl):angDiff(0,2*Math.atan2(L.q.y,L.q.w))); F.px=wx; F.pz=wz; F.cx=cvx; F.cz=cvz; F.cy=kd>0&&F.py!==undefined&&!tele?(L.to.y-F.py)/kd:0; F.py=L.to.y; let gy=0; if(gt&&F.gm!==gt&&gf[i].st&&m.gank&&m.gank[i].n) F.fl=Math.max(F.fl||0,1-smooth((Math.abs(_c1.set(0,0,1).applyQuaternion(m.gank[i].q).y)-.08)/.25)); if(gt||F.fl>.004&&!tele) gaitFlat(gt?gf[i]:_ffree,F,L,off[th+3],fy-yaw,put?1:kd); else F.fl=0; if(gt) gy=gaitFoot(p,m,i,L,F,rest[th+3].y*h,Math.max(m.hip.y,m.ga&&m.ga.on&&Math.max(m.ga.hy||0,m.ga.hc||0)||0)*HL-hip.y,kd,h); else {
    if(F.gm===true&&!F.lock&&!tele&&kd>0){ F.ex=F.ox-wx+cvx*kd; F.ez=F.oz-wz+cvz*kd; F.ux=clamp(F.vx-cvx,-8,8); F.uz=clamp(F.vz-cvz,-8,8); F.sl=p.state==='dunk'||p.state==='layup'?game.time:-9; }   // out of a planned step: the foot goes on from where it is
    // it lands where its own speed takes it, and leaves with the speed it has: what differs from the capture fades out
    if(con&&!F.lock&&(!F.cool||F.k>=1)&&Math.hypot(F.vx,F.vz)<2.8){ F.lock=true; F.lx=F.ox+F.vx/FOOT.y1; F.lz=F.oz+F.vz/FOOT.y1; touchFoot(p,F); F.ex=F.ox-F.lx; F.ez=F.oz-F.lz; F.ux=F.vx; F.uz=F.vz; F.yaw=fy+(F.tw||0); if(p===game.user&&v>1.2&&kd>0) sStep(Math.min(1,v/6),{x:F.lx,y:0,z:F.lz}); }
    else if(F.lock&&(!con||(e=>{ F.y=FOOT.y2; if(e>.15*h) return true; if(e>.055*h&&m.st>.6&&m.feet[1-i].lock&&game.time-(m.stT||0)>.35){ m.stT=game.time; F.y=10; return true; } return false; })(Math.hypot(wx-F.lx,wz-F.lz)))){ F.lock=false; F.cool=con; F.ex=F.ox-wx+cvx*kd; F.ez=F.oz-wz+cvz*kd; F.ux=F.vx-cvx; F.uz=F.vz-cvz; F.k=0; F.kT=con?(F.y<12?.32:.22):.17; F.up=con?Math.min(1,Math.hypot(F.ex,F.ez)/(.10*h)):0; }
    if(kd>0){ const y=F.lock?FOOT.y1:game.time-F.sl<.35?SLW:con?F.y||FOOT.y2:FOOT.y2, e=Math.exp(-y*kd), jx=F.ux+F.ex*y, jz=F.uz+F.ez*y; F.ex=e*(F.ex+jx*kd); F.ux=e*(F.ux-jx*y*kd); F.ez=e*(F.ez+jz*kd); F.uz=e*(F.uz-jz*y*kd); }
    if(!F.lock){ F.k=Math.min(1,(F.k??1)+kd/(F.kT||.17)); if(F.k>=1) F.up=0; }
    } const ox=gt?F.ox:(F.lock?F.lx:wx)+F.ex, oz=gt?F.oz:(F.lock?F.lz:wz)+F.ez; if(kd>0&&!gt){ F.vx=tele?0:(ox-F.ox)/kd; F.vz=tele?0:(oz-F.oz)/kd; const l=Math.hypot(F.vx,F.vz); if(!isFinite(l)) F.vx=F.vz=0; else if(l>14){ F.vx*=14/l; F.vz*=14/l; } } F.ox=ox; F.oz=oz;
    // a planted foot does not turn with the body until the body has turned a good way past it
    { const nw=F.tw===undefined||tele; if(nw){ F.tw=0; F.te=0; F.yaw=fy; } else if(F.gm!==gt){ F.tw=angDiff(fy,F.fy); if(F.fv) F.fv.tw=0; }   // out of the steps and back into them: the foot goes on from the way it points
      const t=gt?clamp(angDiff(fy,gf[i].yaw),-1.3,1.3):F.lock?clamp(angDiff(fy,F.yaw),-.55,.55):0; if(gt){ F.te=nw?0:F.gm!==gt?F.tw-t:F.te*Math.exp(-15*kd); F.tw=t+F.te; } else { const V_=F.fv||(F.fv={}); F.tw=tcFol(F.tw,V_.tw||0,t,15,kd); V_.tw=_tcFv; }
      if(!nw&&kd>0){ const d=angDiff(F.fy,fy+F.tw), l=20*kd; if(Math.abs(d)>l){ const e=Math.sign(d)*l-d; F.tw+=e; F.te+=e; } }   // and no foot turns round faster than a foot can
      F.fy=fy+F.tw; if(gt) F.yaw=F.fy; if(Math.abs(F.tw)>.003){ _qa1.setFromAxisAngle(_up,F.tw); L.q.premultiply(_qa1); L.qt.premultiply(_qa1); _qa1.setFromAxisAngle(_up,F.tw*.45); L.pole.applyQuaternion(_qa1); } }
    // height: the sole meets the floor
    const rt=rest[th+3].y*h; let ty=L.to.y; if(F.gm!==gt){ if(F.oy!==undefined){ m.yo[i]=F.oy-(gt?gy:ty); if(m.fv&&0) m.fv=null; } F.gm=gt; } if(gt){ ty=gy; { const V_=m.yo.fv||(m.yo.fv={}); m.yo[i]=tcFol(m.yo[i],V_[i]||0,0,30,kd); V_[i]=_tcFv; } ty+=m.yo[i]; if(F.oy!==undefined&&!put&&kd>0) ty=Math.min(ty,Math.max(F.oy,rt)+FUP*kd); F.ah=0; } else { const w=con?rt-ty:Math.max(0,rt*.96-ty); if(F.ah&&F.lock){ m.yo[i]+=F.ah; F.ah=0; } { const V_=m.yo.fv||(m.yo.fv={}); m.yo[i]=tcFol(m.yo[i],V_[i]||0,air?Math.max(0,rt*.9-py-ty):w,con?FOOT.yc:25,kd); V_[i]=_tcFv; } ty+=m.yo[i]; { const l=rt*.95-(air?py:0); if(ty<l){ m.yo[i]+=l-ty; ty=l; } } if(!F.lock&&F.up){ F.ah=.055*h*F.up*Math.sin(Math.PI*F.k)**2; ty+=F.ah; } else F.ah=0; }
    const dx=ox-px, dz=oz-pz; L.to.set(dx*c-dz*s,ty,dx*s+dz*c); if(kd>0) F.wy=F.oy!==undefined&&!tele?(ty-F.oy)/kd:0; F.oy=ty;
    L.an.copy(_c1.copy(off[th+3]).multiplyScalar(-h).applyQuaternion(L.q)).add(L.to);
    if(!air){ F.sn=F.ak=0; if(F.fv) F.fv.sn=0; if(gt&&gf[i].up&&!gf[i].st) gaitFold(p,L,F,kd,gf[i]); else F.sw=0; const hl=_c1.set(0,-rest[th+2].y*h,-.026*h).applyQuaternion(L.q).add(L.an).y; const cl=.002+(gt&&F.cl||0)*.8; if(hl<cl) L.an.y-=hl-cl; } else { gaitAir(p,m,i,L,h,F,kd); gaitFold(p,L,F,kd); dunkLeg(p,m,L,kd,i); if(st==='shoot'&&p.jumped) gaitJumper(p,L,(B.len[th+1]+B.len[th+2])*h,h,rest,py,i); } }
  m.up=air;
  // ---- weight: he leans into the change of speed
  gaitDrive(p,m,kd,Q,hip,c,s,mm,air); gaitBow(p,m,h,air,kd,Q,hip); gaitLow(p,m,h,hip,kd,air); flowSteady(p,m,Q,hip,h,kd,air);
  // ---- a pass: arms and chest from the captured pass over whatever the legs are doing
  { const o=m.pass||(m.pass={w:0,v:0,T:0,t:1,D:0}); let w=0; if(p.passW){ o.low=p.passW.low&&(p.passW.type==='lob'||p.passW.type==='oop'); o.one=p.passW.one??-1; o.k=MOT.byTag[o.low||o.one>=0?'chest':PASS_TAKE[p.passW.type]||'chest'][0]; o.f=o.k.o.rel-5*clamp(p.passW.T/p.passW.D,0,1); w=m.ball.ph===2?0:1; } else if(p.passAnim>0&&p.passDir&&!has){ if(!o.k) o.k=MOT.byTag.chest[0]; o.f=o.k.o.rel+(.34-p.passAnim)*30*1.05; w=p.passAnim>.17?1:0; } else if(o.k) o.f=Math.min(o.k.n-2,o.f+kd*24); motRamp(o,w,p.passW?Math.max(.05,Math.min(p.passW.D,p.passW.T)):PASS_WIND,.3,kd); if(o.wt===undefined) o.wt=0; { const V_=o.fv||(o.fv={}); o.wt=tcFol(o.wt,V_.wt||0,o.w,15,kd); V_.wt=_tcFv; }   // the arms are quick, the chest is heavier
    if((o.w>.002||o.wt>.004)&&o.k){ motSample(o.k,o.f,false,_ov,_ovh); const d=p.passDir||{x:0,z:1,y:0}, az=clamp(Math.atan2(d.x,Math.max(d.z,-.35)),-1.25,1.25), t=(f,l,k)=>{ _qa1.setFromAxisAngle(_up,az*f); if(k&&(d.y<0||o.low)) _qa1.multiply(_qa2.setFromAxisAngle(S.X,o.low?-.34:.38)); for(const i of l) Q[i].slerp(_qa2.copy(k&&o.one>=0?_qa3.setFromAxisAngle(_up,(o.one?-1:1)*Math.max((o.one?-1:1)*az,-.25)*f).multiply(_qa4.setFromAxisAngle(S.X,d.y<0||o.low?(o.low?-.34:.38):0)):_qa1).multiply(_ov[i]),i<4?o.wt*.75:o.w*(o.one>=0&&(i<10?0:1)!==o.one?.3:1)); }; t(.25,[1]); t(.45,[2]); t(.6,[3,6,10]); t(1,[7,8,9,11,12,13],true); } }
  motGesture(p,m,Q,kd); motAirBend(p,m,Q,kd); hdTrunk(p,m,Q,kd); blkTrunk(p,m,Q,kd);
  // ---- other people are solid: he leans on them, gives way, never goes through them
  const look=()=>{ Q[5].slerp(qH,Math.max(G.w,wp)); const a=Q[3].angleTo(Q[5]); if(a>NECK_MAX) Q[5].copy(_qa1.copy(Q[3]).slerp(Q[5],NECK_MAX/a)); Q[4].copy(Q[3]).slerp(Q[5],.5); };
  _qh5.copy(Q[3]).invert().multiply(Q[5]); look(); tcAround(p,c,s,px,py,pz); claLean(p,m,Q,h,kd,hip); touchUp(p,m,Q,kd,hip,off,h); touchTrunk(p,m,Q,hip,B,h,kd); claTakeUp(p,m,yaw,kd); hip.y-=m.cl.d; flowTrunk(p,m,Q,hip,px,pz,yaw,kd,put); bnTwist(p,m,Q,kd,put); claBend(p,m,Q,hip,h,kd); claRoll(p,m,Q,hip,h,air,kd);
  // ---- hips low enough for both feet to reach the floor
  pos[0].copy(_c3.addVectors(off[14],off[18]).multiplyScalar(-.5*h).applyQuaternion(Q[0])).add(hip);
  const rn=air||wp>.5?0:gaitRuns(m), wk=rn>0?rn*(1-smooth((m.ga.v-PSH.walk[0])/PSH.walk[1])):0, yd=rn>0?rn*Math.max(0,m.ga.yd||0)*HL:0;   // yd: so much lower the hips will be when the next foot comes down, without any sinking
  for(let i=0;i<2;i++){ const L=_f[i], th=i?18:14, gf=gaitFeet(m), g=gf&&!air&&wp<.5?gf[i]:null, mx=(B.len[th+1]+B.len[th+2])*h*(rn>0&&g?lerp(PSH.reach[0],PSH.reach[g.st?1:2],g.st?rn:wk):.972); _c1.copy(off[th]).multiplyScalar(h).applyQuaternion(Q[0]).add(pos[0]); if(g) gaitHeel(g,L,off[th+3],_c1.x,_c1.y-(wk>0&&m.dn?wk*PSH.sink*Math.min(m.dn.d,m.dn.f):0),_c1.z,mx,h,m.feet[i],kd,v,rn); const on=m.feet[i].lock||wp>.5, se=SEE*(1-.8*(m.ga&&m.ga.dk||0))*(1-PSH.see*rn), lt=on||!g||!m.ga||!m.ga.on?0:g.left||0, dh2=(_c1.x+lvx*lt-L.an.x)**2+(_c1.z+lvz*lt-L.an.z)**2, lim=L.an.y+Math.sqrt(Math.max(.01,mx*mx-dh2)), o=Math.max(0,_c1.y-lim); { const J=m.hj||(m.hj={y:[0,0],L:0,l:0,a:0,x:0}); J.y[i]=_c1.y; J.L=mx; J.l=off[th+3].z*h; J.a=rest[th+2].y*h; J.x=Math.abs(off[th].x)*h; } let ld=o; { const far=a=>Math.max(0,_c1.y-a.y-Math.sqrt(Math.max(.01,mx*mx-(_c1.x+lvx*se-a.x)**2-(_c1.z+lvz*se-a.z)**2))); let n=on?Math.max(o,far(L.an)):0; if(n>0&&rn>0&&g) n=lerp(n,Math.min(n,far(gaitRoll(L,off[th+3],h,m.feet[i]))),rn); (m.nd||(m.nd=[0,0]))[i]=n; } if(g&&!g.st&&g.rx!==undefined&&g.w>PRE){ const dx=g.rx, dz=g.rz, b=g.yaw-yaw, l=off[th+3].z*h, tx=dx*c-dz*s-Math.sin(b)*l-_c1.x, tz=dx*s+dz*c-Math.cos(b)*l-_c1.z; ld=Math.max(0,_c1.y-yd-rest[th+2].y*h-Math.sqrt(Math.max(.01,mx*mx-tx*tx-tz*tz))); n2=Math.max(n2,ld*smooth((g.w-PRE)/(POST-PRE))); }
    if(on){ let oc=o; if(wp<=.5){ if(kd>0) m.lkt[i]+=kd; oc=Math.min(o,lerp(1,.012*h,smooth((v-.8)/1.2)*smooth((-((L.an.x-_c1.x)*lvx+(L.an.z-_c1.z)*lvz)/Math.max(v,.1)/h-.10)/.12))); hard=Math.max(hard,oc-SFT*h*(1-smooth(m.lkt[i]/.12))); } else hard=Math.max(hard,o); need=Math.max(need,oc); }   // a foot left behind him lets go of the floor instead of pulling him down; one that has only just come down may still be a little above it
    else { m.lkt[i]=0; if(g&&!g.st) need=Math.max(need,(rn>0?lerp(o,Math.min(o,ld),rn):o)*smooth((g.w-.5)/.45)); } }   // for a foot that is about to land far out he goes down beforehand, not when it is there
  // running, his hips go up and down with the captured stride: a slow follower came late and threw them deeper than that
  { const R0=FLT.rise, J0=FLT.jerk; FLT.rise=lerp(R0,PSH.rise,rn); FLT.jerk=lerp(J0,PSH.jerk,rn); const d=flowUp(p,m,pos[0],py,need,n2,h,kd,put,hard); FLT.rise=R0; FLT.jerk=J0; m.hj.y[0]+=d; m.hj.y[1]+=d; const act=m.act==='jump'||m.act==='shoot'||m.act==='layup'||m.act==='dunk', push=(air||act)&&p.state!=='idle', gp=air?null:gaitFeet(m); for(let i=0;i<2;i++){ const F=m.feet[i]; F.hold=false; if(!air){ if(F.lock){ F.pt=game.time; F.ps=true; } else if(gp&&!gp[i].st||m.act!=='jump') F.ps=game.time-(F.pt??-9)<.12; } if(!(d<0&&push&&wp<.5&&F.ps)||gp&&!gp[i].st) continue; const L=_f[i], th=i?18:14, len=(B.len[th+1]+B.len[th+2])*h; let low=0; if(air||!F.lock){ low=Math.min(_c1.copy(off[th+3]).multiplyScalar(h).applyQuaternion(L.q).y-rest[th+3].y*h,_c1.set(0,-rest[th+2].y*h,-.026*h).applyQuaternion(L.q).y)+L.an.y+py; if(low>0) L.an.y-=Math.min(-d,low); }
      _c1.copy(off[th]).multiplyScalar(h).applyQuaternion(Q[0]).add(pos[0]); if(act) flowPush(L,off[th+3],_c1,len,h,smooth(-d/(PUSHL.d*h)),py,rest[th+3].y*h); F.hold=!!act&&!!m.fs&&m.fs.vy>.25&&low<=.004*h-d&&L.an.distanceTo(_c1)<PUSHL.go*len; }   // the legs are still pushing when the rules have him in the air: the feet he pushes off with stay on the floor until they are straight. A knee that is already on its way up is not pulled down. hold: and they stay where they are on it, however fast he is
    if(!air&&wp<.5) for(let i=0;i<2;i++) if(m.feet[i].lock){ const th=i?18:14; flowHeel(_f[i],off[th+3],_c1.copy(off[th]).multiplyScalar(h).applyQuaternion(Q[0]).add(pos[0]),(B.len[th+1]+B.len[th+2])*h*.985,h); } }
  const fk=i=>pos[i].copy(off[i]).multiplyScalar(h).applyQuaternion(Q[par[i]]).add(pos[par[i]]);
  fk(1); fk(2); fk(3); fk(4);
  // ---- head: the captured movement, with the eyes on the play
  { Q[5].copy(Q[3]).multiply(_qh5); look(); touchNeck(m,Q,h,kd); flowHead(p,m,Q,yaw,kd,put); claHead(m,Q); fk(5); if(window.__audit) p.audN=Q[3].angleTo(Q[5]); }
  // ---- arms
  { const gf=!air&&wp<.5?gaitFeet(m):null; if(gf){ const fs=rn>0?rn*gaitFast(m):0; for(let i=0;i<2;i++) if(!gf[i].st) gaitTuck(_f[i],_c1.copy(off[i?18:14]).multiplyScalar(h).applyQuaternion(Q[0]).add(pos[0]),B.len[i?19:15]*h,B.len[i?20:16]*h,rest[i?20:16].y*h-py,fs); } }
  { const gf=!air&&wp<.5?gaitFeet(m):null; for(let i=0;i<2;i++){ const t=i?21:17; gaitCalm(m,i,_f[i],off[t],h,rest[t].y*h,m.feet[i].lock&&!air,gf&&!gf[i].st?smooth((gf[i].w-.5)/.38):0,put,kd,px,py,pz,c,s); } }
  motOwn(pos,Q,h); lgLegs(m,pos,Q,off,par,B,h,kd); m.P5=pos[5]; m.Q5=Q[5]; m.P3=pos[3]; m.Q3=Q[3];
  const lay=st==='layup'?hdLay(p,m,h,B,Q,pos,has,kd,px,py,pz):null, hsD=p.ref||st==='dunk'||st==='layup'?null:hdShot(p,m,h,B,Q,pos,has,kd), gaD=p.ref?null:hdGather(p,m,h,B,Q,pos,has,kd), psD=p.ref||st==='dunk'||st==='layup'?null:hdPass(p,m,h,B,Q,pos,has,py,kd), rbD=p.ref?null:hdBoard(p,m,h,B,Q,pos,has,c,s,px,py,pz,kd), dk=st==='dunk'?motDunk(p,m,h,c,s,px,py,pz,has)||gaD||motReach(p,m,h,c,s,px,py,pz,kd):lay?lay:st==='layup'&&gaD?gaD:psD&&!hdLive(m)?psD:hsD?hsD:rbD?rbD:p.ref?motToss(p,m,h,c,s,px,py,pz,kd)||motReach(p,m,h,c,s,px,py,pz,kd):(game.jb||m.uh&&m.uh.w>0?motTip(p,m,h,c,s,px,py,pz,kd):null)||motReach(p,m,h,c,s,px,py,pz,kd); m.dk=dk; const TH=touchHands(p,m,h,pos,Q,kd,has); if(st!=='jump'&&st!=='oop') m.upS=0; else if(!m.upS){ const l=(b.x-px)*c-(b.z-pz)*s; m.upS=p.jumpKind==='block'&&p.bkS||(l>=0?1:-1); m.upX=clamp(l,-.3,.3); } const T=motArmsWanted(p,m,tp,P,has,h);
  for(let i=0;i<2;i++){ const sd=i?-1:1, cl=i?10:6, A=_arm[i], bw=i?m.bR:m.bL;
    fk(cl); fk(cl+1); const E=_c1.copy(off[cl+2]).multiplyScalar(h).applyQuaternion(Q[cl+1]).add(pos[cl+1]); A.W.copy(off[cl+3]).multiplyScalar(h).applyQuaternion(Q[cl+2]).add(E); A.hn.set(0,-sd,0).applyQuaternion(Q[cl+1]); A.rel.copy(motFore(cl,pos[cl+1],E,A.W,A.hn,B.len[cl+2]*B.len[cl+3]*h*h)).invert().multiply(Q[cl+3]); motFirm(p,m,A,sd);
    { const S0=pos[cl+1], fw=_c2.set(0,0,1).applyQuaternion(Q[3]), u=_c3.subVectors(E,S0), l=u.length(), b=Math.asin(clamp(-u.dot(fw)/l,-1,1)), b2=b>0?motSoft(b,1.12):b; if(b-b2>.004){ _mf3.crossVectors(u,fw); if(_mf3.lengthSq()>1e-8){ _qa1.setFromAxisAngle(_mf3.normalize(),b-b2); E.sub(S0).applyQuaternion(_qa1).add(S0); A.W.sub(S0).applyQuaternion(_qa1).add(S0); A.hn.applyQuaternion(_qa1); } } }   // an upper arm goes no further back than a shoulder lets it
    motBehind(pos[cl+1],E,A,Q[3],sd);
    if(!p.ref&&!p.gs&&!(p.state==='move'&&p.mv.cap)&&!(has&&(m.ball.ph===2?m.ball.c1===i||m.ball.guide===i:m.ball.hd===i||m.ball.mode===3&&!(m.hp&&m.hp.no===i&&p.passW)))) motSide(E,A.W,pos[3],Q[3],sd,h);
    motTrunkClear(E,pos[0],pos[3],h,.026*h); motTrunkClear(A.W,pos[0],pos[3],h,.020*h); A.pole.copy(pos[cl+1]).add(A.W).multiplyScalar(-.5).add(E); { const l=A.pole.length(); if(l<.02*h) A.pole.set(sd*.4,-.4,-.8); else A.pole.multiplyScalar(1/l); }
    { const X=motAim(p,m,i,Math.max(T[i],wp),tp,P,h,c,s,px,pz,kd), dw=dk?dk===_rcD&&!(m.rr[i].T>0)?dk.w[i]*(1-bw.w):dk.w[i]:0; if(bw.T!==T[i]){ const l=Math.hypot(X.palm.x-A.W.x,X.palm.y-A.W.y,X.palm.z-A.W.z)*1.9, u=T[i]>bw.T, q=X.src==='catch'||X.src==='up'||X.src==='lane'||st==='steal'; bw.Dn=u?X.src==='up'?clamp(motRound2(A.W,X.palm,pos[cl+1])*(p.jumpKind==='reb'?.22:.20),.16,.50):clamp(l/(q?8.5:6.5),q?.12:.18,.42):claTossed(p)?.16:air?clamp(l/3.4,.34,.70):clamp(l/5.2,.22,.6); } const w=Math.max(Math.min(1.03,motRamp(bw,T[i],bw.Dn||.24,bw.Dn||.34,kd)),wp,X.src==='up'&&m.upS*(i?-1:1)>0?blkUp(p):0); const sv=m.sv||(m.sv=Array.from({length:6},()=>({on:false,a:0,phi:0}))); if(TH&&TH.w[i]>.004&&w<.99&&dw<.99) motBusy(TH[i],sd,cl,A,TH.w[i],h,B,pos,Q,sv[i],kd); else sv[i].on=false; if(w>.004&&dw<.99) motBusy(X,sd,cl,A,w,h,B,pos,Q,sv[2+i],kd); else sv[2+i].on=false; if(dw>.01) motBusy(dk[i],sd,cl,A,dw,h,B,pos,Q,sv[4+i],kd); else sv[4+i].on=false; }
    if(m.act==='shoot'&&m.T&&m.T.tag==='pull'&&!dk){ const f=m.f-m.T.o.rel, k1=smooth((f+16)/10), k2=smooth((f+5)/5), k=1-smooth((f-2)/14); A.W.y+=(.03*k1+.12*k2)*h*k; A.W.z-=(.11*smooth((f+9)/7)+.06*k2)*h*k; A.W.x+=(m.mir?-1:1)*.085*h*smooth((f+13)/8)*k; }
    if(p.bkH) blkKnock(p,A,i,pos[cl+1],h,c,s); motCalm(m.ca[i],A,pos[3],Q[3],kd,h,Math.max(blkFirm(p,m,i),dk?dk.w[i]:0)); _ez[0].copy(A.W); _ez[1].copy(A.pole).normalize(); touchArm(A,i,cl,B,h,pos,has&&(p.catchT>0||m.ball.hd===i||m.ball.ph===2&&m.ball.c1===i||m.ball.mode===3||m.ball.mode===5),TH&&TH.w[i]>.5&&TH.on[i],m,kd); { const z=blkPass(p,m,i); if(z>0) A.W.lerp(_ez[0],z); }
    { const l=lgOut(A.W.x,A.W.y,A.W.z,h,.026*h,sd*.9,.3), Z=m.lgw||(m.lgw=[{x:0,z:0},{x:0,z:0}]); { const V_=Z[i].fv||(Z[i].fv={}); Z[i].x=tcFol(Z[i].x,V_.x||0,l.x,20,kd); V_.x=_tcFv; Z[i].z=tcFol(Z[i].z,V_.z||0,l.z,20,kd); V_.z=_tcFv; } if(!(p.fall>0)){ A.W.x+=Z[i].x; A.W.z+=Z[i].z; } }   // a wrist does not swing through a thigh
    motRound(m.rd||(m.rd=[0,1].map(()=>({on:false,u:0,w:0}))),i,sd,A,pos,h,kd); if(!(p.fall>0)) motOut(m,A,i,sd,cl,B,h,pos,has&&(p.catchT>0||m.ball.hd===i||m.ball.ph===2&&m.ball.c1===i||m.ball.mode===3||m.ball.mode===5),kd); motEase((m.ez||(m.ez=[0,1].map(()=>({on:false,d:new THREE.Vector3(),p:new THREE.Vector3(),c:new THREE.Vector3()}))))[i],A,kd); motLoose(m,A,i,sd,1-Math.max(TH?TH.w[i]*.75:0,bw.w*.9,dk?dk.w[i]:0),v,mm&&(m.g==='G'||m.g==='D'),kd); motSnap(p,m,A,i,cl,sd,h,B,pos,Q,kd); if(dk&&dk[i].firm&&dk.w[i]>.01) motStiff(A,sd,Math.min(1,dk.w[i]*3)*dk[i].firm); motArm(cl,sd,A,null,h,B,pos,Q); motPalm(A,cl,sd,h,B,pos,Q); motKeep(m,i,A,Q,cl,kd); (m.pq||(m.pq=[new THREE.Vector3(),new THREE.Vector3()]))[i].copy(A.palm); m.lo[i].z.set(0,0,1).applyQuaternion(Q[cl+3]); m.lo[i].n.copy(A.nor); }
  // ---- the ball
  motFront(p,m,has,kd); const fg=motBall(p,m,kd,h,HL,B,pos,Q,c,s,px,py,pz,has); if(TH) for(let i=0;i<2;i++) if(TH.w[i]>.35&&TH.hand[i]&&fg[i]!=='ball') fg[i]=TH.hand[i]; if(!(p.fall>0)) for(let i=0;i<2;i++) lgArm(p,m,i,_arm[i],has&&m.ball.ph===1&&m.ball.hd===i||has&&m.ball.mode===3,h,B,pos,Q,kd);
  if(put&&m.silk) for(const K of m.silk) K.on=false;   // put somewhere else he stands there with his arms
  { const o=m.ball, G=_s4.set(0,0,0), own=[0,1].map(i=>!has?0:o.dr?(o.ph===1&&o.hd===i?1:o.ph===2&&o.guide===i?-1:0):o.mode===3||o.mode===i+1?2:0), n=(own[0]>0)+(own[1]>0), V=p.vb, wt=own.map((u,i)=>{ if(!(u>0)) return 0; if(n<2||!V) return 1; const q=_arm[i].palm, d=Math.max(0,Math.hypot(q.x-V.x,q.y-V.y,q.z-V.z)-BALL_R)/(.03*h); return Math.exp(-d*d)+1e-4; }), two=n===2&&m.silk&&m.silk[0].on&&m.silk[1].on; if(two) for(let i=0;i<2;i++){ const K=m.silk[i]; if(K.u===undefined||!m.silkT) K.u=wt[i]; else K.u+=(wt[i]-K.u)*(1-Math.exp(-15*kd)); wt[i]=K.u; } m.silkT=two; const ws=wt[0]+wt[1]||1, on=n===2?Math.min(1,ws*1.8):1;   // the arms are smoothed last, and the ball goes with the hands that hold it (wt: a second hand that is still on its way does not drag it along, and when it is there it takes its share bit by bit; on: two hands that are both still on their way to it do not pull it either: at the end of a dribble it jumped half a metre with them)
    const sh=n===2?_silkS:null; if(!sh&&m.silk) for(const K of m.silk) if(K.b){ K.b=0; if(K.fv) K.fv.b=0; } for(let i=0;i<2;i++){ const A=_arm[i], x=A.palm.x, y=A.palm.y, z=A.palm.z; if(sh) sh[i].set(0,0,0); if(motSilk(p,m,i,A,own[i],h,B,pos,Q,kd)){ if(o.dr&&m.rc) m.rc[i].ha.copy(A.palm); if(own[i]>0){ const u=wt[i]/ws*on, dx=A.palm.x-x, dy=A.palm.y-y, dz=A.palm.z-z; if(sh) sh[i].set(dx,dy,dz); G.x+=dx*u; G.y+=dy*u; G.z+=dz*u; } } }
    if(sh&&V) for(let i=0;i<2;i++){ const A=_arm[i], cl=i?10:6, K=m.silk[i]; if(K.b===undefined) K.b=0; { const V_=K.fv||(K.fv={}); K.b=tcFol(K.b,V_.b||0,own[i]===2?wt[i]:0,18,kd); V_.b=_tcFv; } const d=_s3.copy(G).sub(sh[i]).multiplyScalar(K.b); if(own[i]===2){ const x=A.palm.x+d.x-V.x-G.x, y=A.palm.y+d.y-V.y-G.y, z=A.palm.z+d.z-V.z-G.z, l=Math.hypot(x,y,z), g=BALL_R*.985-l; if(g>.004&&l>.01){ d.x+=x/l*g; d.y+=y/l*g; d.z+=z/l*g; } } if(d.lengthSq()<4e-6) continue; A.W.add(d); motArm(cl,i?-1:1,A,true,h,B,pos,Q); motPalm(A,cl,i?-1:1,h,B,pos,Q); K.w.copy(pos[cl+3]); K.e.copy(pos[cl+2]); }   // held in both hands, ball and hands are one piece; and a hand that comes to the ball stops on its skin, it does not sink into it
    if(n&&p.vb&&(G.x||G.y||G.z)){ p.vb.x+=G.x; p.vb.y=Math.max(BALL_R-py,p.vb.y+G.y); p.vb.z+=G.z; if(own[0]===1||own[1]===1){ o.x=p.vb.x; o.y=p.vb.y; o.z=p.vb.z; if(kd>0){ o.vx=(o.vx||0)+G.x/kd; o.vy=(o.vy||0)+G.y/kd; o.vz=(o.vz||0)+G.z/kd; } } } }
  if(kd>0) for(let i=0;i<2;i++) touchLast(p,m,i,_arm[i],i?10:6,i?-1:1,B,h,pos,Q,kd);
  for(const K of m.sw){ K.a.copy(K.a1); K.e.copy(K.e1); K.w.copy(K.w1); for(let j=0;j<4;j++) K.s[j]=K.n[j]; K.ok=true; }
  // ---- legs: hips and feet are placed, bend the knees
  if(m.kv===undefined) m.kv=0; { const V_=m.fv||(m.fv={}); m.kv=tcFol(m.kv,V_.kv||0,(m.act==='shoot'||m.act==='load'||m.act==='jump'||p.landT>0)&&!(p.fall>0)?1:0,14,kd); V_.kv=_tcFv; }
  for(let i=0;i<2;i++){ const L=_f[i], th=i?18:14; fk(th); const L1=B.len[th+1]*h, L2=B.len[th+2]*h; { const l=L.pole.length(); if(l<.004*h) L.pole.set((i?-1:1)*.1,0,1).applyQuaternion(Q[0]); else L.pole.multiplyScalar(1/l); }
    { const d=_c1.subVectors(L.an,pos[th]), l=d.length(), gs=wk>0?wk*smooth(m.feet[i].fl||0):0, da=lerp(lerp(.95,PSH.knee[0],wk),PSH.stand[0],gs)*(L1+L2), ds=lerp(lerp(.045,PSH.knee[1],wk),PSH.stand[1],gs)*(L1+L2); if(l>da) L.an.copy(pos[th]).addScaledVector(d,(da+ds*(1-Math.exp(-(l-da)/ds)))/l); }   // a knee straightens softly, it never snaps
    touchLeg(L,i,pos[th],L1,L2,h,m,kd); if(wp<.5){ const d=_c1.subVectors(L.an,pos[th]).normalize(), f=_c2.crossVectors(d,L.hn), l=f.length(); if(l>.1){ f.multiplyScalar(1/l); const a=L.pole.dot(f), u=L.pole.dot(d)/(L.pole.length()||1); L.pole.addScaledVector(f,(Math.sqrt(a*a+.04)-a)/2+1-smooth(Math.sqrt(Math.max(0,1-u*u))/.6)); } }   // a leg that was folded in the capture and is long here: its knee still bends to the front of the thigh
    if(m.kv>.004){ const f=_c1.set(0,0,1).applyQuaternion(L.q), n=Math.hypot(f.x,f.z); if(n>.2){ const sg=(i?-1:1)/n, x=f.z*sg, z=-f.x*sg, a=L.pole.x*x+L.pole.z*z+.02*L.pole.length(), d=(Math.sqrt(a*a+.004)-a)/2*m.kv; L.pole.x+=x*d; L.pole.z+=z*d; } }   // with both feet planted for a jump the knees go out over the toes, they do not fall in towards each other
    { const K=(m.kp||(m.kp=[0,1].map(()=>({t:-1,d:new THREE.Vector3()}))))[i], d=_c1.subVectors(L.an,pos[th]).normalize(); L.pole.addScaledVector(d,-L.pole.dot(d)); const l=L.pole.length();   // the knee turns fast, but it turns: it is never on the other side of the leg in the next picture
      if(l>1e-4){ L.pole.multiplyScalar(1/l); if(!put&&game.time-K.t<.1&&K.t<=game.time){ const o=_c2.copy(K.d).addScaledVector(d,-K.d.dot(d)), n=o.length(); if(n>.05){ o.multiplyScalar(1/n); const a=Math.acos(clamp(o.dot(L.pole),-1,1)), mx=16*kd; if(a>mx+1e-4&&a<3.05) motSlerp(o,L.pole,mx/a,L.pole); } } K.d.copy(L.pole); K.t=game.time; } }
    const gw=gaitFeet(m), k=gaitKnee(m,i,pos[th],L,ik(pos[th],L.an,L1,L2,L.pole),L1,L2,gw&&!air&&!gw[i].st?gw[i].w:0,put,kd,px,py,pz,c,s); pos[th+1].set(k.B.x,k.B.y,k.B.z); pos[th+2].set(k.C.x,k.C.y,k.C.z);
    const ua=_c1.subVectors(pos[th+1],pos[th]), fo=_c2.subVectors(pos[th+2],pos[th+1]), hn=_c3.crossVectors(L.pole,_ex.subVectors(pos[th+2],pos[th])), sn=hn.length()/(_ex.length()||1), w=smooth(sn/.12); if(sn>1e-5) hn.multiplyScalar(w/hn.length()); hn.addScaledVector(L.hn,1-w); if(hn.lengthSq()<1e-6) hn.set(1,0,0);   // the hinge of the knee: always the one the knee was bent with, also when the leg is nearly straight. The side the capture had it on may be another one: then thigh and shin would turn over for a picture
    aimQ(Q[th],th,ua,hn); aimQ(Q[th+1],th+1,fo,hn); Q[th+2].copy(L.q); Q[th+3].copy(L.qt); { const a=Q[th+1].angleTo(L.q), m2=motSoft(a,1.08); if(a>m2+1e-4){ Q[th+2].copy(Q[th+1]).slerp(L.q,m2/a); Q[th+3].copy(L.q).invert().multiply(L.qt).premultiply(Q[th+2]); } }
    { const k=(m.tq||(m.tq=[0,1].map(()=>new THREE.Quaternion(0,0,0,0))))[i], r=_qa1.copy(Q[th+2]).invert().multiply(Q[th+3]); if(!put&&k.lengthSq()>.5){ const a=k.angleTo(r), mx=14*kd; if(a>mx+1e-4){ _qa2.copy(r); r.copy(k).slerp(_qa2,mx/a); Q[th+3].copy(Q[th+2]).multiply(r); } } k.copy(r); }   // toes bend, they do not snap
    gaitAnkle(m,i,gw&&!air&&!gw[i].st?gw[i].w:undefined,Q,put,kd); gaitClear(m,i,gw&&!air?(gw[i].st?2:gw[i].w):undefined,pos,Q,off,rest,h,py,put,kd); fk(th+3); }
  const kf=dt>0?ex(14):1; if(p.gs&&p.gs.hand&&!has) for(let i=0;i<2;i++) fg[i]=p.gs.hand[i]||fg[i]; if(p.rc&&!has) for(let i=0;i<2;i++) if(p.rc[i]&&p.rc[i].hand) fg[i]=p.rc[i].hand;
  // a hand turns fast, but it turns: what it has to do may ask for the other way round from one picture to the next
  for(let i=0;i<2;i++){ const cl=i?10:6, k=(m.hq||(m.hq=[0,1].map(()=>new THREE.Quaternion(0,0,0,0))))[i], r=_qa1.copy(Q[cl+2]).invert().multiply(Q[cl+3]); if(!put&&k.lengthSq()>.5){ const a=k.angleTo(r), mx=30*kd; if(a>mx+1e-4){ _qa2.copy(r); r.copy(k).slerp(_qa2,mx/a); Q[cl+3].copy(Q[cl+2]).multiply(r); } } k.copy(r); }
  for(let i=0;i<2;i++) humFingers(R,i,fg[i],kf,hdOf(_arm[i].rel,i?-1:1,_hd).e,p.num); tcKeep(p,pos,Q,kd); humSolve(p,R,pos,Q,kd); humCloth(p,R,kd); humFace(p,R,kd); { const y=pos[5].y+(1-B.rest[5].y)*h; p.hy=p.hy===undefined||kd>.2?y:p.hy+(y-p.hy)*ex(7); }   // hy: where the top of his head is, for what the display hangs over it
}
const _ffree={st:false};   // a foot that has no plan: a sole that lay flat lets go of the floor bit by bit
const _ex=new THREE.Vector3(), _en=new THREE.Vector3(), _pp=[new THREE.Vector3(),new THREE.Vector3()], _X=[{},{}], _dk=[0,1].map(()=>({palm:{x:0,y:0,z:0},pole:{x:0,y:0,z:0},n:{x:0,y:0,z:0}})); _dk.w=[0,0];
// the dunk: ball up with both hands, over the head, down through the ring; then he holds on to it. Straight from the clock of the game, nothing lags behind the ball
// The points the ball passes on its way: [share of the time in the air, side (towards the hand that has it), height, front (in body heights), the way the palm looks, the way the elbow points].
// A dunk ends at the ring, wherever that is just then; a lay-up ends with the arm stretched.
const DKP={
  one:[[0,.08,.92,.17,-.35,.25,.5,.9,-.35,-.2],[.40,.14,1.12,.03,-.15,.45,.80,.9,0,.35],[.70,.13,1.235,-.10,0,.55,.83,.75,.25,.65]],
  two:[[0,0,.92,.17,0,.25,.5,.9,-.35,-.2],[.40,0,1.13,.05,0,.45,.85,.9,0,.4],[.70,0,1.22,-.12,0,.45,.85,.8,.2,.6]],
  toma:[[0,.07,.88,.17,-.35,.25,.5,.9,-.35,-.2],[.34,.14,1.10,.06,-.15,.40,.80,.8,.1,.5],[.64,.15,1.10,-.17,-.05,.35,.93,.45,.45,.75],[.85,.13,1.235,.01,0,.25,.97,.6,.3,.7]],
  pump:[[0,0,.92,.18,0,.25,.5,.9,-.35,-.2],[.22,0,1.10,.10,0,.45,.6,.9,-.1,.2],[.46,0,.89,.17,0,.30,.6,.9,-.45,-.1],[.80,0,1.22,-.05,0,.45,.85,.8,.2,.6]],
  wind:[[-.22,.05,.52,.19,-.5,.3,.7,.7,-.5,-.4],[-.02,.17,.46,.12,-.35,.15,.92,.5,-.2,-.8],[.12,.27,.50,-.10,-.3,.15,.94,.5,-.1,-.8],[.26,.32,.66,-.20,-.3,.40,.86,.6,-.2,-.7],[.44,.34,.92,-.20,-.4,.55,.70,.8,-.3,-.5],[.62,.25,1.14,-.15,-.1,.45,.88,.9,.1,.2],[.80,.14,1.235,-.04,0,.40,.90,.7,.25,.6]],   // the whole circle: past the hip, back, up and over; it begins while he still has a foot on the floor
  rev:[[0,0,.92,.18,0,.25,.5,.9,-.35,-.2],[.46,0,1.10,.15,0,.6,.5,.8,-.1,.4],[.74,0,1.225,.06,0,.45,.3,.8,.1,.6]],
  oop2:[[.60,0,1.27,.09,0,.30,.85,.85,.1,.45],[.82,0,1.25,-.07,0,.45,.85,.8,.2,.6]], oop1:[[.60,.04,1.27,.09,0,.45,.83,.8,.15,.5],[.82,.11,1.25,-.07,0,.55,.83,.75,.25,.65]] };   // an alley-oop: caught at the top, drawn back over the head, and down
for(const k in DKP) DKP[k].t=DKP[k].m=1;
const DKB={ one:[[0,0,0],[.62,-.17,.22],[1,.26,-.16]], two:[[0,0,0],[.62,-.22,0],[1,.32,0]], toma:[[0,0,0],[.64,-.24,.28],[1,.34,-.18]], pump:[[0,0,0],[.24,-.10,0],[.46,.14,0],[.76,-.16,0],[1,.30,0]], wind:[[0,.08,.08],[.25,.12,.26],[.50,-.06,.42],[.72,-.18,.20],[1,.28,-.16]], rev:[[0,0,0],[.5,.08,0],[1,-.34,0]] };   // the trunk with it: share of the flight, bend forward, turn towards the arm. He opens like a bow and folds together with the blow
const DKL={ one:[[0,0],[.60,.26],[1,-.22]], two:[[0,0],[.60,.42],[1,-.20]], toma:[[0,0],[.64,.36],[1,-.28]], pump:[[0,0],[.40,-.10],[.76,.30],[1,-.22]], wind:[[0,0],[.60,.24],[1,-.24]], rev:[[0,0],[.5,-.10],[1,.20]] };   // and the legs against it: back (radians) while he opens, forward as he strikes
const LYP={   // K: places of the ball on the way up, the way the palm that finishes looks and the elbow (the first place is where the ball really is). two: until when both hands are on the ball; sw: the other hand finishes than the one that set out to; und: it rolls off the finger tips, the palm up; hold: how long the hand stays up there
  std:{two:.46,hold:.12,K:[[0,.09,.92,.20,-.3,.4,.6,.75,-.5,-.1],[.46,.105,1.0,.215,-.10,.66,.66,.72,-.5,.2],[1,.070,1.22,.170,0,.84,.54,.55,-.45,.45]],B:[[0,0,0],[1,-.05,-.12]]},
  power:{two:.60,hold:.10,K:[[0,.05,.95,.22,-.3,.4,.6,.8,-.4,-.1],[.50,.050,1.0,.220,-.10,.62,.70,.8,-.4,.2],[1,.055,1.24,.175,0,.80,.60,.6,-.45,.45]],B:[[0,0,0],[.4,.05,0],[1,-.05,-.05]]},
  float:{two:.20,hold:.20,K:[[0,.07,.95,.18,-.5,.35,.6,.7,-.6,-.1],[.50,.10,.90,.150,-.15,.75,.6,.6,-.6,.25],[1,.075,1.11,.205,0,.80,.60,.5,-.55,.45]],B:[[0,0,0],[1,-.05,-.05]]},   // the floater: pushed up from beside the head, well before the arm is long
  roll:{two:.30,und:1,hold:.16,K:[[0,.07,.98,.17,-.5,.35,.6,.8,-.5,-.1],[.45,.115,1.0,.225,-.2,.75,.5,.7,-.5,.2],[1,.06,1.24,.180,0,.98,.12,.6,-.35,.4]],B:[[0,0,0],[1,-.05,-.12]]},
  clutch:{two:.72,sw:1,hold:.10,K:[[0,.10,.88,.17,-.3,.3,.6,.9,-.4,-.1],[.25,.085,.90,.20,-.2,.4,.7,.9,-.2,.2],[.52,-.05,.80,.21,.2,.4,.6,.9,-.5,-.1],[1,-.11,1.20,.15,.05,.9,.35,.7,-.4,.3]],B:[[0,0,0],[.27,-.06,-.05],[.60,.12,.10],[1,-.04,.16]]},   // up with it, down again past the hand in the way, and up on the other side
  rev:{two:.25,hold:.12,K:[[0,.08,.95,.17,-.4,.3,.6,.8,-.5,-.1],[.45,.16,1.02,.08,-.2,.75,.4,.8,-.4,.2],[1,.10,1.24,-.06,-.10,.90,-.35,.6,-.1,.7]],B:[[0,0,0],[1,-.20,.10]]} };
const _pk=[0,0,0,0,0,0,0,0,0], _pb=[0,0];
function motPath(K,E,k,o){   // place, palm and elbow at time k: a smooth curve through the points; E: the end that moves, with the way the ball goes through it; K.m: it does not swing out past a point it turns round at
  const n=K.length+(E?1:0), at=i=>i<K.length?K[i]:E; let j=0; while(j<n-2&&k>=at(j+1)[0]) j++; const a=at(j), b=at(j+1), D=b[0]-a[0], u=clamp((k-a[0])/D,0,1), u2=u*u, u3=u2*u;
  const tan=(i,c)=>{ if(i===n-1) return c<4?E?E[c+9]:K.v1?K.v1[c-1]:0:0; if(i===0&&c>3) return 0; if(i===0&&K.v0) return K.v0[c-1]; const e=at(Math.max(0,i-1)), q=at(i+1); if(K.t&&i){ const b=at(i), x=b[0]-e[0], y=q[0]-b[0], d1=(b[c]-e[c])/x, d2=(q[c]-b[c])/y, t=(d1*y+d2*x)/(x+y); return !K.m?t:d1*d2<=0?0:Math.sign(t)*Math.min(Math.abs(t),2.6*Math.min(Math.abs(d1),Math.abs(d2))); } return (q[c]-e[c])/(q[0]-e[0])*(i?1:.7); };
  for(let c=1;c<10;c++) o[c-1]=(2*u3-3*u2+1)*a[c]+(u3-2*u2+u)*D*tan(j,c)+(3*u2-2*u3)*b[c]+(u3-u2)*D*tan(j+1,c); return o;
}
function motBend(B,k,o){ let j=0; while(j<B.length-2&&k>=B[j+1][0]) j++; const a=B[j], b=B[j+1], u=smooth((k-a[0])/(b[0]-a[0])); o[0]=lerp(a[1],b[1],u); o[1]=lerp(a[2],b[2],u); return o; }
function motAirBend(p,m,Q,dt){   // the trunk works with the arm while he is in the air
  let B=null, k=1, sd=1, fd=1, quick=24; if((p.state==='dunk'&&p.jumped)||p.hang>0){ B=DKB[p.dk]||DKB.one; k=p.released?1:clamp((p.t-(p.dkT||0))/(p.dkF||.3),0,1); sd=p.dkTwo?0:p.dkHand===0?1:-1; fd=1-smooth((p.t-(p.relAtT||0)-.10)/.24)*(p.released?1:0); quick=k>.5?36:24; if(p.released&&!(p.hang>0)) B=null; } else if(p.state==='layup'&&p.jumped&&p.lay&&LYP[p.lay.k]&&(!p.released||p.t-p.relAtT<.2)){ B=LYP[p.lay.k].B; k=clamp((p.t-p.lay.jt)/p.lay.rel,0,1); sd=p.lay.hand; }
  if(B) motBend(B,k,_pb); else _pb[0]=_pb[1]=0; m.bA=m.bA||0; m.bW=m.bW||0; { const V_=m.fv||(m.fv={}); m.bA=tcFol(m.bA,V_.bA||0,_pb[0]*fd,B?quick:9,dt); V_.bA=_tcFv; m.bW=tcFol(m.bW,V_.bW||0,_pb[1]*fd*-sd,B?quick:9,dt); V_.bW=_tcFv; }
  if(Math.abs(m.bA)>.002) for(const [f,l] of _lean) for(const i of l) Q[i].premultiply(_qa1.setFromAxisAngle(S_X,m.bA*f)); if(Math.abs(m.bW)>.002) for(const [f,l] of _wind) for(const i of l) Q[i].premultiply(_qa1.setFromAxisAngle(_up,m.bW*f));
}
function dunkHold(p,m,B,h,Q,hip,px,py,pz,c,s,w){   // he hangs from his hands: when his arms are long the body is where they leave it, a little higher or lower than the rules have him
  const off=B.off, dx=p.hg.x-px, dz=p.hg.z-pz, gx=dx*c-dz*s, gz=dx*s+dz*c, gy=RIM.y+.012-ringDrop(p.hg.z)-py, R=((B.len[8]+B.len[9])*.965+B.hand*.42)*h, v=_c1, u=_c2; let up=0;
  for(let i=0;i<2;i++){ if(!p.dkTwo&&i!==(p.dkHand===0?0:1)) continue; const cl=i?10:6; v.addVectors(off[14],off[18]).multiplyScalar(-.5).applyQuaternion(Q[0]); for(const [j,k] of [[1,0],[2,1],[3,2],[cl,3]]) v.add(u.copy(off[j]).applyQuaternion(Q[k])); v.add(u.copy(off[cl+1]).applyQuaternion(Q[cl])); v.y+=.036; v.multiplyScalar(h).add(hip); const a=gx-v.x+(p.dkTwo?(i?-1:1)*.13:0), b=gz-v.z; up=Math.max(up,gy-v.y-Math.sqrt(Math.max(.05,R*R-a*a-b*b))); }
  hip.y+=clamp(up,0,.40)*smooth(w/.5);
}
const _dkl=[0,0];
function dunkLeg(p,m,L,dt,i){   // while the arms go back the legs go back too, he is a bow; as he strikes they come forward: he folds together round the ball
  if(!i){ let to=0, on=p.state==='dunk'&&p.jumped&&!p.released; if(on) to=motBend(DKL[p.dk]||DKL.one,clamp((p.t-(p.dkT||0))/(p.dkF||.3),0,1),_dkl)[0]; m.dkG=m.dkG||0; { const V_=m.fv||(m.fv={}); m.dkG=tcFol(m.dkG,V_.dkG||0,to,on?26:12,dt); V_.dkG=_tcFv; } } if(Math.abs(m.dkG)<.003) return;
  _qa1.setFromAxisAngle(S_X,m.dkG); for(const v of [L.kn,L.an]) v.sub(L.hip).applyQuaternion(_qa1).add(L.hip); L.q.premultiply(_qa1); L.qt.premultiply(_qa1); L.hn.applyQuaternion(_qa1); L.pole.applyQuaternion(_qa1);
}
const S_X=new THREE.Vector3(1,0,0), _wind=[[.35,[1]],[.7,[2]],[1,[3,6,7,8,9,10,11,12,13]],[.3,[4]]];
function motDunk(p,m,h,c,s,px,py,pz,has){
  const D=_dk, jt=p.dkT||.08, tf=p.dkF||.3, two=p.dkTwo, hd=two?1:p.dkHand===0?0:1, sd=hd?-1:1, dx=RIM.x-px, dz=RIM.z-pz, rx=dx*c-dz*s, rz=dx*s+dz*c, rh=Math.hypot(rx,rz)||1, fx=rx/rh, fz=rz/rh, set=(o,x,y,z)=>{ o.x=x; o.y=y; o.z=z; }; D.two=two; D.lay=false; D.w[0]=D.w[1]=0;
  const pre=p.dk==='wind'?.11:0; if(!p.jumped&&!(pre&&p.t>jt-pre)) return null; const k=clamp((p.t-jt)/tf,-pre/tf,1);
  if(has){ const r=Math.min(rh,.62)/h, E=_pe, q=tf/h; E[1]=sd*fx*r; E[2]=Math.min(RIM.y+DUNK.at-py,1.27*h)/h; E[3]=fz*r; E[4]=sd*fx*.86-(two?0:.05); E[5]=-.5; E[6]=fz*.86; E[7]=.8; E[8]=.15; E[9]=fz<0?.75:.6; E[10]=sd*fx*1.8*q; E[11]=-DUNK.down*q; E[12]=fz*1.8*q;
    const o=motPath(p.dkOop?two?DKP.oop2:DKP.oop1:DKP[p.dk]||(two?DKP.two:DKP.one),E,k,_pk), v=smooth(clamp((k-.7)/.3,0,1)), x=sd*o[0]*h, y=o[1]*h, z=o[2]*h, R=BALL_R*.99;
    for(let i=0;i<2;i++){ const q=D[i], si=i?-1:1; let ax=two?-si*lerp(.95,.75,v):sd*o[3], ay=two?o[4]*.6:o[4], az=two?o[5]*.6:o[5]; const l=Math.hypot(ax,ay,az)||1; ax/=l; ay/=l; az/=l; set(q.n,ax,ay,az); set(q.palm,x-ax*R,y-ay*R,z-az*R); set(q.pole,si*o[6],o[7],o[8]); }
    const on=smooth(clamp((k+pre/tf)/(pre?.17:.40),0,1)); D.w[hd]=on; if(two) D.w[0]=D.w[1]=on; return D; }
  const hold=p.hang>0||p.released&&p.t-(p.relAtT||0)<.05; if(hold||m.rim){ const H=p.hg||RIM, wx=H.x-RIM.x, wz=H.z-RIM.z; for(let i=0;i<2;i++){ const o=D[i], si=i?-1:1, a=(fz<0?-si:si)*(two?.62:.10), ca=Math.cos(a), sa=Math.sin(a), gx=RIM.x+wx*ca-wz*sa-px, gz=RIM.z+wx*sa+wz*ca, ex=gx*c-(gz-pz)*s, ez=gx*s+(gz-pz)*c; set(o.palm,ex,RIM.y+.012-ringDrop(gz)-py,ez); set(o.n,fx*.25,-.95,fz*.25); set(o.pole,si*.7,-.1,fz<0?.6:-.3); } if(hold){ D.w[hd]=1; if(two) D.w[0]=D.w[1]=1; m.rim=D.w[0]&&D.w[1]?3:D.w[0]?1:2; return D; }
    const M=m.rr||(m.rr=[0,1].map(()=>({w:0,v:0,T:0,t:1,D:0,q:null}))); for(let i=0;i<2;i++) if(m.rim>>i&1){ const q=D[i], si=i?-1:1, o=M[i]; o.w=1; o.v=0; o.T=1; o.q=o.cur={loc:true,x:si*q.palm.x/h,y:q.palm.y/h,z:q.palm.z/h,nx:si*q.n.x,ny:q.n.y,nz:q.n.z,pole:[si*q.pole.x,q.pole.y,q.pole.z],w:1,dn:.36,sp:.66}; if(o.f) o.f.t=1; } m.rim=0; }   // he lets go: motReach brings the hands down
  return null;
}
const _pe=[1,0,0,0,0,0,0,0,0,0,0,0,0];
// The jump ball. The hand that is up is remembered, so that it comes down gently when the ball is decided and the jump ball is over.
function motUpHand(m,want,o,dt){ const k=m.uh||(m.uh={w:0,palm:{x:0,y:0,z:0},n:{x:0,y:0,z:0},pole:{x:0,y:0,z:0}}), D=_dk; k.w=o&&want>=k.w?want:Math.max(o?want:0,k.w-dt*3.2); if(o) for(const q of ['palm','n','pole']) Object.assign(k[q],o[q]); D.two=D.lay=false; D.w[0]=0; D.w[1]=k.w; if(!(k.w>0)) return null; if(!o) for(const q of ['palm','n','pole']) Object.assign(D[1][q],k[q]); return D; }
function motToss(p,m,h,c,s,px,py,pz,dt){   // the referee puts the ball up for the jump
  const J=game.jb, b=game.ball, o=_dk[1]; if(!J||p!==game.refs[0]||J.tipped&&!(J.t0&&game.time-J.t0<1.2)) return motUpHand(m,0,null,dt); const t=J.tossed?game.time-(J.t0||0):0, dx=-.06-px, dz=14-pz; if(Math.hypot(dx,dz)>1) return motUpHand(m,0,null,dt);
  const up=J.tossed?.74*(1-Math.exp(-t*13))*(1-.8*smooth((t-.42)/.6)):0; o.palm.x=dx*c-dz*s; o.palm.z=(dx*s+dz*c)*(1-.35*smooth((t-.3)/.6)); o.palm.y=(J.tossed?1.2:b.y)-BALL_R*.99+up-py; o.n.x=0; o.n.y=.97; o.n.z=.25; o.pole.x=-.35; o.pole.y=-.9; o.pole.z=-.2; return motUpHand(m,J.tossed?1-smooth((t-.5)/.5):smooth(J.t/.3),o,dt);
}
function motTip(p,m,h,c,s,px,py,pz,dt){   // the jumpers at the jump ball: one hand up to the ball
  const J=game.jb, b=game.ball, o=_dk[1], tj=motAir(p)[0], q=m.tipAt||(m.tipAt={x:0,y:0,z:0}); if(!J||p.state!=='jump'||!J.jumpers.includes(p)||J.tipped&&!m.tipOn) { m.tipOn=false; return motUpHand(m,0,null,dt); }
  m.tipOn=tj<.6; if(!J.tipped||tj<.05){ const dx=b.x-px, dz=b.z-pz; q.x=dx*c-dz*s; q.z=dx*s+dz*c; q.y=b.y-py-.05; } o.palm.x=q.x; o.palm.y=q.y; o.palm.z=q.z; o.n.x=0; o.n.y=.35; o.n.z=.94; o.pole.x=-.9; o.pole.y=-.2; o.pole.z=-.1; return motUpHand(m,smooth((tj-.045)/.18)*(1-smooth((tj-.42)/.2)),o,dt);
}
// a weight that starts and stops gently: a quintic from where it is, and how fast it moves, to the new value
function motRamp(o,T,up,dn,dt){
  if(o.T!==T){ o.w0=o.w; o.v0=o.v; o.T=T; o.t=0; o.D=T>o.w?up:dn; const l=(o.v0>0?1-o.w:o.w)*5/o.D; o.v0=clamp(o.v0,-Math.max(0,l),Math.max(0,l)); }   // turned round half way: it may swing on a little, but never past 0 or 1
  if(o.t>=o.D){ o.w=T; o.v=0; return T; } o.t=Math.min(o.D,o.t+dt); const s=o.t/o.D, a=s*s, b=a*s, d=T-o.w0, q=o.v0*o.D; o.v=(q*(1-18*a+32*b-15*a*a)+d*30*a*(1-s)*(1-s))/o.D; return o.w=o.w0+q*(s-6*b+8*a*a-3*b*a)+d*b*(10-15*s+6*a);
}
const _sv=Array.from({length:5},()=>new THREE.Vector3());
function motSlerp(a,b,w,o){ const c=clamp(a.dot(b),-1,1); if(c>.9995) return o.copy(a).lerp(b,w).normalize(); const t=Math.acos(c), k=1/Math.sin(Math.min(t,3.1)), x=Math.sin((1-w)*t)*k, y=Math.sin(w*t)*k; return o.set(a.x*x+b.x*y,a.y*x+b.y*y,a.z*x+b.z*y).normalize(); }
function motRound2(a,b,S){ const ax=a.x-S.x, ay=a.y-S.y, az=a.z-S.z, bx=b.x-S.x, by=b.y-S.y, bz=b.z-S.z, la=Math.hypot(ax,ay,az)||1e-4, lb=Math.hypot(bx,by,bz)||1e-4; return Math.acos(clamp((ax*bx+ay*by+az*bz)/(la*lb),-1,1))*(la+lb)/2+Math.abs(la-lb); }   // how far a hand has to go round the shoulder S
function motArc(a,b,w,via,o){   // from one direction to another; the far way round leads past 'via' (unit vectors)
  const c=a.dot(b), k=smooth((.45-c)/1.2); if(k<.01) return motSlerp(a,b,w,o); const m=_sv[0].copy(a).add(b).multiplyScalar(.5).addScaledVector(via,k*1.15).normalize(); motSlerp(a,m,w,_sv[1]); motSlerp(m,b,w,_sv[2]); return motSlerp(_sv[1],_sv[2],w,o);
}
// Where his hands will meet the ball: follow its flight until it comes within reach. The hands wait there, they do not chase the ball. Everything from the middle of his chest, in his own frame.
const _mt=new THREE.Vector3(), _mv=new THREE.Vector3(), _mo=new THREE.Vector3();
function motSoon(p,m,h){   // sets m.sn (seconds until he can have a loose ball, 9 = not at all) and returns how far he has to bend down for it (0..1)
  const b=game.ball, st=p.state; m.sn=9; if(!b||p.ref||p.fall>0||(p.y||0)>.02||st!=='idle'&&st!=='steal') return 0; const bend=y=>smooth((.47*h-y)/(.32*h));
  if(b.holder===p){ const g=p.grab; return g&&game.time-g.t<.09?bend(g.y):0; } if(b.holder||b.state!=='loose'&&!(b.state==='shot'&&!b.scored&&(b.touched||b.vy<0&&b.y<RIM.y+.9&&Math.hypot(b.x-RIM.x,b.z-RIM.z)>.62))) return 0;   // a rebound, or a shot that falls short of the ring
  const dx=b.x-p.x, dz=b.z-p.z, d=Math.hypot(dx,dz)||1e-3; if(d>2.6) return 0; const cl=-(dx*(b.vx-p.vx)+dz*(b.vz-p.vz))/d; let t=d<.6?0:(d-.6)/Math.max(.6,cl); if(d>=.6&&cl<.3||t>.45) return 0;
  while(t<.45&&motFlyAt(b.y,b.vy,false,t)>1.24*h) t+=.03; if(t>=.45) return 0; m.sn=t; return t<.34?bend(motFlyAt(b.y,b.vy,false,t)):0;
}
const _mb=new THREE.Vector3(), _bpl=new THREE.Vector3(), _qh5=new THREE.Quaternion();
const _lnO={x:0,y:0,z:0,vx:0,vy:0,vz:0,t:0,g:9,spare:0};
function motLane(p,m,h,c,s){   // a pass of the other team goes by within his reach: he sticks the nearer hand out for it. m.ln: which hand, and where
  const b=game.ball, L=m.ln||(m.ln={on:false,i:0,T:-1,x:0,y:0,z:0,nx:0,ny:0,nz:1});
  if(DF.on&&LN.on){ if(p.state==='idle'&&!(p.fall>0)&&!p.ref&&dfLaneHand(p,_lnO)){ if(L.T!==b.ln0){ L.T=b.ln0; L.i=_lnO.x>=0?0:1; } const l=Math.hypot(_lnO.vx,_lnO.vy,_lnO.vz)||1; L.on=true; L.t=game.time; L.x=_lnO.x; L.y=_lnO.y; L.z=_lnO.z; L.nx=-_lnO.vx/l; L.ny=.1; L.nz=-_lnO.vz/l; } else if(!(b.state==='loose'&&L.on&&game.time-L.t<.12)) L.on=false; return; }   // when and where: defense.js, the same that decides whether he gets it
  if(b.state!=='pass'||!b.passFrom||b.passFrom.team===p.team||p.ref||p.state!=='idle'||p.fall>0||p.stumbleT>0||p.screenedT>0){ if(!(b.state==='loose'&&L.on&&game.time-L.t<.12)) L.on=false; return; }
  const dx=b.x-p.x, dz=b.z-p.z, vx=b.vx-p.vx, vz=b.vz-p.vz, y0=b.y-(p.y||0); if(dx*dx+dz*dz>42){ L.on=false; return; } let best=9, bt=0; for(let t=-.03;t<.36;t+=.03){ const d=Math.hypot(dx+vx*t,dz+vz*t); if(d<best){ best=d; bt=t; } }
  const t=Math.max(0,bt), X=dx+vx*t, Z=dz+vz*t, y=motFlyAt(y0,b.vy,false,t), lx=X*c-Z*s, lz=X*s+Z*c; if(best>1.02||bt>=.33||bt<-.02||y>1.3*h||y<.10*h||lz<.12-.8*Math.max(0,Math.abs(lx)-.22)){ L.on=false; return; }   // in front of him or beside him; behind his back he lets it go
  if(L.T!==b.passT){ L.T=b.passT; L.i=lx>=0?0:1; } const l=Math.hypot(vx,b.vy,vz)||1, wx=-(vx*c-vz*s)/l, wz=-(vx*s+vz*c)/l; L.on=true; L.t=game.time; L.x=lx; L.y=y; L.z=lz; L.nx=wx; L.ny=.1; L.nz=wz;
}
const motComing=p=>{ const q=game.ball.holder; if(DF.on&&LN.on&&dfLaneBoth(p)) return true; return !!q&&q!==p&&!!q.passW&&q.passW.t===p&&q.passW.T<.17&&p.state==='idle'&&!(p.y>.02); };   // the man with the ball is just winding up for a pass to him: he shows his hands
function motMeet(p,m,h,c,s,px,pz,dt){
  const b=game.ball, M=m.mt||(m.mt={x:0,y:.72*h,z:.36,dx:0,dy:0,dz:1,hx:0,hy:.72*h,hz:.36,k:0,g:null}); if(M.fr===m.fr) dt=0; M.fr=m.fr; const cy=(p.ry??p.y??0)+.72*h, air=p.state==='jump'||(p.y||0)>.05, zs=air?0:clamp(_own[17]+.05*h,0,.16*h), R=(air?.58:.44+.12*m.low)*h, has=b.holder===p, front=(v,r)=>{ r+=(air?.18:.24*m.low)*h; const l=Math.hypot(v.x,v.z)||1e-4; if(v.z<.62*l){ const x=Math.sign(v.x||1)*.785*l; v.x=x; v.z=.62*l; } v.y=clamp(v.y,-(.24+.42*m.low)*h,.6*h); const q=v.length(); if(q>r) v.multiplyScalar(r/q); const mn=(air?.13:.22)*h; if(v.z<mn) v.z=mn; return v; };
  if(!has){ const loc=(v,x,y,z)=>v.set(x*c-z*s,y,x*s+z*c); loc(_mt,b.x-px,b.y-cy,b.z-pz); loc(_mv,b.vx-p.vx,b.vy,b.vz-p.vz); if(b.holder) _mv.copy(_mt).multiplyScalar(-14/(_mt.length()||1)); const D=_mo.copy(_mt), v0=D.length(), far=v=>air?v.length():Math.hypot(v.x,v.z,v.y*(v.y>0?.8:.55)); D.multiplyScalar(1/(v0||1)); if(!M.s){ M.fv={}; M.dx=D.x; M.dy=D.y; M.dz=D.z; } else { { const V_=M.fv||(M.fv={}); M.dx=tcFol(M.dx,V_.dx||0,D.x,22,dt); V_.dx=_tcFv; M.dy=tcFol(M.dy,V_.dy||0,D.y,22,dt); V_.dy=_tcFv; M.dz=tcFol(M.dz,V_.dz||0,D.z,22,dt); V_.dz=_tcFv; } } let t=0, l0=far(_mt);
    for(let i=0;i<40&&l0>R;i++){ _mv.y-=9.81*.02; _mt.addScaledVector(_mv,.02); if(_mt.y+cy<BALL_R&&_mv.y<0){ _mt.y=BALL_R-cy; _mv.y*=-.78; } t+=.02; const l=far(_mt); if(l>l0+1e-3){ _mt.addScaledVector(_mv,-.02); break; } if(l<R&&l0>R){ const f=(R-l)/(l0-l); _mt.addScaledVector(_mv,-.02*f); t-=.02*f; break; } l0=l; }   // to the moment when it is at arm's length
    { const r=air?lerp(.29*h,.37*h,smooth((.42-t)/.3)):lerp(.27,.35,smooth((.42-t)/.25))*h+zs+clamp(t,0,.10)*.5; front(_mt,r); } if(M.s){ const V_=M.fv||(M.fv={}); M.hx=tcFol(M.hx,V_.hx||0,_mt.x,26,dt); V_.hx=_tcFv; M.hy=tcFol(M.hy,V_.hy||0,_mt.y+.72*h,26,dt); V_.hy=_tcFv; M.hz=tcFol(M.hz,V_.hz||0,_mt.z,26,dt); V_.hz=_tcFv; } else { M.hx=_mt.x; M.hy=_mt.y+.72*h; M.hz=_mt.z; } M.s=true; M.x=M.hx; M.y=M.hy; M.z=M.hz; M.g=null; M.t=t; return M; }
  const g=p.grab; if(g&&M.g!==g){ M.g=g; M.ar=air; if(!M.s||game.time-(M.at||-9)>.12){ front(_mt.set(g.x,g.y-.72*h,g.z),.40*h); M.hx=_mt.x; M.hy=_mt.y+.72*h; M.hz=_mt.z; const l=Math.hypot(g.x,g.y-.72*h,g.z)||1; M.dx=g.x/l; M.dy=(g.y-.72*h)/l; M.dz=g.z/l; } M.s=false; }
  const rn=g&&g.run||0, tg=g?Math.max(0,game.time-g.t):9, u=smooth(g?(tg-.05*(1-rn))/(lerp(.30,.17,rn)+(M.ar?0:.26*smooth((M.hy/h-.85)/.25))):1); M.x=lerp(M.hx,((p.ballSideCur||p.ballSide||-1)>0?1:-1)*lerp(.03,.095,rn)*h,u); { const lo=(p.y||0)>.05?.66*h:clamp(_own[16]-.250*h,.36*h,.55*h)+.03*h*rn; if(!(u>.02)||M.lo===undefined){ M.lo=lo; if(M.fv) M.fv.lo=0; } else { const V_=M.fv||(M.fv={}); M.lo=tcFol(M.lo,V_.lo||0,lo,13,dt); V_.lo=_tcFv; } M.y=lerp(M.hy,M.lo,u); { const zb=Math.max(.155*h,Math.min(.30*h,_own[17]+.115*h)), w=lerp(15,19,rn), A=M.hz-zb; M.z=M.ar?lerp(M.hz,zb,u):zb+(A+(w*A-Math.min(5.5,Math.max(0,A)*13))*tg)*Math.exp(-w*tg); } }   // the ball pushes his hands back: they go in with it, fast at first, and stop at the chest; only then it goes down. ar: he took it in the air, and it comes down the same way when he lands meanwhile
  if(p.bsw&&p.bsw.pin) blkTake(p,M,h,c,s,px,pz,dt);   // from the glass (block.js)
  { const q=touchBall(M.x,M.y,M.z,_mo.set(0,.72*h,0),h,_tcBs); if(M.sx===undefined) M.sx=M.sz=0; { const V_=M.fv||(M.fv={}); M.sx=tcFol(M.sx,V_.sx||0,q.x,14,dt); V_.sx=_tcFv; M.sz=tcFol(M.sz,V_.sz||0,Math.max(q.z,.12*h-M.z),14,dt); V_.sz=_tcFv; } M.x+=M.sx; M.z+=M.sz; } { const v=_mb.set(M.x,M.y,M.z); if(motBallOff(v,h,BALL_R)>0){ M.x=v.x; M.z=v.z; } } return M;   // he takes it in to his belt, on the side where he will dribble
}
// Where a reaching hand goes. The place, the elbow and the way the palm looks are remembered: a hand on its way back leaves from where it was,
// and when the reason to reach changes, the hand moves over to the new place instead of jumping there.
function motAim(p,m,i,T,tp,P,h,c,s,px,pz,dt){
  const g=m.tg[i], sd=i?-1:1, up=tp.hm==='up'&&(p.state==='jump'||p.state==='oop'), w=i?m.bR.w:m.bL.w; if(!(T>0)){ g.ball=null; g.src=''; return g; }
  const src=up&&!(p.catchT>0&&game.ball.holder===p)?'up':tp.hm==='catch'||motComing(p)||p.catchT>0||m.sn<9&&!(p.state==='steal'&&p.t<STEAL_T+.12)||p.state==='steal'&&game.ball.holder===p?'catch':p.state==='steal'?'steal':m.ln&&m.ln.on&&m.ln.i===i?'lane':m.ct&&m.ct.s?'face':tp.hm, x=_sv[0], y=_sv[1], n=_sv[2]; g.ball=null;
  if(src==='up'){ const b=game.ball, dx=b.x-px, dz=b.z-pz, one=p.jumpKind==='block'&&p.state==='jump', hi=m.upS*sd>0; m.upX+=(clamp(dx*c-dz*s,-.3,.3)-m.upX)*(1-Math.exp(-dt*5));   // a shot is blocked with one hand, a rebound is taken with two
    if(one&&!hi) x.set(sd*.17*h,.80*h,.15*h); else { x.set(sd*(one?.05:.052)*h+m.upX*.6,(hi?1.31:1.25)*h,(one?.10:.06)*h); if(!one){ const M=motMeet(p,m,h,c,s,px,pz,dt), V_=M.fv||(M.fv={}); M.k=tcFol(M.k,V_.k||0,.85*smooth((.42-M.t)/.25),16,i?0:dt); V_.k=_tcFv; const k=clamp(M.k,0,1); if(k>0){ _sv[3].set(M.x+sd*.075,M.y,M.z); x.lerp(_sv[3],k); } } } y.set(sd*.75,-.4,one&&!hi?-.3:.45).normalize(); n.set(one?0:-sd*.45,.25,.9).normalize(); if(one) blkArms(p,m,i,sd,hi,h,c,s,px,pz,x,y,n,dt);
    if(p.state==='jump'&&p.jw0>.1){ const on=!(p.y>0)&&!(p.vy>0), u=on?smooth(clamp((m.jt||0)/(m.jp||.12),0,1)):1, k=Math.max(on?0:smooth(motAir(p)[0]/.21),hi?blkUp(p):0);   // both hands dip beside the hips while he sinks, come up in front of the chest as he pushes, and only then does the one that blocks go on overhead: sooner when the ball is there before that
      if(k<1){ const v=_sv[3]; v.set(sd*lerp(.225,.135,u)*h,lerp(.56,.74,u)*h,lerp(.17,.24,u)*h); x.lerpVectors(v,x,k); x.z+=.07*h*Math.sin(Math.PI*k); y.lerp(v.set(sd*.28,-.80,-.55),1-k).normalize(); n.lerp(v.set(-sd*.80,.10,.45),1-k).normalize(); } } }
  else if(src==='catch'){ const M=motMeet(p,m,h,c,s,px,pz,dt), g=p.grab, u=game.ball.holder===p&&g?smooth((game.time-g.t)/.12):0, l=Math.hypot(M.dx,M.dz)||1, cx=lerp(M.dz/l,1,u), cz=lerp(-M.dx/l,0,u), cl=Math.hypot(cx,cz)||1, w=lerp(.098,BALL_R*.985,u); if(game.ball.holder!==p) M.at=game.time;   // open hands behind the ball, then one on each side of it
    x.set(M.x+sd*cx/cl*w-M.dx*.07*(1-u),M.y-M.dy*.07*(1-u),M.z+sd*cz/cl*w-M.dz*.07*(1-u)); y.set(sd*lerp(.55,.46,u),lerp(-.68,-.80,u),lerp(-.25,-.30,u)).normalize(); n.set(lerp(M.dx*.5-sd*.80,-sd,u),lerp(M.dy*.5+.14,.22,u),lerp(M.dz*.5,-.02,u)).normalize(); }
  else if(src==='lane'){ const L=m.ln, B=p.rig.B, S=_sv[3].set(sd*.125*h,.755*h,.03*h), D=_sv[4].set(L.x,L.y,L.z).sub(S), l=D.length()||1, mx=.90*(B.len[8]+B.len[9]+B.hand*.5)*h; x.copy(S).addScaledVector(D,Math.min(1,mx/l)); y.set(sd*.62,-.72,-.05).normalize(); n.set(L.nx,L.ny,L.nz).addScaledVector(D,.35/l).normalize(); }
  else if(src==='steal'&&(p.stealSide>0?0:1)!==i){ const F=_qa1.copy(_thI).slerp(p.mo.q[3],.4); x.set(sd*.30*h,-.20*h,.04*h).applyQuaternion(F); x.x+=sd*.10*h; x.y+=.74*h; x.z+=.03*h; y.set(sd*.80,-.45,-.40).normalize(); n.set(-sd*.15,-.95,.25).normalize(); }   // the other arm goes out to the side and keeps him upright
  else if(src==='face'){ const b=game.ball, l=(b.x-px)*c-(b.z-pz)*s; x.set(sd*.085*h+clamp(l*.25,-.07,.07)*h,1.19*h,.17*h); y.set(sd*.7,-.55,.1).normalize(); n.set(-sd*.12,.18,1).normalize(); }
  else { const st=src==='steal'&&(i?tp.hR:tp.hL), q=st||(i?P.hR:P.hL), o=i?p.poles.R:p.poles.L, k=i?p.hand.nR:p.hand.nL; x.set(q.x,q.y,q.z); y.set(o.x,o.y,o.z).normalize(); n.set(k.x,k.y,k.z); if(src==='steal') n.set(-sd*.72,.46,.14); else if(n.lengthSq()<1e-4) n.set(-sd*.75,0,-.5); n.normalize(); g.ball=tp.ball; }
  if(g.src!==src){ if(w>.04){ g.d.copy(g.palm).sub(x); g.p0.copy(g.pole); g.n0.copy(g.n); g.r.w=1; g.r.v=0; g.r.T=1; g.D=clamp(g.d.length()*1.9/(src==='up'&&p.jumpKind==='reb'?5.6:6.6),.14,.46); motRamp(g.r,0,g.D,g.D,0); } else { g.r.w=0; g.r.T=0; g.r.t=1; g.r.D=0; } g.src=src; }
  const r=motRamp(g.r,0,g.D||.2,g.D||.24,dt); if(r>.001){ x.addScaledVector(g.d,r); const a=_sv[3].copy(y), b=_sv[4].copy(n); motSlerp(a,g.p0,r,y); motSlerp(b,g.n0,r,n); } g.palm.copy(x); g.pole.copy(y); g.n.copy(n); return g;
}
function motArmsWanted(p,m,tp,P,has,h){   // which arms must reach for something the capture knows nothing about
  const st=p.state, b=game.ball; if(p.fall>0||p.hang>0||claTossed(p)||p.gs&&b.state==='dead') return [0,0]; if(st==='shoot'||st==='layup'||m.act==='shoot'||m.act==='layup') return [0,0]; if(p.passW||p.passAnim>0&&!has) return [0,0];
  if(st==='dunk'||m.act==='load'||st==='jump'&&game.jb&&!game.jb.tipped&&game.jb.jumpers.includes(p)||m.uh&&m.uh.w>.02) return [0,0]; if(st==='steal') return has?[1,1]:p.stealSide>0?[1,.8]:[.8,1]; if(p.catchT>0&&has&&st!=='move') return [1,1]; if(st==='move'&&has) return p.mv.cap?[0,0]:tp.ball&&tp.ball.x>=0?[1,0]:[0,1];
  if(tp.hm==='catch') return [1,1]; if(motComing(p)) return [.85,.85]; if(m.sn<9) return [1,1]; if(m.ln&&m.ln.on&&!has) return m.ln.i?[0,1]:[1,0]; if(tp.hm==='up'&&st==='jump'&&p.jw0>.1&&motAir(p)[0]<.10) return [1,1]; if(tp.hm==='up') return st==='oop'&&p.oop&&!(p.y>0)&&game.time-p.oop.t0<p.oop.T-.50||st==='jump'&&(motAir(p)[0]<.025||motAir(p)[1]<.17||p.jumpKind==='reb'&&!(b.state==='loose'||b.state==='shot'&&!b.scored))?[0,0]:p.jumpKind==='block'&&st==='jump'?(m.upS>0?[1,blkOff(p)]:[blkOff(p),1]):[1,1]; { const C=m.ct||(m.ct={s:0,t:-9}), man=tp.hm==='def'?manOf(p):null, hot=tp.hm==='def'&&(p.handUpT>0||man&&(man.state==='shoot'&&!(man.released&&man.t-(man.relAtT||0)>.35)||man.state==='layup')&&!blkDone(man)&&Math.hypot(man.x-p.x,man.z-p.z)<2.6); if(hot){ if(!C.s){ const b=game.ball; C.s=(b.x-p.x)*Math.cos(p.yaw)-(b.z-p.z)*Math.sin(p.yaw)>=0?1:-1; } C.t=game.time; } else if(C.s&&(game.time-C.t>(game.time-(b.swT??-9)<1.2?.02:.22)||st!=='idle')) C.s=0; if(C.s) return C.s>0?[1,0]:[0,1]; }
  return [0,0];
}
function motSeek(X,sd,cl,SA,h,B,palm,n,pv,Fw,R,K,w,dt){   // where wrist and elbow have to be for the palm to be there and to look that way
  const v=SK.v; let back=hdReach(cl,sd,h,B,SA,palm,n,pv,2,Fw,R,K);
  const firm=k=>{ while(k-->0){ const f=_hdv.subVectors(R.W,R.E).normalize(); n.addScaledVector(f,-n.dot(f)*X.firm); if(n.lengthSq()>1e-4) n.normalize(); else n.copy(Fw); back=hdReach(cl,sd,h,B,SA,palm,n,pv,3,Fw,R,K); } }; if(X.firm) firm(3);   // a fist is made with a straight wrist: the hand goes on in the line of the forearm, whichever way the palm looks
  for(let it=0;it<5&&back<-SH_BACK;it++){ pv.normalize().addScaledVector(Fw,(-SH_BACK-back)*5); back=hdReach(cl,sd,h,B,SA,palm,n,pv,2,Fw,R,K); } pv.normalize();
  if(K){ const ax=v[5].set(palm.x-SA.x,palm.y-SA.y,palm.z-SA.z).normalize(), p0=v[6].copy(pv), at=a=>{ const b=hdReach(cl,sd,h,B,SA,palm,n,pv.copy(p0).applyQuaternion(_qa4.setFromAxisAngle(ax,a)),2,Fw,R,K), o=Math.max(0,-SH_BACK-b); return R.x+(X.el||.42)*a*a+5*o*o+(R.E.x*sd<.02*h&&R.E.y<SA.y?.6:0)+4*(hdInside(R.E,h,.028*h)+hdInside(_hrv.lerpVectors(R.E,R.W,.25),h,.026*h)+hdInside(_hrv.lerpVectors(R.E,R.W,.5),h,.024*h)+hdInside(_hrv.lerpVectors(R.E,R.W,.75),h,.022*h)); };   // the elbow goes where forearm and wrist have it easiest
    if(!K.on||!(w>.03)){ let b=1e9; K.a=0; for(let a=-1.12;a<1.13;a+=.28){ const c=at(a); if(c<b){ b=c; K.a=a; } } K.phi=K.a; K.fv={}; K.on=true; }
    else if(dt>0){ const d=.09, c0=at(K.a), c1=at(K.a-d), c2=at(K.a+d), q=c1+c2-2*c0, mx=9*dt; K.a=clamp(K.a+(q>1e-6?clamp((c1-c2)/(2*q)*d,-mx,mx):c1<c2?-mx:mx),-1.2,1.2); { const V_=K.fv||(K.fv={}); K.phi=tcFol(K.phi,V_.phi||0,K.a,16,dt); V_.phi=_tcFv; } }
    pv.copy(p0).applyQuaternion(_qa4.setFromAxisAngle(ax,K.phi)); if(X.firm) firm(2); }
  hdReach(cl,sd,h,B,SA,palm,n,pv,6,Fw,R,K);
}
function motBusy(X,sd,cl,A,w,h,B,pos,Q,K,dt){   // reach for a target: hand on the ball, up in a shooter's face, on the rim. X: where the palm goes, elbow direction, the ball it holds or the way the palm looks
  const palm=X.palm, pole=X.pole, L1=B.len[cl+2]*h, L2=B.len[cl+3]*h, SA=pos[cl+1], v=SK.v;
  // the shoulder girdle lifts when the hand goes up
  const lift=clamp((palm.y-(pos[3].y+.07*h))/(.3*h),0,1)*.42*w; if(lift>.003){ Q[cl].multiply(_qa1.setFromAxisAngle(SK.Z,sd*lift)); pos[cl+1].copy(B.off[cl+1]).multiplyScalar(h).applyQuaternion(Q[cl]).add(pos[cl]); }
  const n=v[3]; let on=false; if(X.ball){ const bc=v[4].set(X.ball.x,X.ball.y,X.ball.z), ds=Math.hypot(bc.x-palm.x,bc.y-palm.y,bc.z-palm.z); if(ds<BALL_R*1.8&&ds>1e-4){ on=true; n.set(bc.x-palm.x,bc.y-palm.y,bc.z-palm.z).multiplyScalar(1/ds); } }
  if(!on){ const q=X.n; if(q&&q.x*q.x+q.y*q.y+q.z*q.z>1e-4) n.set(q.x,q.y,q.z).normalize(); else n.set(-sd*.75,0,-.5).normalize(); }
  const pv=v[8].set(pole.x,pole.y,pole.z).normalize(), Fw=v[12].set(0,0,1).applyQuaternion(Q[3]), R=_hr;
  if(X.firm>.9){   // a fist, a pointing finger: hand and forearm are one straight piece, so there is nothing to search for and nothing that could waver
    const l2=L2+B.hand*.5*h, f=v[5]; let k; for(let it=0;it<5;it++){ k=ik(SA,palm,L1,l2,pv); const bk=((k.B.x-SA.x)*Fw.x+(k.B.y-SA.y)*Fw.y+(k.B.z-SA.z)*Fw.z)/L1; if(bk>=-SH_BACK) break; pv.normalize().addScaledVector(Fw,(-SH_BACK-bk)*2.5); } pv.normalize(); R.E.set(k.B.x,k.B.y,k.B.z); f.set(k.C.x,k.C.y,k.C.z).sub(R.E).normalize(); R.W.copy(R.E).addScaledVector(f,L2);
    R.h0.copy(pv).cross(v[6].set(palm.x-SA.x,palm.y-SA.y,palm.z-SA.z)).normalize(); n.addScaledVector(f,-n.dot(f)*X.firm); if(n.lengthSq()>1e-4) n.normalize(); else n.copy(Fw); hdLook(n,motFore(cl,SA,R.E,R.W,R.h0,L1*L2),sd,.6,HD_R,_he); R.t=_he.t; R.e=_he.e; R.x=_he.x; R.hn.subVectors(R.E,SA).cross(f); if(R.hn.lengthSq()>1e-8) R.hn.normalize(); else R.hn.copy(R.h0); if(K) K.on=false; }
  else motSeek(X,sd,cl,SA,h,B,palm,n,pv,Fw,R,K,w,dt);
  const wr=R.W; { const l=wr.distanceTo(SA), mx=.985*(L1+L2); if(l>mx) wr.sub(SA).multiplyScalar(mx/l).add(SA); } if(K) (K.d||(K.d=new THREE.Vector3())).copy(palm).sub(wr);
  if(w<.999){ const a=v[13].subVectors(A.W,SA), b=v[14].subVectors(wr,SA), la=a.length()||1e-4, lb=b.length()||1e-4, Fw=v[12].set(0,.12,1).applyQuaternion(Q[3]).normalize(); motArc(a.multiplyScalar(1/la),b.multiplyScalar(1/lb),w,Fw,_sv[3]); A.W.copy(SA).addScaledVector(_sv[3],lerp(la,lb,w));   // the hand swings round the shoulder, from hanging to overhead through the front
    motArc(A.pole.normalize(),pv,w,_sv[4].set(sd*.8,-.35,-.1).applyQuaternion(Q[3]).normalize(),_sv[3]); A.pole.copy(_sv[3]); } else { A.W.copy(wr); A.pole.copy(pv); }
  const o=hdOf(motWrist(A.rel,sd),sd,_hd); hdTo(lerp(o.t,R.t,w),lerp(o.e,R.e,w),lerp(o.u,.05,w),sd,A.rel); A.hn.lerp(R.hn,w).normalize();
}
// His own trunk, as wide and as deep as it is: hips, belly, chest and the top of the chest (motOwn is called once his back is placed).
const _own=new Float32Array(20), OWN_L=[0,1,2,6];
function motOwn(pos,Q,h){ for(let k=0;k<4;k++){ const S=TC_S[OWN_L[k]], j=S[0], a=k*5, v=_hrv.set(0,S[1]*h,S[2]*h).applyQuaternion(Q[j]).add(pos[j]), f=_hdv.set(0,0,1).applyQuaternion(Q[j]), l=Math.hypot(f.x,f.z)||1; _own[a]=v.x; _own[a+1]=v.y; _own[a+2]=v.z; _own[a+3]=f.x/l; _own[a+4]=f.z/l; } }
const _ob={x:0,z:0,r:9,cx:0,cz:0,a:1,b:1,fx:0,fz:1};
function motIn(q,h,add,o){   // o.r: 0 in the middle of the trunk, 1 at its surface (add: how much further out that is), 9 above or below it
  const O=_own; let k=0, w=1; o.r=9; if(q.y<O[1]){ w=(O[1]-q.y)/(.055*h); if(w>=1) return o; w=Math.sqrt(1-w*w); } else if(q.y>O[16]){ w=(q.y-O[16])/(.045*h); if(w>=1) return o; w=Math.sqrt(1-w*w); } while(k<2&&q.y>O[k*5+6]) k++; const a=k*5, u=clamp((q.y-O[a+1])/Math.max(.01,O[a+6]-O[a+1]),0,1), A=TC_S[OWN_L[k]], B=TC_S[OWN_L[k+1]]; let fx=lerp(O[a+3],O[a+8],u), fz=lerp(O[a+4],O[a+9],u); const l=Math.hypot(fx,fz)||1; fx/=l; fz/=l;
  o.cx=lerp(O[a],O[a+5],u); o.cz=lerp(O[a+2],O[a+7],u); o.a=(lerp(A[3],B[3],u)*h+add)*w; o.b=(lerp(A[4],B[4],u)*h+add)*w; const dx=q.x-o.cx, dz=q.z-o.cz; o.x=dx*fz-dz*fx; o.z=dx*fx+dz*fz; o.fx=fx; o.fz=fz; o.r=Math.hypot(o.x/o.a,o.z/o.b); return o;
}
// Whatever the arm is doing: what would still be inside his own trunk comes out of it, a forearm in front of the belly to the front, an elbow to the side. keep: this hand has the ball, only the elbow may move.
const OUT_P=[[-.35,.004],[0,.018],[.25,.022],[.5,.022],[.75,.020],[1,.015]], _ou=[0,1,2,3,4].map(()=>new THREE.Vector3());
function motOut(m,A,i,sd,cl,B,h,pos,keep,dt){
  const K=(m.ou||(m.ou=[0,1].map(()=>({x:0,z:0}))))[i], S=pos[cl+1], L1=B.len[cl+2]*h, L2=B.len[cl+3]*h, E=_ou[1], W=_ou[2], q=_ou[3]; { const d=_ou[4].subVectors(A.W,S), l=d.length(), mn=.140*h; if(l<mn){ const u=mn-l; d.x+=_own[8]*u*1.5+sd*u*.4; d.z+=_own[9]*u*1.5; A.W.copy(S).addScaledVector(d,(l+u*.85)/(d.length()||1)); } }   // a hand does not pass right under its own shoulder: there the elbow would have to flip round
  const W0=_ou[0].copy(A.W); { const e=Math.exp(-dt*11); K.x*=e; K.z*=e; if(Math.abs(K.x)+Math.abs(K.z)<2e-4) K.x=K.z=0; if(!keep){ A.W.x+=K.x; A.W.z+=K.z; } }
  for(let it=0;it<4;it++){ const k=ik(S,A.W,L1,L2,A.pole); E.set(k.B.x,k.B.y,k.B.z); W.set(k.C.x,k.C.y,k.C.z); const back=motIn(W,h,.3*h,_ob).r<1&&_ob.z<-.02*h?-1:1; let mx=0, ex=0, ez=0, wx=0, wz=0;
    for(const [f,add] of OUT_P){ q.lerpVectors(E,f<0?S:W,Math.abs(f)); const o=motIn(q,h,add*h,_ob); if(!(o.r<.985)) continue; const d=1-o.r; let u=o.x/o.a, v=o.z/o.b; if(f<=0) u+=sd*1.2*d; else v+=back*1.6*d; const l=Math.hypot(u,v)||1, gx=u/l*o.a-o.x, gz=v/l*o.b-o.z, X=gx*o.fz+gz*o.fx, Z=gz*o.fz-gx*o.fx, r=Math.hypot(X,Z); if(r>mx) mx=r;
      const t=Math.max(0,f), g=1/((1-t)*(1-t)+t*t), a=(1-t)*g, b=t*g; if(Math.abs(X*a)>Math.abs(ex)) ex=X*a; if(Math.abs(Z*a)>Math.abs(ez)) ez=Z*a; if(Math.abs(X*b)>Math.abs(wx)) wx=X*b; if(Math.abs(Z*b)>Math.abs(wz)) wz=Z*b; }
    if(!(mx>.003)) break; if(!keep){ A.W.x+=wx; A.W.z+=wz; } E.x+=ex; E.z+=ez; const p=_ou[4].copy(S).add(A.W).multiplyScalar(-.5).add(E); if(p.lengthSq()>4e-4*h*h) A.pole.copy(p).normalize(); }
  if(!keep){ { const V_=K.fv||(K.fv={}); K.x=tcFol(K.x,V_.x||0,A.W.x-W0.x,34,dt); V_.x=_tcFv; K.z=tcFol(K.z,V_.z||0,A.W.z-W0.z,34,dt); V_.z=_tcFv; } A.W.set(W0.x+K.x,W0.y,W0.z+K.z); }
}
const _bo=new THREE.Vector3(), _ow=new THREE.Vector3();
const _bs={r:9};
function motBallOff(q,h,R,S,sd,dt){   // a ball at q goes round the front of his own trunk, never through it; returns how far it had to give way. S: where round him it was in the last picture: from his back to his front it travels round the side of the hand that has it
  let best=0, bx=0, bz=0, C=null; for(const d of [-.62,0,.62]){ const o=motIn(_bo.set(q.x,q.y+d*R,q.z),h,R*Math.sqrt(1-d*d),_ob); if(o.r>=1){ if(S&&S.on&&o.r<9&&!(best>0)&&(!C||o.a>C.a)) C=Object.assign(_bs,o); continue; } const ex=o.x/o.a, ez=o.z/o.b+1.5*(1-o.r), l=Math.hypot(ex,ez)||1, mx=ex/l*o.a-o.x, mz=ez/l*o.b-o.z, m=Math.hypot(mx,mz); if(m>best){ best=m; bx=mx*o.fz+mz*o.fx; bz=mz*o.fz-mx*o.fx; if(S) C=Object.assign(_bs,o); } }
  if(best>0){ q.x+=bx; q.z+=bz; } if(!S) return best; if(!C||!(dt>0)){ if(!C) S.on=false; return best; }
  const dx=q.x-C.cx, dz=q.z-C.cz, x=(dx*C.fz-dz*C.fx)/C.a, z=(dx*C.fx+dz*C.fz)/C.b, a=Math.atan2(z,x); if(!S.on){ if(best>0){ S.on=true; S.a=a; } return best; }
  let da=Math.atan2(Math.sin(a-S.a),Math.cos(a-S.a)); if(Math.abs(da)>2){ let e=(sd>0?0:Math.PI)-S.a; e=Math.atan2(Math.sin(e),Math.cos(e)); if(e*da<0) da-=Math.sign(da)*2*Math.PI; }
  const g=14*dt; if(Math.abs(da)<=g){ S.a=a; if(!(best>0)) S.on=false; return best; }
  S.a+=Math.sign(da)*g; const r0=Math.max(1,Math.hypot(x,z)), r=lerp(r0,Math.min(r0,1.06),smooth((Math.abs(da)-.2)/.7)), X=Math.cos(S.a)*r*C.a, Z=Math.sin(S.a)*r*C.b; q.x=C.cx+X*C.fz+Z*C.fx; q.z=C.cz-X*C.fx+Z*C.fz; return Math.max(best,1e-3);
}
function motBallSide(q,h,sd){   // outside of a move the ball does not wander behind his back: what is behind him stays beside the hip of the hand that has it
  const O=_own, dx=q.x-O[0], dz=q.z-O[2], g=Math.max(0,.150*h-(dx*O[4]-dz*O[3])*sd)*smooth(-(dx*O[3]+dz*O[4])/(.07*h)); if(g>0){ q.x+=g*sd*O[4]; q.z-=g*sd*O[3]; } return g;
}
function motBallBy(q,h,R,sd){   // where a dribble is to be met: beside or behind him, on the side of that hand, or in front of him, but not inside him
  let best=0, bx=0, bz=0; for(const d of [-.62,0,.62]){ const o=motIn(_bo.set(q.x,q.y+d*R,q.z),h,R*Math.sqrt(1-d*d),_ob); if(o.r>=1) continue; const u=1-o.r, ex=o.x/o.a+sd*1.1*u, ez=o.z/o.b+(o.z>-.2*o.b?1.2:-.5)*u, l=Math.hypot(ex,ez)||1, mx=ex/l*o.a-o.x, mz=ez/l*o.b-o.z, m=Math.hypot(mx,mz); if(m>best){ best=m; bx=mx*o.fz+mz*o.fx; bz=mz*o.fz-mx*o.fx; } }
  q.x+=bx; q.z+=bz; return best;
}
const _hof=new THREE.Vector3();
function motHeadOff(q,pos,Q,h,R){   // and it goes past his face, not through it
  const c=_bo.set(0,.060*h,.010*h).applyQuaternion(Q[5]).add(pos[5]), r=.052*h+R, x=q.x-c.x, y=q.y-c.y, z=q.z-c.z, l=Math.hypot(x,y,z); if(l>=r) return; const g=(r-l)*1.2, f=_hof.set(0,.25,1).applyQuaternion(Q[5]).multiplyScalar(g); f.x+=x; f.y+=y; f.z+=z; f.multiplyScalar(r/(f.length()||1)); q.x=c.x+f.x; q.y=c.y+f.y; q.z=c.z+f.z;
}
const hdInside=(q,h,add)=>{ const r=motIn(q,h,add,_ob).r; return r<1?1-r:0; };   // how deep a point of the arm is in his own trunk: 0 outside, 1 in the middle
// an arm that has its palm at P, looking along n, with the elbow towards the pole: the place of the wrist follows from the hand, the hand from the forearm, and the forearm from the wrist, so it goes round a few times
const _hr={W:new THREE.Vector3(),E:new THREE.Vector3(),C:new THREE.Vector3(),hn:new THREE.Vector3(),h0:new THREE.Vector3(),rel:new THREE.Quaternion(),t:.4,e:0,x:0}, _hrv=new THREE.Vector3(), _hrq=new THREE.Quaternion();
function hdReach(cl,sd,h,B,SA,P,n,pole,its,Fw,o,K){   // returns how far the elbow is in front of the shoulder. K: where the wrist was, seen from the palm, in the last picture: it starts from there
  const L1=B.len[cl+2]*h, L2=B.len[cl+3]*h, hl=B.hand*.50*h, W=o.W, l=Math.hypot(P.x-SA.x,P.y-SA.y,P.z-SA.z)||1, s=Math.max(.35,1-hl*.8/l); o.h0.set(pole.x,pole.y,pole.z).cross(_hrv.set(P.x-SA.x,P.y-SA.y,P.z-SA.z)).normalize(); if(K&&K.on&&K.d) W.copy(P).sub(K.d); else W.set(SA.x+(P.x-SA.x)*s,SA.y+(P.y-SA.y)*s,SA.z+(P.z-SA.z)*s); let k, lx=0, ly=0, lz=0, gk=1;
  for(let it=0;it<=its;it++){ k=ik(SA,W,L1,L2,pole); if(it===its) break; const F=motFore(cl,SA,k.B,k.C,o.h0,L1*L2); hdLook(n,F,sd,.6,HD_R,_he); hdTo(_he.t,_he.e,.05,sd,o.rel); _hrq.copy(F).multiply(o.rel); _hrv.set(sd*hl,-.012*h,0).applyQuaternion(_hrq); const x=P.x-_hrv.x-W.x, y=P.y-_hrv.y-W.y, z=P.z-_hrv.z-W.z; if(it&&x*lx+y*ly+z*lz<0) gk*=.5; lx=x; ly=y; lz=z; const g=(it>2?.55:it?.75:1)*gk; W.x+=x*g; W.y+=y*g; W.z+=z*g; }   // when it swings to and fro it takes smaller steps
  o.E.set(k.B.x,k.B.y,k.B.z); o.t=_he.t; o.e=_he.e; o.x=_he.x; o.hn.copy(_hrv.set(k.B.x-SA.x,k.B.y-SA.y,k.B.z-SA.z)).cross(_hdv.set(k.C.x-k.B.x,k.C.y-k.B.y,k.C.z-k.B.z)); if(o.hn.lengthSq()>1e-8) o.hn.normalize(); else o.hn.copy(o.h0);
  return ((k.B.x-SA.x)*Fw.x+(k.B.y-SA.y)*Fw.y+(k.B.z-SA.z)*Fw.z)/L1;
}

// ---------- the ball in the hands ----------
// Dribbling is one hand on the ball, then a real flight: it leaves the palm on the push, falls, bounces and comes back up to the hand. The captured arm
// says when he pushes and where his hand will be next; the ball keeps to the laws of motion, and the hand is there when it arrives: whatever the captured
// piece does, or if it changes on the way, there is never a gap between palm and ball while he has it, and the ball never jumps.
const _rq=Array.from({length:22},()=>new THREE.Quaternion()), _rh=new THREE.Vector3(), _rp=Array.from({length:14},()=>new THREE.Vector3()), _ra=[0,1].map(()=>({p:new THREE.Vector3(),n:new THREE.Vector3()})), _rd=new THREE.Vector3(), _re=new THREE.Vector3();
const _rqx=new THREE.Quaternion();
function motRawPalm(m,f,i,h,HL,B,o,t){   // palm of hand i in the captured pose at frame f, and the way it faces, t seconds from now: what is left of the last movement has faded by so much then
  motSample(m.T,f,m.mir,_rq,_rh); const cl=i?10:6, off=B.off, par=B.par;
  { const O=m.off, V=m.ov, y0=2*.6931/m.hl, y1=2*.6931/(m.ha||m.hl); let y=y0; const c=(a,b)=>Math.exp(-y*t)*(a+(b+a*y)*t); for(const j of [0,1,2,3,cl,cl+1,cl+2,cl+3]){ const k=j*3; y=j>5?y1:y0; _rq[j].premultiply(rotExp(c(O[k],V[k]),c(O[k+1],V[k+1]),c(O[k+2],V[k+2]),_rqx)); } y=y0; _rh.x+=c(m.ho[0],m.hv[0]); _rh.y+=c(m.ho[1],m.hv[1]); _rh.z+=c(m.ho[2],m.hv[2]); }
  _rp[0].copy(off[14]).add(off[18]).multiplyScalar(-.5*h).applyQuaternion(_rq[0]).addScaledVector(_rh,HL);
  for(const j of [1,2,3,cl,cl+1,cl+2,cl+3]) _rp[j].copy(off[j]).multiplyScalar(h).applyQuaternion(_rq[par[j]]).add(_rp[par[j]]);
  o.n.set(0,-1,0).applyQuaternion(_rq[cl+3]); o.p.set((i?-1:1)*B.hand*.50*h,0,0).applyQuaternion(_rq[cl+3]).add(_rp[cl+3]).addScaledVector(o.n,.012*h); return o;
}
function motUp(p,m,f,h,HL,B,pos,o,n){   // where the captured shooter has the ball at frame f, seen from the shoulders he has now, and the way from the left hand to the right one
  motRawPalm(m,f,0,h,HL,B,_ra[0],9); motRawPalm(m,f,1,h,HL,B,_ra[1],9); const a=_ra[0].p, b=_ra[1].p, g=motCock(p,m), i=m.mir?0:1; n.subVectors(b,a); if(n.lengthSq()>1e-6) n.normalize(); else n.set(-1,0,0); o.copy(a).add(b).multiplyScalar(.5);
  if(g>0){ o.lerp(_rd.copy(_ra[i].p).addScaledVector(motUnder(m,i),BALL_R*.985),g); o.x+=(i?1:-1)*.030*h*g; o.y-=.055*h*g*(1-smooth((f-m.T.o.rel+5)/5)); }
  return o.add(_rd.copy(pos[7]).add(pos[11]).sub(_rp[7]).sub(_rp[11]).multiplyScalar(.5));
}
const DRB={g:9.81,e:.80,dn:.80,k:2.5,ride:22,sw:.80,open:.12,kn:.27,go:3.4};   // gravity, bounce, how much the palm looks down; k: how the arm drives the ball down (2: evenly, 3: it starts from nothing and is strongest when the ball leaves), ride: how firmly the hand waits at the top of the stroke, sw: when in a move the ball is in the other hand, open: how far the elbow is bent at the most (cosine), kn: how low he brings it before it goes between his legs (body heights), go: how fast the other hand gets to where it takes the ball (m/s on average): the ball does not go further than that
function motFlight(y,vy,up,yc){   // time until the ball is back at height yc (or at the top of its way, if it does not get there), and how fast it is then
  const g=DRB.g; let t=0, v=vy, y0=y; if(!up){ const d=Math.sqrt(vy*vy+2*g*Math.max(0,y-BALL_R)); t=(d+vy)/g; v=d*DRB.e; y0=BALL_R; } if(y0>=yc) return [t,v,t]; const q=v*v-2*g*(yc-y0); return q>0?[t+(v-Math.sqrt(q))/g,Math.sqrt(q),t]:[t+Math.max(0,v)/g,0,t];
}
function motFlyAt(y,vy,up,t){   // height after t seconds on its way, one bounce included
  const g=DRB.g; if(up) return y+vy*t-.5*g*t*t; const d=Math.sqrt(vy*vy+2*g*Math.max(0,y-BALL_R)), td=(d+vy)/g; if(t<td) return y+vy*t-.5*g*t*t; const u=t-td; return BALL_R+d*DRB.e*u-.5*g*u*u;
}
function motBallHand(p){ const o=p.mo&&p.mo.ball; if(!o||!p.vb||!(o.ph>0)||p.catchT>0) return -1; const i=o.ph===2?o.c1:o.hd, a=_bo.set(p.vb.x,p.vb.y,p.vb.z); return p.mo.pq&&p.mo.pq[1-i].distanceTo(a)<.40?-1:i; }   // the hand that has the ball, when the other one is too far away to help
function motBallLeft(p){ const o=p.mo&&p.mo.ball; return o&&o.ph===2&&p.vb?motFlight(o.y,o.fy,o.up,.36*p.h)[0]/1.55:0; }   // he wants to pass or shoot out of a dribble: seconds until the ball can be in his hands
function motDown(n,k){ if(n.y>-k){ n.y=-k; n.normalize(); } return n; }
function motPushSpeed(y,yc,T,least){   // how hard to push so that it is back after T seconds
  const g=DRB.g, lo0=Math.max(least,Math.sqrt(Math.max(0,2*g*(yc+.03-BALL_R)/(DRB.e*DRB.e)-2*g*Math.max(0,y-BALL_R)))); let lo=lo0, hi=11; if(motFlight(y,-lo,false,yc)[0]<=T) return lo; for(let i=0;i<14;i++){ const v=(lo+hi)/2; if(motFlight(y,-v,false,yc)[0]>T) lo=v; else hi=v; } return (lo+hi)/2;
}
function motGuide(e,u,d,w,T,dt,mx){   // step a point (e, speed u) so that it is at d with speed w after T seconds: in small steps, so that it arrives at any frame rate
  if(!(dt>0)) return; const n=Math.max(1,Math.ceil(dt*120-.01)), q=dt/n; for(let j=0;j<n;j++){ const t=Math.max(T-j*q,q); for(const k of ['x','y','z']){ let a=6*(d[k]-e[k])/(t*t)-(4*u[k]+2*w[k])/t; a=clamp(a,-mx,mx); const u1=u[k]+a*q; e[k]+=(u[k]+u1)*.5*q; u[k]=u1; } }
}
function motFrom(K,E,fr,h){   // where a guided hand goes on from: its own last step. The drawn arm comes a little after it; begun anew from there in every picture, it would never catch up
  E.copy(K.ha); if(K.gf===fr-1&&K.ge){ _gde.subVectors(K.ge,K.ha); const l=_gde.length(), n=.10*h; E.addScaledVector(_gde,l>n?n/l:1); } return E;
}
const _gde=new THREE.Vector3();
function motRide(o,d,w,T){ o.r0=o.sy; o.r1=o.sv*T; o.r2=d; o.r3=w*T; o.rT=T; o.rt=0; }   // the height of the dribbling hand (o.sy, speed o.sv) from now on: it is at d with speed w after T seconds, on the smoothest way there is
function motRideOn(o,dt){ o.rt+=dt; const u=Math.min(1,o.rt/o.rT), v=u*u, x=v*u, a=o.r0, b=o.r1, c=o.r2, d=o.r3; o.sy=a*(2*x-3*v+1)+b*(x-2*v+u)+c*(3*v-2*x)+d*(x-v); o.sv=(a*(6*v-6*u)+b*(3*v-4*u+1)+c*(6*u-6*v)+d*(3*v-2*u))/o.rT; return u<1; }
function motDribAt(v,pos,cl,h,sp,bt,B){   // where a dribbling hand really goes: up to the waist, on the run a little higher, and with a bent elbow, not at the end of a straight arm (some of the captured men lift the ball to the chest or hold it far out)
  const k=clamp(sp/5,0,1), l=pos[0].y*bt.top; if(v.y>l) v.y=l+(v.y-l)*.35; const S=pos[cl+1]; let x=v.x-S.x, z=v.z-S.z, q=Math.hypot(x,z); const a=(.20+.04*k)*(bt.w||1)*h; if(q>a){ const f=(a+(q-a)*.3)/q; x*=f; z*=f; q*=f; }
  { const dy=S.y-(bt.c+bt.up)*h-.9*BALL_R, L=B.len[cl+2]*h, l=B.len[cl+3]*h, r=Math.sqrt(Math.max(0,L*L+l*l-2*L*l*DRB.open-dy*dy))*(bt.w||1); if(q<r){ const f=smooth(q/(.10*h)), sd=cl===10?-1:1, u=lerp(sd*.42,q>1e-4?x/q:0,f), w=lerp(.91,q>1e-4?z/q:0,f), n=Math.hypot(u,w)||1, m=r-(r-q)*(r-q)*.25/r; x=u/n*m; z=w/n*m; } }   // nor with the ball tucked under his armpit: at the top of the stroke the elbow is still open
  v.x=S.x+x; v.z=S.z+z; const e=_fz[cl===10?1:0]*h; if(e>1e-4){ const y=v.y-S.y, X=v.x-S.x, Z=v.z-S.z, r2=(NEARH.reach*h)**2-y*y-X*X; v.z=S.z+Math.min(Z+e,Math.max(Z,Math.sqrt(Math.max(0,r2)))); } return v;
}
function motLow(P,n,i,yw,h,B,pos){   // P: where the palm would be. Returns how high the ball is where he meets it (or lets go): yw, but no lower than the arm reaches with a bit of a bend left, and brings P closer to the shoulder for it. Without yw: at the height of P
  const cl=i?10:6, S=pos[cl+1], R=BALL_R*.985, low=yw!==undefined, L=(B.off[cl+2].length()+B.off[cl+3].length()+B.hand*.46)*h*.95, far=Math.sqrt(L*L-.0121*h*h), y=Math.max(low?yw:clamp(P.y+n.y*R,.62*pos[0].y,.58*h),S.y-far+n.y*R), d=S.y-(y-n.y*R), a=d>0?Math.sqrt(Math.max(0,L*L-d*d)):L, x=P.x-S.x, z=P.z-S.z, q=Math.hypot(x,z); if(low&&q>a){ P.x=S.x+x*a/q; P.z=S.z+z*a/q; } if(low){ const o=lgOut(P.x+n.x*R,y,P.z+n.z*R,h,BALL_R+.015*h,(i?-1:1)*.9,.35,_lgN); P.x+=o.x; P.z+=o.z; const X=P.x-S.x, Z=P.z-S.z; return Math.max(y,S.y-Math.sqrt(Math.max(0,L*L-X*X-Z*Z))+n.y*R); } return y;
}
const _viaP={x:0,z:0};
function motVia(v,i,pos,h){ return v===3?[(i?-.035:.035)*h,Math.max(_lgN[0][1].z,_lgN[1][1].z,_lgN[0][3].z,_lgN[1][3].z,.10*h)+.085*h]:v===1?(hdBy(pos,(i?-1:1)*HD_BK.bu*h,HD_BK.bw*h,_viaP),[_viaP.x,_viaP.z]):[(pos[16].x+pos[20].x)*.5,(pos[16].z+pos[20].z)*.5]; }   // where the ball bounces on its way to the other hand: behind his back (first round the outside of his leg), between his feet, or in front of both knees
function motDribble(p,m,dt,h,HL,B,has0,ga,pos){   // moves m.ball; tells which hand must be where: m.rc[i].c (away from the captured place). ga: he picks the ball up and has this many seconds for it
  const o=m.ball, N=m.rc, T=m.T, st=p.state, mv=st==='move'&&p.mv?p.mv:null, sn=mv&&mv.type==='spin'&&mv.cap&&mv.cap.g?mv:null, slow=sn&&!sn.rl&&o.ph===2&&sn.wq!==undefined?HD_SN.wait:1, F=30*(m.rate||1)*slow, sp=Math.hypot(p.vx,p.vz), inv=dt>0?1/dt:0, R=BALL_R*.985, bt=m.beat||hdBeat(p,m,sp,0);
  const flag=k=>{ const b=MOT.bs[T.at+clamp(Math.round(k),0,T.n-1)]; return m.mir?(b===1?2:b===2?1:b):b; }, next=k=>{ k=Math.round(k); for(let j=k;j<k+34;j++){ if(j>T.n-1) break; const b=flag(j); if(b===1||b===2) return [j,b-1]; } return null; };
  const cur=flag(m.f), swap=mv&&!mv.sw&&mv.cap&&(mv.type==='btl'||!mv.cap.ball&&(mv.type==='btb'||mv.type==='cross')), D=o.D||(o.D=new THREE.Vector3()), U=o.U||(o.U=new THREE.Vector3()), G=o.G||(o.G=new THREE.Vector3()), P0=o.P0||(o.P0=new THREE.Vector3());
  const bk=swap&&mv.type==='btb', back=()=>bk||o.ph===2&&o.via===1, yw=p.ryaw??p.yaw, dy=o.yw===undefined?0:angDiff(o.yw,yw), rot=(q,x,z,a)=>{ const c=Math.cos(a), s=Math.sin(a), X=q[x], Z=q[z]; q[x]=X*c+Z*s; q[z]=Z*c-X*s; }, left_=t=>sn?hdTurned(sn,sn.t+t*slow)-hdTurned(sn,sn.t):0; o.yw=yw;   // behind his back; sn: he spins, left_: how far he will have turned in t seconds
  const meet=(i,q1,q0,n1)=>{ const P=_rd.copy(_arm[i].palm).add(q1.p).sub(q0.p), S=m.bs[i]; if(back()&&i!==o.hd){ hdBy(pos,(i?-1:1)*HD_BK.mu*h,HD_BK.mw*h,P); P.x-=n1.x*R; P.z-=n1.z*R; return P; } motDribAt(P,pos,i?10:6,h,sp,bt,B); if(o.gs&&o.ph===2&&o.via===2){ if(o.up) o.gz=o.z+o.fz*(o.left||0); P.z=o.gs<0?Math.min(P.z,Math.max(-.22*h,o.gz+.03*h)):Math.max(P.z,Math.min(.2*h,o.gz-.03*h)); } if(sn&&i===(sn.cap.hand===1?1:0)){ P.x=(i?-1:1)*HD_SN.to[0]*h; P.z=HD_SN.to[1]*h; } P.x+=S.ax||0; P.z+=S.az||0; if(o.ph===2&&i===o.c1&&i!==o.hd){ P.x+=o.hx||0; P.z+=o.hz||0; } const v=_mb.copy(P).addScaledVector(n1,R), x=v.x, z=v.z, g=st==='move'?0:motBallSide(v,h,i?-1:1); if(motBallBy(v,h,R*.98,i?-1:1)>0||g>0){ P.x+=v.x-x; P.z+=v.z-z; } if(dt>0){ const a=lgOut(P.x+n1.x*R,P.y+n1.y*R,P.z+n1.z*R,h,BALL_R+.012*h,(i?-1:1)*.9,.35,_lgN); P.x+=a.x; P.z+=a.z; } return P; };   // where the palm of that hand will be: as in the captured piece, within the limits above, past the other bodies and with the ball outside his own body and legs
  const take=i=>{ if(o.ph===2&&o.hd!==i){ o.chT=game.time; if(mv) mv.sw=1; } o.ph=1; o.hd=i; o.t=0; o.push=0; o.tk=true; if(o.wk) o.wk.on=false; D.copy(N[i].c); U.copy(N[i].v); if(!has0||!(dt>0)) U.set(0,0,0); const l=U.length(), mx=o.via===2?1.7:3.6; if(l>mx) U.multiplyScalar(mx/l); { const vh=has0&&dt>0?N[i].v.y+(_pp[i].y-N[i].hp.y)*inv:0; o.sy=_pp[i].y+N[i].c.y; o.sv=clamp(o.up&&has0&&dt>0&&o.via!==2?Math.max(vh,o.fy*o.lam*.92):vh,-1.5,3.8); o.T1=0; } };   // from here on the hand has it, and it rises on with the ball
  if(!(o.ph>0)){ const n=next(m.f), i0=cur===1||cur===2?cur-1:n?n[1]:o.hd??((p.ballSideCur||p.ballSide||-1)>0?0:1), far=i=>Math.hypot(N[i].ha.x-o.x,N[i].ha.y-o.y,N[i].ha.z-o.z), i=has0&&far(i0)>far(1-i0)+.08*h?1-i0:i0; take(i); }   // the hand that is at the ball takes it, not the one that is somewhere else
  if(o.ph===1){   // on the palm: hand and ball move as one. The hand takes the ball as fast as it comes, rides up with it to the top of the stroke, and then the arm drives it down: the ball leaves as fast as the hand moves, it is not shot out of a hand that hangs there
    const i=o.hd, K=N[i], cp=mv&&mv.cap, vp=(_pp[i].y-K.hp.y)*inv; o.t+=dt; const way=sn&&!sn.rl&&dt>0&&i===(sn.cap.hand===1?0:1)?hdSpin(sn,o,i,P0.set(_pp[i].x+D.x,o.sy,_pp[i].z+D.z),_re.set((_pp[i].x-K.hp.x)*inv+U.x,0,(_pp[i].z-K.hp.z)*inv+U.z),pos,h,dt,yw):bk&&dt>0?hdWrap(o,i,P0.set(_pp[i].x+D.x,o.sy,_pp[i].z+D.z),_re.set((_pp[i].x-K.hp.x)*inv+U.x,0,(_pp[i].z-K.hp.z)*inv+U.z),pos[(i?10:6)+1],(B.off[(i?10:6)+2].length()+B.off[(i?10:6)+3].length()+B.hand*.46)*h*.96,pos,h,dt):9;   // way: how long until he slings it across behind his back
    if(way<9){ const x=D.x, z=D.z; D.x=P0.x-_pp[i].x; D.z=P0.z-_pp[i].z; U.x=(D.x-x)*inv; U.z=(D.z-z)*inv; } else { if(o.wk) o.wk.on=false; const y=1.3863/.10, e=Math.exp(-y*dt); for(const k of _hxz){ const j=U[k]+D[k]*y; D[k]=e*(D[k]+j*dt); U[k]=e*(U[k]-j*y*dt); } }
    const nR=-.9*R, top=(bt.c+bt.up)*h, btl=mv&&mv.type==='btl'&&!mv.sw, fc=!mv&&!p.passW&&p.grab&&p.grab.run>.3&&game.time>=p.grab.t&&game.time-p.grab.t<.55&&sp>1.5;   // fc: caught on the run, the first dribble does not wait for the captured one
    const plan=least=>{ const n=cur===0||cur===4?next(m.f):next(Math.max(m.f+9,m.f)); let Tc=.38, c1=i; if(cur!==4&&n){ Tc=clamp((n[0]-m.f)/F,bt.lo,bt.hi); c1=n[1]; } if(swap&&mv){ c1=1-i; Tc=clamp(mv.dur*DRB.sw-mv.t,.24,.42); } if(sn&&way<9){ c1=1-i; Tc=clamp(sn.dur*HD_SN.at-sn.t,.23,.34); } const q=motRawPalm(m,Math.min(T.n-1,m.f+Tc*F),c1,h,HL,B,_ra[0],Tc), q0=motRawPalm(m,m.f,c1,h,HL,B,_ra[1],0), n1=motDown(_re.copy(q.n),DRB.dn), P1=meet(c1,q,q0,n1); o.hx=o.hz=0; if(c1!==i&&!sn&&!bk){ const H=N[c1].ha, x=P1.x-H.x, z=P1.z-H.z, l=Math.hypot(x,z), k=DRB.go*(Tc+.02); if(l>k){ o.hx=x*(k/l-1); o.hz=z*(k/l-1); P1.x+=o.hx; P1.z+=o.hz; } } o.c1=c1; o.Tc=Tc; o.yc=motLow(P1,n1,c1,bt.c*h,h,B,pos); o.via=swap&&mv.type==='btb'?1:mv&&mv.type==='btl'&&c1!==i?2:c1!==i&&(!mv||mv.type==='cross')?3:0;
      const v0=motPushSpeed(o.y,o.yc,Tc,least), [tf,,td]=motFlight(o.y,-v0,false,o.yc); let gx=P1.x+n1.x*R, gz=P1.z+n1.z*R, t=Math.max(.1,tf); if(sn){ const q=[gx,gz]; rot(q,0,1,left_(t)); gx=q[0]; gz=q[1]; } if(o.via){ [gx,gz]=motVia(o.via,c1,pos,h); if(o.via===2) [gx,gz]=hdBetween(p,m,o,c1,h,gx,gz,td,Tc,yw); if(o.via===1) gx=lerp(gx,(i?-.17:.17)*h,smooth((o.z+.04*h)/(.12*h))); t=Math.max(.06,td); } const wx=(gx-o.x)/t, wz=(gz-o.z)/t, l=Math.max(1,Math.hypot(wx,wz)/6.5); o.wx=wx/l; o.wz=wz/l; return v0; };   // when and where it is wanted next, and how it has to be pushed for that
    if(!(o.push>0)){   // it rides up, and waits there if there is time
      if(!o.T1){ const l=Math.max(.02*h,top-o.sy-nR); o.T1=clamp(2*l/Math.max(o.sv,1.3),.06,.20); o.top=Math.max(top,o.sy+nR+.03*h); motRide(o,o.top-nR,0,o.T1); }
      if(o.rt<o.rT) motRideOn(o,dt); else { o.top+=(top-o.top)*(1-Math.exp(-dt*8)); const w=DRB.ride, x=o.sy-o.top+nR, j=o.sv+w*x, e=Math.exp(-w*dt); o.sv=e*(o.sv-w*j*dt); o.sy=o.top-nR+e*(x+j*dt); }
      const f1=flag(m.f+.09*F), a=o.t+.09; let go=f1===0||(f1===1||f1===2)&&f1-1!==i; if(f1===4||cur===4) go=mv&&swap?mv.t>mv.dur*.18:o.t>.17; if(!go&&!cp&&a>bt.hold) go=true; if(fc) go=true; if(swap&&mv&&mv.t>mv.dur*.15&&o.c1!==1-i) go=true; if(a<(fc?.14:swap?bt.min:mv?.15:bt.min)||o.t<o.T1*.8&&!fc) go=false; if(way<9) go=way<.085;
      if(go){ const yb=o.sy+nR, y0=o.y; { const n1=motDown(_re.copy(_arm[i].nor),DRB.dn); _rd.copy(_pp[i]).add(D); _rd.y=o.sy; o.yr=Math.min(yb-.04*h,motLow(_rd,n1,i,btl?Math.min(yb-bt.dn*h,DRB.kn*h):yb-bt.dn*h,h,B,pos)); } bt.n++; hdBeat(p,m,sp,0); o.y=o.yr; o.pv=plan(1.2); o.y=y0; o.push=clamp(DRB.k*(yb-o.yr)/o.pv,.055,.16); motRide(o,o.yr-nR,-o.pv,o.push); if(way<9) o.wk.T=o.wk.t+o.push; } }
    if(o.push>0){ motRideOn(o,dt); const vx=(_pp[i].x-K.hp.x)*inv+U.x, vz=(_pp[i].z-K.hp.z)*inv+U.z, a=(btl&&o.rt<o.rT*.62?8:45)*dt; if(way===9){ U.x+=clamp(o.wx-vx,-a,a); U.z+=clamp(o.wz-vz,-a,a); } o.push-=dt; if(o.push<=dt*.5) o.push=-1; }   // between the legs: down past the thigh first, then in
    D.y=o.sy-_pp[i].y; U.y=o.sv-vp;
    if(o.push===-1&&dt>0){ o.push=0; o.fy=-plan(Math.max(.6,-o.sv)); o.fx=o.wx; o.fz=o.wz; o.ph=2; o.up=false; o.lam=1; o.t=0; o.bn=false; o.gs=0; o.go=true; if(o.wk) o.wk.on=false; if(sn) sn.rl=1; K.d.copy(D); K.u.copy(U); }
  }
  if(o.ph===2){   // on its way
    o.t+=dt; if(sn&&Math.abs(dy)<1){ rot(o,'x','z',-dy); rot(o,'fx','fz',-dy); } let [tf,ve,td]=motFlight(o.y,o.fy,o.up,o.yc), want=null; if(ga!==undefined) want=Math.max(.02,ga); else if(sn) want=sn.rl?Math.max(.02,sn.dur*HD_SN.at-sn.t):.02; else if(swap&&mv) want=o.c1===o.hd?.02:mv.dur*DRB.sw-mv.t; else if(cur===0){ const n=next(m.f); if(n) want=(n[0]-m.f)/F; } else if(cur!==4&&cur-1!==o.c1) want=.05;
    if(want!==null){ const l=clamp(tf/Math.max(.02,want),ga!==undefined?1:.98,ga!==undefined?1.8:1.32); o.lam+=(l-o.lam)*(1-Math.exp(-dt*(ga!==undefined?45:16))); } let left=tf/o.lam; const cut=ga!==undefined&&left>want; if(cut) left=want;
    if(left>.11&&!swap&&o.via!==1&&!(mv&&mv.cap&&!mv.cap.ball)){ const n=next(m.f+left*F-1); if(n&&n[1]!==o.c1&&(n[0]-m.f)/F<left+.12){ o.c1=n[1]; o.via=o.c1!==o.hd?3:0; } }
    const i=o.c1, K=N[i], q0=motRawPalm(m,m.f,i,h,HL,B,_ra[0],0), q1=motRawPalm(m,Math.min(T.n-1,m.f+left*F),i,h,HL,B,_ra[1],left), n1=motDown(_re.copy(q1.n),ga!==undefined?.2:DRB.dn);
    const P=meet(i,q1,q0,n1), mx_=P.x, mz_=P.z, yl=motLow(P,n1,i,ga===undefined?bt.c*h:undefined,h,B,pos), vt=o.up?Math.max(0,o.fy):Math.sqrt(o.fy*o.fy+2*DRB.g*Math.max(0,o.y-BALL_R))*DRB.e, ym=(o.up?o.y:BALL_R)+vt*vt/(2*DRB.g)-.015; if(left>.10) o.yc+=(yl-o.yc)*(1-Math.exp(-dt*9)); if(ga===undefined) o.yc=Math.min(o.yc,Math.max(ym,o.up?o.y+.005:0));   // where that hand will be; no higher than the ball will come
    let gx=P.x+n1.x*R, gz=P.z+n1.z*R, tt=left, tz=0; if(sn){ const q=[gx,gz]; rot(q,0,1,left_(left)); gx=q[0]; gz=q[1]; } if(o.via&&!o.up){ [gx,gz]=motVia(o.via,i,pos,h); if(o.via===2) [gx,gz]=hdBetween(p,m,o,i,h,gx,gz,td/o.lam,left,yw); if(o.via===1){ const f=smooth((o.z+.04*h)/(.12*h)); gx=lerp(gx,(o.hd?-.17:.17)*h,f); } tt=Math.max(.02,td/o.lam); }
    else if(o.via===1){ const sd=i?-1:1; if(o.x*sd<.10*h){ gx=sd*.16*h; gz=Math.min(gz,-.11*h); tt=left*.8; } }
    else if(o.via===2){ const g=hdThread(p,m,o,i,h,gz,left,yw); if(g) [gz,tz]=g; }
    // it flies straight; where it bounces it can take a new direction
    const j=o.up&&!o.bn?(o.bn=true,o.via?7:2.2):dt*(ga!==undefined?90:o.via===2&&o.up?60:26), wx=(gx-o.x)/Math.max(tt,dt||.02), wz=(gz-o.z)/Math.max(tz||tt,dt||.02); o.fx+=clamp(wx-o.fx,-j,j); o.fz+=clamp(wz-o.fz,-j,j);
    let k=dt*o.lam; const y0=o.y; o.y+=o.fy*k-DRB.g*k*k*.5; o.fy-=DRB.g*k; if(o.y<BALL_R&&o.fy<0){ o.y=BALL_R+(BALL_R-o.y)*DRB.e; o.fy=-o.fy*DRB.e; o.up=true; o.hit=true; } o.x+=o.fx*dt; o.z+=o.fz*dt;
    if(dt>0&&o.y>.5*pos[0].y){ const v=_mb.set(o.x,o.y,o.z); if(motBallBy(v,h,R*.92,i?-1:1)>0){ const x=v.x-o.x, z=v.z-o.z, f=Math.min(1,6*dt/Math.hypot(x,z)); o.x+=x*f; o.z+=z*f; } }   // round his hips, not through them
    if(dt>0){ const W=lgWay(o,i), T=Math.min(.05,left*.6), y1=o.up?o.y+o.fy*T:Math.max(BALL_R,o.y+o.fy*T), a=lgOut(o.x+o.fx*T,y1,o.z+o.fz*T,h,BALL_R+(o.via?.020:.010)*h,W[0],W[1],_lgN), ax=a.x, az=a.z, b=lgOut(o.x,o.y,o.z,h,BALL_R+(o.via?.012:.004)*h,W[0],W[1]); let x=Math.abs(b.x)>Math.abs(ax)?b.x:ax, z=Math.abs(b.z)>Math.abs(az)?b.z:az; const l=Math.hypot(x,z); if(l>1e-4){ const f=Math.min(1-Math.exp(-dt*(o.via?48:34)),(o.via?6.5:4.2)*dt/l); o.x+=x*f; o.z+=z*f; } lgHard(o.x,o.y,o.z,h,W,(o.via?9:6)*dt); o.x+=_lgO.x; o.z+=_lgO.z; }   // and round the legs, his own and the others'; it begins to give way a moment before
    // the hand stays with it: down after the push, then on the shortest way to where it comes up again, with the speed the ball has there (a ball that goes to the other hand turns off where it bounces: that hand is on its way there from the start). What the captured arm does in the meantime does not matter
    [tf,ve]=motFlight(o.y,o.fy,o.up,o.yc); left=cut?Math.max(0,want-dt):tf/o.lam; const E=motFrom(K,o.E||(o.E=new THREE.Vector3()),m.fr,h), V=(o.V||(o.V=new THREE.Vector3())).copy(K.hv), d=_c1.set(o.x+o.fx*left-n1.x*R,(cut?motFlyAt(o.y,o.fy,o.up,left*o.lam):o.yc)-n1.y*R,o.z+o.fz*left-n1.z*R), w=_c2.set(o.fx,ve*o.lam*.8,o.fz); if(o.via&&!o.up&&!cut&&!sn){ const T=Math.max(.06,left-tt); d.x=mx_; d.z=mz_; w.x=clamp((mx_+n1.x*R-gx)/T,-7,7); w.z=clamp((mz_+n1.z*R-gz)/T,-7,7); } if(sn){ const a=-left_(left), q=[o.x+o.fx*left,o.z+o.fz*left]; rot(q,0,1,a); d.x=q[0]-n1.x*R; d.z=q[1]-n1.z*R; rot(w,'x','z',a); } { const l=V.length(), v=5.5; if(l>v) V.multiplyScalar(v/l); } if(o.go&&i===o.hd&&dt>0){ E.copy(_pp[i]).add(D); V.set(U.x+(_pp[i].x-K.hp.x)*inv,o.sv,U.z+(_pp[i].z-K.hp.z)*inv); } else motGuide(E,V,d,w,left+dt,dt,160); o.go=false;
    if(dt>0&&ga===undefined){ const q=_c3.set(E.x-o.x,E.y-o.y,E.z-o.z), l=q.length(); if(l<R){ if(l<.02||q.y<0) q.set(0,1,0); else q.multiplyScalar(1/l); E.set(o.x,o.y,o.z).addScaledVector(q,R); const v=(V.x-o.fx)*q.x+(V.y-o.fy*o.lam)*q.y+(V.z-o.fz)*q.z; if(v<0) V.addScaledVector(q,-v); } }   // on the ball, never through it
    if(dt>0){ const cl=i?10:6, S=pos[cl+1], q=_c3.subVectors(E,S), l=q.length(), mx=(B.off[cl+2].length()+B.off[cl+3].length()+B.hand*.46)*h*.985; if(l>mx){ q.multiplyScalar(1/l); E.copy(S).addScaledVector(q,mx); const vo=V.dot(q); if(vo>0) V.addScaledVector(q,-vo); } const x=E.x, z=E.z; if(motBallBy(E,h,.046*h,i?-1:1)>0){ const X=E.x-x, Z=E.z-z, l=Math.hypot(X,Z), f=Math.min(1,7*dt/l); E.x=x+X*f; E.z=z+Z*f; V.x+=X*f*inv*.4; V.z+=Z*f*inv*.4; } const a=lgOut(E.x,E.y,E.z,h,.026*h,(i?-1:1)*.9,.3,_lgN), l2=Math.hypot(a.x,a.z); if(l2>1e-4){ const f=Math.min(1-Math.exp(-dt*30),4*dt/l2); E.x+=a.x*f; E.z+=a.z*f; } }   // no further than the arm is long, and round his own body
    if(dt>0){ (K.ge||(K.ge=new THREE.Vector3())).copy(E); K.gf=m.fr; } K.v.copy(K.c); K.c.subVectors(E,_pp[i]); { const l=K.c.length(); if(l>.60*h) K.c.multiplyScalar(.60*h/l); } if(dt>0) K.v.subVectors(K.c,K.v).multiplyScalar(inv); o.guide=i; o.left=left;
    if(o.up&&(tf<=k*.5||o.y>=o.yc||o.fy<=0)||cut&&left<=dt*.5){ o.vx=o.fx; o.vy=o.fy*o.lam; o.vz=o.fz; take(i); }
  }
  o.rd=-1; if(swap&&!bk&&has0&&dt>0&&(o.ph===1||o.c1===o.hd)){   // a change of hands is coming: the free hand does not swing on with the run, it goes down and waits where it will get the ball
    const i=1-(o.ph===1?o.hd:o.c1), K=N[i], t=Math.max(.10,mv.dur*DRB.sw-mv.t), q1=motRawPalm(m,Math.min(T.n-1,m.f+t*F),i,h,HL,B,_ra[1],t), n1=motDown(_re.copy(q1.n),DRB.dn), q0=motRawPalm(m,m.f,i,h,HL,B,_ra[0],0), P=meet(i,q1,q0,n1); P.y=Math.min(P.y,bt.c*h+.06*h);
    const E=motFrom(K,_c1,m.fr,h), V=(o.RV||(o.RV=new THREE.Vector3())).copy(K.hv), l=V.length(); if(l>5.5) V.multiplyScalar(5.5/l); motGuide(E,V,P,_c2.set(0,0,0),t+dt,dt,90); const x=E.x, z=E.z; if(motBallBy(E,h,.046*h,i?-1:1)>0){ const X=E.x-x, Z=E.z-z, l=Math.hypot(X,Z), f=Math.min(1,7*dt/l); E.x=x+X*f; E.z=z+Z*f; V.x+=X*f*inv*.4; V.z+=Z*f*inv*.4; }
    (K.ge||(K.ge=new THREE.Vector3())).copy(E); K.gf=m.fr; K.v.copy(K.c); K.c.subVectors(E,_pp[i]); { const l=K.c.length(); if(l>.60*h) K.c.multiplyScalar(.60*h/l); } K.v.subVectors(K.c,K.v).multiplyScalar(inv); o.rd=i; }
  o.mode=o.ph===1?o.hd+1:0; return o;
}
function motBall(p,m,dt,h,HL,B,pos,Q,c,s,px,py,pz,has){
  const o=m.ball, fg=[null,null], hm=motHands(p,m), st=p.state, L=_arm[0], Rr=_arm[1], t=_bt, N=m.rc; let HS=null, mode=-1, had0=m.had, fresh=false; fg[0]=hm; fg[1]=hm; if(hm==='snap') fg[1-m.fo.s]='open'; 
  const tv=_ex, inv=dt>0?1/dt:0, qx=o.x, qy=o.y, qz=o.z; for(let i=0;i<2;i++) _pp[i].copy(_arm[i].palm); let drb=false;
  { const S=m.bs||(m.bs=[{x:0,y:0,z:0,ax:0,az:0},{x:0,y:0,z:0,ax:0,az:0}]), dr=has&&m.g==='D'&&(st==='idle'&&!(p.catchT>0)||st==='move'), sp=Math.hypot(p.vx,p.vz), bt=hdBeat(p,m,sp,dt,(pos[7].y+pos[11].y)*.5/h); for(let i=0;i<2;i++){ const K=S[i], A=_arm[i]; let x=0, y=0, z=0, ax=0, az=0; const mine=dr&&(o.ph===2?o.c1===i:o.ph===1?o.hd===i:true); if(mine){ const D=motDribAt(_hrv.copy(A.palm),pos,i?10:6,h,sp,bt,B), dx=D.x, dy=D.y, dz=D.z; x=dx-A.palm.x; y=dy-A.palm.y; z=dz-A.palm.z; if(_tcn){ const q=touchBall(dx+A.nor.x*BALL_R,o.ph===1&&o.hd===i&&o.sy!==undefined?o.sy-.9*BALL_R:o.ph===2&&o.yc?o.yc:dy+A.nor.y*BALL_R,dz+A.nor.z*BALL_R,pos[3],h,_tcBs); ax=q.x; az=q.z; if(ax||az){ const p1=_ex.set(dx+ax,Math.max(dy,pos[0].y),dz+az); if(motTrunkClear(p1,pos[0],pos[3],h,BALL_R*.9)){ ax=p1.x-dx; az=p1.z-dz; } } } x+=ax; z+=az; } { const V_=K.fv||(K.fv={}); K.ax=tcFol(K.ax,V_.ax||0,ax,ax||az?17:8,dt); V_.ax=_tcFv; K.az=tcFol(K.az,V_.az||0,az,ax||az?17:8,dt); V_.az=_tcFv; }   // he keeps the ball out of the man in front of him: it goes to his own side
      { const V_=K.fv||(K.fv={}); K.x=tcFol(K.x,V_.x||0,x,x||z?17:8,dt); V_.x=_tcFv; K.z=tcFol(K.z,V_.z||0,z,x||z?17:8,dt); V_.z=_tcFv; K.y=tcFol(K.y,V_.y||0,y,14,dt); V_.y=_tcFv; } _pp[i].x+=K.x; _pp[i].y+=K.y; _pp[i].z+=K.z; } }
  const put=p.put&&!m.had; p.put=false;
  if(!has){ m.had=false; p.vb=null; const w=MOT.bw; if(w){ const dx=w.x-px, dz=w.z-pz; o.x=dx*c-dz*s; o.y=w.y-py; o.z=dx*s+dz*c; } o.mode=-1; o.ph=0; }
  else {
    const had=m.had; if(!m.had){ m.had=true; m.moved=true; const w=MOT.bw; if(w&&!put&&dt>0){ const dx=w.x-px, dz=w.z-pz, x=dx*c-dz*s, y=w.y-py, z=dx*s+dz*c; if(Math.hypot(x-o.x,y-o.y,z-o.z)<.8){ o.x=x; o.y=y; o.z=z; } } } mode=5;   // from where it was seen last, or it would stand still for one picture in front of his hands (not when the court has been turned round in between)
   
    if(p.passW&&m.hp&&m.hp.on||m.hr&&m.hr.on&&m.dk===m.hr.D) mode=3; else if(p.passW&&p.passW.one>=0) mode=p.passW.one+1; else if(st==='shoot'||p.passW||st==='dunk'&&(!p.jumped&&!(m.dk&&m.dk.w[1]+m.dk.w[0]>.55)||m.dk&&m.dk.two)) mode=3; else if(st==='dunk') mode=m.dk&&m.dk.w[1]>.55?2:m.dk&&m.dk.w[0]>.55?1:3; else if(st==='layup') mode=m.dk&&m.dk.lay?(m.dk.two||!(m.dk.w[m.dk.fin]>.55)?3:m.dk.fin?2:1):m.T&&(m.T.tag==='layup'||m.T.tag==='power')&&m.f>m.T.o.take+4?(m.mir?1:2):3; else if(m.g==='D'&&(st==='idle'&&!(p.catchT>0)||st==='move'&&p.mv&&p.mv.cap)) drb=true;
    let ga; if((mode===3||p.passW)&&o.ph===2&&had&&!(p.jumped&&st!=='idle')){ ga=p.passW?p.passW.T-p.passW.L:st==='shoot'?(p.shotW||0)-p.t:st==='layup'?(p.lay?p.lay.jt:.3)-p.t-(p.floater?.10:.18):st==='dunk'?(p.dkT||.1)-p.t-(p.dk==='wind'?.10:.05):0; if(ga>0){ drb=true; mode=-1; } } const wasD=o.dr; o.dr=drb;
    if(drb){ if(!had&&(put||!(p.grab&&game.time-p.grab.t<.3))){ const n=o.hd===0||o.hd===1?o.hd:1; o.x=_pp[n].x; o.y=_pp[n].y; o.z=_pp[n].z; o.vx=o.vy=o.vz=0; } motDribble(p,m,dt,h,HL,B,had,ga,pos); mode=o.mode; o.eT=0; if(o.ph===1&&st==='idle'&&had){ const sd=o.hd?-1:1; if((p.ballSide>0?1:-1)!==sd){ p.ballSide=p.ballSideCur=sd; m.sideT=game.time; } } }   // given to him at a dead ball: it is simply there. The ball has gone over to his other hand: from now on that is its side
    else { o.ph=0;
    HS=mode!==3?null:m.hr&&m.hr.on&&m.dk===m.hr.D?m.hr:p.passW&&m.hp&&m.hp.on&&m.dk===m.hp.D?m.hp:st==='shoot'?hdLive(m)?m.hs:null:st==='layup'&&m.fi&&m.fi.on&&m.dk===m.fi.D?m.fi:(st==='layup'||st==='dunk')&&m.hg&&m.hg.on&&m.dk===m.hg.D?m.hg:null;   // hands and ball on a course of their own (handling.js)
    // what the hands say about where the ball is, and how fast that place moves
    const at=(i,o1)=>o1.copy(_arm[i].palm).addScaledVector(_arm[i].nor,BALL_R*.985);
    if(HS){ t.copy(HS.b); if(HS.nb){ fresh=HS===m.hp||HS===m.fi||HS===m.hr||HS===m.hg; if(fresh) tv.copy(HS.tv); else if(HS===m.hs&&HS.v0) tv.set(HS.v0[0]*(m.mir?1:-1),HS.v0[1],HS.v0[2]); else tv.set(0,0,0); } else tv.subVectors(HS.b,HS.b1).multiplyScalar(inv); HS.nb=false; }   // a pass takes the ball over from where it is and as fast as it moves
    else if(mode===3){ t.copy(L.palm).add(Rr.palm).multiplyScalar(.5); { const g=motCock(p,m); if(g>0){ const i=m.mir?0:1; t.lerp(_rk.copy(_arm[i].palm).addScaledVector(motUnder(m,i),BALL_R*.985),g); t.x+=(i?1:-1)*.030*h*g; t.y-=.055*h*g*(1-smooth((m.f-m.T.o.rel+5)/5)); } } tv.addVectors(N[0].hp,N[1].hp).multiplyScalar(-.5).add(t).multiplyScalar(inv);
      const G=o.up3||(o.up3={w:0,on:false,q:new THREE.Vector3(),q0:new THREE.Vector3(),n:new THREE.Vector3()}); if(st==='shoot'&&m.act==='shoot'&&!p.released){ if(p.t<G.t) G.on=false; G.t=p.t; G.w=1-smooth((p.t-(p.gather||.3))/.16); if(G.w>0){ motUp(p,m,m.f,h,HL,B,pos,G.q,G.n); if(!G.on){ G.on=true; m.moved=true; if(dt>0){ motUp(p,m,Math.max(0,m.f-30*dt),h,HL,B,pos,G.q0,G.n); tv.subVectors(G.q,G.q0).multiplyScalar(inv); } } t.lerp(G.q,G.w); } } else { G.on=false; G.w=0; G.t=9; } }
    else if(mode===1||mode===2){ at(mode-1,t); tv.copy(N[mode-1].hp).addScaledVector(_arm[mode-1].nor,BALL_R*.985).negate().add(t).multiplyScalar(inv); }
    else { const ca=st==='steal'||p.catchT>0&&(st==='idle'||st==='move'||st==='jump'), q=ca?motMeet(p,m,h,c,s,px,pz,0):ballLocal0(p); t.set(q.x,q.y,q.z); tv.set(0,0,0); if(ca){ fg[0]=fg[1]='ball'; o.fly=m.moved&&!put; } else fg[q.x>=0?0:1]='ball'; if(put){ o.x=t.x; o.y=t.y; o.z=t.z; o.vx=o.vy=o.vz=0; } }   // put at a new place with the ball: he has it, it does not fly there
    // the ball changes hands: it carries on as it moves and joins the new course softly
    if(m.moved||mode!==o.mode||wasD||fresh){ const k=mode===5||!(dt>0)?0:1; _en.set((o.vx||0)-tv.x,(o.vy||0)-tv.y,(o.vz||0)-tv.z).multiplyScalar(k); const l=_en.length(); if(l>5) _en.multiplyScalar(5/l); o.ex=o.x-t.x+tv.x*dt*k; o.ey=o.y-t.y+tv.y*dt*k; o.ez=o.z-t.z+tv.z*dt*k; o.ux=_en.x; o.uy=_en.y; o.uz=_en.z; o.mode=mode; m.moved=false; const x=Math.hypot(o.ex,o.ey,o.ez); o.eT=clamp(x/5.2,.05,.24); if(p.passW) o.eT=Math.min(o.eT,Math.max(.05,p.passW.T*.85)); else if(st==='shoot'&&!p.jumped) o.eT=Math.min(o.eT,Math.max(.08,((p.gather||.3)-p.t)*.7));
      if(o.fly){ o.fly=false; const v=clamp(Math.hypot(o.vx||0,o.vy||0,o.vz||0),6,24); o.eT=clamp(x/v*1.6,.03,.2); o.ux=-o.ex/o.eT*1.5; o.uy=-o.ey/o.eT*1.5; o.uz=-o.ez/o.eT*1.5; } }   // a pass keeps its speed until the hands take it
    if(o.eT>0&&dt>0){ const T=Math.max(o.eT,dt); for(const [x,u] of _exu){ const a=-6*o[x]/(T*T)-4*o[u]/T, u1=o[u]+a*dt; o[x]+=(o[u]+u1)*.5*dt; o[u]=u1; } o.eT-=dt; if(o.eT<=dt*.5){ o.eT=0; o.ex=o.ey=o.ez=o.ux=o.uy=o.uz=0; } }
    o.x=t.x+o.ex; o.y=Math.max(BALL_R-py,t.y+o.ey); o.z=t.z+o.ez; if(mode===5) motBallOff(o,h,BALL_R*.97,o.bo||(o.bo={on:false,a:0}),fg[0]==='ball'?1:-1,dt); else { if(o.bo) o.bo.on=false; if(mode===3&&st==='shoot'||st==='dunk'||st==='layup') motBallOff(o,h,BALL_R*.97); } motHeadOff(o,pos,Q,h,BALL_R); }
  }
  // The hands go to the ball, not the ball to the hands: they meet it where it is and take it along; a hand that lets go returns softly to the captured arm.
  const n3=_en, cock=mode===3?motCock(p,m):0; if(mode===3){ n3.subVectors(_pp[1],_pp[0]); if(n3.lengthSq()>1e-6) n3.normalize(); else n3.set(-1,0,0); const G=o.up3; if(G&&G.w>0) n3.lerp(G.n,G.w*smooth(p.t/(.6*(p.gather||.3)))).normalize(); }
  for(let i=0;i<2;i++){ const A=_arm[i], cl=i?10:6, sd=i?-1:1, K=N[i], on=!drb&&(mode===3&&!(HS&&(HS===m.hp||HS===m.fi)&&HS.no===i)||mode===i+1); K.hp.copy(_pp[i]);
    const aim=e=>{ e.set(o.x,o.y,o.z); if(HS){ e.addScaledVector(HS.n[i],-BALL_R*.985); if(HS.of) e.add(HS.of[i]); } else if(mode===3){ const g=cock; if(g<1) e.addScaledVector(n3,(i?1:-1)*BALL_R*.985*(1-g)); if(g>0) e.addScaledVector(motUnder(m,i),-BALL_R*.985*g); } else e.addScaledVector(A.nor,-BALL_R*.985); return e.sub(_pp[i]); };
    const nd=_nd.copy(A.nor); let nw=0, nb=0;   // the way the palm looks: at the ball
    if(drb&&o.rd===i){ _ex.copy(K.c); K.d.copy(K.c); K.u.copy(K.v); K.on=false; nw=.5; nb=-.05; motDown(nd,DRB.dn); fg[i]='open'; }   // the hand that waits for it
    else if(drb&&(o.ph===1&&o.hd===i||o.ph===2&&o.guide===i)){   // the dribbling hand: with the ball, or on its way to meet it
      if(o.ph===1){ if(dt>0) K.v.subVectors(o.D,K.c).multiplyScalar(inv); K.c.copy(o.D); } _ex.copy(K.c); K.d.copy(K.c); K.u.copy(K.v); K.on=false; if(o.ph===1){ const v=_mb.copy(_pp[i]).add(_ex).addScaledVector(A.nor,BALL_R*.985), x=v.x, z=v.z; const S=K.bo||(K.bo={on:false,a:0}); if(o.tk) S.on=false; let g=st==='move'?0:motBallSide(v,h,sd); if(g>0&&o.via===1&&o.t<.22){ const f=smooth(o.t/.22); v.x=x+(v.x-x)*f; v.z=z+(v.z-z)*f; } const b=motBallOff(v,h,BALL_R*.94,S,sd,dt), W=lgWay(o,i), lg=lgOut(v.x,v.y,v.z,h,BALL_R+.016*h,W[0],W[1],_lgN); if(o.tk||K.lx===undefined){ K.lx=K.lz=0; if(K.fv) K.fv.lx=K.fv.lz=0; } { const l=Math.hypot(lg.x,lg.z), f=l>.10*h?.10*h/l:1; { const V_=K.fv||(K.fv={}); K.lx=tcFol(K.lx,V_.lx||0,lg.x*f,30,dt); V_.lx=_tcFv; K.lz=tcFol(K.lz,V_.lz||0,lg.z*f,30,dt); V_.lz=_tcFv; } lgHard(v.x+K.lx,v.y,v.z+K.lz,h,W,7*dt); K.lx+=_lgO.x; K.lz+=_lgO.z; } if(b>0||g>0){ _ex.x+=v.x-x; _ex.z+=v.z-z; } _ex.x+=K.lx; _ex.z+=K.lz; { const S=pos[cl+1], L=(B.off[cl+2].length()+B.off[cl+3].length()+B.hand*.46)*h*.95, X=_pp[i].x+_ex.x-S.x, Z=_pp[i].z+_ex.z-S.z, y=S.y-Math.sqrt(Math.max(0,L*L-X*X-Z*Z)); if(_pp[i].y+_ex.y<y) _ex.y=y-_pp[i].y; } K.d.copy(_ex); } /* an arm that has to go round the knee does not come down as far */ nb=o.ga?0:o.ph===1?(o.push>0?lerp(.34,-.55,smooth((o.rt/o.rT-.35)/.65)):.38):o.t<.11?-.72:o.left<.13?.32:-.05; nw=o.ph===1||o.left<.22?1:.5; motDown(nd,o.ga?.2:DRB.dn); if(o.ph===1&&o.wk&&o.wk.on&&o.wk.a!==undefined&&p.mv&&p.mv.type==='spin'){ const c=hdHips(pos), w=o.wk.k, a=Math.sin(o.wk.a)*sd, b=Math.cos(o.wk.a), k=-HD_SN.n; nd.x+=((c.sx*a-c.sz*b)*k-nd.x)*w; nd.y+=(-Math.sqrt(1-k*k)-nd.y)*w; nd.z+=((c.sz*a+c.sx*b)*k-nd.z)*w; nd.normalize(); } else if(o.ph===1&&o.wk&&o.wk.on){ const c=hdHips(pos), w=o.wk.k, k=HD_BK.n*(i?1:-1); nd.x+=(c.sx*k-nd.x)*w; nd.y+=(-.78-nd.y)*w; nd.z+=(c.sz*k-nd.z)*w; nd.normalize(); } fg[i]=o.ph===1||o.left<.09?'ball':'open'; }
    else {
    { const y=1.3863/.085, e=Math.exp(-y*dt), j=_rj.copy(K.u).addScaledVector(K.d,y); K.d.addScaledVector(j,dt).multiplyScalar(e); K.u.addScaledVector(j,-y*dt).multiplyScalar(e); }   // what is left of the last reach
    if(on){ aim(_ex); if(HS&&HS.of) nd.copy(HS.n[i]); else nd.set(o.x,o.y,o.z).sub(_pp[i]).sub(_ex); if(nd.lengthSq()>1e-6){ nd.normalize(); nw=HS?1:mode===3?lerp(.8,1,cock):0; } else nd.copy(A.nor); if(!K.on){ K.on=true; const l=_ex.distanceTo(K.d); K.r.w=K.r.v=K.r.T=0; K.D=clamp(.045+.42*l/h,.05,.24); if(fresh&&(HS===m.hg||HS===m.hp)&&HS.g0&&HS.g0[i]) K.r.w=1; } /* a hand that is on the ball already stays on it, whatever the arm under it does */ const g=motRamp(K.r,1,K.D,K.D,dt); _ex.multiplyScalar(g).addScaledVector(K.d,1-g); fg[i]='ball'; }
    else { if(K.on){ K.on=false; K.d.copy(K.c); K.u.copy(K.v); const l=K.u.length(); if(l>5.5) K.u.multiplyScalar(5.5/l); } _ex.copy(K.d); }
    let l=_ex.length(); const mx=.45*h; if(l>mx) _ex.multiplyScalar(mx/l); if(dt>0) K.v.subVectors(_ex,K.c).multiplyScalar(inv); K.c.copy(_ex); }
    if(K.nw===undefined) K.nw=0; { const V_=K.fv||(K.fv={}); K.nw=tcFol(K.nw,V_.nw||0,nw,20,dt); V_.nw=_tcFv; } if(!K.nd) K.nd=new THREE.Vector3().copy(nd); if(nw>0){ if(K.nw<.01||!(dt>0)) K.nd.copy(nd); else motSlerp(K.nd,nd,1-Math.exp(-dt*(o.ph===2?60:30)),K.nd); } else if(K.nw<.01) K.nd.copy(A.nor);
    { const on=drb&&o.ph===1&&o.hd===i&&p.mv&&p.mv.type==='spin'?1:0; if(on||K.pw>0){ if(K.pw===undefined) K.pw=0; { const V_=K.fv||(K.fv={}); K.pw=tcFol(K.pw,V_.pw||0,on,on?26:14,dt); V_.pw=_tcFv; } if(!on&&K.pw<.01) K.pw=0; const E=HD_SN.elb, X=_own[18], Z=_own[19]; A.pole.lerp(_ow.set(sd*E[0]*Z-E[2]*X,-E[1],-sd*E[0]*X-E[2]*Z),clamp(K.pw,0,1)).normalize(); } }   // in a spin the elbow stays out beside him, a little behind, whatever that arm does in the captured one
    if(_ex.lengthSq()>4e-6||K.nw>.01){ _rk.copy(_ex).add(_pp[i]); motSlerp(A.nor,K.nd,clamp(K.nw,0,1),_nt); if(K.nb===undefined) K.nb=0; { const V_=K.fv||(K.fv={}); K.nb=tcFol(K.nb,V_.nb||0,nb,nb<K.nb?42:26,dt); V_.nb=_tcFv; } if(Math.abs(K.nb)>.01&&K.nw>.01){ const f=_fo1.subVectors(pos[cl+3],pos[cl+2]).normalize(); _nt.multiplyScalar(Math.cos(K.nb)).addScaledVector(f,Math.sin(K.nb)).normalize(); } motHand(cl,sd,A,_rk,_nt,K.nw>.01,h,B,pos,Q); if((drb||m.hp&&(m.hp.on||m.hp.w[i]>0))&&K.nw>.4){ _bpl.copy(A.pole); motOut(m,A,i,sd,cl,B,h,pos,true,0); if(_bpl.distanceToSquared(A.pole)>9e-4) motHand(cl,sd,A,_rk,_nt,true,h,B,pos,Q); } }
    if(dt>0){ if(drb&&o.rd===i) K.hv.copy(o.RV); else if(drb&&o.ph===2&&o.guide===i) K.hv.copy(o.V); else K.hv.subVectors(A.palm,K.ha).multiplyScalar(inv); } K.ha.copy(A.palm);   // where this hand is, seen from the player, and how it moves
    K.sq=K.sq||new THREE.Vector3(); K.sp=K.sp||new THREE.Vector3(); K.sq.copy(K.sp); K.sp.copy(A.palm).addScaledVector(A.nor,BALL_R*.985); }
  if(drb&&o.ph===1){ const K=N[o.hd], G=o.G, V=o.GU||(o.GU=new THREE.Vector3());   // exactly in the hand that is drawn; what is missing when it arrives fades out
    if(o.tk){ o.tk=false; G.set(o.x,o.y,o.z).sub(K.sp); if(dt>0&&had0){ V.set(o.vx||0,o.vy||0,o.vz||0).addScaledVector(_ex.subVectors(K.sp,K.sq),-inv); const l=V.length(); if(l>8) V.multiplyScalar(8/l); } else V.set(0,0,0); }
    else { const y=30, e=Math.exp(-y*dt); for(const k of ['x','y','z']){ const j=V[k]+G[k]*y; G[k]=e*(G[k]+j*dt); V[k]=e*(V[k]-j*y*dt); } }
    o.x=K.sp.x+G.x; o.y=Math.max(BALL_R-py,K.sp.y+G.y); o.z=K.sp.z+G.z; }
  if(dt>0){ o.vx=(o.x-qx)*inv; o.vy=(o.y-qy)*inv; o.vz=(o.z-qz)*inv; }
  if(!has) return fg;
  if(dt>0) o.fv0=Math.max((o.fv0||0)*Math.exp(-dt*3),-o.vy); if(o.hit){ o.hit=false; if(py<.05&&dt>0) sDribble(o.fv0); o.fv0=0; } if(mode===5){ const dn=o.y<qy-1e-4; if(m.fell&&!dn&&o.y<BALL_R+.12*h&&py<.05&&dt>0){ sDribble(o.fv0); o.fv0=0; } m.fell=dn; } else m.fell=false;   // fv0: how fast it came down, for the sound
  p.vb=p.vb||{}; p.vb.x=o.x; p.vb.y=o.y; p.vb.z=o.z; p.vbT=game.time; return fg;
}
function motHand(cl,sd,A,P,n,turn,h,B,pos,Q){   // bring the palm to P; the hand turns until it looks along n, as far as forearm and wrist let it
  for(let it=0;it<5;it++){ if(turn&&it<3){ const u=hdOf(A.rel,sd,_hd).u; hdLook(n,Q[cl+2],sd,_hd.t,HD,_he); hdTo(_he.t,_he.e,u,sd,A.rel); Q[cl+3].copy(Q[cl+2]).multiply(motWrist(A.rel,sd)); motPalm(A,cl,sd,h,B,pos,Q); }
    const e=_ex.copy(P).sub(A.palm); if(it&&e.lengthSq()<1.5e-6) break; A.W.copy(pos[cl+3]).add(e); motArm(cl,sd,A,null,h,B,pos,Q); motPalm(A,cl,sd,h,B,pos,Q); }
}
const _hxz=['x','z'], _nd=new THREE.Vector3(), _nt=new THREE.Vector3(), _exu=[['ex','ux'],['ey','uy'],['ez','uz']], _rj=new THREE.Vector3(), _rk=new THREE.Vector3();
function motHands(p,m){ const a=m.act, v=p.animSp||0; if(p.passAnim>0&&!p.passW) return 'open'; if(a==='shoot') return p.released?(m.fo&&m.fo.w>.1?'snap':'follow'):'ball'; if(a==='layup') return p.released?'follow':'reach'; if(p.state==='steal') return 'reach'; if(p.state==='jump'||p.hang>0||m.tg[0].src==='catch') return 'open'; if(m.g==='G'&&!p.gs) return 'open'; return v>3?'run':'relax'; }
