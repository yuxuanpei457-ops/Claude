// Real-looking people: loads the characters made by tools/human (MakeHuman CC0 assets, see assets/CREDITS.md) and drives them.
// Every character: skin, uniform, shoes and bands, hair, eyes, brows. 66 bones bend the mesh; the game animates 22 joints and
// the rest (spine, twist of the limbs, fingers) follows from them.
'use strict';
const HUM={ready:false,failed:false,S:null,ch:{},tex:{},base:'assets/human/',build:12,loaded:0,total:29.45e6,trouble:0,   // build: raise it with every new build of the files; total: bytes of all files; trouble: requests in a row that failed
  skins:{},
  KEY:{'库里':'curry','亚历山大':'sga','文班亚马':'wemby','高翔':'gaoxiang','马骁':'maxiao','宋屿':'songyu','贺擎':'heqing','韩啸':'hanxiao','陆远':'luyuan','包铁':'baotie','程锋':'chengfeng','欧阳岳':'ouyang','江北':'jiangbei','雷鸣':'leiming'}};

// ---------- files ----------
function humUnpack(buf){
  const dv=new DataView(buf), n=dv.getUint32(0,true), h=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,n))), base=4+n, T={Int8:Int8Array,Uint8:Uint8Array,Int16:Int16Array,Uint16:Uint16Array,Uint32:Uint32Array,Float32:Float32Array}, MX={Int8:127,Uint8:255,Int16:32767,Uint16:65535};
  return {meta:h.meta,has:k=>k in h.a,n:k=>h.a[k].n,raw:k=>{ const a=h.a[k]; return new T[a.t](buf,base+a.o,a.c); },
    num:k=>{ const a=h.a[k], r=new T[a.t](buf,base+a.o,a.c); if(a.s===undefined) return a.t==='Float32'?r:Float32Array.from(r); const o=new Float32Array(a.c), m=a.s/MX[a.t]; for(let i=0;i<o.length;i++) o[i]=r[i]*m; return o; }};
}
// Models and movement come as text, JSON with the packed bytes in base64: a page inside Claude can only load kinds of files that its host knows, and a bare binary is not one of them.
function b64Bytes(s){ if(Uint8Array.fromBase64) return Uint8Array.fromBase64(s); const t=atob(s), o=new Uint8Array(t.length); for(let i=0;i<o.length;i++) o[i]=t.charCodeAt(i); return o; }
// What has arrived whole stays on the device: the next visit, or a visit that was cut off, does not ask for it again.
const STORE={name:'courtside-'+HUM.build,p:null};
function store(){   // the promise of the cache, or of null where a page may not have one
  return STORE.p||(STORE.p=Promise.resolve().then(async()=>{ const c=await caches.open(STORE.name); caches.keys().then(l=>{ for(const k of l) if(k.startsWith('courtside-')&&k!==STORE.name) caches.delete(k); }).catch(()=>{}); return c; }).catch(()=>null));
}
const LINE={n:0,wait:[]};   // six files at a time: a slow line finishes some of them instead of starting all of them
async function inLine(job){ while(LINE.n>=6) await new Promise(f=>LINE.wait.push(f)); LINE.n++; try{ return await job(); }finally{ LINE.n--; const f=LINE.wait.shift(); if(f) f(); } }
async function humBytes(r,came){   // the body of an answer, counted while it arrives
  if(!r.body||!r.body.getReader){ const b=await r.arrayBuffer(); came(b.byteLength); return b; }
  const rd=r.body.getReader(), parts=[]; let n=0; for(;;){ const {done,value}=await rd.read(); if(done) break; parts.push(value); n+=value.length; came(value.length); }
  const o=new Uint8Array(n); let k=0; for(const p of parts){ o.set(p,k); k+=p.length; } return o.buffer;
}
// One file, opened by read(bytes), which throws if they are not whole. A line that breaks or falls silent is no reason to give up: the file is asked for again, for as long as it takes.
// Only a file that is really not there, or cannot be read even when it is whole, ends the attempt.
async function humFile(path,read){
  const c=await Promise.race([store(),new Promise(f=>setTimeout(f,3000,null))]), key='https://courtside.invalid/'+path;
  if(c) try{ const h=await c.match(key); if(h){ const b=await h.arrayBuffer(), v=await read(b); HUM.loaded+=b.byteLength; return v; } }catch(_){ c.delete(key).catch(()=>{}); }
  return inLine(async()=>{ let bad=0; for(let i=0;;i++){
    const ac=new AbortController(); let quiet=0, got=0, b=null; const came=n=>{ got+=n; HUM.loaded+=n; clearTimeout(quiet); quiet=setTimeout(()=>ac.abort(),15000); };
    try{ came(0); const r=await fetch(path+'?v='+HUM.build+(i?'.'+i:''),{signal:ac.signal}); if(!r.ok){ if(r.status<500&&r.status!==408&&r.status!==429) bad++; throw new Error(path+' '+r.status); }
      b=await humBytes(r,came); clearTimeout(quiet); const v=await read(b); store().then(c=>c&&c.put(key,new Response(new Blob([b])))).catch(()=>{}); HUM.trouble=0; return v; }
    catch(e){ clearTimeout(quiet); HUM.loaded-=got; if(b) bad++; if(bad>2) throw e; HUM.trouble++; await new Promise(f=>{ const t=setTimeout(f,Math.min(5000,500*2**i)); addEventListener('online',()=>{ clearTimeout(t); f(); },{once:true}); }); }
  } });
}
function humGet(name){ return humFile(HUM.base+name+'.json',async b=>humUnpack(await new Response(new Blob([b64Bytes(JSON.parse(new TextDecoder().decode(b)).gz)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())); }
function humTex(file,o={}){
  if(HUM.tex[file]) return HUM.tex[file];
  const t=HUM.tex[file]=new THREE.Texture(); t.encoding=o.linear?THREE.LinearEncoding:THREE.sRGBEncoding; if(o.repeat) t.wrapS=t.wrapT=THREE.RepeatWrapping; t.anisotropy=o.aniso??8; t.flipY=o.flip!==false; if(o.noMip){ t.generateMipmaps=false; t.minFilter=THREE.LinearFilter; }
  t.ready=humFile((o.base??HUM.base)+file,b=>new Promise((res,rej)=>{ const im=new Image(), u=URL.createObjectURL(new Blob([b],{type:'image/'+({jpg:'jpeg',png:'png',webp:'webp'})[file.split('.').pop()]})), free=()=>URL.revokeObjectURL(u);
    im.onload=()=>{ t.onUpdate=()=>{ t.onUpdate=null; free(); }; t.image=im; t.needsUpdate=true; res(t); }; im.onerror=()=>{ free(); rej(new Error(file)); }; im.src=u; })); t.ready.catch(()=>{}); return t;
}

// ---------- the shared look of skin, cloth and hair ----------
const HUM_BUMP=`
vec3 humBump(vec3 N,vec3 vp,float h){ vec3 sx=dFdx(vp),sy=dFdy(vp); vec3 r1=cross(sy,N),r2=cross(N,sx); float det=dot(sx,r1); vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2); float a=abs(det); g*=min(1.,.55*a/max(length(g),1e-12)); return normalize(a*N-g); }   // never steeper than 29 degrees: seen from the side, cloth would sparkle
float humBrush(sampler2D t,vec2 uv){ return texture2D(t,uv).r; }`;
// light that enters the skin and leaves it a little further on: the shadow side turns warm instead of grey
const HUM_SKIN_LIGHT=`
void RE_Direct_Skin(const in IncidentLight L,const in GeometricContext g,const in PhysicalMaterial m,inout ReflectedLight r){
  vec3 w=uSss; float nl=dot(g.normal,L.direction); vec3 d=clamp((vec3(nl)+w)/((1.+w)*(1.+w)),0.,1.); vec3 irr=L.color*d;
  #ifndef PHYSICALLY_CORRECT_LIGHTS
  irr*=PI;
  #endif
  r.directDiffuse+=irr*BRDF_Diffuse_Lambert(m.diffuseColor);
  vec3 is=L.color*saturate(nl);
  #ifndef PHYSICALLY_CORRECT_LIGHTS
  is*=PI;
  #endif
  r.directSpecular+=is*(BRDF_Specular_GGX(L,g.viewDir,g.normal,m.specularColor,m.specularRoughness)*.82+BRDF_Specular_GGX(L,g.viewDir,g.normal,m.specularColor,max(m.specularRoughness*.60,.12))*.18);
}
#undef RE_Direct
#define RE_Direct RE_Direct_Skin
`;
const HUM_AO_FRAG=`
  reflectedLight.indirectDiffuse*=mix(pow(vec3(hAO),vec3(.80,1.05,1.12)),vec3(hAO),uAoGrey); reflectedLight.indirectSpecular*=hAO*hAO; reflectedLight.directSpecular*=smoothstep(.12,.6,hAO); reflectedLight.directDiffuse*=mix(.45,1.,smoothstep(.0,.55,hAO));`;

function humPatch(m,key,uni,vPars,vMain,fPars,fMap,opt={}){
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,uni,{uAoGrey:{value:opt.grey?1:0}}); m.userData.shader=s;
    if(opt.fx) Object.assign(s.uniforms,opt.fx); s.vertexShader='attribute float aAO; varying float vAO;\n'+(opt.fx?FACE_PARS+'\n':'')+vPars+'\n'+(opt.fx?s.vertexShader.replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\n fxSum(); objectNormal+=fxN;'):s.vertexShader).replace('#include <begin_vertex>','#include <begin_vertex>\n'+(opt.fx?' transformed+=fxP;\n':'')+' vAO=aAO;\n'+vMain).replace('#include <project_vertex>','#include <project_vertex>\n'+(opt.place||''));
    let f='varying float vAO; uniform float uAoGrey;\n'+fPars+'\n'+s.fragmentShader.replace('#include <map_fragment>',' float hAO=clamp(vAO,0.,1.);\n'+fMap);
    f=f.replace('#include <aomap_fragment>',HUM_AO_FRAG);
    if(opt.rough) f=f.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n'+opt.rough);
    if(opt.normal) f=f.replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+opt.normal);
    if(opt.light) f=f.replace('#include <lights_physical_pars_fragment>','#include <lights_physical_pars_fragment>\n'+opt.light);
    if(opt.end) f=f.replace('#include <tonemapping_fragment>',opt.end+'\n#include <tonemapping_fragment>');
    s.fragmentShader=f; };
  m.customProgramCacheKey=()=>'hum_'+key; m.extensions={derivatives:true}; return m;
}
const hU=v=>({value:v});
function humColor(hex){ return new THREE.Color(hex).convertSRGBToLinear(); }

function skinMaterial(M){   // M: meta of the character
  const box=HUM.S.meta.headbox, u={tA:hU(humTex(`skin_${M.skin[0]}.jpg`)),tB:hU(humTex(`skin_${M.skin[1]}.jpg`)),uMix:hU(M.skin[2]),uTint:hU(new THREE.Vector3(...M.tint)),tMask:hU(humTex('masks.jpg',{linear:true})),uBeard:hU(new THREE.Vector3(...M.beard)),uScalp:hU(M.scalp),uHair:hU(humColor(M.haircol)),uBox:hU(new THREE.Vector4(box[0],box[1],box[2],box[3])),tFur:hU(humTex('fur.png',{linear:true,repeat:true})),uSss:hU(new THREE.Vector3(.27,.12,.075)),uSweat:HUM.sweat||(HUM.sweat=hU(0.25))};
  const m=new THREE.MeshStandardMaterial({roughness:.6,metalness:0,skinning:true,envMapIntensity:.50});
  return humPatch(m,'skin',u,'attribute float aCut; varying vec2 hUv;','hUv=uv;',`varying vec2 hUv; uniform sampler2D tA,tB,tMask,tFur; uniform float uMix,uScalp,uSweat; uniform vec3 uTint,uBeard,uHair,uSss; uniform vec4 uBox;`+HUM_BUMP,`
    vec3 sa=pow(texture2D(tA,hUv).rgb,vec3(2.2)), sb=pow(texture2D(tB,hUv).rgb,vec3(2.2)), pal=mix(vec3(.37,.21,.135),vec3(.44,.235,.165)/max(uTint,vec3(.02)),.6); sa=mix(sa,pal*(.70+.30*sa.g),smoothstep(.42,.85,sa.b)); sb=mix(sb,pal*(.70+.30*sb.g),smoothstep(.42,.85,sb.b)); vec3 s0=mix(sa,sb,uMix), s5=mix(texture2D(tA,hUv,5.).rgb,texture2D(tB,hUv,5.).rgb,uMix); float hnd=smoothstep(.46,.62,s5.b);   // the palms are burnt out white in the dark picture: they get the paler, pinker colour of a palm
    float lip=smoothstep(2.15,3.0,s0.r/max(s0.g,.01)); s0=mix(s0,dot(s0,vec3(.3,.6,.1))*vec3(1.50,.86,.70),lip*.55); vec3 sk=s0*uTint, sm=pow(s5,vec3(2.2))*uTint; sk=mix(sm*pow(clamp(sk/max(sm,vec3(.004)),.2,3.),vec3(1.45)),sk,hnd);   // veins, folds and freckles a little clearer than in the picture
    vec2 hb=(vec2(hUv.x,1.-hUv.y)-uBox.xy)/(uBox.zw-uBox.xy); float inH=step(0.,hb.x)*step(hb.x,1.)*step(0.,hb.y)*step(hb.y,1.); vec3 mk=texture2D(tMask,vec2(hb.x,1.-hb.y)).rgb*inH; vec3 mk2=texture2D(tMask,vec2(hb.x,1.-hb.y),2.2).rgb*inH;
    float comb=step(.5,uScalp)*step(uScalp,.95); vec2 bd=mix(mk.rg,mk2.rg,.55); float hr=max(max(clamp((bd.x*uBeard.x+bd.y*uBeard.y)*.92+mk2.r*uBeard.z*.55,0.,1.)*.92,smoothstep(.18,.62,mk2.r)*uBeard.x*.86),max(smoothstep(0.,mix(.9,.62,comb),mix(mk2.b,mk.b,mix(.6,.25,comb)))*uScalp*.985,smoothstep(.28,.60,mk2.b)*step(.95,uScalp)*.96));
    float pore=texture2D(tFur,hUv*vec2(46.)).b*.6+texture2D(tFur,hUv*vec2(150.)).r*.4; float lum=dot(sk,vec3(.3,.6,.1)); sk*=mix(vec3(1.),vec3(.88,.80,.73),smoothstep(.26,.60,lum));   // fair skin under arena light is still skin, not paper
    diffuseColor.rgb=mix(sk*(.90+.20*pore),uHair,hr);`,
    {fx:faceUni(M),place:'mvPosition.xyz*=1.+aCut*.03/max(.4,-mvPosition.z); gl_Position=projectionMatrix*mvPosition;',light:HUM_SKIN_LIGHT,rough:`float oil=inH*smoothstep(.30,.0,length((hb-vec2(.50,.5))*vec2(1.,1.6))), wet=texture2D(tFur,hUv*vec2(9.)).b; roughnessFactor=mix(mix(.68,.60,oil)-(.09+.10*wet)*uSweat,.94,hr)+(pore-.5)*.26;`,
     normal:`{ float fd=smoothstep(2.2,.5,length(vViewPosition)*.25); normal=humBump(normal,-vViewPosition,(pore*.00035+hr*texture2D(tFur,hUv*vec2(60.)).g*.0004)*fd); }`});
}
// the uniform: every line on it is drawn from distances on the cloth, so it stays sharp at any zoom; only names and numbers are a picture
function kitMaterial(p,T){
  const S=HUM.S.meta, K=T.cloth||T, u={tNum:hU(kitNumbers(p,T)),uC:hU(humColor(K.color)),uD:hU(humColor(K.dark)),uT:hU(humColor(K.trim)),uAtlas:hU(new THREE.Vector2(...S.atlas)),tFur:hU(humTex('fur.png',{linear:true,repeat:true})),tWeave:hU(weaveTex()),tFold:hU(foldTex()),uSss:hU(new THREE.Vector3(.10,.08,.08)),uSway:hU([new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3()]),
    bJF:hU(new THREE.Vector2(...S.box.jf)),bJB:hU(new THREE.Vector2(...S.box.jb)),bSF:hU(new THREE.Vector2(...S.box.sf)),bSB:hU(new THREE.Vector2(...S.box.sb))};
  const m=new THREE.MeshStandardMaterial({roughness:.86,metalness:0,skinning:true,side:THREE.DoubleSide,envMapIntensity:.55}); m.userData.sway=u.uSway.value;
  return humPatch(m,'kit',u,'attribute vec4 aKit; uniform vec3 uSway[3]; uniform vec2 uAtlas,bJF; varying vec3 vKit; varying vec2 hUv;','hUv=uv; vKit=aKit.xyz;',`varying vec2 hUv; varying vec3 vKit; uniform sampler2D tNum,tWeave,tFur,tFold; uniform vec3 uC,uD,uT,uSss; uniform vec2 uAtlas,bJF,bJB,bSF,bSB;
    float band(float x,float a,float b){ float w=fwidth(x)*.75+1e-5; return smoothstep(a-w,a+w,x)*(1.-smoothstep(b-w,b+w,x)); }`+HUM_BUMP,`
    vec2 mUv=hUv*uAtlas; bool jersey=mUv.y>bJF.y-.055; bool back=mUv.x>uAtlas.x*.5; float trim=vKit.x*.25, seam=vKit.y*.25; vec2 c=mUv-(jersey?(back?bJB:bJF):(back?bSB:bSF)); vec3 col=uC; float raise=0.,fold=0.;
    if(jersey){ float pw=mix(.050,.022,smoothstep(.0,.42,c.y)); col=mix(col,uD,band(seam,-1.,pw)); col=mix(col,uT,band(seam,pw+.0030,pw+.0068));      // a dark panel down the side with a fine line next to it
      col=mix(col,uD,band(trim,-1.,.0110)); col=mix(col,uT,band(trim,.0135,.0168)); raise=.0007*(1.-smoothstep(.0100,.0120,trim)); col*=mix(.50,1.,smoothstep(.004,.030,c.y));   // the roll of cloth over the waistband turns away from the light
      vec2 q=vec2(c.x/.44+.5,(c.y-.115)/.44); if(q.x>.004&&q.x<.996&&q.y>.004&&q.y<.996){ vec2 g=vec2((q.x+(back?1.:0.))*.5,q.y); vec4 n=textureGrad(tNum,g,dFdx(c)*vec2(1.136,2.273),dFdy(c)*vec2(1.136,2.273)); float na=clamp((n.a-.5)/max(fwidth(n.a),.04)+.5,0.,1.); na=mix(n.a,na,.7); col=mix(col,n.rgb,na); raise+=.0005*na; }
      // cloth gathers over the waistband, hangs in long folds from the chest and the shoulder blades and pulls towards the armpit
      float w0=exp(-c.y*c.y*70.), f0=texture2D(tFold,vec2(c.x*1.75+c.y*.22,c.y*.8+.1)).r, f1=texture2D(tFold,vec2((abs(c.x)*.80+c.y*.62)*1.35+(back?.37:0.),(abs(c.x)*.62-c.y*.80)*.55)).r, f2=texture2D(tFold,vec2(c.x*.95+(back?.21:.63),c.y*.33+.4)).r;
      fold=(f0-.35)*w0*.0085+(f1-.35)*.0052*smoothstep(.02,.16,abs(c.x))*(1.-w0)*smoothstep(.54,.36,c.y)+(f2-.35)*.0060*smoothstep(.40,.16,c.y)*(1.-.6*w0); }
    else { float pw=.047; col=mix(col,uD,band(seam,-1.,pw)); col=mix(col,uT,band(seam,pw+.0030,pw+.0070)); col=mix(col,uD,band(trim,-1.,.0105)); col=mix(col,uT,band(trim,.0130,.0162)); float wb=smoothstep(.4335,.4355,c.y); col=mix(col,uD*.8,wb); raise=wb*.0006*(.5+.5*sin(c.x*620.))*(1.-smoothstep(.5,1.5,fwidth(c.x*620.)))+.0006*band(trim,-1.,.0100);
      float f0=texture2D(tFold,vec2(c.x*1.5+.2,c.y*.45)).r, w1=exp(-(c.y-.43)*(c.y-.43)*70.), f1=texture2D(tFold,vec2(c.x*1.05+(c.y-.30)*sign(c.x)*.9+(back?.5:0.),c.y*.5)).r, f2=texture2D(tFold,vec2(c.x*.80+(back?.1:.6),c.y*.30+.2)).r; fold=((f0-.35)*.0070*w1+((f1-.35)*.0060+(f2-.35)*.0060*smoothstep(.34,.10,c.y))*(1.-w1))*(1.-wb); }
    float se=band(seam,-1.,.0016); col*=1.-.35*se; raise+=fold-.0008*se; col*=1.+clamp(fold*46.,-.24,.07);
    vec3 wv=texture2D(tWeave,mUv*46.).rgb; float vd=length(vViewPosition), nearF=smoothstep(9.,1.5,vd); col*=mix(1.,.80+.34*wv.r,nearF*(jersey?.85:.55)); diffuseColor.rgb=gl_FrontFacing?col:col*.55;`,
    {grey:true,place:`{ vec3 o=uv.y*uAtlas.y>bJF.y-.055?uSway[2]:position.x>0.?uSway[0]:uSway[1]; float ol=length(o); if(ol>1e-4){ o*=aKit.z*mix(.30,1.,smoothstep(-.5,.6,dot(normalize(objectNormal),o/ol))); mvPosition=modelViewMatrix*vec4(transformed+o,1.); gl_Position=projectionMatrix*mvPosition; } }`,   // cloth lags behind the limb: it stands off on the lee side and lies on the skin on the other
     light:HUM_SKIN_LIGHT,normal:`normal=humBump(normal,-vViewPosition,raise+wv.r*.00045*nearF*(jersey?1.:.6)+(texture2D(tFur,mUv*3.1).b-.5)*.0010);`,rough:'roughnessFactor=jersey?.88:.84;',
     end:`{ float fz=pow(1.-saturate(dot(normalize(vViewPosition),normal)),3.); gl_FragColor.rgb+=diffuseColor.rgb*fz*.16*hAO; }`});
}
// socks, sleeves and bands are knitted; the shoes are painted from their own coordinates (tools/human/shoe.py): metres outwards, up from the floor and forwards from the heel
const HUM_SHOE=`
void shoePaint(vec3 s,float part,float px,float under,vec3 kn,float close,out vec3 c,out float h,out float ro){
  #define IN(d) clamp(.5-(d)/px,0.,1.)
  float rim=.031+.016*pow(clamp((.16-s.z)/.16,0.,1.),1.6)+.014*pow(clamp((s.z-.2)/.106,0.,1.),1.4); h=0.; ro=.80; c=uS[0];
  if(part<.5){
    c*=mix(.94,.80+.26*kn.r,close); h=kn.r*.00030*close;                                                  // knitted upper
    float q=((s.z-.128)+(s.y-.06)*.55)*.876, side=smoothstep(.016,.026,abs(s.x)), dots=0.;
    if(uStyle<.5){ c=mix(c,uS[2]*mix(.94,.82+.24*kn.r,close),max(IN(q),IN(abs(q-.0085)-.0018)*side)); }
    else if(uStyle<1.5){ float t=(s.z-.236)-(s.y-.045)*.30; vec2 g=fract(vec2(s.x+.002,s.z)/.0085)-.5; dots=IN(length(g)*.0085-.0013)*step(.205,s.z)*step(rim+.020,s.y)*IN(abs(s.x+.002)-.0215)*close; c=mix(c,uS[1],IN(-t)*.0); }
    else { vec2 g=vec2(s.z+s.y*.35,s.y-s.z*.35)/.0092, f=fract(g)-.5; float z=(floor(g.x)+.5)*.0092, r=.0060*(1.-smoothstep(.055,.175,z)); c=mix(c,uS[2],IN((length(f)*.0092-r))*side); }
    c*=1.-.75*dots; h-=.0005*dots;
    float th=length(vec2(s.x,max(s.z-.203,0.)*1.15)), up=step(.075,s.z);                                     // opening with the tongue under the laces, and its reinforced edge
    float ey=IN(th-.0285)*up, mg=IN(s.y-rim-(.008+.021*smoothstep(.205,.285,s.z)+.007*smoothstep(.05,.0,s.z))), hc=IN(length(max(vec2(s.z-.036,s.y-.084),0.))-.011);
    float ov=max(max(ey,mg),hc*step(.5,uStyle)*step(uStyle,1.5)+hc*step(uStyle,.5)); float de=min(min(abs(th-.0285)+(1.-up),abs(s.y-rim-(.008+.021*smoothstep(.205,.285,s.z)+.007*smoothstep(.05,.0,s.z)))),abs(length(max(vec2(s.z-.036,s.y-.084),0.))-.011));
    c=mix(c,uS[1]*mix(1.,.93+.10*kn.g,close),ov); ro=mix(ro,.46,ov); h=mix(h,.0007+.0002*hc*sin(s.y*900.)*close,ov); c*=1.-.32*IN(de-.0007)*close;
    float st=IN(abs(th-.0258)-.0003)*up*step(.4,fract(s.z*300.)); c=mix(c,c*1.35+.02,st*close*.6);
    float tg=IN(th-.0135)*up; c=mix(c,uS[5]*mix(1.,.8+.25*kn.r,close),tg); ro=mix(ro,.9,tg); h=mix(h,-.0011,tg);
  }else if(part<1.5){ c=uS[5]*(.9+.15*kn.b); ro=.96; }
  else if(part<2.5){ float r=sin(s.y*560.); c=mix(uS[5],uS[2],IN(max(abs(s.x)-.013,abs(s.y-.158)-.008))*.0)*(.92+.08*r*close); h=.0006*r*close; ro=.9; }
  else if(part<3.5){ c=uS[6]*(.90+.12*sin(s.x*2400.+s.z*1400.)*close); ro=.88; }
  else if(part<4.5){ float t=s.y/rim, g=exp(-pow((t-.60)/.055,2.)); c=uS[3]*(1.-.30*g); float w=IN(abs(t-.40)*rim-.0052)*IN((s.z-.118)+(t-.4)*.03); c=mix(c,uS[2],w); ro=mix(.62,.30,w); h=w*.0006*sin(s.z*420.)*close; }
  else { float f=abs(fract(s.z*92.+abs(fract(s.x*38.)-.5)*1.7)-.5); c=uS[4]*mix(1.,.55+.95*f,under*close); ro=.52; h=under*close*f*.0016; }
}`;
function gearMaterial(M){
  const S=M.shoe, u={uS:hU(S.slice(1).map(humColor)),uStyle:hU(S[0]),tWeave:hU(weaveTex()),uSss:hU(new THREE.Vector3(.06,.05,.05))};
  const m=new THREE.MeshStandardMaterial({roughness:.6,metalness:0,skinning:true,envMapIntensity:.7});
  return humPatch(m,'gear',u,'attribute vec4 aCol; varying vec4 vCol; varying vec2 hUv;','hUv=uv; vCol=aCol;','varying vec4 vCol; varying vec2 hUv; uniform sampler2D tWeave; uniform vec3 uSss,uS[7]; uniform float uStyle;'+HUM_BUMP+HUM_SHOE,`
    vec3 gc=pow(vCol.rgb,vec3(2.2)); float knit=step(.5,vCol.a), smoothK=step(vCol.a,.99)*knit, rib=0., gh=0., gr=.86, vd=length(vViewPosition);
    vec3 sp=vec3((vCol.r-.502)*.16,hUv.y*.32,hUv.x*.32), dp=fwidth(sp), kn=texture2D(tWeave,vec2(sp.z,sp.y+sp.x)*62.).rgb; float knf=smoothstep(7.,1.5,vd);
    if(knit<.5){ vec3 sc; shoePaint(sp,floor(vCol.g*6.375+.5),clamp(length(dp)*.7,1e-4,.02),step(dp.y,.35*length(dp.xz)),kn,smoothstep(5.,1.5,vd),sc,gh,gr); diffuseColor.rgb=sc; }
    else { float fr=smoothK>.5?1.:1.-smoothstep(.5,1.6,fwidth(hUv.x*2100.)); rib=smoothK>.5?texture2D(tWeave,hUv*34.).r*.5:mix(.5,.5+.5*sin(hUv.x*2100.),fr); float ter=texture2D(tWeave,hUv*vec2(37.,41.)).g; gh=(rib*.0005+ter*.0004*(1.-smoothK))*knf; diffuseColor.rgb=gc*mix(.88,.76+.24*rib,knf)*mix(1.,mix(.84+.24*ter,1.,smoothK),knf); }`,
    {grey:true,light:HUM_SKIN_LIGHT,normal:'normal=humBump(normal,-vViewPosition,gh);',rough:'roughnessFactor=gr;'});
}
function hairMaterial(M){
  const col=humColor(M.haircol);
  if(M.card){ const m=new THREE.MeshStandardMaterial({roughness:.55,metalness:0,skinning:true,side:THREE.DoubleSide,alphaTest:.12,envMapIntensity:.32}); m.alphaToCoverage=true;
    return humPatch(m,'card',{tHair:hU(humTex(`hair_${M.card}.webp`)),uHair:hU(col)},'varying vec2 hUv;','hUv=uv;','varying vec2 hUv; uniform sampler2D tHair; uniform vec3 uHair;'+HUM_BUMP,`
      vec4 hx=texture2D(tHair,hUv); diffuseColor.a=clamp((hx.a-.5)/max(fwidth(hx.a),1e-4)+.5,0.,1.); if(hx.a<.18) discard; float hl=pow(hx.r,2.2)*4.6, hc=smoothstep(3.,.8,max(fwidth(hUv.x),fwidth(hUv.y))*1024.); diffuseColor.rgb=(uHair+.004)*(.30+hl*.80);`,{grey:true,rough:'roughnessFactor=.80-.18*hx.r*hc;',normal:'normal=humBump(normal,-vViewPosition,hx.r*.0013*hc);'}); }   // strands too small to be seen one by one do not glitter
  const m=new THREE.MeshStandardMaterial({roughness:.9,metalness:0,skinning:true,side:THREE.DoubleSide,envMapIntensity:.35}); m.alphaToCoverage=true;
  const box=HUM.S.meta.headbox;   // where the hair ends is read from the picture of the hair line, which is much finer than the corners
  return humPatch(m,'fur',{tFur:hU(humTex('fur.png',{linear:true,repeat:true})),tMask:hU(humTex('masks.jpg',{linear:true})),uHair:hU(col),uBox:hU(new THREE.Vector4(box[0],box[1],box[2],box[3]))},'attribute vec4 aFur; attribute vec2 aHead; varying vec4 vFur; varying vec2 hUv,vHd; uniform vec4 uBox;','hUv=uv; vFur=aFur; vHd=(vec2(aHead.x,1.-aHead.y)-uBox.xy)/(uBox.zw-uBox.xy); vHd.y=1.-vHd.y;','varying vec4 vFur; varying vec2 hUv,vHd; uniform sampler2D tFur,tMask; uniform vec3 uHair;'+HUM_BUMP,`
      vec3 ft=texture2D(tFur,hUv).rgb; float hh=mix(ft.r,ft.g,step(.5,vFur.z)); vec3 hm=texture2D(tMask,vHd,1.6).rgb; float full=vFur.w>.5?1.:vFur.w>.15?clamp(hm.r*1.5,0.,1.):clamp(hm.b*1.25,0.,1.); float th=vFur.x*.90+(1.-full)*.85; if(full<.06) discard; float ed=hh-th; diffuseColor.a=vFur.w>.5?1.:clamp(ed/max(fwidth(hh),.02)+.5,0.,1.); if(diffuseColor.a<.08) discard;
      diffuseColor.rgb=(uHair+.004)*(.45+1.5*vFur.x*vFur.x)*(.72+.56*ft.b);`,{fx:faceUni(M),grey:true,normal:'normal=humBump(normal,-vViewPosition,hh*.0008);'});
}
function eyeMaterial(M){   // both eyes of the picture have their middle at a known place: the iris is coloured from there, the lid shades the top, a lamp is reflected in it
  const X=faceUni(M), m=new THREE.MeshStandardMaterial({roughness:.22,metalness:0,skinning:true,envMapIntensity:.35});
  return humPatch(m,'eye',{tEye:hU(humTex('eye.jpg')),uGaze:X.uGaze,uEye:X.uEye},'varying vec2 hUv; uniform vec2 uGaze; uniform vec3 uEye; vec3 gazeTurn(vec3 v){ float c=cos(uGaze.y),s=sin(uGaze.y); v=vec3(v.x,v.y*c+v.z*s,v.z*c-v.y*s); c=cos(uGaze.x); s=sin(uGaze.x); return vec3(v.x*c+v.z*s,v.y,v.z*c-v.x*s); }','hUv=uv; { vec3 ec=vec3(position.x>0.?uEye.x:-uEye.x,uEye.yz); transformed=ec+gazeTurn(transformed-ec); }','varying vec2 hUv; uniform sampler2D tEye;',`
    vec2 ec=hUv.x+hUv.y>1.?vec2(.705,.703):vec2(.291,.291), e=(hUv-ec)/.113; float e0=length(e); e*=(e0<.82?1.2195:e0<1.7?(1.+(e0-.82)*.7955)/e0:1.);   // a real iris is a little smaller than the one in the picture
    vec3 ey=pow(texture2D(tEye,ec+e*.113).rgb,vec3(2.2)); float er=length(e), fib=clamp(dot(ey,vec3(.55,.30,.15))*9.,0.,1.), lid=mix(.46,1.,smoothstep(1.15,-.10,e.y));
    vec3 iris=mix(vec3(.026,.010,.004),vec3(.150,.066,.025),fib)*mix(1.25,.40,smoothstep(.45,1.,er)); iris*=smoothstep(.30,.40,er); vec3 white=mix(vec3(dot(ey,vec3(.3,.6,.1))),ey,.7)*vec3(.90,.88,.87)*(1.-.30*smoothstep(1.2,2.0,er));
    diffuseColor.rgb=mix(iris,white,smoothstep(.95,1.06,er))*lid*mix(.55,1.,hAO); float glint=smoothstep(.20,.10,length((e-vec2(-.30,.30))*vec2(1.,1.15)))*smoothstep(.15,.5,hAO);`,{grey:true,end:'gl_FragColor.rgb+=vec3(.95,.93,.90)*glint;'}); }
function faceMaterial(M){ const m=new THREE.MeshStandardMaterial({roughness:.8,metalness:0,skinning:true,transparent:true,depthWrite:false,side:THREE.DoubleSide,envMapIntensity:.3}); m.polygonOffset=true; m.polygonOffsetFactor=-1; m.polygonOffsetUnits=-2;
  return humPatch(m,'face',{tFace:hU(humTex('face.png')),uHair:hU(humColor(M.haircol))},'varying vec2 hUv;','hUv=uv;','varying vec2 hUv; uniform sampler2D tFace; uniform vec3 uHair;',`diffuseColor.rgb=uHair*.7+.002; float la=step(.5,hUv.x)*step(hUv.x,.75)*step(hUv.y,.5), lo=step(hUv.y,.234)*(1.-step(hUv.x,.66)*step(.2,hUv.y));   // brows as they are, lashes of a man: short above, hardly any below
    diffuseColor.a=pow(texture2D(tFace,hUv).a,.72)*mix(.95,mix(.55,.16,lo),la);`,{fx:faceUni(M),grey:true,end:'gl_FragColor.rgb=min(gl_FragColor.rgb,diffuseColor.rgb*1.15);'}); }
function mouthMaterial(M){ const m=new THREE.MeshStandardMaterial({roughness:.42,metalness:0,skinning:true,envMapIntensity:.30});   // teeth and tongue: wet, and the darker the further back
  return humPatch(m,'mouth',{},'attribute vec4 aCol; varying vec4 vCol;','vCol=aCol;','varying vec4 vCol;','diffuseColor.rgb=pow(vCol.rgb,vec3(2.2))*mix(.22,.86,hAO);',{fx:faceUni(M),grey:true}); }
function starMaterial(M){ const u={tHead:hU(null),uTint:hU(new THREE.Vector3(...M.tint.map((t,i)=>t*HUM.S.meta.ref[i]))),tFur:hU(humTex('fur.png',{linear:true,repeat:true})),uSss:hU(new THREE.Vector3(.27,.12,.075)),uSweat:HUM.sweat||(HUM.sweat=hU(0.25))};   // aFade: the colour of the body's own skin there, and how much of the photo is seen
  u.tHead.value=humTex(`${M.star}_head.jpg`,{base:'assets/heads/'});
  const m=new THREE.MeshStandardMaterial({roughness:.6,metalness:0,skinning:true,side:THREE.DoubleSide,envMapIntensity:.50}); m.alphaToCoverage=true;   // both sides: the ears of these models have small holes, through which their own back shows, not the hair behind
  return humPatch(m,'star',u,'attribute vec4 aFade; varying vec4 vFade; varying vec2 hUv;','hUv=uv; vFade=aFade;','varying vec2 hUv; varying vec4 vFade; uniform sampler2D tHead,tFur; uniform float uSweat; uniform vec3 uTint,uSss;'+HUM_BUMP,`
    diffuseColor.a=smoothstep(.02,.20,vFade.a); if(diffuseColor.a<.02) discard; float fw=smoothstep(.16,.80,vFade.a), pore=texture2D(tFur,hUv*60.).b*.6+texture2D(tFur,hUv*190.).r*.4; vec3 hd=pow(texture2D(tHead,hUv).rgb,vec3(2.2)), sk=vFade.rgb*2.*uTint; float lum=dot(sk,vec3(.3,.6,.1)), hr=1.-smoothstep(.02,.10,dot(hd,vec3(.3,.6,.1))); vec3 fair=mix(vec3(1.),vec3(.88,.80,.73),smoothstep(.26,.60,lum));
    vec3 fh=texture2D(tFur,hUv*22.).rgb; hd*=mix(1.,.45+.95*fh.r*fh.r+.25*fh.b,hr); diffuseColor.rgb=mix(sk*(.90+.20*pore),hd,fw)*fair;`,
    {fx:faceUni(M),light:HUM_SKIN_LIGHT,rough:'roughnessFactor=mix(mix(.66-.10*uSweat,.58,fw),.96,hr*fw)+(pore-.5)*.24;',normal:'normal=humBump(normal,-vViewPosition,(pore*.00035+fh.r*hr*fw*.0012)*smoothstep(2.2,.5,length(vViewPosition)*.25));'}); }
const _suitM={};
function suitMaterial(M){ const n=M.key==='ref1'?1:0; if(_suitM[n]) return _suitM[n]; const m=new THREE.MeshStandardMaterial({roughness:.85,metalness:0,skinning:true,side:THREE.DoubleSide,map:humTex(n?'ref_suit1.jpg':'ref_suit.jpg'),normalMap:humTex('ref_suit_n.jpg',{linear:true})});
  return _suitM[n]=humPatch(m,'suit',{uSss:hU(new THREE.Vector3(.06,.05,.05))},'','','uniform vec3 uSss;','#include <map_fragment>',{grey:true,light:HUM_SKIN_LIGHT}); }

let _weave=null;
function weaveTex(){   // breathable mesh: rows of small holes between knitted ribs. R: height
  if(_weave) return _weave; const n=64, c=document.createElement('canvas'); c.width=c.height=n; const g=c.getContext('2d'), im=g.createImageData(n,n);
  for(let y=0;y<n;y++) for(let x=0;x<n;x++){ let h=1; for(const [cx,cy] of [[0,0],[32,0],[64,0],[16,16],[48,16],[0,32],[32,32],[64,32],[16,48],[48,48],[0,64],[32,64],[64,64]]){ const d=Math.hypot((x-cx)/7.5,(y-cy)/6); h=Math.min(h,Math.max(0,Math.min(1,(d-.35)*1.5))); } h=h*.85+.15*(.5+.5*Math.sin(x*Math.PI/4)); const i=(y*n+x)*4; im.data[i]=im.data[i+1]=im.data[i+2]=h*255; im.data[i+3]=255; }
  g.putImageData(im,0,0); _weave=new THREE.CanvasTexture(c); _weave.wrapS=_weave.wrapT=THREE.RepeatWrapping; _weave.anisotropy=8; return _weave;
}
let _fold=null;
function foldTex(){   // long soft creases, tileable. R: height
  if(_fold) return _fold; const W=256,H=256,c=document.createElement('canvas'); c.width=W; c.height=H; const g=c.getContext('2d'), im=g.createImageData(W,H); let seed=11; const R=()=>(seed=(seed*16807)%2147483647)/2147483647;
  const lat=(nx,ny)=>{ const a=Array.from({length:nx*ny},R); return (u,v)=>{ u=((u%1)+1)%1*nx; v=((v%1)+1)%1*ny; const i=Math.floor(u),j=Math.floor(v),f=u-i,h=v-j,s=f*f*(3-2*f),t=h*h*(3-2*h),q=(x,y)=>a[(y%ny)*nx+x%nx]; return (q(i,j)*(1-s)+q(i+1,j)*s)*(1-t)+(q(i,j+1)*(1-s)+q(i+1,j+1)*s)*t; }; };
  const a=lat(14,3), b=lat(29,5), w=lat(4,4); for(let y=0;y<H;y++) for(let x=0;x<W;x++){ const u=x/W, v=y/H, k=(w(u,v)-.5)*.14, r=1-Math.abs(a(u+k,v)*2-1), q=1-Math.abs(b(u+k*1.4,v+.3)*2-1), h=Math.pow(r,1.6)*.72+Math.pow(q,1.5)*.28, i=(y*W+x)*4; im.data[i]=im.data[i+1]=im.data[i+2]=h*255; im.data[i+3]=255; }
  g.putImageData(im,0,0); _fold=new THREE.CanvasTexture(c); _fold.wrapS=_fold.wrapT=THREE.RepeatWrapping; _fold.anisotropy=8; return _fold;
}
const _num={};
function kitNumbers(p,T){   // left half: chest (word mark, number); right half: back (name, number)
  const K=T.cloth||T, key=p.team+'|'+p.num+'|'+p.name; if(_num[key]) return _num[key];
  const c=document.createElement('canvas'); c.width=1024; c.height=512; const g=c.getContext('2d'); g.textAlign='center'; g.textBaseline='middle'; g.lineJoin='round';
  const F=(w,s)=>`${w} ${s}px Oswald, "Arial Narrow", Impact, sans-serif`, put=(t,x,y,f,lw,mw)=>{ g.font=f; const m=g.measureText(t).width, k=mw&&m>mw?mw/m:1; g.save(); g.translate(x,y); g.scale(k,1); if(lw){ g.lineWidth=lw; g.strokeStyle=K.dark; g.strokeText(t,0,0); } g.fillStyle=K.trim; g.fillText(t,0,0); g.restore(); };
  g.clearRect(0,0,1024,512);
  { const w=T.word||'', cx=256; g.font=F(700,86); const W0=g.measureText(w).width+w.length*4, k=Math.min(1,330/W0); let x=cx-W0*k/2; for(const ch of w){ const cw=(g.measureText(ch).width+4)*k, u=(x+cw/2-cx)/165; g.save(); g.translate(x+cw/2,174+u*u*16); g.rotate(u*.10); g.scale(k,1); g.lineWidth=12; g.strokeStyle=K.dark; g.strokeText(ch,0,0); g.fillStyle=K.trim; g.fillText(ch,0,0); g.restore(); x+=cw; } }
  put(String(p.num),256,294,F(700,166),16,222); put(p.name,768,128,'800 56px "PingFang SC","Noto Sans SC","Microsoft YaHei",sans-serif',0,300); put(String(p.num),768,292,F(700,244),20,310);
  const t=new THREE.CanvasTexture(c); t.encoding=THREE.sRGBEncoding; t.anisotropy=8; t.premultiplyAlpha=false; return _num[key]=t;
}

// ---------- geometry ----------
function humGeo(F,n,shared,idx){
  const g=new THREE.BufferGeometry(), nor=F.raw(n+'_n'), N=nor.length/4, S=shared||F, pre=shared?'':n+'_';
  g.setAttribute('position',new THREE.BufferAttribute(F.num(n+'_p'),3)); const nn=new Int8Array(N*4), ao=new Uint8Array(N); nn.set(nor); for(let i=0;i<N;i++){ ao[i]=Math.max(0,nor[i*4+3])*2; nn[i*4+3]=0; }
  g.setAttribute('normal',new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(nn,4),3,0,true)); g.setAttribute('aAO',new THREE.BufferAttribute(ao,1,true));
  if(S.has(pre+'uv')) g.setAttribute('uv',new THREE.BufferAttribute(S.n(pre+'uv')===2&&S.raw(pre+'uv') instanceof Uint16Array?S.raw(pre+'uv'):S.num(pre+'uv'),2,S.raw(pre+'uv') instanceof Uint16Array));
  g.setAttribute('skinIndex',new THREE.BufferAttribute(S.raw(pre+'si'),4)); g.setAttribute('skinWeight',new THREE.BufferAttribute(S.raw(pre+'sw'),4,true)); g.setIndex(new THREE.BufferAttribute(shared?shared.raw(idx):F.raw(n+'_i'),1));
  if(F.has(n+'_x')) g.setAttribute('aFx',new THREE.BufferAttribute(new Float32Array(F.raw(n+'_x')),1)); g.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,1.15,0),1.95); g.boundingBox=new THREE.Box3(new THREE.Vector3(-1.6,-.6,-1.6),new THREE.Vector3(1.6,3.1,1.6)); return g;
}
function humBody(F){   // rest skeleton of one character in the form the kinematics use (22 joints, unit height)
  const S=HUM.S.meta, rest66=F.num('rest'), V3=i=>new THREE.Vector3(rest66[i*3],rest66[i*3+1],rest66[i*3+2]), rest=S.crep.map(V3), par=S.cpar, off=[], len=[], NB=22;
  for(let i=0;i<NB;i++){ const o=par[i]<0?rest[i].clone():rest[i].clone().sub(rest[par[i]]); off.push(o); len.push(o.length()); }
  const aimT=[], basisT=(dir,hn)=>{ const e1=dir.clone().normalize(), e2=hn.clone().addScaledVector(e1,-hn.dot(e1)).normalize(), e3=new THREE.Vector3().crossVectors(e1,e2); return new THREE.Matrix4().makeBasis(e1,e2,e3).transpose(); };
  for(const [cl,sd] of [[6,1],[10,-1]]){ aimT[cl+1]=basisT(off[cl+2],new THREE.Vector3(0,-sd,0)); aimT[cl+2]=basisT(off[cl+3],new THREE.Vector3(0,-sd,0)); aimT[cl+3]=basisT(new THREE.Vector3(sd,0,0),new THREE.Vector3(0,-1,0)); }
  for(const th of [14,18]){ aimT[th]=basisT(off[th+1],new THREE.Vector3(1,0,0)); aimT[th+1]=basisT(off[th+2],new THREE.Vector3(1,0,0)); }
  const tip=F.num('tip'), palm=Math.abs(tip[0])-Math.abs(rest[9].x);
  return {NB,rest,off,len,aimT,par,hand:palm,rest66:Array.from({length:66},(_,i)=>V3(i)),off66:Array.from({length:66},(_,i)=>S.parents[i]<0?V3(i):V3(i).sub(V3(S.parents[i]))),
    inv:(()=>{ const b=F.num('bind'), q=F.num('tq'), o=[]; for(let i=0;i<66;i++) o.push(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion(q[i*4],q[i*4+1],q[i*4+2],q[i*4+3])).multiply(new THREE.Matrix4().makeTranslation(-b[i*3],-b[i*3+1],-b[i*3+2]))); return o; })(),
    fax:(()=>{ const a=F.num('faxis'), o=[]; for(let i=0;i<66;i++) o.push(new THREE.Vector3(a[i*3],a[i*3+1],a[i*3+2])); return o; })(),d:{v:3,regions:{}},clips:null};
}
// a skeleton that is just a texture of 66 matrices, in the player's own frame
class HumSkeleton{ constructor(){ this.bones=[]; this.boneInverses=[]; this.boneTextureSize=20; this.boneMatrices=new Float32Array(20*20*4); this.boneTexture=new THREE.DataTexture(this.boneMatrices,20,20,THREE.RGBAFormat,THREE.FloatType); this.frame=-1; this.dirty=true; }
  update(){ if(this.dirty){ this.boneTexture.needsUpdate=true; this.dirty=false; } } dispose(){ this.boneTexture.dispose(); } }

