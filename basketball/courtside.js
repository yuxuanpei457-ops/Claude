// The people nearest to the court: photographers on the floor under the baskets, stewards in the corners, and the front rows of the stands, which are pictures (arena.js) until a camera comes close.
'use strict';

// ---------- bending the captured skeleton ----------
function skelReach(Q,P,chain,b,to,pole,last){   // two bones from joint b reach for a place; the joint between them points to `pole`. last: the last bone that goes with them
  const q=new THREE.Quaternion(), A=P[b], l1=P[b+1].distanceTo(A), l2=P[b+2].distanceTo(P[b+1]), d=to.clone().sub(A), n=clamp(d.length(),.12,(l1+l2)*.985); d.normalize();
  const c=(l1*l1+n*n-l2*l2)/(2*l1*n), y=pole.clone().addScaledVector(d,-pole.dot(d)).normalize(), E=A.clone().addScaledVector(d,c*l1).addScaledVector(y,Math.sqrt(Math.max(0,1-c*c))*l1), W=A.clone().addScaledVector(d,n);
  q.setFromUnitVectors(P[b+1].clone().sub(A).normalize(),E.sub(A).normalize()); for(let j=b;j<=last;j++) Q[j].premultiply(q); chain(); q.setFromUnitVectors(P[b+2].clone().sub(P[b+1]).normalize(),W.sub(P[b+1]).normalize()); for(let j=b+1;j<=last;j++) Q[j].premultiply(q); chain();
}

