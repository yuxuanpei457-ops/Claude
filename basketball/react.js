// What people do while the ball is dead. Nobody freezes: the man who scored shows it, a teammate comes over and their hands meet, others clap
// or jog back, the one who was beaten is not happy, somebody protests after a whistle, somebody picks up the ball, and the referees give the signal.
// The gestures are captured ones (tag E in motion.json), laid over the legs by motGesture and motReach in motion.js.
// Nothing in here changes the rules, the score or who gets the ball next.
'use strict';
const RX={n:0,ev:null,five:null,T:{}};
const RXG={   // which capture, first and last frame, how much of the chest goes with it, how the hands are held
  wide:{k:'yes',f:[1,31],kb:.9,hand:'open'}, hips:{k:'yes',f:[36,48],osc:3.1,kb:.55,out:.4}, flex:{k:'flex2',f:[4,57],kb:1,hand:'fist'}, leap:{k:'leapjoy',f:[3,40],kb:.6,hand:'fist'},
  damn:{k:'upset1',f:[8,47],kb:.9}, shrug:{k:'shrug',f:[6,30],kb:.5,hand:'open'}, argue:{k:'argue1',f:[0,61],kb:.8},
  clap:{k:'clap',f:[2,66],kb:.45,rate:.82,hand:'flat'}, fiveA:{k:'five3',f:[0,30],hit:22.7,kb:.45,al:.25,hand:[null,'flat']}, fiveB:{k:'five4',f:[0,34],hit:26.7,kb:.45,al:.25,hand:[null,'flat']},
  r3:{k:'rthree',f:[4,66],kb:.6,hand:[null,'three']}, rno:{k:'rcancel',f:[2,56],kb:.7,hand:'flat'}, rmade:{k:'rboth',f:[10,66],kb:.7,hand:'three'}, rpush:{k:'rpush',f:[3,71],kb:.7,hand:'flat'}, r24:{k:'r24',f:[6,80],kb:.6,hand:'flat'} };
function rxPlay(p,name,o={}){   // start a gesture; false when the library does not have it or his hands are full
  const g=RXG[name]; if(!g||!MOT.ready||game.ball.holder===p) return false; const T=RX.T[g.k]||(RX.T[g.k]=(MOT.byTag.E||[]).find(t=>t.o.k===g.k)); if(!T) return false; const f=o.f||g.f, h=o.hand===undefined?g.hand:o.hand;
  p.gs={T,f0:f[0],f1:Math.min(T.n-2,f[1]),t0:game.time+(o.wait||0),rate:o.rate||g.rate||1,mir:o.mir?1:0,full:!!o.full,stay:!!o.stay,k:'gs'+(++RX.n),kb:o.kb??g.kb,al:g.al,ar:g.ar,out:g.out,osc:g.osc,t1:game.time+(o.T||9),hand:typeof h==='string'?[h,h]:h,name}; if(p.gs.mir&&p.gs.hand) p.gs.hand=[p.gs.hand[1],p.gs.hand[0]]; return true;
}
const rxBusy=p=>!!p.gs&&motGestOn(p.gs), rxFree=p=>p.state==='idle'&&!(p.y>0.02)&&!(p.hang>0)&&!(p.fall>0)&&!(p.stumbleT>0)&&!p.passW;
// places for a hand, seen from him, in body heights: [time, side, height, front, the way the palm looks, the way the elbow points]
const RXP={ wag:[[0,.18,.70,.16,-.1,.1,1,.35,-.9,.1],[.24,.232,.910,.118,-.12,.05,1,.40,-.9,.12],[.43,.128,.915,.122,.12,.05,1,.40,-.9,.12],[.62,.232,.910,.118,-.12,.05,1,.40,-.9,.12],[.81,.128,.915,.122,.12,.05,1,.40,-.9,.12],[1.00,.232,.910,.118,-.12,.05,1,.40,-.9,.12],[1.19,.128,.915,.122,.12,.05,1,.40,-.9,.12],[1.55,.18,.90,.12,0,.05,1,.40,-.9,.12]],
  pump:[[0,.16,.66,.14,-.9,.1,0,.3,-.7,-.7],[.28,.158,.875,.255,-.55,.1,-.8,.38,-.9,-.1],[.36,.158,.885,.255,-.55,.1,-.8,.38,-.9,-.1],[.53,.155,.70,.13,-.85,.35,-.2,.25,-.55,-.8],[.68,.15,.725,.15,-.85,.35,-.2,.25,-.6,-.75],[.96,.15,.71,.14,-.85,.35,-.2,.25,-.6,-.75]], pump2:[[0,.16,.66,.14,-.9,.1,0,.3,-.7,-.7],[.25,.158,.84,.24,-.6,.2,-.75,.38,-.9,-.2],[.41,.155,.70,.13,-.85,.35,-.2,.25,-.55,-.8],[.58,.158,.84,.24,-.6,.2,-.75,.38,-.9,-.2],[.74,.155,.70,.13,-.85,.35,-.2,.25,-.55,-.8],[1.0,.15,.71,.14,-.85,.35,-.2,.25,-.6,-.75]],
  fists:[[0,.18,.68,.19],[.38,.172,1.12,.08],[.50,.165,1.19,.04],[.70,.175,1.11,.07],[.85,.165,1.19,.04],[1.45,.175,1.15,.05]], crowd:[[0,.21,.54,.18],[.32,.26,.80,.18],[.54,.24,.56,.18],[.82,.26,.82,.18],[1.04,.24,.58,.18],[1.40,.26,.82,.18]], chest:[[0,.13,.66,.20,0,.1,-1,.5,-.8,-.2],[.24,-.022,.765,.108,0,.05,-1,.75,-.65,.05],[.40,.03,.755,.20,0,.05,-1,.70,-.70,0],[.55,-.022,.765,.108,0,.05,-1,.75,-.65,.05],[.72,.04,.745,.20,0,.05,-1,.65,-.75,0],[1.0,.13,.70,.18,-.6,.2,-.6,.35,-.8,-.4]] };   // ch below: the place goes along with the chest
