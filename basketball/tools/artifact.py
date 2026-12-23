"""Copies the files the game needs into one folder, ready to be published as the artifact "Courtside 3v3" in Claude.
usage: python3 tools/artifact.py <empty folder>
The page is the same as the one on the web. It loads everything by relative path, and only kinds of files that an artifact may hold (see human/pack.py)."""
import os, re, shutil, sys
SRC = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); dst = sys.argv[1]; OK = {'html', 'js', 'json', 'jpg', 'png', 'webp'}
if os.path.isdir(dst) and os.listdir(dst): sys.exit('the folder is not empty: '+dst)
page = open(SRC+'/index.html', encoding='utf-8').read(); files = ['index.html']+[u.split('?')[0] for u in re.findall(r'<script src="([^"]+)"', page)]
for d in ('assets/human', 'assets/heads', 'assets/body', 'assets/sound'): files += [d+'/'+f for f in sorted(os.listdir(SRC+'/'+d))]
bad = [f for f in files if f.rsplit('.', 1)[-1] not in OK or '://' in f]
if bad: sys.exit('an artifact cannot load these: '+', '.join(bad))
for f in files: os.makedirs(os.path.dirname(dst+'/'+f) or dst, exist_ok=True); shutil.copyfile(SRC+'/'+f, dst+'/'+f); os.chmod(dst+'/'+f, 0o644)
print(len(files), 'files,', round(sum(os.path.getsize(dst+'/'+f) for f in files)/1e6, 1), 'MB'); print('\n'.join(files))
