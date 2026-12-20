// Converts a Mixamo-rigged GLB (three.js example Xbot.glb) into assets/body/body.json for the game:
//  - the mesh in its rest pose (height 1, feet on y=0, facing +z), head removed, fingers relaxed and merged into the hand
//  - a reduced 22-bone skeleton whose bind frames are pure translations (bone rotation = rotation away from the rest pose)
//  - uv into the player atlas painted by bodyTex() in the game (jersey / shorts / leg strip / arm strips / skin)
//  - idle / walk / run motion-capture clips baked as per-frame bone rotations away from rest
// usage: node tools/convert_body.js Xbot.glb assets/body/body.json   (needs `npm i three@0.128`)
const fs=require('fs'), THREE=require('three');
const [,,src,dst]=process.argv;
const buf=fs.readFileSync(src), jl=buf.readUInt32LE(12), J=JSON.parse(buf.slice(20,20+jl).toString()), BIN=buf.slice(20+jl+8);
const CT={5120:[Int8Array,1],5121:[Uint8Array,1],5122:[Int16Array,2],5123:[Uint16Array,2],5125:[Uint32Array,4],5126:[Float32Array,4]}, NC={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16};
function acc(i){ const a=J.accessors[i], bv=J.bufferViews[a.bufferView], [T,sz]=CT[a.componentType], n=NC[a.type], st=bv.byteStride||sz*n, o0=(bv.byteOffset||0)+(a.byteOffset||0), out=new Array(a.count*n);
  const dv=new DataView(BIN.buffer,BIN.byteOffset,BIN.byteLength), rd={5120:'getInt8',5121:'getUint8',5122:'getInt16',5123:'getUint16',5125:'getUint32',5126:'getFloat32'}[a.componentType];
  for(let k=0;k<a.count;k++) for(let c=0;c<n;c++) out[k*n+c]=dv[rd](o0+k*st+c*sz,true);
  return out; }
const N=J.nodes, parent=new Array(N.length).fill(-1); N.forEach((n,i)=>(n.children||[]).forEach(c=>parent[c]=i));
const byName={}; N.forEach((n,i)=>byName[n.name.replace('mixamorig:','')]=i);
function localM(n,o){ const t=(o&&o.t)||n.translation||[0,0,0], r=(o&&o.r)||n.rotation||[0,0,0,1], s=(o&&o.s)||n.scale||[1,1,1];
  return new THREE.Matrix4().compose(new THREE.Vector3(...t),new THREE.Quaternion(...r),new THREE.Vector3(...s)); }
function worlds(over){ const W=new Array(N.length); const go=i=>{ if(W[i]) return W[i]; const m=localM(N[i],over&&over[i]); return W[i]=parent[i]>=0?go(parent[i]).clone().multiply(m):m; }; N.forEach((_,i)=>go(i)); return W; }
const skin=J.skins[0], IBM=acc(skin.inverseBindMatrices), ibm=skin.joints.map((_,k)=>new THREE.Matrix4().fromArray(IBM,k*16));
const W0=worlds();
// relaxed fingers: curl each finger joint a little toward the palm (T-pose, palms down)
const WR=W0.map(m=>m.clone());
function subtree(i,out=[]){ out.push(i); (N[i].children||[]).forEach(c=>subtree(c,out)); return out; }
for(const [side,sg] of [['Left',-1],['Right',1]]) for(const [f,angs] of [['Index',[16,22,16]],['Middle',[20,24,18]],['Ring',[24,26,18]],['Pinky',[28,26,18]],['Thumb',[6,10,10]]])
  angs.forEach((a,k)=>{ const j=byName[side+'Hand'+f+(k+1)], p=new THREE.Vector3().setFromMatrixPosition(WR[j]);
    const axis=f==='Thumb'?new THREE.Vector3(0,-sg*0.6,sg*0.8).normalize():new THREE.Vector3(0,0,1);
    const R=new THREE.Matrix4().makeTranslation(p.x,p.y,p.z).multiply(new THREE.Matrix4().makeRotationAxis(axis,sg*a*Math.PI/180)).multiply(new THREE.Matrix4().makeTranslation(-p.x,-p.y,-p.z));
    for(const q of subtree(j)) WR[q].premultiply(R); });
const BONES=['Hips','Spine','Spine1','Spine2','Neck','Head','LeftShoulder','LeftArm','LeftForeArm','LeftHand','RightShoulder','RightArm','RightForeArm','RightHand',
  'LeftUpLeg','LeftLeg','LeftFoot','LeftToeBase','RightUpLeg','RightLeg','RightFoot','RightToeBase'];
