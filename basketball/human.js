// Real-looking people: loads the characters made by tools/human (MakeHuman CC0 assets, see assets/CREDITS.md) and drives them.
// Every character: skin, uniform, shoes and bands, hair, eyes, brows. 66 bones bend the mesh; the game animates 22 joints and
// the rest (spine, twist of the limbs, fingers) follows from them.
'use strict';
const HUM={lean:{maxiao:1.4,leiming:1.4,baotie:1.2,sga:.7,curry:.75,wemby:.75,jokic:.35,lebron:1.3,durant:.75,ref0:.45,ref1:.35,coach0:.3,coach1:.3},   // how clearly muscles and veins show under the skin (everybody else 1.15)
  ready:false,failed:false,S:null,ch:{},tex:{},base:'assets/human/',rel:85,build:15,loaded:0,total:36.23e6,trouble:0,   // build: raise it with every new build of the files; total: bytes of all files; trouble: requests in a row that failed
  skins:{},
  NEW:new Set('gaoxiang maxiao songyu heqing hanxiao luyuan baotie chengfeng ouyang jiangbei leiming'.split(' ')),   // made anew for version 17, under a new file name: who has the other files does not load them again
  KEY:{'库里':'curry','亚历山大':'sga','文班亚马':'wemby','高翔':'gaoxiang','马骁':'maxiao','宋屿':'songyu','贺擎':'heqing','韩啸':'hanxiao','陆远':'luyuan','包铁':'baotie','程锋':'chengfeng','欧阳岳':'ouyang','江北':'jiangbei','雷鸣':'leiming','约基奇':'jokic','詹姆斯':'lebron','杜兰特':'durant'}};

