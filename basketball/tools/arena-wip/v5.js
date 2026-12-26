const V=(a,b)=>'sub(FM(),"vertexShader",'+JSON.stringify(a)+','+JSON.stringify(b)+');', F=(a,b)=>'sub(FM(),"fragmentShader",'+JSON.stringify(a)+','+JSON.stringify(b)+');';
const S='GFX.soft=1.4;';
const shirts=V('vT=iT.rgb; vB=iL.rgb;',`vT=iT.rgb; vB=iL.rgb; { float zz=fract(ph*77.7), wh=step(.45,min(vT.r,min(vT.g,vT.b))); if(guest<.5&&zz<mix(.62,.80,wh)) vT=mix(vec3(.50,.014,.026),vec3(.30,.008,.018),step(.6,fract(ph*5.1)))*(.85+.35*fract(ph*33.3)); else if(wh>.5) vT*=.72; }`);
// white sleeves: cloth that takes no colour and is bright
const sleeves=F('a*=mix(vec3(1.),vT,k.r)','{ float w=(1.-max(max(k.r,k.g),max(k.b,k.a)))*smoothstep(.10,.30,min(a.r,min(a.g,a.b))); a*=mix(vec3(1.),vW,w); } a*=mix(vec3(1.),vT,k.r)')+F('varying float vS,vL,vD;','varying float vS,vL,vD; varying vec3 vW;')+V('varying float vS,vL,vD;','varying float vS,vL,vD; varying vec3 vW;')+V('vT=iT.rgb; vB=iL.rgb;','{ float z=fract(ph*51.3); vW=z<.30?vec3(1.):z<.62?vec3(.50,.03,.05):z<.86?vec3(.08,.085,.10):vec3(.34,.35,.38); } vT=iT.rgb; vB=iL.rgb;');
const light=V('*mix(uRow2.x,uRow2.y,smoothstep(.5,6.,iP.y))','*mix(uRow2.x*1.55,uRow2.y*.86,smoothstep(.8,6.5,iP.y))');
const led=(c,k)=>V('vG=vec3(0.);',`vG=vec3(${c})*${k}*smoothstep(2.2,7.5,iP.y+P2.y)*mix(.35,1.,smoothstep(.3,1.05,P2.y));`);
const skin=F('vec3(1.06,.97,.90)*vS','vec3(1.14,.96,.82)*vS');
const con=F('a*=a; a*=mix',`a*=a; { float q=dot(a,vec3(.3,.6,.1)); a*=clamp(.50+1.7*q,.50,1.40); } a*=mix`);
module.exports = { red:S+shirts, sleeves:S+sleeves+shirts, light:S+sleeves+shirts+light+skin, led:S+sleeves+shirts+light+skin+led('1.,.16,.08','.9'), ledb:S+sleeves+shirts+light+skin+con+led('.25,.45,1.','.9') };
