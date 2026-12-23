// The stands and everybody who is not playing: spectators, substitutes, coaches, photographers, the scorer's table.
// The people come from tools/human/crowd.py: twelve dressed people in three levels of detail and a library of captured ways to sit, clap and
// cheer. They share one skeleton, so one small table of matrices (a texture) moves the whole arena on the graphics chip.
'use strict';
const BOWL={X:10.6,Z:17.6,R:1.6,cz:14,d:.85,h:.5,rows:12};   // inner edge of the stands (a rounded rectangle around mid-court), depth and rise of a row
const CROWD={ready:false,failed:false,all:[],sets:[],chairs:null,cheer:0,t:0,on:true,bias:1,U:null,root:null};

// ---------- where people sit ----------
const bowlHeight=r=>BOWL.h*(r+1);
// the path of a row: straight sides and quarter circles. cb(segment, length along it, function(distance) -> [x, z, facing])
function bowlSegs(o){
  const {X,Z,R,cz}=BOWL, a=X-R, b=Z-R, q=(R+o)*Math.PI/2, S=[];
  S.push([2*b,t=>[X+o,cz-b+t,-Math.PI/2],'side',1]); S.push([q,t=>{ const w=t/(R+o); return [a+Math.cos(w)*(R+o),cz+b+Math.sin(w)*(R+o),-Math.PI/2-w]; },'corner',1]);
  S.push([2*a,t=>[a-t,cz+Z+o,Math.PI],'end',1]); S.push([q,t=>{ const w=Math.PI/2+t/(R+o); return [-a+Math.cos(w)*(R+o),cz+b+Math.sin(w)*(R+o),-Math.PI/2-w]; },'corner',2]);
  S.push([2*b,t=>[-X-o,cz+b-t,Math.PI/2],'side',-1]); S.push([q,t=>{ const w=Math.PI+t/(R+o); return [-a+Math.cos(w)*(R+o),cz-b+Math.sin(w)*(R+o),-Math.PI/2-w]; },'corner',3]);
  S.push([2*a,t=>[-a+t,cz-Z-o,0],'end',-1]); S.push([q,t=>{ const w=Math.PI*1.5+t/(R+o); return [a+Math.cos(w)*(R+o),cz-b+Math.sin(w)*(R+o),-Math.PI/2-w]; },'corner',4]); return S;
}
const AISLE=.55;   // half the width of the stairs between two blocks
function bowlBlocks(kind,len){   // seat ranges on one segment
  if(kind==='side') return [[AISLE,len/2-5.4-AISLE],[len/2-5.4+AISLE,len/2+5.4-AISLE],[len/2+5.4+AISLE,len-AISLE]];
  if(kind==='end') return [[AISLE,len/2-4.4-AISLE],[len/2-4.4+AISLE,len/2+4.4-AISLE],[len/2+4.4+AISLE,len-AISLE]];
  return [[AISLE,len-AISLE]];
}
function bowlSeats(cb){
  for(let r=0;r<BOWL.rows;r++) for(const [len,at,kind,side] of bowlSegs(r*BOWL.d)){
    if(r===0&&kind==='side'&&side<0) continue;   // team benches and the scorer's table stand here
    for(const [a,b] of bowlBlocks(kind,len)){ const n=Math.floor((b-a)/.55+.01); if(n<1) continue; const st=(b-a)/n; for(let i=0;i<n;i++){ const p=at(a+st*(i+.5)); cb(p[0],bowlHeight(r),p[1],p[2],r,kind,side); } }
  }
}
// concrete steps, stairs and rails
function bowlBuild(root){
  const pos=[], nor=[], uv=[], idx=[], N=10, quad=(a,b,c,d,n)=>{ const o=pos.length/3; for(const p of [a,b,c,d]) pos.push(...p); for(let i=0;i<4;i++) nor.push(...n); uv.push(0,0,1,0,1,1,0,1); idx.push(o,o+1,o+2,o,o+2,o+3); };
  for(let r=0;r<BOWL.rows;r++){
    const o0=r*BOWL.d-.43, o1=o0+BOWL.d, y1=bowlHeight(r), y0=r?y1-BOWL.h:0, A=bowlSegs(o0), B=bowlSegs(o1);
    A.forEach(([la,fa,kind,side],s)=>{ if(r===0&&kind==='side'&&side<0) return; const [lb,fb]=B[s], n=kind==='corner'?N:1; const low=r===1&&kind==='side'&&side<0?0:y0;
      for(let i=0;i<n;i++){ const p=fa(la*i/n), q=fa(la*(i+1)/n), P=fb(lb*i/n), Q=fb(lb*(i+1)/n), f=[Math.sin(p[2]),0,Math.cos(p[2])];
        quad([p[0],low,p[1]],[p[0],y1,p[1]],[q[0],y1,q[1]],[q[0],low,q[1]],f); quad([p[0],y1,p[1]],[P[0],y1,P[1]],[Q[0],y1,Q[1]],[q[0],y1,q[1]],[0,1,0]); } });
  }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); g.setIndex(idx);
  const m=new THREE.Mesh(g,standMaterial('#33353d')); root.add(m); m.layers.set(L_STANDS);
  // stairs: every row is climbed in two steps; a light strip on the edge
  const at=[]; for(const [len,,kind,side] of bowlSegs(0)){ const c=kind==='side'?[0,len/2-5.4,len/2+5.4,len]:kind==='end'?[0,len/2-4.4,len/2+4.4,len]:[]; at.push(c); }
  const spots=[]; for(let r=1;r<BOWL.rows;r++) bowlSegs(r*BOWL.d-.43-.21).forEach(([len,f,kind,side],s)=>{ if(kind==='side'&&side<0&&r===1) return; at[s].forEach(t=>{ const p=f(t); spots.push([p[0],bowlHeight(r)-.25,p[1],p[2]]); }); });
  const st=new THREE.InstancedMesh(new THREE.BoxGeometry(AISLE*2,.25,.43),m.material,spots.length), ed=new THREE.InstancedMesh(new THREE.BoxGeometry(AISLE*1.8,.012,.03),new THREE.MeshBasicMaterial({color:new THREE.Color(.20,.17,.11)}),spots.length), d=new THREE.Object3D();
  spots.forEach((p,i)=>{ d.position.set(p[0],p[1]-.125+.001,p[2]); d.rotation.set(0,p[3],0); d.updateMatrix(); st.setMatrixAt(i,d.matrix); d.position.set(p[0]+Math.sin(p[3])*.2,p[1]+.004,p[2]+Math.cos(p[3])*.2); d.updateMatrix(); ed.setMatrixAt(i,d.matrix); }); root.add(st); root.add(ed); st.layers.set(L_STANDS); ed.layers.set(L_STANDS);
  const rails=[]; bowlSegs(0).forEach(([,,kind,side],s)=>at[s].forEach(t0=>{ for(const [r0,r1] of [[2,5],[6,9]]){ const sg=r=>{ const [l,f]=bowlSegs(r*BOWL.d)[s], [l0]=bowlSegs(0)[s]; const p=f(t0*l/l0); return [p[0],bowlHeight(r)+.92,p[1]]; }; rails.push([sg(r0),sg(r1)]); } }));
  const rm=new THREE.InstancedMesh(new THREE.CylinderGeometry(.02,.02,1,6),standMaterial('#6d717a'),rails.length*4), up=new THREE.Vector3(0,1,0), v=new THREE.Vector3(); let k=0;
  const seg=(a,b)=>{ v.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]); const l=v.length(); d.position.set((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2); d.quaternion.setFromUnitVectors(up,v.divideScalar(l)); d.scale.set(1,l,1); d.updateMatrix(); rm.setMatrixAt(k++,d.matrix); d.scale.set(1,1,1); };
  for(const [a,b] of rails){ seg(a,b); for(const t of [0,.5,1]){ const p=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]; seg([p[0],p[1]-.92,p[2]],p); } } root.add(rm); rm.layers.set(L_STANDS);
}

