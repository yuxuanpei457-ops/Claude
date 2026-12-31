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
// hard: the chip compares the depths of the shadow map by itself (gfxShadowKind); tier, T: the level in use; scale: how much of that level's fineness the picture is drawn with (1: all of it); want: the level the player asked for (-1: the game decides); fps: pictures a second he asked for (0: as many as there can be); moving: textures that change during the game
const GFX={leds:[],clear:null,ratio:0,scale:1,near:.1,far:[],mid:[],moving:[],tier:0,T:GFX_TIERS[0],want:-1,fps:0,show:true,floor:0,rt:{},w:0,h:0,U:null,key:null,post:null,hard:false};
// far: what is always as soft as the stands, though the floor mirrors it; mid: boards round the court, soft only behind a face close by
const L_BOTH=0, L_STANDS=1, L_MAIN=2, L_CAST=3;   // layers: seen in the floor too / the soft background / only in the main picture / what throws a shadow

// ---------- film curve ----------
// a small toe for deep blacks, straight in the middle so skin and jerseys keep their colour, a long shoulder: white cloth and the shine on a shoulder keep their shape under all these lamps
THREE.ShaderChunk.tonemapping_pars_fragment=THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }',`vec3 CustomToneMapping( vec3 c ) {
  c*=toneMappingExposure; c=c*c*1.02/(c+.020); vec3 s=1.-.25/c; c=vec3(c.r<.5?c.r:s.r,c.g<.5?c.g:s.g,c.b<.5?c.b:s.b); float l=dot(c,vec3(.2126,.7152,.0722)), k=clamp(l*2.7777778,0.,1.);   // above a half: 1 - 1/(4c)
  c=c*1.12-.12*l; c*=.84+c*(.48-.32*c); return clamp(c*(vec3(.88,.97,1.12)+vec3(.13,.03,-.135)*(k*k*(3.-2.*k))),0.,1.); }`);   // a little more colour, a little more contrast, cool shadows and warm lights, in as few steps as they can be worked out: nearly every point of the picture pays for them

// Where something keeps the main light off a side that faces it (a raised arm over the chest, the chin over the neck, the jersey over the shorts), that thing also hides part of the hall: the other light gets weaker there too.
THREE.ShaderChunk.lights_pars_begin='float gfxKey=1.;\n'+THREE.ShaderChunk.lights_pars_begin;
// Soft shadows look at sixteen places of the shadow map for every point of the picture. Nearly everywhere all of them agree: six are asked first, corners and middle, and only where those differ, at the edge of a shadow, the rest.
THREE.ShaderChunk.shadowmap_pars_fragment=THREE.ShaderChunk.shadowmap_pars_fragment.replace('unpackRGBAToDepth( texture2D( depths, uv ) )','dot(texture2D(depths,uv).ba,vec2(3.89099121e-3,.99609375))'/* the upper two of the four bytes are exact to half a millimetre */).replace(/shadow = \(\s*(texture2DCompare\( shadowMap, uv, shadowCoord\.z \)[\s\S]*?\* \( 1\.0 \/ 9\.0 \);)/,`
        float sA=texture2DCompare(shadowMap,uv-texelSize,shadowCoord.z), sB=texture2DCompare(shadowMap,uv+vec2(2.*dx,-dy),shadowCoord.z), sC=texture2DCompare(shadowMap,uv+vec2(-dx,2.*dy),shadowCoord.z), sD=texture2DCompare(shadowMap,uv+2.*texelSize,shadowCoord.z), sE=texture2DCompare(shadowMap,uv,shadowCoord.z), sF=texture2DCompare(shadowMap,uv+texelSize,shadowCoord.z), sN=sA+sB+sC+sD+sE+sF;
        if(sN<.5||sN>5.5) shadow=step(3.,sN);
        else shadow=(sE+sF+texture2DCompare(shadowMap,uv+vec2(dx,0.),shadowCoord.z)+texture2DCompare(shadowMap,uv+vec2(0.,dy),shadowCoord.z)
          +mix(texture2DCompare(shadowMap,uv+vec2(-dx,0.),shadowCoord.z),texture2DCompare(shadowMap,uv+vec2(2.*dx,0.),shadowCoord.z),f.x)+mix(texture2DCompare(shadowMap,uv+vec2(-dx,dy),shadowCoord.z),texture2DCompare(shadowMap,uv+vec2(2.*dx,dy),shadowCoord.z),f.x)
          +mix(texture2DCompare(shadowMap,uv+vec2(0.,-dy),shadowCoord.z),texture2DCompare(shadowMap,uv+vec2(0.,2.*dy),shadowCoord.z),f.y)+mix(texture2DCompare(shadowMap,uv+vec2(dx,-dy),shadowCoord.z),texture2DCompare(shadowMap,uv+vec2(dx,2.*dy),shadowCoord.z),f.y)
          +mix(mix(sA,sB,f.x),mix(sC,sD,f.x),f.y))/9.;`);
// A chip can do that by itself: given a depth, it compares it with the four places round a point of the map and hands back the four answers mixed. Four such looks, each set between two places so that the mix comes out with the weights of the
// sixteen above (1-f, 1, 1, f along either side), give the same soft edge for a quarter of the work. The map is then a plain depth picture of sixteen bits, a third of the memory. Some telephones have answered with one place instead of the mix
// of four, so the chip is asked first (gfxShadowTest), and if anything is not as it should be, everything stays as above. GFX.hard says which of the two it is
const SHADOW_LOOK=`
  float getShadow(highp sampler2DShadow m,vec2 n,float bias,float r,vec4 c){ if(c.x<0.||c.x>1.||c.y<0.||c.y>1.) return 1.; vec2 p=c.xy*n-.5, i=floor(p), f=p-i, a=2.-f, b=1.+f, u=(i-.5+1./a)/n, v=(i+2.5-1./b)/n; float z=c.z+bias;
    return (a.y*(a.x*texture(m,vec3(u,z))+b.x*texture(m,vec3(v.x,u.y,z)))+b.y*(a.x*texture(m,vec3(u.x,v.y,z))+b.x*texture(m,vec3(v,z))))/9.; }`;
function gfxShadowMap(rn,n){   // a map that is nothing but depth: three.js makes the pair of pictures, the coloured one is taken out again. What the materials are handed as the map (texture) is the depth
  const gl=rn.getContext(), d=new THREE.DepthTexture(n,n,THREE.UnsignedShortType,undefined,undefined,undefined,THREE.LinearFilter,THREE.LinearFilter), t=new THREE.WebGLRenderTarget(n,n,{minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,format:THREE.RGBAFormat,depthTexture:d}), old=rn.getRenderTarget(); t.texture.generateMipmaps=false;
  rn.setRenderTarget(t); const c=rn.properties.get(t.texture); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,null,0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.deleteTexture(c.__webglTexture); c.__webglTexture=undefined;
  rn.state.bindTexture(gl.TEXTURE_2D,rn.properties.get(d).__webglTexture); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL); t.texture=d; rn.setRenderTarget(old); return t;
}
function gfxShadowTest(rn){   // a wall over the left half of a map of eight by eight. Five questions: in front of the wall, behind it, beside it, and at two places where its edge runs between two places that one look mixes
  const gl=rn.getContext(); while(gl.getError()); const t=gfxShadowMap(rn,8), o=new THREE.WebGLRenderTarget(5,1,{minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,depthBuffer:false}), c=new THREE.OrthographicCamera(-1,1,1,-1,0,1), s=new THREE.Scene(), g=new THREE.PlaneGeometry(1,2), w=new THREE.MeshBasicMaterial({fog:false}), a=new THREE.Mesh(g,w), b=new Uint8Array(20);
  const m=new THREE.ShaderMaterial({uniforms:{m:{value:t.texture}},depthTest:false,depthWrite:false,toneMapped:false,vertexShader:'void main(){ gl_Position=vec4(position.x*2.,position.y,0.,1.); }',fragmentShader:`uniform highp sampler2DShadow m; ${SHADOW_LOOK} void main(){ float x=gl_FragCoord.x; gl_FragColor=vec4(getShadow(m,vec2(8.),0.,0.,vec4(x<2.?.25:x<3.?.75:x<4.?.6:.3875,.4,x<1.?.25:.75,1.))); }`});
  a.position.set(-.5,0,-.5); a.frustumCulled=false; s.add(a); rn.setRenderTarget(t); rn.render(s,c); a.material=m; rn.setRenderTarget(o); rn.render(s,c); rn.readRenderTargetPixels(o,0,0,5,1,b); rn.setRenderTarget(null);
  for(const q of [t,o,g,w,m]) q.dispose(); return !gl.getError()&&[255,0,255,195.5,51].every((v,i)=>Math.abs(b[i*4]-v)<12);
}
function gfxShadowKind(rn){   // before anything is drawn: the programs are made for one kind of map or for the other
  if(!rn.capabilities.isWebGL2) return; try{ GFX.hard=gfxShadowTest(rn); }catch(e){ GFX.hard=false; } if(!GFX.hard){ rn.setRenderTarget(null); return; }
  THREE.ShaderChunk.shadowmap_pars_fragment=`#ifdef USE_SHADOWMAP
  #if NUM_DIR_LIGHT_SHADOWS > 0
  uniform highp sampler2DShadow directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ]; varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
  struct DirectionalLightShadow { float shadowBias; float shadowNormalBias; float shadowRadius; vec2 shadowMapSize; }; uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
  #endif${SHADOW_LOOK}
