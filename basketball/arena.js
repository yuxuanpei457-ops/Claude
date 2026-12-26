// The hall. The spectators: pictures of the dressed people of crowd.js, taken once while the game loads, two triangles for each of them afterwards.
// Then everything built around the court: boards with moving pictures, boxes, the upper tier, roof, banners and the scoreboard over mid-court.
'use strict';

// ---------- pictures of the spectators ----------
// Everybody is photographed sitting, clapping and cheering, from the front and from two sides (the other sides are mirror images). One picture holds colour and light, a small
// one says where cloth above the belt (R), below it (G), skin (B) and hair (alpha) take the colours of the person. Heads are photographed by themselves, turned eleven ways, once calm and once shouting, and set on the shoulders while the game
// runs, so that they follow the ball. A table (FANS.K) says where head and hands are in every picture. With it one picture goes over into another without a jump: the trunk is bent to where the head will be, and
// half way the pictures change places.
const FANS={size:2048,tall:3504,px:62,tilt:.14,views:[0,.61,1.22],who:[8,9,10,11,12,13,14,15,16,17,18,19],sit:{w:64,h:100,cols:32,y:0,base:.10},up:{w:89,h:136,cols:23,y:1700,base:.09},head:{w:32,h:42,cols:64,y:3196,base:.135,px:90,n:11,step:.25},held:{y:3408,h:96},clap:4,cheer:6,ready:false,mesh:[],U:null,level:0};
const FAN_WAYS=['lean','back','talk','phone','cup','chin','corn','oh','yell'], FAN_ODDS=[.13,.13,.17,.13,.14,.07,.09,.08,.06], FAN_FACE={phone:1,cup:1,chin:1,oh:1,yell:1};   // ways to sit besides the two captured ones, and how often each is the favourite of somebody (nobody's: the last two). FAN_FACE: hands at the face, so the head stays in the picture
FANS.nIdle=2+FAN_WAYS.length; FANS.nSit=(FANS.nIdle+FANS.clap)*FANS.views.length; FANS.nUp=(FANS.cheer+1)*FANS.views.length; FANS.up0=FANS.nSit*FANS.who.length;   // the last of the standing pictures: on his feet, but quiet
const fanSide=v=>[0,.10,.17][v];   // from the side the knees reach further out than the back
function fanCell(up,i){ const K=up===2?FANS.head:up?FANS.up:FANS.sit; return [(i%K.cols)*K.w,K.y+Math.floor(i/K.cols)*K.h,K.w,K.h,K.base]; }
// Nobody was filmed leaning on his knees, talking to his neighbour or holding up a phone. Those pictures are made from a captured one: the back bends and turns, the head looks elsewhere, and each arm
// reaches for a place, with the elbow where it falls of its own accord.
function fanPoses(F){
  const C=CROWD.C={}, M=F.meta; for(const c of M.clips) C[c[0]]=c; FANS.poses=[]; FANS.who.forEach((who,w)=>{ const p=M.people[who], fit=(LADY[who]?p[8].filter(n=>CALM_SIT.includes(n)):p[8]); FAN_WAYS.forEach((way,k)=>{ const c=C[fit[(w*3+k*2)%fit.length]]; FANS.poses.push({who,way,side:(w+k)%2?1:-1,i:w,from:c[2]+(w*13+k*29)%c[3]}); }); });
  const still={from:0,make(o,Q,P){ const r=M.rest, e=new THREE.Vector3(), nod=new THREE.Quaternion().setFromAxisAngle(e.set(1,0,0),.10); for(let j=0;j<22;j++){ Q[j].set(0,0,0,1); P[j].set(r[j][0]-r[5][0],r[j][1]-r[5][1],r[j][2]-r[5][2]); } Q[5].copy(nod); }}; FANS.still=still; FANS.loops={}; const L=[]; for(const kind of FAN_LOOPS) FANS.loops[kind]=Array.from({length:FAN_LOOP},(_,f)=>{ const o={kind,f,from:C.stand[2],make:fanLoop}; L.push(o); return o; }); return FANS.poses.concat(still,L);   // still: the head upright over nought, looking a little down, as one looks at a game from the seats
}
function fanPose(o,Q,P,chain){   // Q, P: how each of the 22 bones is turned and where it is; the person looks along +z, his left is +x
  const V=(x,y,z)=>new THREE.Vector3(x,y,z), s=o.side, a=(o.i*.37)%1, way=o.way, q=new THREE.Quaternion(), e=new THREE.Euler(), X=V(1,0,0);
  { const up=P[4].clone().sub(P[0]), now=Math.atan2(up.z,up.y), to={lean:.62+.12*a,back:-.24-.08*a,talk:.02,phone:.02+.08*a,cup:-.02-.10*a,chin:.44+.1*a,corn:.10,oh:o.i%2?.42:-.06,yell:.20}[way], turn={talk:.42*s,back:.08*s,cup:-.10*s,corn:.12*s}[way]||0;   // the back
    for(let j=1;j<14;j++){ const k=j<4?j/3:1; q.setFromEuler(e.set((to-now)*k,turn*k,way==='back'?.05*s*k:0,'YXZ')); Q[j].premultiply(q); } chain(); }
  { const f=V(0,0,1).applyQuaternion(Q[5]), yaw=Math.atan2(f.x,f.z), pit=Math.asin(clamp(f.y,-1,1)), Y={talk:.95*s,phone:.08*s,cup:.15*s,corn:-.2*s,back:-.12*s}[way]||0, T={corn:-.28,phone:.02,lean:.04,oh:o.i%2?-.42:.16,yell:.05}[way]??0;   // the head
    for(const [j,k] of [[4,.45],[5,1]]){ q.setFromAxisAngle(V(0,1,0),(Y-yaw)*k); Q[j].premultiply(q); q.setFromAxisAngle(V(-Math.cos(Y),0,Math.sin(Y)),(T-pit)*k); Q[j].premultiply(q); } chain(); }
  const arm=(L,to,pole)=>{   // L: 1 left, -1 right; where the wrist goes and which way the elbow points
    const b=L>0?7:11, A=P[b], l1=P[b+1].distanceTo(A), l2=P[b+2].distanceTo(P[b+1]), d=to.clone().sub(A), n=clamp(d.length(),.12,(l1+l2)*.985); d.normalize(); const c=(l1*l1+n*n-l2*l2)/(2*l1*n), y=pole.clone().addScaledVector(d,-pole.dot(d)).normalize(), E=A.clone().addScaledVector(d,c*l1).addScaledVector(y,Math.sqrt(Math.max(0,1-c*c))*l1), W=A.clone().addScaledVector(d,n);
    q.setFromUnitVectors(P[b+1].clone().sub(A).normalize(),E.clone().sub(A).normalize()); for(let j=b;j<b+3;j++) Q[j].premultiply(q); chain(); q.setFromUnitVectors(P[b+2].clone().sub(P[b+1]).normalize(),W.sub(P[b+1]).normalize()); for(let j=b+1;j<b+3;j++) Q[j].premultiply(q); chain(); };
  const knee=L=>P[L>0?15:19], hip=L=>P[L>0?14:18], thigh=(L,k,up)=>hip(L).clone().lerp(knee(L),k).add(V(0,up,0)), H=P[5], down=V(0,-1,0), out=L=>V(L*.8,-.7,-.3);
  o.hold=null; const hold=(L,kind)=>{ const b=L>0?8:12; o.hold={kind,at:P[b+1].clone().addScaledVector(P[b+1].clone().sub(P[b]).normalize(),.085)}; };
  if(way==='lean'){ for(const L of [1,-1]) arm(L,V(L*.045,knee(L).y+.10,knee(L).z+.07),V(L*.9,-.4,.1)); }                       // elbows on the knees, hands together
  else if(way==='back'){ if(o.i%2) for(const L of [1,-1]) arm(L,V(-L*.12,P[3].y+.02+L*.02,P[3].z+.20),V(L,-.6,.2)); else { arm(s,V(s*.46,P[7].y-.10,P[7].z-.02),V(s*.4,-.2,-1)); arm(-s,thigh(-s,.45,.09),out(-s)); } }   // arms folded, or one along the next seat
  else if(way==='talk'){ arm(s,V(s*.30,P[3].y+.05,P[3].z+.30),out(s)); arm(-s,thigh(-s,.55,.09),out(-s)); }                     // one hand explains
  else if(way==='phone'){ if(o.i%3){ for(const L of [1,-1]) arm(L,V(L*.075,H.y+.02,H.z+.30),V(L*.7,-1,0)); o.hold={kind:'phone',wide:1,at:V(0,H.y+.08,H.z+.33)}; } else { arm(s,V(s*.10,H.y+.04,H.z+.30),V(s*.6,-1,0)); arm(-s,thigh(-s,.5,.09),out(-s)); hold(s,'phone'); } }
  else if(way==='cup'){ arm(s,o.i%3?V(s*.16,P[3].y+.06,P[3].z+.30):V(s*.05,H.y-.09,H.z+.19),out(s)); arm(-s,thigh(-s,.6,.09),out(-s)); hold(s,'cup'); }
  else if(way==='chin'){ arm(s,V(s*.05,H.y-.13,H.z+.11),V(s*.3,-1,.3)); arm(-s,V(s*.10,knee(-s).y+.13,knee(-s).z-.10),V(-s,-.3,0)); }
  else if(way==='oh'){ for(const L of [1,-1]) if(o.i%2) arm(L,V(L*.075,H.y+.03,H.z+.13),V(L*.6,-1,.2)); else arm(L,V(L*.115,H.y+.155,H.z-.015),V(L,.1,.25)); }   // both hands on the head, or the face in the hands
  else if(way==='yell'){ for(const L of [1,-1]) arm(L,V(L*.090,H.y-.015,H.z+.165),V(L,-.45,.1)); }                              // hands round the mouth
  else { arm(s,V(s*.13,P[1].y+.13,P[1].z+.27),out(s)); arm(-s,V(-s*.02,P[1].y+.31,P[1].z+.27),out(-s)); o.hold={kind:'corn',at:V(s*.02,P[1].y+.14,P[1].z+.29)}; }
}
// Four captured ways to cheer are not enough for a whole row on its feet. These are loops of 24 pictures, made like those of the mascot: one fist goes up, both fists shake before the chest, a hand points at the court, hands round
// the mouth, hands clapped over the head, a towel is waved, a jump with both arms up, a phone that films, a board is held up
const FAN_LOOPS=['pump','roar','point','shout','over','wave','jump','film','board'], FAN_LOOP=24;
function fanLoop(o,Q,P,chain){
  const V=(x,y,z)=>new THREE.Vector3(x,y,z), e=new THREE.Euler(), k=o.kind, t=o.f/FAN_LOOP*Math.PI*2, S=Math.sin, C=Math.cos, set=(j,x,y,z)=>Q[j].setFromEuler(e.set(x,y,z,'YXZ')), two=.5-.5*C(2*t), three=.5-.5*C(3*t), B={pump:[.10*C(2*t)-.02,.18,-.05],roar:[-.13+.13*three,.08*S(t),0],point:[.13+.03*S(2*t),.30,.05],shout:[.20+.05*S(2*t),.14*S(t),0],over:[-.05,.05*S(t),.05*S(t)],wave:[-.03,.10*S(t),.06*S(t)],jump:[-.05-.04*two,.07*S(t),0],film:[-.02,.12*S(t),0],board:[-.04,.10*S(t),.04*S(t)]}[k];
  const hop=k==='jump'?.13*Math.max(0,S(2*t-.4)):0, dip={pump:.022*(1-two),roar:.035*three,over:.018*three,jump:.05*Math.max(0,-S(2*t-.4)),wave:.012*two}[k]||.008*(1-C(2*t)), sway={wave:.05,over:.035,point:.02,shout:.03,film:.02,board:.035}[k]*S(t)||.012*S(t);
  for(let j=0;j<22;j++) Q[j].set(0,0,0,1); P[0].set(sway,.924+hop-dip,0); set(0,0,B[1]*.3,0); chain(); for(const [j,a] of [[1,.4],[2,.75],[3,1],[4,.75]]) set(j,B[0]*a,B[1]*a,B[2]*a); for(let j=6;j<14;j++) Q[j].copy(Q[3]); set(5,{pump:-.10,roar:-.20+.08*three,over:-.10,jump:-.16,shout:-.06,board:-.05}[k]||0,B[1]*.6,0); chain();
  for(const s of [1,-1]){ const b=s>0?14:18; skelReach(Q,P,chain,b,V(s*.145,.075+hop*.92,(s>0?.03:-.03)),V(s*.14,0,1),b+3); for(const j of [b+2,b+3]) set(j,hop*2.2,s*.22,0); chain(); }
  const at=P[3], hand=(s,x,y,z,pole)=>skelReach(Q,P,chain,s>0?7:11,V(s*x+at.x,y+hop-dip,z+at.z),pole,s>0?9:13), mix=(a,b,u)=>a+(b-a)*u;
  if(k==='pump'){ hand(-1,mix(.30,.22,two),mix(1.30,1.98,two),mix(.32,.16,two),V(-1,-.5,-.5)); hand(1,.27,1.13+.05*two,.27,V(1,-.7,-.5)); }
  else if(k==='roar'){ for(const s of [1,-1]) hand(s,.27+.02*three,1.20+.11*three,.33,V(s,-.75,-.4)); }
  else if(k==='point'){ hand(-1,.17,1.50+.04*S(4*t),.62,V(-.8,-1,0)); hand(1,.25,1.86+.05*S(2*t),.14,V(1,-.4,-.3)); }
  else if(k==='shout'){ const H=P[5]; for(const s of [1,-1]) skelReach(Q,P,chain,s>0?7:11,V(H.x+s*.105,H.y-.110,H.z+.150),V(s,-.8,.05),s>0?9:13); }
  else if(k==='over'){ for(const s of [1,-1]) hand(s,.055+.24*three,1.99-.05*three,.17,V(s,-.1,-.1)); }
  else if(k==='wave'){ hand(-1,.24+.15*C(3*t),1.93+.03*S(3*t),.12+.10*S(3*t),V(-1,-.3,-.3)); hand(1,.32,1.62+.06*S(t),.20,V(1,-.8,-.3)); }
  else if(k==='jump'){ for(const s of [1,-1]) hand(s,.30+.03*two,1.93+.03*two,.10,V(s,-.3,-.2)); }
  else if(k==='film'){ const H=P[5]; for(const s of [1,-1]) skelReach(Q,P,chain,s>0?7:11,V(H.x+s*.080,H.y-.010,H.z+.32),V(s*.8,-1,0),s>0?9:13); }
  else for(const s of [1,-1]) hand(s,.33,1.84+.05*S(2*t),.16,V(s,-.4,-.3));
}
// who cheers how, once he stands. Those with fists (their hands are modelled that way) shake them, the others have open hands; the older ones clap. The first way is also the one in his pictures (fanShots)
const FAN_UP={8:['pump','roar','fists','jump'],9:['roar','pump','fists','jump'],10:['over','jump','arms_up','shout','point','joy'],11:['stand_clap','over','shout','stand_clap'],12:['shout','point','arms_up','over','stand_clap'],13:['stand_clap','over','stand_clap'],14:['arms_up','film','joy','over','wave','shout'],15:['joy','over','stand_clap','wave','film','arms_up'],16:['pump','jump','fists','roar'],17:['stand_clap','over','stand_clap','film'],18:['jump','pump','fists'],19:['jump','wave','arms_up','over']};
const FAN_BOARD=[10,14,16,19];
function fanProps(L,k,c,s){   // phones, cups and popcorn, where the hands are in each picture
  const G=[], C=[], col=new THREE.Color(), M=new THREE.Matrix4(), T=new THREE.Matrix4(), put=(g,hex)=>{ g.applyMatrix4(M); col.set(hex); for(let i=0;i<g.attributes.position.count;i++) C.push(col.r,col.g,col.b); G.push(g); };
  for(const [,,,v,up,cell,o] of L) if(o&&o.hold){ const [x,y,w,h,base]=fanCell(up,cell), X=(x+w/2)*k+fanSide(v), Y=-(y+h)*k+base, p=o.hold.at, i=o.i; M.makeTranslation(X,Y*c,-Y*s).multiply(T.makeRotationY(-FANS.views[v])).multiply(T.makeTranslation(p.x,p.y,p.z));
    if(o.hold.kind==='phone'){ const W=o.hold.wide?.165:.080, H=o.hold.wide?.080:.165; put(hoopBox(W,H,.012,0,0,0),['#1b1d24','#dfe3ea','#2d4f8f','#c9a0ae'][i%4]); put(hoopBox(W*.94,H*.92,.004,0,0,-.009),'#a9d2ff'); put(hoopBox(.022,.022,.006,W*.32,H*.30,.008),'#ffffff'); }
    else if(o.hold.kind==='cup'){ const a=[['#d8dbe0','#b01e30'],['#b01e30','#f2f2f2'],['#2458a8','#f2f2f2']][i%3]; put(hoopTube([0,-.07,0],[0,.065,0],.036,10,.046),a[0]); put(hoopTube([0,-.02,0],[0,.03,0],.0405,10,.044),a[1]); put(hoopTube([0,.065,0],[0,.078,0],.048,10),'#f4f4f4'); put(hoopTube([.01,.07,0],[.025,.15,0],.005,5),'#e8e8e8'); }
    else { for(let j=0;j<5;j++) put(hoopBox(.026,.15,.10,(j-2)*.026,0,0),j%2?'#f3efe6':'#b8202f'); for(let j=0;j<9;j++){ const g=new THREE.SphereGeometry(.024,6,4); g.translate((j%3-1)*.036,.082+(j%2)*.014,(Math.floor(j/3)-1)*.032); put(g,j%2?'#f6dc92':'#fbeec2'); } } }
  const g=hoopMerge(G); g.setAttribute('aC',new THREE.Float32BufferAttribute(C,3)); return g;
}
function fanShots(){   // what has to be photographed: [person, clip, frame, view, standing, number of the cell, how he was posed, head left out, how much of his body is in the shape of somebody who stands and how much his face shouts (crowdMien)]
  const C=CROWD.C, P=CROWD.F.meta.people, L=[];
  FANS.who.forEach((who,w)=>{ const p=P[who], fit=(LADY[who]?p[8].filter(n=>CALM_SIT.includes(n)):p[8]).filter(n=>n!==p[6]), sits=[p[6],fit[w%fit.length]||p[6]], cl=C[w%2?'clap1':'clap0'], way=FAN_UP[who][0], loop=FANS.loops[way], up=loop?['',0,loop[0].row,FAN_LOOP]:C[way], beat={pump:.5,jump:.5,over:1/3,roar:1/3}[way]||1; let n=w*FANS.nSit, u=w*FANS.nUp;
    for(const s of sits) for(let v=0;v<3;v++) L.push([who,C[s],(w*17)%C[s][3],v,0,n++,null,1,0]);
    for(const o of FANS.poses) if(o.who===who) for(let v=0;v<3;v++) L.push([who,['',0,o.row,1],0,v,0,n++,o,FAN_FACE[o.way]?0:1,crowdMien(0,o.way==='yell'?1:0)]);
    for(let f=0;f<FANS.clap;f++) for(let v=0;v<3;v++) L.push([who,cl,14+f,v,0,n++,null,1,0]);
    for(let f=0;f<FANS.cheer;f++) for(let v=0;v<3;v++) L.push([who,up,loop?Math.round(f*FAN_LOOP*beat/2/(FANS.cheer-1)):8+f*3,v,1,u++,null,1,crowdMien(1,1),loop?1.15/beat:1]);
    for(let v=0;v<3;v++) L.push([who,C.stand,(w*41)%C.stand[3],v,1,u++,null,1,crowdMien(1,0)]); }); return L;
}
function fanKeys(all){   // for every picture: where the neck ends and how the head is turned (0: after the ball, 9: it is in the picture), and where the higher hand is
  const D=CROWD.U.tBones.value.image.data, bp=CROWD.F.raw('bp'), W=1024, K=new Float32Array(W*8), ct=Math.cos(FANS.tilt), st=Math.sin(FANS.tilt), at=(row,j)=>{ const d=(row*22+j)*12, x=bp[j*3], y=bp[j*3+1], z=bp[j*3+2]; return [0,4,8].map(i=>D[d+i]*x+D[d+i+1]*y+D[d+i+2]*z+D[d+i+3]); };
  for(const [,clip,f,v,up,cell,o,cut,,beat] of all){ const row=clip[2]+f, c=Math.cos(FANS.views[v]), s=-Math.sin(FANS.views[v]), flat=p=>[p[0]*c+p[2]*s,p[1]*ct-(p[2]*c-p[0]*s)*st], i=(up?FANS.up0:0)+cell, h=flat(at(row,5)); K.set([h[0],h[1],cut?(o&&o.way==='talk'?.95*o.side:0):9,beat||1],i*4);
    const H=[[8,9],[12,13]].map(([a,b])=>{ const e=flat(at(row,a)), w=flat(at(row,b)), l=Math.hypot(w[0]-e[0],w[1]-e[1])||1; return [w[0]+(w[0]-e[0])/l*.07,w[1]+(w[1]-e[1])/l*.07]; }); K.set(H[0][1]>H[1][1]?H[0]:H[1],(W+i)*4); }
  const t=new THREE.DataTexture(K,W,2,THREE.RGBAFormat,THREE.FloatType); t.needsUpdate=true; return t;
}
// Things they hold up when they jump to their feet: towels (white, red, blue for the guests), a foam finger, boards with a word on them. Painted, not photographed
const HELD={towel:[64,60],finger:[48,92],sign:[128,76],n:14}, SIGNS=[['加油','#f6f2ea','#b3152a'],['必胜','#a81729','#fff6ea','#ffc04a'],['MVP','#f6f2ea','#17181c','#b3152a'],['赤焰','#1b1c22','#ffb13b','#e0402c'],['防守!','#f3efe4','#1c2a44','#b3152a'],['GO BLAZE','#a81729','#fff6ea','#ffc04a'],['扣一个','#f3c64c','#17181c','#b3152a'],['好球!','#e9e6dc','#17181c'],['冠军','#a81729','#ffcf4a'],['LOUD','#f3c64c','#a81729','#17181c']];
function heldRect(k){ return k<4?[(k-1)*64,0,...HELD.towel]:k===4?[192,0,...HELD.finger]:[240+(k-5)*128,0,...HELD.sign]; }   // 1 to 3 towels, 4 the finger, 5 and up the boards: where they are in the strip
function heldArt(){
  const c=document.createElement('canvas'); c.width=FANS.size; c.height=FANS.held.h; const g=c.getContext('2d');
  [['#d8d2c6','#9c1424'],['#9c1424','#e6dfd2'],['#1f4c9c','#e6dfd2']].forEach(([a,b],i)=>{ const [x,y,w,h]=heldRect(i+1); g.save(); g.translate(x,y); g.beginPath(); g.moveTo(2,h*.40); g.bezierCurveTo(w*.16,h*.36,w*.22,h*.05,w*.44,h*.14); g.bezierCurveTo(w*.66,h*.23,w*.76,h*.02,w-3,h*.07); g.bezierCurveTo(w-8,h*.34,w-1,h*.62,w-6,h*.90); g.bezierCurveTo(w*.74,h*.99,w*.66,h*.78,w*.46,h*.88); g.bezierCurveTo(w*.24,h*.98,w*.16,h*.62,2,h*.60); g.closePath(); g.fillStyle=a; g.fill(); g.clip();   // a towel in the air, gathered in the hand on the left
    g.fillStyle=b; g.fillRect(w-15,0,5,h); i<2?flameSign(g,w*.52,h*.50,24,b,a,b):wolfSign(g,w*.52,h*.50,22,b,a); for(let j=0;j<4;j++){ const q=g.createLinearGradient(w*(.10+j*.22),0,w*(.32+j*.22),h*.30); q.addColorStop(0,'rgba(0,0,0,0)'); q.addColorStop(.5,j%2?'rgba(0,0,0,.30)':'rgba(255,255,255,.16)'); q.addColorStop(1,'rgba(0,0,0,0)'); g.fillStyle=q; g.fillRect(0,0,w,h); } g.restore(); });
  { const [x,y,w,h]=heldRect(4); g.save(); g.translate(x,y); const hand=o=>{ g.beginPath(); g.moveTo(8-o,h-3+o*.5); g.lineTo(7-o,52-o); g.quadraticCurveTo(8-o,42-o,15-o,42-o); g.lineTo(15-o,14); g.quadraticCurveTo(15-o,4-o,22,4-o); g.quadraticCurveTo(29+o,4-o,29+o,14); g.lineTo(29+o,40-o); g.quadraticCurveTo(42+o,40-o,42+o,54); g.lineTo(39+o,h-3+o*.5); g.closePath(); }; hand(2); g.fillStyle='#ffffff'; g.fill(); hand(-1); g.fillStyle='#a81626'; g.fill(); fitText(g,'1',17,56,14,24,{}); g.restore(); }
  SIGNS.forEach((_,i)=>{ const [x,y,w,h]=heldRect(i+5); g.save(); g.translate(x+3,y+3); signArt(g,w-6,h-6,i); g.restore(); }); return c;
}
function signArt(g,W,H,i){   // a board made at home: a sheet of card, thick letters that are not quite straight, underlined, with a star or a flame beside them
  const [t,a,b,c]=SIGNS[i], han=/[^\x00-\x7f]/.test(t), k=H/152, r=((i*37)%11-5)*.011; g.fillStyle='#d9d2c4'; g.fillRect(0,0,W,H); g.fillStyle=a; g.fillRect(3*k,3*k,W-6*k,H-6*k); const q=g.createLinearGradient(0,0,W,H); q.addColorStop(0,'rgba(255,255,255,.16)'); q.addColorStop(1,'rgba(0,0,0,.14)'); g.fillStyle=q; g.fillRect(0,0,W,H);
  g.save(); g.translate(W/2,H/2); g.rotate(r); g.translate(-W/2,-H/2); fitText(g,t,22*k,(han?22:30)*k,W-44*k,(han?92:74)*k,{han,col:b,wide:1.5}); g.strokeStyle=c||b; g.lineWidth=7*k; g.lineCap='round'; g.beginPath(); g.moveTo(34*k,126*k); g.quadraticCurveTo(W*.5,(118+(i*5)%9)*k,W-36*k,124*k); g.stroke(); g.restore(); if(i%3===1) flameSign(g,W-26*k,26*k,36*k,c||b,a,c||b);
}
function fanBake(rn){
  const N=FANS.size, NT=FANS.tall, k=1/FANS.px, c=Math.cos(FANS.tilt), s=Math.sin(FANS.tilt), sc=new THREE.Scene(), cam=new THREE.OrthographicCamera(0,N*k,0,-NT*k,1,200), by={}, junk=[];
  cam.position.set(0,s*100,c*100); cam.lookAt(0,0,0); cam.updateMatrixWorld();
  const all=fanShots(); for(const q of all) (by[q[0]]||(by[q[0]]=[])).push(q); FANS.K=fanKeys(all); FANS.who.forEach((who,w)=>{ for(const loud of [0,1]) for(let j=0;j<FANS.head.n;j++) by[who].push([who,['',0,FANS.still.row,1],0,(j-(FANS.head.n-1)/2)*FANS.head.step,2,(w+loud*FANS.who.length)*FANS.head.n+j,null,0,crowdMien(0,loud)]); });
  const mat=m=>new THREE.ShaderMaterial({defines:{BAKE:m,MIEN:1},uniforms:CROWD.matFan.uniforms,vertexShader:CROWD_VERT,fragmentShader:FAN_BAKE,side:THREE.DoubleSide,toneMapped:false}), M=[mat(0),mat(1)], O=[];
  // Baked strip by strip with four samples a point: only then the outlines are smooth, and the whole of it at once would take a phone more than 200 MB
  const {sit,up,head}=FANS, cuts=[0,4*sit.h,8*sit.h,12*sit.h,up.y,up.y+4*up.h,up.y+8*up.h,head.y,NT], most=cuts.reduce((m,y,i)=>i?Math.max(m,y-cuts[i-1]):0,0);
  for(const who in by){ const S=crowdSet(CROWD.F,+who,0,true); S.mesh.parent.remove(S.mesh); junk.push(S.g); for(let n=0;n<cuts.length-1;n++){ const L=by[who].filter(q=>{ const y=fanCell(q[4],q[5])[1]; return y>=cuts[n]&&y<cuts[n+1]; }), g=new THREE.InstancedBufferGeometry(), a=new Float32Array(L.length*28); if(!L.length) continue; g.setIndex(S.g.index); for(const j in S.g.attributes) if(!CROWD_IN.includes(j)) g.setAttribute(j,S.g.attributes[j]);
    L.forEach(([,clip,f,v,up,cell,,cut,mien],i)=>{ const [x,y,w,h,b0]=fanCell(up,cell), H=up===2, S=H?FANS.head.px/FANS.px:1, base=b0*S, e=H?0:fanSide(v), X=(x+w/2)*k+e, Y=-(y+h)*k+base; a.set([X,Y*c,-Y*s,H?v:-FANS.views[v],clip[2],clip[3],clip[2],clip[3],clip[2],clip[3],0,0,S,1,f,0,1,1,1,1,w*k/2,e,h*k-base,0,base,mien,1,H?3:cut?2:1],i*28); });   // the last number: everything, all but the head, the head alone
    const b=new THREE.InstancedInterleavedBuffer(a,28,1); CROWD_IN.forEach((n,i)=>g.setAttribute(n,new THREE.InterleavedBufferAttribute(b,4,i*4))); g.instanceCount=L.length; const o=new THREE.Mesh(g,M[0]); o.frustumCulled=false; o.userData.n=n; sc.add(o); O.push(o); junk.push(g); } }
  const props=[0,1].map(b=>new THREE.ShaderMaterial({vertexShader:'attribute vec3 aC; varying vec3 vA,vM; void main(){ vA=aC; vM=normal; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',fragmentShader:b?'void main(){ gl_FragColor=vec4(0.); }':'varying vec3 vA,vM; void main(){ gl_FragColor=vec4(vA*(.78+.22*clamp(vM.y+vM.z*.5,0.,1.)),1.); }',side:THREE.DoubleSide,toneMapped:false})), held=new THREE.Mesh(fanProps(all,k,c,s),props[0]); held.frustumCulled=false; sc.add(held); junk.push(held.geometry);
  const art=new THREE.CanvasTexture(heldArt()), strip=[0,1].map(b=>new THREE.ShaderMaterial({uniforms:{t:{value:art}},vertexShader:'varying vec2 q; void main(){ q=uv; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',fragmentShader:b?'void main(){ gl_FragColor=vec4(0.); }':'uniform sampler2D t; varying vec2 q; void main(){ vec4 c=texture2D(t,q); vec3 a=c.rgb*(c.rgb*(c.rgb*.305306011+.682171111)+.012522878); gl_FragColor=vec4(sqrt(a*.92)*c.a,c.a); }',side:THREE.DoubleSide,toneMapped:false})), sg=new THREE.PlaneGeometry(1,1); { const p=sg.attributes.position, y0=-FANS.held.y*k, y1=y0-FANS.held.h*k; for(let i=0;i<4;i++){ const y=p.getY(i)>0?y0:y1; p.setXYZ(i,(p.getX(i)+.5)*N*k,y*c,-y*s); } } const paint=new THREE.Mesh(sg,strip[0]); paint.frustumCulled=false; sc.add(paint); junk.push(sg,art,...strip);
  const copy=new THREE.ShaderMaterial({uniforms:{t:{value:null},v:{value:new THREE.Vector2()}},vertexShader:'uniform vec2 v; varying vec2 q; void main(){ q=vec2(uv.x,v.x+uv.y*v.y); gl_Position=vec4(position.xy*2.,0.,1.); }',fragmentShader:'uniform sampler2D t; varying vec2 q; void main(){ gl_FragColor=texture2D(t,q); }',depthTest:false,depthWrite:false,blending:THREE.NoBlending,toneMapped:false}), cs=new THREE.Scene(), cq=new THREE.Mesh(new THREE.PlaneGeometry(1,1),copy); cq.frustumCulled=false; cs.add(cq); junk.push(cq.geometry,copy);
  const shot=(size,m,type)=>{ held.material=props[M.indexOf(m)]; paint.material=strip[M.indexOf(m)]; const f=size/N, t=new THREE.WebGLRenderTarget(size,NT*f,{minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter,format:THREE.RGBAFormat,type,depthBuffer:false,stencilBuffer:false,generateMipmaps:false}), T=new (rn.capabilities.isWebGL2?THREE.WebGLMultisampleRenderTarget:THREE.WebGLRenderTarget)(size,most*f,{minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,format:THREE.RGBAFormat,stencilBuffer:false}); T.samples=4; T.texture.generateMipmaps=false; rn.setClearColor(0,0);
    for(let n=0;n<cuts.length-1;n++){ const y0=cuts[n], y1=y0+most; for(const o of O){ o.material=m; o.visible=o.userData.n===n; } held.visible=n<4; paint.visible=n===cuts.length-2; cam.top=-y0*k; cam.bottom=-y1*k; cam.updateProjectionMatrix(); rn.setRenderTarget(T); rn.clear(); rn.render(sc,cam);
      const h=(cuts[n+1]-y0)*f; copy.uniforms.t.value=T.texture; copy.uniforms.v.value.set(1-h/T.height,h/T.height); t.viewport.set(0,(NT-cuts[n+1])*f,size,h); t.texture.generateMipmaps=n===cuts.length-2; rn.setRenderTarget(t); rn.render(cs,cam); }
    rn.setRenderTarget(null); t.viewport.set(0,0,size,NT*f); T.dispose(); return t.texture; };
  const was=rn.shadowMap.autoUpdate, wipe=rn.autoClear; rn.shadowMap.autoUpdate=rn.autoClear=false; FANS.A=shot(N,M[0],THREE.UnsignedByteType); FANS.B=shot(N/2,M[1],THREE.UnsignedShort4444Type);   // which cloth takes a colour needs no fine steps: half the memory
  rn.shadowMap.autoUpdate=was; rn.autoClear=wipe; for(const g of junk) g.dispose(); for(const m of M.concat(props)) m.dispose();
}
const FAN_BAKE=`
#include <common>
${CROWD_LIGHT}
uniform sampler2D map; varying vec3 vN,vP,vTint; varying vec2 vUv,vCell,vCut; varying vec4 vC,vBox; varying float vAo,vFlag;
void main(){
  if(abs(vCell.x+vBox.y)>vBox.x-.03||vCell.y>vBox.z-.03||vCell.y<-vBox.w+.02||vCut.x>1.5&&(vCut.x<2.5?vCut.y>.5:vCut.y<.3)) discard;   // nobody reaches into the picture of his neighbour; and the head is taken off, or it is all there is
  vec4 t=texture2D(map,vUv,-.5); if(t.a<.25) discard; float w=clamp(2.-t.a*2.,0.,1.);   // between the hairs there is nothing
  vec3 a=t.rgb; a=a*(a*(a*.305306011+.682171111)+.012522878); vec3 n=normalize(vN);
#if BAKE==0
  a*=mix(1.,crowdFold(a.g),w); a*=folk(n,vec3(.20,.76,.62),n.z,0.)*vAo; gl_FragColor=vec4(sqrt(clamp(a,0.,1.)),1.);
#else
  gl_FragColor=vec4(vFlag>.5&&vFlag<1.5?w:0.,vFlag>1.5&&vFlag<2.5?w:0.,vFlag>3.5?w:0.,vFlag>2.5&&vFlag<3.5?w:0.);
#endif
}`;
// Everybody in the stands wears a band with a lamp on his wrist, and all of them together are one screen round the hall (PIX in stage.js). Where a place lies on it: x, metres round the hall (160 in all, from the
// near side towards the home side, over the corners as if they were 15 m long), and which row of the picture (32: 12 of the lower stands, 9 and 9 of the tiers, dark ones between them), both from 0 to 1.
const PIX_GLSL=`vec2 pixAt(vec3 p){ vec2 q=vec2(p.x,p.z-14.); float o=0.; if(q.y<-16.||q.x<0.&&q.y<=16.){ q=-q; o=80.; } float w=atan(max(q.y-16.,0.),max(abs(q.x)-9.,0.)+1e-4)*9.549; o+=q.y<=16.?q.y+16.:q.x>9.?32.+w:q.x>-9.?56.-q.x:80.-w;
  return vec2(o/160.,(p.y<7.?max(p.y*2.-.5,.5):p.y<9.7?12.5:p.y<16.?13.5+(p.y-9.95)/.62:23.5+(p.y-17.6)/.74)/32.); }`;
