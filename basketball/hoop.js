// The baskets and the ball: padded portable stands with two pairs of lifting arms, glass boards in an aluminium frame, rims with
// their mount and net hooks, nets of real cord that the ball pushes through, and a pebbled leather ball.
'use strict';

// ---------- small geometry kit ----------
function hoopMerge(list){   // several geometries with one material become one draw call
  let n=0, m=0; const L=list.map(g=>{ const i=g.index?Array.from(g.index.array):Array.from({length:g.attributes.position.count},(_,k)=>k); n+=g.attributes.position.count; m+=i.length; return [g,i]; });
  const P=new Float32Array(n*3), N=new Float32Array(n*3), U=new Float32Array(n*2), I=n>65535?new Uint32Array(m):new Uint16Array(m); let a=0, b=0;
  for(const [g,i] of L){ P.set(g.attributes.position.array,a*3); N.set(g.attributes.normal.array,a*3); if(g.attributes.uv) U.set(g.attributes.uv.array,a*2); for(const k of i) I[b++]=k+a; a+=g.attributes.position.count; g.dispose(); }
  const o=new THREE.BufferGeometry(); o.setAttribute('position',new THREE.BufferAttribute(P,3)); o.setAttribute('normal',new THREE.BufferAttribute(N,3)); o.setAttribute('uv',new THREE.BufferAttribute(U,2)); o.setIndex(new THREE.BufferAttribute(I,1)); return o;
}
function hoopWeld(g){   // points that agree in everything become one: shapes that are drawn out or cut out come as loose triangles, and every point is worked out by the graphics chip once for each
  const A=Object.values(g.attributes), n=A[0].count, I=g.index.array, to=new Uint32Array(n), keep=[], M=new Int32Array(2**Math.ceil(Math.log2(n*2+2))).fill(-1), k=M.length-1, q=A.map(a=>Int32Array.from(a.array,v=>Math.round(v*4096)));
  for(let i=0;i<n;i++){ let h=-2128831035; for(let a=0;a<A.length;a++) for(let s=A[a].itemSize,c=i*s,e=c+s;c<e;c++) h=Math.imul(h^q[a][c],16777619); h^=h>>>15; for(let p=h&k;;p=p+1&k){ const j=M[p]; if(j<0){ M[p]=i; to[i]=keep.length; keep.push(i); break; } let same=true; for(let a=0;same&&a<A.length;a++) for(let s=A[a].itemSize,c=0;c<s;c++) if(q[a][i*s+c]!==q[a][j*s+c]){ same=false; break; } if(same){ to[i]=to[j]; break; } } }
  for(const a of A){ const s=a.itemSize, b=new Float32Array(keep.length*s); keep.forEach((i,o)=>{ for(let c=0;c<s;c++) b[o*s+c]=a.array[i*s+c]; }); a.array=b; a.count=keep.length; } g.setIndex(new THREE.BufferAttribute((keep.length>65535?Uint32Array:Uint16Array).from(I,i=>to[i]),1)); return g;
}
function hoopSoft(g,deg=48){   // rounded edges shade smoothly, flat faces stay flat
  const P=g.attributes.position.array, N=g.attributes.normal.array, M=new Map(), c=Math.cos(deg*Math.PI/180), O=new Float32Array(N.length);
  for(let i=0;i<P.length;i+=3){ const k=Math.round(P[i]*2e3)+','+Math.round(P[i+1]*2e3)+','+Math.round(P[i+2]*2e3); (M.get(k)||M.set(k,[]).get(k)).push(i); }
  for(const l of M.values()) for(const i of l){ let x=0,y=0,z=0; for(const j of l) if(N[i]*N[j]+N[i+1]*N[j+1]+N[i+2]*N[j+2]>c){ x+=N[j]; y+=N[j+1]; z+=N[j+2]; } const s=1/(Math.hypot(x,y,z)||1); O[i]=x*s; O[i+1]=y*s; O[i+2]=z*s; }
  g.attributes.normal.array.set(O); return g;
}
function hoopPad(w,h,d,r,x,y,z,b=r,bs=4,cs=6){   // foam block with rounded edges, r corners of the outline, b of the front
  const s=new THREE.Shape(), X=w/2-b, Y=h/2-b, R=Math.max(.001,r-b*.5); s.moveTo(-X+R,-Y); s.lineTo(X-R,-Y); s.quadraticCurveTo(X,-Y,X,-Y+R); s.lineTo(X,Y-R); s.quadraticCurveTo(X,Y,X-R,Y); s.lineTo(-X+R,Y); s.quadraticCurveTo(-X,Y,-X,Y-R); s.lineTo(-X,-Y+R); s.quadraticCurveTo(-X,-Y,-X+R,-Y);
  const g=new THREE.ExtrudeGeometry(s,{depth:d-2*b,bevelEnabled:true,bevelThickness:b,bevelSize:b,bevelSegments:bs,curveSegments:cs}); g.translate(x,y,z-d/2+b); return hoopSoft(g);
}
const _hpm=new THREE.Matrix4(), _hpq=new THREE.Quaternion(), _hpa=new THREE.Vector3(), _hpb=new THREE.Vector3(), _hpu=new THREE.Vector3(0,1,0), _hp1=new THREE.Vector3(1,1,1);
function hoopTube(a,b,r,seg=14,r2=r){ _hpa.set(...a); _hpb.set(...b).sub(_hpa); const l=_hpb.length(), g=new THREE.CylinderGeometry(r2,r,l,seg,1); g.translate(0,l/2,0); g.applyMatrix4(_hpm.compose(_hpa,_hpq.setFromUnitVectors(_hpu,_hpb.multiplyScalar(1/l)),_hp1)); return g; }
function hoopBeam(a,b,w,h){   // rectangular tube; h is measured in the plane of the basket
  const dx=b[0]-a[0], dy=b[1]-a[1], dz=b[2]-a[2], l=Math.hypot(dx,dy,dz), g=new THREE.BoxGeometry(w,h,l), m=new THREE.Matrix4(); m.lookAt(new THREE.Vector3(...b),new THREE.Vector3(...a),_hpu); m.setPosition((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2); g.applyMatrix4(m); return g;
}
function hoopBar(a,b,w,h,r=.014){   // the same with rounded edges: the lamps draw a thin line along them
  const s=new THREE.Shape(), X=w/2, Y=h/2, l=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]), m=new THREE.Matrix4(); s.moveTo(-X+r,-Y); s.lineTo(X-r,-Y); s.quadraticCurveTo(X,-Y,X,-Y+r); s.lineTo(X,Y-r); s.quadraticCurveTo(X,Y,X-r,Y); s.lineTo(-X+r,Y); s.quadraticCurveTo(-X,Y,-X,Y-r); s.lineTo(-X,-Y+r); s.quadraticCurveTo(-X,-Y,-X+r,-Y);
  const g=new THREE.ExtrudeGeometry(s,{depth:l,bevelEnabled:false,curveSegments:3}); g.translate(0,0,-l/2); m.lookAt(new THREE.Vector3(...b),new THREE.Vector3(...a),_hpu); m.setPosition((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2); g.applyMatrix4(m); return hoopSoft(g);
}
function hoopFace(o,u,v,[x0,y0,x1,y1]){   // a flat picture: o its lower left corner, u to the right, v upwards; which part of the picture (in points of 1024, from the top left)
  const g=new THREE.BufferGeometry(), P=[], N=new THREE.Vector3(...u).cross(new THREE.Vector3(...v)).normalize(), n=[], K=1024; for(const [i,j] of [[0,0],[1,0],[1,1],[0,1]]){ for(let c=0;c<3;c++) P.push(o[c]+u[c]*i+v[c]*j); n.push(N.x,N.y,N.z); }
  g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute([x0/K,1-y1/K,x1/K,1-y1/K,x1/K,1-y0/K,x0/K,1-y0/K],2)); g.setIndex([0,1,2,0,2,3]); return g;
}
const hoopBox=(w,h,d,x,y,z)=>{ const g=new THREE.BoxGeometry(w,h,d); g.translate(x,y,z); return g; };

