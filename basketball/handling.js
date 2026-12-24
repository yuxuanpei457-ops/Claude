// What a man does with the ball in his hands: how quickly he pounds a dribble, his own jump shot (every player has one that can be told from the
// others: where he dips the ball, where he sets it, how long he waits there, what his elbow and his other hand do, how long he holds the
// follow-through) and the pump fake. The legs and the height above the floor are not decided here; the arms keep to the clock of the game (p.t).
'use strict';

// ---------- the dribble ----------
// The captured men now and then keep the ball on the hand for half a second, which in a game looks as if it floated along with him. It stays there this long at most.
// Three men with a ball: one who stands there with nobody near takes his time, waist high; one who runs pushes it out in front of him and catches up with it; one who has a defender on him pounds it hard, quick and low.
// hold: on the hand at most, min: at least, lo, hi: away from it (s; the shorter, the harder it is driven down). c: where he meets the ball on its way up, up: how far the hand rides up with it from there, dn: how far the arm drives it down from the top before
// it lets go (all body heights, middle of the ball). top: how high the hand of the captured man may come (1 = his hips).
const HD_DR={stand:{hold:.27,min:.18,lo:.275,hi:.325,c:.400,up:.070,dn:.105,top:1.10},walk:{hold:.25,min:.17,lo:.265,hi:.315,c:.390,up:.065,dn:.105,top:1.06},run:{hold:.22,min:.16,lo:.29,hi:.37,c:.405,up:.060,dn:.095,top:1.12},press:{hold:.18,min:.14,lo:.195,hi:.235,c:.300,up:.050,dn:.090,top:.84}};
// In a move: the ball goes over low and hard; before a hesitation he lets it float up high; a step back is one hard dribble
const HD_DM={cross:{hold:.20,min:.10,lo:.20,hi:.27,c:.290,up:.040,dn:.085,top:.86},hesi:{hold:.36,min:.20,lo:.24,hi:.29,c:.415,up:.085,dn:.130,top:1.20},inout:{hold:.30,min:.20,lo:.22,hi:.27,c:.360,up:.045,dn:.100,top:1.0},stepback:{hold:.20,min:.13,lo:.22,hi:.27,c:.350,up:.050,dn:.110,top:1.0},spin:{hold:.40,min:.14,lo:.24,hi:.30,c:.360,up:.055,dn:.100,top:1.0},jab:{hold:.40,min:.22,lo:.27,hi:.32,c:.390,up:.065,dn:.110,top:1.05}};
HD_DM.btl=HD_DM.btb=HD_DM.cross; HD_DM.go={hold:.18,min:.12,lo:.25,hi:.31,c:.370,up:.045,dn:.120,top:1.05};   // go: the first one on the way to top speed is a long hard push
// Everybody has his own way with it. t: how long a dribble takes him, c: how high, u: how big the stroke of his arm is, w: how far from the body, pm: how much of the shoulder goes into it; r: the rhythm he plays when nobody bothers him, one number for each dribble (under 1: quick and low)
const HD_DT={30:{t:.90,c:.92,u:.95,w:1.04,pm:.9,r:[1,.74,.74,1.05,1,.72,.72,.72]},2:{t:1.10,c:1.02,u:1.12,w:1.06,pm:1.25,r:[1.10,1.10,.84]},1:{t:1.08,c:1.00,u:1.18,w:1.10,pm:.8,r:[1.05,1]},8:{t:1,c:1,u:1,w:1,pm:1,r:[1]},21:{t:1.08,c:.98,u:.95,w:.97,pm:1.1,r:[1.05,1.05,.95]},
  5:{t:.88,c:.92,u:1,w:1,pm:.9,r:[1,.72,.72]},44:{t:1.12,c:1.07,u:.86,w:.94,pm:1.3,r:[1.08]},7:{t:.96,c:.97,u:1.22,w:1.12,pm:1.1,r:[.82,.82,1.25]},23:{t:1.08,c:1.05,u:1.16,w:1.05,pm:1.2,r:[1.15,.86]},50:{t:1.14,c:1.06,u:.82,w:.92,pm:1.2,r:[1.05]},
  12:{t:.98,c:.98,u:1.02,w:1,pm:1,r:[1,1,.80]},33:{t:1.10,c:1,u:1.05,w:1.02,pm:1.25,r:[1.10,.92]},9:{t:.92,c:.94,u:1.08,w:1.06,pm:1,r:[.92,.92,.74,1.18]},42:{t:1.12,c:1.02,u:.95,w:.98,pm:1.3,r:[1.12,.86,1.02]}};
// Behind the back the hand really takes the ball there: it sweeps round the hip, the palm outside of the ball, and slings it across low behind him; it comes up beside his other hip, where the other hand waits for it.
// eu, ew: where the ball leaves (to the side and in front of the middle of his hips), bu, bw: where it hits the floor, mu, mw: where the other hand meets it; T: how long the sweep takes (all body heights and seconds)
const HD_BK={eu:.170,ew:[-.140,-.100,-.055,0],bu:.075,bw:-.155,mu:.245,mw:-.005,T:[.12,.19],n:.62}, _hb={x:0,z:0,sx:1,sz:0};
HD_DM.btb={hold:.24,min:.12,lo:.21,hi:.27,c:.330,up:.075,dn:.080,top:.95};
function hdHips(pos){ const a=pos[14], b=pos[18], x=a.x-b.x, z=a.z-b.z, l=Math.hypot(x,z)||1; _hb.x=(a.x+b.x)*.5; _hb.z=(a.z+b.z)*.5; _hb.sx=x/l; _hb.sz=z/l; return _hb; }   // the line through his hips; in front of him is (-sz,sx)
function hdBy(pos,u,w,v){ const o=hdHips(pos); v.x=o.x+o.sx*u-o.sz*w; v.z=o.z+o.sz*u+o.sx*w; return v; }   // the place u to his left and w in front of the middle of his hips
function hdTo1(x,v,x1,v1,T,dt,o,k){ const u=Math.min(1,dt/T), q=u*u, c=q*u, a=v*T, b=v1*T; o[k]=x*(2*c-3*q+1)+a*(c-2*q+u)+x1*(3*q-2*c)+b*(c-q); o[k+1]=(x*(6*q-6*u)+a*(3*q-4*u+1)+x1*(6*u-6*q)+b*(3*q-2*u))/T; }   // one step on the smoothest way from x (speed v) to x1 (speed v1) in T seconds
function hdWrap(o,i,P,V,S,reach,pos,h,dt){   // P: the palm with the ball, V: its speed, S: his shoulder. Takes P one step further round the hip; returns how long it still takes until he slings it
  const sd=i?-1:1, C=hdHips(pos), W=o.wk||(o.wk={on:false,t:0,T:0,k:0,s:[0,0,0,0]}), x=P.x-C.x, z=P.z-C.z, u=(x*C.sx+z*C.sz)*sd, w=z*C.sx-x*C.sz, r=Math.max(.02*h,Math.hypot(u,w)), vu=(V.x*C.sx+V.z*C.sz)*sd, vw=V.z*C.sx-V.x*C.sz, s=W.s;
  if(!W.on){ W.on=true; W.t=0; s[0]=Math.atan2(u,w); if(s[0]<-1.2) s[0]+=2*Math.PI; s[1]=clamp((vu*w-vw*u)/(r*r),-3,12); s[2]=r; s[3]=clamp((vu*u+vw*w)/r,-2,2); W.T=0; }
  let e=HD_BK.ew[0]; for(const y of HD_BK.ew){ e=y; const X=C.x+C.sx*sd*(HD_BK.eu+.03)*h-C.sz*y*h-S.x, Z=C.z+C.sz*sd*(HD_BK.eu+.03)*h+C.sx*y*h-S.z, Y=S.y-.44*h; if(X*X+Y*Y+Z*Z<reach*reach) break; }   // as far back as his arm reaches
  const eu=(HD_BK.eu+.03)*h, ew=e*h, a1=Math.atan2(eu,ew), r1=Math.hypot(eu,ew), Vu=-(HD_BK.eu+HD_BK.bu)*h/.17, Vw=(HD_BK.bw-e)*h/.17, w1=(Vu*ew-Vw*eu)/(r1*r1), q1=(Vu*eu+Vw*ew)/r1; if(!W.T) W.T=clamp((a1-s[0])/11,HD_BK.T[0],HD_BK.T[1]);
  const T=W.T-W.t; if(dt>0&&T>1e-3){ hdTo1(s[0],s[1],a1,w1,Math.max(T,dt),dt,s,0); hdTo1(s[2],s[3],r1,q1,Math.max(T,dt),dt,s,2); W.t+=dt; }
  const k=smooth((s[0]-.7)/.8), lo=lerp(0,Math.hypot(Math.sin(s[0])*.215,Math.cos(s[0])*.180)*h,k), R=Math.max(s[2],lo), U=Math.sin(s[0])*R*sd, Q=Math.cos(s[0])*R; hdBy(pos,U,Q,P); W.k=smooth(W.t/(.6*W.T)); return W.T-W.t;
}
const _hbK=['hold','min','lo','hi','c','up','dn','top'], hdMix=(B,M,w)=>{ if(w>.001) for(const x of _hbK) B[x]=lerp(B[x],M[x],w); };
function hdBeat(p,m,sp,dt,sy){   // which of them he is now, one passing into the other. sy: how high his shoulders are (body heights): who is down low has the ball low as well
  const B=m.beat||(m.beat={pr:0,sp:0,mv:0,go:0,sy:.636,n:0,...HD_DR.walk}), n=p.ref?null:nearestOpp(p), pr=n&&n.p&&!(n.p.fall>0)?smooth((2.3-n.d)/1.0):0; motFollow(B,'pr',pr,7,dt); motFollow(B,'sp',sp,9,dt); if(sy) motFollow(B,'sy',clamp(sy,.45,.70),9,dt);
  const a=HD_DR.stand, b=HD_DR.walk, c=HD_DR.run, s=B.sp, u=clamp(s/1.6,0,1), v=clamp((s-1.6)/2.6,0,1), q=clamp(B.pr,0,1)*(1-.45*v), M=p.state==='move'&&p.mv?HD_DM[p.mv.type]:null, G=HD_DT[p.num]||HD_DT[8], l=B.sy/.636; if(M) B.md=M;
  motFollow(B,'mv',M?1:0,M?26:9,dt); motFollow(B,'go',!M&&p.state==='idle'?Math.max(smooth((sp-s-.35)/.6),p.firstStep>.15&&sp>1.8?.8:0):0,14,dt);
  for(const x of _hbK) B[x]=s<1.6?lerp(a[x],b[x],u):lerp(b[x],c[x],v); hdMix(B,HD_DR.press,q); hdMix(B,HD_DM.go,clamp(B.go,0,1)); if(B.md) hdMix(B,B.md,clamp(B.mv,0,1));
  const f=(1-v)*(1-.55*q)*(1-clamp(B.mv,0,1))*(1-clamp(B.go,0,1)), r=1+(G.r[B.n%G.r.length]-1)*f, t=(1+(G.t-1)*(1-.5*q))*r, k=G.c*l*(1+(r-1)*.45); B.hold*=t; B.min*=Math.min(1,t); B.lo*=t; B.hi*=t; B.c*=k; B.up*=l*G.u*(1+(r-1)*.6); B.dn*=l*G.u; B.w=G.w; B.pm=G.pm; return B;
}