function pixAt(x,y,z){ let a=x, b=z-BOWL.cz, o=0; if(b<-16||a<0&&b<=16){ a=-a; b=-b; o=80; } const w=Math.atan2(Math.max(b-16,0),Math.max(Math.abs(a)-9,0)+1e-4)*9.549; o+=b<=16?b+16:a>9?32+w:a>-9?56-a:80-w; return [o/160,(y<7?Math.max(y*2-.5,.5):y<9.7?12.5:y<16?13.5+(y-9.95)/.62:23.5+(y-17.6)/.74)/32]; }
const FAN_VERT=`
#include <common>
attribute vec4 iP,iA,iT,iL; uniform highp sampler2D tK; uniform float uTime,uLevel,uShowT,uWave,uShade; uniform vec2 uRow2,uBeat,uEnd,uRun; uniform vec3 uLook,uNearD; uniform vec4 uMood; uniform sampler2D tPix; uniform float uPix; varying vec3 vG; varying vec2 vUv; varying vec3 vT,vB,vH; varying float vS,vL,vD;
${CROWD_HAIR}
${CROWD_NEAR}
${PIX_GLSL}
vec4 key(float c,int k){ return texelFetch(tK,ivec2(int(c+.5),k),0); }
float rnd(float n){ return fract(sin(n)*43758.5453); }
float turn(float a){ return mod(a+PI,PI2)-PI; }
vec2 spin(vec2 e,float a){ float s=sin(a),c=cos(a); return vec2(e.x*c-e.y*s,e.x*s+e.y*c); }
float way(float k,float ph,float own){ float r=rnd(ph*57.3+k*1.93); if(r<.45) return own; r=floor(fract(r*7.31)*6.); return r>4.5?float(CHIN):r; }   // how he sits in the k-th stretch of time: his own way half of the time, otherwise one that needs nothing in the hands
#define GO(C,S) if(S>0.){ L=key(C,0); H=mix(H,L.xy,S); if(S>.5){ c=C; K=L; } }
void main(){
  // position: x and height in the picture, z: 0 body, 1 head, 2 what he holds up. iP: place, facing. iA: number of the person + 16 x what he holds up + 256 for a guest, his chance (0..1), size, how dark his row is
  float ph=iA.y, id=mod(iA.x,16.), hold=mod(floor(iA.x/16.),16.), guest=step(255.5,iA.x), own=mod(floor(abs(iL.w)-.5),32.), t=uTime*(.85+.3*fract(ph*13.7))+ph*40., part=position.z;
  vec2 d=cameraPosition.xz-iP.xz, q=position.xy, w, uv, P2; float D=length(d), a=turn(atan(d.x,d.y)-iP.w), m=a<0.?-1.:1., b=abs(a)+(fract(ph*31.)-.5)*.30, v=b<.30?0.:b<.91?1.:2.; if(v<.5&&iL.w<0.) m=-m;   // from the front half of them are mirror images
  float s=iA.z*(D<2.4||abs(iL.w)>32.&&distance(cameraPosition,iP.xyz+vec3(0.,.7,0.))<(abs(iL.w)>96.?uNearD.z:abs(iL.w)>64.?uNearD.y:uNearD.x)?0.:1.), off=0.;   // from close by the front rows are bodies (courtside.js)
  // what he does, one thing over the other: he changes how he sits every few seconds, moves to the edge of the seat, takes his head in his hands, claps, stands, jumps
  float lv=max(guest>.5?uMood.z:uLevel,uEnd.y*step(15.5,(iP.z-14.)*uEnd.x)*step(abs(iP.x),9.5)), pace=.10+.08*fract(ph*41.3), T=uTime*pace+ph*131., k=floor(T), S0=id*float(NSIT)+v, U0=float(UP0)+id*float(NUP)+v;
  float c=S0+3.*way(k,ph,own), c1=S0+3.*way(k+1.,ph,own), g=smoothstep(0.,1.,1.-(1.-fract(T))/(pace*.6)); vec4 K=key(c,0), L; vec2 H=K.xy; GO(c1,g)
  g=smoothstep(0.,.2,uMood.x-.15-fract(ph*5.7)*.85)*(1.-guest); c1=fract(ph*19.3); c1=S0+3.*(c1<.45?float(LEAN):c1<.7?float(YELL):c1<.85?float(CHIN):0.); GO(c1,g)
  float o=smoothstep(0.,.2,uMood.y-.15-fract(ph*9.1)*.85)*(1.-guest); c1=S0+3.*(fract(ph*29.7)<.7?float(OH):float(LEAN)); GO(c1,o)
  float ch=smoothstep(0.,.05,uBeat.y-fract(ph*7.3))*(1.-guest); g=max(ch,own==float(PHONE)?0.:smoothstep(0.,.08,lv-.10-fract(ph*7.3)*.55)); c1=S0+3.*(float(NIDLE)+(ch>.5?min(floor(fract(uBeat.x+fract(ph*13.7)*.10)*float(CLAP)),float(CLAP)-1.):mod(floor(t*7.5),float(CLAP)))); GO(c1,g)
  g=smoothstep(0.,.12,uMood.w-fract(ph*17.1))*(1.-guest); c1=U0+3.*float(CHEER); GO(c1,g)
  float on=smoothstep(0.,.45,lv-(.30+ph*1.15)), r=turn(atan(iP.x,iP.z-14.)-uRun.x)*2.6; on=max(on,uRun.y*max(0.,1.-r*r));   // the last: the wave that runs round the hall
  if(on>0.){ float f=t*6.5*key(U0,0).w, n=float(2*CHEER-2), f0=mod(floor(f),n), f1=mod(f0+1.,n); f0=f0>float(CHEER)-.5?n-f0:f0; f1=f1>float(CHEER)-.5?n-f1:f1; vec4 A=key(U0+3.*f0,0), B=key(U0+3.*f1,0); f=fract(f); H=mix(H,mix(A.xy,B.xy,f),on); if(on>.5){ c=U0+3.*(f<.5?f0:f1); K=f<.5?A:B; } }
  float up=step(float(UP0)-.5,c); vec2 M=vec2(m,1.), W=(H-K.xy)*M; vec4 G=up>.5?vec4(KUP):vec4(KSIT);   // W: how far the head in this picture is from where it should be by now
  if(part<.5){   // the body: three heights, the feet stay, the seat gives a little, the shoulders go with the head
    float base=up>.5?BUP:BSIT, hip=up>.5?.95:.45, i=up>.5?c-float(UP0):c; w=G.xy/PXM; float y=q.y<.5?-base:q.y<1.5?hip:w.y-base; g=q.y<.5?0.:q.y<1.5?.35:.35+.65*(y-hip)/max(K.y-hip,.2); r=floor(i/G.z+.001);
    P2=vec2(((q.x-.5)*w.x-(v<.5?0.:v<1.5?.10:.17))*m*(.95+.12*fract(ph*17.9)),y)+W*vec2(g,mix(g,1.,up)); uv=vec2((i-r*G.z+q.x)*G.x,G.w+r*G.y+G.y-(y+base)*PXM); }
  else if(part<1.5){   // the head: after the ball, now and then somewhere else, or as the picture wants it
    if(K.z>5.) s=0.; if(abs(K.z)>.01) g=m*(K.z-(v<.5?0.:v<1.5?.61:1.22)); else { r=rnd(ph*91.+floor(T*1.7)); g=r<.12?(r/.12-.5)*2.2:clamp(turn(atan(uLook.x-iP.x,uLook.z-iP.z)-iP.w),-1.15,1.15); g-=a; } g+=o*.35*sin(uTime*6.5+ph*9.);
    g=clamp(floor(g/HSTEP+.5),-float(HN/2),float(HN/2))+float(HN/2)+(id+(on>.5&&fract(t*.8+ph*5.)<.75?float(NWHO):0.))*float(HN); vec4 F=vec4(KHEAD); r=floor(g/F.z+.001); uv=vec2((g-r*F.z+q.x)*F.x,F.w+r*F.y+(1.-q.y)*F.y);
    P2=vec2(H.x*m,H.y)+spin(vec2((q.x-.5)*F.x/HPX,q.y*F.y/HPX-HBASE),(fract(ph*61.7)-.5)*.16+.05*sin(t*.9)); off=.03; }
  else {   // what he holds up: a towel that is whirled round, the foam finger, a board over the head
    g=smoothstep(.6,.95,on)*step(.5,hold); if(g<=0.) s=0.; vec4 N=key(c,1); vec2 h=N.xy*M+W*1.2, e; off=.06; vec4 F=hold<3.5?vec4((hold-1.)*64.,0.,64.,60.):hold<4.5?vec4(192.,0.,48.,92.):vec4(240.+(hold-5.)*128.,0.,128.,76.); uv=F.xy+vec2(q.x,1.-q.y)*F.zw; uv.y+=HELDY;
    if(hold<3.5){ r=t*(7.5+2.*fract(ph*3.3)); P2=h+vec2(cos(r),.30*sin(r)+.20)*q.x*.52*g+vec2(.06*sin(r)*q.x,(q.y-.5)*.44*g-.20*q.x*q.x*g); }
    else if(hold<4.5) P2=h+spin(vec2((q.x-.5)*.34,q.y*.65-.07)*g,.30*sin(t*4.7)-.12*sign(h.x)); else P2=vec2(H.x*m,H.y+.70)+spin(vec2(q.x-.5,(q.y-.5)*.6)*g,.06*sin(t*3.1)); }
  P2.x+=(sin(t*.7)*.022+(fract(ph*23.3)-.5)*.10)*max(P2.y-.5,0.); P2.y+=ch*(1.-up)*.035*abs(sin(uBeat.x*PI))+on*abs(sin(t*4.2))*.09*fract(ph*3.7);
  vec3 P=iP.xyz+(vec3(d.y,0.,-d.x)*P2.x+vec3(d.x,0.,d.y)*off)/max(D,.01)*s; P.y+=P2.y*s; vUv=vec2(uv.x,float(TALL)-uv.y)/vec2(float(SIZE),float(TALL));
  vT=iT.rgb; vB=iL.rgb; { float h=floor(iT.a*.5); vS=iT.a-2.*h; vH=hair(h*h/256.); } vec3 l=vec3(0.,13.,clamp(P.z,3.,25.))-P; vL=iA.w*(230./(100.+dot(l,l)))*mix(uRow2.x,uRow2.y,smoothstep(.5,6.,iP.y))*(1.-crowdNear()*(.12+.16*smoothstep(2.5,7.,iP.y)))*mix(.50-.16*crowdDeep(),1.,smoothstep(.15,.85+.35*crowdDeep(),P2.y))*(1.+uWave*(1.1*smoothstep(.2,1.,sin((P.x+P.z)*.32-uShowT*5.))-.18)); vD=distance(P,cameraPosition); vG=vec3(0.); if(uPix>.004){ vG=texture2D(tPix,pixAt(iP.xyz)).rgb; vG*=vG*vec3(1.,.74,1.)*(uPix*mix(.45,1.,smoothstep(.2,1.,P2.y))); }   // vG: the light of the bands around him
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`;
const FAN_FRAG=`
#include <common>
#include <dithering_pars_fragment>
uniform sampler2D tA,tB; uniform vec3 uFolk,fogColor; uniform float fogNear,fogFar,uSat; varying vec3 vG; varying vec2 vUv; varying vec3 vT,vB,vH; varying float vS,vL,vD;
${CROWD_SOFT}
void main(){
  vec2 e=fwidth(vUv)*vec2(float(SIZE),float(TALL)); float l=max(1.,log2(max(e.x,e.y))-.6); vec4 c=texture2D(tA,vUv,-.6), k=textureLod(tB,vUv,l-1.)/max(textureLod(tA,vUv,l).a,.03); float v=clamp((c.a-.5)/max(fwidth(c.a),.001)+.5,0.,1.); if(v<.12) discard; vec3 a=c.rgb/c.a; k=clamp(k*1.7-.12,0.,1.); a*=a; a*=mix(vec3(1.),vT,k.r)*mix(vec3(1.),vB,k.g)*mix(vec3(1.),vec3(1.06,.97,.90)*vS,k.b)*mix(vec3(1.),vH,k.a);
  a=mix(vec3(dot(a,vec3(.25,.62,.13))),a,uSat); gl_FragColor=vec4(crowdSoft(a*uFolk*vL+(a*.8+.05)*vG,vD),v); gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,smoothstep(fogNear,fogFar,vD));
  #include <tonemapping_fragment>
  #include <encodings_fragment>
  #include <dithering_fragment>
}`;
const STANDS=[];   // people, seats, tiers and roof in parts, each with the box it fills
function standsPart(o,box,...more){ o.frustumCulled=false; o.userData.box=box.expandByScalar(1.3); if(more.length) o.userData.boxes=[box,...more.map(b=>b.expandByScalar(1.3))]; STANDS.push(o); }   // more: further boxes, where the part is in pieces that lie away from each other
function standsRing(o){   // what runs all round the hall has a box for each of its nine parts (two sides, two ends, four corners, the middle): the camera of the game looks down on the court and sees none of the upper ones, while one box round the whole ring would always be in sight
  const g=o.geometry, P=g.attributes.position, I=g.index?g.index.array:null, n=I?I.length:P.count, B=[], a=BOWL.X-BOWL.R, b=BOWL.Z-BOWL.R, v=new THREE.Vector3();
  for(let i=0;i<n;i+=3){ let x=0, z=0; for(let k=0;k<3;k++){ const j=I?I[i+k]:i+k; x+=P.getX(j); z+=P.getZ(j); } x/=3; z=z/3-BOWL.cz; const sx=Math.abs(x)>a, sz=Math.abs(z)>b, r=sx&&sz?4+(x>0?0:1)+(z>0?0:2):sx?(x>0?0:1):sz?(z>0?2:3):8, box=B[r]||(B[r]=new THREE.Box3()); for(let k=0;k<3;k++) box.expandByPoint(v.fromBufferAttribute(P,I?I[i+k]:i+k)); }
  o.frustumCulled=false; o.userData.boxes=B.filter(Boolean); STANDS.push(o);
}
function standsSee(f,cam){   // from crowdUpdate: what the camera does not see costs nothing. The parts are long and flat, a sphere round them (three.js) is seen nearly always
  let cut=1e9; if(cam){ const n=GFX.near, p=cam.position, x=Math.max(BOWL.X-.45,p.x-n); if(!(n<=.1||p.x<BOWL.X-.3||p.x-x<.05||cam.matrixWorld.elements[8]<.2)) cut=x; }   // the camera of the game hangs over the near stands, and the picture of the stands begins at a plane along their front edge (gfxNear in gfx.js, the same conditions): what lies behind that plane is not drawn at all
  for(const o of STANDS){ const U=o.userData, L=U.boxes, c=o.layers.mask===1<<L_STANDS?cut-(o.name==='fans'?1.45:U.box?1.3:0):1e9; let on=CROWD.on||o.name!=='fans';   // the boxes of the parts are 1.3 m larger than what is in them; people count as cut away from 15 cm before the plane, as their bodies do (frontStep)
    if(on){ if(L){ on=false; for(const b of L) if(b.min.x<=c&&f.intersectsBox(b)){ on=true; break; } } else on=U.box.min.x<=c&&f.intersectsBox(U.box); } o.visible=on; }
}
function fanSeat(){   // everybody in the stands, sorted into the four sides of the hall, the tiers and stretches of nine metres
  const F=FANS, U=CROWD.U, v4=K=>`${K.w}.,${K.h}.,${K.cols}.,${K.y}.`, G=new Map(), R=Math.random;
  F.U={uNearD:FRONT.D,tPix:PIX.U.tPix,uPix:PIX.U.uGlow,uShade:U.uShade,uRich:U.uRich,tA:{value:F.A},tB:{value:F.B},tK:{value:F.K},uTime:U.uTime,uLevel:{value:0},uBeat:{value:new THREE.Vector2()},uMood:MOOD.U.uMood,uLook:MOOD.U.uLook,uEnd:MOOD.U.uEnd,uRun:MOOD.U.uRun,uWave:SHOW.uWave,uShowT:SHOW.uShowT,uRow2:{value:new THREE.Vector2(1.38,2.45)},uSat:{value:.72},uFolk:{value:new THREE.Vector3(2.30,2.25,2.28)},fogColor:U.fogColor,fogNear:{value:45},fogFar:{value:170}};
  const mat=new THREE.ShaderMaterial({defines:Object.assign({SIZE:F.size,TALL:F.tall,NIDLE:F.nIdle,PXM:F.px+'.',CHEER:F.cheer,CLAP:F.clap,NUP:F.nUp,NSIT:F.nSit,UP0:F.up0,KUP:v4(F.up),KSIT:v4(F.sit),KHEAD:v4(F.head),BUP:F.up.base,BSIT:F.sit.base,HN:F.head.n,NWHO:F.who.length+'.',HSTEP:F.head.step,HPX:F.head.px+'.',HBASE:F.head.base,HELDY:F.held.y+'.'},...['lean','phone','chin','oh','yell'].map(k=>({[k.toUpperCase()]:2+FAN_WAYS.indexOf(k)}))),uniforms:F.U,vertexShader:FAN_VERT,fragmentShader:FAN_FRAG,side:THREE.DoubleSide,alphaToCoverage:true});   // soft outlines out of the four samples of a point
  let last={}, prev={}, front=[], mine=[], ring=-1;   // no two neighbours alike, nobody again one seat further on, and nobody right behind his double either. front, mine: who sits in the row before this one, and in this one, by the place along the hall
  FRONT.list.length=0; const add=(x,y,z,ry,dim,tier,row=9,part=0)=>{ const vip=dim>1.045; const out=!vip&&R()<(x<-BOWL.X&&z>17.5&&z<27.5&&row>2&&row<7?.55:.015); let o=crowdLook(vip,out), n=0, l; while(n++<8&&(o.i===last.i&&o.way===last.way||o.i===last.i&&n<6||o.shirt===last.shirt||o.i===prev.i&&n<6||n<7&&front.some(f=>f.i===o.i&&Math.abs(f.x-x)+Math.abs(f.z-z)<1.75))) o=crowdLook(vip,out); prev=last; last=o; mine.push({i:o.i,x,z}); const k=tier+(Math.abs(x)/BOWL.X>Math.abs(z-BOWL.cz)/BOWL.Z?(x>0?'r':'l')+clamp(Math.floor((z+4)/9),0,3):(z>BOWL.cz?'f':'b')+(x<0?0:1)); (G.get(k)||G.set(k,[]).get(k)).push(l=[x,y,z,ry+(R()-.5)*.3,o.i+16*o.hold+(o.guest?256:0),vip?R()*.42:R(),o.s,vip?1.12:dim,...o.a,...o.b]); l.part=part; if(row<BOWL.rows&&!tier&&!part){ l[15]+=Math.sign(l[15])*(row>2?96:row?32:64); frontAdd(l,o); } };
  bowlSeats((x,y,z,ry,r)=>{ if(r!==ring){ ring=r; front=mine; mine=[]; } if(R()>.008+r*.002) add(x,y,z,ry,1.05-r*.012,0,r); }); front=[]; TIERS.forEach((T,i)=>tierSeats(T,(x,y,z,ry,r)=>{ if(R()>.08) add(x,y,z,ry,(i?1.10:1.04)-r*.02,i+1); })); suiteSeats((x,z,ry,r,k)=>{ if(R()>(r?.45:.2)) add(x,SUITE.y0+r*.45,z,ry,1.06,0,9,1+k); });   // in the suites the second row sits on high stools. They are drawn with the lower stands below them, which the camera of the game sees anyway
  for(const L of G.values()){ const g=new THREE.InstancedBufferGeometry(), a=new Float32Array(L.length*16), B=[], p=new THREE.Vector3(); L.sort((p,q)=>p[1]-q[1]); L.forEach((l,i)=>{ a.set(l,i*16); (B[l.part]||(B[l.part]=new THREE.Box3())).expandByPoint(p.set(l[0],l[1]+1,l[2])); });   // every room of the suites has a box of its own: one box round all of a group would stand round the corner of the hall, the camera of the game in it
    g.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,1,0,0,0,1,0,1,1,0,0,2,0,1,2,0,0,0,1,1,0,1,0,1,1,1,1,1,0,0,2,1,0,2,0,1,2,1,1,2],3)); g.setIndex([0,1,3,0,3,2,2,3,5,2,5,4,6,7,9,6,9,8,10,11,13,10,13,12]); const b=new THREE.InstancedInterleavedBuffer(a,16,1); ['iP','iA','iT','iL'].forEach((n,i)=>g.setAttribute(n,new THREE.InterleavedBufferAttribute(b,4,i*4))); g.instanceCount=L.length;
    const o=new THREE.Mesh(g,mat); o.name='fans'; standsPart(o,...B.filter(Boolean)); o.layers.set(L_STANDS); o.visible=CROWD.on; CROWD.root.add(o); F.mesh.push(o); }
}
// What they wear: more than half of the hall in the colours of the home side, the others quiet: dark blue, black, grey, denim, sand. A loud colour now and then. At the court, evening dress
const FAN_HOME=['#a3182a','#c4202f','#8c1424','#b51d2e','#f1eee8','#ece9e3','#17181c','#7a1a26','#c4202f'], FAN_WEAR=['#ece9e3','#dfe4ea','#23262d','#17181c','#22304e','#2c3f63','#4a6fa0','#8fa9c4','#8f9299','#5b6068','#b4b8b2','#6c7252','#4c3a30','#3c4452','#a3182a','#7c2a38'], FAN_LOUD=['#d09a1e','#23695f','#6b4a80','#c2501c','#3f6b48','#2a5a9c','#9c3f5c'], FAN_VIP=['#17181c','#f1eee8','#1c2f58','#7a1a26','#12473a','#7e3418','#c4202f','#f2f3f5','#3d2a5c','#0f4a5c','#c99a1c','#2f57a0','#c9d6e6','#f1eee8'], FAN_LEGS=['#23262e','#4c6b93','#2b3a52','#7d98b8','#a08f72','#5b5f55','#c2b59a','#3a3f4a'],
FAN_AWAY=['#2458b8','#1f4fa8','#2f6ad0','#e9eef6','#16357a'];
function crowdLook(vip,guest){   // a spectator: who it is, what he wears and what he has brought. guest: he is for the other side
  const r=Math.random, F=CROWD.F.meta, pick=a=>a[(r()*a.length)|0], lin=(h,k)=>new THREE.Color(h).convertSRGBToLinear().multiplyScalar(k); let who=8, t=r()*FANS.odds; for(const k of FANS.who){ who=k; if((t-=FOLK[k][2])<0) break; } if(vip) who=[13,11,9,15,17,19,13,12,17,15,19][(r()*11)|0]; if(guest) who=[11,12,17,11,12,13][(r()*6)|0];   // nobody who came for the other side has the name of this one on his chest
  const W=FOLK[who], k=.80+r()*.32, shirt=pick(who===13?FOLK_SUIT:vip?FAN_VIP:guest?FAN_AWAY:r()<(PRINT[who]?.06:.20)?FAN_LOUD:r()<(PRINT[who]?.82:.42)?FAN_HOME:FAN_WEAR), c=lin(shirt,1.3*k), d=who===13?c:lin(pick(who===15||r()<.6?W[1]:FAN_LEGS),1.4*k); let way=0, u=r(); while(way<FAN_ODDS.length-1&&(u-=FAN_ODDS[way])>0) way++;
  const i=FANS.who.indexOf(who), red=FAN_HOME.includes(shirt), h=r(), hold=vip?0:guest?(h<.35?3:0):h<(red?.20:.10)?(r()<.62?1:2):h<(red?.255:.12)?4:FAN_BOARD.includes(who)&&h<(red?.335:.16)?5+((r()*SIGNS.length)|0):0;   // boards only for those who throw both arms up
  return {i,way,shirt,hold,guest,s:(.92+r()*.15)*(who===18?.82:who===19?.86:1),a:[...[c.r,c.g,c.b].map(v=>v*Math.min(1,1.05/Math.max(c.r,c.g,c.b))),Math.round(Math.sqrt(hairOf(who))*16)*2+.80+r()*.38],b:[d.r,d.g,d.b,(way+1)*(!PRINT[who]&&r()<.5?-1:1)]};
}
// ---------- the mood of the hall ----------
// What happens on the floor moves the stands. A shot of the home side in the air brings them to the edge of the seat, a miss or a basket of the guests makes them take their heads in their hands, in the last
// minute of a close game they stay on their feet, and behind the basket they make a noise when the guests shoot free throws. In the breaks a wave runs round the hall. Nothing here changes the game.
const MOOD={close:0,home:0,guest:0,edge:0,oh:0,stand:0,end:0,run:0,left:0,hard:0,air:0,was:null,U:{uMood:{value:new THREE.Vector4()},uLook:{value:new THREE.Vector3(0,1,14)},uEnd:{value:new THREE.Vector2(1,0)},uRun:{value:new THREE.Vector2()}}};   // uMood: on the edge of the seat, sorry, how loud the guests are, how many stand. uEnd: which end is loud, and how loud. uRun: where the wave is, how high
function fanMood(dt,ball){   // from crowdUpdate, once a picture
  const M=MOOD, U=M.U, g=game, b=g.ball, on=g.mode==='game'&&!!b&&!(INTRO.run&&INTRO.t<INTRO.T), L=U.uLook.value, k=1-Math.exp(-dt*5), show=typeof RP!=='undefined'&&RP.on===2&&RP.E, side=show?RP.E.who.team:on?g.cheerT||0:0, go=(n,to,up,down)=>M[n]+=clamp(to-M[n],-dt*down,dt*up);   // side: whose basket it was
  L.x+=(ball.x-L.x)*k; L.z+=(ball.z-L.z)*k; let edge=0, stand=0, end=0, won=typeof STAGE!=='undefined'&&STAGE.won;
  if(on){ const s=g.score, gap=Math.abs(s[0]-s[1]), late=!g.over&&(g.full?g.quarter>=4&&g.gameClock<=60&&gap<=8:Math.max(s[0],s[1])>=18&&gap<=4), h=b.holder, live=!(g.dead>0)&&!g.over, near=Math.hypot(b.x-RIM.x,b.z-RIM.z), mine=b.shooter&&b.shooter.team===0; if(late) stand=.92;
    if(live&&b.state==='shot'&&b.shooter&&!b.scored) edge=b.touched?.8:mine?b.three?1.1:.85:.45; else if(live&&h) edge=h.team===0?(g.shotClock<5?.35:0)+.35*clamp((5-near)/3,0,1)+(h.state==='dunk'||h.state==='layup'||h.state==='shoot'?.35:0):g.shotClock<6?.5:.10+.25*clamp((4-near)/3,0,1); if(late) edge+=.2;
    if(g.ft&&g.ft.o){ if(g.ft.o.team===1){ end=1; U.uEnd.value.x=g.flip?1:-1; } else edge=.35; }
    // what makes them sorry
    if(!M.was||s[0]<M.was[0]||s[1]<M.was[1]) M.was=[...s]; if(s[1]>M.was[1]+1){ M.left=1.9; M.hard=(s[1]-M.was[1]>2||late?.95:.7); } if(s[0]>M.was[0]) M.left=M.air=0; M.was[0]=s[0]; M.was[1]=s[1];
    if(b.state==='shot'&&mine&&!b.ftShot&&!b.scored){ if(!(b.touched&&b.vy<0&&b.y<RIM.y-.2)) M.air=b.three||late?.9:.65; else if(M.air){ M.left=1.5; M.hard=M.air; M.air=0; } } else if(b.state!=='shot'){ if(M.air&&!b.scored&&live){ M.left=1.5; M.hard=M.air; } M.air=0; } }
  else { M.air=0; if(!show) M.left=0; if(g.mode==='menu') M.was=null; }
  if(g.mode==='game'&&g.full&&(g.jb&&!g.jb.tipped||INTRO.run&&INTRO.t<INTRO.T)&&INTRO.t>INTRO.rows-.6) stand=.92;   // for the tip-off the hall is on its feet: they get up while the lights come back, and sit down once the ball is in play
  M.left=Math.max(0,M.left-dt); const sad=show&&side===1?.8:!won&&g.over&&on?.6:M.left>0?M.hard:0, rest=on&&(g.qBreak||SHOW_AT.to>0), eye=typeof CUT!=='undefined'&&CUT.on&&CUT.S&&CUT.S.cheer?1.9:0; M.close=eye&&CUT.S.soft<1?1:0; CROWD.U.uShade.value=M.close?1:.72;   // eye: the director shows the stands after a basket (cutCrowd): nobody sits down while he does
  go('home',won?Math.max(1.75,CROWD.cheer):side?0:Math.max(CROWD.cheer,eye),2.4,1.2); go('guest',side&&!won?Math.max(CROWD.cheer,show?1.6:0):0,2.4,1.2); go('edge',edge*(1-Math.min(1,sad*2)),3.2,1.6); go('oh',sad,3,.9); go('stand',stand,.5,.5); go('end',end,1.2,1.2); go('run',rest?1:0,1,1); if(M.run>0) U.uRun.value.x=(U.uRun.value.x+dt*.8)%(Math.PI*2);
  U.uMood.value.set(M.edge,M.oh,M.guest,M.stand*1.1); U.uEnd.value.y=M.end*1.5; U.uRun.value.y=M.run; if(FANS.U){ const F=FANS.U; F.uLevel.value=M.home; F.uRich.value=clamp(F.uFolk.value.y/2.25,0,1); F.uSat.value=M.close?1:.72+.24*F.uRich.value; } const all=Math.max(M.home,M.guest,U.uEnd.value.y)>.45||M.run>0; for(const m of FANS.mesh) if(m.isMesh) m.geometry.setDrawRange(0,all?24:18);   // what they hold up is only there while somebody jumps
}
function moodOf(f){   // the same for one of the bodies in the front rows (courtside.js): how much he cheers, stands, and which way he sits. The numbers are those of FAN_VERT
  const M=MOOD, fr=x=>x-Math.floor(x), ph=f.ph, E=M.U.uEnd.value, lv=Math.max(f.guest?M.guest:M.home,(f.z-14)*E.x>15.5&&Math.abs(f.x)<9.5?E.y:0), st=(x,a)=>smooth(clamp(x/a,0,1)), o=f.mood||(f.mood={}); let r=Math.atan2(f.x,f.z-14)-M.U.uRun.value.x; r=Math.atan2(Math.sin(r),Math.cos(r))*2.6;
  o.up=Math.max(st(lv-.30-ph*1.15,.45),M.run*Math.max(0,1-r*r)); o.feet=f.guest||f.vip?0:st(M.stand*1.1-fr(ph*17.1),.12); o.clap=st(lv-.10-fr(ph*7.3)*.55,.08); o.oh=f.guest?0:st(M.oh-.15-fr(ph*9.1)*.85,.2); o.edge=f.guest?0:st(M.edge-.15-fr(ph*5.7)*.85,.2); return o;
}
function fanMake(rn){
  const F=FANS; F.odds=F.who.reduce((a,k)=>a+FOLK[k][2],0); fanBake(rn); fanSeat(); frontMake(); houseMake(rn); flashBuild(); pixBuild(rn); F.ready=true;
}
function fanAgain(){ if(!FANS.ready) return; for(const m of FANS.mesh){ CROWD.root.remove(m); if(STANDS.includes(m)) STANDS.splice(STANDS.indexOf(m),1); } FANS.mesh=[]; BREAK.on?breakOff():showOff(); fanMake(renderer); sitForget(); FARSIDE.lost=true; }   // the graphics chip has forgotten the pictures: take them again. The lamps of a show count anew whom they dim, or the new people sit there in full light

