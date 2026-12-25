// Everything that lies over the picture: score board, line-up of the opening, call line, energy of the players, messages, hints, shot meter, stick and the look of the buttons.
// One family of shapes: dark glass plates with slanted ends, team colours, gold for what counts right now. What seldom changes is painted once and copied.
'use strict';
const HUD={row:[],rowA:1,gh:{a:0,t:0},B:{c:null,key:''},sc:[0,0],pop:[null,null],strip:{key:'',t:-99},in:1,used:{move:0,gest:0},ink:'9,11,17',ivory:'#f4f1ea',gold:'#e8b54a',hot:'#ff4b32',
  num:'"C3 Cond","Avenir Next Condensed","HelveticaNeue-CondensedBold","Arial Narrow",sans-serif'};
try{ Object.assign(HUD.used,JSON.parse(localStorage.getItem('cs3_used')||'{}')); }catch(_){}
function hudUsed(k,n){ const U=HUD.used; if(U[k]>=n) return; U[k]=(U[k]||0)+1; try{ localStorage.setItem('cs3_used',JSON.stringify(U)); }catch(_){} }   // a hint goes once he has done it a few times
const hudClip=(g,x,y,w,h,k,l=k)=>{ g.beginPath(); g.moveTo(x+k,y); g.lineTo(x+w+(l>0?0:l),y); g.lineTo(x+w-(l>0?l:0),y+h); g.lineTo(x,y+h); g.closePath(); };   // a plate that leans by k at its left end and by l at its right one (l<0: the other way)
function hudDigits(g,t,x,y,size,al=0,cell=.455){   // figures of equal width, so that a running clock does not tremble. al: 0 from the left, 1 from the right, .5 in the middle
  g.font=`700 ${size}px ${HUD.num}`; g.textBaseline='alphabetic'; g.textAlign='center'; const W=c=>(c===':'||c==='.'?.25:c==='-'?.36:cell)*size; let w=0; for(const c of t) w+=W(c); let q=x-w*al; for(const c of t){ const d=W(c); g.fillText(c,q+d/2,y); q+=d; } return w;
}
function hudPlate(t,cx,y,o={}){   // a line of text on a slanted plate; o: size, h, col, bg, edge (colour of the stripe), a, w (at least so wide). Gives back its width
  const g=ctx, s=o.size||12, h=o.h||22, k=h*.26; g.save(); g.globalAlpha*=o.a??1; g.font=`${o.weight||700} ${s}px ${FONT}`; const w=Math.max(o.w||0,Math.ceil(g.measureText(t).width)+h*1.1+(o.edge?5:0)), x=Math.round(cx-w/2);
  hudClip(g,x,y,w,h,k); g.fillStyle=o.bg||`rgba(${HUD.ink},.82)`; g.fill(); if(o.edge){ hudClip(g,x,y,k+4,h,k); g.fillStyle=o.edge; g.fill(); }
  g.fillStyle=o.col||HUD.ivory; g.textAlign='center'; g.textBaseline='middle'; g.fillText(t,x+w/2+(o.edge?3:0),y+h/2+.5); g.restore(); return w;
}