// both hands at once: fists up over the head, palms that lift the crowd, hands on the head of one who cannot believe it
const RXB={ fists:{firm:true,ch:1,path:'fists',nx:-.45,ny:.05,nz:.85,pole:[.95,.05,.05],hand:'fist',T:1.5,up:.30,dn:.44}, crowd:{firm:.7,ch:1,path:'crowd',nx:-.05,ny:1,nz:.12,pole:[.8,-.7,-.3],hand:'open',T:1.45,up:.28,dn:.42}, head:{head:1,x:.046,y:.105,z:-.004,nx:-.62,ny:-.78,nz:-.05,pole:[.96,.10,.22],hand:'flat',T:1.5,up:.34,dn:.44} };
function rxBoth(p,name,o={}){ const g=RXB[name]; for(let i=0;i<2;i++) rxHand(p,i,{loc:!g.head,head:g.head,ch:g.ch,firm:g.firm,path:g.path,x:g.x,y:g.y,z:g.z,nx:g.nx,ny:g.ny,nz:g.nz,pole:g.pole.slice(),hand:g.hand,w:1,up:g.up,dn:g.dn,t1:game.time+(o.T||g.T)}); }
function rxShow(p,g){   // by its name: with one hand, with both, or with the whole body
  if(g==='pump') rxHand(p,0,{loc:true,ch:1,firm:true,x:.17,y:.585,z:.14,nx:-.85,ny:.1,nz:-.5,pole:[.25,-.6,-.8],w:.62,up:.30,dn:.44,hand:'fist',t1:game.time+.90});   // the other fist closes with it
  if(g==='pump') rxHand(p,1,{loc:true,ch:1,firm:true,path:Math.random()<.3?'pump2':'pump',nx:0,ny:0,nz:-1,pole:[.3,-.7,-.7],w:1,up:.26,dn:.42,hand:'fist',t1:game.time+.98});
  else if(g==='chest') rxHand(p,1,{loc:true,ch:1,firm:true,path:'chest',nx:0,ny:0,nz:-1,pole:[.75,-.65,.05],w:1,up:.24,dn:.42,hand:'fist',t1:game.time+.98});
  else if(g==='three') rxUp(p,1,'three',1.35); else if(g==='crowd') rxBoth(p,'crowd'); else if(g==='up') rxBoth(p,'fists',{T:1.2}); else if(g==='clap') rxClap(p);
  else if(g==='fists'){ rxPlay(p,'wide',{full:true,rate:.72,hand:'fist'}); rxBoth(p,'fists'); } else if(g==='leap'){ rxPlay(p,'leap',{full:true}); rxBoth(p,'fists',{T:1.4}); } else if(g==='hands'){ rxPlay(p,'damn',{full:true}); rxBoth(p,'head'); } else rxPlay(p,g,{full:true});
}
// what the back does with it: [time, bend forward, turn towards the left]
const RXT={ pump:[[0,0,0],[.28,-.05,.10],[.53,.17,-.05],[.72,.12,-.04],[1.06,0,0]], pump2:[[0,0,0],[.25,-.03,.08],[.41,.13,-.04],[.58,-.01,.07],[.74,.17,-.05],[1.1,0,0]], chest:[[0,0,0],[.24,-.07,.05],[.40,.02,.02],[.55,-.08,.05],[.74,0,0],[1.06,0,0]], fists:[[0,.05,0],[.40,-.10,0],[.70,-.04,0],[.87,-.11,0],[1.45,-.05,0]], crowd:[[0,.10,0],[.32,-.03,0],[.54,.08,0],[.82,-.04,0],[1.04,.07,0],[1.4,-.03,0]] }, _rxt=[0,0];
// Hands that clap: palm on palm, the left one a little lower and looking up, the right one from above. t: how long one clap takes, n: how many, w: how far each hand swings out. (In the captured clap the hands never part, they shake together: on these men
// they went through each other by six centimetres.)
const RXC={ clap:{t:.34,n:6,w:.072}, clap2:{t:.47,n:4,w:.100} };
for(const k in RXC){ const {t,n,w}=RXC[k], T=RXC[k].T=.24+n*t, B=RXT[k]=[[0,0,0]]; for(const s of [1,-1]){ const L=RXP[s>0?k:k+'L']=[], at=(d,g,nz)=>L.push([d,g*.9,.688+s*.42*g,.200-g*.10,-.9,-s*.42,nz]);   // s: 1 the right hand, -1 the left; g: how far it is from where they meet
    at(0,w*1.5,.35); for(let i=0;i<n;i++){ const c=.24+i*t; at(c,w,.30); at(c+t*.36,.0022,.02); at(c+t*.46,.0022,.02); } at(T+.1,w*1.4,.35); }
  for(let i=0;i<n;i++) B.push([.24+i*t,-.02,0],[.24+(i+.42)*t,.035,.012]); B.push([T+.2,0,0]); }
