// Builds assets/body/body.json from the MakeHuman base mesh (CC0): a continuous human body instead of the jointed mannequin.
// Inputs (all CC0, from github.com/makehumancommunity/makehuman, makehuman/data):
//   3dobjs/base.obj, rigs/default.mhskel, rigs/default_weights.mhw
// plus the previous body.json, whose motion-capture clips (idle / walk / run, stored as rotations away from a T-pose rest)
// are carried over unchanged. To make that valid the mesh is re-posed here into the same T-pose: arms straight out
// with the palms down, legs straight down. Feet are cut off at the ankle (the game attaches its own shoes) and the head
// at the neck (the game attaches its own heads).
// usage: node tools/convert_mh.js <dir with the three MakeHuman files> <old body.json> assets/body/body.json   (needs `npm i three@0.128`)
const fs=require('fs'), path=require('path'), THREE=require('three');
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
const used=new Set(quads.flat()), V=new Map();
for(const i of used) V.set(i,{p:new THREE.Vector3(),bw:{},ws:0});
for(const b in WT){ const r=BONES.indexOf(red(b)); if(r<0) throw new Error('unmapped '+b);
  for(const [i,w] of WT[b]){ const v=V.get(i); if(!v||w<=0) continue; v.p.addScaledVector(P0[i].clone().applyMatrix4(M[b]),w); v.ws+=w; v.bw[r]=(v.bw[r]||0)+w; if(/^breast/.test(b)) v.bust=(v.bust||0)+w; } }
for(const [i,v] of V){ if(v.ws<=0) throw new Error('unweighted vertex '+i); v.p.multiplyScalar(1/v.ws); for(const k in v.bw) v.bw[k]/=v.ws; }
const J=(b,end)=>cur(b,end?tail(b):head(b));
const restOf={Hips:J('spine05'),Spine:J('spine04'),Spine1:J('spine03'),Spine2:J('spine02'),Neck:J('neck01'),Head:J('head')};
for(const [S,N] of [['.L','Left'],['.R','Right']]) Object.assign(restOf,{[N+'Shoulder']:J('clavicle'+S),[N+'Arm']:J('upperarm01'+S),[N+'ForeArm']:J('lowerarm01'+S),[N+'Hand']:J('wrist'+S),
  [N+'UpLeg']:J('upperleg01'+S),[N+'Leg']:J('lowerleg01'+S),[N+'Foot']:J('foot'+S),[N+'ToeBase']:J('foot'+S,true)});