// ---------- files ----------
function humDense(b,o,n,kind){   // the numbers of dense() in tools/human/pack.py put back in order
  const N=o.length, R=N/n, two=o.BYTES_PER_ELEMENT===2; for(let c=0,i=0;c<n;c++) for(let r=0,v=0,k=c;r<R;r++,k+=n,i++){ const z=two?b[i]|b[N+i]<<8:b[i], x=z&1?-(z+1>>1):z>>1; if(kind===1||kind===3&&c===0){ v+=x; o[k]=v; } else o[k]=kind===3?o[k-c]+x:x; }
  return o;
}
function humTris(b,n){   // a list of triangles from tris() in tools/human/lod.mjs, n corners long. b: a byte for every triangle: which of the last edges it hangs on, which of the last corners it takes; behind them the corners that were not among those
  const o=new Uint16Array(n), E=new Uint32Array(16), V=new Uint16Array(16); let d=n/3, e=0, v=0, last=0;
  const get=k=>{ if(k<14) return V[v-1-k&15]; if(k===14) last++; else{ let x=0, s=0, c; do{ c=b[d++]; x|=(c&127)<<s; s+=7; }while(c>127); last+=x&1?-(x+1>>1):x>>1; } return V[v++&15]=last; };
  for(let i=0;i<n;i+=3){ const q=b[i/3], w=q>>4; let x, y, z; if(w<15){ const u=E[e-1-w&15]; x=u>>>16; y=u&65535; z=get(q&15); } else{ const h=b[d++]; x=get(q&15); y=get(h>>4); z=get(h&15); E[e++&15]=y<<16|x; } E[e++&15]=z<<16|y; E[e++&15]=x<<16|z; o[i]=x; o[i+1]=y; o[i+2]=z; }
  return o;
}
function humUnpack(buf){
  const dv=new DataView(buf), n=dv.getUint32(0,true), h=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,n))), base=4+n, T={Int8:Int8Array,Uint8:Uint8Array,Int16:Int16Array,Uint16:Uint16Array,Uint32:Uint32Array,Float32:Float32Array}, MX={Int8:127,Uint8:255,Int16:32767,Uint16:65535};
  const raw=k=>{ const a=h.a[k]; return a.z===5?humTris(new Uint8Array(buf,base+a.o,a.b),a.c):a.z?(a.v||(a.v=humDense(new Uint8Array(buf,base+a.o,a.c*T[a.t].BYTES_PER_ELEMENT),new T[a.t](a.c),a.z===3?3:a.n,a.z))):new T[a.t](buf,base+a.o,a.c); };
  return {meta:h.meta,has:k=>k in h.a,n:k=>h.a[k].n,raw,
    num:k=>{ const a=h.a[k], r=raw(k); if(a.s===undefined) return a.t==='Float32'?r:Float32Array.from(r); const o=new Float32Array(a.c), m=a.s/MX[a.t]; for(let i=0;i<o.length;i++) o[i]=r[i]*m; return o; }};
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
// One file, opened by read(bytes), which throws if they are not whole. A line that breaks or falls silent is no reason to give up: the file is asked for again, with bounded retries so the queue cannot stall forever.
// Only a file that is really not there, or cannot be read even when it is whole, ends the attempt.
async function humFile(path,read){
  const c=await Promise.race([store(),new Promise(f=>setTimeout(f,3000,null))]), key='https://courtside.invalid/'+path;
  if(c) try{ const h=await c.match(key); if(h){ const b=await h.arrayBuffer(), v=await read(b); HUM.loaded+=b.byteLength; return v; } }catch(_){ c.delete(key).catch(()=>{}); }
  return inLine(async()=>{ let bad=0; for(let i=0;;i++){
    const ac=new AbortController(); let quiet=0, got=0, b=null; const came=n=>{ got+=n; HUM.loaded+=n; clearTimeout(quiet); quiet=setTimeout(()=>ac.abort(),15000); };
    try{ came(0); const r=await fetch(path+'?v='+HUM.build+(i?'.'+i:''),{signal:ac.signal}); if(!r.ok){ if(r.status<500&&r.status!==408&&r.status!==429) bad++; throw new Error(path+' '+r.status); }
      b=await humBytes(r,came); clearTimeout(quiet); const v=await read(b); store().then(c=>c&&c.put(key,new Response(new Blob([b])))).catch(()=>{}); HUM.trouble=0; return v; }
    catch(e){ clearTimeout(quiet); HUM.loaded-=got; if(b) bad++; if(bad>2||i>=4) throw e; HUM.trouble++; await new Promise(f=>{ const t=setTimeout(f,Math.min(5000,500*2**i)); addEventListener('online',()=>{ clearTimeout(t); f(); },{once:true}); }); }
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
vec3 humSlope(vec3 N,vec3 vp,vec2 d,float most){ vec3 sx=dFdx(vp),sy=dFdy(vp); vec3 r1=cross(sy,N),r2=cross(N,sx); float det=dot(sx,r1); vec3 g=sign(det)*(d.x*r1+d.y*r2); float a=abs(det); g*=min(1.,most*a/max(length(g),1e-12)); return normalize(N-g/max(a,1e-20)); }   // d: how much higher the next pixel is, to the right and above
vec3 humSlope(vec3 N,vec3 vp,vec2 d){ return humSlope(N,vp,d,.55); }   // never steeper than 29 degrees: seen from the side, skin and cloth would sparkle
vec3 humFold(vec3 N,vec3 vp,vec2 d){ vec3 sx=dFdx(vp),sy=dFdy(vp),r1=cross(sy,N),r2=cross(N,sx); float det=dot(sx,r1); return normalize(N*max(abs(det),1e-12)-(d.x*r1+d.y*r2)*sign(det)); }   // the same without that bound
vec3 humBump(vec3 N,vec3 vp,float h){ return humSlope(N,vp,vec2(dFdx(h),dFdy(h))); }
float humBrush(sampler2D t,vec2 uv){ return texture2D(t,uv).r; }`;
// light that enters the skin and leaves it a little further on: the shadow side turns warm instead of grey
const HUM_SKIN_LIGHT=`
#define GFX_BACK -.5
const float uTerm=.040;
void RE_Direct_Skin(const in IncidentLight L,const in GeometricContext g,const in PhysicalMaterial m,inout ReflectedLight r){
  #ifdef HUM_WET
  vec3 w=uSss*(1.-.45*gFace);   // in the face the light creeps less far, or every hollow glows orange
  #else
  vec3 w=uSss;
  #endif
  float nl=dot(g.normal,L.direction); vec3 d=(vec3(nl)+w)/(1.+w); d=.5*(d+sqrt(d*d+uTerm))/(1.+w); vec3 irr=L.color*d*(distance(L.direction,directionalLights[0].direction)<.001?smoothstep(-.5,-.3,nl):1.);   // no kink where the light ends: on a cheek a kink reads as the edge of a stain. Of the lamp that throws the shadows nothing is left where gfx.js stops asking for them (GFX_BACK): in an armpit that edge was a grey patch
  #ifndef PHYSICALLY_CORRECT_LIGHTS
  irr*=PI;
  #endif
  r.directDiffuse+=irr*BRDF_Diffuse_Lambert(m.diffuseColor);
  #ifdef HUM_WET
  vec3 sn=wetN;   // a drop of sweat shines on its own, the skin under it stays as it is
  #else
  vec3 sn=g.normal;
  #endif
  float sl=dot(sn,L.direction); if(sl<=0.) return; vec3 is=L.color*min(sl,1.);
  #ifndef PHYSICALLY_CORRECT_LIGHTS
  is*=PI;
  #endif
  #ifdef HUM_CLOTH
  r.directSpecular+=is*BRDF_Specular_GGX(L,g.viewDir,sn,m.specularColor,m.specularRoughness);   // plain cloth has no oil on it that shines on its own
  #else
  r.directSpecular+=is*(BRDF_Specular_GGX(L,g.viewDir,sn,m.specularColor,m.specularRoughness)*.82+BRDF_Specular_GGX(L,g.viewDir,sn,m.specularColor,max(m.specularRoughness*.60,.12))*.18);
  #endif
}
#undef RE_Direct
#define RE_Direct RE_Direct_Skin
`;
// ---------- from the stands ----------
// In a game the camera stands fourteen to thirty metres away. Pores, threads and drops of sweat are finer there than a point of the picture, and yet they were asked for at every point; and since the triangles of a man are only
// some five points large there, the chip goes over his points three or four times (quadcost.js): the ten men cost more than the whole floor. So skin, cloth and shoes have a second program for these shots (humNear says when).
// What changes slowly over a body is worked out at the corners there: the light from all round and what is mirrored, both with the shade the limbs throw on each other, the way to the eye and the direction half way between it and
// each lamp. At the points of the picture the same sums are left as above, written out for these three lamps: d the light that creeps round into the shade, s the shine.
// low, edge: as in HUM_FORM; shine, glass: how much of the shine and of the mirrored hall there is; rough: how rough the surface is for the latter; ao: the shade at a corner (float ao, vec3 k); two: how much of the shine is narrower than the rest; face: the light creeps less far in a face
const HUM_FAR_C=o=>`varying vec3 vE,vG,vH0,vH1,vH2,vFr,vF; varying vec4 vV;${o.vars||''}`;
const HUM_FAR_V=o=>`#define ENVMAP_TYPE_CUBE_UV
#include <cube_uv_reflection_fragment>
uniform sampler2D envMap; uniform float envMapIntensity,fogNear,fogFar; uniform vec3 ambientLightColor; struct DirectionalLight { vec3 direction; vec3 color; }; uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ]; struct HemisphereLight { vec3 direction; vec3 skyColor; vec3 groundColor; }; uniform HemisphereLight hemisphereLights[ NUM_HEMI_LIGHTS ];
${HUM_FAR_C(o)}${o.own||''}`;
const HUM_FAR_VM=o=>`
  { vec3 n=normalize(vNormal), v=normalize(vViewPosition); float ao=clamp(vAO,0.,1.); vec3 k; ${o.ao||'k=vec3(ao);'}
    vE=(ambientLightColor+mix(hemisphereLights[0].groundColor,hemisphereLights[0].skyColor,.5*dot(n,hemisphereLights[0].direction)+.5)+.95*envMapIntensity*textureCubeUV(envMap,(vec4(n,0.)*viewMatrix).xyz,1.).rgb)*k;
    vG=envMapIntensity*textureCubeUV(envMap,(vec4(mix(reflect(-v,n),n,${(o.rough*o.rough).toFixed(3)}),0.)*viewMatrix).xyz,${o.rough}).rgb*(ao*ao*${o.glass});
    vF=vec3(smoothstep(-.10,.75,dot(n,directionalLights[0].direction)),ao,${o.bend?o.bend+'*vViewPosition.z/projectionMatrix[1][1]':'0.'});${o.corner||''} vV=vec4(v,smoothstep(fogNear,fogFar,vViewPosition.z));
    vH0=normalize(directionalLights[0].direction+v); vH1=normalize(directionalLights[1].direction+v); vH2=normalize(directionalLights[2].direction+v); vec3 f=1.-clamp(vec3(dot(vH0,v),dot(vH1,v),dot(vH2,v)),0.,1.), g=f*f; vFr=.04+.96*g*g*f; }`;
const HUM_FAR_F=o=>`
  vec3 outgoingLight; float fe; { float rr=${o.bend===0?'roughnessFactor':'min(max(roughnessFactor,.0525)+vF.z,1.)'}, a1=rr*rr, a2=a1*a1, nv=clamp(dot(normal,vV.xyz),0.,1.); fe=1.-nv;
    vec3 nl=vec3(dot(normal,directionalLights[0].direction),dot(normal,directionalLights[1].direction),dot(normal,directionalLights[2].direction)), nh=vec3(dot(normal,vH0),dot(normal,vH1),dot(normal,vH2));
    gfxKey=1.; float lift=0.;
    #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
    lift=directionalLightShadows[0].shadowRadius; if(receiveShadow){ if(nl.x>-.5) gfxKey=max(humGraze(humShade(vDirectionalShadowCoord[0].xyz+vec3(0.,0.,directionalLightShadows[0].shadowBias)),nl.x),lift); else gfxKey=0.; }
    #endif
    vec3 c0=directionalLights[0].color*(gfxKey*smoothstep(-.5,-.3,nl.x)), c1=directionalLights[1].color, c2=directionalLights[2].color, dif;
    ${o.skin?`vec3 iw=1./(1.+uSss*(1.-.45*gFace)); { vec3 a=1.-iw*(1.-nl.x), b=1.-iw*(1.-nl.y), c=1.-iw*(1.-nl.z); dif=.5*iw*(c0*(a+sqrt(a*a+.04))+c1*(b+sqrt(b*b+.04))+c2*(c+sqrt(c*c+.04))); }`:`float iw=1./(1.+dot(uSss,vec3(.33333))); { vec3 d=1.-iw*(1.-nl); d=.5*iw*(d+sqrt(d*d+.04)); dif=c0*d.x+c1*d.y+c2*d.z; }`}
    vec3 p=clamp(nl,0.,1.), t=nh*nh, u=t*(a2-1.)+1., s=a2/(u*u);${o.two?' { float r2=max(rr*.6,.12); r2*=r2; r2*=r2; u=t*(r2-1.)+1.; s=s*'+(1-o.two).toFixed(2)+'+'+o.two.toFixed(2)+'*r2/(u*u); }':''} s*=vFr*p*.5/(mix(2.*nv*p,p+nv,.7*a1)+1e-4);
    float k4=1.-rr, a4=min(k4*k4,exp2(-9.28*nv))*k4-.0275*rr+.0425, sg=(.04+max(k4-.04,0.)*exp2((-5.55473*nv-6.98316)*nv))*(1.04-1.04*a4-.572*rr)+1.04*a4+.022*rr-.04;
    vec3 fk=vec3(1.)-${o.edge||'vec3(0.)'}*(fe*fe); outgoingLight=(diffuseColor.rgb*(dif*mix(vec3(1.),fk,fe)*mix(.45,1.,smoothstep(0.,.55,vF.y))+vE*hAO*fk*${o.low?`mix(${o.low},vec3(1.10),smoothstep(-.75,.80,dot(normal,viewMatrix[1].xyz)))`:'1.'})+(c0*s.x+c1*s.y+c2*s.z)*(smoothstep(.12,.6,vF.y)*${o.shine}${o.dull||''})+vG*(sg*hAO*hAO${o.dull||''}))*mix(1.,mix(.50+1.4*lift,1.,gfxKey),vF.x); }`;
// hair: every strand is a thin cylinder that shines across its length, once in the colour of the lamp and, a little further along, once in its own colour; light also seeps through from behind
const HAIR_LIFT=`const vec3 HAIR_LIFT=vec3(.0092,.0081,.0076); float hairEdge(float s,float f){ return pow(max(s-.035,0.)/.965,f); }
float hairFade(vec2 h,float b,float far){ float y=abs(h.y-.5); return smoothstep(.85,1.2,length((vec2(h.x,y)-vec2(.573,.231))/vec2(.100,.040)))*max(smoothstep(.09,.15,y)*max(b,smoothstep(.03,.38,far)),smoothstep(-.004,.020,y-.144-.10*max(h.x-.46,0.))*smoothstep(.198,.186,y)*smoothstep(.640,.47,h.x)); }
float beardFade(vec2 h,float far,float burn,float hair){ float y=abs(h.y-.5); return max(smoothstep(.04,.62,far),burn*smoothstep(-.004,.020,y-.144-.10*max(h.x-.46,0.))*smoothstep(.200,.184,y)*smoothstep(mix(.50,.36,hair),.64,h.x)*smoothstep(.86,.78,h.x)*mix(.8,1.,hair)); }`;   // black hair is not black; the soft rim of the mask far down the neck is not hair. beardFade: the stubble a full beard runs out in, a good centimetre of it all round, and in front of the ear up to the hair of the head (burn: whose beard gets that far; on a bald man it dies away on the way up). Without it a beard was a pad stuck to the chin. hairFade: where the barber has cut it down to stubble, in front of the ear, round it and down the nape (h: place in the box of the head, b: hair here, far: hair in the neighbourhood). Without it the hair ended like the rim of a wig
const HUM_HAIR_LIGHT=shine=>`
#define GFX_BACK -.5
void RE_Direct_Hair(const in IncidentLight L,const in GeometricContext g,const in PhysicalMaterial m,inout ReflectedLight r){
  float nl=dot(g.normal,L.direction), d=clamp((nl+.30)/1.30,0.,1.); vec3 c=L.color;
  #ifndef PHYSICALLY_CORRECT_LIGHTS
  c*=PI;
  #endif
  r.directDiffuse+=c*d*d*BRDF_Diffuse_Lambert(m.diffuseColor); vec3 h=normalize(L.direction+g.viewDir); float t1=dot(normalize(hT+g.normal*.10),h), t2=dot(normalize(hT-g.normal*.14),h), vis=smoothstep(-.10,.45,nl)*hOcc;
  r.directSpecular+=c*vis*${shine}*(pow(max(1.-t1*t1,0.),34.)*vec3(.0065)+pow(max(1.-t2*t2,0.),9.)*(m.diffuseColor*.24+.0010));
}
#undef RE_Direct
#define RE_Direct RE_Direct_Hair
`;
// What three.js works out at every point of a man although it changes nothing: the light of a light probe (this game has none: sixty-five instructions that add up to zero), and directions into the picture of the hall that are brought
// to length one twice, when textureCubeUV (hall.js) asks only where they point. One man's skin has 87 of 2162 instructions less without them, and not one point of the picture changes
const HUM_LEAN=[['lights_fragment_begin',[['irradiance += getLightProbeIrradiance( lightProbe, geometry );','']]],['envmap_physical_pars_fragment',[['inverseTransformDirection( geometry.normal, viewMatrix )','( vec4( geometry.normal, 0. ) * viewMatrix ).xyz'],['normalize( mix( reflectVec, normal, roughness * roughness) )','mix( reflectVec, normal, roughness * roughness )'],['inverseTransformDirection( reflectVec, viewMatrix )','( vec4( reflectVec, 0. ) * viewMatrix ).xyz']]]];
function humLean(f){ for(const [k,L] of HUM_LEAN) f=f.replace(`#include <${k}>`,()=>L.reduce((c,[x,y])=>c.replace(x,()=>y),THREE.ShaderChunk[k])); return f; }
const HUM_AO_FRAG=grey=>`
  reflectedLight.indirectDiffuse*=${grey?'hAO':'pow(vec3(hAO),vec3(.86,1.03,1.08))'}; reflectedLight.indirectSpecular*=hAO*hAO; reflectedLight.directSpecular*=smoothstep(.12,.6,hAO); reflectedLight.directDiffuse*=mix(.45,1.,smoothstep(.0,.55,hAO));`;

// Lamps hang high over the floor: what faces down gets little of the light that bounces about, and at the outline a body turns away and darkens. From the stands this is what makes an arm round and a chest a chest
const HUM_FORM=(low,edge)=>` { float fy=dot(geometry.normal,viewMatrix[1].xyz), fe=1.-saturate(dot(geometry.normal,geometry.viewDir)); vec3 fk=vec3(1.)-${edge}*fe*fe; reflectedLight.indirectDiffuse*=fk*mix(${low},vec3(1.10),smoothstep(-.75,.80,fy)); reflectedLight.directDiffuse*=mix(vec3(1.),fk,fe); }`;
// Limbs shade each other: a leg next to the other leg, an arm that hangs by the chest, the two legs of the shorts. Nine rods lie along the bones (HUM_RODS, humRodSet), and every corner of a mesh asks how much of its sky they take
// away: a rod of radius r at the distance l hides r/l of what lies straight before it. Such shade is soft, so it is counted at the corners and the points of the picture pay nothing. y: height at rest; it ends below the lowest
// corner of the heads of the stars (.871), so that no seam shows at the throat. uRod: one end, radius there | the way to the other end (a third thinner), 1/length2. uRodK: how strong, how much wider (cloth stands off), and how much stronger again from the stands, where it would not be seen otherwise
const HUM_ROD=n=>`uniform vec4 uRod[18]; uniform vec3 uRodK;
float humRods(vec3 p,vec3 n,float y,float z){ n=normalize(n)*uRodK.y; float o=0.; for(int i=0;i<${2*n};i+=2){ vec3 q=p-uRod[i].xyz, e=uRod[i+1].xyz; float t=clamp(dot(q,e)*uRod[i+1].w,0.,1.); q=e*t-q; o+=clamp((uRod[i].w-.32*t*uRod[i].w)*dot(n,q)/(dot(q,q)+1e-6),0.,1.); }
  return 1.-min(uRodK.x*mix(1.,uRodK.z,smoothstep(4.,12.,z))*o,.92)*(1.-smoothstep(.838,.868,y)); }
`;
const HUM_RODS=[[54,56,.092],[60,62,.092],[12,14,.052],[34,36,.052],[14,16,.045],[36,38,.045],[56,58,.058],[62,64,.058],[5,1,.155]], HUM_RODK=[new THREE.Vector3(1.1,1,2.3),new THREE.Vector3(1.2,1.3,2.3)];   // the joints at both ends (22 joints -> 66 bones) and the radius at the first, metres, of a man of 1.98 (the shirt and the shorts ask only the first six: shins and trunk do not shade them); uRodK of skin and shoes, of cloth
function humRodU(M,cloth){ const U=()=>hU(new Float32Array(72)); return {uRod:M?M.rod||(M.rod=U()):U(),uRodK:hU(HUM_RODK[cloth?1:0])}; }   // M: whose rods (nobody's: none, the men on the bench of crowd.js)
function humRodSet(R){ const U=R.C.M&&R.C.M.rod; if(!U) return; const P=R.p66, k=R.h/1.98, V=U.value; for(let i=0,o=0;i<9;i++,o+=8){ const L=HUM_RODS[i], a=P[L[0]], b=P[L[1]], x=b.x-a.x, y=b.y-a.y, z=b.z-a.z; V[o]=a.x; V[o+1]=a.y; V[o+2]=a.z; V[o+3]=L[2]*k; V[o+4]=x; V[o+5]=y; V[o+6]=z; V[o+7]=1/(x*x+y*y+z*z+1e-6); } }   // from R.p66 when the picture is drawn (humNear), not when he is posed: who is posed for every other picture only (hz.js) and who is seen in a replay stands somewhere else by then
// The shadow the key lamp throws on a man. A place of the map of shadows is seven to twenty millimetres wide (gfxTier), and where the light only grazes the skin, that skin rises by several times as much from one place to the next. All of a step
// was compared at one depth, and so the shadow of a chin lay on the neck like a flight of stairs. vSg: by how much the depth changes along the map if the surface goes on as it lies here; each of the four looks (SHADOW_LOOK in gfx.js) is taken at
// the depth of its own place. humGraze: right at the edge of the light, where it hardly counts for the light, the answer of the map counts for half
const HUM_SHADE_V=`#include <shadowmap_vertex>
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
  { mat3 S=mat3(directionalShadowMatrix[0]); vec3 q=S*shadowWorldNormal, x=vec3(S[0].x,S[1].x,S[2].x), z=vec3(S[0].z,S[1].z,S[2].z); float a=dot(z,z)/dot(x,x); vSg=q.xy*(a/max(-q.z,1e-5)); vSg*=min(1.,6.*sqrt(a)/max(length(vSg),1e-5)); }
#endif`, HUM_SHADE_F=()=>`varying vec2 vSg;
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
${GFX.hard?`  float humShade(vec3 c){ if(c.x<0.||c.x>1.||c.y<0.||c.y>1.) return 1.; vec2 n=directionalLightShadows[0].shadowMapSize, p=c.xy*n-.5, i=floor(p), f=p-i, a=2.-f, b=1.+f, u=(i-.5+1./a)/n, v=(i+2.5-1./b)/n, d=(u-c.xy)*vSg, e=(v-c.xy)*vSg;
    return (a.y*(a.x*texture(directionalShadowMap[0],vec3(u,c.z+d.x+d.y))+b.x*texture(directionalShadowMap[0],vec3(v.x,u.y,c.z+e.x+d.y)))+b.y*(a.x*texture(directionalShadowMap[0],vec3(u.x,v.y,c.z+d.x+e.y))+b.x*texture(directionalShadowMap[0],vec3(v,c.z+e.x+e.y))))/9.; }`:
`  float humShade(vec3 c){ return getShadow(directionalShadowMap[0],directionalLightShadows[0].shadowMapSize,0.,0.,vec4(c,1.)); }`}
  float humGraze(float k,float nl){ return mix(k,.5+.5*k,1.-smoothstep(0.,.30,nl)); }
#endif
void main() {`;
function humPatch(m,key,uni,vPars,vMain,fPars,fMap,opt={}){
  if(opt.far&&!opt.farOn) m.userData.far=()=>{ const q=new THREE.MeshStandardMaterial({roughness:m.roughness,metalness:0,skinning:true,side:m.side,envMapIntensity:m.envMapIntensity,map:m.map,normalMap:m.normalMap}); q.color=m.color; for(const k of ['sway','tile']) if(m.userData[k]) q.userData[k]=m.userData[k]; FORM.seen.add(q);
    return humPatch(q,key+'_far',uni,vPars,vMain,'#define HUM_FAR\n'+fPars,opt.far.map||fMap,Object.assign({},opt,{farOn:true,light:'',after:''},opt.far.opt)); };
  const shade=!!opt.far||key==='star'; m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,uni); m.userData.shader=s;
    if(opt.fx) Object.assign(s.uniforms,opt.fx); s.vertexShader=(opt.strip?'#define aAO 1.\n':'attribute float aAO;')+' varying float vAO;\n'+(opt.fx?FACE_PARS+'\n':'')+(opt.rod?HUM_ROD(opt.rod):'')+vPars+'\n'+(opt.fx?s.vertexShader.replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\n fxSum(); objectNormal+=fxN;'):s.vertexShader).replace('#include <begin_vertex>','#include <begin_vertex>\n'+(opt.fx?' transformed+=fxP;\n':'')+' vAO=aAO;\n'+vMain).replace('#include <project_vertex>','#include <project_vertex>\n'+(opt.place||'')+(opt.rod?' vAO*=humRods(transformed,objectNormal,position.y,-mvPosition.z);':''));
    if(opt.strip) s.vertexShader=s.vertexShader.replace('#include <beginnormal_vertex>','strip(); vec3 objectNormal=stN;').replace('#include <begin_vertex>','vec3 transformed=stP;');
    if(shade) s.vertexShader='varying vec2 vSg;\n'+s.vertexShader.replace('#include <shadowmap_vertex>',HUM_SHADE_V); let f='varying float vAO;\n'+fPars+'\n'+s.fragmentShader.replace('#include <map_fragment>',(opt.farOn?' float hAO=1.;\n':' float hAO=clamp(vAO,0.,1.);\n')+fMap);
    f=f.replace('#include <aomap_fragment>',HUM_AO_FRAG(opt.grey)+(opt.after||''));
    if(opt.cloth) f=f.replace(/gl_FrontFacing/g,'HUM_OUT').replace('#include <normal_fragment_begin>',THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing','HUM_OUT')).replace('void main() {','#define HUM_OUT (gl_FrontFacing||dot(vNormal,vViewPosition)>0.)\nvoid main() {');   // where a pleat is pressed flat a small triangle can lie on its face: it still belongs to the outside, and looked like a splinter
    if(opt.rough) f=f.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n'+opt.rough);
    if(opt.normal) f=f.replace('#include <normal_fragment_maps>',(opt.ownNormal?'':'#include <normal_fragment_maps>\n')+opt.normal);
    if(opt.light) f=f.replace('#include <lights_physical_pars_fragment>','#include <lights_physical_pars_fragment>\n'+opt.light);
    if(opt.end) f=f.replace('#include <tonemapping_fragment>',opt.end+'\n#include <tonemapping_fragment>');
    if(opt.farOn){ const o=opt.far; s.vertexShader=HUM_FAR_V(o)+'\n'+s.vertexShader.replace('#include <fog_vertex>','#include <fog_vertex>\n'+HUM_FAR_VM(o)); f=f.replace('void main() {',HUM_FAR_C(o)+'\nvoid main() {').replace('#include <lights_physical_fragment>',HUM_FAR_F(o)).replace(/#include <lights_fragment_(begin|maps|end)>/g,'').replace(/vec3 outgoingLight = reflectedLight[^;]*;/,'').replace('#include <fog_fragment>','gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,vV.w);'); const i=f.indexOf(HUM_AO_FRAG(opt.grey)); if(i<0) throw new Error('far: '+key); f=f.slice(0,i)+f.slice(i+HUM_AO_FRAG(opt.grey).length); }
    if(!opt.farOn&&key!=='star'){ s.uniforms.uLens=HUM.lens; f='uniform float uLens;\n#define HUM_FROM (length(vViewPosition)*mix(uLens,1.,smoothstep(9.,13.,length(vViewPosition))))\n'+f.replace(/length\(vViewPosition\)/g,'HUM_FROM'); }
    s.fragmentShader=humLean(f); if(shade) s.fragmentShader=s.fragmentShader.replace('void main() {',HUM_SHADE_F).replace(/getShadow\( directionalShadowMap[^;]*?\)(?=,directionalLightShadow\.shadowRadius)/,'humGraze(humShade(vDirectionalShadowCoord[ 0 ].xyz+vec3(0.,0.,directionalLightShadow.shadowBias)),dot(geometry.normal,directLight.direction))'); };
  m.customProgramCacheKey=()=>'hum_'+key; m.extensions={derivatives:true}; return focMat(m);
}
const hU=v=>({value:v});
function humColor(hex){ return new THREE.Color(hex).convertSRGBToLinear(); }
function humRoot(hex){ const c=humColor(hex); return c.setRGB(Math.sqrt(c.r),Math.sqrt(c.g),Math.sqrt(c.b)); }   // the root of a colour: what is mixed in roots adds up on the screen the way paint does, not the way light does (kitMaterial)

// place in the skin picture -> xy: place in the picture of the masks, z: is there one; sc: how much finer it is there. The throat is stored below the head, half as fine (layout in tools/human/skin.py)
const hairPlace=()=>{ const S=HUM.S.meta, b=S.headbox, c=S.neckbox, [h,w,y0,nh,nw]=S.masks, H=y0+nh, f=x=>x.toFixed(6); return `
vec3 hairPlace(vec2 u,out vec2 sc){ u.y=1.-u.y; vec2 n=(u-vec2(${f(c[0])},${f(c[1])}))/vec2(${f(c[2]-c[0])},${f(c[3]-c[1])}), h=(u-vec2(${f(b[0])},${f(b[1])}))/vec2(${f(b[2]-b[0])},${f(b[3]-b[1])}); if(n.x>0.&&n.x<1.&&n.y>0.&&n.y<1.){ sc=vec2(${f(nw/w/(c[2]-c[0]))},${f(nh/H/(c[3]-c[1]))}); return vec3(n.x*${f(nw/w)},1.-(${f(y0)}+n.y*${f(nh)})/${f(H)},1.); }
  sc=vec2(${f(1/(b[2]-b[0]))},${f(h/H/(b[3]-b[1]))}); return vec3(h.x,1.-h.y*${f(h/H)},step(0.,h.x)*step(h.x,1.)*step(0.,h.y)*step(h.y,1.)*step(abs(u.y-.5168),.6*u.x-.139)); }`; };   // the last condition: in two corners of the box lie the skin of an arm and of a hand. The beard's values go on beyond the edge of the face, and so a square of it grew in the crook of the left elbow
// elbows and knees: skin that is bent all day is redder on a fair man and darker on a dark one. For the stands the place is worked out in the corners of the triangles (vArm.z)
const HUM_JOINT_AT=`float humJointAt(vec2 u){ vec2 q=vec2(abs(u.x-.3805),u.y), e=(q-vec2(.267,.868))/vec2(.0100,.0090), k=(q-vec2(.130,.284))/vec2(.021,.027); return exp(-dot(e,e))+exp(-dot(k,k)); }`, HUM_JOINT=`
vec3 humJoint(float k,float lum){ return mix(vec3(1.),mix(vec3(.70,.66,.64),vec3(.98,.80,.77),smoothstep(.06,.24,lum)),k); }`;
// place in the skin picture -> xy: place in the picture of what lies under the skin of arms, legs, hands and throat (layout in tools/human/limbs.py), z: 1, -1 on the side that is stored as a mirror image, 0 elsewhere, w: how fine it is stored
const LIMB_PLACE=`
vec4 limbPlace(vec2 u){ u.y=1.-u.y; bool H=u.y>.874, L=u.y>.5; float m=H?.5622:.3805, s=u.x>m?-1.:1.; u.x=m-abs(u.x-m); bool T=!L&&u.x>.212; vec4 b=H?vec4(.436,.876,.500,.948):L?vec4(.120,.625,.306,.875):T?vec4(.212,.040,.3805,.200):vec4(.010,.100,.212,.268); vec2 o=H?vec2(8.,448.):L?vec2(540.,0.):T?vec2(170.,448.):vec2(0.);
  vec2 e=step(b.xy,u)*step(u,b.zw); float k=T?1300.:2600.; vec2 q=o+(u-b.xy)*k; return vec4(q.x/1024.,1.-q.y/656.,s*e.x*e.y,k/2600.); }`;
const humSkin=k=>humTex(`skin_${k}${k==='dark'?'':'_49'}.jpg`);   // the fair skins of version 49: blood in cheeks, nose and ears, clouds of pigment, pores (alive() in tools/human/skin.py). Under a new name, so that nobody is left with the old picture
const humMask=M=>humTex(M.mask?`mask_${['baotie','chengfeng','hanxiao','jiangbei'].includes(M.key)?'gaoxiang':M.key}_61.jpg`:'masks.jpg',{linear:true});   // where the hair and the beard of this man grow. R: his beard, G: where he shaves, B: hair of the head. The values go on beyond the edge of the skin's own picture, so that they can be looked at unsharp (hairMaterial). Five men have the same one
// The skin as it is seen from the stands (HUM_FAR_F). vHd: more than nothing where hair, beard or lips can be; vArm: how much an arm or a neck is darkened, how much of the clouds in the skin there is
const skinFar=()=>({bend:'.026',vars:' varying vec3 vArm;',own:' uniform float uNeck; '+HUM_JOINT_AT,corner:' { vArm.z=humJointAt(uv); float ny=abs(uv.y-.4832); vArm.y=uv.x<.64||(uv.x<.76&&1.-uv.y<.664-uv.x*.6)?1.:0.; vArm.x=max(step(.5,uv.y)*vArm.y*mix(smoothstep(.955,.87,uv.y),1.,uNeck),uNeck*(1.-vArm.y)*mix(.62,1.,max(smoothstep(.87,.93,uv.x)*smoothstep(.06,.12,ny),smoothstep(.945,.975,uv.x)))); }',low:'vec3(.56,.48,.44)*mix(1.,.62,uNeck)',edge:'vec3(.32,.46,.52)',shine:'.85',glass:'1.',rough:.55,two:.10,skin:true,
  ao:'k=pow(vec3(ao),vec3(.86,1.03,1.08)); k*=mix(vec3(1.),pow(vec3(max(ao,.02)),vec3(.09,.0,-.04)),smoothstep(.135,.085,length(vec2(uv.x-.8660,abs(uv.y-.4832)))));',
  map:`
    vec3 sa=pow(texture2D(tA,hUv).rgb,vec3(2.2)), sb=pow(texture2D(tB,hUv).rgb,vec3(2.2)), pal=mix(vec3(.37,.21,.135),vec3(.44,.235,.165)/max(uTint,vec3(.02)),.6); vec3 s5=mix(texture2D(tA,hUv,5.).rgb,texture2D(tB,hUv,5.).rgb,uMix); if(s5.b>.40){ sa=mix(sa,pal*(.70+.30*sa.g),smoothstep(.42,.85,sa.b)); sb=mix(sb,pal*(.70+.30*sb.g),smoothstep(.42,.85,sb.b)); } vec3 s0=mix(sa,sb,uMix); vec2 ux=dFdx(hUv), uy=dFdy(hUv); float hnd=smoothstep(.46,.62,s5.b), hr=0.;
    vec2 fa=vec2(hUv.x-.9110,abs(hUv.y-.4832)); gFace=smoothstep(.135,.085,length(fa+vec2(.045,0.))); float lip=0., seam=0., oil=0.;
    vec3 sk=s0*uTint, sm=pow(s5,vec3(2.2))*uTint; float lum=dot(sk,vec3(.3,.6,.1)), lr=clamp(lum/max(dot(sm,vec3(.3,.6,.1)),.004),.2,3.); sk=mix(vec3(lum),sk,.826)*pow(lr,.45*(1.-hnd)+.5*gFace);
    if(gFace>0.){ lip=smoothstep(1.95,2.7,max(sa.r/max(sa.g,.01),sb.r/max(sb.g,.01)))*smoothstep(1.35,1.,length(fa/vec2(.0150,.0215)));
      vec2 ch=(fa-vec2(-.040,.034))/vec2(.017,.026), no=(fa-vec2(-.040,0.))/vec2(.014,.012), ey=(fa-vec2(-.0740,.0352))/vec2(.0100,.0205), so=(fa-vec2(-.0660,.0330))/vec2(.0075,.0190); vec3 lc=sm*vec3(.98,.60,.74); sk=mix(sk,lc*mix(1.,clamp(dot(sk,vec3(.3,.6,.1))/max(dot(sm,vec3(.3,.6,.1)),.004)*1.6,.5,1.4),.5),lip*mix(.40,.62,smoothstep(.10,.26,dot(sm,vec3(.3,.6,.1)))));
      sk*=mix(vec3(1.),vec3(1.06,.93,.91),max(exp(-dot(ch,ch)),exp(-dot(no,no)))*(1.-lip))*mix(vec3(1.),vec3(.70,.62,.62),exp(-dot(ey,ey)*1.2))*(1.-.10*exp(-dot(so,so))); }
    lum=dot(sk,vec3(.3,.6,.1)); sk*=mix(vec3(1.),vec3(.80,.70,.62),smoothstep(.20,.52,lum)); diffuseColor.rgb=sk;
    if(HAIRY){ vec2 hb=(vec2(hUv.x,1.-hUv.y)-uBox.xy)/(uBox.zw-uBox.xy), hq=step(abs(hb-.5),vec2(.5)), hsc; vec3 hp=hairPlace(hUv,hsc), mk=vec3(0.); float cH=0., cB=0., fd=0.; if(hp.z>0.){ mk=textureGrad(tMask,hp.xy,ux*hsc,uy*hsc).rgb; float h=mix(textureLod(tMask,hp.xy,3.).b,textureLod(tMask,hp.xy,4.).b,uRim.z); cH=smoothstep(uRim.x,uRim.y,h)*hairEdge(max(mk.b,h),uFade)*step(.5,uScalp); fd=hq.x*hq.y*step(.5,uScalp)*hairFade(hb,mk.b,textureLod(tMask,hp.xy,5.).b); if(uBeard.x>0.) fd=max(fd,uBeard.x*smoothstep(.85,1.12,length(fa/vec2(.0150,.0215)))*beardFade(hq.x*hq.y*hb,textureLod(tMask,hp.xy,3.+hq.x*hq.y).r,uBeard.z,step(.5,uScalp))); cB=smoothstep(.12,1.,mk.r)*uBeard.x; sk*=1.-.24*smoothstep(.0,.5,max(h*step(.5,uScalp),mk.r*uBeard.x)); }
      float dB=cB, dH=cH, dS=max(mk.g*uBeard.y*(1.-dB),mk.b*uScalp*step(uScalp,.5)*2.2), dT=max(max(dB,dH),.80*smoothstep(.16,1.,fd)), hl=dT*smoothstep(.0,.10,dT); hr=max(hl*.93,smoothstep(.55,.95,dT)*.97);
      sk=mix(sk,sk*vec3(.50,.47,.48)+uHair*.10,clamp(dS*.5+dT*.55*(1.-hr),0.,1.)*.85); sk=mix(sk,sk*vec3(.22,.20,.20)+uHair*.35,fd*.74); diffuseColor.rgb=mix(sk,(uHair+HAIR_LIFT)*.615,hr); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.085,.075)*mix(.25,1.,uOpen),step(.766,hUv.x)*step(hUv.y,.142));
      seam=smoothstep(.0048,.0012,abs(fa.x))*smoothstep(.0195,.0145,fa.y)*(1.-uOpen); diffuseColor.rgb*=1.-.72*seam; oil=hq.x*hq.y*smoothstep(.30,.0,length((hb-vec2(.50,.5))*vec2(1.,1.6))); }
    vec2 slope=vec2(0.); float wet=texture2D(tFur,hUv*vec2(9.)).b;
    vec4 lp=limbPlace(hUv); vec3 lb=vec3(0.); lum=dot(diffuseColor.rgb,vec3(.3,.6,.1)); diffuseColor.rgb*=(1.-vec3(.16,.23,.29)*(vArm.x*smoothstep(.12,.40,lum)))*(1.+vArm.y*((texture2D(tFur,hUv*vec2(17.)).b-.5)*vec3(.06,.17,.19)+(wet-.5)*vec3(.05,-.11,-.09)))*humJoint(vArm.z,lum);
    if(lp.z!=0.){ lb=(textureGrad(tLimb,lp.xy,ux*vec2(lp.z*2.539,3.963)*lp.w,uy*vec2(lp.z*2.539,3.963)*lp.w).rgb-.502)*uLean; float lm=min(lb.b,0.); slope=lb.rg*vec2(lp.z,1.)*5.33*(.75+.52*(hUv.y<.5&&hUv.y>.126?(lp.z>0.?uPull.z:uPull.w):(lp.z>0.?uPull.x:uPull.y))); diffuseColor.rgb*=mix(vec3(1.),vec3(.80,.90,.95),clamp(lb.b*1.6,0.,1.))*(1.+lm*.55); }
    { float fair=smoothstep(.14,.30,dot(diffuseColor.rgb,vec3(.3,.6,.1)))*(1.-hr)*uNeck; diffuseColor.rgb+=fair*(diffuseColor.r*vec3(-.2,.192,.1344)-vec3(0.,diffuseColor.gb)*.52); }
    if(lp.z!=0.&&hUv.y>.5&&max(uTat.y,uTat.w)>0.){ vec2 q=vec2(lp.x*1.88235,(1.-lp.y)*1.49091), k=vec2(lp.z*4.77906,-5.90848)*lp.w; if(q.y<1.){ vec4 n=textureGrad(tTat,q,ux*k,uy*k); vec2 r=lp.z>0.?uTat.xy:uTat.zw; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.17,.20,.24)+vec3(.003,.004,.006),.88*(uTatK<.5?n.r:n.g)*smoothstep(r.x-.004,r.x+.004,n.b)*(1.-smoothstep(r.y-.004,r.y+.004,n.b))); } }`.replace('HAIRY',(b=>`hUv.x>${Math.min(b.headbox[0],b.neckbox[0]).toFixed(4)}`)(HUM.S.meta)),
  opt:{rough:'roughnessFactor=mix(mix(.64,.55,oil)-(.10+.20*smoothstep(.35,.75,wet))*uSweat+.002+.0036*uSweat,.94,hr); roughnessFactor=mix(mix(roughnessFactor,.44,lip*gFace*(1.-hr)),.95,seam);',normal:'slope*=1.-hr; normal=humFold(normal,-vViewPosition,vec2(dot(slope,ux),dot(slope,uy))*.9);'}});
function skinMaterial(M){   // M: meta of the character
  const box=HUM.S.meta.headbox, u={tA:hU(humSkin(M.skin[0])),tB:hU(humSkin(M.skin[1])),uMix:hU(M.skin[2]),uTint:hU(new THREE.Vector3(...M.tint)),tMask:hU(humMask(M)),uBeard:hU(new THREE.Vector3(...M.beard,BURN[M.key]||0)),uScalp:hU(M.scalp),uFade:hU(M.fade??1),uRim:hU(M.strips?new THREE.Vector4(.44,.94,.85,.50):new THREE.Vector4(.30,.95,0,.45)),tStub:hU(stubTex()),tPore:hU(poreTex()),tWet:hU(wetTex()),uHair:hU(humColor(M.haircol)),uBox:hU(new THREE.Vector4(box[0],box[1],box[2],box[3])),tFur:hU(humTex('fur.png',{linear:true,repeat:true})),uSss:hU(new THREE.Vector3(.23,.12,.08)),uSweat:M.sweat||(M.sweat=hU(.2)),tLimb:hU(humTex('limbs_75.jpg',{linear:true,aniso:2})),uLean:hU(HUM.lean[M.key]??1.15),uPull:M.pull||(M.pull=hU(new THREE.Vector4())),uNeck:hU(M.star?0:1),tTat:hU(TAT.men[M.key]?tatTex():null),uTat:hU(new THREE.Vector4(...(TAT.men[M.key]||[0,0,0,0,0]).slice(1))),uTatK:hU(TAT.men[M.key]?TAT.men[M.key][0]:0)};
  const m=new THREE.MeshStandardMaterial({roughness:.6,metalness:0,skinning:true,envMapIntensity:.50});
  return humPatch(m,'skin',Object.assign(u,humRodU(M)),'attribute float aCut; varying vec2 hUv;','hUv=uv;',`#define HUM_WET
 float gFace; vec3 wetN; varying vec2 hUv; uniform sampler2D tA,tB,tMask,tFur; uniform float uMix,uScalp,uFade,uSweat,uOpen; uniform vec4 uRim; uniform vec3 uTint,uHair,uSss; uniform vec3 uBeard; uniform vec4 uBox; uniform sampler2D tStub,tPore,tLimb,tWet; uniform float uLean,uNeck,uTatK; uniform vec4 uPull,uTat; uniform sampler2D tTat;`+HAIR_LIFT+HUM_BUMP+hairPlace()+HUM_JOINT_AT+HUM_JOINT+LIMB_PLACE,`
    vec3 sa=pow(texture2D(tA,hUv).rgb,vec3(2.2)), sb=pow(texture2D(tB,hUv).rgb,vec3(2.2)), pal=mix(vec3(.37,.21,.135),vec3(.44,.235,.165)/max(uTint,vec3(.02)),.6); sa=mix(sa,pal*(.70+.30*sa.g),smoothstep(.42,.85,sa.b)); sb=mix(sb,pal*(.70+.30*sb.g),smoothstep(.42,.85,sb.b)); vec3 s0=mix(sa,sb,uMix), s5; vec2 ux=dFdx(hUv), uy=dFdy(hUv); float sp=max(length(ux),length(uy))*30.*512.; { float l=5.+11.+.25*log2(max(dot(ux,ux)*dot(uy,uy),1e-20)); s5=mix(textureLod(tA,hUv,l).rgb,textureLod(tB,hUv,l).rgb,uMix); } float hnd=smoothstep(.46,.62,s5.b);   // the palms are burnt out white in the dark picture: they get the paler, pinker colour of a palm
    vec2 fa=vec2(hUv.x-.9110,abs(hUv.y-.4832)); gFace=smoothstep(.135,.085,length(fa+vec2(.045,0.))); float lip=smoothstep(1.95,2.7,max(sa.r/max(sa.g,.01),sb.r/max(sb.g,.01)))*smoothstep(1.35,1.,length(fa/vec2(.0150,.0215)));   // fa: along the face from the mouth up (-x) and across it. Lips are known by their red in the paler of the two pictures
    vec3 sk=s0*uTint; sk=mix(vec3(dot(sk,vec3(.3,.6,.1))),sk,.88); vec3 sm=pow(s5,vec3(2.2))*uTint; sk=mix(sm*pow(clamp(sk/max(sm,vec3(.004)),.2,3.),vec3(1.45)),sk,hnd); sk*=mix(1.,pow(clamp(dot(sk,vec3(.3,.6,.1))/max(dot(sm,vec3(.3,.6,.1)),.004),.4,1.6),.35),gFace);   // veins, folds and freckles a little clearer than in the picture
    if(gFace>0.){ vec2 ch=(fa-vec2(-.040,.034))/vec2(.017,.026), no=(fa-vec2(-.040,0.))/vec2(.014,.012), ey=(fa-vec2(-.0740,.0352))/vec2(.0100,.0205), so=(fa-vec2(-.0660,.0330))/vec2(.0075,.0190); vec3 lc=sm*vec3(.98,.60,.74); sk=mix(sk,lc*mix(1.,clamp(dot(sk,vec3(.3,.6,.1))/max(dot(sm,vec3(.3,.6,.1)),.004)*1.6,.5,1.4),.5),lip*mix(.40,.62,smoothstep(.10,.26,dot(sm,vec3(.3,.6,.1)))));
      sk*=mix(vec3(1.),vec3(1.06,.93,.91),max(exp(-dot(ch,ch)),exp(-dot(no,no)))*(1.-lip))*mix(vec3(1.),vec3(.70,.62,.62),exp(-dot(ey,ey)*1.2))*(1.-.10*exp(-dot(so,so))); }   // blood under cheeks and nose, the darker skin of the eyelids and of the hollow below the eye
    vec2 hb=(vec2(hUv.x,1.-hUv.y)-uBox.xy)/(uBox.zw-uBox.xy); vec2 hq=step(abs(hb-.5),vec2(.5)); float inH=hq.x*hq.y; vec2 hsc; vec3 hp=hairPlace(hUv,hsc), mk=vec3(0.); float cH=0., cB=0., fd=0.; if(hp.z>0.){ mk=textureGrad(tMask,hp.xy,ux*hsc,uy*hsc).rgb; float n=(texture2D(tFur,hUv*vec2(24.,70.)).b-.5)*.9, h=mix(textureLod(tMask,hp.xy,3.).b,textureLod(tMask,hp.xy,4.).b,uRim.z), b=textureLod(tMask,hp.xy,2.).r; cH=smoothstep(uRim.x,uRim.y,h+n*uRim.w)*hairEdge(max(mk.b,h),uFade)*step(.5,uScalp); fd=inH*step(.5,uScalp)*hairFade(hb,mk.b,textureLod(tMask,hp.xy,5.).b); if(uBeard.x>0.) fd=max(fd,uBeard.x*smoothstep(.85,1.12,length(fa/vec2(.0150,.0215)))*beardFade(inH*hb,textureLod(tMask,hp.xy,3.+inH).r,uBeard.z,step(.5,uScalp))); fd=clamp(fd+n*(.18+1.1*fd*(1.-fd))*smoothstep(.0,.12,fd),0.,1.); cB=smoothstep(.12,1.,b+n*.25)*uBeard.x; sk*=1.-.24*smoothstep(.0,.5,max(h*step(.5,uScalp),b*uBeard.x)); } if(dot(ux,ux)+dot(uy,uy)>1e-3) ux=uy=vec2(0.);
    vec3 sb0=textureLod(tStub,vec2(.5),9.).rgb; float pore=textureLod(tFur,vec2(.5),8.).b; vec4 pr=vec4(.5), dw=pr; if(sp<16.){ sb0=textureGrad(tStub,hUv*30.,ux*30.,uy*30.).rgb; pore=textureGrad(tFur,hUv*46.,ux*46.,uy*46.).b; pr=textureGrad(tPore,hUv*95.,ux*95.,uy*95.); dw=textureGrad(tPore,hUv*23.,ux*23.,uy*23.); }   // single hairs, pores and drops: from the stands a point of the picture holds hundreds of them, and only their mean is left
    // hair on the skin: where it grows densely it closes, towards the edge single hairs are left, and shaved hair is seen as a shadow in the skin
    float dB=cB, dH=cH, dS=max(mk.g*uBeard.y*(1.-dB),mk.b*uScalp*step(uScalp,.5)*2.2), dT=max(max(dB,dH),.80*smoothstep(.16,1.,fd)); float nearS=smoothstep(3.2,.9,sp);
    float hl=mix(dT,smoothstep(-.16,.16,sb0.r-(1.-dT)),nearS)*smoothstep(.0,.10,dT), st=dS*mix(.50,.30+.62*smoothstep(.0,.25,sb0.b-(1.-dS)),smoothstep(2.4,.8,sp));   // shaved: a shadow, and right in front of the eye a dot for every hair
    float hr=max(hl*.93,smoothstep(.55,.95,dT)*.97);
    float lum=dot(sk,vec3(.3,.6,.1)); sk*=mix(vec3(1.),vec3(.80,.70,.62),smoothstep(.20,.52,lum));   // fair skin under arena light is still skin, not paper
    sk=mix(sk,sk*vec3(.50,.47,.48)+uHair*.10,clamp(st+dT*.55*(1.-hr),0.,1.)*.85); sk=mix(sk,sk*vec3(.22,.20,.20)+uHair*.35,fd*mix(.74,.44+.50*smoothstep(.0,.25,sb0.b-(1.-fd)),smoothstep(2.4,.8,sp))); diffuseColor.rgb=mix(sk*(.95+.10*pore),(uHair+HAIR_LIFT)*(.42+.40*sb0.g),hr);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.085,.075)*mix(.25,1.,uOpen)*mix(1.,.10,smoothstep(.022,.060,hUv.y)*uNeck),step(.766,hUv.x)*step(hUv.y,.142));   // the inside of the cheeks: the further in, the less light
    float seam=smoothstep(.0048,.0012,abs(hUv.x-.9110))*smoothstep(.0195,.0145,abs(hUv.y-.4832))*(1.-uOpen); diffuseColor.rgb*=1.-.72*seam;   // where closed lips meet, the upper one keeps the light off
    vec2 slope=pr.rg*.62+dw.rg*.40-.51, bead=(dw.ba-.5)*2.; float wet=texture2D(tFur,hUv*vec2(9.)).b, drop=smoothstep(.03,.25,length(bead))*smoothstep(.62,.98,uSweat*.75+wet*.55)*smoothstep(1.3,.5,length(vec4(ux,uy))*900.)*(1.-hr); diffuseColor.rgb*=1.-.16*drop*smoothstep(.2,.8,length(bead));   // fine creases and pores, softer ones four times as large (strong enough to break up the shine of a face that fills the picture: without them it is the even sheen of wax), drops of sweat
    float body=hUv.x<.64||(hUv.x<.76&&1.-hUv.y<.664-hUv.x*.6)?1.:0., mm=1000.*min(length(dFdx(vViewPosition)),length(dFdy(vViewPosition)));
    vec4 gr=vec4(.5); { float q=mix(10.,30.,body), k=smoothstep(1.1,2.3,mm); if(k<1.) gr=textureGrad(tWet,hUv*q,ux*q,uy*q); if(k>0.){ q*=.26; gr=mix(gr,textureGrad(tWet,hUv.yx*q,ux.yx*q,uy.yx*q).grab,k); } }
    vec2 glint=((gr.rg-.5)*(.27+.15*uSweat)+(gr.ba-.5)*1.2*smoothstep(.62,1.05,uSweat*.75+wet*.55))*mix(.45,1.,smoothstep(.35,1.,mm))*smoothstep(4.2,2.9,mm)*(1.-hr)*(1.-max(.5*gFace,.7*mk.b*step(uScalp,.5)));   // the skin of a bald head is taut and smooth. Sweat breaks the shine up: without it the arms and shoulders of a replay had the even sheen of wax. mm: size of a point of the picture on the skin; from two millimetres on the film is taken four times as coarse, and before the program for the stands takes over (4 mm) it is gone
    vec4 lp=limbPlace(hUv); vec3 lb=vec3(0.); float ny=abs(hUv.y-.4832), arm=max(step(.5,hUv.y)*body*mix(smoothstep(.955,.87,hUv.y),1.,uNeck),uNeck*(1.-body)*mix(.62,1.,max(smoothstep(.87,.93,hUv.x)*smoothstep(.06,.12,ny),smoothstep(.945,.975,hUv.x)))), tone=texture2D(tFur,hUv*vec2(17.)).b-.5; diffuseColor.rgb*=mix(vec3(1.),vec3(.84,.77,.71),arm*smoothstep(.12,.40,dot(diffuseColor.rgb,vec3(.3,.6,.1))))*(1.+body*(tone*vec3(.06,.17,.19)+(wet-.5)*vec3(.05,-.11,-.09)))*humJoint(humJointAt(hUv),dot(diffuseColor.rgb,vec3(.3,.6,.1))); if(lp.z!=0.){ lb=(textureGrad(tLimb,lp.xy,ux*vec2(lp.z*2.539,3.963)*lp.w,uy*vec2(lp.z*2.539,3.963)*lp.w).rgb-.502)*uLean; float lm=min(lb.b,0.), ln=clamp(1.6-.4*length(vViewPosition),0.,1.); slope+=lb.rg*vec2(lp.z,1.)*5.33*(1.-.25*smoothstep(3.5,11.,length(vViewPosition))+.52*(hUv.y<.5&&hUv.y>.126?(lp.z>0.?uPull.z:uPull.w):(lp.z>0.?uPull.x:uPull.y)))*max(1.+ln*lm*3.2,.3); diffuseColor.rgb*=mix(vec3(1.),vec3(.80,.90,.95),clamp(lb.b*1.6,0.,1.))*(1.+lm*(.55-.25*ln)); }   // ln: from closer than four metres the hollow between two muscles is drawn shallower and lighter. As deep as the stands need it, its edges caught the light in thin streaks, like scratches on the arm; the veins stay
    { float fair=smoothstep(.14,.30,dot(diffuseColor.rgb,vec3(.3,.6,.1)))*(1.-hr)*uNeck; diffuseColor.rgb+=fair*(diffuseColor.r*vec3(-.2,.192,.1344)-vec3(0.,diffuseColor.gb)*.52); }   // fair skin: on people it measures less orange than in the pictures, and it has to be dark enough for the light to model it
    if(lp.z!=0.&&hUv.y>.5&&max(uTat.y,uTat.w)>0.){ vec2 q=vec2(lp.x*1.88235,(1.-lp.y)*1.49091), k=vec2(lp.z*4.77906,-5.90848)*lp.w; if(q.y<1.){ vec4 n=textureGrad(tTat,q,ux*k,uy*k); vec2 r=lp.z>0.?uTat.xy:uTat.zw; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.17,.20,.24)+vec3(.003,.004,.006),.88*(uTatK<.5?n.r:n.g)*smoothstep(r.x-.004,r.x+.004,n.b)*(1.-smoothstep(r.y-.004,r.y+.004,n.b))); } }   // muscles, tendons and veins; a vein is a little bluer, a crease darker. From the stands they are drawn a little shallower: at nearly twice their depth, as they were, an arm looked skinned and varnished in every shot of the game. They stand out where a limb works (uPull: right and left arm, right and left leg; bones.js)`,
    // seen from the stands (4 to 12 m) skin shines a little less: there the film of sweat that breaks the shine up is finer than a point of the picture, and what is left would be the even gloss of varnish
    {fx:faceUni(M),rod:9,place:'{ vec4 bk=mvPosition; if(position.y<.57&&position.y>.33&&abs(position.x)<.14) bk.xyz-=vNormal*(aCut*.014); bk.xyz*=1.+aCut*(position.y<.57?.080:.045)/max(.4,-bk.z); gl_Position=projectionMatrix*bk; }',light:HUM_SKIN_LIGHT,rough:`float oil=inH*smoothstep(.30,.0,length((hb-vec2(.50,.5))*vec2(1.,1.6))), run=smoothstep(.35,.75,wet); roughnessFactor=mix(mix(mix(.64,.55,oil)-(.10+.20*run)*uSweat+(pore-.5)*(.12+.22*uSweat)+(pr.r-.5)*.30*uSweat,.94,hr),.16,drop); roughnessFactor=mix(mix(roughnessFactor,.44,lip*gFace*(1.-hr)),.95,seam);`,after:' reflectedLight.directSpecular*=1.-.15*smoothstep(4.,12.,length(vViewPosition));reflectedLight.indirectDiffuse*=mix(vec3(1.),pow(vec3(max(hAO,.02)),vec3(.09,.0,-.04)),gFace);'+HUM_FORM('vec3(.56,.48,.44)*mix(1.,.62,uNeck)','vec3(.32,.46,.52)'),
     normal:`{ float fd=smoothstep(2.2,.5,length(vViewPosition)*.25); slope*=1.-hr; vec3 flat0=normal; normal=humSlope(flat0,-vViewPosition,vec2(dot(slope,ux),dot(slope,uy))*.9+vec2(dFdx(sb0.r),dFdy(sb0.r))*hr*.0002*fd); vec2 gs=mix(slope,bead,drop)+glint; wetN=humSlope(flat0,-vViewPosition,vec2(dot(gs,ux),dot(gs,uy))*.9); }`,end:`{ float hi=max(0.,dot(gl_FragColor.rgb,vec3(.35,.5,.15))-.50); gl_FragColor.rgb/=1.+hi*.45; }`,
     far:skinFar()});
}
// the uniform: every line on it is drawn from distances on the cloth, so it stays sharp at any zoom; only names and numbers are a picture.
// A white line a point wide on dark cloth covers part of a point of the picture. Mixed as light, half a point of white comes out at three quarters of white once the film curve and the screen have had it,
// and the line grows fat and bright or thin and dim as the camera moves by parts of a point: it twinkles. So cloth, lines and print are mixed as the roots of their colours (uC, uD, uT; the print is stored that way anyhow)
// and squared once at the end: what the screen shows then goes with the cover in a straight line, and the line keeps its weight wherever it falls between the points.
function kitMaterial(p,T,M){
  const S=HUM.S.meta, K=T.cloth||T, u={tNum:hU(kitNumbers(p,T)),uC:hU(humRoot(K.color)),uD:hU(humRoot(K.dark)),uT:hU(humRoot(K.trim)),uAtlas:hU(new THREE.Vector2(...S.atlas)),tFur:hU(humTex('fur.png',{linear:true,repeat:true})),tWeave:hU(weaveTex()),tFold:hU(foldTex()),uSss:hU(new THREE.Vector3(.10,.08,.08)),uSway:hU([0,1,2,3,4].map(()=>new THREE.Vector3())),
    bJF:hU(new THREE.Vector2(...S.box.jf)),bJB:hU(new THREE.Vector2(...S.box.jb)),bSF:hU(new THREE.Vector2(...S.box.sf)),bSB:hU(new THREE.Vector2(...S.box.sb)),uFd:hU(new THREE.Vector4(0,0,1,1)),tFd:FOLD.U.tFd,uFdOn:FOLD.U.uFdOn};
  const m=new THREE.MeshStandardMaterial({roughness:.86,metalness:0,skinning:true,side:THREE.DoubleSide,envMapIntensity:.55}); m.userData.sway=u.uSway.value; m.userData.tile=u.uFd.value;
  return humPatch(m,'kit',Object.assign(u,humRodU(M,1)),'attribute vec4 aKit,aFold; attribute vec3 aLoft; uniform vec3 uSway[5]; uniform vec2 uAtlas,bJF; uniform vec4 uFd; uniform sampler2D tFd; uniform float uFdOn; varying vec3 vKit,vFu,vFv; varying vec2 hUv;','hUv=uv; vKit=aKit.xyz;',`varying vec2 hUv; varying vec3 vKit,vFu,vFv; uniform sampler2D tNum,tWeave,tFur,tFold; uniform vec3 uC,uD,uT,uSss; uniform vec2 uAtlas,bJF,bJB,bSF,bSB; uniform vec4 uFd; uniform sampler2D tFd; uniform float uFdOn;
    float band(float x,float a,float b){ float w=fwidth(x)+1e-5; return smoothstep(a-w,a+w,x)-smoothstep(b-w,b+w,x); }
    vec3 foldSlope(vec3 n,vec2 s,float f){ vec3 g=s.x*vFu+s.y*vFv; return normalize(n-g*(f*min(1.,1.1/max(length(g),1e-4)))); }`+HUM_BUMP,`   // how the cloth stands in a fold. Along and across the limb (vFu, vFv), not from one point of the picture to the next: where the cloth is pulled or pushed together every triangle had a light of its own
    vec2 mUv=hUv*uAtlas; bool jersey=mUv.y>bJF.y-.055; bool back=mUv.x>uAtlas.x*.5; float trim=vKit.x*.25, seam=vKit.y*.25; vec2 c=mUv-(jersey?(back?bJB:bJF):(back?bSB:bSF)); vec3 col=uC; float raise=0.,fold=0.,ink=0.;
#ifdef HUM_FAR
 const float kf=1., nearF=0., kg=5.4;
#else
 float kv=length(vViewPosition), kf=smoothstep(4.,13.,kv), nearF=smoothstep(9.,1.5,kv), kg=4.+1.4*smoothstep(8.,13.,kv); hAO=.13+.87*hAO;
#endif
 vec4 fd=texture2D(tFd,uFd.xy+clamp(hUv,.003,.997)*uFd.zw); vec2 fs=(fd.gb-.5)*kg*uFdOn; float cv=(fd.a-.5)*.024*uFdOn, kn=1.-uFdOn;   // folds.js: how steep the cloth stands here, and how deep in a fold this place lies. A crease that is closed when he stands opens when he bends: it is never quite black. kg: from the stands a fold is drawn stronger, or nothing is seen of it. That needs a picture without the small ones between two folds (foldInit): they turned into dark dashes all over the shorts
    if(jersey){ float pw=mix(.050,.022,smoothstep(.0,.42,c.y)); col=mix(col,uD,band(seam,-1.,pw)); col=mix(col,uT,band(seam,pw+.0030,pw+.0068));      // a dark panel down the side with a fine line next to it
      col=mix(col,uD,band(trim,-1.,.0110)); col=mix(col,uT,band(trim,.0135,.0168)); raise=.0007*(1.-smoothstep(.0100,.0120,trim)); col*=mix(.707,1.,smoothstep(.004,.030,c.y));   // the roll of cloth over the waistband turns away from the light
      vec2 q=vec2(c.x/.44+.5,(c.y-.115)/.44); if(q.x>.004&&q.x<.996&&q.y>.252&&q.y<.996){ vec2 g=vec2((q.x+(back?1.:0.))*.5,q.y); vec4 n=textureGrad(tNum,g,dFdx(c)*vec2(1.136,2.273),dFdy(c)*vec2(1.136,2.273)); float na=clamp((n.a-.5)/max(fwidth(n.a),.04)+.5,0.,1.); na=mix(n.a,na,.7-.4*kf); col=mix(col,n.rgb,na); raise+=.0009*na; ink=na; }
      // cloth gathers over the waistband, hangs in long folds from the chest and the shoulder blades and pulls towards the armpit. kn: only where folds.js is off. On top of its folds these were thin upright lines on the back and broken dark patches on the belly
      if(kn>0.){ float w0=exp(-c.y*c.y*70.), f0=texture2D(tFold,vec2(c.x*1.75+c.y*.22,c.y*.8+.1)).r, f1=texture2D(tFold,vec2((abs(c.x)*.80+c.y*.62)*1.35+(back?.37:0.),(abs(c.x)*.62-c.y*.80)*.55)).r, f2=texture2D(tFold,vec2(c.x*.95+(back?.21:.63),c.y*.33+.4)).r;
      fold=(f0-.35)*w0*.0085+(f1-.35)*.0052*smoothstep(.02,.16,abs(c.x))*(1.-w0)*smoothstep(.54,.36,c.y)+(f2-.35)*.0060*smoothstep(.40,.16,c.y)*(1.-.6*w0); } }
    else { float pw=.047; col=mix(col,uD,band(seam,-1.,pw)); col=mix(col,uT,band(seam,pw+.0030,pw+.0070)); col=mix(col,uD,band(trim,-1.,.0105)); col=mix(col,uT,band(trim,.0130,.0162)); float wb=smoothstep(.4335,.4355,c.y); col=mix(col,uD*.894,wb); raise=wb*.0006*(.5+.5*sin(c.x*620.))*(1.-smoothstep(.5,1.5,fwidth(c.x*620.)))+.0006*band(trim,-1.,.0100);
      if(!back){ vec2 q=(c-vec2(.176,.098))/.082+.5; if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){ vec2 f=vec2(.10742,.21484), k=f/.082; vec4 n=textureGrad(tNum,vec2(.0078125,.015625)+q*f,dFdx(c)*k,dFdy(c)*k); float na=clamp((n.a-.5)/max(fwidth(n.a),.04)+.5,0.,1.); na=mix(n.a,na,.6-.4*kf); col=mix(col,n.rgb,na); raise+=.0007*na; ink=na; } }   // the emblem of the team on the left leg (kitNumbers)
      if(kn>0.){ float f0=texture2D(tFold,vec2(c.x*1.5+.2,c.y*.45)).r, w1=exp(-(c.y-.43)*(c.y-.43)*70.), f1=texture2D(tFold,vec2(c.x*1.05+(c.y-.30)*sign(c.x)*.9+(back?.5:0.),c.y*.5)).r, f2=texture2D(tFold,vec2(c.x*.80+(back?.1:.6),c.y*.30+.2)).r; fold=((f0-.35)*.0070*w1+((f1-.35)*.0060+(f2-.35)*.0060*smoothstep(.34,.10,c.y))*(1.-w1))*(1.-wb); } }
    float se=band(seam,-1.,.0016); col*=1.-.19*se; col*=col; fold*=kn; raise+=fold-.0008*se; col*=1.+clamp(fold*46.,-.24,.07)+clamp(cv*62.*(1.-.1*kf),-.30+.04*kf,.10-.01*kf); hAO*=clamp(1.+cv*120.*(1.-.1*kf),.46+.08*kf,1.08);
    vec3 wv=vec3(.5); if(nearF>0.) wv=texture2D(tWeave,mUv*46.).rgb; col*=mix(1.,mix(.80+.34*wv.r,1.,ink),nearF*(jersey?.85:.55)); col*=1.-mix(.50,.36,kf)*(1.-.40*ink)*smoothstep(.30,.95,min(col.r,min(col.g,col.b))); diffuseColor.rgb=gl_FrontFacing?col:col*.55;`,
    {grey:true,rod:6,cloth:true,place:`{ vec3 on=normalize(objectNormal), os=mat3(skinMatrix)*aLoft, o; float z=aKit.z, lo=dot(os,os); os=lo>.01?os/sqrt(lo):on; vFu=mat3(skinMatrix)*vec3(aLoft.z,0.,-aLoft.x); lo=dot(vFu,vFu); vFu=lo>.0025?vFu/sqrt(lo):vec3(0.); vFv=normalMatrix*cross(os,vFu); vFu=normalMatrix*vFu; if(uv.y*uAtlas.y>bJF.y-.055) o=uSway[2]*z; else { float l=clamp(position.x*mix(25.,400.,smoothstep(.25,.40,z))+.5,0.,1.); vec3 a=mix(uSway[4],uSway[3],l), b=mix(uSway[1],uSway[0],l); o=z<.5?a*z*2.:mix(a,b,z*2.-1.); }
      float ol=length(o); if(ol>1e-4){ vec3 pd=o/ol; float cs=dot(os,pd), cn=dot(on,pd), k=min(ol/.05,1.); o*=mix(min(.12,.006/ol),1.,smoothstep(-.35,.75,cs)); if(z>.3){ o-=os*(1.-cs*cs)*smoothstep(-.15,.45,cs)*min(ol*.30,.020); o+=os*max(0.,o.y)*.4*(1.-abs(os.y)); } vNormal=normalize(normalMatrix*(on-pd*cn*(1.-cn*cn)*k)); } float fh=((texture2D(tFd,uFd.xy+clamp(aFold.xy,.003,.997)*uFd.zw).r+texture2D(tFd,uFd.xy+clamp(aFold.zw,.003,.997)*uFd.zw).r)*.5-.5)*.09*uFdOn; if(fh<0.) fh=fh*mix(.10,1.,smoothstep(.10,.42,aKit.x))*.6; o+=os*fh; mvPosition=modelViewMatrix*vec4(transformed+o,1.); gl_Position=projectionMatrix*mvPosition; }`,   // cloth lags behind the limb: it stands off on the lee side and lies on the skin on the other
     light:HUM_SKIN_LIGHT,normal:`{ float hb=raise+wv.r*.00045*nearF*(jersey?1.:.6)*(1.-ink); if(kn>0.) hb+=(texture2D(tFur,mUv*3.1).b-.5)*.0010*kn*(1.-.8*ink); normal=humSlope(normal,-vViewPosition,vec2(dFdx(hb),dFdy(hb))*faceDirection); normal=foldSlope(normal,fs,faceDirection);
vec3 to=normalize(vViewPosition); normal=normalize(normal+to*max(0.,.12-dot(normal,to))); }`,after:' reflectedLight.directSpecular*=.45; reflectedLight.indirectSpecular*=.6;'+HUM_FORM('vec3(.50)','vec3(.30)'),rough:'roughnessFactor=jersey?.88:.84;',   // what one sees does not face away, and cloth is not wet: no white glare along a crease
     
     end:`{ float fz=1.-saturate(dot(normalize(vViewPosition),normal)); gl_FragColor.rgb+=diffuseColor.rgb*(fz*fz*fz*.16*hAO); }`,
     far:{bend:0,low:'vec3(.50)',edge:'vec3(.30)',shine:'.45',glass:'.6',rough:.85,ao:'ao=.13+.87*ao; k=vec3(ao);',two:.18,opt:{end:'gl_FragColor.rgb+=diffuseColor.rgb*(fe*fe*fe*.16*vF.y*hAO);',rough:'roughnessFactor=jersey?.91:.88;',
       normal:`{ float hb=raise; if(kn>0.) hb+=(texture2D(tFur,mUv*3.1).b-.5)*.0010*kn; normal=humSlope(normal,-vViewPosition,vec2(dFdx(hb),dFdy(hb))*faceDirection); normal=foldSlope(normal,fs,faceDirection); normal+=vV.xyz*max(0.,.12-dot(normal,vV.xyz)); }`}}});
}
// socks, sleeves and bands are knitted; the shoes are painted from their own coordinates (tools/human/shoe.py): metres outwards, up from the floor and forwards from the heel.
// Their colours are roots too (humRoot; squared after shoePaint), and every edge runs over a point and a half of the picture (ip): at half a point, as it was, a stripe on a shoe thirty points long twinkled with every step of the camera
const HUM_SHOE=`
void shoePaint(vec3 s,float part,float px,float under,vec3 kn,float close,out vec3 c,out float h,out float ro){
  #define IN(d) clamp(.5-(d)*ip,0.,1.)
  float ip=.435/px, fa=smoothstep(.0022,.0046,px), fb=smoothstep(.0030,.0070,px), sw=max(.0018,1.2*px), sa=.0018/sw; h=0.; ro=.90; c=uS[0];   // finer than the points of the picture, dots, treads and laces only twinkle: there they pass into their mean. sw, sa: a shadow along an edge gets wider from afar, and as much weaker
  if(part<.5){
    float y=s.y-.031, ax=abs(s.x), up=step(.075,s.z), side=smoothstep(.016,.026,ax), th=length(vec2(s.x,max(s.z-.203,0.)*1.15));   // y: above the edge of the sole. th: from the middle of the opening over the instep
    float rl=close*(1.-smoothstep(.0008,.0017,px)); c*=mix(.97,.90+.13*kn.r,close); h=kn.r*.00030*rl;                                                      // knitted upper
    float q=((s.z-.128)+(y-.029)*.55)*.876;
    if(uStyle<.5) c=mix(c,uS[2]*mix(.97,.906+.124*kn.r,close),max(IN(q),IN(abs(q-.0085)-.0018)*side));
    else if(uStyle>1.5){ vec2 g=vec2(s.z+y*.35,y-s.z*.35)/.0092, f=fract(g)-.5; float z=(floor(g.x)+.5)*.0092, r=.0060*(1.-smoothstep(.055,.175,z)), ra=.652*(1.-smoothstep(.055,.175,g.x*.0092)); c=mix(c,uS[2],mix(IN((length(f)*.0092-r)),min(3.*ra*ra,1.),fa)*side); }
    // what is sewn on: the edge of the opening, the guard round the foot, higher at the toes, and the cap of the heel
    float dE=mix(1.,th-.0285,up), dG=y-.0065-.0170*smoothstep(.205,.292,s.z), dC=uStyle<1.5?length(max(vec2(s.z-.036,y-.036),0.))-.011:1., d=min(min(dE,dG),dC), ov=IN(d), tg=IN(th-.0135)*up;
    if(close>0.){
      float in1=1.-ov, w=max(.0011,2.*px);
      { vec2 g=fract(vec2(s.x+.002+.00425*mod(floor(s.z/.0085),2.),s.z)/.0085)-.5; float o=IN(length(g)*.0085-.0012)*smoothstep(.206,.212,s.z)*IN(ax-.030)*in1*close; c*=1.-.5*o; h-=.0004*o*rl; }   // air holes over the toes
      if(uStyle<1.5){ float f=(fract((s.z+.42*y-.0985)/.0125)-.5)*.0125, r=IN(abs(f)-.0010)*step(.100,s.z+.42*y)*step(s.z+.42*y,.2015)*side*in1*close*(uStyle<.5?1.-IN(q-.012):1.); c*=1.+.05*r-.10*exp(-abs(f-.0018)/.0009)*r; h+=.0005*(1.-smoothstep(0.,.0026,abs(f)))*r; }   // cords from the eyelets down to the sole
      { float f=s.z+.30*ax*ax/.03, e=0.; for(int i=0;i<3;i++){ float k=f-.188-.0125*float(i); e+=exp(-k*k/(.0000022+px*px))*(1.-.22*float(i)); } e*=smoothstep(.046,.020,ax)*in1; c*=1.-.13*e*close; h-=.0007*e*close; }   // creases where the toes bend
      h=mix(h,0.,ov)+.0008*(1.-smoothstep(-w,w,d))*close;
      float st=IN(abs(d+.0024)-.00032)*step(.38,fract((s.z+y)*260.)); c*=1.+.16*st*close;   // sewn along the edge
      { float ez=(fract((s.z-.092)/.0125)-.5)*.0125, ed=length(vec2(ax-.0205,ez)), eo=step(.092,s.z)*step(s.z,.192)*step(.02,y)*close; c*=1.-.50*IN(ed-.0016)*eo; }
    }
    if(uStyle>.5&&uStyle<1.5){ vec2 m=vec2(s.z-.096-.55*(y-.036),abs(y-.036)-.0074); c=mix(c,uS[2],IN(max(abs(m.x)-.0175,abs(m.y)-.0041))*side*(1.-ov)); }   // the maker's mark, as on the sleeves
    c=mix(c,uS[1]*mix(1.,.95+.07*kn.g,close),ov); ro=mix(ro,.66,ov); c*=1.-.30*sa*exp(-max(d,0.)/sw)*(1.-ov);
    c=mix(c,uS[5]*mix(1.,.894+.131*kn.r,close)*mix(.62,1.,smoothstep(.0145,.0040,th)),tg); ro=mix(ro,.92,tg); h=mix(h,-.0011,tg);
    c*=1.-.52*min(1.,.0024/px)*exp(-max(y-.0004,0.)/max(.0024,px));                                       // the seam where the shoe stands in its sole
  }else if(part<1.5){ c=uS[5]*(.949+.076*kn.b); ro=.96; }
  else if(part<2.5){ float r=sin(s.y*560.); c=uS[5]*(.959+.041*r*close); h=.0006*r*close; ro=.92; }
  else if(part<3.5){ c=mix(uS[6]*(.93+.07*sin(s.x*2400.+s.z*1400.)*close),uS[5],.55*fb); ro=.92; }
  else if(part<4.5){   // t: from the floor to the edge. A groove all along, cuts where the foot bends, and the cushion under the heel, seen through a window
    float t=s.y*25., g=.0016/max(.0016,px)*exp(-pow((t-.62)*.040/max(.0016,px),2.)), dw=length(max(vec2(s.z-.088,abs(t-.36)*.040-.0044),0.))-.0030, w=IN(dw), cu=(fract((s.z-.158)/.0170)-.5)*.0170;
    c=uS[3]*(1.-.20*g); c*=1.-.34*IN(abs(cu)-.0010)*step(.166,s.z)*step(s.z,.268)*IN((t-.36)*.040)*(1.-.5*fa); c*=1.-.32*sa*exp(-abs(dw)/sw);
    c=mix(c,uS[2]*(1.-.20*smoothstep(.0030,.0,-dw)),w); ro=mix(.74,.34,w); h=(w*.0006*sin(s.z*420.)-.0007*g)*close; }
  else {   // rubber: edge, tread of zigzag bars on heel and forefoot with grooves across where the foot bends, a round pad to turn on, a bare bridge in between
    float a=clamp((.045-s.z)/.045,0.,1.), b=clamp((s.z-.222)/.084,0.,1.), cap=pow(max(1.-a*a*sqrt(a),0.),.4)*pow(max(1.-b*b,0.),.46), to=smoothstep(.10,.21,s.z), xl=(.041+.0185*to-.0095*smoothstep(.22,.306,s.z))*cap, xm=(.0385+.0100*smoothstep(.13,.24,s.z))*cap, sh=-.0045*smoothstep(.21,.306,s.z), ed=min(xl+sh+.005-s.x,s.x+xm-sh+.005);
    float heel=IN(s.z-.098-.10*abs(s.x)), fore=IN(.146+.16*abs(s.x)-s.z), zz=s.z+abs(fract(s.x/.028)-.5)*.022, bar=IN(abs(fract(zz/.0135)-.5)*.0135-.0040), band=.5+.5*sin(zz*146.), pad=length(vec2(s.x+.012,s.z-.222)), ring=IN(abs(fract(pad/.0095)-.5)*.0095-.0028), inP=IN(pad-.024), cut=max(IN(abs(s.z-.182-.25*abs(s.x))-.0024),max(IN(abs(s.z-.258+.35*abs(s.x))-.0024),IN(abs(s.x+.012)-.0018)*fore*(1.-inP)));
    float t=mix(mix(bar,ring,inP),.59,fa)*(1.-cut*(1.-.7*fb)), tread=max(heel,fore)*IN(.0085-ed);   // the colours of the rubber come ready (shoeRubber); it is mixed as light and handed back as a root
    vec3 u=mix(uRub[2]*.34+.010,mix(uRub[0],uRub[1],max(heel,inP))*mix(.40,1.10,t)*mix(1.,.80+.40*band,.6),tread); u=mix(u,uRub[2]*.55,IN(ed-.0050)); u*=1.-.55*IN(abs(ed-.0068)-.0014);
    c=sqrt(mix(mix(uRub[3],uRub[2]*.70,.55*fb),u,under)); ro=mix(.60,.72,under); h=under*close*tread*t*.0006*(1.-smoothstep(.0006,.0014,px)); }
}`;
function shoeRubber(S){   // the rubber under a shoe, worked out once instead of at every point: the tread in the colour of the sole, greyed and darker the lighter it is; heel and pad in the second colour; the bare bridge; the edge
  const L=S.slice(1).map(humColor), l=.3*L[4].r+.6*L[4].g+.1*L[4].b, q=Math.min(1,Math.max(0,(l-.25)/.55)), rub=new THREE.Color(l,l,l).lerp(L[4],.85).multiplyScalar(.74-.24*q*q*(3-2*q));
  return [rub,rub.clone().lerp(L[1].clone().multiplyScalar(.55).addScalar(.012),.75),L[3],L[4].clone().multiplyScalar(.80)];
}
function gearMaterial(M,T){
  const S=M.shoe, K=T?T.cloth||T:null, u={uSlv:hU(slvInk(M)),uMark:hU(slvInk(M).map(c=>humColor(K?c.g<.2?K.trim:K.color:'#222222'))),uBend:M.bend||(M.bend=hU(new THREE.Vector4())),uS:hU(S.slice(1).map(humRoot)),uRub:hU(shoeRubber(S)),uStyle:hU(S[0]),tWeave:hU(weaveTex()),uSss:hU(new THREE.Vector3(.06,.05,.05)),tCurl:hU(curlTex()),uTall:hU(M.h)};
  const m=new THREE.MeshStandardMaterial({roughness:.6,metalness:0,skinning:true,envMapIntensity:.7});
  return humPatch(m,'gear',Object.assign(u,humRodU(M)),'attribute vec4 aCol; uniform float uTall; varying vec4 vCol; varying vec3 vP0; varying vec2 hUv;','hUv=uv; vCol=aCol; vP0=position*uTall;','varying vec4 vCol; varying vec3 vP0; varying vec2 hUv; uniform sampler2D tWeave; uniform mediump sampler3D tCurl; uniform vec3 uSss,uS[7],uRub[4],uSlv[2],uMark[2]; uniform vec4 uBend; uniform float uStyle;'+HUM_BUMP+HUM_SHOE+SLEEVE,`
    vec3 gc=pow(vCol.rgb,vec3(2.2)); vec3 tg=vec3(0.); float knit=step(.5,vCol.a), smoothK=step(vCol.a,.984)*knit, terry=knit*step(.984,vCol.a)*step(vCol.a,.994), rib=0., gh=0., gr=.86;
#ifdef HUM_FAR
 const float knf=0., c0=0., c1=0.; const vec3 kn=vec3(.8);
#else
 float vd=length(vViewPosition), knf=smoothstep(7.,1.5,vd), c0=smoothstep(5.,1.5,vd), c1=smoothstep(4.5,1.5,vd);
#endif

    vec3 sp=vec3((vCol.r-.502)*.16,hUv.y*.32,hUv.x*.32), dp=fwidth(sp);
#ifndef HUM_FAR
 vec3 kn=texture2D(tWeave,vec2(sp.z,sp.y+sp.x)*62.).rgb;
#endif

    if(knit<.5){ vec3 sc; shoePaint(sp,floor(vCol.g*6.375+.5),clamp(length(dp)*.7,1e-4,.02),step(dp.y,.35*length(dp.xz)),kn,c0,sc,gh,gr); sc*=sc; diffuseColor.rgb=sc*vCol.b*(1.-.34*smoothstep(.45,.95,dot(sc,vec3(.3,.6,.1)))); }
    else if(terry>.5){ float fp=length(fwidth(vP0))*600., lod=log2(max(fp/.146,1.)), k=textureLod(tCurl,vP0*71.,lod).r, soft=textureLod(tCurl,vP0*19.,2.).r; const vec2 e=vec2(.0095,0.); tg=(vec3(textureLod(tCurl,vP0*71.+e.xyy,lod).r,textureLod(tCurl,vP0*71.+e.yxy,lod).r,textureLod(tCurl,vP0*71.+e.yyx,lod).r)-k)*(71./.0095*.00042)*smoothstep(1.3,.3,fp); diffuseColor.rgb=(gc+.0035)*(.48+.74*k)*(.90+.20*soft); gr=.96; }   // towelling: loops of thread, a millimetre each
    else if(smoothK>.5){ float leg=step(.5,vCol.g), lum; vec3 yc=mix(uSlv[0],uSlv[1],leg); lum=dot(yc,vec3(.3,.6,.1)); diffuseColor.rgb=sleeve(vCol,hUv,yc,mix(uMark[0],uMark[1],leg),uBend,c1>0.?texture2D(tWeave,hUv*vec2(150.,110.)).rgb:vec3(.8),c1,max(length(vec2(length(dFdx(vP0)),length(dFdy(vP0))))*.7071,1e-4),gh,gr); diffuseColor.rgb*=1.-.55*smoothstep(.40,.85,lum); }
    else { float fr=1.-smoothstep(.5,1.6,fwidth(hUv.x*2100.)); rib=mix(.5,.5+.5*sin(hUv.x*2100.),fr); float ter=knf>0.?texture2D(tWeave,hUv*vec2(37.,41.)).g:.8; gh=(rib*.0005+ter*.0004)*knf; diffuseColor.rgb=gc*mix(.88,.76+.24*rib,knf)*mix(1.,.84+.24*ter,knf); diffuseColor.rgb*=1.-.42*smoothstep(.40,.85,dot(gc,vec3(.3,.6,.1))); }`,
    {grey:true,rod:9,light:HUM_SKIN_LIGHT,normal:'normal=terry>.5?humSlope(normal,-vViewPosition,vec2(dot(tg,dFdx(vP0)),dot(tg,dFdy(vP0)))):humBump(normal,-vViewPosition,gh);',rough:'roughnessFactor=gr; diffuseColor.rgb*=mix(1.,.74,smoothstep(.35,.75,dot(diffuseColor.rgb,vec3(.3,.6,.1))));',after:' reflectedLight.directSpecular*=1.-.75*terry-.66*smoothK; reflectedLight.indirectSpecular*=1.-.75*terry-.45*smoothK;'+HUM_FORM('vec3(.50)','vec3(.34)'),end:'if(terry+smoothK>.5){ float fz=1.-saturate(dot(normalize(vViewPosition),normal)); gl_FragColor.rgb+=(diffuseColor.rgb+.006*smoothK)*(fz*fz*fz*.40*hAO); } gl_FragColor.rgb/=1.+.85*max(0.,dot(gl_FragColor.rgb,vec3(.3,.6,.1))-.45);',
     far:{bend:'.032',low:'vec3(.50)',edge:'vec3(.34)',shine:'1.',glass:'1.',rough:.75,dull:'*(1.-.75*terry-.62*smoothK)',two:.18,opt:{end:'if(terry>.5) gl_FragColor.rgb+=diffuseColor.rgb*(fe*fe*fe*.40*vF.y); gl_FragColor.rgb/=1.+.85*max(0.,dot(gl_FragColor.rgb,vec3(.3,.6,.1))-.45);'}}});   // the last term: under the lights at the ring white shoes, socks and sleeves were one white patch without any shape
}
// A sleeve for the arm or the leg is a tube of tight cloth, and in one plain colour it looked like plaster. What is drawn on it (hems, seams, pads, creases) has to know where on the tube one is: how far from the nearest end (red, in fifths of
// a millimetre), on a leg or an arm (green), on the left or the right (blue). The picture coordinates count along the limb from the elbow or the knee, and round it from the middle of the pad: the tip of the elbow, the front of the knee.
// The colour, the same for all the sleeves of a man, goes with the man
const SLV={arm:.1257,leg:.1728,dye:{baotie:'#131f3f'}};   // half way round; dye: who wears another colour on his legs than on his arms
const slvInk=M=>[M.slv||new THREE.Color(0),SLV.dye[M.key]?humColor(SLV.dye[M.key]):M.slv||new THREE.Color(0)];
function slvGeo(g,M,F){
  const c=g.attributes.aCol.array, u=g.attributes.uv.array, p=g.attributes.position.array, n=c.length/4, I=g.index.array, h=M.h, on=i=>c[i*4+3]===250, part=i=>(p[i*3]>0?1:0)+(p[i*3+1]<.4?2:0), V=[]; for(let i=0;i<n;i++) if(on(i)) V.push(i); if(!V.length) return;
  if(SLV.dye[M.key]){ const q=new THREE.Color(SLV.dye[M.key]), S=[0,1].map(s=>V.some(i=>part(i)===s+2)); for(let i=0;i<n;i++) if(c[i*4+3]>253&&p[i*3+1]<.4&&S[part(i)&1]){ c[i*4]=q.r*255; c[i*4+1]=q.g*255; c[i*4+2]=q.b*255; } }   // under a dyed sleeve the sock has its colour too: white, it came through round the ankle
  M.slv=new THREE.Color(c[V[0]*4]/255,c[V[0]*4+1]/255,c[V[0]*4+2]/255).convertSRGBToLinear(); const E=new Map(), rim=[[],[],[],[]]; for(let t=0;t<I.length;t+=3) if(on(I[t])) for(let k=0;k<3;k++){ const a=I[t+k], b=I[t+(k+1)%3], q=Math.min(a,b)*n+Math.max(a,b); E.set(q,E.has(q)?-1:q); }
  for(const q of E.values()) if(q>=0){ const a=Math.floor(q/n), b=q%n; rim[part(a)].push([a*3,b*3]); }   // an edge with a triangle on one side only is a rim
  const at=F.num('bind'), J=[34,12,60,54].map((j,s)=>{ const V3=THREE.Vector3, o=i=>new V3(at[i*3],at[i*3+1],at[i*3+2]), m=o(j+2), a=o(j+2).sub(o(j)).normalize(), b=o(j+4).sub(m).normalize(), f=d=>{ const z=new V3(0,0,s>1?1:-1); return z.addScaledVector(d,-z.dot(d)).normalize(); }; return {m,a,b,k:new V3().addVectors(a,b),fa:f(a),fb:f(b)}; }), v=new THREE.Vector3();   // upper and lower part of every limb as it was sculpted: its line, and the side of the pad
  for(const i of V){ const x=p[i*3], y=p[i*3+1], z=p[i*3+2], s=part(i), j=J[s], lo=v.set(x,y,z).sub(j.m).dot(j.k)>0, ax=lo?j.b:j.a, t=v.dot(ax); v.addScaledVector(ax,-t); u[i*2]=Math.acos(clamp(v.dot(lo?j.fb:j.fa)/(v.length()||1),-1,1))/Math.PI*(s>1?SLV.leg:SLV.arm); u[i*2+1]=t*h;
    let d=1; for(const [a,b] of rim[s]){ const ex=p[b]-p[a], ey=p[b+1]-p[a+1], ez=p[b+2]-p[a+2], q=clamp(((x-p[a])*ex+(y-p[a+1])*ey+(z-p[a+2])*ez)/(ex*ex+ey*ey+ez*ez||1),0,1); d=Math.min(d,(x-p[a]-ex*q)**2+(y-p[a+1]-ey*q)**2+(z-p[a+2]-ez*q)**2); }
    c[i*4]=Math.min(255,Math.round(Math.sqrt(d)*h*5000)); c[i*4+1]=s>1?255:0; c[i*4+2]=s&1?255:0; }
}
const SLEEVE=`
float slvLine(float d,float w,float px){ float W=max(w,.6*px); return clamp((W-abs(d))/px+.5,0.,1.)*w/W; }   // a line w wide to either side: thinner than a point of the picture it gets fainter, not wider
vec3 sleeve(vec4 k,vec2 u,vec3 c,vec3 mark,vec4 bend,vec3 kn,float near,float px,out float h,out float ro){   // u: round the limb from the middle of the pad, along it from the joint
  float leg=step(.5,k.g), e=k.r*.051, R=mix(SLVA,SLVL,leg), s=mix(.0195,.0265,leg), b=k.b>.5?mix(bend.x,bend.z,leg):mix(bend.y,bend.w,leg), v=u.y, fine=1.-smoothstep(.0011,.0032,px), far=smoothstep(.0020,.0052,px), rb=1.-smoothstep(.0005,.0011,px); h=0.; ro=.84; vec3 o=c*mix(1.,.80+.32*kn.r,near);
  // the pad: cells of foam under the cloth, whole ones only. From the stands they pass into their mean: drawn stronger there, as they were, they looked like cracks in the sleeve
  { vec2 p=vec2(u.x,v+mix(.004,-.012,leg))/s, r=vec2(1.7320508,1.), a=mod(p+r*.5,r)-r*.5, d=mod(p,r)-r*.5, g=dot(a,a)<dot(d,d)?a:d, q=(p-g)*s/mix(vec2(.042,.054),vec2(.060,.086),leg); float m=1.-smoothstep(.98,1.02,length(q)); vec2 z=abs(g); float w=(.5-max(z.y,z.x*.8660254+z.y*.5))*s, l=mix(slvLine(w,.0019,px),.20,smoothstep(.22,.50,px/s)); o*=1.-m*l*(.46-.14*far); o*=1.+m*(.05-.08*far); h+=m*.0015*smoothstep(-.0005,.0068,w)*fine; }
  // where the joint folds, the cloth is pushed together
  { float f=smoothstep(.42,.92,u.x/R)*exp(-v*v/(.0016+.0006*leg))*(.22+.78*smoothstep(.35,1.5,b)), g=1.-smoothstep(.0022,.0050,fwidth(v)), w=.5+.5*sin(v*250.+2.2*sin(u.x*44.+v*31.)); w=mix(.375,w*w,g); o*=1.-.42*f*(1.-w); h+=.0022*f*w*g; }
  // seams along both sides, and an elastic band at either end. far: from the stands these are drawn a little stronger, or they are not there
  { float l=slvLine(u.x-R*.52,.0009,px); o*=1.-(.34+.36*far)*l; h+=.0005*l*fine*fine; float t=1.-smoothstep(.0205-px*.5,.0205+px*.5,e); o*=mix(1.,.86-.15*far+.10*sin(e*2100.)*rb,t); o*=1.-.42*slvLine(e-.0216,.0010+.0012*far,px); h+=(.0006*t+.0003*t*sin(e*2100.)*rb)*fine; }
  // the maker's mark under the upper end: two small bars, slanted
  { vec2 m=vec2(u.x-R*.30,v+mix(.082,.066,leg)); m.x-=m.y*.45; float a=max(abs(m.x)-.0105,abs(abs(m.y)-.0036)-.0019); o=mix(o,mark,clamp(.5-a/px,0.,1.)); }
  return o; }`.replace(/SLVA/g,SLV.arm.toFixed(4)).replace(/SLVL/g,SLV.leg.toFixed(4));
// The shoes came out of the workshop (tools/human/shoe.py) like rubber boots: toes twice as high as a foot is thick, straight up at the heel, a roll round the opening, and a sole like a plank all round. Here every man's pair gets its shape,
// from what is known of every corner: its place in the shoe's own frame (metres outwards, up from the floor, forwards from the heel) and its place in the parts, whose corners always come in the same order: the padded collar in 8 rings of 44,
// the sole in 7 + 4 rings of 56, every lace in 7 rings of 6. What the shoe is painted by is written anew: heights count from the edge of the sole (at .031), on the sole itself from the floor (0) to its edge (.04), and blue is how much light gets there
function shoeShape(g){
  const A=g.attributes, c=A.aCol.array, u=A.uv, p=A.position.array, H=A.normal.data.array, k=(u.normalized?1/65535:1)*.32, N=A.position.count, st=(a,b,x)=>{ x=clamp((x-a)/(b-a),0,1); return x*x*(3-2*x); };
  const line=(X,Y)=>x=>{ let i=0; while(i<X.length-2&&x>X[i+1]) i++; const t=clamp((x-X[i])/(X[i+1]-X[i]),0,1); return lerp(Y[i],Y[i+1],t); };
  const RIM=line([0,.03,.08,.14,.20,.25,.285,.306],[.047,.042,.037,.033,.031,.033,.039,.045]);   // the upper edge of the sole as it was
  const TOP=line([.14,.17,.185,.20,.215,.23,.245,.26,.275,.29,.300,.310],SHOE.top), NEW=line([.14,.17,.185,.20,.215,.23,.245,.26,.275,.29,.300,.310],SHOE.now), LIP=line(SHOE.lipz,SHOE.lip), Y0=.031, paint=(i,y,a)=>{ if(y!==null) u.array[i*2+1]=u.normalized?Math.round(clamp(y,0,.32)/k):y/k; c[i*4+2]=Math.round(clamp(a,0,1)*255); };
  const hide=[]; for(const sd of [1,-1]){
    const P=[[],[],[],[],[],[]], sock=[]; for(let i=0;i<N;i++){ if(p[i*3]*sd<=0) continue; if(c[i*4+3]>127){ sock.push(i); continue; } P[Math.floor(c[i*4+1]/255*6.375+.5)].push(i); c[i*4+2]=255; } if(P[1].length!==352||P[4].length!==392||P[5].length!==224) continue;
    // where the shoe's own frame lies: x = o + q X + t Z, y = q Y, z = b + q Z
    let n=0, sz=0, sw=0, szz=0, szw=0; for(const i of P[0]){ const z=u.array[i*2]*k, w=p[i*3+2]; n++; sz+=z; sw+=w; szz+=z*z; szw+=z*w; } const q=(szw-sz*sw/n)/(szz-sz*sz/n), b=(sw-q*sz)/n; let sx=0, sxz=0; for(const i of P[0]){ const z=u.array[i*2]*k, x=p[i*3]*sd-q*((c[i*4]/255-.502)*.16); sx+=x; sxz+=x*z; } const t=(sxz-sz*sx/n)/(szz-sz*sz/n), o=(sx-t*sz)/n;
    const get=i=>{ const Z=(p[i*3+2]-b)/q; return [(p[i*3]*sd-o-t*Z)/q,p[i*3+1]/q,Z]; }, put=(i,v)=>{ p[i*3]=sd*(o+q*v[0]+t*v[2]); p[i*3+1]=q*v[1]; p[i*3+2]=b+q*v[2]; };
    // the opening: its line as it was and as it shall be, by the direction seen from its middle
    const col=[], K=SHOE.cut[P[3].length>340?2:P[3].length>300?1:0]; for(let i=0;i<44;i++){ const a=get(P[1][i]), e=get(P[1][i+44]), x=e[0]-a[0], z=e[2]-a[2], l=Math.hypot(x,z)||1; col.push({x:a[0]+x/l*.0005,y:a[1]+.003,z:a[2]+z/l*.0005,ox:x/l,oz:z/l}); }
    let z0=9, z1=-9, cx=0, cz=0; for(const v of col){ z0=Math.min(z0,v.z); z1=Math.max(z1,v.z); cx+=v.x/44; cz+=v.z/44; } for(const v of col){ const f=(v.z-z0)/(z1-z0); v.n=f<.42?K[1]+(K[0]-K[1])*Math.pow(1-f/.42,1.7):K[1]+(K[2]-K[1])*Math.pow((f-.42)/.58,1.5); v.a=Math.atan2(v.z-cz,v.x-cx); }
    const ring=col.slice().sort((a,b)=>a.a-b.a), Q0=new Float32Array(129), Q1=new Float32Array(129), around=(x,z)=>{ const a=(Math.atan2(z-cz,x-cx)/(2*Math.PI)+.5)*128, i=Math.min(127,a|0), f=a-i; return [Q0[i]+(Q0[i+1]-Q0[i])*f,Q1[i]+(Q1[i+1]-Q1[i])*f]; };
    for(let j=0,i=0;j<129;j++){ const a=(j/128-.5)*2*Math.PI; while(i<44&&ring[i].a<a) i++; const e=ring[i%44], f=ring[(i+43)%44], w=(e.a-f.a+6.2832)%6.2832||1, k=((a-f.a+6.2832)%6.2832)/w; Q0[j]=lerp(f.y,e.y,k); Q1[j]=lerp(f.n,e.n,k); }
    const move=(v,cloth)=>{ const [x,y,z]=v, r=RIM(z)-.007, l=LIP(z)-.008, [yo,yn]=around(x,z), w=st(.112,.168,z), hi=y>yo?y+(yn-yo)*(cloth?1-st(yo,yo+.08,y):1):l+(y-r)*(yn-l)/(yo-r), fr=l+(y-r)*(NEW(z)-l)/(TOP(z)-r), Y=y<r?y+(l-r):lerp(hi,fr,w);
      const he=1-st(.07,.15,z), pin=he*SHOE.pin*Math.exp(-(((y-.090)/.034)**2)), fo=st(.15,.20,z)*SHOE.fore*st(.0,.032,Y-LIP(z)); return [x-(x-.003)*(pin+fo),Y,z+(1-st(.02,.07,z))*SHOE.heel*Math.exp(-(((y-.108)/.026)**2))]; };
    for(const i of P[0]){ const r=get(i), e=around(r[0],r[2])[0]-r[1], v=move(r), h=v[1]-LIP(v[2]), f=.0085*(1-st(-.0075,.0025,h)), z=v[2]-clamp(v[2],.050,.235), l=Math.hypot(v[0],z)||1, d=e<.010?.0020*(1-e/.010):0, x1=v[0]-cx, z1=v[2]-cz, m=Math.hypot(x1,z1)||1; put(i,v); paint(i,Y0+h,1-.20*Math.exp(-Math.max(h,0)/.008)); if(f>0||d>0) hide.push([i,-(v[0]/l*f+x1/m*d)*q*sd,-(z/l*f+z1/m*d)*q]); }   // hide: its edges are drawn in below the sole and the collar, or they look out
    for(const i of P[2]){ const v=get(i), e=around(v[0],v[2])[0]; put(i,move(v)); paint(i,null,.45+.55*st(e-.014,e+.012,v[1])); }
    for(const i of sock){ const v=get(i); if(v[1]<.245&&v[2]<.2) put(i,move(v,true)); }
    // laces: narrower, flatter, and from side to side
    for(let s=0;s+42<=P[3].length;s+=42){ const L=[]; for(let r=0;r<7;r++){ const m=[0,0,0]; for(let j=0;j<6;j++){ const v=get(P[3][s+r*6+j]); for(let e=0;e<3;e++) m[e]+=v[e]/6; } L.push(m); }
      for(let r=0;r<7;r++){ const m=move(L[r]), a=get(P[3][s+r*6]), d=get(P[3][s+r*6+3]), T=[a[0]-d[0],a[1]-d[1],a[2]-d[2]], l=Math.hypot(...T), sl=((L[r][0]-L[3][0])*T[0]+(L[r][1]-L[3][1])*T[1]+(L[r][2]-L[3][2])*T[2])/l*SHOE.slant; for(let j=0;j<6;j++){ const i=P[3][s+r*6+j], v=get(i); put(i,[0,1,2].map(e=>m[e]+(v[e]-L[r][e])*SHOE.lace+T[e]/l*sl)); paint(i,null,1-.45*Math.pow(Math.abs(r-3)/3,3)); } } }
    // the collar: a pad of a centimetre that begins flush with the shoe and rolls inwards
    for(let i=0;i<44;i++){ const v=col[i], m=move([v.x,v.y,v.z]); SHOE.pad.forEach(([a,e],r)=>{ const j=P[1][i+44*r]; put(j,[m[0]+v.ox*a,m[1]+e,m[2]+v.oz*a]); paint(j,r<3?Y0+m[1]+e-LIP(m[2]):null,[.80,1,1,.95,.74,.50,.30,.20][r]); if(r<3) c[j*4+1]=0; }); }   // its outer half is painted like the shoe, the inner one like the tongue
    // the sole: from the outline of the upper just above it
    const S=[]; for(let i=0;i<56;i++){ const a=get(P[4][i]), e=get(P[4][i+336]), x=(e[0]-a[0])/.0105, z=(e[2]-a[2])/.0105, l=Math.hypot(x,z); S.push({x:a[0]+x*.0045,z:a[2]+z*.0045,ox:x/l,oz:z/l,e:0}); }
    const U=P[0].map(get).filter(v=>v[1]<.075&&Math.abs(v[1]-LIP(v[2])-.003)<.007); for(const v of S){ let m=-1; for(const w of U){ const x=w[0]-v.x, z=w[2]-v.z; if(Math.abs(x*v.oz-z*v.ox)<.011) m=Math.max(m,x*v.ox+z*v.oz); } v.e=m>-.02&&m<.02?m:0; } for(let r=0;r<2;r++){ const Q=S.map(v=>v.e); S.forEach((v,i)=>v.e=(Q[(i+55)%56]+2*Q[i]+Q[(i+1)%56])/4); }
    S.forEach((v,i)=>{ const z=v.z, out=v.ox>0?st(0,.7,v.ox):0, inn=v.ox<0?st(0,.7,-v.ox):0, wh=1-st(.070,.108,z), wt=st(.245,.290,z), wf=st(.155,.190,z)*(1-wt), wm=Math.max(0,1-wh-wt-wf), B=.0185*Math.pow(st(.222,.322,z),1.25)+.0060*(1-st(-.004,.034,z))+wm*(.0030+.0025*inn), h=LIP(z);
      const F=(a,b1,c1,d1)=>wh*a+wm*(b1[0]*(1-inn)+b1[1]*inn)+wf*(c1+out*.0012)+wt*d1, y=f=>B+(h-B)*f, R=[[-.0055,h-.0040],[0,h+.0003],[.0015,h-.0017],[F(.0022,[.0012,.0004],.0020,.0014),y(.72)],[F(.0016,[-.0012,-.0034],.0012,.0014),y(.52)],[F(.0044,[-.0024,-.0058],.0034,.0012),y(.30)],[F(.0058,[-.0012,-.0046],.0042,.0002),B+.0058]], O=[R[6],[R[6][0]-.0002,B+.0022],[R[6][0]-.0034,B],[R[6][0]-.0034,B]];
      const at=(j,a,e,f,s)=>{ a+=v.e+.0014; put(j,[v.x+v.ox*a,e,v.z+v.oz*a]); paint(j,.04*f,s); }; R.forEach(([a,e],r)=>at(P[4][i+56*r],a,e,[1,1,.97,.72,.52,.30,.16][r],[.4,1,1,.90,.82,1,.92][r])); O.forEach(([a,e],r)=>at(P[5][i+56*r],a,e,[.16,.06,0,0][r],[.90,.84,.70,.70][r])); });
  }
  // light falls on the new shape
  const I=g.index.array, F=new Float32Array(N*3); for(let i=0;i<I.length;i+=3){ const [x,y,z]=[I[i]*3,I[i+1]*3,I[i+2]*3]; if(c[I[i]*4+3]>127) continue; const ax=p[y]-p[x], ay=p[y+1]-p[x+1], az=p[y+2]-p[x+2], bx=p[z]-p[x], by=p[z+1]-p[x+1], bz=p[z+2]-p[x+2], nx=ay*bz-az*by, ny=az*bx-ax*bz, nz=ax*by-ay*bx; for(const e of [x,y,z]){ F[e]+=nx; F[e+1]+=ny; F[e+2]+=nz; } }
  for(let i=0;i<N;i++){ if(c[i*4+3]>127) continue; const l=Math.hypot(F[i*3],F[i*3+1],F[i*3+2]); if(l>0) for(let e=0;e<3;e++) H[i*4+e]=Math.round(F[i*3+e]/l*127); }
  for(const [i,x,z] of hide){ p[i*3]+=x; p[i*3+2]+=z; }
}
const SHOE={   // everything in metres. top, now: the height of the upper along the shoe, as it was and as it is; lip: the upper edge of the sole; cut: height of the opening at the heel, under the ankle and in front, for low, middle and high shoes
  top:[.131,.120,.1105,.102,.0955,.090,.0855,.081,.0765,.070,.060,.050], now:[.122,.1035,.0930,.0835,.0762,.0702,.0660,.0628,.0594,.0540,.0475,.0410], lipz:[0,.03,.08,.14,.20,.25,.285,.306], lip:[.0435,.0435,.0380,.0310,.0280,.0275,.0285,.0310],
  cut:[[.110,.082,.112],[.134,.108,.143],[.150,.123,.160]], pin:.10, fore:.05, heel:.0035, lace:.80, slant:1.6, pad:[[.0009,-.0060],[.0014,.0004],[.0002,.0050],[-.0030,.0074],[-.0074,.0066],[-.0110,.0004],[-.0124,-.018],[-.0134,-.040]]};
function hairMaterial(M){
  const m=new THREE.MeshStandardMaterial({roughness:.62,metalness:0,skinning:true,side:THREE.DoubleSide,envMapIntensity:.30,transparent:true});   // the edge of a beard is a soft one: real transparency, from the skin outwards
  // Tight curls (and, unseen in detail, the short hair under the strips) fill the room over the skin. A few layers of skin lifted off the head, and between one layer and the next the line of sight
  // is followed through the curls in a few steps: what it meets first is seen. All of it happens in the pose the body was made in
  const u={tMask:hU(humMask(M)),uHair:hU(humColor(M.haircol)),uGrow:hU(new THREE.Vector3(M.strips?1:0,M.fade??1,M.h)),uBase:hU(new THREE.Vector2(M.strips?M.strips.base:1,M.strips?M.strips.dark:1)),tCurl:hU(curlTex())};
  return humPatch(m,'fur',u,'attribute vec4 aFur; attribute vec2 aHead; uniform vec3 uGrow; uniform sampler2D tMask; varying vec4 vFur; varying vec3 vHd; varying vec3 vP0,vN0,vE0;','vFur=aFur; vHd=vec3(aHead,aFur.w>.15?textureLod(tMask,aHead,5.2).r:textureLod(tMask,aHead,3.).b); vP0=position*uGrow.z; vN0=normal;',
    'varying vec4 vFur; varying vec3 vHd; varying vec3 vP0,vN0,vE0; uniform sampler2D tMask; uniform vec3 uHair,uGrow; uniform vec2 uBase; vec3 hT,hN; float hOcc; uniform mediump sampler3D tCurl;'+HAIR_LIFT+HUM_BUMP,`
      vec3 n0=normalize(vNormal), eyeV=normalize(vViewPosition); if(dot(n0,eyeV)<0.) n0=-n0; float shade=1., tone=.5, bd=step(.15,vFur.w); hOcc=1.; diffuseColor.a=1.;
      float T=vFur.y*.05, slab=vFur.z;
      vec3 bn=normalize(vN0), be=normalize(vE0), gx=dFdx(vP0), gy=dFdy(vP0), at=vP0, ns, b2=normalize(be-bn*dot(be,bn)+1e-5), b3=cross(bn,b2), v2=normalize(eyeV-n0*dot(eyeV,n0)+1e-5), v3=cross(n0,v2);   // b.., v..: the same three directions in the pose of the model and in the eye of the camera
      float nv=abs(dot(bn,be)), l0=length(gx), l1=length(gy), fp=max(min(l0,l1),max(l0,l1)*.4)*1000., lod=log2(max(fp/.292,1.)); vec2 hm=textureLod(tMask,vHd.xy,max(bd*2.,lod-1.6)).rb; float den=mix(hairEdge(hm.y,uGrow.y),pow(hm.x,1.5),bd); if(vFur.w>.5) den=1.; if(den<.03) discard; float far=max(max(smoothstep(.45,1.5,fp),smoothstep(1.,.55,den)),uGrow.x*(1.-bd));   // fp: millimetres of hair in one pixel
      float hf=smoothstep(1.5,5.,fp); lod+=.6*hf; float tf=textureLod(tCurl,vP0*vec3(5.3)+.37,2.6).r, tg=textureLod(tCurl,vP0*vec3(13.)+.11,max(1.8,log2(max(fp/.80,1.))+.4)).r, tuft=clamp((tf-.5)*1.5+(tg-.5)*1.5+.5,0.,1.);
      // towards the edge hair is shorter and lets the skin through: a beard evenly, hair of the head curl by curl. Every layer takes its share of that
      float grow=mix(mix(.22,.06,bd),1.,smoothstep(mix(.45,.25,bd),mix(.98,.92,bd),vHd.z)), cov=mix(smoothstep(.0,.55,smoothstep(.40,1.,vHd.z)+(tg-.5)*1.1),smoothstep(.25,.98,hm.x),bd); cov=1.-pow(1.-min(cov,.999),min(slab*1.7,1.));
      if(vFur.w>.5){ float k=textureLod(tCurl,vP0*60.,lod).r; tone=k; shade=mix(.30,1.,vFur.x)*(.65+.5*k); hOcc=mix(.2,.8,vFur.x); }
      else { // t: metres along the line of sight; it sinks into the hair, and at the outline of the round head comes out of it again
        float top=T*grow-min(T*.26,.0036)*(1.-tuft), ramp=min(T*.95*grow,.0055), len=T*slab/max(nv,.17)/5., A=0., sh=0., tn=0., tm=0.;
        for(float i=0.;i<5.;i++){ float t=len*(i+.5), y=vFur.x*T-nv*t+t*t*6.; if(y<0.) break; float k=textureLod(tCurl,(vP0-be*t)*35.7,lod).r, c=smoothstep(0.,1.,(top-y)/ramp)*den, w=.12+.10*lod, a=mix(smoothstep(-w,w,k-1.+c*.93),1.-exp(-c*c*len*(500.+1100.*k)),far); a*=1.-A; A+=a; sh+=a*(top-y); tn+=a*k; tm+=a*t; if(A>.97) break; }
        if(A<.02) discard; sh/=A; tone=tn/A; at-=be*tm/A; diffuseColor.a=smoothstep(0.,.92,A)*cov; hOcc=exp(-max(sh,0.)*260.); shade=mix(.22,1.15,hOcc); }
      { const vec2 e=vec2(.0095,0.); float k=textureLod(tCurl,at*35.7,lod).r; ns=vec3(k)-vec3(textureLod(tCurl,at*35.7+e.xyy,lod).r,textureLod(tCurl,at*35.7+e.yxy,lod).r,textureLod(tCurl,at*35.7+e.yyx,lod).r);   // every curl is round and has its own light
        ns=n0*dot(ns,bn)+v2*dot(ns,b2)+v3*dot(ns,b3); hN=normalize(n0+ns*mix(5.,1.6,far)); hf=1.-.65*hf; hT=normalize(cross(hN,vec3(cos(tuft*9.*hf),sin(tuft*7.*hf),.4))+n0*.25); }
      diffuseColor.rgb=(uHair+HAIR_LIFT*(1.+1.6*bd))*shade*(.62+.70*tone)*(.68+.62*tuft)*mix(1.,mix(.85,uBase.y,smoothstep(.70,.97,T/uBase.x)),uGrow.x*(1.-bd));`,
    {fx:faceUni(M),grey:true,light:HUM_HAIR_LIGHT('.80'),place:'vE0=-(mvPosition.xyz*mat3(modelViewMatrix)*mat3(skinMatrix));',normal:'normal=normalize(humBump(n0,-vViewPosition,tuft*.0011)-n0+hN);'});
}
// Straight hair: strips with some hairs each, bent through three points (tools/human/hair.py, groom)
function stripGeo(F){
  const g=new THREE.InstancedBufferGeometry(), rows=F.meta.strips.rows, n=rows*2, p=[], ix=[], si=new Uint8Array(n*4), sw=new Float32Array(n*4);
  for(let i=0;i<rows;i++){ p.push(-.5,i/(rows-1),0,.5,i/(rows-1),0); if(i) ix.push(i*2-2,i*2-1,i*2,i*2-1,i*2+1,i*2); } for(let i=0;i<n;i++){ si[i*4]=9; sw[i*4]=1; }   // 9: the head
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3)); g.setAttribute('skinIndex',new THREE.BufferAttribute(si,4)); g.setAttribute('skinWeight',new THREE.BufferAttribute(sw,4)); g.setIndex(ix);
  stripRim(F); for(const k of ['a','b','c','n']) g.setAttribute('s'+k,new THREE.InstancedBufferAttribute(F.raw('strips_'+k),4,true)); g.userData.n=g.instanceCount=F.raw('strips_a').length/4; g.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,1.15,0),1.95); g.boundingBox=new THREE.Box3(new THREE.Vector3(-1.6,-.6,-1.6),new THREE.Vector3(1.6,3.1,1.6)); return g;
}
function stripRim(F){   // how near the edge of the hair every strip stands: 1 on the edge, 0 from 11 mm on. There they are shorter, finer and let the skin through
  const a=F.raw('strips_a'), w=F.raw('strips_n'), N=a.length/4, m=a instanceof Int16Array?1.1/32767:1.1/127, full=w instanceof Int16Array?32767:127, R=.011/F.meta.h, G=new Map(), key=(x,y,z)=>(x+512)*1048576+(y+512)*1024+z+512, c=v=>Math.floor(v*m/R);
  for(let i=0;i<N;i++) if(w[i*4+3]>full*.5){ const k=key(c(a[i*4]),c(a[i*4+1]),c(a[i*4+2])); let q=G.get(k); if(!q) G.set(k,q=[]); q.push(i); }
  const o=new Float32Array(N); for(let i=0;i<N;i++){ const x=c(a[i*4]), y=c(a[i*4+1]), z=c(a[i*4+2]); let d=1; for(let p=-1;p<2;p++) for(let q=-1;q<2;q++) for(let r=-1;r<2;r++){ const L=G.get(key(x+p,y+q,z+r)); if(L) for(const j of L) d=Math.min(d,Math.hypot(a[i*4]-a[j*4],a[i*4+1]-a[j*4+1],a[i*4+2]-a[j*4+2])*m/R); } o[i]=1-d; }
  for(let i=0;i<N;i++) w[i*4+3]=Math.round(o[i]*full);
}
function stripMaterial(M){
  const m=new THREE.MeshStandardMaterial({roughness:.55,metalness:0,skinning:true,side:THREE.DoubleSide,envMapIntensity:.30}); m.alphaToCoverage=true;
  return humPatch(m,'strips',{tLock:hU(lockTex()),uHair:hU(humColor(M.haircol)),uWide:M.wide||(M.wide=hU(1)),uSize:hU(1/M.h)},`attribute vec4 sa,sb,sc,sn; uniform float uWide,uSize; varying vec2 hUv; varying vec3 vSide,vAlong; varying vec4 vK; vec3 stP,stT,stN,stS;
    void strip(){ float v=position.y; vec3 A=sa.xyz*1.1, C=mix(sc.xyz*1.1,A,sn.w*.20), D=2.*mix(sb.xyz*1.1,A,sn.w*.20)-.5*(A+C); stP=mix(mix(A,D,v),mix(D,C,v),v); stT=normalize(mix(D-A,C-D,v)+1e-7); stS=normalize(cross(stT,sn.xyz)); stN=cross(stS,stT);
      stP+=stS*position.x*sa.w*.005*uWide*(1.-.30*v*v)*uSize; hUv=vec2((floor(sb.w*7.99)+.5+position.x*min(.98,sa.w*(sb.w<.375?1.8:2.2)))/8.,v); }`,
    'vK=vec4(position.y,sc.w,fract(sb.w*71.),sn.w); { mat3 q=mat3(modelViewMatrix)*mat3(skinMatrix); vSide=normalize(q*stS); vAlong=normalize(q*stT); }','varying vec2 hUv; varying vec3 vSide,vAlong; varying vec4 vK; uniform sampler2D tLock; uniform vec3 uHair; vec3 hT,hN; float hOcc,hShine;'+HAIR_LIFT,`
      vec4 tx=texture2D(tLock,hUv); float m; { vec2 px=max(abs(dFdx(hUv)),abs(dFdy(hUv)))*vec2(512.,256.); float sh=clamp((tx.a-.5)/max(fwidth(tx.a),.10)+.5,0.,1.); m=max(px.x,px.y*.3); diffuseColor.a=mix(sh,tx.a*1.25,smoothstep(.9,2.2,m))*smoothstep(.0,.10,vK.x)*(1.-.45*vK.w); if(hUv.x>.75) diffuseColor.a*=smoothstep(2.0,.8,m); } hShine=(hUv.x<.375?3.2:1.7)*mix(1.,.5,smoothstep(1.2,4.,m)); if(diffuseColor.a<.10) discard; vec3 n0=normalize(vNormal), sd=normalize(vSide), al=normalize(vAlong); if(dot(n0,vViewPosition)<0.) n0=-n0;
      hOcc=clamp(vK.y*1.1,0.,1.)*mix(mix(.30,.90,vK.w),1.,smoothstep(0.,.45,vK.x)); hN=normalize(n0+sd*(tx.g-.5)*1.1); hT=normalize(al+sd*(tx.r-.6)*.22+n0*(vK.z-.5)*.25); diffuseColor.rgb=(uHair+HAIR_LIFT*.6)*(.50+.70*tx.r)*(.80+.40*vK.z)*mix(.25,1.05,hOcc);`,
    {grey:true,strip:true,light:HUM_HAIR_LIGHT('hShine'),normal:'normal=hN;'});
}
const _hl=new THREE.Vector3(), _hm=new THREE.Vector3();
function stripLod(R,rn,cam){   // far away fewer, wider strips are drawn: all of them only where one hair can be told from the next
  const g=R.C.geo.strips, t=rn.getRenderTarget(), d=Math.max(.3,_hl.setFromMatrixPosition(R.head.matrixWorld).distanceTo(_hm.setFromMatrixPosition(cam.matrixWorld))), px=(t?t.viewport.w:rn.domElement.height)/(2*Math.tan(cam.fov*Math.PI/360)*d), f=clamp(px/1500,.14,1); g.instanceCount=Math.max(1,Math.round(g.userData.n*f)); R.C.M.wide.value=Math.pow(f,-.62);
}
const IRIS={brown:[[.026,.010,.004],[.150,.066,.025]],hazel:[[.042,.026,.008],[.200,.128,.044]],grey:[[.046,.050,.050],[.240,.255,.250]],blue:[[.032,.050,.068],[.165,.245,.315]]};   // the dark and the bright fibres
function eyeRest(g,u){   // The eyes as they were modelled look outwards, each by up to 9 degrees, and down by up to 8: a man who looks at nothing. Where the iris of his left eye points (radians outwards and down); the picture turns it straight
  const P=g.attributes.position, U=g.attributes.uv, e=u.uEye.value, k=U.normalized?1/(U.array instanceof Uint16Array?65535:255):1; let x=0, y=0, z=0;
  for(let i=0;i<P.count;i++){ if(!(P.getX(i)>0)) continue; const a=U.getX(i)*k, b=U.getY(i)*k, c=a+b>1?.705:.291, d=a+b>1?.703:.291; if(Math.hypot(a-c,b-d)>.0565) continue; x+=P.getX(i)-e.x; y+=P.getY(i)-e.y; z+=P.getZ(i)-e.z; }
  if(z>0) u.uRest.value.set(Math.atan2(x,z),-Math.atan2(y,z)-.066);   // a little down they stay: the lower lid touches the iris, the upper one covers its edge
}
function eyeMaterial(M){   // both eyes of the picture have their middle at a known place: the iris is coloured from there, the lid shades the top, a lamp is reflected in it
  const X=faceUni(M), m=new THREE.MeshStandardMaterial({roughness:.22,metalness:0,skinning:true,envMapIntensity:.18});   // the hall is mirrored in it as a faint veil: more of it, and a dark eye turns milky
  const ir=(M&&IRIS[M.iris]||IRIS.brown).map(c=>hU(new THREE.Vector3(...c))); return humPatch(m,'eye',{uIris0:ir[0],uIris1:ir[1],tEye:hU(humTex('eye.jpg')),uGaze:X.uGaze,uEye:X.uEye,uLid:X.uLid,uRest:X.uRest},'varying vec2 hUv; varying vec3 vEl; uniform vec2 uGaze,uRest; uniform vec3 uEye; vec3 gazeTurn(vec3 v,float sd){ float a=uGaze.y+uRest.y, c=cos(a), s=sin(a); v=vec3(v.x,v.y*c+v.z*s,v.z*c-v.y*s); a=uGaze.x-sd*uRest.x; c=cos(a); s=sin(a); return vec3(v.x*c+v.z*s,v.y,v.z*c-v.x*s); }','hUv=uv; { float sd=position.x>0.?1.:-1.; vec3 ec=vec3(sd*uEye.x,uEye.yz), d=gazeTurn(transformed-ec,sd); vEl=normalize(d)*vec3(sd,1.,1.); transformed=ec+d; }','varying vec2 hUv; varying vec3 vEl; uniform sampler2D tEye; uniform vec3 uIris0,uIris1; uniform float uLid;',`
    hAO=.42+.58*hAO; vec2 ec=hUv.x+hUv.y>1.?vec2(.705,.703):vec2(.291,.291), e=(hUv-ec)/.113; float e0=length(e); e*=(e0<.82?1.2195:e0<1.7?(1.+(e0-.82)*.7955)/e0:1.);   // a real iris is a little smaller than the one in the picture
    vec3 ey=pow(texture2D(tEye,ec+e*.113).rgb,vec3(2.2)); float er=length(e), fib=clamp(dot(ey,vec3(.55,.30,.15))*9.,0.,1.);
    float top=mix(.24,-.36,uLid), lid=smoothstep(top-.30,top+.03,vEl.y), cor=smoothstep(.42,1.,abs(vEl.x));   // vEl: where on the eye, as it lies behind the lids (to the outer corner, up, forwards). The upper lid and its lashes shade what is right below them, wherever the eye looks, and the corners lie deep
    vec3 iris=mix(uIris0,uIris1,fib)*mix(1.25,.40,smoothstep(.45,1.,er)); iris*=smoothstep(.30,.40,er); vec3 white=mix(vec3(dot(ey,vec3(.3,.6,.1))),ey,.7)*vec3(.80,.72,.64)*mix(vec3(1.),vec3(1.,.84,.80),cor)*(1.-.30*smoothstep(1.2,2.0,er));
    diffuseColor.rgb=mix(iris,white,smoothstep(.95,1.06,er))*mix(1.,.30,lid)*(1.-.35*cor)*mix(.55,1.,hAO); float glint=smoothstep(.20,.10,length((e-vec2(-.30,.30))*vec2(1.,1.15)))*smoothstep(.15,.5,hAO)*(1.-.75*lid);`,{grey:true,after:' reflectedLight.directSpecular*=.22;',end:'gl_FragColor.rgb+=vec3(.95,.93,.90)*glint;'}); }   // a wet eye mirrors a lamp as a point, and that point is painted (glint); the wide sheen a lamp leaves on a rough ball made the iris milky whenever he looked up into the lights
const BROW={gaoxiang:[.80,.88],chengfeng:[.80,.88],songyu:[.80,.88],leiming:[1.05,.80]};   // how densely their brows are drawn (exponent, most): fine black hairs with light skin between them, and from a few metres off only the skin was left
function faceMaterial(M){ const m=new THREE.MeshStandardMaterial({roughness:.8,metalness:0,skinning:true,transparent:true,depthWrite:false,side:THREE.DoubleSide,envMapIntensity:.3}); m.polygonOffset=true; m.polygonOffsetFactor=-1; m.polygonOffsetUnits=-2;
  return humPatch(m,'face',{tFace:hU(humTex('face_19.webp')),uHair:hU(humColor(M.haircol)),uBrow:hU(new THREE.Vector2(...BROW[M.key]||[1.4,.74]))},'varying vec2 hUv;','hUv=uv;','varying vec2 hUv; uniform sampler2D tFace; uniform vec3 uHair; uniform vec2 uBrow;',`vec4 fc=texture2D(tFace,hUv); diffuseColor.rgb=uHair*(.25+.95*fc.r)+.007; float la=step(.5,hUv.x)*step(hUv.x,.75)*step(hUv.y,.5), lo=step(hUv.y,.234)*(1.-step(hUv.x,.66)*step(.2,hUv.y));   // brows as they are, lashes of a man: short above, hardly any below
    diffuseColor.a=mix(pow(fc.a,uBrow.x)*uBrow.y,pow(fc.a,.72)*mix(.55,.16,lo),la);`,{fx:faceUni(M),grey:true,end:'gl_FragColor.rgb=min(gl_FragColor.rgb,diffuseColor.rgb*1.15);'}); }
function mouthMaterial(M){ const m=new THREE.MeshStandardMaterial({roughness:.34,metalness:0,skinning:true,envMapIntensity:.40});   // teeth and tongue: wet, and the darker the further back
  const X=faceUni(M); if(X.uJaw) return humPatch(m,'bite',{uOpen:X.uOpen,uJaw:X.uJaw,uSss:hU(new THREE.Vector3(.44,.38,.33))},'attribute vec4 aCol; uniform mat4 uJaw[2]; varying vec4 vCol; varying vec3 vFw;','transformed+=((aCol.w>.5?uJaw[1]:uJaw[0])*vec4(position,1.)).xyz; vCol=aCol; vFw=normalMatrix*(boneMatX*vec4(0.,.12,1.,0.)).xyz;','varying vec4 vCol; varying vec3 vFw; uniform float uOpen; uniform vec3 uSss;','diffuseColor.rgb=pow(vCol.rgb,vec3(2.2))*pow(vec3(hAO),vec3(.80,1.05,1.12))*mix(.04,.54,uOpen);   // lips and cheeks keep the light off, the more the further in; what gets there has bounced off red walls\n',{grey:true,light:HUM_SKIN_LIGHT,rough:'float soft=smoothstep(.70,.55,vCol.g); roughnessFactor=mix(.34,.58,soft);',normal:'normal=normalize(mix(normal,normalize(vFw),.35));',after:' reflectedLight.directDiffuse*=mix(.35,1.,hAO)*(1.-.35*soft); reflectedLight.directSpecular*=uOpen*hAO*(1.-.6*soft); reflectedLight.indirectSpecular*=uOpen*hAO;'});
  return humPatch(m,'mouth',{uOpen:X.uOpen,uSss:hU(new THREE.Vector3(.44,.38,.33))},'attribute vec4 aCol; varying vec4 vCol; varying vec3 vFw;','vCol=aCol; vFw=normalMatrix*(boneMatX*vec4(0.,.12,1.,0.)).xyz;','varying vec4 vCol; varying vec3 vFw; uniform float uOpen; uniform vec3 uSss;','diffuseColor.rgb=pow(vCol.rgb,vec3(2.2))*pow(vec3(mix(.25,1.,smoothstep(0.,.8,hAO))),vec3(.75,1.08,1.16))*mix(.05,.78,uOpen);   // the light in there has bounced off red walls; and teeth are ivory, not the white of paper: next to a lit face they were the brightest thing in the picture\n',{fx:X,grey:true,light:HUM_SKIN_LIGHT,normal:'normal=normalize(mix(normal,normalize(vFw),.62));',after:' reflectedLight.directDiffuse*=mix(.35,1.,hAO); reflectedLight.directSpecular*=uOpen; reflectedLight.indirectSpecular*=uOpen;'}); }
// The photo of a star's head goes down to the middle of his neck. Behind and at the sides the neck is dark in it (2: less than half as light as his face), and from behind, the way the game mostly shows him, the head sat on the shoulders like something put on.
// Lower edge of the head (in heights of the man), and how much lighter his neck has to be to have the colour of his body. Face, ears and hair stay the photo; only the black squares in the left ear of one of them are filled with the colour of the ear
const NAPE={curry:[.8712,1.20,1.26,1.48],sga:[.8801,2.45,2.47,2.0],wemby:[.8833,1.10,1.18,1.36],jokic:[.8826,1,1,1],lebron:[.8818,1,1,1],durant:[.8790,1,1,1]};
function starMaterial(M){ const u={tHead:hU(null),uTint:hU(new THREE.Vector3(...M.tint.map((t,i)=>t*HUM.S.meta.ref[i]))),tFur:hU(humTex('fur.png',{linear:true,repeat:true})),uSss:hU(new THREE.Vector3(.27,.12,.075)),uSweat:M.sweat||(M.sweat=hU(.2)),uSelf:hU(1),uNape:hU(new THREE.Vector3(NAPE[M.star][0],M.h*100,M.star==='wemby'?1:0)),uNapeC:hU(new THREE.Vector3(...NAPE[M.star].slice(1)))};   // aFade: the colour of the body's own skin there, and how much of the photo is seen
  u.tHead.value=humTex(`head_${M.star}.jpg`);
  const m=new THREE.MeshStandardMaterial({roughness:.6,metalness:0,skinning:true,side:THREE.DoubleSide,envMapIntensity:.50}); m.alphaToCoverage=true;   // both sides: the ears of these models have small holes, through which their own back shows, not the hair behind
  return humPatch(m,'star',u,'attribute vec4 aFade; varying vec4 vFade; varying vec2 hUv; varying vec4 vFw; uniform vec3 uNape;','hUv=uv; vFade=aFade; { vec3 c=vec3(position.x,position.y-uNape.x,position.z)*uNape.y; float b=smoothstep(.30,-.25,normal.z)*smoothstep(2.6,.4,c.z); vFw=vec4(normalMatrix*(boneMatX*vec4(0.,.12,1.,0.)).xyz,b*(1.-smoothstep(mix(2.,4.2,b),mix(4.,6.4,b),c.y))-uNape.z*step(7.4,c.x)*step(abs(c.y-11.75),2.95)*step(abs(c.z-1.95),1.25)); }','varying vec2 hUv; varying vec4 vFade; varying vec4 vFw; uniform sampler2D tHead,tFur; uniform float uSweat,uSelf; uniform vec3 uTint,uSss,uNapeC;'+HUM_BUMP,`
    diffuseColor.a=smoothstep(.02,.20,vFade.a); if(diffuseColor.a<.02) discard; float fw=smoothstep(.16,.80,vFade.a), pore=texture2D(tFur,hUv*60.).b*.6+texture2D(tFur,hUv*190.).r*.4; vec3 hd=pow(texture2D(tHead,hUv).rgb,vec3(2.2)), sk=vFade.rgb*2.*uTint; float hr=1.-smoothstep(.02,.10,dot(hd,vec3(.3,.6,.1)));
    hd=mix(hd,vec3(.605,.27,.16),smoothstep(.3,.9,-vFw.w)*smoothstep(.17,.07,dot(hd,vec3(.3,.6,.1)))); float nape=max(vFw.w,0.), fp=fw*(1.-nape); hd=mix(vec3(dot(hd,vec3(.3,.6,.1))),hd,.95)*.90*mix(vec3(1.),uNapeC,nape); hAO=mix(hAO,1.,.45*fp); diffuseColor.rgb=mix(sk*(.90+.20*pore),hd,fw);`,   // the picture as it is: its own soft shadows are in it already
    {fx:faceUni(M),light:HUM_SKIN_LIGHT,rough:'roughnessFactor=mix(mix(.66-.10*uSweat,.58,fw),.96,hr*fw)+(pore-.5)*.24;',normal:`vec3 hb=pow(textureLod(tHead,hUv,3.5).rgb,vec3(2.2)); float bk=smoothstep(.30,-.55,dot(normal,normalize(vFw.xyz)))*fp*(1.-smoothstep(1.3,2.3,hb.r/max(hb.b,.004)))*(1.-smoothstep(.30,.50,dot(hb,vec3(.3,.6,.1))));   // hair at the back of the head: the picture is grey and smooth there, with the light of the day it was taken in it as grey patches. It is known by its hue, in the picture out of focus: point by point the edge of what was drawn over came out ragged. The face and the hair over it stay the picture
      normal=normalize(mix(normal,normalize(vFw.xyz),.22*fp*(1.-bk))); float curl=texture2D(tFur,hUv*34.).g*.6+texture2D(tFur,hUv*71.).r*.4; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*(.20+.62*curl)*min(1.,.11/max(dot(diffuseColor.rgb,vec3(.3,.6,.1)),.001)),bk);
      normal=humBump(normal,-vViewPosition,(pore*.00025+curl*.0016*bk)*smoothstep(2.2,.5,length(vViewPosition)*.25));`,after:' totalEmissiveRadiance+=diffuseColor.rgb*(.08*fp*uSelf);'}); }
// ---------- how a referee wears his suit ----------
// The shirt hung out, and its hem ran in and out of the trousers like a torn edge; in the armpits every corner followed the arm or the ribs, whichever had been nearer, and stuck out as a spike when he swung his arms. Put right when he is loaded, once the skin knows its bones (bnChar):
//   the shirt is tucked in. Over the last hand's breadth it comes in to the belt, what hung lower is folded away behind it, and belt, hem and the edge of the trousers go with the hips alone: with a share of the thighs in it the waist rose and fell with every step.
//   round the shoulder the share of the arm is spread evenly over the cloth, from the ribs to the cuff.
// aTrim: on the trousers how far below their upper edge (0..1 the belt), on the shirt 2 + how far from the neck (2..3 the collar)
function suitWear(C){
  const g=C.geo.suit, A=g.attributes, p=A.position.array, N=p.length/3, I=g.index.array, J=A.skinIndex.array, W=A.skinWeight.array, full=W instanceof Uint16Array?65535:255, ao=A.aAO.array, S=x=>{ x=x<0?0:x>1?1:x; return x*x*(3-2*x); };
  const id=new Int32Array(N), par=new Int32Array(N), at=new Map(), root=i=>{ while(par[i]!==i) i=par[i]=par[par[i]]; return i; }; for(let i=0;i<N;i++){ const k=(Math.round(p[i*3]*2e4+32768)*65536+Math.round(p[i*3+1]*2e4+32768))*65536+Math.round(p[i*3+2]*2e4+32768); let j=at.get(k); if(j===undefined) at.set(k,j=i); par[i]=i; id[i]=j; }   // corners at one place are one
  const E=new Map(); for(let i=0;i<I.length;i+=3) for(let a=0;a<3;a++){ const u=id[I[i+a]], v=id[I[i+(a+1)%3]], k=u<v?u*N+v:v*N+u; par[root(u)]=root(v); E.set(k,(E.get(k)||0)+1); }
  const top=new Float32Array(N).fill(-9); for(let i=0;i<N;i++){ const r=root(id[i]); top[r]=Math.max(top[r],p[i*3+1]); } const shirt=i=>top[root(id[i])]>.8;
  const neck=[], cuff=[[],[]], rim=new Set(); for(const [k,c] of E) if(c===1){ const u=Math.floor(k/N), v=k%N, y=p[u*3+1]; if(!shirt(u)){ if(y>.5) rim.add(u).add(v); } else if(y>.8) neck.push([u,v]); else if(y>.68) cuff[p[u*3]>0?0:1].push(u); }   // the open edges
  // four bones for every corner, the way bnSkin does it. w: what the bones used want
  const w=new Float32Array(BN.MAX), used=[], put=(b,x)=>{ if(x>0){ if(w[b]===0) used.push(b); w[b]+=x; } }, own=(i,m)=>{ for(let k=i*4;k<i*4+4;k++) put(J[k],W[k]/full*m); };
  const four=i=>{ used.sort((a,b)=>w[b]-w[a]); const n=Math.min(4,used.length), y=used.length>4?w[used[4]]:0; let s=0, left=full; for(let j=0;j<n;j++) s+=w[used[j]]-=y-(j?0:1e-6); for(let j=0;j<4;j++){ const x=j<n?Math.round(w[used[j]]/s*full):0; J[i*4+j]=j<n?used[j]:0; W[i*4+j]=x; left-=x; } W[i*4]+=left; for(const b of used) w[b]=0; used.length=0; };
  // the sleeves
  const v=new THREE.Vector3(), R=C.B.rest66; for(const s of [0,1]){ const a=s?32:10, o=BN.N+s*14, sg=s?-1:1, arm=new Set([a+2,a+3,a+4,a+5,o,o+1,o+7,o+8,o+9]), len=Math.abs(R[a+4].x-R[a+2].x), f=new Float32Array(N), h=new Float32Array(N), t=new Float32Array(N), x=new Float32Array(N), q=new Float32Array(N*2), d=new Float32Array(N*2), n=new Uint8Array(N), L=[];
    for(let i=0;i<N;i++){ if(id[i]!==i||p[i*3]*sg<=0||p[i*3+1]<.6||!shirt(i)) continue; v.fromArray(p,i*3).applyMatrix4(C.B.inv[a+2]); x[i]=v.x*sg; t[i]=clamp(x[i]/len*2,0,1); f[i]=clamp((.125-Math.hypot(x[i]-clamp(x[i],0,len),v.y,v.z))/.040,0,1)*clamp((x[i]+.085)/.035,0,1); if(!f[i]) continue;   // in the frame of the arm: how far along it, how near to it
      let c=9; for(const k of cuff[s]) c=Math.min(c,Math.hypot(p[i*3]-p[k*3],p[i*3+1]-p[k*3+1],p[i*3+2]-p[k*3+2])); h[i]=.6*f[i]*clamp(c/.040-.3,0,1); }   // the cuff holds on to the arm
    for(let i=0;i<N;i++) if(id[i]===i&&p[i*3]*sg>-.02) for(let k=i*4;k<i*4+4;k++){ const y=W[k]/full; if(arm.has(J[k])) q[i*2]+=y; else if(J[k]===a||J[k]===a+1) q[i*2+1]+=y; }
    for(const k of E.keys()){ const u=Math.floor(k/N), e=k%N; if(h[u]||h[e]){ L.push(u,e); n[u]++; n[e]++; } }
    for(let r=0;r<60;r++){ d.fill(0); for(let k=0;k<L.length;k+=2){ const u=L[k]*2, e=L[k+1]*2; d[u]+=q[e]; d[u+1]+=q[e+1]; d[e]+=q[u]; d[e+1]+=q[u+1]; } for(let i=0;i<N;i++) if(h[i]){ q[i*2]+=(d[i*2]/n[i]-q[i*2])*h[i]; q[i*2+1]+=(d[i*2+1]/n[i]-q[i*2+1])*h[i]; } }
    for(let i=0;i<N;i++){ const k=id[i], m=f[k]; if(!m) continue; const u=clamp((x[k]+.06)/.05,0,1); own(i,1-m); put(5,Math.max(0,1-q[k*2]-q[k*2+1])*m); put(a,q[k*2+1]*(1-u)*m); put(a+1,q[k*2+1]*u*m); put(a+2,q[k*2]*(1-t[k])*m); put(a+3,q[k*2]*t[k]*m); four(i); } }
  // the arm is thinner in the sleeve than it is: swung far back it came through the cloth
  const bp=C.geo.body.attributes.position; for(const s of [0,1]){ const a=s?32:10, sg=s?-1:1, M=C.B.inv[a+2], back=M.clone().invert(); let c=0; for(const i of cuff[s]){ v.fromArray(p,i*3).applyMatrix4(M); c+=(v.x*sg+.063*v.z)/cuff[s].length; }
    for(let i=0;i<bp.count;i++){ const y=bp.getY(i); if(bp.getX(i)*sg<.07||y<.62||y>.90) continue; v.fromBufferAttribute(bp,i).applyMatrix4(M); const x=v.x*sg, k=1-.38*S((c-.063*v.z-x-.003)/.011); if(k>.9999||x<-.06||Math.hypot(v.y,v.z)>.08) continue; v.y*=k; v.z*=k; v.applyMatrix4(back); bp.setXYZ(i,v.x,v.y,v.z); } }
  // the waist. Y, Q: the upper edge of the trousers all the way round, how high and how far out
  const H=128, CZ=.018, Y=new Float32Array(H), Q=new Float32Array(H), ang=(x,z)=>(Math.atan2(x,z)/(2*Math.PI)+1)%1*H, look=(T,t)=>{ const i=Math.floor(t)%H; return lerp(T[i],T[(i+1)%H],t-Math.floor(t)); }, B=[...rim].map(i=>[ang(p[i*3],p[i*3+2]-CZ),p[i*3+1],Math.hypot(p[i*3],p[i*3+2]-CZ)]).sort((a,b)=>a[0]-b[0]);
  for(let k=0;k<H;k++){ const j=Math.max(0,B.findIndex(b=>b[0]>k)), b=B[j], a=B[(j+B.length-1)%B.length], t=clamp(((k-a[0]+H)%H)/((b[0]-a[0]+H)%H||1),0,1); Y[k]=lerp(a[1],b[1],t); Q[k]=lerp(a[2],b[2],t); }
  const trim=new Float32Array(N), moved=new Uint8Array(N); for(let i=0;i<N;i++){ const x=p[i*3], y=p[i*3+1], z=p[i*3+2]-CZ, sh=shirt(i), t=ang(x,z), yb=look(Y,t), b=look(Q,t)+.0045, r=Math.hypot(x,z)||1e-4, u=(y-yb)/SUIT.high; let q=r, to=y, hold=0;
    if(sh){ let d=9; if(y>.78) for(const [a,b] of neck){ const ax=p[a*3], ay=p[a*3+1], az=p[a*3+2], ex=p[b*3]-ax, ey=p[b*3+1]-ay, ez=p[b*3+2]-az, k=clamp(((x-ax)*ex+(y-ay)*ey+(z+CZ-az)*ez)/(ex*ex+ey*ey+ez*ez+1e-12),0,1); d=Math.min(d,Math.hypot(x-ax-ex*k,y-ay-ey*k,z+CZ-az-ez*k)); } trim[i]=2+Math.min(d/.0085,8);
      if(u<1){ if(u>0) q=b-.0012+(r-b)*u*(2-u)+4*u*(1-u)*(1-u)*(SUIT.fold*Math.sin(t/H*6.2832*13+2.1*Math.sin(t/H*6.2832*4))+SUIT.full); else { q=b-.0065; to=yb-Math.min(.016,(yb-y)*.35); } ao[i]=Math.max(ao[i],255*(.74+.26*clamp(u*1.6,0,1))); hold=1-S((y-yb-.006)/.060); } moved[i]=u<1.4?1:0; }
    else { trim[i]=clamp((yb-y)/SUIT.belt,0,1.7); if(y>.5){ const e=S(1-(yb-y)/.050); q=r+.0045*e; moved[i]=e>0?1:0; hold=1-S((yb-y-.018)/.050); ao[i]=Math.max(ao[i],240*S((y-.505)/.025)); } }   // the shade on the trousers was that of a shirt hanging over them
    if(hold>0){ own(i,1-hold); put(0,hold); four(i); } if(q!==r||to!==y){ p[i*3]=x*q/r; p[i*3+1]=to; p[i*3+2]=CZ+z*q/r; } }
  g.setAttribute('aTrim',new THREE.BufferAttribute(trim,1));
  const F=new Float32Array(N*3), nor=A.normal; for(let i=0;i<I.length;i+=3){ const a=I[i]*3, b=I[i+1]*3, c=I[i+2]*3, ux=p[b]-p[a], uy=p[b+1]-p[a+1], uz=p[b+2]-p[a+2], wx=p[c]-p[a], wy=p[c+1]-p[a+1], wz=p[c+2]-p[a+2]; for(let k=0;k<3;k++){ const o=id[I[i+k]]*3; F[o]+=uy*wz-uz*wy; F[o+1]+=uz*wx-ux*wz; F[o+2]+=ux*wy-uy*wx; } }
  for(let i=0;i<N;i++) if(moved[i]){ const o=id[i]*3, l=127/(Math.hypot(F[o],F[o+1],F[o+2])||1); nor.setXYZ(i,F[o]*l,F[o+1]*l,F[o+2]*l); }
}
const SUIT={high:.075,fold:.0022,full:.0016,belt:.0190};   // in body heights: how far up from the belt the shirt fills out, its folds there, how much it billows; the belt
const _suitM={};
function suitMaterial(M){ const n=M.key; if(_suitM[n]) return _suitM[n]; if(n.startsWith('coach')){   // wool: no shine, a soft light rim, a fine weave from close by and folds that are drawn, for the suit is a smooth shape
    const m=new THREE.MeshStandardMaterial({roughness:.92,metalness:0,skinning:true,side:THREE.DoubleSide,envMapIntensity:.45,map:humTex('coach_suit'+n.slice(5)+'.jpg')});
    return _suitM[n]=humPatch(m,'coach',{uSss:hU(new THREE.Vector3(.06,.05,.05)),tWeave:hU(weaveTex()),tFold:hU(foldTex())},'varying vec2 hUv;','hUv=uv;','varying vec2 hUv; uniform vec3 uSss; uniform sampler2D tWeave,tFold;'+HUM_BUMP,`#include <map_fragment>
      float cl=smoothstep(.34,.20,dot(diffuseColor.rgb,vec3(.3,.6,.1))), nf=smoothstep(6.,1.2,length(vViewPosition)); vec3 wv=nf>0.?texture2D(tWeave,hUv*150.).rgb:vec3(.5); float f0=texture2D(tFold,vec2(hUv.x*2.1+hUv.y*.5,hUv.y*1.5)).r, f1=texture2D(tFold,vec2(hUv.x*4.3-hUv.y*.9,hUv.y*2.7+.3)).r, fold=(f0-.35)*.0062+(f1-.35)*.0026; fold*=cl; diffuseColor.rgb*=(1.+clamp(fold*38.,-.20,.10))*mix(1.,.86+.26*wv.r,nf*cl);`,
      {grey:true,light:HUM_SKIN_LIGHT,normal:'normal=humBump(normal,-vViewPosition,fold+wv.r*.00022*nf*cl);',after:' reflectedLight.directSpecular*=.5;'+HUM_FORM('vec3(.50)','vec3(.40)'),end:'{ float fz=pow(1.-saturate(dot(normalize(vViewPosition),normal)),3.); gl_FragColor.rgb+=diffuseColor.rgb*fz*.30*hAO; }',
       far:{bend:0,low:'vec3(.50)',edge:'vec3(.40)',shine:'.5',glass:'.9',rough:.9,opt:{rough:'roughnessFactor=.98;',end:'gl_FragColor.rgb+=diffuseColor.rgb*(fe*fe*fe*.30*vF.y);'}}}); }
  const m=new THREE.MeshStandardMaterial({roughness:.85,metalness:0,skinning:true,side:THREE.DoubleSide,map:humTex(n==='ref1'?'ref_suit1_48.jpg':'ref_suit_48.jpg'),normalMap:humTex('ref_suit_n67.jpg',{linear:true})});   // RG: slope of the creases, B: how much light reaches the cloth there, .5 = as much as flat cloth gets (tools/human/refshirt.py)
  return _suitM[n]=humPatch(m,'suit',{uSss:hU(new THREE.Vector3(.06,.05,.05)),tWeave:hU(weaveTex())},'attribute float aTrim; varying vec3 vTrim;','vTrim=vec3(aTrim,position.xz);','#define HUM_CLOTH\nuniform vec3 uSss; uniform sampler2D tWeave; varying vec3 vTrim; float gBelt; vec3 gFold;',`#include <map_fragment>
      gFold=texture2D(normalMap,vUv).xyz; { float q=vTrim.x, e=fwidth(q)+.02; gBelt=0.;
        if(q<1.95){ gBelt=1.-smoothstep(1.-e,1.,q); vec2 b=vec2(abs(vTrim.y),abs(q-.5)); float k=gBelt*step(.03,vTrim.z)*(1.-smoothstep(.0098,.0106,b.x))*max(smoothstep(.0072,.0080,b.x),smoothstep(.30,.36,b.y)); diffuseColor.rgb=mix(mix(vec3(.0036,.0037,.0043),vec3(.0065),gBelt),vec3(.30),k); }   // plain black cloth, a belt and its buckle: the picture is of a pair of jeans, bleached at the thighs and black where a shirt hung over it
        else { vec3 c=diffuseColor.rgb/max(diffuse,vec3(.02)); diffuseColor.rgb=mix(mix(vec3(.203,.207,.225)*diffuse,diffuseColor.rgb*.215/max(min(c.r,min(c.g,c.b)),.215),smoothstep(5.2,6.6,q)),vec3(.0095),1.-smoothstep(3.-e,3.,q)); }
        diffuseColor.rgb*=mix(.5+gFold.z,1.,gBelt);
        #ifndef HUM_FAR
          diffuseColor.rgb*=1.+(texture2D(tWeave,vUv*260.).r-.74)*.34*step(2.,q);
        #endif
      }`,{grey:true,light:HUM_SKIN_LIGHT,ownNormal:true,normal:'{ vec2 q=gFold.xy*2.-1.; normal=perturbNormal2Arb(-vViewPosition,normal,normalize(vec3(q*(1.-.8*gBelt)*mix(.6,1.,smoothstep(.01,.08,diffuseColor.g)),sqrt(max(.04,1.-dot(q,q))))),faceDirection); }',rough:'roughnessFactor=mix(roughnessFactor,.42,gBelt);',far:{bend:0,shine:'1.',glass:'1.',rough:.85}}); }

// ---------- textures of hair, made on the spot ----------
let _stub=null;
function stubTex(){   // short hairs that lie on the skin, 3 x 3 cm, tileable. R: every value equally often, so R > 1-c is true for the share c of the skin: how densely hair grows decides which of the hairs are seen. G: a number per hair. B: shaved hairs, a dot each
  if(_stub) return _stub; const n=512, m=n-1, H=new Float32Array(n*n), I=new Uint8Array(n*n), c=new Uint32Array(4097), d=new Uint8Array(n*n*4); let sd=23; const R=()=>(sd=(sd*16807)%2147483647)/2147483647;
  for(let k=0;k<5200;k++){ let x=R()*n,y=R()*n,a=(R()-.5)*1.5; const h=.35+.65*R(),w=(R()-.5)*.16,l=26+R()*44,id=20+R()*235|0;
    for(let i=0;i<l;i+=1.2){ const t=i/l, r=1.45-.45*t, v=h*(1-.35*t); for(let q=Math.floor(y-r);q<=y+r;q++) for(let p=Math.floor(x-r);p<=x+r;p++){ const e=((p-x)*(p-x)+(q-y)*(q-y))/(r*r), o=(q&m)*n+(p&m), g=v*(1-e); if(e<1&&g>H[o]){ H[o]=g; I[o]=id; } } x+=Math.cos(a)*1.2; y+=Math.sin(a)*1.2; a+=w; } }
  for(let i=0;i<n*n;i++){ if(!H[i]) H[i]=.03*R(); c[(H[i]*4095|0)+1]++; } for(let i=1;i<4097;i++) c[i]+=c[i-1]; for(let i=0;i<n*n;i++){ const k=H[i]*4095|0; d[i*4]=(c[k]+c[k+1])*.5/(n*n)*255; d[i*4+1]=I[i]; d[i*4+3]=255; }
  for(let k=0;k<620;k++){ const x=R()*n,y=R()*n,v=.15+.85*R(),r=1.25+.6*R(); for(let q=Math.floor(y-3);q<=y+3;q++) for(let p=Math.floor(x-3);p<=x+3;p++){ const e=Math.hypot(p-x,(q-y)*.72)/r, o=((q&m)*n+(p&m))*4+2; if(e<1) d[o]=Math.max(d[o],255*v*Math.min(1,(1-e)*2.2)); } }
  const t=new THREE.DataTexture(d,n,n,THREE.RGBAFormat); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.magFilter=THREE.LinearFilter; t.minFilter=THREE.LinearMipmapLinearFilter; t.generateMipmaps=true; t.anisotropy=8; t.needsUpdate=true; return _stub=t;
}
let _pore=null;
function poreTex(){   // skin close by, 9.5 mm, tileable: fine creases that part it into small fields, and pores. RG: slope of the surface, .5 = level. BA: the same for drops of sweat
  if(_pore) return _pore; const n=256, G=21, P=new Float32Array(G*G*2), H=new Float32Array(n*n), d=new Uint8Array(n*n*4); let sd=91; const R=()=>(sd=(sd*16807)%2147483647)/2147483647; for(let i=0;i<P.length;i++) P[i]=.08+.84*R();
  for(let y=0;y<n;y++) for(let x=0;x<n;x++){ const u=x/n*G, v=y/n*G, a=Math.floor(u), b=Math.floor(v); let p=9,q=9; for(let j=b-1;j<=b+1;j++) for(let i=a-1;i<=a+1;i++){ const k=(((j+G)%G)*G+(i+G)%G)*2, e=Math.hypot(u-i-P[k],v-j-P[k+1]); if(e<p){ q=p; p=e; } else if(e<q) q=e; } const g=Math.min(1,(q-p)/.42); H[y*n+x]=g*(2-g)*1.0-.25*p*p; }
  for(let k=0;k<150;k++){ const x=R()*n,y=R()*n,r=2.2+R()*2.6,h=.7+R()*1.1; for(let j=Math.floor(y-r*2);j<=y+r*2;j++) for(let i=Math.floor(x-r*2);i<=x+r*2;i++){ const e=((i-x)*(i-x)+(j-y)*(j-y))/(r*r); H[((j+n)%n)*n+(i+n)%n]-=h*Math.exp(-e*1.4); } }
  for(let y=0;y<n;y++) for(let x=0;x<n;x++){ const i=(y*n+x)*4, f=(X,Y)=>H[((Y+n)%n)*n+(X+n)%n]; d[i]=127.5+Math.max(-1,Math.min(1,(f(x+1,y)-f(x-1,y))*.9))*127; d[i+1]=127.5+Math.max(-1,Math.min(1,(f(x,y+1)-f(x,y-1))*.9))*127; d[i+2]=d[i+3]=127.5; }
  for(let k=0;k<26;k++){ const x=R()*n,y=R()*n,r=2.6+R()*R()*5; for(let j=Math.ceil(y-r);j<=y+r;j++) for(let i=Math.ceil(x-r);i<=x+r;i++){ const u=(i-x)/r,v=(j-y)/r,e=u*u+v*v, o=(((j+n)%n)*n+(i+n)%n)*4; if(e<1){ const q=Math.sqrt(e)*(1-e*e*.35); d[o+2]=127.5-u*q*125; d[o+3]=127.5-v*q*125; } } }
  const t=new THREE.DataTexture(d,n,n,THREE.RGBAFormat); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.magFilter=THREE.LinearFilter; t.minFilter=THREE.LinearMipmapLinearFilter; t.generateMipmaps=true; t.anisotropy=8; t.needsUpdate=true; return _pore=t;
}
let _wet=null;
function wetTex(){   // what sweat does to the shine of the skin, 11 cm, tileable. RG: slope of the uneven film, .5 = level. BA: of the beads that stand on it
  if(_wet) return _wet; const n=256, H=new Float32Array(n*n), d=new Uint8Array(n*n*4); let sd=57; const R=()=>(sd=(sd*16807)%2147483647)/2147483647, at=(x,y)=>((y+n)%n)*n+(x+n)%n, spot=(r,f)=>{ const x=R()*n,y=R()*n; for(let j=Math.ceil(y-r);j<=y+r;j++) for(let i=Math.ceil(x-r);i<=x+r;i++){ const u=(i-x)/r,v=(j-y)/r,e=u*u+v*v; if(e<1) f(at(i,j),u,v,e); } };
  for(let k=0;k<1500;k++){ const h=(R()-.5)*2, r=5+R()*8; spot(r,(o,u,v,e)=>{ H[o]+=h*r*(1-e)*(1-e); }); }
  for(let y=0;y<n;y++) for(let x=0;x<n;x++){ const o=at(x,y)*4, c=q=>127.5+Math.max(-1,Math.min(1,q*.35))*127; d[o]=c(H[at(x+1,y)]-H[at(x-1,y)]); d[o+1]=c(H[at(x,y+1)]-H[at(x,y-1)]); d[o+2]=d[o+3]=127.5; }
  for(let k=0;k<30;k++) spot(2.4+R()*R()*4.5,(o,u,v,e)=>{ const q=Math.sqrt(e)*(1-e*e*.35); d[o*4+2]=127.5-u*q*125; d[o*4+3]=127.5-v*q*125; });
  const t=new THREE.DataTexture(d,n,n,THREE.RGBAFormat); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.magFilter=THREE.LinearFilter; t.minFilter=THREE.LinearMipmapLinearFilter; t.generateMipmaps=true; t.anisotropy=4; t.needsUpdate=true; return _wet=t;
}
let _lock=null;
function lockTex(){   // eight strips of hair side by side, root at the bottom: three locks of long hair, three with short hairs, two with a few single ones for the edge of the hair. R: brightness of the hair, G: which side of the hair is seen, A: hair or air
  if(_lock) return _lock; const W=512,H=256,V=8,w=W/V, d=new Uint8Array(W*H*4); let sd=77; const R=()=>(sd=(sd*16807)%2147483647)/2147483647;
  for(let k=0;k<V;k++){ const few=k>2, N=k>5?3:few?9:15, S=[]; for(let i=0;i<N;i++) S.push({x:3+(w-6)*(i+.15+.7*R())/N,b:R()*(few?.05:.12),e:few?.55+.47*R():.50+.52*R(),r:few?1.15+.75*R():1.2+.8*R(),t:.30+.70*R(),a:(R()-.5)*(few?7:3.4),f:few?1+R()*1.5:2+R()*3,p:R()*6.28,q:R()}); S.sort((a,b)=>a.q-b.q);
    for(let y=0;y<H;y++){ const v=y/(H-1), cx=w/2; for(let pass=0;pass<2;pass++) for(const s of S){ const x=cx+(s.x-cx)*(1-(few?.12:.45)*v*v)+s.a*Math.sin(s.f*v*3+s.p)*v, z=Math.min(1,Math.max(0,(s.e-v)/.34)), r=s.r*(.25+.75*Math.sqrt(z))*Math.min(1,.25+(v-s.b)*7), A=v>s.e||v<s.b?0:1, R0=pass?r:r+(few?5:3.5);
        for(let p=Math.max(0,Math.floor(x-R0));p<=Math.min(w-1,x+R0);p++){ const e=(p-x)/r, o=(y*W+k*w+p)*4, g=Math.min(1,Math.max(0,(r-Math.abs(p-x))+.5))*A; if(!pass){ if(!d[o]) d[o]=s.t*170, d[o+1]=128; continue; } if(g<=0) continue; d[o]=d[o]*(1-g)+s.t*255*g; d[o+1]=d[o+1]*(1-g)+(127.5+Math.max(-1,Math.min(1,e))*110)*g; d[o+3]=Math.max(d[o+3],g*255); } } } }
  const t=new THREE.DataTexture(d,W,H,THREE.RGBAFormat); t.wrapS=THREE.RepeatWrapping; t.wrapT=THREE.ClampToEdgeWrapping; t.magFilter=THREE.LinearFilter; t.minFilter=THREE.LinearMipmapLinearFilter; t.generateMipmaps=true; t.anisotropy=8; t.needsUpdate=true; return _lock=t;
}
let _curl=null;
function curlTex(){   // a block of tight curls, 28 mm along every edge, tileable: small springs that lie in every direction. Every value equally often, so h > 1-c is true for the share c of the room
  if(_curl) return _curl; const n=96, N=n*n*n, H=new Float32Array(N), d=new Uint8Array(N); let sd=57; const R=()=>(sd=(sd*16807)%2147483647)/2147483647, W=x=>((x%n)+n)%n;
  for(let k=0;k<1250;k++){ let ax=R()*2-1,ay=R()*2-1,az=R()*2-1,l=Math.hypot(ax,ay,az)||1; ax/=l; ay/=l; az/=l; let ux=-az,uy=0,uz=ax; l=Math.hypot(ux,uz)||1; ux/=l; uz/=l; const vx=ay*uz-az*uy,vy=az*ux-ax*uz,vz=ax*uy-ay*ux, cx=R()*n,cy=R()*n,cz=R()*n,r=2.6+R()*3.6,turns=1.2+R()*1.8,pitch=2.2+R()*3.6,m=Math.ceil(turns*6.28*r/1.1),h=.45+.55*R(),a0=R()*6.28;
    for(let i=0;i<=m;i++){ const t=i/m*turns, a=a0+t*6.283, q=r*(.75+.25*Math.cos(t*2+a0)), c=Math.cos(a)*q, e=Math.sin(a)*q, x=cx+ax*t*pitch+ux*c+vx*e, y=cy+ay*t*pitch+uy*c+vy*e, z=cz+az*t*pitch+uz*c+vz*e, x0=Math.round(x), y0=Math.round(y), z0=Math.round(z);
      for(let g=-2;g<=2;g++) for(let j=-2;j<=2;j++) for(let f=-2;f<=2;f++){ const X=x0+f,Y=y0+j,Z=z0+g,D=(X-x)*(X-x)+(Y-y)*(Y-y)+(Z-z)*(Z-z); if(D>=4) continue; const v=h*(1-D*.25)+.12, o=(W(Z)*n+W(Y))*n+W(X); if(v>H[o]) H[o]=v; } } }
  const c=new Uint32Array(4097); for(let i=0;i<N;i++){ if(!H[i]) H[i]=.10*R(); c[Math.min(4095,H[i]*3700|0)+1]++; } for(let i=1;i<4097;i++) c[i]+=c[i-1]; for(let i=0;i<N;i++){ const k=Math.min(4095,H[i]*3700|0); d[i]=(c[k]+c[k+1])*.5/N*255; }
  const t=new THREE.DataTexture3D(d,n,n,n); t.format=THREE.RedFormat; t.type=THREE.UnsignedByteType; t.wrapS=t.wrapT=t.wrapR=THREE.RepeatWrapping; t.magFilter=THREE.LinearFilter; t.minFilter=THREE.LinearMipmapLinearFilter; t.generateMipmaps=true; t.unpackAlignment=1; t.needsUpdate=true; return _curl=t;
}
// ---------- tattoos ----------
// Two drawings, each as large as an arm laid flat: across once round it (0 in front, a quarter outside, half behind), downwards from the shoulder over the elbow (half way) to the wrist. Black is ink.
function tatArt(kind){
  const W=512,H=1024,c=document.createElement('canvas'); c.width=W; c.height=H; const g=c.getContext('2d',{willReadFrequently:true}); g.lineJoin='miter'; g.lineCap='butt'; g.fillStyle=g.strokeStyle='#000';
  const each=(n,f)=>{ for(let i=0;i<n;i++){ g.save(); g.translate(W/n*i,0); f(W/n,i); g.restore(); } }, poly=(...p)=>{ g.beginPath(); for(let i=0;i<p.length;i+=2) i?g.lineTo(p[i],p[i+1]):g.moveTo(p[i],p[i+1]); g.closePath(); g.fill(); }, bar=(y,h)=>g.fillRect(0,y,W,h), cut=f=>{ g.globalCompositeOperation='destination-out'; f(); g.globalCompositeOperation='source-over'; };
  const teeth=(y,h,n,up=1)=>each(n,w=>poly(0,up>0?y+h:y,w/2,up>0?y:y+h,w,up>0?y+h:y)), zig=(y,h,n,lw)=>{ g.lineWidth=lw; g.beginPath(); for(let i=0;i<=n*2;i++){ const x=W/n/2*i, Y=i%2?y:y+h; i?g.lineTo(x,Y):g.moveTo(x,Y); } g.stroke(); };
  const spear=(y,h,n)=>each(n,w=>{ poly(w*.5,y,w*.94,y+h*.55,w*.66,y+h*.5,w*.74,y+h,w*.5,y+h*.78,w*.26,y+h,w*.34,y+h*.5,w*.06,y+h*.55); cut(()=>poly(w*.5,y+h*.24,w*.62,y+h*.44,w*.5,y+h*.62,w*.38,y+h*.44)); });
  const curl=(y,h,n)=>each(n,w=>{ const r=h*.46, cx=w*.5, cy=y+h*.5; g.lineWidth=h*.105; g.beginPath(); for(let i=0;i<=60;i++){ const a=i/60*Math.PI*4.1, q=r*(1-i/60*.86), x=cx+Math.cos(a)*q, Y=cy+Math.sin(a)*q; i?g.lineTo(x,Y):g.moveTo(x,Y); } g.stroke(); poly(cx+r*.9,cy,w+w*.12,y+h,w-w*.08,y+h,cx+r*.55,cy+r*.75); poly(0,y,w*.20,y,0,y+h*.32); });
  const scale=(y,h,n,rows)=>{ for(let r=0;r<rows;r++) each(n,w=>{ const x=(r%2?0:w/2), Y=y+h/rows*r; for(const k of [0,1]){ g.beginPath(); g.arc(x+w*k,Y,w*.47,0,Math.PI); g.lineWidth=3.2; g.stroke(); g.beginPath(); g.arc(x+w*k,Y,w*.24,0,Math.PI); g.fill(); } }); };
  const grid=(y,h,n)=>{ g.save(); g.beginPath(); g.rect(0,y,W,h); g.clip(); each(n,w=>{ poly(w/2,y,w,y+h/2,w/2,y+h,0,y+h/2); cut(()=>{ poly(w/2,y+h*.16,w*.84,y+h/2,w/2,y+h*.84,w*.16,y+h/2); }); poly(w/2,y+h*.30,w*.70,y+h/2,w/2,y+h*.70,w*.30,y+h/2); }); g.restore(); };
  const sun=(x,y,r)=>{ cut(()=>{ g.beginPath(); g.arc(x,y,r*1.12,0,7); g.fill(); }); g.save(); g.translate(x,y); for(let i=0;i<20;i++){ g.rotate(Math.PI/10); poly(-r*.115,-r*.62,0,-r*1.02,r*.115,-r*.62); } for(const [q,l] of [[.55,.075],[.40,.05]]){ g.lineWidth=r*l; g.beginPath(); g.arc(0,0,r*q,0,7); g.stroke(); } for(let i=0;i<8;i++){ g.rotate(Math.PI/4); poly(0,0,r*.10,-r*.17,0,-r*.34,-r*.10,-r*.17); } g.restore(); };
  if(!kind){   // bands of teeth, spears, waves and scales, as they are worn in the South Seas
    teeth(64,40,16); bar(108,9); spear(126,96,9); bar(230,6); teeth(240,26,22,-1); bar(272,14); curl(296,92,5); bar(396,14); teeth(414,24,22); sun(128,206,86);
    zig(452,20,18,7); zig(482,20,18,4);
    bar(566,12); scale(584,84,13,4); bar(674,7); teeth(686,30,18); bar(720,12); grid(742,86,8); bar(838,8); spear(852,74,11); bar(934,20); teeth(958,24,20,-1);
  }else{       // a crown of feathers, stars, words along the forearm and a chain round the wrist
    const star=(x,y,r,a=0)=>{ g.save(); g.translate(x,y); g.rotate(a); g.beginPath(); for(let i=0;i<10;i++){ const q=i%2?r*.42:r, t=i*Math.PI/5; g.lineTo(Math.sin(t)*q,-Math.cos(t)*q); } g.closePath(); g.fill(); g.restore(); }, feather=(x,y,l,a)=>{ g.save(); g.translate(x,y); g.rotate(a); g.beginPath(); g.moveTo(0,0); g.quadraticCurveTo(l*.24,-l*.42,0,-l); g.quadraticCurveTo(-l*.24,-l*.42,0,0); g.fill(); cut(()=>{ g.lineWidth=2.6; g.beginPath(); g.moveTo(0,-l*.04); g.lineTo(0,-l*.93); for(let i=1;i<8;i++){ const Y=-l*(.08+i*.10); g.moveTo(0,Y); g.lineTo(l*.13,Y-l*.10); g.moveTo(0,Y); g.lineTo(-l*.13,Y-l*.10); } g.stroke(); }); g.restore(); };
    for(let k=0;k<2;k++) for(let i=-4;i<=4;i++) feather(128+i*(k?17:23),236-Math.abs(i)*(k?7:12)-k*16,k?112:150,i*(k?.20:.27)); star(128,262,22); for(const [x,y,r] of [[236,120,15],[262,176,10],[22,128,14],[6,184,9],[300,104,9],[212,300,12],[44,300,12],[330,210,13],[384,150,10],[420,240,15],[470,170,9]]) star(x,y,r,x*.1);
    bar(338,7); each(16,w=>{ g.lineWidth=6; g.beginPath(); g.ellipse(w/2,366,w*.62,11,0,0,7); g.stroke(); }); bar(388,7); for(let i=0;i<9;i++) star(28+i*57,430,i%2?9:14);
    // The words are drawn as their mirror image, from the elbow to the wrist: once round the arm leads from the front over the outside to the back, and on a right arm (hanxiao) that is from right to left for whoever looks at it
    g.save(); g.translate(128,738); g.scale(1,-1); g.rotate(-Math.PI/2); g.textAlign='center'; g.textBaseline='middle'; for(const [t,y,s,w] of [['COURAGE',-34,'900 96px',306],['one more game',30,'700 46px',250]]){ g.save(); g.font='italic '+s+' Georgia, "Times New Roman", serif'; g.translate(0,y); g.scale(w/g.measureText(t).width,1); g.fillText(t,0,0); g.restore(); } g.restore();
    for(const [x,y,r] of [[300,600,22],[356,664,14],[286,690,11],[330,760,20],[392,730,10],[300,838,13],[372,820,17],[420,640,12],[440,790,9]]) star(x,y,r,y*.07); g.lineWidth=5; for(const y of [560,908]){ g.beginPath(); g.moveTo(0,y); g.lineTo(W,y); g.stroke(); } each(13,w=>{ g.lineWidth=7; g.beginPath(); g.ellipse(w/2,942,w*.62,13,0,0,7); g.stroke(); });
  }
  return g.getImageData(0,0,W,H).data;
}
const TAT={W:544,H:440,src:null,tex:null,men:{maxiao:[0,.52,.99,0,0],luyuan:[0,0,0,.14,.50],ouyang:[0,.14,.50,.52,.99],leiming:[1,.10,.45,.10,.45],hanxiao:[1,.52,.99,0,0]}};   // who has which drawing, and from where to where on the right and on the left arm (0 shoulder, .5 elbow, 1 wrist)
function tatTex(){   // both drawings laid round the arm and put where the skin's picture has it. One arm of it is the mirror image of the other, so one is enough. R, G: ink of the first and of the second, B: how far down the arm
  if(TAT.tex) return TAT.tex; const {W,H}=TAT, d=new Uint8Array(W*H*4), t=TAT.tex=new THREE.DataTexture(d,W,H,THREE.RGBAFormat); t.magFilter=THREE.LinearFilter; t.minFilter=THREE.LinearMipmapLinearFilter; t.generateMipmaps=true; t.anisotropy=4; t.needsUpdate=true; if(!TAT.src) return t;
  const {g,at}=TAT.src, P=g.attributes.position.array, U=g.attributes.uv, k=U.normalized?1/65535:1, I=g.index.array, A=[tatArt(0),tatArt(1)], V3=THREE.Vector3, o=i=>new V3(at[i*3],at[i*3+1],at[i*3+2]), S=o(34), E=o(36), R=o(38), seg=(a,b)=>{ const x=b.clone().sub(a), L=x.length(), f=new V3(0,0,1); x.multiplyScalar(1/L); f.addScaledVector(x,-f.dot(x)).normalize(); const s=new V3().crossVectors(x,f); if(s.x>0) s.negate(); return {a,x,L,f,s}; }, up=seg(S,E), lo=seg(E,R), kn=up.x.clone().add(lo.x), v=new V3(), on=new Uint8Array(W*H);
  const place=i=>{ v.set(P[i*3],P[i*3+1],P[i*3+2]); const q=v.sub(E).dot(kn)>0?lo:up; v.set(P[i*3],P[i*3+1],P[i*3+2]).sub(q.a); return [(U.array[i*2]*k-.010)*2600,(1-U.array[i*2+1]*k-.100)*2600,(v.dot(q.x)/q.L+(q===lo?1:0))/2,Math.atan2(v.dot(q.s),v.dot(q.f))/(2*Math.PI)]; };   // where a corner is in the picture, how far down the arm, how far round it
  const ink=(a,x,y)=>{ if(y<0||y>1022) return 0; x=((x%512)+512)%512; const X=x|0, Y=y|0, u=x-X, w=y-Y, X1=(X+1)%512, q=(i,j)=>a[(j*512+i)*4+3]; return (q(X,Y)*(1-u)+q(X1,Y)*u)*(1-w)+(q(X,Y+1)*(1-u)+q(X1,Y+1)*u)*w; };
  for(let i=0;i<I.length;i+=3){ const u0=U.array[I[i]*2]*k, v0=1-U.array[I[i]*2+1]*k; if(u0>.216||v0>.274||v0<.095) continue; const T=[place(I[i]),place(I[i+1]),place(I[i+2])], [a,b,c]=T, D=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]); if(!(Math.abs(D)>1e-6)) continue; for(const q of [b,c]) q[3]-=Math.round(q[3]-a[3]);
    const x0=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))), x1=Math.min(W-1,Math.ceil(Math.max(a[0],b[0],c[0]))), y0=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))), y1=Math.min(H-1,Math.ceil(Math.max(a[1],b[1],c[1]))); if(x1-x0>120||y1-y0>120) continue;
    for(let y=y0;y<=y1;y++) for(let x=x0;x<=x1;x++){ const X=x+.5-a[0], Y=y+.5-a[1], m=(X*(c[1]-a[1])-(c[0]-a[0])*Y)/D, n=((b[0]-a[0])*Y-X*(b[1]-a[1]))/D; if(m<-.08||n<-.08||m+n>1.08) continue; const s=a[2]+m*(b[2]-a[2])+n*(c[2]-a[2]), r=(a[3]+m*(b[3]-a[3])+n*(c[3]-a[3]))*512, j=y*W+x, inn=m>=0&&n>=0&&m+n<=1; if(on[j]===2||on[j]&&!inn) continue; on[j]=inn?2:1; d[j*4]=ink(A[0],r,s*1024); d[j*4+1]=ink(A[1],r,s*1024); d[j*4+2]=clamp(s,0,1)*255; } }
  TAT.src=null; return t;
}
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
  const sew=t=>{ g.lineWidth=3.4; g.strokeStyle=K.trim; g.strokeText(t,0,0); g.globalAlpha=.34; g.lineWidth=2.6; g.strokeStyle=K.dark; g.strokeText(t,0,0); g.globalAlpha=.5; g.lineCap='butt'; g.setLineDash([1.1,1.1]); g.strokeStyle=K.trim; g.strokeText(t,0,0); g.setLineDash([]); g.globalAlpha=1; };   // two layers of twill, the upper one sewn on along its edge with close stitches in its own colour
  const F=(w,s)=>`${w} ${s}px Oswald, "Arial Narrow", Impact, sans-serif`, put=(t,x,y,f,lw,mw)=>{ g.font=f; const m=g.measureText(t).width, k=mw&&m>mw?mw/m:1; g.save(); g.translate(x,y); g.scale(k,1); if(lw){ g.lineWidth=lw; g.strokeStyle=K.dark; g.strokeText(t,0,0); } g.fillStyle=K.trim; g.fillText(t,0,0); if(lw>8) sew(t); g.restore(); };
  g.clearRect(0,0,1024,512);
  { const w=T.word||'', cx=256; g.font=F(700,86); const W0=g.measureText(w).width+w.length*4, k=Math.min(1,268/W0); let x=cx-W0*k/2; for(const ch of w){ const cw=(g.measureText(ch).width+4)*k, u=(x+cw/2-cx)/165; g.save(); g.translate(x+cw/2,179+u*u*16); g.rotate(u*.10); g.scale(k,1); g.lineWidth=12; g.strokeStyle=K.dark; g.strokeText(ch,0,0); g.fillStyle=K.trim; g.fillText(ch,0,0); sew(ch); g.restore(); x+=cw; } }
  put(String(p.num),256,294,F(700,166),16,222); put(p.name,768,124,'900 74px "PingFang SC","Noto Sans SC","Microsoft YaHei",sans-serif',6,236); put(String(p.num),768,292,F(700,244),20,310);
  if(!p.ref&&T.word){ (p.team?wolfSign:flameSign)(g,63,449,p.team?100:104,K.trim,p.team?K.dark:K.color,K.dark);   // the lowest quarter is not on the jersey: the emblem for the shorts lies there
    g.save(); g.translate(768,58); g.lineWidth=2.4; g.strokeStyle=K.trim; g.fillStyle=K.dark; g.beginPath(); g.moveTo(-15,-17); g.lineTo(15,-17); g.lineTo(15,8); g.quadraticCurveTo(13,16,0,21); g.quadraticCurveTo(-13,16,-15,8); g.closePath(); g.fill(); g.stroke(); g.fillStyle=K.trim; g.font=F(700,21); g.fillText('C3',0,1); g.restore(); }   // the badge of the league under the collar
  const t=new THREE.CanvasTexture(c); t.encoding=THREE.sRGBEncoding; t.anisotropy=8; t.premultiplyAlpha=false; return _num[key]=t;
}

