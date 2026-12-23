"""把渲染好的图标拼成一张图集，再把名字写进 js/icons-map.js。用法：python pack.py 图标目录 图集名(skills|items) moba目录"""
import sys, os, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from PIL import Image

src, kind, root = sys.argv[1:4]; COLS, S = 8, 192
KEY = {'skills': 'ICS', 'items': 'ICI'}[kind]; names = re.findall(r"^@icon\('([^']+)'\)", open(os.path.join(os.path.dirname(os.path.abspath(__file__)), f'{kind}.py')).read(), re.M)
miss = [k for k in names if not os.path.exists(f'{src}/{k}.png')]; assert not miss, miss
rows = -(-len(names) // COLS); im = Image.new('RGB', (COLS * S, rows * S))
for i, k in enumerate(names): im.paste(Image.open(f'{src}/{k}.png').convert('RGB').resize((S, S), Image.LANCZOS), (i % COLS * S, i // COLS * S))
im.save(f'{root}/img/{kind}.webp', quality=84, method=6); p = f'{root}/js/icons-map.js'; s = open(p).read(); line = f"M.{KEY}={{img:'{kind}',cols:{COLS},rows:{rows},cells:'{' '.join(names)}'}};"
s = re.sub(rf"M\.{KEY}=\{{.*?\}};", line, s) if f'M.{KEY}=' in s else s.rstrip('\n') + '\n' + line + '\n'; open(p, 'w').write(s); print(len(names), rows, os.path.getsize(f'{root}/img/{kind}.webp') // 1024, 'KB')
