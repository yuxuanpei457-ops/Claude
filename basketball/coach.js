// The brain of the other team. Three layers:
//   1. scouting: everything the user's team does is written down (where they shoot, which way they drive, who has the ball, what works against them).
//   2. the coach makes a plan from it: Claude itself where the page can reach it (window.claude, only inside a Claude artifact; the viewer allows it once), otherwise brLocal(), which works everywhere.
//   3. the players carry the plan out in real time: brDecide (with the ball), brGuard, brWait, brSteal (without it).
// An answer from Claude takes some seconds, so it never decides about a single step; it decides about the next possessions. The game never waits for it.
// No shot is changed and nobody is better than his listed ratings: the other team only decides better, and it learns: a dribble move that somebody shows again and again fools it less and less (brRead). Everything is in the frame of the attack (ring at z = 1.6; the attacker's right hand is +x).
'use strict';
const BR={use:true,sample:null,link:'wait',busy:false,mute:0,strikes:0,asked:0,askAt:-99,id:0,open:null,plan:null,src:'local',say:null,log:[],D:{},O:{},M:new Map(),cur:null,playI:0,feed:null,due:null,jumpN:0,bitN:0,pumpN:0,shotN:0};
const BR_MAX=16, BR_GAP=24;   // calls in one game, and the seconds of play between two of them
const BR_PRIOR={man:1.31,switch:1.28,drop:1.42,press:1.32,zone:1.31,trap:1.36}, BR_OPRIOR={pnr:1.36,pnp:1.34,iso:1.36,offscreen:1.22,motion:1.36};
const BR_OFF=new Set(['not_granted','sampling_disabled','not_declared','capability_disabled','capability_removed']);
function brTeam(t){ return t===1&&BR.use&&game.mode==='game'; }
function brFive(t){ return game.teams[t]||[]; }
function brNum(t,n){ return n==null?null:brFive(t).find(p=>p.num===+n)||null; }
function brSc(p){ let s=BR.M.get(p); if(!s){ s={fga:0,fgm:0,last:null,zone:{rim:[0,0],mid:[0,0],three:[0,0]},open:[0,0],tight:[0,0],left:0,right:0,moves:{},pass:0,hold:0,pst:null,mv:null,q0:null,q3:null}; BR.M.set(p,s); } return s; }

// ----- 1. scouting -----
function brNew(){   // a new game: nothing is known about the opponent yet, except the plan Claude made in advance
  Object.assign(BR,{id:BR.id+1,asked:0,askAt:0,D:{},O:{},M:new Map(),cur:null,playI:0,feed:null,due:null,jumpN:0,bitN:0,pumpN:0,shotN:0,plan:null,src:'local',say:null,log:[],busy:false});
  if(!BR.use||game.mode!=='game') return; if(BR.open&&BR.link==='ok') brApply(BR.open,'claude'); else BR.plan=brLocal();
}
function brTick(dt){   // once per step of the game; it only looks
  if(game.mode!=='game'||!BR.use||!game.ball) return; const b=game.ball, now=game.time, h=b.holder;
  for(const p of game.players){ if(p.team>1) continue; const s=brSc(p);
    if(p.stats.fga>s.fga&&!(game.ft&&!game.ft.live)){ const x=b.fromShot&&b.shooter===p?b.sx0:p.x, z=b.fromShot&&b.shooter===p?b.sz0:p.z, d=Math.hypot(x-RIM.x,z-RIM.z), k=d<2.9?'rim':isThree(x,z)?'three':'mid', lv=contestInfo(p,p.x,p.z).level; s.last={k,o:lv<=1?'open':lv>=3?'tight':null}; s.zone[k][0]++; if(s.last.o) s[s.last.o][0]++;
      if(k==='rim'&&s.q0&&s.q3){ const c=(s.q3.x-s.q0.x)*(RIM.z-s.q0.z)-(s.q3.z-s.q0.z)*(RIM.x-s.q0.x); if(Math.abs(c)>.8) s[c<0?'right':'left']++; } }
    if(p.stats.fgm>s.fgm&&s.last){ s.zone[s.last.k][1]++; if(s.last.o) s[s.last.o][1]++; }
    s.fga=p.stats.fga; s.fgm=p.stats.fgm;
    if(p.state==='move'&&p.mv&&p.mv!==s.mv) s.moves[p.mv.type]=(s.moves[p.mv.type]||0)+1; s.mv=p.mv;
    if(h===p){ s.hold+=dt; const d=distHoop(p); if(d>5.2) s.q0={x:p.x,z:p.z}, s.q3=null; else if(d<3.6&&!s.q3) s.q3={x:p.x,z:p.z}; }
    if(p.team===0){ if(p.state==='shoot'&&s.pst!=='shoot') BR.shotN++; else if(s.pst==='shoot'&&p.state==='idle'&&!p.released&&h===p) BR.pumpN++;   // a fake
      if(isUser(p)&&p.state==='jump'&&s.pst!=='jump'&&h&&h.team===1){ BR.jumpN++; if(h.state==='idle'||h.state==='shoot'&&!h.jumped) BR.bitN++; } }
    if(p.brFake){ if(p.state!=='shoot'||p.jumped) p.brFake=false; else if(p.t>(p.gather||.4)*.62){ p.brFake=false; p.released=false; pumpFake(p); p.decT=.12; p.fakeAt=now; } }
    s.pst=p.state; }
  if(b.state==='pass'&&b.passFrom&&BR.pt!==b.passT){ BR.pt=b.passT; brSc(b.passFrom).pass++; }
  const C=BR.cur; if(!C||C.team!==game.off){ if(C) brEnd(C); if(!(game.jb&&!game.jb.tipped)) BR.cur={team:game.off,s0:game.score[game.off],def:game.defScheme[1-game.off],play:'motion',t:now}; else BR.cur=null; }
  else if(game.play&&game.play.team===C.team) C.play=game.play.type;
  if(BR.feed){ const F=BR.feed; if(game.off!==1||now>F.t||b.state==='dead'||b.state==='shot'||b.state==='loose'){ BR.feed=null; } else if(h===F.p&&h.state==='idle'){ BR.feed=null; BR.due=F.S; startPlay(1,F.S.play); } }
  if(BR.say&&now-BR.say.t>6.5) BR.say=null;
}
function brEnd(C){   // a possession is over: what did it bring, and does the coach want to change something?
  const pts=Math.max(0,game.score[C.team]-C.s0); if(game.time-C.t<1.2&&!pts) return;
  const T=C.team===0?BR.D:BR.O, k=C.team===0?C.def:C.play, e=T[k]||(T[k]=[0,0]); e[0]++; e[1]+=pts; BR.log.push({t:C.team,k,p:pts}); if(BR.log.length>24) BR.log.shift();
  if(!BR.use) return; if(BR.src==='local'||BR.link!=='ok') { BR.plan=brLocal(); BR.src='local'; }
  const hot=C.team===0&&BR.log.filter(q=>q.t===0).slice(-3).reduce((a,q)=>a+q.p,0)>=7; brAsk(hot?'对方连续得分':'例行调整',hot?.55:1);
}
function brMix(){   // how the user's team lives: shares of shots, who takes them
  const L=brFive(0).map(p=>({p,s:brSc(p)})), z={rim:[0,0],mid:[0,0],three:[0,0]}; let n=0; for(const {s} of L) for(const k in z){ z[k][0]+=s.zone[k][0]; z[k][1]+=s.zone[k][1]; n+=s.zone[k][0]; }
  const hold=L.reduce((a,q)=>a+q.s.hold,0)||1, use=L.map(q=>({p:q.p,s:q.s,u:(q.p.stats.fga+2)/(n+2*L.length),h:q.s.hold/hold,pts:q.p.stats.pts})).sort((a,c)=>c.pts-a.pts||c.u-a.u); return {n,z,use,r3:(z.three[0]+2)/(n+5),rr:(z.rim[0]+2)/(n+5)};
}

