// The show in the hall: fire at the end lines, smoke, paper from the roof, and what the big screen and the bands of light say about the game.
// Nothing here changes the game. stageUpdate looks at the score, the clock and the possession once a picture and works out what has happened.
'use strict';
const STAGE={at:0,score:null,ev:null,card:null,cardN:0,word:-1,low:-99,won:false,intro:9,fallT:-99,clock:0,mesh:null,U:null,seen:new WeakMap()};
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

// ---------- what the bands of light say: thirteen lines of words in one picture ----------
const WORD_ROWS=['DE-FENSE','SLAM DUNK','三分命中','LET\'S GO BLAZE','LAST MINUTE','TIMEOUT','FREE THROW','BLAZE WIN','END OF QUARTER','HALFTIME','MAKE NOISE','BLOCKED','STEAL'], WORD_HAN=['防守','暴扣','THREE','加油 赤焰','最后一分钟','暂停','罚球','赤焰 获胜','本节结束','中场休息','全场呐喊','大帽','抢断'];
const WORD_U={uWord:{value:new THREE.Vector3(0,0,1)},tWord:{value:null}}, WORD_BY={now:[],c:null,t:null};
function wordRow(g,i,y,p){   // red: the flame and the letters; blue: the arrows between them; green: a soft cloud round the letters, where the boards keep their moving lights down. p: a man who is named in the second half
  const han=t=>/[^\x00-\x7f]/.test(t), H=t=>({han:han(t),wide:1.4,col:'#f00'}), A=WORD_ROWS[i], B=p?p.name:WORD_HAN[i], k=han(B)?[10,44]:[13,38]; g.globalCompositeOperation='source-over'; g.fillStyle='#000'; g.fillRect(0,y,1024,64);
  const a=fitText(g,A,88,y+13,500,38,{han:han(A),slant:.16,wide:1.5,col:'#f00'}), n=p?fitText(g,String(p.num),726,y+12,72,40,{wide:1.25,left:1,col:'#f00'})+12:0, h=n+fitText(g,B,(p?726:712)+n,y+k[0],(p?270:284)-n,k[1],{...H(B),left:p?1:0}), x0=p?726:854-h/2; flameSign(g,38,y+32,46,'#f00','#900','#200');
  g.fillStyle='#00f'; for(let j=0;j<3;j++){ g.beginPath(); g.moveTo(622+j*22,y+12); g.lineTo(632+j*22,y+12); g.lineTo(648+j*22,y+32); g.lineTo(632+j*22,y+52); g.lineTo(622+j*22,y+52); g.lineTo(638+j*22,y+32); g.fill(); }
  g.globalCompositeOperation='lighter'; for(const [x,w] of [[16,44],[338-a/2,a],[620,74],[x0,h]]){ const e=30, l=w+2*e, r=g.createLinearGradient(x-e,0,x+w+e,0); r.addColorStop(0,'rgba(0,255,0,0)'); r.addColorStop(e/l,'rgba(0,255,0,.9)'); r.addColorStop(1-e/l,'rgba(0,255,0,.9)'); r.addColorStop(1,'rgba(0,255,0,0)'); g.fillStyle=r; g.save(); g.transform(1,0,-.6,1,.6*(y+32),0); g.fillRect(x-e,y,l,64); g.restore(); } g.globalCompositeOperation='source-over';
}
const wordCanvas=n=>{ const c=document.createElement('canvas'); c.width=1024; c.height=64*n; return [c,c.getContext('2d')]; };
function wordArt(){ const [c,g]=wordCanvas(WORD_ROWS.length); WORD_ROWS.forEach((t,i)=>wordRow(g,i,i*64)); WORD_BY.now.length=0; return c; }
function wordTex(){ if(!WORD_U.tWord.value){ const t=WORD_U.tWord.value=new THREE.CanvasTexture(wordArt()); t.wrapS=THREE.RepeatWrapping; t.anisotropy=8; WORDS.push(()=>{ t.image=wordArt(); t.needsUpdate=true; }); } return WORD_U.tWord; }
function wordName(i,p){   // the boards name the man: his number and his name take the second half of a line. Only this one line goes to the graphics chip
  const X=WORD_BY, T=WORD_U.tWord.value, key=p.num+p.name; if(!T||X.now[i]===key||T.version!==renderer.properties.get(T).__version) return; X.now[i]=key; if(!X.c){ X.c=wordCanvas(1); X.t=new THREE.CanvasTexture(X.c[0]); } wordRow(X.c[1],i,0,p); renderer.copyTextureToTexture(new THREE.Vector2(0,64*(WORD_ROWS.length-1-i)),X.t,T);
}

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
    S.card={p,n,slam,three,T,at:S.clock,pts:p.stats.pts}; S.cardN++; if(T===0&&n>1){ S.ev={row:slam?1:three?2:3,at:S.clock}; if(slam||three) wordName(S.ev.row,p); if(slam||game.time-S.fallT<4) stageFire(end,.75,slam?3.2:2.6); } }
  if(S.card&&S.clock-S.card.at>4.5){ S.card=null; S.cardN++; } if(S.ev&&S.clock-S.ev.at>2.6) S.ev=null;
  for(const p of game.teams[0]){ const q=p.stats, w=S.seen.get(p); if(!w){ S.seen.set(p,[q.blk,q.stl]); continue; } const row=q.blk>w[0]?11:q.stl>w[1]?12:0; w[0]=q.blk; w[1]=q.stl; if(row&&(!S.ev||S.clock-S.ev.at>1)){ S.ev={row,at:S.clock-(row===12?.8:.3)}; wordName(row,p); } }   // a block or a steal of the home side
  if(game.ft&&game.ft.o.team===0) wordName(6,game.ft.o);
  if(game.over&&!S.won&&s[0]>s[1]){ S.won=true; stageFire(2,1.6,3.8); if(S.U) S.U.uPaper.value=0; }
  const b=game.ball, live=!(game.dead>0)&&!game.ft&&!game.jb&&!game.inb, last=game.full&&game.quarter>=4&&game.gameClock<=60&&game.gameClock>0;
  S.word=S.won?7:INTRO.run&&INTRO.t<INTRO.mid-.2?3:S.ev?S.ev.row:game.qBreak?(game.quarter===3?9:8):SHOW_AT.to>0?5:game.ft?(game.ft.o.team===1?10:6):game.chant&&game.chant.kind==='defense'||live&&game.off===1&&!game.needClear&&game.shotClock<=11&&b.holder?0:game.chant&&game.chant.kind==='letsgo'?3:last?4:-1;
}

