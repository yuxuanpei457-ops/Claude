// Builds assets/body/body.json from the MakeHuman base mesh (CC0): a continuous human body instead of the jointed mannequin.
// Inputs (all CC0, from github.com/makehumancommunity/makehuman, makehuman/data):
//   3dobjs/base.obj, rigs/default.mhskel, rigs/default_weights.mhw
// plus the previous body.json, whose motion-capture clips (idle / walk / run, stored as rotations away from a T-pose rest)
// are carried over unchanged. To make that valid the mesh is re-posed here into the same T-pose: arms straight out
// with the palms down, legs straight down. Feet are cut off at the ankle (the game attaches its own shoes) and the head
// at the neck (the game attaches its own heads).
// usage: node tools/convert_mh.js <dir with the three MakeHuman files> <old body.json> assets/body/body.json   (needs `npm i three@0.128`)
const fs=require('fs'), path=require('path'), THREE=require('three');
const TARGETS=[['caucasian-male-young',0.34],['african-male-young',0.33],['asian-male-young',0.33],['universal-male-young-maxmuscle-averageweight',+(process.env.MUSCLE||0.55)],
  ['male-young-averagemuscle-averageweight-idealproportions',0.6],['male-young-averagemuscle-averageweight-maxheight',+(process.env.TALL||0.6)]];
const [,,dir,oldPath,dst]=process.argv;
const SK=JSON.parse(fs.readFileSync(path.join(dir,'default.mhskel'),'utf8')), WT=JSON.parse(fs.readFileSync(path.join(dir,'default_weights.mhw'),'utf8')).weights;
const OLD=JSON.parse(fs.readFileSync(oldPath,'utf8'));
const v3=(x,y,z)=>new THREE.Vector3(x,y,z), sm=(a,b,x)=>{ const t=Math.min(1,Math.max(0,(x-a)/(b-a))); return t*t*(3-2*t); };
// ---- mesh ----
const P0=[], quads=[]; { let grp='';
  for(const l of fs.readFileSync(path.join(dir,'base.obj'),'utf8').split('\n')){
    if(l.startsWith('v ')){ const a=l.trim().split(/\s+/); P0.push(v3(+a[1],+a[2],+a[3])); }
    else if(l.startsWith('g ')) grp=l.slice(2).trim();
    else if(l.startsWith('f ')&&grp==='body') quads.push(l.trim().split(/\s+/).slice(1).map(x=>+x.split('/')[0]-1)); } }
// ---- body shape: MakeHuman's own sculpted targets (male, young, athletic), added to the neutral base mesh ----
{ const zlib=require('zlib');
  for(const [name,w] of TARGETS){ const fp=path.join(dir,name+'.target.gz'); let n=0;
    for(const l of zlib.gunzipSync(fs.readFileSync(fp)).toString().split('\n')){ const a=l.trim().split(/\s+/); if(a.length<4||a[0][0]==='#') continue; const p=P0[+a[0]]; if(!p) continue; p.x+=w*+a[1]; p.y+=w*+a[2]; p.z+=w*+a[3]; n++; }
    console.log('target',name,w,n); } }
const joint=n=>{ const ix=SK.joints[n], p=v3(0,0,0); for(const i of ix) p.add(P0[i]); return p.multiplyScalar(1/ix.length); };
// ---- MakeHuman skeleton, parents first ----
const MB=SK.bones, order=[]; { const done=new Set(), go=b=>{ if(done.has(b)) return; if(MB[b].parent) go(MB[b].parent); done.add(b); order.push(b); }; Object.keys(MB).forEach(go); }
const head=b=>joint(MB[b].head), tail=b=>joint(MB[b].tail);
// ---- re-pose into the T-pose: every bone gets a rigid transform; a delta is a rotation about the bone's own (already moved) head ----
const M={}, X=v3(1,0,0), Y=v3(0,1,0);
const cur=(b,p)=>p.clone().applyMatrix4(M[b]);                      // a rest-space point carried by bone b
const about=(pivot,q)=>new THREE.Matrix4().makeTranslation(pivot.x,pivot.y,pivot.z).multiply(new THREE.Matrix4().makeRotationFromQuaternion(q)).multiply(new THREE.Matrix4().makeTranslation(-pivot.x,-pivot.y,-pivot.z));
const basisQ=(a1,a2,b1,b2)=>{   // rotation taking direction a1 onto b1 and (the part of a2 across a1) onto (the part of b2 across b1)
  const mk=(d,n)=>{ const e1=d.clone().normalize(), e2=n.clone().addScaledVector(e1,-n.dot(e1)).normalize(), e3=new THREE.Vector3().crossVectors(e1,e2); return new THREE.Matrix4().makeBasis(e1,e2,e3); };
  return new THREE.Quaternion().setFromRotationMatrix(mk(b1,b2).multiply(mk(a1,a2).transpose())); };