// ---------- everybody's own jump shot ----------
// Places of the ball are seen from the middle between the shoulders, in body heights: [towards the shooting hand, up, front].
// n what it is called on the screen; L a left-hander; tk the captured piece his body and legs come from; g gather (s), jv how fast he leaves the floor (m/s), r when the ball leaves the hand as a share of the way up: g+r*jv/9.81
// is how long he takes for it. pk the pocket (lowest point), st the set point, en where the ball leaves the hand, v how fast it goes there (m/s), ts when he gets to the set point and te when he goes on (shares of the time from the ball in
// his hands to the release); ef elbow out (0 under the ball .. 1), fol how long the arm stays up and fe where the hand is then, gh what the other hand does (off: comes away early, up: stays beside the ball, both: follows through with it),
// ln trunk back (+) or forward, tw chest open to the side of the other hand, lg what his legs do in the air (HD_LEG); w how wide his green zone is, rg how much a metre behind the line counts for him.
// Measured on real people: a professional lets a three go 1.47 body heights above the floor, the jump included; the average one needs .54 s and more from the pocket to the release, Curry .40.
const HD_SIG={
  30:{n:'库里式一段投篮',tk:'shot',g:.23,jv:2.45,r:.72,pk:[.040,-.150,.165],st:[.035,.140,.165],en:[.055,.435,.205],v:8.2,ts:.70,te:.70,ef:.08,fol:.95,fe:[.080,.385,.165],gh:'both',ln:.05,tw:.16,lg:'sweep',w:1.28,rg:.55},   // the ball never stops: from the belly through the forehead, gone while he is still going up; his feet swing forward and he poses
  2:{n:'急停中投',tk:'pull',g:.32,jv:2.95,r:.97,pk:[.065,-.110,.165],st:[.075,.225,.100],en:[.072,.460,.170],v:8.0,ts:.62,te:.82,ef:.15,fol:.55,fe:[.090,.390,.120],gh:'up',ln:.07,tw:.28,lg:'kick',w:1.06,rg:1.1},   // no hurry: up to his temple, he hangs there and waits until the other one is on his way down
  1:{n:'高点出手',tk:'set',g:.34,jv:2.10,r:.92,pk:[.030,.000,.190],st:[.045,.285,.100],en:[.050,.475,.180],v:7.6,ts:.56,te:.74,ef:.22,fol:.75,fe:[.070,.400,.120],gh:'up',ln:.02,tw:.06,lg:'hang',w:.92,rg:.95},   // no dip at all: from the chest straight over everybody
  8:{n:'教科书跳投',tk:'shot',g:.30,jv:2.70,r:.86,pk:[.050,-.090,.175],st:[.050,.180,.150],en:[.060,.450,.200],v:8.0,ts:.62,te:.72,ef:.00,fol:.65,fe:[.075,.385,.155],gh:'up',ln:.00,tw:.10,lg:'still',w:1.05,rg:.9},   // out of the textbook: square, straight up, straight down
  21:{n:'额前推射',tk:'set',g:.33,jv:2.35,r:1.0,pk:[.025,-.040,.215],st:[.010,.195,.175],en:[.045,.430,.225],v:7.6,ts:.48,te:.80,ef:.80,fol:.34,fe:[.090,.330,.230],gh:'both',ln:-.03,tw:.02,lg:'wide',w:.95,rg:1.1},   // elbow out, the ball stops at his forehead, then he pushes
  5:{n:'胯侧甩射',tk:'pull',g:.25,jv:2.65,r:.70,pk:[.100,-.215,.185],st:[.095,.110,.165],en:[.085,.415,.225],v:8.4,ts:.66,te:.66,ef:.45,fol:.45,fe:[.150,.300,.210],gh:'off',ln:.06,tw:.36,lg:'split',w:1.0,rg:.9},   // slings it up from the hip, side on
  44:{n:'双手定点投',tk:'set',g:.40,jv:1.75,r:.92,pk:[.005,-.050,.225],st:[.010,.120,.205],en:[.035,.410,.240],v:7.0,ts:.54,te:.66,ef:.70,fol:.42,fe:[.105,.330,.230],gh:'both',ln:-.05,tw:.00,lg:'still',w:.88,rg:1.3},   // a big man's set shot: his feet hardly leave the floor
  7:{n:'左手飘逸跳投',L:1,tk:'shot',g:.28,jv:2.90,r:.80,pk:[.075,-.140,.165],st:[.065,.155,.150],en:[.068,.445,.185],v:8.0,ts:.66,te:.70,ef:.20,fol:1.0,fe:[.060,.400,.100],gh:'off',ln:.11,tw:.30,lg:'kick',w:1.10,rg:.7},   // left-handed, a leg kicks out, one hand stays up there for the cameras
  23:{n:'滞空后仰投',tk:'pull',g:.31,jv:3.15,r:1.02,pk:[.060,-.100,.165],st:[.070,.265,.060],en:[.070,.465,.140],v:7.8,ts:.64,te:.84,ef:.15,fol:.60,fe:[.080,.395,.080],gh:'up',ln:.15,tw:.22,lg:'tuck',w:1.0,rg:1.0},   // highest of all, the ball behind his head, heels up behind him
  50:{n:'过顶高投',tk:'set',g:.39,jv:1.65,r:.95,pk:[.020,.060,.200],st:[.025,.270,.130],en:[.040,.455,.195],v:7.0,ts:.46,te:.70,ef:.50,fol:.44,fe:[.080,.370,.170],gh:'up',ln:.00,tw:.00,lg:'still',w:.88,rg:1.2},   // never brings it below his chin
  12:{n:'深蹲接球投',tk:'shot',g:.30,jv:3.05,r:.78,pk:[.045,-.190,.180],st:[.045,.165,.155],en:[.060,.450,.195],v:8.4,ts:.68,te:.70,ef:.04,fol:.72,fe:[.070,.390,.140],gh:'off',ln:.02,tw:.10,lg:'together',w:1.08,rg:.8},   // sits down deep and flies: feet together, body like an arrow
  33:{n:'侧身勾肩投',tk:'pull',g:.33,jv:2.55,r:1.0,pk:[.085,-.060,.180],st:[.110,.225,.080],en:[.090,.455,.155],v:7.6,ts:.62,te:.80,ef:.45,fol:.42,fe:[.110,.380,.130],gh:'off',ln:.09,tw:.44,lg:'split',w:.94,rg:1.2},   // his shoulder to the ring, the ball behind it
  9:{n:'反侧起手投',tk:'shot',g:.26,jv:2.60,r:.80,pk:[-.075,-.140,.185],st:[-.005,.145,.180],en:[.045,.430,.210],v:8.2,ts:.68,te:.68,ef:.40,fol:.52,fe:[.040,.385,.170],gh:'both',ln:.00,tw:-.10,lg:'tuck',w:1.02,rg:.9},   // starts it on the wrong side and brings it across his face
  42:{n:'左手强硬投',L:1,tk:'set',g:.33,jv:2.65,r:.92,pk:[.030,-.080,.210],st:[.045,.205,.135],en:[.055,.445,.190],v:7.4,ts:.54,te:.76,ef:.60,fol:.34,fe:[.090,.340,.210],gh:'up',ln:-.02,tw:.04,lg:'tuck',w:.88,rg:1.3} };   // left-handed, all shoulders
// hdWin: how wide his green zone is; hdRelH: how high the middle of the ball is when it leaves his hand, over the floor he jumped from, in body heights and without the jump; hdReachD: how far away a shot feels to him: a metre or two behind the line, from there on it is as far for one as for the other
const HD_DEF=HD_SIG[8], hdSig=p=>HD_SIG[p.num]||HD_DEF, hdLeft=p=>!!hdSig(p).L, hdWin=p=>p.state==='layup'?1:hdSig(p).w, hdRelH=p=>.848+((p.hdV||hdSig(p)).en||HD_DEF.en)[1], hdReachD=(p,d)=>{ const x=d-7.3; return x>0&&p.state!=='layup'?d-(1-hdSig(p).rg)*Math.min(x,1.9)*(1-smooth((x-1.9)/2.3)):d; };
// The same man does not shoot the same way every time: straight from a pass he hardly dips the ball, off the dribble he digs it up from a little lower, from a step back and falling away it goes higher and
// further back over a trunk that leans away, with a hand in his face he gets it over that hand. On top of it no two shots are quite alike; but it is always his own. What is changed is only seen: the timing stays the same.
function hdStyle(p,ss){ hdCome(p); const S=hdSig(p), o=p.hdS||(p.hdS={}); p.shotP=p.hdC==='catch'?0:HD_SH.pick; return Object.assign(o,ss,{gather:S.g+p.shotP,rel:S.r,jv:S.jv,name:S.n}); }   // the timing the rules use

function hdCome(p){ p.hdV=null; p.hdC=p.sbWindow>0?'back':p.catchT>0||p.grab&&game.time-p.grab.t<.6&&game.time>=p.grab.t&&!(p.mo&&p.mo.ball.ph)?'catch':Math.hypot(p.vx,p.vz)>1.7?'pull':'set'; p.hdL=p.vx*Math.cos(p.yaw)-p.vz*Math.sin(p.yaw); }   // how he came to this shot
function hdVar(p){   // how this one shot looks
  if(p.hdV) return p.hdV; const S=hdSig(p), c=p.ftShot?'ft':p.hdC||'set', rn=k=>{ const x=Math.sin((p.shotX||0)*31.7+(p.shotZ||0)*17.3+(p.num||0)*7.1+(game.score[0]+game.score[1])*3.3+k*12.9)*43758.5; return (x-Math.floor(x))*2-1; }, n=c==='ft'?null:nearestOpp(p), hot=n&&n.p&&n.d<1.35, V={c,pk:S.pk.slice(),st:S.st.slice(),en:S.en.slice(),fe:S.fe.slice(),v:S.v,ts:S.ts,te:S.te,fol:S.fol*(1+.15*rn(1)),gh:S.gh,ln:S.ln,tw:S.tw,lg:S.lg,lk:1+.25*rn(12)};
  if(c==='catch'){ V.pk[1]=Math.max(V.pk[1],Math.min(-.05,V.pk[1]+.07)); V.pk[2]+=.015; V.ln-=.02; V.tw*=.6; } else if(c==='pull'){ V.pk[0]+=.025; V.pk[1]-=.030; V.ln+=.03; V.tw+=.08; } else if(c==='back'){ V.pk[0]+=.030; V.st[1]+=.020; V.st[2]-=.025; V.en[2]-=.035; V.ln+=.15; V.tw+=.06; V.fol*=1.2; V.lg='split'; }
  if(p.fade){ V.st[0]+=.015; V.st[1]+=.025; V.st[2]-=.035; V.en[2]-=.060; V.ln+=c==='back'?.10:.24; V.fol*=1.2; V.gh='off'; V.lg='knee'; } if(hot&&c!=='ft'){ V.st[1]+=.025; V.st[2]-=.010; }
  { const x=p.hdL||0; V.r=c==='ft'||Math.abs(x)<.7?0:clamp(x*.035,-.10,.10); }   // drifting to one side: the shoulders go with it
  const j=c==='ft'?.3:1; V.pk[0]+=.012*rn(2)*j; V.pk[1]+=.020*rn(3)*j; V.st[0]+=.008*rn(4)*j; V.st[1]+=.010*rn(5)*j; V.st[2]+=.006*rn(6)*j; V.en[0]+=.012*rn(7)*j; V.en[2]+=.010*rn(8)*j; V.tw+=.04*rn(9)*j; V.ln+=.02*rn(10)*j; if(V.te-V.ts>.05) V.te=clamp(S.te+.03*rn(13),V.ts+.03,.88); V.st[1]=Math.min(V.st[1],.300); V.st[2]=Math.max(V.st[2],.045); return p.hdV=V;
}
// What the legs do while he is up there, for the side of the shooting hand and the other one: thigh forward, knee bent, leg out to its side (radians). hold: how much of it is left when he comes down.
const HD_LEG={sweep:[[.26,.10,.02],[.20,.16,.02],.55],kick:[[.50,.22,.03],[-.06,.34,.02],.10],tuck:[[-.10,.95,.02],[-.04,.80,.03],0],split:[[.38,.34,.02],[-.34,.50,.03],.15],still:[[.02,.02,.01],[.02,.04,.01],0],together:[[.03,.02,-.045],[.01,.02,-.045],0],wide:[[.05,.16,.10],[.03,.20,.11],.3],hang:[[.02,.22,.00],[-.04,.42,.00],0],knee:[[-.02,.26,.02],[.62,.85,.04],.05]}, _hlq=new THREE.Quaternion(), _hlz=new THREE.Vector3(0,0,1);
function hdLegs(p,m,Q,dt){
  const o=m.hlg||(m.hlg={r0:0,r1:0,r2:0,l0:0,l1:0,l2:0}), on=p.state==='shoot'&&m.act==='shoot'&&p.y>.02&&!p.ftShot&&!(p.fall>0), T=HD_LEG[(p.hdV||hdSig(p)).lg]||HD_LEG.still; let e=0; if(on){ const [t,l]=motAir(p), u=clamp(t/Math.max(.1,t+l),0,1); e=smooth(u/.42)*lerp(1,T[2],smooth((u-.55)/.38))*clamp((t+l)/.5,.35,1.15)*(p.hdV&&p.hdV.lk||1); }
  for(let k=0;k<3;k++){ motFollow(o,'r'+k,T[0][k]*e,on?26:14,dt); motFollow(o,'l'+k,T[1][k]*e,on?26:14,dt); }
  for(let i=0;i<2;i++){ const s=(m.mir?0:1)===i?'r':'l', a=o[s+0], b=o[s+1], c=o[s+2], th=i?18:14, sd=i?-1:1; if(Math.abs(a)+Math.abs(b)+Math.abs(c)<.004) continue; Q[th].premultiply(_hlq.setFromAxisAngle(S_X,-a)); Q[th+1].premultiply(_hlq.setFromAxisAngle(S_X,b-a)); for(const j of [th+2,th+3]) Q[j].premultiply(_hlq.setFromAxisAngle(S_X,b*.9-a)); if(Math.abs(c)>.002) for(let j=th;j<th+4;j++) Q[j].premultiply(_hlq.setFromAxisAngle(_hlz,sd*c)); }
}