// ---------- the score board ----------
// Emblem, name, timeouts and fouls outside, the score inside, the clocks in the middle; the shot clock hangs below. The side that has the ball is underlined in gold.
const HUD_H=36, HUD_TAB=19, HUD_C=88;
const hudTeamW=()=>game.full?132:108;
function hudBoard(){
  const B=HUD.B, tw=hudTeamW(), w=HUD_C+2*tw, h=HUD_H, H1=h+HUD_TAB+6, K=9, full=game.full, warn=game.gameClock<(full?10:30)&&!game.sudden, on=!full||game.gameClock>game.shotClock, s=Math.ceil(game.shotClock), hot=on&&s<=5;
  const clk=game.sudden?'先得2分':fmtClock(game.gameClock), poss=game.dead?-1:game.off, bo=[inBonus(0),inBonus(1)];
  const key=[DPR,tw,game.score,clk,on?s:'-',poss,game.timeouts,game.teamFouls,bo,game.quarter,game.sudden,warn].join('|'); if(key===B.key) return B; B.key=key;
  if(!B.c) B.c=document.createElement('canvas'); const D=Math.max(2,DPR), cw=Math.ceil(w*D), ch=Math.ceil(H1*D); if(B.c.width!==cw||B.c.height!==ch){ B.c.width=cw; B.c.height=ch; } B.w=w; B.h=H1;
  const g=B.c.getContext('2d'); g.setTransform(D,0,0,D,0,0); g.clearRect(0,0,w,H1);
  for(let t=0;t<2;t++){ const T=TEAMS[t], X=v=>t?w-v:v; g.save();
    g.beginPath(); g.moveTo(X(K),0); g.lineTo(X(tw+K*.5),0); g.lineTo(X(tw-K*.5),h); g.lineTo(X(0),h); g.closePath(); g.clip();
    g.fillStyle='#0b0d14'; g.fillRect(0,0,w,h); let q=g.createLinearGradient(X(0),0,X(tw),0); q.addColorStop(0,T.color); q.addColorStop(.50,T.dark); q.addColorStop(1,'rgba(11,13,20,.15)'); g.fillStyle=q; g.fillRect(0,0,w,h);
    q=g.createLinearGradient(0,0,0,h); q.addColorStop(0,'rgba(255,255,255,.18)'); q.addColorStop(.48,'rgba(255,255,255,.02)'); q.addColorStop(.50,'rgba(0,0,0,.08)'); q.addColorStop(1,'rgba(0,0,0,.24)'); g.fillStyle=q; g.fillRect(0,0,w,h);
    (t?wolfSign:flameSign)(g,X(23),h/2-.3,t?25:27); g.textAlign=t?'right':'left'; g.textBaseline='middle'; g.fillStyle='#fff'; g.font=`800 14px ${FONT}`; g.fillText(T.name,X(39),13.2);
    const n=full?7:1, a=full?3.8:12, d=full?1.8:0; for(let k=0;k<n;k++){ g.fillStyle=k<game.timeouts[t]?'rgba(255,255,255,.92)':'rgba(255,255,255,.24)'; const x=39+k*(a+d); g.fillRect(t?w-x-a:x,24.4,a,2.4); }   // timeouts left
    g.font=`700 9px ${FONT}`; g.fillStyle=bo[t]?HUD.gold:'rgba(255,255,255,.72)'; g.fillText(bo[t]?'罚球':'犯'+game.teamFouls[t],X(full?71:56),full?14:26);
    if(poss===t){ q=g.createLinearGradient(X(0),0,X(tw),0); q.addColorStop(0,HUD.gold); q.addColorStop(1,'#fff3cf'); g.fillStyle=q; g.fillRect(0,h-2.6,w,2.6); }
    const sc=String(game.score[t]), z=sc.length>2?26:30; g.fillStyle='rgba(0,0,0,.45)'; hudDigits(g,sc,X(tw-10),h/2+z*.387,z,t?0:1); g.fillStyle='#fff'; hudDigits(g,sc,X(tw-10),h/2+z*.347,z,t?0:1); g.restore(); }
  // the middle: wider below, so that it carries the shot clock
  const l=tw, r=w-tw, cx=w/2; g.beginPath(); g.moveTo(l+K*.5+1.2,0); g.lineTo(r-K*.5-1.2,0); g.lineTo(r+K*.5-1.2,h); g.lineTo(l-K*.5+1.2,h); g.closePath(); let q=g.createLinearGradient(0,0,0,h); q.addColorStop(0,'#1c212e'); q.addColorStop(1,'#0b0d14'); g.fillStyle=q; g.fill();
  g.textAlign='center'; g.textBaseline='middle'; g.font=`700 9px ${FONT}`; g.fillStyle='rgba(244,241,234,.66)'; g.fillText(full?(game.quarter>4?'加时'+(game.quarter-4):'第'+game.quarter+'节'):game.sudden?'加时':'先得21分',cx,8.8);
  g.fillStyle=warn?HUD.hot:HUD.ivory; if(game.sudden){ g.font=`800 13px ${FONT}`; g.fillText(clk,cx,24); } else hudDigits(g,clk,cx,31.6,23,.5);
  const a=27, b=21; g.beginPath(); g.moveTo(cx-a,h+1.2); g.lineTo(cx+a,h+1.2); g.lineTo(cx+b,h+HUD_TAB+1.2); g.lineTo(cx-b,h+HUD_TAB+1.2); g.closePath(); g.fillStyle=hot?'#d32a1c':'rgba(11,13,20,.94)'; g.fill(); g.fillStyle=hot?'#fff':'#ffb02e'; hudDigits(g,on?String(s):'--',cx,h+HUD_TAB-2.4,18,.5);
  return B;
}
function hudVeil(x,y,w,h){   // the ball flies behind the score: it lets him through for that moment
  const b=game.ball, t=game.time, d=clamp(t-(HUD.vt??t),0,.1); HUD.vt=t; let on=0; if(b&&!b.holder&&b.state!=='dead'&&ballMesh){ const q=ballMesh.position, p=project3(q.x,q.y,q.z); if(p&&p.x>x-10&&p.x<x+w+10&&p.y<y+h+14&&p.y>-30) on=p.y<y+h+8||Math.abs(p.x-W/2)<40&&p.y<y+h+HUD_TAB+8?1:0; }
  HUD.veil=clamp((HUD.veil||0)+(on?d*9:-d*4),0,1); return 1-.74*HUD.veil;
}
function hudClear(k,x,y,w,h){   // the same for a line of text k
  const b=game.ball, t=game.time, V=HUD.vl||(HUD.vl={}), o=V[k]||(V[k]={v:0,t}), d=clamp(t-o.t,0,.1); o.t=t; let on=0; if(b&&!b.holder&&b.state!=='dead'&&ballMesh){ const q=ballMesh.position, p=project3(q.x,q.y,q.z); on=p&&p.x>x-10&&p.x<x+w+10&&p.y>y-10&&p.y<y+h+10?1:0; }
  o.v=clamp(o.v+(on?d*9:-d*4),0,1); return 1-.74*o.v;
}
function drawScore(y){   // gives back its lower edge
  const g=ctx, B=hudBoard(), x=Math.round(W/2-B.w/2), now=game.time, tw=hudTeamW(), h=HUD_H, V=hudVeil(x,y,B.w,h); g.save(); g.globalAlpha=V; g.drawImage(B.c,x,y,B.w,B.h); g.globalAlpha=1;
  const hot=game.shotClock<=5&&!game.dead&&(!game.full||game.gameClock>game.shotClock), ph=game.shotClock%1; if(hot&&ph>.55){ g.globalAlpha=(ph-.55)*1.6*V; g.fillStyle='#fff'; g.beginPath(); g.moveTo(W/2-27,y+h+1.2); g.lineTo(W/2+27,y+h+1.2); g.lineTo(W/2+21,y+h+HUD_TAB+1.2); g.lineTo(W/2-21,y+h+HUD_TAB+1.2); g.closePath(); g.fill(); g.globalAlpha=1; }   // flashes with the beeps
  for(let t=0;t<2;t++){ const s=game.score[t]; if(s!==HUD.sc[t]){ if(s>HUD.sc[t]&&now>.5) HUD.pop[t]={t:now,n:s-HUD.sc[t]}; HUD.sc[t]=s; }
    const P=HUD.pop[t]; if(!P) continue; const u=now-P.t; if(!(u>=0)||u>1.9){ HUD.pop[t]=null; continue; } const X=v=>t?x+B.w-v:x+v;   // points: a light runs over the side that scored and a gold tag drops out of it
    if(u<.7){ g.save(); g.beginPath(); g.moveTo(X(9),y); g.lineTo(X(tw+4.5),y); g.lineTo(X(tw-4.5),y+h); g.lineTo(X(0),y+h); g.closePath(); g.clip(); const v=tw*1.5*smooth(u/.7)-24, q=g.createLinearGradient(X(v-28),0,X(v+28),0); q.addColorStop(0,'rgba(255,255,255,0)'); q.addColorStop(.5,'rgba(255,255,255,.80)'); q.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle=q; g.fillRect(x,y,B.w,h); g.restore(); }
    const e=smooth(u/.22), a=e*(1-smooth((u-1.5)/.35)), ty=y+h+1.5-17*(1-e), cx=X(tw-23); g.save(); g.beginPath(); g.rect(x-20,y+h+1.2,B.w+40,40); g.clip(); g.globalAlpha=a; hudClip(g,cx-21,ty,42,20,5); g.fillStyle=HUD.gold; g.fill(); g.fillStyle='#1a1205'; hudDigits(g,'+'+P.n,cx+(t?1:0),ty+16,18,.5); g.restore(); }
  g.restore(); return y+h+HUD_TAB+1;
}