#endif`; THREE.ShaderLib.depth.fragmentShader='void main(){ gl_FragColor=vec4(1.); }';   // the depth itself is all that is kept of what is drawn into the map
}
THREE.ShaderChunk.lights_fragment_begin=THREE.ShaderChunk.lights_fragment_begin.replace(/directLight\.color \*= all\( bvec2\( directLight\.visible, receiveShadow \) \) \? (getShadow\( directionalShadowMap[^;]*?\)) : 1\.0;/,'gfxKey=1.; if(directLight.visible&&receiveShadow){ if(dot(geometry.normal,directLight.direction)>GFX_BACK) gfxKey=max($1,directionalLightShadow.shadowRadius); else gfxKey=0.; } directLight.color *= gfxKey;').replace('irradiance += getLightProbeIrradiance( lightProbe, geometry );','')/* there is no light probe in this game: sixty-five instructions a point that add up to zero */.replace('IncidentLight directLight;','IncidentLight directLight;\n#ifndef GFX_BACK\n#define GFX_BACK 0.\n#endif\n');   // a side that faces away from the lamp stands in its own shadow; under the skin and through hair light creeps a little further round (human.js). shadowRadius, which these soft shadows have no use for, says how much light a shadow lets through: none, but in a close shot a little (gfxFill)
THREE.ShaderChunk.lights_physical_pars_fragment=THREE.ShaderChunk.lights_physical_pars_fragment.replace('float dotNL = saturate( dot( geometry.normal, directLight.direction ) );','float dotNL = saturate( dot( geometry.normal, directLight.direction ) );\n#ifndef CLEARCOAT\n if(dotNL<=0.) return;\n#endif\n');
THREE.ShaderChunk.lights_fragment_end+=`
#if defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 )
  { float gk=mix(1.,mix(.50+1.4*directionalLightShadows[0].shadowRadius,1.,gfxKey),smoothstep(-.10,.75,dot(geometryNormal,directionalLights[0].direction))); reflectedLight.directDiffuse*=gk; reflectedLight.indirectDiffuse*=gk; reflectedLight.indirectSpecular*=gk; reflectedLight.directSpecular*=gk; }
#endif
`;