// ---------- the upper tier ----------
const TIERS=[{o:10.9,d:.83,y:9.95,h:.62,rows:9},{o:17.6,d:.83,y:17.6,h:.74,rows:9}], ROOF=27;
function tierSeats(TIER,cb){ for(let r=0;r<TIER.rows;r++) for(const [len,at,kind] of bowlSegs(TIER.o+r*TIER.d)) for(const [a,b] of bowlBlocks(kind,len)){ const n=Math.floor((b-a)/.60); for(let i=0;i<n;i++){ const p=at(a+(b-a)/n*(i+.5)); cb(p[0],TIER.y+r*TIER.h,p[1],p[2],r); } } }
function tierBuild(root){   // the steps, and on every one the backs and pans of its seats: one long strip for each block, as nobody comes nearer than fifteen metres
  const pos=[], nor=[], col=[], row=[], idx=[], lin=(h,k)=>{ const c=new THREE.Color(h).convertSRGBToLinear(); return [c.r,c.g,c.b,k]; }, quad=(a,b,c,d,n,C,D=C,R=[0,-2,0,-2,0,-2,0,-2])=>{ const o=pos.length/3; pos.push(...a,...b,...c,...d); for(let i=0;i<4;i++) nor.push(...n); col.push(...C,...D,...D,...C); row.push(...R); idx.push(o,o+1,o+2,o,o+2,o+3); }, wall=lin('#35333c',1), foot=lin('#35333c',.45), step=lin('#3d3b44',1), back=lin('#74141f',1), low=lin('#74141f',.40), pan=lin('#7c1824',.88);
  for(const TIER of TIERS) for(let r=0;r<TIER.rows;r++){ const o0=TIER.o+r*TIER.d-.43, y=TIER.y+r*TIER.h, A=bowlSegs(o0), B=bowlSegs(o0+TIER.d); A.forEach(([la,fa,kind],s)=>{ const [lb,fb]=B[s], n=kind==='corner'?6:3; for(let i=0;i<n;i++){ const p=fa(la*i/n), q=fa(la*(i+1)/n), P=fb(lb*i/n), Q=fb(lb*(i+1)/n);
    quad([p[0],y-TIER.h,p[1]],[p[0],y,p[1]],[q[0],y,q[1]],[q[0],y-TIER.h,q[1]],[Math.sin(p[2]),0,Math.cos(p[2])],foot,wall); quad([p[0],y,p[1]],[P[0],y,P[1]],[Q[0],y,Q[1]],[q[0],y,q[1]],[0,1,0],step); } });
    const F=bowlSegs(TIER.o+r*TIER.d-.22), H=bowlSegs(TIER.o+r*TIER.d+.20), G=bowlSegs(TIER.o+r*TIER.d+.30); bowlSegs(TIER.o+r*TIER.d).forEach(([l,,kind],s)=>{ for(const [u,w] of bowlBlocks(kind,l)){ const n=kind==='corner'?5:1, k=Math.floor((w-u)/.60)/n; for(let i=0;i<n;i++){ const s0=k*i, s1=k*(i+1), t0=(u+(w-u)*i/n)/l, t1=(u+(w-u)*(i+1)/n)/l, at=(S,t,h)=>{ const p=S[s][1](S[s][0]*t); return [p[0],y+h,p[1]]; }, f=F[s][1](F[s][0]*t0), N=[Math.sin(f[2]),0,Math.cos(f[2])];
      quad(at(F,t0,.42),at(H,t0,.40),at(H,t1,.40),at(F,t1,.42),[0,1,0],pan,pan,[s0,-1,s0,-1,s1,-1,s1,-1]); quad(at(H,t0,.40),at(G,t0,.86),at(G,t1,.86),at(H,t1,.40),N,low,back,[s0,0,s0,1,s1,1,s1,0]); } } }); }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3)); g.setAttribute('aC',new THREE.Float32BufferAttribute(col,4)); g.setAttribute('aRow',new THREE.Float32BufferAttribute(row,2)); g.setIndex(idx); const m=new THREE.Mesh(g,standMaterial('#ffffff',{VCOL:1,ROW:1})); m.layers.set(L_STANDS); root.add(m);
}
function seatRows(root){   // folding seats of the lower stands, as far as one sees of them: the back, its edge and the pan
  const pos=[], nor=[], idx=[], face=(a,b,c,d,n)=>{ const o=pos.length/3; pos.push(...a,...b,...c,...d); for(let i=0;i<4;i++) nor.push(...n); idx.push(o,o+1,o+2,o,o+2,o+3); }, W=.235;
  face([-W,.40,-.23],[W,.40,-.23],[W*.86,.90,-.31],[-W*.86,.90,-.31],[0,.16,.99]); face([-W*.86,.90,-.31],[W*.86,.90,-.31],[W*.86,.88,-.36],[-W*.86,.88,-.36],[0,1,0]); face([-W,.41,.24],[W,.41,.24],[W,.39,-.23],[-W,.39,-.23],[0,1,0]); face([-W,.33,.23],[W,.33,.23],[W,.41,.24],[-W,.41,.24],[0,0,1]);
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3)); g.setIndex(idx);
  const S=[], V=[], N=[]; bowlSeats((x,y,z,ry,r)=>(r?S:x>BOWL.X-.1?N:V).push([x,y,z,ry])); const arm=vipChair(), sand=standMaterial('#ffffff',{VCOL:1}); for(const [A,k,mat] of [[S,g,standMaterial('#561320',{SEAT:1})],[V,arm,sand],[N,arm,sand]]){ const by=[[],[],[],[]], d=new THREE.Object3D(); for(const s of A) by[clamp(Math.floor((s[2]+4)/9),0,3)].push(s);
    for(const L of by){ if(!L.length) continue; const m=new THREE.InstancedMesh(k,mat,L.length), box=new THREE.Box3(); L.forEach((s,i)=>{ d.position.set(s[0],s[1],s[2]); d.rotation.y=s[3]; d.updateMatrix(); m.setMatrixAt(i,d.matrix); box.expandByPoint(d.position); }); m.layers.set(L_STANDS); root.add(m); if(A===N){ m.frustumCulled=false; GFX.nearBoard.push(m); } else standsPart(m,box); } }   // in four parts along the hall: what the camera does not see costs nothing   // N: under the television camera, which looks over them (gfxRender)
}

