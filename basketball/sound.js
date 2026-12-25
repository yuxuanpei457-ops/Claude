// The sound of the hall: the ball, the rim and the shoes where they happen on the picture, a crowd that follows the game, chants on the beat, and the music of the house.
// The recordings come in one file (tools/sound/pack.py). Until they are here, or where a browser cannot read them, the ball and the whistle are made on the spot and the crowd is silent.
'use strict';
const AC={ctx:null,master:null,noise:null,verb:null,fx:null,crowd:null,music:null,hit:null};
const SND={file:'assets/sound/arena_21.json',on:true,tune:true,loud:false,state:0,at:null,bank:{},tick:{},last:{},loops:{},t:0,hot:0,ten:0,w:null,ch:null,beat0:0,cue:null,log:null};   // state: 0 not asked for, 1 on its way, 2 here, 3 cannot be had

// ---------- the device ----------
function audioInit(){
  if(AC.ctx||!SND.on) return;
  try{
    const C=window.AudioContext||window.webkitAudioContext, c=AC.ctx=new C(), gain=(v,to)=>{ const g=c.createGain(); g.gain.value=v; g.connect(to); return g; };
    // the way out: all of it added up. Up to .8 it passes as it is, what is louder is bent round and stays under 1: a hard block over a full hall would come to 1.3, and a phone cuts that off flat
    const lim=c.createWaveShaper(), q2=new Float32Array(2049), out=gain(.5,lim); for(let i=0;i<2049;i++){ const x=(i-1024)/512, m=Math.abs(x); q2[i]=m<.8?x:Math.sign(x)*(.8+.19*Math.tanh((m-.8)/.19)); } lim.curve=q2; lim.connect(c.destination);
    const comp=c.createDynamicsCompressor(); comp.threshold.value=-12; comp.knee.value=14; comp.ratio.value=4.5; comp.attack.value=.004; comp.release.value=.22; comp.connect(out);
    AC.master=gain(1.25,comp); AC.fx=gain(1,AC.master); AC.crowd=gain(1,AC.master); AC.music=gain(1,AC.master); { const w=c.createWaveShaper(), q=new Float32Array(1025); for(let i=0;i<1025;i++) q[i]=.93*Math.tanh((i-512)/512*3.1); w.curve=q; w.oversample='2x'; w.connect(out); AC.hit=gain(1,w); }   // hit: past the compressor, which makes everything about as loud as everything else. What is too much for it is pressed flat, as in the microphone at the ring
    const n=c.sampleRate*2, b=AC.noise=c.createBuffer(1,n,c.sampleRate), d=b.getChannelData(0); for(let i=0;i<n;i++) d[i]=Math.random()*2-1;
    AC.verb=c.createConvolver(); AC.verb.connect(gain(.55,AC.master)); verbSet();
    if(SND.loud&&navigator.audioSession) navigator.audioSession.type='playback';
  }catch(e){ AC.ctx=null; SND.err=String(e); }
}
function verbSet(){   // the echo: from the file, or a plain one
  const c=AC.ctx, a=SND.at&&SND.at.ir; let b; if(!c) return;
  if(a){ const S=SND.bank[a[0]], q=S.sampleRate/c.sampleRate, i0=(SND.tick[a[0]]+a[1])*S.sampleRate, n=Math.floor(a[2]*c.sampleRate)-2; b=c.createBuffer(2,n,c.sampleRate); for(let ch=0;ch<2;ch++){ const x=S.getChannelData(ch%S.numberOfChannels), o=b.getChannelData(ch); for(let i=0;i<n;i++){ const p=i0+i*q, k=p|0; o[i]=x[k]+(x[k+1]-x[k])*(p-k); } } }   // an echo has to have the rate of the device
  else { const n=Math.floor(c.sampleRate*1.6); b=c.createBuffer(2,n,c.sampleRate); for(let ch=0;ch<2;ch++){ const o=b.getChannelData(ch); for(let i=0;i<n;i++){ const t=i/c.sampleRate; o[i]=(Math.random()*2-1)*Math.exp(-t*3.6)*Math.min(1,t/.012); } } }
  AC.verb.buffer=b;
}
function audioResume(){ const c=AC.ctx; if(c&&c.state!=='running'&&!document.hidden){ const p=c.resume(); if(p&&p.catch) p.catch(()=>{}); } }
document.addEventListener('visibilitychange',()=>{ const c=AC.ctx; if(!c) return; if(document.hidden){ const p=c.suspend(); if(p&&p.catch) p.catch(()=>{}); } else audioResume(); });
for(const e of ['touchend','pointerup','click','keydown']) addEventListener(e,()=>{ if(SND.on){ audioInit(); audioResume(); } },{capture:true,passive:true});   // a phone lets a page speak only after a touch
function sndSet(on,tune,loud){   // the switches in the menu
  SND.on=on; SND.tune=tune; SND.loud=loud; if(navigator.audioSession) try{ navigator.audioSession.type=loud?'playback':'auto'; }catch(_){}
  if(on){ if(LOAD.done) sndLoad(); if(AC.master) AC.master.gain.setTargetAtTime(1.25,AC.ctx.currentTime,.05); } else if(AC.master){ AC.master.gain.setTargetAtTime(0,AC.ctx.currentTime,.05); for(const k in SND.loops) sndStop(k,.1); sndCueEnd(.1); }
}
async function sndLoad(){
  if(SND.state||!SND.on) return; SND.state=1; const wait=ms=>new Promise(f=>setTimeout(f,ms));
  try{
    let j=null; for(let k=0;k<4&&!j;k++) try{ const r=await fetch(SND.file+(k?'?try='+k:'')); if(!r.ok) throw new Error(r.status); j=await r.json(); }catch(e){ if(k===3) throw e; await wait(1500*(k+1)); }
    const O=window.OfflineAudioContext||window.webkitOfflineAudioContext;
    for(const k of ['fx','cr','mu']){   // short sounds, crowd, music
      const s=atob(j.mp3[k]), n=s.length, u=new Uint8Array(n); j.mp3[k]=null; for(let i=0;i<n;i++) u[i]=s.charCodeAt(i); await wait(30);
      const o=new O(1,1,j.rate), b=await new Promise((ok,no)=>{ const p=o.decodeAudioData(u.buffer,ok,no); if(p&&p.catch) p.catch(no); }), d=b.getChannelData(0), m=Math.floor(.24*b.sampleRate); let at=0, v=0; for(let i=0;i<m;i++) if(Math.abs(d[i])>v){ v=Math.abs(d[i]); at=i; }
      if(v<.2) throw new Error('no tick in '+k); SND.bank[k]=b; SND.tick[k]=at/b.sampleRate; await wait(30);   // every decoder puts a little silence in front: the tick says how much
    }
    SND.at=j.at; SND.state=2; verbSet();
  }catch(e){ SND.state=3; }
}