let rest=BONES.map(b=>restOf[b]), tip=J('finger3-3.L',true), headTop=J('head',true);
// ---- proportions of a basketball player: longer legs and arms than the average figure ----
const armW=v=>(v.bw[7]||0)+(v.bw[8]||0)+(v.bw[9]||0)+(v.bw[11]||0)+(v.bw[12]||0)+(v.bw[13]||0);
const legW=v=>{ let s=0; for(const k of [14,15,16,17,18,19,20,21]) s+=v.bw[k]||0; return s; };
{ let y0=1e9; for(const v of V.values()) y0=Math.min(y0,v.p.y);
  const hipY=rest[14].y, LEG=1.09, legMap=y=>y<hipY?hipY-(hipY-y)*LEG:y;                 // stretch below the hip joints (the floor moves down, renormalised later)
  const shX=Math.abs(rest[7].x), wrX=Math.abs(rest[9].x), ARM=1.13, armMap=x=>{ const a=Math.abs(x), s=Math.sign(x); return a<shX?x:a<wrX?s*(shX+(a-shX)*ARM):s*(a+(wrX-shX)*(ARM-1)); };
  for(const v of V.values()){ const p=v.p, lw=Math.max(legW(v),sm(hipY,hipY-0.6,p.y)), aw=armW(v);
    p.y+=(legMap(p.y)-p.y)*Math.min(1,lw); p.x+=(armMap(p.x)-p.x)*Math.min(1,aw*1.2); }
  for(const i of [14,15,16,17,18,19,20,21]) rest[i].y=legMap(rest[i].y);
  for(const i of [7,8,9,11,12,13]) rest[i].x=armMap(rest[i].x); tip.x=armMap(tip.x);
  // male athletic build from the neutral figure: flat chest, broad shoulders, straight waist, thicker neck, arms and legs
  const cY=rest[3].y, nY=rest[4].y, wY=rest[1].y, hY=rest[0].y, SH=0.17, ax=[rest[7].y,rest[7].z], hx=Math.abs(rest[14].x);
  for(const v of V.values()){ const p=v.p, aw=armW(v), t=1-sm(0.2,0.8,aw), lw=legW(v);
    if(v.bust) p.z-=Math.min(1,v.bust*1.4)*0.42*sm(0.2,1.0,p.z);                                           // bust -> flat pectorals
    if((v.bw[4]||0)>0){ const k=1+0.28*Math.min(1,(v.bw[4]||0)*1.5); p.x*=k; p.z=0.15+(p.z-0.15)*k; }       // neck
    if(aw>0.02){ const k=1+(0.26-0.1*sm(wrX*0.8,wrX*1.1,Math.abs(p.x)))*sm(0.3,0.9,aw); p.y=ax[0]+(p.y-ax[0])*k; p.z=ax[1]+(p.z-ax[1])*k; }   // arms
    if(lw>0.5&&p.y<hipY-0.5){ const k=1+0.1*sm(0.5,0.9,lw), sg=Math.sign(p.x)||1; p.x=sg*hx+(p.x-sg*hx)*k; p.z*=k; }                          // legs
    if(p.y>hipY-1.2&&p.y<nY+0.3){
      const chest=sm(wY+0.3,cY+1.0,p.y)*(1-sm(nY-0.2,nY+0.35,p.y)), waist=sm(hY-0.9,hY+0.2,p.y)*(1-sm(wY+0.5,cY+0.6,p.y)), hips=sm(hipY-1.2,hipY-0.3,p.y)*(1-sm(hY-0.2,hY+0.5,p.y));
      p.x*=1+(SH*chest+0.05*waist-0.04*hips)*t; p.z=0.1+(p.z-0.1)*(1+(0.06*chest+0.02*waist-0.05*hips)*t); }
    if(aw>0.02) p.x+=Math.sign(p.x)*SH*shX*sm(0.02,0.5,aw); }
  for(const i of [7,8,9]) rest[i].x+=SH*shX; for(const i of [11,12,13]) rest[i].x-=SH*shX; tip.x+=SH*shX; rest[6].x+=SH*shX*0.4; rest[10].x-=SH*shX*0.4;
}
// ---- normalise: head joint where the old figure had it (the game's heads and height are built around that), feet on the floor, hips over the origin ----
let y0=1e9; for(const v of V.values()) y0=Math.min(y0,v.p.y);
const SC=OLD.rest[5*3+1]/(rest[5].y-y0), cx=rest[0].x, cz=(rest[14].z+rest[0].z)/2, norm=p=>v3((p.x-cx)*SC,(p.y-y0)*SC,(p.z-cz)*SC);
for(const v of V.values()) v.p=norm(v.p); rest=rest.map(norm); tip=norm(tip); headTop=norm(headTop);
// spine joints sit on the centre line; left/right joints are made exactly symmetric
for(const i of [0,1,2,3,4,5]) rest[i].x=0;
for(const [l,r] of [[6,10],[7,11],[8,12],[9,13],[14,18],[15,19],[16,20],[17,21]]){ const a=rest[l], b=rest[r], x=(a.x-b.x)/2, y=(a.y+b.y)/2, z=(a.z+b.z)/2; a.set(x,y,z); b.set(-x,y,z); }
// arm joints on one straight line along x, leg joints on one vertical line (the clips and the game's IK assume it)
for(const s of [[7,8,9],[11,12,13]]){ const y=rest[s[0]].y, z=rest[s[0]].z; for(const i of s){ rest[i].y=y; rest[i].z=z; } }
for(const s of [[14,15,16],[18,19,20]]){ const x=rest[s[0]].x; for(const i of s) rest[i].x=x; rest[s[2]+1].x=x; rest[s[2]+1].y=0; }
console.log('verts',V.size,'quads',quads.length,'scale',SC.toFixed(4));
BONES.forEach((b,i)=>console.log(String(i).padStart(2),b.padEnd(14),rest[i].toArray().map(x=>x.toFixed(3)).join(' '),'   old',OLD.rest.slice(i*3,i*3+3).map(x=>x.toFixed(3)).join(' ')));
console.log('fingertip x',tip.x.toFixed(3),'old',OLD.tipX,'headTop',headTop.y.toFixed(3));
// ---- regions and atlas uv (same layout as before: see bodyTex() in the game) ----
const AW=1024, AH=512, NECK_UP=+(process.env.NECK_UP||-0.046);   // level cut at the base of the neck, below the chin: the game adds its own neck column up into the head
const R={shX:rest[7].x*0.93, neckCut:rest[5].y+NECK_UP, waist:rest[0].y+0.03, torsoTop:rest[4].y+0.002, shortsBot:rest[15].y+0.04, legTop:0.56, tipX:tip.x+0.005, armX0:rest[7].x*0.93, ankleCut:0.062};
console.log('regions',R);
const ang=p=>{ let a=Math.atan2(p.x,p.z); let u=(a+Math.PI/2)/(2*Math.PI); if(u<0) u+=1; return u; };   // 0 = player's right side, .25 = front, .5 = left side, .75 = back
function regionOf(c,bw){ const arm=(bw[7]||0)+(bw[8]||0)+(bw[9]||0)+(bw[11]||0)+(bw[12]||0)+(bw[13]||0);
  if(Math.abs(c.x)>R.shX*1.22&&(arm>0.35||arm>0.8)) return c.x>0?'armL':'armR';   // the arm strip starts out on the deltoid: the edge of the jersey round the shoulder is then drawn by the texture's arm hole, not by a ragged row of triangles
  if(c.y>R.torsoTop) return 'jersey';   // above the jersey the same mapping runs on (v > 1 reads the top texel row, which is skin), so the straps end in a clean texel line
  if(c.y>R.waist) return 'jersey';
  if(c.y>R.shortsBot-0.03) return 'shorts';   // the triangles just under the hem use the shorts mapping too (their texels are skin), so the hem is a clean line
  return 'leg'; }
