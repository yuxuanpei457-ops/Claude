// The people nearest to the court: photographers on the floor under the baskets, stewards in the corners, and the front rows of the stands, which are pictures (arena.js) until a camera comes close.
'use strict';

// ---------- bending the captured skeleton ----------
function skelReach(Q,P,chain,b,to,pole,last){   // two bones from joint b reach for a place; the joint between them points to `pole`. last: the last bone that goes with them
  const q=new THREE.Quaternion(), A=P[b], l1=P[b+1].distanceTo(A), l2=P[b+2].distanceTo(P[b+1]), d=to.clone().sub(A), n=clamp(d.length(),.12,(l1+l2)*.985); d.normalize();
  const c=(l1*l1+n*n-l2*l2)/(2*l1*n), y=pole.clone().addScaledVector(d,-pole.dot(d)).normalize(), E=A.clone().addScaledVector(d,c*l1).addScaledVector(y,Math.sqrt(Math.max(0,1-c*c))*l1), W=A.clone().addScaledVector(d,n);
  q.setFromUnitVectors(P[b+1].clone().sub(A).normalize(),E.sub(A).normalize()); for(let j=b;j<=last;j++) Q[j].premultiply(q); chain(); q.setFromUnitVectors(P[b+2].clone().sub(P[b+1]).normalize(),W.sub(P[b+1]).normalize()); for(let j=b+1;j<=last;j++) Q[j].premultiply(q); chain();
}

// ---------- photographers ----------
const MEDIA={who:[7,5,6],N:24,ways:3,rows:null,list:[],gear:[]}, MEDIA_CAM=[.0,.075,.215];   // three people, three ways to sit, each a loop of 24 pictures in which the lens follows the play a little. The camera belongs to the head
function mediaPoses(F){
  const C=CROWD.C, L=[]; MEDIA.rows=[]; for(const who of MEDIA.who) for(let w=0;w<MEDIA.ways;w++) for(let f=0;f<MEDIA.N;f++){ const o={who,w,f,from:C.sit0[2]+w*9,make:mediaPose}; if(!f) MEDIA.rows.push(o); L.push(o); }
  for(let f=0;f<MEDIA.N;f++){ const o={f,from:C.stand[2],make:guardPose}; if(!f) MEDIA.guard=o; L.push(o); } return L.concat(cheerPoses());
}
function mediaPose(o,Q,P,chain){
  const V=(x,y,z)=>new THREE.Vector3(x,y,z), q=new THREE.Quaternion(), e=new THREE.Euler(), t=o.f/MEDIA.N*Math.PI*2, pan=.17*Math.sin(t+o.w)+.05*Math.sin(2*t), nod=.02*Math.sin(2*t+1), w=o.w, X=V(1,0,0);
  P[0].y-=.255; chain();   // from the height of a chair to a cushion on the floor
  { const up=P[4].clone().sub(P[0]), now=Math.atan2(up.z,up.y), to=[.20,.30,.10][w]; for(let j=1;j<14;j++){ const k=j<4?j/3:1; q.setFromEuler(e.set((to-now)*k,pan*k*.7,0,'YXZ')); Q[j].premultiply(q); } chain(); }
  { const f=V(0,0,1).applyQuaternion(Q[5]), yaw=Math.atan2(f.x,f.z), pit=Math.asin(clamp(f.y,-1,1)), T=.06+nod; for(const [j,k] of [[4,.5],[5,1]]){ q.setFromAxisAngle(V(0,1,0),(pan-yaw)*k); Q[j].premultiply(q); q.setFromAxisAngle(V(-Math.cos(pan),0,Math.sin(pan)),(T-pit)*k); Q[j].premultiply(q); }
    const r=V(1,0,0).applyQuaternion(Q[5]), roll=Math.asin(clamp(r.y,-1,1)); q.setFromAxisAngle(V(Math.sin(pan),0,Math.cos(pan)),-roll); Q[5].premultiply(q); chain(); }
  // legs: both knees up, or one stretched out
  for(const s of [1,-1]){ const b=s>0?14:18, out=[[.17,.50],[.24,.46],[s>0?.30:.10,s>0?.74:.40]][w], turn=s*[.25,.45,.35][w]; skelReach(Q,P,chain,b,V(s*out[0],.085,P[0].z+out[1]),V(s*[.30,.55,.35][w],1,.25),b+3); q.setFromAxisAngle(V(0,1,0),turn); Q[b+2].copy(q); Q[b+3].copy(q); } chain();
  const at=(x,y,z)=>V(x,y,z).applyQuaternion(Q[5]).add(P[5]); skelReach(Q,P,chain,11,at(-.105,.005,.115),V(-.55,-1,0),13); skelReach(Q,P,chain,7,at(.035,-.045,.29),V(.35,-1,.15),9);   // the right hand on the grip, the left one under the lens
}
function guardPose(o,Q,P,chain){   // stands still with his hands folded in front of him, both feet on the floor, and looks around
  const V=(x,y,z)=>new THREE.Vector3(x,y,z), q=new THREE.Quaternion(), t=o.f/MEDIA.N*Math.PI*2; for(let j=0;j<22;j++) Q[j].set(0,0,0,1); P[0].x=.012*Math.sin(t); P[0].z=0; P[0].y=.915; chain();
  for(const s of [1,-1]){ const b=s>0?14:18; skelReach(Q,P,chain,b,V(s*.125,.075,0),V(s*.2,0,1),b+3); q.setFromAxisAngle(V(0,1,0),s*.28); Q[b+2].copy(q); Q[b+3].copy(q); } chain();
  q.setFromAxisAngle(V(0,1,0),.45*Math.sin(t)); Q[5].copy(q); q.setFromAxisAngle(V(0,1,0),.2*Math.sin(t)); Q[4].copy(q); chain(); for(const s of [1,-1]) skelReach(Q,P,chain,s>0?7:11,V(s*.045,P[0].y+.02+s*.012,.20+s*.012),V(s,-.5,-.35),s>0?9:13);
}
function mediaStaff(add){
  const A=CROWD.all, r=Math.random, P=[]; MEDIA.rows.forEach((o,i)=>{ CROWD.C['cam'+i]=['cam'+i,3,o.row,MEDIA.N]; });
  CROWD.C.guard=['guard',3,MEDIA.guard.row,MEDIA.N];
  const shirt=['#23262d','#3b4048','#1c2a44','#4b4f3e','#17181c','#59606b','#2b2e36'], low=['#23262e','#2b3a52','#6a6458','#1b1c21','#3a3f4a','#23262e','#4d4a40'], vest=['#1d2026','#20242c','#3a3d33'];
  [[-6.3,0],[-4.6,0],[4.7,0],[6.3,0],[-5.2,1],[-6.6,1],[5.6,1]].forEach(([x,end],i)=>{ const k=[0,1,2,0,2,0,1][i], p=crowdPerson({x,y:0,z:end?29.42:-1.42,ry:Math.atan2(-x*.45,6)*(end?-1:1)+(end?Math.PI:0),who:MEDIA.who[k],clip:'cam'+(k*3+[0,1,2,2,0,1,0][i]),stay:1,tint:shirt[i],low:low[i],mirror:1,head:0,near:1.6,dim:1.42,scale:1}); p.v[15]=.17+r()*.05; p.vest=vest[i%3]; p.face=['2|20','2|22','2|25','2|24','2|22','2|20','2|24'][i]; A.push(p); P.push(p); });
  for(const [x,z] of [[-9.55,-1.95],[-9.55,29.95]]){ const p=crowdPerson({x,y:0,z,ry:Math.atan2(-x,14-z)+(x>0?.3:-.3),who:z<0?25:28,clip:'guard',stay:1,tint:'#1d2536',low:'#1b1c21',mirror:1,head:.4,near:1.6,dim:1.42}); p.v[15]=.12; p.face=z<0?'2|21':'2|23'; A.push(p); }   // stewards in the far corners
  cheerStaff(); stairStaff();
  MEDIA.list=P; mediaGear(P); for(const who of MEDIA.who) mediaVest(who,P.filter(p=>p.who===who));
}
const mediaLin=(h,k=1)=>new THREE.Color(h).convertSRGBToLinear().multiplyScalar(k);
function mediaDraw(g,P,tint,layer=L_MAIN,mat,n=1){   // one draw for a thing that moves with the skeleton of these people. tint: its own colour, where it takes one; mat: if it is not made of what the others are; n: how often it may be drawn for each of them
  const b=new THREE.InstancedInterleavedBuffer(new Float32Array(P.length*28*n),28,1); b.setUsage(THREE.DynamicDrawUsage); CROWD_IN.forEach((a,i)=>g.setAttribute(a,new THREE.InterleavedBufferAttribute(b,4,i*4))); g.instanceCount=P.length;
  const m=new THREE.Mesh(g,mat||MEDIA.mat||(MEDIA.mat=crowdMaterial({VCOL:1}))); m.frustumCulled=false; m.userData.person=true; m.name=layer===L_MAIN?'media':'fans'; m.layers.set(layer); CROWD.root.add(m); const o={b,P,m,g,tint:tint&&P.map(tint),own:false}; MEDIA.gear.push(o); return o;
}
function mediaStep(){   // from crowdUpdate: what they hold goes where they go, and only those the camera sees
  for(const {b,P,m,g,tint,own,lod,fur} of MEDIA.gear){ let n=0; const N=fur&&GFX.T.post?GFX.T.cost>.5?fur:3:0; P.forEach((p,i)=>{ if(p.out||own&&p.sits||lod!==undefined&&(lod>0)!==(p.lod>0)) return;   // lod: a mesh for close by (0) or for far away (1)
      if(fur){ if(p.lod<1) for(let k=1;k<=N;k++){ b.array.set(p.v,n*28); b.array[n*28+21]=k/N; n++; } return; }   // the pile of plush: its skin again, N times, further out each time (PLUSH in crowd.js); only from close by and where the chip has time for it
      b.array.set(p.v,n*28); if(tint){ const c=tint[i]; b.array[n*28+16]=c.r; b.array[n*28+17]=c.g; b.array[n*28+18]=c.b; } n++; }); m.visible=n>0; g.instanceCount=n; b.needsUpdate=true; }
}
function mediaGear(P){
  const K=courtKit(), [cx,cy,cz]=MEDIA_CAM, B='#15161a', T=(z0,z1,r,c,r2=r)=>K.put(hoopTube([0,0,z0],[0,0,z1],r,18,r2),c), W='#c4c2bb'; K.at(cx,cy,cz);
  K.put(hoopPad(.148,.088,.062,.018,0,0,0,.012,2,3),B).put(hoopPad(.148,.052,.056,.014,0,-.062,0,.010,2,3),'#1b1c21').put(hoopPad(.062,.040,.060,.014,0,.056,.002,.012,2,3),B).put(hoopPad(.030,.125,.034,.012,-.062,-.028,.030,.010,2,3),'#22242a').put(hoopBox(.036,.026,.018,0,.050,-.036),'#0b0b0d').put(hoopBox(.090,.056,.003,0,-.004,-.0325),'#28405e').put(hoopTube([-.050,.044,.010],[-.050,.054,.010],.011,12),'#3a3d44');
  T(.030,.052,.034,'#0f1013'); T(.052,.118,.036,W,.040); T(.118,.150,.0425,'#1b1c20'); T(.150,.205,.041,W,.046); T(.205,.212,.0475,'#b3202c'); T(.212,.300,.047,W,.058); T(.300,.318,.0600,'#1b1c20'); T(.318,.400,.0615,'#141519',.066); K.put(hoopTube([0,0,.392],[0,0,.4005],.058,18),'#0a1220'); K.put(hoopTube([0,0,.4005],[0,0,.4012],.030,14),'#24406a'); K.put(hoopBox(.026,.034,.050,0,-.058,.178),'#26282e');   // body, prism, grip, display; a long white lens with its rings, hood, glass and foot
  const s=K.make(), M=CROWD.F, bq=M.raw('bq'), bp=M.raw('bp'), q=new THREE.Quaternion(bq[20],bq[21],bq[22],bq[23]).normalize(), v=new THREE.Vector3(), p=s.attributes.position, m=s.attributes.normal, a=s.attributes.aC, n=p.count, pos=new Float32Array(n*3), nor=new Float32Array(n*4), col=new Float32Array(n*4), w=new Uint8Array(n*4);
  for(let i=0;i<n;i++){ v.fromBufferAttribute(p,i).applyQuaternion(q); pos.set([v.x+bp[15],v.y+bp[16],v.z+bp[17]],i*3); v.fromBufferAttribute(m,i).applyQuaternion(q); nor.set([v.x,v.y,v.z,1],i*4); col.set([Math.sqrt(a.getX(i)),Math.sqrt(a.getY(i)),Math.sqrt(a.getZ(i)),1],i*4); w.set([5,5,255,0],i*4); }
  const g=new THREE.InstancedBufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(pos,3)); g.setAttribute('aN',new THREE.BufferAttribute(nor,4)); g.setAttribute('aC',new THREE.BufferAttribute(col,4)); g.setAttribute('aW',new THREE.BufferAttribute(w,4,false)); g.setIndex(s.index); mediaDraw(g,P);
  // what lies on the floor: a cushion, a bag with its strap and a second lens, a laptop or a bottle
  const ends=[courtKit(),courtKit()]; P.forEach((p,i)=>{ const F=ends[p.z>14?1:0], s=i%2?1:-1, x=p.x, z=p.z, ry=p.v[3], c=Math.cos(ry), n=Math.sin(ry), at=(dx,dz,y=0,a=0)=>F.at(x+dx*c+dz*n,y,z-dx*n+dz*c,ry+a); at(0,-.02);
    { const g=hoopPad(.46,.42,.115,.07,0,0,0,.045,4,4); g.rotateX(-Math.PI/2); g.translate(0,.062,0); F.put(g,['#22252c','#3a1219','#1c2740'][i%3],y=>.45+.55*smooth(clamp(y/.10,0,1))); F.put(hoopBox(.424,.007,.384,0,.062,0),'#6b6f78',.7); }
    at(s*.47,.02,0,s*.3); { const g=hoopPad(.34,.23,.20,.05,0,.118,0,.03,3,4); F.put(g,'#191b20',y=>.4+.6*smooth(clamp(y/.16,0,1))); F.put(hoopPad(.24,.12,.05,.03,0,.085,.115,.018,2,3),'#23262d',.8); F.put(hoopBox(.30,.006,.205,0,.196,0),'#7a7e88'); F.put(hoopTube([-.13,.225,0],[-.07,.265,0],.010,6),'#2c2f37'); F.put(hoopTube([-.07,.265,0],[.07,.265,0],.010,6),'#2c2f37'); F.put(hoopTube([.07,.265,0],[.13,.225,0],.010,6),'#2c2f37'); }
    if(i%3===0){ at(-s*.44,.14,0,-s*.35); F.put(hoopBox(.33,.016,.23,0,.010,0),'#b9bdc4',.8); F.put(hoopBox(.28,.003,.10,0,.0195,-.03),'#24262b'); const g=hoopBox(.33,.215,.008,0,.1075,0), l=hoopBox(.30,.185,.002,0,.110,-.0052); for(const [h,k] of [[g,'#b9bdc4'],[l,'#86a5cb']]){ h.rotateX(.32); h.translate(0,.016,.115); F.put(h,k); } } else { at(-s*.40,.10); F.put(hoopTube([0,0,0],[0,.155,0],.033,10,.031),i%2?'#a9cbe0':'#c4d7a8',.7).put(hoopTube([0,.155,0],[0,.185,0],.031,10,.014),'#a9cbe0').put(hoopTube([0,.185,0],[0,.21,0],.015,8),'#f1f3f5'); }
  });
  const fm=standMaterial('#ffffff',{VCOL:1}); for(const F of ends){ const f=new THREE.Mesh(F.make(),fm); f.name='media'; f.userData.person=true; f.layers.set(L_MAIN); CROWD.root.add(f); } courtShade(P.map(p=>[p.x,p.z,1.35,1.15])); courtShade([[-9.55,-1.95,.7,.7],[-9.55,29.95,.7,.7]]);
}
function mediaVest(who,P){   // a waistcoat, cut out of what the person wears: the cloth of the trunk, a little further out and open in front
  if(!P.length) return; const F=CROWD.F, n=who+'_0_', p=F.num(n+'p'), N=F.raw(n+'n'), W=F.raw(n+'w'), S=crowdPick(who,0,true).g.index.array, bp=F.raw('bp'), cnt=p.length/3, use=new Map(), pos=[], nor=[], col=[], wei=[], idx=[], top=bp[3*4+1], low=bp[1]+.015;
  const part=(i,B)=>(B.includes(W[i*4])?W[i*4+2]/255:0)+(B.includes(W[i*4+1])?1-W[i*4+2]/255:0), H=new Float32Array(cnt);   // H: above nought where there is a waistcoat; its edge runs through the triangles, not along them
  for(let i=0;i<cnt;i++){ const x=Math.abs(p[i*3]), y=p[i*3+1], fl=W[i*4+3], open=N[i*4+2]>0?x-(.026+.085*smooth(clamp((y-(top-.20))/.18,0,1))):.1; H[i]=fl>.5&&fl<1.5?Math.min((part(i,[0,1,2,3,6,10,14,18])-.52)*.2,y-low,top+.03-y,open):-.004; }
  const put=(a,b)=>{ const k=a<b?a*cnt+b:b*cnt+a; let n=use.get(k); if(n!==undefined) return n; use.set(k,n=pos.length/3); const t=a===b?0:H[a]/(H[a]-H[b]), m=H[a]>=H[b]?a:b, e=a!==b||H[a]<.012;
    for(let c=0;c<3;c++) pos.push((p[a*3+c]+N[a*4+c]/127*.015)*(1-t)+(p[b*3+c]+N[b*4+c]/127*.015)*t); for(let c=0;c<4;c++) nor.push((N[a*4+c]*(1-t)+N[b*4+c]*t)/127); const g=e?.72:1; col.push(g,g,g,0); wei.push(W[m*4],W[m*4+1],W[m*4+2],1); return n; };
  for(let i=0;i<S.length;i+=3){ const T=[S[i],S[i+1],S[i+2]], O=[]; for(let k=0;k<3;k++){ const a=T[k], b=T[(k+1)%3]; if(H[a]>0) O.push(put(a,a)); if(H[a]>0!==H[b]>0) O.push(put(a,b)); } for(let k=2;k<O.length;k++) idx.push(O[0],O[k-1],O[k]); }
  // pockets: small flat boxes on the chest and the belly
  const box=(x,y,w,h)=>{ let z=-9; for(let i=0;i<pos.length;i+=3) if(Math.abs(pos[i]-x)<.03&&Math.abs(pos[i+1]-y)<.04) z=Math.max(z,pos[i+2]); if(z<-1) return; const g=hoopPad(w,h,.028,.012,x,y,z-.002,.008,1,2), a=g.attributes.position, m=g.attributes.normal, o=pos.length/3; for(let i=0;i<a.count;i++){ pos.push(a.getX(i),a.getY(i),a.getZ(i)); nor.push(m.getX(i),m.getY(i),m.getZ(i),1); col.push(.86,.86,.86,0); wei.push(y>bp[7]?3:1,1,255,1); } for(let i=0;i<(g.index?g.index.count:a.count);i++) idx.push(o+(g.index?g.index.array[i]:i)); const f=hoopBox(w+.004,.014,.034,x,y+h/2-.012,z-.002), A=f.attributes.position, M=f.attributes.normal, u=pos.length/3; for(let i=0;i<A.count;i++){ pos.push(A.getX(i),A.getY(i),A.getZ(i)); nor.push(M.getX(i),M.getY(i),M.getZ(i),1); col.push(.55,.57,.60,1); wei.push(y>bp[7]?3:1,1,255,0); } for(const i of f.index.array) idx.push(u+i); };
  for(const s of [-1,1]){ box(s*.105,top-.20,.085,.075); box(s*.110,bp[1]+.10,.115,.105); }
  const g=new THREE.InstancedBufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('aN',new THREE.Float32BufferAttribute(nor,4)); g.setAttribute('aC',new THREE.Float32BufferAttribute(col,4)); g.setAttribute('aW',new THREE.BufferAttribute(new Uint8Array(wei),4,false)); g.setIndex(idx); mediaDraw(g,P,p=>mediaLin(p.vest,1.25)).own=true;
}

