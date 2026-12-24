// The picture: film curve, arena lights, the hardwood with its reflections, the soft background and the choice of the quality level.
// Three passes: the court mirrored in the floor, the stands (softer, like behind a long lens), then the game itself at full resolution.
'use strict';
// highest level first. cost: how much longer the graphics chip works on it than on the highest one (a guess to start from, see gfxTick)
const GFX_TIERS=[
  {name:'极致',dpr:3,shadow:3072,post:1,bg:.56,bias:.80,cost:1,folds:true},
  {name:'超高',dpr:2.5,shadow:3072,post:1,bg:.50,bias:.74,cost:.75,folds:true},
  {name:'高',dpr:2,shadow:2048,post:1,bg:.50,bias:.68,cost:.55,folds:true},
  {name:'中',dpr:1.6,shadow:2048,post:1,bg:.50,bias:.60,cost:.40,folds:true},
  {name:'流畅',dpr:1.3,shadow:1536,post:0,bg:.55,bias:.52,cost:.31,folds:false},
  {name:'省电',dpr:1,shadow:1024,post:0,bg:0,bias:.42,cost:.20,folds:false}];
// tier, T: the level in use; scale: how much of that level's fineness the picture is drawn with (1: all of it); want: the level the player asked for (-1: the game decides); fps: pictures a second he asked for (0: as many as there can be); moving: textures that change during the game
const GFX={clear:null,ratio:0,scale:1,near:.1,far:[],mid:[],moving:[],tier:0,T:GFX_TIERS[0],want:-1,fps:0,show:true,floor:0,rt:{},w:0,h:0,U:null,key:null,post:null};
// far: what is always as soft as the stands, though the floor mirrors it; mid: boards round the court, soft only behind a face close by
const L_BOTH=0, L_STANDS=1, L_MAIN=2, L_CAST=3;   // layers: seen in the floor too / the soft background / only in the main picture / what throws a shadow

// ---------- film curve ----------
// a small toe for deep blacks, straight in the middle so skin and jerseys keep their colour, a soft shoulder for lamps and white cloth
THREE.ShaderChunk.tonemapping_pars_fragment=THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }',`vec3 CustomToneMapping( vec3 c ) {
  c*=toneMappingExposure; c=c*c/(c+.020)*1.02; vec3 s=.56+.44*(1.-exp(-(max(c,vec3(.56))-.56)/.44)); c=mix(c,s,step(.56,c)); float l=dot(c,vec3(.2126,.7152,.0722));
  c=mix(vec3(l),c,1.12); c=mix(c,c*c*(3.-2.*c),.16); c*=mix(vec3(.88,.97,1.12),vec3(1.01,1.,.985),smoothstep(.0,.36,l)); return clamp(c,0.,1.); }`);

// Where something keeps the main light off a side that faces it (a raised arm over the chest, the chin over the neck, the jersey over the shorts), that thing also hides part of the hall: the other light gets weaker there too.
THREE.ShaderChunk.lights_pars_begin='float gfxKey=1.;\n'+THREE.ShaderChunk.lights_pars_begin;
// Soft shadows look at sixteen places of the shadow map for every point of the picture. Nearly everywhere all of them agree: six are asked first, corners and middle, and only where those differ, at the edge of a shadow, the rest.
THREE.ShaderChunk.shadowmap_pars_fragment=THREE.ShaderChunk.shadowmap_pars_fragment.replace(/shadow = \(\s*(texture2DCompare\( shadowMap, uv, shadowCoord\.z \)[\s\S]*?\* \( 1\.0 \/ 9\.0 \);)/,`
        float sA=texture2DCompare(shadowMap,uv-texelSize,shadowCoord.z), sB=texture2DCompare(shadowMap,uv+vec2(2.*dx,-dy),shadowCoord.z), sC=texture2DCompare(shadowMap,uv+vec2(-dx,2.*dy),shadowCoord.z), sD=texture2DCompare(shadowMap,uv+2.*texelSize,shadowCoord.z), sE=texture2DCompare(shadowMap,uv,shadowCoord.z), sF=texture2DCompare(shadowMap,uv+texelSize,shadowCoord.z), sN=sA+sB+sC+sD+sE+sF;
        if(sN<.5||sN>5.5) shadow=step(3.,sN);
        else shadow=(sE+sF+texture2DCompare(shadowMap,uv+vec2(dx,0.),shadowCoord.z)+texture2DCompare(shadowMap,uv+vec2(0.,dy),shadowCoord.z)
          +mix(texture2DCompare(shadowMap,uv+vec2(-dx,0.),shadowCoord.z),texture2DCompare(shadowMap,uv+vec2(2.*dx,0.),shadowCoord.z),f.x)+mix(texture2DCompare(shadowMap,uv+vec2(-dx,dy),shadowCoord.z),texture2DCompare(shadowMap,uv+vec2(2.*dx,dy),shadowCoord.z),f.x)
          +mix(texture2DCompare(shadowMap,uv+vec2(0.,-dy),shadowCoord.z),texture2DCompare(shadowMap,uv+vec2(0.,2.*dy),shadowCoord.z),f.y)+mix(texture2DCompare(shadowMap,uv+vec2(dx,-dy),shadowCoord.z),texture2DCompare(shadowMap,uv+vec2(dx,2.*dy),shadowCoord.z),f.y)
          +mix(mix(sA,sB,f.x),mix(sC,sD,f.x),f.y))/9.;`);
THREE.ShaderChunk.lights_fragment_begin=THREE.ShaderChunk.lights_fragment_begin.replace(/directLight\.color \*= all\( bvec2\( directLight\.visible, receiveShadow \) \) \? (getShadow\( directionalShadowMap[^;]*?\)) : 1\.0;/,'gfxKey=1.; if(directLight.visible&&receiveShadow){ if(dot(geometry.normal,directLight.direction)>GFX_BACK) gfxKey=$1; else gfxKey=0.; } directLight.color *= gfxKey;').replace('IncidentLight directLight;','IncidentLight directLight;\n#ifndef GFX_BACK\n#define GFX_BACK 0.\n#endif\n');   // a side that faces away from the lamp stands in its own shadow; under the skin and through hair light creeps a little further round (human.js)
THREE.ShaderChunk.lights_physical_pars_fragment=THREE.ShaderChunk.lights_physical_pars_fragment.replace('float dotNL = saturate( dot( geometry.normal, directLight.direction ) );','float dotNL = saturate( dot( geometry.normal, directLight.direction ) );\n#ifndef CLEARCOAT\n if(dotNL<=0.) return;\n#endif\n');
THREE.ShaderChunk.lights_fragment_end+=`
#if defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 )
  { float gk=mix(1.,mix(.50,1.,gfxKey),smoothstep(-.10,.75,dot(geometryNormal,directionalLights[0].direction))); reflectedLight.directDiffuse*=gk; reflectedLight.indirectDiffuse*=gk; reflectedLight.indirectSpecular*=gk; reflectedLight.directSpecular*=gk; }