// ---------- geometry ----------
function humGeo(F,n,shared,idx){
  const g=new THREE.BufferGeometry(), nor=F.raw(n+'_n'), N=nor.length/4, S=shared||F, pre=shared?'':n+'_';
  g.setAttribute('position',new THREE.BufferAttribute(F.num(n+'_p'),3)); const nn=new Int8Array(N*4), ao=new Uint8Array(N); nn.set(nor); for(let i=0;i<N;i++){ ao[i]=Math.max(0,nor[i*4+3])*2; nn[i*4+3]=0; }
  g.setAttribute('normal',new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(nn,4),3,0,true)); g.setAttribute('aAO',new THREE.BufferAttribute(ao,1,true));
  if(S.has(pre+'uv')) g.setAttribute('uv',new THREE.BufferAttribute(S.n(pre+'uv')===2&&S.raw(pre+'uv') instanceof Uint16Array?S.raw(pre+'uv'):S.num(pre+'uv'),2,S.raw(pre+'uv') instanceof Uint16Array));
  g.setAttribute('skinIndex',new THREE.BufferAttribute(S.raw(pre+'si'),4)); g.setAttribute('skinWeight',new THREE.BufferAttribute(S.raw(pre+'sw'),4,true)); g.setIndex(new THREE.BufferAttribute(shared?(F.has('idx')?F:shared).raw(F.has('idx')?'idx':idx):F.raw(n+'_i'),1));
  // A graft or suit can remove triangles from the shared body. Its source
  // index name still belongs to the donor; never restore their head or limbs.
  if(shared&&F.has('idx')) g.userData.cutBody=F.meta.key;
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
// a skeleton that is just a texture of matrices, in the player's own frame: the 66 bones and, from number 66 on, those of bones.js
class HumSkeleton{ constructor(){ this.bones=[]; this.boneInverses=[]; this.boneTextureSize=20; this.boneMatrices=new Float32Array(20*20*4); this.boneTexture=new THREE.DataTexture(this.boneMatrices,20,20,THREE.RGBAFormat,THREE.FloatType); this.frame=-1; this.dirty=true; }
  update(){ if(this.dirty){ this.boneTexture.needsUpdate=true; this.dirty=false; } } dispose(){ this.boneTexture.dispose(); } }

