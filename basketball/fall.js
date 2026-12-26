// ===== ways of going down =====
// Nobody goes down like the last one. Who is hit on one shoulder is turned round by it and lands on his side: hip, hand, forearm, and he slides on over the floor until it has stopped him.
// Who is run over at full speed does not stop when he sits: it carries him on over his back and one shoulder, and he comes up on his feet again two metres further back. Who has not been hit that hard gets a hand on the floor and pushes himself up again.
// 'sit' is the captured one (claFallAt and claSit, clash.js). 'side', 'roll' and 'catch' are posed here, after everything else has had its say about the body (tcKeep, touch.js), until the captured rise takes over.
// p.fk: {k which way, sd to which side (1: his left), t0 when his feet went from under him, psi how far he is turned round while he falls (rad), Tu from when on the captured rise takes over, T until he stands (s after t0), y0 v0: how high his hips were and how fast they fell}
'use strict';
// in, out: how long it takes him to get into the pose, and out of it into the captured rise (s); rise: the frames of the captured rise for each way, and how fast it is played; turn: the way he falls to in the poses (deg), and how far he may be turned round at most (rad); line: from where to where he reaches (m, LAY)
const FDN={on:true, in:.15, out:.28, rise:{side:[42,104,1.55],roll:[80,104,1.3],catch:[82,104,1.35]}, Tu:{side:.98,roll:1.22,catch:.68}, turn:[103,.95], line:{roll:[-.45,.45],catch:[-.25,.55]}, lab:null, labS:0, way:null};
// One pose. Angles in degrees, lengths in body heights, for a man who goes to his left. lean: which way his head goes (0 forward, 90 to his left, 180 backwards), how far (90: he lies), how far he is turned round his own axis; back: chest against hips, forward, to the left, turned; head: the same against the chest;
// hip: where his hips are over the place the rules have him at (left, up, forward; up: only for 'catch', the others fall until something of them is on the floor). L, R: a leg: thigh forward, thigh outwards, knee turned outwards, knee bent, toes down; Lf, Rf: how much the foot stands on the floor, and where.
// l, r: where the palm is seen from the shoulder, in the frame of the chest (outwards, up, forward); lf, rf: how much it is on the floor, and where; lp, rp: which way the elbow points (outwards, up, forward, in the frame of the chest). What a pose does not say stays as it was in the one before
const FDG={lean:[0,3,1],back:[3,3,1],head:[6,3,1],hip:[9,3,0],L:[12,5,1],Lf:[17,3,0],R:[20,5,1],Rf:[25,3,0],l:[28,3,0],lf:[31,3,0],lp:[34,3,0],r:[37,3,0],rf:[40,3,0],rp:[43,3,0]}, FDC=46;
const FDW={
  side:[
    {t:0,   lean:[104,14,0],  back:[8,0,0],    head:[-4,-8,0],  hip:[0,0,0], L:[26,5,8,46,0],    Lf:[0,.06,.06], R:[14,9,5,34,0],    Rf:[0,-.12,.05], l:[.20,-.20,.10], lf:[0,.46,-.05], lp:[.5,.1,-.8], r:[.20,-.16,.14], rf:[0,.36,.24], rp:[.7,-.5,-.4]},
    {t:.14, lean:[104,32,-5], back:[12,-6,0],  head:[0,-14,0],  L:[46,7,10,86,-5],   R:[20,22,10,36,18],  l:[.22,-.25,-.03], r:[.27,.03,.12]},
    {t:.27, lean:[102,52,-12],back:[14,-10,-5],head:[6,-18,10], L:[70,12,24,108,14], R:[34,31,10,30,30],  l:[.20,-.29,-.03], lf:[.6,.48,-.06], r:[.25,.12,.16]},
    {t:.36, lean:[100,64,-18],back:[11,-14,-8],head:[8,-20,12], L:[79,14,34,110,20], R:[42,33,10,36,30],  lf:[1,.50,-.05], r:[.20,.10,.22]},
    {t:.47, lean:[98,79,-22], back:[7,-20,-12],head:[10,-26,10],L:[79,10,35,96,20],  R:[56,36,10,34,34],  lf:[1,.49,.02], r:[.14,.03,.27]},
    {t:.62, lean:[98,77,-14], back:[12,-18,-10],head:[12,-24,12],L:[82,4,30,90,20],  R:[60,12,0,64,12],   lf:[1,.47,.04], r:[.05,-.14,.29], rf:[.7,.33,.25]},
    {t:.80, lean:[98,68,-6],  back:[18,-14,-6],head:[10,-18,8], L:[86,4,30,94,10],   R:[72,4,0,88,0],     lf:[1,.44,.02], rf:[.7,.31,.24]},
    {t:1.0, lean:[94,42,0],   back:[24,-6,0],  head:[4,-10,0],  L:[98,10,34,108,0],  R:[90,8,0,104,0],    lf:[1,.38,-.06], r:[.12,-.20,.20], rf:[0,.31,.24]},
    {t:1.3, lean:[90,20,0],   back:[28,0,0],   head:[0,-4,0],   L:[100,12,30,112,0], R:[98,12,10,110,0],  lf:[1,.32,-.10]}],
  roll:[
    {t:0,   lean:[180,12,0],  back:[6,0,0],    head:[2,0,0],    hip:[0,0,0], L:[24,4,6,40,0],    Lf:[0,.06,.06], R:[12,4,6,32,0],    Rf:[0,-.06,.05], l:[.22,-.16,.12], lf:[0,.17,0], lp:[.8,-.4,-.4], r:[.19,-.12,.18], rf:[0,-.17,0], rp:[.8,-.4,-.4]},
    {t:.18, lean:[180,30,0],  back:[16,0,0],   head:[10,0,0],   L:[46,6,8,48,-4],    R:[34,6,8,40,-4],    l:[.27,-.06,.08], r:[.22,.02,.18]},
    {t:.34, lean:[180,46,0],  back:[30,0,0],   head:[26,0,0],   L:[60,8,10,42,0],    R:[52,8,10,36,0],    l:[.25,-.10,.14], r:[.19,.00,.22]},
    {t:.50, lean:[180,84,0],  back:[50,4,0],   head:[42,-10,0], L:[112,8,10,88,16],  R:[100,8,10,66,16],  l:[.16,.08,.18], r:[.14,.08,.20]},
    {t:.62, lean:[182,128,0], back:[60,10,6],  head:[46,-26,0], L:[127,8,8,92,26],   R:[114,8,8,62,26],   l:[.10,.20,.08], r:[.10,.20,.08]},
    {t:.76, lean:[184,186,0], back:[58,12,8],  head:[48,-30,0], L:[126,8,8,74,10],   R:[110,8,8,48,10],   l:[.10,.22,.10], r:[.10,.22,.10]},
    {t:.90, lean:[183,238,0], back:[52,6,4],   head:[38,-14,0], L:[126,8,8,98,-14],  R:[112,8,8,80,-14],  l:[.10,.16,.22], r:[.10,.16,.22]},
    {t:1.04,lean:[180,290,0], back:[42,0,0],   head:[8,0,0],    L:[124,12,12,110,-18],R:[112,12,12,98,-18],l:[.10,-.06,.30], r:[.10,-.06,.30]},
    {t:1.18,lean:[180,330,0], back:[36,0,0],   head:[-14,0,0],  L:[106,12,14,116,-10],R:[94,12,14,104,-10],l:[.10,-.18,.24], r:[.10,-.18,.24]},
    {t:1.40,lean:[180,350,0], back:[36,0,0],   head:[-16,0,0],  L:[90,12,14,106,0],  R:[80,12,14,98,0]}]
,
  catch:[
    {t:0,   lean:[150,12,0],  back:[8,0,0],    head:[0,0,0],    hip:[0,.47,-.02], L:[34,6,10,46,0], Lf:[1,.09,.10], R:[26,8,8,38,0],    Rf:[1,-.11,.06], l:[.20,-.18,.08], lf:[0,.22,-.34], lp:[.6,.1,-.8], r:[.20,-.10,.18], rf:[0,-.2,.2], rp:[.7,-.5,-.4]},
    {t:.14, lean:[150,28,-4], back:[14,-4,0],  head:[4,-4,0],   hip:[0,.38,-.05], L:[54,8,14,74,0], Lf:[1,.10,.14], R:[46,10,12,62,0],  Rf:[1,-.13,.13], l:[.16,-.27,-.08], r:[.25,.02,.17]},
    {t:.28, lean:[150,42,-8], back:[18,-6,0],  head:[10,-6,0],  hip:[0,.25,-.07], L:[68,10,18,98,0], Lf:[1,.11,.18], R:[62,14,14,86,0],  Rf:[1,-.15,.18], lf:[.9,.22,-.33], r:[.23,.09,.20]},
    {t:.40, lean:[150,45,-8], back:[24,-8,0],  head:[14,-6,0],  hip:[0,.185,-.06], L:[76,12,20,112,0], R:[72,16,14,100,0], lf:[1,.22,-.33], r:[.18,.05,.25]},
    {t:.54, lean:[150,31,-4], back:[30,-4,0],  head:[8,0,0],    hip:[0,.225,-.02], Lf:[1,.11,.16], Rf:[1,-.15,.14], lf:[1,.22,-.32], r:[.14,-.06,.27]},
    {t:.70, lean:[150,5,0],   back:[38,0,0],   head:[-8,0,0],   hip:[0,.31,.00],  Lf:[1,.11,.12], Rf:[1,-.13,.09], l:[.12,-.24,.12], lf:[0,.22,-.30], r:[.13,-.16,.24]},
    {t:.95, lean:[150,-8,0],  back:[38,0,0],   head:[-12,0,0],  hip:[0,.41,.00],  Lf:[1,.10,.08], Rf:[1,-.12,.05]}]
};
const FDF={side:[[.92,-.38],[.25,.97]]};   // which way the fingers point when that hand is flat on the floor (left, forward); not said: on from the arm
const _fdv=Array.from({length:14},()=>new THREE.Vector3()), _fdq=Array.from({length:3},()=>new THREE.Quaternion()), _fdP=Array.from({length:22},()=>new THREE.Vector3()), _fdQ=Array.from({length:22},()=>new THREE.Quaternion()), _fdR=new Float32Array(FDC), _fdX=new THREE.Vector3(1,0,0), _fdY=new THREE.Vector3(0,1,0), _fdZ=new THREE.Vector3(0,0,1), _fdE=[new THREE.Vector3(),new THREE.Vector3()];
function fdnCurve(L){   // the poses as rows of numbers, and how fast each number changes at each of them: smooth, and never past a pose
  let a=new Float32Array(FDC+1); const n=L.length, K=L.map(r=>{ a=Float32Array.from(a); a[0]=r.t; for(const k in r) if(FDG[k]) for(let i=0;i<FDG[k][1];i++) a[1+FDG[k][0]+i]=r[k][i]*(FDG[k][2]?Math.PI/180:1); return a; }), M=K.map(()=>new Float32Array(FDC+1));
  for(let j=1;j<=FDC;j++) for(let i=1;i<n-1;i++){ const h0=K[i][0]-K[i-1][0], h1=K[i+1][0]-K[i][0], d0=(K[i][j]-K[i-1][j])/h0, d1=(K[i+1][j]-K[i][j])/h1; M[i][j]=d0*d1<=0?0:Math.sign(d0)*Math.min(Math.abs(d0*h1+d1*h0)/(h0+h1),3*Math.min(Math.abs(d0),Math.abs(d1))); } return {K,M};
}
function fdnAt(C,t,o){ const K=C.K, M=C.M; let i=0; while(i<K.length-2&&t>K[i+1][0]) i++; const a=K[i], b=K[i+1], h=b[0]-a[0], u=clamp((t-a[0])/h,0,1), u2=u*u, u3=u2*u, p0=2*u3-3*u2+1, m0=(u3-2*u2+u)*h, p1=3*u2-2*u3, m1=(u3-u2)*h; for(let j=0;j<FDC;j++) o[j]=p0*a[j+1]+m0*M[i][j+1]+p1*b[j+1]+m1*M[i+1][j+1]; return o; }
const fdnWay=k=>(FDN.way||(FDN.way={side:fdnCurve(FDW.side),roll:fdnCurve(FDW.roll),catch:fdnCurve(FDW.catch)}))[k];
// how thick he is around his joints: how far each of them stays above the floor (body heights)
const FDH=[[0,.062],[2,.064],[3,.066],[4,.040],[5,.055],[7,.036],[11,.036],[14,.056],[18,.056],[15,.030],[19,.030],[16,.024],[20,.024],[17,.012],[21,.012]], FDB=[[0,.14],[2,.16],[3,.28],[5,.08],[14,.05],[18,.05],[15,.08],[19,.08],[16,.04],[20,.04]];
function fdnElbow(S,W,l1,l2,pole,y0){   // an elbow that would be under the floor is turned round the line from shoulder to wrist, just as far as it takes to lie on it
  const u=_fdE[0].subVectors(W,S), d=clamp(u.length(),.05,(l1+l2)*.999); u.normalize(); const a=(l1*l1-l2*l2+d*d)/(2*d), r=Math.sqrt(Math.max(0,l1*l1-a*a)), e=pole.addScaledVector(u,-pole.dot(u)); if(e.lengthSq()<1e-6) e.set(u.y,-u.x,0); e.normalize(); const g=_fdE[1].crossVectors(u,e), y=S.y+a*u.y, q=Math.hypot(e.y,g.y)*r; if(q<1e-4||y+r*e.y>=y0) return;
  const m=Math.atan2(g.y,e.y), b=Math.acos(clamp((y0-y)/q,-1,1)), t=m>0?Math.max(0,m-b):Math.min(0,m+b), c=Math.cos(t), s=Math.sin(t); pole.multiplyScalar(c).addScaledVector(g,s); }