// The hall over the stands: a second tier, the roof with its trusses, banners. Only cameras down on the floor look up there, and it is always out of focus,
// so its people are painted. One picture shows 32 m of the tier.
function tierTex(){
  const W=2048, H=512, c=document.createElement('canvas'); c.width=W; c.height=H; const g=c.getContext('2d'), R=Math.random, k=W/32, rows=11, rh=H/rows; g.fillStyle='#06070b'; g.fillRect(0,0,W,H);
  const wear=['#7d1a26','#8c2230','#23406f','#2a4f93','#3a3d46','#22242c','#55585f','#6f6a60','#8b8f97','#31343c','#4a2a2c','#1b2c4c'], skin=['#c79a7c','#a8765a','#7c5138','#5a3a28','#b98a6c'];
  for(let r=rows-1;r>=0;r--){ const y=H-r*rh, dim=.86-r*.052; g.globalAlpha=1; g.fillStyle='#0d0f15'; g.fillRect(0,y-rh*.22,W,rh*.22);
    for(let i=0;i<58;i++){ const x=(i+.5+(R()-.5)*.25)*W/58; if(R()<.08) continue; const w=k*(.19+R()*.05), top=y-rh*(.80+R()*.14), up=R()<.13; g.globalAlpha=dim; g.fillStyle=wear[R()*wear.length|0]; g.beginPath(); g.ellipse(x,y-rh*.30,w,rh*.40,0,0,7); g.fill(); g.fillStyle='rgba(255,240,220,.10)'; g.beginPath(); g.ellipse(x-w*.2,y-rh*.44,w*.62,rh*.20,0,0,7); g.fill();
      g.fillStyle=skin[R()*skin.length|0]; g.beginPath(); g.ellipse(x,top+rh*.10,k*.075,k*.10,0,0,7); g.fill(); g.fillStyle='rgba(16,12,10,.85)'; g.beginPath(); g.ellipse(x,top+rh*.055,k*.08,k*.066,0,0,7); g.fill();
      if(up){ g.strokeStyle=g.fillStyle=skin[R()*skin.length|0]; g.lineWidth=k*.06; g.beginPath(); g.moveTo(x-w*.8,y-rh*.42); g.lineTo(x-w*1.1,top-rh*.10); g.moveTo(x+w*.8,y-rh*.42); g.lineTo(x+w*1.1,top-rh*.14); g.stroke(); } if(R()<.012){ g.globalAlpha=1; g.fillStyle='#dfe9ff'; g.fillRect(x+w*.4,y-rh*.45,3,4); } } }
  g.globalAlpha=1; for(const x of [0,W/4,W/2,W*3/4]){ g.fillStyle='#0b0c11'; g.fillRect(x-k*.55,0,k*1.1,H); for(let r=0;r<rows*2;r++){ g.fillStyle='rgba(255,214,150,.42)'; g.fillRect(x-k*.5,H-r*rh/2-2,k,2); } }
  const t=new THREE.CanvasTexture(c); t.encoding=THREE.sRGBEncoding; t.wrapS=THREE.RepeatWrapping; t.anisotropy=4; return t;
}
function bannerTex(){   // eight banners side by side
  const c=document.createElement('canvas'); c.width=1024; c.height=256; const g=c.getContext('2d'); g.textAlign='center'; g.textBaseline='middle'; const F='Oswald, "Arial Narrow", "PingFang SC", "Microsoft YaHei", sans-serif';
  for(let i=0;i<8;i++){ const x=i*128, red=i%2===0, s=g.createLinearGradient(x,0,x+128,0); for(let j=0;j<=8;j++) s.addColorStop(j/8,j%2?(red?'#9c1c2c':'#1c3f86'):(red?'#7f1522':'#16336e')); g.fillStyle=s; g.fillRect(x+3,0,122,256); g.fillStyle='rgba(255,255,255,.85)'; g.fillRect(x+3,0,122,5); g.fillStyle='#e8b54a'; g.fillRect(x+3,236,122,6);
    g.fillStyle='#f4f1ea'; if(i%4<2){ g.font='700 25px '+F; g.fillText(red?'赤焰':'苍狼',x+64,48); g.font='700 74px '+F; g.fillText([23,7,30,11,1,50,2,9][i],x+64,128); g.font='700 20px '+F; g.fillText('退役球衣',x+64,200); } else { g.font='700 26px '+F; g.fillText('COURTSIDE',x+64,50); g.font='700 46px '+F; g.fillText('冠军',x+64,120); g.font='700 40px '+F; g.fillText(2019+i,x+64,184); } }
  const t=new THREE.CanvasTexture(c); t.encoding=THREE.sRGBEncoding; t.anisotropy=4; return t;
}
function hallBuild(root,lamps){   // lamps: [x,y,z,size]
  const put=(g,m,l)=>{ const o=new THREE.Mesh(g,m); o.layers.set(l); root.add(o); return o; }, band=(o0,y0,o1,y1,m)=>{   // a strip all round, between two heights and two distances from the inner edge of the stands
    const A=bowlSegs(o0), B=bowlSegs(o1), pos=[], uv=[], idx=[]; let u=0; A.forEach(([la,fa,kind],s)=>{ const [lb,fb]=B[s], n=kind==='corner'?8:1, lm=(la+lb)/2; for(let i=0;i<n;i++){ const o=pos.length/3; for(const [f,l,t,y,v] of [[fa,la,i/n,y0,0],[fa,la,(i+1)/n,y0,0],[fb,lb,(i+1)/n,y1,1],[fb,lb,i/n,y1,1]]){ const p=f(l*t); pos.push(p[0],y,p[1]); uv.push((u+lm*t)/32,v); } idx.push(o,o+1,o+2,o,o+2,o+3); } u+=lm; });
    const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); g.setIndex(idx); return put(g,m,L_STANDS); };
  const flat=(c,o)=>new THREE.MeshBasicMaterial(Object.assign({color:new THREE.Color(c).convertSRGBToLinear(),side:THREE.DoubleSide},o)), t=tierTex(); band(10.45,8.35,19.6,15.6,new THREE.MeshBasicMaterial({map:t,side:THREE.DoubleSide,color:new THREE.Color(.62,.60,.62)}));
  band(10.4,6.2,10.4,8.35,flat('#15171e')); band(10.35,8.20,10.35,8.38,flat('#b9a37c')); band(19.6,15.6,19.6,24,flat('#0b0c11'));
  // roof: trusses both ways, catwalk lights
  const G=[], bar=(w,h,d,x,y,z)=>{ const g=new THREE.BoxGeometry(w,h,d); g.translate(x,y,z); G.push(g); }; for(let j=-3;j<=7;j++){ const z=j*6-1; bar(62,.16,.16,0,16.2,z); bar(62,.16,.16,0,17.6,z); for(let i=-10;i<=10;i++){ const g=new THREE.BoxGeometry(.09,1.9,.09); g.rotateZ(i%2?.78:-.78); g.translate(i*2.9,16.9,z); G.push(g); } } for(const x of [-18,-6,6,18]){ bar(.2,.2,68,x,16.1,14); bar(.2,.2,68,x,17.7,14); }
  put(hoopMerge(G),flat('#262932'),L_STANDS); const roof=new THREE.PlaneGeometry(90,100); roof.rotateX(Math.PI/2); roof.translate(0,18.6,14); put(roof,flat('#08090d'),L_STANDS);
  { const bt=bannerTex(), P=[]; const hang=(x,z,ry,i)=>{ const g=new THREE.PlaneGeometry(1.7,3.4), u=g.attributes.uv; for(let k=0;k<u.count;k++) u.setX(k,(i%8+u.getX(k))/8); g.rotateY(ry); g.translate(x,13.6,z); P.push(g); }; for(let i=0;i<8;i++){ const x=(i-3.5)*2.5; hang(x,-9.5,0,i); hang(-x,37.5,Math.PI,i+3); } for(let i=0;i<6;i++){ hang(-16.5,4+i*4,Math.PI/2,i+1); hang(16.5,24-i*4,-Math.PI/2,i+2); }
    const m=put(hoopMerge(P),new THREE.MeshBasicMaterial({map:bt,side:THREE.DoubleSide,color:new THREE.Color(.55,.55,.55)}),L_STANDS); WORDS.push(()=>{ m.material.map=bannerTex(); m.material.needsUpdate=true; }); }
  // what a lens makes of a lamp
  { const c=document.createElement('canvas'); c.width=c.height=128; const g=c.getContext('2d'), s=g.createRadialGradient(64,64,0,64,64,64); s.addColorStop(0,'rgba(255,246,226,.85)'); s.addColorStop(.10,'rgba(255,240,212,.42)'); s.addColorStop(.34,'rgba(255,232,196,.11)'); s.addColorStop(1,'rgba(255,226,186,0)'); g.fillStyle=s; g.fillRect(0,0,128,128); g.globalAlpha=.30; g.fillStyle='#fff2d8'; g.beginPath(); g.ellipse(64,64,62,1.1,0,0,7); g.fill();
    const by={}; for(const l of lamps) (by[l[3]]||(by[l[3]]=[])).push(l[0],l[1]-.08,l[2]); for(const z in by){ const pg=new THREE.BufferGeometry(); pg.setAttribute('position',new THREE.Float32BufferAttribute(by[z],3)); const o=new THREE.Points(pg,new THREE.PointsMaterial({map:new THREE.CanvasTexture(c),size:+z,sizeAttenuation:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false})); o.frustumCulled=false; o.renderOrder=4; o.layers.set(L_MAIN); root.add(o); } }
}

