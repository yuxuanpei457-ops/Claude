// The look of the broadcast: what the lacquered floor mirrors, and what the lens and the grading room make of the picture.
// The mirror does not draw the hall a second time. A lacquered floor shows soft shapes, so every limb is one soft stroke in its own colour, painted upside down into a small
// picture, together with the lit boards and the baskets: a handful of draw calls and a few thousand triangles, cheap enough for the lowest quality level.
'use strict';
const LOOK={ready:false,rt:null,key:'',post:null,N:0,col:null,led:[],on:true,fade:1};   // fade: 0 = the whole picture is dark (the menu, while the men come on)

// ---------- colours of a body, limb by limb (order of SOFT_LIMBS) ----------
function lookPaint(R){   // what he wears there: the shoes in their own colours (upper, its edges, the side of the sole, the rubber), socks, a sleeve on an arm or a leg
  const p=R.who||{}, c=h=>new THREE.Color(h).convertSRGBToLinear(), T=TEAMS[p.team]||{}, K=T.cloth||T, C=R.C||{}, M=C.M||{}, S=!p.ref&&M.shoe, G=C.geo&&C.geo.gear&&C.geo.gear.attributes, skin=c(p.skin||'#8d5a3c').multiplyScalar(.85);
  const shoe=p.coach?c('#1c1512'):p.ref?c('#101014'):S?[[1,.45],[2,.15],[4,.30],[5,.10]].reduce((a,[i,w])=>a.add(c(S[i]).multiplyScalar(w)),new THREE.Color(0)):c('#d8d8dc'), suit=p.coach?c(p.team?'#232c4a':'#202126'):p.ref?c('#14151a'):null, top=p.ref&&!p.coach?c('#77797f'):suit||c(K.color||'#888888'), on=[0,0,0,0], sock=new THREE.Color(0); let n=0;
  if(G&&G.aCol&&S){ const a=G.aCol.array, y=G.position.array; for(let i=0;i<a.length;i+=4) if(a[i+3]===250) on[(a[i+1]>127?2:0)+(a[i+2]>127?1:0)]=1; else if(a[i+3]>250&&y[i/4*3+1]<.15){ sock.r+=a[i]; sock.g+=a[i+1]; sock.b+=a[i+2]; n++; } }   // as slvGeo in human.js left it: 250 is a sleeve
  if(n) sock.multiplyScalar(1/255/n).convertSRGBToLinear(); const [arm,leg]=M.slv?slvInk(M):[skin,skin], low=n?skin.clone().lerp(sock,.3):skin, L=[top,skin]; for(const s of [1,0]) L.push(...on[s]?[skin.clone().lerp(arm,.55),arm]:[skin,skin],skin); for(const s of [3,2]) L.push(suit||top,suit||(on[s]?leg:low),shoe); return L;
}
function lookTag(n,R,l){   // called for every stroke of the soft shadows: the same strokes are used for the mirror
  const C=LOOK.col||(LOOK.col=new Float32Array(SOFT.N*3)), c=R?(R.paint||(R.paint=lookPaint(R)))[l]:LOOK.ballC||(LOOK.ballC=new THREE.Color('#c4632a').convertSRGBToLinear()); C[n*3]=c.r; C[n*3+1]=c.g; C[n*3+2]=c.b;
}

// ---------- the mirror ----------
const LOOK_FADE='float lkFade(float y){ return exp(-y*.30); }';
function lookInit(){
  const S=LOOK.scene=new THREE.Scene(), g=new THREE.InstancedBufferGeometry(), U=LOOK.U={uVP:{value:new THREE.Matrix4()},uAsp:{value:2},uP:{value:1}};
  g.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0, 1,-1,0, 1,1,0, -1,1,0],3)); g.setIndex([0,1,2,0,2,3]);
  g.setAttribute('a',new THREE.InterleavedBufferAttribute(SOFT.buf,4,0)); g.setAttribute('b',new THREE.InterleavedBufferAttribute(SOFT.buf,4,4)); const cb=LOOK.colBuf=new THREE.InstancedBufferAttribute(LOOK.col,3); cb.setUsage(THREE.DynamicDrawUsage); g.setAttribute('c',cb);
  const body=new THREE.Mesh(g,new THREE.ShaderMaterial({uniforms:U,depthTest:false,depthWrite:false,transparent:true,toneMapped:false,side:THREE.DoubleSide,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,
    vertexShader:`attribute vec4 a,b; attribute vec3 c; uniform mat4 uVP; uniform float uAsp,uP; varying vec2 vA,vB,vQ; varying vec4 vS; varying vec3 vC; varying vec2 vY;
    void main(){ vec4 A=uVP*vec4(a.x,-a.y,a.z,1.),B=uVP*vec4(b.x,-b.y,b.z,1.); if(A.w<.4||B.w<.4){ gl_Position=vec4(2.,2.,0.,1.); return; }
      vA=A.xy/A.w*vec2(uAsp,1.); vB=B.xy/B.w*vec2(uAsp,1.); vec2 k=uP/vec2(A.w,B.w), s=(vec2(.007)+vec2(a.y,b.y)*.036)*k; vS=vec4(vec2(a.w,b.w)*k,s); float m=max(vS.x+1.5*s.x,vS.y+1.5*s.y);
      vec2 u=vB-vA; float l=length(u); u=l>1e-5?u/l:vec2(1.,0.); vQ=mix(vA-u*m,vB+u*m,position.x*.5+.5)+vec2(-u.y,u.x)*position.y*m; vC=c; vY=vec2(a.y,b.y); gl_Position=vec4(vQ/vec2(uAsp,1.),0.,1.); }`,
    fragmentShader:`varying vec2 vA,vB,vQ; varying vec4 vS; varying vec3 vC; varying vec2 vY; ${LOOK_FADE}
    void main(){ vec2 u=vB-vA; float t=clamp(dot(vQ-vA,u)/max(dot(u,u),1e-9),0.,1.); vec2 e=vQ-mix(vA,vB,t); float d=length(e), r=mix(vS.x,vS.y,t), s=mix(vS.z,vS.w,t), y=mix(vY.x,vY.y,t);
      float al=(smoothstep(-s*1.4,s*1.4,r-d))*lkFade(y); if(al<.004) discard; float lit=.42+.40*clamp(-e.y/max(r,1e-4),-1.,1.)+.10*y; gl_FragColor=vec4(sqrt(max(vC*lit,0.)),1.)*al; }`}));
  body.frustumCulled=false; body.renderOrder=5; S.add(body); LOOK.geo=g;
  // lit boards: whatever shows one of the running texts near the floor; the baskets: plain boxes in their colours
  const mat=map=>new THREE.ShaderMaterial({uniforms:{map:{value:map}},side:THREE.DoubleSide,depthTest:false,depthWrite:false,transparent:true,toneMapped:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,
    vertexShader:'varying vec2 vU; varying float vY,vE; uniform vec4 uB; uniform vec2 uX; void main(){ vec3 q=position; float a=dot(q,uB.xyz)-uX.x, k=(uX.y+.45)/uX.y; q+=uB.xyz*a*(k-1.); vU=vec2(uv.x+(uv.x-.5)*(k-1.),uv.y); vE=a*k; vec4 p=modelMatrix*vec4(q,1.); vY=p.y; p.y=-p.y; gl_Position=projectionMatrix*viewMatrix*p; }',
    fragmentShader:`varying vec2 vU; varying float vY,vE; uniform vec4 uB; uniform vec2 uX; uniform sampler2D map; ${LOOK_FADE} void main(){ float w=(.10+.30*vY)/uX.y*.5; vec3 c=vec3(0.); for(int i=-2;i<=2;i++) c+=texture2D(map,vec2(vU.x+float(i)*w*.5,vU.y)*OFFR.xy+OFFR.zw,2.8).rgb*(i==0?.3:i*i==1?.22:.13); float al=lkFade(vY*2.6)*smoothstep(uB.w,uB.w*.30,vY)*smoothstep(.45,-.45,abs(vE)-uX.y); gl_FragColor=vec4(sqrt(c.rgb*c.rgb*1.05+.004)*al,al); }`.replace(/OFFR/g,'uR').replace('uniform sampler2D map;','uniform sampler2D map; uniform vec4 uR;')});
  scene.updateMatrixWorld(true); const found=[]; scene.traverse(o=>{ if(o.isMesh&&!o.isInstancedMesh&&o.material&&o.material.isMeshBasicMaterial&&ledTex.includes(o.material.map)){ if(o.getWorldPosition(new THREE.Vector3()).y<1.6) found.push(o); } });
  for(const o of found){ const m=mat(o.material.map); m.uniforms.uR={value:new THREE.Vector4(1,1,0,0)}; o.geometry.computeBoundingBox(); const bb=o.geometry.boundingBox, z=bb.max.z-bb.min.z>bb.max.x-bb.min.x, n=z?'z':'x'; m.uniforms.uB={value:new THREE.Vector4(z?0:1,0,z?1:0,bb.max.y+o.getWorldPosition(new THREE.Vector3()).y)}; const one=Math.min(bb.max.x-bb.min.x,bb.max.z-bb.min.z)<.4; m.uniforms.uX={value:one?new THREE.Vector2((bb.max[n]+bb.min[n])/2,(bb.max[n]-bb.min[n])/2):new THREE.Vector2(0,1e5)};   // several boards in one piece stay as they are
      // its long side, how high it reaches; its middle and half its length: the picture runs out softly past both ends
    const q=new THREE.Mesh(o.geometry,m); q.matrixAutoUpdate=false; q.matrix.copy(o.matrixWorld); q.frustumCulled=false; q.renderOrder=1; S.add(q); LOOK.led.push([m,o]); }
  const P=[],C=[],I=[], box=(w,h,d,x,y,z,hex)=>{ const c=new THREE.Color(hex).convertSRGBToLinear(); for(const f of [0,1]){ const X=f?28-0:0, k=f?-1:1, q=new THREE.BoxGeometry(w,h,d), a=q.attributes.position, b=P.length/3; for(let i=0;i<a.count;i++){ P.push(k*(a.getX(i)+x),a.getY(i)+y,X+k*(a.getZ(i)+z)); C.push(c.r,c.g,c.b); } for(const i of q.index.array) I.push(i+b); q.dispose(); } };
  const bw=BOARD.x1-BOARD.x0, bh=BOARD.y1-BOARD.y0, by=(BOARD.y0+BOARD.y1)/2; box(1.06,1.98,.3,0,1.03,-1.86,'#8c1626'); box(1,.6,1.6,0,.33,-2.9,'#15171d'); box(bw,.09,.05,0,BOARD.y0,BOARD.z,'#a01c2e'); box(bw,.05,.05,0,BOARD.y1,BOARD.z,'#d8dce4'); for(const x of [BOARD.x0,BOARD.x1]) box(.05,bh,.05,x,by,BOARD.z,'#d8dce4'); box(.45,.03,.45,0,RIM.y,RIM.z,'#e0471a');
  const G=new THREE.BufferGeometry(); G.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); G.setAttribute('color',new THREE.Float32BufferAttribute(C,3)); G.setIndex(I);
  const hm=new THREE.Mesh(G,new THREE.ShaderMaterial({side:THREE.DoubleSide,depthTest:false,depthWrite:false,transparent:true,toneMapped:false,vertexShader:'attribute vec3 color; varying vec3 vC; varying float vY; void main(){ vC=color; vY=position.y; gl_Position=projectionMatrix*viewMatrix*vec4(position.x,-position.y,position.z,1.); }',fragmentShader:`varying vec3 vC; varying float vY; ${LOOK_FADE} void main(){ gl_FragColor=vec4(sqrt(vC*.6),lkFade(vY)); }`})); hm.frustumCulled=false; hm.renderOrder=2; S.add(hm);
  LOOK.ready=true;
}
function lookMirror(rn,cam){
  if(!SOFT.geo||!LOOK.col) return; if(!LOOK.ready) lookInit(); const v=rn.getDrawingBufferSize(LOOK.v||(LOOK.v=new THREE.Vector2())), h=Math.min(400,Math.max(240,Math.round(v.y*.6))), w=Math.round(h*v.x/v.y), key=w+'x'+h;
  if(key!==LOOK.key){ LOOK.key=key; if(LOOK.rt) LOOK.rt.dispose(); LOOK.rt=new THREE.WebGLRenderTarget(w,h,{minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,format:THREE.RGBAFormat,depthBuffer:false,stencilBuffer:false}); LOOK.rt.texture.generateMipmaps=false; }
  cam.updateMatrixWorld(); const U=LOOK.U; U.uVP.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse); U.uAsp.value=cam.aspect; U.uP.value=cam.projectionMatrix.elements[5]; LOOK.geo.instanceCount=SOFT.n; LOOK.colBuf.needsUpdate=true;
  for(const [m,o] of LOOK.led){ const t=o.material.map; m.uniforms.map.value=t; m.uniforms.uR.value.set(t.repeat.x,t.repeat.y,t.offset.x,t.offset.y); }
  const l=cam.layers.mask; cam.layers.enableAll(); rn.setRenderTarget(LOOK.rt); rn.clear(); rn.render(LOOK.scene,cam); cam.layers.mask=l; GFX.U.tRefl.value=LOOK.rt.texture; GFX.U.uRefl.value=1;
  GFX.U.uReflM.value.set(.5,0,0,.5, 0,.5,0,.5, 0,0,.5,.5, 0,0,0,1).multiply(U.uVP.value);
}

