// 建筑和摆件：把 tools/atelier/makekit.py 做好的整组模型拆成一件一件。绕中轴重复的部分文件里只存一份，在这里转着摆满。
(function (G) {
  const M = (G.M = G.M || {}), T = G.THREE; const { sin, cos, min, max, PI, floor } = Math, TAU = PI * 2;
  const KIT = (M.KIT = {}), jobs = {};

  // 一件东西：按顶点存位置、法线、切线、贴图坐标、材质类别
  function split(a) {
    const sk = a.meta.rig || {}, own = a.bones.map((b) => !(sk[b.name.split('.')[0]] || {}).skin);
    a.geo.forEach((g, lod) => {
      const ix = g.index.array, P = g.attributes.position.array, N = g.attributes.normal.array, W = g.attributes.aTan.array, U = g.attributes.uv.array, C = g.attributes.aCls.array, S = g.attributes.skinIndex.array, by = {};
      for (let t = 0; t < ix.length; t += 3) { const b = S[ix[t] * 4]; if (own[b]) (by[b] = by[b] || []).push(ix[t], ix[t + 1], ix[t + 2]); }
      const parts = {}; for (const b in by) { const [name, n] = a.bones[b].name.split('|'); (parts[name] = parts[name] || []).push({ n: +n, t: a.bones[b].t, I: by[b] }); }
      for (const name in parts) {
        let nv = 0, ni = 0; for (const p of parts[name]) { p.map = new Map(); for (const i of p.I) if (!p.map.has(i)) p.map.set(i, p.map.size); nv += p.map.size * p.n; ni += p.I.length * p.n; }
        const o = { nv, ni, pos: new Float32Array(nv * 3), nor: new Int8Array(nv * 4), tan: new Int8Array(nv * 4), uv: new Uint16Array(nv * 2), cls: new Uint8Array(nv * 4), idx: nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni) }; let v = 0, k = 0;
        for (const p of parts[name]) for (let q = 0; q < p.n; q++) {
          const c = cos(q / p.n * TAU), s = sin(q / p.n * TAU), v0 = v; for (const [i] of p.map) { const x = P[i * 3] - p.t[0], z = P[i * 3 + 2] - p.t[2]; o.pos[v * 3] = x * c + z * s; o.pos[v * 3 + 1] = P[i * 3 + 1]; o.pos[v * 3 + 2] = -x * s + z * c; for (const [A, D] of [[N, o.nor], [W, o.tan]]) { D[v * 4] = A[i * 4] * c + A[i * 4 + 2] * s; D[v * 4 + 1] = A[i * 4 + 1]; D[v * 4 + 2] = -A[i * 4] * s + A[i * 4 + 2] * c; D[v * 4 + 3] = A[i * 4 + 3]; } o.uv[v * 2] = U[i * 2]; o.uv[v * 2 + 1] = U[i * 2 + 1]; o.cls[v * 4] = C[i * 4]; v++; }
          for (const i of p.I) o.idx[k++] = v0 + p.map.get(i);
        }
        (KIT[name] = KIT[name] || { kit: a.id, lod: [] }).lod[lod] = o;
      }
      g.dispose();
    });
    a.geo = []; a.keep = 1; return a;
  }
  M.kitSplit = split; M.loadKit = (id) => jobs[id] || (jobs[id] = M.loadActor(id).then(split).catch((e) => { delete jobs[id]; throw e; }));

  // 把若干件按各自的位置合成一个网格。list：[名字, 位置矩阵, 红方]
  const m3 = new T.Matrix3(), v = new T.Vector3();
  M.kitMerge = function (list, lod = 0) {
    let nv = 0, ni = 0; const at = [], L = list.map(([name, m, red]) => { const k = KIT[name], o = k.lod[min(lod, k.lod.length - 1)]; at.push([ni, o.ni]); nv += o.nv; ni += o.ni; return [o, m, red]; });
    const pos = new Float32Array(nv * 3), nor = new Int8Array(nv * 4), tan = new Int8Array(nv * 4), uv = new Uint16Array(nv * 2), cls = new Uint8Array(nv * 4), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let a = 0, b = 0;
    for (const [o, m, red] of L) {
      const mirror = m && m.determinant() < 0; for (let i = 0; i < o.ni; i++) idx[b + (mirror && i % 3 ? i + (i % 3 === 1 ? 1 : -1) : i)] = o.idx[i] + a; b += o.ni; uv.set(o.uv, a * 2); cls.set(o.cls, a * 4);
      if (m) { m3.getNormalMatrix(m); const me = m.elements, flip = m.determinant() < 0; for (let i = 0; i < o.nv; i++) { const p = (a + i) * 3, q = (a + i) * 4; v.set(o.pos[i * 3], o.pos[i * 3 + 1], o.pos[i * 3 + 2]).applyMatrix4(m); pos[p] = v.x; pos[p + 1] = v.y; pos[p + 2] = v.z; v.set(o.nor[i * 4], o.nor[i * 4 + 1], o.nor[i * 4 + 2]).applyMatrix3(m3).normalize(); nor[q] = v.x * 127; nor[q + 1] = v.y * 127; nor[q + 2] = v.z * 127; const x = o.tan[i * 4], y = o.tan[i * 4 + 1], z = o.tan[i * 4 + 2]; v.set(me[0] * x + me[4] * y + me[8] * z, me[1] * x + me[5] * y + me[9] * z, me[2] * x + me[6] * y + me[10] * z).normalize(); tan[q] = v.x * 127; tan[q + 1] = v.y * 127; tan[q + 2] = v.z * 127; tan[q + 3] = o.tan[i * 4 + 3] * (flip ? -1 : 1); } }
      else { pos.set(o.pos, a * 3); nor.set(o.nor, a * 4); tan.set(o.tan, a * 4); }
      if (red) for (let i = 0; i < o.nv; i++) cls[(a + i) * 4 + 1] = 255; a += o.nv;
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 4, true)); g.setAttribute('aTan', new T.BufferAttribute(tan, 4, true)); g.setAttribute('uv', new T.BufferAttribute(uv, 2, true)); g.setAttribute('aCls', new T.BufferAttribute(cls, 4)); g.setIndex(new T.BufferAttribute(idx, 1)); g.computeBoundingSphere(); g.computeBoundingBox(); g.userData.at = at; return g;
  };
  const one = {}; M.kitGeo = (name, lod = 0) => one[name + lod] || (one[name + lod] = M.kitMerge([[name]], lod));

  // 小兵的部件绕枢轴摆：走路按相位，出手先往回收再甩出去；车轮一直滚
  const SWING = 'attribute vec3 aPivot; attribute vec2 aSwing; attribute vec4 aInst; varying float vHit;\nvec3 swing(vec3 p,vec3 c,float a){ float s=sin(a),k=cos(a); vec3 q=p-c; return vec3(q.x,q.y*k-q.z*s,q.y*s+q.z*k)+c; }\n', SW = 'float atk=aInst.z<0.?aInst.z*1.9:aInst.z; float sw=(aSwing.x>9.?aInst.x*1.25:aSwing.x<-9.?0.:aSwing.x*sin(aInst.x)*aInst.y)+aSwing.y*atk; vHit=aInst.w; vec3 objectNormal=swing(normal,vec3(0.),sw);';

  // 材质：贴图里画的是蓝方，红方在着色器里把蓝色换成红色、冷石头换成暖石头，金色和木头不变
  M.kitMat = function (r, id, o = {}) {
    const x = M.actorTex(r, id, o.size), war = o.war !== 0 && M.WARF, m = new T.MeshStandardMaterial({ metalness: 1, roughness: 1, side: o.side === undefined ? T.DoubleSide : o.side }), cr = !!o.creep, soft = (m.userData.soft = !!(war && !cr && M.msaa));
    const U = (m.userData.U = { uFlash: { value: 0 }, uRim: { value: new T.Color(o.rim || '#cfe8ff') }, uFade: { value: 1 }, uRed: { value: o.red ? 1 : 0 }, uTime: M.uTime, uA: { value: x.A.texture }, uB: { value: x.B.texture } });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U, war ? M.WU : null);
      if (cr) s.vertexShader = SWING + s.vertexShader.replace('#include <beginnormal_vertex>', SW).replace('#include <begin_vertex>', 'vec3 transformed=swing(position,aPivot,sw); if(aSwing.x<-9.) transformed.z-=max(aInst.z,0.)*.17;');
      s.vertexShader = `attribute vec4 aTan; attribute vec4 aCls; uniform float uRed; varying vec4 vTan; varying float vCls; varying float vRed; varying float vTon; varying vec2 vT; varying float vOy; ${war ? 'varying vec3 vWP;' : ''}\n` + s.vertexShader.replace('#include <color_vertex>', '').replace('#include <fog_vertex>', `#include <fog_vertex>
        { vec3 t=${cr ? 'swing(aTan.xyz,vec3(0.),sw)' : 'aTan.xyz'}; vec4 wp=vec4(transformed,1.); vRed=max(uRed,aCls.y/255.); vTon=1.;
        #ifdef USE_INSTANCING
          t=mat3(instanceMatrix)*t; wp=instanceMatrix*wp;
        #endif
        #ifdef USE_INSTANCING_COLOR
          vTon=instanceColor.r; vRed=max(vRed,instanceColor.g);
        #endif
          vTan=vec4(normalMatrix*t,aTan.w); vCls=aCls.x; vT=uv; vOy=position.y; ${war ? 'vWP=(modelMatrix*wp).xyz;' : ''} }`);
      s.fragmentShader = `${cr ? 'varying float vHit;' : ''} varying vec4 vTan; varying float vCls; varying float vRed; varying float vTon; varying vec2 vT; varying float vOy; uniform float uFlash,uFade,uTime; uniform vec3 uRim; uniform sampler2D uA,uB; vec4 gA,gB; float isC(float k){ return step(abs(vCls-k),.5); }\n${war ? M.WARF : ''}` + s.fragmentShader
        .replace('#include <color_fragment>', `${soft ? '' : 'if(uFade<.995){ vec2 q=floor(mod(gl_FragCoord.xy,4.)); float b=mod(q.x*2.+q.y*3.+mod(q.x*q.y,2.)*5.,8.)/8.; if(b>=uFade) discard; }'}
          gA=texture2D(uA,vT); gB=texture2D(uB,vT); { vec3 c=gA.rgb; float d=c.b-c.r, k=smoothstep(.03,.14,d)*vRed; float q=smoothstep(.22,.62,d/max(c.b,.01)); c=mix(c,gA.a>.02?vec3(c.b,c.g*.60,c.r*.30):vec3(c.b,c.g*(1.-.50*q),c.r*(1.-.45*q)),k); diffuseColor.rgb=c*(c*(c*.305306+.682171)+.012523)*vTon; }`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(gB.b,.06,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gB.a;')
        .replace('#include <normal_fragment_maps>', '{ vec3 n0=normalize(vNormal), t=normalize(vTan.xyz-n0*dot(vTan.xyz,n0)), bt=cross(n0,t)*sign(vTan.w); vec2 n2=(gB.rg*2.-1.)*1.1; normal=normalize(t*n2.x+bt*n2.y+n0*sqrt(max(.02,1.-dot(n2,n2)))*faceDirection); }')
        .replace('#include <opaque_fragment>', `{ vec3 V=normalize(vViewPosition), base=diffuseColor.rgb; float nv=saturate(dot(normal,V)), fr=pow(1.-nv,3.), cr=isC(4.);
          outgoingLight+=base*isC(0.)*(1.-gB.a)*pow(1.-nv,2.2)*.40; outgoingLight+=uRim*fr*${(o.rimK === undefined ? 0.22 : o.rimK).toFixed(2)}*(.35+.65*saturate(normal.y*.6+.5));
          outgoingLight+=(base*(1.-.8*gB.a)*vec3(.15,.145,.14)+base*gB.a*vec3(.42,.38,.32))*pow(nv,1.5);
          float pl=.92+.16*sin(uTime*2.1+vOy*2.6); vec3 eb=pow(base,vec3(1.5)); outgoingLight=mix(outgoingLight,eb*(1.5*pl)+eb*fr*1.6+outgoingLight*.22*cr+uRim*pow(1.-nv,4.)*cr*.35,gA.a);
          { float hf=${cr ? 'vHit' : 'uFlash'}; outgoingLight=mix(outgoingLight*(1.+hf*.4),vec3(1.7,1.28,.95),hf*(.22+.48*fr)); } ${war ? 'outgoingLight=warMix(outgoingLight);' : ''} }
        ${soft ? 'gl_FragColor=vec4(outgoingLight,uFade);' : '#include <opaque_fragment>'}`);
    };
    m.customProgramCacheKey = () => ['kit', war ? 'w' : '', soft ? 'm' : '', cr ? 'c' : '', o.rimK].join('|'); return m;
  };
})(typeof window !== 'undefined' ? window : globalThis);