// ---------- the mascot of the home side, the ball kids, the television camera on the floor ----------
// Nobody was filmed doing these things either: every way to stand or move is a loop of 24 pictures, made from the skeleton at rest. The mascot has two of them, one for the game and one for a basket, and goes from one into
// the other like everybody at the court (crowdUpdate). What they hold is hung on their bones; the mascot is nothing but his suit (foxSuit).
const CHEER={kinds:['kid','tv','fox','foxup','stairUp','stairDown','stair','trayUp','trayDown','tray'],rows:{}};
function cheerPoses(){ const L=[]; for(const kind of CHEER.kinds) for(let f=0;f<MEDIA.N;f++){ const o={kind,f,from:0,make:cheerPose,rest:kind[0]==='f'}; if(!f) CHEER.rows[kind]=o; L.push(o); } return L.concat(stuntPoses()); }
function cheerPose(o,Q,P,chain){
  const V=(x,y,z)=>new THREE.Vector3(x,y,z), q=new THREE.Quaternion(), e=new THREE.Euler(), k=o.kind, t=o.f/MEDIA.N*Math.PI*2, S=Math.sin, C=Math.cos, set=(j,x,y,z)=>Q[j].setFromEuler(e.set(x,y,z,'YXZ')), foot=(s,x,y,z,turn,pole)=>{ const b=s>0?14:18; skelReach(Q,P,chain,b,V(s*x,y,z),pole,b+3); for(const j of [b+2,b+3]) set(j,0,s*turn,0); chain(); }, hand=(s,x,y,z,pole)=>skelReach(Q,P,chain,s>0?7:11,V(s*x,y,z),pole,s>0?9:13), spine=(x,y,z)=>{ for(const [j,a] of [[1,.4],[2,.75],[3,1],[4,.8]]) set(j,x*a,y*a,z*a); for(let j=6;j<14;j++) Q[j].copy(Q[3]); chain(); }, head=(x,y,z)=>{ set(5,x,y,z); chain(); };
  for(let j=0;j<22;j++) Q[j].set(0,0,0,1); P[0].set(0,.90,0); chain();
  if(k==='fox'||k==='foxup'){   // he dances, two beats to a loop: the weight goes from one foot to the other
    const up=k==='foxup', hop=up?.10*Math.max(0,S(2*t))**1.5:0, sway=(up?.044:.075)*S(t), dip=up?0:.018*(1-C(2*t)); P[0].set(sway,.90-dip+hop,0); set(0,0,.14*S(t),.085*S(t)); chain(); spine(.03,-.10*S(t),-.0875*S(t)); head(.02,.16*S(t),.10*S(t));
    for(const s of [1,-1]) foot(s,.155,.075+hop*.9+(up?0:.081*Math.max(0,-s*S(t))),.01,.32,V(s*.42,0,1)); const x=P[3].x;
    if(k==='fox') for(const s of [1,-1]){ const a=.5+.5*S(t+(s>0?0:Math.PI)); hand(s,.36+.10*a+s*x,1.10+.52*a,.20,V(s,-.6,-.3)); }   // the arms go up and down in turn
    else for(const s of [1,-1]) hand(s,.34+.06*S(2*t)+s*x,1.70+hop+.06*S(4*t),.08,V(s,-.2,-.3)); return; }
  if(k[0]==='s'||k.startsWith('tray')){   // on the stairs: a loop is two steps up or down, .85 m forwards and half a metre in height; the left foot stands under the body at the start. Or he just stands there
    const up=k.endsWith('Up'), go=up||k.endsWith('Down'), m=up?.588:-.588, u=o.f/MEDIA.N; P[0].set(go?.014*S(t):0,go?(up?.850:.815)+.012*C(2*t):.915,up?.05:go?-.02:0); chain(); spine(go?(up?.17:.02):.03,go?-.08*S(t):.10*S(t),0); head(go?(up?-.10:.22):.06,go?.05*S(t):.45*S(t),0);
    for(const s of [1,-1]){ if(!go){ foot(s,.115,.075,s*.02,.25,V(s*.2,0,1)); continue; } const w=(u+(s>0?0:.5)+.5)%1-.5, q=((w+1)%1-.3)/.4, step=Math.abs(w)>=.3, z=step?-.255+.51*smooth(q):-w*.85, heel=(up?.10:.13)*smooth(clamp((-z-.05)/.2,0,1)); foot(s,.105,.075+m*z+heel+(step?.13*S(Math.PI*q):0),z+P[0].z*.3,.12,V(s*.12,0,1)); }
    const on=(j,s,x,y,z,pole)=>skelReach(Q,P,chain,s>0?7:11,V(s*x,y,z).applyQuaternion(Q[j]).add(P[j]),pole,s>0?9:13); if(k[0]==='t') for(const s of [1,-1]) on(1,s,.262,.030,.330,V(s,-.7,-.35)); else { on(3,1,.150,.020,.265,V(1,-.9,-.1)); hand(-1,.24,.86,go?.06+.17*S(t):.02,V(-1,-.1,-.7)); } return; }
  const pan=.30*S(t)+.10*S(2*t+1);
  if(k==='kid'){   // cross-legged, the arms on the knees
    P[0].set(0,.135,0); chain(); spine(.30,pan*.35,0); head(-.02,pan*1.2,0); foot(1,-.07,.055,.30,.9,V(1,.55,.35)); foot(-1,-.05,.055,.36,.9,V(-1,.55,.35)); const K=[P[15],P[19]]; for(const s of [1,-1]){ const n=K[s>0?0:1]; hand(s,Math.abs(n.x)*.72,n.y+.075,n.z+.10,V(s*.7,-1,-.2)); } return; }
  // the man with the big camera: one knee on the floor, the camera on his right shoulder, and he turns with the play
  P[0].set(0,.505,0); chain(); { const b=18; skelReach(Q,P,chain,b,V(-.115,.10,-.36),V(-.12,-.25,1),b+3); set(20,1.0,0,0); set(21,1.35,0,0); chain(); } foot(1,.16,.075,.36,.25,V(.25,.35,1)); spine(.10,pan,.02); head(.03,pan,.03);
  const at=(x,y,z)=>V(x,y,z).applyQuaternion(Q[5]).add(P[5]), h=(s,w,pole)=>skelReach(Q,P,chain,s>0?7:11,w,pole,s>0?9:13); h(-1,at(-.215,-.125,.235),V(-.6,-1,-.1)); h(1,at(-.085,-.060,.315),V(.5,-1,.1));
}
function skelGear(parts){   // things that hang on bones: [bone, courtKit]. They are built round the joint as the skeleton stands at rest. What was put with light 3 takes the colour of the person (mediaDraw)
  const M=CROWD.F, bq=M.raw('bq'), bp=M.raw('bp'), q=new THREE.Quaternion(), v=new THREE.Vector3(), pos=[], nor=[], col=[], w=[], idx=[];
  for(const [b,K] of parts){ const s=K.make(), p=s.attributes.position, m=s.attributes.normal, a=s.attributes.aC, o=pos.length/3; q.set(bq[b*4],bq[b*4+1],bq[b*4+2],bq[b*4+3]).normalize();
    for(let i=0;i<p.count;i++){ v.fromBufferAttribute(p,i).applyQuaternion(q); pos.push(v.x+bp[b*3],v.y+bp[b*3+1],v.z+bp[b*3+2]); v.fromBufferAttribute(m,i).applyQuaternion(q); nor.push(v.x,v.y,v.z,a.getW(i)); const f=a.getW(i)>2, d=f?1:a.getW(i); col.push(Math.sqrt(a.getX(i)*d),Math.sqrt(a.getY(i)*d),Math.sqrt(a.getZ(i)*d),f?0:1); w.push(b,b,255,f?1:0); } for(const i of s.index.array) idx.push(o+i); }
  const g=new THREE.InstancedBufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('aN',new THREE.Float32BufferAttribute(nor,4)); g.setAttribute('aC',new THREE.Float32BufferAttribute(col,4)); g.setAttribute('aW',new THREE.BufferAttribute(new Uint8Array(w),4,false)); g.setIndex(idx); return g;
}
function sneakKit(){   // a basketball shoe for the substitutes and for everybody who sits on the floor at the end lines, built round the ankle: a thick pale sole, an upper in the colour of the man, a dark collar, laces, a stripe on either side
  const K=courtKit(); K.at(0,-.068,.052); const Z=[-.128,-.112,-.060,-.005,.050,.100,.142,.166], X=[.030,.040,.043,.045,.052,.053,.043,.016], Y=[.108,.150,.162,.140,.098,.076,.066,.040], n=8, P=[], I=[];
  Z.forEach((z,i)=>{ for(let k=0;k<=n;k++){ const a=k/n*Math.PI, c=Math.cos(a), s=Math.sin(a); P.push(X[i]*Math.sign(c)*Math.pow(Math.abs(c),.62)*(1-.16*s*(i<4?1:0)),.020+(Y[i]-.020)*Math.pow(s,.70),z); } }); for(let i=0;i<Z.length-1;i++) for(let k=0;k<n;k++){ const o=i*(n+1)+k; I.push(o,o+n+1,o+1,o+1,o+n+1,o+n+2); }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setIndex(I); g.computeVertexNormals(); K.put(g,'#ffffff',3);
  const S=hoopPad(.112,.312,.034,.050,0,0,0,.010,1,4); S.rotateX(-Math.PI/2); S.translate(0,.016,.018); K.put(S,'#c3c0b8'); K.put(hoopTube([0,.128,-.050],[0,.166,-.052],.043,10,.046),'#15161a',.7);
  for(const [y,z] of [[.150,.004],[.126,.030],[.104,.056]]){ const b=hoopBox(.050,.007,.010,0,0,0); b.rotateX(.75); b.translate(0,y,z); K.put(b,'#b4b2ac'); } for(const s of [-1,1]){ const b=hoopBox(.006,.022,.105,0,0,0); b.rotateX(.42); b.translate(s*.0485,.070,-.010); K.put(b,'#a3a29e'); } return K;
}
// ---------- the mascot ----------
// Nothing of a man is drawn under him: his suit is plush from head to foot. It is built as the skeleton stands at rest, arms out to the sides, and the pictures of his dance are kept that way too (rest in cheerPoses),
// so a corner can hang on two bones and a limb bends like a stuffed one. Every corner has two colours and a number that says how far it is from the line between them (metres; above nought the second colour):
// a marking keeps a clean edge however coarse the mesh is, and where cloth is cut (cut) it ends on that line, with a trim along it. fur: how long the pile is there, gloss: how shiny, loose: how much it swings after him as he dances (PLUSH in crowd.js draws all that)
function plushLoft(R,c0,c1){   // a skin over rings with the same number of corners, one after the other along the way the thumb points when the fingers go round a ring; c0, c1: the points that close its ends
  const n=R[0].length, P=[], I=[]; for(const r of R) for(const p of r) P.push(p[0],p[1],p[2]); for(let i=0;i+1<R.length;i++) for(let j=0;j<n;j++){ const a=i*n+j, b=i*n+(j+1)%n; I.push(a,b,a+n,b,b+n,a+n); }
  if(c0){ const o=P.length/3; P.push(c0[0],c0[1],c0[2]); for(let j=0;j<n;j++) I.push(o,(j+1)%n,j); } if(c1){ const o=P.length/3, s=(R.length-1)*n; P.push(c1[0],c1[1],c1[2]); for(let j=0;j<n;j++) I.push(o,s+j,s+(j+1)%n); }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setIndex(I); g.computeVertexNormals(); g.userData={n,m:R.length}; return g;
}
function plushTube(L,n,m,o={}){   // a limb, a tail, a tuft: round, along a soft line through L ([x,y,z,r]), n corners round and m rings along it. flat: how thin it is across the way it is wide (side); the ends are round unless it is open
  const C=new THREE.CatmullRomCurve3(L.map(l=>new THREE.Vector3(l[0],l[1],l[2])),false,'centripetal'), k=L.length-1, rad=t=>{ const s=Math.min(k-1e-6,t*k), i=s|0, f=s-i, a=L[Math.max(0,i-1)][3], b=L[i][3], c=L[i+1][3], d=L[Math.min(k,i+2)][3]; return Math.max(.002,.5*(2*b+(c-a)*f+(2*a-5*b+4*c-d)*f*f+(3*b-a-3*c+d)*f*f*f)); };
  const T=new THREE.Vector3(), U=new THREE.Vector3(...(o.side||[0,0,1])), V=new THREE.Vector3(), p=new THREE.Vector3(), R=[], flat=o.flat||1, cap=o.cap||1, ring=(c,r)=>Array.from({length:n},(_,j)=>{ const a=j/n*Math.PI*2, x=Math.cos(a)*r, y=Math.sin(a)*r*flat; return [c.x+U.x*x+V.x*y,c.y+U.y*x+V.y*y,c.z+U.z*x+V.z*y]; });
  const frame=t=>{ C.getPoint(t,p); C.getTangent(t,T); U.addScaledVector(T,-U.dot(T)).normalize(); V.crossVectors(T,U); }, end=(s,q)=>{ const r=rad(s>0?1:0), a=q*Math.PI/2, c=p.clone().addScaledVector(T,s*r*cap*Math.cos(a)); return q?ring(c,r*Math.sin(a)):[c.x,c.y,c.z]; };
  let c0=null, c1=null; frame(0); if(!o.open){ c0=end(-1,0); R.push(end(-1,.36),end(-1,.72)); } for(let i=0;i<=m;i++){ const t=i/m; frame(t); R.push(ring(p,rad(t))); } if(!o.open){ R.push(end(1,.72),end(1,.36)); c1=end(1,0); } const g=plushLoft(R,c0,c1); g.userData.at=i=>i===R.length*n?0:clamp((Math.floor(i/n)-(o.open?0:2))/m,0,1); g.userData.round=i=>i%n/n*Math.PI*2; return g;   // at: how far along the line a corner is, round: where on its ring
}
function plushBlob(E,k,nu,nv){   // a round body of ellipsoids ([x,y,z,rx,ry,rz]) that melt into each other (k: how sharply), as it is seen from the point all of them are measured from; nu corners round, nv rings from the bottom to the top
  const far=(x,y,z)=>{ let s=0, top=-1e9; const t=E.map(e=>{ const a=1/(e[3]*e[3]), b=1/(e[4]*e[4]), c=1/(e[5]*e[5]), A=x*x*a+y*y*b+z*z*c, B=x*e[0]*a+y*e[1]*b+z*e[2]*c, d=B*B-A*(e[0]*e[0]*a+e[1]*e[1]*b+e[2]*e[2]*c-1), q=(B+Math.sign(d)*Math.sqrt(Math.abs(d)))/A; if(q>top) top=q; return q; }); for(const q of t) s+=Math.exp(k*(q-top)); return top+Math.log(s)/k; };
  const at=(x,y,z)=>{ const r=far(x,y,z); return [x*r,y*r,z*r]; }, R=[]; for(let i=1;i<nv;i++){ const f=i/nv*Math.PI, s=Math.sin(f), c=-Math.cos(f); R.push(Array.from({length:nu},(_,j)=>{ const a=j/nu*Math.PI*2; return at(s*Math.sin(a),c,s*Math.cos(a)); })); }
  const g=plushLoft(R,at(0,-1,0),at(0,1,0)); g.userData.far=far; return g;
}
const plushAt=(T,y)=>{ let i=1; while(i<T.length-1&&T[i][0]<y) i++; const a=T[Math.max(0,i-2)], b=T[i-1], c=T[i], d=T[Math.min(T.length-1,i+1)], f=clamp((y-b[0])/(c[0]-b[0]),0,1); return b.map((_,j)=>.5*(2*b[j]+(c[j]-a[j])*f+(2*a[j]-5*b[j]+4*c[j]-d[j])*f*f+(3*b[j]-a[j]-3*c[j]+d[j])*f*f*f)); };   // a row of a table of shapes (the first number of a row: where it is), with soft ways between the rows
function plushKit(){   // the parts of a suit become one mesh; those with a pile come first in it (fur: how many corners of triangles that is). occ: balls that keep the light of the hall off whatever lies beside them and is not of their own part ([x,y,z,r,name])
  const P=[], N=[], A=[], D=[], W=[], I=[[],[]], c=new THREE.Color(), seen={}, v=new THREE.Vector3(), m=new THREE.Vector3(), lin=h=>Array.isArray(h)?h:seen[h]||(c.set(h).convertSRGBToLinear(),seen[h]=[c.r,c.g,c.b]), val=(f,i,d)=>typeof f==='function'?f(v,m,i):f===undefined?d:f;
  const K={occ:[], mix:(a,b,k)=>{ const x=lin(a), y=lin(b); return [x[0]+(y[0]-x[0])*k,x[1]+(y[1]-x[1])*k,x[2]+(y[2]-x[2])*k]; },
    shade(name){ let s=1; for(const o of K.occ){ if(o[4]===name) continue; const x=o[0]-v.x, y=o[1]-v.y, z=o[2]-v.z, d=x*x+y*y+z*z; s-=.8*Math.max(0,(m.x*x+m.y*y+m.z*z)/Math.sqrt(d)*.75+.25)*Math.min(1,o[3]*o[3]/d); } return Math.max(.45,s); },
    put(g,o){ const p=g.attributes.position, n=g.attributes.normal, at=P.length/3; for(let i=0;i<p.count;i++){ v.fromBufferAttribute(p,i); m.fromBufferAttribute(n,i); const a=lin(val(o.col,i)), b=lin(val(o.to,i,'#000000')), s=Math.sqrt(K.shade(o.name)*val(o.dim,i,1)), w=o.w(v);
        P.push(v.x,v.y,v.z); N.push(m.x,m.y,m.z,val(o.gloss,i,0)); A.push(Math.sqrt(a[0])*s,Math.sqrt(a[1])*s,Math.sqrt(a[2])*s,val(o.fur,i,0)); D.push(Math.sqrt(b[0])*s,Math.sqrt(b[1])*s,Math.sqrt(b[2])*s,val(o.d,i,-1)); W.push(w[0],w[1],Math.round(w[2]*255),o.cut?1:o.loose?2+Math.round(clamp(val(o.loose,i),0,1)*100):0); }
      const L=I[o.fur&&!o.bare?0:1]; for(const i of g.index.array) L.push(at+i); return K; },   // bare: its pile is not worth drawing, there is hardly anything of it to see
    make(){ const g=new THREE.InstancedBufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('aN',new THREE.Float32BufferAttribute(N,4)); g.setAttribute('aC',new THREE.Float32BufferAttribute(A,4)); g.setAttribute('aD',new THREE.Float32BufferAttribute(D,4)); g.setAttribute('aW',new THREE.BufferAttribute(new Uint8Array(W),4,false)); g.setIndex(I[0].concat(I[1])); g.userData.fur=I[0].length; return g; } }; return K;
}
function foxSuit(q){   // the mascot: a fiery fox in the jersey of the home side. q: how fine the mesh is
  const K=plushKit(), S=n=>Math.max(6,Math.round(n*q/2)*2), sm=(a,b,x)=>smooth(clamp((x-a)/(b-a),0,1)), V=(x,y,z)=>new THREE.Vector3(x,y,z), O='#ea6a1a', CR='#f3e3cb', R='#c4202f', G='#ffc93a', WH='#fbf8f2', DK='#2b1611';
  const on=b=>()=>[b,b,1], wBody=v=>[3,0,sm(.95,1.20,v.y)], wArm=s=>v=>[s>0?8:12,s>0?7:11,sm(.366,.526,Math.abs(v.x))], wLeg=s=>v=>[s>0?15:19,s>0?14:18,sm(.598,.418,v.y)];
  K.occ.push([0,1.735,.07,.26,'head'],[0,1.61,.21,.12,'head'],[0,1.30,0,.19,'body'],[0,1.08,.01,.21,'body'],[0,.93,0,.18,'body']); for(const s of [1,-1]) K.occ.push([s*.109,.74,0,.10,'leg'+s],[s*.109,.56,0,.09,'leg'+s],[s*.109,.36,0,.085,'leg'+s],[s*.27,1.388,.018,.085,'arm'+s],[s*.41,1.388,.018,.082,'arm'+s]);
  // the trunk, the jersey round it with holes for the arms and the neck, and the shorts
  const TB=[[.86,.150,.128,-.006],[.92,.186,.158,-.004],[1.00,.204,.176,.002],[1.08,.212,.186,.010],[1.18,.208,.182,.014],[1.28,.198,.166,.010],[1.36,.190,.148,.004],[1.43,.186,.132,.000],[1.475,.176,.116,.002],[1.505,.158,.102,.004],[1.528,.118,.088,.006]];
  const ys=(a,b,m)=>Array.from({length:m+1},(_,i)=>a+(b-a)*i/m), round=(n,f)=>Array.from({length:n},(_,j)=>f(j/n*Math.PI*2)), oval=(T,y)=>{ const [,rx,rz,cz]=plushAt(T,y); return a=>[rx*Math.sin(a),y,cz+rz*Math.cos(a)]; };
  const hole=v=>Math.max(.096-Math.hypot(v.y-1.378,v.z-.016),.136-Math.hypot(v.x,v.y-1.565,(v.z-.035)*.9));   // where the jersey is cut away: round the arms and round the neck, deeper in front
  K.put(plushLoft(ys(.86,1.528,S(14)).map(y=>round(S(24),oval(TB,y))),[0,.82,-.006],[0,1.548,.008]),{name:'body',col:O,fur:.6,bare:1,w:wBody});
  // the cloth: shirt and leg say where it is at an angle and a height. The jersey hangs from the belly over the shorts, and both fall into folds towards their hems
  const JB=[[.93,.238,.188,-.002],[.98,.232,.194,.002],[1.04,.226,.200,.008],[1.12,.222,.201,.013],[1.20,.216,.194,.014],[1.28,.208,.178,.010],[1.36,.200,.159,.004],[1.43,.196,.143,0],[1.475,.186,.127,.002],[1.505,.168,.113,.004],[1.528,.128,.099,.006]], LB=[[.615,.138],[.70,.132],[.80,.127],[.92,.118]], F=q<1?0:1;
  const crease=(u,k)=>{ const c=Math.abs(Math.sin(u)); return Math.pow(c,k); }, wS=(a,y)=>.62*crease(a*3.5+.9*Math.sin(a*2+.7)+y*2.6,.75)+.38*crease(a*5.5-y*4.5+.5,.9), hS=y=>F*(.10+.90*sm(1.26,.96,y)), wL=(a,y,s)=>.6*crease(a*2+y*4.5+s,.75)+.4*crease(a*3.5-y*7,.9), hL=y=>F*sm(.92,.66,y);   // how far out a fold is (0: a crease, 1: its back), and how much there is of them
  const shirt=(a,y,out=0)=>{ const [,rx,rz,cz]=plushAt(JB,y), e=out+.018*hS(y)*wS(a,y); return [(rx+e)*Math.sin(a),y,cz+(rz+e)*Math.cos(a)]; }, inS=v=>{ const [,rx,rz,cz]=plushAt(JB,v.y); return 1-.50*hS(v.y)*(1-wS(Math.atan2(v.x/rx,(v.z-cz)/rz),v.y)); };
  const cxL=(s,y)=>s*(.110+.005*sm(.92,.615,y)), leg=s=>(a,y,out=0)=>{ const r=plushAt(LB,y)[1]+out+.018*hL(y)*wL(a,y,s); return [cxL(s,y)+r*Math.sin(a),y,-.007+r*Math.cos(a)]; }, inL=s=>v=>(1-.50*hL(v.y)*(1-wL(Math.atan2(v.x-cxL(s,v.y),v.z+.007),v.y,s)))*(1-.45*sm(.87,.945,v.y));   // the light does not get into the creases (inS, inL), nor under the hem of the jersey
  // a panel down the side: the same corners as the cloth it lies on, a hair above it; a: its middle, w: half its width (m), end: where it stops
  const panel=(f,n,Y,a,r,w,end,o)=>{ const m=Math.max(1,Math.round(n/28)), k=2*m+1, P=[], I=[]; Y.forEach((y,i)=>{ for(let j=0;j<k;j++) P.push(...f(a+(j-m)/n*Math.PI*2,y,.0014)); if(i) for(let j=0;j<k-1;j++){ const c=i*k+j; I.push(c-k,c-k+1,c,c-k+1,c+1,c); } }); const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setIndex(I); g.computeVertexNormals(); K.put(g,Object.assign({col:'#7d1220',to:WH,d:(v,n_,i)=>Math.max(Math.abs(i%k-m)/n*Math.PI*2*r-w,end(v)),cut:1},o)); };
  { const n=S(56), Y=ys(.93,1.528,S(20)); K.put(plushLoft(Y.map(y=>round(n,a=>shirt(a,y))),null,[0,1.552,.008]),{name:'body',col:R,to:G,d:v=>Math.max(hole(v),(.948-v.y)*.6),cut:1,dim:inS,w:wBody}); for(const s of [1,-1]) panel(shirt,n,Y.filter(y=>y<1.32),s*Math.PI/2,.226,.040,v=>Math.max(hole(v)+.013,.966-v.y),{name:'body',dim:inS,w:wBody}); }
  { const SP=[[.80,.238,.140,-.006],[.86,.236,.150,-.006],[.93,.226,.170,-.004],[1.00,.214,.186,.002]]; K.put(plushLoft(ys(.80,1.00,S(6)).map(y=>round(S(32),oval(SP,y))),[0,.745,-.006],null),{name:'body',col:R,dim:v=>1-.45*sm(.87,.945,v.y),w:on(0)});   // the seat of the shorts is as wide as both legs of them together, so that it is one piece of cloth
    const n=S(32), Y=ys(.615,.92,S(8)); for(const s of [1,-1]){ const w=on(s>0?14:18), name='leg'+s; K.put(plushLoft(Y.map(y=>round(n,a=>leg(s)(a,y))),null,null),{name,col:R,to:G,d:v=>.637-v.y,dim:inL(s),w}); panel(leg(s),n,Y,s*Math.PI/2,.130,.036,v=>.645-v.y,{name,dim:inL(s),w}); } }
  { // what is sewn on: shapes that lie on the cloth (f), looked at from in front, or from behind (back)
    const sew=(g,f,o,x0,y0,lift,r,back=0)=>{ const p=g.attributes.position, P=[], N=[], A=V(0,0,0), B=V(0,0,0), d=.004; for(let i=0;i<p.count;i++){ const a=back*Math.PI+Math.asin(clamp((p.getX(i)+x0)/r,-1,1)), y=p.getY(i)+y0; P.push(...f(a,y,lift)); A.set(...f(a+d,y)).sub(B.set(...f(a-d,y))); const u=A.clone(); A.set(...f(a,y+d)).sub(B.set(...f(a,y-d))); u.cross(A).normalize(); N.push(u.x,u.y,u.z); }
      const e=new THREE.BufferGeometry(); e.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); e.setAttribute('normal',new THREE.Float32BufferAttribute(N,3)); e.setIndex(Array.from(g.index.array)); K.put(e,o); };
    const cut=(L,k=1)=>{ const [a,...h]=L.map(l=>l.map(p=>new THREE.Vector2(p[0]*k,p[1]*k))), s=new THREE.Shape(a); for(const e of h) s.holes.push(new THREE.Path(e)); return new THREE.ShapeGeometry(s,1); }, shirtO=col=>({name:'body',col,dim:inS,w:wBody});
    const zero=(a,b,t)=>{ const ring=(a,b)=>Array.from({length:28},(_,i)=>{ const f=i/28*Math.PI*2, c=Math.cos(f), s=Math.sin(f); return [a*Math.sign(c)*Math.pow(Math.abs(c),.55),b*Math.sign(s)*Math.pow(Math.abs(s),.55)]; }); return cut([ring(a,b),ring(a-t,b-t)]); };
    for(const s of [1,-1]){ sew(zero(.049,.077,.031),shirt,shirtO(G),s*.056,1.180,.0022,.222); sew(zero(.043,.071,.020),shirt,shirtO(WH),s*.056,1.180,.0040,.222); sew(zero(.055,.085,.034),shirt,shirtO(G),s*.063,1.225,.0022,.215,1); sew(zero(.049,.079,.022),shirt,shirtO(WH),s*.063,1.225,.0040,.215,1); }   // 00
    if(q>=1){ const box=(x,y,X,Y)=>[[x,y],[X,y],[X,Y],[x,Y]], WORD=[[4,[[0,0],[3.1,0],[4,.9],[4,2.4],[3.5,3],[4,3.6],[4,5.1],[3.1,6],[0,6]],box(1.4,1.25,2.6,2.4),box(1.4,3.6,2.6,4.75)],[3.8,[[0,0],[3.8,0],[3.8,1.35],[1.45,1.35],[1.45,6],[0,6]]],[4.2,[[0,0],[1.4,0],[1.4,1.6],[2.8,1.6],[2.8,0],[4.2,0],[4.2,4.6],[2.9,6],[1.3,6],[0,4.6]],[[1.4,2.8],[2.8,2.8],[2.8,4.1],[2.4,4.6],[1.8,4.6],[1.4,4.1]]],[4,[[0,0],[4,0],[4,1.35],[1.75,1.35],[4,4.65],[4,6],[0,6],[0,4.65],[2.25,4.65],[0,1.35]]],[3.8,[[0,0],[3.8,0],[3.8,1.3],[1.45,1.3],[1.45,2.4],[3.3,2.4],[3.3,3.6],[1.45,3.6],[1.45,4.7],[3.8,4.7],[3.8,6],[0,6]]]];
      for(const [y,k,r,back] of [[1.352,.0087,.205,0],[1.395,.0078,.200,1]]){ let x=-11.5; for(const [w,...L] of WORD){ const g=cut(L.map(l=>l.map(p=>[p[0]+x,p[1]-3])),k), p=g.attributes.position; for(let i=0;i<p.count;i++) p.setY(i,p.getY(i)+.016*(1-(p.getX(i)/k/11.5)**2)); sew(g,shirt,shirtO('#5e0c16'),.0016,y-.0024,.0022,r,back); sew(g,shirt,shirtO(WH),0,y,.0036,r,back); x+=w+.8; } }   // BLAZE, in an arch over the numbers
      signShapes(g=>flameSign(g,0,0,.082,'#fff6ea','#ffb93e','#7d1220')).forEach(([g,col],i)=>sew(g,leg(1),{name:'leg1',col,dim:inL(1),w:on(14)},.030,.735,.0022+i*.0016,.132)); } }   // the sign of the side on one leg of the shorts
  // the limbs: one skin from the shoulder to the wrist and from the hip to the ankle, a band at the wrist, a paw with three fat fingers and a thumb, dark pads under it
  for(const s of [1,-1]){
    K.put(plushTube([[s*.194,1.388,.018,.084],[s*.32,1.387,.018,.083],[s*.446,1.388,.018,.079],[s*.58,1.388,.018,.077],[s*.69,1.388,.018,.073]],S(14),S(12)),{name:'arm'+s,col:O,fur:v=>.85*(.35+.65*sm(.19,.25,Math.abs(v.x))),w:wArm(s)});   // inside the hole of the jersey the pile is short
    K.put(plushTube([[s*.628,1.388,.018,.080],[s*.662,1.388,.018,.099],[s*.696,1.388,.018,.080]],S(14),S(4),{open:1}),{name:'arm'+s,col:G,fur:.3,w:on(s>0?8:12)});
    const pc=[s*.795,1.386,.020], pg=plushBlob([[0,0,0,.088,.052,.082],[s*.075,-.004,-.054,.052,.036,.031],[s*.080,-.004,0,.054,.037,.032],[s*.075,-.004,.054,.052,.036,.031],[s*.004,-.006,.088,.034,.032,.046]],55,S(24),S(14)); pg.translate(...pc);
    K.put(pg,{name:'arm'+s,col:O,to:'#5c2c1e',d:(v,n)=>{ const x=(v.x-pc[0])*s, z=v.z-pc[2]; let d=(1-Math.hypot((x+.012)/.046,z/.042))*.04; for(const f of [-.054,0,.054]) d=Math.max(d,(1-Math.hypot((x-.084)/.021,(z-f)/.018))*.018); return Math.min(d,(-n.y-.35)*.05); },fur:.5,w:on(s>0?9:13)});
    K.put(plushTube([[s*.109,.90,-.008,.094],[s*.109,.72,-.008,.091],[s*.109,.508,-.008,.083],[s*.109,.32,-.008,.080],[s*.109,.13,-.008,.070]],S(14),S(12)),{name:'leg'+s,col:O,fur:.85,dim:v=>1-.5*sm(.55,.65,v.y),w:wLeg(s)});
    // a big basketball shoe: red, the sole and the cap over the toes white, a dark collar, white laces
    const cx=s*.109, z0=-.008, SH=[[-.128,.046,.100],[-.108,.062,.142],[-.06,.071,.168],[-.005,.075,.150],[.05,.080,.118],[.10,.084,.098],[.15,.084,.088],[.19,.072,.078],[.215,.048,.062]], n=S(18);
    K.put(plushLoft(ys(-.128,.215,S(11)).map(z=>{ const [,hw,top]=plushAt(SH,z); return Array.from({length:n},(_,j)=>{ const a=j/n*Math.PI*2, X=Math.cos(a), Y=Math.sin(a); return [cx+hw*Math.sign(X)*Math.pow(Math.abs(X),.7),Y>=0?.040+(top-.040)*Math.pow(Y,.8):.040-.034*Math.pow(-Y,.45),z0+z]; }); }),[cx,.055,z0-.140],[cx,.042,z0+.228]),{name:'leg'+s,col:R,to:WH,d:v=>Math.max(.034-v.y,(v.z-z0-.150)*.8),gloss:.25,w:on(s>0?16:20)});
    K.put(plushTube([[cx,.225,-.008,.086],[cx,.175,-.008,.100],[cx,.120,-.006,.090]],S(14),S(4),{open:1}),{name:'leg'+s,col:'#7d1220',w:on(s>0?16:20)});
    if(q>=1) for(const z of [.025,.062,.098]){ const [,hw,top]=plushAt(SH,z); K.put(plushTube([[cx-hw*.55,top-.012,z0+z,.008],[cx,top+.003,z0+z,.008],[cx+hw*.55,top-.012,z0+z,.008]],6,S(4)),{name:'leg'+s,col:WH,w:on(s>0?16:20)}); }
  }
  // the tail, with a pale tip
  { const g=plushTube([[0,.97,-.12,.050],[-.10,.985,-.26,.082],[-.23,1.07,-.37,.112],[-.33,1.25,-.41,.124],[-.36,1.45,-.37,.104],[-.33,1.61,-.29,.060],[-.29,1.70,-.22,.012]],S(14),S(16),{side:[0,1,0]}); K.put(g,{name:'tail',col:O,to:CR,d:(v,n,i)=>(g.userData.at(i)-.70)*.9,fur:1,loose:(v,n,i)=>Math.pow(g.userData.at(i),1.6),w:on(0)}); }
  // the head: a wide skull with full cheeks and a snout, a pale mask from the snout out to the cheeks
  const hc=[0,1.735,.072], hg=plushBlob([[0,.012,-.012,.250,.230,.240],[.118,-.078,.040,.140,.108,.150],[-.118,-.078,.040,.140,.108,.150],[0,-.072,.165,.108,.084,.128]],48,S(36),S(22)), far=hg.userData.far, H=on(5); hg.translate(...hc);
  const onHead=(x,y,z,out=0)=>{ const l=Math.hypot(x,y,z), r=far(x/l,y/l,z/l)+out; return [hc[0]+x/l*r,hc[1]+y/l*r,hc[2]+z/l*r]; }, ell=(c,r,dir,nu=12,nv=8)=>{ const g=plushBlob([[0,0,0,r[0],r[1],r[2]]],40,S(nu),S(nv)); if(dir) g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0,0,1),V(...dir).normalize()))); g.translate(c[0],c[1],c[2]); return g; };
  K.put(hg,{name:'head',col:v=>K.mix(O,'#d65a14',sm(.06,-.16,v.z-hc[2])),to:CR,d:v=>{ const x=Math.abs(v.x), y=v.y-hc[1]; return Math.min(-.040+.070*Math.exp(-x*x/.0016)+.30*Math.max(0,x-.14)-y,v.z-hc[2]+.035); },fur:v=>.30+.35*sm(.12,-.10,v.z-hc[2]),w:H});
  // he laughs: the jaw hangs open, turned about its joint, the tongue lies in it; upper teeth, and two fangs. The corners of the mouth go far up on the cheeks, so that it is a smile from below as well
  { const J=[0,-.27,.963], put=(c,r,dir,o)=>K.put(ell([c[0],hc[1]+c[1],hc[2]+c[2]],r,dir),Object.assign({name:'head',w:H},o)); put([0,-.232,.110],[.088,.036,.108],J,{col:CR,fur:.3}); put([0,-.184,.112],[.084,.046,.101],[0,-.14,.99],{col:'#5a0d16'}); put([0,-.207,.152],[.050,.018,.064],J,{col:'#ee6b7d',gloss:.3}); put([0,-.147,.146],[.079,.027,.112],null,{col:'#fdfaf2',gloss:.3});
    for(const s of [1,-1]) K.put(plushTube([[s*.050,hc[1]-.150,hc[2]+.222,.0125],[s*.050,hc[1]-.176,hc[2]+.224,.0090],[s*.049,hc[1]-.198,hc[2]+.222,.0012]],S(8),S(4)),{name:'head',col:'#fdfaf2',gloss:.3,w:H}); }
  K.put(plushTube([[-.168,-.020,.10],[-.150,-.060,.135],[-.105,-.112,.18],[-.05,-.143,.21],[0,-.138,.22],[.05,-.143,.21],[.105,-.112,.18],[.150,-.060,.135],[.168,-.020,.10]].map((p,i)=>[...onHead(p[0],p[1],p[2],.006),i%8?.0085:.004]),6,S(18),{flat:.6,side:[0,0,1]}),{name:'head',col:'#3a1c14',w:H}); K.put(plushTube([[0,-.060,.28],[0,-.105,.25],[0,-.138,.22]].map(p=>[...onHead(p[0],p[1],p[2],.006),.006]),6,S(4),{flat:.6,side:[1,0,0]}),{name:'head',col:'#3a1c14',w:H});   // the upper lip, and the line down from the nose
  K.put(ell(onHead(0,-.046,.29,-.012),[.040,.030,.030]),{name:'head',col:'#1c1412',gloss:1,w:H});
  for(const s of [1,-1]){ const e=V(s*.094,.050,.215).normalize(), rt=V(0,1,0).cross(e).normalize(), up=e.clone().cross(rt), at=(o,dx=0,dy=0)=>{ const p=onHead(e.x,e.y,e.z,o); return [p[0]+dx,p[1]+dy,p[2]]; }, face=new THREE.Matrix4().makeBasis(rt,e,up.clone().negate());
    // an eye: its rings lie round the way it looks, so the pupil that is painted on it is as round as they are
    const eye=(c,r,nu,nv)=>{ const g=plushBlob([[0,0,0,r[0],r[2],r[1]]],40,S(nu),S(nv)); g.applyMatrix4(face); g.translate(c[0],c[1],c[2]); return g; }, pc=V(...at(.016,-s*.012,-.008)), q=new THREE.Vector3();
    K.put(eye(at(-.008),[.056,.072,.024],20,16),{name:'head',col:'#ffffff',to:'#1a100c',d:(v,n)=>{ q.copy(v).sub(pc); return Math.min((1-Math.hypot(q.dot(rt)/.037,q.dot(up)/.051))*.037,(n.dot(e)-.2)*.05); },gloss:.3,w:H}); K.put(eye(at(.021,.004,.014),[.013,.014,.005],12,8),{name:'head',col:'#ffffff',gloss:1,w:H});
    K.put(plushTube([[...onHead(s*.030,.142,.20,.004),.013],[...onHead(s*.088,.170,.185,.006),.018],[...onHead(s*.150,.176,.15,.004),.011]],S(8),S(6),{flat:.55,side:[0,1,0]}),{name:'head',col:'#a8430f',fur:.35,w:H});
    // an ear: pale inside, dark at the tip
    { const g=plushTube([[s*.118,hc[1]+.150,hc[2]-.030,.092],[s*.160,hc[1]+.270,hc[2]-.040,.074],[s*.196,hc[1]+.365,hc[2]-.050,.044],[s*.214,hc[1]+.430,hc[2]-.056,.010]],S(14),S(8),{flat:.42,side:[1,0,0]}), U=g.userData;
      K.put(g,{name:'ear',col:(v,n,i)=>K.mix(O,DK,sm(.74,.94,U.at(i))),to:CR,d:(v,n,i)=>{ const a=U.round(i), u=U.at(i); return Math.min((-Math.sin(a)-.30)*.05,(.66-Math.abs(Math.cos(a)))*.05,(u-.10)*.3,(.80-u)*.3); },fur:.3,loose:(v,n,i)=>.28*U.at(i)**2,w:H}); }
    // tufts on the cheeks
    for(const [dx,dy,dz,l,r] of [[1,-.12,-.25,.135,.050],[.92,-.55,-.20,.125,.048],[.70,-.85,-.14,.100,.042]]){ const k=1/Math.hypot(dx,dy,dz), u=[s*dx*k,dy*k,dz*k], b=onHead(s*.21,-.075+dy*.03,.035,-.03), at=(f,r)=>[b[0]+u[0]*l*f,b[1]+u[1]*l*f-(f>.5?.012*f:0),b[2]+u[2]*l*f,r];
      const g=plushTube([at(0,r),at(.40,r*.92),at(.78,r*.52),at(1.05,.006)],S(8),S(5),{flat:.55,side:[-u[1],u[0],0]}), U=g.userData; K.put(g,{name:'head',col:CR,fur:.9,loose:(v,n,i)=>.16*U.at(i)**2,w:H}); }
  }
  // flames for hair: yellow where they leave the head, red at the tips, the tallest in the middle; two more behind them
  for(const [a,l,r,z,back,sw] of [[0,.40,.070,0,.22,.6],[-.30,.31,.060,.01,.16,-1],[.30,.31,.060,.01,.16,1],[-.58,.21,.048,.02,.10,-1],[.58,.21,.048,.02,.10,1],[-.16,.30,.058,-.10,.50,1],[.16,.30,.058,-.10,.50,-1]]){
    const k=1/Math.hypot(1,back), u=[Math.sin(a)*k,Math.cos(a)*k,-back*k], b=onHead(Math.sin(a)*.75,Math.cos(a),z*4,-.04), at=(f,r,o=0)=>[b[0]+u[0]*l*f+sw*.035*Math.sin(f*3)*f,b[1]+u[1]*l*f+o*.2,b[2]+u[2]*l*f-o,r];
    const g=plushTube([at(0,r*.9),at(.25,r*1.12),at(.55,r*.80,.010),at(.82,r*.40,.030),at(1,.006,.05)],S(8),S(8),{flat:.70,side:[1,0,0]}), U=g.userData; K.put(g,{name:'ear',col:(v,n,i)=>{ const t=U.at(i); return t<.45?K.mix(G,'#ff8a1e',sm(.10,.45,t)):K.mix('#ff8a1e',R,sm(.45,.85,t)); },fur:.45,loose:(v,n,i)=>.34*U.at(i)**2,w:H}); }
  return K.make();
}
function foxDraw(fox){   // the fine suit from close by, the coarse one from afar, and from close by the pile on top of it (mediaStep)
  if(!CROWD.U.tPile.value){ const n=32, d=new Uint8Array(n*n*n); let s=7; for(let i=0;i<d.length;i++){ s=(s*1103515245+12345)&0x7fffffff; d[i]=s>>>23; } const t=new THREE.DataTexture3D(d,n,n,n); t.format=THREE.RedFormat; t.type=THREE.UnsignedByteType; t.minFilter=THREE.LinearMipmapLinearFilter; t.magFilter=THREE.LinearFilter; t.wrapS=t.wrapT=t.wrapR=THREE.RepeatWrapping; t.generateMipmaps=true; t.unpackAlignment=1; t.needsUpdate=true; CROWD.U.tPile.value=t; }   // grains for the pile: from afar they melt into an even grey, and nothing flickers
  const mat=crowdMaterial({VCOL:1,PLUSH:1,SPOT:SHOW_N},Object.assign({},CROWD.U,stageLight())); mat.alphaToCoverage=true; const a=mediaDraw(foxSuit(1),[fox],null,L_MAIN,mat), b=mediaDraw(foxSuit(.5),[fox],null,L_MAIN,mat), g=new THREE.InstancedBufferGeometry(); a.lod=0; b.lod=1;
  for(const k of ['position','aN','aC','aD','aW']) g.setAttribute(k,a.g.attributes[k]); g.setIndex(a.g.index); g.setDrawRange(0,a.g.userData.fur); mediaDraw(g,[fox],null,L_MAIN,mat,4).fur=4;
}
// ---------- the dancers of the home side ----------
// Four young women made for this (tools/human/dance.py): one body in the dress of the team, four heads. Nobody was filmed dancing, so the dances are written down like a score: on which count the hands are where, where the
// weight is, which foot steps where. What lies between the counts comes from springs: a body gets there quickly, a little too far, and settles. The skirt (eight panels on hinges round the waist, kept off the thighs), the
// hair (three links) and the pom-poms then swing after it. All this is worked out once, while the hall loads, into a table like the one of the people in the stands: while the game runs it costs nothing.
const DANCE={fps:30,bpm:120,J:44,clip:{},crew:[],team:[],U:null,t:0,n:0,on:false};
// An arm, as the left one holds it: the hand as seen from the shoulder (out, up, forwards), how much of the length of the arm that takes, where the elbow points, and 1 if the fist sits on the hip
const DANCE_ARM={V:[.60,.79,.12,.999,.3,-.2,-1,0],v:[.62,-.75,.22,.992,.4,.1,-1,0],T:[1,.03,.10,.998,0,-.4,-1,0],U:[.13,.99,.05,.998,1,-.1,-.4,0],B:[-.30,-.06,.95,.46,1,.10,-.2,0],C:[-.33,-.42,.85,.68,.8,-1,0,0],D:[.22,-.46,.86,.44,.35,-1,-.1,0],H:[.1,-.98,.1,.80,1,.05,-.6,1],P:[.04,.05,1,.97,.5,-1,0,0],K:[-.62,-.50,.60,.88,.7,-.6,.2,0],F:[.05,-.72,.69,.78,.5,-1,-.2,0],O:[.66,.62,.22,.60,1,-.1,-.2,0]};
// The body: x, z where the weight is, d how deep the knees are bent, y, r, p the hips (turn, tilt, bow), a, b, c the chest over them (turn, lean, bow), h, i, j the head (turn, bow, tilt), s how much the pom-poms are shaken
// and u how far the body goes down on every beat. A line: the count, the arms (left, right), what changes, the steps [foot (1 left), x, z, how far it turns out, heel]; jump: how high, turn: once round himself in so many counts
const DANCE_KEY=['x','z','d','y','r','p','a','b','c','h','i','j','s','u'], DANCE_FREQ=[2.1,2.1,2.6,2.0,2.5,2.2,2.8,2.7,2.7,2.6,2.6,2.4,4,2], DANCE_LEAD=[.34,.34,.30,.32,.32,.30,.30,.30,.30,.24,.24,.26,.2,.5];
const DANCE_SCORE={
  show:[32,
    [0,'VV',{x:.10,d:.03,r:.05,b:-.05,c:-.10,i:-.16,h:0,u:.012},[1,.34,.02,.30,0],[-1,-.13,0,.20,.45]],
    [2,'vv',{x:0,d:.10,r:0,b:0,c:.10,i:.02},[-1,-.24,0,.25,0],[1,.26,.02,.25,0]],
    [4,'TB',{x:.09,d:.05,y:.10,r:.09,a:.42,b:.04,c:-.02,h:-.35,i:-.05,j:-.06},[-1,-.22,.05,.10,.60],[1,.24,0,.35,0]],
    [5,'BT',{x:-.09,y:-.10,r:-.09,a:-.42,b:-.04,h:.35,j:.06},[-1,-.24,0,.35,0],[1,.22,.05,.10,.60]],
    [6,'CC',{x:0,d:.11,y:0,r:0,a:0,b:0,c:.20,h:0,i:.30,j:0},[1,.14,0,.20,0],[-1,-.14,0,.20,0]],
    [7,'VV',{d:0,c:-.14,i:-.20,s:1}],
    [8,'HU',{x:-.16,d:.05,r:-.10,b:-.06,c:-.04,i:-.10,j:-.08,s:.3},[-1,-.34,0,.25,0]],
    [9,'HU',{x:-.22,d:.02,r:-.12},[1,-.12,.04,.10,.70]],
    [10,'UH',{x:.04,d:.05,r:.10,b:.06,j:.08},[1,.18,0,.25,0]],
    [11,'UH',{x:.10,d:.02,r:.12},[-1,-.02,.04,.10,.70]],
    [12,'BB',{x:0,d:.06,r:0,b:0,c:0,i:0,j:0,s:0},[-1,-.10,0,.10,.45],[1,.10,0,.10,.45]],
    [12.2,'BB',{turn:1.6}],
    [14,'Vv',{x:.13,d:.10,y:.10,r:-.05,a:.10,b:-.16,c:-.06,h:.10,i:-.14,j:.10},[1,.42,.06,.45,0],[-1,-.26,-.02,.25,0]],
    [14.8,'Vv',{s:.6}],[15.5,'Vv',{d:.07,s:.8}],
    [16,'HH',{x:.095,d:.06,y:0,r:.19,a:0,b:-.09,c:0,h:0,i:-.04,j:-.09,s:0,u:.018},[1,.16,0,.25,0],[-1,-.17,.02,.15,.55]],
    [17,'HH',{x:-.095,r:-.19,b:.09,j:.09},[-1,-.16,0,.25,0],[1,.17,.02,.15,.55]],
    [18,'HH',{x:.095,r:.19,b:-.09,j:-.09},[1,.16,0,.25,0],[-1,-.17,.02,.15,.55]],
    [18.5,'HH',{r:.02,x:.05}],[19,'HH',{r:.20,x:.10}],
    [20,'UU',{x:-.08,d:.03,r:-.11,b:.12,c:-.04,i:-.12,j:.10,s:1},[-1,-.18,0,.25,0],[1,.18,.02,.15,.50]],
    [21,'UU',{x:.08,r:.11,b:-.12,j:-.10},[1,.18,0,.25,0],[-1,-.18,.02,.15,.50]],
    [22,'UU',{x:-.08,r:-.11,b:.12,j:.10},[-1,-.18,0,.25,0],[1,.18,.02,.15,.50]],
    [23,'UU',{x:.08,r:.11,b:-.12,j:-.10},[1,.18,0,.25,0],[-1,-.18,.02,.15,.50]],
    [24,'vv',{x:0,d:.17,r:0,b:0,c:.26,p:.12,i:-.10,j:0,s:0,u:0},[1,.17,0,.25,0],[-1,-.17,0,.25,0]],
    [25,'VV',{d:0,c:-.12,p:0,i:-.16,jump:.24}],
    [25.8,'VV',{d:.13,s:1}],
    [27,'HU',{x:-.06,d:.03,r:-.08,b:.05,c:0,i:-.10,s:0,u:.010},[1,.18,.02,.15,.45]],
    [28,'UH',{x:.06,r:.08,b:-.05},[1,.17,0,.25,0],[-1,-.18,.02,.15,.45]],
    [29,'VK',{x:.12,d:.11,y:.15,r:0,a:.12,b:.12,c:.05,h:-.10,i:-.12,j:-.08},[-1,-.30,-.05,.20,0],[1,.36,.08,.45,0]],
    [30,'DD',{x:0,d:.12,y:0,a:0,b:0,c:.18,h:0,i:.18,j:0},[1,.16,0,.20,0],[-1,-.16,0,.20,0]],
    [31,'VV',{d:0,c:-.12,i:-.20,s:1}]],
  groove:[16,
    [0,'HH',{x:.050,d:.022,r:.075,b:-.03,j:-.05,c:.01,h:.06,i:.02,u:.010},[1,.125,0,.25,0],[-1,-.135,.03,.12,.42]],
    [1,'HH',{x:-.050,r:-.075,b:.03,j:.05},[-1,-.125,0,.25,0],[1,.135,.03,.12,.42]],
    [2,'HH',{x:.050,r:.075,b:-.03,j:-.05},[1,.125,0,.25,0],[-1,-.135,.03,.12,.42]],
    [3,'HH',{x:-.050,r:-.075,b:.03,j:.05},[-1,-.125,0,.25,0],[1,.135,.03,.12,.42]],
    [4,'FF',{x:.050,r:.075,b:-.03,j:-.05,h:-.10},[1,.125,0,.25,0],[-1,-.135,.03,.12,.42]],
    [5,'CC',{x:-.050,r:-.075,b:.03,j:.05,s:.4},[-1,-.125,0,.25,0],[1,.135,.03,.12,.42]],
    [6,'FF',{x:.050,r:.075,b:-.03,j:-.05,s:0},[1,.125,0,.25,0],[-1,-.135,.03,.12,.42]],
    [7,'CC',{x:-.050,r:-.075,b:.03,j:.05,s:.4},[-1,-.125,0,.25,0],[1,.135,.03,.12,.42]],
    [8,'HH',{x:.050,r:.075,b:-.03,j:-.05,h:.12,s:0},[1,.125,0,.25,0],[-1,-.135,.03,.12,.42]],
    [9,'HH',{x:-.050,r:-.075,b:.03,j:.05},[-1,-.125,0,.25,0],[1,.135,.03,.12,.42]],
    [10,'HV',{x:.050,r:.075,b:.05,j:.04,s:.6},[1,.125,0,.25,0],[-1,-.135,.03,.12,.42]],
    [11,'HV',{x:-.050,r:-.075,b:.09,j:.08},[-1,-.125,0,.25,0],[1,.135,.03,.12,.42]],
    [12,'VH',{x:.050,r:.075,b:-.09,j:-.08,h:-.08},[1,.125,0,.25,0],[-1,-.135,.03,.12,.42]],
    [13,'VH',{x:-.050,r:-.075,b:-.05,j:-.04},[-1,-.125,0,.25,0],[1,.135,.03,.12,.42]],
    [14,'FF',{x:.050,r:.075,b:-.03,j:-.05,s:0},[1,.125,0,.25,0],[-1,-.135,.03,.12,.42]],
    [15,'CC',{x:-.050,r:-.075,b:.03,j:.05,h:.04},[-1,-.125,0,.25,0],[1,.135,.03,.12,.42]]],
  cheer:[8,
    [0,'VV',{x:0,d:.10,c:-.08,i:-.18,s:1,u:0},[1,.17,0,.25,0],[-1,-.17,0,.25,0]],
    [.6,'VV',{d:0,jump:.17}],[1.4,'VV',{d:.10}],
    [2,'UU',{d:.02,b:.07,j:.05,x:-.05,r:-.06}],[3,'UU',{b:-.07,j:-.05,x:.05,r:.06}],
    [4,'VV',{d:.11,b:0,j:0,x:0,r:0}],[4.6,'VV',{d:0,jump:.17}],[5.4,'VV',{d:.10}],
    [6,'UO',{d:.02,b:-.07,j:-.05,x:.05,r:.06}],[7,'OU',{b:.07,j:.05,x:-.05,r:-.06}]]};
