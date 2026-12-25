// The show in the hall: fire at the end lines, smoke, paper from the roof, and what the big screen and the bands of light say about the game.
// Nothing here changes the game. stageUpdate looks at the score, the clock and the possession once a picture and works out what has happened.
'use strict';
const STAGE={at:0,score:null,ev:null,card:null,cardN:0,word:-1,low:-99,won:false,intro:9,fallT:-99,clock:0,mesh:null,U:null};
const STAGE_JETS=[-8.3,-2.75,2.75], FIRE_N=44, SMOKE_N=10, PAPER_N=1500;   // where along an end line the fire comes from (none at the near corner: it would hide the court)

// ---------- fire, smoke and paper: one mesh, one draw call, and only while there is something to see ----------
function stageBuild(scene){
  const J=[]; for(const z of [-2.30,30.30]) for(const x of STAGE_JETS) J.push([x,z,z<14?0:1]); for(const z of [1.5,10.05,17.95,26.5]) J.push([-9.15,z,2]);   // between the benches and the table: only for the opening and a win, when nobody plays
  const n=J.length*(FIRE_N+SMOKE_N+1), A=new Float32Array((n+PAPER_N)*4), B=new Float32Array((n+PAPER_N)*4), R=Math.random; let k=0;
  // aA: place (x, z), kind (0 fire, 1 smoke, 2 glow on the floor, 3 paper), which end (2: the far side). aB: four numbers by chance
  const put=(x,z,kind,end)=>{ A.set([x,z,kind,end],k*4); B.set([R(),R(),R(),R()],k*4); k++; };
  J.forEach(([x,z,e])=>{ put(x,z,2,e); for(let i=0;i<SMOKE_N;i++) put(x,z,1,e); for(let i=0;i<FIRE_N;i++) put(x,z,0,e); });
  for(let i=0;i<PAPER_N;i++) put((R()-.5)*19,14+(R()-.5)*32,3,0);
  const g=new THREE.InstancedBufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3)); g.setIndex([0,1,2,0,2,3]); g.setAttribute('aA',new THREE.InstancedBufferAttribute(A,4)); g.setAttribute('aB',new THREE.InstancedBufferAttribute(B,4)); g.instanceCount=n;
  const U=STAGE.U={uFire:{value:new THREE.Vector4(99,99,.9,3.2)},uMid:{value:99},uPaper:{value:99}};   // uFire: seconds since each end was lit, how long it burns, how high
  const m=new THREE.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,toneMapped:false,side:THREE.DoubleSide,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,
    vertexShader:`attribute vec4 aA,aB; uniform vec4 uFire; uniform float uPaper,uMid; varying vec2 vQ; varying vec4 vC; varying float vK;
    void main(){ vec2 c=position.xy; vQ=c; vK=aA.z; vC=vec4(0.); gl_Position=vec4(2.,2.,2.,1.); vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]), P; float T=aA.w<.5?uFire.x:aA.w<1.5?uFire.y:uMid, D=uFire.z, H=uFire.w;
      if(aA.z<.5){   // fire: each flame is born, shoots up and goes out, again and again while the jet is open
        float life=.42+.22*aB.y, q=T/life+aB.x, a=fract(q), born=T-a*life; if(born<0.||born>D||T>D+life) return; float s=fract(sin(floor(q)*17.3+aB.z*91.)*4375.5), h=H*(.72+.45*s)*smoothstep(-.05,.10,born)*smoothstep(D,D*.75,born);
        float y=h*(1.-pow(1.-a,1.7)), w=mix(.13,.36,a)*(1.-.55*a*a)*(H*.33); P=vec3(aA.x+(s-.5)*.55*a*a*H*.4+sin(a*7.+aB.w*6.)*.05,.12+y,aA.y+(aB.w-.5)*.35*a); vec3 col=mix(vec3(1.,.90,.55),mix(vec3(1.,.48,.08),vec3(.75,.12,.02),smoothstep(.45,1.,a)),smoothstep(.02,.40,a));
        P+=R*c.x*w+vec3(0.,1.,0.)*c.y*w*1.75; vC=vec4(col*(1.-a)*.75,.10*(1.-a)); }
      else if(aA.z<1.5){   // smoke: hangs over the place for a moment
        float b=aB.x*D+.12, a=(T-b)/(1.5+aB.y); if(a<0.||a>1.) return; float w=mix(.25,1.0,sqrt(a)); P=vec3(aA.x+(aB.z-.5)*1.3*a,.8+H*.55*sqrt(a)+aB.w*.7,aA.y+(aB.w-.5)*.9*a)+R*c.x*w+vec3(0.,1.,0.)*c.y*w; float o=.16*smoothstep(0.,.15,a)*(1.-a); vC=vec4(vec3(.36,.35,.36)*o,o); }
      else if(aA.z<2.5){ float o=smoothstep(0.,.06,T)*smoothstep(D+.35,D*.7,T); if(o<=0.) return; o*=.85+.15*sin(T*61.); P=vec3(aA.x+c.x*3.4,.03,aA.y+c.y*3.4); vC=vec4(vec3(1.,.42,.10)*.55*o,0.); }
      else {   // paper: thrown out under the roof, tumbles down. Right in front of a lens it gets small: one scrap hid the man of the match
        float t=uPaper-aB.x*1.1, v=2.1+aB.y*1.3, y=11.5-v*t-1.2*(1.-exp(-t*3.)); if(t<0.||y<.02&&uPaper>9.) return; y=max(y,.02+aB.z*.02); float fly=step(.05,y), ph=aB.z*40.+t*(3.+5.*aB.w)*fly; vec3 u=normalize(vec3(cos(ph*.7+aB.w*9.),.25*fly,sin(ph*.7+aB.w*9.))), w=normalize(cross(u,mix(vec3(0.,1.,0.),vec3(sin(ph),cos(ph),.3),fly)));
        P=vec3(aA.x+sin(t*1.3+aB.z*20.)*.55,y,aA.y+cos(t*1.1+aB.w*20.)*.55); P+=(u*c.x*.052+w*c.y*(aB.w>.88?.30:.092))*smoothstep(1.,3.,distance(P,cameraPosition)); float f=.62+.38*abs(cos(ph)); vec3 col=aB.y<.40?vec3(.88,.07,.12):aB.y<.72?vec3(1.,.72,.22):vec3(.96); float o=smoothstep(10.5,9.,uPaper); vC=vec4(col*f*o,o); }
      gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); }`,
    fragmentShader:`varying vec2 vQ; varying vec4 vC; varying float vK; void main(){ float a=1.; if(vK<2.5){ float d=dot(vQ,vQ); if(d>1.) discard; a=(1.-d); a*=a; } gl_FragColor=vC*a; }`});
  const o=STAGE.mesh=new THREE.Mesh(g,m); o.name='stage'; o.frustumCulled=false; o.renderOrder=6; o.visible=false; o.layers.set(L_MAIN); STAGE.few=n; STAGE.live=0; scene.add(o); clipInit();
}
function stageFire(end,D=.8,H=3.0){ const F=STAGE.U&&STAGE.U.uFire.value; if(!F) return; if(end!==1) F.x=0; if(end!==0) F.y=0; if(end===2) STAGE.U.uMid.value=0; F.z=D; F.w=H; }