const BPAR=[-1,0,1,2,3,4,3,6,7,8,3,10,11,12,0,14,15,16,0,18,19,20];
const red=i=>{ let n=N[i].name.replace('mixamorig:',''); if(/Hand(Thumb|Index|Middle|Ring|Pinky)/.test(n)) n=n.startsWith('Left')?'LeftHand':'RightHand'; if(/HeadTop|Eye/.test(n)) n='Head'; if(/Toe_End/.test(n)) n=n.startsWith('Left')?'LeftToeBase':'RightToeBase'; return BONES.indexOf(n); };
// skin both meshes into the rest pose
let V=[];   // {p,n,j:[bone,w]...}
const tris=[];
for(const m of J.meshes) for(const pr of m.primitives){
  const P=acc(pr.attributes.POSITION), Nn=acc(pr.attributes.NORMAL), JJ=acc(pr.attributes.JOINTS_0), WW=acc(pr.attributes.WEIGHTS_0), I=acc(pr.indices), base=V.length;
  for(let k=0;k<P.length/3;k++){
    const v=new THREE.Vector3(P[k*3],P[k*3+1],P[k*3+2]), n=new THREE.Vector3(Nn[k*3],Nn[k*3+1],Nn[k*3+2]), op=new THREE.Vector3(), on=new THREE.Vector3(), bw={};
    let ws=0; for(let c=0;c<4;c++) ws+=WW[k*4+c];
    for(let c=0;c<4;c++){ const w=WW[k*4+c]/ws; if(w<=0) continue; const jn=skin.joints[JJ[k*4+c]], M=WR[jn].clone().multiply(ibm[JJ[k*4+c]]);
      op.add(v.clone().applyMatrix4(M).multiplyScalar(w)); on.add(n.clone().transformDirection(M).multiplyScalar(w)); const b=red(jn); if(b<0) throw new Error('unmapped '+N[jn].name); bw[b]=(bw[b]||0)+w; }
    V.push({p:op,n:on.normalize(),bw});
  }
  for(let k=0;k<I.length;k+=3) tris.push([base+I[k],base+I[k+1],base+I[k+2]]);
}
// normalise: height 1, feet on the floor, hips over the origin
const hips0=new THREE.Vector3().setFromMatrixPosition(W0[byName.Hips]);
let y0=1e9,y1=-1e9; for(const v of V){ y0=Math.min(y0,v.p.y); y1=Math.max(y1,v.p.y); }
const SC=1/(y1-y0), norm=p=>new THREE.Vector3((p.x-hips0.x)*SC,(p.y-y0)*SC,(p.z-hips0.z)*SC);
for(const v of V) v.p=norm(v.p);
const rest=BONES.map(b=>norm(new THREE.Vector3().setFromMatrixPosition(W0[byName[b]])));
const tip=norm(new THREE.Vector3().setFromMatrixPosition(W0[byName.LeftHandMiddle4])), headTop=norm(new THREE.Vector3().setFromMatrixPosition(W0[byName.HeadTop_End]));
// ---- reshape: the source figure is a mannequin with a narrow waist and wide hips; give it an athletic male build ----
{ const sm=(a,b,x)=>{ const t=Math.min(1,Math.max(0,(x-a)/(b-a))); return t*t*(3-2*t); };
  const YS=[.30,.34,.38,.42,.46,.50,.54,.58,.62,.66,.70,.74,.78,.82,.84], C=[.084,.100,.103,.118,.126,.128,.122,.102,.064,.055,.066,.083,.089,.107,.104], T=[.084,.087,.089,.091,.093,.096,.097,.093,.087,.085,.088,.094,.103,.121,.118];
  const tab=(A,y)=>{ if(y<=YS[0]) return A[0]; for(let i=1;i<YS.length;i++) if(y<=YS[i]){ const t=(y-YS[i-1])/(YS[i]-YS[i-1]); return A[i-1]+(A[i]-A[i-1])*t; } return A[A.length-1]; };
  const DX=0.014, armW=v=>(v.bw[7]||0)+(v.bw[8]||0)+(v.bw[9]||0)+(v.bw[11]||0)+(v.bw[12]||0)+(v.bw[13]||0);
  for(const v of V){ const p=v.p, aw=armW(v), t=1-sm(0.15,0.7,aw), sg=Math.sign(p.x)||1;
    if(aw>0.02) p.x+=sg*DX*sm(0.02,0.5,aw);                                    // arms move out with the wider shoulders
    if(t<=0||p.y<0.29||p.y>0.86) continue;
    const edge=sm(0.29,0.33,p.y)*(1-sm(0.83,0.86,p.y))*t;
    const c=0.045*(1-sm(0.50,0.60,p.y)), ax=Math.abs(p.x), k=(tab(T,p.y)-c)/(tab(C,p.y)-c);
    if(ax>c) p.x=sg*(c+(ax-c)*(1+(k-1)*edge));
    let kz=1-0.2*sm(0.36,0.44,p.y)*(1-sm(0.58,0.63,p.y))+0.16*sm(0.60,0.64,p.y)*(1-sm(0.67,0.71,p.y)); if(p.z>0) kz-=0.1*sm(0.69,0.73,p.y)*(1-sm(0.79,0.82,p.y));
    p.z=-0.01+(p.z+0.01)*(1+(kz-1)*edge); }
  // fill the mannequin's waist groove: nothing on the trunk sits inside a smooth elliptical tube
  for(const v of V){ const p=v.p; if(armW(v)>0.3||p.y<0.56||p.y>0.80) continue;
    const e=sm(0.56,0.60,p.y)*(1-sm(0.73,0.80,p.y)), a=tab(T,p.y)-0.003, bz=0.064+0.008*sm(0.62,0.74,p.y), dz=p.z+0.008, r=Math.hypot(p.x,dz)||1e-6, cs=dz/r, sn=p.x/r;
    const re=a*bz/Math.sqrt((bz*sn)**2+(a*cs)**2); if(re>r){ const r2=r+(re-r)*e; p.x=sn*r2; p.z=-0.008+cs*r2; } }
  for(const i of [7,8,9]) rest[i].x+=DX; for(const i of [11,12,13]) rest[i].x-=DX; rest[6].x+=DX*0.5; rest[10].x-=DX*0.5; tip.x+=DX; }
