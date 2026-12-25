// Everybody who sits at the court, as he is seen in the game. From close by these men are as real as the players (subMake in crowd.js), but twenty-six of them with up to ten meshes each are too much for every picture of a
// game. So each of them is photographed once, standing like a cross: from in front and from behind, his head from four sides, his arms and shoes by themselves. The photographs are laid onto the lightest of his own lists of
// triangles, and that, one small mesh with one small picture, sits down and moves with the skeleton of the spectators. A whole bench is drawn in one go.
'use strict';
const SIT={w:256,h:320,cols:8,rows:5,n:0,men:new Map(),crews:[],at:null,tmp:null,cam:null,copy:null,layer:5,edge:3,fit:1.70,cell:[.018,.0042,.012,.012,.013,.013],loose:.0105,
  limbs:[[0,1,.15,0],[1,3,.145,0],[3,4,.10,0],[5,5,.105,.09],[14,15,.085,0],[15,16,.055,0],[18,19,.085,0],[19,20,.055,0],[7,8,.05,0],[8,9,.042,0],[11,12,.05,0],[12,13,.042,0]],
  joint:[0,0,1,2,3,3,4,4,4,5,6,6,7,7,8,8,...Array(16).fill(9),10,10,11,11,12,12,...Array(16).fill(13),14,14,15,15,16,17,18,18,19,19,20,21],   // the 66 bones of a man -> the 22 joints of the spectators
  part:[0,0,0,0,1,1,0,2,2,2,0,3,3,3,0,0,4,4,0,0,5,5],                 // what belongs to which joint: 0 trunk and legs, 1 head, 2, 3 arms, 4, 5 shoes
  views:[[0,0,92,236,0,[0,.34,.94]],[92,0,92,236,0,[0,.34,-.94]],      // the photographs: place in his picture (x, y, width, height), of which part, seen from where
    [184,0,72,84,1,[0,.15,.99],1.45],[184,84,72,84,1,[0,.50,-.87]],[184,236,72,84,1,[.97,.22,0]],[112,236,72,84,1,[-.97,.22,0]],
    [0,236,112,21,2,[0,.70,.71]],[0,257,112,21,2,[0,-.70,-.71]],[0,278,112,21,3,[0,.70,.71]],[0,299,112,21,3,[0,-.70,-.71]],
    [184,168,36,34,4,[.60,.65,.45]],[220,168,36,34,4,[-.70,.55,-.40]],[184,202,36,34,5,[-.60,.65,.45]],[220,202,36,34,5,[.70,.55,-.40]]].map(([x,y,w,h,part,d,k])=>{ const D=new THREE.Vector3(...d).normalize(), r=new THREE.Vector3(0,1,0).cross(D).normalize(); return {x,y,w,h,part,k,d:D,r,u:D.clone().cross(r)}; })};   // the last number: the face as far as possible from one photograph