// ---------- the stand, the board, the ring ----------
const HOOP_ART={arm:[512,0,1024,52],box:[512,56,1024,374],low:[512,378,1024,583]};
function hoopPadTex(){   // left: the picture on the tall pad, with slanted bands, the emblem, the name reading upwards. Right: the name on the arms, the covers of the weights and of the low pads (HOOP_ART)
  const c=document.createElement('canvas'); c.width=c.height=1024; const g=c.getContext('2d');
  g.fillStyle='#20242d'; g.fillRect(508,0,516,54); flameSign(g,540,27,44); fitText(g,'COURTSIDE 3V3',572,10,430,32,{wide:1.5});
  { const [x,y,X,Y]=HOOP_ART.box, k=g.createLinearGradient(0,y,0,Y); k.addColorStop(0,'#8a1626'); k.addColorStop(1,'#560c17'); g.save(); g.beginPath(); g.rect(x,y,X-x,Y-y); g.clip(); g.fillStyle=k; g.fillRect(x,y,X-x,Y-y); g.fillStyle='rgba(255,120,80,.10)'; for(let i=-1;i<5;i++){ g.beginPath(); g.moveTo(x+i*150,Y); g.lineTo(x+i*150+190,y); g.lineTo(x+i*150+250,y); g.lineTo(x+i*150+60,Y); g.fill(); } g.strokeStyle='#e8b54a'; g.lineWidth=7; g.strokeRect(x+14,y+14,X-x-28,Y-y-28); flameSign(g,x+118,y+160,205); fitText(g,'BLAZE',x+212,y+84,262,96,{wide:1.35}); fitText(g,'赤焰主场',x+222,y+202,240,50,{han:true,col:'#ffcf5a'}); g.restore(); }
  { const [x,y,X,Y]=HOOP_ART.low; g.fillStyle='#8e1728'; g.fillRect(x,y,X-x,Y-y); g.fillStyle='rgba(40,4,10,.35)'; g.fillRect(x,Y-46,X-x,46); g.fillStyle='rgba(255,140,90,.10)'; g.fillRect(x,y,X-x,30); fitText(g,'BLAZE',x+196,y+56,122,84,{wide:1.1}); flameSign(g,x+88,y+98,120); flameSign(g,x+424,y+98,120); }
  g.save(); g.beginPath(); g.rect(0,0,508,1024); g.clip(); const q=g.createLinearGradient(0,0,0,1024); q.addColorStop(0,'#a31a2c'); q.addColorStop(.6,'#7c1220'); q.addColorStop(1,'#4c0a14'); g.fillStyle=q; g.fillRect(0,0,512,1024);
  g.fillStyle='rgba(255,120,80,.10)'; for(let i=0;i<7;i++){ g.beginPath(); g.moveTo(-200,1024-i*210); g.lineTo(712,560-i*210); g.lineTo(712,470-i*210); g.lineTo(-200,934-i*210); g.fill(); }
  flameSign(g,256,138,210); g.save(); g.translate(256,628); g.rotate(-Math.PI/2); fitText(g,'COURTSIDE',-350,-88,700,176,{wide:1.35}); g.restore(); g.fillStyle='#e8b54a'; g.fillRect(0,1000,512,10); g.restore(); return canvasTex(c);
}
let hoopKit=null;
function hoopParts(){   // both baskets are drawn from the same three shapes: what stands still, the board with everything on it, the ring
  const as=(hex,r,m=0)=>l=>l.map(g=>[g,hex,r,m]), red=as('#8c1626',.62), dark=as('#1b1e26',.5,.35), cover=as('#15171d',.8), alu=as('#aeb4bd',.38,.75), white=as('#f4f6fa',.45), orange=as('#e0471a',.38,.35), steel=as('#4b5262',.27,.88), gold=as('#e2b45c',.30,.85);
  SOLID.U.tPad.value=hoopPadTex(); WORDS.push(()=>{ const t=SOLID.U.tPad.value; t.image=hoopPadTex().image; t.needsUpdate=true; });
  // base: tall pad towards the court, low padded chassis behind it
  const pads=[hoopPad(1.06,1.98,.34,.07,0,1.03,-1.86,.045),hoopPad(1.24,.66,.30,.07,-0,.37,-1.95,.045),hoopPad(.24,.62,1.55,.06,-.55,.35,-2.82,.045),hoopPad(.24,.62,1.55,.06,.55,.35,-2.82,.045)], show=[];
  { show.push(hoopFace([-.475,.115,-1.687],[.95,0,0],[0,1.87,0],[2,0,506,1024])); for(const s of [-1,1]){ const q=new THREE.PlaneGeometry(.24,1.18), u=q.attributes.uv; for(let i=0;i<u.count;i++) u.setXY(i,.155+u.getX(i)*.19,.035+u.getY(i)*.71); q.rotateY(s*Math.PI/2); q.translate(s*.533,1.34,-1.86); show.push(q); } }   // the name on both sides as well
  const low=[hoopPad(1.0,.52,1.75,.05,0,.33,-2.95,.03),hoopPad(.62,.62,1.0,.05,0,.82,-2.95,.04)];
  // covers over the weights and the low pads
  for(const s of [-1,1]){ show.push(hoopFace([s*.313,.56,-2.95+s*.46],[0,0,-s*.92],[0,.545,0],HOOP_ART.box),hoopFace([s*.6735,.05,-2.82+s*.76],[0,0,-s*1.52],[0,.61,0],HOOP_ART.low)); }
  show.push(hoopFace([.27,.56,-3.453],[-.54,0,0],[0,.545,0],[532,122,722,312]));
  // mast, lifting arms (a parallelogram), hydraulic cylinder, frame behind the board
  const zE=.93, G=[], arms=[hoopBar([0,.5,-2.42],[0,2.42,-2.42],.40,.30,.03)], foam=[], metal=[], line=[];
  for(const s of [-1,1]){ const x=s*.19, A=[x,1.98,-2.36], B=[x*.92,3.02,zE], at=(t,dx=0,dy=0)=>[A[0]+(B[0]-A[0])*t+dx,A[1]+(B[1]-A[1])*t+dy,A[2]+(B[2]-A[2])*t], hu=[0,.9535,-.3014];   // hu: upwards across the arm
    arms.push(hoopBar(A,B,.065,.125,.024),hoopBar([x,2.36,-2.62],[x*.92,3.55,zE],.055,.10,.020),hoopBar([x*.92,2.93,zE],[x*.92,3.66,zE+.001],.06,.07));
    for(const [y0,z0,y1,t0,t1,h,o] of [[1.98,-2.36,3.02,.03,.63,.054,.0338],[2.36,-2.62,3.55,.02,.985,.026,.0288]]) for(const u of [-h,h]){ const P=t=>[x*(1-.08*t)+s*o,y0+(y1-y0)*t+u*.95,z0+(zE-z0)*t-u*.30]; line.push(hoopBeam(P(t0),P(t1),.004,.007)); }   // a thin line of brass along both edges of either arm
    // the name on the outer side of the arm; foam round its lower edge where somebody may jump into it, with straps
    { const p=at(s>0?.60:.16,s*.0345), q=at(s>0?.16:.60,s*.0345), u=[0,1,2].map(i=>q[i]-p[i]), v=hu.map(c=>c*.098); show.push(hoopFace(p.map((c,i)=>c-v[i]/2),u,v,HOOP_ART.arm)); }
    foam.push(hoopBar(at(.66,0,-.012),at(.985,0,-.012),.115,.165,.035)); for(const t of [.70,.79,.88,.97]) G.push(hoopBar(at(t-.004,0,-.012),at(t+.004,0,-.012),.121,.171,.035));
    // plates with bolts where the arms turn
    G.push(hoopBox(.014,.66,.36,s*.208,2.16,-2.49)); for(const [y,z] of [[1.90,-2.36],[1.90,-2.62],[2.42,-2.36],[2.42,-2.62]]) metal.push(hoopTube([s*.210,y,z],[s*.226,y,z],.016,8)); for(const t of [.02,.98]){ const o=at(t); metal.push(hoopTube([o[0]+s*.03,o[1],o[2]],[o[0]+s*.052,o[1],o[2]],.026,12)); }
    G.push(hoopTube([x*.92,3.02,zE],[s*.80,2.965,BOARD.z-.055],.019,10),hoopTube([x*.92,3.60,zE],[s*.80,3.87,BOARD.z-.055],.019,10),hoopTube([x*.92,3.60,zE],[s*.80,3.02,BOARD.z-.055],.013,8)); }
  for(const [y,z] of [[2.17,-1.76],[2.45,-.86],[2.83,.35]]) G.push(hoopTube([-.19,y,z],[.19,y,z],.022,10));
  for(const [y,z] of [[2.72,-1.6],[3.08,-.42],[3.38,.5]]) G.push(hoopTube([-.19,y,z],[.19,y,z],.018,10));
  // the television camera over the ring, a microphone on each side of the glass, the cable of the clock
  metal.push(hoopBox(.13,.12,.20,0,3.76,zE+.02),hoopBox(.05,.05,.05,0,3.675,zE)); G.push(hoopTube([0,3.755,zE+.12],[0,3.735,zE+.19],.040,14,.046),hoopTube([.045,3.83,zE-.06],[.045,3.95,zE-.10],.007,6)); for(const s of [-1,1]) G.push(hoopTube([s*.52,2.80,1.10],[s*.52,2.78,1.27],.017,8),hoopTube([s*.52,2.80,1.12],[s*.52,2.93,1.12],.006,6));
  { const C=[[.10,4.10,.86],[.13,3.90,.72],[.12,3.62,.62],[.175,3.44,.42],[.18,3.02,-.80],[.19,2.62,-1.98],[.10,2.30,-2.30]]; for(let i=1;i<C.length;i++) G.push(hoopTube(C[i-1],C[i],.010,6)); }
  G.push(hoopBeam([-.18,3.0,zE],[.18,3.0,zE],.06,.06),hoopBeam([-.18,3.62,zE],[.18,3.62,zE],.05,.05),hoopBox(.26,.22,BOARD.z-zE-.03,0,3.06,(BOARD.z+zE)/2-.01));
  // what holds the padding: straps with buckles across the low pads, seams, a kick plate along the floor, wheels under the chassis
  for(const s of [-1,1]){ for(const z of [-2.30,-2.82,-3.34]) G.push(hoopBox(.252,.632,.032,s*.55,.35,z),hoopBox(.012,.075,.060,s*.678,.42,z)); G.push(hoopBox(.006,1.86,.010,s*.5305,1.03,-2.012),hoopBox(.246,.05,1.51,s*.55,.045,-2.82)); for(const z of [-2.2,-3.45]) G.push(hoopTube([s*.60,.035,z],[s*.68,.035,z],.034,14)); }
  G.push(hoopBox(1.075,.055,.352,0,.062,-1.86),hoopBox(1.252,.05,.312,0,.045,-1.95),hoopBox(1.246,.008,.306,0,.52,-1.95));
  const base=solidGeo([...red(pads),...red(foam),...as('#c9ced6',.34,.7)(metal),...show.map(g=>[g,'#ffffff',.6,0,SOLID_PAD]),...cover(low),...dark(G),...steel(arms),...gold(line),...alu([hoopTube([0,1.96,-2.28],[0,2.24,-1.56],.045,16),hoopTube([0,2.24,-1.56],[0,2.50,-.90],.026,16),hoopTube([-.23,1.98,-2.36],[.23,1.98,-2.36],.035,14),hoopTube([-.23,2.36,-2.62],[.23,2.36,-2.62],.03,14)])]);
  // the board
  const by=(BOARD.y0+BOARD.y1)/2, bh=BOARD.y1-BOARD.y0, bw=BOARD.x1-BOARD.x0, zb=BOARD.z, ln=(w,h,x,y)=>hoopBox(w,h,.004,x,y,zb-.0015), e=.03+.025, yc=BOARD.y1+.33, zc=zb-.34;
  const F=(w,x,zz,ry)=>{ const g=new THREE.PlaneGeometry(w,.45); g.rotateY(ry); g.translate(x,yc,zz); return g; }, board=solidGeo([
    ...alu([hoopBox(bw,.03,.05,0,BOARD.y0+.015,zb-.026),hoopBox(bw,.03,.05,0,BOARD.y1-.015,zb-.026),hoopBox(.03,bh-.06,.05,BOARD.x0+.015,by,zb-.026),hoopBox(.03,bh-.06,.05,BOARD.x1-.015,by,zb-.026)]),
    ...white([ln(bw-.06,.05,0,BOARD.y0+e),ln(bw-.06,.05,0,BOARD.y1-e),ln(.05,bh-.16,BOARD.x0+e,by),ln(.05,bh-.16,BOARD.x1-e,by),ln(.61,.05,0,3.505),ln(.61,.05,0,3.075),ln(.05,.38,-.28,3.29),ln(.05,.38,.28,3.29)]),
    ...red([hoopPad(bw+.07,.075,.10,.03,0,BOARD.y0-.012,zb-.028,.02),hoopPad(.07,.40,.10,.03,BOARD.x0-.012,BOARD.y0+.17,zb-.028,.02),hoopPad(.07,.40,.10,.03,BOARD.x1+.012,BOARD.y0+.17,zb-.028,.02)]),
    ...cover([hoopBox(.68,.50,.50,0,yc,zc),hoopBox(.05,.16,.05,-.2,BOARD.y1+.02,zc+.18),hoopBox(.05,.16,.05,.2,BOARD.y1+.02,zc+.18)]),   // clock on top: shot clock and game clock on four sides
    ...[F(.62,0,zc+.2515,0),F(.62,0,zc-.2515,Math.PI),F(.46,.3415,zc,Math.PI/2),F(.46,-.3415,zc,-Math.PI/2)].map(g=>[g,'#000000',1,0,SOLID_CLOCK]),
    ...[hoopBox(bw+.02,.022,.04,0,BOARD.y1+.005,zb-.015),hoopBox(.022,bh,.04,BOARD.x0-.005,by,zb-.015),hoopBox(.022,bh,.04,BOARD.x1+.005,by,zb-.015)].map(g=>[g,'#000000',1,0,SOLID_LED])],1);   // the strip round the glass: red when the shot clock is out. The frame is narrower than the shadows are fine: without them, its sides stay clean
  // ring, mount, hooks for the net
  const R=[], rg=new THREE.TorusGeometry(RIM.r+RIM.tube*.5,RIM.tube,12,56); rg.rotateX(Math.PI/2); R.push(rg);
  { const zp=zb+.012, z0=RIM.z, r=RIM.r+RIM.tube; const P=(dx,dy,dz,x,yy,zz)=>hoopBox(dx,dy,dz,x,yy,zz-z0); R.push(P(.20,.155,.018,0,-.045,zp),P(.15,.012,z0-r-zp+.03,0,-.006,(zp+z0-r)/2+.01),P(.13,.07,.06,0,-.045,zp+.035));
    for(const s of [-1,1]){ const a=s*.62, x=Math.sin(a)*r, z=-Math.cos(a)*r; R.push(hoopTube([s*.075,-.10,zp-z0+.01],[x,-.008,z],.0075,8),hoopTube([s*.085,-.006,zp-z0+.01],[Math.sin(a*.75)*r,-.004,-Math.cos(a*.75)*r],.0075,8)); } }
  for(let i=0;i<NET_N;i++){ const a=i/NET_N*Math.PI*2, h=new THREE.TorusGeometry(.0085,.0026,5,10); h.rotateY(a+Math.PI/2); h.translate(Math.sin(a)*(RIM.r+.002),-.013,Math.cos(a)*(RIM.r+.002)); R.push(h); }
  return {base,board,ring:solidGeo(orange(R)),glass:hoopBox(bw-.03,bh-.03,.012,0,by,zb-.007),glassMat:focMat(new THREE.MeshStandardMaterial({color:0xbfd4e4,transparent:true,opacity:.13,roughness:.04,metalness:0,envMapIntensity:2.2,depthWrite:false}),true)};
}
function buildHoop(scene){
  if(!clockCanvas){ clockCanvas=document.createElement('canvas'); clockCanvas.width=256; clockCanvas.height=192; clockTex=canvasTex(clockCanvas); GFX.moving.push(clockTex); SOLID.U.tClock.value=clockTex; }
  const K=hoopKit||(hoopKit=hoopParts()), add=(g,to)=>{ const o=new THREE.Mesh(g,solidMat()); o.castShadow=true; o.name='basket'; to.add(o); return o; }, boardGroup=new THREE.Group();
  add(K.base,scene); scene.add(boardGroup); add(K.board,boardGroup); const glass=new THREE.Mesh(K.glass,K.glassMat); glass.renderOrder=3; boardGroup.add(glass);
  const rimMesh=add(K.ring,scene); rimMesh.position.set(RIM.x,RIM.y,RIM.z); return {rimMesh,boardGroup,net:netBuild(scene)};
}
function hoopClock(v,t){   // the digits over the board
  const g=clockCanvas.getContext('2d'); g.fillStyle='#050608'; g.fillRect(0,0,256,192); g.textAlign='center'; g.textBaseline='middle';
  g.font='700 122px Oswald, "Arial Narrow", sans-serif'; g.fillStyle=v<=5?'#ff3426':'#ffb02e'; g.fillText(v,128,124); if(t){ g.font='700 52px Oswald, "Arial Narrow", sans-serif'; g.fillStyle='#ff5a3c'; g.fillText(t,128,34); } clockTex.needsUpdate=true;
}

