const V=(a,b)=>'sub(FM(),"vertexShader",'+JSON.stringify(a)+','+JSON.stringify(b)+');', F=(a,b)=>'sub(FM(),"fragmentShader",'+JSON.stringify(a)+','+JSON.stringify(b)+');';
const S='GFX.soft=1.6;';
// red out: seven of ten in the shirt of the evening; whites and loud colours are rarer than before
const shirts=V('vT=iT.rgb; vB=iL.rgb;',`vT=iT.rgb; vB=iL.rgb; { float zz=fract(ph*77.7), wh=step(.45,min(vT.r,min(vT.g,vT.b))); if(guest<.5&&zz<mix(.62,.80,wh)) vT=mix(vec3(.56,.016,.030),vec3(.36,.010,.022),step(.6,fract(ph*5.1)))*(.85+.35*fract(ph*33.3)); else if(wh>.5) vT*=.72; }`);
const con=F('a*=a; a*=mix',`a*=a; { float q=dot(a,vec3(.3,.6,.1)); a*=clamp(.34+2.1*q,.34,1.55); } a*=mix`);
const grad=V('*mix(.50-.16*crowdDeep(),1.,smoothstep(.15,.85+.35*crowdDeep(),P2.y))','*mix(.20,1.25,smoothstep(.25,1.05,P2.y))');
const exp=k=>F('a*uFolk*vL','a*uFolk*vL*'+k);
const skin=F('vec3(1.06,.97,.90)*vS','vec3(1.16,.95,.80)*vS');
module.exports = { red:S+shirts, con:S+shirts+con, grad:S+shirts+grad, both:S+shirts+con+grad+skin+exp('1.35') };