// ----- 2. the plan -----
function brPickArm(T,prior,adj){   // tries what looks best, now and then something of which it knows little
  let best=null,bv=-1e9; for(const k in prior){ const e=T[k]||[0,0], m=(prior[k]*3+e[1])/(3+e[0])+(adj[k]||0), v=m+gauss()*.42/Math.sqrt(3+e[0]); if(v>bv){ bv=v; best=k; } } return best;
}
function brLocal(){   // the built-in coach
  const X=brMix(), top=X.use[0], solo=game.size===1, neg=o=>{ const q={}; for(const k in o) q[k]=-o[k]; return q; };
  const a3=X.r3-.4, ar=X.rr-.4, one=top?top.u-1/game.size:0, hot=X.use.some(q=>brHot(q.s)), scheme=solo?'man':brPickArm(Object.fromEntries(Object.entries(BR.D).map(([k,e])=>[k,[e[0],-e[1]]])),neg(BR_PRIOR),neg({drop:.7*a3-.6*ar+(hot?.5:0),zone:.4*a3-.4*ar+(hot?.4:0)+(game.size===3?.1:0),press:-.4*a3+.5*ar,switch:-.3*a3,trap:-.7*one+(hot?.4:0),man:0}));
  const guards={}; for(const q of X.use){ const t=q.s.zone.three, n=q.p.stats.fga; guards[q.p.num]=brHot(q.s)?'chase':q.p.a.three>=82&&!(n>4&&t[0]/n<.15)||t[1]>=2?'tight':q.p.a.three<64&&t[1]<1?'sag':'normal'; }
  let L=0,R=0; for(const q of X.use){ L+=q.s.left; R+=q.s.right; } const shade=L+R>=3&&Math.abs(L-R)/(L+R)>.35?(R>L?'right':'left'):'none';
  const dbl=!solo&&top&&top.pts>=8&&top.pts/Math.max(1,game.score[0])>.55&&scheme!=='zone'?top.p.num:null, match={};
  if(!solo&&top&&top.pts>=6){ const D=brFive(1).slice().sort((p,q)=>brFit(q,top.p)-brFit(p,top.p))[0]; if(D) match[D.num]=top.p.num; }
  const soft=brFive(0).slice().sort((p,q)=>brWeak(q)-brWeak(p))[0], plays=[]; for(let i=0;i<3;i++) plays.push({play:solo?'iso':brPickArm(BR.O,BR_OPRIOR,{})});
  return {def:{scheme,guards,double:dbl,shade,match,gamble:.5,wait:BR.pumpN/Math.max(3,BR.shotN+BR.pumpN)},off:{plays,hunt:soft&&brWeak(soft)>18?soft.num:null,shots:'balanced',pace:'normal',crash:.5}};
}
const brHot=s=>{ const t=s.zone.three; return t[0]>=2&&t[1]/t[0]>=.5||t[1]>=3&&t[1]/t[0]>.35; };   // he does not miss from outside today
function brFit(d,o){ return d.a.def*.8+d.a.speed*.5-Math.abs(d.h-o.h-.03)*55-(o.a.speed-d.a.speed>8?(o.a.speed-d.a.speed)*.8:0); }   // how well he can guard that man
function brWeak(d){ return (80-d.a.def)+(100-(d.sta??100))*.25+(d.pf>=4?8:0); }   // how much an attack on him is worth
const brIn=(v,L,d)=>L.includes(v)?v:d, brK=(v,d)=>typeof v==='number'&&isFinite(v)?clamp(v,0,1):d;
function brApply(j,src){   // whatever comes back is checked field by field; what is missing or wrong is filled in by the built-in coach
  const L=brLocal(), ob=v=>v&&typeof v==='object'?v:{}, d=ob(ob(j).def), o=ob(ob(j).off), P={def:L.def,off:L.off}, nums=t=>[...brFive(t),...((game.bench||[])[t]||[])].map(p=>p.num);
  if(!Object.keys(d).length&&!Object.keys(o).length){ if(!BR.plan) BR.plan=L; BR.src='local'; return; }
  P.def.scheme=game.size===1?'man':brIn(d.scheme,Object.keys(SCHEMES),L.def.scheme); P.def.shade=brIn(d.shade,['left','right','none'],L.def.shade); P.def.gamble=brK(d.gamble,.5); P.def.wait=Math.max(L.def.wait,brK(d.patience,0)*.8);
  if(d.guards&&typeof d.guards==='object') for(const k in d.guards) if(nums(0).includes(+k)) P.def.guards[+k]=brIn(d.guards[k],['chase','tight','normal','sag'],'normal');
  if('double' in d) P.def.double=nums(0).includes(+d.double)&&d.double!==null?+d.double:null;
  if(d.match&&typeof d.match==='object'){ P.def.match={}; for(const k in d.match) if(nums(1).includes(+k)&&nums(0).includes(+d.match[k])) P.def.match[+k]=+d.match[k]; }
  if(Array.isArray(o.plays)&&game.size>1){ const q=o.plays.slice(0,4).filter(x=>x&&PLAYS[x.play]).map(x=>({play:x.play,ball:nums(1).includes(+x.ball)?+x.ball:null,partner:nums(1).includes(+x.partner)?+x.partner:null})); if(q.length) P.off.plays=q; }
  if('hunt' in o) P.off.hunt=nums(0).includes(+o.hunt)&&o.hunt!==null?+o.hunt:null; P.off.shots=brIn(o.shots,['three','rim','balanced'],'balanced'); P.off.pace=brIn(o.pace,['push','normal','slow'],'normal'); P.off.crash=brK(o.crash,.5);
  const line=typeof (j&&j.say)==='string'?j.say.replace(/\s+/g,' ').trim().slice(0,30):'', why=typeof (j&&j.why)==='string'?j.why.replace(/\s+/g,' ').trim().slice(0,90):'';
  BR.plan=P; BR.src=src; BR.playI=0; BR.why=why; if(line) BR.say={text:line,t:game.time};
}