// ---------- the net: cords with weight, tied to the ring, pushed open by the ball ----------
const NET_N=12, NET_K=7, NET_R=[.2286,.208,.180,.152,.129,.114,.108], NET_Y=[-.02,-.088,-.162,-.236,-.308,-.376,-.440], CORD=.0052;
function netBuild(scene){
  const n=NET_N*NET_K, P=new Float32Array(n*3), E=[], H=[]; let k,i;
  for(k=0;k<NET_K;k++) for(i=0;i<NET_N;i++){ const a=(i+(k%2)*.5)/NET_N*Math.PI*2, o=(k*NET_N+i)*3; P[o]=RIM.x+Math.sin(a)*NET_R[k]; P[o+1]=RIM.y+NET_Y[k]; P[o+2]=RIM.z+Math.cos(a)*NET_R[k]; }
  const d=(a,b)=>Math.hypot(P[a*3]-P[b*3],P[a*3+1]-P[b*3+1],P[a*3+2]-P[b*3+2]);
  for(k=0;k<NET_K-1;k++) for(i=0;i<NET_N;i++){ const a=k*NET_N+i, b=(k+1)*NET_N+i, c=(k+1)*NET_N+(k%2===0?(i+NET_N-1)%NET_N:(i+1)%NET_N); E.push([a,b,d(a,b)],[a,c,d(a,c)]); }
  for(k=1;k<NET_K;k++) for(i=0;i<NET_N;i++){ const a=k*NET_N+i, b=k*NET_N+(i+1)%NET_N, c=k*NET_N+(i+NET_N/2)%NET_N; H.push([a,b,d(a,b),.10]); if(i<NET_N/2) H.push([a,c,d(a,c),.05]); }
  // cords are drawn as ribbons that always face the camera
  const m=E.length, A=new Float32Array(m*12), B=new Float32Array(m*12), S=new Float32Array(m*8), I=new Uint16Array(m*6); for(let e=0;e<m;e++){ S.set([-1,0,1,0,-1,1,1,1],e*8); I.set([0,1,2,2,1,3].map(x=>x+e*4),e*6); }
  const g=new THREE.BufferGeometry(), at=(x,c)=>{ const q=new THREE.BufferAttribute(x,c); q.setUsage(THREE.DynamicDrawUsage); return q; }; g.setAttribute('position',at(A,3)); g.setAttribute('aB',at(B,3)); g.setAttribute('aS',new THREE.BufferAttribute(S,2)); g.setIndex(new THREE.BufferAttribute(I,1)); g.boundingSphere=new THREE.Sphere(new THREE.Vector3(RIM.x,RIM.y-.2,RIM.z),.6);
  const mat=focMat(new THREE.ShaderMaterial({side:THREE.DoubleSide,uniforms:{uW:{value:CORD},uPx:{value:.002}},vertexShader:`attribute vec3 aB; attribute vec2 aS; uniform float uW,uPx; varying vec3 vS; varying float vF;
    void main(){ vec4 a=modelViewMatrix*vec4(position,1.), b=modelViewMatrix*vec4(aB,1.); vec4 p=mix(a,b,aS.y); vec2 d=normalize((b.xy/-b.z)-(a.xy/-a.z)+vec2(1e-6)); float mn=uPx*-p.z, w=max(uW,mn); vF=min(1.,uW/mn+.25); p.xy+=vec2(-d.y,d.x)*aS.x*w*.5; p.z+=w*.4; vS=vec3(aS.x,aS.y*length(b.xyz-a.xyz)/uW,d.x); gl_Position=projectionMatrix*p; }`,
    fragmentShader:`varying vec3 vS; varying float vF; void main(){ float n=sqrt(max(0.,1.-vS.x*vS.x)), tw=.86+.14*sin(vS.y*2.4+vS.x*2.2); vec3 c=mix(vec3(.34,.33,.33),vec3(.92,.90,.86),n)*tw; gl_FragColor=vec4(c*mix(.55,1.,vF),1.);
    #include <tonemapping_fragment>
    #include <encodings_fragment>
    }`}));
  const mesh=new THREE.Mesh(g,mat); mesh.frustumCulled=true; scene.add(mesh);
  const N={n,P,O:Float32Array.from(P),R:Float32Array.from(P),E,H,A,B,g,mat,sleep:0,acc:0,fly:0}; netDraw(N); return N;
}
function netDraw(N){ const {P,E,A,B}=N; for(let e=0;e<E.length;e++){ const a=E[e][0]*3, b=E[e][1]*3; for(let v=0;v<4;v++){ const o=e*12+v*3; A[o]=P[a]; A[o+1]=P[a+1]; A[o+2]=P[a+2]; B[o]=P[b]; B[o+1]=P[b+1]; B[o+2]=P[b+2]; } } N.g.attributes.position.needsUpdate=true; N.g.attributes.aB.needsUpdate=true; }
function hoopBend(H,a,y){   // the ring turns down on its hinge at the board by a (radians), and shakes by y
  const m=H.rimMesh, l=RIM.z-BOARD.z; m.position.y=RIM.y+y-Math.sin(a)*l; m.position.z=BOARD.z+Math.cos(a)*l; m.rotation.x=a;
}
function netStep(N,ball,bv,dt,rimDy,cam,px,bend=0){   // ball {x,y,z} in the frame of this basket, bv its speed; bend: how far the ring is bent down
  N.mat.uniforms.uPx.value=2*Math.tan(cam.fov*Math.PI/360)/px*1.15;
  const near=Math.hypot(ball.x-RIM.x,ball.y-(RIM.y-.2),ball.z-RIM.z)<.75||Math.abs(rimDy)+Math.abs(bend)>5e-4; if(near) N.sleep=0; else if(N.sleep>40) return; if(!(dt>0)) return;
  const {P,O,R,E,H,n}=N, h=1/120, r=BALL_R+.007; N.acc=Math.min(.05,N.acc+dt); let mv=0;
  while(N.acc>=h){ N.acc-=h; const drag=.992, inn=Math.hypot(ball.x-RIM.x,ball.z-RIM.z)<.2;
    // the ball has just left through the bottom: the cords spring back up
    if(N.by!==undefined&&N.by>RIM.y-.50&&ball.y<=RIM.y-.50&&inn&&bv.y<-1.2) for(let k=2;k<NET_K;k++) for(let i=0;i<NET_N;i++){ const o=(k*NET_N+i)*3, f=Math.pow((k-1)/(NET_K-2),1.4)*Math.min(4.6,-bv.y*.75)*h*(.8+.4*Math.abs(Math.sin(i*2.3+k))); O[o+1]=P[o+1]-f; O[o]=P[o]-(P[o]-RIM.x)*.10*(k/NET_K); O[o+2]=P[o+2]-(P[o+2]-RIM.z)*.10*(k/NET_K); }
    N.by=ball.y;
    for(let q=0;q<NET_N;q++) P[q*3+1]=R[q*3+1]+rimDy-Math.sin(bend)*(R[q*3+2]-BOARD.z);
    for(let q=NET_N;q<n;q++){ const o=q*3; for(let c=0;c<3;c++){ const v=(P[o+c]-O[o+c])*drag; O[o+c]=P[o+c]; P[o+c]+=v+(R[o+c]-P[o+c])*.0045; } P[o+1]-=4.2*h*h; }
    for(let it=0;it<5;it++){
      for(const L of [E,H]) for(const e of L){ const a=e[0]*3, b=e[1]*3, dx=P[b]-P[a], dy=P[b+1]-P[a+1], dz=P[b+2]-P[a+2], l=Math.sqrt(dx*dx+dy*dy+dz*dz)||1e-6; let s=(l-e[2])/l*(e[3]||1); if(L===E&&l<e[2]) s*=.12; const fa=e[0]<NET_N?0:e[1]<NET_N?1:.5, fb=e[0]<NET_N?1:e[1]<NET_N?0:.5; P[a]+=dx*s*fa; P[a+1]+=dy*s*fa; P[a+2]+=dz*s*fa; P[b]-=dx*s*fb; P[b+1]-=dy*s*fb; P[b+2]-=dz*s*fb; }
      if(near) for(let q=NET_N;q<n;q++){ const o=q*3, dx=P[o]-ball.x, dy=P[o+1]-ball.y, dz=P[o+2]-ball.z, l=Math.sqrt(dx*dx+dy*dy+dz*dz); if(l<r&&l>1e-5){ const f=r/l; P[o]=ball.x+dx*f; P[o+1]=ball.y+dy*f+(it===4?bv.y*h*.35:0); P[o+2]=ball.z+dz*f; } } } }
  for(let q=NET_N*3;q<n*3;q++) mv=Math.max(mv,Math.abs(P[q]-O[q])); N.sleep=mv<6e-5&&!near?N.sleep+1:0; netDraw(N);
}