// ---------- the replay on the big screen ----------
// While a replay runs, nine small pictures a second are put aside on the graphics chip, never read back. Afterwards the big screen shows them again: for a few seconds, and through every break.
const CLIP={N:40,cols:4,w:256,h:128,fps:9,n:0,at:-1,takes:null,rt:null,left:0,t:0,on:false,who:null,U:{tClip:{value:null},uClip:{value:new THREE.Vector4(0,0,0,1)}}};   // uClip: column, row, how much of the screen is covered, how much of the height is used
function clipDrop(){ const C=CLIP; WORD_BY.now.length=0; C.n=0; C.left=0; C.on=false; C.who=null; C.U.uClip.value.z=0; }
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

// ---------- the lamps on the wrists ----------
// Everybody in the stands wears a band with a lamp, as in the big halls: some eight thousand of them, one at every seat, are together one screen round the whole house, 160 m long and 32 rows high. What it shows
// is painted by one small program into a picture of 320 x 32 dots, every lamp looks up its own dot (pixAt in arena.js), and so do the people around it, who are lit by it. Only in a show: before the game and in
// the menu, in the breaks, for a win, and for two seconds when the home side scores. The rest of the time nothing is drawn and nothing is painted.
const PIX={W:320,H:32,rt:null,scene:null,cam:null,quad:null,dots:null,t:0,M:{fire:0,ice:0,run:0,beat:0,gold:0,split:0,red:0,blue:0},hit:{t:9,end:0,k:0,ev:null},
  U:{tPix:{value:null},uPix:{value:0},uGlow:{value:0},uTall:{value:540}},
  P:{uT:{value:0},uA:{value:new THREE.Vector4()},uB:{value:new THREE.Vector4()},uC:{value:new THREE.Vector2()},uD:{value:new THREE.Vector4(1,1,0,36)}}};   // uA: fire, ice, fronts of light that run along the hall, blocks that change on the beat; uB: a basket: seconds since, the middle of its end (m), strength; gold that twinkles; uC: which beat it is (0 or 1), and how fresh it is; uD: strength of the home half and of the other one, 1 where each half has its own colour, how fast the fronts run (m/s)