// ---------- the show before the game ----------
// What the floor and the lamps need to know of it; look.js runs it. uHouse: the level with the house lights out, and how many of the six rows of lamps are back on. They come on one after another along the hall.
const SHOW_N=10, SHOWUP={uOn:{value:0},uHouse:{value:new THREE.Vector2(1,9)},uHalf:{value:new THREE.Vector4()},uLogo:{value:new THREE.Vector4()},tLogo:{value:null},uSpot:{value:Array.from({length:SHOW_N},()=>new THREE.Vector4())},uSpotC:{value:Array.from({length:SHOW_N},()=>new THREE.Vector3())}};
const HOUSE_GLSL='uniform vec2 uHouse; float house(float z){ float k=5.-floor(clamp((z+11.)/8.4,0.,5.99)); return mix(uHouse.x,1.,smoothstep(k,k+.45,uHouse.y)); } float houseF(float z){ float r=(z+11.)/8.4-.5, i=floor(r); vec2 k=5.-clamp(vec2(i,i+1.),0.,5.), o=smoothstep(k,k+.45,uHouse.yy); return mix(uHouse.x,1.,mix(o.x,o.y,smoothstep(.05,.95,r-i))); }';   // house: a lamp, houseF: the floor under it, where the light of one row fades into that of the next
const SHOWUP_GLSL=`${HOUSE_GLSL} uniform float uOn; uniform vec4 uHalf,uLogo,uSpot[${SHOW_N}]; uniform vec3 uSpotC[${SHOW_N}]; uniform sampler2D tLogo;
      vec3 showFloor(vec3 c,vec3 al,vec3 em,vec2 p,float outer){   // uHalf: middle, strength on the red and on the blue side, time. uLogo: angle, half its size, strength, distance from the middle
        vec3 L=vec3(0.); float s=p.y-uHalf.x, side=smoothstep(-.12,.12,s), a=atan(p.x,s), ray=.62+.38*sin(a*14.+uHalf.w*1.7)*smoothstep(1.,5.,length(vec2(p.x,s)));
        L+=(vec3(1.7,.05,.07)*side*uHalf.y+vec3(.10,.62,6.4)*(1.-side)*uHalf.z)*ray*(1.-.8*outer);
        if(uLogo.z>.001){ float g=s>0.?1.:-1.; vec2 o=vec2(p.x,s-g*uLogo.w)/uLogo.y; float k=cos(uLogo.x*g), n=sin(uLogo.x*g); o=vec2(k*o.x-n*o.y,n*o.x+k*o.y); vec2 e=vec2(-o.y,-o.x)*.5+.5; if(max(abs(o.x),abs(o.y))<.98){ vec4 t=texture2D(tLogo,vec2(e.x*.5+(g>0.?0.:.5),e.y)); L+=t.rgb*t.rgb*t.a*uLogo.z*3.2; } }
        for(int i=0;i<${SHOW_N};i++){ vec4 q=uSpot[i]; float d=distance(p,q.xy)/q.z; L+=uSpotC[i]*q.w*(smoothstep(1.,.72,d)+.10*exp(-d*d*.5)); }
        return (c-em)*houseF(p.y)+em*1.5+al*L; }`;