// ---------- the opening: who plays whom ----------
// Each name arrives with the light on its side (look.js): the red one, then the blue one, and both leave as the lamps of the hall come on, so the emblems on the floor stay in view before and the first pass after.
function drawLineup(u){   // u: seconds since the opening shot began
  const at=[INTRO.mid+.15,INTRO.mid+.95], I=at.map(t=>smooth((u-t)/.42)), o=smooth((u-INTRO.rows-.35)/.4), a=I[0]*(1-o); if(!(a>.004)) return; const g=ctx, h=56, w=Math.min(250,W*.27), one=game.size===1, y=Math.round(Math.min(H*.70,H-SAFE.b-h-(one?36:64))), cx=W/2, k=h*.26, gap=31; g.save(); g.textBaseline='middle';
  for(let t=0;t<2;t++){ const TM=TEAMS[t], off=(1-I[t])*150+o*70, x0=t?cx+gap+off:cx-gap-w-off, a=I[t]*(1-o); if(!(a>.004)) continue; g.globalAlpha=a; g.save(); hudClip(g,x0,y,w,h,k); g.clip(); g.fillStyle='#0b0d14'; g.fillRect(x0-2,y,w+4,h); const X=v=>t?x0+w-v:x0+v; let q=g.createLinearGradient(X(0),0,X(w),0); q.addColorStop(0,TM.color); q.addColorStop(.6,TM.dark); q.addColorStop(1,'rgba(11,13,20,.35)'); g.fillStyle=q; g.fillRect(x0-2,y,w+4,h);
    q=g.createLinearGradient(0,y,0,y+h); q.addColorStop(0,'rgba(255,255,255,.18)'); q.addColorStop(.5,'rgba(255,255,255,0)'); q.addColorStop(1,'rgba(0,0,0,.28)'); g.fillStyle=q; g.fillRect(x0-2,y,w+4,h);
    g.save(); g.globalAlpha=a*.16; (t?wolfSign:flameSign)(g,X(w*.80),y+h*.52,h*1.7); g.restore(); (t?wolfSign:flameSign)(g,X(38),y+h/2,t?40:43);
    const p=one&&game.teams[t]&&game.teams[t][0]; g.textAlign=t?'right':'left'; g.fillStyle='#fff'; g.font=`800 23px ${FONT}`; g.fillText(p?p.name:TM.name,X(70),y+h*.40); g.fillStyle='rgba(255,255,255,.80)'; g.font=`italic 800 14px ${HUD.num}`; g.fillText(p?'NO. '+p.num:(TM.word||(TM.cloth&&TM.cloth.word)||''),X(70),y+h*.76); g.restore();
    if(!one&&game.teams[t]){ const F=game.teams[t].slice(0,game.size), y2=y+h+6, h2=24, nf=`italic 800 13px ${HUD.num}`, tf=`700 11.5px ${FONT}`, b=smooth((u-at[t]-.30)/.25)*a, M=F.map(q=>{ g.font=nf; const n=g.measureText(''+q.num).width; g.font=tf; return [n,g.measureText(q.name).width]; }), L=M.reduce((s,m)=>s+m[0]+m[1]+18,0); let x=t?x0-2:x0+w-L-10;   // who starts, one name after the other
      g.globalAlpha=b; hudClip(g,x,y2,L+12,h2,h2*.26); g.fillStyle=`rgba(${HUD.ink},.80)`; g.fill(); g.fillStyle=TM.color; g.fillRect(x+h2*.26,y2,L+12-h2*.26,2); x+=14; g.textAlign='left';
      F.forEach((q,i)=>{ const e=smooth((u-at[t]-.42-i*.08)/.22), d=(1-e)*(t?12:-12); g.globalAlpha=b*e; g.font=nf; g.fillStyle=HUD.gold; g.fillText(''+q.num,x+d,y2+h2/2+1.5); g.font=tf; g.fillStyle='#fff'; g.fillText(q.name,x+d+M[i][0]+4,y2+h2/2+1); x+=M[i][0]+M[i][1]+18; }); } }
  const v=smooth((u-at[1]-.22)/.25), s=.8+.2*v; g.globalAlpha=v*(1-o); g.translate(cx,y+h/2); g.scale(s,s); hudClip(g,-27,-h/2,54,h,k); g.fillStyle=HUD.gold; g.fill(); g.fillStyle='#1a1205'; g.font=`italic 800 28px ${HUD.num}`; g.textAlign='center'; g.fillText('VS',-1,1.5); g.scale(1/s,1/s); g.translate(-cx,-(y+h/2));
  const l=smooth((u-at[1]-.45)/.3)*(1-o); if(l>.01) hudPlate(game.full?'全场 5 对 5  ·  四节  ·  NBA 规则':`半场 ${game.size} 对 ${game.size}  ·  先得 21 分`,cx,y+h+(one?8:36),{size:12,h:24,a:l,bg:`rgba(${HUD.ink},.78)`}); g.restore();
}

// ---------- what both sides are playing: shown when it changes, then out of the way ----------
function drawCalls(top){
  if(game.size<2) return; const P=game.play, my=P&&P.team===0?PLAYS[P.type]:game.pending[0]?PLAYS[game.pending[0]]+' · 待':null, L=game.off===0?[['进攻',my||'自由进攻',1],['对手',SCHEMES[game.defScheme[1]]]]:[['防守',SCHEMES[game.defScheme[0]],1],['对手',P&&P.team===1?PLAYS[P.type]:'自由进攻']];
  const S=HUD.strip, key=L.map(l=>l[1]).join()+game.off, now=game.time; if(key!==S.key){ S.key=key; S.t=now; } if(now<S.t) S.t=now; const age=now-S.t, hold=my&&game.off===0?99:4.5, a=Math.min(smooth(age/.25),1-smooth((age-hold)/.5)); if(!(a>.01)) return;
  const g=ctx; g.save(); g.globalAlpha=a; let x=SAFE.l+12-10*(1-smooth(age/.25)); const y=top+44, h=21; g.textBaseline='middle'; g.textAlign='left';
  for(const [k,v,me] of L){ g.font=`700 9.5px ${FONT}`; const w0=g.measureText(k).width+14; g.font=`700 11.5px ${FONT}`; const w1=g.measureText(v).width+16; hudClip(g,x,y,w0+w1,h,5); g.fillStyle=`rgba(${HUD.ink},.76)`; g.fill(); hudClip(g,x,y,w0,h,5); g.fillStyle=me?HUD.gold:'rgba(244,241,234,.20)'; g.fill();
    g.font=`700 9.5px ${FONT}`; g.fillStyle=me?'#1a1205':HUD.ivory; g.fillText(k,x+7.6,y+h/2+.5); g.font=`700 11.5px ${FONT}`; g.fillStyle=HUD.ivory; g.fillText(v,x+w0+4.5,y+h/2+.5); x+=w0+w1+3; }
  g.restore();
}