// ---------- what the bands of light say: ten lines of words in one picture ----------
const WORD_ROWS=['DE-FENSE','SLAM DUNK','三分命中','LET\'S GO BLAZE','LAST MINUTE','TIMEOUT','FREE THROW','BLAZE WIN','END OF QUARTER','HALFTIME'], WORD_HAN=['防守','暴扣','THREE','加油 赤焰','最后一分钟','暂停','罚球','赤焰 获胜','本节结束','中场休息'];
const WORD_U={uWord:{value:new THREE.Vector3(0,0,1)},tWord:{value:null}};
function wordArt(){
  const W=1024, H=640, c=document.createElement('canvas'); c.width=W; c.height=H; const g=c.getContext('2d'); g.fillStyle='#000'; g.fillRect(0,0,W,H);
  for(let i=0;i<10;i++){ const y=i*64, han=/[^\x00-\x7f]/; flameSign(g,38,y+32,46,'#fff','#999','#222'); fitText(g,WORD_ROWS[i],88,y+13,500,38,{han:han.test(WORD_ROWS[i]),slant:.16,wide:1.5}); g.fillStyle='#fff'; for(let j=0;j<3;j++){ g.beginPath(); g.moveTo(622+j*22,y+12); g.lineTo(632+j*22,y+12); g.lineTo(648+j*22,y+32); g.lineTo(632+j*22,y+52); g.lineTo(622+j*22,y+52); g.lineTo(638+j*22,y+32); g.fill(); } fitText(g,WORD_HAN[i],716,y+13,280,38,{han:han.test(WORD_HAN[i]),wide:1.4}); }
  return c;
}
function wordTex(){ if(!WORD_U.tWord.value){ const t=WORD_U.tWord.value=new THREE.CanvasTexture(wordArt()); t.wrapS=THREE.RepeatWrapping; t.anisotropy=8; WORDS.push(()=>{ t.image=wordArt(); t.needsUpdate=true; }); } return WORD_U.tWord; }