function humLoadChar(key){
  const C=HUM.ch[key]||(HUM.ch[key]={}); if(C.p) return C.p;
  return C.p=humGet(key).then(F=>{ C.M=F.meta; C.fx=faceTable(F); C.B=humBody(F); C.geo={body:humGeo(F,'body',HUM.S,F.meta.index)}; { const g=C.geo.body, n=g.attributes.position.count; g.setAttribute('aCut',new THREE.BufferAttribute(F.has('body_c')?F.raw('body_c'):new Uint8Array(n),1,true)); }   // under cloth the skin steps back a little from the eye
    for(const n of ['kit','gear','suit','hair','star','eyes','face','mouth']) if(F.has(n+'_p')){ const g=C.geo[n]=humGeo(F,n);
      if(n==='kit') g.setAttribute('aKit',new THREE.BufferAttribute(F.raw('kit_k'),4,true)); if(n==='gear'||n==='mouth') g.setAttribute('aCol',new THREE.BufferAttribute(F.raw(n+'_c'),4,true));
      if(n==='hair'&&F.has('hair_f')){ g.setAttribute('aFur',new THREE.BufferAttribute(F.raw('hair_f'),4,true)); g.setAttribute('aHead',new THREE.BufferAttribute(F.raw('hair_h'),2,true)); } if(n==='star') g.setAttribute('aFade',new THREE.BufferAttribute(F.raw('star_f'),4,true)); }
    C.ready=true; return C; });
}
async function humLoad(){   // fails as a whole, and only where the real people cannot be used at all
  if(typeof DecompressionStream==='undefined') throw new Error('no gzip support');
  const keys=Object.values(HUM.KEY).concat(['ref0','ref1']), mot=humGet('motion'); mot.catch(()=>{}); HUM.S=await humGet('shared'); await Promise.all(keys.map(humLoadChar));
  for(const k of keys){ const M=HUM.ch[k].M; skinMaterial(M); if(M.card||!M.star) hairMaterial(M); if(M.star) starMaterial(M); } eyeMaterial(); suitMaterial(HUM.ch.ref0.M); suitMaterial(HUM.ch.ref1.M); faceMaterial(HUM.ch[keys[0]].M);   // asks for every picture
  await Promise.all(Object.values(HUM.tex).map(t=>t.ready)); motInit(await mot); await Promise.race([faceReady(),new Promise(f=>setTimeout(f,3000))]); HUM.ready=true;   // names and numbers are painted with the right typeface
}
function humKey(p){ return p.ref?(p.idx?'ref1':'ref0'):HUM.KEY[p.name]; }
function makeHumanRig(p){
  const key=humKey(p), C=HUM.ch[key]; if(!C||!C.ready) return null;
  const T=TEAMS[p.team], h=p.h, g=new THREE.Group(); (simRoot||scene).add(g);
  const R={g,skin:true,human:true,B:C.B,C,sk:new HumSkeleton(),meshes:{},fing:[new Float32Array(15),new Float32Array(15)],q66:Array.from({length:66},()=>new THREE.Quaternion()),p66:Array.from({length:66},()=>new THREE.Vector3()),sway:new THREE.Vector3(),swayV:new THREE.Vector3()};
  const mats={body:()=>skinMaterial(C.M),kit:()=>kitMaterial(p,T),gear:()=>gearMaterial(C.M),suit:()=>suitMaterial(C.M),hair:()=>hairMaterial(C.M),star:()=>starMaterial(C.M),eyes:()=>eyeMaterial(C.M),face:()=>faceMaterial(C.M),mouth:()=>mouthMaterial(C.M)};
  const I=new THREE.Matrix4();
  for(const n in C.geo){ const m=new THREE.SkinnedMesh(C.geo[n],C.mat&&C.mat[n]||mats[n]()); (C.mat||(C.mat={}))[n]=m.material; m.bindMode='detached'; m.bind(R.sk,I); m.castShadow=n!=='eyes'&&n!=='face'&&n!=='mouth'; m.receiveShadow=n!=='mouth'; m.renderOrder=n==='face'?2:0; if(n==='eyes'||n==='face') m.receiveShadow=true; R.meshes[n]=m; g.add(m); }
  R.head=new THREE.Group(); g.add(R.head); R.headPivot=new THREE.Group(); R.head.add(R.headPivot); R.h=h; { const r=C.B.rest66; R.sole=[r[58].y*h-.012,r[59].y*h-.012]; } SOFT.rigs.add(R); return R;
}

