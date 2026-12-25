"""Shared textures of the players: neutral skins, beard / hair-line masks, strands, brows and lashes, hair cards, eyes, shoes, cloth weave.

    python textures.py <makehuman data folder> <output folder>      (after build.py, which leaves the visible skin area in its cache)"""
import os, sys, pickle, multiprocessing as mp
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import gaussian_filter, binary_dilation, distance_transform_edt
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import skin, hair, gear, roster, brows
from people import *
CACHE = os.environ.get('HUMAN_CACHE', '/tmp/human_cache')
CELL = brows.CELL
def u8(a): return (np.clip(a, 0, 1)*255+.5).astype(np.uint8)

# where the shirt's seams lie on its picture (1024 units)
SEAMS = {'side': ([(24, 172), (20, 240), (19, 320), (28, 370), (34, 412)], [(343, 170), (346, 220), (351, 272), (349, 320), (347, 408)], [(417, 179), (430, 215), (443, 262), (449, 310), (446, 350), (440, 412)], [(684, 177), (666, 235), (658, 290), (656, 330), (664, 412)]),
         'neck': ([(122, 19), (137, 21), (140, 45), (155, 62), (183, 71), (210, 65), (225, 48), (230, 22), (236, 18)], [(512, 51), (520, 60), (552, 64), (585, 62), (593, 53)]),
         'cuff': ([(748, 252), (790, 233), (815, 227), (850, 232), (890, 237), (913, 252)], [(746, 413), (790, 401), (830, 396), (870, 401), (925, 413)])}
def referee(rgb, num):   # black side panels, collar and cuffs, a number on the back
    n = rgb.shape[0]; k = n/1024; out = rgb.copy()
    for part, w in (('side', 31), ('neck', 9), ('cuff', 11)):
        m = Image.new('L', (n, n), 255); d = ImageDraw.Draw(m)
        for line in SEAMS[part]: d.line([(x*k, y*k) for x, y in line], fill=0, width=max(1, int(k)))
        t = distance_transform_edt(np.asarray(m) > 0)/k; a = np.clip(w+.5-t, 0, 1)[..., None]; e = (np.clip(w+3.5-t, 0, 1)[..., None]-a) if part == 'side' else 0*a; out = out*(1-a)+(out*.085+.006)*a; out = out*(1-e)+(out*1.35)*e
    m = Image.new('L', (n, n), 0); ImageDraw.Draw(m).text((552*k, 208*k), num, fill=255, font=ImageFont.truetype('/usr/share/fonts/truetype/freefont/FreeSansBold.ttf', int(112*k)), anchor='mm'); a = np.asarray(m)[..., None]/255.; return out*(1-a)+(out*.085+.006)*a
def suit(root, dst):
    # referee: grey shirt, black trousers (recoloured casual suit, prints removed)
    d = f'{root}/clothes/male_casualsuit06/male_casualsuit06'; im = np.asarray(Image.open(d+'_diffuse.png').convert('RGB')).astype(np.float32)/255; n = im.shape[0]; yy, xx = np.mgrid[0:n, 0:n]/n; l = (im*[.3, .59, .11]).sum(2)
    for x0, x1, y0, y1 in ((.195, .295, .115, .165), (.445, .625, .115, .205), (.735, .755, .15, .18)): l[(xx > x0) & (xx < x1) & (yy > y0) & (yy < y1)] = .83
    ao = np.asarray(Image.open(d+'_ao.png').convert('L').resize((n, n), Image.LANCZOS)).astype(np.float32)/255; shirt = yy < .432; trou = np.clip(l*.10+.028, 0, 1); shc = np.clip(l*.62, 0, 1)*(.35+.65*ao); rgb = np.where(shirt[..., None], shc[..., None]*np.array([.98, 1, 1.04]), (trou*(.4+.6*ao))[..., None]*np.array([.98, 1, 1.08]))
    for i, num in enumerate(('27', '14')): Image.fromarray(u8(referee(rgb, num))).resize((1024, 1024), Image.LANCZOS).save(f'{dst}/ref_suit{i or ""}.jpg', quality=90)
    Image.open(d+'_normal.png').convert('RGB').resize((1024, 1024), Image.LANCZOS).save(dst+'/ref_suit_n.jpg', quality=90)