const delta={};   // filled in as the walk reaches each bone
for(const b of order){
  const par=MB[b].parent; M[b]=par?M[par].clone():new THREE.Matrix4();
  const m=b.match(/^(.*)\.(L|R)$/), base=m?m[1]:b, sd=m?(m[2]==='L'?1:-1):0, S=m?'.'+m[2]:'';
  let q=null; const pv=cur(b,head(b));
  if(base==='upperleg01'){   // legs straight down under the hips
    const hip=pv, ank=cur(b,head('foot'+S)); q=new THREE.Quaternion().setFromUnitVectors(ank.sub(hip).normalize(),v3(0,-1,0)); }
  else if(base==='upperarm01'){   // upper arm along x, the elbow hinge vertical so the forearm folds forward
    const sh=pv, el=cur(b,head('lowerarm01'+S)), wr=cur(b,head('wrist'+S)), u=el.clone().sub(sh), f=wr.clone().sub(el), n=new THREE.Vector3().crossVectors(u,f);
    q=basisQ(u,n,v3(sd,0,0),v3(0,-sd,0)); }
  else if(base==='lowerarm01'){   // straighten the elbow, then start turning the palm down (half here, half in lowerarm02)
    const el=pv, wr=cur(b,head('wrist'+S)); q=new THREE.Quaternion().setFromUnitVectors(wr.sub(el).normalize(),v3(sd,0,0));
    M[b].premultiply(about(pv,q)); q=null;
    const w0=cur(b,head('wrist'+S)), a=cur(b,head('finger2-1'+S)).sub(w0), c=cur(b,head('finger5-1'+S)).sub(w0), palm=new THREE.Vector3().crossVectors(a,c).multiplyScalar(-sd);
    palm.x=0; palm.normalize(); const tau=Math.atan2(sd*palm.z,-palm.y)*-sd;   // signed angle about x from the palm normal to straight down
    delta.tau=delta.tau||{}; delta.tau[S]=Math.atan2(-(palm.y*0-palm.z*(-1)),palm.y*(-1)+palm.z*0);   // angle from palm to (0,-1,0) about +x
    q=new THREE.Quaternion().setFromAxisAngle(X,delta.tau[S]*0.5); }
  else if(base==='lowerarm02'){ q=new THREE.Quaternion().setFromAxisAngle(X,delta.tau[S]*0.5); }
  else if(base==='wrist'){   // hand along x
    const w0=pv, tip=cur(b,tail('finger3-3'+S)); const d=tip.sub(w0).normalize(); q=new THREE.Quaternion().setFromUnitVectors(d,v3(sd,0,0).lerp(d,0.0).normalize()); }
  else if(/^finger[2-5]-[123]$/.test(base)){   // relaxed fingers: each joint curls a little toward the palm (palm faces down, so about z)
    const k=+base[6], j=+base[8]; q=new THREE.Quaternion().setFromAxisAngle(v3(0,0,1),-sd*([10,16,12][j-1]+(k-2)*2.5)*Math.PI/180); }
  else if(/^finger1-[23]$/.test(base)){ q=new THREE.Quaternion().setFromAxisAngle(v3(0,-0.5,sd*0.2).normalize(),sd*8*Math.PI/180); }
  if(q) M[b].premultiply(about(pv,q));
}
// ---- reduce to the game's 22 bones ----
const BONES=OLD.bones, BPAR=OLD.parent;
function red(b){ const m=b.match(/^(.*)\.(L|R)$/), base=m?m[1]:b, side=m?(m[2]==='L'?'Left':'Right'):'';
  if(/^(root|pelvis)/.test(base)) return 'Hips';
  if(base==='spine05'||base==='spine04') return 'Spine'; if(base==='spine03') return 'Spine1'; if(base==='spine02'||base==='spine01'||base==='breast') return 'Spine2';
  if(base==='neck01'||base==='neck02'||base==='neck03') return 'Neck';
  if(base==='clavicle'||base==='shoulder01') return side+'Shoulder';
  if(/^upperarm/.test(base)) return side+'Arm'; if(/^lowerarm/.test(base)) return side+'ForeArm'; if(/^(wrist|finger|metacarpal)/.test(base)) return side+'Hand';
  if(/^upperleg/.test(base)) return side+'UpLeg'; if(/^lowerleg/.test(base)) return side+'Leg'; if(base==='foot') return side+'Foot'; if(/^toe/.test(base)) return side+'ToeBase';
  return 'Head'; }   // head and every face bone