#endif
`;

// ---------- the show before the game ----------
// What the floor and the lamps need to know of it; look.js runs it. uHouse: the level with the house lights out, and how many of the six rows of lamps are back on. They come on one after another along the hall.
const SHOW_N=10, SHOWUP={uOn:{value:0},uHouse:{value:new THREE.Vector2(1,9)},uHalf:{value:new THREE.Vector4()},uLogo:{value:new THREE.Vector4()},tLogo:{value:null},uSpot:{value:Array.from({length:SHOW_N},()=>new THREE.Vector4())},uSpotC:{value:Array.from({length:SHOW_N},()=>new THREE.Vector3())}};
const HOUSE_GLSL='uniform vec2 uHouse; float house(float z){ float k=5.-floor(clamp((z+11.)/8.4,0.,5.99)); return mix(uHouse.x,1.,smoothstep(k,k+.45,uHouse.y)); }';
const SHOWUP_GLSL=`${HOUSE_GLSL} uniform float uOn; uniform vec4 uHalf,uLogo,uSpot[${SHOW_N}]; uniform vec3 uSpotC[${SHOW_N}]; uniform sampler2D tLogo;
      vec3 showFloor(vec3 c,vec3 al,vec3 em,vec2 p,float outer){   // uHalf: middle, strength on the red and on the blue side, time. uLogo: angle, half its size, strength, distance from the middle
        vec3 L=vec3(0.); float s=p.y-uHalf.x, side=smoothstep(-.12,.12,s), a=atan(p.x,s), ray=.62+.38*sin(a*14.+uHalf.w*1.7)*smoothstep(1.,5.,length(vec2(p.x,s)));
        L+=(vec3(1.7,.05,.07)*side*uHalf.y+vec3(.10,.62,6.4)*(1.-side)*uHalf.z)*ray*(1.-.8*outer);
        if(uLogo.z>.001){ float g=s>0.?1.:-1.; vec2 o=vec2(p.x,s-g*uLogo.w)/uLogo.y; float k=cos(uLogo.x*g), n=sin(uLogo.x*g); o=vec2(k*o.x-n*o.y,n*o.x+k*o.y); vec2 e=vec2(-o.y,-o.x)*.5+.5; if(max(abs(o.x),abs(o.y))<.98){ vec4 t=texture2D(tLogo,vec2(e.x*.5+(g>0.?0.:.5),e.y)); L+=t.rgb*t.rgb*t.a*uLogo.z*3.2; } }
        for(int i=0;i<${SHOW_N};i++){ vec4 q=uSpot[i]; float d=distance(p,q.xy)/q.z; L+=uSpotC[i]*q.w*(smoothstep(1.,.72,d)+.10*exp(-d*d*.5)); }
        return (c-em)*house(p.y)+em*1.5+al*L; }`;

// ---------- lights ----------
function gfxLights(scene){
  const col=(r,g,b)=>new THREE.Color(r,g,b), dir=(c,i,p,t)=>{ const l=new THREE.DirectionalLight(c,i); l.position.set(...p); l.target.position.set(...t); scene.add(l.target); scene.add(l); l.layers.enableAll(); return l; };
  const hemi=new THREE.HemisphereLight(col(.80,.88,1),col(.54,.42,.32),.14); hemi.layers.enableAll(); scene.add(hemi);
  const key=dir(col(1,.972,.935),2.2,[5,16,19],[0,0,7]); key.castShadow=true; const c=key.shadow.camera; c.left=-11; c.right=11; c.top=11; c.bottom=-11; c.near=4; c.far=40; key.shadow.bias=-.0004; key.shadow.normalBias=.012; key.shadow.radius=2.4;
  GFX.fill=dir(col(.90,.94,1),1.15,[13,7,-6],[0,1,7]); dir(col(.90,.95,1),1.6,[-13,12,-3],[0,1,9]);   // from the camera side; from behind, for the edges
  GFX.key=key; GFX.hemi=hemi; return key;
}
// One side of a body bright, the other in shade: that is what gives a shoulder or a calf its volume from the stands. So people get less of the light that comes from everywhere than the hall does.
const FORM={k:.50,n:0,seen:new WeakSet()};
function gfxForm(scene){   // people are added and exchanged during loading; now and then is enough
  if(FORM.n-->0&&FORM.rigs===SOFT.rigs.size) return; FORM.n=60; FORM.rigs=SOFT.rigs.size; scene.traverse(o=>{ if(o.isSkinnedMesh) for(const m of [].concat(o.material)) if(m.isMeshStandardMaterial&&!FORM.seen.has(m)){ FORM.seen.add(m); m.envMapIntensity*=FORM.k; } });
}
// The second light stands on the camera's side, across from the main one, so that a jersey turned away from that keeps its colour and its number. For close shots it moves beside the lens and gets weaker, as every crew does it.
const FILL={at:new THREE.Vector3(13,7,-6),to:new THREE.Vector3(0,1,7),v:new THREE.Vector3()};
function gfxFill(cam,x,z){   // returns by how much its strength changes
  const l=GFX.fill, w=2*Math.hypot(cam.position.x-x,cam.position.y-1,cam.position.z-z)*Math.tan(cam.fov*Math.PI/360)*cam.aspect, k=SHOWUP.uOn.value>.5?0:1-smooth(clamp((w-6)/7,0,1));
  l.position.copy(FILL.at).lerp(FILL.v.set(cam.position.x,cam.position.y+1.2,cam.position.z),k); l.target.position.copy(FILL.to).lerp(FILL.v.set(x,1.3,z),k); l.target.updateMatrixWorld(); l.updateMatrixWorld(); return -.55*k;
}
const _gl={r:null,u:null,f:null,m:null};
function gfxShadowFollow(x,z,size=22){   // the sharp part of the shadow map stays where the game is; whole texels only, so edges do not crawl. size: how much of the floor it covers, in metres
  const l=GFX.key, c=l.shadow.camera; if(c.right!==size/2){ c.right=c.top=size/2; c.left=c.bottom=-size/2; c.updateProjectionMatrix(); } if(!_gl.r){ _gl.f=new THREE.Vector3(-5,-16,-12).normalize(); _gl.r=new THREE.Vector3().crossVectors(_gl.f,new THREE.Vector3(0,1,0)).normalize(); _gl.u=new THREE.Vector3().crossVectors(_gl.r,_gl.f); }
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
  const mk=(d,W,H,a)=>{ const t=new THREE.DataTexture(d,W,H,THREE.RGBAFormat); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.magFilter=THREE.LinearFilter; t.minFilter=THREE.LinearMipmapLinearFilter; t.generateMipmaps=true; t.anisotropy=a; t.needsUpdate=true; return t; };
  const n=8, w=W/n, h=H/n, q=new Uint8Array(w*h*4); for(let y=0;y<h;y++) for(let x=0;x<w;x++) for(let c=0;c<4;c++){ let v=0; for(let j=0;j<n;j++) for(let i=0;i<n;i++) v+=d[((y*n+j)*W+x*n+i)*4+c]; q[(y*w+x)*4+c]=Math.round(v/n/n); }
  return [mk(d,W,H,16),mk(q,w,h,1)];   // the second one, small and blurred: slow changes over many boards, and smudges in the lacquer
}
// The floor fills half of the picture, so its light is worked out by hand: it is flat and quite rough, and for that the general formula of the library comes down to this. The hall above it is one colour.
const FLOOR_LIGHT=`void floorLight(const in IncidentLight L,const in GeometricContext g,const in PhysicalMaterial m,inout ReflectedLight r){
  float nl=saturate(dot(g.normal,L.direction)), nv=saturate(dot(g.normal,g.viewDir)), vh=saturate(dot(g.viewDir,normalize(L.direction+g.viewDir))), f=exp2((-5.55473*vh-6.98316)*vh);
  vec3 c=nl*L.color; r.directDiffuse+=c*m.diffuseColor; r.directSpecular+=c*(m.specularColor*(1.-f)+f)*.5/max(nl+nv,EPSILON); }`;
function floorBuild(scene){
  WORDS.push(()=>{ const t=GFX.U.tMark.value; GFX.U.tMark.value=markTex(); t.dispose(); });
  const W=woodTex(), U=GFX.U={tWood:{value:W[0]},tWoodS:{value:W[1]},tMark:{value:markTex()},uFloorT:{value:0},tRefl:{value:null},uReflM:{value:new THREE.Matrix4()},uRefl:{value:0},uFloor:{value:new THREE.Vector3(.440,.440,.452)},tStand:{value:null},tSoft:{value:null},uSoft:{value:0},uSoftBox:{value:SOFT.box},uVP:{value:new THREE.Matrix4()},uPool:{value:new THREE.Vector2(0,14)},uStand:{value:0},uLamp:{value:7.6},uHouse:SHOWUP.uHouse,uHalf:SHOWUP.uHalf,uSpot:SHOWUP.uSpot,uSpotC:SHOWUP.uSpotC,uLogo:SHOWUP.uLogo,tLogo:SHOWUP.tLogo,uOn:SHOWUP.uOn,cLane:{value:new THREE.Color('#8d1a2a').convertSRGBToLinear()},cApron:{value:new THREE.Color('#470f19').convertSRGBToLinear()}};
  const m=new THREE.MeshStandardMaterial({roughness:1,metalness:0,envMapIntensity:.35}); m.extensions={derivatives:true};
  m.onBeforeCompile=s=>{ Object.assign(s.uniforms,U);
    s.vertexShader='varying vec3 vWP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vWP=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader=`varying vec3 vWP; uniform sampler2D tWood,tWoodS,tMark,tRefl; uniform mat4 uReflM; uniform float uRefl; uniform vec3 cLane,cApron,uFloor; uniform sampler2D tStand,tSoft; uniform mat4 uVP; uniform float uStand,uLamp,uSoft; uniform vec4 uSoftBox; uniform vec2 uPool; uniform float uFloorT;
      ${SHOWUP_GLSL}
      float ln(float d,float w){ float f=max(fwidth(d),1e-4); return clamp((w-d)/f+.5,0.,1.)*min(1.,2.*w/f+.15); }
      float inside(float d){ float f=max(fwidth(d),1e-4); return clamp(.5-d/f,0.,1.); }
      vec3 stands(vec3 P,vec3 R){   // rows rise by .588 per metre from 1 m, 10.6 m from the middle line and 17.6 m from mid-court
        vec3 o=vec3(P.x,P.y-1.15,P.z-14.); vec2 s=sign(R.xz); float tx=(.588*(o.x*s.x-10.6)-o.y)/(R.y-.588*abs(R.x)), tz=(.588*(o.z*s.y-17.6)-o.y)/(R.y-.588*abs(R.z)); if(tx<0.) tx=1e3; if(tz<0.) tz=1e3; float t=min(tx,tz);
        vec3 H=P+R*t; if(t>90.||H.y>7.2) return vec3(.006,.007,.010); vec4 c=uVP*vec4(H,1.); vec2 u=c.xy/max(c.w,.01)*.5+.5; vec2 e=smoothstep(vec2(-.02),vec2(.06),u)*smoothstep(vec2(1.02),vec2(.94),u); vec3 g=texture2D(tStand,clamp(u,.005,.995)).rgb; g=min(g*g,vec3(.22)); return mix(vec3(.030,.028,.034),g,e.x*e.y*step(0.,c.w)); }
      // the lamps as the lacquer shows them: drawn out along the line of sight, brighter than any picture could hold
      float rowg(float x,float s,float w){ float d=(fract(x/s+.5)-.5)*s; return exp(-d*d/(w*w)); }
      float lamps(vec3 P,vec3 R){ vec2 a=abs(R.xz)/max(length(R.xz),1e-3); float u=1./max(R.y,.03),bx=mix(.80,8.,a.x),bz=mix(.80,8.,a.y),k=1./(bx*bz); vec2 H=P.xz+R.xz*(12.6-P.y)*u,d;
        d=(vec2(abs(H.x)-17.5,abs(H.y-14.)-24.6))/vec2(bx,bz); d=exp(-d*d); float L=d.x*rowg(H.y+4.4,4.6,bz)*smoothstep(24.,20.,abs(H.y-14.))*.9+d.y*rowg(H.x,4.4,bx)*smoothstep(16.,13.,abs(H.x))*.9;
        H=P.xz+R.xz*(15.-P.y)*u; L+=rowg(H.x,5.5,bx)*rowg(H.y,7.,bz)*smoothstep(8.,6.,abs(H.x))*smoothstep(18.,15.,abs(H.y-14.))*1.1; return L*k; }
      float boxd(vec2 p,vec2 c,vec2 h){ vec2 d=abs(p-c)-h; return length(max(d,0.))+min(max(d.x,d.y),0.); }
      `+s.fragmentShader.replace('#include <map_fragment>',COURT_GLSL()).replace('#include <emissivemap_fragment>',COURT_GLOW)
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=max(metalness,outer);')   // carpet beside the hardwood: no shine
      .replace('#include <lights_fragment_begin>',THREE.ShaderChunk.lights_fragment_begin.replace('directLight.color *= gfxKey;','directLight.color *= mix(.42,1.,gfxKey); gfxKey=1.;').replace('RE_Direct( directLight, geometry, material, reflectedLight );','floorLight(directLight,geometry,material,reflectedLight);'))   // one lamp of many
      .replace('#include <lights_physical_pars_fragment>','#include <lights_physical_pars_fragment>\n'+FLOOR_LIGHT).replace('#include <lights_fragment_maps>','{ vec3 e=textureCubeUV(envMap,vec3(0.,1.,0.),1.).rgb*envMapIntensity; iblIrradiance+=PI*e; radiance+=e; }')
      .replace('#include <tonemapping_fragment>',`
      if(uOn>.5) gl_FragColor.rgb=showFloor(gl_FragColor.rgb,diffuseColor.rgb,totalEmissiveRadiance,p,outer);
      if(uSoft>.5){ vec4 so=texture2D(tSoft,(p-uSoftBox.xy)*uSoftBox.zw); gl_FragColor.rgb*=(1.-.40*so.r)*(1.-.36*so.g)*(1.-.32*so.b)*(1.-.94*min(1.,so.a)); }
      { vec4 r=uReflM*vec4(vWP,1.); vec2 ru=r.xy/r.w; float nv=clamp(normalize(cameraPosition-vWP).y,0.,1.); float smudge=textureLod(tWoodS,p/vec2(5.3,9.7)+.13,1.).g-.5; ru+=vec2(tilt*.0016,tilt*.0030);
        vec4 a=texture2D(tRefl,clamp(ru,.002,.998)); a.rgb*=a.rgb/max(a.a,.02); vec3 R=reflect(normalize(vWP-cameraPosition),normalize(vec3(tilt*.007,1.,tilt*.011))); a.rgb+=(stands(vWP,R)*uStand+vec3(1.,.95,.86)*lamps(vWP,R)*uLamp*(.7+.9*(smudge+.5)))*(1.-a.a); float F=.105+.88*pow(1.-nv,3.); float pool=mix(1.12,.80,smoothstep(6.,18.,length((p-uPool)*vec2(1.15,.80)))); float gl=(1.-.92*outer)*(1.-.35*w)*(.92+.5*smudge);
        gl_FragColor.rgb=mix(vec3(dot(gl_FragColor.rgb,vec3(.3,.6,.1))),gl_FragColor.rgb,.68)*.925*pool*(1.-F*.55*uRefl*gl)*(1.-min(.55,a.a*F*1.4)*gl)+a.rgb*F*(1.+.9*a.a)*gl*uRefl; }
      #include <tonemapping_fragment>`); };
  const f=new THREE.Mesh(new THREE.PlaneGeometry(BOWL.X*2+.02,BOWL.Z*2-.80),m); f.rotation.x=-Math.PI/2; f.position.set(-.43,0,14);   /* as far as the front of the stands: it is drawn over their picture and would hide the first rows */ f.receiveShadow=true; f.layers.set(L_MAIN); scene.add(f); GFX.ground=f;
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
  if(!SOFT.geo) softInit(); const a=SOFT.a; let n=0; const put=(m,p,q,r0,r1,lo,R,l)=>{ if(n>=SOFT.N) return; lookTag(n,R,l); const e=m.elements, o=n++*8; for(const [k,v,r] of [[0,p,r0],[4,q,r1]]){ a[o+k]=e[0]*v.x+e[4]*v.y+e[8]*v.z+e[12]; a[o+k+1]=Math.max(.004,e[1]*v.x+e[5]*v.y+e[9]*v.z+e[13]-lo); a[o+k+2]=e[2]*v.x+e[6]*v.y+e[10]*v.z+e[14]; a[o+k+3]=r; } };
  const E=SOFT.eye, far=[...SOFT.rigs]; if(E) far.sort((p,q)=>q.g.position.distanceToSquared(E)-p.g.position.distanceToSquared(E));   // the farthest first: in the mirror the nearer man covers him
  for(const R of far){ if(!R.g.parent){ SOFT.rigs.delete(R); continue; } if(!R.g.visible) continue; R.g.updateWorldMatrix(true,false); const P=R.p66, m=R.g.matrixWorld, k=R.h/2, v=SOFT.v||(SOFT.v=new THREE.Vector3());
    SOFT_LIMBS.forEach(([i,j,r0,r1],l)=>{ if(j<0){ v.set(0,.10*R.h/2,.02).applyQuaternion(R.q66[i]).add(P[i]); put(m,P[i],v,r0*k,r1*k,0,R,l); return; }
      if(j===59||j===65){ v.copy(P[j]).sub(P[i]).multiplyScalar(1.35).add(P[i]); put(m,P[i],v,r0*k,r1*k,0,R,l); const o=(n-1)*8; a[o+1]=Math.max(.004,a[o+1]-R.sole[0]); a[o+5]=Math.max(.004,a[o+5]-R.sole[1]); return; }   // the sole, not the bone inside the shoe
      put(m,P[i],P[j],r0*k,r1*k,0,R,l); }); }
  if(ball&&ball.visible){ ball.updateWorldMatrix(true,false); const v=SOFT.v0||(SOFT.v0=new THREE.Vector3()); put(ball.matrixWorld,v,v,.12,.12,0); }
  SOFT.geo.instanceCount=SOFT.n=n; SOFT.buf.needsUpdate=true; rn.setRenderTarget(SOFT.rt); rn.render(SOFT.scene,SOFT.cam); GFX.U.tSoft.value=SOFT.rt.texture; GFX.U.uSoft.value=1;
}

