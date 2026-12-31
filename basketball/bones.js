// More bones for the people. The game moves 22 joints and human.js makes 66 bones of them; those stay as they are. Here 32 more follow from the 66 (numbers 66 to 97 in the same texture, which has
// room for 100), so that nothing that poses a body has to know of them:
//   half joints  shoulder, elbow, wrist, hip, knee, ankle and the ball of the foot get a bone that turns half as far as the joint. Skin that hangs on the two bones of a joint alone is pulled straight through
//                the bend, and the joint gets thin; with the third it goes round on a curve.
//   muscles      biceps, triceps, forearm, thigh in front and behind, calf: they swell when they pull, and tremble once when the foot comes down.
//   trunk        three half joints between hips and ribs, so that the back bends as one curve, and the chest, which fills with air.
//   palm         closes a little round the ball together with the fingers.
// No file changes for this: which skin belongs to which new bone is worked out from the old weights when a person is loaded, the same way for skin, cloth, shoes and shadow, so that they stay together.
'use strict';
const BN={N:66,MAX:98,list:[],
  bulk:{bi:1.025,tri:1.035,fore:1.02,quad:1.03,ham:1.04,calf:1.055,sho:1.01},          // how much fuller than the model at rest
  swell:{bi:.12,tri:.09,fore:.055,quad:.065,ham:.065,calf:.095,sho:.035,chest:.085},              // and how much more when a muscle pulls with all it has
  size:{maxiao:1.35,leiming:1.4,baotie:1.35,sga:.75,curry:.75,wemby:.6,jokic:.8,lebron:1.35,durant:.65,ref0:.4,ref1:.4,coach0:.3,coach1:.3},   // the strong men have more of both, the officials less (everybody else 1)
  shake:{w:46,z:.30,k:.24,max:.011}};                                                  // soft tissue: spring (1/s), damping, how much of a jolt it feels, metres
(()=>{ const L=BN.list, add=o=>{ o.i=BN.N+L.length; L.push(o); return o; };
  for(const s of [0,1]){ const a=s?32:10, l=s?60:54;
    // half joints. A, B: the bones on both sides; a, b: whose turn is halved; j: the joint
    add({kind:'half',n:'sho',s,A:[a,a+1,5],B:[a+2,a+3],a:a,b:a+2,j:a+2,ax:[1,1,1]}); add({kind:'half',n:'elb',s,A:[a+2,a+3],B:[a+4,a+5],a:a+3,b:a+4,j:a+4}); add({kind:'half',n:'wri',s,A:[a+4,a+5],B:[a+6],a:a+5,b:a+6,j:a+6});
    add({kind:'half',n:'hip',s,A:[0,1,2],B:[l,l+1],a:0,b:l,j:l}); add({kind:'half',n:'kne',s,A:[l,l+1],B:[l+2,l+3],a:l+1,b:l+2,j:l+2}); add({kind:'half',n:'ank',s,A:[l+2,l+3],B:[l+4],a:l+3,b:l+4,j:l+4}); add({kind:'half',n:'ball',s,A:[l+4],B:[l+5],a:l+4,b:l+5,j:l+5});
    // muscles. A: the bones that carry it; from, to: the joints it lies between; t: where along the way it begins, is thickest (from, to) and ends; z: 1 in front (in the T-pose), -1 behind, 0 all round
    const m=(n,b,from,to,t,z,ax,seg)=>add({kind:'mus',n,s,A:[b,b+1],a:b,b:b+1,j:b+1,from,to,t,z,ax,seg});
    m('bi',a+2,a+2,a+4,[.22,.52,.68,.98],1,[0,1,1],0); m('tri',a+2,a+2,a+4,[.20,.40,.56,.90],-1,[0,1,1],0); m('fore',a+4,a+4,a+6,[-.06,.14,.28,.66],0,[0,1,1],-1);
    m('quad',l,l,l+2,[.10,.40,.68,.97],1,[1,0,1],1); m('ham',l,l,l+2,[.12,.40,.62,.92],-1,[1,0,1],1); m('calf',l+2,l+2,l+4,[-.02,.18,.32,.66],-1,[1,0,1],2);
    add({kind:'palm',n:'palm',s,A:[a+6],a:a+6,b:a+6,j:a+13}); }
    // the trunk comes last: the limbs count from 0, 14 to a side
    for(const [n,k] of [['lum',1],['mid',2],['rib',3]]) add({kind:'half',n,s:0,A:k===1?[0,1]:[k],B:k===3?[5]:[k+1],a:k,b:k+1,j:k+1}); add({kind:'chest',n:'chest',s:0,A:[5],a:5,b:5,j:5,ax:[.55,.25,1]});
  for(const o of L){ o.bulk=(BN.bulk[o.n]||1)-1; o.swell=BN.swell[o.n]||0; o.ax=o.ax||[0,0,0]; } })();