const REP={Hips:'spine05',Spine:'spine04',Spine1:'spine03',Spine2:'spine02',Neck:'neck01',Head:'head'};
for(const [S,N] of [['.L','Left'],['.R','Right']]) Object.assign(REP,{[N+'Shoulder']:'clavicle'+S,[N+'Arm']:'upperarm01'+S,[N+'ForeArm']:'lowerarm01'+S,[N+'Hand']:'wrist'+S,[N+'UpLeg']:'upperleg01'+S,[N+'Leg']:'lowerleg01'+S,[N+'Foot']:'foot'+S,[N+'ToeBase']:'foot'+S});
const used=new Set(quads.flat()), V=new Map();
for(const i of used) V.set(i,{id:i,p:new THREE.Vector3(),a:new THREE.Vector3(),bw:{},ws:0});
for(const b in WT){ const r=BONES.indexOf(red(b)); if(r<0) throw new Error('unmapped '+b);
  const un=new THREE.Matrix4().copy(M[REP[BONES[r]]]).invert().multiply(M[b]);   // re-posed by its own bone, then carried back by the game bone it is reduced to: the sculpted pose survives, finger curl and forearm twist are baked
  for(const [i,w] of WT[b]){ const v=V.get(i); if(!v||w<=0) continue; v.p.addScaledVector(P0[i].clone().applyMatrix4(M[b]),w); v.a.addScaledVector(P0[i].clone().applyMatrix4(un),w); v.ws+=w; v.bw[r]=(v.bw[r]||0)+w; if(/^breast/.test(b)) v.bust=(v.bust||0)+w; } }
for(const [i,v] of V){ if(v.ws<=0) throw new Error('unweighted vertex '+i); v.p.multiplyScalar(1/v.ws); v.a.multiplyScalar(1/v.ws); for(const k in v.bw) v.bw[k]/=v.ws; }
const J=(b,end)=>cur(b,end?tail(b):head(b));
const restOf={Hips:J('spine05'),Spine:J('spine04'),Spine1:J('spine03'),Spine2:J('spine02'),Neck:J('neck01'),Head:J('head')};
for(const [S,N] of [['.L','Left'],['.R','Right']]) Object.assign(restOf,{[N+'Shoulder']:J('clavicle'+S),[N+'Arm']:J('upperarm01'+S),[N+'ForeArm']:J('lowerarm01'+S),[N+'Hand']:J('wrist'+S),
  [N+'UpLeg']:J('upperleg01'+S),[N+'Leg']:J('lowerleg01'+S),[N+'Foot']:J('foot'+S),[N+'ToeBase']:J('foot'+S,true)});