// ---------- photographers ----------
const MEDIA={who:[7,5,6],N:24,ways:3,rows:null,list:[]}, MEDIA_CAM=[.0,.075,.215];   // three people, three ways to sit, each a loop of 24 pictures in which the lens follows the play a little. The camera belongs to the head
function mediaPoses(F){
  const C=CROWD.C, L=[]; MEDIA.rows=[]; for(const who of MEDIA.who) for(let w=0;w<MEDIA.ways;w++) for(let f=0;f<MEDIA.N;f++){ const o={who,w,f,from:C.sit0[2]+w*9,make:mediaPose}; if(!f) MEDIA.rows.push(o); L.push(o); }
  for(let f=0;f<MEDIA.N;f++){ const o={f,from:C.stand[2],make:guardPose}; if(!f) MEDIA.guard=o; L.push(o); } return L;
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
  [[-6.3,0],[-4.6,0],[4.7,0],[6.3,0],[-5.2,1],[-6.6,1],[5.6,1]].forEach(([x,end],i)=>{ const k=[0,1,2,0,2,0,1][i], p=crowdPerson({x,y:0,z:end?29.42:-1.42,ry:Math.atan2(-x*.45,6)*(end?-1:1)+(end?Math.PI:0),who:MEDIA.who[k],clip:'cam'+(k*3+[0,1,2,2,0,1,0][i]),stay:1,tint:shirt[i],low:low[i],mirror:1,head:0,near:1.6,dim:1.42,scale:1}); p.v[15]=.17+r()*.05; p.vest=vest[i%3]; A.push(p); P.push(p); });
  for(const [x,z] of [[-9.55,-1.95],[-9.55,29.95]]){ const p=crowdPerson({x,y:0,z,ry:Math.atan2(-x,14-z)+(x>0?.3:-.3),who:27,clip:'guard',stay:1,tint:'#1d2536',low:'#1b1c21',mirror:1,head:.4,near:1.6,dim:1.42}); p.v[15]=.12; A.push(p); }   // stewards in the far corners
  MEDIA.list=P; mediaGear(P); for(const who of MEDIA.who) mediaVest(who,P.filter(p=>p.who===who));
}
const mediaLin=(h,k=1)=>new THREE.Color(h).convertSRGBToLinear().multiplyScalar(k);
function mediaDraw(g,P,v){   // one draw for a thing that moves with the skeleton of these people
  const b=new THREE.InstancedInterleavedBuffer(new Float32Array(P.length*28),28,1); P.forEach((p,i)=>{ b.array.set(p.v,i*28); if(v) v(b.array,i*28,p); }); CROWD_IN.forEach((a,i)=>g.setAttribute(a,new THREE.InterleavedBufferAttribute(b,4,i*4))); g.instanceCount=P.length;
  const m=new THREE.Mesh(g,MEDIA.mat||(MEDIA.mat=crowdMaterial({VCOL:1}))); m.frustumCulled=false; m.userData.person=true; m.name='media'; m.layers.set(L_MAIN); CROWD.root.add(m); return m;
}
function mediaGear(P){
  const K=courtKit(), [cx,cy,cz]=MEDIA_CAM, B='#15161a', T=(z0,z1,r,c,r2=r)=>K.put(hoopTube([0,0,z0],[0,0,z1],r,18,r2),c), W='#d9d8d2'; K.at(cx,cy,cz);
  K.put(hoopPad(.148,.088,.062,.018,0,0,0,.012,2,3),B).put(hoopPad(.148,.052,.056,.014,0,-.062,0,.010,2,3),'#1b1c21').put(hoopPad(.062,.040,.060,.014,0,.056,.002,.012,2,3),B).put(hoopPad(.030,.125,.034,.012,-.062,-.028,.030,.010,2,3),'#22242a').put(hoopBox(.036,.026,.018,0,.050,-.036),'#0b0b0d').put(hoopBox(.090,.056,.003,0,-.004,-.0325),'#28405e').put(hoopTube([-.050,.044,.010],[-.050,.054,.010],.011,12),'#3a3d44');
  T(.030,.052,.034,'#0f1013'); T(.052,.118,.036,W,.040); T(.118,.150,.0425,'#1b1c20'); T(.150,.205,.041,W,.046); T(.205,.212,.0475,'#b3202c'); T(.212,.300,.047,W,.058); T(.300,.318,.0600,'#1b1c20'); T(.318,.400,.0615,'#141519',.066); K.put(hoopTube([0,0,.392],[0,0,.4005],.058,18),'#0a1220'); K.put(hoopTube([0,0,.4005],[0,0,.4012],.030,14),'#24406a'); K.put(hoopBox(.026,.034,.050,0,-.058,.178),'#26282e');   // body, prism, grip, display; a long white lens with its rings, hood, glass and foot
  const s=K.make(), M=CROWD.F, bq=M.raw('bq'), bp=M.raw('bp'), q=new THREE.Quaternion(bq[20],bq[21],bq[22],bq[23]).normalize(), v=new THREE.Vector3(), p=s.attributes.position, m=s.attributes.normal, a=s.attributes.aC, n=p.count, pos=new Float32Array(n*3), nor=new Float32Array(n*4), col=new Float32Array(n*4), w=new Uint8Array(n*4);
  for(let i=0;i<n;i++){ v.fromBufferAttribute(p,i).applyQuaternion(q); pos.set([v.x+bp[15],v.y+bp[16],v.z+bp[17]],i*3); v.fromBufferAttribute(m,i).applyQuaternion(q); nor.set([v.x,v.y,v.z,1],i*4); col.set([Math.sqrt(a.getX(i)),Math.sqrt(a.getY(i)),Math.sqrt(a.getZ(i)),1],i*4); w.set([5,5,255,0],i*4); }
  const g=new THREE.InstancedBufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(pos,3)); g.setAttribute('aN',new THREE.BufferAttribute(nor,4)); g.setAttribute('aC',new THREE.BufferAttribute(col,4)); g.setAttribute('aW',new THREE.BufferAttribute(w,4,false)); g.setIndex(s.index); mediaDraw(g,P);
  // what lies on the floor: a cushion, a bag with its strap and a second lens, a laptop or a bottle
  const F=courtKit(); P.forEach((p,i)=>{ const s=i%2?1:-1, x=p.x, z=p.z, ry=p.v[3], c=Math.cos(ry), n=Math.sin(ry), at=(dx,dz,y=0,a=0)=>F.at(x+dx*c+dz*n,y,z-dx*n+dz*c,ry+a); at(0,-.02);
    { const g=hoopPad(.46,.42,.115,.07,0,0,0,.045,4,4); g.rotateX(-Math.PI/2); g.translate(0,.062,0); F.put(g,['#22252c','#3a1219','#1c2740'][i%3],y=>.45+.55*smooth(clamp(y/.10,0,1))); F.put(hoopBox(.424,.007,.384,0,.062,0),'#6b6f78',.7); }
    at(s*.47,.02,0,s*.3); { const g=hoopPad(.34,.23,.20,.05,0,.118,0,.03,3,4); F.put(g,'#191b20',y=>.4+.6*smooth(clamp(y/.16,0,1))); F.put(hoopPad(.24,.12,.05,.03,0,.085,.115,.018,2,3),'#23262d',.8); F.put(hoopBox(.30,.006,.205,0,.196,0),'#7a7e88'); F.put(hoopTube([-.13,.225,0],[-.07,.265,0],.010,6),'#2c2f37'); F.put(hoopTube([-.07,.265,0],[.07,.265,0],.010,6),'#2c2f37'); F.put(hoopTube([.07,.265,0],[.13,.225,0],.010,6),'#2c2f37'); }
    if(i%3===0){ at(-s*.44,.14,0,-s*.35); F.put(hoopBox(.33,.016,.23,0,.010,0),'#b9bdc4',.8); F.put(hoopBox(.28,.003,.10,0,.0195,-.03),'#24262b'); const g=hoopBox(.33,.215,.008,0,.1075,0), l=hoopBox(.30,.185,.002,0,.110,-.0052); for(const [h,k] of [[g,'#b9bdc4'],[l,'#86a5cb']]){ h.rotateX(.32); h.translate(0,.016,.115); F.put(h,k); } } else { at(-s*.40,.10); F.put(hoopTube([0,0,0],[0,.155,0],.033,10,.031),i%2?'#a9cbe0':'#c4d7a8',.7).put(hoopTube([0,.155,0],[0,.185,0],.031,10,.014),'#a9cbe0').put(hoopTube([0,.185,0],[0,.21,0],.015,8),'#f1f3f5'); }
  });
  const f=new THREE.Mesh(F.make(),standMaterial('#ffffff',{VCOL:1})); f.name='media'; f.userData.person=true; f.layers.set(L_MAIN); CROWD.root.add(f); courtShade(P.map(p=>[p.x,p.z,1.35,1.15])); courtShade([[-9.55,-1.95,.7,.7],[-9.55,29.95,.7,.7]]);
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
  const g=new THREE.InstancedBufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('aN',new THREE.Float32BufferAttribute(nor,4)); g.setAttribute('aC',new THREE.Float32BufferAttribute(col,4)); g.setAttribute('aW',new THREE.BufferAttribute(new Uint8Array(wei),4,false)); g.setIndex(idx); mediaDraw(g,P,(a,o,q)=>{ const c=mediaLin(q.vest,1.25); a[o+16]=c.r; a[o+17]=c.g; a[o+18]=c.b; });
}