// ---------- energy: a line under the man you control, and a quiet list of the team at the side ----------
function staColor(f){ return f>0.6?'#36d27a':f>0.3?'#ffc93d':'#ff5a3a'; }
function drawStamina(){
  const u=game.user, g=ctx; if(!u||game.auto||game.mode!=='game') return; const blink=p=>p.exh&&Math.sin(game.time*14)>0;
  const mp=project3(u.rx??u.x,0,u.rz??u.z); if(mp){ const f=staF(u), mx=u.staMax/100, w=44, x=mp.x-w/2, y=mp.y+11; hudClip(g,x-2.5,y-1.7,w+5,6.4,1.7); g.fillStyle=`rgba(${HUD.ink},.70)`; g.fill(); hudClip(g,x,y,w*mx,3,.8); g.fillStyle='rgba(255,255,255,.18)'; g.fill(); if(f>.02){ hudClip(g,x,y,w*Math.min(1,f),3,.8); g.fillStyle=blink(u)?'#fff':staColor(f); g.fill(); } }
  // the list: everybody while the game stands, else only who is tired or close to fouling out
  const T=game.teams[0], x0=SAFE.l+13, y0=SAFE.t+(game.size>1?78:56), rh=16.5, now=performance.now(), dt=Math.min(.1,(now-(HUD.lt||now))/1000), all=game.dead||game.ft||game.inb||game.jb||game.time<5, k=1-Math.exp(-dt*7); HUD.lt=now; let y=y0+2.5, sum=0; g.save(); g.textBaseline='middle';
  const bh=game.inb?game.inb.p:game.ball.holder, bp=bh?project3(bh.rx??bh.x,bh.h*.6+(bh.y||0),bh.rz??bh.z):null; HUD.rowA+=((bp&&bp.x>x0-26&&bp.x<x0+158&&bp.y>y0-30&&bp.y<y0+T.length*rh+34?0:1)-HUD.rowA)*k;   // nobody may have the ball behind the list
  T.forEach((p,i)=>{ const v=HUD.row[i]=(HUD.row[i]||0)+((all||staF(p)<.42||p.pf>=4&&game.full?1:0)-(HUD.row[i]||0))*k; sum+=v; }); if(sum>.05){ const q=g.createLinearGradient(x0,0,x0+142,0); q.addColorStop(0,`rgba(${HUD.ink},.70)`); q.addColorStop(.70,`rgba(${HUD.ink},.46)`); q.addColorStop(1,`rgba(${HUD.ink},0)`); g.fillStyle=q; g.globalAlpha=Math.min(1,sum)*HUD.rowA; g.fillRect(x0-3,y0,145,sum*rh+5); }
  T.forEach((p,i)=>{ const v=HUD.row[i]; if(v<.03) return; const me=p===u; y+=rh*v; const Y=y-rh/2; g.globalAlpha=v*v*HUD.rowA; if(me){ g.fillStyle=HUD.gold; g.fillRect(x0-3,Y-rh/2+1.5,2.6,rh-3); } g.fillStyle=me?HUD.gold:'rgba(244,241,234,.74)'; hudDigits(g,String(p.num),x0+17,Y+4.9,14,1); g.textBaseline='middle'; g.textAlign='left'; g.font=`${me?700:600} 11px ${FONT}`; g.fillStyle=me?'#fff':'rgba(244,241,234,.90)'; g.fillText(p.name,x0+23,Y+.5);
    if(p.pf>=3){ g.font=`700 9px ${FONT}`; g.fillStyle=p.pf>=5?HUD.hot:HUD.gold; g.fillText('犯'+p.pf,x0+120,Y+.5); }
    const f=staF(p), bx=x0+74, w=40; g.fillStyle='rgba(255,255,255,.18)'; g.fillRect(bx,Y-1.3,w*p.staMax/100,2.8); g.fillStyle=blink(p)?'#fff':staColor(f); g.fillRect(bx,Y-1.3,w*Math.max(.02,f),2.8); });
  g.restore(); brHUD(x0-3,y0+sum*rh+(sum>.05?10:0));
}

// ---------- marks on the floor ----------
// Under the man you control a thin gold ring whose tip shows where he faces; a blue one under the man who would get the pass, an orange one under the man who sets the screen.
// In front of the shooter an arc of light: a defender inside it takes from his green zone. Its colour says how much.
const MARK={all:[],col:new THREE.Color()};
function markMesh(n,size,paint,o){ const c=document.createElement('canvas'); c.width=c.height=n; paint(c.getContext('2d'),n); const m=new THREE.Mesh(new THREE.PlaneGeometry(size,size),new THREE.MeshBasicMaterial({map:canvasTex(c),transparent:true,opacity:1,depthWrite:false})); m.rotation.x=-Math.PI/2; m.position.y=.0115; m.renderOrder=2; m.visible=false; m.layers.set(L_MAIN); o.add(m); MARK.all.push(m); return m; }
function marksBuild(root){
  const ring=(tip)=>(g,n)=>{ const c=n/2, R=n*.31; g.lineCap='butt'; g.strokeStyle='#fff'; g.shadowColor='#fff'; g.shadowBlur=n*.055; g.globalAlpha=.55; g.lineWidth=n*.012; g.beginPath(); g.arc(c,c,R,tip?.42:0,Math.PI*2-(tip?.42:0)); g.stroke(); g.shadowBlur=0; g.globalAlpha=1; g.lineWidth=n*.026; g.beginPath(); g.arc(c,c,R,tip?.42:0,Math.PI*2-(tip?.42:0)); g.stroke(); g.globalAlpha=.42; g.lineWidth=n*.008; g.beginPath(); g.arc(c,c,R*.86,0,7); g.stroke();
    if(tip){ g.globalAlpha=1; g.fillStyle='#fff'; g.beginPath(); g.moveTo(c+R*1.50,c); g.lineTo(c+R*.98,c-R*.36); g.lineTo(c+R*1.13,c); g.lineTo(c+R*.98,c+R*.36); g.closePath(); g.fill(); } };
  MARK.user=markMesh(256,1.56,ring(true),root); MARK.pass=markMesh(192,1.30,ring(false),root); MARK.screen=markMesh(192,1.42,ring(false),root); MARK.user.material.color.set(0xffc648); MARK.pass.material.color.set(0x4da3ff); MARK.screen.material.color.set(0xff8a1a);
  const S=ZONE_R*2.12; MARK.zone=markMesh(384,S,(g,n)=>{ const D=g.createImageData(n,n), d=D.data; for(let y=0,i=0;y<n;y++) for(let x=0;x<n;x++,i+=4){ const X=(x+.5-n/2)*S/n, Y=(y+.5-n/2)*S/n, r=Math.hypot(X,Y), a=Math.abs(Math.atan2(Y,X)); d[i]=d[i+1]=d[i+2]=255; if(r>ZONE_R*1.05||a>ZONE_HALF) continue; const e=smooth((ZONE_HALF-a)/.55), q=(r-ZONE_R*.985)/.026, u=(r-ZONE_R)/.30; d[i+3]=255*Math.min(1,e*(.95*Math.exp(-q*q)+(r<ZONE_R?.26*Math.exp(-u*u)+.13*smooth((r-.8)/1.3):0))); } g.putImageData(D,0,0); },root);
  MARK.lane=markMesh(8,1,()=>{},root); { const c=document.createElement('canvas'); c.width=128; c.height=152; const g=c.getContext('2d'); g.fillStyle='rgba(255,255,255,.34)'; g.fillRect(0,0,128,152); g.fillStyle='#fff'; g.fillRect(0,0,3,152); g.fillRect(125,0,3,152); g.fillRect(0,149,128,3); MARK.lane.geometry=new THREE.PlaneGeometry(4.88,5.79); MARK.lane.material.map=canvasTex(c); MARK.lane.position.set(0,.0095,2.895); }   // the lane lights up while the player's three seconds run out
}
function marksHide(){ for(const m of MARK.all) m.visible=false; }
function marksUpdate(){   // once a picture, after the players have been placed
  marksHide(); const u=game.user, b=game.ball, P=game.play, own=u&&!game.auto, at=(m,p,k=1)=>{ m.visible=true; m.position.x=p.rx??p.x; m.position.z=p.rz??p.z; m.scale.setScalar(k); }; if(!MARK.user||game.mode==='menu'||CUT.on||INTRO.t<INTRO.T&&game.mode==='game') return;
  if(own){ at(MARK.user,u); MARK.user.rotation.z=(u.ryaw??u.yaw)-Math.PI/2; } if(u&&b.holder===u&&game.size>1){ const t=pickPassTarget(u); if(t) at(MARK.pass,t); } if(P&&P.screener&&P.stage!=='roll') at(MARK.screen,P.screener);
  const t=own&&game.mode==='game'?Math.max(u.lane3||0,u.lane3D||0):0, on=clamp((t-.9)/.5,0,1), L=MARK.lane; if(on>.01){ L.visible=true; L.material.color.set(t>2?0xff2a1e:t>1.5?0xff7a1a:0xffc23a); L.material.opacity=on*(t>2?.62+.3*Math.sin(game.time*16):.5); }
  if(!own||b.state==='dead'||game.ft&&!game.ft.live) return; const mine=b.holder===u&&(u.state==='idle'||u.state==='move'||u.state==='shoot'||u.state==='layup'), who=mine?u:game.mode==='game'&&b.holder&&b.holder.team!==u.team?b.holder:null; if(!who) return;   // the other side's shooter has one too, so that you know where to stand
  const Z=MARK.zone, x=who.rx??who.x, z=who.rz??who.z, lv=game.mode==='game'?contestInfo(who,who.x,who.z).level:0; at(Z,who); Z.rotation.z=Math.atan2(-(RIM.z-z),RIM.x-x); MARK.col.set(CONTEST[lv].color).convertSRGBToLinear(); if(MARK.was===who) Z.material.color.lerp(MARK.col,.18); else Z.material.color.copy(MARK.col); MARK.was=who; Z.material.opacity=(mine?.80:.42)+(lv>=3?.2*Math.sin(game.time*9):0);
}