// shorts: each leg is wrapped on its own (turn 0 = outside of the leg, where the side stripe is; the inside of the thigh is plain
// cloth), blending into half the body round the hips. Returned as a turn in (-0.5, 0.5]: front positive, back negative.
function shortsTurn(p,sg){ const leg=1-sm(rest[14].y-0.03,rest[14].y+0.035,p.y), dx=p.x-sg*Math.abs(rest[14].x)*leg, phi=Math.atan2(Math.abs(p.z),sg*dx);
  return (p.z>=0?1:-1)*0.5*((1-leg)*0.5*Math.min(1,phi/(Math.PI/2))+leg*phi/Math.PI); }
function shortsU(vs,sg){ const th=vs.map(v=>shortsTurn(v.p,sg)); for(let k=1;k<3;k++){ if(th[k]-th[0]>0.5) th[k]-=1; else if(th[k]-th[0]<-0.5) th[k]+=1; }
  const add=Math.min(...th)<0?1:0; return th.map(t=>{ const u=0.5*(t+add); return sg<0?u:1-u; }); }   // right leg on atlas columns 0..256(+), left leg mirrored on 512..256
function uvOf(reg,p,shift){
  if(reg==='jersey'){ const u=ang(p)+shift, v=(p.y-R.waist)/(R.torsoTop-R.waist); return [u*512/AW, 1-(256-v*256)/AH]; }
  if(reg==='shorts'){ const v=(p.y-R.shortsBot)/(R.waist-R.shortsBot); return [shift*512/AW, 1-(384-v*128)/AH]; }   // shift = u from shortsU()
  if(reg==='leg'){ const v=p.y/R.legTop; return [580/AW, v]; }
  if(reg==='armL'||reg==='armR'){ const t=Math.min(1,Math.max(0,(Math.abs(p.x)-R.armX0)/(R.tipX-R.armX0))); return [(reg==='armL'?660:740)/AW, 1-(4+t*504)/AH]; }
  return [840/AW, 1-40/AH]; }