// ---------- playing ----------
// where a sound happens: left or right on the picture, and how near
function spat(pos){
  if(!pos||typeof project3!=='function'||!camera3) return {pan:0,gain:1}; const q=project3(pos.x,pos.y??.5,pos.z); if(!q) return {pan:0,gain:.55};
  const v=SND.v||(SND.v=new THREE.Vector3()); v.set(pos.x,pos.y??.5,pos.z); if(simRoot&&simRoot.localToWorld) simRoot.localToWorld(v); return {pan:clamp((q.x/W-.5)*1.5,-.85,.85),gain:clamp(11/(camera3.position.distanceTo(v)+3),.35,1.25)};
}
function sndRoute(node,pos,wet,bus){ const c=AC.ctx, s=spat(pos); let l=node; if(s.pan&&c.createStereoPanner){ const p=c.createStereoPanner(); p.pan.value=s.pan; l.connect(p); l=p; } const g=c.createGain(); g.gain.value=s.gain; l.connect(g); g.connect(AC[bus||'fx']); if(wet>0){ const w=c.createGain(); w.gain.value=wet; g.connect(w); w.connect(AC.verb); } }
function sndPlay(name,vol,o={}){   // o: pos, wet, rate, at (when, on the clock of the device), off (seconds into it), bus, fade
  const a=SND.at&&SND.at[name], c=AC.ctx; if(!a||!c||!SND.on||!(vol>.003)||c.state!=='running') return null;
  const t=Math.max(c.currentTime,o.at||0), s=c.createBufferSource(), g=c.createGain(), i0=SND.tick[a[0]]+a[1], r=o.rate||1, f=o.off||0; s.buffer=SND.bank[a[0]]; s.playbackRate.value=r; s.connect(g); sndRoute(g,o.pos,o.wet||0,o.bus);
  if(o.fade){ g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(vol,t+o.fade); } else g.gain.setValueAtTime(vol,t);
  if(a[3]){ s.loop=true; s.loopStart=i0; s.loopEnd=i0+a[2]; s.start(t,i0+f%a[2]); } else s.start(t,i0+f,Math.max(.01,a[2]-f));
  if(SND.log) SND.log.push([+t.toFixed(3),name,+vol.toFixed(3),r]); return {s,g,t};
}
function sndOne(kind,n,vol,o={}){ let i=Math.floor(Math.random()*n); if(i===SND.last[kind]) i=(i+1)%n; SND.last[kind]=i; return sndPlay(kind+i,vol,{...o,rate:(o.rate||1)*(1+(Math.random()-.5)*(o.vary??.08))}); }   // never the same one twice in a row
function sndEnd(p,sec){ if(!p) return; const t=AC.ctx.currentTime; p.g.gain.cancelScheduledValues(t); p.g.gain.setTargetAtTime(0,t,sec/3); try{ p.s.stop(t+sec*1.6); }catch(_){} }
function sndLevel(name,v,sec=.3,bus='crowd',at=0){   // a loop that is there while it is wanted
  let L=SND.loops[name]; if(!L){ if(!(v>.004)) return; const p=sndPlay(name,1,{bus,at,off:at?0:Math.random()*9}); if(!p) return; p.g.gain.cancelScheduledValues(0); p.g.gain.setValueAtTime(0,p.t); L=SND.loops[name]={...p,v:0,idle:0}; }
  if(Math.abs(L.v-v)>.004||v===0&&L.v>0){ L.v=v; L.g.gain.setTargetAtTime(v,Math.max(AC.ctx.currentTime,L.t),sec/2.5); L.idle=0; }
  if(v<=.004){ L.idle+=SND.dt; if(L.idle>sec*2+.4) sndStop(name,.05); }
}
function sndStop(name,sec){ const L=SND.loops[name]; if(L){ sndEnd(L,sec); delete SND.loops[name]; } }