// ---------- the light body ----------
function sitSkin(g,L,M,P,N){   // the corners L of a mesh, moved by the bones as they stand
  const p=g.attributes.position.array, A=g.attributes.normal, J=g.attributes.skinIndex.array, S=g.attributes.skinWeight.array, f=S instanceof Uint16Array?1/65535:S instanceof Uint8Array?1/255:1;
  for(let i=0;i<L.length;i++){ const v=L[i], x=p[v*3], y=p[v*3+1], z=p[v*3+2], a=A.getX(v), b=A.getY(v), c=A.getZ(v); let X=0,Y=0,Z=0,U=0,V=0,W=0; for(let e=0;e<4;e++){ const w=S[v*4+e]*f; if(!w) continue; const o=J[v*4+e]*16; X+=w*(M[o]*x+M[o+4]*y+M[o+8]*z+M[o+12]); Y+=w*(M[o+1]*x+M[o+5]*y+M[o+9]*z+M[o+13]); Z+=w*(M[o+2]*x+M[o+6]*y+M[o+10]*z+M[o+14]); U+=w*(M[o]*a+M[o+4]*b+M[o+8]*c); V+=w*(M[o+1]*a+M[o+5]*b+M[o+9]*c); W+=w*(M[o+2]*a+M[o+6]*b+M[o+10]*c); }
    P[i*3]=X; P[i*3+1]=Y; P[i*3+2]=Z; const l=1/(Math.hypot(U,V,W)||1); N[i*3]=U*l; N[i*3+1]=V*l; N[i*3+2]=W*l; }
}
function sitJoints(g,L,W){   // the two joints of the spectators' skeleton that move a corner most, and the share of the first (255: all of it)
  if(!SIT.two){ SIT.two=Array.from({length:BN.MAX},(_,b)=>[SIT.joint[b]??0]); for(const o of BN.list) SIT.two[o.i]=o.kind==='half'?[SIT.joint[o.A[0]],SIT.joint[o.B[0]]]:[SIT.joint[o.a]]; }
  const J=g.attributes.skinIndex.array, S=g.attributes.skinWeight.array, w=new Float32Array(22); for(let i=0;i<L.length;i++){ const v=L[i]*4; w.fill(0); for(let e=0;e<4;e++){ const t=SIT.two[J[v+e]]; for(const j of t) w[j]+=S[v+e]/t.length; }
    let a=0, b=-1; for(let j=1;j<22;j++) if(w[j]>w[a]) a=j; for(let j=0;j<22;j++) if(j!==a&&w[j]>0&&(b<0||w[j]>w[b])) b=j; W[i*4]=a; W[i*4+1]=b<0?a:b; W[i*4+2]=b<0?255:Math.round(255*w[a]/(w[a]+w[b])); W[i*4+3]=0; }
}
function sitPose(R,h,P,Q){ for(const s of [0,1]) humFingers(R,s,'relax',1,0,0); humSolve({h},R,P,Q); return R.sk.boneMatrices; }
function sitParts(R){   // his meshes with their lightest lists. What is painted on a photograph anyway (brows, single hairs, teeth) needs no triangles
  const o=[]; for(const n in R.meshes) if(n!=='mouth'&&n!=='face'&&n!=='strips'){ const g=R.C.geo[n]||R.meshes[n].geometry; o.push(g.lod?g.lod[2]:g); } for(const m of R.g.children) if(m.isSkinnedMesh&&m!==R.cast&&!Object.values(R.meshes).includes(m)) o.push(m.geometry); return o;
}
function sitLift(q,h){   // a towel in few steps lies a little higher, or the shoulders come through; it is lit as one strip, not as two edges
  const t=q.g.userData.thin; if(!t) return; const {P,N,L}=q, k=q.g.userData.ring, m=k.mid, at=new Map(L.map((v,i)=>[v,i])), c=new THREE.Vector3(), n=new THREE.Vector3(); L.map(v=>{ const j=at.get(v-v%k.n+m)*3; return [N[j],N[j+1],N[j+2]]; }).forEach((d,i)=>{ c.fromArray(d); n.fromArray(N,i*3).lerp(c,.8).normalize().toArray(N,i*3); for(let a=0;a<3;a++) P[i*3+a]+=d[a]*k.up*h; });
}
function sitThin(q,h,loose){   // corners that lie closer together than one sees from the stands become one: finest in the face, coarser on the trunk. loose: hair and bands
  const {P,W,i}=q, n=P.length/3, at=new Map(), to=new Int32Array(n), sum=[]; for(let v=0;v<n;v++){ const part=SIT.part[W[v*4]], c=(loose&&part===1?SIT.loose:SIT.cell[part])*h, k=((Math.floor(P[v*3]/c)+500)*1000+Math.floor(P[v*3+1]/c)+500)*1000+Math.floor(P[v*3+2]/c)+500+part*1e9; let j=at.get(k); if(j===undefined){ at.set(k,j=sum.length); sum.push([0,0,0,0,-1,1e9]); } to[v]=j; const s=sum[j]; s[0]+=P[v*3]; s[1]+=P[v*3+1]; s[2]+=P[v*3+2]; s[3]++; }
  for(let v=0;v<n;v++){ const s=sum[to[v]], d=Math.hypot(P[v*3]-s[0]/s[3],P[v*3+1]-s[1]/s[3],P[v*3+2]-s[2]/s[3]); if(d<s[5]){ s[5]=d; s[4]=v; } }
  const o=[], seen=new Set(); for(let t=0;t<i.length;t+=3){ const a=sum[to[i[t]]][4], b=sum[to[i[t+1]]][4], c=sum[to[i[t+2]]][4]; if(a===b||b===c||a===c) continue; const l=Math.min(a,b,c), m=Math.max(a,b,c), k=(l*n+a+b+c-l-m)*n+m; if(seen.has(k)) continue; seen.add(k); o.push(a,b,c); } return o;
}
function sitShade(p,n,w,bp){   // how much of the hall a corner of the seated body sees: the other limbs are in the way, as capsules between the joints
  let o=1; for(const [a,b,r,y] of SIT.limbs){ if(w[0]===a||w[0]===b||w[1]===a&&w[2]<170||w[1]===b&&w[2]<170) continue; const ax=bp[a*3], ay=bp[a*3+1]+y, az=bp[a*3+2], ux=bp[b*3]-ax, uy=bp[b*3+1]+y-ay, uz=bp[b*3+2]-az, l=ux*ux+uy*uy+uz*uz, t=l>1e-6?clamp(((p[0]-ax)*ux+(p[1]-ay)*uy+(p[2]-az)*uz)/l,0,1):0, x=ax+ux*t-p[0], Y=ay+uy*t-p[1], z=az+uz*t-p[2], d=Math.hypot(x,Y,z)||1e-3; o*=1-.85*clamp((x*n[0]+Y*n[1]+z*n[2])/d+.15,0,1)*Math.min(1,r*r/(d*d)); }
  return o*(.80+.20*clamp(n[1]*.8+.5,0,1))*(.72+.28*clamp(p[1]/.42,0,1));
}
function sitBody(R,h){   // -> what is drawn of him, and the boxes his photographs have to show
  const B=R.B, S=SIT, V=S.views, Q=Array.from({length:22},()=>new THREE.Quaternion()), P=B.rest.map(v=>v.clone().multiplyScalar(h)), parts=sitParts(R).map((g,j)=>{ const at=new Map(), L=[], I=g.userData.thin||g.index.array, i=[], u=j?null:g.attributes.uv, f=u&&u.normalized?1/65535:1, low=!j&&R.meshes.suit?.12:0, y=g.attributes.position; for(let t=0;t<I.length;t++){ if(u&&t%3===0&&(u.getX(I[t])*f>.766&&u.getY(I[t])*f<.142||y.getY(I[t])<low&&y.getY(I[t+1])<low&&y.getY(I[t+2])<low)){ t+=2; continue; }   /* the inside of his cheeks, and the bare feet in his shoes */ let k=at.get(I[t]); if(k===undefined) at.set(I[t],k=L.push(I[t])-1); i.push(k); } const n=L.length; return {g,L,i,P:new Float32Array(n*3),N:new Float32Array(n*3),W:new Uint8Array(n*4)}; });
  let M=sitPose(R,h,P,Q); const box=V.map(()=>[1e9,-1e9,1e9,-1e9,1e9,-1e9]), idx=[], src=[], seen=new Map();   // box: right, up, towards the camera
  parts.forEach((q,k)=>{ sitSkin(q.g,q.L,M,q.P,q.N); sitLift(q,h); sitJoints(q.g,q.L,q.W); const {P,N,W}=q, i=q.g.userData.thin?q.i:sitThin(q,h,k>0);
    for(let t=0;t<i.length;t+=3){ const a=i[t], b=i[t+1], c=i[t+2], pa=S.part[W[a*4]], pb=S.part[W[b*4]], pc=S.part[W[c*4]], part=pb===pc?pb:pa, x=N[a*3]+N[b*3]+N[c*3], y=N[a*3+1]+N[b*3+1]+N[c*3+1], z=N[a*3+2]+N[b*3+2]+N[c*3+2]; let v=-1, best=-1e9; for(let j=0;j<V.length;j++) if(V[j].part===part){ const e=(x*V[j].d.x+y*V[j].d.y+z*V[j].d.z)*(V[j].k||1); if(e>best){ best=e; v=j; } }
      for(const e of [a,b,c]){ const key=(k*65536+e)*16+v; let n=seen.get(key); if(n===undefined){ seen.set(key,n=src.length/3); src.push(k,e,v); const X=P[e*3], Y=P[e*3+1], Z=P[e*3+2], O=box[v], f=V[v]; for(const [m,d] of [[0,f.r],[2,f.u],[4,f.d]]){ const l=X*d.x+Y*d.y+Z*d.z; if(l<O[m]) O[m]=l; if(l>O[m+1]) O[m+1]=l; } } idx.push(n); } } });
  const n=src.length/3, slot=S.n, sx=slot%S.cols*S.w, sy=Math.floor(slot/S.cols)*S.h, out={n,slot,box,i:Uint16Array.from(idx),w:new Uint8Array(n*4),uv:new Float32Array(n*2)}, e=S.edge;
  for(let j=0;j<n;j++){ const {P,W}=parts[src[j*3]], a=src[j*3+1], f=V[src[j*3+2]], b=box[src[j*3+2]], X=P[a*3], Y=P[a*3+1], Z=P[a*3+2], r=(X*f.r.x+Y*f.r.y+Z*f.r.z-b[0])/(b[1]-b[0]||1), u=(X*f.u.x+Y*f.u.y+Z*f.u.z-b[2])/(b[3]-b[2]||1); out.uv[j*2]=(sx+f.x+e+r*(f.w-2*e))/(S.w*S.cols); out.uv[j*2+1]=(sy+f.y+e+u*(f.h-2*e))/(S.h*S.rows); for(let c=0;c<4;c++) out.w[j*4+c]=W[a*4+c]; }
  out.src=src; out.parts=parts.map(({g,L,W})=>({g,L,W})); return Object.assign(out,sitBind(R,out,-1));
}
function sitBind(R,b,row){   // the same corners once more, in the pose in which the meshes of the spectators are stored: from the way he sits there or, for one who does something else (row: a picture of his loop), taken back from that pose, so that he is right in it
  const F=CROWD.F, bq=F.raw('bq'), bp=F.raw('bp'), D=CROWD.U.tBones.value.image.data, r5=F.meta.rest[5], Q=[], P=[], B=[], n=b.n, out={p:new Float32Array(n*3),m:new Int8Array(n*4)}, at=new Float32Array(66), t=new THREE.Matrix4(), v=new THREE.Vector3(), X=new THREE.Vector3(), N=new THREE.Vector3(), k=new THREE.Matrix4(), e=k.elements;
  for(let j=0;j<22;j++){ const q=new THREE.Quaternion(bq[j*4],bq[j*4+1],bq[j*4+2],bq[j*4+3]).normalize(), o=new THREE.Vector3(bp[j*3],bp[j*3+1],bp[j*3+2]); if(row>=0){ const a=(row*22+j)*12; B.push(D.subarray(a,a+12)); t.set(D[a],D[a+1],D[a+2],0,D[a+4],D[a+5],D[a+6],0,D[a+8],D[a+9],D[a+10],0,0,0,0,1); q.premultiply(new THREE.Quaternion().setFromRotationMatrix(t)); o.applyMatrix4(t); o.x+=D[a+3]+r5[0]; o.y+=D[a+7]+r5[1]; o.z+=D[a+11]+r5[2]; } Q.push(q); P.push(o); o.toArray(at,j*3); }
  const M=sitPose(R,SIT.fit,P.map(v=>v.clone()),Q), S=b.parts.map(({g,L,W})=>{ const q={g,L,W,P:new Float32Array(L.length*3),N:new Float32Array(L.length*3)}; sitSkin(g,L,M,q.P,q.N); sitLift(q,SIT.fit); return q; });
  for(let j=0;j<n;j++){ const q=S[b.src[j*3]], a=b.src[j*3+1], w=q.W; X.fromArray(q.P,a*3); N.fromArray(q.N,a*3); out.m[j*4+3]=Math.round(127*sitShade(q.P.subarray(a*3,a*3+3),q.N.subarray(a*3,a*3+3),w.subarray(a*4,a*4+3),at));
    if(row>=0){ const f=w[a*4+2]/255, G=B[w[a*4]], H=B[w[a*4+1]]; k.identity(); for(let r=0;r<3;r++) for(let c=0;c<4;c++) e[c*4+r]=G[r*4+c]*f+H[r*4+c]*(1-f); e[12]+=r5[0]; e[13]+=r5[1]; e[14]+=r5[2]; v.copy(N); N.set(e[0]*v.x+e[1]*v.y+e[2]*v.z,e[4]*v.x+e[5]*v.y+e[6]*v.z,e[8]*v.x+e[9]*v.y+e[10]*v.z).normalize(); X.applyMatrix4(k.invert()); }
    X.toArray(out.p,j*3); out.m[j*4]=Math.round(N.x*127); out.m[j*4+1]=Math.round(N.y*127); out.m[j*4+2]=Math.round(N.z*127); }
  return out;
}