// ----- Claude -----
const BR_RULES=`你是一支篮球队的主教练，正在一款 3D 篮球游戏里指挥蓝队「苍狼」，对手是真人玩家带的红队「赤焰」。你要赢。场上的跑动由程序执行，你决定接下来几个回合的防守和进攻安排，之后会带着新的数据再问你。
只回复一个 JSON 对象，不要别的文字：
{"def":{"scheme":"man|switch|drop|press|zone|trap","guards":{"红队球衣号":"chase|tight|normal|sag"},"double":红队球衣号或null,"shade":"left|right|none","match":{"蓝队球衣号":红队球衣号},"gamble":0到1,"patience":0到1},"off":{"plays":[{"play":"pnr|pnp|iso|offscreen|motion","ball":蓝队球衣号,"partner":蓝队球衣号}],"hunt":红队球衣号或null,"shots":"three|rim|balanced","pace":"push|normal|slow","crash":0到1},"say":"","why":""}
含义：
- scheme：man 人盯人；switch 遇掩护换防；drop 收缩内线，怕三分；press 紧逼断传球线，怕突破和反跑；zone 联防，每人管一块，跟着球轮转，盯球的人离得稍远，怕原地拔起来投；trap 对手拿球久了、停在边角或背身就派第二个人夹，球传得快就夹不到。
- guards：每个红队球员怎么防，chase 贴身不让投三分（宁可放他突破，专治投得准的人），tight 贴住（防投射，不容易被后撤步骗，但更容易被变向过掉），sag 放远一步（防突破）。double：他拿球稍久就派第二个人去包夹。shade：堵住对手爱走的那一侧（以进攻人自己的左右手为准）。match：谁盯谁，可以只写要改的。
- gamble：多大胆去掏球（大了会犯规、会被过）。patience：对手爱用假投时调高，防守人不会乱跳。
- plays：按顺序跑的 1 到 4 个战术。pnr 挡拆顺下，pnp 挡拆外弹，iso 单打，offscreen 无球掩护给 partner 投，motion 自由进攻。ball 是持球人，partner 是掩护人（或 offscreen 的投手）。hunt：专门攻击哪个红队防守人。crash：冲抢前场篮板的比重，大了退防会慢。
- say：对玩家说的一句话，中文，18 个字以内，像场边教练，要点出你看到的他的真实打法或你的调整，可以有点挑衅但有风度，不要编造数据里没有的事。why：给玩家看的一句话解释，40 字以内。
有效的继续用，被打穿的马上换。样本少时不要过度解读。`;
function brRoster(t,all){ const L=t===undefined?[]:all||brFive(t); return L.map(p=>`#${p.num} ${p.name} ${p.h}米 三分${p.a.three} 中投${p.a.mid} 篮下${p.a.inside} 速度${p.a.speed} 运球${p.a.handle} 防守${p.a.def} 篮板${p.a.reb} 盖帽${p.a.block}`).join('\n'); }
function brFacts(why){
  const X=brMix(), pct=a=>a[1]+'/'+a[0], arm=T=>Object.entries(T).map(([k,e])=>`${k} ${e[0]}回合${e[1]}分`).join('，')||'还没有';
  const men=X.use.map(q=>{ const s=q.s, z=s.zone, mv=Object.entries(s.moves).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([k,n])=>MOVES[k].name+n).join(' '); return `#${q.p.num} ${q.p.name}：${q.p.stats.pts}分，持球占比${Math.round(q.h*100)}%，篮下${pct(z.rim)} 中距离${pct(z.mid)} 三分${pct(z.three)}，空位${pct(s.open)} 被贴住${pct(s.tight)}，向左突破${s.left} 向右${s.right}，传球${s.pass}，助攻${q.p.stats.ast}，犯规${q.p.pf}，体力${Math.round(q.p.sta)}${mv?'，招式 '+mv:''}${isUser(q.p)?'（玩家正在控制）':''}`; }).join('\n');
  const own=brFive(1).map(p=>`#${p.num} ${p.name}：${p.stats.pts}分 投篮${p.stats.fgm}/${p.stats.fga} 三分${p.stats.tpm}/${p.stats.tpa} 篮板${p.stats.reb} 助攻${p.stats.ast} 犯规${p.pf} 体力${Math.round(p.sta)}`).join('\n');
  const d=game.score[1]-game.score[0], P=BR.plan;
  return `这次为什么问你：${why}\n赛制：${game.size===1?'1v1 单挑':game.full?`全场5v5，第${game.quarter}节，本节剩${Math.round(game.gameClock)}秒，共4节，每节${game.qLen}秒`:`半场3v3，先得21分或时间到，剩${Math.round(game.gameClock)}秒`}\n比分：蓝队 ${game.score[1]}，红队 ${game.score[0]}（你们${d>0?'领先'+d:d<0?'落后'+-d:'打平'}）\n\n蓝队场上：\n${brRoster(1)}\n红队场上：\n${brRoster(0)}\n\n红队到现在的打法（命中/出手）：\n${men}\n玩家假投${BR.pumpN}次，出手${BR.shotN}次；玩家防守起跳${BR.jumpN}次，其中对方还没起跳就先跳了${BR.bitN}次\n蓝队数据：\n${own}\n\n我们各种防守的失分：${arm(BR.D)}\n我们各种战术的得分：${arm(BR.O)}\n最近回合（旧到新）：${BR.log.slice(-8).map(q=>(q.t?'我们用':'他们打我们的')+q.k+'得'+q.p).join('；')||'还没有'}\n现在的安排：${P?JSON.stringify({def:P.def,off:P.off},(k,v)=>typeof v==='number'?+v.toFixed(2):v):'无'}`;
}
function brAsk(why,k=1){   // asked only when a possession has ended, one question at a time, with a pause between two of them
  if(!BR.use||!BR.sample||BR.link!=='ok'||BR.busy||game.auto&&!BR.test||game.over||BR.asked>=BR_MAX||game.time-BR.askAt<BR_GAP*k||performance.now()<BR.mute||!BR.log.length) return;
  const id=BR.id; BR.busy=true; BR.asked++; BR.askAt=game.time; let text; try{ text=BR_RULES+'\n\n'+brFacts(why); }catch(e){ BR.busy=false; console.error(e); return; }
  BR.sample.json(text,{modelTier:'default',effort:'low',cache:false}).then(j=>{ if(id===BR.id&&game.mode==='game'&&!game.over){ brApply(j,'claude'); BR.fresh=true; } BR.strikes=0; },brFail).then(()=>{ if(id===BR.id) BR.busy=false; }).catch(e=>console.error(e));
}
function brFail(e){   // no answer: the built-in coach takes over; it is never asked again at once
  const c=e&&e.code; if(BR_OFF.has(c)){ BR.link='off'; } else { BR.strikes++; BR.mute=performance.now()+(c==='rate_limited'?120000:30000)*BR.strikes; if(BR.strikes>=4||e&&e.reason==='usage_limit') BR.link='tired'; } if(BR.link!=='ok') BR.src='local'; brStatus();
}
function brOpening(){   // in the menu, before anything is played: a first plan from what is known about both teams. The question is always the same, so the answer is kept for a while. The viewer is asked here whether the page may use Claude
  if(BR.openAsked||!BR.sample||!BR.use) return; BR.openAsked=true; BR.link='asking'; brStatus();
  const L=t=>brRoster(t,TEAMS[t].players.concat(TEAMS[t].bench||[]));
  BR.sample.json(BR_RULES+`\n\n比赛还没开始，请给出开场安排。全场时每队前 5 人上场，依次是控卫、分卫、小前、大前、中锋；3v3 时蓝队上 ${TEAMS[1].three.slice(0,3).map(q=>q.name).join('、')}，红队上 ${TEAMS[0].three.slice(0,3).map(q=>q.name).join('、')}。\n蓝队：\n${L(1)}\n红队：\n${L(0)}\n库里外线极准。say 写一句开场白。`,{modelTier:'default',effort:'low',cache:{gcTime:3600000}}).then(j=>{ BR.open=j; BR.link='ok'; brStatus(); if(game.mode==='game'&&!game.over&&BR.use&&!BR.log.length) brApply(j,'claude'); },e=>{ const c=e&&e.code; if(BR_OFF.has(c)) BR.link='off'; else { BR.link='ok'; brFail(e); } brStatus(); }).catch(e=>console.error(e));
}
function brInit(){
  try{ const v=localStorage.getItem('cs3_brain'); if(v!==null) BR.use=v==='1'; }catch(_){}
  document.querySelectorAll('.brChips .chip').forEach(c=>{ c.classList.toggle('sel',c.dataset.v===(BR.use?'1':'0')); c.onclick=()=>{ BR.use=c.dataset.v==='1'; document.querySelectorAll('.brChips .chip').forEach(x=>x.classList.toggle('sel',x===c)); try{ localStorage.setItem('cs3_brain',c.dataset.v); }catch(_){} if(BR.use) brOpening(); brStatus(); }; });
  if(!window.claude||!window.claude.use){ BR.link='none'; brStatus(); return; }
  brStatus(); Promise.resolve(window.claude.use('sample')).then(s=>{ BR.sample=s; if(!s) BR.link='none'; else if(BR.use) brOpening(); else BR.link='wait'; brStatus(); },()=>{ BR.link='none'; brStatus(); });
}
function brStatus(){ const e=document.getElementById('brInfo'); if(!e) return;
  e.textContent=!BR.use?'对手：普通电脑':{wait:'对手：正在联系 Claude…',asking:'对手：Claude 正在研究你的球队…',ok:'对手：Claude 执教',none:'对手：内置教练（在 Claude 里打开才由 Claude 执教）',off:'对手：内置教练（没有允许使用 Claude）',tired:'对手：内置教练（Claude 暂时用不了）'}[BR.link]; }