let rest=BONES.map(b=>restOf[b]), tip=J('finger3-3.L',true), headTop=J('head',true);
const armW=v=>(v.bw[7]||0)+(v.bw[8]||0)+(v.bw[9]||0)+(v.bw[11]||0)+(v.bw[12]||0)+(v.bw[13]||0);
// bind pose joints (the sculpted pose) and the rotation each game bone makes from there to the T-pose the game's kinematics use
let bind=BONES.map(b=>head(REP[b])); if(BONES[17]==='LeftToeBase'){ bind[17]=tail('foot.L'); bind[21]=tail('foot.R'); }
const tq=BONES.map(b=>new THREE.Quaternion().setFromRotationMatrix(M[REP[b]]));
// ---- normalise: head joint where the old figure had it (the game's heads and height are built around that), feet on the floor, hips over the origin ----
let y0=1e9; for(const v of V.values()) y0=Math.min(y0,v.p.y);
const SC=OLD.rest[5*3+1]/(rest[5].y-y0), cx=rest[0].x, cz=(rest[14].z+rest[0].z)/2, norm=p=>v3((p.x-cx)*SC,(p.y-y0)*SC,(p.z-cz)*SC);
for(const v of V.values()){ v.p=norm(v.p); v.a=norm(v.a); } rest=rest.map(norm); bind=bind.map(norm); tip=norm(tip); headTop=norm(headTop);
for(const i of [0,1,2,3,4,5]) rest[i].x=0;
for(const [l,r] of [[6,10],[7,11],[8,12],[9,13],[14,18],[15,19],[16,20],[17,21]]){ const a=rest[l], b=rest[r], x=(a.x-b.x)/2, y=(a.y+b.y)/2, z=(a.z+b.z)/2; a.set(x,y,z); b.set(-x,y,z); }
for(const s of [[7,8,9],[11,12,13]]){ const y=rest[s[0]].y, z=rest[s[0]].z; for(const i of s){ rest[i].y=y; rest[i].z=z; } }
for(const s of [[14,15,16],[18,19,20]]){ const x=rest[s[0]].x; for(const i of s) rest[i].x=x; rest[s[2]+1].x=x; rest[s[2]+1].y=0; }
console.log('verts',V.size,'quads',quads.length,'scale',SC.toFixed(4));
BONES.forEach((b,i)=>console.log(String(i).padStart(2),b.padEnd(14),rest[i].toArray().map(x=>x.toFixed(3)).join(' '),'   old',OLD.rest.slice(i*3,i*3+3).map(x=>x.toFixed(3)).join(' ')));
console.log('fingertip x',tip.x.toFixed(3),'old',OLD.tipX,'headTop',headTop.y.toFixed(3));
// ---- smooth normals in the bind pose ----
const tris0=[]; for(const q of quads){ tris0.push([q[0],q[1],q[2]]); if(q.length>3) tris0.push([q[0],q[2],q[3]]); }
for(const v of V.values()) v.n=new THREE.Vector3();
{ const e1=new THREE.Vector3(), e2=new THREE.Vector3(), fn=new THREE.Vector3();
  for(const t of tris0){ const a=V.get(t[0]).a, b=V.get(t[1]).a, c=V.get(t[2]).a; e1.subVectors(b,a); e2.subVectors(c,a); fn.crossVectors(e1,e2); for(const i of t) V.get(i).n.add(fn); }
  for(const v of V.values()) v.n.normalize(); }
