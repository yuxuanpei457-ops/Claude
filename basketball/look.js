// The look of the broadcast: what the lacquered floor mirrors, and what the lens and the grading room make of the picture.
// The mirror does not draw the hall a second time. A lacquered floor shows soft shapes, so every limb is one soft stroke in its own colour, painted upside down into a small
// picture, together with the lit boards and the baskets: a handful of draw calls and a few thousand triangles, cheap enough for the lowest quality level.
'use strict';
const LOOK={ready:false,rt:null,key:'',post:null,N:0,col:null,led:[],on:true};

// ---------- colours of a body, limb by limb (order of SOFT_LIMBS) ----------
function lookPaint(p){
  const c=h=>new THREE.Color(h).convertSRGBToLinear(), T=TEAMS[p.team]||{}, K=T.cloth||T, skin=c(p.skin||'#8d5a3c').multiplyScalar(.85), shoe=c(p.ref?'#101014':'#d8d8dc');
  const top=p.ref?c('#77797f'):c(K.color||'#888888'), leg=p.ref?c('#14151a'):top, low=p.ref?leg:skin, L=[top,skin]; for(let i=0;i<2;i++) L.push(skin,skin,skin); for(let i=0;i<2;i++) L.push(leg,low,shoe); return L;
}
function lookTag(n,R,l){   // called for every stroke of the soft shadows: the same strokes are used for the mirror
  const C=LOOK.col||(LOOK.col=new Float32Array(SOFT.N*3)), c=R?(R.paint||(R.paint=lookPaint(R.who||{})))[l]:LOOK.ballC||(LOOK.ballC=new THREE.Color('#c4632a').convertSRGBToLinear()); C[n*3]=c.r; C[n*3+1]=c.g; C[n*3+2]=c.b;
}

