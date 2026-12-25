// Faces. Seven expressions (tools/human/face.py) are mixed on the graphics chip: a laugh is a smile with the mouth open, a roar is effort with the
// mouth open, somebody out of breath opens it a little with every breath. Here it is decided what each face shows and where its eyes look.
'use strict';
const FX={blink:0,smile:1,effort:2,open:3,brow:4,press:5,blow:6,n:7}, FX_N=1.6/127, FACE_Y=.52, FACE_UP=.30, FACE_DN=.42;   // how far the eyes turn, radians
// A modelled eye turns as a ball behind lids that stay where they are: turned as far as a photo head slides its painted iris, the iris left the opening and a blank white eye was left. A man's eyes go
// some 18 degrees to the side and 12 down before his head follows, and the upper lid comes down with them (lid: how much of its way for every radian), so that no white shows above the iris.
const FACE_OWN={y:.32,up:.12,dn:.22,lid:1.25};
const _fa=new THREE.Vector3(), _fb=new THREE.Vector3(), _fq=new THREE.Quaternion();

// ---------- the table of offsets, as a picture for the graphics chip ----------
function faceTable(F){   // F: file of the character
  const M=F.meta.fx; if(!M) return null; const N=M.n, K=M.names.length, d=F.raw('fx'), C=Math.floor(2048/(K*2)), W=C*K*2, H=Math.ceil(N/C), T=new Uint8Array(W*H*4).fill(128);
  for(let r=0;r<K*6;r++){ let v=0; for(let i=0;i<N;i++){ v=(v+d[r*N+i])<<24>>24; const k=(r/6)|0, c=r%6; T[(((i/C)|0)*W+(i%C)*K*2+k*2+(c>2?1:0))*4+c%3]=v+128; } }
  const t=new THREE.DataTexture(T,W,H,THREE.RGBAFormat,THREE.UnsignedByteType); t.needsUpdate=true;
  return {names:M.names,far:M.far.map(x=>x/127),u:{tFx:{value:t},uFx:{value:Array.from({length:9},()=>new THREE.Vector2())},uFxC:{value:new THREE.Vector2(C,K)},uGaze:{value:new THREE.Vector2()},uOpen:{value:0},uEye:{value:new THREE.Vector3(...M.eye)},uLid:{value:0},uRest:{value:new THREE.Vector2()}}};
}
const FACE_PARS=`attribute float aFx; uniform sampler2D tFx; uniform vec2 uFx[9],uFxC; vec3 fxP,fxN;
void fxSum(){ fxP=fxN=vec3(0.); if(aFx<.5||uFxC.x<.5) return; int i=int(aFx+.5)-1,c=int(uFxC.x+.5),y=i/c,x=(i-y*c)*int(uFxC.y+.5)*2;
  for(int k=0;k<9;k++){ if(uFx[k].x==0.) continue; fxP+=(texelFetch(tFx,ivec2(x+k*2,y),0).xyz*255.-128.)*uFx[k].x; fxN+=(texelFetch(tFx,ivec2(x+k*2+1,y),0).xyz*255.-128.)*uFx[k].y; } }`;
const FACE_NONE={tFx:{value:null},uFx:{value:Array.from({length:9},()=>new THREE.Vector2())},uFxC:{value:new THREE.Vector2()},uGaze:{value:new THREE.Vector2()},uOpen:{value:1},uEye:{value:new THREE.Vector3(.0168,.939,.07)},uLid:{value:0},uRest:{value:new THREE.Vector2()}};
const faceUni=M=>{ const C=M&&HUM.ch[M.key]; return C&&C.fx?C.fx.u:FACE_NONE; };
const STAR_FX=[1,.35,.12,.5,.15,.2,.3];   // a photo head stays the face in the photo: he blinks, breathes and looks about, and hardly pulls a face
function faceShow(R){   // the numbers of this face go to the shader
  const F=R.face, X=R.C.fx; if(!F||!X) return; const S=R.C.M.star?STAR_FX:null; for(let k=0;k<7;k++){ const w=F.w[k]*(S?S[k]:1); X.u.uFx.value[k].set(Math.abs(w)<.004?0:w*X.far[k],w*FX_N); } X.u.uGaze.value.set(F.w[7],F.w[8]); X.u.uLid.value=F.w[0]; X.u.uOpen.value=S?clamp(F.w[3]*S[3]*4+F.w[1]*S[1]*2.4-.12,0,1):clamp(F.w[3]*4+F.w[1]*2.4+F.w[2]*1.8-.12,0,1);
  if(X.names.length>7) for(let k=7;k<9;k++) X.u.uFx.value[k].set(clamp(F.w[k]*.7,-.24,.24)*X.far[k],0);   // photo heads: the painted iris slides between the lids
}