// ---------- made on the spot: used until the recordings are here, and for the clock ----------
function env(g,t0,a,peak,dec){ g.gain.setValueAtTime(0,t0); g.gain.linearRampToValueAtTime(peak,t0+a); g.gain.setTargetAtTime(0,t0+a,Math.max(.004,dec/4)); }
function tone(type,f0,f1,dur,vol,delay=0,pos=null,wet=.25,attack=.003,bus='fx'){
  if(!AC.ctx||!SND.on||vol<=.001) return; const t=AC.ctx.currentTime+delay, o=AC.ctx.createOscillator(), g=AC.ctx.createGain(); o.type=type; o.frequency.setValueAtTime(f0,t); if(f1&&f1!==f0) o.frequency.exponentialRampToValueAtTime(f1,t+dur); env(g,t,attack,vol,dur); o.connect(g); sndRoute(g,pos,wet,bus); o.start(t); o.stop(t+dur+attack+.05);
}
function noise(type,freq,q,dur,vol,attack=.005,delay=0,pos=null,wet=.25,bus='fx'){
  if(!AC.ctx||!SND.on||vol<=.001) return; const t=AC.ctx.currentTime+delay, s=AC.ctx.createBufferSource(), f=AC.ctx.createBiquadFilter(), g=AC.ctx.createGain(); s.buffer=AC.noise; f.type=type; f.frequency.value=freq; f.Q.value=q; env(g,t,attack,vol,dur); s.connect(f); f.connect(g); sndRoute(g,pos,wet,bus); s.start(t,Math.random()*1.5); s.stop(t+dur+attack+.05);
}