// ---------- the armchairs behind the benches ----------
function vipChair(){   // sand leather on a dark foot: a deep seat, a back that leans, two arms, a gold line round the back
  const K=courtKit(), C='#bfa98a', sh=y=>.30+.70*smooth(clamp((y-.12)/.72,0,1)), pad=(w,h,d,r,b,y,z,rx,c=C)=>{ const g=hoopPad(w,h,d,r,0,0,0,b,1,1); g.rotateX(rx); g.translate(0,y,z); K.put(g,c,sh); };
  pad(.47,.50,.12,.06,.040,.385,.015,-Math.PI/2); pad(.47,.46,.10,.09,.040,.640,-.285,-.16); pad(.49,.48,.05,.10,.012,.636,-.316,-.16,'#8f7440'); K.put(hoopBox(.42,.05,.42,0,.300,0),'#1b1c22',.5); K.put(hoopBox(.10,.28,.30,0,.14,-.02),'#1b1c22',.4);
  for(const s of [-1,1]){ const g=hoopPad(.060,.26,.40,.03,s*.262,.42,-.03,.018,1,1); K.put(g,'#5b4a3c',sh); } return K.make();
}
function vipBuild(root,led){   // led: the material of the band of moving pictures
  const X=-BOWL.X-1.27, z0=BOWL.cz-(BOWL.Z-BOWL.R), L=2*(BOWL.Z-BOWL.R), put=(g,m,n)=>{ const o=new THREE.Mesh(g,m); o.layers.set(L_STANDS); if(n) o.name=n; root.add(o); return o; }, K=courtKit(), [y0,y1]=VIP.led, W=VIP.wall, zc=BOWL.cz;
  // the wall: panels of dark red cloth between slim gold posts, lighter towards the band above them; a rail of steel on top
  const warm=y=>.30+.95*smooth(clamp((y-VIP.y)/(y0-VIP.y),0,1)); K.at(0,0,0); K.put(hoopBox(.06,W-VIP.y,L,X,(W+VIP.y)/2,zc),'#1a1c24',.8); const n=24; for(let i=0;i<n;i++){ const g=hoopPad(L/n-.05,y0-VIP.y-.06,.05,.03,0,0,0,.018,1,2), s=g.attributes.position; g.rotateY(Math.PI/2); g.translate(X+.05,(y0+VIP.y)/2,z0+L/n*(i+.5)); K.put(g,'#6d1826',warm); }
  K.put(hoopBox(.02,.03,L,X+.075,y0-.022,zc),'#caa35a',1.5); K.put(hoopBox(.02,.03,L,X+.075,y1+.022,zc),'#caa35a',1.5); K.put(hoopBox(.13,.045,L,X+.01,W+.022,zc),'#c9ced8',1.25); put(K.make(),standMaterial('#ffffff',{VCOL:1}));
  { const p=new THREE.PlaneGeometry(L,y1-y0), u=p.attributes.uv; for(let i=0;i<u.count;i++) u.setX(i,u.getX(i)*L/19.2); p.rotateY(Math.PI/2); p.translate(X+.072,(y0+y1)/2,zc); put(p,led); }
  // light: a line on the edge of the step and one under the rail
  const e=glowMat({fog:false}); e.color.setRGB(1.05,.80,.46); put(hoopMerge([hoopBox(.012,.026,L,X+.853,VIP.y-.018,zc),hoopBox(.012,.018,L,X+.078,W-.012,zc)]),e);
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