function danceTable(D){
  const M=D.meta, V=(x,y,z)=>new THREE.Vector3(x,y,z), rest=M.rest.map(r=>V(...r)), par=M.par, bone=rest.map((r,j)=>j?r.clone().sub(rest[par[j]]):r.clone()), back=M.q.map(a=>new THREE.Quaternion(...a).invert()), J=DANCE.J, fps=DANCE.fps, beat=60/DANCE.bpm, names=Object.keys(DANCE_SCORE); let rows=0; for(const k of names){ const n=Math.round(DANCE_SCORE[k][0]*beat*fps); DANCE.clip[k]={row:rows,n}; rows+=n; }
  const T=new Float32Array(rows*J*12), Q=rest.map(()=>new THREE.Quaternion()), P=rest.map(()=>V(0,0,0)), qa=new THREE.Quaternion(), qb=new THREE.Quaternion(), e=new THREE.Euler(), a=V(0,0,0), b=V(0,0,0), c=V(0,0,0), d=V(0,0,0), to=V(0,0,0), pole=V(0,0,0), turn=(q,x,y,z)=>q.setFromEuler(e.set(x,y,z,'YXZ')), at=j=>P[j].copy(bone[j]).applyQuaternion(Q[par[j]]).add(P[par[j]]);
  const put=(row,j,q,p,j0=j,p0=M.p[j0])=>{ qb.copy(q).multiply(back[j0]); const {x,y,z,w}=qb, m=[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w),2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w),2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)], t=[p.x,p.y,p.z], o=(row*J+j)*12; for(let i=0;i<3;i++){ for(let k=0;k<3;k++) T[o+i*4+k]=m[i*3+k]; T[o+i*4+3]=t[i]-m[i*3]*p0[0]-m[i*3+1]*p0[1]-m[i*3+2]*p0[2]; } };   // how joint j gets from the pose the mesh is stored in to this one
  const reach=(j,far=.995)=>{   // two bones from joint j reach for `to`, the joint between them points to `pole`
    at(j); const q=Q[par[j]], l1=bone[j+1].length(), l2=bone[j+2].length(); d.copy(to).sub(P[j]); const n=clamp(d.length(),.10,(l1+l2)*far); d.normalize(); b.copy(pole).addScaledVector(d,-pole.dot(d)).normalize(); const k=(l1*l1+n*n-l2*l2)/(2*l1*n), h=Math.sqrt(Math.max(0,1-k*k));
    a.copy(d).multiplyScalar(k).addScaledVector(b,h); c.copy(bone[j+1]).applyQuaternion(q).normalize(); Q[j].setFromUnitVectors(c,a).multiply(q); at(j+1); a.copy(P[j]).addScaledVector(d,n).sub(P[j+1]).normalize(); c.copy(bone[j+2]).applyQuaternion(Q[j]).normalize(); Q[j+1].setFromUnitVectors(c,a).multiply(Q[j]); at(j+2); };
  for(const name of names) danceClip(DANCE_SCORE[name],DANCE.clip[name]); const X=new THREE.DataTexture(T,J*3,rows,THREE.RGBAFormat,THREE.FloatType); X.needsUpdate=true; return X;
  function danceClip([counts,...score],clip){ const {row,n}=clip;
    // the springs: every number of the score is where something is pulled to
    const K=DANCE_KEY.length, N=K+16, goal=new Float64Array(N), pos=new Float64Array(N), vel=new Float64Array(N), sub=4, h=1/fps/sub, w=i=>Math.PI*2*(i<K?DANCE_FREQ[i]:2.9), ev=[], lead=i=>i<K?DANCE_LEAD[i]:.36, feet={1:[],[-1]:[]}, jumps=[], turns=[], wrap=(x,m)=>((x%m)+m)%m;
    for(const [t,arms,o,...steps] of score){ for(const k in o){ const i=DANCE_KEY.indexOf(k); if(i>=0) ev.push([t-lead(i),i,o[k]]); else if(k==='jump') jumps.push([t,o[k]]); else turns.push([t,o[k]]); } for(const s of [0,1]) DANCE_ARM[arms[s]].forEach((v,i)=>ev.push([t-lead(K)-(i>3?.05:0),K+s*8+i,v])); for(const [s,...f] of steps) feet[s].push([t,...f]); }
    ev.sort((p,q)=>p[0]-q[0]); const F=[]; { let k=0; const E=[]; for(const m of [-2,-1,0]) for(const q of ev) E.push([q[0]+m*counts,q[1],q[2]]); E.push(...ev.filter(q=>q[0]<0).map(q=>[q[0]+counts,q[1],q[2]])); E.sort((p,q)=>p[0]-q[0]); for(const q of ev) goal[q[1]]=q[2]; pos.set(goal);
      for(let f=-n;f<n;f++) for(let i=0;i<sub;i++){ const t=(f+i/sub)/fps/beat; if(f>=0&&!i) F.push(pos.slice()); while(k<E.length&&E[k][0]<=t){ goal[E[k][1]]=E[k][2]; k++; } for(let j=0;j<N;j++){ const o=w(j), z=j<K?.74:.70; vel[j]+=((goal[j]-pos[j])*o*o-2*z*o*vel[j])*h; pos[j]+=vel[j]*h; } } }
    const step=(s,t)=>{   // where a foot is: it stands until shortly before the count, and is down again on it. -> x, z, turned out, heel, height
      const L=feet[s], N=L.length; let i=-1; while(i<N&&(i+1<N?L[i+1][0]:L[0][0]+counts)-.46<=t) i++; const B=L[(i+N)%N], A=L[(i-1+N)%N], u=clamp((t-B[0]+(i<0?counts:i<N?0:-counts)+.46)/.46,0,1), g=u*u*(3-2*u), far=Math.hypot(B[1]-A[1],B[2]-A[2]); return [1,2,3,4].map(k=>A[k]+(B[k]-A[k])*g).concat(Math.sin(Math.PI*u)*clamp(far*.35,0,.07)); };
    const QF=new Float32Array(n*88), PF=new Float32Array(n*66), air=new Float32Array(n), ank=[V(0,0,0),V(0,0,0)], G=9.81;
    for(let f=0;f<n;f++){
      const t=f/fps/beat, B=F[f], g=k=>B[DANCE_KEY.indexOf(k)]; let spin=0, look=0, up=0, sky=0; for(const [c0,l] of turns){ const u=clamp((t-c0)/l,0,1); spin+=2*Math.PI*u*u*(3-2*u); const v=clamp((t-c0-.12*l)/(l*.76),0,1); look+=2*Math.PI*v*v*v*(v*(6*v-15)+10); }   // the head turns later and is there earlier
      for(const [c0,H] of jumps) for(const m of [0,counts]){ const T0=Math.sqrt(2*H/G)*2/beat, u=(t+m-c0)/T0; if(u>0&&u<1){ up=4*H*u*(1-u); sky=Math.sin(Math.PI*u); } }
      const bounce=g('u')*(.5+.5*Math.cos(2*Math.PI*t)), cs=Math.cos(spin), sn=Math.sin(spin), world=(x,z,o)=>o.set(x*cs+z*sn,0,z*cs-x*sn);
      turn(Q[0],g('p'),spin+g('y'),g('r')); const S=[1,-1].map(s=>step(s,t)); let top=9; [1,-1].forEach((s,i)=>{ const [x,z,out,heel,lift]=S[i], j=s>0?14:18, y=spin+s*out; turn(Q[j+3],sky*.9,y,0); turn(Q[j+2],heel*(1-sky)+sky*1.0,y,0); world(x*(1+sky*.5),z,a); b.copy(bone[j+3]); b.y=0; turn(qa,0,y,0); a.add(b.applyQuaternion(qa)); a.y=rest[j+3].y+lift+up; b.copy(bone[j+3]).applyQuaternion(Q[j+2]); ank[i].copy(a).sub(b);
        world(g('x'),g('z'),a); b.copy(bone[j]).applyQuaternion(Q[0]); const L=(bone[j+1].length()+bone[j+2].length())*.992, r=Math.hypot(a.x+b.x-ank[i].x,a.z+b.z-ank[i].z), l=ank[i].y+Math.sqrt(Math.max(.04,L*L-r*r))-b.y, k=.012; top=top>8?l:-k*Math.log(Math.exp(-top/k)+Math.exp(-l/k)); }); world(g('x'),g('z'),P[0]); P[0].y=top-g('d')-bounce;
      [14,18].forEach((j,i)=>{ to.copy(ank[i]); turn(qa,0,spin+(i?-1:1)*(S[i][2]*.8+.05)+g('y')*.3,0); pole.set(0,0,1).applyQuaternion(qa); const A=Q[j+2].clone(), C=Q[j+3].clone(); reach(j,.999); Q[j+2].copy(A); Q[j+3].copy(C); at(j+3); });
      turn(qa,g('c')+g('p')*.4,spin+g('y')+g('a'),g('b')); Q[1].copy(Q[0]).slerp(qa,.30); Q[2].copy(Q[0]).slerp(qa,.68); Q[3].copy(qa); for(const j of [1,2,3,4]) at(j); turn(Q[5],g('i'),look+g('h'),g('j')); Q[4].copy(Q[3]).slerp(Q[5],.5); at(5);
      [6,10].forEach((j,i)=>{ const s=i?-1:1, A=B.subarray(K+i*8,K+i*8+8), dy=A[1], m=Math.max(0,1-Math.hypot(A[0],dy,A[2])); turn(qa,0,-s*.22*clamp(A[2],0,1),s*(-.07+.42*Math.pow(clamp((dy+.30)/1.30,0,1),1.3))*(1-.5*A[7])); Q[j].copy(Q[3]).multiply(qa); at(j); at(j+1);
        const L=(bone[j+2].length()+bone[j+3].length()), sh=g('s'), o=t*Math.PI*2*2.9+s*.8; to.set(s*(A[0]+.32*m),dy,A[2]+.55*m).multiplyScalar(A[3]*L).add(a.set(s*.012*Math.sin(o*1.31),.020*Math.sin(o),.020*Math.cos(o*.93)).multiplyScalar(sh)).applyQuaternion(Q[3]).add(P[j+1]); if(A[7]>.001) to.lerp(a.set(s*.205,.090,.030).applyQuaternion(Q[0]).add(P[0]),clamp(A[7],0,1)); pole.set(s*A[4],A[5],A[6]).applyQuaternion(Q[3]); reach(j+1,.997); turn(qa,sh*.22*Math.sin(o+.6),0,s*sh*.26*Math.cos(o)); Q[j+3].copy(Q[j+2]).multiply(qa); });
      for(let j=0;j<22;j++){ Q[j].toArray(QF,(f*22+j)*4); P[j].toArray(PF,(f*22+j)*3); put(row+f,j,Q[j],P[j]); } air[f]=up;
    }
    danceSwing(row,n,QF,PF); if(clip===DANCE.clip.show){ clip.P=PF; clip.H=new Float32Array(n*4); for(let f=0;f<n;f++) clip.H.set(QF.subarray((f*22+5)*4,(f*22+6)*4),f*4); }   // where the joints are and how the head is turned: danceStep
  }
  function danceSwing(row,n,QF,PF){   // what hangs on her. It starts two seconds before the loop does, so that its end goes over into its beginning
    const lead=2*fps, fps2=fps*fps, W=f=>((f%n)+n)%n, qAt=(f,j,o)=>o.fromArray(QF,(W(f)*22+j)*4), pAt=(f,j,o)=>o.fromArray(PF,(W(f)*22+j)*3), sub=4, h=1/fps/sub, G=9.81;
    // the skirt: for every panel in every picture how its hinge is hurled about (outwards, upwards), how far the hips lean its way, and how far a thigh pushes it out
    const H=M.hinge.map(q=>V(...q)), nH=H.length, dir=H.map((_,k)=>{ const g=-Math.PI+k*Math.PI*2/nH; return V(Math.sin(g),0,Math.cos(g)); }), HP=new Float32Array(n*nH*3), Z=new Float32Array(n*nH*4), yaw=new Float32Array(n), slope=.36, long=.29, off=V(...M.p[0]), inv=new THREE.Quaternion(), qp=new THREE.Quaternion(), x0=V(0,0,0), x1=V(0,0,0);
    for(let f=0;f<n;f++){ qAt(f,0,qp); pAt(f,0,x0); for(let k=0;k<nH;k++) a.copy(H[k]).sub(off).applyQuaternion(qp).add(x0).toArray(HP,(f*nH+k)*3); a.set(0,0,1).applyQuaternion(qp); yaw[f]=Math.atan2(a.x,a.z); }
    for(let f=0;f<n;f++){ qAt(f,0,qp); pAt(f,0,x0); inv.copy(qp).invert(); const legs=[14,18].map(j=>[pAt(f,j,V(0,0,0)),pAt(f,j+1,V(0,0,0))].map(v=>v.sub(x0).applyQuaternion(inv).add(off)));
      for(let k=0;k<nH;k++){ const p=(g,c)=>HP[(W(g)*nH+k)*3+c], A=[0,1,2].map(c=>(p(f+1,c)-2*p(f,c)+p(f-1,c))*fps2), D=a.copy(dir[k]).applyQuaternion(qp); let push=-9; for(const [u,v] of legs) for(const m of [.12,.28,.44,.60]){ const x=u.x+(v.x-u.x)*m, y=u.y+(v.y-u.y)*m, z=u.z+(v.z-u.z)*m, r=.112-.040*m, q=dir[k], ox=x-0, oz=z-.022, side=Math.abs(ox*q.z-oz*q.x), l=clamp(1-(side-.09)/.10,0,1); if(!l||H[k].y-y<.05) continue; const need=Math.atan2((ox*q.x+oz*q.z+r)*1.06+.040-Math.hypot(H[k].x,H[k].z-.022),H[k].y-y)-slope; push=Math.max(push,need-(1-l)*.5); }
        const o=(f*nH+k)*4; Z[o]=A[0]*D.x+A[2]*D.z; Z[o+1]=A[1]; Z[o+2]=Math.asin(clamp(-b.set(0,1,0).applyQuaternion(qp).dot(x1.set(D.x,0,D.z).normalize()),-1,1)); Z[o+3]=push; } }
    const th=new Float64Array(nH), om=new Float64Array(nH), axis=dir.map(q=>V(-q.z,0,q.x)); let tw=0, tv=0; const wind=(p,q)=>Math.atan2(Math.sin(p-q),Math.cos(p-q));
    for(let f=-lead;f<n;f++){ const g=W(f); if(f>=0){ qAt(f,0,qp); pAt(f,0,x0); for(let k=0;k<nH;k++){ qa.setFromAxisAngle(axis[k],th[k]); inv.setFromAxisAngle(b.set(0,1,0),tw); const qk=qa.premultiply(inv).premultiply(qp); a.copy(H[k]).sub(off).applyQuaternion(inv).applyQuaternion(qp).add(x0); put(row+f,22+k,qk,a,0,M.hinge[k]); } }
      const acc=wind(yaw[W(f+1)],yaw[g])-wind(yaw[g],yaw[W(f-1)]), rate=wind(yaw[W(f+1)],yaw[W(f-1)])*fps/2;
      for(let i=0;i<sub;i++){ const u=i/sub; tv+=(-46*tw-6*tv-acc*fps2*.9)*h; tw=clamp(tw+tv*h,-.32,.32); for(let k=0;k<nH;k++){ const o=(g*nH+k)*4, r=(W(f+1)*nH+k)*4, L=c=>Z[o+c]+(Z[r+c]-Z[o+c])*u, x=slope+th[k], v=x+L(2), l=th[(k+1)%nH]+th[(k+nH-1)%nH]-2*th[k]; om[k]+=(-((G+L(1))*Math.sin(v)+L(0)*Math.cos(v))/(long*.66)+G*Math.sin(slope)/(long*.66)-(58+260*Math.max(0,th[k]-.22))*th[k]-4.6*om[k]+rate*rate*Math.sin(v)*Math.cos(v)*1.5+26*l)*h; }
        for(let k=0;k<nH;k++){ const o=(g*nH+k)*4, r=(W(f+1)*nH+k)*4; th[k]=clamp(th[k]+om[k]*h,-.30,.75); const p=Z[o+3]+(Z[r+3]-Z[o+3])*u; if(th[k]<p){ th[k]=p; om[k]=Math.max(om[k],0); } } for(let k=0;k<nH;k++){ const m=Math.max(th[(k+1)%nH],th[(k+nH-1)%nH])-.26; if(th[k]<m){ th[k]=m; om[k]=Math.max(om[k],0); } } } }
    // the hair: a chain from where it is held on the head. It keeps some of its shape, and does not go through her neck and back
    const head=new THREE.Quaternion(...M.q[5]).invert(), chest=new THREE.Quaternion(...M.q[3]).invert(), stiff=[[.030,.018,.012],[.10,.05,.03],[.045,.026,.016],[.34,.30,.30]];
    M.hang.forEach((C,s)=>{ const p=C.map(q=>V(...q)); p.push(p[2].clone().multiplyScalar(2).sub(p[1])); const own=p.map(q=>q.clone().sub(a.fromArray(M.p[5])).applyQuaternion(head)), lie=p.map(q=>q.clone().sub(a.fromArray(M.p[3])).applyQuaternion(chest)), len=p.map((q,i)=>i?q.distanceTo(p[i-1]):0), place=(f,o)=>{ qAt(f,5,qp); pAt(f,5,x0); return own.map((q,i)=>o[i].copy(q).applyQuaternion(qp).add(x0)); }, X=[0,1,2,3].map(()=>V(0,0,0)), Y=[0,1,2,3].map(()=>V(0,0,0)), A=X.map(()=>V(0,0,0)), B=X.map(()=>V(0,0,0)), R=V(0,0,0); place(-lead,X); X.forEach((q,i)=>Y[i].copy(q));
      for(let f=-lead;f<n;f++){ place(f,A); place(f+1,B); if(f>=0){ qAt(f,5,qp); for(let i=0;i<3;i++){ a.copy(A[i+1]).sub(A[i]).normalize(); b.copy(X[i+1]).sub(X[i]).normalize(); qa.setFromUnitVectors(a,b).multiply(qp); put(row+f,22+nH+s*3+i,qa,X[i],5,C[i]); } }
        const q3=qAt(f+1,3,inv), p3=pAt(f+1,3,x1); for(let k=1;k<=sub;k++){ const u=k/sub; X[0].copy(A[0]).lerp(B[0],u); for(let i=1;i<4;i++){ a.copy(X[i]); X[i].addScaledVector(b.copy(X[i]).sub(Y[i]),.982); Y[i].copy(a); X[i].y-=G*h*h; R.copy(A[i]).lerp(B[i],u); c.copy(A[i-1]).lerp(B[i-1],u); R.sub(c).add(X[i-1]); X[i].lerp(R,stiff[s][i-1]); if(s<3){ a.copy(lie[i]).applyQuaternion(q3).add(p3); b.set(0,0,1).applyQuaternion(q3); const m=X[i].dot(b)-a.dot(b); if(m>.012) X[i].addScaledVector(b,.012-m); } a.copy(X[i]).sub(X[i-1]).setLength(len[i]); X[i].copy(X[i-1]).add(a); } } } });
    // the ribbons trail behind the fist
    [9,13].forEach((j,s)=>{ const grip=V(s?-.10:.10,0,0), at=(f,o)=>{ qAt(f,j,qp); return pAt(f,j,o).add(b.copy(grip).applyQuaternion(qp)); }, o=V(0,0,0), v=V(0,0,0), A=V(0,0,0), B=V(0,0,0), C=V(0,0,0); for(let f=-lead;f<n;f++){ if(f>=0){ qAt(f,j,qp); pAt(f,j,x0).add(o); put(row+f,42+s,qp,x0,j); } at(f-1,A); at(f,B); at(f+1,C); A.add(C).addScaledVector(B,-2).multiplyScalar(fps2); for(let i=0;i<sub;i++){ v.addScaledVector(o,-300*h).addScaledVector(v,-9*h).addScaledVector(A,-.55*h); v.y-=4.2*h; o.addScaledVector(v,h); const l=o.length(); if(l>.075) o.multiplyScalar(.075/l); } } });
  }
}
function danceMesh(D,k){   // one part of them, as crowdSet builds it
  const g=new THREE.InstancedBufferGeometry(), a=D.raw(k+'i'), t=new Uint16Array(a.length); for(let i=0,hi=0;i<a.length;i++){ t[i]=hi-a[i]; if(!a[i]) hi++; } g.setIndex(new THREE.BufferAttribute(t,1)); g.setAttribute('position',new THREE.BufferAttribute(D.num(k+'p'),3)); g.setAttribute('aN',new THREE.BufferAttribute(D.raw(k+'n'),4,true)); g.setAttribute('aW',new THREE.BufferAttribute(D.raw(k+'w'),4,false)); g.setAttribute('uv',new THREE.BufferAttribute(D.raw(k+'uv'),2,true)); return g;
}
function pomMesh(D,n,rows){   // two balls of shiny ribbons round the fists. The tips belong to the joint that trails behind
  const pos=[], nor=[], col=[], w=[], idx=[], v=new THREE.Vector3(), q=new THREE.Quaternion(), C=['#c4142a','#f6f1e6','#f0b63a'].map(h=>mediaLin(h)); let seed=7; const rnd=()=>{ seed=(seed*16807)%2147483647; return seed/2147483647; };
  for(const s of [1,-1]){ const j=s>0?9:13, c=D.meta.p[j]; q.fromArray(D.meta.q[j]); for(let i=0;i<n;i++){ const y=1-2*(i+.5)/n, r=Math.sqrt(1-y*y), f=i*2.39996, d=new THREE.Vector3(Math.cos(f)*r,y,Math.sin(f)*r), u=new THREE.Vector3(rnd()-.5,rnd()-.5,rnd()-.5).cross(d).normalize(), m=u.clone().cross(d), L=.125+.05*rnd(), wide=(n>100?.0085:.015)*(.8+.4*rnd()), bend=(rnd()-.5)*.05, K=C[[0,0,1,2,1][i%5]], lit=.75+.5*rnd(), o=pos.length/3;
      for(let k=0;k<=rows;k++){ const t=k/rows, l=.02+(L-.02)*t; for(const e of [-1,1]){ v.copy(d).multiplyScalar(l).addScaledVector(u,e*wide*(1-.15*t)).addScaledVector(m,bend*t*t); v.x+=s*.085; v.applyQuaternion(q); pos.push(v.x+c[0],v.y+c[1],v.z+c[2]); v.copy(m).multiplyScalar(.75).addScaledVector(d,.65).normalize().applyQuaternion(q); nor.push(v.x,v.y,v.z,1); const a=lit*(.30+.70*t); col.push(Math.sqrt(K.r*a),Math.sqrt(K.g*a),Math.sqrt(K.b*a),1); w.push(s>0?42:43,j,Math.round(255*t*t),0); } if(k){ const b=o+k*2; idx.push(b-2,b-1,b,b,b-1,b+1); } } } }
  const g=new THREE.InstancedBufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('aN',new THREE.Float32BufferAttribute(nor,4)); g.setAttribute('aC',new THREE.Float32BufferAttribute(col,4)); g.setAttribute('aW',new THREE.BufferAttribute(new Uint8Array(w),4,false)); g.setIndex(idx); return g;
}
// Where they stand while the game is on, beside the four corners of the court ([x, z, which head, how light her hair is]). The first seven have a place in the big dance on the floor too (danceStep)
const DANCE_SPOT=[[-9.82,.02,0,1],[-9.30,-.95,1,1],[-8.62,-1.36,2,1],[-7.90,-1.62,3,1],[-9.82,27.98,2,3],[-9.30,28.95,1,1.6],[-8.62,29.36,0,.45],[7.45,-1.62,3,.6],[8.30,-1.40,1,1],[7.25,29.62,0,.7],[8.10,29.40,2,1]], DANCE_FORM=[[-.55,11.75],[.50,12.85],[1.45,14],[.50,15.15],[-.55,16.25],[-.70,13.25],[-.70,14.75]];
async function danceLoad(){ try{ const map=humTex('dance_57.webp',{flip:false,linear:true,aniso:4}), L=await Promise.all([humGet('dance_57'),map.ready]); DANCE.D=L[0]; DANCE.map=map; }catch(e){ console.warn('no dancers',e); } }   // the hall opens without them too
const stageLight=()=>({uSpot:SHOWUP.uSpot,uSpotC:SHOWUP.uSpotC,uStage:CROWD.stage});   // the beams of the shows in the dark hall (SHOWUP in gfx.js) light up whoever performs
function danceStaff(){
  const D=DANCE.D; if(!D) return; const M=D.meta, U=DANCE.U=Object.assign({},CROWD.U,{map:{value:DANCE.map},tBones:{value:danceTable(D)},uHead:{value:new THREE.Vector3(...M.p[5])},uFolk:{value:CROWD.folk.clone()}},stageLight()), C=DANCE.clip, cut=crowdMaterial({CUT:1,SPOT:SHOW_N},U), foil=crowdMaterial({VCOL:1,SPOT:SHOW_N},U), L=DANCE.crew, T=DANCE.team;
  DANCE_SPOT.forEach(([x,z,k,h],i)=>{ const v=new Float32Array(28), p={v,who:0,twin:0,lod:-1,x,y:.95,z,near:1.6,team:0,c:0,u:0,tc:8.9,tu:.5,ru:2.6,suit:true,head:k}; if(i<7) T.push(p); v.set([x,0,z,Math.atan2((x<0?1.5:-1.5)-x,(z<14?7:21)-z), C.groove.row,C.groove.n, C.show.row,C.show.n, C.cheer.row,C.cheer.n,0,0, [1,.985,1.012,.99,1.005,.98,1.01,.995,.98,1.01,1][i],1,0,0, ...M.hair[k].map(c=>c*h),1, 1,0,1.36,.25, ...M.tone[k],1]); CROWD.all.push(p); L.push(p); });
  for(const l of [0,1]){ const one=(g,P,mat)=>{ mediaDraw(g,P,null,L_MAIN,mat).lod=l; }; one(danceMesh(D,'body_'+l+'_'),L,cut); for(let k=0;k<4;k++) one(danceMesh(D,'head'+k+'_'+l+'_'),L.filter(p=>p.head===k),cut); one(pomMesh(D,l?48:190,l?1:2),L,foil); }
  courtShade(DANCE_SPOT.map(([x,z])=>[x,z,.75,.65,.62]));
  // on the floor they darken it and it mirrors them, as it does with the players: their limbs go to the same painters (SOFT in gfx.js, LOOK in look.js), and one round thing for each limb throws the hard shadow
  const lin=h=>new THREE.Color(h).convertSRGBToLinear(), red=lin('#b8142b'), black=lin('#17181d'), white=lin('#d8d8dc'); for(const p of T){ const skin=lin('#9a6a4c').multiply(new THREE.Color(...M.tone[p.head])).multiplyScalar(.6), P=[], N=[1,5,9,12,14,16,24,34,36,38,46,54,56,58,59,60,62,64,65]; for(const j of N) P[j]=new THREE.Vector3(); p.rig={g:{parent:true,visible:true,position:new THREE.Vector3(),matrixWorld:new THREE.Matrix4(),updateWorldMatrix(){}},p66:P,q66:{9:new THREE.Quaternion()},h:1.80*p.v[12],sole:[.03,.03],paint:[red,skin,skin,skin,red,skin,skin,red,black,black,white,black,black,white]}; }
  const m=DANCE.dark=new THREE.InstancedMesh(new THREE.SphereGeometry(1,10,8),new THREE.MeshBasicMaterial(),T.length*DANCE_LIMBS.length); m.castShadow=true; m.frustumCulled=false; m.visible=false; m.layers.set(L_CAST); scene.add(m);
}
const DANCE_LIMBS=[[0,3,.125],[3,4,.115],[5,5,.115],[7,8,.046],[8,9,.040],[9,9,.135],[11,12,.046],[12,13,.040],[13,13,.135],[0,0,.215],[14,15,.080],[15,16,.056],[16,17,.050],[18,19,.080],[19,20,.056],[20,21,.050]], DANCE_BONES=[[1,0],[5,3],[9,5],[12,7],[14,8],[16,9],[34,11],[36,12],[38,13],[54,14],[56,15],[58,16],[59,17],[60,18],[62,19],[64,20],[65,21]];
const DANCE_TUNES={pause:120,offence:100,defence:100,letsgo:100,defense:100};   // the tunes of the house (sound.js) and how fast they are
function danceBeat(dt){   // the clock of all their dances, in counts: it goes with the tune that is playing, and is drawn to its beat. -> the count of that tune, if there is one
  let on=null, bpm=108; if(typeof SND!=='undefined'&&AC.ctx&&AC.ctx.state==='running') for(const k in DANCE_TUNES){ const l=SND.loops[k]; if(l&&l.v>.02&&(!on||l.v>on.v)){ on=l; bpm=DANCE_TUNES[k]; } }
  DANCE.t+=dt*bpm/60; if(!on) return null; const c=(AC.ctx.currentTime-(AC.ctx.outputLatency||AC.ctx.baseLatency||0)-on.t)*bpm/60, e=c-DANCE.t; DANCE.t+=(e-Math.round(e))*Math.min(1,dt*1.5); return c;
}
function danceEnd(){ if(!DANCE.on) return; DANCE.on=DANCE.dark.visible=false; for(const p of DANCE.team){ p.v.set(p.was); p.x=p.v[0]; p.z=p.v[2]; p.tc=8.9; SOFT.rigs.delete(p.rig); } }
function danceStep(dt){   // from crowdUpdate. While the director shows the big dance (cutTeam in cut.js) they are out on the floor: its 32 counts are the eight bars of the tune of the breaks. As soon as the picture ends they are back in their corners
  const L=DANCE.crew, T=DANCE.team; if(!L.length) return; const on=typeof CUT!=='undefined'&&CUT.on&&CUT.S&&CUT.S.dance, C=DANCE.clip.show, beat=danceBeat(dt), q=SHOWUP.uHouse.value;
  let s=0; for(let k=0;k<6;k++) s+=(1-q.x)*(1-smooth(clamp((q.y-k)/.45,0,1)))/6; CROWD.stage.value=s; const folk=CROWD.U.uFolk.value; DANCE.U.uFolk.value.copy(on&&folk.x<CROWD.folk.x*.55?_stS.copy(CROWD.folk).multiplyScalar(.55):folk);   // when the hall goes dark they do not, as long as they are out on the floor
  if(on&&!DANCE.on){ DANCE.on=true; DANCE.t=(beat??4.8)+[0,8,20][DANCE.n++%3]; T.forEach((p,i)=>{ p.was=p.v.slice(); const v=p.v, [x,z]=DANCE_FORM[i]; v[0]=p.x=x; v[2]=p.z=z; v[3]=Math.PI/2; v[4]=C.row; v[5]=C.n; v[10]=v[11]=0; v[23]=0; p.tc=99; p.u=p.c=0; SOFT.rigs.add(p.rig); }); }
  if(!on) danceEnd(); DANCE.t%=96; const t=(DANCE.t+96)%96*60/DANCE.bpm*DANCE.fps; for(const p of L) p.v[14]=t; if(!on) return; DANCE.dark.visible=true;
  const f=t%C.n, a=Math.floor(f), b=(a+1)%C.n, k=f-a, J=C.P, H=C.H, at=(j,o)=>{ const A=(a*22+j)*3, B=(b*22+j)*3; return o.set(J[A]+(J[B]-J[A])*k,J[A+1]+(J[B+1]-J[A+1])*k,J[A+2]+(J[B+2]-J[A+2])*k); }; let n=0;
  for(const p of T){ const R=p.rig, g=R.g, s=p.v[12]; g.position.set(p.x,0,p.z); g.matrixWorld.makeRotationY(p.v[3]).scale(_stS.set(s,s,s)).setPosition(p.x,0,p.z); for(const [i,j] of DANCE_BONES) at(j,R.p66[i]); for(const [i,j,l] of [[24,16,14],[46,38,36]]) R.p66[i].copy(R.p66[j]).sub(R.p66[l]).multiplyScalar(.75).add(R.p66[j]); R.q66[9].fromArray(H,a*4);
    for(const [i,j,r] of DANCE_LIMBS){ at(i,_stA); at(j,_stB); if(i===5) _stA.y=_stB.y+=.09; else if(!j) _stA.y=_stB.y-=.02; const l=_stA.distanceTo(_stB); _stM.compose(_stP.copy(_stA).add(_stB).multiplyScalar(.5),l>1e-4?_stQ.setFromUnitVectors(_stU,_stB.sub(_stA).divideScalar(l)):_stQ.set(0,0,0,1),_stS.set(r,l>1e-4?l/2+r*.7:r,r)).premultiply(g.matrixWorld); DANCE.dark.setMatrixAt(n++,_stM); } } DANCE.dark.instanceMatrix.needsUpdate=true;
}
function tvKit(){   // a studio camera on the shoulder: body, battery, handle, finder, a zoom lens with a square hood, and the red light
  const K=courtKit(), B='#1b1d22', D='#101115', M='#3b3f48', L=(z0,z1,r,c,r2=r)=>K.put(hoopTube([0,.012,z0],[0,.012,z1],r,18,r2),c); K.at(-.150,-.005,.045);
  K.put(hoopPad(.118,.185,.300,.020,0,0,0,.012,2,3),B).put(hoopPad(.112,.165,.085,.018,0,.004,-.190,.010,2,3),M).put(hoopBox(.120,.050,.006,0,-.050,.1505),D).put(hoopBox(.0035,.120,.200,-.060,.008,.010),'#50555f').put(hoopBox(.0035,.050,.070,.0605,.040,-.060),'#6f9ecb').put(hoopPad(.10,.035,.16,.012,0,-.108,-.02,.008,2,2),D);
  K.put(hoopTube([0,.150,-.105],[0,.150,.125],.014,10),M).put(hoopTube([0,.090,-.105],[0,.150,-.105],.012,8),M).put(hoopTube([0,.090,.125],[0,.150,.125],.012,8),M); K.put(hoopPad(.075,.062,.130,.014,.105,.062,.150,.008,2,2),D).put(hoopTube([.105,.062,.085],[.105,.062,.020],.030,12,.034),D).put(hoopTube([.03,.075,.150],[.105,.075,.150],.012,8),M);
  L(.150,.185,.050,D); L(.185,.330,.054,M,.058); L(.330,.345,.061,'#c9a13a'); K.put(hoopPad(.165,.130,.075,.016,0,.012,.385,.008,2,2),D).put(hoopTube([0,.012,.4225],[0,.012,.4235],.046,18),'#15283f'); K.put(hoopPad(.045,.080,.110,.016,-.075,.004,.250,.010,2,2),D); K.put(hoopBox(.022,.014,.012,.105,.100,.205),'#ff2a1c'); return K;
}
function cheerStaff(){
  const A=CROWD.all, r=Math.random, X=CHEER, C=CROWD.C, N=MEDIA.N; for(const k of X.kinds) C[k]=[k,3,X.rows[k].row,N]; const put=(o,tempo=1)=>{ const p=crowdPerson(Object.assign({near:1.6,dim:1.42,mirror:1,scale:1,team:-1},o)); p.twin=0; p.v[14]=o.phase||0; p.v[15]=tempo; A.push(p); return p; };
  const acts=(p,c,u)=>{ p.v[6]=C[c][2]; p.v[8]=C[u][2]; p.v[7]=p.v[9]=N; p.tc=.12; p.tu=.55; p.ru=2.2; p.team=0; };
  danceStaff();
  const fox=put({x:-7.55,y:0,z:29.72,ry:Math.PI-.95,who:22,clip:'fox',stay:1,tint:'#ee6a1c',low:'#ee6a1c',head:0}); acts(fox,'fox','foxup'); fox.tc=8.9; fox.v[12]=1.06; fox.suit=true; fox.y=1.25;
  // two ball kids on the floor beside each basket, a man with a camera on the other side of it
  const K=[], T=[]; for(const e of [0,1]) for(const x of [-1.25,1.35]) K.push(put({x,y:0,z:e?29.70:-1.70,ry:(e?Math.PI:0)+(x>0?-.25:.25)*(e?-1:1),who:18,clip:'kid',stay:1,tint:'#b3152a',low:'#1b1d24',head:.5,phase:r()*20},.13+r()*.05)); K.forEach((p,i)=>{ p.face=i%2?'0|10':'0|2'; p.small=.90; });
  for(const e of [0,1]) T.push(put({x:-2.75,y:0,z:e?29.45:-1.45,ry:Math.atan2(2.75+1.5,5.5)*(e?-1:1)+(e?Math.PI:0),who:e?28:27,clip:'tv',stay:1,tint:'#23262d',low:'#2b2e36',head:0,phase:e*9},.15)); T.forEach((p,i)=>{ p.face=i?'2|22':'2|25'; });
  MEDIA.crew=[...K,...T]; const gear=mediaDraw; foxDraw(fox); gear(skelGear([[5,tvKit()]]),T);
  { const k=courtKit(); k.at(.04,-.035,.02); const g=hoopPad(.20,.34,.030,.03,0,0,0,.012,2,3); g.rotateX(.25); g.translate(0,-.12,.02); k.put(g,'#f2efe8'); gear(skelGear([[9,k]]),K); }   // a towel for the floor
  courtShade([fox].map(p=>[p.x,p.z,.75,.65,.62])); courtShade([...K,...T].map(p=>[p.x,p.z,.95,.95])); stuntMake(fox);
}