const PIX_PAINT=`varying vec2 vUv; uniform float uT; uniform vec4 uA,uB,uD; uniform vec2 uC;
float hs(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
float ns(vec2 p,float n){ vec2 i=floor(p), f=fract(p); f*=f*(3.-2.*f); vec2 a=vec2(mod(i.x,n),i.y), b=vec2(mod(i.x+1.,n),i.y); return mix(mix(hs(a),hs(b),f.x),mix(hs(a+vec2(0.,1.)),hs(b+vec2(0.,1.)),f.x),f.y); }   // n: after how many cells it closes round the hall
vec3 hot(float f){ return f<.32?mix(vec3(0.),vec3(.70,.0,.03),f/.32):f<.62?mix(vec3(.70,.0,.03),vec3(1.,.13,.04),(f-.32)/.30):f<.88?mix(vec3(1.,.13,.04),vec3(1.,.44,.06),(f-.62)/.26):mix(vec3(1.,.44,.06),vec3(1.,.80,.42),(f-.88)/.12); }
vec3 cold(float f){ return f<.40?mix(vec3(0.),vec3(.0,.06,.62),f/.40):f<.78?mix(vec3(.0,.06,.62),vec3(.02,.42,1.),(f-.40)/.38):mix(vec3(.02,.42,1.),vec3(.72,.96,1.),(f-.78)/.22); }
float tick(float u,float r,float n){ float t=floor(mod(uT*n,64.)); return hs(vec2(floor(u*2.)+t*3.,r+t*7.)); }   // a new number for every lamp, n times a second
void main(){
  float u=vUv.x*160., r=floor(vUv.y*32.), h=r/31., e=abs(u-56.); e=min(e,160.-e); float away=smoothstep(38.8,41.2,e)*uD.z, side=mix(uD.x,uD.y,away); vec3 c=vec3(0.);   // away: 1 in the half of the guests
  if(uA.x>.003){ float n=.62*ns(vec2(u*.25,r*.20-uT*2.3),40.)+.38*ns(vec2(u*.55,r*.42-uT*3.9),88.), y=.52+.75*ns(vec2(u*.10,uT*.9),16.); c+=hot(clamp((y-h)*.75+(n-.5)*1.45+.16,.16,1.))*uA.x*(1.-away); }   // tongues of flame from the court up to the roof
  if(uA.y>.003){ float a=u*.2356, w=sin(a-uT*2.6+.9*sin(r*.33+uT*.7))*.5+.5, q=sin(a*2.-r*.55+uT*3.1)*.5+.5, l=w*w*.75+q*q*q*.45; c+=(cold(.22+.66*l)+vec3(.8)*step(.984,tick(u,r,7.)))*uA.y*mix(1.,away,uD.z); }   // cold waves that cross each other
  if(uA.z>.003){ float m=mix(80.-e,away>.5?80.-e:e,uD.z)+r*.55, x=fract((uT*uD.w-m)/30.), k=exp(-x*2.7)+smoothstep(.96,1.,x); c=mix(c,mix(hot(.20+.80*k),cold(.24+.76*k),away),uA.z); }   // fronts of light with long tails run along the hall, from the far end towards the camera of the opening; where each half has its colour, from either end to the middle
  if(uA.w>.003){ float i=floor(u*.25)+(r<12.?floor(r/6.):r<22.?3.:4.), on=abs(mod(i,2.)-uC.x); c=mix(c,mix(hot(.30+on*(.40+.30*uC.y)),cold(.34+on*(.36+.30*uC.y)),away),uA.w); }   // a chessboard, four metres to a field, that turns over on every beat
  c*=side;
  if(uB.z>.003){ float d=abs(u-uB.y); d=min(d,160.-d)+r*.7; float q=d-uB.x*40.+3., f=exp(-q*q*.045), b=smoothstep(-44.,-1.,q)*step(q,0.); vec3 k=hot(b*.92)*b+vec3(1.,.90,.66)*f; k+=vec3(1.,.78,.36)*step(.90,tick(u,r,9.))*b; c=mix(c,k,min(1.,uB.z)*max(f,b*.9)); }   // a ring of light runs through the whole house from where the ball went in
  if(uB.w>.003){ float a=hs(vec2(floor(u*2.),r)), t=uT*(1.1+a)+a*31., k=hs(vec2(a*91.,floor(t))), g=fract(t); c+=mix(vec3(1.,.66,.18),vec3(1.,.95,.84),k*k)*step(.70,k)*smoothstep(0.,.12,g)*(1.-g)*uB.w; }
  gl_FragColor=vec4(min(c,1.),1.);
}`;
function pixBuild(rn){   // from fanMake (arena.js), and again when the graphics chip has lost its memory
  const X=PIX, L=[], R=Math.random, add=(x,y,z,ry)=>{ const o=.30+.10*R(); L.push([R(),x+Math.sin(ry)*o,y+1.05+.22*R(),z+Math.cos(ry)*o,...pixAt(x,y,z),.72+.28*R()]); }; bowlSeats((x,y,z,ry,r)=>{ if(r) add(x,y,z,ry); }); for(const T of TIERS) tierSeats(T,add); L.sort((a,b)=>a[0]-b[0]); X.n=L.length;   // in no order: a slow device draws the first half of them
  if(X.rt) X.rt.dispose(); X.rt=new THREE.WebGLRenderTarget(X.W,X.H,{minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,wrapS:THREE.RepeatWrapping,format:THREE.RGBAFormat,depthBuffer:false,stencilBuffer:false}); X.rt.texture.generateMipmaps=false; X.U.tPix.value=X.rt.texture;
  if(!X.scene){ X.scene=new THREE.Scene(); X.cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1); X.quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({uniforms:X.P,vertexShader:'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',fragmentShader:PIX_PAINT,depthTest:false,depthWrite:false,toneMapped:false})); X.quad.frustumCulled=false; X.scene.add(X.quad); }
  { const old=rn.getRenderTarget(); rn.setRenderTarget(X.rt); rn.render(X.scene,X.cam); rn.setRenderTarget(old); }   // once now, black: its program is made while everything loads, not with the first basket
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(L.flatMap(l=>l.slice(1,4)),3)); g.setAttribute('aQ',new THREE.Float32BufferAttribute(L.flatMap(l=>l.slice(4)),3));   // aQ: his dot, how bright his lamp is
  const m=new THREE.ShaderMaterial({uniforms:X.U,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false,
    vertexShader:`attribute vec3 aQ; uniform sampler2D tPix; uniform float uPix,uTall; varying vec3 vC; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); vC=texture2D(tPix,aQ.xy).rgb*(aQ.z*min(uPix,1.)*smoothstep(6.,13.,-p.z)); gl_Position=max(vC.r,max(vC.g,vC.b))>.02?projectionMatrix*p:vec4(2.,2.,2.,1.); gl_PointSize=clamp((.30+.18*max(vC.r,max(vC.g,vC.b)))*projectionMatrix[1][1]*uTall*.5/max(-p.z,.1),2.,26.); }`,
    fragmentShader:'varying vec3 vC; void main(){ float d=length(gl_PointCoord-.5)*2., a=max(0.,1.-d); gl_FragColor=vec4(vC*(a*a*.85+smoothstep(.50,.15,d)*.55)+max(vC.r,max(vC.g,vC.b))*vec3(.30)*smoothstep(.34,.05,d),1.); }'});
  const o=X.dots=new THREE.Points(g,m); o.name='pix'; o.frustumCulled=false; o.renderOrder=3; o.layers.set(L_STANDS); o.visible=false; CROWD.root.add(o); FANS.mesh.push(o);
}
function pixUpdate(d){   // from showUpdate, once a picture: what is on, and the picture for it
  const X=PIX, M=X.M, P=X.P, B=X.hit, u=INTRO.t; if(!X.dots) return; if(game.paused) d=0; X.t=(X.t+d)%251.327; let v=0;   /* forty turns: the waves close */ const st=(a,b)=>smooth(clamp((v-a)/(b-a),0,1));
  const G={fire:0,ice:0,run:0,beat:0,gold:0,split:0,red:1,blue:1}; let pix=0, glow=0, fast=3, run=36; P.uB.value.z=0;
  if(game.mode==='menu'){ if(COVER.wait){ v=COVER.w; pix=glow=st(.3,1.8); Object.assign(G,{fire:1,ice:1,run:.7,split:1}); run=9; } else if(COVER.on){ v=COVER.t; pix=.9*st(.4,2); glow=1.1*st(.4,2); Object.assign(G,{fire:1,ice:1,split:1}); } }
  else if(INTRO.run&&u<INTRO.T&&game.mode==='game'){ const m=u-INTRO.mid; v=u; pix=glow=st(.12,.45)*(1-st(INTRO.rows+.5,INTRO.T-.3)); fast=9; Object.assign(G,{fire:1,ice:1,split:m>-.55?1:0,run:m<-.45?1:0,gold:u>INTRO.rows-.1?1:0,red:m<-.55?1:m<.1?.5:1,blue:m<-.55?1:m<.95?.4:1}); }
  else if(BREAK.on){ v=BREAK.t; pix=glow=st(.2,.7)*(BREAK.back>0?1-smooth(clamp(BREAK.back/.9,0,1)):1); Object.assign(G,{fire:1,ice:1,split:BREAK.k===2?1:0,run:X.t%6<3?1:0},BREAK.k===3?{gold:1}:CUT.on&&CUT.S&&CUT.S.dance!==undefined?{beat:1}:{}); }
  else {   // the home side scores
    const S=STAGE.ev; if(S&&S!==B.ev&&RP.on===0){ B.ev=S; B.t=0; B.end=game.flip?1:0; B.k=S.row===3?.8:1; } else if(!S) B.ev=null; if(RP.on===0) B.t=Math.min(9,B.t+d);
    let t=B.t, k=B.k, end=B.end; if(RP.on===2){ const K=RP.takes[RP.k], E=RP.E; t=K&&E&&E.who&&E.who.team===0&&/dunk|layup|shot|rim/.test(K.kind)?RP.pt-K.key:9; k=1; end=K&&K.flip?1:0; }
    if(t>=0&&t<2.4){ pix=.95*k*(1-smooth(clamp((t-1.5)/.9,0,1))); glow=pix*.6; G.gold=t>.25?.8:0; P.uB.value.set(t,end?56:136,1,0); } if(!X.on) for(const n in M) M[n]=0; }
  const go=(n,to)=>M[n]+=clamp(to-M[n],-d*fast,d*fast); for(const n in G) go(n,G[n]); const beat=DANCE.on?DANCE.t:X.t*2;
  X.U.uPix.value=pix; X.U.uGlow.value=glow; const on=X.on=pix>.004&&CROWD.on; X.dots.visible=on; if(!on) return; X.dots.geometry.setDrawRange(0,GFX.tier>3?X.n>>1:X.n);
  P.uT.value=X.t; P.uA.value.set(M.fire,M.ice*M.split,M.run,M.beat); P.uB.value.w=M.gold; P.uC.value.set(Math.floor(beat)%2,1-beat%1); P.uD.value.set(M.red,M.blue,M.split,run); X.U.uTall.value=GFX.rt.g?GFX.rt.g.height:renderer.domElement.height;
  const rn=renderer, old=rn.getRenderTarget(); rn.setRenderTarget(X.rt); rn.render(X.scene,X.cam); rn.setRenderTarget(old);
}