// ---------- lens and grading room ----------
// The game is drawn into a picture of its own; on the levels with room for it (GFX_TIERS[i].post) its bright parts spill over a little. The corners fall off, edges get a light sharpening.
const LOOK_VS='varying vec2 vU; void main(){ vU=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
function lookPost(rn){
  let P=LOOK.post; const v=rn.getDrawingBufferSize(LOOK.v||(LOOK.v=new THREE.Vector2())), k=Math.min(1,Math.sqrt(4e6/(v.x*v.y))), mw=Math.round(v.x*k), mh=Math.round(v.y*k), key=mw+'x'+mh;   // as fine as the screen, but never over four million points: with four samples each they take 130 MB
  if(!P){ const m=(fs,u)=>new THREE.ShaderMaterial({vertexShader:LOOK_VS,fragmentShader:fs,uniforms:u,depthTest:false,depthWrite:false,toneMapped:false}), t=()=>({value:null}), d=()=>({value:new THREE.Vector2()}), K={value:new THREE.Vector2(1,1)}, g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
    P=LOOK.post={key:'',scene:new THREE.Scene(),cam:new THREE.OrthographicCamera(-1,1,1,-1,0,1),mesh:new THREE.Mesh(g),
      pick:m(`varying vec2 vU; uniform sampler2D t; uniform vec2 d,k; vec3 s(vec2 o){ vec3 c=texture2D(t,min(vU*k+o*d,k-.5*d)).rgb; c*=c; float l=mix(max(c.r,max(c.g,c.b)),min(c.r,min(c.g,c.b)),.35); return c*smoothstep(.62,.95,l); } void main(){ gl_FragColor=vec4((s(vec2(-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.)))*.25,1.); }`,{t:t(),d:d(),k:K}),
      blur:m('varying vec2 vU; uniform sampler2D t; uniform vec2 d; void main(){ vec3 c=texture2D(t,vU).rgb*.227; c+=(texture2D(t,vU+d*1.385).rgb+texture2D(t,vU-d*1.385).rgb)*.316; c+=(texture2D(t,vU+d*3.23).rgb+texture2D(t,vU-d*3.23).rgb)*.0703; gl_FragColor=vec4(c,1.); }',{t:t(),d:d()}),
      mix:m('varying vec2 vU; uniform sampler2D t,b1; uniform vec2 d; void main(){ gl_FragColor=vec4(sqrt(texture2D(t,vU).rgb*d.x+texture2D(b1,vU).rgb*d.y),1.); }',{t:t(),b1:t(),d:d()}),
      fin:m(`varying vec2 vU,vC; varying float vG,vD,vW; uniform sampler2D t,b0; uniform vec2 d,k; uniform float uBloom,uSharp;
        void main(){ vec2 e=k-.5*d,a=min(vC,e),b=min(vC+d,e),l=vC-d; vec3 c=texture2D(t,a).rgb,n=texture2D(t,vec2(b.x,a.y)).rgb+texture2D(t,vec2(l.x,a.y)).rgb+texture2D(t,vec2(a.x,b.y)).rgb+texture2D(t,vec2(a.x,l.y)).rgb; c=clamp(c+clamp(c-n*.25,-.06,.06)*uSharp,0.,1.);
          if(uBloom>0.){ vec3 g=texture2D(b0,vU).rgb; g*=g; c=sqrt(c*c*(1.-.6*g)+g); }
          gl_FragColor=vec4(c*vG+vec3(.90,.95,1.)*vW+(fract(52.98292*fract(vD))*.00392157-.00196078),1.); }`,{t:t(),b0:t(),d:d(),s:{value:v},uBloom:{value:.55},uVig:{value:.17},uFade:{value:1},uGate:{value:1},uSharp:{value:.55},k:K})};
    // the shade towards the corners changes so slowly that the corners of a coarse net know enough of it: every point of the screen saves the trouble. The same for the first half of the little noise that hides the steps between two shades (vD; s: the size of the screen), for the whole picture going dark and coming back (uFade, LOOK.fade), and for the light of the opening in the roof, whose edge runs outwards past the lens (uGate, 0 to 1)
    P.fin.vertexShader='uniform vec2 k,s; uniform float uVig,uFade,uGate; varying vec2 vU,vC; varying float vG,vD,vW; void main(){ vU=position.xy*.5+.5; vC=vU*k; vD=dot(vU*s,vec2(.06711056,.00583715)); vW=uGate<1.?smoothstep(2.*uGate-.7,2.*uGate,length(vU-.5)*1.4142)*(1.-uGate*uGate):0.; vG=(1.-vW)*uFade*sqrt(1.-uVig*smoothstep(.30,.78,length((vU-vec2(.5,.47))*vec2(1.,.92)))); gl_Position=vec4(position.xy,0.,1.); }'; P.net=new THREE.PlaneGeometry(2,2,40,20); P.one=g; P.k=K.value; P.mesh.frustumCulled=false; P.scene.add(P.mesh); }
  if(P.key!==key){ P.key=key; for(const k of ['main','a','a2','b','b2']) if(P[k]) P[k].dispose(); const o={minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,format:THREE.RGBAFormat,stencilBuffer:false}, small=k=>{ const r=new THREE.WebGLRenderTarget(Math.max(4,mw>>k),Math.max(4,mh>>k),Object.assign({depthBuffer:false},o)); r.texture.generateMipmaps=false; return r; };
    P.main=new THREE.WebGLMultisampleRenderTarget(mw,mh,o); P.main.samples=4; P.main.texture.generateMipmaps=false; P.main.texture.encoding=THREE.sRGBEncoding; gfxDepth(rn,P.main); P.a=small(2); P.a2=small(2); P.b=small(4); P.b2=small(4); }
  { const s=GFX.scale, w=Math.round(mw*s), h=Math.round(mh*s); P.main.viewport.set(0,0,w,h); P.k.set(w/mw,h/mh); }   // a chip that is short of time draws a little coarser (gfxTimed): only into a corner of the same picture, so that nothing has to be made anew
  return P;
}
GFX.post={target:rn=>lookPost(rn).main,finish:rn=>lookFinish(rn)};
function lookPass(rn,m,to){ const P=LOOK.post; P.mesh.material=m; P.mesh.geometry=to?P.one:P.net; rn.setRenderTarget(to); rn.render(P.scene,P.cam); }
function lookFinish(rn){
  const P=LOOK.post; P.main.depthBuffer=false;   // from now on only the colours are brought from the four samples to one
  const B=P.blur.uniforms, go=(src,m,to,x,y)=>{ m.uniforms.t.value=src.texture; m.uniforms.d.value.set(x/src.width,y/src.height); lookPass(rn,m,to); };
  if(GFX.T.post){ go(P.main,P.pick,P.a,1,1); go(P.a,P.blur,P.a2,1,0); go(P.a2,P.blur,P.a,0,1); go(P.a,P.blur,P.b,1.5,1.5); go(P.b,P.blur,P.b2,1.2,0); go(P.b2,P.blur,P.b,0,1.2); const M=P.mix.uniforms; M.t.value=P.a.texture; M.b1.value=P.b.texture; M.d.value.set(.50*.55,.45*.55); lookPass(rn,P.mix,P.a2); }
  const F=P.fin.uniforms; F.uFade.value=LOOK.fade; F.uGate.value=INTRO.fly<0&&INTRO.t>=0?Math.min(1,INTRO.t/.45):1; F.uVig.value=.17+LAST.dark*LAST.k+TRIP.dark*TRIP.k+(SHOWN.rp?RPL.vig:0); F.uBloom.value=GFX.T.post?.55:0; F.uSharp.value=.55+1.4*(1-GFX.scale); F.t.value=P.main.texture; F.b0.value=P.a2.texture; F.d.value.set(1/P.main.width,1/P.main.height); lookPass(rn,P.fin,null);
}

