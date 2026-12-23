// What is new, version by version: the page behind the version number in the main menu. A dot on the button until it has been opened once.
const NEWS=[
  [22,['贴身防守时两个人不再脸贴脸，防守人用手逼、用身体顶','传球、投篮、变向、抢断的手臂和肩膀重做，同一个人每次出手都有细小差别','中央大屏会放刚才的精彩回放，观众跟着助威的节拍拍手','两位主教练换成真人模型，会喊话，也会鼓掌']],
  [21,['全新的现场声音：拍球、球鞋、篮网、哨声、观众和球馆音乐。“设置”里可以只关音乐','开场和扣篮会喷火，赢球撒彩带，大屏放得分球员','死球时像电视转播一样切镜头：得分的人、教练、替补席、全场。点一下屏幕就回来','近看更细：发际线、头带、号码缝边、球鞋']],
  [20,['开场关灯秀，点一下可以跳过','看台更亮、坐得更满，得分、罚球、暂停有全场灯光','跑动时脚不再打滑']],
  [19,['比分牌、按键、菜单、赛后页全部重做','庆祝动作重做，传球改成双手','11 名普通球员的新脸']],
  [18,['脚步、起跳和落地重做，人不再发飘','球衣有真实的褶皱，地板有倒影，新的开场镜头']],
  [17,['帧率修好，“设置”里可以自己选画质和帧率','换了一座更大的球馆']]];
function newsInit(){
  const b=$('openNews'), s=$('newsSheet'); s.innerHTML='<h3>更新内容</h3>'+NEWS.map(([v,l],i)=>`<div class="nv${i?'':' now'}">第 ${v} 版</div><ul>${l.map(t=>`<li>${t}</li>`).join('')}</ul>`).join('');
  let seen=0; try{ seen=+localStorage.getItem('cs3_news')||0; }catch(e){} b.classList.toggle('dot',seen<HUM.rel); b.addEventListener('click',()=>{ b.classList.remove('dot'); s.scrollTop=0; try{ localStorage.setItem('cs3_news',HUM.rel); }catch(e){} });
}