// ---------- the look ----------
const CROWD_VERT=`
#include <common>
attribute vec4 aN; attribute vec4 aW; attribute vec4 iPos,iClip,iCheer,iVar,iTint,iMisc,iLow;
#ifdef VCOL
attribute vec4 aC;
#endif
uniform sampler2D tBones; uniform float uTime,uCheer; uniform vec3 uBall,uHead;
varying vec3 vN,vP,vTint; varying vec2 vUv; varying vec4 vC; varying float vAo,vFlag;
vec4 r0,r1,r2;
void addBone(float j,float f,float w){ int x=int(j)*3,y=int(f); r0+=w*texelFetch(tBones,ivec2(x,y),0); r1+=w*texelFetch(tBones,ivec2(x+1,y),0); r2+=w*texelFetch(tBones,ivec2(x+2,y),0); }
void addClip(vec2 C,float t,float w){
  float f=mod(t,C.y),i=floor(f);
#ifdef COARSE
  addBone(aW.x,C.x+i,w*aW.z/255.); if(aW.z<254.) addBone(aW.y,C.x+i,w*(1.-aW.z/255.));
#else
  float k=f-i,n=C.x+mod(i+1.,C.y),b=aW.z/255.; addBone(aW.x,C.x+i,w*(1.-k)*b); addBone(aW.x,n,w*k*b); if(aW.z<254.){ addBone(aW.y,C.x+i,w*(1.-k)*(1.-b)); addBone(aW.y,n,w*k*(1.-b)); }
#endif
}
void main(){
  r0=r1=r2=vec4(0.); float t=uTime*15.*iVar.w+iVar.z, wS=smoothstep(iCheer.w,iCheer.w+.35,uCheer), wC=smoothstep(iCheer.z,iCheer.z+.2,uCheer)*(1.-wS), wI=1.-wS-wC;
  if(wI>0.) addClip(iClip.xy,t,wI); if(wC>0.) addClip(iClip.zw,t,wC); if(wS>0.) addClip(iCheer.xy,t,wS);
  vec4 p=vec4(position,1.); vec3 q=vec3(dot(r0,p),dot(r1,p),dot(r2,p)), n=vec3(dot(r0.xyz,aN.xyz),dot(r1.xyz,aN.xyz),dot(r2.xyz,aN.xyz));
  // the head follows the ball
  float hd=(aW.x==5.?aW.z/255.:0.)+(aW.y==5.?1.-aW.z/255.:0.)+((aW.x==4.?aW.z/255.:0.)+(aW.y==4.?1.-aW.z/255.:0.))*.5, m=iVar.y; q.x*=m; n.x*=m;
  if(hd>0.){ vec4 b=vec4(uHead,1.); vec3 c=vec3(dot(r0,b)*m,0.,dot(r2,b)); float a=atan(uBall.x-iPos.x,uBall.z-iPos.z)-iPos.w; a=mod(a+PI,PI2)-PI; a=clamp(a,-.95,.95)*hd*iMisc.w; float s=sin(a),o=cos(a); vec3 d=q-c; q=c+vec3(d.x*o+d.z*s,d.y,d.z*o-d.x*s); n=vec3(n.x*o+n.z*s,n.y,n.z*o-n.x*s); }
  q*=iVar.x; float s=sin(iPos.w),c=cos(iPos.w); vec3 w=vec3(q.x*c+q.z*s,q.y,q.z*c-q.x*s)+iPos.xyz; vN=vec3(n.x*c+n.z*s,n.y,n.z*c-n.x*s); vP=w; vAo=aN.w; vFlag=aW.w;
#ifdef VCOL
  vC=aC;
#else
  vUv=uv;
#endif
  vTint=aW.w<.5?vec3(1.):aW.w<1.5?iTint.rgb:aW.w<2.5?mix(vec3(1.),iLow.rgb,iLow.a):aW.w<3.5?vec3(iTint.a):vec3(iMisc.x);
  vC.a=aW.w>1.5&&aW.w<2.5?iLow.a:0.; vAo*=iMisc.z; if(iPos.y>.2) vTint*=mix(.66,.34,smoothstep(.5,5.5,iPos.y));   // the lamps are aimed at the court: the rows sink into the dark
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}`;
const CROWD_FRAG=`
#include <common>
#include <dithering_pars_fragment>
uniform sampler2D map; uniform vec3 uSky,uGround,uKey,uGlow,fogColor; uniform float fogNear,fogFar;
#ifdef STAND
uniform vec3 uColor;
#endif
varying vec3 vN,vP,vTint; varying vec2 vUv; varying vec4 vC; varying float vAo,vFlag;
void main(){
#if defined(STAND)
  vec3 a=uColor;
#elif defined(VCOL)
  vec3 a=vC.rgb*vC.rgb;
#else
  vec3 a=texture2D(map,vUv,-.35).rgb; a=a*(a*(a*.305306011+.682171111)+.012522878);
#endif
  if(vC.a>.01) a=mix(a,vec3(clamp(dot(a,vec3(.33))*3.2+.10,0.,.8)),vC.a);   // trousers of a tracksuit
  a*=vTint;
  vec3 n=normalize(vN); if(!gl_FrontFacing&&STAND_SIDE) n=-n;
  // lamps hang over the court, the floor glows back, the ceiling is dark blue
  vec3 c=vec3(0.,0.,clamp(vP.z,3.,25.)),l=c+vec3(0.,13.,0.)-vP; float d=dot(l,l); l/=sqrt(d); float k=clamp(dot(n,l)*.62+.38,0.,1.); k*=k; vec3 b=normalize(c+vec3(0.,.4,0.)-vP);
  vec3 L=mix(uGround,uSky,n.y*.5+.5)*vAo+uKey*k*(190./(60.+d))*mix(vAo,1.,.3)+uGlow*max(dot(n,b)*.6+.4,0.)*vAo*(170./(60.+dot(c-vP,c-vP)));
  vec3 v=normalize(cameraPosition-vP); L+=uSky*pow(1.-max(dot(n,v),0.),3.)*.5*vAo;
  gl_FragColor=vec4(a*L,1.);
  float fd=smoothstep(fogNear,fogFar,distance(cameraPosition,vP)); gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,fd);
  #include <tonemapping_fragment>
  #include <encodings_fragment>
  #include <dithering_fragment>
}`;
const STAND_VERT=`
varying vec3 vN,vP,vTint; varying vec2 vUv; varying vec4 vC; varying float vAo,vFlag;
void main(){ vec4 p=vec4(position,1.); vec3 n=normal;
#ifdef USE_INSTANCING
  p=instanceMatrix*p; n=mat3(instanceMatrix)*n;
#endif
  p=modelMatrix*p; vN=normalize(mat3(modelMatrix)*n); vP=p.xyz; vTint=vec3(1.); vUv=vec2(0.); vC=vec4(0.); vFlag=0.; vAo=1.;
#ifdef SEAT
  vAo=mix(.25,1.,smoothstep(.05,.9,position.y))*(normal.z<-.5?.5:1.);
#endif
  gl_Position=projectionMatrix*viewMatrix*p; }`;
