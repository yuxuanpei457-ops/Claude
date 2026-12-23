// The picture: film curve, arena lights, the hardwood with its reflections, the soft background and the choice of the quality level.
// Three passes: the court mirrored in the floor, the stands (softer, like behind a long lens), then the game itself at full resolution.
'use strict';
// highest level first. cost: how much longer the graphics chip works on it than on the highest one (a guess to start from, see gfxTick)
const GFX_TIERS=[
  {name:'极致',dpr:3,shadow:3072,refl:.42,bg:.50,bias:.80,cost:1},
  {name:'超高',dpr:2.5,shadow:3072,refl:.40,bg:.50,bias:.74,cost:.74},
  {name:'高',dpr:2,shadow:2048,refl:.38,bg:.50,bias:.68,cost:.52},
  {name:'中',dpr:1.6,shadow:2048,refl:.33,bg:.50,bias:.60,cost:.38},
  {name:'流畅',dpr:1.3,shadow:1536,refl:0,bg:.55,bias:.52,cost:.26},
  {name:'省电',dpr:1,shadow:1024,refl:0,bg:0,bias:.42,cost:.17}];
// tier, T: the level in use; want: the level the player asked for (-1: the game decides); fps: pictures a second he asked for (0: as many as there can be); moving: textures that change during the game
const GFX={far:[],mid:[],moving:[],tier:0,T:GFX_TIERS[0],want:-1,fps:0,show:true,floor:0,rt:{},w:0,h:0,U:null,key:null,post:null};
// far: what is always as soft as the stands, though the floor mirrors it; mid: boards round the court, soft only behind a face close by
const L_BOTH=0, L_STANDS=1, L_MAIN=2, L_CAST=3;   // layers: seen in the floor too / the soft background / only in the main picture / what throws a shadow