// ---------- skin from close by ----------
// A limb is round, but it is made of flat triangles: from close by the corners show at its outline. For the few men who fill the picture every triangle is parted into four, and the new corners lie on
// the curve through the old ones (their normals say how it bends). The face stays as it is: it is fine enough, and it moves.
const FINE={topo:{},live:[],per:1,n:0};   // live: whose finer meshes are kept (six megabytes a man); per: how many parts are made for one picture
const finePairs=n=>{ let s=64; while(s<n*2) s*=2; const A=new Int32Array(s).fill(-1), B=new Int32Array(s), V=new Int32Array(s), m=s-1; return {V,at(a,b){ let h=Math.imul(a^Math.imul(b,0x9E3779B1),0x85EBCA6B); h=(h^h>>>15)&m; while(A[h]>=0&&(A[h]!==a||B[h]!==b)) h=(h+1)&m; if(A[h]<0){ A[h]=a; B[h]=b; } return h; }}; };   // a number for every pair of whole numbers: five times as quick as a Map, and this happens while a replay begins
function fineTopo(g,key,pick){   // which corners the new ones lie between; the same for all men who share the triangles
  // Both prewarming and live close-ups must use the same private topology.
  if(key&&g.userData.cutBody) key+=':'+g.userData.cutBody;
  if(key&&FINE.topo[key]) return FINE.topo[key]; const P=g.attributes.position.array, X=g.attributes.aFx&&g.attributes.aFx.array, N=P.length/3, I=g.index.array, W=new Int32Array(N);   // where the skin picture is cut, a corner is stored twice: W is the same for both
  { const at=finePairs(N); for(let i=0;i<N;i++){ const k=at.at((Math.round(P[i*3]*2e4)+20500)*22000+Math.round(P[i*3+1]*2e4)+500,Math.round(P[i*3+2]*2e4)); W[i]=(at.V[k]||(at.V[k]=i+1))-1; } }
  const used=finePairs(I.length/2|0), edge=(a,b)=>a<b?used.at(a,b):used.at(b,a), mine=new Uint8Array(I.length/3); let m=0;
  for(let t=0;t<I.length;t+=3){ const a=I[t],b=I[t+1],c=I[t+2], f=pick?pick(a):!X||!(X[a]>.5||X[b]>.5||X[c]>.5), u=f?1:100, x=W[a], y=W[b], z=W[c]; mine[t/3]=f?1:0; if(f) m++; used.V[edge(x,y)]+=u; used.V[edge(y,z)]+=u; used.V[edge(z,x)]+=u; }
  const mid=finePairs(m*2), A=[], B=[], C=[], O=new (N+I.length>65535?Uint32Array:Uint16Array)(I.length+m*9); let o=0;
  const half=(p,q)=>{ const a=p<q?p:q, b=p<q?q:p, e=mid.at(a,b); let i=mid.V[e]; if(!i){ const u=used.V[edge(W[p],W[q])]; if(u>2) return -1; i=mid.V[e]=N+A.length; A.push(a); B.push(b); C.push(u===2?1:2); } return i; };   // where the finer skin ends the edge stays whole: a new corner in it left the straight line as soon as he moved, and between neck and shoulder one looked through a slit
  for(let t=0;t<I.length;t+=3){ const a=I[t],b=I[t+1],c=I[t+2]; if(!mine[t/3]){ O[o++]=a; O[o++]=b; O[o++]=c; continue; } const d=half(a,b), e=half(b,c), f=half(c,a); if(d>0&&e>0&&f>0){ O[o]=a; O[o+1]=d; O[o+2]=f; O[o+3]=d; O[o+4]=b; O[o+5]=e; O[o+6]=f; O[o+7]=e; O[o+8]=c; O[o+9]=d; O[o+10]=e; O[o+11]=f; o+=12; continue; }
    const q=[a,d,b,e,c,f].filter(v=>v>=0), l=q.length, k=Math.max(0,q.findIndex(v=>v>=N)); for(let j=1;j<l-1;j++){ O[o++]=q[k]; O[o++]=q[(k+j)%l]; O[o++]=q[(k+j+1)%l]; } }   // a fan from a new corner
  const T={N,A:Uint32Array.from(A),B:Uint32Array.from(B),C:Uint8Array.from(C),index:O.slice(0,o)}, L=new Map(), put=(a,b)=>{ const l=L.get(a); if(l) l.push(b); else L.set(a,[b]); }; for(let i=0;i<A.length;i++) if(C[i]===2){ const a=W[A[i]], b=W[B[i]]; put(a,b); put(b,a); }   // along a hem there is only one side: the curve goes by the corners before and after
  T.D=new Int32Array(A.length*2).fill(-1); const next=(a,b)=>{ const l=L.get(a); if(!l||l.length!==2) return -1; const c=l[0]===b?l[1]:l[0]; let s=0,x=0,y=0; for(let j=0;j<3;j++){ const u=P[a*3+j]-P[c*3+j], v=P[b*3+j]-P[a*3+j]; s+=u*v; x+=u*u; y+=v*v; } return s>.5*Math.sqrt(x*y)?c:-1; }; for(let i=0;i<A.length;i++) if(C[i]===2){ T.D[i*2]=next(W[A[i]],W[B[i]]); T.D[i*2+1]=next(W[B[i]],W[A[i]]); }
  return key?FINE.topo[key]=T:T;
}
function fineMesh(C,part){   // skin, uniform, shoes and sleeves for close-ups. Sleeves and tights are made of the longest edges: they are parted twice
  const l=FINE.live, F=C.fine||(C.fine={}); if(l.includes(C)) l.splice(l.indexOf(C),1); l.push(C); if(F[part]) return F[part]; if(FINE.n>=FINE.per) return C.geo[part]; FINE.n++;
  let G=fineGeo(C.geo[part],part==='body'?C.M.index:''); if(part==='gear'&&C.M.slv){ const c=G.attributes.aCol.array; G=fineGeo(G,'',i=>c[i*4+3]===250); }
  const done=function(){ this.array=null; }; for(const k in G.attributes){ const a=G.attributes[k]; (a.data||a).onUpload(done); } if(part!=='body') G.index.onUpload(done);   // the graphics chip has it: no need to keep it twice (the list of the skin belongs to all men)
  if(!FINE.ear){ FINE.ear=true; renderer.domElement.addEventListener('webglcontextrestored',()=>{ for(const D of FINE.live) D.fine=null; FINE.live.length=0; }); }   // a picture that was taken away and given back: made anew when it is needed
  return F[part]=G;
}
function fineGeo(g,key,pick){   // a new corner in the middle of every edge, on the curve that the two ends ask for
  const a=g.attributes, T=fineTopo(g,key,pick), N=T.N, M=T.A.length, L=N+M, P=a.position.array, H=a.normal.data.array, J=a.skinIndex.array, V=a.skinWeight.array, G=new THREE.BufferGeometry();
  const p=new Float32Array(L*3), n=new Int8Array(L*4), si=new J.constructor(L*4), sw=new V.constructor(L*4), bi=new Int32Array(8), bw=new Float32Array(8), full=V instanceof Uint16Array?65535:255; p.set(P); n.set(H); si.set(J); sw.set(V);
  for(let i=0;i<M;i++){ const A=T.A[i], B=T.B[i], o=N+i, x=P[B*3]-P[A*3], y=P[B*3+1]-P[A*3+1], z=P[B*3+2]-P[A*3+2], ax=H[A*4]/127, ay=H[A*4+1]/127, az=H[A*4+2]/127, bx=H[B*4]/127, by=H[B*4+1]/127, bz=H[B*4+2]/127, c=T.C[i], da=c===1?(x*ax+y*ay+z*az)/8:0, db=c===1?(x*bx+y*by+z*bz)/8:0;
    p[o*3]=(P[A*3]+P[B*3])/2-da*ax+db*bx; p[o*3+1]=(P[A*3+1]+P[B*3+1])/2-da*ay+db*by; p[o*3+2]=(P[A*3+2]+P[B*3+2])/2-da*az+db*bz;
    if(c===2) for(let e=0;e<2;e++){ const v=e?B:A, w=T.D[i*2+e]; if(w>=0) for(let j=0;j<3;j++) p[o*3+j]+=(P[v*3+j]-P[w*3+j]-(e?-1:1)*(P[B*3+j]-P[A*3+j]))/16; }
    const nx=ax+bx, ny=ay+by, nz=az+bz, q=127/Math.max(1e-6,Math.hypot(nx,ny,nz)); n[o*4]=Math.round(nx*q); n[o*4+1]=Math.round(ny*q); n[o*4+2]=Math.round(nz*q);
    let k=0; for(const e of [A,B]) for(let j=0;j<4;j++){ const w=V[e*4+j], b=J[e*4+j]; if(!w) continue; let s=0; while(s<k&&bi[s]!==b) s++; if(s===k){ bi[k]=b; bw[k++]=0; } bw[s]+=w; }
    while(k>4){ let s=0; for(let j=1;j<k;j++) if(bw[j]<bw[s]) s=j; k--; bi[s]=bi[k]; bw[s]=bw[k]; } let sum=0; for(let j=0;j<k;j++) sum+=bw[j]; let left=full, big=0; for(let j=0;j<k;j++){ const w=Math.round(bw[j]/sum*full); si[o*4+j]=bi[j]; sw[o*4+j]=w; left-=w; if(bw[j]>bw[big]) big=j; } sw[o*4+big]+=left; }
  G.setAttribute('position',new THREE.BufferAttribute(p,3)); G.setAttribute('normal',new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(n,4),3,0,true)); G.setAttribute('skinIndex',new THREE.BufferAttribute(si,4)); G.setAttribute('skinWeight',new THREE.BufferAttribute(sw,4,true));
  for(const k in a){ if(G.attributes[k]) continue; const s=a[k].itemSize, u=a[k].array, v=new u.constructor(L*s); v.set(u); for(let i=0,o=N*s;i<M;i++){ let c=T.A[i]*s, d=T.B[i]*s; for(const e=o+s;o<e;) v[o++]=(u[c++]+u[d++])/2; }
    if(k==='aFx') for(let i=0;i<M;i++) v[N+i]=u[T.A[i]]||u[T.B[i]];   // a line of the table of faces: half way between two of them stands somebody's ear. The triangles are those of the first man who came near, and round the nose of the next one others move: he had a hole in it
    if(k==='aFold'){ const U=a.uv.array, q=a.uv.normalized?1/65535:1, two=i=>u[i*4]!==u[i*4+2]||u[i*4+1]!==u[i*4+3]; for(let i=0;i<M;i++){ const A=T.A[i], B=T.B[i], o=(N+i)*4; if(two(A)&&two(B)) continue; v[o]=v[o+2]=(U[A*2]+U[B*2])/2*q; v[o+1]=v[o+3]=(U[A*2+1]+U[B*2+1])/2*q; } }   // only a corner on the seam looks at two places (foldGeo)
    G.setAttribute(k,new THREE.BufferAttribute(v,s,a[k].normalized)); }
  G.setIndex(new THREE.BufferAttribute(T.index,1)); G.boundingSphere=g.boundingSphere; G.boundingBox=g.boundingBox; return G;
}
// ---------- lighter from afar ----------
// lod_60.json (tools/human/lod.mjs; a new name with every new build, so that nobody goes on using an old copy) holds three shorter lists of triangles for every part of every person, over the same corner points. 1: nowhere more than 1.6 mm from the full model.
// 3: 3.5 mm, for the distance of a normal game. 2: 6.5 mm, for the far end of the court, the reflection and the shadows. A list that does not belong to its model any more is left out; without the file the full models are drawn.
const LOD={full:330,mid:170,far:90,cast:220};   // pixels per metre: above full the whole model, below mid list 3, below far list 2; above cast the shadow comes from list 1 as well
function humSum(a){ let s=a.length|0; for(let i=0;i<a.length;i++) s=Math.imul(s^a[i],16777619)+i|0; return s>>>0; }
function humLighter(F){
  if(!F) return; for(const key in HUM.ch){ const C=HUM.ch[key]; for(const n in C.geo){ const g=C.geo[n], k=key+'_'+n; if(!C.sum[n]||F.meta.sum[k]!==C.sum[n]) continue;
    g.lod=[g]; for(const l of [1,2,3]){ const q=new THREE.BufferGeometry(); for(const a in g.attributes) q.setAttribute(a,g.attributes[a]); q.setIndex(new THREE.BufferAttribute(F.raw(k+'_'+l),1)); q.boundingSphere=g.boundingSphere; q.boundingBox=g.boundingBox; g.lod.push(q); } } }
}
// A shadow needs no eyes, no colours and no seams: one small mesh for the whole person, drawn in one go. aPart: 0 skin, 1 cloth, 2 shoes and bands, 3 hair or head
const CAST_PARTS={body:0,suit:1,kit:1,gear:2,hair:3,star:3}, _cast={};
function castGeo(C,l){
  const c=C.cast||(C.cast=[]); if(c[l]!==undefined) return c[l]; const L=Object.keys(CAST_PARTS).filter(n=>C.geo[n]); if(!L.every(n=>C.geo[n].lod)) return c[l]=null;
  const P=[], J=[], W=[], K=[], I=[]; for(const n of L){ const g=C.geo[n], A=g.attributes, p=A.position.array, j=A.skinIndex.array, w=A.skinWeight.array, m=w instanceof Uint16Array?65535:255, at=new Map(); for(const v of g.lod[l].index.array){ let k=at.get(v); if(k===undefined){ at.set(v,k=P.length/3); for(let i=0;i<3;i++) P.push(p[v*3+i]); for(let i=0;i<4;i++){ J.push(j[v*4+i]); W.push(w[v*4+i]/m); } K.push(CAST_PARTS[n]); } I.push(k); } }
  const g=new THREE.BufferGeometry(), b=C.geo.body; g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('skinIndex',new THREE.Uint8BufferAttribute(J,4)); g.setAttribute('skinWeight',new THREE.BufferAttribute(Uint16Array.from(W,x=>Math.round(x*65535)),4,true)); g.setAttribute('aPart',new THREE.Uint8BufferAttribute(K,1)); g.setIndex(I); g.boundingSphere=b.boundingSphere; g.boundingBox=b.boundingBox; return c[l]=g;
}
function humNear(rn,cam){   // how near everybody is to this camera, and what that asks for. By the world matrix: in a full game the court is turned round for one side's attacks, and the plain position is then at the other end
  const f=rn.getDrawingBufferSize(_px||(_px=new THREE.Vector2())).y/(2*Math.tan(cam.fov*Math.PI/360)), e=cam.matrixWorld.elements, wide=Math.tan(cam.fov*Math.PI/360)*Math.max(1,cam.aspect); HUM.lens.value=Math.min(1,1620/f);
  for(const R of SOFT.rigs){ const b=R.meshes&&R.meshes.body; if(!b||!R.C||!R.g.visible) continue; humRodSet(R); const c=R.p66[4], w=R.g.matrixWorld.elements, x=w[0]*c.x+w[4]*c.y+w[8]*c.z+w[12]-e[12], h=w[1]*c.x+w[5]*c.y+w[9]*c.z+w[13]-e[13], z=w[2]*c.x+w[6]*c.y+w[10]*c.z+w[14]-e[14], d=-(x*e[8]+h*e[9]+z*e[10]), side=Math.hypot(x*e[0]+h*e[1]+z*e[2],x*e[4]+h*e[5]+z*e[6]);
    const px=d>.2?f/d:d>-1.5?1e4:0, o=R.lv, u=o===0?.92:1.08, v=o===2?1.08:.92; R.px=px; R.lv=px>LOD.full*u?0:px>(R.who.coach?125:LOD.far)*v?1:2; R.fine=d>.2&&side<d*wide+1.1&&px>(R.fine?540:640); R.mid=px<LOD.mid*(R.mid?1.04:.96); R.afar=R.lv>0&&!R.fine&&d>(R.afar?13:13.4); }
  while(FINE.live.length>4){ const i=FINE.live.findIndex(C=>![...SOFT.rigs].some(R=>R.C===C&&R.fine)); if(i<0) break; const C=FINE.live.splice(i,1)[0]; for(const n in C.fine) C.fine[n].dispose(); C.fine=null; } FINE.n=0;
  for(const R of SOFT.rigs) if(R.cast&&R.g.visible) R.cast.geometry=castGeo(R.C,R.px>LOD.cast?1:2);
}
let _px=null;
HUM.far=true; HUM.lens={value:1};   // Threads, pores and seams fade with the distance, and a replay is filmed through a long lens: from five metres off a shoe fills a fifth of the picture, and it was as smooth as rubber. lens: how much nearer than through the lens of the game a man looks (HUM_FROM)
function humSet(m,far){   // the program for a shot from the stands, or the one for everything else
  const a=m.material; if(a.userData.near){ if(far) a.envMapIntensity=a.userData.near.envMapIntensity; else m.material=a.userData.near; return; } if(!far||!a.userData.far) return;
  let q=a.userData.twin; if(!q){ q=a.userData.twin=a.userData.far(); q.userData.near=a; } q.envMapIntensity=a.envMapIntensity; m.material=q;
}
function humLevel(least){   // puts the lists in place for the next pass. least: 0 for the main picture, 2 for a small or blurred one, in which small things are left out altogether
  for(const R of SOFT.rigs){ if(!R.C||!R.g.visible) continue; const l=Math.max(R.lv||0,least); for(const n in R.meshes){ const m=R.meshes[n], g=R.C.geo[n], L=g.lod; if(R.fine&&!least&&(n==='body'||n==='kit'||n==='gear')) m.geometry=fineMesh(R.C,n); else m.geometry=L?L[l===1&&R.mid?3:l]:g; humSet(m,HUM.far===2||HUM.far&&R.afar); if(n==='mouth'||n==='face'||n==='eyes'||n==='strips') m.visible=!least&&(n!=='mouth'||l<2&&(R.C.fx.u.uOpen.value>0||!RH.done)); } }
}