// ----- 3. on the floor: attack -----
function brPlay(){ const P=BR.plan, L=P&&P.off.plays; if(!L||!L.length) return pickCpuPlay0(); const S=L[BR.playI++%L.length]; BR.next=S; return S.play; }
function brScheme(){ const P=BR.plan; return game.size===1?'man':P?P.def.scheme:pickCpuScheme0(); }
function brStart(type){   // the right man should have the ball when a play begins. true: he does not have it yet, the ball goes to him first
  const h=game.ball.holder, S=BR.due||BR.next; if(BR.due){ BR.due=null; BR.spec=S; return false; } BR.next=null; BR.spec=null; if(!S||S.play!==type||type==='motion') return false; BR.spec=S;
  let q=brNum(1,S.ball); const hunt=BR.plan&&brNum(0,BR.plan.off.hunt); if(!q&&type==='iso'&&hunt){ const m=manOf(hunt); if(m&&m.team===1) q=m; } if(!q&&DF.on&&h&&h.a.handle<70&&type!=='offscreen'){ const g=brFive(1).filter(o=>o!==h&&o.state==='idle'&&!(o.fall>0)).sort((a,c)=>c.a.handle-a.a.handle)[0]; if(g&&g.a.handle>h.a.handle+8) q=g; }   // a big man does not run the play himself: he gives the ball to somebody who can dribble
  if(!q||q===h||game.needClear||game.shotClock<13) return false; BR.feed={p:q,S,t:game.time+3.2}; endPlay(); return true;
}
function brPartner(h,type,def){   // who sets the screen (or, off the ball, who shoots)
  const S=BR.spec, q=S&&brNum(1,S.partner); if(q&&q!==h) return q; const hunt=BR.plan&&brNum(0,BR.plan.off.hunt); if(hunt&&type==='pnr'){ const m=manOf(hunt); if(m&&m!==h&&m.team===1&&m.h>1.95) return m; } return def;
}
function brClock(){ return game.full||!game.sudden?Math.min(game.shotClock,Math.max(game.gameClock,.1)):game.shotClock; }
function brHold(p){   // the last shot of a period belongs to us, and a lead is worth time
  const last=!game.full||game.quarter>=4, d=game.score[1]-game.score[0], g=game.gameClock; if(game.sudden||p.holdT<.3&&distHoop(p)<3) return false; const c=brClock();
  if(g<game.shotClock+1.5&&(d>=0||!last)) return c>7.5; if(last&&g<70&&d>=5) return c>8; return !!BR.plan&&BR.plan.off.pace==='slow'&&c>15;
}
function brWant(p,x,z,e){   // the plan and the score put a little weight on some kinds of shots
  const three=isThree(x,z), d=Math.hypot(x-RIM.x,z-RIM.z), s=BR.plan?BR.plan.off.shots:'balanced', lead=game.score[1]-game.score[0], last=(!game.full||game.quarter>=4)&&game.gameClock<22; let v=e;
  if(three&&s==='three') v+=.07; if(d<3&&s==='rim') v+=.07; if(last&&lead<=-3&&three) v+=.4; if(!game.full&&!game.sudden&&game.score[1]>=19) v=v/(three?3:2)*2; return v; }   // two points away from 21: only going in counts
