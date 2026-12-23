// 特效：把 vfx.js 里的粒子、动画片、印记、弧面、光束、拖尾组合成一招一式的样子。只读对局数据，不影响结果。
// 这里放公用的动作（爆开、命中、碎裂、弹道、区域），每个英雄自己的样子写在 spells.js。
(function (G) {
  const M = (G.M = G.M || {}), T = G.THREE, g = M.geo, K = M.MK, { PRE, soft, Parts, Stamps, Shells, Beams, Trails } = M.VL; const R = Math.random, TAU = Math.PI * 2, PI = Math.PI, sin = Math.sin, cos = Math.cos, min = Math.min, max = Math.max; const rr = (a, b) => a + (b - a) * R();
  const hyp = M.hyp, lerp = M.lerp;
  // 每位英雄的主光色，比立绘色更饱和
  M.GLOWC = { taoyuan: '#ffac40', lingshuang: '#18a8ff', tieyun: '#ff9428', zuichuan: '#78d418', caiyue: '#ff1a38', xiuli: '#a028ff', yanqiu: '#1c8ce8', dengye: '#9048ff', yuanfei: '#08cc68', yantang: '#ff2888' };
  const TC = ['#4fb4ff', '#ff5a40', '#ffd27a']; const cc = {}, col = (c) => cc[c] || (cc[c] = new T.Color(c));
  // 发光的颜色再艳一档：浅粉、浅绿叠在亮石板上会发白，拉开之后才看得出是什么颜色；本来就是白的不动
  // 在看得见的颜色上拉开，橙的还是橙，不会被推成大红
  const vc = {}, viv = (c) => { if (vc[c]) return vc[c]; const q = new T.Color(c).convertLinearToSRGB(), m = (q.r + q.g + q.b) / 3, x = max(q.r, q.g, q.b), f = (v) => max(0, m + (v - m) * 1.75), a = f(q.r), b = f(q.g), d = f(q.b), k = x / (max(a, b, d) || 1); return (vc[c] = q.setRGB(a * k, b * k, d * k).convertSRGBToLinear()); }; const pick = (a) => (Array.isArray(a) ? a[(R() * a.length) | 0] : a);
  // 实物的暗面没写就用自己的深色
  const dm = {}, dim = (c) => dm[c] || (dm[c] = col(c).clone().multiplyScalar(0.1));
  const dk = {}, dark = (c) => dk[c] || (dk[c] = col(c).clone().multiplyScalar(0.34)); const WHITE = col('#ffffff');

  // —— 图案编号 —— 前 64 个是小图，64 往后是动画，见 tools/vfx
  const NAMES = 'GLOW STREAK STAR RING SPIKE CUT HALO FLARE FLAME SMOKE DUST WISP DROP TEAR SPLAT BUBBLE ROCK CHIP SHARD BRICK ICE SNOW IRON SPLINT FLAKE CURL CRANE MOON PETAL PEONY LEAF FEATHER BLOOM FLOWER MOTH LOOP CROSS KNOT RIBBON KITE SEAL LANTERN GOURD PAPER CLOUD BURST BELL COIN DAB DAB2 CLAW XCUT SPARK LINES STAMP GEAR CLOD DROPS EMBER SOOT SHAFT HEX CHEV NOISE BOOM FIRE PUFF SPLASH SWIRL'.split(' ');
  const PK = (M.PK = {}); NAMES.forEach((k, i) => (PK[k] = i)); PK.INK = PK.DROP;
  const { GLOW, STREAK, STAR, RING, SPIKE, CUT, HALO, FLARE, FLAME, SMOKE, DUST, WISP, DROP, TEAR, SPLAT, ROCK, CHIP, SHARD, FLAKE, LEAF, BURST, LINES, EMBER, CLOD, BOOM, FIRE, PUFF, SPLASH, SWIRL } = PK;
  // 类别：0 有明暗的实物，1 发光，2 火苗，3 烟；MD 是默认的动法：1 翻滚，2 扇翅膀
  const CL = NAMES.map((k) => (/^(GLOW|STREAK|STAR|RING|SPIKE|CUT|HALO|FLARE|DUST|WISP|BUBBLE|SNOW|BURST|CLAW|XCUT|SPARK|LINES|STAMP|EMBER|SHAFT|HEX|CHEV)$/.test(k) ? 1 : k === 'FLAME' ? 2 : k === 'SMOKE' ? 3 : 0)), MD = NAMES.map((k) => (/^(CHIP|SHARD|BRICK|SPLINT|FLAKE|CURL|PETAL|PEONY|LEAF|FEATHER|PAPER|COIN)$/.test(k) ? 1 : k === 'MOTH' ? 2 : 0));
  // 地面图案和条带的编号
  const SIG = (M.SIG = { wheel: 0, chime: 1, forge: 2, whirl: 3, cutout: 4, hoop: 5, inkring: 6, carousel: 7, kites: 8, begonia: 9, cracks: 10, blot: 11, frost: 12, crackle: 13, soot: 14, seal: 15, stamp: 16, cross: 17, snip: 18, puddle: 19, gale: 20, bloom: 21, boil: 22, slashes: 23, cloud: 24, lattice: 25, moon: 26, ripple: 27 });
  const BD = (M.BD = { energy: 0, flame: 1, liquid: 2, brush: 3, lace: 4, silk: 5, wind: 6, chimes: 7, brick: 8, lava: 9, bolt: 10, glitter: 11, smoke: 12, scroll: 13, stitch: 14, beam: 15 });
  // 打在什么上面就崩出什么：瓷土兵、野怪、石塔；脚下是石板、草地、泥土还是水
  const CHIPS = [['#dce8f4', '#4a7fc0', '#8d7c68'], ['#d0704a', '#93402a', '#e6b088'], ['#7a6a58', '#54503c', '#a89878']], STONE = ['#cfc9bc', '#948d80', '#6f6a60'];

  // —— 地面贴花 ——
  const flat = new T.PlaneGeometry(2, 2); flat.rotateX(-PI / 2);
  const DK = (M.DK = { circle: 0, ring: 1, cone: 2, line: 3, splat: 4, warn: 5, rune: 6, dash: 7, ink: 8, shade: 9, crack: 10, scorch: 11, self: 12, unit: 13, target: 14, spot: 15, reach: 16 });
  const WRECK = {
    jarA: { s: 0.17, c: ['#f0f4f6', '#dfe6ea', '#2a5cb0', '#f0f4f6'], dust: '#c9ccd0' }, jarB: { s: 0.15, c: ['#2f78c8', '#5fb0ea', '#123f8c', '#e2ab48'], dust: '#b4bcc6' }, jarC: { s: 0.15, c: ['#6b4026', '#8a5a3a', '#3a2214', '#c83a28'], wet: ['#6e3a14', '#b06a28'], dust: '#b09a80' },
    crate: { s: 0.19, c: ['#a8764a', '#7a5232', '#c89a68', '#5e3c24'], dust: '#b8a084' }, basket: { s: 0.13, c: ['#c89a5a', '#8a6230', '#e0bc78'], bits: 8, bc: ['#e87820', '#f59a34', '#d85a18'], dust: '#b8a47c' },
  };
  class Decals {
    constructor(scene, max) {
      this.max = max; this.n = 0; const G0 = new T.InstancedBufferGeometry(); G0.index = flat.index; G0.setAttribute('position', flat.attributes.position); this.D = new Float32Array(max * 16); const B = (this.B = new T.InstancedInterleavedBuffer(this.D, 16)); B.setUsage(T.DynamicDrawUsage); 'ABCD'.split('').forEach((k, i) => G0.setAttribute('i' + k, new T.InterleavedBufferAttribute(B, 4, i * 4))); this.geo = G0; G0.instanceCount = 0;
      const m = new T.ShaderMaterial(Object.assign({ polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: { uT: M.uTime, uN: { value: M.TEX.detail } }, vertexShader: 'attribute vec4 iA,iB,iC,iD; varying vec2 vU; varying vec4 vC,vD,vS; void main(){ vU=vec2(position.x,position.z); float c=cos(iA.w),s=sin(iA.w); vec2 q=vU*iB.xy; vec3 p=iA.xyz+vec3(q.x*c+q.y*s,0.,-q.x*s+q.y*c); vC=iC; vD=iD; vS=iB; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }',
        fragmentShader: `uniform float uT; uniform sampler2D uN; varying vec2 vU; varying vec4 vC,vD,vS; float N(vec2 p){ return smoothstep(.25,.75,texture2D(uN,p).r); } float L(float d,float w,float px){ return smoothstep(w+px,max(0.,w-px),abs(d)); }
        void main(){ float k=vS.z,p2=vS.w,p=vD.x,add=vD.y; float r=length(vU), an=atan(vU.x,vU.y), a=0., px=fwidth(r)*1.1; float R=max(vS.x,vS.y); float m1=1./R; vec3 c=vC.rgb; float hot=0.;
          if(k<.5){ if(r>1.) discard; a=.05+.17*pow(r,3.)+.95*L(r-1.+.05*m1,.028*m1,px)+.35*L(r-1.+.24*m1,.012*m1,px); float tk=step(.72,fract(an/6.28318*36.+uT*.15)); a+=.45*tk*L(r-1.+.145*m1,.05*m1,px); }
          else if(k<1.5){ float f=1.-pow(1.-p,2.6); if(r>f+.06) discard; float w=.34*(1.-f)+.05, n=N(vec2(an*.8,r*.35+p2)); a=smoothstep(f-w,f,r)*smoothstep(f+.05,f,r)*(.35+.95*n); a+=1.2*L(r-f,.018,px)*(1.-p); a*=pow(1.-p,1.25)*1.3; hot=.16*L(r-f,.02,px)*(1.-p); }
          else if(k<2.5){ if(r>1.||abs(an)>p2) discard; float ed=(p2-abs(an))*r*R; a=.10+.26*r*r+.95*L(r-1.+.05*m1,.03*m1,px)+.9*smoothstep(.07,.03,ed)+.20*smoothstep(.45,0.,ed); a+=.20*smoothstep(.12,0.,abs(fract(r-uT*.55)-.5))*r; }
          else if(k<3.5){ float x=abs(vU.x), y=vU.y*.5+.5; float ex=(1.-x)*vS.x, ey=(1.-vU.y)*vS.y; if(ey<0.||ex<0.) discard; a=.10+.9*smoothstep(.07,.03,ex)+.24*smoothstep(.5,0.,ex); float ch=fract((vU.y*vS.y-abs(vU.x)*vS.x*-.55)*.55-uT*1.3); a+=.42*smoothstep(.62,.95,ch)*smoothstep(1.,.98,ch); a+=.9*smoothstep(.07,.03,ey); a*=smoothstep(0.,.10,y); }
          else if(k<4.5){ vec2 q=vU+.16*(vec2(N(vU*.22+p2),N(vU*.22+p2+.4))-.5); float e=.56+.42*(N(vec2(an*.10+p2,p2))-.5)+.24*(N(vec2(an*.31,p2+.3))-.5); float rr=length(q); a=smoothstep(e,e-.07,rr); float dots=smoothstep(.80,.88,N(vU*.55+p2*1.7))*smoothstep(1.,.75,r); a=max(a,dots); c*=.75+.55*N(vU*.35+p2); hot=.12*smoothstep(.12,.02,abs(rr-e+.14))*step(rr,e); a*=.93; }
          else if(k<5.5){ if(r>1.) discard; float f=step(r,p); a=.07+.20*f+.22*pow(r,4.)+.95*L(r-1.+.05*m1,.03*m1,px)+.9*L(r-p,.022*m1,px)*step(.02,p); a+=.35*step(.5,fract(an/6.28318*18.-uT*.25))*L(r-1.+.2*m1,.05*m1,px); hot=.25*f*N(vU*.4+uT*.05); }
          else if(k<6.5){ if(r>1.) discard; float t=uT*.35+p2, g1=an+t, g2=an-t*1.4; a=.95*L(r-.975,.010,px)+.6*L(r-.90,.005,px); float tk=step(.62,fract(g1/6.28318*48.)); a+=.7*tk*L(r-.937,.020,px); float s1=abs(fract(g1/6.28318*8.)-.5)*2.; a+=.85*L(r-.80+.10*s1*s1,.009,px)+.55*L(r-.62-.12*s1,.007,px); float sd=6., aa=mod(g2,6.28318/sd)-3.14159/sd; float po=cos(aa)*r; a+=.8*L(po-.50,.008,px)*step(r,.585); aa=mod(g2+.5236,6.28318/sd)-3.14159/sd; po=cos(aa)*r; a+=.8*L(po-.50,.008,px)*step(r,.585); a+=.7*L(r-.33,.010,px); float pt=abs(sin(g1*3.))*.24; a+=.5*L(r-.07-pt,.010,px); a+=.16*(1.-r)+.10*smoothstep(.7,1.,r); a*=smoothstep(0.,.18,p+.05); }
          else if(k<7.5){ if(r>1.) discard; float bd=L(r-.93,.045,px); float d=smoothstep(.40,.46,abs(fract(an/6.28318*p2+uT*.25)-.5)*1.); a=bd*(1.-d)+.6*L(r-.99,.007,px)+.6*L(r-.87,.007,px)+.10*pow(r,3.); }
          else if(k<8.5){ float y=vU.y*.5+.5, x=vU.x; float w=.62+.42*(N(vec2(y*.45*vS.y*.4,p2))-.5)-.35*pow(abs(y-.45)*1.7,3.); float br=N(vec2(x*.9+p2,y*.07*vS.y)); if(abs(x)>w) discard; a=smoothstep(w,w-.14,abs(x))*mix(1.,smoothstep(.18,.55,br),smoothstep(.45,1.,y)); a*=smoothstep(0.,.04,y)*smoothstep(p,p-.05,y); c*=.7+.7*br; hot=.05*smoothstep(.75,.9,br); }
          else if(k<9.5){ a=pow(max(0.,1.-r),1.3)*.95; }
          else if(k<10.5){ if(r>1.) discard; float n0=N(vU*.17+p2), sg=an/6.28318*7.+p2*7.+n0*.9*r; float id=floor(sg), f=abs(fract(sg)-.5); float len=.55+.45*fract(sin(id*12.9)*43758.5); float w=(.06/max(r,.08))*(1.-r/len)*.5; float cr=smoothstep(w,w*.3,f)*step(r,len); float sg2=an/6.28318*15.+n0*2.2*r; float f2=abs(fract(sg2)-.5); cr=max(cr,smoothstep(.03/max(r,.1)*(1.-r/.8),0.,f2)*step(.22,r)*step(r,.8)*.8); float rg=L(r-.42-.1*n0,.014,px)*step(.35,N(vec2(an*.4,p2))); cr=max(cr,rg*.8); float glow=pow(1.-p,2.2); a=max(cr*.9,.42*pow(max(0.,1.-r),1.2)); c=mix(vec3(.035,.028,.026),vC.rgb*(1.6+2.4*(1.-r)),cr*glow); a*=smoothstep(1.,.65,p); add=.0; }
          else if(k<11.5){ float n=N(vU*.3+p2); a=smoothstep(1.,.25,r+.45*(n-.5))*.85; c*=.6+.8*n; hot=pow(max(0.,1.-p*2.2),2.)*smoothstep(.6,.85,N(vU*.6+p2*2.))*1.5; }
          else if(k<12.5){ if(r>1.) discard; a=.95*L(r-.80,.030,px)+.35*L(r-.93,.010,px)+.16*smoothstep(.35,.8,r)*step(r,.8); float d=abs(an); float y=vU.y; float tr=step(.86,y)*step(abs(vU.x),(1.0-y)*.95); a=max(a*(1.-smoothstep(.36,.26,d)*smoothstep(.7,.75,r)),tr*1.1); a+=.45*smoothstep(.10,.0,abs(fract(an/6.28318*3.+uT*.16)-.5)-.38)*L(r-.80,.030,px); }
          else if(k<13.5){ if(r>1.) discard; a=.85*L(r-.86,.035,px)+.14*smoothstep(.3,.86,r)*step(r,.86); a*=.72+.28*step(.25,fract(an/6.28318*4.+.125)); }
          else if(k<14.5){ if(r>1.) discard; float g1=an+uT*1.2; float q=fract(g1/6.28318*4.); float br=step(.18,q)*step(q,.82); a=.95*L(r-.88,.045,px)*br; a+=.75*L(r-.70,.012,px); a+=.8*smoothstep(.055,.04,abs(q-.5)*(1.8-r))*step(.70,r)*step(r,.86); }
          else if(k<15.5){ a=pow(max(0.,1.-r),1.8); hot=pow(max(0.,1.-r),6.)*.6; }
          else { float d=(1.-r)*R-.14; if(d<-.14||d>1.5) discard; float q=px*R, w=.034+.012*p2+.045*p, ad=abs(d), ar=exp(-an*an*7.)*vD.w; float ln=smoothstep(w+q,max(0.,w-q),ad), gl=step(0.,d)*pow(max(0.,1.-d/min(1.5,R*.34)),2.2), dk=.36*smoothstep(w+.11,w,ad)*(1.-ln); gl*=.75+.5*N(vU*R*.08+uT*.012); float b=ln*(.74+.24*p2+.4*ar+.4*p)+gl*(.17+.13*p2+.55*ar+.34*p); a=b+dk; c=mix(c,vec3(1.,.52,.08),p2*min(1.,.85+ar*.4)); c+=c*ln*(.25+.4*p2+1.3*ar+.9*p); c*=b/max(a,.001); add=1.-ln; }
          a=clamp(a,0.,1.6)*vC.a; if(a<.004) discard; vec3 o=(c*vD.z+vec3(hot)*max(vD.z,.6))*a; gl_FragColor=vec4(o,k>15.5||k<.5?min(a,1.)*(1.-add*.42):mix(min(a,1.),1.-exp(-a*2.2),add)); }` }, PRE)); this.mesh = new T.Mesh(G0, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; scene.add(this.mesh);
    }
    put(k, x, y, z, sx, sz, rot, c, a, p, p2, add, h, w) { if (this.n >= this.max) return; const D = this.D, o = this.n++ * 16; D[o] = x; D[o + 1] = y; D[o + 2] = z; D[o + 3] = rot; D[o + 4] = sx; D[o + 5] = sz; D[o + 6] = k; D[o + 7] = p2; D[o + 8] = c.r; D[o + 9] = c.g; D[o + 10] = c.b; D[o + 11] = a; D[o + 12] = p; D[o + 13] = add; D[o + 14] = h; D[o + 15] = w || 0; }
    flush() { const B = this.B; this.geo.instanceCount = this.n; if (B.clearUpdateRanges) { B.clearUpdateRanges(); B.addUpdateRange(0, this.n * 16); } B.needsUpdate = true; this.n = 0; }
  }

  // —— 弹道与道具模型 ——
  const PG = {}; const kit = (f) => { const k = new M.Kit(K.stone); k.bone('b', null, 0, 0, 0); f((gm, c, o) => k.add('b', gm, c, o), k); return k.geometry(); }; const GD = '#e8b048';
  const PM = {
    bolt: (a) => a(g.oct(), '#fff2b0', { s: [0.09, 0.09, 0.32], gl: 1 }),
    tower: (a) => PM.shard(a, '#58b4ff'), towerR: (a) => PM.shard(a, '#ff6a24'),
    shard: (a, c) => { a(g.sph(14, 10), c, { s: 0.14, gl: 0.9 }); a(g.sph(10, 8), '#ffffff', { p: [0, 0.06, 0.03], s: 0.105, gl: 1 }); for (let i = 0; i < 4; i++) { const b = i * PI / 2 + 0.4; a(g.oct(), c, { p: [sin(b) * 0.2, cos(b) * 0.2, -0.08], r: [0.3 * cos(b), -0.3 * sin(b), 0], s: [0.035, 0.035, 0.17], gl: 0.75, top: '#ffffff' }); } a(g.tor(0.1, 24), GD, { p: [0, 0, 0], s: 0.22, m: K.gold }); },
    arrow: (a) => { a(g.cyl(1, 1, 7), '#6a4024', { r: [PI / 2, 0, 0], s: [0.022, 0.9, 0.022], m: K.wood }); a(g.cone(4), '#d8fff0', { p: [0, 0, 0.55], r: [PI / 2, 0, 0], s: [0.07, 0.26, 0.05], m: K.steel }); a(g.cone(4), '#a8ffe0', { p: [0, 0, 0.6], r: [PI / 2, 0, 0], s: [0.03, 0.2, 0.02], gl: 1 }); for (let i = 0; i < 3; i++) a(g.box(), i ? '#38c48c' : '#ff6f5e', { p: [sin(i * 2.09) * 0.05, cos(i * 2.09) * 0.05, -0.38], r: [0, 0, -i * 2.09], s: [0.01, 0.12, 0.2], m: K.silk }); },
    needle: (a) => { a(g.cyl(0.08, 1, 8), '#f0e4ff', { r: [PI / 2, 0, 0], s: [0.032, 0.85, 0.032], m: K.steel }); a(g.sph(8, 6), '#e0a0ff', { p: [0, 0, -0.42], s: 0.06, gl: 1 }); },
    thread: (a) => { a(g.cyl(0.08, 1, 8), '#fff0fa', { r: [PI / 2, 0, 0], s: [0.05, 1.2, 0.05], m: K.steel }); a(g.tor(0.18, 18), '#ff5fa8', { p: [0, 0, -0.66], r: [0, PI / 2, 0], s: 0.13, gl: 0.9 }); },
    note: (a) => { a(g.oct(), '#c8f6ff', { s: [0.13, 0.2, 0.13], gl: 1 }); a(g.tor(0.1, 24), '#d8f4ff', { r: [0.4, 0, 0], s: 0.27, m: K.steel }); a(g.tor(0.08, 24), '#8fe0ff', { r: [PI / 2, 0.5, 0], s: 0.33, gl: 1 }); },
    ink: (a) => { a(g.sph(12, 9), '#0c1220', { s: [0.17, 0.17, 0.3], m: K.glaze }); a(g.sph(8, 6), '#0c1220', { p: [0.08, 0.06, -0.26], s: 0.07, m: K.glaze }); a(g.sph(8, 6), '#0c1220', { p: [-0.07, -0.02, -0.34], s: 0.05, m: K.glaze }); a(g.sph(6, 5), '#4fd0f0', { p: [0, 0.03, 0.2], s: 0.06, gl: 1 }); },
    flame: (a) => { a(g.sph(10, 8), '#ffd27a', { s: [0.13, 0.13, 0.2], gl: 1 }); },
    spark: (a) => { a(g.cyl(1, 1, 10), '#c81838', { r: [PI / 2, 0, 0], s: [0.07, 0.34, 0.07], m: K.glaze }); for (const z of [-0.12, 0.12]) a(g.tor(0.25, 12), GD, { p: [0, 0, z], s: 0.07, m: K.gold }); a(g.sph(6, 5), '#ffef9e', { p: [0, 0, -0.2], s: 0.08, gl: 1 }); },
    crane: (a, k) => { a(g.ext([[0, 0.5], [0.12, 0], [0, -0.5], [-0.12, 0]], 0.03, 0), '#ffffff', { r: [PI / 2, 0, 0], s: 1.2, m: K.silk }); k.both('b', g.ext([[0, 0.22], [0.75, 0.3], [0.45, -0.05], [0, -0.22]], 0.015, 0), '#ff5a6a', { p: [0.04, 0.05, 0], r: [PI / 2, 0.35, 0], top: '#fff0f0', m: K.silk }); a(g.cone(4), '#ffffff', { p: [0, 0.2, 0.6], r: [0.9, 0, 0], s: [0.05, 0.5, 0.05], m: K.silk }); a(g.sph(6, 5), '#ff8a98', { p: [0, 0.4, 0.78], s: 0.05, gl: 1 }); },
    wave: (a) => { for (let i = 0; i < 3; i++) a(g.tor(0.035, 36, 2.2), i ? '#8ff0ff' : '#e8fcff', { p: [0, 0, -i * 0.35], r: [PI / 2, 0, 0.47], s: 1.1 - i * 0.22, gl: 1 }); },
    inkline: (a) => { a(g.sph(16, 12), '#0a0f1c', { s: [0.5, 0.3, 0.72], m: K.glaze }); a(g.sph(10, 8), '#10182c', { p: [0.24, 0.1, 0.35], s: 0.2, m: K.glaze }); a(g.sph(10, 8), '#0a0f1c', { p: [-0.3, 0.02, -0.5], s: 0.23, m: K.glaze }); a(g.sph(10, 8), '#0a0f1c', { p: [0.2, 0.05, -0.7], s: 0.15, m: K.glaze }); a(g.tor(0.05, 30), '#58c8e8', { p: [0, 0.05, 0.1], r: [PI / 2, 0, 0], s: [0.6, 0.8, 0.5], gl: 0.9 }); },
    guide: (a, k) => M.lanternInto(k, 'b', 0, 0, 0, 0.27, '#ffb347'),
    bigkite: (a, k) => { k.both('b', g.ext([[0, 0.7], [0.5, 0.35], [1.5, 0.5], [1.1, -0.1], [0.4, -0.3], [0, -0.7]], 0.02, 0), '#2aa870', { p: [0, 0, 0], r: [1.75, 0, 0], top: '#fff1b8', m: K.ornate }); k.both('b', g.box(), GD, { p: [0.75, 0.04, 0.42], r: [0, -0.18, 0], s: [1.5, 0.03, 0.04], m: K.gold }); a(g.sph(12, 9), '#ff5a48', { p: [0, 0.05, 0.2], s: [0.22, 0.13, 0.5], m: K.glaze }); for (let i = 0; i < 5; i++) a(g.cyl(1, 1, 10), i % 2 ? '#ffc020' : '#d82038', { p: [0, -0.05, -0.8 - i * 0.24], r: [0, 0, PI / 2], s: [0.06, 0.28, 0.06], m: K.glaze }); },
    rocket: (a) => { a(g.cyl(1, 1, 14), '#d01830', { r: [PI / 2, 0, 0], s: [0.13, 0.62, 0.13], m: K.glaze }); for (const z of [-0.24, 0.02, 0.26]) a(g.tor(0.15, 18), GD, { p: [0, 0, z], s: 0.133, m: K.gold }); a(g.cone(14), '#ffc830', { p: [0, 0, 0.46], r: [PI / 2, 0, 0], s: [0.15, 0.32, 0.15], m: K.gold }); a(g.sph(8, 6), '#ffd890', { p: [0, 0, -0.36], s: 0.1, gl: 1 }); a(g.cyl(1, 1, 7), '#6a4024', { p: [0.1, 0, -0.6], r: [PI / 2, 0, 0], s: [0.018, 0.9, 0.018], m: K.wood }); },
    spinner: (a) => { for (let i = 0; i < 4; i++) { const t = i * PI / 2; a(g.cyl(1, 1, 12), i % 2 ? '#ffb818' : '#d01830', { p: [sin(t) * 0.28, 0, cos(t) * 0.28], r: [PI / 2, t + 0.7, 0, 'YXZ'], s: [0.09, 0.42, 0.09], m: K.glaze }); a(g.sph(6, 5), '#fff0a0', { p: [sin(t + 0.6) * 0.5, 0, cos(t + 0.6) * 0.5], s: 0.07, gl: 1 }); } a(g.sph(10, 8), '#fff0a0', { s: 0.14, gl: 1 }); a(g.tor(0.1, 24), GD, { r: [PI / 2, 0, 0], s: 0.3, m: K.gold }); },
    mud: (a) => { a(g.ico(1), '#7a4a2c', { s: 0.4, top: '#c08050' }); a(g.ico(1), '#8f5a38', { p: [0.27, 0.1, 0.1], s: 0.21 }); a(g.ico(1), '#6a3e24', { p: [-0.2, -0.1, -0.2], s: 0.24 }); a(g.tor(0.09, 20), '#e8a060', { p: [0, 0.05, 0], r: [1.2, 0.3, 0], s: 0.38, gl: 0.5 }); },
    lantern: (a, k) => M.lanternInto(k, 'b', 0, 0, 0, 0.3, '#ff9a3c'),
    kiln: (a) => { a(g.lathe([[1, 0], [0.98, 0.35], [0.8, 0.68], [0.45, 0.9], [0.22, 0.96], [0.2, 1.12], [0.26, 1.16]], 36), '#a8603f', { top: '#f0a068', m: K.stone }); for (const [y, r] of [[0.02, 1.0], [0.36, 0.985], [0.69, 0.8]]) a(g.tor(0.02, 48), '#ff9a40', { p: [0, y, 0], r: [PI / 2, 0, 0], s: r, gl: 1 }); },
    bell: (a) => { a(M.bellG(), '#d9a540', { top: '#fff0b8', m: K.ornate }); a(g.tor(0.05, 40), '#3f9c90', { p: [0, -0.1, 0], r: [PI / 2, 0, 0], s: 0.7, m: K.glaze }); a(g.tor(0.02, 40), '#ffe9a0', { p: [0, 0.12, 0], r: [PI / 2, 0, 0], s: 0.64, gl: 0.8 }); },
    // 千山：一簇水墨山峰。峰顶墨重、山腰留白、山脚化进云雾，沿着山势有一道道皴笔
    mount: (a, k) => {
      const h1 = (x) => { const t = sin(x * 127.1) * 43758.5453; return t - Math.floor(t); }, n1 = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, e = y - j, u = f * f * (3 - 2 * f), v = e * e * (3 - 2 * e), q = (a, b) => h1(a * 1.7 + b * 57.3); return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v; };
      const cl = (x) => (x < 0 ? 0 : x > 1 ? 1 : x), ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
      [[0, 0, 0.60, 1.2, 60, 20], [0.5, 0.16, 0.38, 0.74, 38, 14], [-0.46, 0.10, 0.37, 0.86, 38, 14], [0.14, 0.48, 0.33, 0.48, 32, 11], [-0.2, -0.4, 0.34, 0.62, 32, 11]].forEach(([x, z, r, h, nu, nv], q) => {
        const rid = (u, v) => { const t = u * TAU, w = 0.5 * sin(v * 4 + q); return 0.62 * (1 - Math.abs(sin(t * 2.5 + q * 1.3 + w))) + 0.38 * (1 - Math.abs(sin(t * 5.5 + q * 2.1 - w * 1.4))); }, prof = (v) => 0.02 + 0.98 * (0.6 * (1 - v ** 1.9) + 0.4 * (1 - v) ** 2.6), lx = (h1(q + 3) - 0.5) * 0.22, lz = (h1(q + 7) - 0.5) * 0.16;
        k.sheet({ at: 'b', nu, nv, closed: true, gl: 0.45, m: K.silk, f: (u, v) => { const t = u * TAU, R1 = r * prof(v) * (0.80 + 0.42 * rid(u, v) * (1 - v * 0.5)) * (0.94 + 0.12 * n1(u * nu * 0.5, v * 7)); return [x + sin(t) * R1 + lx * v * v, h * v + 0.05 * rid(u, v) * v * (1 - v), z + cos(t) * R1 + lz * v * v]; },
          c: (u, v) => { const g = rid(u, v), cr = (1 - g) ** 2, st = n1(u * nu * 0.9 + v * 2.2, v * 4.5 + q * 9), wash = 0.22 + 0.62 * ss(0.30, 0.98, v), ink = wash + cr * 0.55 * ss(0.10, 0.5, v) + (st > 0.56 ? 0.34 : -0.10) * ss(0.12, 0.40, v); return ['#c4d0dc', '#0c1626', cl(ink) * ss(0.02, 0.26, v)]; } });
      });
    },
    rock: (a) => a(g.ico(1), '#8a7a68', { s: [1, 0.8, 0.9], top: '#c8b8a0' }),
  };
  PM.arrowbig = PM.arrow; PM.min_range = PM.bolt; PM.min_siege = PM.mud; PM.mon_carp = PM.note; PM.mon_kiln = PM.flame; PM.min_ = PM.bolt; PM.orb = PM.note;
  const pgeo = (v) => PG[v] || (PG[v] = kit(PM[v] || PM.bolt));

  // 每个英雄的技能、弹道、区域，写在 spells.js 里登记到这三张表
  const SPELL = (M.CASTFX = {}), SHOT = (M.SHOT = {}), FIELD = (M.FIELD = {}); const at = (u) => (u.rx === undefined ? { x: u.x, z: u.z } : { x: u.rx, z: u.rz });
  const val = (v, e) => (typeof v === 'number' ? v : v[0] + (v[1] - v[0]) * e), big = (v) => (typeof v === 'number' ? v : max(v[0], v[1]));
  // 条带图案长是宽的 8.5 倍：按弧长和带宽算出该铺几遍，绕满一圈的取整，接缝才对得上
  const reps = (ty, s) => { const R1 = big(s.R), W0 = big(s.W), W = ty === 3 ? W0 : Math.abs(W0), H = Math.abs(big(s.H)), sp = Math.abs(s.span || TAU), w = ty === 1 ? W : ty === 2 ? hyp(W, H) : ty === 3 ? ((R1 + H) / 2) * (1.57 + W - (s.x4 || 0)) : ty === 4 ? W : H, l = ty === 4 ? hyp(R1 * sp * 0.85, H) : R1 * sp * (ty === 3 ? cos((1.57 - (s.x4 || 0) - W0) / 2) : 1), n = (l / (8.5 * max(0.1, w))) * 1.35; return sp > 6.2 && ty !== 4 ? max(1, Math.round(n)) : max(0.3, n); };

  class FX {
    constructor(scene, q, r) {
      const V = M.VTEX, hi = q > 0; this.scene = scene; this.q = q; this.k = q > 1 ? 1 : hi ? 0.8 : 0.5; this.t = 0; this.see = () => true;
      this.S = new Stamps(scene, 76, V, 4); this.D = new Decals(scene, 220); this.R = new Trails(scene, hi ? 48 : 26, V, 11); this.A = new Parts(scene, hi ? 220 : 100, V.fly, 'fly', 11.2); this.H = new Shells(scene, 60, V, 11.5); this.P = new Parts(scene, hi ? 2400 : 1000, V.spr, 'spr', 12); this.B = new Beams(scene, 64, V, 12.5); this.N = new Parts(scene, 260, V.spr, 'now', 13);
      this.dec = []; this.st = []; this.sh = []; this.items = []; this.proj = new Map(); this.zone = new Map(); this.lights = []; this.shocks = []; this.later = []; this.vig = 0; this.mat = M.unitMat({ rim: '#ffffff', war: 1, rimK: 0.4 }); this.free = {}; this.motes();
    }
    // 模型对象池
    take(vis, mat) { const L = this.free[vis] || (this.free[vis] = []); const m = L.pop() || new T.Mesh(pgeo(vis), mat || this.mat); m.material = mat || this.mat; m.scale.setScalar(1); m.rotation.set(0, 0, 0); m.castShadow = false; m.visible = true; this.scene.add(m); m.userData.vis = vis; return m; }
    give(m) { this.scene.remove(m); (this.free[m.userData.vis] || (this.free[m.userData.vis] = [])).push(m); }
    // 空气里的花瓣和光尘
    motes() {
      const n = this.q > 0 ? 110 : 50, q = new T.PlaneGeometry(1, 1), G0 = new T.InstancedBufferGeometry(), S = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) S[i] = R(); G0.index = q.index; G0.setAttribute('position', q.attributes.position); G0.setAttribute('iS', new T.InstancedBufferAttribute(S, 4)); G0.instanceCount = n; this.mU = { uT: M.uTime, uC: { value: new T.Vector3() }, tA: { value: M.VTEX.spr } };
      const m = new T.ShaderMaterial(Object.assign({ uniforms: this.mU, vertexShader: 'uniform float uT; uniform vec3 uC; attribute vec4 iS; varying vec2 vU; varying vec4 vC; void main(){ float pet=step(iS.w,.42); vec3 bx=vec3(34.,7.,26.); vec3 v=vec3(.55+.4*iS.y,-(.16+.30*iS.z)*mix(-.25,1.,pet),.22-.3*iS.x); vec3 p=vec3(iS.x,iS.y,iS.z)*bx+v*uT+vec3(sin(uT*.7+iS.w*40.),0.,cos(uT*.6+iS.x*30.))*.5; vec3 lo=vec3(uC.x-17.,0.,uC.z-13.); p=lo+mod(p-lo,bx); float s=mix(.028+.03*iS.z,.10+.06*iS.z,pet); float a=uT*(1.+iS.x*2.)+iS.y*20.; vec2 q=position.xy*s; q.x*=mix(1.,.3+.7*abs(cos(a*1.3)),pet); q=vec2(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a)); vec4 mv=viewMatrix*vec4(p,1.); mv.xy+=q; float kd=mix(0.,28.,pet); vU=(vec2(mod(kd,8.),floor(kd/8.))+vec2(position.x+.5,.5-position.y))/8.; float red=smoothstep(-6.,6.,p.x+4.*sin(iS.w*50.)); vec3 pc=mix(vec3(.95,.52,.66),vec3(.90,.34,.07),red); float tw=.5+.5*sin(uT*2.+iS.x*60.); vC=vec4(mix(mix(vec3(.7,1.3,2.2),vec3(2.4,1.3,.5),red)*tw,pc,pet),pet)*smoothstep(0.,.8,p.y)*smoothstep(7.,5.,p.y); gl_Position=projectionMatrix*mv; }', fragmentShader: 'uniform sampler2D tA; varying vec2 vU; varying vec4 vC; void main(){ vec4 t=texture2D(tA,vU); gl_FragColor=vec4(vC.rgb*t.r*mix(1.,.5+.8*t.g,step(.01,vC.a)),t.r*vC.a); }' }, PRE)); this.mote = new T.Mesh(G0, m); this.mote.frustumCulled = false; this.mote.renderOrder = 9; this.scene.add(this.mote);
    }

    // —— 基本动作 ——
    // 一张小图或一段动画。h 亮度；st 沿速度拉长；dl 延迟出现；c2 发光的会慢慢变成这个颜色，实物的是暗面；m 1 翻滚 2 扇翅膀 3 平躺在地上；tw 闪烁
    p(k, x, y, z, o, Q) {
      const f = k > 63, cl = f ? 0 : CL[k], c = pick(o.c) || '#ffffff', c2 = pick(o.c2), h = o.h === undefined ? (f ? 1.2 : cl === 1 || cl === 2 ? 2.2 : 1) : o.h, now = Q === this.N;
      (Q || (f ? this.A : this.P)).add(f ? k - 64 : k, cl, x, y, z, o.vx || 0, o.vy || 0, o.vz || 0, now ? -(o.k || 0.2) : o.dl || 0, now ? 1 : o.life || 0.5, cl === 1 ? viv(c) : col(c), h, o.a === undefined ? 1 : o.a, o.s || 0.3, o.grow || 0, o.r === undefined ? (f ? 0 : R() * TAU) : o.r, o.vr || 0, o.st || (o.flip ? -1 : 0), o.g || 0, o.drag || 0,
        c2 ? (cl === 1 ? viv(c2) : col(c2)) : k === SPLASH ? WHITE : cl === 1 ? viv(c) : k === SWIRL ? col(c) : dark(c), o.h2 !== undefined ? o.h2 : cl === 1 ? soft(h) * (c2 ? 0.85 : 1) : k === SWIRL ? h : 1, (o.m === undefined ? MD[k] || 0 : o.m) + (o.tw ? 8 : 0));
    }
    // 光斑下面垫的一团深色
    murk(x, y, z, s, life, c, a) { const d = dim(c); this.P.add(GLOW, 0, x, y, z, 0, 0, 0, 0, life, d, 1, a, s, 0.2, 0, 0, 0, 0, 0, d, 1, 0); }
    // 只画这一帧，每帧都要重新给：光环、绕着人转的东西
    now(k, x, y, z, o) { this.p(k, x, y, z, o, this.N); }
    burst(k, n, o) {
      n = max(1, Math.round(n * this.k)); const cl = CL[k], glow = cl === 1 || cl === 2, h = o.h === undefined ? (glow ? 2.4 : 1) : o.h, st = o.st === undefined ? (k === STREAK || k === TEAR ? 0.035 : 0) : o.st, md = (o.m === undefined ? MD[k] || 0 : o.m) + (o.tw ? 8 : 0);
      for (let i = 0; i < n; i++) { const a = o.dir === undefined ? R() * TAU : o.dir + (R() - 0.5) * 2 * (o.fan || 0.5), sp = rr(o.sp0 || 0, o.sp || 0), r = (o.rad0 || 0) + Math.sqrt(R()) * (o.rad || 0), a2 = o.dir === undefined && !o.mix ? a : R() * TAU, life = (o.life || 0.5) * rr(0.6, 1.2), c = pick(o.c) || '#ffffff', c2 = pick(o.c2), hh = h * rr(0.75, 1.2); this.P.add(k, cl, o.x + sin(a2) * r, (o.y === undefined ? 0.6 : o.y) + (o.ry ? R() * o.ry : 0), o.z + cos(a2) * r, sin(a) * sp, rr(o.up0 || 0, o.up || 0), cos(a) * sp, (o.dl || 0) + (o.dls ? R() * o.dls : 0), life, cl === 1 ? viv(c) : col(c), hh, o.a === undefined ? 1 : o.a, (o.s || 0.3) * rr(0.6, 1.3), o.grow || 0, k === FLAME ? rr(-0.5, 0.5) : o.r === undefined ? R() * TAU : o.r, o.vr ? rr(-o.vr, o.vr) : 0, st, o.g || 0, o.drag || 0, c2 ? (cl === 1 ? viv(c2) : col(c2)) : cl === 1 ? viv(c) : dark(c), o.h2 !== undefined ? o.h2 : cl === 1 ? soft(hh) * (c2 ? 0.85 : 1) : 1, md); }
    }
    // 程序画的贴花：范围圈、裂纹、扇形这些
    decal(k, x, z, sx, sz, rot, c, dur, o) { o = o || {}; if (this.dec.length > 110) this.dec.shift(); const d = { k, x, z, sx, sz, rot: rot || 0, c, dur, t: -(o.dl || 0), a: o.a === undefined ? 1 : o.a, add: o.add ? 1 : 0, h: o.h || (o.add ? 2 : 1), p2: o.p2 === undefined ? R() : o.p2, y: o.y === undefined ? 0.07 : o.y, fill: o.fill, follow: o.follow, spin: o.spin || 0, draw: o.draw, hold: o.hold || 0, own: o.own }; this.dec.push(d); return d; }
    // 画好的地面图案。rev 用多久一笔笔画出来；out 最后多久散掉；md 0 发光 1 实心 2 湿的；g0 从多大弹到原大小；own 属于哪块区域，区域看不见时一起藏
    stamp(id, x, z, r, c, dur, o) { o = o || {}; if (this.st.length > 74) this.st.shift(); const md = o.md || 0, s = { id, x, z, sx: o.sx || r, sz: o.sz || r, rot: o.rot || 0, spin: o.spin || 0, c, c2: o.c2, h: o.h === undefined ? (md ? 1 : 1.5) : o.h, h2: o.h2, a: o.a === undefined ? 1 : o.a, dur, t: -(o.dl || 0), rev: o.rev || 0, out: o.out === undefined ? min(0.55, dur * 0.45) : o.out, add: o.add === undefined ? (md ? 0 : 1) : o.add, md, follow: o.follow, off: o.off === undefined ? R() : o.off, flow: o.flow || 0, g0: o.g0 === undefined ? 1 : o.g0, gt: o.gt || 0.22, y: o.y === undefined ? 0.062 : o.y, own: o.own }; this.st.push(s); return s; }
    // 地上的长条：从一点铺到另一点，w 半宽
    strip(id, x0, z0, x1, z1, w, c, dur, o) { return this.stamp(64 + id, (x0 + x1) / 2, (z0 + z1) / 2, w, c, dur, Object.assign({ sx: w, sz: hyp(x1 - x0, z1 - z0) / 2, rot: Math.atan2(x1 - x0, z1 - z0) }, o)); }
    // 大招底下压一层暗，亮色才跳得出来
    shade(x, z, r, dur, a, o) { return this.stamp(99, x, z, r, '#05070e', dur, Object.assign({ a: a || 0.5, md: 1, out: dur * 0.6 }, o)); }
    drop(d) { if (!d) return; const o = d.out || 0.25; if (d.t < d.dur - o) d.t = d.dur - o; }
    mark(k, x, z, sx, sz, rot, c, a, p, p2, add, h, y, w) { this.D.put(k, x, y === undefined ? 0.06 + max(0, M.groundH(x, z)) : y, z, sx, sz, rot, col(c), a, p || 0, p2 || 0, add ? 1 : 0, h || 1, w); }
    light(x, y, z, r, c, i, dur) { if (this.lights.length > 8) this.lights.shift(); const q = col(c), m = max(q.r, q.g, q.b) || 1; this.lights.push({ x, y, z, r, c: { r: (q.r / m) ** 1.2, g: (q.g / m) ** 1.2, b: (q.b / m) ** 1.2 }, i, dur, t: 0 }); }
    shock(x, z, s, dur = 0.4) { if (this.shocks.length > 1) this.shocks.shift(); this.shocks.push({ x, z, s, dur, t: 0 }); }
    beam(x0, y0, z0, x1, y1, z1, c, w, dur, o) { o = o || {}; const h = o.h || 3; this.B.add(x0, y0, z0, x1, y1, z1, viv(c), h, w, dur, o.jag || 0, o.st === undefined ? 0 : 2, o.dl || 0, viv(o.c2 || c), o.h2 || 1, o.st || 0); }
    pillar(x, z, c, w, hh, dur, h, y, c2) { this.B.add(x, y || 0, z, x, (y || 0) + hh, z, viv(c), h || 1.6, w, dur, 0, 1, 0, viv(c2 || c), h || 1.6, 0); }
    // 弧面。R W H 可以写成 [起, 止]；strip 表面的条带，rep 绕一圈几次，flow 流动速度；dis0 从什么时候开始溶掉；sweep 像刀光一样扫过去；occ 遮住背景的程度；fres 只亮轮廓
    shell(ty, x, y, z, o) { if (this.sh.length > 58) this.sh.shift(); const s = Object.assign({ ty, x, y, z, yaw: 0, tilt: 0, roll: 0, span: TAU, c: '#ffffff', h: 2, a: 1, strip: 0, R: 1, W: 0.5, H: 1, x4: 0, rep: 0, off: R(), flow: 0, spin: 0, dis0: 0.45, fres: 0, push: 0.5, occ: 0.4, edge: 0, fin: 0.05, ease: 3, dur: 0.4, sweep: 0 }, o); s.t = -(o.dl || 0); if (!s.rep) s.rep = reps(ty, s); this.sh.push(s); return s; }
    nowShell(ty, x, y, z, o) { const s = o; this.H.put(ty, x, y, z, s.yaw || 0, s.tilt || 0, s.roll || 0, s.span || TAU, viv(s.c), s.h || 2, s.a === undefined ? 1 : s.a, viv(s.c2 || s.c), s.h2 === undefined ? (s.h || 2) * 0.7 : s.h2, s.strip || 0, s.R, s.W || 0, s.H, s.x4 || 0, s.rep || reps(ty, s), s.off || 0, -1, s.dis || 0, s.fres || 0, s.push === undefined ? 0.4 : s.push, s.occ === undefined ? 0.4 : s.occ, s.edge || 0); }
    arc(x, z, face, r, c, o) { o = o || {}; return this.shell(0, x, o.y || 1, z, Object.assign({ yaw: face, span: 2.9 * (o.flip ? -1 : 1), R: [r * 0.86, r], W: r * 0.5, H: 0.06, c, strip: BD.energy, rep: 1, sweep: 1, dis0: 0, dur: 0.28, h: 2.4, occ: 0.85, edge: 1.5, push: 1.5, fin: 0.01 }, o)); }
    slashArc(x, z, face, r, c, y, tilt, flip, o) { o = o || {}; return this.arc(x, z, face, r, c, Object.assign({ y, tilt, flip }, o)); }
    ring(x, z, r0, r1, c, o) { o = o || {}; return this.shell(1, x, o.y || 0.13, z, Object.assign({ R: [r0, r1], W: [r0 * 0.9 + 0.2, r1 * 0.3], H: 0.04, c, strip: BD.energy, dur: 0.4, push: 0.35, occ: 0.45, dis0: 0.3 }, o)); }
    wall(x, z, r0, r1, h0, h1, c, o) { o = o || {}; return this.shell(2, x, o.y || 0.02, z, Object.assign({ R: [r0, r1], W: 0.2, H: [h0, h1], c, strip: BD.flame, dur: 0.6, push: 0.4 }, o)); }
    helix(x, z, r, h, c, o) { o = o || {}; return this.shell(4, x, o.y || 0.1, z, Object.assign({ R: r, W: 0.4, H: h, x4: 1, span: TAU * 1.5, c, strip: BD.silk, dur: 0.6, push: 0.4, occ: 0.6 }, o)); }
    sheet(x0, z0, x1, z1, h, c, o) { o = o || {}; const l = hyp(x1 - x0, z1 - z0); return this.shell(5, (x0 + x1) / 2, o.y || 0.02, (z0 + z1) / 2, Object.assign({ yaw: Math.atan2(x1 - x0, z1 - z0), R: l, W: 0, H: h, c, strip: BD.flame, rep: max(0.5, (l / (8.5 * h)) * 1.3), dur: 0.7, push: 0.5 }, o)); }
    dome(x, z, r, c, dur, y, o) { return this.shell(3, x, y || 0.1, z, Object.assign({ R: [r * 0.25, r], W: 0, H: [r * 0.2, r * 0.75], c, strip: BD.wind, flow: 0.6, fres: 2.4, h: 1.2, a: 0.55, dur: dur || 0.3, occ: 0.12, dis0: 0.1 }, o)); }
    obj(vis, dur, f, mat) { const m = this.take(vis, mat); const it = { m, t: 0, dur, f }; f(m, 0, 0); this.items.push(it); return it; }
    // 每帧跑一次的小动作，不占模型
    run(dur, f, end) { const it = { t: 0, dur, f, end }; this.items.push(it); return it; }
    after(t, f) { this.later.push({ t, f }); }
    tr(c, h, w, o) { o = o || {}; return this.R.get(viv(c), h, w, Object.assign({}, o, { c2: viv(o.c2 || c) })); }

    // —— 组合动作 ——
    // 冲开的一圈：亮环加一圈尘土或水花
    puffRing(x, z, r, c, n, o) { o = o || {}; for (let i = 0, m = max(3, Math.round((n || 7) * this.k)); i < m; i++) { const a = (i + R()) / m * TAU, v = r * rr(1.6, 2.4); this.p(PUFF, x + sin(a) * r * 0.35, 0.25, z + cos(a) * r * 0.35, Object.assign({ vx: sin(a) * v, vz: cos(a) * v, vy: rr(0.2, 0.7), drag: 3, life: rr(0.7, 1.1), s: r * rr(0.45, 0.7) + 0.35, grow: 0.8, c, a: 0.5, r: rr(-0.6, 0.6), vr: rr(-0.4, 0.4), flip: R() < 0.5 }, o)); } }
    // 爆开的一团火：动画打底，亮闪、火星、碎石、焦痕依次跟上
    blast(x, z, r, c, c2, o) {
      o = o || {}; const sm = o.smoke || '#3c322c', y = o.y || 0; this.shade(x, z, r * 1.7, 0.7, 0.42); this.p(GLOW, x, y + 0.6, z, { s: r * 2.4, life: 0.18, c, h: 0.4 }); this.p(SPIKE, x, y + 0.7, z, { s: r * 2.3, life: 0.16, c, h: 1.35, grow: 0.3 }); this.p(SPIKE, x, y + 0.7, z, { s: r * 0.95, life: 0.1, c: c2, h: 1.6, grow: 0.3 });
      this.p(BOOM, x, y + 0.05, z, { s: r * 2.0, life: 0.72 + r * 0.07, c, c2: sm, h: 1.7, r: rr(-0.12, 0.12), flip: R() < 0.5 }); if (r > 1.3) for (let i = 0, n = r > 2.5 ? 4 : 2; i < n; i++) { const a = (i + R() * 0.6) / n * TAU, d = r * 0.48; this.p(BOOM, x + sin(a) * d, y + 0.02, z + cos(a) * d, { s: r * rr(1, 1.3), life: rr(0.6, 0.85), c, c2: sm, h: 1.5, dl: 0.03 + i * 0.035, r: rr(-0.25, 0.25), flip: i % 2 }); }
      this.ring(x, z, r * 0.3, r * 1.35, c, { c2: c2, dur: 0.34, h: 1.9 }); this.burst(STREAK, 10 + r * 6, { x, z, y: y + 0.5, sp0: r * 2.4, sp: r * 6.5, up0: r * 0.6, up: r * 4.6, g: 12, drag: 2.2, life: 0.55, s: 0.1 + r * 0.02, c: [c, c2], c2: o.end || '#ff2a08', h: 4 }); this.burst(EMBER, 6 + r * 4, { x, z, y: y + 0.4, rad: r * 0.5, sp: r * 1.8, up0: 1, up: 4 + r, drag: 1.6, g: 2, life: 1.1, s: 0.17, c: [c, c2], c2: o.end || '#ff2a08', h: 4, tw: 1 });
      if (!o.air) { this.burst(o.bit === undefined ? ROCK : o.bit, 3 + r * 2.6, { x, z, y: 0.3, rad: r * 0.35, sp0: r * 0.8, sp: r * 2.8, up0: 3, up: 7.5, g: 17, life: 0.85, s: 0.2 + r * 0.03, vr: 9, c: o.rock || ['#8f8272', '#6a5c4c'] }); if (!o.clean) this.stamp(SIG.soot, x, z, r * 1.25, '#6a3010', 2.4, { md: 1, c2: '#0c0806', a: 0.85, rot: R() * TAU, out: 1.4 }); this.quake(x, z, r * 1.5 + 1.2, min(1.25, 0.4 + r * 0.22)); this.kickUp(x, z, r, 1); }
      if (r > 1.6) this.shock(x, z, min(0.03, r * 0.008)); this.light(x, 1.4, z, r * 2.6 + 1.5, c, 2.4, 0.38);
    }
    // —— 塔和窑心倒下 —— gemBreak 宝珠炸碎，crumble 一路掉砖瓦扬灰，thump 整个砸到地上，smolder 残垣冒烟
    gemBreak(u, core) {
      const x = u.x, z = u.z, y = u.topY, k = core ? 1.7 : 1, c = u.team ? ['#ffb468', '#ff7a20'] : ['#9fe2ff', '#2f9cff'], [a, b] = c; this.p(GLOW, x, y, z, { s: 4.4 * k, life: 0.26, c: b, h: 0.9 }); this.p(SPIKE, x, y, z, { s: 6 * k, life: 0.24, c: b, h: 1.8, grow: 0.4 }); this.p(SPIKE, x, y, z, { s: 2.6 * k, life: 0.16, c: '#ffffff', h: 2, grow: 0.3 }); this.p(HALO, x, y, z, { s: 1.4 * k, grow: 3, life: 0.4, c: a, h: 1.9 }); this.p(HALO, x, y, z, { s: 1 * k, grow: 2.4, life: 0.5, dl: 0.09, c: b, h: 1.6 });
      this.burst(PK.ICE, core ? 34 : 18, { x, z, y: y - 0.4, ry: 0.8, rad: 0.4 * k, sp0: 2, sp: 6.5 * k, up0: 1, up: 7.5, g: 15, life: 1.2, s: 0.36 * k, vr: 9, c: a, c2: b, h: 1.7 }); this.burst(STREAK, core ? 34 : 18, { x, z, y, sp0: 3, sp: 11 * k, up0: -1, up: 7, g: 10, drag: 1.6, life: 0.6, s: 0.16, st: 0.05, c: [a, '#ffffff'], h: 3 });
      if (core) { this.beam(x, y, z, x, y + 13, z, b, 1.5, 0.9, { c2: a, h: 1.5 }); this.beam(x, y, z, x, y + 13, z, '#ffffff', 0.4, 0.6, { h: 2.4 }); } this.light(x, y, z, 9 * k, b, 2.6, 0.5);
    }
    crumble(u, e, core) {
      const x = u.x, z = u.z, r = core ? 2.9 : 1.6, k = core ? 1.45 : 1, roof = u.team ? ['#b23a28', '#dc6444', '#efe6d8'] : ['#2f62b8', '#5f98dc', '#e8eef4'], top = max(0.6, u.topY * (1 - e));
      for (let i = 0; i < 2; i++) { const a = R() * TAU, v = rr(1.2, 3) * k; this.p(PUFF, x + sin(a) * r, 0.2, z + cos(a) * r, { vx: sin(a) * v, vz: cos(a) * v, vy: rr(0.3, 1.1), drag: 2.4, life: rr(0.8, 1.3), s: rr(1.3, 2.1) * k, grow: 0.7, c: '#b9ab98', a: 0.6, r: rr(-0.6, 0.6), vr: rr(-0.4, 0.4), flip: R() < 0.5 }); }
      this.burst(SMOKE, 3, { x, z, y: 0.3, ry: top * 0.6, rad: r, sp0: 0.5, sp: 1.8, up0: 0.4, up: 2, drag: 1.2, life: 1.2, s: 1 * k, grow: 1.1, vr: 0.7, c: ['#c4b8a6', '#9a8e7e'], a: 0.5 }); this.burst(ROCK, 2, { x, z, y: 0.4, ry: top, rad: r * 0.7, sp0: 1, sp: 4.5, up0: 1, up: 5, g: 16, life: 0.95, s: 0.24 * k, vr: 8, c: STONE }); this.burst(PK.BRICK, 3, { x, z, y: 0.6, ry: top, rad: r * 0.7, sp0: 1.5, sp: 5.5, up0: 1.5, up: 6, g: 15, life: 1.05, s: 0.26 * k, vr: 10, c: roof, m: 1 });
      if (R() < 0.35) { this.quake(x, z, r * 2, 0.3); this.p(FIRE, x + rr(-1, 1) * r * 0.6, rr(0.2, top * 0.6), z + rr(-1, 1) * r * 0.5, { s: rr(1, 1.7) * k, life: 0.5, c: '#ff8a28', c2: '#3c322c', h: 1.5, flip: R() < 0.5 }); }
    }
    thump(u, core) {
      const x = u.x, z = u.z, r = core ? 4.2 : 2.5; if (core) this.boom(x, z, 5.5, u.team ? '#ffa040' : '#5ac0ff', '#ffffff', { fire: 1 }); this.quake(x, z, r * 2.4, 1.1); this.puffRing(x, z, r, '#bcae9a', core ? 16 : 12, { a: 0.62 }); this.kickUp(x, z, r, 1); this.burst(SMOKE, 9, { x, z, y: 0.4, rad: r * 0.7, sp0: 0.4, sp: 2.2, up0: 0.6, up: 2.6, drag: 1.4, life: 1.7, s: 1.5, grow: 1.1, vr: 0.5, c: ['#c4b8a6', '#8f8474'], a: 0.5 }); this.burst(ROCK, 14, { x, z, y: 0.4, rad: r * 0.6, sp0: 1.5, sp: 6, up0: 2.5, up: 7.5, g: 17, life: 1, s: 0.26, vr: 9, c: STONE }); this.ember(x, z, r * 0.7, u.team ? '#ffa040' : '#ffb060', 14, 1.6);
    }
    smolder(u, t, core) { const x = u.x, z = u.z, r = core ? 2.2 : 1.1, k = 1 - t / 9; this.p(SMOKE, x + rr(-r, r), 0.5, z + rr(-r, r) * 0.7, { vx: rr(0.1, 0.5), vz: -0.15, vy: rr(0.8, 1.5), life: 1.9, s: rr(0.6, 1), grow: 1.8, vr: 0.4, c: ['#5e564e', '#443e38'], a: 0.42 * k }); if (R() < 0.6 * k) this.p(FLAME, x + rr(-r, r) * 0.7, 0.35, z + rr(-r, r) * 0.5, { vy: 0.5, life: 0.5, s: rr(0.35, 0.65), c: '#ffb040', c2: '#ff3a08', h: 2.4, r: rr(-0.3, 0.3) }); if (R() < 0.5 * k) this.ember(x, z, r, '#ffa040', 2, 1.4); }
    // 老名字：普通的一声闷响，c1 主色
    boom(x, z, r, c1, c2, o) {
      o = o || {}; if (o.fire) { this.blast(x, z, r, c1, c2, o); return; } this.quake(x, z, r * 1.5 + 1.2, min(1.25, 0.4 + r * 0.22)); if (!o.clean) { this.kickUp(x, z, r, 1); this.puffRing(x, z, r, o.smoke || '#b8a894', 5 + r * 2); } this.p(GLOW, x, 0.7, z, { s: r * 2.1, life: 0.18, c: c1, h: 0.4 }); this.p(SPIKE, x, 0.8, z, { s: r * 2, life: 0.17, c: c1, h: 1.3, grow: 0.35 }); this.p(SPIKE, x, 0.8, z, { s: r * 0.85, life: 0.1, c: c2, h: 1.5, grow: 0.3 }); this.p(LINES, x, 0.6, z, { s: r * 2.2, life: 0.24, c: c1, h: 1.35, grow: 0.7 }); this.ring(x, z, r * 0.3, r * 1.3, c1, { c2, h: 1.9, dur: 0.36 });
      if (r > 1.6) { this.dome(x, z, r * 1.05, c1, 0.34); this.shock(x, z, min(0.03, r * 0.008)); } this.burst(STREAK, 12 + r * 5, { x, z, y: 0.5, sp0: r * 2.6, sp: r * 6.5, up0: r * 0.5, up: r * 4.4, g: 11, drag: 2.4, life: 0.5, s: 0.09 + r * 0.02, c: [c1, c2], h: 4 }); if (!o.clean) this.burst(ROCK, 4 + r * 2, { x, z, y: 0.3, rad: r * 0.4, sp0: r, sp: r * 2.6, up0: 3, up: 7.5, g: 17, life: 0.8, s: 0.17, vr: 9, c: o.rock || ['#8f8272', '#6a5c4c'] }); this.light(x, 1.4, z, r * 2.6 + 1.5, c1, 2.2, 0.35);
    }
    // 水、酒、泥、墨溅起来
    splat(x, z, r, c, o) { o = o || {}; this.p(SPLASH, x, 0.05, z, { s: r * 2.6, life: 0.62 + r * 0.05, c, c2: o.shine || '#ffffff', h: o.h || 1.1, h2: o.h2 === undefined ? 1 : o.h2, flip: R() < 0.5 }); this.burst(TEAR, 8 + r * 5, { x, z, y: 0.3, rad: r * 0.3, sp0: r * 0.9, sp: r * 2.8, up0: 3, up: 6 + r * 1.5, g: 17, life: 0.8, s: 0.17 + r * 0.03, st: 0.02, c, c2: o.dark, h: o.h || 1.1 }); }
    cracks(x, z, r, c, dur) { const d = dur || 1.8; this.stamp(SIG.cracks, x, z, r * 1.5, c, d, { c2: '#1a0c06', h: 2.2, rot: R() * TAU, rev: 0.12, out: d * 0.6, add: 0, md: 0 }); }
    ember(x, z, r, c, n, dur) { this.burst(EMBER, n, { x, z, y: 0.1, rad: r, up0: 0.5, up: 2.4, sp: 0.5, life: dur || 1.1, s: 0.16, c, c2: '#ff3008', h: 4, dls: 0.3, tw: 1 }); }
    // 聚气：四周的光往身上收
    gather(u, c, r, n, o) { const { x, z } = at(u); o = o || {}; for (let j = 0; j < n * this.k; j++) { const a = R() * TAU, d = rr(0.6, 1) * r; this.p(o.k || STREAK, x + sin(a) * d, rr(0.2, 1.8), z + cos(a) * d, { vx: -sin(a) * d * 4, vz: -cos(a) * d * 4, vy: rr(0, 1.5), life: 0.22, s: o.s || 0.08, st: o.k ? 0 : 0.05, c, c2: o.c2, h: 3.4, dl: R() * 0.05 }); } }

    // 起手：每个英雄画自己的，没写的用这个
    cast(u, i, c) { const S = SPELL[u.id], f = S && S.cast && S.cast[i]; const { x, z } = at(u); if (i === 2) { this.vig = 1; this.shock(x, z, 0.014, 0.35); } if (f) { f(this, u, x, z); return; } this.decal(6, x, z, 1.2, 1.2, 0, c, 0.45, { add: 1, h: 1.3, follow: u }); this.gather(u, c, 1.4, 7); this.light(x, 1.5, z, 4, c, 1, 0.3); }
    // 场景跟着震：附近的草木向外弹开再晃回来，树上掉叶子，路边的坛坛罐罐会碎
    quake(x, z, r, a) { let q = M.BL[0]; for (const b of M.BL) if (b.v < q.v) q = b; q.x = x; q.z = z; q.r = r; q.a = q.v = a; q.t = 0; if (this.world) this.world.jolt(x, z, r, a, this); }
    // 脚下被掀起来的东西，看打在哪种地面上。k 力度，dir 有方向时顺着飞
    kickUp(x, z, r, k, dir) {
      const g0 = M.surf(x, z), o = { x, z, y: 0.12, dir, fan: 0.9, rad: r * 0.45 };
      if (g0 === 'w') { this.p(SPLASH, x, 0.02, z, { s: 1 + r * 1.5, life: 0.6, c: '#bfe6f4', h: 1, a: 0.85, flip: R() < 0.5 }); this.burst(TEAR, 3 + r * 5, { ...o, sp0: 0.4, sp: 1.6 + r * 1.6, up0: 2, up: 4 + r * 2, g: 15, life: 0.55, s: 0.13 + r * 0.02, st: 0.02, c: ['#d8f2fc', '#9ed8ea'], a: 0.85 }); this.stamp(SIG.ripple, x, z, 1 + r * 1.2, '#d4f0fa', 0.9, { g0: 0.3, gt: 0.8, h: 0.9, out: 0.7 }); return; }
      this.burst(SMOKE, 1 + r * 2.4, { ...o, sp0: 0.5, sp: 1.2 + r * 1.3, up0: 0.2, up: 0.9 + k * 0.4, drag: 2.4, life: 0.75, s: 0.38 + r * 0.26, grow: 1.5, vr: 0.7, c: g0 === 's' ? ['#c2baaa', '#a9a294'] : g0 === 'd' ? ['#a88c68', '#8f7554'] : ['#8f9670', '#a59a78'], a: 0.42 });
      if (g0 === 's') this.burst(ROCK, 1 + r * 3, { ...o, sp0: 1, sp: 2.6 + r * 1.6, up0: 1.6, up: 3.6 + r * 1.6, g: 16, life: 0.7, s: 0.095 + r * 0.02, vr: 11, c: STONE }); else { this.burst(LEAF, 3 + r * 5, { ...o, sp0: 0.8, sp: 2.4 + r * 1.4, up0: 1.6, up: 3.6 + r * 1.3, g: 7, drag: 1.4, life: 0.85, s: 0.13, vr: 8, c: g0 === 'd' ? ['#7a6040', '#5c8a34', '#9a7c50'] : ['#5f9a36', '#9ccb52', '#3f7a2c'] }); if (g0 === 'd') this.burst(CLOD, 1 + r * 1.6, { ...o, sp0: 0.8, sp: 2.2 + r, up0: 1.6, up: 3.4 + r, g: 15, life: 0.6, s: 0.16, vr: 5, c: '#8a6a48' }); }
    }
    // 命中。lv 0 轻 1 普通 2 暴击或技能 3 重击；kind 打击方式，见 HITK。英雄自己的样子在 SPELL[id].hit
    hit(u, src, c, lv = 1, kind = 'cut', mine, sk) {
      const A0 = at(u), S0 = src ? at(src) : A0, x0 = A0.x, z0 = A0.z, sm = u.kind === 'minion', st = u.kind === 'tower' || u.kind === 'core', dir = src ? Math.atan2(x0 - S0.x, z0 - S0.z) : R() * TAU, fx = sin(dir), fz = cos(dir);
      const back = st ? 1.1 : sm ? 0.15 : 0.35, x = x0 - fx * back, z = z0 - fz * back, y = (sm ? 0.75 : st ? 1.5 : 1.15) + rr(-0.12, 0.12), q = [0.72, 1.1, 1.32, 1.6][lv] * (sm ? 0.9 : 1) * (mine ? 1.08 : 0.92), o = { x, z, y, dir };
      // 先压一团深色，光叠在亮石板上才不会发粉发白；再是主色光刺，白芯压在最上面，一闪就没
      const g = sk ? 0.62 : 1; this.murk(x, y, z, 2.5 * q * g, 0.24, c, 0.8); this.p(GLOW, x, y, z, { s: 1.7 * q * g, life: 0.18, c, h: 0.55 }); this.p(SPIKE, x, y, z, { s: 2.6 * q * g, life: 0.18 + lv * 0.015, c, h: 1.6, grow: 0.3 }); this.p(SPIKE, x, y, z, { s: 1.25 * q * g, life: 0.13 + lv * 0.015, c: '#fff0d0', h: 2, grow: 0.25 }); if (lv) this.p(LINES, x, y, z, { s: 1.7 * q, life: 0.2, c, h: 1.5, grow: 0.8 });
      const H = src && SPELL[src.id] && SPELL[src.id].hit; if (H) H(this, { x, y, z, x0, z0, dir, fx, fz, q, lv, kind, mine, sm, st, u, c, src });
      if (kind === 'cut') { const a = (R() < 0.5 ? 1 : -1) * rr(0.35, 0.95); this.p(CUT, x, y, z, { s: 3.3 * q, life: 0.26, c, h: 2.2, r: a, grow: 0.35 }); this.p(CUT, x, y, z, { s: 2.1 * q, life: 0.18, c: '#ffffff', h: 2.4, r: a, grow: 0.4 }); if (lv > 1) this.p(CUT, x, y, z, { s: 3 * q, life: 0.26, c, h: 2.2, r: a + 1.35, grow: 0.4, dl: 0.03 }); }
      else if (kind === 'stab') { const a = Math.atan2(-fz * 0.79, fx); this.p(CUT, x + fx * 0.2, y, z + fz * 0.2, { s: 3.6 * q, life: 0.24, c, h: 2.4, r: a, grow: 0.4 }); this.p(CUT, x + fx * 0.2, y, z + fz * 0.2, { s: 2.2 * q, life: 0.16, c: '#ffffff', h: 2.4, r: a, grow: 0.4 }); this.p(RING, x, y, z, { s: 0.45 * q, grow: 2.4, life: 0.24, c, h: 1.7 }); }
      else if (kind === 'smash' || kind === 'punch') { this.p(RING, x, y, z, { s: 0.55 * q, grow: 2.3, life: 0.24, c, h: 1.9 }); if (lv && !st) { this.p(STAR, x, y, z, { s: 1.9 * q, life: 0.18, c: '#ffe8c0', h: 2.2, grow: 0.3 }); if (kind === 'smash') this.cracks(x0, z0, 0.85 + lv * 0.25, c, 1.1); } }
      else if (kind === 'ink') this.burst(TEAR, 7 + lv * 3, { ...o, fan: 1.1, sp0: 1, sp: 5 * q, up0: 0, up: 4, g: 13, life: 0.55, s: 0.2, st: 0.02, c: ['#1c3050', '#101a30'], c2: '#05080f' });
      else if (kind === 'orb') { this.p(HALO, x, y, z, { s: 0.6 * q, grow: 2.4, life: 0.25, c, h: 1.8 }); this.burst(GLOW, 6 + lv * 3, { ...o, dir: undefined, sp0: 1, sp: 4.5 * q, up0: -1, up: 3, drag: 3, life: 0.4, s: 0.2, c: [c, '#ffffff'], h: 3 }); }
      // 顺着力道飞出去的火花
      this.burst(STREAK, (kind === 'spark' ? 11 : 8) + lv * 4, { ...o, fan: kind === 'stab' ? 0.45 : 0.8, sp0: 3.5, sp: 10 * q, up0: -0.8, up: 5.5, g: 14, drag: 2.6, life: 0.32 + lv * 0.06, s: 0.15 + lv * 0.02, st: 0.05, c: [c, c, '#ffe2a0'], h: 2.6 });
      // 崩下来的碎块：小兵掉陶片，野怪掉石屑，塔掉石头，英雄溅一点亮片
      if (sm || st || u.kind === 'monster') this.burst(sm ? SHARD : CHIP, 3 + lv * 3, { ...o, fan: 1.0, sp0: 1.2, sp: 5 * q, up0: 1.4, up: 5.6, g: 15, life: 0.85, s: st ? 0.36 : 0.28, vr: 13, c: st ? STONE : CHIPS[sm ? u.team : 2] });
      if (st || sm) this.burst(SMOKE, 1 + lv, { ...o, fan: 1.2, sp0: 0.4, sp: 1.8, up: 0.7, drag: 2, life: 0.65, s: st ? 0.7 : 0.55, grow: 1.2, c: st ? '#b8ae9e' : '#8f7c66', a: 0.45 }); if (lv && !st) this.kickUp(x0 + fx * 0.25, z0 + fz * 0.25, 0.4 + lv * 0.25, 1, dir);
      if (lv > 1) { this.light(x, y, z, 3.5 + lv, c, 0.9 + lv * 0.3, 0.2); this.ring(x0, z0, 0.3, 1.15 + lv * 0.35, c, { dur: 0.28, h: 1.6 }); this.quake(x0, z0, 1.6 + lv * 0.6, 0.35 + lv * 0.12); } else if (lv) { this.ring(x0, z0, 0.25, 1.05, c, { dur: 0.24, h: 1.2, a: 0.8 }); if (!sm) this.quake(x0, z0, 1.7, 0.3); }
      if (lv > 2) { this.cracks(x0, z0, 1.35, c, 1.5); this.shock(x0, z0, 0.012, 0.26); }
    }
    // 小兵是陶土烧的，倒下时摔碎；自己补的刀碎得更响亮，还蹦出金光
    shatter(u, dx, dz, mine) {
      const x = u.x + dx * 1.15, z = u.z + dz * 1.15, C = CHIPS[u.team] || CHIPS[2], o = { x, z, y: 0.35, dir: Math.atan2(dx, dz), fan: 2.2 }, k = mine ? 1.25 : 0.85, b = u.type === 'super' || u.type === 'siege' ? 1.4 : 1;
      this.p(PUFF, x, 0.35, z, { vx: dx * 1.4, vz: dz * 1.4, vy: 0.4, drag: 2, s: 1.25 * b, grow: 0.7, life: 0.75, c: '#a8947a', a: 0.55, r: rr(-0.5, 0.5), flip: R() < 0.5 }); this.burst(SHARD, 11 * k, { ...o, rad: 0.25, sp0: 0.8, sp: 4.6 * k, up0: 1.8, up: 6 * k, g: 15, life: 1.05, s: 0.34 * b, vr: 13, c: C }); this.burst(CHIP, 8 * k, { ...o, rad: 0.2, sp0: 0.8, sp: 4.2, up0: 1.4, up: 5, g: 15, life: 0.95, s: 0.22 * b, vr: 12, c: C }); this.burst(ROCK, 4 * k, { ...o, sp0: 0.5, sp: 2.6, up0: 1, up: 4.4, g: 15, life: 0.9, s: 0.18 * b, vr: 10, c: C });
      this.burst(GLOW, 5, { ...o, sp: 1.2, up0: 1, up: 3, drag: 1, life: 0.6, s: 0.13, c: TC[u.team], h: 3 }); if (mine) { this.p(RING, x, 0.5, z, { s: 0.7, grow: 2.2, life: 0.24, c: '#ffc850', h: 1.6 }); this.p(SPIKE, x, 0.5, z, { s: 1.9, life: 0.13, c: '#ffd070', h: 1.8, grow: 0.3 }); this.burst(STREAK, 8, { x, z, y: 0.5, sp0: 2.5, sp: 5.5, up0: 2, up: 6, g: 13, drag: 1.8, life: 0.42, s: 0.13, c: ['#ffc040', '#fff0b0'], h: 2.6 }); }
    }
    // 路边的坛子碎成瓷片，木箱散成木条，果篮里的柿子滚一地
    wreck(b, dx, dz, a) {
      const W = WRECK[b.k], s = b.s, o = { x: b.x, z: b.z, y: b.y + 0.32 * s, dir: Math.atan2(dx, dz), fan: 2.0 }, v = 0.85 + min(1.2, a) * 0.5, k = b.k === 'crate' ? PK.SPLINT : b.k === 'basket' ? CHIP : SHARD;
      // 大片先炸开，小碴子跟着蹦，最后有几片留在原地，过一会儿才消失
      this.burst(k, 11, { ...o, rad: 0.22 * s, sp0: 0.5, sp: 3.4 * v, up0: 1.8, up: 5 * v, g: 13, drag: 1.1, life: 1.5, s: W.s * 2.6 * s, vr: 10, c: W.c }); this.burst(CHIP, 11, { ...o, rad: 0.2 * s, sp0: 0.6, sp: 4.2 * v, up0: 1, up: 4.2, g: 14, drag: 0.8, life: 1.15, s: W.s * 1.4 * s, vr: 14, c: W.c });
      this.burst(k, 7, { x: b.x + dx * 0.25, z: b.z + dz * 0.25, y: b.y + 0.07, rad: 0.5 * s, life: 5, s: W.s * 2 * s, c: W.c, dl: 0.12, dls: 0.15, m: 3 });
      if (W.bits) this.burst(ROCK, W.bits, { ...o, rad: 0.15, sp0: 0.8, sp: 3.4, up0: 1.8, up: 4.6, g: 15, life: 1.2, s: 0.17 * s, vr: 5, c: W.bc });
      if (W.wet) { this.splat(b.x, b.z, 0.55 * s, W.wet[1], { dark: W.wet[0] }); this.stamp(SIG.puddle, b.x + dx * 0.35, b.z + dz * 0.35, 1.1 * s, W.wet[1], 5, { md: 2, c2: W.wet[0], a: 0.7, rot: R() * TAU, g0: 0.4, out: 1.5 }); }
      this.p(PUFF, b.x, b.y + 0.3, b.z, { s: 1.5 * s, grow: 0.8, life: 0.85, c: W.dust, a: 0.55, flip: R() < 0.5 });
    }
    dustStep(x, z, wet) { if (wet) { this.stamp(SIG.ripple, x, z, 0.8, '#c8ecff', 0.8, { g0: 0.3, gt: 0.7, h: 0.8, a: 0.7, out: 0.6 }); this.burst(TEAR, 3, { x, z, y: 0.05, sp: 0.8, up0: 1, up: 2.2, g: 9, life: 0.4, s: 0.09, st: 0.02, c: '#d0f0ff' }); } else this.p(SMOKE, x + rr(-0.1, 0.1), 0.12, z + rr(-0.1, 0.1), { vx: rr(-0.3, 0.3), vz: rr(-0.3, 0.3), vy: 0.35, life: 0.55, s: 0.34, grow: 1.4, c: '#b8a890', a: 0.3 }); }

    // 技能表现。名字和 heroes.js / sim.js 里的 S.fx 对应；e.by 是谁放的
    fx(e) { const S = e.by && SPELL[e.by.id], f = (S && S.fx && S.fx[e.name]) || (SPELL.all.fx && SPELL.all.fx[e.name]); if (f) f(this, e, e.x, e.z); }
    // 冲刺：身后拖着几条带子，边跑边落东西。o.lines [高度, 颜色, 亮度, 宽, 选项]；each 每隔一小段调一次
    trail(u, dur, o) { const L = (o.lines || []).map(([y, c, h, w, q]) => { const t = this.tr(c, h, w, q); if (t) t.y = y; return t; }).filter(Boolean), it = { t: 0, dur, L, u, o, a: 0, trail: 1 }; this.items.push(it); return it; }

    // —— 弹道 —— 只有镜头里看得见的才占模型和拖尾，从外面飞进来也会出现
    addProj(p) { this.proj.set(p, { t: 0, on: 0, acc: 0, L: [] }); }
    showProj(p, q, x, y, z) { const J = (q.J = SHOT[p.vis] || SHOT.bolt), c = J.team ? TC[p.team] : J.c, geo = J.team ? (p.team ? 'towerR' : 'tower') : J.g === undefined ? p.vis : J.g; q.on = 1; q.c = c; if (geo) { q.m = this.take(geo); q.m.scale.setScalar(J.s || 1); } for (const [w, h, o, dy] of J.tr || []) { const t = this.tr((o && o.c) || c, h, w, o); if (t) { t.dy = dy || 0; q.L.push(t); } } if (J.born) J.born(this, p, x, y, z, q); }
    hideProj(q) { if (q.m) { this.give(q.m); q.m = null; } for (const t of q.L) this.R.end(t); q.L.length = 0; q.on = 0; }
    // 空放的一发：往前飞一段就散掉，不伤人
    blank(u, face, R1, c) { const fx = sin(face), fz = cos(face), x = u.rx + fx * 0.7, z = u.rz + fz * 0.7, v = 20, life = R1 / v; this.p(GLOW, x, 1.1, z, { s: 1.5, life: 0.16, c, h: 2.2 }); this.p(LINES, x, 1.1, z, { s: 0.9, life: 0.16, c, h: 1.6, grow: 0.6 }); this.burst(STREAK, 4, { x, z, y: 1.1, dir: face, fan: 0.7, sp0: 3, sp: 6, up0: -0.6, up: 1.6, drag: 5, life: 0.18, s: 0.08, c, h: 2.6 }); this.p(STREAK, x, 1.1, z, { vx: fx * v, vz: fz * v, life, s: 0.28, st: 0.07, c, h: 3.6 }); this.p(GLOW, x, 1.1, z, { vx: fx * v, vz: fz * v, life, s: 0.85, c, h: 2.2 }); this.burst(STREAK, 7, { x: x + fx * R1, z: z + fz * R1, y: 1.1, sp0: 0.5, sp: 2.5, up0: -1, up: 1.5, drag: 3, life: 0.25, s: 0.06, dl: life * 0.9, c, h: 2.4 }); }
    endProj(p, hit) {
      const q = this.proj.get(p); if (!q) return; this.proj.delete(p); const J = q.J, on = q.on; if (on) this.hideProj(q); if (!hit || !on || !this.see(hit.x, hit.z, p.team)) return; const x = hit.x, z = hit.z, dir = Math.atan2(p.dx, p.dz), c = q.c; if (J.hit) { J.hit(this, p, x, 1, z, dir, c); return; }
      this.burst(STREAK, 8, { x, z, y: 1, dir, fan: 1, sp0: 2, sp: 7, up0: -1, up: 3.4, g: 8, drag: 3, life: 0.32, s: 0.07, c: [c, '#ffffff'], h: 4 }); this.p(STAR, x, 1, z, { s: 1.1, life: 0.15, c, h: 3 }); this.p(GLOW, x, 1, z, { s: 1, life: 0.13, c, h: 1.8 });
    }

    // —— 持续区域 ——
    addZone(z) { this.zone.set(z, { t: 0, a: 0, on: 0, F: FIELD[z.vis] }); }
    endZone(z) { const o = this.zone.get(z); if (!o) return; this.zone.delete(z); if (o.on && o.F && o.F.end) o.F.end(this, z, o); for (const d of o.own || []) this.drop(d); if (o.L) for (const l of o.L) this.give(l.m || l); }

    tick(dt, al, cam) {
      for (const b of M.BL) { b.t += dt; b.v = b.a * Math.exp(-b.t * 4.4); b.u.set(b.x, b.z, b.r, b.v < 0.01 ? 0 : b.v * cos(b.t * 19)); }
      this.t += dt; this.vig = max(0, this.vig - dt * 1.7); for (let i = this.later.length - 1; i >= 0; i--) { const q = this.later[i]; q.t -= dt; if (q.t <= 0) { this.later.splice(i, 1); q.f(); } }
      const gap = 0.045 / this.k;
      for (const [p, q] of this.proj) {
        if (p.dead) { if (q.on && p.back) this.p(STAR, p.x, 1, p.z, { s: 0.8, life: 0.14, c: q.c, h: 2 }); this.endProj(p, null); continue; } // 目标半路倒下，或者飞回手里的，都要收掉
        q.t += dt; const x = lerp(p.px, p.x, al), z = lerp(p.pz, p.z, al); let y = p.y; if (p.homing && p.tgt) { const d = hyp(p.tgt.x - x, p.tgt.z - z); if (p.y > 2) { if (!q.d0) q.d0 = d || 1; y = lerp(p.tgt.kind === 'minion' ? 0.6 : 1, p.y, min(1, d / q.d0)); } }
        const on = this.see(x, z, p.team); if (on !== !!q.on) { if (on) this.showProj(p, q, x, y, z); else this.hideProj(q); } if (!on) continue; const J = q.J; if (J.y) y = J.y(p, q, y);
        if (q.m) { q.m.position.set(x, y, z); q.m.rotation.y = J.spin ? q.t * J.spin : Math.atan2(p.dx, p.dz); q.m.rotation.z = J.roll ? q.t * J.roll : 0; } for (const t of q.L) this.R.head(t, x - p.dx * 0.15 - p.dz * (t.dy || 0), y, z - p.dz * 0.15 + p.dx * (t.dy || 0));
        if (J.each) J.each(this, p, x, y, z, q, dt); q.acc += dt; if (q.acc > gap && J.drip) { q.acc = q.acc > gap * 3 ? 0 : q.acc - gap; J.drip(this, p, x, y, z, q); }
      }
      for (const [z, o] of this.zone) { o.t += dt; o.a += dt; const f = z.follow ? at(z.follow) : z, on = this.see(f.x, f.z, z.team); o.hide = !on; if (!o.F) continue; if (on && !o.on) { o.on = 1; o.own = []; o.F.build(this, z, o); } if (on && o.F.each) o.F.each(this, z, o, dt, f); if (on && o.a > 0.06 && o.F.drip) { o.a = 0; o.F.drip(this, z, o, f); } }
      for (let i = this.items.length - 1; i >= 0; i--) {
        const it = this.items[i]; it.t += dt; if (it.t >= it.dur) { if (it.m) this.give(it.m); if (it.L) it.L.forEach((t) => this.R.end(t)); this.items.splice(i, 1); if (it.end) it.end(); continue; }
        if (!it.trail) { if (it.m) it.f(it.m, it.t / it.dur, it.t); else it.f(it.t / it.dur, it.t, dt); continue; }
        const u = it.u, p = at(u); if (u.dash) it.go = 1; if (!it.go && it.t < (it.o.wait || 0.5)) continue; if (u.dash) { it.L.forEach((t) => this.R.head(t, p.x, t.y, p.z)); it.a += dt; if (it.a > 0.025 && it.o.each) { it.a = 0; it.o.each(p.x, p.z, it); } } else { it.L.forEach((t) => this.R.end(t)); if (it.o.done && !it.dn) { it.dn = 1; it.o.done(p.x, p.z, it); } }
      }
      // 贴花：先普通混合再发光的
      let w = 0; for (const d of this.dec) { d.t += dt; if (d.t < d.dur) this.dec[w++] = d; } this.dec.length = w; for (let pass = 0; pass < 2; pass++) for (const d of this.dec) { if (d.add !== pass || d.t < 0 || (d.own && d.own.hide)) continue; const k = d.t / d.dur, f = d.follow ? at(d.follow) : d, left = d.dur - d.t; const a = d.a * (d.fill || d.k === 1 ? 1 : d.hold ? min(1, left / 0.35, d.t / 0.08 + 0.2) : k > 0.6 ? (1 - k) / 0.4 : 1); const e = d.k === 6 ? 0.8 + 0.2 * min(1, d.t * 7) : 1; this.D.put(d.k, f.x, d.y + max(0, M.groundH(f.x, f.z)), f.z, d.sx * e, d.sz * e, d.rot, col(d.c), a, d.k === 8 ? min(1.1, d.t / (d.draw || 0.3)) : k, d.p2, d.add, d.h); }
      // 印记：实心的在下，发光的在上
      w = 0; for (const s of this.st) { s.t += dt; if (s.t < s.dur) this.st[w++] = s; } this.st.length = w;
      for (let pass = 2; pass > -1; pass--) for (const s of this.st) { if ((s.id === 99 ? 2 : s.md ? 1 : 0) !== pass || s.t < 0 || (s.own && s.own.hide)) continue; const f = s.follow ? at(s.follow) : s, left = s.dur - s.t, e = s.g0 === 1 ? 1 : lerp(s.g0, 1, 1 - (1 - min(1, s.t / s.gt)) ** 3), c1 = s.md || s.id === 99 ? col(s.c) : viv(s.c), c2 = s.c2 ? (s.md ? col(s.c2) : viv(s.c2)) : s.md ? dark(s.c) : c1; this.S.put(s.id, f.x, s.y + max(0, M.groundH(f.x, f.z)), f.z, s.sx * e, s.sz * e, s.rot + s.spin * s.t, c1, s.a * min(1, s.t / 0.05 + 0.25), s.rev ? min(1, s.t / s.rev) : 1, s.off + s.flow * s.t, s.add, s.h, s.out && left < s.out ? 1 - left / s.out : 0, c2, s.h2 === undefined ? (s.md ? 1 : s.h * 0.8) : s.h2, s.md); }
      w = 0; for (const s of this.sh) { s.t += dt; if (s.t < s.dur) this.sh[w++] = s; } this.sh.length = w;
      for (const s of this.sh) { if (s.t < 0) continue; const k = s.t / s.dur, e = 1 - (1 - k) ** s.ease, f = s.u ? at(s.u) : s; this.H.put(s.ty, f.x, s.y, f.z, s.yaw + s.spin * s.t, s.tilt, s.roll, s.span, viv(s.c), s.h, s.a * min(1, s.t / s.fin), viv(s.c2 || s.c), s.h2 === undefined ? s.h * 0.7 : s.h2, s.strip, val(s.R, e), val(s.W, e), val(s.H, e), s.x4, s.rep, s.off + s.flow * s.t, s.sweep ? k : -1, k > s.dis0 ? (k - s.dis0) / (1 - s.dis0) : 0, s.fres, s.push, s.occ, s.edge); }
      // 临时光源：取最亮的三个
      const L = this.lights; w = 0; for (const l of L) { l.t += dt; if (l.t < l.dur) { l.v = l.i * 0.42 * (1 - l.t / l.dur) ** 1.5; L[w++] = l; } } L.length = w; if (L.length > 3) L.sort((a, b) => b.v - a.v); for (let i = 0; i < 3; i++) { const l = L[i]; if (l) { M.FL[i].set(l.x, l.y, l.z, 1.55 / (l.r * l.r)); M.FC[i].set(l.c.r * l.v, l.c.g * l.v, l.c.b * l.v); } else M.FC[i].set(0, 0, 0); }
      this.P.tick(dt); this.A.tick(dt); this.B.tick(dt); this.R.tick(dt, cam || { x: 0, y: 20, z: 15 }); if (cam) this.mU.uC.value.set(cam.x, 0, cam.z - 13);
    }
    // 每帧重写的那几层，画之前统一上传
    flush() { this.D.flush(); this.S.flush(); this.H.flush(); this.N.flush(); }
    clear() { for (const [, q] of this.proj) if (q.on) this.hideProj(q); this.proj.clear(); for (const z of [...this.zone.keys()]) this.endZone(z); this.dec.length = this.st.length = this.sh.length = 0; for (const i of this.items) if (i.m) this.give(i.m); this.items.length = 0; this.later.length = 0; this.lights.length = 0; this.shocks.length = 0; this.vig = 0; for (const o of [this.P, this.A, this.N, this.B, this.R]) o.clear(); this.D.n = this.S.n = this.H.n = 0; }
    // 预热：把每种模型、每一层都摆到镜头里画一次，之后放技能不再有首次开销
    warm(x, z) { const L = []; for (const v of Object.keys(PM)) { if (v === 'shard') continue; const m = this.take(v); m.position.set(x, 1, z); L.push(m); } this.p(GLOW, x, 1, z, { life: 9 }); this.p(BOOM, x, 1, z, { life: 9, c: '#ff8030' }); this.now(GLOW, x, 1, z, { c: '#ffffff' }); this.beam(x, 1, z, x + 1, 1, z, '#ffffff', 0.1, 9); this.mark(0, x, z, 1, 1, 0, '#ffffff', 1); this.stamp(0, x, z, 1, '#ffffff', 9); this.ring(x, z, 1, 1, '#ffffff', { dur: 9 }); const t = this.tr('#ffffff', 1, 0.1); if (t) { this.R.head(t, x, 1, z); this.R.head(t, x + 1, 1, z); } return () => { L.forEach((m) => this.give(m)); this.st.length = this.sh.length = 0; for (const o of [this.P, this.A, this.N, this.B, this.R]) o.clear(); }; }
  }
  M.FX = FX; M.projGeo = pgeo; M.TC = TC; M.FXU = { rr, pick, col, at, lerp, hyp, TC, STONE, CHIPS };
  // 每位英雄的打击方式
  // 技能打中时的颜色，和普攻不一样的才写
  M.HITC = { zuichuan: '#ff7a18' };
  M.HITK = { tieyun: 'smash', zuichuan: 'punch', taoyuan: 'punch', caiyue: 'cut', xiuli: 'stab', yanqiu: 'ink', dengye: 'orb', lingshuang: 'orb', yuanfei: 'stab', yantang: 'spark' };
})(typeof window !== 'undefined' ? window : globalThis);