function standMaterial(col,def={}){ return new THREE.ShaderMaterial({defines:Object.assign({STAND:1,STAND_SIDE:'true'},def),uniforms:Object.assign({},CROWD.U,{uColor:{value:new THREE.Color(col).convertSRGBToLinear()}}),vertexShader:STAND_VERT,fragmentShader:CROWD_FRAG,side:THREE.DoubleSide}); }
function crowdMaterial(def){
  return new THREE.ShaderMaterial({defines:Object.assign({STAND_SIDE:'false'},def),uniforms:CROWD.U,vertexShader:CROWD_VERT,fragmentShader:CROWD_FRAG,side:THREE.DoubleSide});
}

// ---------- files ----------
function crowdClips(F){   // captured frames -> matrices relative to the pose the meshes are stored in
  const M=F.meta, rest=M.rest.map(r=>new THREE.Vector3(...r)), par=M.par, mid=rest[14].clone().add(rest[18]).multiplyScalar(.5), hl=M.hl, N=M.clips.reduce((a,c)=>Math.max(a,c[2]+c[3]),0), un=k=>{ const a=F.raw(k), n=a.length/N, o=new Int16Array(a.length); for(let c=0;c<n;c++){ let v=0; for(let f=0;f<N;f++){ v=(v+a[c*N+f])<<16>>16; o[f*n+c]=v; } } return o; };
  const q=un('q'), h=un('hip'), bq=F.raw('bq'), bp=F.raw('bp'), D=new Float32Array(N*22*12), Q=Array.from({length:22},()=>new THREE.Quaternion()), P=Array.from({length:22},()=>new THREE.Vector3()), IB=[], e=new THREE.Vector3(), r=new THREE.Quaternion();
  for(let j=0;j<22;j++) IB.push(new THREE.Quaternion(bq[j*4],bq[j*4+1],bq[j*4+2],bq[j*4+3]).normalize().invert());
  for(let f=0;f<N;f++) for(let j=0;j<22;j++){
    const o=(f*22+j)*4; Q[j].set(q[o],q[o+1],q[o+2],q[o+3]).normalize();
    if(j===0) P[0].copy(rest[0]).sub(mid).applyQuaternion(Q[0]).add(e.set(h[f*3],h[f*3+1],h[f*3+2]).multiplyScalar(hl/8000)); else P[j].copy(rest[j]).sub(rest[par[j]]).applyQuaternion(Q[par[j]]).add(P[par[j]]);
    r.copy(Q[j]).multiply(IB[j]); const x=r.x,y=r.y,z=r.z,w=r.w, bx=bp[j*3],by=bp[j*3+1],bz=bp[j*3+2], d=(f*22+j)*12;
    const m=[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w),2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w),2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)], t=[P[j].x,P[j].y,P[j].z];
    for(let i=0;i<3;i++){ D[d+i*4]=m[i*3]; D[d+i*4+1]=m[i*3+1]; D[d+i*4+2]=m[i*3+2]; D[d+i*4+3]=t[i]-m[i*3]*bx-m[i*3+1]*by-m[i*3+2]*bz; }
  }
  const T=new THREE.DataTexture(D,66,N,THREE.RGBAFormat,THREE.FloatType); T.needsUpdate=true; return T;
}
const CROWD_IN=['iPos','iClip','iCheer','iVar','iTint','iMisc','iLow'];
function crowdSet(F,who,lod,floor){
  const n=who+'_'+lod+'_', g=new THREE.InstancedBufferGeometry(), M=F.meta;
  g.setAttribute('position',new THREE.BufferAttribute(F.num(n+'p'),3)); g.setAttribute('aN',new THREE.BufferAttribute(F.raw(n+'n'),4,true)); g.setAttribute('aW',new THREE.BufferAttribute(F.raw(n+'w'),4,false)); if(F.has(n+'uv')) g.setAttribute('uv',new THREE.BufferAttribute(F.raw(n+'uv'),2,true)); if(F.has(n+'c')) g.setAttribute('aC',new THREE.BufferAttribute(F.raw(n+'c'),4,true));
  g.setIndex(new THREE.BufferAttribute(F.raw(n+'i'),1)); const cap=64, S={g,cap,n:0,who,lod,floor}; crowdRoom(S,cap); S.mesh=new THREE.Mesh(g,lod===2?CROWD.matFar:lod?CROWD.mat:CROWD.mat); S.mesh.frustumCulled=false; S.mesh.visible=false; if(lod<3&&!S.floor) S.mesh.layers.set(L_STANDS); CROWD.root.add(S.mesh); return S;
}
function crowdRoom(S,cap){
  const old=S.b; S.cap=cap; S.b=new THREE.InstancedInterleavedBuffer(new Float32Array(cap*28),28,1); S.b.setUsage(THREE.DynamicDrawUsage); if(old) S.b.array.set(old.array); CROWD_IN.forEach((a,i)=>S.g.setAttribute(a,new THREE.InterleavedBufferAttribute(S.b,4,i*4))); S.g._maxInstanceCount=undefined;
}
async function crowdLoad(){
  try{
    const F=await humGet('crowd'), map=humTex('crowd.jpg',{flip:false,linear:true,aniso:4}); await map.ready; const M=F.meta; CROWD.F=F;
    CROWD.U.map.value=map; CROWD.U.tBones.value=crowdClips(F); CROWD.U.uHead.value.fromArray(F.raw('bp'),15);
    for(const fl of [false,true]) for(const p of M.people) for(let l=0;l<3;l++) CROWD.sets.push(crowdSet(F,p[0],l,fl)); CROWD.C={}; for(const c of M.clips) CROWD.C[c[0]]=c; CROWD.kinds=[0,1,2,3].map(k=>M.clips.filter(c=>c[1]===k));
    crowdFill(); CROWD.ready=true;
  }catch(e){ CROWD.failed=true; console.warn('no spectators',e); }
}