function fdnPose(p,pos,Q,F,t,w){   // w: how much of him is in it. Trunk and legs first, with his hips at zero; then he is let down until something of him touches the floor; then the hands that hold him
  const R=fdnAt(fdnWay(F.k),t,_fdR), B=p.rig.B, h=p.h, off=B.off, par=B.par, P=_fdP, q=_fdQ, V=_fdv, T=_fdq[0], fk=i=>P[i].copy(off[i]).multiplyScalar(h).applyQuaternion(q[par[i]]).add(P[par[i]]), tw=(o,a,b,c)=>o.multiply(T.setFromAxisAngle(_fdX,a)).multiply(T.setFromAxisAngle(_fdZ,-b)).multiply(T.setFromAxisAngle(_fdY,c));
  q[0].setFromAxisAngle(V[0].set(Math.cos(R[0]),0,-Math.sin(R[0])),R[1]).multiply(T.setFromAxisAngle(_fdY,R[2])); for(let k=1;k<4;k++){ const e=k===1?.3:k===2?.65:1; tw(q[k].copy(q[0]),R[3]*e,R[4]*e,R[5]*e); } tw(q[5].copy(q[3]),R[6],R[7],R[8]); q[4].copy(q[3]).slerp(q[5],.5);
  P[0].set(0,0,0); for(let k=1;k<6;k++) fk(k);
  for(let i=0;i<2;i++){ const sd=i?-1:1, th=i?18:14, cl=i?10:6, o=12+i*8, a=R[o], b=R[o+1], c=R[o+2], n=R[o+3], d=V[0].set(sd*Math.sin(b),-Math.cos(b)*Math.cos(a),Math.cos(b)*Math.sin(a)), k=V[1+i].set(0,Math.sin(a),Math.cos(a)), m=V[3].crossVectors(d,k); fk(th);
    k.multiplyScalar(Math.cos(c)).addScaledVector(m,-sd*Math.sin(c)).normalize(); const s=V[4].copy(d).multiplyScalar(Math.cos(n)).addScaledVector(k,-Math.sin(n)); d.applyQuaternion(q[0]); k.applyQuaternion(q[0]); s.applyQuaternion(q[0]); P[th+1].copy(P[th]).addScaledVector(d,B.len[th+1]*h); P[th+2].copy(P[th+1]).addScaledVector(s,B.len[th+2]*h);
    const hn=V[5].crossVectors(k,d); aimQ(q[th],th,d,hn); aimQ(q[th+1],th+1,s,hn); q[th+2].copy(q[th+1]).multiply(T.setFromAxisAngle(_fdX,R[o+4])); q[th+3].copy(q[th+2]); fk(th+3);
    const up=smooth((R[28+i*9+1]+.02)/.22); q[cl].copy(q[3]).multiply(T.setFromAxisAngle(_fdZ,sd*.35*up)); fk(cl); fk(cl+1); }
  let y=-9, e=0; for(const [j,r] of FDH){ const n=r*h-(j===5?P[5].y+V[6].set(0,.055*h,.012*h).applyQuaternion(q[5]).y:P[j].y)-(j===16||j===17?R[17]:j===20||j===21?R[25]:0)*2*h; y=y<-8?n:(y+n)/2+Math.sqrt((y-n)*(y-n)/4+1e-5); }   // e: nothing yet
  const own=F.k==='catch', g=own?R[10]*h:F.y0-F.v0*t-4.905*t*t, Y=y>g?y:g; let cx=0, cz=0; if(F.k==='roll'){ for(const [j,u] of FDB){ cx+=P[j].x*u; cz+=P[j].z*u; } const u=smooth(t/.3); cx*=u; cz*=u; } const dx=R[9]*h-cx, dz=R[11]*h-cz; for(let i=0;i<22;i++){ P[i].x+=dx; P[i].y+=Y; P[i].z+=dz; }
  for(let i=0;i<2;i++){ const f=clamp(R[17+i*8],0,1), th=i?18:14, H=P[th]; if(f<.002) continue; const l1=B.len[th+1]*h, l2=B.len[th+2]*h, L=l1+l2, sd=i?-1:1, A=V[6].copy(P[th+2]).lerp(V[7].set(R[18+i*8]*h,B.rest[th+2].y*h,R[19+i*8]*h),f), l=A.distanceTo(H), m=.93*L, u=.05*L; if(l>m) A.sub(H).multiplyScalar((m+u*(1-Math.exp((m-l)/u)))/l).add(H);
    const pole=V[1+i], k=ik(H,A,l1,l2,pole), d=V[8].subVectors(A,H).normalize(), hn=V[9].crossVectors(pole,d); P[th+1].set(k.B.x,k.B.y,k.B.z); P[th+2].set(k.C.x,k.C.y,k.C.z); aimQ(q[th],th,V[10].subVectors(P[th+1],H),hn); aimQ(q[th+1],th+1,V[11].subVectors(P[th+2],P[th+1]),hn); q[th+2].slerp(_fdq[1].setFromAxisAngle(_fdY,sd*.30),f); q[th+3].copy(q[th+2]); fk(th+3); }   // a foot that stands: the knee bends as far as it has to
  for(let i=0;i<2;i++){ const sd=i?-1:1, cl=i?10:6, o=28+i*9, S=P[cl+1], C=V[6].set(sd*R[o],R[o+1],R[o+2]).multiplyScalar(h).applyQuaternion(q[3]).add(S), f=clamp(R[o+3],0,1), W=V[7]; if(f>0) C.lerp(W.set(R[o+4]*h,.012*h,R[o+5]*h),f); C.y=Math.max(C.y,.012*h);
    const low=1-smooth((C.y/h-.02)/.10), A=V[8].subVectors(C,S).normalize(), N=V[9].set(-sd*.75,-.35,.25).applyQuaternion(q[3]).lerp(W.set(-sd*.10,-1,0),low), pole=V[10].set(sd*R[o+6],R[o+7],R[o+8]).applyQuaternion(q[3]); if(low>0){ const D=FDF[F.k]; if(D) A.lerp(W.set(D[i][0],-.04,D[i][1]),low).normalize(); else { A.y*=1-.94*low; if(A.x*A.x+A.z*A.z<.02) A.set(sd*.5,A.y,.6); A.normalize(); } } N.addScaledVector(A,-N.dot(A)).normalize(); divHand(q[cl+3],sd,A,N);
    W.copy(C).addScaledVector(A,-B.hand*.5*h).addScaledVector(N,-.012*h); { const l=W.distanceTo(S), L=(B.len[cl+2]+B.len[cl+3])*h, m=.90*L, q=.075*L; if(l>m) W.sub(S).multiplyScalar((m+q*(1-Math.exp((m-l)/q)))/l).add(S); } fdnElbow(S,W,B.len[cl+2]*h,B.len[cl+3]*h,pole,.024*h); const k=ik(S,W,B.len[cl+2]*h,B.len[cl+3]*h,pole); P[cl+2].set(k.B.x,k.B.y,k.B.z); P[cl+3].set(k.C.x,k.C.y,k.C.z);
    const ua=V[11].subVectors(P[cl+2],S), fo=V[12].subVectors(P[cl+3],P[cl+2]), hn=V[13].crossVectors(pole,V[5].subVectors(P[cl+3],S).normalize()); aimQ(q[cl+1],cl+1,ua,hn); aimQ(q[cl+2],cl+2,fo,hn); }
  const sw=F.sd<0, a=F.psi*smooth(t/.34)*(1-smooth((t-F.Tu)/.6)), qy=_fdq[1].setFromAxisAngle(_fdY,sw?-a:a), oy=p.rig.g.position.y, X=_fdq[2], L=[V[6].copy(pos[16]),V[7].copy(pos[20])]; const at=(o,j)=>{ o.copy(P[sw?MOT.SW[j]:j]); if(sw) o.x=-o.x; o.applyQuaternion(qy); o.y-=oy; return o; };
  const kn=[V[8].copy(pos[15]).lerp(at(V[0],15),w),V[9].copy(pos[19]).lerp(at(V[0],19),w)]; L[0].lerp(at(V[0],16),w); L[1].lerp(at(V[0],20),w); pos[0].lerp(at(V[0],0),w); for(let i=0;i<22;i++){ X.copy(q[sw?MOT.SW[i]:i]); if(sw){ X.y=-X.y; X.z=-X.z; } X.premultiply(qy); if(w>.999) Q[i].copy(X); else Q[i].slerp(X,w); }
  if(w<.999) for(let i=0;i<2;i++){ const th=i?18:14, H=V[1].copy(off[th]).multiplyScalar(h).applyQuaternion(Q[0]).add(pos[0]), pole=V[2].copy(kn[i]).sub(H).addScaledVector(V[3].copy(L[i]).sub(H),-.5), d=V[4].copy(L[i]).sub(H).normalize(), k=ik(H,L[i],B.len[th+1]*h,B.len[th+2]*h,pole), kx=k.B.x, ky=k.B.y, kz=k.B.z, ax=k.C.x, ay=k.C.y, az=k.C.z, hn=V[5].crossVectors(pole.normalize(),d); if(hn.lengthSq()<1e-5) continue; aimQ(Q[th],th,V[10].set(kx-H.x,ky-H.y,kz-H.z),hn); aimQ(Q[th+1],th+1,V[11].set(ax-kx,ay-ky,az-kz),hn); }   // on the way into it and out of it his feet stay on the floor
  for(let i=1;i<22;i++) pos[i].copy(off[i]).multiplyScalar(h).applyQuaternion(Q[par[i]]).add(pos[par[i]]);
}
{ const f=tcKeep; tcKeep=function(p,pos,Q,dt){ const F=p.fk; if(F&&p.fall>0&&F.k!=='sit'){ const t=game.time-F.t0, w=smooth(t/FDN.in)*(1-smooth((t-F.Tu)/FDN.out)); if(w>0){ fdnPose(p,pos,Q,F,t,w); if(w>.3) for(let i=0;i<2;i++) humFingers(p.rig,i,'open',1-Math.exp(-dt*24),0,p.num); } } f(p,pos,Q,dt); }; }
{ const f=motAction; motAction=function(p,m){ const F=p.fk; if(!F||F.k==='sit'||!(p.fall>0)) return f(p,m); const [a,b,r]=FDN.rise[F.k], t=game.time-F.t0, mir=F.sd>0?1:0; if(t<.28) return f(p,m); m.fallD=0; return {T:MOT.byTag.rise[0],f:clamp(a+Math.max(0,t-F.Tu)*30*r,a,b),mir,k:'rise'}; }; }
// ---------- which way ----------
// how likely each way is. sit: always 1; side: from straight behind him, so much more when he is thrown to one side, and how much less he sits then; roll: how much, from how fast on (m/s) and how much faster until it counts in full; catch: how much, up to which speed, and how much faster until not at all; air: out of the air, instead of sit, side, catch; ankles: who has lost his feet without being touched;
// again: what is left of it when the last one went down like this; save: hit this hard (m/s) and not knocked over, how often he needs a hand on the floor to stay up; run: who goes backwards faster than this (m/s) cannot do that: so often it takes him over his back, else he only stumbles; way: how fast he goes while he rolls, at least and at most (m/s), from when to when, and how long it takes to stop (s)
const FDP={side:[.75,2.6,.85], roll:[3,1.6,.7], catch:[.9,.9,.8], air:[.8,1.2,.7], ankles:[.5,1.2,0], again:.3, save:[1.75,.55], run:[2.7,.6], way:[2.1,2.8,.30,.95,.25], last:''};
const fdnBack=(p,v)=>v>1&&-(p.vx*Math.sin(p.yaw)+p.vz*Math.cos(p.yaw))>.72*v&&divRoom(p,p.vx/v,p.vz/v,FDP.way[0],1,9)&&divEnd(p,p.vx/v,p.vz/v,FDP.way[0],1)>0;   // is there room behind him to go over his back, and does he go that way?
function fdnPick(p,v,x){   // x: how fast he goes to his left
  const lat=v>.3?Math.abs(x)/v:0, air=p.fvT===game.time, hit=air||!!p.kb||game.time-(p.clashT??-9)<1, me=hit?air?FDP.air:null:FDP.ankles, L=[['sit',me?me[0]:1-FDP.side[2]*lat*lat],['side',me?me[1]:FDP.side[0]+FDP.side[1]*lat*lat],['catch',me?me[2]:FDP.catch[0]*(1-smooth((v-FDP.catch[1])/FDP.catch[2]))],['roll',me?0:FDP.roll[0]*smooth((v-FDP.roll[1])/FDP.roll[2])]];
  if(L[3][1]>0&&!fdnBack(p,v)) L[3][1]=0; let n=0; for(const q of L){ if(q[0]===FDP.last) q[1]*=FDP.again; n+=q[1]; } n*=Math.random(); for(const q of L) if((n-=q[1])<=0) return q[0]; return 'sit';
}
function fdnStart(p,k){   // his feet have gone from under him: how he goes down
  const v=Math.hypot(p.vx,p.vz), c=Math.cos(p.yaw), s=Math.sin(p.yaw), x=p.vx*c-p.vz*s, z=p.vx*s+p.vz*c, P=p.rig&&p.rig.p66&&p.rig.p66[1], o=p.clO; let sd=v>.3&&Math.abs(x)>.3*v?Math.sign(x):o&&game.time-(p.clashT??-9)<1?((o.x-p.x)*c-(o.z-p.z)*s>0?1:-1):p.idx&1?1:-1;   // pushed to one side he falls to that side; from the front the shoulder that was hit goes back, and he lands on that one
  if(FDN.lab){ k=FDN.lab; sd=FDN.labS||sd; } else if(!k) k=fdnPick(p,v,x); FDP.last=k;
  const F=p.fk={k,sd,t0:game.time,psi:0,Tu:FDN.Tu[k]||0,T:p.fall,y0:P?clamp(p.rig.g.position.y+P.y,.3*p.h,1.2*p.h):.5*p.h,v0:p.vy<0?-p.vy:0}; if(k==='sit') return F;
  const [a,b,r]=FDN.rise[k], w=Math.atan2(x*sd,z); F.T=F.Tu+(b-a)/30/r; p.fall=p.fall0=F.T; if(k==='side') F.psi=clamp(angDiff(FDN.turn[0]*Math.PI/180,w),-.4,FDN.turn[1]); else F.psi=clamp(angDiff(k==='roll'?Math.PI:2.62,w),-.65,.65); return F;
}
function fdnStep(p){   // once per step of the rules, as long as he is down
  if(!FDN.on||p.dv) return; if(!(p.fall>0)){ p.fk=null; return; } const F=p.fk||fdnStart(p); if(F.k!=='roll') return; const t=game.time-F.t0, W=FDP.way, v=Math.hypot(p.vx,p.vz); if(t>=W[2]&&!F.v) F.v=clamp(v,W[0],W[1]); const to=F.v?F.v*(1-smooth((t-W[3])/W[4])):0; if(to>.02&&v>.05){ p.vx*=to/v; p.vz*=to/v; }   // it is his own weight that carries him over: the floor does not brake him before he has his feet under him
  if(!F.up&&t>1){ F.up=true; claThud(.3,p.x,.1,p.z); }
}
function layEnds(f,o){   // where his head and his feet are, seen from his hips, that is from the place the rules have him at (m)
  const F=f.fk, s=Math.sin(f.yaw), c=Math.cos(f.yaw); if(F&&!f.dv&&F.k==='side'){ const u=1-smooth((game.time-F.t0-F.Tu)/.3), a=f.yaw+F.sd*(1.75+F.psi), b=f.yaw+F.sd*(F.psi-1)*u, l=.65+.15*u; o[0]=Math.sin(a)*.62*u; o[1]=Math.cos(a)*.62*u; o[2]=Math.sin(b)*l; o[3]=Math.cos(b)*l; return o; }   // on his side his legs are at an angle to his trunk, until he sits up
  const l=f.dv?DIV.line:F&&F.k==='roll'?FDN.line.roll:F&&F.k==='catch'?FDN.line.catch:LAY.line; o[0]=s*l[0]; o[1]=c*l[0]; o[2]=s*l[1]; o[3]=c*l[1]; return o;
}