// ---------- the ball ----------
function buildBall(){
  const W=1024, H=512, hh=new Float32Array(W*H), col=new Uint8ClampedArray(W*H*4), nor=new Uint8ClampedArray(W*H*4), D=.0245; let seed=9; const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647, tone=Float32Array.from({length:4096},()=>rnd()), sm=t=>{ t=t<0?0:t>1?1:t; return t*t*(3-2*t); };
  // the print
  const pc=document.createElement('canvas'); pc.width=W; pc.height=H; const pg=pc.getContext('2d'); pg.textAlign='center'; pg.textBaseline='middle'; pg.fillStyle='#fff'; pg.font='700 21px Oswald, "Arial Narrow", sans-serif'; for(const u of [.25,.75]){ pg.fillText('COURTSIDE',(u+.0415)*W,.415*H,64); pg.fillText('3V3 PRO',(u-.0415)*W,.415*H,56); pg.font='700 13px Oswald, "Arial Narrow", sans-serif'; pg.fillText('OFFICIAL SIZE 7',(u+.0415)*W,.575*H,62); pg.font='700 21px Oswald, "Arial Narrow", sans-serif'; } const pr=pg.getImageData(0,0,W,H).data;
  for(let j=0;j<H;j++){ const th=(j+.5)/H*Math.PI, st=Math.sin(th), y=Math.cos(th), row=Math.floor(th/D), rc=(row+.5)*D, cells=Math.max(3,Math.round(Math.PI*2*Math.sin(rc)/D));
    for(let i=0;i<W;i++){ const ph=(i+.5)/W*Math.PI*2, x=-Math.cos(ph)*st, z=Math.sin(ph)*st, ax=Math.acos(Math.min(1,Math.abs(x))), s2=z*z/(y*y+z*z+1e-9), rho=.66+.36*sm(s2), k=j*W+i;
      const d=Math.min(Math.asin(Math.min(1,Math.abs(x))),Math.asin(Math.abs(y)),Math.abs(ax-rho)*.96), g=sm((d-.018)/.016);   // distance to the nearest seam, in radians
      const cu=(ph/(Math.PI*2)*cells+(row&1)*.5)%cells, cf=cu-Math.floor(cu)-.5, cv=th/D-row-.5, id=(Math.floor(cu)*7+row*131)&4095, jx=(tone[id]-.5)*.22, jy=(tone[(id+77)&4095]-.5)*.22, q=Math.max(0,1-((cf-jx)**2+(cv-jy)**2)/.21);
      hh[k]=g*(1.0+q*.55*sm((d-.03)/.02)); const v=.88+.12*q+(tone[(id+901)&4095]-.5)*.07+Math.sin(ph*3+y*4)*.02, p=pr[k*4+3]/255*g, o=k*4;
      let r=176*v, gg=78*v, b=30*v; r=r*(1-p)+226*p; gg=gg*(1-p)+178*p; b=b*(1-p)+96*p; col[o]=22+(r-22)*g; col[o+1]=16+(gg-16)*g; col[o+2]=13+(b-13)*g; col[o+3]=255; } }
  for(let j=0;j<H;j++) for(let i=0;i<W;i++){ const k=j*W+i, st=Math.max(.15,Math.sin((j+.5)/H*Math.PI)), dx=(hh[j*W+(i+1)%W]-hh[j*W+(i+W-1)%W])*.62/st, dy=(hh[Math.min(H-1,j+1)*W+i]-hh[Math.max(0,j-1)*W+i])*.62, l=1/Math.sqrt(dx*dx+dy*dy+1), o=k*4; nor[o]=127.5-dx*l*127.5; nor[o+1]=127.5+dy*l*127.5; nor[o+2]=127.5+l*127.5; nor[o+3]=255; }
  const tex=(d,s)=>{ const c=document.createElement('canvas'); c.width=W; c.height=H; c.getContext('2d').putImageData(new ImageData(d,W,H),0,0); const t=canvasTex(c); if(!s) t.encoding=THREE.LinearEncoding; t.wrapS=THREE.RepeatWrapping; return t; };
  ballMesh=new THREE.Mesh(new THREE.SphereGeometry(BALL_R,48,32),focMat(new THREE.MeshStandardMaterial({map:tex(col,true),normalMap:tex(nor,false),normalScale:new THREE.Vector2(.9,.9),roughness:.56,envMapIntensity:.55})));
  ballMesh.castShadow=true; simRoot.add(ballMesh);
}