const HD_SH={take:4.4,thrust:2.05,up:.80,fwd:.60,pick:.07,creep:.030,see:.09,turn:20,el:2.5};   // the ball in a jump shot: pick: how much longer it takes out of a dribble than from a pass, when his hands have it already (s), how fast it may be taken to the pocket and up again on average (m/s), before he cuts that way short, creep: how far the ball still floats up while he waits at the set point (it slows down there, it never stands still), how long the last thrust is for the way it has (2: from standing still, faster and faster), which way it leaves
const HD_FAKE={up:.20,hang:.07,dn:.20}, HD_FAKE_T=HD_FAKE.up+HD_FAKE.hang+HD_FAKE.dn;
function hdFakeUp(t){ return t<HD_FAKE.up?smooth(t/HD_FAKE.up):1-smooth((t-HD_FAKE.up-HD_FAKE.hang)/HD_FAKE.dn); }   // 0 in the pocket .. 1 the ball is at his forehead

const _hdD=()=>[0,1].map(()=>({palm:{x:0,y:0,z:0},pole:{x:0,y:0,z:0},n:{x:0,y:0,z:0}})), _hs1=new THREE.Vector3(), _hs2=new THREE.Vector3(), _hs3=new THREE.Vector3(), _hs4=new THREE.Vector3(), _hpk=[], _hsJ=[], _hsJ2=new THREE.Vector3(), _hsV=new THREE.Vector3(), _hsS=new THREE.Vector3(), _hdQ=new THREE.Quaternion(), _hsP=[0,0,0,0,0,0,0,0,0], _hsK=[0,1,2,3,4,5].map(()=>new Array(10).fill(0));
function hdKey(i,k,q,nx,ny,nz,px,py,pz){ const a=_hsK[i]; a[0]=k; a[1]=q[0]; a[2]=q[1]; a[3]=q[2]; a[4]=nx; a[5]=ny; a[6]=nz; a[7]=px; a[8]=py; a[9]=pz; return a; }
function hdMid(B,Q,pos,h,o){   // the middle between his shoulders as they are now
  o.set(0,0,0); for(const cl of [6,10]) o.add(_hs2.copy(B.off[cl]).multiplyScalar(h).applyQuaternion(Q[3])).add(_hs2.copy(B.off[cl+1]).multiplyScalar(h).applyQuaternion(Q[cl])); return o.multiplyScalar(.5).add(pos[3]);
}
// The arms of a shooter from the moment the ball is in his hands until the follow-through comes down. Gives back where both palms go (as motDunk does); m.hs.b is
// where the ball is and m.hs.n[i] the way from palm i to it, so that the ball lies in the hands and not somewhere near them.
// The ball goes up right past his own shoulder, so the arm turns from hanging to overhead within a few pictures. The elbow has to come along from behind him through below to the
// front on that way: an elbow direction that does not turn with the arm lies along it at some point, and there the elbow flips from one side to the other.
function hdElbow(H,d,sd,o,cl,h,B,Q,pos,C,s,dt){   // H.ft: where the ball will be in a moment. The elbow starts to turn before the ball goes past the shoulder and is still turning after it, as fast as an arm can and no faster
  const S=_hs2.copy(B.off[cl+1]).multiplyScalar(h).applyQuaternion(Q[cl]).add(_hsS.copy(B.off[cl]).multiplyScalar(h).applyQuaternion(Q[3])).add(pos[3]), q=H.ft, l=Math.hypot(q[3],q[4],q[5])||1, y=C.y+(q[1]*h-q[4]/l*BALL_R)-.05*h-S.y, z=Math.max(.06*h,C.z+(q[2]*h-q[5]/l*BALL_R)-.02*h-S.z), a=Math.atan2(y,z); if(H.pa===undefined||H.pn||!(dt>0)){ H.pa=a; if(H.fv) H.fv.pa=0; H.pn=false; } else motFollow(H,'pa',a,HD_SH.turn,dt);
  d.pole.x=sd*Math.max(.30,o[6]); d.pole.y=-Math.cos(H.pa)*.9; d.pole.z=Math.sin(H.pa)*.9;
}
function hdShot(p,m,h,B,Q,pos,has,dt){
  const H=m.hs||(m.hs={w:[0,0],on:false,tr:9,b:new THREE.Vector3(),b1:new THREE.Vector3(),b0:[0,0,0],n:[new THREE.Vector3(),new THREE.Vector3()],D:_hdD(),fk:0,ft:[0,0,0,0,0,1]}), D=H.D, st=p.state, sh=st==='shoot'&&m.act==='shoot';
  if(!D.w){ D.w=[0,0]; D.two=false; D.lay=false; } const s=m.mir?1:-1, si=m.mir?0:1, ts0=p.shotW||0, C=hdMid(B,Q,pos,h,_hs1), up=sh&&has&&!p.released&&(p.t>=ts0-1e-4||m.ball.ph!==2);   // from when it is in his hands, which may be a moment sooner than planned
  if(sh&&!p.released&&!hdVar(p)) return null; const S=p.hdV||hdSig(p), ef=hdSig(p).ef; if(up){
    if(!H.on||p.t<H.t){ const o=m.ball; H.on=true; H.b0[0]=clamp((o.x-C.x)*s/h,-.30,.30); H.b0[1]=clamp((o.y-C.y)/h,-.50,.12); H.b0[2]=clamp((o.z-C.z)/h,-.14,.34); { const l=Math.hypot(o.vx||0,o.vy||0,o.vz||0), f=l>3.2?3.2/l:1; H.v0=[(o.vx||0)*s*f,(o.vy||0)*f,(o.vz||0)*f]; } H.nb=H.enew=H.pn=true; H.jh=-1; if(m.pq&&!p.pump){ const g=[0,1].map(i=>m.pq[i].distanceTo(o)-BALL_R), i=g[0]>g[1]?0:1; if(g[i]>.07&&g[1-i]<g[i]*.6) H.jh=i; } H.it=m.pq&&Math.min(m.pq[0].distanceTo(o),m.pq[1].distanceTo(o))<BALL_R+.05?.16:.10; H.t0=Math.min(p.t,ts0); } H.t=p.t; const t0=H.t0; H.tr=0; H.fol=S.fol; H.fe=S.fe; H.s=si; H.gh=S.gh;
    const T=Math.max(.12,p.pump?HD_FAKE.up:(isUser(p)&&p.userShot?p.idealT:Math.max((p.gather||.3)+.06,p.aiRelease||p.idealT))-t0), pi=p.pump||p.ftShot?0:Math.min(p.shotP||0,T*.3), T0=T-pi, rs=x=>(pi+x*T0)/T, ga=clamp(((p.gather||.3)-t0-pi)/T0,.2,.9), e=S.st, ex=.20+.30*ef; if(!H.q||H.nb){ const q=S.pk, b=H.b0, l=(Math.hypot(b[0]-q[0],b[1]-q[1],b[2]-q[2])+Math.hypot(e[0]-q[0],e[1]-q[1],e[2]-q[2]))*h/(rs(S.ts)*T), f=.65*clamp(l/HD_SH.take-1,0,1); H.q=q.map((x,i)=>lerp(x,i===2?Math.max(.19,(b[2]+e[2])/2):(b[i]+e[i])/2,f)); } const q=H.q;   // the pocket; with the ball far away and no time to lose he does not go all the way down there
    const X=S.en||HD_DEF.en, v=S.v||7.6, d1=Math.hypot(H.b0[0]-q[0],H.b0[1]-q[1],H.b0[2]-q[2]), d2=Math.hypot(e[0]-q[0],e[1]-q[1],e[2]-q[2]), kp=p.pump?.001:clamp(rs(Math.max(ga-.15/T0,S.ts*d1/(d1+d2))),.12,.50), ts=Math.max(kp+.22,rs(S.ts)), up=Math.hypot(X[1]-e[1],X[2]-e[2])*h, te=S.te-S.ts>.05?clamp(1-HD_SH.thrust*up/(v*T),ts,.90):ts, beat=te-ts>.07, vj=Math.max(0,(p.jumpV||2.5)*(1-(hdSig(p).r||.9)));   // lowest when the knees are, or as soon as he can have it there (d1, d2: how far it is to the pocket and on to the set point). Then one long way up that gets faster and faster, or a stop at the set point and from there one thrust: either way the ball is thrown, not put there
    if(p.pump){ const u=hdFakeUp(p.pump.t), r=smooth(p.pump.t/.09); H.pfu=u; const o=_hsP; for(let i=0;i<3;i++){ const a=lerp(H.b0[i],q[i],r); o[i]=lerp(a,[e[0]*.8,.06,.20][i],u); }
      const v=[-.45,.45,.60], w=[-.12,.72,.62], a=[.55,-.45,-.45], b=[ex,-.75,.30]; for(let i=0;i<3;i++){ o[3+i]=lerp(v[i],w[i],u); o[6+i]=lerp(a[i],b[i],u); } }
    else { const by=clamp((.10-H.b0[2])/.14,0,1), K=[hdKey(0,0,H.b0,-.62,.05,.45,.60,-.40,-.50),...(by>.3?[hdKey(5,kp*.52,[lerp(H.b0[0],q[0],.30),lerp(H.b0[1],q[1],.45),lerp(H.b0[2],q[2],.80)],-.62,.00,.52,.58,-.42,-.48)]:[]),hdKey(1,kp,q,-.60,-.02,.62,.55,-.45,-.45),hdKey(2,ts,e,-.12,.80,.52,ex,-.70,.45),...(beat?[hdKey(3,te,[e[0],e[1]+HD_SH.creep,e[2]-.004],-.10,.84,.46,ex,-.62,.55)]:[])], Z=hdKey(4,1,X,-.03,.62,.76,ex*.8,-.40,.60); K.t=K.m=1; K.v0=H.v0?[H.v0[0]*T/h,H.v0[1]*T/h,H.v0[2]*T/h]:null; Z[10]=0; Z[11]=(HD_SH.up*v-vj)*T/h; Z[12]=HD_SH.fwd*v*T/h; motPath(K,Z,clamp((p.t-t0+HD_SH.see)/T,0,1),_hsP); for(let i=0;i<6;i++) H.ft[i]=_hsP[i]; motPath(K,Z,Math.max(0,(p.t-t0)/T),_hsP); H.jo=null; if(H.jh>=0&&p.t-t0<kp*T){ const a=_hsP[0], b=_hsP[1], c=_hsP[2], J=H.ja||(H.ja=[0,0,0]); motPath(K,Z,kp,_hsP); J[0]=_hsP[0]-a; J[1]=_hsP[1]-b; J[2]=_hsP[2]-c; motPath(K,Z,Math.max(0,(p.t-t0)/T),_hsP); H.jo=J; } const lt=p.t-t0-T; if(lt>0){ const a=.020*(1-Math.exp(-lt/.020))*T**-1; _hsP[1]+=Z[11]*a; _hsP[2]+=Z[12]*a; } }   // who lets go too late has his arm stretched already: it runs out up there, it does not stop dead
    const o=_hsP; if(p.pump) for(let i=0;i<6;i++) H.ft[i]=o[i]; H.b1.copy(H.b); H.b.set(C.x+s*o[0]*h,C.y+o[1]*h,C.z+o[2]*h); { const g=1-smooth((Math.abs(o[1]-.015)-.02)/.19); H.b.z+=Math.max(0,.225-o[2])*g*h; }   // past the shoulder it goes a little further out, so that the wrist does not have to go through it
    const k=p.pump?H.pfu:clamp((p.t-t0)/T,0,1);
    const lv=S.gh==='both'?.86:S.gh==='up'?.76:.64; if(!H.of) H.of=[new THREE.Vector3(),new THREE.Vector3()];   // the ball rolls off the fingers of the shooting hand; the other one lets go of it before that, each man at his own moment
    for(let i=0;i<2;i++){ const d=D[i], sd=i?-1:1, me=i===si, n=H.n[i], f=p.pump?0:me?smooth((k-.80)/.20):smooth((k-lv)/(1-lv)), O=H.of[i]; if(me) n.set(s*o[3],o[4],o[5]); else n.set(-sd*.95,lerp(-.02,.16,k),lerp(.12,.30,k)); n.normalize();
      if(me) O.set(0,-n.z*.042*h*f,n.y*.042*h*f); else O.set(sd*.045*h*f,-.085*h*f,.010*h*f); if(H.jo&&i===H.jh&&!p.pump){ O.x+=s*H.jo[0]*h; O.y+=H.jo[1]*h; O.z+=H.jo[2]*h; }   // the hand that does not have it yet goes to where it will get it, and does not run after it
      d.n.x=n.x; d.n.y=n.y; d.n.z=n.z; d.palm.x=H.b.x-n.x*BALL_R*.985+O.x; d.palm.y=H.b.y-n.y*BALL_R*.985+O.y; d.palm.z=H.b.z-n.z*BALL_R*.985+O.z; d.el=me?HD_SH.el:.9; if(me){ hdElbow(H,d,sd,o,i?10:6,h,B,Q,pos,C,s,dt); } else { d.pole.x=sd*lerp(.60,.75,k); d.pole.y=lerp(-.55,-.40,k); d.pole.z=lerp(-.40,.40,k); } }
    for(let i=0;i<2;i++){ H.w[i]=dt>0?Math.min(1,H.w[i]+dt/(i===H.jh?Math.max(H.it,kp*T*.95):H.it)):1; D.w[i]=smooth(H.w[i]); } { const e0=H.enew?null:H.e; H.enew=false; H.e=[0,1].map(i=>[(D[i].palm.x-C.x)/h,(D[i].palm.y-C.y)/h,(D[i].palm.z-C.z)/h]); if(dt>0) H.ev=[0,1].map(i=>[0,1,2].map(a=>e0?clamp((H.e[i][a]-e0[i][a])/dt,-4.6,4.6):0)); } return D;
  }
  if(sh&&has&&!p.released&&m.ball.ph===2){   // the ball is still on its way up from the floor: the other hand is already waiting for it at the pocket
    H.on=false; H.tr=9; H.e=null; const c1=m.ball.c1, i=1-c1, d=D[i], sd=i?-1:1; H.w[c1]=Math.max(0,H.w[c1]-dt/.12); H.w[i]=Math.min(1,H.w[i]+dt/.16); d.n.x=-sd*.80; d.n.y=.35; d.n.z=.35; d.pole.x=sd*.6; d.pole.y=-.5; d.pole.z=-.45; d.palm.x=C.x+(s*S.pk[0]+sd*.105)*h; d.palm.y=C.y+(S.pk[1]-.01)*h; d.palm.z=C.z+(S.pk[2]-.01)*h; D.w[i]=smooth(H.w[i]); D.w[c1]=0; return D; }
  if(H.on){ H.on=false; if(!p.released||has) H.tr=9; }
  if(!(H.w[0]>0||H.w[1]>0)) return null;
  // the ball is gone: the shooting arm goes on through it and stays up (the wrist is motSnap's), the other hand comes away. Neither is held still up there: the elbow gives, the wrist hangs over, the other arm sinks on its own; then both come down past the chest
  const low=T=>{ for(let i=0;i<2;i++) H.w[i]=Math.max(0,H.w[i]-dt/T); };
  if(!(H.tr<9)||has||!H.e||!(st==='shoot'||st==='idle')||p.fall>0) low(.16); else { H.tr+=dt; const stay=p.y>.03||st==='shoot'||H.tr<H.fol; if(!stay) low(.50); }
  if(!H.e){ for(let i=0;i<2;i++) D.w[i]=smooth(H.w[i]); return D; }
  if(!(H.tr<9)){ const q=Math.exp(-dt*14); for(let i=0;i<2;i++){ const d=D[i], e=H.e[i], v=H.ev&&H.ev[i]; if(v) for(let k=0;k<3;k++){ e[k]+=v[k]*dt; v[k]*=q; } d.palm.x=C.x+e[0]*h; d.palm.y=C.y+e[1]*h; d.palm.z=C.z+e[2]*h; D.w[i]=smooth(H.w[i]); } return D; }   // a fake, or the ball knocked out of his hands: they go on from where they are, there is no follow-through
  const a=1-Math.exp(-H.tr*16), b=smooth(H.tr/.42), g=H.gh, f=smooth((H.tr-.12)/.50), c=smooth((H.tr-.08)/.45); for(let i=0;i<2;i++){ const d=D[i], sd=i?-1:1, e=H.e[i], me=i===H.s; let x=e[0], y=e[1], z=e[2]; if(me){ if(H.ev){ const v=H.ev[i], W=15, go=(p0,p1,u)=>p1+(p0-p1+(u+W*(p0-p1))*H.tr)*Math.exp(-W*H.tr), q=smooth(H.tr/.20); const E=H.fe||HD_DEF.fe; x=go(x,sd*E[0],v[0]); y=go(y,E[1],v[1])-.02*b-.060*f; z=go(z,E[2],v[2])+.040*f; d.n.x=sd*-.05; d.n.y=lerp(.62,-.35,q)-.45*f; d.n.z=lerp(.76,.85,q)-.20*f; } else { x+=(sd*.085-x)*a*.6; y+=(.375-y)*a-.03*b-.075*f; z+=(.205-z)*a+.045*f; d.n.x=sd*-.05; d.n.y=lerp(.45,-.35,a)-.45*f; d.n.z=.85-.20*f; } d.pole.x=sd*.35; d.pole.y=-.45; d.pole.z=.45; }
    else { const O=g==='both'?[.11,.300,.210]:g==='up'?[.150,.235,.190]:[.170,.100,.205]; x+=(sd*O[0]-x)*b; y+=(O[1]-y)*b; z+=(O[2]-z)*b; { const q=g==='both'?.35:1; x+=sd*.045*c*q; y-=.19*c*q; z+=.015*c*q; } d.n.x=-sd*.90; d.n.y=.10-.35*c; d.n.z=.35; d.pole.x=sd*.65; d.pole.y=-.60; d.pole.z=.15; }
    d.palm.x=C.x+x*h; d.palm.y=C.y+y*h; d.palm.z=C.z+z*h; D.w[i]=smooth(H.w[i]); }
  return D;
}
function hdRnd(p,k){ const x=Math.sin((p.num||0)*7.1+(p.lay?p.lay.jt:p.dkT||0)*913.7+(game.score[0]+game.score[1])*3.3+k*12.9)*43758.5; return x-Math.floor(x); }   // 0..1, the same for one whole trip to the ring and without touching the dice of the game
// How each man goes to the ring. w: how wide he swings the ball from one hip to the other, y: how much higher he carries it (a tall man keeps it away from the hands below), ln: how low he gets over it;
// and which finishes he likes (against 1 for everybody: roll, clutch, rev, power, std; see pickLayup)
const HD_OWN={30:{w:1.10,y:0,ln:.90,roll:2.4,rev:1.5,clutch:.6,power:.3},2:{w:1.30,y:-.01,ln:1.05,clutch:1.6,roll:1.2,power:.7},1:{w:.60,y:.12,ln:.55,roll:1.8,power:.8,clutch:.5},8:{w:1,y:0,ln:1,clutch:1.6},21:{w:.80,y:.05,ln:1.10,power:1.7,roll:.5},
  7:{w:1.25,y:0,ln:1.10,roll:1.8,rev:1.4,power:.6},23:{w:1.15,y:0,ln:1,clutch:2.2,rev:1.4},50:{w:.50,y:.13,ln:.90,power:2.2,roll:.3,clutch:.4},12:{w:.90,y:.02,ln:.80,std:1.8},33:{w:.65,y:.09,ln:1,power:1.7,roll:.7},
  5:{w:1.20,y:-.01,ln:1.15,roll:1.6,rev:1.6,power:.5},44:{w:.50,y:.12,ln:1.10,power:2,roll:.4},9:{w:1.10,y:0,ln:1,roll:1.4,clutch:1.4},42:{w:.55,y:.11,ln:1,power:1.9,roll:.5}}, HD_OWN0={w:1,y:0,ln:1}, hdOwn=p=>HD_OWN[p.num]||HD_OWN0;