// ---------- what the lens has in focus ----------
// A replay and a close-up are taken with the lens wide open (GFX.soft>5): sharp is what is about as far away as the man the picture is about; what is farther off melts away little by little, first the men behind him, then the benches and the floor below them.
// The picture of the stands is blurred anyway, so then it also gets the far part of the court (whatever carries the layer L_OPEN), and its alpha says how far out of focus every point is: .03 to .23, that is q from 0 (still sharp, FOC.a) to 1 (as soft as
// the stands, FOC.b); the stands themselves have .3 to 1, how much haze lies before them. In the main picture the lens cuts everything off that lies behind q=FOC.c, and what stands behind it (GFX.back, now F.back) is that picture, blurred at every point as wide
// as its q says. Up to there things are drawn as ever and go over into the soft picture little by little. So a replay costs the chip less than it would with everything sharp, and in the game itself all of this is one question a point.
// What stands nearer is cut off by the lens (its near plane) while the far part is drawn, so that nobody in front leaves a halo.
const L_OPEN=4, FOC={at:new THREE.Vector3(),on:false,s:0,near:0,far:0,lens:0,a:.12,b:.60,c:.18,n:-1,rigs:-1,cover:[],all:[],gone:[],left:[],d0:0,d1:0,back:null,plain:null,U:{uFoc:{value:new THREE.Vector4(-1,0,1,1)},uFocR:{value:new THREE.Vector2()},tFoc:{value:null},tFocM:{value:null},tFocS:{value:null}}};   // at: the point the lens looks at (replay.js and cut.js set it); s: how far away it is; a, b: (distance-s)/distance, which is how the blur of a lens grows
// uFoc: x-y/distance is q; zw: one point of the main picture. uFocR: how wide the blur of the stands is (x<0: the soft picture itself is being drawn). tFoc, tFocM, tFocS: that picture blurred, blurred by .35 of it, and sharp.
// A man who is nearly sharp must not spread as wide as the stands behind him, or he stands in a glow: so a point only counts as far out as it is out of focus itself (here and in gfxDisc, gfx.js)
const FOC_BACK=`varying vec4 vA,vB; uniform vec3 air; uniform vec2 k,uFocR; uniform sampler2D tFoc,tFocM,tFocS;
vec3 disc(sampler2D t,vec2 u,float r1){ vec2 d=vec2(1.,0.); vec4 c=vec4(0.);
  for(int i=0;i<6;i++){ float r=sqrt((float(i)+.5)/6.)*r1; vec4 s=texture2D(t,u+uFocR*d*r); c+=vec4(s.rgb,1.)*(abs(s.a-.13)>.12?1.:clamp(s.a*20.+.4-4.*r,.01,1.)); d=mat2(-.73737,.67549,-.67549,-.73737)*d; } return c.rgb/c.a; }
void main(){ vec2 u=(vA.xy+vA.zw)*.5; float a=texture2D(tFocS,u).a, q=a*5.-.15; vec4 c=(texture2D(tFoc,vA.xy)+texture2D(tFoc,vA.zw)+texture2D(tFoc,vB.xy)+texture2D(tFoc,vB.zw))*.25;
  if(a>.25){ gl_FragColor=vec4(c.rgb*(1.+c.a*k.x)+c.a*(dot(c.rgb,vec3(.3,.55,.15))*k.y+air),1.); return; }   // the stands, as in GFX.back
  if(q<1.){ vec3 s=q<.35?disc(tFocS,u,max(q,0.)):disc(tFocM,u,sqrt(q*q-.1225)); c.rgb=mix(s,c.rgb,clamp(q*3.3333-2.3333,0.,1.)); } gl_FragColor=vec4(c.rgb,1.); }`;
function focFrag(f,m,clear){   // a program that can draw things out of focus. clear: glass. What is behind it has a blur of its own; the pane itself just fades away
  const own=m.transparent||!!(m.defines&&m.defines.PLUSH), mixed=m.transparent&&m.blending===THREE.NormalBlending, cover=m.userData.cover;   // own: its alpha is needed as it is
  return `uniform vec4 uFoc; uniform vec2 uFocR; uniform sampler2D tFocS;
`+f.replace(/void\s+main\s*\(\s*\)/,'void focSharp()')+(clear?`
void main(){ focSharp(); gl_FragColor.a*=1.-clamp((uFoc.x-uFoc.y*gl_FragCoord.w)*${(1/FOC.c).toFixed(4)},0.,1.); }`:`
void main(){ focSharp();
  if(uFocR.x!=0.){ float q=uFoc.x-uFoc.y*gl_FragCoord.w; if(uFocR.x>0.){ q=clamp(q*${(1/FOC.c).toFixed(4)},0.,1.); vec4 c=gl_FragColor, s=vec4(texture2D(tFocS,gl_FragCoord.xy*uFoc.zw).rgb,1.); ${mixed?'float a=mix(c.a,1.,q); gl_FragColor=vec4(mix(c.rgb*c.a,s.rgb,q)/a,a);':'gl_FragColor=mix(c,s,q);'} }
    ${own?'':`else { ${cover?'if(gl_FragColor.a<.5) discard; ':''}gl_FragColor.a=.03+.2*clamp(q,0.,1.); }`} } }`);
}
function focMat(m,clear){   // before it is drawn for the first time
  const U={uFoc:FOC.U.uFoc,uFocR:FOC.U.uFocR,tFocS:FOC.U.tFocS}; m.userData.open=!clear; m.userData.cover=m.alphaToCoverage; if(m.isShaderMaterial){ Object.assign(m.uniforms,U); m.fragmentShader=focFrag(m.fragmentShader,m,clear); return m; }
  const f=m.onBeforeCompile, k=Object.prototype.hasOwnProperty.call(m,'customProgramCacheKey')?m.customProgramCacheKey():f.toString(); m.onBeforeCompile=(s,r)=>{ f.call(m,s,r); Object.assign(s.uniforms,U); s.fragmentShader=focFrag(s.fragmentShader,m,clear); }; m.customProgramCacheKey=()=>(clear?'pane':'open')+(m.transparent?1:0)+k; return m;
}
const _fcB=new THREE.Box3(), _fcV=new THREE.Vector3();
function focSpan(o,e){   // how far from the lens the nearest and the farthest part of a thing is (F.d0, F.d1). People at the court are drawn many at a time: then where each of them is
  let a=1e9, b=-1e9; const g=o.geometry, P=g.attributes.iPos, M=o.material.uniforms&&o.material.uniforms.uMan, put=(x,y,z,r)=>{ const d=(e[12]-x)*e[8]+(e[13]-y)*e[9]+(e[14]-z)*e[10]; if(d-r<a) a=d-r; if(d+r>b) b=d+r; };
  if(P) for(let i=0,A=P.data.array;i<g.instanceCount;i++) put(A[i*28],A[i*28+1]+.7,A[i*28+2],1.3); else if(M) for(let i=0,A=M.value;i<A.length;i+=28){ if(A[i+12]) put(A[i],A[i+1]+.7,A[i+2],1.3); }
  else if(o.isInstancedMesh) for(let i=0,A=o.instanceMatrix.array;i<o.count;i++) put(A[i*16+12],A[i*16+13],A[i*16+14],1.3);
  else { if(!g.boundingBox) g.computeBoundingBox(); const B=_fcB.copy(g.boundingBox).applyMatrix4(o.matrixWorld), c=B.getCenter(_fcV), x=c.x, y=c.y, z=c.z, h=B.getSize(_fcV); put(x,y,z,(Math.abs(e[8])*h.x+Math.abs(e[9])*h.y+Math.abs(e[10])*h.z)/2+.3); }
  FOC.d0=a; FOC.d1=b;
}
function focOpen(cam,soft){   // before the stands are drawn: true if the far part of the court belongs to their picture this time
  const F=FOC, e=cam.matrixWorld.elements, at=F.at; F.on=false; if(soft<=5||!(RP.on>1||CUT.on||RH.on&&!RH.done)) return false; const s=F.s=-((at.x-e[12])*e[8]+(at.y-e[13])*e[9]+(at.z-e[14])*e[10]); if(!(s>.6)) return false;
  if(F.rigs!==SOFT.rigs.size||F.n--<0){ F.rigs=SOFT.rigs.size; F.n=90; const C=new Set(); F.all.length=0; scene.traverse(o=>{ if(o.isMesh&&o.layers.mask&(1<<L_BOTH|1<<L_MAIN)) for(const m of [].concat(o.material)) if(m.userData.open||o===GFX.ground){ o.layers.enable(L_OPEN); if(m.userData.cover) C.add(m); if(!o.isSkinnedMesh&&!F.all.includes(o)) F.all.push(o); } }); F.cover=[...C]; }   // the floor in any case: it may still be wearing the material for the game (FLR.play), and would be missing, black, until they are collected again
  F.far=s/(1-F.a-F.c*(F.b-F.a)); F.near=s/(1-F.a)-Math.max(.2,s*.05); standsCut(cam); const R=GFX.rt.g, cut=R.scissorTest?R.scissor.y/R.height:0, p=cam.projectionMatrix.elements, y=(-e[13]/F.near+e[9])/e[5]*p[5], k=clamp((y+1)/2-.04,0,.9);   // how far up the picture the floor is nearer than that: there nothing of the soft picture is seen (as in standsCut, hall.js)
  for(const t of [GFX.rt.g,GFX.rt.gm,GFX.rt.gb]){ const h=Math.floor(t.height*Math.min(k,cut)); t.scissor.set(0,h,t.width,t.height-h); t.scissorTest=h>0; } return F.on=true;
}
// Nothing has to be drawn twice that is wholly near or wholly out of focus. The one is left out of the soft picture, the other of the main one (F.gone, F.left), where the soft picture stands behind everything anyway
function focFar(rn,cam,t){   // the far part of the court, before the stands are drawn into the same picture t. With its near plane so far out all of it gets a smaller depth than anything in the stands, so that these come to lie behind it
  const F=FOC, e=cam.matrixWorld.elements, U=GFX.U, L=U.uLit.value, l=[L.x,L.y,L.z,L.w], px=U.uPix.value, end=F.s/(1-F.b), off=[], men=[[],[],[]], mask=cam.layers.mask, show=(k,v)=>{ for(const R of men[k]) R.g.visible=v; }; F.gone.length=F.left.length=0;
  for(const o of F.all) if(o.visible){ focSpan(o,e); if(F.d1<F.near) off.push(o); else if(F.d0>F.far) F.gone.push([o,o.layers.mask]); }
  for(const R of SOFT.rigs) if(R.g.visible){ const w=R.g.matrixWorld.elements, d=(e[12]-w[12])*e[8]+(e[13]-w[13]-1)*e[9]+(e[14]-w[14])*e[10]; men[d<F.near-1.2?0:d>end+1.2?2:1].push(R); if(d>F.far+1.2) F.left.push(R); }
  show(0,false); show(1,false); humLevel(2); show(2,false); show(1,true); humLevel(0); show(2,true); for(const o of off) o.layers.disable(L_OPEN);   // the simplest bodies for those who are nothing but spots of colour
  L.set(l[0]*(l[2]+1)/t.width,l[1]*(l[3]+1)/t.height,t.width-1,t.height-1); U.uPix.value=px*(l[3]+1)/t.height; F.U.uFocR.value.set(-1,0); focAt(1,1); for(const m of F.cover) m.alphaToCoverage=false;   // the floor looks up its light by the point of the picture
  cam.near=F.near; cam.updateProjectionMatrix(); cam.layers.set(L_OPEN); t.isWebGLMultisampleRenderTarget=false; rn.render(scene,cam); delete t.isWebGLMultisampleRenderTarget; cam.near=.1; cam.updateProjectionMatrix(); cam.layers.mask=mask;   // or three.js would bring the four samples to one already now, and a phone put the half-drawn picture aside and fetch it back
  for(const m of F.cover) m.alphaToCoverage=true; for(const o of off) o.layers.enable(L_OPEN); show(0,true); L.set(...l); U.uPix.value=px; focPlain();
}
function focAt(w,h){ const F=FOC, k=1/(F.b-F.a); F.U.uFoc.value.set((1-F.a)*k,F.s*k,1/w,1/h); }
function focMain(rn,cam,q,w,h){   // the main picture may begin. q: how wide the stands are blurred, in points of their picture
  const F=FOC, U=F.U, t=GFX.rt.g, m=GFX.rt.gm, r=Math.sqrt(Math.max(.2,q*q*.1225-GFX_SOFT4.half)); gfxQuad(rn,t.texture,m,r/t.width,r/t.height,16); U.tFoc.value=GFX.rt.gb.texture; U.tFocM.value=m.texture; U.tFocS.value=t.texture; U.uFocR.value.set(q/t.width,q/t.height); focAt(w,h);
  if(!F.back){ const B=GFX.back; F.plain=B.material; F.back=new THREE.ShaderMaterial({uniforms:Object.assign(F.plain.uniforms,U),vertexShader:F.plain.vertexShader,fragmentShader:FOC_BACK,depthTest:false,depthWrite:false,toneMapped:false}); } GFX.back.material=F.back; F.lens=cam.far; cam.far=F.far; cam.updateProjectionMatrix();
  for(const [o] of F.gone) o.layers.set(L_OPEN); for(const R of F.left) R.g.visible=false;
}
function focPlain(){ const U=FOC.U; U.uFoc.value.set(-1,0,1,1); U.uFocR.value.set(0,0); U.tFoc.value=U.tFocM.value=U.tFocS.value=null; }   // everything is drawn as ever again
function focDone(cam){ const F=FOC; focPlain(); GFX.back.material=F.plain; cam.far=F.lens; cam.updateProjectionMatrix(); for(const [o,m] of F.gone) o.layers.mask=m; for(const R of F.left) R.g.visible=true; F.gone.length=F.left.length=0; }

