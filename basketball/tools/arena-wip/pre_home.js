; { const a=fanMood; fanMood=(...q)=>{ game.cheerT=0; a(...q); }; }
; window.crowdAt=z=>{ const r=Math.random; Math.random=()=>(z-7.5)/8.5; const o=cutCrowd(); Math.random=r; return o; };
; window.crowdTest=(z,fov,y,ty,x=-3,dz=1.5)=>cutSide([0].map(o=>({soft:.5,cheer:1,fov,x,y,z:z+o,mz:.5,at:()=>({x:-13.4,y:ty,z:z+o+dz}),in:.03})));