// ---------- the show in the breaks ----------
// After the first and the third quarter the mascot runs at the basket where nobody plays, jumps off a trampoline, turns over in the air through a ring of fire, the ball in his paws, and dunks it. It is a loop of pictures like
// his dances, only that it is played once, made from a few tables: where the middle of him is, how far he is turned over, where his paws and his feet are. Its clock is the time the picture of the director is on (cutShow in
// cut.js): as soon as that ends he stands in his corner again and everything is put away. Metres; s: along the run, nought under the middle of the ring, y: height. In what belongs to his body lengths are those of the skeleton.
const STUNT={fps:36,T:3.74+24/36,joy:3.74,big:1.06,bed:-2.95,fire:[-1.45,3.08,1.30],mat:.30,hop:1.13,cloth:[1.43,1.63],slam:2.735,off:3.0,down:3.38,end:-.76,pose:[],on:false};   // when he leaves the floor, is on the cloth, has the ball in the ring, lets go of it, lands; from joy on the last part goes round and round (24 pictures, as long as his tail takes to swing: PLUSH in crowd.js)
const stuntKey=(T,t)=>{ let i=0; while(i<T.length-2&&T[i+1][0]<=t) i++; const p=T[Math.max(0,i-1)], a=T[i], b=T[i+1], q=T[Math.min(T.length-1,i+2)], h=b[0]-a[0], u=clamp((t-a[0])/h,0,1), u2=u*u, u3=u2*u; return a.slice(1).map((v,k)=>{ const w=b[k+1], m=(w-p[k+1])/(b[0]-p[0])*h, n=(q[k+1]-v)/(q[0]-a[0])*h; return v*(2*u3-3*u2+1)+m*(u3-2*u2+u)+w*(3*u2-2*u3)+n*(u3-u2); }); };   // a table (the first number of a row: when), with soft ways between its rows
const STUNT_WAY=[[1.065,-5.10,6,1.045,0],[1.13,-4.72,5.2,1.11,2.2],[1.43,-3.25,4.9,1.329,-.743],[1.525,-2.97,2.0,1.03,0],[1.63,-2.70,2.036,1.46,6.2],[2.735,-.45,2.036,2.322,-4.64],[2.83,-.285,1.2,2.105,0],[2.90,-.232,.1,2.168,.45],[3.00,-.319,-1.3,2.190,-.2],[3.38,-.74,-1,1.406,-3.93],[3.485,-.77,0,1.12,0],[3.66,-.76,0,1.40,.4],[3.74,-.76,0,1.385,0]];   // the middle of him: when, s, how fast, y, how fast. In the air that is a parabola
function stuntWay(t){
  if(t<1.065) return [-5.10+6*(t-1.065),1.075-.03*Math.cos((t-.065)*8*Math.PI)]; if(t>=STUNT.joy) return [STUNT.end,1.385+.06*Math.abs(Math.sin((t-STUNT.joy)*3*Math.PI))]; let i=0; while(t>=STUNT_WAY[i+1][0]) i++; const a=STUNT_WAY[i], b=STUNT_WAY[i+1], h=b[0]-a[0], u=(t-a[0])/h, H=(p,m,q,n)=>p*(2*u*u*u-3*u*u+1)+m*h*(u*u*u-2*u*u+u)+q*(3*u*u-2*u*u*u)+n*h*(u*u*u-u*u); return [H(a[1],a[2],b[1],b[2]),H(a[3],a[4],b[3],b[4])];
}
const STUNT_TURN=[[0,.16],[1.065,.12],[1.13,.05],[1.27,-.14],[1.43,-.06],[1.525,.10],[1.63,.10],[1.72,.42],[1.82,1.10],[1.92,1.95],[2.02,2.90],[2.12,3.85],[2.22,4.72],[2.32,5.42],[2.42,5.88],[2.52,6.06],[2.62,6.08],[2.735,6.02],[2.80,5.95],[2.88,5.82],[3.0,5.96],[3.14,6.18],[3.38,6.33],[3.485,6.56],[3.66,6.23],[3.74,6.20],[4.5,6.20]];   // how far he has turned over (6.28: once round)
const STUNT_BACK=[[0,.10,0,0],[1.13,.02,-.05,0],[1.30,-.05,-.05,0],[1.43,.10,0,0],[1.525,.22,-.1,0],[1.63,-.05,-.25,0],[1.72,.15,.1,0],[1.86,.62,.80,0],[2.20,.62,.80,0],[2.34,.15,.1,0],[2.46,-.16,-.25,-.15],[2.62,-.05,-.25,-.95],[2.735,.12,-.05,-1.2],[2.88,.10,.05,-1.2],[3.0,0,0,-1.0],[3.19,.05,.1,-.5],[3.38,.15,.25,0],[3.485,.42,.35,0],[3.66,-.05,.10,0],[3.74,-.06,.26,0],[4.5,-.06,.26,0]];   // his back and his head: forwards, in the frame of his hips; how far the head is turned: at the ring he looks at the camera, and there is no room for his snout either
const STUNT_FEET=[[1.63,-.795,-.06,.15],[1.72,-.70,-.22,.14],[1.82,-.46,.08,.13],[1.92,-.30,.27,.13],[2.20,-.30,.27,.13],[2.34,-.52,-.05,.13],[2.46,-.62,-.34,.13],[2.64,-.64,-.30,.14],[2.735,-.72,.02,.14],[2.86,-.70,.34,.15],[3.0,-.76,.22,.15],[3.19,-.80,.10,.16],[3.38,-.80,.06,.17]];   // in the air, from his hips: y, forwards, to the side
const STUNT_BALL=[[0,.36,.36],[1.065,.34,.37],[1.13,.40,.37],[1.30,.50,.38],[1.43,.34,.42],[1.525,.10,.40],[1.63,.66,.42],[1.72,.62,.44],[1.82,.42,.42],[1.92,.32,.44],[2.20,.32,.44],[2.34,.62,.42],[2.46,.84,.36],[2.58,.95,.32],[2.68,.95,.36]];
const STUNT_HANDS=[[2.84,.24,.76,.1],[3.0,.24,.77,.08],[3.14,.42,.70,.10],[3.38,.50,.42,.22],[3.485,.44,.28,.30],[3.64,.44,.84,.12],[3.74,.40,.90,.08],[4.5,.40,.90,.08]];
const stuntBend=(t,S=STUNT)=>t<S.slam?0:t<S.off?.17*(1-Math.exp(-(t-S.slam)*26)*Math.cos((t-S.slam)*30)):.17*Math.exp(-(t-S.off)*5)*Math.cos((t-S.off)*24);   // how far the ring is bent down: under his weight, and swinging when he lets go
const stuntSink=(t,[a,b]=STUNT.cloth)=>t>a&&t<b?.24*Math.sin((t-a)/(b-a)*Math.PI)**1.3:t>=b&&t<b+.8?-.045*Math.exp(-(t-b)*5)*Math.sin((t-b)*38):0;   // the cloth of the trampoline
function stuntPose(o,Q,P,chain){
  const V=(x,y,z)=>new THREE.Vector3(x,y,z), S=STUNT, K=1/S.big, X=V(1,0,0), q=new THREE.Quaternion(), e=new THREE.Euler(), t=o.f/S.fps, set=(j,x,y,z)=>Q[j].setFromEuler(e.set(x,y,z,'YXZ')), ramp=(a,b)=>smooth(clamp((t-a)/(b-a),0,1)), [c0,c1]=S.cloth;
  const [s,y]=stuntWay(t), A=stuntKey(STUNT_TURN,t)[0], ca=Math.cos(A), sa=Math.sin(A), up=.127, hip=V(0,y-up*ca,s-up*sa), into=(x,yy,ss)=>{ const a=yy-hip.y, b=ss-hip.z; return V(x*K,(a*ca+b*sa)*K,(b*ca-a*sa)*K); }, [bend,nod,look]=stuntKey(STUNT_BACK,t), run=t<S.hop?Math.sin((t-.065)*4*Math.PI):0;   // into: a place in the hall as his body sees it, from his hips
  for(let j=0;j<22;j++) Q[j].set(0,0,0,1); P[0].set(0,0,0); set(0,0,.16*run,0); for(let j=14;j<22;j++) Q[j].copy(Q[0]); chain(); for(const [j,a] of [[1,.4],[2,.75],[3,1],[4,.8]]) set(j,bend*a,-.20*run*a,0); for(let j=6;j<14;j++) Q[j].copy(Q[3]); set(5,nod,look,0); chain();
  // the feet: a step every quarter of a second on the floor, then the cloth, the air, the mat
  const bed=.42-stuntSink(t), F=[];
  for(const d of [1,-1]){ const L=stuntKey(STUNT_FEET,t), free=V(d*L[2],L[0],L[1]), b=d>0?14:18; let to=free, flat=0;
    if(t<c1+.02){ const n=d>0?3:4, k=Math.min(n,2*Math.floor((t/.25-(d>0?1:0))/2)+(d>0?1:0)), last=k===n, t0=k*.25+.13, t1=last?c0:t0+.37, s0=-11.1+1.5*k, s1=last?S.bed:s0+3, p=clamp((t-t0)/(t1-t0),0,1), lift=p>0&&p<1?Math.sin(Math.PI*Math.pow(p,.8)):0, k2=last?smooth(p):0;   // k: his step number k, from nought; the fourth of the one foot and the fifth of the other are the last
      const g=into((.10+.07*k2)*d,k2*bed+(last?.22:.46)*lift+.072,s0+(s1-s0)*smooth(p)), w=ramp(c1-.02,c1+.02); flat=(1-smooth(clamp(lift*2,0,1)))*(1-w); to=g.lerp(free,w); }
    else if(t>S.down-.04){ const w=ramp(S.down-.04,S.down); to=free.lerp(into(d*.20,S.mat+.072-.05*ramp(S.down-.02,S.down+.06)+Math.max(0,y-1.392),S.end+.02+.03*d),w); flat=w; }
    skelReach(Q,P,chain,b,to,V(d*.16,.25,1),b+3); q.setFromAxisAngle(X,-A); e.set(0,d*.22,0); const f=new THREE.Quaternion().setFromEuler(e).premultiply(q), tip=q.clone().setFromAxisAngle(X,.35); for(const j of [b+2,b+3]) Q[j].multiply(tip).slerp(f,flat); chain(); }
  // the paws: on both sides of the ball, then on the ring, then up in the air
  const B=stuntKey(STUNT_BALL,t), ball=V(-.05*run,B[0],B[1]), k=ramp(S.slam-.14,S.slam-.04), u=Math.max(0,t-S.slam+.08); if(k>0) ball.lerp(into(0,3.46-.9*u-52*u*u,-.12+.04*smooth(clamp((t-S.slam+.10)/.07,0,1))),k);
  const neck=P[7].clone().add(P[11]).multiplyScalar(.5), way=ball.clone().sub(neck).normalize(), hold=1-ramp(S.slam-.005,S.slam+.025), grip=ramp(S.slam-.005,S.slam+.025)*(1-ramp(S.off,S.off+.09)), rim=RIM.y-Math.sin(stuntBend(t))*(RIM.z+.24-BOARD.z), H=stuntKey(STUNT_HANDS,t), beat=t>S.joy?Math.sin((t-S.joy)*3*Math.PI):0, fore=[way.clone(),way.clone()];   // fore: which way his forearms point. A paw is thick: its middle lies .085 beyond the wrist
  const put=()=>{ let far=0; for(const d of [1,-1]){ const i=d>0?0:1, a=ball.clone().addScaledVector(way,-.015).add(V(d*.163,-.01,0)), g=into(d*.17,rim+.005,-.225), f=V(d*(H[0]+.05*beat*d),H[1]+.05*Math.abs(beat),H[2]), w=a.multiplyScalar(hold).addScaledVector(g,grip).addScaledVector(fore[i],-.085*(hold+grip)).addScaledVector(f,Math.max(0,1-hold-grip)); F[i]=w; far=Math.max(far,w.distanceTo(P[d>0?7:11])-.512); } return far; };
  const arms=()=>{ for(const d of [1,-1]){ const b=d>0?7:11; skelReach(Q,P,chain,b,F[d>0?0:1],V(d,-.45,-.25).lerp(V(d*.9,-1,-.2),hold),b+2); fore[d>0?0:1].copy(P[b+2]).sub(P[b+1]).normalize(); } };
  let far=0; for(let n=0;n<3;n++){ far=put(); if(hold>.99) for(let i=0;i<3&&far>.0005;i++){ ball.addScaledVector(way,-far*1.1); far=put(); } if(grip>.01) for(let i=0;i<4&&far>.001;i++){ const c=F[0].clone().add(F[1]).multiplyScalar(.5).sub(neck).normalize().multiplyScalar(far*grip*S.big); hip.y+=c.y*ca-c.z*sa; hip.z+=c.y*sa+c.z*ca; far=put(); } arms(); }   // the ball is never further away than his arms are long, and he hangs on them
  const R=new THREE.Quaternion().setFromAxisAngle(X,A), T=hip.clone().multiplyScalar(K); for(let j=0;j<22;j++){ Q[j].premultiply(R); P[j].applyQuaternion(R).add(T); }
  o.far=far; const c=ball.applyQuaternion(R).multiplyScalar(S.big).add(hip); const at=S.pose[o.f]=new Float32Array(72); for(let j=0;j<22;j++) at.set([P[j].x*S.big,P[j].y*S.big,P[j].z*S.big],j*3); at.set([c.x,c.y,c.z],66); { const h=V(0,.62,.02).applyQuaternion(Q[5]).multiplyScalar(S.big); at.set([at[15]+h.x,at[16]+h.y,at[17]+h.z],69); }   // for his shadow, the ball and the camera: all joints, the ball, the tips of his flames
}
function stuntPoses(){ const L=[]; for(let f=0;f<=Math.round(STUNT.T*STUNT.fps);f++) L.push({f,from:0,make:stuntPose,rest:true}); STUNT.first=L[0]; STUNT.N=L.length; return L; }
function stuntMake(fox){   // the trampoline, the mat under the basket, the ring of fire, the ball: as the mascot sees them, z the way he runs, nought under the ring of the basket
  const S=STUNT, root=S.root=new THREE.Group(), L=[], put=(c,r,m,...g)=>{ for(const o of g) L.push([o,c,r,m]); }, red='#9a182a', gold='#e0aa3e', dark='#17191f', T=(a,b,r=.022,n=10)=>hoopTube(a,b,r,n), flat=(g,y,z,a=0)=>{ g.rotateX(-Math.PI/2); if(a) g.rotateY(a); g.translate(0,y,z); return g; };
  // the mat: thick foam in red covers, a gold seam along its upper edge, the name on its sides and the sign of the side on top
  const m0=S.mat, mz=.28, mw=2.40, ml=3.0; { const g=hoopPad(mw,ml,m0,.10,0,0,0,.045,3,4); put(red,.55,0,flat(g,m0/2,mz)); for(const s of [-1,1]) put(gold,.45,.1,T([s*(mw/2-.014),m0-.030,mz-ml/2+.08],[s*(mw/2-.014),m0-.030,mz+ml/2-.08],.011,6),T([-mw/2+.08,m0-.030,mz+s*(ml/2-.014)],[mw/2-.08,m0-.030,mz+s*(ml/2-.014)],.011,6));
    for(const s of [-1,1]) for(const k of [-1,1]) L.push([hoopFace([s*(mw/2+.002),.045,mz+k*.70+s*.62],[0,0,-s*1.24],[0,.20,0],HOOP_ART.arm),'#ffffff',.6,0,SOLID_PAD]); for(const s of [-1,1]) L.push([hoopFace([-s*.95,.045,mz+s*(ml/2+.002)],[s*1.9,0,0],[0,.20,0],HOOP_ART.arm),'#ffffff',.6,0,SOLID_PAD]); for(const [g,c] of signShapes(g=>flameSign(g,0,0,1.25,'#fff6ea','#ffb93e','#5e0c16'))) L.push([flat(g,m0+.001,mz,Math.PI/2),c,.55,0]); }
  // the trampoline: a frame of tubes that rises towards the basket, springs, the cloth (its own mesh, it gives way), covers over the springs, legs with feet of rubber
  const a=.115, cy=.42, at=(x,z,y=0)=>[x,cy+z*Math.sin(a)+y*Math.cos(a),S.bed+z*Math.cos(a)-y*Math.sin(a)], bar=(p,q,r)=>T(at(...p),at(...q),r); for(const s of [-1,1]) put('#c9ced6',.34,.8,bar([s*.62,-.62],[s*.62,.62]),bar([-.62,s*.62],[.62,s*.62])); for(let i=-5;i<=5;i++) for(const s of [-1,1]) put('#aeb4bd',.4,.7,bar([i*.09,s*.47],[i*.09,s*.61],.0065),bar([s*.47,i*.09],[s*.61,i*.09],.0065));
  for(const s of [-1,1]) for(const side of [0,1]){ const g=hoopPad(side?.17:1.36,side?1.04:.17,.045,.03,0,0,0,.018,2,3); g.rotateX(-Math.PI/2); g.translate(side?s*.595:0,.032,side?0:s*.595); g.rotateX(-a); g.translate(0,cy,S.bed); put(red,.55,0,g); put(gold,.45,.1,side?bar([s*.512,-.51,.052],[s*.512,.51,.052],.006):bar([-.52,s*.512,.052],[.52,s*.512,.052],.006)); }
  for(const s of [-1,1]) for(const z of [-.58,.58]){ const p=at(s*.60,z), q=[s*.68,.02,p[2]+(z>0?.10:-.06)]; put('#c9ced6',.34,.8,T(p,q,.020)); put(dark,.8,0,T([q[0],0,q[2]],[q[0],.05,q[2]],.032,12)); } for(const z of [-.58,.58]) put('#c9ced6',.34,.8,T([-.66,.12,at(0,z)[2]+(z>0?.08:-.04)],[.66,.12,at(0,z)[2]+(z>0?.08:-.04)],.014));
  // the ring of fire: a black pipe with nozzles on a stand of steel, narrow, so that it hides nothing of him
  const [fz,fy,fr]=S.fire; { const g=new THREE.TorusGeometry(fr,.024,10,60); g.translate(0,fy,fz); put(dark,.45,.6,g); for(let i=0;i<36;i++){ const w=(i+.5)/36*Math.PI*2, c=Math.cos(w), n=Math.sin(w); put('#c9a13a',.35,.9,T([c*(fr-.034),fy+n*(fr-.034),fz],[c*(fr+.040),fy+n*(fr+.040),fz],.009,6)); }
    const lx=.66, ly=fy-Math.sqrt(fr*fr-lx*lx); for(const s of [-1,1]){ const x=s*lx; put('#24272f',.45,.6,T([x,0,fz],[x,ly,fz],.030,14),T([x,.50,fz],[x,.03,fz-.40],.016),T([x,.50,fz],[x,.03,fz+.20],.016)); put(dark,.7,.2,hoopBox(.16,.030,.80,x,.015,fz-.10)); put(gold,.45,.2,T([x,.98,fz],[x,1.03,fz],.034,14)); put('#c4202f',.45,.2,T([x,1.07,fz],[x,1.12,fz],.034,14)); } for(const y of [.50,1.30]) put('#24272f',.45,.6,T([-lx,y,fz],[lx,y,fz],.020)); }
  const body=new THREE.Mesh(solidGeo(L),solidMat()); body.castShadow=true; root.add(body);
  { const n=13, P=[], I=[]; for(let j=0;j<n;j++) for(let i=0;i<n;i++) P.push(...at((i/(n-1)*2-1)*.47,(j/(n-1)*2-1)*.47)); for(let j=0;j<n-1;j++) for(let i=0;i<n-1;i++){ const o=j*n+i; I.push(o,o+n,o+1,o+1,o+n,o+n+1); } const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(n*n*2),2)); g.setIndex(I); g.computeVertexNormals(); const c=S.cloth3=new THREE.Mesh(solidGeo([[g,'#1c1e25',.62,.05]]),solidMat()); c.castShadow=true; c.frustumCulled=false; root.add(c); c.rest=c.geometry.attributes.position.array.slice(); c.k=Float32Array.from({length:n*n},(_,o)=>{ const u=o%n/(n-1)*2-1, v=Math.floor(o/n)/(n-1)*2-1; return (1-u*u)*(1-v*v); }); }
  S.ball3=new THREE.Mesh(ballMesh.geometry,ballMesh.material); S.ball3.castShadow=true; root.add(S.ball3);
  // his shadow: a body of balls that only the lamp sees
  { const m=S.dark=new THREE.InstancedMesh(new THREE.SphereGeometry(1,10,8),new THREE.MeshBasicMaterial(),13); m.castShadow=true; m.frustumCulled=false; root.add(m); }
  S.shade=[]; const blob=(w,l,k,z)=>{ courtShade([]); const m=new THREE.Mesh(new THREE.PlaneGeometry(w,l),new THREE.MeshBasicMaterial({map:_shadeTex,color:0x000000,transparent:true,opacity:k,depthWrite:false})); m.rotation.x=-Math.PI/2; m.position.set(0,.014,z); m.layers.set(L_MAIN); m.renderOrder=1; root.add(m); return m; }; blob(mw+.5,ml+.5,.60,mz); blob(1.75,1.75,.55,S.bed); blob(1.9,1.1,.45,fz-.1);
  stuntFire(root); gfxCasters(root); S.dark.layers.set(L_CAST); root.visible=false; scene.add(root); S.fox=fox;
}
function stuntFire(root){   // the flames on the ring: each is born on the pipe, shoots up and goes out, again and again
  const S=STUNT, [z,y,r]=S.fire, n=300, A=new Float32Array(n*4), R=Math.random; for(let i=0;i<n;i++) A.set([(i+R())/n*Math.PI*2,R(),R(),R()],i*4); const g=new THREE.InstancedBufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3)); g.setIndex([0,1,2,0,2,3]); g.setAttribute('aA',new THREE.InstancedBufferAttribute(A,4)); g.instanceCount=n;
  const m=new THREE.ShaderMaterial({uniforms:S.U={uT:{value:0},uOn:{value:1},uRing:{value:new THREE.Vector3(r,y,z)}},transparent:true,depthWrite:false,toneMapped:false,side:THREE.DoubleSide,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,
    vertexShader:`attribute vec4 aA; uniform float uT,uOn; uniform vec3 uRing; varying vec2 vQ; varying vec4 vC;
    void main(){ vec2 c=position.xy; vQ=c; float life=.30+.22*aA.z, q=uT/life+aA.y, a=fract(q), s=fract(sin(floor(q)*17.3+aA.w*91.)*4375.5), w=aA.x+(s-.5)*.10, h=(.30+.34*s)*uOn; vec2 d=vec2(cos(w),sin(w));
      vec4 P=modelMatrix*vec4(d.x*(uRing.x+.04*a)+sin(a*7.+aA.w*6.)*.03,uRing.y+d.y*uRing.x+h*(1.-pow(1.-a,1.7)),uRing.z+(aA.z-.5)*.12*a,1.); float k=mix(.085,.175,a)*(1.-.6*a*a)*uOn; vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
      vec3 col=mix(vec3(1.,.90,.55),mix(vec3(1.,.46,.07),vec3(.75,.12,.02),smoothstep(.45,1.,a)),smoothstep(.02,.40,a)); P.xyz+=R*c.x*k+vec3(0.,1.,0.)*c.y*k*1.75; vC=vec4(col*(1.-a)*.72,.14*(1.-a)); gl_Position=projectionMatrix*viewMatrix*P; }`,
    fragmentShader:`varying vec2 vQ; varying vec4 vC; void main(){ float d=dot(vQ,vQ); if(d>1.) discard; d=1.-d; gl_FragColor=vC*d*d; }`}), o=new THREE.Mesh(g,m); o.frustumCulled=false; o.renderOrder=6; o.layers.set(L_MAIN); root.add(o);
}
const stuntTurn=(t,S=STUNT)=>-.98*smooth(clamp((t-S.off-.02)/(S.down-S.off),0,1));   // he turns to the camera as he falls: it stands on his right
function stuntAt(t,j,o){   // where joint j of him is (22: the ball, 23: the tips of his flames), as the trampoline sees it
  const S=STUNT, f=clamp(t*S.fps,0,S.N-1.001), i=Math.floor(f), k=f-i, a=S.pose[i], b=S.pose[i+1], x=a[j*3]+(b[j*3]-a[j*3])*k, y=a[j*3+1]+(b[j*3+1]-a[j*3+1])*k, z=a[j*3+2]+(b[j*3+2]-a[j*3+2])*k, w=stuntTurn(t); if(!w||j===22) return o.set(x,y,z); const c=stuntWay(t)[0], C=Math.cos(w), N=Math.sin(w); return o.set(x*C+(z-c)*N,y,c+(z-c)*C-x*N);
}
const STUNT_LIMBS=[[0,3,.19],[5,23,.17],[7,8,.085],[8,9,.09],[11,12,.085],[12,13,.09],[14,15,.10],[15,16,.09],[18,19,.10],[19,20,.09],[16,17,.09],[20,21,.09],[5,5,.27]];
function stuntBall(t,o){   // out of his paws it goes through the net, jumps on the mat and rolls a little
  const u=t-STUNT.slam-.02; if(u<0) return stuntAt(t,22,o); let y=3.02-4.6*u; if(u>.10){ let w=u-.10, p=2.56, q=-3.4; for(let i=0;i<5;i++){ const hit=(q+Math.sqrt(q*q+19.62*(p-.42)))/9.81; if(w<hit) break; w-=hit; q=(9.81*hit-q)*.42; p=.42; } y=Math.max(.42,p+q*w-4.905*w*w); }
  return o.set(-.40*Math.max(0,Math.min(u,2.2)-.4),y,-.08+.12*Math.min(1,u*2));
}
const STUNT_CAM=[[0,-3.95,.85,1.45,-11,1.10,25],[.55,-3.93,.85,1.47,-8.1,1.14,29],[1.10,-3.90,.85,1.50,-4.9,1.35,38],[1.60,-3.85,.86,1.55,-2.75,2.05,45],[2.10,-3.80,.88,1.62,-1.50,2.85,45],[2.50,-3.76,.90,1.68,-.90,2.95,43],[2.80,-3.72,.92,1.72,-.55,2.62,40],[3.10,-3.70,.94,1.75,-.45,2.28,40],[3.45,-3.66,.96,1.78,-.58,1.84,39],[3.85,-3.62,.98,1.80,-.72,1.74,38],[5.5,-3.40,1.05,1.65,-.76,1.74,36]];   // the camera under the basket, on his right: when, its place (x, y, s), what it looks at (s, y), how wide
function stuntCam(u,side){   // place, width, target. cutCam follows a target softly, so it is told where that will be: the picture then is where it is meant to be
  const k=side?1:-1, z=side?28-RIM.z:RIM.z, a=stuntKey(STUNT_CAM,u), b=stuntKey(STUNT_CAM,u+.02), at=(i,lag)=>a[i]+(b[i]-a[i])/.02*lag; return {x:k*a[0],y:a[1],z:z+k*a[2],fov:a[5],at:{x:0,y:at(4,.245),z:z+k*at(3,1/7)}};
}
function stuntStep(dt){   // from crowdUpdate, before the people are drawn. Tells where he is while it lasts: everybody looks at him
  const S=STUNT, p=S.fox, on=typeof CUT!=='undefined'&&CUT.on&&CUT.S&&CUT.S.stunt; if(!p) return null; const v=p.v;
  if(!on){ if(S.on){ S.on=false; S.root.visible=false; v.set(S.was); p.tc=8.9; p.x=v[0]; p.y=1.25; p.z=v[2]; const H=HOOPM[S.side]; if(H) H.net.sleep=0; } return null; }
  let t=CUT.u; if(!S.on){ S.on=true; S.was=v.slice(); S.side=game.flip?0:1; S.t=-1; S.root.position.set(0,0,S.side?28-RIM.z:RIM.z); S.root.rotation.y=S.side?0:Math.PI; S.root.updateMatrixWorld(true); S.root.visible=true; p.tc=99; } const was=S.t; S.t=t; if(t>S.T) t=S.joy+(t-S.joy)%(S.T-S.joy);
  const k=S.side?1:-1, w=stuntTurn(t), c=stuntWay(t), ry=S.side?0:Math.PI, x=-c[0]*Math.sin(w), z=c[0]-c[0]*Math.cos(w); v[0]=k*x; v[1]=0; v[2]=S.root.position.z+k*z; v[3]=ry+w; v[4]=S.first.row; v[5]=S.N; v[10]=v[11]=0; v[14]=t*S.fps; v[15]=0; p.x=0; p.y=c[1]; p.z=S.root.position.z+k*c[0];   // he turns round himself, not round the ring of the basket
  // the cloth, the ball, his shadow
  { const s=stuntSink(t), C=S.cloth3, g=C.geometry, q=g.attributes.position; if(s!==C.s){ C.s=s; for(let i=0;i<C.k.length;i++) q.array[i*3+1]=C.rest[i*3+1]-s*C.k[i]; q.needsUpdate=true; g.computeVertexNormals(); } }
  stuntBall(S.t>S.T?S.t:t,S.ball3.position); STUNT_LIMBS.forEach(([i,j,r],n)=>{ const A=stuntAt(t,i,_stA), B=stuntAt(t,j,_stB), l=A.distanceTo(B); _stM.compose(_stP.copy(A).add(B).multiplyScalar(.5),l>1e-4?_stQ.setFromUnitVectors(_stU,B.sub(A).divideScalar(l)):_stQ.set(0,0,0,1),_stS.set(r,l/2+r*.7,r)); S.dark.setMatrixAt(n,_stM); }); S.dark.instanceMatrix.needsUpdate=true;
  // the basket
  const H=HOOPM[S.side], b=stuntBend(t), B=S.ball3.position, vel=_stA.copy(B); { stuntBall(S.t-.01,_stB); vel.sub(_stB).multiplyScalar(100); } hoopBend(H,S.t>S.T?0:b,0); H.net.sleep=0; _stB.set(-B.x,B.y,RIM.z-B.z); vel.set(-vel.x,vel.y,-vel.z); netStep(H.net,_stB,vel,dt,0,camera3,(renderer.domElement.height||720)*GFX.scale,b); H.net.sleep=99;   // 99: updateNet, which knows nothing of all this, leaves the net alone
  S.U.uT.value=S.t; const hit=at=>was<at&&S.t>=at&&was>=0, here=_stC.set(p.x,p.y,p.z);
  for(let i=0;i<5;i++) if(hit(i*.25+.01)) sStep(.8,here); if(hit(S.cloth[0])) sThud(.7,here); if(hit(S.cloth[1]-.03)) sHoard(.5,here); if(hit(1.70)) sndCheer('oh1',.55); if(hit(2.0)&&sndHere()) sndPlay('fire',.40,{pos:here,wet:.1}); if(hit(S.slam)){ sSlam(here); stageFire(2,1,3.4); sndCheer('cheer1',.95); } if(hit(S.down)) sHoard(.7,here); if(hit(S.joy)) sndCheer('cheer2',.7); return here;
}
const _stA=new THREE.Vector3(), _stB=new THREE.Vector3(), _stC=new THREE.Vector3(), _stP=new THREE.Vector3(), _stS=new THREE.Vector3(), _stU=new THREE.Vector3(0,1,0), _stQ=new THREE.Quaternion(), _stM=new THREE.Matrix4();