// ---- regions (measured in the T-pose) and atlas layout: see bodyTex() in the game ----
const AW=1024, AH=512;
const R={v:3,shX:rest[7].x, neckCut:rest[5].y-0.046, waist:rest[0].y+0.035, jerseyBot:rest[0].y-0.012, jerseyTop:rest[4].y+0.045, shortsBot:rest[15].y+0.05, legTop:0.56, tipX:tip.x+0.005, armX0:rest[7].x*0.93, ankleCut:0.062, neckTube:1, cloth:1};
console.log('regions',R);
const ang=p=>{ let a=Math.atan2(p.x,p.z); let u=(a+Math.PI/2)/(2*Math.PI); if(u<0) u+=1; return u; };   // 0 = player's right side, .25 = front, .5 = left side, .75 = back
// signed distances (positive = covered by the cloth), all in the T-pose
const ySh=rest[7].y, xSh=rest[7].x, yNk=rest[4].y+0.012;
const fArm=p=>{ const A=xSh*(0.8+0.3*sm(ySh+0.01,ySh-0.085,p.y)); return (A-Math.abs(p.x))+sm(ySh-0.075,ySh-0.115,p.y); };          // arm holes: from the strap on the shoulder down round the armpit
const fCol=p=>Math.hypot(p.x,(p.y-yNk)*(p.z>0?0.8:1.25))-(0.043+0.02*sm(-0.02,0.03,p.z));                                           // collar: a deeper scoop in front
const fJer=v=>v.fj!==undefined?v.fj:(v.fj=Math.min(v.p.y-R.jerseyBot,fArm(v.p),fCol(v.p),armW(v)>0.75?-0.01:1));
const fSho=v=>v.fs!==undefined?v.fs:(v.fs=Math.min(R.waist-v.p.y,v.p.y-R.shortsBot));
// ---- cutting triangles along a field: the edge of the cloth is the zero line itself, not a ragged row of triangles ----
let nextId=1e6; const mids=new Map();
function mid(a,b,fa,fb,tag){ const key=(a.id<b.id?a.id+'|'+b.id:b.id+'|'+a.id)+'|'+tag; let m=mids.get(key); if(m) return m;
  const t=fa/(fa-fb), L=(x,y)=>x.clone().lerp(y,t); m={id:nextId++,p:L(a.p,b.p),a:L(a.a,b.a),n:L(a.n,b.n).normalize(),bw:{}};
  for(const k in a.bw) m.bw[k]=(m.bw[k]||0)+a.bw[k]*(1-t); for(const k in b.bw) m.bw[k]=(m.bw[k]||0)+b.bw[k]*t; mids.set(key,m); return m; }
function cut(tris,f,level,tag){ const inside=[], outside=[];
  for(const t of tris){ const d=t.map(v=>f(v)-level), pos=d.filter(x=>x>=0).length;
    if(pos===3){ inside.push(t); continue; } if(pos===0){ outside.push(t); continue; }
    const k=pos===1?d.findIndex(x=>x>=0):d.findIndex(x=>x<0), a=t[k], b=t[(k+1)%3], c=t[(k+2)%3], ab=mid(a,b,d[k],d[(k+1)%3],tag), ac=mid(a,c,d[k],d[(k+2)%3],tag);
    (pos===1?inside:outside).push([a,ab,ac]); (pos===1?outside:inside).push([ab,b,c],[ab,c,ac]); }
  return [inside,outside]; }
const T0=tris0.map(t=>t.map(i=>V.get(i)));
const bwOf=vs=>{ const bw={}; for(const v of vs) for(const b in v.bw) bw[b]=(bw[b]||0)+v.bw[b]/3; return bw; }, cen=vs=>v3(0,0,0).addScaledVector(vs[0].p,1/3).addScaledVector(vs[1].p,1/3).addScaledVector(vs[2].p,1/3);
// body: no head (cut level at the base of the neck) and no feet; skin well under the cloth is dropped
let body=cut(T0,v=>R.neckCut-v.p.y,0,'neck')[0];
{ const keep=[]; let cutF=0; for(const t of body){ const bw=bwOf(t), c=cen(t); if(c.y<R.ankleCut&&((bw[16]||0)+(bw[17]||0)+(bw[20]||0)+(bw[21]||0))>0.3){ cutF++; continue; } keep.push(t); } body=keep; console.log('foot tris cut',cutF); }
const torso=body.filter(t=>armW({bw:bwOf(t)})<0.9);
const [jer]=cut(torso,fJer,0,'j'), [jerIn,jerTrim]=cut(jer,v=>Math.min(fArm(v.p),fCol(v.p)),0.0075,'jt');
const [sho]=cut(torso,fSho,0,'s'), [shoIn,shoTrim]=cut(sho,v=>v.p.y-R.shortsBot,0.011,'st');
const skin=body.filter(t=>!(t.every(v=>fJer(v)>0.02)||t.every(v=>fSho(v)>0.02)));
console.log('tris: skin',skin.length,'jersey',jerIn.length,'+trim',jerTrim.length,'shorts',shoIn.length,'+trim',shoTrim.length);
// ---- uv ----
const TRIM=[900/AW,1-40/AH], SKIN=[840/AW,1-40/AH];
function shortsTurn(p,sg){ const leg=1-sm(rest[14].y-0.03,rest[14].y+0.035,p.y), dx=p.x-sg*Math.abs(rest[14].x)*leg, phi=Math.atan2(Math.abs(p.z),sg*dx);
  return (p.z>=0?1:-1)*0.5*((1-leg)*0.5*Math.min(1,phi/(Math.PI/2))+leg*phi/Math.PI); }