const BR_RIM=[1.66,1.38,1.06,1.0,.84];   // measured: what a lay-up is worth with nobody near, up to a big man in the way
function brEP(p,lead){   // the value of his shot from here, corrected by what really happens at the ring and behind the line
  const d=distHoop(p); if(d<2.9){ const lv=contestInfo(p,p.x,p.z).level, run=Math.hypot(p.vx,p.vz)>2.2&&p.a.dunk>=70; let v=BR_RIM[lv]+(run?.2:0); for(const o of opponents(p)) if(o.a.block>70&&o.h>p.h&&Math.hypot(o.x-RIM.x,o.z-RIM.z-.6)<1.5&&!(o.y>.1)) v-=lv>1?0:.15; return v; }
  return tmEP(p,lead)*(isThree(p.x,p.z)?1.1:1); }
function brLane(p){   // how free the way to the ring is: 1 nobody, 0 closed
  const dx=RIM.x-p.x, dz=RIM.z+.4-p.z, l=Math.hypot(dx,dz)||1; let v=1; for(const o of game.players){ if(o.team===p.team||o.team>1||o.fall>0) continue; const ox=o.x-p.x, oz=o.z-p.z, a=(ox*dx+oz*dz)/l; if(a<-.1||a>l+.6) continue; const lat=Math.abs(ox*dz-oz*dx)/l, soft=o.biteT>0||o.stumbleT>0||o.y>.12||o.screenedT>0?.35:1; const near=a<1.9; v-=soft*clamp((near?1.05:1.5)-lat,0,1)*(near?.62:.42); } return clamp(v,0,1); }