console.log('height(m)',(y1-y0).toFixed(3),'verts',V.length,'tris',tris.length);
BONES.forEach((b,i)=>console.log(i,b,rest[i].toArray().map(x=>x.toFixed(3)).join(' ')));
console.log('fingertip x',tip.x.toFixed(3),'headTop',headTop.y.toFixed(3));
// ---- regions and atlas uv ----
const AW=1024, AH=512;
const R={shX:rest[7].x*0.9, neckCut:rest[5].y+0.012, waist:rest[0].y+0.028, torsoTop:rest[4].y+0.004, shortsBot:rest[15].y+0.035, legTop:0.56, tipX:tip.x+0.005, armX0:rest[7].x*0.9};
console.log('regions',R);
const ang=p=>{ let a=Math.atan2(p.x,p.z); let u=(a+Math.PI/2)/(2*Math.PI); if(u<0) u+=1; return u; };   // 0 = player's right side, .25 = front, .5 = left side, .75 = back
function regionOf(c,bw){ const arm=(bw[7]||0)+(bw[8]||0)+(bw[9]||0)+(bw[11]||0)+(bw[12]||0)+(bw[13]||0);
  if(Math.abs(c.x)>R.shX&&arm>0.35||arm>0.8) return c.x>0?'armL':'armR';
  if(c.y>R.torsoTop) return 'skin';
  if(c.y>R.waist) return 'jersey';
  if(c.y>R.shortsBot) return 'shorts';
  return 'leg'; }
function uvOf(reg,p,shift){
  if(reg==='jersey'){ const u=ang(p)+shift, v=(p.y-R.waist)/(R.torsoTop-R.waist); return [u*512/AW, 1-(256-v*256)/AH]; }
  if(reg==='shorts'){ const u=ang(p)+shift, v=(p.y-R.shortsBot)/(R.waist-R.shortsBot); return [u*512/AW, 1-(384-v*128)/AH]; }
  if(reg==='leg'){ const v=p.y/R.legTop; return [580/AW, v]; }
  if(reg==='armL'||reg==='armR'){ const t=Math.min(1,Math.max(0,(Math.abs(p.x)-R.armX0)/(R.tipX-R.armX0))); return [(reg==='armL'?660:740)/AW, 1-(4+t*504)/AH]; }
  return [840/AW, 1-40/AH]; }
