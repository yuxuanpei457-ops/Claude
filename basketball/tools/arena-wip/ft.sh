#!/bin/bash
# ft.sh port tag which-team times
export NODE_PATH=/opt/node22/lib/node_modules; cd /tmp/w
PRE='window.KT='$3'; { const I=INTRO.t; for(let i=0;i<90;i++){ INTRO.t=0; SUBS.t=0; subStep(1); } INTRO.t=I; if(typeof SIT!=="undefined"){ SIT.t=0; sitStep(1); } } window.EV=[[1,()=>{ updateCamera(1/60); syncScene(1/60); gfxRender(renderer,scene,camera3,camS.fx*.6,camS.fz); }],[12,()=>{ const T=game.teams[KT]; startFT({o:T.find(p=>![30,2,1].includes(+p.num)),n:2}); }]];'
timeout 110 node moment.js $1 $2 full "${4:-13.2,15.5}" $([ $3 = 0 ] && echo 21 || echo 24) 2 "$PRE" 2>&1 | grep -v GL_INV | tail -4