// ---------- the mirror ----------
const LOOK_FADE='float lkFade(float y){ return exp(-y*.42); }';
function lookInit(){
  const S=LOOK.scene=new THREE.Scene(), g=new THREE.InstancedBufferGeometry(), U=LOOK.U={uVP:{value:new THREE.Matrix4()},uAsp:{value:2},uP:{value:1}};
  g.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0, 1,-1,0, 1,1,0, -1,1,0],3)); g.setIndex([0,1,2,0,2,3]);
  g.setAttribute('a',new THREE.InterleavedBufferAttribute(SOFT.buf,4,0)); g.setAttribute('b',new THREE.InterleavedBufferAttribute(SOFT.buf,4,4)); const cb=LOOK.colBuf=new THREE.InstancedBufferAttribute(LOOK.col,3); cb.setUsage(THREE.DynamicDrawUsage); g.setAttribute('c',cb);
  const body=new THREE.Mesh(g,new THREE.ShaderMaterial({uniforms:U,depthTest:false,depthWrite:false,transparent:true,toneMapped:false,side:THREE.DoubleSide,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,
    vertexShader:`attribute vec4 a,b; attribute vec3 c; uniform mat4 uVP; uniform float uAsp,uP; varying vec2 vA,vB,vQ; varying vec4 vS; varying vec3 vC; varying vec2 vY;
    void main(){ vec4 A=uVP*vec4(a.x,-a.y,a.z,1.),B=uVP*vec4(b.x,-b.y,b.z,1.); if(A.w<.4||B.w<.4){ gl_Position=vec4(2.,2.,0.,1.); return; }
      vA=A.xy/A.w*vec2(uAsp,1.); vB=B.xy/B.w*vec2(uAsp,1.); vec2 k=uP/vec2(A.w,B.w), s=(vec2(.020)+vec2(a.y,b.y)*.050)*k; vS=vec4(vec2(a.w,b.w)*k,s); float m=max(vS.x+1.5*s.x,vS.y+1.5*s.y);
      vec2 u=vB-vA; float l=length(u); u=l>1e-5?u/l:vec2(1.,0.); vQ=mix(vA-u*m,vB+u*m,position.x*.5+.5)+vec2(-u.y,u.x)*position.y*m; vC=c; vY=vec2(a.y,b.y); gl_Position=vec4(vQ/vec2(uAsp,1.),0.,1.); }`,
    fragmentShader:`varying vec2 vA,vB,vQ; varying vec4 vS; varying vec3 vC; varying vec2 vY; ${LOOK_FADE}
    void main(){ vec2 u=vB-vA; float t=clamp(dot(vQ-vA,u)/max(dot(u,u),1e-9),0.,1.); vec2 e=vQ-mix(vA,vB,t); float d=length(e), r=mix(vS.x,vS.y,t), s=mix(vS.z,vS.w,t), y=mix(vY.x,vY.y,t);
      float al=(smoothstep(-s*1.4,s*1.4,r-d))*lkFade(y); if(al<.004) discard; float lit=.42+.40*clamp(-e.y/max(r,1e-4),-1.,1.)+.10*y; gl_FragColor=vec4(sqrt(max(vC*lit,0.)),1.)*al; }`}));
  body.frustumCulled=false; body.renderOrder=5; S.add(body); LOOK.geo=g;
  // lit boards: whatever shows one of the running texts near the floor; the baskets: plain boxes in their colours
  const mat=map=>new THREE.ShaderMaterial({uniforms:{map:{value:map}},side:THREE.DoubleSide,depthTest:false,depthWrite:false,transparent:true,toneMapped:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,
    vertexShader:'varying vec2 vU; varying float vY; uniform mat4 uW; void main(){ vU=uv; vec4 p=modelMatrix*vec4(position,1.); vY=p.y; p.y=-p.y; gl_Position=projectionMatrix*viewMatrix*p; }',
    fragmentShader:`varying vec2 vU; varying float vY; uniform sampler2D map; ${LOOK_FADE} void main(){ vec3 c=texture2D(map,vU*OFFR.xy+OFFR.zw,2.8).rgb; float al=lkFade(vY*2.2); gl_FragColor=vec4(sqrt(c.rgb*c.rgb*1.05+.004)*al,al); }`.replace(/OFFR/g,'uR').replace('uniform sampler2D map;','uniform sampler2D map; uniform vec4 uR;')});
  scene.updateMatrixWorld(true); const found=[]; scene.traverse(o=>{ if(o.isMesh&&!o.isInstancedMesh&&o.material&&o.material.isMeshBasicMaterial&&ledTex.includes(o.material.map)){ if(o.getWorldPosition(new THREE.Vector3()).y<1.6) found.push(o); } });
  for(const o of found){ const m=mat(o.material.map); m.uniforms.uR={value:new THREE.Vector4(1,1,0,0)}; const q=new THREE.Mesh(o.geometry,m); q.matrixAutoUpdate=false; q.matrix.copy(o.matrixWorld); q.frustumCulled=false; q.renderOrder=1; S.add(q); LOOK.led.push([m,o]); }
  const P=[],C=[],I=[], box=(w,h,d,x,y,z,hex)=>{ const c=new THREE.Color(hex).convertSRGBToLinear(); for(const f of [0,1]){ const X=f?28-0:0, k=f?-1:1, q=new THREE.BoxGeometry(w,h,d), a=q.attributes.position, b=P.length/3; for(let i=0;i<a.count;i++){ P.push(k*(a.getX(i)+x),a.getY(i)+y,X+k*(a.getZ(i)+z)); C.push(c.r,c.g,c.b); } for(const i of q.index.array) I.push(i+b); q.dispose(); } };
  const bw=BOARD.x1-BOARD.x0, bh=BOARD.y1-BOARD.y0, by=(BOARD.y0+BOARD.y1)/2; box(1.06,1.98,.3,0,1.03,-1.86,'#8c1626'); box(1,.6,1.6,0,.33,-2.9,'#15171d'); box(bw,.09,.05,0,BOARD.y0,BOARD.z,'#a01c2e'); box(bw,.05,.05,0,BOARD.y1,BOARD.z,'#d8dce4'); for(const x of [BOARD.x0,BOARD.x1]) box(.05,bh,.05,x,by,BOARD.z,'#d8dce4'); box(.45,.03,.45,0,RIM.y,RIM.z,'#e0471a');
  const G=new THREE.BufferGeometry(); G.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); G.setAttribute('color',new THREE.Float32BufferAttribute(C,3)); G.setIndex(I);
  const hm=new THREE.Mesh(G,new THREE.ShaderMaterial({side:THREE.DoubleSide,depthTest:false,depthWrite:false,transparent:true,toneMapped:false,vertexShader:'attribute vec3 color; varying vec3 vC; varying float vY; void main(){ vC=color; vY=position.y; gl_Position=projectionMatrix*viewMatrix*vec4(position.x,-position.y,position.z,1.); }',fragmentShader:`varying vec3 vC; varying float vY; ${LOOK_FADE} void main(){ gl_FragColor=vec4(sqrt(vC*.6),lkFade(vY)); }`})); hm.frustumCulled=false; hm.renderOrder=2; S.add(hm);
  LOOK.ready=true;
}
function lookMirror(rn,cam){
  if(!SOFT.geo||!LOOK.col) return; if(!LOOK.ready) lookInit(); const v=rn.getDrawingBufferSize(LOOK.v||(LOOK.v=new THREE.Vector2())), h=Math.min(360,Math.max(200,Math.round(v.y*.5))), w=Math.round(h*v.x/v.y), key=w+'x'+h;
  if(key!==LOOK.key){ LOOK.key=key; if(LOOK.rt) LOOK.rt.dispose(); LOOK.rt=new THREE.WebGLRenderTarget(w,h,{minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,format:THREE.RGBAFormat,depthBuffer:false,stencilBuffer:false}); LOOK.rt.texture.generateMipmaps=false; }
  cam.updateMatrixWorld(); const U=LOOK.U; U.uVP.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse); U.uAsp.value=cam.aspect; U.uP.value=cam.projectionMatrix.elements[5]; LOOK.geo.instanceCount=SOFT.n; LOOK.colBuf.needsUpdate=true;
  for(const [m,o] of LOOK.led){ const t=o.material.map; m.uniforms.map.value=t; m.uniforms.uR.value.set(t.repeat.x,t.repeat.y,t.offset.x,t.offset.y); }
  const l=cam.layers.mask; cam.layers.enableAll(); rn.setRenderTarget(LOOK.rt); rn.clear(); rn.render(LOOK.scene,cam); cam.layers.mask=l; GFX.U.tRefl.value=LOOK.rt.texture; GFX.U.uRefl.value=1;
  GFX.U.uReflM.value.set(.5,0,0,.5, 0,.5,0,.5, 0,0,.5,.5, 0,0,0,1).multiply(U.uVP.value);
}