// ---------- film curve ----------
// a small toe for deep blacks, straight in the middle so skin and jerseys keep their colour, a soft shoulder for lamps and white cloth
THREE.ShaderChunk.tonemapping_pars_fragment=THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }',`vec3 CustomToneMapping( vec3 c ) {
  c*=toneMappingExposure; c=c*c/(c+.020)*1.02; vec3 s=.56+.44*(1.-exp(-(max(c,vec3(.56))-.56)/.44)); c=mix(c,s,step(.56,c)); float l=dot(c,vec3(.2126,.7152,.0722));
  c=mix(vec3(l),c,1.08); c*=mix(vec3(.95,.985,1.07),vec3(1.02,1.,.975),smoothstep(.0,.40,l)); return clamp(c,0.,1.); }`);

// ---------- lights ----------
function gfxLights(scene){
  const col=(r,g,b)=>new THREE.Color(r,g,b), dir=(c,i,p,t)=>{ const l=new THREE.DirectionalLight(c,i); l.position.set(...p); l.target.position.set(...t); scene.add(l.target); scene.add(l); l.layers.enableAll(); return l; };
  const hemi=new THREE.HemisphereLight(col(.80,.88,1),col(.50,.36,.25),.30); hemi.layers.enableAll(); scene.add(hemi);
  const key=dir(col(1,.955,.89),1.28,[7,20,10],[0,0,7]); key.castShadow=true; const c=key.shadow.camera; c.left=-11; c.right=11; c.top=11; c.bottom=-11; c.near=4; c.far=40; key.shadow.bias=-.0004; key.shadow.normalBias=.012; key.shadow.radius=2.4;
  dir(col(.80,.88,1),.20,[10,9,22],[0,1,7]); dir(col(.92,.95,1),.78,[-13,13,-4],[0,1,9]);   // from the camera side; from behind, for the edges
  GFX.key=key; GFX.hemi=hemi; return key;
}
const _gl={r:null,u:null,f:null,m:null};
function gfxShadowFollow(x,z,size=22){   // the sharp part of the shadow map stays where the game is; whole texels only, so edges do not crawl. size: how much of the floor it covers, in metres
  const l=GFX.key, c=l.shadow.camera; if(c.right!==size/2){ c.right=c.top=size/2; c.left=c.bottom=-size/2; c.updateProjectionMatrix(); } if(!_gl.r){ _gl.f=new THREE.Vector3(-7,-20,-3).normalize(); _gl.r=new THREE.Vector3().crossVectors(_gl.f,new THREE.Vector3(0,1,0)).normalize(); _gl.u=new THREE.Vector3().crossVectors(_gl.r,_gl.f); }
  const s=size/l.shadow.mapSize.x*8, a=Math.round((x*_gl.r.x+z*_gl.r.z)/s)*s, b=Math.round((x*_gl.u.x+z*_gl.u.z)/s)*s, d=-(x*_gl.f.x+z*_gl.f.z), t=l.target.position;
  t.copy(_gl.r).multiplyScalar(a).addScaledVector(_gl.u,b).addScaledVector(_gl.f,-d); l.position.copy(t).addScaledVector(_gl.f,-21); l.target.updateMatrixWorld();
}

// ---------- the floor ----------
function woodTex(){   // 40 strips of maple, 5.76 cm wide, 4.6 m long; alpha: a number per board
  const W=1024,H=2048,d=new Uint8Array(W*H*4), R=(()=>{ let s=7; return ()=>{ s=(s*1664525+1013904223)>>>0; return s/4294967296; }; })(), N=40;
  const noise=n=>{ const a=new Float32Array(n); for(let i=0;i<n;i++) a[i]=R()*2-1; return a; }, ease=t=>t*t*(3-2*t), at=(a,x)=>{ const n=a.length, i=Math.floor(x), f=ease(x-i); return a[((i%n)+n)%n]*(1-f)+a[(((i+1)%n)+n)%n]*f; };
  for(let s=0;s<N;s++){
    const x0=Math.round(s*W/N), x1=Math.round((s+1)*W/N); let y=0, end=Math.floor(R()*700); const first=end; let B=null, last=null;
    const board=()=>{ const t=R(), warm=R(); return {r:206+t*22-warm*4,g:168+t*24-warm*7,b:118+t*26-warm*10,id:Math.floor(R()*255),g1:noise(64),g2:noise(64),w:noise(16),k:.6+R()*.9,ray:R()<.3}; };
    B=board(); const B0=B;
    while(y<H){
      for(;y<end&&y<H;y++) for(let x=x0;x<x1;x++){
        const u=x-x0, bend=at(B.w,y/300)*5, a=at(B.g1,(u+bend)*.55), b=at(B.g2,(u+bend*1.6)*1.5+at(B.w,y/90+5)*.6), v=(a*5.2+b*3.4)*B.k+(R()-.5)*3, e=u===0?-34:u===1||u===x1-x0-1?-7:0, q=(end-y<2?-30:0), i=(y*W+x)*4;
        d[i]=clamp(B.r+v+e+q,0,255); d[i+1]=clamp(B.g+v*1.12+e*1.05+q,0,255); d[i+2]=clamp(B.b+v*1.25+e*1.1+q,0,255); d[i+3]=B.id;
      }
      if(end>=H) break; end+=420+Math.floor(R()*900); if(end>H-260) { end=H; B=B0; } else B=board();
    }
  }
  const t=new THREE.DataTexture(d,W,H,THREE.RGBAFormat); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.magFilter=THREE.LinearFilter; t.minFilter=THREE.LinearMipmapLinearFilter; t.generateMipmaps=true; t.anisotropy=16; t.needsUpdate=true; return t;
}
function markTex(){   // left half: the emblem in the centre circle; right half: the words along the lines. R white, G gold
  const c=document.createElement('canvas'); c.width=2048; c.height=1024; const g=c.getContext('2d'); g.fillStyle='#000'; g.fillRect(0,0,2048,1024); g.globalCompositeOperation='lighter'; g.textAlign='center'; g.textBaseline='middle';
  const flame=(k,col)=>{ g.save(); g.translate(512,520); g.scale(k,k); g.fillStyle=col; g.beginPath(); g.moveTo(10,-330); g.bezierCurveTo(60,-210,215,-150,205,20); g.bezierCurveTo(200,150,110,215,0,215); g.bezierCurveTo(-120,215,-205,140,-205,10); g.bezierCurveTo(-205,-70,-160,-120,-130,-190); g.bezierCurveTo(-110,-140,-90,-110,-58,-95); g.bezierCurveTo(-70,-190,-45,-275,10,-330); g.fill(); g.restore(); };
  flame(1.12,'#f00'); g.globalCompositeOperation='source-over'; flame(1.0,'#000'); g.globalCompositeOperation='lighter'; flame(.93,'#0f0');
  g.globalCompositeOperation='source-over'; g.save(); g.translate(512,628); g.scale(.46,.52); g.translate(-512,-520); flame(1,'#000'); g.restore(); g.globalCompositeOperation='lighter'; g.fillStyle='#f00'; g.font='700 150px Oswald, Arial Narrow, sans-serif'; g.fillText('C3',512,648);
  g.fillStyle='#f00'; g.font='700 200px Oswald, Arial Narrow, sans-serif'; const sp=(t,x,y,w)=>{ const n=t.length; for(let i=0;i<n;i++) g.fillText(t[i],x+(i-(n-1)/2)*w,y); }; sp('COURTSIDE',1536,190,104); g.font='900 150px "PingFang SC","Microsoft YaHei",sans-serif'; g.fillText('赤焰',1200,560); g.font='700 130px Oswald, Arial Narrow, sans-serif'; g.fillText('·',1395,560); g.fillText('COURTSIDE',1740,566,560);
  const t=new THREE.CanvasTexture(c); t.anisotropy=8; return t;
}
function floorBuild(scene){
  WORDS.push(()=>{ const t=GFX.U.tMark.value; GFX.U.tMark.value=markTex(); t.dispose(); });
  const U=GFX.U={tWood:{value:woodTex()},tMark:{value:markTex()},tRefl:{value:null},tReflB:{value:null},uReflM:{value:new THREE.Matrix4()},uRefl:{value:0},uFloor:{value:new THREE.Vector3(.412,.394,.380)},tStand:{value:null},tSoft:{value:null},uSoft:{value:0},uSoftBox:{value:SOFT.box},uVP:{value:new THREE.Matrix4()},uStand:{value:0},uLamp:{value:13},cLane:{value:new THREE.Color('#8d1a2a').convertSRGBToLinear()},cApron:{value:new THREE.Color('#4d121c').convertSRGBToLinear()}};
  const m=new THREE.MeshStandardMaterial({roughness:1,metalness:0,envMapIntensity:.35}); m.extensions={derivatives:true};
  m.onBeforeCompile=s=>{ Object.assign(s.uniforms,U);
    s.vertexShader='varying vec3 vWP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vWP=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader=`varying vec3 vWP; uniform sampler2D tWood,tMark,tRefl,tReflB; uniform mat4 uReflM; uniform float uRefl; uniform vec3 cLane,cApron,uFloor; uniform sampler2D tStand,tSoft; uniform mat4 uVP; uniform float uStand,uLamp,uSoft; uniform vec4 uSoftBox;
      float ln(float d,float w){ float f=max(fwidth(d),1e-4); return clamp((w-d)/f+.5,0.,1.)*min(1.,2.*w/f+.15); }
      float inside(float d){ float f=max(fwidth(d),1e-4); return clamp(.5-d/f,0.,1.); }
      vec3 stands(vec3 P,vec3 R){   // rows rise by .588 per metre from 1 m, 10.6 m from the middle line and 17.6 m from mid-court
        vec3 o=vec3(P.x,P.y-1.15,P.z-14.); vec2 s=sign(R.xz); float tx=(.588*(o.x*s.x-10.6)-o.y)/(R.y-.588*abs(R.x)), tz=(.588*(o.z*s.y-17.6)-o.y)/(R.y-.588*abs(R.z)); if(tx<0.) tx=1e3; if(tz<0.) tz=1e3; float t=min(tx,tz);
        vec3 H=P+R*t; if(t>90.||H.y>7.2) return vec3(.006,.007,.010); vec4 c=uVP*vec4(H,1.); vec2 u=c.xy/max(c.w,.01)*.5+.5; vec2 e=smoothstep(vec2(-.02),vec2(.06),u)*smoothstep(vec2(1.02),vec2(.94),u); vec3 g=texture2D(tStand,clamp(u,.005,.995),4.2).rgb; return mix(vec3(.030,.028,.034),g*g,e.x*e.y*step(0.,c.w)); }
      // the lamps as the lacquer shows them: drawn out along the line of sight, brighter than any picture could hold
      float rowg(float x,float s,float w){ float d=(fract(x/s+.5)-.5)*s; return exp(-d*d/(w*w)); }
      float lamps(vec3 P,vec3 R){ vec2 a=abs(R.xz)/max(length(R.xz),1e-3); float u=1./max(R.y,.03),bx=mix(.85,4.2,a.x),bz=mix(.85,4.2,a.y),k=1./(bx*bz); vec2 H=P.xz+R.xz*(12.6-P.y)*u,d;
        d=(vec2(abs(H.x)-17.5,abs(H.y-14.)-24.6))/vec2(bx,bz); d=exp(-d*d); float L=d.x*rowg(H.y+4.4,4.6,bz)*smoothstep(24.,20.,abs(H.y-14.))*.9+d.y*rowg(H.x,4.4,bx)*smoothstep(16.,13.,abs(H.x))*.9;
        H=P.xz+R.xz*(15.-P.y)*u; L+=rowg(H.x,5.5,bx)*rowg(H.y,7.,bz)*smoothstep(8.,6.,abs(H.x))*smoothstep(18.,15.,abs(H.y-14.))*1.1; return L*k; }
      float boxd(vec2 p,vec2 c,vec2 h){ vec2 d=abs(p-c)-h; return length(max(d,0.))+min(max(d.x,d.y),0.); }
      `+s.fragmentShader.replace('#include <map_fragment>',`
      vec2 p=vWP.xz; vec2 q=vec2(p.x,14.-abs(p.y-14.)); float ax=abs(q.x); const float LW=.0254;
      vec4 wd=texture2D(tWood,p/vec2(2.304,4.608)); vec3 wood=pow(wd.rgb,vec3(2.2)); wood=mix(vec3(dot(wood,vec3(.3,.6,.1))),wood,.90); float grain=dot(wood,vec3(.333))/.42; float big=texture2D(tWood,p/vec2(17.,41.)+.31,4.).g;
      wood*=.80+.42*big; float tilt=wd.a-.5;
      // areas
      float rim=length(q-vec2(0.,1.6)), three=(q.y<${CORNER_Z.toFixed(4)})?ax-${CORNER_X.toFixed(3)}:rim-${THREE_R.toFixed(3)}; float inArc=inside(three);
      vec3 al=wood*mix(vec3(.88,.83,.77),vec3(1.),inArc);
      float lane=inside(boxd(q,vec2(0.,2.895),vec2(2.44,2.895))), mid=length(p-vec2(0.,14.)); float apron=1.-inside(boxd(p,vec2(0.,14.),vec2(7.5,14.))), outer=1.-inside(boxd(p,vec2(0.,14.),vec2(9.,16.2)));
      vec3 paint=cLane*(.72+.30*grain); al=mix(al,paint,max(lane,inside(mid-1.83))*.94); al=mix(al,cApron*(.72+.30*grain),apron*.95); al=mix(al,vec3(.018,.019,.024),outer);
      // emblem and words
      vec2 lu=vec2(-(p.y-14.)/3.66*.92,-p.x/3.66*.92)+.5; vec2 lg=vec2(0.); vec2 gx=dFdx(p),gy=dFdy(p);
      if(mid<1.80) lg=textureGrad(tMark,vec2(lu.x*.5,lu.y),vec2(-gx.y,-gx.x)*vec2(.1257,.2514),vec2(-gy.y,-gy.x)*vec2(.1257,.2514)).rg;
      else if(apron>.5&&outer<.5){ float e=14.-abs(p.y-14.); if(e<0.){ float sg=p.y<14.?1.:-1.; vec2 t=vec2(.5+sg*p.x/7.2,.5+(-1.1-e)/1.76); if(all(greaterThan(t,vec2(0.)))&&all(lessThan(t,vec2(1.)))) lg=textureGrad(tMark,vec2(.5+t.x*.5,.60+t.y*.40),gx*vec2(.0694,.2273),gy*vec2(.0694,.2273)).rg; }
        else { float sg=p.x>0.?-1.:1.; vec2 t=vec2(.5+sg*(14.-p.y)/7.2,.5+(abs(p.x)-8.25)/1.6); if(all(greaterThan(t,vec2(0.)))&&all(lessThan(t,vec2(1.)))) lg=textureGrad(tMark,vec2(.5+t.x*.5,.255+t.y*.36),gx.yx*vec2(.0694,.225),gy.yx*vec2(.0694,.225)).rg; } }
      al=mix(al,vec3(.83,.55,.16)*.8,smoothstep(.3,.7,lg.g)); al=mix(al,vec3(.80),smoothstep(.3,.7,lg.r));
      // lines
      float w=ln(abs(boxd(p,vec2(0.,14.),vec2(7.5-LW,14.-LW))),LW); w=max(w,ln(abs(p.y-14.),LW)*(1.-apron)); w=max(w,ln(abs(mid-1.83),LW)); w=max(w,ln(abs(mid-.61),LW));
      w=max(w,ln(abs(boxd(q,vec2(0.,2.895),vec2(2.44,2.895))),LW)*step(0.,q.y)); vec2 f=q-vec2(0.,5.79); float fr=ln(abs(length(f)-1.83),LW); w=max(w,fr*(f.y>0.?1.:step(.5,fract(atan(f.x,-f.y)*2.3873))));
      w=max(w,ln(abs(rim-1.22),LW)*step(1.6,q.y)); w=max(w,ln(abs(ax-1.22),LW)*step(1.22,q.y)*step(q.y,1.6));
      w=max(w,ln(abs(three),LW)*step(0.,q.y)*step(q.y,13.)); vec2 h=vec2(ax-2.56,0.); float hz=min(min(abs(q.y-2.1),abs(q.y-3.)),min(abs(q.y-3.9),abs(q.y-4.8))); w=max(w,ln(hz,LW)*step(abs(ax-2.56),.12));
      w=max(w,ln(abs(q.y-8.53),LW)*step(6.6,ax)*step(ax,7.5));   // coach's box
      al=mix(al,vec3(.86,.86,.84),w*.96*step(ax,7.51));
      diffuseColor.rgb=al*uFloor*(1.-.50*smoothstep(7.4,11.,max(ax,-q.y+7.4)));`)
      .replace('#include <lights_fragment_begin>',THREE.ShaderChunk.lights_fragment_begin.replace(/(directLight\.color \*= all\( bvec2\( directLight\.visible, receiveShadow \) \) \? )(getShadow\( directionalShadowMap[^;]*?\)) : 1\.0;/,'$1mix( .42, 1., $2 ) : 1.0;'))   // one lamp of many
      .replace('#include <tonemapping_fragment>',`
      if(uSoft>.5){ vec4 so=texture2D(tSoft,(p-uSoftBox.xy)*uSoftBox.zw); gl_FragColor.rgb*=(1.-.24*so.r)*(1.-.21*so.g)*(1.-.18*so.b)*(1.-.86*min(1.,so.a)); }
      { vec4 r=uReflM*vec4(vWP,1.); vec2 ru=r.xy/r.w; float nv=clamp(normalize(cameraPosition-vWP).y,0.,1.); float smudge=texture2D(tWood,p/vec2(5.3,9.7)+.13,3.5).g-.5; ru+=vec2(tilt*.0026,tilt*.004);
        vec4 a=texture2D(tRefl,ru),b=texture2D(tReflB,ru); a.rgb*=a.rgb; b.rgb*=b.rgb; a.rgb+=a.rgb*4.*smoothstep(.72,1.,a.g); b.rgb+=b.rgb*5.*smoothstep(.50,1.,b.g); a=mix(b,a,.45); vec3 R=reflect(normalize(vWP-cameraPosition),normalize(vec3(tilt*.007,1.,tilt*.011))); a.rgb+=(stands(vWP,R)*uStand+vec3(1.,.95,.86)*lamps(vWP,R)*uLamp*(.7+.9*(smudge+.5)))*(1.-a.a); float F=.080+.85*pow(1.-nv,3.2); float gl=(1.-.92*outer)*(1.-.35*w)*(.92+.5*smudge);
        gl_FragColor.rgb=gl_FragColor.rgb*(1.-F*.55*uRefl*gl)+a.rgb*F*gl*uRefl; }
      #include <tonemapping_fragment>`); };
  const f=new THREE.Mesh(new THREE.PlaneGeometry(23.4,38),m); f.rotation.x=-Math.PI/2; f.position.set(0,0,14); f.receiveShadow=true; f.layers.set(L_MAIN); scene.add(f); GFX.ground=f;
}