// ---------- what has happened ----------
function stageUpdate(){
  const S=STAGE, t=performance.now()/1000, d=clamp(t-(S.at||t),0,.1), on=game.mode==='game'; S.at=t; S.clock+=d; clipUpdate(d);
  if(S.U){ const F=S.U.uFire.value, P=S.U.uPaper; F.x=Math.min(99,F.x+d); F.y=Math.min(99,F.y+d); S.U.uMid.value=Math.min(99,S.U.uMid.value+d); P.value=Math.min(99,P.value+d); const paper=P.value<10.6; S.mesh.visible=paper||Math.min(F.x,F.y)<F.z+3; S.mesh.geometry.instanceCount=S.few+(paper?Math.round(PAPER_N*(GFX.tier>3?.45:1)):0); }
  if(!on){ if(game.mode!=='ended'){ S.score=null; S.won=false; S.card=null; } S.word=game.mode==='ended'&&S.won?7:-1; return; }
  // the lamps come back at the end of the opening
  if(INTRO.run&&INTRO.t<INTRO.T){ if(S.intro<INTRO.rows&&INTRO.t>=INTRO.rows) stageFire(2,1.15,3.6); S.intro=INTRO.t; } else S.intro=9;
  const s=game.score, was=S.score; if(!was||s[0]<was[0]||s[1]<was[1]){ S.score=[...s]; clipDrop(); S.ev=null; S.card=null; S.won=false; if(S.U){ S.U.uPaper.value=99; S.U.uFire.value.x=S.U.uFire.value.y=S.U.uMid.value=99; } return; }
  for(const p of game.teams[1]) if(p.fall>0) S.fallT=game.time;   // somebody of the other side has just been sent to the floor
  for(const T of [0,1]) if(s[T]>was[T]){ const n=s[T]-was[T], p=game.ball.shooter; was[T]=s[T]; if(!p||p.team!==T) continue; const slam=n>1&&(p.state==='dunk'||p.hang>0), three=n===3||n>1&&game.ball.three, end=game.flip?1:0;
    S.card={p,n,slam,three,T,at:S.clock,pts:p.stats.pts}; S.cardN++; if(T===0&&n>1){ S.ev={row:slam?1:three?2:3,at:S.clock}; if(slam||game.time-S.fallT<4) stageFire(end,.75,slam?3.2:2.6); } }
  if(S.card&&S.clock-S.card.at>4.5){ S.card=null; S.cardN++; } if(S.ev&&S.clock-S.ev.at>2.6) S.ev=null;
  if(game.over&&!S.won&&s[0]>s[1]){ S.won=true; stageFire(2,1.6,3.8); if(S.U) S.U.uPaper.value=0; }
  const b=game.ball, live=!(game.dead>0)&&!game.ft&&!game.jb&&!game.inb, last=game.full&&game.quarter>=4&&game.gameClock<=60&&game.gameClock>0;
  S.word=S.won?7:S.ev?S.ev.row:game.qBreak?(game.quarter===3?9:8):SHOW_AT.to>0?5:game.ft?6:game.chant&&game.chant.kind==='defense'||live&&game.off===1&&!game.needClear&&game.shotClock<=11&&b.holder?0:game.chant&&game.chant.kind==='letsgo'?3:last?4:-1;
}