// ---------- lens and grading room ----------
// Only on the levels with room for it (GFX_TIERS[i].post). The game is drawn into a picture of its own; its bright parts spill over a little, the corners fall off, edges get a light sharpening.
const LOOK_VS='varying vec2 vU; void main(){ vU=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
function lookPost(rn){
  let P=LOOK.post; const v=rn.getDrawingBufferSize(LOOK.v||(LOOK.v=new THREE.Vector2())), k=Math.min(1,900/v.y), mw=Math.round(v.x*k), mh=Math.round(v.y*k), key=mw+'x'+mh;   // never finer than 900 lines: four samples a point in full size would cost a phone over 100 MB, and the last step sharpens anyway
  if(!P){ const m=(fs,u)=>new THREE.ShaderMaterial({vertexShader:LOOK_VS,fragmentShader:fs,uniforms:u,depthTest:false,depthWrite:false,toneMapped:false}), t=()=>({value:null}), d=()=>({value:new THREE.Vector2()}), g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
    P=LOOK.post={key:'',scene:new THREE.Scene(),cam:new THREE.OrthographicCamera(-1,1,1,-1,0,1),mesh:new THREE.Mesh(g),
      pick:m(`varying vec2 vU; uniform sampler2D t; uniform vec2 d; vec3 s(vec2 o){ vec3 c=texture2D(t,vU+o*d).rgb; c*=c; float l=mix(max(c.r,max(c.g,c.b)),min(c.r,min(c.g,c.b)),.35); return c*smoothstep(.62,.95,l); } void main(){ gl_FragColor=vec4((s(vec2(-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.)))*.25,1.); }`,{t:t(),d:d()}),
      blur:m('varying vec2 vU; uniform sampler2D t; uniform vec2 d; void main(){ vec3 c=texture2D(t,vU).rgb*.227; c+=(texture2D(t,vU+d*1.385).rgb+texture2D(t,vU-d*1.385).rgb)*.316; c+=(texture2D(t,vU+d*3.23).rgb+texture2D(t,vU-d*3.23).rgb)*.0703; gl_FragColor=vec4(c,1.); }',{t:t(),d:d()}),
      fin:m(`varying vec2 vU; uniform sampler2D t,b0,b1; uniform vec2 d; uniform float uBloom,uVig,uSharp;
        void main(){ vec3 c=texture2D(t,vU).rgb, n=texture2D(t,vU+vec2(d.x,0.)).rgb+texture2D(t,vU-vec2(d.x,0.)).rgb+texture2D(t,vU+vec2(0.,d.y)).rgb+texture2D(t,vU-vec2(0.,d.y)).rgb; c=max(c+clamp(c-n*.25,-.06,.06)*uSharp,0.); c*=c;
          vec3 g=texture2D(b0,vU).rgb*.50+texture2D(b1,vU).rgb*.45; c=c+g*uBloom*(1.-c*.6); vec2 q=(vU-vec2(.5,.47))*vec2(1.,.92); c*=1.-uVig*smoothstep(.30,.78,length(q));
          c=sqrt(max(c,0.)); c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.23)))*43758.5)-.5)/255.; gl_FragColor=vec4(c,1.); }`,{t:t(),b0:t(),b1:t(),d:d(),uBloom:{value:.55},uVig:{value:.17},uSharp:{value:.55}})}; P.mesh.frustumCulled=false; P.scene.add(P.mesh); }
  if(P.key!==key){ P.key=key; for(const k of ['main','a','a2','b','b2']) if(P[k]) P[k].dispose(); const o={minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,format:THREE.RGBAFormat,stencilBuffer:false}, small=k=>{ const r=new THREE.WebGLRenderTarget(Math.max(4,mw>>k),Math.max(4,mh>>k),Object.assign({depthBuffer:false},o)); r.texture.generateMipmaps=false; return r; };
    P.main=new THREE.WebGLMultisampleRenderTarget(mw,mh,Object.assign({},o,{stencilBuffer:true})); P.main.samples=4; P.main.texture.generateMipmaps=false; P.main.texture.encoding=THREE.sRGBEncoding; P.a=small(2); P.a2=small(2); P.b=small(4); P.b2=small(4); }
  return P;
}
GFX.post={target:rn=>lookPost(rn).main,finish:rn=>lookFinish(rn)};
function lookPass(rn,m,to){ const P=LOOK.post; P.mesh.material=m; rn.setRenderTarget(to); rn.render(P.scene,P.cam); }
function lookFinish(rn){
  const P=LOOK.post; P.main.depthBuffer=P.main.stencilBuffer=false;   // from now on only the colours are brought from the four samples to one
  const B=P.blur.uniforms, go=(src,m,to,x,y)=>{ m.uniforms.t.value=src.texture; m.uniforms.d.value.set(x/src.width,y/src.height); lookPass(rn,m,to); };
  go(P.main,P.pick,P.a,1,1); go(P.a,P.blur,P.a2,1,0); go(P.a2,P.blur,P.a,0,1); go(P.a,P.blur,P.b,1.5,1.5); go(P.b,P.blur,P.b2,1.2,0); go(P.b2,P.blur,P.b,0,1.2);
  const F=P.fin.uniforms; F.t.value=P.main.texture; F.b0.value=P.a.texture; F.b1.value=P.b.texture; F.d.value.set(1/P.main.width,1/P.main.height); lookPass(rn,P.fin,null);
}