// ---------- how closely the man with the ball is guarded ----------
let pillA=0;   // the bars over the other side's man are only there while somebody bothers him
function drawContestPill(){
  const u=game.user, b=game.ball, g=ctx; if(!u||game.auto||game.mode!=='game'||b.state==='dead'||game.ft&&!game.ft.live) return; let who=null;
  if(b.holder===u&&(u.state==='idle'||u.state==='move'||u.state==='shoot')) who=u; else if(b.holder&&b.holder.team!==u.team) who=b.holder; if(!who) return;
  const ci=contestInfo(who,who.x,who.z), C=CONTEST[ci.level], mp=project3(who.rx??who.x,headY(who)+(who===u?.52:.40),who.rz??who.z); if(!mp) return; const own=who===u; pillA+=((own?.96:ci.level?.72:0)-pillA)*.2; if(pillA<.03) return;
  g.save(); g.globalAlpha*=pillA; g.font=`700 11px ${FONT}`; const tw=own?g.measureText(C.name).width+5:0, w=26+tw+10, x=mp.x-w/2, y=mp.y-9; hudClip(g,x,y,w,18,4.6); g.fillStyle=`rgba(${HUD.ink},.76)`; g.fill();
  for(let i=0;i<4;i++){ const h=4+i*2; hudClip(g,x+7+i*5.6,y+13.8-h,4,h,.9*h/6); g.fillStyle=i<ci.level?C.color:'rgba(255,255,255,.22)'; g.fill(); }
  if(own){ g.textAlign='left'; g.textBaseline='middle'; g.fillStyle=ci.level?'#fff':C.color; g.fillText(C.name,x+33,y+9.5); } g.restore();
}

// ---------- team-mates outside the picture ----------
// The lens stays close to the ball. For a team-mate it leaves out, a small plate with his number stands at the edge of the picture and points to him; the blue one would get the pass.
function drawOut(){
  const u=game.user, h=game.ball.holder, g=ctx, on=u&&!game.auto&&game.mode==='game'&&game.size>1&&h&&h.team===u.team&&game.ball.state!=='dead'&&!(game.ft&&!game.ft.live), to=on&&h===u?pickPassTarget(u):null, L=SAFE.l+24, R=W-SAFE.r-24, T0=SAFE.t+HUD_H+HUD_TAB+30, B0=H-SAFE.b-20, now=performance.now(), k=1-Math.exp(-Math.min(.1,(now-(HUD.ot||now))/1000)*9), S=[]; HUD.ot=now;
  for(const p of to?[to,...game.teams[0].filter(q=>q!==to)]:game.teams[0]){ const M=p.hudOut||(p.hudOut={a:0,x:0,y:0}), q=on&&p!==h&&p.onCourt!==false?project3(p.rx??p.x,p.h*.62+(p.y||0),p.rz??p.z):null, out=q&&(q.x<SAFE.l||q.x>W-SAFE.r||q.y<0||q.y>H-6); M.a+=((out?1:0)-M.a)*k; if(M.a<.04) continue;
    if(q&&(out||M.a>.3)){ let x=clamp(q.x,L,R), y=clamp(q.y,T0,B0); if(x<W*.27) y=Math.min(y,H*.46); else if(x>W*.80) y=Math.min(y,H*.54); for(const s of S) if(Math.hypot(s.x-x,s.y-y)<27) y=s.y+(s.y<H*.4?27:-27);
      M.x=x; M.y=y; M.d=Math.atan2(q.y-y,q.x-x); } S.push(M);   // not under the thumbs, and not one over the other
    const c=p===to?'#4da3ff':'rgba(244,241,234,.85)', r=11.5; g.save(); g.globalAlpha*=M.a*(p===to?1:.82); g.translate(M.x,M.y); g.beginPath(); g.moveTo(Math.cos(M.d)*(r+8.5),Math.sin(M.d)*(r+8.5)); g.lineTo(Math.cos(M.d+.55)*(r+1),Math.sin(M.d+.55)*(r+1)); g.lineTo(Math.cos(M.d-.55)*(r+1),Math.sin(M.d-.55)*(r+1)); g.closePath(); g.fillStyle=c; g.fill();
    g.beginPath(); g.arc(0,0,r,0,7); g.fillStyle=`rgba(${HUD.ink},.84)`; g.fill(); g.lineWidth=2; g.strokeStyle=c; g.stroke(); g.fillStyle='#fff'; hudDigits(g,String(p.num),0,5.3,15,.5); g.restore(); }
}