// ---------- lights ----------
function gfxLights(scene){
  const col=(r,g,b)=>new THREE.Color(r,g,b), dir=(c,i,p,t)=>{ const l=new THREE.DirectionalLight(c,i); l.position.set(...p); l.target.position.set(...t); scene.add(l.target); scene.add(l); l.layers.enableAll(); return l; };
  const hemi=new THREE.HemisphereLight(col(.80,.88,1),col(.54,.42,.32),.14); hemi.layers.enableAll(); scene.add(hemi);
  const key=dir(col(1,.972,.935),2.45,[5,16,19],[0,0,7]); key.castShadow=true; const c=key.shadow.camera; c.left=-11; c.right=11; c.top=11; c.bottom=-11; c.near=4; c.far=40; key.shadow.bias=-.0004; key.shadow.normalBias=.012; key.shadow.radius=0;
  GFX.fill=dir(col(.90,.94,1),.85,[13,7,-6],[0,1,7]); GFX.rim=dir(col(.90,.95,1),2.6,[-13,12,-3],[0,1,9]);   // from the camera side; from behind, for the edges
  key.userData.floor=.90; GFX.fill.userData.floor=1.35; GFX.rim.userData.floor=.62;   // the men are lit with more contrast than the floor under them: strong from above and behind, little from the front, so that they stand out from the seats. The floor takes this share of each
  GFX.key=key; GFX.hemi=hemi; return key;
}
// One side of a body bright, the other in shade: that is what gives a shoulder or a calf its volume from the stands. So people get less of the light that comes from everywhere than the hall does.
const FORM={k:.50,n:0,seen:new WeakSet()};
function gfxForm(scene){   // people are added and exchanged during loading; now and then is enough
  if(FORM.n-->0&&FORM.rigs===SOFT.rigs.size) return; FORM.n=60; FORM.rigs=SOFT.rigs.size; scene.traverse(o=>{ if(o.isSkinnedMesh) for(const m of [].concat(o.material)) if(m.isMeshStandardMaterial&&!FORM.seen.has(m)){ FORM.seen.add(m); m.envMapIntensity*=FORM.k; } });
}
// The second light stands on the camera's side, across from the main one, so that a jersey turned away from that keeps its colour and its number. A close shot is lit for the man in it, as every crew does it: one lamp behind him on each side, which draw
// a bright edge along his hair, shoulders and arms, and a softer one that shapes his face. Which of the lamps does what depends on where the main light, the only one that throws shadows, stands: behind him it makes one of the edges itself, and the second light comes to the front; else the second light makes that edge.
// A big hall has air in it: what is far away gets paler and cooler, not darker. That sets the seats back behind the players, whose jerseys have the same colours. a: how much of it; from close by the blur does the same work. Screens and bands of light (GFX.leds) shine through it: in the picture of the stands they carry no alpha, so they keep their full colour
function gfxAir(a){ const U=GFX.back&&GFX.back.material.uniforms; if(!U) return; const h=SHOWN.on?clamp(GFX.U.uLamp.value/SHOWN.base.lamp,0,1):1; a*=h; const s=1-.20*a, w=1-.11*a; U.air.value.set(.052*a,.059*a,.074*a); U.k.value.set(s*w-1,(1-s)*w); }   // h: with the lamps out there is nothing to light it up
const FILL={at:new THREE.Vector3(13,7,-6),to:new THREE.Vector3(0,1,7),rim:new THREE.Vector3(-13,12,-3),rto:new THREE.Vector3(0,1,9),v:new THREE.Vector3(),edge:3.3,kick:2.2,face:1.25,key:.78,lift:.24};   // for close shots: how strong the lamps behind him are, the one in front of him, how much of the main light is left when that comes from the front. lift: how much light the shadow of another man lets through then
function gfxFill(cam,x,z){
  const l=GFX.fill, r=GFX.rim, q=GFX.key, w=2*Math.hypot(cam.position.x-x,cam.position.y-1,cam.position.z-z)*Math.tan(cam.fov*Math.PI/360)*cam.aspect, k=SHOWUP.uOn.value>.5&&!BREAK.on?0:1-smooth(clamp((w-(SHOWN.rp?RPL.wide:6))/7,0,1));
  l.position.copy(FILL.at); l.target.position.copy(FILL.to); r.position.copy(FILL.rim); r.target.position.copy(FILL.rto); q.shadow.radius=FILL.lift*k; gfxAir(1-.6*k);
  if(k>0){ const m=cam.matrixWorld.elements, n=Math.hypot(m[8],m[10])||1, bx=m[8]/n, bz=m[10]/n, kx=q.position.x-q.target.position.x, kz=q.position.z-q.target.position.z, h=Math.hypot(kx,kz)||1, on=-(bx*kx+bz*kz)/h, side=bz*kx-bx*kz>0?1:-1, back=smooth((on+.30)/.5), put=(o,a,y)=>{ const c=Math.cos(a), s=Math.sin(a); o.position.lerp(FILL.v.set(x+(bx*c+bz*s)*10,1.3+y,z+(bz*c-bx*s)*10),k); o.target.position.lerp(FILL.v.set(x,1.3,z),k); };   // a: how far round him, seen from the lens
    const e=SHOWN.rp?RPL.edge:1; put(r,-side*2.4,6); r.intensity+=(FILL.edge*e-r.intensity)*k; const f=on>-.30; put(l,f?-side*.75:side*2.4,f?4:6); l.intensity+=((f?.45+(FILL.face-.45)*back:.45+(FILL.kick*e-.45)*smooth((-.30-on)/.30))-l.intensity)*k; q.intensity*=1-(1-FILL.key)*(1-back)*k; }
  if(COVER.on) coverLamps(cam,x,z); for(const o of [l,r]){ o.target.updateMatrixWorld(); o.updateMatrixWorld(); }
}
const _gl={r:null,u:null,f:null,m:null};
function gfxShadowFollow(x,z,size=22){   // the sharp part of the shadow map stays where the game is; whole texels only, so edges do not crawl. size: how much of the floor it covers, in metres
  const l=GFX.key, c=l.shadow.camera; if(c.right!==size/2){ c.right=c.top=size/2; c.left=c.bottom=-size/2; c.updateProjectionMatrix(); } if(!_gl.r){ _gl.f=new THREE.Vector3(-5,-16,-12).normalize(); _gl.r=new THREE.Vector3().crossVectors(_gl.f,new THREE.Vector3(0,1,0)).normalize(); _gl.u=new THREE.Vector3().crossVectors(_gl.r,_gl.f); }
  const s=size/l.shadow.mapSize.x*8, a=Math.round((x*_gl.r.x+z*_gl.r.z)/s)*s, b=Math.round((x*_gl.u.x+z*_gl.u.z)/s)*s, d=-(x*_gl.f.x+z*_gl.f.z), t=l.target.position;
  t.copy(_gl.r).multiplyScalar(a).addScaledVector(_gl.u,b).addScaledVector(_gl.f,-d); l.position.copy(t).addScaledVector(_gl.f,-21); l.target.updateMatrixWorld();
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
  const m=new THREE.ShaderMaterial({uniforms:{uDir:{value:SOFT.dir},uBox:{value:SOFT.box}},depthTest:false,depthWrite:false,transparent:true,toneMapped:false,side:THREE.DoubleSide,blending:THREE.CustomBlending,blendEquation:THREE.MaxEquation,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,blendEquationAlpha:THREE.AddEquation,blendSrcAlpha:THREE.OneMinusDstAlphaFactor,blendDstAlpha:THREE.OneFactor,
    vertexShader:`attribute vec4 a,b; uniform vec2 uDir[3]; uniform vec4 uBox; varying vec3 vA,vB,vK; varying vec2 vR,vS,vQ;
    void main(){ int k=int(position.z+.5); vec3 A=a.xyz,B=b.xyz; float m; vK=vec3(k==0?1.:0.,k==1?1.:0.,k==2?1.:0.); vR=vec2(a.w,b.w); vS=vec2(.014)+vec2(A.y,B.y)*.085;
      if(k<3){ vec2 d=uDir[k]; A.xz+=d*A.y; B.xz+=d*B.y; A.y=B.y=0.; m=max(a.w+1.5*vS.x,b.w+1.5*vS.y); } else m=.10+min(.75,1.9*max(A.y,B.y));
      vec2 u=B.xz-A.xz; float l=length(u); u=l>1e-4?u/l:vec2(1.,0.); vQ=mix(A.xz-u*m,B.xz+u*m,position.x*.5+.5)+vec2(-u.y,u.x)*position.y*m; vA=A; vB=B; vec2 n=(vQ-uBox.xy)*uBox.zw*2.-1.; gl_Position=vec4(n,0.,1.); }`,
    fragmentShader:`varying vec3 vA,vB,vK; varying vec2 vR,vS,vQ;
    void main(){ vec3 F=vec3(vQ.x,0.,vQ.y),u=vB-vA; float t=clamp(dot(F-vA,u)/max(dot(u,u),1e-6),0.,1.); vec3 P=mix(vA,vB,t); float d=length(F.xz-P.xz),r=mix(vR.x,vR.y,t);
      if(vK.x+vK.y+vK.z>.5){ float s=mix(vS.x,vS.y,t)*1.5, i=smoothstep(-s,s,r+d)+smoothstep(-s,s,r-d)-1.; gl_FragColor=vec4(vK*max(i,0.),0.); }
      else { float y=max(P.y,.034),m=.10+min(.75,1.9*max(vA.y,vB.y)); gl_FragColor=vec4(0.,0.,0.,.86*r*y/(d*d+y*y)*smoothstep(m,m*.45,d)*clamp(2.19-4.76*P.y,.62,2.)); } }`});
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
const gfxDisc=n=>{ let l=''; const near=n===40?1:n===16?.35:0; for(let i=0;i<n;i++){ const a=i*2.39996, r=n>1?Math.sqrt((i+.5)/n):0; l+=` s=texture2D(t,vUv+vec2(${(Math.cos(a)*r).toFixed(5)},${(Math.sin(a)*r).toFixed(5)})*d); g=${near?`(abs(s.a-.13)>.12?1.:clamp(s.a*20.+${(.4-4*r*near).toFixed(3)},.002,1.))*`:''}(1.+dot(s.rgb,s.rgb)); c+=s*g; w+=g;`; } return `varying vec2 vUv; uniform sampler2D t; uniform vec2 d; void main(){ vec4 c=vec4(0.),s; float w=0.,g;${l} gl_FragColor=c/w; }`; };
// The stands out of focus (s: how far, in points of their picture). Up to GFX_SOFT4.max the picture is not blurred in a pass of its own: where it is put behind the game (GFX.back) it is looked up at four places GFX_SOFT4(s) apart, a square turned by 18 degrees, which looks the same and flickers no more (tests/softcal.js, softflick.js). Farther out of focus, in close-ups and cuts, the blur is made at half size, a quarter of the work, and its width is taken smaller by what the half size blurs by itself (half)
const GFX_SOFT4=s=>.5*s+.17; GFX_SOFT4.max=1.3; GFX_SOFT4.half=1;
function gfxQuad(rn,tex,target,dx,dy,n){
  const Q=_gfxQ; if(!Q.s){ Q.s=new THREE.Scene(); Q.c=new THREE.OrthographicCamera(-1,1,1,-1,0,1); Q.q=new THREE.Mesh(new THREE.PlaneGeometry(2,2)); Q.q.frustumCulled=false; Q.s.add(Q.q); }
  const m=Q.q.material=Q.M[n]||(Q.M[n]=new THREE.ShaderMaterial({uniforms:{t:{value:null},d:{value:new THREE.Vector2()}},vertexShader:'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',fragmentShader:gfxDisc(n),depthTest:false,depthWrite:false,toneMapped:false}));
  m.uniforms.t.value=tex; m.uniforms.d.value.set(dx,dy); rn.setRenderTarget(target); rn.render(Q.s,Q.c);
}
function gfxTargets(rn){
  const T=GFX.T, v=rn.getDrawingBufferSize(new THREE.Vector2()), key=[v.x,v.y,GFX.tier].join(); if(key===GFX.rtKey) return; GFX.rtKey=key; for(const k in GFX.rt) GFX.rt[k].dispose(); GFX.rt={};
  const mk=(w,h,ms,depth)=>{ w=Math.max(8,Math.round(w)); h=Math.max(8,Math.round(h)); const o={minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,format:THREE.RGBAFormat,depthBuffer:depth,stencilBuffer:false}, r=ms&&rn.capabilities.isWebGL2?new THREE.WebGLMultisampleRenderTarget(w,h,o):new THREE.WebGLRenderTarget(w,h,o); r.texture.generateMipmaps=false; r.texture.encoding=depth?THREE.sRGBEncoding:THREE.LinearEncoding; if(depth) gfxDepth(rn,r); return r; };
  GFX.rt.none=mk(8,8,false,false); if(T.bg){ GFX.rt.g=mk(v.x*T.bg,v.y*T.bg,true,true); GFX.rt.gb=mk(v.x*T.bg/2,v.y*T.bg/2,false,false); GFX.rt.gm=mk(v.x*T.bg/2,v.y*T.bg/2,false,false); GFX.rt.fa=mk(256,128,false,false); GFX.rt.fb=mk(256,128,false,false); }   // fa, fb: the stands as the floor shows them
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
function gfxAgain(rn){   // a telephone may take the chip's memory away while another app is in front. three.js then sends everything once more, but does not know what was done to its pictures by hand: the two with samples would come back without depth
  const P=LOOK.post, k=GFX.key.shadow; GFX.rt={}; GFX.rtKey=null; if(P){ P.key=''; for(const n of ['main','a','a2','b','b2']) P[n]=null; }   // (the far leg over the near one, teeth over lips), and the map of the shadows as one of colours. So these are made anew
  k.map=GFX.hard?gfxShadowMap(rn,k.mapSize.x):null;
}
function gfxLast(scene){   // drawn after everything else in a picture with samples: from here on its depth is of no use, and the chip need not write it to memory
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(9),3)); const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({transparent:true,colorWrite:false,depthWrite:false,depthTest:false}));
  m.frustumCulled=false; m.renderOrder=1e9; m.layers.set(L_STANDS); m.layers.enable(L_MAIN); m.onAfterRender=rn=>{ const t=rn.getRenderTarget(); if(t&&t.isWebGLMultisampleRenderTarget&&!GFX.hold) gfxDrop(rn,t); }; scene.add(m);
}
function gfxShadows(rn,scene,cam,fx,fz){   // the shadow map in a pass of its own, seen by a camera that sees nothing else. From close by it covers less floor and shows more
  const w=2*Math.hypot(cam.position.x-fx,cam.position.y-1,cam.position.z-fz)*Math.tan(cam.fov*Math.PI/360)*cam.aspect; gfxShadowFollow(fx,fz,w<6?9:w<11?14:22);
  if(!GFX.sc){ const c=GFX.sc=new THREE.PerspectiveCamera(10,1,.1,1); c.position.y=-500; c.lookAt(0,-501,0); c.layers.set(L_CAST); c.updateMatrixWorld(); const f=rn.shadowMap.render; rn.shadowMap.render=(l,s,k)=>{ const on=rn.shadowMap.needsUpdate; f.call(rn.shadowMap,l,s,k); if(on&&!GFX.hard&&GFX.key.shadow.map) gfxDrop(rn,GFX.key.shadow.map); }; }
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
// While the camera swings round after a fast break the stands behind the game go past by up to twenty points of the screen from one picture to the next, and at sixty pictures a second bright heads and shirts jump instead of gliding.
// A television camera keeps its shutter open for half the time or more, and they run into each other. The four places at which the picture of the stands is looked up anyway are drawn apart along the way it went, which costs nothing.
// open: how much of the time the shutter is open; far: how far away the stands are (m); most: from which jump on it is no swing but another camera (part of the width)
const PAN={on:true,open:.6,far:27,most:.045,has:false,was:new THREE.Matrix4(),now:new THREE.Matrix4(),v:new THREE.Vector3(),q:new THREE.Vector3()};
function gfxPan(cam,m){
  const P=PAN, v=P.v, q=P.q; P.now.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse); cam.getWorldDirection(v).multiplyScalar(P.far).add(cam.position); q.copy(v).applyMatrix4(P.was); v.applyMatrix4(P.now); let x=(v.x-q.x)*.5, y=(v.y-q.y)*.5; P.was.copy(P.now); const on=P.has&&P.on&&Math.hypot(x,y)<P.most; P.has=true;
  if(!on) x=y=0; else if(x<0){ x=-x; y=-y; } m.set(x*P.open,y*P.open);   // to the right: the same way as the square of the four places, so that the two add up and never cancel out
}
// The main picture is drawn beside the screen: GFX.post.target(rn) gives the place, GFX.post.finish(rn) brings it to the screen (look.js). Without WebGL 2 it goes to the screen directly.
function gfxRender(rn,scene,cam,fx,fz){
  showUpdateLights(); if(GFX.ratio&&rn.getPixelRatio()!==GFX.ratio) rn.setPixelRatio(GFX.ratio);
  for(const o of GFX.nearBoard||[]) o.visible=cam.position.x<9.5;
  for(const H of HOOPM) if(H.root) H.root.visible=H.root!==GFX.clear;   // clear: a basket in the way of the camera
  const P=rn.capabilities.isWebGL2?GFX.post:null, screen=()=>rn.setRenderTarget(P?P.target(rn):null);
  if(!GFX.ready||GFX.plain){ cam.layers.enableAll(); screen(); rn.render(scene,cam); if(P) P.finish(rn); return; }
  scene.updateMatrixWorld(); scene.autoUpdate=false; cam.updateMatrixWorld(); gfxTargets(rn); gfxForm(scene); const lamp=GFX.fill.intensity, edge=GFX.rim.intensity, main=GFX.key.intensity; gfxFill(cam,fx,fz); humNear(rn,cam); gfxUploads(rn); const R=GFX.rt, bg=scene.background; let over=false; scene.background=null; rn.setClearColor(0x000000,0);
  foldRender(rn); gfxShadows(rn,scene,cam,fx,fz); GFX.U.uPool.value.set(fx,fz); SOFT.eye=cam.position; softRender(rn,ballMesh); const near=GFX.soft>5; for(const o of GFX.far) o.layers.set(L_BOTH); for(const o of GFX.mid) o.layers.set(L_BOTH);
  lookMirror(rn,cam);   // what the floor shows (look.js)
  const open=focOpen(cam,R.g&&!GFX.flat?GFX.soft:0); for(const o of GFX.far) o.layers.set(L_STANDS); if(near) for(const o of GFX.mid) if(open&&o.material.userData.open) o.layers.enable(L_OPEN); else o.layers.set(L_STANDS); if(open) floorGloss(rn,cam);   // open: the far part of the court is out of focus as well (look.js). Its floor then shows the stands of the picture before
  if(R.g&&!GFX.flat){ if(!open) standsCut(cam); cam.layers.set(L_STANDS); rn.setRenderTarget(R.g); rn.setClearColor(0x000000,1); if(open) focFar(rn,cam,R.g); gfxNear(cam,GFX.near); for(const m of GFX.leds) m.opacity=open?.3:0; rn.autoClear=!open; rn.render(scene,cam); rn.autoClear=true; for(const m of GFX.leds) m.opacity=1; rn.setClearColor(0x000000,0); gfxNear(cam,.1); R.g.depthBuffer=false; const s=GFX.soft*R.g.height/660, U=GFX.back.material.uniforms, w=R.g.width, h=R.g.height; let t=R.g.texture, a=GFX_SOFT4(s); if(s>GFX_SOFT4.max){ const q=Math.sqrt(Math.max(.2,s*s-GFX_SOFT4.half)); gfxQuad(rn,t,R.gb,q/w,q/h,near?40:14); t=R.gb.texture; a=0; } cam.layers.set(L_BOTH); cam.layers.enable(L_MAIN); if(open){ const V=P&&P.target(rn).viewport, v=rn.getDrawingBufferSize(LOOK.v||(LOOK.v=new THREE.Vector2())); focMain(rn,cam,s,V?V.z:v.x,V?V.w:v.y); } U.t.value=t; U.d.value.set(1.342*a/w,.447*a/h); gfxPan(cam,U.m.value); GFX.back.visible=true; gfxQuad(rn,t,R.fa,.010,.030,14); gfxQuad(rn,R.fa.texture,R.fb,.007,.022,14); GFX.U.tStand.value=R.fb.texture; GFX.U.uVP.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse); GFX.U.uStand.value=1; }   // depthBuffer: only the colours are brought from the four samples to one
  else if(GFX.near>.1&&!GFX.flat){ cam.layers.set(L_STANDS); screen(); GFX.hold=true; gfxNear(cam,GFX.near); rn.render(scene,cam); gfxNear(cam,.1); GFX.hold=false; cam.layers.set(L_BOTH); cam.layers.enable(L_MAIN); GFX.back.visible=false; GFX.U.uStand.value=0; over=true; }   // into the same picture, the game over it
  else { cam.layers.set(L_BOTH); cam.layers.enable(L_STANDS); cam.layers.enable(L_MAIN); GFX.back.visible=false; GFX.U.uStand.value=0; }
  if(!open) floorGloss(rn,cam);   // lamps and stands in the lacquer (floor.js)
  humLevel(0); screen(); rn.autoClearColor=!over; rn.render(scene,cam); rn.autoClearColor=true; if(open) focDone(cam); if(P) P.finish(rn); scene.background=bg; GFX.back.visible=false; scene.autoUpdate=true; GFX.fill.intensity=lamp; GFX.rim.intensity=edge; GFX.key.intensity=main;
}
function gfxInit(rn,scene){
  const b=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({uniforms:{t:{value:null},air:{value:new THREE.Vector3()},k:{value:new THREE.Vector2()},d:{value:new THREE.Vector2()},m:{value:new THREE.Vector2()}},vertexShader:'varying vec4 vA,vB; uniform vec2 d,m; void main(){ vec2 a=d+m*.375, e=vec2(-d.x/3.,d.y*3.)+m*.125; vA=vec4(uv+a,uv-a); vB=vec4(uv+e,uv-e); gl_Position=vec4(position.xy,1.,1.); }',fragmentShader:'varying vec4 vA,vB; uniform sampler2D t; uniform vec3 air; uniform vec2 k; void main(){ vec4 c=(texture2D(t,vA.xy)+texture2D(t,vA.zw)+texture2D(t,vB.xy)+texture2D(t,vB.zw))*.25; gl_FragColor=vec4(c.rgb*(1.+c.a*k.x)+c.a*(dot(c.rgb,vec3(.3,.55,.15))*k.y+air),1.); }',depthTest:false,depthWrite:false,toneMapped:false})); b.frustumCulled=false; b.renderOrder=-1000; b.visible=false; b.layers.set(L_MAIN); scene.add(b); GFX.back=b; GFX.soft=.85; gfxLast(scene); if(GFX.hard) GFX.key.shadow.map=gfxShadowMap(rn,GFX.key.shadow.mapSize.x); GFX.ready=true;
}

