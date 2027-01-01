# 从思源宋体 Black（SIL OFL 1.1）里裁出标题用到的字，写成 css/font.css。
# 用法：python3 tools/forge/font.py 字体文件.woff2
import base64, io, re, subprocess, sys, json
from fontTools import subset
from fontTools.ttLib import TTFont
names = subprocess.run(['node', '-e', '''
for (const f of ['map', 'data', 'heroes']) require(process.cwd() + '/js/' + f + '.js');
const M = globalThis.M, o = []; for (const k in M.HEROES) { const h = M.HEROES[k]; o.push(h.name, h.title, h.passive.name, ...h.skills.map((s) => s.name)); for (const s of h.skills) if (s.alt) o.push(s.alt.name || ''); }
for (const k in M.MONSTER) o.push(M.MONSTER[k].name); for (const k in M.SPELL) o.push(M.SPELL[k].name); for (const k of ['LANE', 'ROLE', 'CATS']) o.push(...Object.values(M[k])); console.log(o.join(''));
'''], capture_output=True, text=True).stdout
ui = open('js/ui.js', encoding='utf8').read() + open('js/main.js', encoding='utf8').read() + open('index.html', encoding='utf8').read()
heads = ''.join(re.findall(r'<h[1-4][^>]*>(.*?)</h', ui) + re.findall(r'<button class="btn[^>]*>([^<]*)<', ui) + re.findall(r"\bb: [^,}]*", ui) + re.findall(r"seg\('\w+', '([^']*)'", ui) + re.findall(r"\[(?:true|false|\d[\d.]*|'\w+'), '([^']*)'\]", ui))
extra = 'VS0123456789:/.,!+-%·×英雄荣耀胜利战败开始对战训练营玩法说明设置出战返回进入继续投降并回到首页再来一局再点一次确认离开升满级加金币无冷却开关木桩还手匠铺战绩入门普通高手购买卖出还差装备栏已满自动首杀双三四五团灭终结势不可挡出神入化登峰造极击败被了全军出击摧毁敌方我防御塔现你的等待重生取消全屏最近血量低中远流畅标准精细选择英雄加载正在换一位技能被动终极召唤难度'
text = ''.join(sorted(set(c for c in names + heads + extra if c.strip() and ord(c) > 32)))
f = TTFont(sys.argv[1]); o = subset.Options(); o.flavor = 'woff2'; o.layout_features = []; o.hinting = False; o.name_IDs = [0, 1, 2, 13, 14]; s = subset.Subsetter(o); s.populate(text=text); s.subset(f); f.flavor = 'woff2'; b = io.BytesIO(); f.save(b)
open('css/font.css', 'w', encoding='utf8').write('/* 标题字体：思源宋体 Black 的子集，SIL Open Font License 1.1，见 lib/OFL.txt。由 tools/forge/font.py 生成 */\n@font-face{font-family:HeroTitle;font-weight:900;font-display:block;src:url(data:font/woff2;base64,' + base64.b64encode(b.getvalue()).decode() + ') format("woff2")}\n')
print(len(text), '字', len(b.getvalue()) // 1024, 'KB')
