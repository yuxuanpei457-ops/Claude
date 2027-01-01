// How the players walk, run, slide, stop and land.
// The steps come first and the body goes with them: one clock per player says which foot is on the floor. A foot that carries him stays where it was put down until
// the clock lifts it; a foot in the air flies to the place where the body will need it next. Hips, legs, chest and arms are whole captured strides (one walk, jog, run,
// side step, back-pedal each, evened out left and right), so the rhythm never breaks off in the middle of a step.
'use strict';
const GAIT={ready:false,K:32,F:[],S:[],B:[]};
// take, first and last frame of one full stride (left foot down to left foot down), where in it the left foot comes down, how long it carries him
const GAIT_SRC={
  F:[['16_19',4,40,.01,.56],['35_01',38,72,.02,.55],['38_04',17,49,.03,.53],['16_36',20,43,.10,.32],['35_17',7,29,.09,.33],['35_22',12,34,.08,.31],['102_10',2,21,.09,.26]],
  B:[['06_07',102,131,0,.55],['141_31',26,41,0,.42]],
  S:[['@low_slide',43,62,0,.60],['102_27',20,34,0,.357]] };   // S: to his right; the last number is where the right foot comes down. The second one is a basketball player who guards
// seconds for two steps and the share of them a foot is on the floor, by speed (hip heights a second)
const GAIT_T={ F:[[0,1.42],[.6,1.28],[1,1.20],[1.41,1.12],[1.64,1.05],[1.8,.98],[2.4,.84],[3.1,.77],[3.9,.73],[4.7,.68],[5.6,.625],[7,.575]], S:[[0,1.30],[.6,1.12],[1,.95],[1.6,.72],[2.4,.58],[3,.50],[4.5,.40]], B:[[0,1.4],[1,1.12],[1.6,.93],[3,.58],[4.5,.44]] };
const GAIT_D={ F:[[0,.64],[.7,.60],[1,.565],[1.45,.55],[1.8,.53],[2.4,.40],[3.1,.325],[3.9,.305],[4.7,.28],[5.6,.26],[7,.225]], S:[[0,.70],[.5,.62],[1,.55],[1.6,.50],[3,.47],[4.5,.44],[5.6,.27],[7,.225]], B:[[0,.68],[1,.60],[1.6,.55],[3,.44],[4.5,.38]] };
// how far in front of the hips the ball of the foot is half way through its time on the floor (hip heights)
const GAIT_Z={ F:[[0,.08],[1,.05],[1.6,-.005],[2.4,-.075],[3.5,-.11],[5.5,-.095]], S:[[0,.10],[4,.10]], B:[[0,.08],[1.5,.05],[3,.03]] };
const gaitTab=(L,x)=>{ if(x<=L[0][0]) return L[0][1]; for(let i=1;i<L.length;i++) if(x<L[i][0]){ const a=L[i-1], b=L[i]; return a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]); } return L[L.length-1][1]; };
const _gA=Array.from({length:22},()=>new THREE.Quaternion()), _gB=Array.from({length:22},()=>new THREE.Quaternion()), _gC=Array.from({length:22},()=>new THREE.Quaternion()), _gh=new THREE.Vector3(), _gi=new THREE.Vector3(), _gj=new THREE.Vector3(), _gq=new THREE.Quaternion(), _gv=new THREE.Vector3(), _gx=new THREE.Vector3();

function gaitInit(){
  const K=GAIT.K, find=n=>MOT.takes.find(t=>t.name===n), e=Array.from({length:22},()=>new THREE.Vector3());
  // one stride as a closed loop: what is left between its last frame and its first is spread over the whole of it
  const loop=([name,a,b],mir,at)=>{ const T=find(name), c={q:new Float32Array((K+1)*88),h:new Float32Array((K+1)*3),v:0}; motSample(T,a,mir,_gA,_gh); motSample(T,b,mir,_gB,_gi); for(let j=0;j<22;j++) rotLog(_gq.copy(_gA[j]).multiply(_gB[j].invert()),e[j]); const dx=_gh.x-_gi.x, dy=_gh.y-_gi.y, dz=_gh.z-_gi.z;
    let sx=0, sz=0; const N=b-a, V=[], sg=mir?-1:1; for(let i=0;i<N;i++){ const o=(T.at+a+i)*3; V.push([MOT.rv[o]*sg,MOT.rv[o+1]]); sx+=MOT.rv[o]*sg/N; sz+=MOT.rv[o+1]/N; } const S=[[0,0]]; for(let i=0;i<N;i++) S.push([S[i][0]+(V[i][0]-sx)/30,S[i][1]+(V[i][1]-sz)/30]);   // the body is a little faster and slower within the stride
    for(let k=0;k<=K;k++){ const u=(k/K+at)%1, f=a+N*u, w=u-.5; motSample(T,f,mir,_gC,_gj); const i=Math.min(N-1,Math.floor(N*u)), r=N*u-i;
      c.h[k*3]=_gj.x+dx*w+S[i][0]+(S[i+1][0]-S[i][0])*r; c.h[k*3+1]=_gj.y+dy*w; c.h[k*3+2]=_gj.z+dz*w+S[i][1]+(S[i+1][1]-S[i][1])*r;
      for(let j=0;j<22;j++){ _gC[j].premultiply(rotExp(e[j].x*w,e[j].y*w,e[j].z*w,_gq)); _gC[j].toArray(c.q,k*88+j*4); } }
    c.v=Math.hypot(sx,sz); c.T=N/30; return c; };
  const even=(c,d)=>{ const o={q:new Float32Array(c.q.length),h:new Float32Array(c.h.length),v:c.v,T:c.T,d}; for(let k=0;k<=K;k++){ const m=(k+K/2)%K; for(let j=0;j<22;j++){ const s=m*88+MOT.SW[j]*4; _gq.fromArray(c.q,k*88+j*4); _gA[0].set(c.q[s],-c.q[s+1],-c.q[s+2],c.q[s+3]); _gq.slerp(_gA[0],.5).toArray(o.q,k*88+j*4); } o.h[k*3]=(c.h[k*3]-c.h[m*3])/2; o.h[k*3+1]=(c.h[k*3+1]+c.h[m*3+1])/2; o.h[k*3+2]=(c.h[k*3+2]+c.h[m*3+2])/2; } return o; };
  const side=c=>{ for(let k=1;k<=K;k++) for(let j=0;j<22;j++){ const a=(k-1)*88+j*4, b=k*88+j*4; if(c.q[a]*c.q[b]+c.q[a+1]*c.q[b+1]+c.q[a+2]*c.q[b+2]+c.q[a+3]*c.q[b+3]<0) for(let i=0;i<4;i++) c.q[b+i]=-c.q[b+i]; } c.x=c.y=c.z=0; for(let k=0;k<K;k++){ c.x+=c.h[k*3]/K; c.y+=c.h[k*3+1]/K; c.z+=c.h[k*3+2]/K; } return c; };
  for(const g of ['F','B']) GAIT[g]=GAIT_SRC[g].map(s=>side(even(loop(s,0,s[3]),s[4])));
  for(const c of GAIT.F) c.fw=true; GAIT.S=[]; for(const s of GAIT_SRC.S){ const R=side(loop(s,0,s[3])), L=side(loop(s,1,s[3]+s[4])); R.r=s[4]; L.r=1-s[4]; GAIT.S.push(L,R); } for(const c of GAIT.S) for(let k=0;k<=K;k++) c.h[k*3]=c.x;
  // the side step was captured with the toes of the free foot straight up: no foot is bent further against its shin than an ankle allows
  for(const g of ['F','B','S']) for(const c of GAIT[g]) for(let k=0;k<=K;k++) for(const f of [16,20]){ const o=k*88+f*4; _gA[0].fromArray(c.q,o-4); _gA[1].fromArray(c.q,o); _gA[2].fromArray(c.q,o+4); const a=_gA[0].angleTo(_gA[1]), l=motSoft(a,.80); if(a>l+1e-4){ _gA[2].premultiply(_gq.copy(_gA[1]).invert()); _gA[1].copy(_gA[0]).slerp(_gq.fromArray(c.q,o),l/a); _gA[2].premultiply(_gA[1]); for(const [q,p] of [[_gA[1],o],[_gA[2],o+4]]){ if(q.x*c.q[p]+q.y*c.q[p+1]+q.z*c.q[p+2]+q.w*c.q[p+3]<0) q.set(-q.x,-q.y,-q.z,-q.w); q.toArray(c.q,p); } } }
  // the calmest piece of the captured waiting, for a man who has nothing to do
  let best=null; for(const T of MOT.byTag.I||[]){ let a=0; for(let i=0;i<T.n;i++){ const o=(T.at+i)*3; if(Math.hypot(MOT.rv[o],MOT.rv[o+1])>.22||Math.abs(MOT.rv[o+2])>.5) a=i+1; else if(!best||i-a>best[2]-best[1]) best=[T,a,i]; } } GAIT.idle=best;
  GAIT.ready=true;
}
// where in the captured stride he is when his own clock says u: feet come down and leave the floor together in both
function gaitWarp(c,u,D){
  if(c.r!==undefined) return u<.5?u*2*c.r:c.r+(u-.5)*2*(1-c.r);
  const h=u>=.5?.5:0, x=u-h, d=c.d, b=d<.5?d:d-.5, a=d<.5?Math.min(D,.5-(.5-d)/2.2):Math.max(D-.5,b); return h+(x<a?x*b/a:b+(x-a)*(.5-b)/(.5-a)); }   // between walking and running the stretch stops where it is: it never lets go at once, that would be a leap of the legs
// Running, the leg behind him pushes until it is straight; that is what throws him forwards. Captured men (3 to 6 m/s) leave the floor with the ball of the foot half a metre behind the hips, the knee bent by no more than
// 10 to 30 degrees, the heel up by 60 to 75; and their hips are high at that moment. In the game the hips went down in the air for a foot that was about to land, as if they would stay as high as they were just then, came
// up again too late, and the foot let go as soon as the leg with its sole flat on the floor became too long: under the hips, the knee bent by 50. see: how much less far ahead he looks for the leg behind him getting too short; from: from which speed on (hip heights a second), and over how much more of it; bob: how much of the captured up and down is left (slow, running), low: running, so much lower all the way (hip heights): he sits as deep over the foot that carries him as the captured man, but bounces less; lead: running, the height of the hips is read so much earlier in the stride (s): what smooths it afterwards (gaitMass, flowUp) brings it a fiftieth of a second late, and at a sprint a foot is on the floor for a tenth. He was still sinking while the leg pushed and went up when it had left the floor, as if lifted: now he is lowest over the foot and leaves the floor rising;
// A walking man lands on a nearly straight leg (a knee of 23 to 30 degrees) and pushes off with one (11 to 20). In the game a leg that came down was not allowed to get straighter than 27: the whole man was pulled down for it by 2 to 4 cm, walked with bent knees and dragged his hips; and the heel behind him came up early, for hips that were still to be lowered. walk: up to which speed (hip heights a second) and over how much more it goes out;
// reach: how straight that leg gets (in the air, on the floor, about to land walking); knee, stand: walking, from which length on it resists and over how much more, in the air and on the floor; sink: the heel knows how much lower the hips are going to be; roll, back: over which last part of its length the heel is coming up already, and from how far behind him on (body heights); up: how fast a heel gets going (rad/s2), it does not jump up; heel: how far the heel comes up (rad); rise, jerk: how closely the last smoothing of the hips' height follows; wait: by how much too late the free foot would be (s), from when on and over how much more, for the clock to hurry; kick: how high the free foot may come up behind him at a sprint (body heights, runs out softly), free: up to where nothing of its height is taken away, running, lift: over which part of its way through the air; grip, stop, soft: how a foot comes to rest on the floor and how it leaves it, see gaitCalm and gaitEase
const PSH={on:true,grip:90,stop:140,soft:.25,see:.45,wait:[.0,.10],from:[.5,.7],bob:[.90,.68],lead:.020,low:.013,reach:[.972,.990,.985],knee:[.972,.022],stand:[.985,.010],roll:.035,back:[.03,.12],up:200,sink:1,walk:[1.9,.7],heel:1.10,rise:30,jerk:.010,kick:.42,free:.14,lift:.34};
// A walking man's leg swings through nearly by itself. The captured ones have half the way behind them at half time, the knee is straight again a fifth of the swing before the heel comes down, and before the foot behind them leaves the
// floor its heel is up, it stands on the toes, and the knee has been giving for a while. In the game the foot came through high, hung in front of him with the knee bent, was stamped down, and was torn off the floor at the other end:
// his knees were thrown about two to four times as hard as real ones.
// cl: from which part of the swing on (and over how much more of it) the foot gives up its height over the floor, and how much of it, walking and running;
// tip: from which part of its time on the floor on the ball of the foot comes up, how long that takes at least (s), and how high it can (body heights), up to which share of that it does so freely; the last two: over which first part of the swing, running and sprinting, it is let go of from the height toes can have it to where the captured man has it; up: how much higher he walks than the capture, whose legs are shorter;
// m: walking he may reach as far ahead as his speed asks for: from which share of the time on the floor on, over how much more, and how much further than that
const WLK={cl:[.35,.35,.55,.25],tip:[.55,.05,.050,.5,.16,.24],up:.020,m:[.46,.06,.06]};
const gaitBob=(c,v)=>PSH.on&&c.r===undefined&&v!==undefined?lerp(PSH.bob[0],PSH.bob[1],smooth((v-2.1)/1.1)):.66;
const gaitSide=v=>v===undefined?1:lerp(.85,.40,smooth((v-1)/1.4));   // in the captured strides the hips swing from side to side more than twice as far as those of men who run down the floor (14 cm instead of 6 above 4 m/s): he looked as if he was swaying. Walking slowly it is right
const gaitHy=(c,u)=>{ const x=((u%1)+1)%1*GAIT.K, k=Math.min(GAIT.K-1,Math.floor(x)); return c.h[k*3+1]+(c.h[k*3+4]-c.h[k*3+1])*(x-k); };   // how high the captured hips are at that moment of the stride
const gaitBack=(m,i,h)=>{ const J=m.hj; if(!J||!(J.L>0)) return .27*h; const H=J.y[i]-.112*h; return Math.sqrt(Math.max(.01,J.L*J.L-H*H)); };   // how far behind the hips the ball of a foot can be on the floor, the heel up
const gaitFast=m=>smooth((m.ga.v-3.8)/2);   // 0..1: he sprints
const gaitDeep=(c,v)=>PSH.on&&c.fw&&v!==undefined?PSH.low*smooth((v-2.1)/1.1)-WLK.up*smooth((v-.7)/.6)*(1-smooth((v-2.2)/1)):0;
const gaitRuns=m=>{ const G=m.ga; return PSH.on&&G&&G.on&&G.mv?G.A*smooth(G.w.F)*smooth((G.v-PSH.from[0])/PSH.from[1]):0; };   // 0..1: he walks or runs forwards
function gaitTake(c,u,q,h,w,T,v,uy,lg){   // adds a stride to q and h with weight w (w=1: the first one); T, v: how long two steps take him here, and how fast he goes. With h: the legs and the place of the hips; without: hips, trunk, head and arms
  const K=GAIT.K, x=((u%1)+1)%1*K, k=Math.min(K-1,Math.floor(x)), t=x-k, Q=c.q; let a=k*88, e1=t;
  for(let j=h?14:0,n=h?22:14;j<n;j++){ if(lg&&(j===14||j===18)){ const y=((lg[j===14?0:1]%1)+1)%1*K, i=Math.min(K-1,Math.floor(y)); a=i*88; e1=y-i; } const o=a+j*4, p=o+88, X=Q[o]+(Q[p]-Q[o])*e1, Y=Q[o+1]+(Q[p+1]-Q[o+1])*e1, Z=Q[o+2]+(Q[p+2]-Q[o+2])*e1, W=Q[o+3]+(Q[p+3]-Q[o+3])*e1, r=q[j]; if(w>=1) r.set(X,Y,Z,W).normalize(); else { const s=(r.x*X+r.y*Y+r.z*Z+r.w*W<0?-1:1)*w, i=1-w; r.set(r.x*i+X*s,r.y*i+Y*s,r.z*i+Z*s,r.w*i+W*s).normalize(); } }
  if(!h) return;
  // Within each stride the captured man surges ahead with his push and slows down over the next foot. Half as fast, or with quicker steps, the same surge would throw the hips about harder than any leg can push
  const e=T?Math.min(1,v/c.v):1, f=T?Math.min(1,T*T/(c.T*c.T)):1, H=c.h, g=i=>H[k*3+i]+(H[k*3+3+i]-H[k*3+i])*t, y=c.y+((uy===undefined?g(1):gaitHy(c,uy))-c.y)*gaitBob(c,v)-gaitDeep(c,v), x1=(c.x+(g(0)-c.x)*f*gaitSide(v))*e, z1=c.z+(g(2)-c.z)*f*e; if(w>=1) h.set(x1,y,z1); else { h.x+=(x1-h.x)*w; h.y+=(y-h.y)*w; h.z+=(z1-h.z)*w; }
}
// Sliding sideways the foot in front brakes him and the one behind pushes him: his weight goes ahead of the even way and falls back once in every stride, by two or three centimetres. (The capture threw the hips a hand's breadth to and fro: no feet could have carried that.)
function gaitSway(s,u,v,T,D){ const f=u-(s>0?0:.5)-(D-.5)/2, x=f-Math.floor(f); return s*Math.min(4,11.1*v*T*T*T)*x*(1-x)*(1-2*x)/12*SWAY; }   // s: 1 to his left
const SWAY=1;
const GAIT_W={N:[1,1,1,1,1],D:[.85,.45,.15,0,0],G:[.9,.55,.35,.25,.2],R:[1,.85,.75,.4,.6]};   // how much of the hips, belly, chest, arms and head of the stride he takes on: with the ball, or guarding, they have other work. R: a guard who runs forwards comes up out of his crouch
// Both legs of a captured stride go by one clock. Here a foot may leave the floor before its time, or stay behind and go late: then its leg would still stand while the foot is already swinging, knee and sole of a man
// who carries his weight, and the foot would be pushed over the floor. So each leg is shown at the moment of the stride its own foot is in, and when that moment jumps it gets there with w (jr: it may always gain so many strides in the time of one).
// A foot that is held on the floor past its time (late: this much of its swing) stays there and pushes as long as the other one is still more than fl seconds from the floor; its leg is shown by how far the foot is behind
// him (a: how far ahead of the hips a foot comes down, x his height). And running, the next foot hurries when he would be in the air longer than that (hu: over how many seconds it sets in): real men fly for a tenth of a second, more is floating.
// dn: how high a foot may still be with so many seconds left (m, m/s, m/s2); a swing that takes longer than dn[3] seconds may come down from higher up, at most dn[4] times as high. low, wt: a foot that is still so high over its place is not down yet, but it waits no longer than that.
// go, th: when a dribble move calls the other foot down, one that needs no more than go seconds just finishes its step, and one that has only just pushed off (th: this far into its swing) swings on through.
// sl: a slower stride stands longer. When he slows down below this speed, a foot in the air that would be called down by that alone finishes the step it has begun
const LGP={on:true,w:16,jr:1.6,a:.16,late:.2,fl:.15,hu:.06,dn:[.006,.9,14,.22,2.2],low:.012,wt:.05,go:.10,th:.45,sl:2.5}, _lgp=[0,0];
function gaitPose(m,q,hip,off){   // lays the stride over the pose he has without it (standing, or dribbling); off: so many seconds from now
  if(m.sf&&m.sf.on&&m.sf.fr) gaitLegs(m,q,off);   // his last steps before a lay-up or a dunk
  const G=m.ga; if(G&&off===0) G.yd=0; if(!G||!G.on||!(G.A>.001)) return; const u=G.ph-(G.dl||0)+off/G.T, v=G.v, D=G.Dd??G.D, T=G.te||G.T, own=G.ub!==undefined, ub=own?G.ub+off*G.ur:u, vb=own?G.vb:v, Db=own?G.Db:D, uf=u-Math.floor(u), bf=ub-Math.floor(ub), l0=G.f[0].lp||0, l1=G.f[1].lp||0, lgs=LGP.on&&(Math.abs(l0)>.003||Math.abs(l1)>.003), legs=c=>{ if(!lgs) return undefined; const a=uf+l0, b=uf+l1; _lgp[0]=gaitWarp(c,a-Math.floor(a),D); _lgp[1]=gaitWarp(c,b-Math.floor(b),D); return _lgp; }; let n=0, my=0;   // my: how high the hips are in these strides on the whole
  for(const g of ['F','B','SL','SR']){ const w=smooth(G.w[g]); if(!(w>.0001)) continue; n+=w; const k=w/n, one=n===w;
    if(g==='F'||g==='B'){ const L=GAIT[g]; let i=0; while(i<L.length-2&&v>L[i+1].v) i++; const a=L[i], b=L[i+1]; let t=clamp((v-a.v)/(b.v-a.v),0,1); if(g==='F'&&i===2) t=smooth((v-1.75)/.75); my+=(a.y+(b.y-a.y)*t)*w; const ld=g==='F'&&PSH.on?PSH.lead/T*smooth((v-2.1)/1.1):0, ul=uf+ld-Math.floor(uf+ld); gaitTake(a,gaitWarp(a,uf,D),_gA,_gh,one?1:k*(1-t)/(1-k*t),T,v,ld>0?gaitWarp(a,ul,D):undefined,legs(a)); if(t>.0001) gaitTake(b,gaitWarp(b,uf,D),_gA,_gh,one?t:k*t,T,v,ld>0?gaitWarp(b,ul,D):undefined,legs(b)); if(g==='F'&&off===0){ const l=c=>c.y+(gaitHy(c,gaitWarp(c,ld,D))-c.y)*gaitBob(c,v)-gaitDeep(c,v); G.yd=w*(_gh.y-l(a)-(l(b)-l(a))*t); }   // how much lower the hips will be when the next foot comes down
      i=0; while(i<L.length-2&&vb>L[i+1].v) i++; const c=L[i], d=L[i+1]; t=g==='F'&&i===2?smooth((vb-1.75)/.75):smooth((vb-c.v)/(d.v-c.v)); gaitTake(c,gaitWarp(c,bf,Db),_gA,null,one?1:k*(1-t)/(1-k*t)); if(t>.0001) gaitTake(d,gaitWarp(d,bf,Db),_gA,null,one?t:k*t); }   // the upper body goes from one captured speed over to the next without a kink
    else { const i=g==='SL'?0:1, c=GAIT.S[i], e=GAIT.S[i+2], z=G.gs||0; my+=(c.y+(e.y-c.y)*z)*w; if(z<1){ const q=k*(1-z)/(1-k*z); gaitTake(c,gaitWarp(c,uf,D),_gA,_gh,q,T,v,undefined,legs(c)); gaitTake(c,gaitWarp(c,bf,Db),_gA,null,q); } if(z>0){ const q=k*z; gaitTake(e,gaitWarp(e,uf,D),_gA,_gh,q,T,v,undefined,legs(e)); gaitTake(e,gaitWarp(e,bf,Db),_gA,null,q); } _gh.x+=k*gaitSway(g==='SL'?1:-1,u,v,T,D); } }
  my/=n||1; const hc=_gh.y; if(G.m!=='G'){ const s=smooth(G.w.SL)+smooth(G.w.SR); if(s>.0001){ const k=Math.min(1,s/n), lo=x=>1-SIDE*smooth((x-.9)/1.3); const up=G.m==='N'?.130:.095; _gh.y+=up*k*lo(vb); my+=up*k*lo(vb); _gq.setFromAxisAngle(SK.X,-.18*k*lo(vb)); for(let i=0;i<14;i++) _gA[i].premultiply(_gq); } }   // the captured side step is that of a man who guards: anybody else goes to the side nearly as tall as he goes forwards. The faster he slides, the wider the steps and the lower the hips: tall, he would fall into every one of them
  if(Math.abs(G.psi)>.0005||Math.abs(G.pb||0)>.0005){ const w=G.psi, y=own?G.pb:w, t=(f,a,b,w)=>{ _gq.setFromAxisAngle(_up,w*f); for(let i=a;i<b;i++) _gA[i].premultiply(_gq); }; t(1,0,1,w); t(1,14,22,w); t(.62,1,2,y); t(.38,2,3,y); t(.20,3,4,y); t(.20,6,14,y); t(.08,4,5,y); const x=_gh.x, z=_gh.z; _gh.x=x*Math.cos(w)+z*Math.sin(w); _gh.z=-x*Math.sin(w)+z*Math.cos(w); }
  if(G.w.F>.01){ const a=.075*G.w.F*smooth((v-1.6)/1.2)*(1-smooth((v-3.6)/1.6)); if(a>.002){ _gq.setFromAxisAngle(SK.X,a); for(let i=1;i<14;i++) _gA[i].premultiply(_gq); } }   // at a jog the captured men stand up very straight
  if(G.m==='G'&&n){ const d=Math.max(0,my-GAIT.S[SLD.on?2:0].y+.01)*(smooth(G.w.B)*(1-smooth((v-3)/1.6))+smooth(G.w.F)*.85*(1-smooth((v-2.6)/1.8)))/n; _gh.y-=d; my-=d; if(G.w.B>.01) { _gq.setFromAxisAngle(SK.X,d*GLN); for(let i=1;i<14;i++) _gA[i].premultiply(_gq); } }   // a man who guards stays down when he gives ground: the captured ones walked backwards upright
  if(G.m==='G'&&n) _gh.y=my+(_gh.y-my)*lerp(LVL,1,smooth(G.w.F)*smooth((v-2)/1.2));   // who guards keeps his head level: the knees give, the hips do not bounce
  if(G.m==='D'&&n&&EAS.flat<1) _gh.y=my+(_gh.y-my)*lerp(1,EAS.flat,(G.pr||0)*(1-smooth((v-4)/1.8)));   // who runs down low gives way with his knees and hardly bobs
  if(off===0) G.my=my; if(G.hm!==undefined&&n) _gh.y+=clamp(G.hm-my,-.12,.12);   // from one kind of step to another his hips go up or down in their own time, not at once with the legs
  if(G.m==='D') gaitTrunk(G,q,off);
  const sl=G.m==='G'?(smooth(G.w.SL)+smooth(G.w.SR))*(G.gs||0):0, W=sl>.001?GAIT_W.G.map((x,i)=>lerp(x,SLD.W[i],Math.min(1,sl))):GAIT_W[G.m], A=G.A, gr=G.m==='G'?smooth(G.w.F)*smooth((v-1.7)/1.7):0, on=(k,a,b)=>{ const w=A*(W[k]+(GAIT_W.R[k]-W[k])*gr); if(w>.002) for(let i=a;i<b;i++) q[i].slerp(_gA[i],w); }; on(0,0,1); on(1,1,2); on(2,2,4); on(4,4,6); on(3,6,14); for(let i=14;i<22;i++) q[i].slerp(_gA[i],A);
  const y=hip.y; hip.lerp(_gh,A); if(off===0){ G.hy=hip.y; G.hc=lerp(y,hc,A); const z=smooth((v-.5)/1.4)*A; G.lo=G.m==='D'?Math.min(Math.max(0,hip.y-y)*.65+.045*z,lerp(.2,TRK.low*lerp(1,TRK.fast[2],smooth((v-TRK.fast[0])/TRK.fast[1]))*lerp(1,EAS.low,G.esy||0)+.05*(G.pr||0),G.tw||0)):G.m==='G'?0:.004*z; if(G.m==='D') G.lo=Math.max(G.lo,TRK.sit*(G.pr||0)*A); } hip.y-=G.lw||0;   // a dribbler stays as low as his move wants him
}
// ---------- he runs with the ball: the chest goes with his own steps ----------
// The man in the captured dribble nods and sways with his steps, and those are not the steps he takes here: chest and legs would not belong to one body, and he looks as if he were about to fall.
// From the dribble comes how the chest is held on the whole; from the stride, in time with the feet, how it moves.
const LVL=.45, STW=[[.76,.172],[.82,.160],[.88,.130],[.94,.103],[.98,.095]], NAR=[.80,.118,.12];   // STW: who sits low stands wide, or he looks as if he were about to topple: half the distance between his feet (body heights) by how high his hips are (1 = legs straight); NAR: standing closer than that share of it, he sets his feet anew, if the stance asks for at least so much; // LVL: how much of the captured up and down is left when he guards
const TRK={v0:.45,v1:1.5,rate:3.2,low:.042,fast:[4.0,1.8,.25],on:.11,sit:.085,lean:[[.5,.52],[2,.55],[3,.58],[4.5,.56],[6.5,.52]],roll:.45};   // fast: from which speed on (hip heights a second), over how much more, and down to which share of it he gives up running low with the ball: at full speed he runs nearly as tall as a man without it, with his knees bent by sixty degrees all the way he crept
// Nobody near him and nothing to do yet: he stands up, chest up, and brings the ball along at his ease. When a man comes up to him, or he goes, he is down in it in a quarter of a second.
// Down low all the time, his knees never straightened, no step had anything to push with, and there was nothing left for him to do when it mattered.
const EAS={on:true,n:[2.3,1.3],bk:1.6,a:[3.5,3],up:3,dn:13,hip:.065,low:.25,flat:.6,pr:.03,D:.05,lean:[[0,.10],[1,.11],[2,.14],[3,.17],[4.5,.21],[6.5,.27]],go:[6,2.5],min:[.10,.03],over:.30};   // n: free from so far on, over how many metres; bk: who is behind him counts as so much further away; a: a push of so many m/s2 means that he goes; up, dn: how fast; hip: how much higher his hips are (legs); low: how much is left of running low; with a man on him: flat: how much of the up and down of a run, pr: how much lower than without him he runs (standing: SEAT.pr), D: how much longer each foot stays on the floor and pushes; lean: his chest, by speed; go: nobody within so many metres, and over how much less: then a push is only a push, and he stays as he is; min: how far he leans over the ball at least, and how much more when he walks (rad); over: as DRV.over
const _gtA=new THREE.Quaternion(), _gtB=new THREE.Quaternion(), _gtC=new THREE.Quaternion(), _gtD=new THREE.Quaternion(), _gtz=new THREE.Vector3(0,0,1), _gtI=new THREE.Quaternion();
function gaitTrunk(G,q,off){
  const L=G.cq||(G.cq=new THREE.Quaternion()), w=G.A*smooth((G.v-TRK.v0)/(TRK.v1-TRK.v0))*(G.cw===undefined?1:G.cw);
  if(off===0||!G.cn){ const first=!G.cn; G.cn=true; G.tw=w; const dt=G.kd||0, u=_gv.set(0,1,0).applyQuaternion(q[3]), a=Math.atan2(u.z,u.y), b=Math.atan2(-u.x,u.y), m=lerp(gaitTab(TRK.lean,G.v),gaitTab(EAS.lean,G.v),G.esy||0)+TRK.on*(G.pr||0);
    _gtA.copy(q[3]); if(a>m) _gtA.premultiply(_gtB.setFromAxisAngle(SK.X,m-a)); _gtA.premultiply(_gtB.setFromAxisAngle(_gtz,-b*(1-TRK.roll))).multiply(_gtB.copy(_gA[3]).invert());
    if(first) L.copy(_gtA); else if(dt>0){ if(L.dot(_gtA)<0) _gtA.set(-_gtA.x,-_gtA.y,-_gtA.z,-_gtA.w); L.slerp(_gtA,1-Math.exp(-dt*lerp(14,TRK.rate,w))); } }
  if(!(w>.002)) return; _gtA.copy(L).multiply(_gA[3]).multiply(_gtB.copy(q[3]).invert()); if(_gtA.w<0) _gtA.set(-_gtA.x,-_gtA.y,-_gtA.z,-_gtA.w); _gtD.set(0,0,0,1);
  for(const [f,l] of TRK_J){ _gtC.copy(_gtD).slerp(_gtA,f*w); for(const i of l) q[i].premultiply(_gtC); }
}
const TRK_J=[[.35,[1]],[.7,[2]],[1,[3,4,5,6,7,8,9,10,11,12,13]]];
// ---------- the drawn body follows the course of the game like something heavy: it never changes speed from one picture to the next ----------
function gaitRoot(p,now){
  const R=p.gr||(p.gr={t:-1,x:0,z:0,vx:0,vz:0,ax:0,az:0}), dt=now-R.t; R.t=now;
  const far=Math.hypot(R.x-p.rx,R.z-p.rz)>.9; if(!(dt>=0)||dt>.25||far||p.hang>0){ if(p.hang>0&&!far&&dt>0&&dt<=.25){ const k=Math.exp(-dt*14); R.x=p.rx+(R.x-p.rx)*k; R.z=p.rz+(R.z-p.rz)*k; } else { R.x=p.rx; R.z=p.rz; } R.vx=p.vx; R.vz=p.vz; R.ax=R.az=0; }
  else if(dt>0){ const w=(p.y||0)>0||p.state==='dunk'||p.state==='layup'||p.state==='oop'?20:p.state!=='idle'?16:p===game.user?13:10.5, e=Math.exp(-w*dt), one=(k,v)=>{ const V=p[v], E=R[k]-(p['r'+k]-V*dt), r=R[v]-V, j=r+w*E; let E1=e*(E+j*dt), r1=e*(r-j*w*dt); const lim=.24; if(Math.abs(E1)>lim) E1=Math.sign(E1)*lim; const v1=V+r1; R['a'+k]=clamp((v1-R[v])/dt,-30,30); R[v]=v1; R[k]=p['r'+k]+E1; }; one('x','vx'); one('z','vz'); }
  p.rx=R.x; p.rz=R.z;
}
function gaitFlip(p,L){ if(p.stg){ p.stg.x=-p.stg.x; p.stg.z=-p.stg.z; } if(p.mo&&p.mo.ga){ p.mo.ga.en=0; p.mo.ga.eo=false; } const R=p.gr; p.pax=-(p.pax||0); p.paz=-(p.paz||0); if(R){ R.x=-R.x; R.z=L-R.z; for(const k of ['vx','vz','ax','az']) R[k]=-R[k]; } if(p.mo&&p.mo.lc) for(const K of p.mo.lc) if(K.n){ for(const k of ['tx','ex','ez','vx','vz','ux','uz']) K[k]=-K[k]; K.tz=L-K.tz; const N=K.k; if(N&&N.n){ for(const k of ['x','tx','px','vx','vz','ux','uz']) N[k]=-N[k]; N.z=L-N.z; N.tz=L-N.tz; N.pz=L-N.pz; } } const G=p.mo&&p.mo.ga; if(G){ if(G.px!==undefined){ G.px=-G.px; G.pz=L-G.pz; } for(const k of ['wx','wz','wdx','wdz']) if(G[k]) G[k]=-G[k]; for(const f of G.f){ for(const k of ['x','lx','tx','qx']) if(f[k]!==undefined) f[k]=-f[k]; for(const k of ['z','lz','tz','qz']) if(f[k]!==undefined) f[k]=L-f[k]; for(const k of ['ux','uz','rx','rz','sx','sz','tu','tv','pX','pZ','wx','wz']) if(f[k]) f[k]=-f[k]; f.yaw+=Math.PI; f.lyaw+=Math.PI; } } }

