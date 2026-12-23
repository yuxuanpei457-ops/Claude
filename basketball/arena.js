// The hall. The spectators: pictures of the dressed people of crowd.js, taken once while the game loads, two triangles for each of them afterwards.
// Then everything built around the court: boards with moving pictures, boxes, the upper tier, roof, banners and the scoreboard over mid-court.
'use strict';

// ---------- pictures of the spectators ----------
// Everybody is photographed sitting, clapping and cheering, from the front and from two sides (the other sides are mirror images). One picture holds colour and light, a small
// one says where cloth above the belt (R), below it (G) and skin or hair (B) take the colours of the person.
const FANS={size:2048,tall:2880,px:62,tilt:.14,views:[0,.61,1.22],who:[8,9,10,11,12,13,14,15,16,17,18,19],sit:{w:64,h:100,cols:32,y:0,base:.10},up:{w:89,h:136,cols:23,y:1504,base:.09},clap:4,cheer:6,ready:false,mesh:[],U:null,level:0};
const FAN_WAYS=['lean','back','talk','phone','cup','chin','corn'], FAN_ODDS=[.13,.13,.17,.13,.14,.07,.09,.08,.06];   // ways to sit besides the two captured ones, and how often each is seen
FANS.nIdle=2+FAN_WAYS.length; FANS.nSit=(FANS.nIdle+FANS.clap)*FANS.views.length; FANS.nUp=FANS.cheer*FANS.views.length;
const fanSide=v=>[0,.10,.17][v];   // from the side the knees reach further out than the back
function fanCell(up,i){ const K=up?FANS.up:FANS.sit; return [(i%K.cols)*K.w,K.y+Math.floor(i/K.cols)*K.h,K.w,K.h,K.base]; }
// Nobody was filmed leaning on his knees, talking to his neighbour or holding up a phone. Those pictures are made from a captured one: the back bends and turns, the head looks elsewhere, and each arm
// reaches for a place, with the elbow where it falls of its own accord.
function fanPoses(F){
  const C=CROWD.C={}, M=F.meta; for(const c of M.clips) C[c[0]]=c; FANS.poses=[]; FANS.who.forEach((who,w)=>{ const p=M.people[who], fit=(LADY[who]?p[8].filter(n=>CALM_SIT.includes(n)):p[8]); FAN_WAYS.forEach((way,k)=>{ const c=C[fit[(w*3+k*2)%fit.length]]; FANS.poses.push({who,way,side:(w+k)%2?1:-1,i:w,from:c[2]+(w*13+k*29)%c[3]}); }); }); return FANS.poses;
}
function fanPose(o,Q,P,chain){   // Q, P: how each of the 22 bones is turned and where it is; the person looks along +z, his left is +x
  const V=(x,y,z)=>new THREE.Vector3(x,y,z), s=o.side, a=(o.i*.37)%1, way=o.way, q=new THREE.Quaternion(), e=new THREE.Euler(), X=V(1,0,0);
  { const up=P[4].clone().sub(P[0]), now=Math.atan2(up.z,up.y), to={lean:.62+.12*a,back:-.24-.08*a,talk:.02,phone:.02+.08*a,cup:-.02-.10*a,chin:.44+.1*a,corn:.10}[way], turn={talk:.42*s,back:.08*s,cup:-.10*s,corn:.12*s}[way]||0;   // the back
    for(let j=1;j<14;j++){ const k=j<4?j/3:1; q.setFromEuler(e.set((to-now)*k,turn*k,way==='back'?.05*s*k:0,'YXZ')); Q[j].premultiply(q); } chain(); }
  { const f=V(0,0,1).applyQuaternion(Q[5]), yaw=Math.atan2(f.x,f.z), pit=Math.asin(clamp(f.y,-1,1)), Y={talk:.95*s,phone:.08*s,cup:.15*s,corn:-.2*s,back:-.12*s}[way]||0, T={corn:-.28,phone:.02,lean:.04}[way]??0;   // the head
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
  else { arm(s,V(s*.13,P[1].y+.13,P[1].z+.27),out(s)); arm(-s,V(-s*.02,P[1].y+.31,P[1].z+.27),out(-s)); o.hold={kind:'corn',at:V(s*.02,P[1].y+.14,P[1].z+.29)}; }
}
function fanProps(L,k,c,s){   // phones, cups and popcorn, where the hands are in each picture
  const G=[], C=[], col=new THREE.Color(), M=new THREE.Matrix4(), T=new THREE.Matrix4(), put=(g,hex)=>{ g.applyMatrix4(M); col.set(hex); for(let i=0;i<g.attributes.position.count;i++) C.push(col.r,col.g,col.b); G.push(g); };
  for(const [,,,v,up,cell,o] of L) if(o&&o.hold){ const [x,y,w,h,base]=fanCell(up,cell), X=(x+w/2)*k+fanSide(v), Y=-(y+h)*k+base, p=o.hold.at, i=o.i; M.makeTranslation(X,Y*c,-Y*s).multiply(T.makeRotationY(-FANS.views[v])).multiply(T.makeTranslation(p.x,p.y,p.z));
    if(o.hold.kind==='phone'){ const W=o.hold.wide?.165:.080, H=o.hold.wide?.080:.165; put(hoopBox(W,H,.012,0,0,0),['#1b1d24','#dfe3ea','#2d4f8f','#c9a0ae'][i%4]); put(hoopBox(W*.94,H*.92,.004,0,0,-.009),'#a9d2ff'); put(hoopBox(.022,.022,.006,W*.32,H*.30,.008),'#ffffff'); }
    else if(o.hold.kind==='cup'){ const a=[['#d8dbe0','#b01e30'],['#b01e30','#f2f2f2'],['#2458a8','#f2f2f2']][i%3]; put(hoopTube([0,-.07,0],[0,.065,0],.036,10,.046),a[0]); put(hoopTube([0,-.02,0],[0,.03,0],.0405,10,.044),a[1]); put(hoopTube([0,.065,0],[0,.078,0],.048,10),'#f4f4f4'); put(hoopTube([.01,.07,0],[.025,.15,0],.005,5),'#e8e8e8'); }
    else { for(let j=0;j<5;j++) put(hoopBox(.026,.15,.10,(j-2)*.026,0,0),j%2?'#f3efe6':'#b8202f'); for(let j=0;j<9;j++){ const g=new THREE.SphereGeometry(.024,6,4); g.translate((j%3-1)*.036,.082+(j%2)*.014,(Math.floor(j/3)-1)*.032); put(g,j%2?'#f6dc92':'#fbeec2'); } } }
  const g=hoopMerge(G); g.setAttribute('aC',new THREE.Float32BufferAttribute(C,3)); return g;
}
function fanShots(){   // what has to be photographed: [person, clip, frame, view, standing, number of the cell]
  const C=CROWD.C, P=CROWD.F.meta.people, L=[], ups=['arms_up','joy','stand_clap','fists'];
  FANS.who.forEach((who,w)=>{ const p=P[who], fit=(LADY[who]?p[8].filter(n=>CALM_SIT.includes(n)):p[8]).filter(n=>n!==p[6]), sits=[p[6],fit[w%fit.length]||p[6]], cl=C[w%2?'clap1':'clap0'], up=C[ups[w%4]]; let n=w*FANS.nSit, u=w*FANS.nUp;
    for(const s of sits) for(let v=0;v<3;v++) L.push([who,C[s],(w*17)%C[s][3],v,0,n++]);
    for(const o of FANS.poses) if(o.who===who) for(let v=0;v<3;v++) L.push([who,['',0,o.row,1],0,v,0,n++,o]);
    for(let f=0;f<FANS.clap;f++) for(let v=0;v<3;v++) L.push([who,cl,14+f,v,0,n++]);
    for(let f=0;f<FANS.cheer;f++) for(let v=0;v<3;v++) L.push([p[7],up,8+f*3,v,1,u++]); }); return L;
}
function fanBake(rn){
  const N=FANS.size, NT=FANS.tall, k=1/FANS.px, c=Math.cos(FANS.tilt), s=Math.sin(FANS.tilt), sc=new THREE.Scene(), cam=new THREE.OrthographicCamera(0,N*k,0,-NT*k,1,200), by={}, junk=[];
  cam.position.set(0,s*100,c*100); cam.lookAt(0,0,0); cam.updateMatrixWorld();
  const all=fanShots(); for(const q of all) (by[q[0]]||(by[q[0]]=[])).push(q);
  const mat=m=>new THREE.ShaderMaterial({defines:{STAND_SIDE:'false',BAKE:m},uniforms:CROWD.U,vertexShader:CROWD_VERT,fragmentShader:FAN_BAKE,side:THREE.DoubleSide,toneMapped:false}), M=[mat(0),mat(1)], O=[];
  for(const who in by){ const S=crowdSet(CROWD.F,+who,0,true), g=S.g, L=by[who], a=new Float32Array(L.length*28);
    L.forEach(([,clip,f,v,up,cell],i)=>{ const [x,y,w,h,base]=fanCell(up,cell), X=(x+w/2)*k+fanSide(v), Y=-(y+h)*k+base; a.set([X,Y*c,-Y*s,-FANS.views[v],clip[2],clip[3],clip[2],clip[3],clip[2],clip[3],0,0,1,1,f,0,1,1,1,1,w*k/2,fanSide(v),h*k-base,0,base,1,1,1],i*28); });
    const b=new THREE.InstancedInterleavedBuffer(a,28,1); CROWD_IN.forEach((n,i)=>g.setAttribute(n,new THREE.InterleavedBufferAttribute(b,4,i*4))); g.instanceCount=L.length; S.mesh.parent.remove(S.mesh); const o=new THREE.Mesh(g,M[0]); o.frustumCulled=false; sc.add(o); O.push(o); junk.push(g); }
  const props=[0,1].map(b=>new THREE.ShaderMaterial({vertexShader:'attribute vec3 aC; varying vec3 vA,vM; void main(){ vA=aC; vM=normal; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',fragmentShader:b?'void main(){ gl_FragColor=vec4(0.,0.,0.,1.); }':'varying vec3 vA,vM; void main(){ gl_FragColor=vec4(vA*(.78+.22*clamp(vM.y+vM.z*.5,0.,1.)),1.); }',side:THREE.DoubleSide,toneMapped:false})), held=new THREE.Mesh(fanProps(all,k,c,s),props[0]); held.frustumCulled=false; sc.add(held); junk.push(held.geometry);
  const shot=(size,m,type)=>{ held.material=props[M.indexOf(m)]; const t=new THREE.WebGLRenderTarget(size,size*NT/N,{minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter,format:THREE.RGBAFormat,type,depthBuffer:true,stencilBuffer:false,generateMipmaps:true}); for(const o of O) o.material=m; rn.setRenderTarget(t); rn.setClearColor(0,0); rn.clear(); rn.render(sc,cam); rn.setRenderTarget(null); const q=rn.properties.get(t); if(q.__webglDepthbuffer){ rn.getContext().deleteRenderbuffer(q.__webglDepthbuffer); q.__webglDepthbuffer=null; } return t.texture; };
  const was=rn.shadowMap.autoUpdate; rn.shadowMap.autoUpdate=false; FANS.A=shot(N,M[0],THREE.UnsignedByteType); FANS.B=shot(N/2,M[1],THREE.UnsignedShort4444Type);   // which cloth takes a colour needs no fine steps: half the memory
  rn.shadowMap.autoUpdate=was; for(const g of junk) g.dispose(); for(const m of M.concat(props)) m.dispose();
}
const FAN_BAKE=`
#include <common>
uniform sampler2D map; varying vec3 vN,vP,vTint; varying vec2 vUv,vCell; varying vec4 vC,vBox; varying float vAo,vFlag;
void main(){
  if(abs(vCell.x+vBox.y)>vBox.x-.03||vCell.y>vBox.z-.03||vCell.y<-vBox.w+.02) discard;   // nobody reaches into the picture of his neighbour
  vec4 t=texture2D(map,vUv,-.5); float w=clamp(2.-t.a*2.,0.,1.);
  vec3 a=t.rgb; a=a*(a*(a*.305306011+.682171111)+.012522878); vec3 n=normalize(vN);
#if BAKE==0
  a*=.62+.52*clamp(dot(n,vec3(0.,.80,.60))*.72+.28,0.,1.)+.10*pow(1.-max(n.z,0.),3.); gl_FragColor=vec4(sqrt(clamp(a,0.,1.)),1.);
#else
  gl_FragColor=vec4(vFlag>.5&&vFlag<1.5?w:0.,vFlag>1.5&&vFlag<2.5?w:0.,vFlag>2.5?w:0.,1.);
#endif
}`;
const FAN_VERT=`
#include <common>
attribute vec4 iP,iA,iT,iL; uniform float uTime,uLevel,uShowT,uWave; uniform float uNearD; uniform vec2 uRow2,uBeat; varying vec2 vUv; varying vec3 vT,vB; varying float vS,vL,vD;
vec4 cell(float i,vec4 K){ float r=floor(i/K.z+.001); return vec4((i-r*K.z)*K.x,K.w+r*K.y,K.xy); }
void main(){
  // iP: place, facing. iA: number of the person, his chance (0..1), size, how dark his row is
  float ph=iA.y, on=smoothstep(0.,.30,uLevel-(.45+ph*1.25)), cl=step(.10+fract(ph*7.3)*.55,uLevel), up=step(.02,on), way=mod(floor(abs(iL.w)-.5),32.), t=uTime*(.85+.3*fract(ph*13.7))+ph*40.;
  vec2 d=cameraPosition.xz-iP.xz; float D=length(d), a=atan(d.x,d.y)-iP.w; a=mod(a+PI,PI2)-PI; float m=a<0.?-1.:1., b=abs(a)+(fract(ph*31.)-.5)*.30, v=b<.30?0.:b<.91?1.:2.; if(v<.5&&iL.w<0.) m=-m;   // from the front half of them are mirror images
  float f=up>.5?mod(floor(t*6.5),float(CHEER*2-2)):mod(floor(t*7.5),float(CLAP)); if(way==float(PHONE)) cl=0.; float ch=step(.02,uBeat.y)*step(fract(ph*7.3),uBeat.y); if(ch>.5){ cl=1.; if(up<.5) f=min(floor(fract(uBeat.x+fract(ph*13.7)*.10)*float(CLAP)),float(CLAP)-1.); } if(up>.5&&f>float(CHEER)-.5) f=float(CHEER*2-2)-f;
  float i=up>.5?iA.x*float(NUP)+f*3.+v:iA.x*float(NSIT)+(cl>.5?float(NIDLE)+f:way)*3.+v; vec4 K=up>.5?vec4(KUP):vec4(KSIT), c=cell(i,K); float base=up>.5?BUP:BSIT;
  vec2 q=position.xy, w=c.zw/PXM; float s=iA.z*(D<2.4||abs(iL.w)>32.&&distance(cameraPosition,iP.xyz+vec3(0.,.7,0.))<uNearD?0.:1.);   // from close by the front rows are bodies (courtside.js)
  vec3 R=vec3(d.y,0.,-d.x)/max(D,.01);
  float dx=((q.x-.5)*w.x-(v<.5?0.:v<1.5?.10:.17))*m, y=q.y*w.y-base; dx*=.95+.12*fract(ph*17.9); dx+=(sin(t*.7)*.022+(fract(ph*23.3)-.5)*.10)*max(y-.5,0.); y*=mix(1.,.86+.14*on,up); y+=ch*(1.-up)*.035*abs(sin(uBeat.x*PI))+up*abs(sin(t*4.2))*.05*fract(ph*3.7);
  vec3 P=iP.xyz+(R*dx+vec3(0.,y,0.))*s; vUv=vec2(c.x+q.x*c.z,float(TALL)-c.y-(1.-q.y)*c.w)/vec2(float(SIZE),float(TALL));
  vT=iT.rgb; vB=iL.rgb; vS=iT.a; vec3 l=vec3(0.,13.,clamp(P.z,3.,25.))-P; vL=iA.w*(230./(100.+min(dot(l,l),380.)))*mix(uRow2.x,uRow2.y,smoothstep(.5,6.,iP.y))*mix(.50,1.,smoothstep(.15,.85,y))*(1.+uWave*(1.1*smoothstep(.2,1.,sin((P.x+P.z)*.32-uShowT*5.))-.18)); vD=distance(P,cameraPosition);
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`;
const FAN_FRAG=`
#include <common>
#include <dithering_pars_fragment>
uniform sampler2D tA,tB; uniform vec3 uFolk,fogColor; uniform float fogNear,fogFar,uSat; varying vec2 vUv; varying vec3 vT,vB; varying float vS,vL,vD;
void main(){
  vec4 c=texture2D(tA,vUv,-.6), k=texture2D(tB,vUv,-.6); if(c.a<.5) discard; vec3 a=c.rgb/c.a, m=k.rgb/max(k.a,.05); a*=a; a*=mix(vec3(1.),vT,min(m.r,1.))*mix(vec3(1.),vB,min(m.g,1.))*mix(vec3(1.),vec3(1.06,.97,.90)*vS,min(m.b,1.));
  a=mix(vec3(dot(a,vec3(.25,.62,.13))),a,uSat); gl_FragColor=vec4(a*uFolk*vL,1.); gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,smoothstep(fogNear,fogFar,vD));
  #include <tonemapping_fragment>
  #include <encodings_fragment>
  #include <dithering_fragment>
}`;
function fanSeat(){   // everybody in the stands, sorted into the four sides of the hall and two tiers, so that what is behind the camera costs nothing
  const F=FANS, U=CROWD.U, v4=K=>`${K.w}.,${K.h}.,${K.cols}.,${K.y}.`, G=new Map(), R=Math.random;
  F.U={uNearD:FRONT.D,tA:{value:F.A},tB:{value:F.B},uTime:U.uTime,uLevel:{value:0},uBeat:{value:new THREE.Vector2()},uWave:SHOW.uWave,uShowT:SHOW.uShowT,uRow2:{value:new THREE.Vector2(1.0,.80)},uSat:{value:.72},uFolk:{value:new THREE.Vector3(2.30,2.25,2.28)},fogColor:U.fogColor,fogNear:{value:45},fogFar:{value:170}};
  const mat=new THREE.ShaderMaterial({defines:{SIZE:F.size,TALL:F.tall,NIDLE:F.nIdle,PHONE:2+FAN_WAYS.indexOf('phone'),PXM:F.px+'.',CHEER:F.cheer,CLAP:F.clap,NUP:F.nUp,NSIT:F.nSit,KUP:v4(F.up),KSIT:v4(F.sit),BUP:F.up.base,BSIT:F.sit.base},uniforms:F.U,vertexShader:FAN_VERT,fragmentShader:FAN_FRAG,side:THREE.DoubleSide});
  let last={};   // no two neighbours alike
  FRONT.list.length=0; const add=(x,y,z,ry,dim,tier,row=9)=>{ const vip=dim>1.045; let o=crowdLook(vip), n=0, l; while(n++<6&&(o.i===last.i&&o.way===last.way||o.i===last.i&&n<4||o.shirt===last.shirt)) o=crowdLook(vip); last=o; const k=tier+(Math.abs(x)/BOWL.X>Math.abs(z-BOWL.cz)/BOWL.Z?(x>0?'r':'l'):(z>BOWL.cz?'f':'b')); (G.get(k)||G.set(k,[]).get(k)).push(l=[x,y,z,ry+(R()-.5)*.3,o.i,vip?R()*.42:R(),o.s,vip?1.12:dim,...o.a,...o.b]); if(row<3){ l[15]+=Math.sign(l[15])*32; frontAdd(l,o); } };
  bowlSeats((x,y,z,ry,r)=>{ if(R()>.04+r*.005) add(x,y,z,ry,1.05-r*.012,0,r); }); TIERS.forEach((T,i)=>tierSeats(T,(x,y,z,ry,r)=>{ if(R()>.08) add(x,y,z,ry,(i?1.10:1.0)-r*.02,i+1); }));
  for(const L of G.values()){ const g=new THREE.InstancedBufferGeometry(), a=new Float32Array(L.length*16), box=new THREE.Box3(), p=new THREE.Vector3(); L.sort((p,q)=>p[1]-q[1]); L.forEach((l,i)=>{ a.set(l,i*16); box.expandByPoint(p.set(l[0],l[1]+1,l[2])); });
    g.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,1,0,0,1,1,0,0,1,0],3)); g.setIndex([0,1,2,0,2,3]); const b=new THREE.InstancedInterleavedBuffer(a,16,1); ['iP','iA','iT','iL'].forEach((n,i)=>g.setAttribute(n,new THREE.InterleavedBufferAttribute(b,4,i*4))); g.instanceCount=L.length; g.boundingSphere=box.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius+=1.5;
    const o=new THREE.Mesh(g,mat); o.name='fans'; o.layers.set(L_STANDS); o.visible=CROWD.on; CROWD.root.add(o); F.mesh.push(o); }
}
const FAN_HOME=['#a3182a','#c4202f','#8c1424','#d13a35','#e9e6e0','#f1eee8','#1b1c21','#6e7178','#7a1a26'], FAN_WEAR=['#e9e6e0','#23262d','#2c3f63','#4a6fa0','#8fa9c4','#2f6b66','#4f6b48','#78804f','#c79a35','#d9b36a','#b5623c','#7c3a52','#8d7aa8','#c98a9a','#8f9299','#5a4636','#c9b79c','#a3182a','#3f8a8a','#dfe4ea'], FAN_LEGS=['#23262e','#4c6b93','#2b3a52','#7d98b8','#a08f72','#5b5f55','#c2b59a','#3a3f4a'];
function crowdLook(vip){   // a spectator: who it is and what he wears
  const r=Math.random, F=CROWD.F.meta, pick=a=>a[(r()*a.length)|0], lin=(h,k)=>new THREE.Color(h).convertSRGBToLinear().multiplyScalar(k); let who=8, t=r()*FANS.odds; for(const k of FANS.who){ who=k; if((t-=FOLK[k][2])<0) break; } if(vip) who=[9,11,15,17,15,17,11][(r()*7)|0];
  const W=FOLK[who], k=.80+r()*.32, shirt=pick(PRINT[who]?(r()<.68?FAN_HOME:FAN_WEAR):r()<.35?W[0]:FAN_WEAR), c=lin(shirt,1.3*k), d=lin(pick(r()<.6?W[1]:FAN_LEGS),1.4*k); let way=0, u=r(); while(way<FAN_ODDS.length-1&&(u-=FAN_ODDS[way])>0) way++;
  return {i:FANS.who.indexOf(who),way,shirt,s:(.92+r()*.15)*(who===18?.82:who===19?.86:1),a:[...[c.r,c.g,c.b].map(v=>v*Math.min(1,1.05/Math.max(c.r,c.g,c.b))),.76+r()*.44],b:[d.r,d.g,d.b,(way+1)*(!PRINT[who]&&r()<.5?-1:1)]};
}
function fanMake(rn){
  const F=FANS; F.odds=F.who.reduce((a,k)=>a+FOLK[k][2],0); fanBake(rn); fanSeat(); frontMake(); flashBuild(); F.ready=true;
  // the picture on the people at the court is seen much smaller than it was painted: a smaller copy does, and the big one makes room
  const old=CROWD.U.map.value, t=new THREE.WebGLRenderTarget(2048,2048,{minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter,format:THREE.RGBAFormat,depthBuffer:false,stencilBuffer:false,generateMipmaps:true}); t.texture.anisotropy=4; gfxQuad(rn,old,t,0,0,1); rn.setRenderTarget(null); CROWD.U.map.value=t.texture; old.dispose(); delete HUM.tex['crowd.webp'];
}
function fanAgain(){ if(!FANS.ready) return; const t=humTex('crowd.webp',{flip:false,linear:true,aniso:4}); t.ready.then(()=>{ CROWD.U.map.value=t; for(const m of FANS.mesh) CROWD.root.remove(m); FANS.mesh=[]; fanMake(renderer); }).catch(()=>{}); }   // the graphics chip has forgotten the pictures: take them again