// loose clothes: the jersey stands a little off the body, the shorts hang as a tube round each thigh
{ const hx=rest[14].x;
  for(const v of V.values()){ const p=v.p, aw=armW(v); if(aw>0.9) continue;
    if(aw<=0.5&&p.y>R.shortsBot-0.004&&p.y<=R.waist+0.02){
      const e=sm(R.shortsBot-0.004,R.shortsBot+0.004,p.y), leg=1-sm(rest[14].y-0.03,rest[14].y+0.035,p.y), sg=Math.sign(p.x)||1, c0=sg*hx*leg, dx=p.x-c0, dz=p.z, r=Math.hypot(dx,dz)||1e-6;
      const t=1-(p.y-R.shortsBot)/(R.waist-R.shortsBot), rmin=(0.058+0.014*t)*leg*e, r2=Math.max(r+0.005*e,rmin);
      p.x=c0+dx/r*r2; p.z=dz/r*r2; if(leg>0.5&&sg*p.x<0.004) p.x=sg*0.004; }
    else if(p.y>R.waist+0.02&&p.y<R.torsoTop){ const k=0.007*(1-sm(R.torsoTop-0.06,R.torsoTop,p.y))*(1-sm(0.2,0.9,aw)), l=   /* fades out toward the arm instead of stopping at one row of vertices */Math.hypot(p.x,p.z)||1; p.x+=p.x/l*k; p.z+=p.z/l*k; } } }
// ---- triangles, smooth normals ----
const tris=[]; for(const q of quads){ tris.push([q[0],q[1],q[2]]); if(q.length>3) tris.push([q[0],q[2],q[3]]); }
for(const v of V.values()) v.n=new THREE.Vector3();
{ const e1=new THREE.Vector3(), e2=new THREE.Vector3(), fn=new THREE.Vector3(); let flip=0;
  for(const t of tris){ const a=V.get(t[0]).p, b=V.get(t[1]).p, c=V.get(t[2]).p; e1.subVectors(b,a); e2.subVectors(c,a); fn.crossVectors(e1,e2); for(const i of t) V.get(i).n.add(fn); }
  for(const v of V.values()) v.n.normalize(); }