function brDecide(p,dh,pl){   // the man with the ball weighs a shot, every pass and the way to the ring against waiting. true: he has done something
  const c=brClock(), n=nearestOpp(p), F=BR.feed, U=n.p; p.decT=rand(.14,.24);
  if(F&&F.p!==p&&p.passCool<=0){ if(laneClear(p,F.p)&&F.p.state==='idle'){ BR.feed.t=game.time+1.6; doPass(p,F.p,choosePassType(p,F.p)); return true; } p.mode='probe'; p.tx=clamp(p.x+(F.p.x-p.x)*.25,-6,6); p.tz=Math.max(p.z,7.4); return true; }
  if(brHold(p)){ p.mode='probe'; const s=Math.floor(game.time/1.6)%2?1.6:-1.6; p.tx=s; p.tz=9.6; if(n.d<1.15&&p.moveCool<=0) startMove(p,'btb',null); return true; }
  const patience=(c>14?1.16:c>8?1.08:c>5?.98:c>2.6?.78:c>1.3?.4:0), me=brWant(p,p.x,p.z,brEP(p)), lane=brLane(p), beat=U&&U.y>.12&&n.d<2.2;
  if(dh<2.5&&(p.mode==='drive'||n.d>1.1||lane>.7)){
    const lv=contestInfo(p,p.x,p.z).level; if(lv>=2&&c>1.6&&game.size>1&&p.passCool<=0){ const q=brBest(p,pl,c); if(q&&q.v>me+.05){ doPass(p,q.t,q.how); return true; }
      if(me<.98&&c>5&&dh>1.2&&(p.lane3||0)<1.3){ p.brOut=game.time+.8; p.mode='probe'; p.tx=clamp((p.x||.5)*2.4,-6.2,6.2); p.tz=7; p.decT=.3; return true; } }   // a wall in front of the ring and nobody free: out again
    if(U&&n.d<1.5&&dh>1&&Math.random()<(lv>=2?.45:.2)) startLayup(p,{x:p.x-U.x,z:p.z-U.z}); else tryShoot(p,false); return true; }
  if(p.mode!=='drive'||!p.brD||dh<p.brD.d-.5){ p.brD={d:dh,t:game.time}; } const stuck=p.mode==='drive'&&n.d<1.5&&game.time-p.brD.t>.75&&dh>2.9; if(stuck) p.brOut=game.time+.7; const out=game.time<(p.brOut||0);   // he leans on his guard and gets nowhere: something else
  let q=null; if(game.size>1&&p.passCool<=0&&p.holdT>.22) q=brBest(p,pl,c);
  if(p.fakeAt&&game.time-p.fakeAt<.7){ p.mode='drive'; p.decT=.3; return true; }   // he went for the fake: past him
  if(beat&&dh<9&&lane>.45){ p.mode='drive'; return true; }
  if(me>=patience&&(!q||me>=q.v-.06)&&p.holdT>(isThree(p.x,p.z)&&n.d>1.8?.16:.42)){
    if(isUser(U)&&n.d<2.1&&dh>3.2&&c>4&&!p.fakeAt&&Math.random()<clamp(.06+.6*BR.bitN/Math.max(4,BR.jumpN),.06,.5)){ startJumper(p,false); p.brFake=true; return true; }
    tryShoot(p,false); return true; }
  if(q&&(q.v>=patience||q.v>me+.22&&p.holdT>2.2||out&&q.v>.8)&&q.v>me+.04){ doPass(p,q.t,q.how); return true; }
  if(c<1.6){ tryShoot(p,false); return true; }
  if(p.mode==='drive'&&dh<4.6&&lane<.3&&q&&q.v>me-.05&&c>1.5){ doPass(p,q.t,q.how); return true; }   // the way is closed: out again before he runs into them
  if(!out&&dh<11&&(lane>.62||pl&&pl.wasNear&&lane>.4)){ p.mode='drive'; return true; }
  if(U&&n.d<1.9&&p.moveCool<=0&&p.holdT>.35&&dh>2.6&&(p.sta>30||c<7)){   // his guard stands in front of him: a move, chosen for that guard
    const toD=((U.x-p.x)*(RIM.x-p.x)+(U.z-p.z)*(RIM.z-p.z))/((n.d||1)*(dh||1)), iso=pl&&pl.type==='iso'||game.size===1, edge=(p.a.handle-U.a.def)*.012+(p.a.speed-U.a.speed)*.006;
    if(toD>.2&&Math.random()<(n.d<1.25?.5:.34)+edge+(iso?.25:0)+(c<9?.15:0)){ const W=[['cross',n.d<1?.12:.5+edge],['btb',.45],['inout',n.d<1?.2:.38],['hesi',n.d>1.2?.55:.3],['spin',n.d<1.35?.6:.1],['stepback',isThree(p.x-(RIM.x-p.x)/dh*.9,p.z-(RIM.z-p.z)/dh*.9)&&p.a.three>74&&n.d<1.8?1:p.a.mid>80&&dh<6?.35:.05]]; let best='cross',bw=0; for(const [k,w] of W){ const v=w*Math.random(); if(v>bw){ bw=v; best=k; } }
      const lx=-(RIM.z-p.z)/(dh||1), lz=(RIM.x-p.x)/(dh||1), a=nearestOpp(p,p.x+lx*2,p.z+lz*2).d, b=nearestOpp(p,p.x-lx*2,p.z-lz*2).d, s=a>=b?1:-1; if(startMove(p,best,{x:lx*s,z:lz*s})){ p.afterMove=best==='stepback'?'shoot':'drive'; return true; } } }
  if(c<6.5&&dh<10){ p.mode='drive'; return true; }
  p.mode='probe'; const a=clamp(Math.atan2(p.x-RIM.x,Math.max(p.z-RIM.z,1))+rand(-.55,.55),-1.15,1.15), r=rand(7.1,8.4); p.tx=RIM.x+Math.sin(a)*r; p.tz=clamp(RIM.z+Math.cos(a)*r,2.5,11); p.decT=rand(.3,.5); return true;
}
function brShield(p){   // while he waits he does not dribble under the nose of his guard: a step away from him, along the line. But he does not let himself be pushed out to half court: a metre behind the line he stays where he is
  const n=nearestOpp(p); if(!n.p||n.d>1.55||p.z>11.6||DF.on&&distHoop(p)>8.1) return false; let x=(p.x-n.p.x)/(n.d||1), z=(p.z-n.p.z)/(n.d||1); if(p.z>10.4&&z>0) z*=.2; if(Math.abs(p.x)>6.2&&x*p.x>0) x*=.1; const l=Math.hypot(x,z)||1, s=p.driveSide*.55; setDesire(p,p.x+(x/l-z/l*s)*1.5,Math.min(p.z+(z/l+x/l*s)*1.5,11.6),false); p.desire.mag=Math.min(p.desire.mag,.8); return true; }