// ---------- the far side in the floor ----------
// The lacquer shows the benches, the scorer's table, the armchairs and the band of light behind them, as the floor sees them: from below. None of these people is drawn a second time while the game runs. Now and then, when
// play has stopped, one picture of them is taken from under the floor, and it hangs upside down in the mirror (LOOK in look.js), where the benches stand. Only the screens move: the picture has a
// hole where they are (alpha 0), and they hang there for themselves.
const FARSIDE={W:2048,H:128,x:-10.15,z:[-1.6,29.6],top:2.0,rise:.31,far:60,rt:null,cam:null,mesh:null,band:null,table:null,key:null,due:0,n:-1,folk:null,lost:false,U:{t:{value:null},uK:{value:0},uSoft:{value:1}}};   // top: up to this height; rise: how steeply the floor looks up at them; due: seconds until the next picture; n: how many likenesses there were for the last one
function farTake(rn){
  const F=FARSIDE, c=F.cam||(F.cam=new THREE.PerspectiveCamera(2,1,F.far-1.95,F.far+5)), [a,b]=F.z, h=F.top*Math.cos(F.rise)+.02, L=b-a, band=VIP.band, front=BENCH.show, led=[band.material,front.material]; if(!F.rt){ F.rt=new THREE.WebGLRenderTarget(F.W,F.H,{minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter,format:THREE.RGBAFormat,stencilBuffer:false}); F.rt.texture.encoding=THREE.sRGBEncoding; F.rt.texture.generateMipmaps=true; F.U.t.value=F.rt.texture; F.key=new THREE.MeshBasicMaterial({color:0,toneMapped:false,fog:false});
    const S=F.hole=new THREE.Scene(), alpha=(opacity,o)=>new THREE.MeshBasicMaterial(Object.assign({color:0,opacity,transparent:true,toneMapped:false,fog:false,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.ZeroFactor,blendDst:THREE.OneFactor,blendSrcAlpha:THREE.OneFactor,blendDstAlpha:THREE.ZeroFactor},o)), add=(g,m,M,k)=>{ const o=new THREE.Mesh(g,m); o.matrixAutoUpdate=false; if(M) o.matrix.copy(M); o.frustumCulled=false; o.renderOrder=k; S.add(o); }, all=new THREE.PlaneGeometry(90,90); all.rotateY(Math.PI/2); all.translate(F.x,0,(a+b)/2);
    add(all,alpha(1,{depthTest:false,side:THREE.DoubleSide}),null,0); for(const o of [band,front]) add(o.geometry,alpha(0,{side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2}),o.matrixWorld,1); }   // the colours stay as they are, only the alpha is set: 1 everywhere, then 0 where a screen is seen
  c.position.set(F.x+F.far*Math.cos(F.rise),F.top/2-F.far*Math.sin(F.rise),(a+b)/2); c.lookAt(F.x,F.top/2,(a+b)/2); c.fov=2*Math.atan(h/2/F.far)*180/Math.PI; c.aspect=L/h; c.updateProjectionMatrix(); c.updateMatrixWorld(); c.fov=40;   // from so far away that nothing gets smaller to the sides; the people are told that it is an ordinary lens, or they would all come in full detail
  const old=rn.getRenderTarget(), col=rn.getClearColor(new THREE.Color()), al=rn.getClearAlpha(), bg=scene.background, vis=GFX.back.visible, away=CROWD.all.filter(p=>p.coach||p===STUNT.fox).map(p=>[p,p.v[12]]);   // whoever walks about is not in it: the floor shows him by himself (SOFT)
  for(const [p] of away) p.v[12]=0; if(SHOWN.on) showSet(1,1,1,1,1);   // in full light; a show sets its own again before the picture (showUpdateLights), and the floor gets less of this one then (uK)
  crowdUpdate(0,c,ballMesh.position,CROWD.cheer); const men=[...SOFT.rigs].filter(R=>R.g.visible); for(const R of men) R.g.visible=false; band.material=front.material=F.key; c.layers.set(L_BOTH); c.layers.enable(L_MAIN); c.layers.enable(L_STANDS); GFX.back.visible=false; scene.background=null; rn.setClearColor(0x000000,0); rn.setRenderTarget(F.rt); rn.clear(); rn.render(scene,c); { const w=rn.autoClear; rn.autoClear=false; rn.render(F.hole,c); rn.autoClear=w; }
  rn.setRenderTarget(old); rn.setClearColor(col,al); scene.background=bg; GFX.back.visible=vis; [band.material,front.material]=led; for(const R of men) R.g.visible=true; for(const [p,k] of away) p.v[12]=k; crowdUpdate(0,camera3,ballMesh.position,CROWD.cheer); if(!F.mesh) farHang(c);
}
function farHang(c){   // both pictures into the mirror, to be seen from the court only
  const F=FARSIDE, [a,b]=F.z, v=new THREE.Vector3(), quad=(P,T,u,order,fs)=>{ const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(T,2)); g.setIndex([0,1,2,0,2,3]);
    const m=new THREE.Mesh(g,new THREE.ShaderMaterial({uniforms:u,depthTest:false,depthWrite:false,transparent:true,toneMapped:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,vertexShader:'varying vec2 vU; varying float vY; void main(){ vU=uv; vY=position.y; gl_Position=projectionMatrix*viewMatrix*vec4(position.x,-position.y,position.z,1.); }',
      fragmentShader:'varying vec2 vU; varying float vY; uniform sampler2D t; uniform float uK,uSoft; uniform vec4 uMean; uniform vec2 uR; float fade(float u){ return exp(-vY*.52)*smoothstep(0.,.04,u)*smoothstep(1.,.96,u); }'+
      'vec4 cub(float l){ vec2 n=vec2(textureSize(t,int(l))), p=vU*n-.5, f=fract(p), e=1.-f, b=(4.-6.*f*f+3.*f*f*f)/6., d=f*f*f/6., g=e*e*e/6.+b, h=1.-g, q=p-f; vec4 u=vec4(q-.5+b/g,q+1.5+d/h)/n.xyxy; return (texture2DLodEXT(t,u.xy,l)*g.x+texture2DLodEXT(t,u.zy,l)*h.x)*g.y+(texture2DLodEXT(t,u.xw,l)*g.x+texture2DLodEXT(t,u.zw,l)*h.x)*h.y; } void main(){ '+fs+' }'})); m.frustumCulled=false; m.renderOrder=order; LOOK.scene.add(m); return m; };   // cub: smooth between the points of the little picture, so that no staircase shows when the camera sits by the bench
  const P=[[0,a],[0,b],[F.top,b],[F.top,a]].flatMap(([y,z])=>[F.x,y,z]), T=[]; for(let i=0;i<12;i+=3){ v.set(P[i],P[i+1],P[i+2]).project(c); T.push(v.x*.5+.5,v.y*.5+.5); }
  F.mesh=quad(P,T,F.U,.5,`vec2 z=vec2(textureSize(t,0)), dx=dFdx(vU)*z, dy=dFdy(vU)*z; float l=clamp(max(.5*log2(max(dot(dx,dx),dot(dy,dy))),0.)+(.6+vY*1.2)*uSoft,0.,5.), k=floor(l); vec4 c=mix(cub(k),cub(k+1.),l-k); float a=fade(vU.x)*smoothstep(${F.top.toFixed(2)},${(F.top*.72).toFixed(2)},vY); gl_FragColor=vec4(c.rgb*uK,c.a)*a;`);
  // the two screens, each in its own place: the band of light, and the front of the scorer's table
  const screen=(x,z0,z1,y0,y1,k,map,order)=>quad([x,y0,z0,x,y0,z1,x,y1,z1,x,y1,z0],[k,0,0,0,0,1,k,1],{t:{value:map},uMean:SHOW.uMean,uR:{value:map.offset},uSoft:F.U.uSoft},order,`vec3 c=min(texture2D(t,vU+uR,2.2*uSoft).rgb*1.2,1.); c=mix(c,uMean.rgb,uMean.a); float a=fade(vU.x*${(1/k).toFixed(5)}); gl_FragColor=vec4(c*a,a);`), l=BOWL.Z-BOWL.R;
  F.band=screen(-BOWL.X-1.198,BOWL.cz-l,BOWL.cz+l,...VIP.led,2*l/19.2,VIP.band.material.map,.4); F.table=screen(-8.56,10.5,17.5,.09,.71,1,BENCH.show.material.map,.6);
}
function farStep(d){   // from showUpdate, once a picture
  const F=FARSIDE, quiet=game.mode!=='game'||INTRO.t<INTRO.T||game.dead>0&&RP.on===0&&!CUT.on; if(!LOOK.ready||!FANS.ready||!CROWD.ready) return; if(F.mesh){ F.U.uK.value=SHOWN.on?clamp(GFX.U.uLamp.value/SHOWN.base.lamp,.06,1):1; F.U.uSoft.value=GLASS.on?.4:1; } if(F.folk!==CROWD.on){ F.folk=CROWD.on; F.lost=true; }   // with or without spectators
  F.due-=d; if(RP.on||F.mesh&&!F.lost&&!(quiet&&(F.due<=0||SIT.n!==F.n&&F.due<16))) return; const s=GFX.key.shadow.map; if(!s||s.texture!==GFX.U.tShadow.value) return;   // the level of quality has just changed: the new picture of the shadows is not drawn yet
  F.lost=false; F.due=20; F.n=SIT.n; farTake(renderer);
}