const _bnQ=new THREE.Quaternion(), _bnV=new THREE.Vector3(), _bnE=new THREE.Vector3();
const bnStep=(a,b,x)=>{ x=(x-a)/(b-a); x=x<0?0:x>1?1:x; return x*x*(3-2*x); };
function bnRest(B,F){   // the place of every new bone in the model as it was sculpted. F: the file of the person
  const b=F.num('bind'), q=F.num('tq'), Q=i=>new THREE.Quaternion(q[i*4],q[i*4+1],q[i*4+2],q[i*4+3]);
  for(const o of BN.list) B.inv[o.i]=new THREE.Matrix4().makeRotationFromQuaternion(Q(o.a).slerp(Q(o.b),.5)).multiply(new THREE.Matrix4().makeTranslation(-b[o.j*3],-b[o.j*3+1],-b[o.j*3+2]));
}
function bnSkin(g,B,cloth){   // hands part of the skin of one mesh over to the new bones
  const A=g.attributes, P=A.position.array, J0=A.skinIndex.array, W0=A.skinWeight.array, n=P.length/3, full=W0 instanceof Uint16Array?65535:255, J=new Uint8Array(n*4), W=new W0.constructor(n*4), w=new Float32Array(BN.MAX), used=[], R=B.rest66, v=_bnV, u=_bnE, L=BN.list.filter(o=>!cloth||!['quad','ham','sho'].includes(o.n)), PART=new Int32Array(BN.MAX), ASK=new Int32Array(L.length); { const at=new Map(); L.forEach((o,j)=>{ const q=o.A.join(); if(!at.has(q)) at.set(q,1<<at.size); ASK[j]=at.get(q); for(const i of o.A) PART[i]|=ASK[j]; }); }   // PART: which groups of bones a bone belongs to, one bit for each; ASK: which group a new bone lives on
  const put=(i,x)=>{ if(w[i]===0&&x>0&&!used.includes(i)) used.push(i); w[i]+=x; }, sum=a=>{ let s=0; for(const i of a) s+=w[i]; return s; }, take=(a,x,s)=>{ for(const i of a) if(w[i]>0) w[i]=Math.max(0,w[i]-x*w[i]/s); };
  for(let k=0;k<n;k++){
    used.length=0; for(let j=0;j<4;j++){ const x=W0[k*4+j]/full; if(x>0) put(J0[k*4+j],x); }
    if(used.length===1&&used[0]<10){ J[k*4]=used[0]; W[k*4]=full; w[used[0]]=0; continue; }
    if(w[4]>0){ put(5,w[4]); w[4]=0; }   // the two upper bones of the back always move as one: that leaves room for another
    // between neck and shoulder the skin and the straps of the jersey go with the collarbone and the shoulder blade; the arm pulled at them so hard that the neckline broke when he lifted it
    for(const a of [10,32]){ const y=w[a+2]+w[a+3]; if(y<.004) continue; v.set(P[k*3],P[k*3+1],P[k*3+2]).applyMatrix4(B.inv[a]).add(R[a]); const x=(v.x-R[a+2].x)*(a===32?-1:1), m=cloth?.92*(1-bnStep(-.030,.050,x)):.80*(1-bnStep(-.060,.004,x)); if(m>0){ w[a+2]*=1-m; w[a+3]*=1-m; put(a+1,m*y); } }
    // cloth hangs over the thighs and from the collarbones: what goes on below it is none of its business
    let mark=0; for(let j=0;j<used.length;j++) mark|=PART[used[j]];   // most corners hang on two or three bones, and most new bones have nothing to do with those
    for(let j=0;j<L.length;j++){ if(!(mark&ASK[j])) continue; const o=L[j], a=sum(o.A); if(a<.004) continue;
      if(o.kind==='half'){ const b=sum(o.B); if(b<.004) continue; let h=Math.pow(Math.pow(a,-3)+Math.pow(b,-3),-1/3); let f=1; if(o.n==='sho'){ v.set(P[k*3],P[k*3+1],P[k*3+2]).applyMatrix4(B.inv[o.a]).add(R[o.a]); f=(.02+.88*bnStep(-.035,.045,v.y-R[o.j].y))*bnStep(-.055,.012,(v.x-R[o.j].x)*(o.s?-1:1)); }   // the armpit is a fold and stays one, and the straps of the jersey stay on the collarbone
        h*=f; take(o.A,h,a); take(o.B,h,b); put(o.i,2*h); continue; }
      v.set(P[k*3],P[k*3+1],P[k*3+2]).applyMatrix4(B.inv[o.a]).add(R[o.a]); let x=0;
      if(o.kind==='palm'){ const m=R[o.j], f=R[o.j+6], r=R[o.a]; const t=(v.x-r.x)/(f.x-r.x), z=(m.z-v.z)/Math.max(1e-4,m.z-f.z); x=.9*bnStep(.10,.55,t)*bnStep(-.1,1.1,z); }
      else if(o.kind==='chest'){ const y=(v.y-R[3].y)/(R[6].y-R[3].y); x=.8*bnStep(.0,.45,y)*(1-bnStep(.70,1.0,y))*bnStep(-.02,.07,v.z-R[o.j].z)*(1-bnStep(.10,.17,Math.abs(v.x)))*(1-bnStep(0,.30,1-a-w[10]-w[32])); }
      else { const p=R[o.from], q=R[o.to]; u.copy(q).sub(p); const l2=u.lengthSq(), t=v.sub(p).dot(u)/l2; v.addScaledVector(u,-t); x=.92*bnStep(o.t[0],o.t[1],t)*(1-bnStep(o.t[2],o.t[3],t)); if(o.z&&x>0){ const r=v.length()||1e-6; x*=bnStep(-.35,.55,v.z*o.z/r); } }
      if(x>.004){ x*=a; take(o.A,x,a); put(o.i,x); } }
    // four bones for every corner. The weakest go, and the others give as much as the strongest of those had: so a bone fades out on its way over the skin and never drops out at a line
    used.sort((a,b)=>w[b]-w[a]); let s=0, m=Math.min(4,used.length); const y=used.length>4?w[used[4]]:0; if(y>0) for(let j=0;j<4;j++) w[used[j]]=w[used[j]]-y+(j?0:1e-6); for(let j=0;j<m;j++) s+=w[used[j]]; let left=full; for(let j=0;j<m;j++){ const x=Math.round(w[used[j]]/s*full); J[k*4+j]=used[j]; W[k*4+j]=x; left-=x; } W[k*4]+=left; for(const i of used) w[i]=0; }
  g.setAttribute('skinIndex',new THREE.BufferAttribute(J,4)); g.setAttribute('skinWeight',new THREE.BufferAttribute(W,4,true));
}
function bnChar(C,F){ bnRest(C.B,F); for(const n in C.geo) if(C.geo[n].attributes.skinIndex) bnSkin(C.geo[n],C.B,n==='kit'||n==='suit'); }