// ---------- on the stairs of the stands ----------
// Stewards stand at the foot of the stairs; sellers with a tray and people with a cup go up and down. Every place on a flight is a row and a part of a row (u): at a whole number both feet stand on the same step, and the
// picture of the walk follows from the way that was gone, so no foot slides.
const STAIR={list:[],up:.85,side:.29};   // how fast they climb (rows a second), and how far from the rail in the middle
function stairPlace(w,u){ const [x,z,ry]=bowlSegs(u*BOWL.d-.22)[w.s][1](w.t+(w.side||0)); w.ry=ry; return [x,bowlHeight(u),z]; }
function stairStaff(){
  const A=CROWD.all, C=CROWD.C, N=MEDIA.N, r=Math.random, S=bowlSegs(0), put=(s,i,u,o)=>{ const [len,,kind,side]=S[s], c=kind==='side'?5.4:4.4, w={s,t:[0,len/2-c,len/2+c,len][i],u,low:kind==='side'&&side<0?2:0}; w.u=Math.max(w.low,u); const [x,y,z]=stairPlace(w,w.u), p=crowdPerson(Object.assign({x,y,z,ry:w.ry,near:1,dim:2,stay:1,mirror:1,team:-1,scale:1},o)); p.twin=0; p.v[15]=0; w.p=p; A.push(p); return w; };
  // which side (0 near, 2 and 6 the ends, 4 far), which of its four flights
  for(const [s,i] of [[4,0],[4,1],[4,2],[4,3],[2,1],[2,2],[6,1],[6,2]]){ const w=put(s,i,0,{who:27,clip:'guard',tint:'#1d2536',low:'#1b1c21',head:.5}); w.p.v[14]=r()*N; w.p.v[15]=.10+r()*.04; w.p.v[3]+=(r()-.5)*.5; }
  const go=(s,i,u,sell,o)=>{ const w=put(s,i,u,Object.assign({clip:sell?'tray':'stair',head:0},o)), v=w.p.v, a=C[sell?'trayUp':'stairUp'], b=C[sell?'trayDown':'stairDown']; v[6]=a[2]; v[8]=b[2]; v[7]=v[9]=N; Object.assign(w,{sell,side:sell?STAIR.side:-STAIR.side,low:w.low+1,dir:r()<.5?-1:1,to:w.u,wait:r()*5,v:0,turn:0,yaw:0,f:r()*N}); STAIR.list.push(w); return w.p; };
  const sellers=[[4,1,5],[4,2,8],[2,2,4],[6,1,6],[0,1,4]].map(([s,i,u])=>go(s,i,u,1,{who:24,tint:'#f4b81f',low:'#1b1c21'})), red=['#a3182a','#e9e6e0','#22304e','#b01e30','#4a6fa0','#17181c'];
  [[4,2,4],[4,1,9],[4,3,6],[2,1,7],[2,2,9],[6,2,5],[6,1,3],[0,2,6]].forEach(([s,i,u],k)=>go(s,i,u,0,{who:k%2?30:26,tint:red[k%6]}));
  { const c=courtKit(); c.at(.075,.045,.335); c.put(new THREE.CylinderGeometry(.043,.031,.14,10,1,true),'#c4202f').put(hoopTube([0,.055,0],[0,.075,0],.046,10),'#f4f5f8').put(hoopTube([.008,.07,0],[.022,.16,.01],.005,4),'#e8e9ee'); mediaDraw(skelGear([[3,c]]),STAIR.list.filter(w=>!w.sell).map(w=>w.p),null,L_STANDS); }   // a cup
  // the tray hangs from the neck: popcorn, cups with a straw, a napkin holder
  const K=courtKit(), B=courtKit(); K.at(0,.045,.315); K.put(hoopBox(.54,.018,.30,0,-.045,0),'#8c1424').put(hoopBox(.54,.085,.014,0,-.010,.150),'#c4202f').put(hoopBox(.54,.085,.014,0,-.010,-.150),'#8c1424'); for(const s of [-1,1]) K.put(hoopBox(.014,.085,.30,s*.270,-.010,0),'#a81a2b'); for(let i=0;i<5;i++) for(const z of [-.07,.06]){ const x=(i-2)*.100; if((i+(z>0?1:0))%3){ K.put(hoopBox(.075,.13,.075,x,.025,z),i%2?'#d2202f':'#f6f1e6').put(hoopBox(.080,.032,.080,x,.105,z),'#f8dd8c'); } else K.put(hoopTube([x,-.035,z],[x,.095,z],.030,8,.038),'#f2f4f7').put(hoopTube([x,.09,z],[x+.01,.17,z],.006,4),'#e02a3a'); }
  for(const s of [-1,1]) B.at(0,0,0).put(hoopTube([s*.25,-.135,.32],[s*.105,.31,.075],.010,5),'#17181c'); mediaDraw(skelGear([[1,K],[3,B]]),sellers,null,L_STANDS);
}
function stairStep(dt){   // from crowdUpdate, before the people are drawn
  const N=MEDIA.N, top=BOWL.rows-1; for(const w of STAIR.list){ const p=w.p, v=p.v, left=w.to-w.u; let go=0;
    if(w.wait>0){ w.wait-=dt; w.f=(w.f+dt*2.2)%N; v[14]=w.f; if(w.wait<=0){ w.v=0; if(w.u<=w.low) w.dir=1; else if(w.u>=top) w.dir=-1; const n=w.sell?2+Math.floor(Math.random()*3):4+Math.floor(Math.random()*6); w.to=clamp(w.u+w.dir*n,w.low,top); w.turn=0; } }
    else { const l=Math.abs(left); w.v=Math.min(STAIR.up,w.v+dt*1.6,Math.sqrt(2*1.1*l)+.05); const d=Math.min(l,w.v*dt); w.u+=Math.sign(left)*d; if(l-d<1e-4){ w.u=w.to; w.wait=w.sell?3.5+Math.random()*6:w.u>=top?6+Math.random()*8:1.5+Math.random()*3; w.turn=w.sell?(Math.random()<.5?-1:1)*1.25:(w.u>=top?0:(Math.random()-.5)*1.2); if(w.u>=top||w.u<=w.low) w.dir=-w.dir; w.f=0; } else go=1; const q=w.dir>0?w.u:-w.u; v[14]=(q-Math.floor(q))*N; }
    const k=1-Math.exp(-dt*7), way=w.wait>0?w.turn:w.dir>0?Math.PI:0; w.yaw+=(way-w.yaw)*k; const A=go&&w.dir>0?1:0, B=go&&w.dir<0?1:0; v[10]+=(A-v[10])*k; v[11]+=(B-v[11])*k; const [x,y,z]=stairPlace(w,w.u); v[0]=p.x=x; v[1]=y; p.y=y+.7; v[2]=p.z=z; v[3]=w.ry+w.yaw; }
}

