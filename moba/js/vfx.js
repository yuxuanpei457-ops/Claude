// 特效的显卡部分：图集、粒子、动画片、地面印记、弧面、光束、拖尾。
// 每一层都是一个固定大小的实例化网格，加载时建好，放技能时只往里写数字，对局里不会再建材质或几何体。
(function (G) {
  const M = (G.M = G.M || {}), T = G.THREE; const R = Math.random;
  // 预乘透明度：同一层里既能画会发光的（透明度给得很小），也能画实心的
  const PRE = { transparent: true, depthWrite: false, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor };
  // 发光的东西太亮会被冲成白色，超过 2 的部分只留三成半，颜色才站得住
  const soft = (h) => (h > 2 ? 2 + (h - 2) * 0.35 : h);

  // —— 图集 ——
  // 包里每张图集拆成三张灰度图：覆盖、明暗、先后（或噪声）。在显卡上合成一张，一次只占一张原图的显存
  M.bakeVfx = function (r, q, V) {
    const U = { s: { value: null }, k: { value: new T.Vector3() } }, F = 'precision highp float; varying vec2 vU; uniform sampler2D s; uniform vec3 k; void main(){ gl_FragColor=vec4(texture2D(s,vU).r*k,1.); }', a = M.fsMat(F, U), b = Object.assign(M.fsMat(F, U), { transparent: true, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor });
    const an = Math.min(q > 0 ? 4 : 1, r.capabilities.getMaxAnisotropy()), ac = r.autoClear, out = {}, e = q > 0 ? 1 : 0.5; r.autoClear = false;
    for (const k of ['fly', 'spr', 'mark', 'band']) {
      const L = V[k], rt = new T.WebGLRenderTarget(L[0].width * e, L[0].height * e, { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, depthBuffer: false, anisotropy: k === 'mark' || k === 'band' ? an : 1, wrapS: k === 'band' ? T.RepeatWrapping : T.ClampToEdgeWrapping });
      L.forEach((im, i) => { const t = M.io.tex(im); U.s.value = t; U.k.value.set(+(i === 0), +(i === 1), +(i === 2)); M.fsPass(r, i ? b : a, rt); t.dispose(); }); out[k] = rt.texture;
    }
    a.dispose(); b.dispose(); r.setRenderTarget(null); r.autoClear = ac; return (M.VTEX = out);
  };

  // 往镜头方向挪一点深度，屏幕上的位置不变：竖着的图片下半截就不会被地面切掉
  const PUSH = 'vec4 near(vec4 mv,float d){ vec4 a=projectionMatrix*mv,b=projectionMatrix*(mv+vec4(0.,0.,d,0.)); return vec4(a.xy,b.z/b.w*a.w,a.w); }';
  const HIDE = 'gl_Position=vec4(2.,2.,2.,1.);';
  const inst = (max, n, names) => { const G0 = new T.InstancedBufferGeometry(), D = new Float32Array(max * n), B = new T.InstancedInterleavedBuffer(D, n); B.setUsage(T.DynamicDrawUsage); names.split('').forEach((k, i) => G0.setAttribute('i' + k, new T.InterleavedBufferAttribute(B, 4, i * 4))); return { G0, D, B }; };
  const put = (scene, G0, m, order) => { const o = new T.Mesh(G0, m); o.frustumCulled = false; o.renderOrder = order; scene.add(o); return o; };
  // 只上传改过的那一段
  const range = (B, a, n) => { if (B.clearUpdateRanges) { B.clearUpdateRanges(); if (n) B.addUpdateRange(a, n); } if (n) B.needsUpdate = true; };

  // —— 粒子 ——
  // 运动全在显卡上算，处理器只负责写入新粒子。sprite：静止小图；fly：带动画的爆炸、火、尘、水、气旋；now：每帧重写的那些（光环、绕着人转的东西）
  // 类别 0 有明暗的实物，1 发光，2 火苗，3 烟
  const N = 24;
  class Parts {
    constructor(scene, max, tex, kind, order) {
      this.max = max; this.i = 0; this.w0 = 0; this.wn = 0; this.t = 0; this.live = kind === 'now'; const fly = kind === 'fly', q = new T.PlaneGeometry(1, 1), I = inst(max, N, 'ABCDEF'); this.D = I.D; this.B = I.B; I.G0.index = q.index; I.G0.setAttribute('position', q.attributes.position); for (let i = 0; i < max; i++) { this.D[i * N + 3] = -99; this.D[i * N + 7] = 0.01; } this.G0 = I.G0; I.G0.instanceCount = this.live ? 0 : max; this.U = { uT: { value: 0 }, tS: { value: tex } };
      const vs = `uniform float uT; attribute vec4 iA,iB,iC,iD,iE,iF; varying vec4 vU,vC,vK; varying vec3 vF; ${PUSH}
        void main(){ float t=uT-iA.w,k=t/iB.w; vU=vC=vK=vec4(0.); vF=vec3(0.); if(t<0.||k>=1.){ ${HIDE} return; }
          float dr=iE.w,ex=exp(-dr*t),kd=floor(iE.x*.25),cl=mod(iE.x,4.),md=mod(iF.w,8.); vec3 v=iB.xyz,p=iA.xyz+(dr>.01?v*(1.-ex)/dr:v*t); p.y-=.5*iE.z*t*t*(dr>.01?.75:1.); if(iE.z>0.) p.y=max(p.y,.05+iD.x*.12); vec3 vel=v*ex; vel.y-=iE.z*t*.75;
          float e=1.-(1.-k)*(1.-k),s=iD.x*(1.+iD.y*e)*${fly ? '1.' : 'smoothstep(0.,.06,k+.02)'}; if(iD.y<=0.) s*=1.-k*k*${fly ? '0.' : '.75'}; vec2 q=position.xy; float a=iD.z+iD.w*t; vec3 w=p;
          ${fly ? `float m=iE.y<0.?-1.:1.; q.x*=m; if(kd<1.5) q.y+=.40; else if(kd>2.5&&kd<3.5) q.y+=.22; vec2 z=q*s; float c=cos(a),n=sin(a); q=vec2(z.x*c-z.y*n,z.x*n+z.y*c);`
      : `if(iE.y>0.){ vec3 vv=mat3(viewMatrix)*vel; float l=length(vv.xy); vec2 d=l>.01?vv.xy/l:vec2(0.,1.); q=d*q.x*(s+l*iE.y)*1.6+vec2(-d.y,d.x)*q.y*s; } else { vec2 z=q*s; if(md>.5&&md<1.5) z.x*=.28+.72*abs(cos(t*abs(iD.w)*1.7+iD.z*3.)); else if(md>1.5&&md<2.5){ z.x*=.25+.75*abs(sin(t*iD.w+iD.z*7.)); a=iD.z; } float c=cos(a),n=sin(a); q=vec2(z.x*c-z.y*n,z.x*n+z.y*c); }`}
          if(md>2.5&&md<3.5){ w+=vec3(q.x,0.,-q.y); gl_Position=near(viewMatrix*vec4(w,1.),.25); } else { vec4 mv=viewMatrix*vec4(p,1.); mv.xy+=q; gl_Position=near(mv,.15+.42*s); }
          vC=iC; vF=iF.rgb; vC.a*=smoothstep(0.,.05,k)*mix(1.,.35+.65*abs(sin(t*19.+iD.z*9.)),step(7.5,iF.w));
          ${fly ? `float n0=kd<.5?16.:12.,b=kd<.5?0.:4.+kd*12.,f=pow(k,.82)*(n0-1.),i=min(floor(f),n0-2.); vec2 uv=vec2(position.x+.5,.5-position.y); float j=b+i; vU=vec4((vec2(mod(j,8.),floor(j/8.))+uv)/8.,(vec2(mod(j+1.,8.),floor((j+1.)/8.))+uv)/8.); vK=vec4(kd,k,f-i,cl);` : 'vU.xy=(vec2(mod(kd,8.),floor(kd/8.))+vec2(position.x+.5,.5-position.y))/8.; vK=vec4(kd,k,0.,cl);'} }`;
      const fs = fly ? `uniform sampler2D tS; varying vec4 vU,vC,vK; varying vec3 vF; void main(){ vec3 t=mix(texture2D(tS,vU.xy).rgb,texture2D(tS,vU.zw).rgb,vK.z); float cov=t.r,k=vK.y,d=vK.x,oc=1.; if(cov<.006) discard; vec3 c=vC.rgb,c2=vF,o; float g=max(cov,.03);
          if(d<1.5){ float h=clamp(t.g/g,0.,1.),l=t.b/g; vec3 f=c*(h*.9+h*h*2.1)+dot(c,vec3(.34))*vec3(1.,.70,.36)*h*h*h*1.5; if(d<.5){ float q=1.-.52*smoothstep(.34,.72,k); o=(c2*(.22+1.05*l)*(1.-h*.7)*q+f)*cov; oc=q; } else { o=(c2*l*.35+f*(1.-k*.35))*cov; oc=.5; } }
          else if(d<2.5) o=c*(t.b*1.12+cov*.10)+c2*max(0.,cov-t.b)*.42;
          else if(d<3.5) o=c*(t.b*1.0+cov*.16)+c2*t.g*1.5;
          else { vec3 m=mix(c,c2,clamp(t.b/g,0.,1.)); o=m*(cov*.55+t.g*1.6); oc=.42; }
          float a=vC.a*(1.-smoothstep(.80,1.,k)); gl_FragColor=vec4(o*a,cov*a*oc); }`
        : `uniform sampler2D tS; varying vec4 vU,vC,vK; varying vec3 vF; void main(){ vec3 t=texture2D(tS,vU.xy).rgb; float cov=t.r,s=t.g,k=vK.y,cl=vK.w,a=vC.a; if(cov<.004) discard; vec3 c=vC.rgb,o;
          if(cl<.5){ o=mix(vF,c,s)*(.36+.86*s)*cov; a*=1.-pow(k,4.); gl_FragColor=vec4(o*a,cov*a); }
          else if(cl<1.5){ c=mix(c,vF,smoothstep(.12,.95,k)); o=c*(.78+.52*s)+dot(c,vec3(.32))*s*s*s*(vK.x<.5||vK.x>3.5&&vK.x<4.5?.8:.30); a*=1.-pow(k,1.8); gl_FragColor=vec4(o*cov*a,cov*a*(vK.x<.5||vK.x>5.5&&vK.x<6.5?.55:.26)); }
          else if(cl<2.5){ cov*=smoothstep(k*1.15-.32,k*1.15+.08,t.b); float h=s*(1.-k*.72); o=mix(vF,c,smoothstep(.02,.52,h))+vec3(1.,.62,.22)*h*h*dot(c,vec3(.30)); a*=1.-k*k; gl_FragColor=vec4(o*cov*a,cov*a*.62); }
          else { float d=smoothstep(k*1.25-.45,k*1.25+.10,t.b); o=(c*s*1.12+mix(vF,c,.4)*cov*.30)*d; a*=1.-pow(k,1.5); gl_FragColor=vec4(o*a,cov*d*a); } }`;
      this.mesh = put(scene, I.G0, new T.ShaderMaterial(Object.assign({ uniforms: this.U, vertexShader: vs, fragmentShader: fs }, PRE)), order);
    }
    add(kd, cl, x, y, z, vx, vy, vz, dl, life, c, h, a, s, grow, rot, vr, st, gr, drag, c2, h2, md) {
      if (this.live && this.i >= this.max) return; if (cl === 1 || cl === 2) h = soft(h); const D = this.D, o = this.i * N; D[o] = x; D[o + 1] = y; D[o + 2] = z; D[o + 3] = this.t + dl; D[o + 4] = vx; D[o + 5] = vy; D[o + 6] = vz; D[o + 7] = life; D[o + 8] = c.r * h; D[o + 9] = c.g * h; D[o + 10] = c.b * h; D[o + 11] = a; D[o + 12] = s; D[o + 13] = grow; D[o + 14] = rot; D[o + 15] = vr; D[o + 16] = kd * 4 + cl; D[o + 17] = st; D[o + 18] = gr; D[o + 19] = drag; D[o + 20] = c2.r * h2; D[o + 21] = c2.g * h2; D[o + 22] = c2.b * h2; D[o + 23] = md;
      if (this.live) this.i++; else { this.i = (this.i + 1) % this.max; this.wn++; }
    }
    tick(dt) { this.t += dt; this.U.uT.value = this.t; if (this.live) return; const B = this.B, n = Math.min(this.wn, this.max); if (!n) { range(B, 0, 0); return; } const a = this.w0 % this.max, e = a + n; if (e <= this.max) range(B, a * N, n * N); else { range(B, a * N, (this.max - a) * N); if (B.addUpdateRange) B.addUpdateRange(0, (e - this.max) * N); } this.w0 = this.i; this.wn = 0; }
    flush() { this.G0.instanceCount = this.i; range(this.B, 0, this.i * N); this.i = 0; } // 只有每帧重写的那层用
    clear() { if (this.live) { this.i = 0; this.G0.instanceCount = 0; return; } for (let i = 0; i < this.max; i++) this.D[i * N + 3] = -99; if (this.B.clearUpdateRanges) this.B.clearUpdateRanges(); this.B.needsUpdate = true; this.wn = 0; this.w0 = this.i; }
  }

  // —— 地面印记 ——
  // 0–27 是图案，顺着先后图一笔一笔显出来，前沿发亮，散的时候按噪声溶掉；64 起是长条（64 + 条带编号），沿着长度铺开；99 是一团柔和的暗影
  const flat = new T.PlaneGeometry(2, 2); flat.rotateX(-Math.PI / 2); const NS = 20;
  class Stamps {
    constructor(scene, max, V, order) {
      this.max = max; this.n = 0; const I = inst(max, NS, 'ABCDE'); this.D = I.D; this.B = I.B; I.G0.index = flat.index; I.G0.setAttribute('position', flat.attributes.position); this.geo = I.G0; I.G0.instanceCount = 0;
      this.mesh = put(scene, I.G0, new T.ShaderMaterial(Object.assign({ polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: { tM: { value: V.mark }, tB: { value: V.band }, tN: { value: M.TEX.detail } }, vertexShader: `attribute vec4 iA,iB,iC,iD,iE; varying vec4 vU,vC,vD,vE,vT; void main(){ vec2 u=vec2(position.x,position.z); float c=cos(iA.w),s=sin(iA.w),k=iB.z; vec2 q=u*iB.xy; vec3 p=iA.xyz+vec3(q.x*c+q.y*s,0.,-q.x*s+q.y*c); vC=iC; vD=iD; vE=iE; vU=vec4(u,q*.16+iB.w*7.);
          if(k<11.5) vT=vec4(mod(k,4.)*.25,floor(k*.25)*.25,.25,0.); else if(k<63.5){ float j=k-12.; vT=vec4(mod(j,8.)*.125,.75+floor(j*.125)*.125,.125,0.); } else if(k<90.) vT=vec4((k-64.)/16.,iB.y/iB.x/8.5,iB.w,1.); else vT=vec4(0.,0.,0.,2.); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: `uniform sampler2D tM,tB,tN; varying vec4 vU,vC,vD,vE,vT; void main(){ if(vT.w>1.5){ float a=pow(max(0.,1.-length(vU.xy)),1.25)*(1.-vD.w*vD.w)*vC.a; gl_FragColor=vec4(vC.rgb*a,a); return; } vec3 t; float y=vU.y*.5+.5,p=vD.x,od; if(vT.w<.5){ t=texture2D(tM,vT.xy+(vU.xy*.5+.5)*vT.z).rgb; od=t.b; } else { t=texture2D(tB,vec2(y*vT.y+vT.z,vT.x+(4.+(vU.x*.5+.5)*120.)/2048.)).rgb; od=y; t.r*=smoothstep(0.,.03,y)*smoothstep(1.,.97,y); }
          float n=texture2D(tN,vU.zw).r,e=p*1.16-od,rv=smoothstep(0.,.09,e),fr=rv*(1.-smoothstep(.02,.30,e))*step(p,.995),w=vD.w*1.35-.30,ds=smoothstep(w,w+.22,n),br=(1.-smoothstep(w+.10,w+.42,n))*step(.001,vD.w)*ds; float cov=t.r*rv*ds; if(cov<.004) discard; float l=t.g; vec3 o;
          if(vE.w<.5){ vec3 m=mix(vC.rgb,vE.rgb/max(vD.z,.01),clamp((vT.w<.5?smoothstep(.10,1.,length(vU.xy)):abs(vU.x))*.9+(1.-l)*.4-.05,0.,1.)); o=(m*(.36+.86*l)+dot(m,vec3(.33))*pow(l,6.)*.22)*vD.z*cov+vC.rgb*(fr*1.4+br*.8)*vD.z*t.r; float a=clamp((1.-exp(-cov*2.0))*.80,0.,1.); gl_FragColor=vec4(o*vC.a,a*vC.a*(1.-vD.y*.55)); }
          else { o=mix(vE.rgb,vC.rgb,l)*(.40+.85*l)*vD.z; if(vE.w>1.5) o+=vD.y*vec3(1.)*pow(l,5.); gl_FragColor=vec4(o*cov*vC.a,cov*vC.a); } }` }, PRE)), order);
    }
    // p 显出来多少，add 越大越透光，w 溶掉多少；md 0 发光，1 实心，2 湿的（带高光）
    put(k, x, y, z, sx, sz, rot, c, a, p, off, add, h, w, c2, h2, md) { if (this.n >= this.max) return; const D = this.D, o = this.n++ * NS; D[o] = x; D[o + 1] = y; D[o + 2] = z; D[o + 3] = rot; D[o + 4] = sx; D[o + 5] = sz; D[o + 6] = k; D[o + 7] = off; D[o + 8] = c.r; D[o + 9] = c.g; D[o + 10] = c.b; D[o + 11] = a; D[o + 12] = p; D[o + 13] = add; D[o + 14] = h; D[o + 15] = w; D[o + 16] = c2.r * h2; D[o + 17] = c2.g * h2; D[o + 18] = c2.b * h2; D[o + 19] = md; }
    flush() { this.geo.instanceCount = this.n; range(this.B, 0, this.n * NS); this.n = 0; }
  }

  // —— 弧面 ——
  // 一张极坐标网格弯成月牙、圆环、围墙、罩子、螺旋带和竖片，表面流着条带图案。0 月牙 1 平环 2 围墙 3 罩子 4 螺旋 5 竖片
  const NH = 28;
  class Shells {
    constructor(scene, max, V, order) {
      const A = 48, C = 6, P = [], X = []; for (let i = 0; i <= A; i++) for (let j = 0; j <= C; j++) P.push(i / A, j / C, 0); for (let i = 0; i < A; i++) for (let j = 0; j < C; j++) { const a = i * (C + 1) + j, b = a + C + 1; X.push(a, b, a + 1, a + 1, b, b + 1); }
      this.max = max; this.n = 0; const I = inst(max, NH, 'ABCDEFG'); this.D = I.D; this.B = I.B; I.G0.setAttribute('position', new T.Float32BufferAttribute(P, 3)); I.G0.setIndex(X); this.geo = I.G0; I.G0.instanceCount = 0;
      this.mesh = put(scene, I.G0, new T.ShaderMaterial(Object.assign({ side: T.DoubleSide, uniforms: { tB: { value: V.band }, tN: { value: M.TEX.detail } }, vertexShader: `attribute vec4 iA,iB,iC,iD,iE,iF,iG; varying vec4 vU,vC,vD,vF,vE; varying vec3 vN; ${PUSH}
        void main(){ float a=position.x,b=position.y,ty=iB.z,sp=iB.w,R=iE.x,W=iE.y,H=iE.z,th=(a-.5)*sp; vec3 p,n=vec3(0.,1.,0.);
          if(ty<.5){ float w=W*pow(max(0.,sin(3.14159*a)),.75)+.01,r=R-w*(1.-b); p=vec3(sin(th)*r,H*sin(b*3.14159),cos(th)*r); }
          else if(ty<1.5){ float r=max(0.,R-W*(1.-b)); p=vec3(sin(th)*r,H*b,cos(th)*r); }
          else if(ty<2.5){ float r=R+W*b; p=vec3(sin(th)*r,H*b,cos(th)*r); n=normalize(vec3(sin(th)*H,-W,cos(th)*H)+.0001); }
          else if(ty<3.5){ float f=mix(-W,1.5708-iE.w,b); p=vec3(sin(th)*cos(f)*R,sin(f)*H,cos(th)*cos(f)*R); n=normalize(p/vec3(R*R,H*H,R*R)+.0001); }
          else if(ty<4.5){ th=a*sp; float r=R*mix(1.,iE.w,a); p=vec3(sin(th)*r,H*a+W*(b-.5)*sin(3.14159*min(1.,a*1.04)),cos(th)*r); n=vec3(sin(th),0.,cos(th)); }
          else { p=vec3(W*b,H*b,(a-.5)*R); n=vec3(1.,0.,0.); }
          float c=cos(iB.y),s=sin(iB.y); p.xy=vec2(p.x*c-p.y*s,p.x*s+p.y*c); n.xy=vec2(n.x*c-n.y*s,n.x*s+n.y*c); c=cos(iB.x); s=sin(iB.x); p.yz=vec2(p.y*c-p.z*s,p.y*s+p.z*c); n.yz=vec2(n.y*c-n.z*s,n.y*s+n.z*c); c=cos(iA.w); s=sin(iA.w); p.xz=vec2(p.x*c+p.z*s,-p.x*s+p.z*c); n.xz=vec2(n.x*c+n.z*s,-n.x*s+n.z*c);
          vec4 mv=viewMatrix*vec4(iA.xyz+p,1.); vN=mat3(viewMatrix)*n; vE=vec4(-mv.xyz,ty<1.5?1.-b:b); vU=vec4(a*iF.x+iF.y,b,a,iG.x); vC=iC; vD=iD; vF=vec4(iF.z,iF.w,iG.z,iG.w); gl_Position=near(mv,iG.y); }`,
      fragmentShader: `uniform sampler2D tB,tN; varying vec4 vU,vC,vD,vF,vE; varying vec3 vN; void main(){ float b=vU.y,a=vU.z,tl=1.; if(vF.x>=0.){ float hd=(1.-pow(1.-vF.x,2.4))*1.25; tl=smoothstep(hd-.95,hd-.25,a)*smoothstep(hd+.02,hd-.02,a); }
          vec3 t=texture2D(tB,vec2(vU.x,(vD.w*128.+4.+b*120.)/2048.)).rgb; float n=texture2D(tN,vec2(vU.x*.31+.13,b*.42+vU.x*.07)).r,w=vF.y*1.35-.32; tl*=smoothstep(w,w+.24,n+.18*b); float cov=t.r*tl; float f=1.; if(vU.w>0.){ f=pow(1.-abs(dot(normalize(vN),normalize(vE.xyz))),1.6)*vU.w+(1.-min(1.,vU.w))*.8; }
          float l=t.g,ed=vF.w*smoothstep(.72,.95,b)*smoothstep(1.,.97,b)*tl*tl; vec3 m=mix(vC.rgb,vD.rgb,clamp(vE.w*.75+(1.-l)*.65-.18,0.,1.)),o=(m*(.34+1.1*l)*cov+(vC.rgb*.7+dot(vC.rgb,vec3(.33))*vec3(1.,.92,.8)*.6)*ed)*f; float al=clamp((cov+ed)*f,0.,1.)*vC.a; if(al<.003) discard; gl_FragColor=vec4(o*vC.a,al*vF.z); }` }, PRE)), order);
    }
    put(ty, x, y, z, yaw, tilt, roll, span, c, h, a, c2, h2, strip, Ra, W, H, x4, rep, off, sweep, dis, fres, push, occ, edge) {
      if (this.n >= this.max) return; h = soft(h); h2 = soft(h2); const D = this.D, o = this.n++ * NH; D[o] = x; D[o + 1] = y; D[o + 2] = z; D[o + 3] = yaw; D[o + 4] = tilt; D[o + 5] = roll; D[o + 6] = ty; D[o + 7] = span; D[o + 8] = c.r * h; D[o + 9] = c.g * h; D[o + 10] = c.b * h; D[o + 11] = a; D[o + 12] = c2.r * h2; D[o + 13] = c2.g * h2; D[o + 14] = c2.b * h2; D[o + 15] = strip; D[o + 16] = Ra; D[o + 17] = W; D[o + 18] = H; D[o + 19] = x4; D[o + 20] = rep; D[o + 21] = off; D[o + 22] = sweep; D[o + 23] = dis; D[o + 24] = fres; D[o + 25] = push; D[o + 26] = occ; D[o + 27] = edge;
    }
    flush() { this.geo.instanceCount = this.n; range(this.B, 0, this.n * NH); this.n = 0; }
  }

  // —— 光束 ——
  const NB = 20;
  class Beams {
    constructor(scene, max, V, order) {
      const S = 14, P = [], X = []; for (let i = 0; i <= S; i++) { P.push(i / S, -1, 0, i / S, 1, 0); if (i < S) { const a = i * 2; X.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
      this.max = max; this.i = 0; this.t = 0; const I = inst(max, NB, 'ABCDE'); this.D = I.D; this.B = I.B; I.G0.setAttribute('position', new T.Float32BufferAttribute(P, 3)); I.G0.setIndex(X); for (let i = 0; i < max; i++) { this.D[i * NB + 3] = -99; this.D[i * NB + 7] = 0.01; } I.G0.instanceCount = max; this.U = { uT: { value: 0 }, tB: { value: V.band }, tN: { value: M.TEX.detail } };
      // 0 普通光束，1 从地面往上的光柱，2 按条带图案画（丝线、闪电、针脚）
      this.mesh = put(scene, I.G0, new T.ShaderMaterial(Object.assign({ uniforms: this.U, vertexShader: `uniform float uT; attribute vec4 iA,iB,iC,iD,iE; varying vec2 v; varying vec4 vC,vK,vE; float h(float x){ return fract(sin(x*91.7)*43758.5); } float nz(float x){ float i=floor(x),f=fract(x); return mix(h(i),h(i+1.),f)*2.-1.; }
        void main(){ float k=(uT-iA.w)/iB.w; v=vec2(0.); vC=vK=vE=vec4(0.); if(k<0.||k>=1.){ ${HIDE} return; } vec3 A=(viewMatrix*vec4(iA.xyz,1.)).xyz,B=(viewMatrix*vec4(iB.xyz,1.)).xyz; float x=position.x; vec3 p=mix(A,B,x),d=normalize(B-A),n=normalize(cross(d,normalize(p))); float sd=iD.z+floor(uT*28.); p+=n*iD.y*sin(3.14159*x)*(nz(x*5.+sd*7.)*.7+nz(x*13.+sd*3.)*.35); float w=iD.x*(iD.w>.5?1.:1.-k*.6); p+=n*position.y*w; v=vec2(x,position.y); vC=iC; vK=vec4(k,iD.w,iD.z,distance(A,B)/max(.05,iD.x*17.)); vE=iE; gl_Position=projectionMatrix*vec4(p,1.); }`,
      fragmentShader: `uniform float uT; uniform sampler2D tB,tN; varying vec2 v; varying vec4 vC,vK,vE; void main(){ float y=abs(v.y),k=vK.x,a; vec3 c=vC.rgb; if(vK.y>1.5){ vec3 t=texture2D(tB,vec2(v.x*vK.w+vK.z,(vE.w*128.+4.+(v.y*.5+.5)*120.)/2048.)).rgb; a=t.r*smoothstep(0.,.03,v.x)*smoothstep(1.,.97,v.x)*(1.-k*k); c=mix(vE.rgb,c,clamp(t.g*1.4,0.,1.))*(.6+1.6*t.g); gl_FragColor=vec4(c*a*vC.a,min(1.,a)*vC.a*.7); return; }
        if(vK.y>.5){ float s=texture2D(tN,vec2(v.y*.21+vK.z,v.x*.12-uT*.55)).r; a=pow(max(0.,1.-y),1.5)*(.45+1.3*smoothstep(.35,.7,s))*pow(1.-v.x,1.35)*smoothstep(0.,.03,v.x); a*=smoothstep(0.,.12,k)*(1.-k*k); c=mix(c,vE.rgb,v.x)+c*pow(max(0.,1.-y*1.6),4.); } else { a=pow(max(0.,1.-y),2.2)*smoothstep(0.,.03,v.x)*smoothstep(1.,.97,v.x)*(1.-k*k); c=c*(1.+.5*pow(max(0.,1.-y),4.))+dot(c,vec3(.4))*pow(max(0.,1.-y*2.2),3.); } gl_FragColor=vec4(c*a*vC.a,min(1.,a*1.2)*vC.a*.66); }` }, PRE)), order);
    }
    add(x0, y0, z0, x1, y1, z1, c, h, w, life, jag, mode, dl, c2, h2, strip) { h = soft(h); const D = this.D, o = this.i * NB; D[o] = x0; D[o + 1] = y0; D[o + 2] = z0; D[o + 3] = this.t + (dl || 0); D[o + 4] = x1; D[o + 5] = y1; D[o + 6] = z1; D[o + 7] = life; D[o + 8] = c.r * h; D[o + 9] = c.g * h; D[o + 10] = c.b * h; D[o + 11] = 1; D[o + 12] = w; D[o + 13] = jag; D[o + 14] = R(); D[o + 15] = mode; D[o + 16] = c2.r * h2; D[o + 17] = c2.g * h2; D[o + 18] = c2.b * h2; D[o + 19] = strip || 0; this.i = (this.i + 1) % this.max; this.dirty = 1; }
    tick(dt) { this.t += dt; this.U.uT.value = this.t; if (this.dirty) { this.dirty = 0; range(this.B, 0, this.max * NB); } }
    clear() { for (let i = 0; i < this.max; i++) this.D[i * NB + 3] = -99; this.dirty = 1; }
  }

  // —— 拖尾 ——
  // 每条 18 节，宽面朝着镜头；st 是条带编号，-1 用柔和的流光，-2 是墨
  const TN = 18, VN = TN * 2;
  class Trails {
    constructor(scene, max, V, order) {
      const n = max * VN, X = [], U = new Float32Array(n * 2); this.max = max; this.P = new Float32Array(n * 3); this.C = new Float32Array(n * 4); this.E = new Float32Array(n * 4); this.S = new Float32Array(n * 2); for (let r = 0; r < max; r++) for (let i = 0; i < TN; i++) { const a = (r * TN + i) * 2; U.set([i / (TN - 1), -1, i / (TN - 1), 1], a * 2); if (i < TN - 1) X.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
      const G0 = (this.geo = new T.BufferGeometry()), at = (a, k) => { const b = new T.BufferAttribute(a, k); b.setUsage(T.DynamicDrawUsage); return b; }; this.at = [at(this.P, 3), at(this.C, 4), at(this.E, 4), at(this.S, 2)]; ['position', 'aC', 'aE', 'aS'].forEach((k, i) => G0.setAttribute(k, this.at[i])); G0.setAttribute('uv', new T.BufferAttribute(U, 2)); G0.setIndex(X); this.L = Array.from({ length: max }, () => ({ on: 0, p: new Float32Array(TN * 3), d: new Float32Array(TN) })); this.any = 1;
      this.mesh = put(scene, G0, new T.ShaderMaterial(Object.assign({ side: T.DoubleSide, uniforms: { uT: M.uTime, tB: { value: V.band }, tN: { value: M.TEX.detail } }, vertexShader: 'attribute vec4 aC,aE; attribute vec2 aS; varying vec4 vC,vE; varying vec4 v; void main(){ v=vec4(uv,aS); vC=aC; vE=aE; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
        fragmentShader: `uniform float uT; uniform sampler2D tB,tN; varying vec4 vC,vE,v; void main(){ float y=abs(v.y),t=v.x,a; vec3 c=vC.rgb; if(vC.a<.003) discard; if(vE.w>-.5){ vec3 b=texture2D(tB,vec2(v.z,(vE.w*128.+4.+(v.y*.5+.5)*120.)/2048.)).rgb; float n=texture2D(tN,vec2(v.z*.4,v.y*.2+.4)).r; a=b.r*smoothstep(0.,.45,t+n*.35-.12)*vC.a; c=mix(vE.rgb,c,clamp(b.g*1.35,0.,1.))*(.5+1.5*b.g); gl_FragColor=vec4(c*a,a*v.w); return; }
        float n=texture2D(tN,vec2(t*.35-uT*1.1,v.y*.09+.3)).r; a=pow(max(0.,1.-y),1.3)*pow(t,1.4)*(.45+1.1*smoothstep(.3,.7,n)); c=mix(vE.rgb,c,smoothstep(.05,.7,t)); if(vE.w<-1.5){ gl_FragColor=vec4(c*a*vC.a,min(1.,a*1.6)*vC.a); return; } c=c*a+dot(c,vec3(.35))*pow(max(0.,1.-y*2.),2.)*pow(t,4.); gl_FragColor=vec4(c*vC.a,min(1.,a*1.3)*.7*vC.a); }` }, PRE)), order);
    }
    // rep 每米重复几次图案，flow 图案往后流的速度，occ 遮住背景的程度，tail 尾巴收到多细
    get(c, h, w, o) { const t = this.L.find((q) => !q.on); if (!t) return null; o = o || {}; t.on = 1; t.first = 1; t.c = c; t.h = soft(h); t.w = w; t.c2 = o.c2 || c; t.h2 = o.h2 === undefined ? t.h * 0.7 : o.h2; t.st = o.st === undefined ? -1 : o.st; t.step = o.step || 0.2; t.rep = o.rep || 0.5; t.flow = o.flow || 0; t.occ = o.occ === undefined ? 0.35 : o.occ; t.tail = o.tail === undefined ? 0.25 : o.tail; t.off = R(); t.a = 1; t.fade = o.fade || 4.5; t.len = 0; return t; }
    head(t, x, y, z) { const p = t.p, d = t.d; if (t.first) { t.first = 0; for (let i = 0; i < TN; i++) { p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z; d[i] = 0; } } const e = (TN - 1) * 3, f = e - 3, l = Math.hypot(x - p[f], y - p[f + 1], z - p[f + 2]); if (l > t.step) { p.copyWithin(0, 3); d.copyWithin(0, 1); d[TN - 2] = d[TN - 1]; p[e] = x; p[e + 1] = y; p[e + 2] = z; d[TN - 1] = d[TN - 2]; } else { p[e] = x; p[e + 1] = y; p[e + 2] = z; d[TN - 1] = d[TN - 2] + l; } }
    end(t) { if (t && t.on) t.on = 2; }
    tick(dt, cam) {
      let any = 0; const P = this.P, C = this.C, E = this.E, S = this.S, X = cam.x, Y = cam.y, Z = cam.z;
      for (let r = 0; r < this.max; r++) {
        const t = this.L[r]; if (!t.on) { if (t.z) { for (let i = 0; i < VN; i++) C[(r * VN + i) * 4 + 3] = 0; t.z = 0; any = 1; } continue; } any = 1; t.z = 1; t.off -= t.flow * dt; if (t.on === 2) { t.a -= dt * t.fade; if (t.a <= 0) { t.on = 0; t.a = 0; } } const p = t.p, al = Math.max(0, t.a);
        for (let i = 0; i < TN; i++) {
          const j = Math.min(TN - 2, i), a = j * 3, dx = p[a + 3] - p[a], dy = p[a + 4] - p[a + 1], dz = p[a + 5] - p[a + 2], x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2], vx = X - x, vy = Y - y, vz = Z - z; let nx = dy * vz - dz * vy, ny = dz * vx - dx * vz, nz = dx * vy - dy * vx; const l = Math.hypot(nx, ny, nz) || 1, w = t.w * (t.tail + (1 - t.tail) * i / (TN - 1)) / l; nx *= w; ny *= w; nz *= w; const o = (r * TN + i) * 2, u = t.d[i] * t.rep + t.off;
          P[o * 3] = x - nx; P[o * 3 + 1] = y - ny; P[o * 3 + 2] = z - nz; P[o * 3 + 3] = x + nx; P[o * 3 + 4] = y + ny; P[o * 3 + 5] = z + nz;
          for (let s = 0; s < 2; s++) { const q = (o + s) * 4; C[q] = t.c.r * t.h; C[q + 1] = t.c.g * t.h; C[q + 2] = t.c.b * t.h; C[q + 3] = al; E[q] = t.c2.r * t.h2; E[q + 1] = t.c2.g * t.h2; E[q + 2] = t.c2.b * t.h2; E[q + 3] = t.st; S[(o + s) * 2] = u; S[(o + s) * 2 + 1] = t.occ; }
        }
      }
      if (any || this.any) for (const a of this.at) a.needsUpdate = true; this.any = any;
    }
    clear() { for (const t of this.L) t.on = 0; }
  }
  M.VL = { PRE, soft, Parts, Stamps, Shells, Beams, Trails };
})(typeof window !== 'undefined' ? window : globalThis);