// ---------- passes ----------
const _gfxQ={s:null,c:null,q:null,M:{}};
// n places on a disc, worked out beforehand and written into the shader: round, and bright points stay discs. n = 1: a plain copy
const gfxDisc=n=>{ let l=''; for(let i=0;i<n;i++){ const a=i*2.39996, r=n>1?Math.sqrt((i+.5)/n):0; l+=` s=texture2D(t,vUv+vec2(${(Math.cos(a)*r).toFixed(5)},${(Math.sin(a)*r).toFixed(5)})*d); g=1.+dot(s.rgb,s.rgb); c+=s*g; w+=g;`; } return `varying vec2 vUv; uniform sampler2D t; uniform vec2 d; void main(){ vec4 c=vec4(0.),s; float w=0.,g;${l} gl_FragColor=c/w; }`; };
function gfxQuad(rn,tex,target,dx,dy,n){
  const Q=_gfxQ; if(!Q.s){ Q.s=new THREE.Scene(); Q.c=new THREE.OrthographicCamera(-1,1,1,-1,0,1); Q.q=new THREE.Mesh(new THREE.PlaneGeometry(2,2)); Q.q.frustumCulled=false; Q.s.add(Q.q); }
  const m=Q.q.material=Q.M[n]||(Q.M[n]=new THREE.ShaderMaterial({uniforms:{t:{value:null},d:{value:new THREE.Vector2()}},vertexShader:'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',fragmentShader:gfxDisc(n),depthTest:false,depthWrite:false,toneMapped:false}));
  m.uniforms.t.value=tex; m.uniforms.d.value.set(dx,dy); rn.setRenderTarget(target); rn.render(Q.s,Q.c);
}
function gfxTargets(rn){
  const T=GFX.T, v=rn.getDrawingBufferSize(new THREE.Vector2()), key=[v.x,v.y,GFX.tier].join(); if(key===GFX.rtKey) return; GFX.rtKey=key; for(const k in GFX.rt) GFX.rt[k].dispose(); GFX.rt={};
  const mk=(w,h,ms,depth)=>{ w=Math.max(8,Math.round(w)); h=Math.max(8,Math.round(h)); const o={minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,format:THREE.RGBAFormat,depthBuffer:depth,stencilBuffer:false}, r=ms&&rn.capabilities.isWebGL2?new THREE.WebGLMultisampleRenderTarget(w,h,o):new THREE.WebGLRenderTarget(w,h,o); r.texture.generateMipmaps=false; r.texture.encoding=depth?THREE.sRGBEncoding:THREE.LinearEncoding; if(depth) gfxDepth(rn,r); return r; };
  GFX.rt.none=mk(8,8,false,false); if(T.bg){ GFX.rt.g=mk(v.x*T.bg,v.y*T.bg,true,true); GFX.rt.gb=mk(v.x*T.bg,v.y*T.bg,false,false); GFX.rt.fa=mk(256,128,false,false); GFX.rt.fb=mk(256,128,false,false); }   // fa, fb: the stands as the floor shows them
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
// three.js gives a picture with four samples a point 16 bits of depth, too few for faces close by, and the picture the samples are brought to a depth buffer of its own that nothing ever reads.
// So the depth is made anew: 24 bits, for the samples alone.
function gfxDepth(rn,t){
  if(!t.isWebGLMultisampleRenderTarget) return; const gl=rn.getContext(), old=rn.getRenderTarget(); rn.setRenderTarget(t); const q=rn.properties.get(t); if(!q.__webglDepthRenderbuffer) return;
  gl.bindRenderbuffer(gl.RENDERBUFFER,q.__webglDepthRenderbuffer); gl.renderbufferStorageMultisample(gl.RENDERBUFFER,Math.min(gl.getParameter(gl.MAX_SAMPLES),t.samples),gl.DEPTH_COMPONENT24,t.width,t.height); gl.bindRenderbuffer(gl.RENDERBUFFER,null);
  if(q.__webglDepthbuffer){ rn.state.bindFramebuffer(gl.FRAMEBUFFER,q.__webglFramebuffer); gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,null); gl.deleteRenderbuffer(q.__webglDepthbuffer); q.__webglDepthbuffer=null; } rn.setRenderTarget(old);
}
function gfxLast(scene){   // drawn after everything else in a picture with samples: from here on its depth is of no use, and the chip need not write it to memory
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(9),3)); const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({transparent:true,colorWrite:false,depthWrite:false,depthTest:false}));
  m.frustumCulled=false; m.renderOrder=1e9; m.layers.set(L_STANDS); m.layers.enable(L_MAIN); m.onAfterRender=rn=>{ const t=rn.getRenderTarget(); if(t&&t.isWebGLMultisampleRenderTarget&&!GFX.hold) gfxDrop(rn,t); }; scene.add(m);
}
function gfxShadows(rn,scene,cam,fx,fz){   // the shadow map in a pass of its own, seen by a camera that sees nothing else. From close by it covers less floor and shows more
  const w=2*Math.hypot(cam.position.x-fx,cam.position.y-1,cam.position.z-fz)*Math.tan(cam.fov*Math.PI/360)*cam.aspect; gfxShadowFollow(fx,fz,w<6?9:w<11?14:22);
  if(!GFX.sc){ const c=GFX.sc=new THREE.PerspectiveCamera(10,1,.1,1); c.position.y=-500; c.lookAt(0,-501,0); c.layers.set(L_CAST); c.updateMatrixWorld(); const f=rn.shadowMap.render; rn.shadowMap.render=(l,s,k)=>{ const on=rn.shadowMap.needsUpdate; f.call(rn.shadowMap,l,s,k); if(on&&GFX.key.shadow.map) gfxDrop(rn,GFX.key.shadow.map); }; }
  rn.shadowMap.autoUpdate=false; rn.shadowMap.needsUpdate=true; rn.setRenderTarget(GFX.rt.none); rn.render(scene,GFX.sc);
}
// The television camera hangs over the near stands, and their steps and heads would cover the court. From the side the picture of the stands begins at a plane along their front edge
// (the near plane of the lens is laid into it), so that the ends of the hall stay whole; GFX.near says how far that plane may be from the camera. From elsewhere whatever is closer than GFX.near is left out.
const _near={};
function gfxNear(cam,n){
  const p=cam.position, x=Math.max(BOWL.X-.45,p.x-n), N=_near; if(n<=.1||p.x<BOWL.X-.3||p.x-x<.05||cam.matrixWorld.elements[8]<.2){ if(cam.near!==n||N.on){ N.on=false; cam.near=n; cam.updateProjectionMatrix(); } return; }
  if(!N.p){ N.p=new THREE.Plane(); N.v=new THREE.Vector4(); N.q=new THREE.Vector4(); } N.on=true; N.p.normal.set(-1,0,0); N.p.constant=x; N.p.applyMatrix4(cam.matrixWorldInverse); const c=N.v.set(N.p.normal.x,N.p.normal.y,N.p.normal.z,N.p.constant), m=cam.projectionMatrix.elements;
  N.q.set((Math.sign(c.x)+m[8])/m[0],(Math.sign(c.y)+m[9])/m[5],-1,(1+m[10])/m[14]); c.multiplyScalar(2/c.dot(N.q)); m[2]=c.x; m[6]=c.y; m[10]=c.z+1; m[14]=c.w;
}
// The main picture is drawn beside the screen: GFX.post.target(rn) gives the place, GFX.post.finish(rn) brings it to the screen (look.js). Without WebGL 2 it goes to the screen directly.
function gfxRender(rn,scene,cam,fx,fz){
  showUpdateLights(); if(GFX.ratio&&rn.getPixelRatio()!==GFX.ratio) rn.setPixelRatio(GFX.ratio);
  for(const o of GFX.nearBoard||[]) o.visible=cam.position.x<9.5;
  for(const H of HOOPM) if(H.root) H.root.visible=H.root!==GFX.clear;   // clear: a basket in the way of the camera
  const P=rn.capabilities.isWebGL2?GFX.post:null, screen=()=>rn.setRenderTarget(P?P.target(rn):null);
  if(!GFX.ready||GFX.plain){ cam.layers.enableAll(); screen(); rn.render(scene,cam); if(P) P.finish(rn); return; }
  scene.updateMatrixWorld(); scene.autoUpdate=false; cam.updateMatrixWorld(); gfxTargets(rn); gfxForm(scene); const lamp=GFX.fill.intensity; GFX.fill.intensity+=gfxFill(cam,fx,fz); humNear(rn,cam); gfxUploads(rn); const R=GFX.rt, bg=scene.background; let over=false; scene.background=null; rn.setClearColor(0x000000,0);
  foldRender(rn); gfxShadows(rn,scene,cam,fx,fz); GFX.U.uPool.value.set(fx,fz); SOFT.eye=cam.position; softRender(rn,ballMesh); const near=GFX.soft>5; for(const o of GFX.far) o.layers.set(L_BOTH); for(const o of GFX.mid) o.layers.set(L_BOTH);
  lookMirror(rn,cam);   // what the floor shows (look.js)
  for(const o of GFX.far) o.layers.set(L_STANDS); if(near) for(const o of GFX.mid) o.layers.set(L_STANDS);
  if(R.g&&!GFX.flat){ cam.layers.set(L_STANDS); rn.setRenderTarget(R.g); gfxNear(cam,GFX.near); rn.render(scene,cam); gfxNear(cam,.1); R.g.depthBuffer=false; const s=GFX.soft*R.g.height/660; gfxQuad(rn,R.g.texture,R.gb,s/R.g.width,s/R.g.height,near?40:14); cam.layers.set(L_BOTH); cam.layers.enable(L_MAIN); GFX.back.material.uniforms.t.value=R.gb.texture; GFX.back.visible=true; gfxQuad(rn,R.gb.texture,R.fa,.010,.030,14); gfxQuad(rn,R.fa.texture,R.fb,.007,.022,14); GFX.U.tStand.value=R.fb.texture; GFX.U.uVP.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse); GFX.U.uStand.value=1; }   // depthBuffer: only the colours are brought from the four samples to one
  else if(GFX.near>.1&&!GFX.flat){ cam.layers.set(L_STANDS); screen(); GFX.hold=true; gfxNear(cam,GFX.near); rn.render(scene,cam); gfxNear(cam,.1); GFX.hold=false; cam.layers.set(L_BOTH); cam.layers.enable(L_MAIN); GFX.back.visible=false; GFX.U.uStand.value=0; over=true; }   // into the same picture, the game over it
  else { cam.layers.set(L_BOTH); cam.layers.enable(L_STANDS); cam.layers.enable(L_MAIN); GFX.back.visible=false; GFX.U.uStand.value=0; }
  humLevel(0); screen(); rn.autoClearColor=!over; rn.render(scene,cam); rn.autoClearColor=true; if(P) P.finish(rn); scene.background=bg; GFX.back.visible=false; scene.autoUpdate=true; GFX.fill.intensity=lamp;
}
function gfxInit(rn,scene){
  const b=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({uniforms:{t:{value:null}},vertexShader:'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,1.,1.); }',fragmentShader:'varying vec2 vUv; uniform sampler2D t; void main(){ gl_FragColor=vec4(texture2D(t,vUv).rgb,1.); }',depthTest:false,depthWrite:false,toneMapped:false})); b.frustumCulled=false; b.renderOrder=-1000; b.visible=false; b.layers.set(L_MAIN); scene.add(b); GFX.back=b; GFX.soft=1.9; gfxLast(scene); GFX.ready=true;
}