// ---------- the sounds of the game ----------
const ballPos=()=>game.ball?{x:game.ball.x,y:game.ball.y,z:game.ball.z}:null, sndHere=()=>SND.state===2; let lastBounce=0, lastBump=0, lastSq=0;
function sBounce(v,pos){ const n=performance.now(); if(n-lastBounce<40) return; lastBounce=n; pos=pos||ballPos(); v=Math.min(1,v); if(sndHere()) return void sndOne('bounce',6,.26+.62*v,{pos,wet:.10,rate:.97+.05*v});
  tone('sine',150,62,.11,.55*v+.06,0,pos,.45); tone('triangle',790,700,.06,.09*v+.02,0,pos,.45); noise('highpass',2600,.7,.012,.18*v+.03,.001,0,pos,.3); }
// A dribble sounds the way it is played: f is how fast the ball came down (m/s; a loose one 4 to 5, on the run 6, in traffic and across the body 8 to 12). The hard ones shake the floor
function sDribble(f,pos){ if(COVER.on) return; const v=.07+.63*clamp((f-3.5)/8,0,1); sBounce(v,pos); if(v>.36&&SND.on) tone('sine',92,46,.10,.34*(v-.30),0,pos||ballPos(),.12,.002); }
function sRim(v,pos){ pos=pos||ballPos(); v=Math.min(1,v); if(sndHere()) return void sndOne('rim',4,.22+.60*v,{pos,wet:.16,vary:.05}); for(const [f,d,a] of [[512,.6,.26],[1338,.42,.15],[2387,.26,.1]]) tone('sine',f,f*.995,d,a*v+a*.15,0,pos,.4,.001); }
function sBoard(v,pos){ pos=pos||ballPos(); v=Math.min(1,v); if(sndHere()) return void sndOne('board',2,.24+.55*v,{pos,wet:.16}); tone('sine',120,80,.16,.4*v+.05,0,pos,.45); noise('bandpass',1300,1.8,.12,.1*v,.002,.01,pos,.35); }
function sSwish(pos){ pos=pos||ballPos(); if(sndHere()) return void sndOne('net',3,game.ball&&game.ball.rimHit?.42:.80,{pos,wet:.10}); noise('highpass',4200,.8,.09,.32,.004,0,pos,.25); noise('bandpass',6800,1.2,.22,.08,.02,.04,pos,.25); }
function sSlam(pos){ pos=pos||ballPos(); if(sndHere()) return void sndOne('slam',2,.95,{pos,wet:.24,vary:.05}); tone('sine',70,40,.45,.6,0,pos,.5); sRim(1,pos); noise('lowpass',900,.6,.35,.3,.003,.02,pos,.5); }
function sWhoosh(){ if(sndHere()) return void sndPlay('whoosh',.42,{wet:.1}); noise('bandpass',420,.8,.34,.20,.12,0,null,.2); noise('bandpass',1500,.9,.26,.10,.16,.05,null,.2); }   // the wipe before and after a replay
function sSwipe(v=1,pos){ noise('bandpass',1700,1.4,.1,.05*v,.01,0,pos,.15); }
function sPoke(pos){ pos=pos||ballPos(); if(sndHere()) return void sndOne('hands',3,.60,{pos,wet:.10}); noise('lowpass',1500,.7,.05,.38,.001,0,pos,.3); }
// The part of a hard blow that a small speaker can play. A phone has nothing below 400 Hz, and there the thump of a blow has nearly all its force: what is left of it is a click that the crowd covers. This is a broad crack in the middle, the ring of the air inside the ball (950 and 1520 Hz), and what comes back from the stands less than a tenth of a second later, softly: that says how loud it was.
// v: how hard (0 to 1), f: how bright (Hz)
function sBang(v,pos,f=1500){ if(!(v>.02)) return; pos=pos||ballPos(); const G=3*v;
  noise('bandpass',f,.5,.09,G,.0005,0,pos,3,'hit'); noise('bandpass',f*.48,1.1,.12,G,.0008,0,pos,3,'hit'); tone('triangle',960,905,.10,.15*G,0,pos,.6,.0008,'hit'); tone('sine',1525,1480,.08,.08*G,0,pos,.6,.0008,'hit'); noise('bandpass',f*.62,.7,.28,.24*G,.024,.066,pos,1.5,'hit'); }
