// The folds of the uniforms. For a good hundred postures taken from play the cloth of one player was left to settle around his bent body (tools/human/folds). What it did there, how far it stands
// off or sinks in, is kept as one small grey picture per posture, laid out like the uniform. In the game every part of a uniform (a trouser leg, the waist, a shoulder) looks for the four postures
// nearest to its own, also in the mirror, and mixes them. The mixture is drawn thirty times a second, one tile for each player, and there it moves the cloth and turns its light.
'use strict';
const FOLD={ready:false,on:true,K:4,COLS:4,ROWS:3,U:{tFd:{value:null},uFdOn:{value:0}}};
const FOLD_Z=[[3,-1],[4,-1],[0,-1],[1,0],[2,0]];   // left leg, right leg, waist, left shoulder, right shoulder: which joint counts, and whether the waist counts as well. Joints: chest on hips, left and right arm on the chest, left and right leg on the hips
function foldLoad(){   // without it the uniforms keep the plain creases that are painted on them
  const t=humTex('folds.jpg',{linear:true,noMip:true,aniso:1}); t.format=THREE.LuminanceFormat;
  return Promise.all([humGet('folds'),t.ready]).then(([F])=>{ const M=F.meta, q=F.num('q'), n=M.n, E=new Float32Array(2*n*45), sw=[0,2,1,4,3];
    for(let i=0;i<n;i++) for(let j=0;j<5;j++){ const o=(i*5+j)*4, m=(i*5+sw[j])*4; foldMat(q[o],q[o+1],q[o+2],q[o+3],E,(i*2*5+j)*9,1); foldMat(q[m],-q[m+1],-q[m+2],q[m+3],E,((i*2+1)*5+j)*9,1); }   // every posture, and after it the same in the mirror
    Object.assign(FOLD,{M,E,n2:2*n,t,ready:true}); }).catch(e=>console.warn('no folds',e));
}
function foldMat(x,y,z,w,o,i,k){   // a rotation as a matrix, so that distances are simple; k: how far o goes towards it
  const l=Math.SQRT1_2*2/(x*x+y*y+z*z+w*w||1), d=Math.SQRT1_2, s=(j,v)=>{ o[i+j]+=(v-o[i+j])*k; };
  s(0,d-l*(y*y+z*z)); s(1,l*(x*y-z*w)); s(2,l*(x*z+y*w)); s(3,l*(x*y+z*w)); s(4,d-l*(x*x+z*z)); s(5,l*(y*z-x*w)); s(6,l*(x*z-y*w)); s(7,l*(y*z+x*w)); s(8,d-l*(x*x+y*y));
}
function foldRel(a,b,o,i,k){   // b as seen from a
  const x=a.w*b.x-a.x*b.w-a.y*b.z+a.z*b.y, y=a.w*b.y+a.x*b.z-a.y*b.w-a.z*b.x, z=a.w*b.z-a.x*b.y+a.y*b.x-a.z*b.w, w=a.w*b.w+a.x*b.x+a.y*b.y+a.z*b.z; foldMat(x,y,z,w,o,i,k);
}
// The uniform of one character, made ready when it is loaded. Front and back are two pieces: where they are sewn together both have to move alike, so both look at both places (aFold). And the end of
// the jersey that is tucked in hangs on the waistband, a good way down: otherwise one looks through a gap into the man when he bends to the side.
function foldGeo(g){   // -> for every corner the first one that lies in the same place
  const pos=g.attributes.position, uv=g.attributes.uv, nor=g.attributes.normal, p=pos.array, n=pos.count, ix=g.index.array, S=HUM.S.meta, ay=S.atlas[1], jy=S.box.jf[1]-.055, k=uv.normalized?1/65535:1, X=i=>uv.array[i*2]*k, Y=i=>uv.array[i*2+1]*k;
  const at=new Map(), first=new Int32Array(n), f=new Float32Array(n*4), I=v=>Math.round(v*3e4)+33000;
  for(let i=0;i<n;i++){ const q=(I(p[i*3])*66001+I(p[i*3+1]))*66001+I(p[i*3+2]), l=at.get(q); if(l) l.push(i); else at.set(q,[i]); first[i]=l?l[0]:i; }
  for(const l of at.values()){ const a=l[0], b=l.length>1?l[1]:a; let x=0,y=0,z=0; for(const i of l){ f[i*4]=X(a); f[i*4+1]=Y(a); f[i*4+2]=X(b); f[i*4+3]=Y(b); x+=nor.getX(i); y+=nor.getY(i); z+=nor.getZ(i); } if(l.length>1){ const d=127/(Math.hypot(x,y,z)||1); for(const i of l) nor.setXYZ(i,Math.round(x*d),Math.round(y*d),Math.round(z*d)); } }   // stored as whole numbers up to 127
  g.setAttribute('aFold',new THREE.BufferAttribute(f,4));
  const low=i=>Y(i)*ay>jy&&Y(i)*ay<jy+.075, edge=new Map(), end=new Set(), band=[], si=g.attributes.skinIndex.array, sw=g.attributes.skinWeight.array;
  for(let t=0;t<ix.length;t+=3) for(let j=0;j<3;j++){ const a=ix[t+j], b=ix[t+(j+1)%3]; if(low(a)&&low(b)){ const c=first[a], d=first[b], q=Math.min(c,d)*65536+Math.max(c,d); edge.set(q,(edge.get(q)||0)+1); } }
  for(const [q,c] of edge) if(c===1){ end.add(Math.floor(q/65536)); end.add(q%65536); }
  let top=-9; for(let i=0;i<n;i++) if(Y(i)*ay<jy) top=Math.max(top,p[i*3+1]); for(let i=0;i<n;i++) if(Y(i)*ay<jy&&p[i*3+1]>top-.012) band.push(i);
  const old=p.slice(); for(let i=0;i<n;i++){ if(!low(i)||!end.has(first[i])||old[i*3+1]>top+.004) continue; const c=first[i]; let b=-1, m=1e9; for(const j of band){ const d=(old[j*3]-old[c*3])**2+(old[j*3+2]-old[c*3+2])**2; if(d<m){ m=d; b=j; } } if(b<0) continue;
    p[i*3]=old[b*3]-nor.getX(b)/127*.010; p[i*3+1]=top-.012; p[i*3+2]=old[b*3+2]-nor.getZ(b)/127*.010; for(let q=0;q<4;q++){ si[i*4+q]=si[b*4+q]; sw[i*4+q]=sw[b*4+q]; } }
  return first;
}
// Which way is out. In a pleat the corners of the cloth look to all sides, and whatever moved them outwards (the swing of the shorts, the folds) drove them through one another: splinters along the pleats, thorns on
// the hem. So every corner also knows the direction away from the limb it hangs round: what the cloth within a hand's breadth looks to on the whole. It hardly differs from one corner to the next, and the cloth moves as one piece
function loftGeo(g,one){   // one: from foldGeo
  const N=g.attributes.normal, n=N.count, ix=g.index.array, m=ix.length, T=new Int32Array(m), k=new Float32Array(n), W=1.6; let a=new Float32Array(n*3), b=new Float32Array(n*3);
  for(let t=0;t<m;t++){ const v=one[ix[t]]; T[t]=v*3; k[v]+=3; } for(let i=0;i<n;i++){ a[i*3]=N.getX(i); a[i*3+1]=N.getY(i); a[i*3+2]=N.getZ(i); k[i]=k[i]?W/k[i]:0; }
  for(let r=0;r<12;r++){ b.fill(0); for(let t=0;t<m;t+=3){ const u=T[t], v=T[t+1], w=T[t+2], x=a[u]+a[v]+a[w], y=a[u+1]+a[v+1]+a[w+1], z=a[u+2]+a[v+2]+a[w+2]; b[u]+=x; b[u+1]+=y; b[u+2]+=z; b[v]+=x; b[v+1]+=y; b[v+2]+=z; b[w]+=x; b[w+1]+=y; b[w+2]+=z; }
    for(let i=0,j=0;i<n;i++,j+=3) if(k[i]){ const q=k[i]; b[j]=b[j]*q-a[j]*(W-1); b[j+1]=b[j+1]*q-a[j+1]*(W-1); b[j+2]=b[j+2]*q-a[j+2]*(W-1); } const q=a; a=b; b=q; }   // W: every round goes a good way beyond the mean of the neighbours, so that twelve do the work of twenty
  const o=new Int8Array(n*4); for(let i=0;i<n;i++){ const j=one[i]*3, l=127/(Math.hypot(a[j],a[j+1],a[j+2])||1); o[i*4]=Math.round(a[j]*l); o[i*4+1]=Math.round(a[j+1]*l); o[i*4+2]=Math.round(a[j+2]*l); } g.setAttribute('aLoft',new THREE.BufferAttribute(o,4,true));
}
// The arm holes were cut like those of a vest for lifting weights: a hand and a half below the armpit, half the side of the chest bare. A real jersey ends a few fingers below the armpit and lies over the outer edge of the chest.
// under: how far below the armpit the lowest place is (in heights of the man), in, back: how much narrower the hole gets in front and behind, top: how far above its lowest place it is as it was, far: how far from the middle of the man the cloth stays where it is (names and numbers)
const HOLE={under:.028,in:.27,back:.16,top:.120,far:.045};
function holeGeo(g,body,loop,sg,deg,nb,moved){   // loop: the corners along the edge of one arm hole, one after the other; nb: the neighbours of every corner. -> how high the edge now begins, and the skin round about
  const A=g.attributes, P=A.position.array, K=A.aKit.array, KF=K instanceof Uint16Array?65535:255, SI=A.skinIndex.array, SW=A.skinWeight.array, SF=SW instanceof Uint16Array?65535:255, D=body.attributes, B=D.position.array, H=D.normal.data.array, BI=D.skinIndex.array, BW=D.skinWeight.array, zc=.015, U=1.98, n=P.length/3, l=loop.length;
  const st=(a,b,x)=>{ x=clamp((x-a)/(b-a),0,1); return x*x*(3-2*x); }; let lo=9, low=0; for(const v of loop) if(P[v*3+1]<lo){ lo=P[v*3+1]; low=v; } const top=lo+HOLE.top, ang=v=>Math.atan2(P[v*3+2]-zc,P[v*3]*sg), tm=ang(low);
  // the skin round about, sorted into boxes: how high a place lies above it, which way is out, and what it hangs on
  const limb=e=>e>11&&e<16||e>33&&e<38, cell=.016, NX=9, NY=20, NZ=16, y0=lo-.130, z0=-.115, at=new Int32Array(NX*NY*NZ+1), box=new Int32Array(B.length/3).fill(-1), side=[]; let pit=9;
  for(let i=0,j=0;i<B.length;i+=3,j++){ const x=B[i]*sg, y=B[i+1], z=B[i+2]; if(x<.02||x>.125||y<lo-.125||y>top+.06) continue; let h=0; for(let e=j*4;e<j*4+4;e++) if(limb(BI[e])) h+=BW[e]/255; if(h>.35&&h<.65&&x>.06&&Math.abs(z-zc)<.02) pit=Math.min(pit,y); side.push(j); if(h>.45) continue; const a=x/cell|0, b=(y-y0)/cell|0, c=(z-z0)/cell|0; if(a<NX&&b>=0&&b<NY&&c>=0&&c<NZ){ const q=(a*NY+b)*NZ+c; box[j]=q; at[q+1]++; } }
  for(let q=0;q<NX*NY*NZ;q++) at[q+1]+=at[q]; const put=at.slice(), S=new Int32Array(at[NX*NY*NZ]); for(const j of side) if(box[j]>=0) S[put[box[j]]++]=j;
  const o={h:0,x:0,y:0,z:0}, near=new Int32Array(400), nw=new Float32Array(400); let nn=0;
  const over=(x,y,z)=>{ const a=x*sg/cell|0, b=(y-y0)/cell|0, c=Math.floor((z-z0)/cell); let w0=0,h=0,X=0,Y=0,Z=0; nn=0; for(let i=Math.max(0,a-1);i<=a+1&&i<NX;i++) for(let j=Math.max(0,b-1);j<=b+1&&j<NY;j++){ const q=(i*NY+j)*NZ, e1=at[q+Math.min(NZ,c+2)]; for(let e=at[q+Math.max(0,c-1)];e<e1;e++){ const s=S[e], dx=x-B[s*3], dy=y-B[s*3+1], dz=z-B[s*3+2], d=dx*dx+dy*dy+dz*dz; if(d>.0005) continue; const w=Math.exp(-d/.00009), p=H[s*4], u=H[s*4+1], r=H[s*4+2]; w0+=w; h+=w*(dx*p+dy*u+dz*r); X+=w*p; Y+=w*u; Z+=w*r; if(nn<400){ near[nn]=s; nw[nn++]=w; } } }
    if(w0<1e-6) return false; const k=Math.hypot(X,Y,Z)||1; o.h=h/k; o.x=X/k; o.y=Y/k; o.z=Z/k; return true; };
  const E=new Float32Array(l*3), edge=()=>loop.forEach((v,i)=>{ E[i*3]=P[v*3]; E[i*3+1]=P[v*3+1]; E[i*3+2]=P[v*3+2]; }), off=(x,y,z)=>{ let m=9; for(let i=0;i<l*3;i+=3){ const a=E[i]-x, b=E[i+1]-y, c=E[i+2]-z, d=a*a+b*b+c*c; if(d<m) m=d; } return Math.sqrt(m); };
  // where the edge goes, and the cloth after it: evenly less from the edge to where nothing moves
  const up=clamp(pit-HOLE.under-lo,.01,.05), kind=new Uint8Array(n), row=new Int32Array(n).fill(-1), all=loop.slice(); for(const v of loop) kind[v]=2;
  for(let i=0;i<all.length;i++) for(let e=deg[all[i]];e<deg[all[i]+1];e++){ const w=nb[e]; if(kind[w]) continue; const x=P[w*3]*sg, y=P[w*3+1]; if(x<HOLE.far||y<lo-.105||y>top+.045) kind[w]=3; else { kind[w]=1; all.push(w); } }
  const m=all.length, from=new Int32Array(m+1), to=[]; all.forEach((v,i)=>{ row[v]=i; }); all.forEach((v,i)=>{ const o0=to.length; for(let e=deg[v];e<deg[v+1];e++){ const w=row[nb[e]], u=w<0?m:w; let k=o0; if(u===m) to.push(m); else { while(k<to.length&&to[k]!==u) k++; if(k===to.length) to.push(u); } } from[i+1]=to.length; });   // the neighbours once each; m: one that stays where it is
  const N1=Int32Array.from(to), du=new Float32Array(m+1), dv=new Float32Array(m+1); for(let i=0;i<l;i++){ const v=loop[i], y=P[v*3+1], a=tm-ang(v); if(y<top) dv[i]=up*(top-y)/HOLE.top; du[i]=a*(a<0?HOLE.in:HOLE.back)*st(top+.012,top-.040,y); }
  for(let r=0;r<44;r++) for(let i=l;i<m;i++){ let a=0,b=0; const f=from[i], t=from[i+1]; for(let e=f;e<t;e++){ a+=du[N1[e]]; b+=dv[N1[e]]; } du[i]+=(a/(t-f)-du[i])*1.75; dv[i]+=(b/(t-f)-dv[i])*1.75; }
  // round the trunk, not through it: the new place at the old distance from the middle, then as high above the skin as it was, the edge no higher than nine millimetres. What the skin asks for is evened out over the cloth first: in the fold of the armpit it changes from one corner to the next
  const h0=new Float32Array(m), d0=new Float32Array(m), gx=new Float32Array(m+1), gz=new Float32Array(m+1), sure=new Float32Array(m+1), was=new Float32Array(m*3); edge();
  const E0=E.slice(), T0=Float32Array.from(loop,ang);
  for(let i=0;i<m;i++){ const v=all[i], x=P[v*3], y=P[v*3+1], z=P[v*3+2], r=Math.hypot(x,z-zc), a=ang(v)+du[i]; was[i*3]=x; was[i*3+1]=y; was[i*3+2]=z; d0[i]=off(x,y,z)*U; if(Math.abs(du[i])*r+Math.abs(dv[i])<=2e-4) continue; moved[v]=1; h0[i]=over(x,y,z)?Math.min(o.h,.0045+d0[i]*.15+(y>top?9:0)):9; P[v*3]=Math.cos(a)*r*sg; P[v*3+1]=y+dv[i]; P[v*3+2]=zc+Math.sin(a)*r; }
  for(let k=0;k<3;k++){ for(let i=0;i<m;i++){ const v=all[i]; sure[i]=gx[i]=gz[i]=0; if(!moved[v]) sure[i]=1; else if(h0[i]<9&&over(P[v*3],P[v*3+1],P[v*3+2])){ const c=o.x*o.x+o.z*o.z; if(c>.3){ gx[i]=(h0[i]-o.h)*o.x/c; gz[i]=(h0[i]-o.h)*o.z/c; sure[i]=1; } } }
    for(const G of [gx,gz]) for(let r=0;r<2;r++){ let q=G[l-1]; for(let i=0;i<l;i++){ const p=G[i], w=G[(i+1)%l]; G[i]=q=sure[i]?(q+2*p+w)/4:(q+w)/2; } }   // the edge evens out along itself
    for(let r=0;r<6;r++) for(let i=l;i<m;i++){ const s0=sure[i]; let a=gx[i]*s0, b=gz[i]*s0, c=s0; for(let e=from[i];e<from[i+1];e++){ const w=N1[e]; if(w===m) continue; const q=w<l?1.2:sure[w]*.5+1e-4; a+=gx[w]*q; b+=gz[w]*q; c+=q; } gx[i]=a/(c||1); gz[i]=b/(c||1); if(s0<1) sure[i]=Math.min(.5,c*.2); }
    for(let i=0;i<m;i++){ const v=all[i]; if(moved[v]){ P[v*3]+=gx[i]; P[v*3+2]+=gz[i]; } } }
  // it hangs on what the skin under its new place hangs on, though cloth is not sewn to the arm; evened out as well
  const slot=new Int8Array(66).fill(-1), bone=[], of=b=>{ if(slot[b]<0){ slot[b]=bone.length; bone.push(b); } return slot[b]; }; for(let i=0;i<m;i++) for(let e=0;e<4;e++) if(SW[all[i]*4+e]) of(SI[all[i]*4+e]); for(const j of S) for(let e=j*4;e<j*4+4;e++) if(BW[e]) of(BI[e]);
  const M=bone.length; let F=new Float32Array((m+1)*M), G=new Float32Array((m+1)*M);
  for(let i=0;i<m;i++){ const v=all[i], f=i*M; for(let e=v*4;e<v*4+4;e++) if(SW[e]) F[f+slot[SI[e]]]+=SW[e]/SF; if(!moved[v]) continue; const t=st(.003,.015,Math.hypot(P[v*3]-was[i*3],P[v*3+1]-was[i*3+1],P[v*3+2]-was[i*3+2])); if(t<=0||!over(P[v*3],P[v*3+1],P[v*3+2])) continue; let s=0; for(let k=0;k<nn;k++) s+=nw[k]; for(let e=0;e<M;e++) F[f+e]*=1-t; for(let k=0;k<nn;k++){ const c=t*nw[k]/s/255; for(let e=near[k]*4,q=e+4;e<q;e++) if(BW[e]) F[f+slot[BI[e]]]+=c*BW[e]*(limb(BI[e])?.4:1); } }
  for(let r=0;r<6;r++){ G.set(F); for(let i=0;i<m;i++){ if(!moved[all[i]]) continue; let c=0; const f=i*M; for(let e=from[i];e<from[i+1];e++) if(N1[e]<m) c++; if(!c) continue; for(let e=0;e<M;e++) G[f+e]*=.3; const q=.7/c; for(let e=from[i];e<from[i+1];e++){ const w=N1[e]*M; if(N1[e]<m) for(let k=0;k<M;k++) G[f+k]+=q*F[w+k]; } } const t=F; F=G; G=t; }
  edge(); let low1=9; for(let i=0;i<l;i++) low1=Math.min(low1,E[i*3+1]); const best=[0,0,0,0], bw=[0,0,0,0];
  for(let i=0;i<m;i++){ const v=all[i], y=P[v*3+1]; if(moved[v]){ bw[0]=bw[1]=bw[2]=bw[3]=0; for(let e=0;e<M;e++){ const f=F[i*M+e]; let k=4; while(k>0&&f>bw[k-1]) k--; if(k<4){ for(let q=3;q>k;q--){ bw[q]=bw[q-1]; best[q]=best[q-1]; } bw[k]=f; best[k]=bone[e]; } } const s=bw[0]+bw[1]+bw[2]+bw[3]; let rest=SF; for(let e=3;e>=0;e--){ const q=e?Math.round(bw[e]/s*SF):rest; SI[v*4+e]=bw[e]>0?best[e]:best[0]; SW[v*4+e]=q; rest-=q; } }
    const t0=K[v*4]/KF*.25, d=off(P[v*3],y,P[v*3+2])*U; K[v*4]=Math.round(clamp((Math.abs(d-d0[i])<6e-4?t0:Math.abs(t0-d0[i])<.012?d:Math.min(t0,d))/.25,0,1)*KF); K[v*4+2]=Math.min(K[v*4+2],.30*KF*st(low1+.071,low1-.020,y)); }   // the ribbed edge is as wide as before, and what lies on the skin does not swing. Where the edge stayed where it was, so does the number: up on the strap the neck is just as near, and the white line there made a step
  // the skin that is under cloth now steps back from the eye, and what is bare lies in the shadow of the edge
  const C=D.aCut&&D.aCut.array, O=D.aAO&&D.aAO.array, T=Float32Array.from(loop,ang), within=(E,T,y,a)=>{ let c=false; for(let i=0,k=l-1;i<l;k=i++){ const p=E[i*3+1], q=E[k*3+1]; if(p>y!==q>y&&a<(T[k]-T[i])*(y-p)/(q-p)+T[i]) c=!c; } return c; };
  for(const j of side){ const x=B[j*3], y=B[j*3+1], z=B[j*3+2]; if(y<lo-.03||y>top+.01||box[j]<0) continue; const a=Math.atan2(z-zc,x*sg); if(!within(E0,T0,y,a)) continue; const e=off(x,y,z); if(within(E,T,y,a)){ if(O) O[j]*=1-.30*Math.exp(-e/.008); } else if(C) C[j]=Math.max(C[j],Math.round(255*st(.008,.028,e))); }   // what was bare in the old hole only: the neck is another opening
  return {lo:low1,side,all};
}
// The arm hole of a jersey. When the cloth was left to settle it stood off at the side like a wing, a hand's breadth out where the arm hole is lowest. A real one is bound with a ribbed edge that lies
// against the ribs, and from there the cloth hangs straight down. So the edge is laid a finger's breadth from the skin, and what is below it goes in a straight line from there to where the cloth lies well.
function armGeo(g,body){
  const P=g.attributes.position.array, n=g.attributes.position.count, N=g.attributes.normal, ix=g.index.array, uv=g.attributes.uv, k=uv.normalized?1/65535:1, S=HUM.S.meta, jy=(S.box.jf[1]-.055)/S.atlas[1]/k, B=body.attributes.position.array, H=body.attributes.normal, U=1/1.98;   // U: a metre on a man of 1.98 m
  const at=new Map(), one=new Int32Array(n), deg=new Int32Array(n+1), tri=[], I=v=>Math.round(v*3e4)+33000; for(let i=0;i<n;i++){ one[i]=i; if(uv.array[i*2+1]<jy) continue; const q=(I(P[i*3])*66001+I(P[i*3+1]))*66001+I(P[i*3+2]), o=at.get(q); if(o===undefined) at.set(q,i); else one[i]=o; }   // front and back are two pieces: along the seam every place is stored twice
  for(let t=0;t<ix.length;t+=3){ const a=one[ix[t]], b=one[ix[t+1]], c=one[ix[t+2]]; if(uv.array[ix[t]*2+1]<jy||P[a*3+1]<.5) continue; tri.push(a,b,c); deg[a+1]+=2; deg[b+1]+=2; deg[c+1]+=2; }
  for(let i=0;i<n;i++) deg[i+1]+=deg[i]; const nb=new Int32Array(deg[n]), at0=deg.slice(), put=(a,b)=>{ nb[at0[a]++]=b; }; for(let t=0;t<tri.length;t+=3) for(let j=0;j<3;j++){ const a=tri[t+j], b=tri[t+(j+1)%3]; put(a,b); put(b,a); }   // the neighbours of i: nb from deg[i] to deg[i+1], each of them twice, but at an open edge once
  const rim=new Map(); for(let i=0;i<n;i++) for(let e=deg[i];e<deg[i+1];e++){ const w=nb[e]; let c=0; for(let q=deg[i];q<deg[i+1];q++) if(nb[q]===w) c++; if(c===1){ const l=rim.get(i); if(l) l.push(w); else rim.set(i,[w]); } }
  const seen=new Set(), moved=new Uint8Array(n), near=new Uint8Array(n), dist=new Float32Array(n), pull=new Float32Array(n), r0=new Float32Array(n), r1=new Float32Array(n), r=new Float32Array(n); let any=false;
  for(const s0 of rim.keys()){ if(seen.has(s0)) continue; const loop=[], st=[s0]; seen.add(s0); while(st.length){ const v=st.pop(); loop.push(v); for(const w of rim.get(v)) if(!seen.has(w)){ seen.add(w); st.push(w); } }
    let mx=0, my=0, lo=9; for(const v of loop){ mx+=P[v*3]/loop.length; my+=P[v*3+1]/loop.length; lo=Math.min(lo,P[v*3+1]); } if(loop.length<20||Math.abs(mx)<.045||my<.6) continue;   // the two arm holes only
    const sg=Math.sign(mx), hole=holeGeo(g,body,loop,sg,deg,nb,moved), skin=[]; lo=hole.lo; any=true; for(const v of hole.all) near[v]=1; for(const j of hole.side){ const i=j*3; if(B[i]*sg>.03&&B[i]*sg<(B[i+1]<lo+.03?.105:.12)&&B[i+1]>lo-.03&&B[i+1]<lo+.14) skin.push(i); }
    // how far the edge has to come in: to 9 mm from the skin all along the lower half of the hole, not at all at the straps
    for(const v of loop){ const x=P[v*3], y=P[v*3+1], z=P[v*3+2]; let m=1e9, s=0; for(const j of skin){ const d=(B[j]-x)**2+(B[j+1]-y)**2+(B[j+2]-z)**2; if(d<m){ m=d; s=j; } } const X=H.getX(s/3), Y=H.getY(s/3), Z=H.getZ(s/3), u=Math.min(1,Math.max(0,(lo+.088-y)/.070)); pull[v]=Math.max(0,Math.abs((x-B[s])*X+(y-B[s+1])*Y+(z-B[s+2])*Z)/Math.hypot(X,Y,Z)-.009*U)*u*u*(3-2*u); }
    for(let q=0;q<16;q++){ const o=loop.map(v=>{ const l=rim.get(v); return (pull[v]*2+pull[l[0]]+pull[l[l.length-1]])/4; }); loop.forEach((v,i)=>{ pull[v]=o[i]; }); }
    // the cloth within fifteen centimetres of the edge: its distance from the middle of the trunk goes evenly from the edge to where it lies well
    let a=9, b=-9; for(let i=0;i<n;i++) if(uv.array[i*2+1]>=jy&&Math.abs(P[i*3+1]-lo+.04)<.01){ a=Math.min(a,P[i*3+2]); b=Math.max(b,P[i*3+2]); } const zc=(a+b)/2, R=.150*U, L=v=>Math.hypot(P[v*3],P[v*3+2]-zc);
    dist.fill(9); for(const v of loop) dist[v]=0; const all=loop.slice(); for(let q=0;q<all.length;q++){ const v=all[q]; for(let e=deg[v];e<deg[v+1];e++){ const w=nb[e], d=dist[v]+Math.hypot(P[v*3]-P[w*3],P[v*3+1]-P[w*3+1],P[v*3+2]-P[w*3+2]); if(d>=R||d>=dist[w]-1e-7) continue; if(dist[w]===9) all.push(w); dist[w]=d; pull[w]=pull[v]; } }
    const free=all.slice(loop.length), from=[0], ne=[], nw=[]; for(const v of free){ const o=ne.length; for(let e=deg[v];e<deg[v+1];e++){ let q=o; while(q<ne.length&&ne[q]!==nb[e]) q++; if(q<ne.length) nw[q]++; else { ne.push(nb[e]); nw.push(1); } } from.push(ne.length); }   // the neighbours once each, and how often they counted
    const even=(f,k,some)=>{ for(let i=0;i<free.length;i++){ const v=free[i]; let a=0, c=0; for(let q=from[i];q<from[i+1];q++){ const w=ne[q]; if(some&&dist[w]===9) continue; a+=f[w]*nw[q]; c+=nw[q]; } f[v]+=(a/c-f[v])*k; } };
    for(let i=0;i<10;i++) even(pull,1,true); for(const v of all) for(let e=deg[v];e<deg[v+1];e++) if(dist[nb[e]]===9) r[nb[e]]=L(nb[e]); for(const v of all){ r0[v]=L(v); r[v]=r1[v]=r0[v]-pull[v]*(1-dist[v]/R); } for(let i=0;i<34;i++) even(r,1.72,false);
    for(const v of all){ const u=Math.min(1,Math.max(0,(pull[v]/U-.005)/.025)), q=u*u*(3-2*u), f=(r1[v]*(1-q)+r[v]*q)/r0[v]; if(Math.abs(f-1)<1e-5) continue; P[v*3]*=f; P[v*3+2]=zc+(P[v*3+2]-zc)*f; moved[v]=1; any=true; } }
  if(!any) return; { const A=g.attributes, J=A.skinIndex.array, W=A.skinWeight.array, K=A.aKit.array; for(let i=0;i<n;i++){ const v=one[i]; if(v===i) continue; if(near[v]){ K[i*4]=K[v*4]; K[i*4+2]=K[v*4+2]; } if(!moved[v]) continue; for(let j=0;j<3;j++) P[i*3+j]=P[v*3+j]; for(let j=0;j<4;j++){ J[i*4+j]=J[v*4+j]; W[i*4+j]=W[v*4+j]; } } }   // both copies of a corner on the seam: they stand in one place and hang on the same bones, or the side opens when he moves
  const T=new Float32Array(n*3), turn=moved.slice(); for(let v=0;v<n;v++) if(moved[v]) for(let e=deg[v];e<deg[v+1];e++) turn[nb[e]]=1;
  for(let t=0;t<tri.length;t+=3){ const a=tri[t]*3,b=tri[t+1]*3,c=tri[t+2]*3, ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2], vx=P[c]-P[a],vy=P[c+1]-P[a+1],vz=P[c+2]-P[a+2], x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx; for(const q of [a,b,c]){ T[q]+=x; T[q+1]+=y; T[q+2]+=z; } }
  for(let i=0;i<n;i++){ const v=one[i]; if(!turn[v]) continue; const x=T[v*3],y=T[v*3+1],z=T[v*3+2],l=127/(Math.hypot(x,y,z)||1), s=x*N.getX(i)+y*N.getY(i)+z*N.getZ(i)<0?-1:1; N.setXYZ(i,Math.round(x*l*s),Math.round(y*l*s),Math.round(z*l*s)); }
}
const _fd={d:null,b:new Int32Array(8),v:new Float32Array(8)};
function foldPick(f,a,o){   // f: the five joints of a player; a, from o: for every part four postures and their shares
  const E=FOLD.E, N=FOLD.n2, K=FOLD.K, {b,v}=_fd, D=_fd.d&&_fd.d.length===N*5?_fd.d:(_fd.d=new Float32Array(N*5));
  for(let e=0,p=0;e<N;e++) for(let j=0;j<5;j++,p+=9){ let s=0; for(let i=0;i<9;i++){ const q=f[j*9+i]-E[p+i]; s+=q*q; } D[e*5+j]=s; }
  for(let z=0;z<5;z++){ const [j,j2]=FOLD_Z[z]; for(let i=0;i<=K;i++) v[i]=1e9;
    for(let e=0;e<N;e++){ const s=D[e*5+j]+(j2<0?0:.49*D[e*5+j2]); if(s>=v[K]) continue; let i=K; while(i>0&&v[i-1]>s){ v[i]=v[i-1]; b[i]=b[i-1]; i--; } v[i]=s; b[i]=e; }
    const far=Math.sqrt(v[K])+1e-5; let sum=0; for(let i=0;i<K;i++) sum+=v[i]=Math.max(1e-4,1-Math.sqrt(v[i])/far); for(let i=0;i<K;i++){ a[o+z*8+i*2]=b[i]; a[o+z*8+i*2+1]=v[i]/sum; } }   // the fifth nearest has no share: a posture comes in and goes out without a jump
}
function foldInit(rn){
  const M=FOLD.M, W=M.w, H=M.h, C=FOLD.COLS, R=FOLD.ROWS, f=v=>Number(v).toFixed(6), S=HUM.S.meta, ax=S.atlas[0], ay=S.atlas[1], ys=Math.round((S.box.jf[1]-.055)/ay*H);
  const g=new THREE.InstancedBufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,1,0,0,1,1,0,0,1,0],3)); g.setIndex([0,1,2,0,2,3]); FOLD.a=new Float32Array(C*R*44); const b=FOLD.buf=new THREE.InstancedInterleavedBuffer(FOLD.a,44,1); b.setUsage(THREE.DynamicDrawUsage);
  for(let i=0;i<10;i++) g.setAttribute('e'+i,new THREE.InterleavedBufferAttribute(b,4,i*4)); g.setAttribute('tile',new THREE.InterleavedBufferAttribute(b,4,40));
  const two='varying vec2 vU;', mk=o=>new THREE.ShaderMaterial(Object.assign({depthTest:false,depthWrite:false,toneMapped:false,blending:THREE.NoBlending,side:THREE.DoubleSide},o));
  const mix_=mk({uniforms:{tEx:{value:FOLD.t},tOld:{value:null}},vertexShader:`attribute vec4 e0,e1,e2,e3,e4,e5,e6,e7,e8,e9,tile; varying vec4 vE[10]; varying vec3 vT; ${two}
    void main(){ vU=position.xy; vT=vec3((tile.xy+position.xy)/vec2(${f(C)},${f(R)}),tile.z); vE[0]=e0; vE[1]=e1; vE[2]=e2; vE[3]=e3; vE[4]=e4; vE[5]=e5; vE[6]=e6; vE[7]=e7; vE[8]=e8; vE[9]=e9; gl_Position=vec4(vT.xy*2.-1.,0.,1.); }`,
    fragmentShader:`varying vec4 vE[10]; varying vec3 vT; ${two} uniform sampler2D tEx,tOld;
    float ex(vec2 u,float e){ e=floor(e+.5); float i=floor(e*.5+.25), side=step(.5,u.x); if(e-2.*i>.5) u.x=.5+side-u.x; u.x=clamp(u.x,side*.5+${f(.5/W)},side*.5+.5-${f(.5/W)}); u.y=clamp(u.y,${f(.5/H)},1.-${f(.5/H)});
      float c=mod(i,${f(M.cols)}), r=floor((i+.5)/${f(M.cols)}), s=(texture2D(tEx,vec2((c+u.x)/${f(M.cols)},1.-(r+1.-u.y)/${f(M.rows)})).r*255.-127.5)/127.; return s*(.35+.65*abs(s))*${f(M.scale)}; }
    float four(vec4 a,vec4 b){ return ex(vU,a.x)*a.y+ex(vU,a.z)*a.w+ex(vU,b.x)*b.y+ex(vU,b.z)*b.w; }
    void main(){ float back=step(.5,vU.x), x=(vU.x-.25-.5*back)*${f(ax)}*(1.-2.*back), y=vU.y*${f(ay)}, h;   // x: towards his left
      if(vU.y<${f(ys/H)}){ float l=smoothstep(-.035,.035,x); h=l>.001?four(vE[0],vE[1])*l:0.; if(l<.999) h+=four(vE[2],vE[3])*(1.-l); }
      else { float up=smoothstep(.10,.32,y-${f(S.box.jf[1])}), l=smoothstep(-.10,.10,x); h=up<.999?four(vE[4],vE[5])*(1.-up):0.; if(up>.001){ if(l>.001) h+=four(vE[6],vE[7])*up*l; if(l<.999) h+=four(vE[8],vE[9])*up*(1.-l); } }
      vec2 o=texture2D(tOld,vT.xy).rg; h=mix((o.r*65280.+o.g*255.)/65535.*.09-.045,h,vT.z); float v=floor(clamp(h/.09+.5,0.,1.)*65535.+.5), a=floor(v/256.); gl_FragColor=vec4(a/255.,(v-a*256.)/255.,0.,1.); }`});
  const look=mk({uniforms:{t:{value:null}},vertexShader:`${two} void main(){ vU=position.xy; gl_Position=vec4(position.xy*2.-1.,0.,1.); }`,
    fragmentShader:`${two} uniform sampler2D t; const vec2 S=vec2(${f(W*C)},${f(H*R)}), T=vec2(${f(W)},${f(H)}); vec2 lo,hi,p; float A(float x,float y){ vec2 v=texture2D(t,(clamp(p+vec2(x,y),lo,hi)+.5)/S).rg; return (v.r*65280.+v.g*255.)/65535.*.09-.045; }
    void main(){ p=floor(vU*S); vec2 o=floor(p/T)*T, q=p-o; bool b=q.x>=${f(W/2)}, j=q.y>=${f(ys)}; lo=o+vec2(b?${f(W/2)}:0.,j?${f(ys)}:0.); hi=o+vec2(b?${f(W-1)}:${f(W/2-1)},j?${f(H-1)}:${f(ys-1)});
      float s=(4.*A(0.,0.)+2.*(A(-1.,0.)+A(1.,0.)+A(0.,-1.)+A(0.,1.))+A(-1.,-1.)+A(1.,-1.)+A(-1.,1.)+A(1.,1.))/16., l=A(-3.,0.),r=A(3.,0.),d=A(0.,-3.),u=A(0.,3.),ld=A(-2.,-2.),rd=A(2.,-2.),lu=A(-2.,2.),ru=A(2.,2.), w=(l+r+d+u+ld+rd+lu+ru)/8.;
      vec2 g=vec2(3.*(r-l)+2.*(rd-ld+ru-lu),3.*(u-d)+2.*(lu-ld+ru-rd))/34.*(j?2.2:1.6)/vec2(${f(ax/W)},${f(ay/H)});   // how steep: over three centimetres, not from one point to the next, and more than it is. The small ripples between two folds go, the long folds stay and are seen from the stands
      vec2 m=(q+.5)*vec2(${f(ax/W)},${f(ay/H)}); m.x=min(abs(m.x-${f(S.box.sf[0])}),abs(m.x-${f(S.box.sb[0])})); float k=j?smoothstep(.0,.05,m.y-${f(S.box.jf[1])}):mix(.3,1.,smoothstep(.025,.10,length(vec2(m.x*1.4,m.y-.262))));   // not where the jersey is rolled over the waistband, and little where the trouser legs part: neighbours in the picture are not neighbours on the body there
      gl_FragColor=vec4(.5+s*k/.09,.5+g.x*k/3.,.5+g.y*k/3.,.5+(s-w)*k/.024); }`});
  const one=(m,g)=>{ const s=new THREE.Scene(), o=new THREE.Mesh(g,m); o.frustumCulled=false; s.add(o); return s; }, rt=near=>{ const r=new THREE.WebGLRenderTarget(W*C,H*R,{minFilter:near?THREE.NearestFilter:THREE.LinearFilter,magFilter:near?THREE.NearestFilter:THREE.LinearFilter,format:THREE.RGBAFormat,depthBuffer:false,stencilBuffer:false}); r.texture.generateMipmaps=false; return r; };
  const q=new THREE.BufferGeometry(); q.setAttribute('position',g.attributes.position); q.setIndex(g.index); FOLD.geo=g; FOLD.s0=one(mix_,g); FOLD.s1=one(look,q); FOLD.r=[rt(true),rt(true)]; FOLD.r1=rt(false); FOLD.uo=mix_.uniforms.tOld; FOLD.ul=look.uniforms.t; FOLD.i=0; FOLD.slot=Array(C*R).fill(null); FOLD.cam=new THREE.Camera(); FOLD.U.tFd.value=FOLD.r1.texture;
}
function foldRender(rn){   // before anybody is drawn
  if(!FOLD.ready||!FOLD.on||!GFX.T.folds){ FOLD.U.uFdOn.value=0; return; }   // the two lightest pictures do without
  if(!FOLD.geo) foldInit(rn); const a=FOLD.a, C=FOLD.COLS, S=FOLD.slot; let n=0; for(let i=0;i<S.length;i++) if(S[i]&&(!S[i].g.parent||!S[i].g.visible)) S[i]=null;   // twelve places: whoever is not seen gives his up
  if(FOLD.U.uFdOn.value>0){ let t=0; for(const R of SOFT.rigs) if(R.meshes&&R.meshes.kit&&R.g.visible&&R.g.parent) t=Math.max(t,S.includes(R)?R.foldT||0:9); if(t<.027) return; }   // cloth is slow: thirty times a second is enough
  for(const R of SOFT.rigs){ const K=R.meshes&&R.meshes.kit; if(!K||!R.g.visible||!R.g.parent) continue; let s=S.indexOf(R), t=R.foldT||0; R.foldT=0; if(s<0){ s=S.indexOf(null); if(s<0) continue; S[s]=R; t=9; K.material.userData.tile.set((s%C)/C,((s/C)|0)/FOLD.ROWS,1/C,1/FOLD.ROWS); }
    const q=R.q66, f=R.fold||(R.fold=new Float32Array(45)), e=1-Math.exp(-t/.02), o=n++*44; foldRel(q[0],q[5],f,0,e); foldRel(q[5],q[13],f,9,e); foldRel(q[5],q[35],f,18,e); foldRel(q[0],q[55],f,27,e); foldRel(q[0],q[61],f,36,e);
    if(!R.foldA||t>1||(FOLD.i+s)%2===0){ foldPick(f,a,o); (R.foldA||(R.foldA=new Float32Array(40))).set(a.subarray(o,o+40)); } else a.set(R.foldA,o); a[o+40]=s%C; a[o+41]=(s/C)|0; a[o+42]=1-Math.exp(-t/.065); }   // every second time is soon enough to look for other postures. Cloth needs a moment to follow, and a fold does not vanish at once
  if(!n) return; const j=(FOLD.i=(FOLD.i+1)%6)&1, A=FOLD.r[j]; FOLD.uo.value=FOLD.r[j^1].texture; FOLD.ul.value=A.texture; FOLD.geo.instanceCount=n; FOLD.buf.needsUpdate=true; rn.setRenderTarget(A); rn.render(FOLD.s0,FOLD.cam); rn.setRenderTarget(FOLD.r1); rn.render(FOLD.s1,FOLD.cam); FOLD.U.uFdOn.value=1;
}