// ---------- the many soft shadows ----------
// Dozens of lamps hang over a court. Besides the one shadow with a clear outline everybody stands in the middle of several faint ones, sharp at the shoe and wide at the
// head, and the floor right under a body is dark because the body hides the room. Every limb is one stroke per lamp, painted from above into a small picture of the
// floor. R, G, B: three lamps. A: what the bodies hide.
const SOFT={N:220,n:0,rigs:new Set(),dir:[new THREE.Vector2(.52,.16),new THREE.Vector2(-.12,.56),new THREE.Vector2(.02,-.50)],box:new THREE.Vector4(-8.6,-1.6,1/17.2,1/31.2)};
const SOFT_LIMBS=(()=>{ const l=[[1,5,.155,.17],[9,-1,.105,.105]]; for(const b of [10,32]) l.push([b+2,b+4,.060,.050],[b+4,b+6,.048,.036],[b+6,b+14,.045,.030]); for(const d of [54,60]) l.push([d,d+2,.098,.070],[d+2,d+4,.066,.045],[d+4,d+5,.048,.052]); return l; })();   // from bone, to bone, radius at each end for a body of 2 m
function softInit(){
  const g=new THREE.InstancedBufferGeometry(), q=[], ix=[]; for(let k=0;k<4;k++){ for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]]) q.push(x,y,k); ix.push(k*4,k*4+1,k*4+2,k*4,k*4+2,k*4+3); }
  g.setAttribute('position',new THREE.Float32BufferAttribute(q,3)); g.setIndex(ix); SOFT.a=new Float32Array(SOFT.N*8); const b=SOFT.buf=new THREE.InstancedInterleavedBuffer(SOFT.a,8,1); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute('a',new THREE.InterleavedBufferAttribute(b,4,0)); g.setAttribute('b',new THREE.InterleavedBufferAttribute(b,4,4));
  const m=new THREE.ShaderMaterial({uniforms:{uDir:{value:SOFT.dir},uBox:{value:SOFT.box}},depthTest:false,depthWrite:false,transparent:true,toneMapped:false,side:THREE.DoubleSide,blending:THREE.CustomBlending,blendEquation:THREE.MaxEquation,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,blendEquationAlpha:THREE.AddEquation,blendSrcAlpha:THREE.OneFactor,blendDstAlpha:THREE.OneFactor,
    vertexShader:`attribute vec4 a,b; uniform vec2 uDir[3]; uniform vec4 uBox; varying vec3 vA,vB,vK; varying vec2 vR,vS,vQ;
    void main(){ int k=int(position.z+.5); vec3 A=a.xyz,B=b.xyz; float m; vK=vec3(k==0?1.:0.,k==1?1.:0.,k==2?1.:0.); vR=vec2(a.w,b.w); vS=vec2(.014)+vec2(A.y,B.y)*.085;
      if(k<3){ vec2 d=uDir[k]; A.xz+=d*A.y; B.xz+=d*B.y; A.y=B.y=0.; m=max(a.w+1.5*vS.x,b.w+1.5*vS.y); } else m=.10+min(.95,1.9*max(A.y,B.y));
      vec2 u=B.xz-A.xz; float l=length(u); u=l>1e-4?u/l:vec2(1.,0.); vQ=mix(A.xz-u*m,B.xz+u*m,position.x*.5+.5)+vec2(-u.y,u.x)*position.y*m; vA=A; vB=B; vec2 n=(vQ-uBox.xy)*uBox.zw*2.-1.; gl_Position=vec4(n,0.,1.); }`,
    fragmentShader:`varying vec3 vA,vB,vK; varying vec2 vR,vS,vQ;
    void main(){ vec3 F=vec3(vQ.x,0.,vQ.y),u=vB-vA; float t=clamp(dot(F-vA,u)/max(dot(u,u),1e-6),0.,1.); vec3 P=mix(vA,vB,t); float d=length(F.xz-P.xz),r=mix(vR.x,vR.y,t);
      if(vK.x+vK.y+vK.z>.5){ float s=mix(vS.x,vS.y,t)*1.5, i=smoothstep(-s,s,r+d)+smoothstep(-s,s,r-d)-1.; gl_FragColor=vec4(vK*max(i,0.),0.); }
      else { float y=max(P.y,.012),m=.10+min(.95,1.9*max(vA.y,vB.y)); gl_FragColor=vec4(0.,0.,0.,min(1.,.72*r*y/(d*d+y*y))*smoothstep(m,m*.45,d)); } }`});
  const o=new THREE.Mesh(g,m); o.frustumCulled=false; SOFT.scene=new THREE.Scene(); SOFT.scene.add(o); SOFT.cam=new THREE.Camera(); SOFT.geo=g; SOFT.rt=new THREE.WebGLRenderTarget(640,1152,{minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,format:THREE.RGBAFormat,depthBuffer:false,stencilBuffer:false}); SOFT.rt.texture.generateMipmaps=false;
}
function softRender(rn,ball){
  if(!SOFT.geo) softInit(); const a=SOFT.a; let n=0; const put=(m,p,q,r0,r1,lo)=>{ if(n>=SOFT.N) return; const e=m.elements, o=n++*8; for(const [k,v,r] of [[0,p,r0],[4,q,r1]]){ a[o+k]=e[0]*v.x+e[4]*v.y+e[8]*v.z+e[12]; a[o+k+1]=Math.max(.004,e[1]*v.x+e[5]*v.y+e[9]*v.z+e[13]-lo); a[o+k+2]=e[2]*v.x+e[6]*v.y+e[10]*v.z+e[14]; a[o+k+3]=r; } };
  for(const R of SOFT.rigs){ if(!R.g.parent){ SOFT.rigs.delete(R); continue; } if(!R.g.visible) continue; R.g.updateWorldMatrix(true,false); const P=R.p66, m=R.g.matrixWorld, k=R.h/2, v=SOFT.v||(SOFT.v=new THREE.Vector3());
    SOFT_LIMBS.forEach(([i,j,r0,r1],l)=>{ if(j<0){ v.set(0,.10*R.h/2,.02).applyQuaternion(R.q66[i]).add(P[i]); put(m,P[i],v,r0*k,r1*k,0); return; }
      if(j===59||j===65){ v.copy(P[j]).sub(P[i]).multiplyScalar(1.35).add(P[i]); put(m,P[i],v,r0*k,r1*k,0); const o=(n-1)*8; a[o+1]=Math.max(.004,a[o+1]-R.sole[0]); a[o+5]=Math.max(.004,a[o+5]-R.sole[1]); return; }   // the sole, not the bone inside the shoe
      put(m,P[i],P[j],r0*k,r1*k,0); }); }
  if(ball&&ball.visible){ ball.updateWorldMatrix(true,false); const v=SOFT.v0||(SOFT.v0=new THREE.Vector3()); put(ball.matrixWorld,v,v,.12,.12,0); }
  SOFT.geo.instanceCount=n; SOFT.buf.needsUpdate=true; rn.setRenderTarget(SOFT.rt); rn.render(SOFT.scene,SOFT.cam); GFX.U.tSoft.value=SOFT.rt.texture; GFX.U.uSoft.value=1;
}