// ---------- the shot meter ----------
// A slim glass tube beside the shooter. The green part is as wide as the defence leaves it right now; what the defender has taken from it glows in the colour of the contest.
function drawMeter(u){
  const m=u.meter, mp=m&&project3(u.x,u.y+u.h*0.95,u.z); if(!mp) return; const g=ctx, bh=Math.max(108,H*.27), bw=15, good=m.res==='perfect', pop=good?1+.12*Math.max(0,1-m.t/.25):1; if(!m.side){ const o=nearestOpp(u).p, op=o&&project3(o.x,o.h*.6,o.z); m.side=op&&op.x>mp.x?-1:1; }   // on the side where the defender is not
  const gap=Math.max(40,.5*mp.s), x=m.side>0?mp.x+gap:mp.x-gap-bw, y=Math.max(SAFE.t+HUD_H+HUD_TAB+18,mp.y-bh/2), scale=1.32, w=(m.win||.05)/m.span, z0=(1-w)/scale, z1=(1+w)/scale, Y=v=>y+bh*(1-clamp(v,0,1)), mid=(Y(z0)+Y(z1))/2, gh=Math.max(2,Y(z0)-Y(z1)), f=clamp(m.fill/scale,0,1), top=y+bh*(1-f);
  g.save(); if(pop>1){ g.translate(x+bw/2,y+bh/2); g.scale(pop,pop); g.translate(-x-bw/2,-y-bh/2); }
  g.fillStyle=`rgba(${HUD.ink},.80)`; rr(x-4,y-4,bw+8,bh+8,(bw+8)/2); g.fill(); g.lineWidth=1; g.strokeStyle='rgba(255,255,255,.30)'; g.stroke(); g.save(); rr(x,y,bw,bh,bw/2); g.clip(); g.fillStyle='rgba(255,255,255,.09)'; g.fillRect(x,y,bw,bh);
  const wide=greenFor(u,0)/m.span/scale, col=CONTEST[m.level||0].color; if(!u.ftShot&&m.level>0&&!m.res){ g.globalAlpha=.38; g.fillStyle=col; g.fillRect(x,Y(1/scale+wide),bw,Math.max(0,Y(z1)-Y(1/scale+wide))); g.fillRect(x,Y(z0),bw,Math.max(0,Y(1/scale-wide)-Y(z0))); g.globalAlpha=1; }
  let q=g.createLinearGradient(0,y+bh,0,top); if(m.res){ const c=good?'#36e07e':m.res==='ok'?'#ffc93d':'#ff5a4a'; q.addColorStop(0,c); q.addColorStop(1,c); } else { q.addColorStop(0,'rgba(255,255,255,.30)'); q.addColorStop(1,'rgba(255,255,255,.95)'); } g.fillStyle=q; g.fillRect(x,top,bw,bh*f); g.restore();
  g.shadowColor='rgba(54,226,128,.95)'; g.shadowBlur=(good?20:9)*DPR; q=g.createLinearGradient(0,mid-gh/2,0,mid+gh/2); q.addColorStop(0,'#8dffc0'); q.addColorStop(.5,'#2ddc79'); q.addColorStop(1,'#8dffc0'); g.globalAlpha=m.res&&!good?.55:.96; g.fillStyle=q; rr(x-3,mid-gh/2,bw+6,gh,Math.min(3,gh/2)); g.fill(); g.shadowBlur=0; g.globalAlpha=1;
  if(!m.res){ g.fillStyle='#fff'; rr(x-7,top-2,bw+14,4,2); g.fill(); }   // where the meter stands now
  if(good&&m.t<.45){ const k=m.t/.45; g.globalAlpha=(1-k)*.8; g.lineWidth=3*(1-k)+.5; g.strokeStyle='#8dffc0'; rr(x-4-18*k,y-4-18*k,bw+8+36*k,bh+8+36*k,(bw+8+36*k)/2); g.stroke(); }
  g.restore();
}

// ---------- messages ----------
function drawBanner(){
  const b=game.banner; if(!b) return; const i=smooth(b.t/.18), a=Math.max(0,Math.min(i,(b.dur-b.t)*4)), t=b.text, own=t.includes(TEAMS[0].name)?0:t.includes(TEAMS[1].name)?1:-1; hudPlate(t,W/2-26*(1-i),bannerY()-17,{size:17.5,weight:800,h:34,a,bg:`rgba(${HUD.ink},.86)`,edge:own<0?HUD.gold:TEAMS[own].color,col:'#fff'});
}
function bannerY(){ return SAFE.t+90+(game.mode==='game'&&(game.needClear&&game.off===0&&game.ball.state==='held')?27:0); }
function drawFloat(f){   // words that rise where something happened: they jump in, lean a little and fade
  const p=project3(f.x,f.y+f.t*.6,f.z); if(!p) return; const lo=Math.abs(p.x-W/2)>W*.20?SAFE.t+64:game.banner?bannerY()+34:game.ft||game.inb||game.jb||game.shotFoul?SAFE.t+112:SAFE.t+84, g=ctx, s=1+.45*(1-smooth(f.t/.13)); p.y=Math.max(p.y,lo);   // never over the board or over a message
  g.save(); g.globalAlpha*=Math.min(smooth(f.t/.07),f.t<1?1:Math.max(0,1-(f.t-1)/.4)); g.translate(p.x,p.y); g.transform(s,0,-.17*s,s,0,0); g.font=`800 ${f.size}px ${FONT}`; g.textAlign='center'; g.textBaseline='middle'; g.lineJoin='round'; g.lineWidth=Math.max(2.6,f.size*.17); g.strokeStyle='rgba(9,11,17,.70)'; g.strokeText(f.text,0,1); g.fillStyle=f.color; g.fillText(f.text,0,0); g.restore();
}
function hudGlyph(g,x,y,a,r=6){ g.save(); g.translate(x,y); g.rotate(a*Math.PI/180); g.beginPath(); g.moveTo(0,-r); g.lineTo(r*.78,r*.15); g.lineTo(r*.27,r*.15); g.lineTo(r*.27,r); g.lineTo(-r*.27,r); g.lineTo(-r*.27,r*.15); g.lineTo(-r*.78,r*.15); g.closePath(); g.fill(); g.restore(); }
function drawGestureHint(on){   // which way to swipe for which move: one line at the lower edge. In a game it goes after half a minute with the ball, it lies over the feet of those who stand in front
  const G=HUD.gh, now=performance.now(), dt=Math.min(.1,(now-(G.at||0))/1000); G.at=now; if(game.time<G.gt) G.t=0; G.gt=game.time; if(on) G.t+=dt; G.a+=((on&&(game.mode==='practice'||G.t<30)?1:0)-G.a)*(1-Math.exp(-dt*(on?9:14))); if(G.a<.02) return;
  const L=[['迟疑',0],['胯下',45],['变向',90],['背后',135],['后撤',180],['转身',-1],['试探',-2]], g=ctx, cw=48, w=L.length*cw+18, x=clamp(W*.50-w/2,W*.27,W-SAFE.r-212-w), y=H-SAFE.b-32; g.save(); g.globalAlpha*=.92*G.a; hudClip(g,x,y,w,24,6.5); g.fillStyle=`rgba(${HUD.ink},.66)`; g.fill(); g.textAlign='left'; g.textBaseline='middle';
  L.forEach(([t,a],i)=>{ const X=x+16+i*cw, Y=y+12; g.fillStyle=HUD.gold; g.strokeStyle=HUD.gold; g.lineWidth=1.7; if(a>=0) hudGlyph(g,X,Y,a,5.6); else if(a===-1){ g.beginPath(); g.arc(X,Y,4.5,-.4,4.9); g.stroke(); hudGlyph(g,X+1.4,Y-4.7,95,2.7); } else { g.beginPath(); g.arc(X,Y,2.4,0,7); g.fill(); g.lineWidth=1; g.beginPath(); g.arc(X,Y,4.9,0,7); g.stroke(); } g.font=`700 11px ${FONT}`; g.fillStyle=HUD.ivory; g.fillText(t,X+9,Y+.5); }); g.restore();
}

