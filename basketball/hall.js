// The light of the hall, and what is solid in it.
// Everything that shines or has a colour of its own asks its surroundings twice for every point of the screen: how much light falls on it, and what is mirrored in it. three.js keeps the surroundings
// as the six sides of a cube, at eleven degrees of blur, and reads up to sixteen places of them for one point. Here they lie flat, the globe folded out into a square with the ceiling in the middle:
// the blurred ones are its smaller versions, and the chip itself blends between them. Two looks instead of sixteen, and the picture stays the same.
'use strict';
const HALL={n:512,rough:k=>.05+.95*Math.pow(k/5,1/.7)};   // points of the square along one side; how rough a surface is that sees version k of it (0 to 5)
function hallLight(rn,T){   // T: the cube, as THREE.PMREMGenerator made it
  const C=THREE.ShaderChunk, half=new Float32Array(1), bits=new Uint32Array(half.buffer), rt=new THREE.WebGLRenderTarget(HALL.n,HALL.n,{minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,format:THREE.RGBAFormat,depthBuffer:false,stencilBuffer:false}), L=[];
  const m=new THREE.ShaderMaterial({uniforms:{envMap:{value:T},r:{value:0}},depthTest:false,depthWrite:false,toneMapped:false,vertexShader:'varying vec2 vO; void main(){ vO=position.xy; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader:'#define ENVMAP_TYPE_CUBE_UV\nvarying vec2 vO; uniform sampler2D envMap; uniform float r; vec4 envMapTexelToLinear(vec4 v){ return RGBEToLinear(v); }\n'+C.cube_uv_reflection_fragment+'\nvoid main(){ vec3 d=vec3(vO.x,1.-abs(vO.x)-abs(vO.y),vO.y); if(d.y<0.) d.xz=(1.-abs(vO.yx))*vec2(vO.x>=0.?1.:-1.,vO.y>=0.?1.:-1.); gl_FragColor=LinearToRGBE(textureCubeUV(envMap,normalize(d),r)); }'});
  const o=new THREE.Mesh(new THREE.PlaneGeometry(2,2),m), s=new THREE.Scene(), cam=new THREE.Camera(), old=rn.getRenderTarget(); o.frustumCulled=false; s.add(o);
  for(let k=0;k<6;k++){ const n=HALL.n>>k, b=new Uint8Array(n*n*4), f=new Float32Array(n*n*3); m.uniforms.r.value=HALL.rough(k); rt.viewport.set(0,0,n,n); rn.setRenderTarget(rt); rn.render(s,cam); rn.readRenderTargetPixels(rt,0,0,n,n,b);
    for(let i=0,j=0;i<b.length;i+=4,j+=3){ const e=Math.pow(2,b[i+3]-128)/255; f[j]=b[i]*e; f[j+1]=b[i+1]*e; f[j+2]=b[i+2]*e; }
    const same=(x,y,u,v)=>{ const p=(y*n+x)*3, q=(v*n+u)*3; for(let c=0;c<3;c++) f[p+c]=f[q+c]=(f[p+c]+f[q+c])/2; }; for(let i=0;i<n/2;i++) for(const e of [0,n-1]){ same(i,e,n-1-i,e); same(e,i,e,n-1-i); }   // the edge of the square is the seam under the floor: both halves of a side show the same place
    L.push([n,f]); }
  for(let n=L[5][0]>>1;n;n>>=1){ const p=L[L.length-1][1], f=new Float32Array(n*n*3); for(let y=0;y<n;y++) for(let x=0;x<n;x++) for(let c=0;c<3;c++) f[(y*n+x)*3+c]=(p[(y*4*n+x*2)*3+c]+p[(y*4*n+x*2+1)*3+c]+p[((y*2+1)*2*n+x*2)*3+c]+p[((y*2+1)*2*n+x*2+1)*3+c])/4; L.push([n,f]); }   // smaller ones are never looked at, but a chip wants them all
  const H=v=>{ half[0]=v; const b=bits[0]; return v<6.2e-5?Math.round(v*16777216):b-0x38000000+0x1000>>>13; };
  const M=L.map(([n,f])=>{ const d=new Uint16Array(n*n*4); for(let i=0,j=0;j<f.length;i+=4,j+=3){ d[i]=H(f[j]); d[i+1]=H(f[j+1]); d[i+2]=H(f[j+2]); d[i+3]=0x3c00; } return {data:d,width:n,height:n}; });
  const t=new THREE.DataTexture(M[0].data,HALL.n,HALL.n,THREE.RGBAFormat,THREE.HalfFloatType,THREE.CubeUVReflectionMapping); t.mipmaps=M; t.magFilter=THREE.LinearFilter; t.minFilter=THREE.LinearMipmapLinearFilter; t.generateMipmaps=false; t.needsUpdate=true;
  C.cube_uv_reflection_fragment=`#ifdef ENVMAP_TYPE_CUBE_UV
  vec4 textureCubeUV( sampler2D envMap, vec3 d, float r ) { d/=abs(d.x)+abs(d.y)+abs(d.z); vec2 o=d.y>=0.?d.xz:(1.-abs(d.zx))*vec2(d.x>=0.?1.:-1.,d.z>=0.?1.:-1.); return vec4(textureLod(envMap,o*.5+.5,5.*pow(clamp((r-.05)/.95,0.,1.),.7)).rgb,1.); }
#endif`;
  rn.setRenderTarget(old); rt.dispose(); m.dispose(); o.geometry.dispose(); SOLID.U.tHall.value=t; return t;
}

// ---------- solid things: the baskets, the cases of the boards ----------
// Steel, foam, paint and glass clocks in one draw each: colour, roughness and metal lie at the corners of the shapes. The same light as on the players, written out for lamps that are the same everywhere.
const SOLID={m:null,U:{uLd:{value:[0,1,2].map(()=>new THREE.Vector3(0,1,0))},uLc:{value:[0,1,2].map(()=>new THREE.Vector3())},uSky:{value:new THREE.Vector3()},uGnd:{value:new THREE.Vector3()},tHall:{value:null},tPad:{value:null},tClock:{value:null},uLed:{value:new THREE.Color(0x1c1f27)}}};
const SOLID_PAD=1, SOLID_CLOCK=2, SOLID_LED=3;   // what else a face can show: the picture on the tall pad, the shot clock, the strip round the glass
function solidGeo(L,free=0){   // [shape, colour, roughness, metal, what it shows]; free: nothing throws a shadow on it
  const C=[], S=[], c=new THREE.Color(); for(const [g,hex,r=.7,m=0,k=0] of L){ c.set(hex).convertSRGBToLinear(); const q=[c.r,c.g,c.b].map(v=>Math.round(Math.sqrt(v)*255)); for(let i=0;i<g.attributes.position.count;i++){ C.push(q[0],q[1],q[2],255); S.push(Math.round(r*255),Math.round(m*255),k*60,free*255); } }
  const g=hoopMerge(L.map(l=>l[0])); g.setAttribute('aC',new THREE.Uint8BufferAttribute(C,4,true)); g.setAttribute('aS',new THREE.Uint8BufferAttribute(S,4,true)); return g;
}
function solidMat(){
  if(SOLID.m) return SOLID.m; const U=GFX.U;
  return SOLID.m=focMat(new THREE.ShaderMaterial({uniforms:Object.assign({uShM:U.uShM,uShN:U.uShN,tShadow:U.tShadow,uFog:U.uFog,uFogD:U.uFogD},SOLID.U),
    vertexShader:`attribute vec4 aC,aS; uniform mat4 uShM; uniform float uShN; varying vec3 vN,vC,vW,vS; varying vec4 vK; varying vec2 vU; varying float vF;
      void main(){ vec4 w=modelMatrix*vec4(position,1.); vN=mat3(modelMatrix)*normal; vW=w.xyz; vC=aC.rgb; vK=aS*vec4(1.,1.,4.25,1.); vK.w=5.*pow(max((vK.x-.05)/.95,0.),.7); vU=uv; vS=(uShM*vec4(w.xyz+vN*(38./uShN),1.)).xyz-vec3(0.,0.,1.3/uShN-2.*aS.w); w=viewMatrix*w; vF=-w.z; gl_Position=projectionMatrix*w; }`,
    fragmentShader:`varying vec3 vN,vC,vW,vS; varying vec4 vK; varying vec2 vU; varying float vF; uniform vec3 uLd[3],uLc[3],uSky,uGnd,uLed,uFog; uniform vec2 uFogD; uniform sampler2D tHall,tPad,tClock;
      ${GFX.hard?'uniform highp sampler2DShadow tShadow; float key(){ return vS.z>1.||max(abs(vS.x-.5),abs(vS.y-.5))>.5?1.:texture(tShadow,vS); }   // one look is enough here (gfx.js)':`uniform sampler2D tShadow; uniform float uShN; float tap(vec2 u){ return step(vS.z,dot(texture2D(tShadow,u).ba,vec2(3.89099121e-3,.99609375))); }
      float key(){ if(vS.z>1.||max(abs(vS.x-.5),abs(vS.y-.5))>.5) return 1.; float d=1.5/uShN; vec2 u=vS.xy*uShN/1.5-.5,f=fract(u); u=(u-f+.5)*d; return mix(mix(tap(u),tap(u+vec2(d,0.)),f.x),mix(tap(u+vec2(0.,d)),tap(u+d),f.x),f.y); }   // four looks at the shadow map are enough here`}
      vec3 lin(vec3 c){ return c*(c*(c*.305306+.682171)+.012523); }
      vec3 hall(vec3 d,float r){ d/=abs(d.x)+abs(d.y)+abs(d.z); vec2 o=d.y>=0.?d.xz:(1.-abs(d.zx))*vec2(d.x>=0.?1.:-1.,d.z>=0.?1.:-1.); return textureLod(tHall,o*.5+.5,r).rgb; }
      void main(){ vec3 C; float k=vK.z;
        if(k>1.5) C=k<2.5?lin(texture2D(tClock,vU).rgb):uLed;
        else { vec3 n=normalize(vN),v=normalize(cameraPosition-vW),c=vC*vC; if(k>.5) c=lin(texture2D(tPad,vU).rgb); vec3 dn=max(abs(dFdx(n)),abs(dFdy(n))); float r=clamp(vK.x+max(max(dn.x,dn.y),dn.z),.0525,1.),a=r*r,a2=a*a,nv=clamp(dot(n,v),0.,1.);   // where an edge turns within one dot of the screen its shine is spread, or it would break into a row of dots
         
          vec3 f=mix(vec3(.04),c,vK.y),D=vec3(0.),S=vec3(0.); c*=1.-vK.y; float g0=dot(n,uLd[0]),ks=g0>0.?key():0.;
          for(int i=0;i<3;i++){ float nl=max(dot(n,uLd[i]),0.); if(i==0) nl*=ks; vec3 I=uLc[i]*nl,h=uLd[i]+v; float hh=dot(h,h),nh=dot(n,h),d=nh*nh/hh*(a2-1.)+1.; D+=I; S+=I*(a2/(d*d*max(.4,hh))); } S*=f*(2./(2.*a+1.));   // the shine of a lamp in the short form that games on phones use: how it grows towards the edge and hides itself, in one term
          // the hall around: what falls on it and what is mirrored in it
          vec3 A=hall(n,5.),q=reflect(-v,n); q=hall(mix(q,n,a),vK.w); vec4 t=r*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04); float e=min(t.x*t.x,exp2(-9.28*nv))*t.x+t.y; vec2 b=vec2(-1.04,1.04)*e+t.zw;
          vec3 s=f*b.x+b.y; C=c*(D+mix(uGnd,uSky,.5*n.y+.5)+A*(1.-s))+S+q*s; C*=mix(1.,mix(.5,1.,ks),smoothstep(-.10,.75,g0)); }
        C=CustomToneMapping(C); C=max(1.055*pow(C,vec3(.41666))-.055,0.); gl_FragColor=vec4(mix(C,uFog,smoothstep(uFogD.x,uFogD.y,vF)),1.); }`}));
}

// ---------- what the floor hides of the stands ----------
// The stands are drawn first, softened, and the court over them. During the game two thirds of that picture lie behind the floor and are never seen: only the part above it is drawn and softened.
function standsCut(cam){   // before the stands are drawn
  const R=GFX.rt; if(!R.g) return; const g=GFX.ground, q=g.geometry.parameters, e=cam.matrixWorld.elements, p=cam.projectionMatrix.elements, [x0,x1]=[g.position.x-q.width/2,g.position.x+q.width/2], [z0,z1]=[g.position.z-q.height/2,g.position.z+q.height/2], [X,Y,Z]=[e[12],e[13],e[14]]; let top=Y>.05?1:-1;
  for(const s of [-1,1]){   // along the left and the right edge of the screen, from the bottom up: as far as the line of sight meets the floor. Every row whose two ends do lies on the floor all the way
    const a=[0,1,2].map(i=>e[i]*s/p[0]-e[8+i]), b=[0,1,2].map(i=>e[4+i]/p[5]);
    for(const [A,B] of [[-a[1]-1e-4,-b[1]],[(X-x0)*-a[1]+Y*a[0],(X-x0)*-b[1]+Y*b[0]],[(x1-X)*-a[1]-Y*a[0],(x1-X)*-b[1]-Y*b[0]],[(Z-z0)*-a[1]+Y*a[2],(Z-z0)*-b[1]+Y*b[2]],[(z1-Z)*-a[1]-Y*a[2],(z1-Z)*-b[1]-Y*b[2]]]) top=A-B<0?-1:B<0?Math.min(top,-A/B):top; }
  const k=clamp((top+1)/2-.07,0,.9);   // a little more than is seen: the softening and the reflections look around
  for(const t of [R.g,R.gb]){ const h=Math.floor(t.height*k); t.scissor.set(0,h,t.width,t.height-h); t.scissorTest=h>0; }
}