const out={pos:[],nor:[],uv:[],si:[],sw:[],idx:[]}, map=new Map(), neckEdges=[]; let cutH=0, cutF=0;
for(const t of tris){
  const vs=t.map(i=>V.get(i)), c=v3(0,0,0), bw={}; for(const v of vs){ c.addScaledVector(v.p,1/3); for(const b in v.bw) bw[b]=(bw[b]||0)+v.bw[b]/3; }
  if(Math.min(vs[0].p.y,vs[1].p.y,vs[2].p.y)>=R.neckCut){ cutH++; continue; }   // the neck ends in a level ring inside the game's head: triangles crossing the cut are kept and flattened onto it
  { const up=t.map((i,k)=>vs[k].p.y>=R.neckCut); if(up[0]+up[1]+up[2]===2){ const k=up.indexOf(false); neckEdges.push([t[(k+1)%3],t[(k+2)%3]]); } }   // rim of the cut, in triangle order
  if(c.y<R.ankleCut&&((bw[16]||0)+(bw[17]||0)+(bw[20]||0)+(bw[21]||0))>0.3){ cutF++; continue; }
  const reg=regionOf(c,bw), us=vs.map(v=>ang(v.p)), wrap=reg==='jersey'&&Math.max(...us)-Math.min(...us)>0.5;
  const su=reg==='shorts'?shortsU(vs,c.x>=0?1:-1):null;
  t.forEach((i,k)=>{ const sh=su?su[k]:wrap&&us[k]<0.5?1:0, key=i+'|'+reg+'|'+(su?Math.round(sh*4096):sh); let id=map.get(key);
    if(id===undefined){ id=out.pos.length/3; map.set(key,id); const v=vs[k]; out.pos.push(v.p.x,Math.min(v.p.y,R.neckCut),v.p.z); out.nor.push(v.n.x,v.n.y,v.n.z); out.uv.push(...uvOf(reg,v.p,sh));
      const e=Object.entries(v.bw).sort((a,b)=>b[1]-a[1]).slice(0,3); const s=e.reduce((a,x)=>a+x[1],0); while(e.length<3) e.push([0,0]);
      out.si.push(...e.map(x=>+x[0])); out.sw.push(...e.map(x=>x[1]/s)); }
    out.idx.push(id); });
}
// ---- neck: the rim of the cut is drawn up as one tube of the same mesh (shared vertices), easing from the shape of the rim into
//      an ellipse and from the neck bone's weights to the head's, so nothing is pieced together under the jaw ----
{ const next=new Map(neckEdges.map(e=>[e[0],e[1]])), loop=[]; let cur=neckEdges[0][0];
  for(let n=0;n<neckEdges.length+2;n++){ loop.push(cur); cur=next.get(cur); if(cur===undefined||cur===loop[0]) break; }
  if(cur!==loop[0]||loop.length!==neckEdges.length) throw new Error('neck rim is not one closed loop: '+loop.length+' of '+neckEdges.length);
  const rim=loop.map(i=>{ let id; for(const [k,v] of map) if(k.startsWith(i+'|')){ id=v; break; } if(id===undefined) throw new Error('rim vertex not found'); return {id,u:out.uv[id*2],x:out.pos[id*3],z:out.pos[id*3+2],w:V.get(i).bw}; });
  const cx=rim.reduce((a,r)=>a+r.x,0)/rim.length, cz=rim.reduce((a,r)=>a+r.z,0)/rim.length, Y0=R.neckCut, Y1=rest[5].y+0.032, RINGS=6, tz=rest[5].z+0.004;
  let prev=rim.map(r=>r.id);
  for(let k=1;k<=RINGS;k++){ const t=k/RINGS, y=Y0+(Y1-Y0)*t, e=sm(0,0.45,t), s5=sm(0.15,0.85,t), ring=[];
    for(const r of rim){ const a=Math.atan2(r.z-cz,r.x-cx), ex=Math.cos(a)*(0.0335-0.004*t), ez=tz*t+cz*(1-t)-cz+Math.sin(a)*(Math.sin(a)>0?0.027:0.03);
      const x=cx+(r.x-cx)*(1-e)+ex*e, z=cz+(r.z-cz)*(1-e)+ez*e, id=out.pos.length/3; out.pos.push(x,y,z);
      const nl=Math.hypot(Math.cos(a)/0.0335,Math.sin(a)/0.028)||1; out.nor.push(Math.cos(a)/0.0335/nl,0,Math.sin(a)/0.028/nl); out.uv.push(r.u,1-3/AH);   // same column as the rim vertex, in the skin rows at the top of the jersey block
      const w={}; for(const b in r.w) w[b]=(w[b]||0)+r.w[b]*(1-e); w[4]=(w[4]||0)+e*(1-s5); w[5]=(w[5]||0)+e*s5;
      const en=Object.entries(w).sort((p,q)=>q[1]-p[1]).slice(0,3), sum=en.reduce((p,q)=>p+q[1],0); while(en.length<3) en.push([0,0]);
      out.si.push(...en.map(q=>+q[0])); out.sw.push(...en.map(q=>q[1]/sum)); ring.push(id); }
    for(let j=0;j<rim.length;j++){ const j2=(j+1)%rim.length, a=prev[j], b=prev[j2], a2=ring[j], b2=ring[j2]; out.idx.push(b,a,a2, b,a2,b2); }
    prev=ring; }
  console.log('neck tube: rim',rim.length,'centre',cx.toFixed(4),cz.toFixed(4),'top',Y1.toFixed(3)); R.neckTube=1; }
console.log('out verts',out.pos.length/3,'tris',out.idx.length/3,'head tris cut',cutH,'foot tris cut',cutF);
// ---- clips: same rotations; hip travel rescaled to the new leg length so the feet still meet the floor ----
const hk=rest[0].y/OLD.rest[1], clips={};
for(const k in OLD.clips){ const c=OLD.clips[k]; clips[k]=Object.assign({},c,{hips:c.hips.map(x=>+(x*hk).toFixed(5)),speed:+(c.speed*hk).toFixed(4)}); }
const r5=a=>a.map(x=>+x.toFixed(5));
fs.writeFileSync(dst,JSON.stringify({v:2,source:'MakeHuman base mesh, default skeleton and weights (CC0, makehumancommunity.org); motion capture clips as before',
  bones:BONES,parent:BPAR,rest:r5(rest.flatMap(p=>p.toArray())),tipX:+tip.x.toFixed(4),headTop:+headTop.y.toFixed(4),regions:R,
  pos:r5(out.pos),nor:out.nor.map(x=>+x.toFixed(3)),uv:r5(out.uv),si:out.si,sw:out.sw.map(x=>+x.toFixed(3)),idx:out.idx,clips}));
console.log('wrote',dst,(fs.statSync(dst).size/1e6).toFixed(2)+' MB');