// The full beards stood round the jaw like a roll of wool, up to 17 mm. How much of its length each man keeps; every layer goes back towards the skin with it
const TRIM={maxiao:.62,ouyang:.55,luyuan:.75}, BURN={maxiao:1,ouyang:1};   // BURN: whose beard goes up to the hair in front of the ears (beardFade)
function beardTrim(g,M){
  const k=TRIM[M.key], p=g.attributes.position, n=g.attributes.normal, f=g.attributes.aFur.array; if(!k) return;
  for(let i=0;i<p.count;i++){ if(f[i*4+3]<38||f[i*4+3]>128) continue; const x=n.getX(i), y=n.getY(i), z=n.getZ(i), d=(1-k)*f[i*4]/255*f[i*4+1]/255*.05/M.h/(Math.hypot(x,y,z)||1); p.setXYZ(i,p.getX(i)-x*d,p.getY(i)-y*d,p.getZ(i)-z*d); f[i*4+1]*=k; }
}
function humLoadChar(key){
  const C=HUM.ch[key]||(HUM.ch[key]={}); if(C.p) return C.p;
  return C.p=humGet(HUM.NEW.has(key)?key+'_22':key).then(F=>{ C.M=F.meta; if(key==='jokic') C.M.shoe=[1,'#e0e2e6','#aab2c2','#1c4fa0','#e6e5e0','#1c4fa0','#20283c','#e4e4e4'];   // blue shoes: he plays for the other team
    C.key=key; C.sum={}; for(const n of ['body','kit','gear','suit','hair','crown','star','eyes','face','mouth']) if(F.has(n+'_p')) C.sum[n]=humSum(F.raw(n+'_p')); C.fx=faceTable(F); C.B=humBody(F); C.geo={body:humGeo(F,'body',HUM.S,F.meta.index)}; { const g=C.geo.body, n=g.attributes.position.count; const c=F.has('body_c')?F.raw('body_c'):new Uint8Array(n), P=g.attributes.position; if(F.has('body_c')&&C.sum.kit) for(let i=0;i<n;i++){ const x=Math.abs(P.getX(i)); if(x>.2){ if(c[i]>110) c[i]=0; } else if(P.getY(i)>.40&&P.getY(i)<.55&&x<.15&&c[i]<204) c[i]=204; }   /* the edge of it between the legs as well, or a long stride shows skin in the shorts. And not the fingers: they hung beside the shorts when it was measured what lies under cloth, so three of every hand stepped back six centimetres from the eye, into the ball */ g.setAttribute('aCut',new THREE.BufferAttribute(c,1,true)); }   // under cloth the skin steps back a little from the eye
    for(const n of ['kit','gear','suit','hair','crown','star','eyes','face','mouth']) if(F.has(n+'_p')){ const g=C.geo[n]=humGeo(F,n); if(n==='eyes'&&C.fx) eyeRest(g,C.fx.u); if(n==='crown') g.setAttribute('aCut',new THREE.BufferAttribute(new Uint8Array(g.attributes.position.count),1,true));
      if(n==='kit'){ g.setAttribute('aKit',new THREE.BufferAttribute(F.raw('kit_k'),4,true)); armGeo(g,C.geo.body); loftGeo(g,foldGeo(g)); } if(n==='gear'||n==='mouth') g.setAttribute('aCol',new THREE.BufferAttribute(F.raw(n+'_c'),4,true)); if(n==='mouth'&&C.fx&&!F.meta.star){ C.geo.mouth=teethGeo(g,C.fx); C.sum.mouth=0; } if(n==='gear'){ shoeShape(g); slvGeo(g,F.meta,F); }
      if(n==='hair'&&F.has('hair_f')){ g.setAttribute('aFur',new THREE.BufferAttribute(F.raw('hair_f'),4,true)); g.setAttribute('aHead',new THREE.BufferAttribute(F.raw('hair_h'),2,true)); beardTrim(g,F.meta); } if(n==='star') g.setAttribute('aFade',new THREE.BufferAttribute(F.raw('star_f'),4,true)); }
    if(key==='maxiao') TAT.src={g:C.geo.body,at:F.num('bind')}; bnChar(C,F); if(key.startsWith('ref')) suitWear(C); if(F.meta.strips) C.geo.strips=stripGeo(F); C.ready=true; return C; });
}
async function humLoad(){
  if(typeof DecompressionStream==='undefined') throw new Error('no gzip support');
  // Fetch the six starters and the motion database before off-court
  // assets. The full set uses the same cache and file names as v84.
  const first=TEAMS.slice(0,2).flatMap(t=>t.three.slice(0,3).map(d=>HUM.KEY[d.name])).filter(Boolean);
  const keys=[...new Set([...first,'gaoxiang','maxiao','ref0','ref1',...Object.values(HUM.KEY),'coach0','coach1'])];
  const mot=humGet('motion'); mot.catch(()=>{}); HUM.S=await humGet('shared');
  const chars=keys.map(humLoadChar);
  const light=humGet('lod_60').catch(()=>null), more=humGet('lod_new_2').catch(()=>null), folds=foldLoad();
  await Promise.all(chars); humLighter(await light); humLighter(await more);
  for(const k of keys){ const M=HUM.ch[k].M; skinMaterial(M); if(M.star) starMaterial(M); else hairMaterial(M); if(M.strips) stripMaterial(M); }
  eyeMaterial(); for(const k of ['ref0','ref1','coach0','coach1']) suitMaterial(HUM.ch[k].M); faceMaterial(HUM.ch[keys[0]].M);
  await Promise.all(Object.entries(HUM.tex).filter(([name])=>name!=='folds.jpg').map(([,t])=>t.ready));
  await folds; await Promise.race([faceReady(),new Promise(f=>setTimeout(f,3000))]);
  return await mot;
}
function humKey(p){ return p.coach?'coach'+p.team:p.ref?(p.idx?'ref1':'ref0'):HUM.KEY[p.name]; }
function makeHumanRig(p){
  const key=humKey(p), C=HUM.ch[key]; if(!C||!C.ready) return null;
  const T=TEAMS[p.team], h=p.h, g=new THREE.Group(); (simRoot||scene).add(g);
  const R={g,skin:true,human:true,B:C.B,C,sk:new HumSkeleton(),meshes:{},fing:[new Float32Array(15),new Float32Array(15)],q66:Array.from({length:66},()=>new THREE.Quaternion()),p66:Array.from({length:66},()=>new THREE.Vector3()),sway:new THREE.Vector3(),swayV:new THREE.Vector3()};
  const mats={body:()=>skinMaterial(C.M),kit:()=>kitMaterial(p,T,C.M),gear:()=>gearMaterial(C.M,T),suit:()=>suitMaterial(C.M),crown:()=>C.mat.body,hair:()=>hairMaterial(C.M),strips:()=>stripMaterial(C.M),star:()=>starMaterial(C.M),eyes:()=>eyeMaterial(C.M),face:()=>faceMaterial(C.M),mouth:()=>mouthMaterial(C.M)};
  const I=new THREE.Matrix4(), cast=castGeo(C,2);
  if(cast){ const m=R.cast=new THREE.SkinnedMesh(cast,_cast.m||(_cast.m=new THREE.MeshBasicMaterial({skinning:true,side:THREE.DoubleSide}))); m.bindMode='detached'; m.bind(R.sk,I); m.castShadow=true; m.layers.set(L_CAST); g.add(m); }
  for(const n in C.geo){ const m=new THREE.SkinnedMesh(C.geo[n],C.mat&&C.mat[n]||mats[n]()); (C.mat||(C.mat={}))[n]=m.material; m.bindMode='detached'; m.bind(R.sk,I); m.castShadow=!cast&&n in CAST_PARTS; if(m.castShadow) m.layers.enable(L_CAST); m.receiveShadow=n!=='mouth'; m.renderOrder=n==='face'?2:0; if(n==='eyes'||n==='face') m.receiveShadow=true; if(n==='strips'){ m.layers.set(L_MAIN); m.onBeforeRender=(rn,sc,cam)=>stripLod(R,rn,cam); } R.meshes[n]=m; g.add(m); }
  R.head=new THREE.Group(); g.add(R.head); R.headPivot=new THREE.Group(); R.head.add(R.headPivot); R.h=h; { const r=C.B.rest66; R.sole=[r[58].y*h-.012,r[59].y*h-.012]; } R.who=p; SOFT.rigs.add(R); return R;
}