function shortsU(vs,sg){ const th=vs.map(v=>shortsTurn(v.p,sg)); for(let k=1;k<3;k++){ if(th[k]-th[0]>0.5) th[k]-=1; else if(th[k]-th[0]<-0.5) th[k]+=1; }
  const add=Math.min(...th)<0?1:0; return th.map(t=>{ const u=0.5*(t+add); return sg<0?u:1-u; }); }
const out={pos:[],nor:[],uv:[],si:[],sw:[],idx:[]}, map=new Map();
function emit(v,kind,uv,off){ const key=v.id+'|'+kind+'|'+Math.round(uv[0]*8192)+'|'+Math.round(uv[1]*8192); let id=map.get(key); if(id!==undefined) return id;
  id=out.pos.length/3; map.set(key,id); out.pos.push(v.a.x+v.n.x*off,v.a.y+v.n.y*off,v.a.z+v.n.z*off); out.nor.push(v.n.x,v.n.y,v.n.z); out.uv.push(uv[0],uv[1]);
  const e=Object.entries(v.bw).sort((a,b)=>b[1]-a[1]).slice(0,3), s=e.reduce((a,x)=>a+x[1],0); while(e.length<3) e.push([0,0]); out.si.push(...e.map(x=>+x[0])); out.sw.push(...e.map(x=>x[1]/s)); return id; }
// skin: arm strips (sleeve, wrist band), leg strip (sock), plain skin elsewhere
for(const t of skin){ const bw=bwOf(t), c=cen(t), arm=armW({bw}), reg=(Math.abs(c.x)>R.shX&&arm>0.35)||(Math.abs(c.x)>0.07&&c.y>R.waist)?(c.x>0?'armL':'armR'):c.y<R.legTop&&arm<0.2?'leg':'skin';   // the shoulder cap outside the strap reads the top of the arm strip (a referee's sleeve starts there)
  for(const v of t){ const p=v.p; let uv=SKIN;
    if(reg==='leg') uv=[580/AW,p.y/R.legTop]; else if(reg!=='skin'){ const k=Math.min(1,Math.max(0,(Math.abs(p.x)-R.armX0)/(R.tipX-R.armX0))); uv=[(reg==='armL'?660:740)/AW,1-(4+k*504)/AH]; }
    out.idx.push(emit(v,reg,uv,0)); } }
// jersey: wrapped round the body, a few millimetres off the skin, looser toward the hem
const jOff=v=>0.004+0.006*sm(ySh-0.1,R.waist,v.p.y);
for(const t of jerIn){ const us=t.map(v=>ang(v.p)), wrap=Math.max(...us)-Math.min(...us)>0.5;
  t.forEach((v,k)=>{ const u=us[k]+(wrap&&us[k]<0.5?1:0), vv=(v.p.y-R.jerseyBot)/(R.jerseyTop-R.jerseyBot); out.idx.push(emit(v,'j',[u*512/AW,1-(256-vv*256)/AH],jOff(v))); }); }