// ---------- shafts of light under the lamps ----------
function lookBeams(){
  const P=[],K=[],I=[], N=10, cone=(x,y,z,dx,dz,len,r0,r1)=>{ const b=P.length/3; for(let i=0;i<=N;i++){ const a=i/N*Math.PI*2, c=Math.cos(a), s=Math.sin(a); P.push(x+c*r0,y,z+s*r0, x+dx+c*r1,y-len,z+dz+s*r1); K.push(1,0); if(i<N) I.push(b+i*2,b+i*2+1,b+i*2+2,b+i*2+2,b+i*2+1,b+i*2+3); } };
  for(const s of [-1,1]) for(let j=0;j<5;j++) cone(s*17.5,12.5,-4.4+j*9.2,-s*4,(14-(-4.4+j*9.2))*.12,8.5,.22,1.9); for(const z of [-10.6,38.6]) for(const x of [-8.8,0,8.8]) cone(x,12.5,z,-x*.15,z<0?4:-4,8.5,.22,1.9);
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('k',new THREE.Float32BufferAttribute(K,1)); g.setIndex(I); g.computeVertexNormals();
  const m=new THREE.Mesh(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,toneMapped:false,blending:THREE.AdditiveBlending,vertexShader:'attribute float k; varying float vK; varying vec3 vN,vP; void main(){ vK=k; vN=normal; vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader:'varying float vK; varying vec3 vN,vP; void main(){ float e=abs(dot(normalize(vN),normalize(cameraPosition-vP))); float a=vK*vK*pow(e,1.6)*.42*smoothstep(1.,6.,distance(cameraPosition,vP)); gl_FragColor=vec4(vec3(.86,.94,1.)*a,a); }'})); m.frustumCulled=false; m.renderOrder=3; m.layers.set(L_STANDS); scene.add(m);
}

// ---------- the opening ----------
// A crane shot: from under the roof, past the scoreboard, down to the place of the television camera. The game waits until it has arrived; a touch cuts it short.
const INTRO={t:9,T:3.4,p:null,q:null,f:0,run:false};
function introStart(){ if(game.mode!=='game'||game.auto&&!INTRO.test) return; INTRO.t=0; INTRO.run=false; INTRO.soft=GFX.soft; }
function introHold(){ return INTRO.run&&INTRO.t<INTRO.T-.25; }   // only once pictures are being made (a camera cut, dt 10, does not count): a game run without drawing is never held
function introEnd(){ if(INTRO.t<INTRO.T){ INTRO.t=INTRO.T; if(INTRO.soft!==undefined) GFX.soft=INTRO.soft; } }
function introCam(cam,dt){   // called after the game camera has found its place: bends the way towards it
  if(INTRO.t>=INTRO.T) return; if(dt>0&&dt<.5){ INTRO.run=true; INTRO.t+=dt; } if(INTRO.t>=INTRO.T){ GFX.soft=INTRO.soft; return; }
  const V=INTRO.V||(INTRO.V=[0,0,0].map(()=>new THREE.Vector3())), u=clamp(INTRO.t/INTRO.T,0,1), e=u*u*u*(u*(u*6-15)+10), [a,b,c]=V, fov=cam.fov; cam.getWorldDirection(c); b.copy(cam.position).addScaledVector(c,18);   // what the game camera looks at
  a.set(lerp(-7,cam.position.x,e)+Math.sin(e*Math.PI)*6,lerp(17,cam.position.y,e),lerp(41,cam.position.z,e)); c.set(0,13.2,13); c.lerp(b,smooth(clamp(e*1.15,0,1))); cam.position.copy(a); cam.lookAt(c); cam.fov=lerp(60,fov,e); GFX.soft=lerp(.3,INTRO.soft,e); GFX.near=lerp(.1,GFX.near,smooth(clamp((e-.7)/.25,0,1)));
}
addEventListener('pointerdown',()=>{ if(INTRO.t>.5) introEnd(); },true);