// ---------- 22 joints -> 66 bones ----------
const _hq=Array.from({length:12},()=>null), _hv=[0,1,2].map(()=>new THREE.Vector3()), _hF=[];
function humSolve(p,R,pos,Q,dt){   // pos (metres, player frame) and Q (rotation away from the T-pose) of the 22 game joints
  if(!_hq[0]) { for(let i=0;i<12;i++) _hq[i]=new THREE.Quaternion(); for(const s of [0,1]) _hF[s]=new THREE.Quaternion().setFromUnitVectors(_hv[0].set(s?-1:1,0,0),_hv[2].set(s?-.30:.30,-.60,.742)); }
  const B=R.B, h=p.h, q=R.q66, P=R.p66, off=B.off66, par=HUM.S.meta.parents, ID=_hq[11].set(0,0,0,1);
  const chain=i=>P[i].copy(off[i]).multiplyScalar(h).applyQuaternion(q[par[i]]).add(P[par[i]]);
  // trunk
  q[0].copy(Q[0]); P[1].copy(pos[0]); q[1].copy(Q[0]).slerp(Q[1],.5); P[0].copy(B.rest66[0]).sub(B.rest66[1]).multiplyScalar(h).applyQuaternion(Q[0]).add(pos[0]);
  q[2].copy(Q[1]); q[3].copy(Q[2]); q[4].copy(Q[3]); q[5].copy(Q[3]); P[2].copy(pos[1]); P[3].copy(pos[2]); P[4].copy(pos[3]); chain(5);
  q[6].copy(Q[3]).slerp(Q[5],.30); q[7].copy(Q[3]).slerp(Q[5],.58); q[8].copy(Q[3]).slerp(Q[5],.82); q[9].copy(Q[5]); P[6].copy(pos[4]); chain(7); chain(8); chain(9);
  const turn=(out,a)=>out.set(Math.sin(a/2),0,0,Math.cos(a/2)), turned=r=>{ const a=2*Math.atan2(r.x,r.w); return a-Math.round(a/(2*Math.PI))*2*Math.PI; };   // a turn of a bone about its own length, and how far such a turn goes (radians)
  for(let s=0;s<2;s++){
    const c=s?10:6, b=s?32:10, cl=q[b], rel=_hq[0], tw=_hq[1], sw=_hq[2], t=_hq[3], G=bnGirdle(p,R,pos,Q,s);
    cl.copy(G.cl); P[b].copy(pos[c]); rel.copy(cl).invert().multiply(G.up); const X=_hv[0].set(s?-1:1,0,0), u=_hv[1].copy(X).applyQuaternion(rel), D=_hv[2].set(s?-.30:.30,-.60,.742); sw.setFromUnitVectors(X,u);   // shoulder: rel = swing * twist
    q[b+1].copy(ID).slerp(sw,.28).premultiply(cl); chain(b+1);
    const F0=_hq[5].setFromUnitVectors(D,u).multiply(_hF[s]), f0=t.copy(F0).invert(), h0=turned(_hq[7].copy(f0).multiply(sw)), a0=turned(f0.multiply(rel)), J=R.bn&&R.bn.on?R.bn.arms.roll[s]:null;   // the top of the arm turns by two fifths of what its lower end turns. Counted from an arm that hangs loosely in front: counted from the T-pose, an arm that reaches across the chest has no first and last, and the muscles ran round it
    q[b+2].copy(F0).multiply(turn(tw,bnEven(J&&J.top,.40*a0+.60*h0*bnStep(-.80,-.30,u.x*X.x)))).premultiply(cl); P[b+2].copy(G.S); q[b+3].copy(G.up); P[b+3].copy(off[b+3]).multiplyScalar(h).applyQuaternion(G.up).add(P[b+2]);
    rel.copy(G.fo).invert().multiply(bnHand(R,s,Q[c+3],Q[3],dt,q[b+6])); const a=bnEven(J&&J.wri,turned(rel));
    q[b+4].copy(G.fo).multiply(turn(t,a*.18)); P[b+4].copy(G.E); q[b+5].copy(G.fo).multiply(turn(t,a*.72)); P[b+5].copy(off[b+5]).multiplyScalar(h).applyQuaternion(G.fo).add(P[b+4]);
    P[b+6].copy(G.W);
    const F=R.fing[s], sd=s?-1:1; for(let f=0;f<5;f++) for(let j=0;j<3;j++){ const i=b+7+f*3+j, a=F[f*3+j]; q[i].setFromAxisAngle(B.fax[i],a); if(j===0) q[i].premultiply(f?t.setFromAxisAngle(_up,sd*(f-2.4)*-.055*(R.close?.[s]??1)):t.setFromAxisAngle(_east,-(R.flat?.[s]||0))); q[i].premultiply(q[par[i]]); chain(i); }
    const l=s?18:14, d=s?60:54;   // leg: hip twist spreads down the thigh, foot twist up the shin
    rel.copy(Q[0]).invert().multiply(Q[l]); t.set(0,rel.y,0,rel.w); if(t.lengthSq()>1e-9) t.normalize(); else t.set(0,0,0,1); if(t.w<0) t.set(0,-t.y,0,-t.w); sw.copy(rel).multiply(_hq[4].copy(t).invert());
    q[d].copy(sw).multiply(_hq[4].copy(ID).slerp(t,.45)).premultiply(Q[0]); P[d].copy(pos[l]); q[d+1].copy(Q[l]); P[d+1].copy(off[d+1]).multiplyScalar(h).applyQuaternion(Q[l]).add(P[d]);
    q[d+2].copy(Q[l+1]); P[d+2].copy(pos[l+1]); rel.copy(Q[l+1]).invert().multiply(Q[l+2]); t.set(0,rel.y,0,rel.w); if(t.lengthSq()>1e-9) t.normalize(); else t.set(0,0,0,1); if(t.w<0) t.set(0,-t.y,0,-t.w);
    q[d+3].copy(Q[l+1]).multiply(_hq[4].copy(ID).slerp(t,.5)); P[d+3].copy(off[d+3]).multiplyScalar(h).applyQuaternion(Q[l+1]).add(P[d+2]); q[d+4].copy(Q[l+2]); P[d+4].copy(pos[l+2]); q[d+5].copy(Q[l+3]); P[d+5].copy(pos[l+3]);
  }
  humMatrices(R,h);
  R.head.position.copy(P[9]); R.head.quaternion.copy(q[9]);
}
// The shorts hang from the thighs and the jersey from the shoulders: weights on soft springs that are pulled along, swing past and are held back by the air. Each leg of the shorts has two of them, one half way down and one at
// the hem that hangs on the first: a swing runs down the cloth and arrives at the hem last. And cloth is heavy: under a thigh that is lifted it hangs down as far as its width allows, on top it lies on the skin.
// a, b, k: between which joints, how far along; w, d: spring (1/s2), damping (1/s); hang: how far it hangs below a level thigh, metres; on: the weight it hangs on
const CLOTH=[{a:54,b:56,k:.88,w:210,d:7,hang:.076,on:3},{a:60,b:62,k:.88,w:210,d:7,hang:.076,on:4},{a:4,b:2,k:.7,w:420,d:14,hang:0,on:-1},{a:54,b:56,k:.45,w:420,d:10,hang:.036,on:-1},{a:60,b:62,k:.45,w:420,d:10,hang:.036,on:-1}], CLOTH_AT=[2,3,4,0,1];
function humCloth(p,R,dt){
  bnWork(R,p.h,dt); const K=R.meshes.kit; if(!K||!K.material.userData.sway) return; R.foldT=(R.foldT||0)+Math.max(0,dt); const g=R.g.position, yaw=R.g.rotation.y, c=Math.cos(yaw), s=Math.sin(yaw), S=R.cloth||(R.cloth=CLOTH.map(()=>({x:0,y:0,z:0,vx:0,vy:0,vz:0,tx:0,ty:0,tz:0,on:false})));
  for(const i of CLOTH_AT){ const L=CLOTH[i], A=R.p66[L.a], B=R.p66[L.b], o=S[i], u=K.material.userData.sway[i]; if(dt<=0){ if(!o.on) u.set(0,0,0); continue; }
    let ux=B.x-A.x, uy=B.y-A.y, uz=B.z-A.z; const l=Math.hypot(ux,uy,uz)||1, k=L.k, lx=A.x+ux*k, ly=A.y+uy*k, lz=A.z+uz*k, H=L.hang*p.h/1.98; ux/=l; uy/=l; uz/=l;   // u: down the thigh
    const hx=ux*uy*H, hy=(uy*uy-1)*H, hz=uz*uy*H, m=L.on<0?null:S[L.on], e=m?.55:0, qx=c*(lx+hx)+s*(lz+hz)+g.x, qy=ly+hy+g.y, qz=-s*(lx+hx)+c*(lz+hz)+g.z, tx=qx+(m?(m.x-m.tx)*e:0), ty=qy+(m?(m.y-m.ty)*e:0), tz=qz+(m?(m.z-m.tz)*e:0);   // h: where its weight pulls it, square to the thigh
    if(!o.on||Math.hypot(tx-o.gx,ty-o.gy,tz-o.gz)>.6){ o.x=tx; o.y=ty; o.z=tz; o.vx=o.vy=o.vz=0; o.on=true; }
    else { const n=Math.max(1,Math.ceil(dt*120)), h=dt/n, wx=(tx-o.gx)/dt, wy=(ty-o.gy)/dt, wz=(tz-o.gz)/dt, W=L.w, D=L.d; for(let j=1;j<=n;j++){ const f=j/n;
        o.vx+=(W*(o.gx+(tx-o.gx)*f-o.x)+D*(wx-o.vx)-2.2*o.vx)*h; o.vy+=(W*(o.gy+(ty-o.gy)*f-o.y)+D*(wy-o.vy)-2.2*o.vy)*h; o.vz+=(W*(o.gz+(tz-o.gz)*f-o.z)+D*(wz-o.vz)-2.2*o.vz)*h; o.x+=o.vx*h; o.y+=o.vy*h; o.z+=o.vz*h; } }
    o.gx=tx; o.gy=ty; o.gz=tz; o.tx=qx; o.ty=qy; o.tz=qz; const wx=o.x-qx, wz=o.z-qz; let dx=c*wx-s*wz+hx, dy=o.y-qy+hy, dz=s*wx+c*wz+hz;
    if(i!==2){ const a=dx*ux+dy*uy+dz*uz, b=(a>0?.12:.55)-1; dx+=ux*a*b; dy+=uy*a*b; dz+=uz*a*b; } else dy*=.7;   // it can slide up the leg, but not down: it is sewn to the waistband
    const d=Math.hypot(dx,dy,dz), M=i===2?.085:.115, q=i===2?1/(1+d/M):d>1e-5?M*Math.tanh(d/M)/d:1; u.set(dx*q,dy*q,dz*q); }
}
function humMatrices(R,h){
  const M=R.sk.boneMatrices, inv=R.B.inv;
  for(let i=0;i<66;i++){ const q=R.q66[i], P=R.p66[i], e=inv[i].elements, x=q.x,y=q.y,z=q.z,w=q.w, o=i*16;
    const r00=(1-2*(y*y+z*z))*h,r01=2*(x*y-z*w)*h,r02=2*(x*z+y*w)*h, r10=2*(x*y+z*w)*h,r11=(1-2*(x*x+z*z))*h,r12=2*(y*z-x*w)*h, r20=2*(x*z-y*w)*h,r21=2*(y*z+x*w)*h,r22=(1-2*(x*x+y*y))*h;
    for(let c=0;c<4;c++){ const a=e[c*4],b=e[c*4+1],d=e[c*4+2]; M[o+c*4]=r00*a+r01*b+r02*d+(c===3?P.x:0); M[o+c*4+1]=r10*a+r11*b+r12*d+(c===3?P.y:0); M[o+c*4+2]=r20*a+r21*b+r22*d+(c===3?P.z:0); M[o+c*4+3]=c===3?1:0; } }
  bnMatrices(R,h); R.sk.dirty=true;
}
// finger curls (radians per joint, thumb first): relaxed, on the ball, open and ready, reaching, a loose fist while running, snapped follow-through, laid on somebody. A hand at rest is never flat: every
// finger is bent a little more than the one before it. HAND_CLOSE: how near the fingers are to each other (0 as they grow, more = closer)
const HAND_POSE={ relax:[.14,.24,.18, .30,.46,.24, .42,.58,.30, .50,.66,.32, .54,.64,.30], ball:[-.20,.12,.10, .06,.24,.16, .08,.26,.18, .10,.27,.18, .12,.28,.18], open:[-.04,.10,.08, .10,.22,.12, .14,.26,.14, .18,.28,.15, .20,.26,.14],
  run:[.28,.42,.32, .64,.90,.46, .74,.98,.50, .80,1.02,.52, .82,1.0,.50], follow:[.05,.12,.08, .24,.30,.15, .32,.34,.17, .36,.36,.18, .36,.34,.17], snap:[.02,.16,.10, .18,.30,.16, .24,.36,.18, .30,.40,.20, .34,.42,.20], reach:[-.02,.12,.10, .16,.28,.15, .22,.33,.17, .27,.36,.18, .30,.34,.17],
  fist:[.42,.62,.55, 1.30,1.62,.95, 1.36,1.66,1.0, 1.36,1.66,1.0, 1.32,1.62,1.0], point:[.42,.62,.50, .02,.08,.05, 1.24,1.52,.90, 1.30,1.56,.92, 1.30,1.56,.92], three:[.45,.70,.55, -.02,.07,.04, .00,.07,.04, .04,.10,.05, 1.25,1.55,.90], flat:[-.02,.10,.08, .10,.16,.10, .12,.18,.10, .15,.20,.11, .18,.20,.11],
  clap:[-.08,.06,.05, -.08,.11,.05, -.07,.12,.05, -.06,.13,.06, -.05,.14,.06] };
