// 画面底层：环境光照、程序化贴图烘焙、材质、后期（泛光、调色、锐化）。
(function (G) {
  const M = (G.M = G.M || {}), T = G.THREE;
  M.uTime = { value: 0 };

  // —— 全屏三角形，烘焙和后期共用 ——
  const tri = new T.BufferGeometry(); tri.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const fsCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), fsMesh = new T.Mesh(tri), fsScene = new T.Scene(); fsMesh.frustumCulled = false; fsScene.add(fsMesh);
  const FSV = 'varying vec2 vU; void main(){ vU=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
  const pass = (r, mat, rt) => { fsMesh.material = mat; r.setRenderTarget(rt); r.render(fsScene, fsCam); };
  const fsMat = (frag, uniforms, defines) => new T.ShaderMaterial({ vertexShader: FSV, fragmentShader: frag, uniforms: uniforms || {}, defines: defines || {}, depthTest: false, depthWrite: false, toneMapped: false });

  // —— 可无缝平铺的噪声 ——
  const NOISE = `
    float h1(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
    vec2 h2(vec2 p){ return vec2(h1(p+3.7),h1(p.yx+91.3)); }
    float vn(vec2 p,float P){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); vec2 a=mod(i,P),b=mod(i+1.,P); return mix(mix(h1(a),h1(vec2(b.x,a.y)),f.x),mix(h1(vec2(a.x,b.y)),h1(b),f.x),f.y); }
    float fbm(vec2 u,float P){ float s=0.,a=.5; for(int i=0;i<6;i++){ s+=a*vn(u*P+float(i)*17.,P); P*=2.; a*=.5; } return s; }
    float vn2(vec2 p,vec2 P){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec2 a=mod(i,P),b=mod(i+1.,P); return mix(mix(h1(a),h1(vec2(b.x,a.y)),f.x),mix(h1(vec2(a.x,b.y)),h1(b),f.x),f.y); }
    float ridge(vec2 u,float P){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*(1.-abs(vn(u*P+float(i)*9.,P)*2.-1.)); P*=2.; a*=.52; } return s; }
    float sB(float i,float j){ return i+.62*(h1(vec2(mod(i,5.),j+11.))-.5); }
    // 返回：到边缘距离、编号、到中心距离
    vec3 cell(vec2 u,float P,float j){ vec2 p=u*P,n=floor(p),f=fract(p),mg,mr; float md=8.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),o=.5+(h2(mod(n+g,P))-.5)*j,r=g+o-f; float d=dot(r,r); if(d<md){md=d;mr=r;mg=g;} } float e=8.; for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){ vec2 g=mg+vec2(x,y),o=.5+(h2(mod(n+g,P))-.5)*j,r=g+o-f; if(dot(mr-r,mr-r)>.0001) e=min(e,dot(.5*(mr+r),normalize(r-mr))); } return vec3(e,h1(mod(n+mg,P)+5.),sqrt(md)); }
  `;
  // 每种地表输出 颜色(近似 sRGB) + 高度
  const TILE = {
    grass: `vec3 col=vec3(0.); float H=0.; float cl=fbm(u,4.); vec3 c0=vec3(.17,.27,.12), c1=vec3(.36,.50,.19), c2=vec3(.56,.62,.27); col=mix(c0*.8,c0,cl); 
      for(int L=0;L<5;L++){ float P=26.+float(L)*7.; vec2 p=u*P+float(L)*3.3,n=floor(p),f=fract(p); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),id=mod(n+g,P)+float(L)*31.; vec2 r=h2(id); float a=(h1(id+9.)-.5)*2.6+1.57; vec2 d=vec2(cos(a),sin(a)); vec2 q=f-g-r; float t=clamp(dot(q,d),-.75,.75); float w=.12*(1.-abs(t)/.78); float s=length(q-d*t); if(s<w){ float hh=.25+float(L)*.13+.12*t/.75+.1*r.x; if(hh>H){ H=hh; vec3 b=mix(c1,c2,r.y*.65+.25*(t/.75)+.15*cl-.1); col=mix(c0,b,.35+.62*hh)*(.78+.3*smoothstep(w,0.,s)); } } } }
      float fl=h1(floor(u*40.)); H=max(H,cl*.2);`,
    // 错缝铺的条石：每排石料宽窄不一，部分从中间断开，圆角、缺口、裂纹、青苔各自随机
    stone: `vec2 w=u+.007*(vec2(fbm(u,8.),fbm(u+.37,8.))-.5); float ry=w.y*7., j=mod(floor(ry),7.), fy=fract(ry); float rx=w.x*5.+h1(vec2(j,1.7)), i0=floor(rx); float c0=i0; if(rx<sB(i0,j)) c0=i0-1.; else if(rx>=sB(i0+1.,j)) c0=i0+1.; float bl=sB(c0,j), br=sB(c0+1.,j), dx=min(rx-bl,br-rx)/5., dy=min(fy,1.-fy)/7.; float id=h1(vec2(mod(c0,5.)+3.,j+7.)); if(id>.55&&br-bl>.8){ float m=mix(bl,br,.36+.28*fract(id*13.)); dx=min(dx,abs(rx-m)/5.); id=fract(id*7.3+step(m,rx)*.37); } vec2 ee=vec2(dx,dy)*8.; float e=ee.x+ee.y-length(ee);
      float n=fbm(u,12.),n2=fbm(u+.2,40.); float wob=(fbm(u+.63,30.)-.5)*.05; float bev=smoothstep(.006,.055,e+wob); float tilt=(h1(vec2(id*91.,3.))-.5)*.18; H=bev*(.68+tilt+.17*n+.08*n2); float cr=smoothstep(.026,.0,abs(vn(u*17.+id*40.,17.)-.5))*step(.91,id)*step(.03,e); H-=cr*.16; float chip=smoothstep(.60,.70,fbm(u+.6,22.))*smoothstep(.13,.03,e); H-=chip*.16; float pit=smoothstep(.70,.80,fbm(u+.44,48.)); H-=pit*.05;
      vec3 b=mix(vec3(.40,.41,.415),vec3(.575,.56,.525),id); b=mix(b,vec3(.46,.495,.53),h1(vec2(id*17.,1.))*.7); b=mix(b,vec3(.52,.465,.39),step(.80,h1(vec2(id*57.,7.)))*.6); b*=.68+.46*n+.18*n2; b*=1.-.30*cr-.12*pit; col=mix(vec3(.325,.305,.245)*(.72+.6*n2),b,smoothstep(.0,.034,e+wob)); float moss=smoothstep(.12,.0,e)*smoothstep(.50,.64,fbm(u+.8,6.)); col=mix(col,vec3(.235,.30,.125)*(.7+.6*n2),moss*.75); float st=smoothstep(.52,.75,fbm(u+.15,7.)); col=mix(col,col*vec3(.80,.77,.70),st*.7);`,
    soil: `float n=fbm(u,5.),n2=fbm(u+.31,24.),n3=fbm(u+.7,60.); H=.22*n+.16*n2+.05*n3; col=mix(vec3(.27,.20,.135),vec3(.50,.405,.28),clamp(n*.55+n2*.35+n3*.25,0.,1.)); float gv=smoothstep(.55,.7,fbm(u+.12,9.)); col=mix(col,vec3(.40,.35,.27)*(.75+.5*n3),gv*.5); for(int L=0;L<3;L++){ float P=L==0?11.:L==1?23.:41.; vec3 v=cell(u+float(L)*.13,P,.9); float s=step(L==0?.82:.66,v.y); float rr=.17+.20*fract(v.y*37.); rr*=1.+.25*(vn(u*P*3.,P*3.)-.5); float d=1.-smoothstep(rr*.86,rr,v.z); if(d*s>0.){ float dome=sqrt(max(0.,1.-v.z*v.z/(rr*rr))); H=max(H,.24+.55*dome*(L==0?1.:L==1?.62:.38)); vec3 pc=mix(vec3(.36,.345,.32),vec3(.62,.585,.52),fract(v.y*53.)); pc=mix(pc,vec3(.46,.36,.27),step(.8,fract(v.y*91.))); col=mix(col,pc*(.72+.4*n2+.12*dome),d); } else { col*=1.-.35*s*smoothstep(rr*1.35,rr,v.z); } }`,
    rock: `vec2 w=u+.07*(vec2(fbm(u,3.),fbm(u+.41,3.))-.5); float an=vn2(w*vec2(2.,9.),vec2(2.,9.))*.5+vn2(w*vec2(5.,19.)+3.,vec2(5.,19.))*.28+vn2(w*vec2(11.,37.)+7.,vec2(11.,37.))*.14+.1*fbm(u,16.); float t=an*7.5; float te=(floor(t)+smoothstep(.0,.42,fract(t)))/7.5; float bl=vn2(w*vec2(7.,5.)+1.7,vec2(7.,5.)); float cr=ridge(w+.2,4.); float fis=smoothstep(.86,.97,cr); H=.62*te+.20*bl+.16*fbm(u+.3,22.)-.34*fis; float band=vn2(vec2(w.x,w.y*13.),vec2(1.,13.)); col=mix(vec3(.235,.225,.225),vec3(.60,.565,.51),clamp(H*1.05-.02,0.,1.)); col=mix(col,vec3(.50,.415,.31)*(.7+.5*te),.42*smoothstep(.52,.78,band)); col=mix(col,vec3(.40,.43,.47)*(.7+.5*te),.35*smoothstep(.45,.2,band)); col*=.72+.36*fbm(u+.9,30.)+.1; col*=1.-.55*fis; float li=smoothstep(.62,.74,fbm(u+.55,13.)); col=mix(col,vec3(.47,.50,.33),li*.28);`,
    wave: `float a=fbm(u,5.),b=fbm(u.yx+.37,9.); H=.55*a+.45*(1.-abs(b*2.-1.)); col=vec3(a,b,H);`,
    // r 粗糙起伏 g 织纹 b 划痕 a 卷草纹
    detail: `float n=fbm(u,8.); vec2 q=u*64.; float wv=(.5+.5*sin(q.x*6.2832))*step(.5,fract(q.y*.5+floor(q.x)*.5))+(.5+.5*sin(q.y*6.2832))*step(.5,fract(q.x*.5+floor(q.y)*.5+.5)); float sc=0.; for(int i=0;i<4;i++){ float P=20.+float(i)*12.; float a=vn(vec2(u.x*3.+u.y*P,float(i)),P); sc=max(sc,smoothstep(.93,1.,vn(vec2(u.y*P*2.+u.x*4.,u.x*3.+float(i)*7.),P*2.))); }
      vec2 c=fract(u*4.)-.5; float a=atan(c.y,c.x),r=length(c); float sw=abs(sin(a*2.+r*17.)); float orn=smoothstep(.22,.1,sw)*smoothstep(.5,.44,r)*smoothstep(.05,.09,r); orn=max(orn,smoothstep(.03,.012,abs(r-.46))); orn=max(orn,smoothstep(.07,.05,r)); col=vec3(n,wv*.5,sc); H=orn;`,
  };
  M.TEX = {};
  M.bakeTextures = function (r, q) {
    const size = q > 1 ? 1024 : q > 0 ? 1024 : 512; const an = Math.min(q > 0 ? 8 : 2, r.capabilities.getMaxAnisotropy());
    const mk = (n) => { const t = new T.WebGLRenderTarget(n, n, { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, depthBuffer: false, anisotropy: an }); return t; };
    for (const k in TILE) {
      const n = k === 'detail' || k === 'wave' ? 512 : size, A = mk(n), m = fsMat(`precision highp float; varying vec2 vU; ${NOISE} void main(){ vec2 u=vU; vec3 col=vec3(.5); float H=0.; { ${TILE[k].replace(/^vec3 col=vec3\(0\.\); float H=0\.;/, '')} } gl_FragColor=vec4(clamp(col,0.,1.),clamp(H,0.,1.)); }`); pass(r, m, A); m.dispose(); M.TEX[k] = A.texture;
      if (k !== 'detail') { const N = mk(n), s = { grass: 3.2, stone: 5.5, soil: 4.6, rock: 7.5, wave: 5 }[k], ro = { grass: '.88', stone: 'mix(.92,.52,smoothstep(.45,.9,h))', soil: 'mix(.96,.7,smoothstep(.35,.7,h))', rock: 'mix(.95,.72,h)', wave: 'h' }[k]; const mn = fsMat(`precision highp float; varying vec2 vU; uniform sampler2D t; uniform float px; void main(){ float h=texture2D(t,vU).a; vec2 d=vec2(texture2D(t,vU-vec2(px,0.)).a-texture2D(t,vU+vec2(px,0.)).a, texture2D(t,vU-vec2(0.,px)).a-texture2D(t,vU+vec2(0.,px)).a)*${s.toFixed(1)}*${(n / 1024).toFixed(2)}; float ao=0.; for(int i=0;i<8;i++){ float a=float(i)*.785; ao+=max(0.,texture2D(t,vU+vec2(cos(a),sin(a))*px*9.).a-h); } vec3 nn=normalize(vec3(d,1.)); gl_FragColor=vec4(nn.xy*.5+.5, ${ro}, clamp(1.-ao*.42,0.,1.)); }`, { t: { value: A.texture }, px: { value: 1 / n } }); pass(r, mn, N); mn.dispose(); M.TEX[k + 'N'] = N.texture; }
    }
    r.setRenderTarget(null);
  };

  // —— 环境反射：晴空、暖阳、云带、地面反光 ——
  M.makeEnv = function (r, mode) {
    const s = new T.Scene(), sky = new T.Mesh(new T.SphereGeometry(50, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, vertexShader: 'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: mode === 'hall' ? `varying vec3 d; void main(){ vec3 n=normalize(d); vec3 c=mix(vec3(.05,.045,.07),vec3(.16,.2,.34),smoothstep(-.3,.9,n.y)); c+=vec3(5.5,3.9,2.3)*smoothstep(.86,.97,dot(n,normalize(vec3(.65,.55,.6)))); c+=vec3(1.0,2.0,4.2)*smoothstep(.84,.98,dot(n,normalize(vec3(-.8,.35,-.4)))); c+=vec3(1.5,1.2,.9)*smoothstep(.93,.99,dot(n,normalize(vec3(-.5,.75,.6)))); gl_FragColor=vec4(c,1.); }` : `varying vec3 d; void main(){ vec3 n=normalize(d); vec3 c=mix(vec3(1.05,1.0,.92),vec3(.30,.50,.92),pow(max(n.y,0.),.55)); c=mix(vec3(.20,.21,.15),c,smoothstep(-.12,.06,n.y)); float cl=sin(n.x*7.+n.y*9.)*sin(n.z*6.-n.y*5.); c+=vec3(.35)*smoothstep(.2,.8,cl)*smoothstep(.05,.4,n.y); c+=vec3(9.,7.2,4.6)*smoothstep(.965,.992,dot(n,normalize(vec3(-.48,.78,.40)))); gl_FragColor=vec4(c,1.); }` })); s.add(sky);
    const p = new T.PMREMGenerator(r), t = p.fromScene(s, 0.02, 0.1, 100).texture; p.dispose(); sky.geometry.dispose(); sky.material.dispose(); return t;
  };

  // —— 单位材质：一个着色器覆盖布、皮、金属、皮革、头发、木、釉、石、丝 ——
  // 种类编号写在顶点属性 aMat 里
  M.MK = { cloth: 0, skin: 1, gold: 2, steel: 3, leather: 4, hair: 5, wood: 6, glaze: 7, stone: 8, silk: 9, ornate: 10, face: 11, crystal: 12, tile: 13, leaf: 14, scale: 15 };
  const MATV = `attribute vec4 aGM; varying float vGlow; varying float vMat; varying vec3 vOP; varying vec3 vON; varying vec2 vFUv;\n`;
  const MATF = `varying float vGlow; varying float vMat; varying vec3 vOP; varying vec3 vON; varying vec2 vFUv; uniform float uFlash; uniform vec3 uRim; uniform vec3 uTint; uniform float uFade; uniform float uTime; uniform sampler2D uDet; uniform sampler2D uFace;
    float gM; float gR; vec2 gH; float isK(float k){ return step(abs(vMat-k),.5); } float h1f(float x){ return fract(sin(x*12.9898)*43758.5453); }\n`;
  M.matCount = 0;
  function unitMat(o = {}) {
    const m = new T.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 1, side: o.side === undefined ? T.DoubleSide : o.side, transparent: !!o.transparent });
    const U = (m.userData.U = { uFlash: { value: 0 }, uRim: { value: new T.Color(o.rim || '#bfe0ff') }, uTint: { value: new T.Color('#ffffff') }, uFade: { value: 1 }, uTime: M.uTime, uDet: { value: M.TEX.detail || null }, uFace: { value: o.face || M.white } });
    const war = o.war && M.WARF, cr = o.creep, soft = (m.userData.soft = !!(war && !cr && M.msaa)); // 有多重采样时用覆盖率做半透明，没有噪点
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U, war ? M.WU : null); let vs = MATV; if (cr) vs += 'attribute vec3 aPivot; attribute vec2 aSwing; attribute vec4 aInst; varying vec4 vInst;\nvec3 swing(vec3 p, vec3 c, float a){ float s=sin(a), k=cos(a); vec3 q=p-c; return vec3(q.x, q.y*k-q.z*s, q.y*s+q.z*k)+c; }\n'; if (war) vs += 'varying vec3 vWP;\n'; if (o.face || o.fuv) vs += 'attribute vec2 aFUv;\n'; if (o.sway) vs += 'uniform float uTime;\n';
      let v = vs + s.vertexShader; if (cr) v = v.replace('#include <beginnormal_vertex>', 'float sw = aSwing.x*sin(aInst.x)*aInst.y + aSwing.y*aInst.z; vInst=aInst; vec3 objectNormal = swing(normal, vec3(0.), sw);').replace('#include <begin_vertex>', 'vec3 transformed = swing(position, aPivot, sw);'); if (o.sway) v = v.replace('#include <begin_vertex>', '#include <begin_vertex>\n vec3 ip=instanceMatrix[3].xyz; float swk=max(0.,position.y-.6)*.03; transformed.x+=sin(uTime*1.3+ip.x*.7+position.y*1.3)*swk+sin(uTime*4.1+position.x*9.+ip.z)*swk*.25; transformed.z+=cos(uTime*1.1+ip.z*.8)*swk;');
      v = v.replace('#include <fog_vertex>', `#include <fog_vertex>\n vGlow=aGM.y/255.; vMat=aGM.x; vOP=position; vON=normal; vFUv=${o.face || o.fuv ? 'aFUv' : 'vec2(0.)'};` + (war ? '\n vec4 wp4=vec4(transformed,1.);\n#ifdef USE_INSTANCING\n wp4=instanceMatrix*wp4;\n#endif\n vWP=(modelMatrix*wp4).xyz;' : '')); s.vertexShader = v;
      let f = MATF + (cr ? 'varying vec4 vInst;\n' : '') + (war ? M.WARF : '') + s.fragmentShader;
      f = f.replace('#include <color_fragment>', `
        #include <color_fragment>
        ${soft ? '' : 'if(uFade<.995){ vec2 q=floor(mod(gl_FragCoord.xy,4.)); float b=mod(q.x*2.+q.y*3.+mod(q.x*q.y,2.)*5.,8.)/8.; if(b>=uFade) discard; }'}
        { vec3 an=abs(vON); vec2 du=an.x>.65?vOP.zy:an.y>.75?vOP.xz:vOP.xy; ${o.big ? 'du*=.42;' : ''} vec4 A=texture2D(uDet,du*1.6), B=texture2D(uDet,du*4.7+.3);
          float k=vMat; vec3 vc=vColor.rgb*vColor.rgb; vec3 c=diffuse*vc; float n=A.r,n2=B.r; vec2 bu=du*1.6; vec4 bm=vec4(0.);
          if(k<.5){ gM=0.; gR=.86; bm=vec4(.55,.10,0.,0.); c*=.74+.34*n+.20*B.g; }
          else if(k<1.5){ gM=0.; gR=.50; c*=.95+.10*n; }
          else if(k<2.5){ gM=1.; gR=.24+.2*n2; bm=vec4(.12,0.,0.,.32); c=mix(c,vec3(1.,.70,.28),.45)*(.94-.22*A.a+.12*n); }
          else if(k<3.5){ gM=.96; gR=.27+.25*n2+.1*A.b; bm=vec4(.16,0.,-.10,0.); c=c*(.70+.35*n)*.95; }
          else if(k<4.5){ gM=0.; gR=.50+.25*n2; bu=du*4.7; bm=vec4(.42,0.,0.,0.); c*=.72+.45*n2; }
          else if(k<5.5){ bu=vec2(du.x*9.,du.y*.7); vec4 S=texture2D(uDet,bu); gM=.05; gR=.36+.2*S.r; bm=vec4(.30,0.,0.,0.); c*=.62+.75*S.r; }
          else if(k<6.5){ bu=vec2(du.x*7.,du.y*.6); vec4 S=texture2D(uDet,bu); gM=0.; gR=.62; bm=vec4(.45,0.,0.,0.); c*=.6+.75*S.r; }
          else if(k<7.5){ gM=.0; gR=.10+.10*n; bm=vec4(.05,0.,0.,.06); c*=.84+.28*n; }
          else if(k<8.5){ gM=0.; gR=.82+.14*n2; bm=vec4(1.25,0.,0.,0.); c*=.54+.56*n+.32*n2; }
          else if(k<9.5){ vec4 S=texture2D(uDet,du*3.1+.17); gM=.08; gR=.44-.12*S.a; bu=du*3.1+.17; bm=vec4(.10,0.,0.,.035); c*=.86+.18*n; c=mix(c,min(c*1.28+.015,vec3(1.)),S.a*.42); }
          else if(k<10.5){ gM=.97; gR=mix(.34+.2*n2,.20,A.a); bm=vec4(.10,0.,0.,.50); c=mix(c*(.70+.35*n),vec3(1.,.70,.30),A.a*.85); }
          else if(k<11.5){ gM=0.; gR=.50; ${o.face ? 'vec4 fc=texture2D(uFace,vFUv); c=mix(c,fc.rgb*fc.rgb,fc.a);' : ''} }
          else if(k<12.5){ gM=.1; gR=.06; bm=vec4(.3,0.,0.,0.); }
          else if(k<13.5){ vec2 tp=vFUv; float has=step(.001,tp.y), fy=fract(tp.y), cx=abs(fract(tp.x)-.5)*2.; float ridge=smoothstep(.62,.0,cx), lap=smoothstep(.0,.22,fy); gM=0.; gR=.44+.26*n2; bm=vec4(.22,0.,0.,0.); c*=.62+.45*n; c*=mix(1.,(.42+.68*ridge)*(.45+.60*lap)*(.92+.22*h1f(floor(tp.y)*7.+floor(tp.x))),has); }
          else if(k<14.5){ gM=0.; gR=.62; c*=.8+.35*n; }
          else { vec2 p=vFUv; float rw=floor(p.y); vec2 q=vec2(fract(p.x+.5*mod(rw,2.))-.5,fract(p.y)); float d=length(vec2(q.x*1.75,(q.y-1.)*1.02)); float e=smoothstep(1.0,.66,d); gM=.22; gR=.24+.2*n2; c*=.50+.62*e+.12*n; c+=c*.35*smoothstep(.75,.35,d); }
          ${o.cheap ? 'gH=vec2(0.);' : 'vec2 bx=dFdx(bu), by=dFdy(bu); float h0=dot(texture2D(uDet,bu),bm); gH=vec2(dot(texture2D(uDet,bu+bx),bm)-h0,dot(texture2D(uDet,bu+by),bm)-h0)*step(dot(bx,bx)+dot(by,by),.03);'}
          diffuseColor.rgb=c; }`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(gR,.05,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gM;')
        .replace('#include <normal_fragment_maps>', o.cheap ? '' : `{ vec3 vp=-vViewPosition; vec3 sx=dFdx(vp), sy=dFdy(vp); vec3 R1=cross(sy,normal), R2=cross(normal,sx); float dt=dot(sx,R1)*faceDirection; vec2 dh=gH*.0125; vec3 gr=sign(dt)*(dh.x*R1+dh.y*R2); normal=normalize(abs(dt)*normal-gr); }`)
        .replace('#include <opaque_fragment>', `
        { vec3 vCl=vColor.rgb*vColor.rgb; vec3 vd=normalize(vViewPosition); float nv=saturate(dot(normal,vd)); float rim=pow(1.-nv,3.2); vec3 base=diffuseColor.rgb;
          float skn=isK(1.)+isK(11.); outgoingLight+=base*skn*vec3(.14,.045,.03)*(1.-nv); outgoingLight=mix(outgoingLight,base*vec3(1.16,.98,.92),isK(11.)*.36+isK(1.)*.24); outgoingLight+=base*isK(9.)*pow(1.-nv,1.6)*.55; 
          outgoingLight+=uRim*rim*${o.rimK === undefined ? '.55' : o.rimK.toFixed(2)}*(.35+.65*saturate(normal.y*.6+.5));
          outgoingLight=mix(outgoingLight, vCl*vCl*.9+vCl*(1.25+.25*sin(uTime*2.3+vOP.y*3.))+pow(1.-nv,2.)*vCl*1.3, vGlow);
          outgoingLight*=uTint; outgoingLight=mix(outgoingLight, vec3(1.9,1.65,1.35), ${cr ? 'vInst.w' : 'uFlash'}*.55); ${war ? 'outgoingLight=warMix(outgoingLight);' : ''} }
        ${soft ? 'gl_FragColor=vec4(outgoingLight,uFade);' : '#include <opaque_fragment>'}`);
      s.fragmentShader = f;
    };
    m.customProgramCacheKey = () => ['u', cr ? 'c' : '', war ? 'w' : '', o.face ? 'f' : o.fuv ? 'v' : '', o.big ? 'b' : '', o.sway ? 's' : '', o.cheap ? 'q' : '', soft ? 'm' : '', o.rimK].join('|'); return m;
  }
  // 半透明只在需要时打开，平时按不透明画，手机显卡最省力
  M.setFade = (mat, f) => { const v = f > 0.98 ? 1 : f; mat.userData.U.uFade.value = v; if (mat.userData.soft) mat.alphaToCoverage = v < 1; };
  // 投影用的材质按 实例、骨骼、普通 三类分开，避免同一帧里反复检查着色器
  const DM = {}; M.depthMat = (k) => DM[k] || (DM[k] = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }));
  M.unitMat = unitMat; M.toon = unitMat; { const d = new Uint8Array([255, 255, 255, 0]); M.white = new T.DataTexture(d, 1, 1); M.white.needsUpdate = true; }

  // —— 后期 ——
  // 主画面渲染到一张固定大小的 HDR 贴图；降分辨率时只缩小绘制区域（scale），不重新分配显存，所以不会卡
  class Post {
    constructor(r, q) {
      this.r = r; this.q = q; this.scale = 1; this.bloomOn = q > 0; const lin = { minFilter: T.LinearFilter, magFilter: T.LinearFilter }; const [type, samples] = Post.pick(r, q > 0 ? 4 : 0), o = { type, depthBuffer: false, ...lin }; this.hdr = type === T.HalfFloatType;
      this.main = new T.WebGLRenderTarget(4, 4, { type, samples, ...lin }); this.main.scissorTest = true; this.b = [0, 1, 2].map(() => [new T.WebGLRenderTarget(4, 4, o), new T.WebGLRenderTarget(4, 4, o)]);
      this.mB = fsMat(`varying vec2 vU; uniform sampler2D t; uniform vec2 px,uS; vec3 s(vec2 o){ vec3 c=min(texture2D(t,min(vU*uS+o*px,uS-px)).rgb,vec3(14.)); float l=max(c.r,max(c.g,c.b)); return c*smoothstep(${this.hdr ? '1.0,2.1' : '.86,1.'},l)/(1.+l*.10); } void main(){ gl_FragColor=vec4((s(vec2(-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.)))*.25,1.); }`, { t: { value: null }, px: { value: new T.Vector2() }, uS: { value: new T.Vector2(1, 1) } });
      this.mD = fsMat('varying vec2 vU; uniform sampler2D t; uniform vec2 px; void main(){ gl_FragColor=(texture2D(t,vU+px*vec2(-1.))+texture2D(t,vU+px*vec2(1.,-1.))+texture2D(t,vU+px*vec2(-1.,1.))+texture2D(t,vU+px))*.25; }', { t: { value: null }, px: { value: new T.Vector2() } });
      this.mG = fsMat('varying vec2 vU; uniform sampler2D t; uniform vec2 d; void main(){ vec3 c=texture2D(t,vU).rgb*.227; c+=(texture2D(t,vU+d*1.385).rgb+texture2D(t,vU-d*1.385).rgb)*.316; c+=(texture2D(t,vU+d*3.23).rgb+texture2D(t,vU-d*3.23).rgb)*.0703; gl_FragColor=vec4(c,1.); }', { t: { value: null }, d: { value: new T.Vector2() } });
      this.U = { t: { value: null }, b0: { value: null }, b1: { value: null }, b2: { value: null }, px: { value: new T.Vector2() }, uS: { value: new T.Vector2(1, 1) }, uGray: { value: 0 }, uHurt: { value: 0 }, uVig: { value: 0.3 }, uExp: { value: 1 }, uAsp: { value: 2 }, uShock: { value: [new T.Vector4(), new T.Vector4()] }, uTime: M.uTime };
      this.mC = fsMat(`varying vec2 vU; uniform sampler2D t,b0,b1,b2; uniform vec2 px,uS; uniform float uGray,uHurt,uVig,uExp,uTime,uAsp; uniform vec4 uShock[2];
        vec3 aces(vec3 v){ v=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*v; vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.4329510)+.238081; v=a/b; return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*v,0.,1.); }
        vec3 S(vec2 u){ return texture2D(t,clamp(u*uS,px*.5,uS-px)).rgb; }
        void main(){ vec2 u=vU;
          #ifdef SHOCK
          for(int i=0;i<2;i++){ vec4 k=uShock[i]; if(k.w>.0005){ vec2 d=vU-k.xy; d.x*=uAsp; float l=length(d),w=smoothstep(.055,.0,abs(l-k.z)); vec2 o=d/max(l,.001)*w*k.w; o.x/=uAsp; u-=o; } }
          #endif
          vec3 c=S(u); vec2 e=px/uS;
          #ifdef SHARP
          vec3 n=S(u+vec2(e.x,0.))+S(u-vec2(e.x,0.))+S(u+vec2(0.,e.y))+S(u-vec2(0.,e.y)); vec3 s=c-n*.25; c=max(vec3(0.),c+clamp(s,-.12,.12)*.55);
          #endif
          #ifdef BLOOM
          c+=texture2D(b0,vU).rgb*.20+texture2D(b1,vU).rgb*.22+texture2D(b2,vU).rgb*.26;
          #endif
          c*=uExp; c=aces(c*1.16); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,1.14); c=mix(c,c*vec3(.93,1.0,1.10),(1.-smoothstep(0.,.42,l))*.55); c=mix(c,c*vec3(1.05,1.01,.94),smoothstep(.45,1.,l)*.7);
          vec2 q=vU-.5; float v=smoothstep(.32,.86,length(q*vec2(1.05,1.0))); c*=1.-v*uVig; c=mix(c,vec3(l)*vec3(.72,.80,.95)*.8,uGray); c=mix(c,vec3(.55,.02,.02),uHurt*smoothstep(.36,.75,length(q))*.75);
          c=pow(max(c,0.),vec3(1./2.2)); c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.23)))*43758.5)-.5)/255.; gl_FragColor=vec4(c,1.); }`, this.U, Object.assign({}, this.bloomOn ? { BLOOM: 1 } : {}, q > 0 ? { SHARP: 1, SHOCK: 1 } : {}));
    }
    // 实测这台设备能不能画 HDR 贴图；不能就退回普通贴图
    static pick(r, want) {
      if (Post.best && Post.want === want) return Post.best; const px = new Uint8Array(4), out = new T.WebGLRenderTarget(2, 2, { depthBuffer: false }), src = fsMat('varying vec2 vU; void main(){ gl_FragColor=vec4(.5,2.,.25,1.); }'), cp = fsMat('varying vec2 vU; uniform sampler2D t; void main(){ gl_FragColor=vec4(texture2D(t,vU).rgb*.5,1.); }', { t: { value: null } }); let best = [T.UnsignedByteType, 0];
      for (const c of [[T.HalfFloatType, want], [T.HalfFloatType, 0]]) { const a = new T.WebGLRenderTarget(8, 8, { type: c[0], samples: c[1] }); let ok = false; try { pass(r, src, a); cp.uniforms.t.value = a.texture; pass(r, cp, out); r.readRenderTargetPixels(out, 0, 0, 1, 1, px); ok = Math.abs(px[0] - 64) < 4 && px[1] > 250 && Math.abs(px[2] - 32) < 4; } catch (e) { ok = false; } a.dispose(); if (ok) { best = c; break; } }
      r.setRenderTarget(null); out.dispose(); src.dispose(); cp.dispose(); Post.want = want; return (Post.best = best);
    }
    size(w, h) { w = Math.max(8, Math.round(w)); h = Math.max(8, Math.round(h)); if (w === this.w && h === this.h) return; this.w = w; this.h = h; this.main.setSize(w, h); this.b.forEach((p, i) => p.forEach((t) => t.setSize(Math.max(2, w >> (2 + i)), Math.max(2, h >> (2 + i))))); this.U.px.value.set(1 / w, 1 / h); this.U.uAsp.value = w / h; this.setScale(this.scale); }
    setScale(s) { this.scale = s; const w = Math.max(4, Math.round(this.w * s)), h = Math.max(4, Math.round(this.h * s)); this.main.viewport.set(0, 0, w, h); this.main.scissor.set(0, 0, w, h); this.U.uS.value.set(w / this.w, h / this.h); this.mB.uniforms.uS.value.copy(this.U.uS.value); }
    render(scene, cam, out = null) {
      const r = this.r; r.setRenderTarget(this.main); r.clear(); r.render(scene, cam);
      if (this.bloomOn) { let src = this.main; for (let i = 0; i < 3; i++) { const [a, b] = this.b[i], m = i ? this.mD : this.mB; m.uniforms.t.value = src.texture; m.uniforms.px.value.set(0.5 / src.width * (i ? 1 : 2), 0.5 / src.height * (i ? 1 : 2)); pass(r, m, a); this.mG.uniforms.t.value = a.texture; this.mG.uniforms.d.value.set(1 / a.width, 0); pass(r, this.mG, b); this.mG.uniforms.t.value = b.texture; this.mG.uniforms.d.value.set(0, 1 / a.height); pass(r, this.mG, a); src = a; } this.U.b0.value = this.b[0][0].texture; this.U.b1.value = this.b[1][0].texture; this.U.b2.value = this.b[2][0].texture; }
      this.U.t.value = this.main.texture; pass(r, this.mC, out);
    }
    dispose() { this.main.dispose(); this.b.forEach((p) => p.forEach((t) => t.dispose())); for (const m of [this.mB, this.mD, this.mG, this.mC]) m.dispose(); }
  }
  M.Post = Post; M.fsMat = fsMat; M.fsPass = pass; M.NOISE = NOISE;
})(typeof window !== 'undefined' ? window : globalThis);