// ---------- the clock and the feet ----------
// How far along its way over the floor a foot is, by tenths of its time in the air. Measured on the captured men, backwards and to the side here (B, S), forwards below: the foot is dragged along at once, is half way at half time, and gets
// there just in time. Hurrying ahead it would wait over its landing place, the leg stretched out in front of a body that has yet to come: he would look as if he were on stilts.
const SWG={ B:[[0,.035,.12,.245,.39,.54,.685,.81,.905,.967,1],[0,.015,.075,.17,.30,.455,.62,.77,.89,.965,1]],
  S:[[0,.035,.125,.25,.395,.545,.69,.815,.91,.97,1],[0,.03,.11,.23,.38,.545,.705,.84,.93,.98,1]] };   // to the side: the foot that goes first, the one that follows
function gaitTen(L,r,w){ const x=clamp(w,0,1)*10, k=Math.min(9,Math.floor(x)), t=x-k, P=i=>{ i=i<0?0:i>10?10:i; return L[0][i]+(L[1][i]-L[0][i])*r; }, a=P(k-1), b=P(k), c=P(k+1), d=P(k+2); return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a))); }
// SWF: forwards at 1.2, 1.7, 3.1, 3.9 and 5.6 m/s, from the moment the captured foot leaves the floor to the moment it is down again; it goes at once and arrives while it is still moving, and is never much faster than on an average half of its way.
// SWL: what draws the foot (gaitCalm, gaitKnee) comes behind by some centimetres whenever the foot is being sped up: a runner's leg trailed behind him, stretched out, 14 degrees too far back and with the knee bent by 26 where a captured man has 50. So it is asked for ahead by as much as that,
// in proportion to how hard it is sped up and braked just then (the third: at a sprint only so much of it). u: the ways with that; not in a dribble move (f.ff), where the foot goes a short way low over the floor.
const SWL=[.68,.32,.4], SWF=(L=>{ const u=L.map(b=>b[1].map((v,i,t)=>{ const e=i>0&&i<10?t[i+1]-2*v+t[i-1]:0; return v+e*(e>0?SWL[0]:SWL[1])*(b[0]>5?SWL[2]:1); })); return L.slice(1).map((b,i)=>({v:L[i][0],d:b[0]-L[i][0],t:[L[i][1],b[1]],u:[u[i],u[i+1]]})); })([[1.2,[0,.066,.178,.315,.462,.614,.765,.890,.963,.988,1]],[1.7,[0,.064,.173,.305,.449,.600,.748,.869,.944,.982,1]],[3.1,[0,.044,.114,.212,.341,.492,.653,.807,.924,.983,1]],[3.9,[0,.040,.103,.198,.318,.455,.606,.762,.894,.973,1]],[5.6,[0,.032,.093,.195,.320,.447,.588,.747,.891,.977,1]]]);
function gaitSwing(G,i,w,sp){ const r=smooth((sp-SWN.r[0])/SWN.r[1]), g0=lerp(SWN.go,SWN.r[2],r), go=x=>(1+g0)*x*x/(x+g0), x=go(clamp(w/lerp(SWN.end,1,r),0,1)), u=go(clamp(w/lerp(SWN.e,LOWR.e,smooth((sp-1.5)/1.5)),0,1)); let n=0, s=0; for(const g of GWK){ const k=smooth(G.w[g]); if(!(k>.004)) continue; n+=k; if(g==='F'){ let j=0; while(j<SWF.length-1&&sp>SWF[j+1].v) j++; const f=SWF[j]; s+=k*gaitTen(G.f&&G.f[i].ff?f.u:f.t,clamp((sp-f.v)/f.d,0,1),x); } else s+=k*(g==='B'?gaitTen(SWG.B,smooth((sp-1.5)/1.5),u):gaitTen(SWG.S,(g==='SL')===(i===0)?0:1,u)); } return n?s/n:x; }
function gaitOff(m){ if(m.ga) m.ga.on=false; }
// Where he will be in t seconds, how fast, and how hard he will push off or brake during the S seconds after that: the rules that move him (moveHeavy), run ahead.
const _gs={x:0,z:0,vx:0,vz:0,ax:0,az:0};
// ---------- the rhythm of a move ----------
// A captured player who crosses over on the run comes with 3.1 m/s, is down to 2.4 for one step (he sits down on his outside foot) and leaves with 4.9: a little slower, then faster than before. The game took all of
// his way away and gave it back in the course of the next second. keep: what is left of his speed while he loads; out: what it is right after the push and at the end of the move; fk, lat: how much of the feint to
// the other side, and of the way to the side, is left for a man at full speed; rim: near the rim he brakes (m)
const RHY={on:true,v:[1.4,2.6],keep:{cross:.70,btl:.68,btb:.68,inout:.80,spin:.66,hesi:.38},out:{cross:[.82,1.05],btl:[.80,1.02],btb:[.80,1.02],inout:[.88,1.08],spin:[.66,.95],hesi:[1,1]},fk:.45,lat:.82,rim:[1.8,2.4],top:6.2};
const PLT={T:.15,lo:.11,late:.60,near:.10,own:.075,hold:.15,R:.37,out:{cross:.215,btb:.20,btl:.17,inout:.20},b:{btl:.28},bt:.13, gt:{btl:.78},cross:'side',btl:'side',btb:'side',inout:'side',hesi:'back'};   // T: how long that step takes (s), lo: at least; late: a foot that is so far on its way already goes out once more from where it is; out: how far out it lands, near, own: how far in front of him and on its own side the other foot comes down, if it is in the air just then (body heights); b: how far behind him the push foot stands when the ball goes through, bt: and how long before that it comes down (s): on the run he leaves it behind by himself
// Between the legs: when the hind foot has thrown him off, the other one steps forward at once and stands there until the ball is through under him. Left where it was it ended up behind him, both feet in a row, and there was no gate at all.
const BTL={on:true,at:.31,lo:.07,fw:.165,S:.21,ok:.08};   // at: when it comes down (s into the move), lo: with less time than that it stays where it is, fw: how far in front of the hips it lands (body heights); S: so long before that it leaves the floor, whether the other foot is down or not: a hop into the split, the step is too long for less; ok: a foot that will be no further than that from its place stays where it is
const _mvv={x:0,z:0}, _mvs={x:0,z:0};
// A jab is one step. The foot on the side of the ball stabs out at his man, comes down hard and stops him there; the other one never leaves the floor, and both stay where they are until the move is over. Without that
// step he only bowed: the chest went forward by 58 degrees over two feet that stood still, a stick about to fall over. The captured man (102_18) steps out half a metre, his hips come down by 16 cm and his chest
// leans no more than 30 degrees.
const JAB={on:true,at:.17,fw:.25,sd:.075,v:2.4,hv:1.9,far:.40,more:.10,back:.20,y:.412,go:-.015,t0:.03,in:22,off:7,bow:[.45,.10],low:[.415,.405],hit:.45};   // at: when the foot comes down (s into the move), fw, sd: where, in front of him and out on its own side (body heights); v: who comes faster than that goes on running through it (m/s), hv: and who is still faster than that when it lands does not stand on it, far: nor he whose other foot is further behind than that (body heights): it comes up first; more: so long after the move he stays on it, if he does not go or shoot, back: and so long the step takes that brings the foot home again (s); y: how low his hips come over it (body heights), go: and how far forward under his chest, t0: from when on, in, off: how fast down and up again; bow: from where on his chest leans no further and how much more it gets at the most (rad); low: as LOW.mv; hit: how hard he comes down on it
// A step back out of a run: first he has to stop. The foot in front comes down hard and holds him, the body comes to rest behind it and is thrown back, and only then does he leave the floor. The clock of the move waits for that:
// it ran on as if he had stood still, so he hopped straight up in the middle of braking, drifted forwards in the air and was nowhere near where he wanted to be.
const SBK={on:true,at:.155,v:-1.5,a:18,add:.05,most:.55,lo:.28,down:.45,f:[[.095,-.235,.030],[.105,.080,.050]],in:14,out:9};   // down: when he lands: there he stops, he does not drift on; f: where his feet are by then, the hind and the front one (to the side, forwards from the hips, how high he lifts them on the way; body heights), in, out: how fast they go there and leave it to the capture again; at: the moment of the move that waits (s); v: how fast he goes back by then; a: how hard he brakes and pushes (m/s2); add: until the foot is down; most: he waits no longer than that; lo: the clock runs no slower
function moveHold(p,m,dt){
  if(!SBK.on||m.type!=='stepback'||m.t>=SBK.at) return 1; const v=p.vx*m.fx+p.vz*m.fz; if(m.hT===undefined){ m.hT=0; m.hR=v>.8?clamp(SBK.at/((v-SBK.v)/SBK.a+SBK.add),SBK.lo,1):1; } m.hT+=dt;
  return m.hR<1&&m.t+dt*m.hR>=SBK.at&&v>SBK.v&&m.hT<SBK.most?0:m.hR;
}
function moveVel(p,m,t,o){   // the speed he is after, t seconds into the move
  const X=m.type, M=MOVES[X], k=.85+p.a.speed/600, ld=t<M.fakeT, u=clamp((t-M.fakeT)/(m.dur-M.fakeT),0,1); let f=0, l=0;
  if(ld){ if(X==='cross'||X==='btb'||X==='btl'){ f=.6; l=-1.5; } else if(X==='inout'){ f=.6; l=-1.4; } else if(X==='hesi') f=.4; else if(X==='spin') f=1.2; else if(X==='jab') f=1.7; else if(X==='stepback') f=t>.04||m.hR<1?M.fwd*k:.5; }   // stepback: the push comes from the floor, before he flies
  else if(X==='jab') f=-1.5*(1-u); else if(X==='stepback'&&SBK.on) f=t<SBK.down?M.fwd*k:0; else { const e=k*(1-.3*smooth(u)); f=M.fwd*e; l=M.lat*e; }
  if(m.vf===undefined){ m.vf=Math.max(0,p.vx*m.fx+p.vz*m.fz); m.vl=Math.max(0,p.vx*m.lx+p.vz*m.lz); }   // what he brings along: forwards, and to the side he goes to
  const K=RHY.on&&RHY.keep[X]; if(K){ const O=RHY.out[X], q=ld?K:lerp(O[0],O[1],smooth(u)), a=m.vf*smooth((distHoop(p)-RHY.rim[0])/RHY.rim[1]), r=smooth((a-RHY.v[0])/RHY.v[1]), w=smooth((m.vl-1)/1.6); f=Math.max(f,a*q); l=lerp(l*lerp(1,ld?RHY.fk:RHY.lat,r),Math.max(l,m.vl*q),w); const s=Math.hypot(f,l); if(s>RHY.top){ f*=RHY.top/s; l*=RHY.top/s; } }
  o.x=m.lx*l+m.fx*f; o.z=m.lz*l+m.fz*f; return o;
}
function gaitSoon(p,G,W,t,S){
  const mv=p.state==='move'&&p.mv?p.mv:null, B=mv?FORCE[mv.type]:null, [w,J]=B?[B[1],B[2]]:moveBand(p), A0=B?B[0]:moveAcc(p,W.x-p.vx,W.z-p.vz), A1=B?B[0]:moveAcc(p,-p.vx,-p.vz), end=t+S, step=Math.min(.03,end/3), N=Math.ceil(end/step); let vx=p.vx, vz=p.vz, ax=p.pax||0, az=p.paz||0, sx=0, sz=0, k=0; _gs.x=_gs.z=0; _gs.vx=vx; _gs.vz=vz;
  for(let i=0;i<N;i++){ const u=i*step, d=Math.min(step,end-u), c=Math.min(u,.35), T=mv?moveVel(p,mv,Math.min(mv.t+u,mv.dur),_mvs):null, ex=T?T.x-vx:W.x+(G.wdx||0)*c-vx, ez=T?T.z-vz:W.z+(G.wdz||0)*c-vz; let jx=w*w*ex-2*w*ax, jz=w*w*ez-2*w*az; const j=Math.hypot(jx,jz); if(j>J){ jx*=J/j; jz*=J/j; } ax+=jx*d; az+=jz*d; const A=ex*vx+ez*vz<0?A1:A0, l=Math.hypot(ax,az); if(l>A){ ax*=A/l; az*=A/l; }
    // A prediction step may straddle touchdown. Count just the part before
    // contact as travel and the part after as support. Rounding to a whole
    // 30 ms step shifted the target by up to half a shoe at running speed.
    const flight=clamp(t-u,0,d), support=d-flight;
    if(flight>0){
      const half=.5*flight;
      _gs.x+=(vx+ax*half)*flight; _gs.z+=(vz+az*half)*flight;
      _gs.vx=vx+ax*flight; _gs.vz=vz+az*flight;
    }
    sx+=ax*support; sz+=az*support; k+=support;
    vx+=ax*d; vz+=az*d; }
  _gs.ax=k?sx/k:0; _gs.az=k?sz/k:0; return _gs;
}
const FIX=[.16,.19];
const WALK=1;   // walking, his foot reaches as far ahead as the time asks for that it carries him; (less, and he walks along in front of his feet, always about to fall)
const XOV={n:.080,g:.120,r:.13};
// A guard who slides stays wide and low all the time: his feet never come together, and he pushes himself along with quick short steps, faster and faster ones the faster he goes.
// T: seconds for two steps; D: the share of them a foot is on the floor (both by hip heights a second); w: half the way between his feet (body heights); x: from which speed on (and over how much more) one foot crosses the other; W: how much of the hips, belly, chest, arms and head of the captured slide he takes on
const SLD={on:true,T:[[0,1.30],[.5,.95],[1,.70],[1.5,.58],[2,.51],[2.5,.465],[3.2,.42],[4.5,.38],[5.6,.60],[7,.575]],D:[[0,.70],[.5,.58],[1,.46],[1.5,.39],[2,.35],[3,.31],[4.5,.31],[5.6,.27],[7,.225]],w:.178,x:[3.6,.8],run:[3.2,1.2],fw:[.105,.045,1.2,1.8],W:[.95,.85,.80,.75,.35]};
// He goes one way and wants to go the other: whichever foot would have been next, the one on the outside is set down wide of him just before he stands still, takes up his weight and throws him back.
// T: how long that step takes (s); pre: how long before he stands still it is down; soon: how long before that he sees it coming; out: how far from where he will turn round, ok: far enough to leave it where it is (body heights); hold: how long the clock keeps that time; far: how far from his hips it still pushes; v: how fast he has to go, and to want to go, for it; late: a foot that is so far on its way already goes out once more from where it is
const RVS={on:true,T:.15,pre:.07,soon:.30,out:.28,ok:.17,hold:.16,far:.37,late:.72,v:[1.0,.8]};
const _rt={t:0,x:0,l:0};
function rvTurn(p,W,ux,uz,l,left){   // in how many seconds he stands still, how far he still gets until then (x) and until `left` from now (l): the push that movePlayer gives him, one picture after another
  const F=p.biteT>0?FORCE.bite:null, b=F||moveBand(p), w=F?F[1]:b[0], J=F?F[2]:b[1], A=F?F[0]:moveAcc(p,W.x-p.vx,W.z-p.vz), T=W.x*ux+W.z*uz, q=.02; let v=l, a=(p.pax||0)*ux+(p.paz||0)*uz, t=0, x=0, xl=-1;
  while(v>0&&t<.7){
    a=Math.max(-A,a+clamp(w*w*(T-v)-2*w*a,-J,J)*q);
    // Interpolate both the time of contact and the change of direction.
    const d=a<0?Math.min(q,-v/a):q;
    if(xl<0&&left<=t+d){ const u=Math.max(0,left-t); xl=x+(v+.5*a*u)*u; }
    x+=(v+.5*a*d)*d; t+=d;
    if(d<q) break;
    v+=a*d;
  } _rt.t=t; _rt.x=x; _rt.l=xl<0?x:xl; return _rt;
}
const gaitTT=G=>G.k==='S'?G.m==='G'?SLD.on?SLD.T:GAIT_T.S:CAD.side:GAIT_T[G.k], gaitDD=G=>SLD.on&&G.k==='S'&&G.m==='G'?SLD.D:GAIT_D[G.k];
// A stop is planned from its end: he knows where he will come to rest. The last foot but one is thrown far out in front of him, the other one comes down behind it, and between the two he sits down and stands still:
// no string of little steps. front, back: where the feet are then, before and behind the hips; far: from how far away on (all in body heights); M: how far out a braking foot may come down
const STP={on:true,front:.21,back:.11,far:.40,M:.36,Ms:.44,hu:.45,end:[.17,.31]};
const STG={on:true,v:2.2,late:.7,k:.55};   // thrown off his balance while he runs (from v m/s on): the foot in the air that is not yet further through its swing than late takes the step, and comes down this share of the way he is falling to beside its own place
// The free foot on its way does not jump. What its path hangs on may change from one picture to the next (which place of the other foot it goes round, forwards or sideways, how fast he is when he is hit, whether it is called down now): all of that goes over bit by bit.
const GWK=['F','B','SL','SR'], SWN={go:.04,end:.975,r:[3.5,1.5,.015],e:.93,qk:[.3,.6],ow:[.2,.6],l:[.08,.08],ra:.32,wr:.05,fz:.10};   // go: how softly it is set going; end, e: at which part of its step it is over its place, forwards and otherwise; r: from which speed on (m/s, and over how much more) he sprints: then it is set going like this and takes the whole step; qk: from which speed on (m/s, and over how much more) it goes like the foot of a man who walks; ow: over which part of its own step the other foot counts less and less as where it left the floor, and more and more as where it comes down; l: from which length of a step on (h, and over how much more) he goes round it at all; ra: no sooner than after this part of the way (and the same at its end) is he as far out as he gets; wr: how long a foot takes to go at another speed (s); fz: so much earlier its place on the floor begins to stand still, and does so bit by bit
const TGT=30, PUSH={h:.051,fw:.24,out:.18,wide:.32,inn:.06,st:1,T:.62,D:.42,sg:.11,dr:.12,D1:.62,go:0,S:.2,R:.28,hd:[.08,.28,.24],tg:36,fz:.78};   // h: height of his centre of mass over 9.81 (body heights); how far that may shift a step: forwards and back, outwards, inwards
// How quick his steps are. Real people who walk, set off easily or come to a stop do it with one or two whole steps (captured: one to two and a half a second below 2 m/s); only who throws himself forward or
// stops dead takes quick short ones. side: seconds for two steps to the side of a man who does not guard (the captured slide is that of a guard in his stance); soon: how far ahead he looks for the speed of his next step (s); br: from which braking on (m/s2), and how much of it when he is slow; lag: how far the body may be ahead of the foot it stands on (body heights); bad: how badly he may stand; hu: how much quicker the steps get when he has to hurry; off: how much the steps of a man who sets off are already those of the speed he is about to have
const CAD={side:[[0,1.4],[1,1.08],[1.6,.82],[2.4,.62],[3,.5],[4.5,.38],[5.6,.60],[7,.575]], soon:.25, br:[1.8,5.2], brs:.3, lag:[.11,.18], bad:[.17,.20,.6], hu:1.1, off:.5};
function gaitStep(p,m,dt,g){   // g: D with the ball, G guarding, N or I or R without
  const h=p.h, HLm=p.rig.B.rest[14].y*h, R=p.gr, px=p.rx??p.x, pz=p.rz??p.z, yaw=p.ryaw??p.yaw, c=Math.cos(yaw), s=Math.sin(yaw), vx=R?R.vx:p.vx, vz=R?R.vz:p.vz, sp=Math.hypot(vx,vz), W=motWant(p), ws=Math.hypot(W.x,W.z);
  const G=m.ga||(m.ga={on:false,mv:false,ph:0,T:1,D:.65,v:0,A:0,psi:0,k:'F',m:'N',w:{F:1,B:0,SL:0,SR:0},f:[0,1].map(()=>({st:true,x:0,z:0,yaw:0,lx:0,lz:0,lyaw:0,tx:0,tz:0,tu:0,tv:0,w:0,up:0})),t:0,land:0,dl:0,hu:0,sT:0});
  G.m=g==='D'?'D':g==='G'?'G':'N'; G.kd=dt; if(G.gs===undefined) G.gs=SLD.on&&G.m==='G'?1:0; motFollow(G,'gs',SLD.on&&G.m==='G'?1:0,9,dt); if(G.gs>.997) G.gs=1; else if(G.gs<.003) G.gs=0; if(G.m==='D'){ const t=p.state==='move'?0:1; if(G.cw===undefined) G.cw=t; motFollow(G,'cw',t,t?6:14,dt); let n=9, e=9; for(const o of opponents(p)){ const x=o.x-px, z=o.z-pz, l=Math.hypot(x,z); if(o.fall>0) continue; const bk=sp>.4&&x*vx+z*vz<=-.4*l*sp; if(l<n&&!bk) n=l; e=Math.min(e,bk?l*EAS.bk:l); } if(G.pr===undefined) G.pr=0; motFollow(G,'pr',smooth((2.1-n)/1.0),5,dt);
    const ez=EAS.on&&p.state==='idle'?smooth((e-EAS.n[0])/EAS.n[1])*(1-smooth((Math.hypot(p.pax||0,p.paz||0)-EAS.a[0])/EAS.a[1])*smooth((EAS.go[0]-e)/EAS.go[1])):0; if(G.esy===undefined) G.esy=ez; motFollow(G,'esy',ez,ez>G.esy?EAS.up:EAS.dn,dt); } else { G.cw=undefined; G.cn=false; G.pr=0; G.esy=undefined; if(G.fv) G.fv.esy=0; }   // pr: a defender is on him: he goes low and leans in, instead of trotting along upright
  const put=G.on&&(p.put||Math.hypot(px-G.px,pz-G.pz)>.6); G.px=px; G.pz=pz;
  { const y=m.hj&&!m.up?(m.hj.y[0]+m.hj.y[1])/2/HLm:G.hs||.9; if(G.hs===undefined) G.hs=y; motFollow(G,'hs',y,4,dt); }
  const run=smooth((G.v-1.7)/1.3), wide=G.k==='S'?(G.m==='G'?(SLD.on?lerp(SLD.w,XOV.g,smooth((G.v-SLD.x[0])/SLD.x[1])):lerp(.165,XOV.g,smooth((G.v-2)/1))):lerp(.150,XOV.n,smooth((G.v-1.4)/1))):SLD.on&&G.m==='G'?lerp(SLD.fw[0],lerp(SLD.fw[1],.018,smooth((G.v-3)/1.5)),smooth((G.v-SLD.fw[2])/SLD.fw[3])):lerp(.050,.018,run), std=clamp(Math.max(m.sG.w,gaitTab(STW,G.hs)),.095,.19), stand=lerp(std,wide,G.A*(G.eo&&sp<3.2?.35:1)), stag=G.m==='D'?.05:G.m==='G'?.035:.02;
  const zm=lerp(.115,gaitTab(GAIT_Z[G.k],G.v),G.A);
  const home=(i,o,y,ps)=>{ const q=p.clft, lv=m.lv, sd=i?-1:1, a=y+ps*G.A, x=(sd*(q&&q.w>stand?q.w:stand)+(lv?lv.fx[i]*(1-G.A):0))*h, z=zm*HLm+(1-G.A)*((i===(p.num&1)?stag:-stag)+(lv?lv.fz[i]:0))*h, C=Math.cos(a), S=Math.sin(a); o.x=x*C+z*S; o.z=-x*S+z*C; if(q){ o.x+=q.x; o.z+=q.z; } return o; };
  if(!G.on||put){   // he comes out of a jump, a shot, a dribble move: the feet are where that left them
    G.on=true; G.en=0; G.eo=false; G.hm=G.my=undefined; G.mv=false; G.jf=-1; G.A=clamp(sp/HLm/1.2,0,1)*.6; G.v=sp/HLm; G.t=0; G.hold=p.landT>.05?.13:.05; const th=Math.atan2(vx*c-vz*s,vx*s+vz*c); G.k=Math.abs(th)<1.3?'F':Math.abs(th)>2.2?'B':'S'; for(const k in G.w) G.w[k]=0; G.w[G.k==='S'?(th>0?'SL':'SR'):G.k]=1; G.psi=0; G.D=gaitTab(gaitDD(G),G.v); G.T=gaitTab(gaitTT(G),G.v)*Math.sqrt(h/1.98);
    for(let i=0;i<2;i++){ const f=G.f[i], F=m.feet[i], o=home(i,_gv,yaw,0), ok=!put&&F.ox!==undefined&&Math.hypot(F.ox-px-o.x,F.oz-pz-o.z)<1.1*h, far=ok&&Math.hypot(F.ox-px-o.x,F.oz-pz-o.z)>.42*h; f.sn=0; f.x=ok?F.ox:px+o.x; f.z=ok?F.oz:pz+o.z; f.yaw=ok&&F.fy!==undefined?F.fy:yaw; f.st=!ok||!far&&!((F.oy||0)>.10*h); f.lx=f.x; f.lz=f.z; f.lyaw=f.yaw; f.tx=f.x; f.tz=f.z; f.w=0; f.lp=f.le1=f.lv=0; f.lq=undefined; f.ov=f.le=f.lt=false; }
    if(!G.f[0].st||!G.f[1].st){ const i=G.f[0].st?1:0; G.f[1-i].st=true; G.mv=true; G.ph=.5*i+.72; G.f[i].w=0; }
  }
  else if(m.up) for(let i=0;i<2;i++){ const f=G.f[i], F=m.feet[i]; if(F.ox===undefined) continue; f.x=f.lx=F.ox; f.z=f.lz=F.oz; if(F.fy!==undefined) f.yaw=f.lyaw=F.fy; f.st=true; }   // a hop: the steps go on from where the feet come down, not from where they left the floor
  if(!(dt>0)) return; { const ax=(W.x-(G.wx??W.x))/dt, az=(W.z-(G.wz??W.z))/dt; G.wx=W.x; G.wz=W.z; if(Math.hypot(ax,az)>14) G.wdx=G.wdz=0; else { const k=1-Math.exp(-dt*12); G.wdx=(G.wdx||0)+(ax-(G.wdx||0))*k; G.wdz=(G.wdz||0)+(az-(G.wdz||0))*k; } }   // how what he wants is changing: who runs to a spot slows down on his way there
  // which way he goes, seen from him: forwards, sideways, backwards. The hips turn towards it, the chest less
  const cur=sp>.3?[vx,vz]:ws>.2?[W.x,W.z]:null, hl=sp/HLm; G.v+=(hl-G.v)*(1-Math.exp(-dt*(hl>G.v?13:16)));
  if(cur){ const th=Math.atan2(cur[0]*c-cur[1]*s,cur[0]*s+cur[1]*c), a=Math.abs(th), fl=lerp(.80,1.65,smooth(SLD.on&&G.m==='G'&&G.k==='S'?(hl-SLD.run[0])/SLD.run[1]:(hl-1.7)/1.4))+(G.k==='F'?.17:0), bl=2.25-(G.k==='B'?.2:0), k=a<fl?'F':a>bl?'B':'S'; if(k!==G.k&&(G.kt=(G.kt||0)+dt)>.05||!G.mv&&G.A<.3){ G.k=k; G.kt=0; } else if(k===G.k) G.kt=0;
    if(G.k==='S') G.sd=th>0?1:-1; const nom=G.k==='F'?0:G.k==='B'?Math.PI:G.sd*Math.PI/2; motFollow(G,'psi',clamp(angDiff(nom,th),-1.15,1.15),hl>.5?13:7,dt); G.th=th; } else motFollow(G,'psi',0,7,dt);
  { let n=0; const to=G.k==='S'?(G.sd>0?'SL':'SR'):G.k; for(const k in G.w){ G.w[k]=clamp(G.w[k]+(k===to?1:-1)*dt/.24,0,1); n+=G.w[k]; } for(const k in G.w) G.w[k]/=n||1; }
  // Somebody has pushed him off his balance: p.stg={x,z: where the next step has to land to catch him, seen from the middle of his body (m, on the court), t0: when it began, T: how soon it must be there (s), w: how badly (0..1)}
  const sg=p.stg&&!p.stg.dn&&p.state==='idle'&&!(p.fall>0)&&game.time-p.stg.t0<p.stg.T*2+.5?p.stg:null; if(sg&&G.sg!==sg){ G.sg=sg; sg.n=0; const l=Math.hypot(sg.x,sg.z)||1, dx=sg.x/l, dz=sg.z/l, a=!G.f[0].st, b=!G.f[1].st, on=f=>(f.x-px)*dx+(f.z-pz)*dz, side=Math.abs(dx*c-dz*s)>.75, rk=f=>f.st?1:f.w<STG.late?-f.w:2+f.w; sg.rn=STG.on&&G.mv&&!G.fix&&sp>STG.v; G.si=sg.rn?(rk(G.f[0])<=rk(G.f[1])?0:1):a||b?(a?0:1):side?(dx*c-dz*s>0?0:1):on(G.f[0])<on(G.f[1])?0:1; G.mv=true; G.fix=false; G.hold=0;   // a foot that is in the air already goes there; pushed to the side the near one steps out, else the one that is left behind
    if(!sg.rn){ G.D=.5; G.T=clamp(sg.T/.5,.34,.9); G.hu=0; if(G.fv) G.fv.hu=0; const f=G.f[G.si], left=f.st?sg.T:clamp((1-f.w)*(f.md||.16)*1.6,Math.min(.13,sg.T),sg.T); G.go=.5*G.si+Math.max(G.D+.002,1-left/G.T); } }   // rn: he runs. His stride goes on as it is, the next foot that can still be steered comes down where he is falling to. (Given the slow clock of a man who stands, at a sprint he took one step of a metre and a half, sank to his knees for it, and the foot had to be flung after it harder than any leg can)
  if(!sg) G.sg=null; const jam=!sg&&p.jam>game.time&&!(p.fall>0);   // he has run into somebody: the foot that is in the air comes down now, and he catches himself with quick short steps
  const mvd=RHY.on&&p.state==='move'&&!!p.mv&&!!p.mv.cap;
  const up0=k=>Math.max(0,(m.feet[k].oy||0)-p.rig.B.rest[17].y*h), keep=(f,u0)=>{ const a=Math.max(u0,f.w); f.d0=Math.max(0,(a-f.w)/Math.max(.05,1-f.w)); return a; };   // up0: how high a foot is in the air just now; keep: a foot that is on its way goes on from where it is in its swing when the clock is set anew, it does not wait in the air and then rush
  // the push of a move comes from one foot: while he feints it is set down out there, wide on the side he leaves, or behind him when he bursts straight ahead, and it lands just when he throws himself the other way
  if(mvd&&!sg&&G.pl!==p.mv){ const V=p.mv, K=PLT[V.type]; if(!K) G.pl=V; else if(V.t>=MOVES[V.type].fakeT-PLT.T){ const on=f=>(f.x-px)*V.fx+(f.z-pz)*V.fz, a=!G.f[0].st, b=!G.f[1].st, i=K==='side'?(V.lx*c-V.lz*s>0?1:0):a||b?(a?0:1):on(G.f[0])<on(G.f[1])?0:1, f=G.f[i], late=!f.st&&f.w>PLT.late, left=f.st||late?PLT.T:clamp((1-f.w)*(f.md||.16)*1.5,PLT.lo,PLT.T); if(late){ f.lx=f.x; f.lz=f.z; f.lyaw=f.yaw; f.w=0; f.nw=true; f.d0=undefined; f.h0=0; f.h1=up0(i); f.mo=true; } const O=G.f[1-i], thr=LGP.on&&!f.st&&!O.st&&O.w<LGP.th&&sp>2.5&&((px-O.x)*vx+(pz-O.z)*vz)/sp>.15*h; G.nr=null; G.ni=-1; G.nc=thr?V:null; if(!thr&&!O.st&&O.w<.85&&!(LGP.on&&(1-O.w)*(O.md||.2)<LGP.go)){ O.lx=O.x; O.lz=O.z; O.lyaw=O.yaw; O.w=0; O.nw=true; O.d0=undefined; O.h0=0; O.h1=up0(1-i); O.mo=true; G.nr=V; G.ni=1-i; } G.pl=V;   // the other foot, if it is in the air, comes down here and now, not where the stride would have taken it
     G.pf=G.pi=i; G.mv=true; G.fix=false; G.hold=0; G.D=.5; G.T=PLT.T*2; G.hu=0; if(G.fv) G.fv.hu=0; G.sr=PLT.hold; { const u0=Math.max(G.D+.002,1-left/G.T); G.go=.5*i+(!f.st&&!late?keep(f,u0):u0); if(thr){ O.el=true; O.d0=((G.go-.5*i)-.5-O.w)/(1-O.w); } } } }   // thr: a foot that has only just pushed off and is still behind him is not called down, it swings on through while the push foot stands
  if(!mvd){ G.be=-1; G.jh=G.jl=null; } else if(!sg&&BTL.on&&p.mv.type==='btl'&&G.pl===p.mv&&G.bt!==p.mv&&G.bq!==p.mv&&p.mv.t>=BTL.at-BTL.S){ const V=p.mv, i=V.lx*c-V.lz*s>0?0:1, f=G.f[i], a=((f.x-px)*V.fx+(f.z-pz)*V.fz-(vx*V.fx+vz*V.fz)*(BTL.at-V.t))/h; G.bq=V; G.bi=i; G.be=-1; if(f.st&&Math.abs(a-BTL.fw)<BTL.ok){ G.bt=V; G.bi=-1; } else if(f.st&&G.pi>=0) G.be=i; }
  if(mvd&&!sg&&BTL.on&&p.mv.type==='btl'&&G.pl===p.mv&&G.bt!==p.mv&&!(G.pi>=0)){ const V=p.mv, i=V.lx*c-V.lz*s>0?0:1, f=G.f[i], left=f.st?BTL.at-V.t:Math.max(BTL.at-V.t,(1-f.w)*(f.md||.16)); if(left<BTL.lo) G.bt=V; else if(!f.st||left<=BTL.S){ G.bt=V; G.bi=G.pf=i; G.mv=true; G.fix=false; G.hold=0; G.D=.5; G.T=clamp(left*2,.22,.56); G.hu=0; if(G.fv) G.fv.hu=0; G.sr=Math.max(PLT.hold,left); { const u0=Math.max(G.D+.002,1-left/G.T); G.go=.5*i+(f.st?u0:keep(f,u0)); } } }
  if(mvd&&!sg&&JAB.on&&p.mv.type==='jab'&&G.jb!==p.mv){ const V=p.mv; G.jb=V; G.ji=-1; G.jh=null; if(sp<JAB.v&&V.t<JAB.at-.06){ const A=!G.f[0].st, B=!G.f[1].st, i=A&&B?(G.f[0].w<G.f[1].w?0:1):A?0:B?1:(p.ballSideCur||p.ballSide||1)>=0?0:1, f=G.f[i], O=G.f[1-i], left=JAB.at-V.t;   // the foot that is in the air already, else the one beside the ball
      if(!f.st&&f.w>PLT.late){ f.lx=f.x; f.lz=f.z; f.lyaw=f.yaw; f.w=0; f.nw=true; f.d0=undefined; f.h0=0; f.h1=up0(i); f.mo=true; } G.nr=null; G.ni=-1; if(!O.st&&O.w<.85&&!(LGP.on&&(1-O.w)*(O.md||.2)<LGP.go)){ O.lx=O.x; O.lz=O.z; O.lyaw=O.yaw; O.w=0; O.nw=true; O.d0=undefined; O.h0=0; O.h1=up0(1-i); O.mo=true; G.nr=V; G.ni=1-i; }
      G.ji=G.pf=G.pi=i; G.mv=true; G.fix=false; G.hold=0; G.D=.5; G.T=clamp(left*2,.26,.40); G.hu=0; if(G.fv) G.fv.hu=0; G.sr=left+.1; { const u0=Math.max(G.D+.002,1-left/G.T); G.go=.5*i+(f.st||f.nw?u0:keep(f,u0)); } } }
  G.jr=Math.max(0,(G.jr||0)-dt); if(!G.mv&&G.jf>=0&&!mvd){ if(p.state!=='idle'||ws>.3||sp>.9) G.jf=-1; else if((G.jt+=dt)>JAB.more){ const i=G.jf; G.jf=-1; G.mv=true; G.fix=true; G.hold=0; G.D=.5; G.T=JAB.back*2; G.sr=G.jr=JAB.back+.1; G.jq=i; G.go=.5*i+G.D+.002; } }   // he stood on his jab and neither goes nor shoots: the foot comes home in one quick step
  if(RVS.on){ const lv=vx*c-vz*s, lw=W.x*c-W.z*s, ok=G.m==='G'&&p.state==='idle'&&!sg&&!jam&&!(p.fall>0); let R=G.rv; if(R&&(!ok||lv*R.sd<-1.1||lw*R.sd>.3||(R.t+=dt)>.9)) R=G.rv=null;
    if(!R&&ok&&!m.up&&sp>RVS.v[0]&&ws>RVS.v[1]&&lv*lw<0&&Math.abs(lv)>.7*sp&&Math.abs(lw)>.6*ws) R=G.rv={i:lv>0?0:1,sd:lv>0?1:-1,t:0,on:false};
    if(R&&lv*R.sd>.2){ const f=G.f[R.i], q=rvTurn(p,W,c*R.sd,-s*R.sd,lv*R.sd,9), T=q.t, at=((f.x-px)*c-(f.z-pz)*s)*R.sd-q.x; if(f.st) R.on=false;
      if(!R.on&&T<(f.st?RVS.T+RVS.pre+.01:RVS.soon)&&!(f.st&&at>RVS.ok*h)){ const late=!f.st&&f.w>RVS.late, left=clamp(T-RVS.pre,f.st||late?.10:PLT.lo,f.st?RVS.T:.20); R.on=true; if(late){ f.lx=f.x; f.lz=f.z; f.lyaw=f.yaw; f.w=0; f.nw=true; f.d0=undefined; f.h0=0; } G.pf=R.i; G.mv=true; G.fix=false; G.hold=0; G.D=.5; G.T=clamp(left*2,.26,.44); G.hu=0; if(G.fv) G.fv.hu=0; G.sr=RVS.hold; G.go=.5*R.i+Math.max(G.D+.002,1-left/G.T); } } }
  if(PUSH.h>0){ const b=(p.state==='idle'||mvd)&&sp>.3?smooth((-((p.pax||0)*vx+(p.paz||0)*vz)/sp-CAD.br[0])/(CAD.br[1]-CAD.br[0]))*lerp(CAD.brs,1,smooth((sp-.6)/1.4)):0; if(G.br===undefined) G.br=0; motFollow(G,'br',b,b>G.br?20:5,dt); }   // who stops takes quick short steps to the very end
  const own=(p.state==='idle'||mvd)&&sp>.2&&p.pax!==undefined, cl=own?smooth((Math.abs(p.pax*vz-p.paz*vx)/sp-3)/4)*smooth((sp-.8)/1.5):0, dk=own?Math.max(smooth(((p.pax*vx+p.paz*vz)/sp-1.6)/3.4)*(1-smooth((sp-4.8)/1.4)),cl*.7*smooth((3-sp)/1.5)):0; if(G.cu===undefined) G.cu=0; motFollow(G,'cu',cl,cl>G.cu?25:7,dt);   // cu: he cuts
    // he throws himself forward: the foot behind him pushes until the leg is straight
  G.dk=dk; G.ws=ws; const off=CAD.off*smooth((ws-sp-.8)/1.2)*(1-smooth((sp-2.2)/1.6)), vs=Math.max(G.v,off*Math.min(2.2,ws/HLm*.8,off>0&&p.state==='idle'?(sp+CAD.soon*moveAcc(p,W.x-p.vx,W.z-p.vz))/HLm:9)), T0=gaitTab(gaitTT(G),vs)*Math.sqrt(h/1.98), D9=gaitTab(gaitDD(G),G.v), D0=lerp(D9,Math.min(D9,Math.max(.55,gaitTab(gaitDD(G),vs))),off), kb=G.br||0, T1=Math.min(T0,lerp(T0,PUSH.T*Math.sqrt(h/1.98),kb)), D1=Math.min(D0,lerp(D0,lerp(PUSH.D1,PUSH.D,smooth((sp-1)/1.5)),kb))+PUSH.go*dk+(EAS.on&&G.m==='D'?EAS.D*G.pr*smooth((G.v-1.4)/.9)*(1-smooth((G.v-4)/1.5)):0); if(!sg||sg.rn){ const r=1-Math.exp(-dt*(G.sr>0?mvd||G.jr>0?.3:3:14)); G.sr=Math.max(0,(G.sr||0)-dt); G.T+=(T1*(jam?.92:1)-G.T)*r; G.D+=(D1-G.D)*r; } else G.sr=.6; const T=G.T, D=G.D, lift=i=>.5*i+D+.002;
  if(STP.on&&p.state==='idle'&&ws<.3&&sp>.6){ if(!((G.en-=dt)>1e-6)){ const q=gaitSoon(p,G,W,.95,.05); G.en=.05; G.ex=px+q.x; G.ez=pz+q.z; G.eo=Math.hypot(q.vx,q.vz)<.3; } } else { G.en=0; G.eo=false; }
  const off1=(i,X,Z)=>{ const o=home(i,_gv,yaw,0), f=G.f[i], x=f.x-X-o.x, z=f.z-Z-o.z; _gi.set(x*c-z*s,0,x*s+z*c); return _gi; }, err=(i,X=px,Z=pz)=>{ const b=off1(1-i,X,Z).z, a=off1(i,X,Z), m=(a.z+b)/2; return Math.hypot(a.x,Math.abs(m)+Math.max(0,Math.abs(a.z-m)-PUSH.sg*h))/h; },   // how badly he stands. One foot in front of the other is as good as side by side, as long as his weight is between them
     tw=i=>Math.abs(angDiff(yaw,G.f[i].yaw)-(i?-.1:.1));
  G.hold=Math.max(0,(G.hold||0)-dt);
  if(!G.mv){ G.t+=dt;
    if(G.stp&&(sp<.08||ws>.3||Math.max(err(0),err(1))>.24)) G.stp=false;
    if((ws>.3||sp>.45&&!G.stp)&&!(G.hold>0)&&!(p.fall>0)){ let i=0; if(G.k==='S') i=G.sd>0?0:1; else { const dx=(cur?cur[0]:0), dz=(cur?cur[1]:0), a=G.f[0].x*dx+G.f[0].z*dz, b=G.f[1].x*dx+G.f[1].z*dz; i=a<b?0:1; } G.mv=true; G.fix=false; if(!(PUSH.dr>0&&ws-sp>2.4&&sp<1&&!(G.sT>0))) G.go=lift(i); }   // the foot that is behind goes first; to the side the near one
    else if(G.ask>=0&&G.t>.04&&!(G.jf>=0)&&!(p.fall>0)){ G.mv=true; G.fix=true; G.T=Math.min(G.T,LIV.T); G.go=lift(G.ask); G.ask=-1; }   // live.js: this foot wants another place
    else { const e0=err(0)+tw(0)*.17, e1=err(1)+tw(1)*.17, i=e0>e1?0:1, nar=std>NAR[1]&&G.t>.12&&Math.abs((G.f[0].x-G.f[1].x)*c-(G.f[0].z-G.f[1].z)*s)<2*std*NAR[0]*h, e=Math.max(e0,e1)+(nar?NAR[2]:0); if(e>(G.t>.5?FIX[0]:FIX[1])&&(G.t>.09||e>.2)&&!(G.jf>=0)){ G.mv=true; G.fix=true; G.go=lift(i); } } }
  G.sT=Math.max(0,(G.sT||0)-dt); if(G.mv&&G.go===undefined&&!(G.hold>0)&&!(G.sT>0)&&!(p.fall>0)&&ws-sp>1.2&&sp<1&&G.f[0].st&&G.f[1].st){   // he sets off out of a stand: a foot goes at once, whatever the slow clock of the small steps says. With one foot well in front the back leg pushes and the front foot goes; else the one behind
    const q=f=>(f.x*W.x+f.z*W.z)/ws, d=q(G.f[0])-q(G.f[1]); let i=G.k==='S'?(G.sd>0?0:1):Math.abs(d)>.12*h?(d>0?0:1):(d<0?0:1); G.fix=false; G.go=lift(i); G.sT=.45; G.T=Math.min(G.T,.84); G.D=Math.min(G.D,.55); G.go=.5*i+G.D+.002; if(PUSH.dr>0&&Math.abs(d)<=.12*h&&ws-sp>2.4){ G.dr=PUSH.dr; G.hu=1; if(G.fv) G.fv.hu=0; } }   // standing with his feet side by side he drops one of them back first, quick as a flash: without a foot behind him nobody can push himself forward
  const lgo=LGP.on&&!sg&&!m.up, jump=u=>{ const d=((u-G.ph+1.5)%1+1)%1-.5; if(G.A>.02) G.dl=(G.dl||0)+d; else G.dl=0; G.ph=(u%1+1)%1; G.jn=(G.jn||0)+1; };   // the clock may skip to the next step; the body runs after it
  if(G.go!==undefined){ jump(G.go); G.go=undefined; }
  if(m.up&&G.mv&&!(motHigh(p)>.02)){ const q=f=>f.x*vx+f.z*vz; jump(q(G.f[0])>q(G.f[1])?.02:.52); }   // he lands on the foot that is ahead
  { let q=0; if(G.mv&&sp>.4) for(let i=0;i<2;i++){ const f=G.f[i], u=((G.ph-.5*i)%1+1)%1; if(!f.st||u>D) continue; const o=home(i,_gv,yaw,G.psi), r=((px+o.x-f.x)*vx+(pz+o.z-f.z)*vz)/sp; q=Math.max(q,clamp((r-(u-D/2)*T*sp-CAD.lag[0]*h)/(CAD.lag[1]*h),0,1)); } if(PSH.on&&G.mv&&!G.fix&&!sg&&sp>.6&&G.k!=='S'&&D>.46) for(let i=0;i<2;i++){ const f=G.f[i], O=G.f[1-i]; if(!f.st||O.st||!(O.left>0)) continue; const b=((px-f.x)*vx+(pz-f.z)*vz)/sp; q=Math.max(q,clamp((O.left-(gaitBack(m,i,h)-b)/sp-PSH.wait[0])/PSH.wait[1],0,1)*smooth((D-.46)/.06)); }   // walking, the foot behind him will be out of reach before the other one is down: that one has to hurry
   if(jam&&!G.fix&&(!G.f[0].st||!G.f[1].st)) q=1; if(G.mv&&sp<1&&ws<1) q=Math.max(q,clamp((Math.max(err(0)+tw(0)*.17,err(1)+tw(1)*.17)-CAD.bad[0])/CAD.bad[1],0,CAD.bad[2]));   // turning on the spot, or standing badly: he sorts his feet out quickly
   if(lgo&&G.mv&&!G.fix&&sp>2&&D<=.46) for(let i=0;i<2;i++){ const f=G.f[i], O=G.f[1-i]; if(O.st||!(O.left>0)||!f.st&&!(f.w<O.w)) continue; const b=f.st?Math.max(0,(gaitBack(m,i,h)-((px-f.x)*vx+(pz-f.z)*vz)/sp)/sp):0; q=Math.max(q,clamp((O.left-b-LGP.fl-.02)/LGP.hu,0,1)); }   // running, he does not float: the next foot comes down soon after the last one has left
   if(G.eo) for(const f of G.f) if(!f.st&&f.end===2) q=Math.max(q,STP.hu);
   if(G.dr>0){ G.dr-=dt; q=1; } if(sg&&!sg.rn) q=0; if(G.hu===undefined) G.hu=0; motFollow(G,'hu',q,jam?22:26,dt); }   // he gains speed and the body gets ahead of the foot it stands on: the steps come quicker, so that he never has to sink to reach the floor behind him
  if(G.mv&&!(lgo&&G.f.some((f,i)=>{ const u=((G.ph-.5*i)%1+1)%1; return !f.st&&!f.el&&u>.02&&u<D&&f.w<1&&G.f[1-i].st; }))) G.ph=(G.ph+dt/T*(1+(jam?.7:CAD.hu)*clamp(G.hu,0,1)))%1;   // the clock does not run on while the foot that should be down by now is still in the air
  motFollow(G,'dl',0,13,dt); if(G.te===undefined) G.te=T; motFollow(G,'te',T/(1+CAD.hu*clamp(G.hu,0,1)),9,dt); if(G.lw===undefined) G.lw=0; motFollow(G,'lw',G.lo||0,G.m==='D'?lerp(11,4,G.tw||0):11,dt); if(G.my!==undefined){ if(G.hm===undefined||G.A<.05){ G.hm=G.my; if(G.fv) G.fv.hm=0; } else motFollow(G,'hm',G.my,G.m==='G'?5:HMR,dt); }
  const stay=f=>{ const a=((f.x-G.ex)*vx+(f.z-G.ez)*vz)/(Math.max(sp,.01)*h); return a>-STP.end[0]&&a<STP.end[1]; };   // a foot that stands where he needs it when he comes to rest is not lifted again
  const PA=p.state==='idle'||mvd?Math.hypot(p.pax||0,p.paz||0):0, hold=(f,u)=>{ if(PA<5.5||sp>(mvd?5.5:3.6)) return false; const x=f.x-px, z=f.z-pz; return -(x*p.pax+z*p.paz)/PA>PUSH.hd[0]*h&&Math.hypot(x,z)<(G.rv&&G.f[G.rv.i]===f?RVS.far:PUSH.hd[1])*h&&u<D+PUSH.hd[2]; };   // the leg that throws him the other way stays on the floor until it is straight
  const gate=mvd&&PLT.gt[p.mv.type]&&p.mv.t<p.mv.dur*PLT.gt[p.mv.type], gt9=f=>Math.hypot(f.x-px,f.z-pz)<PUSH.hd[1]*h;   // the ball is on its way through: the two feet between which it goes stay where they are
  const reach=(f,i)=>((px-f.x)*vx+(pz-f.z)*vz)/Math.max(sp,.01)<gaitBack(m,i,h)-.01*h;
  for(let i=0;i<2;i++){ const f=G.f[i], u=((G.ph-.5*i)%1+1)%1; if(f.el&&(u>=D||!G.mv||f.st)) f.el=false; if(lgo&&!mvd&&sp<LGP.sl&&!f.st&&!f.el&&G.mv&&u<D&&f.lu<D&&u>=f.lu&&f.w<.8&&f.lj===G.jn&&!f.lt&&f.cd!==(G.jn||0)&&G.f[1-i].st){ f.el=true; f.d0=f.lu; } let st=!G.mv||(u<D||mvd&&!sg&&(G.jh===p.mv||G.jl===p.mv&&G.jx===i||G.pi>=0&&G.pi!==i&&!(G.nc&&G.nc===p.mv))||G.jr>0&&G.jq!==i&&ws<.3||f.st&&!(sg&&G.si===i)&&(G.eo&&stay(f)||(gate?gt9(f):hold(f,u))&&!(mvd&&G.pf===i)))&&!f.el;   // while the push foot of a move is on its way the other one comes down and stays down: it does not go again before it has stood
    if(f.st) f.cd=-1; else if(st) f.cd=G.jn||0; else if(f.cd===(G.jn||0)&&!f.nw) st=true;   // a foot that is on its way down comes down, unless the clock was set anew: stepping shorter because he brakes (D gets smaller), or late for its next step, it was sent back up from just above the floor and had its way once more
    if(f.st&&st&&G.mv&&!(sg&&!sg.rn)){ const o=home(i,_gv,yaw,G.psi), e=Math.hypot(f.x-px-o.x,f.z-pz-o.z); if(m.nd&&m.nd[i]>.010*h&&sp>.8&&vx*(f.x-px)+vz*(f.z-pz)<0&&u>.1&&(G.f[1-i].st||G.f[1-i].w>(sp>2.2?.35:.6))){ f.el=true; f.d0=u; st=false; }   // the hips would have to sink for the foot behind him: it leaves the floor before its time, and has longer for its way
      else if(TWS&&sp>.5&&u>.12&&Math.abs(angDiff(yaw,f.yaw))>TWS&&(G.f[1-i].st||G.f[1-i].w>.75&&!G.eo)){ f.el=true; f.d0=u; st=false; }   // the body has turned away from this foot: he steps round instead of screwing it into the floor
      else if(G.be===i&&mvd){ G.be=-1; f.el=true; f.d0=u; st=false; }
      else if(e>(.5*D*T*sp+.13*h)&&e>.24*h&&(G.f[1-i].st||G.v>2)&&(vx*(f.x-px)+vz*(f.z-pz)<0||sp<.5)){ jump(lift(i)); st=false; } }   // left too far behind: it has to come along now
    if(m.up) f.ov=false; if(lgo&&f.st&&!f.el&&G.mv){ const O=G.f[1-i]; if(!st&&u>D+LGP.late*(1-D)&&(f.ov||f.jc===G.jn)){ if(!O.st&&O.left>LGP.fl&&reach(f,i)){ st=true; f.ov=true; } else { jump(.5*i+(O.st?Math.max(D,.5):D)+.002); if(O.st){ f.lt=true; f.d0=((G.ph-.5*i)%1+1)%1; } } }   // held on the floor until late: as long as the other foot has far to go he stays on this one and pushes; then his stride goes on from here, the other foot comes down next
      else if(st&&u>D) f.ov=true; else if(st&&f.ov&&!O.st&&!(G.pi>=0)&&!(O.left>LGP.fl&&reach(f,i))){ jump(lift(i)); st=false; } }
    f.jc=G.jn; if(f.st&&!st){ f.st=false; f.lu=((G.ph-.5*i)%1+1)%1; f.lj=G.jn; f.h0=f.hr||0; f.h1=0; f.mo=false; f.hr=0; if(f.hf>0){ f.x+=Math.sin(f.yaw)*f.hf; f.z+=Math.cos(f.yaw)*f.hf; f.hf=0; } if(G.pf===i) G.pf=-1; if(!f.el&&!f.lt) f.d0=undefined; f.lx=f.x; f.lz=f.z; f.lyaw=f.yaw; f.w=0; f.nw=true; f.hi=G.fix?.45:1; f.sh=clamp((1-(f.d0!==undefined?f.d0:D))*T/(1+(jam?.7:CAD.hu)*clamp(G.hu,0,1))/.24,LEG.lo,1); }   // sh: a quick short step goes lower over the floor
    if(!f.st){ if(f.lt&&f.d0===undefined) f.lt=false; const d0=f.d0!==undefined&&(f.d0<D||f.lt)?f.d0:D, far=Math.hypot(f.tx-f.lx,f.tz-f.lz); f.md=f.nw?.13:clamp(Math.max(far/5.5,f.mo?0:Math.sqrt(far*LEG.t)),.12,lerp(LEG.q[0],LEG.q[1],smooth(sp/3)));   // a foot can only go so fast, and it has to be set going and stopped again: a long step out of a stand takes its time
      const wu=clamp((u-d0)/(1-d0),0,1); f.bk=!st&&!f.nw&&(f.bk||f.w>.6)&&f.w-wu>(f.bk?.02:.18); const lc=(1-wu)*(1-d0)*T/(1+(jam?.7:CAD.hu)*clamp(G.hu,0,1)); let w=st?Math.min(1,f.w+Math.max(dt/f.md,f.w>.88?1:0)):f.bk?Math.max(wu,f.w-dt/BKT):Math.min(1,f.w+dt*Math.min(1/f.md,(1-f.w)/(lc+dt))); { const r=(w-f.w)/dt, M=dt/(f.md*SWN.wr); if(f.nw||f.wv===undefined||f.w>.88) f.wv=f.nw?Math.max(r,Math.min(1/f.md,1/((1-d0)*T))):r; else { f.wv=clamp(r,f.wv-M,f.wv+M); w=clamp(f.w+f.wv*dt,0,1); } } const left=st?(1-w)*.11:Math.max((1-w)*f.md,lc); f.w=w; f.left=left;   // lc: when the clock wants it down. What way is left it spreads evenly over that time, no faster than md allows: behind its clock it does not race until it has caught up and then stop short, ahead of it it does not stand still in the air
      let ax=W.x-vx, az=W.z-vz; const l=Math.hypot(ax,az), mx=(sp<2.5&&l>1?6:9)*left; if(l>mx&&l>0){ ax*=mx/l; az*=mx/l; } const lx=vx+ax, lz=vz+az, yv=clamp((p.yawV||0)*left*.6,-.6,.6), o=home(i,_gv,yaw+yv,G.psi);   // his speed and heading when it comes down
      let rx, rz, X0, Z0;
      if((p.state==='idle'||mvd)&&PUSH.h>0){   // Who pushes himself forward has his feet behind his weight, who stops has them in front of it, who cuts has them out on the other side: only so does he not fall over. How far: his height over the floor times the push over the pull of the earth
        // Replan by elapsed time. React immediately to a hard cut, without
        // doubling the number of forecasts per second on a 120 Hz screen.
        if(f.nw||!((f.sn-=dt)>1e-6)||Math.abs(W.x-f.wx)+Math.abs(W.z-f.wz)>1.8){
          const S=T*D, q=gaitSoon(p,G,W,left,S);
          f.wx=W.x; f.wz=W.z; f.sn=G.rv||mvd||G.br>.3||G.cu>.3||ws>sp+1?.032:.05; f.qx=px+q.x; f.qz=pz+q.z; const e=S*S/6-PUSH.h*h; let ux=q.ax*e, uz=q.az*e, a=ux*c-uz*s, b=ux*s+uz*c; f.cu=sp>.2?smooth((Math.abs(q.ax*vz-q.az*vx)/sp-3)/4)*smooth((sp-.8)/1.5):0; if(mvd) f.cu=Math.max(f.cu,smooth((Math.abs(q.ax*c-q.az*s)-3)/4)); const sd=i?-1:1, L=(a*sd>0?lerp(PUSH.out,PUSH.wide,f.cu):PUSH.inn)*h, F=PUSH.fw*h; a=L*Math.tanh(a/L); b=F*Math.tanh(b/F); f.ux=q.vx*S*.5+a*c+b*s; f.uz=q.vz*S*.5-a*s+b*c; f.sl=Math.hypot(a,b); f.pA=Math.hypot(q.ax,q.az); f.pX=f.pA>.1?q.ax/f.pA:0; f.pZ=f.pA>.1?q.az/f.pA:0; const Z=Math.max(S,PUSH.S); f.pT=(q.vx*f.pX+q.vz*f.pZ)*Z+.5*f.pA*Z*Z; }
        X0=f.qx; Z0=f.qz; rx=o.x+f.ux; rz=o.z+f.uz; const d=Math.min(f.pT-(mvd?PLT.R:PUSH.R)*h,.02*h)-(rx*f.pX+rz*f.pZ); if(d>0){ const k=d*smooth((f.pA-3)/3); rx+=f.pX*k; rz+=f.pZ*k; } }   // but no further behind him than that he can still stand on it when he has gone on over it
     
      else { f.sn=0; f.cu=0; X0=px+(vx+lx)*.5*left; Z0=pz+(vz+lz)*.5*left; rx=o.x+lx*T*D*.5; rz=o.z+lz*T*D*.5; if(sp>.8&&G.k!=='S'){ const b=clamp((sp-ws-.5)/2.5,0,1)*.11*h/sp; rx+=vx*b; rz+=vz*b; } }   // he pulls up: the foot comes down in front of him and stops him
      f.end=0; if(G.eo&&sp>.6){ const dx=vx/sp, dz=vz/sp, O=G.f[1-i], rem=((G.ex-X0)*dx+(G.ez-Z0)*dz)/h, a=(((O.st?O.x:O.tx)-G.ex)*dx+((O.st?O.z:O.tz)-G.ez)*dz)/h; if(rem<STP.far&&(O.st||O.w>w)){ const to=a>.02&&a<STP.end[1]?-STP.back:STP.front, al=(Math.max(0,rem)+to)*h, la=rz*dx-rx*dz; rx=al*dx-la*dz; rz=al*dz+la*dx; f.end=to>0?1:2; } }
      if(sg&&G.si===i){ if(sg.rn){ const k=STG.k*(sg.n?1:smooth(sg.w*1.6)); rx+=sg.x*k; rz+=sg.z*k; } else { if(sg.n) { rx+=sg.x; rz+=sg.z; } else { const k=smooth(sg.w*1.6); rx=lerp(rx,sg.x,k); rz=lerp(rz,sg.z,k); } f.end=3; } }
      if(mvd&&G.pi===i&&PLT.b[p.mv.type]){ const V=p.mv, b=Math.max(0,PLT.b[V.type]*h-Math.max(0,vx*V.fx+vz*V.fz)*PLT.bt); rx-=V.fx*b; rz-=V.fz*b; }   // between his legs: one foot in front of the other, or there is no gate for the ball
      if(mvd&&G.nr===p.mv&&G.ni===i&&sp>.5){ const a=(rx*vx+rz*vz)/sp-PLT.near*h; if(a>0){ rx-=vx/sp*a; rz-=vz/sp*a; } const V=p.mv, b=PLT.own*h-rx*V.lx-rz*V.lz; if(b>0){ rx+=V.lx*b; rz+=V.lz*b; } }
      if(mvd&&G.pi===i&&PLT.out[p.mv.type]){ const V=p.mv, d=PLT.out[V.type]*h+rx*V.lx+rz*V.lz; if(d>0){ rx-=V.lx*d; rz-=V.lz*d; } }   // wide enough to throw himself off it
      if(mvd&&(G.bt===p.mv||G.bq===p.mv)&&G.bi===i){ const V=p.mv, a=BTL.fw*h-rx*V.fx-rz*V.fz; rx+=V.fx*a; rz+=V.fz*a; }
      const r=Math.hypot(rx,rz), M=f.end?STP.Ms*h:Math.max((lerp(lerp(.17,.28,smooth(Math.max(sp-.5,0)/3)),STP.M,Math.max(kb,f.cu||0))+(G.k==='S'?XOV.r:0))*h,G.k==='F'?WALK*smooth((D-WLK.m[0])/WLK.m[1])*(.5*sp*T*D+WLK.m[2]*h):0); if(r>M){ rx*=M/r; rz*=M/r; } let X=X0+rx, Z=Z0+rz;
      if(mvd&&G.jb===p.mv&&G.ji===i){ const V=p.mv, sd=i?-1:1; X=X0+(V.fx*JAB.fw+sd*V.fz*JAB.sd)*h; Z=Z0+(V.fz*JAB.fw-sd*V.fx*JAB.sd)*h; }   // a jab: out at his man, further than any step he would take to get somewhere
      if(G.rv&&G.rv.i===i&&G.rv.on&&(vx*c-vz*s)*G.rv.sd>-.3){ f.cu=1; const sd=G.rv.sd, q=rvTurn(p,W,c*sd,-s*sd,Math.max(0,(vx*c-vz*s)*sd),left), a=Math.min(q.x+RVS.out*h,q.l+RVS.far*h)*sd, b=o.x*s+o.z*c; X=px+a*c+b*s; Z=pz-a*s+b*c; }
      // A defender's trailing foot closes the gap without reaching
      // across the pelvis. Fade out when the slide becomes a chase.
      if(G.m==='G'&&G.k==='S'&&!sg&&!jam&&p.state==='idle'){
        const sd=i?-1:1, side=sd*((X-X0)*c-(Z-Z0)*s);
        const keep=h*.105, w=smooth((Math.abs(vx*c-vz*s)-.4)/1.2)*(1-smooth((G.v-SLD.x[0])/SLD.x[1]));
        if(side<keep){ const d=(keep-side)*sd*w; X+=d*c; Z-=d*s; }
      }
      { const O=G.f[1-i], dx=X-O.x, dz=Z-O.z, l=Math.hypot(dx,dz), m=Math.max((G.k==='S'?.47+.055*sp:.44+.05*sp)*h,smooth((.58-D)/.12)*Math.hypot(vx+lx,vz+lz)*.5*T*.56)+(p.state==='idle'||mvd?PUSH.st*(f.sl||0)*smooth((.62-D)/.16):0); if(O.st&&l>m){ X=O.x+dx*m/l; Z=O.z+dz*m/l; } }   // no step so long that he sinks into a split; running, he flies from one foot to the other, and the steps are as long as his speed makes them
      { const o=flowReach(m,i,X-X0,Z-Z0,left,yaw,f.yaw,h); X-=o.x; Z-=o.z; }
      const w0=f.nw||f.dy===undefined; if(f.nw||f.qk===undefined) { f.qk=smooth((sp-SWN.qk[0])/SWN.qk[1])*G.A; f.ff=!mvd; } if(f.nw){ f.tx=X; f.tz=Z; f.tu=f.tv=0; f.nw=false; f.fk=1; } else { const cu=f.cu||0, ea=LGP.on&&st&&u>=D, n=f.bk||ea?(mvd?26:12):lerp(TGT,PUSH.tg,cu), e=Math.exp(-n*dt), k1=f.bk?1:ea?1-smooth((w-.90)/.10):1-smooth((w-lerp(.72,PUSH.fz,cu)+SWN.fz)/(lerp(.16,.13,cu)+SWN.fz*1.5)), k=Math.min(1,k1/(f.fk>.001?f.fk:1)), one=(t,v,X)=>{ const E=f[t]-X, j=f[v]+n*E; f[t]+=(X+e*(E+j*dt)-f[t])*k; f[v]=e*(f[v]-n*j*dt)*k; }; one('tx','tu',X); one('tz','tv',Z); f.fk=k1; }   // he changes his mind about where it will come down: the foot swings over there, it does not jump. ea: it is called down before its time, so it cannot go as far as it was meant to
      f.rx=f.tx-px-(vx+lx)*.5*left; f.rz=f.tz-pz-(vz+lz)*.5*left; { const l=Math.hypot(f.rx,f.rz), n=.34*h; if(l>n){ f.rx*=n/l; f.rz*=n/l; } }   // where it will be, seen from the hips, when it comes down
      const e=clamp((w-.03)/.94,0,1), q=lerp(   // it is up before it goes forward, and stands still over its place before it comes down
        e*e*e*(e*(e*6-15)+10)*.4+e*e*(3-2*e)*.6,gaitSwing(G,i,w,G.v*HLm),f.qk), fs=1-smooth(G.w.SL+G.w.SR), ot=fs*(i?-1:1)*.040*h*run*Math.sin(Math.PI*w)**2; if(f.bk&&q<.985){ f.lx=(f.x+vx*dt*.7-ot*c-f.tx*q)/(1-q); f.lz=(f.z+vz*dt*.7+ot*s-f.tz*q)/(1-q); }   // the clock skipped back while this foot was nearly down: it comes up again where it is and has its way once more
      f.x=f.lx+(f.tx-f.lx)*q+ot*c; f.z=f.lz+(f.tz-f.lz)*q-ot*s; { let d=angDiff(f.lyaw,yaw+G.psi*.9*G.A+(i?-1:1)*lerp(.13,.05,run)); if(w0) f.dy=d; else f.dy=d+=2*Math.PI*Math.round((f.dy-d)/(2*Math.PI)); f.yaw=f.lyaw+d*q; }   // when he turns right round, his foot turns the way the body does
      { const O=G.f[1-i], ex=f.tx-f.lx, ez=f.tz-f.lz, l=Math.hypot(ex,ez); if(l>SWN.l[0]*h){ const ux=ex/l, uz=ez/l, ow=smooth((O.w-SWN.ow[0])/SWN.ow[1]), ox=(O.st?O.x:lerp(O.lx,O.tx,ow))-f.lx, oz=(O.st?O.z:lerp(O.lz,O.tz,ow))-f.lz, r=(ox*ux+oz*uz)/l, side=(i?-1:1)*(c*uz+s*ux), b=ox*uz-oz*ux; if(w0||!f.pn) f.pn=Math.abs(side)>.5?Math.sign(side):b>0?-1:1;
          if(r>.05&&r<.95){ const ra=clamp(r,SWN.ra,1-SWN.ra), k=smooth((l/h-SWN.l[0])/SWN.l[1])*clamp(.052*h+b*f.pn-fs*.040*h*run*Math.sin(Math.PI*r)**2,0,.11*h)*smooth((r-.05)/.12)*smooth((.95-r)/.12)*smooth(q<ra?q/ra:(1-q)/(1-ra))*f.pn; f.x+=uz*k; f.z-=ux*k; } } }   // past the other foot, not through it: in one arc from the floor to the floor. Pushed aside only while the two were close, it was thrown out and back again by the width of a hand within a picture or two
      if(st&&w>=1&&LGP.on&&!put&&m.lc&&m.lc[i].n&&m.lc[i].ey>LGP.low*h&&(f.lw=(f.lw||0)+dt)<LGP.wt){ f.left=.02; } else if(st&&w>=1){ f.lw=0; f.st=true; f.ov=f.lt=false; f.le=u>=D; if(G.pi===i) G.pi=-1; if(G.ni===i) G.ni=-1; if(G.ji===i&&mvd&&G.jb===p.mv){ G.ji=-1; G.jl=p.mv; G.jx=i; if(m.la) m.la.u+=JAB.hit; } if(mvd&&G.jl===p.mv&&G.jh!==p.mv&&sp<JAB.hv){ const V=p.mv, O=G.f[1-i]; if(O.st&&Math.abs((f.x-O.x)*V.fx+(f.z-O.z)*V.fz)<JAB.far*h){ G.jh=V; G.jf=G.jx; G.jt=0; G.hold=Math.max(0,V.dur-V.t); } }   // he stands on his jab; out of a run the foot he left behind comes up first
        const F=m.feet[i]; F.lx=f.x; F.lz=f.z; touchFoot(p,F); f.sx=F.lx-f.x; f.sz=F.lz-f.z; f.x=F.lx; f.z=F.lz; if(p===game.user&&sp>1.2) sStep(Math.min(1,sp/6),{x:f.x,y:0,z:f.z}); G.land=1;
        if(sg&&G.si===i){ sg.n++; if(m.la) m.la.u+=(sg.n>1?.6:1.2)*sg.w; const e=((vx-(sg.rn?W.x:0))*sg.x+(vz-(sg.rn?W.z:0))*sg.z)/(Math.hypot(sg.x,sg.z)||1); if(sg.w>.6&&sg.n===1&&e>.35){ const k=.4*Math.min(1,e/1.2); G.si=1-i; sg.x*=k; sg.z*=k; if(!sg.rn) G.go=.5*G.si+D+.002; } else sg.dn=true; } }   // he comes down on it with all his weight: the knee gives. Pushed hard, he needs a second, smaller step
    } else { const a=angDiff(yaw,f.yaw); if(Math.abs(a)>.95) f.yaw=yaw+Math.sign(a)*.95; }   // on the ball of the foot, when the body has turned far past it
  }
  // Clear the other shoe during a defensive shuffle. Only steer the
  // free leg. Leave the actual planted foot and the planned landing alone.
  if(G.m==='G'&&G.mv&&!sg&&!jam&&p.state==='idle'){
    const a=G.f[0], b=G.f[1], gap=((a.x-b.x)*c-(a.z-b.z)*s)/h;
    if(gap<.26&&(!a.st||!b.st)){
      const wa=a.st?0:smooth(a.w/.25)*smooth((1-a.w)/.22);
      const wb=b.st?0:smooth(b.w/.25)*smooth((1-b.w)/.22);
      const v=smooth(G.w.SL+G.w.SR)*(1-smooth((G.v-SLD.x[0])/SLD.x[1]));
      const q=.10-gap, push=.5*(q+Math.sqrt(q*q+.009));
      const d=h*v*.18*Math.tanh(push/.18)*smooth((.26-gap)/.15)/Math.max(1,wa+wb);
      a.x+=wa*d*c; a.z-=wa*d*s; b.x-=wb*d*c; b.z+=wb*d*s;
    }
  }
  if(LGP.on){ const Dp=G.Dd??D, E=Math.exp(-LGP.w*dt), to=x=>x-Math.round(x); for(let i=0;i<2;i++){ const f=G.f[i], u=((G.ph-.5*i)%1+1)%1; if(u<D) f.le=false; let q=Dp+f.w*(1-Dp); if(f.st){ q=f.ov?Dp*lerp(.6,clamp((((px-f.x)*vx+(pz-f.z)*vz)/(sp||1)+LGP.a*h)/(gaitBack(m,i,h)+LGP.a*h),.35,1),smooth((sp-.8)/1.2)):u<D?u*Dp/D:f.le?1:Dp; }
      const s=to(q-(f.lq??q)); f.lq=q; const e=to((f.le1||0)-s+clamp(s,0,LGP.jr*dt/T)), j=((f.lv||0)+LGP.w*e)*dt; f.le1=E*(e+j); f.lv=E*((f.lv||0)-LGP.w*j); f.lp=to(q+f.le1-G.ph+(G.dl||0)+.5*i); } }   // lq: which moment of a stride his foot is in; le1: how far the leg still is from there, when that has jumped; lp: by how much the leg is ahead of the clock of the body; le: he came down before his time
  if(G.mv&&!sg&&G.f[0].st&&G.f[1].st){ let ok=G.fix&&ws<.3&&sp<.45||mvd&&G.jh===p.mv; if(!ok&&G.eo&&sp<3.4){ const dx=vx/sp, dz=vz/sp, a=G.f.map(f=>((f.x-G.ex)*dx+(f.z-G.ez)*dz)/h), lo=Math.min(a[0],a[1]), hi=Math.max(a[0],a[1]); ok=lo>-STP.end[0]&&hi<STP.end[1]&&lo<.10&&hi>.02; } if(!ok&&!(ws>.25)&&sp<1.6&&p.state==='idle'){ const x=G.wdx, z=G.wdz; G.wdx=G.wdz=0; const q=gaitSoon(p,G,W,.55,.05), X=px+q.x, Z=pz+q.z; G.wdx=x; G.wdz=z; ok=Math.max(err(0,X,Z),err(1,X,Z))<(sp<.55?.13:.085); }   // with both feet on the floor, and so that he will come to rest between them, he lets himself run out: no more little steps
    if(ok){ G.mv=false; G.fix=false; G.t=0; G.stp=sp>.3; } else if(G.fix) G.fix=false; }
  if(G.fix&&G.mv&&(sp>.9||ws>.6&&sp>.5)) G.fix=false;   // he was only setting his feet right and runs off: from now on these are the steps of a run. (Running, he never has both feet on the floor at once: waiting for that he ran on with the upper body of whatever dribble was playing)
  const go=G.mv&&!G.fix?smooth((Math.max(G.v,Math.min(1,ws/HLm*.5))-.1)/.8):0; motFollow(G,'A',go,go>G.A?13:9,dt); G.A=clamp(G.A,0,1);
}
// the place, the height and the direction of one foot for the picture; F is the old memory of that foot, kept up so that a shot or a jump can carry on from here
const SIDE=.75, CLEAR=.045, HMR=9, BKT=.16, SHIN=1.5, UPH=.012, TWS=1.0, GLN=.6;
const MIX=.2;   // and how much of that while he goes over from one kind of step to another: the two captured feet are far apart then
const REACH=[.075,.115];   // how much further than its landing place a foot reaches out ahead of the hips (jog, sprint), as in the captured runs
const FREE=.6, FRW=26, FRN=[.10,.18];   // how much of the middle of a swing is the captured one; FRN (body heights): up to how far apart the two are it counts in full, and what it can come to at the most: a foot that was set down far in front to brake went back half a metre in three pictures, because the captured foot is behind the hips just then
const LOWR={f:.24,s:.38,b:.38,hs:.62,hb:.70,cu:.24,cd:.32,ch:.75,e:.84}, LIFT=.24;   // over which part of the step the foot comes up to the height the captured man has it, and gives it up again
// Before it leaves the floor the foot behind him rolls over the ball on to the tip of the toes. The captured men have the ball of the foot four or five centimetres up when they let go, and the knee has been giving for a tenth of a stride:
// a foot that lay there flat until the last moment and then had to be off at once was torn from the floor, and the knee with it.
function gaitTip(p,m,f,F,i,h,dt){   // 0..1: how far the height of the foot is that of the captured one already
  const G=m.ga, rn=G&&G.on&&f===G.f[i]?gaitRuns(m):0; if(!(rn>0)||!p.gr){ F.tp=0; return 0; } const u=((G.ph-.5*i)%1+1)%1/G.D; let t=rn;
  if(f.st){ if(u<.5){ F.tp=0; return 0; } const R=p.gr, sp=Math.hypot(R.vx,R.vz)||1, b=(((p.rx??p.x)-f.x)*R.vx+((p.rz??p.z)-f.z)*R.vz)/sp/h; t*=smooth((u-WLK.tip[0])/(1-WLK.tip[0]))*smooth((b-.06)/.10); if(LGP.on&&f.ov) t*=smooth((b-gaitBack(m,i,h)/h+.08)/.07); }   // a foot that stays behind on purpose stands on its ball until the leg is nearly straight
 
  if(F.tp===undefined) F.tp=0; F.tp+=clamp(t-F.tp,-dt/.08,dt/WLK.tip[1]); return F.tp; }