for(const t of jerTrim) for(const v of t) out.idx.push(emit(v,'jt',TRIM,jOff(v)));
// shorts: under the jersey at the waist, hanging a little wider toward the hem
const sOff=v=>0.003+0.011*sm(R.waist,R.shortsBot,v.p.y);
for(const t of shoIn){ const su=shortsU(t,cen(t).x>=0?1:-1); t.forEach((v,k)=>{ const vv=(v.p.y-R.shortsBot)/(R.waist-R.shortsBot); out.idx.push(emit(v,'s',[su[k]*512/AW,1-(384-vv*128)/AH],sOff(v))); }); }
for(const t of shoTrim) for(const v of t) out.idx.push(emit(v,'st',TRIM,sOff(v)));
// ---- neck: the rim of the cut is drawn up as one tube of the same mesh, easing into an ellipse and from the neck bone's weights to the head's ----
{ const rimV=[...mids.entries()].filter(e=>e[0].endsWith('|neck')).map(e=>e[1]), cxn=rimV.reduce((a,r)=>a+r.a.x,0)/rimV.length, czn=rimV.reduce((a,r)=>a+r.a.z,0)/rimV.length;
  rimV.sort((p,q)=>Math.atan2(p.a.z-czn,p.a.x-cxn)-Math.atan2(q.a.z-czn,q.a.x-cxn));
  const Y0=R.neckCut, Y1=rest[5].y+0.032, RINGS=6, tz=rest[5].z+0.004; let prev=rimV.map(v=>emit(v,'skin',SKIN,0));
  for(let k=1;k<=RINGS;k++){ const t=k/RINGS, y=Y0+(Y1-Y0)*t, e=sm(0,0.45,t), s5=sm(0.15,0.85,t), ring=[];
    for(const r of rimV){ const a=Math.atan2(r.a.z-czn,r.a.x-cxn), ex=Math.cos(a)*(0.0335-0.004*t), ez=(tz-czn)*t+Math.sin(a)*(Math.sin(a)>0?0.027:0.03);
      const id=out.pos.length/3; out.pos.push(cxn+(r.a.x-cxn)*(1-e)+ex*e,y,czn+(r.a.z-czn)*(1-e)+ez*e);
      const nl=Math.hypot(Math.cos(a)/0.0335,Math.sin(a)/0.028)||1; out.nor.push(Math.cos(a)/0.0335/nl,0,Math.sin(a)/0.028/nl); out.uv.push(...SKIN);
      const w={}; for(const b in r.bw) w[b]=(w[b]||0)+r.bw[b]*(1-e); w[4]=(w[4]||0)+e*(1-s5); w[5]=(w[5]||0)+e*s5;
      const en=Object.entries(w).sort((p,q)=>q[1]-p[1]).slice(0,3), sum=en.reduce((p,q)=>p+q[1],0); while(en.length<3) en.push([0,0]);
      out.si.push(...en.map(q=>+q[0])); out.sw.push(...en.map(q=>q[1]/sum)); ring.push(id); }
    for(let j=0;j<rimV.length;j++){ const j2=(j+1)%rimV.length; out.idx.push(prev[j],prev[j2],ring[j], prev[j2],ring[j2],ring[j]); }
    prev=ring; }
  console.log('neck tube: rim',rimV.length); }
console.log('out verts',out.pos.length/3,'tris',out.idx.length/3);
// ---- clips: same rotations; hip travel rescaled to the new leg length so the feet still meet the floor ----
const hk=rest[0].y/OLD.rest[1], clips={};
for(const k in OLD.clips){ const c=OLD.clips[k]; clips[k]=Object.assign({},c,{hips:c.hips.map(x=>+(x*hk).toFixed(5)),speed:+(c.speed*hk).toFixed(4)}); }
const r5=a=>a.map(x=>+x.toFixed(5));
fs.writeFileSync(dst,JSON.stringify({v:3,source:'MakeHuman base mesh, macro targets, default skeleton and weights (CC0, makehumancommunity.org); motion capture clips as before',
  bones:BONES,parent:BPAR,rest:r5(rest.flatMap(p=>p.toArray())),bind:r5(bind.flatMap(p=>p.toArray())),tq:r5(tq.flatMap(q=>[q.x,q.y,q.z,q.w])),tipX:+tip.x.toFixed(4),headTop:+headTop.y.toFixed(4),regions:R,
  pos:r5(out.pos),nor:out.nor.map(x=>+x.toFixed(3)),uv:r5(out.uv),si:out.si,sw:out.sw.map(x=>+x.toFixed(3)),idx:out.idx,clips}));
console.log('wrote',dst,(fs.statSync(dst).size/1e6).toFixed(2)+' MB');
