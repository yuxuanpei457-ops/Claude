// 英雄模型：读取烘焙好的网格和贴图（assets/名字.js），建骨架、材质和动作。模型由 tools/atelier 制作。
(function (G) {
  const M = (G.M = G.M || {}), T = G.THREE; const { sin, cos, min, max, abs, PI, exp, sqrt, atan2 } = Math, TAU = PI * 2;
  const PACK = {}, ACT = {}, DIR = 'assets/';
  M.pack = (id, len, n, mesh, col, sheet) => { PACK[id] = { len, n, mesh, col, sheet }; };
  // 体型和打法。s 身高倍率，atk 普攻动作，face 头像镜头偏移 [左右, 上下, 远近]
  const DEF = {
    taoyuan: { s: 1.3, atk: 'punch', heavy: 1 }, lingshuang: { s: 1.12, atk: 'cast' }, tieyun: { s: 1.2, atk: 'smash', carry: 'shoulder' }, zuichuan: { s: 1.18, atk: 'punch' }, caiyue: { s: 1.12, atk: 'dual' },
    xiuli: { s: 1.11, atk: 'stab' }, yanqiu: { s: 1.14, atk: 'brush' }, dengye: { s: 1.12, atk: 'cast' }, yuanfei: { s: 1.12, atk: 'bow' }, yantang: { s: 1.1, atk: 'gun' },
  };

  // —— 解压 raw deflate ——
  const LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LX = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
  const DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], DX = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13], ORD = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
  function huff(L) {
    const n = L.length, c = new Uint16Array(17), nx = new Uint16Array(17); let m = 0, code = 0; for (let i = 0; i < n; i++) { c[L[i]]++; if (L[i] > m) m = L[i]; } c[0] = 0; for (let b = 1; b <= 15; b++) { code = (code + c[b - 1]) << 1; nx[b] = code; }
    const t = new Uint16Array(1 << m); for (let i = 0; i < n; i++) { const l = L[i]; if (!l) continue; let k = nx[l]++, r = 0; for (let b = 0; b < l; b++) { r = (r << 1) | (k & 1); k >>= 1; } for (let j = r; j < t.length; j += 1 << l) t[j] = (i << 4) | l; } return t;
  }
  function inflate(src, size) {
    const out = new Uint8Array(size); let p = 0, o = 0, bb = 0, bn = 0, last = 0; const need = (n) => { while (bn < n) { bb |= src[p++] << bn; bn += 8; } }, bits = (n) => { need(n); const v = bb & ((1 << n) - 1); bb >>>= n; bn -= n; return v; }, sym = (t) => { need(15); const e = t[bb & (t.length - 1)], l = e & 15; bb >>>= l; bn -= l; return e >> 4; };
    while (!last) {
      last = bits(1); const ty = bits(2); if (!ty) { p -= bn >> 3; bb = bn = 0; const n = src[p] | (src[p + 1] << 8); p += 4; out.set(src.subarray(p, p + n), o); p += n; o += n; continue; } let lt, dt;
      if (ty === 1) { const L = new Uint8Array(288); L.fill(8, 0, 144); L.fill(9, 144, 256); L.fill(7, 256, 280); L.fill(8, 280, 288); lt = huff(L); dt = huff(new Uint8Array(30).fill(5)); }
      else { const hl = bits(5) + 257, hd = bits(5) + 1, hc = bits(4) + 4, cl = new Uint8Array(19); for (let i = 0; i < hc; i++) cl[ORD[i]] = bits(3); const ct = huff(cl), L = new Uint8Array(hl + hd); for (let i = 0; i < hl + hd;) { const s = sym(ct); if (s < 16) { L[i++] = s; continue; } const v = s === 16 ? L[i - 1] : 0; let r = s === 16 ? 3 + bits(2) : s === 17 ? 3 + bits(3) : 11 + bits(7); while (r--) L[i++] = v; } lt = huff(L.slice(0, hl)); dt = huff(L.slice(hl)); }
      for (;;) { const s = sym(lt); if (s < 256) { out[o++] = s; continue; } if (s === 256) break; const n = LB[s - 257] + bits(LX[s - 257]), d = sym(dt), D = DB[d] + bits(DX[d]); for (const e = o + n; o < e; o++) out[o] = out[o - D]; }
    }
    return out;
  }
  const b64 = (s) => { const t = atob(s), a = new Uint8Array(t.length); for (let i = 0; i < a.length; i++) a[i] = t.charCodeAt(i); return a; };

  // —— 网格：还原量化数据，现算切线 ——
  function decode(P, id) {
    const raw = inflate(b64(P.mesh), P.len), hl = raw[0] | (raw[1] << 8) | (raw[2] << 16), H = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + hl))); let o = 4 + hl;
    const u16 = (n, k) => { const a = new Uint16Array(n * k); for (let c = 0; c < k; c++) { let v = 0; for (let i = 0; i < n; i++) { const z = raw[o + i] | (raw[o + n + i] << 8); v = (v + ((z >> 1) ^ -(z & 1))) & 65535; a[i * k + c] = v; } o += 2 * n; } return a; };
    const u8 = (n, k, st = k, A = Uint8Array) => { const a = new A(n * st); for (let c = 0; c < k; c++) { let v = 0; for (let i = 0; i < n; i++) { v = (v + raw[o++]) & 255; a[i * st + c] = v; } } return a; };
    const geo = H.lods.map(([nv, ni]) => {
      const p = new Int16Array(u16(nv, 3).buffer), P3 = new Float32Array(nv * 3), k = H.s / 32767; for (let i = 0; i < P3.length; i++) P3[i] = p[i] * k; const uv = u16(nv, 2), N = u8(nv, 3, 4, Int8Array), si = u8(nv, 4), w = u8(nv, 3), sw = new Uint8Array(nv * 4), cl = u8(nv, 1, 4), ix = u16(ni, 1), acc = new Float32Array(nv * 3), hs = new Int8Array(nv);
      for (let i = 0; i < nv; i++) { sw[i * 4 + 1] = w[i * 3]; sw[i * 4 + 2] = w[i * 3 + 1]; sw[i * 4 + 3] = w[i * 3 + 2]; sw[i * 4] = 255 - w[i * 3] - w[i * 3 + 1] - w[i * 3 + 2]; }
      for (let t = 0; t < ni; t += 3) { const a = ix[t], b = ix[t + 1], c = ix[t + 2], ux = (uv[b * 2] - uv[a * 2]) / 65535, uy = (uv[b * 2 + 1] - uv[a * 2 + 1]) / 65535, vx = (uv[c * 2] - uv[a * 2]) / 65535, vy = (uv[c * 2 + 1] - uv[a * 2 + 1]) / 65535, h = ux * vy - vx * uy >= 0 ? 1 : -1; for (let j = 0; j < 3; j++) { const q = ((P3[b * 3 + j] - P3[a * 3 + j]) * vy - (P3[c * 3 + j] - P3[a * 3 + j]) * uy) * h; acc[a * 3 + j] += q; acc[b * 3 + j] += q; acc[c * 3 + j] += q; } hs[a] = hs[b] = hs[c] = h; }
      const tn = new Int8Array(nv * 4); for (let i = 0; i < nv; i++) { let x = N[i * 4], y = N[i * 4 + 1], z = N[i * 4 + 2], l = sqrt(x * x + y * y + z * z) || 1; x /= l; y /= l; z /= l; let a = acc[i * 3], b = acc[i * 3 + 1], c = acc[i * 3 + 2]; const d = a * x + b * y + c * z; a -= x * d; b -= y * d; c -= z * d; l = sqrt(a * a + b * b + c * c); if (l < 1e-12) { a = y * 0.55 - z * 0.77; b = z * 0.31 - x * 0.55; c = x * 0.77 - y * 0.31; l = sqrt(a * a + b * b + c * c) || 1; } tn[i * 4] = a / l * 127; tn[i * 4 + 1] = b / l * 127; tn[i * 4 + 2] = c / l * 127; tn[i * 4 + 3] = hs[i] * 127; }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P3, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 4, true)); g.setAttribute('aTan', new T.BufferAttribute(tn, 4, true)); g.setAttribute('uv', new T.BufferAttribute(uv, 2, true)); g.setAttribute('skinIndex', new T.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(sw, 4, true)); g.setAttribute('aCls', new T.BufferAttribute(cl, 4)); g.setIndex(new T.BufferAttribute(ix, 1)); g.boundingSphere = new T.Sphere(new T.Vector3(0, 1, 0), 3); return g;
    });
    const bones = H.bones.map((b) => { const q = b.b, m = new T.Matrix4().set(q[0], q[1], q[2], q[3], q[4], q[5], q[6], q[7], q[8], q[9], q[10], q[11], 0, 0, 0, 1); return { name: b.n, parent: b.p, t: b.t, down: [-q[4], -q[5], -q[6]], inv: m.invert() }; });
    return { id, geo, bones, y: H.y, meta: H, n: P.n, tex: {}, tris: H.lods.map((l) => l[1] / 3) };
  }
  const picture = (s) => new Promise((ok, no) => { const im = new Image(); im.onload = () => (im.decode ? im.decode().then(() => ok(im), () => ok(im)) : ok(im)); im.onerror = no; im.src = 'data:image/webp;base64,' + s; });
  const script = (src) => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.async = true; s.onload = () => { s.remove(); ok(); }; s.onerror = () => { s.remove(); no(new Error('没能取到 ' + src)); }; document.head.append(s); });
  // 素材大小（兆），只给加载条估进度用
  const SIZE = { land: 5.4, vfx: 2.42, beast: 3.4, tower: 2.04, props: 1.9, taoyuan: 1.32, lingshuang: 0.92, tieyun: 0.92, zuichuan: 1, caiyue: 0.92, xiuli: 1.03, yanqiu: 0.8, dengye: 0.96, yuanfei: 1.04, yantang: 0.93 }, NET = {}, SUM = Object.values(SIZE).reduce((a, b) => a + b, 0);
  M.netDone = () => Object.keys(SIZE).reduce((a, k) => a + SIZE[k] * (NET[k] || 0), 0) / SUM;
  // 边下边数字节，加载条才知道走到哪了。文件里只有几段字符串，直接切开用；本地打开或被拦住时退回普通脚本
  let direct = typeof fetch === 'function' && typeof TextDecoder === 'function' && /^https?:/.test(location.protocol) && self.origin !== 'null';
  async function stream(id) {
    const r = await fetch(DIR + id + '.js'); if (!r.ok || !r.body) throw new Error('没能取到 ' + id); const rd = r.body.getReader(), L = []; let n = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; L.push(value); n += value.length; NET[id] = Math.min(0.99, n / (SIZE[id] * 1e6)); }
    const b = new Uint8Array(n); n = 0; for (const v of L) { b.set(v, n); n += v.length; } const q = new TextDecoder('latin1').decode(b).split("'"); if (q.length < 5) throw new Error('素材不完整 ' + id);
    if (id !== 'land' && id !== 'vfx') { const [len, w] = q[2].split(',').filter(Boolean).map(Number); if (q.length !== 9 || q[1] !== id) throw new Error('素材不完整 ' + id); M.pack(id, len, w, q[3], q[5], q[7]); return; }
    const o = {}; let k = ''; for (let i = 1; i < q.length; i += 2) { const m = /(\w+):\[$/.exec(q[i - 1]); if (m) o[(k = m[1])] = []; o[k].push(q[i]); } if (!/\}/.test(q[q.length - 1])) throw new Error('素材不完整 ' + id); M[id.toUpperCase()] = o;
  }
  // 网络断了会再试几次
  const fetchJS = async (id, has) => { for (let i = 0; ; i++) { try { if (!has()) { if (direct) try { await stream(id); } catch (e) { direct = false; } if (!has()) await script(DIR + id + '.js'); } NET[id] = 1; return; } catch (e) { if (i > 3) throw e; await new Promise((f) => setTimeout(f, 400 * 2 ** i)); } } };
  // 地面贴图、特效图集：几组图片，全解出来再交出去
  const sheets = (id, K = id.toUpperCase()) => { let job; return () => job || (job = (async () => { await fetchJS(id, () => M[K]); const L = M[K], o = {}; await Promise.all(Object.keys(L).map(async (k) => { o[k] = await Promise.all(L[k].map(picture)); })); M[K] = null; return o; })().catch((e) => { job = null; throw e; })); };
  M.loadLand = sheets('land'); M.loadVfx = sheets('vfx'); M.loadVoice = () => script('assets/voice.js');
  // 下载并还原一个英雄
  async function load(id) { await fetchJS(id, () => PACK[id]); const P = PACK[id], a = decode(P, id); [a.col, a.sheet] = await Promise.all([picture(P.col), picture(P.sheet)]); delete PACK[id]; return (ACT[id] = a); }
  const jobs = {}; M.loadActor = (id) => jobs[id] || (jobs[id] = load(id).catch((e) => { delete jobs[id]; throw e; }));
  M.actor = (id) => ACT[id]; M.ACTORS = ['taoyuan', 'lingshuang', 'tieyun', 'zuichuan', 'caiyue', 'xiuli', 'yanqiu', 'dengye', 'yuanfei', 'yantang'];

  // —— 贴图：把颜色、法线、粗糙、金属、发光合成两张，按需要的大小出 ——
  let cA, cB; const src = (im) => { const t = new T.Texture(im); t.flipY = false; t.generateMipmaps = false; t.minFilter = t.magFilter = T.LinearFilter; t.colorSpace = T.NoColorSpace; t.needsUpdate = true; return t; }; M.io = { tex: src, picture, fetchJS, decode };
  M.actorTex = function (r, id, size) {
    const a = ACT[id]; if (a.r !== r) { a.r = r; a.tex = {}; } if (a.tex[size]) { a.tex[size].t = ++tick; return a.tex[size]; } const an = min(size > 512 ? 8 : 4, r.capabilities.getMaxAnisotropy());
    if (!cA) { const ME = 'vec2 e=vec2(.8+.2*vU.x,.5+.5*vU.y)*S; e=(floor(e)+.5)/S; float m=texture2D(s,e).r*255.;'; cA = M.fsMat(`precision highp float; varying vec2 vU; uniform sampler2D c,s; uniform vec2 S; void main(){ ${ME} gl_FragColor=vec4(texture2D(c,vU).rgb,m>128.?clamp((m-150.)/105.,0.,1.):0.); }`, { c: { value: null }, s: { value: null }, S: { value: new T.Vector2() } }); cB = M.fsMat(`precision highp float; varying vec2 vU; uniform sampler2D s; uniform vec2 S; void main(){ ${ME} vec2 h=.5/S; float x=clamp(vU.x*.4,h.x,.4-h.x); gl_FragColor=vec4(texture2D(s,vec2(x,vU.y)).r,texture2D(s,vec2(x+.4,vU.y)).r,texture2D(s,vec2(clamp(.8+.2*vU.x,.8+h.x,1.),min(vU.y*.5,.5-h.y))).r,m>128.?0.:clamp(m/110.,0.,1.)); }`, { s: { value: null }, S: { value: new T.Vector2() } }); }
    const mk = () => new T.WebGLRenderTarget(size, size, { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, depthBuffer: false, anisotropy: an }), A = mk(), B = mk(), c = src(a.col), s = src(a.sheet), old = r.getRenderTarget(); cA.uniforms.c.value = c; cA.uniforms.s.value = cB.uniforms.s.value = s; cA.uniforms.S.value.set(a.n * 2.5, a.n); cB.uniforms.S.value.copy(cA.uniforms.S.value); M.fsPass(r, cA, A); M.fsPass(r, cB, B); r.setRenderTarget(old); c.dispose(); s.dispose(); cA.uniforms.c.value = cA.uniforms.s.value = cB.uniforms.s.value = null; return (a.tex[size] = { A, B, t: ++tick });
  };
  let tick = 0;
  // 大图只留最近用过的几位
  M.trimActors = (size, keep) => { const L = Object.values(ACT).filter((a) => a.tex[size] && !a.keep).sort((a, b) => b.tex[size].t - a.tex[size].t); for (const a of L.slice(keep)) { a.tex[size].A.dispose(); a.tex[size].B.dispose(); delete a.tex[size]; } };

  // —— 材质：在标准光照上加皮肤透光、头发高光、布料绒光 ——
  M.actorMat = function (o = {}) {
    const m = new T.MeshStandardMaterial({ metalness: 1, roughness: 1, side: T.DoubleSide }), hi = !o.cheap, war = o.war && M.WARF, soft = (m.userData.soft = !!(war && M.msaa));
    const U = (m.userData.U = { uFlash: { value: 0 }, uRim: { value: new T.Color(o.rim || '#bfe0ff') }, uTint: { value: new T.Color('#ffffff') }, uFade: { value: 1 }, uTime: M.uTime, uA: { value: o.tex.A.texture }, uB: { value: o.tex.B.texture }, uWep: { value: new T.Vector3(-1, -1, -1) }, uGlow: { value: new T.Vector4(1, 1, 1, 0) }, uGaze: { value: new T.Vector2() } });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U, war ? M.WU : null);
      s.vertexShader = `attribute vec4 aTan; attribute float aCls; varying vec4 vTan; varying float vCls; varying vec2 vT; varying float vOy; varying float vGl; uniform vec3 uWep; uniform vec2 uGaze; ${war ? 'varying vec3 vWP;' : ''}\n` + s.vertexShader.replace('#include <skinnormal_vertex>', '#include <skinnormal_vertex>\n vTan=vec4(normalMatrix*(skinMatrix*vec4(aTan.xyz,0.)).xyz,aTan.w); vCls=aCls; vT=uv+uGaze*step(4.5,aCls); vOy=position.y; vGl=dot(skinWeight,vec4(equal(skinIndex,vec4(uWep.x)))+vec4(equal(skinIndex,vec4(uWep.y)))+vec4(equal(skinIndex,vec4(uWep.z))));').replace('#include <fog_vertex>', '#include <fog_vertex>' + (war ? '\n vWP=(modelMatrix*vec4(transformed,1.)).xyz;' : ''));
      s.fragmentShader = `varying vec4 vTan; varying float vCls; varying vec2 vT; varying float vOy; varying float vGl; uniform vec4 uGlow; uniform float uFlash,uFade,uTime; uniform vec3 uRim,uTint; uniform sampler2D uA,uB; vec4 gA,gB; vec3 gBt; float isC(float k){ return step(abs(vCls-k),.5); }\n${war ? M.WARF : ''}` + s.fragmentShader
        .replace('#include <color_fragment>', `${soft ? '' : 'if(uFade<.995){ vec2 q=floor(mod(gl_FragCoord.xy,4.)); float b=mod(q.x*2.+q.y*3.+mod(q.x*q.y,2.)*5.,8.)/8.; if(b>=uFade) discard; }'} gA=texture2D(uA,vT); gB=texture2D(uB,vT); { vec3 c=gA.rgb; diffuseColor.rgb=c*(c*(c*.305306+.682171)+.012523); }`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(mix(gB.b,.72,isC(2.)),.06,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gB.a;')
        .replace('#include <normal_fragment_maps>', '{ vec3 n0=normalize(vNormal), t=normalize(vTan.xyz-n0*dot(vTan.xyz,n0)); gBt=cross(n0,t)*sign(vTan.w); vec2 n2=(gB.rg*2.-1.)*1.08; normal=normalize(t*n2.x+gBt*n2.y+n0*sqrt(max(.02,1.-dot(n2,n2)))*faceDirection); }')
        .replace('#include <opaque_fragment>', `{ vec3 V=normalize(vViewPosition), base=diffuseColor.rgb; float nv=saturate(dot(normal,V)), fr=pow(1.-nv,3.), sk=isC(1.), hr=isC(2.), cl=isC(0.), ey=isC(5.), mt=gB.a, top=dot(normal,viewMatrix[1].xyz)*.5+.5;
          vec3 dif=reflectedLight.directDiffuse+reflectedLight.indirectDiffuse, spc=reflectedLight.directSpecular+reflectedLight.indirectSpecular; outgoingLight=dif+spc*(1.-.50*sk-.86*hr);
          ${hi ? `#if NUM_DIR_LIGHTS > 0
          { vec3 L=directionalLights[0].direction, Lc=directionalLights[0].color; float nl=dot(normal,L), sh=saturate(dot(reflectedLight.directDiffuse,vec3(1.))/(dot(base*Lc,vec3(.3183))*max(nl,.06)+.0005)), in0=mix(1.,sh,smoothstep(.0,.35,nl));
            float wr=saturate((nl+.42)/1.42); outgoingLight+=base*Lc*(sk*in0*max(0.,wr*wr-max(nl,0.))*vec3(.36,.150,.105)+(cl+hr)*(1.-mt)*in0*max(0.,wr*wr-max(nl,0.))*.10);
            vec3 H=normalize(L+V), b1=normalize(gBt+normal*(gB.r-.42)*1.2), b2=normalize(gBt+normal*(gB.r-.64)*1.2); float d1=dot(b1,H), d2=dot(b2,H), lk=hr*(.25+.75*sh)*saturate(nl*1.2+.3); outgoingLight+=Lc*lk*((base*.10+.012)*pow(max(0.,1.-d1*d1),46.)+base*.34*pow(max(0.,1.-d2*d2),10.)); }
          #endif` : ''}
          outgoingLight+=base*sk*vec3(.105,.030,.020)*(1.-nv); outgoingLight+=base*cl*(1.-mt)*pow(1.-nv,2.2)*.36;
          outgoingLight+=uRim*pow(1.-nv,3.2)*${(o.rimK === undefined ? 0.55 : o.rimK).toFixed(2)}*(.30+.70*top)*(1.-.55*sk-.35*hr);
          ${war ? `outgoingLight+=(base*(1.-.8*mt)*mix(vec3(.050,.055,.075),vec3(.42,.41,.41),top*top)+base*mt*vec3(.50,.46,.40)*nv)*${(o.fill || 1).toFixed(2)}; outgoingLight*=mix(.70,1.05,smoothstep(.0,1.45,vOy));` : 'outgoingLight+=base*(sk*vec3(.34,.285,.26)+hr*.07)*smoothstep(-.15,.85,normal.z)*(.45+.55*top);'}
          outgoingLight*=mix(.55,1.,step(0.,faceDirection));
          { float l=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b)), x=max(0.,l-.40); outgoingLight*=mix((min(l,.40)+x/(1.+x*1.15))/max(l,.001),1.,mt); } // 亮处压一压：白衣白发也看得出明暗
          { float e=dot(dif,vec3(.35,.5,.15))/max(dot(base,vec3(.35,.5,.15)),.02); outgoingLight=mix(outgoingLight,base*(.42+.78*min(e,1.25))+reflectedLight.directSpecular*.5,ey); }
          outgoingLight=mix(outgoingLight,base*(1.9+.35*sin(uTime*2.3+vOy*3.))+base*fr*1.2,gA.a);
          if(uGlow.w>.004) outgoingLight+=uGlow.rgb*(uGlow.w*vGl)*(.07+1.0*fr+.42*dot(base,vec3(.4))); outgoingLight*=uTint; outgoingLight=mix(outgoingLight*(1.+uFlash*.4),vec3(1.7,1.28,.95),uFlash*(.24+.5*fr)); ${war ? 'outgoingLight=warMix(outgoingLight);' : ''} }
        ${soft ? 'gl_FragColor=vec4(outgoingLight,uFade);' : '#include <opaque_fragment>'}`);
    };
    m.customProgramCacheKey = () => ['a', hi ? 'h' : '', war ? 'w' : '', soft ? 'm' : '', o.rimK, o.fill].join('|'); return m;
  };

  // —— 实例化：big 用于展台（精细网格、大贴图），对局里用轻一档的 ——
  M.actorRig = function (r, id, o = {}) {
    const a = ACT[id], D = DEF[id], big = !!o.big, geo = a.geo[big || a.geo.length < 2 ? 0 : 1], bones = a.bones.map((b) => { const n = new T.Bone(); n.name = b.name; n.position.set(b.t[0], b.t[1], b.t[2]); return n; }); a.bones.forEach((b, i) => { if (b.parent >= 0) bones[b.parent].add(bones[i]); });
    const group = new T.Group(), mat = M.actorMat({ rim: o.rim, rimK: o.rimK, war: o.war, cheap: o.cheap, tex: M.actorTex(r, id, o.size || (big ? 1024 : 512)) }), mesh = new T.SkinnedMesh(geo, mat); mesh.add(bones[0]); const sk = new T.Skeleton(bones, a.bones.map((b) => b.inv)); mesh.bind(sk, new T.Matrix4()); mesh.frustumCulled = false; mesh.castShadow = o.shadow !== false; mesh.customDepthMaterial = M.depthMat('s'); mesh.receiveShadow = !!o.receive; group.add(mesh); const s = D.s * (o.scale || 1); group.scale.setScalar(s);
    const B = {}; bones.forEach((b, i) => { B[b.name] = b; b.userData = { o: b.position.clone(), v: [0, 0, 0], s: [0, 0, 0], down: a.bones[i].down }; });
    if (!big) { B.head.scale.setScalar(D.heavy ? 1.05 : 1.13); B.handL.scale.setScalar(1.1); B.handR.scale.setScalar(1.1); }
    // 裙骨：每条的朝向，以及到膝盖的高度
    const sk_ = []; for (let k = 0; B[`sk${k}a`]; k++) sk_.push({ a: B[`sk${k}a`], b: B[`sk${k}b`] }); const n = sk_.length; sk_.forEach((c, k) => { const q = k / n * TAU; c.dx = sin(q); c.dz = cos(q); c.v = [0, 0, 0, 0]; c.p = [0, 0, 0, 0]; }); const L = (x) => abs(B[x].userData.o.y);
    const g_ = { group, mesh, mat, U: mat.userData.U, B, names: Object.keys(B), def: { ...D, y: a.y }, atk: D.atk, carry: D.carry, phase: Math.random() * 6, s, y: a.y * s, kind: 'h', actor: a, sk: sk_, l1: L('shinL'), l2: L('footL'), lx: B.legL.userData.o.x, yaw: 0, yr: 0, ws: 1, glow: 0 }; M.moRig(g_);
    // 出招时会亮起来的部位：兵器，空手的就是两只拳头
    const at = (n) => a.bones.findIndex((b) => b.name === n), W = B.wep || B.off ? ['wep', 'off', 'lamp'] : ['handR', 'handL', 'foreR']; g_.U.uWep.value.set(...W.map(at)); const c = M.GLOWC && M.GLOWC[id]; if (c) { const q = new T.Color(c); g_.U.uGlow.value.set(q.r * 2.2, q.g * 2.2, q.b * 2.2, 0); } return g_;
  };

  // —— 动作：把通用姿势换算到这副骨架上，再算裙摆、长发、衣袖的跟随 ——
  const v1 = new T.Vector3(), v2 = new T.Vector3(), g0 = new T.Vector3(), g1 = new T.Vector3(), q1 = new T.Quaternion(), e1 = new T.Euler(), I = new T.Quaternion(); const lim = (x, a, b) => (x < a ? a : x > b ? b : x), mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { x = lim((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const WEP = ['wep', 'off', 'back'], HANG = ['lamp', 'wep'];
  // 受击动作叠加在其他动作上面：先撤掉上一帧加的量，末尾再加新的
  const JOLT = ['spine', 'chest', 'neck', 'head', 'armL', 'armR', 'foreL', 'foreR'];
  function jolt(rig, st, on) {
    const B = rig.B; if (rig.jl) for (const n of JOLT) { const b = B[n], f = b.userData.f; if (f) { b.rotation.x -= f[0]; b.rotation.y -= f[1]; b.rotation.z -= f[2]; } } rig.jl = 0; if (!on || !st.hit) return; rig.jl = 1; const e = st.hit, d = st.hit2, x = st.hx, z = st.hz, w = st.hw;
    const put = (n, a, b, c) => { const q = B[n], f = q.userData.f || (q.userData.f = [0, 0, 0]); f[0] = a; f[1] = b; f[2] = c; q.rotation.x += a; q.rotation.y += b; q.rotation.z += c; };
    put('spine', z * e * 0.26, w * e * 0.12, -x * e * 0.24); put('chest', z * e * 0.30, w * e * 0.24, -x * e * 0.28); put('neck', z * (d * 0.42 - e * 0.30), w * d * 0.12, -x * (d * 0.36 - e * 0.26)); put('head', z * (d * 0.46 - e * 0.34), w * d * 0.20, -x * (d * 0.40 - e * 0.30));
    const u = abs(e); put('armL', -z * e * 0.30 + u * 0.10, 0, u * 0.42 - x * e * 0.2); put('armR', -z * e * 0.30 + u * 0.10, 0, -u * 0.42 - x * e * 0.2); put('foreL', -u * 0.35, 0, 0); put('foreR', -u * 0.35, 0, 0);
  }
  // 脸：隔几秒眨一下眼，出招时压眉眯眼，挨打时闭眼皱眉；眼珠先转、头再跟上
  function face(rig, st, dt, time) {
    const B = rig.B; if (!B.lidL) return; const F = rig.fc || (rig.fc = { n: 0.8 + Math.random() * 3, t: 9, c: 0, b: 0, r: 0, sx: 0, sy: 0, sn: 1 }), H = rig.actor.meta;
    if ((F.n -= dt) <= 0) { F.t = 0; F.n = Math.random() < 0.2 ? 0.30 : 2 + Math.random() * 3.6; } F.t += dt; const bl = F.t < 0.18 ? sqrt(sin(F.t / 0.18 * PI)) : 0;
    const hurt = min(1, abs(st.hit || 0) * 1.7), at = st.act || rig.mo ? 1 : 0, dead = st.dead > 0, k = min(1, dt * (hurt ? 26 : 13)); F.c += ((dead ? 1 : st.stun ? 0.6 : hurt > 0.12 ? 0.82 * hurt : at ? 0.17 : st.win ? 0.42 : 0.03) - F.c) * k;
    F.b += ((dead ? 0 : hurt > 0.12 ? 0.5 : at ? -1 : st.win ? 0.9 : 0.12 * sin(time * 0.7 + rig.s * 9)) - F.b) * k; F.r += ((hurt > 0.12 || st.stun ? -0.9 : at ? 1 : 0) - F.r) * k;
    const L = H.lid * min(1, max(bl, F.c)); for (let i = 0; i < 2; i++) { const s = i ? 'R' : 'L', g = i ? -1 : 1, a = B['lid' + s], b = B['brow' + s], o = a.userData.o, q = b.userData.o; a.position.y = o.y - L; a.position.z = o.z + L * 0.09; b.position.y = q.y + F.b * 0.0034; b.position.x = q.x - g * max(0, F.r) * 0.0016; b.rotation.z = g * F.r * 0.15; }
    if (st.eye === undefined || !H.eu) return; if ((F.sn -= dt) <= 0) { F.sn = 0.5 + Math.random() * 1.6; F.sx = (Math.random() - 0.5) * 0.0018; F.sy = (Math.random() - 0.5) * 0.0010; } let y = st.eye; for (const n of ['hip', 'spine', 'chest', 'neck', 'head']) y -= B[n].rotation.y; y = lim(y * 0.013, -0.0040, 0.0040) + F.sx; const G_ = rig.U.uGaze.value, e = 1 - exp(-dt * 22); G_.x += (-y * H.eu - G_.x) * e; G_.y += (F.sy * H.eu - G_.y) * e;
  }
  M.actorPose = function (rig, t, hx, hy, hz, slide, st, dt, time) {
    jolt(rig, st, 0);
    const B = rig.B, kf = 1 - exp(-dt * (st.act ? 34 : 17)), sd = min(dt, 0.034), run = st.move || 0, dead = st.dead || 0; const rot = (n, x, y, z, k = kf) => { const b = B[n]; if (b) b.quaternion.slerp(q1.setFromEuler(e1.set(x, y, z)), k); };
    const sp = t.spine, hd = t.head, H = t.hip; rot('hip', H[0], H[1], H[2]); rot('spine', sp[0] * 0.45, sp[1] * 0.4, sp[2] * 0.5); rot('chest', sp[0] * 0.55, sp[1] * 0.6, sp[2] * 0.5); rot('neck', hd[0] * 0.4, hd[1] * 0.4, hd[2] * 0.4); rot('head', hd[0] * 0.6, hd[1] * 0.6, hd[2] * 0.6);
    for (let i = 0; i < 2; i++) { const s = i ? 'R' : 'L', g = i ? -1 : 1, a = t['arm' + s], up = max(0, -a[0] - 1.3) * 0.22 + max(0, a[2] * g - 0.9) * 0.3; rot('clav' + s, 0, -g * lim(-a[0], -0.6, 1.6) * 0.10, g * up); rot('arm' + s, a[0], a[1], a[2] - g * up); const f = t['fore' + s], h = t['hand' + s]; rot('fore' + s, f[0], f[1], f[2]); rot('hand' + s, h[0], h[1], h[2]); }
    // 腿：脚掌跟地面找平，胯的高度按着地的那只脚来定
    let lo = 9; const lift = [0, 0], pit = [0, 0]; for (let i = 0; i < 2; i++) { const s = i ? 'R' : 'L', a = t['leg' + s], k = t['shin' + s]; v1.set(0, -rig.l2, 0).applyEuler(e1.set(k[0], k[1], k[2])); v1.y -= rig.l1; v1.applyEuler(e1.set(a[0], a[1], a[2])); v1.x += i ? -rig.lx : rig.lx; v1.applyEuler(e1.set(H[0], H[1], H[2])); lift[i] = v1.y; pit[i] = H[0] + a[0] + k[0]; lo = min(lo, v1.y); }
    const rest = -(rig.l1 + rig.l2), air = max(0, hy - 0.10), ground = !st.dash && !st.recall && !st.glide && dead <= 0; let Y = ground ? rest - lo + max(0, hy) * 0.55 : hy; for (let i = 0; i < 2; i++) { const s = i ? 'R' : 'L', up = ss(0.02, 0.22, lift[i] - lo), flat = lim(-pit[i], -0.55, 0.75); rot('leg' + s, t['leg' + s][0], t['leg' + s][1], t['leg' + s][2]); rot('shin' + s, t['shin' + s][0], t['shin' + s][1], t['shin' + s][2]); rot('foot' + s, mix(flat, 0.42, up), 0, mix(-t['leg' + s][2] * 0.8, 0, up)); rot('toe' + s, mix(max(0, pit[i] - 0.55) * -0.8, 0, up), 0, 0); }
    if (air > 0 && ground) Y += air * 0.4;
    // 武器
    for (const n of WEP) { const b = B[n]; if (!b || (n === 'wep' && rig.atk === 'punch')) continue; const q = t[n], soft = n === 'lamp' || n === 'back'; if (!soft) { rot(n, q[0], q[1], q[2]); continue; } const v = b.userData.v, r = b.rotation, K = n === 'lamp' ? 45 : 120, C = n === 'lamp' ? 4 : 14; v[0] += ((q[0] - r.x) * K - v[0] * C) * sd; v[1] += ((q[1] - r.y) * K - v[1] * C) * sd; v[2] += ((q[2] - r.z) * K - v[2] * C) * sd; r.set(r.x + v[0] * sd, r.y + v[1] * sd, r.z + v[2] * sd); }
    if (B.wep && (slide || rig.slide)) { const w = B.wep, o = w.userData.o; rig.slide = (rig.slide || 0) + (slide - (rig.slide || 0)) * kf; if (abs(rig.slide) < 0.002) rig.slide = 0; v1.set(0, 0, -rig.slide).applyEuler(w.rotation); w.position.set(o.x + v1.x, o.y + v1.y, o.z + v1.z); }
    // 出招：手脚和兵器按 moves.js 里的关键姿势走
    const mv = M.moApply(rig, dt, st), mr = mv ? rig.mv : null; if (mv && rig.slide && (mr.m || rig.ga.u > 0.5)) { rig.slide = 0; B.wep && B.wep.position.copy(B.wep.userData.o); }
    // 转身速度带动布料
    let dy = rig.group.rotation.y + B.root.rotation.y - rig.yaw; dy = atan2(sin(dy), cos(dy)); rig.yaw = rig.group.rotation.y + B.root.rotation.y; rig.yr += (lim(dt > 0 ? dy / dt : 0, -9, 9) - rig.yr) * min(1, dt * 14); const yr = rig.yr * 0.05, dash = st.dash ? 1 : 0, trail = run * 0.26 + dash * 0.75, w1 = sin(time * 2.1 + rig.s * 7), w2 = sin(time * 1.3 + 1.7);
    // 裙摆：大腿顶出去的地方外扬，其余随风往后
    if (rig.sk.length) {
      const LG = rig.lg || (rig.lg = [[0, 0, 0, 0], [0, 0, 0, 0]]); for (let i = 0; i < 2; i++) { const s = i ? 'R' : 'L', r = B['leg' + s].rotation, k = B['shin' + s].rotation; v1.set(0, -rig.l1, 0).applyEuler(r); v2.set(0, -rig.l2, 0).applyEuler(k).applyEuler(r); LG[i][0] = v1.x; LG[i][1] = v1.z; LG[i][2] = v1.x + v2.x; LG[i][3] = v1.z + v2.z; }
      const hp = B.hip.rotation, h1 = rig.l1 * 1.05, h2 = rig.l2 * 0.95; for (let k = 0; k < rig.sk.length; k++) { const c = rig.sk[k]; let pa = 0, pb = 0; for (let i = 0; i < 2; i++) { const g = i ? -1 : 1, near = ss(-0.75, 0.45, c.dx * g), l = LG[i]; pa = max(pa, (l[0] * c.dx + l[1] * c.dz) * near); pb = max(pb, (l[2] * c.dx + l[3] * c.dz) * near); }
        const wob = sin(time * 2.4 + k * 1.9) * (0.018 + 0.05 * run), tr = -c.dz * trail + (c.dx * -1) * 0; let A = max(pa / h1, tr * 0.8 + wob, -0.10), Bt = max((pb - pa) / h2 * 0.8, tr * 1.25 + wob * 1.6 - (c.dz > 0.3 ? 0.25 * run : 0), -0.22); A += hp.x * c.dz * 0.8 - hp.z * c.dx * 0.8; A = min(A, 1.25); const side = yr * 1.4 + c.dx * trail * 0.25;
        const p = c.p, v = c.v, T4 = [A, side, Bt - A * 0.55, side * 0.8]; for (let j = 0; j < 4; j++) { const kk = j < 2 ? 190 : 120, cc = j < 2 ? 19 : 12; v[j] += ((T4[j] - p[j]) * kk - v[j] * cc) * sd; p[j] += v[j] * sd; } const sw = (b, a, s) => { const x = -c.dz * a + c.dx * s * 0, z = c.dx * a, y = 0, l = abs(a) > 1e-4 ? sin(a / 2) / a : 0.5; b.quaternion.set(x * l, y, z * l, cos(a / 2)); q1.set(c.dx * sin(s / 2), 0, c.dz * sin(s / 2), cos(s / 2)); b.quaternion.multiply(q1); }; sw(c.a, p[0], p[1]); if (c.b) sw(c.b, p[2], p[3]); }
    }
    // 长发、披风：抵消头部转动，跑起来往后扬
    const hr = B.head.rotation, nk = B.neck.rotation, lean = B.hip.rotation.x + B.spine.rotation.x + B.chest.rotation.x, hp = hr.x + nk.x, hyw = hr.y + nk.y, hzz = hr.z + nk.z; const chain = (n, x, y, z, K, C) => { const b = B[n]; if (!b) return; const v = b.userData.v, r = b.rotation; v[0] += ((x - r.x) * K - v[0] * C) * sd; v[1] += ((y - r.y) * K - v[1] * C) * sd; v[2] += ((z - r.z) * K - v[2] * C) * sd; r.set(lim(r.x + v[0] * sd, -1.4, 1.6), r.y + v[1] * sd, r.z + v[2] * sd); };
    const tl = t.hair[0] * 0.8; chain('hair', max(-hp * 0.9, -0.1) + tl * 0.75 + w1 * 0.02, -hyw * 0.65 - yr, -hzz * 0.7 + yr * 0.8 + t.hair[2] * 0.6, 95, 11); chain('hair2', tl * 0.5 + w1 * 0.03 - 0.03, 0, yr * 1.2 + w2 * 0.03 + t.hair[2] * 0.5, 70, 8.5); chain('hair3', tl * 0.35 + w2 * 0.05, 0, yr * 1.6 + w1 * 0.05, 55, 7); chain('cape', t.cape[0] - lean * 0.4, t.cape[1] - yr * 0.6, t.cape[2] + yr, 75, 9.5); chain('cape2', t.cape2[0], t.cape2[1], t.cape2[2] + yr * 1.3, 58, 7.5);
    for (let i = 0; i < 2; i++) { const s = i ? 'R' : 'L', g = i ? -1 : 1; chain('lock' + s, min(0.04, -(lean + hp) * 0.75 + tl * 0.10) + w1 * 0.015, -hyw * 0.5, -hzz * 0.8 + yr * 0.9 + g * run * 0.03, 90, 10); chain('lock' + s + '2', min(0.06, -lean * 0.15 + tl * 0.12) + w2 * 0.03, 0, yr * 1.4 + w1 * 0.03, 60, 7.5); }
    // 大袖口一直往下垂
    for (let i = 0; i < 2; i++) { const s = i ? 'R' : 'L', b = B['slv' + s]; if (!b) continue; const f = B['fore' + s], e = f.matrixWorld.elements, d = f.userData.down; g0.set(d[0], d[1], d[2]).normalize(); const sc = rig.group.scale.y || 1; g1.set(-e[1] / sc, -e[5] / sc, -e[9] / sc); g1.z += (t.hair[0] || 0) * 0.0; if (g1.lengthSq() < 0.2) continue; g1.normalize(); q1.setFromUnitVectors(g0, g1); const w = min(1, 1.15 / (2 * Math.acos(min(1, abs(q1.w))) + 1e-4)); if (w < 1) q1.slerp(I, 1 - w); b.quaternion.slerp(q1, 1 - exp(-dt * 11)); }
    // 双翼：跑动时收拢，冲刺和滑翔时张开扇动；发辫、绣绷
    if (B.wingL) for (let i = 0; i < 2; i++) { const g = i ? -1 : 1, fly = st.glide || st.dash ? 1 : 0, beat = fly ? sin(time * 15) * 0.42 : sin(time * 1.7 + i * 0.35) * 0.055 + run * sin(time * 8.5) * 0.11 + (st.act ? sin(st.k * PI) * -0.30 : 0); chain(i ? 'wingR' : 'wingL', trail * 0.12 + w2 * 0.015, g * (0.10 + run * 0.34 - fly * 0.38 + beat - (st.stun ? -0.5 : 0)) - yr * 0.5, g * (w1 * 0.03 + fly * 0.16 - run * 0.08 - (st.stun || dead ? 0.35 : 0)), 130, 13); }
    if (B.pigL) for (let i = 0; i < 2; i++) { const s = i ? 'R' : 'L', g = i ? -1 : 1; chain('pig' + s, max(-(hp + lean) * 0.8, -0.35) + tl * 0.8 + w1 * 0.02, -hyw * 0.4 - yr * 0.6, -hzz * 0.8 + yr * 0.9 + g * run * 0.16 + w2 * 0.02 * g, 85, 8); chain('pig' + s + '2', tl * 0.55 + w2 * 0.04, 0, yr * 1.4 + g * run * 0.10 + w1 * 0.04, 60, 6.5); }
    if (B.hoop) { const b = B.hoop, v = b.userData.v, want = st.act ? 7 : 0.35 + run * 0.9; v[2] += (want - v[2]) * min(1, dt * 5); b.rotation.z = (b.rotation.z + v[2] * sd) % TAU; b.rotation.x += (trail * 0.14 + w1 * 0.02 - b.rotation.x) * kf; }
    // 提灯、酒坛：顺着重力往下吊，走动时来回荡
    for (const n of HANG) { const b = B[n]; if (!b || (n === 'wep' && (rig.atk !== 'punch' || rig.mo))) continue; const e = b.parent.matrixWorld.elements, sc = rig.group.scale.y || 1; g1.set(-e[1] / sc, -e[5] / sc, -e[9] / sc); if (g1.lengthSq() < 0.2) continue; const v = b.userData.v, p = b.userData.s, sw = n === 'wep' ? (st.act ? 1 - ss(0.1, 0.3, st.k) + ss(0.75, 1, st.k) : 1) : 1; v[0] += ((sin(time * 2.0 + rig.s) * 0.05 + trail * 0.9 + (st.act ? sin(st.k * PI) * 0.4 : 0) - p[0]) * 42 - v[0] * 3.6) * sd; v[1] += ((yr * 2.2 + sin(time * 1.5) * 0.04 - p[1]) * 42 - v[1] * 3.6) * sd; p[0] = lim(p[0] + v[0] * sd, -0.9, 0.9); p[1] = lim(p[1] + v[1] * sd, -0.9, 0.9); g1.normalize(); g1.x += p[1] * 0.6; g1.y += p[0] * 0.6; if (sw < 1) { g1.multiplyScalar(sw); g1.y -= (1 - sw) * 1.5; } g1.normalize(); q1.setFromUnitVectors(g0.set(0, 0, -1), g1); b.quaternion.slerp(q1, 1 - exp(-dt * (sw < 1 ? 26 : 14))); }
    face(rig, st, dt, time);
    // 每位英雄自己的附件
    if (rig.extra) rig.extra(rig, st, dt, time);
    jolt(rig, st, 1);
    const h = B.hip, o = h.userData.o, p = h.position; p.y += (o.y + Y - p.y) * min(1, kf * 1.15); p.z += (o.z + hz - p.z) * kf; p.x += (o.x + hx - p.x) * kf; const r = B.root, d = dead; const jh = st.hit ? st.hit * 0.2 : 0; r.rotation.x = -ss(0, 0.45, d) * 1.5 + jh * (st.hz || 0); r.rotation.z = -jh * (st.hx || 0); r.position.y = d > 0 ? 0.12 * min(1, d * 3) - max(0, d - 0.6) * 1.8 : 0;
    if (mr) { const w = mr.w; p.x += (mr.x - p.x) * w; p.y += (mr.y - p.y) * w; p.z += (mr.z - p.z) * w; }
    if (mr && mr.m) { r.position.x = mr.ox; r.position.y += mr.oy; r.position.z = mr.oz; r.rotation.y = mr.tn; r.scale.set(1 - mr.sq * 0.5, 1 + mr.sq, 1 - mr.sq * 0.5); if (B.wep) B.wep.scale.setScalar(rig.ws * (1 + 0.25 * mr.gl)); rig.U.uGlow.value.w = rig.glow = mr.gl; }
    else { const q = exp(-dt * 14), t = r.rotation.y; r.position.x *= q; r.position.z *= q; r.rotation.y = abs(t) < 0.002 ? 0 : atan2(sin(t), cos(t)) * q; if (r.scale.y !== 1) r.scale.set(1, 1, 1); if (rig.glow) { rig.U.uGlow.value.w = rig.glow = rig.glow * q < 0.01 ? 0 : rig.glow * q; if (B.wep) B.wep.scale.setScalar(rig.ws * (1 + 0.25 * rig.glow)); } }
  };
})(typeof window !== 'undefined' ? window : globalThis);