// The two steps before a lay-up or a dunk: he takes the ball in both hands, swings it low past the far hip, away from the man beside him, and brings it up on the side he finishes on. How far he swings it differs from one time to the next, and now and then he keeps it high, away from the hands below.
const HD_GA=[[-.085,-.27,.165],[.105,-.255,.175],[.060,-.02,.205]], HD_GL=[[-.130,-.280,.165],[.115,-.260,.165],[.080,-.110,.205]], HD_GO=4.4;   // GL: the same before a lay-up, wider from hip to hip; GO: how fast the ball already goes up when his foot leaves the floor (m/s)
function hdGather(p,m,h,B,Q,pos,has,dt){
  const H=m.hg||(m.hg={w:0,on:false,b:new THREE.Vector3(),b1:new THREE.Vector3(),b0:[0,0,0],n:[new THREE.Vector3(),new THREE.Vector3()],e:null,D:_hdD()}), D=H.D, lay=p.state==='layup', jt=lay?(p.lay?p.lay.jt:.1):p.dkT||.08, live=(lay||p.state==='dunk')&&!p.jumped&&has&&!p.released&&m.ball.ph!==2;
  if(!D.w){ D.w=[0,0]; } D.two=D.lay=true; if(!live&&!(H.w>0)){ H.on=false; return null; } const C=hdMid(B,Q,pos,h,_hs1), o=_hsP;
  if(live&&(H.on||jt-p.t>(lay?.07:.13))){
    const s=lay?(p.lay&&p.lay.hand>0?1:-1):p.dkHand===0?1:-1;
    if(!H.on||p.t<H.t){ const q=m.ball; H.on=true; H.nb=true; H.t0=p.t; H.s=s; H.sw=lerp(.45,1.35,hdRnd(p,1)); H.up=hdRnd(p,2)>.70?.17:.05*hdRnd(p,3); H.b0[0]=clamp((q.x-C.x)*s/h,-.2,.2); H.b0[1]=clamp((q.y-C.y)/h,-.45,.1); H.b0[2]=clamp((q.z-C.z)/h,.10,.30); if(!H.tv) H.tv=new THREE.Vector3(); H.tv.set(q.vx||0,q.vy||0,q.vz||0); { const l=H.tv.length(); if(l>3.5) H.tv.multiplyScalar(3.5/l); } } H.t=p.t;
    const T=Math.max(.08,jt-H.t0), k=clamp((p.t-H.t0)/T,0,1), E=lay?HD_GL:HD_GA, own=lay?hdOwn(p):HD_OWN0, up=Math.min(.17,H.up+own.y), G=smooth(lay?(T-.24)/.20:(T-.16)/.18), mid=lay?lerp((H.b0[0]+E[1][0])/2,clamp(E[0][0]*H.sw*own.w,-.17,0),G):lerp(E[1][0],E[0][0]*H.sw,G), K=[hdKey(0,0,H.b0,0,0,0,.60,-.45,-.50),hdKey(1,.36,[mid,E[0][1]+up,E[0][2]+up*.15],0,0,0,.65,-.40,-.50),hdKey(2,lay?.68:.70,[E[1][0]*lerp(1,own.w,.5),E[1][1]+up*.9,E[1][2]],0,0,0,.65,-.40,-.50),hdKey(3,1,lay?[E[2][0],Math.min(E[2][1],H.b0[1]+5*T/h),E[2][2]]:E[2],0,0,0,.60,-.55,-.10)];   // with no time for it the ball goes up the short way
    if(lay){ K.t=1; K.v0=[H.tv.x*H.s*T/h,H.tv.y*T/h,H.tv.z*T/h]; K.v1=[0,HD_GO*T/h,0]; } motPath(K,null,k,o);
    H.b1.copy(H.b); H.b.set(C.x+H.s*o[0]*h,C.y+o[1]*h,C.z+o[2]*h); const tl=clamp(o[0]*3,-.4,.4)*H.s; H.w=dt>0?Math.min(1,H.w+dt/.10):1;
    for(let i=0;i<2;i++){ const d=D[i], sd=i?-1:1, n=H.n[i].set(-sd*.92,.30-sd*tl*.6,.26).normalize(); d.n.x=n.x; d.n.y=n.y; d.n.z=n.z; d.palm.x=H.b.x-n.x*BALL_R*.985; d.palm.y=H.b.y-n.y*BALL_R*.985; d.palm.z=H.b.z-n.z*BALL_R*.985; d.pole.x=sd*o[6]; d.pole.y=o[7]; d.pole.z=o[8]; D.w[i]=smooth(H.w); }
    H.e=[0,1].map(i=>[D[i].palm.x-C.x,D[i].palm.y-C.y,D[i].palm.z-C.z]); return D; }
  H.on=false; if(!H.e||!(H.w>0)){ H.w=0; return null; } H.w=Math.max(0,H.w-dt/.14); for(let i=0;i<2;i++){ const d=D[i], e=H.e[i]; e[1]+=dt*1.6*h/2; d.palm.x=C.x+e[0]; d.palm.y=C.y+e[1]; d.palm.z=C.z+e[2]; D.w[i]=smooth(H.w); } return D;   // the captured arms, or the ones of the finish, take over on the way up
}
// The finish. From the moment he leaves the floor the ball goes one way up, as in a jump shot: on from where it is and as fast as it moves, never standing still, and it leaves while the hand is still sending it. The hands go with the ball. Both are on it until LYP[k].two; then the one that finishes slides from beside it to under it and the other one comes away.
// p.lay.k: LYP in motion.js, places in heights of the player seen from his feet. The end is never further than this arm reaches (HD_FI.end of its length), so that something is left to follow through with.
const HD_FI={end:.925,max:.985,lift:.030,run:.065,roll:.040,slide:.30,v0:6.5,see:.022};   // see: an arm comes a little after what it is told, so it is told a little sooner
function hdLayOut(p,L,Y,t,h,px,py,pz){   // looked at once, when he leaves the floor: how the ball will fly when he lets go of it, and from where. His hand ends there and moves like that, so that the ball goes on as it went. Seen from him: speed (m/s), how far that place is from where his hand would have ended (h)
  const R=Math.max(0,L.rel-t), U=p.lv||{x:p.vx,z:p.vz}, R1=Math.min(R,.06), a=p.yaw+(L.turn||0)*(1-smooth(t/(L.rel*1.05))), c=Math.cos(a), s=Math.sin(a), e=Y.K[Y.K.length-1], x=e[1]*L.hand*h, z=e[3]*h, q={x:px+U.x*R+(p.vx-U.x)*R1+x*c+z*s,y:py+p.vy*R-4.905*R*R+Math.min(e[2],1.17)*h,z:pz+U.z*R+(p.vz-U.z)*R1-x*s+z*c}, o=p.floater?q:layPos(q), v=p.floater?solveShot(o,RIM,66,6):overIron(o,RIM,62), X=v.vx-U.x, Z=v.vz-U.z, dx=o.x-q.x, dz=o.z-q.z, l=Math.max(1,Math.hypot(dx,dz)/(.30*h))*h;
  return {v:[clamp((X*c-Z*s)*L.hand,-2.4,2.4),clamp(v.vy-p.vy+9.81*R,.9,4.6),clamp(X*s+Z*c,-3,2.4)],d:[(dx*c-dz*s)*L.hand/l,0,(dx*s+dz*c)/l]};
}
function hdLay(p,m,h,B,Q,pos,has,dt,px,py,pz){
  const L=p.lay, Y=p.state==='layup'&&p.jumped&&L&&LYP[L.k], H=m.fi||(m.fi={on:false,L:null,w:[0,0],b:new THREE.Vector3(),b1:new THREE.Vector3(),n:[new THREE.Vector3(),new THREE.Vector3()],n0:[new THREE.Vector3(),new THREE.Vector3()],tv:new THREE.Vector3(),no:-1,D:_hdD()}), D=H.D; if(!D.w){ D.w=[0,0]; D.two=D.lay=true; } if(!Y){ H.on=false; H.L=null; return null; }
  const t=p.t-L.jt, s=L.hand, fin=(Y.sw?-s:s)>0?0:1, live=has&&!p.released, o=_hsP;
  if(H.L!==L||t<H.t-1e-4){ const b=m.ball; if(!live){ H.on=false; return null; } H.L=L; H.on=true; H.nb=true; H.k=0; H.t=t-(dt>0?dt:0); H.tr=-1; H.b0=[clamp(b.x*s/h,-.30,.30),clamp(b.y/h,.36,1.10),clamp(b.z/h,.02,.38)]; const g=m.hg&&m.hg.w>.5; H.tv.set(b.vx||0,g?Math.min(b.vy||0,HD_GO):b.vy||0,b.vz||0); const l=H.tv.length(); if(l>HD_FI.v0) H.tv.multiplyScalar(HD_FI.v0/l); H.v0=[H.tv.x*s,H.tv.y,H.tv.z]; H.out=hdLayOut(p,L,Y,t,h,px,py,pz); for(let i=0;i<2;i++){ H.w[i]=g?1:0; const n=H.n0[i]; if(g) n.copy(m.hg.n[i]); else n.set((i?1:-1)*.92,.25,.25).normalize(); } }
  // how far on the way he is. A thumb that is still down holds the ball back a little: the hand goes slower then instead of waiting at the top
  if(H.tr<0){ const W=live&&p.meter&&p.meter.lay&&!p.meter.res&&p.layT==null?(p.meter.win+.02)*.75:0, T=L.rel+W, d=Math.max(0,t-H.t); H.k=T-H.t>.002?Math.min(1,H.k+d*(1-H.k)/(T-H.t)):1; } H.t=t; const T=L.rel, k=Math.min(1,H.k+HD_FI.see/T*smooth(H.k/.6)), sf=fin?-1:1, cl=fin?10:6; if(k<1) H.t1=t;
  const S=_hs1.copy(B.off[cl+1]).multiplyScalar(h).applyQuaternion(Q[cl]).add(_hsS.copy(B.off[cl]).multiplyScalar(h).applyQuaternion(Q[3])).add(pos[3]); S.y+=HD_FI.lift*h*smooth(k/.5); const AL=(B.len[cl+2]+B.len[cl+3]+B.hand*.46)*h;
  if(live){
    const K=Y.K.map((q,i)=>{ const a=_hsK[i]; for(let j=0;j<10;j++) a[j]=q[j]; return a; }), e=K[K.length-1], r=1.7*Math.sin(Math.PI*k)*(1-k); for(let j=0;j<3;j++) K[0][j+1]=H.b0[j]; K.t=1; K.v0=[H.v0[0]*T/h,H.v0[1]*T/h,H.v0[2]*T/h]; const V=H.out.v; K.v1=[V[0]*T/h,V[1]*T/h,V[2]*T/h]; e[1]+=H.out.d[0]; e[3]+=H.out.d[2];
    { const q=HD_FI.end*AL/h, x=s*e[1]-S.x/h, z=e[3]-e[6]*BALL_R/h-S.z/h, y=S.y/h+Math.sqrt(Math.max(.01,q*q-x*x-z*z))+e[5]*BALL_R/h; e[2]=Math.min(e[2],y); }
    if(!Y.sw&&K.length===3){ const a=K[1][0], u=a, u2=u*u, u3=u2*u; K[1][2]=(2*u3-3*u2+1)*K[0][2]+(u3-2*u2+u)*K.v0[1]+(3*u2-2*u3)*e[2]+(u3-u2)*K.v1[1]; }   // one even way up, no stop in the middle
    motPath(K,null,k,o); const x=o[0]+.055*(hdRnd(p,4)-.5)*r, y=o[1]+.05*(hdRnd(p,5)-.6)*r, z=o[2]+.03*(hdRnd(p,6)-.4)*r, up=k<1?0:HD_FI.run*(1-Math.exp(-(t-(H.t1||0))/HD_FI.run)); H.b1.copy(H.b); H.b.set(s*(x*h+V[0]*up),y*h+V[1]*up,z*h+V[2]*up);
    const g=Y.two?smooth((k-Y.two+.16)/HD_FI.slide):1, off=Y.two&&k>=Y.two; H.no=off?1-fin:Y.two?-1:1-fin; const rl=smooth((k-.72)/.28)*HD_FI.roll*h*(Y.und?-1:1);
    for(let i=0;i<2;i++){ const d=D[i], sd=i?-1:1, n=H.n[i], a=i===fin?g:0; n.set(lerp(-sd*.92,s*o[3],a),o[4]*lerp(.45,1,a),o[5]*lerp(.6,1,a)).normalize(); const u=smooth(k/.34); if(u<1) motSlerp(H.n0[i],_hs2.copy(n),u,n); d.n.x=n.x; d.n.y=n.y; d.n.z=n.z; d.pole.x=sd*o[6]; d.pole.y=o[7]; d.pole.z=o[8]; }
    { const n=H.n[fin], P=_hs2.copy(H.b).addScaledVector(n,-BALL_R*.985).sub(S), l=P.length(), a=HD_FI.end*AL, c=(HD_FI.max-HD_FI.end)*AL; if(l>a) H.b.addScaledVector(P,(a+c*(1-Math.exp(-(l-a)/c)))/l-1); }   // no further than the arm is long
    const O=H.of||(H.of=[new THREE.Vector3(),new THREE.Vector3()]); for(let i=0;i<2;i++){ const d=D[i], n=H.n[i]; O[i].set(0,0,0); if(i===fin) O[i].set(0,-n.z*rl,n.y*rl); d.palm.x=H.b.x-n.x*BALL_R*.985+O[i].x; d.palm.y=H.b.y-n.y*BALL_R*.985+O[i].y; d.palm.z=H.b.z-n.z*BALL_R*.985+O[i].z; H.w[i]=i===H.no?Math.max(0,H.w[i]-dt/.17):dt>0?Math.min(1,H.w[i]+dt/.09):1; D.w[i]=smooth(H.w[i]); }
    const f=D[fin].palm, E=H.e, C=[(f.x-S.x)/h,(f.y-S.y)/h,(f.z-S.z)/h]; if(E&&dt>0&&!H.nb) H.ev=C.map((v,i)=>clamp((v-E[i])/dt,-3,3)); else H.ev=[0,0,0]; H.e=C; return D; }
  H.on=false; if(!H.e){ return null; } if(H.tr<0) H.tr=0; H.tr+=dt;
  // the ball is gone: the hand goes on after it, folds over and comes down
  const fr=p.released&&!has, q=fr?smooth((H.tr-(Y.hold||.10))/.32):1, w=11, a=Math.exp(-w*H.tr), G=[sf*.02,Math.sqrt(Math.max(.02,(HD_FI.max*AL/h)**2-.17*.17)),.17-HD_FI.roll]; for(let i=0;i<2;i++){ const d=D[i]; H.w[i]=i===fin&&fr?Math.min(1,H.w[i]+dt/.09):Math.max(0,H.w[i]-dt/.17); D.w[i]=smooth(H.w[i])*(i===fin?1-q:1); }
  { const d=D[fin], e=H.e, v=H.ev, y=[0,1,2].map(j=>G[j]+(e[j]-G[j]+(v[j]+w*(e[j]-G[j]))*H.tr)*a), n=H.n[fin], c=smooth(H.tr/.16); d.palm.x=S.x+y[0]*h; d.palm.y=S.y+(y[1]-.10*smooth((H.tr-.08)/.40))*h; d.palm.z=S.z+y[2]*h; const N=_hs2.set(n.x*.5,Y.und?.35:-.30,Y.und?-.93:.95).normalize(); motSlerp(n,N,c*.8,_hsV); d.n.x=_hsV.x; d.n.y=_hsV.y; d.n.z=_hsV.z; }
  return D.w[0]>.002||D.w[1]>.002?D:null;
}
// ---------- the pass ----------
// From the moment the ball is in his hands: drawn in to the chest when there is time for it, then pushed along the line of the pass with the hand behind the ball and the other one beside it.
// It is let go exactly where the rules let it go (passRelLocal); the arms go on through that point, thumbs down, and come back past the chest.
const HD_PS={grip:.7,push:.055,hold:.13,down:.24,turn:1.05,acc:30,out:4.5}, _hpe=[0,0,0];
function hdPass(p,m,h,B,Q,pos,has,py,dt){
  const H=m.hp||(m.hp={w:[0,0],on:false,tr:9,b:new THREE.Vector3(),b1:new THREE.Vector3(),b0:[0,0,0],n:[new THREE.Vector3(),new THREE.Vector3()],tv:new THREE.Vector3(),e:null,D:_hdD(),one:-1,ty:'chest'}), D=H.D, W=p.passW, st=p.state, live=!!W&&has&&m.ball.ph!==2&&(st==='idle'||st==='move')&&!(p.fall>0)&&!!p.passDir;
  if(!D.w){ D.w=[0,0]; D.two=D.lay=false; } if(!live&&!(H.w[0]>0||H.w[1]>0)){ H.on=false; return null; } const C=hdMid(B,Q,pos,h,_hs1);
  const th=m.ht?m.ht.b:0, cs=Math.cos(th), sn=Math.sin(th), toC=v=>{ const x=v.x-C.x, z=v.z-C.z; v.x=C.x+x*cs-z*sn; v.z=C.z+x*sn+z*cs; return v; }, toR=v=>{ const x=v.x-C.x, z=v.z-C.z; v.x=C.x+x*cs+z*sn; v.z=C.z-x*sn+z*cs; return v; }, tR=v=>{ const x=v.x; v.x=x*cs+v.z*sn; v.z=-x*sn+v.z*cs; };   // everything here is seen from his shoulders, which turn to the man he passes to (hdTrunk)
  if(live){
    const q=toC(_hs3.copy(m.ball)), d=p.passDir, az=clamp(d.az-th,-1.25,1.25), fx=Math.sin(az), fz=Math.cos(az), hi=W.type==='lob', lo=W.type==='bounce', r=passRelLocal(p), E=_hpe; r.y-=py; toC(r); E[0]=(r.x-C.x)/h; E[1]=(r.y-C.y)/h; E[2]=(r.z-C.z)/h; { const l=clamp((hi?.20:.27)-(E[0]*fx+E[2]*fz),0,.13); E[0]+=fx*l; E[2]+=fz*l; }   // he may be bent over the ball: it still leaves in front of the shoulders, not under the chin
    const st0=!H.on; if(st0){ H.on=true; if(H.bo) H.bo.on=false; H.nb=true; H.T0=Math.max(W.T,.02); H.b0[0]=(q.x-C.x)/h; H.b0[1]=(q.y-C.y)/h; H.b0[2]=(q.z-C.z)/h; H.one=W.one??-1; H.no=-1; H.jn=[.05,.05]; H.kj=[0,0]; H.g0=[0,1].map(i=>{ if(!m.rc) return null; const v=toC(_hs2.copy(m.rc[i].ha)), x=q.x-v.x, y=q.y-v.y, z=q.z-v.z, l=Math.hypot(x,y,z); return l>.02&&l<BALL_R*1.5?[x/l,y/l,z/l]:null; }); const v=_hs2.set(m.ball.vx||0,m.ball.vy||0,m.ball.vz||0), l=v.length(); if(l>2.5) v.multiplyScalar(2.5/l); H.tv.copy(v); H.v0=[(v.x*cs-v.z*sn)*H.T0/h,v.y*H.T0/h,(v.x*sn+v.z*cs)*H.T0/h];
      H.p0=[0,1].map(i=>{ const P=m.ez&&m.ez[i]&&m.ez[i].on?m.ez[i].p:null, s=i?-1:1; return P?[P.x*cs-P.z*sn,P.y,P.x*sn+P.z*cs]:[s*.6,-.5,-.45]; }); }
    const G=smooth((H.T0-.07)/.06), pk=[E[0]*.35,hi?-.02:lo?-.22:-.15,.190]; for(let i=0;i<3;i++) pk[i]=lerp(lerp(H.b0[i],E[i],.5),pk[i],G);
    const d1=Math.hypot(pk[0]-H.b0[0],pk[1]-H.b0[1],pk[2]-H.b0[2]), d2=Math.hypot(E[0]-pk[0],E[1]-pk[1],E[2]-pk[2]), t1=clamp(d1/(d1+.8*d2+1e-4),.42,.72), K=_hpk; K[0]=hdKey(0,0,H.b0,0,0,0,.60,-.50,-.45); K[1]=hdKey(1,t1,pk,0,0,0,.62,-.55,-.35); K.v0=H.v0; const K2=hdKey(2,1,E,0,0,0,.55,-.70,-.10), ve=HD_PS.out*H.T0/h; K2[10]=fx*ve; K2[11]=(hi?.6:lo?-.35:.12)*ve; K2[12]=fz*ve;   // as far apart in time as they are in space; he is still pushing when it leaves his hands
    const k=clamp(1-W.T/H.T0,0,1), nOf=(i,n)=>{ const sd=i?-1:1, me=H.one<0||i===H.one, a=H.one<0?.80:me?.22:.94, b=H.one<0?.55:me?.93:.10; return n.set(-sd*a*fz+b*fx,hi?(me?.42:.25):lo?(me?-.12:.22):(me?.10:.24),sd*a*fx+b*fz).normalize(); };
    if(st0&&m.rc) for(let i=0;i<2;i++) if(m.ball.hd!==i){ let kj=0; const P=m.rc[i].ha, v=toC(_hs2.copy(P)), n=nOf(i,H.n[i]); for(let f=.2;f<.93&&!kj;f+=.1){ if(f*H.T0<.045) continue; const o=motPath(K,K2,f,_hsP), l=Math.hypot(v.x-C.x-o[0]*h+n.x*BALL_R,v.y-C.y-o[1]*h+n.y*BALL_R,v.z-C.z-o[2]*h+n.z*BALL_R); if(l<.03*h+HD_PS.acc*(f*H.T0)**2) kj=f; }   // the free hand goes straight to where it can meet the ball in time
      if(!kj||_hs2.copy(P).sub(pos[3]).applyQuaternion(_hdQ.copy(Q[3]).invert()).z<-.03*h||(P.x-_own[0])*_own[3]+(P.z-_own[2])*_own[4]<-.02*h){ H.no=i; H.one=1-i; } else { H.kj[i]=kj; H.jn[i]=kj*H.T0; } }
    if(H.no<0&&H.one>=0&&(H.one?-1:1)*fx<-.35) H.one=-1; H.ty=W.type==='oop'?'lob':W.type; H.fx=fx; H.fz=fz; if(H.tr!==0) H.e0=false; H.tr=0; const o=motPath(K,K2,k,_hsP);
    H.b1.copy(H.b); toR(H.b.set(C.x+o[0]*h,C.y+o[1]*h,C.z+o[2]*h)); motBallOff(H.b,h,BALL_R*1.02,H.bo||(H.bo={on:false,a:0}),d.sg,dt); toC(H.b);
    for(let i=0;i<2;i++) if(H.one<0||i===H.one){ const x=H.b.x-C.x-(i?-.105:.105)*h, y=H.b.y-C.y, z=H.b.z-C.z, l=Math.hypot(x,y,z), g=Math.max(0,.225*h-l); if(g>0){ const X=x*.5+fx*.12*h, Z=Math.max(z,0)*.5+fz*.12*h+.03*h, q=Math.hypot(X,Z)||1; H.b.x+=X/q*g*1.15; H.b.z+=Z/q*g*1.15; } }   // not right past a shoulder: the arm would have to fold up there and its elbow to flip
    const zm=C.z+.085*h; const nr=H.nr=1-smooth(((H.b.z-C.z)/h-.15)/.15);   // a palm between the ball and his own chest stays in front of the chest
    const e0=H.tr===0&&H.e0?H.e:null; H.e0=true; H.e=[]; for(let i=0;i<2;i++){ const t=D[i], sd=i?-1:1, n=nOf(i,H.n[i]), g=H.g0[i], kj=H.kj[i], bb=_hs4.copy(H.b); if(g) motArc(_hsJ2.set(g[0],g[1],g[2]),_hs2.copy(n),smooth(k/HD_PS.grip),_hsV.set(-sd*.86,-.5,.1),n);   // the hand that has the ball slides round it to where the pass needs it
      if(kj>k){ const r=motPath(K,K2,kj,_hsJ); bb.lerp(_hs2.set(C.x+r[0]*h,C.y+r[1]*h,C.z+r[2]*h),smooth((kj-k)/.12)); }
      t.palm.x=bb.x-n.x*BALL_R*.985; t.palm.y=bb.y-n.y*BALL_R*.985; t.palm.z=Math.max(bb.z-n.z*BALL_R*.985,Math.min(zm,bb.z)); toR(t.palm); motBallOff(t.palm,h,.030*h); { const v=toC(_hs2.copy(t.palm)); const e=[(v.x-C.x)/h,(v.y-C.y)/h,(v.z-C.z)/h]; H.e.push(e); const V=H.v||(H.v=[[0,0,0],[0,0,0]]); for(let a=0;a<3;a++) V[i][a]=e0&&dt>0?clamp((e[a]-e0[i][a])/dt,-3,3):0; } const L=(H.la||(H.la=[[],[]]))[i]; L[0]=n.x; L[1]=n.y; L[2]=n.z; tR(n); t.n.x=n.x; t.n.y=n.y; t.n.z=n.z; { const P=H.p0[i], w=smooth((H.T0-W.T)/.13); t.pole.x=lerp(P[0],sd*lerp(o[6],1.1,nr),w); t.pole.y=lerp(P[1],lerp(o[7],-.30,nr),w); t.pole.z=lerp(P[2],lerp(o[8],.10,nr),w); L[3]=t.pole.x; L[4]=t.pole.y; L[5]=t.pole.z; } tR(t.pole); H.w[i]=i===H.no?Math.max(0,H.w[i]-dt/.12):dt>0?Math.min(1,H.w[i]+dt/H.jn[i]):1; D.w[i]=smooth(H.w[i]); }   // H.no: a hand that is still behind him or too far away has no time to come round to the ball, he passes with the other one. H.jn: how long it takes to come to the ball, H.kj: at what point of its way
    toR(H.b); return D;
  }
  H.on=false; H.tr+=dt; const go=has||p.fall>0||!(st==='idle'||st==='move')||!H.e; if(go||H.tr>HD_PS.hold) for(let i=0;i<2;i++) H.w[i]=Math.max(0,H.w[i]-dt/(go?.12:HD_PS.down)); else for(let i=0;i<2;i++) if(i!==H.no) H.w[i]=Math.min(1,H.w[i]+dt/.05);
  if(!H.e){ D.w[0]=D.w[1]=0; return D; }
  const u=1-Math.exp(-H.tr*22), go2=(a,b,v,w=22)=>{ const A=a-b; return b+(A+(v+w*A)*H.tr)*Math.exp(-w*H.tr); }, nr=(H.nr||0)*(1-smooth(H.tr/.2)), g=smooth(H.tr/.26), y1=H.ty==='lob'?.20:H.ty==='bounce'?-.20:-.015; for(let i=0;i<2;i++){ const t=D[i], sd=i?-1:1, e=H.e[i], me=H.one<0||i===H.one; let x=e[0], y=e[1], z=e[2];
    if(me){ const l=H.one<0?.050:.030, v=H.v?H.v[i]:[0,0,0]; x=go2(x,H.fx*.345+sd*l*H.fz,v[0]); y=go2(y,y1,v[1]); z=go2(z,H.fz*.345-sd*l*H.fx,v[2]); t.n.x=H.fx*lerp(.8,.45,u)+sd*.35*u; t.n.y=lerp(.05,-.80,u); t.n.z=H.fz*lerp(.8,.45,u); t.pole.x=sd*lerp(.75,1.1,nr); t.pole.y=lerp(-.70,-.35,u); t.pole.z=lerp(-.05,.10,nr); }
    else { const v=H.v?H.v[i]:[0,0,0]; x=go2(x,sd*.135,v[0],13); y=go2(y,-.17,v[1],13); z=go2(z,.185,v[2],13); t.n.x=-sd*.80; t.n.y=-.10; t.n.z=.50; t.pole.x=sd*lerp(.65,1.1,nr); t.pole.y=lerp(-.60,-.35,nr); t.pole.z=lerp(-.35,.10,nr); }
    if(H.la){ const L=H.la[i], k=smooth(H.tr/.11); t.n.x=lerp(L[0],t.n.x,k); t.n.y=lerp(L[1],t.n.y,k); t.n.z=lerp(L[2],t.n.z,k); t.pole.x=lerp(L[3],t.pole.x,k); t.pole.y=lerp(L[4],t.pole.y,k); t.pole.z=lerp(L[5],t.pole.z,k); }   // hands and elbows turn over as they go through the ball
    t.palm.x=C.x+x*h; t.palm.y=C.y+y*h; t.palm.z=C.z+z*h; toR(t.palm); tR(t.n); tR(t.pole); motBallOff(t.palm,h,.048*h); D.w[i]=smooth(H.w[i]); }
  return D;
}
// A move is sold with the shoulders and the head before the ball goes: he drops the shoulder and looks the way he is not going, then the other shoulder comes through low.
// ln: chest down, r: lean to his left (+), tw: shoulders turned to his left (+), hd: the head on top of that. [while he fakes, when he goes]
const HD_SELL={cross:{ln:[.15,.24],r:[-.22,.19],tw:[-.22,.27],hd:[-.38,.14]},btb:{ln:[.12,.20],r:[-.18,.17],tw:[-.16,.30],hd:[-.34,.12]},btl:{ln:[.16,.20],r:[-.16,.14],tw:[-.18,.22],hd:[-.32,.10]},inout:{ln:[.13,.24],r:[-.26,.20],tw:[-.26,.22],hd:[-.42,.12]},
  hesi:{ln:[-.05,.27],r:[0,0],tw:[0,0],hd:[0,0]},spin:{ln:[.17,.13],r:[0,0],tw:[.24,.10],hd:[.55,.20]},stepback:{ln:[.22,-.07],r:[0,0],tw:[0,0],hd:[0,0]},jab:{ln:[.19,.02],r:[.10,0],tw:[.16,0],hd:[.10,0]}}, _hse={ln:0,r:0,tw:0,hd:0,on:false};