// A flat hand on the ball. pow: 0 a finger tip, 1 the whole arm behind it: then it is the loudest thing in the hall, and the hall is quiet for that moment
function sBlock(pos,pow=.75){ pos=pos||ballPos(); const k=clamp(pow,0,1.2), big=clamp((k-.35)/.4,0,1), hard=big>.02, to=hard?'hit':'fx', g=hard?.12+.62*k:1; if(hard&&AC.ctx) SND.duck=AC.ctx.currentTime+.06+.12*k;
  if(sndHere()){ sndOne('block',2,(.60+.75*k)*g,{pos,wet:.10+.16*k,rate:1.08-.16*k,bus:to}); if(hard){ sndOne('hands',3,1.05*big*g,{pos,wet:.18,rate:.66,bus:to}); sndOne('body',2,.60*big*g,{pos,wet:.10,rate:.80}); } }
  noise('highpass',2100,.7,.014,(.14+.46*k)*g,.0006,0,pos,.3,to); noise('bandpass',950,.9,.05,(.16+.62*k)*g,.0008,0,pos,.4,to); tone('triangle',310,120,.07,(.10+.34*k)*g,0,pos,.3,.001); if(hard) tone('sine',128,44,.20,.60*big*g,0,pos,.25,.002); sBang(hard?clamp(k,.55,1.1):.6*k,pos); }
function sHoard(v,pos){ if(sndHere()){ sndOne('board',2,.25+.70*v,{pos,wet:.16,rate:.74}); sndOne('body',2,.20+.45*v,{pos,wet:.10,rate:.9}); } else noise('lowpass',900,.7,.10,.12+.3*v,.001,0,pos,.3); tone('sine',150,58,.14,.10+.34*v,0,pos,.25,.002); }   // into the boards round the floor
function sThud(v,pos){ if(sndHere()) sndOne('body',2,.20+.5*v,{pos,wet:.10,rate:.85}); tone('sine',96,42,.17,.10+.48*v,0,pos,.2,.002); }
function sSlap(pos){ if(sndHere()) return void sndOne('hands',3,.42,{pos,wet:.12,rate:1.25}); noise('bandpass',1500,.8,.045,.55,.001,0,pos,.3); }   // two hands meet
function sPass(pos){ noise('bandpass',900,1,.16,.07,.03,0,pos||ballPos(),.15); }
function sCatch(pos){ pos=pos||ballPos(); if(sndHere()) return void sndOne('hands',3,.40,{pos,wet:.08}); noise('bandpass',1900,.9,.03,.6,.001,0,pos,.3); }
function sWhistle(long=false){ faceWhistle(); SND.whis=performance.now(); if(sndHere()) return void sndPlay(long?'whistle2':'whistle',.34,{wet:.42,rate:.98+Math.random()*.05}); if(AC.ctx) for(const f of [2750,2870]) tone('sine',f,f,long?.9:.45,.07,0,null,.35,.02); }
function sBuzzer(){ if(sndHere()) return void sndPlay('horn',.52,{wet:.4}); for(const f of [233,277]) tone('sawtooth',f,f,1.1,.08,0,null,.4,.02); }
function sClockBeep(last){ const f=last?1568:1175; tone('square',f,null,.1,.07,0,null,.2,.002); tone('sine',f,null,.14,.10,0,null,.25,.002); if(last) tone('sine',f*1.5,null,.16,.05,.02,null,.25,.002); }   // the last five seconds of the shot clock
function sTick(n){ const f=n===1?1318:988; tone('triangle',f,null,.07,n===1?.22:.15,0,null,.15,.002); }   // the last seconds a player may stay in the lane
function sSqueak(v=.6,pos){ const n=performance.now(); if(n-lastSq<90) return; lastSq=n; if(sndHere()) return void sndOne('squeak',12,.10+.24*v,{pos,wet:.14,vary:.16}); }
function sBump(v,pos){ const n=performance.now(); if(n-lastBump<120) return; lastBump=n; if(sndHere()) return void sndOne('body',2,.18+.45*v,{pos,wet:.06}); tone('sine',118,58,.09,.10+.20*v,0,pos,.25); noise('lowpass',520,.7,.07,.10+.22*v,.002,0,pos,.25); }   // a chest or a shoulder into another
function sStep(v,pos){ if(sndHere()) return void sndOne('step',3,.05+.15*v,{pos,wet:.05}); }
function sCrowd(v){ game.cheer=Math.max(game.cheer||0,v*4.5); }
if(typeof stageFire==='function'){ const lit=stageFire; stageFire=(end,D,H)=>{ if(sndHere()) sndPlay('fire',end===2?.75:.60,{wet:.2,pos:end===2?null:{x:0,y:1,z:end?30:-2}}); lit(end,D,H); }; }   // flames at the end lines (stage.js)