// ---------- who sits where ----------
const FANS=['#6e1520','#65121c','#761a26','#5c1119','#6e1520','#7a2530','#1a1b1f','#202226','#26282d','#2b2d33','#33363d','#3c3f46','#1d2536','#26334c','#33455f','#4a4e56','#5d6067','#747679','#8d8c88','#a5a29b','#4b4034','#5a4c3d','#2c3a34'];   // the home shirt and everyday dark colours: loud ones would pull the eye away from the game
function crowdPerson(o){
  const F=CROWD.F.meta, r=Math.random, C=CROWD.kinds, pick=a=>a[(r()*a.length)|0], who=o.who??pick(F.people)[0], sit=o.clip?CROWD.C[o.clip]:pick(C[0]), clap=o.stay?sit:pick(C[1]), up=o.stay?sit:pick(C[2]), v=new Float32Array(28), c=new THREE.Color(o.tint||pick(FANS)).convertSRGBToLinear(), k=o.tint?1:.75+r()*.5;
  v.set([o.x,o.y,o.z,o.ry, sit[2],sit[3],clap[2],clap[3], up[2],up[3],o.stay?9:.1+r()*.5,o.stay?9:.5+r()*1.1, (o.scale||1)*(.95+r()*.09),o.mirror??(r()<.5?-1:1),r()*sit[3]*7,.85+r()*.3, c.r*k*1.35,c.g*k*1.35,c.b*k*1.35,o.y>.2?.34+r()*.42:.6+r()*.5, o.skin||.66+r()*.2,0,o.dim??1,o.head??(.55+r()*.45), 0,0,0,0]);
  if(o.low){ const d=new THREE.Color(o.low).convertSRGBToLinear(); v[24]=d.r*1.5; v[25]=d.g*1.5; v[26]=d.b*1.5; v[27]=1; }
  return {v,who,lod:-1,x:o.x,y:o.y+.7,z:o.z,near:o.near||1};
}
function crowdFill(){
  const seat=[], A=CROWD.all; A.length=0;
  bowlSeats((x,y,z,ry,r)=>{ const empty=Math.random()<.05+r*.006; seat.push([x,y,z,ry]); if(!empty) A.push(crowdPerson({x,y,z,ry:ry+(Math.random()-.5)*.22,dim:1-r*.035})); });
  crowdStaff(); crowdChairs(seat,'#2a1216',1,L_STANDS);
}
// substitutes and coaches on the far sideline, the scorer's table between them, photographers under the baskets
function crowdStaff(){
  const A=CROWD.all, r=Math.random, X=-BOWL.X+.35, near=1.6, add=o=>A.push(crowdPerson(Object.assign({near},o)));
  [[0,2.6],[1,18.4]].forEach(([t,z0])=>{ const T=TEAMS[t], S=[]; for(let i=0;i<8;i++){ const z=z0+.45+i*.86, staff=i===(t?0:7)||i===(t?1:6); S.push([X,0,z,Math.PI/2]);
      add(staff?{x:X,y:0,z,ry:Math.PI/2,who:i%2?3:9,tint:'#2a2c34'}:{x:X,y:0,z,ry:Math.PI/2+(r()-.5)*.2,who:[5,1,2,4,5,2][(i+t*2)%6],tint:i%3===1?'#b9bcc4':['#8e1f2b','#234f9e'][t],low:'#1d1f27',scale:1.1,head:.9}); }
    crowdChairs(S,T.dark,1.12); add({x:X+1.05,y:0,z:z0+(t?.6:6.6),ry:Math.PI/2+(t?-.2:.2),who:3,clip:'coach',stay:1,mirror:t?1:-1,head:1}); });
  const S=[]; for(let i=0;i<6;i++){ const z=11.2+i*1.12; S.push([X+.12,0,z,Math.PI/2]); add({x:X+.12,y:0,z,ry:Math.PI/2,who:[3,9,10,2,6,3][i],clip:['sit5','sit0','sit5','sit3','sit5','sit8'][i],stay:1,tint:['#2a2c34','#3a3d45','#24406e','#2a2c34','#1c1d21','#2a2c34'][i],mirror:i%2?1:-1}); } crowdChairs(S,'#17181d');
  const P=[]; for(const [x,end] of [[-6.3,0],[-4.6,0],[4.7,0],[6.3,0],[-5.2,1],[-6.6,1],[5.6,1]]){ const o=crowdPerson({x,y:-.02,z:end?29.5:-1.5,ry:Math.atan2(-x*.35,5)*(end?-1:1)+(end?Math.PI:0),who:[4,1,5,0,2,4,10][P.length],clip:'photo',stay:1,tint:['#1c1d21','#33363f','#24262d'][P.length%3],mirror:1,head:0,near}); A.push(o); P.push(o); } crowdCameras(P);
}
function crowdCameras(P){   // a camera body and a long lens that go with the head
  const M=CROWD.F, bq=M.raw('bq'), bp=M.raw('bp'), q=new THREE.Quaternion(bq[20],bq[21],bq[22],bq[23]).normalize(), body=new THREE.BoxGeometry(.15,.10,.07), top=new THREE.BoxGeometry(.06,.04,.06), lens=new THREE.CylinderGeometry(.045,.036,.20,14), hood=new THREE.CylinderGeometry(.058,.048,.07,14); body.translate(0,.085,.185); top.translate(0,.15,.185); lens.rotateX(Math.PI/2); lens.translate(0,.085,.31); hood.rotateX(Math.PI/2); hood.translate(0,.085,.44);
  const pos=[], nor=[], col=[], idx=[], v=new THREE.Vector3(); [[body,.13],[top,.13],[lens,.16],[hood,.10]].forEach(([g,c])=>{ const o=pos.length/3, p=g.attributes.position, n=g.attributes.normal; for(let i=0;i<p.count;i++){ v.fromBufferAttribute(p,i).applyQuaternion(q); pos.push(v.x+bp[15],v.y+bp[16],v.z+bp[17]); v.fromBufferAttribute(n,i).applyQuaternion(q); nor.push(v.x,v.y,v.z,1); col.push(c,c,c,1); } for(const i of g.index.array) idx.push(o+i); });
  const g=new THREE.InstancedBufferGeometry(), n=pos.length/3, w=new Uint8Array(n*4); for(let i=0;i<n;i++){ w[i*4]=w[i*4+1]=5; w[i*4+2]=255; } g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('aN',new THREE.Float32BufferAttribute(nor,4)); g.setAttribute('aC',new THREE.Float32BufferAttribute(col,4)); g.setAttribute('aW',new THREE.BufferAttribute(w,4,false)); g.setIndex(idx);
  const b=new THREE.InstancedInterleavedBuffer(new Float32Array(P.length*28),28,1); P.forEach((p,i)=>b.array.set(p.v,i*28)); CROWD_IN.forEach((a,i)=>g.setAttribute(a,new THREE.InterleavedBufferAttribute(b,4,i*4))); g.instanceCount=P.length;
  const m=new THREE.Mesh(g,crowdMaterial({VCOL:1})); m.frustumCulled=false; m.userData.person=true; CROWD.root.add(m);
  const st=new THREE.InstancedMesh(new THREE.BoxGeometry(.40,.36,.36),standMaterial('#24262e'),P.length), d=new THREE.Object3D(); P.forEach((p,i)=>{ d.position.set(p.x,.18,p.z); d.rotation.y=p.v[3]; d.updateMatrix(); st.setMatrixAt(i,d.matrix); }); st.userData.person=true; CROWD.root.add(st);
}
function crowdChairs(seats,color,k=1,layer=L_BOTH){
  // seat shell: a side profile drawn out over the width, on a dark foot
  const P=[[-.30,.88],[-.285,.62],[-.245,.44],[-.15,.385],[.05,.39],[.22,.405],[.24,.38],[.05,.355],[-.17,.35],[-.28,.42],[-.32,.62],[-.33,.88]], pos=[], nor=[], idx=[], W=.235, n=P.length;
  for(let i=0;i<n;i++){ const a=P[i], b=P[(i+1)%n], nz=-(b[1]-a[1]), ny=b[0]-a[0], l=Math.hypot(nz,ny), o=pos.length/3; pos.push(-W,a[1],a[0],W,a[1],a[0],W,b[1],b[0],-W,b[1],b[0]); for(let k=0;k<4;k++) nor.push(0,ny/l,nz/l); idx.push(o,o+1,o+2,o,o+2,o+3); }
  for(const s of [-1,1]){ const o=pos.length/3; for(const p of P){ pos.push(s*W,p[1],p[0]); nor.push(s,0,0); } for(let i=0;i<n/2-1;i++) idx.push(o+i,o+i+1,o+n-2-i,o+i,o+n-2-i,o+n-1-i); }
  const box=(w,h,d,x,y,z)=>{ const g=new THREE.BoxGeometry(w,h,d), o=pos.length/3; g.translate(x,y,z); pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); for(const i of g.index.array) idx.push(o+i); }; box(.05,.36,.2,0,.18,-.05); for(const s of [-1,1]) box(.035,.03,.30,s*.262,.60,-.10);
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3)); g.setIndex(idx);
  const m=new THREE.InstancedMesh(g,standMaterial(color,{SEAT:1}),seats.length), d=new THREE.Object3D();
  seats.forEach((s,i)=>{ d.position.set(s[0],s[1],s[2]); d.rotation.set(0,s[3],0); d.scale.setScalar(k); d.updateMatrix(); m.setMatrixAt(i,d.matrix); }); m.layers.set(layer); CROWD.root.add(m);
}