function brBest(p,pl,c){   // the best pass there is: what the other man's shot is worth when the ball gets there, less what it costs if it is picked off
  let best=null; for(const t of teammates(p)){ if(t.state!=='idle'||t.inbounder||t.fall>0) continue; const d=Math.hypot(t.x-p.x,t.z-p.z), B=DF.on&&LN.on?dfLaneBest(p,t):null, clear=B?dfLaneOpen(p,t,B):laneClear(p,t), sl=t.seal?sealLane(p,t):null; if(!clear&&!sl&&(B||d<7.5||tmFaced(p,t))||d>13) continue; const T=B?dfLaneT(p,t,B.how):d/17; if(c<(B?T:d/15)+.5) continue;   // T: how long the ball is on its way, thrown the way it will be: a high pass gives the defence time
    let near=9; for(const o of opponents(p)){ const k=distToSeg(o,p,t); if(k<near) near=k; } const risk=B?B.r+.01:(near<.75?.2:near<1?.11:near<1.35?.05:.02)+(d>8?.04:0)+(clear||sl?0:.1), oop=oopOK(p,t)&&t.a.dunk>=70&&dfLobRisk(p,t)<LOB.ok;
    let v=brWant(t,t.x,t.z,brEP(t,T+.55)); if(sl) v=sealEP(t,v); const dt=distHoop(t); if(oop&&nearestOpp(t).d>.9) v=Math.max(v,1.45); if(dt>9.6) v=Math.min(v,.6); v=v*(1-risk)-risk*.5; if(pl&&pl.stage==='roll'&&t===pl.screener) v+=.12; if(pl&&pl.type==='offscreen'&&pl.stage==='cut'&&t===pl.shooter) v+=.12;
    if(!best||v>best.v) best={t,v,how:sl||(clear?choosePassType(p,t):Math.random()<.5?'lob':'bounce')}; } return best; }