// ---------- quality level ----------
function gfxTier(rn,i){   // the size of the picture changes only when the next one is drawn (gfxRender): a new size wipes the canvas, and right after drawing that would be a black flash
  const T=GFX.T=GFX_TIERS[GFX.tier=clamp(i,GFX.floor,GFX_TIERS.length-1)]; const d=Math.min(window.devicePixelRatio||1,T.dpr), k=GFX.key; GFX.ratio=d; if(k&&k.shadow.mapSize.x!==T.shadow){ k.shadow.mapSize.set(T.shadow,T.shadow); if(k.shadow.map){ k.shadow.map.dispose(); k.shadow.map=null; } if(GFX.hard) k.shadow.map=gfxShadowMap(rn,T.shadow); }
  if(typeof CROWD!=='undefined') CROWD.bias=T.bias; GFX.rtKey=null; PACE.skip=4; PACE.n=PACE.ms=PACE.js=0;
}
// What the player chose. A level he picked himself stays, whatever the frame rate does; the note about a crash (see below) no longer counts once he picks again.
function gfxChoose(rn,want,fps,byHand){
  PACE.slow120=false; PACE.due=0;
  GFX.want=want; GFX.fps=fps; if(byHand&&want>=0){ GFX.floor=0; GUARD.d.floor=0; GUARD.d.n=0; guardSave(); } PACE.fell=0; PACE.g.length=0; PACE.ask=3; PACE.why=''; PACE.trial=PACE.plan=null; PACE.sure=-1e9; PACE.rest=9e4; PACE.s=1; PACE.bad=PACE.again=0; gfxTier(rn,want<0?0:want); if(want<0&&PACE.base>0) paceBegin(rn,PACE.base);
}
// How long the phone works on a picture. The time between two pictures does not say it: iOS gives a page 30 pictures a second when it saves power or runs hot, however little there is to draw, and a game
// that answers by drawing less only gets uglier. So now and then the chip is told to finish the picture at once and the wait is timed. raw: the usual time between two calls of the browser, screen: the shortest
// one seen, js: our own work, g: the last three waits, why: what holds the frame rate down ('chip', 'code', 'system' or nothing), trial: a much lighter picture for a moment, to see whether that helps at all
// s: the scale of the game picture, base: how long the chip would need for one on the highest level at full scale, view: other cameras. Close to the people a picture costs up to twice as much, so every kind of camera is timed by itself (ms, as base) and drawn a little coarser if it would not be ready in time
const PACE={at:0,due:0,slow120:false,times:[],screen:16.7,n:0,ms:0,js:0,jsAt:0,g:[],ask:3,next:0,skip:0,up:0,fell:0,why:'',trial:null,sure:-1e9,rest:9e4,s:1,base:0,bad:0,again:0,plan:null,view:{k:'',n:0,ms:{},at:{}}};
const PACE_FIX=.17, paceCost=s=>PACE_FIX+(1-PACE_FIX)*s*s, paceScale=(room,ms)=>ms>0?Math.sqrt(clamp((room/ms-PACE_FIX)/(1-PACE_FIX),.04,1)):1;   // PACE_FIX: the share of shadows, mirror and stands, which stay as they are
function paceGoal(){ return Math.max(PACE.screen<12&&PACE.slow120?16.7:PACE.screen,GFX.fps?1000/GFX.fps:0); }
function paceTurn(now,mid){   // is this call one of those we draw in? mid: not the browser's but one of our own, in between (hz.js)
  const P=PACE;
  if(!mid){
    const d=now-P.at; P.at=now;
    if(d>3&&d<60) P.times.push(d);
    if(P.times.length>=40){
      P.times.sort((a,b)=>a-b);
      const q=P.times[8]; P.times.length=0;
      const hz=[240,165,144,120,100,90,75,60,50,30].reduce((a,b)=>Math.abs(q-1000/a)<Math.abs(q-1000/b)?a:b);
      if(Math.abs(q*hz/1000-1)<.12&&(hz>30||HZ.on)){
        const screen=hzBeat(1000/hz);
        if(screen!==P.screen){ P.screen=screen; P.due=0; P.slow120=false; }
      }
    }
  }
  // Keep fractional intervals on non-divisible displays. Never replay missed frames.
  const want=paceGoal();
  if(want<=P.screen*1.01){ P.due=0; return true; }
  if(!P.due||now-P.due>2*want) P.due=now;
  const edge=now+P.screen*.5;
  if(edge<P.due) return false;
  P.due+=want*(1+Math.floor((edge-P.due)/want));
  return true;
}
function gfxWait(rn){ const gl=rn.getContext(); rn.setRenderTarget(null); gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,PACE.px||(PACE.px=new Uint8Array(4))); }
function gfxView(){ return !game.ball||game.mode==='menu'?'menu':RP.on>=2&&RP.takes[RP.k]?'r'+RP.takes[RP.k].kind:cityOn()?'city':CUT.on?CUT.S&&CUT.S.hall?'hall':CUT.S&&CUT.S.who?'man':'side':INTRO.t<INTRO.T?INTRO.t<INTRO.mid?'open1':'open2':FTC.on?'ft':''; }   // which camera: '' is the game's own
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
  const avg=P.ms/P.n, own=P.js/P.n, goal=paceGoal(), late=avg>goal*1.12, now0=performance.now(); P.n=P.ms=P.js=0; GFX.ms=avg; if(P.view.k) return; P.jsAt=own; P.bad=avg>goal*1.3?P.bad+1:0; // Under sustained load, ease pixel cost before requesting another blocking GPU probe.
  if(GFX.fps===120&&GFX.want<0&&!P.plan&&!P.trial&&P.bad>=2&&P.s>.71&&own<goal*.8&&paceMid()+own*.3>goal*.8){
    P.plan=[GFX.tier,Math.max(.7,P.s*.90)]; return;
  }
  if(P.ask>0||P.plan) return; const g=paceMid();   // the other cameras look after themselves. bad: so slow, and for so long, that one more late picture does not matter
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
  const P=PACE, f=GFX.ms?Math.round(1000/GFX.ms):0, g=paceMid(), z=hzInfo(); if(!f) return z||(GFX.fps===120?'目标 120 帧，实际帧率取决于屏幕、浏览器和设备性能。':'开始比赛后，这里会显示实际帧率');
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
  let lost=0; cv.addEventListener('webglcontextlost',e=>{ e.preventDefault(); lost=setTimeout(()=>location.reload(),3000); }); cv.addEventListener('webglcontextrestored',()=>{ clearTimeout(lost); gfxAgain(renderer); });   // the note stays, so the reload comes back lighter
}
function guardOpen(on){ on=on?1:0; const D=GUARD.d, t=Date.now(); if((D.open||0)===on&&(!on||D.tier===GFX.tier&&t-D.beat<3000)) return; if(on&&!D.open) D.from=t; D.open=on; D.tier=GFX.tier; D.beat=t; guardSave(); }