// ---------- quality level ----------
function gfxTier(rn,i){   // the size of the picture changes only when the next one is drawn (gfxRender): a new size wipes the canvas, and right after drawing that would be a black flash
  const T=GFX.T=GFX_TIERS[GFX.tier=clamp(i,GFX.floor,GFX_TIERS.length-1)]; const d=Math.min(window.devicePixelRatio||1,T.dpr), k=GFX.key; GFX.ratio=d; if(k&&k.shadow.mapSize.x!==T.shadow){ k.shadow.mapSize.set(T.shadow,T.shadow); if(k.shadow.map){ k.shadow.map.dispose(); k.shadow.map=null; } }
  if(typeof CROWD!=='undefined') CROWD.bias=T.bias; GFX.rtKey=null; PACE.skip=4; PACE.n=PACE.ms=PACE.js=0;
}
// What the player chose. A level he picked himself stays, whatever the frame rate does; the note about a crash (see below) no longer counts once he picks again.
function gfxChoose(rn,want,fps,byHand){
  GFX.want=want; GFX.fps=fps; if(byHand&&want>=0){ GFX.floor=0; GUARD.d.floor=0; GUARD.d.n=0; guardSave(); } PACE.fell=0; PACE.g.length=0; PACE.ask=3; PACE.why=''; PACE.trial=PACE.plan=null; PACE.sure=-1e9; PACE.rest=9e4; PACE.s=1; PACE.bad=PACE.again=0; gfxTier(rn,want<0?0:want); if(want<0&&PACE.base>0) paceBegin(rn,PACE.base);
}
// How long the phone works on a picture. The time between two pictures does not say it: iOS gives a page 30 pictures a second when it saves power or runs hot, however little there is to draw, and a game
// that answers by drawing less only gets uglier. So now and then the chip is told to finish the picture at once and the wait is timed. raw: the usual time between two calls of the browser, screen: the shortest
// one seen, js: our own work, g: the last three waits, why: what holds the frame rate down ('chip', 'code', 'system' or nothing), trial: a much lighter picture for a moment, to see whether that helps at all
// s: the scale of the game picture, base: how long the chip would need for one on the highest level at full scale, view: other cameras. Close to the people a picture costs up to twice as much, so every kind of camera is timed by itself (ms, as base) and drawn a little coarser if it would not be ready in time
const PACE={at:0,shown:0,times:[],screen:16.7,n:0,ms:0,js:0,jsAt:0,g:[],ask:3,next:0,skip:0,up:0,fell:0,why:'',trial:null,sure:-1e9,rest:9e4,s:1,base:0,bad:0,again:0,plan:null,view:{k:'',n:0,ms:{},at:{}}};
const PACE_FIX=.17, paceCost=s=>PACE_FIX+(1-PACE_FIX)*s*s, paceScale=(room,ms)=>ms>0?Math.sqrt(clamp((room/ms-PACE_FIX)/(1-PACE_FIX),.04,1)):1;   // PACE_FIX: the share of shadows, mirror and stands, which stay as they are
function paceGoal(){ return Math.max(PACE.screen<12&&PACE.slow120?16.7:PACE.screen,GFX.fps?1000/GFX.fps:0); }
function paceTurn(now,mid){   // is this call one of those we draw in? mid: not the browser's but one of our own, in between (hz.js)
  const P=PACE, d=now-P.at; if(!mid) P.at=now; if(!mid&&d>3&&d<60){ P.times.push(d); if(P.times.length>=40){ P.times.sort((a,b)=>a-b); const q=P.times[8]; P.times.length=0; const s=[8.34,11.1,16.7,33.4].find(x=>Math.abs(q/x-1)<.12); if(s&&(s<30||HZ.on)) P.screen=hzBeat(s); } }
  const want=paceGoal(); if(want<P.screen*1.3){ P.shown=now; return true; } if(now-P.shown<want-P.screen*.5) return false; P.shown=now; return true;
}
function gfxWait(rn){ const gl=rn.getContext(); rn.setRenderTarget(null); gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,PACE.px||(PACE.px=new Uint8Array(4))); }
function gfxView(){ return !game.ball||game.mode==='menu'?'menu':RP.on>=2&&RP.takes[RP.k]?'r'+RP.takes[RP.k].kind:CUT.on?CUT.S&&CUT.S.hall?'hall':CUT.S&&CUT.S.who?'man':'side':INTRO.t<INTRO.T?INTRO.t<INTRO.mid?'open1':'open2':''; }   // which camera: '' is the game's own
function gfxTimed(rn,on,draw){   // draws, and sometimes waits for the chip and takes the time
  const P=PACE, V=P.view, t=performance.now(), k=gfxView(), auto=GFX.want<0, c=GFX_TIERS[GFX.tier].cost; if(k!==V.k){ V.k=k; V.n=0; P.n=P.ms=P.js=0; P.skip=2; } V.n++;
  if(k){ const ms=V.ms[k]||P.base*1.7, goal=k==='menu'?Math.max(paceGoal(),HZ.beat):paceGoal(); GFX.scale=ms?clamp(paceScale(goal*.80-P.jsAt*.3,ms*c),auto?.6:.75,1):1;
    if(k==='menu'?V.n!==40:V.n!==2||t-V.at[k]<2e4){ draw(); return; } gfxWait(rn); draw(); const b=performance.now(); gfxWait(rn); V.at[k]=performance.now(); V.ms[k]=(V.at[k]-b)/(c*paceCost(GFX.scale)); P.skip=2; return; }
  const calm=P.bad>1||flowQuiet(); if(P.plan&&calm&&P.skip<=0){ const [i,s]=P.plan; P.plan=null; if(i!==GFX.tier) gfxTier(rn,i); P.s=s; P.g.length=0; P.ask=3; P.up=0; P.skip=2; }
  GFX.scale=auto?P.s:1; if(!on||P.skip>0||!calm||P.plan||!(P.ask>0||auto&&(GFX.tier>GFX.floor||P.s<1||HZ.on)&&t>P.next)){ draw(); return; }   // on the highest level and in time there is nothing to find out
  gfxWait(rn); draw(); const b=performance.now(); gfxWait(rn); const e=performance.now(); P.g.push(e-b); if(P.g.length>3) P.g.shift(); if(P.ask>0) P.ask--; P.next=e+5000; P.skip=2;
}
function paceBegin(rn,base){   // base: how long the chip needs for a picture on the highest level at full scale, as the rehearsal has found out (flow.js). The game begins on the level that fits, not on the highest one to come down from it in the middle of the first attack
  const P=PACE, C=GFX_TIERS, last=C.length-1, room=paceGoal()*.74-Math.max(2,P.jsAt)*.3, fine=i=>Math.min(window.devicePixelRatio||1,C[i].dpr), fit=i=>paceScale(room,base*C[i].cost); P.base=base; if(GFX.want>=0) return; let i=GFX.floor; while(i<last&&fit(i)*fine(i)<fine(i+1)) i++; if(P.screen<12&&!P.slow120&&!HZ.on&&!GFX.fps&&fine(i)*clamp(fit(i),.7,1)<2.1){ P.slow120=true; paceBegin(rn,base); return; }   // 120 pictures a second only if they can be good ones
  if(i!==GFX.tier) gfxTier(rn,i); P.s=clamp(fit(i),.7,1); P.g.length=0; P.g.push(base*C[i].cost*paceCost(P.s)); P.ask=0; P.next=performance.now()+8000;
}
function paceMid(){ const g=[...PACE.g].sort((a,b)=>a-b); return g.length?g[g.length>>1]:0; }
function gfxTick(rn,dt,js){   // after every picture of the game: dt seconds since the last one, js milliseconds of our own work on it
  const P=PACE, ms=dt*1000; if(ms<=0||ms>250){ P.n=P.ms=P.js=0; return; } if(P.skip>0){ P.skip--; return; } P.n++; P.ms+=ms; P.js+=js; if(P.ms<750) return;
  const avg=P.ms/P.n, own=P.js/P.n, goal=paceGoal(), late=avg>goal*1.12, now0=performance.now(); P.n=P.ms=P.js=0; GFX.ms=avg; if(P.view.k) return; P.jsAt=own; P.bad=avg>goal*1.3?P.bad+1:0; if(P.ask>0||P.plan) return; const g=paceMid();   // the other cameras look after themselves. bad: so slow, and for so long, that one more late picture does not matter
  if(late&&!P.asked&&now0>P.again){ P.asked=true; P.ask=3; P.g.length=0; P.again=now0+(P.why==='system'?12e3:2500); return; } P.asked=false; if(!g) return;
  const C=GFX_TIERS, last=C.length-1, auto=GFX.want<0, now=C[GFX.tier], fine=i=>Math.min(window.devicePixelRatio||1,C[i].dpr); P.base=g/(now.cost*paceCost(GFX.scale)); const at=g+own*.3, fit=(i,k)=>paceScale(goal*k-own*.3,P.base*C[i].cost);   // at: the chip's time for a picture as it is now, fit: the scale at which level i takes the share k of the time there is
  const set=(i,s)=>{ P.plan=[i,s]; };   // done when nobody would notice (gfxTimed)
  if(P.trial){ const t=P.trial; P.trial=null; if(avg>t.ms*.88){ P.sure=performance.now(); P.rest*=2; P.why=t.why; set(t.tier,t.s); return; } P.fell++; }   // much less to draw and still no faster: it was not the drawing
  P.why=!late&&!(HZ.on&&HZ.n>1&&at>goal*.92)?'':at>goal*(avg>31&&avg<36?.93:.80)?'chip':own>goal*.80?'code':'system'; if(!auto) return;
  if(P.screen<12&&!HZ.on&&!GFX.fps&&late&&now.dpr*P.s<2.1&&!P.slow120){ P.slow120=true; set(0,1); return; }   // 120 pictures a second only while they can be good ones
  if(P.why==='chip'&&(GFX.tier<last||P.s>.72)){ let i=GFX.tier; while(i<last&&fit(i,.74)*fine(i)<fine(i+1)) i++; P.fell++; set(i,clamp(fit(i,.74),.7,1)); return; }   // a little coarser on the same level, or the next level that fits
  if(late&&!(P.why==='system'&&avg>31&&avg<36)&&GFX.tier<last-1&&P.bad>1&&performance.now()-P.sure>P.rest){ P.trial={tier:GFX.tier,s:P.s,ms:avg,why:P.why}; gfxTier(rn,GFX.tier+2); return; }
  let i=GFX.tier, s=fit(i,.68); if(s>=1&&i>GFX.floor){ const q=fit(i-1,.68); if(q*fine(i-1)>=fine(i)){ i--; s=q; } }   // and finer again when there is time for it
  if(s*fine(i)>P.s*fine(GFX.tier)*1.06||i<GFX.tier&&s>=1){ if(++P.up>=Math.min(40,5*2**Math.max(0,P.fell-1))) set(i,s); } else P.up=0;
}
function gfxInfo(){
  const P=PACE, f=GFX.ms?Math.round(1000/GFX.ms):0, g=paceMid(), z=hzInfo(); if(!f) return z||'开始比赛后，这里会显示实际帧率';
  return (z&&(!!HZ.d.on!==HZ.on||HZ.d.fell)?z:'')+'现在：'+GFX.T.name+'画质，每秒 '+f+' 帧（'+(GFX.want<0&&P.s<.98?'清晰度 '+Math.round(P.s*100)+'%，':'')+'画面 '+Math.max(1,Math.round(g))+' 毫秒，计算 '+Math.max(1,Math.round(P.jsAt))+' 毫秒）'+(P.why==='system'?'。系统现在每秒只给网页 '+f+' 帧，和画质无关，常见原因是低电量模式或手机发热':P.why==='chip'&&GFX.want>=0?'。这一档画面太重，选低一档会更流畅':'')+(flowInfo()?'。'+flowInfo():'')+(z&&!(!!HZ.d.on!==HZ.on||HZ.d.fell)?'。'+z:'');   // what he has to do for the switch comes first: the end of a long line may be cut off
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