// loose clothes: push the jersey out a little, flare the shorts toward the hem
function inflate(v){ const p=v.p; let k=0;
  const arm=(v.bw[7]||0)+(v.bw[8]||0)+(v.bw[9]||0)+(v.bw[11]||0)+(v.bw[12]||0)+(v.bw[13]||0); if(arm>0.5) return;
  const sm=(a,b,x)=>{ const t=Math.min(1,Math.max(0,(x-a)/(b-a))); return t*t*(3-2*t); };
  if(p.y>R.shortsBot-0.004&&p.y<=R.waist+0.02){   // shorts hang as a loose tube round each leg instead of hugging the thigh
    const e=sm(R.shortsBot-0.004,R.shortsBot+0.004,p.y), leg=1-sm(0.50,0.58,p.y), sg=Math.sign(p.x)||1, cx=sg*0.047*leg, dx=p.x-cx, dz=p.z+0.008, r=Math.hypot(dx,dz)||1e-6;
    const t=1-(p.y-R.shortsBot)/(R.waist-R.shortsBot), rmin=(0.064+0.012*t)*leg*e, r2=Math.max(r+0.004*e,rmin);
    p.x=cx+dx/r*r2; p.z=-0.008+dz/r*r2; if(leg>0.5&&sg*p.x<0.004) p.x=sg*0.004; return; }
  else if(p.y>R.waist+0.02&&p.y<R.torsoTop) k=0.006*(1-sm(R.torsoTop-0.06,R.torsoTop,p.y));
  if(k>0){ const cx=p.y<rest[0].y?Math.sign(p.x)*Math.abs(rest[14].x)*sm(rest[0].y,rest[0].y-0.06,p.y):0; const dx=p.x-cx, dz=p.z, l=Math.hypot(dx,dz)||1; p.x+=dx/l*k; p.z+=dz/l*k; } }
V.forEach(inflate);
// smooth normals from the final shape, welded by position (this also takes the hard panel edges off the mannequin)
{ const acc=new Map(), key=p=>Math.round(p.x*5e3)+','+Math.round(p.y*5e3)+','+Math.round(p.z*5e3), e1=new THREE.Vector3(), e2=new THREE.Vector3();
  for(const t of tris){ e1.subVectors(V[t[1]].p,V[t[0]].p); e2.subVectors(V[t[2]].p,V[t[0]].p); const fn=new THREE.Vector3().crossVectors(e1,e2);
    for(const i of t){ const k=key(V[i].p); if(!acc.has(k)) acc.set(k,new THREE.Vector3()); if(fn.dot(V[i].n)>0) acc.get(k).add(fn); } }
  for(const v of V){ const n=acc.get(key(v.p)); if(n&&n.lengthSq()>1e-16) v.n.copy(n).normalize(); } }