// ---------- how hard every muscle works ----------
// Read from the movement itself: a joint that opens fast is pushed open by the muscle behind it, a bent knee under a foot on the floor carries the body. Quick to come, slow to go.
const _bnA=new THREE.Vector3(), _bnB=new THREE.Vector3();
function bnState(R){ return R.bn||(R.bn={act:new Float32Array(BN.list.length),ang:new Float32Array(4),vel:new Float32Array(4),on:false,arms:{x:0,y:0,z:0,vx:0,vy:0,vz:0,tx:0,ty:0,tz:0,fy:0,fz:0,to:[0,0],at:[0,0],v:[0,0],need:[1,1],hold:[1,1],roll:[0,1].map(()=>({q:new THREE.Quaternion(),u:new THREE.Vector3(),e:0,q1:new THREE.Quaternion(),u1:new THREE.Vector3(),e1:0,w:1,on:false,top:{y:0,z:0,y1:0,z1:0,on:false},wri:{y:0,z:0,y1:0,z1:0,on:false},mid:{y:0,z:0,y1:0,z1:0,on:false}})),hand:[0,1].map(()=>({t:new THREE.Quaternion(),e:new THREE.Vector3(),w:new THREE.Vector3(),on:false}))},hip:{x:0,y:0,z:0,vx:0,vy:0,vz:0,fy:1,fx:0,cold:true},s:Array.from({length:6},()=>({x:0,y:0,z:0,px:0,py:0,pz:0,vx:0,vy:0,vz:0,dx:0,dy:0,dz:0,ex:0,ey:0,ez:0}))}); }
function bnWork(R,h,dt){
  const S=bnState(R), P=R.p66; if(!(dt>0)) return; if(R.lv===2||dt>.12){ S.on=false; return; }
  const first=!S.on, up=1-Math.exp(-dt/.045), dn=1-Math.exp(-dt/.17), lp=1-Math.exp(-dt/.03), bend=(a,b,c)=>{ _bnA.copy(P[b]).sub(P[a]).normalize(); _bnB.copy(P[c]).sub(P[b]).normalize(); return Math.acos(clamp(_bnA.dot(_bnB),-1,1)); }, act=S.act, C=x=>x<0?0:x>1?1:x;
  // what the floor has to give: his weight, and more when he goes up, stops falling, starts or brakes. In times his own weight
  const G=R.g.position, yaw=R.g.rotation.y, c=Math.cos(yaw), q=Math.sin(yaw), H=S.hip, hx=G.x+c*P[1].x+q*P[1].z, hy=G.y+P[1].y, hz=G.z-q*P[1].x+c*P[1].z, ux=(hx-H.x)/dt, uy=(hy-H.y)/dt, uz=(hz-H.z)/dt; if(first||ux*ux+uy*uy+uz*uz>400){ H.fy=1; H.fx=0; H.cold=true; }
  else { if(!H.cold){ H.fy+=(clamp(1+(uy-H.vy)/dt/9.81,0,4)-H.fy)*lp; H.fx+=(clamp(Math.hypot(ux-H.vx,uz-H.vz)/dt/9.81,0,2)-H.fx)*lp; } H.cold=false; H.vx=ux; H.vy=uy; H.vz=uz; } H.x=hx; H.y=hy; H.z=hz; bnArms(S,R,dt,c,q,first);
  const on=[0,1].map(s=>{ const f=(s?60:54)+5; return C(1-(P[f].y+G.y-R.B.rest66[f].y*h)/.07); }), F=(H.fy+.5*H.fx)/Math.max(1,on[0]+on[1]);
  for(let s=0;s<2;s++){ const a=s?32:10, l=s?60:54, o=s*14, e=bend(a+2,a+4,a+6), k=bend(l,l+2,l+4); if(first){ S.ang[s]=e; S.ang[2+s]=k; S.vel[s]=S.vel[2+s]=0; }
    S.vel[s]+=(clamp((e-S.ang[s])/dt,-25,25)-S.vel[s])*lp; S.vel[2+s]+=(clamp((k-S.ang[2+s])/dt,-25,25)-S.vel[2+s])*lp; S.ang[s]=e; S.ang[2+s]=k; const we=S.vel[s], wk=S.vel[2+s];
    const load=on[s]*F, heel=C((P[l+4].y-P[l+5].y-(R.B.rest66[l+4].y-R.B.rest66[l+5].y)*h)/(.09*h/2)), raise=C(((P[a+4].y-P[a+2].y)/(R.B.len[(s?11:7)+1]*h||.3)+.7)/1.2);
    const w={sho:raise*.8+C(Math.abs(we)/14)*.3, bi:.30*C(e/2)+.80*C(we/9), tri:.15*C(1-e/1.6)+.95*C(-we/9), fore:.25*C(e/2)+.75*C(Math.abs(we)/10), quad:1-Math.exp(-load*(.10+.90*Math.sin(Math.min(k,1.57))))+.5*C(-wk/11), ham:.75*C(wk/11)+.22*load, calf:1-Math.exp(-load*(.12+.88*heel))+.3*C(wk/12)};
    for(let i=0;i<14;i++){ const n=BN.list[o+i].n, t=C(w[n]||0), x=o+i; act[x]+=(t-act[x])*(first?1:t>act[x]?up:dn); } }
  { const b=R.C&&R.C.M&&R.C.M.bend; if(b) b.value.set(S.ang[0],S.ang[1],S.ang[2],S.ang[3]); }   // how far elbows and knees are bent, left and right: the cloth of a sleeve creases there
  { const u=R.C&&R.C.M&&R.C.M.pull; if(u) u.value.set(Math.max(act[21],act[22],act[23]),Math.max(act[7],act[8],act[9]),Math.max(act[24],act[26]),Math.max(act[10],act[12])); }   // and so clearly the muscles stand out under the skin
  // the chest fills with the breath the face already takes (face.js)
  { const F=R.face, b=F?F.br||0:0; act[BN.list.length-1]=F?(.22+.78*b)*(.5+.5*Math.sin(F.ph||0)):.1; }
  // soft tissue: three weights on every side, on short springs
  const g=G, K=BN.shake;
  for(let i=0;i<6;i++){ const s=i/3|0, m=i%3, b=m===0?(s?34:12):m===1?(s?60:54):(s?62:56), A=P[b], B=P[b+2], o=S.s[i], lx=(A.x+B.x)/2, ly=(A.y+B.y)/2, lz=(A.z+B.z)/2, x=g.x+c*lx+q*lz, y=g.y+ly, z=g.z-q*lx+c*lz;
    const vx=(x-o.px)/dt, vy=(y-o.py)/dt, vz=(z-o.pz)/dt; o.px=x; o.py=y; o.pz=z; if(first||vx*vx+vy*vy+vz*vz>700){ o.x=o.y=o.z=o.dx=o.dy=o.dz=0; o.vx=vx; o.vy=vy; o.vz=vz; o.ex=o.ey=o.ez=0; o.cold=true; continue; }
    const cp=u=>clamp(u,-160,160), ax=o.cold?0:cp((vx-o.vx)/dt), ay=o.cold?0:cp((vy-o.vy)/dt), az=o.cold?0:cp((vz-o.vz)/dt); o.cold=false; o.vx=vx; o.vy=vy; o.vz=vz; const N=Math.max(1,Math.ceil(dt*180)), t=dt/N;
    for(let j=0;j<N;j++){ o.dx+=(-K.w*K.w*o.x-2*K.z*K.w*o.dx-ax*K.k)*t; o.dy+=(-K.w*K.w*o.y-2*K.z*K.w*o.dy-ay*K.k)*t; o.dz+=(-K.w*K.w*o.z-2*K.z*K.w*o.dz-az*K.k)*t; o.x+=o.dx*t; o.y+=o.dy*t; o.z+=o.dz*t; }
    const f=1/(1+Math.hypot(o.x,o.y,o.z)/K.max); o.ex=(c*o.x-q*o.z)*f; o.ey=o.y*f; o.ez=(q*o.x+c*o.z)*f; }
  S.on=true;
}
// ---------- the shoulder girdle ----------
// In the captured games the collarbones are nailed to the chest, and a man whose shoulders never come along moves like a doll. Here the shoulder goes with the arm: forwards when it reaches or swings
// forwards or across the body, back when the elbow goes back. And because two arms are heavy, it sinks when he lands or brakes and floats up when he falls. An arm that swings freely goes along as a whole. A hand
// that has something to do (on the ball, on an opponent, reaching for a pass) stays exactly where it was: the elbow makes up for it, on the same side as before, and an arm that is stretched out already holds its shoulder where it is.
const GIRD={fwd:.32,back:.27,over:.17,out:.05,q:28,w:23,z:.52,drop:.42,up:.10,down:.15};   // radians for an arm straight forwards, straight back, across the body, to the side; how quickly the shoulder follows (1/s); the weight of the arms on the collarbones: spring (1/s), damping, share, limits in radians
const _bnG=[0,1].map(()=>({cl:new THREE.Quaternion(),up:new THREE.Quaternion(),fo:new THREE.Quaternion(),S:new THREE.Vector3(),E:new THREE.Vector3(),W:new THREE.Vector3()})), _bnVs=Array.from({length:6},()=>new THREE.Vector3()), _bnQs=Array.from({length:3},()=>new THREE.Quaternion());
function bnBusy(p,s){ const m=p.mo; return !m||!m.bL||p.vb||p.gs||p.rc&&p.rc[s]||p.fall>0?1:Math.min(1,Math.max((s?m.bR:m.bL).w,m.dk?m.dk.w[s]:0,m.th?m.th[s].w:0)); }   // how much a hand has to be at its place
function bnGirdle(p,R,pos,Q,s){   // the collarbone, shoulder, upper arm, elbow, forearm and hand of one side as they are drawn
  const o=_bnG[s], c=s?10:6, sd=s?-1:1, S=pos[c+1], E=pos[c+2], W=pos[c+3], [u,d,n,e,f,g]=_bnVs, [iq,tq,dq]=_bnQs, H=bnState(R).arms, T=R.bn.on?H:null; o.cl.copy(Q[c]); o.up.copy(Q[c+1]); o.fo.copy(Q[c+2]); o.S.copy(S); o.E.copy(E); o.W.copy(W); const y=T?T.hold[s]:H.need[s]; H.need[s]=bnBusy(p,s);
  u.subVectors(E,S); const l1=u.length(); f.subVectors(W,E); const l2=f.length(); if(!(l1>1e-3&&l2>1e-3)) return o; g.copy(u).multiplyScalar(1/l1).applyQuaternion(iq.copy(Q[3]).invert()); const x=g.x*sd, z=g.z;
  const L=d.subVectors(S,pos[c]).length()||.1, r=H.to[s]=(z>0?GIRD.fwd:GIRD.back)*z+GIRD.over*Math.max(0,-x)-GIRD.out*Math.max(0,x)*(1-Math.abs(z)), a=T?T.at[s]+clamp(T.fz/L,-.10,.10):r, b=T?clamp(T.fy/L,-GIRD.down,GIRD.up):0; if(Math.abs(a)+Math.abs(b)<1e-4){ if(T) bnRoll(T.roll[s],o,Q[3]); return o; }
  // turned about the inner end of the collarbone, as seen from the chest. A shoulder that comes nearer to a hand that stays would push the elbow of a stretched or a folded arm far out: there it holds still
  tq.setFromAxisAngle(_bnY,-sd*a).multiply(dq.setFromAxisAngle(_bnZ,sd*b)).premultiply(Q[3]).multiply(iq); n.copy(d).applyQuaternion(tq).add(pos[c]);
  const d0=g.subVectors(W,S).length()||1e-6, j=d0/(l1+l2), st=y*bnStep(.60,.97,j); g.multiplyScalar(1/d0); e.subVectors(n,S); const k=(1-st*Math.abs(e.dot(g))/(e.length()||1))*(1-.7*y*(1-bnStep(.30,.55,j))); if(k<1){ tq.set(tq._x*k,tq._y*k,tq._z*k,1-(1-Math.abs(tq._w))*k*k).normalize(); n.copy(d).applyQuaternion(tq).add(pos[c]); }
  // the elbow: bent as far as shoulder and hand want it, to the side to which it leant before
  o.W.addScaledVector(e.subVectors(n,S),1-y); e.copy(u).addScaledVector(g,-u.dot(g)); d.subVectors(o.W,n); const d1=d.length()||1e-6, D=Math.min(lerp(d1,d0,st),Math.max(d0,(l1+l2)*.9985)); d.multiplyScalar(1/d1); n.copy(o.W).addScaledVector(d,-D); const t=(l1*l1-l2*l2+D*D)/(2*D), h=Math.sqrt(Math.max(0,l1*l1-t*t)), el=e.length();
  if(el>1e-5) e.multiplyScalar(h/el).applyQuaternion(dq.setFromUnitVectors(g,d)); o.S.copy(n); o.E.copy(n).addScaledVector(d,t).add(e); o.cl.premultiply(tq);
  u.multiplyScalar(1/l1); d.subVectors(o.E,o.S).normalize(); o.up.premultiply(dq.setFromUnitVectors(u,d)); f.multiplyScalar(1/l2); d.subVectors(o.W,o.E).normalize(); o.fo.premultiply(dq.setFromUnitVectors(f,d)); if(T) bnRoll(T.roll[s],o,Q[3]); return o;
}
const _bnY=new THREE.Vector3(0,1,0), _bnZ=new THREE.Vector3(0,0,1);
// The steps turn the hips to where he goes, the rules turn the chest to whom he watches: seen from the chest the hips swung round by 40 to 60 degrees every few steps, twice as far as with the captured people, who hardly ever pass 20.
// A real man goes a slanting way out of his hip joints: the legs point there, the pelvis stays nearer to the chest. So of all that is too much for a waist the pelvis gives back most, the chest a little; the legs stay as they are.
const _bnSq=[0,1].map(()=>new THREE.Quaternion()), TWIST={k:.62,L:.46,hips:.68,max:[.60,.80],on:true};   // k: how much of a small twist is drawn; L: what the largest comes to (rad); hips: how much of the rest the pelvis takes; max: in every movement, dribble moves, passes and falls too, a twist beyond the first is drawn less and less and never gets to the second (the captured people never pass .70)
function bnTwist(p,m,Q,dt,put){
  const free=(p.state==='idle'||p.state==='move'&&!(p.mv&&p.mv.cap))&&!m.act&&!(p.fall>0)&&!p.ref?1-smooth(m.pass&&m.pass.wt||0):0; if(put||m.tw===undefined){ m.tw=free; if(m.fv) m.fv.tw=0; } else motFollow(m,'tw',free,free>m.tw?8:15,dt); const w=clamp(m.tw,0,1); if(!TWIST.on) return;
  const r=_bnSq[0].copy(Q[0]).invert().multiply(Q[3]), t=2*Math.atan2(r._w<0?-r._y:r._y,Math.abs(r._w)), l=Math.abs(t); let g=lerp(l,TWIST.L*(1-Math.exp(-l*TWIST.k/TWIST.L)),w); { const [o,q]=TWIST.max; if(g>o) g=o+(q-o)*(1-Math.exp((o-g)/(q-o))); } const e=Math.sign(t)*(l-g)*(1-bnStep(2.3,3.0,l)); if(Math.abs(e)<1e-3) return;   // nobody plays with his chest turned further than two thirds of the way round (1.9 rad is the most in a match); once a pass did, and at half a turn the angle comes round from the other side and threw the hips about by 154 degrees in one picture
  const a=e*TWIST.hips, b=a-e, q=_bnSq[1], turn=(j,x)=>Q[j].multiply(q.set(0,Math.sin(x/2),0,Math.cos(x/2))); r.copy(Q[3]).invert(); turn(0,a); turn(1,lerp(a,b,.33)); turn(2,lerp(a,b,.67)); turn(3,b); r.premultiply(Q[3]); for(let j=6;j<14;j++) Q[j].premultiply(r);   // each about its own length; the arms hang on the chest
}
// The turn of an arm about its own length comes from the plane in which the elbow is bent. A straight arm has no such plane, nor has one that is folded up: the least movement of the hand turned the whole arm, with its muscles, sleeve and wristband,
// by up to a hundred degrees from one picture to the next. So the straighter the arm (or the more folded), the less of such a turn is drawn; what is left over (e, radians) is made up for bit by bit, quickly once the elbow is bent.
const _bnR=[0,1,2].map(()=>new THREE.Quaternion()), _bnU=[0,1,2].map(()=>new THREE.Vector3());
function bnEven(j,y){   // an angle that comes to its end after half a turn and goes on from the other side: what is drawn does not jump there, it goes over to the other side within a quarter of a second
  if(!j) return y; const d=y-j.y; j.z1=j.on?j.z-(Math.abs(d)>.7?d:0):0; j.y1=y; return y+j.z1;
}
function bnBack(e,dt,k){ return e-clamp(e*(1-Math.exp(-dt*k)),-16*dt,16*dt); }   // back to nothing: k per second, but never faster than an arm turns in a quick movement (16 rad/s)
function bnRoll(r,o,chest){   // o: the arm as it is drawn
  const [c,m,k]=_bnR, [u,f,x]=_bnU; u.subVectors(o.E,o.S).normalize(); f.subVectors(o.W,o.E).normalize(); const t=clamp(u.dot(f),-1,1), v=Math.acos(t), w=r.w=bnStep(.35,1.1,v)*(1-bnStep(2.2,2.75,v)); c.copy(chest).invert(); x.copy(u).applyQuaternion(c); r.q1.copy(c).multiply(o.up); r.u1.copy(x); let e=0;
  if(r.on){ m.setFromUnitVectors(r.u,x).multiply(r.q).invert().premultiply(r.q1); let d=2*Math.atan2(m._x*x.x+m._y*x.y+m._z*x.z,m._w); d-=Math.round(d/(2*Math.PI))*2*Math.PI; e=r.e-(1-w)*d; e-=Math.round(e/(2*Math.PI))*2*Math.PI; } r.e1=e;
  if(Math.abs(e)>1e-4){ o.up.premultiply(k.setFromAxisAngle(u,e)); o.fo.premultiply(k.setFromAxisAngle(f,e*clamp(2*t,-1,1))); }
}
// A hand turns with the strength of a wrist: what it has to do may ask for another side of it from one picture to the next (the ball is there, the elbow bends in another plane), and the hand flew round with it.
// WRIST.a: how hard it is turned at most (rad/s2), v: how fast (rad/s), hold: how much more of both a hand has that is on the ball; a turn that needs less is drawn as it is. t, e, w: where it was wanted, how far it is drawn from there (a turn as a vector), how fast it turns; all seen from the chest
const WRIST={a:420,v:26,k:60,hold:2.2};
function bnHand(R,s,T,chest,dt,out){
  const S=R.bn, H=S&&S.arms.hand[s]; out.copy(T); if(!H) return out; if(!S.on||!(dt>=0)||dt>.06){ H.on=false; return out; } const [c,t,m]=_bnR, [w,e]=_bnU; t.copy(c.copy(chest).invert()).multiply(T); if(!H.on){ H.on=true; H.t.copy(t); H.e.set(0,0,0); H.w.set(0,0,0); return out; }
  if(dt>0){ const g=1+WRIST.hold*S.arms.need[s], am=WRIST.a*g, vm=WRIST.v*(1+(g-1)*.4); bnLog(m.copy(H.t).invert().premultiply(t),w).multiplyScalar(1/dt); H.t.copy(t); const v=H.w, x=H.e; let l=x.length(); e.subVectors(w,v);
    if(l<2e-3&&e.length()<am*dt&&w.length()<vm){ v.copy(w); x.set(0,0,0); return out; }
    const n=Math.max(1,Math.ceil(dt*240-.01)), q=dt/n; for(let j=0;j<n;j++){ l=x.length(); e.copy(w).addScaledVector(x,-(l>1e-6?Math.min(WRIST.k*.5,Math.sqrt(am/l)*.9):0)); let b=e.length(); if(b>vm) e.multiplyScalar(vm/b); e.sub(v); b=e.length(); if(b>am*q) e.multiplyScalar(am*q/b); v.add(e); x.addScaledVector(v,q).addScaledVector(w,-q); }
    l=x.length(); if(l>Math.PI) x.multiplyScalar(1-2*Math.PI/l); }
  const l=H.e.length(); if(l>1e-4){ const k=Math.sin(l/2)/l; m.set(H.e.x*k,H.e.y*k,H.e.z*k,Math.cos(l/2)); out.copy(chest).multiply(m).multiply(t); } return out;
}
function bnLog(q,o){ const k=q._w<0?-1:1, l=Math.hypot(q._x,q._y,q._z), a=l>1e-7?2*Math.atan2(l,q._w*k)/l*k:2*k; return o.set(q._x*a,q._y*a,q._z*a); }   // a turn as a vector: its axis, as long as its angle
function bnArms(S,R,dt,c,q,first){   // the weight of the arms: hangs behind the chest on a spring. fy: how far it is below (-) or above, fz: in front of the chest
  const A=S.arms, P=R.p66[5], G=R.g.position, x=G.x+c*P.x+q*P.z, y=G.y+P.y, z=G.z-q*P.x+c*P.z; if(first||Math.hypot(x-A.tx,y-A.ty,z-A.tz)>.5){ A.x=A.tx=x; A.y=A.ty=y; A.z=A.tz=z; A.vx=A.vy=A.vz=A.fy=A.fz=0; for(let s=0;s<2;s++){ A.at[s]=A.to[s]; A.v[s]=0; A.hold[s]=A.need[s]; const r=A.roll[s]; r.on=r.top.on=r.wri.on=r.mid.on=false; r.e=r.top.z=r.wri.z=r.mid.z=0; } return; }
  for(const r of A.roll){ if(r.w>=0){ r.q.copy(r.q1); r.u.copy(r.u1); r.e=bnBack(r.e1,dt,lerp(3,18,r.w)); r.on=true; for(const j of [r.top,r.wri,r.mid]){ j.y=j.y1; j.z=bnBack(j.z1,dt,9); j.on=true; } } }
  const N=Math.max(1,Math.ceil(dt*180)), t=dt/N, w=GIRD.w*GIRD.w, k=2*GIRD.z*GIRD.w, ux=(x-A.tx)/dt, uy=(y-A.ty)/dt, uz=(z-A.tz)/dt; for(let i=1;i<=N;i++){ const f=i/N; A.vx+=(w*(A.tx+(x-A.tx)*f-A.x)+k*(ux-A.vx))*t; A.vy+=(w*(A.ty+(y-A.ty)*f-A.y)+k*(uy-A.vy))*t; A.vz+=(w*(A.tz+(z-A.tz)*f-A.z)+k*(uz-A.vz))*t; A.x+=A.vx*t; A.y+=A.vy*t; A.z+=A.vz*t; for(let s=0;s<2;s++){ A.v[s]+=(GIRD.q*GIRD.q*(A.to[s]-A.at[s])-2*GIRD.q*A.v[s])*t; A.at[s]+=A.v[s]*t; } }   // the shoulder comes a moment after the arm that takes it along
  A.tx=x; A.ty=y; A.tz=z; const Q=R.q66[5], fx=2*(Q._x*Q._z+Q._w*Q._y), fz=1-2*(Q._x*Q._x+Q._y*Q._y), l=Math.hypot(fx,fz)||1, ox=(A.x-x)*c-(A.z-z)*q, oz=(A.x-x)*q+(A.z-z)*c; A.fy=(A.y-y)*GIRD.drop; A.fz=(ox*fx+oz*fz)/l*GIRD.drop; for(let s=0;s<2;s++) A.hold[s]+=(A.need[s]-A.hold[s])*(1-Math.exp(-dt*(A.need[s]>A.hold[s]?14:7)));
}
function bnMatrices(R,h){   // the matrices of the new bones, from the 66 that are there
  const M=R.sk.boneMatrices, inv=R.B.inv, S=R.bn, live=S&&S.on, far=R.lv===2, q=_bnQ, Z=BN.size[R.C&&R.C.key]||1; let half=0;
  for(let k=0;k<BN.list.length;k++){ const o=BN.list[k], O=o.i*16;
    if(far&&o.kind==='palm'){ for(let c=0;c<16;c++) M[O+c]=M[o.a*16+c]; continue; }
    const P=R.p66[o.j], a=live?S.act[k]:0, grow=(o.bulk+o.swell*a)*Z; let px=P.x, py=P.y, pz=P.z, x, y, z, w;
    if(o.kind==='palm'){ const F=R.fing[o.s], u=clamp((F[9]+F[12])*.20,0,.24); q.set(-Math.sin(u/2),0,0,Math.cos(u/2)).premultiply(R.q66[o.a]); x=q._x; y=q._y; z=q._z; w=q._w; }
    else if(o.seg===0){ const A=R.q66[o.a], B=R.q66[o.b]; if(o.n==='bi'){ const t=-Math.atan2(B._w*A._x-B._x*A._w-B._y*A._z+B._z*A._y,B._w*A._w+B._x*A._x+B._y*A._y+B._z*A._z); half=bnEven(live?S.arms.roll[o.s].mid:null,t-Math.round(t/Math.PI)*Math.PI)/2; } const n=-Math.sin(half), c=Math.cos(half); x=B._x*c+B._w*n; y=B._y*c+B._z*n; z=B._z*c-B._y*n; w=B._w*c-B._x*n;   // the muscles of the upper arm: half way between its two ends, by the angle: the sum of two turns is on the other side of the arm as soon as they are half a turn apart
      if(live){ const e=S.s[o.s*3]; px+=e.ex; py+=e.ey; pz+=e.ez; } }
    else { const A=R.q66[o.a], B=R.q66[o.b], d=A._x*B._x+A._y*B._y+A._z*B._z+A._w*B._w<0?-1:1; x=A._x+d*B._x; y=A._y+d*B._y; z=A._z+d*B._z; w=A._w+d*B._w; const l=1/Math.sqrt(x*x+y*y+z*z+w*w||1); x*=l; y*=l; z*=l; w*=l;   // half way between two turns: the sum of both, brought back to length one
      if(live&&o.seg>=0){ const e=S.s[o.s*3+o.seg]; px+=e.ex; py+=e.ey; pz+=e.ez; } }
    const e=inv[o.i].elements, sx=h*(1+grow*o.ax[0]), sy=h*(1+grow*o.ax[1]), sz=h*(1+grow*o.ax[2]);
    const r00=(1-2*(y*y+z*z))*sx,r01=2*(x*y-z*w)*sy,r02=2*(x*z+y*w)*sz, r10=2*(x*y+z*w)*sx,r11=(1-2*(x*x+z*z))*sy,r12=2*(y*z-x*w)*sz, r20=2*(x*z-y*w)*sx,r21=2*(y*z+x*w)*sy,r22=(1-2*(x*x+y*y))*sz;
    for(let c=0;c<16;c+=4){ const A=e[c], B=e[c+1], D=e[c+2]; M[O+c]=r00*A+r01*B+r02*D; M[O+c+1]=r10*A+r11*B+r12*D; M[O+c+2]=r20*A+r21*B+r22*D; M[O+c+3]=0; } M[O+12]+=px; M[O+13]+=py; M[O+14]+=pz; M[O+15]=1; }
}