// ---------- the replay on the big screen ----------
// While a replay runs, nine small pictures a second are put aside on the graphics chip, never read back. Afterwards the big screen shows them again: for a few seconds, and through every break.
const CLIP={N:40,cols:4,w:256,h:128,fps:9,n:0,at:-1,takes:null,rt:null,left:0,t:0,on:false,who:null,U:{tClip:{value:null},uClip:{value:new THREE.Vector4(0,0,0,1)}}};   // uClip: column, row, how much of the screen is covered, how much of the height is used
function clipDrop(){ const C=CLIP; C.n=0; C.left=0; C.on=false; C.who=null; C.U.uClip.value.z=0; }
function clipInit(){
  const P=GFX.post; if(!P||P.clip) return; const fin=P.finish; P.clip=true; P.finish=rn=>{ fin(rn); if(RP.on===2) clipGrab(rn); }; renderer.domElement.addEventListener('webglcontextrestored',clipDrop);
}
function clipGrab(rn){
  const C=CLIP, src=LOOK.post&&LOOK.post.main; if(!src||!RP.takes.length) return; if(C.takes!==RP.takes){ clipDrop(); C.takes=RP.takes; C.at=-1; C.who=RP.E&&RP.E.who; } if(C.n>=C.N||C.at>=0&&RP.clock-C.at<1/C.fps) return; C.at=RP.clock;
  if(!C.rt){ C.rt=new THREE.WebGLRenderTarget(C.cols*C.w,C.N/C.cols*C.h,{minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,format:THREE.RGBAFormat,type:THREE.UnsignedShort5551Type,depthBuffer:false,stencilBuffer:false}); C.rt.texture.generateMipmaps=false; C.rt.scissorTest=true; C.U.tClip.value=C.rt.texture; }
  const x=C.n%C.cols*C.w, y=Math.floor(C.n/C.cols)*C.h; C.rt.viewport.set(x,y,C.w,C.h); C.rt.scissor.set(x,y,C.w,C.h); gfxQuad(rn,src.texture,C.rt,.5/C.w,.5/C.h,14); rn.setRenderTarget(null); C.n++; C.left=6.5; C.U.uClip.value.w=Math.min(1,src.width/src.height/2.41);
}
function clipUpdate(d){   // from stageUpdate
  const C=CLIP, v=C.U.uClip.value, on=C.n>12&&RP.on===0&&(game.mode==='game'||game.mode==='ended')&&(C.left>0||game.qBreak||game.over); if(RP.on===0) C.left=Math.max(0,C.left-d);
  if(on&&!C.on) C.t=0; C.on=on; v.z=clamp(v.z+(on?d*3:-d*4),0,1); if(!on) return; C.t+=d; const i=Math.floor(C.t*C.fps)%(C.n+6), k=Math.min(i,C.n-1); v.x=k%C.cols; v.y=Math.floor(k/C.cols);   // the last picture stands for a moment before it starts again
}
function clipMat(m){   // the picture lies over the upper part of what is painted
  m.onBeforeCompile=s=>{ s.uniforms.tClip=CLIP.U.tClip; s.uniforms.uClip=CLIP.U.uClip; s.fragmentShader='uniform sampler2D tClip; uniform vec4 uClip;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
  if(vUv.y>.17&&vUv.x<uClip.z){ vec2 q=vec2(vUv.x,.5+((vUv.y-.17)/.83-.5)*uClip.w); vec3 c=texture2D(tClip,(clamp(q,.01,.99)+uClip.xy)*vec2(${1/CLIP.cols},${CLIP.cols/CLIP.N})).rgb; diffuseColor.rgb=c*c*1.15+vec3(1.,.72,.3)*smoothstep(.03,.0,uClip.z-vUv.x)*step(uClip.z,.995); }`); }; m.customProgramCacheKey=()=>'clip'; return m;
}
function clipStrip(g,W,H){   // below it: what it is, who, and the score
  const y=Math.round(H*.83); g.fillStyle='#0b0c12'; g.fillRect(0,y,W,H-y); g.fillStyle='#a01a2b'; g.fillRect(0,y,196,H-y); g.fillStyle='#e8b54a'; g.fillRect(0,y,W,3); fitText(g,'精彩回放',20,y+16,156,36,{han:1}); if(CLIP.who) fitText(g,CLIP.who.name,216,y+16,240,36,{han:1,left:1}); fitText(g,TEAMS[0].name,478,y+18,66,32,{han:1,col:'#ff8a8f'}); fitText(g,game.score.join(' : '),552,y+16,130,36,{wide:1.2}); fitText(g,TEAMS[1].name,690,y+18,66,32,{han:1,col:'#8db8ff'}); CUBE.t.needsUpdate=true;
}

// ---------- the big screen after a basket ----------
function stageCard(g,W,H){
  const C=STAGE.card, p=C.p, T=TEAMS[C.T], red=C.T===0, q=g.createLinearGradient(0,0,W,H); q.addColorStop(0,red?'#c01f33':'#2362cf'); q.addColorStop(.55,red?'#6d0f1d':'#0f3478'); q.addColorStop(1,'#0a0b10'); g.fillStyle=q; g.fillRect(0,0,W,H);
  g.fillStyle='rgba(255,255,255,.055)'; for(let i=0;i<9;i++){ g.beginPath(); g.moveTo(i*110,0); g.lineTo(i*110+44,0); g.lineTo(i*110-90,H); g.lineTo(i*110-134,H); g.fill(); } g.save(); g.globalAlpha=.20; (red?flameSign:wolfSign)(g,W-120,H*.45,300); g.restore();
  fitText(g,String(p.num??''),26,60,230,250,{slant:.10,wide:1.15,col:'#fff',line:'#e8b54a',lw:5}); fitText(g,C.slam?'SLAM DUNK':C.three?'THREE POINTER':C.n===1?'FREE THROW':'BUCKET',290,40,420,44,{slant:.16,wide:1.5,col:'#ffcf63'});
  fitText(g,p.name,290,108,430,112,{han:1,left:1,wide:1.1}); g.fillStyle='#e8b54a'; g.fillRect(290,238,440,5); fitText(g,String(C.pts),290,264,120,84,{left:1,wide:1.2}); fitText(g,'分',424,286,56,56,{han:1,col:'#f2e6cf'}); fitText(g,game.score.join(' : '),540,268,196,72,{wide:1.2,col:'#ffffff'});
  g.fillStyle='rgba(0,0,0,.14)'; for(let y=0;y<H;y+=4) g.fillRect(0,y,W,1); CUBE.t.needsUpdate=true;
}
