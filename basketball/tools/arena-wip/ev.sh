#!/bin/bash
# ev.sh port tag seed at "event" times [mode] [cam json] ; G=1: the floor of glass
export NODE_PATH=/opt/node22/lib/node_modules; cd /tmp/w
PRE='{ const I=INTRO.t; for(let i=0;i<90;i++){ INTRO.t=0; SUBS.t=0; subStep(1); } INTRO.t=I; if(typeof SIT!=="undefined"){ SIT.t=0; sitStep(1); } } window.EV=[[1,()=>{ updateCamera(1/60); syncScene(1/60); gfxRender(renderer,scene,camera3,camS.fx*.6,camS.fz); }],['$4',()=>{ '$5' }]];'
[ -n "$G" ] && PRE="$PRE $(cat pre_glass.js)"
timeout 115 node moment.js $1 $2 ${7:-full} "$6" $3 ${D:-2} "$PRE" "$8" 2>&1 | grep -v GL_INV | tail -4