const HD_SHD=.55;
function hdSell(p,m,dt){
  const e=_hse; e.ln=e.r=e.tw=e.hd=0; e.on=false; if(p.ref||p.fall>0||p.stumbleT>0||game.ball.holder!==p) return e; const V=p.state==='move'?p.mv:null;
  if(!V){ if(p.state==='idle'&&p.firstStep>0&&!p.passW&&!(p.catchT>0)) e.ln=.15*smooth(p.firstStep/.35)*clamp(Math.hypot(p.vx,p.vz)/3.2,0,1);   // the first step out of a move stays low
    const R=p.tk; let t=0; if(R&&R.k==='drive'&&R.o&&p.state==='idle'&&!p.passW&&!(p.catchT>0)&&!(p.y>.02)){ const y=p.ryaw??p.yaw, c=Math.cos(y), s=Math.sin(y), x=(R.o.rx??R.o.x)-(p.rx??p.x), z=(R.o.rz??R.o.z)-(p.rz??p.z), az=Math.atan2(x*c-z*s,x*s+z*c), sd=(p.ballSideCur||p.ballSide||-1)>0?1:-1; t=sd*clamp(.95+az*sd,0,HD_SHD)*R.w*smooth((2.3-Math.abs(az))/.6); }
    if(m.sh===undefined) m.sh=0; motFollow(m,'sh',t,7,dt||0); e.tw=m.sh; return e; }   // he goes into his man with the shoulder that is away from the ball: the body is between the two
  const S=HD_SELL[V.type]; if(!S) return e; if(V.sg===undefined){ const c=Math.cos(V.yaw0), s=Math.sin(V.yaw0); V.sg=V.type==='spin'?(V.cap?V.cap.dir:V.s):V.type==='jab'?-(p.ballSide||1):V.lx*c-V.lz*s>=0?1:-1; }
  const F=MOVES[V.type].fakeT, g=smooth((V.t-F*.72)/(F*.55)), out=1-smooth((V.t/V.dur-.80)/.20)*.6, k=clamp(.72+((p.a.handle||75)-60)*.011,.72,1.12); e.on=true;
  e.ln=lerp(S.ln[0],S.ln[1],g)*(V.type==='hesi'?1:k); e.r=lerp(S.r[0],S.r[1],g)*V.sg*k*out; e.tw=lerp(S.tw[0],S.tw[1],g)*V.sg*k*out; e.hd=lerp(S.hd[0],S.hd[1],g)*V.sg*k*out; return e;
}
// The other side of the ball: the arm does not go out alone. A steal is a lunge from the hips with that shoulder in front, a hand in the shooter's face takes the shoulder up with it, and in both the trunk comes back later than the hand.
function hdGuard(p,m,e,dt){
  if(p.ref||p.fall>0||game.ball&&game.ball.holder===p) return; const st=p.state;
  if(st==='steal'){ const sd=p.stealSide||1, t=p.t, hit=p.stealRes==='hit', up=smooth(t/STEAL_T), th=smooth((t-STEAL_T)/.14), rc=smooth((t-(hit?.26:.32))/(STEAL_DUR-.24)); e.on=true; e.ln=(.40*up+(hit?-.06:.05)*th)*(1-rc); e.tw=-sd*(.44*up-.62*th*(hit?1:.75))*(1-rc); e.r=sd*.13*up*(1-rc); return; }
  if(st==='jump'&&p.jumpKind==='block'&&p.y>.02&&m.upS) return blkBody(p,m,e,dt);
  if(st==='idle'&&m.ct&&m.ct.s&&!(p.y>.02)){ e.on=true; e.tw=-m.ct.s*.30; e.r=-m.ct.s*.09; e.ln=-.10; }
}
const HD_LY={ln:.56,tw:.34,dip:.10,up:.17,open:-.18};   // a lay-up: how far the chest goes down over the ball, turns with it from one hip to the other and drops that shoulder; in the air: the finishing shoulder up and to the front
const _szZ=new THREE.Vector3(0,0,1), _hclv=[[6,1],[10,-1]], HD_PUMP={ln:.040,r:.030,sh:.16};
const hdLive=m=>!!(m.hs&&m.hs.on);   // the ball is on its way up in his hands
function hdTrunk(p,m,Q,dt){   // the chest goes down with the ball and opens to the side of the other hand; each a little differently
  let ln=0, tw=0, rl=0, pt=0; if(p.state==='shoot'&&m.act==='shoot'){ const S=hdVar(p), g=p.gather||.3, u=clamp(p.t/g,0,1.6); if(p.pump) ln=.11*(1-hdFakeUp(p.pump.t)); else ln=p.released?-S.ln*.6:u<1?.13*Math.sin(Math.PI*clamp(u/.95,0,1)):-S.ln*smooth((u-1)/.5); tw=p.pump?S.tw*.4:S.tw*smooth(u); rl=(S.r||0)*smooth(u); }
  else if(p.passW||m.hp&&m.hp.tr<.20){ if(p.passW&&p.passDir) m.pt=p.passDir.sg*clamp((Math.abs(p.passDir.az)-.2)*.75,0,HD_PS.turn)*passTurn(p); ln=p.passW?.035:m.hp.ty==='lob'?-.03:.10; const a=m.ht?m.ht.b:0; rl=ln*Math.sin(a); ln*=Math.cos(a); pt=m.pt||0; }   // he steps into a pass, and his shoulders turn to the man it goes to
  else if(p.state==='layup'&&p.lay&&!(p.fall>0)){ const L=p.lay, s=L.hand>0?1:-1, G=smooth((L.jt-.16)/.20), u=clamp(p.t/L.jt,0,1), a=p.t-L.jt; if(!p.jumped){ const w=smooth(u/.28)*(1-smooth((u-.66)/.30)); const own=hdOwn(p); ln=HD_LY.ln*own.ln*G*w; tw=s*HD_LY.tw*lerp(1,own.w,.6)*G*Math.sin(2*Math.PI*clamp((u-.12)/.88,0,1))*-1; rl=s*HD_LY.dip*G*w; } else { const k=smooth(a/(L.rel*.8))*(p.released?1-smooth((p.t-(p.relAtT||p.t)-.10)/.28):1); rl=-s*HD_LY.up*k; tw=s*HD_LY.open*k; } }   // two steps with the chest low over the ball, then everything goes up behind the hand that finishes: that shoulder is the highest point of him
  else if(p.catchT>0&&p.grab&&game.ball.holder===p&&!(p.y>.03)) ln=.07*Math.sin(Math.PI*clamp((game.time-p.grab.t)/.30,0,1));   // and gives with a catch
  else if(p.rc){ const b=rxTrunk(p); if(b){ ln=b[0]; tw=b[1]*(m.mir?-1:1); } }   // and a fist is pumped with the whole back
  const e=hdSell(p,m,dt); if(!e.on) hdGuard(p,m,e,dt||0); ln+=e.ln; const o=m.ht||(m.ht={a:0,b:0,c:0,h:0,p:0,d:0});
  { const B=m.ball, on=B.dr&&B.ph>0&&game.ball.holder===p&&(p.state==='idle'||p.state==='move'), k=on?clamp((B.pv||3)/4,.6,1.4)*(m.beat&&m.beat.pm||1)*(B.ph===1?B.push>0?1:-.55:B.t<.09?.8:0):0; motFollow(o,'p',k,24,dt||0); motFollow(o,'d',on?(B.hd?-1:1):o.d>0?.001:-.001,12,dt||0); if(Math.abs(o.p)>.004){ ln+=HD_PUMP.ln*o.p; rl+=HD_PUMP.r*o.p*o.d; for(const [cl,sd] of _hclv){ const w=Math.max(0,o.d*sd); if(w>.02) Q[cl].premultiply(_qa1.setFromAxisAngle(_szZ,-sd*w*HD_PUMP.sh*o.p)); } } }   // the arm does not drive the ball down alone: the shoulder drops into it and a bit of the chest goes with it, and it comes up again with the ball
  motFollow(o,'a',ln,20,dt); motFollow(o,'b',tw*(m.mir?-1:1)+e.tw+pt,pt?24:e.on?20:m.hp&&m.hp.tr<.7?9:14,dt); motFollow(o,'c',e.r+rl,e.on?19:11,dt); motFollow(o,'h',e.hd,e.on?22:10,dt); if(Math.abs(o.c)>.002) for(const [f,l] of _lean) for(const i of l) Q[i].premultiply(_qa1.setFromAxisAngle(_szZ,-o.c*f)); if(Math.abs(o.a)>.002) for(const [f,l] of _lean) for(const i of l) Q[i].premultiply(_qa1.setFromAxisAngle(S_X,o.a*f)); if(Math.abs(o.b)>.002) for(const [f,l] of _wind) for(const i of l) Q[i].premultiply(_qa1.setFromAxisAngle(_up,o.b*f));
}