// ---------- boards with moving pictures ----------
const HEAVY='"HelveticaNeue-CondensedBlack","AvenirNextCondensed-Heavy",Oswald,"Arial Narrow","PingFang SC","Microsoft YaHei",sans-serif', HAN='900 100px "PingFang SC","Microsoft YaHei",sans-serif';
function fitText(g,t,x,y,w,h,o={}){   // words that fill a box whatever typeface the device has
  g.save(); g.font=o.han?HAN:'900 100px '+HEAVY; g.textAlign='left'; g.textBaseline='alphabetic'; const m=g.measureText(t), a=m.actualBoundingBoxAscent||72, b=m.actualBoundingBoxDescent||0, l=m.actualBoundingBoxLeft||0, W=(m.actualBoundingBoxRight||m.width)+l, sy=h/(a+b), sx=Math.min(w/W,sy*(o.wide||1.25)), dw=W*sx;
  g.translate(o.left?x:x+(w-dw)/2,y); if(o.slant) g.transform(1,0,-o.slant,1,o.slant*h/2,0); g.scale(sx,sy); if(o.line){ g.strokeStyle=o.line; g.lineWidth=(o.lw||6)/sy; g.lineJoin='round'; g.strokeText(t,l,a); } g.fillStyle=o.col||'#fff'; g.fillText(t,l,a); g.restore(); return dw;
}
function flamePath(g){ g.beginPath(); g.moveTo(10,-330); g.bezierCurveTo(60,-210,215,-150,205,20); g.bezierCurveTo(200,150,110,215,0,215); g.bezierCurveTo(-120,215,-205,140,-205,10); g.bezierCurveTo(-205,-70,-160,-120,-130,-190); g.bezierCurveTo(-110,-140,-90,-110,-58,-95); g.bezierCurveTo(-70,-190,-45,-275,10,-330); }
function flameSign(g,x,y,h,a='#ffffff',b='#d9a441',c='#7d1220'){ g.save(); g.translate(x,y+h*.10); g.scale(h/560,h/560); flamePath(g); g.fillStyle=a; g.fill(); g.scale(.86,.86); flamePath(g); g.fillStyle=b; g.fill(); g.translate(0,75); g.scale(.55,.58); flamePath(g); g.fillStyle=c; g.fill(); g.restore(); }
function wolfSign(g,x,y,h,a='#ffffff',b='#0d3a85'){   // a wolf's head from the front, built of straight cuts
  g.save(); g.translate(x,y); g.scale(h/200,h/200); const P=(p,c)=>{ g.beginPath(); p.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1])); for(let i=p.length-1;i>=0;i--) g.lineTo(-p[i][0],p[i][1]); g.closePath(); g.fillStyle=c; g.fill(); };
  P([[0,-48],[24,-58],[62,-100],[74,-30],[92,18],[60,34],[44,66],[18,98],[0,100]],a); P([[0,-34],[22,-44],[54,-76],[60,-26],[70,10],[44,22],[30,58],[12,84],[0,86]],b);
  for(const s of [-1,1]){ g.beginPath(); g.moveTo(s*14,2); g.lineTo(s*48,-14); g.lineTo(s*40,6); g.lineTo(s*20,12); g.closePath(); g.fillStyle=a; g.fill(); } P([[0,58],[14,58],[8,72],[0,76]],a); g.restore();
}
function boardArt(){   // 14.4 m of the boards round the court: two pictures of the same length, one after the other
  const W=2048, H=128, c=document.createElement('canvas'); c.width=W; c.height=H; const g=c.getContext('2d'), skew=22;
  const panel=(x,w,a,b,f)=>{ g.save(); g.beginPath(); g.moveTo(x+skew,0); g.lineTo(x+w+skew,0); g.lineTo(x+w-skew,H); g.lineTo(x-skew,H); g.closePath(); g.clip(); const q=g.createLinearGradient(x,0,x+w,0); q.addColorStop(0,a); q.addColorStop(1,b); g.fillStyle=q; g.fillRect(x-40,0,w+80,H); f(x,w); g.restore(); };
  const rays=(x,w,col,n=9)=>{ g.fillStyle=col; for(let i=0;i<n;i++){ const p=x+w*(i/n), t=w/n*(.15+.55*i/n); g.beginPath(); g.moveTo(p+skew,0); g.lineTo(p+t+skew,0); g.lineTo(p+t-skew,H); g.lineTo(p-skew,H); g.fill(); } }, edge=x=>{ g.fillStyle='#e8b54a'; g.beginPath(); g.moveTo(x+skew-4,0); g.lineTo(x+skew+4,0); g.lineTo(x-skew+4,H); g.lineTo(x-skew-4,H); g.fill(); };
  const all=o=>{ g.save(); g.translate(o,0);
    panel(0,620,'#5c0d18','#a81a2b',(x,w)=>{ rays(x,w,'rgba(255,90,60,.16)'); flameSign(g,x+78,62,104); fitText(g,'BLAZE',x+150,24,270,80,{slant:.18}); fitText(g,'赤焰',x+444,28,130,72,{han:1,col:'#f0c062'}); });
    panel(620,404,'#0b0c11','#1b1d27',(x,w)=>{ rays(x,w,'rgba(255,255,255,.035)',6); fitText(g,'COURTSIDE',x+36,26,330,50,{wide:1.5}); fitText(g,'3 V 3   LEAGUE',x+36,88,330,18,{col:'#e8923a',wide:2}); });
    panel(1024,556,'#0a2458','#1c55b8',(x,w)=>{ rays(x,w,'rgba(120,180,255,.13)'); wolfSign(g,x+74,64,96); fitText(g,'WOLVES',x+144,24,270,80,{slant:.18}); fitText(g,'苍狼',x+430,30,104,68,{han:1,col:'#bcd3ff'}); });
    panel(1580,468,'#10110f','#2a2113',(x,w)=>{ for(let i=0;i<24;i++){ const h=14+60*Math.abs(Math.sin(i*1.7)*Math.cos(i*.6)); g.fillStyle=`rgba(232,160,60,${.12+.012*i})`; g.fillRect(x+24+i*18,H-h,11,h); } fitText(g,'MAKE SOME NOISE',x+34,38,400,48,{wide:1.4,col:'#f6e7c8'}); });
    for(const x of [620,1024,1580,2048]) edge(x); g.restore(); };
  all(0); all(-W); g.fillStyle='rgba(0,0,0,.16)'; for(let y=0;y<H;y+=4) g.fillRect(0,y,W,1); return c;
}
function tableArt(){   // the whole front of the scorer's table: guests, league, home side, each next to their own bench
  const W=2048, H=180, c=document.createElement('canvas'); c.width=W; c.height=H; const g=c.getContext('2d'), k=30, part=(x,X,a,b)=>{ const q=g.createLinearGradient(x,0,X,0); q.addColorStop(0,a); q.addColorStop(1,b); g.fillStyle=q; g.beginPath(); g.moveTo(x+k,0); g.lineTo(X+k,0); g.lineTo(X-k,H); g.lineTo(x-k,H); g.fill(); }, A=690, B=1358;
  part(-60,A,'#1c55b8','#081c46'); part(A,B,'#0b0c11','#191b24'); part(B,W+60,'#4e0a14','#a81a2b'); for(let i=0;i<22;i++){ const x=i*100-40, r=x<A?'120,180,255':x<B?'255,255,255':'255,90,60'; g.fillStyle=`rgba(${r},${x<A||x>=B?.13:.03})`; g.beginPath(); g.moveTo(x+k,0); g.lineTo(x+k+34,0); g.lineTo(x-k+34,H); g.lineTo(x-k,H); g.fill(); }
  for(const x of [A,B]){ g.fillStyle='#e8b54a'; g.beginPath(); g.moveTo(x+k-6,0); g.lineTo(x+k+6,0); g.lineTo(x-k+6,H); g.lineTo(x-k-6,H); g.fill(); }
  wolfSign(g,88,90,136); fitText(g,'WOLVES',168,34,310,112,{slant:.18}); fitText(g,'苍狼',498,42,150,94,{han:1,col:'#bcd3ff'}); fitText(g,'COURTSIDE',752,34,540,74,{wide:1.6}); fitText(g,'3 V 3   LEAGUE',792,124,460,28,{col:'#e8923a',wide:2});
  fitText(g,'赤焰',1404,40,170,98,{han:1,col:'#f0c062'}); fitText(g,'BLAZE',1586,34,300,112,{slant:.18}); flameSign(g,1966,88,146); g.fillStyle='rgba(0,0,0,.16)'; for(let y=0;y<H;y+=4) g.fillRect(0,y,W,1); return c;
}
function ribbonArt(){   // the narrow bands: along the front of the stands, round the hall and over the court. Panels with slanted edges, a line of light between them. What moves inside the panels is painted by showMat
  const W=3072, H=96, c=document.createElement('canvas'); c.width=W; c.height=H; const g=c.getContext('2d'), k=20, L=[];
  const panel=(x,X,a,b)=>{ const q=g.createLinearGradient(x,0,X,0); a.concat(b).forEach((h,i,A)=>q.addColorStop(i/(A.length-1),h)); g.fillStyle=q; g.beginPath(); g.moveTo(x+k,0); g.lineTo(X+k,0); g.lineTo(X-k,H); g.lineTo(x-k,H); g.fill(); L.push([x,a[0]]); }, white='#ffffff', gold='#ffc648';
  panel(0,1010,['#c40f28'],['#d3132c','#a80a20']); panel(1010,1560,['#06070b'],['#0d0f16','#06070b']); panel(1560,2330,['#0a45c4'],['#0c50da','#08349c']); panel(2330,W+2*k,['#8e0819'],['#c40f28','#c40f28']); g.fillStyle='#c40f28'; g.fillRect(0,0,k+2,H);   // the last one runs into the first
  for(const [x,h] of L.slice(1)) for(const [o,w,f] of [[-13,5,.55],[0,8,1]]){ g.globalAlpha=f; g.fillStyle=x===1560?'#dcefff':'#fff0cf'; g.beginPath(); g.moveTo(x+k+o,0); g.lineTo(x+k+o+w,0); g.lineTo(x-k+o+w,H); g.lineTo(x-k+o,H); g.fill(); g.globalAlpha=1; }
  flameSign(g,92,48,84,white,'#ffb02a','#b40c22'); fitText(g,'BLAZE',166,21,270,54,{slant:.18,wide:1.6}); fitText(g,'赤焰主场',520,20,350,56,{han:1,col:gold}); fitText(g,'COURTSIDE',1082,25,270,46,{wide:1.6}); fitText(g,'3V3',1376,25,96,46,{wide:1.5,col:gold});
  wolfSign(g,1660,48,78,white,'#0a3a9c'); fitText(g,'WOLVES',1732,21,300,54,{slant:.18,wide:1.6}); fitText(g,'苍狼',2090,20,150,56,{han:1,col:'#cfe6ff'}); fitText(g,"LET'S GO",2424,23,280,50,{slant:.18,wide:1.6}); for(let i=0;i<5;i++){ const x=2790+i*46; g.globalAlpha=.30+.17*i; g.strokeStyle=i>3?white:gold; g.lineWidth=11; g.beginPath(); g.moveTo(x,20); g.lineTo(x+24,48); g.lineTo(x,76); g.stroke(); } g.globalAlpha=1; return c;
}
function movingTex(art){ const t=canvasTex(art()); t.wrapS=THREE.RepeatWrapping; ledTex.push(t); WORDS.push(()=>{ t.image=art(); t.needsUpdate=true; }); return t; }
const glowMat=(o,k=1)=>new THREE.MeshBasicMaterial(Object.assign({color:new THREE.Color(k,k,k)},o));
// When the home side scores, everything that shows a moving picture joins in: bars in the colour of the team run along the boards for two seconds, and a wave of light goes over the seats.
// Behind the words every panel is alive, in its own colour: tongues of fire climb out of the lower edge of the red ones, sheets of light run through the blue ones, a thin gold line through the black ones. It stands still while the words run past. x: along the band, in heights of the band
const LED_GLSL=`{ vec3 c=diffuseColor.rgb,b; float ink=smoothstep(.12,.34,c.g),x=vRaw.x*32.,y=vRaw.y,t=uLive,p=sin(x*.61-t*.7),n=sin(x*1.7+t*.9+1.7*p);
    if(c.r>c.b+.02){ float f=max(.46+.28*n+.18*sin(x*4.1-t*1.9+1.3*p)-y*1.05,0.); b=c*(.84+.16*n)+vec3(1.,.20,.02)*(f*f*1.05); }
    else { float s=fract(x*.115+y*.16-t*.16),q=fract(x*.052-y*.10+t*.075),e=min(y,1.-y); s*=step(s,.98); q*=step(q,.36)*2.8; b=c.b>.05?c*(.72+.20*p)+vec3(.008,.11,.80)*(s*s*.42)+vec3(.02,.24,.90)*(q*q*.34):c+vec3(1.,.55,.12)*(s*s*step(e,.07)*.55)+vec3(.014,.016,.024)*(1.+n); }
    diffuseColor.rgb=mix(b,c*1.12,ink); }`;