const HAND_CLOSE={relax:1.7,run:1.6,follow:.8,snap:.9,reach:.5,flat:.6,clap:.9,open:-.2,ball:-.5,fist:1.2,point:1,three:0};
const HAND_FLAT={flat:.72,clap:.80}, _east=new THREE.Vector3(1,0,0);   // how far the thumb is laid back into the plane of the palm (radians). As it grows it stands 45 degrees in front of the palm, seven centimetres: when two palms meet it came out at the back of the other hand
function humFingers(R,s,name,k,lift,who){   // lift: how far the wrist is bent back; a hand that hangs from a bent wrist opens, one that is bent back closes by itself
  const T=HAND_POSE[name]||HAND_POSE.relax, F=R.fing[s], C=R.close||(R.close=[1,1]), free=name==='relax'||name==='open'||name==='reach'||name==='run'||name==='follow', t=game.time*.9+(who||0)*1.7+s*2.6; C[s]+=((HAND_CLOSE[name]??1)-C[s])*k; const L=R.flat||(R.flat=[0,0]); L[s]+=((HAND_FLAT[name]||0)-L[s])*k;
  for(let i=0;i<15;i++){ const f=(i/3)|0, own=free&&f?1+.13*Math.sin((who||0)*2.3+f*1.9+s*4.1)+.10*Math.sin(t*(.7+.13*f)+f*2.2):1; F[i]+=(T[i]*own+(free&&f&&i%3<2?.30*clamp(lift||0,-.5,.7):0)-F[i])*k; }
}