function rxClap(p){ const k=(+p.num||0)%3&&Math.random()<.75?'clap':'clap2'; for(let i=0;i<2;i++) rxHand(p,i,{loc:true,ch:1,path:i?k:k+'L',nx:-1,ny:0,nz:0,pole:i?[.85,-.50,-.12]:[.60,-.80,-.10],hand:'clap',w:1,up:.24,dn:.42,t1:game.time+RXC[k].T}); }
function rxTrunk(p){ const q=p.rc&&(p.rc[1]&&p.rc[1].path?p.rc[1]:p.rc[0]), B=q&&RXT[q.path]; if(!B||p.gs&&p.gs.full) return null; motBend(B,game.time-q.t0,_rxt); return _rxt; }
function rxHand(p,i,q){ const R=p.rc||(p.rc=[null,null]); q.t0=game.time; R[i]=q; }
function rxUp(p,i,hand,T){ rxHand(p,i,{loc:true,ch:1,x:.115,y:1.21,z:.03,nx:0,ny:.05,nz:1,pole:[.9,-.2,.25],w:1,up:.26,dn:.40,hand,t1:game.time+T}); }
function rxClear(p){ p.gs=null; p.rc=null; p.re=null; p.face=null; p.eye=null; }
function rxGo(p,x,z,v){ const dx=x-p.x, dz=z-p.z, d=Math.hypot(dx,dz); if(d<.18){ p.desire.mag=0; return d; } p.desire.x=dx/d; p.desire.z=dz/d; p.desire.sprint=false; p.desire.mag=clamp(v/((3.2+p.a.speed*.012)*.95),0,1)*Math.min(1,d/.55); return d; }