// ---------- every frame ----------
const _crowdF={m:null,f:null};
function crowdUpdate(dt,cam,ball,cheer,px){   // px: height of the picture in pixels
  if(!CROWD.ready||!CROWD.on) return; const U=CROWD.U; CROWD.t+=dt; CROWD.cheer+=clamp(cheer-CROWD.cheer,-dt*.9,dt*2.4); U.uTime.value=CROWD.t; U.uCheer.value=CROWD.cheer; U.uBall.value.copy(ball);
  if(!_crowdF.m){ _crowdF.m=new THREE.Matrix4(); _crowdF.f=new THREE.Frustum(); } cam.updateMatrixWorld(); _crowdF.m.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse); _crowdF.f.setFromProjectionMatrix(_crowdF.m);
  const pl=_crowdF.f.planes, e=cam.position, k=px*1.3/(2*Math.tan(cam.fov*Math.PI/360))*CROWD.bias, S=CROWD.sets; for(const s of S) s.n=0;
  for(const p of CROWD.all){
    let out=false; for(let i=0;i<6;i++){ const q=pl[i]; if(q.normal.x*p.x+q.normal.y*p.y+q.normal.z*p.z+q.constant<-1.0){ out=true; break; } } if(out) continue;
    const d=Math.hypot(p.x-e.x,p.y-e.y,p.z-e.z); if(d<1.6) continue; const h=k/d*p.near, a=p.lod===0?92:108, b=p.lod>=0&&p.lod<2?40:47; p.lod=h>a?0:h>b?1:2;
    const s=S[p.who*3+p.lod+(p.near>1?36:0)]; if(s.n>=s.cap) crowdRoom(s,s.cap*2); s.b.array.set(p.v,s.n*28); s.n++;
  }
  for(const s of S){ s.mesh.visible=s.n>0; s.g.instanceCount=s.n; if(s.n){ s.b.updateRange.offset=0; s.b.updateRange.count=s.n*28; s.b.needsUpdate=true; } }
}
function crowdShow(on){ CROWD.on=on; if(CROWD.root) CROWD.root.traverse(o=>{ if(o.userData.person) o.visible=on; }); for(const s of CROWD.sets) if(!on) s.mesh.visible=false; }
function crowdInit(scene){
  const V3=(x,y,z)=>new THREE.Vector3(x,y,z); CROWD.root=new THREE.Group(); scene.add(CROWD.root);
  CROWD.U={map:{value:null},tBones:{value:null},uTime:{value:0},uCheer:{value:0},uBall:{value:V3(0,1,14)},uHead:{value:V3(0,1.2,0)},uSky:{value:V3(.23,.25,.31)},uGround:{value:V3(.10,.075,.055)},uKey:{value:V3(.74,.67,.57)},uGlow:{value:V3(.30,.21,.13)},fogColor:{value:scene.fog.color},fogNear:{value:scene.fog.near},fogFar:{value:scene.fog.far}};
  bowlBuild(CROWD.root); CROWD.mat=crowdMaterial({}); CROWD.matFar=crowdMaterial({VCOL:1,COARSE:1}); crowdLoad();
}
