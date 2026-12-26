const P='sub(FM(),"vertexShader","vT=iT.rgb; vB=iL.rgb;",';
const red='vec3(.62,.020,.034)', gold='vec3(.80,.42,.035)', white='vec3(.80,.77,.70)';
const pick=(p,c)=>`float zz=fract(ph*77.7); vT=iT.rgb; vB=iL.rgb; if(guest<.5&&zz<${p}) vT=${c}*(.80+.35*fract(ph*33.3));`;
const S='GFX.soft=1.6;';
module.exports = {
 base: S,
 red: S+P+JSON.stringify(pick('.80',red))+');',
 stripe: S+P+JSON.stringify('float mid=abs(iP.z-14.)>16.8?step(abs(iP.x),4.4):step(abs(iP.z-14.),5.4); '+pick('.80',`mix(${red},${gold},mid)`))+');',
 white: S+P+JSON.stringify('float mid=abs(iP.z-14.)>16.8?step(abs(iP.x),4.4):step(abs(iP.z-14.),5.4); '+pick('.80',`mix(${red},${white},mid)`))+');',
};
