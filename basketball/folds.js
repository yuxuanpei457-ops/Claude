// The folds of the uniforms. For a good hundred postures taken from play the cloth of one player was left to settle around his bent body (tools/human/folds). What it did there, how far it stands
// off or sinks in, is kept as one small grey picture per posture, laid out like the uniform. In the game every part of a uniform (a trouser leg, the waist, a shoulder) looks for the four postures
// nearest to its own, also in the mirror, and mixes them. The mixture is drawn thirty times a second, one tile for each player, and there it moves the cloth and turns its light.
'use strict';
const FOLD={ready:false,on:true,K:4,COLS:4,ROWS:3,U:{tFd:{value:null},uFdOn:{value:0}}};
const FOLD_Z=[[3,-1],[4,-1],[0,-1],[1,0],[2,0]];   // left leg, right leg, waist, left shoulder, right shoulder: which joint counts, and whether the waist counts as well. Joints: chest on hips, left and right arm on the chest, left and right leg on the hips
function foldLoad(){   // without it the uniforms keep the plain creases that are painted on them
  const t=humTex('folds.jpg',{linear:true,noMip:true,aniso:1}); t.format=THREE.LuminanceFormat;
  return Promise.all([humGet('folds'),t.ready]).then(([F])=>{ const M=F.meta, q=F.num('q'), n=M.n, E=new Float32Array(2*n*45), sw=[0,2,1,4,3];
    for(let i=0;i<n;i++) for(let j=0;j<5;j++){ const o=(i*5+j)*4, m=(i*5+sw[j])*4; foldMat(q[o],q[o+1],q[o+2],q[o+3],E,(i*2*5+j)*9,1); foldMat(q[m],-q[m+1],-q[m+2],q[m+3],E,((i*2+1)*5+j)*9,1); }   // every posture, and after it the same in the mirror
    Object.assign(FOLD,{M,E,n2:2*n,t,ready:true}); }).catch(e=>console.warn('no folds',e));
}
function foldMat(x,y,z,w,o,i,k){   // a rotation as a matrix, so that distances are simple; k: how far o goes towards it
  const l=Math.SQRT1_2*2/(x*x+y*y+z*z+w*w||1), d=Math.SQRT1_2, s=(j,v)=>{ o[i+j]+=(v-o[i+j])*k; };
  s(0,d-l*(y*y+z*z)); s(1,l*(x*y-z*w)); s(2,l*(x*z+y*w)); s(3,l*(x*y+z*w)); s(4,d-l*(x*x+z*z)); s(5,l*(y*z-x*w)); s(6,l*(x*z-y*w)); s(7,l*(y*z+x*w)); s(8,d-l*(x*x+y*y));
}
function foldRel(a,b,o,i,k){   // b as seen from a
  const x=a.w*b.x-a.x*b.w-a.y*b.z+a.z*b.y, y=a.w*b.y+a.x*b.z-a.y*b.w-a.z*b.x, z=a.w*b.z-a.x*b.y+a.y*b.x-a.z*b.w, w=a.w*b.w+a.x*b.x+a.y*b.y+a.z*b.z; foldMat(x,y,z,w,o,i,k);
}
// The uniform of one character, made ready when it is loaded. Front and back are two pieces: where they are sewn together both have to move alike, so both look at both places (aFold). And the end of
// the jersey that is tucked in hangs on the waistband, a good way down: otherwise one looks through a gap into the man when he bends to the side.
function foldGeo(g){
  const pos=g.attributes.position, uv=g.attributes.uv, nor=g.attributes.normal, p=pos.array, n=pos.count, ix=g.index.array, S=HUM.S.meta, ay=S.atlas[1], jy=S.box.jf[1]-.055, k=uv.normalized?1/65535:1, X=i=>uv.array[i*2]*k, Y=i=>uv.array[i*2+1]*k;
  const at=new Map(), first=new Int32Array(n), f=new Float32Array(n*4), I=v=>Math.round(v*3e4)+33000;
  for(let i=0;i<n;i++){ const q=(I(p[i*3])*66001+I(p[i*3+1]))*66001+I(p[i*3+2]), l=at.get(q); if(l) l.push(i); else at.set(q,[i]); first[i]=l?l[0]:i; }
  for(const l of at.values()){ const a=l[0], b=l.length>1?l[1]:a; let x=0,y=0,z=0; for(const i of l){ f[i*4]=X(a); f[i*4+1]=Y(a); f[i*4+2]=X(b); f[i*4+3]=Y(b); x+=nor.getX(i); y+=nor.getY(i); z+=nor.getZ(i); } if(l.length>1){ const d=127/(Math.hypot(x,y,z)||1); for(const i of l) nor.setXYZ(i,Math.round(x*d),Math.round(y*d),Math.round(z*d)); } }   // stored as whole numbers up to 127
  g.setAttribute('aFold',new THREE.BufferAttribute(f,4));
  const low=i=>Y(i)*ay>jy&&Y(i)*ay<jy+.075, edge=new Map(), end=new Set(), band=[], si=g.attributes.skinIndex.array, sw=g.attributes.skinWeight.array;
  for(let t=0;t<ix.length;t+=3) for(let j=0;j<3;j++){ const a=ix[t+j], b=ix[t+(j+1)%3]; if(low(a)&&low(b)){ const c=first[a], d=first[b], q=Math.min(c,d)*65536+Math.max(c,d); edge.set(q,(edge.get(q)||0)+1); } }
  for(const [q,c] of edge) if(c===1){ end.add(Math.floor(q/65536)); end.add(q%65536); }
  let top=-9; for(let i=0;i<n;i++) if(Y(i)*ay<jy) top=Math.max(top,p[i*3+1]); for(let i=0;i<n;i++) if(Y(i)*ay<jy&&p[i*3+1]>top-.012) band.push(i);
  const old=p.slice(); for(let i=0;i<n;i++){ if(!low(i)||!end.has(first[i])||old[i*3+1]>top+.004) continue; const c=first[i]; let b=-1, m=1e9; for(const j of band){ const d=(old[j*3]-old[c*3])**2+(old[j*3+2]-old[c*3+2])**2; if(d<m){ m=d; b=j; } } if(b<0) continue;
    p[i*3]=old[b*3]-nor.getX(b)/127*.003; p[i*3+1]=top-.015; p[i*3+2]=old[b*3+2]-nor.getZ(b)/127*.003; for(let q=0;q<4;q++){ si[i*4+q]=si[b*4+q]; sw[i*4+q]=sw[b*4+q]; } }
}
const _fd={d:null,b:new Int32Array(8),v:new Float32Array(8)};
function foldPick(f,a,o){   // f: the five joints of a player; a, from o: for every part four postures and their shares
  const E=FOLD.E, N=FOLD.n2, K=FOLD.K, {b,v}=_fd, D=_fd.d&&_fd.d.length===N*5?_fd.d:(_fd.d=new Float32Array(N*5));
  for(let e=0,p=0;e<N;e++) for(let j=0;j<5;j++,p+=9){ let s=0; for(let i=0;i<9;i++){ const q=f[j*9+i]-E[p+i]; s+=q*q; } D[e*5+j]=s; }
  for(let z=0;z<5;z++){ const [j,j2]=FOLD_Z[z]; for(let i=0;i<=K;i++) v[i]=1e9;
    for(let e=0;e<N;e++){ const s=D[e*5+j]+(j2<0?0:.49*D[e*5+j2]); if(s>=v[K]) continue; let i=K; while(i>0&&v[i-1]>s){ v[i]=v[i-1]; b[i]=b[i-1]; i--; } v[i]=s; b[i]=e; }
    const far=Math.sqrt(v[K])+1e-5; let sum=0; for(let i=0;i<K;i++) sum+=v[i]=Math.max(1e-4,1-Math.sqrt(v[i])/far); for(let i=0;i<K;i++){ a[o+z*8+i*2]=b[i]; a[o+z*8+i*2+1]=v[i]/sum; } }   // the fifth nearest has no share: a posture comes in and goes out without a jump
}
function foldInit(rn){
  const M=FOLD.M, W=M.w, H=M.h, C=FOLD.COLS, R=FOLD.ROWS, f=v=>Number(v).toFixed(6), S=HUM.S.meta, ax=S.atlas[0], ay=S.atlas[1], ys=Math.round((S.box.jf[1]-.055)/ay*H);
  const g=new THREE.InstancedBufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,1,0,0,1,1,0,0,1,0],3)); g.setIndex([0,1,2,0,2,3]); FOLD.a=new Float32Array(C*R*44); const b=FOLD.buf=new THREE.InstancedInterleavedBuffer(FOLD.a,44,1); b.setUsage(THREE.DynamicDrawUsage);
  for(let i=0;i<10;i++) g.setAttribute('e'+i,new THREE.InterleavedBufferAttribute(b,4,i*4)); g.setAttribute('tile',new THREE.InterleavedBufferAttribute(b,4,40));
  const two='varying vec2 vU;', mk=o=>new THREE.ShaderMaterial(Object.assign({depthTest:false,depthWrite:false,toneMapped:false,blending:THREE.NoBlending,side:THREE.DoubleSide},o));
  const mix_=mk({uniforms:{tEx:{value:FOLD.t},tOld:{value:null}},vertexShader:`attribute vec4 e0,e1,e2,e3,e4,e5,e6,e7,e8,e9,tile; varying vec4 vE[10]; varying vec3 vT; ${two}
    void main(){ vU=position.xy; vT=vec3((tile.xy+position.xy)/vec2(${f(C)},${f(R)}),tile.z); vE[0]=e0; vE[1]=e1; vE[2]=e2; vE[3]=e3; vE[4]=e4; vE[5]=e5; vE[6]=e6; vE[7]=e7; vE[8]=e8; vE[9]=e9; gl_Position=vec4(vT.xy*2.-1.,0.,1.); }`,
    fragmentShader:`varying vec4 vE[10]; varying vec3 vT; ${two} uniform sampler2D tEx,tOld;
    float ex(vec2 u,float e){ e=floor(e+.5); float i=floor(e*.5+.25), side=step(.5,u.x); if(e-2.*i>.5) u.x=.5+side-u.x; u.x=clamp(u.x,side*.5+${f(.5/W)},side*.5+.5-${f(.5/W)}); u.y=clamp(u.y,${f(.5/H)},1.-${f(.5/H)});
      float c=mod(i,${f(M.cols)}), r=floor((i+.5)/${f(M.cols)}), s=(texture2D(tEx,vec2((c+u.x)/${f(M.cols)},1.-(r+1.-u.y)/${f(M.rows)})).r*255.-127.5)/127.; return s*(.35+.65*abs(s))*${f(M.scale)}; }
    float four(vec4 a,vec4 b){ return ex(vU,a.x)*a.y+ex(vU,a.z)*a.w+ex(vU,b.x)*b.y+ex(vU,b.z)*b.w; }
    void main(){ float back=step(.5,vU.x), x=(vU.x-.25-.5*back)*${f(ax)}*(1.-2.*back), y=vU.y*${f(ay)}, h;   // x: towards his left
      if(vU.y<${f(ys/H)}){ float l=smoothstep(-.035,.035,x); h=l>.001?four(vE[0],vE[1])*l:0.; if(l<.999) h+=four(vE[2],vE[3])*(1.-l); }
      else { float up=smoothstep(.10,.32,y-${f(S.box.jf[1])}), l=smoothstep(-.10,.10,x); h=up<.999?four(vE[4],vE[5])*(1.-up):0.; if(up>.001){ if(l>.001) h+=four(vE[6],vE[7])*up*l; if(l<.999) h+=four(vE[8],vE[9])*up*(1.-l); } }
      vec2 o=texture2D(tOld,vT.xy).rg; h=mix((o.r*65280.+o.g*255.)/65535.*.09-.045,h,vT.z); float v=floor(clamp(h/.09+.5,0.,1.)*65535.+.5), a=floor(v/256.); gl_FragColor=vec4(a/255.,(v-a*256.)/255.,0.,1.); }`});
  const look=mk({uniforms:{t:{value:null}},vertexShader:`${two} void main(){ vU=position.xy; gl_Position=vec4(position.xy*2.-1.,0.,1.); }`,
    fragmentShader:`${two} uniform sampler2D t; const vec2 S=vec2(${f(W*C)},${f(H*R)}), T=vec2(${f(W)},${f(H)}); vec2 lo,hi,p; float A(float x,float y){ vec2 v=texture2D(t,(clamp(p+vec2(x,y),lo,hi)+.5)/S).rg; return (v.r*65280.+v.g*255.)/65535.*.09-.045; }
    void main(){ p=floor(vU*S); vec2 o=floor(p/T)*T, q=p-o; bool b=q.x>=${f(W/2)}, j=q.y>=${f(ys)}; lo=o+vec2(b?${f(W/2)}:0.,j?${f(ys)}:0.); hi=o+vec2(b?${f(W-1)}:${f(W/2-1)},j?${f(H-1)}:${f(ys-1)});
      float c=A(0.,0.),l=A(-1.,0.),r=A(1.,0.),d=A(0.,-1.),u=A(0.,1.),ld=A(-1.,-1.),rd=A(1.,-1.),lu=A(-1.,1.),ru=A(1.,1.); vec2 g=vec2(2.*(r-l)+(rd-ld)+(ru-lu),2.*(u-d)+(lu-ld)+(ru-rd))/8./vec2(${f(ax/W)},${f(ay/H)});
      float s=(4.*c+2.*(l+r+d+u)+ld+rd+lu+ru)/16., w=(A(-3.,0.)+A(3.,0.)+A(0.,-3.)+A(0.,3.)+A(-2.,-2.)+A(2.,-2.)+A(-2.,2.)+A(2.,2.))/8.;
      vec2 m=(q+.5)*vec2(${f(ax/W)},${f(ay/H)}); m.x=min(abs(m.x-${f(S.box.sf[0])}),abs(m.x-${f(S.box.sb[0])})); float k=j?smoothstep(.0,.05,m.y-${f(S.box.jf[1])}):mix(.3,1.,smoothstep(.025,.10,length(vec2(m.x*1.4,m.y-.262))));   // not where the jersey is rolled over the waistband, and little where the trouser legs part: neighbours in the picture are not neighbours on the body there
      gl_FragColor=vec4(.5+s*k/.09,.5+g.x*k/3.,.5+g.y*k/3.,.5+(s-w)*k/.024); }`});
  const one=(m,g)=>{ const s=new THREE.Scene(), o=new THREE.Mesh(g,m); o.frustumCulled=false; s.add(o); return s; }, rt=near=>{ const r=new THREE.WebGLRenderTarget(W*C,H*R,{minFilter:near?THREE.NearestFilter:THREE.LinearFilter,magFilter:near?THREE.NearestFilter:THREE.LinearFilter,format:THREE.RGBAFormat,depthBuffer:false,stencilBuffer:false}); r.texture.generateMipmaps=false; return r; };
  const q=new THREE.BufferGeometry(); q.setAttribute('position',g.attributes.position); q.setIndex(g.index); FOLD.geo=g; FOLD.s0=one(mix_,g); FOLD.s1=one(look,q); FOLD.r=[rt(true),rt(true)]; FOLD.r1=rt(false); FOLD.uo=mix_.uniforms.tOld; FOLD.ul=look.uniforms.t; FOLD.i=0; FOLD.slot=Array(C*R).fill(null); FOLD.cam=new THREE.Camera(); FOLD.U.tFd.value=FOLD.r1.texture;
}
function foldRender(rn){   // before anybody is drawn
  if(!FOLD.ready||!FOLD.on||!GFX.T.folds){ FOLD.U.uFdOn.value=0; return; }   // the two lightest pictures do without
  if(!FOLD.geo) foldInit(rn); const a=FOLD.a, C=FOLD.COLS, S=FOLD.slot; let n=0; for(let i=0;i<S.length;i++) if(S[i]&&(!S[i].g.parent||!S[i].g.visible)) S[i]=null;   // twelve places: whoever is not seen gives his up
  if(FOLD.U.uFdOn.value>0){ let t=0; for(const R of SOFT.rigs) if(R.meshes&&R.meshes.kit&&R.g.visible&&R.g.parent) t=Math.max(t,S.includes(R)?R.foldT||0:9); if(t<.027) return; }   // cloth is slow: thirty times a second is enough
  for(const R of SOFT.rigs){ const K=R.meshes&&R.meshes.kit; if(!K||!R.g.visible||!R.g.parent) continue; let s=S.indexOf(R), t=R.foldT||0; R.foldT=0; if(s<0){ s=S.indexOf(null); if(s<0) continue; S[s]=R; t=9; K.material.userData.tile.set((s%C)/C,((s/C)|0)/FOLD.ROWS,1/C,1/FOLD.ROWS); }
    const q=R.q66, f=R.fold||(R.fold=new Float32Array(45)), e=1-Math.exp(-t/.02), o=n++*44; foldRel(q[0],q[5],f,0,e); foldRel(q[5],q[13],f,9,e); foldRel(q[5],q[35],f,18,e); foldRel(q[0],q[55],f,27,e); foldRel(q[0],q[61],f,36,e);
    if(!R.foldA||t>1||(FOLD.i+s)%2===0){ foldPick(f,a,o); (R.foldA||(R.foldA=new Float32Array(40))).set(a.subarray(o,o+40)); } else a.set(R.foldA,o); a[o+40]=s%C; a[o+41]=(s/C)|0; a[o+42]=1-Math.exp(-t/.065); }   // every second time is soon enough to look for other postures. Cloth needs a moment to follow, and a fold does not vanish at once
  if(!n) return; const j=(FOLD.i=(FOLD.i+1)%6)&1, A=FOLD.r[j]; FOLD.uo.value=FOLD.r[j^1].texture; FOLD.ul.value=A.texture; FOLD.geo.instanceCount=n; FOLD.buf.needsUpdate=true; rn.setRenderTarget(A); rn.render(FOLD.s0,FOLD.cam); rn.setRenderTarget(FOLD.r1); rn.render(FOLD.s1,FOLD.cam); FOLD.U.uFdOn.value=1;
}
