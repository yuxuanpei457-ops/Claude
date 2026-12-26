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
const HOOP_ART={arm:[512,0,1024,52],box:[512,56,1024,374],low:[512,378,1024,583],edge:[512,592,1024,624],mount:[516,640,772,736],sign:[780,634,1020,794],smear:[514,802,1022,1022]};
function hoopPadTex(){   // left: the picture on the tall pad, with slanted bands, the emblem, the name reading upwards. Right: the name on the arms, the covers of the weights and of the low pads (HOOP_ART)
  const c=document.createElement('canvas'); c.width=c.height=1024; const g=c.getContext('2d');
  g.fillStyle='#20242d'; g.fillRect(508,0,516,54); flameSign(g,540,27,44); fitText(g,'COURTSIDE 3V3',572,10,430,32,{wide:1.5});
  { const [x,y,X,Y]=HOOP_ART.box, k=g.createLinearGradient(0,y,0,Y); k.addColorStop(0,'#8a1626'); k.addColorStop(1,'#560c17'); g.save(); g.beginPath(); g.rect(x,y,X-x,Y-y); g.clip(); g.fillStyle=k; g.fillRect(x,y,X-x,Y-y); g.fillStyle='rgba(255,120,80,.10)'; for(let i=-1;i<5;i++){ g.beginPath(); g.moveTo(x+i*150,Y); g.lineTo(x+i*150+190,y); g.lineTo(x+i*150+250,y); g.lineTo(x+i*150+60,Y); g.fill(); } g.strokeStyle='#e8b54a'; g.lineWidth=7; g.strokeRect(x+14,y+14,X-x-28,Y-y-28); flameSign(g,x+118,y+160,205); fitText(g,'BLAZE',x+212,y+84,262,96,{wide:1.35}); fitText(g,'赤焰主场',x+222,y+202,240,50,{han:true,col:'#ffcf5a'}); g.restore(); }
  { const [x,y,X,Y]=HOOP_ART.low; g.fillStyle='#8e1728'; g.fillRect(x,y,X-x,Y-y); g.fillStyle='rgba(40,4,10,.35)'; g.fillRect(x,Y-46,X-x,46); g.fillStyle='rgba(255,140,90,.10)'; g.fillRect(x,y,X-x,30); fitText(g,'BLAZE',x+196,y+56,122,84,{wide:1.1}); flameSign(g,x+88,y+98,120); flameSign(g,x+424,y+98,120); }
  { const [x,y,X,Y]=HOOP_ART.edge; g.fillStyle='#8c1626'; g.fillRect(508,586,516,46); flameSign(g,x+44,y+15,30); flameSign(g,X-44,y+15,30); fitText(g,'COURTSIDE 3V3',x+76,y+6,X-x-152,21,{wide:1.6}); }
  { const [x,y,X,Y]=HOOP_ART.mount; g.fillStyle='#e0471a'; g.fillRect(508,632,270,112); fitText(g,'COURTSIDE',x+14,y+16,X-x-28,36,{wide:1.5}); fitText(g,'PRO 180',x+70,y+63,X-x-140,17,{wide:1.6,col:'#ffd9c4'}); }
  { const [x,y,X,Y]=HOOP_ART.sign, u=(x+X)/2; flameSign(g,u,y+52,92); fitText(g,'COURTSIDE',x+26,Y-52,X-x-52,30,{wide:1.4}); }
  { const [x,y,X,Y]=HOOP_ART.smear, w=X-x, h=Y-y; let seed=5; const r=()=>(seed=(seed*16807)%2147483647)/2147483647; g.save(); g.beginPath(); g.rect(508,798,516,226); g.clip(); g.fillStyle='#000'; g.fillRect(508,798,516,226);   // where balls have hit the glass and where it was wiped: seen only where it mirrors something bright
    for(let i=0;i<34;i++){ const a=x+w*(.5+(r()-.5)*(i%3?.62:.95)), b=y+h*(.62+(r()-.5)*.62), R=h*(.075+r()*.045), k=g.createRadialGradient(a,b,R*.15,a,b,R), v=.10+r()*.20; k.addColorStop(0,`rgba(255,255,255,${v*.8})`); k.addColorStop(.72,`rgba(255,255,255,${v})`); k.addColorStop(1,'rgba(255,255,255,0)'); g.save(); g.translate(a,b); g.scale(1.32,1); g.translate(-a,-b); g.fillStyle=k; g.fillRect(a-R,b-R,R*2,R*2); g.restore(); }
    g.lineCap='round'; for(let i=0;i<16;i++){ const a=x+w*r(), b=y+h*r(), l=30+r()*70; g.strokeStyle=`rgba(255,255,255,${.03+r()*.05})`; g.lineWidth=8+r()*16; g.beginPath(); g.moveTo(a,b); g.quadraticCurveTo(a+l*.5,b-14-r()*18,a+l,b+r()*16); g.stroke(); } g.restore(); }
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
    G.push(hoopTube([x*.92,3.02,zE],[s*.872,2.945,BOARD.z-.055],.019,10),hoopTube([x*.92,3.60,zE],[s*.872,3.925,BOARD.z-.055],.019,10),hoopTube([x*.92,3.60,zE],[s*.872,2.985,BOARD.z-.055],.013,8),hoopBox(.050,.050,.016,s*.860,2.955,BOARD.z-.050),hoopBox(.050,.050,.016,s*.860,3.915,BOARD.z-.050)); }
  for(const [y,z] of [[2.17,-1.76],[2.45,-.86],[2.83,.35]]) G.push(hoopTube([-.19,y,z],[.19,y,z],.022,10));
  for(const [y,z] of [[2.72,-1.6],[3.08,-.42],[3.38,.5]]) G.push(hoopTube([-.19,y,z],[.19,y,z],.018,10));
  // the television camera over the ring, a microphone on each side of the glass, the cable of the clock
  G.push(hoopPad(.13,.115,.21,.018,0,3.765,zE+.02,.006,1,3),hoopBox(.05,.06,.05,0,3.68,zE),hoopBox(.150,.008,.17,0,3.828,zE+.05)); metal.push(hoopTube([0,3.760,zE+.118],[0,3.757,zE+.128],.045,18)); G.push(hoopTube([0,3.758,zE+.12],[0,3.738,zE+.19],.040,16,.046),hoopTube([.045,3.83,zE-.06],[.045,3.95,zE-.10],.007,6)); for(const s of [-1,1]) G.push(hoopTube([s*.52,2.80,1.10],[s*.52,2.78,1.27],.017,8),hoopTube([s*.52,2.80,1.12],[s*.52,2.93,1.12],.006,6));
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
    ...[-.50,.50].map(x=>[hoopFace([x-.28,BOARD.y0-.0295,zb+.0225],[.56,0,0],[0,.035,0],HOOP_ART.edge),'#ffffff',.62,0,SOLID_PAD]),
    // the mount: a plate bolted through the glass, the housing of the spring that lets the ring give way, its label
    ...orange([hoopPad(.205,.168,.016,.016,0,RIM.y-.050,zb+.008,.003,1,3),hoopPad(.150,.128,.084,.020,0,RIM.y-.074,zb+.064,.009,2,4)]), ...dark([hoopBox(.136,.112,.010,0,RIM.y-.074,zb+.019)]), [hoopFace([-.056,RIM.y-.098,zb+.1064],[.112,0,0],[0,.042,0],HOOP_ART.mount),'#ffffff',.45,.1,SOLID_PAD],
    ...as('#c9ced6',.30,.85)([-1,1].flatMap(a=>[-1,1].flatMap(b=>[hoopTube([a*.087,RIM.y-.050+b*.068,zb+.014],[a*.087,RIM.y-.050+b*.068,zb+.019],.0125,12),hoopTube([a*.087,RIM.y-.050+b*.068,zb+.019],[a*.087,RIM.y-.050+b*.068,zb+.027],.0082,6)])).concat([hoopTube([-.0775,RIM.y-.026,zb+.062],[.0775,RIM.y-.026,zb+.062],.0085,8)])),
    ...cover([hoopBox(.68,.50,.50,0,yc,zc),hoopBox(.05,.16,.05,-.2,BOARD.y1+.02,zc+.18),hoopBox(.05,.16,.05,.2,BOARD.y1+.02,zc+.18)]),   // clock on top: shot clock and game clock on four sides
    ...[F(.62,0,zc+.2515,0),F(.62,0,zc-.2515,Math.PI),F(.46,.3415,zc,Math.PI/2),F(.46,-.3415,zc,-Math.PI/2)].map(g=>[g,'#000000',1,0,SOLID_CLOCK]),
    ...[hoopBox(bw+.02,.022,.04,0,BOARD.y1+.005,zb-.015),hoopBox(.022,bh,.04,BOARD.x0-.005,by,zb-.015),hoopBox(.022,bh,.04,BOARD.x1+.005,by,zb-.015)].map(g=>[g,'#000000',1,0,SOLID_LED])],1);   // the strip round the glass: red when the shot clock is out. The frame is narrower than the shadows are fine: without them, its sides stay clean
  // ring, mount, hooks for the net
  const R=[], rg=new THREE.TorusGeometry(RIM.r+RIM.tube*.5,RIM.tube,12,56); rg.rotateX(Math.PI/2); R.push(rg);
  { const z0=RIM.z, r=RIM.r+RIM.tube, zh=zb+.052-z0, A=.60, f=new THREE.Shape(); f.moveTo(-.066,-zh); f.lineTo(.066,-zh); f.lineTo(.078,.262); for(let i=0;i<=12;i++){ const a=A*(1-i/6); f.lineTo(Math.sin(a)*r,Math.cos(a)*r); } f.lineTo(-.078,.262);   // the plate that carries the ring, cut round along it, and a brace on either side; they tip with the ring, the housing stays where it is
    const g=new THREE.ExtrudeGeometry(f,{depth:.007,bevelEnabled:true,bevelThickness:.0015,bevelSize:.0015,bevelSegments:1,curveSegments:1}); g.rotateX(-Math.PI/2); g.translate(0,-.0095,0); R.push(hoopSoft(g,40));
    for(const s of [-1,1]){ const a=s*.80, x=Math.sin(a)*r, z=-Math.cos(a)*r; R.push(hoopTube([s*.068,-.098,zh+.012],[x,-.007,z],.0078,10),hoopTube([s*.070,-.006,zh+.014],[Math.sin(a*.92)*r,-.003,-Math.cos(a*.92)*r],.0070,8)); } }
  for(let i=0;i<NET_N;i++){ const a=i/NET_N*Math.PI*2, h=new THREE.TorusGeometry(.0085,.0026,5,10); h.rotateY(a+Math.PI/2); h.translate(Math.sin(a)*(RIM.r+.002),-.013,Math.cos(a)*(RIM.r+.002)); R.push(h); }
  return {base,board,ring:solidGeo(orange(R)),glass:glassGeo(bw-.03,bh-.03,by,zb-.007),glassMat:glassMat()};
}
// The pane is all but invisible: a trace of green, and what it mirrors of the hall, little when one looks straight at it and more and more along it. Marks of balls and hands show where a lamp is mirrored. A sign in either lower corner.
function glassGeo(w,h,y,z){
  const [x0,y0,x1,y1]=HOOP_ART.smear, S=HOOP_ART.sign, L=[hoopFace([-w/2,y-h/2,z+.006],[w,0,0],[0,h,0],[x0,y0,x1,y1]),hoopFace([w/2,y-h/2,z-.006],[-w,0,0],[0,h,0],[x1,y0,x0,y1])], k=[0,0]; for(const s of [-1,1]) for(const b of [1,-1]){ const X=s*(w/2-.185), H=.108, W=.162; L.push(hoopFace([X-b*W/2,y-h/2+.080,z+b*.0065],[b*W,0,0],[0,H,0],b>0?S:[S[2],S[1],S[0],S[3]])); k.push(1); }
  const g=hoopMerge(L); g.setAttribute('aD',new THREE.Float32BufferAttribute(k.flatMap(v=>[v,v,v,v]),1)); return g;
}
function glassMat(){
  return focMat(new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{tHall:SOLID.U.tHall,tPad:SOLID.U.tPad,uLd:SOLID.U.uLd,uLc:SOLID.U.uLc,uSky:SOLID.U.uSky},
    vertexShader:'attribute float aD; varying vec3 vN,vW,vU; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=mat3(modelMatrix)*normal; vU=vec3(uv,aD); gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader:`varying vec3 vN,vW,vU; uniform sampler2D tHall,tPad; uniform vec3 uLd[3],uLc[3],uSky;
      vec3 hall(vec3 d,float r){ d/=abs(d.x)+abs(d.y)+abs(d.z); vec2 o=d.y>=0.?d.xz:(1.-abs(d.zx))*vec2(d.x>=0.?1.:-1.,d.z>=0.?1.:-1.); return textureLod(tHall,o*.5+.5,r).rgb; }
      void main(){ vec3 n=normalize(vN), v=normalize(cameraPosition-vW); vec4 t=texture2D(tPad,vU.xy);
        if(vU.z>.5){ vec3 c=t.rgb*t.rgb*(uSky*1.1+uLc[0]*(.34+.46*abs(dot(n,uLd[0])))+.12); c=CustomToneMapping(c); gl_FragColor=vec4(max(1.055*pow(c,vec3(.41666))-.055,0.),t.a*.96); }
        else { float nv=abs(dot(n,v)), q=1.-nv, F=.40+.14*q*q*q*q*q; vec3 r=reflect(-v,n), L=hall(r,.3)*F*(1.+t.r*.5)+hall(r,3.)*t.r*.4; L=.8-.8*exp(-L*toneMappingExposure*1.25); float a=max(max(L.r,L.g),max(L.b,.001)), k=.035; gl_FragColor=vec4((L+vec3(.62,.80,.76)*k)/(a+k),min(a+k,1.)); } }`}),true);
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
const NET_N=12, NET_K=7, NET_R=[.2286,.208,.180,.152,.129,.114,.108], NET_Y=[-.02,-.088,-.162,-.236,-.308,-.376,-.440], CORD=.0068, NET_SEG=5;
// How it is drawn: every length of cord between two knots is a ribbon that faces the camera and is shaded like something round, in the light that falls on the basket as well (SOLID in hall.js). A cord keeps its length: when its ends come
// closer together it hangs through instead of getting shorter. Round the hooks and along the lower edge it runs in loops, everywhere else it is tied to its neighbour in a knot.
// iA, iB: the upper and the lower end, iC: its length, the row (0: at the ring), a number of its own, 1 for a knot (that sits at iA). aS: across the ribbon (-1..1), along it (0..1)
const netVS=()=>`attribute vec3 iA,iB; attribute vec4 iC; attribute vec2 aS; uniform float uW,uPx; varying vec4 vQ; varying vec3 vS,vF,vT; varying vec2 vO;
  void main(){ vec3 d=iB-iA, A=iA, c, T; float l=length(d), t=aS.y, u=2.*t-1., w=uW, knot=iC.w; vec3 out_=normalize(vec3(iA.x,0.,iA.z-${RIM.z.toFixed(4)})+1e-5);
    if(knot<.5){ vec3 Q=mix(iA,iB,.5), dir=vec3(0.,-.75,0.)+out_*.8+vec3(-out_.z,0.,out_.x)*(iC.z-.5); dir-=d*(dot(dir,d)/max(l*l,1e-6)); dir=normalize(dir+1e-5); float bow=.433*sqrt(max(iC.x*iC.x-l*l,0.));
      if(iC.y<.5) Q=vec3(mix(A.x,iB.x,.22),A.y-.006,mix(A.z,iB.z,.22)); else if(iC.y>${(NET_K-2.5).toFixed(1)}) Q=vec3(mix(A.x,iB.x,.42),iB.y,mix(A.z,iB.z,.42));
      c=mix(mix(A,Q,t),mix(Q,iB,t),t)+dir*(4.*t*(1.-t)*bow); T=mix(Q-A,iB-Q,t)*2.+dir*((4.-8.*t)*bow); }
    else { c=A; T=vec3(0.,1.,0.); }
    vec4 p=modelViewMatrix*vec4(c,1.); vec3 X=mat3(modelViewMatrix)*T; vec2 g=normalize(X.xy*-p.z+p.xy*X.z+vec2(1e-6)), n=vec2(-g.y,g.x); float mn=uPx*-p.z; w=max(w*(knot>.5?2.25:1.),mn*(knot>.5?1.4:1.));
    float h=knot>.5?sqrt(max(0.,1.-u*u)):1.; p.xy+=n*(aS.x*w*.5*h); if(knot>.5) p.xy+=g*(u*w*.44); p.z+=w*(knot>.5?.75:.4);
    mat3 V=transpose(mat3(viewMatrix)); vec3 v=normalize(-p.xyz); vS=V*vec3(n,0.); vF=V*v; vT=V*vec3(g,0.)*(knot>.5?u*.9:0.); vQ=vec4(aS.x*h,knot>.5?u*1.6:t*max(l,iC.x)/uW,w/mn,knot);
    vO=vec2(mix(.60,1.,smoothstep(-.7,.5,dot(mat3(modelMatrix)*out_,vF)))*mix(.72,1.,smoothstep(.0,.075,${RIM.y.toFixed(3)}-c.y)),min(1.,uW/mn+.3)); gl_Position=projectionMatrix*p; }`;
const netFS=()=>`varying vec4 vQ; varying vec3 vS,vF,vT; varying vec2 vO; uniform vec3 uLd[3],uLc[3],uSky,uGnd;
  void main(){ float x=clamp(vQ.x,-1.,1.), z=sqrt(1.-x*x), near=smoothstep(4.,9.,vQ.z), tw=fract(vQ.y*.46+x*.42), g=abs(tw-.5)*2.; vec3 n=normalize(vS*x+vF*max(z,.12)+vT+vS*((tw-.5)*-.5*near));   // three strands laid round each other: from close by one sees them
    vec3 D=mix(uGnd,uSky,.5*n.y+.5)*1.25; for(int i=0;i<3;i++) D+=uLc[i]*max(dot(n,uLd[i])*.80+.20,0.); vec3 c=vec3(.800,.785,.745)*D*vO.x*mix(.55,1.,vO.y)*mix(1.,1.-.52*g*g*g,near)*(.80+.20*z);
    c=CustomToneMapping(c); c=max(1.055*pow(c,vec3(.41666))-.055,0.); gl_FragColor=vec4(c,1.); }`;
function netBuild(scene){
  const n=NET_N*NET_K, P=new Float32Array(n*3), E=[], H=[]; let k,i;
  for(k=0;k<NET_K;k++) for(i=0;i<NET_N;i++){ const a=(i+(k%2)*.5)/NET_N*Math.PI*2, o=(k*NET_N+i)*3; P[o]=RIM.x+Math.sin(a)*NET_R[k]; P[o+1]=RIM.y+NET_Y[k]; P[o+2]=RIM.z+Math.cos(a)*NET_R[k]; }
  const d=(a,b)=>Math.hypot(P[a*3]-P[b*3],P[a*3+1]-P[b*3+1],P[a*3+2]-P[b*3+2]);
  for(k=0;k<NET_K-1;k++) for(i=0;i<NET_N;i++){ const a=k*NET_N+i, b=(k+1)*NET_N+i, c=(k+1)*NET_N+(k%2===0?(i+NET_N-1)%NET_N:(i+1)%NET_N); E.push([a,b,d(a,b)],[a,c,d(a,c)]); }
  for(k=1;k<NET_K;k++) for(i=0;i<NET_N;i++){ const a=k*NET_N+i, b=k*NET_N+(i+1)%NET_N, c=k*NET_N+(i+NET_N/2)%NET_N; H.push([a,b,d(a,b),.10]); if(i<NET_N/2) H.push([a,c,d(a,c),.05]); }
  const K=[]; for(k=1;k<NET_K-1;k++) for(i=0;i<NET_N;i++) K.push(k*NET_N+i);
  const m=E.length+K.length, D=new Float32Array(m*6), C=new Float32Array(m*4), S=[], I=[]; for(let q=0;q<=NET_SEG;q++){ S.push(-1,q/NET_SEG,1,q/NET_SEG); if(q<NET_SEG){ const o=q*2; I.push(o,o+1,o+2,o+2,o+1,o+3); } }
  E.forEach((e,q)=>C.set([e[2]*1.012,Math.floor(e[0]/NET_N),(q*7919%97)/97,0],q*4)); K.forEach((v,q)=>C.set([0,0,0,1],(E.length+q)*4));   // a little more cord than it takes: none of them is quite straight
  const g=new THREE.InstancedBufferGeometry(), b=new THREE.InstancedInterleavedBuffer(D,6,1); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(S.length/2*3),3)); g.setAttribute('aS',new THREE.Float32BufferAttribute(S,2)); g.setAttribute('iA',new THREE.InterleavedBufferAttribute(b,3,0)); g.setAttribute('iB',new THREE.InterleavedBufferAttribute(b,3,3)); g.setAttribute('iC',new THREE.InstancedBufferAttribute(C,4)); g.setIndex(I); g.instanceCount=m;
  g.boundingSphere=new THREE.Sphere(new THREE.Vector3(RIM.x,RIM.y-.2,RIM.z),.6); g.boundingBox=new THREE.Box3(new THREE.Vector3(RIM.x-.3,RIM.y-.55,RIM.z-.3),new THREE.Vector3(RIM.x+.3,RIM.y+.05,RIM.z+.3));
  const U=SOLID.U, mat=focMat(new THREE.ShaderMaterial({side:THREE.DoubleSide,uniforms:{uW:{value:CORD},uPx:{value:.002},uLd:U.uLd,uLc:U.uLc,uSky:U.uSky,uGnd:U.uGnd},vertexShader:netVS(),fragmentShader:netFS()}));
  const mesh=new THREE.Mesh(g,mat); mesh.frustumCulled=true; scene.add(mesh);
  const N={n,P,O:Float32Array.from(P),R:Float32Array.from(P),E,H,K,D,b,g,mat,sleep:0,acc:0,fly:0}; netDraw(N); return N;
}
function netDraw(N){ const {P,E,K,D}=N; let o=0; for(const e of E){ const a=e[0]*3, b=e[1]*3; D[o++]=P[a]; D[o++]=P[a+1]; D[o++]=P[a+2]; D[o++]=P[b]; D[o++]=P[b+1]; D[o++]=P[b+2]; } for(const v of K){ const a=v*3; D[o++]=P[a]; D[o++]=P[a+1]; D[o++]=P[a+2]; D[o]=P[a]; D[o+1]=P[a+1]-.01; D[o+2]=P[a+2]; o+=3; } N.b.needsUpdate=true; }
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