const SHOW={uShow:{value:new THREE.Vector4(.86,.035,.05,0)},uShowT:{value:0},uWave:{value:0},uLive:{value:0}}, SHOW_AT={at:0,to:0,left:0};
function showMat(o,k,reps=2){   // reps: how often the words stand on one length of the picture
  const m=glowMat(o,k); GFX.leds.push(m); m.onBeforeCompile=s=>{ s.uniforms.uShow=SHOW.uShow; s.uniforms.uShowT=SHOW.uShowT; s.uniforms.uWord=WORD_U.uWord; s.uniforms.tWord=wordTex(); s.uniforms.uReps={value:reps}; s.uniforms.uLive=SHOW.uLive; s.vertexShader='varying vec2 vRaw;\n'+s.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n vRaw=uv;'); s.fragmentShader='varying vec2 vRaw; uniform float uLive; uniform sampler2D tWord; uniform vec3 uWord; uniform float uReps; uniform vec4 uShow; uniform float uShowT;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
  ${LED_GLSL}
  { float b=fract(vUv.x*6.-vUv.y*.35-uShowT*1.3), e=smoothstep(.0,.05,b)*smoothstep(.62,.30,b), w=smoothstep(.02,.06,b)*smoothstep(.12,.08,b); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.55,.40,.40)+uShow.rgb*(.12+.80*e)+vec3(1.,.62,.26)*w*.8,uShow.a);
    if(uWord.y>.003){ vec2 q=vec2(vUv.x*uReps,1.-(uWord.x+1.-clamp(vUv.y,.02,.98))*.1); float m=texture2D(tWord,q).r; vec3 c=uShow.rgb*(.16+.50*e)+mix(uShow.rgb,vec3(1.,.96,.88),.88)*m*uWord.z; diffuseColor.rgb=mix(diffuseColor.rgb,c,min(1.,uWord.y*1.15)*min(1.,uShow.a*1.25)); } }`); }; return focMat(m);
}
function showUpdate(){   // from cubeUpdate, once a picture. A basket of the home side: red, fast, with a wave over the seats; a free throw: a slow gold; a timeout or the end of a quarter: blue
  const S=SHOW_AT, on=game.mode==='game', t=performance.now()/1000, d=clamp(t-(S.at||t),0,.1); S.at=t; const T=on&&game.timeouts||[0,0], L=S.left||T, a=L[0]-T[0], b=L[1]-T[1]; if(!on) S.to=0; else if(a+b===1&&a*b===0&&game.dead>0&&game.quarter===S.q&&!game.qBreak&&!game.over) S.to=3.2; S.left=[T[0],T[1]]; S.q=game.quarter; if(S.to>0) S.to=Math.max(S.to-d,on&&game.dead>.6?.3:0);   // a timeout is one less for one team while the ball is dead: in the last quarter the rules take some away as well
  stageUpdate(); pixUpdate(d); farStep(d); const W=STAGE.word, home=on&&(game.cheerT||0)===0?clamp(((game.cheer||0)-.9)/.35,0,1):0, k=W===7?1:!on?0:home>0||W>0&&W<4?1:game.qBreak||S.to>0?2:game.ft?3:W===0?4:W===4?3:0, v=SHOW.uShow.value, to=k===1?Math.max(home,W===7||W>0&&W<4?1:0):k===2?.95:k===3?.85:k===4?.92:0, U=WORD_U.uWord.value;
  if(k&&k!==S.k&&(v.w<.04||k===1)){ S.k=k; const c=[[.86,.035,.05],[.03,.20,.85],[.62,.30,.03],[.80,.05,.06]][k-1]; v.x=c[0]; v.y=c[1]; v.z=c[2]; } v.w=clamp(k&&k!==S.k?0:to,v.w-d*2.5,v.w+d*(k===1?7:2.5)); if(!k&&v.w<=0) S.k=0; if(W>=0&&(v.w<.05||U.y<.01)) U.x=W; if(W>=0&&U.x!==W) U.y=Math.max(0,U.y-d*6); else { const beat=W===0?(game.chant?game.chant.beat%1:t*2.1%1):0; U.y=W<0?Math.max(0,U.y-d*4):Math.min(1,v.w*1.08); U.z=1-.6*beat; }
  if(S.tex){ const q=(S.roll=(S.roll||0)+d)/9, n=Math.floor(q); S.tex[0].offset.x=(n+smooth(clamp((q-n)*9/.9,0,1)))*.5%1; S.tex[1].offset.x=0; }   // the boards round the court hold a picture for nine seconds, then the next one slides in; the table keeps its own (the others run on: syncScene)
  SHOW.uLive.value=(SHOW.uLive.value+d)%2000; SHOW.uShowT.value=(SHOW.uShowT.value+d*[1,1,.6,.3,.8][S.k||0])%1000; SHOW.uWave.value=S.k===1?v.w:0;
  if(FANS.U){ const B=FANS.U.uBeat.value, C=game.chant; if(C) B.x=C.beat%16; B.y=clamp(B.y+(C?d*1.2:-d*2),0,.72); }   // the seats clap on the beat of the chant, more of them with every second
}
function hallBand(root,o0,y0,o1,y1,m,period=32,n=8){   // a strip all round the hall, between two heights and two distances from the inner edge of the stands
  const A=bowlSegs(o0), B=bowlSegs(o1), pos=[], nor=[], uv=[], idx=[]; let T=0; for(const s of A) T+=s[0]; const reps=Math.max(1,Math.round(T/period))/T; let u=0;
  A.forEach(([la,fa,kind],s)=>{ const [lb,fb]=B[s], k=kind==='corner'?n:1; for(let i=0;i<k;i++){ const o=pos.length/3; for(const [f,l,t,y,v] of [[fa,la,i/k,y0,0],[fa,la,(i+1)/k,y0,0],[fb,lb,(i+1)/k,y1,1],[fb,lb,i/k,y1,1]]){ const p=f(l*t); pos.push(p[0],y,p[1]); nor.push(Math.sin(p[2]),0,Math.cos(p[2])); uv.push((u+la*t)*reps,v); } idx.push(o,o+1,o+2,o,o+2,o+3); } u+=la; });
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); g.setIndex(idx); const o=new THREE.Mesh(g,m); o.layers.set(L_STANDS); root.add(o); return o;
}
// Between the two tiers a ring of rooms opens towards the court, and the band of moving pictures is the front of their balcony. The rooms are real: a wall at the back, a ceiling with its lamps, a partition on either side, and people at the rail (fanSeat).
const SUITE={w:3.5,o0:10.42,o1:12.1,y0:7.35,y1:9.40,n:8};   // how wide a room is, from where to where it goes, floor and ceiling, how many different ones there are
function suiteRooms(cb){ let k=0; bowlSegs(SUITE.o0).forEach(([l],s)=>{ const n=Math.round(l/SUITE.w); for(let i=0;i<n;i++) cb(k++,(o,t)=>{ const [L,f]=bowlSegs(o)[s]; return f(L*(i+t)/n); }); }); }   // at(o, t): a place in the room, t from one side of it (0) to the other
function suiteSeats(cb){ suiteRooms((k,at)=>{ for(let i=0;i<5;i++) cb(...at(10.86,.14+.18*i),0,k); for(let i=0;i<3;i++) cb(...at(11.42,.22+.28*i),1,k); }); }   // cb(x, z, turn, row, room)
function suiteArt(){   // from the top: the walls of eight rooms, 73 points a metre; their ceilings; walnut for the partitions, and the carpet
  const W=2048, H=256, c=document.createElement('canvas'); c.width=W; c.height=H; const g=c.getContext('2d'), R=Math.random, w=W/SUITE.n, h=150, pick=a=>a[(R()*a.length)|0], glow=(x,y,r,col,a,k=1)=>{ g.save(); g.translate(x,y); g.scale(1,k); const q=g.createRadialGradient(0,0,0,0,0,r); q.addColorStop(0,`rgba(${col},${a})`); q.addColorStop(.35,`rgba(${col},${a*.42})`); q.addColorStop(1,`rgba(${col},0)`); g.fillStyle=q; g.fillRect(-r,-r,2*r,2*r); g.restore(); }, box=(x,y,a,b,col)=>{ g.fillStyle=col; g.fillRect(x,y,a,b); };
  const man=(x,f,k)=>{ const s=pick(['#8d5f45','#b98a68','#d9ae8c','#5f3d2a','#c79a78']), t=pick(['#171b26','#23262e','#4a1420','#e6e1d6','#1f3358','#2d3b34','#6a5138']), y=h-f; g.fillStyle=t; g.beginPath(); g.moveTo(x-19*k,h); g.lineTo(x-18*k,y+34*k); g.quadraticCurveTo(x-16*k,y+24*k,x-5*k,y+21*k); g.lineTo(x+5*k,y+21*k); g.quadraticCurveTo(x+16*k,y+24*k,x+18*k,y+34*k); g.lineTo(x+19*k,h); g.fill(); if(t==='#171b26'||t==='#23262e'){ g.fillStyle='#e9e4da'; g.beginPath(); g.moveTo(x-4*k,y+21*k); g.lineTo(x+4*k,y+21*k); g.lineTo(x,y+40*k); g.fill(); } g.fillStyle=s; g.fillRect(x-3.4*k,y+13*k,6.8*k,9*k); g.beginPath(); g.ellipse(x,y+9*k,6.4*k,8.6*k,0,0,7); g.fill(); g.fillStyle=pick(['#17120f','#2a1c12','#3b2a1c','#6e5a48','#0f0d0c']); g.beginPath(); g.ellipse(x,y+5*k,7*k,6.4*k,0,Math.PI,0); g.fill(); };
  const tv=(x,y,a,b)=>{ glow(x+a/2,y+b/2,a*.9,'120,170,255',.45,.8); box(x-3,y-3,a+6,b+6,'#08090c'); g.save(); g.beginPath(); g.rect(x,y,a,b); g.clip(); box(x,y,a,b*.42,'#2b2f4c'); for(let i=0;i<70;i++) box(x+R()*a,y+R()*b*.40,2,2,pick(['#8c2333','#d8d3cc','#2b56a5','#1a1c26'])); g.fillStyle='#e2b676'; g.beginPath(); g.moveTo(x+a*.10,y+b*.40); g.lineTo(x+a*.92,y+b*.40); g.lineTo(x+a*1.06,y+b); g.lineTo(x-a*.08,y+b); g.fill(); g.fillStyle='#a32438'; g.beginPath(); g.moveTo(x+a*.66,y+b*.55); g.lineTo(x+a*.95,y+b*.55); g.lineTo(x+a,y+b*.80); g.lineTo(x+a*.67,y+b*.80); g.fill(); for(let i=0;i<8;i++) box(x+a*(.2+.65*R()),y+b*(.42+.34*R()),2.4,8,i%2?'#d23246':'#3b7be0'); box(x+a*.2,y+b*.88,a*.6,b*.09,'#f2f2f0'); box(x+a*.2,y+b*.88,a*.12,b*.09,'#c4202f'); box(x+a*.68,y+b*.88,a*.12,b*.09,'#1c55b8'); g.restore(); };
  for(let i=0;i<SUITE.n;i++){ const x=i*w, kind=i%4, dark=[[84,52,32],[70,46,34],[92,60,38],[64,44,36]][kind], q=g.createLinearGradient(0,0,0,h); g.save(); g.beginPath(); g.rect(x,0,w,h+2); g.clip(); q.addColorStop(0,'#ffe2ae'); q.addColorStop(.10,'#e2ab68'); q.addColorStop(.45,`rgb(${dark.map(v=>v*1.45|0)})`); q.addColorStop(1,`rgb(${dark.map(v=>v*.62|0)})`); g.fillStyle=q; g.fillRect(x,0,w,h+2);   // light out of a slot under the ceiling runs down the walnut
    for(let p=0;p<w;p+=8){ box(x+p,0,1.6,h+2,'rgba(24,10,4,.34)'); box(x+p+1.6,0,1,h+2,'rgba(255,220,170,.10)'); }
    if(kind===0){ box(x+44,26,168,84,'#1a100b'); const s=g.createLinearGradient(0,28,0,108); s.addColorStop(0,'#ffc777'); s.addColorStop(1,'#c9772c'); g.fillStyle=s; g.fillRect(x+48,30,160,76); for(const y of [54,80,106]){ box(x+48,y,160,3,'#23140c'); for(let b=0;b<22;b++){ const t=10+R()*8, u=x+51+b*7.1; if(R()<.10) continue; box(u,y-t,4.6,t,pick(['#1f4a2c','#5e1c12','#2a1a10','#e7d9b0','#143049','#8a4a16'])); box(u+1.4,y-t-4,1.8,4,'#1a1210'); box(u+.6,y-t+1,1,t-2,'rgba(255,255,255,.55)'); } } for(const b of [58,128,198]){ box(x+b-.6,0,1.2,14,'#120c08'); glow(x+b,18,26,'255,226,170',.95); g.fillStyle='#fff3d6'; g.beginPath(); g.arc(x+b,18,4.6,0,7); g.fill(); } }
    else if(kind===1){ tv(x+18,28,102,58); tv(x+136,28,102,58); box(x+8,96,240,3,'#ffd691'); glow(x+128,97,120,'255,206,132',.40,.25); }
    else if(kind===2) for(let b=0;b<3;b++){ const u=x+24+b*76; glow(u+28,30,46,'255,226,176',.75,1.2); box(u-2,34,60,60,'#c99a45'); box(u+2,38,52,52,['#7d1220','#12161f','#0d3a85'][b]); b===0?flameSign(g,u+28,64,42):b===1?fitText(g,'3V3',u+8,52,40,24,{col:'#e8b54a'}):wolfSign(g,u+28,63,40); box(u+16,27,24,3,'#fff1cf'); }
    else { box(x+96,24,64,h,'#1a100b'); const s=g.createLinearGradient(0,28,0,h); s.addColorStop(0,'#fff4dc'); s.addColorStop(1,'#d9a468'); g.fillStyle=s; g.fillRect(x+100,28,56,h); glow(x+128,60,90,'255,232,190',.35); for(const b of [40,214]){ glow(x+b,58,44,'255,220,160',.85,1.4); box(x+b-2.5,34,5,50,'#fff0cc'); } }
    for(let n=2+(R()*3|0);n--;) man(x+26+R()*(w-52),112+R()*14,.92+R()*.14); box(x,h-26,w,28,'rgba(20,10,8,.35)'); g.restore(); }
  for(let i=0;i<SUITE.n;i++){ const x=i*w, y=156, q=g.createLinearGradient(0,y,0,y+64); q.addColorStop(0,'#c98f55'); q.addColorStop(.12,'#57402f'); q.addColorStop(.86,'#33261d'); q.addColorStop(1,'#1c1511'); g.fillStyle=q; g.fillRect(x,y-3,w,70); for(const b of [.17,.5,.83]){ g.save(); g.beginPath(); g.rect(x,y-3,w,70); g.clip(); glow(x+w*b,y+34,34,'255,222,166',.80); g.fillStyle='#fffaf0'; g.beginPath(); g.ellipse(x+w*b,y+34,7.5,7.5,0,0,7); g.fill(); g.restore(); } }   // its upper edge: at the back wall
  box(0,226,W/2,30,'#5b3b26'); for(let x=0;x<W/2;x+=5) box(x,226,1.4,30,'rgba(20,8,2,.4)'); box(W/2,226,W/2,30,'#241a1c'); const t=canvasTex(c); t.anisotropy=4; return t;
}
function suiteBuild(root){
  const S=SUITE, pos=[], uv=[], col=[], idx=[], quad=(P,U,k)=>{ const o=pos.length/3; P.forEach(p=>pos.push(...p)); U.forEach(u=>uv.push(...u)); for(let i=0;i<4;i++) col.push(k,k,k); idx.push(o,o+1,o+2,o,o+2,o+3); }, v=y=>1-y/256, flat=(x,y)=>[0,1,2,3].map(i=>[x+.06*(i===1||i===2),y-(i>1?.03:0)]);
  suiteRooms((n,at)=>{ const u=(n*3)%S.n/S.n, e=1/2048, U=[u+e,u+1/S.n-e], k=.80+.34*((n*37)%11)/10, a0=at(S.o0,0), b0=at(S.o0,1), a1=at(S.o1,0), b1=at(S.o1,1), p=(q,y)=>[q[0],y,q[1]];
    quad([p(a1,S.y0),p(b1,S.y0),p(b1,S.y1),p(a1,S.y1)],[[U[0],v(150)],[U[1],v(150)],[U[1],v(1)],[U[0],v(1)]],k); quad([p(a1,S.y1),p(b1,S.y1),p(b0,S.y1),p(a0,S.y1)],[[U[0],v(156)],[U[1],v(156)],[U[1],v(218)],[U[0],v(218)]],k);
    quad([p(a0,S.y0),p(b0,S.y0),p(b1,S.y0),p(a1,S.y0)],flat(.6,v(236)),k); quad([p(a0,S.y0),p(a1,S.y0),p(a1,S.y1),p(a0,S.y1)],flat(.1,v(236)),k*1.25); const f=at(S.o0-.02,.016), h=at(S.o0-.02,-.016); quad([p(h,S.y0),p(f,S.y0),p(f,S.y1),p(h,S.y1)],flat(.3,v(236)),k*.55); });
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); g.setAttribute('color',new THREE.Float32BufferAttribute(col,3)); g.setIndex(idx); const m=glowMat({map:suiteArt(),side:THREE.DoubleSide,fog:false,vertexColors:true},1), o=new THREE.Mesh(g,m); o.layers.set(L_STANDS); root.add(o); WORDS.push(()=>{ const t=m.map; m.map=suiteArt(); t.dispose(); });
}
function parapetArt(){   // the front of the second tier, sixteen metres of it: dark panels between slim gold lines, and on them the name of the house and its titles in letters that are lit from behind
  const W=2048, H=64, c=document.createElement('canvas'); c.width=W; c.height=H; const g=c.getContext('2d'), q=g.createLinearGradient(0,0,0,H); q.addColorStop(0,'#24232a'); q.addColorStop(.5,'#1a1a20'); q.addColorStop(1,'#101015'); g.fillStyle=q; g.fillRect(0,0,W,H);
  for(let i=0;i<8;i++){ g.fillStyle='rgba(0,0,0,.55)'; g.fillRect(i*256,0,3,H); g.fillStyle='rgba(255,255,255,.07)'; g.fillRect(i*256+3,0,2,H); } g.fillStyle='#b98a3e'; g.fillRect(0,2,W,2); g.fillRect(0,H-4,W,2);
  const back=(x,w,a)=>{ g.save(); g.translate(x+w/2,H/2); g.scale(1,46/w*1.2); const r=g.createRadialGradient(0,0,0,0,0,w*.62); r.addColorStop(0,`rgba(255,170,80,${a})`); r.addColorStop(1,'rgba(255,140,50,0)'); g.fillStyle=r; g.fillRect(-w,-w,2*w,2*w); g.restore(); }, words=(t,x,w,o)=>{ back(x,w,.42); fitText(g,t,x,15,w,34,Object.assign({wide:1.6},o)); };
  for(const x of [60,1084]){ flameSign(g,x+22,31,46); words('赤焰球馆',x+62,190,{han:1,col:'#fff0d4'}); } words('BLAZE ARENA',470,430,{col:'#fff3dc'}); words('总冠军',1530,140,{han:1,col:'#ffd98a'}); ['2021','2025'].forEach((t,i)=>words(t,1702+i*134,104,{col:'#ffd98a'}));   // the years on the red banners under the roof (bannerArt)
  const t=canvasTex(c); t.wrapS=THREE.RepeatWrapping; return t;
}
function bannerArt(){   // eight banners side by side
  const c=document.createElement('canvas'); c.width=1024; c.height=256; const g=c.getContext('2d');
  for(let i=0;i<8;i++){ const x=i*128, red=i%2===0, s=g.createLinearGradient(x,0,x+128,0); for(let j=0;j<=8;j++) s.addColorStop(j/8,j%2?(red?'#8f1a29':'#1a3a7c'):(red?'#74131f':'#142f66')); g.fillStyle=s; g.fillRect(x+3,0,122,256); g.fillStyle='#e8b54a'; g.fillRect(x+3,0,122,4); g.fillRect(x+3,238,122,5);
    if(i%4<2){ fitText(g,red?'赤焰':'苍狼',x+34,22,60,30,{han:1}); fitText(g,String([23,7,30,11,1,50,2,9][i]),x+20,76,88,92,{line:'#e8b54a',lw:5}); fitText(g,'退役球衣',x+30,192,68,20,{han:1}); } else { (red?flameSign:wolfSign)(g,x+64,62,84); fitText(g,'冠军',x+28,122,72,42,{han:1,col:'#f3d58e'}); fitText(g,String(2019+i),x+28,186,72,32); } }
  const t=canvasTex(c); return t;
}
const HALO={a:12.6,b:21,y:18.7,h:1.9,t:.45,n:96};
function haloBuild(put,bar,rib,ice,dark,top){   // an oval screen that hangs over the whole court, with a picture inside and outside and a line of light along both edges
  const H=HALO, P=[], U=[], I=[], E=[], F=[], n=H.n, at=(i,d)=>{ const t=i/n*Math.PI*2, c=Math.cos(t), s=Math.sin(t), p=2/2.6, x=Math.sign(c)*Math.pow(Math.abs(c),p), z=Math.sign(s)*Math.pow(Math.abs(s),p); return [x*(H.a+d),14+z*(H.b+d)]; }, L=[0]; for(let i=0;i<n;i++){ const a=at(i,0), b=at(i+1,0); L.push(L[i]+Math.hypot(b[0]-a[0],b[1]-a[1])); }
  const strip=(o,d0,y0,d1,y1)=>{ const p=[]; for(let i=0;i<n;i++){ const a=at(i,d0), b=at(i+1,d0), c=at(i+1,d1), d=at(i,d1), g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute([a[0],y0,a[1],b[0],y0,b[1],c[0],y1,c[1],d[0],y1,d[1]],3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(new Float32Array(12),3)); g.setIndex([0,1,2,0,2,3]); o.push(g); } };
  for(const [d,s] of [[0,1],[H.t,-1]]) for(let i=0;i<n;i++){ const a=at(i,d), b=at(i+1,d), o=P.length/3, u0=s*L[i]/L[n]*2, u1=s*L[i+1]/L[n]*2; P.push(a[0],H.y,a[1],b[0],H.y,b[1],b[0],H.y+H.h,b[1],a[0],H.y+H.h,a[1]); U.push(u0,0,u1,0,u1,1,u0,1); I.push(o,o+1,o+2,o,o+2,o+3); }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(new Float32Array(P.length),3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2)); g.setIndex(I); put(g,rib);
  strip(F,-.06,H.y-.12,H.t+.06,H.y-.12); strip(F,-.06,H.y+H.h+.12,H.t+.06,H.y+H.h+.12); put(hoopMerge(F),dark);
  for(const d of [-.06,H.t+.06]) for(const y of [H.y-.12,H.y+H.h]) strip(E,d,y,d,y+.12); strip(E,H.t*.5-.08,H.y-.14,H.t*.5+.08,H.y-.14); put(hoopMerge(E),ice);
  for(let i=0;i<n;i+=8){ const a=at(i,H.t/2); bar(.05,top-H.y-H.h,.05,a[0],(top+H.y+H.h)/2,a[1]); }
}
// Steel, boxes and pipes under the roof: the light of the bright floor from below lies at the corners of the shapes, nothing is worked out while the game runs
function roofSteel(list){   // [geometry, colour, how much light reaches it]
  const n=list.map(e=>e[0].attributes.position.count), o=hoopMerge(list.map(e=>e[0])), P=o.attributes.position, N=o.attributes.normal, C=new Float32Array(P.count*3), c=new THREE.Color(); let i=0;
  list.forEach(([,hex,k=1],j)=>{ c.set(hex).convertSRGBToLinear(); for(const e=i+n[j];i<e;i++){ const d=-N.getY(i), y=P.getY(i), l=2.2*k*(d>0?.42+.70*d:.42+.26*d)*(1-.42*smooth(clamp((y-ROOF+2.4)/1.2,0,1)))*(1.12-.52*smooth(clamp((Math.hypot(P.getX(i),(P.getZ(i)-14)*.8)-12)/30,0,1))); C[i*3]=c.r*l; C[i*3+1]=c.g*l; C[i*3+2]=c.b*l; } });
  o.setAttribute('color',new THREE.BufferAttribute(C,3)); return o;
}
function roofDeck(){   // sheets of ribbed steel on their beams, brighter over the two rings of light
  const g=new THREE.PlaneGeometry(110,120,44,48); g.rotateX(Math.PI/2); g.translate(0,ROOF+.4,14); const P=g.attributes.position, C=new Float32Array(P.count*3); for(let i=0;i<P.count;i++){ const x=Math.abs(P.getX(i)), z=Math.abs(P.getZ(i)-14); let l=.62; for(const [o,k] of [[-1.2,1.5],[3.6,1.9]]){ const d=Math.max(x-BOWL.X-o,z-BOWL.Z-o); l+=k*Math.exp(-d*d/11); } l*=1-.5*smooth(clamp((Math.hypot(x,z*.8)-20)/26,0,1)); C[i*3]=C[i*3+1]=C[i*3+2]=l; } g.setAttribute('color',new THREE.BufferAttribute(C,3));
  const m=new THREE.MeshBasicMaterial({vertexColors:true}); m.color.setRGB(.022,.030,.054); m.onBeforeCompile=s=>{ s.vertexShader='varying vec2 vR;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n vR=position.xz;'); s.fragmentShader='varying vec2 vR;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n { vec2 u=vR/vec2(.6,3.), f=max(fwidth(u),1e-4), a=abs(fract(u)-.5); float r=mix(.5,smoothstep(.20-f.x,.20+f.x,a.x),clamp(1.6-f.x*2.4,0.,1.)), b=clamp((a.y-.455)/f.y+.5,0.,1.)*min(1.,.09/f.y); diffuseColor.rgb*=mix(.62+.76*r,2.6,b); }'); }; m.customProgramCacheKey=()=>'deck'; return [g,m];
}
function hallBuild(root,lamps,ribbon){   // lamps: [x,y,z,size]
  const put=(g,m)=>{ const o=new THREE.Mesh(g,m); o.layers.set(L_STANDS); root.add(o); return o; }, F={}, flat=c=>F[c]||(F[c]=new THREE.MeshBasicMaterial({color:new THREE.Color(c).convertSRGBToLinear(),side:THREE.DoubleSide})), from=root.children.length;
  seatRows(root); tierBuild(root);
  const T=TIERS[1], top=T.o+T.rows*T.d-.45, lit=(map,k,f=glowMat)=>f({map,side:THREE.DoubleSide,fog:false},k), ice=glowMat({side:THREE.DoubleSide,fog:false}), gold=glowMat({side:THREE.DoubleSide,fog:false}); ice.color.setRGB(.42,.66,1.0); gold.color.setRGB(.90,.64,.30);
  hallBand(root,10.40,5.95,10.40,6.80,flat('#2b2a32')); hallBand(root,10.32,6.80,10.32,7.82,lit(ribbon,1.05,showMat),32); suiteBuild(root); { const m=glowMat({map:parapetArt(),side:THREE.DoubleSide,fog:false},.92); GFX.leds.push(m); hallBand(root,10.36,9.44,10.40,9.95,m,16); WORDS.push(()=>{ const t=m.map; m.map=parapetArt(); t.dispose(); }); }
  // the third tier hangs over the second: its dark underside, a wide ribbon of light along its edge
  hallBand(root,18.0,15.5,17.0,15.7,flat('#25242c')); const rib=lit(ribbon,1.1,showMat); hallBand(root,17.0,15.7,17.0,17.15,rib,45); hallBand(root,17.0,17.15,17.1,17.6,flat('#2b2a32')); hallBand(root,top,T.y+(T.rows-1)*T.h,top,ROOF+.5,flat('#25242c'));
  { const E=(m,...L)=>{ for(const [o,y,h] of L) hallBand(root,o,y,o,y+h,m); }; E(ice,[10.30,6.74,.05],[10.30,7.83,.05],[16.98,15.64,.07],[16.98,17.16,.07],[top-.1,ROOF-1.2,.16]); E(gold,[10.34,9.42,.05],[10.38,8.16,.03]); }
  // every second step of the lower stands carries a thin line of light
  { const pos=[], idx=[]; for(let r=1;r<BOWL.rows;r+=2) bowlSegs(r*BOWL.d-.445).forEach(([l,f,kind,side],k)=>{ if(r===1&&kind==='side'&&side<0) return; const n=kind==='corner'?6:1, y=bowlHeight(r)-.035; for(let i=0;i<n;i++){ const a=f(l*i/n), b=f(l*(i+1)/n), o=pos.length/3; pos.push(a[0],y-.03,a[1],b[0],y-.03,b[1],b[0],y,b[1],a[0],y,a[1]); idx.push(o,o+1,o+2,o,o+2,o+3); } });
    const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(new Float32Array(pos.length),3)); g.setIndex(idx); const m=ice.clone(); m.color.multiplyScalar(.95); put(g,m); }
  // roof: deep trusses both ways, air ducts, walkways and stacks of loudspeakers, and two rings of light over the court
  const G=[], bar=(w,h,d,x,y,z)=>{ const g=new THREE.BoxGeometry(w,h,d); g.translate(x,y,z); G.push(g); }, y0=ROOF-3; for(let j=-4;j<=8;j++){ const z=j*6-1; bar(78,.22,.22,0,y0,z); bar(78,.22,.22,0,y0+2.2,z); for(let i=-9;i<=9;i++){ const g=new THREE.BoxGeometry(.12,3.1,.12); g.rotateZ(i%2?.78:-.78); g.translate(i*4,y0+1.1,z); G.push(g); } } for(const x of [-27,-18,-9,9,18,27]){ bar(.26,.26,84,x,y0-.1,14); bar(.26,.26,84,x,y0+2.3,14); }
  for(const x of [-5.5,0,5.5]) bar(.14,.14,29,x,15.35,14); for(let j=0;j<5;j++) bar(11.6,.14,.14,0,15.35,j*7); for(const x of [-5.5,5.5]) for(const z of [0,28]) bar(.05,y0-15.3,.05,x,(y0+15.3)/2,z);
  // the lamps hang on trusses, not in the air
  const truss=(x,y,z,l,ax)=>{ for(const [a,b] of [[-.22,0],[.22,0],[0,.42]]) ax?bar(l,.06,.06,x,y+.12+b,z+a):bar(.06,.06,l,x+a,y+.12+b,z); for(let i=0;i<l/1.5;i++){ const p=-l/2+(i+.5)*1.5, g=new THREE.BoxGeometry(.035,.62,.035); ax?g.rotateZ(i%2?.9:-.9):g.rotateX(i%2?.9:-.9); g.translate(ax?x+p:x,y+.33,ax?z:z+p); G.push(g); } for(const e of [-.32,.32]) ax?bar(.04,y0-y-.5,.04,x+e*l,(y0+y+.5)/2,z):bar(.04,y0-y-.5,.04,x,(y0+y+.5)/2,z+e*l); };
  for(const e of [-1,1]){ truss(e*17.5,12.6,14,42,0); truss(e*20.4,14.4,16.3,42,0); } for(const z of [-10.6,38.6]) truss(0,12.6,z,30,1);
  haloBuild(put,bar,rib,ice,flat('#141822'),y0);
  { const E=[]; for(const x of [-27,-18,-9,9,18,27]) E.push(hoopBox(.10,.05,84,x,y0-.27,14)); for(let j=-3;j<=7;j+=2) E.push(hoopBox(78,.05,.10,0,y0-.15,j*6-1)); const m=ice.clone(); m.color.setRGB(.20,.40,.80); put(hoopMerge(E),m); }   // a grid of blue light under the roof
  { const K=G.map(g=>[g,'#7f8dab']), add=(g,c,k)=>K.push([g,c,k]), box=(w,h,d,x,y,z,c,k)=>add(hoopBox(w,h,d,x,y,z),c,k);
    for(const x of [-13.6,13.6]){ const q=new THREE.CylinderGeometry(.62,.62,84,14,1,true); q.rotateX(Math.PI/2); q.translate(x,y0-.95,14); add(q,'#9aa6bd'); for(let j=-13;j<=13;j++){ const r=new THREE.CylinderGeometry(.67,.67,.10,14,1,true); r.rotateX(Math.PI/2); r.translate(x,y0-.95,14+j*3.1); add(r,'#b9c4d8'); if(j%2) box(.05,1.2,.05,x,y0-.35,14+j*3.1,'#59647c'); } }
    for(const x of [-21.5,21.5]){ box(1.1,.07,84,x,y0-1.35,14,'#4a546b'); for(const e of [-.52,.52]){ for(const h of [.55,1.05]) box(.045,.045,84,x+e,y0-1.35+h,14,'#8b98b4'); for(let j=-10;j<=10;j++) box(.045,1.1,.045,x+e,y0-.8,14+j*4,'#8b98b4'); } }
    for(const x of [-15,15]) for(const z of [2,14,26]){ const ry=Math.sign(x)*Math.PI/2, S=[]; let y=20.6, d=0, t=.02; for(let i=0;i<10;i++){ const g=hoopBox(1.25,.31,.62,0,-.17,0), f=hoopBox(1.13,.23,.02,0,-.17,.32); for(const q of [g,f]){ q.rotateX(t); q.translate(0,y,d); S.push([q,q===g?'#20252f':'#3d465a']); } y-=.34*Math.cos(t); d-=.34*Math.sin(t); t+=.018*i*.62; } S.push([hoopBox(1.3,.10,.9,0,20.72,0),'#4a546b']); for(const e of [-.5,.5]) S.push([hoopBox(.035,y0-20.7,.035,e,(y0+20.7)/2,0),'#59647c']); for(const [g,c] of S){ g.rotateY(ry); g.translate(x,0,z); add(g,c,1.25); } }
    for(const [x,y,z,w,d] of lamps.boxes) box(w+.16,.17,d+.16,x,y+.07,z,'#1b2130',1.1);
    const m=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide}); m.color.setScalar(.45); put(roofSteel(K),m); put(...roofDeck()); }
  { const R=[]; for(const [o,w,y] of [[-1.2,.42,y0-.6],[3.6,.60,y0-.2]]){ const A=bowlSegs(o), B=bowlSegs(o+w); A.forEach(([la,fa,kind],k)=>{ const [lb,fb]=B[k], n=kind==='corner'?8:1; for(let i=0;i<n;i++){ const a=fa(la*i/n), b=fa(la*(i+1)/n), c=fb(lb*(i+1)/n), d=fb(lb*i/n), g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute([a[0],y,a[1],b[0],y,b[1],c[0],y,c[1],d[0],y,d[1]],3)); g.setAttribute('normal',new THREE.Float32BufferAttribute([0,-1,0,0,-1,0,0,-1,0,0,-1,0],3)); g.setIndex([0,1,2,0,2,3]); R.push(g); } }); } const m=ice.clone(); m.color.setRGB(.80,.92,1.1); put(hoopMerge(R),m); }
  { const P=[]; const hang=(x,z,ry,i)=>{ const g=new THREE.PlaneGeometry(1.7,3.4), u=g.attributes.uv; for(let k=0;k<u.count;k++) u.setX(k,(i%8+u.getX(k))/8); g.rotateY(ry); g.scale(1.5,1.5,1); g.translate(x*1.25,22.3,14+(z-14)*1.12); P.push(g); }; for(let i=0;i<8;i++){ const x=(i-3.5)*2.5; hang(x,-9.5,0,i); hang(-x,37.5,Math.PI,i+3); } for(let i=0;i<6;i++){ hang(-16.5,4+i*4,Math.PI/2,i+1); hang(16.5,24-i*4,-Math.PI/2,i+2); }
    const m=put(hoopMerge(P),glowMat({map:bannerArt(),side:THREE.DoubleSide,fog:false},.85)); WORDS.push(()=>{ const t=m.material.map; m.material.map=bannerArt(); t.dispose(); }); }
  // what is made of the same stuff is drawn in one go
  { const by=new Map(); for(const o of root.children.slice(from)) if(o.isMesh&&!o.isInstancedMesh&&o.material.isMeshBasicMaterial){ (by.get(o.material)||by.set(o.material,[]).get(o.material)).push(o); } for(const [m,L] of by) if(L.length>1){ L.forEach(o=>root.remove(o)); put(hoopMerge(L.map(o=>o.geometry)),m); }
    for(const o of root.children.slice(from)) if(o.isMesh&&!o.isInstancedMesh&&o.frustumCulled){ o.geometry.computeBoundingBox(); const b=o.geometry.boundingBox; if(b.min.x<-10&&b.max.x>10&&b.max.z-b.min.z>30) standsRing(o); else standsPart(o,b.clone()); } }
  // what a lens makes of a lamp
  { const c=document.createElement('canvas'); c.width=c.height=128; const g=c.getContext('2d'), s=g.createRadialGradient(64,64,0,64,64,64); s.addColorStop(0,'rgba(255,248,232,.95)'); s.addColorStop(.08,'rgba(255,244,222,.60)'); s.addColorStop(.20,'rgba(255,240,214,.26)'); s.addColorStop(.45,'rgba(240,236,226,.08)'); s.addColorStop(1,'rgba(220,226,240,0)'); g.fillStyle=s; g.fillRect(0,0,128,128); g.globalAlpha=.20; g.fillStyle='#fff2d8'; g.beginPath(); g.ellipse(64,64,62,1.0,0,0,7); g.fill();
    const by={}; for(const l of lamps) (by[l[3]]||(by[l[3]]=[])).push(l[0],l[1]-.08,l[2]); for(const z in by){ const pg=new THREE.BufferGeometry(); pg.setAttribute('position',new THREE.Float32BufferAttribute(by[z],3)); const q=new THREE.PointsMaterial({map:new THREE.CanvasTexture(c),size:z*1.6,sizeAttenuation:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}); q.onBeforeCompile=s=>{ s.uniforms.uHouse=SHOWUP.uHouse; s.vertexShader='varying float vHz;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n vHz=position.z;'); s.fragmentShader='varying float vHz; '+HOUSE_GLSL+'\n'+s.fragmentShader.replace('#include <map_particle_fragment>','#include <map_particle_fragment>\n diffuseColor.rgb*=house(vHz);'); }; q.customProgramCacheKey=()=>'lampglow'; const o=new THREE.Points(pg,q); standsPart(o,new THREE.Box3().setFromBufferAttribute(pg.attributes.position).expandByScalar(z*.8)); o.renderOrder=4; o.layers.set(L_MAIN); root.add(o); } }
}

// ---------- round the court ----------
function arenaBuild(scene){
  crowdInit(scene);   // steps and the people at the court (crowd.js)
  const lm=new THREE.MeshBasicMaterial({color:0xfff6e0}), glow=Object.assign([],{boxes:[]}), L=[], lamp=(w,d,x,y,z)=>{ const a=Math.round(w/.4), b=Math.round(d/.4); for(let i=0;i<a;i++) for(let j=0;j<b;j++){ const g=new THREE.PlaneGeometry(w/a-.05,d/b-.05); g.rotateX(Math.PI/2); g.translate(x+((i+.5)/a-.5)*w,y-.03,z+((j+.5)/b-.5)*d); L.push(g); } glow.push([x,y,z,w>1?4.2:3]); glow.boxes.push([x,y,z,w,d]); };   // lamps: rows over the court and long trusses over the stands. The floor shows them (gfx.js), so both must know where they are
  for(let i=-1;i<=1;i++) for(let j=0;j<5;j++) if(i||j<1) lamp(1.5,.5,i*5.5,15,j*7);   // none in the middle: the big screen hangs there
  for(const s of [-1,1]) for(let j=0;j<9;j++){ lamp(.55,1.1,s*17.5,12.6,j*4.6-4.4); lamp(.4,.8,s*20.4,14.4,j*4.6-2.1); }
  for(const z of [-10.6,38.6]) for(let i=-3;i<=3;i++) lamp(1.1,.55,i*4.4,12.6,z);
  { const o=new THREE.Mesh(hoopMerge(L),lm); o.geometry.computeBoundingBox(); standsPart(o,o.geometry.boundingBox.clone()); scene.add(o); }
  const t1=movingTex(boardArt), t2=movingTex(ribbonArt), t3=movingTex(tableArt), m1=showMat({map:t1},1.2,2), body=solidMat(), dark=l=>solidGeo(l.map(g=>[g,'#0d0e13',.62,.1])), F=[], S=[];
  // a display w long and h high on a dark case, face towards ry; which part of the picture it shows
  const board=(w,h,x,y,z,ry,at,len=(w-.1)/14.4*(.77/(h-.13)))=>{ const p=new THREE.PlaneGeometry(w-.10,h-.13), u=p.attributes.uv; for(let i=0;i<u.count;i++) u.setX(i,at+u.getX(i)*len); p.translate(0,y+.01,.095); const c=hoopBox(w,h,.15,0,y,0), r=hoopPad(w+.02,.07,.19,.03,0,y+h/2,0,.022,1,2); const J=[]; for(let q=-Math.floor(w/2/1.6);q<=w/2/1.6;q++){ const X=q*1.6; if(Math.abs(X)>w/2-.12) continue; J.push([hoopPad(.05,.082,.202,.012,X,y+h/2,0,.008,1,2),F],[hoopBox(.012,.06,.012,X,y-h/2+.032,.077),F]); }   // clips over the rail, one for each cabinet of the display
    for(const [g,l] of [[p,S],[c,F],[r,F],...J]){ g.rotateY(ry); g.translate(x,0,z); l.push(g); } };
  for(const [z,ry] of [[-2.75,0],[30.75,Math.PI]]) for(const x of [-4.92,4.92]) board(8.15,.9,x,.45,z,ry,((x<0)===(z<14)?0:.5)+.0115,.477);   // left and right of the stand: one of the two pictures of boardArt
  const s0=S.length, f0=F.length; board(26,.9,9.6,.45,14,-Math.PI/2,0); const nearS=S.splice(s0), nearF=F.splice(f0);   // in front of the near seats: left out when the camera looks over it from behind, or its back would cover the feet at the near line (gfxRender)
  const add=(g,m)=>{ const o=new THREE.Mesh(g,m); o.name='boards'; scene.add(o); GFX.mid.push(o); return o; }; add(hoopMerge(S),m1); add(dark(F),body); GFX.nearBoard=[add(hoopMerge(nearS),m1),add(dark(nearF),body)];
  vipBuild(CROWD.root,showMat({map:t2,fog:false},1.40));   // armchairs, the wall behind them and its band of light (courtside.js)
  stageBuild(scene); hallBuild(CROWD.root,glow,t2); const tb=new THREE.Mesh(solidGeo([[hoopBox(.6,.68,6.9,-8.98,.36,14),'#0b0c10',.9]]),body); tb.castShadow=true; scene.add(tb); courtBuild(showMat({map:t3},1.1,1)); SHOW_AT.tex=[t1,t3];   // scorer's table and benches (crowd.js)
  renderer.domElement.addEventListener('webglcontextrestored',()=>setTimeout(fanAgain,50));
}

// ---------- the scoreboard over mid-court ----------
const CUBE={c:null,t:null,key:'',g:null};
function cubeArt(){   // one side: the two teams, the score, the clock
  const g=CUBE.c.getContext('2d'), W=768, H=384, live=game.mode==='game'; if(live&&STAGE.card&&!CLIP.on){ stageCard(g,W,H); return; } g.fillStyle='#07080c'; g.fillRect(0,0,W,H);
  const half=(x,a,b,T,sign,s,lead)=>{ const q=g.createLinearGradient(0,0,0,H); q.addColorStop(0,a); q.addColorStop(1,b); g.fillStyle=q; g.fillRect(x,0,232,H); g.fillStyle='rgba(255,255,255,.05)'; for(let i=0;i<5;i++){ g.beginPath(); g.moveTo(x+i*60,0); g.lineTo(x+i*60+24,0); g.lineTo(x+i*60-60,H); g.lineTo(x+i*60-84,H); g.fill(); } g.save(); g.beginPath(); g.rect(x,0,232,H); g.clip(); sign(g,x+116,78,118); g.restore(); if(live){ fitText(g,String(s),x+26,162,180,138,{wide:1.1}); } fitText(g,T.name,x+66,326,100,36,{han:1,col:'#f2e6cf'}); if(lead){ g.fillStyle='#e8b54a'; g.fillRect(x,H-8,232,8); } };
  const [a,b]=live?game.score:[0,0]; half(0,'#a01a2b','#4c0a14',TEAMS[0],flameSign,a,a>b); half(W-232,'#1c55b8','#08204d',TEAMS[1],wolfSign,b,b>a);
  if(live){ { const q=game.quarter-(game.qBreak?1:0); fitText(g,!game.full?'3 V 3':q>4?'OT':game.qBreak?(q===2?'半场结束':'第'+q+'节结束'):'第'+q+'节',game.qBreak?284:320,30,game.qBreak?200:128,34,{col:game.qBreak?'#ffcf5a':'#c9ccd6'}); } fitText(g,game.full?fmtClock(game.gameClock):String(Math.ceil(game.shotClock)),262,92,244,100,{col:'#ffffff',wide:1.1}); if(game.full){ const s=Math.ceil(game.shotClock); g.strokeStyle='#3a3d49'; g.lineWidth=3; g.strokeRect(318,226,132,92); fitText(g,String(s),334,240,100,64,{col:s<=5?'#ff4030':'#ffb02e'}); } fitText(g,'COURTSIDE',300,340,168,22,{col:'#8d919e',wide:1.8}); }
  else { fitText(g,'COURTSIDE',250,120,268,64); fitText(g,'3V3',300,210,168,84,{col:'#ffb02e'}); }
  if(CLIP.on) clipStrip(g,W,H); g.fillStyle='rgba(0,0,0,.14)'; for(let y=0;y<H;y+=4) g.fillRect(0,y,W,1); CUBE.t.needsUpdate=true;
}
function cubeBuild(scene){
  const jg=CUBE.g=new THREE.Group(); jg.position.set(0,14.6,14); jg.scale.setScalar(1.35); scene.add(jg); CUBE.c=document.createElement('canvas'); CUBE.c.width=768; CUBE.c.height=384; CUBE.t=canvasTex(CUBE.c); GFX.moving.push(CUBE.t); WORDS.push(()=>{ CUBE.key=''; });
  const put=(g,m)=>{ const o=new THREE.Mesh(g,m); jg.add(o); return o; }, D=[], S=[], B=[], G=[], side=(g,l,i)=>{ g.rotateY(i*Math.PI/2); l.push(g); }, t=movingTex(ribbonArt), T=(w,h,y,z,tilt,at)=>{ const g=new THREE.PlaneGeometry(w,h), u=g.attributes.uv; for(let i=0;i<u.count;i++) u.setX(i,at+u.getX(i)*w/(h*32)); g.rotateX(tilt); g.translate(0,y,z); return g; };
  for(let i=0;i<4;i++){   // four pictures that lean towards the seats below, a band over each, lights along the edges
    const f=new THREE.PlaneGeometry(6.6,3.3); f.rotateX(.13); f.translate(0,.05,3.70); side(f,S,i); side(T(6.6,.52,2.02,3.96,.13,i*.25),B,i); const b=hoopPad(6.95,4.4,.30,.12,0,.25,0,.05,1,3); b.rotateX(.13); b.translate(0,0,3.50); side(b,D,i); for(const s of [-1,1]){ const e=hoopBox(.05,4.2,.05,s*3.50,.25,.13); e.rotateX(.13); e.translate(0,0,3.52); side(e,G,i); } const e=hoopBox(6.9,.05,.05,0,-1.97,.14); e.rotateX(.13); e.translate(0,0,3.5); side(e,G,i); }
  D.push(hoopBox(6.7,4.2,6.7,0,.3,0),hoopBox(7.6,.22,7.6,0,2.52,0),hoopBox(5.4,.5,5.4,0,2.9,0)); for(const x of [-2.5,2.5]) for(const z of [-2.5,2.5]) D.push(hoopTube([x,2,z],[x*1.3,7,z*1.3],.03,5));
  const ring=new THREE.CylinderGeometry(4.1,3.95,.62,40,1,true); { const u=ring.attributes.uv; for(let i=0;i<u.count;i++) u.setX(i,u.getX(i)*1); } ring.translate(0,-2.55,0); B.push(ring); const rim=new THREE.TorusGeometry(4.0,.045,6,40); rim.rotateX(Math.PI/2); for(const y of [-2.22,-2.88]){ const r=rim.clone(); r.translate(0,y,0); G.push(r); } rim.dispose();
  const inn=new THREE.CylinderGeometry(3.92,3.92,.66,40,1,true); inn.scale(-1,1,1); inn.translate(0,-2.55,0); B.push(inn);
  // the picture underneath: the badge of the middle circle, for whoever stands below. A light runs round its edge
  { const g=new THREE.CircleGeometry(3.36,48); g.rotateX(Math.PI/2); g.translate(0,-1.86,0); put(g,new THREE.ShaderMaterial({uniforms:{t:GFX.U.tMark,uT:GFX.U.uFloorT},vertexShader:'varying vec2 vP; void main(){ vP=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader:'uniform sampler2D t; uniform float uT; varying vec2 vP; void main(){ float r=length(vP), a=atan(vP.y,vP.x); vec2 g=smoothstep(.3,.7,texture2D(t,vec2(.25,.5)+vP*vec2(.2425,.485)).rg); vec3 c=mix(vec3(.15,.008,.022),vec3(.035,.002,.008),smoothstep(.1,.9,r)); c=mix(c,vec3(1.,.50,.06),g.g); c=mix(c,vec3(1.,.96,.90),g.r); float q=smoothstep(.945,.955,r)*smoothstep(.985,.975,r); c+=q*mix(vec3(.55,.30,.05),vec3(1.5,1.2,.7),pow(.5+.5*cos(a*2.-uT*1.6),8.)); gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}'})); }
  put(hoopMerge(D),new THREE.MeshStandardMaterial({color:new THREE.Color('#0d0f14').convertSRGBToLinear(),roughness:.8,envMapIntensity:.25,side:THREE.DoubleSide})); put(hoopMerge(S),clipMat(glowMat({map:CUBE.t},1.05))); put(hoopMerge(B),glowMat({map:t},1.0)); put(hoopMerge(G),glowMat({},1).clone()).material.color.setRGB(.55,.80,1.15);
  jg.traverse(o=>{ if(o.isMesh) o.name='scoreboard'; });
}
const _cube={f:null,m:null,s:null};
function cubeUpdate(){ showUpdate();
  if(!CUBE.g) return; GFX.U.uFloorT.value=performance.now()/1000%3600; if(!_cube.f){ _cube.f=new THREE.Frustum(); _cube.m=new THREE.Matrix4(); _cube.s=new THREE.Sphere(new THREE.Vector3(0,14.6,14),8); }
  const red=game.mode==='game'&&(game.shotClock<=.05||game.clockOut||game.pendEnd||game.qEndAfter||(game.qBreak||game.over)&&game.dead>0); SOLID.U.uLed.value.set(red?0xff1a10:0x1c1f27);   // the strip round the glass: red when the shot clock is out, and from the moment the clock of the period is: a last shot is in the air under a red board
  camera3.updateMatrixWorld(); if(!_cube.f.setFromProjectionMatrix(_cube.m.multiplyMatrices(camera3.projectionMatrix,camera3.matrixWorldInverse)).intersectsSphere(_cube.s)) return;   // painted only while somebody can see it
  const key=game.mode==='game'?game.score.join(':')+'|'+Math.ceil(game.shotClock)+'|'+(game.full?Math.ceil(game.gameClock)+'q'+game.quarter+game.qBreak:'')+'|'+STAGE.cardN+CLIP.on:'p'+CLIP.on; if(key!==CUBE.key){ CUBE.key=key; cubeArt(); }
}

// ---------- what is painted on the floor ----------
function markTex(){   // left half: the emblem in the centre circle; right half, from the top: the words behind the baskets, along the sides, the flame stained into the wood. R white, G gold
  const c=document.createElement('canvas'); c.width=2048; c.height=1024; const g=c.getContext('2d',{willReadFrequently:true}); g.fillStyle='#000'; g.fillRect(0,0,2048,1024);
  // the badge in the middle circle: the flame of the home side, its tip breaking through the rim, the name across, the hall's name round the edge
  const flame=(x,y,k,col,kx=k)=>{ g.save(); g.translate(x,y); g.scale(kx,k); flamePath(g); g.fillStyle=col; g.fill(); g.restore(); }, ring=(r,w)=>{ g.strokeStyle='#0f0'; g.lineWidth=w; g.beginPath(); g.arc(512,512,r,0,7); g.stroke(); };
  const round=(t,mid,W,h,gap,o)=>{ const up=Math.cos(mid)>0?1:-1, C=[...t], k=c=>c==='I'?.52:1, L=C.reduce((q,c)=>q+k(c)*W+gap,-gap); let q=-L/2; for(const c of C){ const a=mid+up*(q+k(c)*W/2)/393; q+=k(c)*W+gap; g.save(); g.translate(512+Math.sin(a)*393,512-Math.cos(a)*393); g.rotate(up>0?a:a+Math.PI); fitText(g,c,-k(c)*W/2,-h/2,k(c)*W,h,Object.assign({col:'#0f0'},o)); g.restore(); } };   // letters along the edge, upright for whoever stands below
  ring(450,9); ring(336,8); round('赤焰',-.62,84,78,16,{han:1,wide:1.3}); round('球馆',.62,84,78,16,{han:1,wide:1.3}); round('COURTSIDE',Math.PI,60,72,14,{wide:1.5}); for(const s of [-1,1]) flameSign(g,512+s*Math.sin(1.22)*393,512-Math.cos(1.22)*393,84,'#0f0','#000','#0f0');
  flame(500,512,1.44,'#000'); flame(500,512,1.33,'#f00'); flame(500,512,1.22,'#000'); flame(500,512,1.14,'#0f0'); flame(500,604,.72,'#000',.68); flame(500,662,.44,'#0f0',.40);
  g.fillStyle='#000'; g.beginPath(); g.moveTo(130,560); g.lineTo(900,560); g.lineTo(880,726); g.lineTo(110,726); g.fill(); g.fillRect(360,726,290,36); g.lineJoin='round'; for(const lw of [52,0]) fitText(g,'BLAZE',122,556,780,172,{col:lw?'#000':'#f00',line:lw?'#000':'',lw,wide:2.1,slant:.16});
  flame(1240,863,.616,'#f00'); flame(1240,863,.55,'#000'); flame(1240,863,.512,'#0f0'); flame(1240,922,.286,'#000',.253);   // the same flame for the wood round mid-court
  const w=(t,x,y,W,h,o)=>{ fitText(g,t,x,y,W,h,Object.assign({line:'#0f0',lw:15,col:'#f00',wide:1.7},o)); };
  w('BLAZE',1052,62,560,250,{slant:.14}); w('赤焰',1660,84,340,206,{han:1}); g.fillStyle='#0f0'; g.fillRect(1060,340,930,10);
  w('赤焰',1060,470,230,170,{han:1,lw:9}); w('COURTSIDE',1330,484,660,142,{lw:9});
  const p=g.getImageData(0,0,2048,1024).data, d=new Uint8Array(2048*1024*2); for(let y=0,i=0;y<1024;y++) for(let o=(1023-y)*8192,e=o+8192;o<e;o+=4){ d[i++]=p[o]; d[i++]=p[o+1]; }   // two of the four channels are enough: half the memory
  const t=new THREE.DataTexture(d,2048,1024,THREE.RGFormat); t.internalFormat='RG8'; t.magFilter=THREE.LinearFilter; t.minFilter=THREE.LinearMipmapLinearFilter; t.generateMipmaps=true; t.anisotropy=8; t.needsUpdate=true; return t;
}

// ---------- phones and cameras in the stands: short flashes, more of them when the hall is loud ----------
function flashBuild(){
  const P=[], R=Math.random, some=(n,all)=>(x,y,z,ry)=>{ const r=R(); if(r<all) P.push(x+Math.sin(ry)*.3,y+1.15,z+Math.cos(ry)*.3,r<n?R():-R()); }; bowlSeats(some(.06,.24)); for(const T of TIERS) tierSeats(T,some(.08,.26));   // below nought: only in a dark hall
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P.filter((_,i)=>i%4<3),3)); g.setAttribute('k',new THREE.Float32BufferAttribute(P.filter((_,i)=>i%4===3),1));
  const m=new THREE.ShaderMaterial({uniforms:{uTime:FANS.U.uTime,uLevel:FANS.U.uLevel,uHouse:SHOWUP.uHouse,uPix:PIX.U.uPix},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false,
    vertexShader:`attribute float k; uniform float uTime,uLevel,uPix; varying float v; ${HOUSE_GLSL} void main(){ float t=uTime*.55+k*97., n=floor(t), h=fract(sin(n*12.9898+k*78.233)*43758.5453), d=1.-house(position.z), g=step(mix(.80,-1.05+1.5*min(uPix,1.),min(d*1.2,1.)),k); v=step(0.,k)*step(1.-.05-.10*min(uLevel,2.),h)*exp(-fract(t)*14.); v=max(v,g*(.30+1.15*d*(.7+.3*sin(uTime*1.3+k*61.)))); vec4 p=modelViewMatrix*vec4(position+g*d*vec3(0.,.05*sin(uTime*2.1+k*47.),.16*sin(uTime*1.05+k*9.)),1.); gl_Position=v>.01?projectionMatrix*p:vec4(2.,2.,2.,1.); gl_PointSize=clamp((90.+170.*step(.35,v))/-p.z,1.5,16.); }`,   // d: how dark it is there. In a dark hall most of them hold up their phones with the lamp on, and sway
    fragmentShader:`varying float v; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vec3(.82,.91,1.)*v*pow(max(0.,1.-d),2.),1.); }`});
  const o=new THREE.Points(g,m); o.name='fans'; o.frustumCulled=false; o.layers.set(L_STANDS); o.visible=CROWD.on; CROWD.root.add(o); FANS.mesh.push(o);
}