// ---------- passes ----------
const _gfxQ={s:null,c:null,m:null};
const GFX_BLUR=`varying vec2 vUv; uniform sampler2D t; uniform vec2 d; uniform float mode;
void main(){ vec4 c=vec4(0.); float w=0.;
  if(mode<.5){ for(int i=-5;i<=5;i++){ float g=exp(-float(i*i)*.09); c+=texture2D(t,vUv+d*float(i))*g; w+=g; } }
  else for(int i=0;i<40;i++){ if(float(i)>=mode) break; float a=float(i)*2.39996,r=sqrt((float(i)+.5)/mode); vec4 s=texture2D(t,vUv+vec2(cos(a),sin(a))*r*d); float g=1.+dot(s.rgb,s.rgb); c+=s*g; w+=g; }   // round, bright points stay discs
  gl_FragColor=c/w; }`;
function gfxQuad(rn,tex,target,dx,dy,mode){
  const Q=_gfxQ; if(!Q.s){ Q.s=new THREE.Scene(); Q.c=new THREE.OrthographicCamera(-1,1,1,-1,0,1); Q.m=new THREE.ShaderMaterial({uniforms:{t:{value:null},d:{value:new THREE.Vector2()},mode:{value:0}},vertexShader:'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',fragmentShader:GFX_BLUR,depthTest:false,depthWrite:false,toneMapped:false}); const q=new THREE.Mesh(new THREE.PlaneGeometry(2,2),Q.m); q.frustumCulled=false; Q.s.add(q); }
  Q.m.uniforms.t.value=tex; Q.m.uniforms.d.value.set(dx,dy); Q.m.uniforms.mode.value=mode; rn.setRenderTarget(target); rn.render(Q.s,Q.c);
}
function gfxTargets(rn){
  const T=GFX.T, v=rn.getDrawingBufferSize(new THREE.Vector2()), key=[v.x,v.y,GFX.tier].join(); if(key===GFX.rtKey) return; GFX.rtKey=key; for(const k in GFX.rt) GFX.rt[k].dispose(); GFX.rt={};
  const mk=(w,h,ms,depth)=>{ w=Math.max(8,Math.round(w)); h=Math.max(8,Math.round(h)); const o={minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,format:THREE.RGBAFormat,depthBuffer:depth,stencilBuffer:false}, r=ms&&rn.capabilities.isWebGL2?new THREE.WebGLMultisampleRenderTarget(w,h,o):new THREE.WebGLRenderTarget(w,h,o); r.texture.generateMipmaps=false; r.texture.encoding=depth?THREE.sRGBEncoding:THREE.LinearEncoding; return r; };
  if(T.refl){ GFX.rt.r=mk(v.x*T.refl,v.y*T.refl,false,true); GFX.rt.a=mk(v.x*T.refl*.7,v.y*T.refl*.7,false,false); GFX.rt.b0=mk(v.x*T.refl*.35,v.y*T.refl*.35,false,false); GFX.rt.b=mk(v.x*T.refl*.35,v.y*T.refl*.35,false,false); GFX.rt.a0=mk(v.x*T.refl*.7,v.y*T.refl*.7,false,false); }
  GFX.rt.none=mk(8,8,false,false); if(T.bg){ GFX.rt.g=mk(v.x*T.bg,v.y*T.bg,true,true); GFX.rt.gb=mk(v.x*T.bg,v.y*T.bg,false,false); }
}
function gfxMirror(cam){   // the same camera under the floor
  const c=GFX.rc||(GFX.rc=new THREE.PerspectiveCamera()), d=GFX.v||(GFX.v=new THREE.Vector3()), u=GFX.v2||(GFX.v2=new THREE.Vector3()); cam.updateMatrixWorld(); cam.getWorldDirection(d); u.set(0,1,0).applyQuaternion(cam.quaternion);
  c.position.set(cam.position.x,-cam.position.y,cam.position.z); c.up.set(u.x,-u.y,u.z); c.lookAt(c.position.x+d.x,c.position.y-d.y,c.position.z+d.z); c.near=cam.near; c.far=cam.far; c.fov=cam.fov; c.aspect=cam.aspect; c.projectionMatrix.copy(cam.projectionMatrix); c.projectionMatrixInverse.copy(cam.projectionMatrixInverse); c.updateMatrixWorld(); c.layers.set(L_BOTH);
  GFX.U.uReflM.value.set(.5,0,0,.5, 0,.5,0,.5, 0,0,.5,.5, 0,0,0,1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse); return c;
}
// Whatever changes from picture to picture goes to the graphics chip before the first pass. An upload between two draws makes a phone put the half-drawn picture aside and fetch it back.
function gfxUploads(rn){
  for(const R of SOFT.rigs) if(R.sk&&R.sk.dirty&&R.g.visible){ R.sk.update(); rn.initTexture(R.sk.boneTexture); }
  for(const t of GFX.moving) if(t.sent!==t.version){ t.sent=t.version; rn.initTexture(t); }
}
function gfxCasters(root){ root.traverse(o=>{ if(o.castShadow&&o.isMesh) o.layers.enable(L_CAST); }); }   // the shadow pass looks at this layer alone
function gfxDrop(rn,target){   // depth is only needed while a pass is drawn: the chip need not write it to memory
  const gl=rn.getContext(); if(!gl.invalidateFramebuffer||!target) return; const old=rn.getRenderTarget(); if(old!==target) rn.setRenderTarget(target); gl.invalidateFramebuffer(gl.FRAMEBUFFER,[gl.DEPTH_ATTACHMENT]); if(old!==target) rn.setRenderTarget(old);
}
function gfxShadows(rn,scene,cam,fx,fz){   // the shadow map in a pass of its own, seen by a camera that sees nothing else. From close by it covers less floor and shows more
  const w=2*Math.hypot(cam.position.x-fx,cam.position.y-1,cam.position.z-fz)*Math.tan(cam.fov*Math.PI/360)*cam.aspect; gfxShadowFollow(fx,fz,w<6?9:w<11?14:22);
  if(!GFX.sc){ const c=GFX.sc=new THREE.PerspectiveCamera(10,1,.1,1); c.position.y=-500; c.lookAt(0,-501,0); c.layers.set(L_CAST); c.updateMatrixWorld(); const f=rn.shadowMap.render; rn.shadowMap.render=(l,s,k)=>{ const on=rn.shadowMap.needsUpdate; f.call(rn.shadowMap,l,s,k); if(on&&GFX.key.shadow.map) gfxDrop(rn,GFX.key.shadow.map); }; }
  rn.shadowMap.autoUpdate=false; rn.shadowMap.needsUpdate=true; rn.setRenderTarget(GFX.rt.none); rn.render(scene,GFX.sc);
}
// The main picture goes to the screen, or, if there is something to be done with it afterwards, to GFX.post: target(rn,w,h) gives the place to draw to, finish(rn) brings it to the screen.
function gfxRender(rn,scene,cam,fx,fz){
  if(!GFX.ready||GFX.plain){ cam.layers.enableAll(); rn.setRenderTarget(null); rn.render(scene,cam); return; }
  scene.updateMatrixWorld(); scene.autoUpdate=false; cam.updateMatrixWorld(); gfxTargets(rn); humNear(rn,cam); gfxUploads(rn); const R=GFX.rt, bg=scene.background; scene.background=null; rn.setClearColor(0x000000,0);
  gfxShadows(rn,scene,cam,fx,fz); softRender(rn,ballMesh); const near=GFX.soft>5; for(const o of GFX.far) o.layers.set(L_BOTH); for(const o of GFX.mid) o.layers.set(L_BOTH);
  if(R.r){ humLevel(2); rn.setRenderTarget(R.r); rn.render(scene,gfxMirror(cam)); gfxDrop(rn,R.r); const w=1/R.a.width, h=1/R.a.height; gfxQuad(rn,R.r.texture,R.a0,w*.55,0,0); gfxQuad(rn,R.a0.texture,R.a,0,h*1.1,0); gfxQuad(rn,R.a.texture,R.b0,2.2/R.b.width,0,0); gfxQuad(rn,R.b0.texture,R.b,0,5.5/R.b.height,0); GFX.U.tRefl.value=R.a.texture; GFX.U.tReflB.value=R.b.texture; GFX.U.uRefl.value=1; }
  else GFX.U.uRefl.value=0;
  for(const o of GFX.far) o.layers.set(L_STANDS); if(near) for(const o of GFX.mid) o.layers.set(L_STANDS);
  if(R.g&&!GFX.flat){ cam.layers.set(L_STANDS); rn.setRenderTarget(R.g); rn.render(scene,cam); R.g.depthBuffer=false; const s=GFX.soft*R.g.height/660; gfxQuad(rn,R.g.texture,R.gb,s/R.g.width,s/R.g.height,near?40:14); cam.layers.set(L_BOTH); cam.layers.enable(L_MAIN); GFX.back.material.uniforms.t.value=R.gb.texture; GFX.back.visible=true; GFX.U.tStand.value=R.gb.texture; GFX.U.uVP.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse); GFX.U.uStand.value=1; }   // depthBuffer: only the colours are brought from the four samples to one
  else { cam.layers.set(L_BOTH); cam.layers.enable(L_STANDS); cam.layers.enable(L_MAIN); GFX.back.visible=false; GFX.U.uStand.value=0; }
  humLevel(0); const P=GFX.post, v=GFX.v4||(GFX.v4=new THREE.Vector2()); rn.getDrawingBufferSize(v); rn.setRenderTarget(P?P.target(rn,v.x,v.y):null); rn.render(scene,cam); if(P) P.finish(rn); scene.background=bg; GFX.back.visible=false; scene.autoUpdate=true;
}
function gfxInit(rn,scene){
  const b=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({uniforms:{t:{value:null}},vertexShader:'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,1.,1.); }',fragmentShader:'varying vec2 vUv; uniform sampler2D t; void main(){ gl_FragColor=vec4(texture2D(t,vUv).rgb,1.); }',depthTest:false,depthWrite:false,toneMapped:false})); b.frustumCulled=false; b.renderOrder=-1000; b.visible=false; b.layers.set(L_MAIN); scene.add(b); GFX.back=b; GFX.soft=1.9; GFX.ready=true;
}