// ---------- what the substitutes have with them ----------
function benchGear([towels,boards]){
  { const k=sneakKit(), C=[['#b8182a','#17181d','#e9e6df','#b8182a','#c08a2c'],['#1c49b4','#17181d','#e9e6df','#1c49b4','#8fa6c8']], L=CROWD.all.filter(p=>p.team>=0&&p.who<5&&!p.coach&&!p.suit), F=[...MEDIA.list,...MEDIA.crew]; mediaDraw(skelGear([[16,k],[20,k]]),[...L,...F],p=>{ const i=L.indexOf(p); return mediaLin(i<0?p.who===18?'#b8182a':['#17181d','#3a3029','#23262e','#5b5f68'][F.indexOf(p)%4]:C[p.team][i%5]); }).own=true; }
  const F=[[-1,-.3],[-.72,.9],[-.42,.35],[-.12,1.1],[.2,.45],[.5,1.15],[.78,.5],[1,-.3]], n=F.length, strip=(L,c,lift=0,ao)=>{ const p=[], x=[]; for(const [a,w,m] of L) for(const [k,h] of F) for(let i=0;i<3;i++) p.push(a[i]+w[i]*k+m[i]*(h*.0125+lift)); for(let i=0;i<L.length-1;i++) for(let k=0;k<n-1;k++){ const o=i*n+k; x.push(o,o+1,o+n+1,o,o+n+1,o+n); } const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(p,3)); g.setIndex(x); g.computeVertexNormals(); return [g,c,ao||((y,i)=>.62+.38*clamp((F[i%n][1]+.3)/1.3,0,1))]; };
  // a towel: round the back of the neck, over both shoulders and down the chest, in soft folds; the stripes near its ends take the colour of the team
  const K=courtKit(); K.at(0,-1.148,.029); for(const s of [1,-1]){ const P=[[0,1.512,-.104],[.064,1.505,-.086],[.104,1.488,-.026],[.112,1.455,.064],[.110,1.372,.138],[.112,1.255,.172],[.118,1.120,.186],[.122,1.010,.184]], W=[[0,.045,.012],[.012,.045,.010],[.040,.022,-.012],[.054,.006,-.014],[.056,0,-.010],[.058,0,-.010],[.060,0,-.010],[.061,0,-.010]], N=[[0,.3,-1],[.55,.5,-.7],[.7,.75,-.1],[.45,.75,.5],[.2,.35,.9],[.12,.1,1],[.1,0,1],[.1,0,1]], at=i=>[P[i].map((v,k)=>k?v:v*s),W[i].map((v,k)=>k?v*s:v),N[i].map((v,k)=>k?v:v*s)], mid=f=>{ const a=at(6), b=at(7); return [0,1,2].map(q=>a[q].map((v,k)=>v+(b[q][k]-v)*f)); };
    K.put(...strip(P.map((_,i)=>at(i)),'#e4e1da')); for(const f of [.30,.56]) K.put(...strip([mid(f),mid(f+.13)],'#ffffff',.003,3)); }
  mediaDraw(skelGear([[3,K]]),towels,p=>mediaLin(BENCH.cols[p.team][0],1.5)).own=true;   // own: a man who is seen as himself (sitter.js) has shoes and a towel already
  // a white board with half a court on it, on the left thigh of an assistant
  const B=courtKit(); B.at(-.055,-.27,.105); B.put(hoopPad(.235,.33,.010,.012,0,0,0,.003,1,2),'#23262d').put(hoopBox(.212,.300,.002,0,-.004,.006),'#f6f7f8').put(hoopPad(.10,.022,.012,.006,0,.152,.008,.003,1,2),'#aab0ba'); for(const [w,h,x,y] of [[.19,.004,0,-.145],[.19,.004,0,.125],[.004,.27,-.095,-.01],[.004,.27,.095,-.01],[.004,.10,-.034,-.095],[.004,.10,.034,-.095],[.072,.004,0,-.045]]) B.put(hoopBox(w,h,.002,x,y,.0075),'#3b4a66'); for(const [x,y,c] of [[.05,.02,'#c4202f'],[-.06,.05,'#c4202f'],[.0,-.02,'#1f4fa8']]){ const g=new THREE.TorusGeometry(.011,.0028,4,10); g.translate(x,y,.0078); B.put(g,c); }
  mediaDraw(skelGear([[14,B]]),boards); BENCH.board=[14,B.make()];   // the same board for the full person who sits there when a camera comes close (subMake in crowd.js)
}
// The referees' clothes, put right once, before anybody wears them: seen from further away, in fewer triangles, skin came through the shoulders of the shirt and the trousers through its tail. Skin under cloth steps back from
// the eye (aCut in human.js), the trousers are slimmer where the shirt hangs over them, and the tail of the shirt moves with the cloth below it. The staff at the benches wear the same shirts (dressedAs).
function seamMend(g){   // the light lists were made without a look at the picture on the cloth: some of their triangles reach from one piece of it to another and showed a strip of everything in between. The odd corner moves to the nearest one of the same piece
  const p=g.attributes.position, u=g.attributes.uv, f=u.normalized?1/65535:1, D=(a,b)=>Math.hypot(p.getX(a)-p.getX(b),p.getY(a)-p.getY(b),p.getZ(a)-p.getZ(b)), U=(a,b)=>Math.hypot(u.getX(a)-u.getX(b),u.getY(a)-u.getY(b))*f;
  for(const q of (g.lod||[]).slice(1)){ const I=q.index.array, n=I.length/3, R=new Float32Array(n), E=new Float32Array(n); for(let t=0;t<n;t++){ const a=I[t*3], b=I[t*3+1], c=I[t*3+2]; E[t]=Math.max(U(a,b),U(b,c),U(a,c)); R[t]=E[t]/Math.max(.004,D(a,b),D(b,c),D(a,c)); } const mid=Float32Array.from(R).sort()[n>>1];
    for(let t=0;t<n;t++) if(R[t]>mid*3&&E[t]>.045){ const T=[I[t*3],I[t*3+1],I[t*3+2]], L=[U(T[1],T[2]),U(T[0],T[2]),U(T[0],T[1])], o=L.indexOf(Math.min(...L)), a=T[(o+1)%3], b=T[(o+2)%3]; let k=-1, d=.06; for(let v=0;v<p.count;v++){ const e=D(v,T[o]); if(e<d&&U(v,a)<mid*2*D(v,a)+.012&&U(v,b)<mid*2*D(v,b)+.012){ d=e; k=v; } } if(k>=0) I[t*3+o]=k; }
    q.index.needsUpdate=true; }
}
function refCloth(){
  for(const k of ['coach0','coach1','ref0','ref1']){ const g=HUM.ch[k].geo.suit; seamMend(g); if(k[0]==='c'&&g.lod){ const p=g.attributes.position, I=g.lod[1].index.array, L=[...g.lod[2].index.array], on=v=>Math.abs(p.getX(v))<.052&&p.getY(v)>.49&&p.getY(v)<.70&&p.getZ(v)>.02; for(let t=0;t<I.length;t+=3) if(on(I[t])&&on(I[t+1])&&on(I[t+2])) L.push(I[t],I[t+1],I[t+2]); g.lod[2].setIndex(L); } }   // where the jacket is buttoned the lightest list had a hole: there it takes the triangles of the middle one
  const near=(A,L,cell)=>{ const M=new Map(), k=(x,y,z)=>(Math.floor(x/cell)+99)*4e4+(Math.floor(y/cell)+99)*200+Math.floor(z/cell)+99; for(const i of L){ const q=k(A.getX(i),A.getY(i),A.getZ(i)); if(M.has(q)) M.get(q).push(i); else M.set(q,[i]); }
    return (x,y,z)=>{ let b=-1, d=cell*cell; for(let i=-1;i<2;i++) for(let j=-1;j<2;j++) for(let l=-1;l<2;l++) for(const e of M.get(k(x+i*cell,y+j*cell,z+l*cell))||[]){ const X=A.getX(e)-x, Y=A.getY(e)-y, Z=A.getZ(e)-z, f=X*X+Y*Y+Z*Z; if(f<d){ d=f; b=e; } } return [b,Math.sqrt(d)]; }; };
  for(const key of ['ref0','ref1']){ const G=HUM.ch[key].geo, S=G.suit, B=G.body, a=S.attributes, p=a.position, n=a.normal, I=S.index.array, N=p.count, same=new Map(), id=new Int32Array(N), up=Int32Array.from({length:N},(_,i)=>i), root=i=>{ while(up[i]!==i) i=up[i]=up[up[i]]; return i; }, E=new Map();
    for(let i=0;i<N;i++){ const k=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v*5000)).join(); if(!same.has(k)) same.set(k,i); id[i]=same.get(k); } for(let t=0;t<I.length;t+=3) for(let j=0;j<3;j++){ const x=id[I[t+j]], y=id[I[t+(j+1)%3]], k=x<y?x*N+y:y*N+x; up[root(x)]=root(y); E.set(k,(E.get(k)||0)+1); }
    const low=new Set(); for(let i=0;i<N;i++) if(p.getY(i)<.40) low.add(root(id[i])); const shirt=[], legs=[], rim=[]; for(let i=0;i<N;i++) (low.has(root(id[i]))?legs:shirt).push(i); for(const [k,c] of E) if(c===1) for(const i of [Math.floor(k/N),k%N]){ const y=p.getY(i); if(low.has(root(i))?y<.10:y>.58) rim.push(i); }   // rim: collar, sleeves and the ends of the trousers. Elsewhere one piece of cloth covers the edge of the other
    const all=near(p,[...shirt,...legs],.036), edge=near(p,rim,.036), P=B.attributes.position, cut=B.attributes.aCut; for(let i=0;i<P.count;i++){ const x=P.getX(i), y=P.getY(i), z=P.getZ(i); if(y>.90) continue; const [q]=all(x,y,z); if(q<0||(x-p.getX(q))*n.getX(q)+(y-p.getY(q))*n.getY(q)+(z-p.getZ(q))*n.getZ(q)>.5) continue; const [e,d]=edge(x,y,z); cut.array[i]=255*(e<0?1:smooth(clamp((d-.008)/.020,0,1))); } cut.needsUpdate=true;
    const J=a.skinIndex, W=a.skinWeight, L=near(p,legs.filter(i=>p.getY(i)>.50),.036), w=new Float32Array(BN.MAX); for(const i of shirt){ const y=p.getY(i), t=.85*smooth(clamp((.625-y)/.06,0,1)); if(t<=0) continue; const [q]=L(p.getX(i),y,p.getZ(i)); if(q<0) continue; w.fill(0); for(let e=0;e<4;e++){ w[J.array[i*4+e]]+=W.array[i*4+e]*(1-t); w[J.array[q*4+e]]+=W.array[q*4+e]*t; } const o=[...w.keys()].filter(b=>w[b]>0).sort((b,c)=>w[c]-w[b]).slice(0,4), m=o.reduce((b,c)=>b+w[c],0); let left=255; o.forEach((b,e)=>{ const v=e===o.length-1?left:Math.min(left,Math.round(w[b]/m*255)); J.array[i*4+e]=b; W.array[i*4+e]=v; left-=v; }); for(let e=o.length;e<4;e++){ J.array[i*4+e]=0; W.array[i*4+e]=0; } } J.needsUpdate=W.needsUpdate=true;
    for(const i of legs){ const y=p.getY(i), k=.011/127*smooth(clamp((y-.532)/.022,0,1)); if(k>0) p.setXYZ(i,p.getX(i)-n.getX(i)*k,y,p.getZ(i)-n.getZ(i)*k); } p.needsUpdate=true; }
}
// Somebody new: the head of H on the body of D, who wears a suit or a shirt. The clothes keep the shape they have on D and hang on the bones of H; below the collar the skin has the shape of D as well, so that nothing shows
// through. Everybody has the same net of skin, only the lists of its triangles differ (what is under cloth is left out).
function dressedAs(H,D){   // the parts of him that are not those of H
  const M=H.B.inv.map((m,i)=>m.clone().invert().multiply(D.B.inv[i]).elements), B=H.geo.body.attributes, P=B.position.array, Q=B.normal.data.array, geo={};
  for(const k of ['body','suit','gear']){ const g=D.geo[k], A=g.attributes, p=A.position.array, n=A.normal.data.array, j=A.skinIndex.array, w=A.skinWeight.array, full=w instanceof Uint16Array?65535:255, N=p.length/3, own=k==='body', q=new Float32Array(N*3), o=new Int8Array(N*4), ao=own?new Uint8Array(A.aAO.array):null;
    for(let i=0;i<N;i++){ const a=i*3, b=i*4, v=[0,0,0,0,0,0]; for(let e=0;e<4;e++){ const f=w[b+e]/full; if(f) for(let c=0,m=M[j[b+e]];c<3;c++){ v[c]+=f*(m[c]*p[a]+m[c+4]*p[a+1]+m[c+8]*p[a+2]+m[c+12]); v[c+3]+=f*(m[c]*n[b]+m[c+4]*n[b+1]+m[c+8]*n[b+2]); } }
      if(own&&Math.abs(P[a])<.11){ const t=smooth(clamp((P[a+1]-.870)/.027,0,1)); for(let c=0;c<3;c++){ v[c]+=(P[a+c]-v[c])*t; v[c+3]+=(Q[b+c]-v[c+3])*t; } ao[i]+=(B.aAO.array[i]-ao[i])*t; }
      const l=127/Math.max(1,Math.hypot(v[3],v[4],v[5])); for(let c=0;c<3;c++){ q[a+c]=v[c]; o[b+c]=v[c+3]*l; } }
    const pos=new THREE.BufferAttribute(q,3), nor=new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(o,4),3,0,true), L=(g.lod||[g]).map(s=>{ const e=new THREE.BufferGeometry(); for(const c in A) e.setAttribute(c,A[c]); e.setAttribute('position',pos); e.setAttribute('normal',nor); if(own){ e.setAttribute('aAO',new THREE.BufferAttribute(ao,1,true)); e.setAttribute('aFx',B.aFx); } e.setIndex(s.index); e.boundingSphere=g.boundingSphere; e.boundingBox=g.boundingBox; return e; }); if(g.lod) L[0].lod=L; geo[k]=L[0]; }
  return geo;
}
// The towel of a full person is cloth that lies on him: it is laid over the body of C point by point, moves with the skin under it and is drawn as towelling, like the bands round the wrists (gearMaterial).
function towelGeo(C,col){   // everything in heights of a person
  const P=[[0,.853,-.030],[.030,.864,-.028],[.057,.872,-.010],[.065,.866,.018],[.065,.843,.049],[.062,.806,.080],[.060,.760,.094],[.061,.705,.096],[.064,.650,.095],[.067,.598,.096]].map(a=>new THREE.Vector3(...a)), N=[[0,.45,-.9],[.25,.7,-.66],[.25,.95,-.1],[.2,.85,.5],[.15,.55,.82],[.1,.2,.97],[.08,.05,1],[.06,0,1],[.05,0,1],[.05,0,1]].map(a=>new THREE.Vector3(...a));
  const V=[], skin=[], over=[]; for(const n of ['body','kit','cloth','suit']){ const g=C.geo[n], O=n==='body'?skin:over; if(!g) continue; const A=g.attributes, p=A.position.array, m=A.normal.array, w=A.normal.data?A.normal.data.stride:3, j=A.skinIndex.array, k=A.skinWeight.array; for(let i=0;i<p.length/3;i++) if(p[i*3+1]>.56&&p[i*3+1]<.90&&Math.abs(p[i*3])<.125) { const v=[p[i*3],p[i*3+1],p[i*3+2],m[i*w]/127,m[i*w+1]/127,m[i*w+2]/127,j,k,i]; O.push(v); V.push(v); } }
  const near=(q,A=V)=>{ let b=null, d=9; for(const v of A){ const x=v[0]-q.x, y=v[1]-q.y, z=v[2]-q.z, e=x*x+y*y+z*z; if(e<d){ d=e; b=v; } } return b; }, cu=new THREE.CatmullRomCurve3(P), cn=new THREE.CatmullRomCurve3(N), t=new THREE.Vector3(), n=new THREE.Vector3(), w=new THREE.Vector3(), c=new THREE.Vector3(), M=5, white=[216,219,224], team=new THREE.Color(col), dye=[team.r*255,team.g*255,team.b*255];
  const cut=[.845,.905,.922,.938], S=[]; for(let i=0;i<=26;i++) S.push([i/26,-1]); cut.forEach((u,i)=>S.push([u-.0005,-1],[u+.0005,-1])); S.sort((a,b)=>a[0]-b[0]); for(const r of S) r[1]=r[0]>cut[0]&&r[0]<cut[1]||r[0]>cut[2]&&r[0]<cut[3]?dye:white; const L=[...S.slice(1).reverse().map(r=>[-r[0]*.94,r[1]]),...S];   // one end hangs lower than the other
  const G=L.map(([u])=>{ const a=Math.abs(u), s=u<0?-1:1; cu.getPoint(a,c); cn.getPoint(a,n).normalize(); cu.getTangent(a,t); w.crossVectors(t,n).normalize().multiplyScalar(.026+.008*Math.min(1,a*2.2)); return Array.from({length:M},(_,i)=>{ const k=(i-(M-1)/2)/((M-1)/2)*s, q=c.clone().addScaledVector(w,-k); q.x*=s; for(let z=0;z<3;z++) for(const A of [skin,over]){ if(!A.length) continue; const v=near(q,A), o=n.set(v[3],v[4],v[5]).normalize(), d=(q.x-v[0])*o.x+(q.y-v[1])*o.y+(q.z-v[2])*o.z, to=.0065; q.addScaledVector(o,d<to?to-d:a<.42&&z<1&&A===(over.length?over:skin)?(to-d)*.7:0); } return q; }); });
  for(let z=0;z<3;z++){ const Q=G.map(r=>r.map(q=>q.clone())); for(let i=1;i<G.length-1;i++) for(let k=0;k<M;k++) G[i][k].copy(Q[i][k]).multiplyScalar(2).add(Q[i-1][k]).add(Q[i+1][k]).multiplyScalar(.25); }
  const T=11, ring=T+5, pos=[], ao=[], colr=[], uv=[], si=[], sw=[], X=[], g=new THREE.BufferGeometry(), at=(r,k)=>{ const f=(k+1)/2*(M-1), i=Math.min(M-2,f|0); return c.copy(G[r][i]).lerp(G[r][i+1],f-i); };
  L.forEach(([u,k],r)=>{ const a=Math.abs(u), hem=Math.min(1,(1-a/(u<0?.94:1))*30+.12), y=at(r,-1).clone(), z=at(r,1).clone(), up=G[Math.min(G.length-1,r+1)][2].clone().sub(G[Math.max(0,r-1)][2]); n.crossVectors(z.sub(y),up).normalize(); { const v=near(G[r][2]); if(n.x*v[3]+n.y*v[4]+n.z*v[5]<0) n.negate(); }
    for(let i=0;i<ring;i++){ const top=i<T, e=top?-1+2*i/(T-1):1-2*(i-T+1)/(ring-T+1), f=Math.cos(e*8.2+u*3.1+Math.sin(u*9)*.8), h=top?hem*(.0070*Math.sqrt(Math.max(0,1-e*e*e*e*e*e))+.0030*f*(1-e*e*e*e)):-.001; at(r,e); const v=near(c); pos.push(c.x+n.x*h,c.y+n.y*h,c.z+n.z*h); ao.push(top?160+85*clamp(.5+f*.6,0,1)*(1-.35*e*e*e*e):110); colr.push(...k,252); uv.push(e,u); for(let b=0;b<4;b++){ si.push(v[6][v[8]*4+b]); sw.push(v[7][v[8]*4+b]); } }
    if(r) for(let i=0;i<ring;i++){ const a=(r-1)*ring+i, b=(r-1)*ring+(i+1)%ring; X.push(a,b,a+ring,b,b+ring,a+ring); } });
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setIndex(X); g.computeVertexNormals(); { const p=new THREE.Vector3().fromArray(pos,(27*ring+5)*3), q=near(p), m=g.attributes.normal; if(m.getX(27*ring+5)*q[3]+m.getY(27*ring+5)*q[4]+m.getZ(27*ring+5)*q[5]<0){ for(let i=0;i<X.length;i+=3) [X[i],X[i+1]]=[X[i+1],X[i]]; g.setIndex(X); g.computeVertexNormals(); } }
  { const row=[], c=[0,3,5,7,10], x=[]; for(let r=0;r<L.length;r+=4) row.push(r); if(row[row.length-1]!==L.length-1) row.push(L.length-1); for(let r=1;r<row.length;r++) for(let k=1;k<c.length;k++){ const a=row[r-1]*ring, b=row[r]*ring; x.push(a+c[k-1],a+c[k],b+c[k-1],a+c[k],b+c[k],b+c[k-1]); } g.userData.thin=x; g.userData.ring={n:ring,mid:5,up:.0055}; }   // from the stands: its upper side alone, in few steps (sitter.js)
  g.setAttribute('aAO',new THREE.Uint8BufferAttribute(ao,1,true)); g.setAttribute('aCol',new THREE.Uint8BufferAttribute(colr,4,true)); g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); g.setAttribute('skinIndex',new THREE.Uint8BufferAttribute(si,4)); g.setAttribute('skinWeight',new THREE.Uint8BufferAttribute(sw,4,true)); return g;
}