const toeUp=(y,h)=>{ const M=WLK.tip[2]*h, a=WLK.tip[3]*M; y=Math.max(0,y); return y<=a?y:a+(M-a)*(1-Math.exp(-(y-a)/(M-a))); };
function gaitToe(L,F,y,h){   // the ball of the foot comes up to y (toeUp: no higher than toes are long): the toes bend, their tip stays on the floor
  const a=Math.asin(Math.min(.95,y/(TOES.tip*1.35*h)))*smooth(F.fl||0); if(a>.004) L.qt.premultiply(_gq.setFromAxisAngle(_gx.set(1,0,0).applyQuaternion(L.q),a)); return y; }
const gaitOver=(a,b,k)=>{ const d=(a-b)/k; return !(k>1e-4)||d>12||d<-12?Math.max(a,b):b+k*Math.log(1+Math.exp(d)); };   // the higher of two heights; where one takes over from the other it goes over smoothly, within some k. A foot on its way down that met the lowest height it may have there stopped dead
// The free leg of a lay-up or a dunk: the knee is driven up bent, as the captured man drives it. Sent by a plan of its own to where the foot is at the take-off, and as fast as it was going, the foot was half a metre in front of the knee: a kick, with a straight leg.
const KNE={on:true,end:.86,lo:.03,in:[.45,.40]};   // in: from which part of the swing on the shin hangs under the raised knee, over how much of it; end: from which part of the swing on the foot is exactly where the capture has it; until then what it was away from there fades out; lo: how high above the floor it passes at least
function gaitFoot(p,m,i,L,F,rt,dy,kd,h){
  const f=gaitFeet(m)[i], A=m.ga&&m.ga.on?m.ga.A:0, k=kd>0?1/kd:0; let X=f.x, Z=f.z;
  { let ox=0, oz=0; if(!f.st&&m.ga&&m.ga.on&&A>.3){ const q=FREE*A*(1-.45*(m.ga.w.SL+m.ga.w.SR))*lerp(MIX,1,smooth((Math.max(m.ga.w.F,m.ga.w.B,m.ga.w.SL,m.ga.w.SR)-.5)/.5))*smooth(m.ga.v/1.7)*(smooth((f.w-.10)/.38)*smooth((.90-f.w)/.40)), dx=F.px-X, dz=F.pz-Z, d=Math.hypot(dx,dz)/h, r=FRN[1]-FRN[0], u=d>FRN[0]?(FRN[0]+r*(1-Math.exp((FRN[0]-d)/r)))/d*q:q; ox=dx*u; oz=dz*u; } if(f.st||F.fx===undefined){ F.fx=F.fz=0; if(F.fv) F.fv.fx=F.fv.fz=0; } else { const k=1-smooth((f.w-.80)/.18); motFollow(F,'fx',ox,FRW,kd); motFollow(F,'fz',oz,FRW,kd); X+=F.fx*k; Z+=F.fz*k; } }   // half way he swings it as the captured man did: thigh and shin stay in time
  let up1=null; if(f.up&&!f.st&&KNE.on&&f.D>0){ const N=f.kn||(f.kn={}); if(N.s!==f.s){ N.s=f.s; N.x=F.ox-F.px+F.cx*kd; N.y=(F.oy??rt)-L.to.y+F.cy*kd; N.z=F.oz-F.pz+F.cz*kd; N.u=(F.vx||0)-F.cx; N.v=(F.wy||0)-F.cy; N.w=(F.vz||0)-F.cz; }
    const T=f.D*KNE.end, u=clamp(f.tn/T,0,1), q=1-u*u*(3-2*u), g=T*u*(1-u)*(1-u); X=F.px+N.x*q+N.u*g; Z=F.pz+N.z*q+N.w*g; up1=Math.max(rt+KNE.lo*h*Math.sin(Math.PI*Math.min(1,f.w)),L.to.y+N.y*q+N.v*g); }
  if(!f.st&&m.ga&&m.ga.on&&A>.3&&f.rx!==undefined&&p.gr){ const R=p.gr, sp=Math.hypot(R.vx,R.vz), q=smooth((sp-1.2)/1.4)*A*smooth((f.w-.10)/.34); if(q>.01){ const dx=R.vx/sp, dz=R.vz/sp, a=(X-(p.rx??p.x)-f.rx)*dx+(Z-(p.rz??p.z)-f.rz)*dz, M=lerp(REACH[0],REACH[1],smooth((sp-2)/4))*h, c=.25*M; if(a>c){ const d=(a-c-(M-c)*(1-Math.exp(-(a-c)/(M-c))))*q; X-=d*dx; Z-=d*dz; } } }   // over its landing place it would hang in the air, the leg stretched out in front of him, until the body has caught up. (Not while the foot is only leaving the floor: who suddenly wants to go much faster sets it down behind him, and it would jump back there)
  F.vx=F.ox!==undefined?clamp((X-F.ox)*k,-14,14):0; F.vz=F.oz!==undefined?clamp((Z-F.oz)*k,-14,14):0; F.ox=X; F.oz=Z; F.lock=f.st; F.yaw=f.yaw; F.lx=X; F.lz=Z; F.ex=F.ez=F.ux=F.uz=0; F.k=1; F.up=0; F.ah=0; F.cool=false;
  const rs=gaitRuns(m)*smooth(((m.ga?m.ga.v:0)-2.2)/2.6), cp=lerp(.26,PSH.kick,rs)*h, c0=PSH.free*gaitRuns(m)*smooth(((m.ga?m.ga.v:0)-PSH.walk[0])/PSH.walk[1])*h, y1=Math.max(0,L.to.y+dy-rt), up=y1<=c0?y1:c0+(cp-c0)*(1-Math.exp(-(y1-c0)/(cp-c0))), tp=gaitTip(p,m,f,F,i,h,kd); F.cl=0; if(f.st){ const y=tp>.002?gaitToe(L,F,toeUp(up*tp,h),h):0; f.hr=y; f.hf=0; if(y>.002){ const T=TOES.tip*1.35*h, a=f.hf=T-Math.sqrt(Math.max(0,T*T-y*y)); F.ox+=Math.sin(f.yaw)*a; F.oz+=Math.cos(f.yaw)*a; } return rt+y; } const W=m.ga&&m.ga.on&&!f.up?m.ga.w:null, sd=W?W.SL+W.SR:0, bk=W?W.B:0, sb=Math.min(1,sd+bk), w=f.w, go=p.gr&&m.ga&&m.ga.on?smooth((Math.hypot(p.gr.vx,p.gr.vz)-.9)/.8)*A:0; F.cl=f.hi>0&&f.hi<.1?0:CLEAR*h*smooth(Math.hypot(f.tx-f.lx,f.tz-f.lz)/(.45*h))*smooth(w/lerp(lerp(.26,.18,go),LOWR.cu,sb))*smooth((1-w)/lerp(lerp(.24,.15,go),LOWR.cd,sb))*lerp(1,LOWR.ch,sb)*(f.sh||1)*(1-lerp(WLK.cl[2],WLK.cl[3],smooth((m.ga?m.ga.v:0)/1.2-2))*gaitRuns(m)*smooth((w-WLK.cl[0])/WLK.cl[1])); const ds=lerp(lerp(lerp(.32,LOWR.f,go),LOWR.s,sd),LOWR.b,bk), hs=lerp(lerp(1,LOWR.hs,sd),LOWR.hb,bk), e=hs*(f.up?1:f.sh||1)*(f.up?smooth(w/.85):smooth(w/lerp(lerp(.24,LIFT,go),PSH.lift,rs))*(f.hi>0&&f.hi<.1?1-smooth((w-.25)/.75):smooth((1-w)/ds)));   // go: a foot that is dragged along at once and arrives just in time is off the floor sooner, and comes down late and steeply
  if(F.fl>.02&&f.h0>.002) gaitToe(L,F,f.h0*(1-w)*(1-w)*(1+2*w),h); if(up1!==null) return up1; const lt=m.ga&&m.ga.on&&!f.up&&f.left>=0?f.left:1, dn=LGP.dn[0]*h+lt*(LGP.dn[1]+LGP.dn[2]*lt)*clamp(lt/(1.001-w)/LGP.dn[3],1,LGP.dn[4]), t=smooth(w/lerp(.30,lerp(WLK.tip[4],WLK.tip[5],rs),gaitRuns(m))), sf=.012*h*smooth(w/.2)*smooth((1-w)/.25), y0=up*lerp(e,f.up?e:lerp(1,hs*(f.sh||1),t)*(f.hi>0&&f.hi<.1?1-smooth((w-.25)/.75):smooth((1-w)/ds)),tp), lo=Math.max((f.hi>0&&f.hi<.1?f.hi:A<.6?.030:.022)*h*Math.sin(Math.PI*w)**2,(m.ga&&m.ga.on?.016*clamp(m.ga.v/3.5,.3,1):.016)*h*smooth(Math.min(1,w/.13,(1-w)/.13)),F.cl,(f.h0||0)*(1-w)*(1-w)*(1+2*w),(f.h1||0)*(1-w)*(1-w)*(1+2*w)); return rt+gaitOver(-gaitOver(-(f.up?y0:lerp(toeUp(y0,h),y0,t)),-dn,sf),lo,sf);   // the longer the step, the clearer the foot comes off the floor: nobody skates. In the moment it leaves the floor it is as high as it was on the tip of the toes: set free all at once it jumped up by the width of a hand
}
// ---------- a foot has weight ----------
// Steps begin and end, plans change, one way of moving goes over into another: what the foot is asked to do may turn round from one picture to the next. No leg can do that. The foot is drawn with no more
// force than a real leg has (captured men: 99 of 100 pictures below 100 m/s2); what it falls behind by then it makes up smoothly. While nothing is asked too hard, it is exactly where it should be.
const LGFF={t:.024,k:.016,e:.86};   // t: a foot in the air takes over a sudden change in the plan's speed over this time (s), not from one picture to the next: about to land it follows at once again. k: the same for the knee, until e of the step is over
const LEG={a:125,v:4,w:28,af:160,wf:60,n:.35,M:.30,m:.09,on:.15,s:1.8,lo:.75,t:.050,q:[.19,.23]};   // the most it is sped up or braked, and how eagerly it catches up: in the air, and on the floor; M, n, m: how far behind its place it may be on the way (kept shorter it was torn along the moment it got there: the hardest jerks of all came from that), about to land (near) it may be moved harder, and lands no further than m from its place: a foot that slides over the floor is worse than one that hurries; on: how long after landing it stops catching up as if in the air (s); s: into a shot or a lay-up there is little time to lose, he throws his legs that much harder; lo: how low over the floor the quickest little step may be, as a share of a whole one; t: seconds squared a metre of step needs at the least (the leg speeds the foot up and brakes it again with no more than a), q: but never longer than that, standing and running
const gaitEase=(m,i)=>{ const f=m.ga&&m.ga.on?m.ga.f[i]:null; return f&&!f.st&&f.w<.16?1-PSH.soft*gaitRuns(m)*(1-smooth((f.w-.06)/.10)):1; };   // the foot that has pushed leaves the floor in a sweep, it is not torn off it
function gaitCalm(m,i,L,off,h,rt,on,near,put,dt,px,py,pz,c,s){
  const K=(m.lc||(m.lc=[{},{}]))[i], q=L.an, x=px+q.x*c+q.z*s, y=py+q.y, z=pz-q.x*s+q.z*c; if(!(dt>0)) { if(K.n) { const a=x+K.ex-px, b=z+K.ez-pz; q.set(a*c-b*s,q.y+K.ey,a*s+b*c); } return; }
  if(!K.n||put||Math.hypot(x-K.tx,y-K.ty,z-K.tz)>.55){ const o=K.n&&!put&&Math.hypot(x-K.tx,y-K.ty,z-K.tz)<=.9; K.n=1; if(!o) K.ex=K.ey=K.ez=0; else { K.ex=K.tx+K.ex-x; K.ey=K.ty+K.ey-y; K.ez=K.tz+K.ez-z; } K.tx=x; K.ty=y; K.tz=z; K.vx=K.vy=K.vz=K.ux=K.uy=K.uz=0; if(!o) return; }
  const tx=(x-K.tx)/dt, ty=(y-K.ty)/dt, tz=(z-K.tz)/dt;   // K.t, K.u, K.v, K.e: where it was to be and how fast that went, how fast it was drawn, how far from there it is drawn.
  if(K.o===undefined) K.o=on?1:0; K.o=clamp(K.o+(on?dt/LEG.on:-dt/.03),0,1); const w=lerp(LEG.w+10*near,LEG.wf,K.o), A=lerp(LEG.a+LEG.v*clamp(Math.hypot(tx,tz)-6,0,6),LEG.af,K.o)*(m.ga&&m.ga.on?1:LEG.s)*dt*(1+LEG.n*near*(1-K.o)*Math.min(1,Math.hypot(K.ex,K.ey,K.ez)/(.05*h)))*gaitEase(m,i), E=Math.exp(-w*dt), g=(e,v,t,o)=>{ const j=(v-o+w*e)*dt; return (E*(e+j)-e)/dt+t; };
  const ff=on?0:(1-near)*Math.exp(-dt/LGFF.t); let ax=g(K.ex,K.vx,tx,K.ux)-K.vx-(tx-K.ux)*ff, ay=g(K.ey,K.vy,ty,K.uy)-K.vy-(ty-K.uy)*ff, az=g(K.ez,K.vz,tz,K.uz)-K.vz-(tz-K.uz)*ff; K.ux=tx; K.uy=ty; K.uz=tz; const l=Math.hypot(ax,ay,az); if(l>A&&!K.f){ ax*=A/l; ay*=A/l; az*=A/l; } K.f=0;
  // PSH.grip: the shoe grips, what way is left in the foot when it comes down is gone at once, but no harder than PSH.stop (m/s2)
  const X=K.tx+K.ex, Y=K.ty+K.ey, Z=K.tz+K.ez; if(on&&K.o<1&&PSH.grip>0&&m.ga&&m.ga.on&&m.ga.f[i].st){ const e=1-Math.exp(-dt*PSH.grip), gx=ax+(tx-K.vx-ax)*e, gz=az+(tz-K.vz-az)*e, q=Math.hypot(gx,gz), M=Math.max(PSH.stop*dt,Math.min(l,A)), k=q>M?M/q:1; ax=gx*k; az=gz*k; } K.vx+=ax; K.vy+=ay; K.vz+=az; K.ex=X+K.vx*dt-x; K.ey=Y+K.vy*dt-y; K.ez=Z+K.vz*dt-z;
  const n=Math.hypot(K.ex,K.ez), M=lerp(LEG.M,LEG.m,Math.max(near,K.o))*h; if(n>M){ K.ex*=M/n; K.ez*=M/n; } const g0=m.ga&&m.ga.on?m.ga.f[i]:null, lo=Math.min(0,Math.max(rt-_gv.copy(off).multiplyScalar(h).applyQuaternion(L.q).y,HEEL*h*(g0&&!g0.st?Math.sin(Math.PI*g0.w):0)-_gv.set(0,off.y*h-rt,-.026*h).applyQuaternion(L.q).y)-y); K.ey=clamp(K.ey,lo,.12*h);   // not through the floor, neither with the ball of the foot nor with the heel
  K.vx=(x+K.ex-X)/dt; K.vy=(y+K.ey-Y)/dt; K.vz=(z+K.ez-Z)/dt; K.tx=x; K.ty=y; K.tz=z; const a=x+K.ex-px, b=z+K.ez-pz;  q.set(a*c-b*s,y+K.ey-py,a*s+b*c);
  if(on&&K.o<1&&m.ga&&m.ga.on&&m.ga.f[i].st){ const f=m.ga.f[i], F=m.feet[i]; f.x+=K.ex; f.z+=K.ez; F.lx+=K.ex; F.lz+=K.ez; F.ox+=K.ex; F.oz+=K.ez; K.tx+=K.ex; K.tz+=K.ez; K.ex=K.ez=0; }   // a foot that comes down a little beside its place stays there: the plan goes to the foot, the foot is not dragged over the floor to the plan
}
const TUCK=[1.45,1.15,.30,.75,1.28,.98];   // hip to ankle, in lengths of the shin or thigh: where the leg begins to resist, and what it never goes below (a knee bent by about 113 degrees); how much higher the foot may be for every metre it is away from under the hip, and from which share of that height on it is held back; the first two again at a sprint, where the heel is kicked up to the seat
function gaitTuck(L,H,L1,L2,y0,r=0){   // running, he does not fold the leg flat against his thigh: it would have to be flung open again in a tenth of a second. y0: how high the ankle is with the foot on the floor; r: how much he sprints (0..1)
  const l=(L1+L2)/2, D1=lerp(TUCK[0],TUCK[4],r)*l, D0=lerp(TUCK[1],TUCK[5],r)*l, d=_gv.subVectors(L.an,H); { const C=Math.max(.04*l,H.y-y0-D0+TUCK[2]*Math.hypot(d.x,d.z)), x=(L.an.y-y0)/C, q=1-TUCK[3]; if(x>TUCK[3]){ L.an.y=y0+C*(TUCK[3]+q*(1-Math.exp(-(x-TUCK[3])/q))); d.y=L.an.y-H.y; } }   // the lower the hips, the lower the heel comes through under them, as in the first steps of a sprint: lifted as high as by a man who runs upright it met the hip, and was thrown round it half a metre in one picture
  const a=d.length(); if(a>=D1||a<1e-3) return; L.an.copy(H).addScaledVector(d,(D0+(D1-D0)*Math.exp((a-D1)/(D1-D0)))/a);
}
// The same for the knee. In the air the shin gives way a little to it; a foot on the floor stays where it is, and the knee only turns about the line from the hip to the ankle.
const KNEE={a:125,w:28,f:.04,m:.09,l:1,u:.6,g:.012,gv:2.6,far:[.30,9]};   // f: over which last part of the step the shin gives way less and less; l, u: how much it does so in the push-off, and from which part of the time on the floor on; far: a knee that is asked to be further from where it was asked before than this (m, and m for every second since) has not moved, it was put somewhere else
function gaitLate(m,i){ const G=m.ga; if(!G||!G.on||!G.mv||!G.f[i].st) return 0; const u=((G.ph-.5*i)%1+1)%1; return smooth((u/G.D-KNEE.u)/(.96-KNEE.u))*smooth((G.v-1.8)/1.4)*G.A; }   // running, the foot that pushes off is about to leave the floor: 0..1
function gaitKnee(m,i,S,L,k,L1,L2,w,put,dt,px,py,pz,c,s){   // S: the hip, k: where knee and ankle would be, w: 0..1 how far he is through the step (1: he lands)
  const K=m.lc[i], N=K.k||(K.k={}), B=k.B, x=px+B.x*c+B.z*s, y=py+B.y, z=pz-B.x*s+B.z*c, bx=px-(N.px??px), by=py-(N.py??py), bz=pz-(N.pz??pz); N.px=px; N.py=py; N.pz=pz; if(!N.n||put||K.n!==1||Math.hypot(x-N.tx-bx,y-N.ty-by,z-N.tz-bz)>KNEE.far[0]+KNEE.far[1]*dt||!(dt>0)){ if(dt>0){ N.n=1; N.x=x; N.y=y; N.z=z; N.tx=x; N.ty=y; N.tz=z; N.vx=N.vy=N.vz=N.ux=N.uy=N.uz=0; } return k; }   // set anew only when the place it follows has jumped, seen from his body and for the time that has passed. (Measured over the floor and against where it was drawn, at a sprint half a metre was a picture of plain running with the knee a hand behind: it was thrown onto its place in mid-stride)
  const W=KNEE.w, A=KNEE.a*(m.ga&&m.ga.on?1:LEG.s)*dt, E=Math.exp(-W*dt), g=(X,t,t0,v,o)=>{ const e=X-t0, j=(v-o+W*e)*dt; return (E*(e+j)-e)/dt+(t-t0)/dt-v; }; const fk=Math.exp(-dt/LGFF.k)*(1-smooth((w-LGFF.e)/.1)), u1=(x-N.tx)/dt, u2=(y-N.ty)/dt, u3=(z-N.tz)/dt; let ax=g(N.x,x,N.tx,N.vx,N.ux)-(u1-N.ux)*fk, ay=g(N.y,y,N.ty,N.vy,N.uy)-(u2-N.uy)*fk, az=g(N.z,z,N.tz,N.vz,N.uz)-(u3-N.uz)*fk; N.ux=u1; N.uy=u2; N.uz=u3; const l=Math.hypot(ax,ay,az); if(l>A){ ax*=A/l; ay*=A/l; az*=A/l; }
  let X=N.x+(N.vx+ax)*dt, Y=N.y+(N.vy+ay)*dt, Z=N.z+(N.vz+az)*dt; { const e=Math.hypot(X-x,Y-y,Z-z), M=KNEE.m*(L1+L2)*2; if(e>M){ X=x+(X-x)*M/e; Y=y+(Y-y)*M/e; Z=z+(Z-z)*M/e; } } const q=_gv.set((X-px)*c-(Z-pz)*s-S.x,Y-py-S.y,(X-px)*s+(Z-pz)*c-S.z), n=q.length(); N.tx=x; N.ty=y; N.tz=z; let r=k;
  if(n>.3*L1&&Math.hypot(X-x,Y-y,Z-z)>1e-4){ const f=Math.max((1-K.o)*smooth((1-w)/KNEE.f),KNEE.l*gaitLate(m,i)), d=_gx.subVectors(L.an,S), a=d.length(), u=d.dot(q)/a; d.multiplyScalar(1/a); const e=_gi.copy(L.pole).addScaledVector(d,-L.pole.dot(d)); if(e.length()>1e-3){ e.normalize(); q.addScaledVector(d,-u); const b=e.dot(q), B2=Math.max(b,.03*L1); q.addScaledVector(e,-b); const l=q.length(), x=.6*B2; if(l>x) q.multiplyScalar(x/l); q.addScaledVector(e,B2).addScaledVector(d,u); }   // it swings on, but never through: the knee stays on the front of the leg
    r=ik(S,L.an,L1,L2,q);   // the knee turned about the line from hip to ankle
    if(f>.002){ q.multiplyScalar(L1/n); const R=r, gv=f=>{ const b=_gi.set(R.B.x-S.x,R.B.y-S.y,R.B.z-S.z).lerp(q,f); b.multiplyScalar(L1/(b.length()||1)).add(S); const e=_gx.subVectors(L.an,b); e.multiplyScalar(L2/(e.length()||1)).add(b); r={B:{x:b.x,y:b.y,z:b.z},C:{x:e.x,y:e.y,z:e.z}}; return e.distanceTo(L.an); };
      const D=gv(f), g=w>0&&m.ga&&m.ga.on?m.ga.f[i]:null, M=g?KNEE.g*(L1+L2)*2+KNEE.gv*(1-w)*(g.md||.2):9; if(D>M) gv(f*M/D); } }   // the nearer the floor, the less the shin may be away from its place: let go of only in the last picture, the foot dropped by the width of a hand
  { const P=r.B, a=px+P.x*c+P.z*s, b=py+P.y, d=pz-P.x*s+P.z*c; N.vx=(a-N.x)/dt; N.vy=(b-N.y)/dt; N.vz=(d-N.z)/dt; N.x=a; N.y=b; N.z=d; } return r;
}
// The foot turns about its ankle like something that has a weight, too: no more turning force than an ankle has; near the floor it hurries to be right, and on the floor it is.
const ANK={a:450,w:30,m:.5}, _gkD=new THREE.Quaternion(), _gkE=new THREE.Vector3(), _gkU=new THREE.Vector3();
function gaitAnkle(m,i,w,Q,put,dt){   // w: how far he is through the step, 0..1; undefined: the foot is on the floor or he is in the air
  const th=i?18:14, T=Q[th+2], K=(m.gank||(m.gank=[0,1].map(()=>({n:0,q:new THREE.Quaternion(),p:new THREE.Quaternion(),v:new THREE.Vector3(),u:new THREE.Vector3()}))))[i]; if(!(dt>0)){ if(K.n){ _gkD.copy(T); T.copy(K.q); Q[th+3].premultiply(_gkD.invert()).premultiply(T); } return; }
  const near=w===undefined?1:smooth((w-.6)/.35); if(!K.n||put||dt>.12||K.p.angleTo(T)>1.6){ K.n=1; K.q.copy(T); K.p.copy(T); K.v.set(0,0,0); K.u.set(0,0,0); return; }
  rotLog(_gkD.copy(K.q).multiply(_gq.copy(K.p).invert()),_gkE); rotLog(_gkD.copy(T).multiply(_gq.copy(K.p).invert()),_gkU).multiplyScalar(1/dt);
  const W=ANK.w*(1+near), A=ANK.a*dt*(w===undefined?5:1+near), E=Math.exp(-W*dt); let l=0; const g=['x','y','z'].map(k=>{ const e=_gkE[k], j=(K.v[k]-K.u[k]+W*e)*dt, a=(E*(e+j)-e)/dt+_gkU[k]-K.v[k]; l+=a*a; return a; }); l=Math.sqrt(l); const f=l>A?A/l:1; K.v.x+=g[0]*f; K.v.y+=g[1]*f; K.v.z+=g[2]*f; K.u.copy(_gkU);
  K.q.premultiply(rotExp(K.v.x*dt,K.v.y*dt,K.v.z*dt,_gq)).normalize(); const M=lerp(ANK.m,.12,near), a=K.q.angleTo(T); if(a>M){ _gkD.copy(T).slerp(K.q,M/a); K.q.copy(_gkD); }
  K.p.copy(T); _gkD.copy(T).invert(); T.copy(K.q); Q[th+3].premultiply(_gkD).premultiply(T);
}
// ---------- a hard stop or a cut: he sits down into it over the braking leg and comes up again ----------
// The foot that swings past does not scrape the floor: he pulls the toes up as far as it takes. Looked at are the sole under the ball of the foot and the tip of the shoe.
const HEEL=.012, TOES={up:.010,run:.016,in:.005,tip:.042,max:.8,k:36,see:.05,far:.03}, _gcQ=new THREE.Quaternion(), _gcA=new THREE.Quaternion(), _gcX=new THREE.Vector3(), _gcV=new THREE.Vector3(), _gcT=new THREE.Vector3();
function gaitClear(m,i,w,pos,Q,off,rest,h,py,put,dt){   // w: how far he is through the step, 0..1; 2: the foot is on the floor; undefined: he is in the air
  const th=i?18:14, K=(m.gclr||(m.gclr=[{a:0},{a:0}]))[i]; let a=0;
  if(w!==undefined){ const c=w>1?-TOES.in*h:(m.ga?lerp(TOES.up,TOES.run,smooth((m.ga.v-1.2)/1.5)):TOES.up)*h*Math.sin(Math.PI*clamp(w,0,1)), an=pos[th+2].y+py, r=rest[th+3].y*h; _gcX.set(1,0,0).applyQuaternion(Q[th+2]); _gcV.copy(off[th+3]).multiplyScalar(h).applyQuaternion(Q[th+2]); _gcT.set(0,-r+.006*h,TOES.tip*h).applyQuaternion(Q[th+3]).add(_gcV);
    const by=_gcX.z*_gcV.x-_gcX.x*_gcV.z, ty=_gcX.z*_gcT.x-_gcX.x*_gcT.z, pr=w<=1&&dt>0&&!put&&K.y!==undefined?an+clamp((an-K.y)/dt*TOES.see,-TOES.far*h,0):an, low=f=>{ const C=Math.cos(f), S=-Math.sin(f), k=(1-C)*_gcX.y; return pr+Math.min(_gcV.y*C+by*S+k*_gcX.dot(_gcV)-r,_gcT.y*C+ty*S+k*_gcX.dot(_gcT)); };
    if(low(0)<c){ let lo=0, hi=TOES.max; if(low(hi)<c) lo=hi; else for(let n=0;n<7;n++){ const f=(lo+hi)/2; if(low(f)<c) lo=f; else hi=f; } a=hi; } if(dt>0) K.y=an; } else K.y=undefined;
  if(put||!(dt>0)){ K.a=dt>0||put?a:K.a; K.v=0; } else { const q=K.a-a, j=((K.v||0)+TOES.k*q)*dt, E=Math.exp(-TOES.k*dt); K.a=Math.max(0,a+E*(q+j)); K.v=E*((K.v||0)-TOES.k*j); }
  if(K.a>.002){ _gcX.set(1,0,0).applyQuaternion(Q[th+2]); _gcQ.setFromAxisAngle(_gcX,-K.a); Q[th+2].premultiply(_gcQ); Q[th+3].premultiply(_gcQ); }
}
const POW={sink:.050,cut:.6,in:15,out:5,lean:1.0};
function gaitSink(p,m,air,dt,Q,hip,c,s,mm){
  const R=p.gr, G=m.ga, D=gaitForce(p,m,dt,c,s,mm,air), t=Math.max(0,Math.abs(D.ft)-DRV.dn[2]); let w=0, l=0; if(R&&G&&G.on&&!air&&!(p.fall>0)){ const v=Math.hypot(R.vx,R.vz); if(v>.4){ l=Math.abs(R.ax*R.vz-R.az*R.vx)/v; w=POW.sink*p.h*smooth((POW.cut*l-1.5)/6.5); } }
  if(m.sk===undefined) m.sk=0; motFollow(m,'sk',w,w>m.sk?POW.in:POW.out,dt); const d=(m.g==='D'?lerp(DRV.dn[3],1,G&&G.on&&G.esy||0):m.g==='G'?DRV.dn[3]:1)*p.h*(D.ft<0?DRV.db[0]*(1-Math.exp(-t/DRV.db[1])):DRV.dn[0]*(1-Math.exp(-t/DRV.dn[1])))*D.tf; if(D.dn===undefined) D.dn=0; motFollow(D,'dn',d,DRV.db[2],dt); const y=Math.max(m.sk,D.dn); if(y<.001) return; hip.y-=y; hip.z-=m.sk*.35; if(m.sk>.001) for(const [f,l] of _lean) for(const i of l) Q[i].premultiply(_gq.setFromAxisAngle(SK.X,m.sk*POW.lean*f));
}
// ---------- force ----------
// What makes a man look strong is the difference. Captured men without the ball (3600 pictures) carry the chest 5 degrees forward when they stroll, 10 when they jog, 17 when they run as fast as they can. On top of that come 3.5 to 4 degrees for every m/s2 they push themselves on, chest AND hips, and as
// much back for every one they brake: in the first steps of a sprint the chest is at 35 degrees and the hips at 25; in a hard stop the hips are tucked in under them by 13 and the chest stands up. Both times they sink, by up to a tenth of a leg. It comes with the push, not after it, and is gone with it.
// So the body follows the push of his own legs (p.pax: what somebody else does to him is not in it). go: how far the chest goes over at the most (rad); gk: from which push on, and how much more of it (m/s2) brings two thirds of that; stop, sf: the same when he brakes (from, over how much more); side: how much of it
// sideways (a back does not bend that far); li, lb: how fast the body follows, lo: and when a jump or a fall ends it; dn: how deep he sinks when he pushes (body heights), how much push brings two thirds of that, from which on, how much of it when he is down low already; db: the same when he brakes, and how fast; walk: what is
// left of all this in a man who only walks, from which speed on it is more (the one he has, wants or had a moment ago), over how much more; few: and when he only wants to be faster or slower by a little, by how much (m/s), over how much more; fast: the captured sprint is that of a man who still speeds up: so much of its lean goes (rad), from which speed on, over how much more; l: how fast the lean of the whole body goes over; over: how far he stays bent over the
// ball, or in front of his man, when he brakes; G, gb, gd: how far a guard folds at the hips, how much of the braking and of the pushing he shows; load, up: how deep he goes before the first push and how high it takes him (body heights), T: when (s)
const DRV={go:.43,gk:[.5,2.6],stop:.34,sf:[.8,3.6],side:.42,li:24,lb:21,lo:7,over:.47,load:.030,up:.026,T:[.12,.36,.8],G:.20,gb:.45,gd:.75,dn:[.085,6,.7,.5],db:[.095,5,18],walk:[.30,1.8,2.6],few:[.45,.7,1.7],fast:[.12,4.2,2],l:14};
const _brk=[[1,[0]],[.75,[1]],[.42,[2]],[.18,[3,6,10]],[.1,[4]],[.1,[7,8,9,11,12,13]]];   // who brakes tucks his hips in under him, the chest stays over them
const _ovr=[[.5,[1]],[.85,[2]],[1,[3,6,10]],[.5,[4]],[.2,[5]],[.6,[7,8,9,11,12,13]]];
const _grd=[[.55,[0]],[.80,[1]],[.95,[2]],[1,[3,6,10]],[.5,[4]],[.2,[5]],[.6,[7,8,9,11,12,13]]];
const _drv=[[1.08,[0]],[1.04,[1]],[1.01,[2]],[1,[3,6,10]],[.5,[4]],[.25,[5]],[.6,[7,8,9,11,12,13]]];
function gaitForce(p,m,dt,c,s,mm,air){   // the push of his own legs as the body follows it, seen from him (m/s2): fx, fz; ft: how much of it goes his way (< 0: he brakes); tf: how much of all this he shows; gw, ow: he guards; he guards or has the ball (0..1)
  const D=m.dv||(m.dv={x:0,z:0,bx:0,bz:0,t:9,k:0,y:0,fx:0,fz:0,ft:0,tf:1,u:1,gw:m.g==='G'?1:0,ow:m.g==='G'||m.g==='D'?1:0,s:[0,0]}), R=p.gr, own=p.pax!==undefined&&p.team<2, on=mm&&!air&&!(p.fall>0), X=on?own?p.pax:R?R.ax:0:0, Z=on?own?p.paz:R?R.az:0:0, x=X*c-Z*s, z=X*s+Z*c, k=on?DRV.li:DRV.lo, e=1-Math.exp(-k*dt);
  D.s[0]+=(x-D.s[0])*e; D.s[1]+=(z-D.s[1])*e; motFollow(D,'fx',D.s[0],on?DRV.lb:DRV.lo,dt); motFollow(D,'fz',D.s[1],on?DRV.lb:DRV.lo,dt);
  const V=Math.hypot(p.vx,p.vz), l=Math.hypot(D.fx,D.fz), vx=p.vx*c-p.vz*s, vz=p.vx*s+p.vz*c, w=smooth((V-.15)/.45), u=l>.05&&V>.05?(D.fx*vx+D.fz*vz)/(V*l):1; D.u+=(u-D.u)*(1-Math.exp(-40*w*dt)); D.u+=(1-D.u)*(1-Math.exp(-5*(1-w)*dt)); D.ft=l*lerp(D.u,u,w); motFollow(D,'gw',m.g==='G'?1:0,8,dt); motFollow(D,'ow',m.g==='G'||m.g==='D'?1:0,8,dt); const G=m.ga, ws=G&&G.on?Math.max(G.ws||0,V):9, dw=G&&G.on&&G.wx!==undefined?Math.hypot(G.wx-p.vx,G.wz-p.vz):9; D.vp=Math.max(ws,(D.vp||0)-3*dt); D.dw=Math.max(dw,(D.dw||0)-4*dt); motFollow(D,'tf',lerp(DRV.walk[0],1,smooth((D.vp-DRV.walk[1])/DRV.walk[2]))*lerp(DRV.few[0],1,smooth((D.dw-DRV.few[1])/DRV.few[2])),25,dt); return D;
}
function gaitDrive(p,m,dt,Q,hip,c,s,mm,air){
  const D=m.dv, h=p.h, own=p.pax!==undefined&&p.team<2, R=p.gr; let ax=0, az=0;
  if(mm&&!air&&!(p.fall>0)){ const X=own?p.pax:R?R.ax:0, Z=own?p.paz:R?R.az:0, A=Math.hypot(X,Z), V=Math.hypot(p.vx,p.vz);
    if(A>.01){ const x=X*c-Z*s, z=X*s+Z*c, u=V>.3?(X*p.vx+Z*p.vz)/(V*A):1, a=.17*Math.tanh(.42*Math.atan(A/9.8)/.17)*(u<0?1-.6*Math.min(1,-u):1)/A, F=A*(V<1?lerp(1,Math.max(0,u),V):Math.max(0,u)); ax=x*a; az=z*a;
      if(F>4&&V<1.3&&D.t>.7&&dt>0&&p.state==='idle'){ D.t=0; D.k=0; } if(D.t<.12) D.k=Math.max(D.k,smooth((F-3)/5)); } }
  D.t+=dt; if(m.g==='D'&&p.state==='idle'&&!air&&mm){ const v=Math.hypot(p.vx,p.vz), w=_c1.set(0,1,0).applyQuaternion(Q[3]), G=m.ga&&m.ga.on?m.ga:null, ez=G&&G.esy||0, e=lerp(.19,EAS.min[0],ez)+(lerp(.08,EAS.min[1],ez)+.15*(G&&G.pr||0))*smooth((v-.4)/1.2)-Math.atan2(w.z,w.y); az+=Math.max(0,e); }   // with the ball he bends over it, also when he walks
  motFollow(m,'lx',ax,DRV.l,dt); motFollow(m,'lz',az,DRV.l,dt);
  { const V=Math.hypot(p.vx,p.vz), l=Math.hypot(D.fx,D.fz); let g=0, b=0; if(l>.01){ g=lerp(1,DRV.gd,D.gw)*DRV.go*D.tf*(1-Math.exp(-Math.max(0,D.ft-DRV.gk[0])/DRV.gk[1]))/l; b=lerp(1,DRV.gb,D.gw)*D.tf*DRV.stop*smooth((-D.ft-DRV.sf[0])/DRV.sf[1])*smooth((V-.4)/1.4)/l; } D.x=D.fx*g*DRV.side; D.z=Math.max(-.15*DRV.go,D.fz*g); D.bx=D.fx*b*DRV.side; D.bz=D.fz*b; }
  const T=DRV.T, t=D.t, y=t<T[2]?D.k*(DRV.load*smooth(t/T[0])*(1-smooth((t-T[0])/(T[1]-T[0])))-DRV.up*smooth((t-T[0])/(T[1]-T[0]))*(1-smooth((t-T[1])/(T[2]-T[1])))):0; motFollow(D,'y',air?0:y,40,dt); hip.y-=D.y*h;   // down for a tenth of a second, then the leg behind him is pushed out straight and lifts him
  const tilt=(x,z,L)=>gaitTilt(Q,x,z,L);
  if(D.g===undefined) D.g=0; motFollow(D,'g',mm&&!air&&m.g==='G'&&!(p.fall>0)?DRV.G*smooth((Math.hypot(p.vx,p.vz)-.6)/1.4):0,6,dt); if(D.g>.003){ hip.z-=D.g*.10*h; tilt(0,D.g,_grd); }   // who slides along with his man folds at the hips, his back flat
  if(m.g!=='D'&&m.g!=='G'&&m.ga&&m.ga.on&&mm&&!air){ const e=DRV.fast[0]*smooth((Math.hypot(p.vx,p.vz)-DRV.fast[1])/DRV.fast[2])*m.ga.A*smooth(m.ga.w.F); if(D.e===undefined) D.e=0; motFollow(D,'e',e,6,dt); } else if(D.e) motFollow(D,'e',0,6,dt); if(D.e>.003) tilt(0,-D.e,_ovr);
  hip.y-=tilt(m.lx,m.lz,_lean)*.06*h;
}
function gaitTilt(Q,x,z,L){ const a=Math.hypot(x,z); if(a<.002) return 0; _c1.set(z/a,0,-x/a); for(const [f,l] of L) for(const i of l) Q[i].premultiply(_gq.setFromAxisAngle(_c1,a*f)); return a; }   // he bends at the hips and up the spine; the hips stay over the feet. Turned about the soles all in one piece he looked like a stick that falls over
function gaitPush(p,m,Q,w){   // after flowSteady: what is steadied is how the trunk nods and sways, not how he throws himself into it
  if(!(w>.003)) return; const D=m.dv; gaitTilt(Q,D.x*w,D.z*w,_drv); const b=gaitTilt(Q,D.bx*w,D.bz*w,_brk); if(!(b>.01)) return; const n=.5*w*(1-D.ow); if(n>.01) gaitTilt(Q,D.bx*n,D.bz*n,_lean); if(D.ow>.01){ const u=_c1.set(0,1,0).applyQuaternion(Q[3]), l=Math.max(0,lerp(DRV.over,EAS.over,m.g==='D'&&m.ga&&m.ga.on&&m.ga.esy||0)-Math.atan2(u.z,u.y))*smooth(b/(.7*DRV.stop))*D.ow; gaitTilt(Q,0,l,_ovr); }   // with the ball, or in front of his man, he stays bent over it
}
// Captured men never have both knees bent deep at once, and their hips stay above a certain height however hard they push: with the ball 82 cm, guarding 76, without 88 (tall man), a little lower when they stop
// dead. Several things take him down here, each with a good reason; together they made him cower. So the sum of them runs out softly.
// A hesitation sells a shot: he comes up out of his run, tall, chest up and eyes on the rim, and a moment later he is down low and gone. Bent all the way through it was only a slower run.
const HSI={on:true,y:.955,a:.08,b:.40,k:.90,in:22,out:18,t:[.02,.97],fw:.16,low:[.530,.440]};   // y: how high his hips come (lengths of the leg), a: how far the chest still leans forward (rad), b: and when he goes at most, before he throws himself into it, k: how much of the way there he gets, in, out: how fast up and down again, t: from when to when, fw: how far the hips go forward under the chest; low: as LOW.mv
function gaitJab(p,m,h,air,dt,hip){   // he comes down on the foot he has stabbed out: the hips sink onto it and go forward under the chest
  const V=p.state==='move'&&p.mv&&p.mv.type==='jab'&&p.mv.cap&&RHY.on&&m.ga&&m.ga.on&&m.ga.jb===p.mv?p.mv:null, on=JAB.on&&V&&!air&&!(p.fall>0)&&V.t>JAB.t0?1:0; if(m.jbw===undefined) m.jbw=0; if(!on&&m.jbw<.004){ m.jbw=0; if(m.fv) m.fv.jbw=0; return; }
  motFollow(m,'jbw',on,on?JAB.in:JAB.off,dt); const w=m.jbw; hip.y+=Math.min(0,JAB.y*h-hip.y)*w; hip.z+=JAB.go*h*w;
}
function gaitTall(p,m,h,HL,air,dt,Q,hip){
  gaitJab(p,m,h,air,dt,hip); const V=p.state==='move'&&p.mv&&p.mv.type==='hesi'?p.mv:null, in1=HSI.on&&V&&!air?1:0, on=in1&&V.t>HSI.t[0]&&V.t<MOVES.hesi.fakeT*HSI.t[1]?1:0; if(m.tl===undefined) m.tl=m.tb=0; if(!in1&&m.tl<.004&&m.tb<.004){ m.tl=m.tb=0; if(m.fv) m.fv.tl=m.fv.tb=0; return; } motFollow(m,'tl',on,on?HSI.in:HSI.out,dt); motFollow(m,'tb',in1,in1?14:7,dt);
  const w=m.tl*HSI.k, u=_gv.set(0,1,0).applyQuaternion(Q[3]), b=Math.atan2(u.z,u.y), a=lerp(Math.max(0,b-HSI.b)*m.tb,Math.max(0,b-HSI.a),w); hip.y+=Math.max(0,HSI.y*HL-hip.y)*w; hip.z+=a*HSI.fw*h; for(const [f,l] of _lean) for(const i of l) Q[i].premultiply(_gq.setFromAxisAngle(SK.X,-a*f));
}
const LOW={D:.412,G:.383,N:.428,T:.470,br:.035,b:.018,mv:[.425,.462],mr:[8,15]};   // mv: in a move with the ball, while he loads and when he pushes off (captured: 42 and 46 to 49 of a hundred)
function gaitLow(p,m,h,hip,dt,air){
  const mv=p.state==='move'&&p.mv&&p.mv.cap&&RHY.on?p.mv:null; if(m.lwk===undefined) m.lwk=0; motFollow(m,'lwk',!air&&(p.state==='idle'&&!m.act||mv)&&!(p.fall>0)&&m.ga&&m.ga.on?1:0,12,dt); if(m.lwk<.004) return; const g=m.ib||m.iw?'T':m.g==='D'||m.g==='G'?m.g:'N', t=(mv?(mv.type==='hesi'&&HSI.on?HSI.low:mv.type==='jab'&&JAB.on?JAB.low:LOW.mv)[mv.t<MOVES[mv.type].fakeT?0:1]:LOW[g]-(m.ga.ws<.3?LOW.br*(m.ga.br||0):0))*h; if(m.lwy===undefined) m.lwy=t; motFollow(m,'lwy',t,mv?LOW.mr[1]:LOW.mr[0],dt);
  const b=LOW.b*h, x=(hip.y-m.lwy)/b; if(x<5) hip.y+=((x<-20?0:b*Math.log(1+Math.exp(x)))+m.lwy-hip.y)*m.lwk;
}
// Nor does a man who attacks with the ball lie flat: captured ones lean forward by 45 to 65 degrees at the most. The captured lean and the lean that comes from the push add up to more in the game; the rest runs out softly
const BOW={a:.86,b:.24,in:16,out:7};   // from here on (rad), and how much more it gets at the most
function gaitBow(p,m,h,air,dt,Q,hip){
  if(m.bw===undefined) m.bw=0; const on=RHY.on&&!air&&p.state==='move'&&p.mv&&p.mv.cap&&!(p.fall>0); motFollow(m,'bw',on?1:0,on?BOW.in:BOW.out,dt); { const j=on&&JAB.on&&p.mv.type==='jab'?1:0; if(m.bj===undefined) m.bj=0; if(j||m.bj>.004) motFollow(m,'bj',j,j?JAB.in:JAB.off,dt); else if(m.bj){ m.bj=0; if(m.fv) m.fv.bj=0; } }   // a jab is a step, not a bow
  if(m.bw<.004) return; const u=_gx.set(0,1,0).applyQuaternion(Q[3]), a=Math.atan2(u.z,u.y), b=lerp(BOW.b,JAB.bow[1],m.bj), x=a-lerp(BOW.a,JAB.bow[0],m.bj); if(x<=0) return;
  const d=(x-b*(1-Math.exp(-x/b)))*m.bw; if(d<.002) return; hip.z+=d*.07*h; for(const [f,L] of _ovr) for(const i of L) Q[i].premultiply(_gq.setFromAxisAngle(SK.X,-d*f));
}
// ---------- he sits into his dribble: the hips stay low and behind him, the chest comes over the ball, and every push at the ball goes through the whole body ----------
// Without this only an arm moves: he stands there as straight as a post and the ball seems to weigh nothing.
const SEAT={hip:[[0,.86],[.6,.885],[1.3,.925],[2,.915],[2.8,.89],[4,.90],[5.5,.95],[7,.965]],lean:[[0,.35],[1,.35],[2,.47],[3,.57],[4,.58],[7,.52]],max:.13,pr:.065,pl:.10,dip:[.020,.010],nod:[.085,.045],roll:.055,turn:.075};
function gaitSeat(p,m,h,HL,air,dt,Q,hip){   // hip, lean: how high the hips are on the whole (legs) and how far the chest leans, by speed (body heights a second); dip, nod: what one push at the ball does to them, standing and running
  const S=m.se||(m.se={w:0,y:hip.y,a:0,d:0,l:0,b:0}), b=game.ball, on=!!b&&b.holder===p&&!p.ref&&m.g==='D'&&!m.act&&!air&&!(p.fall>0)&&!(p.catchT>0)&&!p.passW&&(p.state==='idle'||p.state==='move'), v=Math.hypot(p.vx,p.vz)/HL;
  const u=_gx.set(0,1,0).applyQuaternion(Q[3]), a=Math.atan2(u.z,u.y); if(S.w<.004&&!on){ S.w=0; S.y=hip.y; S.a=a; S.d=S.l=S.b=0; if(S.fv) S.fv={}; return; }
  motFollow(S,'w',on?1:0,on?6.5:10,dt); motFollow(S,'y',hip.y,5,dt); motFollow(S,'a',a,5,dt); const pr=m.ga&&m.ga.on&&m.ga.pr||0, ez=m.ga&&m.ga.on&&m.ga.esy||0, mv=p.state==='move'?.45:1;
  motFollow(S,'d',on?clamp(S.y-(gaitTab(SEAT.hip,v)+EAS.hip*ez-lerp(SEAT.pr,EAS.pr,smooth((v-.8)/1.2))*pr)*HL,0,SEAT.max*h):0,7,dt); motFollow(S,'l',on?clamp(lerp(gaitTab(SEAT.lean,v),gaitTab(EAS.lean,v),ez)+SEAT.pl*pr-S.a,-.14*ez,.30)*mv:0,7,dt);
  const o=m.ball, run=smooth((v-.6)/3), k=o&&on&&(o.ph===1||o.ph===2)?1-smooth((o.y-.12*h)/(.36*h)):0; motFollow(S,'b',k,15,dt);   // the ball is on its way down or up: he goes down with it and comes up with it
  const w=S.w, B=S.b*w*mv, sd=(p.ballSideCur||p.ballSide||1)>=0?1:-1, l=S.l*w+lerp(SEAT.nod[0],SEAT.nod[1],run)*B, y=S.d*w+lerp(SEAT.dip[0],SEAT.dip[1],run)*h*B; if(S.s===undefined) S.s=sd; motFollow(S,'s',sd,9,dt);
  hip.y-=y; hip.z-=(S.d*w*.30+l*.10*h)*(1-.8*gaitRuns(m)*smooth((v-1.8)/2)); for(const [f,L] of _lean) for(const i of L) Q[i].premultiply(_gq.setFromAxisAngle(SK.X,l*f)); const r=SEAT.roll*S.s*B, t=SEAT.turn*S.s*B; if(Math.abs(r)+Math.abs(t)>.001) for(const [f,L] of _wind) for(const i of L) Q[i].premultiply(_gq.setFromAxisAngle(_gtz,-r*f)).premultiply(_gq.setFromAxisAngle(_up,-t*f));   // the shoulder over the ball goes down with it, and forwards
}
// ---------- mass: the hips never change their speed up or down from one picture to the next; what the push-off or the landing asks for at once is spread over a tenth of a second ----------
function gaitMass(p,m,py,hip,dt){
  const S=m.ms||(m.ms={y:undefined,V:0,E:0,r:0}), Y=py+hip.y, D=m.lnd; if(!(dt>0)){ hip.y+=D&&D.on?D.y-Y:S.E; return; }
  if(S.y===undefined||dt>.1||Math.abs(Y-S.y)>.45||p.fall>0||p.hang>0){ S.E=S.r=0; S.V=S.y===undefined?0:clamp((Y-S.y)/dt,-6,6); S.y=Y; if(D) D.on=false; return; }
  if(D&&D.on){ gaitDrop(p,D,S,Y,dt); hip.y+=D.y-Y; return; }
  const V=(Y-S.y)/dt, w=30, r=S.r+S.V-V, e=Math.exp(-w*dt), j=r+w*S.E; S.E=clamp(e*(S.E+j*dt),-.07,.05); S.r=e*(r-j*w*dt); S.V=V; S.y=Y; hip.y+=S.E;
}
// ---------- the landing: so much weight comes down on two legs. They push against it as hard as legs can, he sinks until all of his speed is used up, and he gets up again as slowly as a man gets up. ----------
// The old pose used to go over into the new one with the speed of the fall in it, and that threw him up again like a trampoline: 1.3 to 1.9 m/s; captured men come up with .4 to .9.
// g: how hard the legs brake (m/s2: so much, and so much more for every m/s he falls), reb: after a rebound so much less, he sinks deeper; sit: and how low he sits on top of that for a moment, by what he did up there; deep: how low the hips may get at the most (of his legs), the second one for a man who comes down running, with one foot in front of the other; up: how fast he gets up, standing and when he runs on (m/s); k, w: how he comes to rest (per second); till: from when on, and over how long, the steps he runs on with take over again (s); q: the same when something new begins and he has to be up; lean: how much of it the chest goes along with
const DRP={on:true,g:[8,4.6],reb:.74,sit:{reb:.80,shoot:.34,jump:.34,layup:.10,dunk:.12,else:.12},deep:[.60,.71],up:[.78,1.0],k:7.5,w:14,till:[.30,.35],q:[7,22,32,70],lean:.60};
function gaitDrop(p,D,S,Y,dt){
  const V=clamp((Y-S.y)/dt,-7,5), sp=Math.hypot(p.vx,p.vz), HL=p.rig.B.rest[14].y*p.h; if(!D.t){ D.y=S.y+S.E; D.v=clamp(S.V+S.r,-D.fall-.8,-.4); D.g=Math.max((DRP.g[0]+DRP.g[1]*-D.v)*(D.reb?DRP.reb:1),(D.v*D.v-1)/(2*Math.max(.05,D.y-D.deep*HL)))*(1+.35*smooth((sp-2.5)/2)); D.f=Y; if(D.fv) D.fv.f=0; }
  // Follow the changing hip target in steps of at most one physics tick, also on a long frame.
  const quick=p.state!=='idle'&&p.state!=='steal', q=DRP.q, rise=lerp(DRP.up[0],DRP.up[1],smooth((sp-1)/2));
  const n=Math.max(1,Math.ceil(dt*120-1e-6)), h=dt/n;
  let z;
  for(let i=1;i<=n;i++){
    D.t+=h; z=quick?1:smooth((D.t-DRP.till[0])/DRP.till[1]);
    const up=lerp(rise,q[0],z*z), k=lerp(DRP.k,q[1],z), w=lerp(DRP.w,q[2],z), g=lerp(D.g,q[3],z);
    const vs=clamp((lerp(S.y,Y,i/n)-D.y)*k,-2,up); D.v+=clamp((vs-D.v)*w,-9.81,g)*h; D.y+=D.v*h;
  }
  S.y=Y; S.V=V;
  D.y=Math.max(D.y,Y-.36*p.h);
  if(D.t>.18&&Math.abs(Y-D.y)<(z>.8?.04:.015)&&(z>.8||Math.abs(D.v-V)<.35)){ D.on=false; S.E=D.y-Y; S.r=D.v-V; }
}
// ---------- he comes down with his whole weight: the knees take the speed out of him, the chest goes down with them, and he pushes himself up again ----------
function gaitLand(p,m,y,air,dt,Q,hip){
  if(!(dt>0)){ hip.y-=m.ld||0; return; } const L=m.la||(m.la={y:0,v:0,u:0,air:false,a:0}); m.ld=m.ld||0; if(air&&rblOn(p)) m.rbA=game.time; const cl=gaitClasp(p,m,air,dt);
  if(air){ if(L.air) L.v+=((y-L.y)/dt-L.v)*(1-Math.exp(-dt*40)); else L.v=0; L.a+=dt; } else if(L.air){ if(L.a>.12&&DRP.on&&!(p.fall>0)&&!(p.hang>0)){ const D=m.lnd||(m.lnd={on:false,t:0,y:0,v:0,g:0}), rb=RBL.on&&game.time-(m.rbA??-9)<.12; D.on=true; D.t=0; D.fall=clamp(-L.v,.6,6); D.reb=rb; D.deep=m.act==='layup'||L.k==='layup'?DRP.deep[1]:DRP.deep[0]; if(!m.act) m.hv[1]=Math.max(0,m.hv[1]); L.u+=D.fall*(rb?DRP.sit.reb:DRP.sit[m.act]??DRP.sit.else); } else if(L.a>.12) L.u+=clamp(-L.v,.8,3.4)*(p.fall>0?.85:RBL.on&&game.time-(m.rbA??-9)<.12?RBL.sink:m.act==='jump'?.30:m.act==='dunk'?.25:m.act==='shoot'?.45:m.act==='layup'?.30:m.act?.50:.80); L.a=0; } L.air=air; L.y=y; if(air) L.k=m.act;
  if(p.state==='jump'&&m.act==='jump'&&!air&&m.jt<m.jp) hip.y-=(p.jw0>.1?.050:.040)*p.h*(1-smooth(((m.jD||0)-.12)/.12))*Math.sin(Math.PI*clamp(m.jt/m.jp,0,1)**.8)**2;   // down first, then up; who is low already pushes at once
  const w=air?16:p.fall>0?9:6.8, e=Math.exp(-w*dt), j=L.u+w*m.ld; m.ld=clamp(e*(m.ld+j*dt),0,.17*p.h); L.u=e*(L.u-j*w*dt); hip.y-=m.ld; const D=m.lnd, dw=D&&D.on&&D.t>0&&m.ms?clamp(m.ms.y-D.y,0,.34):0;   // captured men land with the chest upright: the knees and the hips give, 15 to 25 cm in a tenth of a second
  if(L.c===undefined) L.c=1; motFollow(L,'c',m.act==='shoot'?.6:1.2,10,dt); const a=(m.ld+dw*DRP.lean)*L.c+cl*RBL.tuck[2]; if(a>.004){ hip.z-=(m.ld+dw*DRP.lean)*.35+cl*.02*p.h; for(const [f,l] of _lean) for(const i of l) Q[i].premultiply(_gq.setFromAxisAngle(SK.X,a*f)); }
}
// Up for a rebound: both legs push, the shins fold back while he is on his way up, and when he has the ball and tears it down to his chest he closes up like a clasp knife: knees and hips come together over it. He comes down on
// two feet wider than his shoulders and sinks deep over them, so that nobody pushes him off his place.
// w: how far each foot is from the middle at least (body heights); up: how much more the shins fold than in any other jump, and how much less one of them; t: when in the jump they begin to come forward again, and over how much of it; tuck: how much the knees come up (y, z, body heights) and the chest goes down (rad) once he has the ball; in, out: how fast that comes and goes; sink: how much of his speed the knees take out of him
const RBL={on:true,w:.150,up:[1.25,.72],t:[.30,.56,.36],tuck:[.070,.055,.20],in:13,out:7,sink:1.0};
const rblOn=p=>RBL.on&&p.state==='jump'&&p.jumpKind==='reb';
function gaitWide(p,m,i,L,hip,h,dt){   // his feet come apart while he is in the air, and that is how he lands
  const F=m.feet[i], on=rblOn(p)&&((p.y||0)>.01||p.vy>0)?1:0; if(F.wd===undefined) F.wd=0; if(!on&&F.wd<.003) return; motFollow(F,'wd',on,on?8:5,dt); const sd=i?-1:1, e=RBL.w*h-(L.an.x-hip.x)*sd; if(e>0) L.an.x+=sd*e*smooth(F.wd);
}
function gaitHop(p,m,i,L,hip,h,dt){   // thrown back, he reaches behind him with the foot that is behind him already; the one he pushed with stays in front: he lands wide and can go up at once
  const S=m.sb||(m.sb={w:0,b:0,on:false}), mv=p.state==='move'&&p.mv&&p.mv.type==='stepback'?p.mv:null, on=SBK.on&&mv&&(mv.hop?(p.y||0)>0||p.vy>0:mv.t>=SBK.at*.65); if(!on&&S.w<.004){ S.on=false; S.w=0; if(S.fv) S.fv.w=0; return; }
  if(on&&!S.on){ S.on=true; const f=m.feet, z=k=>(f[k].ox-(p.rx??p.x))*mv.fx+(f[k].oz-(p.rz??p.z))*mv.fz; S.b=z(0)<z(1)?0:1; } if(i===0) motFollow(S,'w',on?1:0,on?SBK.in:SBK.out,dt);
  const sd=i?-1:1, T=SBK.f[S.b===i?0:1]; L.an.x+=(hip.x+sd*T[0]*h-L.an.x)*S.w; L.an.z+=(hip.z+T[1]*h-L.an.z)*S.w; if((p.y||0)>0){ const [t,l]=motAir(p), u=clamp(t/Math.max(.1,t+l),0,1), y=Math.sin(Math.PI*u)**2, a=.35*y*S.w; L.an.y+=(p.rig.B.rest[i?20:16].y*h+T[2]*h*y-L.an.y)*S.w; L.q.premultiply(_gq.setFromAxisAngle(SK.X,a)); L.qt.premultiply(_gq); }   // and not along the floor
}
function gaitClasp(p,m,air,dt){   // 0..1: he has the ball and closes up over it
  const o=m.rb||(m.rb={k:0}), on=air&&rblOn(p)&&game.ball.holder===p&&motAir(p)[1]>.10?1:0; if(!on&&o.k<.003){ o.k=0; if(o.fv) o.fv.k=0; return 0; } motFollow(o,'k',on,on?RBL.in:RBL.out,dt); return o.k;
}
function gaitAir(p,m,i,L,h,F,dt){   // nobody hangs in the air like a board: the shins fold back on the way up and reach for the floor on the way down
  const fold=(k,v)=>{ L.an.y+=(.075+.05*v)*h*k; L.an.z-=(.060+.06*v)*h*k; L.q.premultiply(_gq.setFromAxisAngle(SK.X,.45*k)); L.qt.premultiply(_gq); };   // caught in the air for a dunk: the legs go over into that, they do not start again
  if(p.state!=='jump'&&p.state!=='oop'){ F.ak=(F.ak||0)*Math.exp(-12*dt); if(F.ak>.01) fold(F.ak,F.av||0); return; } const [t,l]=motAir(p), T=t+l, a=p.jw0>0?0:Math.min(m.jp||.12,T*.3), u=clamp((t-a)/(T-a),0,1), rb=rblOn(p), k=smooth(u/(rb?RBL.t[0]:.38))*(1-smooth((u-(rb?RBL.t[1]:.50))/(rb?RBL.t[2]:.38))), one=(i===(p.idx&1)?1:rb?RBL.up[1]:.55)*(rb?RBL.up[0]:1), v=clamp(((p.gr?Math.hypot(p.gr.vx,p.gr.vz):0)-1)/3,0,1);
  F.ak=k*one; F.av=v; if(k>=.002) fold(F.ak,v); const cl=rb&&m.rb?m.rb.k*smooth((l-.03)/.22):0; if(cl>.002){ L.an.y+=RBL.tuck[0]*h*cl; L.an.z+=RBL.tuck[1]*h*cl; }
}
function gaitJumper(p,L,F,h,rest,py,i){   // a jump shot: the legs snap straight off the floor, hang loose at the top, one a little more than the other, and reach for the floor again. Held in one pose all the way he went up and down like a board
  const [t,l]=motAir(p), u=clamp(t/Math.max(.1,t+l),0,1), g=smooth(py/.10), ex=smooth(u/.10)*(1-smooth((u-.20)/.26))*g, k=smooth((u-.20)/.30)*(1-smooth((u-.60)/.30))*g*(i===(p.idx&1)?.72:.46), r=smooth((u-.62)/.30)*g;
  if(ex+r>.002){ const d=_gx.subVectors(L.an,L.hip), a=d.length(), e=Math.max(0,.988*F-a)*ex+Math.max(0,.972*F-a)*r; d.multiplyScalar(e/a); d.y=Math.max(d.y,-Math.max(0,py-.03)*.8); L.an.add(d); L.an.z+=.045*h*r*(i===(p.idx&1)?1.25:.8); const q=.22*ex-.30*r; L.q.premultiply(_gq.setFromAxisAngle(SK.X,q)); L.qt.premultiply(_gq); }
  if(k>.002){ L.an.y+=.066*h*k; L.an.z-=.066*h*k; L.q.premultiply(_gq.setFromAxisAngle(SK.X,.45*k)); L.qt.premultiply(_gq); }
}
function gaitPike(p,m,h,air,dt,Q,hip){   // he folds a little as he sinks for the shot; coming down he closes at the hips, ready for the floor; the landing takes the chest down further
  const [t,l]=motAir(p), w=p.state==='shoot'&&p.released&&air&&!p.fade?.13*smooth((t/Math.max(.1,t+l)-.5)/.4):p.state==='shoot'&&!p.jumped&&!p.pump&&!p.ftShot&&!p.fade?.15*Math.sin(Math.PI*clamp(p.t/((p.gather||.35)*.9),0,1)):0; if(m.pk===undefined) m.pk=0; motFollow(m,'pk',w,w>m.pk?14:7,dt); if(m.pk<.002) return; hip.z-=m.pk*.09*h; for(const [f,L] of _lean) for(const i of L) Q[i].premultiply(_gq.setFromAxisAngle(SK.X,m.pk*f));
}
function gaitDir(q,k){   // which way the toes point, also when the heel is up and the foot leans over to one side; k: 1 for a foot on the floor, 0 in the air, where it folds up and its toes point anywhere
  const t=angDiff(0,2*Math.atan2(q.y,q.w)); if(!(k>0)) return t; _gv.set(0,0,1).applyQuaternion(q); const n=Math.hypot(_gv.x,_gv.z); return t+angDiff(t,Math.atan2(_gv.x,_gv.z))*smooth((n-.25)/.25)*smooth(k)*smooth((1-2*(q.x*q.x+q.z*q.z)-.10)/.30);
}
function gaitFold(p,L,F,dt,f){   // he goes up off one foot: under the raised thigh the shin hangs down, it is not stretched out in front of him as in a long jump
  const k=(p.state==='dunk'||p.state==='layup')&&!(p.hang>0)?1:0; let w; if(f){ F.sw=w=KNE.on?smooth((f.w-KNE.in[0])/KNE.in[1]):0; } else { if(F.sn===undefined) F.sn=0; motFollow(F,'sn',k,k?20:9,dt); if(!k&&F.sw) F.sw*=Math.exp(-9*dt); w=Math.min(Math.max(F.sn*smooth(((p.y||0)-.06)/.24),F.sw||0),smooth((motAir(p)[1]-.03)/.24)); } if(!(w>.002)) return;   // coming down it reaches for the floor in good time: by height alone it was flung forward in the last moment. f: he is still on the floor, this is the leg he swings up: its knee is bent before he leaves it
  const t=_gx.subVectors(L.kn,L.hip).normalize(), s=_gv.subVectors(L.an,L.kn), up=smooth((t.y+.80)/.45), d=Math.max(0,SHIN-t.angleTo(s))*w*up; if(d<.004) return;
  _gq.setFromAxisAngle(_gh.copy(L.hn).normalize(),d); s.applyQuaternion(_gq); L.an.copy(L.kn).add(s); L.q.premultiply(_gq); L.qt.premultiply(_gq);
}
function gaitFlat(f,F,L,o,y,dt){   // a sole that carries him lies flat on the floor until the heel comes up
  F.fl=clamp((F.fl||0)+(f.st?dt/.08:-dt/.10),0,1); const k=smooth(F.fl); if(k<.002) return; const l=o.length(), d=_gv.copy(o).applyQuaternion(L.q).y/l-o.y/l, up=smooth((d+.16)/.16); _gq.setFromAxisAngle(_up,y);
  L.q.slerp(_gq,k*up); L.qt.slerp(_gq,k); }