// ---------- quality level ----------
function gfxTier(rn,i){
  const T=GFX.T=GFX_TIERS[GFX.tier=clamp(i,GFX.floor,GFX_TIERS.length-1)]; const d=Math.min(window.devicePixelRatio||1,T.dpr), k=GFX.key; if(rn.getPixelRatio()!==d) rn.setPixelRatio(d); if(k&&k.shadow.mapSize.x!==T.shadow){ k.shadow.mapSize.set(T.shadow,T.shadow); if(k.shadow.map){ k.shadow.map.dispose(); k.shadow.map=null; } }
  if(typeof CROWD!=='undefined') CROWD.bias=T.bias; GFX.rtKey=null; PACE.skip=4; PACE.n=PACE.ms=PACE.js=0;
}
// What the player chose. A level he picked himself stays, whatever the frame rate does; the note about a crash (see below) no longer counts once he picks again.
function gfxChoose(rn,want,fps,byHand){
  GFX.want=want; GFX.fps=fps; if(byHand&&want>=0){ GFX.floor=0; GUARD.d.floor=0; GUARD.d.n=0; guardSave(); } PACE.fell=0; PACE.g.length=0; PACE.ask=3; PACE.why=''; PACE.trial=null; PACE.sure=-1e9; PACE.rest=9e4; gfxTier(rn,want<0?0:want);
}
// How long the phone works on a picture. The time between two pictures does not say it: iOS gives a page 30 pictures a second when it saves power or runs hot, however little there is to draw, and a game
// that answers by drawing less only gets uglier. So now and then the chip is told to finish the picture at once and the wait is timed. raw: the usual time between two calls of the browser, screen: the shortest
// one seen, js: our own work, g: the last three waits, why: what holds the frame rate down ('chip', 'code', 'system' or nothing), trial: a much lighter picture for a moment, to see whether that helps at all
const PACE={at:0,shown:0,times:[],screen:16.7,n:0,ms:0,js:0,jsAt:0,g:[],ask:3,next:0,skip:0,up:0,fell:0,why:'',trial:null,sure:-1e9,rest:9e4};
function paceGoal(){ return Math.max(PACE.screen<12&&PACE.slow120?16.7:PACE.screen,GFX.fps?1000/GFX.fps:0); }
function paceTurn(now){   // is this call of the browser one of those we draw in?
  const P=PACE, d=now-P.at; P.at=now; if(d>3&&d<60){ P.times.push(d); if(P.times.length>=40){ P.times.sort((a,b)=>a-b); const q=P.times[8]; P.times.length=0; const s=[8.34,11.1,16.7].find(x=>Math.abs(q/x-1)<.12); if(s) P.screen=s; } }
  const want=paceGoal(); if(want<P.screen*1.3){ P.shown=now; return true; } if(now-P.shown<want-P.screen*.5) return false; P.shown=now; return true;
}
function gfxWait(rn){ const gl=rn.getContext(); rn.setRenderTarget(null); gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,PACE.px||(PACE.px=new Uint8Array(4))); }
function gfxTimed(rn,on,draw){   // draws, and sometimes waits for the chip and takes the time
  const P=PACE, t=performance.now(); if(!on||P.skip>0||!(P.ask>0||GFX.want<0&&GFX.tier>GFX.floor&&t>P.next)){ draw(); return; }   // on the highest level and in time there is nothing to find out
  gfxWait(rn); const a=performance.now(); draw(); const b=performance.now(); gfxWait(rn); const c=performance.now(); P.g.push(c-b); if(P.g.length>3) P.g.shift(); if(P.ask>0) P.ask--; P.next=c+5000; P.skip=2;
}
function paceMid(){ const g=[...PACE.g].sort((a,b)=>a-b); return g.length?g[g.length>>1]:0; }
function gfxTick(rn,dt,js){   // after every picture of the game: dt seconds since the last one, js milliseconds of our own work on it
  const P=PACE, ms=dt*1000; if(ms<=0||ms>250){ P.n=P.ms=P.js=0; return; } if(P.skip>0){ P.skip--; return; } P.n++; P.ms+=ms; P.js+=js; if(P.ms<750) return;
  const avg=P.ms/P.n, own=P.js/P.n, goal=paceGoal(), late=avg>goal*1.12; P.n=P.ms=P.js=0; GFX.ms=avg; P.jsAt=own; if(P.ask>0) return; const g=paceMid();
  if(late&&!P.asked){ P.asked=true; P.ask=3; P.g.length=0; return; } P.asked=false; if(!g) return;
  const C=GFX_TIERS, last=C.length-1, auto=GFX.want<0, at=i=>g*C[i].cost/C[GFX.tier].cost+own*.3, to=i=>{ gfxTier(rn,i); P.g.length=0; P.ask=3; P.up=0; };   // at: how long the chip would need on another level
  if(P.trial){ const t=P.trial; P.trial=null; if(avg>t.ms*.88){ P.sure=performance.now(); P.rest*=2; P.why=t.why; to(t.tier); return; } P.fell++; }   // much less to draw and still no faster: it was not the drawing
  P.why=!late?'':at(GFX.tier)>goal*.80?'chip':own>goal*.80?'code':'system'; if(!auto) return;
  if(P.screen<12&&!GFX.fps&&late&&GFX.tier>=2&&!P.slow120){ P.slow120=true; to(0); return; }   // 120 pictures a second only while they can be good ones
  if(P.why==='chip'&&GFX.tier<last){ let i=GFX.tier+1; while(i<last&&at(i)>goal*.68) i++; P.fell++; to(i); return; }
  if(late&&!(P.why==='system'&&avg>31&&avg<36)&&GFX.tier<last-1&&performance.now()-P.sure>P.rest){ P.trial={tier:GFX.tier,ms:avg,why:P.why}; gfxTier(rn,GFX.tier+2); return; }
  if(GFX.tier>GFX.floor&&at(GFX.tier-1)<goal*.62){ if(++P.up>=Math.min(40,5*2**Math.max(0,P.fell-1))) to(GFX.tier-1); } else P.up=0;
}
function gfxInfo(){
  const P=PACE, f=GFX.ms?Math.round(1000/GFX.ms):0, g=paceMid(); if(!f) return '开始比赛后，这里会显示实际帧率';
  return '现在：'+GFX.T.name+'画质，每秒 '+f+' 帧（画面 '+Math.max(1,Math.round(g))+' 毫秒，计算 '+Math.max(1,Math.round(P.jsAt))+' 毫秒）'+(P.why==='system'?'。系统现在每秒只给网页 '+f+' 帧，和画质无关，常见原因是低电量模式或手机发热':P.why==='chip'&&GFX.want>=0?'。这一档画面太重，选低一档会更流畅':'');
}