// ---------- the crowd ----------
const BEAT=.6, BAR=2.4;   // the chants and the music of both sides of the ball share one clock: 100 beats a minute
function sndCheer(name,v,at=0){ if(game.crowdOn!==false) sndPlay(name,v,{bus:'crowd',at:at?AC.ctx.currentTime+at:0,rate:.97+Math.random()*.06}); }
const sndPick=(...a)=>a[Math.floor(Math.random()*a.length)], sndHot=v=>{ SND.hot=Math.max(SND.hot,v); };
function sndWatch(){   // what has happened since the last picture
  const g=game, b=g.ball, w=SND.w, S=[...g.score], F=[0,0], B=[0,0], T=[0,0], D=[0,0];   // since then: fouls, blocks, steals and men on the floor, for each side
  for(const p of g.players){ const s=p.stats, o=p.snd, f=p.fall>0; if(!s||p.team>1) continue; if(o){ if(s.pf>o.pf) F[p.team]++; if(s.blk>o.blk) B[p.team]++; if(s.stl>o.stl) T[p.team]++; if(f&&!o.f) D[p.team]++; } p.snd={pf:s.pf,blk:s.blk,stl:s.stl,f}; }
  const n={S,air:b.state==='shot',ft:!!(b.ftShot),by:b.state==='shot'&&b.shooter?b.shooter.team:w?w.by:0,q:g.quarter,br:!!g.qBreak,over:!!g.over,off:g.off,to:g.timeouts?g.timeouts[0]+g.timeouts[1]:0}; SND.w=n;
  if(!w||S[0]<w.S[0]||S[1]<w.S[1]) return; const late=sndLate(), p=b.shooter, d0=w.S[0]-w.S[1], d1=S[0]-S[1];
  const h=S[0]-w.S[0], a=S[1]-w.S[1], slam=p&&(p.state==='dunk'||p.hang>0);
  if(h===1) sndCheer('cheer3',.36); else if(h>1){ const three=h===3||b.three, big=(slam||three?.25:0)+(late?.15:0)+(d0<=0&&d1>0?.15:0); sndCheer(three||slam||big>.2?sndPick('cheer1','cheer2'):sndPick('cheer3','cheer4'),Math.min(1,.60+big)); if(slam) sndCheer('oh2',.55,.02); sndHot(slam?.55:three?.40:.16+big); SND.run=(SND.run||0)+h; }
  if(a>1){ SND.run=0; if(slam) sndCheer(sndPick('oh1','oh2'),.55); else sndCheer('aww',(b.three?.46:.32)+(late?.14:0),.12); }
  if(w.air&&!n.air&&!h&&!a&&!w.ft&&!n.over){ if(w.by===0){ if(late||Math.random()<.55) sndCheer(Math.random()<.35?'oh1':'aww',late?.50:.30,.10); } else if(Math.random()<.6) sndCheer('cheer4',late?.42:.24,.08); }
  if(B[0]){ sndCheer('oh2',.62); sndCheer('cheer4',.80,.12); sndHot(.4); } else if(B[1]) sndCheer('oh1',.36);
  if(T[0]) sndCheer(sndPick('cheer3','cheer4'),.50,.1);
  if(D[1]){ sndCheer('oh1',.95,.05); sndCheer('cheer2',.62,.7); sndHot(.5); } else if(D[0]) sndCheer('oh2',.3);
  if(F[0]) sndCheer('boo',.40+(late?.12:0),.35); else if(F[1]) sndCheer('cheer3',.30,.3);
  if(n.br&&!w.br) sndHot(.25); if(n.to<w.to) SND.clap=3.5;
  if(n.over&&!w.over){ if(S[0]>S[1]){ sndCheer('cheer1',1); sndCheer('cheer2',.9,1.6); SND.hot=1.3; SND.won=true; } else { sndCheer('aww',.6,.2); SND.clap=4; } }
}
// Feet: the shoe bites in the moment it comes down for a stop or a cut, and who comes down from a jump is heard, the heavier the higher he was. Only the men around the ball: in the hall one hears those, too
const FEET={by:5.5,near:4.5,from:6.0,land:2.2};   // by, near: how far from the ball, or from the man with the ball, they may be (m); from: how hard he pushes himself along the floor (m/s2); land: how fast he comes down (m/s)
function sndFeet(){
  const b=game.ball; if(!b) return; for(const p of game.players){ const m=p.mo, o=p.sf||(p.sf={l:[1,1],up:0,v:0}); if(!m||p.onCourt===false) continue; const y=p.y||0, x={x:p.x,y:0,z:p.z}, near=Math.hypot(p.x-b.x,p.z-b.z)<(p===game.user?FEET.by*1.6:FEET.near);
    if(y>.12) o.up=1; if(o.up&&y<=.02){ o.up=0; if(o.v>FEET.land&&near&&!(p.fall>0)){ const w=clamp((o.v-FEET.land)/2.4,0,1); sndOne('step',3,.20+.38*w,{pos:x,wet:.08,rate:.80}); if(w>.3) tone('sine',78,42,.12,.10*w,0,x,.1,.002); } } if(y>.02) o.v=Math.max(0,-(p.vy||0));
    const G=m.ga; for(let i=0;i<2;i++){ const st=G&&G.on?G.f[i].st?1:0:1; if(st&&!o.l[i]&&near&&y<=.02){ const a=Math.hypot(p.pax||0,p.paz||0), v=Math.hypot(p.vx,p.vz); if(a>FEET.from&&v>.8){ const w=clamp((a-FEET.from)/6,0,1); if(Math.random()<.45+.4*w) sSqueak(.25+.75*w,x); sStep(.5+.9*w,x); } } o.l[i]=st; } }
}
function sndLate(){ const g=game, d=Math.abs(g.score[0]-g.score[1]); return g.full?g.quarter>=4&&g.gameClock<=60&&d<=6:Math.max(g.score[0],g.score[1])>=17&&d<=4; }
function sndCueEnd(sec){ if(SND.cue){ sndEnd(SND.cue,sec); SND.cue=null; } }
function audioTick(){   // once a picture
  const c=AC.ctx, now=performance.now()/1000, dt=SND.dt=clamp(now-(SND.t||now),0,.1); if(!c||!SND.on||SND.state!==2||c.state!=='running'){ SND.t=now; SND.ch=game.chant=null; return; } SND.t=now;
  const g=game, on=g.mode==='game', end=g.mode==='ended', pit=g.mode==='practice', t=c.currentTime, still=g.paused, fans=g.crowdOn!==false?1:0, show=on&&INTRO.run&&INTRO.t<INTRO.T, L=(n,v,s,bus,at)=>sndLevel(n,v,s,bus,at); if(!on){ SND.w=null; if(!end){ SND.won=false; SND.hot=0; } }
  if(on&&!still&&g.ball) sndWatch(); if((on||pit)&&!still&&g.ball&&!(RP.on>=1)) sndFeet(); SND.hot=Math.max(0,SND.hot-dt*(SND.hot>.6?.10:.17)); SND.clap=Math.max(0,(SND.clap||0)-dt);
  // the opening goes with the light show, second by second, and rings out over the tip-off; a tap that ends the show ends the music too
  let C=SND.cue; if(C&&t>C.end) C=SND.cue=null; if(C&&(C.k==='open'?!on||!show&&t<C.end-2.5:!on&&!end)){ sndCueEnd(.5); C=null; }
  if(show&&!C&&SND.tune&&INTRO.t<5.6&&(C=SND.cue=sndPlay('opening',.54,{bus:'music',off:Math.max(0,INTRO.t),fade:.02}))){ C.k='open'; C.end=t+8.6-INTRO.t; }
  if(SND.won&&(on||end)){ SND.won=false; if(SND.tune){ sndCueEnd(.1); C=SND.cue=sndPlay('fanfare',.60,{bus:'music',at:t+.9}); if(C){ C.k='win'; C.end=t+11.3; } } }
  const b=g.ball, live=on&&b&&!(g.dead>0)&&!g.ft&&!g.jb&&!g.inb&&!g.over&&!g.qBreak&&!show&&RP.on<1, late=on&&!show&&sndLate(), set=live&&!g.needClear&&(b.state==='held'||b.state==='pass')&&(!g.full||g.crossed!==false), pause=on&&(g.qBreak||SHOW_AT.to>0||g.over);
  // who shouts, and what: decided once for each time a side has the ball
  const key=on?g.off+'|'+g.score.join(':')+'|'+g.quarter:''; if(key!==SND.key){ SND.key=key; const r=Math.random(), behind=on&&g.score[0]<g.score[1]; SND.will=!on?0:g.off===1?r<.34+(late?.6:0)+(behind?.08:0):r<.20+(late?.45:0)+((SND.run||0)>=5?.4:0)+(behind?.12:0); SND.say=g.off===1?'defense':'letsgo'; }
  const want=fans&&set&&SND.will&&g.shotClock<(g.off===1?17:19)?SND.say:null;
  if(!SND.beat0||!Object.keys(SND.loops).some(k=>k==='offence'||k==='defence'||k==='defense'||k==='letsgo')) SND.beat0=t+.06; const bar=SND.beat0+Math.ceil((t+.02-SND.beat0)/BAR)*BAR;
  if(want&&!SND.ch) SND.ch={k:want,t:bar}; else if(SND.ch&&SND.ch.k!==want){ SND.ch=null; }
  g.chant=SND.ch&&t>=SND.ch.t?{kind:SND.ch.k,beat:(t-SND.ch.t)/BEAT,bpm:100}:null;   // the bands of light blink with it (stage.js)
  for(const k of ['defense','letsgo']) L(k,SND.ch&&SND.ch.k===k&&!still?(late?.95:.72):0,SND.ch?.45:.30,'crowd',bar);
  // how loud the hall is: always there, louder the more there is to win
  const near=live&&b.holder&&g.off===0?clamp(1-Math.hypot(b.holder.x-RIM.x,b.holder.z-RIM.z)/7,0,1):0, quiet=on&&g.ft&&!g.ft.live&&g.ft.o&&g.ft.o.team===0, noisy=on&&g.ft&&!g.ft.live&&g.ft.o&&g.ft.o.team===1;
  const ten=!on?0:show?(INTRO.t<INTRO.rows?.55:1):(late?.45:0)+(live&&b.state==='shot'?.30:0)+near*.28+(live&&g.shotClock<6?.15:0)+(noisy?.75:0)+Math.min(.35,(g.cheer||0)*.16); SND.ten+=(ten-SND.ten)*Math.min(1,dt*3);
  const k=(still?.35:1)*fans; L('murmur',(on?quiet?.30:.62:end?.45:pit?0:MENU.on?.20:0)*k,.8); L('buzz',on||end?(quiet?.05:.14+.62*Math.min(1,SND.ten))*k:0,.45);
  L('roar',clamp(SND.hot*.60+(show&&INTRO.t>INTRO.rows?.45:0),0,.8)*k,SND.hot>.3||show?.18:.7); L('applause',(SND.clap>0?.6:pause&&!g.over?.22:0)*k,.5);
  // the house: a beat for each side of the ball, silent while a shot is in the air; a tune for the breaks and for the menu
  const M=SND.tune?1:0, busy=!!SND.cue, m=still?.4:1; L('offence',M*m*(set&&g.off===0&&!busy?SND.ch?.12:.21:0),b&&b.state==='shot'?.3:.8,'music',bar); L('defence',M*m*(set&&g.off===1&&!busy?SND.ch?.15:.19:0),b&&b.state==='shot'?.3:.8,'music',bar);
  L('pause',M*m*(on&&(g.qBreak||SHOW_AT.to>0)&&!busy?.34:end&&!busy?.24:0),.7,'music',t+.02); L('menu',M*(g.mode==='menu'&&!busy?.30:pit?.16*m:0),1.2,'music',t+.02);
  { const q=SND.duck>t; AC.crowd.gain.setTargetAtTime(q?.30:RP.on>1?.75:1,t,q?.012:.16); AC.music.gain.setTargetAtTime(q?.45:1,t,q?.012:.16); }   // for a tenth of a second there is only the hand on the ball (sBlock)
}