// ----- 3. on the floor: defence -----
function brMatch(){   // who guards whom
  const P=BR.plan, D=brFive(1), O=brFive(0), A=game.assign[1]; if(!P||!brTeam(1)||A.length!==D.length||D.length<2) return;
  for(const k in P.def.match){ const d=brNum(1,k), o=brNum(0,P.def.match[k]); if(!d||!o) continue; const i=D.indexOf(d), j=A.indexOf(o); if(i<0||j<0||i===j) continue; const t=A[i]; A[i]=A[j]; A[j]=t; }
}
function brGap(man){ const P=BR.plan, g=P&&P.def.guards[man.num]; return g==='chase'?.5:g==='tight'?.78:g==='sag'?1.3:1; }
function brGuard(p,man,holder,tx,tz){   // the place that defenseAI has found, made better: he thinks ahead, takes the strong side away and helps where it costs least
  const P=BR.plan; if(!P) return null; const on=holder===man, hx=RIM.x-man.x, hz=RIM.z-man.z, hd=Math.hypot(hx,hz)||1, lead=on?.17:.12; let x=tx+man.vx*lead, z=tz+man.vz*lead;
  if(on){ if(P.def.shade!=='none'&&hd>3){ const s=P.def.shade==='right'?1:-1; x+=s*Math.abs(hz)/hd*.24; }
    if(hd<4.2){ const k=clamp((4.2-hd)/2,0,1)*.35; x+=(RIM.x+hx/hd*-.9-x)*k*.4; z+=(RIM.z-hz/hd*.9-z)*k*.4; } }
  else if(holder){ const D=brNum(0,P.def.double); if(D===holder&&!(DF.on&&TRP.on)&&distHoop(holder)<8.8&&holder.z<11&&!game.needClear&&game.defScheme[1]!=='trap'&&brDoubler(holder)===p){ const own=guardOf(holder), ox=own?own.x-holder.x:0, oz=own?own.z-holder.z:1, l=Math.hypot(ox,oz)||1, s=(p.x-holder.x)*-oz+(p.z-holder.z)*ox>=0?1:-1; dfTrapOn(p,holder); return {x:holder.x-oz/l*.95*s,z:holder.z+ox/l*.95*s,role:'ball'}; } }
  if(!on&&holder&&!DF.on){ const g=brGap(man), sh=(man.a.three>=74||g<.6)&&hd>4.6, mx=(sh?1.7:3.3)*g, dx=x-man.x, dz=z-man.z, l=Math.hypot(dx,dz); if(l>mx){ x=man.x+dx/l*mx; z=man.z+dz/l*mx; } }   // a shooter is not left alone for help that others can give
  return {x,z};
}
function brHelp(p,h){   // the ring needs somebody: the one who gives up least by leaving his man
  const d=distHoop(h); if(d>5.6||h.team===p.team) return null; const g=guardOf(h), vr=((RIM.x-h.x)*h.vx+(RIM.z-h.z)*h.vz)/(d||1); if(vr<1&&d>3) return null;
  const past=!g||distHoop(g)>d+.2||g.stumbleT>0||g.fall>0||g.biteT>0||g.screenedT>0; if(!past||g===p) return null;
  const hx=h.x+h.vx*.3-RIM.x, hz=h.z+h.vz*.3-RIM.z, l=Math.hypot(hx,hz)||1, r=clamp(d*.45,.95,1.9), H={x:RIM.x+hx/l*r,z:RIM.z+Math.max(hz/l*r,-.3)}; let best=null, bs=4.4;
  for(const q of brFive(1)){ if(q===g||!tmFree(q)||q.stumbleT>0) continue; const m=manOf(q); if(m&&brGap(m)<.6&&distHoop(m)>5&&d>2.6) continue; const v=Math.hypot(q.x-H.x,q.z-H.z)-(q.a.block-50)*.012+(m&&distHoop(m)>4.6?clamp((m.a.three-62)*.07,0,1.7):.2); if(v<bs){ bs=v; best=q; } } return best===p?H:null;
}
function brDoubler(h){ let best=null,bv=1e9; const own=guardOf(h); for(const q of brFive(1)){ if(q===own||q.fall>0||q.stumbleT>0) continue; const m=manOf(q); if(!m||m===h) continue; const v=Math.hypot(q.x-h.x,q.z-h.z)+(m.a.three-60)*.07+(distHoop(m)<3?2:0); if(v<bv){ bv=v; best=q; } } return bv<7.5?best:null; }
function brWait(p,s){   // is this a real shot? A man who has been faked out often enough stays on his feet until the other one leaves the floor
  if(s.state!=='shoot'||s.jumped||!BR.plan) return false; if(s.brW===undefined||s.t<s.brWl) s.brW=Math.random()<BR.plan.def.wait; s.brWl=s.t; return s.brW;
}
function brRead(p,type){   // how much less a dribble move fools them.
  if(!BR.plan) return 0;   // the same trick once more: they have seen it. Whoever mixes his moves keeps his advantage
  const M=brSc(p).moves, n=M[type]||0; let all=0; for(const k in M) all+=M[k];  const back=type==='stepback'||type==='jab', g=brGap(p), way=g<.6?(back?.2:-.1):g<.9?(back?.08:-.04):g>1.2?(back?-.08:.08):0;   // a guard who waits for the jumper is not fooled by a step back, but he is easier to run past; one who stands off, the other way round
  return way+clamp((n-2)*.045,0,.26)*(n/(all||1)>.4?1:.55);
}
function brSteal(p,h,dt){   // he reaches in when the ball is really to be had: on his side, no safe dribble under way, and not when a foul costs free throws
  const b=game.ball, pd=Math.hypot(h.x-p.x,h.z-p.z), bd=Math.hypot(b.x-p.x,b.z-p.z), P=BR.plan, g=P?P.def.gamble:.5, R=DF.on?dfReach(p,h):1; if(b.holder!==h||pd>1.4||bd>1.2||!R||h.state==='move'&&h.mv&&/bt|spin/.test(h.mv.type)||p.pf>=(game.full?4:5)) return false;
  const free=bd<pd, bonus=inBonus(1), help=brFive(1).some(q=>q!==p&&distHoop(q)<distHoop(h)); return Math.random()<dt*(free?.62:.12)*(.45+g*1.1)*DIFF[game.diff].aggr*(bonus?.5:1)*(help?1:.6)*(h.stumbleT>0?2:1)*(DF.on&&h.state==='move'?2.4:1)*(DF.on?dfDig(p,h):1)*R;   // whoever plays with the ball right in front of him gives him his chance
}
function brFoul(p,h){   // behind, the end is near and they can run the clock out: a foul stops it
  if(game.ball.holder!==h||!game.full||game.quarter<4||game.gameClock>20||game.gameClock>game.shotClock+.5||h.inbounder||p.pf>=5||h.state!=='idle') return false; const d=game.score[0]-game.score[1]; if(d<1||d>6||Math.hypot(h.x-p.x,h.z-p.z)>1.25) return false; commonFoul(p,h,'reach'); return true;
}

// ----- what the viewer sees of it -----
function brHUD(x,y){   // the coach's words: a small card at the left, under the list of the players. x, y: its upper left corner
  const S=BR.say; if(!S||!BR.use||game.mode!=='game') return; const t=game.time-S.t, a=clamp(Math.min(t*4,(6.5-t)*2),0,1); if(a<=0) return; ctx.save(); ctx.globalAlpha=a; ctx.textAlign='left'; ctx.textBaseline='middle'; ctx.font=`700 12px ${FONT}`;
  const who=BR.src==='claude'?'Claude':'对手教练', w1=ctx.measureText(who).width, w=ctx.measureText(S.text).width; ctx.fillStyle='rgba(12,14,20,.82)'; rr(x,y,w1+w+30,26,8); ctx.fill(); ctx.fillStyle='#d97757'; ctx.fillRect(x+7,y+7,3,12); ctx.fillText(who,x+15,y+13.5); ctx.fillStyle='#f2f4f8'; ctx.fillText(S.text,x+w1+22,y+13.5); ctx.restore();
}
function brBoard(){   // for the tactics board: what the coach of the other side is thinking of
  if(!BR.use||game.size<1) return ''; return (BR.src==='claude'?'Claude 的想法：'+(BR.why||'先看看你怎么打。'):'对手由内置教练指挥，会按你的打法换防守和战术。');
}