const _grA=new THREE.Vector3(), _grX=new THREE.Vector3(), _grQ=new THREE.Quaternion();
function gaitRoll(L,o,h,F){   // where the ankle would be with the heel up as far as it goes, the ball of the foot where it is
  _grX.set(0,0,1).applyQuaternion(L.q); const a=Math.max(0,PSH.heel-Math.asin(clamp(-_grX.y,-1,1))); _grX.set(1,0,0).applyQuaternion(L.q); return _grA.copy(o).multiplyScalar(-h).applyQuaternion(_grQ.setFromAxisAngle(_grX,a).multiply(L.q)).add(L.to);
}
function gaitHeel(f,L,o,hx,hy,hz,mx,h,F,dt,v,rn=0){   // the leg that is left behind comes up on the ball of the foot, before the hips have to sink for it
  const w=(L.to.x-hx)**2+(L.to.z-hz)**2, H=F.ht>game.time-.06?F.ha:0, V=F.ht>game.time-.06?F.hv||0:0; F.ht=game.time; _gx.set(0,0,1).applyQuaternion(L.q); const ahead=w>1e-6?((L.to.x-hx)*_gx.x+(L.to.z-hz)*_gx.z)/Math.sqrt(w):0, mr=Math.max(0,lerp(1,PSH.heel,rn)-Math.asin(clamp(-_gx.y,-1,1)))*(1-smooth((ahead-.25)/.4)), d0=Math.sqrt((L.an.x-hx)**2+(L.an.y-hy)**2+(L.an.z-hz)**2), b0=f.st&&rn>0?PSH.roll*mx*rn*smooth((-ahead*Math.sqrt(w)/h-PSH.back[0])/PSH.back[1]):0, M=b0>0&&d0>mx-b0?mx-b0*Math.exp(-(d0-mx+b0)/b0):mx, far=()=>(L.an.x-hx)**2+(L.an.y-hy)**2+(L.an.z-hz)**2>M*M, sw=f.st?1:f.up||!(f.w>0)?0:smooth((f.w-.55)/.30), must=sw>0&&mr>.01&&w>=(.05*h)**2&&far();
  _gx.set(1,0,0).applyQuaternion(L.q); let a=0; const set=v=>{ _gq.setFromAxisAngle(_gx,v).multiply(L.q); L.an.copy(o).multiplyScalar(-h).applyQuaternion(_gq).add(L.to); return far(); };
  if(must){ a=mr; if(!set(mr)){ let lo=0; for(let n=0;n<7;n++){ const c=(lo+a)/2; if(set(c)) lo=c; else a=c; } } if(sw<1) a*=sw; if(f.st) a=Math.min(a,H+dt*Math.min(lerp(2.4,24,smooth((v-.6)/1.6)),rn>0?Math.max(0,V)+PSH.up*dt/rn:99)); set(a); }   // standing he does not jump up on his toes: he sinks a little, and the heel comes up in its time
  if(a<H){ F.ha=a+(H-a)*Math.exp(-dt*14); a=Math.min(mr,F.ha); if(a>.004) set(a); else a=0; } else F.ha=a; if(dt>0) F.hv=(F.ha-H)/dt;   // what the heel has come up it goes down again in its own time, also when the foot has just left the floor
  if(a>0) L.q.copy(_gq);
}
// ---------- into a jump shot: every foot takes at most one step, to the place from which he goes up ----------
const gaitFeet=m=>m.ga&&m.ga.on?m.ga.f:m.sf&&m.sf.on?m.sf.f:null;
// ---------- into a lay-up or a dunk: the last steps, one after the other, each foot planted until the next one is down; the last one is the foot he goes up from ----------
function gaitPlace(p,T,fr,mir){   // where a take has the feet at one moment, seen from the body: x, z, direction, height
  const B=p.rig.B, h=p.h, HL=B.rest[14].y*h; motSample(T,fr,mir,_gA,_gh);
  return [0,1].map(i=>{ const t=i?18:14, a=new THREE.Vector3().subVectors(B.off[t],B.off[i?14:18]).multiplyScalar(.5*h).applyQuaternion(_gA[0]).addScaledVector(_gh,HL); for(let k=1;k<4;k++) a.add(_gv.copy(B.off[t+k]).multiplyScalar(h).applyQuaternion(_gA[t+k-1])); const f=_gv.set(0,0,1).applyQuaternion(_gA[t+2]); return {x:a.x,y:a.y,z:a.z,yaw:clamp(Math.atan2(f.x,f.z),-.6,.6)}; });
}
function gaitPath(p,J,T){   // how far the rules will have moved him in T seconds: J is what is left on the floor
  let vx=p.vx, vz=p.vz, x=0, z=0; const F=p.lvF, lay=p.state==='layup', E=lay&&p.euro&&p.euro.a>0?p.euro:null, n=Math.max(1,Math.ceil(T/(E?.01:.02))), d=T/n, jt=p.t+J, br=lay&&F&&!p.euro&&!p.floater&&p.lay&&p.lay.k!=='rev'?1-Math.min(.7,1.8/(Math.hypot(F.x,F.z)||1)):0; let px=p.pax||0, pz=p.paz||0;
  for(let i=0;i<n;i++){ const t=p.t+(i+.5)*d; let tx=p.lv.x, tz=p.lv.z; if(lay&&F){ if(p.euro){ const e=euroV(p.euro,t); tx=F.x*EURO.on+p.euro.x*e; tz=F.z*EURO.on+p.euro.z*e; } else { const k=t>jt*.72?1-br*.75*(t-jt*.72)/(jt*.28):1; tx=F.x*k; tz=F.z*k; } }
    if(E){ const [A,w,j]=EURO.F; let jx=w*w*(tx-vx)-2*w*px, jz=w*w*(tz-vz)-2*w*pz; const q=Math.hypot(jx,jz); if(q>j){ jx*=j/q; jz*=j/q; } px+=jx*d; pz+=jz*d; const l=Math.hypot(px,pz); if(l>A){ px*=A/l; pz*=A/l; } vx+=px*d; vz+=pz*d; }   // the way he is thrown from side to side is counted as moveHeavy does it
    else { const ax=tx-vx, az=tz-vz, l=Math.hypot(ax,az), m=16*d, k=l>m?m/l:1; vx+=ax*k; vz+=az*k; } x+=vx*d; z+=vz*d; }
  return [p.x+x,p.z+z];
}
function gaitOff1(p,m,o,i,J){   // how far this foot will be from where he wants to jump off, if it stays where it is for J seconds
  const C=Math.cos(p.yaw), Z=Math.sin(p.yaw), r=gaitPath(p,J,Math.max(0,J)); return Math.hypot(m.feet[i].ox-r[0]-o.x*C-o.z*Z,m.feet[i].oz-r[1]+o.x*Z-o.z*C);
}
function gaitFrom(m,i){   // a new plan takes over a foot in the air: it goes on from where the foot is drawn and as fast as it is drawn. What the drawn foot was behind the old plan, it is not behind the new one
  const K=m.lc&&m.lc[i], F=m.feet[i]; F.fx=F.fz=0; if(F.fv) F.fv.fx=F.fv.fz=0; if(!K||!K.n||F.lock) return; F.ox+=K.ex; F.oz+=K.ez; F.oy=(F.oy||0)+K.ey; F.vx=K.vx; F.vz=K.vz; K.tx+=K.ex; K.ty+=K.ey; K.tz+=K.ez; K.ex=K.ey=K.ez=0; K.ux=K.vx; K.uy=K.vy; K.uz=K.vz;
}
// where in the captured steps (frames) the leg he jumps from and the other one leave the floor and come down again. Off two feet: first the one that comes down first
const LSF={layup:[[0,3.5,12.5,23.5],[1,13.5,22]],power:[[19,33.5],[28.5,37.5]]};
const LST={on:true,M:.33,c:[.10,.13,.16,.19,.22],g:[.02,.06,.10],fly:.10,sN:.13,kf:1.5e5,ks:2e5,kn:1.2e5,kp:2e4,up:1.9};   // M: how far ahead of the hips a foot comes down at the most (heights); c: how long he stands on the last foot; g: how much sooner than that the other one leaves the floor; fly, sN: so long he may be without a foot on the floor, so long the other foot stands at least; kf .. kp: what it costs if not; up: what it costs to lift a foot
function gaitSwingE(d,u,w,D){ const a=(6*d-(4*u+2*w)*D)/(D*D), b=((2*u+4*w)*D-6*d)/(D*D); return D/3*(a*a+a*b+b*b); }   // how hard a leg has to work to bring its foot over the distance d in the time D; u, w: its speed before and after
// A Euro step. w: how far outside of him he sets down the foot that throws him across, M: how far from the hips a foot comes down then at the most (heights), st: so long he stands on it at least (s), late: it may come down so much later than the rules send him back (s); kb: what it costs if it does
const EUS={w:.22,M:.44,st:.19,late:.02,kb:3e5};
function gaitWay(S,s,i,r,q,C,Z,h){   // where foot i comes down after the step s. r: where the hips are when it carries him (or when he jumps), q: where they are when it comes down. Returns how much further it would have to be put than a leg can
  const sd=i?-1:1, fin=s[3]>=S.J, o=S.O[i], E=S.eu, ox=fin?(S.two?sd*Math.max(sd*o.x,.06*h):o.x):E?0:sd*.045*h, oz=fin?o.z:.03*h; let X=r[0]+ox*C+oz*Z, Y=r[1]-ox*Z+oz*C; if(E&&!fin&&i!==S.P){ X-=E.x*EUS.w*h; Y-=E.z*EUS.w*h; }
  const ex=X-q[0], ez=Y-q[1], l=Math.hypot(ex,ez), M=(E?EUS.M:LST.M)*h, k=l>M?M/l:1; _gw[0]=q[0]+ex*k; _gw[1]=q[1]+ez*k; _gw[2]=l>M?l-M:0; return _gw;
}
const _gw=[0,0,0];
const _ltT=[new Float64Array(8),new Float64Array(8)], _ltn=[0,0], _ltL=new Float64Array(16), _ltr=[0,0], _ltq=[0,0];
function gaitLast(p,m,S,J,C,Z,up,ask,top){   // his last steps, from the way his feet are now: the foot that is about to come down comes down first. Of all the ways there are he takes the one in which no leg has to be flung about, he is not long without a foot on the floor and has time to push. top: only a way that costs less than this counts
  const h=p.h, P=S.P, N=1-P, two=S.two, rt=p.rig.B.rest[17].y*h, r=clamp(16/(30*J),1,1.5), way=[]; for(let t=0;t<J+.04;t+=.04) way.push(gaitPath(p,J,Math.min(t,J+.04)));
  const W=(t,o)=>{ const x=clamp(t/.04,0,way.length-1.001), i=Math.floor(x), k=x-i, a=way[i], b=way[i+1]; o[0]=a[0]+(b[0]-a[0])*k; o[1]=a[1]+(b[1]-a[1])*k; return o; }, e1=W(J,[0,0]), e0=W(J-.04,[0,0]), hx=(e1[0]-e0[0])/.04, hz=(e1[1]-e0[1])/.04, on=S.O[N], ex=e1[0]+on.x*C+on.z*Z, ez=e1[1]-on.x*Z+on.z*C, eu=hx+S.V[0]*C+S.V[1]*Z, ew=hz-S.V[0]*Z+S.V[1]*C;
  const at=[0,1].map(i=>{ const F=m.feet[i]; return {x:F.ox,z:F.oz,y:Math.max(0,(F.oy||0)-rt),u:up[i]?F.vx||0:0,w:up[i]?F.vz||0:0,v:up[i]?F.wy||0:0,up:up[i]}; });
  const cost=(Q,lim)=>{ const T=_ltT, n=_ltn, L=_ltL; let c=0, k=0; for(let i=0;i<2;i++){ n[i]=0; if(!up[i]){ T[i][0]=0; T[i][1]=J; n[i]=1; } }   // T: when each foot is on the floor, n: how often. lim: a way that costs so much already is looked at no further
    for(const s of Q){ const i=s[0], q=n[i]*2; if(q) T[i][q-1]=s[1]; if(s[2]-s[1]<.05) return 1e9; if(s[4]) continue; if(S.eu&&i===N) c+=EUS.kb*Math.max(0,s[2]-S.eu.a-EUS.late)**2; T[i][q]=s[2]; T[i][q+1]=s[3]; n[i]++; }
    for(let i=0;i<2;i++) for(let j=0;j<n[i];j++){ const x=T[i][j*2], y=T[i][j*2+1]; if(!(y>x)) continue; let q=k++; for(;q>0&&L[q*2-2]>x;q--){ L[q*2]=L[q*2-2]; L[q*2+1]=L[q*2-1]; } L[q*2]=x; L[q*2+1]=y; }   // L: all of them, one after the other
    for(let j=0,t=0;j<k;j++){ const g=L[j*2]-t-LST.fly; if(g>0) c+=LST.kf*g*g; t=Math.max(t,L[j*2+1]); }
    { const A=T[P], l=n[P]*2, st=l?A[l-1]-A[l-2]:0, w0=.217/r, sN=S.eu?EUS.st:LST.sN; if(st<w0) c+=LST.ks*(w0-st)**2; if(!two) for(let j=0;j<n[N]*2;j+=2){ const g=sN-T[N][j+1]+T[N][j]; if(T[N][j]>0&&g>0) c+=LST.kn*g*g; } for(let j=0;j<l-2;j+=2){ const g=LST.sN-A[j+1]+A[j]; if(A[j]>0&&g>0) c+=LST.kn*g*g; } }
    if(c>=lim) return c; let a0=at[0], a1=at[1], on=false;   // what the times alone cost comes first, it rules out most of the ways; only then how far the feet have to go. a0, a1: where they are and how fast
    for(const s of Q){ const i=s[0], a=i?a1:a0, D=s[2]-s[1]; if(s[4]){ c+=gaitSwingE(ex-a.x,a.u,eu,D)+gaitSwingE(ez-a.z,a.w,ew,D); continue; }
      const q=gaitWay(S,s,i,W(s[3]>=S.J?S.J:s[2]+(s[3]-s[2])*.5,_ltr),W(s[2],_ltq),C,Z,h); c+=gaitSwingE(q[0]-a.x,a.u,0,D)+gaitSwingE(q[1]-a.z,a.w,0,D)+(a.up?gaitSwingE(-a.y,a.v,-.4,D):LST.up/(D*D*D))+LST.kp*q[2]*q[2]; if(c>=lim) return c; const o={x:q[0],z:q[1],y:0,u:0,w:0,v:0,up:false}; if(i) a1=o; else a0=o; if(i===P) on=true; }
    if(!on){ const o=S.O[P], a=P?a1:a0, ox=two?(P?-1:1)*Math.max((P?-1:1)*o.x,.06*h):o.x, dx=e1[0]+ox*C+o.z*Z-a.x, dz=e1[1]-ox*Z+o.z*C-a.z; c+=LST.kp*(dx*dx+dz*dz); } return c; };   // the foot that stays where it is
  let best=top??1e12, B=null; const tryQ=Q=>{ const c=cost(Q,best); if(c<best){ best=c; B=Q; } }, a0=i=>up[i]?0:.02;
  if(two){ for(const c of LST.c) for(const g of [.06,.10,.14]){ const e=J-c, b=e-g; if(b<.05) continue; for(const l of up[P]?[0]:[0,.05,.10]) tryQ([[N,a0(N),b,J],[P,l,e,J]]); } }
  else { const free=(e,t0)=>LST.g.map(g=>Math.max(t0,e-g)); if(!up[P]&&!S.eu) for(const t of up[N]?[0]:[0,.05,.10,.15,.2]) tryQ([[N,t,J,J,true]]);
    for(const c of LST.c){ const e=J-c; if(e<.05) continue;
      if(S.eu); else if(up[N]) for(const l of up[P]?[0]:[0,.04,.08]) tryQ([[P,l,e,J],[N,0,J,J,true]]); else for(const t of free(e,0)) for(const l of up[P]?[0]:[0,.04,.08]) tryQ([[P,l,e,J],[N,t,J,J,true]]);
      for(let b=up[N]?.04:.10;b<e-.06;b+=.03) for(const t of free(e,b+.05)) for(const l of up[P]?[0]:[Math.max(0,b-.10),Math.max(0,b-.05),b]) tryQ([[N,a0(N),b,t],[P,l,e,J],[N,t,J,J,true]]);
      if(J>.44) for(let a=up[P]?.05:.12;a<e-.24;a+=.04) for(let b=a+.10;b<e-.08;b+=.04) for(const l of [Math.max(a+.06,b-.08),Math.max(a+.06,b-.02)]) for(const n of up[N]?[0]:[Math.max(0,a-.06),a]) tryQ([[P,a0(P),a,l],[N,n,b,Math.max(b+.05,e-.06)],[P,l,e,J],[N,Math.max(b+.05,e-.06),J,J,true]]); } }
  if(!B) return null; S.cost=best; if(ask) return null; B.sort((a,b)=>a[1]-b[1]);
  // each leg goes through the captured steps in the time it has: K: when, which frame
  S.T=S.A.T; S.lm=two?(N===0?0:1):S.A.mir; const take=S.T.o.take, near=(i,f0,f1)=>{ let b=1e9, k=f0; const F=at[i], x=F.x-p.x, z=F.z-p.z, lx=x*C-z*Z, lz=x*Z+z*C; for(let f=f0;f<=f1-1;f+=1){ const o=gaitPlace(p,S.T,f,S.lm)[i], d=(o.x-lx)**2+(o.z-lz)**2+.5*(o.y-rt-F.y)**2; if(d<b){ b=d; k=f; } } return k; };
  S.fr=[0,1].map(i=>{ const L=two?LSF.power[i===N?0:1]:LSF.layup[i===P?0:1], Q=B.filter(s=>s[0]===i), K=[]; const n=Q.filter(s=>!s[4]).length; let j=two||i!==P?0:n>1?0:2;
    if(!Q.length) return [[0,take-J*30*r],[J,take]];
    if(!two&&i===N&&!n) j=2; for(const s of Q){ const f0=L[j], f1=s[4]?take:L[j+1]; K.push([s[1],up[i]&&s===Q[0]?near(i,f0,f1):f0]); K.push([s[2],f1]); j+=2; } if(!Q[Q.length-1][4]) K.push([J,take]); return K; });
  return B;
}
function gaitLegs(m,q,off){
  const S=m.sf, t=S.t+off; for(let i=0;i<2;i++){ const K=S.fr[i]; let j=1; while(j<K.length-1&&t>K[j][0]) j++; const a=K[j-1], b=K[j], f=t<a[0]&&j===1?Math.max(a[1]-(a[0]-t)*30,a[1]-6):a[1]+(b[1]-a[1])*clamp((t-a[0])/Math.max(.01,b[0]-a[0]),0,1.1); motSample(S.T,f,S.lm,_gL,_gv3); for(let k=14+i*4;k<18+i*4;k++) q[k].copy(_gL[k]); }
}
const _gL=Array.from({length:22},()=>new THREE.Quaternion()), _gv3=new THREE.Vector3();
function gaitUpon(p,m,A,S,J){   // what he wants to do with his last steps in the J seconds he has for them: P: the foot he jumps from, O: where the capture has his feet then, V: how fast the free one moves past him, eu: a Euro step. Returns which of his feet are in the air now
  const h=p.h, O=S.O=gaitPlace(p,A.T,A.T.o.take,A.mir), two=S.two=A.T.tag==='power', d=[0,1].map(i=>{ const F=m.feet[i]; return Math.hypot(F.ox-p.x,F.oz-p.z); }), rt=p.rig.B.rest[17].y*h, up=[0,1].map(i=>(m.feet[i].oy||0)-rt>UPH*h), P=S.P=two?(up[0]!==up[1]?(up[0]?1:0):d[0]>d[1]?1:0):O[0].y<O[1].y?0:1, r=clamp((A.T.o.take-A.T.o.start)/(J*30),1,1.5)*30, v1=gaitPlace(p,A.T,A.T.o.take-1,A.mir)[1-P];
  S.J=J; S.A=A; S.fr=null; S.eu=p.state==='layup'&&p.euro&&p.euro.a>0?p.euro:null; S.V=[(O[1-P].x-v1.x)*r,(O[1-P].z-v1.z)*r]; return up;
}
const _gS={}, GCO={t:9e3};   // t: what a second costs that he takes longer
function gaitCost(p,J,d,c){   // asked before he goes up to the ring: how hard it is for his legs, from the way his feet are now, to be ready to jump in J seconds. d: how much more than the least that is; c: what the best answer so far was, no need to look for a worse one
  const m=p.mo; if(!LST.on||!m||!MOT.ready||!p.rig||m.feet[0].ox===undefined||p.y>.02||J<.12) return d; const A=motAction(p,m); if(!A||A.T.o.take===undefined) return d; const S=_gS, up=gaitUpon(p,m,A,S,J); S.cost=1e9; gaitLast(p,m,S,J,Math.cos(p.yaw),Math.sin(p.yaw),up,true,(c??1e12)-GCO.t*d); return S.cost+GCO.t*d;
}
function gaitRise(p,m,A,dt,S){
  const lay=p.state==='layup', J=(lay?p.lay?p.lay.jt:.1:p.dkT||.08)-p.t, h=p.h, yw=p.yaw, C=Math.cos(yw), Z=Math.sin(yw);
  if(p.jumped||(p.y||0)>.02||A.T.o.take===undefined||m.feet[0].ox===undefined||J<=0){ if(S.on&&S.fr&&S.lm!==A.mir) m.sfx=true; S.on=false; return; }
  if(!S.on){
    if(p.t>.06||J<.12) return; S.on=true; S.k=p.state; S.t=0; gaitFrom(m,0); gaitFrom(m,1);
    const up=gaitUpon(p,m,A,S,J), {O,P,two}=S, N=1-P, c=clamp(.30*J,.07,.14), e=J-c, stay=!two&&!up[P]&&gaitOff1(p,m,O[P],P,J)<.32*h;   // stay: the foot he stands on is the one he jumps from, in the right place
    const e1=Math.max(e,Math.min(J-.03,.17)); let Q=LST.on?gaitLast(p,m,S,J,C,Z,up):null; if(!Q){ Q=stay?[]:!two&&up[N]&&!up[P]&&J<.29?[[P,0,e1,J]]:two?[[N,0,.52*J,J],[P,Math.min(.24*J,e*.4),e,J]]:up[P]&&J<.46||J<.27&&!p.euro&&!up[N]?[[P,0,e1,J]]:up[P]?[[P,0,.22*J,.42*J],[N,.16*J,.52*J,e],[P,.42*J,e,J]]:[[N,0,.42*J,e],[P,.22*J,e,J]];
    if(!two) Q.push([N,Q.length>1?e-.04:up[N]||stay?0:Math.min(.10,e*.6),J,J,true]); for(const i of [0,1]) if(up[i]){ const q=Q.find(q=>q[0]===i); if(q) q[1]=0; } } S.q=Q;   // foot, up, down, until when it carries him; the last entry: the free knee goes up with the capture
    for(let i=0;i<2;i++){ const f=S.f[i], F=m.feet[i]; f.x=F.ox; f.z=F.oz; f.yaw=F.fy??yw; f.st=true; f.w=0; f.s=null; f.h0=0; f.up=false; f.hi=0; }
  }
  if(!(dt>0)) return; S.t+=dt; const now=S.t, rx=p.rx??p.x, rz=p.rz??p.z;
  for(let i=0;i<2;i++){ const f=S.f[i], F=m.feet[i]; let s=null; for(const q of S.q) if(q[0]===i&&now>q[1]) s=q; if(!s) continue;
    if(f.s!==s){ const air=!f.st||!f.s&&(F.oy||0)-p.rig.B.rest[17].y*h>UPH*h; f.s=s; f.lx=F.ox; f.lz=F.oz; f.lyaw=F.fy??yw; f.vx=air?F.vx||0:0; f.vz=air?F.vz||0:0; f.h0=Math.max(0,(F.oy||0)-p.rig.B.rest[17].y*h); f.t0=now-dt; f.st=false; f.w=0; f.up=!!s[4]; f.hi=s[4]?.09:.055; const dx=F.ox-rx, dz=F.oz-rz, ux=f.vx-p.vx, uz=f.vz-p.vz; f.rx=dx*C-dz*Z; f.rz=dx*Z+dz*C; f.ux=ux*C-uz*Z; f.uz=ux*Z+uz*C; }
    if(f.st) continue; const D=Math.max(.03,s[2]-f.t0), w=clamp((now-f.t0)/D,0,1), left=Math.max(0,s[2]-now); let X, Y, a;
    f.D=D; f.tn=now-f.t0; if(s[4]){ const o=S.O[i], b=w*w*(3-2*w), g=D*w*(1-w)*(1-w), t=Math.min(.05,Math.max(0,now-s[2])), e=D*w*w*(w-1)+t, x=f.rx+(o.x-f.rx)*b+f.ux*g+S.V[0]*e, z=f.rz+(o.z-f.rz)*b+f.uz*g+S.V[1]*e; f.w=w; f.x=rx+x*C+z*Z; f.z=rz-x*Z+z*C; f.yaw=f.lyaw+angDiff(f.lyaw,yw+o.yaw)*b; continue; }   // the free leg swings through beside him in one go and is where the jump has it when he leaves the floor. Aimed at from the floor it hung behind him and then whipped round
    { const fin=s[3]>=S.J, r=gaitWay(S,s,i,gaitPath(p,J,fin?Math.max(0,J):left+(s[3]-s[2])*.5),gaitPath(p,J,left),C,Z,h); X=r[0]; Y=r[1]; a=yw+(fin?S.O[i].yaw:(i?-1:1)*.08); }
    const q=w*w*(3-2*w), g=D*w*(1-w)*(1-w); f.w=w; f.x=f.lx+(X-f.lx)*q+f.vx*g; f.z=f.lz+(Y-f.lz)*q+f.vz*g; f.yaw=f.lyaw+angDiff(f.lyaw,a)*q;
    if(w>=1&&!s[4]){ f.st=true; F.lx=f.x; F.lz=f.z; touchFoot(p,F); f.x=F.lx; f.z=F.lz; if(p===game.user) sStep(.9,{x:f.x,y:0,z:f.z}); } }
}
function gaitShot(p,m,A,dt){
  const S=m.sf||(m.sf={on:false,f:[0,1].map(()=>({st:true,x:0,z:0,yaw:0,lx:0,lz:0,lyaw:0,tx:0,tz:0,w:0,fl:1,a:0,b:0,go:false}))}); if(A&&(p.state==='layup'||p.state==='dunk')){ if(S.k!==p.state) S.on=false; gaitRise(p,m,A,dt,S); return; } if(S.k&&S.on) S.on=false; S.k=null; if(!A||p.state!=='shoot'||p.jumped||(p.y||0)>.02||p.ftShot||A.T.o.take===undefined){ S.on=false; return; }
  const left=Math.max(0,(p.gather||.35)-p.t), R=p.gr, h=p.h, B=p.rig.B, px=p.rx??p.x, pz=p.rz??p.z, vx=R?R.vx:p.vx, vz=R?R.vz:p.vz;
  const start=!S.on;
  if(start){
    if(p.t>.06||m.feet[0].ox===undefined||left<.12) return;
    S.on=true; S.g=left; S.t=0; S.fr=S.eu=null;   // no leg clips or lean from a previous lay-up
    gaitFrom(m,0); gaitFrom(m,1);
  }
  // The take-off stance is local to the body. Only its place on the floor changes as he brakes.
  if(start||S.T!==A.T||S.lm!==A.mir){
    S.T=A.T; S.lm=A.mir; S.O=gaitPlace(p,A.T,A.T.o.take,A.mir);
    S.O[0].x=Math.max(S.O[0].x,.055*h); S.O[1].x=Math.min(S.O[1].x,-.055*h);
  }
  const yw=p.yawT??p.yaw, c=Math.cos(yw), s=Math.sin(yw), X=px+(vx+(p.sv?.x??0))*.5*left, Z=pz+(vz+(p.sv?.z??0))*.5*left;
  for(let i=0;i<2;i++){
    const f=S.f[i], a=S.O[i]; if(!start&&(!f.go||f.done)) continue;
    f.tx=X+a.x*c+a.z*s; f.tz=Z-a.x*s+a.z*c; f.tyaw=yw+a.yaw;   // gaitFoot also uses the step length for clearance
    if(!start) continue;
    const F=m.feet[i], dy=(F.oy||0)-B.rest[17].y*h, up=!F.lock&&dy>.02*h;
    f.x=f.lx=F.ox; f.z=f.lz=F.oz; f.yaw=f.lyaw=F.fy??yw; f.w=0; f.st=true; f.done=false;
    f.up=false; f.hi=0; f.h0=up?dy:0; f.vx=up?F.vx||0:0; f.vz=up?F.vz||0:0;
    f.dist=Math.hypot(f.lx-f.tx,f.lz-f.tz);
    f.go=up||f.dist>.06*h||Math.abs(angDiff(f.yaw,f.tyaw))>.6;
  }
  if(start){
    // Plan both feet together. An airborne foot goes first; a long stride needs an overlapping hop.
    const a=S.f[0], b=S.f[1], first=(a.h0>0)!==(b.h0>0)?(a.h0>0?0:1):a.h0>0?(a.dist<b.dist?0:1):a.dist>b.dist?0:1;
    const lead=S.f[first], other=S.f[1-first], wd=smooth((Math.hypot(other.lx-lead.tx,other.lz-lead.tz)-.50*h)/(.30*h));
    for(let i=0;i<2;i++){
      const f=S.f[i];
      if(!S.f[1-i].go&&!f.h0){ f.a=.08; f.b=.80; }
      else { f.a=i===first||f.h0?0:lerp(.42,.12,wd); f.b=i===first?lerp(.56,.64,wd):lerp(.96,.92,wd); }
    }
  }
  S.t+=dt; const u=clamp(S.t/S.g,0,1);
  for(let i=0;i<2;i++){
    const f=S.f[i]; if(!f.go||f.done) continue;
    const w=f.w=clamp((u-f.a)/(f.b-f.a),0,1); f.st=w<=0||w>=1; if(w<=0) continue;
    const q=smooth(w), n=(f.b-f.a)*S.g*w*(1-w)*(1-w);
    f.x=f.lx+(f.tx-f.lx)*q+f.vx*n; f.z=f.lz+(f.tz-f.lz)*q+f.vz*n;
    f.yaw=f.lyaw+angDiff(f.lyaw,f.tyaw)*q; f.done=w>=1;
  }
}