def coaches(root, dst):
    # head coaches: the grey wool of the suit in two colours, white shirt, a tie in the colour of the team
    im = np.asarray(Image.open(f'{root}/clothes/male_elegantsuit01/male_elegantsuit01_diffuse.png').convert('RGB').resize((1024, 1024), Image.LANCZOS)).astype(np.float32)/255; l = (im*[.3, .59, .11]).sum(2); yy, xx = np.mgrid[0:1024, 0:1024]/1024
    box = (xx > .345) & (xx < .49) & (yy < .19); cuff = (l > .30) & ~box; tie = box & (im[..., 2] > im[..., 0]*1.12) & (l > .10); stripe = np.clip((l-.35)/.35, 0, 1)[..., None]; tie = gaussian_filter(binary_dilation(tie, iterations=2).astype(np.float32), .6)[..., None]
    wool = np.clip(1+(l/.165-1)*1.5, .25, 1.5)[..., None]; bright = np.clip(gaussian_filter((l > .30).astype(np.float32), .7), 0, 1)[..., None]
    for i, (cloth, silk) in enumerate((((.150, .152, .165), (.52, .035, .06)), ((.085, .110, .190), (.06, .16, .46)))):
        rgb = wool*np.array(cloth); rgb = rgb*(1-bright)+im*np.array([.93, .94, .96])*bright; zone = tie*(box[..., None]); rgb = rgb*(1-zone)+(np.array(silk)*(.55+1.1*l[..., None])*(1-stripe)+.80*stripe)*zone; Image.fromarray(u8(rgb)).save(f'{dst}/coach_suit{i}.jpg', quality=86)
def atlas(root):
    """brows and lashes, 4 x 2 cells: brightness of the hair and alpha, coloured in the game. Cells 0..5 are the brows in the order of brows.NAMES, 6 the lashes"""
    A = np.zeros((CELL*2, CELL*4, 4), np.uint8)
    for i, n in enumerate(brows.NAMES+['lash']):
        if n == 'lash': a = np.asarray(Image.open(f'{root}/eyelashes/eyelashes01/eyelashes01.png').convert('RGBA').resize((CELL, CELL), Image.LANCZOS)).copy(); a[..., :3] = 255
        else: g, al = brows.cell(n, i); a = u8(np.stack([g, g, g, al], 2))
        A[(i//4)*CELL:(i//4+1)*CELL, (i % 4)*CELL:(i % 4+1)*CELL] = a
    return A
def one_skin(root, k, w, dst):
    im = skin.clean(root, k); new = k in skin.ALIVE
    if new: im = skin.alive(root, k, im)
    Image.fromarray(u8(skin.srgb(im*w+skin.REF.astype(np.float32)*(1-w)))).save(f'{dst}/skin_{k}{"_49" if new else ""}.jpg', quality=90, subsampling=0)
def skins(root, dst, chars):
    m = load(root); skin.places(root)
    # skin that can be seen on anybody; the rest is filled with one flat tone (nothing under the uniform is stored)
    vis = np.zeros((2048, 2048), bool); q, quv = m.bq, m.bquv; inv = -np.ones(len(m.base.v), int); inv[m.bodyv] = np.arange(len(m.bodyv)); hid = np.all([c['hid'] for c in chars.values()], 0)
    keep = ~hid[inv[q]].all(1); t = np.concatenate([q[keep][:, [0, 1, 2]], q[keep][:, [0, 2, 3]]]); tu = np.concatenate([quv[keep][:, [0, 1, 2]], quv[keep][:, [0, 2, 3]]]); _, vis = skin.posmap(m.base.uv, tu, np.ones((len(m.base.v), 1)), t, 2048); vis = binary_dilation(vis, iterations=14)
    w = gaussian_filter(vis.astype(np.float32), 4)[..., None]; need = sorted({s for p in roster.P.values() for s in p['skin'][:2]})
    with mp.get_context('fork').Pool(min(len(need), os.cpu_count())) as pool: pool.starmap(one_skin, [(root, k, w, dst) for k in need], 1)
def main(root, dst):
    os.makedirs(dst, exist_ok=True); load(root); masks = skin.make_masks(root); skins(root, dst, pickle.load(open(CACHE+'/chars.pkl', 'rb')))
    Image.fromarray(u8(masks[0])).save(dst+'/masks.jpg', quality=92, subsampling=0); Image.fromarray(hair.fur_tile()).save(dst+'/fur.png')
    Image.fromarray(atlas(root)).save(dst+'/face.webp', quality=88, alpha_quality=90, exact=True, method=6)
    im = np.asarray(Image.open(root+'/eyes/materials/brown_eye.png').convert('RGB').resize((512, 512), Image.LANCZOS)).astype(np.float32)/255; Image.fromarray(u8(im)).save(dst+'/eye.jpg', quality=92, subsampling=0); print('eye', im.mean((0, 1)))
    suit(root, dst)
    print({f: os.path.getsize(dst+'/'+f)//1024 for f in sorted(os.listdir(dst)) if not f.endswith('.json')})
if __name__ == '__main__': main(*sys.argv[1:3])