// ---------- the stick ----------
function drawStick(){
  const g=ctx, R=STICK_R; if(!joy.active&&(HUD.used.move>=3||game.time>8||game.mode==='game'&&game.auto)) return; g.save(); g.lineWidth=1.5;
  if(joy.active){ const dx=joy.x-joy.ox, dy=joy.y-joy.oy, l=Math.hypot(dx,dy), m=Math.min(l,R), ux=l?dx/l:0, uy=l?dy/l:0, kx=joy.ox+ux*m, ky=joy.oy+uy*m, run=!!(game.user&&game.user.desire&&game.user.desire.sprint); let q=g.createRadialGradient(joy.ox,joy.oy,R*.3,joy.ox,joy.oy,R); q.addColorStop(0,'rgba(9,11,17,.10)'); q.addColorStop(1,'rgba(9,11,17,.34)'); g.fillStyle=q; g.beginPath(); g.arc(joy.ox,joy.oy,R,0,7); g.fill(); g.strokeStyle='rgba(255,255,255,.34)'; g.stroke();
    if(l>8){ const a=Math.atan2(uy,ux); g.lineWidth=3; g.lineCap='round'; g.strokeStyle=run?'#ff8a1f':'rgba(255,255,255,.75)'; g.beginPath(); g.arc(joy.ox,joy.oy,R,a-.42,a+.42); g.stroke(); }
    q=g.createRadialGradient(kx-7,ky-9,2,kx,ky,25); if(run){ q.addColorStop(0,'rgba(255,196,120,.98)'); q.addColorStop(1,'rgba(240,104,18,.86)'); } else { q.addColorStop(0,'rgba(255,255,255,.95)'); q.addColorStop(1,'rgba(206,212,224,.62)'); } g.fillStyle=q; g.beginPath(); g.arc(kx,ky,24,0,7); g.fill(); g.lineWidth=1; g.strokeStyle='rgba(255,255,255,.55)'; g.stroke(); if(l>R*.6&&!joy.seen){ joy.seen=true; hudUsed('move',3); } }
  else { const x=SAFE.l+W*.13, y=H-SAFE.b-92, a=.55+.25*Math.sin(game.time*3.2); g.globalAlpha*=a; g.strokeStyle='#fff'; g.setLineDash([5,6]); g.beginPath(); g.arc(x,y,40,0,7); g.stroke(); g.setLineDash([]); g.fillStyle='rgba(255,255,255,.85)'; for(const d of [0,90,180,270]) hudGlyph(g,x+Math.sin(d*Math.PI/180)*26,y-Math.cos(d*Math.PI/180)*26,d,6); g.beginPath(); g.arc(x,y,11,0,7); g.fill(); g.globalAlpha=1; hudPlate('拖动左半屏移动，推到底冲刺',x+26,y+50,{size:11.5,h:22,a:.92}); }
  g.restore();
}

// ---------- the replay: two dark bars, what is shown and who it is ----------
function rpHUD(){
  const E=RP.E; if(!E||RP.on<2) return; const g=ctx, p=E.who, T=TEAMS[p.team], i=RP.on===2?smooth(clamp((RP.clock-.12)/.4,0,1)):1, bar=Math.round(H*.075), s=p.stats, h=48, x=SAFE.l+26, y=H-SAFE.b-bar-h-12, title=E.text||RP_NAME[E.kind]||'精彩回放';
  g.save(); g.textBaseline='middle'; g.fillStyle='#000'; g.fillRect(0,0,W,bar); g.fillRect(0,H-bar,W,bar); g.globalAlpha=i; g.translate((1-i)*-46,0); const S=[[s.pts,'分'],[s.reb,'篮板'],[s.ast,'助攻']]; if(s.blk) S.push([s.blk,'盖帽']); if(s.stl) S.push([s.stl,'抢断']);
  g.font=`800 18px ${FONT}`; const w1=g.measureText(p.name).width; g.font=`700 13px ${FONT}`; const w2=g.measureText(title).width; let w3=0; for(const [n,t] of S){ g.font=`700 18px ${HUD.num}`; w3+=g.measureText(String(n)).width+4; g.font=`600 11px ${FONT}`; w3+=g.measureText(t).width+13; } const nw=54, w=nw+Math.max(w1+w2+24,w3)+34;
  hudClip(g,x,y,w,h,12); g.fillStyle=`rgba(${HUD.ink},.84)`; g.fill(); g.save(); hudClip(g,x,y,nw,h,12); g.clip(); let q=g.createLinearGradient(x,y,x+nw,y+h); q.addColorStop(0,T.color); q.addColorStop(1,T.dark); g.fillStyle=q; g.fillRect(x,y,nw,h); g.restore(); g.textAlign='center'; g.fillStyle='#fff'; g.font=`italic 800 31px ${HUD.num}`; g.fillText(String(p.num),x+nw/2-1,y+h/2+1.5);
  g.textAlign='left'; g.font=`800 18px ${FONT}`; g.fillText(p.name,x+nw+12,y+15.5); g.fillStyle=HUD.gold; g.font=`700 13px ${FONT}`; g.fillText(title,x+nw+12+w1+11,y+16.5);
  let z=x+nw+8; for(const [n,t] of S){ g.fillStyle='#fff'; g.font=`700 18px ${HUD.num}`; g.fillText(String(n),z,y+35); z+=g.measureText(String(n)).width+4; g.fillStyle='rgba(244,241,234,.70)'; g.font=`600 11px ${FONT}`; g.fillText(t,z,y+35); z+=g.measureText(t).width+13; }
  hudPlate('回放',SAFE.l+58,SAFE.t+bar+12,{size:13,weight:800,h:24,bg:'#d32a35',col:'#fff'}); g.restore(); hudPlate('点一下跳过',W-SAFE.r-66,H-SAFE.b-bar-34,{size:11.5,h:22,a:.72*i});
}