// ---------- what happened, and who does what now ----------
function rxSpots(){   // where everybody will stand when play goes on: they are on their way there already
  const M=new Map(), N=game.next, F=game.pendingFT, put=(p,x,z)=>M.set(p,{x,z});
  if(F){ const o=F.o, O=game.teams[o.team].filter(q=>q!==o), D=game.teams[1-o.team], a=[[2.75,3.4],[-2.75,3.4],[0,9.7],[-6,6.2]], d=[[2.75,2.5],[-2.75,2.5],[2.75,4.3],[-4.6,8.8],[4.6,8.8]]; put(o,0,6.0); O.forEach((q,i)=>put(q,...a[i%4])); D.forEach((q,i)=>put(q,...d[i%5])); return M; }
  if(!game.full){ const O=game.teams[N]||[], D=game.teams[1-N]||[], at=game.size===1?[[0,10.4]]:[[0,10.4],[-5.7,6.6],[5.7,6.6]]; O.forEach((p,i)=>put(p,...at[i%3])); D.forEach((p,i)=>{ const [x,z]=at[i%3], hx=RIM.x-x, hz=RIM.z-z, l=Math.hypot(hx,hz); put(p,x+hx/l*1.4,z+hz/l*1.4); }); return M; }
  const back=RX.ev&&RX.ev.made, X=[0,-4.4,4.4,-2.2,2.2]; for(const t of [0,1]) game.teams[t].forEach((p,i)=>{ if(back) t===N?put(p,X[i%5],i?7+2.2*i:4.6):put(p,X[i%5]*.8,Math.max(p.z+7,17+i%3*2)); else put(p,p.x*.85,clamp(p.z+(t===N?.6:1.4),1.5,26)); });
  return M;
}
function rxScore(s,kind,big,assist){   // a basket: kind dunk, oop, layup, shot, three; big 0..3
  if(game.mode!=='game'||!MOT.ready||!(MOT.byTag.E||[]).length) return; const P=game.players, d=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z), mates=P.filter(p=>p.team===s.team&&p!==s), foes=P.filter(p=>p.team!==s.team), sty=(+s.num||0)%3;
  for(const p of P) rxClear(p); const E=RX.ev={what:'score',made:true,kind,s,t0:game.time,big,cam:[s],win:game.over}; E.spots=rxSpots();
  const win=game.over, near=mates.slice().sort((a,b)=>d(a,s)-d(b,s)), c0=assist&&d(assist,s)<6.5?assist:near[0], m=c0&&d(c0,s)<6.5?c0:null, r=Math.random();   // only somebody near enough comes over
  let g=win?'leap':kind==='dunk'||kind==='oop'?(sty===0?'flex':sty===1?'wide':r<.5?'flex':'fists'):kind==='three'?(big>=2?(sty===1?'crowd':sty===2?'fists':r<.5?'crowd':'fists'):r<.52?'three':r<.8?'pump':'chest'):assist?(r<.7?'point':'pump'):r<.38?'pump':r<.54?'chest':r<.68?'clap':'';
  if(game.pendingFT) g=sty===1?'wide':'flex'; s.re={k:'hero',g,a:assist,five:!!m&&!win};
  RX.five=m&&!win?{a:s,b:m,st:0,t0:game.time}:null; for(const p of mates) p.re={k:win?'mob':p===m?'mate':'glad',r:Math.random(),w:rand(0,.35)};
  const beat=foes.slice().sort((a,b)=>d(a,s)-d(b,s))[0], get=foes.filter(p=>p!==beat&&!isUser(p)).sort((a,b)=>d(a,RIM)-d(b,RIM))[0]||(beat&&!isUser(beat)&&foes.length===1?beat:null);
  for(const p of foes) p.re={k:win?'lost':p===beat&&(big>0||r<.45)&&p!==get?'beaten':p===get&&!game.pendingFT?'ball':'go',r:Math.random(),w:rand(.05,.4)}; if(beat&&beat.re.k==='beaten') E.cam.push(beat); if(m) E.cam.push(m);
  if(kind==='three') rxRef('made3',RX.r3&&{who:RX.r3}); RX.r3=null; if(win) for(const p of mates){ E.cam.push(p); p.exh=false; }
}
function rxWhistle(kind,o={}){   // play is stopped: foul (d did it to q), out, 24, 3s, stop, no
  if(game.mode!=='game'||!MOT.ready||!(MOT.byTag.E||[]).length) return; for(const p of game.players) rxClear(p); RX.five=null; RX.r3=null; const E=RX.ev={what:'stop',kind,t0:game.time,s:null,cam:null}; E.spots=rxSpots(); const {d,q}=o, at=d||q||game.ball;
  for(const p of game.players) p.re={k:'go',r:Math.random(),w:rand(.1,.6),v:1.3,hips:Math.random()<.45};
  if(d){ const r=Math.random(); d.re={k:'fouler',g:r<.45?'shrug':r<.68?'argue':r<.88?'hand':'',r,w:.12}; E.cam=[d]; } if(q){ q.re={k:'fouled',r:Math.random(),w:.2}; if(E.cam) E.cam.push(q); }
  if(kind!=='foul'&&!d){ const h=o.loser; if(h){ const r=Math.random(); h.re={k:'fouler',g:r<.34?'damn':r<.64?'hands':r<.85?'shrug':'',r,w:.1}; } }
  { const h=game.ball.holder; if(h&&h.letGo&&h.re) h.re.w=Math.max(h.re.w||0,h.letGo-game.time+.12); }   // first the ball has to go
  if(!(kind==='foul'&&game.time-(RX.sigT??-9)<2.5)) rxRef(kind,{x:at.x,z:at.z,to:o.to,charge:o.charge});
}
function rxEnd(who){   // the horn, or a free throw that wins it (who made it): the winners run to the one who carried them, the others can hardly believe it
  const t=game.score[0]>game.score[1]?0:1; if(!MOT.ready||!(MOT.byTag.E||[]).length) return; const L=game.teams[t].slice().sort((a,b)=>b.stats.pts-a.stats.pts), s=who||L.find(p=>rxFree(p))||L[0]; for(const p of game.players) rxClear(p);
  { const h=game.ball.holder; if(h) h.letGo=game.time+(h.team===t?.05:.35); }   // the ball: up into the air, or it is simply dropped
  RX.five=null; const E=RX.ev={what:'end',s,t0:game.time,big:3,win:true,cam:game.teams[t].slice()}; E.spots=rxSpots(); s.re={k:'hero',g:'leap',r:0}; for(const p of game.players) if(p!==s) p.re={k:p.team===t?'mob':'lost',r:Math.random(),w:rand(0,.4)}; for(const p of L) p.exh=false;   // whoever has won is not tired
}
function rxRef(kind,o){   // the signal of the referee who is nearest to it
  const R=(game.refs||[]).filter(r=>r.rig); if(!R.length) return; const r=o&&o.who||R.slice().sort((a,b)=>Math.hypot(a.x-(o?o.x:0),a.z-(o?o.z:0))-Math.hypot(b.x-(o?o.x:0),b.z-(o?o.z:0)))[0]; r.gs=null; r.rc=null; r.sig=null;
  if(kind==='foul'){ rxUp(r,1,'fist',o.charge?1.0:1.35); if(o.charge) r.sig={t:game.time+.95,k:'rpush'}; }
  else if(kind==='out'){ rxUp(r,1,'flat',.55); r.sig={t:game.time+.60,k:'dir',to:o.to}; } else if(kind==='24') rxPlay(r,'r24'); else if(kind==='3s') rxPlay(r,'r3'); else if(kind==='no') rxPlay(r,'rno'); else if(kind==='made3'){ rxUp(r,1,'three',1.35); rxUp(r,0,'three',1.35); } else if(kind==='stop') rxUp(r,1,'flat',1.1);
}
function rxShot(three){   // a three is on its way: the trailing referee puts one arm up and keeps it there until it is decided
  if(game.mode!=='game'||!MOT.ready||!three||!game.refs) return; const r=game.refs.find(q=>q.role===1)||game.refs[1]; if(!r||!r.rig||r.gs) return; RX.r3=r; rxUp(r,1,'three',9);
}