// ---------- what it shows ----------
function faceNew(p){ const s=(p.num||p.idx||1)*7.31%1; return {w:new Float32Array(9),to:new Float32Array(7),tb:rand(.5,4),bl:-1,br:0,ph:s*6,sx:0,sy:0,ts:0,tk:rand(3,9),talk:0,hit:0,cool:s,yaw:0,roar:0}; }
function faceMood(p,F,t){   // the expression he is on his way to
  const W=F.to.fill(0), st=p.state, e=p.re, b=game.ball, v=Math.hypot(p.vx||0,p.vz||0), has=b&&b.holder===p, live=b&&b.state!=='dead', add=(k,a)=>{ W[FX[k]]+=a; };
  if(p.coach){ if(p.glad>0) add('smile',.75*p.glad); else { add('effort',.16); if(t>(F.cry||0)){ F.cry=t+rand(4,11); F.say=t+rand(.8,2.2); } if(t<F.say){ add('open',.30+.35*Math.abs(Math.sin(t*9.5+Math.sin(t*4.1)*2.))); add('effort',.20); } else add('press',.25); } return W; }   // he calls out to his men every few seconds
  if(p.ref){ if(F.wh>0) add('blow',.9); else if(p.gs) add('press',.25); return W; }
  if(p.fall>0||p.stumbleT>0){ add('effort',.55); add('brow',.35); add('open',.35); return W; }
  { const c=typeof claFace==='function'?claFace(p):0; if(c>.03){ add('effort',.85*c); add('blink',.45*c); add('open',.22*c); if(c>.45) return W; } if(p.clS>.35) add('effort',.32); }   // somebody has run into him: it shows; and who goes in with his shoulder clenches his teeth
  if(p.hang>0){ add('effort',.55); add('open',.85); F.roar=t+.5; return W; }
  if(st==='dunk'){ add('effort',.85); add('open',.30); return W; }
  if(st==='layup'){ add('effort',.40); add('press',.25); return W; }
  if(st==='shoot'){ add('press',p.released?.30:.55); add('brow',p.released?.25:0); return W; }
  if(st==='jump'||p.tip){ add('effort',.62); add('open',.30); return W; }
  if(st==='steal'){ add('effort',.38); add('press',.25); return W; }
  if(e&&!live){
    const on=t-(RX.ev?RX.ev.t0:t)-(e.w||0), big=RX.ev?RX.ev.big||0:0;
    if(e.k==='hero'){ const g=e.g, r=g==='flex'||g==='wide'||g==='pump'||g==='leap'||g==='fists'||g==='chest'; if(r&&on<1.5){ add('effort',.62); add('open',g==='pump'?.45:g==='chest'?.25:.95); } else { add('smile',.55+.2*big); add('open',g==='crowd'||g==='leap'?.45:.12); } return W; }
    if(e.k==='mate'||e.k==='glad'||e.k==='mob'){ add('smile',e.k==='mob'?1:.60+.14*big); add('open',(e.k==='mob'?.50:.16+.16*big)*(.6+.4*Math.sin(t*5+F.cool*9))); return W; }
    if(e.k==='beaten'||e.k==='lost'){ if(on<.7&&e.k==='beaten'){ add('effort',.5); add('press',.2); } else { add('press',.75); add('blink',.18); add('effort',.24); } return W; }
    if(e.k==='fouler'&&e.g&&on<2.4){ const q=Math.max(0,Math.sin(t*9+F.cool*6))*Math.max(0,Math.sin(t*2.3+1)); add('brow',.85); add('open',.18+.42*q); return W; } if(e.k==='fouler'){ add('effort',.34); add('press',.6); return W; }   // first he protests, then he frowns
    if(e.k==='fouled'){ add(on<.8?'effort':'press',.45); }
  }
  if(p===game.user&&F.roar>t){ add('effort',.4); add('open',.7); }
  // in play: he concentrates, calls something out now and then, breathes
  if(live){ add('press',has?.18:p.inStance||p.team!==game.off?.22:.08); if(v>5.4) add('effort',.18); if(p.catchT>0) add('brow',.12); }
  if(F.talk>t){ add('open',.10+.34*Math.max(0,Math.sin(t*11+F.cool*9))*(.5+.5*Math.sin(t*4.7))); add('brow',.22); W[FX.press]*=.2; }
  return W;
}
function humFace(p,R,dt){
  if(!R.C.fx) return; const F=R.face||(R.face=faceNew(p)), W=F.w, t=game.time, b=game.ball, v=Math.hypot(p.vx||0,p.vz||0), ex=r=>dt>0?1-Math.exp(-r*dt):0; if(dt<=0){ faceShow(R); return; }
  const to=faceMood(p,F,t);
  // breath: it takes a while to come and a while to go
  const tired=clamp(1-(p.sta??100)/100,0,1), hard=clamp((v-2.5)/4,0,1); F.br+=(clamp(hard*.55+tired*.85+(p.exh?.3:0),0,1)-F.br)*ex(hard>F.br?.22:.12); F.ph+=dt*2*Math.PI*(.30+.75*F.br);
  if(!p.ref){ const q=Math.sin(F.ph), k=F.br*(1-.6*clamp(to[FX.effort]+to[FX.smile],0,1)); to[FX.open]+=k*(.24+.20*q); to[FX.blow]+=k*.40*Math.max(0,-q); to[FX.brow]+=k*.14; to[FX.press]*=1-k*.8; }
  for(let k=1;k<7;k++) W[k]+=(clamp(to[k],0,1.15)-W[k])*ex(k===FX.open?17:to[k]>W[k]?11:5.5);
  // the eyes: they jump to what matters and rest there
  const q=R.q66[9], P=R.p66[9], y=R.g.rotation.y, c=Math.cos(y), s=Math.sin(y), st=p.state; let L=null, ly=0;
  if(p.eye&&b&&(b.state==='dead'||COVER.on)){ L=p.eye; ly=L.y; } else if(st==='shoot'||st==='layup'||st==='dunk'){ L=RIM; ly=RIM.y; } else if(p.fall>0) L=null; else if(b&&b.holder===p){ if(F.see===undefined||t>F.seeT){ const m=game.players.filter(o=>o!==p).sort((a,d)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(d.x-p.x,d.z-p.z)); F.seeT=t+rand(.35,1.3); const r=Math.random(); F.see=r<.35||!m.length?RIM:m[Math.min(m.length-1,(r*4-1.4)|0)]; } L=F.see; ly=L===RIM?RIM.y:(L.y||0)+L.h*.8; } else if(b){ F.see=undefined; const o=st==='idle'?liveLook(p):null; L=o||b; ly=o&&o.h?(o.y||0)+o.h*.8:L.y; }
  let gx=0, gy=0; if(L){ const r9=R.B.rest66[9], dx=L.x-(p.rx??p.x), dz=L.z-(p.rz??p.z), yw=p.ryaw??p.yaw, cc=Math.cos(yw), ss=Math.sin(yw), eye=R.C.fx.u.uEye.value; _fb.set(0,(eye.y-r9.y)*p.h,(eye.z-r9.z)*p.h).applyQuaternion(q).add(P); _fa.set(dx*cc-dz*ss,ly-R.g.position.y,dx*ss+dz*cc).sub(_fb).applyQuaternion(_fq.copy(q).invert()); const a=Math.atan2(_fa.x,_fa.z), e=Math.atan2(_fa.y,Math.hypot(_fa.x,_fa.z)); if(Math.abs(a)<1.5){ const own=R.C.M.star?null:FACE_OWN; gx=clamp(a,own?-own.y:-FACE_Y,own?own.y:FACE_Y); gy=clamp(e,own?-own.dn:-FACE_DN,own?own.up:FACE_UP); } }
  if(t>F.ts){ F.ts=t+rand(.35,1.4); F.sx=rand(-.035,.035); F.sy=rand(-.02,.02); } gx+=F.sx; gy+=F.sy;
  const far=Math.hypot(gx-F.gx||0,gy-F.gy||0); if(far>.07||!(F.gx!==undefined)){ if(far>.42&&F.bl<0&&Math.random()<.5) F.bl=0; F.gx=gx; F.gy=gy; } else { F.gx+=(gx-F.gx)*ex(12); F.gy+=(gy-F.gy)*ex(12); } W[7]+=(F.gx-W[7])*ex(34); W[8]+=(F.gy-W[8])*ex(34);
  // lids: a blink every few seconds, never while he aims; they follow the eyes down. At rest they cover the upper edge of the iris: white all round it is a stare
  F.tb-=dt; if(F.tb<0){ F.tb=rand(1.4,5.2)*(1-.35*F.br); if(st!=='shoot'&&F.bl<0) F.bl=0; } let l=0; if(F.bl>=0){ F.bl+=dt; l=F.bl<.07?F.bl/.07:F.bl<.10?1:1-(F.bl-.10)/.11; if(F.bl>.21){ F.bl=-1; l=0; } }
  W[0]=R.C.M.star?l:Math.max(l,to[0]+(p.coach?.17:p.ref?.08:.11+.09*F.cool)+.10*F.br+clamp(-W[8]*FACE_OWN.lid,0,.30)-clamp(W[8]*.5,0,.06));
  if(game.ball&&!p.ref&&t>F.tk){ F.tk=t+rand(3.5,11); if(Math.random()<.6&&F.br<.7) F.talk=t+rand(.5,1.5); }
  if(F.wh>0) F.wh-=dt; faceShow(R);
  if(R.C.M.sweat){ p.wet=clamp((p.wet??(p.ref?.16:.38))+dt*(p.ref?0:v>1.5?.0018*v:-.0010),p.ref?.16:.34,1); R.C.M.sweat.value=p.wet; }   // after two minutes of running he shines
}
function faceWhistle(){   // the referee closest to the ball blows: his cheeks fill
  const b=game.ball; let n=null, d=1e9; for(const r of game.refs||[]){ const e=b?Math.hypot(r.x-b.x,r.z-b.z):0; if(r.rig&&r.rig.face&&e<d){ d=e; n=r; } } if(n) n.rig.face.wh=.6;
}