// ---------- the pump fake ----------
// Let go before he leaves the floor and it was only a fake: the ball goes up to the forehead, the knees stay bent, and it comes down again. Whoever goes for it is in the air for the next half second.
function pumpFake(p){
  if(p.pump||p.ftShot) return; p.meter=null; p.jumped=false; p.fade=false; const again=p.pfAt!==undefined&&game.time-p.pfAt<5&&game.time>=p.pfAt?(p.pfN||0)+1:0; p.pfN=again; p.pfAt=game.time; p.pump={t:Math.max(0,Math.min(.10,p.t-(p.shotW||0))),bit:false}; drain(p,1.2);
  for(const d of opponents(p)) if(!isUser(d)&&d.state==='idle'&&!(d.y>0)&&Math.hypot(d.x-p.x,d.z-p.z)<2.6){ d.contestT=-1; d.handUpT=Math.max(d.handUpT||0,.55); }   // whoever has not left the floor yet gets a hand up; who still goes for it is settled in hdBite
  floatText('假投',p.x,p.y+p.h+0.5,p.z,'#ffffff',15);
}
function hdFakeTick(p,dt){   // true: he is still at it, the shot itself does not go on
  const F=p.pump; if(!F) return false; const b=game.ball; if(b.holder!==p||b.state==='dead'||p.fall>0){ p.pump=null; if(p.state==='shoot'&&!p.released){ p.state='idle'; p.t=0; } return true; }
  p.t+=dt; if(p.t<(p.shotW||0)) return true; F.t+=dt; if(!F.bit&&F.t>HD_FAKE.up*.75){ F.bit=true; hdBite(p); }
  if(F.t>=HD_FAKE_T||isUser(p)&&F.t>HD_FAKE.up+.10&&p.desire.mag>.6){ p.pump=null; p.state='idle'; p.t=0; p.sbWindow=.7; p.firstStep=.55; if(!isUser(p)){ p.mode='drive'; p.decT=.12; } }
  return true;
}
function hdBite(p){
  const thr=isThree(p.x,p.z), rate=thr?p.a.three:p.a.mid; for(const d of opponents(p)){ if(isUser(d)||d.state!=='idle'||d.y>0||d.fall>0||d.biteT>0||d.stumbleT>0||d.box||d.screenedT>0) continue; const dx=p.x-d.x, dz=p.z-d.z, l=Math.hypot(dx,dz)||1; if(l>2.3||l<.35) continue;
    let pr=.28+(rate-76)*.010-(d.a.def-77)*.008+(d.team===1?DIFF[game.diff].bite:0)-Math.max(0,l-1.5)*.25; pr*=Math.pow(.45,p.pfN||0); if(Math.random()>=clamp(pr,.03,.6)) continue;   // nobody falls for the same thing three times
    d.handUpT=0; doJump(d,'block',dx/l*.7,dz/l*.7); if(d.state==='jump'){ d.contestT=-1; floatText('骗起来了!',d.x,d.h+.5,d.z,'#7dffb0',16); if(p.team===0) game.cheer=Math.max(game.cheer||0,.7); break; } }
}
function hdAiFake(p){   // a computer player with a hand in his face: now and then he shows the ball first. true: he does
  if(p.sbWindow>0||game.shotClock<4||game.mode!=='game'||(p.pfAt!==undefined&&game.time-p.pfAt<6)) return false; const n=nearestOpp(p); if(!n.p||n.d>1.6||n.p.y>.05||Math.random()>=.14+(p.a.mid-75)*.003) return false;
  startJumper(p,false); pumpFake(p); return true;
}

