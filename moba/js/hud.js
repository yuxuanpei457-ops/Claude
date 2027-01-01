// 头顶信息层：血条、名字、伤害数字。全部是一次绘制的实例化矩形，字形提前画进图集，战斗中不再调用文字绘制。
(function (G) {
  const M = (G.M = G.M || {}), T = G.THREE; const N = 900, S = 1024;
  const FONT = '"PingFang SC","Noto Sans SC","Microsoft YaHei",sans-serif', NUM = '"HelveticaNeue-CondensedBlack","Arial Black","PingFang SC","Noto Sans SC",sans-serif';
  const rgb = {}; const col = (c) => rgb[c] || (rgb[c] = (() => { const v = parseInt(c.slice(1), 16); return [(v >> 16) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255]; })());

  class Hud {
    constructor() {
      this.n = 0; this.D = new Float32Array(N * 16); const q = new T.PlaneGeometry(1, 1), G0 = new T.InstancedBufferGeometry(); G0.index = q.index; G0.setAttribute('position', q.attributes.position); const B = (this.B = new T.InstancedInterleavedBuffer(this.D, 16)); B.setUsage(T.DynamicDrawUsage); 'ABCD'.split('').forEach((k, i) => G0.setAttribute('i' + k, new T.InterleavedBufferAttribute(B, 4, i * 4))); this.geo = G0; this.atlas(); this.U = { uR: { value: new T.Vector2(800, 400) }, tA: { value: this.tex } };
      const m = new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: this.U,
        vertexShader: 'uniform vec2 uR; attribute vec4 iA,iB,iC,iD; varying vec2 v; varying vec4 vB,vC,vD; varying vec2 vS; void main(){ v=position.xy+.5; vB=iB; vC=iC; vD=iD; vS=iA.zw; float c=cos(iD.y),s=sin(iD.y); vec2 q=position.xy*iA.zw; q=vec2(q.x*c-q.y*s,q.x*s+q.y*c); vec2 p=iA.xy+vec2(q.x,-q.y); gl_Position=vec4(p.x/uR.x*2.-1.,1.-p.y/uR.y*2.,0.,1.); }',
        fragmentShader: `uniform sampler2D tA; varying vec2 v,vS; varying vec4 vB,vC,vD; float box(vec2 p,vec2 b,float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
          void main(){ float m=vD.x; vec4 o=vec4(0.); vec2 px=v*vS;
            if(m<.5){ vec4 t=texture2D(tA,mix(vB.xy,vB.zw,vec2(v.x,1.-v.y))); o=vec4(t.rgb*vC.rgb,t.a); }
            else if(m<1.5){ vec2 q=px-vS*.5; float d=box(q,vS*.5,2.2); float aa=fwidth(d); float body=smoothstep(aa,-aa,d); float bd=smoothstep(-aa,aa,d+1.25); vec2 inn=vec2((px.x-1.5)/(vS.x-3.),(px.y-1.5)/(vS.y-3.)); float x=inn.x; vec3 c=vec3(.035,.045,.07); vec3 f=vC.rgb*(.62+.55*smoothstep(.0,1.,inn.y))+.22*smoothstep(.62,.80,inn.y)*smoothstep(1.,.86,inn.y); if(x<vB.y) c=vec3(1.,.93,.78); if(x<vB.x+vB.z) c=vec3(.86,.92,1.)*(.75+.3*inn.y); if(x<vB.x) c=f; if(vB.w>0.&&x<vB.x+vB.z){ float t=x*vB.w, w=fwidth(t)*.75; float n=floor(t+.5); float hit=smoothstep(w,0.,abs(t-n))*step(.5,n); float five=step(abs(mod(n+.01,5.)),.1); hit*=mix(step(.42,inn.y),1.,five); c=mix(c,vec3(.02,.03,.05),hit*.82); } c=mix(c,mix(vec3(.02,.025,.04),vec3(.30,.33,.40),smoothstep(.0,1.,v.y)),bd); o=vec4(c,1.)*body*.96; }
            else if(m<2.5){ vec2 q=v*2.-1.; float r=length(q), aa=fwidth(r); vec3 c=mix(vec3(.03,.05,.09),vec3(.12,.17,.27),v.y); float rg=smoothstep(.80-aa,.80+aa,r); c=mix(c,vC.rgb*(.65+.6*v.y),rg); c=mix(c,vec3(.02,.03,.05),smoothstep(.97-aa,.97,r)*.8); o=vec4(c,1.)*smoothstep(1.,1.-aa*1.5,r); }
            else if(m<3.5){ float d=box(px-vS*.5,vS*.5,vS.y*.5), aa=fwidth(d); vec3 c=vec3(.03,.04,.07); float x=(px.x-1.)/(vS.x-2.); if(x<vB.y) c=vec3(1.,.9,.72); if(x<vB.x) c=vC.rgb*(.65+.55*v.y); if(vB.z>.5&&x<vB.x) c=mix(c,vec3(1.,.96,.7),.75); c=mix(c,vec3(.02,.03,.05),smoothstep(-aa,aa,d+1.)); o=vec4(c,1.)*smoothstep(aa,-aa,d)*.94; }
            else { float r=length(v*2.-1.); float a=pow(max(0.,1.-r),2.); o=vec4(vC.rgb*a,a*.0); }
            gl_FragColor=o*vC.a; }` }); this.mesh = new T.Mesh(G0, m); this.mesh.frustumCulled = false; this.scene = new T.Scene(); this.scene.add(this.mesh); this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    }
    atlas() {
      const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'); let X = 4, Y = 4, H = 0; this.R = {}; this.ch = {}; x.textBaseline = 'middle'; x.lineJoin = 'round';
      const put = (key, str, font, size, stroke, grad, box) => { x.font = font; const w = Math.ceil(x.measureText(str).width) + stroke * 2 + 4, h = Math.ceil(size * 1.25) + stroke; if (X + w > S - 4) { X = 4; Y += H + 4; H = 0; } H = Math.max(H, h); const cy = Y + h / 2 + (box || 0); x.textAlign = 'left'; x.lineWidth = stroke * 2; x.strokeStyle = 'rgba(6,8,16,.94)'; x.strokeText(str, X + stroke + 2, cy); if (grad) { const g = x.createLinearGradient(0, cy - size * 0.42, 0, cy + size * 0.42); g.addColorStop(0, '#ffffff'); g.addColorStop(0.48, '#fbfbfb'); g.addColorStop(0.52, '#d2d2d2'); g.addColorStop(1, '#a8a8a8'); x.fillStyle = g; } else x.fillStyle = '#fff'; x.fillText(str, X + stroke + 2, cy); const r = [X / S, 1 - Y / S, (X + w) / S, 1 - (Y + h) / S, w / size, h / size, (w - stroke * 2 - 4) / size]; X += w + 4; return r; };
      for (const k of '0123456789+-!') this.ch[k] = put(k, k, `italic 900 62px ${NUM}`, 62, 5, 1);
      const small = `700 30px ${FONT}`; const W = (s, f = small, z = 30, st = 3.5) => { if (!this.R[s]) this.R[s] = put(s, s, f, z, st, 0); }; for (const id of M.ORDER) { W(M.HEROES[id].name); W('你 · ' + M.HEROES[id].name); } for (const k in M.MONSTER) W(M.MONSTER[k].name); for (const s of ['眩晕', '定身', '沉默', '击飞', '迷惑', '减速', '回城中']) W(s, `800 32px ${FONT}`, 32, 4); for (const k of '0123456789') this.R['l' + k] = put('l' + k, k, `800 34px ${NUM}`, 34, 0, 0);
      const t = (this.tex = new T.CanvasTexture(c)); t.premultiplyAlpha = true; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.colorSpace = T.NoColorSpace; t.anisotropy = 2;
    }
    begin(w, h) { this.n = 0; this.U.uR.value.set(w, h); }
    q(cx, cy, w, h, b0, b1, b2, b3, c, a, mode, rot) { if (this.n >= N) return; const D = this.D, o = this.n++ * 16; D[o] = cx; D[o + 1] = cy; D[o + 2] = w; D[o + 3] = h; D[o + 4] = b0; D[o + 5] = b1; D[o + 6] = b2; D[o + 7] = b3; D[o + 8] = c[0]; D[o + 9] = c[1]; D[o + 10] = c[2]; D[o + 11] = a; D[o + 12] = mode; D[o + 13] = rot || 0; }
    word(s, x, y, size, c, a = 1) { const r = this.R[s]; if (r) this.q(x, y, r[4] * size, r[5] * size, r[0], r[1], r[2], r[3], col(c), a, 0); }
    num(s, x, y, size, c, a = 1, gap = 0.94) { let w = 0; for (const k of s) { const r = this.ch[k]; if (r) w += r[6] * size * gap; } let X = x - w / 2; const C = col(c); for (const k of s) { const r = this.ch[k]; if (!r) continue; const cw = r[6] * size * gap; this.q(X + cw / 2, y, r[4] * size, r[5] * size, r[0], r[1], r[2], r[3], C, a, 0); X += cw; } }
    lvl(v, x, y, size) { const s = String(v); let w = 0; for (const k of s) w += this.R['l' + k][6] * size * 0.92; let X = x - w / 2; for (const k of s) { const r = this.R['l' + k], cw = r[6] * size * 0.92; this.q(X + cw / 2, y, r[4] * size, r[5] * size, r[0], r[1], r[2], r[3], [1, 1, 1], 1, 0); X += cw; } }
    bar(cx, cy, w, h, k, lag, sh, ticks, c) { this.q(cx, cy, w, h, k, lag, sh, ticks, col(c), 1, 1); }
    mini(cx, cy, w, h, k, lag, hl, c) { this.q(cx, cy, w, h, k, lag, hl ? 1 : 0, 0, col(c), 1, 3); }
    badge(cx, cy, d, c) { this.q(cx, cy, d, d, 0, 0, 0, 0, col(c), 1, 2); }
    glow(cx, cy, w, h, c, a) { this.q(cx, cy, w, h, 0, 0, 0, 0, col(c), a, 4); }
    draw(r) { const B = this.B; this.geo.instanceCount = this.n; if (!this.n) return; if (B.clearUpdateRanges) { B.clearUpdateRanges(); B.addUpdateRange(0, this.n * 16); } B.needsUpdate = true; r.setRenderTarget(null); const a = r.autoClear; r.autoClear = false; r.render(this.scene, this.cam); r.autoClear = a; }
  }
  M.Hud = Hud;
})(typeof window !== 'undefined' ? window : globalThis);