// ---------- slim mouldings and lines of light ----------
// Thinner than two points of the picture from most places. As boxes they jumped from one row of points to the next while the camera moves; here every line knows how wide a point is and never gets narrower or harder than that.
// L: [x, y, z0, z1, half the height of a brass moulding (0: none), how far above its middle a line of light runs, how strong that is]. All of them look towards the court from the far side
function railMake(L){
  const pos=[], r=[], idx=[]; for(const [x,y,z0,z1,h,g,k] of L){ const H=Math.max(h,Math.abs(g))+.075, o=pos.length/3; for(const [z,v] of [[z1,-H],[z0,-H],[z0,H],[z1,H]]){ pos.push(x,y+v,z); r.push(v,h,g,k); } idx.push(o,o+1,o+2,o,o+2,o+3); }
  const b=new THREE.BufferGeometry(); b.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); b.setAttribute('r',new THREE.Float32BufferAttribute(r,4)); b.setIndex(idx);
  const m=new THREE.Mesh(b,new THREE.ShaderMaterial({uniforms:{uKey:CROWD.U.uKey},side:THREE.DoubleSide,transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,extensions:{derivatives:true},
    vertexShader:'attribute vec4 r; varying vec4 vR; void main(){ vR=r; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader:`varying vec4 vR; uniform vec3 uKey; void main(){ float y=vR.x,h=vR.y,p=fwidth(y),t=clamp((h+p-abs(y))/(2.*p),0.,1.),a=h>0.?t*t*(3.-2.*t):0.,b=y/max(h,1e-4),e=b-.40;
      float s=mix(.50+.32*b+1.15*exp(-e*e*20.)-.30*exp(-(b+.62)*(b+.62)*26.),.68,clamp(p/max(h,1e-4)*1.7-.35,0.,1.)), d=y-vR.z, w=max(.010,p*.85);   // polished brass, half round; from far away its mean
      vec3 c=vec3(.84,.47,.105)*s*(.12+.90*uKey.r)*a+vec3(1.10,.80,.44)*vR.w*(exp(-d*d/(2.*w*w))*(.0145/w)*(1.-.6*a)+.10*exp(-abs(d)*26.));
      gl_FragColor=vec4(sqrt(min(c,vec3(1.))),a); }`}));
  return m;
}

// ---------- the armchairs behind the benches ----------
function vipChair(){   // sand leather on a dark foot: a deep seat, a back that leans, two arms, a gold line round the back
  const K=courtKit(), C='#2b2024', sh=y=>.45+.75*smooth(clamp((y-.12)/.72,0,1)), pad=(w,h,d,r,b,y,z,rx,c=C)=>{ const g=hoopPad(w,h,d,r,0,0,0,b,1,1); g.rotateX(rx); g.translate(0,y,z); K.put(g,c,sh); };
  pad(.47,.50,.12,.06,.040,.385,.015,-Math.PI/2); pad(.47,.46,.10,.09,.040,.640,-.285,-.16); pad(.49,.48,.05,.10,.012,.636,-.316,-.16,'#c79a4a'); K.put(hoopBox(.42,.05,.42,0,.300,0),'#1b1c22',.5); K.put(hoopBox(.10,.28,.30,0,.14,-.02),'#1b1c22',.4);
  for(const s of [-1,1]){ const g=hoopPad(.060,.26,.40,.03,s*.262,.42,-.03,.018,1,1); K.put(g,'#1d1619',sh); } return K.make();
}
function vipBuild(root,led){   // led: the material of the band of moving pictures
  const X=-BOWL.X-1.27, z0=BOWL.cz-(BOWL.Z-BOWL.R), L=2*(BOWL.Z-BOWL.R), put=(g,m,n)=>{ const o=new THREE.Mesh(g,m); o.layers.set(L_STANDS); if(n) o.name=n; root.add(o); return o; }, K=courtKit(), [y0,y1]=VIP.led, W=VIP.wall, zc=BOWL.cz;
  // the wall: panels of dark red cloth between slim gold posts, lighter towards the band above them; a dark rail on top
  const warm=y=>.30+.95*smooth(clamp((y-VIP.y)/(y0-VIP.y),0,1)); K.at(0,0,0); K.put(hoopBox(.06,W-VIP.y,L,X,(W+VIP.y)/2,zc),'#1a1c24',.8); const n=24; for(let i=0;i<n;i++){ const g=hoopPad(L/n-.05,y0-VIP.y-.06,.05,.03,0,0,0,.018,1,2), s=g.attributes.position; g.rotateY(Math.PI/2); g.translate(X+.05,(y0+VIP.y)/2,z0+L/n*(i+.5)); K.put(g,'#6d1826',warm); }
  K.put(hoopBox(.13,.045,L,X+.01,W+.022,zc),'#33272b',1.1); put(K.make(),standMaterial('#ffffff',{VCOL:1}));
  { const p=new THREE.PlaneGeometry(L,y1-y0), u=p.attributes.uv; for(let i=0;i<u.count;i++) u.setXY(i,u.getX(i)*L/19.2,.055+.89*u.getY(i)); p.rotateY(Math.PI/2); p.translate(X+.072,(y0+y1)/2,zc); put(p,led); }   // without the gold lines of the picture: the mouldings take their place
  const m=railMake([[X+.080,y0-.012,z0,z0+L,.026,0,0],[X+.080,y1+.012,z0,z0+L,.026,.040,1],[X+.860,VIP.y-.018,z0,z0+L,0,0,1]]); m.layers.set(L_STANDS); root.add(m);   // light: above the upper moulding, and along the edge of the step
}

// ---------- the front rows from close by ----------
// Up to the third row people are drawn as bodies as soon as they fill more than a sixth of the height of the picture, those in the armchairs, next to the benches, already at half of that: during
// the game they are bodies like the substitutes in front of them. Their pictures leave the seat at the same distance (uNearD).
const FRONT={list:[],on:[.17,.085],D:{value:new THREE.Vector2()},props:null,n:0};
function frontAdd(l,o,ups){ FRONT.list.push({l,o}); }
function frontMake(){   // once everybody has a seat
  const C=CROWD.C, P=CROWD.F.meta.people, UP=['arms_up','joy','stand_clap','fists'], L=FRONT.list; for(const f of L){ const [x,y,z,ry,w16,ph,s,dim,a,b,c,sh,d,e,g]=f.l, w=w16%16, hair=Math.floor(sh/2)/16, skin=sh%2, who=FANS.who[w], p=P[who], way=f.o.way, own=way>1?FANS.poses.find(q=>q.who===who&&q.way===FAN_WAYS[way-2]):null, fit=(LADY[who]?p[8].filter(n=>CALM_SIT.includes(n)):p[8]).filter(n=>n!==p[6]), sit=own?['',0,own.row,1]:C[way?fit[w%fit.length]||p[6]:p[6]], cl=C[w%2?'clap1':'clap0'], up=C[UP[w%4]];
    f.who=who; f.w=w; f.guest=w16>255; f.vip=Math.abs(f.l[15])>64?1:0; f.clap=cl; f.act='clap'; f.twin=p[7]; f.ph=ph; f.hold=own&&own.hold; f.x=x; f.y=y+.7; f.z=z; f.lod=1; f.c=f.u=0; f.v=new Float32Array([x,y,z,ry, sit[2],sit[3],cl[2],cl[3], up[2],up[3],0,0, s,f.l[15]<0?-1:1,ph*sit[3]*5,.9+ph*.2, a,b,c,hair, skin,0,dim*2,own?(way===2?.5:0):.7, d,e,g,1]); }
  for(const f of L) for(const l of [0,1]) for(const w of [f.who,f.twin]) crowdPick(w,l,false);   // unpacked now, not in the middle of a replay
  // phones, cups and popcorn as three small things that can be drawn many times
  FRONT.props={}; const mk=(k,f)=>{ const K=courtKit(); K.at(0,0,0); f(K); const m=new THREE.InstancedMesh(K.make(),standMaterial('#ffffff',{VCOL:1}),48); m.count=0; m.visible=false; m.frustumCulled=false; m.name='fans'; m.layers.set(L_STANDS); CROWD.root.add(m); FRONT.props[k]=m; };
  mk('phone',K=>K.put(hoopPad(.080,.165,.012,.012,0,0,0,.003,1,3),'#1b1d24').put(hoopBox(.072,.152,.002,0,0,-.0065),'#8fc0f5').put(hoopBox(.026,.026,.004,.020,.058,.0065),'#4a4e58'));
  mk('cup',K=>K.put(hoopTube([0,-.07,0],[0,.065,0],.036,14,.046),'#e4e6ea').put(hoopTube([0,-.02,0],[0,.03,0],.0408,14,.0432),'#b01e30').put(hoopTube([0,.065,0],[0,.076,0],.048,14),'#f4f4f4').put(hoopTube([.01,.07,0],[.025,.15,0],.004,6),'#d33'));
  mk('corn',K=>{ for(let j=0;j<5;j++) K.put(hoopBox(.026,.15,.10,(j-2)*.026,0,0),j%2?'#f3efe6':'#b8202f'); for(let j=0;j<14;j++){ const g=new THREE.SphereGeometry(.018,7,5); g.translate((j%5-2)*.025,.080+((j*7)%3)*.008,(Math.floor(j/5)-1)*.032); K.put(g,j%2?'#f6dc92':'#fbeec2'); } });
}
const _fr={m:new THREE.Matrix4(),q:new THREE.Quaternion(),p:new THREE.Vector3(),s:new THREE.Vector3(),y:new THREE.Vector3(0,1,0)};
function frontStep(pl,e,k,dt){   // from crowdUpdate, after the people at the court
  const R=FRONT, O=R.props; if(!O) return; const N=R.D.value.set(k/R.on[0],k/R.on[1]), bt=FANS.U.uBeat.value.y, C=CROWD.C; for(const n in O) O[n].count=0; R.n=0;
  for(const f of R.list){ if(e.x>BOWL.X-.3&&f.x>BOWL.X-.6) continue; const d=Math.hypot(f.x-e.x,f.y-e.y,f.z-e.z); if(d>=(f.vip?N.y:N.x)||d<.9) continue;   // the near side is cut away when the camera hangs over it
    let out=false; for(let i=0;i<6;i++){ const q=pl[i]; if(q.normal.x*f.x+q.normal.y*f.y+q.normal.z*f.z+q.constant<-1.1){ out=true; break; } } if(out) continue;
    const h=(f.ph*7.3)%1, o=moodOf(f), v=f.v, g=1-Math.exp(-dt*6), act=o.feet>.02?'feet':bt>.02&&h<=bt||o.clap>.5?'clap':o.oh>.02?'oh':o.edge>.02?'edge':'', a=act==='feet'?o.feet:act==='clap'?(f.hold&&f.hold.kind==='phone'&&!(bt>.02&&h<=bt)?0:1):act?o[act]:0;   // one thing at a time: what he does now ends before the next begins
    if(act&&act!==f.act&&f.c<.03){ f.act=act; const w=act==='clap'?f.clap:act==='feet'?C.stand:FANS.poses.find(q=>q.who===f.who&&q.way===(act==='oh'?'oh':f.ph*19.3%1<.6?'lean':'yell')); v[6]=w.row??w[2]; v[7]=w.row!==undefined?1:w[3]; }
    f.c+=((act===f.act?a:0)-f.c)*g; f.u+=(o.up-f.u)*g; v[11]=f.u; v[10]=f.c*(1-f.u); const up=f.u>.5||f.act==='feet'&&f.c>.5; const H=k/d; f.lod=H>(f.lod?.34:.30)?0:1;
    const s=crowdPick(up&&f.twin?f.twin:f.who,f.lod,false); if(s.n>=s.cap) crowdRoom(s,s.cap*2); s.b.array.set(v,s.n*28); s.n++; R.n++;
    if(f.hold&&v[10]+v[11]<.25){ const m=O[f.hold.kind], a=f.hold.at, S=v[12], M=v[13], cs=Math.cos(v[3]), sn=Math.sin(v[3]), x=a.x*M*S, z=a.z*S; if(m.count<48){ _fr.q.setFromAxisAngle(_fr.y,v[3]); _fr.p.set(v[0]+x*cs+z*sn,v[1]+a.y*S,v[2]+z*cs-x*sn); if(f.hold.wide) _fr.q.multiply(_ck.q.setFromAxisAngle(_ck.v.set(0,0,1),Math.PI/2)); m.setMatrixAt(m.count++,_fr.m.compose(_fr.p,_fr.q,_fr.s.set(S,S,S))); } } }
  for(const n in O){ const m=O[n]; m.visible=m.count>0; if(m.count) m.instanceMatrix.needsUpdate=true; }
}