// ---------- the photographs ----------
function sitFolds(R){   // the folds of his uniform as he sits (folds.js), in a sheet of its own
  if(!FOLD.geo) return false; const S=SIT, rn=renderer, a=FOLD.a, q=R.q66, f=new Float32Array(45), r=FOLD.r1, o={minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,format:THREE.RGBAFormat,depthBuffer:false,stencilBuffer:false}; if(!S.fold){ S.fold=[new THREE.WebGLRenderTarget(r.width,r.height,o),new THREE.WebGLRenderTarget(r.width,r.height,Object.assign({},o,{minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter}))]; for(const t of S.fold) t.texture.generateMipmaps=false; }
  foldRel(q[0],q[5],f,0,1); foldRel(q[5],q[13],f,9,1); foldRel(q[5],q[35],f,18,1); foldRel(q[0],q[55],f,27,1); foldRel(q[0],q[61],f,36,1); const was=a.slice(0,44), n=FOLD.geo.instanceCount, old=rn.getRenderTarget(), uo=FOLD.uo.value, ul=FOLD.ul.value;
  foldPick(f,a,0); a[40]=a[41]=0; a[42]=1; FOLD.geo.instanceCount=1; FOLD.buf.needsUpdate=true; FOLD.uo.value=S.fold[1].texture; FOLD.ul.value=S.fold[0].texture; rn.setRenderTarget(S.fold[0]); rn.render(FOLD.s0,FOLD.cam); rn.setRenderTarget(S.fold[1]); rn.render(FOLD.s1,FOLD.cam);
  a.set(was); FOLD.buf.needsUpdate=true; FOLD.geo.instanceCount=n; FOLD.uo.value=uo; FOLD.ul.value=ul; rn.setRenderTarget(old); return true;
}
function sitStudio(){
  const S=SIT, o={minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,format:THREE.RGBAFormat,stencilBuffer:false}, T=S.tmp=new THREE.WebGLMultisampleRenderTarget(S.w*2,S.h*2,o); T.samples=4; T.texture.generateMipmaps=false; T.texture.encoding=THREE.sRGBEncoding; T.scissorTest=true;
  const A=S.at=new THREE.WebGLRenderTarget(S.w*S.cols,S.h*S.rows,Object.assign({},o,{minFilter:THREE.LinearMipmapLinearFilter,depthBuffer:false,generateMipmaps:true})); A.texture.anisotropy=4; A.scissorTest=true;
  S.cam=new THREE.OrthographicCamera(-1,1,1,-1,.1,24); S.cam.matrixAutoUpdate=false; S.cam.layers.set(S.layer);
  // from the studio into his picture: every photograph by itself, its edge carried on outwards, and the film curve taken back, so that what is kept is the colour of the thing
  const g=new THREE.BufferGeometry(), p=[], b=[], x=[]; S.views.forEach((v,i)=>{ const q=[v.x/S.w,v.y/S.h,(v.x+v.w)/S.w,(v.y+v.h)/S.h]; for(const [a,c] of [[0,1],[2,1],[2,3],[0,3]]){ p.push(q[a]*2-1,q[c]*2-1,0); b.push(q[0]+.5/S.w,q[1]+.5/S.h,q[2]-.5/S.w,q[3]-.5/S.h); } x.push(i*4,i*4+1,i*4+2,i*4,i*4+2,i*4+3); });
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3)); g.setAttribute('box',new THREE.Float32BufferAttribute(b,4)); g.setIndex(x); let near=''; for(const [r,w,n] of [[1.5,.004,6],[3,2e-4,8],[5.5,1e-5,10],[9,1e-6,12]]) for(let i=0;i<n;i++){ const a=(i+.5*(r>2))/n*Math.PI*2; near+=`s+=${w.toFixed(7)}*at(vec2(${(Math.cos(a)*r).toFixed(3)},${(Math.sin(a)*r).toFixed(3)}));`; }
  const m=S.copy=new THREE.ShaderMaterial({uniforms:{t:{value:T.texture},uGain:{value:.37}},depthTest:false,depthWrite:false,toneMapped:false,vertexShader:'attribute vec4 box; varying vec2 vU; varying vec4 vB; void main(){ vU=position.xy*.5+.5; vB=box; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader:`uniform sampler2D t; uniform float uGain; varying vec2 vU; varying vec4 vB;
    vec4 at(vec2 o){ return texture2D(t,clamp(vU+o/vec2(${S.w}.,${S.h}.),vB.xy,vB.zw)); }
    void main(){ vec4 s=at(vec2(0.)); ${near} vec3 y=s.rgb/max(s.a,1e-7), c, x; y=mix(y/12.92,pow((y+.055)/1.055,vec3(2.4)),step(.04045,y));
      const vec3 K=vec3(.2126,.7152,.0722); float l=dot(y,K); for(int i=0;i<3;i++){ x=min(y/mix(vec3(.88,.97,1.12),vec3(1.01,1.,.985),smoothstep(0.,.36,l)),.90); c=x; for(int j=0;j<4;j++) c-=(.84*c+.16*c*c*(3.-2.*c)-x)/(.84+.96*c*(1.-c)); l=dot(c,K); }   // CustomToneMapping (gfx.js), step by step backwards
      c=max(l+(c-l)/1.12,0.); x=max(c-.5,0.); c=min(c,.5)+.5*x/max(.5-x,.04); c/=1.02; c=.5*(c+sqrt(c*c+.08*c))/1.16; c=min(c*uGain,1.); gl_FragColor=vec4(mix(c*12.92,1.055*pow(c,vec3(.4166667))-.055,step(.0031308,c)),1.); }`});
  S.sc=new THREE.Scene(); const q=new THREE.Mesh(g,m); q.frustumCulled=false; S.sc.add(q); S.one=new THREE.Camera();
}
function sitPhoto(R,h,b){   // b: sitBody
  if(FOLD.ready&&!FOLD.geo) foldInit(renderer); const S=SIT, rn=renderer, T=S.tmp||(sitStudio(),S.tmp), old=rn.getRenderTarget(), L=[GFX.key,GFX.fill,GFX.rim,GFX.hemi], was=L.map(l=>l.intensity), fp=[GFX.fill.position.clone(),GFX.fill.target.position.clone()], bg=scene.background, au=scene.autoUpdate, sa=rn.shadowMap.autoUpdate, sn=rn.shadowMap.needsUpdate, col=rn.getClearColor(new THREE.Color()), al=rn.getClearAlpha(), fold=[FOLD.U.uFdOn.value,FOLD.U.tFd.value], cl=(R.meshes.kit||R.meshes.cloth||{}).material, tile=cl&&cl.userData.tile.clone(), G=R.g, vis=G.visible, gp=G.position.clone(), gy=G.rotation.y;
  const seat=cl&&sitFolds(R); sitPose(R,h,R.B.rest.map(v=>v.clone().multiplyScalar(h)),Array.from({length:22},()=>new THREE.Quaternion())); R.sk.update(); G.visible=true; G.position.set(0,0,0); G.rotation.y=0; const kept=[]; G.traverse(o=>{ if(!o.isMesh) return; kept.push([o,o.layers.mask,o.visible,o.receiveShadow,o.geometry,o.onBeforeRender]); });
  for(const n in R.meshes){ const m=R.meshes[n], g=R.C.geo[n]||m.geometry; m.geometry=g.lod?g.lod[1]:g; m.layers.set(S.layer); m.visible=n!=='mouth'; m.receiveShadow=false; m.onBeforeRender=()=>{}; if(n==='strips'){ const f=.34; g.instanceCount=Math.max(1,Math.round(g.userData.n*f)); R.C.M.wide.value=Math.pow(f,-.62); } } for(const m of G.children) if(m.isSkinnedMesh&&m!==R.cast) m.layers.set(S.layer);
  G.updateMatrixWorld(true); scene.background=null; scene.autoUpdate=false; rn.shadowMap.autoUpdate=false; rn.shadowMap.needsUpdate=false; rn.setClearColor(0x000000,0); FOLD.U.uFdOn.value=seat?1:0; if(seat){ FOLD.U.tFd.value=S.fold[1].texture; cl.userData.tile.set(0,0,1/FOLD.COLS,1/FOLD.ROWS); } GFX.key.intensity=0; GFX.rim.intensity=0; GFX.hemi.intensity=1.9; GFX.fill.intensity=1.1; const hc=[GFX.hemi.color.clone(),GFX.hemi.groundColor.clone()]; GFX.hemi.color.setRGB(.95,.97,1); GFX.hemi.groundColor.setRGB(.60,.60,.62);
  const c=S.cam; S.views.forEach((v,i)=>{ const o=b.box[i]; if(o[1]<=o[0]) return; if(R.meshes.suit) R.meshes.body.visible=v.part<4;   /* no bare ankles in his shoes */ const mx=(o[1]-o[0])*S.edge/(v.w-2*S.edge), my=(o[3]-o[2])*S.edge/(v.h-2*S.edge); c.left=o[0]-mx; c.right=o[1]+mx; c.bottom=o[2]-my; c.top=o[3]+my; c.near=12-o[5]-.02; c.far=12-o[4]+.02; c.updateProjectionMatrix(); c.matrix.makeBasis(v.r,v.u,v.d).setPosition(v.d.x*12,v.d.y*12,v.d.z*12); c.updateMatrixWorld(true);
    GFX.fill.target.position.set(0,0,0); GFX.fill.position.copy(v.d).multiplyScalar(6).addScaledVector(v.u,3.2); GFX.fill.target.updateMatrixWorld(); GFX.fill.updateMatrixWorld(); T.viewport.set(v.x*2,v.y*2,v.w*2,v.h*2); T.scissor.copy(T.viewport); rn.setRenderTarget(T); rn.render(scene,c); });
  for(const [o,l,s,r,g,f] of kept){ o.layers.mask=l; o.visible=s; o.receiveShadow=r; o.geometry=g; o.onBeforeRender=f; } G.visible=vis; G.position.copy(gp); G.rotation.y=gy; R.sk.dirty=true; L.forEach((l,i)=>{ l.intensity=was[i]; }); GFX.hemi.color.copy(hc[0]); GFX.hemi.groundColor.copy(hc[1]); GFX.fill.position.copy(fp[0]); GFX.fill.target.position.copy(fp[1]); GFX.fill.target.updateMatrixWorld(); GFX.fill.updateMatrixWorld(); [FOLD.U.uFdOn.value,FOLD.U.tFd.value]=fold; if(cl) cl.userData.tile.copy(tile);
  const x=b.slot%S.cols*S.w, y=Math.floor(b.slot/S.cols)*S.h; S.at.viewport.set(x,y,S.w,S.h); S.at.scissor.copy(S.at.viewport); rn.setRenderTarget(S.at); rn.render(S.sc,S.one); rn.setRenderTarget(old); scene.background=bg; scene.autoUpdate=au; rn.shadowMap.autoUpdate=sa; rn.shadowMap.needsUpdate=sn; rn.setClearColor(col,al);
}
function sitTake(key,R,h){   // makes his likeness; there is room for 40
  if(SIT.men.has(key)||SIT.n>=SIT.cols*SIT.rows) return SIT.men.get(key)||null; const b=sitBody(R,h); b.h=h; SIT.n++; sitPhoto(R,h,b); SIT.men.set(key,b); return b;
}

function sitForget(){ SIT.men.clear(); SIT.n=0; for(const p of CROWD.all) p.like=null; for(const C of SIT.crews) C.key=''; SUBS.t=0; }   // the graphics chip has lost the photographs (fanAgain in arena.js): they are taken again one by one

// ---------- a row of them ----------
const sitKey=w=>Array.isArray(w)?w[1]?'P'+w[1].name:w[0]:'P'+w.name;   // w: subWho. A man of the roster looks the same whether he plays today or not
function sitLike(p){   // what p looks like, if there are photographs of him yet: a man of the bench or the table, or one whose face p has borrowed (p.face), then in the pose of his own loop
  if(!p.face){ const w=subWho(p); return w&&!w.onCourt&&SIT.men.get(sitKey(w))||null; } const b=SIT.men.get(p.face), m=SUBS.men.get(p.face); if(!b||!m) return null; return b.as&&b.as.get(p.v[4])||null;
}
function sitPoses(){   // from subStep: one of those who have borrowed a face gets his body in his own pose. true: that was enough for this picture
  for(const p of SIT.faces||(SIT.faces=CROWD.all.filter(p=>p.face))){ const b=SIT.men.get(p.face), m=SUBS.men.get(p.face), row=p.v[4]; if(!b||!m) continue; const M=b.as||(b.as=new Map()); if(!M.has(row)){ M.set(row,Object.assign({},b,sitBind(m.rig,b,row))); return true; } } return false;
}
function sitCrew(P){   // people who sit side by side: one mesh
  const C={P,key:'',seen:0,at:[],u:new Float32Array(11*28)}, m=C.mesh=new THREE.Mesh(new THREE.BufferGeometry(),focMat(new THREE.ShaderMaterial({defines:{CREW:11},uniforms:Object.assign({},CROWD.U,{map:{value:SIT.at.texture},uMan:{value:C.u}}),vertexShader:CROWD_VERT,fragmentShader:CROWD_FRAG,side:THREE.DoubleSide})));
  m.frustumCulled=false; m.visible=false; m.userData.person=true; m.name='sitters'; m.layers.set(L_MAIN); CROWD.root.add(m); P.forEach((p,i)=>{ p.crew=C; p.place=i; }); return C;
}
function sitFill(C,L){   // L: who sits where
  let n=0, k=0; for(const b of L) if(b){ n+=b.n; k+=b.i.length; } const p=new Float32Array(n*3), m=new Int8Array(n*4), w=new Uint8Array(n*4), uv=new Float32Array(n*2), i=new (n>65535?Uint32Array:Uint16Array)(k); n=k=0;
  C.at=L.map((b,j)=>{ if(!b) return null; p.set(b.p,n*3); m.set(b.m,n*4); w.set(b.w,n*4); for(let q=0;q<b.n;q++) w[(n+q)*4+3]=j; uv.set(b.uv,n*2); for(let q=0;q<b.i.length;q++) i[k+q]=b.i[q]+n; const r=[k,k+b.i.length]; n+=b.n; k=r[1]; return r; });
  C.mesh.geometry.dispose(); const f=C.mesh.geometry=new THREE.BufferGeometry(); for(const [a,v,s,o] of [['position',p,3,false],['aN',m,4,true],['aW',w,4,false],['uv',uv,2,false]]) f.setAttribute(a,new THREE.BufferAttribute(v,s,o)); f.setIndex(new THREE.BufferAttribute(i,1));
}
function sitStep(dt){   // now and then: who sits where
  if((SIT.t=(SIT.t||0)-dt)>0||!SIT.men.size||typeof game==='undefined') return; SIT.t=.2; if(!SIT.crews.length) SIT.crews=[...[0,1,2].map(t=>CROWD.all.filter(p=>t<2?p.team===t&&p.chair>0:p.chair>19)),MEDIA.list.concat(MEDIA.crew.filter(p=>p.who!==18)),CROWD.all.filter(p=>p.face&&!MEDIA.list.includes(p)&&!(MEDIA.crew.includes(p)&&p.who!==18))].map((P,i)=>sitCrew(i>2?P.sort((a,b)=>a.z-b.z):P));
  for(const C of SIT.crews){ let key=''; const L=C.P.map(p=>{ const b=p.like=sitLike(p); key+=(b?b.slot:'')+','; return b; }); if(key!==C.key){ C.key=key; sitFill(C,L); } }
}
function sitShow(p){ const C=p.crew, o=p.place*28; if(p.face) p.v[12]=p.like.h/1.72*(p.small||1);   /* what he holds grows with him */ C.u.set(p.v,o); C.u[o+12]=p.like.h/1.72*(p.small||1); C.u[o+13]=1; C.seen|=1<<p.place; p.sits=true; }
function sitDraw(){   // from crowdUpdate, once everybody has been looked at: only those the camera sees
  for(const C of SIT.crews){ let a=1e9, b=0; C.at.forEach((r,j)=>{ if(r&&C.seen>>j&1){ a=Math.min(a,r[0]); b=Math.max(b,r[1]); } else C.u[j*28+12]=0; }); C.seen=0; C.mesh.visible=b>a; if(b>a) C.mesh.geometry.setDrawRange(a,b-a); }
}