// ---------- the ball and the legs ----------
// The ball and the dribbling hand go past his own legs and the legs of the men beside him, not through them. The legs are taken as they are about to be drawn: hip, knee, ankle, toes.
const _lgS=()=>[0,1].map(()=>[0,1,2,3].map(()=>new THREE.Vector3())), _lg=_lgS(), _lgN=_lgS(),   // where they are now, and where they will be in LG_T seconds
  LG_T=.06, _lgO={x:0,z:0}, _lgQ=new THREE.Vector3(), LG_R=[[.0505,.0375],[.029,.0205],[.024,.021]];   // how thick, in body heights: thigh with the shorts over it, shin, foot
function lgLegs(m,pos,Q,off,par,B,h,dt){   // before the arms are drawn: where the knees will be
  for(let i=0;i<2;i++){ const th=i?18:14, L=_f[i], P=_lg[i]; P[0].copy(off[th]).multiplyScalar(h).applyQuaternion(Q[par[th]]).add(pos[par[th]]); const k=ik(P[0],L.an,B.len[th+1]*h,B.len[th+2]*h,L.pole); P[1].set(k.B.x,k.B.y,k.B.z); P[2].set(k.C.x,k.C.y,k.C.z); P[3].copy(off[th+3]).multiplyScalar(h).applyQuaternion(L.q).add(P[2]);
    const W=(m.lgp||(m.lgp=_lgS()))[i], N=_lgN[i]; for(let k=0;k<4;k++){ N[k].subVectors(P[k],W[k]); const l=N[k].length(), v=dt>0?l/dt:99; N[k].multiplyScalar(v>14?0:LG_T/dt).add(P[k]); W[k].copy(P[k]); } }
}
function lgSeg(q,ax,ay,az,bx,by,bz,ra,rb,bias,bz0){   // moves q sideways out of one piece of a leg; bias, bz0: which way he would rather have it (to his left, to the front) when it is in the middle of the leg
  const ux=bx-ax, uy=by-ay, uz=bz-az, t=clamp(((q.x-ax)*ux+(q.y-ay)*uy+(q.z-az)*uz)/(ux*ux+uy*uy+uz*uz||1e-9),0,1), dx=q.x-ax-ux*t, dy=q.y-ay-uy*t, dz=q.z-az-uz*t, r=ra+(rb-ra)*t, d2=dx*dx+dy*dy+dz*dz; if(d2>=r*r) return;
  const u=1-Math.sqrt(d2)/r; let nx=dx/r+bias*u, nz=dz/r+bz0*u; const l=Math.hypot(nx,nz)||1; nx/=l; nz/=l; const b=dx*nx+dz*nz, g=-b+Math.sqrt(Math.max(0,b*b+r*r-d2)); q.x+=nx*g; q.z+=nz*g;
}
function lgOut(x,y,z,h,R,bias,bz0,S=_lg,own=false){   // how far a ball (or a hand) of radius R at this place has to go to be clear of every leg around it
  const q=_lgQ.set(x,y,z); for(let n=0;n<2;n++){ for(const P of S) for(let k=0;k<3;k++) lgSeg(q,P[k].x,P[k].y,P[k].z,P[k+1].x,P[k+1].y,P[k+1].z,LG_R[k][0]*h+R,LG_R[k][1]*h+R,bias,bz0);
    for(let j=0;j<_tcn;j++){ const N=_tcN[j], F=N.l; if(own||N.d>1.3) continue; const X=S===_lgN?-N.vx*LG_T:0, Z=S===_lgN?-N.vz*LG_T:0, A=N.s; lgSeg(q,A[0]+X,A[1],A[2]+Z,A[10]+X,A[11],A[12]+Z,.060*N.h+R,.054*N.h+R,bias*.5,-.3); if(N.o.ta&&N.o.state!=='steal'){ const G=N.a; for(let e=0;e<18;e+=9) for(let k=0;k<6;k+=3) lgSeg(q,G[e+k]+X,G[e+k+1],G[e+k+2]+Z,G[e+k+3]+X,G[e+k+4],G[e+k+5]+Z,.021*N.h+R,.016*N.h+R,bias*.5,-.3); } if(!N.o.tg) continue; for(let e=0;e<18;e+=9) for(let k=0;k<2;k++){ const a=e+k*3, T=LG_R[k]; lgSeg(q,F[a]+X,F[a+1],F[a+2]+Z,F[a+3]+X,F[a+4],F[a+5]+Z,T[0]*N.h+R,T[1]*N.h+R,bias*.5,-.3); } } }
  let dx=q.x-x, dz=q.z-z; const l=Math.hypot(dx,dz), mx=.16*h; if(l>mx){ dx*=mx/l; dz*=mx/l; } _lgO.x=dx; _lgO.z=dz; return _lgO;
}
function lgHard(x,y,z,h,W,mx){   // when giving way softly is not enough: no deeper than the cloth of the shorts gives; result in _lgO
  const a=lgOut(x,y,z,h,BALL_R-.012*h,W[0],W[1]), l=Math.hypot(a.x,a.z); if(l>mx){ a.x*=mx/l; a.z*=mx/l; }
}
const LG_A=[.55,.8,1,1.3];   // where along the forearm and the hand it is looked at: 1 is the wrist
function lgArm(p,m,i,A,ball,h,B,pos,Q,dt){   // an arm that is drawn through a thigh goes round it: forearm, wrist and fingers. ball: this hand has the ball and stays on it
  const cl=i?10:6, sd=i?-1:1, Z=(m.lga||(m.lga=[{x:0,z:0},{x:0,z:0}]))[i], E=pos[cl+2], W=pos[cl+3]; let x=0, z=0;
  if(!ball&&Math.min(E.y,W.y)<Math.max(_lg[0][0].y,_lg[0][1].y,_lg[1][0].y,_lg[1][1].y)+.12*h) for(const u of LG_A){ const a=lgOut(E.x+(W.x-E.x)*u,E.y+(W.y-E.y)*u,E.z+(W.z-E.z)*u,h,(u>1?.012:.018)*h,sd*.9,.3,_lg,true), f=1/Math.max(.7,u); if(Math.hypot(a.x,a.z)*f>Math.hypot(x,z)){ x=a.x*f; z=a.z*f; } }
  motFollow(Z,'x',x,16,dt); motFollow(Z,'z',z,16,dt); { const a=x-Z.x, b=z-Z.z, l=Math.hypot(a,b), d=l-.008*h; if(d>0&&x*a+z*b>0){ const f=Math.min(d,6*dt)/l; Z.x+=a*f; Z.z+=b*f; } }
  if(Math.abs(Z.x)+Math.abs(Z.z)<2e-3) return; A.W.copy(W); A.W.x+=Z.x; A.W.z+=Z.z; motArm(cl,sd,A,null,h,B,pos,Q); motPalm(A,cl,sd,h,B,pos,Q);
}
function lgGap(i){ return _lgN[i][2].z>_lgN[1-i][2].z?-1:1; }   // on which side of that leg there is room for a ball between his feet to come out
function lgWay(o,i){ return o.via===2?(o.ph===2&&o.up?[(i?-1:1)*.4,lgGap(i)*.9]:[0,0]):o.via===1?(o.z>-.06?[(o.hd?-1:1)*.9,-.3]:o.z>-.2?[0,-.9]:[(o.hd?1:-1)*.5,0]):o.c1!==o.hd&&o.ph===2?[0,.9]:[(i?-1:1)*.9,.35]; }