// ---------- after the game: the score, the best man, what everybody did ----------
function hudFinal(win){
  const id=k=>document.getElementById(k), S=game.score, all=[0,1].map(t=>game.teams[t].concat(game.bench&&game.bench[t]||[])), worth=s=>s.pts+.4*s.fgm-.7*(s.fga-s.fgm)-.4*(s.fta-s.ftm)+.7*s.reb+.7*s.ast+s.stl+.7*s.blk-.4*s.pf, w=S[0]===S[1]?-1:S[0]>S[1]?0:1; let best=null; for(const T of w<0?all:[all[w]]) for(const p of T) if(!best||worth(p.stats)>worth(best.stats)) best=p;
  const side=t=>`<div class="${w===1-t?'lost':''}" style="background:linear-gradient(${t?270:90}deg,${TEAMS[t].color},${TEAMS[t].dark} 62%,rgba(11,13,20,.9))">${t?`<i>${S[1]}</i><b>${TEAMS[1].name}</b><canvas width="126" height="138"></canvas>`:`<canvas width="126" height="138"></canvas><b>${TEAMS[0].name}</b><i>${S[0]}</i>`}</div>`;
  id('endTitle').innerHTML=side(0)+`<p><strong>${w<0?'平局':win?'胜利':'失利'}</strong>${game.full&&game.quarter>4||game.sudden?'加时结束':'比赛结束'}</p>`+side(1); id('endTitle').querySelectorAll('canvas').forEach((c,t)=>{ const g=c.getContext('2d'); g.scale(3,3); (t?wolfSign:flameSign)(g,21,23,t?38:42); });
  const s=best.stats, L=[[s.pts,'分'],[s.reb,'篮板'],[s.ast,'助攻']]; if(s.stl) L.push([s.stl,'抢断']); if(s.blk) L.push([s.blk,'盖帽']); id('endBest').innerHTML=`<em>本场最佳</em><b>${best.num} 号 ${best.name}</b>`+L.map(([n,k])=>`<u><strong>${n}</strong>${k}</u>`).join('');
  id('boxScore').innerHTML=all.map((T,t)=>`<table class="box" style="--tc:${TEAMS[t].color}"><thead><tr><th>${TEAMS[t].name}</th>${['得分','篮板','助攻','抢断','盖帽','投篮','三分','罚球','犯规'].map(k=>`<th>${k}</th>`).join('')}</tr></thead><tbody>${T.map(p=>{ const s=p.stats, sub=!game.teams[t].includes(p); return `<tr class="${p===best?'best':sub?'sub':''}"><td><i>${p.num}</i>${p.name}</td>${[s.pts,s.reb,s.ast,s.stl,s.blk,s.fgm+'/'+s.fga,s.tpm+'/'+s.tpa,s.ftm+'/'+s.fta,s.pf].map(v=>`<td>${v}</td>`).join('')}</tr>`; }).join('')}</tbody></table>`).join('');
}

// ---------- the buttons ----------
const HUD_ICON={ ball:'<circle cx="12" cy="12" r="8.6"/><path d="M3.4 12h17.2M12 3.4v17.2M6 5.900c3.300 3.200 3.300 9 0 12.200M18 5.900c-3.300 3.200-3.300 9 0 12.200"/>', pass:'<path d="M3 8.500h6M2 12h15M3 15.500h6M13 6.500l5.800 5.500-5.800 5.500"/>', shield:'<path d="M12 3.200l7.200 2.700v5.300c0 4.700-3 8-7.200 9.800-4.200-1.800-7.200-5.100-7.200-9.800V5.900z"/>', auto:'<path d="M12 3.200l7.200 2.700v5.300c0 4.700-3 8-7.200 9.800-4.200-1.800-7.200-5.100-7.200-9.800V5.900z"/><path d="M8.600 12l2.400 2.500 4.600-5"/>',
  man:'<circle cx="12" cy="7.600" r="3.700"/><path d="M4.800 20c.3-4.500 3.200-6.800 7.200-6.800s6.900 2.300 7.200 6.800"/>', hand:'<path d="M7.800 12.500V6.200a1.400 1.400 0 012.800 0V11M10.600 10.500V4.300a1.400 1.400 0 012.800 0V11M13.400 10.500V5.400a1.400 1.400 0 012.800 0V12M16.200 11.500V8.200a1.400 1.400 0 012.800 0V14c0 4.200-2.600 6.900-6.200 6.900-3 0-4.700-1.300-6-4L4.700 13.400a1.500 1.500 0 012.600-1.500l1.600 2.400"/>', swap:'<path d="M4 8.500h14l-3.600-3.600M20 15.500H6l3.600 3.600"/>', bolt:'<path d="M13.500 2.800L5.500 13.400h5.300l-1.300 7.800 8.200-10.800h-5.400z"/>', up:'<path d="M12 20.500V4.500M5.600 10.700L12 4.300l6.400 6.400"/>', back:'<path d="M19 5L6.500 17.500M6 8.500V18h9.500"/>' };
const HUD_USE={'投篮':'ball','罚球':'ball','跳球':'up','起跳':'up','盖帽':'hand','扑球':'hand','要球':'hand','发球':'pass','传球':'pass','切换':'swap','叫掩护':'shield','抢断':'bolt','后撤步':'back','点名':'man','自动防守':'auto'};
function hudButton(el,t){ el.dataset.l=t; const none=!t||t==='—'; el.classList.toggle('off',none); el.innerHTML=none?'':`<svg viewBox="0 0 24 24" aria-hidden="true">${HUD_ICON[HUD_USE[t]]||''}</svg><span>${t}</span>`; }
