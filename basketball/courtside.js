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
function mediaDraw(g,P,tint,layer=L_MAIN){   // one draw for a thing that moves with the skeleton of these people. tint: its own colour, where it takes one
  const b=new THREE.InstancedInterleavedBuffer(new Float32Array(P.length*28),28,1); b.setUsage(THREE.DynamicDrawUsage); CROWD_IN.forEach((a,i)=>g.setAttribute(a,new THREE.InterleavedBufferAttribute(b,4,i*4))); g.instanceCount=P.length;
  const m=new THREE.Mesh(g,MEDIA.mat||(MEDIA.mat=crowdMaterial({VCOL:1}))); m.frustumCulled=false; m.userData.person=true; m.name=layer===L_MAIN?'media':'fans'; m.layers.set(layer); CROWD.root.add(m); const o={b,P,m,g,tint:tint&&P.map(tint),own:false}; MEDIA.gear.push(o); return o;
}
function mediaStep(){   // from crowdUpdate: what they hold goes where they go, and only those the camera sees
  for(const {b,P,m,g,tint,own} of MEDIA.gear){ let n=0; P.forEach((p,i)=>{ if(p.out||own&&p.sits) return; b.array.set(p.v,n*28); if(tint){ const c=tint[i]; b.array[n*28+16]=c.r; b.array[n*28+17]=c.g; b.array[n*28+18]=c.b; } n++; }); m.visible=n>0; g.instanceCount=n; b.needsUpdate=true; }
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

// ---------- the dancers of the home side, its mascot, the ball kids, the television camera on the floor ----------
// Nobody was filmed doing these things either: every way to stand or move is a loop of 24 pictures, made from the skeleton at rest. The dancers have three of them, one for the game, one for applause and one for
// a basket, and go from one into the other like everybody at the court (crowdUpdate). What they hold and what the mascot wears over his body is hung on their bones.
const CHEER={kinds:['groove','groove2','shake','pom','kid','tv','fox','foxup','stairUp','stairDown','stair','trayUp','trayDown','tray'],rows:{}};
function cheerPoses(){ const L=[]; for(const kind of CHEER.kinds) for(let f=0;f<MEDIA.N;f++){ const o={kind,f,from:0,make:cheerPose}; if(!f) CHEER.rows[kind]=o; L.push(o); } return L; }
function cheerPose(o,Q,P,chain){
  const V=(x,y,z)=>new THREE.Vector3(x,y,z), q=new THREE.Quaternion(), e=new THREE.Euler(), k=o.kind, t=o.f/MEDIA.N*Math.PI*2, S=Math.sin, C=Math.cos, set=(j,x,y,z)=>Q[j].setFromEuler(e.set(x,y,z,'YXZ')), foot=(s,x,y,z,turn,pole)=>{ const b=s>0?14:18; skelReach(Q,P,chain,b,V(s*x,y,z),pole,b+3); for(const j of [b+2,b+3]) set(j,0,s*turn,0); chain(); }, hand=(s,x,y,z,pole)=>skelReach(Q,P,chain,s>0?7:11,V(s*x,y,z),pole,s>0?9:13), spine=(x,y,z)=>{ for(const [j,a] of [[1,.4],[2,.75],[3,1],[4,.8]]) set(j,x*a,y*a,z*a); for(let j=6;j<14;j++) Q[j].copy(Q[3]); chain(); }, head=(x,y,z)=>{ set(5,x,y,z); chain(); };
  for(let j=0;j<22;j++) Q[j].set(0,0,0,1); P[0].set(0,.90,0); chain(); const dance=k==='groove'||k==='groove2'||k==='shake'||k==='pom'||k==='fox'||k==='foxup';
  if(dance){   // two beats to a loop: the weight goes from one foot to the other
    const up=k==='pom'||k==='foxup', big=k[0]==='f'?1.25:1, hop=up?.10*Math.max(0,S(2*t))**1.5:0, sway=(up?.035:.060)*big*S(t), dip=up?0:.018*(1-C(2*t)); const fox=k[0]==='f'; P[0].set(sway,(fox?.90:.924)-dip*(fox?1:.7)+hop,0); set(0,0,.14*S(t),(fox?.085:.065)*S(t)); chain(); spine(.03,-.10*S(t),-.07*S(t)*big); head(.02,.16*S(t),.10*S(t));
    for(const s of [1,-1]) foot(s,fox?.155:.118,.075+hop*.9+(up||k==='foxup'?0:.045*Math.max(0,-s*S(t))*(k==='fox'?1.8:.5)),.01,fox?.32:.22,V(s*(fox?.42:.16),0,1)); const y=P[0].y, x=P[3].x;
    if(k==='groove') for(const s of [1,-1]) hand(s,.235+s*sway,y+.075,.035,V(s,-.12,-.55));   // on the hips
    else if(k==='groove2') for(const s of [1,-1]){ const a=Math.max(0,s*S(t)); hand(s,.20+.24*a+s*x,1.16+.34*a,.24-.04*a,V(s*.8,-1,-.1)); }   // one arm out and up, then the other
    else if(k==='shake') for(const s of [1,-1]) hand(s,.115+s*x,1.24+.05*S(4*t+(s>0?0:Math.PI)),.27,V(s*.9,-.8,0));
    else if(k==='pom') for(const s of [1,-1]) hand(s,.27+.05*S(2*t+s)+s*x,1.78+hop+.05*S(4*t+(s>0?0:Math.PI)),.06,V(s,-.3,-.3));
    else if(k==='fox') for(const s of [1,-1]){ const a=.5+.5*S(t+(s>0?0:Math.PI)); hand(s,.36+.10*a+s*x,1.10+.52*a,.20,V(s,-.6,-.3)); }   // the arms go up and down in turn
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
// The people of the stands wear loose shirts and wide trousers. For the dancers the same meshes are taken in: they are put on their feet, everything that hangs is brought close to the body, and they go back into the pose they are stored in
const FIT={trunk:[[.80,.124,.096,-.004],[.92,.130,.098,-.004],[1.00,.128,.094,.004],[1.08,.112,.084,.012],[1.18,.126,.096,.014],[1.28,.146,.114,.012],[1.36,.162,.104,-.004],[1.46,.20,.10,-.004]], leg:[[0,.050],[.09,.041],[.20,.046],[.34,.056],[.44,.054],[.52,.057],[.62,.067],[.74,.080],[.86,.088],[1,.09]]};
function fitAt(T,y){ let i=1; while(i<T.length-1&&T[i][0]<y) i++; const a=T[i-1], b=T[i], k=clamp((y-a[0])/(b[0]-a[0]),0,1); return a.map((v,j)=>v+(b[j]-v)*k); }
function fitMesh(who,lod,id){
  const F=CROWD.F, S=crowdSet(F,who,lod,true), g=S.g, D=CROWD.U.tBones.value.image.data, row=FANS.still.row*22, r5=F.meta.rest[5], P=g.attributes.position.array.slice(), n=P.length/3, N=new Float32Array(n*4), raw=g.attributes.aN.array, W=g.attributes.aW.array, m=new Float64Array(12);
  for(let i=0;i<n;i++){ for(let c=0;c<4;c++) N[i*4+c]=raw[i*4+c]/127; const f=W[i*4+3]; if(f!==1&&f!==2) continue; m.fill(0); const k=W[i*4+2]/255; for(const [b,w] of [[W[i*4],k],[W[i*4+1],1-k]]) if(w) for(let c=0;c<12;c++) m[c]+=w*D[(row+b)*12+c];
    const o=i*3, q=i*4, X=[0,1,2].map(c=>m[c*4]*P[o]+m[c*4+1]*P[o+1]+m[c*4+2]*P[o+2]+m[c*4+3]+r5[c]), M=[0,1,2].map(c=>m[c*4]*N[q]+m[c*4+1]*N[q+1]+m[c*4+2]*N[q+2]); let [x,y,z]=X, ex=0, ez=0, ey=0, u=0;
    const cap=(dx,dz,rx,rz)=>{ const r=Math.hypot(dx/rx,dz/rz); if(r<=1) return 1; u=1; return (1+(r-1)*.12)/r; };
    if(f===1&&y>1.24&&Math.abs(x)>.175){ const dy=y-1.388, dz=z-.018, c=cap(dy,dz,.056,.056); y=1.388+dy*c; z=.018+dz*c; ey=dy; ez=dz; }   // sleeves
    else if(f===1||y>.86){ if(f===1&&y<.94) y=.94+(y-.94)*.12; const [,rx,rz,cz]=fitAt(FIT.trunk,y), c=cap(x,z-cz,rx,rz); ex=x/rx/rx; ez=(z-cz)/rz/rz; x*=c; z=cz+(z-cz)*c; }
    else { const s=x<0?-1:1, [,r]=fitAt(FIT.leg,y), dx=x-s*.109, dz=z+.008, c=cap(dx,dz,r,r*1.08); ex=dx; ez=dz; x=s*.109+dx*c; z=-.008+dz*c; }
    if(u){ const l=1/(Math.hypot(ex,ey,ez)||1); M[0]=M[0]*.35+ex*l*.65; M[1]=M[1]*.35+ey*l*.65; M[2]=M[2]*.35+ez*l*.65; }
    const t=[x-r5[0]-m[3],y-r5[1]-m[7],z-r5[2]-m[11]], a=new THREE.Matrix3().set(m[0],m[1],m[2],m[4],m[5],m[6],m[8],m[9],m[10]).invert().elements; for(let c=0;c<3;c++){ P[o+c]=a[c]*t[0]+a[c+3]*t[1]+a[c+6]*t[2]; N[q+c]=m[c]*M[0]+m[c+4]*M[1]+m[c+8]*M[2]; } const l=1/(Math.hypot(N[q],N[q+1],N[q+2])||1); for(let c=0;c<3;c++) N[q+c]*=l; }
  g.setAttribute('position',new THREE.BufferAttribute(P,3)); g.setAttribute('aN',new THREE.BufferAttribute(N,4)); S.who=id; CROWD.sets.push(CROWD.at[(id*3+lod)*2+1]=S);
}
function skirtKit(){   // pleats from the waist, red with white inside, a white band above and a gold one at the hem
  const K=courtKit(), n=22; K.at(0,0,0); const ring=(y,rx,rz,d)=>Array.from({length:n*2+1},(_,i)=>{ const a=i/(n*2)*Math.PI*2, k=i%2?1-d:1; return [Math.sin(a)*rx*k,y,Math.cos(a)*rz*k-.001]; }), wall=(A,B,odd,c)=>{ const p=[], m=[], x=[]; for(let i=odd;i<n*2;i+=2){ const a=A[i], b=A[i+1], e=B[i], f=B[i+1], u=new THREE.Vector3(b[0]-a[0],0,b[2]-a[2]), v=new THREE.Vector3(a[0]-e[0],a[1]-e[1],a[2]-e[2]), N=u.cross(v).normalize(), o=p.length/3; for(const q of [e,f,b,a]){ p.push(...q); m.push(N.x,N.y,N.z); } x.push(o,o+1,o+2,o,o+2,o+3); } const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(p,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(m,3)); g.setIndex(x); K.put(g,c); };
  const a=ring(.040,.146,.110,.02), b=ring(-.135,.212,.180,.13), c=ring(-.160,.221,.190,.14); for(const odd of [0,1]){ wall(a,b,odd,odd?'#f3eee4':'#b3152a'); wall(b,c,odd,'#e8b54a'); }
  const band=(y,r,k,h,col)=>{ const g=new THREE.TorusGeometry(r,h,8,30); g.rotateX(Math.PI/2); g.scale(1,1.5,k); g.translate(0,y,0); K.put(g,col); }; band(.045,.140,.76,.011,'#f6f2ea'); band(.066,.133,.76,.008,'#e8b54a'); return K;
}
function shoeKit(){ const K=courtKit(); K.at(0,-.022,.050); const a=hoopPad(.094,.262,.078,.044,0,0,0,.024,2,3); a.rotateX(-Math.PI/2); K.put(a,'#f4f2ec'); const b=hoopPad(.100,.272,.024,.048,0,0,0,.009,1,3); b.rotateX(-Math.PI/2); b.translate(0,-.034,0); K.put(b,'#ffffff'); for(const s of [-1,1]) K.put(hoopBox(.004,.022,.10,s*.0475,.004,-.02),'#c4202f'); return K; }
function sneakKit(){   // a basketball shoe for the substitutes and for everybody who sits on the floor at the end lines, built round the ankle: a thick pale sole, an upper in the colour of the man, a dark collar, laces, a stripe on either side
  const K=courtKit(); K.at(0,-.068,.052); const Z=[-.128,-.112,-.060,-.005,.050,.100,.142,.166], X=[.030,.040,.043,.045,.052,.053,.043,.016], Y=[.108,.150,.162,.140,.098,.076,.066,.040], n=8, P=[], I=[];
  Z.forEach((z,i)=>{ for(let k=0;k<=n;k++){ const a=k/n*Math.PI, c=Math.cos(a), s=Math.sin(a); P.push(X[i]*Math.sign(c)*Math.pow(Math.abs(c),.62)*(1-.16*s*(i<4?1:0)),.020+(Y[i]-.020)*Math.pow(s,.70),z); } }); for(let i=0;i<Z.length-1;i++) for(let k=0;k<n;k++){ const o=i*(n+1)+k; I.push(o,o+n+1,o+1,o+1,o+n+1,o+n+2); }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setIndex(I); g.computeVertexNormals(); K.put(g,'#ffffff',3);
  const S=hoopPad(.112,.312,.034,.050,0,0,0,.010,1,4); S.rotateX(-Math.PI/2); S.translate(0,.016,.018); K.put(S,'#c3c0b8'); K.put(hoopTube([0,.128,-.050],[0,.166,-.052],.043,10,.046),'#15161a',.7);
  for(const [y,z] of [[.150,.004],[.126,.030],[.104,.056]]){ const b=hoopBox(.050,.007,.010,0,0,0); b.rotateX(.75); b.translate(0,y,z); K.put(b,'#b4b2ac'); } for(const s of [-1,1]){ const b=hoopBox(.006,.022,.105,0,0,0); b.rotateX(.42); b.translate(s*.0485,.070,-.010); K.put(b,'#a3a29e'); } return K;
}
function pomKit(s,cols){   // a ball of shiny ribbons beyond the hand
  const K=courtKit(), n=84, P=[], N=[], g=(c,L)=>{ const b=new THREE.BufferGeometry(), p=[], m=[]; for(const [d,a,r] of L){ const x=s*.085; for(const [k,u] of [[.02,1],[.02,-1],[r,.55],[r,-.55]]){ p.push(x+d[0]*k+a[0]*u*.021,d[1]*k+a[1]*u*.021,d[2]*k+a[2]*u*.021); m.push(...d); } } b.setAttribute('position',new THREE.Float32BufferAttribute(p,3)); b.setAttribute('normal',new THREE.Float32BufferAttribute(m,3)); b.setIndex(L.flatMap((_,i)=>[0,1,2,2,1,3].map(k=>k+i*4))); K.put(b,c); };
  const by=cols.map(()=>[]); for(let i=0;i<n;i++){ const y=1-2*(i+.5)/n, r=Math.sqrt(1-y*y), a=i*2.39996, d=[Math.cos(a)*r,y,Math.sin(a)*r], u=new THREE.Vector3(...d).cross(new THREE.Vector3(Math.sin(i*7.1),Math.cos(i*3.3),Math.sin(i*1.7+1))).normalize(); by[i%cols.length].push([d,[u.x,u.y,u.z],.125+.045*((i*37)%11)/10]); } by.forEach((L,i)=>g(cols[i],L)); return K;
}
function foxKits(){   // the mascot: a fiery fox in the jersey of the home side. Plush: only round shapes
  const O='#ee6a1c', D='#c74512', W='#fbeedd', R='#b3152a', G='#ffcf4a', K='#15161a', ball=(k,c,x,y,z,a,b=a,d=a,rx=0,ry=0,rz=0,n=12,ao=1)=>{ const g=new THREE.SphereGeometry(1,n,Math.round(n*.62)); g.scale(a,b,d); g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); g.translate(x,y,z); g.computeVertexNormals(); k.put(g,c,ao); return k; };
  const horn=(k,c,a,b,r,r2=.012,n=8)=>k.put(hoopTube(a,b,r,n,r2),c), H=courtKit(); H.at(0,.125,.035);
  ball(H,O,0,0,0,.262,.245,.245,0,0,0,22); ball(H,W,0,-.085,.150,.150,.105,.130,0,0,0,16); ball(H,W,.105,-.045,.115,.105,.105,.12,0,0,0,14); ball(H,W,-.105,-.045,.115,.105,.105,.12,0,0,0,14); ball(H,K,0,-.025,.275,.043,.032,.030,0,0,0,10); ball(H,'#5a0d16',0,-.150,.205,.085,.040,.066,.25); ball(H,'#e8566a',0,-.160,.222,.050,.022,.050,.25,0,0,12);
  for(const s of [1,-1]){ ball(H,'#ffffff',s*.093,.060,.196,.056,.068,.040,-.12,s*.30); ball(H,'#17120f',s*.086,.056,.229,.029,.038,.018,-.12,s*.25,0,8); ball(H,'#ffffff',s*.076,.074,.246,.010,.011,.006,0,0,0,6); ball(H,D,s*.100,.142,.196,.062,.017,.022,0,s*.35,s*.12,8);
    horn(H,O,[s*.135,.165,-.01],[s*.215,.405,-.03],.088,.016,10); horn(H,W,[s*.139,.180,.030],[s*.208,.365,.004],.052,.010,8); horn(H,K,[s*.203,.370,-.027],[s*.217,.412,-.031],.024,.008,6); for(const [y,z,l,r] of [[-.10,-.02,.13,.052],[-.02,-.06,.12,.050]]) horn(H,W,[s*.20,y,z],[s*(.20+l),y-.05,z-.03],r,.008); }
  for(const [a,l,c,r] of [[-1.05,.17,R,.050],[-.72,.21,G,.054],[-.40,.27,D,.060],[-.12,.33,G,.062],[.16,.36,R,.064],[.46,.30,G,.060],[.78,.23,D,.054],[1.08,.17,R,.048]]){ const x=Math.sin(a), y=Math.cos(a); horn(H,c,[x*.13,y*.17,-.06],[x*(.17+l*.55)+.02,y*(.20+l),-.10-.06*Math.cos(a*3)],r+.012,.010); horn(H,c===G?R:G,[x*.10,y*.15,-.12],[x*(.13+l*.42),y*(.17+l*.72),-.21],r,.010); }   // the flames on his head
  const B=courtKit(); B.at(0,.015,.030); ball(B,R,0,0,0,.224,.338,.196,0,0,0,20); for(const [y,r] of [[-.290,.128],[-.306,.108]]){ const g=new THREE.TorusGeometry(r,.016,5,20); g.rotateX(Math.PI/2); g.scale(1.0,1,.87); g.translate(0,y,0); B.put(g,y<-.25?W:G); }
  for(const s of [1,-1]){ const g=new THREE.TorusGeometry(.044,.0125,5,16); g.scale(.82,1.35,1); g.rotateY(s*.28); g.rotateX(-.05); g.translate(s*.056,.050,.190); B.put(g,'#ffffff'); }   // 00 on the chest
  { const g=new THREE.TorusGeometry(.105,.020,6,16); g.rotateX(Math.PI/2+.22); g.translate(0,.296,.008); B.put(g,G); }
  const U=courtKit(); U.at(0,-.045,.004); ball(U,R,0,0,0,.196,.150,.170,0,0,0,16); const T=courtKit(); T.at(0,.02,-.10); { const L=[[0,0,0,.055],[.02,.02,-.14,.075],[.03,.10,-.26,.095],[.02,.23,-.33,.100],[-.01,.36,-.32,.082]]; L.forEach(([x,y,z,r],i)=>ball(T,i>3?G:O,x,y,z,r,r,r,0,0,0,10)); for(let i=1;i<L.length;i++) T.put(hoopTube(L[i-1].slice(0,3),L[i].slice(0,3),L[i-1][3]*.96,10,L[i][3]*.96),i>3?G:O); horn(T,G,[-.01,.38,-.32],[-.06,.56,-.27],.074,.010,8); horn(T,W,[.0,.38,-.33],[.03,.50,-.36],.050,.008,10); }
  const paw=s=>{ const k=courtKit(); k.at(s*.075,0,.01); ball(k,O,0,0,0,.092,.070,.090); for(const z of [-.055,0,.055]) ball(k,O,s*.070,-.004,z,.040,.036,.034,0,0,0,8); ball(k,O,s*.005,0,.092,.034,.034,.042,0,0,0,8); ball(k,W,s*.01,-.045,0,.060,.034,.060,0,0,0,12); const g=new THREE.TorusGeometry(.066,.017,5,14); g.rotateY(Math.PI/2); g.translate(-s*.085,0,-.01); k.put(g,G); return k; };
  const arm=(s,c,l)=>{ const k=courtKit(); k.at(0,0,0); k.put(hoopTube([-s*.02,0,0],[s*l,0,0],.074,12,.066),c); return k; }, leg=(l,r,r2)=>{ const k=courtKit(); k.at(0,0,0); k.put(hoopTube([0,.03,0],[0,-l,0],r,12,r2),O); return k; };
  const shoe=()=>{ const k=courtKit(); k.at(0,-.012,.055); const a=hoopPad(.158,.36,.105,.075,0,0,0,.040,2,3); a.rotateX(-Math.PI/2); k.put(a,R); const b=hoopPad(.170,.375,.036,.082,0,0,0,.014,1,3); b.rotateX(-Math.PI/2); b.translate(0,-.046,0); k.put(b,'#f4f1ea'); for(const z of [-.01,.03,.07]) k.put(hoopBox(.085,.012,.014,0,.050,z),'#ffffff'); ball(k,'#ffffff',0,-.005,.115,.066,.046,.066,0,0,0,10); return k; };
  const short=()=>{ const k=courtKit(); k.at(0,0,0); k.put(hoopTube([0,.05,0],[0,-.27,0],.112,18,.128),R); k.put(hoopTube([0,-.245,0],[0,-.272,0],.130,18,.131),G); return k; };
  return [[5,H],[2,B],[0,U],[0,T],[9,paw(1)],[13,paw(-1)],[7,arm(1,O,.26)],[11,arm(-1,O,.26)],[8,arm(1,O,.24)],[12,arm(-1,O,.24)],[14,leg(.42,.098,.080)],[18,leg(.42,.098,.080)],[14,short()],[18,short()],[15,leg(.40,.078,.066)],[19,leg(.40,.078,.066)],[16,shoe()],[20,shoe()]];
}
function tvKit(){   // a studio camera on the shoulder: body, battery, handle, finder, a zoom lens with a square hood, and the red light
  const K=courtKit(), B='#1b1d22', D='#101115', M='#3b3f48', L=(z0,z1,r,c,r2=r)=>K.put(hoopTube([0,.012,z0],[0,.012,z1],r,18,r2),c); K.at(-.150,-.005,.045);
  K.put(hoopPad(.118,.185,.300,.020,0,0,0,.012,2,3),B).put(hoopPad(.112,.165,.085,.018,0,.004,-.190,.010,2,3),M).put(hoopBox(.120,.050,.006,0,-.050,.1505),D).put(hoopBox(.0035,.120,.200,-.060,.008,.010),'#50555f').put(hoopBox(.0035,.050,.070,.0605,.040,-.060),'#6f9ecb').put(hoopPad(.10,.035,.16,.012,0,-.108,-.02,.008,2,2),D);
  K.put(hoopTube([0,.150,-.105],[0,.150,.125],.014,10),M).put(hoopTube([0,.090,-.105],[0,.150,-.105],.012,8),M).put(hoopTube([0,.090,.125],[0,.150,.125],.012,8),M); K.put(hoopPad(.075,.062,.130,.014,.105,.062,.150,.008,2,2),D).put(hoopTube([.105,.062,.085],[.105,.062,.020],.030,12,.034),D).put(hoopTube([.03,.075,.150],[.105,.075,.150],.012,8),M);
  L(.150,.185,.050,D); L(.185,.330,.054,M,.058); L(.330,.345,.061,'#c9a13a'); K.put(hoopPad(.165,.130,.075,.016,0,.012,.385,.008,2,2),D).put(hoopTube([0,.012,.4225],[0,.012,.4235],.046,18),'#15283f'); K.put(hoopPad(.045,.080,.110,.016,-.075,.004,.250,.010,2,2),D); K.put(hoopBox(.022,.014,.012,.105,.100,.205),'#ff2a1c'); return K;
}
function cheerStaff(){
  const A=CROWD.all, r=Math.random, X=CHEER, C=CROWD.C, N=MEDIA.N; for(const k of X.kinds) C[k]=[k,3,X.rows[k].row,N]; const D=[], put=(o,tempo=1)=>{ const p=crowdPerson(Object.assign({near:1.6,dim:1.42,mirror:1,scale:1,team:-1},o)); p.twin=0; p.v[14]=o.phase||0; p.v[15]=tempo; A.push(p); return p; };
  const acts=(p,c,u)=>{ p.v[6]=C[c][2]; p.v[8]=C[u][2]; p.v[7]=p.v[9]=N; p.tc=.12; p.tu=.55; p.ru=2.2; p.team=0; };
  // the dancers: three beside each far corner of the court, all in step; one of the places at the far basket belongs to the mascot
  const hair=[1.0,.62,.95,.80,1.05], who=[31,30,32,32,30]; [[-9.30,-.95],[-8.62,-1.36],[-7.90,-1.62],[-9.30,28.95],[-8.62,29.36]].forEach(([x,z],i)=>{ const id=40+i; for(const l of [0,1,2]) fitMesh(who[i],l,id); const p=put({x,y:0,z,ry:Math.atan2(1.5-x,(z<14?7:21)-z),who:who[i],clip:i%2?'groove2':'groove',stay:1,tint:'#b3152a',low:'#17181c',head:.25}); acts(p,'shake','pom'); p.v[12]=[1,.985,1.01,1,.98][i]; p.v[19]=hair[i]; p.who=id; D.push(p); });
  const fox=put({x:-7.55,y:0,z:29.72,ry:Math.PI-.95,who:22,clip:'fox',stay:1,tint:'#ee6a1c',low:'#ee6a1c',head:0}); acts(fox,'fox','foxup'); fox.tc=8.9; fox.v[12]=1.06; for(const l of [0,1,2]) fitMesh(22,l,45); fox.who=45;
  // two ball kids on the floor beside each basket, a man with a camera on the other side of it
  const K=[], T=[]; for(const e of [0,1]) for(const x of [-1.25,1.35]) K.push(put({x,y:0,z:e?29.70:-1.70,ry:(e?Math.PI:0)+(x>0?-.25:.25)*(e?-1:1),who:18,clip:'kid',stay:1,tint:'#b3152a',low:'#1b1d24',head:.5,phase:r()*20},.13+r()*.05)); K.forEach((p,i)=>{ p.face=i%2?'0|10':'0|2'; p.small=.90; });
  for(const e of [0,1]) T.push(put({x:-2.75,y:0,z:e?29.45:-1.45,ry:Math.atan2(2.75+1.5,5.5)*(e?-1:1)+(e?Math.PI:0),who:e?28:27,clip:'tv',stay:1,tint:'#23262d',low:'#2b2e36',head:0,phase:e*9},.15)); T.forEach((p,i)=>{ p.face=i?'2|22':'2|25'; });
  MEDIA.crew=[...K,...T]; const gear=mediaDraw; gear(skelGear([[0,skirtKit()],[16,shoeKit()],[20,shoeKit()],[9,pomKit(1,['#ffcf4a','#f7f3ea','#c4202f'])],[13,pomKit(-1,['#ffcf4a','#f7f3ea','#c4202f'])]]),D); gear(skelGear(foxKits()),[fox]); gear(skelGear([[5,tvKit()]]),T);
  { const k=courtKit(); k.at(.04,-.035,.02); const g=hoopPad(.20,.34,.030,.03,0,0,0,.012,2,3); g.rotateX(.25); g.translate(0,-.12,.02); k.put(g,'#f2efe8'); gear(skelGear([[9,k]]),K); }   // a towel for the floor
  courtShade([...D,fox].map(p=>[p.x,p.z,.75,.65,.62])); courtShade([...K,...T].map(p=>[p.x,p.z,.95,.95]));
}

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
  { const k=sneakKit(), C=[['#b8182a','#17181d','#e9e6df','#b8182a','#c08a2c'],['#1c49b4','#17181d','#e9e6df','#1c49b4','#8fa6c8']], L=CROWD.all.filter(p=>p.team>=0&&p.who<5&&!p.coach), F=[...MEDIA.list,...MEDIA.crew]; mediaDraw(skelGear([[16,k],[20,k]]),[...L,...F],p=>{ const i=L.indexOf(p); return mediaLin(i<0?p.who===18?'#b8182a':['#17181d','#3a3029','#23262e','#5b5f68'][F.indexOf(p)%4]:C[p.team][i%5]); }).own=true; }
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