// ---------- 22 joints -> 66 bones ----------
const _hq=Array.from({length:12},()=>null);
function humSolve(p,R,pos,Q){   // pos (metres, player frame) and Q (rotation away from the T-pose) of the 22 game joints
  if(!_hq[0]) for(let i=0;i<12;i++) _hq[i]=new THREE.Quaternion();
  const B=R.B, h=p.h, q=R.q66, P=R.p66, off=B.off66, par=HUM.S.meta.parents, ID=_hq[11].set(0,0,0,1);
  const chain=i=>P[i].copy(off[i]).multiplyScalar(h).applyQuaternion(q[par[i]]).add(P[par[i]]);
  // trunk
  q[0].copy(Q[0]); P[1].copy(pos[0]); q[1].copy(Q[0]).slerp(Q[1],.5); P[0].copy(B.rest66[0]).sub(B.rest66[1]).multiplyScalar(h).applyQuaternion(Q[0]).add(pos[0]);
  q[2].copy(Q[1]); q[3].copy(Q[2]); q[4].copy(Q[3]); q[5].copy(Q[3]); P[2].copy(pos[1]); P[3].copy(pos[2]); P[4].copy(pos[3]); chain(5);
  q[6].copy(Q[3]).slerp(Q[5],.30); q[7].copy(Q[3]).slerp(Q[5],.58); q[8].copy(Q[3]).slerp(Q[5],.82); q[9].copy(Q[5]); P[6].copy(pos[4]); chain(7); chain(8); chain(9);
  const twist=(out,rel,sd)=>{ out.set(rel.x,0,0,rel.w); if(out.lengthSq()<1e-9) return out.set(0,0,0,1); out.normalize(); if(out.w<0) out.set(-out.x,0,0,-out.w); return out; };   // the part of a rotation that turns the bone about its own length
  for(let s=0;s<2;s++){
    const c=s?10:6, b=s?32:10, cl=q[b], rel=_hq[0], tw=_hq[1], sw=_hq[2], t=_hq[3];
    cl.copy(Q[c]); P[b].copy(pos[c]); rel.copy(cl).invert().multiply(Q[c+1]); twist(tw,rel); sw.copy(rel).multiply(t.copy(tw).invert());   // shoulder: rel = swing * twist
    q[b+1].copy(ID).slerp(sw,.28).premultiply(cl); chain(b+1);
    q[b+2].copy(sw).multiply(t.copy(ID).slerp(tw,.40)).premultiply(cl); P[b+2].copy(pos[c+1]); q[b+3].copy(Q[c+1]); P[b+3].copy(off[b+3]).multiplyScalar(h).applyQuaternion(Q[c+1]).add(P[b+2]);
    rel.copy(Q[c+2]).invert().multiply(Q[c+3]); twist(tw,rel); q[b+4].copy(Q[c+2]).multiply(t.copy(ID).slerp(tw,.18)); P[b+4].copy(pos[c+2]); q[b+5].copy(Q[c+2]).multiply(t.copy(ID).slerp(tw,.72)); P[b+5].copy(off[b+5]).multiplyScalar(h).applyQuaternion(Q[c+2]).add(P[b+4]);
    q[b+6].copy(Q[c+3]); P[b+6].copy(pos[c+3]);
    const F=R.fing[s], sd=s?-1:1; for(let f=0;f<5;f++) for(let j=0;j<3;j++){ const i=b+7+f*3+j, a=F[f*3+j]; q[i].setFromAxisAngle(B.fax[i],a); if(j===0&&f>0) q[i].premultiply(t.setFromAxisAngle(_up,sd*(f-2.4)*-.055*(R.spread?.[s]??1))); q[i].premultiply(q[par[i]]); chain(i); }
    const l=s?18:14, d=s?60:54;   // leg: hip twist spreads down the thigh, foot twist up the shin
    rel.copy(Q[0]).invert().multiply(Q[l]); t.set(0,rel.y,0,rel.w); if(t.lengthSq()>1e-9) t.normalize(); else t.set(0,0,0,1); if(t.w<0) t.set(0,-t.y,0,-t.w); sw.copy(rel).multiply(_hq[4].copy(t).invert());
    q[d].copy(sw).multiply(_hq[4].copy(ID).slerp(t,.45)).premultiply(Q[0]); P[d].copy(pos[l]); q[d+1].copy(Q[l]); P[d+1].copy(off[d+1]).multiplyScalar(h).applyQuaternion(Q[l]).add(P[d]);
    q[d+2].copy(Q[l+1]); P[d+2].copy(pos[l+1]); rel.copy(Q[l+1]).invert().multiply(Q[l+2]); t.set(0,rel.y,0,rel.w); if(t.lengthSq()>1e-9) t.normalize(); else t.set(0,0,0,1); if(t.w<0) t.set(0,-t.y,0,-t.w);
    q[d+3].copy(Q[l+1]).multiply(_hq[4].copy(ID).slerp(t,.5)); P[d+3].copy(off[d+3]).multiplyScalar(h).applyQuaternion(Q[l+1]).add(P[d+2]); q[d+4].copy(Q[l+2]); P[d+4].copy(pos[l+2]); q[d+5].copy(Q[l+3]); P[d+5].copy(pos[l+3]);
  }
  humMatrices(R,h);
  R.head.position.copy(P[9]); R.head.quaternion.copy(q[9]);
}
// The shorts hang from the thighs and the jersey from the shoulders: each is a weight on a soft spring that is pulled along, swings past and is held back by the air.
const CLOTH=[[54,56,.85],[60,62,.85],[4,2,.7]];
function humCloth(p,R,dt){
  const K=R.meshes.kit; if(!K||!K.material.userData.sway) return; const g=R.g.position, yaw=R.g.rotation.y, c=Math.cos(yaw), s=Math.sin(yaw), S=R.cloth||(R.cloth=CLOTH.map(()=>({x:0,y:0,z:0,vx:0,vy:0,vz:0,tx:0,ty:0,tz:0,on:false})));
  CLOTH.forEach(([a,b,k],i)=>{ const A=R.p66[a], B=R.p66[b], o=S[i], lx=A.x+(B.x-A.x)*k, ly=A.y+(B.y-A.y)*k, lz=A.z+(B.z-A.z)*k, tx=g.x+c*lx+s*lz, ty=g.y+ly, tz=g.z-s*lx+c*lz, u=K.material.userData.sway[i];
    if(dt<=0){ if(!o.on) u.set(0,0,0); return; }
    if(!o.on||Math.hypot(tx-o.tx,ty-o.ty,tz-o.tz)>.6){ Object.assign(o,{x:tx,y:ty,z:tz,vx:0,vy:0,vz:0,on:true}); }
    else { const n=Math.max(1,Math.ceil(dt*120)), h=dt/n, wx=(tx-o.tx)/dt, wy=(ty-o.ty)/dt, wz=(tz-o.tz)/dt; for(let j=1;j<=n;j++){ const f=j/n, W=i===2?420:240, D=i===2?14:9;
        o.vx+=(W*(o.tx+(tx-o.tx)*f-o.x)+D*(wx-o.vx)-2.2*o.vx)*h; o.vy+=(W*(o.ty+(ty-o.ty)*f-o.y)+D*(wy-o.vy)-2.2*o.vy)*h; o.vz+=(W*(o.tz+(tz-o.tz)*f-o.z)+D*(wz-o.vz)-2.2*o.vz)*h; o.x+=o.vx*h; o.y+=o.vy*h; o.z+=o.vz*h; } }
    o.tx=tx; o.ty=ty; o.tz=tz; const ox=o.x-tx, oy=(o.y-ty)*.7, oz=o.z-tz, q=1/(1+Math.hypot(ox,oy,oz)/.085); u.set((c*ox-s*oz)*q,oy*q,(s*ox+c*oz)*q); });
}
function humMatrices(R,h){
  const M=R.sk.boneMatrices, inv=R.B.inv;
  for(let i=0;i<66;i++){ const q=R.q66[i], P=R.p66[i], e=inv[i].elements, x=q.x,y=q.y,z=q.z,w=q.w, o=i*16;
    const r00=(1-2*(y*y+z*z))*h,r01=2*(x*y-z*w)*h,r02=2*(x*z+y*w)*h, r10=2*(x*y+z*w)*h,r11=(1-2*(x*x+z*z))*h,r12=2*(y*z-x*w)*h, r20=2*(x*z-y*w)*h,r21=2*(y*z+x*w)*h,r22=(1-2*(x*x+y*y))*h;
    for(let c=0;c<4;c++){ const a=e[c*4],b=e[c*4+1],d=e[c*4+2]; M[o+c*4]=r00*a+r01*b+r02*d+(c===3?P.x:0); M[o+c*4+1]=r10*a+r11*b+r12*d+(c===3?P.y:0); M[o+c*4+2]=r20*a+r21*b+r22*d+(c===3?P.z:0); M[o+c*4+3]=c===3?1:0; } }
  R.sk.dirty=true;
}
// finger curls (radians per joint, thumb first): relaxed, on the ball, open hand, loose fist while running, snapped follow-through
const HAND_POSE={ relax:[.10,.18,.12, .22,.34,.20, .28,.42,.24, .34,.48,.28, .40,.52,.30], ball:[-.20,.12,.10, .06,.24,.16, .08,.26,.18, .10,.27,.18, .12,.28,.18], open:[-.12,.05,.04, .02,.08,.05, .03,.10,.06, .05,.12,.07, .08,.15,.08],
  run:[.25,.40,.30, .62,.85,.45, .70,.92,.50, .76,.96,.52, .80,.98,.52], follow:[.05,.10,.06, .30,.28,.14, .36,.30,.15, .38,.32,.16, .36,.32,.16], reach:[-.10,.10,.08, .10,.20,.10, .14,.24,.12, .18,.28,.14, .22,.32,.16],
  fist:[.42,.62,.55, 1.30,1.62,.95, 1.36,1.66,1.0, 1.36,1.66,1.0, 1.32,1.62,1.0], point:[.42,.62,.50, -.02,.06,.04, 1.30,1.60,.95, 1.34,1.62,.95, 1.32,1.60,.95], three:[.45,.70,.55, -.04,.05,.03, -.02,.05,.03, .02,.08,.04, 1.25,1.55,.90], flat:[-.05,.06,.04, .02,.07,.04, .02,.08,.05, .03,.09,.06, .05,.12,.07] };
function humFingers(R,s,name,k){ const T=HAND_POSE[name]||HAND_POSE.relax, F=R.fing[s]; for(let i=0;i<15;i++) F[i]+=(T[i]-F[i])*k; }