const out={pos:[],nor:[],uv:[],si:[],sw:[],idx:[]}, map=new Map(); let cut=0;
for(const t of tris){
  const c=new THREE.Vector3().add(V[t[0]].p).add(V[t[1]].p).add(V[t[2]].p).multiplyScalar(1/3), bw={}; for(const i of t) for(const b in V[i].bw) bw[b]=(bw[b]||0)+V[i].bw[b]/3;
  if(c.y>R.neckCut&&((bw[5]||0)+(bw[4]||0))>0.5){ cut++; continue; }
  const reg=regionOf(c,bw), us=t.map(i=>ang(V[i].p)), wrap=(reg==='jersey'||reg==='shorts')&&Math.max(...us)-Math.min(...us)>0.5;
  t.forEach((i,k)=>{ const sh=wrap&&us[k]<0.5?1:0, key=i+'|'+reg+'|'+sh; let id=map.get(key);
    if(id===undefined){ id=out.pos.length/3; map.set(key,id); const v=V[i]; out.pos.push(v.p.x,v.p.y,v.p.z); out.nor.push(v.n.x,v.n.y,v.n.z); out.uv.push(...uvOf(reg,v.p,sh));
      const e=Object.entries(v.bw).sort((a,b)=>b[1]-a[1]).slice(0,3); const s=e.reduce((a,x)=>a+x[1],0); while(e.length<3) e.push([0,0]);
      out.si.push(...e.map(x=>+x[0])); out.sw.push(...e.map(x=>x[1]/s)); }
    out.idx.push(id); });
}
console.log('out verts',out.pos.length/3,'tris',out.idx.length/3,'head tris cut',cut);
// ---- clips ----
function bake(name,frames){
  const A=J.animations.find(a=>a.name===name), dur=Math.max(...A.samplers.map(s=>J.accessors[s.input].max[0]));
  const ch=A.channels.map(c=>({node:c.target.node,path:c.target.path,t:acc(A.samplers[c.sampler].input),v:acc(A.samplers[c.sampler].output)}));
  const restQ=BONES.map(b=>new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(W0[byName[b]])));
  const hips=[], q=[], foot=[];
  for(let f=0;f<frames;f++){ const time=f/frames*dur, over={};
    for(const c of ch){ const n=c.path==='rotation'?4:3; let k=0; while(k<c.t.length-2&&c.t[k+1]<=time) k++; const a=c.t.length>1?Math.min(1,Math.max(0,(time-c.t[k])/(c.t[k+1]-c.t[k]))):0, k1=Math.min(c.t.length-1,k+1);
      let val; if(n===4){ const qa=new THREE.Quaternion().fromArray(c.v,k*4), qb=new THREE.Quaternion().fromArray(c.v,k1*4); val=qa.slerp(qb,a).toArray(); } else val=[0,1,2].map(i=>c.v[k*3+i]+(c.v[k1*3+i]-c.v[k*3+i])*a);
      (over[c.node]=over[c.node]||{})[{translation:'t',rotation:'r',scale:'s'}[c.path]]=val; }
    const W=worlds(over), hp=norm(new THREE.Vector3().setFromMatrixPosition(W[byName.Hips])); hips.push(hp);
    q.push(BONES.map((b,i)=>new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(W[byName[b]])).multiply(restQ[i].clone().invert())));
    foot.push(['LeftFoot','RightFoot'].map(b=>norm(new THREE.Vector3().setFromMatrixPosition(W[byName[b]]))));
  }
  // keep it in place: remove drift and the mean sideways / forward offset of the hips
  const mx=hips.reduce((a,h)=>a+h.x,0)/frames, mz=hips.reduce((a,h)=>a+h.z,0)/frames, drift=hips[frames-1].z-hips[0].z;
  // ground speed of the clip from the stance foot, in body heights per second
  let sp=0,ns=0; const dt=dur/frames;
  for(let f=0;f<frames;f++){ const g=(f+1)%frames; for(const s of [0,1]){ const a=foot[f][s], b=foot[g][s], ha=hips[f], hb=hips[g]; if(a.y<rest[16].y+0.012&&b.y<rest[16].y+0.012){ sp+=-((b.z-hb.z)-(a.z-ha.z))/dt; ns++; } } }
  sp=ns?sp/ns:0;
  let off=0,best=-1e9; for(let f=0;f<frames;f++){ const d=(foot[f][0].z-hips[f].z)-(foot[f][1].z-hips[f].z); if(d>best){best=d;off=f/frames;} }
  console.log(name,'dur',dur.toFixed(3),'frames',frames,'hips z range',Math.min(...hips.map(h=>h.z)).toFixed(3),Math.max(...hips.map(h=>h.z)).toFixed(3),'drift',drift.toFixed(3),'speed h/s',sp.toFixed(3),'stance samples',ns,'left-forward at',off.toFixed(3),'hips y',Math.min(...hips.map(h=>h.y)).toFixed(3),Math.max(...hips.map(h=>h.y)).toFixed(3));
  const r=x=>+x.toFixed(4);
  return {dur:r(dur),n:frames,speed:r(sp),off:r(off),hips:hips.flatMap(h=>[r(h.x-mx),r(h.y),r(h.z-mz)]),q:q.flatMap(fr=>fr.flatMap(x=>x.toArray().map(r)))};
}
const clips={idle:bake('idle',40),walk:bake('walk',30),run:bake('run',28)};
const r4=x=>+x.toFixed(4), r3=x=>+x.toFixed(3);
const data={v:1,source:'three.js examples Xbot.glb (Mixamo rig + motion capture)',bones:BONES,parent:BPAR,rest:rest.flatMap(p=>p.toArray().map(r4)),tipX:r4(tip.x),headTop:r4(headTop.y),regions:R,
  pos:out.pos.map(r4),nor:out.nor.map(r3),uv:out.uv.map(r4),si:out.si,sw:out.sw.map(r3),idx:out.idx,clips};
fs.writeFileSync(dst,JSON.stringify(data)); console.log('wrote',dst,(fs.statSync(dst).size/1e6).toFixed(2)+'MB');