// ---------- a safety net ----------
// A phone that runs out of memory closes the page without a word. While a game is on, a note is kept that says so. If the page is back within seconds and the note is still open, twice in a row, that looks
// like the system's doing, and the game begins a level lower for two hours. A player who simply closes the game leaves an open note as well, but does not come back that fast.
const GUARD={key:'cs3_guard',d:{}};
function guardSave(){ try{ localStorage.setItem(GUARD.key,JSON.stringify(GUARD.d)); }catch(_){} }
function guardInit(cv){
  let d={}; try{ d=JSON.parse(localStorage.getItem(GUARD.key)||'{}')||{}; }catch(_){} if(d.v!==3) d={v:3}; const now=Date.now(); if(d.floor&&now-d.at>72e5) d.floor=d.n=0;
  if(d.open&&now-d.beat<7000){ d.n=(d.n||0)+1; if(d.n>1){ d.floor=Math.min(4,Math.max(d.floor||0,d.tier||0)+1); d.at=now; } } else if(d.open===0) d.n=0; d.open=0; GUARD.d=d; GFX.floor=d.floor||0; guardSave();
  addEventListener('pagehide',()=>guardOpen(false)); document.addEventListener('visibilitychange',()=>{ if(document.hidden) guardOpen(false); });
  let lost=0; cv.addEventListener('webglcontextlost',e=>{ e.preventDefault(); lost=setTimeout(()=>location.reload(),3000); }); cv.addEventListener('webglcontextrestored',()=>clearTimeout(lost));   // the note stays, so the reload comes back lighter
}
function guardOpen(on){ on=on?1:0; const D=GUARD.d, t=Date.now(); if((D.open||0)===on&&(!on||D.tier===GFX.tier&&t-D.beat<3000)) return; if(on&&!D.open) D.from=t; D.open=on; D.tier=GFX.tier; D.beat=t; guardSave(); }