// ---------- shafts of light under the lamps ----------
function lookBeams(){
  const P=[],K=[],I=[], N=10, cone=(x,y,z,dx,dz,len,r0,r1)=>{ const b=P.length/3; for(let i=0;i<=N;i++){ const a=i/N*Math.PI*2, c=Math.cos(a), s=Math.sin(a); P.push(x+c*r0,y,z+s*r0, x+dx+c*r1,y-len,z+dz+s*r1); K.push(1,0); if(i<N) I.push(b+i*2,b+i*2+1,b+i*2+2,b+i*2+2,b+i*2+1,b+i*2+3); } };
  for(const s of [-1,1]) for(let j=0;j<5;j++) cone(s*17.5,12.5,-4.4+j*9.2,-s*4,(14-(-4.4+j*9.2))*.12,8.5,.22,1.9); for(const z of [-10.6,38.6]) for(const x of [-8.8,0,8.8]) cone(x,12.5,z,-x*.15,z<0?4:-4,8.5,.22,1.9);
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('k',new THREE.Float32BufferAttribute(K,1)); g.setIndex(I); g.computeVertexNormals();
  const m=new THREE.Mesh(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,toneMapped:false,blending:THREE.AdditiveBlending,vertexShader:'attribute float k; varying float vK; varying vec3 vN,vP; void main(){ vK=k; vN=normal; vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
    uniforms:{uShaft:{value:.42}},fragmentShader:'uniform float uShaft; varying float vK; varying vec3 vN,vP; void main(){ float e=abs(dot(normalize(vN),normalize(cameraPosition-vP))); float a=vK*vK*pow(e,1.6)*uShaft*smoothstep(1.,6.,distance(cameraPosition,vP)); gl_FragColor=vec4(vec3(.86,.94,1.)*a,a); }'})); m.frustumCulled=false; m.renderOrder=3; m.layers.set(L_STANDS); scene.add(m);
}

// ---------- the opening ----------
// Lights out, as before a big game: beams of light sweep the hall while the emblems turn on the floor, each side's half glows in its colour and the beams come to rest on its players,
// then the house lights come back row by row while the camera rises to the place it has during the game. The game waits until it is there; a touch cuts it short.
const INTRO={t:9,T:6.6,run:false,mid:2.25,rows:4.45,step:.21,fly:0};   // mid: down among the players; rows: the first row of lamps, step: from one row to the next; fly: the second at which it begins, below zero if the camera comes from outside (city.js)
function introStart(){ cutOff(); lastOff(); introEnd(); if(game.mode!=='game'||game.auto&&!INTRO.test) return; INTRO.t=INTRO.fly=cityGo()?-CITY.T:0; INTRO.men=null; INTRO.run=false; INTRO.from=INTRO.fly<0?1:BREAK.on?BREAK.dark:SHOWN.on?COVER.was||COVER.house:1; INTRO.soft=GFX.soft; const z=game.players.filter(p=>p.onCourt!==false).map(p=>p.z); INTRO.cz=game.full?14:z.reduce((a,v)=>a+v,0)/Math.max(1,z.length); INTRO.duo=introDuo(); }
// On half a court there is no toss: a game begins with two men face to face, one with the ball and one who guards him. The camera goes round them close by, from over the shoulder of the one with the ball to over that of the other, while the light comes on over the one and then the other.
// R: how far away it is (m), eye, look: how high it stands and looks, from, turn: where on the circle it is as it comes down (degrees, 0: both seen from the side) and how quickly it goes round (a second); key, rim: less light from the front and more from behind than in the other opening shot
const DUO={R:4.4,fov:30,eye:1.40,look:1.16,from:-20,turn:24,soft:4.6,key:.6,rim:1.8,haze:1.1,pale:.6};
function introDuo(){   // the middle between the two and the way from the one with the ball to the other
  const h=game.ball&&game.ball.holder; let o=null, m=4; if(game.full||!h) return null; for(const p of game.teams[1-h.team]){ const d=Math.hypot(p.x-h.x,p.z-h.z); if(d<m){ m=d; o=p; } } return o&&m>.2?{men:[h,o],x:(h.x+o.x)/2,z:(h.z+o.z)/2,nx:(o.x-h.x)/m,nz:(o.z-h.z)/m}:null;
}
function introMen(L){ const M=[], P=[...L].sort((a,b)=>a.z-b.z), o=P.length<3?2:0; for(let k=0;k<P.length;k+=2){ const q=P.slice(k,k+2).sort((a,b)=>b.x-a.x); q.forEach((p,i)=>{ M[o+k+i]=p; }); } return M; }   // whose lamp is which: the pairs along the court to the men along the court, each side to its side
function introHold(){ return INTRO.run&&INTRO.t<INTRO.T-.25; }   // only once pictures are being made (a camera cut, dt 10, does not count): a game run without drawing is never held
function introEnd(){ if(INTRO.t<INTRO.T){ if(INTRO.t<0) citySkip(); INTRO.t=INTRO.T; if(INTRO.soft!==undefined) GFX.soft=INTRO.soft; } }
function introCam(cam,dt){   // called after the game camera has found its place: bends the way towards it
  if(INTRO.t>=INTRO.T) return; if(dt>0&&dt<.5){ INTRO.run=true; INTRO.t+=dt; } if(INTRO.t>=INTRO.T){ GFX.soft=INTRO.soft; return; }
  const V=INTRO.V||(INTRO.V=[0,1,2,3,4].map(()=>new THREE.Vector3())), u=Math.max(0,INTRO.t), ease=x=>{ x=clamp(x,0,1); return x*x*x*(x*(x*6-15)+10); }, [a,b,c,d,e]=V, fov=cam.fov, cz=INTRO.cz;
  cam.getWorldDirection(c); b.copy(cam.position).addScaledVector(c,game.camMode==='behind'?9:18);   // what the game camera looks at: a place on the floor near the men, or the way there would lead past them
  const k=ease((u-INTRO.mid+.75)/1.5), q=ease((u-INTRO.rows+.1)/(INTRO.T-INTRO.rows)), r=u-INTRO.mid;
  { const z=INTRO.fly<0?Math.exp(-u*6.5):0; a.set(-7+u*1.6,17-u*.5+9*z,41-u*.9-6*z); c.set(0,11.6-u*.7-13*z,13); }   // under the roof; from outside it comes down steeply and levels out
  d.set(8.9-r*.25,1.75+r*.10,cz+1.1-r*.75); e.set(0,1.45,cz+.35-r*.25);     // beside the court, at the height of the players' eyes, on the side of the cameras: on the other one the benches are in the way
  const D=INTRO.duo; if(D){ const f=(DUO.from+DUO.turn*(r<2.1?r:2.1+.8*(1-Math.exp((2.1-r)/.8))))*Math.PI/180, m=D.nz>0?-1:1, p=Math.cos(f)*DUO.R*m, n=Math.sin(f)*DUO.R; d.set(D.x-D.nz*p+D.nx*n,DUO.eye,D.z+D.nx*p+D.nz*n); e.set(D.x,DUO.look,D.z); }
  a.lerp(d,k); a.x+=Math.sin(k*Math.PI)*5; c.lerp(e,k); a.lerp(cam.position,q); c.lerp(b,q); cam.position.copy(a); cam.lookAt(c); cam.fov=lerp(lerp(60,D?DUO.fov:46,k),fov,q);
  GFX.soft=lerp(lerp(.3,D?DUO.soft:3.4,k),INTRO.soft,q); GFX.near=lerp(.1,GFX.near,smooth(clamp((q-.7)/.25,0,1)));
}
addEventListener('pointerdown',()=>{ if(INTRO.t>INTRO.fly+.5) introEnd(); },true);