// ---------- the upper tier ----------
const TIERS=[{o:10.9,d:.83,y:9.95,h:.62,rows:9},{o:17.6,d:.83,y:17.6,h:.74,rows:9}], ROOF=27;
function tierSeats(TIER,cb){ for(let r=0;r<TIER.rows;r++) for(const [len,at,kind] of bowlSegs(TIER.o+r*TIER.d)) for(const [a,b] of bowlBlocks(kind,len)){ const n=Math.floor((b-a)/.60); for(let i=0;i<n;i++){ const p=at(a+(b-a)/n*(i+.5)); cb(p[0],TIER.y+r*TIER.h,p[1],p[2],r); } } }
function tierBuild(root){
  const pos=[], nor=[], idx=[], quad=(a,b,c,d,n)=>{ const o=pos.length/3; pos.push(...a,...b,...c,...d); for(let i=0;i<4;i++) nor.push(...n); idx.push(o,o+1,o+2,o,o+2,o+3); };
  for(const TIER of TIERS) for(let r=0;r<TIER.rows;r++){ const o0=TIER.o+r*TIER.d-.43, y=TIER.y+r*TIER.h, A=bowlSegs(o0), B=bowlSegs(o0+TIER.d); A.forEach(([la,fa,kind],s)=>{ const [lb,fb]=B[s], n=kind==='corner'?6:1; for(let i=0;i<n;i++){ const p=fa(la*i/n), q=fa(la*(i+1)/n), P=fb(lb*i/n), Q=fb(lb*(i+1)/n);
    quad([p[0],y-TIER.h,p[1]],[p[0],y,p[1]],[q[0],y,q[1]],[q[0],y-TIER.h,q[1]],[Math.sin(p[2]),0,Math.cos(p[2])]); quad([p[0],y,p[1]],[P[0],y,P[1]],[Q[0],y,Q[1]],[q[0],y,q[1]],[0,1,0]); } }); }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3)); g.setIndex(idx); const m=new THREE.Mesh(g,standMaterial('#262a35')); m.layers.set(L_STANDS); root.add(m);
}
function seatRows(root){   // folding seats of the lower stands, as far as one sees of them: the back, its edge and the pan
  const pos=[], nor=[], idx=[], face=(a,b,c,d,n)=>{ const o=pos.length/3; pos.push(...a,...b,...c,...d); for(let i=0;i<4;i++) nor.push(...n); idx.push(o,o+1,o+2,o,o+2,o+3); }, W=.235;
  face([-W,.40,-.23],[W,.40,-.23],[W*.86,.90,-.31],[-W*.86,.90,-.31],[0,.16,.99]); face([-W*.86,.90,-.31],[W*.86,.90,-.31],[W*.86,.88,-.36],[-W*.86,.88,-.36],[0,1,0]); face([-W,.41,.24],[W,.41,.24],[W,.39,-.23],[-W,.39,-.23],[0,1,0]); face([-W,.33,.23],[W,.33,.23],[W,.41,.24],[-W,.41,.24],[0,0,1]);
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3)); g.setIndex(idx);
  const S=[]; const V=[]; bowlSeats((x,y,z,ry,r)=>(r?S:V).push([x,y,z,ry])); for(const [S1,col] of [[S,'#7a1e2a'],[V,'#b9ab92']]){ const S=S1, m=new THREE.InstancedMesh(g,standMaterial(col,{SEAT:1}),S.length), d=new THREE.Object3D(); S.forEach((s,i)=>{ d.position.set(s[0],s[1],s[2]); d.rotation.y=s[3]; d.updateMatrix(); m.setMatrixAt(i,d.matrix); }); m.frustumCulled=false; m.layers.set(L_STANDS); root.add(m); }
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
function boardArt(){   // 14.4 m of the boards round the court
  const W=2048, H=128, c=document.createElement('canvas'); c.width=W; c.height=H; const g=c.getContext('2d'), skew=22;
  const panel=(x,w,a,b,f)=>{ g.save(); g.beginPath(); g.moveTo(x+skew,0); g.lineTo(x+w+skew,0); g.lineTo(x+w-skew,H); g.lineTo(x-skew,H); g.closePath(); g.clip(); const q=g.createLinearGradient(x,0,x+w,0); q.addColorStop(0,a); q.addColorStop(1,b); g.fillStyle=q; g.fillRect(x-40,0,w+80,H); f(x,w); g.restore(); };
  const rays=(x,w,col,n=9)=>{ g.fillStyle=col; for(let i=0;i<n;i++){ const p=x+w*(i/n), t=w/n*(.15+.55*i/n); g.beginPath(); g.moveTo(p+skew,0); g.lineTo(p+t+skew,0); g.lineTo(p+t-skew,H); g.lineTo(p-skew,H); g.fill(); } }, edge=x=>{ g.fillStyle='#e8b54a'; g.beginPath(); g.moveTo(x+skew-4,0); g.lineTo(x+skew+4,0); g.lineTo(x-skew+4,H); g.lineTo(x-skew-4,H); g.fill(); };
  const all=o=>{ g.save(); g.translate(o,0);
    panel(0,620,'#5c0d18','#a81a2b',(x,w)=>{ rays(x,w,'rgba(255,90,60,.16)'); flameSign(g,x+78,62,104); fitText(g,'BLAZE',x+150,24,270,80,{slant:.18}); fitText(g,'赤焰',x+444,28,130,72,{han:1,col:'#f0c062'}); });
    panel(620,400,'#0b0c11','#1b1d27',(x,w)=>{ rays(x,w,'rgba(255,255,255,.035)',6); fitText(g,'COURTSIDE',x+36,26,330,50,{wide:1.5}); fitText(g,'3 V 3   LEAGUE',x+36,88,330,18,{col:'#e8923a',wide:2}); });
    panel(1020,560,'#0a2458','#1c55b8',(x,w)=>{ rays(x,w,'rgba(120,180,255,.13)'); wolfSign(g,x+74,64,96); fitText(g,'WOLVES',x+144,24,270,80,{slant:.18}); fitText(g,'苍狼',x+430,30,104,68,{han:1,col:'#bcd3ff'}); });
    panel(1580,468,'#10110f','#2a2113',(x,w)=>{ for(let i=0;i<24;i++){ const h=14+60*Math.abs(Math.sin(i*1.7)*Math.cos(i*.6)); g.fillStyle=`rgba(232,160,60,${.12+.012*i})`; g.fillRect(x+24+i*18,H-h,11,h); } fitText(g,'MAKE SOME NOISE',x+34,38,400,48,{wide:1.4,col:'#f6e7c8'}); });
    for(const x of [620,1020,1580,2048]) edge(x); g.restore(); };
  all(0); all(-W); g.fillStyle='rgba(0,0,0,.16)'; for(let y=0;y<H;y+=4) g.fillRect(0,y,W,1); return c;
}
function ribbonArt(){   // the narrow bands: along the front of the stands and under the upper tier
  const W=2048, H=64, c=document.createElement('canvas'); c.width=W; c.height=H; const g=c.getContext('2d'), q=g.createLinearGradient(0,0,W,0); [['#3d0a12',0],['#7a1420',.25],['#1a1016',.5],['#0c2450',.75],['#3d0a12',1]].forEach(([k,t])=>q.addColorStop(t,k)); g.fillStyle=q; g.fillRect(0,0,W,H);
  g.fillStyle='rgba(255,255,255,.05)'; for(let x=0;x<W;x+=32){ g.beginPath(); g.moveTo(x+14,0); g.lineTo(x+24,0); g.lineTo(x+10,H); g.lineTo(x,H); g.fill(); } flameSign(g,90,32,54); fitText(g,'BLAZE',140,15,150,34,{slant:.18,wide:1.6}); fitText(g,'赤焰主场',420,15,210,34,{han:1,col:'#f0c062'}); fitText(g,'COURTSIDE 3V3',860,17,330,30,{wide:1.6,col:'#e9e4da'}); wolfSign(g,1400,32,50); fitText(g,'WOLVES',1446,15,180,34,{slant:.18,wide:1.6}); fitText(g,'LET\'S GO',1790,17,150,30,{wide:1.6,col:'#e9e4da'});
  g.fillStyle='#c99a45'; g.fillRect(0,0,W,3); g.fillRect(0,H-3,W,3); return c;
}
function movingTex(art){ const t=canvasTex(art()); t.wrapS=THREE.RepeatWrapping; ledTex.push(t); WORDS.push(()=>{ t.image=art(); t.needsUpdate=true; }); return t; }
const glowMat=(o,k=1)=>new THREE.MeshBasicMaterial(Object.assign({color:new THREE.Color(k,k,k)},o));
// When the home side scores, everything that shows a moving picture joins in: bars in the colour of the team run along the boards for two seconds, and a wave of light goes over the seats.
const SHOW={uShow:{value:new THREE.Vector4(.86,.035,.05,0)},uShowT:{value:0},uWave:{value:0}}, SHOW_AT={at:0,to:0,left:0};
function showMat(o,k,reps=2){   // reps: how often the words stand on one length of the picture
  const m=glowMat(o,k); m.onBeforeCompile=s=>{ s.uniforms.uShow=SHOW.uShow; s.uniforms.uShowT=SHOW.uShowT; s.uniforms.uWord=WORD_U.uWord; s.uniforms.tWord=wordTex(); s.uniforms.uReps={value:reps}; s.fragmentShader='uniform sampler2D tWord; uniform vec3 uWord; uniform float uReps; uniform vec4 uShow; uniform float uShowT;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
  { float b=fract(vUv.x*6.-vUv.y*.35-uShowT*1.3), e=smoothstep(.0,.05,b)*smoothstep(.62,.30,b), w=smoothstep(.02,.06,b)*smoothstep(.12,.08,b); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.55,.40,.40)+uShow.rgb*(.12+.80*e)+vec3(1.,.62,.26)*w*.8,uShow.a);
    if(uWord.y>.003){ vec2 q=vec2(vUv.x*uReps,1.-(uWord.x+1.-clamp(vUv.y,.02,.98))*.125); float m=texture2D(tWord,q).r; vec3 c=uShow.rgb*(.16+.50*e)+mix(uShow.rgb,vec3(1.,.96,.88),.88)*m*uWord.z; diffuseColor.rgb=mix(diffuseColor.rgb,c,min(1.,uWord.y)*min(1.,uShow.a*1.1)); } }`); }; return m;
}
function showUpdate(){   // from cubeUpdate, once a picture. A basket of the home side: red, fast, with a wave over the seats; a free throw: a slow gold; a timeout or the end of a quarter: blue
  const S=SHOW_AT, on=game.mode==='game', t=performance.now()/1000, d=clamp(t-(S.at||t),0,.1); S.at=t; const left=on&&game.timeouts?game.timeouts[0]+game.timeouts[1]:0; if(!on) S.to=0; else if(left<S.left&&!game.qBreak&&!game.over) S.to=3.2; S.left=left; S.to=Math.max(0,S.to-d);
  stageUpdate(); const W=STAGE.word, home=on&&(game.cheerT||0)===0?clamp(((game.cheer||0)-.9)/.35,0,1):0, k=!on?(W===7?1:0):home>0||W>0&&W<4?1:game.qBreak||S.to>0?2:game.ft?3:W===7?1:W===0?4:W===4?3:0, v=SHOW.uShow.value, to=k===1?Math.max(home,W===7||W>0&&W<4?1:0):k===2?.95:k===3?.85:k===4?.92:0, U=WORD_U.uWord.value;
  if(k&&k!==S.k&&(v.w<.04||k===1)){ S.k=k; const c=[[.86,.035,.05],[.03,.20,.85],[.62,.30,.03],[.80,.05,.06]][k-1]; v.x=c[0]; v.y=c[1]; v.z=c[2]; } v.w=clamp(k&&k!==S.k?0:to,v.w-d*2.5,v.w+d*(k===1?7:2.5)); if(!k&&v.w<=0) S.k=0; if(W>=0&&(v.w<.05||U.y<.01)) U.x=W; if(W>=0&&U.x!==W) U.y=Math.max(0,U.y-d*6); else { const beat=W===0?(game.chant?game.chant.beat%1:t*2.1%1):0; U.y=W<0?Math.max(0,U.y-d*4):Math.min(1,v.w*1.08); U.z=1-.6*beat; }
  SHOW.uShowT.value=(SHOW.uShowT.value+d*[1,1,.6,.3,.8][S.k||0])%1000; SHOW.uWave.value=S.k===1?v.w:0;
  if(FANS.U){ const B=FANS.U.uBeat.value, C=game.chant; if(C) B.x=C.beat%16; B.y=clamp(B.y+(C?d*1.2:-d*2),0,.72); }   // the seats clap on the beat of the chant, more of them with every second
}
function hallBand(root,o0,y0,o1,y1,m,period=32,n=8){   // a strip all round the hall, between two heights and two distances from the inner edge of the stands
  const A=bowlSegs(o0), B=bowlSegs(o1), pos=[], nor=[], uv=[], idx=[]; let T=0; for(const s of A) T+=s[0]; const reps=Math.max(1,Math.round(T/period))/T; let u=0;
  A.forEach(([la,fa,kind],s)=>{ const [lb,fb]=B[s], k=kind==='corner'?n:1; for(let i=0;i<k;i++){ const o=pos.length/3; for(const [f,l,t,y,v] of [[fa,la,i/k,y0,0],[fa,la,(i+1)/k,y0,0],[fb,lb,(i+1)/k,y1,1],[fb,lb,i/k,y1,1]]){ const p=f(l*t); pos.push(p[0],y,p[1]); nor.push(Math.sin(p[2]),0,Math.cos(p[2])); uv.push((u+la*t)*reps,v); } idx.push(o,o+1,o+2,o,o+2,o+3); } u+=la; });
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); g.setIndex(idx); const o=new THREE.Mesh(g,m); o.layers.set(L_STANDS); root.add(o); return o;
}
function boxArt(){   // the boxes between the tiers: warm rooms behind glass, people at the rail
  const W=1024, H=128, c=document.createElement('canvas'); c.width=W; c.height=H; const g=c.getContext('2d'), R=Math.random; g.fillStyle='#0b0c11'; g.fillRect(0,0,W,H); const n=8, w=W/n;
  for(let i=0;i<n;i++){ const x=i*w, k=.55+R()*.45, q=g.createLinearGradient(0,14,0,H-24); q.addColorStop(0,`rgba(255,206,138,${.62*k})`); q.addColorStop(.4,`rgba(196,132,72,${.50*k})`); q.addColorStop(1,`rgba(70,42,26,${.6*k})`); g.fillStyle=q; g.fillRect(x+5,14,w-10,H-38); g.fillStyle=`rgba(255,238,206,${.9*k})`; for(const e of [.25,.5,.75]) g.fillRect(x+w*e-7,17,14,3);
    if(R()<.7){ g.fillStyle='rgba(120,170,230,.55)'; g.fillRect(x+w*(.2+R()*.4),32,26,15); } for(let j=0;j<5+R()*3;j++){ const p=x+14+R()*(w-28), h=30+R()*16; g.fillStyle=['#1c1a20','#3b1a20','#22304a','#39363a','#5a4a40'][R()*5|0]; g.beginPath(); g.ellipse(p,H-24,8,h*.72,0,Math.PI,0); g.fill(); g.fillStyle=['#8a5f46','#a97b5e','#5a3a2a'][R()*3|0]; g.beginPath(); g.arc(p,H-24-h*.86,4.6,0,7); g.fill(); } g.fillStyle='rgba(190,215,240,.07)'; g.beginPath(); g.moveTo(x+20,14); g.lineTo(x+52,14); g.lineTo(x+24,H-24); g.lineTo(x+5,H-24); g.fill(); }
  g.fillStyle='#17191f'; g.fillRect(0,H-26,W,26); g.fillStyle='#8f7748'; g.fillRect(0,H-27,W,2); const t=canvasTex(c); t.wrapS=THREE.RepeatWrapping; return t;
}
function bannerArt(){   // eight banners side by side
  const c=document.createElement('canvas'); c.width=1024; c.height=256; const g=c.getContext('2d');
  for(let i=0;i<8;i++){ const x=i*128, red=i%2===0, s=g.createLinearGradient(x,0,x+128,0); for(let j=0;j<=8;j++) s.addColorStop(j/8,j%2?(red?'#8f1a29':'#1a3a7c'):(red?'#74131f':'#142f66')); g.fillStyle=s; g.fillRect(x+3,0,122,256); g.fillStyle='#e8b54a'; g.fillRect(x+3,0,122,4); g.fillRect(x+3,238,122,5);
    if(i%4<2){ fitText(g,red?'赤焰':'苍狼',x+34,22,60,30,{han:1}); fitText(g,String([23,7,30,11,1,50,2,9][i]),x+20,76,88,92,{line:'#e8b54a',lw:5}); fitText(g,'退役球衣',x+30,192,68,20,{han:1}); } else { (red?flameSign:wolfSign)(g,x+64,62,84); fitText(g,'冠军',x+28,122,72,42,{han:1,col:'#f3d58e'}); fitText(g,String(2019+i),x+28,186,72,32); } }
  const t=canvasTex(c); return t;
}
const HALLDIM=[]; let hallDimK=1;
function hallDim(){   // steel and roof go dark with the lamps when the teams are presented
  const B=typeof SHOWN!=='undefined'&&SHOWN.on&&SHOWN.base, k=B&&B.lamp?.10+.90*Math.min(1,GFX.U.uLamp.value/B.lamp):1; if(Math.abs(k-hallDimK)<.004&&k!==1||k===hallDimK) return; hallDimK=k; for(const [m,c] of HALLDIM) m.color.copy(c).multiplyScalar(k);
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
function hallBuild(root,lamps,ribbon){   // lamps: [x,y,z,size]
  const put=(g,m)=>{ const o=new THREE.Mesh(g,m); o.layers.set(L_STANDS); root.add(o); return o; }, F={}, flat=c=>F[c]||(F[c]=new THREE.MeshBasicMaterial({color:new THREE.Color(c).convertSRGBToLinear(),side:THREE.DoubleSide})), from=root.children.length;
  seatRows(root); tierBuild(root);
  const T=TIERS[1], top=T.o+T.rows*T.d-.45, lit=(map,k,f=glowMat)=>f({map,side:THREE.DoubleSide,fog:false},k), ice=glowMat({side:THREE.DoubleSide,fog:false}), gold=glowMat({side:THREE.DoubleSide,fog:false}); ice.color.setRGB(.42,.66,1.0); gold.color.setRGB(.90,.64,.30);
  hallBand(root,10.40,5.95,10.40,6.80,flat('#1a1d27')); hallBand(root,10.32,6.80,10.32,7.82,lit(ribbon,1.05,showMat),32); hallBand(root,10.40,7.87,10.40,9.40,lit(boxArt(),1.0),14); hallBand(root,10.36,9.40,10.40,9.95,flat('#1a1d27'));
  // the third tier hangs over the second: its dark underside, a wide ribbon of light along its edge
  hallBand(root,18.0,15.5,17.0,15.7,flat('#10131b')); const rib=lit(ribbon,1.1,showMat); hallBand(root,17.0,15.7,17.0,17.15,rib,45); hallBand(root,17.0,17.15,17.1,17.6,flat('#1a1d27')); hallBand(root,top,T.y+(T.rows-1)*T.h,top,ROOF+.5,flat('#10131b'));
  { const E=(m,...L)=>{ for(const [o,y,h] of L) hallBand(root,o,y,o,y+h,m); }; E(ice,[10.30,6.74,.05],[10.30,7.83,.05],[16.98,15.64,.07],[16.98,17.16,.07],[top-.1,ROOF-1.2,.16]); E(gold,[10.34,9.42,.05]); }
  // every second step of the lower stands carries a thin line of light
  { const pos=[], idx=[]; for(let r=1;r<BOWL.rows;r+=2) bowlSegs(r*BOWL.d-.445).forEach(([l,f,kind,side],k)=>{ if(r===1&&kind==='side'&&side<0) return; const n=kind==='corner'?6:1, y=bowlHeight(r)-.035; for(let i=0;i<n;i++){ const a=f(l*i/n), b=f(l*(i+1)/n), o=pos.length/3; pos.push(a[0],y-.03,a[1],b[0],y-.03,b[1],b[0],y,b[1],a[0],y,a[1]); idx.push(o,o+1,o+2,o,o+2,o+3); } });
    const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(new Float32Array(pos.length),3)); g.setIndex(idx); const m=ice.clone(); m.color.multiplyScalar(.95); put(g,m); }
  // roof: deep trusses both ways, and two rings of light over the court
  const G=[], bar=(w,h,d,x,y,z)=>{ const g=new THREE.BoxGeometry(w,h,d); g.translate(x,y,z); G.push(g); }, y0=ROOF-3; for(let j=-4;j<=8;j++){ const z=j*6-1; bar(78,.22,.22,0,y0,z); bar(78,.22,.22,0,y0+2.2,z); for(let i=-9;i<=9;i++){ const g=new THREE.BoxGeometry(.12,3.1,.12); g.rotateZ(i%2?.78:-.78); g.translate(i*4,y0+1.1,z); G.push(g); } } for(const x of [-27,-18,-9,9,18,27]){ bar(.26,.26,84,x,y0-.1,14); bar(.26,.26,84,x,y0+2.3,14); }
  for(const x of [-5.5,0,5.5]) bar(.14,.14,29,x,15.35,14); for(let j=0;j<5;j++) bar(11.6,.14,.14,0,15.35,j*7); for(const x of [-5.5,5.5]) for(const z of [0,28]) bar(.05,y0-15.3,.05,x,(y0+15.3)/2,z);
  // the lamps hang on trusses, not in the air
  const truss=(x,y,z,l,ax)=>{ for(const [a,b] of [[-.22,0],[.22,0],[0,.42]]) ax?bar(l,.06,.06,x,y+.12+b,z+a):bar(.06,.06,l,x+a,y+.12+b,z); for(let i=0;i<l/1.5;i++){ const p=-l/2+(i+.5)*1.5, g=new THREE.BoxGeometry(.035,.62,.035); ax?g.rotateZ(i%2?.9:-.9):g.rotateX(i%2?.9:-.9); g.translate(ax?x+p:x,y+.33,ax?z:z+p); G.push(g); } for(const e of [-.32,.32]) ax?bar(.04,y0-y-.5,.04,x+e*l,(y0+y+.5)/2,z):bar(.04,y0-y-.5,.04,x,(y0+y+.5)/2,z+e*l); };
  for(const e of [-1,1]){ truss(e*17.5,12.6,14,42,0); truss(e*20.4,14.4,16.3,42,0); } for(const z of [-10.6,38.6]) truss(0,12.6,z,30,1);
  haloBuild(put,bar,rib,ice,flat('#141822'),y0);
  { const E=[]; for(const x of [-27,-18,-9,9,18,27]) E.push(hoopBox(.10,.05,84,x,y0-.27,14)); for(let j=-3;j<=7;j+=2) E.push(hoopBox(78,.05,.10,0,y0-.15,j*6-1)); const m=ice.clone(); m.color.setRGB(.20,.40,.80); put(hoopMerge(E),m); }   // a grid of blue light under the roof
  { const m=flat('#454e66'); HALLDIM.push([m,m.color.clone()]); put(hoopMerge(G),m); } const roof=new THREE.PlaneGeometry(110,120); roof.rotateX(Math.PI/2); roof.translate(0,ROOF+.4,14); { const m=flat('#1a2236'); HALLDIM.push([m,m.color.clone()]); put(roof,m); }
  { const R=[]; for(const [o,w,y] of [[-1.2,.42,y0-.6],[3.6,.60,y0-.2]]){ const A=bowlSegs(o), B=bowlSegs(o+w); A.forEach(([la,fa,kind],k)=>{ const [lb,fb]=B[k], n=kind==='corner'?8:1; for(let i=0;i<n;i++){ const a=fa(la*i/n), b=fa(la*(i+1)/n), c=fb(lb*(i+1)/n), d=fb(lb*i/n), g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute([a[0],y,a[1],b[0],y,b[1],c[0],y,c[1],d[0],y,d[1]],3)); g.setAttribute('normal',new THREE.Float32BufferAttribute([0,-1,0,0,-1,0,0,-1,0,0,-1,0],3)); g.setIndex([0,1,2,0,2,3]); R.push(g); } }); } const m=ice.clone(); m.color.setRGB(.80,.92,1.1); put(hoopMerge(R),m); }
  { const P=[]; const hang=(x,z,ry,i)=>{ const g=new THREE.PlaneGeometry(1.7,3.4), u=g.attributes.uv; for(let k=0;k<u.count;k++) u.setX(k,(i%8+u.getX(k))/8); g.rotateY(ry); g.scale(1.5,1.5,1); g.translate(x*1.25,22.3,14+(z-14)*1.12); P.push(g); }; for(let i=0;i<8;i++){ const x=(i-3.5)*2.5; hang(x,-9.5,0,i); hang(-x,37.5,Math.PI,i+3); } for(let i=0;i<6;i++){ hang(-16.5,4+i*4,Math.PI/2,i+1); hang(16.5,24-i*4,-Math.PI/2,i+2); }
    const m=put(hoopMerge(P),glowMat({map:bannerArt(),side:THREE.DoubleSide,fog:false},.85)); WORDS.push(()=>{ const t=m.material.map; m.material.map=bannerArt(); t.dispose(); }); }
  // what is made of the same stuff is drawn in one go
  { const by=new Map(); for(const o of root.children.slice(from)) if(o.isMesh&&!o.isInstancedMesh&&o.material.isMeshBasicMaterial){ (by.get(o.material)||by.set(o.material,[]).get(o.material)).push(o); } for(const [m,L] of by) if(L.length>1){ L.forEach(o=>root.remove(o)); put(hoopMerge(L.map(o=>o.geometry)),m); } }
  // what a lens makes of a lamp
  { const c=document.createElement('canvas'); c.width=c.height=128; const g=c.getContext('2d'), s=g.createRadialGradient(64,64,0,64,64,64); s.addColorStop(0,'rgba(255,246,226,.85)'); s.addColorStop(.10,'rgba(255,240,212,.42)'); s.addColorStop(.34,'rgba(255,232,196,.11)'); s.addColorStop(1,'rgba(255,226,186,0)'); g.fillStyle=s; g.fillRect(0,0,128,128); g.globalAlpha=.30; g.fillStyle='#fff2d8'; g.beginPath(); g.ellipse(64,64,62,1.1,0,0,7); g.fill();
    const by={}; for(const l of lamps) (by[l[3]]||(by[l[3]]=[])).push(l[0],l[1]-.08,l[2]); for(const z in by){ const pg=new THREE.BufferGeometry(); pg.setAttribute('position',new THREE.Float32BufferAttribute(by[z],3)); const o=new THREE.Points(pg,new THREE.PointsMaterial({map:new THREE.CanvasTexture(c),size:+z,sizeAttenuation:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false})); o.frustumCulled=false; o.renderOrder=4; o.layers.set(L_MAIN); root.add(o); } }
}

// ---------- round the court ----------
function arenaBuild(scene){
  crowdInit(scene);   // steps and the people at the court (crowd.js)
  const lm=new THREE.MeshBasicMaterial({color:0xfff6e0}), glow=[], L=[], lamp=(w,d,x,y,z)=>{ L.push(hoopBox(w,.12,d,x,y,z)); glow.push([x,y,z,w>1?4.2:3]); };   // lamps: rows over the court and long trusses over the stands. The floor shows them (gfx.js), so both must know where they are
  for(let i=-1;i<=1;i++) for(let j=0;j<5;j++) if(i||j<1) lamp(1.5,.5,i*5.5,15,j*7);   // none in the middle: the big screen hangs there
  for(const s of [-1,1]) for(let j=0;j<9;j++){ lamp(.55,1.1,s*17.5,12.6,j*4.6-4.4); lamp(.4,.8,s*20.4,14.4,j*4.6-2.1); }
  for(const z of [-10.6,38.6]) for(let i=-3;i<=3;i++) lamp(1.1,.55,i*4.4,12.6,z);
  scene.add(new THREE.Mesh(hoopMerge(L),lm));
  const t1=movingTex(boardArt), t2=movingTex(ribbonArt), m1=showMat({map:t1},1.2,1), m2=showMat({map:t2},1.15), body=std('#0d0e13',.62,.1), F=[], S=[];
  // a display w long and h high on a dark case, face towards ry; k: how much of the picture one metre holds
  const board=(w,h,x,y,z,ry,at)=>{ const p=new THREE.PlaneGeometry(w-.10,h-.13), u=p.attributes.uv; for(let i=0;i<u.count;i++) u.setX(i,at+u.getX(i)*(w-.1)/14.4*(.77/(h-.13))); p.translate(0,y+.01,.095); const c=hoopBox(w,h,.15,0,y,0), r=hoopPad(w+.02,.07,.19,.03,0,y+h/2,0,.022,1,2); const J=[]; for(let q=-Math.floor(w/2/1.6);q<=w/2/1.6;q++){ const X=q*1.6; if(Math.abs(X)>w/2-.12) continue; J.push([hoopPad(.05,.082,.202,.012,X,y+h/2,0,.008,1,2),F],[hoopBox(.012,.06,.012,X,y-h/2+.032,.077),F]); }   // clips over the rail, one for each cabinet of the display
    for(const [g,l] of [[p,S],[c,F],[r,F],...J]){ g.rotateY(ry); g.translate(x,0,z); l.push(g); } };
  for(const [z,ry] of [[-2.75,0],[30.75,Math.PI]]) for(const x of [-4.92,4.92]) board(8.15,.9,x,.45,z,ry,(x<0)===(z<14)?0:.5);   // left and right of the stand
  board(26,.9,9.6,.45,14,-Math.PI/2,0);   // in front of the near seats
  const add=(g,m)=>{ const o=new THREE.Mesh(g,m); o.name='boards'; scene.add(o); GFX.mid.push(o); return o; }; add(hoopMerge(S),m1); add(hoopMerge(F),body);
  { const p=new THREE.PlaneGeometry(30,.70), u=p.attributes.uv; for(let i=0;i<u.count;i++) u.setX(i,u.getX(i)*30/22.4); p.rotateY(Math.PI/2); p.translate(-BOWL.X-BOWL.d+.43+.03,.58,14); add(p,m2); }   // along the front of the far stands
  stageBuild(scene); hallBuild(CROWD.root,glow,t2); const tb=new THREE.Mesh(hoopBox(.6,.68,6.9,-8.98,.36,14),std('#0b0c10',.9)); tb.castShadow=true; scene.add(tb); courtBuild(showMat({map:t1},1.1,1));   // scorer's table and benches (crowd.js)
  renderer.domElement.addEventListener('webglcontextrestored',()=>setTimeout(fanAgain,50));
}

// ---------- the scoreboard over mid-court ----------
let boardLedMat=null; const CUBE={c:null,t:null,key:'',g:null};
function cubeArt(){   // one side: the two teams, the score, the clock
  const g=CUBE.c.getContext('2d'), W=768, H=384, live=game.mode==='game'; if(live&&STAGE.card&&!CLIP.on){ stageCard(g,W,H); return; } g.fillStyle='#07080c'; g.fillRect(0,0,W,H);
  const half=(x,a,b,T,sign,s,lead)=>{ const q=g.createLinearGradient(0,0,0,H); q.addColorStop(0,a); q.addColorStop(1,b); g.fillStyle=q; g.fillRect(x,0,232,H); g.fillStyle='rgba(255,255,255,.05)'; for(let i=0;i<5;i++){ g.beginPath(); g.moveTo(x+i*60,0); g.lineTo(x+i*60+24,0); g.lineTo(x+i*60-60,H); g.lineTo(x+i*60-84,H); g.fill(); } g.save(); g.beginPath(); g.rect(x,0,232,H); g.clip(); sign(g,x+116,78,118); g.restore(); if(live){ fitText(g,String(s),x+26,162,180,138,{wide:1.1}); } fitText(g,T.name,x+66,326,100,36,{han:1,col:'#f2e6cf'}); if(lead){ g.fillStyle='#e8b54a'; g.fillRect(x,H-8,232,8); } };
  const [a,b]=live?game.score:[0,0]; half(0,'#a01a2b','#4c0a14',TEAMS[0],flameSign,a,a>b); half(W-232,'#1c55b8','#08204d',TEAMS[1],wolfSign,b,b>a);
  if(live){ fitText(g,game.full?(game.quarter>4?'OT':'第'+game.quarter+'节'):'3 V 3',320,30,128,34,{col:'#c9ccd6'}); fitText(g,game.full?fmtClock(game.gameClock):String(Math.ceil(game.shotClock)),262,92,244,100,{col:'#ffffff',wide:1.1}); if(game.full){ const s=Math.ceil(game.shotClock); g.strokeStyle='#3a3d49'; g.lineWidth=3; g.strokeRect(318,226,132,92); fitText(g,String(s),334,240,100,64,{col:s<=5?'#ff4030':'#ffb02e'}); } fitText(g,'COURTSIDE',300,340,168,22,{col:'#8d919e',wide:1.8}); }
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
  const inn=new THREE.CylinderGeometry(3.92,3.92,.66,40,1,true); inn.scale(-1,1,1); inn.translate(0,-2.55,0); B.push(inn); for(const x of [-2.6,0,2.6]) for(const z of [-2.6,0,2.6]) G.push(hoopBox(.5,.04,.5,x,-1.83,z)); for(const r of [1.05,1.75]){ const q=new THREE.TorusGeometry(r,.05,4,40); q.rotateX(Math.PI/2); q.translate(0,-1.84,0); G.push(q); } for(let i=0;i<8;i++){ const q=hoopBox(.07,.03,.95,0,-1.84,2.45); q.rotateY((i+.5)*Math.PI/4); G.push(q); }
  put(hoopMerge(D),new THREE.MeshStandardMaterial({color:new THREE.Color('#0d0f14').convertSRGBToLinear(),roughness:.8,envMapIntensity:.25,side:THREE.DoubleSide})); put(hoopMerge(S),clipMat(glowMat({map:CUBE.t},1.05))); put(hoopMerge(B),glowMat({map:t},1.0)); put(hoopMerge(G),glowMat({},1).clone()).material.color.setRGB(.55,.80,1.15);
  jg.traverse(o=>{ if(o.isMesh) o.name='scoreboard'; });
  boardLedMat=new THREE.MeshBasicMaterial({color:0x1c1f27});   // the strip round the glass: red when the shot clock is out
  const bw=BOARD.x1-BOARD.x0, by=(BOARD.y0+BOARD.y1)/2, bh=BOARD.y1-BOARD.y0; for(const H of HOOPM) H.boardGroup.add(new THREE.Mesh(hoopMerge([hoopBox(bw+.02,.022,.04,0,BOARD.y1+.005,BOARD.z-.015),hoopBox(.022,bh,.04,BOARD.x0-.005,by,BOARD.z-.015),hoopBox(.022,bh,.04,BOARD.x1+.005,by,BOARD.z-.015)]),boardLedMat));
}
const _cube={f:null,m:null,s:null};
function cubeUpdate(){ showUpdate(); hallDim();
  if(!CUBE.g) return; GFX.U.uFloorT.value=performance.now()/1000%3600; if(!_cube.f){ _cube.f=new THREE.Frustum(); _cube.m=new THREE.Matrix4(); _cube.s=new THREE.Sphere(new THREE.Vector3(0,14.6,14),8); }
  const red=game.mode==='game'&&(game.shotClock<=.05||game.over&&game.dead>0); boardLedMat.color.set(red?0xff1a10:0x1c1f27);
  camera3.updateMatrixWorld(); if(!_cube.f.setFromProjectionMatrix(_cube.m.multiplyMatrices(camera3.projectionMatrix,camera3.matrixWorldInverse)).intersectsSphere(_cube.s)) return;   // painted only while somebody can see it
  const key=game.mode==='game'?game.score.join(':')+'|'+Math.ceil(game.shotClock)+'|'+(game.full?Math.ceil(game.gameClock)+'q'+game.quarter:'')+'|'+STAGE.cardN+CLIP.on:'p'+CLIP.on; if(key!==CUBE.key){ CUBE.key=key; cubeArt(); }
}

// ---------- what is painted on the floor ----------
function markTex(){   // left half: the emblem in the centre circle; right half, from the top: the words behind the baskets, along the sides. R white, G gold
  const c=document.createElement('canvas'); c.width=2048; c.height=1024; const g=c.getContext('2d'); g.fillStyle='#000'; g.fillRect(0,0,2048,1024);
  const flame=(k,col)=>{ g.save(); g.translate(512,520); g.scale(k,k); flamePath(g); g.fillStyle=col; g.fill(); g.restore(); };
  flame(1.12,'#f00'); flame(1.0,'#000'); flame(.93,'#0f0'); g.save(); g.translate(512,628); g.scale(.46,.52); g.translate(-512,-520); flame(1,'#000'); g.restore(); fitText(g,'C3',425,588,174,116,{col:'#f00',wide:1.6});
  const w=(t,x,y,W,h,o)=>{ fitText(g,t,x,y,W,h,Object.assign({line:'#0f0',lw:15,col:'#f00',wide:1.7},o)); };
  w('BLAZE',1052,62,560,250,{slant:.14}); w('赤焰',1660,84,340,206,{han:1}); g.fillStyle='#0f0'; g.fillRect(1060,340,930,10);
  w('赤焰',1060,470,230,170,{han:1,lw:9}); w('COURTSIDE',1330,484,660,142,{lw:9});
  const t=new THREE.CanvasTexture(c); t.anisotropy=8; return t;
}
// The colours of the floor at p (metres; q: the same point seen from the nearer end line): wood, paint, words, lines. gfx.js adds light and reflections. It leaves for them:
// tilt (how the board lies), outer (1 beside the hardwood), w (white line).
const COURT_GLSL=()=>`
  vec2 p=vWP.xz; vec2 q=vec2(p.x,14.-abs(p.y-14.)); float ax=abs(q.x); const float LW=.0254;
  vec4 wd=texture2D(tWood,p/vec2(2.304,4.608)); vec3 wood=pow(wd.rgb,vec3(2.2)); float grain=dot(wood,vec3(.333))/.42, big=texture2D(tWoodS,p/vec2(17.,41.)+.31).g, tilt=wd.a-.5;
  wood=pow(wood,vec3(1.08,1.16,1.27))*(.80+.42*big)*(1.+.20*tilt);   // oiled maple: warm, and no two boards alike
  float rim=length(q-vec2(0.,1.6)), three=(q.y<${CORNER_Z.toFixed(4)})?ax-${CORNER_X.toFixed(3)}:rim-${THREE_R.toFixed(3)}, inArc=inside(three);
  float lane=inside(boxd(q,vec2(0.,2.895),vec2(2.44,2.895))), mid=length(p-vec2(0.,14.)), apron=1.-inside(boxd(p,vec2(0.,14.),vec2(7.5,14.))), outer=1.-inside(boxd(p,vec2(0.,14.),vec2(9.,16.2)));
  vec3 al=wood*mix(vec3(.80,.70,.61),vec3(1.),inArc);
  // a very large emblem, stained into the wood round mid-court
  vec2 bu=vec2(-(p.y-14.),-p.x)/12.4+vec2(.5,.49); vec2 gx=dFdx(p),gy=dFdy(p);
  if(inArc<1.&&max(abs(bu.x-.5),abs(bu.y-.5))<.49){ vec2 b=textureLod(tMark,vec2(bu.x*.5,bu.y),max(0.,6.37+.25*log2(dot(gx,gx)*dot(gy,gy)))).rg; al*=mix(vec3(1.),vec3(.70,.60,.53),max(b.r*.55,b.g)*(1.-inArc)); }
  // paint: the lane grows darker towards the free-throw line and carries slanted bands
  float band=smoothstep(.0,.06,abs(fract((p.x+q.y)*.55)-.5)-.25); vec3 paint=cLane*(.70+.32*grain)*mix(1.12,.74,smoothstep(0.,5.8,q.y))*mix(1.,.86,band*lane);
  al=mix(al,paint,max(lane,inside(mid-1.83))*.95); al=mix(al,cApron*(.70+.32*grain),apron*.96); al=mix(al,vec3(.022,.026,.038)*(.7+.6*grain),outer);
  float rail=boxd(p,vec2(0.,14.),vec2(9.,16.2)); al=mix(al,vec3(.60,.40,.13),.8*lane*ln(abs(boxd(q,vec2(0.,2.895),vec2(2.30,2.755))),.011));
  // emblem and words
  vec2 lu=vec2(-(p.y-14.)/3.66*.92,-p.x/3.66*.92)+.5, lg=vec2(0.);
  if(mid<1.80) lg=textureGrad(tMark,vec2(lu.x*.5,lu.y),vec2(-gx.y,-gx.x)*vec2(.1257,.2514),vec2(-gy.y,-gy.x)*vec2(.1257,.2514)).rg;
  else if(apron>.5&&outer<.5){ float e=14.-abs(p.y-14.);
    if(e<0.){ float sg=p.y<14.?1.:-1.; vec2 t=vec2(.5+sg*p.x/8.4,.5+(-1.1-e)/2.0); if(all(greaterThan(t,vec2(0.)))&&all(lessThan(t,vec2(1.)))) lg=textureGrad(tMark,vec2(.5+t.x*.5,.62+t.y*.38),gx*vec2(.0595,.19),gy*vec2(.0595,.19)).rg; }
    else { float sg=p.x>0.?-1.:1.; vec2 t=vec2(.5+sg*(14.-p.y)/7.2,.5+(abs(p.x)-8.25)/1.4); if(all(greaterThan(t,vec2(0.)))&&all(lessThan(t,vec2(1.)))) lg=textureGrad(tMark,vec2(.5+t.x*.5,.32+t.y*.28),gx.yx*vec2(.0694,.20),gy.yx*vec2(.0694,.20)).rg; } }
  al=mix(al,vec3(.66,.43,.13),smoothstep(.3,.7,lg.g)); al=mix(al,vec3(.80),smoothstep(.3,.7,lg.r));
  // lines
  float w=ln(abs(boxd(p,vec2(0.,14.),vec2(7.5-LW,14.-LW))),LW); w=max(w,ln(abs(p.y-14.),LW)*(1.-apron)); w=max(w,ln(abs(mid-1.83),LW)); w=max(w,ln(abs(mid-.61),LW));
  w=max(w,ln(abs(boxd(q,vec2(0.,2.895),vec2(2.44,2.895))),LW)*step(0.,q.y)); vec2 f=q-vec2(0.,5.79); float fr=ln(abs(length(f)-1.83),LW); w=max(w,fr*(f.y>0.?1.:step(.5,fract(atan(f.x,-f.y)*2.3873))));
  w=max(w,ln(abs(rim-1.22),LW)*step(1.6,q.y)); w=max(w,ln(abs(ax-1.22),LW)*step(1.22,q.y)*step(q.y,1.6));
  w=max(w,ln(abs(three),LW)*step(0.,q.y)*step(q.y,13.)); float hz=min(min(abs(q.y-2.1),abs(q.y-3.)),min(abs(q.y-3.9),abs(q.y-4.8))); w=max(w,ln(hz,LW)*step(abs(ax-2.56),.12));
  w=max(w,ln(abs(q.y-8.53),LW)*step(6.6,ax)*step(ax,7.5));   // coach's box
  al=mix(al,vec3(.86,.86,.84),w*.96*step(ax,7.51));
  diffuseColor.rgb=al*uFloor*(1.-.45*smoothstep(7.4,11.,max(ax,-q.y+7.4)));`;

// ---------- phones and cameras in the stands: short flashes, more of them when the hall is loud ----------
function flashBuild(){
  const P=[], R=Math.random, put=(x,y,z,ry)=>P.push(x+Math.sin(ry)*.3,y+1.15,z+Math.cos(ry)*.3,R()); bowlSeats((x,y,z,ry)=>{ if(R()<.06) put(x,y,z,ry); }); for(const T of TIERS) tierSeats(T,(x,y,z,ry)=>{ if(R()<.08) put(x,y,z,ry); });
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P.filter((_,i)=>i%4<3),3)); g.setAttribute('k',new THREE.Float32BufferAttribute(P.filter((_,i)=>i%4===3),1));
  const m=new THREE.ShaderMaterial({uniforms:{uTime:FANS.U.uTime,uLevel:FANS.U.uLevel},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false,
    vertexShader:`attribute float k; uniform float uTime,uLevel; varying float v; void main(){ float t=uTime*.55+k*97., n=floor(t), h=fract(sin(n*12.9898+k*78.233)*43758.5453); v=step(1.-.05-.10*min(uLevel,2.),h)*exp(-fract(t)*14.); v=max(v,step(.80,k)*.30); vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=v>.01?projectionMatrix*p:vec4(2.,2.,2.,1.); gl_PointSize=clamp((90.+170.*step(.35,v))/-p.z,1.5,16.); }`,
    fragmentShader:`varying float v; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vec3(.82,.91,1.)*v*pow(max(0.,1.-d),2.),1.); }`});
  const o=new THREE.Points(g,m); o.name='fans'; o.frustumCulled=false; o.layers.set(L_STANDS); o.visible=CROWD.on; CROWD.root.add(o); FANS.mesh.push(o);
}
// a line of light let into the floor all round the court, with a brighter pulse that runs along it
const COURT_GLOW=`
  { float e=abs(rail), run=p.x*(p.y>14.?1.:-1.)+p.y*(p.x>0.?-1.:1.), pulse=pow(.5+.5*sin(run*.28+uFloorT*1.6),6.); totalEmissiveRadiance+=vec3(.36,.62,1.)*(ln(e,.035)*(.75+.8*pulse)+.075*exp(-e*4.5)*(.7+.9*pulse)); }`;