// ---------- step by step ----------
function deadAI(p,dt){   // where he goes and what he does; called for everybody the thumb does not steer
  const E=RX.ev, e=p.re, b=game.ball, F=RX.five; p.face=null; p.eye=null; if(!E||!e||game.mode!=='game') return; const t=game.time-E.t0-(e.w||0), spot=E.spots.get(p)||p, left=game.dead-.34; if(!rxFree(p)) return;
  if(p.gs&&p.gs.full&&rxBusy(p)){ if(e.cam) p.face=rxCam(p); else if(e.k==='fouler') p.face=e.ref||null; else if(p===E.s) p.face=rxCam(p); if(p.face) p.eye=e.k==='fouler'&&!e.cam?rxEye(p.face):{x:p.face.x,z:p.face.z,y:2.6}; return; }
  if(F&&(F.a===p||F.b===p)&&F.st<3&&(p!==E.s||e.did)){ if(rxMeet(p,F)) return; }
  if(e.k==='hero'){
    if(!e.did){ if(t<(E.kind==='dunk'||E.kind==='oop'?.05:.10)) return; e.did=true; e.t=game.time; const g=e.g; if(g==='point'){ if(e.a) e.pt=game.time+1.0; } else if(g) rxShow(p,g); if(rxBusy(p)&&p.gs.full) return; }
    if(e.pt){ const a=e.a, y=a&&Math.atan2(a.x-p.x,a.z-p.z), d=a?angDiff(p.yaw,y):0; if(game.time<e.pt&&a){ const c=Math.cos(p.yaw), s=Math.sin(p.yaw), sx=p.x-.09*p.h*c, sz=p.z+.09*p.h*s; if(d<.7&&d>-1.9) rxPoint(p,1,sx,sz,y,.06); p.face=a; p.eye=rxEye(a); } else e.pt=0; }   // only as far across himself as an arm goes
    if(e.look>game.time){ p.face=rxCam(p); p.eye={x:p.face.x,z:p.face.z,y:2.4}; rxGo(p,spot.x,spot.z,1.1); return; } if(E.win){ const u=game.time-e.t; p.face=rxCam(p); p.eye={x:p.face.x,z:p.face.z,y:2.2}; if(u>(e.n||1.5)&&!rxBusy(p)&&!p.rc){ e.n=u+1.6; e.m=(e.m||(+p.num||0))+1; rxShow(p,['flex','fists','wide'][e.m%3]); } return; } if(e.cam){ p.face=rxCam(p); p.eye={x:p.face.x,z:p.face.z,y:1.9}; if(E.big>=1&&game.time-e.t>(e.n||1.45)&&!rxBusy(p)&&!p.rc){ e.n=9; rxShow(p,['flex','fists','wide'][(+p.num||0)%3]); } rxGo(p,spot.x,spot.z,2.3); return; }   // while the picture is on him
    rxGo(p,spot.x,spot.z,e.g==='three'?2.2:2.7); if(e.g==='three'&&game.time-e.t<1.3) p.face=RIM; return; }
  if(e.k==='mate'||e.k==='glad'){ if(t<0) return; if(!e.did){ e.did=true; if(e.k==='glad'||!F||F.st>2) rxShow(p,E.big>=2&&e.r<.45?'up':e.r<.76?'clap':'pump'); } const s=E.s; p.eye=rxEye(s); rxGo(p,spot.x,spot.z,e.k==='mate'?2.6:1.9); return; }
  if(e.k==='mob'){ const s=E.s, d=Math.hypot(s.x-p.x,s.z-p.z), g=e.at, l=g?Math.hypot(g.x-p.x,g.z-p.z):0; p.face=s; p.eye=rxEye(s); if(!e.did&&t>0){ e.did=true; rxShow(p,e.r<.6?'up':'clap'); } else if(e.did&&!rxBusy(p)&&(g?l<.45:d<2.2)){ rxShow(p,e.r<.5?'leap':'clap'); e.r=Math.random(); } if(g){ const v=mobRun(l); if(l<=.22) p.desire.mag=0; else { rxGo(p,g.x,g.z,v); if(v>3.6){ p.desire.sprint=true; p.desire.mag=Math.min(1,v/(5.3+p.a.speed*.016)); } } } else if(d>1.25) rxGo(p,s.x,s.z,4.0); return; }   // at: his place beside or behind him, so that the camera sees them all (cutMob)
  if(e.k==='beaten'){ if(t<0) return; if(!e.did){ e.did=true; rxShow(p,e.r<.30?'damn':e.r<.62?'hands':'shrug'); return; } rxGo(p,spot.x,spot.z,1.7); return; }
  if(e.k==='lost'){ if(t<0) return; if(!e.did){ e.did=true; if(!e.at){ rxShow(p,e.r<.62?'hands':'damn'); return; } } if(e.at&&rxGo(p,e.at.x,e.at.z,1.8)>.4) return; if(!rxBusy(p)) rxPlay(p,'hips',{full:true,T:6}); return; }   // at: out of the picture of the winner (cutMob)
  if(e.k==='ball'){ if(b.holder===p){ if(!e.got) e.got=game.time; if(game.time-e.got>.45) rxGo(p,game.full?1.2:spot.x*.6,game.full?-.35:Math.min(spot.z,p.z+3),1.9); return; } if(b.holder){ e.k='go'; return; }
    const y=b.y, T=.30, x=b.x+b.vx*T, z=b.z+b.vz*T, D=rxGo(p,clamp(x,-7.4,7.4),clamp(z,.35,courtLen()-.4),3.1); if(D<.18) p.desire.mag=0; p.face=b; if(t>.55&&b.vy<3.5&&y<1.15*p.h*.62+.35&&y>.05&&Math.hypot(b.x-p.x,b.z-p.z)<.62&&left>.25) rxPick(p); return; }
  if(e.k==='fouler'){ const r=e.ref||(e.ref=(game.refs||[]).slice().sort((a,c)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(c.x-p.x,c.z-p.z))[0]); if(t<0) return; if(!e.did){ e.did=true; const g=e.g; if(g==='hand') rxUp(p,1,'open',1.0); else if(g) rxShow(p,g); if(g&&g!=='hand'&&r&&g!=='damn'&&g!=='hands'){ p.face=r; p.eye=rxEye(r); } if(e.cam) p.face=rxCam(p); if(g) return; } if(e.cam){ p.face=rxCam(p); p.eye={x:p.face.x,z:p.face.z,y:1.8}; } if(!rxBusy(p)&&!(p.rc&&p.rc[1])){ if(!e.h&&e.r<.6){ e.h=true; rxPlay(p,'hips',{T:3}); } rxGo(p,spot.x,spot.z,1.25); } else if(!e.cam&&r&&(e.g==='argue'||e.g==='shrug')){ p.face=r; p.eye=rxEye(r); } return; }
  if(e.k==='fouled'){ if(e.cam){ p.face=rxCam(p); p.eye={x:p.face.x,z:p.face.z,y:1.8}; } if(t<0) return; if(!e.did){ e.did=true; if(b.holder===p); else if(e.r<.35) rxShow(p,'clap'); else if(e.r<.55) rxShow(p,'pump'); } rxGo(p,spot.x,spot.z,1.6); return; }
  if(t<0) return; if(e.hips&&!e.did&&t>.25&&b.holder!==p){ e.did=true; rxPlay(p,'hips',{T:4}); } rxGo(p,spot.x,spot.z,e.v||2.3);
}
function rxCam(p){ const k=p.re&&p.re.cam; if(k){ const a=k.a-(game.flip?Math.PI:0); return {x:p.x+Math.sin(a)*4,z:p.z+Math.cos(a)*4}; } const c=camera3?camera3.position:{x:12,z:7}, x=game.flip?-c.x:c.x, z=game.flip?28-c.z:c.z; return {x:p.x+(x-p.x)*.8+((+p.num||0)%5-2)*1.1,z:p.z+(z-p.z)*.8}; }   // he shows it to the people on the side of the cameras
function rxFocus(){   // whom the camera looks at while play is stopped; near: how close it may come (share of the full lens)
  const E=RX.ev; if(!E||!E.cam||!E.cam.length||!game.ball||game.ball.state!=='dead'||game.time-E.t0<.16||!game.over&&game.dead<.30) return null; E.near=E.win?.46:E.what==='stop'?.58:E.big>=1||game.pendingFT?.44:.56; return E;
}
const rxEye=q=>({x:q.x,z:q.z,y:(q.y||0)+.92*q.h});
function rxPoint(p,i,sx,sz,y,up){ const l=.35*p.h, q=p.rc&&p.rc[i]&&p.rc[i].pt?p.rc[i]:null, o=q||{pt:true,firm:1,w:1,up:.24,dn:.36,hand:'point',pole:[.8,-.45,-.1]}; o.x=sx+Math.sin(y)*l; o.z=sz+Math.cos(y)*l; o.y=(.84+up)*p.h; o.nx=-Math.cos(y)*.25; o.nz=Math.sin(y)*.25; o.ny=-.95; o.t1=game.time+.06; if(!q) rxHand(p,i,o); }
function rxPick(p){ const b=game.ball, c=Math.cos(p.yaw), s=Math.sin(p.yaw), dx=b.x-p.x, dz=b.z-p.z; rxClear2(p); p.grab={x:clamp(dx*c-dz*s,-.6,.6),y:clamp(b.y-p.y,.2,1.3*p.h),z:clamp(dx*s+dz*c,-.2,.75),t:game.time}; p.catchT=Math.max(p.catchT||0,.4); p.passAnim=0; b.holder=p; p.holdT=0; p.letGo=0; }   // for the eye only: whose ball it is next was decided by the whistle
function rxClear2(p){ p.gs=null; p.rc=null; }
// Two men walk towards each other, each keeps the other on his right, and the right hands meet. Both arms follow the two halves of one captured high five.
function rxMeet(p,F){
  const q=F.a===p?F.b:F.a, dx=q.x-p.x, dz=q.z-p.z, D=Math.hypot(dx,dz)||1, ux=dx/D, uz=dz/D; p.face=q; p.eye=rxEye(q);
  if(F.st===0){ if(p===F.a&&!F.ready) F.ready=game.time; const v=F.ready?2.5:2.9; if(D>1.5) rxGo(p,q.x+uz*.42,q.z-ux*.42,v); else p.desire.mag=0; return true; }
  if(F.st===1||F.st===2){ const T=Math.max(.05,F.tc-game.time), k=F.a===p?-1:1, tx=F.cx+F.ux*k*.50+(F.a===p?1:-1)*F.uz*.20, tz=F.cz+F.uz*k*.50-(F.a===p?1:-1)*F.ux*.20, d=Math.hypot(tx-p.x,tz-p.z); rxGo(p,tx,tz,clamp(d/T,.4,3.4)); if(d>.18&&d<.55) p.desire.mag=clamp(d/T/4,0,1); return true; }
  return false;
}
function rxFive(){
  const F=RX.five; if(!F||F.st>2) return; const a=F.a, b=F.b, dx=b.x-a.x, dz=b.z-a.z, D=Math.hypot(dx,dz)||1, left=game.dead-.30, now=game.time;
  if(F.st===0){ if(!F.ready||!rxFree(a)||!rxFree(b)) return; const run=Math.max(1.6,-((b.vx-a.vx)*dx+(b.vz-a.vz)*dz)/D), T=Math.max(.52,(D-1.08)/run); if(T+.1>left){ if(D/5+.4>left){ F.st=9; if(b.re) b.re.k='glad'; } return; } if(T>.74||D>4.4) return;
    F.st=1; F.tc=now+T; F.ux=dx/D; F.uz=dz/D; const w=.5; F.cx=a.x+dx*w; F.cz=a.z+dz*w; for(const [p,g] of [[a,'fiveA'],[b,'fiveB']]){ p.rc=null; const G=RXG[g]; rxPlay(p,g,{f:[Math.max(0,G.hit-30*T),G.f[1]],rate:Math.min(1,G.hit/(30*T))}); } return; }
  const T=F.tc-now; for(const p of [a,b]) if(!rxFree(p)||isUser(p)&&input.mag>.5){ F.st=9; for(const q of [a,b]) q.rc=null; return; }
  const sh=p=>{ const c=Math.cos(p.yaw), s=Math.sin(p.yaw); return [p.x-.10*p.h*c,p.z+.10*p.h*s]; }, A=sh(a), B=sh(b), X=(A[0]+B[0])/2, Z=(A[1]+B[1])/2, y=.965*Math.min(a.h,b.h)+.01, L=Math.hypot(B[0]-A[0],B[1]-A[1])||1, nx=(B[0]-A[0])/L, nz=(B[1]-A[1])/L;
  if(F.st===1&&T<.2){ F.st=2; for(const p of [a,b]) rxHand(p,1,{firm:.6,w:1,up:.19,dn:.26,hand:'flat',pole:[.55,-.8,-.05]}); }
  if(F.st===2){ const e=.014+(T>0?T*1.7:-T*2.2); for(const [p,k] of [[a,1],[b,-1]]){ const o=p.rc&&p.rc[1]; if(o){ o.x=X-nx*k*e; o.z=Z-nz*k*e; o.y=y-(T<0?-T*1.2:T*.35); o.nx=nx*k; o.nz=nz*k; o.ny=.05; } } if(T<=0&&!F.hit){ F.hit=true; if(L<1.45) sSlap({x:X,y,z:Z}); } if(T<-.05){ F.st=3; for(const p of [a,b]) p.rc=null; } }   // the hands come together from a quarter of a metre apart, meet, and part again at once
}
function rxTick(dt){   // after everybody has moved
  const b=game.ball; if(!b||game.mode!=='game') return; const all=game.players.concat(game.refs||[]), live=b.state!=='dead';
  { const h=b.holder; if(h&&!live&&h.letGo&&game.time>=h.letGo&&h.state==='idle'&&!(h.y>.02)){ h.letGo=0; b.holder=null; b.vx=h.vx*.5+rand(-.5,.5); b.vz=h.vz*.5+rand(-.5,.5); b.vy=.5; const E=RX.ev; if(E&&E.what==='end'&&h.team===E.s.team){ b.vy=8.4+rand(0,1.2); b.vx=h.vx*.4+Math.sin(h.yaw)*.9; b.vz=h.vz*.4+Math.cos(h.yaw)*.9; } } }   // no longer theirs: he lets it bounce away
  if(live&&RX.ev){ RX.ev=null; RX.five=null; for(const p of game.players) rxClear(p); }
  for(const p of all){ const G=p.gs; if(G){ if(!motGestOn(G)) p.gs=null; else if(G.full&&!G.stay&&(p.desire&&p.desire.mag>.12||Math.hypot(p.vx,p.vz)>.9)) G.full=false; } const R=p.rc; if(R){ for(let i=0;i<2;i++) if(R[i]&&R[i].t1<game.time) R[i]=null; if(!R[0]&&!R[1]) p.rc=null; } }
  for(const r of game.refs||[]) if(r.sig&&game.time>=r.sig.t){ const g=r.sig; r.sig=null; if(g.k==='dir'){ const y=!game.full?Math.atan2(-r.x,7-r.z):g.to?Math.PI:0; rxPoint(r,1,r.x-.09*r.h*Math.cos(r.yaw),r.z+.09*r.h*Math.sin(r.yaw),y,.10); r.rc[1].t1=game.time+.95; r.rc[1].hand='flat'; } else rxPlay(r,g.k); }
  if(RX.r3&&!(b.state==='shot'&&b.three)&&b.state!=='dead'){ RX.r3.rc=null; RX.r3=null; }   // no good: the arm comes down
  rxFive();
}