// Lights are only turned up and down, never added or taken away: that would have every surface compiled anew in the middle of the shot.
const SHOWN={on:false,rp:false,base:null,own:new Map(),beam:null};   // rp: turned down for a replay
function showLogos(){   // both emblems side by side, as the floor of light shows them and as a lamp throws them on the wood, where the dark ground does nothing. Each in a ring of its own
  const c=document.createElement('canvas'); c.width=1024; c.height=512; const g=c.getContext('2d'), fade=(...L)=>{ const q=g.createLinearGradient(0,-300,0,300); L.forEach((h,i)=>q.addColorStop(i/(L.length-1),h)); return q; };
  [['#ff7a1c','#ffd98a','BLAZE'],['#2f7bff','#bfe0ff','WOLVES']].forEach(([ink,pale,name],n)=>{ g.save(); g.translate(256+n*512,256); g.fillStyle='rgba(3,5,14,.93)'; g.beginPath(); g.arc(0,0,246,0,7); g.fill();
    const arc=(r,w,col,a=0,b=7)=>{ g.strokeStyle=col; g.lineWidth=w; g.beginPath(); g.arc(0,0,r,a,b); g.stroke(); }; arc(241,8,'#ffffff'); arc(196,3,ink); for(let i=0;i<4;i++) arc(218,16,ink,i*Math.PI/2+.62,i*Math.PI/2+.95); for(let i=0;i<72;i++) if([5,6,12,13].includes(i%18)) arc(218,14,pale,i/72*Math.PI*2-.008,i/72*Math.PI*2+.008);
    for(let k=0;k<4;k++) [...name].forEach((h,i)=>{ g.save(); g.rotate(k*Math.PI/2+(i-(name.length-1)/2)*.115); fitText(g,h,-11,-231,h==='W'?24:20,26,{col:'#ffffff',wide:2}); g.restore(); });
    if(n){ const q=g.createRadialGradient(0,0,60,0,0,190); q.addColorStop(0,'rgba(40,110,255,.55)'); q.addColorStop(1,'rgba(20,60,200,0)'); g.fillStyle=q; g.beginPath(); g.arc(0,0,190,0,7); g.fill(); wolfSign(g,0,-2,318,'#eaf4ff','#1656ff'); }
    else { const q=g.createRadialGradient(0,20,60,0,20,190); q.addColorStop(0,'rgba(255,90,20,.60)'); q.addColorStop(1,'rgba(200,20,10,0)'); g.fillStyle=q; g.beginPath(); g.arc(0,0,190,0,7); g.fill(); flameSign(g,0,-16,318,'#fff3d8',fade('#ff2d12','#ff5a14','#ffb52a'),fade('#c0101c','#7a0a18')); }
    g.restore(); }); const t=canvasTex(c); t.encoding=THREE.LinearEncoding; t.wrapS=THREE.RepeatWrapping; t.generateMipmaps=true; t.minFilter=THREE.LinearMipmapLinearFilter; return t;
}
function showInit(){   // once the hall stands and before anything is drawn
  const T=SHOWUP.tLogo; T.value=showLogos(); WORDS.push(()=>{ T.value.image=showLogos().image; T.value.needsUpdate=true; }); const S=SHOWN; S.lamps=[]; scene.traverse(o=>{ const m=o.material; if(!m||!m.isMeshBasicMaterial||m.map||S.lamps.includes(m)) return; if(m.color.r+m.color.g+m.color.b>2.6) S.lamps.push(m); });
  scene.traverse(o=>{ if(o.isMesh&&o.layers.mask===1<<L_BOTH&&(o.name==='scoreboard'||S.lamps.includes(o.material)&&new THREE.Box3().setFromObject(o).min.y>9)){ GFX.mid.push(o); if(o.name==='scoreboard'&&o.material.isMeshBasicMaterial&&o.material.map) GFX.leds.push(o.material); } });   // behind somebody seen from below, the lamps under the roof and the big scoreboard are as far out of focus as the seats
  for(const m of S.lamps){ m.onBeforeCompile=s=>{ s.uniforms.uHouse=SHOWUP.uHouse; s.vertexShader='varying float vHz;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n vHz=(modelMatrix*vec4(transformed,1.)).z;'); s.fragmentShader='varying float vHz; '+HOUSE_GLSL+'\n'+s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n diffuseColor.rgb*=max(house(vHz)-.02,.0);'); }; m.customProgramCacheKey=()=>'houselamp'; }
  showBeams();
}
// The beams. Each is one strip of lit haze that keeps its flat side turned to the lens; how bright it is from edge to edge is what a look through a round beam gives, so there are no walls to be seen and every point is drawn only once.
// The haze drifts and is thicker here than there, and a disc with holes that turns in front of the bulb cuts the coloured beams into rays. At the upper end hangs the lamp, a star that flares up when it points at the lens.
// Haze hides what is behind it as much as it shines (blendDst): however many beams cross, they keep their colours and never burn out to white. Where a beam falls on the seats, whoever sits there is lit in his own colours (uP)
const SHOW_INK=[[1,.84,.60],[1,.17,.05],[.10,.34,1]];   // the bulbs: white, the red of the Blaze, the blue of the Wolves
const SHOW_LAMP=i=>{ const s=i%2?-1:1, j=i>>1; return j%2?[s*12.4,18.5,1+j*6.5]:[s*5.5,15.1,1+j*6.5]; };   // three pairs hang on the long bars over the court, two under the oval screen (hallBuild, haloBuild, arena.js)
function showHaze(){   // r: haze, the same at opposite edges. g: what the disc with its six holes lets through, from one edge of the beam to the other, while it turns on by one hole
  const n=64, d=new Uint8Array(n*n*4), O=[[4,.5],[8,.3],[16,.2]].map(([p,k])=>[p,k,Array.from({length:p*p},(_,i)=>{ const h=Math.sin(i*127.1+p*311.7)*43758.5453; return h-Math.floor(h); })]);
  for(let y=0;y<n;y++) for(let x=0;x<n;x++){ let v=0, g=0; for(const [p,k,R] of O){ const u=x/n*p, w=y/n*p, a=Math.floor(u), b=Math.floor(w), s=smooth(u-a), t=smooth(w-b), q=(i,j)=>R[(j%p)*p+i%p]; v+=k*lerp(lerp(q(a,b),q(a+1,b),s),lerp(q(a,b+1),q(a+1,b+1),s),t); }
    const e=(x+.5)/n*2-1; for(let j=0;j<7;j++){ const o=j<6?(e-.70*Math.sin((y/n+j)*Math.PI/3))/.21:e/.24; g+=Math.sqrt(Math.max(0,1-o*o))*(j<6?.36:.44); } const o=(y*n+x)*4; d[o]=clamp((v-.5)*2.2+.5,0,1)*255; d[o+1]=Math.min(1,g)*255; d[o+3]=255; }
  const t=new THREE.DataTexture(d,n,n,THREE.RGBAFormat); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.magFilter=t.minFilter=THREE.LinearFilter; t.needsUpdate=true; return t;
}
function showBeams(){
  const S=SHOWN, N=SHOW_N, v3=()=>({value:Array.from({length:N},()=>new THREE.Vector3())}), U=S.U={uA:v3(),uC:v3(),uP:v3(),uB:{value:Array.from({length:N},()=>new THREE.Vector4(0,0,14,1))},uT:{value:0},uRay:{value:new Float32Array(N)},tHaze:{value:showHaze()}}, G=S.beam=new THREE.Group(); for(let i=0;i<N;i++) U.uA.value[i].set(...SHOW_LAMP(i));
  const net=quads=>{ const P=[],K=[],I=[]; for(let n=0;n<N;n++) for(const [a,b,z] of quads){ const o=P.length/3; P.push(-1,a,z, 1,a,z, 1,b,z, -1,b,z); K.push(n,n,n,n); I.push(o,o+1,o+2,o,o+2,o+3); } const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('k',new THREE.Float32BufferAttribute(K,1)); g.setIndex(I); return g; };
  const add=(g,o,order)=>{ const m=new THREE.Mesh(g,new THREE.ShaderMaterial(Object.assign({uniforms:U,transparent:true,depthWrite:false,side:THREE.DoubleSide,toneMapped:false,blending:THREE.CustomBlending},o))); m.frustumCulled=false; m.renderOrder=order; m.layers.set(L_MAIN); G.add(m); }, head=`attribute float k; uniform vec3 uA[${N}],uC[${N}],uP[${N}]; uniform vec4 uB[${N}]; uniform float uT,uRay[${N}];`;
  add(net([...Array.from({length:12},(_,i)=>[i/12*i/12,(i+1)/12*(i+1)/12,0]),[-1,1,1]]),{blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcColorFactor,   // short pieces near the lamp, where everything changes quickly; the last one is the lamp
    vertexShader:`${head} varying vec3 vQ,vC,vH,vK; void main(){ int i=int(k+.5); vec3 A=uA[i],d=uB[i].xyz-A,P,v; float l=length(d),t=position.y; d/=l;
      if(position.z<.5){ P=A+d*(l*t); float r=mix(.07,uB[i].w,t); v=P-cameraPosition; float z=length(v); vec3 s=cross(d,v); float q=max(length(s),1e-4); P+=s*(position.x*r/q); vQ=vec3(position.x*r,0.,r); vC=uC[i]*(min(z/q,2.2)*(.13+.87*exp(-t*3.4))*smoothstep(1.,.84,t)*smoothstep(1.,8.,z)); vH=vec3(P.x*.10+P.z*.07+uT*.010,P.y*.13-uT*.017,uT*.21+k*.37); vK=vec3(.55,uRay[i],1.6*exp(-t*2.6)); }
      else { v=cameraPosition-A; float z=length(v),f=max(dot(v/z,d),0.); f*=f*f; float r=.42+1.5*f; P=A+v/z*.35+(vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0])*position.x+vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1])*position.y)*r; vQ=vec3(position.xy*r,r); vC=uC[i]*(.35+1.3*f); vH=vec3(0.); vK=vec3(0.,0.,9.); }
      gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); }`,
    fragmentShader:'varying vec3 vQ,vC,vH,vK; uniform sampler2D tHaze; void main(){ vec2 q=vQ.xy/vQ.z; float e=max(1.-dot(q,q),0.),b=e*(.3+.7*e),h=1.+vK.x*(texture2D(tHaze,vH.xy).r*2.-1.); b=mix(b,texture2D(tHaze,vec2(q.x*.5+.5,vH.z)).g*(.35+.65*e),vK.y); e*=e; e*=e; gl_FragColor=vec4(sqrt(1.-exp(-vC*(h*(b+vK.z*e*e)))),1.); }'},8);
  add(net([[-1,1,0]]),{blendSrc:THREE.DstColorFactor,blendDst:THREE.OneFactor,depthTest:false,   // on the seats: the light doubles what is there. A round patch that lies on the slope, a little over their heads
    vertexShader:`${head} varying vec2 vQ; varying vec3 vC; void main(){ int i=int(k+.5); vec3 B=uB[i].xyz; vec2 b=vec2(9.,16.),m=vec2(B.x,B.z-14.),o=m-clamp(m,-b,b); o=normalize(o+vec2(1e-4,0.)); vec3 up=normalize(vec3(o.x*.85,.5,o.y*.85)),s=vec3(-o.y,0.,o.x); vec3 P=B+vec3(0.,.9,0.)+(s*position.x+up*position.y*1.15)*(uB[i].w*1.25); vQ=position.xy; vC=uP[i]; gl_Position=dot(vC,vC)>1e-5?projectionMatrix*viewMatrix*vec4(P,1.):vec4(2.,2.,2.,1.); }`,
    fragmentShader:'varying vec2 vQ; varying vec3 vC; void main(){ float e=max(1.-dot(vQ,vQ),0.); gl_FragColor=vec4(vC*(e*(2.-e)),0.); }'},7);
  scene.add(G);
}
function showSeat(x,z){ const u=Math.max(0,Math.abs(x)-BOWL.X+BOWL.R), w=Math.max(0,Math.abs(z-14)-BOWL.Z+BOWL.R), o=Math.hypot(u,w)-BOWL.R; return o>0?Math.min(o,BOWL.rows*BOWL.d)*BOWL.h/BOWL.d+.2:0; }   // how high the seats are there, 0: the floor
function showAim(i,x,z,r,c,k,haze,ray=0){   // lamp i on this place, r wide. c: its colour, k: how bright it is there, haze: how much of the beam hangs in the air, ray: how much it is cut into rays
  const U=SHOWN.U, y=showSeat(x,z), on=Math.min(1,y/.6); U.uA.value[i].set(...SHOW_LAMP(i)); U.uB.value[i].set(x,y+.02,z,r); U.uC.value[i].copy(c).multiplyScalar(haze); U.uP.value[i].copy(c).multiplyScalar(on*Math.min(1,k*.6)); U.uRay.value[i]=ray; SHOWUP.uSpot.value[i].set(x,z,r,k*(1-on)); SHOWUP.uSpotC.value[i].copy(c);
}
// What the lamps do while nobody is to be shown. The five pairs along the court move together, one a moment after the other, like the arms of one machine: out over the seats in a fan, crossed over the floor, round the two emblems, in long strokes from the floor up into the seats
const SHOW_FIG=[(s,j,u)=>[s*(14.2+1.6*Math.sin(u*.7+j*.9)),14+(j-2)*7.6+1.8*Math.sin(u*.5+j*1.3),1.9],(s,j,u)=>[-s*(4.4+1.1*Math.sin(u*.6+j*.8)),14+(j-2)*4.9,1.25],
  (s,j,u)=>{ const a=u*.7+j*1.257+(s>0?0:Math.PI), o=j<2?-7:j>2?7:0; return [2.7*Math.cos(a),14+o+2.7*Math.sin(a),1.1]; },(s,j,u)=>[s*(8.2-6.4*Math.cos(u*.8-j*.6)),14+(j-2)*6.4,1.5]];
SHOW_FIG.high=[SHOW_FIG[3],SHOW_FIG[0]];   // over somebody's head
function showFig(i,u,L){ const F=L||SHOW_FIG, T=6.5, s=i%2?-1:1, j=i>>1, v=u/T, n=Math.floor(v), k=smooth(clamp(((v-n)*T-(T-1.9)-j*.09)/1.5,0,1)), a=F[n%F.length](s,j,u), b=F[(n+1)%F.length](s,j,u); return [lerp(a[0],b[0],k),lerp(a[1],b[1],k),lerp(a[2],b[2],k)]; }
function showBase(){   // how bright everything is during the game
  const B=SHOWN.base={L:[],V:[],M:[],R:[[scene.fog.color,scene.fog.color.clone()]]};   // R: the roof, and the haze in front of it
   scene.traverse(o=>{ if(o.isLight) B.L.push([o,o.intensity]); const m=o.material; if(m&&m.isMeshBasicMaterial&&m.map&&o.layers.mask===1<<L_STANDS&&!ledTex.includes(m.map)) B.M.push([m,m.color.clone()]); if(m&&m.isMeshBasicMaterial&&!m.map&&m.fog&&o.layers.mask===1<<L_STANDS&&Math.max(m.color.r,m.color.g,m.color.b)<.5&&!B.R.some(q=>q[0]===m.color)) B.R.push([m.color,m.color.clone()]); if(m&&m.uniforms&&m.uniforms.uShaft) B.V.push([m.uniforms.uShaft,m.uniforms.uShaft.value]); });
  for(const U of [CROWD.U,typeof FANS!=='undefined'&&FANS.U]) if(U) for(const k of ['uSky','uGround','uKey','uGlow','uFolk']) if(U[k]&&!B.V.some(v=>v[0]===U[k])) B.V.push([U[k],U[k].value.clone()]); B.lamp=GFX.U.uLamp.value;
}
function showTint(p,r,g,b){ if(p.rig&&p.rig.g) p.rig.g.traverse(o=>{ const m=o.material; if(!m||!m.color||o===p.rig.cast) return; let c=SHOWN.own.get(m); if(!c) SHOWN.own.set(m,c=m.color.clone()); m.color.setRGB(c.r*r,c.g*g,c.b*b); }); }
function showSet(h,key,rim,sky,folk){   // h: the lamps, folk: the people in the seats; key: from the front, rim: from behind, sky: from everywhere, for whoever stands on the court
  const B=SHOWN.base; for(const [l,i] of B.L) l.intensity=i*(l.isHemisphereLight?sky:l===GFX.rim?rim:key); for(const [u,v] of B.V) if(typeof v==='number') u.value=v*h; else u.value.copy(v).multiplyScalar(folk); for(const [m,c] of B.M) m.color.copy(c).multiplyScalar(.30+.70*h); for(const [q,c] of B.R) q.copy(c).multiplyScalar(.16+.84*h); GFX.U.uLamp.value=B.lamp*h;
}
function showPlain(){ const S=SHOWN; if(S.tint){ GFX.rim.color.copy(S.tint[0]); GFX.fill.color.copy(S.tint[1]); S.tint=null; } }   // the lamps behind the men have no colour of their own during the game
function showOff(){ const S=SHOWN; if(!S.on) return; S.on=false; showPlain(); showSet(1,1,1,1,1); for(const [m,c] of S.own) m.color.copy(c); S.own.clear(); S.base=null; SHOWUP.uHouse.value.set(1,9); SHOWUP.uOn.value=0; for(const k of ['uC','uP']) for(const c of S.U[k].value) c.set(0,0,0); }
// The glass floor (floor.js) shines by itself, and whoever stands on it has its colour on his shoes, under his arms and under his chin, where the wood throws back a little warm light. In the dark of a show the floor is the brightest thing in the house.
// It is the lower half of the light that comes from everywhere, so the picture costs nothing more
const GLOW={k:1.5,out:new THREE.Vector3(.011,.055,.225),c:new THREE.Vector3(),q:new THREE.Vector3(),wood:null,at:0,cut:true};   // k: how many times what a floor of that light would give (HUM_FORM, human.js, takes half away again from whatever faces down); out: outside the three-point line it is always blue
function floorGlow(){
  const G=GLOW, U=GFX.U, c=GFX.hemi.groundColor, now=performance.now()/1000, dt=clamp(now-G.at,0,.1), q=G.q.set(0,0,0); G.at=now; if(!G.wood) G.wood=c.clone(); if(!GLASS.on||!U.uTeam||!G.k){ if(!G.cut) c.copy(G.wood); G.cut=true; return; }
  const T=U.uTeam.value, two=U.uTurn.value.w>.5, one=CUT.on&&CUT.S&&CUT.S.who, L=one?[one]:game.players; let n=0;   // the colour of the place where each of them stands; in a close-up, where he stands
  for(const p of L) if(p.onCourt!==false){ const z=game.flip?28-p.z:p.z, o=two&&z>14?3:0, d=Math.hypot(p.x,p.z-(p.z>14?28-RIM.z:RIM.z)), i=1-smooth(clamp((d-5)/3.5,0,1)), h=Math.exp(-d*d*.028); q.addScaledVector(G.out,1-i).addScaledVector(T[o],i*(1-h)).addScaledVector(T[o+1],i*h); n++; }
  if(!n){ q.copy(G.out); n=1; } const e=G.cut||one!==G.one?1:1-Math.exp(-dt*5), lit=SHOWUP.uOn.value>.5?lerp(.675,1,Math.min(1,SHOWUP.uHouse.value.x)):1, k=5.12*U.uLed.value*lit*G.k/Math.max(.01,GFX.hemi.intensity); G.one=one; G.cut=false; G.c.lerp(q.multiplyScalar(1/n),e); c.setRGB(G.c.x*k,G.c.y*k,G.c.z*k);
}
function showUpdateLights(){ showLamps(); floorGlow(); }   // from gfxRender, before every picture
// A replay looks the way television and the big games show it: the seats a good deal darker than the men, and those lit as for a close-up (gfxFill), with little light from everywhere, so that muscles and folds stand out. While play goes on the hall is as bright as ever; the wipe hides the change.
const RPL={house:.80,key:1,rim:1.4,sky:.55,folk:.56,vig:.14,wide:16,edge:.6};   // the first five as in showSet; vig: how much darker the corners are; wide: up to a picture so many metres wide the lamps are set up for one man; edge: how much of the two lamps behind him is used, for here men turn their backs to the lens as well, and pale skin must not go white
function replayLamps(){   // true while a replay is on the screen
  const S=SHOWN, R=RPL; if(RP.on<2){ if(S.rp){ S.rp=false; showOff(); } return false; } if(BREAK.on) breakOff(); if(!S.rp){ showOff(); S.rp=S.on=true; showBase(); showSet(R.house,R.key,R.rim,R.sky,R.folk); } return true;
}
function showLamps(){
  if(replayLamps()) return; if(SHOWN.U) SHOWN.U.uT.value=performance.now()/1000%3600;   // the haze drifts
  const S=SHOWN, u=INTRO.t, on=INTRO.run&&u<INTRO.T&&game.mode==='game'; if(BREAK.on&&(on||game.mode!=='game'&&game.mode!=='ended')) breakOff(); else if(breakLights()){ if(S.beam) S.beam.visible=!!GFX.T.post; return; } if(S.beam) S.beam.visible=!!GFX.T.post&&(on||game.mode==='menu'); if(COVER.wait&&game.mode==='menu'){ holdLights(); return; } if(COVER.on&&game.mode==='menu'){ coverLights(); return; } if(S.on&&!INTRO.run&&u<INTRO.T&&game.mode==='game') return;   // straight from the dark hall of the menu into the opening
  if(!on){ if(game.mode!=='game') introEnd(); showOff(); return; }   // in the menu the beams are drawn without light, so that they are ready
  if(!S.on){ S.on=true; showBase(); SHOWUP.uOn.value=1; } showPlain(); const st=x=>smooth(clamp(x,0,1)), rows=(u-INTRO.rows)/INTRO.step; let H=0; const dark=lerp(INTRO.from,.035,st((u-.08)/.30)); for(let k=0;k<6;k++) H+=lerp(dark,1,st((rows-k)/.45))/6; SHOWUP.uHouse.value.set(dark,rows);
  const pop=1+.16*Math.exp(-Math.pow((rows-5.6)/.7,2)), out=1-st((rows-1)/5), m=u-INTRO.mid, A=[st((m-.10)/.35),st((m-.95)/.35)], near=st((m+.55)/.7);   // A: is this side being shown yet
  const du=INTRO.duo?1-H:0; showSet(H*pop,Math.max(H*pop,.05+.80*near*(1-H)*(1-(1-DUO.key)*du)),Math.max(H*pop,.30+.75*near*(1+(DUO.rim-1)*du)),Math.max(H,.16),lerp(.05,1,H)*pop); const on2=game.players.filter(p=>p.onCourt!==false);
  for(const p of on2){ const t=p.team, a=lerp(lerp(.16,1,A[t]),1,Math.max(1-near,H)), k=near*(1-H)*.30; showTint(p,a*(t?1-k:1+k*.3),a*(1-k*.6),a*(t?1+k*.4:1-k)); }
  const mid=game.full?INTRO.cz:9.6; SHOWUP.uHalf.value.set(mid,A[0]*.62*out,A[1]*.62*out,u); const big=st((u-.35)/1.6), lo=st((u-.35)/.3)*(1-st((m+.15)/.6)); SHOWUP.uLogo.value.set(u*.9-1.2,(game.full?2.2:1.8)+big*(game.full?3.6:2.0),lo,game.full?7:4.4);   // on half a court one emblem lies in front of the basket, the other over the one at mid-court
  const fly=st((u-.30)/.35), W=INTRO.w||(INTRO.w=new THREE.Vector3()), M=INTRO.men||(INTRO.men=introMen(on2)); SHOWUP.swap=GLASS.on&&!game.full&&GLASS.near!==1;   // the floor of light has a colour of its own under the basket: that of the side which has the ball
  for(let i=0;i<SHOW_N;i++){ const p=M[i], hero=INTRO.duo&&INTRO.duo.men.includes(p), j=i>>1, s=i%2?-1:1, t=p?p.team:0, land=st((m+.35-j*.05)/.7), x=s*(8.0-6.6*Math.cos(u*2.1-j*.55)), z=14+(j-2)*6.2, I=fly*out*lerp(1,p?A[t]:0,land);   // long strokes from the floor up into the seats, one pair after the other; then every man has his own
    W.set(...SHOW_INK[j===2?0:(j>2)!==SHOWUP.swap?1:2]).lerp(INTRO.w1||(INTRO.w1=new THREE.Vector3(1,.96,.90)),hero?land*DUO.pale:land); showAim(i,p?lerp(x,p.x,land):x,p?lerp(z,p.z,land):z,lerp(1.5,.95,land),W,1.9*I,I*lerp(1.5,hero?DUO.haze:.46,land),(j===2?0:.7)*(1-land)); }
  game.cheer=Math.max(game.cheer||0,u<INTRO.rows?.45:.85);   // the hall is loud, and louder when the lights come back
}

// ---------- the show in the breaks ----------
// Between the quarters, at half-time and when the home side has won, the hall goes dark as it did before the game: beams wander over the seats, lamps follow whoever performs, the emblem turns on the floor.
// The lights come back, one row of lamps after the other, before play goes on.
const BREAK={on:false,k:0,t:0,back:0,at:0,dark:.12,go:new THREE.Vector4(0,1,14,0),to:new THREE.Vector3(),ink:[[1,.17,.05],[1,.84,.60],[.10,.34,1]]};   // k: what is on (breakShow); back: how long the lights have been coming back; go: whom the lamps follow, w: how many of them have found him
function breakShow(){   // 1: between the quarters, 2: half-time, 3: the home side has won, 0: nothing
  if(!CUT.use||CUT.skip||RP.on>0||game.auto&&!CUT.test) return 0; if(game.over) return CUT.on&&CUT.kind==='end'&&game.score[0]>game.score[1]?3:0; if(game.mode!=='game'||!game.qBreak||game.dead<1.5) return 0;
  const s=CUT.on&&CUT.S; return !s||s.hall||s.town||s.stunt||s.dance!==undefined?game.quarter===3?2:1:0;   // the hall, the mascot, the dancers in the middle of the court; who sits on a bench is shown in full light
}
function breakOff(){ const X=STUNT.fox; BREAK.on=false; if(X&&BREAK.dim) X.v[22]=BREAK.dim; showOff(); }
function breakLights(){   // true while it has its hands on the lamps
  const B=BREAK, S=SHOWN, now=performance.now()/1000, dt=game.paused?0:clamp(now-B.at,0,.1), k=B.on&&RP.on===1?B.k:breakShow(), g=B.go; B.at=now; if(B.on&&RP.on>1){ breakOff(); return false; }   // a replay shows what was, in the light there was: the wipe hides the change
  if(!B.on){ if(!k||S.on) return false; B.on=true; B.k=k; B.t=B.back=g.w=0; S.on=true; showBase(); SHOWUP.uOn.value=1; } B.t+=dt; if(!k||B.back>0) B.back+=dt*(CUT.skip?2.5:1);
  const st=x=>smooth(clamp(x,0,1)), u=B.t, rows=B.back>0?B.back/.15:-1, dark=lerp(1,B.dark,st(u/.5)), out=st((u-.2)/.5)*(1-st(rows/5)), X=STUNT.fox; if(X&&!B.dim) B.dim=X.v[22]; if(rows>6.6){ breakOff(); return true; }
  let H=0; for(let j=0;j<6;j++) H+=lerp(dark,1,st((rows-j)/.45))/6; const pop=1+.14*Math.exp(-Math.pow((rows-5.6)/.7,2)), h=(H-B.dark)/(1-B.dark), folk=lerp(.20,1,h)*pop; SHOWUP.uHouse.value.set(dark,rows); showPlain(); showSet(H*pop,lerp(.80,1,h)*pop,lerp(1.25,1,h),lerp(.35,1,h),folk);
  // whom the lamps follow
  const s=CUT.on&&CUT.S, F=s&&s.stunt?X:null, W=s&&s.dance!==undefined, q=s&&s.who, to=B.to; if(X) X.v[22]=F?B.dim*Math.max(1,.78/folk):B.dim;   /* the mascot is one of the crowd and would go dark with them: the lamps are on him */ if(F) to.set(F.x,F.y,F.z); else if(W) to.set(0,1,14); else if(q){ cutWorld(q.rx??q.x,q.rz??q.z,to); to.y=(q.ry??q.y??0)+1; }
  if(F||W||q){ const e=g.w<.03?1:1-Math.exp(-dt*10); g.x+=(to.x-g.x)*e; g.y+=(to.y-g.y)*e; g.z+=(to.z-g.z)*e; g.w=Math.min(1,g.w+dt*3); } else g.w=Math.max(0,g.w-dt*3);
  const both=B.k===2; SHOWUP.uHalf.value.set(both?14:0,.34*out,both?.34*out:0,u); SHOWUP.uLogo.value.set(u*.5,both?4.6:5.2,.9*out,both?7:14);
  const C=B.c||(B.c=new THREE.Vector3()); if(g.w<.03||!B.pick) B.pick=Array.from({length:SHOW_N},(_,i)=>i).sort((a,b)=>Math.abs(SHOW_LAMP(a)[2]-g.z)+(a%2)*.1-Math.abs(SHOW_LAMP(b)[2]-g.z)-(b%2)*.1); SHOWUP.swap=both&&GLASS.on&&GLASS.near!==1;
  for(let i=0;i<SHOW_N;i++){ const n=B.pick.indexOf(i), f=n<(W?5:3)?st(g.w):0, [ax,ay,az]=SHOW_LAMP(i), v=showFig(i,u*1.5,F||W||q?SHOW_FIG.high:null), a=u*.8+n*1.257, px=g.x+(W?1.6*Math.sin(a):0), pz=g.z+(W?2.3*Math.cos(a):0), l=ay/Math.max(4,ay-(W?0:g.y));   // the nearest three find him, or five go round the dancers: from the lamp through him and on to the floor
    C.set(...f>.5&&!W?SHOW_INK[0]:B.ink[both?i%3:(i>>1)%3]); const I=out*(f>0?lerp(1,W?1.1:.9,f):1); showAim(i,lerp(v[0],ax+(px-ax)*l,f),lerp(v[1],az+(pz-az)*l,f),lerp(v[2],W?1.25:1.1,f),C,1.9*I,I*lerp(q?lerp(1.4,.5,g.w):1.4,F||W?.20:.04,f),.7*(1-f)); }   // hardly any haze between a man and a lens close to him
  return true;
}

// ---------- the menu ----------
// The cover of the game: the home side at mid-court in front of a dark hall, seen from the height of their knees, so that the men are tall and the whole house stands behind them. First there is only the bright edge
// round everybody and the beams over the seats, then a lamp comes up in front of them. One of them dribbles, the others wait with folded arms or with their hands on the hips.
const COVER={on:false,wait:false,w:0,dip:0,t:0,cam:[6.7,.78,11.9],to:[0,1.39,12.9],fov:28,soft:2.6,house:.30,lamps:.26,key:.70,sky:.42,folk:.25,edge:9,warm:[1,.50,.22],cool:[.30,.55,1],
  men:[[[4.7,.29,-.10,'ball'],[6.0,.02,.10,'hips'],[5.9,.67,.22,'cross']],[[10.6,.17,.1],[10.0,.48,-.1,'hips'],[11.0,.90,.2,'cross']]],
  hold:{eye:[[-14.6,8.8,31.6],[-11.9,6.1,28.9]],time:24,to:[.5,3.0,11,3.8],fov:50,soft:.4,house:.07,folk:.28,half:.34,logo:5.2}};   // men: how far from the lens (m), where in the picture (from its middle to its edge: 1; the left part belongs to the buttons), how far turned away from it, what he does
function coverCast(){   // everybody to his place. A game that nobody plays: only its clock runs, for the ball and the hands
  const C=COVER, b=game.ball, [cx,cy,cz]=C.cam, dx=C.to[0]-cx, dz=C.to[2]-cz, l=Math.hypot(dx,dz), fx=dx/l, fz=dz/l, half=Math.tan(C.fov*Math.PI/360)*W/H; introEnd(); C.on=true; C.t=0; C.in=C.wait; C.wait=false; if(!C.in) C.w=0;
  game.teams.forEach((T,t)=>T.forEach((p,i)=>{ const [d,s,a,k]=C.men[t][i], r=s*half*d, x=cx+fx*d-fz*r, z=cz+fz*d+fx*r; resetP(p,x,z); rxClear(p); p.yaw=p.syaw=p.ryaw=Math.atan2(cx-x,cz-z)+a; p.rx=x; p.ry=0; p.rz=z; p.eye={x:cx,z:cz,y:cy+.35};
    if(k==='ball'){ b.holder=p; b.state='held'; } else if(k==='hips') rxPlay(p,'hips',{T:1e6}); else if(k==='cross') for(let j=0;j<2;j++) rxHand(p,j,{loc:true,firm:.9,x:j?-.085:-.095,y:j?.690:.700,z:j?.092:.118,nx:.1,ny:.25,nz:-.96,pole:[.75,-.62,.10],hand:'flat',w:1,up:.01,dn:.3,t1:1e6}); }));
}
function coverOff(){ const C=COVER; C.was=C.wait?C.hold.house:C.house; C.wait=false; LOOK.fade=1; if(!C.on) return; COVER.on=false; GFX.soft=.85; for(const p of game.players) rxClear(p); }
function coverCam(cam,dt){
  const C=COVER, t=C.t+=dt, a=t*.16, in_=.45*Math.exp(-t*.9); cam.fov=C.fov; cam.position.set(C.cam[0]+in_+.22*Math.sin(a),C.cam[1]+.05*Math.sin(a*.7),C.cam[2]+.34*Math.sin(a*.53)); cam.lookAt(C.to[0],C.to[1],C.to[2]+.12*Math.sin(a*.53)); GFX.soft=C.soft; LOOK.fade=C.in?smooth(clamp(t/.5,0,1)):1;
}
// Before the men are here (the download, then the rehearsal behind the curtain): the hall before a big game, seen from high up in a corner, so that the whole house shows. The house lights are down, each half of the floor
// glows in its side's colour, both emblems turn on it, beams wander over the floor and the seats. When the men are ready the picture goes dark for a moment (LOOK.fade) and comes back with them in front of the lens:
// no jump from a bright hall into a dark one.
function coverWait(cam,dt,ready){   // once a picture, in place of coverCam. true: it is dark now, put the men in their places
  const C=COVER, H=C.hold, t=C.w+=dt; if(!C.wait){ C.wait=true; C.dip=0; introEnd(); } C.dip=ready?C.dip+dt:0; LOOK.fade=1-smooth(clamp(C.dip/.32,0,1));
  const [a,b]=H.eye, q=.5-.5*Math.cos(t*Math.PI/H.time); cam.fov=H.fov; cam.position.set(lerp(a[0],b[0],q),lerp(a[1],b[1],q),lerp(a[2],b[2],q)); cam.lookAt(H.to[0],lerp(H.to[1],H.to[3],q),H.to[2]); GFX.soft=H.soft; return C.dip>.36;
}
function holdLights(){   // the lamps of the opening, before anybody is on the floor
  const S=SHOWN, C=COVER, H=C.hold, u=C.w, fly=smooth(clamp((u-.2)/1.2,0,1)), w=INTRO.w||(INTRO.w=new THREE.Vector3()), n=(CROWD.ready?1:0)+(FANS.ready?2:0)+(HUM.ready?4:0);
  if(S.on&&S.seen!==n) showOff(); S.seen=n;   // somebody has arrived since the lamps were counted: count again, or he stands there in full light
  if(!S.on){ S.on=true; showBase(); SHOWUP.uOn.value=1; } showPlain(); SHOWUP.uHouse.value.set(H.house,-1); showSet(H.house,.05,.30,.16,H.folk); SHOWUP.uHalf.value.set(14,H.half*fly,H.half*fly,u); SHOWUP.uLogo.value.set(u*.22,H.logo,fly,7); SHOWUP.swap=GLASS.on;   // on the floor of light the red half is the far one
  for(let i=0;i<SHOW_N;i++){ const j=i>>1, [x,z,r]=showFig(i,u), red=(j<2)===GLASS.on; w.set(...SHOW_INK[j===2?0:red?1:2]); showAim(i,x,z,r,w,1.7*fly,(j===2?.8:1.25)*fly,j===2?0:.7); }   // over each half the colour of its side
  game.cheer=.3;
}
function coverLights(){   // the same lamps as in the opening
  const S=SHOWN, C=COVER, u=C.t, st=x=>smooth(clamp(x,0,1)), fly=st((u-.10)/.9), face=st((u-.55)/.8), up=lerp(.35,1,face), U=S.U, P=game.players, w=INTRO.w||(INTRO.w=new THREE.Vector3());
  if(!S.on){ S.on=true; showBase(); SHOWUP.uOn.value=1; } if(!S.tint) S.tint=[GFX.rim.color.clone(),GFX.fill.color.clone()]; GFX.rim.color.setRGB(...C.warm); GFX.fill.color.setRGB(...C.cool);
  SHOWUP.uHouse.value.set(C.house*up,-1); showSet(C.lamps*up,C.key*face,1,C.sky*lerp(.25,1,face),C.folk*up); SHOWUP.uHalf.value.set(C.to[2],.20*face,.20*face,u); SHOWUP.uLogo.value.set(0,1,0,9);
  for(let i=0;i<SHOW_N;i++){ const p=P[i], j=i-P.length; if(p){ w.set(1,.95,.88); showAim(i,p.x,p.z,1.05,w,face*(p.team?.85:1.1),.05*face); U.uA.value[i].set(p.x*1.3-3.4,14.4,14+(p.z-14)*2.6); continue; }
    const k=.26+.05*j; showAim(i,-13.4-(j%3)+1.8*Math.sin(u*k+j*2),[26,6.5,19.5,0][j%4]+3.6*Math.sin(u*k*.8+j*1.9)+(1-fly)*9,1.9,w.set(...SHOW_INK[1+j%2]),fly,1.5*fly,.7); }   // a light for every man, the others over the seats
  game.cheer=.3;
}
function coverLamps(cam,x,z){   // from gfxFill: one lamp behind the men on each side, wherever the lens is
  const m=cam.matrixWorld.elements, n=Math.hypot(m[8],m[10])||1, bx=m[8]/n, bz=m[10]/n, c=Math.cos(2.35), s=Math.sin(2.35); for(const [o,k] of [[GFX.rim,s],[GFX.fill,-s]]){ o.position.set(x+(bx*c+bz*k)*10,7.3,z+(bz*c-bx*k)*10); o.target.position.set(x,1.3,z); o.intensity=COVER.edge; }
}
